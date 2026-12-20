import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { summarizeDiagnostics, diagnosticsJson } from '../src/booth/diagnostics.js';
import { addHistory, MAX_HISTORY } from '../src/booth/history.js';
import { createBooth, joinQueue, startNextMatch, reportResult, MAX_QUEUE } from '../src/booth/booth-session.js';
import { createLeaderboard, recordResult } from '../src/booth/leaderboard.js';

test('diagnostics summarizes only recorded facts', () => {
  const history = [
    { outcome: 'win', f1: 'foxy', f2: 'bolt', durationSeconds: 60 },
    { outcome: 'cancelled', f1: 'foxy', f2: 'mimi', durationSeconds: 30 },
    { outcome: 'win', f1: 'bolt', f2: 'noct', durationSeconds: 9999 },
    { outcome: 'weird' },
  ];
  const d = summarizeDiagnostics(
    { history, board: { players: { ANA: {}, BOB: {} } }, booth: { queue: ['CICI'], champion: 'ANA', streak: 3 }, rules: { maxStreak: 5 } },
    0,
  );
  assert.equal(d.generatedAt, '1970-01-01T00:00:00.000Z');
  assert.equal(d.matchesRecorded, 4);
  assert.deepEqual(d.outcomes, { win: 2, draw: 0, cancelled: 1, dq: 0, other: 1 });
  assert.deepEqual(d.durationSeconds, { samples: 2, average: 45, fastest: 30, slowest: 60 });
  assert.deepEqual(d.fighterPicks, { foxy: 2, bolt: 2, mimi: 1, noct: 1 });
  assert.equal(d.leaderboardPlayers, 2);
  assert.equal(d.queueLength, 1);
  assert.equal(d.champion, 'ANA');
  assert.equal(JSON.parse(diagnosticsJson({ history }, 0)).matchesRecorded, 4);
});

test('diagnostics download is operator-only', async () => {
  const game = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const modal = game.slice(game.indexOf('id="modal-operator"'), game.indexOf('id="modal-pads"'));
  assert.match(modal, /data-action="diagnostics-json">DOWNLOAD DIAGNOSTICS JSON/);
  assert.equal((game.match(/data-action="diagnostics-json"/g) || []).length, 1);
});

test('long session soak: 1000 booth matches keep queue, board and history bounded', () => {
  const booth = createBooth();
  const board = createLeaderboard();
  const history = [];
  const names = Array.from({ length: 12 }, (_, i) => `P${i}`);
  let now = 0;
  for (let match = 0; match < 1000; match++) {
    for (const n of names) joinQueue(booth, n, { now: now++ });
    const started = startNextMatch(booth);
    assert.ok(started, `match ${match} starts`);
    const result = reportResult(booth, match % 2, { now: now++ });
    recordResult(board, result, {}, null);
    addHistory(history, { p1: started.p1, p2: started.p2, outcome: 'win', winner: result.winner, durationSeconds: 45 }, now++);
    assert.ok(booth.queue.length <= MAX_QUEUE);
    assert.ok(history.length <= MAX_HISTORY);
  }
  assert.equal(history.length, MAX_HISTORY);
  assert.equal(Object.keys(board.players).length, 12);
  const totalWins = Object.values(board.players).reduce((s, p) => s + p.wins, 0);
  assert.equal(totalWins, 1000);
});
