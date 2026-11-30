// Embervale — the world and its rules. A seeded, fixed-step simulation:
// gather wood, stone and berries; build campfires, torches and spike walls;
// eat to hold hunger off; survive the nights, when gloomwolves hunt; live to
// the dawn of day 6. No network, no clock, no randomness outside the seed.

import {
  COST, DAY_END, DAY_LENGTH, DUSK_END, FOOD, PLAYER, RATES, STEP, WIN_DAY, WOLF, WORLD,
} from './config.js';
import { angleDiff, angleTo, clamp, dist, mulberry32, pick, range } from './random.js';

const SPAWN = { x: WORLD.width / 2, y: WORLD.height / 2 };
const POND = { x: 560, y: 1150, rx: 300, ry: 170 };

function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1.15;
}

function scatter(rng, count, minR, maxR, keepOut) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 40) {
    guard += 1;
    const x = range(rng, 80, WORLD.width - 80);
    const y = range(rng, 80, WORLD.height - 80);
    if (dist(x, y, SPAWN.x, SPAWN.y) < 190) continue;
    if (inPond(x, y)) continue;
    if (keepOut && keepOut.some((o) => dist(x, y, o.x, o.y) < (o.r ?? 60) + minR)) continue;
    out.push({ x, y, r: range(rng, minR, maxR) });
  }
  return out;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const trees = scatter(rng, 96, 20, 26).map((t) => ({
    ...t, kind: rng() < 0.6 ? 'pine' : 'oak', hp: 3, maxHp: 3, shake: 0, sway: rng() * Math.PI * 2,
  }));
  const rocks = scatter(rng, 40, 14, 26, trees).map((r) => ({
    ...r, hp: 4, maxHp: 4, shake: 0, shade: rng(),
  }));
  const bushes = scatter(rng, 30, 13, 16, [...trees, ...rocks]).map((b) => ({
    ...b, berries: 3, regrow: 0,
  }));
  const flowers = scatter(rng, 70, 3, 5).map((f) => ({ ...f, color: pick(rng, ['#e8d44d', '#e87ab0', '#f4f4f4', '#c99df2']) }));
  const tufts = scatter(rng, 420, 2, 4).map((t) => ({ ...t, shade: rng() }));

  const world = {
    seed,
    day: 1,
    time: 6, // seconds into the day; the game opens in the morning
    phase: 'day',
    player: {
      x: SPAWN.x, y: SPAWN.y, facing: -Math.PI / 2,
      hp: 100, hunger: 100, swing: 0, cooldown: 0, invuln: 0,
      moving: false, walkPhase: 0,
    },
    inv: { wood: 0, stone: 0, berries: 2, meat: 0, cooked: 0, torch: 0 },
    torchLit: false,
    foodSel: 0, // 0 berries, 1 meat, 2 cooked
    trees, rocks, bushes, flowers, tufts,
    wolves: [],
    structures: [], // {kind:'campfire'|'wall', x, y, hp, flame}
    floaters: [], // {x, y, text, color, life}
    particles: [], // {x, y, vx, vy, life, maxLife, color, size, gravity}
    toasts: [], // {text, life}
    stats: { gathered: 0, built: 0, wolvesSlain: 0, eaten: 0, chops: 0 },
    over: false,
    won: false,
    cookTimer: 0,
    nightSpawned: false,
    duskAnnounced: false,
    nightAnnounced: false,
    elapsed: 0,
    shake: 0,
  };
  addToast(world, 'Day 1 — gather wood and stone before dark');
  return world;
}

export function pondRect() { return POND; }
export function spawnPoint() { return SPAWN; }

export function addToast(world, text) {
  world.toasts.push({ text, life: 4.5 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#f4eedd', life: 1.2 });
}

export function burst(world, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 90) * (0.4 + Math.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30,
      life: 0.5 + Math.random() * 0.5, maxLife: 1, color, size: 2 + Math.random() * 3, gravity: 160,
    });
  }
}

export function phaseOf(world) {
  if (world.time < DAY_END) return 'day';
  if (world.time < DUSK_END) return 'dusk';
  return 'night';
}

/** 0 in full daylight, 1 in the deep night. */
export function darkness(world) {
  if (world.time < DAY_END - 12) return 0;
  if (world.time < DAY_END) return (world.time - (DAY_END - 12)) / 12 * 0.45;
  if (world.time < DUSK_END) return 0.45 + ((world.time - DAY_END) / (DUSK_END - DAY_END)) * 0.4;
  return 0.85;
}

export function isNight(world) { return phaseOf(world) === 'night'; }

function solidAt(world, x, y, ignore) {
  for (const t of world.trees) if (t !== ignore && dist(x, y, t.x, t.y) < t.r + 12) return t;
  for (const r of world.rocks) if (r !== ignore && dist(x, y, r.x, r.y) < r.r + 10) return r;
  for (const s of world.structures) {
    if (s.kind === 'wall' && dist(x, y, s.x, s.y) < 20 + 12) return s;
    if (s.kind === 'campfire' && dist(x, y, s.x, s.y) < 26 + 10) return s;
  }
  return null;
}

function pushOutOfSolids(world, e, radius) {
  for (const t of world.trees) {
    const d = dist(e.x, e.y, t.x, t.y);
    const min = t.r * 0.55 + radius;
    if (d < min && d > 0.01) { e.x = t.x + ((e.x - t.x) / d) * min; e.y = t.y + ((e.y - t.y) / d) * min; }
  }
  for (const r of world.rocks) {
    const d = dist(e.x, e.y, r.x, r.y);
    const min = r.r * 0.6 + radius;
    if (d < min && d > 0.01) { e.x = r.x + ((e.x - r.x) / d) * min; e.y = r.y + ((e.y - r.y) / d) * min; }
  }
  for (const s of world.structures) {
    const sr = s.kind === 'wall' ? 16 : 24;
    const d = dist(e.x, e.y, s.x, s.y);
    const min = sr + radius;
    if (d < min && d > 0.01) { e.x = s.x + ((e.x - s.x) / d) * min; e.y = s.y + ((e.y - s.y) / d) * min; }
  }
}

function nearestCampfire(world, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function eatSelected(world, audio) {
  const p = world.player;
  const kinds = ['berries', 'meat', 'cooked'];
  const kind = kinds[world.foodSel];
  if (world.inv[kind] <= 0) {
    addToast(world, `No ${kind === 'berries' ? 'berries' : kind === 'meat' ? 'raw meat' : 'cooked meat'} to eat`);
    audio.denied();
    return;
  }
  world.inv[kind] -= 1;
  const f = FOOD[kind === 'berries' ? 'berry' : kind];
  p.hunger = clamp(p.hunger + f.hunger, 0, 100);
  p.hp = clamp(p.hp + f.health, 0, 100);
  world.stats.eaten += 1;
  addFloater(world, p.x, p.y - 30, f.health >= 0 ? `+${f.hunger} hunger` : `${f.hunger} hunger`, '#f2a33c');
  audio.eat();
}

function tryBuild(world, audio, kind) {
  const p = world.player;
  const cost = COST[kind];
  for (const [k, v] of Object.entries(cost)) {
    if (world.inv[k] < v) {
      addToast(world, `Need ${v} ${k} for a ${kind === 'campfire' ? 'campfire' : 'spike wall'} (have ${world.inv[k]})`);
      audio.denied();
      return;
    }
  }
  const bx = p.x + Math.cos(p.facing) * 64;
  const by = p.y + Math.sin(p.facing) * 64;
  if (bx < 60 || bx > WORLD.width - 60 || by < 60 || by > WORLD.height - 60 || inPond(bx, by) || solidAt(world, bx, by)) {
    addToast(world, 'No room to build here — step into the open');
    audio.denied();
    return;
  }
  for (const [k, v] of Object.entries(cost)) world.inv[k] -= v;
  world.structures.push({ kind, x: bx, y: by, hp: kind === 'wall' ? 40 : Infinity, flame: Math.random() * 10 });
  world.stats.built += 1;
  addFloater(world, bx, by - 30, kind === 'campfire' ? 'Campfire built!' : 'Spike wall raised!', '#ffd94d');
  burst(world, bx, by, '#ff9a2e', 14, 120);
  addToast(world, kind === 'campfire' ? 'Campfire lit — warmth, light, and it cooks raw meat' : 'Spike wall raised — wolves will break on it');
  audio.build();
}

function attack(world, audio, tx, ty) {
  const p = world.player;
  if (p.cooldown > 0 || world.over || world.won) return;
  p.cooldown = PLAYER.attackCooldown;
  p.swing = PLAYER.swingTime;
  p.facing = angleTo(p.x, p.y, tx, ty);
  audio.swing();
  const inArc = (e) => {
    const d = dist(p.x, p.y, e.x, e.y);
    if (d > PLAYER.attackRange + (e.r || 0)) return false;
    return Math.abs(angleDiff(p.facing, angleTo(p.x, p.y, e.x, e.y))) < PLAYER.attackArc / 2 + 0.45;
  };
  let hitSomething = false;
  for (const t of world.trees) {
    if (!inArc(t)) continue;
    hitSomething = true;
    t.hp -= 1; t.shake = 0.25; world.stats.chops += 1;
    world.inv.wood += 1; world.stats.gathered += 1;
    addFloater(world, t.x, t.y - 30, '+1 Wood', '#d8a05a');
    burst(world, t.x, t.y, '#7a9a4a', 6, 70);
    audio.chop();
    if (t.hp <= 0) {
      world.inv.wood += 1; world.stats.gathered += 1;
      addFloater(world, t.x, t.y - 46, '+1 Wood', '#d8a05a');
      burst(world, t.x, t.y, '#4d7a35', 16, 130);
      world.trees.splice(world.trees.indexOf(t), 1);
      addToast(world, 'Tree felled — the Vale provides');
    }
    break;
  }
  if (!hitSomething) {
    for (const r of world.rocks) {
      if (!inArc(r)) continue;
      hitSomething = true;
      r.hp -= 1; r.shake = 0.25; world.stats.chops += 1;
      world.inv.stone += 1; world.stats.gathered += 1;
      addFloater(world, r.x, r.y - 26, '+1 Stone', '#c9c9cf');
      burst(world, r.x, r.y, '#9a9aa2', 6, 70);
      audio.mine();
      if (r.hp <= 0) {
        world.inv.stone += 1; world.stats.gathered += 1;
        addFloater(world, r.x, r.y - 42, '+1 Stone', '#c9c9cf');
        burst(world, r.x, r.y, '#8d8d94', 14, 120);
        world.rocks.splice(world.rocks.indexOf(r), 1);
      }
      break;
    }
  }
  if (!hitSomething) {
    for (const b of world.bushes) {
      if (b.berries <= 0 || !inArc(b)) continue;
      hitSomething = true;
      const n = b.berries;
      b.berries = 0; b.regrow = 60;
      world.inv.berries += n; world.stats.gathered += n;
      addFloater(world, b.x, b.y - 26, `+${n} Berries`, '#e87a8a');
      burst(world, b.x, b.y, '#c73e4e', 8, 60);
      audio.pickup();
      break;
    }
  }
  if (!hitSomething) {
    for (const w of world.wolves) {
      if (!inArc(w)) continue;
      hitSomething = true;
      w.hp -= PLAYER.attackDamage;
      w.flash = 0.15;
      burst(world, w.x, w.y, '#ffb347', 8, 100);
      audio.chop();
      if (w.hp <= 0) {
        world.wolves.splice(world.wolves.indexOf(w), 1);
        world.inv.meat += WOLF.dropMeat;
        world.stats.wolvesSlain += 1;
        addFloater(world, w.x, w.y - 24, `Wolf down! +${WOLF.dropMeat} Meat`, '#ffb347');
        burst(world, w.x, w.y, '#3a3f4a', 18, 140);
        audio.wolfDie();
      }
      break;
    }
  }
}

function spawnNightWolves(world, audio) {
  const p = world.player;
  const count = Math.min(2 + world.day, 6);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + world.day;
    const d = 620 + Math.random() * 120;
    const x = clamp(p.x + Math.cos(a) * d, 60, WORLD.width - 60);
    const y = clamp(p.y + Math.sin(a) * d, 60, WORLD.height - 60);
    world.wolves.push({
      x, y, hp: WOLF.hp, facing: angleTo(x, y, p.x, p.y),
      cooldown: 0, flash: 0, wander: Math.random() * Math.PI * 2, state: 'hunt',
    });
  }
  addToast(world, `Night ${world.day} — gloomwolves stir in the dark!`);
  audio.growl();
}

export function stepWorld(world, dt, input, audio, camera) {
  const p = world.player;
  world.elapsed += dt;

  // Timers always tick.
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  world.shake = Math.max(0, world.shake - dt * 2);
  for (const t of world.trees) t.shake = Math.max(0, t.shake - dt);
  for (const r of world.rocks) r.shake = Math.max(0, r.shake - dt);
  for (const f of world.floaters) f.life -= dt;
  world.floaters = world.floaters.filter((f) => f.life > 0);
  for (const pt of world.particles) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const t of world.toasts) t.life -= dt;
  world.toasts = world.toasts.filter((t) => t.life > 0);
  for (const b of world.bushes) {
    if (b.berries === 0) {
      b.regrow -= dt;
      if (b.regrow <= 0) b.berries = 3;
    }
  }
  for (const s of world.structures) if (s.kind === 'campfire') s.flame += dt;

  if (world.over || world.won) return;

  // ---- clock ----
  const prevPhase = world.phase;
  world.time += dt;
  if (world.time >= DAY_LENGTH) {
    world.time -= DAY_LENGTH;
    world.day += 1;
    world.nightSpawned = false;
    world.duskAnnounced = false;
    world.nightAnnounced = false;
    addToast(world, `Day ${world.day} dawns — you survived the night`);
    audio.dawn();
    if (world.day >= WIN_DAY) {
      world.won = true;
      audio.win();
      return;
    }
  }
  world.phase = phaseOf(world);
  if (world.phase === 'dusk' && !world.duskAnnounced) {
    world.duskAnnounced = true;
    addToast(world, 'Dusk — finish gathering, light a fire');
    audio.dusk();
  }
  if (world.phase === 'night' && !world.nightAnnounced) {
    world.nightAnnounced = true;
    if (!world.nightSpawned) {
      world.nightSpawned = true;
      spawnNightWolves(world, audio);
    }
  }

  // ---- player movement ----
  let mx = 0;
  let my = 0;
  if (input.keys.has('up')) my -= 1;
  if (input.keys.has('down')) my += 1;
  if (input.keys.has('left')) mx -= 1;
  if (input.keys.has('right')) mx += 1;
  const mag = Math.hypot(mx, my);
  p.moving = mag > 0;
  if (mag > 0) {
    mx /= mag;
    my /= mag;
    p.x = clamp(p.x + mx * PLAYER.speed * dt, 40, WORLD.width - 40);
    p.y = clamp(p.y + my * PLAYER.speed * dt, 40, WORLD.height - 40);
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 10;
  }
  // Face the mouse while it is held (aiming a chop), otherwise face movement.
  if (camera && (input.mouseDown || input.clicked)) {
    const wx = camera.x + input.mouseX;
    const wy = camera.y + input.mouseY;
    if (dist(p.x, p.y, wx, wy) > 24) p.facing = angleTo(p.x, p.y, wx, wy);
  }
  pushOutOfSolids(world, p, PLAYER.radius);
  if (inPond(p.x, p.y)) {
    // The pond is shallow: wading is slow and cold, not a wall.
    p.x = clamp(p.x, 40, WORLD.width - 40);
    p.y = clamp(p.y, 40, WORLD.height - 40);
  }

  // ---- actions ----
  const aimX = camera ? camera.x + input.mouseX : p.x + Math.cos(p.facing) * 60;
  const aimY = camera ? camera.y + input.mouseY : p.y + Math.sin(p.facing) * 60;
  if (input.keys.has('attack') || input.clicked) attack(world, audio, aimX, aimY);
  if (input.pressed.has('eat')) eatSelected(world, audio);
  if (input.pressed.has('campfire')) tryBuild(world, audio, 'campfire');
  if (input.pressed.has('wall')) tryBuild(world, audio, 'wall');
  if (input.pressed.has('torch')) {
    if (world.torchLit) { world.torchLit = false; addToast(world, 'Torch doused'); }
    else if (world.inv.torch > 0) { world.torchLit = true; addToast(world, 'Torch lit — the dark keeps its distance'); audio.craft(); }
    else if (world.inv.wood >= COST.torch.wood) {
      world.inv.wood -= COST.torch.wood;
      world.inv.torch = 1;
      world.torchLit = true;
      addToast(world, 'Torch crafted and lit (2 wood)');
      audio.craft();
    } else {
      addToast(world, 'Need 2 wood to craft a torch');
      audio.denied();
    }
  }
  if (input.pressed.has('food1')) world.foodSel = 0;
  if (input.pressed.has('food2')) world.foodSel = 1;
  if (input.pressed.has('food3')) world.foodSel = 2;

  // ---- hunger, health, campfire ----
  p.hunger = clamp(p.hunger - RATES.hungerPerSecond * dt, 0, 100);
  if (p.hunger <= 0) {
    p.hp -= RATES.starveDamagePerSecond * dt;
    if (Math.floor(world.elapsed * 2) !== Math.floor((world.elapsed - dt) * 2)) {
      addFloater(world, p.x, p.y - 30, 'Starving!', '#e5534b');
    }
  }
  const fire = nearestCampfire(world, p.x, p.y, 240);
  if (fire && p.hp < 100) p.hp = clamp(p.hp + RATES.campfireHealPerSecond * dt, 0, 100);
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
  if (p.hp <= 0) {
    p.hp = 0;
    world.over = true;
    burst(world, p.x, p.y, '#e5534b', 24, 160);
    audio.lose();
    return;
  }

  // ---- wolves ----
  for (const w of [...world.wolves]) {
    w.flash = Math.max(0, w.flash - dt);
    w.cooldown = Math.max(0, w.cooldown - dt);
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const fireNear = nearestCampfire(world, w.x, w.y, 200);
    let tx = p.x;
    let ty = p.y;
    if (dPlayer > WOLF.senseRange) {
      w.wander += (Math.random() - 0.5) * dt * 2;
      tx = w.x + Math.cos(w.wander) * 100;
      ty = w.y + Math.sin(w.wander) * 100;
    }
    const speed = fireNear ? WOLF.speed * 0.55 : WOLF.speed;
    const a = angleTo(w.x, w.y, tx, ty);
    w.facing = a;
    w.x = clamp(w.x + Math.cos(a) * speed * dt, 40, WORLD.width - 40);
    w.y = clamp(w.y + Math.sin(a) * speed * dt, 40, WORLD.height - 40);
    // Wolves break on spike walls instead of walking through them.
    let blocked = false;
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      if (dist(w.x, w.y, s.x, s.y) < 34) {
        blocked = true;
        if (w.cooldown <= 0) {
          w.cooldown = 0.8;
          s.hp -= 12;
          burst(world, s.x, s.y, '#8a6b3d', 6, 80);
          if (s.hp <= 0) {
            world.structures.splice(world.structures.indexOf(s), 1);
            addToast(world, 'A spike wall was torn down!');
            burst(world, s.x, s.y, '#8a6b3d', 16, 120);
          }
        }
        // Step back out of the wall.
        const push = angleTo(s.x, s.y, w.x, w.y);
        w.x = s.x + Math.cos(push) * 34;
        w.y = s.y + Math.sin(push) * 34;
      }
    }
    if (!blocked) pushOutOfSolids(world, w, WOLF.radius);
    if (dPlayer < PLAYER.radius + WOLF.radius + 6) {
      if (w.cooldown <= 0 && p.invuln <= 0) {
        w.cooldown = WOLF.attackCooldown;
        p.hp = clamp(p.hp - WOLF.damage, 0, 100);
        p.invuln = PLAYER.invulnerable;
        world.shake = 0.35;
        addFloater(world, p.x, p.y - 30, `-${WOLF.damage} HP`, '#e5534b');
        audio.hurt();
        if (p.hp <= 0) {
          world.over = true;
          burst(world, p.x, p.y, '#e5534b', 24, 160);
          audio.lose();
          return;
        }
      }
      // Shove the wolf back a little so it cannot sit inside the player.
      const push = angleTo(p.x, p.y, w.x, w.y);
      w.x = p.x + Math.cos(push) * (PLAYER.radius + WOLF.radius + 8);
      w.y = p.y + Math.sin(push) * (PLAYER.radius + WOLF.radius + 8);
    }
  }

  // Campfire embers.
  for (const s of world.structures) {
    if (s.kind !== 'campfire') continue;
    if (Math.random() < dt * 14) {
      world.particles.push({
        x: s.x + (Math.random() - 0.5) * 18, y: s.y - 6,
        vx: (Math.random() - 0.5) * 12, vy: -34 - Math.random() * 26,
        life: 0.7 + Math.random() * 0.5, maxLife: 1.2,
        color: Math.random() < 0.5 ? '#ff9a2e' : '#ffd94d', size: 2 + Math.random() * 2.5, gravity: -30,
      });
    }
  }
}
