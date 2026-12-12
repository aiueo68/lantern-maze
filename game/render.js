// render.js — draws the Silk Maze boutique: plum carpet with polka dots,
// display-shelf walls trimmed in champagne gold with argyle diamonds,
// golden clasps, glass case doors, silk spools and patterned stocking
// designs to collect, snag traps, the glowing boutique archway and the
// silk-bearer. Explored ground is warm and lit; the rest waits in deep
// plum shadow so the whole maze always reads at a glance.

import { DIRS, cellKey } from './maze.js';
import { DOOR_COLORS } from './levels.js';
import { playerPosition } from './player.js';

export const PALETTE = {
  night: '#170a16',
  floorLit: '#4c2747',
  floorLitAlt: '#432140',
  floorDark: '#251224',
  floorDarkAlt: '#200f1f',
  hedge: '#2e1428',
  hedgeLight: '#5f2c4e',
  hedgeTop: '#e8c58c',
  gold: '#e8c58c',
  exitRed: '#e2547a',
  exitDark: '#7e2440',
  ink: '#fdf3f7',
};

export function mazeGeometry(canvas, level) {
  const pad = 26;
  const cell = Math.floor(Math.min((canvas.width - pad * 2) / level.cols, (canvas.height - pad * 2) / level.rows));
  const width = cell * level.cols;
  const height = cell * level.rows;
  return { cell, originX: (canvas.width - width) / 2, originY: (canvas.height - height) / 2, width, height };
}

function centre(geo, x, y) {
  return { px: geo.originX + (x + 0.5) * geo.cell, py: geo.originY + (y + 0.5) * geo.cell };
}

function hashCell(x, y) {
  let h = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >> 13), 1274126177);
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Stone floor tiles, warm where explored, dusky where not, plus a start rug. */
function drawFloor(ctx, state, geo) {
  const { level, explored } = state;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const lit = explored.has(cellKey(x, y));
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = lit ? (alt ? PALETTE.floorLit : PALETTE.floorLitAlt)
        : (alt ? PALETTE.floorDark : PALETTE.floorDarkAlt);
      ctx.fillRect(geo.originX + x * geo.cell, geo.originY + y * geo.cell, geo.cell, geo.cell);
      // Polka-dot carpet motif, echoing dotted hosiery.
      const { px, py } = centre(geo, x, y);
      ctx.fillStyle = lit ? 'rgba(247,231,200,0.16)' : 'rgba(220,184,204,0.07)';
      for (const [ox, oy] of [[-0.24, -0.24], [0.24, 0.24]]) {
        ctx.beginPath();
        ctx.arc(px + ox * geo.cell, py + oy * geo.cell, geo.cell * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }
      if (hashCell(x, y) > 0.8) {
        // Occasional argyle diamond woven into the carpet.
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = lit ? 'rgba(226,84,122,0.28)' : 'rgba(226,84,122,0.12)';
        const d = geo.cell * 0.11;
        ctx.fillRect(-d / 2, -d / 2, d, d);
        ctx.restore();
      }
    }
  }
  const start = centre(geo, level.start.x, level.start.y);
  ctx.strokeStyle = 'rgba(232,197,140,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(start.px, start.py, geo.cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(247,231,200,0.95)';
  ctx.font = `700 ${Math.max(8, geo.cell * 0.2)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', start.px, start.py);
}

/** Display-shelf walls: plum shelving, champagne trim, argyle diamonds. */
function drawHedges(ctx, state, geo) {
  const { level } = state;
  const segments = [];
  for (const cell of level.cells) {
    const x0 = geo.originX + cell.x * geo.cell;
    const y0 = geo.originY + cell.y * geo.cell;
    if (cell.walls.n) segments.push([x0, y0, x0 + geo.cell, y0]);
    if (cell.walls.w) segments.push([x0, y0, x0, y0 + geo.cell]);
    if (cell.y === level.rows - 1 && cell.walls.s) segments.push([x0, y0 + geo.cell, x0 + geo.cell, y0 + geo.cell]);
    if (cell.x === level.cols - 1 && cell.walls.e) segments.push([x0 + geo.cell, y0, x0 + geo.cell, y0 + geo.cell]);
  }
  const strokeAll = (style, width, dy) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (const [ax, ay, bx, by] of segments) {
      ctx.moveTo(ax, ay + dy);
      ctx.lineTo(bx, by + dy);
    }
    ctx.stroke();
  };
  strokeAll('rgba(0,0,0,0.5)', geo.cell * 0.36, geo.cell * 0.06);
  strokeAll(PALETTE.hedge, geo.cell * 0.32, 0);
  strokeAll(PALETTE.hedgeLight, geo.cell * 0.2, -geo.cell * 0.04);
  strokeAll(PALETTE.hedgeTop, geo.cell * 0.045, -geo.cell * 0.1);
  // Argyle diamonds studded along the shelving, alternating rose and cream.
  for (const [ax, ay, bx, by] of segments) {
    const seed = hashCell(Math.round(ax), Math.round(ay));
    if (seed < 0.35) continue;
    const mx = ax + (bx - ax) * seed;
    const my = ay + (by - ay) * seed - geo.cell * 0.02;
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = seed > 0.68 ? 'rgba(247,231,200,0.85)' : 'rgba(226,84,122,0.8)';
    const d = geo.cell * 0.09;
    ctx.fillRect(-d / 2, -d / 2, d, d);
    ctx.restore();
  }
}

/** A coloured display-case door barring one corridor, clasp plate centre. */
function drawDoor(ctx, state, geo, door, time) {
  const a = centre(geo, door.a.x, door.a.y);
  const b = centre(geo, door.b.x, door.b.y);
  const mx = (a.px + b.px) / 2;
  const my = (a.py + b.py) / 2;
  const vertical = door.a.x !== door.b.x; // crossing east-west: door stands vertical
  const color = DOOR_COLORS[door.color];
  const span = geo.cell * 0.92;
  const thick = geo.cell * 0.2;
  ctx.save();
  ctx.translate(mx, my);
  if (!vertical) ctx.rotate(Math.PI / 2);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, geo.cell * 0.9);
  glow.addColorStop(0, color.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(-geo.cell, -geo.cell, geo.cell * 2, geo.cell * 2);
  if (door.open) {
    // Both glass leaves swung wide against the shelving, bright edges showing.
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(0, side * span / 2);
      ctx.rotate(side * 1.15);
      roundRect(ctx, -thick / 2, side > 0 ? -span * 0.46 : 0, thick, span * 0.46, 3);
      ctx.fillStyle = color.dark;
      ctx.fill();
      ctx.fillStyle = color.main;
      roundRect(ctx, -thick * 0.3, side > 0 ? -span * 0.42 : span * 0.06, thick * 0.6, span * 0.36, 3);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    return;
  }
  roundRect(ctx, -thick / 2, -span / 2, thick, span, 4);
  ctx.fillStyle = color.dark;
  ctx.fill();
  ctx.fillStyle = color.main;
  const bars = 4;
  for (let i = 0; i < bars; i++) {
    const y = -span / 2 + (span / bars) * i + span / (bars * 2);
    roundRect(ctx, -thick * 0.32, y - span * 0.07, thick * 0.64, span * 0.14, 3);
    ctx.fill();
  }
  const pulse = 1 + Math.sin(time * 3 + door.color) * 0.08;
  ctx.fillStyle = '#2a1226';
  ctx.beginPath();
  ctx.arc(0, 0, geo.cell * 0.13 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = color.main;
  ctx.beginPath();
  ctx.arc(0, -geo.cell * 0.03, geo.cell * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-geo.cell * 0.022, -geo.cell * 0.01, geo.cell * 0.045, geo.cell * 0.09);
  ctx.restore();
}

/** The exit: a glowing boutique archway with a hanging EXIT sign. */
function drawExitGate(ctx, state, geo, time) {
  const { px, py } = centre(geo, state.level.exit.x, state.level.exit.y);
  const s = geo.cell;
  const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * 1.8);
  glow.addColorStop(0, `rgba(255,150,180,${0.55 * pulse})`);
  glow.addColorStop(0.55, `rgba(226,84,122,${0.25 * pulse})`);
  glow.addColorStop(1, 'rgba(226,84,122,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 1.9, py - s * 1.9, s * 3.8, s * 3.8);
  // Pillars
  ctx.fillStyle = PALETTE.exitDark;
  roundRect(ctx, px - s * 0.44, py - s * 0.18, s * 0.15, s * 0.66, 3);
  ctx.fill();
  roundRect(ctx, px + s * 0.29, py - s * 0.18, s * 0.15, s * 0.66, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, px - s * 0.46, py - s * 0.24, s * 0.19, s * 0.09, 3);
  ctx.fill();
  roundRect(ctx, px + s * 0.27, py - s * 0.24, s * 0.19, s * 0.09, 3);
  ctx.fill();
  // Arch curve
  ctx.strokeStyle = PALETTE.exitRed;
  ctx.lineWidth = s * 0.13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(px, py - s * 0.16, s * 0.37, Math.PI, 0);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(247,231,200,0.9)';
  ctx.lineWidth = s * 0.035;
  ctx.beginPath();
  ctx.arc(px, py - s * 0.16, s * 0.37, Math.PI, 0);
  ctx.stroke();
  // Hanging sign
  ctx.fillStyle = '#fdf3f7';
  roundRect(ctx, px - s * 0.21, py - s * 0.14, s * 0.42, s * 0.21, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitDark;
  ctx.font = `800 ${Math.max(8, s * 0.15)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', px, py - s * 0.03);
  // Sparkles drifting through the arch
  for (let i = 0; i < 5; i++) {
    const angle = time * 1.4 + (i * Math.PI * 2) / 5;
    ctx.fillStyle = 'rgba(255,205,220,0.9)';
    ctx.beginPath();
    ctx.arc(px + Math.cos(angle) * s * 0.34, py + s * 0.16 + Math.sin(angle) * s * 0.26, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Flat fashion-icon stocking silhouette, centred on origin, cell-scaled. */
function stockingPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(-s * 0.1, -s * 0.32);
  ctx.lineTo(s * 0.1, -s * 0.32);
  ctx.lineTo(s * 0.1, s * 0.1);
  ctx.quadraticCurveTo(s * 0.1, s * 0.2, s * 0.2, s * 0.2);
  ctx.lineTo(s * 0.27, s * 0.2);
  ctx.quadraticCurveTo(s * 0.34, s * 0.2, s * 0.34, s * 0.27);
  ctx.quadraticCurveTo(s * 0.34, s * 0.34, s * 0.26, s * 0.34);
  ctx.lineTo(-s * 0.02, s * 0.34);
  ctx.quadraticCurveTo(-s * 0.1, s * 0.34, -s * 0.1, s * 0.24);
  ctx.closePath();
}

const STOCKING_DESIGNS = [
  { body: '#26222e', band: '#e8c58c', pattern: 'argyle', ink: 'rgba(247,231,200,0.9)' },
  { body: '#7e2440', band: '#f7e7c8', pattern: 'dots', ink: 'rgba(253,243,247,0.9)' },
  { body: '#e8c58c', band: '#7e2440', pattern: 'dots', ink: 'rgba(126,36,64,0.75)' },
  { body: '#3c2a4d', band: '#e2547a', pattern: 'argyle', ink: 'rgba(255,205,220,0.9)' },
];

function drawStockingDesign(ctx, geo, coin, time) {
  const { px, py } = centre(geo, coin.x, coin.y);
  const bob = Math.sin(time * 2.8 + coin.x * 1.3 + coin.y) * geo.cell * 0.04;
  const design = STOCKING_DESIGNS[Math.floor(hashCell(coin.x * 7, coin.y * 11) * STOCKING_DESIGNS.length) % STOCKING_DESIGNS.length];
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.55);
  glow.addColorStop(0, 'rgba(232,197,140,0.35)');
  glow.addColorStop(1, 'rgba(232,197,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.6, py + bob - geo.cell * 0.6, geo.cell * 1.2, geo.cell * 1.2);
  ctx.save();
  ctx.translate(px - geo.cell * 0.09, py + bob);
  ctx.scale(1.18, 1.18);
  ctx.rotate(Math.sin(time * 1.8 + coin.x) * 0.06);
  stockingPath(ctx, geo.cell);
  ctx.fillStyle = design.body;
  ctx.fill();
  ctx.save();
  stockingPath(ctx, geo.cell);
  ctx.clip();
  ctx.fillStyle = design.ink;
  if (design.pattern === 'dots') {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.beginPath();
        ctx.arc((c - 0.5) * geo.cell * 0.11 + (r % 2) * geo.cell * 0.05,
          -geo.cell * 0.16 + r * geo.cell * 0.13, geo.cell * 0.028, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    for (let r = 0; r < 3; r++) {
      ctx.save();
      ctx.translate(0, -geo.cell * 0.13 + r * geo.cell * 0.16);
      ctx.rotate(Math.PI / 4);
      const d = geo.cell * 0.085;
      ctx.fillRect(-d / 2, -d / 2, d, d);
      ctx.restore();
    }
  }
  // Silk sheen stripe down the leg
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(-geo.cell * 0.055, -geo.cell * 0.32, geo.cell * 0.035, geo.cell * 0.66);
  ctx.restore();
  // Lace top band
  ctx.fillStyle = design.band;
  roundRect(ctx, -geo.cell * 0.11, -geo.cell * 0.36, geo.cell * 0.22, geo.cell * 0.09, 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(247,231,200,0.55)';
  ctx.lineWidth = 1.2;
  stockingPath(ctx, geo.cell);
  ctx.stroke();
  ctx.restore();
}

function drawSilkSpool(ctx, geo, coin, time) {
  const { px, py } = centre(geo, coin.x, coin.y);
  const bob = Math.sin(time * 3 + coin.x + coin.y * 1.7) * geo.cell * 0.035;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.5);
  glow.addColorStop(0, 'rgba(255,205,220,0.4)');
  glow.addColorStop(1, 'rgba(255,205,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.55, py + bob - geo.cell * 0.55, geo.cell * 1.1, geo.cell * 1.1);
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(0.35);
  const w = geo.cell * 0.3;
  const h = geo.cell * 0.42;
  // Thread body with diagonal wraps
  ctx.fillStyle = '#e2547a';
  roundRect(ctx, -w / 2, -h / 2 + geo.cell * 0.05, w, h - geo.cell * 0.1, 3);
  ctx.fill();
  ctx.save();
  roundRect(ctx, -w / 2, -h / 2 + geo.cell * 0.05, w, h - geo.cell * 0.1, 3);
  ctx.clip();
  ctx.strokeStyle = 'rgba(253,243,247,0.55)';
  ctx.lineWidth = geo.cell * 0.03;
  for (let i = -2; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(-w / 2, -h / 2 + i * geo.cell * 0.09);
    ctx.lineTo(w / 2, -h / 2 + i * geo.cell * 0.09 + geo.cell * 0.12);
    ctx.stroke();
  }
  ctx.restore();
  // Spool flanges
  ctx.fillStyle = '#e8c58c';
  roundRect(ctx, -w * 0.62, -h / 2, w * 1.24, geo.cell * 0.08, 2);
  ctx.fill();
  roundRect(ctx, -w * 0.62, h / 2 - geo.cell * 0.08, w * 1.24, geo.cell * 0.08, 2);
  ctx.fill();
  ctx.restore();
  // Loose thread curling away
  ctx.strokeStyle = 'rgba(255,205,220,0.85)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(px + geo.cell * 0.14, py + bob + geo.cell * 0.12);
  ctx.quadraticCurveTo(px + geo.cell * 0.34, py + bob + geo.cell * 0.2,
    px + geo.cell * 0.3, py + bob + geo.cell * 0.34);
  ctx.stroke();
}

function drawCoin(ctx, geo, coin, time) {
  if (hashCell(coin.x * 13 + 5, coin.y * 17 + 3) > 0.22) drawStockingDesign(ctx, geo, coin, time);
  else drawSilkSpool(ctx, geo, coin, time);
}

function drawKey(ctx, geo, key, time) {
  // A golden clasp: ring, bar and a coloured gem matching its case door.
  const { px, py } = centre(geo, key.x, key.y);
  const bob = Math.sin(time * 2.6 + key.x) * geo.cell * 0.05;
  const color = DOOR_COLORS[key.color];
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.62);
  glow.addColorStop(0, color.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.7, py + bob - geo.cell * 0.7, geo.cell * 1.4, geo.cell * 1.4);
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.5);
  ctx.strokeStyle = '#e8c58c';
  ctx.lineWidth = geo.cell * 0.075;
  ctx.beginPath();
  ctx.arc(-geo.cell * 0.14, 0, geo.cell * 0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8c58c';
  roundRect(ctx, -geo.cell * 0.02, -geo.cell * 0.055, geo.cell * 0.36, geo.cell * 0.11, 3);
  ctx.fill();
  ctx.fillStyle = color.main;
  ctx.beginPath();
  ctx.arc(geo.cell * 0.24, 0, geo.cell * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(geo.cell * 0.215, -geo.cell * 0.025, geo.cell * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrap(ctx, geo, trap) {
  // A snag: jagged run lines where the silk has laddered.
  const { px, py } = centre(geo, trap.x, trap.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.globalAlpha = trap.sprung ? 0.4 : 1;
  ctx.strokeStyle = trap.sprung ? '#8a6a7c' : '#ff5e7a';
  ctx.lineWidth = Math.max(2, geo.cell * 0.05);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const off of [-0.16, 0, 0.16]) {
    ctx.beginPath();
    const x = off * geo.cell;
    ctx.moveTo(x, -geo.cell * 0.3);
    ctx.lineTo(x + geo.cell * 0.09, -geo.cell * 0.12);
    ctx.lineTo(x - geo.cell * 0.07, geo.cell * 0.04);
    ctx.lineTo(x + geo.cell * 0.08, geo.cell * 0.2);
    ctx.lineTo(x - geo.cell * 0.03, geo.cell * 0.32);
    ctx.stroke();
  }
  ctx.strokeStyle = trap.sprung ? '#a98a9c' : '#ffd0da';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-geo.cell * 0.26, -geo.cell * 0.3);
  ctx.lineTo(geo.cell * 0.26, -geo.cell * 0.3);
  ctx.moveTo(-geo.cell * 0.26, geo.cell * 0.32);
  ctx.lineTo(geo.cell * 0.26, geo.cell * 0.32);
  ctx.stroke();
  ctx.restore();
}

/** Display stands at some junctions: a hanging stocking design on show. */
function drawLanternPosts(ctx, state, geo, time) {
  for (const cell of state.level.cells) {
    const openings = DIRS.filter((dir) => !cell.walls[dir.wall]).length;
    if (openings < 3 || hashCell(cell.x * 3 + 1, cell.y * 5 + 2) < 0.5) continue;
    const px = geo.originX + cell.x * geo.cell + geo.cell * 0.18;
    const py = geo.originY + cell.y * geo.cell + geo.cell * 0.2;
    const flicker = 0.8 + Math.sin(time * 3 + cell.x * 2 + cell.y) * 0.2;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, geo.cell * 0.7);
    glow.addColorStop(0, `rgba(255,205,220,${0.32 * flicker})`);
    glow.addColorStop(1, 'rgba(255,205,220,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - geo.cell * 0.75, py - geo.cell * 0.75, geo.cell * 1.5, geo.cell * 1.5);
    // Stand post and crossbar
    ctx.strokeStyle = '#e8c58c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py + geo.cell * 0.3);
    ctx.lineTo(px, py - geo.cell * 0.22);
    ctx.moveTo(px - geo.cell * 0.14, py - geo.cell * 0.22);
    ctx.lineTo(px + geo.cell * 0.14, py - geo.cell * 0.22);
    ctx.stroke();
    // Mini stocking hanging from the bar
    const design = STOCKING_DESIGNS[Math.floor(hashCell(cell.x, cell.y) * STOCKING_DESIGNS.length) % STOCKING_DESIGNS.length];
    ctx.save();
    ctx.translate(px - geo.cell * 0.03, py - geo.cell * 0.02);
    ctx.scale(0.8, 0.8);
    stockingPath(ctx, geo.cell);
    ctx.fillStyle = design.body;
    ctx.fill();
    ctx.fillStyle = design.band;
    roundRect(ctx, -geo.cell * 0.11, -geo.cell * 0.36, geo.cell * 0.22, geo.cell * 0.09, 2);
    ctx.fill();
    ctx.restore();
  }
}

/** The silk-bearer in a plum cloak, spool glowing in hand. */
function drawPlayer(ctx, state, geo, time) {
  const pos = playerPosition(state.player);
  let px = geo.originX + (pos.x + 0.5) * geo.cell;
  let py = geo.originY + (pos.y + 0.5) * geo.cell;
  const bumpAge = performance.now() - state.player.bumpAt;
  if (bumpAge < 140 && state.player.bumpDir) {
    const dir = DIRS.find((entry) => entry.name === state.player.bumpDir);
    const kick = Math.sin((bumpAge / 140) * Math.PI) * geo.cell * 0.07;
    px += dir.dx * kick;
    py += dir.dy * kick;
  }
  const walking = state.player.tween < 1;
  const bob = walking ? Math.abs(Math.sin(time * 16)) * geo.cell * 0.045 : Math.sin(time * 2.2) * geo.cell * 0.015;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, geo.cell * 2.5);
  glow.addColorStop(0, 'rgba(255,190,205,0.42)');
  glow.addColorStop(0.5, 'rgba(232,197,140,0.16)');
  glow.addColorStop(1, 'rgba(232,197,140,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 2.6, py - geo.cell * 2.6, geo.cell * 5.2, geo.cell * 5.2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + geo.cell * 0.34, geo.cell * 0.24, geo.cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  const flip = state.player.facing === 'west' ? -1 : 1;
  ctx.save();
  ctx.translate(px, py - bob);
  ctx.scale(flip, 1);
  // Cloak
  ctx.fillStyle = '#6d2a52';
  ctx.beginPath();
  ctx.moveTo(0, -geo.cell * 0.34);
  ctx.quadraticCurveTo(geo.cell * 0.3, -geo.cell * 0.1, geo.cell * 0.26, geo.cell * 0.36);
  ctx.quadraticCurveTo(0, geo.cell * 0.46, -geo.cell * 0.26, geo.cell * 0.36);
  ctx.quadraticCurveTo(-geo.cell * 0.3, -geo.cell * 0.1, 0, -geo.cell * 0.34);
  ctx.fill();
  ctx.fillStyle = '#8a3a68';
  ctx.beginPath();
  ctx.moveTo(0, -geo.cell * 0.34);
  ctx.quadraticCurveTo(geo.cell * 0.2, -geo.cell * 0.08, geo.cell * 0.16, geo.cell * 0.34);
  ctx.quadraticCurveTo(0, geo.cell * 0.4, -geo.cell * 0.16, geo.cell * 0.34);
  ctx.quadraticCurveTo(-geo.cell * 0.2, -geo.cell * 0.08, 0, -geo.cell * 0.34);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#4a1c38';
  ctx.beginPath();
  ctx.arc(0, -geo.cell * 0.24, geo.cell * 0.19, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(geo.cell * 0.03, -geo.cell * 0.22, geo.cell * 0.125, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1c2440';
  ctx.beginPath();
  ctx.arc(geo.cell * 0.08, -geo.cell * 0.24, geo.cell * 0.022, 0, Math.PI * 2);
  ctx.fill();
  // Scarf
  ctx.fillStyle = PALETTE.gold;
  roundRect(ctx, -geo.cell * 0.13, -geo.cell * 0.1, geo.cell * 0.28, geo.cell * 0.09, 3);
  ctx.fill();
  // Arm + glowing spool
  const swing = walking ? Math.sin(time * 16) * geo.cell * 0.04 : Math.sin(time * 2.2) * geo.cell * 0.02;
  ctx.strokeStyle = '#6d2a52';
  ctx.lineWidth = geo.cell * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.12, geo.cell * 0.02);
  ctx.lineTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.stroke();
  const lx = geo.cell * 0.38;
  const ly = geo.cell * 0.24 + swing;
  ctx.strokeStyle = '#e8c58c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.lineTo(lx, ly - geo.cell * 0.12);
  ctx.stroke();
  // Glowing silk spool in hand
  ctx.fillStyle = '#e2547a';
  roundRect(ctx, lx - geo.cell * 0.07, ly - geo.cell * 0.1, geo.cell * 0.14, geo.cell * 0.2, 3);
  ctx.fill();
  ctx.fillStyle = '#e8c58c';
  roundRect(ctx, lx - geo.cell * 0.1, ly - geo.cell * 0.14, geo.cell * 0.2, geo.cell * 0.05, 2);
  ctx.fill();
  roundRect(ctx, lx - geo.cell * 0.1, ly + geo.cell * 0.09, geo.cell * 0.2, geo.cell * 0.05, 2);
  ctx.fill();
  ctx.fillStyle = '#fff3f7';
  roundRect(ctx, lx - geo.cell * 0.03, ly - geo.cell * 0.06, geo.cell * 0.05, geo.cell * 0.12, 2);
  ctx.fill();
  ctx.restore();
  return { px, py };
}

function drawParticles(ctx, state, geo) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(
      geo.originX + (particle.x + 0.5) * geo.cell,
      geo.originY + (particle.y + 0.5) * geo.cell,
      particle.size * geo.cell * (0.5 + alpha * 0.5),
      0, Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloatingTexts(ctx, state, geo) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const text of state.floatingTexts) {
    const alpha = Math.max(0, Math.min(1, text.life / 0.5));
    ctx.globalAlpha = alpha;
    ctx.font = `800 ${Math.max(13, geo.cell * 0.42)}px Georgia, serif`;
    ctx.fillStyle = 'rgba(5,8,20,0.75)';
    const px = geo.originX + (text.x + 0.5) * geo.cell;
    const py = geo.originY + (text.y + 0.5) * geo.cell - (1.4 - text.life) * geo.cell * 0.55;
    ctx.fillText(text.label, px + 2, py + 2);
    ctx.fillStyle = text.color;
    ctx.fillText(text.label, px, py);
  }
  ctx.globalAlpha = 1;
}

/** Full scene. `time` is seconds since load, for pulses and bobbing. */
export function drawScene(ctx, canvas, state, time) {
  const geo = mazeGeometry(canvas, state.level);
  state.geometry = geo;
  const backdrop = ctx.createLinearGradient(0, 0, 0, canvas.height);
  backdrop.addColorStop(0, '#2a1226');
  backdrop.addColorStop(1, PALETTE.night);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Soft boutique bokeh beyond the shelves
  ctx.fillStyle = 'rgba(255,205,220,0.7)';
  for (let i = 0; i < 70; i++) {
    const sx = hashCell(i, 77) * canvas.width;
    const sy = hashCell(31, i) * canvas.height;
    if (sx > geo.originX - 8 && sx < geo.originX + geo.width + 8
      && sy > geo.originY - 8 && sy < geo.originY + geo.height + 8) continue;
    ctx.globalAlpha = 0.25 + hashCell(i, i) * 0.6;
    ctx.beginPath(); ctx.arc(sx, sy, 1.5 + hashCell(i, 3) * 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Boutique floor shadow + frame
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, geo.originX - 14, geo.originY - 10, geo.width + 28, geo.height + 28, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,197,140,0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, geo.originX - 14, geo.originY - 14, geo.width + 28, geo.height + 28, 16);
  ctx.stroke();
  drawFloor(ctx, state, geo);
  drawLanternPosts(ctx, state, geo, time);
  for (const trap of state.level.traps) drawTrap(ctx, geo, trap);
  for (const coin of state.level.coins) if (!coin.taken) drawCoin(ctx, geo, coin, time);
  for (const key of state.level.keys) if (!key.taken) drawKey(ctx, geo, key, time);
  drawHedges(ctx, state, geo);
  drawExitGate(ctx, state, geo, time);
  for (const door of state.level.doors) drawDoor(ctx, state, geo, door, time);
  drawPlayer(ctx, state, geo, time);
  drawParticles(ctx, state, geo);
  drawFloatingTexts(ctx, state, geo);
  // Gentle vignette
  const vignette = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, canvas.height * 0.42,
    canvas.width / 2, canvas.height / 2, canvas.height * 0.85,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(12,3,10,0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
