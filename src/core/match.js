// Match flow: rounds, timer, KO, best-of-three. DOM-free and deterministic.
//
// Phases: intro -> fighting -> roundOver -> (intro | matchOver) -> done
// Each stepMatch() pushes renderer/audio events into match.events; the caller
// drains them after every step. Future features (queue, leaderboard, QR card)
// can listen for 'roundEnd' and 'matchEnd' events without touching this file.

import { FPS, PHASE_FRAMES, ROUND_SECONDS, ROUNDS_TO_WIN, RULES, normalizeBoothTiming } from './config.js';
import { MOVES, attackHitbox, boxesOverlap, hurtbox, resolveHit } from './combat.js';
import {
  EMPTY_INPUT,
  applyHit,
  createFighter,
  gainMeter,
  resetFighterForRound,
  separateFighters,
  setWinner,
  updateFighter,
} from './fighter.js';
import { getFighterDef } from './roster.js';

export const COMBO_WINDOW_FRAMES = 100; // clean hits inside this window chain

export function comboRank(count) {
  if (count >= 8) return 'LEGEND';
  if (count >= 5) return 'BLAZING';
  if (count >= 3) return 'HOT';
  if (count >= 2) return 'HYPE';
  return '';
}

function newCombo() { return { count: 0, damage: 0, timer: 0 }; }

export function createMatch({
  p1,
  p2,
  ruleset = null,
  roundsToWin = ruleset?.roundsToWin ?? ROUNDS_TO_WIN,
  roundSeconds = ruleset?.roundSeconds ?? ROUND_SECONDS,
  maxMatchSeconds = ruleset?.maxMatchSeconds ?? 0,
  suddenDeathSeconds = ruleset?.suddenDeathSeconds ?? 0,
} = {}) {
  const match = {
    config: { p1, p2, roundsToWin, roundSeconds, maxMatchSeconds, suddenDeathSeconds },
    fighters: [createFighter(getFighterDef(p1), 0), createFighter(getFighterDef(p2), 1)],
    round: 1,
    wins: [0, 0],
    phase: 'intro',
    phaseFrame: 0,
    timerFrames: roundSeconds * FPS,
    hitstop: 0,
    roundResult: null, // { winner: 0|1|-1, reason: 'ko'|'time'|'double' , perfect }
    winner: null, // 0 | 1 | -1 (draw) once the match is decided
    roundHistory: [],
    stats: [newStats(), newStats()], // per side, for the debrief and the leaderboard
    projectiles: [], // live skill projectiles, deterministic like the fighters
    combos: [newCombo(), newCombo()], // spectator combo counter per side
    events: [],
    frame: 0,
    elapsedFrames: 0,
    suddenDeath: false,
    suddenDeathFrames: 0,
    suddenHitWinner: null,
  };
  emit(match, { type: 'vsIntro', fighters: [p1, p2] });
  return match;
}

/** Seconds shown on the HUD clock. */
export function timerSeconds(match) {
  return Math.max(0, Math.ceil(match.timerFrames / FPS));
}

/** 0 or 1 for the round winner, -1 for a draw. */
export function decideRoundWinner(f0, f1) {
  const ko0 = f0.hp <= 0;
  const ko1 = f1.hp <= 0;
  if (ko0 && ko1) return -1;
  if (ko1) return 0;
  if (ko0) return 1;
  if (f0.hp === f1.hp) return -1;
  return f0.hp > f1.hp ? 0 : 1;
}

/** null while undecided, 0/1 for a winner, -1 when both reached the target (draw game). */
export function decideMatchWinner(wins, roundsToWin) {
  const done0 = wins[0] >= roundsToWin;
  const done1 = wins[1] >= roundsToWin;
  if (done0 && done1) return -1;
  if (done0) return 0;
  if (done1) return 1;
  return null;
}

function emit(match, event) {
  match.events.push(event);
}

function setPhase(match, phase) {
  match.phase = phase;
  match.phaseFrame = 0;
}

function isFinalRound(match) {
  const need = match.config.roundsToWin - 1;
  return match.wins[0] === need && match.wins[1] === need;
}

/** Frames of the "A VS B" jumbotron intro (first round only). */
export function introVsFrames(match) {
  return match.round === 1 ? PHASE_FRAMES.introVs : 0;
}

function announceRound(match) {
  const text = isFinalRound(match) ? 'FINAL ROUND' : `ROUND ${match.round}`;
  emit(match, { type: 'announce', text, style: 'round', frames: PHASE_FRAMES.intro - 20 });
  emit(match, { type: 'sfx', name: 'round' });
  emit(match, { type: 'roundStart', round: match.round });
}

function updateBoth(match, inputs) {
  const [a, b] = match.fighters;
  const before = [a, b].map((f) => ({ state: f.state, moveFrame: f.moveFrame }));
  updateFighter(a, inputs[0] || EMPTY_INPUT, b);
  updateFighter(b, inputs[1] || EMPTY_INPUT, a);
  separateFighters(a, b);
  [a, b].forEach((f, i) => {
    const was = before[i];
    if (f.state === 'attack' && (was.state !== 'attack' || f.moveFrame < was.moveFrame)) {
      match.stats[i].attacks += 1;
      if (f.move === 'kick') match.stats[i].kicks += 1;
      else if (f.move === 'skill') match.stats[i].skills += 1;
      else match.stats[i].punches += 1;
    }
  });
}

export function newStats() {
  return { attacks: 0, punches: 0, kicks: 0, skills: 0, skillHits: 0, hits: 0, blocked: 0, blocks: 0, damage: 0, taken: 0, heavyHits: 0, kos: 0, perfects: 0, bestCombo: 0 };
}

/** Clean hits / attacks thrown, 0..100 (whole percent). */
export function accuracy(stats) {
  return stats.attacks ? Math.round((stats.hits / stats.attacks) * 100) : 0;
}

/** Meter earned from one landed/blocked hit. Skill hits feed back less, no loops. */
function meterForHit(moveId, blocked) {
  if (moveId === 'skill') return blocked ? [4, 12] : [4, 14];
  if (blocked) return [6, 10];
  return moveId === 'kick' ? [16, 9] : [12, 8];
}

function applyResolvedHit(match, attacker, defender, hit, sparkX, sparkY) {
  applyHit(defender, hit);
  if (hit.blocked) attacker.vx = -hit.direction * 1.5;
  match.hitstop = Math.max(match.hitstop, hit.hitstop);
  const [gainA, gainD] = meterForHit(hit.move, hit.blocked);
  gainMeter(attacker, gainA);
  gainMeter(defender, gainD);
  const as = match.stats[attacker.side];
  const ds = match.stats[defender.side];
  if (hit.blocked) {
    as.blocked += 1;
    ds.blocks += 1;
  } else {
    as.hits += 1;
    if (hit.move === 'skill') as.skillHits += 1;
    if (hit.heavy) as.heavyHits += 1;
  }
  const combo = match.combos[attacker.side];
  if (hit.blocked) {
    combo.count = 0; combo.damage = 0; combo.timer = 0; // a block breaks the string
  } else {
    if (combo.timer <= 0) { combo.count = 0; combo.damage = 0; }
    combo.count += 1;
    combo.damage += hit.damage;
    combo.timer = COMBO_WINDOW_FRAMES;
    as.bestCombo = Math.max(as.bestCombo, combo.count);
    const theirs = match.combos[defender.side];
    theirs.count = 0; theirs.damage = 0; theirs.timer = 0;
  }
  as.damage += hit.damage;
  ds.taken += hit.damage;
  if (match.suddenDeath && !hit.blocked && match.suddenHitWinner === null) match.suddenHitWinner = attacker.side;
  emit(match, {
    type: 'hit',
    side: defender.side,
    attackerSide: attacker.side,
    x: sparkX,
    y: sparkY,
    blocked: hit.blocked,
    heavy: hit.heavy,
    damage: hit.damage,
    move: hit.move,
    skill: hit.move === 'skill' ? attacker.def.skill : null,
    direction: hit.direction,
    combo: hit.blocked ? 0 : combo.count,
    comboDamage: hit.blocked ? 0 : combo.damage,
  });
  emit(match, { type: 'sfx', name: hit.blocked ? 'block' : hit.move === 'skill' ? 'skillHit' : hit.heavy ? 'heavy' : 'hit' });
  if (hit.heavy) emit(match, { type: 'shake', power: hit.ko ? 12 : 7 });
}

/** Find all melee hits this frame first, then apply them, so simultaneous hits trade. */
function resolveHits(match) {
  const [a, b] = match.fighters;
  const pending = [];
  for (const [attacker, defender] of [
    [a, b],
    [b, a],
  ]) {
    if (attacker.moveHit || defender.state === 'ko') continue;
    const box = attackHitbox(attacker);
    if (box && boxesOverlap(box, hurtbox(defender))) {
      pending.push({ attacker, defender, box, hit: resolveHit(attacker, defender) });
    }
  }
  for (const { attacker, defender, box, hit } of pending) {
    attacker.moveHit = true;
    const sparkX = hit.direction > 0 ? Math.min(box.x1, defender.x) : Math.max(box.x0, defender.x);
    applyResolvedHit(match, attacker, defender, hit, sparkX, (box.y0 + box.y1) / 2);
  }
}

/** Spawn a fighter's skill projectile once its cast startup finishes. */
function spawnSkills(match) {
  for (const f of match.fighters) {
    if (f.state !== 'attack' || f.move !== 'skill' || f.moveHit) continue;
    if (f.moveFrame < MOVES.skill.startup) continue;
    f.moveHit = true; // one projectile per cast
    const skill = f.def.skill;
    const proj = {
      side: f.side,
      fighterId: f.def.id,
      skill,
      x: f.x + f.facing * 44,
      y: skill.height,
      vx: f.facing * skill.speed,
      direction: f.facing,
      radius: skill.radius,
      life: 110,
      frame: 0,
    };
    match.projectiles.push(proj);
    emit(match, { type: 'skillCast', side: f.side, fighterId: f.def.id, skill, x: proj.x, y: proj.y, direction: f.facing });
    emit(match, { type: 'sfx', name: 'skill' });
  }
}

function projectileHits(proj, defender) {
  const box = hurtbox(defender);
  const cx = Math.max(box.x0, Math.min(box.x1, proj.x));
  const cy = Math.max(box.y0, Math.min(box.y1, proj.y));
  return (proj.x - cx) ** 2 + (proj.y - cy) ** 2 <= proj.radius ** 2;
}

/** Move skill projectiles, cancel opposing ones that clash, resolve hits. */
function updateProjectiles(match) {
  spawnSkills(match);
  const live = [];
  for (const proj of match.projectiles) {
    proj.frame += 1;
    proj.life -= 1;
    proj.x += proj.vx;
    if (proj.life > 0 && proj.x > -60 && proj.x < 1020) live.push(proj);
  }
  // opposing skills clash and cancel, so spamming into a skill is not free
  const clashed = new Set();
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i];
      const b = live[j];
      if (a.side === b.side) continue;
      if (Math.abs(a.x - b.x) <= a.radius + b.radius && Math.abs(a.y - b.y) <= a.radius + b.radius) {
        clashed.add(a);
        clashed.add(b);
        emit(match, { type: 'skillClash', x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        emit(match, { type: 'sfx', name: 'block' });
      }
    }
  }
  match.projectiles = [];
  for (const proj of live) {
    if (clashed.has(proj)) continue;
    const attacker = match.fighters[proj.side];
    const defender = match.fighters[1 - proj.side];
    if (defender.state !== 'ko' && projectileHits(proj, defender)) {
      const move = { ...MOVES.skill, damage: proj.skill.damage };
      // resolveHit reads attacker.move for the move id; point it at the skill
      const savedMove = attacker.move;
      attacker.move = 'skill';
      const hit = resolveHit(attacker, defender, move);
      hit.direction = proj.direction;
      attacker.move = savedMove;
      applyResolvedHit(match, attacker, defender, hit, proj.x, proj.y);
      continue;
    }
    match.projectiles.push(proj);
  }
}

export function boothMatchRules(raw = {}) {
  return normalizeBoothTiming(raw);
}

export function suddenDeathWinner(match) {
  const score = match.fighters.map((f, i) => match.wins[i] * 100 + Math.max(0, f.hp) / Math.max(1, f.maxHp) * 100);
  if (score[0] !== score[1]) return score[0] > score[1] ? 0 : 1;
  if (match.stats[0].damage !== match.stats[1].damage) return match.stats[0].damage > match.stats[1].damage ? 0 : 1;
  if (match.stats[0].taken !== match.stats[1].taken) return match.stats[0].taken < match.stats[1].taken ? 0 : 1;
  return 0; // deterministic final tie-break: booth mode never draws
}

function finishSuddenDeath(match, winner, reason = 'sudden') {
  match.projectiles = [];
  match.combos = [newCombo(), newCombo()];
  match.wins[winner] = Math.max(match.wins[winner], match.config.roundsToWin);
  match.winner = winner;
  match.roundResult = { winner, reason, perfect: false };
  match.roundHistory.push({ round: match.round, winner, reason });
  emit(match, { type: 'announce', text: `${match.fighters[winner].def.name} WINS`, style: 'win', frames: PHASE_FRAMES.matchOver });
  emit(match, { type: 'sfx', name: 'win' });
  emit(match, { type: 'matchEnd', winner, wins: [...match.wins], reason });
  setPhase(match, 'matchOver');
}

function enterSuddenDeath(match) {
  if (match.suddenDeath || match.winner !== null) return false;
  if (match.phase === 'roundOver' && decideMatchWinner(match.wins, match.config.roundsToWin) !== null) return false;
  match.suddenDeath = true;
  match.suddenDeathFrames = Math.max(1, Math.round((match.config.suddenDeathSeconds || RULES.booth.suddenDeathSeconds) * FPS));
  match.timerFrames = match.suddenDeathFrames;
  match.projectiles = [];
  match.combos = [newCombo(), newCombo()];
  match.hitstop = 0;
  for (const f of match.fighters) {
    if (f.hp <= 0) f.hp = 1;
    if (f.state === 'ko' || f.state === 'win') { f.state = 'idle'; f.stateFrame = 0; f.stun = 0; f.vx = 0; f.vy = 0; f.y = 0; }
  }
  setPhase(match, 'fighting');
  emit(match, { type: 'announce', text: 'SUDDEN DEATH', style: 'ko', frames: 90 });
  emit(match, { type: 'sfx', name: 'fight' });
  emit(match, { type: 'suddenDeath', seconds: match.config.suddenDeathSeconds || RULES.booth.suddenDeathSeconds });
  return true;
}

function endRound(match, reason) {
  match.projectiles = [];
  match.combos = [newCombo(), newCombo()];
  const [a, b] = match.fighters;
  const winner = decideRoundWinner(a, b);
  if (winner === -1) {
    match.wins[0] += 1;
    match.wins[1] += 1;
  } else {
    match.wins[winner] += 1;
  }
  const perfect = winner !== -1 && match.fighters[winner].hp === match.fighters[winner].maxHp;
  match.roundResult = { winner, reason, perfect };
  if (winner >= 0 && (reason === 'ko' || reason === 'double')) match.stats[winner].kos += 1;
  if (winner >= 0 && perfect) match.stats[winner].perfects += 1;
  match.roundHistory.push({ round: match.round, winner, reason });

  let text = 'K.O.';
  if (reason === 'time') text = winner === -1 ? 'DRAW' : 'TIME UP';
  else if (winner === -1) text = 'DOUBLE K.O.';
  emit(match, { type: 'announce', text, style: reason === 'time' ? 'time' : 'ko', frames: 90 });
  emit(match, { type: 'sfx', name: reason === 'time' ? 'time' : 'ko' });
  emit(match, { type: 'roundEnd', round: match.round, winner, reason });
  setPhase(match, 'roundOver');
}

function finishRoundOver(match) {
  const decided = decideMatchWinner(match.wins, match.config.roundsToWin);
  if (decided !== null) {
    match.winner = decided;
    const text = decided === -1 ? 'DRAW GAME' : `${match.fighters[decided].def.name} WINS`;
    emit(match, { type: 'announce', text, style: 'win', frames: PHASE_FRAMES.matchOver });
    emit(match, { type: 'sfx', name: 'win' });
    emit(match, { type: 'matchEnd', winner: decided, wins: [...match.wins] });
    setPhase(match, 'matchOver');
    return;
  }
  match.round += 1;
  match.projectiles = [];
  match.timerFrames = match.config.roundSeconds * FPS;
  match.roundResult = null;
  match.hitstop = 0;
  for (const f of match.fighters) resetFighterForRound(f);
  setPhase(match, 'intro');
  announceRound(match);
}

/**
 * Advance the match by one frame.
 * @param inputs [p1Input, p2Input]
 */
export function stepMatch(match, inputs = [EMPTY_INPUT, EMPTY_INPUT]) {
  match.frame += 1;
  if (match.phase !== 'done' && match.phase !== 'matchOver') match.elapsedFrames += 1;
  const capFrames = Math.round((match.config.maxMatchSeconds || 0) * FPS);
  if (capFrames && !match.suddenDeath && match.elapsedFrames >= capFrames && enterSuddenDeath(match)) return;

  switch (match.phase) {
    case 'intro':
      match.phaseFrame += 1;
      updateBoth(match, [EMPTY_INPUT, EMPTY_INPUT]);
      const vsFrames = introVsFrames(match);
      if (vsFrames && match.phaseFrame === vsFrames) announceRound(match);
      if (match.phaseFrame >= vsFrames + PHASE_FRAMES.intro) {
        setPhase(match, 'fighting');
        emit(match, { type: 'announce', text: 'FIGHT!', style: 'fight', frames: 45 });
        emit(match, { type: 'sfx', name: 'fight' });
      }
      return;

    case 'fighting': {
      if (match.hitstop > 0) {
        match.hitstop -= 1;
        return;
      }
      match.phaseFrame += 1;
      updateBoth(match, inputs);
      resolveHits(match);
      updateProjectiles(match);
      for (const c of match.combos) if (c.timer > 0 && --c.timer === 0) { c.count = 0; c.damage = 0; }
      match.timerFrames = Math.max(0, match.timerFrames - 1);
      const [a, b] = match.fighters;
      if (match.suddenDeath) {
        match.suddenDeathFrames = Math.max(0, match.suddenDeathFrames - 1);
        match.timerFrames = match.suddenDeathFrames;
        if (match.suddenHitWinner !== null) finishSuddenDeath(match, match.suddenHitWinner, 'sudden-hit');
        else if (a.hp <= 0 || b.hp <= 0) finishSuddenDeath(match, a.hp <= 0 && b.hp <= 0 ? suddenDeathWinner(match) : a.hp <= 0 ? 1 : 0, 'sudden-ko');
        else if (match.suddenDeathFrames <= 0) finishSuddenDeath(match, suddenDeathWinner(match), 'sudden-time');
      } else if (a.hp <= 0 || b.hp <= 0) endRound(match, 'ko');
      else if (match.timerFrames <= 0) endRound(match, 'time');
      return;
    }

    case 'roundOver': {
      if (match.hitstop > 0) {
        match.hitstop -= 1;
        return;
      }
      match.phaseFrame += 1;
      const slow = match.phaseFrame < PHASE_FRAMES.slowMotion && match.phaseFrame % 2 === 0;
      if (!slow) updateBoth(match, [EMPTY_INPUT, EMPTY_INPUT]);
      if (match.phaseFrame === 80) {
        const w = match.roundResult.winner;
        if (w !== -1 && match.fighters[w].hp > 0) setWinner(match.fighters[w]);
      }
      if (match.phaseFrame >= PHASE_FRAMES.roundOver) finishRoundOver(match);
      return;
    }

    case 'matchOver':
      match.phaseFrame += 1;
      updateBoth(match, [EMPTY_INPUT, EMPTY_INPUT]);
      if (match.phaseFrame >= PHASE_FRAMES.matchOver) {
        setPhase(match, 'done');
      }
      return;

    default:
      // 'done' — nothing to do, the app switches to the winner screen.
      return;
  }
}

/** Drain events produced since the last call. */
export function takeEvents(match) {
  const out = match.events;
  match.events = [];
  return out;
}
