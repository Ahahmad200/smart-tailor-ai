// trouser-pattern-engine.js — trouser / shorts block drafted from body measurements.
// Used by: men's trousers (tapered leg), straight-leg, slim-fit, wide-leg and shorts. They share ONE drafting block;
// only the leg-shape constants (hem width rule, knee/hem handling) differ — see LEG_STYLES below.
//
// Frame: cm. y runs DOWN from the waistline (y = 0). x runs from the SIDE SEAM (x = 0) towards the centre front / centre back.
// Front: side seam on the left, centre front (fly) line at x = FH, crotch fork on the right.
// Back: same orientation, centre-back seam leans out and rises 2 cm at the waist, bigger fork extension.
//
// DRAFT STATUS: constants (fork widths hip/20 and hip/10, hip line at 62% of the rise, CB slant 2.5 cm and rise 2 cm,
// ease table, dart split) follow common proportional trouser drafting but are NOT yet validated against sample garments.
// Make a toile before cutting good cloth. See tests/VALIDATION.md.
//
// Thigh measurement: the crotch fork extensions are scaled by k (solved) so that front + back width at the thigh line
// equals thigh + ease, i.e. the thigh measurement really changes the pattern.

import { P, L, C, pathLength, dist, bisect, tForY, cubicAt, unit, sub, add, mul } from './geometry.js?v=0.5.0';
import { validate, withDefaults, resolveEase, FIT_NAMES, TROUSER_PRESETS } from './measurement-engine.js?v=0.5.0';

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const LEG_STYLES = {
  'mens-trousers': { style: 'tapered', name: "Men's trousers" },
  'straight-trousers': { style: 'straight', name: 'Straight-leg trousers' },
  'slim-trousers': { style: 'slim', name: 'Slim-fit trousers' },
  'wide-trousers': { style: 'wide', name: 'Wide-leg trousers' },
  'shorts': { style: 'shorts', name: 'Shorts' },
};

export const TROUSER_DEFAULT_OPTIONS = {
  fit: 'regular', ease: {}, sa: 1.5, hemSa: 4.0, lengthAdjust: 0,
  waistbandWidth: 4.0, sidePocket: true, backPocket: true,
};

const piece = (p) => ({ marks: [], dims: [], notches: [], buttons: [], buttonholes: [], notes: [], ...p });

export function draftTrousers(raw, options = {}, garmentId = 'mens-trousers') {
  const v = validate(garmentId, raw);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const o = { ...TROUSER_DEFAULT_OPTIONS, ...options, ease: { ...(options.ease || {}) } };
  const { m, assumed } = withDefaults(garmentId, raw);
  const E = resolveEase(o.fit, o.ease, TROUSER_PRESETS);
  const { style, name } = LEG_STYLES[garmentId];
  const shorts = style === 'shorts';
  const warnings = [...v.warnings];
  const errors = [];

  // ---------- vertical positions ----------
  const rise = m.crotchDepth + E.crotch;
  const yR = rise;                                   // crotch line
  const yHip = rise * 0.62;                          // hip (seat) line
  const yHem = m.trouserLength + o.lengthAdjust;
  const yK = m.kneeLength;                           // knee line (not used for shorts)
  if (yHem - yR < (shorts ? 6 : 40)) errors.push({ field: 'trouserLength', message: shorts ? 'Shorts length is too short for this crotch depth.' : 'Trouser length is too short for this crotch depth.' });
  if (!shorts && (yK < yR + 8 || yK > yHem - 8)) errors.push({ field: 'kneeLength', message: 'Knee position must lie between the crotch level and the hem (at least 8 cm from each).' });
  if (errors.length) return { ok: false, errors, warnings };

  // ---------- widths at hip and waist ----------
  const Hf = m.hip + E.hip;                          // full hip circumference
  const FH = Hf / 4 - 1.0, BH = Hf / 4 + 1.0;        // front / back panel width at the hip line
  const Hw = (m.waist + E.waist) / 2;                // half waist circumference
  const slant = 2.5, backRaise = 2.0;                // back centre-back lean and rise
  const Sp = FH + BH + slant - Hw;                   // total shaping between hip line and waist
  let nF = 0, nB = 0, fdt = 0, bdt = 0;
  if (Sp >= 3.0) {
    const f0 = 0.25 * Sp, b0 = 0.35 * Sp;
    nF = f0 < 1.0 ? 0 : (f0 > 3.2 ? 2 : 1); fdt = nF ? Math.min(f0, nF * 3.2) : 0;
    nB = b0 < 1.0 ? 0 : (b0 > 3.5 ? 2 : 1); bdt = nB ? Math.min(b0, nB * 3.5) : 0;
  }
  const dsw = (Sp - fdt - bdt) / 2;                  // side seam moves in by this much at the waist (negative = out)
  if (dsw > 5.5) warnings.push('Hip and waist differ a lot — the side seams are strongly shaped. Check the measurements.');
  if (Sp < 0) warnings.push('The waist (plus ease) is larger than the hip (plus ease) allows — side seams flare out at the waist. Check the measurements.');
  const FWw = FH - dsw;                              // front waist edge length
  const BWt = BH + slant - dsw;                      // back waist edge length (target)

  // ---------- leg widths ----------
  const kneeC = m.knee + E.knee, thighC = m.thigh + E.thigh;
  let hemC;
  if (style === 'tapered') hemC = Math.min(kneeC, m.ankle + 22);
  else if (style === 'straight') hemC = kneeC;
  else if (style === 'slim') hemC = Math.min(kneeC * 0.92, m.ankle + 14);
  else if (style === 'wide') hemC = kneeC + 8;
  else hemC = thighC - 4;                            // shorts: slightly narrower than the thigh
  if (!shorts && hemC < 34) { hemC = 34; warnings.push('Hem circumference was widened to 34 cm so the foot can pass through.'); }
  if (shorts && hemC < 30) { hemC = 30; }
  const Wk = { f: kneeC / 2 - 1, b: kneeC / 2 + 1 };
  const Wh = { f: hemC / 2 - 1, b: hemC / 2 + 1 };
  const anchors = shorts ? [{ y: yHem, W: Wh }] : [{ y: yK, W: Wk }, { y: yHem, W: Wh }];

  // ---------- crotch fork scale k so that the thigh line is thigh + ease ----------
  const wf0 = Hf / 20, wb0 = Hf / 10;
  const yTh = Math.min(yR + 3, (yR + anchors[0].y) / 2);
  const geom = (k) => {
    const wf = k * wf0, wb = k * wb0, xFf = FH + wf, xFb = BH + wb, xcF = xFf / 2;
    const outF = anchors.map((a) => xcF - a.W.f / 2), inF = anchors.map((a) => xcF + a.W.f / 2);
    // back crease: placed so the back inseam is 1.2 cm longer than the front inseam (it is eased onto the shorter front)
    const lenIn = (pts) => pts.slice(0, -1).reduce((acc, q, i) => acc + dist(q, pts[i + 1]), 0);
    const frontIn = lenIn([P(xFf, yR), ...anchors.map((a, i) => P(inF[i], a.y))]);
    const backIn = (xc) => lenIn([P(xFb, yR), ...anchors.map((a, i) => P(xc + a.W.b / 2, a.y))]);
    const xcB = bisect((xc) => backIn(xc) - frontIn - 1.2, xFb - 60, xFb);
    const outB = anchors.map((a) => xcB - a.W.b / 2), inB = anchors.map((a) => xcB + a.W.b / 2);
    return { wf, wb, xFf, xFb, xcF, xcB, outF, inF, outB, inB };
  };
  const widthAt = (g, y) => {
    const t1 = (y - yHip) / (anchors[0].y - yHip), t2 = (y - yR) / (anchors[0].y - yR);
    const lerp = (a, b, t) => a + (b - a) * t;
    const f = lerp(g.xFf, g.inF[0], t2) - lerp(0, g.outF[0], t1);
    const b = lerp(g.xFb, g.inB[0], t2) - lerp(0, g.outB[0], t1);
    return f + b;
  };
  const kLo = 0.3, kHi = 3.0;
  let k = bisect((kk) => widthAt(geom(kk), yTh) - thighC, kLo, kHi);
  if (widthAt(geom(kHi), yTh) < thighC) { k = kHi; warnings.push('Thigh is very large for this hip — the crotch fork could not be widened enough.'); }
  if (widthAt(geom(kLo), yTh) > thighC) { k = kLo; warnings.push('Thigh is small for this hip — the leg is wider at the thigh than the measurement.'); }
  if (k < 0.7 || k > 1.6) warnings.push(`Crotch fork scale came out at ${r1(k)} (usual 0.7–1.6) — check hip and thigh.`);
  const g = geom(k);
  const thighActual = widthAt(g, yTh);

  // ---------- shared points ----------
  const W0 = P(dsw, 0), Hp = P(0, yHip);
  const swTop = C(Hp, P(0, yHip * 0.65), P(dsw, yHip * 0.35), W0);              // hip -> waist at the side seam (drawn upwards)
  const sideLeg = (outs) => anchors.map((a, i) => P(outs[i], a.y));
  const sideF = sideLeg(g.outF), sideB = sideLeg(g.outB), inF = anchors.map((a, i) => P(g.inF[i], a.y)), inB = anchors.map((a, i) => P(g.inB[i], a.y));
  const chain = (pts) => pts.slice(0, -1).map((p, i) => L(p, pts[i + 1]));

  // ===== FRONT =====
  const yc0 = yHip + 0.2 * (yR - yHip);
  const FkF = P(g.xFf, yR), P0 = P(FH, yc0);
  const crotchF = C(P0, P(FH, yc0 + 0.5 * (yR - yc0)), P(g.xFf - g.wf * 0.65, yR), FkF);
  const inseamF = chain([FkF, ...inF]);
  const sideSegsF = [...chain([...sideF].reverse().concat([Hp])).slice(0), swTop];       // hem -> ... -> hip -> waist
  const hemF = L(inF[inF.length - 1], sideF[sideF.length - 1]);
  const inseamFlen = pathLength(inseamF), sideFlen = pathLength([...chain([Hp, ...sideF]), swTop]);

  const dartsF = [];
  for (let i = 0; i < nF; i++) {
    const fr = nF === 1 ? 0.6 : (i === 0 ? 0.45 : 0.78), xd = dsw + fr * FWw, w = fdt / nF, len = Math.min(9, yHip - 6);
    dartsF.push({ pts: [P(xd - w / 2, 0), P(xd, len), P(xd + w / 2, 0)], label: i === 0 ? `front dart ${r1(w)}` : '', style: 'solid' });
  }
  const sideX16 = cubicAt(swTop, tForY(swTop, Math.min(16, yHip - 2))).x;
  const sidePocketMark = o.sidePocket ? [{ a: P(dsw + 4.5, 0), b: P(sideX16, Math.min(16, yHip - 2)), label: 'side pocket opening', style: 'solid' }] : [];

  const front = piece({
    id: 'front', name: 'Front', side: 'FRONT', qty: 'Cut 2 (mirror pair: left + right)', material: 'Self fabric',
    edges: [
      { name: 'waist', kind: 'seam', segs: [L(W0, P(FH, 0))] },
      { name: 'cf', kind: 'seam', segs: [L(P(FH, 0), P0)] },
      { name: 'crotch', kind: 'seam', segs: [crotchF] },
      { name: 'inseam', kind: 'seam', segs: inseamF },
      { name: 'hem', kind: 'hem', segs: [hemF] },
      { name: 'side-seam', kind: 'seam', segs: sideSegsF },
    ],
    grain: { a: P(g.xcF, yR + 4), b: P(g.xcF, yHem - 8) },
    notches: [
      { edge: 'waist', at: FWw * 0.5, count: 1, label: '' },
      { edge: 'side-seam', at: pathLength([sideSegsF[0]]), count: 1, label: shorts ? 'hip' : 'knee' },
      ...(shorts ? [] : [{ edge: 'inseam', at: pathLength([inseamF[0]]), count: 1, label: 'knee' }]),
    ],
    marks: [
      { a: P(-1, yHip), b: P(FH, yHip), label: 'hip', style: 'dash' },
      { a: P(-1, yR), b: P(g.xFf, yR), label: 'crotch line', style: 'dash' },
      ...(shorts ? [] : [{ a: P(sideF[0].x - 1, yK), b: P(inF[0].x + 1, yK), label: 'knee', style: 'dash' }]),
      { a: P(g.xcF, yR), b: P(g.xcF, yHem), label: 'crease line / grain', style: 'dash' },
      ...dartsF, ...sidePocketMark,
    ],
    dims: [
      { a: P(0, yHip), b: P(FH, yHip), label: `Hip panel ${r1(FH)}`, off: -2.5 },
      ...(shorts ? [] : [{ a: sideF[0], b: inF[0], label: `Knee ${r1(Wk.f)}`, off: 2.5 }]),
      { a: sideF[sideF.length - 1], b: inF[inF.length - 1], label: `Hem ${r1(Wh.f)}`, off: 2.5 },
      { a: P(dsw, 0), b: P(dsw, yHem), label: `Length ${r1(yHem)}`, off: -4 },
    ],
    notes: [`Front fly: CF line is the fly seam (fly facing + extension ${3.5} cm added when cutting). ${nF ? `Front dart(s): ${nF} x ${r1(fdt / nF)} cm, 9 cm long.` : 'No front darts (small waist shaping).'}`],
  });

  // ===== BACK =====
  const Bt = P(dsw + Math.sqrt(Math.max(BWt * BWt - backRaise * backRaise, 1)), -backRaise);
  const yS = yHip, S = P(BH, yS);
  const dirCB = unit(sub(S, Bt));
  const FkB = P(g.xFb, yR);
  const crotchB = C(S, add(S, mul(dirCB, 0.35 * (yR - yS))), P(g.xFb - g.wb * 0.6, yR), FkB);
  const inseamB = chain([FkB, ...inB]);
  const sideSegsB = [...chain([...sideB].reverse().concat([Hp])), swTop];
  const hemB = L(inB[inB.length - 1], sideB[sideB.length - 1]);
  const inseamBlen = pathLength(inseamB), sideBlen = pathLength([...chain([Hp, ...sideB]), swTop]);
  const yWaistAt = (x) => -backRaise * (x - dsw) / (Bt.x - dsw);
  const dartsB = [];
  for (let i = 0; i < nB; i++) {
    const fr = nB === 1 ? 0.5 : (i === 0 ? 0.35 : 0.68), xd = dsw + fr * (Bt.x - dsw), w = bdt / nB, y0 = yWaistAt(xd), len = Math.min(12, yHip - 4);
    dartsB.push({ pts: [P(xd - w / 2, yWaistAt(xd - w / 2)), P(xd, y0 + len), P(xd + w / 2, yWaistAt(xd + w / 2))], label: i === 0 ? `back dart ${r1(w)}` : '', style: 'solid' });
  }
  const bpx = dsw + 0.5 * (Bt.x - dsw), bpy = yWaistAt(bpx) + 7.0;
  const backPocketMark = o.backPocket ? [{ pts: [P(bpx - 6.5, bpy), P(bpx + 6.5, bpy), P(bpx + 6.5, bpy + 1.6), P(bpx - 6.5, bpy + 1.6), P(bpx - 6.5, bpy)], label: 'welt pocket 13', style: 'solid' }] : [];
  const back = piece({
    id: 'back', name: 'Back', side: 'BACK', qty: 'Cut 2 (mirror pair: left + right)', material: 'Self fabric',
    edges: [
      { name: 'waist', kind: 'seam', segs: [L(W0, Bt)] },
      { name: 'cb-seam', kind: 'seam', segs: [L(Bt, S)] },
      { name: 'crotch', kind: 'seam', segs: [crotchB] },
      { name: 'inseam', kind: 'seam', segs: inseamB },
      { name: 'hem', kind: 'hem', segs: [hemB] },
      { name: 'side-seam', kind: 'seam', segs: sideSegsB },
    ],
    grain: { a: P(g.xcB, yR + 4), b: P(g.xcB, yHem - 8) },
    notches: [
      { edge: 'waist', at: dist(W0, Bt) * 0.5, count: 2, label: '' },
      { edge: 'side-seam', at: pathLength([sideSegsB[0]]), count: 1, label: shorts ? 'hip' : 'knee' },
      ...(shorts ? [] : [{ edge: 'inseam', at: pathLength([inseamB[0]]), count: 1, label: 'knee' }]),
    ],
    marks: [
      { a: P(-1, yHip), b: P(BH + 1, yHip), label: 'hip', style: 'dash' },
      { a: P(-1, yR), b: P(g.xFb, yR), label: 'crotch line', style: 'dash' },
      ...(shorts ? [] : [{ a: P(sideB[0].x - 1, yK), b: P(inB[0].x + 1, yK), label: 'knee', style: 'dash' }]),
      { a: P(g.xcB, yR), b: P(g.xcB, yHem), label: 'crease line / grain', style: 'dash' },
      ...dartsB, ...backPocketMark,
    ],
    dims: [
      { a: P(0, yHip), b: P(BH, yHip), label: `Hip panel ${r1(BH)}`, off: -2.5 },
      ...(shorts ? [] : [{ a: sideB[0], b: inB[0], label: `Knee ${r1(Wk.b)}`, off: 2.5 }]),
      { a: sideB[sideB.length - 1], b: inB[inB.length - 1], label: `Hem ${r1(Wh.b)}`, off: 2.5 },
      { a: P(Bt.x, -backRaise), b: P(Bt.x, yHem), label: `CB rise ${r1(rise + backRaise)}`, off: 3 },
    ],
    notes: [`Centre-back seam leans ${slant} cm and rises ${backRaise} cm at the waist. ${nB ? `Back dart(s): ${nB} x ${r1(bdt / nB)} cm, 12 cm long.` : 'No back darts.'} The back inseam is ${r1(inseamBlen - inseamFlen)} cm longer than the front: ease it onto the front inseam from the crotch to the knee (steam-stretch the front).`],
  });

  // ===== WAISTBAND =====
  const wbH = o.waistbandWidth * 2, ovl = 4.0, wbL = 2 * Hw + ovl;
  const frontWc = FWw - fdt, backWc = BWt - bdt;
  const waistband = piece({
    id: 'waistband', name: 'Waistband', side: 'WAISTBAND', qty: 'Cut 1 (+ 1 interfacing)', material: 'Self fabric + interfacing',
    edges: [
      { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(wbL, 0))] },
      { name: 'end', kind: 'seam', segs: [L(P(wbL, 0), P(wbL, wbH))] },
      { name: 'bottom', kind: 'seam', segs: [L(P(wbL, wbH), P(0, wbH))] },
      { name: 'start', kind: 'seam', segs: [L(P(0, wbH), P(0, 0))] },
    ],
    grain: { a: P(wbL * 0.4, wbH / 2), b: P(wbL * 0.4 + 8, wbH / 2) },
    notches: [{ edge: 'top', at: ovl + frontWc, count: 1, label: 'side' }, { edge: 'top', at: ovl + Hw, count: 2, label: 'CB' }, { edge: 'top', at: ovl + Hw + backWc, count: 1, label: 'side' }],
    marks: [{ a: P(0, o.waistbandWidth), b: P(wbL, o.waistbandWidth), label: 'fold line', style: 'dash' }],
    buttons: [{ p: P(1.6, wbH * 0.75), r: 0.7 }],
    buttonholes: [{ p: P(wbL - 2.2, wbH * 0.75), len: 2.2, vertical: false }],
    dims: [{ a: P(0, wbH), b: P(wbL, wbH), label: `Length ${r1(wbL)} (waist ${m.waist} + ease ${E.waist} + overlap ${ovl})`, off: 2.5 }, { a: P(0, 0), b: P(0, wbH), label: `Cut width ${r1(wbH)}`, off: -3 }],
  });

  // ===== SIDE POCKET BAG =====
  const bag = o.sidePocket ? piece({
    id: 'pocket-bag', name: 'Side pocket bag', side: 'POCKET', qty: 'Cut 4 (2 outer + 2 under)', material: 'Pocketing fabric',
    edges: [
      { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(17, 0))] },
      { name: 'right', kind: 'seam', segs: [L(P(17, 0), P(17, 16))] },
      { name: 'bottom', kind: 'seam', segs: [C(P(17, 16), P(17, 27), P(2, 27), P(0, 18))] },
      { name: 'left', kind: 'seam', segs: [L(P(0, 18), P(0, 0))] },
    ],
    grain: { a: P(8.5, 4), b: P(8.5, 14) },
    dims: [{ a: P(0, 0), b: P(17, 0), label: '17', off: -2 }, { a: P(0, 0), b: P(0, 18), label: '18 (27 deep)', off: -3 }],
  }) : null;

  const pieces = [front, back, waistband, ...(bag ? [bag] : [])];

  const checks = {
    hipGarment: 2 * (FH + BH), hipExpected: m.hip + E.hip,
    waistGarment: 2 * (FWw + BWt - fdt - bdt), waistExpected: m.waist + E.waist,
    waistBackEdge: dist(W0, Bt), BWt,
    thighActual, thighExpected: thighC, kneeGarment: Wk.f + Wk.b, kneeExpected: kneeC, hemGarment: Wh.f + Wh.b, hemExpected: hemC,
    sideFront: sideFlen, sideBack: sideBlen, inseamFront: inseamFlen, inseamBack: inseamBlen, yHem, yR, yHip, k, nF, nB, fdt, bdt, dsw,
    crotchFront: P0.y + pathLength([crotchF]), crotchBack: dist(Bt, S) + pathLength([crotchB]),
  };

  const checkList = [
    { label: 'Hip: pattern width = body + ease', actual: checks.hipGarment, expected: checks.hipExpected },
    { label: 'Waist: front + back − darts = body + ease', actual: checks.waistGarment, expected: checks.waistExpected },
    { label: 'Back waist edge length as drafted (slanted line)', actual: checks.waistBackEdge, expected: checks.BWt },
    ...(Math.abs(k - kLo) < 1e-6 || Math.abs(k - kHi) < 1e-6 ? [] : [{ label: 'Thigh: front + back width at the thigh line = thigh + ease', actual: checks.thighActual, expected: checks.thighExpected, tol: 0.1 }]),
    { label: shorts ? 'Hem: front + back = hem circumference' : 'Knee: front + back = knee + ease', actual: shorts ? checks.hemGarment : checks.kneeGarment, expected: shorts ? checks.hemExpected : checks.kneeExpected },
    ...(shorts ? [] : [{ label: 'Hem: front + back = hem circumference', actual: checks.hemGarment, expected: checks.hemExpected }]),
    { label: 'Side seam: back vs front (within 1.8 cm — ease at the knee, grows with big thighs)', actual: checks.sideBack - checks.sideFront, expected: 0, tol: 1.8 },
    { label: 'Inseam: back longer than front by 0–2.5 cm (eased onto the front)', actual: checks.inseamBack - checks.inseamFront, expected: 1.25, tol: 1.25 },
    { label: 'Side seam length ≈ trouser length (leg slope adds ≤ 1.5 cm)', actual: checks.sideFront - checks.yHem, expected: 0.5, tol: 1.0 },
  ];

  const summary = [
    ['Garment', name], ['Fit', FIT_NAMES[o.fit] || o.fit],
    ['Waist', `${m.waist} (+${E.waist}) → pattern ${r1(m.waist + E.waist)} ; darts front ${nF ? `${nF}x${r1(fdt / nF)}` : 'none'}, back ${nB ? `${nB}x${r1(bdt / nB)}` : 'none'}`],
    ['Hip / seat', `${m.hip} (+${E.hip}) → ${r1(Hf)}`],
    ['Rise', `crotch depth ${m.crotchDepth} (+${E.crotch}) → ${r1(rise)} ; back rise ${r1(rise + backRaise)}`],
    ['Thigh', `${m.thigh} (+${E.thigh}) → ${r1(thighC)} ; fork scale ${r1(k)}`],
    ['Knee', shorts ? 'not used (shorts)' : `${m.knee} (+${E.knee}) → ${r1(kneeC)} at ${r1(yK)} cm`],
    ['Hem', `${r1(hemC)} circumference${shorts ? '' : ` (ankle ${m.ankle})`}`],
    ['Length', `${r1(yHem)} waist to hem`],
    ['Seam / hem allowance', `${o.sa} cm / ${o.hemSa} cm`],
  ];

  return { ok: true, pieces, warnings, assumed, checks, checkList, summary, options: o, ease: E, measurements: m, errors: [] };
}

export const draftMensTrousers = (raw, options = {}) => draftTrousers(raw, options, 'mens-trousers');
export const draftStraightTrousers = (raw, options = {}) => draftTrousers(raw, options, 'straight-trousers');
export const draftSlimTrousers = (raw, options = {}) => draftTrousers(raw, options, 'slim-trousers');
export const draftWideTrousers = (raw, options = {}) => draftTrousers(raw, options, 'wide-trousers');
export const draftShorts = (raw, options = {}) => draftTrousers(raw, options, 'shorts');
