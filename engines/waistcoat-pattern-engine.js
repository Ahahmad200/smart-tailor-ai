// waistcoat-pattern-engine.js — men's single-breasted V-front waistcoat (vest).
// Its own block (not the jacket block): close fit, shoulders cut in, deeper armhole, V neckline, pointed front hem,
// vertical waist dart + welt pockets, shaped centre-back seam, back adjuster-strap position.
//
// Frame: cm. Back pieces: x from the centre-back line. Front: x from the centre-front (button) line.
// y DOWN from the horizontal through the side-neck point (HPS). Nape is at y = 2.
// DRAFT STATUS: constants (shoulder cut-in 2 cm, V depth, armhole shape, hem point drop) follow common
// tailoring practice but are NOT yet validated against sample garments. Make a toile first.

import { P, L, C, dist, pathLength, reverseSegs, arcSegs } from './geometry.js?v=0.5.0';
import { validate, withDefaults, resolveEase, FIT_NAMES, WAISTCOAT_PRESETS } from './measurement-engine.js?v=0.5.0';
import { armholeCurve, solveNeck, smoothVertical } from './common-drafting.js?v=0.5.0';

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const WAISTCOAT_DEFAULT_OPTIONS = {
  fit: 'regular', ease: {}, sa: 1.0, hemSa: 1.5, lengthAdjust: 0,
  buttons: 5, buttonStand: 1.75, pocket: true, backStrap: true,
};

export function draftMensWaistcoat(raw, options = {}) {
  const v = validate('waistcoat', raw);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const o = { ...WAISTCOAT_DEFAULT_OPTIONS, ...options, ease: { ...(options.ease || {}) } };
  const { m, assumed } = withDefaults('waistcoat', raw);
  const E = resolveEase(o.fit, o.ease, WAISTCOAT_PRESETS);
  const warnings = [...v.warnings], errors = [];
  const nBtn = clamp(Math.round(Number(o.buttons) || 5), 4, 7);

  // ---------- neck, shoulders (cut in 2 cm) ----------
  const T = (m.neck + E.neck) / 2;
  const { NW, backNeck, frontNeck } = solveNeck(T);
  const HPS = P(NW, 0);
  const xs = m.shoulderWidth / 2 - 2.0 + E.shoulder;
  const tipB = P(xs, m.shoulderSlope);
  const Lsh = dist(HPS, tipB), fdp = m.shoulderSlope + 1.0;
  if (xs - NW < 2.5 || Lsh <= fdp) errors.push({ field: 'shoulderWidth', message: 'Shoulder width is too narrow for this neck — the waistcoat shoulder (cut in 2 cm) cannot be drafted.' });
  if (errors.length) return { ok: false, errors, warnings };
  const tipF = P(NW + Math.sqrt(Lsh * Lsh - fdp * fdp), fdp);

  // ---------- levels ----------
  const yAD = 2 + m.armholeDepth + E.armholeDepth;
  const yW = 2 + m.backLength;
  const yHem = 2 + m.waistcoatLength + o.lengthAdjust;
  if (yHem - yW < 6) errors.push({ field: 'waistcoatLength', message: 'Waistcoat length is too short — it must reach at least 6 cm below the waist.' });
  if (yAD > yW - 6) errors.push({ field: 'armholeDepth', message: 'Armhole depth leaves no room above the waist.' });
  if (errors.length) return { ok: false, errors, warnings };
  const yH = yW + (yHem - yW) * 0.7, yHs = yHem - 1.0;     // yHs: hem level at the side seam

  // ---------- widths ----------
  const Cg = m.chest + E.chest, CBc = 0.5;
  const Qb = Cg / 4 + 1.0, Qf = Cg / 4 - 1.0, xB = CBc + Qb;
  const Hc = Qb + Qf, Hw = (m.waist + E.waist) / 2, Hh = (m.hip + E.hip) / 2;
  const Ssup = Hc - Hw;
  const cbdev = clamp(0.3 * Ssup, 0, 3.0);
  let fd = clamp(0.3 * Ssup, 0, 3.5); if (fd < 0.5) fd = 0;
  const dssw = -(Ssup - cbdev - fd) / 2;
  const cbh = cbdev * 0.5, dssh = (Hh - Hc + cbh) / 2, dsshem = dssh + 0.2;
  if (Math.abs(dssw) > 6 || Math.abs(dssh) > 7) warnings.push('Chest, waist and hip differ a lot — check the measurements; the side seams are strongly shaped.');

  const CB = smoothVertical([P(0, 2), P(CBc, yAD), P(CBc + cbdev, yW), P(CBc + cbh, yH), P(CBc + cbh * 0.8, yHem)]);
  const SSb = smoothVertical([P(xB, yAD), P(xB + dssw, yW), P(xB + dssh, yH), P(xB + dsshem, yHs)]);
  const SSf = smoothVertical([P(Qf, yAD), P(Qf + dssw, yW), P(Qf + dssh, yH), P(Qf + dsshem, yHs)]);

  // ---------- armholes ----------
  const armBack = armholeCurve(tipB, xB, yAD, m.backWidth / 2 - 0.3, 3.2, 1.9, 0.40);
  const armFront = armholeCurve(tipF, Qf, yAD, m.frontChestWidth / 2 - 0.5, 2.8, 1.6, 0.42);
  const AHb = pathLength([armBack]), AHf = pathLength([armFront]);

  const piece = (p) => ({ marks: [], dims: [], notches: [], buttons: [], buttonholes: [], notes: [], ...p });

  // ===== BACK =====
  const strapY = yW + 4.5;
  const back = piece({
    id: 'back', name: 'Back', side: 'BACK', qty: 'Cut 2 (mirror pair) in lining — and 2 in self fabric if the back is self', material: 'Lining (or self fabric)',
    edges: [
      { name: 'neck', kind: 'seam', segs: [backNeck] },
      { name: 'shoulder', kind: 'seam', segs: [L(HPS, tipB)] },
      { name: 'armhole', kind: 'seam', segs: [armBack] },
      { name: 'side-seam', kind: 'seam', segs: SSb },
      { name: 'hem', kind: 'hem', segs: [L(P(xB + dsshem, yHs), P(CBc + cbh * 0.8, yHem))] },
      { name: 'cb-seam', kind: 'seam', segs: reverseSegs(CB) },
    ],
    grain: { a: P(CBc + 9, yAD + 4), b: P(CBc + 9, yHem - 6) },
    notches: [
      { edge: 'cb-seam', at: pathLength(CB) - (yAD - 2), count: 1, label: 'chest' },
      { edge: 'cb-seam', at: pathLength(CB) - (yW - 2), count: 1, label: 'waist' },
      { edge: 'side-seam', at: pathLength(SSb) * 0.5, count: 2 },
      { edge: 'shoulder', at: Lsh * 0.5, count: 1 },
    ],
    marks: [
      { a: P(CBc, yAD), b: P(xB, yAD), label: 'chest line', style: 'dash' },
      { a: P(CBc + cbdev, yW), b: P(xB + dssw, yW), label: 'waist', style: 'dash' },
      { a: P(CBc + cbh, yH), b: P(xB + dssh, yH), label: 'hip', style: 'dash' },
      ...(o.backStrap ? [{ a: P(CBc + cbdev + 3.5, strapY), b: P(xB + dssw - 3.5, strapY), label: 'adjuster strap & buckle position (strap sewn in the CB seam)', style: 'solid' }] : []),
    ],
    dims: [
      { a: P(CBc, yAD), b: P(xB, yAD), label: `Back at chest ${r1(xB - CBc)}`, off: -3 },
      { a: P(0, 2), b: P(CBc + cbh * 0.8, yHem), label: `CB length ${r1(pathLength(CB))}`, off: 3 },
      { a: HPS, b: tipB, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
    ],
    notes: ['Waistcoat back is cut in lining (or self fabric). The shoulder is cut in 2 cm and the armhole is cut deeper than a shirt.'],
  });

  // ===== FRONT =====
  const e = o.buttonStand;
  const yV = yAD - 3.0;                                   // depth of the V opening
  const Vp = P(-e, yV);
  const yHF = yHem + 3.5;                                 // point of the front hem
  const Pt = P(-e, yHF);
  const nb = 0.5;                                         // slight bow of the V neckline
  const dxv = Vp.x - HPS.x, dyv = Vp.y - HPS.y;
  const neckV = C(HPS, P(HPS.x + dxv / 3 + nb, HPS.y + dyv / 3), P(HPS.x + 2 * dxv / 3 + nb, HPS.y + 2 * dyv / 3), Vp);
  const sx = Qf + dsshem, Wf = sx + e;
  const hemFront = C(Pt, P(-e + 0.3 * Wf, yHF - 0.2 * (yHF - yHs)), P(sx - 0.3 * Wf, yHs + 0.1 * (yHF - yHs)), P(sx, yHs));

  const xd = Qf * 0.5, apexY = yAD + 3, tipY = Math.min(yW + 9, yHs - 2);
  const dartMarks = fd > 0 ? [{ pts: [P(xd, apexY), P(xd - fd / 2, yW), P(xd, tipY), P(xd + fd / 2, yW), P(xd, apexY)], label: `dart ${r1(fd)}`, style: 'solid' }] : [];
  const weltY = yHem - 4.5, weltX = Qf * 0.40, weltW = 11.5;
  const pocketMarks = o.pocket ? [{ a: P(weltX, weltY + 0.8), b: P(weltX + weltW, weltY - 0.4), label: `welt pocket ${weltW}`, style: 'solid' }] : [];
  const yB1 = yV + 1.5, yBn = yHF - 8.0, bStep = (yBn - yB1) / (nBtn - 1);
  if (bStep < 5) warnings.push('Buttons are closer than 5 cm — use fewer buttons or a longer waistcoat.');
  const buttons = Array.from({ length: nBtn }, (_, i) => ({ p: P(0, yB1 + i * bStep), r: 0.8 }));
  const buttonholes = buttons.map((b) => ({ p: P(-0.8, b.p.y), len: 2.2, vertical: false }));

  const front = piece({
    id: 'front', name: 'Front', side: 'FRONT', qty: 'Cut 2 (mirror pair) in self fabric + 2 in lining', material: 'Self fabric (lining for the inside)',
    edges: [
      { name: 'neck', kind: 'seam', segs: [neckV] },
      { name: 'front-edge', kind: 'seam', segs: [L(Vp, Pt)] },
      { name: 'hem', kind: 'hem', segs: [hemFront] },
      { name: 'side-seam', kind: 'seam', segs: reverseSegs(SSf) },
      { name: 'armhole', kind: 'seam', segs: reverseSegs([armFront]) },
      { name: 'shoulder', kind: 'seam', segs: [L(tipF, HPS)] },
    ],
    grain: { a: P(Qf * 0.78, yAD + 8), b: P(Qf * 0.78, yHem - 14) },
    notches: [
      { edge: 'shoulder', at: Lsh * 0.5, count: 1 },
      { edge: 'side-seam', at: pathLength(SSf) * 0.5, count: 1, label: 'waist' },
      { edge: 'armhole', at: AHf * 0.5, count: 1, label: 'F' },
      { edge: 'neck', at: pathLength([neckV]), count: 1, label: 'V' },
    ],
    marks: [
      { a: P(0, yV - 4), b: P(0, yHF - 2), label: 'button line', style: 'dash' },
      { a: P(0, yAD), b: P(Qf, yAD), label: 'chest line', style: 'dash' },
      { a: P(0, yW), b: P(Qf + dssw, yW), label: 'waist', style: 'dash' },
      ...dartMarks, ...pocketMarks,
    ],
    buttons, buttonholes,
    dims: [
      { a: P(0, yAD), b: P(Qf, yAD), label: `Front at chest ${r1(Qf)}`, off: -2.5 },
      { a: HPS, b: tipF, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
      { a: P(-e, yV), b: P(-e, yHF), label: `Front edge ${r1(yHF - yV)}`, off: 3 },
      { a: P(sx, yHs), b: P(Qf, yAD), label: `Side seam ${r1(pathLength(SSf))}`, off: 3 },
    ],
    notes: [`${nBtn} buttons, spacing ${r1(bStep)} cm. Buttonholes on the RIGHT front (wearer's right); buttons on the LEFT. V opening ${r1(yV - 0)} cm below the shoulder line. Dart intake ${r1(fd)} cm.`],
  });

  // ===== POCKET PARTS =====
  const pockets = [];
  if (o.pocket) {
    pockets.push(piece({
      id: 'pocket-welt', name: 'Pocket welt', side: 'FRONT', qty: 'Cut 2 (one per pocket); interface 2', material: 'Self fabric + interfacing',
      edges: [
        { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(weltW + 2.0, 0))] },
        { name: 'right', kind: 'seam', segs: [L(P(weltW + 2.0, 0), P(weltW + 2.0, 6.0))] },
        { name: 'bottom', kind: 'seam', segs: [L(P(weltW + 2.0, 6.0), P(0, 6.0))] },
        { name: 'left', kind: 'seam', segs: [L(P(0, 6.0), P(0, 0))] },
      ],
      grain: { a: P(3, 3), b: P(10, 3) },
      marks: [{ a: P(0, 3), b: P(weltW + 2.0, 3), label: 'fold line (welt 3 cm finished)', style: 'dash' }],
      dims: [{ a: P(0, 6), b: P(weltW + 2.0, 6), label: `${weltW + 2.0}`, off: 2 }, { a: P(0, 0), b: P(0, 6), label: '6', off: -3 }],
    }));
    const bw = 15, bh = 16, rr = 4;
    pockets.push(piece({
      id: 'pocket-bag', name: 'Pocket bag', side: 'FRONT', qty: 'Cut 4 (2 pockets × 2), lining', material: 'Lining',
      edges: [
        { name: 'top', kind: 'seam', segs: [L(P(0, 0), P(bw, 0))] },
        { name: 'right', kind: 'seam', segs: [L(P(bw, 0), P(bw, bh - rr))] },
        { name: 'corner-r', kind: 'seam', segs: arcSegs(P(bw - rr, bh - rr), rr, 0, Math.PI / 2) },
        { name: 'bottom', kind: 'seam', segs: [L(P(bw - rr, bh), P(rr, bh))] },
        { name: 'corner-l', kind: 'seam', segs: arcSegs(P(rr, bh - rr), rr, Math.PI / 2, Math.PI) },
        { name: 'left', kind: 'seam', segs: [L(P(0, bh - rr), P(0, 0))] },
      ],
      grain: { a: P(bw / 2, 4), b: P(bw / 2, 12) },
      dims: [{ a: P(0, 0), b: P(bw, 0), label: `${bw}`, off: -2 }, { a: P(0, 0), b: P(0, bh), label: `${bh}`, off: -3 }],
    }));
  }

  const pieces = [back, front, ...pockets];

  const checks = {
    chestGarment: (SSb[0].a.x - CB[0].b.x) + SSf[0].a.x, chestExpected: Cg / 2,
    waistGarment: (SSb[0].b.x - CB[1].b.x) + SSf[0].b.x - fd, waistExpected: Hw,
    hipGarment: (SSb[1].b.x - CB[2].b.x) + SSf[1].b.x, hipExpected: Hh,
    sideSeamBack: pathLength(SSb), sideSeamFront: pathLength(SSf),
    neckHalfActual: pathLength([backNeck]) + pathLength([frontNeck]), neckHalfTarget: T,
    shoulderBack: Lsh, shoulderFront: dist(HPS, tipF),
    buttonSpacing: bStep, nBtn, fd, cbdev, dssw, dssh, NW, yAD, yW, yHem, yV, yHF,
    armholeBackLen: AHb, armholeFrontLen: AHf, armholeTotal: AHb + AHf,
  };
  const checkList = [
    { label: 'Chest: pattern width = body + ease', actual: checks.chestGarment, expected: checks.chestExpected },
    { label: 'Waist: back + front − dart = body + ease', actual: checks.waistGarment, expected: checks.waistExpected },
    { label: 'Hip: pattern width = body + ease', actual: checks.hipGarment, expected: checks.hipExpected },
    { label: 'Side seam: back = front', actual: checks.sideSeamBack, expected: checks.sideSeamFront },
    { label: 'Neck width solved so neck = (neck + ease) / 2', actual: checks.neckHalfActual, expected: checks.neckHalfTarget },
    { label: 'Front & back shoulder seams equal', actual: checks.shoulderFront, expected: checks.shoulderBack },
  ];

  const summary = [
    ['Garment', 'Waistcoat'], ['Fit', FIT_NAMES[o.fit] || o.fit],
    ['Chest', `${m.chest} (+${E.chest} ease) → garment ${r1(Cg)}`],
    ['Waist', `${m.waist} (+${E.waist}) ; Hip ${m.hip} (+${E.hip})`],
    ['Neck', `${m.neck} (+${E.neck}) ; neck width ${r1(NW)}`],
    ['Shoulder', `${m.shoulderWidth} (cut in 2/side, +${E.shoulder}) ; slope ${m.shoulderSlope}`],
    ['Armhole', `depth ${m.armholeDepth} (+${E.armholeDepth}) ; length ${r1(AHb + AHf)}`],
    ['Length', `${r1(m.waistcoatLength + o.lengthAdjust)} nape to hem at CB ; back length ${m.backLength}`],
    ['Front', `V opening ${r1(yV)} below shoulder ; ${nBtn} buttons ; point ${r1(yHF - yHem)} below CB hem level`],
    ['Seam / hem allowance', `${o.sa} cm / ${o.hemSa} cm`],
  ];
  return { ok: true, pieces, warnings, assumed, checks, checkList, summary, options: o, ease: E, measurements: m, errors: [] };
}
