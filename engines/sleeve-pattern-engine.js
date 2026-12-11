// sleeve-pattern-engine.js — one-piece set-in sleeve, drafted so the sleeve-cap length equals
// the measured armhole length plus the fit's cap ease (solved numerically, not assumed).

import { P, L, C, pathLength, bisect, pointAtLength } from './geometry.js';

function capSegs(b, CH) {
  const F = P(-b, CH), T = P(0, 0), B = P(b, CH);
  const front = C(F, P(-b * 0.74, CH * 0.58), P(-b * 0.38, CH * 0.02), T);
  const back = C(T, P(b * 0.36, CH * 0.02), P(b * 0.72, CH * 0.64), B);
  return [front, back];
}
const capLen = (b, CH) => capSegs(b, CH).reduce((a, s) => a + pathLength([s]), 0);

/**
 * @param {object} i  { bicep, bicepEase, capEase, armholeLength, armholeFront, armholeBack,
 *                      centreLength, hemWidth, label }
 */
export function draftSleeve(i) {
  const W = i.bicep + i.bicepEase;           // flat sleeve circumference at bicep line
  const b = W / 2;
  const target = i.armholeLength + i.capEase;
  const lo = 1, hi = 30;
  let CH = bisect((h) => capLen(b, h) - target, lo, hi);
  const reachable = capLen(b, lo) <= target && capLen(b, hi) >= target;
  const [front, back] = capSegs(b, CH);
  const hb = i.hemWidth / 2;
  const yL = i.centreLength;
  const F = P(-b, CH), B = P(b, CH);

  const yE = CH + (yL - CH) * 0.55;               // elbow line
  const eb = i.elbowWidth ? Math.min(b, Math.max(hb, i.elbowWidth / 2)) : null; // half flat width at elbow
  const backSeg = eb ? [L(B, P(eb, yE)), L(P(eb, yE), P(hb, yL))] : [L(B, P(hb, yL))];
  const frontSeg = eb ? [L(P(-hb, yL), P(-eb, yE)), L(P(-eb, yE), F)] : [L(P(-hb, yL), F)];
  const edges = [
    { name: 'cap-front', kind: 'seam', segs: [front] },
    { name: 'cap-back', kind: 'seam', segs: [back] },
    { name: 'seam-back', kind: 'seam', segs: backSeg },
    { name: 'hem', kind: 'hem', segs: [L(P(hb, yL), P(-hb, yL))] },
    { name: 'seam-front', kind: 'seam', segs: frontSeg },
  ];

  // notches: lower cap matches the armhole length exactly; all ease sits above the notches
  const dn = (v) => v * 0.4;
  const frontRev = pathLength([front]);
  const backLen = pathLength([back]);
  const notches = [
    { edge: 'cap-front', at: dn(i.armholeFront), count: 1, label: 'F' },
    { edge: 'cap-back', at: backLen - dn(i.armholeBack), count: 2, label: 'B' },
    { edge: 'cap-front', at: frontRev, count: 1, label: 'shoulder' },
  ];
  // elbow check
  const elbowWidth = eb ? eb * 2 : W + (i.hemWidth - W) * ((yE - CH) / (yL - CH));
  const slitX = hb * 0.5;

  const piece = {
    id: 'sleeve', name: i.label || 'Sleeve', side: 'LEFT & RIGHT', qty: 'Cut 2 (one pair, mirror)', material: 'Self fabric',
    edges, notches,
    grain: { a: P(0, CH + 2), b: P(0, yL - 2) },
    marks: [
      { a: P(-b, CH), b: P(b, CH), label: 'bicep line', style: 'dash' },
      ...(eb ? [{ a: P(-eb, yE), b: P(eb, yE), label: 'elbow line', style: 'dash' }] : []),
      { a: P(slitX, yL), b: P(slitX, yL - 9), label: 'placket slit 9 cm', style: 'solid' },
      { a: P(-hb + 3.2, yL - 0.1), b: P(-hb + 3.2, yL - 1.8), label: '', style: 'dash' },
      { a: P(-hb + 4.7, yL - 0.1), b: P(-hb + 4.7, yL - 1.8), label: '', style: 'dash' },
      { a: P(hb - 4.7, yL - 0.1), b: P(hb - 4.7, yL - 1.8), label: '', style: 'dash' },
      { a: P(hb - 3.2, yL - 0.1), b: P(hb - 3.2, yL - 1.8), label: '', style: 'dash' },
    ],
    dims: [
      { a: P(-b, CH), b: P(b, CH), label: `Bicep width ${W.toFixed(1)}`, off: -3.5 },
      { a: P(0, 0), b: P(0, CH), label: `Cap height ${CH.toFixed(1)}`, off: -3 },
      { a: P(hb, yL), b: P(-hb, yL), label: `Hem width ${i.hemWidth.toFixed(1)}`, off: 2.5 },
      { a: P(b + 0.0, 0), b: P(b + 0.0, yL), label: `Length ${yL.toFixed(1)}`, off: 6.5 },
    ],
    notes: ['Hem pleats: two pleats each side of the placket slit (marks at hem).', `Cap ease ${i.capEase.toFixed(1)} cm sits above the notches.`],
  };
  return {
    piece,
    info: { W, capHeight: CH, capLength: capLen(b, CH), target, reachable, elbowWidth, hemWidth: i.hemWidth, centreLength: yL,
      capFrontLength: frontRev, capBackLength: backLen },
  };
}
