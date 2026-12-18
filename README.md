# ⚓ Gilded Tide — Three-Lane Card Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Minghixn/gilded-tide-card-duel/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Minghixn/gilded-tide-card-duel/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original card duel built for the [make.fun "best card game" bounty](https://make.fun/c/best-card-game-20261218-0000).
Static files, no network, keyboard + mouse, plays offline in a desktop browser (and on a portrait phone).

## The duel

**Sink Captain Vex's flagship from 24 hull to 0 within 8 tides.** If your hull hits 0 — or the
eighth tide ends with her still afloat — the tide takes you.

Every tide she **telegraphs her intent first**: a red number over each of the three lanes
(Port, Reef, Stern). You then spend 3 energy playing cards from a five-card hand into lanes.
When you end the tide the lanes clash:

- Lane power **above** her number damages the flagship (half the excess, rounded up — hulls are thick).
- Lane power **below** it lets her strike through for half the shortfall, shield first.
- A purple **Plunder** intent heals her if that lane is left unbeaten.
- Her numbers **escalate every tide** as the storm builds — the long-term risk is always on screen.

## The system

- **Four suits, told apart by colour and shape** — Tide ≈, Ember ▲, Grove ♣, Star ★.
- **Resonance ×2:** a second card of the same suit in one lane counts its power twice.
  Stack one suit for a flagship hit, or spread to hold all three lanes — that is the core decision.
- **Four card jobs:** Strike ⚔ (raw power), Guard ⛨ (+shield now), Mend ✚ (repair now),
  Surge ↯ (+energy and a draw now).
- **Momentum:** winning a lane earns a pip. Spend 3 pips for +1 energy and 2 fresh cards.
- **Burn or keep:** discard any card for +1 energy instead of playing it.
- A full run takes about 2–3 minutes. The first screen is the table itself, with the suggested
  opening move highlighted; a one-line hint always says what to do next.

## Controls

| Input | Action |
|---|---|
| Click card, then lane | Play the card into that lane |
| `1`–`5` | Select a card |
| `Q` / `W` / `E` | Play selected card into Port / Reef / Stern lane |
| `D` | Discard selected card for +1 energy |
| `Enter` | End tide (clash the lanes) |
| `M` | Mute / unmute sound |
| `R` | Replay from the win/loss screen |

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
# or open game/index.html through any static file server
```

Hand-in program (copies `game/` + `screenshots/` to the output dir and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Seeded runs are reproducible: `game/index.html?seed=98`. Screenshot states
(`?shot=clash|win|loss`) reach their screens by playing real moves through the rules engine.

## Layout

- `game/index.html` — the page; everything it loads lives under `game/`
- `game/src/cards.js` — suits, kinds, the 24-card deck
- `game/src/intent.js` — Captain Vex's telegraphed, escalating intent; seeded RNG
- `game/src/state.js` — pure rules engine (resonance, momentum, clash resolution)
- `game/src/render.js` — the table: banner, both hands, lanes, end screens
- `game/src/audio.js` — synthesised WebAudio feedback, no audio files
- `game/src/main.js` — input, clash animation, screenshot states
- `game/src/style.css` — felt-and-gilt table, readable at 1280×480 and on phones
- `main.ts` — hand-in courier using the vendored `vendor/makefun-game.ts`
- `screenshots/` — four real renders: title table, resonance clash, win, loss

MIT licensed. Original idea, names, art (CSS/SVG) and sounds (WebAudio synthesis).
