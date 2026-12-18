// MIMI — fast white/grey cat: pink hair streak, wink, pink-cyan cropped jacket,
// black crop top, pink track pants, cyan sneakers, black fingerless gloves.
import { OUTLINE, circle, ellipse, happyEye, hurtEye, limb, line, paint, poly, sneaker, xEye } from '../draw-utils.js';
import { RIG } from '../pose.js';

const C = {
  fur: '#f7f5fb',
  furShade: '#c8c1d8',
  pink: '#ff3ea5',
  pinkDark: '#c4207c',
  cyan: '#28dcff',
  black: '#1b1a2c',
  eye: '#ff9a1a',
  nose: '#ff7fb5',
};

function tail(ctx, p) {
  const h = p.hip;
  const w = p.tail * 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(h.x - 6, h.y);
  ctx.bezierCurveTo(h.x - 30, h.y + 6, h.x - 34, h.y - 20 + w, h.x - 22 + w * 0.5, h.y - 36 + w);
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.strokeStyle = paint(C.fur);
  ctx.lineWidth = 5;
  ctx.stroke();
}

function leg(ctx, hip, foot) {
  const knee = limb(ctx, hip, foot, RIG.legSeg, { x: 1, y: 0.1 }, 12, C.pink);
  line(ctx, [[hip.x - 3, hip.y], [knee.x - 3, knee.y], [foot.x - 2, foot.y - 6]], C.cyan, 2);
  sneaker(ctx, foot, { body: C.cyan, sole: '#ffffff', lace: C.pink, length: 19, height: 9 });
}

function arm(ctx, shoulder, hand, front) {
  const elbow = limb(ctx, shoulder, hand, RIG.armSeg, { x: -0.3, y: 1 }, 8.5, C.pink, C.fur);
  line(ctx, [[shoulder.x, shoulder.y + 1], [elbow.x, elbow.y + 1]], C.cyan, 2);
  circle(ctx, hand.x, hand.y, front ? 6.5 : 6, C.black);
  ellipse(ctx, hand.x + 3, hand.y - 2, 2.6, 2, C.fur, null);
}

function torso(ctx, p) {
  const h = p.hip;
  const s = p.shoulder;
  // belly fur + black crop top
  poly(ctx, [[h.x - 10, h.y + 3], [h.x + 10, h.y + 3], [s.x + 9, s.y + 14], [s.x - 9, s.y + 14]], C.fur);
  poly(ctx, [[s.x - 11, s.y + 15], [s.x + 11, s.y + 15], [s.x + 11, s.y + 2], [s.x - 11, s.y + 2]], C.black);
  // open cropped jacket (pink with cyan trim)
  poly(ctx, [[s.x - 13, s.y + 18], [s.x - 4, s.y + 16], [s.x - 3, s.y], [s.x - 13, s.y + 1]], C.pink);
  poly(ctx, [[s.x + 13, s.y + 18], [s.x + 5, s.y + 16], [s.x + 4, s.y], [s.x + 13, s.y + 1]], C.pink);
  line(ctx, [[s.x - 4, s.y + 1], [s.x - 4, s.y + 16]], C.cyan, 2);
  line(ctx, [[s.x + 5, s.y + 1], [s.x + 5, s.y + 16]], C.cyan, 2);
  // waistband
  poly(ctx, [[h.x - 11, h.y + 4], [h.x + 11, h.y + 4], [h.x + 11, h.y - 1], [h.x - 11, h.y - 1]], C.pinkDark);
}

function head(ctx, p) {
  const H = p.head;
  ctx.save();
  ctx.translate(H.x, H.y + 3);
  ctx.rotate(p.headRot);
  // ears
  poly(ctx, [[-20, -6], [-21, -36], [-4, -18]], C.fur);
  poly(ctx, [[-17, -11], [-18, -29], [-8, -18]], C.nose, null);
  poly(ctx, [[5, -18], [22, -36], [22, -5]], C.fur);
  poly(ctx, [[9, -17], [19, -29], [19, -10]], C.nose, null);
  // head
  ellipse(ctx, 0, 0, 23, 20, C.fur);
  ellipse(ctx, 4, 9, 13, 8, '#ffffff', null);
  // pink hair streak
  poly(ctx, [[-6, -20], [6, -28], [12, -19], [4, -12], [-2, -16]], C.pink);
  // eyes: wink + orange eye
  if (p.expr === 'hurt') {
    hurtEye(ctx, -6, 0, 7, 1);
    hurtEye(ctx, 12, 0, 7, -1);
  } else if (p.expr === 'ko') {
    xEye(ctx, -6, 0, 7);
    xEye(ctx, 12, 0, 7);
  } else if (p.expr === 'happy') {
    happyEye(ctx, -6, 0, 8);
    happyEye(ctx, 12, 0, 8);
  } else {
    happyEye(ctx, -6, 0, 8); // the wink
    ellipse(ctx, 12, -1, 4.6, 5.4, C.eye);
    ellipse(ctx, 13, -1, 1.4, 4, OUTLINE, null);
    circle(ctx, 11, -3, 1.2, '#ffffff', null);
    line(ctx, [[7, -8], [17, -6]], OUTLINE, 1.8);
  }
  // nose, mouth, fang
  poly(ctx, [[2, 5], [7, 5], [4.5, 8]], C.nose, OUTLINE, 1);
  const open = p.mouth;
  if (open > 0.5) {
    ellipse(ctx, 5, 12, 4, 3 * open, '#6a0f30', OUTLINE, 0, 1.2);
  } else {
    line(ctx, [[0, 10], [2.5, 12], [4.5, 10], [6.5, 12], [9, 10]], OUTLINE, 1.4);
  }
  poly(ctx, [[6.5, 11], [8.5, 11], [7.5, 14]], '#ffffff', null);
  // whiskers
  line(ctx, [[16, 7], [26, 5]], OUTLINE, 1);
  line(ctx, [[16, 10], [26, 11]], OUTLINE, 1);
  line(ctx, [[-10, 8], [-20, 6]], OUTLINE, 1);
  ctx.restore();
}

export function drawMimi(ctx, p) {
  tail(ctx, p);
  arm(ctx, p.shoulderB, p.handB, false);
  leg(ctx, p.hipB, p.footB);
  leg(ctx, p.hipF, p.footF);
  torso(ctx, p);
  head(ctx, p);
  arm(ctx, p.shoulderF, p.handF, true);
}
