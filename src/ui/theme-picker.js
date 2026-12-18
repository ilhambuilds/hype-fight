// Arena theme cards in the CHOOSE ARENA modal. Each card shows a live-rendered
// preview of the theme with two fighters, so readability can be judged at a glance.
import { Arena, THEME_LIST } from '../render/arena.js';
import { getFighterDef } from '../core/roster.js';
import { makeDisplayFighter } from '../render/fighter-renderer.js';
import { drawFrameFighter } from '../render/frame-fighter.js';
import { STAGE } from '../core/config.js';

export class ThemePicker {
  /** @param currentId () => id of the theme in use */
  constructor(doc, currentId) {
    this.doc = doc;
    this.currentId = currentId;
    this.grid = doc.getElementById('arena-grid');
    this.previewArena = null;
    this.cards = new Map();
    for (const t of THEME_LIST) {
      const b = doc.createElement('button');
      b.className = 'arena-pick';
      b.dataset.action = 'pick-arena';
      b.dataset.theme = t.id;
      b.innerHTML = `<canvas width="320" height="180"></canvas><span class="arena-pick-name">${t.name}</span><span class="arena-pick-tag">SELECTED</span>`;
      this.grid.appendChild(b);
      this.cards.set(t.id, b);
    }
  }

  render() {
    const now = this.currentId();
    for (const [id, b] of this.cards) b.classList.toggle('selected', id === now);
    this.drawPreviews();
  }

  drawPreviews() {
    const big = document.createElement('canvas');
    big.width = STAGE.width;
    big.height = STAGE.height;
    const ctx = big.getContext('2d');
    this.previewArena ??= new Arena();
    const foxy = makeDisplayFighter(getFighterDef('foxy'), 'idle', 1);
    const bolt = makeDisplayFighter(getFighterDef('bolt'), 'idle', -1);
    bolt.side = 1;
    for (const [id, card] of this.cards) {
      this.previewArena.setTheme(id);
      ctx.clearRect(0, 0, big.width, big.height);
      this.previewArena.draw(ctx, 240, 0.35, null);
      const fighters = [
        [foxy, 360],
        [bolt, 600],
      ];
      this.previewArena.drawReflections(ctx, (c) => fighters.forEach(([f, x]) => drawFrameFighter(c, f, x, STAGE.floorY, { time: 0 })));
      fighters.forEach(([f, x]) => drawFrameFighter(ctx, f, x, STAGE.floorY, { time: 0 }));
      const c = card.querySelector('canvas').getContext('2d');
      c.imageSmoothingEnabled = true;
      c.drawImage(big, 0, 0, 320, 180);
    }
  }
}
