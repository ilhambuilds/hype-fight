// Entry point. Waits briefly for Bash.js (optional) and starts the game.
import { App } from './game/app.js';
import { ROSTER } from './core/roster.js';
import { preloadSprites } from './render/sprite-fighter.js';
import { preloadFrames } from './render/frame-fighter.js';
import { registerOffline } from './offline.js';

preloadSprites(ROSTER.map((f) => f.id));
preloadFrames(ROSTER.map((f) => f.id));

async function boot() {
  try {
    if (window.bash?.ready) await Promise.race([window.bash.ready, new Promise((r) => setTimeout(r, 800))]);
  } catch {
    /* the game works without Bash */
  }
  const app = new App(document);
  app.start();
  window.hypeFight = app;
  // window.hypeFight is handy for debugging in devtools
}

window.addEventListener('load', () => registerOffline());
boot().catch((err) => console.error('HYPE FIGHT failed to start', err));
