// Training Combo trials: pure sequence rules, DOM-free and unit tested.
// A trial only advances on clean hits (blocked hits never count). The dummy
// never attacks, so a booth visitor can learn punch/kick timing safely.

export const TRAINING_WINDOW_FRAMES = 180; // 3 seconds between clean hits

export const TRAINING_TRIALS = Object.freeze([
  Object.freeze({ id: 'warm-up', name: 'WARM-UP', sequence: Object.freeze(['punch', 'punch']) }),
  Object.freeze({ id: 'hype-starter', name: 'HYPE STARTER', sequence: Object.freeze(['punch', 'kick']) }),
  Object.freeze({ id: 'sky-hype', name: 'SKY HYPE', sequence: Object.freeze(['jump-punch', 'kick']) }),
  Object.freeze({ id: 'booth-string', name: 'BOOTH STRING', sequence: Object.freeze(['punch', 'punch', 'kick']) }),
  Object.freeze({ id: 'champion-string', name: 'CHAMPION STRING', sequence: Object.freeze(['kick', 'punch', 'kick']) }),
]);

const TOKEN_LABELS = Object.freeze({
  punch: 'PUNCH',
  kick: 'KICK',
  'jump-punch': 'JUMP IN + PUNCH',
  'jump-kick': 'JUMP IN + KICK',
});

export function trainingTokenLabel(token) {
  return TOKEN_LABELS[token] ?? String(token ?? '').toUpperCase();
}

/** Token for a clean hit event; airborne attacks are their own lesson. */
export function trainingTokenForHit(move, airborne = false) {
  if (move !== 'punch' && move !== 'kick') return null;
  return airborne ? `jump-${move}` : move;
}

export function createTrainingState() {
  return {
    trialIndex: 0,
    progress: 0,
    completed: 0,
    attempts: 0,
    level: 1,
    lastHitFrame: null,
    message: 'LAND THE COMBO',
    messageUntilFrame: 0,
  };
}

export function currentTrainingTrial(state) {
  return TRAINING_TRIALS[state.trialIndex % TRAINING_TRIALS.length];
}

export function expectedTrainingToken(state) {
  return currentTrainingTrial(state).sequence[state.progress] ?? null;
}

function setMessage(state, message, frame, frames = 105) {
  state.message = message;
  state.messageUntilFrame = frame + frames;
}

function resetProgress(state, frame, message) {
  const hadProgress = state.progress > 0;
  state.progress = 0;
  state.lastHitFrame = null;
  if (hadProgress) state.attempts += 1;
  if (message) setMessage(state, message, frame);
  return hadProgress;
}

/** Manual reset from the pause menu; completed trials and level are kept. */
export function resetTrainingTrial(state, frame = 0) {
  resetProgress(state, frame, 'TRIAL RESET');
  return { type: 'reset', trial: currentTrainingTrial(state) };
}

/**
 * Record one clean hit. Returns progress / complete / reset / ignored so the
 * scene can play feedback without duplicating the sequence rules.
 */
export function recordTrainingHit(state, token, frame = 0) {
  if (!token || !TOKEN_LABELS[token]) return { type: 'ignored', trial: currentTrainingTrial(state) };

  // A late hit cannot finish an old string; it may still start a fresh one.
  if (state.progress > 0 && state.lastHitFrame !== null && frame - state.lastHitFrame > TRAINING_WINDOW_FRAMES) {
    resetProgress(state, frame, 'TOO SLOW - TRY AGAIN');
  }

  const trial = currentTrainingTrial(state);
  const expected = expectedTrainingToken(state);
  if (token !== expected) {
    const hadProgress = state.progress > 0;
    resetProgress(state, frame, hadProgress ? 'WRONG MOVE - TRY AGAIN' : 'START WITH THE GLOWING MOVE');
    // If the wrong move is also the first move, count it as a fresh start.
    if (token === trial.sequence[0]) {
      state.progress = 1;
      state.lastHitFrame = frame;
      setMessage(state, 'GOOD - KEEP GOING', frame, 75);
      return { type: 'progress', trial, progress: state.progress, restarted: true };
    }
    return { type: 'reset', trial, progress: 0 };
  }

  state.progress += 1;
  state.lastHitFrame = frame;
  if (state.progress < trial.sequence.length) {
    setMessage(state, state.progress === trial.sequence.length - 1 ? 'ONE MORE!' : 'GOOD - KEEP GOING', frame, 75);
    return { type: 'progress', trial, progress: state.progress };
  }

  state.completed += 1;
  state.attempts += 1;
  state.progress = 0;
  state.lastHitFrame = null;
  state.trialIndex += 1;
  if (state.trialIndex >= TRAINING_TRIALS.length) {
    state.trialIndex = 0;
    state.level += 1;
    setMessage(state, `LEVEL ${state.level} - RUN IT BACK`, frame, 150);
  } else {
    setMessage(state, 'TRIAL CLEAR!', frame, 120);
  }
  return {
    type: 'complete',
    trial,
    nextTrial: currentTrainingTrial(state),
    completed: state.completed,
    level: state.level,
  };
}

/** Timeout check called once per frame by the fight scene. */
export function tickTraining(state, frame = 0) {
  if (state.progress <= 0 || state.lastHitFrame === null) return { type: 'idle' };
  if (frame - state.lastHitFrame <= TRAINING_WINDOW_FRAMES) return { type: 'idle' };
  resetProgress(state, frame, 'TOO SLOW - TRY AGAIN');
  return { type: 'reset', trial: currentTrainingTrial(state), progress: 0 };
}
