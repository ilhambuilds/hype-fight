import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLeaderboard, leaderboardToCsv, recordResult, removeBoardEntry } from '../src/booth/leaderboard.js';

function boardWith() {
  const board = createLeaderboard();
  recordResult(board, { winner: 'ANA', loser: 'BOB', streak: 2, players: ['ANA', 'BOB'] }, { ANA: 'foxy', BOB: 'bolt' });
  recordResult(board, { winner: 'BOB', loser: 'ANA', streak: 1, players: ['ANA', 'BOB'] }, {});
  return board;
}

test('removeBoardEntry removes only that entry and CSV follows', () => {
  const board = boardWith();
  assert.equal(removeBoardEntry(board, 'ANA'), true);
  assert.equal(removeBoardEntry(board, 'ANA'), false);
  assert.equal(removeBoardEntry(board, 'NOPE'), false);
  const csv = leaderboardToCsv(board);
  assert.doesNotMatch(csv, /ANA/);
  assert.match(csv, /BOB/);
});

test('CSV and remove live only in operator surfaces, not the public leaderboard', async () => {
  const game = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const operator = await readFile(new URL('../operator.html', import.meta.url), 'utf8');
  const operatorApp = await readFile(new URL('../src/operator/operator-app.js', import.meta.url), 'utf8');
  const boothUi = await readFile(new URL('../src/booth/booth-ui.js', import.meta.url), 'utf8');
  const leaderboard = game.slice(game.indexOf('id="screen-leaderboard"'), game.indexOf('id="screen-room"'));
  const operatorModal = game.slice(game.indexOf('id="modal-operator"'), game.indexOf('id="modal-pads"'));
  assert.doesNotMatch(game, /remove-board/);
  assert.doesNotMatch(leaderboard, /csv-board|csv-matches|DOWNLOAD .* CSV/);
  assert.match(operatorModal, /data-action="csv-board">DOWNLOAD LEADERBOARD CSV/);
  assert.match(operatorModal, /data-action="csv-matches">DOWNLOAD MATCHES CSV/);
  assert.equal((game.match(/data-action="csv-board"/g) || []).length, 1);
  assert.equal((game.match(/data-action="csv-matches"/g) || []).length, 1);
  assert.match(operator, /id="export-board">SAVE CSV/);
  assert.match(operator, /id="export">EXPORT CSV/);
  assert.doesNotMatch(boothUi, /data-remove=/);
  assert.match(operatorApp, /data-q="remove"/);
  assert.match(operatorApp, /data-remove-board/);
  assert.match(operatorApp, /removeBoardEntry/);
});
