// Embervale II — making things: the craft menu (recipes from config.js) and
// the build menu (structures placed in the world). Some recipes need a
// structure nearby — a workbench for ironwork, a campfire for stew — so the
// base you build decides what you can make.

import { COST, PLAYER, RECIPES, WORLD } from './config.js';
import { angleTo } from './random.js';
import {
  addFloater, addToast, burst, gainXp, inPond, nearestStructure, solidAt,
} from './state.js';

/** The build menu: structures the player can place, in order. */
export const BUILDINGS = [
  { kind: 'campfire', label: 'Campfire', cost: COST.campfire, hint: 'Light, warmth, healing, cooks meat' },
  { kind: 'wall', label: 'Spike Wall', cost: COST.wall, hint: 'Wolves break on it' },
  { kind: 'workbench', label: 'Workbench', cost: COST.workbench, hint: 'Unlocks iron axe, bow, arrows' },
  { kind: 'furnace', label: 'Furnace', cost: COST.furnace, hint: 'Smelts iron ore near it' },
  { kind: 'bedroll', label: 'Bedroll', cost: COST.bedroll, hint: 'Sleep through the night (not Night 6)' },
  { kind: 'lantern', label: 'Lantern', cost: COST.lantern, hint: 'A wide, steady pool of light' },
  { kind: 'snare', label: 'Snare', cost: COST.snare, hint: 'Catches game every 40 s' },
];

function canAfford(world, cost) {
  return Object.entries(cost).every(([k, v]) => (world.inv[k] || 0) >= v);
}

function pay(world, cost) {
  for (const [k, v] of Object.entries(cost)) world.inv[k] -= v;
}

function missingText(world, cost) {
  return Object.entries(cost)
    .filter(([k, v]) => (world.inv[k] || 0) < v)
    .map(([k, v]) => `${v} ${k} (have ${world.inv[k] || 0})`)
    .join(', ');
}

export function craftRecipe(world, audio, id) {
  const recipe = RECIPES.find((r) => r.id === id);
  if (!recipe) return false;
  if (recipe.needs) {
    const near = nearestStructure(world, recipe.needs, world.player.x, world.player.y, 220);
    if (!near) {
      addToast(world, `${recipe.label} needs a ${recipe.needs} nearby`);
      audio.denied();
      return false;
    }
  }
  if (!canAfford(world, recipe.cost)) {
    addToast(world, `Need ${missingText(world, recipe.cost)} for ${recipe.label}`);
    audio.denied();
    return false;
  }
  pay(world, recipe.cost);
  for (const [k, v] of Object.entries(recipe.result)) {
    if (k === 'axe') {
      world.player.axe = v;
    } else if (k === 'bow') {
      world.player.bow = true;
    } else if (k === 'torch') {
      world.inv.torch = (world.inv.torch || 0) + v;
      world.torchLit = true;
    } else {
      world.inv[k] = (world.inv[k] || 0) + v;
    }
  }
  world.stats.crafted += 1;
  gainXp(world, 3);
  const p = world.player;
  addFloater(world, p.x, p.y - 30, `Crafted ${recipe.label}!`, '#ffd94d');
  addToast(world, `Crafted ${recipe.label} — ${recipe.hint}`);
  burst(world, p.x, p.y, '#ffd94d', 12, 90);
  audio.craft();
  return true;
}

export function buildStructure(world, audio, kind) {
  const def = BUILDINGS.find((b) => b.kind === kind);
  if (!def) return false;
  if (!canAfford(world, def.cost)) {
    addToast(world, `Need ${missingText(world, def.cost)} for a ${def.label}`);
    audio.denied();
    return false;
  }
  const p = world.player;
  const bx = p.x + Math.cos(p.facing) * 66;
  const by = p.y + Math.sin(p.facing) * 66;
  if (bx < 60 || bx > WORLD.width - 60 || by < 60 || by > WORLD.height - 60 || inPond(bx, by) || solidAt(world, bx, by)) {
    addToast(world, 'No room to build here — step into the open');
    audio.denied();
    return false;
  }
  pay(world, def.cost);
  const hp = kind === 'wall' ? 40 : kind === 'campfire' ? Infinity : 120;
  world.structures.push({ kind, x: bx, y: by, hp, flame: Math.random() * 10, timer: 0 });
  world.stats.built += 1;
  gainXp(world, 5);
  addFloater(world, bx, by - 30, `${def.label} built!`, '#ffd94d');
  burst(world, bx, by, '#ff9a2e', 14, 120);
  addToast(world, `${def.label} built — ${def.hint}`);
  audio.build();
  return true;
}

/** Light or douse the torch the player carries. */
export function toggleTorch(world, audio) {
  if (world.torchLit) {
    world.torchLit = false;
    addToast(world, 'Torch doused');
    return;
  }
  if ((world.inv.torch || 0) > 0) {
    world.torchLit = true;
    addToast(world, 'Torch lit — the dark keeps its distance');
    audio.craft();
    return;
  }
  if (craftRecipe(world, audio, 'torch')) return;
  addToast(world, 'Need 2 wood to craft a torch');
  audio.denied();
}

/** Axe swing damage right now, with boons. */
export function meleeDamage(world) {
  return PLAYER.axeDamage[world.player.axe] + 6 * (world.player.boons.arms || 0);
}

export function bowDamage(world) {
  return PLAYER.bowDamage + 10 * (world.player.boons.sharp || 0);
}

export function gatherYield(world, base) {
  return base + Math.floor(base * 0.25 * (world.player.boons.eye || 0));
}
