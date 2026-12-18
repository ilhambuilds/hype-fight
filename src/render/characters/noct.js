// NOCT — cyan/white owl ninja: navy hood and gi, white owl mask with big cyan eyes,
// ear tufts, scarf, katana with pink grip on the back, bandaged arms and shins, claws.
import { OUTLINE, capsule, circle, ellipse, happyEye, hurtEye, limb, line, paint, poly, xEye } from '../draw-utils.js';
import { RIG } from '../pose.js';

const C = {
  navy: '#1e2868',
  navyDark: '#121845',
  cyan: '#39e3ff',
  white: '#eef5ff',
  silver: '#bfd0e8',
  pink: '#ff3ea5',
  wrap: '#e4e6f0',
    claw: '#2a2f55',
};

function katana(ctx, p) {
  const s = p.shoulderB;
  capsule(ctx, s.x + 10, s.y + 22, s.x - 12, s.y - 24, 4, C.navyDark);
  capsule(ctx, s.x - 12, s.y - 24, s.x - 18, s.y - 36, 4.5, C.pink);
  line(ctx, [[s.x - 15, s.y - 22], [s.x - 8, s.y - 27]], C.silver, 2.5);
}

function scarfTail(ctx, p) {
  const s = p.shoulder;
  const w = p.tail * 5;
  poly(ctx, [[s.x - 6, s.y - 2], [s.x - 30, s.y + 4 + w], [s.x - 34, s.y + 12 + w], [s.x - 6, s.y + 5]], C.navy);
  line(ctx, [[s.x - 30, s.y + 4 + w], [s.x - 34, s.y + 12 + w]], C.pink, 2);
}

function leg(ctx, hip, foot) {
  const knee = limb(ctx, hip, foot, RIG.legSeg, { x: 1, y: 0.1 }, 14, C.navy);
  // bandage wraps on the shin
  for (let i = 0.35; i < 0.9; i += 0.2) {
    const x = knee.x + (foot.x - knee.x) * i;
    const y = knee.y + (foot.y - knee.y) * i;
    line(ctx, [[x - 5, y - 1], [x + 5, y + 1]], C.wrap, 2.2);
  }
  // tabi shoe
  ctx.beginPath();
  ctx.ellipse(foot.x + 3, foot.y - 4, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = paint(C.navyDark);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();
  line(ctx, [[foot.x - 3, foot.y - 2], [foot.x + 10, foot.y - 2]], C.cyan, 1.6);
}

function arm(ctx, shoulder, hand, front) {
  const elbow = limb(ctx, shoulder, hand, RIG.armSeg, { x: -0.3, y: 1 }, 9, C.navy, C.wrap);
  line(ctx, [[elbow.x, elbow.y], [hand.x, hand.y]], C.silver, 1);
  circle(ctx, hand.x, hand.y, front ? 6.5 : 6, C.wrap);
  // claws
  for (let i = -1; i <= 1; i++) {
    poly(ctx, [[hand.x + 4, hand.y + i * 3.5 - 1.2], [hand.x + 10, hand.y + i * 4], [hand.x + 4, hand.y + i * 3.5 + 1.2]], C.claw, null);
  }
}

function torso(ctx, p) {
  const h = p.hip;
  const s = p.shoulder;
  poly(ctx, [[h.x - 14, h.y + 4], [h.x + 14, h.y + 4], [s.x + 14, s.y + 3], [s.x - 14, s.y + 3]], C.navy);
  // white chest fluff in the open gi, cyan trim
  poly(ctx, [[s.x - 7, s.y + 2], [s.x + 9, s.y + 2], [s.x + 4, s.y + 16], [s.x + 1, s.y + 12], [s.x - 2, s.y + 16]], C.white, null);
  line(ctx, [[s.x - 8, s.y + 2], [s.x + 1, s.y + 17]], C.cyan, 2);
  line(ctx, [[s.x + 10, s.y + 2], [s.x + 3, s.y + 17]], C.cyan, 2);
  // belt
  poly(ctx, [[h.x - 14, h.y + 1], [h.x + 14, h.y + 1], [h.x + 14, h.y - 5], [h.x - 14, h.y - 5]], C.cyan);
  // scarf wrap
  ctx.beginPath();
  ctx.ellipse(s.x + 1, s.y + 1, 15, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = paint(C.navyDark);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();
  line(ctx, [[s.x - 12, s.y + 4], [s.x + 14, s.y + 4]], C.pink, 1.6);
}

function head(ctx, p) {
  const H = p.head;
  ctx.save();
  ctx.translate(H.x, H.y + 3);
  ctx.rotate(p.headRot);
  // ear tufts
  poly(ctx, [[-16, -12], [-26, -38], [-4, -19]], C.white);
  poly(ctx, [[-15, -16], [-22, -32], [-8, -19]], C.cyan, null);
  poly(ctx, [[6, -19], [26, -38], [18, -10]], C.white);
  poly(ctx, [[9, -19], [23, -32], [16, -13]], C.cyan, null);
  // silver-white owl head with a cyan crown stripe
  ellipse(ctx, 0, 0, 24, 21, C.white);
  ctx.beginPath();
  ctx.moveTo(-18, -12);
  ctx.quadraticCurveTo(2, -26, 22, -12);
  ctx.quadraticCurveTo(14, -16, 6, -6);
  ctx.quadraticCurveTo(0, -16, -18, -12);
  ctx.closePath();
  ctx.fillStyle = paint(C.cyan);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // facial disc shading + cheek marks
  ellipse(ctx, 6, 4, 17, 12, C.silver, null);
  ellipse(ctx, 6, 3, 15, 10, C.white, null);
  line(ctx, [[-10, 6], [-6, 8]], C.cyan, 1.8);
  line(ctx, [[22, 6], [18, 8]], C.cyan, 1.8);
  // eyes
  if (p.expr === 'hurt') {
    hurtEye(ctx, -2, -2, 8, 1);
    hurtEye(ctx, 15, -2, 8, -1);
  } else if (p.expr === 'ko') {
    xEye(ctx, -2, -2, 8);
    xEye(ctx, 15, -2, 8);
  } else if (p.expr === 'happy') {
    happyEye(ctx, -2, -2, 9);
    happyEye(ctx, 15, -2, 9);
  } else {
    circle(ctx, -2, -2, 6, C.cyan);
    circle(ctx, 15, -2, 6, C.cyan);
    circle(ctx, -1, -2, 2.4, OUTLINE, null);
    circle(ctx, 16, -2, 2.4, OUTLINE, null);
    circle(ctx, -3, -4, 1.2, '#ffffff', null);
    circle(ctx, 14, -4, 1.2, '#ffffff', null);
    // stern brows
    line(ctx, [[-9, -10], [4, -6]], OUTLINE, 2.4);
    line(ctx, [[22, -10], [9, -6]], OUTLINE, 2.4);
  }
  // beak
  poly(ctx, [[2, 4], [13, 4], [7.5, 12]], C.silver, OUTLINE, 1.4);
  // navy scarf pulled up under the beak
  ctx.beginPath();
  ctx.ellipse(4, 17, 19, 7, 0, 0, Math.PI * 2);
  ctx.fillStyle = paint(C.navy);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

export function drawNoct(ctx, p) {
  katana(ctx, p);
  scarfTail(ctx, p);
  arm(ctx, p.shoulderB, p.handB, false);
  leg(ctx, p.hipB, p.footB);
  leg(ctx, p.hipF, p.footF);
  torso(ctx, p);
  head(ctx, p);
  arm(ctx, p.shoulderF, p.handF, true);
}
