// INITIAL CARD menu for Hype Fight: type up to 3 initials, pick a fighter,
// scan the QR souvenir. It is a ready card, never a fake win claim.
import { getFighterDef } from '../core/roster.js';
import { cardModes, cardText, cardUrl, encodeCard, makeCard } from '../ui/card-data.js';
import { qrCanvas } from '../ui/qr.js';
import { appLink, linksGoThroughBash } from '../ui/app-link.js';
import { boardBest } from '../booth/leaderboard.js';

export const INITIAL_FIGHTERS = ['foxy', 'bolt', 'mimi', 'bruno', 'noct'];

/** Arcade initials: letters/digits only, uppercase, max 3. Empty stays empty. */
export function normalizeInitials(raw) {
  return String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
}

export function makeInitialCard(initials, fighter = 'foxy', at = Date.now(), best = null) {
  const name = normalizeInitials(initials) || 'FOX';
  const f = INITIAL_FIGHTERS.includes(fighter) ? fighter : 'foxy';
  return makeCard({
    name,
    fighter: f,
    opponent: 'BOOTH',
    opponentFighter: '',
    result: 'I', // INITIAL / READY, not a match result
    score: '',
    stats: {},
    streak: 0,
    best,
    at,
  });
}

export function openInitialCard(app) {
  app.initialFighter ??= app.picks?.[0] ?? 'foxy';
  renderInitialFighterPicker(app);
  renderInitialCard(app);
  app.closeModal();
  app.openModal('modal-initial-card');
  setTimeout(() => app.doc.getElementById('initial-input')?.focus(), 50);
}

export function pickInitialFighter(app, id) {
  if (!INITIAL_FIGHTERS.includes(id)) return;
  app.initialFighter = id;
  renderInitialFighterPicker(app);
  renderInitialCard(app);
}

function renderInitialFighterPicker(app) {
  app.doc.querySelectorAll('[data-action="initial-fighter"]').forEach((btn) => {
    const on = btn.dataset.fighter === app.initialFighter;
    btn.classList.toggle('btn-cyan', on);
    btn.classList.toggle('btn-ghost', !on);
    btn.setAttribute('aria-pressed', String(on));
  });
}

export function renderInitialCard(app) {
  const input = app.doc.getElementById('initial-input');
  const wrap = app.doc.getElementById('initial-qr');
  const msg = app.doc.getElementById('initial-msg');
  if (!input || !wrap) return null;
  const initials = normalizeInitials(input.value);
  if (input.value !== initials) input.value = initials;
  const card = makeInitialCard(initials, app.initialFighter ?? 'foxy', Date.now(), boardBest(app.booth?.board, initials));
  app.initialCard = card;
  const modes = cardModes(location, app.serverInfo, app.booth?.rules?.cardBase);
  const mode = ['lan', 'online', 'text'].find((k) => modes[k]) ?? 'text';
  let payload;
  if (mode === 'text') payload = cardText(card, { [card.f]: getFighterDef(card.f).name });
  else if (mode === 'online' && !app.booth?.rules?.cardBase && linksGoThroughBash()) payload = appLink(`/card.html?c=${encodeCard(card)}`);
  else payload = cardUrl(modes[mode], card);
  wrap.innerHTML = '';
  const box = app.doc.createElement('div');
  box.className = 'qr-card';
  box.innerHTML = `<div class="qr-name">${card.n}</div><div class="qr-res">${getFighterDef(card.f).name} · READY</div>`;
  const cv = qrCanvas(payload, 220, mode === 'text' ? 'L' : 'M', app.doc);
  cv.className = 'qr-img';
  cv.setAttribute('aria-label', `QR initial card for ${card.n}`);
  box.prepend(cv);
  wrap.appendChild(box);
  if (msg) msg.textContent = initials ? `Your initials are active: ${initials}. Scan the QR with your phone camera` : 'FOX is only a placeholder. Type your initials to make this card yours';
  return card;
}

export function bindInitialCard(app) {
  const input = app.doc.getElementById('initial-input');
  input?.addEventListener('input', () => renderInitialCard(app));
  app.doc.getElementById('initial-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    renderInitialCard(app);
    input?.blur();
  });
}
