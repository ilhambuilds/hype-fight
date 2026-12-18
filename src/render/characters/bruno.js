// BRUNO — dark blue bear wrestler: cyan tank top with paw print, cyan wristbands,
// navy pants with cyan stripes, cyan wrestling boots, determined brows.
import { OUTLINE, circle, ellipse, happyEye, hurtEye, limb, line, poly, roundRect, sneaker, xEye } from '../draw-utils.js';
import { RIG } from '../pose.js';

const C = {
  fur: '#25336f',
  furDark: '#151d4a',
  furLight: '#3a4a8f',
  muzzle: '#b38c66',
  cyan: '#2fd9f2',
  cyanDark: '#0e9fc2',
  pink: '#ff3ea5',
  white: '#f3fbff',
};

function leg(ctx, hip, foot) {
  const knee = limb(ctx, hip, foot, RIG.legSeg, { x: 1, y: 0.1 }, 15, C.fur);
  line(ctx, [[hip.x + 5, hip.y], [knee.x + 5, knee.y], [foot.x + 5, foot.y - 12]], C.cyan, 2.6);
  line(ctx, [[hip.x + 2, hip.y], [knee.x + 2, knee.y], [foot.x + 2, foot.y - 12]], C.pink, 1.2);
  // tall wrestling boot
  roundRect(ctx, foot.x - 7, foot.y - 17, 15, 12, 3, C.cyan);
  line(ctx, [[foot.x - 6, foot.y - 13], [foot.x + 7, foot.y - 13]], C.pink, 2);
  sneaker(ctx, foot, { body: C.cyan, sole: C.white, length: 22, height: 9 });
}

function arm(ctx, shoulder, hand, front) {
  limb(ctx, shoulder, hand, RIG.armSeg, { x: -0.3, y: 1 }, 13, C.fur);
  // wristband + big paw fist
  const dx = hand.x - shoulder.x;
  const dy = hand.y - shoulder.y;
  const d = Math.hypot(dx, dy) || 1;
  const wx = hand.x - (dx / d) * 7;
  const wy = hand.y - (dy / d) * 7;
  circle(ctx, wx, wy, 6.5, C.cyan);
  circle(ctx, hand.x, hand.y, front ? 9.5 : 9, C.fur);
  line(ctx, [[hand.x + 3, hand.y - 5], [hand.x + 6, hand.y + 1]], C.furDark, 1.6);
}

function torso(ctx, p) {
  const h = p.hip;
  const s = p.shoulder;
  // big furry body
  poly(ctx, [[h.x - 16, h.y + 4], [h.x + 16, h.y + 4], [s.x + 20, s.y + 2], [s.x + 10, s.y - 5], [s.x - 10, s.y - 5], [s.x - 20, s.y + 2]], C.fur);
  // cyan tank top
  poly(ctx, [[h.x - 15, h.y + 2], [h.x + 15, h.y + 2], [s.x + 14, s.y + 4], [s.x + 8, s.y - 3], [s.x + 4, s.y + 6], [s.x - 4, s.y + 6], [s.x - 8, s.y - 3], [s.x - 14, s.y + 4]], C.cyan);
  line(ctx, [[s.x - 8, s.y - 3], [s.x - 4, s.y + 6], [s.x + 4, s.y + 6], [s.x + 8, s.y - 3]], C.white, 1.8);
  // paw print
  const px = (s.x + h.x) / 2 + 1;
  const py = (s.y + h.y) / 2 + 2;
  ellipse(ctx, px, py + 2, 5.5, 4.5, C.white, null);
  circle(ctx, px - 6, py - 4, 2.2, C.white, null);
  circle(ctx, px - 2, py - 7, 2.2, C.white, null);
  circle(ctx, px + 3, py - 7, 2.2, C.white, null);
  circle(ctx, px + 7, py - 4, 2.2, C.white, null);
  // belt line
  poly(ctx, [[h.x - 16, h.y + 5], [h.x + 16, h.y + 5], [h.x + 16, h.y], [h.x - 16, h.y]], C.pink);
}

function head(ctx, p) {
  const H = p.head;
  ctx.save();
  ctx.translate(H.x, H.y + 4);
  ctx.rotate(p.headRot);
  // round ears
  circle(ctx, -17, -17, 8, C.fur);
  circle(ctx, -17, -17, 4, C.furLight, null);
  circle(ctx, 15, -19, 8, C.fur);
  circle(ctx, 15, -19, 4, C.furLight, null);
  // head
  ellipse(ctx, 0, 0, 24, 21, C.fur);
  // muzzle
  ellipse(ctx, 8, 8, 12, 9, C.muzzle);
  ellipse(ctx, 11, 3, 5, 3.5, OUTLINE, null);
  ellipse(ctx, 10, 2, 1.6, 1, '#6d7cc0', null);

  if (p.expr === 'hurt') {
    hurtEye(ctx, -6, -3, 7, 1, '#ffffff');
    hurtEye(ctx, 12, -4, 7, -1, '#ffffff');
  } else if (p.expr === 'ko') {
    xEye(ctx, -6, -3, 7, '#ffffff');
    xEye(ctx, 12, -4, 7, '#ffffff');
  } else if (p.expr === 'happy') {
    happyEye(ctx, -6, -3, 8, '#ffffff');
    happyEye(ctx, 12, -4, 8, '#ffffff');
  } else {
    circle(ctx, -6, -3, 3.2, '#ffffff', null);
    circle(ctx, 12, -4, 3.2, '#ffffff', null);
    circle(ctx, -5, -3, 1.7, OUTLINE, null);
    circle(ctx, 13, -4, 1.7, OUTLINE, null);
    // determined brows
    line(ctx, [[-12, -10], [-1, -6]], OUTLINE, 3);
    line(ctx, [[18, -11], [7, -7]], OUTLINE, 3);
  }
  // mouth
  if (p.mouth > 0.5) {
    ellipse(ctx, 8, 13, 4.5, 3 * p.mouth, '#5a1028', OUTLINE, 0, 1.2);
  } else {
    line(ctx, [[3, 14], [8, 12.5], [13, 14]], OUTLINE, 1.6);
  }
  ctx.restore();
}

export function drawBruno(ctx, p) {
  arm(ctx, p.shoulderB, p.handB, false);
  leg(ctx, p.hipB, p.footB);
  leg(ctx, p.hipF, p.footF);
  torso(ctx, p);
  head(ctx, p);
  arm(ctx, p.shoulderF, p.handF, true);
}
