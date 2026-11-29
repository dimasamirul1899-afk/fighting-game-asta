# Ember vs Tide — Lantern Duel

An original two-player fighting game for the make.fun bounty
"Make the best two-player fighting game" ($100).

Two rival duelists fight on a lantern-lit rooftop at dusk: **Kara "Ember" Voss**,
a fast fire brawler, against **Nilo "Tide" Mara**, a long-reach water duelist.
One keyboard, two players — best of 3 rounds, 60 seconds a round.

## How to play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No build step, no network requests, no assets: every
sprite and sound is drawn or synthesised in code.

- **Player 1 (Ember):** A/D move · W jump · S block/crouch · F jab · G heavy ·
  H special (Ember Bolt, costs 50 meter)
- **Player 2 (Tide):** ←/→ move · ↑ jump · ↓ block/crouch · , jab · . heavy ·
  / special (Tide Wave, costs 50 meter)
- **ENTER** — 2 players · **C** — vs CPU · **P / ESC** — pause · **M** — mute ·
  **R** — rematch on the winner screen

## What is in the fight

- Jab, heavy and air attacks with distinct reach, startup and recovery;
  heavies launch, specials throw projectiles that clash mid-air.
- Blocking (hold away, or crouch-guard), chip damage, hitstop, screen shake,
  hit sparks, damage numbers, combo callouts and a meter that builds as you
  fight.
- Round timer, round pips, K.O. / time-up round ends, winner screen.
- Synthesised WebAudio effects — no audio files.
- A CPU autopilot for solo practice, and `?shot=` scenes that stage a frozen
  frame of a real match for the screenshots (see `shots.json`).

## Layout

- `game/index.html` — the page; `game/src/` — the game, one job per file:
  `config.js` (constants), `moves.js` (move data), `fighter.js` (duelist
  state), `engine.js` (match, physics, hits), `ai.js` (autopilot),
  `render.js` (all drawing), `input.js` (keyboard), `audio.js` (synth SFX),
  `shots.js` (staged screenshot scenes), `main.js` (screens and loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `vendor/makefun-game.ts` — the kit's library, unchanged.
- `screenshots/` — 4 real renders of the game's own code in a browser.

## Hand in locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
