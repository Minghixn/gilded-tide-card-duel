// Gilded Tide rules engine: pure state transitions, no DOM. The renderer
// reads this; the headless playtests drive exactly these functions.
//
// Win:  drop Captain Vex's flagship from 24 to 0 within 8 tides.
// Lose: your hull reaches 0, or the eighth tide ends with her still afloat.
// Each tide she telegraphs one intent per lane BEFORE you play. Lane power
// above her number is flagship damage; below it, her strike lands on you.
// Two cards of one suit in a lane resonate: the later ones count double.
// Winning a lane earns Momentum; spend 3 for energy and fresh cards.
// Discarding a card buys +1 energy — keep it or burn it is the second choice.

import { buildDeck } from './cards.js';
import { MAX_TIDES, makeRng, rollIntent, shuffle } from './intent.js';

export const RIVAL_HULL = 24;
export const PLAYER_HULL = 24;
export const ENERGY_PER_TIDE = 3;
export const HAND_SIZE = 5;
export const MOMENTUM_COST = 3;

export function newGame(seed = 20261218) {
  const rng = makeRng(seed);
  const state = {
    seed, rng,
    tide: 1, phase: 'play', // play | resolving | won | lost
    rivalHull: RIVAL_HULL, playerHull: PLAYER_HULL, shield: 0,
    energy: ENERGY_PER_TIDE, momentum: 0, score: 0,
    deck: shuffle(buildDeck(), rng), hand: [], discardPile: [],
    lanes: [[], [], []], intent: rollIntent(1, rng),
    selected: null, log: [], lastClash: null,
    stats: { damageDealt: 0, damageTaken: 0, bestResonance: 0, momentumEarned: 0, lanesWon: 0, cardsPlayed: 0 },
  };
  drawCards(state, HAND_SIZE);
  state.suggestion = suggestOpening(state);
  return state;
}

export function drawCards(state, count) {
  for (let n = 0; n < count; n++) {
    if (state.deck.length === 0) {
      state.deck = shuffle(state.discardPile, state.rng);
      state.discardPile = [];
    }
    if (state.deck.length === 0 || state.hand.length >= 7) return;
    state.hand.push(state.deck.pop());
  }
}

// Lane power with resonance: every card whose suit already appeared in the
// lane counts its power twice. Returns the breakdown the UI displays.
export function lanePower(cards) {
  const seen = new Set();
  let base = 0, bonus = 0, resonating = false;
  for (const card of cards) {
    base += card.power;
    if (seen.has(card.suit)) { bonus += card.power; resonating = true; }
    seen.add(card.suit);
  }
  return { base, bonus, total: base + bonus, resonating };
}

export function canPlay(state, card) {
  return state.phase === 'play' && card.cost <= state.energy;
}

export function playCard(state, handIndex, laneIndex) {
  const card = state.hand[handIndex];
  if (!card || !canPlay(state, card) || laneIndex < 0 || laneIndex > 2) return null;
  state.hand.splice(handIndex, 1);
  state.energy -= card.cost;
  state.lanes[laneIndex].push(card);
  state.selected = null;
  state.suggestion = null;
  state.stats.cardsPlayed++;
  const events = [{ type: 'play', card, lane: laneIndex }];
  if (card.kind === 'guard') {
    state.shield += card.extra;
    events.push({ type: 'shield', amount: card.extra });
  } else if (card.kind === 'mend') {
    const healed = Math.min(card.extra, PLAYER_HULL - state.playerHull);
    state.playerHull += healed;
    events.push({ type: 'mend', amount: healed });
  } else if (card.kind === 'surge') {
    state.energy += card.extra;
    drawCards(state, 1);
    events.push({ type: 'surge', amount: card.extra });
  }
  return events;
}

// The second decision each turn: burn a card for energy instead of playing it.
export function discardForEnergy(state, handIndex) {
  const card = state.hand[handIndex];
  if (!card || state.phase !== 'play') return null;
  state.hand.splice(handIndex, 1);
  state.discardPile.push(card);
  state.energy += 1;
  state.selected = null;
  return { type: 'discard', card };
}

export function spendMomentum(state) {
  if (state.phase !== 'play' || state.momentum < MOMENTUM_COST) return null;
  state.momentum -= MOMENTUM_COST;
  state.energy += 1;
  drawCards(state, 2);
  state.score += 15;
  return { type: 'momentum' };
}

// Resolve all three lanes against the telegraphed intent. Returns one event
// per lane so the renderer can animate them in sequence, fast.
export function endTide(state) {
  if (state.phase !== 'play') return [];
  const events = [];
  state.lanes.forEach((cards, i) => {
    const power = lanePower(cards);
    const intent = state.intent[i];
    const diff = power.total - intent.value;
    const ev = { lane: i, power: power.total, resonating: power.resonating, intent, diff };
    if (power.resonating) state.stats.bestResonance = Math.max(state.stats.bestResonance, power.bonus);
    if (diff > 0) {
      // Hulls are thick: half the excess (rounded up) gets through, so a
      // duel lasts tides, not one broadside. ev.damage is what landed.
      ev.damage = Math.min(Math.ceil(diff / 2), state.rivalHull);
      state.rivalHull = Math.max(0, state.rivalHull - ev.damage);
      state.stats.damageDealt += ev.damage;
      state.stats.lanesWon++;
      state.momentum = Math.min(5, state.momentum + 1);
      state.stats.momentumEarned++;
      state.score += ev.damage * 10 + (power.resonating ? 25 : 0);
      ev.outcome = 'won';
    } else if (diff === 0) {
      ev.outcome = 'held';
      state.score += 5;
    } else if (intent.kind === 'plunder') {
      state.rivalHull = Math.min(RIVAL_HULL, state.rivalHull + intent.value);
      ev.outcome = 'plundered';
    } else {
      const raw = Math.ceil(-diff / 2);
      ev.damage = raw;
      const absorbed = Math.min(state.shield, raw);
      state.shield -= absorbed;
      state.playerHull = Math.max(0, state.playerHull - (raw - absorbed));
      state.stats.damageTaken += raw - absorbed;
      ev.outcome = 'breached';
      ev.absorbed = absorbed;
    }
    events.push(ev);
    state.discardPile.push(...cards);
  });
  state.lanes = [[], [], []];
  state.lastClash = events;
  if (state.rivalHull <= 0) return finish(state, 'won', events);
  if (state.playerHull <= 0) return finish(state, 'lost', events);
  if (state.tide >= MAX_TIDES) return finish(state, 'lost', events);
  state.tide++;
  state.energy = ENERGY_PER_TIDE;
  state.intent = rollIntent(state.tide, state.rng);
  drawCards(state, Math.max(0, HAND_SIZE - state.hand.length));
  return events;
}

function finish(state, phase, events) {
  state.phase = phase;
  if (phase === 'won') state.score += state.playerHull * 5 + (MAX_TIDES - state.tide) * 40;
  return events;
}

// The suggested first move: strongest affordable strike into the lane where
// it most exceeds her telegraphed number. Only shown on tide 1.
export function suggestOpening(state) {
  let best = null;
  state.hand.forEach((card, handIndex) => {
    if (card.cost > state.energy) return;
    state.intent.forEach((intent, lane) => {
      const margin = card.power - intent.value;
      const value = margin + (card.kind === 'strike' ? 2 : 0);
      if (!best || value > best.value) best = { handIndex, lane, value };
    });
  });
  return best;
}

export function hintFor(state) {
  if (state.phase === 'won') return 'Flagship sunk. Press R to sail again.';
  if (state.phase === 'lost') return 'The tide takes another. Press R to retry.';
  if (state.selected !== null) return 'Now pick a lane (Q / W / E) — beat her red number to damage the flagship.';
  if (state.momentum >= MOMENTUM_COST) return 'Momentum full: spend 3 (button below) for +1 energy and 2 cards.';
  if (state.energy === 0) return 'Out of energy — discard a card for +1, or End Tide and clash.';
  return 'Click a card, then a lane. Same-suit pairs in one lane resonate ×2.';
}
