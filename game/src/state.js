// Embervale II — the world: five biomes, its resources, its clock and weather.
// A seeded, fixed-step simulation: gather by day, build, eat, and survive the
// nights, when gloomwolves, sporebats and ember imps hunt — and on Night 6 the
// Hollow Alpha walks out of the Ashen Hollow. Win at the dawn of Day 7.

import {
  DAY_END, DAY_LENGTH, DUSK_END, OBJECTIVES, WORLD,
} from './config.js';
import {
  dist, mulberry32, pick, range,
} from './random.js';

export const SPAWN = { x: WORLD.width / 2, y: WORLD.height / 2 };
const POND = { x: 1500, y: 1850, rx: 420, ry: 190 };
const SHRINE = { x: 2760, y: 1820 };

/** Five biomes, by region: meadow in the middle, pinewood NW, crags NE, mire S, hollow SE. */
export function biomeAt(x, y) {
  if (x > 2350 && y > 1520) return 'hollow';
  if (y > 1520) return 'mire';
  if (x < 1150 && y < 820) return 'pinewood';
  if (x > 2080 && y < 820) return 'crags';
  return 'meadow';
}

export function inPond(x, y) {
  const dx = (x - POND.x) / POND.rx;
  const dy = (y - POND.y) / POND.ry;
  return dx * dx + dy * dy < 1.12;
}

export function pondRect() { return POND; }
export function shrinePoint() { return SHRINE; }
export function spawnPoint() { return SPAWN; }

function scatter(rng, count, minR, maxR, keepOut, where) {
  const out = [];
  let guard = 0;
  while (out.length < count && guard < count * 60) {
    guard += 1;
    const x = range(rng, 90, WORLD.width - 90);
    const y = range(rng, 90, WORLD.height - 90);
    if (dist(x, y, SPAWN.x, SPAWN.y) < 200) continue;
    if (inPond(x, y)) continue;
    if (where && !where(x, y)) continue;
    if (keepOut && keepOut.some((o) => dist(x, y, o.x, o.y) < (o.r ?? 60) + minR)) continue;
    out.push({ x, y, r: range(rng, minR, maxR) });
  }
  return out;
}

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const pines = scatter(rng, 120, 20, 27, null, (x, y) => biomeAt(x, y) === 'pinewood' || (biomeAt(x, y) === 'meadow' && rng() < 0.35));
  const oaks = scatter(rng, 70, 19, 25, pines, (x, y) => biomeAt(x, y) === 'meadow');
  const trees = [
    ...pines.map((t) => ({ ...t, kind: 'pine', hp: 3, maxHp: 3, shake: 0, sway: rng() * Math.PI * 2 })),
    ...oaks.map((t) => ({ ...t, kind: 'oak', hp: 3, maxHp: 3, shake: 0, sway: rng() * Math.PI * 2 })),
  ];
  const rocks = scatter(rng, 52, 14, 27, trees).map((r) => ({
    ...r, hp: 4, maxHp: 4, shake: 0, shade: rng(),
  }));
  const ores = scatter(rng, 26, 13, 18, [...trees, ...rocks], (x, y) => biomeAt(x, y) === 'crags' || (biomeAt(x, y) === 'hollow' && rng() < 0.5)).map((o) => ({
    ...o, hp: 4, maxHp: 4, shake: 0, kind: rng() < 0.55 ? 'iron' : 'coal',
  }));
  const bushes = scatter(rng, 34, 13, 16, [...trees, ...rocks], (x, y) => biomeAt(x, y) === 'meadow' || biomeAt(x, y) === 'pinewood').map((b) => ({
    ...b, berries: 3, regrow: 0,
  }));
  const mushrooms = scatter(rng, 30, 9, 12, [...trees, ...bushes], (x, y) => biomeAt(x, y) === 'pinewood' || biomeAt(x, y) === 'mire').map((m) => ({
    ...m, count: 2, regrow: 0,
  }));
  const herbs = scatter(rng, 26, 8, 11, [...bushes, ...mushrooms], (x, y) => biomeAt(x, y) === 'mire' || biomeAt(x, y) === 'meadow').map((h) => ({
    ...h, count: 2, regrow: 0,
  }));
  const reeds = scatter(rng, 40, 6, 9, null, (x, y) => biomeAt(x, y) === 'mire' && !inPond(x, y)).map((r) => ({
    ...r, fiber: 2,
  }));
  const shards = scatter(rng, 8, 10, 13, null, (x, y) => biomeAt(x, y) === 'hollow').map((s) => ({
    ...s, hp: 3, maxHp: 3, shake: 0,
  }));
  const flowers = scatter(rng, 90, 3, 5).map((f) => ({ ...f, color: pick(rng, ['#e8d44d', '#e87ab0', '#f4f4f4', '#c99df2']) }));
  const tufts = scatter(rng, 520, 2, 4).map((t) => ({ ...t, shade: rng(), fiber: 1 }));

  const world = {
    seed,
    day: 1,
    time: 6, // seconds into the day; the game opens in the morning
    phase: 'day',
    weather: 'clear',
    weatherT: 60,
    lightning: 0,
    rain: [], // falling rain streaks, drawn in screen space
    player: {
      x: SPAWN.x, y: SPAWN.y, facing: -Math.PI / 2,
      hp: 100, maxHp: 100, hunger: 100, warmth: 100, stamina: 100,
      swing: 0, cooldown: 0, invuln: 0, moving: false, walkPhase: 0,
      level: 1, xp: 0, xpNext: 20, axe: 0, bow: false,
      boons: {}, // boon id -> stacks
      coldHurt: 0,
    },
    inv: {
      wood: 0, stone: 0, ore: 0, iron: 0, coal: 0, fiber: 0,
      berries: 2, mushroom: 0, herb: 0, meat: 0, cooked: 0, stew: 0,
      poultice: 0, hide: 0, shard: 0, arrows: 0, torch: 0, charm: 0,
    },
    torchLit: false,
    foodSel: 0, // index into the food cycle below
    foodCycle: ['berries', 'mushroom', 'meat', 'cooked', 'stew', 'poultice'],
    trees, rocks, ores, bushes, mushrooms, herbs, reeds, shards, flowers, tufts,
    enemies: [],
    arrows: [], // player projectiles {x, y, vx, vy, life, damage}
    structures: [], // {kind, x, y, hp, flame, timer}
    floaters: [], // {x, y, text, color, life}
    particles: [], // {x, y, vx, vy, life, maxLife, color, size, gravity}
    toasts: [], // {text, life}
    stats: { gathered: 0, built: 0, crafted: 0, slain: 0, eaten: 0, chops: 0, shots: 0, bossSlain: 0 },
    objectives: { index: 0, done: [], counts: {} },
    levelUp: null, // {choices: [boon, boon, boon]} while the player picks
    boss: null,
    bossSpawned: false,
    bossAnnounced: false,
    over: false,
    won: false,
    cookTimer: 0,
    smeltTimer: 0,
    nightSpawned: false,
    duskAnnounced: false,
    nightAnnounced: false,
    elapsed: 0,
    shake: 0,
    best: null,
  };
  addToast(world, 'Day 1 — gather wood and stone before dark');
  addToast(world, 'Follow the quest line: press C to craft, B to build');
  return world;
}

// ---- small shared helpers every system uses ----

export function addToast(world, text) {
  world.toasts.push({ text, life: 5 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#f4eedd', life: 1.3 });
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
  if (world.time < DAY_END) return ((world.time - (DAY_END - 12)) / 12) * 0.45;
  if (world.time < DUSK_END) return 0.45 + ((world.time - DAY_END) / (DUSK_END - DAY_END)) * 0.4;
  return 0.85;
}

export function isNight(world) { return phaseOf(world) === 'night'; }

export function boonStacks(world, id) {
  return world.player.boons[id] || 0;
}

export function gainXp(world, n) {
  const p = world.player;
  p.xp += n;
  // One level per gain: if the bar is still full after this level, the
  // level-up prompt fires and the next choice follows after the player picks.
  // (Levelling twice in one gain would silently skip a boon choice.)
  if (p.xp >= p.xpNext && !world.levelUp) {
    p.xp -= p.xpNext;
    p.level += 1;
    p.xpNext = 20 + p.level * 15;
  }
}

export function nearestStructure(world, kind, x, y, maxD) {
  let best = null;
  let bestD = maxD;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

export function nearestCampfire(world, x, y, maxD) {
  return nearestStructure(world, 'campfire', x, y, maxD);
}

export function solidAt(world, x, y, ignore) {
  for (const t of world.trees) if (t !== ignore && dist(x, y, t.x, t.y) < t.r + 12) return t;
  for (const r of world.rocks) if (r !== ignore && dist(x, y, r.x, r.y) < r.r + 10) return r;
  for (const o of world.ores) if (o !== ignore && dist(x, y, o.x, o.y) < o.r + 10) return o;
  for (const s of world.shards) if (s !== ignore && dist(x, y, s.x, s.y) < s.r + 10) return s;
  for (const st of world.structures) {
    if (st.kind === 'wall' && dist(x, y, st.x, st.y) < 20 + 12) return st;
    if (st.kind === 'campfire' && dist(x, y, st.x, st.y) < 26 + 10) return st;
    if (st.kind === 'workbench' && dist(x, y, st.x, st.y) < 26 + 10) return st;
    if (st.kind === 'furnace' && dist(x, y, st.x, st.y) < 26 + 10) return st;
    if (st.kind === 'lantern' && dist(x, y, st.x, st.y) < 16 + 10) return st;
  }
  return null;
}

export function pushOutOfSolids(world, e, radius) {
  const push = (cx, cy, min) => {
    const d = dist(e.x, e.y, cx, cy);
    if (d < min && d > 0.01) {
      e.x = cx + ((e.x - cx) / d) * min;
      e.y = cy + ((e.y - cy) / d) * min;
    }
  };
  for (const t of world.trees) push(t.x, t.y, t.r * 0.55 + radius);
  for (const r of world.rocks) push(r.x, r.y, r.r * 0.6 + radius);
  for (const o of world.ores) push(o.x, o.y, o.r * 0.6 + radius);
  for (const s of world.shards) push(s.x, s.y, s.r * 0.6 + radius);
  for (const st of world.structures) {
    const sr = st.kind === 'wall' ? 16 : st.kind === 'lantern' ? 14 : 24;
    push(st.x, st.y, sr + radius);
  }
}

/** Pick tomorrow's weather at dawn: clear is common, storms are rare and nasty. */
export function rollWeather(rng, day) {
  const r = rng();
  if (day >= 3 && r < 0.12) return 'storm';
  if (r < 0.30) return 'rain';
  if (r < 0.45) return 'fog';
  return 'clear';
}

export function objectiveNow(world) {
  return OBJECTIVES[world.objectives.index] || null;
}

export function completeObjective(world, audio) {
  const obj = objectiveNow(world);
  if (!obj) return;
  world.objectives.done.push(obj.id);
  for (const [k, v] of Object.entries(obj.reward)) {
    world.inv[k] = (world.inv[k] || 0) + v;
  }
  world.objectives.index += 1;
  const rewardText = Object.entries(obj.reward).map(([k, v]) => `+${v} ${k}`).join(', ');
  addToast(world, `Quest done: ${obj.text}${rewardText ? ` — ${rewardText}` : ''}`);
  if (audio) audio.quest();
  const next = objectiveNow(world);
  if (next) addToast(world, `New quest: ${next.text}`);
}
