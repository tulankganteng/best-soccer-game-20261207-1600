// Keyboard and mouse state, read once per frame. Keys are tracked by code so
// WASD and the arrow keys both steer, and a click passes toward the mouse.
export class Input {
  constructor(canvas, onFirstGesture) {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
    this.gesture = false;
    this.onFirstGesture = onFirstGesture;
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
      this.noteGesture();
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.mouse.x = x;
      this.mouse.y = y;
      this.mouse.clicked = true;
      this.mouse.clickX = x;
      this.mouse.clickY = y;
      this.noteGesture();
    });
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      this.mouse.y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    });
    window.addEventListener('blur', () => this.down.clear());
  }

  noteGesture() {
    if (!this.gesture) {
      this.gesture = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  held(code) {
    return this.down.has(code);
  }

  hit(code) {
    return this.pressed.has(code);
  }

  // Steering: -1/0/1 on each axis from WASD or the arrow keys.
  steer() {
    let x = 0;
    let y = 0;
    if (this.held('KeyA') || this.held('ArrowLeft')) x -= 1;
    if (this.held('KeyD') || this.held('ArrowRight')) x += 1;
    if (this.held('KeyW') || this.held('ArrowUp')) y -= 1;
    if (this.held('KeyS') || this.held('ArrowDown')) y += 1;
    return { x, y };
  }

  // Called at the end of each frame so a press fires exactly once.
  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
