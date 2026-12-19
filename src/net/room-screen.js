// PHONE VS PHONE screen: create / join a room, pick a fighter on your own phone, get ready.
// Talks to the booth laptop's room server; the fight itself runs in FightScene (mode 'net').
import { NetClient } from './net-client.js';
import { qrCanvas } from '../ui/qr.js';
import { getFighterDef, portraitUrl } from '../core/roster.js';
import { appLink, linksGoThroughBash } from '../ui/app-link.js';

const FIGHTERS = ['foxy', 'bolt', 'mimi', 'bruno', 'noct'];
const NAME_KEY = 'hypefight.net.name';
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const isLocalHost = (h) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]';

/** Address phones should open, e.g. http://192.168.137.1:3000/ (null if unknown). */
export function joinBase(loc, info) {
  if (!isLocalHost(loc.hostname)) return null; // the room link then comes from appLink()
  if (info?.lan?.length) return `http://${info.lan[0]}:${info.port}/`;
  return null;
}

export class RoomScreen {
  /** app: { doc, showScreen, startNetFight(msg, side), netLeft(side), serverInfo, screen } */
  constructor(app) {
    this.app = app;
    this.doc = app.doc;
    this.el = this.doc.getElementById('screen-room');
    this.client = null;
    this.code = null;
    this.side = null;
    this.lobby = null;
    this.fighter = null;
    this.ready = false;
    this.booth = false;
    this.expected = null;
    this.rules = null;
    this.callDeadline = null;
    this.serverOffset = 0;
    this.countdownTimer = setInterval(() => { if (this.booth && this.inRoom && !this.lobby?.playing) this.render(); }, 500);
    try { this.name = (localStorage.getItem(NAME_KEY) || '').slice(0, 10); } catch { this.name = ''; }
    this.$('#room-name').value = this.name;
    this.$('#room-name').addEventListener('change', (e) => this.setName(e.target.value));
    this.$('#room-myname').addEventListener('change', (e) => this.setName(e.target.value));
    this.$('#room-join-form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.join(this.$('#room-code').value);
    });
    this.$('#room-code').addEventListener('input', (e) => (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)));
    this.$('#room-picks').innerHTML = FIGHTERS.map(
      (id) =>
        `<button class="room-pick" data-action="room-pick" data-fighter="${id}" aria-label="${getFighterDef(id).name}">` +
        `<img src="${portraitUrl(id)}" alt=""><span>${getFighterDef(id).name}</span></button>`,
    ).join('');
  }

  $(sel) {
    return this.el.querySelector(sel);
  }

  get inRoom() {
    return this.code !== null;
  }

  /** Show the screen. code: join straight away (from a scanned QR). */
  open(code = null, booth = false) {
    this.app.showScreen('room');
    this.render();
    if (!code || code === this.code) return;
    if (booth && !this.name) {
      this.booth = true;
      this.$('#room-code').value = code;
      this.error('Enter your booth queue name, then tap JOIN.');
      this.$('#room-name').focus();
      return;
    }
    this.join(code);
  }

  async connect() {
    if (this.client?.open) return true;
    this.status('Connecting…');
    this.client = new NetClient({
      onMessage: (m) => this.onMessage(m),
      onClose: () => this.lost(),
    });
    try {
      await this.client.connect();
      return true;
    } catch {
      this.client = null;
      this.status('');
      this.error('Can’t reach the game laptop. Make sure this phone is on the booth Wi-Fi and the game server is running.');
      return false;
    }
  }

  async create(role = 'player', opts = {}) {
    this.error('');
    if (!(await this.connect())) return false;
    this.booth = Boolean(opts.booth);
    this.expected = opts.expected ?? null;
    this.rules = opts.rules ?? this.rules;
    this.client.send({ t: 'create', role, name: this.name, booth: this.booth, expected: this.expected, rules: this.rules });
    return true;
  }

  /** Booth big screen: reserve the next KOTH pair in a fresh QR room. */
  async createBooth(expected, rules = null) {
    return this.create('screen', { booth: true, expected, rules });
  }

  /** Booth big screen after a result: champion auto-invited, loser sent out. */
  advanceBooth(expected, champion, opts = {}) {
    if (!this.client?.open || this.side !== -1) return false;
    this.expected = expected;
    this.rules = opts.rules ?? this.rules;
    this.client.send({ t: 'booth-advance', expected, champion, keep: opts.keep, rules: this.rules, reason: opts.reason });
    return true;
  }

  async join(code) {
    code = String(code ?? '').toUpperCase().trim();
    this.error('');
    if (code.length !== 4) return this.error('Room codes have 4 letters.');
    if (!(await this.connect())) return;
    this.client.send({ t: 'join', code, name: this.name });
  }

  leave() {
    this.client?.send({ t: 'leave' });
    this.client?.close();
    this.client = null;
    this.reset();
  }

  reset() {
    this.code = null;
    this.side = null;
    this.lobby = null;
    this.ready = false;
    this.booth = false;
    this.expected = null;
    this.rules = null;
    this.callDeadline = null;
    this.render();
    this.app.onBoothRoomChange?.(this);
  }

  lost() {
    const wasFighting = this.app.mode === 'net' && this.app.screen === 'fight';
    this.client = null;
    this.reset();
    this.error('Connection to the game laptop was lost.');
    this.app.onBoothRoomLost?.();
    if (wasFighting || this.app.screen !== 'room') this.app.netLeft(null);
  }

  setName(raw) {
    if (this.booth && this.side >= 0 && this.expected?.[this.side]) {
      this.name = this.expected[this.side];
      this.$('#room-name').value = this.name;
      this.$('#room-myname').value = this.name;
      return;
    }
    this.name = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9 _.-]/g, '').slice(0, 10);
    this.$('#room-name').value = this.name;
    this.$('#room-myname').value = this.name;
    try { localStorage.setItem(NAME_KEY, this.name); } catch { /* blocked storage: name stays for this session */ }
    if (this.inRoom && this.side >= 0) this.client?.send({ t: 'pick', name: this.name || `P${this.side + 1}`, fighter: this.fighter, ready: this.ready });
  }

  pick(id) {
    if (!FIGHTERS.includes(id) || this.side < 0) return;
    this.fighter = id;
    this.client?.send({ t: 'pick', fighter: id, ready: this.ready });
    this.render();
  }

  toggleReady() {
    if (this.side < 0) return;
    if (!this.fighter) return this.status('Pick a fighter first.');
    this.ready = !this.ready;
    this.client?.send({ t: 'pick', fighter: this.fighter, ready: this.ready });
    this.render();
  }

  /** After a fight: back to the lobby, same room, same fighter, not ready. */
  backToLobby() {
    this.ready = false;
    this.app.showScreen('room');
    this.render();
  }

  onMessage(m) {
    switch (m.t) {
      case 'room':
        this.code = m.code;
        this.side = m.you;
        this.ready = false;
        this.booth = Boolean(m.booth);
        this.expected = m.expected ?? this.expected;
        this.rules = m.rules ?? this.rules;
        this.callDeadline = m.callDeadline ?? null;
        if (this.booth && this.side >= 0 && this.expected?.[this.side]) this.name = this.expected[this.side];
        history.replaceState(null, '', `${location.pathname}?room=${m.code}${this.booth ? '&booth=1' : ''}`);
        this.app.onBoothRoomChange?.(this);
        break;
      case 'lobby':
        this.lobby = m;
        this.booth = Boolean(m.booth);
        this.expected = m.expected ?? this.expected;
        this.rules = m.rules ?? this.rules;
        this.callDeadline = m.callDeadline ?? null;
        if (m.serverNow) this.serverOffset = m.serverNow - Date.now();
        this.app.onBoothRoomChange?.(this);
        if (this.side >= 0) {
          const me = m.seats[this.side];
          if (me) this.ready = me.ready;
        }
        break;
      case 'start':
        this.ready = false;
        this.app.startNetFight(m, this.side, this.client);
        return;
      case 'in':
        this.app.netInput(m);
        return;
      case 'left':
        this.app.netLeft(m.s);
        break;
      case 'booth-next':
        this.booth = true;
        this.expected = m.expected ?? this.expected;
        this.name = m.name ?? this.name;
        this.ready = false;
        this.app.showScreen('room');
        this.status(`${this.name} stays champion. Joining the next booth room…`);
        this.join(m.code);
        return;
      case 'booth-out':
        this.leave();
        this.app.mode = 'cpu';
        this.app.showScreen('room');
        this.error(m.reason === 'lobby-timeout' ? 'READY time ran out. You were moved in the booth line; check the big screen.' : `${m.champion} stays champion. Join the booth line again for another turn.`);
        return;
      case 'error':
        this.error(m.msg);
        if (!this.inRoom) history.replaceState(null, '', location.pathname);
        break;
      default:
    }
    this.render();
  }

  status(t) {
    this.$('#room-status').textContent = t;
  }

  error(t) {
    this.$('#room-error').textContent = t;
  }

  render() {
    const inRoom = this.inRoom;
    this.$('#room-start').hidden = inRoom;
    this.$('#room-lobby').hidden = !inRoom;
    this.$('#room-title').textContent = this.booth ? 'BOOTH KOTH' : 'PHONE VS PHONE';
    this.$('#room-code-chip').textContent = inRoom ? `${this.booth ? 'BOOTH KOTH' : 'ROOM'} ${this.code}` : 'SAME WI-FI';
    if (!inRoom) {
      const base = joinBase(location, this.app.serverInfo);
      this.$('#room-server-note').textContent = this.app.serverInfo?.rooms
        ? !isLocalHost(location.hostname) && !base
          ? linksGoThroughBash()
            ? 'Online room: phones need internet and access to this Bash space.'
            : 'Phones on the same Wi-Fi can join by scanning the room QR.'
          : base
          ? `Phones on the same Wi-Fi open ${base.replace(/\/$/, '')}`
          : 'Connect this laptop to Wi-Fi (or turn on its hotspot) so phones can join.'
        : 'Phone vs phone needs the game server on the booth laptop (npm start).';
      return;
    }
    // QR to join this room
    const base = joinBase(location, this.app.serverInfo);
    const qrBox = this.$('#room-qr');
    const suffix = `?room=${this.code}${this.booth ? '&booth=1' : ''}`;
    const url = base ? `${base}${suffix}` : isLocalHost(location.hostname) ? null : appLink(`/${suffix}`);
    if (qrBox.dataset.url !== url) {
      qrBox.dataset.url = url ?? '';
      qrBox.innerHTML = '';
      if (url) {
        const cv = qrCanvas(url, 260, 'M', this.doc);
        cv.setAttribute('aria-label', 'QR code to join this room');
        qrBox.appendChild(cv);
      }
    }
    this.$('#room-big-code').textContent = this.code;
    this.$('#room-url').textContent = url && base ? url.replace(/^https?:\/\//, '') : '';
    const seats = this.lobby?.seats ?? [null, null];
    const full = seats.every(Boolean);
    this.el.classList.toggle('room-full', full && this.side >= 0);
    this.el.classList.toggle('room-screen-role', this.side === -1);
    this.$('#room-seats').innerHTML = seats
      .map((s, i) => {
        const you = i === this.side ? '<em>YOU</em>' : '';
        if (!s) return `<div class="room-seat empty p${i + 1}"><b>${esc(this.expected?.[i] ?? `P${i + 1}`)}</b><span>${this.booth ? 'SCAN + ENTER QUEUE NAME' : 'SCAN TO JOIN'}</span></div>`;
        const art = s.fighter ? `<img src="${portraitUrl(s.fighter)}" alt="">` : '<i>?</i>';
        const state = s.ready ? 'READY' : s.fighter ? getFighterDef(s.fighter).name : 'PICKING…';
        return `<div class="room-seat p${i + 1}${s.ready ? ' ready' : ''}">${art}<b>${esc(s.name)} ${you}</b><span>${esc(state)}</span></div>`;
      })
      .join('<div class="room-vs">VS</div>');
    const player = this.side >= 0;
    this.$('#room-me').hidden = !player;
    this.$('#room-myname').disabled = Boolean(this.booth && player);
    this.$('#room-watch').hidden = player;
    this.$('#room-myname').value = this.name;
    this.el.querySelectorAll('.room-pick').forEach((b) => b.classList.toggle('picked', b.dataset.fighter === this.fighter));
    const readyBtn = this.$('#room-ready');
    readyBtn.textContent = this.ready ? 'NOT READY' : 'READY!';
    readyBtn.classList.toggle('btn-pink', !this.ready);
    readyBtn.classList.toggle('btn-ghost', this.ready);
    readyBtn.disabled = !this.fighter;
    let st = '';
    if (!full) st = this.booth ? `${this.expected?.join(' vs ') ?? 'Next pair'}: scan the booth QR and enter your queue name.` : player ? 'Waiting for the other player to scan…' : 'Two players scan the code with their phones.';
    else if (this.lobby?.playing) st = 'Fight in progress…';
    else if (player) st = this.ready ? 'Waiting for the other player…' : this.fighter ? 'Tap READY when you are set.' : 'Pick your fighter.';
    else st = 'Fight starts when both players are ready.';
    if (this.booth && this.callDeadline && !this.lobby?.playing) {
      const left = Math.max(0, Math.ceil((this.callDeadline - (Date.now() + this.serverOffset)) / 1000));
      st = `NEXT PLAYER · READY in ${left}s · ${st}`;
    }
    this.status(st);
  }
}
