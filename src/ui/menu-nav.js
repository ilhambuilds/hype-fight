// Keyboard/booth navigation for a vertical list of buttons.
// P1 W/S (or A/D) + F, P2 arrows + K, Enter/Space also confirm.

export class MenuNav {
  constructor(container) {
    this.container = container;
    this.index = 0;
  }

  get buttons() {
    return [...this.container.querySelectorAll('button')].filter((b) => b.offsetParent !== null && !b.disabled);
  }

  reset() {
    this.index = 0;
    this.render(false);
  }

  render(show = true) {
    this.buttons.forEach((b, i) => b.classList.toggle('focused', show && i === this.index));
  }

  /** Returns true when the press was used. */
  handle({ action }) {
    const list = this.buttons;
    if (!list.length) return false;
    if (action === 'up' || action === 'left') {
      this.index = (this.index - 1 + list.length) % list.length;
      this.render();
      return 'move';
    }
    if (action === 'block' || action === 'right') {
      this.index = (this.index + 1) % list.length;
      this.render();
      return 'move';
    }
    if (action === 'punch' || action === 'enter' || action === 'space') {
      list[Math.min(this.index, list.length - 1)].click();
      return 'confirm';
    }
    return false;
  }
}
