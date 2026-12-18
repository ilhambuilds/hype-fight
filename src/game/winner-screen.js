// Winner screen, debrief and QR result cards extracted from App. `app` is the App instance.
import { getFighterDef, portraitUrl } from '../core/roster.js';
import { accuracy } from '../core/match.js';
import { say } from '../audio/announcer.js';
import { linesForBoothResult } from '../audio/announcer-lines.js';
import { cardModes, cardText, cardUrl, encodeCard, makeCard } from '../ui/card-data.js';
import { qrCanvas } from '../ui/qr.js';
import { appLink, linksGoThroughBash } from '../ui/app-link.js';
import { boardBest } from '../booth/leaderboard.js';
import { rememberBoothNext } from './booth-room-controller.js';

export function showWinner(app) {
  const m = app.scene.match;
  const w = m.winner;
  const el = app.screens.winner;
  const img = el.querySelector('.winner-art img');
  const tag = el.querySelector('#winner-tag');
  const name = el.querySelector('#winner-name');
  const score = el.querySelector('#winner-score');
  const nextBtn = el.querySelector('[data-action="next"]');
  if (w === -1) {
    img.src = portraitUrl(app.picks[0]);
    tag.textContent = 'NO CONTEST';
    name.textContent = 'DRAW GAME';
  } else {
    img.src = portraitUrl(app.picks[w]);
    img.classList.toggle('p2', w === 1);
    const label = w === 0 ? 'P1' : app.mode === 'cpu' ? 'CPU' : 'P2'; // replaced by names below
    tag.textContent = label;
    tag.style.color = w === 0 ? 'var(--pink)' : 'var(--cyan)';
    name.textContent = `${getFighterDef(app.picks[w]).name} WINS!`;
  }
  score.textContent = `${m.wins[0]} – ${m.wins[1]}`;
  const labels = app.playerLabels();
  if (w !== -1) tag.textContent = labels[w];
  const streakEl = el.querySelector('#winner-streak');
  streakEl.textContent = '';
  const inBooth = app.boothMatch !== null;
  const boothPhone = Boolean(app.boothNet && app.netSide >= 0);
  if (inBooth) {
    const result = app.booth.finishMatch(w, app.picks, `${m.wins[0]}-${m.wins[1]}`, m.stats, app.boothRoom?.resultKey);
    if (result) rememberBoothNext(app, result);
    say(linesForBoothResult(result));
    app.boothMatch = null;
    if (result?.winner && result.streak > 1) streakEl.textContent = `${result.winner} · ${result.streak} WIN STREAK`;
    else if (result?.winner) streakEl.textContent = `${result.winner} IS THE NEW CHAMPION`;
    else if (!result?.draw) streakEl.textContent = 'THE THRONE IS OPEN';
    if (result?.retired) streakEl.textContent = `${result.retired} RETIRES UNDEFEATED · THRONE OPEN`;
  }
  el.querySelectorAll('[data-booth-only]').forEach((b) => (b.hidden = !inBooth));
  el.querySelectorAll('[data-quick-only]').forEach((b) => (b.hidden = inBooth || boothPhone));
  const boothNextBtn = el.querySelector('[data-action="booth-next"]');
  if (boothNextBtn) boothNextBtn.textContent = app.boothRoom?.next?.pair ? 'NEXT CHALLENGER QR' : 'BACK TO BOOTH LINE';
  nextBtn.textContent = app.mode === 'cpu' && w === 1 ? 'TRY AGAIN' : 'NEXT CHALLENGER';
  if (app.mode === 'net') {
    nextBtn.hidden = true;
    const rematchBtn = el.querySelector('[data-action="rematch"]');
    rematchBtn.hidden = inBooth;
    rematchBtn.textContent = boothPhone ? 'WAIT FOR NEXT QR' : 'BACK TO ROOM';
    if (!boothPhone) app.room.client?.send({ t: 'end', m: app.netMatch });
    app.lockstep = null;
    if (boothPhone) streakEl.textContent = w === app.netSide ? 'CHAMPION SEAT KEPT · WAIT FOR NEXT QR' : 'JOIN THE BOOTH LINE AGAIN';
  } else el.querySelector('[data-action="rematch"]').textContent = 'REMATCH';
  if (app.mode === 'cpu' && w === 1) nextBtn.textContent = 'NEW FIGHTER';
  app.renderDebrief(m, labels);
  app.lastCards = app.buildCards(m, labels, w);
  app.winnerShownAt = performance.now();
  app.showScreen('winner');
  app.confetti();
}

export function renderDebrief(app, m, labels) {
  const el = app.doc.getElementById('debrief');
  const [a, b] = m.stats;
  const row = (label, f, best = 'high') => {
    const va = f(a);
    const vb = f(b);
    const win = va === vb ? -1 : (best === 'high') === va > vb ? 0 : 1;
    return `<span class="dl">${label}</span><span class="${win === 0 ? 'top' : ''}">${fmt(va, label)}</span><span class="${win === 1 ? 'top' : ''}">${fmt(vb, label)}</span>`;
  };
  const fmt = (v, label) => (label === 'ACCURACY' ? `${v}%` : String(Math.round(v)));
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  el.innerHTML =
    `<span class="dl">DEBRIEF</span><span class="p1">${esc(labels[0])}</span><span class="p2">${esc(labels[1])}</span>` +
    row('ACCURACY', accuracy) +
    row('HITS', (s) => s.hits) +
    row('BLOCKS', (s) => s.blocks) +
    row('DAMAGE', (s) => s.damage) +
    row('BEST COMBO', (s) => s.bestCombo ?? 0);
}

/** Result cards for the human players of the match that just ended. */

export function buildCards(app, m, labels, w) {
  const streak = app.booth.booth.streak;
  return [0, 1]
    .filter((i) => labels[i] !== 'CPU')
    .map((i) =>
      makeCard({
        name: labels[i],
        fighter: app.picks[i],
        opponent: labels[1 - i],
        opponentFighter: app.picks[1 - i],
        result: w === -1 ? 'D' : w === i ? 'W' : 'L',
        score: i === 0 ? `${m.wins[0]}-${m.wins[1]}` : `${m.wins[1]}-${m.wins[0]}`,
        stats: m.stats[i],
        streak: w === i && app.booth.booth.champion === labels[i] ? streak : 0,
        best: boardBest(app.booth?.board, labels[i]),
      }),
    );
}

export function openCards(app) {
  if (!app.lastCards?.length) return;
  app.renderCards();
  app.openModal('modal-cards');
}

export function renderCards(app, mode) {
  const modes = cardModes(location, app.serverInfo, app.booth.rules.cardBase);
  const order = ['lan', 'online', 'text'].filter((k) => modes[k]);
  if (!mode || !modes[mode]) mode = app.cardMode && modes[app.cardMode] ? app.cardMode : order[0];
  app.cardMode = mode;
  const label = { lan: 'BOOTH WI-FI', online: 'ONLINE', text: 'NO INTERNET' };
  const help = {
    lan: 'Join the booth Wi-Fi, then scan. No internet needed.',
    online: 'Scan with any phone that has internet.',
    text: 'Works with no network at all: the camera shows your result as text.',
  };
  app.doc.getElementById('card-modes').innerHTML = order
    .map((k) => `<button class="btn btn-small ${k === mode ? 'btn-cyan' : 'btn-ghost'}" data-action="card-mode" data-mode="${k}">${label[k]}</button>`)
    .join('');
  app.doc.getElementById('card-mode-help').textContent = help[mode];
  const names = Object.fromEntries(['foxy', 'bolt', 'mimi', 'bruno', 'noct'].map((id) => [id, getFighterDef(id).name]));
  const wrap = app.doc.getElementById('qr-cards');
  wrap.innerHTML = '';
  for (const card of app.lastCards) {
    let payload;
    if (mode === 'text') payload = cardText(card, names);
    else if (mode === 'online' && !app.booth.rules.cardBase && linksGoThroughBash()) payload = appLink(`/card.html?c=${encodeCard(card)}`);
    else payload = cardUrl(modes[mode], card);
    const box = app.doc.createElement('div');
    box.className = 'qr-card';
    const word = { W: 'WIN', L: 'LOSS', D: 'DRAW', Q: 'DQ' }[card.r];
    box.innerHTML = `<div class="qr-name">${card.n.replace(/[&<>"']/g, '')}</div><div class="qr-res">${word} ${card.s} · ACC ${card.a}%</div>`;
    const cv = qrCanvas(payload, 220, mode === 'text' ? 'L' : 'M', app.doc);
    cv.className = 'qr-img';
    cv.setAttribute('aria-label', `QR card for ${card.n}`);
    box.prepend(cv);
    wrap.appendChild(box);
  }
  app.navs.get(app.modal)?.render?.(false);
}

export function confetti(app) {
  if (app.settings?.reduceMotion) return; // accessibility: no falling confetti
  const colors = ['#ff3ea5', '#28dcff', '#ffffff', '#ffe14a'];
  for (let i = 0; i < 40; i++) {
    const c = app.doc.createElement('div');
    c.className = 'confetti';
    c.style.left = `${Math.random() * 100}vw`;
    c.style.background = colors[i % colors.length];
    c.style.animationDuration = `${1.8 + Math.random() * 1.8}s`;
    c.style.animationDelay = `${Math.random() * 0.6}s`;
    app.doc.body.appendChild(c);
    setTimeout(() => c.remove(), 4500);
  }
}
