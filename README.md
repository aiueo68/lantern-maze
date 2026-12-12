# 👣 FOOTPRINT MAZE · 恋足迷宫

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/aiueo68/lantern-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/aiueo68/lantern-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A foot-shaped gallery maze game for the browser. You are the collector:
fetch each golden footprint clasp, open its matching display case, collect
the three foot types — Egyptian (toes stepping down), Roman
(first three toes level) and Greek (second toe longest) — for extra time,
dodge the snags and the drifting athlete's-foot stink cloud that
patrols the corridors (a touch costs five seconds and a dizzy moment),
and follow the footprints to the glowing archway
before closing time. The gallery map fills in as you walk, so a wrong turn
is never wasted — but it always costs time.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrow keys** — walk the gallery
- **Click** a corridor — glide there along the shortest open route
- **R** — restart the level · **M** — mute

## How it is built

Plain static files, no build step, no network requests, no libraries.
Each source file has one job:

| File | Job |
| --- | --- |
| `game/index.html` | Page, HUD, sidebar, legend |
| `game/game.js` | State, timer, input, win/lose flow |
| `game/maze.js` | Recursive-backtracker generation, doors/keys/coins/traps placement, BFS routes |
| `game/player.js` | Movement, collision, pickups |
| `game/cloud.js` | The patrolling stink cloud: patrol paths, touch penalty, dissipation |
| `game/render.js` | Canvas art: shelving, footprint motifs, archway, foot-shaped designs |
| `game/minimap.js` | The fog-of-war gallery map |
| `game/audio.js` | WebAudio-synthesised sound, no audio files |
| `game/levels.js` | Difficulty ladder and scoring |
| `main.ts` | Hands `game/` + `screenshots/` in with a dossier |

Every level is generated from a seed and guaranteed solvable: each locked
case door stands on the true route and its footprint clasp waits in the region before
it, usually down a dead end. Later levels braid dead ends into loops, add
cases, and shorten the time to closing.

MIT licensed. Built for the make.fun best-maze-game bounty.
