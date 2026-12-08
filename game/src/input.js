// Keyboard and mouse input. Movement is a unit vector; shoot, pass and sprint are
// actions the world reads once per step, so a held key never fires twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SHOOT = 4;
export const ACTION_PASS = 8;

const MOVE_KEYS = {
  ArrowUp: [0, -1],
  KeyW: [0, -1],
  ArrowDown: [0, 1],
  KeyS: [0, 1],
  ArrowLeft: [-1, 0],
  KeyA: [-1, 0],
  ArrowRight: [1, 0],
  KeyD: [1, 0],
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;
  let sprintHeld = false;
  let mouse = { x: 0, y: 0, clicked: false };

  function keyName(event) {
    return event.code;
  }

  function onKeyDown(event) {
    const code = keyName(event);
    if (code === 'Space' || code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    held.add(code);
    if (code === 'Enter' || code === 'Space') queued |= ACTION_CONFIRM;
    if (code === 'KeyP' || code === 'Escape') queued |= ACTION_PAUSE;
    if (code === 'Space') queued |= ACTION_SHOOT;
    if (code === 'KeyX' || code === 'KeyJ') queued |= ACTION_PASS;
    if (code === 'ShiftLeft' || code === 'ShiftRight') sprintHeld = true;
  }

  function onKeyUp(event) {
    const code = keyName(event);
    held.delete(code);
    if (code === 'ShiftLeft' || code === 'ShiftRight') sprintHeld = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    mouse.y = ((event.clientY - rect.top) / rect.height) * canvas.height;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
    queued |= ACTION_CONFIRM | ACTION_SHOOT;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    direction() {
      let x = 0;
      let y = 0;
      for (const code of held) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    sprint() {
      return sprintHeld;
    },
    takeActions() {
      const actions = queued;
      queued = 0;
      return actions;
    },
    takeMouseClick() {
      const clicked = mouse.clicked;
      mouse.clicked = false;
      return clicked ? { x: mouse.x, y: mouse.y } : null;
    },
  };
}
