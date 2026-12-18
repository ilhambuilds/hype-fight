// Offline booth leaderboard (DOM-free, unit tested). Ranked by wins, then best streak.

export function createLeaderboard() {
  return { players: {} };
}

function entry(board, name) {
  if (!board.players[name]) {
    board.players[name] = { name, wins: 0, losses: 0, bestStreak: 0, fighter: null };
  }
  const p = board.players[name];
  // older saves have no fight stats yet
  p.matches ??= p.wins + p.losses;
  p.attacks ??= 0;
  p.hits ??= 0;
  p.blocks ??= 0;
  p.damage ??= 0;
  p.kos ??= 0;
  return p;
}

/**
 * @param result from booth-session reportResult()
 * @param fighters { [name]: fighterId } used to remember each player's last fighter
 */
export function recordResult(board, result, fighters = {}, stats = null) {
  addStats(board, result, stats);
  if (!result || result.draw) {
    for (const name of result?.players ?? []) if (fighters[name] && board.players[name]) board.players[name].fighter = fighters[name];
    return board;
  }
  if (result.winner) {
    const w = entry(board, result.winner);
    w.wins += 1;
    w.bestStreak = Math.max(w.bestStreak, result.streak);
    if (fighters[result.winner]) w.fighter = fighters[result.winner];
  }
  if (result.loser) {
    const l = entry(board, result.loser);
    l.losses += 1;
    if (fighters[result.loser]) l.fighter = fighters[result.loser];
  }
  return board;
}

/** stats: match.stats ([side0, side1]); players come from result.players. */
function addStats(board, result, stats) {
  if (!result?.players) return;
  result.players.forEach((name, side) => {
    if (!name || name === 'CPU') return;
    const p = entry(board, name);
    p.matches += 1;
    const s = stats?.[side];
    if (!s) return;
    p.attacks += s.attacks;
    p.hits += s.hits;
    p.blocks += s.blocks;
    p.damage += Math.round(s.damage);
    p.kos += s.kos;
  });
}

/** Career accuracy in whole percent (clean hits / attacks). */
export function playerAccuracy(p) {
  return p.attacks ? Math.round((p.hits / p.attacks) * 100) : 0;
}

const csvCell = (v) => {
  const s = String(v ?? '');
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function leaderboardToCsv(board) {
  const rows = rankPlayers(board, Infinity).map((p, i) => [
    i + 1, p.name, p.fighter, p.matches ?? p.wins + p.losses, p.wins, p.losses, p.bestStreak,
    playerAccuracy(p), p.hits ?? 0, p.attacks ?? 0, p.blocks ?? 0, p.damage ?? 0, p.kos ?? 0,
  ]);
  const head = ['rank', 'name', 'fighter', 'matches', 'wins', 'losses', 'best streak', 'accuracy %', 'hits', 'attacks', 'blocks', 'damage dealt', 'KO rounds'];
  return [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\n');
}

export function rankPlayers(board, limit = 10) {
  return Object.values(board.players)
    .sort((a, b) => b.wins - a.wins || b.bestStreak - a.bestStreak || a.losses - b.losses || a.name.localeCompare(b.name))
    .slice(0, limit);
}

/** Best score for one player: leaderboard rank, total wins, best streak. Null if unranked. */
export function boardBest(board, name) {
  if (!board?.players?.[name]) return null;
  const ranked = rankPlayers(board, Infinity);
  const i = ranked.findIndex((p) => p.name === name);
  if (i < 0) return null;
  const p = ranked[i];
  return { rank: i + 1, wins: p.wins, bestStreak: p.bestStreak };
}

/** Remove one player's entry (operator panel only). Returns true if removed. */
export function removeBoardEntry(board, name) {
  if (!board?.players?.[name]) return false;
  delete board.players[name];
  return true;
}
