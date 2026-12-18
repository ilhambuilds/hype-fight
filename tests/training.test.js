import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createRng } from '../src/core/rng.js';
import { createSelectState, isReady, lockIn, moveCursor, unlock } from '../src/game/select-state.js';
import {
  TRAINING_TRIALS,
  TRAINING_WINDOW_FRAMES,
  createTrainingState,
  currentTrainingTrial,
  recordTrainingHit,
  resetTrainingTrial,
  tickTraining,
  trainingTokenForHit,
} from '../src/game/training.js';

test('training trials teach grounded and jump attacks in order', () => {
  assert.deepEqual(TRAINING_TRIALS.map((t) => t.sequence), [
    ['punch', 'punch'],
    ['punch', 'kick'],
    ['jump-punch', 'kick'],
    ['punch', 'punch', 'kick'],
    ['kick', 'punch', 'kick'],
  ]);
  assert.equal(trainingTokenForHit('punch', false), 'punch');
  assert.equal(trainingTokenForHit('punch', true), 'jump-punch');
  assert.equal(trainingTokenForHit('block', false), null);
});

test('clean sequence advances and completes a trial', () => {
  const s = createTrainingState();
  assert.equal(recordTrainingHit(s, 'punch', 10).type, 'progress');
  assert.equal(s.progress, 1);
  const done = recordTrainingHit(s, 'punch', 40);
  assert.equal(done.type, 'complete');
  assert.equal(s.completed, 1);
  assert.equal(currentTrainingTrial(s).id, 'hype-starter');
  assert.equal(s.progress, 0);
});

test('wrong move resets, but can restart when it is the first move', () => {
  const s = createTrainingState();
  recordTrainingHit(s, 'punch', 0);
  const reset = recordTrainingHit(s, 'kick', 20);
  assert.equal(reset.type, 'reset');
  assert.equal(s.progress, 0);

  s.trialIndex = 1; // punch -> kick
  recordTrainingHit(s, 'punch', 100);
  const restarted = recordTrainingHit(s, 'punch', 130);
  assert.equal(restarted.type, 'progress');
  assert.equal(restarted.restarted, true);
  assert.equal(s.progress, 1);
});

test('timeout resets a stale string and late hit can start again', () => {
  const s = createTrainingState();
  recordTrainingHit(s, 'punch', 100);
  assert.equal(tickTraining(s, 100 + TRAINING_WINDOW_FRAMES).type, 'idle');
  assert.equal(tickTraining(s, 101 + TRAINING_WINDOW_FRAMES).type, 'reset');
  assert.equal(s.progress, 0);

  recordTrainingHit(s, 'punch', 500);
  const late = recordTrainingHit(s, 'punch', 500 + TRAINING_WINDOW_FRAMES + 1);
  assert.equal(late.type, 'progress');
  assert.equal(s.progress, 1);
  assert.equal(s.completed, 0);
});

test('finishing every trial loops to level 2 for booth replay', () => {
  const s = createTrainingState();
  let frame = 0;
  for (const trial of TRAINING_TRIALS) {
    for (const token of trial.sequence) {
      frame += 30;
      recordTrainingHit(s, token, frame);
    }
  }
  assert.equal(s.completed, TRAINING_TRIALS.length);
  assert.equal(s.level, 2);
  assert.equal(currentTrainingTrial(s).id, 'warm-up');
});

test('manual reset keeps completed trials and level', () => {
  const s = createTrainingState();
  s.completed = 3;
  s.level = 2;
  recordTrainingHit(s, 'punch', 10);
  resetTrainingTrial(s, 20);
  assert.equal(s.progress, 0);
  assert.equal(s.completed, 3);
  assert.equal(s.level, 2);
});

test('training select locks P1 and chooses a different dummy', () => {
  for (let seed = 1; seed < 30; seed++) {
    const s = createSelectState('training');
    assert.equal(moveCursor(s, 1, 1, 0), false, 'dummy cursor is not player-controlled');
    lockIn(s, 0, createRng(seed));
    assert.ok(isReady(s));
    assert.equal(s.picks[0], 'foxy');
    assert.notEqual(s.picks[1], 'foxy');
    unlock(s, 0);
    assert.equal(isReady(s), false);
    assert.deepEqual(s.picks, [null, null]);
  }
});
