// levels.js — the difficulty ladder: how big each maze is, how many locked
// case doors, foot designs and snag traps it holds, and time to closing.
// Every level is harder for a stated reason, never just bigger.

export const DOOR_COLORS = [
  { name: 'amber', main: '#f0a832', dark: '#9a6410', glow: 'rgba(240,168,50,0.55)' },
  { name: 'teal', main: '#2fd4c4', dark: '#128276', glow: 'rgba(47,212,196,0.55)' },
  { name: 'violet', main: '#b07fe8', dark: '#6d3fb0', glow: 'rgba(176,127,232,0.55)' },
];

// One row per level. `braid` is the share of dead ends knocked through into
// loops, plus extra interior walls opened for alternate routes: every maze
// offers several ways through, later ones loop more — but the clock is tighter.
const LEVEL_TABLE = [
  { cols: 11, rows: 8,  doors: 1, coins: 6,  traps: 2,  seconds: 88,  braid: 0.55, clouds: 1, cloudSpeed: 0.85, note: 'One amber case. Mind the drifting stink cloud.' },
  { cols: 13, rows: 9,  doors: 1, coins: 8,  traps: 4,  seconds: 102, braid: 0.60, clouds: 1, cloudSpeed: 0.95, note: 'Snags and the stink cloud cost five seconds.' },
  { cols: 15, rows: 10, doors: 2, coins: 10, traps: 5,  seconds: 120, braid: 0.65, clouds: 1, cloudSpeed: 1.05, note: 'Two cases, two footprint clasps, one stink cloud.' },
  { cols: 17, rows: 11, doors: 2, coins: 12, traps: 7,  seconds: 136, braid: 0.70, clouds: 2, cloudSpeed: 1.15, note: 'Loops everywhere. Two stink clouds drift.' },
  { cols: 19, rows: 12, doors: 3, coins: 14, traps: 9,  seconds: 155, braid: 0.75, clouds: 2, cloudSpeed: 1.3, note: 'Three clasps and two stink clouds to dodge.' },
  { cols: 21, rows: 13, doors: 3, coins: 16, traps: 12, seconds: 172, braid: 0.80, clouds: 2, cloudSpeed: 1.45, note: 'The deep gallery. The stink clouds hurry.' },
];

/** Config for a 1-based level number; past the table it keeps growing. */
export function levelConfig(level) {
  if (level <= LEVEL_TABLE.length) return { level, ...LEVEL_TABLE[level - 1] };
  const extra = level - LEVEL_TABLE.length;
  const last = LEVEL_TABLE[LEVEL_TABLE.length - 1];
  return {
    level,
    cols: last.cols + extra * 2,
    rows: last.rows + extra,
    doors: 3,
    coins: last.coins + extra * 2,
    traps: last.traps + extra * 2,
    seconds: last.seconds + extra * 12,
    braid: Math.min(0.9, last.braid + extra * 0.02),
    clouds: 2,
    cloudSpeed: Math.min(1.8, last.cloudSpeed + extra * 0.08),
    note: 'After hours. Good luck.',
  };
}

export function levelCount() {
  return LEVEL_TABLE.length;
}

/** Score for a finished run: foot designs and leftover time, minus dawdling. */
export function scoreForRun({ coins, secondsLeft, steps, parSteps }) {
  const coinPoints = coins * 50;
  const timePoints = Math.max(0, Math.round(secondsLeft)) * 10;
  const detourPenalty = Math.max(0, steps - parSteps) * 2;
  return Math.max(0, coinPoints + timePoints - detourPenalty);
}

/** "1:24" style clock text for the HUD. */
export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}
