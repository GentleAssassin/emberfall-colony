// Keyboard and pointer input. One-shot presses (pause, build menu, restart) are
// queued as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. Pointer positions arrive in logical field
// coordinates, already scaled from the canvas.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_BUILD = 4;
export const ACTION_RESTART = 8;
export const ACTION_ESCAPE = 16;

export function createInput(canvas, view) {
  let actions = 0;
  const mouse = { x: 0, y: 0, inside: false };
  const clicks = [];
  const keys = new Set();

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    return {
      x: (px - view.x) / view.scale,
      y: (py - view.y) / view.scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyB') actions |= ACTION_BUILD;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'Escape') actions |= ACTION_ESCAPE;
    else if (event.code === 'Digit1') actions |= 32;
    else if (event.code === 'Digit2') actions |= 64;
    else if (event.code === 'Digit3') actions |= 128;
    else if (event.code === 'Digit4') actions |= 256;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    keys.clear();
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toLogical(event);
    mouse.x = p.x;
    mouse.y = p.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toLogical(event);
    clicks.push(p);
  });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Clicks since the last call, in logical coordinates. */
    takeClicks() {
      return clicks.splice(0, clicks.length);
    },
    /** Whether a movement key is held right now. */
    key(code) {
      return keys.has(code);
    },
  };
}
