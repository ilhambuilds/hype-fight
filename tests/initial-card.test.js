import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeInitialCard, normalizeInitials } from '../src/game/initial-card.js';
import { cardText, decodeCard, encodeCard } from '../src/ui/card-data.js';

test('initials are arcade style: uppercase, alnum, max 3', () => {
  assert.equal(normalizeInitials('ilh'), 'ILH');
  assert.equal(normalizeInitials('a-b c9x'), 'ABC');
  assert.equal(normalizeInitials(''), '');
  assert.equal(normalizeInitials(null), '');
});

test('initial card is a READY souvenir, never a fake win', () => {
  const card = makeInitialCard('ilh', 'foxy', 1700000000000);
  assert.equal(card.n, 'ILH');
  assert.equal(card.f, 'foxy');
  assert.equal(card.r, 'I');
  assert.deepEqual(decodeCard(encodeCard(card)), card);
  const text = cardText(card, { foxy: 'FOXY' });
  assert.match(text, /ILH \(FOXY\)/);
  assert.match(text, /READY/);
  assert.doesNotMatch(text, /WIN/);
});

test('unknown fighter falls back to FOXY and empty initials to FOX', () => {
  const card = makeInitialCard('', 'dragon');
  assert.equal(card.n, 'FOX');
  assert.equal(card.f, 'foxy');
});

test('title menu exposes initial card and booth tools', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  for (const action of ['initial-card', 'booth-tools', 'queue', 'leaderboard', 'board']) {
    assert.match(html, new RegExp(`data-action="${action}"`), action);
  }
  assert.match(html, /id="modal-initial-card"/);
  assert.match(html, /id="modal-booth-tools"/);
  assert.match(html, /id="initial-input" maxlength="3"/);
  // operator panel is hidden: no visible operator button for participants
  assert.doesNotMatch(html, /data-action="operator"/);
});

test('initial card uses Hype Fight branding and a matching FOX placeholder', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const source = await readFile(new URL('../src/game/initial-card.js', import.meta.url), 'utf8');
  assert.doesNotMatch(html, /Hype Call/);
  assert.match(html, /Your Hype Fight player card/);
  assert.match(html, /id="initial-input" maxlength="3" placeholder="FOX"/);
  assert.match(source, /FOX is only a placeholder/);
  assert.match(source, /Your initials are active/);
});
