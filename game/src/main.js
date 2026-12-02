// SOLAR SCRAP — entry point. Fixed-step loop, shot-preset mode for screenshots,
// and a tiny play-test hook (window.__solarScrap) the screenshot script uses.
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { World } from './world.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const audio = new AudioEngine();
const world = new World(audio);

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
let shotFrozen = false;

if (shotName) {
  // Deterministic screenshot mode: stage the preset, render one frozen frame.
  const applied = applyShot(world, shotName);
  if (applied) {
    shotFrozen = true;
    render(ctx, world, input);
  }
}

// Expose state for the automated play-test (no network, no cheating: read-only).
window.__solarScrap = { world, input, audio };

if (!shotFrozen) {
  let last = performance.now();
  let acc = 0;
  const STEP = 1 / 60;
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 5) {
      world.update(input, STEP);
      input.endFrame();
      acc -= STEP;
      guard++;
    }
    if (guard === 5) acc = 0;
    render(ctx, world, input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
