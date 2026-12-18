// Card catalogue for Gilded Tide: four suits, four jobs, one shared deck.
// A suit is told apart by colour AND shape, never by its name alone.

export const SUITS = {
  tide:  { name: 'Tide',  glyph: '≈', colour: '#1f7fd6', deep: '#0d3d68' },
  ember: { name: 'Ember', glyph: '▲', colour: '#e0532a', deep: '#6e2410' },
  grove: { name: 'Grove', glyph: '♣', colour: '#2e9e57', deep: '#14532d' },
  star:  { name: 'Star',  glyph: '★', colour: '#8b46c7', deep: '#451a6b' },
};

export const KINDS = {
  strike: { name: 'Strike', glyph: '⚔', blurb: 'Lane power. Excess sinks the flagship.' },
  guard:  { name: 'Guard',  glyph: '⛨', blurb: 'Lane power, plus shield for your hull.' },
  mend:   { name: 'Mend',   glyph: '✚', blurb: 'Lane power, plus repairs your hull.' },
  surge:  { name: 'Surge',  glyph: '↯', blurb: 'Lane power, plus energy and a draw.' },
};

// [name, suit, kind, cost, power, extra] — extra is shield / heal / energy by kind.
const ROWS = [
  ['Breaker Wave',   'tide',  'strike', 2, 7, 0],
  ['Harpoon Volley', 'tide',  'strike', 1, 4, 0],
  ['Tidal Bulwark',  'tide',  'guard',  1, 3, 3],
  ['Saltwater Mend', 'tide',  'mend',   1, 2, 3],
  ['Undertow Surge', 'tide',  'surge',  0, 2, 1],
  ['Cinder Broadside','ember','strike', 3, 9, 0],
  ['Ember Shot',     'ember', 'strike', 1, 5, 0],
  ['Ironwood Screen','ember', 'guard',  2, 4, 4],
  ['Kindled Tonic',  'ember', 'mend',   2, 3, 5],
  ['Powder Keg',     'ember', 'surge',  1, 4, 1],
  ['Thorn Ram',      'grove', 'strike', 2, 6, 0],
  ['Vine Lash',      'grove', 'strike', 1, 4, 0],
  ['Living Hull',    'grove', 'guard',  1, 4, 3],
  ['Sap and Sailcloth','grove','mend',  1, 3, 4],
  ['Fairwind',       'grove', 'surge',  0, 3, 1],
  ['Comet Lance',    'star',  'strike', 2, 8, 0],
  ['Starfall Dart',  'star',  'strike', 1, 5, 0],
  ['Aegis Constellation','star','guard',2, 5, 4],
  ['Moonlit Repairs','star',  'mend',   1, 2, 4],
  ['Astral Current', 'star',  'surge',  1, 3, 2],
  ['Second Breaker', 'tide',  'strike', 2, 6, 0],
  ['Second Cinder',  'ember', 'strike', 2, 7, 0],
  ['Second Thorn',   'grove', 'strike', 1, 5, 0],
  ['Second Comet',   'star',  'strike', 2, 6, 0],
];

export function buildDeck() {
  return ROWS.map(([name, suit, kind, cost, power, extra], i) => ({
    id: `card-${i}`, name, suit, kind, cost, power, extra,
    text: effectText(kind, extra),
  }));
}

export function effectText(kind, extra) {
  if (kind === 'guard') return `+${extra} shield now`;
  if (kind === 'mend') return `Repair ${extra} hull now`;
  if (kind === 'surge') return `+${extra} energy, draw 1`;
  return 'Excess = flagship damage';
}

export function cardFaceLabel(card) {
  return `${card.name}, ${SUITS[card.suit].name} ${KINDS[card.kind].name}, cost ${card.cost}, power ${card.power}. ${card.text}`;
}
