# BUILD NOTES — Embervale II: Wake the Hearth (best-survival-game-20261130-2200 v2)

## What the game is

**Embervale II — Wake the Hearth.** An original top-down 2D survival game,
written from scratch in plain JavaScript + canvas (no engine, no libraries,
no network requests). A v2 content-depth rebuild of the v1 entry (which ranked
3522 of 5597, score 0.4586 in blind round 1): same Vale, same wanderer, but a
far deeper game — five biomes, twelve resources, five creatures plus a boss,
crafting, base-building, weather, XP boons and a quest line. Win by surviving
to the dawn of Day 7; slaying the Hollow Alpha on Night 6 is the quest finale.

## What v2 adds over v1

- **Five biomes** (was one meadow): Ember Meadow, Pinewood (NW), Stone Crags
  (NE), the Mire (S, pond + reeds), Ashen Hollow (SE, shrine + ember shards),
  each with its own ground tint, resources and mood; minimap shows them.
- **12 resources** (was 5): wood, stone, iron ore, iron, coal, fiber,
  berries, mushroom, herb, meat, cooked, stew, poultice, hide, ember shard,
  arrows. Ore veins (iron/coal) in the Crags, mushrooms in Pinewood/Mire,
  herbs in the Mire, reeds + grass tufts for fiber, ember-shard nodes in the
  Hollow.
- **7 structures** (was 3): campfire, spike wall, workbench, furnace (smelts
  ore to iron while you stand near), bedroll (sleep through the night — not
  Night 6), lantern (wide light), snare (catches game every 40 s).
- **8 recipes** (was implicit): torch, stone axe, iron axe, hunting bow,
  arrows ×5, mushroom stew, herbal poultice, ember charm — some need a
  workbench / campfire / furnace nearby. Craft menu (C) and build menu (B),
  both with number-key shortcuts.
- **Ranged combat**: hunting bow + arrows (right-click / F), projectiles with
  hit detection. Three axe tiers (hands / stone / iron) with rising damage
  and yield.
- **5 enemy types with distinct AI** (was 1): gloomwolf (pack hunter, shy of
  fire), sporebat (weaving flyer, Night 2+), mire crawler (slow tank, also
  by day in the Mire), ember imp (fast zig-zag, Night 3+), and the boss
  **Hollow Alpha** (620 HP, charges, summons 2 wolves at half health) on
  Night 6. Night packs escalate with the night number.
- **XP + boons**: gathering, crafting, building and slaying earn XP; each
  level offers 1 of 3 boons (Strong Arms, Swift Boots, Hardy Heart, Keen Eye,
  Warm Blood, Firekeeper, Sharpshooter, Thick Hide), up to 3 stacks each.
- **Warmth + stamina**: warmth drains at night, in rain and in the Crags and
  the pond; fire and torch restore it; below 25 you freeze and lose HP.
  Sprint (Shift) drains stamina.
- **Weather**: clear / rain / fog / storm, rolled each dawn (storms from Day
  3): rain chills and dims torchlight, fog cuts visibility, storms add
  lightning flashes and thunder.
- **Quest line**: 11 sequential objectives with small rewards (gather wood →
  stone → campfire → stone axe → workbench → iron ore → iron axe → survive
  Night 3 → lantern → slay the Alpha → dawn of Day 7).
- **HUD**: HP / hunger / warmth / stamina bars, XP bar, day clock with
  weather, quest tracker, biome name, minimap (biomes, pond, campfires gold,
  enemies red, player white), boss health bar, inventory strip, toasts,
  controls hint. Title / pause / game-over / victory screens; best run saved.
- **Sound**: synthesized WebAudio effects (chop, mine, pickup, eat, craft,
  build, growl, boss roar, dawn/dusk chimes, level-up, thunder, win/lose)
  plus a quiet pentatonic music bed that changes at night. M mutes.

## Files

- `game/index.html` + `game/src/` — the game, 15 source files, 3,245 lines
  total: `config.js` (tuning, recipes, boons, objectives, palette),
  `random.js`, `input.js`, `audio.js`, `state.js` (world gen, clock, weather,
  shared helpers), `player.js` (needs, eating, boons, sleep), `enemies.js`
  (AI, spawning, boss), `crafting.js` (recipes, buildings), `combat.js`
  (melee, bow, gathering), `sim.js` (the 60 Hz step), `render.js` (world,
  entities, lighting, weather), `hud.js` (HUD, menus, screens),
  `shots.js` (screenshot pilot), `main.js` (loop, menu key routing).
- `main.ts` (written in this session) copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via `vendor/makefun-game.ts` (kit
  copy, unchanged, sha256 dc671875…).
- `serve.ts` — tiny static server for local play (`node serve.ts`, port 8080).
- `shots.json` — the four screenshot scenes. `playtest.mjs` — live play-test
  driver (title → start → walk → chop → craft/build menus) over CDP.

## How screenshots were taken

Real renders of the game's own code in headless Chrome (Playwright's
chromium-headless-shell via CDP, Node stdlib only — no installs), served
locally from `game/` on http://localhost:8080, using the existing
`~/workspace/makefun/shot-driver.mjs`. Each `?shot=` scene plays the real
rules forward from a fresh seeded world with a scripted pilot
(`game/src/shots.js`): day = morning gathering, build = campfire + walls +
workbench + stone axe, night = wolves at the fire, dawn = morning of Day 2
after surviving night 1. No image was edited, composited or borrowed.

Screenshots (all 1280×720 JPEG):

- `screenshots/1-day.jpg` (72,019 bytes) — morning gathering, quest + HUD
- `screenshots/2-build.jpg` (70,356 bytes) — camp: fire, walls, workbench
- `screenshots/3-night.jpg` (63,657 bytes) — three wolves at the fire
- `screenshots/4-dawn.jpg` (73,147 bytes) — Day 2 dawn, camp intact

## How it was tested

- `node --check` on every module as ESM: all parse.
- Headless Node runs of the sim (no DOM): all four `stageShot` scenes end in
  the intended state (day 10.5 s in, wood 8; build 105 s, campfire + 2 walls
  + workbench, stone axe crafted; night 142 s, 3 wolves at the fire; dawn
  Day 2, survived, 1–3 wolves slain). Boss test: Alpha spawns Night 6
  (620 HP), summons wolves at half health, is slayable (+3 shards); a pilot
  that stays by the fire and eats survives Night 6 (min HP 86/115) and wins
  at the dawn of Day 7.
- Live play-test in headless Chrome (`playtest.mjs`): title → Enter → walk
  (WASD) → click to chop (Wood 1, XP 1/20) → craft menu (C) → build menu (B);
  **no page console errors** in any run.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` (local verification only — not a
  kit check, bundle or submit): dossier.json 494,625 bytes, text 118,318
  bytes (cap 163,840), all 15 source files included whole, no truncation;
  4 screenshots copied; game/ 117,301 bytes (cap 48 MiB); index.html 968
  bytes (cap 1 MiB). `out/` was deleted after verification.

## Bugs found and fixed during the build

1. Pilot steering deadlock: axis-aligned keys wedged the player against a
   tree trunk 169 px from a rock for 150 s (then night cold killed it).
   Fixed with stuck detection + perpendicular sidestepping in `shots.js`
   `driveTo`.
2. Render camera bug: world entities were drawn at raw world coordinates
   while the ground used a camera-offset source rect, so the player and
   structures were invisible except in the NW corner. Fixed by translating
   the world layer by the camera in `render.js`.
3. Night wolves spawned outside their sense range (620–760 px vs 580 px)
   and wandered instead of hunting. Spawn moved to 480–600 px.
4. `gainXp` could silently skip a boon choice when one gain crossed two
   thresholds. Now one level per gain; the prompt fires for each.
5. Craft/build menu rows overlapped (cost text collided with names).
   Rebuilt as two-line rows (name + cost, then hint).
6. Quest panel text was clipped by a leftover `textAlign = 'center'` from
   the minimap caption. Reset to left before the quest text.

## Known weaknesses

- The boss is killable by a standing player with an iron axe and a campfire;
  the challenge on Night 6 is the pack around it, not the Alpha alone.
- The dawn screenshot's player stands partly behind a bush near the fire.
- Weather is rolled per day from a day-seeded RNG, so a given seed always
  gets the same weather sequence (fine for screenshots; live play varies
  with the seed).
- No touch controls; keyboard + mouse only, as the bounty specifies.
- The v1 entry's round-1 score (0.4586) was for the old build; this v2 was
  not graded — the parent submits it as a new commit on the same repo.

## Controls

WASD / arrows move · Shift sprint · Click / Space chop, mine, gather & fight
(aims at the mouse) · Right-click / F bow · E eat · 1–6 pick food · C craft ·
B build · T torch · G sleep by a bedroll · P pause · M mute · R restart after
the end.
