// Input wiring extracted from App: clicks, keys, gamepad menu, touch controls.
import { playSfx, unlockAudio } from '../audio/sfx.js';
import { ANALOG_REST, analogFromOffset } from '../input/analog.js';

export function bindClicks(app) {
  app.doc.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    unlockAudio();
    app.runAction(btn.dataset.action, btn);
  });
  // First interaction anywhere unlocks audio (browser autoplay rules).
  window.addEventListener('pointerdown', () => unlockAudio(), { once: false, passive: true });
  // Any tap stops the attract loop (capture phase, before buttons react).
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (app.noteActivity()) {
        e.preventDefault();
        e.stopPropagation();
        app.swallowClick = true;
      }
    },
    { capture: true },
  );
  app.doc.addEventListener(
    'click',
    (e) => {
      if (app.swallowClick) {
        app.swallowClick = false;
        e.stopPropagation();
        e.preventDefault();
      }
    },
    { capture: true },
  );
}

export function noteActivity(app) {
  const now = performance.now();
  if (!app.attract.activity(now)) return false;
  app.endAttract();
  return true;
}

export function handlePadMenu(app, { player, action }) {
  if (app.noteActivity()) return;
  if (action === 'back') return app.handlePress({ player, action: 'escape', source: 'gamepad' });
  // START: pause / resume in a fight, confirm everywhere else
  if (app.screen === 'fight' && !app.modal) return app.pause();
  if (app.modal?.id === 'modal-pause') return app.resume();
  app.handlePress({ player, action: 'enter', source: 'gamepad' });
}

export function handlePress(app, e) {
  unlockAudio();
  if (app.noteActivity()) return;
  if (app.linked) {
    // no pausing, quitting or leaving the booth from the participants' side
    if (app.modal?.id === 'modal-pause') return;
    if (!app.modal && e.action === 'escape') return;
    if (app.screen === 'select' && e.action === 'kick' && app.boothMatch) {
      const st = app.select.state;
      if (!st?.locked?.[0] && !st?.locked?.[1]) return;
    }
  }
  if (e.source === 'touch' && app.screen === 'fight') return;
  if (app.modal) {
    if (e.action === 'escape' || e.action === 'kick') {
      if (app.modal.id === 'modal-pause') app.resume();
      else if (app.modal.id === 'modal-settings') app.runAction('close-settings');
      else app.closeModal();
      return;
    }
    app.useNav(app.modal, e);
    return;
  }
  switch (app.screen) {
    case 'title':
      app.useNav(app.screens.title, e);
      break;
    case 'booth':
      if (e.action === 'escape') app.showScreen('title');
      else app.useNav(app.screens.booth, e);
      break;
    case 'leaderboard':
      if (['escape', 'kick', 'punch', 'enter'].includes(e.action)) app.showScreen(app.leaderboardReturn);
      break;
    case 'select':
      app.select.handlePress(e);
      break;
    case 'vs':
      if (e.action === 'punch' || e.action === 'enter') app.startFight(app.picks);
      break;
    case 'fight':
      if (e.action === 'escape') app.pause();
      break;
    case 'winner':
      if (performance.now() - app.winnerShownAt > 700) app.useNav(app.screens.winner, e);
      break;
    default:
      break;
  }
}

export function useNav(app, el, e) {
  const nav = app.navs.get(el);
  const result = nav?.handle(e);
  if (result === 'move') playSfx('move');
}

export function bindTouchControls(app) {
  // Face buttons keep a set of active pointer ids per button. Pointer capture
  // means sliding a thumb off the button cannot leave it stuck, and a second
  // thumb can hold the analog stick while punch/kick/skill is pressed.
  for (const btn of app.doc.querySelectorAll('[data-touch]')) {
    const action = btn.dataset.touch;
    const player = Number(btn.closest('[data-player]')?.dataset.player ?? 0);
    const pointers = new Set();
    const sync = () => {
      const down = pointers.size > 0;
      btn.classList.toggle('down', down);
      app.input.setTouch(player, action, down);
    };
    btn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      pointers.add(ev.pointerId);
      try { btn.setPointerCapture(ev.pointerId); } catch {}
      sync();
    });
    const release = (ev) => {
      if (!pointers.delete(ev.pointerId)) return;
      ev.preventDefault();
      sync();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      btn.addEventListener(type, release);
    }
    btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  }

  for (const stick of app.doc.querySelectorAll('[data-analog]')) {
    const player = Number(stick.closest('[data-player]')?.dataset.player ?? 0);
    let pointerId = null;
    const reset = () => {
      pointerId = null;
      stick.classList.remove('down');
      stick.style.setProperty('--ax', '0px');
      stick.style.setProperty('--ay', '0px');
      stick.dataset.vector = '0,0';
      app.input.setAnalog(player, ANALOG_REST);
    };
    const update = (ev) => {
      const rect = stick.getBoundingClientRect();
      const radius = Math.max(24, Math.min(rect.width, rect.height) * 0.34);
      const result = analogFromOffset(
        ev.clientX - (rect.left + rect.width / 2),
        ev.clientY - (rect.top + rect.height / 2),
        radius,
      );
      stick.style.setProperty('--ax', `${Math.round(result.x * radius)}px`);
      stick.style.setProperty('--ay', `${Math.round(result.y * radius)}px`);
      stick.dataset.vector = `${result.x.toFixed(2)},${result.y.toFixed(2)}`;
      app.input.setAnalog(player, result.actions);
    };
    stick.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      if (pointerId !== null) return;
      pointerId = ev.pointerId;
      stick.classList.add('down');
      try { stick.setPointerCapture(ev.pointerId); } catch {}
      update(ev);
    });
    stick.addEventListener('pointermove', (ev) => {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      update(ev);
    });
    const release = (ev) => {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      reset();
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, release);
    }
    stick.addEventListener('contextmenu', (ev) => ev.preventDefault());
    reset();
  }
}

export function bindInputModeDetection(app) {
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'touch') app.setTouchMode(true);
    },
    { passive: true },
  );
  window.addEventListener('keydown', (e) => {
    if (e.key && e.key.length && !e.repeat && app.touch && !window.matchMedia('(pointer: coarse)').matches) {
      app.setTouchMode(false);
    }
  });
}

export function setTouchMode(app, on) {
  app.touch = on;
  app.doc.body.classList.toggle('touch', on);
  app.select.setHint(on);
}
