// Embervale II — rendering: the world, its creatures and its light. One canvas,
// drawn in layers: ground (cached per seed), plants and nodes, structures,
// enemies and the player, particles, then night darkness punched through by
// firelight, torchlight and lanterns, then rain, fog and lightning.

import { PALETTE, VIEW, WORLD } from './config.js';
import { mulberry32 } from './random.js';
import { biomeAt, darkness, pondRect, shrinePoint } from './state.js';

const groundCache = new Map();

function groundCanvas(world) {
  if (groundCache.has(world.seed)) return groundCache.get(world.seed);
  const cv = document.createElement('canvas');
  cv.width = WORLD.width;
  cv.height = WORLD.height;
  const g = cv.getContext('2d');
  const rng = mulberry32(world.seed * 31 + 7);
  // Base meadow.
  g.fillStyle = PALETTE.meadow;
  g.fillRect(0, 0, WORLD.width, WORLD.height);
  // Biome ground tints, as large soft patches.
  const patch = (x, y, rx, ry, color) => {
    const grad = g.createRadialGradient(x, y, 10, x, y, Math.max(rx, ry));
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  patch(500, 400, 700, 500, PALETTE.pinewood);
  patch(2700, 400, 700, 500, PALETTE.crags);
  patch(1600, 1900, 1200, 500, PALETTE.mire);
  patch(2750, 1850, 520, 420, PALETTE.hollow);
  // Speckled texture: thousands of tiny darker/lighter dots.
  for (let i = 0; i < 5200; i += 1) {
    const x = rng() * WORLD.width;
    const y = rng() * WORLD.height;
    const b = biomeAt(x, y);
    g.fillStyle = rng() < 0.5
      ? (b === 'crags' ? 'rgba(0,0,0,0.10)' : b === 'mire' ? 'rgba(0,0,0,0.12)' : 'rgba(0,0,0,0.08)')
      : (b === 'hollow' ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.05)');
    g.fillRect(x, y, 3 + rng() * 5, 2 + rng() * 3);
  }
  // The pond in the Mire.
  const pond = pondRect();
  const pg = g.createRadialGradient(pond.x, pond.y, 20, pond.x, pond.y, pond.rx);
  pg.addColorStop(0, PALETTE.pondDeep);
  pg.addColorStop(1, PALETTE.pond);
  g.fillStyle = pg;
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(220,240,255,0.25)';
  g.lineWidth = 3;
  g.beginPath();
  g.ellipse(pond.x, pond.y, pond.rx - 8, pond.ry - 8, 0, 0, Math.PI * 2);
  g.stroke();
  // The shrine circle in the Ashen Hollow.
  const sh = shrinePoint();
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath();
  g.ellipse(sh.x, sh.y, 150, 110, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(255,122,60,0.5)';
  g.lineWidth = 4;
  g.beginPath();
  g.ellipse(sh.x, sh.y, 120, 88, 0, 0, Math.PI * 2);
  g.stroke();
  groundCache.set(world.seed, cv);
  return cv;
}

function drawTree(g, t, time) {
  const sway = Math.sin(time * 0.8 + t.sway) * 2;
  const sh = t.shake > 0 ? (Math.random() - 0.5) * 6 : 0;
  g.save();
  g.translate(t.x + sh, t.y);
  // Trunk.
  g.fillStyle = PALETTE.oakTrunk;
  g.fillRect(-4, -6, 8, 16);
  // Canopy: stacked circles, pine tall, oak round.
  if (t.kind === 'pine') {
    g.fillStyle = PALETTE.pineDark;
    g.beginPath();
    g.moveTo(-t.r - 2, 6);
    g.lineTo(sway, -t.r * 2.1);
    g.lineTo(t.r + 2, 6);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.pine;
    g.beginPath();
    g.moveTo(-t.r * 0.8, -2);
    g.lineTo(sway * 1.4, -t.r * 1.8);
    g.lineTo(t.r * 0.8, -2);
    g.closePath();
    g.fill();
  } else {
    g.fillStyle = PALETTE.oak;
    g.beginPath();
    g.arc(sway * 0.5, -t.r * 0.7, t.r * 0.95, 0, Math.PI * 2);
    g.arc(-t.r * 0.5, -t.r * 0.3, t.r * 0.6, 0, Math.PI * 2);
    g.arc(t.r * 0.5, -t.r * 0.3, t.r * 0.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#5d8a46';
    g.beginPath();
    g.arc(sway * 0.5, -t.r * 0.9, t.r * 0.55, 0, Math.PI * 2);
    g.fill();
  }
  // Health ticks while being chopped.
  if (t.hp < t.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-14, -t.r * 2.2, 28, 5);
    g.fillStyle = '#e8b34d';
    g.fillRect(-14, -t.r * 2.2, 28 * (t.hp / t.maxHp), 5);
  }
  g.restore();
}

function drawRock(g, r) {
  const sh = r.shake > 0 ? (Math.random() - 0.5) * 5 : 0;
  g.save();
  g.translate(r.x + sh, r.y);
  g.fillStyle = r.shade > 0.5 ? PALETTE.rock : PALETTE.rockDark;
  g.beginPath();
  g.ellipse(0, 0, r.r, r.r * 0.72, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.beginPath();
  g.ellipse(-r.r * 0.3, -r.r * 0.3, r.r * 0.45, r.r * 0.25, -0.4, 0, Math.PI * 2);
  g.fill();
  if (r.hp < r.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-14, -r.r - 10, 28, 5);
    g.fillStyle = '#e8b34d';
    g.fillRect(-14, -r.r - 10, 28 * (r.hp / r.maxHp), 5);
  }
  g.restore();
}

function drawOre(g, o) {
  const sh = o.shake > 0 ? (Math.random() - 0.5) * 5 : 0;
  g.save();
  g.translate(o.x + sh, o.y);
  g.fillStyle = o.kind === 'iron' ? '#7a5a44' : PALETTE.coal;
  g.beginPath();
  g.ellipse(0, 0, o.r, o.r * 0.7, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = o.kind === 'iron' ? PALETTE.oreGlint : '#8a8a92';
  for (let i = 0; i < 3; i += 1) {
    g.beginPath();
    g.arc(-o.r * 0.4 + i * o.r * 0.4, -o.r * 0.2 + (i % 2) * o.r * 0.3, 3, 0, Math.PI * 2);
    g.fill();
  }
  if (o.hp < o.maxHp) {
    g.fillStyle = 'rgba(0,0,0,0.5)';
    g.fillRect(-14, -o.r - 10, 28, 5);
    g.fillStyle = '#e8b34d';
    g.fillRect(-14, -o.r - 10, 28 * (o.hp / o.maxHp), 5);
  }
  g.restore();
}

function drawShardNode(g, s, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 3 + s.x);
  g.save();
  g.translate(s.x, s.y);
  g.fillStyle = `rgba(255,122,60,${0.25 * pulse})`;
  g.beginPath();
  g.arc(0, 0, s.r + 10 * pulse, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ff7a3c';
  g.beginPath();
  g.moveTo(0, -s.r - 6);
  g.lineTo(s.r * 0.6, 0);
  g.lineTo(0, s.r * 0.5);
  g.lineTo(-s.r * 0.6, 0);
  g.closePath();
  g.fill();
  g.fillStyle = '#ffd94d';
  g.beginPath();
  g.moveTo(0, -s.r * 0.4);
  g.lineTo(s.r * 0.3, 0);
  g.lineTo(0, s.r * 0.25);
  g.lineTo(-s.r * 0.3, 0);
  g.closePath();
  g.fill();
  g.restore();
}

function drawBush(g, b) {
  g.save();
  g.translate(b.x, b.y);
  g.fillStyle = '#3d6a2e';
  g.beginPath();
  g.arc(0, -4, b.r, 0, Math.PI * 2);
  g.arc(-b.r * 0.6, 0, b.r * 0.6, 0, Math.PI * 2);
  g.arc(b.r * 0.6, 0, b.r * 0.6, 0, Math.PI * 2);
  g.fill();
  if (b.berries > 0) {
    g.fillStyle = PALETTE.berry;
    for (let i = 0; i < b.berries; i += 1) {
      g.beginPath();
      g.arc(-8 + i * 8, -8 + (i % 2) * 6, 3.4, 0, Math.PI * 2);
      g.fill();
    }
  }
  g.restore();
}

function drawStructure(g, s, time) {
  g.save();
  g.translate(s.x, s.y);
  if (s.kind === 'campfire') {
    g.fillStyle = '#6a6a72';
    g.beginPath();
    g.ellipse(0, 2, 26, 12, 0, 0, Math.PI * 2);
    g.fill();
    const fl = 1 + 0.18 * Math.sin(s.flame * 9);
    g.fillStyle = PALETTE.fire;
    g.beginPath();
    g.moveTo(-13, 0);
    g.quadraticCurveTo(-8, -26 * fl, 0, -30 * fl);
    g.quadraticCurveTo(8, -26 * fl, 13, 0);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.fireCore;
    g.beginPath();
    g.moveTo(-7, 0);
    g.quadraticCurveTo(-4, -15 * fl, 0, -18 * fl);
    g.quadraticCurveTo(4, -15 * fl, 7, 0);
    g.closePath();
    g.fill();
    // Logs.
    g.strokeStyle = '#4a3220';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-14, 4);
    g.lineTo(14, -2);
    g.moveTo(14, 4);
    g.lineTo(-14, -2);
    g.stroke();
  } else if (s.kind === 'wall') {
    g.fillStyle = PALETTE.wall;
    g.beginPath();
    g.moveTo(-20, 8);
    g.lineTo(-14, -12);
    g.lineTo(-7, 8);
    g.lineTo(0, -14);
    g.lineTo(7, 8);
    g.lineTo(14, -12);
    g.lineTo(20, 8);
    g.closePath();
    g.fill();
    g.fillStyle = '#6a4f2a';
    g.fillRect(-20, 4, 40, 7);
    if (s.hp < 40) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(-14, -22, 28, 5);
      g.fillStyle = '#e8b34d';
      g.fillRect(-14, -22, 28 * (s.hp / 40), 5);
    }
  } else if (s.kind === 'workbench') {
    g.fillStyle = PALETTE.bench;
    g.fillRect(-22, -8, 44, 12);
    g.fillStyle = '#7a5c34';
    g.fillRect(-20, 4, 5, 12);
    g.fillRect(15, 4, 5, 12);
    g.fillStyle = '#d8d8e0';
    g.fillRect(-12, -14, 14, 5);
    g.fillStyle = '#b06a3a';
    g.fillRect(4, -13, 10, 4);
  } else if (s.kind === 'furnace') {
    g.fillStyle = PALETTE.furnace;
    g.beginPath();
    g.arc(0, -6, 20, Math.PI, 0);
    g.fill();
    g.fillRect(-20, -6, 40, 14);
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.arc(0, 2, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffd94d';
    g.beginPath();
    g.arc(0, 2, 3.5, 0, Math.PI * 2);
    g.fill();
  } else if (s.kind === 'bedroll') {
    g.fillStyle = '#7a5c8a';
    g.beginPath();
    g.ellipse(0, 0, 24, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#9a7ab0';
    g.beginPath();
    g.ellipse(-12, -2, 9, 7, 0, 0, Math.PI * 2);
    g.fill();
  } else if (s.kind === 'lantern') {
    g.strokeStyle = '#3a2e1e';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -26);
    g.stroke();
    const fl = 0.8 + 0.2 * Math.sin(time * 5 + s.x);
    g.fillStyle = `rgba(255,217,77,${fl})`;
    g.beginPath();
    g.arc(0, -30, 8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#3a2e1e';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, -30, 8, 0, Math.PI * 2);
    g.stroke();
  } else if (s.kind === 'snare') {
    g.strokeStyle = '#b8d97a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 12, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(-12, 0);
    g.lineTo(-18, -8);
    g.moveTo(12, 0);
    g.lineTo(18, -8);
    g.stroke();
  }
  g.restore();
}

function drawEnemy(g, e, time) {
  const flash = e.flash > 0;
  g.save();
  g.translate(e.x, e.y);
  const bob = e.type === 'bat' ? Math.sin(e.bob) * 6 : 0;
  g.translate(0, bob);
  if (e.type === 'wolf') {
    g.rotate(e.facing);
    g.fillStyle = flash ? '#ffffff' : PALETTE.wolf;
    g.beginPath();
    g.ellipse(0, 0, 18, 11, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(12, -6);
    g.lineTo(24, -10);
    g.lineTo(22, 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(12, 6);
    g.lineTo(24, 10);
    g.lineTo(22, 0);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.wolfDark;
    g.beginPath();
    g.moveTo(-12, -8);
    g.lineTo(-18, 2);
    g.lineTo(-8, 0);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.wolfEye;
    g.beginPath();
    g.arc(14, -4, 2.4, 0, Math.PI * 2);
    g.arc(14, 4, 2.4, 0, Math.PI * 2);
    g.fill();
  } else if (e.type === 'bat') {
    g.rotate(Math.sin(e.bob * 0.7) * 0.4);
    g.fillStyle = flash ? '#ffffff' : PALETTE.bat;
    const flap = Math.sin(time * 14 + e.bob) * 0.7;
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(-14, -14 - flap * 10, -24, -4 - flap * 8);
    g.quadraticCurveTo(-10, 2, 0, 2);
    g.quadraticCurveTo(10, 2, 24, -4 - flap * 8);
    g.quadraticCurveTo(14, -14 - flap * 10, 0, 0);
    g.fill();
    g.beginPath();
    g.arc(0, 0, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff6a6a';
    g.beginPath();
    g.arc(4, -2, 1.8, 0, Math.PI * 2);
    g.arc(4, 2, 1.8, 0, Math.PI * 2);
    g.fill();
  } else if (e.type === 'crawler') {
    g.rotate(e.facing);
    g.fillStyle = flash ? '#ffffff' : PALETTE.crawler;
    g.beginPath();
    g.ellipse(0, 0, 20, 14, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#3a5230';
    for (let i = 0; i < 4; i += 1) {
      g.beginPath();
      g.arc(-8 + i * 6, -6 + (i % 2) * 12, 3, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = '#c9e86a';
    g.beginPath();
    g.arc(14, -5, 2.6, 0, Math.PI * 2);
    g.arc(14, 5, 2.6, 0, Math.PI * 2);
    g.fill();
  } else if (e.type === 'imp') {
    g.rotate(e.facing);
    g.fillStyle = flash ? '#ffffff' : PALETTE.imp;
    g.beginPath();
    g.arc(0, 0, 11, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.moveTo(8, -6);
    g.lineTo(18, -10);
    g.lineTo(16, -2);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffd94d';
    g.beginPath();
    g.arc(6, -3, 2.2, 0, Math.PI * 2);
    g.arc(6, 3, 2.2, 0, Math.PI * 2);
    g.fill();
  } else if (e.type === 'alpha') {
    g.rotate(e.facing);
    g.fillStyle = flash ? '#ffffff' : PALETTE.alpha;
    g.beginPath();
    g.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(24, -12);
    g.lineTo(48, -20);
    g.lineTo(44, 0);
    g.closePath();
    g.fill();
    g.beginPath();
    g.moveTo(24, 12);
    g.lineTo(48, 20);
    g.lineTo(44, 0);
    g.closePath();
    g.fill();
    // Horns.
    g.strokeStyle = '#e8b34d';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(20, -14);
    g.quadraticCurveTo(26, -30, 36, -28);
    g.moveTo(20, 14);
    g.quadraticCurveTo(26, 30, 36, 28);
    g.stroke();
    // Ember cracks along the back.
    g.strokeStyle = 'rgba(255,122,60,0.8)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-20, -8);
    g.lineTo(-8, -4);
    g.lineTo(-2, -10);
    g.moveTo(-16, 10);
    g.lineTo(-4, 6);
    g.stroke();
    g.fillStyle = PALETTE.alphaEye;
    g.beginPath();
    g.arc(26, -7, 3.6, 0, Math.PI * 2);
    g.arc(26, 7, 3.6, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  // Health bar for hurt or boss enemies.
  if (e.hp < e.maxHp) {
    const w = e.type === 'alpha' ? 64 : 30;
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fillRect(e.x - w / 2, e.y - (e.type === 'alpha' ? 44 : 28), w, 5);
    g.fillStyle = e.type === 'alpha' ? '#ff3b30' : '#e5534b';
    g.fillRect(e.x - w / 2, e.y - (e.type === 'alpha' ? 44 : 28), w * (e.hp / e.maxHp), 5);
  }
}

function drawPlayer(g, world, time) {
  const p = world.player;
  g.save();
  g.translate(p.x, p.y);
  if (p.invuln > 0 && Math.floor(time * 12) % 2 === 0) g.globalAlpha = 0.45;
  const bob = p.moving ? Math.sin(p.walkPhase) * 2.5 : Math.sin(time * 2) * 1;
  g.translate(0, bob * 0.4);
  // Shadow.
  g.fillStyle = 'rgba(0,0,0,0.3)';
  g.beginPath();
  g.ellipse(0, 12, 14, 5, 0, 0, Math.PI * 2);
  g.fill();
  // Cloak.
  g.fillStyle = PALETTE.playerCloak;
  g.beginPath();
  g.moveTo(-12, 10);
  g.quadraticCurveTo(-14, -6, -8, -10);
  g.quadraticCurveTo(0, -14, 8, -10);
  g.quadraticCurveTo(14, -6, 12, 10);
  g.quadraticCurveTo(0, 14, -12, 10);
  g.fill();
  // Hood + face.
  g.fillStyle = PALETTE.playerHood;
  g.beginPath();
  g.arc(0, -8, 9, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = PALETTE.playerSkin;
  g.beginPath();
  g.arc(Math.cos(p.facing) * 3, -8 + Math.sin(p.facing) * 3, 5, 0, Math.PI * 2);
  g.fill();
  // Axe in hand while swinging; bow on the back once owned.
  if (p.bow) {
    g.strokeStyle = '#8a6b3d';
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(-10, 0, 10, Math.PI * 0.7, Math.PI * 1.5);
    g.stroke();
  }
  if (p.swing > 0) {
    const t = 1 - p.swing / 0.32;
    const a0 = p.facing - 1.2;
    const a1 = p.facing + 1.2;
    const a = a0 + (a1 - a0) * t;
    g.strokeStyle = 'rgba(255,240,200,0.9)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, 30, a - 0.35, a + 0.35);
    g.stroke();
    const hx = Math.cos(a) * 34;
    const hy = Math.sin(a) * 34;
    g.fillStyle = p.axe === 2 ? '#d8d8e0' : p.axe === 1 ? '#9a9aa2' : '#c9a05a';
    g.beginPath();
    g.arc(hx, hy, 6, 0, Math.PI * 2);
    g.fill();
  }
  // Torch glow in hand.
  if (world.torchLit) {
    g.fillStyle = '#ff9a2e';
    g.beginPath();
    g.arc(Math.cos(p.facing + 0.9) * 18, Math.sin(p.facing + 0.9) * 18, 4, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width;
lightCanvas.height = VIEW.height;

function drawLighting(g, world, camera) {
  const dark = darkness(world);
  const fog = world.weather === 'fog' ? 0.28 : 0;
  const level = Math.min(0.92, dark * 0.88 + fog);
  if (level <= 0.02) return;
  const lg = lightCanvas.getContext('2d');
  lg.clearRect(0, 0, VIEW.width, VIEW.height);
  lg.globalCompositeOperation = 'source-over';
  lg.fillStyle = `rgba(7,10,28,${level})`;
  lg.fillRect(0, 0, VIEW.width, VIEW.height);
  lg.globalCompositeOperation = 'destination-out';
  const hole = (sx, sy, r, strength) => {
    const grad = lg.createRadialGradient(sx, sy, 4, sx, sy, r);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = grad;
    lg.beginPath();
    lg.arc(sx, sy, r, 0, Math.PI * 2);
    lg.fill();
  };
  const p = world.player;
  const torchR = world.torchLit ? 150 : 0;
  hole(p.x - camera.x, p.y - camera.y, 175 + torchR, 0.95);
  const keeper = 40 * (world.player.boons.keeper || 0);
  for (const s of world.structures) {
    const sx = s.x - camera.x;
    const sy = s.y - camera.y;
    if (sx < -320 || sx > VIEW.width + 320 || sy < -320 || sy > VIEW.height + 320) continue;
    if (s.kind === 'campfire') hole(sx, sy, 260 + keeper, 0.95);
    if (s.kind === 'lantern') hole(sx, sy, 280 + keeper, 0.95);
    if (s.kind === 'furnace') hole(sx, sy, 130, 0.8);
  }
  for (const s of world.shards) {
    hole(s.x - camera.x, s.y - camera.y, 70, 0.6);
  }
  if (world.boss) hole(world.boss.x - camera.x, world.boss.y - camera.y, 120, 0.5);
  g.drawImage(lightCanvas, 0, 0);
}

export function render(ctx, world, camera, screen, best) {
  const time = world.elapsed;
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake * 22, (Math.random() - 0.5) * world.shake * 22);
  }
  // Ground (screen space: the source rect is the camera window).
  ctx.drawImage(groundCanvas(world), camera.x, camera.y, VIEW.width, VIEW.height, 0, 0, VIEW.width, VIEW.height);
  const inView = (e, pad) => e.x > camera.x - (pad || 60) && e.x < camera.x + VIEW.width + (pad || 60)
    && e.y > camera.y - (pad || 60) && e.y < camera.y + VIEW.height + (pad || 60);

  // Everything below is drawn in world space: translate by the camera once,
  // so entities sit on the ground they stand on.
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Low plants.
  for (const t of world.tufts) {
    if (!inView(t, 20)) continue;
    ctx.strokeStyle = t.shade > 0.5 ? '#6b9a52' : '#527a3e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(t.x - 3, t.y);
    ctx.lineTo(t.x - 4, t.y - 7);
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x, t.y - 8);
    ctx.moveTo(t.x + 3, t.y);
    ctx.lineTo(t.x + 4, t.y - 7);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (!inView(f, 20)) continue;
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of world.reeds) {
    if (!inView(r, 20)) continue;
    ctx.strokeStyle = PALETTE.reed;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(r.x, r.y);
    ctx.lineTo(r.x + 2, r.y - 16);
    ctx.moveTo(r.x + 5, r.y);
    ctx.lineTo(r.x + 7, r.y - 14);
    ctx.stroke();
  }
  for (const h of world.herbs) {
    if (!inView(h, 20) || h.count <= 0) continue;
    ctx.fillStyle = PALETTE.herb;
    ctx.beginPath();
    ctx.arc(h.x, h.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8e87a';
    ctx.beginPath();
    ctx.arc(h.x - 2, h.y - 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const m of world.mushrooms) {
    if (!inView(m, 20) || m.count <= 0) continue;
    ctx.fillStyle = '#c9b896';
    ctx.fillRect(m.x - 1.5, m.y - 4, 3, 7);
    ctx.fillStyle = PALETTE.mushroom;
    ctx.beginPath();
    ctx.arc(m.x, m.y - 4, 6, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#c73e4e';
    ctx.beginPath();
    ctx.arc(m.x - 2, m.y - 6, 1.4, 0, Math.PI * 2);
    ctx.arc(m.x + 2, m.y - 5, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Y-sorted drawables: bushes, rocks, ores, shards, trees, structures, enemies, player.
  const drawables = [];
  for (const b of world.bushes) if (inView(b)) drawables.push({ y: b.y, fn: () => drawBush(ctx, b) });
  for (const r of world.rocks) if (inView(r)) drawables.push({ y: r.y, fn: () => drawRock(ctx, r) });
  for (const o of world.ores) if (inView(o)) drawables.push({ y: o.y, fn: () => drawOre(ctx, o) });
  for (const s of world.shards) if (inView(s)) drawables.push({ y: s.y, fn: () => drawShardNode(ctx, s, time) });
  for (const t of world.trees) if (inView(t, 80)) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, time) });
  for (const s of world.structures) if (inView(s, 60)) drawables.push({ y: s.y, fn: () => drawStructure(ctx, s, time) });
  for (const e of world.enemies) drawables.push({ y: e.y, fn: () => drawEnemy(ctx, e, time) });
  drawables.push({ y: world.player.y, fn: () => drawPlayer(ctx, world, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  // Arrows in flight.
  ctx.strokeStyle = '#d8c8a0';
  ctx.lineWidth = 2;
  for (const a of world.arrows) {
    ctx.beginPath();
    ctx.moveTo(a.x - a.vx * 0.03, a.y - a.vy * 0.03);
    ctx.lineTo(a.x, a.y);
    ctx.stroke();
  }

  // Particles.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floaters.
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life * 2);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - (1.3 - f.life) * 24);
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Night, fog and firelight (screen space again).
  drawLighting(ctx, world, camera);

  // Rain.
  if (world.weather === 'rain' || world.weather === 'storm') {
    ctx.strokeStyle = 'rgba(180,200,230,0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const d of world.rain) {
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 6, d.y + 18);
    }
    ctx.stroke();
  }
  // Fog drift.
  if (world.weather === 'fog') {
    ctx.fillStyle = 'rgba(200,210,200,0.10)';
    for (let i = 0; i < 5; i += 1) {
      const fx = ((i * 397 + time * 12) % 1500) - 120;
      ctx.beginPath();
      ctx.ellipse(fx, 140 + i * 120, 260, 46, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Lightning flash.
  if (world.lightning > 0) {
    ctx.fillStyle = `rgba(230,235,255,${world.lightning * 0.22})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // Vignette.
  const vg = ctx.createRadialGradient(640, 360, 320, 640, 360, 720);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.restore();
}
