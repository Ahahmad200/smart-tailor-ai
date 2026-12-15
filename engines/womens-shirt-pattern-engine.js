// womens-shirt-pattern-engine.js — women's shirt block (own block, not a relabelled men's shirt).
// Differences from the men's shirt: bust/waist/hip shaping (side seams + front waist dart), a BUST DART in the front
// side seam sized from bust − underbust, front side seam dropped below the dart, bust point from the shoulder-neck
// point and bust span, lighter ease, narrower shoulder/slope defaults, no back box pleat by default.
// Coordinates: cm, x to the right from centre back/front, y DOWN from the horizontal through the side-neck (HPS) point.
// DRAFT STATUS: constants (dart sizing 0.45 x (bust − underbust − 8), dart 5 cm below the armhole line, tip 3 cm short of
// the bust point, shaping split) follow common practice but are NOT yet validated on real garments. Make a toile first.

import { P, L, C, pathLength, splitCubic, tForY, reverseSegs, bisect, dist, arcSegs, polar, cubicAt, add, sub, mul, unit } from './geometry.js?v=0.5.0';
import { validate, withDefaults, resolveEase, FIT_NAMES, WOMENS_SHIRT_PRESETS } from './measurement-engine.js?v=0.5.0';
import { draftSleeve } from './sleeve-pattern-engine.js?v=0.5.0';
import { armholeCurve, smoothVertical } from './common-drafting.js?v=0.5.0';

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const WOMENS_SHIRT_DEFAULT_OPTIONS = {
  fit: 'regular', ease: {}, sa: 1.0, hemSa: 1.5,
  sleeveWidthAdjust: 0, lengthAdjust: 0, sleeveLengthAdjust: 0,
  pleat: 0, pocket: true, waistDart: true, bustDart: true, placketWidth: 4.0, cuffHeight: 6.0, standHeight: 3.2, leafHeight: 4.8, pointLength: 7.2,
};

export function draftWomensShirt(raw, options = {}) {
  const v = validate('womens-shirt', raw);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const o = { ...WOMENS_SHIRT_DEFAULT_OPTIONS, ...options, ease: { ...(options.ease || {}) } };
  const { m, assumed } = withDefaults('womens-shirt', raw);
  const E = resolveEase(o.fit, o.ease, WOMENS_SHIRT_PRESETS);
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
  const fd = m.shoulderSlope + 1.0;   // front shoulder drops 1 cm more than the back
  if (xs - NW < 3 || Lsh <= fd) errors.push({ field: 'shoulderWidth', message: 'Shoulder width is too narrow for this neck — shoulder seam cannot be drafted.' });
  if (errors.length) return { ok: false, errors, warnings };
  const tipF = P(NW + Math.sqrt(Lsh * Lsh - fd * fd), fd);

  // ---------- body widths & lengths ----------
  const yAD = 2 + m.armholeDepth + E.armholeDepth;
  const Q = (m.chest + E.chest) / 4;
  const xB = Q + 0.5, xF = Q - 0.5;                 // back / front quarter at the chest line
  const Hcg = xB + xF, Hw = (m.waist + E.waist) / 2, Hh = (m.hip + E.hip) / 2;
  const Ssup = Hcg - Hw;                             // waist suppression (per half garment)
  let fdw = o.waistDart ? clamp(0.25 * Ssup, 0, 5) : 0; if (fdw < 0.8) fdw = 0;   // front waist dart intake
  const dssw = -(Ssup - fdw) / 2;                   // side-seam shift at the waist, same for back AND front
  const dssh = (Hh - Hcg) / 2;                       // side-seam shift at the hip
  if (Math.abs(dssw) > 7 || Math.abs(dssh) > 8) warnings.push('Bust, waist and hip differ a lot — check the measurements; the side seams are strongly shaped.');
  const xBW = xB + dssw, xFW = xF + dssw, xBH = xB + dssh, xFH = xF + dssh;
  const yW = 2 + m.backLength;
  const yHem = 2 + m.shirtLength + o.lengthAdjust;
  const yH = Math.min(yW + 20, yW + (yHem - yW) * 0.6);
  const tail = Math.min(5.5, (yHem - yH) * 0.5);
  const yHemSide = yHem - tail;
  if (yHem - yAD < 15) errors.push({ field: 'shirtLength', message: 'Shirt length is too short for this armhole depth.' });
  if (yAD > yW - 5) errors.push({ field: 'armholeDepth', message: 'Armhole depth leaves no room above the waist.' });
  if (errors.length) return { ok: false, errors, warnings };
  const ssBack = smoothVertical([P(xB, yAD), P(xBW, yW), P(xBH, yH), P(xBH, yHemSide)]);
  const ssClosed = smoothVertical([P(xF, yAD), P(xFW, yW), P(xFH, yH), P(xFH, yHemSide)]);   // front side seam with the dart CLOSED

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
      ...(pl > 0 ? [{ a: P(-pl / 2, yY), b: P(-pl / 2, yHem - 1), label: 'pleat fold 1', style: 'dash' }, { a: P(0, yY), b: P(0, yHem - 1), label: 'pleat fold 2 / CB', style: 'dash' }] : []),
      { a: P(-pl, yAD), b: P(xB, yAD), label: 'chest line', style: 'dash' },
      { a: P(-pl, yW), b: P(xBW, yW), label: 'waist', style: 'dash' },
      { a: P(-pl, yH), b: P(xBH, yH), label: 'hip', style: 'dash' },
    ],
    dims: [
      { a: P(0, yAD), b: P(xB, yAD), label: `½ back chest ${r1(xB)}`, off: -2.5 },
      { a: P(-pl, yY), b: P(-pl, yHem), label: `Length from yoke ${r1(yHem - yY)}`, off: 3 },
      { a: P(xBH, yH), b: P(-pl, yH), label: `Hip width ${r1(xBH + pl)}`, off: 2 },
    ],
    notes: [pl > 0 ? `Box pleat allowance ${pl} cm each side of fold. Yoke seam is ${pl} cm longer than the yoke — pleat takes it up.` : 'Plain back (no pleat). Optional: add a back waist dart or shaping if the toile needs it.'],
  });

  // ===== FRONT (with bust dart in the side seam) =====
  const neckEdgeSegs = [L(P(-bs, FND), P(0, FND)), ...reverseSegs([frontNeck])];
  const Dcup = m.chest - m.underbust;                                  // bust − underbust
  const dIn = o.bustDart ? clamp((Dcup - 8) * 0.45, 0, 7) : 0;        // dart intake measured across the side seam
  const hasDart = dIn >= 0.3;
  const Ap = P(Math.min(m.bustSpan / 2, xF - 4), m.bustDepth);         // bust point
  const yU = yAD + 5;                                                  // dart starts 5 cm below the armhole line
  const tU = tForY(ssClosed[0], yU);
  const [ssUp, ssRest] = splitCubic(ssClosed[0], tU);
  const U = ssUp.b;
  const RU = dist(Ap, U);
  if (hasDart && RU < 8) warnings.push('Bust point is very close to the side seam — check bust span and chest.');
  const axis = unit(sub(Ap, U));
  const vdown = P(axis.y, -axis.x);                                    // unit vector perpendicular to the dart axis
  const vv = vdown.y >= 0 ? vdown : P(-vdown.x, -vdown.y);             // pointing DOWN the side seam
  const vec = hasDart ? mul(vv, dIn) : P(0, 0);                        // lower side seam is shifted by this vector
  const Lp = add(U, vec);
  const Tt = add(add(U, mul(vec, 0.5)), mul(axis, Math.max(2, RU - 3.0))); // dart tip, 3 cm short of the bust point, equidistant from both legs
  const vy = vec.y;                                                    // hem drop at the side
  const ssLow = smoothVertical([Lp, P(xFW, yW + vy), P(xFH, yH + vy), P(xFH, yHemSide + vy)]);
  const dartLegs = hasDart ? [{ name: 'dart-upper', kind: 'seam', sa: 0, segs: [L(U, Tt)] }, { name: 'dart-lower', kind: 'seam', sa: 0, segs: [L(Tt, Lp)] }] : [];
  const sideEdges = hasDart
    ? [{ name: 'side-seam-upper', kind: 'seam', segs: [ssUp] }, ...dartLegs, { name: 'side-seam', kind: 'seam', segs: ssLow }]
    : [{ name: 'side-seam', kind: 'seam', segs: ssClosed }];
  const Hs = hasDart ? ssLow[ssLow.length - 1].b : ssClosed[ssClosed.length - 1].b;
  const hemFront = [C(Hs, P(Hs.x - Hs.x * 0.15, Math.min(Hs.y + tail * 0.45, yHem)), P(Hs.x * 0.55, yHem), P(0, yHem)), L(P(0, yHem), P(-bs, yHem))];
  const yBtn0 = FND + 7.5;
  const nBtn = Math.max(3, Math.round((yHem - 12 - yBtn0) / 10) + 1);
  const btnStep = (yHem - 12 - yBtn0) / (nBtn - 1);
  const buttons = Array.from({ length: nBtn }, (_, i) => ({ p: P(-bs / 4, yBtn0 + i * btnStep), r: 0.55 }));
  const yDt = Ap.y + 4, yDb = yW + (yH - yW) * 0.8;                    // waist dart (fish-eye): top tip, widest at the waist, bottom tip
  const waistDartMarks = fdw > 0 ? [{ pts: [P(Ap.x, yDt), P(Ap.x - fdw / 2, yW), P(Ap.x, yDb), P(Ap.x + fdw / 2, yW), P(Ap.x, yDt)], label: `waist dart ${r1(fdw)}`, style: 'solid' }] : [];
  const bustMarks = [{ a: P(Ap.x - 0.8, Ap.y), b: P(Ap.x + 0.8, Ap.y), label: '', style: 'solid' }, { a: P(Ap.x, Ap.y - 0.8), b: P(Ap.x, Ap.y + 0.8), label: 'bust point', style: 'solid' }];
  const front = piece({
    id: 'front', name: 'Front', side: 'FRONT', qty: 'Cut 2 (mirror pair: left + right)', material: 'Self fabric',
    edges: [
      { name: 'neck', kind: 'seam', segs: neckEdgeSegs },
      { name: 'shoulder', kind: 'seam', segs: [L(HPS, tipF)] },
      { name: 'armhole', kind: 'seam', segs: [armFront] },
      ...sideEdges,
      { name: 'hem', kind: 'hem', segs: hemFront },
      { name: 'placket-edge', kind: 'edge', segs: [L(P(-bs, yHem), P(-bs, FND))] },
    ],
    grain: { a: P(Ap.x + 6, yBtn0), b: P(Ap.x + 6, yHem - 10) },
    notches: [
      { edge: hasDart ? 'side-seam' : 'side-seam', at: pathLength([hasDart ? ssLow[0] : ssClosed[0]]), count: 1, label: 'waist' },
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
      ...bustMarks, ...waistDartMarks,
    ],
    buttons,
    dims: [
      { a: P(0, yAD), b: P(xF, yAD), label: `½ front chest ${r1(xF)}`, off: -2.5 },
      { a: P(HPS.x, 0), b: tipF, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
      { a: P(-bs, FND), b: P(-bs, yHem), label: `Length ${r1(yHem - FND)}`, off: -3 },
      { a: P(xFH, yH + vy), b: P(0, yH + vy), label: `Hip width ${r1(xFH)}`, off: 2 },
    ],
    notes: [`Grown-on button placket ${bs} cm: fold on fold 1, then on CF. ${nBtn} buttons (spacing ${r1(btnStep)} cm). Buttonholes on the RIGHT front, buttons on the LEFT front (women's convention — swap if required).`,
      hasDart ? `Bust dart: intake ${r1(dIn)} cm in the side seam, pointing at the bust point (stop ${r1(3)} cm short). The side seam below the dart is ${r1(vy)} cm lower than the back — the dart takes it up.` : 'No bust dart (small bust-underbust difference).',
      fdw > 0 ? `Waist dart ${r1(fdw)} cm, centred under the bust point.` : 'No waist dart.'],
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
    waistGarment: 2 * (xBW + xFW - fdw), waistExpected: m.waist + E.waist, hipGarment: 2 * (xBH + xFH), hipExpected: m.hip + E.hip,
    sideSeamBack: pathLength(ssBack), sideSeamFront: hasDart ? pathLength([ssUp]) + pathLength(ssLow) : pathLength(ssClosed),
    dartIntake: hasDart ? dist(U, Lp) : 0, dartLegDiff: hasDart ? Math.abs(dist(U, Tt) - dist(Lp, Tt)) : 0, dIn, fdw, vy,
    neckHalfActual: pathLength([backNeck]) + pathLength([frontNeck]), neckHalfTarget: T,
    capLength: sl.info.capLength, capTarget: sl.info.target, armholeTotal: AHb + AHf,
    shoulderBack: Lsh, shoulderFront: dist(HPS, tipF),
    cuffLength: cuffLen, standLower: LB, standUpper: Lu, leafNeck: pathLength(neckArc),
    yokeToBackWidthDiff: (pl + xa) - xa, NW, FND, hemBackHalf: wBack, hipHalfBack: xBH, hipHalfFront: xFH, waistHalfBack: xBW, waistHalfFront: xFW,
    sleeve: sl.info, yAD, yHem,
  };

  const checkList = [
    { label: 'Chest: pattern width = body + ease', actual: checks.chestGarment, expected: checks.chestExpected },
    { label: 'Waist: back + front − waist dart = body + ease', actual: checks.waistGarment, expected: checks.waistExpected },
    { label: 'Hip: pattern width = body + ease', actual: checks.hipGarment, expected: checks.hipExpected },
    { label: 'Side seam: back = front (upper + below the bust dart, dart closed)', actual: checks.sideSeamFront, expected: checks.sideSeamBack, tol: 0.2 },
    ...(hasDart ? [{ label: 'Bust dart: both legs equal length', actual: checks.dartLegDiff, expected: 0, tol: 0.01 }, { label: 'Bust dart: opening = dart intake', actual: checks.dartIntake, expected: dIn, tol: 0.01 }] : []),
    { label: 'Neckline = (neck + ease) / 2', actual: checks.neckHalfActual, expected: checks.neckHalfTarget },
    { label: 'Front & back shoulder seams equal', actual: checks.shoulderFront, expected: checks.shoulderBack },
    { label: 'Sleeve cap = armhole + cap ease', actual: checks.capLength, expected: checks.capTarget },
    { label: 'Collar leaf neck edge = stand upper edge', actual: checks.leafNeck, expected: checks.standUpper },
  ];

  const summary = [
    ['Garment', "Women's shirt"], ['Fit', FIT_NAMES[o.fit] || o.fit],
    ['Chest', `${m.chest} (+${E.chest} ease) → garment ${r1(m.chest + E.chest)}`],
    ['Waist', `${m.waist} (+${E.waist}) ; Hip ${m.hip} (+${E.hip})`],
    ['Bust dart', hasDart ? `${r1(dIn)} cm intake (bust − underbust ${r1(Dcup)}); bust point ${r1(m.bustDepth)} down, ${r1(m.bustSpan)} span` : 'none'],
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
