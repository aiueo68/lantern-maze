# 🏮 Lantern Maze

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/aiueo68/lantern-maze/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/aiueo68/lantern-maze/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A night-garden maze game for the browser. You are the lantern-bearer: fetch
each coloured key, open its matching door, gather coins for lantern time,
dodge the purple thorns, and reach the glowing red gate before your lantern
burns out. The explorer's map fills in as you walk, so a wrong turn is never
wasted — but it always costs time.

## Play

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

- **WASD / arrow keys** — walk the garden
- **Click** a corridor — stroll there along the shortest open route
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
| `game/render.js` | Canvas art: hedges, lantern glow, red gate |
| `game/minimap.js` | The fog-of-war explorer's map |
| `game/audio.js` | WebAudio-synthesised sound, no audio files |
| `game/levels.js` | Difficulty ladder and scoring |
| `main.ts` | Hands `game/` + `screenshots/` in with a dossier |

Every level is generated from a seed and guaranteed solvable: each locked
door stands on the true route and its key waits in the region before it,
usually down a dead end. Later levels braid dead ends into loops, add doors,
and shorten the lantern.

MIT licensed. Built for the make.fun best-maze-game bounty.
