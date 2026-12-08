// Senja Cup boot: the canvas, the loop, the screens, and the deterministic
// ?shot= scenes the screenshots are taken from.
import { VIEW_H, VIEW_W } from './config.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { PHASE_END, PHASE_PLAY, PHASE_TITLE, createMatch, startMatch, stepMatch } from './world.js';
import { drawWorld, makeCrowd } from './render.js';
import { stageShot } from './shots.js';
import { mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '20261208');
const shotName = params.get('shot');

const sounds = new SoundBank();
const input = new Input(canvas, () => sounds.ensure());

let world = createMatch(seed);
world.sounds = sounds;
world.crowdSeats = makeCrowd(mulberry32(seed ^ 0x9e3779b9), 520);

if (shotName) {
  // A screenshot scene: stage it, then hold the frame still.
  const staged = stageShot(shotName, world);
  world = staged.world;
  world.sounds = sounds;
  world.crowdSeats = world.crowdSeats || makeCrowd(mulberry32(seed ^ 0x9e3779b9), 520);
  drawWorld(ctx, world);
  document.getElementById('status').textContent = `Senja Cup screenshot scene: ${shotName}.`;
} else {
  // The real game: a fixed-step loop, Enter to kick off or play again.
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (input.hit('Enter') || (input.mouse.clicked && (world.phase === PHASE_TITLE || world.phase === PHASE_END))) {
      sounds.click();
      startMatch(world);
    }
    if (input.hit('KeyM')) {
      const muted = sounds.toggleMute();
      document.getElementById('status').textContent = muted ? 'Sound muted.' : 'Sound on.';
    }
    acc += dt;
    while (acc >= STEP) {
      stepMatch(world, STEP, input, false);
      acc -= STEP;
    }
    drawWorld(ctx, world);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  document.getElementById('status').textContent = 'Senja Cup loaded. Press Enter to kick off.';
  requestAnimationFrame(frame);
}
