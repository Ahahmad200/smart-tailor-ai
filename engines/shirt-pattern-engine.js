// shirt-pattern-engine.js — men's shirt block drafted from body measurements.
// Coordinates: cm, x to the right from centre back/front, y DOWN from the horizontal through the side-neck (HPS) point.
// DRAFT STATUS: formulas follow common proportional shirt drafting practice but have NOT yet been validated
// against sample garments. Do not treat as production-ready until tests/VALIDATION.md is signed off.

import { P, L, C, pathLength, splitCubic, tForY, reverseSegs, bisect, dist, arcSegs, polar, cubicAt } from './geometry.js?v=0.5.0';
import { validate, withDefaults, resolveEase, FIT_NAMES } from './measurement-engine.js?v=0.5.0';
import { draftSleeve } from './sleeve-pattern-engine.js?v=0.5.0';
import { armholeCurve } from './common-drafting.js?v=0.5.0';

const r1 = (v) => Math.round(v * 10) / 10;

const sideSeam = (xc, yAD, xw, yW, xh, yH, yHem) => [
  C(P(xc, yAD), P(xc, yAD + (yW - yAD) * 0.35), P(xw, yW - (yW - yAD) * 0.35), P(xw, yW)),
  C(P(xw, yW), P(xw, yW + (yH - yW) * 0.35), P(xh, yH - (yH - yW) * 0.35), P(xh, yH)),
  L(P(xh, yH), P(xh, yHem)),
];

export const SHIRT_DEFAULT_OPTIONS = {
  fit: 'regular', ease: {}, sa: 1.0, hemSa: 1.5,
  sleeveWidthAdjust: 0, lengthAdjust: 0, sleeveLengthAdjust: 0,
  pleat: 3.0, pocket: true, placketWidth: 4.0, cuffHeight: 6.0, standHeight: 3.2, leafHeight: 4.8, pointLength: 7.2,
};

export function draftMensShirt(raw, options = {}) {
  const v = validate('mens-shirt', raw);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const o = { ...SHIRT_DEFAULT_OPTIONS, ...options, ease: { ...(options.ease || {}) } };
  const { m, assumed } = withDefaults('mens-shirt', raw);
  const E = resolveEase(o.fit, o.ease);
  const warnings = [...v.warnings];
  const errors = [];

  // ---------- neckline: solve neck width so the neckline equals the collar-stand length ----------
  const T = (m.neck + E.neck) / 2; // half neck, stitched length CB -> CF
  const backNeckSeg = (nw) => C(P(0, 2), P(nw * 0.55, 2), P(nw * 0.9, 0.7), P(nw, 0));
  const frontNeckSeg = (nw) => { const fd = nw + 1; return C(P(nw, 0), P(nw * 0.88, fd * 0.5), P(nw * 0.4, fd), P(0, fd)); };
  const neckLen = (nw) => pathLength([backNeckSeg(nw)]) + pathLength([frontNeckSeg(nw)]);
  const NW = bisect((nw) => neckLen(nw) - T, 3, 12);
  const FND = NW + 1;
  const backNeck = backNeckSeg(NW), frontNeck = frontNeckSeg(NW);
  const HPS = P(NW, 0);
  if (NW < 5 || NW > 10) warnings.push(`Neck width came out at ${r1(NW)} cm — check the neck measurement.`);

  // ---------- shoulders ----------
  const xs = m.shoulderWidth / 2 + E.shoulder;
  const tipB = P(xs, m.shoulderSlope);
  const Lsh = dist(HPS, tipB);
  const fd = m.shoulderSlope + 1.0;
  if (xs - NW < 3 || Lsh <= fd) errors.push({ field: 'shoulderWidth', message: 'Shoulder width is too narrow for this neck — shoulder seam cannot be drafted.' });
  if (errors.length) return { ok: false, errors, warnings };
  const tipF = P(NW + Math.sqrt(Lsh * Lsh - fd * fd), fd);

  // ---------- body widths & lengths ----------
  const yAD = 2 + m.armholeDepth + E.armholeDepth;
  const Q = (m.chest + E.chest) / 4;
  const xB = Q + 1.0, xF = Q - 1.0;
  const Qw = (m.waist + E.waist) / 4, Qh = (m.hip + E.hip) / 4;
  const xBW = Math.min(xB, Qw + 1.0), xFW = Math.min(xF, Qw - 1.0);
  const xBH = Math.max(xBW, Qh + 1.0), xFH = Math.max(xFW, Qh - 1.0); // hem follows the hip (+ease): the shirt must pass over the seat
  const yW = 2 + m.backLength;
  const yHem = 2 + m.shirtLength + o.lengthAdjust;
  const yH = Math.min(yW + 20, yW + (yHem - yW) * 0.6);
  const tail = Math.min(5.5, (yHem - yH) * 0.5);
  const yHemSide = yHem - tail;
  if (yHem - yAD < 15) errors.push({ field: 'shirtLength', message: 'Shirt length is too short for this armhole depth.' });
  if (errors.length) return { ok: false, errors, warnings };

  // ---------- armholes ----------
  const armBack = armholeCurve(tipB, xB, yAD, m.backWidth / 2 + 1.0, 3.4, 1.9, 0.40);
  const armFront = armholeCurve(tipF, xF, yAD, m.frontChestWidth / 2 + 0.7, 3.0, 1.6, 0.42);
  const AHb = pathLength([armBack]), AHf = pathLength([armFront]);

  // ---------- yoke split ----------
  const yY = Math.max(2 + 8.0, tipB.y + 3);
  const tY = tForY(armBack, yY);
  const [armUpper, armLower] = splitCubic(armBack, tY);
  const xa = armUpper.b.x;
  const pl = o.pleat;
  const bs = o.placketWidth;

  const piece = (p) => ({ marks: [], dims: [], notches: [], buttons: [], buttonholes: [], notes: [], ...p });

  // ===== BACK YOKE =====
  const yoke = piece({
    id: 'back-yoke', name: 'Back yoke', side: 'BACK', qty: 'Cut 2 on fold (outer + lining)', material: 'Self fabric',
    edges: [
      { name: 'neck', kind: 'seam', segs: [backNeck] },
      { name: 'shoulder', kind: 'seam', segs: [L(HPS, tipB)] },
      { name: 'armhole', kind: 'seam', segs: [armUpper] },
      { name: 'yoke-seam', kind: 'seam', segs: [L(P(xa, yY), P(0, yY))] },
      { name: 'cb-fold', kind: 'fold', segs: [L(P(0, yY), P(0, 2))] },
    ],
    grain: { a: P(xa * 0.5, 4.2), b: P(xa * 0.5, yY - 1.2) },
    notches: [{ edge: 'yoke-seam', at: xa * 0.5, count: 1 }, { edge: 'shoulder', at: Lsh * 0.5, count: 1 }],
    dims: [
      { a: P(HPS.x, 0), b: tipB, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
      { a: P(0, 2), b: P(0, yY), label: `Depth at CB ${r1(yY - 2)}`, off: 3 },
      { a: P(0, yY), b: P(xa, yY), label: `Width ${r1(xa)}`, off: 2.5 },
    ],
    notes: ['Interface collar-stand side only if requested.'],
  });

  // ===== BACK BODY =====
  const wBack = xBH + pl;
  const hemBack = C(P(xBH, yHemSide), P(xBH - wBack * 0.15, yHemSide + tail * 0.45), P(-pl + wBack * 0.55, yHem), P(-pl, yHem));
  const ssBack = sideSeam(xB, yAD, xBW, yW, xBH, yH, yHemSide);
  const back = piece({
    id: 'back-body', name: 'Back', side: 'BACK', qty: 'Cut 1 on fold', material: 'Self fabric',
    edges: [
      { name: 'yoke-seam', kind: 'seam', segs: [L(P(-pl, yY), P(xa, yY))] },
      { name: 'armhole', kind: 'seam', segs: [armLower] },
      { name: 'side-seam', kind: 'seam', segs: ssBack },
      { name: 'hem', kind: 'hem', segs: [hemBack] },
      { name: 'cb-fold', kind: 'fold', segs: [L(P(-pl, yHem), P(-pl, yY))] },
    ],
    grain: { a: P(8, yY + 4), b: P(8, yHem - 10) },
    notches: [
      { edge: 'side-seam', at: pathLength([ssBack[0]]), count: 1, label: 'waist' },
      { edge: 'armhole', at: pathLength([armLower]) * 0.5, count: 2, label: 'B' },
      { edge: 'yoke-seam', at: pl + xa * 0.5, count: 1 },
    ],
    marks: [
      { a: P(-pl / 2, yY), b: P(-pl / 2, yHem - 1), label: 'pleat fold 1', style: 'dash' },
      { a: P(0, yY), b: P(0, yHem - 1), label: 'pleat fold 2 / CB', style: 'dash' },
      { a: P(-pl, yAD), b: P(xB, yAD), label: 'chest line', style: 'dash' },
      { a: P(-pl, yW), b: P(xBW, yW), label: 'waist', style: 'dash' },
      { a: P(-pl, yH), b: P(xBH, yH), label: 'hip', style: 'dash' },
    ],
    dims: [
      { a: P(0, yAD), b: P(xB, yAD), label: `½ back chest ${r1(xB)}`, off: -2.5 },
      { a: P(-pl, yY), b: P(-pl, yHem), label: `Length from yoke ${r1(yHem - yY)}`, off: 3 },
      { a: P(xBH, yH), b: P(-pl, yH), label: `Hip width ${r1(xBH + pl)}`, off: 2 },
    ],
    notes: [`Box pleat allowance ${pl} cm each side of fold. Yoke seam is ${pl} cm longer than the yoke — pleat takes it up.`],
  });

  // ===== FRONT =====
  const neckEdgeSegs = [L(P(-bs, FND), P(0, FND)), ...reverseSegs([frontNeck])];
  const hemFront = [C(P(xFH, yHemSide), P(xFH - xFH * 0.15, yHemSide + tail * 0.45), P(xFH * 0.55, yHem), P(0, yHem)), L(P(0, yHem), P(-bs, yHem))];
  const ssFront = sideSeam(xF, yAD, xFW, yW, xFH, yH, yHemSide);
  const yBtn0 = FND + 7.5;
  const nBtn = Math.max(3, Math.round((yHem - 12 - yBtn0) / 10) + 1);
  const btnStep = (yHem - 12 - yBtn0) / (nBtn - 1);
  const buttons = Array.from({ length: nBtn }, (_, i) => ({ p: P(-bs / 4, yBtn0 + i * btnStep), r: 0.55 }));
  const front = piece({
    id: 'front', name: 'Front', side: 'FRONT', qty: 'Cut 2 (mirror pair: left + right)', material: 'Self fabric',
    edges: [
      { name: 'neck', kind: 'seam', segs: neckEdgeSegs },
      { name: 'shoulder', kind: 'seam', segs: [L(HPS, tipF)] },
      { name: 'armhole', kind: 'seam', segs: [armFront] },
      { name: 'side-seam', kind: 'seam', segs: ssFront },
      { name: 'hem', kind: 'hem', segs: hemFront },
      { name: 'placket-edge', kind: 'edge', segs: [L(P(-bs, yHem), P(-bs, FND))] },
    ],
    grain: { a: P(8, yBtn0), b: P(8, yHem - 10) },
    notches: [
      { edge: 'side-seam', at: pathLength([ssFront[0]]), count: 1, label: 'waist' },
      { edge: 'armhole', at: pathLength([armFront]) * 0.55, count: 1, label: 'F' },
      { edge: 'shoulder', at: Lsh * 0.5, count: 1 },
      { edge: 'neck', at: bs, count: 1, label: 'CF' },
    ],
    marks: [
      { a: P(0, FND), b: P(0, yHem), label: 'CF (fold 2)', style: 'dash' },
      { a: P(-bs / 2, FND), b: P(-bs / 2, yHem), label: 'fold 1', style: 'dash' },
      { a: P(0, yAD), b: P(xF, yAD), label: 'chest line', style: 'dash' },
      { a: P(0, yW), b: P(xFW, yW), label: 'waist', style: 'dash' },
      { a: P(0, yH), b: P(xFH, yH), label: 'hip', style: 'dash' },
    ],
    buttons,
    dims: [
      { a: P(0, yAD), b: P(xF, yAD), label: `½ front chest ${r1(xF)}`, off: -2.5 },
      { a: P(HPS.x, 0), b: tipF, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
      { a: P(-bs, FND), b: P(-bs, yHem), label: `Length ${r1(yHem - FND)}`, off: -3 },
      { a: P(xFH, yH), b: P(0, yH), label: `Hip width ${r1(xFH)}`, off: 2 },
    ],
    notes: [`Grown-on button placket ${bs} cm: fold on fold 1, then on CF. ${nBtn} buttons (spacing ${r1(btnStep)} cm). Buttonholes on the LEFT front, buttons on the RIGHT front.`],
  });
  if (o.pocket) {
    const pw = 12.5, px0 = 3.5, py0 = yAD - 7.5;
    front.marks.push({ a: P(px0, py0), b: P(px0 + pw, py0), label: 'left-chest pocket (LEFT front only)', style: 'solid' });
    front.marks.push({ a: P(px0, py0), b: P(px0, py0 + 13), label: '', style: 'solid' });
    front.marks.push({ a: P(px0 + pw, py0), b: P(px0 + pw, py0 + 13), label: '', style: 'solid' });
    front.marks.push({ a: P(px0, py0 + 13), b: P(px0 + pw / 2, py0 + 14.6), label: '', style: 'solid' });
    front.marks.push({ a: P(px0 + pw, py0 + 13), b: P(px0 + pw / 2, py0 + 14.6), label: '', style: 'solid' });
  }

  // ===== SLEEVE =====
  const cuffLen = m.wrist + E.cuff;
  const pleatTake = 3.0;
  const sl = draftSleeve({
    bicep: m.bicep, bicepEase: E.bicep + o.sleeveWidthAdjust, capEase: E.capEase,
    armholeLength: AHb + AHf, armholeFront: AHf, armholeBack: AHb,
    centreLength: m.sleeveLength + o.sleeveLengthAdjust - o.cuffHeight + 1.5,
    hemWidth: cuffLen + pleatTake, label: 'Sleeve',
    elbowWidth: m.elbow ? m.elbow + E.bicep * 0.6 : null,
  });
  if (!sl.info.reachable) warnings.push('Sleeve cap could not be fitted to the armhole length exactly — check armhole measurements.');
  const ratio = sl.info.capHeight / (AHb + AHf);
  if (ratio < 0.2 || ratio > 0.42) warnings.push(`Sleeve cap height ratio ${r1(ratio * 100) / 100} is outside the usual shirt range 0.20–0.42.`);
  if (m.elbow && sl.info.elbowWidth < m.elbow + 4) warnings.push(`Sleeve is only ${r1(sl.info.elbowWidth)} cm around at the elbow; elbow is ${m.elbow} cm — arm may feel tight.`);
  if (sl.info.hemWidth > sl.info.W) warnings.push('Sleeve hem is wider than the bicep line — check wrist and bicep.');

  // ===== COLLAR STAND =====
  const overlap = 1.5, LB = (backNeckLen(backNeck) + pathLength([frontNeck])) + overlap;
  const hs = o.standHeight, delta = 1.0;
  const Rl = (LB * hs) / delta, Ru = Rl - hs;
  const phi = LB / Rl;
  const O = P(0, -Ru);
  const lowerArc = arcSegs(O, Rl, Math.PI / 2, Math.PI / 2 - phi);
  const upperArc = arcSegs(O, Ru, Math.PI / 2 - phi, Math.PI / 2);
  const eL = lowerArc[lowerArc.length - 1].b, eU = upperArc[0].a;
  const Lu = Ru * phi;
  const stand = piece({
    id: 'collar-stand', name: 'Collar stand', side: 'COLLAR', qty: 'Cut 2 on fold (outer + inner); interface 1', material: 'Self fabric + interfacing',
    edges: [
      { name: 'neck-seam', kind: 'seam', segs: lowerArc },
      { name: 'end', kind: 'seam', segs: [L(eL, eU)] },
      { name: 'collar-seam', kind: 'seam', segs: upperArc },
      { name: 'cb-fold', kind: 'fold', segs: [L(P(0, 0), P(0, hs))] },
    ],
    grain: { a: P(Math.min(6, LB * 0.3), hs * 0.5 + 0.0), b: P(Math.min(6, LB * 0.3) + 6, hs * 0.5 + 0.0) },
    notches: [
      { edge: 'neck-seam', at: pathLength([backNeck]), count: 1, label: 'shoulder' },
      { edge: 'neck-seam', at: LB - overlap, count: 1, label: 'CF' },
    ],
    buttons: [{ p: polar(O, Rl - hs / 2, Math.PI / 2 - phi + 1.0 / Rl), r: 0.5 }],
    dims: [
      { a: P(0, hs), b: lowerArc[lowerArc.length - 1].b, label: `Neck seam ${r1(LB)} (to CB)`, off: 2.5 },
      { a: P(0, 0), b: P(0, hs), label: `Height ${hs}`, off: -3 },
    ],
    notes: [`Neck seam = body neckline ${r1(LB - overlap)} cm + ${overlap} cm button overlap. Upper edge ${r1(Lu)} cm joins the collar leaf.`],
  });

  // ===== COLLAR LEAF =====
  const hl = o.leafHeight, phiL = 0.45, Rn = Lu / phiL, OL = P(0, -Rn);
  const neckArc = arcSegs(OL, Rn, Math.PI / 2, Math.PI / 2 - phiL);
  const En = neckArc[neckArc.length - 1].b;
  const u = P(Math.sin(phiL), Math.cos(phiL));
  const tip = P(En.x + u.x * o.pointLength, En.y + u.y * o.pointLength);
  const outer = C(tip, P(tip.x - 2.2, tip.y + 0.9), P(tip.x * 0.45, hl + 0.35), P(0, hl));
  const leaf = piece({
    id: 'collar-leaf', name: 'Collar (leaf)', side: 'COLLAR', qty: 'Cut 2 on fold (upper + under); interface under collar', material: 'Self fabric + interfacing',
    edges: [
      { name: 'neck-edge', kind: 'seam', segs: neckArc },
      { name: 'front-edge', kind: 'seam', segs: [L(En, tip)] },
      { name: 'outer-edge', kind: 'seam', segs: [outer] },
      { name: 'cb-fold', kind: 'fold', segs: [L(P(0, hl), P(0, 0))] },
    ],
    grain: { a: P(2, hl * 0.5), b: P(8, hl * 0.5) },
    notches: [{ edge: 'neck-edge', at: Lu * 0.5, count: 1, label: 'shoulder' }],
    dims: [
      { a: P(0, 0), b: P(0, hl), label: `CB height ${hl}`, off: -3 },
      { a: En, b: tip, label: `Point ${o.pointLength}`, off: 2 },
    ],
    notes: [`Neck edge ${r1(Lu)} cm = stand upper edge. Stitch with right sides together, turn, press.`],
  });

  // ===== CUFF =====
  const Wc = cuffLen + 2.2, Hc = o.cuffHeight * 2, rc = 1.8;
  const cuff = piece({
    id: 'cuff', name: 'Cuff', side: 'SLEEVE', qty: 'Cut 4 (2 outer + 2 under); interface 2', material: 'Self fabric + interfacing',
    edges: [
      { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(Wc - rc, 0))] },
      { name: 'end-top', kind: 'seam', segs: arcSegs(P(Wc - rc, rc), rc, -Math.PI / 2, 0) },
      { name: 'end', kind: 'seam', segs: [L(P(Wc, rc), P(Wc, Hc - rc))] },
      { name: 'end-bottom', kind: 'seam', segs: arcSegs(P(Wc - rc, Hc - rc), rc, 0, Math.PI / 2) },
      { name: 'bottom', kind: 'seam', segs: [L(P(Wc - rc, Hc), P(0, Hc))] },
      { name: 'start', kind: 'seam', segs: [L(P(0, Hc), P(0, 0))] },
    ],
    grain: { a: P(Wc * 0.3, 1.2), b: P(Wc * 0.3 + 7, 1.2) },
    marks: [{ a: P(0, o.cuffHeight), b: P(Wc, o.cuffHeight), label: 'fold line', style: 'dash' }],
    buttons: [{ p: P(Wc - 1.8, o.cuffHeight * 1.5), r: 0.5 }],
    buttonholes: [{ p: P(1.6, o.cuffHeight * 1.5), len: 1.3, vertical: false }],
    dims: [{ a: P(0, Hc), b: P(Wc, Hc), label: `Length ${r1(Wc)} (wrist ${m.wrist} + ease ${E.cuff} + overlap 2.2)`, off: 2.5 }, { a: P(0, 0), b: P(0, Hc), label: `Height ${Hc}`, off: -3 }],
  });

  // ===== SLEEVE PLACKET =====
  const plw = 3.4, pll = 16;
  const placket = piece({
    id: 'sleeve-placket', name: 'Sleeve placket', side: 'SLEEVE', qty: 'Cut 2 (one per sleeve)', material: 'Self fabric',
    edges: [
      { name: 'left', kind: 'seam', segs: [L(P(0, plw / 2), P(0, 0))] },
      { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(pll - 1.7, 0))] },
      { name: 'point-a', kind: 'seam', segs: [L(P(pll - 1.7, 0), P(pll, plw / 2))] },
      { name: 'point-b', kind: 'seam', segs: [L(P(pll, plw / 2), P(pll - 1.7, plw))] },
      { name: 'bottom', kind: 'seam', segs: [L(P(pll - 1.7, plw), P(0, plw))] },
      { name: 'left-b', kind: 'seam', segs: [L(P(0, plw), P(0, plw / 2))] },
    ],
    grain: { a: P(2, plw / 2), b: P(7, plw / 2) },
    marks: [{ a: P(1.2, 0), b: P(1.2, plw), label: '', style: 'dash' }],
    dims: [{ a: P(0, plw), b: P(pll, plw), label: `${pll}`, off: 2 }],
  });

  // ===== POCKET =====
  const pocket = o.pocket ? piece({
    id: 'pocket', name: 'Breast pocket', side: 'FRONT', qty: 'Cut 1', material: 'Self fabric',
    edges: [
      { name: 'top', kind: 'hem', sa: 3.0, segs: [L(P(0, 0), P(12.5, 0))] },
      { name: 'right', kind: 'seam', segs: [L(P(12.5, 0), P(12.5, 13)), L(P(12.5, 13), P(6.25, 14.6))] },
      { name: 'left', kind: 'seam', segs: [L(P(6.25, 14.6), P(0, 13)), L(P(0, 13), P(0, 0))] },
    ],
    grain: { a: P(6.25, 4), b: P(6.25, 11) },
    marks: [{ a: P(0, 3), b: P(12.5, 3), label: 'top hem fold line', style: 'dash' }],
    dims: [{ a: P(0, 0), b: P(12.5, 0), label: '12.5', off: -2 }, { a: P(0, 0), b: P(0, 13), label: '13 (14.6 to point)', off: -3 }],
  }) : null;

  const pieces = [yoke, back, front, sl.piece, cuff, stand, leaf, placket, ...(pocket ? [pocket] : [])];

  const checks = {
    chestGarment: 2 * (xB + xF), chestExpected: m.chest + E.chest,
    neckHalfActual: pathLength([backNeck]) + pathLength([frontNeck]), neckHalfTarget: T,
    capLength: sl.info.capLength, capTarget: sl.info.target, armholeTotal: AHb + AHf,
    shoulderBack: Lsh, shoulderFront: dist(HPS, tipF),
    cuffLength: cuffLen, standLower: LB, standUpper: Lu, leafNeck: pathLength(neckArc),
    yokeToBackWidthDiff: (pl + xa) - xa, NW, FND, hemBackHalf: wBack, hipHalfBack: xBH, hipHalfFront: xFH, waistHalfBack: xBW, waistHalfFront: xFW,
    sleeve: sl.info, yAD, yHem,
  };

  const checkList = [
    { label: 'Chest: pattern width = body + ease', actual: checks.chestGarment, expected: checks.chestExpected },
    { label: 'Neckline = (neck + ease) / 2', actual: checks.neckHalfActual, expected: checks.neckHalfTarget },
    { label: 'Front & back shoulder seams equal', actual: checks.shoulderFront, expected: checks.shoulderBack },
    { label: 'Sleeve cap = armhole + cap ease', actual: checks.capLength, expected: checks.capTarget },
    { label: 'Collar leaf neck edge = stand upper edge', actual: checks.leafNeck, expected: checks.standUpper },
  ];

  const summary = [
    ['Garment', "Men's shirt"], ['Fit', FIT_NAMES[o.fit] || o.fit],
    ['Chest', `${m.chest} (+${E.chest} ease) → garment ${r1(m.chest + E.chest)}`],
    ['Waist', `${m.waist} (+${E.waist}) ; Hip ${m.hip} (+${E.hip})`],
    ['Neck', `${m.neck} (+${E.neck}) ; neck width ${r1(NW)}, front depth ${r1(FND)}`],
    ['Shoulder', `${m.shoulderWidth} (+${E.shoulder}/side) ; slope ${m.shoulderSlope}`],
    ['Armhole', `depth ${m.armholeDepth} (+${E.armholeDepth}) ; length ${r1(AHb + AHf)}`],
    ['Sleeve', `length ${m.sleeveLength + o.sleeveLengthAdjust} ; bicep ${m.bicep} (+${r1(E.bicep + o.sleeveWidthAdjust)}) ; wrist ${m.wrist} (cuff +${E.cuff})`],
    ['Shirt length', `${r1(m.shirtLength + o.lengthAdjust)} from nape`],
    ['Seam / hem allowance', `${o.sa} cm / ${o.hemSa} cm`],
  ];

  return { ok: true, pieces, warnings, assumed, checks, checkList, summary, options: o, ease: E, measurements: m, errors: [] };
}

function backNeckLen(seg) { return pathLength([seg]); }
