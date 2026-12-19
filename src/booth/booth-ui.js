// DOM side of the booth: queue screen, leaderboard screen, operator actions.
// Rules live in booth-session.js / leaderboard.js; this file only renders and saves.

import { getFighterDef, portraitUrl } from '../core/roster.js';
import {
  CPU_NAME,
  blockName,
  cancelMatch,
  disqualify,
  moveInQueue,
  unblockName,
  clearQueue,
  createBooth,
  joinQueue,
  peekNextMatch,
  removeFromQueue,
  reportResult,
  resetChampion,
  startNextMatch,
  applyLobbyTimeout,
  ensureLobbyCall,
  estimatedWaitMinutes,
  lobbySecondsLeft,
} from './booth-session.js';
import { createLeaderboard, leaderboardToCsv, playerAccuracy, rankPlayers, recordResult, removeBoardEntry } from './leaderboard.js';
import { accuracy } from '../core/match.js';
import { loadBoothData, saveBoothData } from './storage.js';
import { normalizeRules } from './rules.js';
import { addHistory } from './history.js';
import { claimBoothResult, expectedBoothPair } from './booth-qr.js';

const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export class BoothUI {
  constructor(doc, { sfx }) {
    this.doc = doc;
    this.sfx = sfx;
    const saved = loadBoothData();
    this.booth = { ...createBooth(), ...(saved?.booth ?? {}) };
    this.booth.current = null; // a match never survives a reload
    this.booth.blocked ??= [];
    this.booth.lastPlayed ??= {};
    this.booth.lobbySkips ??= {};
    this.booth.lobbyCall = null; // a READY call never survives a reload
    this.matchStartedAt = null;
    this.rules = normalizeRules(saved?.rules);
    this.history = Array.isArray(saved?.history) ? saved.history : [];
    this.board = saved?.board?.players ? saved.board : createLeaderboard();
    this.fighters = saved?.fighters ?? {}; // last fighter per name, for faces
    this.el = {
      champFace: doc.getElementById('champ-face'),
      champName: doc.getElementById('champ-name'),
      champStreak: doc.getElementById('champ-streak'),
      next: doc.getElementById('next-match'),
      start: doc.getElementById('booth-start'),
      localFallback: doc.getElementById('booth-local-fallback'),
      form: doc.getElementById('join-form'),
      input: doc.getElementById('join-name'),
      msg: doc.getElementById('join-msg'),
      list: doc.getElementById('queue-list'),
      count: doc.getElementById('queue-count'),
      boardBody: doc.getElementById('board-body'),
      boardEmpty: doc.getElementById('board-empty'),
      resetBoard: doc.getElementById('op-reset-board'),
      qr: doc.getElementById('booth-qr'),
      roomCode: doc.getElementById('booth-room-code'),
      roomStatus: doc.getElementById('booth-room-status'),
      serverNote: doc.getElementById('booth-server-note'),
    };
    this.joinResult = null;
    this.recordedResults = new Set();
    this.el.form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.join(this.el.input.value);
    });
  }

  save() {
    saveBoothData({
      booth: { ...this.booth, current: null },
      board: this.board,
      fighters: this.fighters,
      rules: this.rules,
      history: this.history,
    });
    this.onChange?.();
  }

  saveAndRender() {
    this.save();
    this.render();
  }

  join(raw) {
    const res = joinQueue(this.booth, raw, { rules: this.rules });
    this.joinResult = res;
    if (res.ok) {
      this.el.input.value = '';
      this.el.msg.textContent = `${res.name} joined the line`;
      this.sfx('confirm');
      this.el.input.blur();
    } else {
      this.el.msg.textContent = res.reason;
      this.sfx('back');
    }
    this.saveAndRender();
  }

  /** The two humans reserved for the next QR room, or null while waiting. */
  expectedPair() {
    return expectedBoothPair(this.booth);
  }

  /** Returns the match to start, or null. */
  startMatch() {
    const m = startNextMatch(this.booth);
    this.matchStartedAt = m ? Date.now() : null;
    this.save();
    return m;
  }

  durationSeconds() {
    return this.matchStartedAt ? Math.max(1, Math.round((Date.now() - this.matchStartedAt) / 1000)) : null;
  }

  ensureLobbyCall(now = Date.now()) {
    return ensureLobbyCall(this.booth, this.expectedPair(), now, 20);
  }

  lobbySecondsLeft(now = Date.now()) {
    return lobbySecondsLeft(this.booth, now);
  }

  applyLobbyTimeout(readyNames, now = Date.now()) {
    const result = applyLobbyTimeout(this.booth, readyNames, now);
    if (result) this.saveAndRender();
    return result;
  }

  cancelMatch(log = false, picks = []) {
    const m = this.booth.current;
    if (m && log) addHistory(this.history, { p1: m.p1, p2: m.p2, f1: picks[0] ?? null, f2: picks[1] ?? null, outcome: 'cancelled', note: 'cancelled by operator', durationSeconds: this.durationSeconds() });
    cancelMatch(this.booth);
    this.matchStartedAt = null;
    this.saveAndRender();
  }

  get current() {
    return this.booth.current;
  }

  /** @param picks fighter ids [p1, p2], score e.g. '2-1' */
  finishMatch(winnerSide, picks, score = '', stats = null, resultKey = null) {
    const m = this.booth.current;
    if (!m) return null;
    if (resultKey && !claimBoothResult(this.recordedResults, resultKey)) return null;
    this.rememberFighters(m, picks);
    const result = reportResult(this.booth, winnerSide, { rules: this.rules });
    recordResult(this.board, result, this.fighters, stats);
    addHistory(this.history, {
      ...statFields(stats),
      p1: m.p1,
      p2: m.p2,
      f1: picks[0] ?? null,
      f2: picks[1] ?? null,
      outcome: result.draw ? 'draw' : 'win',
      winner: result.draw ? null : [m.p1, m.p2][winnerSide],
      score,
      note: result.retired ? `${result.retired} reached the streak limit` : '',
      durationSeconds: this.durationSeconds(),
    });
    this.matchStartedAt = null;
    this.saveAndRender();
    return result;
  }

  rememberFighters(m, picks) {
    [m.p1, m.p2].forEach((name, i) => {
      if (name !== CPU_NAME && picks[i]) this.fighters[name] = picks[i];
    });
  }

  /** Operator: side 0 / 1 of the current match broke the rules. */
  disqualify(side, picks = [], note = '', stats = null) {
    const m = this.booth.current;
    if (!m) return null;
    this.rememberFighters(m, picks);
    const result = disqualify(this.booth, side, { rules: this.rules });
    recordResult(this.board, result, this.fighters, stats);
    addHistory(this.history, {
      ...statFields(stats),
      p1: m.p1,
      p2: m.p2,
      f1: picks[0] ?? null,
      f2: picks[1] ?? null,
      outcome: 'dq',
      winner: [m.p1, m.p2][1 - side],
      note: `${result.dq} disqualified${note ? `: ${note}` : ''}${this.rules.blockOnDq ? ' (blocked)' : ''}`,
      durationSeconds: this.durationSeconds(),
    });
    this.matchStartedAt = null;
    this.saveAndRender();
    return result;
  }

  remove(name) {
    removeFromQueue(this.booth, name);
    this.saveAndRender();
  }

  move(name, dir) {
    moveInQueue(this.booth, name, dir);
    this.saveAndRender();
  }

  block(name) {
    const ok = blockName(this.booth, name);
    this.saveAndRender();
    return ok;
  }

  unblock(name) {
    unblockName(this.booth, name);
    this.saveAndRender();
  }

  setRules(raw) {
    this.rules = normalizeRules({ ...this.rules, ...raw });
    this.saveAndRender();
  }

  /** Erase without the two-tap arming (the operator screen confirms itself). */
  eraseBoardNow() {
    this.board = createLeaderboard();
    this.saveAndRender();
  }

  clearHistory() {
    this.history = [];
    this.saveAndRender();
  }

  boardCsv() {
    return leaderboardToCsv(this.board);
  }

  /** Operator panel only: remove one leaderboard entry, then save. */
  removeBoardEntry(name) {
    const ok = removeBoardEntry(this.board, name);
    if (ok) {
      delete this.fighters[name];
      this.saveAndRender();
    }
    return ok;
  }

  /** Everything the operator screen shows. */
  snapshot() {
    return {
      booth: this.booth,
      next: peekNextMatch(this.booth),
      rules: this.rules,
      history: this.history,
      historyCount: this.history.length,
      board: rankPlayers(this.board, 20).map((p) => ({ ...p, accuracy: playerAccuracy(p) })),
      boardCsv: leaderboardToCsv(this.board),
      fighters: this.fighters,
      queueWaits: this.booth.queue.map((name, i) => ({ name, minutes: estimatedWaitMinutes(this.booth, i, this.history, this.rules.maxMatchSeconds) })),
      lobbyCall: this.booth.lobbyCall,
      lobbySecondsLeft: this.lobbySecondsLeft(),
    };
  }

  // ---------- operator ----------
  skipNext() {
    const next = this.booth.queue[0];
    if (next) removeFromQueue(this.booth, next);
    this.saveAndRender();
  }

  clearQueue() {
    clearQueue(this.booth);
    this.saveAndRender();
  }

  resetChampion() {
    resetChampion(this.booth);
    this.saveAndRender();
  }

  /** First tap arms the button, second tap within 3 s erases. */
  eraseBoard() {
    const btn = this.el.resetBoard;
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      btn.textContent = 'TAP AGAIN TO ERASE';
      clearTimeout(this.armTimer);
      this.armTimer = setTimeout(() => this.disarm(), 3000);
      return false;
    }
    this.board = createLeaderboard();
    this.disarm();
    this.saveAndRender();
    return true;
  }

  disarm() {
    clearTimeout(this.armTimer);
    this.el.resetBoard.classList.remove('armed');
    this.el.resetBoard.textContent = 'ERASE LEADERBOARD';
  }

  // ---------- rendering ----------
  faceHtml(name, cls = 'face') {
    const id = this.fighters[name];
    return id ? `<img class="${cls}" src="${portraitUrl(id)}" alt="" style="${faceStyle(id)}">` : '';
  }

  render() {
    const { booth, el } = this;
    if (booth.champion) {
      el.champName.textContent = booth.champion;
      el.champStreak.textContent = `${booth.streak} WIN STREAK`;
      const id = this.fighters[booth.champion];
      if (id) {
        el.champFace.src = portraitUrl(id);
        el.champFace.setAttribute('style', faceStyle(id));
      } else el.champFace.removeAttribute('src');
    } else {
      el.champName.textContent = 'OPEN THRONE';
      el.champStreak.textContent = 'Win a match to take the crown';
      el.champFace.removeAttribute('src');
    }

    const pair = expectedBoothPair(booth);
    const next = pair ? { p1: pair[0], p2: pair[1], mode: 'versus' } : null;
    if (next) {
      el.next.innerHTML = `${escapeHtml(next.p1)}<span class="vs">VS</span>${escapeHtml(next.p2)}`;
      el.start.disabled = false;
      el.start.textContent = 'OPEN QR ROOM';
    } else if (booth.champion) {
      el.next.textContent = `${booth.champion} waits for a challenger`;
      el.start.disabled = true;
      el.start.textContent = 'WAITING FOR CHALLENGER';
    } else if (booth.queue.length === 1) {
      el.next.textContent = `${booth.queue[0]} waits for one more player`;
      el.start.disabled = true;
      el.start.textContent = 'WAITING FOR PLAYER 2';
    } else {
      el.next.textContent = 'Join the line to play';
      el.start.disabled = true;
      el.start.textContent = 'OPEN QR ROOM';
    }

    el.count.textContent = booth.queue.length ? `(${booth.queue.length})` : '';
    const upNext = new Set(next ? [next.p1, next.p2] : []);
    el.list.innerHTML = booth.queue.length
      ? booth.queue
          .map(
            (n, i) =>
              `<li class="${upNext.has(n) ? 'up-next' : ''}"><span>${escapeHtml(n)}</span><small>Estimated wait: ~${estimatedWaitMinutes(booth, i, this.history, this.rules.maxMatchSeconds)} min</small></li>`,
          )
          .join('')
      : '<p class="queue-empty">Nobody waiting.</p>';

    const ranked = rankPlayers(this.board, 10);
    el.boardEmpty.hidden = ranked.length > 0;
    el.boardBody.innerHTML = ranked
      .map(
        (p, i) =>
          `<tr class="${i === 0 ? 'top1' : ''}"><td>${i + 1}</td><td>${p.fighter ? `<img class="face" src="${portraitUrl(p.fighter)}" alt="${getFighterDef(p.fighter).name}" style="${faceStyle(p.fighter)}">` : ''}</td>` +
          `<td class="left name">${escapeHtml(p.name)}</td><td>${p.wins}</td><td>${p.losses}</td><td>${p.bestStreak}</td><td class="acc">${p.attacks ? `${playerAccuracy(p)}%` : '-'}</td><td class="wide-only">${p.damage ?? 0}</td></tr>`,
      )
      .join('');
  }
}

/** Per-side fight numbers saved with each history entry. */
function statFields(stats) {
  if (!stats) return {};
  const one = (s) => ({ accuracy: accuracy(s), hits: s.hits, attacks: s.attacks, blocks: s.blocks, damage: Math.round(s.damage) });
  return { s1: one(stats[0]), s2: one(stats[1]) };
}

/** Center a round crop on the fighter's face in the roster artwork. */
function faceStyle(id) {
  // object-fit: cover on a square box shows the full width and a 384px tall band.
  const { y } = getFighterDef(id).face;
  const p = Math.max(0, Math.min(100, ((y - 192) / (782 - 384)) * 100));
  return `object-position:50% ${Math.round(p)}%`;
}
