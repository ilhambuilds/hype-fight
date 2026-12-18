import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/ui/pixel.css', import.meta.url), 'utf8');
const finalSection = css.slice(css.indexOf('round 1:1 face buttons'));

test('face buttons are locked to a true 1:1 round shape', () => {
  assert.match(finalSection, /\.face-btn:not\(\.face-skill\) \{\s+aspect-ratio: 1 \/ 1;/);
  assert.match(finalSection, /border-radius: 50% !important/);
});

test('landscape face buttons are at least 44x44 and never oval', () => {
  assert.match(finalSection, /\.face-btn:not\(\.face-skill\) \{ width: 46px; height: 46px;/);
  assert.match(finalSection, /body\.two-player \.face-btn:not\(\.face-skill\) \{ width: 44px; height: 44px; \}/);
  assert.doesNotMatch(finalSection, /width: (?:52|48)px; \}/, 'old width-only oval override must not return');
});

test('portrait face buttons stay round with readable labels', () => {
  assert.match(finalSection, /\.face-btn:not\(\.face-skill\) \{ width: 58px; height: 58px;/);
  assert.match(finalSection, /\.face-btn:not\(\.face-skill\) \.face-label \{ font-size: 9px;/);
  assert.match(finalSection, /\.face-skill \{ width: 182px; height: 44px;/);
});

test('landscape SKILL stays compact below the ring', () => {
  assert.match(finalSection, /\.face-skill \{ width: 50px; height: 92px; align-self: end;/);
  assert.match(finalSection, /body\.two-player \.face-skill \{ width: 46px; height: 88px; \}/);
  assert.doesNotMatch(finalSection, /\.face-skill \{[^}]*height: (?:142|136)px/, 'tall SKILL trigger must not return');
});
