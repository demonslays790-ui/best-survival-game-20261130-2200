// Embervale II — the screenshot scenes behind ?shot=day|build|night|dawn.
// Each one plays the real rules forward from a fresh world for a fixed number
// of steps, steered by a simple scripted pilot (walk to the nearest node,
// gather it; build by the hearth; stand by the fire at night and fight), so
// the frame is what a short game really looks like and the same seed always
// gives the same frame. No state is faked: every count on screen was earned
// by play.

import { STEP, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { isNight, phaseOf } from './state.js';
import { stepWorld } from './sim.js';
import { createVirtualInput } from './input.js';
import { buildStructure, craftRecipe } from './crafting.js';
import { applyBoon } from './player.js';

const SAMPLE = STEP;

/**
 * Drive the virtual keys toward (x, y); returns true when arrived.
 * Trees and rocks block the straight line, and axis-aligned keys alone can
 * wedge the player against a trunk forever, so the steering watches progress:
 * if the player has not closed in for half a second, it sidesteps sideways
 * (perpendicular to the main direction) for a beat, which slides it around
 * the obstacle. The sidestep direction alternates so it cannot ping-pong.
 */
function driveTo(input, world, x, y, arrive = 26) {
  const p = world.player;
  const d = dist(p.x, p.y, x, y);
  if (d <= arrive) return true;
  const st = input._steer || (input._steer = { check: 0, lastD: d, side: 1, sideT: 0 });
  const dx = x - p.x;
  const dy = y - p.y;
  input.keys.clear();
  if (dx > 12) input.keys.add('right');
  if (dx < -12) input.keys.add('left');
  if (dy > 12) input.keys.add('down');
  if (dy < -12) input.keys.add('up');
  if (st.sideT > 0) {
    st.sideT -= 1;
    // Sidestep perpendicular to the dominant axis of travel.
    if (Math.abs(dx) >= Math.abs(dy)) input.keys.add(st.side > 0 ? 'up' : 'down');
    else input.keys.add(st.side > 0 ? 'right' : 'left');
  } else {
    st.check += 1;
    if (st.check >= 30) {
      st.check = 0;
      if (d > st.lastD - 4) {
        st.sideT = 48;
        st.side = -st.side;
      }
      st.lastD = d;
    }
  }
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
  const p = world.player;
  camera.x = clamp(p.x - 640, 0, WORLD.width - 1280);
  camera.y = clamp(p.y - 360, 0, WORLD.height - 720);
  stepWorld(world, SAMPLE, input, audio, camera);
  // A level-up is a real choice: the pilot takes the first boon offered,
  // the way a player picking quickly would.
  if (world.levelUp) {
    applyBoon(world, world.levelUp.choices[0]);
    world.levelUp = null;
  }
  input.pressed.clear();
  input.clicked = false;
  input.rightClicked = false;
}

function tendNeeds(input, world) {
  const p = world.player;
  // Hurt and holding food: eat for the health even when hunger is fine.
  if (p.hp < 55 && world.inv.berries > 0) {
    world.foodSel = 0;
    input.pressed.add('eat');
    return;
  }
  if (p.hunger >= 60) return;
  if (world.inv.berries > 0) {
    world.foodSel = 0;
    input.pressed.add('eat');
  } else if (world.inv.stew > 0) {
    world.foodSel = 4;
    input.pressed.add('eat');
  } else if (world.inv.cooked > 0) {
    world.foodSel = 3;
    input.pressed.add('eat');
  } else if (world.inv.meat > 0 && p.hp > 30) {
    world.foodSel = 2;
    input.pressed.add('eat');
  }
}

/** Run `seconds` of game while the pilot steers each step. */
function runFor(world, input, audio, camera, seconds, pilot) {
  const n = Math.round(seconds / SAMPLE);
  for (let i = 0; i < n; i += 1) {
    tendNeeds(input, world);
    pilot(i);
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function gatherNode(world, input, audio, camera, list, want, kind, arrive = 62) {
  const p = world.player;
  let guard = 0;
  while (world.inv[kind] < want && guard < 60 * 150) {
    guard += 1;
    tendNeeds(input, world);
    const node = nearest(list, p.x, p.y);
    if (!node) break;
    if (driveTo(input, world, node.x, node.y, arrive)) {
      aimAt(input, world, camera, node.x, node.y);
      input.clicked = true;
    }
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function gatherBerries(world, input, audio, camera, want) {
  const p = world.player;
  let guard = 0;
  while (world.inv.berries < want && guard < 60 * 150) {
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

function gatherFiber(world, input, audio, camera, want) {
  const p = world.player;
  let guard = 0;
  while (world.inv.fiber < want && guard < 60 * 150) {
    guard += 1;
    tendNeeds(input, world);
    const t = nearest(world.tufts, p.x, p.y, (e) => e.fiber > 0);
    if (!t) break;
    if (driveTo(input, world, t.x, t.y, 40)) {
      aimAt(input, world, camera, t.x, t.y);
      input.clicked = true;
    }
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) break;
  }
}

function buildHere(world, input, audio, camera, kind, tx, ty) {
  const p = world.player;
  let guard = 0;
  while (guard < 60 * 60) {
    guard += 1;
    if (driveTo(input, world, tx, ty, 20)) break;
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) return false;
  }
  p.facing = Math.PI / 2;
  return buildStructure(world, audio, kind);
}

function lightTorch(world, input, audio, camera) {
  input.pressed.add('torch');
  stepOnce(world, input, audio, camera);
}

function waitPhase(world, input, audio, camera, phase, maxSeconds) {
  const n = Math.round((maxSeconds || 220) / SAMPLE);
  for (let i = 0; i < n; i += 1) {
    if (phaseOf(world) === phase) return;
    tendNeeds(input, world);
    stepOnce(world, input, audio, camera);
    if (world.over || world.won) return;
  }
}

function fightWolves(world, input, audio, camera, seconds) {
  // Fight anchored to the campfire: wolves are slow and the player heals in
  // its light, so chasing them into the dark is how pilots die. If the pack
  // is far from the fire, walk back to the fire and let them come.
  const p = world.player;
  const fire = world.structures.find((s) => s.kind === 'campfire');
  runFor(world, input, audio, camera, seconds, () => {
    if (fire && dist(p.x, p.y, fire.x, fire.y) > 190) {
      driveTo(input, world, fire.x + 30, fire.y + 50, 30);
      return;
    }
    const w = nearest(world.enemies, p.x, p.y);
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
}

function idleByFire(world, input, audio, camera, seconds) {
  runFor(world, input, audio, camera, seconds, () => {
    input.keys.clear();
  });
}

function gatherDayOne(world, input, audio, camera) {
  gatherNode(world, input, audio, camera, world.trees, 24, 'wood');
  gatherNode(world, input, audio, camera, world.rocks, 12, 'stone');
  gatherBerries(world, input, audio, camera, 6);
  gatherFiber(world, input, audio, camera, 4);
}

function buildCamp(world, input, audio, camera) {
  const hx = WORLD.width / 2 + 90;
  const hy = WORLD.height / 2 + 60;
  buildHere(world, input, audio, camera, 'campfire', hx, hy);
  const fire = world.structures.find((s) => s.kind === 'campfire');
  if (fire) {
    buildHere(world, input, audio, camera, 'wall', fire.x - 100, fire.y - 40);
    buildHere(world, input, audio, camera, 'wall', fire.x + 100, fire.y - 40);
    buildHere(world, input, audio, camera, 'workbench', fire.x + 110, fire.y + 80);
    craftRecipe(world, audio, 'stoneaxe');
    lightTorch(world, input, audio, camera);
    let guard = 0;
    while (guard < 60 * 20) {
      guard += 1;
      if (driveTo(input, world, fire.x + 40, fire.y + 70, 16)) break;
      stepOnce(world, input, audio, camera);
    }
    world.player.facing = -Math.PI / 2;
  }
  return fire;
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * Scenes: day (morning gather), build (midday, camp + workbench + axe),
 * night (wolves at the fire), dawn (morning after the first night).
 */
export function stageShot(name, world, audio, camera) {
  const input = createVirtualInput();
  world.toasts.length = 0;
  if (name === 'day') {
    gatherNode(world, input, audio, camera, world.trees, 6, 'wood');
    gatherBerries(world, input, audio, camera, 5);
    gatherFiber(world, input, audio, camera, 3);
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
    gatherDayOne(world, input, audio, camera);
    buildCamp(world, input, audio, camera);
    return { screen: 'play', input };
  }
  if (name === 'night') {
    gatherDayOne(world, input, audio, camera);
    buildCamp(world, input, audio, camera);
    waitPhase(world, input, audio, camera, 'night', 220);
    // Let the pack close in on the firelight before the frame is taken.
    idleByFire(world, input, audio, camera, 7);
    const w = nearest(world.enemies, world.player.x, world.player.y);
    if (w) {
      aimAt(input, world, camera, w.x, w.y);
      input.clicked = true;
      stepOnce(world, input, audio, camera);
    }
    return { screen: 'play', input };
  }
  // dawn: survive the first night, greet day 2 by the fire.
  gatherDayOne(world, input, audio, camera);
  buildCamp(world, input, audio, camera);
  waitPhase(world, input, audio, camera, 'night', 220);
  for (let round = 0; round < 8 && !world.over; round += 1) {
    fightWolves(world, input, audio, camera, 5);
    if (phaseOf(world) === 'day') break;
    if (isNight(world)) idleByFire(world, input, audio, camera, 3);
    if (phaseOf(world) === 'day') break;
  }
  waitPhase(world, input, audio, camera, 'day', 220);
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
