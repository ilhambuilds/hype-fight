import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  CPU_NAME,
  cancelMatch,
  createBooth,
  joinQueue,
  normalizeName,
  peekNextMatch,
  reportResult,
  startNextMatch,
} from '../src/booth/booth-session.js';
import { createLeaderboard, rankPlayers, recordResult } from '../src/booth/leaderboard.js';
import { loadBoothData, saveBoothData } from '../src/booth/storage.js';

test('names are cleaned and duplicates rejected', () => {
  assert.equal(normalizeName('  ana  <b>  '), 'ANA B');
  assert.equal(normalizeName('averyveryverylongname').length, 10);
  const b = createBooth();
  assert.equal(joinQueue(b, 'ana').ok, true);
  assert.equal(joinQueue(b, 'ANA').ok, false);
  assert.equal(joinQueue(b, '   ').ok, false);
  assert.equal(joinQueue(b, 'cpu').ok, false);
});

test('one visitor plays the CPU; two visitors play each other', () => {
  const b = createBooth();
  assert.equal(peekNextMatch(b), null);
  joinQueue(b, 'ANA');
  assert.deepEqual(peekNextMatch(b), { p1: 'ANA', p2: CPU_NAME, mode: 'cpu' });
  joinQueue(b, 'BUDI');
  assert.deepEqual(peekNextMatch(b), { p1: 'ANA', p2: 'BUDI', mode: 'versus' });
});

test('king of the hill: winner stays, streak grows, loser leaves', () => {
  const b = createBooth();
  ['ANA', 'BUDI', 'CICI'].forEach((n) => joinQueue(b, n));
  startNextMatch(b); // ANA vs BUDI
  assert.deepEqual(b.queue, ['CICI']);
  let r = reportResult(b, 0);
  assert.equal(r.winner, 'ANA');
  assert.equal(b.champion, 'ANA');
  assert.equal(b.streak, 1);

  const m = startNextMatch(b); // ANA (champion) vs CICI
  assert.deepEqual([m.p1, m.p2], ['ANA', 'CICI']);
  r = reportResult(b, 0);
  assert.equal(b.streak, 2);
  assert.equal(r.streak, 2);

  joinQueue(b, 'BUDI');
  startNextMatch(b);
  reportResult(b, 1); // BUDI dethrones ANA
  assert.equal(b.champion, 'BUDI');
  assert.equal(b.streak, 1);
});

test('losing to the CPU removes the champion and is not credited to the CPU', () => {
  const b = createBooth();
  joinQueue(b, 'ANA');
  startNextMatch(b);
  const r = reportResult(b, 1);
  assert.equal(r.winner, null);
  assert.equal(r.loser, 'ANA');
  assert.equal(b.champion, null);
});

test('draws keep the champion', () => {
  const b = createBooth();
  b.champion = 'ANA';
  b.streak = 3;
  joinQueue(b, 'BUDI');
  startNextMatch(b);
  const r = reportResult(b, -1);
  assert.equal(r.draw, true);
  assert.equal(b.champion, 'ANA');
  assert.equal(b.streak, 3);
});

test('cancelling a match puts challengers back at the front', () => {
  const b = createBooth();
  ['ANA', 'BUDI', 'CICI'].forEach((n) => joinQueue(b, n));
  startNextMatch(b);
  cancelMatch(b);
  assert.deepEqual(b.queue, ['ANA', 'BUDI', 'CICI']);
  assert.equal(b.current, null);
});

test('leaderboard ranks by wins, then best streak', () => {
  const board = createLeaderboard();
  recordResult(board, { winner: 'ANA', loser: 'BUDI', streak: 1 }, { ANA: 'foxy', BUDI: 'bolt' });
  recordResult(board, { winner: 'ANA', loser: 'CICI', streak: 2 }, { ANA: 'foxy' });
  recordResult(board, { winner: 'CICI', loser: 'BUDI', streak: 1 });
  recordResult(board, { winner: null, loser: 'DEDE', streak: 0 }); // lost to CPU
  const ranked = rankPlayers(board);
  assert.deepEqual(ranked.map((p) => p.name), ['ANA', 'CICI', 'DEDE', 'BUDI']);
  assert.equal(ranked[0].wins, 2);
  assert.equal(ranked[0].bestStreak, 2);
  assert.equal(ranked[0].fighter, 'foxy');
  assert.equal(board.players[CPU_NAME], undefined);
});

test('booth data survives a save/load round trip and bad data', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  saveBoothData({ hello: 1 }, storage);
  assert.deepEqual(loadBoothData(storage), { hello: 1 });
  mem.set('hypefight.booth.v1', '{broken');
  assert.equal(loadBoothData(storage), null);
});

test('blocked storage never stops the game from starting', () => {
  const blocked = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } };
  assert.equal(loadBoothData(blocked), null);
  assert.equal(saveBoothData({}, blocked), false);
});

import { claimBoothResult, expectedBoothPair, nextBoothCall } from '../src/booth/booth-qr.js';

test('booth QR pair waits for two humans and never uses CPU as main flow', () => {
  const b = createBooth();
  assert.equal(expectedBoothPair(b), null);
  joinQueue(b, 'ANA');
  assert.equal(expectedBoothPair(b), null);
  joinQueue(b, 'BUDI');
  assert.deepEqual(expectedBoothPair(b), ['ANA', 'BUDI']);
  startNextMatch(b);
  reportResult(b, 0);
  assert.equal(expectedBoothPair(b), null, 'champion waits for challenger');
  joinQueue(b, 'CICI');
  assert.deepEqual(expectedBoothPair(b), ['ANA', 'CICI']);
  assert.deepEqual(nextBoothCall(b, null).pair, ['ANA', 'CICI']);
});

test('booth QR result key can be claimed only once', () => {
  const seen = new Set();
  assert.equal(claimBoothResult(seen, 'ABCD:1:ANA BUDI'), true);
  assert.equal(claimBoothResult(seen, 'ABCD:1:ANA BUDI'), false);
  assert.equal(claimBoothResult(seen, 'EFGH:1:ANA CICI'), true);
});
