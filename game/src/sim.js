// Embervale II — the simulation step: the clock, the weather, the objectives,
// the level-up, and the nightly hunt. Everything else (player, enemies,
// combat, crafting) plugs in here, one step at a time, 60 times a second.

import {
  BOONS, BOSS_NIGHT, DAY_LENGTH, DUSK_END, WIN_DAY,
} from './config.js';
import { mulberry32, shuffle } from './random.js';
import {
  addToast, phaseOf, rollWeather,
} from './state.js';
import { updatePlayer, sleepAtBedroll } from './player.js';
import { maybeSpawnDayCrawler, spawnBoss, spawnNightPack, updateEnemies } from './enemies.js';
import { playerAttack, playerShoot, updateArrows } from './combat.js';
import { buildStructure, toggleTorch } from './crafting.js';
import { completeObjective, objectiveNow } from './state.js';

function tickTimers(world, dt) {
  const p = world.player;
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  world.shake = Math.max(0, world.shake - dt * 2);
  world.lightning = Math.max(0, world.lightning - dt * 3);
  for (const t of world.trees) t.shake = Math.max(0, t.shake - dt);
  for (const r of world.rocks) r.shake = Math.max(0, r.shake - dt);
  for (const o of world.ores) o.shake = Math.max(0, o.shake - dt);
  for (const s of world.shards) s.shake = Math.max(0, s.shake - dt);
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
  for (const m of world.mushrooms) {
    if (m.count === 0) {
      m.regrow -= dt;
      if (m.regrow <= 0) m.count = 2;
    }
  }
  for (const h of world.herbs) {
    if (h.count === 0) {
      h.regrow -= dt;
      if (h.regrow <= 0) h.count = 2;
    }
  }
  for (const s of world.structures) if (s.kind === 'campfire') s.flame += dt;
  // Rain streaks fall in screen space; the renderer draws them.
  if (world.weather === 'rain' || world.weather === 'storm') {
    for (let i = 0; i < 3; i += 1) {
      world.rain.push({ x: Math.random() * 1280, y: -20, v: 900 + Math.random() * 300 });
    }
  }
  for (const drop of world.rain) drop.y += drop.v * dt;
  world.rain = world.rain.filter((d) => d.y < 740);
  if (world.weather === 'storm' && Math.random() < dt * 0.12) {
    world.lightning = 1;
  }
}

function tickClock(world, dt, audio) {
  world.time += dt;
  if (world.time >= DAY_LENGTH) {
    world.time -= DAY_LENGTH;
    world.day += 1;
    world.nightSpawned = false;
    world.duskAnnounced = false;
    world.nightAnnounced = false;
    world.bossSpawned = false;
    const rng = mulberry32(world.seed * 1000 + world.day);
    world.weather = rollWeather(rng, world.day);
    world.weatherT = DAY_LENGTH;
    addToast(world, `Day ${world.day} dawns — you survived the night${world.weather !== 'clear' ? ` · ${world.weather} today` : ''}`);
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
      if (world.day === BOSS_NIGHT && !world.bossSpawned) {
        spawnBoss(world, audio);
        spawnNightPack(world, audio);
      } else {
        spawnNightPack(world, audio);
      }
    }
  }
}

function checkObjectives(world, audio) {
  const obj = objectiveNow(world);
  if (!obj) return;
  const c = world.objectives.counts;
  const inv = world.inv;
  const done =
    (obj.id === 'wood8' && (c.wood || 0) >= 8) ||
    (obj.id === 'stone6' && (inv.stone || 0) >= 6) ||
    (obj.id === 'campfire' && world.structures.some((s) => s.kind === 'campfire')) ||
    (obj.id === 'stoneaxe' && world.player.axe >= 1) ||
    (obj.id === 'workbench' && world.structures.some((s) => s.kind === 'workbench')) ||
    (obj.id === 'ore4' && (c.ore || 0) >= 4) ||
    (obj.id === 'ironaxe' && world.player.axe >= 2) ||
    (obj.id === 'night3' && world.day >= 4) ||
    (obj.id === 'lantern' && world.structures.some((s) => s.kind === 'lantern')) ||
    (obj.id === 'alpha' && world.stats.bossSlain >= 1) ||
    (obj.id === 'dawn7' && world.day >= WIN_DAY);
  if (done) completeObjective(world, audio);
}

function maybeLevelUp(world, audio) {
  const p = world.player;
  if (world.levelUp) return;
  if (p.xp < p.xpNext) return;
  // Offer three boons the player has not maxed out.
  const rng = mulberry32(world.seed * 77 + world.day * 13 + p.level * 7 + Math.floor(world.elapsed));
  const pool = shuffle(rng, BOONS.filter((b) => (p.boons[b.id] || 0) < b.max));
  const choices = pool.slice(0, 3);
  if (choices.length === 0) {
    p.xp = 0;
    return;
  }
  world.levelUp = { choices };
  audio.levelup();
  addToast(world, `Level ${p.level}! Choose a boon — press 1, 2 or 3`);
}

export function stepWorld(world, dt, input, audio, camera) {
  const p = world.player;
  world.elapsed += dt;
  tickTimers(world, dt);
  if (world.over || world.won) return;

  tickClock(world, dt, audio);
  if (world.won) return;

  updatePlayer(world, dt, input, audio, camera);
  if (world.over) return;

  // ---- combat actions ----
  const aimX = camera ? camera.x + input.mouseX : p.x + Math.cos(p.facing) * 60;
  const aimY = camera ? camera.y + input.mouseY : p.y + Math.sin(p.facing) * 60;
  if (input.keys.has('attack') || input.clicked) playerAttack(world, audio, aimX, aimY);
  if (input.pressed.has('shoot') || input.rightClicked) playerShoot(world, audio, aimX, aimY);
  updateArrows(world, dt, audio);

  // ---- build / torch / sleep ----
  if (input.pressed.has('torch')) toggleTorch(world, audio);
  if (input.pressed.has('sleep')) sleepAtBedroll(world, audio);

  // ---- enemies ----
  updateEnemies(world, dt, audio);
  if (world.over) return;
  maybeSpawnDayCrawler(world);

  // ---- campfire embers ----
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

  checkObjectives(world, audio);
  maybeLevelUp(world, audio);
  if (p.hp <= 0) {
    p.hp = 0;
    world.over = true;
    audio.lose();
  }
}

/** Build from the HUD's build menu: number keys 1..7 while the menu is open. */
export function buildFromMenu(world, audio, index) {
  const kinds = ['campfire', 'wall', 'workbench', 'furnace', 'bedroll', 'lantern', 'snare'];
  const kind = kinds[index];
  if (!kind) return false;
  return buildStructure(world, audio, kind);
}
