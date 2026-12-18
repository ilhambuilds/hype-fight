// Pure layout math: where the 960x540 stage sits on screen.
// Landscape and non-touch views show the whole stage ("contain"). Portrait
// touch fights use a dynamic camera instead: the HUD stays full-width in
// screen space while the arena zooms toward the fighters, so the spare
// portrait height becomes a bigger fight view above a real control deck
// rather than one small arena floating over blank space.

import { STAGE } from '../core/config.js';

export const TOUCH_STRIP = Object.freeze({ landscape: 104 });
export const PORTRAIT_TOUCH_STRIP = Object.freeze({ min: 240, max: 330 });
export const PORTRAIT_HINT_HEIGHT = 30;
export const PORTRAIT_HUD_HEIGHT = 96;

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
    // Keep enough deck for two stacked control sets on tall phones, but give
    // the camera viewport the rest of the middle instead of a 380px deck.
    strip = clamp(spare - 170, PORTRAIT_TOUCH_STRIP.min, PORTRAIT_TOUCH_STRIP.max);
  } else if (touch) {
    strip = TOUCH_STRIP.landscape;
  }

  const controlsTop = height - insets.bottom - strip;
  const availH = Math.max(1, controlsTop - top);

  // The unzoomed stage must fit horizontally; in landscape the part above
  // the floor must fit above the controls. Portrait touch fights zoom the
  // world inside viewportH, so their base scale stays the full-width scale.
  let scale = widthScale;
  if (touch && !portrait) scale = Math.min(scale, availH / (STAGE.floorY + 8));

  const w = STAGE.width * scale;
  const h = STAGE.height * scale;
  const x = left + (availW - w) / 2;
  const playH = touch && !portrait ? (STAGE.floorY + 8) * scale : h;
  const roomH = touch && !portrait ? availH : fullH;
  const y = portrait && touch
    ? top
    : top + Math.max(0, (roomH - playH) / 2);
  const viewportH = touch && portrait ? availH : h;

  return { x, y, w, h, scale, portrait, controlsTop, touch, strip, hintHeight, top, viewportH };
}

/**
 * Camera target for a portrait touch fight. Zoom is driven by fighter
 * separation (both fighters plus a safety margin stay in frame) and capped
 * so the arena top stays below the screen-space HUD while the floor rests
 * just above the control deck. Pure math, unit tested.
 */
export function portraitCameraTarget(layout, fighters) {
  const [a, b] = fighters;
  const separation = Math.abs(b.x - a.x);
  const desiredVisibleWidth = clamp(separation + 180, 500, STAGE.width);
  const floorScreenY = layout.controlsTop - 6;
  const hudBottom = layout.y + PORTRAIT_HUD_HEIGHT;
  const maxZoomByHeight = (floorScreenY - hudBottom) / (STAGE.floorY * layout.scale);
  const zoom = clamp(Math.min(STAGE.width / desiredVisibleWidth, maxZoomByHeight), 1, 1.7);
  const visibleWidth = STAGE.width / zoom;
  const cx = clamp((a.x + b.x) / 2, visibleWidth / 2, STAGE.width - visibleWidth / 2);
  const centerY = layout.y + layout.viewportH / 2;
  const cy = STAGE.floorY - (floorScreenY - centerY) / (layout.scale * zoom);
  return {
    zoom,
    cx,
    cy,
    visibleWidth,
    fighterScale: layout.scale * zoom,
    floorScreenY,
    arenaTopScreenY: centerY + (0 - cy) * layout.scale * zoom,
  };
}
