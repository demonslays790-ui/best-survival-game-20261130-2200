// Embervale II — keyboard and mouse input. The live game reads the real keys;
// the screenshot pilot drives the same shape with a virtual input, so a staged
// scene is played by the same rules as a human's game.

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
  Space: 'attack',
  KeyE: 'eat',
  KeyB: 'build',
  KeyC: 'craft',
  KeyV: 'wall',
  KeyT: 'torch',
  KeyF: 'shoot',
  KeyG: 'sleep',
  KeyM: 'mute',
  KeyP: 'pause',
  Enter: 'start',
  KeyR: 'restart',
  Digit1: 'slot1', Digit2: 'slot2', Digit3: 'slot3',
  Digit4: 'slot4', Digit5: 'slot5', Digit6: 'slot6',
  Escape: 'close',
};

export function createInput() {
  return {
    keys: new Set(),
    pressed: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    rightDown: false,
    clicked: false,
    rightClicked: false,
    paused: false,
    muted: false,
  };
}

export function createVirtualInput() {
  return createInput();
}

export function bindInput(canvas, input) {
  const press = (action) => {
    if (!input.keys.has(action)) input.pressed.add(action);
    input.keys.add(action);
    if (action === 'pause') input.paused = !input.paused;
    if (action === 'mute') input.muted = !input.muted;
  };
  const release = (action) => input.keys.delete(action);

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'attack' || action === 'start') event.preventDefault();
    if (!event.repeat) press(action);
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) release(action);
  });
  window.addEventListener('blur', () => input.keys.clear());

  const trackMouse = (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  };
  canvas.addEventListener('mousemove', trackMouse);
  canvas.addEventListener('mousedown', (event) => {
    trackMouse(event);
    if (event.button === 0) { input.mouseDown = true; input.clicked = true; }
    if (event.button === 2) { input.rightDown = true; input.rightClicked = true; }
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
    if (event.button === 2) input.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function createInputShim(canvas) {
  const input = createInput();
  bindInput(canvas, input);
  return input;
}
