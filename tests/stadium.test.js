import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confettiCount } from '../src/render/arena/common.js';
import {
  CROWD_SECTIONS,
  crowdBeat,
  crowdCheering,
  crowdDensityFor,
  crowdHop,
  crowdSection,
  makeCrowd,
} from '../src/render/arena/crowd.js';
import { THEME_LIST } from '../src/render/arena/themes.js';
import { BANNERS, LW } from '../src/render/arena/common.js';
import { ARCADE_CABINETS } from '../src/render/arena/theme-neon-arcade.js';
import { LOGOS, flagWaveOffset } from '../src/render/arena.js';

test('every theme has a stadium crowd with tiers, props and confetti colors', () => {
  for (const t of THEME_LIST) {
    assert.ok(t.crowd.rows.length >= 3, `${t.id} has at least three crowd tiers`);
    assert.ok(Array.isArray(t.confetti) && t.confetti.length >= 3, `${t.id} confetti colors`);
    const people = makeCrowd(t.crowd);
    assert.ok(people.length > 80, `${t.id} stands are packed (${people.length} people)`);
    const props = new Set(people.map((p) => p.prop));
    assert.ok(props.has('stick'), `${t.id} has lightsticks`);
    assert.ok(props.has('flag'), `${t.id} has fan flags`);
    assert.ok(props.has('phone'), `${t.id} has phones`);
    for (const p of people) {
      assert.ok(p.section >= 0 && p.section < CROWD_SECTIONS, `${t.id} section in range`);
      assert.ok(p.densityRank >= 0 && p.densityRank < 1, `${t.id} density rank in range`);
    }
  }
});

test('neon booth crowd is bright detailed people, not dark silhouettes', () => {
  const booth = THEME_LIST.find((t) => t.id === 'neonBooth');
  assert.ok(booth, 'neon booth theme exists');
  assert.notEqual(booth.crowd.style, 'silhouette', 'neon booth crowd is not silhouette style');
  const people = makeCrowd(booth.crowd);
  const shirts = new Set(people.map((p) => p.shirt));
  const skins = new Set(people.map((p) => p.skin));
  assert.ok(shirts.size >= 6, `colourful shirts (${shirts.size} colours)`);
  assert.ok(skins.size >= 4, `varied skin tones (${skins.size} tones)`);
  assert.ok(people.every((p) => p.skin !== p.shirt), 'faces read apart from shirts');
  assert.ok(Math.max(...booth.crowd.rows.map((r) => r.dim)) <= 0.16, 'back tiers only lightly dimmed');
});

test('crowd sections split the stands into tidy blocks', () => {
  assert.equal(crowdSection(0), 0);
  assert.equal(crowdSection(119), 0);
  assert.equal(crowdSection(120), 1);
  assert.equal(crowdSection(479), 3);
  assert.equal(crowdSection(9999), 3);
});

test('a big cheer lifts every block together, the wave visits one block at a time', () => {
  for (let section = 0; section < CROWD_SECTIONS; section++) {
    assert.equal(crowdCheering(100, section, 0, 1.2), true, `KO cheer section ${section}`);
    // same beat clock for everyone on a big pop: identical hop in every block
    assert.equal(crowdHop(118, section, 0, 1.2), crowdHop(118, 0, 0, 1.2));
  }
  assert.ok(crowdHop(118, 0, 0, 1.2) > crowdHop(118, 0, 0, 0.3), 'bigger pop, bigger jump');
  const waving = [0, 1, 2, 3].filter((section) => crowdCheering(0, section, 0.5, 0));
  assert.equal(waving.length, 1, 'mexican wave is one block at a time');
  assert.equal(crowdCheering(0, 0, 0.1, 0), false, 'quiet match, seated crowd');
  assert.equal(crowdHop(0, 0, 0.1, 0), 0);
  // prop beat is a block property, identical for everyone in the block
  assert.equal(crowdBeat(37, 2), crowdBeat(37, 2));
  assert.ok([0, 1].includes(crowdBeat(37, 2)));
});

test('performance LOW halves the crowd and the confetti', () => {
  assert.equal(crowdDensityFor({ performance: 'low' }), 0.5);
  assert.equal(crowdDensityFor({ performance: 'auto' }), 1);
  assert.equal(crowdDensityFor({ performance: 'full' }), 1);
  assert.equal(crowdDensityFor(null), 1);
  const full = confettiCount(1.2, 1, false);
  const low = confettiCount(1.2, crowdDensityFor({ performance: 'low' }), false);
  assert.ok(full > 0);
  assert.ok(Math.abs(low * 2 - full) <= 1, `LOW confetti ${low} is half of ${full}`);
  for (const t of THEME_LIST) {
    const people = makeCrowd(t.crowd);
    const kept = people.filter((p) => p.densityRank <= 0.5).length;
    assert.ok(kept < people.length * 0.65, `${t.id} LOW visibly thins the stands (${kept}/${people.length})`);
    assert.ok(kept > people.length * 0.35, `${t.id} LOW still has a crowd (${kept}/${people.length})`);
  }
});

test('reduce motion means no confetti, small moments stay clean', () => {
  assert.equal(confettiCount(1.2, 1, true), 0);
  assert.equal(confettiCount(0.2, 1, false), 0, 'a light hit does not rain confetti');
  assert.ok(confettiCount(0.55, 1, false) > 0, 'a skill cast gets a little confetti');
  assert.ok(confettiCount(1.2, 1, false) > confettiCount(0.55, 1, false), 'KO gets more than a skill');
});

test('cloud9 and jetbrains flags fly over the stands, logos whole', () => {
  assert.deepEqual(BANNERS.map((b) => b.logo), ['cloud9', 'jetbrains']);
  assert.ok(BANNERS[0].x + BANNERS[0].w < BANNERS[1].x, 'cloud9 flag left, jetbrains flag right');
  for (const b of BANNERS) {
    assert.ok(b.y >= 100, 'flag cloth clears the HP HUD');
    const logoW = b.logoH * LOGOS[b.logo].aspect;
    assert.ok(logoW < b.w - 24, `${b.logo} logo fits whole on the cloth`);
    assert.ok(b.logoH < b.h - 16, `${b.logo} logo height fits the cloth`);
  }
});

test('flag cloth waves more at the flying edge, reduce motion freezes it', () => {
  assert.equal(Math.abs(flagWaveOffset(40, 0, 0, false)), 0, 'cloth is pinned at the pole');
  const edge = [0, 10, 20, 30].map((t) => Math.abs(flagWaveOffset(t, 1, 0, false)));
  assert.ok(Math.max(...edge) > 4, 'flying edge really waves');
  assert.equal(flagWaveOffset(0, 1, 0, true), flagWaveOffset(99, 1, 0, true), 'reduce motion cloth is still');
});


test('neon arcade is a packed cabinet hall with a living tribune crowd', () => {
  const arcade = THEME_LIST.find((t) => t.id === 'neonArcade');
  assert.ok(arcade, 'neon arcade theme exists');
  assert.equal(arcade.name, 'NEON ARCADE');
  assert.ok(ARCADE_CABINETS.length >= 10, `cabinet row is packed (${ARCADE_CABINETS.length} cabinets)`);
  for (const cabinet of ARCADE_CABINETS) {
    assert.ok(cabinet.x >= 0 && cabinet.x + cabinet.w <= LW, 'cabinet stays inside the arena wall');
    assert.ok(cabinet.marquee.w >= 24 && cabinet.marquee.h >= 10, 'marquee is readable');
    assert.ok(cabinet.screen.w >= 20 && cabinet.screen.h >= 24, 'screen is readable');
    assert.ok(cabinet.deck.w >= 24 && cabinet.deck.h >= 12, 'control deck is readable');
    assert.ok(cabinet.joystick.x > cabinet.deck.x && cabinet.joystick.x < cabinet.deck.x + cabinet.deck.w, 'joystick sits on the deck');
    assert.equal(cabinet.buttons.length, 3, 'three chunky buttons on every deck');
    assert.ok(cabinet.coinDoor.w >= 12 && cabinet.coinDoor.h >= 16, 'coin door is visible');
  }
  const people = makeCrowd(arcade.crowd);
  assert.ok(people.length > 150, `arcade crowd is packed (${people.length} people)`);
  assert.equal(arcade.crowd.rows.length, 3, 'three tribune tiers gather around the machines');
  const keptLow = people.filter((p) => p.densityRank <= crowdDensityFor({ performance: 'low' })).length;
  assert.ok(keptLow < people.length * 0.65, 'performance LOW thins the arcade crowd');
  assert.ok(arcade.confetti.length >= 4, 'arcade confetti colors exist for cheer moments');
});
