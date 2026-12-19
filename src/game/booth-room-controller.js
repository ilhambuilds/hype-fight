// Booth QR-room KOTH orchestration for the big screen.
// The queue/champion state stays in BoothUI. This controller only reserves the
// next pair in a room, renders its QR/code, and advances champion/challenger
// seats after the watcher screen records a result exactly once.
import { boothPairKey, boothResultKey, nextBoothCall } from '../booth/booth-qr.js';
import { joinBase } from '../net/room-screen.js';
import { appLink } from '../ui/app-link.js';
import { qrCanvas } from '../ui/qr.js';
import { say } from '../audio/announcer.js';
import { linesForBoothStart } from '../audio/announcer-lines.js';

const samePair = (a, b) => boothPairKey(a) === boothPairKey(b);

export function boothRoomState(app) {
  app.boothRoom ??= { pair: null, status: '', opening: false, resultKey: null, next: null };
  return app.boothRoom;
}

export function renderBoothRoom(app) {
  const state = boothRoomState(app);
  const el = app.booth.el;
  if (!el.qr) return;
  const pair = app.booth.expectedPair();
  const room = app.room;
  const code = room?.booth && room.side === -1 ? room.code : null;
  const base = joinBase(location, app.serverInfo);
  const url = code ? (base ? `${base}?room=${code}&booth=1` : appLink(`/?room=${code}&booth=1`)) : null;
  if (el.qr.dataset.url !== (url ?? '')) {
    el.qr.dataset.url = url ?? '';
    el.qr.innerHTML = '';
    if (url) el.qr.appendChild(qrCanvas(url, 260, 'M', app.doc));
    else el.qr.textContent = pair ? 'OPENING QR ROOM' : 'WAITING';
  }
  el.roomCode.textContent = code ? `ROOM ${code}` : pair ? 'QR ROOM' : 'KOTH LINE';
  const seats = room?.lobby?.seats ?? [null, null];
  let status = state.status;
  if (pair && code) {
    app.booth.ensureLobbyCall();
    const deadline = room.callDeadline ?? app.booth.booth.lobbyCall?.deadline;
    const left = deadline ? Math.max(0, Math.ceil((deadline - (Date.now() + (room.serverOffset ?? 0))) / 1000)) : 20;
    const seatText = pair.map((name, i) => `${name}: ${seats[i] ? (seats[i].ready ? 'READY' : 'CONNECTED') : 'SCAN QR'}`).join(' · ');
    status = `NEXT PLAYER · READY in ${left}s · ${pair[0]} vs ${pair[1]}. Each player scans with their own phone and enters their queue name. ${seatText}`;
  } else if (pair) {
    status = `${pair[0]} vs ${pair[1]}. Opening the booth QR room…`;
  } else if (app.booth.booth.champion) {
    status = `${app.booth.booth.champion} is champion with a ${app.booth.booth.streak} win streak. Join the line to challenge.`;
  } else if (app.booth.booth.queue.length === 1) {
    status = `${app.booth.booth.queue[0]} is first in line. One more player joins to open the QR room.`;
  } else {
    status = app.serverInfo?.rooms ? 'Join the line. The next two players scan the QR with their own phones.' : 'Join the line. The next two players play on this PC screen.';
  }
  el.roomStatus.textContent = status;
  const staticOnly = !app.serverInfo?.rooms;
  if (el.localFallback) el.localFallback.hidden = !staticOnly || app.platform === 'phone';
  if (el.start) el.start.hidden = staticOnly;
  el.serverNote.textContent = app.serverInfo?.rooms
    ? 'Operator: keep this laptop and both phones on the same hotspot/Wi-Fi. This big screen only watches; each phone controls only its own fighter.'
    : 'Zero-setup static mode: queue and champion work on this PC screen with keyboard/gamepads. QR phone rooms still need npm start on the booth laptop and the same hotspot/Wi-Fi.';
}

/** Open or refresh the reserved QR room for the current KOTH pair. */
export async function syncBoothRoom(app, { force = false } = {}) {
  const state = boothRoomState(app);
  if (!app.room || (app.room.side !== null && app.room.side >= 0)) return false; // a player phone never owns booth state
  if (app.boothMatch || app.room.lobby?.playing) return false;
  const pair = app.booth.expectedPair();
  state.pair = pair;
  renderBoothRoom(app);
  if (!pair) return false;
  if (!force && app.room.booth && app.room.side === -1 && samePair(app.room.expected, pair) && app.room.code) {
    renderBoothRoom(app);
    return true;
  }
  if (state.opening) return false;
  state.opening = true;
  try {
    // If the champion is still connected in the previous room, advance keeps
    // that phone invited. Otherwise this creates a fresh reserved room and
    // the champion reconnects by scanning the new QR with their queue name.
    const canAdvance = app.room.booth && app.room.side === -1 && app.room.client?.open;
    const ok = canAdvance
      ? app.room.advanceBooth(pair, app.booth.booth.champion, { rules: app.booth.rules })
      : await app.room.createBooth(pair, app.booth.rules);
    if (!ok) state.status = 'Could not reach the booth room server. Run npm start on this laptop and keep phones on the same hotspot/Wi-Fi.';
    return ok;
  } finally {
    state.opening = false;
    renderBoothRoom(app);
  }
}

export function openBoothRoom(app) {
  if (app.demo) app.endAttractDemoOnly();
  app.booth.render();
  renderBoothRoom(app);
  return syncBoothRoom(app);
}

/** Zero-setup static fallback: same-screen KOTH when no room server is reachable. QR KOTH stays the main booth path when the server is up. */
export function startLocalFallbackBoothMatch(app) {
  if (app.demo) app.endAttractDemoOnly();
  const hadChampion = Boolean(app.booth.booth.champion);
  const m = app.booth.startMatch();
  if (!m) return null;
  app.boothMatch = m;
  app.boothNet = false;
  app.openSelect(m.mode, null, [m.p1, m.p2]);
  say([...linesForBoothStart(m, hadChampion), 'select'], { interrupt: true });
  return m;
}

export function onBoothRoomChange(app) {
  renderBoothRoom(app);
  if (app.screen === 'booth' && !app.boothMatch && !app.room?.lobby?.playing) {
    const pair = app.booth.expectedPair();
    if (pair && !samePair(app.room?.expected, pair)) queueMicrotask(() => syncBoothRoom(app));
  }
}

export function onBoothRoomLost(app) {
  const state = boothRoomState(app);
  state.status = 'Booth room connection lost. Check npm start and the hotspot, then open the QR room again. Champion and queue are kept.';
  renderBoothRoom(app);
}

/** Called from App.startNetFight before the VS splash. */
export function prepareBoothNetFight(app, msg, side) {
  const state = boothRoomState(app);
  app.boothNet = Boolean(msg.booth);
  app.netSide = side;
  app.doc.body.classList.toggle('net-watcher', side === -1);
  app.doc.body.classList.toggle('booth-watcher', Boolean(msg.booth && side === -1));
  app.doc.body.classList.toggle('booth-phone', Boolean(msg.booth && side >= 0));
  if (!msg.booth || side !== -1) {
    if (msg.booth) app.boothMatch = null;
    return true;
  }
  const pair = app.booth.expectedPair();
  if (!pair || !samePair(pair, msg.names)) {
    state.status = 'Booth pair changed before the fight started. The QR room was reopened for the current line.';
    app.openBooth();
    return false;
  }
  const m = app.booth.startMatch();
  if (!m) return false;
  app.boothMatch = m;
  state.resultKey = boothResultKey(app.room.code, msg.match, pair);
  state.next = null;
  return true;
}

/** Winner screen on the watcher: remember who is called next. */
export function rememberBoothNext(app, result) {
  const state = boothRoomState(app);
  state.next = nextBoothCall(app.booth.booth, result);
  return state.next;
}

/** NEXT CHALLENGER on the watcher screen. */
export async function advanceBoothAfterWinner(app) {
  const state = boothRoomState(app);
  const pair = app.booth.expectedPair();
  app.boothMatch = null;
  app.openBooth();
  if (pair) {
    if (app.room?.booth && app.room.side === -1 && app.room.client?.open) {
      app.room.advanceBooth(pair, app.booth.booth.champion, { rules: app.booth.rules });
      renderBoothRoom(app);
      return true;
    }
    return syncBoothRoom(app, { force: true });
  }
  // Champion waits for a challenger: release the loser now, keep the champion
  // phone connected in the old room so it can be invited when a challenger joins.
  if (app.room?.booth && app.room.side === -1 && app.room.client?.open) {
    app.room.client.send({ t: 'booth-release', champion: app.booth.booth.champion, keep: [app.booth.booth.champion].filter(Boolean) });
  }
  state.status = app.booth.booth.champion
    ? `${app.booth.booth.champion} stays champion and waits for the next challenger.`
    : 'The throne is open. Join the line to play.';
  renderBoothRoom(app);
  return true;
}

/** Enforce the 20-second READY call on the watcher screen. */
export function tickBoothLobby(app, now = Date.now()) {
  const state = boothRoomState(app);
  if (app.screen !== 'booth' || app.boothMatch || app.room?.lobby?.playing || state.timeoutHandling) return null;
  const pair = app.booth.expectedPair();
  if (!pair || !app.room?.booth || app.room.side !== -1 || !app.room.code) return null;
  app.booth.ensureLobbyCall(now);
  const deadline = app.room.callDeadline ? app.room.callDeadline - (app.room.serverOffset ?? 0) : app.booth.booth.lobbyCall?.deadline;
  if (!deadline || now < deadline) { renderBoothRoom(app); return null; }
  const readyNames = pair.filter((name, i) => app.room.lobby?.seats?.[i]?.ready);
  const result = app.booth.applyLobbyTimeout(readyNames, Math.max(now, app.booth.booth.lobbyCall?.deadline ?? now));
  if (!result) return null;
  state.timeoutHandling = true;
  const nextPair = app.booth.expectedPair();
  state.status = result.removed.length
    ? `${result.removed.join(', ')} missed READY twice and left the line.`
    : `${result.skipped.join(', ')} missed READY and moved to the back of the line.`;
  try {
    if (nextPair && app.room.client?.open) {
      app.room.advanceBooth(nextPair, app.booth.booth.champion, { keep: readyNames, rules: app.booth.rules, reason: 'lobby-timeout' });
    } else if (app.room.client?.open) {
      app.room.client.send({ t: 'booth-release', champion: app.booth.booth.champion, keep: readyNames, reason: 'lobby-timeout' });
    }
  } finally {
    state.timeoutHandling = false;
    renderBoothRoom(app);
  }
  return result;
}

/** Operator force-end/cancel: no result, no streak or leaderboard change. */
export async function forceEndBooth(app) {
  const state = boothRoomState(app);
  if (app.boothMatch) app.booth.cancelMatch(true, app.picks ?? []);
  app.boothMatch = null;
  app.scene = null;
  app.lockstep = null;
  app.closeModal();
  state.resultKey = null;
  state.status = 'Operator cancelled the booth room. No result was recorded; champion, streak and leaderboard are unchanged.';
  app.room?.leave();
  app.openBooth();
  return syncBoothRoom(app, { force: true });
}
