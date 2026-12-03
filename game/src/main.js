// Boot and the one loop: input is read every frame, the simulation advances in fixed
// 1/60 s steps scaled by the speed control, and the renderer paints what is there.
// Screens: title, play, paused, win, lose.
//
// ?seed=N fixes the valley. ?test=1 runs the built-in self tests and reports them in
// window.__testResults. ?shot=start|build|play|night (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, MAP, TILE, BUILD_ORDER, BUILDINGS, JOBS } from './config.js';
import { createState, stepSim, queueBuilding, canAfford, toast } from './world.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE, ACTION_BUILD, ACTION_RESTART, ACTION_ESCAPE,
  createInput,
} from './input.js';
import { createAudio } from './audio.js';
import {
  createRenderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_WIN, SCREEN_LOSE,
  BUILD_MENU, ROSTER,
} from './render.js';
import { stageShot } from './shots.js';
import { runTests } from './tests.js';

const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const testMode = params.get('test') === '1';
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const { state, screen } = stageShot(name, seed);
  const renderer = createRenderer(canvas);
  const ui = { hover: null, selected: state.selected || null };
  let painted = 0;
  function paint() {
    renderer.draw(state, screen, ui, 4);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runTestMode() {
  const result = runTests();
  window.__testResults = result;
  const pre = document.createElement('pre');
  pre.textContent = `${result.passed}/${result.passed + result.failed} passed\n${result.lines.join('\n')}`;
  pre.style.cssText = 'position:fixed;inset:0;background:#111;color:#eee;font:14px monospace;padding:20px;margin:0;white-space:pre-wrap';
  document.body.appendChild(pre);
  window.__shotReady = true;
}

function runGame() {
  let state = createState(seed);
  const renderer = createRenderer(canvas);
  const input = createInput(canvas, renderer.view);
  const audio = createAudio();
  const ui = { hover: null, selected: null };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let mHeld = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    state = createState(seed);
    state.phase = 'play';
    screen = SCREEN_PLAY;
    ui.selected = null;
    audio.unlock();
    audio.dawn();
    announce('Playing. Gather wood, stone and food, then build.');
  }

  function endGame() {
    screen = state.phase === 'win' ? SCREEN_WIN : SCREEN_LOSE;
    if (state.day > best) {
      best = state.day;
      saveBest(best);
    }
    announce(state.phase === 'win' ? 'The colony thrives!' : 'Emberfall has fallen.');
  }

  function tileAt(p) {
    const tx = Math.floor((p.x - MAP.x) / TILE);
    const ty = Math.floor((p.y - MAP.y) / TILE);
    if (tx < 0 || tx >= MAP.cols || ty < 0 || ty >= MAP.rows) return null;
    return { x: tx, y: ty };
  }

  function colonistAt(p) {
    let found = null;
    let bestDist = 24;
    for (const c of state.colonists) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        found = c;
      }
    }
    return found;
  }

  function handleClick(p) {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_WIN || screen === SCREEN_LOSE) {
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    // Speed buttons in the top bar.
    if (p.y >= 18 && p.y <= 46 && p.x >= 1060 && p.x < 1060 + 4 * 50) {
      const i = Math.floor((p.x - 1060) / 50);
      if (i === 0) state.paused = !state.paused;
      else {
        state.paused = false;
        state.speed = i;
      }
      return;
    }
    // Build menu rows.
    if (state.buildMenuOpen && p.x >= BUILD_MENU.x + 10 && p.x <= BUILD_MENU.x + BUILD_MENU.w - 10) {
      for (let i = 0; i < BUILD_ORDER.length; i += 1) {
        const y = BUILD_MENU.y + 68 + i * 64;
        if (p.y >= y && p.y <= y + 56) {
          state.buildChoice = state.buildChoice === BUILD_ORDER[i] ? null : BUILD_ORDER[i];
          return;
        }
      }
    }
    // Roster rows and job buttons.
    if (p.x >= ROSTER.x + 8 && p.x <= ROSTER.x + ROSTER.w - 8) {
      for (let i = 0; i < Math.min(6, state.colonists.length); i += 1) {
        const y = ROSTER.y + 62 + i * 30;
        if (p.y >= y && p.y <= y + 26) {
          ui.selected = state.colonists[i];
          return;
        }
      }
      if (ui.selected) {
        const jobs = ['Woodcutter', 'Miner', 'Forager'];
        for (let j = 0; j < jobs.length; j += 1) {
          const jx = ROSTER.x + 14 + j * 94;
          if (p.x >= jx && p.x <= jx + 88 && p.y >= ROSTER.y + 268 && p.y <= ROSTER.y + 294) {
            ui.selected.job = jobs[j];
            ui.selected.mode = 'idle';
            ui.selected.target = null;
            return;
          }
        }
      }
    }
    // The map itself.
    const tile = tileAt(p);
    if (!tile) return;
    if (state.buildChoice) {
      const type = state.buildChoice;
      if (!canAfford(state, type)) {
        toast(state, `Not enough resources for a ${BUILDINGS[type].name}.`);
        audio.error();
        return;
      }
      if (queueBuilding(state, type, tile.x, tile.y)) {
        audio.build();
        toast(state, `${BUILDINGS[type].name} queued — a builder will raise it.`);
      } else {
        toast(state, 'That tile cannot hold a building.');
        audio.error();
      }
      return;
    }
    const c = colonistAt(p);
    ui.selected = c;
    if (!c) {
      const t = state.tiles[tile.y][tile.x];
      if (t.building) toast(state, `${BUILDINGS[t.building].name} stands here.`);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE || screen === SCREEN_WIN || screen === SCREEN_LOSE) startGame();
      else if (screen === SCREEN_PLAY) state.paused = !state.paused;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
      screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
      announce(screen === SCREEN_PAUSED ? 'Paused.' : 'Playing.');
    }
    if (actions & ACTION_BUILD && screen === SCREEN_PLAY) {
      state.buildMenuOpen = !state.buildMenuOpen;
      if (!state.buildMenuOpen) state.buildChoice = null;
    }
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) startGame();
    if (actions & ACTION_ESCAPE) {
      ui.selected = null;
      state.buildChoice = null;
    }
    for (let i = 0; i < BUILD_ORDER.length; i += 1) {
      if (actions & (32 << i)) {
        state.buildMenuOpen = true;
        state.buildChoice = state.buildChoice === BUILD_ORDER[i] ? null : BUILD_ORDER[i];
      }
    }
    if (input.key('KeyM') && !mHeld) {
      audio.toggleMute();
      toast(state, audio.muted ? 'Sound muted.' : 'Sound on.');
    }
    mHeld = input.key('KeyM');
    for (const click of input.takeClicks()) handleClick(click);
    // Hover tile for the placement ghost.
    const m = input.mouse;
    ui.hover = m.inside && state.buildChoice ? tileAt(m) : null;
  }

  function step() {
    if (screen !== SCREEN_PLAY || state.paused) return;
    const before = state.resources.wood + state.resources.stone + state.resources.food;
    stepSim(state, STEP * state.speed);
    const after = state.resources.wood + state.resources.stone + state.resources.food;
    if (after > before + 0.5) audio.gather();
    if (state.phase === 'win' || state.phase === 'lose') endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    const time = now / 1000;
    if (screen === SCREEN_TITLE) {
      // The camp lives quietly behind the title.
      state.phase = 'play';
      stepSim(state, STEP);
      state.phase = 'title';
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, ui, time);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A read-only handle for live playtests: the state and screen, nothing else.
  window.__emberfall = {
    get state() {
      return state;
    },
    get screen() {
      return screen;
    },
  };

  announce('Emberfall Colony. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (testMode) runTestMode();
else if (shot) runShot(shot);
else runGame();
