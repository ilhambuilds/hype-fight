// FOXY — orange fox, pink cap with cyan brim, closed ^ eyes, cyan/pink tracksuit, cyan shoes.
import {
  OUTLINE, capsule, circle, ellipse, happyEye, hurtEye, limb, limbJoint, line, paint, poly, sneaker, xEye,
} from '../draw-utils.js';
import { RIG } from '../pose.js';

const C = {
  orange: '#ff8a1e',
  orangeDark: '#e0620c',
  white: '#fff7ef',
  pink: '#ff3ea5',
  pinkDark: '#c4207c',
  cyan: '#28dcff',
  cyanDark: '#0e9fd4',
  mouth: '#6a0f30',
  tongue: '#ff6f9e',
};

function tail(ctx, p) {
  const h = p.hip;
  const w = p.tail * 4;
  ctx.beginPath();
  ctx.moveTo(h.x - 6, h.y - 2);
  ctx.quadraticCurveTo(h.x - 38, h.y + 2 + w, h.x - 40, h.y - 30 + w);
  ctx.quadraticCurveTo(h.x - 22, h.y - 22, h.x - 4, h.y + 6);
  ctx.closePath();
  ctx.fillStyle = paint(C.orange);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();
  ellipse(ctx, h.x - 38, h.y - 27 + w, 6, 7, C.white, OUTLINE, 0.4);
}

function leg(ctx, hip, foot) {
  const knee = limb(ctx, hip, foot, RIG.legSeg, { x: 1, y: 0.1 }, 12, C.pink);
  line(ctx, [[hip.x + 3, hip.y], [knee.x + 3, knee.y], [foot.x + 3, foot.y - 6]], C.cyan, 2.2);
  sneaker(ctx, foot, { body: C.cyan, sole: C.white, lace: C.pink, length: 20, height: 10 });
}

function arm(ctx, shoulder, hand, front) {
  const elbow = limb(ctx, shoulder, hand, RIG.armSeg, { x: -0.3, y: 1 }, 10, C.cyan);
  line(ctx, [[shoulder.x, shoulder.y - 2], [elbow.x, elbow.y - 2]], C.pink, 2.4);
  const j = limbJoint(elbow, hand, 6, { x: 0, y: 1 });
  circle(ctx, j.x, j.y, 4.6, C.pink, null);
  circle(ctx, hand.x, hand.y, front ? 7 : 6.5, C.orange);
  line(ctx, [[hand.x + 2, hand.y - 3], [hand.x + 4, hand.y + 2]], C.orangeDark, 1.4);
}

function torso(ctx, p) {
  const h = p.hip;
  const s = p.shoulder;
  poly(ctx, [[h.x - 13, h.y + 4], [h.x + 13, h.y + 4], [s.x + 14, s.y + 3], [s.x + 8, s.y - 1], [s.x - 8, s.y - 1], [s.x - 14, s.y + 3]], C.cyan);
  // pink side panel and hem
  poly(ctx, [[h.x + 7, h.y + 3], [h.x + 13, h.y + 3], [s.x + 14, s.y + 4], [s.x + 9, s.y + 4]], C.pink, null);
  poly(ctx, [[h.x - 13, h.y + 4], [h.x + 13, h.y + 4], [h.x + 13, h.y - 1], [h.x - 13, h.y - 1]], C.pink, OUTLINE);
  // white chest fur V + zipper
  poly(ctx, [[s.x - 6, s.y], [s.x + 9, s.y], [s.x + 2, s.y + 13]], C.white, null);
  line(ctx, [[s.x + 2, s.y + 13], [h.x + 2, h.y - 1]], C.white, 1.6);
  // pink collar
  capsule(ctx, s.x - 7, s.y, s.x + 9, s.y, 3.5, C.pink, null);
}

function head(ctx, p) {
  const H = p.head;
  ctx.save();
  ctx.translate(H.x, H.y);
  ctx.rotate(p.headRot);

  // ears (behind cap and head)
  poly(ctx, [[-21, -8], [-28, -42], [-6, -20]], C.orange);
  poly(ctx, [[-19, -13], [-24, -35], [-11, -19]], C.white, null);
  poly(ctx, [[7, -20], [26, -42], [25, -8]], C.orange);
  poly(ctx, [[11, -19], [24, -36], [22, -12]], C.white, null);

  // head base
  ellipse(ctx, 0, 0, 25, 22, C.orange);
  // white muzzle / cheek fluff with points
  ctx.beginPath();
  ctx.moveTo(-23, 2);
  ctx.lineTo(-31, 13);
  ctx.quadraticCurveTo(-18, 22, 2, 22);
  ctx.quadraticCurveTo(22, 22, 33, 12);
  ctx.lineTo(24, 3);
  ctx.quadraticCurveTo(14, 7, 6, 1);
  ctx.quadraticCurveTo(-6, 9, -23, 2);
  ctx.closePath();
  ctx.fillStyle = paint(C.white);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();

  // cap: pink dome + cyan brim + button
  ctx.beginPath();
  ctx.ellipse(1, -11, 23, 17, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fillStyle = paint(C.pink);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.stroke();
  line(ctx, [[-4, -26], [-8, -12]], C.pinkDark, 1.6);
  line(ctx, [[8, -26], [12, -12]], C.pinkDark, 1.6);
  poly(ctx, [[-21, -12], [24, -12], [24, -9], [-21, -9]], C.cyan, OUTLINE, 1.5);
  ctx.beginPath();
  ctx.moveTo(12, -12);
  ctx.quadraticCurveTo(30, -15, 38, -9);
  ctx.quadraticCurveTo(28, -5, 12, -7);
  ctx.closePath();
  ctx.fillStyle = paint(C.cyan);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.stroke();
  circle(ctx, 1, -28, 2.6, C.pinkDark, OUTLINE, 1.2);

  // eyes — always closed, smiling ^ except hurt / KO
  if (p.expr === 'hurt') {
    hurtEye(ctx, -6, -1, 8, 1);
    hurtEye(ctx, 13, -1, 8, -1);
  } else if (p.expr === 'ko') {
    xEye(ctx, -6, -1, 7);
    xEye(ctx, 13, -1, 7);
  } else {
    const w = p.expr === 'happy' ? 9 : 8;
    happyEye(ctx, -6, -1, w);
    happyEye(ctx, 13, -1, w);
  }
  // blush
  ellipse(ctx, -15, 7, 4, 2.2, 'rgba(255,90,150,0.55)', null);
  ellipse(ctx, 22, 7, 4, 2.2, 'rgba(255,90,150,0.55)', null);

  // nose
  ellipse(ctx, 4, 6, 3.6, 2.6, OUTLINE, null);

  // mouth
  const open = Math.max(0.75, p.mouth);
  ctx.beginPath();
  ctx.moveTo(-7, 9);
  ctx.quadraticCurveTo(4, 12, 15, 9);
  ctx.quadraticCurveTo(13, 10 + 10 * open, 4, 10 + 10 * open);
  ctx.quadraticCurveTo(-5, 10 + 10 * open, -7, 9);
  ctx.closePath();
  ctx.fillStyle = paint(C.mouth);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ellipse(ctx, 4, 10 + 7.5 * open, 5.5, 2.8 * open, C.tongue, null);

  ctx.restore();
}

export function drawFoxy(ctx, p) {
  tail(ctx, p);
  arm(ctx, p.shoulderB, p.handB, false);
  leg(ctx, p.hipB, p.footB);
  leg(ctx, p.hipF, p.footF);
  torso(ctx, p);
  head(ctx, p);
  arm(ctx, p.shoulderF, p.handF, true);
}
