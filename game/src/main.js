// Embervale — entry point. Runs the live game in a browser, or stages one
// deterministic screenshot scene when the page opens with ?shot=<name>&seed=N:
// the scene is played forward by the real rules, rendered once, and the page
// signals window.__shotReady so a screenshot tool can capture the frame.

import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, stepWorld } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '1') || 1;
const shot = params.get('shot');

const audio = createAudio();
const input = createInput(canvas);
const world = createWorld(seed);
let screen = 'title';
let best = null;
try {
  best = window.localStorage.getItem(BEST_KEY);
} catch {
  best = null;
}

function cameraFor() {
  const p = world.player;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, p.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, p.y - VIEW.height / 2)),
  };
}

function saveBest() {
  const text = `Survived to Day ${world.day} · gathered ${world.stats.gathered} · wolves slain ${world.stats.wolvesSlain}`;
  try {
    window.localStorage.setItem(BEST_KEY, text);
  } catch {
    // Private mode: the game plays on without a saved best.
  }
  best = text;
}

if (shot) {
  // Screenshot mode: stage the scene with the real rules, render once.
  try {
    audio.setMuted(true);
    const staged = stageShot(shot, world, audio, cameraFor());
    screen = staged.screen;
    render(ctx, world, cameraFor(), screen, best);
    window.__shotReady = true;
  } catch (err) {
    window.__shotError = String(err?.message || err);
    console.error(err);
  }
} else {
  let last = performance.now();
  let acc = 0;
  let endCounted = false;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    audio.setMuted(input.muted);

    if (screen === 'title') {
      if (input.pressed.has('start') || input.clicked) {
        audio.unlock();
        screen = 'play';
        input.clicked = false;
      }
      // The title hangs over the fresh morning world, unplayed.
      render(ctx, world, cameraFor(), 'title', best);
      input.pressed.clear();
      input.clicked = false;
      return;
    }

    if (input.paused && screen === 'play') screen = 'pause';
    else if (!input.paused && screen === 'pause') screen = 'play';

    if (screen === 'play' && !input.paused) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        stepWorld(world, STEP, input, audio, cameraFor());
        input.pressed.clear();
        input.clicked = false;
        if (world.over) { screen = 'over'; break; }
        if (world.won) { screen = 'win'; break; }
      }
      if ((world.over || world.won) && !endCounted) {
        endCounted = true;
        saveBest();
      }
    }
    if (screen === 'over' || screen === 'win') {
      if (input.pressed.has('start') || input.pressed.has('restart')) {
        // Restart fresh: reload for a new seeded world.
        window.location.reload();
        return;
      }
      input.pressed.clear();
      input.clicked = false;
    }
    if (screen === 'play' || screen === 'pause') {
      input.pressed.clear();
      input.clicked = false;
    }
    render(ctx, world, cameraFor(), screen, best);
  }
  requestAnimationFrame(frame);
}
