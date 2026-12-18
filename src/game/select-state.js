// Character select rules (DOM-free so they can be tested).

import { ROSTER } from '../core/roster.js';

export const RANDOM_ID = 'random';
/** 3 x 2 grid, FOXY in the top middle. */
export const GRID_ORDER = Object.freeze(['bolt', 'foxy', 'mimi', 'bruno', RANDOM_ID, 'noct']);
export const GRID_COLUMNS = 3;

export function createSelectState(mode, previous = null) {
  const start = (id, fallback) => {
    const i = GRID_ORDER.indexOf(id);
    return i >= 0 ? i : fallback;
  };
  return {
    mode, // 'cpu' | 'versus' | 'training'
    cursors: [start(previous?.[0], 1), start(previous?.[1], mode === 'versus' ? 2 : 0)],
    picks: [null, null],
    locked: [false, false],
  };
}

export function hoveredId(state, player) {
  return GRID_ORDER[state.cursors[player]];
}

export function moveCursor(state, player, dx, dy) {
  if (state.locked[player]) return false;
  if (state.mode !== 'versus' && player === 1) return false;
  const n = GRID_ORDER.length;
  const rows = Math.ceil(n / GRID_COLUMNS);
  let col = state.cursors[player] % GRID_COLUMNS;
  let row = Math.floor(state.cursors[player] / GRID_COLUMNS);
  col = (col + dx + GRID_COLUMNS) % GRID_COLUMNS;
  row = (row + dy + rows) % rows;
  state.cursors[player] = Math.min(n - 1, row * GRID_COLUMNS + col);
  return true;
}

export function setCursor(state, player, index) {
  if (state.locked[player]) return false;
  state.cursors[player] = index;
  return true;
}

function resolveRandom(id, rng, avoid) {
  if (id !== RANDOM_ID) return id;
  const pool = ROSTER.map((f) => f.id).filter((f) => f !== avoid);
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

/** Lock in the hovered fighter. In CPU mode, locking P1 also makes the CPU choose. */
export function lockIn(state, player, rng = Math.random) {
  if (state.locked[player]) return false;
  state.picks[player] = resolveRandom(hoveredId(state, player), rng, null);
  state.locked[player] = true;
  if (state.mode !== 'versus' && player === 0) {
    // CPU chooses a rival; Training chooses a harmless dummy. Both avoid a mirror.
    state.picks[1] = resolveRandom(RANDOM_ID, rng, state.picks[0]);
    state.cursors[1] = GRID_ORDER.indexOf(state.picks[1]);
    state.locked[1] = true;
  }
  return true;
}

export function unlock(state, player) {
  if (state.mode !== 'versus') {
    if (!state.locked[0]) return false;
    state.locked = [false, false];
    state.picks = [null, null];
    return true;
  }
  if (!state.locked[player]) return false;
  state.locked[player] = false;
  state.picks[player] = null;
  return true;
}

export function isReady(state) {
  return state.locked[0] && state.locked[1];
}
