// Pure layout math: where the 960x540 stage sits on screen.
// The stage is always shown whole ("contain"), so fighters and the HUD are
// never cut off. On touch devices the controls take a strip at the bottom;
// only the floor apron below the fighters' feet may sit behind that strip.
// Portrait phones are width-bound, so the arena cannot grow taller without
// cropping the stage. Instead it is anchored under a compact rotate hint and
// the spare height becomes a real control deck under a clean dark surround,
// rather than one small arena floating in blank space.

import { STAGE } from '../core/config.js';

export const TOUCH_STRIP = Object.freeze({ landscape: 104 });
export const PORTRAIT_TOUCH_STRIP = Object.freeze({ min: 190, max: 380 });
export const PORTRAIT_HINT_HEIGHT = 30;

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * @param {{width:number,height:number,insets?:{top:number,right:number,bottom:number,left:number},
 *          touch?:boolean}} view
 */
export function computeStageLayout({ width, height, insets = { top: 0, right: 0, bottom: 0, left: 0 }, touch = false }) {
  const portrait = height > width;
  const hintHeight = portrait ? PORTRAIT_HINT_HEIGHT : 0;
  const top = insets.top + hintHeight;
  const left = insets.left;
  const availW = Math.max(1, width - insets.left - insets.right);
  const fullH = Math.max(1, height - top - insets.bottom);
  const widthScale = Math.min(availW / STAGE.width, fullH / STAGE.height);

  let strip = 0;
  if (touch && portrait) {
    const stageH = STAGE.height * widthScale;
    const spare = height - insets.bottom - top - stageH;
    strip = clamp(spare - 24, PORTRAIT_TOUCH_STRIP.min, PORTRAIT_TOUCH_STRIP.max);
  } else if (touch) {
    strip = TOUCH_STRIP.landscape;
  }

  const controlsTop = height - insets.bottom - strip;
  const availH = Math.max(1, controlsTop - top);

  // Stage must fit horizontally; the part above the floor must fit above the
  // controls; the full stage must fit in the screen.
  let scale = widthScale;
  if (touch) scale = Math.min(scale, availH / (STAGE.floorY + 8));

  const w = STAGE.width * scale;
  const h = STAGE.height * scale;
  const x = left + (availW - w) / 2;
  const playH = touch ? (STAGE.floorY + 8) * scale : h;
  const roomH = touch ? availH : fullH;
  const y = portrait && touch
    ? top + clamp(controlsTop - (top + playH), 0, 6)
    : top + Math.max(0, (roomH - playH) / 2);

  return { x, y, w, h, scale, portrait, controlsTop, touch, strip, hintHeight, top };
}
