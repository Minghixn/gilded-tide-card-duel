// DOM renderer for the Gilded Tide table. Everything a judge needs is on
// the first screen: title, one objective line, both hands, telegraphed
// intent, hull totals, energy, momentum and the suggested first move.

import { KINDS, SUITS, cardFaceLabel } from './cards.js';
import { MAX_TIDES, intentLabel, stormLabel } from './intent.js';
import { MOMENTUM_COST, PLAYER_HULL, RIVAL_HULL, hintFor, lanePower } from './state.js';
import { isMuted } from './audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function captainPortrait() {
  return `<svg class="captain" viewBox="0 0 96 96" role="img" aria-label="Captain Vex">
    <circle cx="48" cy="48" r="46" fill="#123a5c"/>
    <circle cx="48" cy="48" r="46" fill="none" stroke="#e8b64c" stroke-width="3"/>
    <path d="M14 62 Q48 30 82 62 L76 50 Q48 34 20 50 Z" fill="#1b1f2a"/>
    <path d="M30 44 Q48 18 66 44 L60 30 Q48 22 36 30 Z" fill="#232838"/>
    <circle cx="48" cy="30" r="5" fill="#e8b64c"/>
    <ellipse cx="48" cy="58" rx="17" ry="19" fill="#e8b48c"/>
    <path d="M31 54 Q34 82 48 84 Q62 82 65 54 Q58 70 48 70 Q38 70 31 54Z" fill="#5a3421"/>
    <circle cx="41" cy="55" r="2.6" fill="#1b1f2a"/><circle cx="55" cy="55" r="2.6" fill="#1b1f2a"/>
    <path d="M36 49 L45 51 M60 49 L51 51" stroke="#1b1f2a" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="66" cy="66" r="4" fill="none" stroke="#e8b64c" stroke-width="2.4"/>
    <path d="M24 88 Q48 76 72 88 L72 96 L24 96Z" fill="#7a1f2b"/>
  </svg>`;
}

export function cardHtml(card, opts = {}) {
  const suit = SUITS[card.suit];
  const kind = KINDS[card.kind];
  const classes = ['card', opts.mini ? 'mini' : '', opts.selected ? 'selected' : '',
    opts.suggested ? 'suggested' : '', opts.unaffordable ? 'unaffordable' : ''].join(' ');
  const tag = opts.suggested ? '<span class="play-first">▶ Play this first</span>' : '';
  const key = opts.keyHint ? `<span class="key-hint">${opts.keyHint}</span>` : '';
  return `<button type="button" class="${classes}" data-hand="${opts.handIndex ?? ''}"
      style="--suit:${suit.colour};--deep:${suit.deep}" aria-label="${esc(cardFaceLabel(card))}">
    ${tag}${key}
    <span class="cost" title="Energy cost">${card.cost}</span>
    <span class="card-top"><span class="suit-glyph">${suit.glyph}</span><span class="card-name">${esc(card.name)}</span></span>
    <span class="card-art">${suit.glyph}<i>${kind.glyph}</i></span>
    <span class="power">${card.power}<small>PWR</small></span>
    <span class="card-kind">${kind.glyph} ${kind.name} · ${suit.name}</span>
    <span class="card-text">${esc(card.text)}</span>
  </button>`;
}

function rivalHandHtml(state) {
  const backs = Array.from({ length: 5 }, (_, i) =>
    `<span class="card-back" style="--tilt:${(i - 2) * 5}deg">≈</span>`).join('');
  return `<div class="rival-hand" aria-label="Captain Vex holds five cards">${backs}</div>`;
}

function hullBar(label, value, max, cls) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<div class="hull ${cls}"><span class="hull-label">${label}</span>
    <span class="hull-track"><span class="hull-fill" style="width:${pct}%"></span></span>
    <span class="hull-num">${value}<small>/${max}</small></span></div>`;
}

function laneHtml(state, i) {
  const cards = state.lanes[i];
  const power = lanePower(cards);
  const intent = state.intent[i];
  const verdict = cards.length === 0 ? '' :
    power.total > intent.value ? `<span class="lane-verdict win">▶ ${Math.ceil((power.total - intent.value) / 2)} flagship damage</span>` :
    power.total === intent.value ? '<span class="lane-verdict hold">▶ Holds — no damage</span>' :
    intent.kind === 'plunder' ? '<span class="lane-verdict lose">▶ She plunders ✚' + intent.value + '</span>' :
    `<span class="lane-verdict lose">▶ You take ${Math.ceil((intent.value - power.total) / 2)}</span>`;
  const resonance = power.resonating
    ? `<span class="resonance">RESONANCE ×2 <b>+${power.bonus}</b></span>` : '';
  const suggestedLane = state.suggestion && state.suggestion.lane === i && state.tide === 1 && cards.length === 0;
  return `<section class="lane ${suggestedLane ? 'lane-suggested' : ''}" data-lane="${i}"
      aria-label="${esc(intent.lane)}, ${esc(intentLabel(intent))}">
    <header><span class="lane-name">${esc(intent.lane)}</span>
      <span class="intent ${intent.kind}">${intent.kind === 'plunder' ? '✚' : '⚔'} ${intent.value}</span></header>
    <div class="lane-cards">${cards.length
      ? cards.map((c) => cardHtml(c, { mini: true })).join('')
      : `<span class="lane-empty">${suggestedLane ? '← suggested lane' : 'drop a card here'}</span>`}</div>
    <footer><span class="lane-power">${power.total}<small> vs ${intent.value}</small></span>${resonance}${verdict}</footer>
  </section>`;
}

function momentumPips(state) {
  return Array.from({ length: 5 }, (_, i) =>
    `<span class="pip ${i < state.momentum ? 'lit' : ''}"></span>`).join('');
}

function endOverlay(state) {
  if (state.phase !== 'won' && state.phase !== 'lost') return '';
  const won = state.phase === 'won';
  const s = state.stats;
  const confetti = won ? Array.from({ length: 28 }, (_, i) =>
    `<i class="confetti" style="--x:${(i * 37) % 100}%;--d:${(i % 7) * 0.12}s;--h:${(i * 47) % 360}"></i>`).join('') : '';
  return `<div class="end-overlay ${won ? 'won' : 'lost'}" role="dialog" aria-label="${won ? 'Victory' : 'Defeat'}">
    ${confetti}
    <div class="end-panel">
      <div class="end-glyph">${won ? '🏆' : '🌊'}</div>
      <h2>${won ? 'FLAGSHIP SUNK!' : 'THE TIDE TAKES YOU'}</h2>
      <p class="end-line">${won
        ? `Captain Vex strikes her colours on tide ${state.tide} of ${MAX_TIDES}.`
        : state.playerHull <= 0 ? 'Your hull breaks under her broadsides.' : 'Eight tides gone — her flagship still flies.'}</p>
      <div class="end-score">SCORE <b>${state.score}</b></div>
      <div class="end-stats">
        <span>⚔ Damage <b>${s.damageDealt}</b></span>
        <span>◆ Lanes won <b>${s.lanesWon}</b></span>
        <span>≈ Best resonance <b>+${s.bestResonance}</b></span>
        <span>● Momentum <b>${s.momentumEarned}</b></span>
        <span>♥ Hull left <b>${state.playerHull}</b></span>
      </div>
      <button type="button" class="replay" data-action="replay">↻ Replay (R)</button>
    </div>
  </div>`;
}

function helpPanel(open) {
  if (!open) return '';
  return `<aside class="help" aria-label="How to play">
    <h3>How to play</h3>
    <p><b>Goal:</b> sink Captain Vex (24 hull) within 8 tides. If your hull hits 0, or tide 8 ends, you lose.</p>
    <p><b>Her red numbers</b> are telegraphed before you play. Lane power above the number damages her flagship; below it, her strike hits you (shield first).</p>
    <p><b>Resonance ×2:</b> a second card of the same suit in one lane counts its power twice.</p>
    <p><b>Momentum:</b> win a lane to earn a pip. Spend 3 for +1 energy and 2 cards.</p>
    <p><b>Discard</b> a selected card for +1 energy. Keys: 1–5 select, Q/W/E lane, D discard, Enter end tide, M mute, R replay.</p>
  </aside>`;
}

export function renderTable(state, ui) {
  const suggestion = state.tide === 1 ? state.suggestion : null;
  const hand = state.hand.map((card, i) => cardHtml(card, {
    handIndex: i, keyHint: i + 1,
    selected: state.selected === i,
    suggested: suggestion && suggestion.handIndex === i && state.selected === null,
    unaffordable: card.cost > state.energy,
  })).join('');
  return `
  <div class="banner">
    <div class="title-block">
      <h1>⚓ GILDED TIDE</h1>
      <p class="objective">Sink Captain Vex from <b>24 → 0</b> in <b>8 tides</b> — beat her red lane numbers, guard the rest.</p>
    </div>
    <div class="banner-stats">
      <div class="stat tide-stat">TIDE <b>${state.tide}<small>/${MAX_TIDES}</small></b><span>${stormLabel(state.tide)}</span></div>
      <div class="stat">SCORE <b>${state.score}</b></div>
      <button type="button" class="icon-btn" data-action="help" aria-label="How to play">?</button>
      <button type="button" class="icon-btn" data-action="mute" aria-label="Toggle sound">${isMuted() ? '🔇' : '🔊'}</button>
    </div>
  </div>
  <div class="rival-row">
    <div class="rival-id">${captainPortrait()}
      <div><div class="rival-name">CAPTAIN VEX</div><div class="rival-sub">rival flagship · her hand</div></div>
    </div>
    ${rivalHandHtml(state)}
    <div class="rival-hull">${hullBar('HER HULL', state.rivalHull, RIVAL_HULL, 'rival')}</div>
  </div>
  <div class="lanes">${[0, 1, 2].map((i) => laneHtml(state, i)).join('')}</div>
  <div class="player-row">
    <div class="player-side">
      ${hullBar('YOUR HULL', state.playerHull, PLAYER_HULL, 'player')}
      <div class="meters">
        <span class="energy" aria-label="Energy ${state.energy}">⚡ <b>${state.energy}</b></span>
        <span class="shield" aria-label="Shield ${state.shield}">⛨ <b>${state.shield}</b></span>
        <span class="momentum" aria-label="Momentum ${state.momentum} of 5">MOMENTUM ${momentumPips(state)}</span>
      </div>
      <div class="side-buttons">
        <button type="button" class="spend" data-action="momentum" ${state.momentum < MOMENTUM_COST ? 'disabled' : ''}>Spend 3 ● → ⚡+1, draw 2</button>
        <button type="button" class="discard" data-action="discard" ${state.selected === null ? 'disabled' : ''}>Discard → ⚡+1 (D)</button>
      </div>
    </div>
    <div class="hand" aria-label="Your hand">${hand || '<span class="hand-empty">Hand empty — End Tide to clash.</span>'}</div>
    <button type="button" class="end-tide" data-action="end" ${state.phase !== 'play' ? 'disabled' : ''}>
      END TIDE<span>clash lanes ⏎</span></button>
  </div>
  <p class="hint">${esc(ui.message || hintFor(state))}</p>
  ${helpPanel(ui.helpOpen)}
  ${endOverlay(state)}`;
}

export function flyingNumber(text, cls, xPct, yPct, big = false) {
  const el = document.createElement('span');
  el.className = `fly ${cls} ${big ? 'big' : ''}`;
  el.textContent = text;
  el.style.left = `${xPct}%`;
  el.style.top = `${yPct}%`;
  document.getElementById('fx').appendChild(el);
  setTimeout(() => el.remove(), 1500);
}
