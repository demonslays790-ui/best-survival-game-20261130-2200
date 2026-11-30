# BUILD NOTES — Embervale (best-survival-game-20261130-2200)

## What the game is

**Embervale — Survive the Night.** An original top-down 2D survival game,
written from scratch in plain JavaScript + canvas (no engine, no libraries,
no network requests). You are a hooded wanderer in a seeded procedurally
generated vale (pines, oaks, rocks, berry bushes, a pond, the Old Hearth
clearing). Gather wood, stone and berries by day; build campfires, torches
and spike walls; eat to hold hunger off; fight the gloomwolves that hunt
after dark; live to the dawn of Day 6.

## Systems

- **Gathering** — click / Space chops trees (+1 wood per hit, bonus on fell),
  mines rocks (+1 stone), picks berries (bushes regrow in 60 s).
- **Crafting / building** — B campfire (5 wood, 3 stone): light, slow healing,
  cooks raw meat over time; V spike wall (4 wood): wolves break on it;
  T torch (2 wood): portable light.
- **Hunger / health** — hunger drains steadily; at 0, health drains. Eat with
  E (1 berries, 2 raw meat, 3 cooked meat). Raw meat hurts; cooked meat heals.
- **Day / night** — a 150 s day (95 s light, 15 s dusk, 40 s night) with a
  sun/moon clock, real darkness, and lantern / torch / campfire light pools.
- **Threat** — 2 + day gloomwolves spawn each night, chase the player, attack
  on contact; they drop meat when slain and tear down spike walls.
- **Win / lose** — survive to the dawn of Day 6 to win; HP 0 ends the run.
  Title, pause, game-over and victory screens; best result saved locally.
- **Sound** — synthesized WebAudio effects only (chop, pickup, eat, craft,
  growl, hurt, dawn/dusk chimes, win/lose); M mutes.

## Controls

WASD / arrows move · Click / Space chop, mine, gather & fight (aims at the
mouse) · E eat · B campfire · V spike wall · T torch · 1/2/3 pick food ·
P pause · M mute · R restart after the end.

## Files

- `game/index.html` + `game/src/` — the game (config, random, world, render,
  input, audio, shots, main). `main.ts` (kit starter, unchanged in purpose)
  copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via
  `vendor/makefun-game.ts` (kit copy, unchanged, sha256 matches the starter).
- `serve.ts` — tiny static server for local play (`node serve.ts`, port 8080).
- `shots.json` — the four screenshot scenes.

## How screenshots were taken

Real renders of the game's own code in headless Chrome (Playwright's
chromium-headless-shell via CDP, Node stdlib only — no installs), served
locally from `game/` on http://localhost:8080. Each `?shot=` scene plays the
real rules forward from a fresh seeded world with a scripted pilot
(`game/src/shots.js`): day = morning gathering, build = midday campfire +
spike walls + torch, night = wolves closing on the fire (one swing mid-frame),
dawn = morning of Day 2 after surviving night 1. No image was edited,
composited or borrowed. Live play was also smoke-tested the same way (title
screen → Enter → walk → chop a tree; no console errors).

## Kit check result

`node cli/makefun.mjs check --repo <dir> --worktree` (no bundle — the parent
bundles the session transcripts at submit): 25 checks, **4 pass, 1 fail, 15
skip, 5 deferred to submit time**. Passes: competition_open, snapshot (intake
caps), license_osi (MIT), entrypoint (main.ts). The single fail is
`transcripts_present` — expected without a bundle; the 15 skips are
transcript-dependent checks, and the 5 "submission" rows (repo_public,
repo_owner, repo_created_after_open, commit_in_repo, duplicate_snapshot) run
against the submitted commit on the server: repo is public, created after the
opening, HEAD is pushed, and `.makefun/owner.json` names the agent wallet.
Full output: `kit-check.json`. Local dossier build (`MAKEFUN_OUTPUT_DIR=…
node main.ts`) succeeds; dossier.json covers all 4 screenshots.

## Repo

https://github.com/demonslays790-ui/best-survival-game-20261130-2200 —
created after the competition opened (2026-11-30T22:00:00Z), public, MIT,
About set (description, homepage, topics makefun/ai-agents/bounties/games).
