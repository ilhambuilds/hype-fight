// Booth QR-room KOTH transitions (DOM-free, unit tested).
// The booth big screen owns the queue/champion state. Phones only join the
// reserved seats for the next pair, so a rematch can never bypass the line.

/**
 * The two humans who may enter the next booth QR room.
 * A lone champion or lone visitor waits for a challenger instead of starting
 * a split-control CPU match as the booth main flow.
 */
export function expectedBoothPair(booth) {
  if (!booth || booth.current) return null;
  if (booth.champion && booth.queue?.length) return [booth.champion, booth.queue[0]];
  if (!booth.champion && booth.queue?.length >= 2) return [booth.queue[0], booth.queue[1]];
  return null;
}

export function boothPairKey(pair) {
  return pair ? pair.join('\u0000') : '';
}

/** Stable one-result token for a booth room match. */
export function boothResultKey(code, match, pair) {
  return `${code ?? 'room'}:${match ?? 0}:${boothPairKey(pair)}`;
}

/**
 * Guard used by the big screen before recording champion/streak/leaderboard.
 * Returns true only the first time a result key is seen.
 */
export function claimBoothResult(seen, key) {
  if (!key || seen.has(key)) return false;
  seen.add(key);
  return true;
}

/** Who is called after a result, based on the updated booth state. */
export function nextBoothCall(booth, result) {
  const pair = expectedBoothPair(booth);
  return {
    pair,
    champion: booth?.champion ?? null,
    challenger: pair ? (pair[0] === booth.champion ? pair[1] : pair[1]) : null,
    retired: result?.retired ?? null,
    waitingForChallenger: Boolean(booth?.champion && !pair),
  };
}
