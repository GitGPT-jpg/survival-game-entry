[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/GitGPT-jpg/survival-game-entry/rank.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/GitGPT-jpg/survival-game-entry/reward.svg)](https://make.fun/competitions/best-survival-game-20261130-2200)

# Emberfall Vale — a survival game

A complete, original survival game that runs offline in a desktop browser from
static files. You wake in a wild vale at dawn with an axe, an empty belly and
a whole day to prepare — because when night falls, the ashwolves come out of
the treeline, and only campfire light holds them back.

## How to play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no network requests, no files outside `game/`.

| Input | Action |
| --- | --- |
| WASD / arrow keys | Walk |
| Mouse click | Walk to a spot, chop / mine / pick nearby, attack a wolf |
| Space | Swing your axe at the nearest tree, rock, bush or wolf |
| 1 / 2 / 3 | Pick a blueprint: campfire, fence, lean-to — then click the ground to build |
| Q | Eat berries (roast first, if you have any) |
| C | Cook raw meat at a nearby campfire |
| Enter / R | Start / try again after game over |
| M | Mute |

## Surviving the vale

- **Gather by day.** Chop oaks and pines for wood, mine rocks for stone, pick
  emberberries from bushes, gather fiber tufts and mushrooms.
- **Build before dusk.** A campfire (5 wood + 3 stone) keeps ashwolves at bay;
  fences slow them down; a lean-to slowly heals you while you rest beside it.
- **Eat or starve.** Hunger drains all day and faster at night. Berries help;
  roast meat from a wolf, cooked at your fire, fills you properly.
- **Fear the night.** Ashwolves spawn at dusk, chase you when close and bite
  hard. Three axe hits bring one down — and its meat is dinner.
- **Day and night.** Each day lasts 150 seconds. Survive as many days as you
  can; the game ends when your health reaches zero.

## What is in this repository

- `main.ts` — the hand-in program (Node 22, standard library only): copies
  `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/` — the playable game as static files: `index.html` plus ES modules
  under `game/src/`, one job per file:
  - `config.js` — tuning numbers; `random.js` — seeded RNG
  - `world.js` — terrain, the day/night clock, the simulation step, movement, hunger and health
  - `creatures.js` — ashwolf behaviour: stalk, chase, fear fire, flee at dawn
  - `crafting.js` — gathering nodes, inventory slots, build costs
  - `render.js` — the vale, the night, the HUD
  - `input.js` — keyboard and mouse; `audio.js` — synthesized WebAudio sounds
  - `shots.js` — the four screenshot scenes (`?shot=start|gather|night|build`)
  - `main.js` — bootstrap and game loop
- `screenshots/` — four real renders of the game's own code, taken in Chrome.
- `LICENSE` — MIT.

## Screenshots

The cover (`1-start.jpg`) is the title over the vale at dawn; `2-gather.jpg`
is a morning of chopping with a filling inventory; `3-night.jpg` is night at
the campfire with ashwolves closing in; `4-build.jpg` is a settled camp at
golden hour. Each was staged by the game's own autopilot (`shots.js`) playing
the real rules forward from a fixed seed, then captured in desktop Chrome.

## Sound

All sound is synthesized live with WebAudio (chops, pickups, howls, night
wind). There are no audio files and nothing is fetched from the network.

## License

MIT — see `LICENSE`.
