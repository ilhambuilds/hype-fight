import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/ui/pixel.css', import.meta.url), 'utf8');
const roster = readFileSync(new URL('../src/core/roster.js', import.meta.url), 'utf8');

test('title menu is text-only HYPE FIGHT with no FOXY picture', () => {
  const title = index.slice(index.indexOf('id="screen-title"'), index.indexOf('id="screen-select"'));
  assert.match(title, /<span class="logo-hype">HYPE<\/span><span class="logo-fight">FIGHT<\/span>/);
  assert.doesNotMatch(title, /title-foxy|title-art|assets\/roster\/foxy\.webp/);
  assert.match(css, /text-only title/);
  assert.match(css, /\.title-layout \{\s+grid-template-columns: minmax\(0, 1fr\);/);
});

test('FOXY remains in gameplay roster and card surfaces', () => {
  assert.match(roster, /id: 'foxy'/);
  assert.match(index, /data-fighter="foxy">FOXY/);
  assert.match(index, /class="portrait winner-img"/);
});
