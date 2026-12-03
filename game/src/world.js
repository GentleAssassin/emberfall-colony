// The valley itself: terrain, the settlement's first buildings, the colonists who
// live there, and the clock that turns days into seasons. The simulation's fixed
// step advances colonists, hunger, building work and the day counter.

import {
  MAP, TILE, DAY_SECONDS, SEASON_DAYS, SEASONS, START_POPULATION, WIN_POPULATION,
  COLONIST_NAMES, COLONIST_COLORS, JOBS, JOB_RESOURCE, JOB_TERRAIN, BUILDINGS,
  HARVEST_SECONDS, CARRY_AMOUNT, FARM_YIELD, EAT_PER_COLONIST, HUNGER_PER_DAY,
  STARVE_HUNGER, GROWTH_FOOD,
} from './config.js';
import { makeRng, range, pick } from './random.js';

/** The tile the stockpile sits on: the middle of the clearing. */
export const STOCKPILE = { x: 11, y: 5 };

/** Build a fresh colony state from a seed. */
export function createState(seed) {
  const rng = makeRng(seed);
  const tiles = [];
  for (let y = 0; y < MAP.rows; y += 1) {
    const row = [];
    for (let x = 0; x < MAP.cols; x += 1) {
      row.push({ terrain: 'grass', amount: 0, building: null, buildProgress: 0 });
    }
    tiles.push(row);
  }
  // A river down the east edge, with a bend.
  for (let y = 0; y < MAP.rows; y += 1) {
    const x = 21 + (y > 5 && y < 9 ? 1 : 0);
    tiles[y][x].terrain = 'water';
    if (x + 1 < MAP.cols) tiles[y][x + 1].terrain = 'water';
  }
  // Forest in the north-west, rock in the south-west, berries in the east meadow.
  scatter(rng, tiles, 'forest', 26, (x, y) => x < 9 && y < 6);
  scatter(rng, tiles, 'rock', 14, (x, y) => x < 8 && y >= 7);
  scatter(rng, tiles, 'berry', 12, (x, y) => x >= 14 && x < 20 && y >= 2 && y < 10);
  // Keep the clearing around the stockpile free of nodes.
  for (let y = STOCKPILE.y - 1; y <= STOCKPILE.y + 1; y += 1) {
    for (let x = STOCKPILE.x - 2; x <= STOCKPILE.x + 2; x += 1) {
      if (tiles[y] && tiles[y][x]) tiles[y][x].terrain = 'grass';
    }
  }
  const state = {
    seed,
    day: 1,
    season: 0,
    timeOfDay: 0.08,
    speed: 1,
    paused: false,
    resources: { wood: 14, stone: 6, food: 18 },
    tiles,
    colonists: [],
    buildings: [],
    selected: null,
    buildChoice: null,
    buildMenuOpen: false,
    log: [],
    event: null,
    phase: 'title',
    stats: { gathered: 0, built: 0, days: 0 },
    message: null,
    messageTime: 0,
  };
  // The first house and campfire, already standing when the game opens.
  placeBuilding(state, 'house', STOCKPILE.x - 2, STOCKPILE.y - 1, true);
  placeBuilding(state, 'campfire', STOCKPILE.x + 2, STOCKPILE.y + 1, true);
  const jobs = ['Woodcutter', 'Miner', 'Forager', 'Builder', 'Idle'];
  for (let i = 0; i < START_POPULATION; i += 1) {
    state.colonists.push(makeColonist(state, i, jobs[i]));
  }
  addLog(state, 'Welcome to Emberfall. Gather, build, and keep everyone fed.');
  return state;
}

function scatter(rng, tiles, terrain, count, where) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 20) {
    guard += 1;
    const x = range(rng, 0, MAP.cols - 1);
    const y = range(rng, 0, MAP.rows - 1);
    if (tiles[y][x].terrain === 'grass' && where(x, y)) {
      tiles[y][x].terrain = terrain;
      tiles[y][x].amount = terrain === 'rock' ? 30 : 12;
      placed += 1;
    }
  }
}

/** A colonist standing near the stockpile, ready for orders. */
export function makeColonist(state, index, job) {
  const angle = (index / Math.max(1, state.colonists.length)) * Math.PI * 2;
  const cx = MAP.x + (STOCKPILE.x + 0.5) * TILE + Math.cos(angle) * 70;
  const cy = MAP.y + (STOCKPILE.y + 0.5) * TILE + Math.sin(angle) * 50;
  return {
    id: index,
    name: COLONIST_NAMES[index % COLONIST_NAMES.length],
    color: COLONIST_COLORS[index % COLONIST_COLORS.length],
    x: cx,
    y: cy,
    tx: cx,
    ty: cy,
    job,
    mode: 'idle',
    target: null,
    workTimer: 0,
    carry: 0,
    carryKind: null,
    hunger: 10,
    energy: 100,
    speed: 62,
  };
}

/** Population cap: the campfire shelters 5, each house 2 more. */
export function populationCap(state) {
  let cap = 5;
  for (const b of state.buildings) cap += BUILDINGS[b.type].cap;
  return cap;
}

/** Can the colony afford this building's cost? */
export function canAfford(state, type) {
  const cost = BUILDINGS[type].cost;
  return Object.keys(cost).every((k) => state.resources[k] >= cost[k]);
}

export function payCost(state, type) {
  const cost = BUILDINGS[type].cost;
  for (const k of Object.keys(cost)) state.resources[k] -= cost[k];
}

/** Put a building on a grass tile (instant when `free` is used for the opening layout). */
export function placeBuilding(state, type, tx, ty, free = false) {
  const tile = state.tiles[ty] && state.tiles[ty][tx];
  if (!tile || tile.terrain !== 'grass' || tile.building) return false;
  if (!free) {
    if (!canAfford(state, type)) return false;
    payCost(state, type);
  }
  tile.building = type;
  tile.buildProgress = 1;
  state.buildings.push({ type, x: tx, y: ty });
  state.stats.built += 1;
  return true;
}

/** Queue a building: a builder colonist walks over and raises it. */
export function queueBuilding(state, type, tx, ty) {
  const tile = state.tiles[ty] && state.tiles[ty][tx];
  if (!tile || tile.terrain !== 'grass' || tile.building) return false;
  if (!canAfford(state, type)) return false;
  payCost(state, type);
  tile.building = type;
  tile.buildProgress = 0;
  state.buildings.push({ type, x: tx, y: ty, raising: true });
  return true;
}

export function addLog(state, text) {
  state.log.unshift(text);
  if (state.log.length > 5) state.log.pop();
}

export function toast(state, text) {
  state.message = text;
  state.messageTime = 3;
}

/** The nearest tile of a terrain that still holds a node. */
function nearestNode(state, fromX, fromY, terrain) {
  let best = null;
  let bestDist = Infinity;
  for (let y = 0; y < MAP.rows; y += 1) {
    for (let x = 0; x < MAP.cols; x += 1) {
      const tile = state.tiles[y][x];
      if (tile.terrain !== terrain || tile.amount <= 0 || tile.building) continue;
      const d = Math.abs(x - fromX) + Math.abs(y - fromY);
      if (d < bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

function tileCentre(tx, ty) {
  return { x: MAP.x + (tx + 0.5) * TILE, y: MAP.y + (ty + 0.5) * TILE };
}

function walkTowards(c, tx, ty, dt) {
  const dx = tx - c.x;
  const dy = ty - c.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 3) return true;
  const step = Math.min(dist, c.speed * dt);
  c.x += (dx / dist) * step;
  c.y += (dy / dist) * step;
  return dist - step < 3;
}

/** One fixed simulation step, in seconds of game time. */
export function stepSim(state, dt) {
  if (state.phase !== 'play') return;
  state.timeOfDay += dt / DAY_SECONDS;
  if (state.messageTime > 0) state.messageTime -= dt;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    dawn(state);
  }
  const workshop = state.buildings.some((b) => b.type === 'workshop' && !b.raising);
  const boost = workshop ? 1.25 : 1;
  for (const c of state.colonists) stepColonist(state, c, dt, boost);
  // Farms trickle food while a farmer works them.
  const farmers = state.colonists.filter((c) => c.job === 'Farmer').length;
  const farms = state.buildings.filter((b) => b.type === 'farm' && !b.raising).length;
  if (farmers > 0 && farms > 0) {
    state.resources.food += (FARM_YIELD * Math.min(farmers, farms) * dt) / DAY_SECONDS;
  }
  checkEnd(state);
}

function stepColonist(state, c, dt, boost) {
  const job = c.job;
  const terrain = JOB_TERRAIN[job];
  if (job === 'Builder') {
    const site = state.buildings.find((b) => b.raising);
    if (!site) {
      c.mode = 'idle';
      return;
    }
    const p = tileCentre(site.x, site.y);
    if (!walkTowards(c, p.x, p.y, dt)) {
      c.mode = 'walk';
      return;
    }
    c.mode = 'build';
    const tile = state.tiles[site.y][site.x];
    tile.buildProgress += (dt * boost) / 6;
    if (tile.buildProgress >= 1) {
      tile.buildProgress = 1;
      delete site.raising;
      addLog(state, `${c.name} finished a ${BUILDINGS[site.type].name}.`);
    }
    return;
  }
  if (job === 'Farmer') {
    const farm = state.buildings.find((b) => b.type === 'farm' && !b.raising);
    if (!farm) {
      c.mode = 'idle';
      return;
    }
    const p = tileCentre(farm.x, farm.y);
    if (!walkTowards(c, p.x, p.y, dt)) {
      c.mode = 'walk';
      return;
    }
    c.mode = 'work';
    return;
  }
  if (!terrain || job === 'Idle') {
    c.mode = 'idle';
    c.hunger = Math.min(STARVE_HUNGER, c.hunger + (HUNGER_PER_DAY * dt) / DAY_SECONDS / 4);
    return;
  }
  if (c.mode === 'carry') {
    const p = tileCentre(STOCKPILE.x, STOCKPILE.y);
    if (walkTowards(c, p.x, p.y, dt)) {
      state.resources[c.carryKind] += c.carry;
      state.stats.gathered += c.carry;
      c.carry = 0;
      c.carryKind = null;
      c.mode = 'idle';
    }
    return;
  }
  if (c.mode === 'harvest' && c.target) {
    c.workTimer -= dt * boost;
    if (c.workTimer <= 0) {
      const tile = state.tiles[c.target.y][c.target.x];
      const take = Math.min(CARRY_AMOUNT, tile.amount);
      tile.amount -= take;
      if (tile.amount <= 0) tile.terrain = 'grass';
      c.carry = take;
      c.carryKind = JOB_RESOURCE[job];
      c.mode = 'carry';
    }
    return;
  }
  // Find work.
  const fromTx = Math.floor((c.x - MAP.x) / TILE);
  const fromTy = Math.floor((c.y - MAP.y) / TILE);
  const node = nearestNode(state, fromTx, fromTy, terrain);
  if (!node) {
    c.mode = 'idle';
    return;
  }
  const p = tileCentre(node.x, node.y);
  if (!walkTowards(c, p.x, p.y, dt)) {
    c.mode = 'walk';
    c.target = node;
    return;
  }
  c.mode = 'harvest';
  c.target = node;
  c.workTimer = HARVEST_SECONDS;
}

/** Dawn: eat, grow, age the season, and roll the day's event. */
function dawn(state) {
  state.day += 1;
  state.stats.days += 1;
  if ((state.day - 1) % SEASON_DAYS === 0) {
    state.season = (state.season + 1) % SEASONS.length;
    addLog(state, `${SEASONS[state.season]} arrives in the valley.`);
  }
  const winter = SEASONS[state.season] === 'Winter';
  const need = Math.ceil(EAT_PER_COLONIST * (winter ? 1.5 : 1));
  const hungry = [];
  for (const c of state.colonists) {
    if (state.resources.food >= need) {
      state.resources.food -= need;
      c.hunger = Math.max(0, c.hunger - 40);
    } else {
      c.hunger += HUNGER_PER_DAY;
      hungry.push(c.name);
    }
    c.energy = Math.min(100, c.energy + 30);
  }
  state.resources.food = Math.max(0, Math.floor(state.resources.food));
  if (hungry.length > 0) addLog(state, `${hungry.join(', ')} went hungry today.`);
  // Starving colonists leave.
  const before = state.colonists.length;
  state.colonists = state.colonists.filter((c) => c.hunger < STARVE_HUNGER);
  if (state.colonists.length < before) {
    addLog(state, `${before - state.colonists.length} colonist(s) left Emberfall, hungry and cold.`);
  }
  // A newcomer arrives when there is room and food to spare.
  if (state.colonists.length < populationCap(state) && state.resources.food >= GROWTH_FOOD) {
    const index = state.colonists.length;
    const newcomer = makeColonist(state, index + 5, 'Idle');
    newcomer.job = 'Idle';
    state.colonists.push(newcomer);
    addLog(state, `${newcomer.name} joined the colony.`);
  }
  rollEvent(state);
  state.event = null;
}

const EVENTS = [
  { id: 'merchant', text: 'A travelling merchant trades 8 wood for your hospitality.', apply: (s) => { s.resources.wood += 8; } },
  { id: 'harvest', text: 'A bumper berry crop: +10 food.', apply: (s) => { s.resources.food += 10; } },
  { id: 'storm', text: 'A storm rattles the valley. A farm takes a beating.', apply: (s) => { const f = s.buildings.find((b) => b.type === 'farm' && !b.raising); if (f) { const t = s.tiles[f.y][f.x]; t.building = null; s.buildings = s.buildings.filter((b) => b !== f); } } },
  { id: 'wolves', text: 'Wolves circle the campfire. Everyone is shaken, but safe.', apply: (s) => { for (const c of s.colonists) c.hunger = Math.min(STARVE_HUNGER - 1, c.hunger + 8); } },
  { id: 'wanderer', text: 'A wanderer offers a hand for a day: +6 stone.', apply: (s) => { s.resources.stone += 6; } },
];

/** One event each dawn, from the third day on. */
function rollEvent(state) {
  if (state.day < 3) return;
  const rng = makeRng(state.seed * 31 + state.day * 7);
  if (rng() < 0.55) {
    const event = EVENTS[Math.floor(rng() * EVENTS.length)];
    event.apply(state);
    addLog(state, event.text);
    state.event = event.text;
  }
}

function checkEnd(state) {
  if (state.colonists.length >= WIN_POPULATION) {
    state.phase = 'win';
    return;
  }
  if (state.colonists.length === 0) {
    state.phase = 'lose';
  }
}

export function seasonName(state) {
  return SEASONS[state.season];
}

/** 0 = dawn, 0.5 = noon, 0.75 = dusk, 0.9 = night. */
export function daylight(state) {
  const t = state.timeOfDay;
  if (t < 0.45) return 1 - (t / 0.45) * 0.15;
  if (t < 0.7) return 0.85 - ((t - 0.45) / 0.25) * 0.45;
  if (t < 0.85) return 0.4 - ((t - 0.7) / 0.15) * 0.25;
  return 0.15;
}
