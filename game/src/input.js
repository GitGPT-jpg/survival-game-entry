// Emberfall Vale — keyboard and mouse input: WASD/arrows to move, mouse click to
// walk, gather, attack or place a building, number keys to pick a blueprint.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

/**
 * Wire listeners onto `canvas`. `handlers` receives the game actions:
 * onUse (Space / click tool), onEat (Q), onCook (C), onSelect (1/2/3),
 * onStart (Enter), onRestart (R), onMute (M), onClickWorld (world x, y).
 */
export function bindInput(canvas, input, handlers) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) {
      input[dir] = true;
      e.preventDefault();
    } else if (e.code === 'Space') {
      handlers.onUse();
      e.preventDefault();
    } else if (e.code === 'KeyQ') handlers.onEat();
    else if (e.code === 'KeyC') handlers.onCook();
    else if (e.code === 'Digit1') handlers.onSelect('fire');
    else if (e.code === 'Digit2') handlers.onSelect('fence');
    else if (e.code === 'Digit3') handlers.onSelect('shelter');
    else if (e.code === 'Enter') handlers.onStart();
    else if (e.code === 'KeyR') handlers.onRestart();
    else if (e.code === 'KeyM') handlers.onMute();
    else if (e.code === 'Escape') handlers.onSelect(null);
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
  });
  const track = (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - rect.left;
    input.mouseY = e.clientY - rect.top;
  };
  canvas.addEventListener('mousemove', track);
  canvas.addEventListener('mousedown', (e) => {
    track(e);
    input.mouseDown = true;
    handlers.onClickWorld();
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
