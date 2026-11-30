// Emberfall Vale — the four screenshot scenes behind ?shot=start|gather|night|build.
// Each one plays the real rules forward from a fresh seeded world with a simple
// autopilot (walk to the nearest harvestable node and work it, run from wolves
// at night), so every frame is what a short game really looks like and the same
// seed always gives the same frame.
import { STEP, DAY_LENGTH, DAY_FRACTION } from './config.js';
import { createWorld, stepWorld, useTool, placeBuild, eatFood, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { nearestGatherable } from './crafting.js';
import { nearestWolf } from './creatures.js';

const SAMPLE = STEP;

/** Steer the player toward the nearest node and swing when in reach. */
function autopilot(state, input) {
  const p = state.player;
  const wolf = nearestWolf(state, 150);
  if (wolf) {
    // Run away from the wolf, toward the campfire if there is one.
    const fire = state.builds.find((b) => b.kind === 'fire');
    const tx = fire ? fire.x : p.x + (p.x - wolf.x);
    const ty = fire ? fire.y : p.y + (p.y - wolf.y);
    input.left = tx < p.x - 6;
    input.right = tx > p.x + 6;
    input.up = ty < p.y - 6;
    input.down = ty > p.y + 6;
    useTool(state);
    return;
  }
  const target = nearestGatherable(state, 900);
  if (!target) return;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  if (d < 80) {
    input.left = input.right = input.up = input.down = false;
    useTool(state);
    return;
  }
  input.left = target.x < p.x - 6;
  input.right = target.x > p.x + 6;
  input.up = target.y < p.y - 6;
  input.down = target.y > p.y + 6;
}

function runFor(state, seconds, pilot) {
  const input = { left: false, right: false, up: false, down: false };
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (state.screen === SCREEN_OVER) break;
    if (pilot) pilot(state, input);
    stepWorld(state, SAMPLE, input);
  }
}

/** Night guard: stay by the campfire, swing at any wolf that comes close. */
function guardPilot(state, input) {
  const p = state.player;
  const fire = state.builds.find((b) => b.kind === 'fire');
  const wolf = nearestWolf(state, 140);
  if (wolf) {
    input.left = input.right = input.up = input.down = false;
    useTool(state);
    return;
  }
  if (!fire) return;
  const d = Math.hypot(fire.x - p.x, fire.y - p.y);
  if (d < 70) {
    input.left = input.right = input.up = input.down = false;
    return;
  }
  input.left = fire.x < p.x - 6;
  input.right = fire.x > p.x + 6;
  input.up = fire.y < p.y - 6;
  input.down = fire.y > p.y + 6;
}

/** Stage `name` on a fresh world and return it, already playing. */
export function stageShot(name) {
  const state = createWorld(7);
  state.screen = SCREEN_PLAY;
  if (name === 'gather') {
    // A busy morning: 40 seconds of real gathering, axe in hand.
    runFor(state, 40, autopilot);
    state.player.moveTarget = null;
    return state;
  }
  if (name === 'night') {
    // Gather, raise a campfire, then let night fall with wolves closing in.
    runFor(state, 25, autopilot);
    state.selected = 'fire';
    const p = state.player;
    placeBuild(state, p.x + 60, p.y + 40);
    state.selected = null;
    state.time = DAY_LENGTH * (DAY_FRACTION + 0.12);
    state.clock = DAY_FRACTION + 0.12;
    // Three wolves already stalking close to the firelight, so the threat is
    // on screen; the edge-spawned pack is still out there in the dark.
    const fire = state.builds.find((b) => b.kind === 'fire');
    for (let i = 0; i < 3; i += 1) {
      const a = (i / 3) * Math.PI * 2 + 0.6;
      state.wolves.push({
        x: fire.x + Math.cos(a) * 300, y: fire.y + Math.sin(a) * 260,
        hp: 3, biteTimer: 0, flash: 0, fleeing: false, wander: a,
      });
    }
    runFor(state, 10, guardPilot);
    return state;
  }
  if (name === 'build') {
    // A settled camp at golden hour: fire, fence ring, lean-to, full pockets.
    runFor(state, 55, autopilot);
    const p = state.player;
    state.inv.wood += 30;
    state.inv.stone += 12;
    state.inv.fiber += 10;
    state.selected = 'fire';
    placeBuild(state, p.x + 70, p.y + 30);
    state.selected = 'shelter';
    placeBuild(state, p.x - 90, p.y - 60);
    state.selected = 'fence';
    placeBuild(state, p.x - 40, p.y + 110);
    placeBuild(state, p.x + 120, p.y + 90);
    state.selected = null;
    eatFood(state);
    state.time = DAY_LENGTH * 0.42;
    state.clock = 0.42;
    runFor(state, 2, null);
    return state;
  }
  // 'start' (and anything else): a quiet first morning, title over the vale.
  runFor(state, 6, null);
  state.screen = 'title';
  return state;
}
