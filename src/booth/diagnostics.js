// Operator-only playtest diagnostics (DOM-free, unit tested).
// Summarizes recorded booth history so a long event session can be reviewed
// after the fact: turnover, outcomes, durations and fighter picks.
// Only recorded facts are reported; nothing is estimated or invented.

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null);

export function summarizeDiagnostics({ history = [], board = {}, booth = {}, rules = {} } = {}, now = Date.now()) {
  const outcomes = { win: 0, draw: 0, cancelled: 0, dq: 0, other: 0 };
  const fighters = {};
  const durations = [];
  for (const h of history) {
    if (Object.hasOwn(outcomes, h?.outcome)) outcomes[h.outcome] += 1;
    else outcomes.other += 1;
    for (const f of [h?.f1, h?.f2]) if (f) fighters[f] = (fighters[f] ?? 0) + 1;
    const d = num(h?.durationSeconds);
    if (d !== null && d > 0 && d <= 600) durations.push(d);
  }
  durations.sort((a, b) => a - b);
  const avg = durations.length ? durations.reduce((s, d) => s + d, 0) / durations.length : null;
  const players = board?.players ? Object.values(board.players) : [];
  return {
    generatedAt: new Date(now).toISOString(),
    matchesRecorded: history.length,
    outcomes,
    durationSeconds: {
      samples: durations.length,
      average: avg === null ? null : Math.round(avg * 10) / 10,
      fastest: durations[0] ?? null,
      slowest: durations.at(-1) ?? null,
    },
    fighterPicks: fighters,
    leaderboardPlayers: players.length,
    queueLength: Array.isArray(booth.queue) ? booth.queue.length : 0,
    champion: booth.champion ?? null,
    championStreak: booth.streak ?? 0,
    rules,
  };
}

export function diagnosticsJson(input, now = Date.now()) {
  return JSON.stringify(summarizeDiagnostics(input, now), null, 2);
}
