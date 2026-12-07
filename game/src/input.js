// Keyboard + mouse state. One clear job: turn raw events into the game's
// movement vector and one-shot actions (pass, shoot, pause, restart, mute).
export const ACTION_PASS = 1;
export const ACTION_SHOOT = 2;
export const ACTION_PAUSE = 4;
export const ACTION_RESTART = 8;
export const ACTION_MUTE = 16;
export const ACTION_CONFIRM = 32;

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  let actions = 0;
  let shootHeld = false;
  let shootHeldTime = 0;

  function toGameCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function keyOf(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyOf(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'j') actions |= ACTION_PASS;
    if (k === 'k') { actions |= ACTION_SHOOT; shootHeld = true; shootHeldTime = performance.now(); }
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 'r') actions |= ACTION_RESTART;
    if (k === 'm') actions |= ACTION_MUTE;
    if (k === 'enter') actions |= ACTION_CONFIRM;
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(keyOf(e));
    if (keyOf(e) === 'k') shootHeld = false;
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('mousemove', (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x;
    mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGameCoords(e);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.clicked = true;
    mouse.clickX = p.x;
    mouse.clickY = p.y;
  });

  return {
    // Normalised movement vector from WASD / arrow keys.
    direction() {
      let dx = 0;
      let dy = 0;
      if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
      if (keys.has('d') || keys.has('arrowright')) dx += 1;
      if (keys.has('w') || keys.has('arrowup')) dy -= 1;
      if (keys.has('s') || keys.has('arrowdown')) dy += 1;
      const len = Math.hypot(dx, dy);
      if (len === 0) return { x: 0, y: 0 };
      return { x: dx / len, y: dy / len };
    },
    sprinting() { return keys.has('shift'); },
    shootPower() {
      // Hold K for a power shot: 0 (tap) to 1 (held ~0.6s).
      if (!shootHeld) return 0;
      return Math.min(1, (performance.now() - shootHeldTime) / 600);
    },
    mouse() { return mouse; },
    // One-shot actions since the last call; mouse click becomes pass or shoot.
    takeActions() {
      const out = actions;
      actions = 0;
      if (mouse.clicked) {
        mouse.clicked = false;
        out |= ACTION_SHOOT; // click on/near goal shoots; match.js decides pass vs shoot
      }
      return out;
    },
    peekActions() { return actions; },
  };
}
