// Emberfall Vale — bootstrap and game loop. A fixed-step simulation, a canvas
// that always fills the window, and ?shot=<name> scenes for the screenshots.
import { STEP, WORLD } from './config.js';
import { createWorld, stepWorld, useTool, eatFood, cookMeat, placeBuild, shelterHeal, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './world.js';
import { drawWorld, drawHUD, drawTitle, drawGameOver, cameraFor } from './render.js';
import { createInput, bindInput } from './input.js';
import { ensureAudio, setMuted, setNightDrone, sfx } from './audio.js';
import { stageShot } from './shots.js';
import { gatherableAt } from './crafting.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

let state;
let shotMode = false;
if (shotName) {
  state = stageShot(shotName);
  shotMode = true;
} else {
  state = createWorld(7);
}

const input = createInput();
let mouseWorld = null;
let lastNight = false;

function screenToWorld(sx, sy) {
  const cam = cameraFor(state, canvas.width, canvas.height);
  return { x: sx + cam.x, y: sy + cam.y };
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

bindInput(canvas, input, {
  onUse() {
    if (state.screen !== SCREEN_PLAY) return;
    ensureAudio();
    useTool(state);
    sfx.chop();
  },
  onEat() {
    if (state.screen !== SCREEN_PLAY) return;
    eatFood(state);
    sfx.eat();
  },
  onCook() {
    if (state.screen !== SCREEN_PLAY) return;
    cookMeat(state);
    sfx.pickup();
  },
  onSelect(kind) {
    if (state.screen !== SCREEN_PLAY) return;
    state.selected = kind;
    if (kind) sfx.click();
  },
  onStart() {
    if (state.screen === SCREEN_TITLE) {
      ensureAudio();
      state.screen = SCREEN_PLAY;
      sfx.pickup();
    }
  },
  onRestart() {
    if (state.screen === SCREEN_OVER) {
      const seed = Math.floor(Math.random() * 1e9);
      state = createWorld(seed);
      state.screen = SCREEN_PLAY;
    }
  },
  onMute() {
    state.muted = !state.muted;
    setMuted(state.muted);
  },
  onClickWorld() {
    if (state.screen !== SCREEN_PLAY) return;
    ensureAudio();
    const w = screenToWorld(input.mouseX, input.mouseY);
    mouseWorld = w;
    if (state.selected) {
      if (placeBuild(state, w.x, w.y)) sfx.build();
      state.selected = null;
      return;
    }
    const node = gatherableAt(state, w.x, w.y, 60);
    const p = state.player;
    if (node && Math.hypot(node.x - p.x, node.y - p.y) < 130) {
      useTool(state);
      sfx.chop();
      return;
    }
    const wolf = state.wolves.find((wl) => Math.hypot(wl.x - w.x, wl.y - w.y) < 40);
    if (wolf && Math.hypot(wolf.x - p.x, wolf.y - p.y) < 130) {
      useTool(state);
      sfx.bite();
      return;
    }
    p.moveTarget = { x: Math.max(24, Math.min(WORLD.width - 24, w.x)), y: Math.max(24, Math.min(WORLD.height - 24, w.y)) };
  },
});

canvas.addEventListener('mousemove', () => {
  mouseWorld = screenToWorld(input.mouseX, input.mouseY);
});

let last = performance.now();
let acc = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!shotMode) {
    acc += dt;
    while (acc >= STEP) {
      stepWorld(state, STEP, input);
      shelterHeal(state, STEP);
      acc -= STEP;
    }
    const night = state.clock >= 0.6;
    if (night !== lastNight) {
      lastNight = night;
      setNightDrone(night);
      if (night) sfx.howl();
    }
  }
  drawWorld(ctx, state, canvas.width, canvas.height, state.selected ? mouseWorld : null);
  if (state.screen === SCREEN_PLAY || shotMode) drawHUD(ctx, state, canvas.width, canvas.height);
  if (state.screen === SCREEN_TITLE) drawTitle(ctx, state, canvas.width, canvas.height);
  if (state.screen === SCREEN_OVER) drawGameOver(ctx, state, canvas.width, canvas.height);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
