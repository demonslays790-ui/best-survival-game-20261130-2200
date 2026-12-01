// Embervale II — Wake the Hearth. Tuning numbers and palette in one place.
// The playfield is a fixed 1280x720 logical view; the world is bigger and the
// camera follows the player, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 3200, height: 2200 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day: 115 s daylight, 20 s dusk, 45 s night. Survive to the dawn of day 7. */
export const DAY_LENGTH = 180;
export const DAY_END = 115;
export const DUSK_END = 135;
export const WIN_DAY = 7;

/** The night the Hollow Alpha walks out of the Ashen Hollow. */
export const BOSS_NIGHT = 6;

export const PLAYER = {
  radius: 16,
  speed: 235,
  sprintMul: 1.45,
  staminaDrain: 22,
  staminaRegen: 14,
  attackRange: 82,
  attackArc: 2.0, // radians of facing cone
  attackCooldown: 0.38,
  swingTime: 0.32,
  invulnerable: 1.0,
  lanternRadius: 175,
  axeDamage: [18, 27, 38], // hands, stone axe, iron axe
  axeYield: [1, 1, 2], // extra wood/stone per hit by tier
  bowDamage: 30,
  bowRange: 520,
  arrowSpeed: 640,
};

/** Enemy table: every creature the Vale can throw at the player. */
export const FOES = {
  wolf:   { radius: 15, speed: 168, hp: 55,  damage: 8,  cooldown: 1.0, sense: 580, xp: 12, meat: 2, hide: 1 },
  bat:    { radius: 11, speed: 205, hp: 30,  damage: 5,  cooldown: 0.8, sense: 520, xp: 8,  meat: 0, hide: 0 },
  crawler:{ radius: 18, speed: 92,  hp: 110, damage: 12, cooldown: 1.4, sense: 420, xp: 10, meat: 2, hide: 2 },
  imp:    { radius: 12, speed: 235, hp: 40,  damage: 6,  cooldown: 0.7, sense: 540, xp: 10, meat: 1, hide: 0 },
  alpha:  { radius: 30, speed: 150, hp: 620, damage: 18, cooldown: 1.1, sense: 900, xp: 100, meat: 6, hide: 4 },
};

/** Night spawns by night number: what walks out of the dark, and how many. */
export function nightPack(night) {
  const pack = [];
  // On the boss night the Alpha is the fight: a smaller pack, so the player
  // duels the boss instead of drowning in its escort.
  const wolves = night >= 6 ? 5 : Math.min(2 + night, 7);
  for (let i = 0; i < wolves; i += 1) pack.push('wolf');
  if (night >= 2) for (let i = 0; i < Math.min(night - 1, night >= 6 ? 3 : 4); i += 1) pack.push('bat');
  if (night >= 3) for (let i = 0; i < Math.min(night - 2, night >= 6 ? 2 : 3); i += 1) pack.push('imp');
  if (night >= 2) pack.push('crawler');
  return pack;
}

export const COST = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  workbench: { wood: 8, stone: 4 },
  furnace: { stone: 10, coal: 2 },
  bedroll: { fiber: 6, hide: 2 },
  lantern: { wood: 3, iron: 2, coal: 1 },
  snare: { wood: 3, fiber: 4 },
};

export const FOOD = {
  berries: { hunger: 18, health: 4 },
  mushroom: { hunger: 10, health: 2 },
  meat: { hunger: 8, health: -6 },
  cooked: { hunger: 30, health: 8 },
  stew: { hunger: 46, health: 22 },
  poultice: { hunger: 0, health: 32 },
};

/** Crafting recipes: id, label, cost, needs (structure nearby), result. */
export const RECIPES = [
  { id: 'torch', label: 'Torch', cost: { wood: 2 }, result: { torch: 1 }, hint: 'Portable light' },
  { id: 'stoneaxe', label: 'Stone Axe', cost: { wood: 3, stone: 4 }, result: { axe: 1 }, hint: 'Chop and mine faster' },
  { id: 'ironaxe', label: 'Iron Axe', cost: { wood: 4, iron: 5 }, needs: 'workbench', result: { axe: 2 }, hint: 'Fells trees in two swings' },
  { id: 'bow', label: 'Hunting Bow', cost: { wood: 5, fiber: 4 }, needs: 'workbench', result: { bow: 1 }, hint: 'Right-click to loose an arrow' },
  { id: 'arrows', label: 'Arrows ×5', cost: { wood: 2, fiber: 1 }, needs: 'workbench', result: { arrows: 5 }, hint: 'For the bow' },
  { id: 'stew', label: 'Mushroom Stew', cost: { mushroom: 2, herb: 1, meat: 1 }, needs: 'campfire', result: { stew: 1 }, hint: '+46 hunger, +22 health' },
  { id: 'poultice', label: 'Herbal Poultice', cost: { herb: 2, fiber: 2 }, result: { poultice: 1 }, hint: 'Heals 32 on the spot' },
  { id: 'charm', label: 'Ember Charm', cost: { shard: 1, coal: 2 }, needs: 'furnace', result: { charm: 1 }, hint: 'Warmth drains half as fast' },
];

/** Level-up boons: pick one of three when the bar fills. */
export const BOONS = [
  { id: 'arms', name: 'Strong Arms', desc: '+6 melee damage', max: 3 },
  { id: 'boots', name: 'Swift Boots', desc: '+8% move speed', max: 3 },
  { id: 'heart', name: 'Hardy Heart', desc: '+15 max health, heal 15', max: 3 },
  { id: 'eye', name: 'Keen Eye', desc: '+25% gather yield', max: 3 },
  { id: 'blood', name: 'Warm Blood', desc: 'Warmth drains 30% slower', max: 3 },
  { id: 'keeper', name: 'Firekeeper', desc: '+40 light around fires', max: 3 },
  { id: 'sharp', name: 'Sharpshooter', desc: '+10 bow damage, +2 arrows', max: 3 },
  { id: 'hide', name: 'Thick Hide', desc: 'Take 15% less damage', max: 3 },
];

export const RATES = {
  hungerPerSecond: 0.38,
  starveDamagePerSecond: 2.0,
  warmthNightDrain: 2.6,
  warmthDayRegen: 3.0,
  warmthRainDrain: 1.6,
  warmthColdDamage: 1.6,
  campfireHealPerSecond: 0.9,
  cookSecondsPerMeat: 2.0,
  smeltSecondsPerOre: 3.0,
  snareSeconds: 40,
  xpGather: 1,
  xpFell: 2,
  xpCraft: 3,
  xpBuild: 5,
};

/** The quest line: one objective at a time, each with a small reward. */
export const OBJECTIVES = [
  { id: 'wood8', text: 'Gather 8 wood', reward: { fiber: 2 } },
  { id: 'stone6', text: 'Gather 6 stone', reward: { berries: 4 } },
  { id: 'campfire', text: 'Build a campfire  [B]', reward: { berries: 5 } },
  { id: 'stoneaxe', text: 'Craft a stone axe  [C]', reward: { hide: 2 } },
  { id: 'workbench', text: 'Build a workbench  [B]', reward: { coal: 2 } },
  { id: 'ore4', text: 'Mine 4 iron ore in the Crags', reward: { iron: 2 } },
  { id: 'ironaxe', text: 'Craft an iron axe  [C]', reward: { poultice: 1 } },
  { id: 'night3', text: 'Survive Night 3', reward: { cooked: 2 } },
  { id: 'lantern', text: 'Build a lantern  [B]', reward: { shard: 1 } },
  { id: 'alpha', text: 'Slay the Hollow Alpha (Night 6)', reward: { stew: 2 } },
  { id: 'dawn7', text: 'Survive to the dawn of Day 7', reward: {} },
];

export const PALETTE = {
  meadow: '#5d8a46', meadowDark: '#527a3e', meadowLight: '#6b9a52',
  pinewood: '#4a7a3e', pinewoodDark: '#3e6a34',
  crags: '#7a7568', cragsDark: '#6a6558',
  mire: '#4d7a52', mireDark: '#416844',
  hollow: '#5a4a52', hollowDark: '#4a3d44',
  dirt: '#8a6b46', dirtDark: '#75592f',
  pond: '#3f7fa8', pondDeep: '#2f6a90',
  pine: '#2e5d33', pineDark: '#24492a',
  oak: '#4d7a35', oakTrunk: '#6b4a2b',
  rock: '#8d8d94', rockDark: '#6e6e75',
  ore: '#b06a3a', oreGlint: '#e8b34d',
  coal: '#2e2e33',
  berry: '#c73e4e', mushroom: '#e8e0d0', herb: '#7ac74d',
  reed: '#7a9a4a',
  playerCloak: '#7a5c2e', playerHood: '#8a6a38', playerSkin: '#e8b98a',
  wolf: '#3a3f4a', wolfDark: '#2b2f38', wolfEye: '#ffb347',
  bat: '#5a3d6e', crawler: '#4d6e3a', imp: '#c75a2e',
  alpha: '#1c1c26', alphaEye: '#ff3b30',
  fire: '#ff9a2e', fireCore: '#ffd94d',
  wall: '#8a6b3d', bench: '#9a7a4a', furnace: '#6a6a72',
  night: '#070a1c', dusk: '#2a1e3f',
  hudPanel: 'rgba(12, 16, 10, 0.78)',
  hudBorder: 'rgba(255, 235, 180, 0.35)',
  text: '#f4eedd', muted: '#c9c2a8',
  hp: '#e5534b', hunger: '#f2a33c', warmth: '#5ab4e6', stamina: '#7ac74d',
  xp: '#b48ae8', gold: '#f2c94c',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Best result kept between visits (this browser only). */
export const BEST_KEY = 'embervale2.best';

/** Item display names and colours for the inventory bar. */
export const ITEMS = [
  { key: 'wood', label: 'Wood', color: '#d8a05a' },
  { key: 'stone', label: 'Stone', color: '#c9c9cf' },
  { key: 'ore', label: 'Iron Ore', color: '#b06a3a' },
  { key: 'iron', label: 'Iron', color: '#d8d8e0' },
  { key: 'coal', label: 'Coal', color: '#55555e' },
  { key: 'fiber', label: 'Fiber', color: '#b8d97a' },
  { key: 'berries', label: 'Berries', color: '#e87a8a' },
  { key: 'mushroom', label: 'Mushroom', color: '#e8e0d0' },
  { key: 'herb', label: 'Herb', color: '#7ac74d' },
  { key: 'meat', label: 'Meat', color: '#c77a6a' },
  { key: 'cooked', label: 'Cooked', color: '#f2a33c' },
  { key: 'stew', label: 'Stew', color: '#e8b34d' },
  { key: 'poultice', label: 'Poultice', color: '#8ae8a0' },
  { key: 'hide', label: 'Hide', color: '#a08a6a' },
  { key: 'shard', label: 'Shard', color: '#ff7a3c' },
  { key: 'arrows', label: 'Arrows', color: '#d8c8a0' },
];
