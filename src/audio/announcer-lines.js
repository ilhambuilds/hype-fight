// Which FOXY announcer lines to play for each game moment (pure, testable).
// Line names match the recording script: assets/voice/manifest.json maps them to files.

export const ANNOUNCER_LINES = Object.freeze([
  'title', 'select', 'ready',
  'name_foxy', 'name_bolt', 'name_mimi', 'name_bruno', 'name_noct', 'versus',
  'round_1', 'round_2', 'round_final', 'fight',
  'ko', 'double_ko', 'time_up', 'perfect', 'draw',
  'wins', 'you_win',
  'new_challenger', 'new_champion', 'win_streak', 'next_player',
]);

export const nameLine = (id) => `name_${id}`;

/**
 * Lines for one match event.
 * @param e match event
 * @param match the match (for fighter names / perfect rounds)
 */
export function linesForMatchEvent(e, match) {
  if (e.type === 'vsIntro') return [nameLine(e.fighters[0]), 'versus', nameLine(e.fighters[1])];
  if (e.type !== 'announce') return [];
  const t = e.text;
  if (t === 'ROUND 1') return ['round_1'];
  if (t === 'ROUND 2') return ['round_2'];
  if (t === 'FINAL ROUND' || /^ROUND \d+$/.test(t)) return ['round_final'];
  if (t === 'FIGHT!') return ['fight'];
  if (t === 'K.O.') return match?.roundResult?.perfect ? ['ko', 'perfect'] : ['ko'];
  if (t === 'DOUBLE K.O.') return ['double_ko'];
  if (t === 'TIME UP') return match?.roundResult?.perfect ? ['time_up', 'perfect'] : ['time_up'];
  if (t === 'DRAW' || t === 'DRAW GAME') return ['draw'];
  if (t.endsWith(' WINS') && match && match.winner !== null && match.winner !== -1) {
    const id = match.fighters[match.winner].def.id;
    return id === 'foxy' ? [nameLine(id), 'wins', 'you_win'] : [nameLine(id), 'wins'];
  }
  return [];
}

/** Lines for a finished booth match (result of BoothUI.finishMatch). */
export function linesForBoothResult(result) {
  if (!result?.winner) return [];
  return result.streak > 1 ? ['win_streak'] : ['new_champion'];
}

/** Lines when a booth match is called up. */
export function linesForBoothStart(match, hadChampion) {
  if (!match) return [];
  return hadChampion && match.mode !== 'cpu' ? ['new_challenger'] : ['next_player'];
}
