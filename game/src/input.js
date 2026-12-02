// Keyboard and mouse, in one place: the game asks this module what the
// player is doing, never the DOM directly.

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    up: false, down: false, left: false, right: false,
    handbrake: false,
    mouseX: 0, mouseY: 0,
    clicked: false,        // set on a click, cleared by the game each frame
    clickX: 0, clickY: 0,
    pressed: new Set(),    // keys pressed since the last frame
  };

  const down = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.key)) input.pressed.add(e.key);
    keys.add(e.key);
    sync();
  };
  const up = (e) => { keys.delete(e.key); sync(); };
  const sync = () => {
    input.up = keys.has('ArrowUp') || keys.has('w') || keys.has('W');
    input.down = keys.has('ArrowDown') || keys.has('s') || keys.has('S');
    input.left = keys.has('ArrowLeft') || keys.has('a') || keys.has('A');
    input.right = keys.has('ArrowRight') || keys.has('d') || keys.has('D');
    input.handbrake = keys.has(' ') || keys.has('Shift');
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.clickX = (e.clientX - r.left) * (canvas.width / r.width);
    input.clickY = (e.clientY - r.top) * (canvas.height / r.height);
    input.clicked = true;
  });

  input.endFrame = () => {
    input.pressed.clear();
    input.clicked = false;
  };
  input.wasPressed = (key) => input.pressed.has(key);
  input.steerValue = () => (input.left ? -1 : 0) + (input.right ? 1 : 0);
  return input;
}
