// cloud.js — the drifting athlete's-foot cloud: a greenish mist
// that patrols the gallery corridors. It seeps through locked display
// cases (it is, after all, a smell), so its patrol ignores doors. Touching
// it costs five seconds and a brief dizzy stun; the cloud then dissipates
// to a far corner so it can never chain-hit.

import { findPath, cellKey } from './maze.js';

export const CLOUD_PENALTY_SECONDS = 5;
export const CLOUD_STUN_SECONDS = 0.8;
export const CLOUD_INVULN_SECONDS = 2.0;

/** Cells a cloud may haunt: away from start, exit, keys and the player. */
function hauntCells(level, avoid) {
  const used = new Set([
    cellKey(level.start.x, level.start.y),
    cellKey(level.exit.x, level.exit.y),
    ...level.keys.map((key) => cellKey(key.x, key.y)),
    ...avoid.map((cell) => cellKey(cell.x, cell.y)),
  ]);
  return level.cells.filter((cell) => !used.has(cellKey(cell.x, cell.y))
    && Math.abs(cell.x - level.start.x) + Math.abs(cell.y - level.start.y) >= 6);
}

function pickHaunt(level, rng, avoid) {
  const pool = hauntCells(level, avoid);
  if (pool.length === 0) return { x: level.cols - 1, y: 0 };
  const cell = pool[Math.floor(rng() * pool.length)];
  return { x: cell.x, y: cell.y };
}

/** Spawn `count` clouds on far cells, each already drifting somewhere. */
export function spawnClouds(level, count, speed, rng = Math.random) {
  const clouds = [];
  for (let i = 0; i < count; i++) {
    const home = pickHaunt(level, rng, clouds);
    clouds.push({
      x: home.x, y: home.y,       // grid cell it is leaving / heading from
      px: home.x, py: home.y,     // smooth position in cell units
      path: [],
      speed,                       // cells per second
      phase: rng() * Math.PI * 2,  // wobble offset so clouds differ
      retreat: 0,                  // seconds left dissipating after a hit
    });
  }
  return clouds;
}

function nextWaypoint(level, cloud, rng) {
  const target = pickHaunt(level, rng, []);
  const path = findPath(level, { x: cloud.x, y: cloud.y }, target);
  cloud.path = path && path.length > 1 ? path.slice(1) : [];
}

/**
 * Drift every cloud along its patrol path. Returns true when a cloud
 * touches the player this frame (caller applies penalty + stun).
 */
export function advanceClouds(level, clouds, playerPos, delta, rng = Math.random) {
  let touched = false;
  for (const cloud of clouds) {
    if (cloud.retreat > 0) {
      cloud.retreat -= delta;
      continue;
    }
    if (cloud.path.length === 0) nextWaypoint(level, cloud, rng);
    const step = cloud.path[0];
    if (step) {
      const dx = step.x - cloud.px;
      const dy = step.y - cloud.py;
      const dist = Math.hypot(dx, dy);
      const travel = cloud.speed * delta;
      if (dist <= travel) {
        cloud.px = step.x;
        cloud.py = step.y;
        cloud.x = step.x;
        cloud.y = step.y;
        cloud.path.shift();
      } else {
        cloud.px += (dx / dist) * travel;
        cloud.py += (dy / dist) * travel;
      }
    }
    if (Math.hypot(cloud.px - playerPos.x, cloud.py - playerPos.y) < 0.55) touched = true;
  }
  return touched;
}

/** After a hit the cloud dissipates and re-forms far from the player. */
export function dissipateCloud(level, cloud, playerPos, rng = Math.random) {
  const far = hauntCells(level, [])
    .filter((cell) => Math.abs(cell.x - playerPos.x) + Math.abs(cell.y - playerPos.y) >= 8);
  const pool = far.length > 0 ? far : hauntCells(level, []);
  const cell = pool.length > 0
    ? pool[Math.floor(rng() * pool.length)]
    : { x: level.cols - 1, y: 0 };
  cloud.x = cell.x;
  cloud.y = cell.y;
  cloud.px = cell.x;
  cloud.py = cell.y;
  cloud.path = [];
  cloud.retreat = 1.2;
}

