// King of the Hill booth flow (DOM-free, unit tested).
//
// - Visitors join a queue by name.
// - The champion stays on until they lose; the next person in the queue challenges.
// - With nobody to challenge, the champion (or a lone visitor) plays the CPU.
// - The CPU is never a champion and never appears on the leaderboard.

export const MAX_NAME_LENGTH = 10;
export const MAX_QUEUE = 30;
export const CPU_NAME = 'CPU';

import { cooldownLeft, normalizeRules } from './rules.js';
import { expectedBoothPair } from './booth-qr.js';

export function createBooth() {
  return { champion: null, streak: 0, queue: [], current: null, blocked: [], lastPlayed: {}, lobbySkips: {}, lobbyCall: null };
}

/** Booth names are trimmed, upper-case letters/digits/space/.-_ only. */
export function normalizeName(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ._-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NAME_LENGTH);
}

/** @returns {{ok:true,name:string}|{ok:false,reason:string}} */
export function joinQueue(booth, raw, { rules = normalizeRules(), now = Date.now() } = {}) {
  const name = normalizeName(raw);
  if (!name) return { ok: false, reason: 'Enter a name' };
  if (name === CPU_NAME) return { ok: false, reason: 'That name is taken' };
  if (booth.blocked?.includes(name)) return { ok: false, reason: `${name} is blocked by the operator` };
  const wait = cooldownLeft(booth, name, rules, now);
  if (wait) return { ok: false, reason: `${name} can join again in ${wait} min` };
  const inMatch = booth.current && [booth.current.p1, booth.current.p2].includes(name);
  if (booth.champion === name || booth.queue.includes(name) || inMatch) {
    return { ok: false, reason: `${name} is already in line` };
  }
  if (booth.queue.length >= MAX_QUEUE) return { ok: false, reason: 'The line is full' };
  booth.queue.push(name);
  return { ok: true, name };
}

export function removeFromQueue(booth, name) {
  const i = booth.queue.indexOf(name);
  if (i < 0) return false;
  booth.queue.splice(i, 1);
  return true;
}

/** Move a waiting player up (-1) or down (+1) the line. */
export function moveInQueue(booth, name, dir) {
  const i = booth.queue.indexOf(name);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= booth.queue.length) return false;
  [booth.queue[i], booth.queue[j]] = [booth.queue[j], booth.queue[i]];
  return true;
}

export function blockName(booth, raw) {
  const name = normalizeName(raw);
  if (!name || name === CPU_NAME) return false;
  booth.blocked ??= [];
  if (!booth.blocked.includes(name)) booth.blocked.push(name);
  removeFromQueue(booth, name);
  if (booth.champion === name) resetChampion(booth);
  return true;
}

export function unblockName(booth, name) {
  const i = booth.blocked?.indexOf(name) ?? -1;
  if (i < 0) return false;
  booth.blocked.splice(i, 1);
  return true;
}

/** Who plays next, without changing anything. */
export function peekNextMatch(booth) {
  if (booth.current) return booth.current;
  const { champion, queue } = booth;
  if (champion && queue.length) return { p1: champion, p2: queue[0], mode: 'versus' };
  if (!champion && queue.length >= 2) return { p1: queue[0], p2: queue[1], mode: 'versus' };
  if (champion) return { p1: champion, p2: CPU_NAME, mode: 'cpu' };
  if (queue.length === 1) return { p1: queue[0], p2: CPU_NAME, mode: 'cpu' };
  return null;
}

/** Take the next players off the queue and mark the match as in progress. */
export function startNextMatch(booth) {
  if (booth.current) return booth.current;
  const next = peekNextMatch(booth);
  if (!next) return null;
  for (const name of [next.p1, next.p2]) removeFromQueue(booth, name);
  booth.current = { ...next };
  booth.lobbyCall = null;
  booth.lobbySkips ??= {};
  for (const name of [next.p1, next.p2]) delete booth.lobbySkips[name];
  return booth.current;
}

/** Put the players of an abandoned match back at the front of the line. */
export function cancelMatch(booth) {
  const m = booth.current;
  if (!m) return;
  booth.current = null;
  const back = [m.p1, m.p2].filter((n) => n !== CPU_NAME && n !== booth.champion);
  booth.queue.unshift(...back);
}

/**
 * Record the result of the current match.
 * @param winnerSide 0 (P1), 1 (P2) or -1 (draw)
 * @returns {{winner:string|null, loser:string|null, draw:boolean, streak:number, mode:string}|null}
 */
export function reportResult(booth, winnerSide, { rules = normalizeRules(), now = Date.now() } = {}) {
  const m = booth.current;
  if (!m) return null;
  booth.current = null;
  const names = [m.p1, m.p2];
  booth.lastPlayed ??= {};
  for (const n of names) if (n !== CPU_NAME) booth.lastPlayed[n] = now;
  const wasChampion = (name) => name === booth.champion;

  if (winnerSide === -1) {
    // Draw: a reigning champion keeps the crown, challengers go to the back of the line.
    if (!booth.champion) booth.champion = names.find((n) => n !== CPU_NAME) ?? null;
    return { winner: null, loser: null, draw: true, streak: booth.streak, mode: m.mode, players: names };
  }

  const winner = names[winnerSide];
  const loser = names[1 - winnerSide];
  if (winner === CPU_NAME) {
    booth.champion = null;
    booth.streak = 0;
  } else {
    booth.streak = wasChampion(winner) ? booth.streak + 1 : 1;
    booth.champion = winner;
  }
  const result = {
    winner: winner === CPU_NAME ? null : winner,
    loser: loser === CPU_NAME ? null : loser,
    draw: false,
    streak: booth.streak,
    mode: m.mode,
    players: names,
    retired: null,
  };
  // Fair play: a champion steps down after the streak limit so others get a turn.
  if (result.winner && rules.maxStreak && booth.streak >= rules.maxStreak) {
    result.retired = result.winner;
    booth.champion = null;
    booth.streak = 0;
  }
  return result;
}

/**
 * The operator disqualifies one side of the current match: the other side wins.
 * With rules.blockOnDq the cheater cannot join the line again until unblocked.
 */
export function disqualify(booth, side, opts = {}) {
  const m = booth.current;
  if (!m) return null;
  const cheater = [m.p1, m.p2][side];
  const result = reportResult(booth, 1 - side, opts);
  result.dq = cheater;
  if ((opts.rules ?? normalizeRules()).blockOnDq && cheater !== CPU_NAME) blockName(booth, cheater);
  return result;
}

export function clearQueue(booth) {
  booth.queue.length = 0;
  booth.lobbyCall = null;
}

/** Start (or keep) the 20-second READY call for the expected booth pair. */
export function ensureLobbyCall(booth, pair = expectedBoothPair(booth), now = Date.now(), seconds = 20) {
  if (!pair?.length) { booth.lobbyCall = null; return null; }
  const key = pair.join('\u0000');
  if (booth.lobbyCall?.key !== key) booth.lobbyCall = { key, pair: [...pair], deadline: now + seconds * 1000, seconds };
  return booth.lobbyCall;
}

export function lobbySecondsLeft(booth, now = Date.now()) {
  return booth.lobbyCall ? Math.max(0, Math.ceil((booth.lobbyCall.deadline - now) / 1000)) : 0;
}

/**
 * READY timeout: first miss goes to the back of the line, second miss is
 * removed. A champion who misses steps down; ready players keep their place.
 */
export function applyLobbyTimeout(booth, readyNames = [], now = Date.now()) {
  const call = booth.lobbyCall;
  if (!call || now < call.deadline) return null;
  const ready = new Set(readyNames);
  booth.lobbySkips ??= {};
  const timedOut = call.pair.filter((name) => !ready.has(name));
  const skipped = [];
  const removed = [];
  for (const name of call.pair) if (ready.has(name)) delete booth.lobbySkips[name];
  for (const name of timedOut) {
    booth.lobbySkips[name] = (booth.lobbySkips[name] ?? 0) + 1;
    const secondMiss = booth.lobbySkips[name] >= 2;
    if (booth.champion === name) { booth.champion = null; booth.streak = 0; }
    removeFromQueue(booth, name);
    if (secondMiss) { removed.push(name); delete booth.lobbySkips[name]; }
    else { booth.queue.push(name); skipped.push(name); }
  }
  booth.lobbyCall = null;
  return { timedOut, skipped, removed, pair: expectedBoothPair(booth) };
}

export function averageMatchSeconds(history = [], fallback = 120) {
  const values = history.map((h) => Number(h?.durationSeconds)).filter((n) => Number.isFinite(n) && n > 0 && n <= 600);
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : fallback;
}

/** Estimated minutes until this queue position is called. */
export function estimatedWaitMinutes(booth, queueIndex, history = [], fallbackSeconds = 120) {
  if (queueIndex < 0) return 0;
  const calledNow = booth.champion ? 1 : 2;
  const matchesAhead = queueIndex < calledNow ? 0 : booth.champion ? queueIndex : queueIndex - 1;
  return Math.ceil((matchesAhead * averageMatchSeconds(history, fallbackSeconds)) / 60);
}


export function resetChampion(booth) {
  booth.champion = null;
  booth.streak = 0;
  booth.lobbyCall = null;
}
