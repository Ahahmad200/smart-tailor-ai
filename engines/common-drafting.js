// common-drafting.js — building blocks shared by several garment engines.
// Frame: cm, x to the right from centre back/front, y DOWN from the horizontal through the side-neck point (HPS).

import { P, C, cubicAt, pathLength, bisect, splitCubic } from './geometry.js?v=0.5.0';

export function minX(seg, n = 160) {
  let m = Infinity;
  for (let i = 0; i <= n; i++) m = Math.min(m, cubicAt(seg, i / n).x);
  return m;
}

/** Armhole curve from shoulder tip to underarm point whose innermost x lies at targetX. */
export function armholeCurve(tip, xc, yc, targetX, c2dx, c2dy, c1f) {
  const tgt = Math.min(targetX, tip.x - 0.3, xc - 2);
  const mk = (mx) => C(tip, P(mx, tip.y + c1f * (yc - tip.y)), P(xc - c2dx, yc - c2dy), P(xc, yc));
  const mx = bisect((v) => minX(mk(v)) - tgt, tgt - 10, tip.x + 3);
  return mk(mx);
}

/** Neckline: solve neck width NW so that back neck + front neck length equals T (half neck + ease). */
export function solveNeck(T) {
  const backNeckSeg = (nw) => C(P(0, 2), P(nw * 0.55, 2), P(nw * 0.9, 0.7), P(nw, 0));
  const frontNeckSeg = (nw) => { const fd = nw + 1; return C(P(nw, 0), P(nw * 0.88, fd * 0.5), P(nw * 0.4, fd), P(0, fd)); };
  const NW = bisect((nw) => pathLength([backNeckSeg(nw)]) + pathLength([frontNeckSeg(nw)]) - T, 3, 12);
  return { NW, FND: NW + 1, backNeck: backNeckSeg(NW), frontNeck: frontNeckSeg(NW) };
}

/** Smooth vertical-tangent path through points (used for side/centre seams). Returns cubic segments. */
export function smoothVertical(pts) {
  const segs = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], dy = (b.y - a.y) / 3;
    segs.push(C(a, P(a.x, a.y + dy), P(b.x, b.y - dy), b));
  }
  return segs;
}

/** t at which the first part of a cubic reaches arc length `len`. */
export function tAtLength(seg, len) {
  return bisect((t) => pathLength([splitCubic(seg, t)[0]]) - len, 0, 1);
}

/** parameter where a monotone-x cubic reaches x. */
export function tAtX(seg, x, lo = 0, hi = 1) {
  const inc = seg.b.x >= seg.a.x;
  return bisect((t) => (cubicAt(seg, t).x - x) * (inc ? 1 : -1), lo, hi);
}
