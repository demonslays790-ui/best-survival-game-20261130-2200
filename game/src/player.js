// Embervale II — the player: movement, hunger, warmth, stamina, eating and
// the level-up boons. Needs are the survival loop: hunger always drains,
// warmth drains at night, in rain and in the Crags, and both drain health
// when they run out.

import { FOOD, PLAYER, RATES, WORLD } from './config.js';
import { angleTo, clamp, dist } from './random.js';
import {
  addFloater, addToast, biomeAt, boonStacks, inPond, nearestCampfire,
  pushOutOfSolids,
} from './state.js';

export function moveSpeed(world) {
  const p = world.player;
  let speed = PLAYER.speed * (1 + 0.08 * boonStacks(world, 'boots'));
  if (inPond(p.x, p.y)) speed *= 0.55; // wading is slow and cold
  return speed;
}

export function eatSelected(world, audio) {
  const p = world.player;
  const kind = world.foodCycle[world.foodSel];
  if ((world.inv[kind] || 0) <= 0) {
    addToast(world, `No ${kind} to eat — gather or craft some first`);
    audio.denied();
    return;
  }
  world.inv[kind] -= 1;
  const f = FOOD[kind];
  p.hunger = clamp(p.hunger + f.hunger, 0, 100);
  p.hp = clamp(p.hp + f.health, 0, 100);
  world.stats.eaten += 1;
  addFloater(world, p.x, p.y - 30, f.health > 0 ? `+${f.hunger} hunger  +${f.health} HP` : `${f.hunger} hunger`, '#f2a33c');
  audio.eat();
}

export function cycleFood(world, dir) {
  const n = world.foodCycle.length;
  world.foodSel = (world.foodSel + dir + n) % n;
}

export function sleepAtBedroll(world, audio) {
  const p = world.player;
  const bed = world.structures.find((s) => s.kind === 'bedroll' && dist(p.x, p.y, s.x, s.y) < 70);
  if (!bed) {
    addToast(world, 'No bedroll nearby — build one [B] and stand beside it');
    audio.denied();
    return false;
  }
  if (world.phase !== 'night') {
    addToast(world, 'You can only sleep through the night');
    audio.denied();
    return false;
  }
  if (world.day === 6) {
    addToast(world, 'The Hollow Alpha hunts tonight — you cannot sleep');
    audio.denied();
    return false;
  }
  if (world.enemies.length > 0) {
    addToast(world, 'Too dangerous to sleep — enemies are near');
    audio.denied();
    return false;
  }
  // Sleep: the night passes, dawn comes, the player wakes fed on rest.
  world.time = 0;
  world.day += 1;
  world.phase = 'day';
  world.nightSpawned = false;
  world.duskAnnounced = false;
  world.nightAnnounced = false;
  p.hp = p.maxHp;
  p.hunger = clamp(p.hunger - 18, 0, 100);
  p.warmth = 100;
  p.stamina = 100;
  addToast(world, `Day ${world.day} dawns — you slept through the night`);
  audio.dawn();
  return true;
}

export function applyBoon(world, boon) {
  const p = world.player;
  p.boons[boon.id] = (p.boons[boon.id] || 0) + 1;
  if (boon.id === 'heart') {
    p.maxHp += 15;
    p.hp = clamp(p.hp + 15, 0, p.maxHp);
  }
  if (boon.id === 'sharp') world.inv.arrows += 2;
  addToast(world, `Boon: ${boon.name} — ${boon.desc}`);
}

export function updatePlayer(world, dt, input, audio, camera) {
  const p = world.player;

  // ---- movement ----
  let mx = 0;
  let my = 0;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  const mag = Math.hypot(mx, my);
  p.moving = mag > 0;
  const sprinting = input.keys.has('sprint') && p.moving && p.stamina > 1;
  if (sprinting) p.stamina = clamp(p.stamina - RATES.staminaDrain * dt, 0, 100);
  else p.stamina = clamp(p.stamina + RATES.staminaRegen * dt, 0, 100);
  if (mag > 0) {
    mx /= mag;
    my /= mag;
    const speed = moveSpeed(world) * (sprinting ? PLAYER.sprintMul : 1);
    p.x = clamp(p.x + mx * speed * dt, 40, WORLD.width - 40);
    p.y = clamp(p.y + my * speed * dt, 40, WORLD.height - 40);
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 10;
  }
  // Face the mouse while it is held (aiming a chop or a shot).
  if (camera && (input.mouseDown || input.clicked || input.rightDown)) {
    const wx = camera.x + input.mouseX;
    const wy = camera.y + input.mouseY;
    if (dist(p.x, p.y, wx, wy) > 24) p.facing = angleTo(p.x, p.y, wx, wy);
  }
  pushOutOfSolids(world, p, PLAYER.radius);

  // ---- needs: hunger always drains ----
  p.hunger = clamp(p.hunger - RATES.hungerPerSecond * dt, 0, 100);
  if (p.hunger <= 0) {
    p.hp -= RATES.starveDamagePerSecond * dt;
    if (Math.floor(world.elapsed * 2) !== Math.floor((world.elapsed - dt) * 2)) {
      addFloater(world, p.x, p.y - 30, 'Starving!', '#e5534b');
    }
  }

  // ---- warmth: night, rain, the Crags and the pond all chill; fire warms ----
  const biome = biomeAt(p.x, p.y);
  const night = world.phase === 'night' || world.phase === 'dusk';
  const rain = world.weather === 'rain' || world.weather === 'storm';
  let warmthDelta = 0;
  if (night) warmthDelta -= RATES.warmthNightDrain * (1 - 0.3 * boonStacks(world, 'blood')) * ((world.inv.charm || 0) > 0 ? 0.5 : 1);
  if (rain) warmthDelta -= RATES.warmthRainDrain;
  if (biome === 'crags') warmthDelta -= 0.8;
  if (inPond(p.x, p.y)) warmthDelta -= 1.4;
  if (!night && world.weather === 'clear') warmthDelta += RATES.warmthDayRegen;
  const fire = nearestCampfire(world, p.x, p.y, 260 + 40 * boonStacks(world, 'keeper'));
  if (fire) warmthDelta += 6;
  if (world.torchLit) warmthDelta += 1.2;
  p.warmth = clamp(p.warmth + warmthDelta * dt, 0, 100);
  if (p.warmth <= 25) {
    p.hp -= RATES.warmthColdDamage * dt;
    p.coldHurt += dt;
    if (Math.floor(p.coldHurt * 2) !== Math.floor((p.coldHurt - dt) * 2)) {
      addFloater(world, p.x, p.y - 30, 'Freezing!', '#5ab4e6');
    }
  } else {
    p.coldHurt = 0;
  }

  // ---- campfire: slow healing, and it cooks raw meat over time ----
  if (fire && p.hp < p.maxHp) p.hp = clamp(p.hp + RATES.campfireHealPerSecond * dt, 0, p.maxHp);
  if (fire && world.inv.meat > 0) {
    world.cookTimer += dt;
    if (world.cookTimer >= RATES.cookSecondsPerMeat) {
      world.cookTimer = 0;
      world.inv.meat -= 1;
      world.inv.cooked += 1;
      addFloater(world, p.x, p.y - 30, '+1 Cooked Meat', '#f2a33c');
      audio.pickup();
    }
  } else {
    world.cookTimer = 0;
  }

  // ---- furnace: smelts iron ore into iron while the player stands near ----
  const furnace = world.structures.find((s) => s.kind === 'furnace' && dist(p.x, p.y, s.x, s.y) < 200);
  if (furnace && world.inv.ore > 0) {
    world.smeltTimer += dt;
    if (world.smeltTimer >= RATES.smeltSecondsPerOre) {
      world.smeltTimer = 0;
      world.inv.ore -= 1;
      world.inv.iron += 1;
      addFloater(world, furnace.x, furnace.y - 30, '+1 Iron', '#d8d8e0');
      audio.pickup();
    }
  } else {
    world.smeltTimer = 0;
  }

  // ---- snares: a set snare catches game every so often ----
  for (const s of world.structures) {
    if (s.kind !== 'snare') continue;
    s.timer = (s.timer || 0) + dt;
    if (s.timer >= RATES.snareSeconds) {
      s.timer = 0;
      world.inv.meat += 2;
      world.stats.gathered += 2;
      addFloater(world, s.x, s.y - 26, 'Snare caught game! +2 Meat', '#c77a6a');
      addToast(world, 'Your snare caught a rabbit — +2 meat');
      audio.snare();
    }
  }

  // ---- actions ----
  if (input.pressed.has('eat')) eatSelected(world, audio);
  if (input.pressed.has('slot1')) world.foodSel = 0;
  if (input.pressed.has('slot2')) world.foodSel = 1;
  if (input.pressed.has('slot3')) world.foodSel = 2;
  if (input.pressed.has('slot4')) world.foodSel = 3;
  if (input.pressed.has('slot5')) world.foodSel = 4;
  if (input.pressed.has('slot6')) world.foodSel = 5;
}
