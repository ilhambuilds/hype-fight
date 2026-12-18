// Guards for the 2026-12-18 big refactor: App behaviour moved verbatim into
// sibling modules, so each extracted module is exercised with a fake App.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINKED_ACTIONS, runAction } from '../src/game/app-actions.js';
import { operatorCommand, linkState } from '../src/game/operator-commands.js';
import { rankBoardSize } from '../src/game/attract-controller.js';
import { handlePress, noteActivity } from '../src/game/app-input.js';

globalThis.window ??= {}; // unlockAudio() touches window; no audio in Node tests

test('linked operator guard still blocks participant actions', () => {
  let opened = 0;
  const app = { linked: true, openSelect: () => { opened += 1; } };
  runAction(app, 'mode-cpu');
  assert.equal(opened, 0);
  assert.ok(LINKED_ACTIONS.has('leaderboard'));
  assert.ok(!LINKED_ACTIONS.has('mode-cpu'));
});

test('operator command rejects unknown commands and busy board', () => {
  const app = {
    attract: { activity() {} },
    demo: false,
    boothMatch: { p1: 'ANA', p2: 'BOB' },
    booth: {},
  };
  assert.deepEqual(operatorCommand(app, 'nope', {}), { ok: false, msg: 'Unknown command nope' });
  assert.deepEqual(operatorCommand(app, 'board', {}), { ok: false, msg: 'Finish the match first' });
});

test('linkState still reports screen, picks and themes', () => {
  const app = {
    booth: { snapshot: () => ({ queue: [] }) },
    screen: 'fight',
    demo: false,
    scene: { paused: true },
    boothMatch: null,
    picks: ['foxy', 'bolt'],
    arena: { theme: { id: 'neon-booth' } },
  };
  const s = linkState(app);
  assert.equal(s.screen, 'fight');
  assert.deepEqual(s.picks, ['foxy', 'bolt']);
  assert.equal(s.paused, true);
  assert.ok(s.themes.length >= 4);
});

test('attract board size counts ranked players only', () => {
  assert.equal(rankBoardSize({ board: { players: { ANA: {}, BOB: {} } } }), 2);
  assert.equal(rankBoardSize(null), 0);
});

test('input press routing still reaches select and ignores touch in fight', () => {
  const seen = [];
  const app = {
    attract: { activity: () => false },
    linked: false,
    modal: null,
    screen: 'select',
    select: { handlePress: (e) => seen.push(e.action) },
  };
  app.noteActivity = () => noteActivity(app); // same delegate App provides
  handlePress(app, { action: 'punch', source: 'key' });
  assert.deepEqual(seen, ['punch']);
  app.screen = 'fight';
  handlePress(app, { action: 'escape', source: 'touch' });
  assert.deepEqual(seen, ['punch']);
  assert.equal(noteActivity(app), false);
});
