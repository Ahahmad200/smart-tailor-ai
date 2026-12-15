// sleeve-pattern-engine.js — one-piece set-in sleeve, drafted so the sleeve-cap length equals
// the measured armhole length plus the fit's cap ease (solved numerically, not assumed).

import { P, L, C, pathLength, bisect, pointAtLength, splitCubic, reverseSegs, cubicAt } from './geometry.js?v=0.5.0';
import { tAtX } from './common-drafting.js?v=0.5.0';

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


// ---------------------------------------------------------------------------------------------
// Two-piece tailored sleeve (jackets, coats).
// The one-piece sleeve is "unrolled" and cut into a TOP sleeve (outer arm) and an UNDER sleeve
// (inner arm). The under sleeve is the two strips next to the underarm seam joined back-to-back, so
// its cap edge dips in the middle — the classic shape. Circumference is preserved at every level.
// ---------------------------------------------------------------------------------------------
const mapCubic = (c, f) => C(f(c.a), f(c.c1), f(c.c2), f(c.b));

export function draftTwoPieceSleeve(i) {
  const W = i.bicep + i.bicepEase, b = W / 2;
  const target = i.armholeLength + i.capEase;
  const CH = bisect((h) => capLen(b, h) - target, 1, 30);
  const reachable = capLen(b, 1) <= target && capLen(b, 30) >= target;
  const [front, back] = capSegs(b, CH);
  // Share of the circumference that is top sleeve. Unless given, choose it so the under-sleeve cap rises
  // only ~32% of the cap height above the bicep line (a shallow, realistic under-sleeve cap).
  let r = i.splitRatio;
  if (r == null) {
    const yT = CH - 0.32 * CH;
    const tf0 = bisect((t) => cubicAt(front, t).y - yT, 0, 1), tb0 = bisect((t) => cubicAt(back, t).y - yT, 0, 1);
    r = Math.min(0.85, Math.max(0.6, (-cubicAt(front, tf0).x / b + cubicAt(back, tb0).x / b) / 2));
  }
  const hb = i.hemWidth / 2, yL = i.centreLength, yE = CH + (yL - CH) * 0.55;
  const eb = i.elbowWidth ? Math.min(b, Math.max(hb, i.elbowWidth / 2)) : (b + hb) / 2 + (b - hb) * 0.0;
  const hw = (y) => (y <= CH ? b : y <= yE ? b + (eb - b) * ((y - CH) / (yE - CH)) : eb + (hb - eb) * ((y - yE) / (yL - yE)));

  // cut the cap where it crosses x = ±r·b
  const tf = tAtX(front, -r * b), tb = tAtX(back, r * b);
  const [fStrip, fTop] = splitCubic(front, tf);     // fStrip: F -> split ; fTop: split -> crown
  const [bTop, bStrip] = splitCubic(back, tb);      // bTop: crown -> split ; bStrip: split -> B
  const yCf = fTop.a.y, yCb = bTop.b.y;
  const w = (1 - r) * b;

  // ----- top sleeve (centred on x = 0)
  // top-sleeve share narrows from r at the bicep to rh at the hem, so the under sleeve stays wide at the cuff
  const rh = i.splitRatioHem ?? 0.55;
  const sx = (y) => (y <= CH ? r * b : r * b + (rh * hb - r * b) * ((y - CH) / (yL - CH)));
  const topSeam = (sign, y0) => [L(P(sign * sx(CH), y0), P(sign * sx(CH), CH)), L(P(sign * sx(CH), CH), P(sign * sx(yE), yE)), L(P(sign * sx(yE), yE), P(sign * sx(yL), yL))];
  const topBack = topSeam(1, yCb);
  const topFront = reverseSegs(topSeam(-1, yCf));
  const top = {
    id: 'top-sleeve', name: 'Top sleeve', side: 'LEFT & RIGHT', qty: 'Cut 2 (one pair, mirror)', material: 'Self fabric',
    edges: [
      { name: 'cap-front', kind: 'seam', segs: [fTop] },
      { name: 'cap-back', kind: 'seam', segs: [bTop] },
      { name: 'seam-back', kind: 'seam', segs: topBack },
      { name: 'hem', kind: 'hem', segs: [L(P(sx(yL), yL), P(-sx(yL), yL))] },
      { name: 'seam-front', kind: 'seam', segs: topFront },
    ],
    notches: [
      { edge: 'cap-front', at: pathLength([fTop]), count: 1, label: 'crown' },
      { edge: 'cap-front', at: pathLength([fTop]) * 0.45, count: 1, label: 'F' },
      { edge: 'cap-back', at: pathLength([bTop]) * 0.55, count: 2, label: 'B' },
      { edge: 'seam-back', at: (CH - yCb) + (yE - CH) * 1.0, count: 1, label: 'elbow' },
    ],
    grain: { a: P(0, CH + 3), b: P(0, yL - 3) },
    marks: [
      { a: P(-sx(CH), CH), b: P(sx(CH), CH), label: 'bicep line', style: 'dash' },
      { a: P(-sx(yE), yE), b: P(sx(yE), yE), label: 'elbow line', style: 'dash' },
      { a: P(sx(yL) - 0.0, yL), b: P(sx(yL) - 0.0, yL - 10), label: 'vent 10 cm (back seam)', style: 'solid' },
    ],
    dims: [
      { a: P(-sx(CH), CH), b: P(sx(CH), CH), label: `Top width ${(2 * sx(CH)).toFixed(1)}`, off: -3 },
      { a: P(0, 0), b: P(0, CH), label: `Cap height ${CH.toFixed(1)}`, off: -3 },
      { a: P(sx(yL), yL), b: P(-sx(yL), yL), label: `Hem ${(2 * sx(yL)).toFixed(1)}`, off: 2.5 },
    ],
    notes: ['Top sleeve carries the cap ease: ease the cap between the notches when setting in.', 'Top sleeve seams are slightly longer than the under sleeve: ease them on from the elbow notch (elbow ease).'],
  };

  // ----- under sleeve (centred on the underarm seam, x' = 0)
  const ux = (y) => hw(y) - sx(y);
  const mapF = (p) => P(-p.x - b, p.y), mapB = (p) => P(b - p.x, p.y);   // strips -> under-sleeve frame
  // The two strips meet at a sharp point; real under sleeves have a rounded dip. Cut 3 cm off each end and
  // bridge the gap with a smooth cubic whose length equals what was removed (so cap length stays exact).
  const fM = mapCubic(fStrip, mapF);                       // runs centre -> split
  const bM = reverseSegs([mapCubic(bStrip, mapB)])[0];     // runs centre -> split (original ran split -> B)
  const tcut = (c) => bisect((t) => pathLength([splitCubic(c, t)[0]]) - 3.0, 0, 1);
  const [fa, fb] = splitCubic(fM, tcut(fM));            // fa: centre part (dropped), fb: kept
  const [ba, bb] = splitCubic(bM, tcut(bM));
  const Pf = fa.b, Pb = ba.b;
  const d1 = (() => { const v = P(fa.c2.x - Pf.x, fa.c2.y - Pf.y), l = Math.hypot(v.x, v.y) || 1; return P(v.x / l, v.y / l); })();
  const d2 = (() => { const v = P(Pb.x - ba.c2.x, Pb.y - ba.c2.y), l = Math.hypot(v.x, v.y) || 1; return P(v.x / l, v.y / l); })();
  const removed = pathLength([fa]) + pathLength([ba]);
  const bridgeAt = (k) => C(Pf, P(Pf.x + d1.x * k, Pf.y + d1.y * k), P(Pb.x - d2.x * k, Pb.y - d2.y * k), Pb);
  const kBr = bisect((k) => pathLength([bridgeAt(k)]) - removed, 0.05, 12);
  const bridge = bridgeAt(kBr);
  const capL = [...reverseSegs([fb])];                  // split(-w) -> Pf
  const capR = [bb];                                    // Pb -> split(+w)
  const underSeam = (sign, y0) => [L(P(sign * ux(CH), y0), P(sign * ux(CH), CH)), L(P(sign * ux(CH), CH), P(sign * ux(yE), yE)), L(P(sign * ux(yE), yE), P(sign * ux(yL), yL))];
  const under = {
    id: 'under-sleeve', name: 'Under sleeve', side: 'LEFT & RIGHT', qty: 'Cut 2 (one pair, mirror)', material: 'Self fabric',
    edges: [
      { name: 'cap', kind: 'seam', segs: [...capL, bridge, ...capR] },
      { name: 'seam-back', kind: 'seam', segs: underSeam(1, yCb) },
      { name: 'hem', kind: 'hem', segs: [L(P(ux(yL), yL), P(-ux(yL), yL))] },
      { name: 'seam-front', kind: 'seam', segs: reverseSegs(underSeam(-1, yCf)) },
    ],
    notches: [
      { edge: 'cap', at: pathLength(capL) + pathLength([bridge]) / 2, count: 1, label: 'underarm' },
      { edge: 'seam-back', at: (CH - yCb) + (yE - CH), count: 1, label: 'elbow' },
    ],
    grain: { a: P(0, CH + 3), b: P(0, yL - 3) },
    marks: [{ a: P(-ux(yE), yE), b: P(ux(yE), yE), label: 'elbow line', style: 'dash' }],
    dims: [
      { a: P(-ux(CH), CH + 0.0), b: P(ux(CH), CH + 0.0), label: `Under width ${(2 * ux(CH)).toFixed(1)}`, off: -3 },
      { a: P(ux(yL), yL), b: P(-ux(yL), yL), label: `Hem ${(2 * ux(yL)).toFixed(1)}`, off: 2.5 },
    ],
    notes: ['Under sleeve joins the top sleeve at both seams, then the armhole under the arm.'],
  };

  const capTop = pathLength([fTop]) + pathLength([bTop]);
  const capUnder = pathLength([...capL, bridge, ...capR]);
  const seamTopBack = pathLength(topBack), seamUnderBack = pathLength(underSeam(1, yCb));
  const seamTopFront = pathLength(topFront), seamUnderFront = pathLength(underSeam(-1, yCf));
  return {
    pieces: [top, under],
    info: { W, capHeight: CH, capTop, capUnder, capLength: capTop + capUnder, target, reachable, elbowWidth: 2 * eb, hemWidth: i.hemWidth, centreLength: yL,
      seamTopBack, seamUnderBack, seamTopFront, seamUnderFront, topWidth: 2 * r * b, underWidth: 2 * w, splitRatio: r, topHem: 2 * sx(yL), underHem: 2 * ux(yL) },
  };
}
