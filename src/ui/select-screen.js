// Character select screen: cards, side panels, keyboard + touch handling.

import { getFighterDef, portraitUrl } from '../core/roster.js';
import {
  GRID_ORDER,
  RANDOM_ID,
  createSelectState,
  hoveredId,
  isReady,
  lockIn,
  moveCursor,
  setCursor,
  unlock,
} from '../game/select-state.js';

const STAT_ROWS = [
  ['POWER', 'power', 0.85, 1.15],
  ['SPEED', 'speed', 0.75, 1.35],
  ['DEFENSE', 'defense', 0.9, 1.1],
  ['REACH', 'reach', 0.9, 1.12],
];

function faceFocus(id) {
  const { x, y } = getFighterDef(id).face;
  return `${Math.round((x / 384) * 100)}% ${Math.round((y / 782) * 100 * 0.8)}%`;
}

export class SelectScreen {
  /**
   * @param {HTMLElement} root  the #screen-select section
   * @param {{onReady:(picks:string[])=>void, onBack:()=>void, sfx:(n:string)=>void}} hooks
   */
  constructor(root, { onReady, onBack, sfx }) {
    this.root = root;
    this.onReady = onReady;
    this.onBack = onBack;
    this.sfx = sfx;
    this.grid = root.querySelector('#roster-grid');
    this.panels = [root.querySelector('#panel-p1'), root.querySelector('#panel-p2')];
    this.hint = root.querySelector('#select-hint');
    this.chip = root.querySelector('#mode-chip');
    this.readyTimer = null;
    this.shuffleUntil = 0;
    this.buildCards();
    this.panels.forEach((panel, player) => {
      panel.addEventListener('click', () => this.tryUnlock(player));
    });
  }

  buildCards() {
    this.cards = GRID_ORDER.map((id, index) => {
      const card = document.createElement('button');
      card.className = 'card';
      card.dataset.index = String(index);
      const name = id === RANDOM_ID ? 'RANDOM' : getFighterDef(id).name;
      card.setAttribute('aria-label', name);
      card.innerHTML =
        '<span class="badge b1">1P</span><span class="badge b2">2P</span>' +
        (id === RANDOM_ID
          ? '<div class="card-art">?</div>'
          : `<div class="card-art"><img class="portrait" src="${portraitUrl(id)}" alt="" style="object-position:${faceFocus(id)}"></div>`) +
        `<div class="card-name">${name}</div>`;
      if (id === RANDOM_ID) card.classList.add('random');
      card.addEventListener('click', () => this.clickCard(index));
      this.grid.appendChild(card);
      return card;
    });
  }

  open(mode, previousPicks = null, labels = null) {
    this.mode = mode;
    this.state = createSelectState(mode, previousPicks);
    this.clearTimers();
    const p1Label = labels?.[0] ?? 'P1';
    const p2Label = labels?.[1] ?? (mode === 'cpu' ? 'CPU' : mode === 'training' ? 'DUMMY' : 'P2');
    this.panels[0].querySelector('.panel-tag').textContent = p1Label;
    this.panels[1].querySelector('.panel-tag').textContent = p2Label;
    this.cards.forEach((c) => (c.querySelector('.badge.b2').textContent = mode === 'cpu' ? 'CPU' : mode === 'training' ? 'DUMMY' : '2P'));
    this.chip.textContent = labels ? 'BOOTH MATCH' : mode === 'cpu' ? 'VS CPU' : mode === 'training' ? 'TRAINING COMBO' : '2 PLAYERS';
    this.render();
  }

  clearTimers() {
    clearTimeout(this.readyTimer);
    this.readyTimer = null;
    this.shuffleUntil = 0;
  }

  setHint(isTouch) {
    let text;
    if (isTouch) text = this.mode === 'versus' ? 'P1 picks first, then P2' : 'Tap a fighter to lock in';
    else if (this.mode !== 'versus') text = 'A D W S choose · F lock in · G back';
    else text = 'P1: A D W S + F · P2: ← → ↑ ↓ + K · G / L to change';
    this.hint.textContent = text;
  }

  clickCard(index) {
    const s = this.state;
    let player = 0;
    if (this.mode === 'versus' && s.locked[0]) player = 1;
    if (s.locked[player]) return;
    setCursor(s, player, index);
    this.lock(player);
  }

  lock(player) {
    if (!lockIn(this.state, player)) return;
    this.sfx('confirm');
    if (this.mode !== 'versus') this.shuffleUntil = performance.now() + 650;
    this.render();
    this.checkReady();
  }

  tryUnlock(player) {
    if (!unlock(this.state, player)) return false;
    this.sfx('back');
    this.clearTimers();
    this.render();
    return true;
  }

  checkReady() {
    if (!isReady(this.state)) return;
    const delay = this.mode !== 'versus' ? 1150 : 700;
    this.readyTimer = setTimeout(() => {
      this.readyTimer = null;
      if (isReady(this.state)) this.onReady([...this.state.picks]);
    }, delay);
  }

  /** Booth keyboard input. */
  handlePress({ player, action }) {
    if (this.mode !== 'versus') player = 0; // either key set drives P1 vs CPU / dummy
    if (action === 'escape') {
      this.onBack();
      return;
    }
    const moves = { left: [-1, 0], right: [1, 0], up: [0, -1], block: [0, 1] };
    if (moves[action]) {
      if (moveCursor(this.state, player, ...moves[action])) {
        this.sfx('move');
        this.render();
      }
    } else if (action === 'punch' || (action === 'enter' && player === 0)) {
      this.lock(player);
    } else if (action === 'kick') {
      if (!this.tryUnlock(player) && !this.state.locked[0] && !this.state.locked[1]) this.onBack();
    }
  }

  /** CPU cursor flickers across the grid before landing on its pick. */
  tick(now) {
    if (this.shuffleUntil && now < this.shuffleUntil) {
      const i = Math.floor(now / 70) % GRID_ORDER.length;
      this.renderCursor(1, i === GRID_ORDER.indexOf(RANDOM_ID) ? (i + 1) % GRID_ORDER.length : i, true);
    } else if (this.shuffleUntil) {
      this.shuffleUntil = 0;
      this.sfx('confirm');
      this.render();
    }
  }

  renderCursor(player, index, shuffling = false) {
    this.cards.forEach((c, i) => c.classList.toggle(`hover-p${player + 1}`, i === index));
    if (shuffling) this.renderPanel(player, GRID_ORDER[index], false);
  }

  renderPanel(player, id, locked) {
    const panel = this.panels[player];
    const img = panel.querySelector('img.portrait');
    const isRandom = id === RANDOM_ID;
    panel.classList.toggle('locked', locked);
    panel.classList.toggle('empty', false);
    const src = isRandom ? '' : portraitUrl(id);
    if (img.getAttribute('src') !== src) {
      if (src) img.setAttribute('src', src);
      else img.removeAttribute('src');
    }
    img.alt = isRandom ? '' : getFighterDef(id).name;
    panel.querySelector('.panel-name').textContent = isRandom ? '???' : getFighterDef(id).name;
    panel.querySelector('.panel-title').textContent = isRandom ? 'RANDOM PICK' : `${getFighterDef(id).title} · SKILL: ${getFighterDef(id).skill.name}`;
    const stats = panel.querySelector('.stats');
    if (isRandom) {
      stats.innerHTML = '';
      return;
    }
    const def = getFighterDef(id);
    stats.innerHTML = STAT_ROWS.map(([label, key, lo, hi]) => {
      const v = Math.max(0.12, Math.min(1, (def.stats[key] - lo) / (hi - lo)));
      return `<span>${label}</span><span class="stat-bar"><i style="width:${Math.round(v * 100)}%"></i></span>`;
    }).join('');
  }

  render() {
    const s = this.state;
    for (const player of [0, 1]) {
      const shownId = s.locked[player] ? s.picks[player] : hoveredId(s, player);
      const index = s.locked[player] ? GRID_ORDER.indexOf(s.picks[player]) : s.cursors[player];
      const hidden = this.mode !== 'versus' && player === 1 && !s.locked[1];
      if (hidden) {
        this.cards.forEach((c) => c.classList.remove('hover-p2'));
        this.renderPanel(1, RANDOM_ID, false);
        this.panels[1].querySelector('.panel-title').textContent = 'LOCK IN TO REVEAL';
        this.panels[1].classList.add('empty');
        this.panels[1].classList.remove('locked');
        continue;
      }
      if (player === 1 && this.shuffleUntil) continue;
      this.renderCursor(player, index);
      this.renderPanel(player, shownId, s.locked[player]);
    }
  }
}
