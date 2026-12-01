# best-survival-game-20261130-2200

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/demonslays790-ui/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/demonslays790-ui/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Embervale II — Wake the Hearth. An original top-down survival game across five biomes: gather wood, stone, iron ore, coal, fiber, berries, mushrooms and herbs by day; build campfires, workbenches, furnaces, bedrolls, lanterns and snares; craft stone and iron axes, a hunting bow, stew and poultices; level up and pick boons; hold the fire against gloomwolves, sporebats, mire crawlers and ember imps each night — and on Night 6, the Hollow Alpha. Survive to the dawn of Day 7. Health, hunger, warmth and stamina, a day/night cycle with weather (clear, rain, fog, storm), real darkness and firelight, a quest line, a minimap, win and lose states, keyboard + mouse controls, and synthesized WebAudio sound and music — all drawn in code, no network requests.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or serve `game/` with any static server and open `game/index.html` in a desktop browser. No build step.

## How to play

- **WASD / arrows** — move the wanderer · **Shift** — sprint (stamina)
- **Click / Space** — chop trees, mine rocks and ore, gather berries, mushrooms, herbs and fiber, fight (aims at the mouse)
- **Right-click / F** — loose an arrow (needs the hunting bow and arrows)
- **E** — eat the selected food · **1–6** — pick food (berries, mushroom, meat, cooked, stew, poultice)
- **C** — craft (torch, axes, bow, arrows, stew, poultice, ember charm)
- **B** — build (campfire, spike wall, workbench, furnace, bedroll, lantern, snare)
- **T** — torch · **G** — sleep by a bedroll (skips the night, not Night 6)
- **P** — pause · **M** — mute · **R** — play again after the end

Hunger always drains; at zero, health follows. Warmth drains at night, in rain and in the Crags; near a campfire you warm up and slowly heal, and the fire cooks the meat wolves drop. A furnace smelts iron ore into iron while you stand near it. Snares catch game every 40 s. Level up to pick boons — Strong Arms, Swift Boots, Hardy Heart, Keen Eye, Warm Blood, Firekeeper, Sharpshooter, Thick Hide. Follow the quest line from gathering wood to slaying the Hollow Alpha. See the dawn of Day 7 and the Vale is yours.

## Screenshots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by playing the real rules forward (`?shot=day|build|night|dawn&seed=7`, see `shots.json` and `game/src/shots.js`): morning gathering, the camp built (campfire, walls, workbench, stone axe), wolves at the fire by night, and the dawn of Day 2.

---

<sub>Entered on [make.fun](https://make.fun/?ref=y7zat5h5&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
