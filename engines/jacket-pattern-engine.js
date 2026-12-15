// jacket-pattern-engine.js — men's tailored jacket block (single-breasted, notch lapel, 2 buttons).
// Used by the suit jacket (flap pockets) and, through blazer-pattern-engine.js, the blazer (patch pockets).
//
// Frame: cm. Back/side pieces: x from the centre-back line, front pieces: x from the centre-front (button) line,
// y DOWN from the horizontal through the side-neck point (HPS). Nape is at y = 2.
// DRAFT STATUS: proportional constants (armhole shape, lapel geometry, collar spring, sleeve split) follow common
// tailoring practice but are NOT yet validated against sample garments. Make a toile before cutting good cloth.
//
// Seam sharing: every shared seam (centre back, back-side, side seam) is built ONCE and reused by both
// neighbouring pieces, so seam lengths match exactly by construction.

import { P, L, C, dist, pathLength, splitCubic, reverseSegs, arcSegs, cubicAt, tForY, add, sub, mul, unit } from './geometry.js?v=0.5.0';
import { validate, withDefaults, resolveEase, FIT_NAMES, JACKET_PRESETS, WOMENS_JACKET_PRESETS } from './measurement-engine.js?v=0.5.0';
import { draftTwoPieceSleeve } from './sleeve-pattern-engine.js?v=0.5.0';
import { armholeCurve, solveNeck, smoothVertical, tAtLength, tAtX } from './common-drafting.js?v=0.5.0';

const r1 = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const JACKET_DEFAULT_OPTIONS = {
  fit: 'regular', ease: {}, sa: 1.0, hemSa: 3.5,
  sleeveWidthAdjust: 0, lengthAdjust: 0, sleeveLengthAdjust: 0,
  lapelWidth: 8.5, buttonStand: 2.0, cutaway: 9.0, collarHeight: 6.5,
  pocketStyle: 'flap', chestPocket: true, bustDart: true, waistDart: true,
};

// translate a list of segments rigidly (keeps their length exactly)
const shiftSegs = (segs, v) => segs.map((g) => (g.t === 'L' ? L(add(g.a, v), add(g.b, v)) : C(add(g.a, v), add(g.c1, v), add(g.c2, v), add(g.b, v))));

const roundedRect = (w, h, rBottom, topKind = 'seam') => {
  const r = rBottom;
  return [
    { name: 'top', kind: topKind, segs: [L(P(0, 0), P(w, 0))] },
    { name: 'right', kind: 'seam', segs: [L(P(w, 0), P(w, h - r))] },
    { name: 'corner-r', kind: 'seam', segs: arcSegs(P(w - r, h - r), r, 0, Math.PI / 2) },
    { name: 'bottom', kind: 'seam', segs: [L(P(w - r, h), P(r, h))] },
    { name: 'corner-l', kind: 'seam', segs: arcSegs(P(r, h - r), r, Math.PI / 2, Math.PI) },
    { name: 'left', kind: 'seam', segs: [L(P(0, h - r), P(0, 0))] },
  ];
};

export function draftMensJacket(raw, options = {}, garmentId = 'mens-suit-jacket') {
  const v = validate(garmentId, raw);
  if (!v.ok) return { ok: false, errors: v.errors, warnings: v.warnings };
  const o = { ...JACKET_DEFAULT_OPTIONS, ...options, ease: { ...(options.ease || {}) } };
  const { m, assumed } = withDefaults(garmentId, raw);
  const W = garmentId.startsWith('womens-');          // women's block: bust point, bust dart, waist dart under the bust
  const E = resolveEase(o.fit, o.ease, W ? WOMENS_JACKET_PRESETS : JACKET_PRESETS);
  const warnings = [...v.warnings];
  const errors = [];

  // ---------- neckline ----------
  const T = (m.neck + E.neck) / 2;
  const { NW, FND, backNeck, frontNeck } = solveNeck(T);
  const HPS = P(NW, 0);
  if (NW < 5 || NW > 10) warnings.push(`Neck width came out at ${r1(NW)} cm — check the neck measurement.`);

  // ---------- shoulders ----------
  const xs = m.shoulderWidth / 2 + E.shoulder;
  const tipB = P(xs, m.shoulderSlope);
  const Lsh = dist(HPS, tipB);
  const fdp = m.shoulderSlope + 1.0;
  if (xs - NW < 3 || Lsh <= fdp) errors.push({ field: 'shoulderWidth', message: 'Shoulder width is too narrow for this neck — shoulder seam cannot be drafted.' });
  if (errors.length) return { ok: false, errors, warnings };
  const tipF = P(NW + Math.sqrt(Lsh * Lsh - fdp * fdp), fdp);

  // ---------- levels ----------
  const yAD = 2 + m.armholeDepth + E.armholeDepth;
  const yW = 2 + m.backLength;
  const yHem = 2 + m.jacketLength + o.lengthAdjust;
  const yH = Math.min(yW + 20, yW + (yHem - yW) * 0.55);
  if (yHem - yW < 15) errors.push({ field: 'jacketLength', message: 'Jacket length is too short for this back length (needs at least 15 cm below the waist).' });
  if (yAD > yW - 6) errors.push({ field: 'armholeDepth', message: 'Armhole depth leaves no room above the waist.' });
  if (errors.length) return { ok: false, errors, warnings };

  // ---------- widths: chest, waist, hip → seam positions ----------
  const Cg = m.chest + E.chest;
  const CBc = 0.7;                                  // centre-back seam sits 0.7 in at the chest line
  const Qb = Cg / 4 + 1.2, Qf = Cg / 4 - 1.2;       // back / front quarter at chest
  const xB = CBc + Qb;
  const Hc = Qb + Qf, Hw = (m.waist + E.waist) / 2, Hh = (m.hip + E.hip) / 2;
  const Ssup = Hc - Hw;                             // waist suppression to distribute
  const cbdev = clamp(0.2 * Ssup, 0, 2.5);
  let fd = W && !o.waistDart ? 0 : clamp((W ? 0.3 : 0.28) * Ssup, 0, W ? 5 : 4.5); if (fd < 0.5) fd = 0;
  const dssw = -(Ssup - cbdev - fd) / 2;            // side-seam shift at waist (applied to back AND front)
  const cbh = cbdev * 0.6;
  const dssh = (Hh - Hc + cbh) / 2;
  const dsshem = dssh + 0.4;
  if (Math.abs(dssw) > 7 || Math.abs(dssh) > 8) warnings.push('Chest, waist and hip differ a lot — check the measurements; the side seams are strongly shaped.');

  const CB = smoothVertical([P(0, 2), P(CBc, yAD), P(CBc + cbdev, yW), P(CBc + cbh, yH), P(CBc + cbh * 0.8, yHem)]);
  const SSb = smoothVertical([P(xB, yAD), P(xB + dssw, yW), P(xB + dssh, yH), P(xB + dsshem, yHem)]);
  const SSf = smoothVertical([P(Qf, yAD), P(Qf + dssw, yW), P(Qf + dssh, yH), P(Qf + dsshem, yHem)]); // same shaping → same length

  // ---------- armholes ----------
  const armBack = armholeCurve(tipB, xB, yAD, m.backWidth / 2 + 1.0, 3.4, 1.9, 0.40);
  const armFront = armholeCurve(tipF, Qf, yAD, m.frontChestWidth / 2 + 0.7, 3.0, 1.6, 0.42);
  const AHb = pathLength([armBack]), AHf = pathLength([armFront]);

  // back-side seam starts where the armhole is 2.2 cm outside its innermost point
  let tmin = 0, xmin = Infinity;
  for (let i = 0; i <= 200; i++) { const x = cubicAt(armBack, i / 200).x; if (x < xmin) { xmin = x; tmin = i / 200; } }
  const xS = Math.min(xmin + 2.2, xB - 4);
  const tS = tAtX(armBack, xS, tmin, 1);
  const [armUpper, armLower] = splitCubic(armBack, tS);
  const S = armUpper.b;
  const x1 = S.x + 0.3;
  const S1 = smoothVertical([S, P(x1, yAD), P(x1 - 0.6, yW), P(x1 - 0.2, yH), P(x1 + 0.2, yHem)]);

  const piece = (p) => ({ marks: [], dims: [], notches: [], buttons: [], buttonholes: [], notes: [], ...p });

  // ===== BACK =====
  const back = piece({
    id: 'back', name: 'Back', side: 'BACK', qty: 'Cut 2 (mirror pair)', material: 'Self fabric',
    edges: [
      { name: 'neck', kind: 'seam', segs: [backNeck] },
      { name: 'shoulder', kind: 'seam', segs: [L(HPS, tipB)] },
      { name: 'armhole', kind: 'seam', segs: [armUpper] },
      { name: 'back-side-seam', kind: 'seam', segs: S1 },
      { name: 'hem', kind: 'hem', segs: [L(P(x1 + 0.2, yHem), P(CBc + cbh * 0.8, yHem))] },
      { name: 'cb-seam', kind: 'seam', segs: reverseSegs(CB) },
    ],
    grain: { a: P(CBc + 7, yAD + 4), b: P(CBc + 7, yHem - 8) },
    notches: [
      { edge: 'cb-seam', at: pathLength(CB) - (yAD - 2), count: 1, label: 'chest' },
      { edge: 'cb-seam', at: pathLength(CB) - (yW - 2), count: 1, label: 'waist' },
      { edge: 'back-side-seam', at: pathLength(S1) * 0.38, count: 2 },
      { edge: 'shoulder', at: Lsh * 0.5, count: 1 },
    ],
    marks: [
      { a: P(CBc, yAD), b: P(x1, yAD), label: 'chest line', style: 'dash' },
      { a: P(CBc + cbdev, yW), b: P(x1 - 0.6, yW), label: 'waist', style: 'dash' },
      { a: P(CBc + cbh, yH), b: P(x1 - 0.2, yH), label: 'hip', style: 'dash' },
    ],
    dims: [
      { a: P(CBc, yAD), b: P(x1, yAD), label: `Back at chest ${r1(x1 - CBc)}`, off: -3 },
      { a: P(0, 2), b: P(CBc + cbh * 0.8, yHem), label: `CB length ${r1(pathLength(CB))}`, off: 3 },
      { a: HPS, b: tipB, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
    ],
    notes: ['Centre-back vent is not drafted yet (planned): add a 4 cm underlap at the hem if required.'],
  });

  // ===== SIDE PANEL =====
  const side = piece({
    id: 'side', name: 'Side panel', side: 'BACK', qty: 'Cut 2 (mirror pair)', material: 'Self fabric',
    edges: [
      { name: 'armhole', kind: 'seam', segs: [armLower] },
      { name: 'side-seam', kind: 'seam', segs: SSb },
      { name: 'hem', kind: 'hem', segs: [L(P(xB + dsshem, yHem), P(x1 + 0.2, yHem))] },
      { name: 'back-side-seam', kind: 'seam', segs: reverseSegs(S1) },
    ],
    grain: { a: P((x1 + xB) / 2, yAD + 6), b: P((x1 + xB) / 2, yHem - 8) },
    notches: [
      { edge: 'back-side-seam', at: pathLength(S1) * 0.62, count: 2 },
      { edge: 'side-seam', at: pathLength(SSb) * 0.45, count: 1, label: 'waist' },
    ],
    marks: [{ a: P(x1, yAD), b: P(xB, yAD), label: 'chest line', style: 'dash' }],
    dims: [
      { a: P(x1, yAD), b: P(xB, yAD), label: `Panel at chest ${r1(xB - x1)}`, off: 2.5 },
      { a: SSb[0].a, b: SSb[SSb.length - 1].b, label: `Side seam ${r1(pathLength(SSb))}`, off: -3 },
    ],
  });

  // ===== FRONT =====
  const e = o.buttonStand;
  const yTop = yW, yBtn2 = yTop + 10.5;
  const B = P(-e, yTop);
  const lG = Math.min(7.0, pathLength([frontNeck]) * 0.7);
  const neckSeg = splitCubic(frontNeck, tAtLength(frontNeck, lG))[0];
  const G = neckSeg.b;
  const t = unit(sub(G, B));
  const nrm = P(t.y, -t.x);                              // points to the lapel side (left, up)
  const Rt = add(G, mul(t, 2.5));
  const N = add(G, mul(nrm, 4.2));                       // notch
  const Tp = add(add(G, mul(t, 2.0)), mul(nrm, o.lapelWidth)); // lapel peak
  const lapelEdge = C(Tp, add(add(Tp, mul(sub(B, Tp), 1 / 3)), mul(nrm, 0.7)), add(add(Tp, mul(sub(B, Tp), 2 / 3)), mul(nrm, 0.7)), B);
  const y1 = yHem - 11, xhc = -e + o.cutaway;
  const frontEdge = [L(B, P(-e, y1)), C(P(-e, y1), P(-e, y1 + (yHem - y1) * 0.55), P(xhc - (xhc + e) * 0.45, yHem), P(xhc, yHem))];

  // women's block: bust point from the centre front; the waist dart is centred under it
  const Ap = W ? P(Math.min(m.bustSpan / 2, Qf - 4), m.bustDepth) : null;
  const xd = W ? Ap.x : Qf * 0.58, apexY = W ? Ap.y + 4 : yAD + 4, tipY = W ? Math.max(yW + 8, Ap.y + 14) : yW + 8;
  const dartMarks = fd > 0 ? [{ pts: [P(xd, apexY), P(xd - fd / 2, yW), P(xd, tipY), P(xd + fd / 2, yW), P(xd, apexY)], label: `dart ${r1(fd)}`, style: 'solid' }] : [];
  // bust dart in the side seam (women's), same construction as the women's shirt
  const Dcup = W ? m.chest - m.underbust : 0;
  const dIn = W && o.bustDart ? clamp((Dcup - 8) * 0.45, 0, 7) : 0;
  const hasDart = dIn >= 0.3;
  let ssUp = null, ssRest = null, ssLow = null, U = null, Lp = null, Tt = null, vy = 0, sideEdges, Hs;
  if (hasDart) {
    const tU = tForY(SSf[0], yAD + 5);
    [ssUp, ssRest] = splitCubic(SSf[0], tU);
    U = ssUp.b;
    const RU = dist(Ap, U);
    if (RU < 8) warnings.push('Bust point is very close to the side seam — check bust span and chest.');
    const axis = unit(sub(Ap, U)), vd = P(axis.y, -axis.x), vv = vd.y >= 0 ? vd : P(-vd.x, -vd.y);
    const vec = mul(vv, dIn);
    Lp = add(U, vec); Tt = add(add(U, mul(vec, 0.5)), mul(axis, Math.max(2, RU - 3.0))); vy = vec.y;
    ssLow = shiftSegs([ssRest, ...SSf.slice(1)], vec);               // lower side seam moved rigidly: same length as the closed seam
    sideEdges = [
      { name: 'side-seam', kind: 'seam', segs: reverseSegs(ssLow) },
      { name: 'dart-lower', kind: 'seam', sa: 0, segs: [L(Lp, Tt)] },
      { name: 'dart-upper', kind: 'seam', sa: 0, segs: [L(Tt, U)] },
      { name: 'side-seam-upper', kind: 'seam', segs: reverseSegs([ssUp]) },
    ];
    Hs = ssLow[ssLow.length - 1].b;
  } else {
    sideEdges = [{ name: 'side-seam', kind: 'seam', segs: reverseSegs(SSf) }];
    Hs = SSf[SSf.length - 1].b;
  }
  const bustMarks = W ? [{ a: P(Ap.x - 0.8, Ap.y), b: P(Ap.x + 0.8, Ap.y), label: '', style: 'solid' }, { a: P(Ap.x, Ap.y - 0.8), b: P(Ap.x, Ap.y + 0.8), label: 'bust point', style: 'solid' }] : [];
  const pcx = Qf * 0.62, pw = 16.5, yp = yW + 8.5;
  const patch = o.pocketStyle === 'patch';
  const pocketMarks = patch
    ? [{ pts: [P(pcx - 8.75, yp - 2), P(pcx + 8.75, yp - 2), P(pcx + 8.75, yp + 18), P(pcx - 8.75, yp + 18), P(pcx - 8.75, yp - 2)], label: 'patch pocket (hip)', style: 'solid' }]
    : [{ a: P(pcx - pw / 2, yp), b: P(pcx + pw / 2, yp - 1.0), label: `hip pocket (flap) ${pw}`, style: 'solid' }];
  const chestX0 = 6.5, chestW = patch ? 11.5 : 10.5, cy = yAD - 1.5;
  const chestMarks = o.chestPocket ? (patch
    ? [{ pts: [P(chestX0, cy - 2), P(chestX0 + chestW, cy - 2), P(chestX0 + chestW, cy + 11), P(chestX0, cy + 11), P(chestX0, cy - 2)], label: 'chest patch pocket (LEFT front)', style: 'solid' }]
    : [{ a: P(chestX0, cy + 0.9), b: P(chestX0 + chestW, cy - 0.9), label: 'chest welt (LEFT front)', style: 'solid' }]) : [];

  const front = piece({
    id: 'front', name: 'Front', side: 'FRONT', qty: 'Cut 2 (mirror pair: left + right)', material: 'Self fabric',
    edges: [
      { name: 'neck', kind: 'seam', segs: [neckSeg] },
      { name: 'gorge', kind: 'seam', segs: [L(G, N)] },
      { name: 'lapel-top', kind: 'seam', segs: [L(N, Tp)] },
      { name: 'lapel-edge', kind: 'seam', segs: [lapelEdge] },
      { name: 'front-edge', kind: 'seam', segs: frontEdge },
      { name: 'hem', kind: 'hem', segs: [L(P(xhc, yHem), Hs)] },
      ...sideEdges,
      { name: 'armhole', kind: 'seam', segs: reverseSegs([armFront]) },
      { name: 'shoulder', kind: 'seam', segs: [L(tipF, HPS)] },
    ],
    grain: { a: P(Qf * 0.5, yAD + 8), b: P(Qf * 0.5, yHem - 8) },
    notches: [
      { edge: 'shoulder', at: Lsh * 0.5, count: 1 },
      hasDart
        ? { edge: 'side-seam', at: pathLength(SSf.slice(1)), count: 1, label: 'waist' }   // edge runs hem → dart, so the waist is this far from the hem
        : { edge: 'side-seam', at: pathLength(SSf) * 0.55, count: 1, label: 'waist' },
      { edge: 'armhole', at: AHf * 0.5, count: 1, label: 'F' },
      { edge: 'front-edge', at: yTop - yTop + 1.0, count: 1, label: 'break' },
    ],
    marks: [
      { a: B, b: Rt, label: 'roll line', style: 'dash' },
      { a: P(0, yTop - 4), b: P(0, yHem), label: 'button line', style: 'dash' },
      { a: P(0, yAD), b: P(Qf, yAD), label: 'chest line', style: 'dash' },
      { a: P(0, yW), b: P(Qf + dssw, yW), label: 'waist', style: 'dash' },
      { a: P(0, yH), b: P(Qf + dssh, yH), label: 'hip', style: 'dash' },
      ...dartMarks, ...bustMarks, ...pocketMarks, ...chestMarks,
    ],
    buttons: [{ p: P(0, yTop), r: 1.0 }, { p: P(0, yBtn2), r: 1.0 }],
    buttonholes: [{ p: P(-0.9, yTop), len: 2.6, vertical: false }, { p: P(-0.9, yBtn2), len: 2.6, vertical: false }],
    dims: [
      { a: P(0, yAD), b: P(Qf, yAD), label: `Front at chest ${r1(Qf)}`, off: -2.5 },
      { a: HPS, b: tipF, label: `Shoulder ${r1(Lsh)}`, off: -2.5 },
      { a: P(Qf + dsshem, yHem), b: P(Qf, yAD), label: `Side seam ${r1(pathLength(SSf))}`, off: 3 },
      { a: P(-e, yTop), b: P(-e, yHem), label: `Front edge to hem ${r1(yHem - yTop)}`, off: 3 },
    ],
    notes: [`Lapel ${o.lapelWidth} cm wide. ${W ? "Women's wrap: buttonholes on the LEFT front (wearer's left); buttons on the RIGHT." : "Buttonholes on the RIGHT front (wearer's right); buttons on the LEFT."} Waist dart intake ${r1(fd)} cm${W ? ` under the bust point` : ''}. Mark both pocket positions before cutting out.`,
      ...(W ? [hasDart ? `Bust dart: intake ${r1(dIn)} cm in the side seam, pointing at the bust point (stops 3 cm short). The side seam below the dart is ${r1(vy)} cm lower than the back — the dart takes it up.` : 'No bust dart (small bust − underbust difference, or switched off).'] : [])],
  });

  // ===== FRONT FACING =====
  const Sh1 = add(HPS, mul(unit(sub(tipF, HPS)), 4.2));
  const Hin = P(Math.max(-e + 7.0, xhc + 0.8), yHem);
  const xin = -e + 8.5;
  const innerEdge = [
    C(Hin, P(Hin.x + 0.3, Hin.y - 12), P(xin - 0.4, yAD + 10), P(xin, yAD)),
    C(P(xin, yAD), P(xin + 0.2, yAD - 8), P(Sh1.x - 0.3, Sh1.y + 8), Sh1),
  ];
  const facing = piece({
    id: 'front-facing', name: 'Front facing', side: 'FRONT', qty: 'Cut 2 (mirror pair); interface 2', material: 'Self fabric + interfacing',
    edges: [
      { name: 'shoulder', kind: 'seam', segs: [L(Sh1, HPS)] },
      { name: 'neck', kind: 'seam', segs: [neckSeg] },
      { name: 'gorge', kind: 'seam', segs: [L(G, N)] },
      { name: 'lapel-top', kind: 'seam', segs: [L(N, Tp)] },
      { name: 'lapel-edge', kind: 'seam', segs: [lapelEdge] },
      { name: 'front-edge', kind: 'seam', segs: frontEdge },
      { name: 'hem', kind: 'hem', segs: [L(P(xhc, yHem), Hin)] },
      { name: 'inner-edge', kind: 'edge', segs: innerEdge },
    ],
    grain: { a: P(xin - 1.5, yAD + 8), b: P(xin - 1.5, yHem - 8) },
    notches: [{ edge: 'lapel-edge', at: pathLength([lapelEdge]) * 0.5, count: 1 }, { edge: 'front-edge', at: 1.0, count: 1, label: 'break' }],
    marks: [{ a: B, b: Rt, label: 'roll line', style: 'dash' }],
    dims: [{ a: P(-e, yTop), b: P(-e, yHem), label: `Front edge ${r1(yHem - yTop)}`, off: 3 }],
    notes: ['Facing edge is finished (overlock) — no allowance on the inner edge. Same outer edges as the front, so lengths match exactly.'],
  });

  // ===== COLLAR (spring collar; under collar cut on bias with CB seam, top collar on fold) =====
  const backNeckLen = pathLength([backNeck]), neckSegLen = pathLength([neckSeg]);
  const Ln = backNeckLen + neckSegLen;
  const hc = o.collarHeight, phi = 0.60, Rn = Ln / phi, O = P(0, -Rn);
  const lowerArc = arcSegs(O, Rn, Math.PI / 2, Math.PI / 2 - phi);
  const upperArc = arcSegs(O, Rn + hc, Math.PI / 2 - phi, Math.PI / 2);
  const eL = lowerArc[lowerArc.length - 1].b, eU = upperArc[0].a;
  const collar = piece({
    id: 'collar', name: 'Collar', side: 'COLLAR', qty: 'Top collar: cut 1 on fold. Under collar: cut 2 on bias (add CB seam)', material: 'Self fabric (under collar: collar melton) + interfacing',
    edges: [
      { name: 'neck-seam', kind: 'seam', segs: lowerArc },
      { name: 'end', kind: 'seam', segs: [L(eL, eU)] },
      { name: 'outer-edge', kind: 'seam', segs: upperArc },
      { name: 'cb-fold', kind: 'fold', segs: [L(P(0, hc), P(0, 0))] },
    ],
    grain: { a: P(Math.min(4, Ln * 0.25), hc * 0.5), b: P(Math.min(4, Ln * 0.25) + 5, hc * 0.5) },
    notches: [{ edge: 'neck-seam', at: backNeckLen, count: 1, label: 'shoulder' }],
    marks: [{ a: P(0, 3.2), b: P(0.0 + 0.001, 3.2), label: '', style: 'dash' }],
    dims: [
      { a: P(0, 0), b: P(0, hc), label: `CB height ${hc}`, off: -3 },
      { a: P(0, hc), b: eU, label: `Outer edge ${r1(pathLength(upperArc))}`, off: 2.5 },
    ],
    notes: [`Neck seam ${r1(Ln)} cm = back neck ${r1(backNeckLen)} + front neck ${r1(neckSegLen)}. Outer edge is longer than the neck edge (spring): this makes the collar roll.`],
  });

  // ===== SLEEVE =====
  const sl = draftTwoPieceSleeve({
    bicep: m.bicep, bicepEase: E.bicep + o.sleeveWidthAdjust, capEase: E.capEase,
    armholeLength: AHb + AHf, armholeFront: AHf, armholeBack: AHb,
    centreLength: m.sleeveLength + o.sleeveLengthAdjust + 0.5,
    hemWidth: m.wrist + E.cuff, elbowWidth: m.elbow ? m.elbow + E.bicep * 0.6 : null,
  });
  if (!sl.info.reachable) warnings.push('Sleeve cap could not be fitted to the armhole length exactly — check armhole measurements.');
  const ratio = sl.info.capHeight / (AHb + AHf);
  if (ratio < 0.2 || ratio > 0.42) warnings.push(`Sleeve cap height ratio ${r1(ratio * 100) / 100} is outside the usual range 0.20–0.42.`);
  if (sl.info.hemWidth > sl.info.W) warnings.push('Sleeve hem is wider than the bicep line — check wrist and bicep.');
  const seamDiff = Math.max(Math.abs(sl.info.seamTopBack - sl.info.seamUnderBack), Math.abs(sl.info.seamTopFront - sl.info.seamUnderFront));
  if (seamDiff > 1.5) warnings.push(`Sleeve seams differ by ${r1(seamDiff)} cm — ease the longer (top) seam onto the under sleeve.`);

  // ===== POCKETS =====
  const pockets = [];
  if (patch) {
    pockets.push(piece({ id: 'patch-pocket', name: 'Patch pocket (hip)', side: 'FRONT', qty: 'Cut 2', material: 'Self fabric',
      edges: roundedRect(17.5, 20, 3.0, 'hem').map((x) => (x.name === 'top' ? { ...x, sa: 3.0 } : x)),
      grain: { a: P(8.75, 6), b: P(8.75, 15) }, marks: [{ a: P(0, 4), b: P(17.5, 4), label: 'top fold line', style: 'dash' }],
      dims: [{ a: P(0, 0), b: P(17.5, 0), label: '17.5', off: -2 }, { a: P(0, 0), b: P(0, 20), label: '20', off: -3 }] }));
    if (o.chestPocket) pockets.push(piece({ id: 'patch-chest', name: 'Patch pocket (chest)', side: 'FRONT', qty: 'Cut 1 (left front)', material: 'Self fabric',
      edges: roundedRect(11.5, 13, 2.0, 'hem').map((x) => (x.name === 'top' ? { ...x, sa: 3.0 } : x)),
      grain: { a: P(5.75, 4), b: P(5.75, 10) }, marks: [{ a: P(0, 3), b: P(11.5, 3), label: 'top fold line', style: 'dash' }],
      dims: [{ a: P(0, 0), b: P(11.5, 0), label: '11.5', off: -2 }, { a: P(0, 0), b: P(0, 13), label: '13', off: -3 }] }));
  } else {
    pockets.push(piece({ id: 'pocket-flap', name: 'Pocket flap', side: 'FRONT', qty: 'Cut 4 (2 outer + 2 under)', material: 'Self fabric',
      edges: roundedRect(pw, 5.5, 1.5, 'seam'),
      grain: { a: P(pw / 2 - 2, 2.7), b: P(pw / 2 + 2, 2.7) },
      dims: [{ a: P(0, 0), b: P(pw, 0), label: `${pw}`, off: -2 }, { a: P(0, 0), b: P(0, 5.5), label: '5.5', off: -3 }] }));
  }

  const pieces = [back, side, front, facing, collar, ...sl.pieces, ...pockets];

  const checks = {
    chestGarment: (SSb[0].a.x - CB[0].b.x) + SSf[0].a.x, chestExpected: Cg / 2,
    waistGarment: (SSb[0].b.x - CB[1].b.x) + SSf[0].b.x - fd, waistExpected: Hw,
    hipGarment: (SSb[1].b.x - CB[2].b.x) + SSf[1].b.x, hipExpected: Hh,
    sideSeamBack: pathLength(SSb), sideSeamFront: hasDart ? pathLength([ssUp]) + pathLength(ssLow) : pathLength(SSf),
    dartIntake: hasDart ? dist(U, Lp) : 0, dartLegDiff: hasDart ? Math.abs(dist(U, Tt) - dist(Lp, Tt)) : 0, dIn, vy,
    neckHalfActual: pathLength([backNeck]) + pathLength([frontNeck]), neckHalfTarget: T,
    collarNeck: pathLength(lowerArc), collarNeckTarget: Ln,
    shoulderBack: Lsh, shoulderFront: dist(HPS, tipF),
    capLength: sl.info.capLength, capTarget: sl.info.target, armholeTotal: AHb + AHf,
    sleeveSeamDiff: seamDiff, sleeve: sl.info, fd, cbdev, dssw, dssh, NW, FND, yAD, yW, yHem,
    armholeBackLen: AHb, armholeFrontLen: AHf,
  };
  const checkList = [
    { label: 'Chest: pattern width = body + ease', actual: checks.chestGarment, expected: checks.chestExpected },
    { label: 'Waist: back + side + front − dart = body + ease', actual: checks.waistGarment, expected: checks.waistExpected },
    { label: 'Hip: pattern width = body + ease', actual: checks.hipGarment, expected: checks.hipExpected },
    { label: hasDart ? 'Side seam: back panel = front (upper + below the bust dart)' : 'Side seam: back panel = front', actual: checks.sideSeamBack, expected: checks.sideSeamFront, ...(hasDart ? { tol: 0.2 } : {}) },
    ...(hasDart ? [{ label: 'Bust dart: both legs equal length', actual: checks.dartLegDiff, expected: 0, tol: 0.01 }, { label: 'Bust dart: opening = dart intake', actual: checks.dartIntake, expected: dIn, tol: 0.01 }] : []),
    { label: 'Neckline = (neck + ease) / 2', actual: checks.neckHalfActual, expected: checks.neckHalfTarget },
    { label: 'Collar neck seam = back neck + front neck', actual: checks.collarNeck, expected: checks.collarNeckTarget },
    { label: 'Front & back shoulder seams equal', actual: checks.shoulderFront, expected: checks.shoulderBack },
    { label: 'Sleeve cap = armhole + cap ease', actual: checks.capLength, expected: checks.capTarget },
    { label: 'Sleeve seams: top seam eased onto under seam by ≤ 2 cm (elbow ease)', actual: seamDiff, expected: 0, tol: 2.0 },
  ];

  const summary = [
    ['Garment', { 'mens-blazer': "Men's blazer", 'womens-blazer': "Women's blazer", 'womens-suit-jacket': "Women's suit jacket" }[garmentId] || "Men's suit jacket"], ['Fit', FIT_NAMES[o.fit] || o.fit],
    ['Chest', `${m.chest} (+${E.chest} ease) → garment ${r1(Cg)}`],
    ['Waist', `${m.waist} (+${E.waist}) ; Hip ${m.hip} (+${E.hip})`],
    ...(W ? [['Bust dart', hasDart ? `${r1(dIn)} cm intake (bust − underbust ${r1(Dcup)}); bust point ${r1(m.bustDepth)} down, ${r1(m.bustSpan)} span` : 'none']] : []),
    ['Neck', `${m.neck} (+${E.neck}) ; neck width ${r1(NW)}`],
    ['Shoulder', `${m.shoulderWidth} (+${E.shoulder}/side) ; slope ${m.shoulderSlope}`],
    ['Armhole', `depth ${m.armholeDepth} (+${E.armholeDepth}) ; length ${r1(AHb + AHf)}`],
    ['Sleeve', `length ${m.sleeveLength + o.sleeveLengthAdjust} ; bicep ${m.bicep} (+${r1(E.bicep + o.sleeveWidthAdjust)}) ; wrist ${m.wrist} (+${E.cuff})`],
    ['Jacket length', `${r1(m.jacketLength + o.lengthAdjust)} from nape ; back length ${m.backLength}`],
    ['Lapel / style', `${o.lapelWidth} cm notch lapel, 2 buttons, ${patch ? 'patch' : 'flap'} pockets`],
    ['Seam / hem allowance', `${o.sa} cm / ${o.hemSa} cm`],
  ];

  return { ok: true, pieces, warnings, assumed, checks, checkList, summary, options: o, ease: E, measurements: m, errors: [] };
}

export const draftMensSuitJacket = (raw, options = {}) =>
  draftMensJacket(raw, { pocketStyle: 'flap', lapelWidth: 8.5, cutaway: 8.0, ...options }, 'mens-suit-jacket');

// Women's blazer: same tailored block, women's ease, bust point + bust dart + waist dart under the bust,
// narrower lapel, patch pockets, no chest pocket by default.
export const draftWomensBlazer = (raw, options = {}) =>
  draftMensJacket(raw, { pocketStyle: 'patch', lapelWidth: 7.5, cutaway: 10.0, chestPocket: false, ...options }, 'womens-blazer');

// Women's suit jacket: women's blazer block with flap pockets and a slightly wider lapel.
export const draftWomensSuitJacket = (raw, options = {}) =>
  draftMensJacket(raw, { pocketStyle: 'flap', lapelWidth: 8.0, cutaway: 8.5, chestPocket: false, ...options }, 'womens-suit-jacket');
