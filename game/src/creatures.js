// Emberfall Vale — the ashwolves: the threat that owns the night. They stalk the
// treeline, chase the player when close, shy away from campfire light, and at dawn
// they melt back into the forest.
import { WORLD, WOLF, PLAYER } from './config.js';
import { say } from './world.js';

/** Spawn one wolf at a random edge of the world, away from the player. */
export function spawnWolf(state) {
  const side = Math.floor(Math.random() * 4);
  let x;
  let y;
  if (side === 0) { x = Math.random() * WORLD.width; y = 60; }
  else if (side === 1) { x = Math.random() * WORLD.width; y = WORLD.height - 60; }
  else if (side === 2) { x = 60; y = Math.random() * WORLD.height; }
  else { x = WORLD.width - 60; y = Math.random() * WORLD.height; }
  state.wolves.push({ x, y, hp: WOLF.hp, biteTimer: 0, flash: 0, fleeing: false, wander: Math.random() * Math.PI * 2 });
}

/** Closest wolf within `range` of the player, or null. */
export function nearestWolf(state, range) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - p.x, w.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

function nearestFire(state, x, y) {
  let best = Infinity;
  for (const b of state.builds) {
    if (b.kind !== 'fire') continue;
    best = Math.min(best, Math.hypot(b.x - x, b.y - y));
  }
  return best;
}

/** Move every wolf one step: wander, chase, fear fire, bite, flee at dawn. */
export function updateWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    if (w.flash > 0) w.flash -= dt;
    if (w.biteTimer > 0) w.biteTimer -= dt;
    const distPlayer = Math.hypot(p.x - w.x, p.y - w.y);
    const distFire = nearestFire(state, w.x, w.y);
    let vx = 0;
    let vy = 0;
    if (w.fleeing || distFire < WOLF.fireFear) {
      // Run from the fire — or, at dawn, from the whole vale.
      const away = w.fleeing
        ? { x: w.x - WORLD.width / 2, y: w.y - WORLD.height / 2 }
        : nearestFireVector(state, w);
      const len = Math.hypot(away.x, away.y) || 1;
      vx = (away.x / len) * WOLF.speed;
      vy = (away.y / len) * WOLF.speed;
    } else if (distPlayer < WOLF.chaseRange) {
      vx = ((p.x - w.x) / distPlayer) * WOLF.speed;
      vy = ((p.y - w.y) / distPlayer) * WOLF.speed;
    } else {
      w.wander += (Math.random() - 0.5) * dt * 2;
      vx = Math.cos(w.wander) * WOLF.speed * 0.35;
      vy = Math.sin(w.wander) * WOLF.speed * 0.35;
    }
    w.x = Math.max(20, Math.min(WORLD.width - 20, w.x + vx * dt));
    w.y = Math.max(20, Math.min(WORLD.height - 20, w.y + vy * dt));
    if (distPlayer < WOLF.biteRange && w.biteTimer <= 0 && !w.fleeing) {
      w.biteTimer = WOLF.biteCooldown;
      p.hp -= WOLF.biteDamage;
      p.hurtFlash = 0.35;
      say(state, 'An ashwolf bites you! Fight back (click / Space) or run to fire.');
    }
  }
  // Wolves that fled far off the edge are gone for good.
  state.wolves = state.wolves.filter((w) => {
    if (!w.fleeing) return true;
    return w.x > 90 && w.x < WORLD.width - 90 && w.y > 90 && w.y < WORLD.height - 90;
  });
}

function nearestFireVector(state, w) {
  let best = null;
  let bestD = Infinity;
  for (const b of state.builds) {
    if (b.kind !== 'fire') continue;
    const d = Math.hypot(b.x - w.x, b.y - w.y);
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  if (!best) return { x: 0, y: 0 };
  return { x: w.x - best.x, y: w.y - best.y };
}
