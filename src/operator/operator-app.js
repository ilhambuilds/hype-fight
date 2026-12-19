// Operator screen (operator.html): opened on the operator's monitor of the booth PC.
// Locked with a PIN. Talks to the game window over BroadcastChannel (works offline).
import { LiveView } from './live-view.js';
import { PING_MS, openChannel } from '../booth/operator-link.js';
import { checkPin, hasPin, setPin, validPin } from '../booth/pin.js';
import { historyToCsv } from '../booth/history.js';
import { getFighterDef } from '../core/roster.js';
import { lookupKey } from '../input/bindings.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const AUTO_LOCK_MS = 15 * 60 * 1000;

class OperatorApp {
  constructor() {
    this.ch = openChannel();
    this.state = null;
    this.stateAt = 0;
    this.pending = new Map();
    this.nextId = 1;
    this.unlocked = false;
    this.lastUse = Date.now();
    this.live = new LiveView($('live'));
    this.rulesDirty = false;
  }

  start() {
    if (!this.ch) {
      $('lock-msg').textContent = 'This browser cannot link screens. Use Chrome, Edge or Firefox.';
    } else {
      this.ch.onmessage = (e) => this.receive(e.data);
    }
    this.setupLock();
    this.bindUi();
    setInterval(() => this.tick(), PING_MS);
    window.addEventListener('beforeunload', () => this.post({ type: 'bye' }));
    const loop = () => {
      this.live.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // ---------- PIN lock ----------
  setupLock() {
    const creating = !hasPin();
    $('lock-title').textContent = creating ? 'CREATE OPERATOR PIN' : 'OPERATOR';
    $('lock-help').textContent = creating
      ? 'Choose a 4 to 8 digit PIN. Only the operator should know it.'
      : 'Enter the operator PIN.';
    $('lock-pin2').hidden = !creating;
    $('lock-btn').textContent = creating ? 'SAVE PIN' : 'UNLOCK';
    $('lock-form').onsubmit = async (e) => {
      e.preventDefault();
      const pin = $('lock-pin').value.trim();
      if (creating) {
        if (!validPin(pin)) return this.lockMsg('PIN must be 4 to 8 digits');
        if (pin !== $('lock-pin2').value.trim()) return this.lockMsg('The two PINs do not match');
        await setPin(pin);
      } else if (!(await checkPin(pin))) {
        $('lock-pin').value = '';
        return this.lockMsg('Wrong PIN');
      }
      this.unlock();
    };
  }

  lockMsg(t) {
    $('lock-msg').textContent = t;
  }

  unlock() {
    this.unlocked = true;
    this.lastUse = Date.now();
    $('lock-pin').value = '';
    $('lock-pin2').value = '';
    $('lock').hidden = true;
    $('app').hidden = false;
    this.post({ type: 'hello' });
  }

  lock() {
    this.unlocked = false;
    this.post({ type: 'bye' });
    this.setupLock();
    this.lockMsg('');
    $('lock').hidden = false;
    $('app').hidden = true;
    $('lock-pin').focus();
  }

  // ---------- link ----------
  post(msg) {
    try {
      this.ch?.postMessage(msg);
    } catch {
      /* closed */
    }
  }

  /** Send a command to the game; resolves with its reply. */
  cmd(name, args = {}) {
    if (!this.unlocked) return Promise.resolve({ ok: false });
    this.lastUse = Date.now();
    const id = this.nextId++;
    this.post({ type: 'cmd', id, name, args });
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        resolve({ ok: false, msg: 'The game window did not answer. Is it open?' });
      }, 2500);
      this.pending.set(id, (r) => {
        clearTimeout(timer);
        resolve(r);
      });
    }).then((r) => {
      if (r.msg) this.flash(r.msg, !r.ok);
      return r;
    });
  }

  receive(msg) {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'ack') this.pending.get(msg.id)?.(msg);
    if (msg.type === 'pong') this.pongAt = Date.now();
    if (!this.unlocked) return;
    if (msg.type === 'state') {
      this.state = msg;
      this.stateAt = Date.now();
      this.live.setScreen(msg.screen, msg.theme);
      this.render();
    } else if (msg.type === 'frame') {
      this.live.screen = 'fight';
      this.live.push(msg);
    } else if (msg.type === 'announce') {
      this.live.announce(msg.e);
    }
  }

  tick() {
    if (this.unlocked) {
      this.post({ type: this.state ? 'ping' : 'hello' });
      if (Date.now() - this.lastUse > AUTO_LOCK_MS) this.lock();
    }
    this.setLink(Date.now() - (this.pongAt ?? 0) < PING_MS * 3);
  }

  setLink(on) {
    const el = $('link');
    el.classList.toggle('off', !on);
    el.textContent = on ? 'GAME CONNECTED' : 'GAME NOT CONNECTED';
  }

  // ---------- UI ----------
  bindUi() {
    document.addEventListener('pointerdown', () => (this.lastUse = Date.now()), { passive: true });
    document.querySelectorAll('[data-cmd]').forEach((b) => (b.onclick = () => this.cmd(b.dataset.cmd)));
    document.querySelectorAll('[data-confirm]').forEach((b) => (b.onclick = () => this.confirm(b.dataset.confirm)));
    document.querySelectorAll('.tab').forEach((t) => {
      t.onclick = () => {
        document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
        document.querySelectorAll('.tab-body').forEach((b) => (b.hidden = b.dataset.body !== t.dataset.tab));
      };
    });
    $('add-form').onsubmit = async (e) => {
      e.preventDefault();
      const r = await this.cmd('join', { name: $('add-name').value });
      if (r.ok) $('add-name').value = '';
      $('add-name').focus();
    };
    $('block-form').onsubmit = async (e) => {
      e.preventDefault();
      const r = await this.cmd('block', { name: $('block-name').value });
      if (r.ok) $('block-name').value = '';
    };
    $('queue').onclick = (e) => {
      const b = e.target.closest('button[data-q]');
      if (!b) return;
      const name = b.dataset.name;
      if (b.dataset.q === 'up') this.cmd('move', { name, dir: -1 });
      if (b.dataset.q === 'down') this.cmd('move', { name, dir: 1 });
      if (b.dataset.q === 'remove') this.cmd('remove', { name });
      if (b.dataset.q === 'block') this.confirm('block', name);
    };
    $('blocked').onclick = (e) => {
      const b = e.target.closest('button[data-unblock]');
      if (b) this.cmd('unblock', { name: b.dataset.unblock });
    };
    $('rules-form').oninput = () => (this.rulesDirty = true);
    $('rules-form').onsubmit = async (e) => {
      e.preventDefault();
      await this.cmd('rules', {
        roundSeconds: $('r-round').value,
        maxMatchSeconds: $('r-cap').value,
        maxStreak: $('r-streak').value,
        cooldownMin: $('r-cool').value,
        blockOnDq: $('r-block').checked,
      });
      if ($('r-theme').value && $('r-theme').value !== this.state?.theme) await this.cmd('theme', { id: $('r-theme').value });
      this.rulesDirty = false;
      this.render();
    };
    $('export').onclick = () => this.exportCsv();
    $('export-board').onclick = () => this.exportBoardCsv();
    $('board').onclick = (e) => { const b = e.target.closest('button[data-remove-board]'); if (b) this.confirm('removeBoardEntry', b.dataset.removeBoard); };
    $('lock-now').onclick = () => this.lock();
    $('open-game').onclick = () => window.open('./', 'hypefight-game');

    // Keyboard players keep playing while the operator window has focus:
    // game keys pressed here are passed on to the game window.
    for (const type of ['keydown', 'keyup']) {
      window.addEventListener(type, (e) => {
        if (!this.unlocked || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
        if (!lookupKey(e.code)) return;
        e.preventDefault();
        if (e.repeat) return;
        this.post({ type: 'key', code: e.code, down: type === 'keydown' });
      });
    }
  }

  confirm(action, name = '') {
    const s = this.state;
    const m = s?.matchLive;
    const texts = {
      cancel: m ? `Cancel ${m.p1} vs ${m.p2}? Nobody wins; both go back to the front of the line.` : null,
      dq0: m ? `Disqualify ${m.p1}? ${m.p2} wins this match.` : null,
      dq1: m ? `Disqualify ${m.p2}? ${m.p1} wins this match.` : null,
      clearQueue: 'Remove everybody from the line?',
      resetChamp: 'Remove the current champion?',
      eraseBoard: 'Erase the whole leaderboard? This cannot be undone.',
      clearHistory: 'Clear the match history? Export it first if you need it.',
      block: `Block ${name}? They are removed from the line and cannot join again.`,
      removeBoardEntry: `Remove ${name} from the leaderboard? Save the CSV first if you need it. This cannot be undone.`,
    };
    const text = texts[action];
    if (!text) return this.flash('No match running', true);
    const note = $('confirm-note');
    note.hidden = !action.startsWith('dq');
    note.value = '';
    $('confirm-text').textContent = text;
    $('confirm').hidden = false;
    $('confirm-yes').onclick = () => {
      $('confirm').hidden = true;
      if (action === 'dq0' || action === 'dq1') this.cmd('dq', { side: action === 'dq1' ? 1 : 0, note: note.value });
      else if (action === 'block') this.cmd('block', { name });
      else if (action === 'removeBoardEntry') this.cmd('removeBoardEntry', { name });
      else this.cmd(action);
    };
    $('confirm-no').onclick = () => ($('confirm').hidden = true);
  }

  flash(text, bad = false) {
    const el = $('msg');
    el.textContent = text;
    el.classList.toggle('bad', bad);
    clearTimeout(this.flashTimer);
    this.flashTimer = setTimeout(() => (el.textContent = ''), 6000);
  }

  exportBoardCsv() {
    const blob = new Blob([this.state?.boardCsv ?? ''], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hypefight-leaderboard-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  exportCsv() {
    const h = this.state?.history ?? [];
    const blob = new Blob([historyToCsv(h)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hypefight-matches-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  render() {
    const s = this.state;
    if (!s) return;
    const fighter = (name) => (s.fighters?.[name] ? ` <small>${getFighterDef(s.fighters[name]).name}</small>` : '');
    const b = s.booth;
    $('champ').innerHTML = b.champion ? esc(b.champion) + fighter(b.champion) : 'OPEN THRONE';
    $('champ-streak').textContent = b.champion
      ? `${b.streak} win streak${s.rules.maxStreak ? ` · steps down at ${s.rules.maxStreak}` : ''}`
      : '';
    $('next').innerHTML = s.next && !s.matchLive ? `${esc(s.next.p1)} <span class="vs">VS</span> ${esc(s.next.p2)}` : s.matchLive ? '(match running)' : 'Nobody in line';

    const m = s.matchLive;
    const picks = s.picks;
    const who = (i) => esc([m.p1, m.p2][i]) + (picks?.[i] ? ` <small>(${getFighterDef(picks[i]).name})</small>` : '');
    const stage = { select: 'choosing fighters', vs: 'VS screen', fight: s.paused ? 'PAUSED' : 'fighting', winner: 'result' }[s.screen] ?? s.screen;
    $('now').innerHTML = m ? `<b class="pink">P1</b> ${who(0)} <span class="vs">VS</span> <b class="cyan">P2</b> ${who(1)} <em>${esc(stage)}</em>` : s.demo ? 'Attract demo is running' : 'No match';
    $('btn-start').disabled = Boolean(m) || !s.next;
    $('btn-pause').hidden = Boolean(s.paused);
    $('btn-resume').hidden = !s.paused;
    $('btn-pause').disabled = !m || s.screen !== 'fight';
    for (const id of ['btn-cancel', 'btn-dq0', 'btn-dq1']) $(id).disabled = !m;
    $('btn-dq0').textContent = m ? `DQ ${m.p1}` : 'DQ P1';
    $('btn-dq1').textContent = m ? `DQ ${m.p2}` : 'DQ P2';
    $('btn-dq1').disabled = !m || m.p2 === 'CPU';

    const upNext = new Set(s.next && !m ? [s.next.p1, s.next.p2] : []);
    $('queue').innerHTML = b.queue.length
      ? b.queue
          .map(
            (n, i) =>
              `<li class="${upNext.has(n) ? 'up' : ''}"><span class="qn">${i + 1}</span><span class="name">${esc(n)}</span>` +
              `<small>Estimated wait: ~${s.queueWaits?.[i]?.minutes ?? 0} min</small>` +
              `<button data-q="up" data-name="${esc(n)}" aria-label="Move ${esc(n)} up" ${i === 0 ? 'disabled' : ''}>▲</button>` +
              `<button data-q="down" data-name="${esc(n)}" aria-label="Move ${esc(n)} down" ${i === b.queue.length - 1 ? 'disabled' : ''}>▼</button>` +
              `<button data-q="remove" data-name="${esc(n)}" aria-label="Remove ${esc(n)}">X</button>` +
              `<button data-q="block" data-name="${esc(n)}" class="bad" aria-label="Block ${esc(n)}">BLOCK</button></li>`,
          )
          .join('')
      : '<li class="empty">Nobody waiting</li>';

    $('blocked').innerHTML = b.blocked?.length
      ? b.blocked.map((n) => `<li><span class="name">${esc(n)}</span><button data-unblock="${esc(n)}">ALLOW</button></li>`).join('')
      : '<li class="empty">Nobody blocked</li>';

    if (!this.rulesDirty) {
      $('r-round').value = s.rules.roundSeconds ?? 35;
      $('r-cap').value = s.rules.maxMatchSeconds ?? 120;
      $('r-streak').value = s.rules.maxStreak;
      $('r-cool').value = s.rules.cooldownMin;
      $('r-block').checked = s.rules.blockOnDq;
      $('r-theme').innerHTML = (s.themes ?? []).map((t) => `<option value="${t.id}" ${t.id === s.theme ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
    }

    const time = (t) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const result = (h) =>
      ({
        win: `<b>${esc(h.winner)}</b> won ${esc(h.score)}`,
        draw: `draw ${esc(h.score)}`,
        cancelled: '<span class="muted">cancelled</span>',
        dq: `<span class="bad">DQ</span> · ${esc(h.winner)} wins`,
      })[h.outcome] + (h.note ? `<br><small>${esc(h.note)}</small>` : '');
    $('history').innerHTML = s.history.length
      ? s.history.map((h) => `<tr class="${h.outcome}"><td>${h.id}</td><td>${time(h.at)}</td><td>${esc(h.p1)} vs ${esc(h.p2)}</td><td>${result(h)}</td></tr>`).join('')
      : '<tr><td colspan="4" class="empty">No matches yet</td></tr>';
    $('history-count').textContent = `${s.historyCount} matches`;

    $('board').innerHTML = s.board.length
      ? s.board.map((p, i) => `<tr><td>${i + 1}</td><td class="name">${esc(p.name)}</td><td>${p.wins}</td><td>${p.losses}</td><td>${p.bestStreak}</td><td><button data-remove-board="${esc(p.name)}" class="bad" aria-label="Remove ${esc(p.name)} from leaderboard">REMOVE</button></td></tr>`).join('')
      : '<tr><td colspan="6" class="empty">No results yet</td></tr>';
  }
}

new OperatorApp().start();
