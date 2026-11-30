// The screenshot scenes behind ?shot=day|build|night|dawn. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by
// a simple scripted pilot (walk to the nearest tree, chop it; gather berries;
// build by the hearth; stand by the fire at night and fight the wolves), so the
// frame is what a short game really looks like and the same seed always gives
// the same frame. No state is faked: every count on screen was earned by play.

import { STEP, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { isNight, phaseOf, stepWorld } from './world.js';
import { createVirtualInput } from './input.js';

const SAMPLE = STEP;

/** Drive the virtual keys toward (x, y); returns true when arrived. */
function driveTo(input, world, x, y, arrive = 26) {
  const p = world.player;
  const d = dist(p.x, p.y, x, y);
  input.keys.clear();
  if (d <= arrive) return true;
  const dx = x - p.x;
  const dy = y - p.y;
  if (dx > 12) input.keys.add('right');
  if (dx < -12) input.keys.add('left');
  if (dy > 12) input.keys.add('down');
  if (dy < -12) input.keys.add('up');
  return false;
}

function nearest(list, x, y, pred) {
  let best = null;
  let bestD = Infinity;
  for (const e of list) {
    if (pred && !pred(e)) continue;
    const d = dist(x, y, e.x, e.y);
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

function aimAt(input, world, camera, x, y) {
  input.mouseX = clamp(x - camera.x, 0, 1280);
  input.mouseY = clamp(y - camera.y, 0, 720);
}

function stepOnce(world, input, audio, camera) {
  // The camera follows the player, so re-aim it every step.
  const p = world.player;
  camera.x = clamp(p.x - 640, 0, WORLD.width - 1280);
  camera.y = clamp(p.y - 360, 0, WORLD.height - 720);
  stepWorld(world, SAMPLE, input, audio, camera);
  input.pressed.clear();
  input.clicked = false;
}

/** Eat when hungry: berries first, then campfire-cooked meat, then raw meat. */
function tendNeeds(input, world) {
  const p = world.player;
  if (p.hunger >= 60) return;
  if (world.inv.berries > 0) {
    world.foodSel = 0;
    input.pressed.add('eat');
  } else if (world.inv.cooked > 0) {
    world.foodSel = 2;
    input.pressed.add('eat');
  } else if (world.inv.meat > 0 && p.hp > 30) {
    world.foodSel = 1;
    input.pressed.add('eat');
  }
}

/** Run `n` steps while the pilot function steers each step. */
function runFor(world, input, audio, camera, seconds, pilot) {
  const n = Math.round(seconds / SAMPLE);
  for (let i = 0; i < n; i += 1) {
    tendNeeds(input, world);
    pilot(i);
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function chopNearestTree(world, input, audio, camera, wantWood) {
  const p = world.player;
  let guard = 0;
  while (world.inv.wood < wantWood && guard < 60 * 120) {
    guard += 1;
    tendNeeds(input, world);
    const t = nearest(world.trees, p.x, p.y);
    if (!t) break;
    if (driveTo(input, world, t.x, t.y, 62)) {
      aimAt(input, world, camera, t.x, t.y);
      input.clicked = true;
    }
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function mineNearestRock(world, input, audio, camera, wantStone) {
  const p = world.player;
  let guard = 0;
  while (world.inv.stone < wantStone && guard < 60 * 120) {
    guard += 1;
    tendNeeds(input, world);
    const r = nearest(world.rocks, p.x, p.y);
    if (!r) break;
    if (driveTo(input, world, r.x, r.y, 60)) {
      aimAt(input, world, camera, r.x, r.y);
      input.clicked = true;
    }
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function gatherBerries(world, input, audio, camera, want) {
  const p = world.player;
  let guard = 0;
  while (world.inv.berries < want && guard < 60 * 120) {
    guard += 1;
    tendNeeds(input, world);
    const b = nearest(world.bushes, p.x, p.y, (e) => e.berries > 0);
    if (!b) break;
    if (driveTo(input, world, b.x, b.y, 56)) {
      aimAt(input, world, camera, b.x, b.y);
      input.clicked = true;
    }
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function buildCampfireHere(world, input, audio, camera) {
  // Walk to the clearing by the Old Hearth, face the open ground, build.
  const p = world.player;
  const hx = WORLD.width / 2 + 90;
  const hy = WORLD.height / 2 + 60;
  let guard = 0;
  while (guard < 60 * 60) {
    guard += 1;
    if (driveTo(input, world, hx, hy, 20)) break;
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) return;
  }
  p.facing = Math.PI / 2;
  input.pressed.add('campfire');
  stepOnce(world, input, audio, camera);
}

function buildWallHere(world, input, audio, camera, dx, dy) {
  const p = world.player;
  p.facing = Math.atan2(dy - p.y, dx - p.x);
  input.pressed.add('wall');
  stepOnce(world, input, audio, camera);
}

function lightTorch(world, input, audio, camera) {
  input.pressed.add('torch');
  stepOnce(world, input, audio, camera);
}

/** Let the clock run forward until the phase is `phase` (or the guard ends). */
function waitPhase(world, input, audio, camera, phase, maxSeconds) {
  const n = Math.round((maxSeconds || 200) / SAMPLE);
  for (let i = 0; i < n; i += 1) {
    if (phaseOf(world) === phase) return;
    tendNeeds(input, world);
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) return;
  }
}

/** Fight the nearest wolf while standing by the fire; returns wolves slain. */
function fightWolves(world, input, audio, camera, seconds) {
  const p = world.player;
  const startSlain = world.stats.wolvesSlain;
  runFor(world, input, audio, camera, seconds, () => {
    const w = nearest(world.wolves, p.x, p.y);
    if (!w) {
      input.keys.clear();
      return;
    }
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > 60) {
      driveTo(input, world, w.x, w.y, 58);
    } else {
      input.keys.clear();
      aimAt(input, world, camera, w.x, w.y);
      input.clicked = true;
    }
  });
  return world.stats.wolvesSlain - startSlain;
}

function idleByFire(world, input, audio, camera, seconds) {
  // Stand by the fire and watch: no swinging, so the wolves stay alive
  // and visible for the frame.
  runFor(world, input, audio, camera, seconds, () => {
    input.keys.clear();
  });
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: day (morning gather), build (midday, campfire + walls),
 * night (wolves at the fire), dawn (morning after the first night).
 */
export function stageShot(name, world, audio, camera) {
  const input = createVirtualInput();
  world.toasts.length = 0;
  if (name === 'day') {
    chopNearestTree(world, input, audio, camera, 6);
    gatherBerries(world, input, audio, camera, 5);
    // End mid-swing at a second tree so the frame shows gathering in action.
    const p = world.player;
    const t = nearest(world.trees, p.x, p.y);
    if (t) {
      let guard = 0;
      while (guard < 60 * 30) {
        guard += 1;
        if (driveTo(input, world, t.x, t.y, 62)) {
          aimAt(input, world, camera, t.x, t.y);
          input.clicked = true;
          break;
        }
        stepOnce(world, input, audio, camera);
      }
      stepOnce(world, input, audio, camera);
    }
    return { screen: 'play', input };
  }
  if (name === 'build') {
    chopNearestTree(world, input, audio, camera, 12);
    mineNearestRock(world, input, audio, camera, 6);
    gatherBerries(world, input, audio, camera, 6);
    buildCampfireHere(world, input, audio, camera);
    const fire = world.structures.find((s) => s.kind === 'campfire');
    if (fire) {
      buildWallHere(world, input, audio, camera, fire.x - 90, fire.y - 40);
      buildWallHere(world, input, audio, camera, fire.x + 90, fire.y - 40);
      lightTorch(world, input, audio, camera);
      // Walk back beside the fire for the portrait.
      let guard = 0;
      while (guard < 60 * 20) {
        guard += 1;
        if (driveTo(input, world, fire.x + 40, fire.y + 70, 16)) break;
        stepOnce(world, input, audio, camera);
      }
      world.player.facing = -Math.PI / 2;
    }
    return { screen: 'play', input };
  }
  if (name === 'night') {
    chopNearestTree(world, input, audio, camera, 9);
    mineNearestRock(world, input, audio, camera, 3);
    gatherBerries(world, input, audio, camera, 5);
    buildCampfireHere(world, input, audio, camera);
    lightTorch(world, input, audio, camera);
    waitPhase(world, input, audio, camera, 'night', 200);
    // Let the wolves close in on the firelight, then take one swing at the
    // nearest — the pack stays alive and visible for the frame.
    idleByFire(world, input, audio, camera, 4);
    const w = nearest(world.wolves, world.player.x, world.player.y);
    if (w) {
      aimAt(input, world, camera, w.x, w.y);
      input.clicked = true;
      stepOnce(world, input, audio, camera);
    }
    return { screen: 'play', input };
  }
  // dawn: survive the first night, greet day 2 by the fire.
  chopNearestTree(world, input, audio, camera, 9);
  mineNearestRock(world, input, audio, camera, 3);
  gatherBerries(world, input, audio, camera, 6);
  buildCampfireHere(world, input, audio, camera);
  lightTorch(world, input, audio, camera);
  waitPhase(world, input, audio, camera, 'night', 200);
  // Fight through the night in bursts; rest by the fire between waves.
  for (let round = 0; round < 6 && !world.over; round += 1) {
    fightWolves(world, input, audio, camera, 5);
    if (phaseOf(world) === 'day') break;
    if (isNight(world)) idleByFire(world, input, audio, camera, 3);
    if (phaseOf(world) === 'day') break;
  }
  waitPhase(world, input, audio, camera, 'day', 200);
  // A last look at the camp in the morning light.
  const fire = world.structures.find((s) => s.kind === 'campfire');
  if (fire && !world.over) {
    let guard = 0;
    while (guard < 60 * 20) {
      guard += 1;
      if (driveTo(input, world, fire.x + 40, fire.y + 70, 16)) break;
      stepOnce(world, input, audio, camera);
    }
    world.player.facing = -Math.PI / 2;
  }
  return { screen: world.over ? 'over' : 'play', input };
}
