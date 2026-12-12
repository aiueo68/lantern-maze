// minimap.js — the explorer's map in the sidebar. It starts as blank dusk
// and fills in cell by cell as the lantern-bearer walks: explored paths in
// warm stone, hedge walls in green, the red gate, keys and doors once seen,
// and a gold dot for the player. The percentage is the "map that fills".

import { cellKey } from './maze.js';
import { DOOR_COLORS } from './levels.js';

export function exploredShare(level, explored) {
  return explored.size / (level.cols * level.rows);
}

export function drawMinimap(ctx, canvas, state) {
  const { level, explored, player } = state;
  const pad = 8;
  const cell = Math.min((canvas.width - pad * 2) / level.cols, (canvas.height - pad * 2) / level.rows);
  const originX = (canvas.width - cell * level.cols) / 2;
  const originY = (canvas.height - cell * level.rows) / 2;
  ctx.fillStyle = '#0d1330';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let y = 0; y < level.rows; y++) {
    for (let x = 0; x < level.cols; x++) {
      const seen = explored.has(cellKey(x, y));
      ctx.fillStyle = seen ? '#3d4c86' : '#182040';
      ctx.fillRect(originX + x * cell, originY + y * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  // Hedge walls, only where the neighbouring ground has been explored.
  ctx.strokeStyle = '#2fae7d';
  ctx.lineWidth = Math.max(1.6, cell * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (const cellInfo of level.cells) {
    if (!explored.has(cellKey(cellInfo.x, cellInfo.y))) continue;
    const x0 = originX + cellInfo.x * cell;
    const y0 = originY + cellInfo.y * cell;
    if (cellInfo.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (cellInfo.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    if (cellInfo.walls.s) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    if (cellInfo.walls.e) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
  }
  ctx.stroke();
  const dot = (x, y, color, radius) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(originX + (x + 0.5) * cell, originY + (y + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const coin of level.coins) {
    if (!coin.taken && explored.has(cellKey(coin.x, coin.y))) dot(coin.x, coin.y, '#f5c451', cell * 0.16);
  }
  for (const key of level.keys) {
    if (!key.taken && explored.has(cellKey(key.x, key.y))) {
      dot(key.x, key.y, DOOR_COLORS[key.color].main, cell * 0.3);
      dot(key.x, key.y, '#10162e', cell * 0.13);
    }
  }
  for (const door of level.doors) {
    if (door.open) continue;
    const seen = explored.has(cellKey(door.a.x, door.a.y)) || explored.has(cellKey(door.b.x, door.b.y));
    if (!seen) continue;
    const mx = originX + ((door.a.x + door.b.x) / 2 + 0.5) * cell;
    const my = originY + ((door.a.y + door.b.y) / 2 + 0.5) * cell;
    ctx.fillStyle = DOOR_COLORS[door.color].main;
    const size = cell * 0.52;
    ctx.fillRect(mx - size / 2, my - size / 2, size, size);
  }
  // The gate is always marked: it is worth finding, and the map is honest.
  const exitX = originX + (level.exit.x + 0.5) * cell;
  const exitY = originY + (level.exit.y + 0.5) * cell;
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath();
  ctx.arc(exitX, exitY, cell * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9a0';
  ctx.font = `800 ${Math.max(8, cell * 0.62)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', exitX, exitY + cell * 0.85);
  // Player: gold dot with a white ring.
  dot(player.x, player.y, '#ffffff', cell * 0.4);
  dot(player.x, player.y, '#f5c451', cell * 0.3);
}
