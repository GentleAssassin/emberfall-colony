// Emberfall Colony — every tuning number, colour and name in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** Pixels per map tile. The map is 24 columns by 12 rows below the top bar. */
export const TILE = 48;
export const MAP = { cols: 24, rows: 12, x: 64, y: 84 };
export const TOPBAR = 64;

/** One in-game day lasts this many real seconds at speed 1. */
export const DAY_SECONDS = 60;
/** Days in one season; four seasons make a year. */
export const SEASON_DAYS = 4;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** The win: grow the colony to this many colonists. */
export const WIN_POPULATION = 12;
/** Colonists the game starts with. */
export const START_POPULATION = 5;
/** A new colonist may arrive at dawn when housing and food allow it. */
export const GROWTH_FOOD = 12;

export const COLONIST_NAMES = [
  'Mira', 'Joren', 'Asha', 'Bram', 'Liora',
  'Tove', 'Kellen', 'Sable', 'Wren', 'Idris',
  'Nadia', 'Pell', 'Rowan', 'Sena', 'Tomas',
];
export const COLONIST_COLORS = [
  '#f59e0b', '#2dd4bf', '#e07840', '#a78bfa', '#f472b6',
  '#34d399', '#facc15', '#60a5fa', '#fb7185', '#4ade80',
  '#fbbf24', '#38bdf8', '#c084fc', '#fda4af', '#a3e635',
];

export const JOBS = ['Woodcutter', 'Miner', 'Forager', 'Farmer', 'Builder', 'Idle'];
/** Which resource a job gathers, or null when it gathers nothing. */
export const JOB_RESOURCE = {
  Woodcutter: 'wood', Miner: 'stone', Forager: 'food', Farmer: 'food', Builder: null, Idle: null,
};
/** Terrain a job works on. */
export const JOB_TERRAIN = {
  Woodcutter: 'forest', Miner: 'rock', Forager: 'berry', Farmer: 'farm', Builder: null, Idle: null,
};

export const BUILDINGS = {
  house:     { name: 'House',     cost: { wood: 10 },                 desc: 'Room for 2 more colonists', cap: 2 },
  farm:      { name: 'Farm',      cost: { wood: 8, stone: 4 },        desc: 'Grows food every day',      cap: 0 },
  workshop:  { name: 'Workshop',  cost: { stone: 12 },                desc: 'Gatherers work 25% faster', cap: 0 },
  campfire:  { name: 'Campfire',  cost: { wood: 6 },                  desc: 'Keeps spirits up at night', cap: 0 },
};
export const BUILD_ORDER = ['house', 'farm', 'workshop', 'campfire'];

/** Seconds a colonist spends harvesting one load, and what one load carries. */
export const HARVEST_SECONDS = 2.2;
export const CARRY_AMOUNT = 2;
/** A farm yields this much food per in-game day while a farmer works it. */
export const FARM_YIELD = 6;
/** Food each colonist eats at dawn; winter costs half as much again. */
export const EAT_PER_COLONIST = 2;
/** Hunger rises this much per in-game day when there is no food to eat. */
export const HUNGER_PER_DAY = 34;
/** Hunger at or above this means the colonist leaves the colony. */
export const STARVE_HUNGER = 100;

export const PALETTE = {
  backdrop: '#20242e',
  panel: '#262b38',
  panelEdge: '#3a4152',
  text: '#f2ede3',
  muted: '#9aa3b2',
  accent: '#f59e0b',
  accentDark: '#b45309',
  teal: '#2dd4bf',
  grass: '#8fb573',
  grassDark: '#7da763',
  grassDry: '#b5a06b',
  forest: '#4e7d4a',
  rock: '#8a8f98',
  water: '#4a90b8',
  waterDeep: '#35779e',
  wood: '#b07a45',
  stone: '#9aa0ab',
  food: '#e07840',
  night: 'rgba(16, 20, 42, 0.42)',
  danger: '#e5534b',
  good: '#34d399',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall-colony.best';
