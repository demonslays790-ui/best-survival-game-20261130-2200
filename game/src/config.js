// Embervale — tuning numbers and palette in one place.
// The playfield is a fixed 1280x720 logical view; the world is bigger and the
// camera follows the player, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day: 95s daylight, 15s dusk, 40s night. Survive to the dawn of day 6. */
export const DAY_LENGTH = 150;
export const DAY_END = 95;
export const DUSK_END = 110;
export const WIN_DAY = 6;

export const PLAYER = {
  radius: 16,
  speed: 230,
  attackRange: 78,
  attackArc: 1.9, // radians of facing cone
  attackDamage: 25,
  swingTime: 0.32,
  attackCooldown: 0.38,
  invulnerable: 1.0,
  lanternRadius: 170,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  hp: 50,
  damage: 8,
  attackCooldown: 1.0,
  senseRange: 560,
  dropMeat: 2,
};

export const COST = {
  campfire: { wood: 5, stone: 3 },
  wall: { wood: 4 },
  torch: { wood: 2 },
};

export const FOOD = {
  berry: { hunger: 18, health: 4 },
  meat: { hunger: 8, health: -6 },
  cooked: { hunger: 30, health: 8 },
};

export const RATES = {
  hungerPerSecond: 0.42,
  starveDamagePerSecond: 2.0,
  campfireHealPerSecond: 0.6,
  cookSecondsPerMeat: 2.0,
};

export const PALETTE = {
  grass: '#5d8a46',
  grassDark: '#527a3e',
  grassLight: '#6b9a52',
  dirt: '#8a6b46',
  dirtDark: '#75592f',
  pond: '#3f7fa8',
  pondDeep: '#2f6a90',
  pine: '#2e5d33',
  pineDark: '#24492a',
  oak: '#4d7a35',
  oakTrunk: '#6b4a2b',
  rock: '#8d8d94',
  rockDark: '#6e6e75',
  berry: '#c73e4e',
  flower: '#e8d44d',
  playerCloak: '#7a5c2e',
  playerHood: '#8a6a38',
  playerSkin: '#e8b98a',
  wolf: '#3a3f4a',
  wolfDark: '#2b2f38',
  wolfEye: '#ffb347',
  fire: '#ff9a2e',
  fireCore: '#ffd94d',
  wall: '#8a6b3d',
  night: '#070a1c',
  dusk: '#2a1e3f',
  hudPanel: 'rgba(12, 16, 10, 0.72)',
  hudBorder: 'rgba(255, 235, 180, 0.35)',
  text: '#f4eedd',
  muted: '#c9c2a8',
  hp: '#e5534b',
  hunger: '#f2a33c',
  gold: '#f2c94c',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Best result kept between visits (this browser only). */
export const BEST_KEY = 'embervale.best';
