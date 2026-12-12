// game.js — 恋足迷宫's conductor: level state, the closing-time countdown,
// keyboard and click-to-walk input, HUD updates, particles, win/lose flow,
// and deterministic ?shot= staging used to photograph the real game.

import { generateLevel, findPath, DIRS } from './maze.js';
import { levelConfig, scoreForRun, formatClock, DOOR_COLORS } from './levels.js';
import { createPlayer, tryMove, advancePlayerTween, revealAround, holdsKeyFor, playerPosition } from './player.js';
import { spawnClouds, advanceClouds, dissipateCloud, CLOUD_PENALTY_SECONDS, CLOUD_STUN_SECONDS, CLOUD_INVULN_SECONDS } from './cloud.js';
import { drawScene } from './render.js';
import { drawMinimap, exploredShare } from './minimap.js';
import { sounds, wakeAudio, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const messageBar = document.getElementById('message-bar');
const overlay = document.getElementById('overlay');

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

const state = {
  levelNumber: 1,
  config: null,
  level: null,
  player: null,
  explored: new Set(),
  secondsLeft: 0,
  phase: 'playing', // playing | won | lost
  heldDir: null,
  walkQueue: [],
  particles: [],
  floatingTexts: [],
  geometry: null,
  messageUntil: 0,
  lastTickSecond: -1,
  totalScore: 0,
  clouds: [],
  cloudFlash: 0,     // green vignette strength after a cloud hit
  stunUntil: 0,      // performance.now() until which movement is dizzy-blocked
  invulnUntil: 0,    // grace period so a cloud cannot chain-hit
  cloudHits: 0,
};

function startLevel(levelNumber, seed = baseSeed + levelNumber * 7919) {
  state.levelNumber = levelNumber;
  state.config = levelConfig(levelNumber);
  state.level = generateLevel(state.config, seed);
  state.player = createPlayer(state.level.start);
  state.explored = new Set();
  revealAround(state.level, state.explored, state.player.x, state.player.y, 1);
  state.secondsLeft = state.config.seconds;
  state.phase = 'playing';
  state.walkQueue = [];
  state.heldDir = null;
  state.particles = [];
  state.floatingTexts = [];
  state.lastTickSecond = -1;
  state.clouds = spawnClouds(state.level, state.config.clouds || 1, state.config.cloudSpeed || 1);
  state.cloudFlash = 0;
  state.stunUntil = 0;
  state.invulnUntil = 0;
  overlay.classList.remove('visible');
  showMessage(`Level ${levelNumber} — ${state.config.note}`, 3.4);
  updateHud();
}

function showMessage(text, seconds = 2.6) {
  messageBar.textContent = text;
  messageBar.style.opacity = '1';
  state.messageUntil = performance.now() + seconds * 1000;
}

function burst(x, y, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 1.6;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.7,
      life: 0.55 + Math.random() * 0.5,
      maxLife: 1,
      size: 0.05 + Math.random() * 0.07,
      color,
    });
  }
}

function floatText(x, y, label, color) {
  state.floatingTexts.push({ x, y, label, color, life: 1.4 });
}

function handleMoveEvent(event) {
  if (event.blocked === 'wall') {
    sounds.bump();
    return;
  }
  if (event.blocked === 'locked') {
    sounds.locked();
    const color = DOOR_COLORS[event.door.color];
    showMessage(`Locked case. The ${color.name} footprint clasp opens it.`);
    floatText(state.player.x, state.player.y, `${color.name} clasp?`, color.main);
    return;
  }
  if (!event.moved) return;
  sounds.step();
  revealAround(state.level, state.explored, state.player.x, state.player.y, 1);
  if (event.openedDoor) {
    const color = DOOR_COLORS[event.openedDoor.color];
    sounds.door();
    showMessage(`The ${color.name} footprint clasp clicks — the ${color.name} case swings open!`);
    burst(state.player.x, state.player.y, color.main, 22);
    floatText(state.player.x, state.player.y, 'Door open!', color.main);
  }
  if (event.pickedKey) {
    const color = DOOR_COLORS[event.pickedKey.color];
    sounds.key();
    showMessage(`You take the golden ${color.name} footprint clasp. Find the ${color.name} case.`);
    burst(state.player.x, state.player.y, color.main, 18);
    floatText(state.player.x, state.player.y, `${color.name} clasp!`, color.main);
  }
  if (event.pickedCoin) {
    sounds.coin();
    state.secondsLeft += 2;
    burst(state.player.x, state.player.y, '#f5c451', 10);
    floatText(state.player.x, state.player.y, '+2s', '#f5c451');
  }
  if (event.sprungTrap) {
    sounds.trap();
    state.secondsLeft -= 5;
    showMessage('Snagged! A run ladders across the print — five seconds gone.');
    burst(state.player.x, state.player.y, '#b07fe8', 16);
    floatText(state.player.x, state.player.y, '−5s', '#ff6b5e');
  }
  if (event.deadEnd) {
    sounds.deadEnd();
    floatText(state.player.x, state.player.y, 'dead end', '#93a3e0');
  }
  if (event.reachedExit) winLevel();
  updateHud();
}

function attemptMove(dirName) {
  if (state.phase !== 'playing') return;
  if (performance.now() < state.stunUntil) return; // still dizzy from the cloud
  handleMoveEvent(tryMove(state.level, state.player, dirName));
}

function cloudHit() {
  const now = performance.now();
  if (now < state.invulnUntil || state.phase !== 'playing') return;
  state.invulnUntil = now + CLOUD_INVULN_SECONDS * 1000;
  state.stunUntil = now + CLOUD_STUN_SECONDS * 1000;
  state.cloudFlash = 1;
  state.cloudHits++;
  state.secondsLeft -= CLOUD_PENALTY_SECONDS;
  state.walkQueue = [];
  sounds.cloud();
  showMessage('The athlete\'s-foot cloud catches you — five seconds gone, head spinning!');
  burst(state.player.x, state.player.y, '#8fd45a', 20);
  floatText(state.player.x, state.player.y, '−5s stink!', '#a8e063');
  const pos = playerPosition(state.player);
  for (const cloud of state.clouds) {
    if (Math.hypot(cloud.px - pos.x, cloud.py - pos.y) < 1.2) dissipateCloud(state.level, cloud, pos);
  }
  updateHud();
}

function currentScore() {
  if (state.phase === 'won') return state.totalScore; // already banked by winLevel
  return state.totalScore + scoreForRun({
    coins: state.player.coins,
    secondsLeft: state.secondsLeft,
    steps: state.player.steps,
    parSteps: state.level.solution.length - 1,
  });
}

function winLevel() {
  state.phase = 'won';
  sounds.win();
  burst(state.level.exit.x, state.level.exit.y, '#f5c451', 42);
  burst(state.level.exit.x, state.level.exit.y, '#ff6b5e', 30);
  const gained = scoreForRun({
    coins: state.player.coins,
    secondsLeft: state.secondsLeft,
    steps: state.player.steps,
    parSteps: state.level.solution.length - 1,
  });
  state.totalScore += gained;
  const exploredPercent = Math.round(exploredShare(state.level, state.explored) * 100);
  document.getElementById('overlay-title').textContent = '👣 Through the archway!';
  document.getElementById('overlay-text').textContent =
    `Level ${state.levelNumber} cleared with ${formatClock(state.secondsLeft)} before closing. `
    + `The gallery deepens — level ${state.levelNumber + 1}: ${levelConfig(state.levelNumber + 1).note.toLowerCase()}`;
  document.getElementById('overlay-stats').innerHTML = [
    [`${formatClock(state.config.seconds - state.secondsLeft)}`, 'Time'],
    [String(state.player.steps), 'Steps'],
    [`${state.player.coins}/${state.level.coins.length}`, 'Foot types'],
    [`${exploredPercent}%`, 'Map filled'],
    [String(gained), 'Score'],
  ].map(([value, label]) => `<div class="stat-block"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`).join('');
  document.getElementById('overlay-button').textContent = `Level ${state.levelNumber + 1} →`;
  setTimeout(() => overlay.classList.add('visible'), 650);
  updateHud();
}

function loseLevel() {
  state.phase = 'lost';
  sounds.lose();
  document.getElementById('overlay-title').textContent = '🌙 The gallery closed';
  document.getElementById('overlay-text').textContent =
    `Closing time catches you ${state.level.solution.length - 1 - state.player.steps > 0 ? 'short of the archway' : 'at the archway'}. `
    + 'The map remembers every path you walked — try the route again.';
  document.getElementById('overlay-stats').innerHTML = [
    [String(state.player.steps), 'Steps'],
    [`${state.player.coins}/${state.level.coins.length}`, 'Foot types'],
    [`${Math.round(exploredShare(state.level, state.explored) * 100)}%`, 'Map filled'],
  ].map(([value, label]) => `<div class="stat-block"><div class="stat-value">${value}</div><div class="stat-label">${label}</div></div>`).join('');
  document.getElementById('overlay-button').textContent = 'Relight & retry';
  overlay.classList.add('visible');
  updateHud();
}

function updateHud() {
  document.getElementById('hud-level').textContent = String(state.levelNumber);
  const timeEl = document.getElementById('hud-time');
  timeEl.textContent = formatClock(state.secondsLeft);
  timeEl.classList.toggle('danger', state.secondsLeft <= 15 && state.phase === 'playing');
  document.getElementById('hud-steps').textContent =
    `${state.player.steps}/${state.level.solution.length - 1}`;
  document.getElementById('hud-coins').textContent = `${state.player.coins} · ${currentScore()}`;
  const keysRow = document.getElementById('keys-row');
  const held = [...state.player.keysHeld.entries()].filter(([, count]) => count > 0);
  if (held.length === 0) {
    const remaining = state.level.doors.filter((door) => !door.open).length;
    keysRow.innerHTML = remaining > 0
      ? '<span id="keys-empty">No footprint clasp yet — follow the coloured glow.</span>'
      : '<span id="keys-empty">Every case is open. Follow the footprints to the archway!</span>';
  } else {
    keysRow.innerHTML = held.map(([colorIndex, count]) => {
      const color = DOOR_COLORS[colorIndex];
      return `<span class="key-chip" style="border-color:${color.main};color:${color.main}">`
        + `<span class="key-dot" style="background:${color.main}"></span>${color.name} footprint clasp${count > 1 ? ` ×${count}` : ''}</span>`;
    }).join('');
  }
  document.getElementById('minimap-percent').textContent =
    `${Math.round(exploredShare(state.level, state.explored) * 100)}% explored`;
}

/** Click-to-walk: route around walls and doors we cannot yet open. */
function queueWalkTo(targetX, targetY) {
  const blocked = new Set(
    state.level.doors
      .filter((door) => !door.open && !holdsKeyFor(state.player, door))
      .map((door) => door.edge),
  );
  const path = findPath(state.level, { x: state.player.x, y: state.player.y }, { x: targetX, y: targetY }, blocked);
  if (!path || path.length < 2) {
    if (targetX === state.level.exit.x && targetY === state.level.exit.y) {
      showMessage('The archway is sealed behind a locked case. Fetch its footprint clasp first.');
    }
    return;
  }
  state.walkQueue = [];
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    state.walkQueue.push(DIRS.find((dir) => dir.dx === dx && dir.dy === dy).name);
  }
}

const KEY_DIRS = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

window.addEventListener('keydown', (event) => {
  wakeAudio();
  if (KEY_DIRS[event.code]) {
    event.preventDefault();
    state.walkQueue = [];
    state.heldDir = KEY_DIRS[event.code];
    attemptMove(state.heldDir);
  } else if (event.code === 'KeyR') {
    startLevel(state.levelNumber);
  } else if (event.code === 'KeyM') {
    toggleMute();
  } else if ((event.code === 'Enter' || event.code === 'Space') && state.phase !== 'playing') {
    event.preventDefault();
    overlayAction();
  }
});
window.addEventListener('keyup', (event) => {
  if (KEY_DIRS[event.code] === state.heldDir) state.heldDir = null;
});

canvas.addEventListener('click', (event) => {
  wakeAudio();
  if (state.phase !== 'playing' || !state.geometry) return;
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (canvas.width / rect.width);
  const py = (event.clientY - rect.top) * (canvas.height / rect.height);
  const geo = state.geometry;
  const cellX = Math.floor((px - geo.originX) / geo.cell);
  const cellY = Math.floor((py - geo.originY) / geo.cell);
  if (cellX < 0 || cellY < 0 || cellX >= state.level.cols || cellY >= state.level.rows) return;
  queueWalkTo(cellX, cellY);
});

function overlayAction() {
  wakeAudio();
  if (state.phase === 'won') startLevel(state.levelNumber + 1);
  else if (state.phase === 'lost') startLevel(state.levelNumber);
}
document.getElementById('overlay-button').addEventListener('click', overlayAction);
document.getElementById('restart-button').addEventListener('click', () => { wakeAudio(); startLevel(state.levelNumber); });

function toggleMute() {
  setMuted(!isMuted());
  document.getElementById('mute-button').textContent = isMuted() ? '🔇 Sound off' : '🔊 Sound on';
}
document.getElementById('mute-button').addEventListener('click', () => { wakeAudio(); toggleMute(); });

let lastFrame = performance.now();
function frame(now) {
  const delta = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const settled = advancePlayerTween(state.player, delta);
  if (state.phase === 'playing') {
    state.secondsLeft -= delta;
    const wholeSecond = Math.ceil(state.secondsLeft);
    if (wholeSecond <= 10 && wholeSecond > 0 && wholeSecond !== state.lastTickSecond) {
      state.lastTickSecond = wholeSecond;
      sounds.tick();
    }
    if (state.secondsLeft <= 0) {
      state.secondsLeft = 0;
      loseLevel();
    }
    if (advanceClouds(state.level, state.clouds, playerPosition(state.player), delta)) cloudHit();
    if (settled && state.phase === 'playing') {
      if (state.walkQueue.length > 0) attemptMove(state.walkQueue.shift());
      else if (state.heldDir) attemptMove(state.heldDir);
    }
    updateHud();
  }
  for (const particle of state.particles) {
    particle.life -= delta;
    particle.x += particle.vx * delta;
    particle.y += particle.vy * delta;
    particle.vy += 2.2 * delta;
  }
  state.particles = state.particles.filter((particle) => particle.life > 0);
  state.cloudFlash = Math.max(0, state.cloudFlash - delta * 1.4);
  for (const text of state.floatingTexts) text.life -= delta;
  state.floatingTexts = state.floatingTexts.filter((text) => text.life > 0);
  if (now > state.messageUntil) messageBar.style.opacity = '0';
  drawScene(ctx, canvas, state, now / 1000);
  drawMinimap(minimapCtx, minimapCanvas, state);
  requestAnimationFrame(frame);
}

// ---- Screenshot staging -------------------------------------------------
// ?shot=cover|key|hard|win plays the real game forward with the real move
// rules (fetching keys, opening doors, springing nothing it shouldn't) and
// freezes on a representative moment, so screenshots are honest renders.

function walkPathInstantly(path) {
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    const dir = DIRS.find((entry) => entry.dx === dx && entry.dy === dy);
    state.player.tween = 1;
    const event = tryMove(state.level, state.player, dir.name);
    state.player.tween = 1;
    state.player.fromX = state.player.x;
    state.player.fromY = state.player.y;
    revealAround(state.level, state.explored, state.player.x, state.player.y, 1);
    if (event.pickedCoin) state.secondsLeft += 2;
    if (event.sprungTrap) state.secondsLeft -= 5;
    state.secondsLeft -= 0.85; // a human pace: most of a second per step
  }
}

function routeTo(target, { throughDoors = true } = {}) {
  const blocked = new Set(
    state.level.doors
      .filter((door) => !door.open && !(throughDoors && holdsKeyFor(state.player, door)))
      .map((door) => door.edge),
  );
  return findPath(state.level, { x: state.player.x, y: state.player.y }, target, blocked);
}

function fetchKeyAndOpenDoor(doorIndex) {
  const key = state.level.keys[doorIndex];
  const toKey = routeTo({ x: key.x, y: key.y });
  if (toKey) walkPathInstantly(toKey);
  const door = state.level.doors[doorIndex];
  const beyond = routeTo(door.b);
  if (beyond) walkPathInstantly(beyond);
}

// Park the first cloud a few explored cells from the player, drifting away,
// so the honest screenshot shows the enemy the player is dodging.
function stageCloudNearPlayer() {
  const cloud = state.clouds[0];
  if (!cloud) return;
  const candidates = state.level.cells.filter((cell) => {
    const d = Math.abs(cell.x - state.player.x) + Math.abs(cell.y - state.player.y);
    return d >= 2 && d <= 4 && state.explored.has(`${cell.x},${cell.y}`);
  });
  const spot = candidates[Math.floor(candidates.length / 2)] || { x: state.player.x + 2, y: state.player.y };
  cloud.x = spot.x; cloud.y = spot.y; cloud.px = spot.x; cloud.py = spot.y;
  cloud.retreat = 0;
  cloud.path = [];
  const path = findPath(state.level, spot, state.level.exit);
  if (path && path.length > 1) cloud.path = path.slice(1);
}

function stageShot(kind) {
  if (kind === 'cover') {
    startLevel(3);
    fetchKeyAndOpenDoor(0);
    const key = state.level.keys[1];
    const towardKey = routeTo({ x: key.x, y: key.y });
    if (towardKey) walkPathInstantly(towardKey.slice(0, Math.ceil(towardKey.length * 0.75)));
    stageCloudNearPlayer();
    showMessage('Teal clasp ahead — and the stink cloud drifts between you and the case!', 60);
  } else if (kind === 'key') {
    startLevel(4, baseSeed + 733103);
    const key = state.level.keys[0];
    const toKey = routeTo({ x: key.x, y: key.y });
    if (toKey) walkPathInstantly(toKey);
    const door = state.level.doors[0];
    const toDoorstep = routeTo(door.a);
    if (toDoorstep) walkPathInstantly(toDoorstep);
    const throughDoor = routeTo(door.b);
    if (throughDoor && throughDoor.length > 1) walkPathInstantly(throughDoor.slice(0, 2));
    burst(state.player.x, state.player.y, DOOR_COLORS[0].main, 26);
    floatText(state.player.x, state.player.y, 'amber door open!', DOOR_COLORS[0].main);
    state.floatingTexts[state.floatingTexts.length - 1].life = 0.85; // already risen clear of the door
    showMessage('The amber footprint clasp clicks — the amber case swings open!', 60);
  } else if (kind === 'hard') {
    startLevel(6);
    fetchKeyAndOpenDoor(0);
    fetchKeyAndOpenDoor(1);
    const key = state.level.keys[2];
    const towardKey = routeTo({ x: key.x, y: key.y });
    if (towardKey) walkPathInstantly(towardKey.slice(0, Math.ceil(towardKey.length * 0.85)));
    state.secondsLeft = 14;
    stageCloudNearPlayer();
    showMessage('Fourteen seconds — violet clasp ahead, stink clouds closing in!', 60);
  } else if (kind === 'win') {
    startLevel(2);
    fetchKeyAndOpenDoor(0);
    const toExit = routeTo(state.level.exit);
    if (toExit) walkPathInstantly(toExit);
    state.secondsLeft = Math.max(23, state.secondsLeft);
    winLevel();
    overlay.classList.add('visible');
    showMessage('Through the footprint archway!', 60);
  }
  state.player.tween = 1;
  updateHud();
  drawScene(ctx, canvas, state, 12.5);
  drawMinimap(minimapCtx, minimapCanvas, state);
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot);
} else {
  startLevel(Math.max(1, Number(params.get('level')) || 1));
}
requestAnimationFrame(frame);

// A small handle for automated play-testing in a headless browser.
window.footprintMaze = { state, startLevel, attemptMove, queueWalkTo };
