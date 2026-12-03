// The screenshot scenes behind ?shot=start|build|play|night. Each one plays the real
// rules forward from a fresh colony for a fixed stretch, steered by a small script
// (queue buildings, assign jobs, open the build menu), so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { createState, stepSim, queueBuilding, populationCap } from './world.js';
import { SCREEN_TITLE, SCREEN_PLAY } from './render.js';

const STEP = 1 / 60;
const DAY = 60;

/** Advance the simulation by `seconds` of game time at speed 1. */
function advance(state, seconds) {
  state.phase = 'play';
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepSim(state, STEP);
}

/** Hand the colony a head start so the scenes show a settlement, not a bare camp. */
function seedColony(state) {
  state.resources.wood += 40;
  state.resources.stone += 30;
  state.resources.food += 20;
  const spots = [
    ['house', 13, 4],
    ['house', 9, 7],
    ['farm', 14, 6],
    ['workshop', 9, 3],
  ];
  for (const [type, x, y] of spots) queueBuilding(state, type, x, y);
  state.colonists[3].job = 'Builder';
  state.colonists[4].job = 'Farmer';
  state.colonists[0].job = 'Woodcutter';
  state.colonists[1].job = 'Miner';
  state.colonists[2].job = 'Forager';
}

/**
 * Set `state` to the named scene and return the screen to draw over it.
 * Scenes: start (title over the camp), build (the cover: menu open, day 3),
 * play (a busy afternoon), night (campfire light, day 4).
 */
export function stageShot(name, seed) {
  const state = createState(seed);
  if (name === 'start') {
    advance(state, 25);
    state.phase = 'title';
    return { state, screen: SCREEN_TITLE };
  }
  seedColony(state);
  if (name === 'night') {
    advance(state, 4 * DAY + 55);
    state.timeOfDay = 0.92;
    state.buildMenuOpen = false;
    return { state, screen: SCREEN_PLAY };
  }
  if (name === 'build') {
    advance(state, 2 * DAY + 20);
    state.timeOfDay = 0.3;
    state.buildMenuOpen = true;
    state.buildChoice = 'workshop';
    state.selected = state.colonists[0];
    return { state, screen: SCREEN_PLAY };
  }
  advance(state, 1 * DAY + 30);
  state.timeOfDay = 0.25;
  state.buildMenuOpen = false;
  return { state, screen: SCREEN_PLAY };
}

export { populationCap };
