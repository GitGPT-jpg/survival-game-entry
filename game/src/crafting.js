// Emberfall Vale — gathering and building rules: what can be harvested, what it
// costs to build, and what a hit on a tree, rock or bush yields.
import { PLAYER, DROP } from './config.js';

/** The six hotbar slots, in HUD order, with their label and colour. */
export const SLOTS = [
  { key: 'wood', label: 'Wood', color: '#c9a25e' },
  { key: 'stone', label: 'Stone', color: '#c7ccd6' },
  { key: 'fiber', label: 'Fiber', color: '#a8d86a' },
  { key: 'berry', label: 'Berries', color: '#e86a8a' },
  { key: 'meat', label: 'Meat', color: '#f2a35e' },
  { key: 'roast', label: 'Roast', color: '#ffd27e' },
];

/** Can the inventory pay `cost` ({wood: 5, stone: 3, ...})? */
export function canAfford(inv, cost) {
  return Object.entries(cost).every(([k, v]) => (inv[k] ?? 0) >= v);
}

/** Subtract `cost` from the inventory (call after canAfford). */
export function payCost(inv, cost) {
  for (const [k, v] of Object.entries(cost)) inv[k] -= v;
}

/** All living gatherables, each with its kind and position. */
function gatherables(state) {
  const out = [];
  for (const t of state.trees) out.push({ kind: 'tree', ref: t, x: t.x, y: t.y });
  for (const r of state.rocks) out.push({ kind: 'rock', ref: r, x: r.x, y: r.y });
  for (const b of state.bushes) out.push({ kind: 'bush', ref: b, x: b.x, y: b.y });
  for (const m of state.mushrooms) out.push({ kind: 'mushroom', ref: m, x: m.x, y: m.y });
  for (const t of state.tufts) out.push({ kind: 'tuft', ref: t, x: t.x, y: t.y });
  return out;
}

/** Closest gatherable within `range` of the player, or null. */
export function nearestGatherable(state, range = PLAYER.gatherRange) {
  const p = state.player;
  let best = null;
  let bestD = range;
  for (const g of gatherables(state)) {
    const d = Math.hypot(g.x - p.x, g.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}

/**
 * Land one tool hit on `target`. Returns true when the node is harvested (and
 * removed from the world); false when it still has hits left.
 */
export function gatherHit(state, target) {
  const ref = target.ref;
  ref.hp -= 1;
  if (ref.hp > 0) return false;
  if (target.kind === 'tree') state.trees = state.trees.filter((t) => t !== ref);
  else if (target.kind === 'rock') state.rocks = state.rocks.filter((r) => r !== ref);
  else if (target.kind === 'bush') state.bushes = state.bushes.filter((b) => b !== ref);
  else if (target.kind === 'mushroom') state.mushrooms = state.mushrooms.filter((m) => m !== ref);
  else if (target.kind === 'tuft') state.tufts = state.tufts.filter((t) => t !== ref);
  return true;
}

/** A gatherable node at screen/world point (x, y) within `range` of it. */
export function gatherableAt(state, x, y, range = 46) {
  let best = null;
  let bestD = range;
  for (const g of gatherables(state)) {
    const d = Math.hypot(g.x - x, g.y - y);
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}
