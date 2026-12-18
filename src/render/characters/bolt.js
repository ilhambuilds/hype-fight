// BOLT — cyan robot boxer: armored chest, big cyan gloves, visor helmet, antenna, navy joints.
import { OUTLINE, circle, ellipse, limb, line, paint, poly, roundRect, sneaker } from '../draw-utils.js';
import { RIG } from '../pose.js';

const C = {
  cyan: '#2fe4ff',
  cyanDark: '#0b97cc',
  navy: '#1d2b70',
  navyDark: '#111a48',
  pink: '#ff3ea5',
  white: '#e9fbff',
  visor: '#0b1235',
  glow: '#7ff4ff',
};

function leg(ctx, hip, foot) {
  const knee = limb(ctx, hip, foot, RIG.legSeg, { x: 1, y: 0.1 }, 13, C.navy, C.navy);
  // cyan shin armour with pink bands and a pink knee bolt
  const sx = (knee.x + foot.x) / 2;
  const sy = (knee.y + foot.y) / 2 - 3;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(Math.atan2(foot.y - knee.y, foot.x - knee.x) - Math.PI / 2);
  roundRect(ctx, -8, -9, 16, 17, 4, C.cyan);
  line(ctx, [[-7, -2], [7, -2]], C.pink, 2.2);
  line(ctx, [[-7, 3], [7, 3]], C.pink, 2.2);
  ctx.restore();
  circle(ctx, knee.x + 2, knee.y, 3.6, C.pink);
  sneaker(ctx, foot, { body: C.navy, sole: C.white, lace: C.pink, length: 23, height: 10 });
}

function arm(ctx, shoulder, hand, front) {
  limb(ctx, shoulder, hand, RIG.armSeg, { x: -0.3, y: 1 }, 8, C.navy, C.navyDark);
  circle(ctx, shoulder.x, shoulder.y, front ? 10 : 9, C.cyan);
  line(ctx, [[shoulder.x - 6, shoulder.y - 2], [shoulder.x + 6, shoulder.y - 4]], C.pink, 2);
  // big boxing glove
  const r = front ? 13 : 12;
  const ang = Math.atan2(hand.y - shoulder.y, hand.x - shoulder.x);
  const cx = hand.x - Math.cos(ang) * r * 0.85;
  const cy = hand.y - Math.sin(ang) * r * 0.85;
  ellipse(ctx, cx, cy, 6.5, 7.5, C.pink, OUTLINE, ang, 1.8); // pink cuff
  circle(ctx, hand.x, hand.y, r, C.cyan);
  line(ctx, [[hand.x - r * 0.5, hand.y + r * 0.55], [hand.x + r * 0.5, hand.y + r * 0.55]], C.cyanDark, 1.6);
  ellipse(ctx, hand.x + 2, hand.y - 4, 3.5, 2, C.white, null, -0.5);
  // lightning mark
  poly(ctx, [[hand.x + 1, hand.y - 6], [hand.x - 3, hand.y + 1], [hand.x + 1, hand.y + 1], [hand.x - 1, hand.y + 6], [hand.x + 5, hand.y - 1], [hand.x + 1, hand.y - 1]], C.white, null);
}

function torso(ctx, p) {
  const h = p.hip;
  const s = p.shoulder;
  // abdomen segments
  roundRect(ctx, h.x - 11, h.y - 12, 22, 16, 4, C.navy);
  line(ctx, [[h.x - 9, h.y - 5], [h.x + 9, h.y - 5]], C.navyDark, 2);
  // chest plate
  ctx.beginPath();
  ctx.moveTo(s.x - 18, s.y - 1);
  ctx.quadraticCurveTo(s.x, s.y - 8, s.x + 18, s.y - 1);
  ctx.lineTo(s.x + 14, s.y + 20);
  ctx.quadraticCurveTo(s.x, s.y + 26, s.x - 14, s.y + 20);
  ctx.closePath();
  ctx.fillStyle = paint(C.cyan);
  ctx.fill();
  ctx.strokeStyle = paint(OUTLINE);
  ctx.lineWidth = 2;
  ctx.stroke();
  line(ctx, [[s.x - 15, s.y + 9], [s.x + 15, s.y + 9]], C.pink, 2.6);
  line(ctx, [[s.x, s.y - 4], [s.x, s.y + 22]], C.cyanDark, 1.6);
  ellipse(ctx, s.x + 7, s.y + 2, 4, 2, C.white, null, -0.3);
  // belt
  roundRect(ctx, h.x - 13, h.y - 1, 26, 6, 2, C.cyanDark);
}

function head(ctx, p) {
  const H = p.head;
  ctx.save();
  ctx.translate(H.x, H.y + 2);
  ctx.rotate(p.headRot);
  // antenna
  line(ctx, [[-8, -18], [-12, -34]], OUTLINE, 3.5);
  line(ctx, [[-8, -18], [-12, -34]], C.navy, 1.8);
  circle(ctx, -12, -35, 3.4, C.pink);
  // helmet
  roundRect(ctx, -21, -21, 42, 40, 15, C.cyan);
  line(ctx, [[-6, -21], [-2, -2]], C.pink, 2.4);
  line(ctx, [[2, -21], [6, -2]], C.pink, 2.4);
  ellipse(ctx, -9, -15, 6, 2.5, C.white, null, -0.4);
  // ear disc / headset
  circle(ctx, -17, 2, 8, C.pink);
  circle(ctx, -17, 2, 3.4, C.navy, null);
  line(ctx, [[-17, -6], [-10, -20]], C.navy, 2.6);
  // visor
  roundRect(ctx, -6, -4, 28, 14, 6, C.visor);
  if (p.expr === 'ko') {
    line(ctx, [[2, -1], [8, 7]], C.pink, 2);
    line(ctx, [[2, 7], [8, -1]], C.pink, 2);
    line(ctx, [[12, -1], [18, 7]], C.pink, 2);
    line(ctx, [[12, 7], [18, -1]], C.pink, 2);
  } else if (p.expr === 'hurt') {
    line(ctx, [[1, 3], [5, 0], [9, 5], [13, 0], [17, 5], [20, 2]], C.pink, 2);
  } else if (p.expr === 'happy') {
    line(ctx, [[2, 5], [5, 1], [8, 5]], C.glow, 2);
    line(ctx, [[12, 5], [15, 1], [18, 5]], C.glow, 2);
  } else {
    roundRect(ctx, 1, 1, 18, 4, 2, C.glow, null);
  }
  // mouth grille
  roundRect(ctx, 2, 12, 15, 4, 1.5, C.navy, OUTLINE, 1.2);
  ctx.restore();
}

export function drawBolt(ctx, p) {
  arm(ctx, p.shoulderB, p.handB, false);
  leg(ctx, p.hipB, p.footB);
  leg(ctx, p.hipF, p.footF);
  torso(ctx, p);
  head(ctx, p);
  arm(ctx, p.shoulderF, p.handF, true);
}
