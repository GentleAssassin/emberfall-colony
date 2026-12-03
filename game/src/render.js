// Drawing only: the colony state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred. Warm sunset palette, smooth
// vector shapes, soft shadows: no pixel art, no emoji icons. Panels sit over the map
// so the build menu, the colonists and the resources all read at a glance.

import { FIELD, FONT, MAP, TILE, TOPBAR, PALETTE, BUILDINGS, BUILD_ORDER, JOBS } from './config.js';
import { STOCKPILE, populationCap, seasonName, daylight } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';
export const SCREEN_LOSE = 'lose';

/** The floating build menu, over the map's right edge. */
export const BUILD_MENU = { x: 944, y: 96, w: 312, h: 348 };
/** The colonist roster, over the map's lower left. */
export const ROSTER = { x: 16, y: 380, w: 296, h: 316 };
/** The event log strip at the bottom. */
const LOG = { x: 328, y: 664, w: 640, h: 48 };

function hash(x, y) {
  return ((x * 374761393 + y * 668265263) ^ 0x5bf03635) >>> 0;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', weight = 400) {
    const key = `${weight}:${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h, fill = PALETTE.panel) {
    ctx.fillStyle = 'rgba(10, 12, 18, 0.45)';
    roundRect(x + 3, y + 4, w, h, 14);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawTile(state, x, y, time) {
    const tile = state.tiles[y][x];
    const px = MAP.x + x * TILE;
    const py = MAP.y + y * TILE;
    const h = hash(x, y) % 100;
    if (tile.terrain === 'water') {
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.water : PALETTE.waterDeep;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px + 8, py + 16 + Math.sin(time * 1.4 + y) * 3);
      ctx.lineTo(px + TILE - 10, py + 16 + Math.sin(time * 1.4 + y) * 3);
      ctx.moveTo(px + 10, py + 34 + Math.cos(time * 1.1 + x) * 3);
      ctx.lineTo(px + TILE - 8, py + 34 + Math.cos(time * 1.1 + x) * 3);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = h < 50 ? PALETTE.grass : PALETTE.grassDark;
    ctx.fillRect(px, py, TILE, TILE);
    if (h > 82) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(px + 8, py + 10, 5, 3);
      ctx.fillRect(px + 28, py + 30, 6, 3);
    }
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    if (tile.terrain === 'forest') {
      ctx.fillStyle = '#6b4a2f';
      ctx.fillRect(cx - 3, cy + 2, 6, 12);
      ctx.fillStyle = PALETTE.forest;
      ctx.beginPath();
      ctx.arc(cx, cy - 2, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5d9158';
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 8, 9, 0, Math.PI * 2);
      ctx.arc(cx + 7, cy - 7, 8, 0, Math.PI * 2);
      ctx.fill();
    } else if (tile.terrain === 'rock') {
      ctx.fillStyle = PALETTE.rock;
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 10);
      ctx.lineTo(cx - 8, cy - 12);
      ctx.lineTo(cx + 6, cy - 14);
      ctx.lineTo(cx + 15, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy - 12);
      ctx.lineTo(cx + 6, cy - 14);
      ctx.lineTo(cx + 2, cy - 2);
      ctx.closePath();
      ctx.fill();
    } else if (tile.terrain === 'berry') {
      ctx.fillStyle = '#3f6b3a';
      ctx.beginPath();
      ctx.arc(cx - 7, cy + 4, 10, 0, Math.PI * 2);
      ctx.arc(cx + 8, cy + 2, 9, 0, Math.PI * 2);
      ctx.arc(cx, cy - 8, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.food;
      ctx.beginPath();
      ctx.arc(cx - 6, cy - 2, 3, 0, Math.PI * 2);
      ctx.arc(cx + 6, cy - 6, 3, 0, Math.PI * 2);
      ctx.arc(cx + 2, cy + 6, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (tile.building) drawBuilding(tile.building, px, py, tile.buildProgress, time);
  }

  function drawBuilding(type, px, py, progress, time) {
    const cx = px + TILE / 2;
    const cy = py + TILE / 2;
    ctx.save();
    if (progress < 1) ctx.globalAlpha = 0.45 + 0.55 * progress;
    // Soft shadow under the building.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(cx, py + TILE - 6, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (type === 'house') {
      ctx.fillStyle = '#e8d9b0';
      roundRect(px + 8, py + 18, 32, 22, 3);
      ctx.fill();
      ctx.fillStyle = '#c65b3c';
      ctx.beginPath();
      ctx.moveTo(px + 5, py + 20);
      ctx.lineTo(cx, py + 4);
      ctx.lineTo(px + 43, py + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(cx - 4, py + 28, 8, 12);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(px + 12, py + 23, 6, 6);
      ctx.fillRect(px + 30, py + 23, 6, 6);
    } else if (type === 'farm') {
      ctx.fillStyle = '#8a6a42';
      roundRect(px + 6, py + 8, 36, 32, 4);
      ctx.fill();
      ctx.strokeStyle = '#6b4e2e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(px + 10, py + 14 + i * 10);
        ctx.lineTo(px + 38, py + 14 + i * 10);
        ctx.stroke();
      }
      ctx.fillStyle = '#7fbf5a';
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.arc(px + 11 + i * 6, py + 13 + (i % 3) * 10, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (type === 'workshop') {
      ctx.fillStyle = '#9a8a76';
      roundRect(px + 7, py + 14, 34, 26, 3);
      ctx.fill();
      ctx.fillStyle = '#6b5a44';
      ctx.fillRect(px + 30, py + 2, 7, 14);
      ctx.fillStyle = PALETTE.accent;
      ctx.beginPath();
      ctx.arc(cx, py + 27, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#262b38';
      ctx.beginPath();
      ctx.arc(cx, py + 27, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'campfire') {
      const flicker = Math.sin(time * 6 + px) * 2;
      ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8a8f98';
      ctx.beginPath();
      ctx.arc(cx - 10, cy + 8, 4, 0, Math.PI * 2);
      ctx.arc(cx + 10, cy + 8, 4, 0, Math.PI * 2);
      ctx.arc(cx, cy + 11, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14 - flicker);
      ctx.quadraticCurveTo(cx + 8, cy + 2, cx, cy + 8);
      ctx.quadraticCurveTo(cx - 8, cy + 2, cx, cy - 14 - flicker);
      ctx.fill();
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 6 - flicker);
      ctx.quadraticCurveTo(cx + 4, cy + 4, cx, cy + 7);
      ctx.quadraticCurveTo(cx - 4, cy + 4, cx, cy - 6 - flicker);
      ctx.fill();
    }
    if (progress < 1) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(px + 6, py + 4, 36, 5);
      ctx.fillStyle = PALETTE.accent;
      ctx.fillRect(px + 6, py + 4, 36 * progress, 5);
    }
    ctx.restore();
  }

  function drawStockpile(state) {
    const px = MAP.x + STOCKPILE.x * TILE;
    const py = MAP.y + STOCKPILE.y * TILE;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(px + 24, py + 40, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a8763e';
    ctx.fillRect(px + 8, py + 26, 10, 12);
    ctx.fillRect(px + 22, py + 22, 10, 16);
    ctx.fillStyle = '#c08a4e';
    ctx.fillRect(px + 30, py + 28, 9, 10);
    text('Stockpile', px + 24, py + 52, 11, PALETTE.text, 'center');
  }

  function drawColonist(c, time, selected) {
    // Soft shadow, then a round body with the colonist's colour and initial.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 12, 10, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const bob = c.mode === 'walk' ? Math.sin(time * 10 + c.id) * 1.5 : 0;
    ctx.fillStyle = c.color;
    ctx.beginPath();
    ctx.arc(c.x, c.y + bob, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2ede3';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 4 + bob, 6, 0, Math.PI * 2);
    ctx.fill();
    text(c.name[0], c.x, c.y + 3 + bob, 12, '#262b38', 'center', 700);
    if (c.carry > 0) {
      ctx.fillStyle = c.carryKind === 'wood' ? PALETTE.wood : c.carryKind === 'stone' ? PALETTE.stone : PALETTE.food;
      ctx.beginPath();
      ctx.arc(c.x + 11, c.y - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (c.mode === 'harvest' || c.mode === 'build') {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - c.workTimer / 2.2));
      ctx.stroke();
    }
    if (selected) {
      ctx.strokeStyle = PALETTE.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 17, 0, Math.PI * 2);
      ctx.stroke();
    }
    text(c.name, c.x, c.y + 26, 11, PALETTE.text, 'center');
  }

  function drawTopBar(state) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, TOPBAR);
    ctx.fillStyle = PALETTE.accent;
    ctx.fillRect(0, TOPBAR - 3, FIELD.width, 3);
    text('Emberfall Colony', 20, 40, 26, PALETTE.text, 'left', 700);
    // Resources with counts.
    const res = [
      { label: 'Wood', value: Math.floor(state.resources.wood), color: PALETTE.wood },
      { label: 'Stone', value: Math.floor(state.resources.stone), color: PALETTE.stone },
      { label: 'Food', value: Math.floor(state.resources.food), color: PALETTE.food },
    ];
    let rx = 300;
    for (const r of res) {
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(rx + 8, 32, 7, 0, Math.PI * 2);
      ctx.fill();
      text(`${r.label} ${r.value}`, rx + 20, 40, 20, PALETTE.text);
      rx += 150;
    }
    // Day and season readout, with a sun arc for the time of day.
    const dayText = `Day ${state.day} · ${seasonName(state)}`;
    text(dayText, 780, 40, 20, PALETTE.text);
    const ax = 980;
    const ay = 34;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay, 14, Math.PI, 0);
    ctx.stroke();
    const ang = Math.PI + state.timeOfDay * Math.PI;
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(ax + Math.cos(ang) * 14, ay - Math.sin(ang) * 14, 5, 0, Math.PI * 2);
    ctx.fill();
    // Speed controls.
    const speeds = ['II', '1x', '2x', '3x'];
    let sx = 1060;
    for (let i = 0; i < speeds.length; i += 1) {
      const active = (state.paused && i === 0) || (!state.paused && state.speed === i);
      ctx.fillStyle = active ? PALETTE.accent : '#343b4a';
      roundRect(sx, 18, 44, 28, 7);
      ctx.fill();
      text(speeds[i], sx + 22, 38, 15, active ? '#262b38' : PALETTE.text, 'center', 700);
      sx += 50;
    }
    text(`Pop ${state.colonists.length}/${populationCap(state)}`, 780, 58, 13, PALETTE.muted);
    text(state.phase === 'win' ? 'Goal reached!' : `Goal: reach ${12} colonists`, 980, 58, 13, PALETTE.muted);
  }

  function drawBuildMenu(state) {
    if (!state.buildMenuOpen) return;
    const m = BUILD_MENU;
    panel(m.x, m.y, m.w, m.h);
    text('Build  [B]', m.x + 16, m.y + 30, 18, PALETTE.text, 'left', 700);
    text('Click a building, then a grass tile', m.x + 16, m.y + 52, 13, PALETTE.muted);
    let y = m.y + 68;
    for (const type of BUILD_ORDER) {
      const def = BUILDINGS[type];
      const costText = Object.entries(def.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      const afford = Object.entries(def.cost).every(([k, v]) => state.resources[k] >= v);
      const chosen = state.buildChoice === type;
      ctx.fillStyle = chosen ? 'rgba(245, 158, 11, 0.22)' : '#2e3442';
      roundRect(m.x + 10, y, m.w - 20, 56, 9);
      ctx.fill();
      if (chosen) {
        ctx.strokeStyle = PALETTE.accent;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // A tiny swatch of the building, drawn in miniature.
      ctx.fillStyle = type === 'house' ? '#c65b3c' : type === 'farm' ? '#7fbf5a' : type === 'workshop' ? PALETTE.accent : '#f97316';
      roundRect(m.x + 22, y + 14, 28, 28, 6);
      ctx.fill();
      text(def.name, m.x + 62, y + 24, 16, PALETTE.text, 'left', 700);
      text(def.desc, m.x + 62, y + 44, 12, PALETTE.muted);
      text(costText, m.x + m.w - 22, y + 24, 13, afford ? PALETTE.good : PALETTE.danger, 'right', 700);
      text(`[${BUILD_ORDER.indexOf(type) + 1}]`, m.x + m.w - 22, y + 44, 12, PALETTE.muted, 'right');
      y += 64;
    }
  }

  function drawRoster(state, selected) {
    const r = ROSTER;
    panel(r.x, r.y, r.w, r.h);
    text('Colonists', r.x + 14, r.y + 26, 16, PALETTE.text, 'left', 700);
    text('Click one, then pick a job below', r.x + 14, r.y + 46, 12, PALETTE.muted);
    let y = r.y + 62;
    for (const c of state.colonists.slice(0, 6)) {
      const isSel = selected === c;
      ctx.fillStyle = isSel ? 'rgba(245, 158, 11, 0.18)' : '#2e3442';
      roundRect(r.x + 8, y, r.w - 16, 26, 7);
      ctx.fill();
      ctx.fillStyle = c.color;
      ctx.beginPath();
      ctx.arc(r.x + 24, y + 13, 8, 0, Math.PI * 2);
      ctx.fill();
      text(c.name, r.x + 40, y + 18, 14, PALETTE.text);
      text(c.job, r.x + 120, y + 18, 13, PALETTE.muted);
      // Hunger bar.
      ctx.fillStyle = '#3a4152';
      ctx.fillRect(r.x + 200, y + 8, 72, 9);
      ctx.fillStyle = c.hunger > 70 ? PALETTE.danger : PALETTE.good;
      ctx.fillRect(r.x + 200, y + 8, 72 * (1 - c.hunger / 100), 9);
      y += 30;
    }
    if (selected) {
      text(`${selected.name} — assign a job:`, r.x + 14, r.y + 258, 13, PALETTE.text);
      const jobs = ['Woodcutter', 'Miner', 'Forager'];
      let jx = r.x + 14;
      for (const job of jobs) {
        ctx.fillStyle = selected.job === job ? PALETTE.accent : '#343b4a';
        roundRect(jx, r.y + 268, 88, 26, 7);
        ctx.fill();
        text(job, jx + 44, r.y + 286, 12, selected.job === job ? '#262b38' : PALETTE.text, 'center', 700);
        jx += 94;
      }
    }
  }

  function drawLog(state) {
    ctx.fillStyle = 'rgba(38, 43, 56, 0.85)';
    roundRect(LOG.x, LOG.y, LOG.w, LOG.h, 10);
    ctx.fill();
    for (let i = 0; i < Math.min(2, state.log.length); i += 1) {
      text(state.log[i], LOG.x + 14, LOG.y + 20 + i * 18, 13, i === 0 ? PALETTE.text : PALETTE.muted);
    }
    if (state.message) {
      text(state.message, FIELD.width / 2, 120, 18, PALETTE.accent, 'center', 700);
    }
  }

  function drawGhost(state, hover) {
    if (!state.buildChoice || !hover) return;
    const tile = state.tiles[hover.y] && state.tiles[hover.y][hover.x];
    if (!tile) return;
    const px = MAP.x + hover.x * TILE;
    const py = MAP.y + hover.y * TILE;
    const ok = tile.terrain === 'grass' && !tile.building;
    ctx.strokeStyle = ok ? PALETTE.good : PALETTE.danger;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.55;
    drawBuilding(state.buildChoice, px, py, 1, 0);
    ctx.globalAlpha = 1;
  }

  function drawNight(state) {
    const dark = 1 - daylight(state);
    if (dark <= 0.05) return;
    ctx.fillStyle = `rgba(16, 20, 42, ${0.42 * dark})`;
    ctx.fillRect(MAP.x, MAP.y, MAP.cols * TILE, MAP.rows * TILE);
    // Campfire glow stays warm at night.
    for (const b of state.buildings) {
      if (b.type !== 'campfire') continue;
      const cx = MAP.x + (b.x + 0.5) * TILE;
      const cy = MAP.y + (b.y + 0.5) * TILE;
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 90);
      glow.addColorStop(0, 'rgba(245, 158, 11, 0.35)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 90, cy - 90, 180, 180);
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    const w = 620;
    const h = 150 + lines.length * 32 + 64;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(x, y, w, h);
    text(title, FIELD.width / 2, y + 72, 44, accent || PALETTE.text, 'center', 700);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, y + 122 + i * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + h - 36, 20, PALETTE.accent, 'center', 700);
  }

  /** Paint one frame. `ui` carries the hover tile, mouse position and selected colonist. */
  function draw(state, screen, ui, time) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    // Map.
    for (let y = 0; y < MAP.rows; y += 1) {
      for (let x = 0; x < MAP.cols; x += 1) drawTile(state, x, y, time);
    }
    drawStockpile(state);
    for (const c of state.colonists) drawColonist(c, time, ui.selected === c);
    drawNight(state);
    drawGhost(state, ui.hover);
    drawTopBar(state);
    drawBuildMenu(state);
    drawRoster(state, ui.selected);
    drawLog(state);
    if (screen === SCREEN_TITLE) {
      drawPanel('Emberfall Colony', [
        'A settlement sim in a valley that never stops burning low.',
        'Gather wood, stone and food. Build houses, farms and workshops.',
        'Grow to 12 colonists before hunger and winter break the camp.',
        'Click a tile to inspect it. B opens the build menu. Space pauses.',
      ], 'Click or press Space to found your colony', PALETTE.accent);
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The valley waits for you.'], 'Press Space or P to resume');
    } else if (screen === SCREEN_WIN) {
      drawPanel('The colony thrives!', [
        `12 colonists call Emberfall home after ${state.day} days.`,
        `Gathered ${state.stats.gathered} resources, raised ${state.stats.built} buildings.`,
      ], 'Press R to found a new colony', PALETTE.good);
    } else if (screen === SCREEN_LOSE) {
      drawPanel('Emberfall has fallen', [
        'The last colonist left, hungry and cold.',
        'A colony lives on food and shelter. Try again.',
      ], 'Press R to found a new colony', PALETTE.danger);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, view };
}
