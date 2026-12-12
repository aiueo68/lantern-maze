// render.js — draws the night garden: stone paths, hedge walls, lantern
// glow, coloured doors, the glowing red exit gate, coins, keys, thorn traps
// and the hooded lantern-bearer. Explored ground is warm and lit; the rest
// of the maze waits in blue dusk so the whole maze always reads at a glance.

import { DIRS, cellKey } from './maze.js';
import { DOOR_COLORS } from './levels.js';
import { playerPosition } from './player.js';

export const PALETTE = {
  night: '#0a0f24',
  floorLit: '#33406e',
  floorLitAlt: '#2c3862',
  floorDark: '#161d38',
  floorDarkAlt: '#131a31',
  hedge: '#0e4d3a',
  hedgeLight: '#1d7a58',
  hedgeTop: '#35a878',
  gold: '#f5c451',
  exitRed: '#e63b2e',
  exitDark: '#8f1d14',
  ink: '#eef1ff',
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
      if (hashCell(x, y) > 0.72) {
        ctx.fillStyle = lit ? 'rgba(245,196,81,0.10)' : 'rgba(160,180,255,0.06)';
        const { px, py } = centre(geo, x, y);
        ctx.beginPath();
        ctx.arc(px + (hashCell(y, x) - 0.5) * geo.cell * 0.5, py + (hashCell(x + 9, y) - 0.5) * geo.cell * 0.5, geo.cell * 0.07, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const start = centre(geo, level.start.x, level.start.y);
  ctx.strokeStyle = 'rgba(245,196,81,0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(start.px, start.py, geo.cell * 0.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(245,196,81,0.9)';
  ctx.font = `700 ${Math.max(8, geo.cell * 0.2)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('START', start.px, start.py);
}

/** Hedge walls: thick rounded strokes with a lit top edge and leaf speckle. */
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
  strokeAll('rgba(0,0,0,0.45)', geo.cell * 0.34, geo.cell * 0.06);
  strokeAll(PALETTE.hedge, geo.cell * 0.3, 0);
  strokeAll(PALETTE.hedgeLight, geo.cell * 0.19, -geo.cell * 0.035);
  strokeAll(PALETTE.hedgeTop, geo.cell * 0.07, -geo.cell * 0.085);
  ctx.fillStyle = 'rgba(120,230,180,0.5)';
  for (const [ax, ay, bx, by] of segments) {
    const seed = hashCell(Math.round(ax), Math.round(ay));
    if (seed < 0.45) continue;
    ctx.beginPath();
    ctx.arc(ax + (bx - ax) * seed, ay + (by - ay) * seed - geo.cell * 0.07, geo.cell * 0.045, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A coloured locked door barring one corridor, with its keyhole plate. */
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
    // Both leaves swung wide against the hedge, bright edges showing.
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
  ctx.fillStyle = '#10162e';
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

/** The exit: a glowing vermilion garden gate with a hanging EXIT sign. */
function drawExitGate(ctx, state, geo, time) {
  const { px, py } = centre(geo, state.level.exit.x, state.level.exit.y);
  const s = geo.cell;
  const pulse = 0.75 + Math.sin(time * 2.4) * 0.25;
  const glow = ctx.createRadialGradient(px, py, 2, px, py, s * 1.7);
  glow.addColorStop(0, `rgba(255,90,60,${0.5 * pulse})`);
  glow.addColorStop(0.55, `rgba(230,59,46,${0.22 * pulse})`);
  glow.addColorStop(1, 'rgba(230,59,46,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(px - s * 1.8, py - s * 1.8, s * 3.6, s * 3.6);
  ctx.fillStyle = PALETTE.exitDark;
  roundRect(ctx, px - s * 0.42, py - s * 0.3, s * 0.14, s * 0.78, 3);
  ctx.fill();
  roundRect(ctx, px + s * 0.28, py - s * 0.3, s * 0.14, s * 0.78, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitRed;
  roundRect(ctx, px - s * 0.52, py - s * 0.46, s * 1.04, s * 0.15, 4);
  ctx.fill();
  roundRect(ctx, px - s * 0.42, py - s * 0.24, s * 0.84, s * 0.1, 3);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  roundRect(ctx, px - s * 0.2, py - s * 0.13, s * 0.4, s * 0.2, 3);
  ctx.fill();
  ctx.fillStyle = PALETTE.exitDark;
  ctx.font = `800 ${Math.max(8, s * 0.15)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', px, py - s * 0.02);
  for (let i = 0; i < 5; i++) {
    const angle = time * 1.4 + (i * Math.PI * 2) / 5;
    ctx.fillStyle = 'rgba(255,190,90,0.85)';
    ctx.beginPath();
    ctx.arc(px + Math.cos(angle) * s * 0.42, py + s * 0.12 + Math.sin(angle) * s * 0.3, s * 0.035, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCoin(ctx, geo, coin, time) {
  const { px, py } = centre(geo, coin.x, coin.y);
  const squash = Math.abs(Math.cos(time * 3.2 + coin.x * 1.7 + coin.y));
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(0.55 + squash * 0.45, 1);
  ctx.fillStyle = '#c98f1b';
  ctx.beginPath();
  ctx.arc(0, geo.cell * 0.03, geo.cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.arc(0, 0, geo.cell * 0.17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff0bd';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, geo.cell * 0.11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawKey(ctx, geo, key, time) {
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
  ctx.rotate(-0.6);
  ctx.strokeStyle = color.main;
  ctx.lineWidth = geo.cell * 0.09;
  ctx.beginPath();
  ctx.arc(-geo.cell * 0.13, 0, geo.cell * 0.13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(geo.cell * 0.3, 0);
  ctx.stroke();
  ctx.lineWidth = geo.cell * 0.07;
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.2, 0);
  ctx.lineTo(geo.cell * 0.2, geo.cell * 0.12);
  ctx.moveTo(geo.cell * 0.3, 0);
  ctx.lineTo(geo.cell * 0.3, geo.cell * 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawTrap(ctx, geo, trap) {
  const { px, py } = centre(geo, trap.x, trap.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.globalAlpha = trap.sprung ? 0.4 : 1;
  ctx.fillStyle = trap.sprung ? '#4a4360' : '#7c3aed';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * geo.cell * 0.18 - geo.cell * 0.09, geo.cell * 0.2);
    ctx.lineTo(i * geo.cell * 0.18, -geo.cell * (i === 0 ? 0.3 : 0.2));
    ctx.lineTo(i * geo.cell * 0.18 + geo.cell * 0.09, geo.cell * 0.2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = trap.sprung ? '#6b6484' : '#c4b5fd';
  ctx.beginPath();
  ctx.arc(0, -geo.cell * 0.3, geo.cell * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Paper lanterns on posts at some junctions, purely for atmosphere. */
function drawLanternPosts(ctx, state, geo, time) {
  for (const cell of state.level.cells) {
    const openings = DIRS.filter((dir) => !cell.walls[dir.wall]).length;
    if (openings < 3 || hashCell(cell.x * 3 + 1, cell.y * 5 + 2) < 0.55) continue;
    const px = geo.originX + cell.x * geo.cell + geo.cell * 0.16;
    const py = geo.originY + cell.y * geo.cell + geo.cell * 0.16;
    const flicker = 0.8 + Math.sin(time * 5 + cell.x * 2 + cell.y) * 0.2;
    const glow = ctx.createRadialGradient(px, py, 1, px, py, geo.cell * 0.75);
    glow.addColorStop(0, `rgba(255,190,90,${0.4 * flicker})`);
    glow.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - geo.cell * 0.8, py - geo.cell * 0.8, geo.cell * 1.6, geo.cell * 1.6);
    ctx.strokeStyle = '#2a1f14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py + geo.cell * 0.2);
    ctx.lineTo(px, py - geo.cell * 0.08);
    ctx.stroke();
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.ellipse(px, py - geo.cell * 0.14, geo.cell * 0.09, geo.cell * 0.12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe3ae';
    ctx.beginPath();
    ctx.ellipse(px, py - geo.cell * 0.14, geo.cell * 0.045, geo.cell * 0.07, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** The hooded lantern-bearer, with a warm pool of light around them. */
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
  glow.addColorStop(0, 'rgba(255,196,92,0.42)');
  glow.addColorStop(0.5, 'rgba(255,170,70,0.16)');
  glow.addColorStop(1, 'rgba(255,170,70,0)');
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
  ctx.fillStyle = '#274690';
  ctx.beginPath();
  ctx.moveTo(0, -geo.cell * 0.34);
  ctx.quadraticCurveTo(geo.cell * 0.3, -geo.cell * 0.1, geo.cell * 0.26, geo.cell * 0.36);
  ctx.quadraticCurveTo(0, geo.cell * 0.46, -geo.cell * 0.26, geo.cell * 0.36);
  ctx.quadraticCurveTo(-geo.cell * 0.3, -geo.cell * 0.1, 0, -geo.cell * 0.34);
  ctx.fill();
  ctx.fillStyle = '#3560bd';
  ctx.beginPath();
  ctx.moveTo(0, -geo.cell * 0.34);
  ctx.quadraticCurveTo(geo.cell * 0.2, -geo.cell * 0.08, geo.cell * 0.16, geo.cell * 0.34);
  ctx.quadraticCurveTo(0, geo.cell * 0.4, -geo.cell * 0.16, geo.cell * 0.34);
  ctx.quadraticCurveTo(-geo.cell * 0.2, -geo.cell * 0.08, 0, -geo.cell * 0.34);
  ctx.fill();
  // Hood and face
  ctx.fillStyle = '#1c3570';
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
  // Arm + lantern
  const swing = walking ? Math.sin(time * 16) * geo.cell * 0.04 : Math.sin(time * 2.2) * geo.cell * 0.02;
  ctx.strokeStyle = '#274690';
  ctx.lineWidth = geo.cell * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.12, geo.cell * 0.02);
  ctx.lineTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.stroke();
  const lx = geo.cell * 0.38;
  const ly = geo.cell * 0.24 + swing;
  ctx.strokeStyle = '#5a3d16';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(geo.cell * 0.34, geo.cell * 0.14 + swing);
  ctx.lineTo(lx, ly - geo.cell * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#ffb347';
  roundRect(ctx, lx - geo.cell * 0.09, ly - geo.cell * 0.12, geo.cell * 0.18, geo.cell * 0.24, 4);
  ctx.fill();
  ctx.fillStyle = '#fff3cf';
  roundRect(ctx, lx - geo.cell * 0.05, ly - geo.cell * 0.08, geo.cell * 0.1, geo.cell * 0.16, 3);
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
  backdrop.addColorStop(0, '#0d1330');
  backdrop.addColorStop(1, PALETTE.night);
  ctx.fillStyle = backdrop;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Stars beyond the hedge
  ctx.fillStyle = 'rgba(220,230,255,0.7)';
  for (let i = 0; i < 70; i++) {
    const sx = hashCell(i, 77) * canvas.width;
    const sy = hashCell(31, i) * canvas.height;
    if (sx > geo.originX - 8 && sx < geo.originX + geo.width + 8
      && sy > geo.originY - 8 && sy < geo.originY + geo.height + 8) continue;
    ctx.globalAlpha = 0.25 + hashCell(i, i) * 0.6;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Garden bed shadow + frame
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  roundRect(ctx, geo.originX - 14, geo.originY - 10, geo.width + 28, geo.height + 28, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,196,81,0.35)';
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
  vignette.addColorStop(1, 'rgba(2,4,12,0.42)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}
