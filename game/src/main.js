// Embervale II — entry point. Runs the live game in a browser, or stages one
// deterministic screenshot scene when the page opens with ?shot=<name>&seed=N:
// the scene is played forward by the real rules, rendered once, and the page
// signals window.__shotReady so a screenshot tool can capture the frame.
// The menus (craft with C, build with B) and the level-up choice are owned
// here: number keys are intercepted before the simulation sees them, so 1–8
// craft, 1–7 build, and 1–3 pick a boon, while 1–6 pick food in open play.

import { BEST_KEY, STEP, VIEW, WORLD } from './config.js';
import { clamp } from './random.js';
import { createAudio } from './audio.js';
import { createInputShim } from './input.js';
import { render } from './render.js';
import { drawHud, drawScreen } from './hud.js';
import { stageShot } from './shots.js';
import { createWorld } from './state.js';
import { stepWorld, buildFromMenu } from './sim.js';
import { craftRecipe } from './crafting.js';
import { applyBoon } from './player.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || '7') || 7;
const shot = params.get('shot');

const audio = createAudio();
const input = createInputShim(canvas);
const world = createWorld(seed);
let screen = 'title';
let best = null;
try {
  best = window.localStorage.getItem(BEST_KEY);
} catch {
  best = null;
}

// Menu state lives in main: the HUD draws it, the sim never sees its keys.
const ui = { craftOpen: false, buildOpen: false, craftSel: 0, buildSel: 0 };

function cameraFor() {
  const p = world.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.width - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.height - VIEW.height),
  };
}

function saveBest() {
  const text = `Survived to Day ${world.day} · gathered ${world.stats.gathered} · slew ${world.stats.slain}`;
  try {
    window.localStorage.setItem(BEST_KEY, text);
  } catch {
    // Private mode: the game plays on without a saved best.
  }
  best = text;
}

/** Intercept number keys for the level-up choice and the open menus. */
function interceptMenus() {
  const digits = ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6', 'slot7', 'slot8'];
  if (world.levelUp) {
    for (let i = 0; i < 3; i += 1) {
      if (input.pressed.has(digits[i])) {
        const boon = world.levelUp.choices[i];
        if (boon) {
          applyBoon(world, boon);
          world.levelUp = null;
          audio.levelup();
        }
        input.pressed.delete(digits[i]);
      }
    }
    for (const d of digits) input.pressed.delete(d);
    return;
  }
  if (ui.craftOpen) {
    for (let i = 0; i < 8; i += 1) {
      if (input.pressed.has(digits[i])) {
        const recipes = ['torch', 'stoneaxe', 'ironaxe', 'bow', 'arrows', 'stew', 'poultice', 'charm'];
        ui.craftSel = i;
        craftRecipe(world, audio, recipes[i]);
        input.pressed.delete(digits[i]);
      }
    }
    for (const d of digits) input.pressed.delete(d);
    return;
  }
  if (ui.buildOpen) {
    for (let i = 0; i < 7; i += 1) {
      if (input.pressed.has(digits[i])) {
        ui.buildSel = i;
        buildFromMenu(world, audio, i);
        input.pressed.delete(digits[i]);
      }
    }
    for (const d of digits) input.pressed.delete(d);
  }
}

function toggleMenus() {
  if (input.pressed.has('craft')) {
    ui.craftOpen = !ui.craftOpen;
    ui.buildOpen = false;
    input.pressed.delete('craft');
  }
  if (input.pressed.has('build')) {
    ui.buildOpen = !ui.buildOpen;
    ui.craftOpen = false;
    input.pressed.delete('build');
  }
  if (input.pressed.has('close')) {
    ui.craftOpen = false;
    ui.buildOpen = false;
    input.pressed.delete('close');
  }
}

if (shot) {
  // Screenshot mode: stage the scene with the real rules, render once.
  try {
    audio.setMuted(true);
    const staged = stageShot(shot, world, audio, cameraFor());
    screen = staged.screen;
    render(ctx, world, cameraFor(), screen, best);
    if (screen === 'play') drawHud(ctx, world, ui);
    else drawScreen(ctx, world, screen, best, ui);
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
      render(ctx, world, cameraFor(), 'title', best);
      drawScreen(ctx, world, 'title', best, ui);
      input.pressed.clear();
      input.clicked = false;
      return;
    }

    if (input.paused && screen === 'play') screen = 'pause';
    else if (!input.paused && screen === 'pause') screen = 'play';

    if (screen === 'play' && !input.paused) {
      toggleMenus();
      interceptMenus();
      // A level-up choice pauses the world until the player picks.
      if (!world.levelUp) {
        acc += dt;
        while (acc >= STEP) {
          acc -= STEP;
          stepWorld(world, STEP, input, audio, cameraFor());
          input.pressed.clear();
          input.clicked = false;
          input.rightClicked = false;
          if (world.over) { screen = 'over'; break; }
          if (world.won) { screen = 'win'; break; }
        }
      } else {
        input.pressed.clear();
        input.clicked = false;
        input.rightClicked = false;
      }
      if ((world.over || world.won) && !endCounted) {
        endCounted = true;
        saveBest();
      }
    }
    if (screen === 'over' || screen === 'win') {
      if (input.pressed.has('start') || input.pressed.has('restart')) {
        window.location.reload();
        return;
      }
      input.pressed.clear();
      input.clicked = false;
      input.rightClicked = false;
    }
    if (screen === 'play' || screen === 'pause') {
      input.pressed.clear();
      input.clicked = false;
      input.rightClicked = false;
    }
    render(ctx, world, cameraFor(), screen, best);
    if (screen === 'play' || screen === 'pause') drawHud(ctx, world, ui);
    else drawScreen(ctx, world, screen, best, ui);
    audio.music(dt, world.phase === 'night');
  }
  requestAnimationFrame(frame);
}
