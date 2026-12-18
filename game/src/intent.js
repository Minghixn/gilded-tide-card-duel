// Captain Vex's telegraphed intent: shown before the player commits a card,
// and it escalates every tide so the long-term risk is always on the table.

export const LANE_NAMES = ['Port Lane', 'Reef Lane', 'Stern Lane'];
export const MAX_TIDES = 8;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function shuffle(cards, rng) {
  const deck = [...cards];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

// One intent per lane. Mostly strikes; sometimes she plunders (heals if the
// lane is left unbeaten), which makes ignoring a lane a real decision.
export function rollIntent(tide, rng) {
  return LANE_NAMES.map((lane, i) => {
    const base = 5 + tide + Math.floor(rng() * 3) + (i === 1 ? 1 : 0);
    const plunder = rng() < 0.16 && tide > 1;
    return plunder
      ? { lane, kind: 'plunder', value: Math.max(2, base - 2) }
      : { lane, kind: 'strike', value: base };
  });
}

export function intentLabel(intent) {
  return intent.kind === 'plunder'
    ? `Plunder ✚${intent.value} if unbeaten`
    : `Incoming ⚔ ${intent.value}`;
}

export function stormLabel(tide) {
  if (tide <= 2) return 'Calm water';
  if (tide <= 4) return 'Swell rising';
  if (tide <= 6) return 'Storm building';
  return 'Full tempest';
}
