// Shared canvas helpers for the hand-drawn chibi fighters.
// Every fill/stroke goes through `paint()` so a whole fighter can be redrawn
// as a solid white silhouette for hit flashes (see setPaintOverride).

export const OUTLINE = '#0a0d2c';

let override = null;

/** While set, all fills use this color (used for the white hit flash). */
export function setPaintOverride(color) {
  override = color;
}

export function paint(color) {
  return override ?? color;
}

export function lineColor(color) {
  return override ?? color;
}

export function capsule(ctx, x1, y1, x2, y2, width, fill, outline = OUTLINE) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  if (outline) {
    ctx.strokeStyle = lineColor(outline);
    ctx.lineWidth = width + 4;
    ctx.stroke();
  }
  ctx.strokeStyle = paint(fill);
  ctx.lineWidth = width;
  ctx.stroke();
}

export function circle(ctx, x, y, r, fill, outline = OUTLINE, lw = 2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = paint(fill);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = lineColor(outline);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function ellipse(ctx, x, y, rx, ry, fill, outline = OUTLINE, rot = 0, lw = 2) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  ctx.fillStyle = paint(fill);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = lineColor(outline);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function poly(ctx, pts, fill, outline = OUTLINE, lw = 2) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  ctx.fillStyle = paint(fill);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = lineColor(outline);
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

export function roundRect(ctx, x, y, w, h, r, fill, outline = OUTLINE, lw = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = paint(fill);
  ctx.fill();
  if (outline) {
    ctx.strokeStyle = lineColor(outline);
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function line(ctx, pts, color, width = 2) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = lineColor(color);
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

/**
 * Two-segment limb from a to b. Bends at a joint (elbow/knee) when the
 * target is closer than full length; stretches straight (rubber-hose) otherwise.
 * bend: preferred joint direction vector, e.g. {x:1,y:0} knees forward,
 * {x:-0.3,y:1} elbows down.
 * Returns the joint point.
 */
export function limbJoint(a, b, segLen, bend) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy) || 0.001;
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  if (d >= segLen * 2) return mid;
  const h = Math.sqrt(segLen * segLen - (d / 2) * (d / 2));
  // perpendicular to a->b
  let px = -dy / d;
  let py = dx / d;
  if (px * bend.x + py * bend.y < 0) {
    px = -px;
    py = -py;
  }
  return { x: mid.x + px * h, y: mid.y + py * h };
}

export function limb(ctx, a, b, segLen, bend, width, upper, lower = upper) {
  const j = limbJoint(a, b, segLen, bend);
  capsule(ctx, a.x, a.y, j.x, j.y, width, upper);
  capsule(ctx, j.x, j.y, b.x, b.y, width * 0.92, lower);
  // repaint the joint without outline to hide the seam
  ctx.beginPath();
  ctx.arc(j.x, j.y, width * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = paint(lower);
  ctx.fill();
  return j;
}

/** Closed "^" eye drawn as a chevron. */
export function happyEye(ctx, x, y, w, color = OUTLINE, lw = 2.6) {
  line(ctx, [[x - w / 2, y + w * 0.28], [x, y - w * 0.32], [x + w / 2, y + w * 0.28]], color, lw);
}

/** Squeezed "> <" eye for hurt frames. dir = +1 for '>' , -1 for '<'. */
export function hurtEye(ctx, x, y, w, dir, color = OUTLINE, lw = 2.4) {
  const s = (w / 2) * dir;
  line(ctx, [[x - s, y - w * 0.35], [x + s, y], [x - s, y + w * 0.35]], color, lw);
}

export function xEye(ctx, x, y, w, color = OUTLINE, lw = 2.4) {
  const h = w / 2;
  line(ctx, [[x - h, y - h], [x + h, y + h]], color, lw);
  line(ctx, [[x - h, y + h], [x + h, y - h]], color, lw);
}

/** Generic sneaker at foot point (sole on y). */
export function sneaker(ctx, foot, { body, sole = '#ffffff', lace, length = 20, height = 10, angle = 0 }) {
  ctx.save();
  ctx.translate(foot.x, foot.y);
  ctx.rotate(angle);
  roundRect(ctx, -length * 0.35, -height, length, height, [height * 0.5, height * 0.6, 3, 3], body);
  roundRect(ctx, -length * 0.35, -3.5, length + 1, 4, 2, sole);
  if (lace) {
    ctx.fillStyle = paint(lace);
    ctx.fillRect(length * 0.05, -height + 2, 3, 3);
    ctx.fillRect(length * 0.28, -height + 3, 3, 3);
  }
  ctx.restore();
}
