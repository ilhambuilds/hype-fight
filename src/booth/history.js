// Match log for the operator (DOM-free, unit tested): every booth match is written
// down, including cancelled matches and disqualifications, so results can be checked.

export const MAX_HISTORY = 300;

/**
 * @param entry {{p1,p2,f1?,f2?,outcome:'win'|'draw'|'cancelled'|'dq',winner?,score?,note?}}
 */
export function addHistory(history, entry, now = Date.now()) {
  const id = (history[0]?.id ?? 0) + 1;
  history.unshift({ id, at: now, winner: null, score: '', note: '', f1: null, f2: null, ...entry });
  if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
  return history[0];
}

const cell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Spreadsheet-friendly export, oldest match first. */
export function historyToCsv(history) {
  const head = [
    '#', 'time', 'p1', 'p1 fighter', 'p2', 'p2 fighter', 'result', 'winner', 'score',
    'p1 accuracy %', 'p1 hits', 'p1 attacks', 'p1 blocks', 'p1 damage',
    'p2 accuracy %', 'p2 hits', 'p2 attacks', 'p2 blocks', 'p2 damage', 'duration seconds', 'note',
  ];
  const st = (x) => (x ? [x.accuracy, x.hits, x.attacks, x.blocks, Math.round(x.damage)] : ['', '', '', '', '']);
  const rows = [...history].reverse().map((h) => [
    h.id,
    new Date(h.at).toISOString(),
    h.p1,
    h.f1,
    h.p2,
    h.f2,
    h.outcome,
    h.winner,
    h.score,
    ...st(h.s1),
    ...st(h.s2),
    h.durationSeconds ?? '',
    h.note,
  ]);
  return [head, ...rows].map((r) => r.map(cell).join(',')).join('\n');
}
