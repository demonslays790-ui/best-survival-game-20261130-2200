// Embervale — everything the player sees. All art is drawn in code on canvas:
// pines and oaks, rocks, berry bushes, the pond, the hooded wanderer, the
// gloomwolves, campfires and spike walls, plus day/dusk/night lighting with
// lantern, torch and fire glow. No images, no fonts, no network.

import { DAY_END, DAY_LENGTH, DUSK_END, PALETTE, VIEW, WIN_DAY, WORLD } from './config.js';
import { clamp, dist } from './random.js';
import { darkness, pondRect } from './world.js';

let groundCanvas = null;
let groundFor = null;

function makeGround(world) {
  const g = document.createElement('canvas');
  g.width = WORLD.width;
  g.height = WORLD.height;
  const c = g.getContext('2d');
  c.fillStyle = PALETTE.grass;
  c.fillRect(0, 0, WORLD.width, WORLD.height);
  // Mottled grass patches.
  for (let i = 0; i < 900; i += 1) {
    const x = Math.random() * WORLD.width;
    const y = Math.random() * WORLD.height;
    const r = 14 + Math.random() * 42;
    c.fillStyle = Math.random() < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
    c.globalAlpha = 0.16 + Math.random() * 0.14;
    c.beginPath();
    c.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  // Grass tufts.
  for (const t of world.tufts) {
    c.strokeStyle = t.shade < 0.5 ? PALETTE.grassDark : PALETTE.grassLight;
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(t.x - 3, t.y);
    c.lineTo(t.x - 4, t.y - 6);
    c.moveTo(t.x, t.y);
    c.lineTo(t.x, t.y - 7);
    c.moveTo(t.x + 3, t.y);
    c.lineTo(t.x + 4, t.y - 6);
    c.stroke();
  }
  // Flowers.
  for (const f of world.flowers) {
    c.fillStyle = f.color;
    c.beginPath();
    c.arc(f.x, f.y, 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(f.x - 1, f.y - 1, 1.1, 0, Math.PI * 2);
    c.fill();
  }
  // Worn dirt clearing at the Old Hearth (spawn), ringed with old stones.
  c.fillStyle = PALETTE.dirt;
  c.globalAlpha = 0.8;
  c.beginPath();
  c.ellipse(WORLD.width / 2, WORLD.height / 2, 108, 78, 0.3, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PALETTE.dirtDark;
  c.globalAlpha = 0.45;
  c.beginPath();
  c.ellipse(WORLD.width / 2, WORLD.height / 2, 64, 44, 0.3, 0, Math.PI * 2);
  c.fill();
  c.globalAlpha = 1;
  c.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 9; i += 1) {
    const a = (i / 9) * Math.PI * 2;
    c.beginPath();
    c.arc(WORLD.width / 2 + Math.cos(a) * 96, WORLD.height / 2 + Math.sin(a) * 68, 6, 0, Math.PI * 2);
    c.fill();
  }
  // The pond.
  const p = pondRect();
  c.fillStyle = PALETTE.pondDeep;
  c.beginPath();
  c.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PALETTE.pond;
  c.beginPath();
  c.ellipse(p.x, p.y, p.rx - 16, p.ry - 12, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    c.beginPath();
    c.ellipse(p.x - 90 + i * 40, p.y - 40 + (i % 2) * 70, 26 + i * 4, 5, 0, 0.2, Math.PI - 0.2);
    c.stroke();
  }
  return g;
}

function ground(world) {
  if (!groundCanvas || groundFor !== world) {
    groundCanvas = makeGround(world);
    groundFor = world;
  }
  return groundCanvas;
}

function shadow(c, x, y, rx, ry) {
  c.fillStyle = 'rgba(0,0,0,0.25)';
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function drawPine(c, t, time) {
  const sway = Math.sin(time * 0.9 + t.sway) * 2;
  const sh = t.shake > 0 ? Math.sin(t.shake * 40) * 3 : 0;
  shadow(c, t.x, t.y + 4, t.r * 0.9, t.r * 0.35);
  c.fillStyle = '#5d3d22';
  c.fillRect(t.x - 4 + sh, t.y - 8, 8, 14);
  const tiers = [
    { y: -58, w: 30 },
    { y: -38, w: 42 },
    { y: -16, w: 54 },
  ];
  for (const tier of tiers) {
    c.fillStyle = PALETTE.pine;
    c.beginPath();
    c.moveTo(t.x - tier.w + sway + sh, t.y + tier.y + 22);
    c.lineTo(t.x + sway + sh, t.y + tier.y);
    c.lineTo(t.x + tier.w + sway + sh, t.y + tier.y + 22);
    c.closePath();
    c.fill();
  }
  c.fillStyle = PALETTE.pineDark;
  c.beginPath();
  c.moveTo(t.x - 30 + sway + sh, t.y - 36);
  c.lineTo(t.x + sway + sh, t.y - 58);
  c.lineTo(t.x + 30 + sway + sh, t.y - 36);
  c.closePath();
  c.fill();
}

function drawOak(c, t) {
  const sh = t.shake > 0 ? Math.sin(t.shake * 40) * 3 : 0;
  shadow(c, t.x, t.y + 4, t.r * 0.9, t.r * 0.35);
  c.fillStyle = PALETTE.oakTrunk;
  c.beginPath();
  c.moveTo(t.x - 6 + sh, t.y + 6);
  c.lineTo(t.x - 3 + sh, t.y - 26);
  c.lineTo(t.x + 3 + sh, t.y - 26);
  c.lineTo(t.x + 6 + sh, t.y + 6);
  c.closePath();
  c.fill();
  c.fillStyle = PALETTE.oak;
  c.beginPath();
  c.arc(t.x - 14 + sh, t.y - 34, 20, 0, Math.PI * 2);
  c.arc(t.x + 14 + sh, t.y - 34, 20, 0, Math.PI * 2);
  c.arc(t.x + sh, t.y - 50, 24, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#5d8a46';
  c.beginPath();
  c.arc(t.x - 8 + sh, t.y - 44, 12, 0, Math.PI * 2);
  c.arc(t.x + 10 + sh, t.y - 40, 10, 0, Math.PI * 2);
  c.fill();
}

function drawRock(c, r) {
  const sh = r.shake > 0 ? Math.sin(r.shake * 40) * 2 : 0;
  shadow(c, r.x, r.y + r.r * 0.4, r.r, r.r * 0.35);
  c.fillStyle = PALETTE.rockDark;
  c.beginPath();
  c.moveTo(r.x - r.r + sh, r.y + r.r * 0.5);
  c.lineTo(r.x - r.r * 0.6 + sh, r.y - r.r * 0.7);
  c.lineTo(r.x + r.r * 0.4 + sh, r.y - r.r * 0.9);
  c.lineTo(r.x + r.r + sh, r.y + r.r * 0.3);
  c.lineTo(r.x + r.r * 0.6 + sh, r.y + r.r * 0.6);
  c.closePath();
  c.fill();
  c.fillStyle = PALETTE.rock;
  c.beginPath();
  c.moveTo(r.x - r.r * 0.7 + sh, r.y + r.r * 0.3);
  c.lineTo(r.x - r.r * 0.4 + sh, r.y - r.r * 0.6);
  c.lineTo(r.x + r.r * 0.3 + sh, r.y - r.r * 0.75);
  c.lineTo(r.x + r.r * 0.7 + sh, r.y + r.r * 0.1);
  c.closePath();
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.25)';
  c.beginPath();
  c.moveTo(r.x - r.r * 0.4 + sh, r.y - r.r * 0.6);
  c.lineTo(r.x + r.r * 0.1 + sh, r.y - r.r * 0.7);
  c.lineTo(r.x + r.r * 0.3 + sh, r.y - r.r * 0.3);
  c.lineTo(r.x - r.r * 0.2 + sh, r.y - r.r * 0.25);
  c.closePath();
  c.fill();
}

function drawBush(c, b) {
  shadow(c, b.x, b.y + 6, b.r, b.r * 0.35);
  c.fillStyle = '#3d6a2c';
  c.beginPath();
  c.arc(b.x - 8, b.y - 4, 11, 0, Math.PI * 2);
  c.arc(b.x + 8, b.y - 4, 11, 0, Math.PI * 2);
  c.arc(b.x, b.y - 12, 13, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#4d7a35';
  c.beginPath();
  c.arc(b.x - 5, b.y - 10, 8, 0, Math.PI * 2);
  c.arc(b.x + 7, b.y - 8, 7, 0, Math.PI * 2);
  c.fill();
  if (b.berries > 0) {
    c.fillStyle = PALETTE.berry;
    const spots = [[-10, -8], [2, -14], [10, -6], [-2, -4], [6, -12]];
    for (let i = 0; i < Math.min(b.berries, 3); i += 1) {
      const [dx, dy] = spots[i];
      c.beginPath();
      c.arc(b.x + dx, b.y + dy, 3.4, 0, Math.PI * 2);
      c.fill();
    }
  }
}

function drawCampfire(c, s, time) {
  shadow(c, s.x, s.y + 8, 26, 9);
  // Stone ring.
  c.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    c.beginPath();
    c.arc(s.x + Math.cos(a) * 22, s.y + Math.sin(a) * 10, 5.5, 0, Math.PI * 2);
    c.fill();
  }
  // Logs.
  c.strokeStyle = '#5d3d22';
  c.lineWidth = 5;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(s.x - 12, s.y + 4);
  c.lineTo(s.x + 12, s.y - 4);
  c.moveTo(s.x - 12, s.y - 4);
  c.lineTo(s.x + 12, s.y + 4);
  c.stroke();
  // Flame: three flickering tongues.
  const f = s.flame + time * 0.1;
  const flame = (dx, h, w, color) => {
    const wob = Math.sin(f * 7 + dx * 3) * 2;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(s.x + dx - w, s.y);
    c.quadraticCurveTo(s.x + dx + wob, s.y - h * 0.7, s.x + dx + wob * 0.5, s.y - h);
    c.quadraticCurveTo(s.x + dx - wob, s.y - h * 0.6, s.x + dx + w, s.y);
    c.closePath();
    c.fill();
  };
  flame(0, 30 + Math.sin(f * 9) * 4, 11, PALETTE.fire);
  flame(-6, 20, 7, '#ff7a1e');
  flame(6, 18, 6, '#ff7a1e');
  flame(0, 16, 5, PALETTE.fireCore);
}

function drawWall(c, s) {
  shadow(c, s.x, s.y + 6, 22, 7);
  c.strokeStyle = PALETTE.wall;
  c.lineWidth = 5;
  c.lineCap = 'round';
  for (let i = -2; i <= 2; i += 1) {
    const x = s.x + i * 9;
    const h = 26 - Math.abs(i) * 3;
    c.beginPath();
    c.moveTo(x, s.y + 8);
    c.lineTo(x + (i % 2 === 0 ? 2 : -2), s.y - h);
    c.stroke();
    c.fillStyle = '#d8c08a';
    c.beginPath();
    c.moveTo(x - 3, s.y - h);
    c.lineTo(x + (i % 2 === 0 ? 2 : -2), s.y - h - 7);
    c.lineTo(x + 3, s.y - h);
    c.closePath();
    c.fill();
  }
  c.strokeStyle = '#6b4a2b';
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(s.x - 20, s.y - 2);
  c.lineTo(s.x + 20, s.y - 2);
  c.stroke();
}

function drawWolf(c, w, time) {
  const bob = Math.sin(time * 9 + w.x) * 1.5;
  shadow(c, w.x, w.y + 10, 18, 6);
  c.save();
  c.translate(w.x, w.y + bob);
  c.rotate(Math.sin(w.facing) * 0.12);
  const body = w.flash > 0 ? '#8a8f9c' : PALETTE.wolf;
  const dark = w.flash > 0 ? '#6e7380' : PALETTE.wolfDark;
  // Legs.
  c.strokeStyle = dark;
  c.lineWidth = 4;
  c.lineCap = 'round';
  const legSwing = Math.sin(time * 10 + w.y) * 4;
  for (const [dx, ph] of [[-10, 0], [-4, 1], [5, 1], [11, 0]]) {
    const sw = ph === 0 ? legSwing : -legSwing;
    c.beginPath();
    c.moveTo(dx, 2);
    c.lineTo(dx + sw, 12);
    c.stroke();
  }
  // Tail.
  c.beginPath();
  c.moveTo(-16, -4);
  c.quadraticCurveTo(-26, -8, -24, 2);
  c.stroke();
  // Body, with a faint rim so the shape reads against the night.
  c.fillStyle = body;
  c.beginPath();
  c.ellipse(0, 0, 19, 10, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(200, 212, 235, 0.35)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.ellipse(0, 0, 19, 10, 0, 0, Math.PI * 2);
  c.stroke();
  // Head, turned toward facing.
  const hx = Math.cos(w.facing) * 18;
  const hy = Math.sin(w.facing) * 8 - 4;
  c.fillStyle = body;
  c.beginPath();
  c.arc(hx, hy, 9, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(200, 212, 235, 0.35)';
  c.beginPath();
  c.arc(hx, hy, 9, 0, Math.PI * 2);
  c.stroke();
  // Snout + ears.
  c.fillStyle = dark;
  c.beginPath();
  c.moveTo(hx + Math.cos(w.facing) * 7, hy + Math.sin(w.facing) * 4);
  c.lineTo(hx + Math.cos(w.facing) * 15, hy + Math.sin(w.facing) * 7);
  c.lineTo(hx + Math.cos(w.facing) * 7, hy + Math.sin(w.facing) * 8);
  c.closePath();
  c.fill();
  for (const e of [-1, 1]) {
    c.beginPath();
    c.moveTo(hx - 5 + e * 3, hy - 6);
    c.lineTo(hx - 7 + e * 4, hy - 14);
    c.lineTo(hx - 1 + e * 3, hy - 8);
    c.closePath();
    c.fill();
  }
  // Glowing eyes.
  const ex = Math.cos(w.facing + Math.PI / 2) * 3.5;
  const ey = Math.sin(w.facing + Math.PI / 2) * 2;
  c.fillStyle = 'rgba(255, 179, 71, 0.35)';
  c.beginPath();
  c.arc(hx + ex, hy - 2 + ey, 4, 0, Math.PI * 2);
  c.arc(hx - ex, hy - 2 - ey, 4, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PALETTE.wolfEye;
  c.beginPath();
  c.arc(hx + ex, hy - 2 + ey, 2.2, 0, Math.PI * 2);
  c.arc(hx - ex, hy - 2 - ey, 2.2, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

function drawPlayer(c, p, time, torchLit) {
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * 3 : Math.sin(time * 2) * 1;
  shadow(c, p.x, p.y + 12, 15, 5);
  c.save();
  c.translate(p.x, p.y - bob);
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) c.globalAlpha = 0.45;
  // Cloak.
  c.fillStyle = PALETTE.playerCloak;
  c.beginPath();
  c.moveTo(-11, 12);
  c.quadraticCurveTo(-13, -6, -6, -10);
  c.lineTo(6, -10);
  c.quadraticCurveTo(13, -6, 11, 12);
  c.quadraticCurveTo(0, 16, -11, 12);
  c.closePath();
  c.fill();
  // Belt + clasp.
  c.fillStyle = '#3d2c14';
  c.fillRect(-10, 2, 20, 3);
  c.fillStyle = PALETTE.gold;
  c.beginPath();
  c.arc(0, 3.5, 2.2, 0, Math.PI * 2);
  c.fill();
  // Hood + face.
  c.fillStyle = PALETTE.playerHood;
  c.beginPath();
  c.arc(0, -16, 10, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PALETTE.playerSkin;
  const fx = Math.cos(p.facing) * 3;
  const fy = Math.sin(p.facing) * 2;
  c.beginPath();
  c.arc(fx, -15 + fy, 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = PALETTE.playerHood;
  c.beginPath();
  c.arc(fx * 0.4, -18, 7, Math.PI * 0.9, Math.PI * 2.1);
  c.fill();
  // Lantern in the off hand.
  const lx = Math.cos(p.facing + 2.2) * 15;
  const ly = Math.sin(p.facing + 2.2) * 10 + 2;
  c.strokeStyle = '#3d2c14';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(lx, ly);
  c.stroke();
  c.fillStyle = '#2b2f38';
  c.fillRect(lx - 3.5, ly - 5, 7, 10);
  c.fillStyle = torchLit ? '#ffe9a8' : '#c9a86a';
  c.beginPath();
  c.arc(lx, ly, 2.6, 0, Math.PI * 2);
  c.fill();
  // Axe while swinging.
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.32;
    const a = p.facing - 1.1 + prog * 2.2;
    const ax = Math.cos(a) * 24;
    const ay = Math.sin(a) * 24 - 4;
    c.strokeStyle = '#6b4a2b';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(ax, ay);
    c.stroke();
    c.fillStyle = '#c9c9cf';
    c.beginPath();
    c.arc(ax, ay, 6, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#8d8d94';
    c.beginPath();
    c.arc(ax, ay, 3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

export { drawBush, drawCampfire, drawOak, drawPine, drawPlayer, drawRock, drawWall, drawWolf, ground };

import { FONT } from './config.js';

const lightCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
if (lightCanvas) { lightCanvas.width = VIEW.width; lightCanvas.height = VIEW.height; }

function clockText(world) {
  // The day opens at 06:00; 150 game-seconds are a full 24 hours.
  const minutes = Math.floor(360 + (world.time / DAY_LENGTH) * 1440) % 1440;
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function bar(c, x, y, w, h, frac, color, label, value) {
  c.fillStyle = 'rgba(0,0,0,0.55)';
  c.beginPath();
  c.roundRect(x, y, w, h, 5);
  c.fill();
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x + 1.5, y + 1.5, Math.max(0, (w - 3) * clamp(frac, 0, 1)), h - 3, 4);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(x, y, w, h, 5);
  c.stroke();
  c.fillStyle = '#fff';
  c.font = `bold 12px ${FONT}`;
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillText(label, x + 8, y + h / 2 + 0.5);
  c.textAlign = 'right';
  c.fillText(value, x + w - 8, y + h / 2 + 0.5);
  c.textAlign = 'left';
}

function drawClock(c, x, y, world) {
  // Sun/moon arc across the sky + the time.
  const r = 26;
  c.strokeStyle = 'rgba(255,235,180,0.4)';
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y + 14, r, Math.PI, 0);
  c.stroke();
  const t = world.time / DAY_LENGTH;
  const a = Math.PI + t * Math.PI;
  const sx = x + Math.cos(a) * r;
  const sy = y + 14 + Math.sin(a) * r;
  const night = world.phase === 'night';
  c.fillStyle = night ? '#e8e4d2' : PALETTE.gold;
  c.beginPath();
  c.arc(sx, sy, night ? 8 : 10, 0, Math.PI * 2);
  c.fill();
  if (!night) {
    c.strokeStyle = PALETTE.gold;
    c.lineWidth = 2;
    for (let i = 0; i < 8; i += 1) {
      const ra = (i / 8) * Math.PI * 2;
      c.beginPath();
      c.moveTo(sx + Math.cos(ra) * 13, sy + Math.sin(ra) * 13);
      c.lineTo(sx + Math.cos(ra) * 17, sy + Math.sin(ra) * 17);
      c.stroke();
    }
  } else {
    c.fillStyle = '#b9b39a';
    c.beginPath();
    c.arc(sx - 3, sy - 2, 6, 0, Math.PI * 2);
    c.fill();
  }
  c.fillStyle = PALETTE.text;
  c.font = `bold 15px ${FONT}`;
  c.textAlign = 'center';
  c.fillText(clockText(world), x, y + 34);
  c.textAlign = 'left';
}

function drawHud(c, world) {
  const p = world.player;
  // Top-left panel: day, clock, health, hunger.
  c.fillStyle = PALETTE.hudPanel;
  c.beginPath();
  c.roundRect(14, 12, 268, 108, 10);
  c.fill();
  c.strokeStyle = PALETTE.hudBorder;
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(14, 12, 268, 108, 10);
  c.stroke();
  c.fillStyle = PALETTE.gold;
  c.font = `bold 19px ${FONT}`;
  c.fillText(`DAY ${world.day}`, 26, 36);
  drawClock(c, 240, 16, world);
  bar(c, 26, 52, 200, 18, p.hp / 100, PALETTE.hp, 'HP', `${Math.ceil(p.hp)}`);
  bar(c, 26, 78, 200, 18, p.hunger / 100, PALETTE.hunger, 'FOOD', `${Math.ceil(p.hunger)}`);
  c.fillStyle = PALETTE.muted;
  c.font = `12px ${FONT}`;
  c.fillText(world.phase === 'night' ? 'Night — stay near the fire' : world.phase === 'dusk' ? 'Dusk — night is coming' : 'Gather. Build. Survive.', 26, 112);

  // Top-right: goal + stats.
  c.fillStyle = PALETTE.hudPanel;
  c.beginPath();
  c.roundRect(VIEW.width - 262, 12, 248, 108, 10);
  c.fill();
  c.strokeStyle = PALETTE.hudBorder;
  c.beginPath();
  c.roundRect(VIEW.width - 262, 12, 248, 108, 10);
  c.stroke();
  c.fillStyle = PALETTE.text;
  c.font = `bold 14px ${FONT}`;
  c.fillText('GOAL — see the dawn of Day 6', VIEW.width - 248, 36);
  c.fillStyle = PALETTE.muted;
  c.font = `13px ${FONT}`;
  c.fillText(`Gathered: ${world.stats.gathered}   Built: ${world.stats.built}`, VIEW.width - 248, 60);
  c.fillText(`Wolves slain: ${world.stats.wolvesSlain}   Eaten: ${world.stats.eaten}`, VIEW.width - 248, 82);
  const fire = world.structures.filter((s) => s.kind === 'campfire').length;
  const walls = world.structures.filter((s) => s.kind === 'wall').length;
  c.fillText(`Campfires: ${fire}   Spike walls: ${walls}`, VIEW.width - 248, 104);

  // Toasts.
  c.textAlign = 'center';
  world.toasts.forEach((t, i) => {
    c.globalAlpha = clamp(t.life, 0, 1);
    c.fillStyle = 'rgba(12,16,10,0.75)';
    const w = c.measureText(t.text).width + 28;
    c.beginPath();
    c.roundRect(VIEW.width / 2 - w / 2, 128 + i * 30, w, 24, 12);
    c.fill();
    c.fillStyle = PALETTE.text;
    c.font = `13px ${FONT}`;
    c.fillText(t.text, VIEW.width / 2, 145 + i * 30);
  });
  c.globalAlpha = 1;
  c.textAlign = 'left';

  drawInventory(c, world);

  // Controls hint, top centre between the two panels.
  const hint = 'WASD move · Click / Space chop & fight · E eat · B campfire · V wall · T torch · P pause · M mute';
  c.font = `12px ${FONT}`;
  const hw = c.measureText(hint).width + 24;
  c.fillStyle = 'rgba(12,16,10,0.6)';
  c.beginPath();
  c.roundRect((VIEW.width - hw) / 2, 14, hw, 20, 8);
  c.fill();
  c.fillStyle = PALETTE.muted;
  c.textAlign = 'center';
  c.fillText(hint, VIEW.width / 2, 28);
  c.textAlign = 'left';
}

function slotIcon(c, kind, x, y) {
  c.save();
  c.translate(x, y);
  if (kind === 'wood') {
    c.fillStyle = '#8a6b3d';
    c.beginPath();
    c.roundRect(-11, -4, 22, 8, 4);
    c.fill();
    c.fillStyle = '#d8b078';
    c.beginPath();
    c.arc(11, 0, 4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6b4a2b';
    c.lineWidth = 1.5;
    c.beginPath();
    c.arc(11, 0, 2.4, 0, Math.PI * 2);
    c.stroke();
  } else if (kind === 'stone') {
    c.fillStyle = PALETTE.rock;
    c.beginPath();
    c.moveTo(-9, 5);
    c.lineTo(-6, -7);
    c.lineTo(4, -8);
    c.lineTo(10, 3);
    c.lineTo(5, 7);
    c.closePath();
    c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)';
    c.beginPath();
    c.moveTo(-6, -7);
    c.lineTo(0, -8);
    c.lineTo(4, -3);
    c.lineTo(-2, -2);
    c.closePath();
    c.fill();
  } else if (kind === 'berries') {
    c.fillStyle = PALETTE.berry;
    for (const [dx, dy] of [[-5, 2], [5, 1], [0, -5]]) {
      c.beginPath();
      c.arc(dx, dy, 4.5, 0, Math.PI * 2);
      c.fill();
    }
    c.strokeStyle = '#4d7a35';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(0, -5);
    c.quadraticCurveTo(4, -10, 9, -9);
    c.stroke();
  } else if (kind === 'meat') {
    c.fillStyle = '#d98a7a';
    c.beginPath();
    c.ellipse(0, 0, 10, 7, 0.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f4eedd';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(8, -4);
    c.lineTo(13, -9);
    c.moveTo(8, -2);
    c.lineTo(13, -6);
    c.stroke();
  } else if (kind === 'cooked') {
    c.fillStyle = '#8a5a30';
    c.beginPath();
    c.ellipse(0, 0, 10, 7, 0.4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#c98a4a';
    c.beginPath();
    c.ellipse(-2, -2, 6, 4, 0.4, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f4eedd';
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(8, -4);
    c.lineTo(13, -9);
    c.moveTo(8, -2);
    c.lineTo(13, -6);
    c.stroke();
  } else if (kind === 'torch') {
    c.strokeStyle = '#6b4a2b';
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(-4, 8);
    c.lineTo(3, -4);
    c.stroke();
    c.fillStyle = PALETTE.fire;
    c.beginPath();
    c.moveTo(3, -4);
    c.quadraticCurveTo(0, -14, 7, -14);
    c.quadraticCurveTo(12, -8, 9, -3);
    c.closePath();
    c.fill();
    c.fillStyle = PALETTE.fireCore;
    c.beginPath();
    c.arc(5, -8, 2.6, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function drawInventory(c, world) {
  const slots = [
    { kind: 'wood', n: world.inv.wood, key: '' },
    { kind: 'stone', n: world.inv.stone, key: '' },
    { kind: 'berries', n: world.inv.berries, key: '1' },
    { kind: 'meat', n: world.inv.meat, key: '2' },
    { kind: 'cooked', n: world.inv.cooked, key: '3' },
    { kind: 'torch', n: world.inv.torch, key: 'T' },
  ];
  const w = 58;
  const gap = 8;
  const total = slots.length * w + (slots.length - 1) * gap;
  const x0 = (VIEW.width - total) / 2;
  const y0 = VIEW.height - 74;
  c.fillStyle = PALETTE.hudPanel;
  c.beginPath();
  c.roundRect(x0 - 10, y0 - 8, total + 20, 66, 10);
  c.fill();
  c.strokeStyle = PALETTE.hudBorder;
  c.beginPath();
  c.roundRect(x0 - 10, y0 - 8, total + 20, 66, 10);
  c.stroke();
  slots.forEach((s, i) => {
    const x = x0 + i * (w + gap);
    const selected = (i === 2 && world.foodSel === 0) || (i === 3 && world.foodSel === 1) || (i === 4 && world.foodSel === 2);
    c.fillStyle = selected ? 'rgba(242,201,76,0.28)' : 'rgba(255,255,255,0.07)';
    c.beginPath();
    c.roundRect(x, y0, w, 50, 7);
    c.fill();
    c.strokeStyle = selected ? PALETTE.gold : 'rgba(255,255,255,0.22)';
    c.lineWidth = selected ? 2 : 1;
    c.beginPath();
    c.roundRect(x, y0, w, 50, 7);
    c.stroke();
    slotIcon(c, s.kind, x + w / 2, y0 + 22);
    c.fillStyle = PALETTE.text;
    c.font = `bold 14px ${FONT}`;
    c.textAlign = 'right';
    c.fillText(String(s.n), x + w - 6, y0 + 46);
    if (s.key) {
      c.fillStyle = PALETTE.muted;
      c.font = `10px ${FONT}`;
      c.textAlign = 'left';
      c.fillText(s.key, x + 5, y0 + 12);
    }
    c.textAlign = 'left';
  });
  c.textAlign = 'left';
}

function drawTitle(c, world, best) {
  c.fillStyle = 'rgba(4,6,14,0.62)';
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  c.textAlign = 'center';
  c.fillStyle = PALETTE.gold;
  c.font = `bold 84px ${FONT}`;
  c.shadowColor = 'rgba(255,154,46,0.8)';
  c.shadowBlur = 34;
  c.fillText('EMBERVALE', VIEW.width / 2, 190);
  c.shadowBlur = 0;
  c.fillStyle = PALETTE.text;
  c.font = `italic 24px ${FONT}`;
  c.fillText('Survive five nights in the whispering Vale', VIEW.width / 2, 232);
  c.fillStyle = PALETTE.muted;
  c.font = `16px ${FONT}`;
  const lines = [
    'Gather wood, stone and berries by day. Build a campfire, raise spike walls, light your torch.',
    'When night falls the gloomwolves hunt. Eat to keep hunger off. See the dawn of Day 6 — and live.',
  ];
  lines.forEach((l, i) => c.fillText(l, VIEW.width / 2, 292 + i * 28));
  c.fillStyle = PALETTE.text;
  c.font = `bold 17px ${FONT}`;
  c.fillText('WASD / arrows — move      Click / Space — chop, mine & fight', VIEW.width / 2, 372);
  c.fillText('E — eat      B — campfire (5 wood, 3 stone)      V — spike wall (4 wood)      T — torch (2 wood)', VIEW.width / 2, 400);
  c.fillStyle = '#ffd94d';
  c.font = `bold 22px ${FONT}`;
  const pulse = 0.7 + Math.sin(world.elapsed * 3) * 0.3;
  c.globalAlpha = pulse;
  c.fillText('Click or press Enter to begin', VIEW.width / 2, 462);
  c.globalAlpha = 1;
  if (best) {
    c.fillStyle = PALETTE.muted;
    c.font = `14px ${FONT}`;
    c.fillText(`Best so far: ${best}`, VIEW.width / 2, 500);
  }
  c.textAlign = 'left';
}

function drawEnd(c, world, won, best) {
  c.fillStyle = won ? 'rgba(10,20,8,0.66)' : 'rgba(16,4,4,0.66)';
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  c.textAlign = 'center';
  c.fillStyle = won ? PALETTE.gold : '#ff7a6a';
  c.font = `bold 58px ${FONT}`;
  c.fillText(won ? 'YOU SURVIVED THE VALE' : 'THE VALE CLAIMS YOU', VIEW.width / 2, 250);
  c.fillStyle = PALETTE.text;
  c.font = `20px ${FONT}`;
  c.fillText(
    won
      ? `Five nights endured — dawn breaks on Day ${world.day}, and you are still standing.`
      : `You fell on Day ${world.day}, with ${5 - (world.day - 1)} night${world.day === 5 ? '' : 's'} left to survive.`,
    VIEW.width / 2, 300,
  );
  c.fillStyle = PALETTE.muted;
  c.font = `16px ${FONT}`;
  c.fillText(`Gathered ${world.stats.gathered} · Built ${world.stats.built} · Wolves slain ${world.stats.wolvesSlain}`, VIEW.width / 2, 340);
  if (best) c.fillText(best, VIEW.width / 2, 372);
  c.fillStyle = '#ffd94d';
  c.font = `bold 20px ${FONT}`;
  c.fillText('Press R to wander the Vale again', VIEW.width / 2, 430);
  c.textAlign = 'left';
}

function drawPause(c) {
  c.fillStyle = 'rgba(4,6,14,0.55)';
  c.fillRect(0, 0, VIEW.width, VIEW.height);
  c.textAlign = 'center';
  c.fillStyle = PALETTE.text;
  c.font = `bold 44px ${FONT}`;
  c.fillText('PAUSED', VIEW.width / 2, 350);
  c.font = `16px ${FONT}`;
  c.fillStyle = PALETTE.muted;
  c.fillText('Press P to return to the Vale', VIEW.width / 2, 388);
  c.textAlign = 'left';
}

export function render(c, world, camera, screen, best) {
  const time = world.elapsed;
  const shx = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 22 : 0;
  const shy = world.shake > 0 ? (Math.random() - 0.5) * world.shake * 22 : 0;
  const camX = clamp(camera.x + shx, 0, WORLD.width - VIEW.width);
  const camY = clamp(camera.y + shy, 0, WORLD.height - VIEW.height);

  c.save();
  c.clearRect(0, 0, VIEW.width, VIEW.height);
  c.translate(-camX, -camY);
  c.drawImage(ground(world), 0, 0);

  // Drawables sorted by y so nearer things overlap farther ones.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, f: () => (t.kind === 'pine' ? drawPine(c, t, time) : drawOak(c, t)) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(c, r) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(c, b) });
  for (const s of world.structures) drawables.push({ y: s.y, f: () => (s.kind === 'campfire' ? drawCampfire(c, s, time) : drawWall(c, s)) });
  for (const w of world.wolves) drawables.push({ y: w.y, f: () => drawWolf(c, w, time) });
  drawables.push({ y: world.player.y, f: () => drawPlayer(c, world.player, time, world.torchLit) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Particles and floaters.
  for (const pt of world.particles) {
    c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
    c.fillStyle = pt.color;
    c.beginPath();
    c.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  c.font = `bold 13px ${FONT}`;
  c.textAlign = 'center';
  for (const f of world.floaters) {
    c.globalAlpha = clamp(f.life, 0, 1);
    c.fillStyle = f.color;
    c.fillText(f.text, f.x, f.y - (1.2 - f.life) * 24);
  }
  c.globalAlpha = 1;
  c.textAlign = 'left';
  c.restore();

  // Night lighting, in screen space: darkness with holes cut at every light.
  const dark = darkness(world);
  if (dark > 0.02 && lightCanvas) {
    const lc = lightCanvas.getContext('2d');
    lc.clearRect(0, 0, VIEW.width, VIEW.height);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = `rgba(5, 8, 24, ${dark})`;
    lc.fillRect(0, 0, VIEW.width, VIEW.height);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, strength) => {
      const sx = wx - camX;
      const sy = wy - camY;
      if (sx < -r || sx > VIEW.width + r || sy < -r || sy > VIEW.height + r) return;
      const g = lc.createRadialGradient(sx, sy, 8, sx, sy, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g;
      lc.beginPath();
      lc.arc(sx, sy, r, 0, Math.PI * 2);
      lc.fill();
    };
    hole(world.player.x, world.player.y, world.torchLit ? 260 : 150, 0.95);
    for (const s of world.structures) {
      if (s.kind === 'campfire') hole(s.x, s.y, 300, 0.97);
    }
    c.drawImage(lightCanvas, 0, 0);
    // Warm fire glow on top of the dark.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const s of world.structures) {
      if (s.kind !== 'campfire') continue;
      const sx = s.x - camX;
      const sy = s.y - camY;
      const flick = 150 + Math.sin(time * 9 + s.flame) * 14;
      const g = c.createRadialGradient(sx, sy, 10, sx, sy, flick);
      g.addColorStop(0, 'rgba(255,154,46,0.20)');
      g.addColorStop(1, 'rgba(255,154,46,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(sx, sy, flick, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  }

  // Screen-space HUD and screens.
  if (screen === 'play' || screen === 'pause' || screen === 'over' || screen === 'win') drawHud(c, world);
  if (screen === 'title') drawTitle(c, world, best);
  if (screen === 'pause') drawPause(c);
  if (screen === 'over') drawEnd(c, world, false, best);
  if (screen === 'win') drawEnd(c, world, true, best);
}
