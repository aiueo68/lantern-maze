// player.js — the lantern-bearer: grid movement with a smooth tween between
// cells, wall collision, and picking up keys, coins and thorn traps.
// tryMove reports what happened so game.js can play sounds and messages.

import { DIRS, cellKey, edgeKey } from './maze.js';

export const STEP_SECONDS = 0.13;

export function createPlayer(start) {
  return {
    x: start.x,
    y: start.y,
    fromX: start.x,
    fromY: start.y,
    tween: 1, // 1 = settled in the current cell
    facing: 'east',
    steps: 0,
    coins: 0,
    keysHeld: new Map(), // door colour index -> count
    bumpAt: 0,
    bumpDir: null,
  };
}

/** Interpolated position in cell units, for rendering. */
export function playerPosition(player) {
  const t = easeOutCubic(Math.min(1, player.tween));
  return {
    x: player.fromX + (player.x - player.fromX) * t,
    y: player.fromY + (player.y - player.fromY) * t,
  };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

export function advancePlayerTween(player, deltaSeconds) {
  if (player.tween < 1) player.tween = Math.min(1, player.tween + deltaSeconds / STEP_SECONDS);
  return player.tween >= 1;
}

export function doorOnEdge(level, ax, ay, bx, by) {
  const edge = edgeKey(ax, ay, bx, by);
  return level.doors.find((door) => door.edge === edge) || null;
}

export function holdsKeyFor(player, door) {
  return (player.keysHeld.get(door.color) || 0) > 0;
}

/**
 * Attempt one step. Returns an event object:
 * { moved, blocked: 'wall'|'locked', openedDoor, pickedKey, pickedCoin,
 *   sprungTrap, reachedExit, deadEnd }
 */
export function tryMove(level, player, dirName) {
  const dir = DIRS.find((entry) => entry.name === dirName);
  const event = { moved: false };
  if (!dir || player.tween < 1) return event;
  player.facing = dirName;
  const cell = level.cells[player.y * level.cols + player.x];
  if (cell.walls[dir.wall]) {
    event.blocked = 'wall';
    player.bumpAt = performance.now();
    player.bumpDir = dirName;
    return event;
  }
  const nx = player.x + dir.dx;
  const ny = player.y + dir.dy;
  const door = doorOnEdge(level, player.x, player.y, nx, ny);
  if (door && !door.open) {
    if (!holdsKeyFor(player, door)) {
      event.blocked = 'locked';
      event.door = door;
      player.bumpAt = performance.now();
      player.bumpDir = dirName;
      return event;
    }
    player.keysHeld.set(door.color, player.keysHeld.get(door.color) - 1);
    door.open = true;
    event.openedDoor = door;
  }
  player.fromX = player.x;
  player.fromY = player.y;
  player.x = nx;
  player.y = ny;
  player.tween = 0;
  player.steps++;
  event.moved = true;
  event.cell = { x: nx, y: ny };

  const key = level.keys.find((item) => !item.taken && item.x === nx && item.y === ny);
  if (key) {
    key.taken = true;
    player.keysHeld.set(key.color, (player.keysHeld.get(key.color) || 0) + 1);
    event.pickedKey = key;
  }
  const coin = level.coins.find((item) => !item.taken && item.x === nx && item.y === ny);
  if (coin) {
    coin.taken = true;
    player.coins++;
    event.pickedCoin = coin;
  }
  const trap = level.traps.find((item) => !item.sprung && item.x === nx && item.y === ny);
  if (trap) {
    trap.sprung = true;
    event.sprungTrap = trap;
  }
  if (nx === level.exit.x && ny === level.exit.y) event.reachedExit = true;
  const landed = level.cells[ny * level.cols + nx];
  const openings = DIRS.filter((entry) => !landed.walls[entry.wall]).length;
  if (openings === 1 && !event.reachedExit) event.deadEnd = true;
  return event;
}

/** Mark the cells around the player as explored; the map fills as you go. */
export function revealAround(level, explored, x, y, radius = 1) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const cx = x + dx;
      const cy = y + dy;
      if (cx < 0 || cy < 0 || cx >= level.cols || cy >= level.rows) continue;
      if (Math.abs(dx) + Math.abs(dy) > radius + 0.5) continue;
      explored.add(cellKey(cx, cy));
    }
  }
}
