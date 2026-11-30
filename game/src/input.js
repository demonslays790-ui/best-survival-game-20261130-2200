// Keyboard + mouse state for Embervale. WASD/arrows move, mouse aims and clicks
// attack, E eats the selected food, B builds a campfire, V builds a spike wall,
// T crafts/lights a torch, 1-3 pick food, P pauses, M mutes, Enter starts.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    clicked: false, // consumed by the game loop each step
    pressed: new Set(), // edge-triggered keys, consumed each step
    paused: false,
    muted: false,
  };

  const KEYMAP = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    Space: 'attack',
    KeyE: 'eat',
    KeyB: 'campfire',
    KeyV: 'wall',
    KeyT: 'torch',
    Digit1: 'food1', Digit2: 'food2', Digit3: 'food3',
    Enter: 'start',
    KeyR: 'restart',
    KeyP: 'pause',
    KeyM: 'mute',
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
    if (!e.repeat) input.pressed.add(action);
    input.keys.add(action);
    if (action === 'pause') input.paused = !input.paused;
    if (action === 'mute') input.muted = !input.muted;
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 720;
    input.mouseDown = true;
    input.clicked = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}

/** Virtual input for scripted play (screenshots): the staging driver writes here. */
export function createVirtualInput() {
  return {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    clicked: false,
    pressed: new Set(),
    paused: false,
    muted: true,
  };
}
