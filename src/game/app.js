// Screen flow and main loop:  title -> select -> vs -> fight -> winner -> (rematch | select | title)
// Refactored 2026-12-18: input, actions, operator commands, attract loop and
// winner screen live in sibling modules (app-input.js, app-actions.js,
// operator-commands.js, attract-controller.js, winner-screen.js); App keeps
// construction, screen flow, fight start and the frame loop.

import { FPS, STAGE } from '../core/config.js';
import { getFighterDef, portraitUrl } from '../core/roster.js';
import { InputManager } from '../input/input-manager.js';
import { Arena } from '../render/arena.js';
import { isMuted, playSfx, setMuted, unlockAudio } from '../audio/sfx.js';
import { MenuNav } from '../ui/menu-nav.js';
import { SelectScreen } from '../ui/select-screen.js';
import { EventBus } from './event-bus.js';
import { BoothUI } from '../booth/booth-ui.js';
import { say } from '../audio/announcer.js';
import { playMusic, setMusicEnabled, setMusicPaused } from '../audio/music.js';
import { ThemePicker } from '../ui/theme-picker.js';
import { GamepadInput } from '../input/gamepad.js';
import { AttractCycle } from './attract.js';
import { GameLink, frameSnapshot } from '../booth/operator-link.js';
import { checkPin } from '../booth/pin.js';
import { RoomScreen } from '../net/room-screen.js';
import { loadLinkContext } from '../ui/app-link.js';
import { Lockstep } from '../net/lockstep.js';
import { loadThemeId, saveThemeId } from './theme-pref.js';
import { canSameScreenVersus, detectPlatform, platformNote } from './platform.js';
import { linesForBoothStart } from '../audio/announcer-lines.js';
import { FightScene } from './fight-scene.js';
import { computeStageLayout } from './layout.js';
import { bindInitialCard, openInitialCard as openInitialCardImpl, pickInitialFighter as pickInitialFighterImpl } from './initial-card.js';
import { loadBoothData } from '../booth/storage.js';
import { DIFFICULTIES, PERFORMANCE_MODES, cycleValue, loadSettings, effectsScale, performanceDpr, saveSettings, saveSettingsForContext, settingsLabel } from './settings.js';

import { bindClicks as bindClicksImpl, bindInputModeDetection as bindInputModeDetectionImpl, bindTouchControls as bindTouchControlsImpl, handlePadMenu as handlePadMenuImpl, handlePress as handlePressImpl, noteActivity as noteActivityImpl, setTouchMode as setTouchModeImpl, useNav as useNavImpl } from './app-input.js';
import { runAction as runActionImpl } from './app-actions.js';
import { endBoothMatchNow as endBoothMatchNowImpl, linkState as linkStateImpl, onLinkChange as onLinkChangeImpl, operatorCommand as operatorCommandImpl } from './operator-commands.js';
import { endAttract as endAttractImpl, endAttractDemoOnly as endAttractDemoOnlyImpl, startDemo as startDemoImpl, tickAttract as tickAttractImpl } from './attract-controller.js';
import { buildCards as buildCardsImpl, confetti as confettiImpl, openCards as openCardsImpl, renderCards as renderCardsImpl, renderDebrief as renderDebriefImpl, showWinner as showWinnerImpl } from './winner-screen.js';
import { advanceBoothAfterWinner as advanceBoothAfterWinnerImpl, forceEndBooth as forceEndBoothImpl, onBoothRoomChange as onBoothRoomChangeImpl, onBoothRoomLost as onBoothRoomLostImpl, openBoothRoom as openBoothRoomImpl, prepareBoothNetFight as prepareBoothNetFightImpl, renderBoothRoom as renderBoothRoomImpl, startLocalFallbackBoothMatch as startLocalFallbackBoothMatchImpl, syncBoothRoom as syncBoothRoomImpl, tickBoothLobby as tickBoothLobbyImpl } from './booth-room-controller.js';

const STEP_MS = 1000 / FPS;
const VS_SPLASH_MS = 1700;

export class App {
  constructor(doc = document) {
    this.doc = doc;
    this.bus = new EventBus();
    this.input = new InputManager();
    this.arena = new Arena(loadThemeId());
    this.canvas = doc.getElementById('stage');
    this.ctx = this.canvas.getContext('2d');
    this.screen = null;
    this.mode = 'cpu';
    this.picks = ['foxy', 'bolt'];
    this.scene = null;
    this.modal = null;
    this.time = 0;
    this.insets = window.bash?.safeArea?.insets ?? { top: 0, right: 0, bottom: 0, left: 0 };
    this.touch = window.matchMedia?.('(pointer: coarse)').matches ?? false;
    this.platform = detectPlatform({ coarsePointer: this.touch, width: window.innerWidth, height: window.innerHeight });
    this.settings = loadSettings(undefined, window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    this.arena.setSettings(this.settings); // stands respect reduce motion / LOW from the title screen on

    this.screens = Object.fromEntries(
      [...doc.querySelectorAll('.screen')].map((el) => [el.dataset.screen, el]),
    );
    this.navs = new Map();
    for (const el of doc.querySelectorAll('[data-screen], .modal')) {
      const menu = el.querySelector('[data-menu]');
      if (menu) this.navs.set(el, new MenuNav(menu));
    }
    this.select = new SelectScreen(this.screens.select, {
      onReady: (picks) => this.startVs(picks),
      onBack: () => this.leaveSelect(),
      sfx: playSfx,
    });
    this.pauseBtn = doc.getElementById('pause-btn');
    this.booth = new BoothUI(doc, { sfx: playSfx });
    this.themePicker = new ThemePicker(doc, () => this.arena.theme.id);
    this.updateArenaLabel();
    this.boothMatch = null; // { p1, p2, mode } while a booth match is running
    this.leaderboardReturn = 'title';
    this.pads = new GamepadInput(this.input, (e) => this.handlePadMenu(e));
    this.attract = new AttractCycle();
    this.demo = false;
    this.demoCount = 0;
    this.link = new GameLink({
      command: (name, args) => this.operatorCommand(name, args),
      key: (code, down) => this.input.handleKey({ code, repeat: false, target: null, preventDefault() {} }, down),
      state: () => this.linkState(),
      onLinkChange: (on) => this.onLinkChange(on),
    });
    this.booth.onChange = () => {
      this.link.sendState();
      if (this.screen === 'booth' && !this.boothMatch) queueMicrotask(() => this.syncBoothRoom());
      else this.renderBoothRoom();
    };
  }

  /** True while the operator screen is open: participants lose all booth controls. */
  get linked() {
    return this.link.linked;
  }

  start() {
    this.input.attach(window);
    this.input.onPress((e) => this.handlePress(e));
    this.bindClicks();
    this.serverInfo = null;
    fetch('api/info')
      .then((r) => (r.ok ? r.json() : null))
      .then((info) => { this.serverInfo = info; this.room?.render(); if (this.screen === 'booth') this.syncBoothRoom(); else this.renderBoothRoom(); })
      .catch(() => {});
    this.doc.getElementById('pin-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = this.doc.getElementById('pin-input');
      const ok = await checkPin(input.value);
      input.value = '';
      if (ok) {
        playSfx('confirm');
        this.closeModal();
        this.openModal('modal-operator');
      } else {
        playSfx('back');
        this.doc.getElementById('pin-msg').textContent = 'Wrong PIN';
      }
    });
    bindInitialCard(this);
    this.renderSettings();
    this.room = new RoomScreen(this);
    loadLinkContext().then(() => this.room.render());
    this.bindTouchControls();
    this.bindInputModeDetection();
    window.bash?.safeArea?.onChange((next) => (this.insets = next));
    window.addEventListener('resize', () => { this.updatePlatform(); this.resize(); });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.screen === 'fight' && !this.demo && !this.linked && this.mode !== 'net') this.pause();
    });
    this.setTouchMode(this.touch);
    this.updatePlatform();
    this.resize();
    this.showScreen('title');
    const params = new URLSearchParams(location.search);
    if (params.has('board')) this.openSpectatorBoard(true);
    // Hidden operator panel: no visible button for participants.
    // The operator opens it with ?operator=1 or the O key
    // (PIN still applies when one is set).
    if (params.has('operator') && !this.linked) this.runAction('operator');
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'KeyO' || e.repeat || this.linked || this.modal) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
      if (['title', 'booth', 'leaderboard'].includes(this.screen)) this.runAction('operator');
    });
    // Deep links cannot bypass the platform matrix: same-screen 2P is PC only.
    if (this.platform === 'phone' && ['versus', '2p', '2players', 'local'].includes((params.get('mode') || '').toLowerCase())) {
      this.showScreen('title');
      this.updatePlatform('2 PLAYERS same screen is PC only. Use PHONE VS PHONE QR or BOOTH MODE QR on this phone.');
    }
    const roomCode = params.get('room');
    if (roomCode && !this.linked) this.room.open(roomCode, params.has('booth'));
    this.last = performance.now();
    this.acc = 0;
    requestAnimationFrame((t) => this.frame(t));
  }

  // ---------- input wiring ----------

  bindClicks() { return bindClicksImpl(this); }

  runAction(action, btn = null) { return runActionImpl(this, action, btn); }
  noteActivity() { return noteActivityImpl(this); }

  handlePadMenu({ player, action }) { return handlePadMenuImpl(this, { player, action }); }

  handlePress(e) { return handlePressImpl(this, e); }

  useNav(el, e) { return useNavImpl(this, el, e); }

  bindTouchControls() { return bindTouchControlsImpl(this); }

  bindInputModeDetection() { return bindInputModeDetectionImpl(this); }

  setTouchMode(on) { return setTouchModeImpl(this, on); }

  // ---------- screens ----------

  updatePlatform(note = null) {
    this.platform = detectPlatform({
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches ?? this.touch,
      width: window.innerWidth,
      height: window.innerHeight,
    });
    const phone = this.platform === 'phone';
    this.doc.body.classList.toggle('platform-phone', phone);
    this.doc.body.classList.toggle('platform-pc', !phone);
    this.doc.body.dataset.platform = this.platform;
    const setDisabled = (action, disabled, title) => {
      const btn = this.doc.querySelector(`[data-action="${action}"]`);
      if (!btn) return;
      btn.disabled = disabled;
      btn.setAttribute('aria-disabled', String(disabled));
      if (title) btn.title = title;
      else btn.removeAttribute('title');
    };
    setDisabled('mode-versus', phone, phone ? 'PC only: use PHONE VS PHONE QR or BOOTH MODE QR on a phone' : '');
    setDisabled('booth-tools', phone, phone ? 'Booth big-screen tools; phones join with the booth QR' : '');
    setDisabled('controllers', phone, phone ? 'PC keyboard/gamepad setup' : '');
    const boothLabel = this.doc.getElementById('booth-mode-label');
    const boothNote = this.doc.getElementById('booth-mode-note');
    if (boothLabel) boothLabel.textContent = phone ? 'BOOTH MODE QR' : 'BOOTH MODE';
    if (boothNote) boothNote.textContent = phone ? 'scan big-screen QR · own controls' : 'BOOTH QR · king of the hill';
    const el = this.doc.getElementById('platform-note');
    if (el) el.textContent = note || platformNote(this.platform);
    return this.platform;
  }

  guardSameScreenVersus() {
    this.updatePlatform();
    if (canSameScreenVersus(this.platform)) return true;
    this.scene = null;
    this.mode = 'cpu';
    this.doc.body.classList.remove('two-player');
    this.showScreen('title');
    this.updatePlatform('2 PLAYERS same screen is PC only. Use PHONE VS PHONE QR or BOOTH MODE QR on this phone.');
    return false;
  }

  showScreen(name) {
    if (name === 'title' && this.linked) {
      // with an operator the booth screen is "home"
      this.booth.render();
      name = 'booth';
    }
    if (name !== this.screen) {
      if (name === 'title') say(['title'], { interrupt: true });
      if (name === 'select') say(['select'], { interrupt: true });
    }
    this.screen = name;
    playMusic(name === 'fight' ? 'fight' : 'menu', this.arena.theme.music);
    for (const [key, el] of Object.entries(this.screens)) el.classList.toggle('active', key === name);
    this.doc.body.classList.toggle('in-fight', name === 'fight');
    if (['title', 'booth', 'leaderboard'].includes(name)) this.doc.body.classList.remove('training');
    const el = this.screens[name];
    if (el) this.navs.get(el)?.reset();
    if (name !== 'fight') this.input.releaseAll();
    this.bus.emit('screen', { name });
    this.link?.sendState();
  }

  setArenaTheme(id) {
    if (!id) return;
    this.arena.setTheme(id);
    saveThemeId(this.arena.theme.id);
    this.themePicker.render();
    this.updateArenaLabel();
  }

  updateArenaLabel() {
    const el = this.doc.getElementById('arena-name');
    if (el) el.textContent = this.arena.theme.name;
  }

  leaveSelect() {
    if (this.linked && this.boothMatch) return;
    if (this.boothMatch) {
      this.booth.cancelMatch();
      this.boothMatch = null;
      this.openBooth();
    } else this.showScreen('title');
  }

  openBooth() {
    this.boothMatch = null;
    this.doc.body.classList.remove('net-watcher', 'booth-watcher');
    this.booth.render();
    this.showScreen('booth');
    this.renderBoothRoom();
    queueMicrotask(() => this.syncBoothRoom());
  }

  renderBoothRoom() { return renderBoothRoomImpl(this); }
  syncBoothRoom(opts) { return syncBoothRoomImpl(this, opts); }
  onBoothRoomChange() { return onBoothRoomChangeImpl(this); }
  onBoothRoomLost() { return onBoothRoomLostImpl(this); }
  advanceBoothAfterWinner() { return advanceBoothAfterWinnerImpl(this); }
  forceEndBooth() { return forceEndBoothImpl(this); }

  openLeaderboard() {
    this.leaderboardReturn = this.screen === 'title' && !this.linked ? 'title' : 'booth';
    this.booth.render();
    this.showScreen('leaderboard');
  }

  openInitialCard() { return openInitialCardImpl(this); }
  pickInitialFighter(id) { return pickInitialFighterImpl(this, id); }

  /** Spectator board (?board=1 or BOOTH TOOLS): leaderboard for a second screen. */
  openSpectatorBoard(watch = false) {
    this.doc.body.classList.add('spectator-board');
    this.leaderboardReturn = 'title';
    this.booth.render();
    this.showScreen('leaderboard');
    if (watch && !this.boardTimer) {
      this.boardTimer = setInterval(() => {
        const saved = loadBoothData();
        if (saved?.board?.players) this.booth.board = saved.board;
        if (saved?.fighters) this.booth.fighters = saved.fighters;
        this.booth.render();
      }, 5000);
    }
  }

  /** Booth main flow: open the reserved QR room; phones play, big screen watches. */
  startBoothMatch() {
    return openBoothRoomImpl(this);
  }

  /** Operator-only one-screen fallback, clearly separate from booth QR KOTH. */
  startLocalFallbackBoothMatch() {
    return startLocalFallbackBoothMatchImpl(this);
  }

  // ---------- phone vs phone ----------

  /** The room server says both phones are ready. side: 0/1, or -1 for a watching screen. */
  startNetFight(msg, side, client) {
    if (this.demo) this.endAttractDemoOnly();
    this.closeModal();
    this.mode = 'net';
    if (!prepareBoothNetFightImpl(this, msg, side)) return;
    this.netNames = msg.names;
    this.netRules = msg.rules ?? null;
    this.netMatch = msg.match;
    this.lockstep = new Lockstep({ side, delay: msg.delay, match: msg.match, send: (m) => client.send(m) });
    this.startVs(msg.picks);
  }

  netInput(m) {
    this.lockstep?.receive(m);
  }

  /** The other phone (or the connection) went away. */
  netLeft(side) {
    if (this.mode !== 'net') return;
    const busy = ['fight', 'vs'].includes(this.screen);
    if (!busy) return;
    clearTimeout(this.vsTimer);
    const wasBoothWatcher = this.boothNet && this.netSide === -1;
    const wasBoothPhone = this.boothNet && this.netSide >= 0;
    this.scene = null;
    this.lockstep = null;
    this.closeModal();
    if (wasBoothWatcher) {
      // No result is recorded for a disconnect. Champion/queue are restored
      // to the front and a fresh QR room is opened for the same pair.
      if (this.boothMatch) this.booth.cancelMatch();
      this.boothMatch = null;
      this.mode = 'cpu';
      this.openBooth();
      this.booth.el.msg.textContent = 'A booth phone disconnected. No result recorded; scan the new QR room to reconnect.';
      return;
    }
    if (side === null) {
      this.room.open();
    } else {
      this.room.backToLobby();
      this.room.error(wasBoothPhone
        ? 'The other booth phone left. No result was recorded; wait for the big screen QR room.'
        : `${this.netNames?.[side] ?? 'The other player'} left the fight.`);
    }
  }

  /** Name labels for the HUD / select panels. */
  playerLabels() {
    if (this.mode === 'net' && this.netNames) return this.netNames;
    if (this.boothMatch) return [this.boothMatch.p1, this.boothMatch.p2];
    return ['P1', this.mode === 'cpu' ? 'CPU' : this.mode === 'training' ? 'DUMMY' : 'P2'];
  }

  openSelect(mode, previous = null, labels = null) {
    if (mode === 'versus' && !this.guardSameScreenVersus()) return false;
    if (!labels) this.boothMatch = null;
    this.mode = mode;
    this.doc.body.classList.toggle('training', mode === 'training');
    this.scene = null;
    this.select.setHint(this.touch);
    this.select.open(mode, previous, labels);
    this.select.setHint(this.touch);
    this.showScreen('select');
  }

  startVs(picks) {
    this.picks = picks;
    if (this.mode === 'training') {
      this.startFight(picks);
      return;
    }
    const el = this.screens.vs;
    const sides = el.querySelectorAll('.vs-side');
    picks.forEach((id, i) => {
      sides[i].querySelector('img').src = portraitUrl(id);
      sides[i].querySelector('.vs-name').textContent = getFighterDef(id).name;
    });
    this.showScreen('vs');
    playSfx('fight');
    clearTimeout(this.vsTimer);
    this.vsTimer = setTimeout(() => {
      if (this.screen === 'vs') this.startFight(picks);
    }, VS_SPLASH_MS);
  }

  startFight(picks, labels = null) {
    if (this.mode === 'versus' && !this.guardSameScreenVersus()) return false;
    clearTimeout(this.vsTimer);
    if (this.mode !== 'demo' && this.demo) {
      const mode = this.mode;
      this.endAttractDemoOnly();
      this.mode = mode;
    }
    this.picks = picks;
    this.scene = new FightScene({
      p1: picks[0],
      p2: picks[1],
      mode: this.mode,
      input: this.input,
      arena: this.arena,
      labels: labels ?? this.playerLabels(),
      net: this.mode === 'net' ? this.lockstep : null,
      settings: this.settings,
      ruleset: this.boothMatch || this.boothNet ? (this.netRules ?? this.booth.rules) : null,
      onEvent: (e) => {
        if (e.type === 'announce') this.link.post({ type: 'announce', e });
        if (e.type === 'roundEnd') this.bus.emit('roundEnd', e);
        if (e.type === 'matchEnd') this.bus.emit('matchEnd', { ...e, p1: picks[0], p2: picks[1], mode: this.mode });
      },
    });
    this.doc.body.classList.toggle('two-player', this.mode === 'versus');
    const ownTag = this.doc.querySelector('.tset-p1 .tset-tag');
    if (ownTag) ownTag.textContent = this.mode === 'net' && this.netSide >= 0 ? `P${this.netSide + 1}` : 'P1';
    this.doc.body.classList.toggle('training', this.mode === 'training');
    this.doc.body.classList.toggle('net-match', this.mode === 'net');
    this.showScreen('fight');
    this.input.clearPressed();
    this.bus.emit('matchStart', { p1: picks[0], p2: picks[1], mode: this.mode });
  }

  /** Controller count on the title button and the live CONTROLLERS panel. */
  renderPads(force = false) {
    const key = `${this.pads.count}|${this.pads.names.join('|')}`;
    if (!force && key === this.padsKey) return;
    if (this.padsKey !== undefined && this.pads.count > (this.padsCount ?? 0)) playSfx('confirm');
    this.padsKey = key;
    this.padsCount = this.pads.count;
    const count = this.doc.getElementById('pads-count');
    if (count) count.textContent = `${this.pads.count}/2`;
    for (let i = 0; i < 2; i++) {
      const slot = this.doc.getElementById(`pad-slot-${i}`);
      if (!slot) continue;
      const on = i < this.pads.count;
      slot.classList.toggle('on', on);
      slot.querySelector('.pad-state').textContent = on ? 'READY' : 'PRESS A BUTTON';
      slot.querySelector('.pad-name').textContent = on ? this.pads.names[i] : i === 0 ? 'or keyboard A D W S F G' : 'or keyboard arrows K L';
    }
  }

  // ---------- operator screen ----------

  onLinkChange(on) { return onLinkChangeImpl(this, on); }

  linkState() { return linkStateImpl(this); }
  operatorCommand(name, a) { return operatorCommandImpl(this, name, a); }

  endBoothMatchNow() { return endBoothMatchNowImpl(this); }

  // ---------- attract loop ----------

  startDemo() { return startDemoImpl(this); }
  endAttract() { return endAttractImpl(this); }

  tickAttract(now) { return tickAttractImpl(this, now); }

  endAttractDemoOnly() { return endAttractDemoOnlyImpl(this); }

  showWinner() { return showWinnerImpl(this); }

  renderDebrief(m, labels) { return renderDebriefImpl(this, m, labels); }
  buildCards(m, labels, w) { return buildCardsImpl(this, m, labels, w); }

  openCards() { return openCardsImpl(this); }

  renderCards(mode) { return renderCardsImpl(this, mode); }

  confetti() { return confettiImpl(this); }

  openModal(id) {
    this.modal = this.doc.getElementById(id);
    this.modal.classList.add('open');
    this.navs.get(this.modal)?.reset();
  }

  closeModal() {
    this.modal?.classList.remove('open');
    this.modal = null;
  }

  pause(byOperator = false) {
    if (this.screen !== 'fight' || !this.scene || this.scene.paused) return;
    if (this.linked && !byOperator) return;
    if (this.mode === 'net') return; // a phone fight cannot be paused by one side
    this.doc.body.classList.toggle('op-paused', byOperator);
    this.scene.paused = true;
    setMusicPaused(true);
    this.input.releaseAll();
    this.doc.querySelectorAll('.tbtn.down').forEach((b) => b.classList.remove('down'));
    this.openModal('modal-pause');
  }

  resume() {
    this.closeModal();
    if (this.scene) this.scene.paused = false;
    setMusicPaused(false);
    this.input.clearPressed();
    this.last = performance.now();
  }

  resetTraining() {
    if (this.mode !== 'training' || !this.scene?.resetTrainingTrial) return;
    this.scene.resetTrainingTrial();
    this.resume();
  }

  changeTrainingFighter() {
    if (this.mode !== 'training') return;
    this.closeModal();
    this.scene = null;
    setMusicPaused(false);
    this.openSelect('training', this.picks);
  }

  toggleSound() {
    unlockAudio();
    this.settings.sound = !this.settings.sound;
    saveSettings(this.settings);
    this.applyAudioSettings();
    this.renderSettings();
    playSfx('confirm');
  }

  /** Corner speaker = all sound; MUSIC setting only stops the loop. */
  applyAudioSettings() {
    setMuted(!this.settings.sound);
    setMusicEnabled(this.settings.music);
    const btn = this.doc.querySelector('.sound-btn');
    if (btn) {
      btn.classList.toggle('muted', isMuted());
      btn.setAttribute('aria-label', isMuted() ? 'Sound off' : 'Sound on');
    }
  }

  // ---------- loop + drawing ----------

  /** Settings modal buttons + title CPU label always show current values. */
  renderSettings() {
    const label = settingsLabel(this.settings);
    for (const [key, value] of Object.entries(label)) {
      const el = this.doc.getElementById(`setting-${key}`);
      if (el) el.textContent = value;
    }
    const cpuLabel = this.doc.getElementById('cpu-difficulty-label');
    if (cpuLabel) cpuLabel.textContent = label.difficulty;
    this.doc.body.classList.toggle('reduce-motion', this.settings.reduceMotion);
    this.doc.body.classList.toggle('colorblind-hp', this.settings.colorblindHp);
    this.applyAudioSettings();
  }

  /** Cycle/toggle one setting, persist it, and apply it immediately. */
  changeSetting(key) {
    if (key === 'difficulty') this.settings.difficulty = cycleValue(DIFFICULTIES, this.settings.difficulty);
    else if (key === 'performance') this.settings.performance = cycleValue(PERFORMANCE_MODES, this.settings.performance);
    else if (key === 'reduceMotion') this.settings.reduceMotion = !this.settings.reduceMotion;
    else if (key === 'colorblindHp') this.settings.colorblindHp = !this.settings.colorblindHp;
    else if (key === 'sound') this.settings.sound = !this.settings.sound;
    else if (key === 'music') this.settings.music = !this.settings.music;
    else return;
    saveSettingsForContext(this.settings, { boothSession: this.linked || this.screen === 'booth' || Boolean(this.boothMatch) });
    this.renderSettings();
    this.resize(); // performance mode changes the canvas pixel ratio now
    this.arena.setSettings(this.settings);
    // Accessibility toggles apply to a fight already on screen too.
    if (this.scene) {
      this.scene.settings = this.settings;
      this.scene.effects.reduceMotion = this.settings.reduceMotion;
      this.scene.effects.particleScale = effectsScale(this.settings);
      this.scene.hud.reduceMotion = this.settings.reduceMotion;
      this.scene.hud.colorblindHp = this.settings.colorblindHp;
    }
  }

  resize() {
    const dpr = performanceDpr(this.settings?.performance, window.devicePixelRatio || 1, this.touch);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.dpr = dpr;
  }

  frame(now) {
    this.link.checkLink();
    tickBoothLobbyImpl(this);
    this.doc.body.classList.toggle('booth-match', this.boothMatch !== null);
    if (this.linked && this.scene && this.screen === 'fight' && now - (this.lastFrameSent ?? 0) > 33) {
      this.lastFrameSent = now;
      this.link.post(frameSnapshot(this.scene, { theme: this.arena.theme.id, paused: this.scene.paused, demo: this.demo }));
    }
    this.pads.poll();
    this.renderPads();
    this.tickAttract(now);
    const elapsed = Math.min(250, now - this.last);
    this.last = now;
    this.acc += elapsed;
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      this.time += 1;
      if (this.screen === 'fight' && this.scene) {
        this.scene.update();
        if (this.scene.done) {
          if (!this.demo) this.showWinner();
          break;
        }
      }
    }
    if (this.screen === 'select') this.select.tick(now);
    if (this.viewW !== window.innerWidth || this.viewH !== window.innerHeight) this.resize();
    this.draw();
    requestAnimationFrame((t) => this.frame(t));
  }

  draw() {
    const { ctx } = this;
    const inFight = this.screen === 'fight' && this.scene;
    const layout = computeStageLayout({
      width: this.viewW,
      height: this.viewH,
      insets: this.insets,
      touch: inFight && this.touch && !this.demo,
    });
    const stripCss = `${Math.round(layout.strip)}px`;
    if (this.touchStripCss !== stripCss) {
      this.touchStripCss = stripCss;
      this.doc.documentElement.style.setProperty('--touch-strip', stripCss);
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.arena.drawSurround(ctx, this.viewW, this.viewH, layout);
    if (inFight && layout.portrait && layout.touch) {
      // Portrait camera + screen-space HUD live in FightScene.draw.
      this.scene.draw(ctx, layout);
    } else {
      ctx.save();
      ctx.translate(layout.x, layout.y);
      ctx.scale(layout.scale, layout.scale);
      ctx.beginPath();
      ctx.rect(0, 0, STAGE.width, STAGE.height);
      ctx.clip();
      if (inFight) this.scene.draw(ctx, layout);
      else this.arena.draw(ctx, this.time, 0.3);
      ctx.restore();
    }
    if (inFight && !this.demo) this.placePauseButton(layout);
  }

  /** Invisible button laid exactly over the HUD timer box. */
  placePauseButton(layout) {
    const k = layout.scale;
    const rect = layout.portrait && layout.touch
      ? {
        left: `${Math.round(layout.x + layout.w / 2 - 28)}px`,
        top: `${Math.round(layout.y + 2)}px`,
        width: '56px',
        height: '56px',
      }
      : {
        left: `${Math.round(layout.x + (STAGE.width / 2 - 36) * k)}px`,
        top: `${Math.round(layout.y + 20 * k)}px`,
        width: `${Math.max(44, Math.round(72 * k))}px`,
        height: `${Math.max(44, Math.round(68 * k))}px`,
      };
    const style = this.pauseBtn.style;
    for (const [key, v] of Object.entries(rect)) if (style[key] !== v) style[key] = v;
  }

}
