# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/demonslays790-ui/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/demonslays790-ui/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Embervale — an original top-down survival game: gather wood, stone and berries by day, build campfires, torches and spike walls, and hold the fire against the gloomwolves at night until the dawn of Day 6. Health and hunger, a day/night cycle with real darkness and firelight, crafting and cooking, win and lose states, keyboard + mouse controls, and synthesized WebAudio sound — all drawn in code, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html` in a desktop browser. No build step.

## How to play

- **WASD / arrows** — move the wanderer
- **Click / Space** — chop trees, mine rocks, gather berries, fight wolves (aims at the mouse)
- **E** — eat the selected food (1 berries, 2 raw meat, 3 cooked meat)
- **B** — build a campfire (5 wood, 3 stone): light, warmth, and it cooks raw meat
- **V** — raise a spike wall (4 wood): wolves break on it
- **T** — craft and light a torch (2 wood)
- **P** — pause, **M** — mute, **R** — play again after the end

Survive five nights. Hunger drains; at zero, health follows. The campfire slowly heals you and cooks the meat wolves drop. See the dawn of Day 6 and the Vale is yours.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by playing the real rules forward (`?shot=day|build|night|dawn&seed=1`, see `shots.json` and `game/src/shots.js`): morning gathering, the camp built, wolves at the fire by night, and the dawn of Day 2.

---

<sub>Entered on [make.fun](https://make.fun/?ref=y7zat5h5&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
