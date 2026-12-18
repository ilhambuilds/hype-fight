// card.html: draws a player's result card from the data in the link (#...).
// Everything is local, so it also works on the booth Wi-Fi without internet.
import { decodeCard } from '../ui/card-data.js';
import { getFighterDef } from '../core/roster.js';
import { LOGOS } from '../render/arena.js';
import { FRAME_BOXES } from '../render/frame-data.js';

const W = 1080;
const H = 1360;
const C = { navy: '#060a2a', navy2: '#0d1550', ink: '#0a0d2c', cyan: '#28dcff', pink: '#ff3ea5', yellow: '#ffe14a', white: '#fff' };
const FONT = (px) => `${px}px "Press Start 2P", monospace`;

const load = (src) =>
  new Promise((res) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => res(null);
    img.src = src;
  });

const name = (id) => {
  try {
    return getFighterDef(id).name;
  } catch {
    return String(id || '').toUpperCase();
  }
};

function text(ctx, t, x, y, px, color, align = 'left', shadow = true) {
  ctx.font = FONT(px);
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (shadow) {
    ctx.fillStyle = C.ink;
    ctx.fillText(t, x + px * 0.12, y + px * 0.12);
  }
  ctx.fillStyle = color;
  ctx.fillText(t, x, y);
}

function fit(ctx, t, maxW, px) {
  ctx.font = FONT(px);
  while (px > 16 && ctx.measureText(t).width > maxW) ctx.font = FONT(--px);
  return px;
}

async function draw(card, photo = null) {
  const cv = document.getElementById('card');
  const ctx = cv.getContext('2d');
  await document.fonts.load(FONT(20)).catch(() => {});
  // FOXY on the card is the real in-game character: the fighting punch pose
  // cropped straight out of the same frame sheet the fight scene draws from.
  const cardArt = (id) => (id === 'foxy' ? 'assets/frames/foxy.webp' : `assets/sprites/${id}.webp`);
  const [art, c9, jb, rosterBg] = await Promise.all([
    card.f ? load(cardArt(card.f)) : null,
    load(`assets/logos/${LOGOS.cloud9.file}`),
    load(`assets/logos/${LOGOS.jetbrains.file}`),
    // The whole roster artwork lives behind the card's transparent panels.
    load('assets/roster/all-characters-bg.webp'),
  ]);

  // Background concept: all five characters sit behind a transparent navy
  // wash, so BOLT, MIMI, FOXY, BRUNO and NOCT stay visible through the card
  // instead of being squeezed into a small lineup strip.
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#03051a');
  g.addColorStop(0.55, '#13207a');
  g.addColorStop(1, '#060a2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (rosterBg) {
    // Crop away the roster name plates; keep every character whole in frame.
    const cropH = rosterBg.height * 0.86;
    ctx.save();
    ctx.globalAlpha = 0.96;
    ctx.drawImage(rosterBg, 0, 0, rosterBg.width, cropH, 0, 228, W, (W * cropH) / rosterBg.width);
    ctx.restore();
  }
  const wash = ctx.createLinearGradient(0, 190, 0, H);
  wash.addColorStop(0, 'rgba(3,5,26,0.08)');
  wash.addColorStop(0.48, 'rgba(6,10,42,0.20)');
  wash.addColorStop(1, 'rgba(6,10,42,0.62)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 190, W, H - 190);
  ctx.fillStyle = 'rgba(0,0,0,0.10)';
  for (let y = 0; y < H; y += 8) ctx.fillRect(0, y, W, 4);
  for (const [i, col] of [C.pink, C.cyan].entries()) {
    ctx.fillStyle = col;
    const o = 24 + i * 14;
    ctx.fillRect(o, o, W - o * 2, 8);
    ctx.fillRect(o, H - o - 8, W - o * 2, 8);
    ctx.fillRect(o, o, 8, H - o * 2);
    ctx.fillRect(W - o - 8, o, 8, H - o * 2);
  }

  text(ctx, 'HYPE', W / 2 - 30, 138, 72, C.pink, 'right');
  text(ctx, 'FIGHT', W / 2 + 30, 138, 72, C.cyan, 'left');
  text(ctx, 'PLAYER CARD', W / 2, 186, 24, C.yellow, 'center');
  // booth edition ribbon
  ctx.fillStyle = C.yellow;
  ctx.fillRect(70, 202, W - 140, 34);
  ctx.fillStyle = C.pink;
  ctx.fillRect(70, 202, 14, 34);
  ctx.fillRect(W - 84, 202, 14, 34);
  text(ctx, 'BOOTH EDITION', W / 2, 227, 19, C.ink, 'center');

  // fighter art on a spotlight, feet on a floor shadow so it stands in the card
  const spot = ctx.createRadialGradient(330, 540, 20, 330, 540, 330);
  spot.addColorStop(0, 'rgba(40,220,255,0.45)');
  spot.addColorStop(1, 'rgba(40,220,255,0)');
  ctx.fillStyle = spot;
  ctx.fillRect(30, 230, 600, 620);
  // transparent profile panel: the roster backdrop shows through behind it
  ctx.fillStyle = 'rgba(6,10,42,0.18)';
  ctx.fillRect(84, 252, 492, 598);
  // profile frame around the fighter, gold corners
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 5;
  ctx.strokeRect(84, 252, 492, 598);
  ctx.strokeStyle = C.pink;
  ctx.lineWidth = 3;
  ctx.strokeRect(96, 264, 468, 574);
  ctx.fillStyle = C.yellow;
  for (const [cx, cy] of [[76, 244], [568, 244], [76, 842], [568, 842]]) ctx.fillRect(cx, cy, 16, 16);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(330, 845, 215, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  if (art) {
    // transparent cut-out, fitted into the spotlight box, whole body kept.
    // FOXY is cropped from the in-game frame sheet (punch pose, frame 9);
    // other fighters use their whole card sprite.
    const box = card.f === 'foxy' ? FRAME_BOXES.foxy[9] : null;
    const sw = box ? box[2] : art.width;
    const sh = box ? box[3] : art.height;
    const k = Math.min(456 / sw, 566 / sh);
    const w = sw * k;
    const h = sh * k;
    if (box) ctx.drawImage(art, box[0], box[1], sw, sh, 330 - w / 2, 848 - h, w, h);
    else ctx.drawImage(art, 330 - w / 2, 848 - h, w, h);
  }

  // Take-photo area: the old READY / VS / BOOTH panel is gone. This whole
  // right-hand frame is where the player's booth photo goes; before a photo
  // is taken it stays transparent so the roster backdrop shows through.
  const ready = card.r === 'I';
  const x = 640;
  const pw = 380;
  const py = 250;
  const ph = 600;
  ctx.fillStyle = 'rgba(6,10,42,0.44)';
  ctx.fillRect(x, py, pw, ph);
  if (photo) {
    // Cover-crop the photo into the frame, centred, no stretching.
    const scale = Math.max(pw / photo.width, ph / photo.height);
    const sw = pw / scale;
    const sh = ph / scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, py, pw, ph);
    ctx.clip();
    ctx.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, x, py, pw, ph);
    ctx.restore();
    ctx.fillStyle = 'rgba(6,10,42,0.72)';
    ctx.fillRect(x, py + ph - 58, pw, 58);
    text(ctx, 'BOOTH PHOTO', x + pw / 2, py + ph - 20, 20, C.yellow, 'center');
  } else {
    ctx.strokeStyle = 'rgba(255,225,74,0.85)';
    ctx.lineWidth = 4;
    ctx.setLineDash([18, 14]);
    ctx.strokeRect(x + 24, py + 24, pw - 48, ph - 48);
    ctx.setLineDash([]);
    // simple pixel camera mark in the middle of the empty frame
    const cx = x + pw / 2;
    const cy = py + 238;
    ctx.fillStyle = C.cyan;
    ctx.fillRect(cx - 82, cy - 52, 164, 116);
    ctx.fillRect(cx - 42, cy - 82, 84, 34);
    ctx.fillStyle = C.ink;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.pink;
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.white;
    ctx.fillRect(cx + 52, cy - 36, 18, 18);
    text(ctx, 'TAKE', cx, cy + 150, 42, C.yellow, 'center');
    text(ctx, 'PHOTO', cx, cy + 206, 42, C.yellow, 'center');
    text(ctx, 'TAP HERE', cx, cy + 258, 20, C.white, 'center');
  }
  ctx.strokeStyle = C.cyan;
  ctx.lineWidth = 5;
  ctx.strokeRect(x + 2, py + 2, pw - 4, ph - 4);
  ctx.strokeStyle = C.pink;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 14, py + 14, pw - 28, ph - 28);
  ctx.fillStyle = C.yellow;
  for (const [cx, cy] of [[x - 8, py - 8], [x + pw - 8, py - 8], [x - 8, py + ph - 8], [x + pw - 8, py + ph - 8]]) ctx.fillRect(cx, cy, 16, 16);

  // name plate, translucent so the roster backdrop still reads through it
  ctx.fillStyle = 'rgba(13,21,80,0.64)';
  ctx.fillRect(70, 852, W - 140, 108);
  ctx.fillStyle = C.pink;
  ctx.fillRect(70, 852, 12, 108);
  const nm = card.n;
  text(ctx, nm, 110, 928, fit(ctx, nm, 560, 52), C.white);
  if (card.f) text(ctx, name(card.f), W - 100, 923, 28, C.cyan, 'right');

  // best score from the booth leaderboard at card time, honest when unranked
  ctx.fillStyle = 'rgba(255,225,74,0.14)';
  ctx.fillRect(70, 970, W - 140, 52);
  ctx.strokeStyle = C.yellow;
  ctx.lineWidth = 3;
  ctx.strokeRect(71, 971, W - 142, 50);
  const bestLine = card.br
    ? `BEST SCORE  #${card.br} · ${card.bw} WINS · STREAK ${card.bs}`
    : 'BEST SCORE  NOT RANKED YET';
  text(ctx, bestLine, W / 2, 1005, fit(ctx, bestLine, W - 200, 22), C.yellow, 'center');

  // stats: a READY card has not played yet, so show dashes, not fake zeroes
  const stats = ready
    ? [['ACCURACY', '--', C.white], ['HITS', '--', C.white], ['BLOCKS', '--', C.white], ['DAMAGE', '--', C.white]]
    : [
        ['ACCURACY', `${card.a}%`, C.yellow],
        ['HITS', `${card.h}/${card.t}`, C.white],
        ['BLOCKS', String(card.b), C.white],
        ['DAMAGE', String(card.d), C.white],
      ];
  const sw = (W - 140 - 30) / 4;
  stats.forEach(([label, val, c], i) => {
    const sx = 70 + i * (sw + 10);
    ctx.fillStyle = 'rgba(6,10,42,0.52)';
    ctx.fillRect(sx, 1032, sw, 118);
    ctx.fillStyle = i === 0 ? C.yellow : C.cyan;
    ctx.fillRect(sx, 1032, sw, 6);
    text(ctx, label, sx + sw / 2, 1078, 18, C.cyan, 'center');
    text(ctx, val, sx + sw / 2, 1132, fit(ctx, val, sw - 20, 38), c, 'center');
  });
  // accuracy bar
  ctx.fillStyle = '#123060';
  ctx.fillRect(70, 1160, W - 140, 14);
  ctx.fillStyle = C.yellow;
  ctx.fillRect(70, 1160, ((W - 140) * Math.min(100, card.a)) / 100, 14);

  // official logos, unmodified, on a white strip, date centred under it
  ctx.fillStyle = C.white;
  ctx.fillRect(70, 1194, W - 140, 70);
  const logoH = 42;
  if (c9) ctx.drawImage(c9, 120, 1229 - logoH / 2, logoH * LOGOS.cloud9.aspect, logoH);
  if (jb) {
    const jw = 36 * LOGOS.jetbrains.aspect;
    ctx.drawImage(jb, W - 120 - jw, 1229 - 18, jw, 36);
  }
  const eventName = 'CLOUD9 X JETBRAINS 2026';
  // Plain event text, like the PRINT button label: ordinary bold type,
  // drawn once with no offset shadow behind it.
  ctx.font = '700 30px Arial, Helvetica, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.ink;
  ctx.fillText(eventName, W / 2, 1240);
  const when = new Date(card.at * 1000);
  text(ctx, when.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), W / 2, 1304, 17, '#c7ccff', 'center');
  return cv;
}

async function main() {
  const card = decodeCard(location.hash.slice(1) || new URLSearchParams(location.search).get('c') || '');
  const note = document.getElementById('note');
  if (!card) {
    note.textContent = 'This card link is broken. Scan the QR code again.';
    document.querySelector('.btns').hidden = true;
    return;
  }
  document.title = `${card.n} · HYPE FIGHT`;
  let photo = null;
  const cv = await draw(card);
  const photoInput = document.getElementById('photo');
  const takePhoto = () => photoInput.click();
  document.getElementById('take-photo').onclick = takePhoto;
  cv.onclick = takePhoto;
  photoInput.onchange = async () => {
    const picked = photoInput.files?.[0];
    if (!picked) return;
    const url = URL.createObjectURL(picked);
    photo = await load(url);
    URL.revokeObjectURL(url);
    if (photo) {
      await draw(card, photo);
      note.textContent = 'Photo added. Download or print your booth edition card.';
    }
    photoInput.value = '';
  };
  const file = () => new Promise((res) => cv.toBlob((b) => res(new File([b], `hypefight-${card.n.toLowerCase()}.png`, { type: 'image/png' }))));
  document.getElementById('save').onclick = async () => {
    const f = await file();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
    note.textContent = 'Saved. On iPhone, long-press the card and choose Save to Photos if nothing happened.';
  };
  document.getElementById('print').onclick = () => window.print();
  const share = document.getElementById('share');
  if (navigator.canShare) {
    share.hidden = false;
    share.onclick = async () => {
      const f = await file();
      if (navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'HYPE FIGHT' }).catch(() => {});
    };
  }
}

main();
