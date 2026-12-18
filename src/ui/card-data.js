// Player result card shared by QR code (DOM-free, unit tested).
// Three ways to scan, so it works with or without internet:
//   online  public game address + card.html#data   (phone needs internet)
//   lan     booth laptop address on its own Wi-Fi  (no internet, phone on the booth Wi-Fi)
//   text    the result itself as plain text        (no network at all)

const RESULT_WORD = { W: 'WIN', L: 'LOSS', D: 'DRAW', Q: 'DQ', I: 'READY' };

/** Compact card data (short keys keep the QR small). */
export function makeCard({ name, fighter, opponent, opponentFighter, result, score, stats, streak = 0, best = null, at = Date.now() }) {
  const s = stats ?? {};
  return {
    v: 1,
    n: String(name ?? 'PLAYER').slice(0, 12),
    f: fighter ?? '',
    o: String(opponent ?? '').slice(0, 12),
    of: opponentFighter ?? '',
    r: result, // W L D Q
    s: score ?? '',
    a: s.attacks ? Math.round((s.hits / s.attacks) * 100) : 0,
    h: s.hits ?? 0,
    t: s.attacks ?? 0,
    b: s.blocks ?? 0,
    d: Math.round(s.damage ?? 0),
    k: s.kos ?? 0,
    st: streak,
    // best score on the booth leaderboard at card time (0 = not ranked yet)
    br: best?.rank ?? 0,
    bw: best?.wins ?? 0,
    bs: best?.bestStreak ?? 0,
    at: Math.round(at / 1000),
  };
}

const toB64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (b64) => {
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export const encodeCard = (card) => toB64(JSON.stringify(card));

export function decodeCard(hash) {
  try {
    const c = JSON.parse(fromB64(String(hash).replace(/^#/, '')));
    return c && c.v === 1 && typeof c.n === 'string' ? c : null;
  } catch {
    return null;
  }
}

/** base like "http://192.168.137.1:3000/" (must end with /). */
export const cardUrl = (base, card) => `${base}card.html#${encodeCard(card)}`;

export function cardText(card, names = {}) {
  const fighter = (id) => names[id] ?? String(id).toUpperCase();
  const when = new Date(card.at * 1000);
  const date = `${when.getFullYear()}-${String(when.getMonth() + 1).padStart(2, '0')}-${String(when.getDate()).padStart(2, '0')}`;
  return [
    'HYPE FIGHT · PLAYER CARD',
    `${card.n} (${fighter(card.f)})`,
    `${RESULT_WORD[card.r] ?? card.r}${card.s ? ` ${card.s}` : ''} vs ${card.o}${card.of ? ` (${fighter(card.of)})` : ''}`,
    `ACCURACY ${card.a}% · HITS ${card.h}/${card.t}`,
    `BLOCKS ${card.b} · DAMAGE ${card.d}${card.k ? ` · KO ${card.k}` : ''}`,
    card.st > 1 ? `WIN STREAK ${card.st}` : null,
    card.br ? `BEST SCORE #${card.br} · ${card.bw} WINS · BEST STREAK ${card.bs}` : 'BEST SCORE NOT RANKED YET',
    'BOOTH EDITION',
    'CLOUD9 X JETBRAINS 2026',
    date,
  ]
    .filter(Boolean)
    .join('\n');
}

const isLocalHost = (h) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
const isPrivateIp = (h) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h);

/**
 * Which QR modes make sense from where the game is running.
 * @param loc {protocol, hostname, host, pathname}
 * @param info server /api/info ({ lan: ['192.168.x.x'], port }) or null
 * @param onlineBase optional public address set by the operator
 */
export function cardModes(loc, info = null, onlineBase = '') {
  const dir = loc.pathname.replace(/[^/]*$/, '');
  const here = `${loc.protocol}//${loc.host}${dir}`;
  const modes = {};
  if (onlineBase) modes.online = onlineBase.endsWith('/') ? onlineBase : `${onlineBase}/`;
  else if (!isLocalHost(loc.hostname) && !isPrivateIp(loc.hostname) && loc.protocol === 'https:') modes.online = here;
  if (isPrivateIp(loc.hostname)) modes.lan = here;
  else if (info?.lan?.length) modes.lan = `http://${info.lan[0]}:${info.port}${dir}`;
  modes.text = true;
  return modes;
}
