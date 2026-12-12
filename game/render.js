// render.js — draws the 恋足迷宫 (Footprint Maze): a plum-and-champagne
// gallery where every motif is a foot. Collectible foot-shaped designs in
// argyle, polka-dot and lace-edge patterns, golden footprint clasps that
// open display-case doors, footprint path markers and a footprint trail
// behind the walker, snag traps, and a glowing archway crowned with a
// large footprint emblem. Explored ground is warm and lit; the rest waits
// in deep plum shadow so the whole maze always reads at a glance.

import { DIRS, cellKey } from './maze.js';
import { DOOR_COLORS } from './levels.js';
import { playerPosition } from './player.js';

export const PALETTE = {
  night: '#150814',
  floorLit: '#50294b',
  floorLitAlt: '#462244',
  floorDark: '#261226',
  floorDarkAlt: '#200f20',
  hedge: '#2e1428',
  hedgeLight: '#63304f',
  hedgeTop: '#ecca96',
  gold: '#ecca96',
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

/**
 * Foot-sole silhouette as one path, centred on origin, toes up.
 * `s` is the cell size; the print spans roughly 0.42s wide, 0.78s tall.
 * `flip` mirrors left/right foot. Fill, stroke and clip all work on it.
 * `toes` optionally overrides the five toe circles [x, y, r] (big toe
 * first) so Egyptian / Roman / Greek foot types read at a glance.
 */
const DEFAULT_TOES = [
  [0.128, -0.315, 0.06], [0.052, -0.352, 0.047], [-0.022, -0.358, 0.042],
  [-0.092, -0.342, 0.037], [-0.152, -0.308, 0.031],
];

function footPath(ctx, s, flip = 1, toes = DEFAULT_TOES) {
  const f = flip < 0 ? -1 : 1;
  ctx.beginPath();
  // Forefoot pad, leaning slightly toward the big-toe side.
  ctx.ellipse(f * s * 0.012, -s * 0.06, s * 0.155, s * 0.225, f * 0.1, 0, Math.PI * 2);
  // Heel pad.
  ctx.ellipse(-f * s * 0.008, s * 0.255, s * 0.105, s * 0.125, f * 0.06, 0, Math.PI * 2);
  // Five toes arcing over the forefoot, big toe on the inner side.
  for (const [tx, ty, tr] of toes) {
    ctx.moveTo(f * tx * s + tr * s, ty * s);
    ctx.arc(f * tx * s, ty * s, tr * s, 0, Math.PI * 2);
  }
}

/** A small filled footprint stamp, rotated, for floors, walls and trails. */
function stampFoot(ctx, px, py, s, flip, angle, style, alpha = 1) {
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  footPath(ctx, s, flip);
  ctx.fillStyle = style;
  ctx.fill();
  ctx.restore();
}

/** Plum carpet tiles; explored cells carry a faint footprint marker. */
function drawFloor(ctx, state, geo) {
  const { level, explored } = state;
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const lit = explored.has(cellKey(x, y));
      const alt = (x + y) % 2 === 0;
      ctx.fillStyle = lit ? (alt ? PALETTE.floorLit : PALETTE.floorLitAlt)
        : (alt ? PALETTE.floorDark : PALETTE.floorDarkAlt);
      ctx.fillRect(geo.originX + x * geo.cell, geo.originY + y * geo.cell, geo.cell, geo.cell);
      const { px, py } = centre(geo, x, y);
      const seed = hashCell(x, y);
      if (lit) {
        // Your own footprints where you have walked, alternating feet.
        const flip = (x + y) % 2 === 0 ? 1 : -1;
        stampFoot(ctx, px, py, geo.cell * 0.52, flip, (seed - 0.5) * 0.7,
          'rgba(247,231,200,0.20)');
      } else if (seed > 0.72) {
        // A lone print waiting in the dark, hinting the gallery beyond.
        stampFoot(ctx, px, py, geo.cell * 0.46, seed > 0.86 ? -1 : 1,
          (seed - 0.5) * 1.4, 'rgba(226,84,122,0.16)');
      } else {
        ctx.fillStyle = 'rgba(220,184,204,0.07)';
        for (const [ox, oy] of [[-0.24, -0.24], [0.24, 0.24]]) {
          ctx.beginPath();
          ctx.arc(px + ox * geo.cell, py + oy * geo.cell, geo.cell * 0.04, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  const start = centre(geo, level.start.x, level.start.y);
  ctx.strokeStyle = 'rgba(236,202,150,0.75)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(start.px, start.py, geo.cell * 0.36, 0, Math.PI * 2);
  ctx.stroke();
  stampFoot(ctx, start.px - geo.cell * 0.1, start.py + geo.cell * 0.02,
    geo.cell * 0.5, 1, -0.25, 'rgba(247,231,200,0.55)');
  stampFoot(ctx, start.px + geo.cell * 0.12, start.py - geo.cell * 0.04,
    geo.cell * 0.5, -1, 0.2, 'rgba(247,231,200,0.4)');
  ctx.fillStyle = 'rgba(247,231,200,0.95)';
  ctx.font = `700 ${Math.max(8, geo.cell * 0.19)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', start.px, start.py + geo.cell * 0.3);
}

/** Display-shelf walls: plum shelving, champagne trim, footprint studs. */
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
  // Slim shelving: walls take ~1/6 of a cell so corridors read wide and
  // open, with the carpet (not the wall) dominating each passage.
  strokeAll('rgba(0,0,0,0.5)', geo.cell * 0.2, geo.cell * 0.035);
  strokeAll(PALETTE.hedge, geo.cell * 0.17, 0);
  strokeAll(PALETTE.hedgeLight, geo.cell * 0.1, -geo.cell * 0.022);
  strokeAll(PALETTE.hedgeTop, geo.cell * 0.028, -geo.cell * 0.055);
  // Tiny golden footprints studded along the shelving, toes pointing onward.
  for (const [ax, ay, bx, by] of segments) {
    const seed = hashCell(Math.round(ax), Math.round(ay));
    if (seed < 0.42) continue;
    const mx = ax + (bx - ax) * seed;
    const my = ay + (by - ay) * seed - geo.cell * 0.015;
    const along = Math.atan2(by - ay, bx - ax) + Math.PI / 2;
    stampFoot(ctx, mx, my, geo.cell * 0.2, seed > 0.71 ? -1 : 1, along,
      seed > 0.68 ? 'rgba(247,231,200,0.9)' : 'rgba(226,84,122,0.85)');
  }
}

/** A coloured display-case door barring one corridor, footprint plate centre. */
function drawDoor(ctx, state, geo, door, time) {
  const a = centre(geo, door.a.x, door.a.y);
  const b = centre(geo, door.b.x, door.b.y);
  const mx = (a.px + b.px) / 2;
  const my = (a.py + b.py) / 2;
  const vertical = door.a.x !== door.b.x;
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
  // Footprint emblem plate where the clasp will fit.
  const pulse = 1 + Math.sin(time * 3 + door.color) * 0.07;
  ctx.fillStyle = '#2a1226';
  ctx.beginPath();
  ctx.arc(0, 0, geo.cell * 0.17 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = color.main;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  stampFoot(ctx, 0, geo.cell * 0.01, geo.cell * 0.34 * pulse, 1, 0, color.main);
  ctx.restore();
}

/** The exit: glowing archway crowned with a large footprint emblem. */
function drawExitGate(ctx, state, geo, time) {
  const { px, py } = centre(geo, state.level.exit.x, state.level.exit.y);
  const s = geo.cell;
  const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * 1.9);
  glow.addColorStop(0, `rgba(255,150,180,${0.55 * pulse})`);
  glow.addColorStop(0.55, `rgba(226,84,122,${0.25 * pulse})`);
  glow.addColorStop(1, 'rgba(226,84,122,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 1.9, py - s * 1.9, s * 3.8, s * 3.8);
  // Footprint trail leading into the arch.
  stampFoot(ctx, px - s * 0.16, py + s * 0.42, s * 0.42, 1, -0.15,
    `rgba(255,205,220,${0.5 * pulse})`);
  stampFoot(ctx, px + s * 0.14, py + s * 0.3, s * 0.42, -1, 0.12,
    `rgba(255,205,220,${0.65 * pulse})`);
  // Pillars with golden capitals.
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
  // Arch curve.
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
  // Large footprint emblem hanging in the arch, gently pulsing.
  const emblem = s * (0.62 + Math.sin(time * 2.4) * 0.03);
  ctx.save();
  ctx.shadowColor = 'rgba(255,150,180,0.9)';
  ctx.shadowBlur = s * 0.22 * pulse;
  stampFoot(ctx, px, py - s * 0.18, emblem, 1, 0, '#fdf3f7');
  ctx.restore();
  stampFoot(ctx, px, py - s * 0.18, emblem * 0.72, 1, 0, PALETTE.exitRed);
  // EXIT sign below the emblem.
  ctx.fillStyle = '#fdf3f7';
  roundRect(ctx, px - s * 0.21, py + s * 0.08, s * 0.42, s * 0.2, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitDark;
  ctx.font = `800 ${Math.max(8, s * 0.15)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', px, py + s * 0.185);
  for (let i = 0; i < 5; i++) {
    const angle = time * 1.4 + (i * Math.PI * 2) / 5;
    ctx.fillStyle = 'rgba(255,205,220,0.9)';
    ctx.beginPath();
    ctx.arc(px + Math.cos(angle) * s * 0.4, py + s * 0.1 + Math.sin(angle) * s * 0.3, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The three collectible foot types, told apart by toe lengths:
// Egyptian — toes step down like a staircase from the big toe;
// Roman — first three toes near-equal length, a level skyline;
// Greek — second toe longest, peaking above the big toe.
const FOOT_DESIGNS = [
  {
    name: 'Egyptian', body: '#c98a2d', band: '#1f6f6b', pattern: 'argyle',
    ink: 'rgba(255,240,200,0.95)',
    toes: [[0.128, -0.375, 0.062], [0.052, -0.338, 0.05], [-0.022, -0.302, 0.044],
      [-0.092, -0.27, 0.038], [-0.152, -0.242, 0.032]],
  },
  {
    name: 'Roman', body: '#7e2440', band: '#f7e7c8', pattern: 'dots',
    ink: 'rgba(253,243,247,0.95)',
    toes: [[0.128, -0.358, 0.06], [0.052, -0.362, 0.05], [-0.022, -0.358, 0.045],
      [-0.092, -0.316, 0.038], [-0.152, -0.28, 0.032]],
  },
  {
    name: 'Greek', body: '#e8e2d0', band: '#2b5ea7', pattern: 'lace',
    ink: 'rgba(43,94,167,0.85)',
    toes: [[0.128, -0.326, 0.06], [0.052, -0.388, 0.052], [-0.022, -0.346, 0.045],
      [-0.092, -0.3, 0.038], [-0.152, -0.264, 0.032]],
  },
];

/** Pattern fill clipped inside a foot silhouette, origin-centred. */
function patternFoot(ctx, s, design, flip) {
  ctx.save();
  footPath(ctx, s, flip, design.toes);
  ctx.clip();
  ctx.fillStyle = design.ink;
  if (design.pattern === 'dots') {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        ctx.beginPath();
        ctx.arc((c - 1) * s * 0.11 + (r % 2) * s * 0.05,
          -s * 0.24 + r * s * 0.14, s * 0.03, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (design.pattern === 'argyle') {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.save();
        ctx.translate((c - 0.5) * s * 0.15, -s * 0.2 + r * s * 0.17);
        ctx.rotate(Math.PI / 4);
        const d = s * 0.085;
        ctx.fillRect(-d / 2, -d / 2, d, d);
        ctx.restore();
      }
    }
  } else {
    // Lace edge: scalloped rows sweeping down the sole.
    ctx.strokeStyle = design.ink;
    ctx.lineWidth = Math.max(1.2, s * 0.022);
    for (let r = 0; r < 4; r++) {
      ctx.beginPath();
      for (let c = 0; c < 4; c++) {
        ctx.arc(-s * 0.15 + c * s * 0.1, -s * 0.18 + r * s * 0.16,
          s * 0.05, Math.PI, 0);
      }
      ctx.stroke();
    }
  }
  // Satin sheen down the arch.
  ctx.fillStyle = 'rgba(255,255,255,0.20)';
  ctx.fillRect(-s * 0.05, -s * 0.4, s * 0.04, s * 0.82);
  ctx.restore();
}

/** One collectible foot-shaped design on display, bobbing in its glow. */
function drawFootDesign(ctx, geo, coin, time) {
  const { px, py } = centre(geo, coin.x, coin.y);
  const bob = Math.sin(time * 2.8 + coin.x * 1.3 + coin.y) * geo.cell * 0.04;
  const design = FOOT_DESIGNS[Math.floor(hashCell(coin.x * 7, coin.y * 11) * FOOT_DESIGNS.length) % FOOT_DESIGNS.length];
  const flip = hashCell(coin.x * 3, coin.y * 5) > 0.5 ? -1 : 1;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.58);
  glow.addColorStop(0, 'rgba(236,202,150,0.38)');
  glow.addColorStop(1, 'rgba(236,202,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.62, py + bob - geo.cell * 0.62, geo.cell * 1.24, geo.cell * 1.24);
  // Display cushion shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(px, py + bob + geo.cell * 0.36, geo.cell * 0.24, geo.cell * 0.07, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(Math.sin(time * 1.8 + coin.x) * 0.07);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = geo.cell * 0.08;
  ctx.shadowOffsetY = geo.cell * 0.03;
  footPath(ctx, geo.cell * 1.18, flip, design.toes);
  ctx.fillStyle = design.body;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  patternFoot(ctx, geo.cell * 1.18, design, flip);
  // Heel band in the design's accent colour.
  ctx.save();
  footPath(ctx, geo.cell * 1.18, flip, design.toes);
  ctx.clip();
  ctx.fillStyle = design.band;
  ctx.fillRect(-geo.cell * 0.24, geo.cell * 0.27, geo.cell * 0.48, geo.cell * 0.12);
  ctx.restore();
  ctx.strokeStyle = 'rgba(247,231,200,0.65)';
  ctx.lineWidth = 1.4;
  footPath(ctx, geo.cell * 1.18, flip, design.toes);
  ctx.stroke();
  ctx.restore();
}

/** The rarer collectible: a golden footprint charm with a rose gem. */
function drawFootCharm(ctx, geo, coin, time) {
  const { px, py } = centre(geo, coin.x, coin.y);
  const bob = Math.sin(time * 3 + coin.x + coin.y * 1.7) * geo.cell * 0.035;
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.55);
  glow.addColorStop(0, 'rgba(255,205,220,0.45)');
  glow.addColorStop(1, 'rgba(255,205,220,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.6, py + bob - geo.cell * 0.6, geo.cell * 1.2, geo.cell * 1.2);
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(Math.sin(time * 2 + coin.y) * 0.1);
  ctx.shadowColor = 'rgba(236,202,150,0.8)';
  ctx.shadowBlur = geo.cell * 0.14;
  footPath(ctx, geo.cell * 0.92, 1);
  const gold = ctx.createLinearGradient(0, -geo.cell * 0.4, 0, geo.cell * 0.4);
  gold.addColorStop(0, '#f7e7c8');
  gold.addColorStop(0.55, '#ecca96');
  gold.addColorStop(1, '#c99a55');
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(126,36,64,0.55)';
  ctx.lineWidth = 1.4;
  footPath(ctx, geo.cell * 0.92, 1);
  ctx.stroke();
  // Engraved inner print.
  stampFoot(ctx, 0, geo.cell * 0.01, geo.cell * 0.6, 1, 0, 'rgba(126,36,64,0.35)');
  // Rose gem set in the heel.
  ctx.fillStyle = '#e2547a';
  ctx.beginPath();
  ctx.arc(0, geo.cell * 0.22, geo.cell * 0.055, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(-geo.cell * 0.02, geo.cell * 0.2, geo.cell * 0.02, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawCoin(ctx, geo, coin, time) {
  if (hashCell(coin.x * 13 + 5, coin.y * 17 + 3) > 0.22) drawFootDesign(ctx, geo, coin, time);
  else drawFootCharm(ctx, geo, coin, time);
}

/** A golden footprint clasp, gem coloured to match its case door. */
function drawKey(ctx, geo, key, time) {
  const { px, py } = centre(geo, key.x, key.y);
  const bob = Math.sin(time * 2.6 + key.x) * geo.cell * 0.05;
  const color = DOOR_COLORS[key.color];
  const glow = ctx.createRadialGradient(px, py + bob, 1, px, py + bob, geo.cell * 0.66);
  glow.addColorStop(0, color.glow);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 0.72, py + bob - geo.cell * 0.72, geo.cell * 1.44, geo.cell * 1.44);
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.rotate(-0.35 + Math.sin(time * 2.2 + key.y) * 0.08);
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = geo.cell * 0.09;
  ctx.shadowOffsetY = geo.cell * 0.03;
  footPath(ctx, geo.cell * 0.95, 1);
  const gold = ctx.createLinearGradient(0, -geo.cell * 0.4, 0, geo.cell * 0.4);
  gold.addColorStop(0, '#f7e7c8');
  gold.addColorStop(0.5, '#e8c58c');
  gold.addColorStop(1, '#bd8f4c');
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = 'rgba(90,55,20,0.6)';
  ctx.lineWidth = 1.5;
  footPath(ctx, geo.cell * 0.95, 1);
  ctx.stroke();
  stampFoot(ctx, 0, geo.cell * 0.01, geo.cell * 0.62, 1, 0, 'rgba(90,55,20,0.28)');
  // Coloured gem in the heel, matching the door it opens.
  ctx.fillStyle = color.main;
  ctx.beginPath();
  ctx.arc(0, geo.cell * 0.23, geo.cell * 0.075, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(253,243,247,0.8)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(-geo.cell * 0.025, geo.cell * 0.205, geo.cell * 0.025, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawTrap(ctx, geo, trap) {
  // A snag: jagged run lines across a faded footprint.
  const { px, py } = centre(geo, trap.x, trap.y);
  stampFoot(ctx, px, py, geo.cell * 0.8, 1, 0.15,
    trap.sprung ? 'rgba(169,138,156,0.25)' : 'rgba(255,94,122,0.22)');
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

/** Display stands at some junctions: a foot design on show under a glow. */
function drawDisplayStands(ctx, state, geo, time) {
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
    ctx.strokeStyle = '#ecca96';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py + geo.cell * 0.32);
    ctx.lineTo(px, py - geo.cell * 0.24);
    ctx.moveTo(px - geo.cell * 0.15, py - geo.cell * 0.24);
    ctx.lineTo(px + geo.cell * 0.15, py - geo.cell * 0.24);
    ctx.stroke();
    const design = FOOT_DESIGNS[Math.floor(hashCell(cell.x, cell.y) * FOOT_DESIGNS.length) % FOOT_DESIGNS.length];
    ctx.save();
    ctx.translate(px, py - geo.cell * 0.02);
    ctx.scale(0.72, 0.72);
    footPath(ctx, geo.cell, 1, design.toes);
    ctx.fillStyle = design.body;
    ctx.fill();
    patternFoot(ctx, geo.cell, design, 1);
    ctx.strokeStyle = 'rgba(247,231,200,0.6)';
    ctx.lineWidth = 1.4;
    footPath(ctx, geo.cell, 1, design.toes);
    ctx.stroke();
    ctx.restore();
  }
}

/** The collector in a plum cloak, golden foot charm glowing in hand. */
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
  glow.addColorStop(0.5, 'rgba(236,202,150,0.16)');
  glow.addColorStop(1, 'rgba(236,202,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - geo.cell * 2.6, py - geo.cell * 2.6, geo.cell * 5.2, geo.cell * 5.2);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath();
  ctx.ellipse(px, py + geo.cell * 0.36, geo.cell * 0.24, geo.cell * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();
  // Fresh footprints underfoot, alternating as she walks.
  const stepPhase = walking ? Math.sin(time * 16) : 0;
  stampFoot(ctx, px - geo.cell * 0.13, py + geo.cell * 0.38 + stepPhase * geo.cell * 0.03,
    geo.cell * 0.4, 1, -0.2, 'rgba(247,231,200,0.5)');
  stampFoot(ctx, px + geo.cell * 0.13, py + geo.cell * 0.38 - stepPhase * geo.cell * 0.03,
    geo.cell * 0.4, -1, 0.2, 'rgba(247,231,200,0.5)');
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
  // Footprint brooch on the cloak.
  stampFoot(ctx, -geo.cell * 0.02, geo.cell * 0.16, geo.cell * 0.34, 1, 0.15,
    'rgba(247,231,200,0.85)');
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
  // Arm + glowing golden foot charm on a chain.
  const swing = walking ? Math.sin(time * 16) * geo.cell * 0.04 : Math.sin(time * 2.2) * geo.cell * 0.02;
  ctx.strokeStyle = '#6d2a52';
  ctx.lineWidth = geo.cell * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.12, geo.cell * 0.02);
  ctx.lineTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.stroke();
  const lx = geo.cell * 0.4;
  const ly = geo.cell * 0.26 + swing;
  ctx.strokeStyle = '#ecca96';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.lineTo(lx, ly - geo.cell * 0.16);
  ctx.stroke();
  ctx.save();
  ctx.translate(lx, ly);
  ctx.rotate(0.3);
  ctx.shadowColor = 'rgba(255,205,220,0.9)';
  ctx.shadowBlur = geo.cell * 0.12;
  footPath(ctx, geo.cell * 0.52, 1);
  ctx.fillStyle = '#ecca96';
  ctx.fill();
  ctx.shadowBlur = 0;
  stampFoot(ctx, 0, 0, geo.cell * 0.34, 1, 0, 'rgba(126,36,64,0.45)');
  ctx.restore();
  ctx.restore();
  return { px, py };
}


/** The drifting athlete's-foot cloud: a greenish mist blob with
 *  swirl wisps, stink curls and a queasy face — funny, never gross. */
function drawCloud(ctx, geo, cloud, time) {
  const { px, py } = centre(geo, cloud.px, cloud.py);
  const cell = geo.cell;
  const bob = Math.sin(time * 2.2 + cloud.phase) * cell * 0.05;
  const fade = cloud.retreat > 0 ? Math.max(0.15, 1 - cloud.retreat / 1.2) : 1;
  ctx.save();
  ctx.globalAlpha = fade;
  // Sickly green aura so the threat reads at a glance.
  const aura = ctx.createRadialGradient(px, py + bob, cell * 0.1, px, py + bob, cell * 0.85);
  aura.addColorStop(0, 'rgba(143,212,90,0.50)');
  aura.addColorStop(1, 'rgba(143,212,90,0)');
  ctx.fillStyle = aura;
  ctx.beginPath(); ctx.arc(px, py + bob, cell * 0.85, 0, Math.PI * 2); ctx.fill();
  // Puff body: overlapping mist circles, widest in the middle.
  const puffs = [
    [-0.30, 0.10, 0.24], [-0.14, -0.10, 0.30], [0.05, -0.16, 0.34],
    [0.24, -0.06, 0.28], [0.34, 0.12, 0.21], [0.0, 0.12, 0.30],
  ];
  for (const [ox, oy, r] of puffs) {
    const wob = Math.sin(time * 3 + cloud.phase + ox * 9) * cell * 0.02;
    const grad = ctx.createRadialGradient(
      px + ox * cell, py + bob + oy * cell + wob, r * cell * 0.2,
      px + ox * cell, py + bob + oy * cell + wob, r * cell);
    grad.addColorStop(0, 'rgba(196,240,150,0.95)');
    grad.addColorStop(0.7, 'rgba(122,196,74,0.88)');
    grad.addColorStop(1, 'rgba(84,150,52,0.55)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px + ox * cell, py + bob + oy * cell + wob, r * cell, 0, Math.PI * 2);
    ctx.fill();
  }
  // Swirl wisps trailing off both sides.
  ctx.strokeStyle = 'rgba(168,224,99,0.75)';
  ctx.lineWidth = Math.max(2, cell * 0.045);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const sx = px + side * cell * 0.42;
    const sy = py + bob + cell * 0.16;
    ctx.beginPath();
    ctx.arc(sx, sy, cell * 0.11, time * 2 * side, time * 2 * side + Math.PI * 1.4);
    ctx.stroke();
  }
  // Stink curls rising from the top.
  ctx.strokeStyle = 'rgba(190,235,140,0.85)';
  ctx.lineWidth = Math.max(1.6, cell * 0.035);
  for (const ox of [-0.16, 0.02, 0.2]) {
    const sway = Math.sin(time * 2.6 + cloud.phase + ox * 14) * cell * 0.04;
    ctx.beginPath();
    ctx.moveTo(px + ox * cell, py + bob - cell * 0.38);
    ctx.quadraticCurveTo(px + ox * cell + sway + cell * 0.06, py + bob - cell * 0.52,
      px + ox * cell + sway, py + bob - cell * 0.66);
    ctx.stroke();
  }
  // Queasy face: spiral-ish eyes and a wavy mouth.
  ctx.strokeStyle = '#2e4d1c';
  ctx.lineWidth = Math.max(1.8, cell * 0.04);
  for (const ox of [-0.13, 0.13]) {
    ctx.beginPath();
    ctx.arc(px + ox * cell, py + bob - cell * 0.05, cell * 0.055, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2e4d1c';
    ctx.beginPath();
    ctx.arc(px + ox * cell, py + bob - cell * 0.05, cell * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  for (let i = 0; i <= 4; i++) {
    const mx = px + (-0.14 + i * 0.07) * cell;
    const my = py + bob + cell * 0.14 + (i % 2 === 0 ? -1 : 1) * cell * 0.03;
    if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
  }
  ctx.stroke();
  ctx.restore();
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
  // Soft gallery bokeh beyond the shelves, a few drifting footprints among it.
  for (let i = 0; i < 70; i++) {
    const sx = hashCell(i, 77) * canvas.width;
    const sy = hashCell(31, i) * canvas.height;
    if (sx > geo.originX - 8 && sx < geo.originX + geo.width + 8
      && sy > geo.originY - 8 && sy < geo.originY + geo.height + 8) continue;
    if (i % 9 === 0) {
      stampFoot(ctx, sx, sy, 26, i % 18 === 0 ? -1 : 1, hashCell(i, 9) * 1.6 - 0.8,
        'rgba(255,205,220,0.20)');
      continue;
    }
    ctx.fillStyle = 'rgba(255,205,220,0.7)';
    ctx.globalAlpha = 0.25 + hashCell(i, i) * 0.6;
    ctx.beginPath(); ctx.arc(sx, sy, 1.5 + hashCell(i, 3) * 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Gallery floor shadow + frame.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, geo.originX - 14, geo.originY - 10, geo.width + 28, geo.height + 28, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236,202,150,0.42)';
  ctx.lineWidth = 2;
  roundRect(ctx, geo.originX - 14, geo.originY - 14, geo.width + 28, geo.height + 28, 16);
  ctx.stroke();
  drawFloor(ctx, state, geo);
  drawDisplayStands(ctx, state, geo, time);
  for (const trap of state.level.traps) drawTrap(ctx, geo, trap);
  for (const coin of state.level.coins) if (!coin.taken) drawCoin(ctx, geo, coin, time);
  for (const key of state.level.keys) if (!key.taken) drawKey(ctx, geo, key, time);
  drawHedges(ctx, state, geo);
  drawExitGate(ctx, state, geo, time);
  for (const door of state.level.doors) drawDoor(ctx, state, geo, door, time);
  drawPlayer(ctx, state, geo, time);
  for (const cloud of state.clouds || []) drawCloud(ctx, geo, cloud, time);
  drawParticles(ctx, state, geo);
  drawFloatingTexts(ctx, state, geo);
  const vignette = ctx.createRadialGradient(
    canvas.width / 2, canvas.height / 2, canvas.height * 0.42,
    canvas.width / 2, canvas.height / 2, canvas.height * 0.85,
  );
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(12,3,10,0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (state.cloudFlash > 0) {
    const flash = ctx.createRadialGradient(
      canvas.width / 2, canvas.height / 2, canvas.height * 0.30,
      canvas.width / 2, canvas.height / 2, canvas.height * 0.78,
    );
    flash.addColorStop(0, 'rgba(120,200,60,0)');
    flash.addColorStop(1, `rgba(110,190,50,${0.55 * state.cloudFlash})`);
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
