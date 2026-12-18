// Attract/demo loop extracted from App. `app` is the App instance.
import { ROSTER } from '../core/roster.js';
import { THEME_LIST } from '../render/arena/themes.js';

export function startDemo(app) {
  app.demo = true;
  app.demoCount += 1;
  app.closeModal();
  // show off a different arena each loop, without changing the saved choice
  app.savedTheme = app.arena.theme.id;
  app.arena.setTheme(THEME_LIST[app.demoCount % THEME_LIST.length].id);
  const ids = ROSTER.map((f) => f.id);
  const a = ids[Math.floor(Math.random() * ids.length)];
  let b = ids[Math.floor(Math.random() * ids.length)];
  if (b === a) b = ids[(ids.indexOf(a) + 1) % ids.length];
  app.mode = 'demo';
  app.doc.body.classList.add('demo');
  app.startFight([a, b], ['CPU', 'CPU']);
}

/** Leave the demo or the attract leaderboard and return to the title menu. */

export function endAttract(app) {
  const wasDemo = app.demo;
  app.demo = false;
  app.doc.body.classList.remove('demo');
  if (wasDemo) {
    app.scene = null;
    app.mode = 'cpu';
    if (app.savedTheme) app.arena.setTheme(app.savedTheme);
  }
  if (app.screen !== 'title') app.showScreen('title');
}

export function tickAttract(app, now) {
  const next = app.attract.tick(now, {
    home: app.linked ? 'booth' : 'title',
    screen: app.screen,
    modal: Boolean(app.modal),
    demoDone: Boolean(app.demo && app.scene?.done),
    hasBoard: rankBoardSize(app.booth) > 0,
  });
  if (next === 'demo') app.startDemo();
  else if (next === 'board') {
    app.endAttractDemoOnly();
    app.leaderboardReturn = 'title';
    app.booth.render();
    app.showScreen('leaderboard');
  } else if (next === 'title') app.endAttract();
}

export function endAttractDemoOnly(app) {
  app.demo = false;
  app.doc.body.classList.remove('demo');
  app.scene = null;
  app.mode = 'cpu';
  if (app.savedTheme) app.arena.setTheme(app.savedTheme);
}

export function rankBoardSize(boothUi) {
  return Object.keys(boothUi?.board?.players ?? {}).length;
}
