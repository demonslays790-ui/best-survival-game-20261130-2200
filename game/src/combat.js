// Embervale II — combat and gathering: the axe swing that chops trees, mines
// rock and ore, picks berries, mushrooms and herbs, cuts reeds for fiber, and
// fights; and the bow, which looses arrows at whatever the mouse points at.
// One swing, one target: the nearest thing inside the facing cone.

import { FOES, PLAYER } from './config.js';
import { angleDiff, angleTo, dist } from './random.js';
import { addFloater, addToast, burst, gainXp } from './state.js';
import { bowDamage, gatherYield, meleeDamage } from './crafting.js';
import { damageEnemy } from './enemies.js';

function inArc(world, e) {
  const p = world.player;
  const d = dist(p.x, p.y, e.x, e.y);
  if (d > PLAYER.attackRange + (e.r || 0)) return false;
  return Math.abs(angleDiff(p.facing, angleTo(p.x, p.y, e.x, e.y))) < PLAYER.attackArc / 2 + 0.45;
}

function gatherNode(world, audio, list, node, kind, amount, label, color, onFell) {
  node.hp -= 1;
  node.shake = 0.25;
  world.stats.chops += 1;
  const n = gatherYield(world, amount);
  world.inv[kind] = (world.inv[kind] || 0) + n;
  world.stats.gathered += n;
  gainXp(world, 1);
  addFloater(world, node.x, node.y - 30, `+${n} ${label}`, color);
  burst(world, node.x, node.y, color, 6, 70);
  audio.chop();
  if (node.hp <= 0) {
    world.inv[kind] = (world.inv[kind] || 0) + n;
    world.stats.gathered += n;
    gainXp(world, 2);
    addFloater(world, node.x, node.y - 46, `+${n} ${label}`, color);
    burst(world, node.x, node.y, color, 16, 130);
    list.splice(list.indexOf(node), 1);
    if (onFell) onFell();
  }
  return true;
}

export function playerAttack(world, audio, tx, ty) {
  const p = world.player;
  if (p.cooldown > 0 || world.over || world.won) return;
  p.cooldown = PLAYER.attackCooldown;
  p.swing = PLAYER.swingTime;
  p.facing = angleTo(p.x, p.y, tx, ty);
  audio.swing();

  // Trees first: pine and oak both give wood, and felling one pays a bonus.
  for (const t of world.trees) {
    if (!inArc(world, t)) continue;
    const felled = t.hp <= 1;
    gatherNode(world, audio, world.trees, t, 'wood', 1, 'Wood', '#d8a05a', () => {
      addToast(world, 'Tree felled — the Vale provides');
    });
    if (felled) world.objectives.counts.wood = (world.objectives.counts.wood || 0) + 2;
    else world.objectives.counts.wood = (world.objectives.counts.wood || 0) + 1;
    return;
  }
  for (const r of world.rocks) {
    if (!inArc(world, r)) continue;
    gatherNode(world, audio, world.rocks, r, 'stone', 1, 'Stone', '#c9c9cf');
    return;
  }
  for (const o of world.ores) {
    if (!inArc(world, o)) continue;
    const kind = o.kind === 'iron' ? 'ore' : 'coal';
    const label = o.kind === 'iron' ? 'Iron Ore' : 'Coal';
    gatherNode(world, audio, world.ores, o, kind, 1, label, o.kind === 'iron' ? '#e8b34d' : '#55555e');
    if (o.kind === 'iron') world.objectives.counts.ore = (world.objectives.counts.ore || 0) + 1;
    return;
  }
  for (const s of world.shards) {
    if (!inArc(world, s)) continue;
    gatherNode(world, audio, world.shards, s, 'shard', 1, 'Ember Shard', '#ff7a3c');
    return;
  }
  for (const b of world.bushes) {
    if (b.berries <= 0 || !inArc(world, b)) continue;
    const n = b.berries;
    b.berries = 0;
    b.regrow = 60;
    world.inv.berries += n;
    world.stats.gathered += n;
    gainXp(world, 1);
    addFloater(world, b.x, b.y - 26, `+${n} Berries`, '#e87a8a');
    burst(world, b.x, b.y, '#c73e4e', 8, 60);
    audio.pickup();
    return;
  }
  for (const m of world.mushrooms) {
    if (m.count <= 0 || !inArc(world, m)) continue;
    const n = m.count;
    m.count = 0;
    m.regrow = 75;
    world.inv.mushroom += n;
    world.stats.gathered += n;
    gainXp(world, 1);
    addFloater(world, m.x, m.y - 24, `+${n} Mushroom`, '#e8e0d0');
    burst(world, m.x, m.y, '#e8e0d0', 8, 60);
    audio.pickup();
    return;
  }
  for (const h of world.herbs) {
    if (h.count <= 0 || !inArc(world, h)) continue;
    const n = h.count;
    h.count = 0;
    h.regrow = 75;
    world.inv.herb += n;
    world.stats.gathered += n;
    gainXp(world, 1);
    addFloater(world, h.x, h.y - 24, `+${n} Herb`, '#7ac74d');
    burst(world, h.x, h.y, '#7ac74d', 8, 60);
    audio.pickup();
    return;
  }
  for (const r of world.reeds) {
    if (r.fiber <= 0 || !inArc(world, r)) continue;
    const n = r.fiber;
    r.fiber = 0;
    world.inv.fiber += n;
    world.stats.gathered += n;
    gainXp(world, 1);
    addFloater(world, r.x, r.y - 24, `+${n} Fiber`, '#b8d97a');
    burst(world, r.x, r.y, '#b8d97a', 8, 60);
    audio.pickup();
    return;
  }
  for (const t of world.tufts) {
    if (t.fiber <= 0 || !inArc(world, t)) continue;
    t.fiber = 0;
    world.inv.fiber += 1;
    world.stats.gathered += 1;
    gainXp(world, 1);
    addFloater(world, t.x, t.y - 20, '+1 Fiber', '#b8d97a');
    audio.pickup();
    return;
  }
  // Nothing to gather: the swing is a fight.
  for (const e of world.enemies) {
    if (!inArc(world, e)) continue;
    damageEnemy(world, audio, e, meleeDamage(world));
    audio.hit();
    return;
  }
}

export function playerShoot(world, audio, tx, ty) {
  const p = world.player;
  if (!p.bow || world.over || world.won) return;
  if ((world.inv.arrows || 0) <= 0) {
    addToast(world, 'No arrows — craft some at a workbench [C]');
    audio.denied();
    return;
  }
  if (p.cooldown > 0) return;
  p.cooldown = 0.55;
  p.facing = angleTo(p.x, p.y, tx, ty);
  world.inv.arrows -= 1;
  world.stats.shots += 1;
  world.arrows.push({
    x: p.x + Math.cos(p.facing) * 22,
    y: p.y + Math.sin(p.facing) * 22,
    vx: Math.cos(p.facing) * PLAYER.arrowSpeed,
    vy: Math.sin(p.facing) * PLAYER.arrowSpeed,
    life: 1.1,
    damage: bowDamage(world),
  });
  audio.shoot();
}

export function updateArrows(world, dt, audio) {
  for (const a of [...world.arrows]) {
    a.life -= dt;
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    let dead = a.life <= 0;
    if (!dead) {
      for (const e of [...world.enemies]) {
        const def = FOES[e.type];
        if (dist(a.x, a.y, e.x, e.y) < def.radius + 6) {
          damageEnemy(world, audio, e, a.damage);
          audio.hit();
          dead = true;
          break;
        }
      }
    }
    if (dead) world.arrows.splice(world.arrows.indexOf(a), 1);
  }
}
