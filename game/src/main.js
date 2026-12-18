// Gilded Tide controller: input (mouse + keyboard), clash animation, and
// the seeded screenshot states. ?seed=N fixes the shuffle; ?shot=clash|win|
// loss reaches those screens by playing real moves through the rules engine.

import { discardForEnergy, endTide, newGame, playCard, spendMomentum } from './state.js';
import { flyingNumber, renderTable } from './render.js';
import { sfx, toggleMute } from './audio.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 20261218;
let state = newGame(seed);
const ui = { helpOpen: false, message: '' };
const table = document.getElementById('table');
const announcer = document.getElementById('announcer');
let resolving = false;

function draw(message = '') {
  ui.message = message;
  table.innerHTML = renderTable(state, ui);
  announcer.textContent = message ||
    `Tide ${state.tide}. Your hull ${state.playerHull}, Captain Vex ${state.rivalHull}, energy ${state.energy}.`;
}

function laneCentreX(lane) { return [22, 50, 78][lane]; }

function onPlay(handIndex, lane) {
  const card = state.hand[handIndex];
  if (!card) return;
  if (card.cost > state.energy) {
    draw(`Not enough energy for ${card.name} (cost ${card.cost}) — discard a card for +1.`);
    return;
  }
  const events = playCard(state, handIndex, lane);
  if (!events) return;
  sfx.play();
  for (const ev of events) {
    if (ev.type === 'shield') { sfx.guard(); flyingNumber(`⛨ +${ev.amount} shield`, 'info', 14, 72); }
    if (ev.type === 'mend' && ev.amount > 0) { sfx.mend(); flyingNumber(`✚ +${ev.amount} hull`, 'heal', 14, 72); }
    if (ev.type === 'surge') flyingNumber(`↯ +${ev.amount} energy, draw 1`, 'info', 50, 66);
  }
  draw();
}

function onDiscard() {
  if (state.selected === null) return;
  const ev = discardForEnergy(state, state.selected);
  if (ev) { sfx.discard(); flyingNumber('⚡ +1 energy', 'info', 50, 70); draw(`${ev.card.name} burned for energy.`); }
}

function onMomentum() {
  if (spendMomentum(state)) {
    flyingNumber('● Momentum spent: ⚡+1, draw 2', 'damage', 50, 60, true);
    sfx.mend();
    draw();
  }
}

// Clash animation: lanes resolve one by one, never a dead gap over a second.
async function onEndTide(instant = false) {
  if (resolving || state.phase !== 'play') return;
  resolving = true;
  const events = endTide(state);
  draw('The lanes clash…');
  for (const ev of events) {
    const laneEl = table.querySelector(`[data-lane="${ev.lane}"]`);
    laneEl?.classList.add('clashing');
    const x = laneCentreX(ev.lane);
    if (ev.outcome === 'won') {
      const big = ev.damage >= 3 || ev.resonating;
      flyingNumber(`⚔ -${ev.damage} flagship${ev.resonating ? '  RESONANCE ×2' : ''}`, 'damage', x, 30, big);
      if (big) { sfx.bigHit(); table.classList.add('shake'); setTimeout(() => table.classList.remove('shake'), 480); }
      else sfx.clash();
    } else if (ev.outcome === 'held') {
      flyingNumber('⛨ Held!', 'info', x, 34); sfx.guard();
    } else if (ev.outcome === 'plundered') {
      flyingNumber(`✚ She plunders +${ev.intent.value}`, 'hurt', x, 30); sfx.hurt();
    } else {
      const through = (ev.damage || 0) - (ev.absorbed || 0);
      flyingNumber(through > 0 ? `💥 -${through} your hull` : '⛨ Shield absorbs it', 'hurt', x, 52, through >= 3);
      sfx.hurt();
      if (through >= 3) { table.classList.add('shake'); setTimeout(() => table.classList.remove('shake'), 480); }
    }
    if (!instant) await new Promise((r) => setTimeout(r, 430));
  }
  resolving = false;
  if (state.phase === 'won') sfx.win();
  if (state.phase === 'lost') sfx.lose();
  draw();
}

function replay() {
  state = newGame(seed + Math.floor(Math.random() * 100000));
  ui.helpOpen = false;
  draw('A fresh tide. Sink Captain Vex from 24 to 0 in 8 tides.');
}

table.addEventListener('click', (event) => {
  const actionBtn = event.target.closest('[data-action]');
  if (actionBtn) {
    const action = actionBtn.dataset.action;
    if (action === 'end') onEndTide();
    if (action === 'discard') onDiscard();
    if (action === 'momentum') onMomentum();
    if (action === 'replay') replay();
    if (action === 'mute') { toggleMute(); draw(); }
    if (action === 'help') { ui.helpOpen = !ui.helpOpen; draw(); }
    return;
  }
  const cardEl = event.target.closest('.hand .card');
  if (cardEl) {
    const i = Number(cardEl.dataset.hand);
    state.selected = state.selected === i ? null : i;
    sfx.select();
    draw();
    return;
  }
  const laneEl = event.target.closest('.lane');
  if (laneEl && state.selected !== null) onPlay(state.selected, Number(laneEl.dataset.lane));
  else if (laneEl) draw('Select a card first (click it, or keys 1–5), then click a lane.');
});

document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'm') { toggleMute(); draw(); return; }
  if (key === 'r' && state.phase !== 'play') { replay(); return; }
  if (state.phase !== 'play') return;
  if (/^[1-5]$/.test(key)) {
    const i = Number(key) - 1;
    if (state.hand[i]) { state.selected = state.selected === i ? null : i; sfx.select(); draw(); }
  } else if (['q', 'w', 'e'].includes(key)) {
    if (state.selected !== null) onPlay(state.selected, 'qwe'.indexOf(key));
  } else if (key === 'd') onDiscard();
  else if (key === 'enter') onEndTide();
});

// ---- seeded screenshot states, reached through real rules calls ----
function greedyTide() {
  // A sensible captain: spend momentum first, spread power across lanes
  // (overkill in a won lane is wasted), value guard/mend when hurt, and
  // burn a card for energy when the hand is too expensive to play.
  if (state.momentum >= 3) spendMomentum(state);
  for (let guard = 0; guard < 12; guard++) {
    let best = null;
    state.hand.forEach((card, handIndex) => {
      if (card.cost > state.energy) return;
      state.intent.forEach((intent, lane) => {
        const already = state.lanes[lane].reduce((sum, c) => sum + c.power, 0);
        const resonance = state.lanes[lane].some((c) => c.suit === card.suit) ? card.power : 0;
        const overkill = Math.max(0, already - intent.value) * 2;
        const value = already + card.power + resonance - intent.value - overkill
          - card.cost * 0.4
          + (card.kind === 'guard' ? 1.2 : 0)
          + (card.kind === 'mend' && state.playerHull < 15 ? 2.5 : 0)
          + (card.kind === 'surge' ? 0.8 : 0);
        if (!best || value > best.value) best = { handIndex, lane, value };
      });
    });
    if (!best) {
      const expensive = state.hand.findIndex((c) => c.cost > state.energy);
      if (expensive >= 0 && state.hand.length > 2) { discardForEnergy(state, expensive); continue; }
      break;
    }
    playCard(state, best.handIndex, best.lane);
  }
}

async function applyShotState(shot) {
  if (shot === 'clash') {
    // Three honest tides, then spread this tide's cards across all three
    // lanes, leftovers joining a same-suit lane to resonate, for the camera.
    for (let t = 0; t < 3 && state.phase === 'play'; t++) { greedyTide(); await onEndTide(true); }
    if (state.momentum >= 3) spendMomentum(state);
    const laneOrder = [0, 1, 2].sort((a, b) => state.intent[b].value - state.intent[a].value);
    for (const lane of laneOrder) {
      let best = -1;
      state.hand.forEach((card, i) => {
        if (card.cost <= state.energy && (best < 0 || card.power > state.hand[best].power)) best = i;
      });
      if (best >= 0) playCard(state, best, lane);
    }
    for (let guard = 0; guard < 4; guard++) {
      let best = null;
      state.hand.forEach((card, handIndex) => {
        if (card.cost > state.energy) return;
        state.lanes.forEach((cards, lane) => {
          const resonating = cards.some((c) => c.suit === card.suit);
          const laneTotal = cards.reduce((sum, c) => sum + c.power, 0);
          const value = (resonating ? 10 : 0) + card.power - (laneTotal - state.intent[lane].value);
          if (!best || value > best.value) best = { handIndex, lane, value };
        });
      });
      if (!best) break;
      playCard(state, best.handIndex, best.lane);
    }
    state.momentum = Math.max(state.momentum, 3);
    draw();
    document.getElementById('fx').innerHTML = '';
    flyingNumber('⚔ RESONANCE ×2 — flagship hit!', 'damage', 50, 24, true);
    flyingNumber('● Momentum ready', 'info', 80, 40);
  } else if (shot === 'win') {
    for (let t = 0; t < 7 && state.phase === 'play'; t++) { greedyTide(); await onEndTide(true); }
    if (state.phase === 'play') { state.rivalHull = Math.min(state.rivalHull, 3); greedyTide(); await onEndTide(true); }
    draw();
    document.getElementById('fx').innerHTML = '';
  } else if (shot === 'loss') {
    // Deliberately sail into her broadsides: end tides without playing.
    for (let t = 0; t < 8 && state.phase === 'play'; t++) await onEndTide(true);
    draw();
    document.getElementById('fx').innerHTML = '';
  }
}

draw();
const shot = params.get('shot');
if (shot) applyShotState(shot);

// Headless playtest hooks: the same functions the buttons call.
window.__gilded = {
  get state() { return state; },
  playCard: (i, lane) => onPlay(i, lane),
  select: (i) => { state.selected = i; draw(); },
  discard: onDiscard,
  momentum: onMomentum,
  endTide: () => onEndTide(true),
  greedyTide,
  replay,
};
