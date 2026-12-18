import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { cardModes, cardText, cardUrl, decodeCard, encodeCard, makeCard } from '../src/ui/card-data.js';
import { ROSTER } from '../src/core/roster.js';

const card = makeCard({
  name: 'ANA', fighter: 'foxy', opponent: 'BEN', opponentFighter: 'bolt', result: 'W', score: '2-1',
  stats: { attacks: 40, hits: 26, blocks: 7, damage: 186.4, kos: 2 }, streak: 3,
  best: { rank: 1, wins: 12, bestStreak: 5 }, at: Date.UTC(2026, 11, 17, 10),
});

test('card data survives the QR link', () => {
  assert.equal(card.a, 65);
  const back = decodeCard(`#${encodeCard(card)}`);
  assert.deepEqual(back, card);
  assert.match(cardUrl('http://192.168.1.5:3000/', card), /^http:\/\/192\.168\.1\.5:3000\/card\.html#[\w-]+$/);
  assert.equal(decodeCard('#garbage!!'), null);
});

test('text card reads well with no network', () => {
  const t = cardText(card, { foxy: 'FOXY', bolt: 'BOLT' });
  assert.match(t, /ANA \(FOXY\)/);
  assert.match(t, /WIN 2-1 vs BEN \(BOLT\)/);
  assert.match(t, /ACCURACY 65%/);
  assert.match(t, /WIN STREAK 3/);
  assert.match(t, /BEST SCORE #1 · 12 WINS · BEST STREAK 5/);
  assert.match(t, /BOOTH EDITION/);
  assert.doesNotMatch(t, /EXCLUSIVE/);
  assert.match(t, /CLOUD9 X JETBRAINS 2026/);
  assert.equal(card.br, 1);
});

test('card shows all characters behind transparent panels', async () => {
  assert.deepEqual(ROSTER.map((f) => f.id), ['bolt', 'mimi', 'foxy', 'bruno', 'noct']);
  const page = await readFile(new URL('../src/card/card-page.js', import.meta.url), 'utf8');
  assert.match(page, /assets\/roster\/all-characters-bg\.webp/);
  assert.match(page, /transparent navy/);
  assert.match(page, /rgba\(6,10,42,0\.18\)/);
  assert.match(page, /rgba\(6,10,42,0\.44\)/);
  assert.doesNotMatch(page, /rosterY/);
  assert.match(page, /Take-photo area/);
  assert.match(page, /BOOTH PHOTO/);
  assert.doesNotMatch(page, /BOOTH CHALLENGE|PLAYER RESULT/);
  const html = await readFile(new URL('../card.html', import.meta.url), 'utf8');
  assert.match(html, /TAKE PHOTO/);
  assert.match(html, /accept="image\/\*" capture="user"/);
  assert.match(page, /CLOUD9 X JETBRAINS 2026/);
  assert.doesNotMatch(page, /EXCLUSIVE BOOTH EDITION/);
});

test('QR modes follow where the game runs', () => {
  const local = { protocol: 'http:', hostname: 'localhost', host: 'localhost:3000', pathname: '/' };
  assert.deepEqual(cardModes(local, { lan: ['192.168.137.1'], port: 3000 }), { lan: 'http://192.168.137.1:3000/', text: true });
  assert.deepEqual(cardModes(local, null), { text: true });
  const pub = { protocol: 'https:', hostname: 'x.proxy.onbash.tv', host: 'x.proxy.onbash.tv', pathname: '/index.html' };
  assert.equal(cardModes(pub).online, 'https://x.proxy.onbash.tv/');
  const lan = { protocol: 'http:', hostname: '192.168.137.1', host: '192.168.137.1:3000', pathname: '/' };
  assert.equal(cardModes(lan).lan, 'http://192.168.137.1:3000/');
  assert.equal(cardModes(local, null, 'https://my.site/game').online, 'https://my.site/game/');
});

test('app links work inside a private Bash preview, a public space and the booth laptop', async () => {
  const { buildAppLink } = await import('../src/ui/app-link.js');
  const proxy = { protocol: 'https:', hostname: '3000-03hfl0xpgis1ctush8d092fu1.proxy.onbash.tv', host: '3000-03hfl0xpgis1ctush8d092fu1.proxy.onbash.tv' };
  assert.equal(
    buildAppLink('/operator.html', { loc: proxy, bashOrigin: 'https://bash.tv', inBash: true }),
    'https://bash.tv/preview-auth?chat=03hfl0xpgis1ctush8d092fu1&port=3000&path=%2Foperator.html',
  );
  assert.equal(buildAppLink('/?room=ABCD', { loc: proxy, publicUrl: 'https://bash.tv/x/hype-fight', inBash: true }), 'https://bash.tv/x/hype-fight/-/?room=ABCD');
  const lan = { protocol: 'http:', hostname: '192.168.137.1', host: '192.168.137.1:3000' };
  assert.equal(buildAppLink('/operator.html', { loc: lan, bashOrigin: 'https://bash.tv' }), 'http://192.168.137.1:3000/operator.html');
});
