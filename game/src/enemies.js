// Embervale II — the creatures: gloomwolves, sporebats, mire crawlers, ember
// imps, and the Hollow Alpha. Each has its own speed, reach and temperament:
// wolves hunt in a pack, bats dart and weave, crawlers are slow walls of hide,
// imps are fast and fragile, and the Alpha charges and summons its pack.

import { FOES, PLAYER, WORLD, nightPack } from './config.js';
import { angleTo, clamp, dist } from './random.js';
import {
  addFloater, addToast, biomeAt, burst, gainXp, nearestCampfire, pushOutOfSolids,
} from './state.js';

export function spawnEnemy(world, type, x, y) {
  const def = FOES[type];
  const e = {
    type, x, y,
    hp: def.hp, maxHp: def.hp,
    facing: angleTo(x, y, world.player.x, world.player.y),
    cooldown: 0, flash: 0, wander: Math.random() * Math.PI * 2,
    state: 'hunt', chargeT: 0, summonDone: false,
    bob: Math.random() * Math.PI * 2,
  };
  world.enemies.push(e);
  return e;
}

export function spawnNightPack(world, audio) {
  const p = world.player;
  const pack = nightPack(world.day);
  for (let i = 0; i < pack.length; i += 1) {
    const a = (i / pack.length) * Math.PI * 2 + world.day * 1.3;
    // Inside sense range, so the pack hunts straight for the player instead
    // of wandering in the dark beyond it.
    const d = 480 + Math.random() * 120;
    spawnEnemy(world, pack[i],
      clamp(p.x + Math.cos(a) * d, 60, WORLD.width - 60),
      clamp(p.y + Math.sin(a) * d, 60, WORLD.height - 60));
  }
  addToast(world, `Night ${world.day} — ${pack.length} creatures stir in the dark!`);
  audio.growl();
}

export function spawnBoss(world, audio) {
  const p = world.player;
  const a = angleTo(2760, 1820, p.x, p.y);
  const boss = spawnEnemy(world, 'alpha',
    clamp(p.x + Math.cos(a) * 700, 80, WORLD.width - 80),
    clamp(p.y + Math.sin(a) * 700, 80, WORLD.height - 80));
  world.boss = boss;
  world.bossSpawned = true;
  addToast(world, 'THE HOLLOW ALPHA has come for the Hearth!');
  audio.bossRoar();
  world.shake = 0.8;
  return boss;
}

/** A mire crawler may surface in the Mire by day, from Day 2 on. */
export function maybeSpawnDayCrawler(world) {
  if (world.day < 2 || world.phase !== 'day') return;
  if (world.enemies.some((e) => e.type === 'crawler')) return;
  if (Math.random() > 0.004) return;
  const p = world.player;
  if (biomeAt(p.x, p.y) !== 'mire') return;
  const a = Math.random() * Math.PI * 2;
  spawnEnemy(world, 'crawler',
    clamp(p.x + Math.cos(a) * 420, 60, WORLD.width - 60),
    clamp(p.y + Math.sin(a) * 420, 60, WORLD.height - 60));
  addToast(world, 'Something stirs in the Mire…');
}

function hurtPlayer(world, audio, e, def) {
  const p = world.player;
  if (p.invuln > 0 || world.over) return;
  const taken = Math.max(1, Math.round(def.damage * (1 - 0.15 * (world.player.boons.hide || 0))));
  p.hp = clamp(p.hp - taken, 0, world.player.maxHp);
  p.invuln = PLAYER.invulnerable;
  world.shake = 0.35;
  addFloater(world, p.x, p.y - 30, `-${taken} HP`, '#e5534b');
  audio.hurt();
  if (p.hp <= 0) {
    world.over = true;
    burst(world, p.x, p.y, '#e5534b', 24, 160);
    audio.lose();
  }
}

function slayEnemy(world, audio, e) {
  const def = FOES[e.type];
  world.enemies.splice(world.enemies.indexOf(e), 1);
  world.inv.meat += def.meat;
  world.inv.hide += def.hide;
  world.stats.slain += 1;
  gainXp(world, def.xp);
  addFloater(world, e.x, e.y - 24, `${e.type === 'alpha' ? 'THE HOLLOW ALPHA FALLS!' : `${e.type} down!`} +${def.meat} Meat`, '#ffb347');
  burst(world, e.x, e.y, '#3a3f4a', 18, 140);
  audio.wolfDie();
  if (e.type === 'alpha') {
    world.boss = null;
    world.stats.bossSlain += 1;
    world.inv.shard += 3;
    addToast(world, 'The Hollow Alpha is slain — the Vale breathes again (+3 Ember Shards)');
    addFloater(world, e.x, e.y - 48, '+3 Ember Shards', '#ff7a3c');
    audio.win();
  }
}

export function damageEnemy(world, audio, e, amount) {
  e.hp -= amount;
  e.flash = 0.15;
  burst(world, e.x, e.y, '#ffb347', 8, 100);
  if (e.hp <= 0) slayEnemy(world, audio, e);
}

export function updateEnemies(world, dt, audio) {
  const p = world.player;
  for (const e of [...world.enemies]) {
    const def = FOES[e.type];
    e.flash = Math.max(0, e.flash - dt);
    e.cooldown = Math.max(0, e.cooldown - dt);
    e.bob += dt * 6;
    const dPlayer = dist(e.x, e.y, p.x, p.y);
    const fireNear = nearestCampfire(world, e.x, e.y, 200);
    let tx = p.x;
    let ty = p.y;
    let speed = def.speed;

    if (e.type === 'bat') {
      // Bats weave: they circle the player and dart in.
      e.wander += dt * 1.6;
      const orbit = dPlayer > 190 ? 0 : 1;
      tx = p.x + Math.cos(e.wander) * 150 * orbit + (p.x - e.x) * 0.4;
      ty = p.y + Math.sin(e.wander) * 150 * orbit + (p.y - e.y) * 0.4;
      speed = dPlayer > 120 ? def.speed : def.speed * 1.25;
    } else if (e.type === 'crawler') {
      // Crawlers lumber straight at the player, fire or no fire.
      speed = def.speed;
    } else if (e.type === 'imp') {
      // Imps skitter: fast zig-zag, and they hate firelight.
      e.wander += dt * 4;
      tx = p.x + Math.cos(e.wander) * 60;
      ty = p.y + Math.sin(e.wander) * 60;
      if (fireNear) speed *= 0.5;
    } else if (e.type === 'alpha') {
      // The Alpha stalks, then charges in a straight line.
      if (e.chargeT > 0) {
        e.chargeT -= dt;
        speed = def.speed * 2.1;
        tx = e.x + Math.cos(e.facing) * 200;
        ty = e.y + Math.sin(e.facing) * 200;
      } else if (dPlayer < 420 && dPlayer > 180) {
        e.chargeT = 0.9;
        e.facing = angleTo(e.x, e.y, p.x, p.y);
        addToast(world, 'The Alpha lowers its head — run!');
      }
      // At half health it howls and two wolves answer.
      if (!e.summonDone && e.hp < e.maxHp / 2) {
        e.summonDone = true;
        spawnEnemy(world, 'wolf', e.x + 60, e.y + 40);
        spawnEnemy(world, 'wolf', e.x - 60, e.y - 40);
        addToast(world, 'The Alpha howls — wolves answer!');
        audio.growl();
      }
    } else {
      // Wolves: hunt within sense range, wander beyond it, shy of fire.
      if (dPlayer > def.sense) {
        e.wander += (Math.random() - 0.5) * dt * 2;
        tx = e.x + Math.cos(e.wander) * 100;
        ty = e.y + Math.sin(e.wander) * 100;
      }
      if (fireNear) speed *= 0.55;
    }

    const a = angleTo(e.x, e.y, tx, ty);
    if (e.type !== 'alpha' || e.chargeT <= 0) e.facing = a;
    e.x = clamp(e.x + Math.cos(a) * speed * dt, 40, WORLD.width - 40);
    e.y = clamp(e.y + Math.sin(a) * speed * dt, 40, WORLD.height - 40);

    // Spike walls stop everything that walks: attackers chew through them.
    let blocked = false;
    for (const s of world.structures) {
      if (s.kind !== 'wall') continue;
      if (dist(e.x, e.y, s.x, s.y) < 34) {
        blocked = true;
        if (e.cooldown <= 0) {
          e.cooldown = 0.8;
          s.hp -= e.type === 'alpha' ? 30 : 12;
          burst(world, s.x, s.y, '#8a6b3d', 6, 80);
          if (s.hp <= 0) {
            world.structures.splice(world.structures.indexOf(s), 1);
            addToast(world, 'A spike wall was torn down!');
            burst(world, s.x, s.y, '#8a6b3d', 16, 120);
          }
        }
        const push = angleTo(s.x, s.y, e.x, e.y);
        e.x = s.x + Math.cos(push) * 34;
        e.y = s.y + Math.sin(push) * 34;
      }
    }
    if (!blocked) pushOutOfSolids(world, e, def.radius);

    if (dPlayer < PLAYER.radius + def.radius + 6) {
      if (e.cooldown <= 0) {
        e.cooldown = def.cooldown;
        hurtPlayer(world, audio, e, def);
        if (world.over) return;
      }
      const push = angleTo(p.x, p.y, e.x, e.y);
      e.x = p.x + Math.cos(push) * (PLAYER.radius + def.radius + 8);
      e.y = p.y + Math.sin(push) * (PLAYER.radius + def.radius + 8);
    }
  }
}
