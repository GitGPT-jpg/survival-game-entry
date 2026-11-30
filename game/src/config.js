// Emberfall Vale — shared tuning numbers. One place for every magic number so
// balancing the day length, the hunger drain or a wolf's bite is a one-line change.
export const WORLD = { width: 2600, height: 1900 };
export const DAY_LENGTH = 150; // seconds per full day/night cycle
export const DAY_FRACTION = 0.6; // first 60% of the cycle is daylight
export const STEP = 1 / 60; // fixed simulation step, seconds

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHp: 100,
  maxHunger: 100,
  hungerDrain: 100 / 260, // a full belly lasts ~4m20s of play
  starveDrain: 6, // hp per second while hunger is empty
  gatherRange: 120,
  attackRange: 95,
  swingSeconds: 0.32,
};

export const WOLF = {
  radius: 15,
  speed: 165,
  chaseRange: 430,
  biteRange: 34,
  biteDamage: 10,
  biteCooldown: 1.1,
  hp: 3, // axe hits to kill
  fireFear: 230, // keeps this far from a lit campfire
};

export const COSTS = {
  fire: { wood: 5, stone: 3 },
  fence: { wood: 4 },
  shelter: { wood: 8, fiber: 4 },
};

export const FOOD = {
  berry: 14, // hunger restored by one emberberry
  meat: 9, // raw wolf meat, barely worth it
  roast: 38, // meat roasted at a campfire
};

export const DROP = {
  treeWood: 3,
  treeHits: 3,
  rockStone: 3,
  rockHits: 3,
  bushBerries: 3,
  mushroomFood: 2,
  fiberTuft: 2,
};

export const CANVAS = { shotWidth: 1280, shotHeight: 720 };
