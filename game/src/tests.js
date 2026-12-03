// Built-in self tests, run with ?test=1. Each test drives the real simulation and
// checks one rule: gathering, building, eating, growth, starvation, winning and
// losing. They run in the browser and report into window.__testResults.

import { createState, stepSim, queueBuilding, placeBuilding, populationCap } from './world.js';
import { WIN_POPULATION } from './config.js';

const STEP = 1 / 60;
const DAY = 60;

function advance(state, seconds) {
  state.phase = 'play';
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepSim(state, STEP);
}

const TESTS = [
  ['map is deterministic for one seed', () => {
    const a = createState(7);
    const b = createState(7);
    for (let y = 0; y < 12; y += 1) {
      for (let x = 0; x < 24; x += 1) {
        if (a.tiles[y][x].terrain !== b.tiles[y][x].terrain) return 'terrain differs';
      }
    }
    return null;
  }],
  ['a woodcutter gathers wood into the stockpile', () => {
    const s = createState(3);
    const before = s.resources.wood;
    advance(s, DAY * 2);
    return s.resources.wood > before ? null : `wood stayed ${before}`;
  }],
  ['a queued house costs wood and finishes', () => {
    const s = createState(3);
    s.resources.wood = 50;
    s.colonists[3].job = 'Builder';
    if (!queueBuilding(s, 'house', 13, 4)) return 'queue refused';
    if (s.resources.wood !== 40) return `cost wrong: ${s.resources.wood}`;
    advance(s, 30);
    const tile = s.tiles[4][13];
    return tile.building === 'house' && tile.buildProgress === 1 ? null : 'house never finished';
  }],
  ['a house raises the population cap', () => {
    const s = createState(3);
    const before = populationCap(s);
    s.resources.wood = 50;
    placeBuilding(s, 'house', 13, 4);
    return populationCap(s) === before + 2 ? null : `cap ${before} -> ${populationCap(s)}`;
  }],
  ['dawn eats food and advances the day', () => {
    const s = createState(3);
    for (const c of s.colonists) c.job = 'Idle';
    s.resources.food = 3;
    const hungerBefore = s.colonists[1].hunger;
    advance(s, DAY + 1);
    return s.day === 2 && s.resources.food === 1 && s.colonists[1].hunger > hungerBefore
      ? null : `day ${s.day}, food ${s.resources.food}`;
  }],
  ['a farmer on a farm grows food', () => {
    const s = createState(3);
    s.resources.wood = 50;
    s.resources.stone = 50;
    placeBuilding(s, 'farm', 13, 4);
    s.colonists[4].job = 'Farmer';
    s.resources.food = 0;
    advance(s, DAY);
    return s.resources.food > 0 ? null : 'no food grown';
  }],
  ['a fed colony with room grows a newcomer', () => {
    const s = createState(3);
    s.resources.wood = 50;
    placeBuilding(s, 'house', 13, 4);
    s.resources.food = 100;
    const before = s.colonists.length;
    advance(s, DAY + 1);
    return s.colonists.length > before ? null : 'nobody arrived';
  }],
  ['a starving colonist leaves the colony', () => {
    const s = createState(3);
    s.resources.food = 0;
    for (const c of s.colonists) {
      c.job = 'Idle';
      c.hunger = 95;
    }
    advance(s, DAY * 2);
    return s.colonists.length < 5 ? null : 'nobody left';
  }],
  ['reaching the population goal wins', () => {
    const s = createState(3);
    while (s.colonists.length < WIN_POPULATION) {
      s.colonists.push({ ...s.colonists[0], id: s.colonists.length, name: `Test${s.colonists.length}` });
    }
    advance(s, 1);
    return s.phase === 'win' ? null : `phase ${s.phase}`;
  }],
  ['losing every colonist loses the game', () => {
    const s = createState(3);
    s.colonists = [];
    advance(s, 1);
    return s.phase === 'lose' ? null : `phase ${s.phase}`;
  }],
];

/** Run every test and return { passed, failed, lines }. */
export function runTests() {
  const lines = [];
  let passed = 0;
  for (const [name, fn] of TESTS) {
    let problem = null;
    try {
      problem = fn();
    } catch (err) {
      problem = `threw ${err.message}`;
    }
    if (problem === null) {
      passed += 1;
      lines.push(`PASS ${name}`);
    } else {
      lines.push(`FAIL ${name}: ${problem}`);
    }
  }
  return { passed, failed: TESTS.length - passed, lines };
}
