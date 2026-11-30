// Emberfall Vale — the world: its seeded terrain, the day/night clock, and the
// fixed-step simulation that moves the player, drains hunger and runs the wolves.
import { WORLD, DAY_LENGTH, DAY_FRACTION, PLAYER, WOLF, DROP, FOOD, COSTS } from './config.js';
import { mulberry32, int, range, pick } from './random.js';
import { updateWolves, spawnWolf, nearestWolf } from './creatures.js';
import { canAfford, payCost, nearestGatherable, gatherHit } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Daylight factor 0..1 from the clock: 1 at noon, 0 deep at night. */
export function daylight(clock) {
  if (clock < DAY_FRACTION) {
    const t = clock / DAY_FRACTION; // 0 dawn -> 1 dusk
    return 0.55 + 0.45 * Math.sin(t * Math.PI);
  }
  const t = (clock - DAY_FRACTION) / (1 - DAY_FRACTION);
  return 0.12 + 0.1 * Math.sin(t * Math.PI);
}

export function isNight(clock) {
  return clock >= DAY_FRACTION;
}

/** Fresh state for `seed`. Everything the game draws comes from this object. */
export function createWorld(seed = 7) {
  const rand = mulberry32(seed);
  const state = {
    seed,
    time: DAY_LENGTH * 0.06, // 9 s in, matching the opening clock below
    day: 1,
    clock: 0.06, // early morning, sun just up
    screen: SCREEN_TITLE,
    player: {
      x: WORLD.width / 2, y: WORLD.height / 2,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      dirX: 0, dirY: 1, swing: 0, swingKind: 'chop',
      moveTarget: null, moving: false, hurtFlash: 0,
    },
    inv: { wood: 0, stone: 0, fiber: 0, berry: 2, meat: 0, roast: 0 },
    trees: [], rocks: [], bushes: [], mushrooms: [], tufts: [], flowers: [],
    pond: { x: 560, y: 420, rx: 230, ry: 150 },
    wolves: [],
    builds: [],
    particles: [],
    floaters: [],
    log: [],
    stats: { gathered: 0, built: 0, kills: 0, daysSurvived: 0 },
    selected: null,
    muted: false,
    nightSpawned: false,
    overReason: '',
  };
  const clearOfPond = (x, y) =>
    ((x - state.pond.x) / (state.pond.rx + 90)) ** 2 + ((y - state.pond.y) / (state.pond.ry + 90)) ** 2 > 1;
  const scatter = (list, count, make) => {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 20) {
      guard += 1;
      const x = range(rand, 70, WORLD.width - 70);
      const y = range(rand, 70, WORLD.height - 70);
      if (!clearOfPond(x, y)) continue;
      if (Math.hypot(x - state.player.x, y - state.player.y) < 120) continue;
      list.push(make(x, y));
      placed += 1;
    }
  };
  scatter(state.trees, 95, (x, y) => ({ x, y, hp: DROP.treeHits, kind: pick(rand, ['oak', 'pine']), sway: rand() * Math.PI * 2 }));
  scatter(state.rocks, 42, (x, y) => ({ x, y, hp: DROP.rockHits, kind: pick(rand, ['grey', 'moss']) }));
  scatter(state.bushes, 34, (x, y) => ({ x, y, hp: 1, berries: DROP.bushBerries }));
  scatter(state.mushrooms, 26, (x, y) => ({ x, y, hp: 1 }));
  scatter(state.tufts, 30, (x, y) => ({ x, y, hp: 1 }));
  scatter(state.flowers, 70, (x, y) => ({ x, y, color: pick(rand, ['#e86a8a', '#f2c14e', '#b78ae6', '#f5f0e6']) }));
  return state;
}

/** Put a short line in the message log (newest first, at most 4 kept). */
export function say(state, text) {
  state.log.unshift(text);
  if (state.log.length > 4) state.log.length = 4;
}

function burst(state, x, y, color, n = 10) {
  for (let i = 0; i < n; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 90;
    state.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.3, color });
  }
}

function floater(state, x, y, text, color = '#fff7d6') {
  state.floaters.push({ x, y, text, color, life: 1.1 });
}

/** One fixed simulation step. `input` carries the held keys; returns event flags. */
export function stepWorld(state, dt, input) {
  if (state.screen !== SCREEN_PLAY) return 0;
  state.time += dt;
  const prevClock = state.clock;
  state.clock = (state.time % DAY_LENGTH) / DAY_LENGTH;
  if (prevClock < DAY_FRACTION && state.clock >= DAY_FRACTION) {
    state.nightSpawned = false;
    say(state, 'Night falls — the ashwolves are out. Stay near fire!');
  }
  if (prevClock > state.clock) {
    // wrapped past midnight into a new day
    state.day += 1;
    state.stats.daysSurvived = state.day - 1;
    say(state, `Day ${state.day} — dawn breaks over the vale.`);
    for (const w of state.wolves) w.fleeing = true;
  }
  if (isNight(state.clock) && !state.nightSpawned) {
    state.nightSpawned = true;
    const count = Math.min(2 + Math.floor(state.day / 2), 6);
    for (let i = 0; i < count; i += 1) spawnWolf(state);
    say(state, `${count} ashwolves slip out of the dark treeline…`);
  }

  const p = state.player;
  // --- movement: keys win over a mouse move-target ---
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  if (mx !== 0 || my !== 0) {
    p.moveTarget = null;
    const len = Math.hypot(mx, my);
    p.dirX = mx / len;
    p.dirY = my / len;
    p.moving = true;
    p.x += (mx / len) * PLAYER.speed * dt;
    p.y += (my / len) * PLAYER.speed * dt;
  } else if (p.moveTarget) {
    const dx = p.moveTarget.x - p.x;
    const dy = p.moveTarget.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 8) {
      p.moveTarget = null;
      p.moving = false;
    } else {
      p.dirX = dx / d;
      p.dirY = dy / d;
      p.moving = true;
      p.x += (dx / d) * PLAYER.speed * dt;
      p.y += (dy / d) * PLAYER.speed * dt;
    }
  } else {
    p.moving = false;
  }
  p.x = Math.max(24, Math.min(WORLD.width - 24, p.x));
  p.y = Math.max(24, Math.min(WORLD.height - 24, p.y));
  if (p.swing > 0) p.swing -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // --- hunger: a slow drain by day, faster at night, starving hurts ---
  const drain = PLAYER.hungerDrain * (isNight(state.clock) ? 1.6 : 1);
  p.hunger = Math.max(0, p.hunger - drain * dt);
  if (p.hunger <= 0) {
    p.hp -= PLAYER.starveDrain * dt;
    if (Math.random() < dt * 0.5) say(state, 'You are starving — eat berries (Q)!');
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.screen = SCREEN_OVER;
    state.overReason = p.hunger <= 0 ? 'Starved in the vale' : 'Taken by the ashwolves';
    return 1;
  }

  updateWolves(state, dt);
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  for (const f of state.floaters) {
    f.y -= 26 * dt;
    f.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  return 0;
}

/** The axe swing: chop / mine / pick the nearest gatherable, or hit a wolf. */
export function useTool(state) {
  const p = state.player;
  if (state.screen !== SCREEN_PLAY || p.swing > 0) return;
  p.swing = PLAYER.swingSeconds;
  const wolf = nearestWolf(state, PLAYER.attackRange + 20);
  if (wolf) {
    p.swingKind = 'attack';
    wolf.hp -= 1;
    wolf.flash = 0.15;
    burst(state, wolf.x, wolf.y, '#e8b34a', 8);
    if (wolf.hp <= 0) {
      state.wolves = state.wolves.filter((w) => w !== wolf);
      state.inv.meat += 2;
      state.stats.kills += 1;
      floater(state, wolf.x, wolf.y - 20, '+2 meat', '#f2a35e');
      say(state, 'Ashwolf down! +2 meat — cook it at a campfire (C).');
    }
    return;
  }
  const target = nearestGatherable(state, PLAYER.gatherRange);
  if (!target) {
    p.swingKind = 'chop';
    return;
  }
  p.swingKind = target.kind === 'rock' ? 'mine' : 'chop';
  const done = gatherHit(state, target);
  burst(state, target.x, target.y - 10, target.kind === 'rock' ? '#b8bcc4' : '#7ec850', 8);
  if (done) {
    state.stats.gathered += 1;
    if (target.kind === 'tree') {
      state.inv.wood += DROP.treeWood;
      floater(state, target.x, target.y - 30, `+${DROP.treeWood} wood`, '#c9a25e');
    } else if (target.kind === 'rock') {
      state.inv.stone += DROP.rockStone;
      floater(state, target.x, target.y - 30, `+${DROP.rockStone} stone`, '#c7ccd6');
    } else if (target.kind === 'bush') {
      state.inv.berry += DROP.bushBerries;
      floater(state, target.x, target.y - 30, `+${DROP.bushBerries} berries`, '#e86a8a');
    } else if (target.kind === 'mushroom') {
      state.inv.berry += DROP.mushroomFood;
      floater(state, target.x, target.y - 30, `+${DROP.mushroomFood} food`, '#f2c14e');
    } else if (target.kind === 'tuft') {
      state.inv.fiber += DROP.fiberTuft;
      floater(state, target.x, target.y - 30, `+${DROP.fiberTuft} fiber`, '#a8d86a');
    }
  }
}

/** Eat the best food on hand: roast first, then berries. */
export function eatFood(state) {
  const p = state.player;
  if (state.screen !== SCREEN_PLAY) return;
  if (state.inv.roast > 0) {
    state.inv.roast -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.roast);
    floater(state, p.x, p.y - 30, `+${FOOD.roast} hunger`, '#ffd27e');
    say(state, 'Roasted meat — warm and filling.');
  } else if (state.inv.berry > 0) {
    state.inv.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + FOOD.berry);
    floater(state, p.x, p.y - 30, `+${FOOD.berry} hunger`, '#e86a8a');
  } else {
    say(state, 'Nothing to eat — pick emberberries from the bushes.');
  }
}

/** Cook raw meat at a nearby lit campfire. */
export function cookMeat(state) {
  const p = state.player;
  if (state.screen !== SCREEN_PLAY) return;
  const nearFire = state.builds.some((b) => b.kind === 'fire' && Math.hypot(b.x - p.x, b.y - p.y) < 150);
  if (!nearFire) {
    say(state, 'No campfire close by — build one (1) and stand near it.');
    return;
  }
  if (state.inv.meat <= 0) {
    say(state, 'No raw meat to cook.');
    return;
  }
  state.inv.meat -= 1;
  state.inv.roast += 1;
  burst(state, p.x, p.y - 10, '#ff9a3c', 12);
  say(state, 'Meat roasting over the fire… +1 roast.');
}

/** Place the selected building at the mouse position, if affordable. */
export function placeBuild(state, x, y) {
  const kind = state.selected;
  if (!kind || state.screen !== SCREEN_PLAY) return false;
  const cost = COSTS[kind];
  if (!canAfford(state.inv, cost)) {
    say(state, `Need ${Object.entries(cost).map(([k, v]) => `${v} ${k}`).join(' + ')} to build that.`);
    return false;
  }
  if (Math.hypot(x - state.player.x, y - state.player.y) > 260) {
    say(state, 'Too far away — build closer to yourself.');
    return false;
  }
  payCost(state.inv, cost);
  state.builds.push({ kind, x, y, lit: kind === 'fire', hp: kind === 'fence' ? 5 : 99 });
  state.stats.built += 1;
  burst(state, x, y, '#ffd27e', 14);
  say(state, kind === 'fire' ? 'Campfire lit — wolves keep their distance.' : kind === 'shelter' ? 'Lean-to raised — rest here to heal.' : 'Fence raised.');
  return true;
}

/** Shelter slowly mends the player standing beside it. */
export function shelterHeal(state, dt) {
  const p = state.player;
  const near = state.builds.some((b) => b.kind === 'shelter' && Math.hypot(b.x - p.x, b.y - p.y) < 130);
  if (near && p.hp < PLAYER.maxHp) p.hp = Math.min(PLAYER.maxHp, p.hp + 2.5 * dt);
}
