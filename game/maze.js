// maze.js — procedural maze generation and route-finding.
// A recursive-backtracker carves a perfect maze, a braid pass knocks some
// dead ends into loops, then keys, locked doors, coins and thorn traps are
// placed so the level is always solvable: each door sits on the true route
// and its key waits in the region before that door.

export const DIRS = [
  { name: 'north', dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { name: 'east', dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { name: 'south', dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { name: 'west', dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function cellKey(x, y) {
  return `${x},${y}`;
}

export function edgeKey(ax, ay, bx, by) {
  return ax < bx || (ax === bx && ay < by) ? `${ax},${ay}|${bx},${by}` : `${bx},${by}|${ax},${ay}`;
}

/** Deterministic RNG so a seed always grows the same garden. */
export function seededRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled(list, rng) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/** Carve a maze: every cell starts walled, the backtracker knocks walls down. */
export function carveMaze(cols, rows, rng) {
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, visited: false });
    }
  }
  const at = (x, y) => cells[y * cols + x];
  const stack = [at(0, 0)];
  at(0, 0).visited = true;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = DIRS
      .map((dir) => ({ dir, next: inside(cols, rows, current.x + dir.dx, current.y + dir.dy) ? at(current.x + dir.dx, current.y + dir.dy) : null }))
      .filter((option) => option.next && !option.next.visited);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const { dir, next } = options[Math.floor(rng() * options.length)];
    current.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.visited = true;
    stack.push(next);
  }
  return cells;
}

export function inside(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

/**
 * Knock through some dead-end walls so later mazes loop instead of trap.
 * A loop may only join cells of the same door-region: a shortcut across a
 * locked door would let the player stroll around it and waste the key.
 */
export function braidMaze(cells, cols, rows, braidShare, rng, regionOf = null) {
  const at = (x, y) => cells[y * cols + x];
  const sameRegion = (cell, dir) => !regionOf
    || regionOf.get(cellKey(cell.x, cell.y)) === regionOf.get(cellKey(cell.x + dir.dx, cell.y + dir.dy));
  // Pass 1: knock through most dead ends so they become loops, not traps.
  for (const cell of shuffled(cells, rng)) {
    const open = DIRS.filter((dir) => !cell.walls[dir.wall]);
    if (open.length !== 1 || rng() > braidShare) continue;
    const closed = DIRS.filter((dir) => cell.walls[dir.wall]
      && inside(cols, rows, cell.x + dir.dx, cell.y + dir.dy)
      && sameRegion(cell, dir));
    if (closed.length === 0) continue;
    const dir = closed[Math.floor(rng() * closed.length)];
    cell.walls[dir.wall] = false;
    at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
  }
  // Pass 2: open extra interior walls anywhere (same door-region only) so
  // the gallery has several genuine routes, not one true path with spurs.
  // Each interior wall is considered once (east/south) to keep odds honest.
  const loopShare = braidShare * 0.38;
  for (const cell of shuffled(cells, rng)) {
    for (const dir of DIRS) {
      if (dir.name !== 'east' && dir.name !== 'south') continue;
      if (!cell.walls[dir.wall]) continue;
      if (!inside(cols, rows, cell.x + dir.dx, cell.y + dir.dy)) continue;
      if (!sameRegion(cell, dir)) continue;
      if (rng() > loopShare) continue;
      cell.walls[dir.wall] = false;
      at(cell.x + dir.dx, cell.y + dir.dy).walls[dir.opposite] = false;
    }
  }
}

/**
 * Breadth-first route between two cells. `blockedEdges` is a Set of edgeKey
 * strings the route may not cross (locked doors). Returns cells or null.
 */
export function findPath(maze, from, to, blockedEdges = new Set()) {
  const { cols, rows, cells } = maze;
  const at = (x, y) => cells[y * cols + x];
  const cameFrom = new Map([[cellKey(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    if (current.x === to.x && current.y === to.y) break;
    for (const dir of DIRS) {
      if (at(current.x, current.y).walls[dir.wall]) continue;
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (!inside(cols, rows, nx, ny)) continue;
      if (blockedEdges.has(edgeKey(current.x, current.y, nx, ny))) continue;
      const key = cellKey(nx, ny);
      if (cameFrom.has(key)) continue;
      cameFrom.set(key, current);
      queue.push({ x: nx, y: ny });
    }
  }
  if (!cameFrom.has(cellKey(to.x, to.y))) return null;
  const path = [];
  let step = { x: to.x, y: to.y };
  while (step) {
    path.push(step);
    step = cameFrom.get(cellKey(step.x, step.y));
  }
  return path.reverse();
}

/** Every cell reachable from `from` without crossing a blocked edge. */
export function reachableCells(maze, from, blockedEdges = new Set()) {
  const { cols, rows, cells } = maze;
  const at = (x, y) => cells[y * cols + x];
  const seen = new Set([cellKey(from.x, from.y)]);
  const queue = [from];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const dir of DIRS) {
      if (at(current.x, current.y).walls[dir.wall]) continue;
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (!inside(cols, rows, nx, ny)) continue;
      if (blockedEdges.has(edgeKey(current.x, current.y, nx, ny))) continue;
      const key = cellKey(nx, ny);
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

function openDegree(cell) {
  return DIRS.filter((dir) => !cell.walls[dir.wall]).length;
}

/**
 * Place doors on the true route and each key in the region before its door,
 * preferring dead ends so fetching a key is a real detour. Coins reward
 * exploring side branches; thorn traps punish the obvious corridor.
 */
export function placeItems(maze, config, rng) {
  const { cols, rows, cells } = maze;
  const at = (x, y) => cells[y * cols + x];
  const start = { x: 0, y: 0 };
  const exit = { x: cols - 1, y: rows - 1 };
  const solution = findPath(maze, start, exit);
  const doors = [];
  const keys = [];
  const usedCells = new Set([cellKey(start.x, start.y), cellKey(exit.x, exit.y)]);

  // Doors stand on the true route of the still-unbraided tree maze, where
  // every crossing is the only way through; braiding afterwards respects
  // the regions these doors cut, so no loop ever bypasses a lock.
  for (let i = 0; i < config.doors; i++) {
    const fraction = (i + 1) / (config.doors + 1);
    let index = Math.min(solution.length - 3, Math.max(2, Math.floor(solution.length * fraction)));
    while (index < solution.length - 2
      && doors.some((door) => door.edge === edgeKey(solution[index].x, solution[index].y, solution[index + 1].x, solution[index + 1].y))) {
      index++;
    }
    const a = solution[index];
    const b = solution[index + 1];
    doors.push({ color: i, edge: edgeKey(a.x, a.y, b.x, b.y), a: { ...a }, b: { ...b }, open: false });
  }

  for (let i = 0; i < doors.length; i++) {
    // Region reachable once earlier doors are open but this one is still shut.
    const blocked = new Set(doors.slice(i).map((door) => door.edge));
    const region = reachableCells(maze, start, blocked);
    const onRoute = new Set(solution.map((cell) => cellKey(cell.x, cell.y)));
    const candidates = [...region]
      .map((key) => key.split(',').map(Number))
      .map(([x, y]) => at(x, y))
      .filter((cell) => !usedCells.has(cellKey(cell.x, cell.y)));
    const deadEnds = candidates.filter((cell) => openDegree(cell) === 1 && !onRoute.has(cellKey(cell.x, cell.y)));
    const sideBranches = candidates.filter((cell) => !onRoute.has(cellKey(cell.x, cell.y)));
    const pool = deadEnds.length > 0 ? deadEnds
      : (sideBranches.length > 0 ? sideBranches
        : (candidates.length > 0 ? candidates : [at(start.x, start.y)]));
    // Farthest candidates first, with a little randomness among the far ones.
    const distance = (cell) => Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y);
    pool.sort((p, q) => distance(q) - distance(p));
    const pickFrom = pool.slice(0, Math.max(1, Math.ceil(pool.length / 3)));
    const chosen = pickFrom[Math.floor(rng() * pickFrom.length)];
    keys.push({ color: i, x: chosen.x, y: chosen.y, taken: false });
    usedCells.add(cellKey(chosen.x, chosen.y));
  }

  const freeCells = shuffled(cells.filter((cell) => !usedCells.has(cellKey(cell.x, cell.y))), rng);
  const coins = freeCells.slice(0, config.coins)
    .map((cell) => ({ x: cell.x, y: cell.y, taken: false }));
  for (const coin of coins) usedCells.add(cellKey(coin.x, coin.y));

  const routeCells = new Set(solution.map((cell) => cellKey(cell.x, cell.y)));
  const trapPool = shuffled(
    cells.filter((cell) => !usedCells.has(cellKey(cell.x, cell.y))),
    rng,
  ).sort((p, q) => Number(routeCells.has(cellKey(q.x, q.y))) - Number(routeCells.has(cellKey(p.x, p.y))));
  const traps = trapPool.slice(0, config.traps)
    .map((cell) => ({ x: cell.x, y: cell.y, sprung: false }));

  return { start, exit, solution, doors, keys, coins, traps };
}

/** Which side of the locked doors each cell lies on, for safe braiding. */
export function doorRegions(maze, doors) {
  const blocked = new Set(doors.map((door) => door.edge));
  const regionOf = new Map();
  let region = 0;
  for (const cell of maze.cells) {
    if (regionOf.has(cellKey(cell.x, cell.y))) continue;
    for (const key of reachableCells(maze, cell, blocked)) regionOf.set(key, region);
    region++;
  }
  return regionOf;
}

/** Build one complete level: carved, stocked, braided, guaranteed solvable. */
export function generateLevel(config, seed) {
  const rng = seededRng(seed);
  const cells = carveMaze(config.cols, config.rows, rng);
  const maze = { cols: config.cols, rows: config.rows, cells };
  const items = placeItems(maze, config, rng);
  braidMaze(cells, config.cols, config.rows, config.braid, rng, doorRegions(maze, items.doors));
  items.solution = findPath(maze, items.start, items.exit);
  return { ...maze, ...items, seed };
}
