// Title/menu button actions extracted from App. `app` is the App instance.
import { playSfx } from '../audio/sfx.js';
import { hasPin } from '../booth/pin.js';
import { historyToCsv } from '../booth/history.js';
import { diagnosticsJson } from '../booth/diagnostics.js';
import { downloadText } from '../ui/download.js';
import { appLink } from '../ui/app-link.js';

export function runAction(app, action, btn = null) {
  const actions = {
    arena: () => {
      app.themePicker.render();
      app.openModal('modal-arena');
    },
    controllers: () => {
      if (app.platform === 'phone') return app.updatePlatform('GAMEPADS are PC setup. This phone uses its own touch controls.');
      app.renderPads(true);
      app.openModal('modal-pads');
    },
    cards: () => app.openCards(),
    'initial-card': () => app.openInitialCard(),
    'initial-fighter': () => app.pickInitialFighter(btn?.dataset.fighter),
    'booth-tools': () => { if (app.platform === 'phone') return app.updatePlatform('BOOTH TOOLS live on the booth big screen. Phones join with the booth QR.'); app.openModal('modal-booth-tools'); },
    queue: () => { app.closeModal(); app.openBooth(); setTimeout(() => app.doc.getElementById('join-name')?.focus(), 50); },
    board: () => { app.closeModal(); app.openSpectatorBoard(); },
    room: () => app.room.open(),
    'room-create': () => app.room.create('player'),
    'room-screen': () => app.room.create('screen'),
    'room-leave': () => {
      app.room.leave();
      history.replaceState(null, '', location.pathname);
      app.showScreen('title');
    },
    'room-pick': () => app.room.pick(btn?.dataset.fighter),
    'room-ready': () => app.room.toggleReady(),
    'card-mode': () => app.renderCards(btn?.dataset.mode),
    'csv-board': () => downloadText(`hypefight-leaderboard-${stamp()}.csv`, app.booth.boardCsv()),
    'csv-matches': () => downloadText(`hypefight-matches-${stamp()}.csv`, historyToCsv(app.booth.history)),
    'diagnostics-json': () => downloadText(`hypefight-diagnostics-${stamp()}.json`, diagnosticsJson({ history: app.booth.history, board: app.booth.board, booth: app.booth.booth, rules: app.booth.rules }), 'application/json'),
    'pick-arena': () => app.setArenaTheme(btn?.dataset.theme),
    'mode-cpu': () => app.openSelect('cpu'),
    'mode-versus': () => app.guardSameScreenVersus() && app.openSelect('versus'),
    'mode-training': () => app.openSelect('training'),
    'training-reset': () => app.resetTraining(),
    'training-select': () => app.changeTrainingFighter(),
    help: () => app.openModal('modal-help'),
    settings: () => {
      app.settingsReturn = app.modal?.id === 'modal-pause' ? 'modal-pause' : null;
      app.renderSettings();
      app.openModal('modal-settings');
    },
    'close-settings': () => {
      const back = app.settingsReturn;
      app.settingsReturn = null;
      if (back) app.openModal(back);
      else app.closeModal();
    },
    'setting-difficulty': () => app.changeSetting('difficulty'),
    'setting-reduce-motion': () => app.changeSetting('reduceMotion'),
    'setting-colorblind': () => app.changeSetting('colorblindHp'),
    'setting-performance': () => app.changeSetting('performance'),
    'setting-sound': () => app.changeSetting('sound'),
    'setting-music': () => app.changeSetting('music'),
    'close-help': () => app.closeModal(),
    'toggle-sound': () => app.toggleSound(),
    back: () => app.leaveSelect(),
    pause: () => app.pause(),
    resume: () => app.resume(),
    quit: () => {
      app.closeModal();
      app.scene = null;
      if (app.boothMatch) {
        app.booth.cancelMatch();
        app.boothMatch = null;
        app.openBooth();
      } else app.showScreen('title');
    },
    booth: () => {
      if (app.platform === 'phone') {
        app.room.open();
        app.doc.getElementById('room-title').textContent = 'BOOTH MODE QR';
        app.room.error('Scan the QR on the booth big screen, or enter its 4-letter room code. Your phone keeps one full control set.');
        return;
      }
      app.openBooth();
    },
    'booth-start': () => app.startBoothMatch(),
    'booth-local-fallback': () => { if (!app.guardSameScreenVersus()) return; app.startLocalFallbackBoothMatch(); },
    'booth-next': () => (app.boothNet && app.netSide === -1 ? app.advanceBoothAfterWinner() : app.openBooth()),
    leaderboard: () => { app.closeModal(); app.openLeaderboard(); },
    'leaderboard-back': () => app.showScreen(app.leaderboardReturn),
    operator: () => {
      app.closeModal();
      if (hasPin()) {
        app.doc.getElementById('pin-msg').textContent = '';
        app.openModal('modal-pin');
        setTimeout(() => app.doc.getElementById('pin-input')?.focus(), 50);
      } else app.openModal('modal-operator');
    },
    'open-operator': () => {
      app.closeModal();
      // inside a private Bash preview the raw address is refused, so go through Bash
      window.open(appLink('/operator.html'), 'hypefight-operator', 'popup,width=1280,height=800');
    },
    'close-modal': () => {
      app.booth.disarm();
      app.closeModal();
    },
    'op-force-end': () => app.forceEndBooth(),
    'op-local-fallback': () => { if (!app.guardSameScreenVersus()) return; app.closeModal(); app.startLocalFallbackBoothMatch(); },
    'op-skip': () => app.booth.skipNext(),
    'op-clear-queue': () => app.booth.clearQueue(),
    'op-reset-champ': () => app.booth.resetChampion(),
    'op-reset-board': () => app.booth.eraseBoard(),
    rematch: () => {
      if (app.boothNet) {
        app.room.backToLobby();
        app.room.error('Booth KOTH cannot rematch directly. Wait for the next QR room from the big screen.');
        return;
      }
      return app.mode === 'net' ? app.room.backToLobby() : app.startFight(app.picks);
    },
    next: () => app.openSelect(app.mode, app.picks),
    title: () => {
      if (app.mode === 'net') {
        app.room.leave();
        history.replaceState(null, '', location.pathname);
        app.mode = 'cpu';
      }
      app.showScreen('title');
    },
  };
  if (app.linked && !LINKED_ACTIONS.has(action)) return; // the operator screen is in charge
  if (actions[action]) {
    if (!['toggle-sound', 'pause'].includes(action)) playSfx(action === 'back' || action === 'quit' ? 'back' : 'confirm');
    actions[action]();
  }
}

/** Someone touched a control. Returns true if this ended the attract loop. */

/** Buttons participants may still use while the operator screen is in charge. */
export const LINKED_ACTIONS = new Set([
  'cards', 'card-mode', 'settings', 'setting-difficulty', 'setting-reduce-motion', 'setting-colorblind', 'setting-performance', 'setting-sound', 'setting-music', 'close-settings',
  'leaderboard', 'leaderboard-back', 'booth-next', 'help', 'close-help', 'controllers', 'close-modal', 'toggle-sound', 'initial-card', 'initial-fighter', 'board', 'booth-tools',
]);

function stamp() {
  return new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
}
