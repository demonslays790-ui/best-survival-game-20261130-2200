// Embervale II — the HUD and the screens: health, hunger, warmth, stamina and
// XP bars, the day clock with weather, the inventory strip, the quest tracker,
// the minimap, the craft and build menus, the level-up choice, and the title,
// pause, game-over and victory screens. All drawn in the same hand as the
// world, so the HUD reads as part of the game.

import {
  DAY_LENGTH, FONT, ITEMS, PALETTE, RECIPES, VIEW, WORLD,
} from './config.js';
import { clamp } from './random.js';
import { biomeAt, objectiveNow } from './state.js';
import { BUILDINGS as BUILD_DEFS } from './crafting.js';

const FONT_MAIN = `14px ${FONT}`;
const FONT_BIG = `bold 26px ${FONT}`;
const FONT_TITLE = `bold 54px ${FONT}`;

function panel(g, x, y, w, h) {
  g.fillStyle = PALETTE.hudPanel;
  g.fillRect(x, y, w, h);
  g.strokeStyle = PALETTE.hudBorder;
  g.lineWidth = 1;
  g.strokeRect(x + 0.5, y + 0.5, w, h);
}

function bar(g, x, y, w, h, frac, color, label) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.fillRect(x, y, w, h);
  g.fillStyle = color;
  g.fillRect(x, y, w * clamp(frac, 0, 1), h);
  g.strokeStyle = 'rgba(255,255,255,0.25)';
  g.strokeRect(x + 0.5, y + 0.5, w, h);
  g.fillStyle = PALETTE.text;
  g.font = `bold 11px ${FONT}`;
  g.textAlign = 'left';
  g.fillText(label, x + 5, y + h - 4);
}

function clockLabel(world) {
  const daySeconds = world.time;
  const hour = Math.floor(6 + (daySeconds / DAY_LENGTH) * 24) % 24;
  const minute = Math.floor(((6 + (daySeconds / DAY_LENGTH) * 24) % 1) * 60);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function weatherIcon(world) {
  return world.weather === 'rain' ? '🌧 Rain' : world.weather === 'storm' ? '⛈ Storm' : world.weather === 'fog' ? '🌫 Fog' : '☀ Clear';
}

export function drawHud(g, world, ui) {
  const p = world.player;
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';

  // ---- top-left: vitals ----
  panel(g, 12, 12, 268, 118);
  g.font = `bold 15px ${FONT}`;
  g.fillStyle = PALETTE.text;
  g.fillText(`Day ${world.day}  ·  ${clockLabel(world)}  ·  ${weatherIcon(world)}`, 22, 32);
  bar(g, 22, 40, 248, 15, p.hp / p.maxHp, PALETTE.hp, `HP ${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(g, 22, 60, 248, 13, p.hunger / 100, PALETTE.hunger, `Hunger ${Math.ceil(p.hunger)}`);
  bar(g, 22, 78, 248, 13, p.warmth / 100, PALETTE.warmth, `Warmth ${Math.ceil(p.warmth)}`);
  bar(g, 22, 96, 248, 11, p.stamina / 100, PALETTE.stamina, `Stamina ${Math.ceil(p.stamina)}`);
  // XP bar under the vitals.
  panel(g, 12, 136, 268, 26);
  bar(g, 22, 142, 248, 13, p.xp / p.xpNext, PALETTE.xp, `Level ${p.level} — XP ${p.xp}/${p.xpNext}`);

  // ---- top-right: minimap ----
  const mw = 210;
  const mh = Math.round((210 * WORLD.height) / WORLD.width);
  const mx = VIEW.width - mw - 12;
  const my = 12;
  panel(g, mx - 6, my - 6, mw + 12, mh + 12);
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  const biomeColor = { meadow: '#5d8a46', pinewood: '#3e6a34', crags: '#7a7568', mire: '#416844', hollow: '#4a3d44' };
  for (let bx = 0; bx < 16; bx += 1) {
    for (let by = 0; by < 11; by += 1) {
      const wx = (bx + 0.5) * (WORLD.width / 16);
      const wy = (by + 0.5) * (WORLD.height / 11);
      g.fillStyle = biomeColor[biomeAt(wx, wy)];
      g.fillRect(mx + bx * (mw / 16), my + by * (mh / 11), mw / 16 + 1, mh / 11 + 1);
    }
  }
  g.fillStyle = '#3f7fa8';
  g.beginPath();
  g.ellipse(mx + 1500 * sx, my + 1850 * sy, 420 * sx, 190 * sy, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ffd94d';
  for (const s of world.structures) {
    if (s.kind === 'campfire') {
      g.beginPath();
      g.arc(mx + s.x * sx, my + s.y * sy, 3.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.fillStyle = '#ff3b30';
  for (const e of world.enemies) {
    g.beginPath();
    g.arc(mx + e.x * sx, my + e.y * sy, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#000000';
  g.lineWidth = 1.5;
  g.beginPath();
  g.arc(mx + p.x * sx, my + p.y * sy, 4.5, 0, Math.PI * 2);
  g.fill();
  g.stroke();
  g.font = `11px ${FONT}`;
  g.fillStyle = PALETTE.muted;
  g.textAlign = 'center';
  g.fillText('Vale map — gold: campfire, red: danger', mx + mw / 2, my + mh + 24);

  // ---- boss bar ----
  if (world.boss) {
    const bw = 420;
    const bx = (VIEW.width - bw) / 2;
    const by = 14;
    g.font = `bold 14px ${FONT}`;
    g.fillStyle = '#ff3b30';
    g.textAlign = 'center';
    g.fillText('THE HOLLOW ALPHA', VIEW.width / 2, by + 12);
    bar(g, bx, by + 18, bw, 14, world.boss.hp / world.boss.maxHp, '#ff3b30', '');
  }

  // ---- quest tracker, left under the vitals ----
  const obj = objectiveNow(world);
  if (obj) {
    panel(g, 12, 170, 268, 44);
    g.font = `bold 13px ${FONT}`;
    g.fillStyle = PALETTE.gold;
    g.textAlign = 'left';
    g.fillText('QUEST', 22, 188);
    g.font = FONT_MAIN;
    g.fillStyle = PALETTE.text;
    g.fillText(obj.text, 22, 206);
  }
  const biome = biomeAt(p.x, p.y);
  const biomeName = { meadow: 'Ember Meadow', pinewood: 'Pinewood', crags: 'Stone Crags', mire: 'The Mire', hollow: 'Ashen Hollow' }[biome];
  g.font = `12px ${FONT}`;
  g.fillStyle = PALETTE.muted;
  g.textAlign = 'left';
  g.fillText(biomeName, 22, 232);

  // ---- toasts, bottom centre above the inventory ----
  g.textAlign = 'center';
  g.font = FONT_MAIN;
  let ty = VIEW.height - 118;
  for (const t of world.toasts) {
    g.globalAlpha = Math.min(1, t.life);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    const w = g.measureText(t.text).width + 20;
    g.fillRect((VIEW.width - w) / 2, ty - 17, w, 22);
    g.fillStyle = PALETTE.text;
    g.fillText(t.text, VIEW.width / 2, ty);
    ty -= 26;
  }
  g.globalAlpha = 1;

  // ---- inventory strip, bottom ----
  const items = ITEMS.filter((it) => (world.inv[it.key] || 0) > 0 || it.key === 'wood');
  const iw = 78;
  const totalW = Math.min(items.length * iw, VIEW.width - 24);
  const ix = (VIEW.width - totalW) / 2;
  const iy = VIEW.height - 52;
  panel(g, ix - 6, iy - 6, totalW + 12, 48);
  items.slice(0, Math.floor((VIEW.width - 24) / iw)).forEach((it, i) => {
    const x = ix + i * iw;
    const count = world.inv[it.key] || 0;
    const isFood = world.foodCycle[world.foodSel] === it.key;
    if (isFood) {
      g.fillStyle = 'rgba(242,201,76,0.25)';
      g.fillRect(x, iy - 2, iw - 4, 40);
    }
    g.fillStyle = it.color;
    g.beginPath();
    g.arc(x + 12, iy + 10, 7, 0, Math.PI * 2);
    g.fill();
    g.font = `11px ${FONT}`;
    g.fillStyle = PALETTE.text;
    g.textAlign = 'left';
    g.fillText(it.label, x + 22, iy + 9);
    g.font = `bold 14px ${FONT}`;
    g.fillStyle = count > 0 ? PALETTE.text : PALETTE.muted;
    g.fillText(String(count), x + 22, iy + 27);
    if (isFood) {
      g.font = `10px ${FONT}`;
      g.fillStyle = PALETTE.gold;
      g.fillText('[E] eat', x + 22, iy + 38);
    }
  });

  // ---- controls hint ----
  g.font = `11px ${FONT}`;
  g.fillStyle = 'rgba(244,238,221,0.6)';
  g.textAlign = 'right';
  g.fillText('WASD move · Shift sprint · Click chop/fight · Right-click bow · E eat · B build · C craft · T torch · G sleep · P pause · M mute', VIEW.width - 12, VIEW.height - 60);

  // ---- menus ----
  if (ui.craftOpen) drawCraftMenu(g, world, ui);
  if (ui.buildOpen) drawBuildMenu(g, world, ui);
  if (world.levelUp) drawLevelUp(g, world);
}

function drawCraftMenu(g, world, ui) {
  const w = 560;
  const rowH = 46;
  const h = 64 + RECIPES.length * rowH;
  const x = (VIEW.width - w) / 2;
  const y = 110;
  panel(g, x, y, w, h);
  g.font = `bold 16px ${FONT}`;
  g.fillStyle = PALETTE.gold;
  g.textAlign = 'left';
  g.fillText('CRAFT  —  press 1–8 to make, C to close', x + 14, y + 26);
  g.font = `13px ${FONT}`;
  g.fillText('Some recipes need a structure nearby — build it first [B].', x + 14, y + 48);
  RECIPES.forEach((r, i) => {
    const ry = y + 64 + i * rowH;
    const near = !r.needs || world.structures.some((s) => s.kind === r.needs && Math.hypot(s.x - world.player.x, s.y - world.player.y) < 220);
    const afford = Object.entries(r.cost).every(([k, v]) => (world.inv[k] || 0) >= v);
    g.fillStyle = i === ui.craftSel ? 'rgba(242,201,76,0.18)' : 'rgba(0,0,0,0.25)';
    g.fillRect(x + 8, ry, w - 16, rowH - 6);
    g.font = `bold 14px ${FONT}`;
    g.fillStyle = near && afford ? PALETTE.text : PALETTE.muted;
    g.textAlign = 'left';
    g.fillText(`${i + 1}. ${r.label}`, x + 16, ry + 18);
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    g.font = FONT_MAIN;
    g.fillStyle = afford ? PALETTE.text : PALETTE.muted;
    g.textAlign = 'right';
    g.fillText(cost, x + w - 16, ry + 18);
    g.font = `12px ${FONT}`;
    g.fillStyle = PALETTE.muted;
    g.textAlign = 'left';
    g.fillText(`${r.hint}${r.needs ? `  ·  needs ${r.needs} nearby` : ''}`, x + 16, ry + 36);
  });
}

function drawBuildMenu(g, world, ui) {
  const w = 560;
  const rowH = 46;
  const h = 64 + BUILD_DEFS.length * rowH;
  const x = (VIEW.width - w) / 2;
  const y = 110;
  panel(g, x, y, w, h);
  g.font = `bold 16px ${FONT}`;
  g.fillStyle = PALETTE.gold;
  g.textAlign = 'left';
  g.fillText('BUILD  —  press 1–7 to place, B to close', x + 14, y + 26);
  g.font = `13px ${FONT}`;
  g.fillText('Placed in front of you — step into open ground first.', x + 14, y + 48);
  BUILD_DEFS.forEach((b, i) => {
    const ry = y + 64 + i * rowH;
    const afford = Object.entries(b.cost).every(([k, v]) => (world.inv[k] || 0) >= v);
    g.fillStyle = i === ui.buildSel ? 'rgba(242,201,76,0.18)' : 'rgba(0,0,0,0.25)';
    g.fillRect(x + 8, ry, w - 16, rowH - 6);
    g.font = `bold 14px ${FONT}`;
    g.fillStyle = afford ? PALETTE.text : PALETTE.muted;
    g.textAlign = 'left';
    g.fillText(`${i + 1}. ${b.label}`, x + 16, ry + 18);
    const cost = Object.entries(b.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
    g.font = FONT_MAIN;
    g.fillStyle = afford ? PALETTE.text : PALETTE.muted;
    g.textAlign = 'right';
    g.fillText(cost, x + w - 16, ry + 18);
    g.font = `12px ${FONT}`;
    g.fillStyle = PALETTE.muted;
    g.textAlign = 'left';
    g.fillText(b.hint, x + 16, ry + 36);
  });
}

function drawLevelUp(g, world) {
  const w = 640;
  const h = 210;
  const x = (VIEW.width - w) / 2;
  const y = (VIEW.height - h) / 2;
  g.fillStyle = 'rgba(0,0,0,0.6)';
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(g, x, y, w, h);
  g.font = `bold 22px ${FONT}`;
  g.fillStyle = PALETTE.gold;
  g.textAlign = 'center';
  g.fillText(`LEVEL ${world.player.level} — CHOOSE A BOON`, VIEW.width / 2, y + 36);
  world.levelUp.choices.forEach((b, i) => {
    const bx = x + 20 + i * 200;
    const by = y + 56;
    g.fillStyle = 'rgba(242,201,76,0.12)';
    g.fillRect(bx, by, 180, 120);
    g.strokeStyle = PALETTE.hudBorder;
    g.strokeRect(bx + 0.5, by + 0.5, 180, 120);
    g.font = `bold 15px ${FONT}`;
    g.fillStyle = PALETTE.text;
    g.fillText(`[${i + 1}] ${b.name}`, bx + 90, by + 30);
    g.font = FONT_MAIN;
    g.fillStyle = PALETTE.muted;
    wrapText(g, b.desc, bx + 90, by + 58, 160, 18);
    const stacks = world.player.boons[b.id] || 0;
    g.font = `12px ${FONT}`;
    g.fillStyle = PALETTE.gold;
    g.fillText(stacks > 0 ? `Owned ×${stacks} (max ${b.max})` : `New boon (max ${b.max})`, bx + 90, by + 102);
  });
}

function wrapText(g, text, cx, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, cx, yy);
      line = word;
      yy += lh;
    } else {
      line = test;
    }
  }
  g.fillText(line, cx, yy);
}

export function drawScreen(g, world, screen, best, ui) {
  g.textAlign = 'center';
  if (screen === 'title') {
    g.fillStyle = 'rgba(5,8,18,0.55)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.font = FONT_TITLE;
    g.fillStyle = PALETTE.gold;
    g.fillText('EMBERVALE II', VIEW.width / 2, 190);
    g.font = `bold 24px ${FONT}`;
    g.fillStyle = PALETTE.text;
    g.fillText('— Wake the Hearth —', VIEW.width / 2, 228);
    g.font = `17px ${FONT}`;
    g.fillStyle = PALETTE.text;
    const lines = [
      'Five biomes. Twelve resources. Five creatures. One Alpha.',
      'Gather by day. Build a campfire, a workbench, a furnace.',
      'Craft an iron axe, a bow, stew and poultices — and when Night 6 falls,',
      'slay the Hollow Alpha. Survive to the dawn of Day 7.',
      '',
      'WASD move · Shift sprint · Click chop, mine & fight · Right-click bow',
      'E eat · B build · C craft · T torch · G sleep by a bedroll · P pause',
      '',
      'Press Enter or click to begin',
    ];
    lines.forEach((line, i) => g.fillText(line, VIEW.width / 2, 280 + i * 26));
    if (best) {
      g.font = `15px ${FONT}`;
      g.fillStyle = PALETTE.muted;
      g.fillText(`Best run: ${best}`, VIEW.width / 2, 280 + lines.length * 26 + 10);
    }
  } else if (screen === 'pause') {
    g.fillStyle = 'rgba(5,8,18,0.6)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.font = FONT_BIG;
    g.fillStyle = PALETTE.text;
    g.fillText('PAUSED', VIEW.width / 2, 330);
    g.font = FONT_MAIN;
    g.fillText('Press P to carry on', VIEW.width / 2, 366);
  } else if (screen === 'over') {
    g.fillStyle = 'rgba(10,4,6,0.72)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.font = FONT_TITLE;
    g.fillStyle = '#e5534b';
    g.fillText('THE VALE CLAIMS YOU', VIEW.width / 2, 300);
    g.font = `19px ${FONT}`;
    g.fillStyle = PALETTE.text;
    g.fillText(`You survived to Day ${world.day} · gathered ${world.stats.gathered} · slew ${world.stats.slain} creatures`, VIEW.width / 2, 350);
    g.fillText('Press R to try again', VIEW.width / 2, 390);
  } else if (screen === 'win') {
    g.fillStyle = 'rgba(8,14,6,0.72)';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    g.font = FONT_TITLE;
    g.fillStyle = PALETTE.gold;
    g.fillText('DAWN OF DAY 7', VIEW.width / 2, 280);
    g.font = `bold 24px ${FONT}`;
    g.fillStyle = PALETTE.text;
    g.fillText('The Hearth wakes. The Vale is yours.', VIEW.width / 2, 326);
    g.font = `18px ${FONT}`;
    g.fillText(`Days survived: 6 · gathered ${world.stats.gathered} · built ${world.stats.built} · slew ${world.stats.slain} creatures${world.stats.bossSlain ? ' · the Hollow Alpha fell' : ''}`, VIEW.width / 2, 366);
    g.fillText('Press R to play again', VIEW.width / 2, 404);
  }
  g.textAlign = 'left';
}
