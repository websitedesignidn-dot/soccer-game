// River Derby — input: keyboard and mouse, turned into a direction plus
// a small queue of one-shot actions. Letter keys are never game controls
// (they would break typing anywhere text is entered); movement is arrows
// or WASD, actions are Space / X / Shift / Z / Esc, and the mouse clicks
// buttons or steers by holding.

export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_CONFIRM = 8;
export const ACTION_RESTART = 16;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  KeyW: [0, -1],
  KeyS: [0, 1],
  KeyA: [-1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    actions: 0,
    pointerX: 0,
    pointerY: 0,
    pointerDown: false,
    pointerClicked: false,
    clickX: 0,
    clickY: 0,
  };

  function isGameKey(code) {
    return code in MOVE_KEYS
      || code === 'Space'
      || code === 'KeyX'
      || code === 'ShiftLeft'
      || code === 'ShiftRight'
      || code === 'KeyZ'
      || code === 'Escape'
      || code === 'Enter'
      || code === 'KeyR';
  }

  window.addEventListener('keydown', (e) => {
    if (!isGameKey(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    input.keys.add(e.code);
    if (e.code === 'Space' || e.code === 'KeyX') input.actions |= ACTION_PASS;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyZ') input.actions |= ACTION_SHOOT;
    if (e.code === 'Escape') input.actions |= ACTION_PAUSE;
    if (e.code === 'Enter' || e.code === 'Space') input.actions |= ACTION_CONFIRM;
    if (e.code === 'KeyR') input.actions |= ACTION_RESTART;
  });
  window.addEventListener('keyup', (e) => {
    input.keys.delete(e.code);
  });
  window.addEventListener('blur', () => {
    input.keys.clear();
    input.pointerDown = false;
  });

  function trackPointer(e) {
    const rect = canvas.getBoundingClientRect();
    input.pointerX = ((e.clientX - rect.left) / rect.width) * canvas.width;
    input.pointerY = ((e.clientY - rect.top) / rect.height) * canvas.height;
  }
  canvas.addEventListener('pointermove', trackPointer);
  canvas.addEventListener('pointerdown', (e) => {
    trackPointer(e);
    input.pointerDown = true;
    input.pointerClicked = true;
    input.clickX = input.pointerX;
    input.clickY = input.pointerY;
  });
  window.addEventListener('pointerup', () => {
    input.pointerDown = false;
  });
  return input;
}

// The movement direction right now, from keys or from holding the mouse.
// Mouse steering only applies while the pointer is held down.
export function readDirection(input, controlled) {
  let dx = 0;
  let dy = 0;
  for (const code of input.keys) {
    const dir = MOVE_KEYS[code];
    if (dir) {
      dx += dir[0];
      dy += dir[1];
    }
  }
  if (dx === 0 && dy === 0 && input.pointerDown && controlled) {
    const mx = input.pointerX - controlled.x;
    const my = input.pointerY - controlled.y;
    const d = Math.hypot(mx, my);
    if (d > 14) {
      dx = mx / d;
      dy = my / d;
    }
  }
  const len = Math.hypot(dx, dy);
  if (len > 1) {
    dx /= len;
    dy /= len;
  }
  return { dx, dy };
}

// Take and clear the queued one-shot actions.
export function takeActions(input) {
  const actions = input.actions;
  input.actions = 0;
  return actions;
}

// Take and clear a click (one per press, so a click never double-fires).
export function takeClick(input) {
  if (!input.pointerClicked) return null;
  input.pointerClicked = false;
  return { x: input.clickX, y: input.clickY };
}
