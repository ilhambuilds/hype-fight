// Operator-screen link handling extracted from App. `app` is the App instance.
import { setMusicPaused } from '../audio/music.js';
import { THEME_LIST } from '../render/arena/themes.js';

export function onLinkChange(app, on) {
  app.doc.body.classList.toggle('op-linked', on);
  app.closeModal();
  if (on && ['title', 'leaderboard'].includes(app.screen)) app.openBooth();
  if (on && app.screen === 'select' && !app.boothMatch) app.openBooth();
  if (!on && app.scene?.paused) app.resume(); // never leave players frozen
  app.booth.render();
}

export function linkState(app) {
  return {
    ...app.booth.snapshot(),
    screen: app.screen,
    demo: app.demo,
    paused: Boolean(app.scene?.paused),
    matchLive: app.boothMatch,
    boothRoom: app.room?.booth ? { code: app.room.code, expected: app.room.expected, lobby: app.room.lobby } : null,
    picks: app.screen === 'fight' || app.screen === 'winner' || app.screen === 'vs' ? app.picks : null,
    theme: app.arena.theme.id,
    themes: THEME_LIST.map((t) => ({ id: t.id, name: t.name })),
  };
}

/** Commands from operator.html. Returns { ok, msg }. */

export function operatorCommand(app, name, a) {
  app.attract.activity(performance.now());
  if (app.demo) app.endAttract();
  const busy = () => app.boothMatch !== null || Boolean(app.room?.booth && app.room?.lobby?.playing);
  const fail = (msg) => ({ ok: false, msg });
  const b = app.booth;
  switch (name) {
    case 'join': {
      b.join(a.name);
      const r = b.joinResult;
      return r?.ok ? { ok: true, msg: `${r.name} joined the line` } : fail(r?.reason ?? 'Could not add');
    }
    case 'remove': b.remove(a.name); return { ok: true };
    case 'move': b.move(a.name, a.dir); return { ok: true };
    case 'skip': b.skipNext(); return { ok: true };
    case 'clearQueue': b.clearQueue(); return { ok: true };
    case 'resetChamp': b.resetChampion(); return { ok: true, msg: 'Champion removed' };
    case 'block': return b.block(a.name) ? { ok: true, msg: `${a.name} blocked` } : fail('Enter a name');
    case 'unblock': b.unblock(a.name); return { ok: true };
    case 'rules': b.setRules(a); return { ok: true, msg: 'Rules saved' };
    case 'eraseBoard': b.eraseBoardNow(); return { ok: true, msg: 'Leaderboard erased' };
    case 'removeBoardEntry': return b.removeBoardEntry(a.name) ? { ok: true, msg: `${a.name} removed from leaderboard` } : fail('Entry not found');
    case 'clearHistory': b.clearHistory(); return { ok: true, msg: 'History cleared' };
    case 'theme': app.setArenaTheme(a.id); return { ok: true };
    case 'board':
      if (busy()) return fail('Finish the match first');
      app.openLeaderboard();
      return { ok: true };
    case 'home':
      if (busy()) return fail('Finish the match first');
      app.closeModal();
      app.openBooth();
      return { ok: true };
    case 'start': {
      if (busy()) return fail('A match is already running');
      app.closeModal();
      app.scene = null;
      const pair = b.expectedPair();
      if (!pair) return fail('Waiting for two booth players');
      app.openBooth();
      app.startBoothMatch();
      return { ok: true, msg: `QR room for ${pair[0]} vs ${pair[1]}` };
    }
    case 'pause':
      if (app.screen !== 'fight' || !busy()) return fail('No fight running');
      app.pause(true);
      return { ok: true };
    case 'resume':
      app.doc.body.classList.remove('op-paused');
      app.resume();
      return { ok: true };
    case 'cancel': {
      if (!busy() && !app.room?.booth) return fail('No booth room running');
      app.forceEndBooth();
      return { ok: true, msg: 'Booth room cancelled, no result recorded' };
    }
    case 'dq': {
      if (app.boothNet) return fail('Use force end for booth QR rooms; no result will be recorded');
      if (!busy()) return fail('No match running');
      const side = a.side === 1 ? 1 : 0;
      const r = b.disqualify(side, app.scene ? app.picks : [], String(a.note ?? '').slice(0, 80), app.scene?.match?.stats);
      app.endBoothMatchNow();
      b.el.msg.textContent = `${r.dq} DISQUALIFIED`;
      return { ok: true, msg: `${r.dq} disqualified, ${r.winner ?? 'CPU'} wins` };
    }
    default:
      return fail(`Unknown command ${name}`);
  }
}

export function endBoothMatchNow(app) {
  clearTimeout(app.vsTimer);
  app.closeModal();
  app.doc.body.classList.remove('op-paused');
  setMusicPaused(false);
  app.scene = null;
  app.boothMatch = null;
  app.openBooth();
}
