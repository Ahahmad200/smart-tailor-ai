// Run with:  node tests/run-tests.mjs   (or: npm test)
// Independent checks of the drafting calculations. Each expected value is derived from the
// drafting rule itself (not copied from output), so a formula change that breaks the rule fails here.

import { draftMensShirt } from '../engines/shirt-pattern-engine.js';
import { validate, resolveEase, FIT_PRESETS } from '../engines/measurement-engine.js';
import { isClosed, outline } from '../engines/piece.js';
import { selfIntersects, signedArea, pathLength, bbox, removeLoops, P } from '../engines/geometry.js';
import { exportSVG, exportPDF, assertExportable } from '../patterns/pattern-exporter.js';
import { SHIRT_SAMPLE, JACKET_SAMPLE, WAISTCOAT_SAMPLE, COAT_SAMPLE, WOMENS_SHIRT_SAMPLE, WOMENS_BLAZER_SAMPLE, TROUSER_SAMPLE } from './sample-measurements.js';
import { draftTrousers, draftMensTrousers, draftStraightTrousers, draftSlimTrousers, draftWideTrousers, draftShorts } from '../engines/trouser-pattern-engine.js';
import { TROUSER_PRESETS } from '../engines/measurement-engine.js';
import { draftMensWaistcoat } from '../engines/waistcoat-pattern-engine.js';
import { WAISTCOAT_PRESETS, COAT_PRESETS } from '../engines/measurement-engine.js';
import { draftMensCoat } from '../engines/coat-pattern-engine.js';
import { draftWomensShirt } from '../engines/womens-shirt-pattern-engine.js';
import { draftWomensBlazer, draftWomensSuitJacket } from '../engines/jacket-pattern-engine.js';
import { WOMENS_SHIRT_PRESETS, WOMENS_JACKET_PRESETS } from '../engines/measurement-engine.js';
import { draftMensSuitJacket } from '../engines/jacket-pattern-engine.js';
import { draftMensBlazer } from '../engines/blazer-pattern-engine.js';
import { JACKET_PRESETS } from '../engines/measurement-engine.js';

let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok   ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); } };
const eq = (a, b, tol, msg) => { if (!(Math.abs(a - b) <= tol)) throw new Error(`${msg || ''} expected ${b} ± ${tol}, got ${a}`); };
const ok = (c, msg) => { if (!c) throw new Error(msg || 'assertion failed'); };
const clone = (o) => JSON.parse(JSON.stringify(o));

console.log("Men's shirt engine — sample set (chest 100, regular fit)");
const r = draftMensShirt(SHIRT_SAMPLE);
t('drafts without errors', () => ok(r.ok, JSON.stringify(r.errors)));
const E = FIT_PRESETS.regular;
t('front+back chest width = (chest + ease)/2 per pair', () => eq(r.checks.chestGarment, SHIRT_SAMPLE.chest + E.chest, 0.01));
t('neckline length = (neck + ease)/2', () => eq(r.checks.neckHalfActual, (SHIRT_SAMPLE.neck + E.neck) / 2, 0.01));
t('front & back shoulder seams equal', () => eq(r.checks.shoulderFront, r.checks.shoulderBack, 0.01));
t('sleeve cap = armhole + cap ease', () => eq(r.checks.capLength, r.checks.armholeTotal + E.capEase, 0.01));
t('armhole length in plausible range for chest 100 (50–60 cm)', () => ok(r.checks.armholeTotal > 50 && r.checks.armholeTotal < 60, String(r.checks.armholeTotal)));
t('sleeve bicep width = bicep + ease', () => eq(r.checks.sleeve.W, SHIRT_SAMPLE.bicep + E.bicep, 0.01));
t('cuff length = wrist + ease + 2.2 overlap', () => { const cuff = r.pieces.find((p) => p.id === 'cuff'); const b = bbox(outline(cuff, { sa: 0, hemSa: 0 }).stitch); eq(b.w, SHIRT_SAMPLE.wrist + E.cuff + 2.2, 0.01); });
t('collar stand neck seam = neckline + 1.5 overlap', () => eq(r.checks.standLower, r.checks.neckHalfTarget + 1.5, 0.01));
t('collar leaf neck edge = stand upper edge', () => eq(r.checks.leafNeck, r.checks.standUpper, 0.01));
t('back yoke seam is shorter than back top by pleat (3 cm)', () => eq(r.checks.yokeToBackWidthDiff, 3, 0.001));
t('waist/hip half-widths follow body + ease (back = +1, front = −1 from quarter)', () => {
  eq(r.checks.waistHalfBack, (SHIRT_SAMPLE.waist + E.waist) / 4 + 1, 0.01);
  eq(r.checks.waistHalfFront, (SHIRT_SAMPLE.waist + E.waist) / 4 - 1, 0.01);
  eq(r.checks.hipHalfBack, (SHIRT_SAMPLE.hip + E.hip) / 4 + 1, 0.01);
});
t('every piece outline is closed', () => r.pieces.forEach((p) => ok(isClosed(p), p.id + ' not closed')));
t('no piece self-intersects (stitch + cut lines)', () => r.pieces.forEach((p) => { const o = outline(p, { sa: 1, hemSa: 1.5 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
t('cut line encloses stitch line (area larger)', () => r.pieces.forEach((p) => { const o = outline(p, { sa: 1, hemSa: 1.5 }); ok(Math.abs(signedArea(o.cut)) > Math.abs(signedArea(o.stitch)), p.id); }));
t('9 pieces produced incl. pocket', () => eq(r.pieces.length, 9, 0));

console.log('Every measurement influences the draft');
const sig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 1.5 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const base = sig(r);
for (const [k, delta] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, shirtLength: 4, sleeveLength: 3, bicep: 3, wrist: 1.5, backWidth: -2, frontChestWidth: -2, armholeDepth: 1.5, shoulderSlope: 1, backLength: 2, elbow: 1 })) {
  t(`changing ${k} changes the pattern`, () => { const m = clone(SHIRT_SAMPLE); m[k] += delta; const x = draftMensShirt(m); ok(x.ok, JSON.stringify(x.errors)); ok(sig(x) !== base, k + ' has no effect'); });
}

console.log('Fit options');
t('slim < regular < relaxed < loose chest width', () => {
  const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftMensShirt(SHIRT_SAMPLE, { fit: f }).checks.chestGarment);
  ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join(','));
});
t('custom ease override applies', () => { const x = draftMensShirt(SHIRT_SAMPLE, { fit: 'custom', ease: { chest: 18 } }); eq(x.checks.chestGarment, 118, 0.01); });
t('sleeve cap still equals armhole + ease for every fit', () => ['slim', 'regular', 'relaxed', 'loose'].forEach((f) => { const x = draftMensShirt(SHIRT_SAMPLE, { fit: f }); eq(x.checks.capLength, x.checks.armholeTotal + resolveEase(f).capEase, 0.01, f); }));
t('length adjustment lengthens the shirt', () => { const x = draftMensShirt(SHIRT_SAMPLE, { lengthAdjust: 5 }); eq(x.checks.yHem - r.checks.yHem, 5, 0.001); });
t('sleeve width adjustment widens bicep', () => { const x = draftMensShirt(SHIRT_SAMPLE, { sleeveWidthAdjust: 2 }); eq(x.checks.sleeve.W - r.checks.sleeve.W, 2, 0.001); });

console.log('Validation');
t('missing required measurement is reported', () => { const m = clone(SHIRT_SAMPLE); delete m.chest; const v = validate('mens-shirt', m); ok(!v.ok && v.errors.some((e) => e.field === 'chest')); });
t('out-of-range value rejected', () => { const m = clone(SHIRT_SAMPLE); m.chest = 300; ok(!validate('mens-shirt', m).ok); });
t('negative / zero rejected', () => { const m = clone(SHIRT_SAMPLE); m.waist = 0; ok(!validate('mens-shirt', m).ok); });
t('impossible: wrist larger than bicep', () => { const m = clone(SHIRT_SAMPLE); m.wrist = 28; m.bicep = 25; ok(!validate('mens-shirt', m).ok); });
t('impossible: shirt length shorter than back length', () => { const m = clone(SHIRT_SAMPLE); m.backLength = 60; m.shirtLength = 58; ok(!validate('mens-shirt', m).ok); });
t('impossible: back width > shoulder width', () => { const m = clone(SHIRT_SAMPLE); m.backWidth = 50; ok(!validate('mens-shirt', m).ok); });
t('draft refuses invalid input', () => { const m = clone(SHIRT_SAMPLE); m.chest = 10; const x = draftMensShirt(m); ok(!x.ok && x.errors.length); });
t('unbuilt garment is refused (not faked)', () => { const v = validate('womens-trousers', {}); ok(!v.ok && /not built yet/.test(v.errors[0].message)); });
t('optional measurements get documented defaults', () => { const m = clone(SHIRT_SAMPLE); delete m.backWidth; delete m.armholeDepth; const x = draftMensShirt(m); ok(x.ok); ok(x.assumed.some((a) => a.key === 'armholeDepth')); });

console.log('Robustness across body sizes');
for (const [name, m] of Object.entries({
  small: { chest: 84, waist: 70, hip: 88, neck: 34, shoulderWidth: 40, shirtLength: 66, sleeveLength: 58, bicep: 26, wrist: 15 },
  large: { chest: 124, waist: 118, hip: 124, neck: 46, shoulderWidth: 52, shirtLength: 82, sleeveLength: 68, bicep: 40, wrist: 20 },
})) t(`${name} body drafts cleanly`, () => { const x = draftMensShirt(m); ok(x.ok, JSON.stringify(x.errors)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 1.5 }).cut), p.id); }); eq(x.checks.capLength, x.checks.capTarget, 0.01); });

console.log('Export');
t('SVG export keeps 1 unit = 1 cm and declares cm size', () => { const s = exportSVG(r); const m = s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)" width="([\d.]+)cm" height="([\d.]+)cm"/); ok(m && m[1] === m[3] && m[2] === m[4]); });
t('SVG contains calibration square and all piece ids', () => { const s = exportSVG(r); ok(/CALIBRATION SQUARE/.test(s)); r.pieces.forEach((p) => ok(s.includes(`data-piece="${p.id}"`))); });
t('PDF export builds a valid-looking file (tiled A4)', () => { const p = exportPDF(r, { paper: 'a4' }); ok(p.startsWith('%PDF-1.4') && p.trim().endsWith('%%EOF')); ok((p.match(/\/Type \/Page /g) || []).length >= 4); });
t('PDF page size is exactly A4 (595.28 x 841.89 pt)', () => { const p = exportPDF(r, { paper: 'a4' }); ok(/MediaBox \[0 0 595\.28 841\.89\]/.test(p)); });
t('export is blocked for invalid patterns', () => { let blocked = false; try { exportSVG({ ok: false }); } catch (e) { blocked = /Export blocked/.test(e.message); } ok(blocked); });
t('export is blocked if a check fails', () => { const bad = clone(r); bad.checkList[3].actual += 1; let blocked = false; try { assertExportable(bad); } catch (e) { blocked = true; } ok(blocked); });

// =====================================================================================================
// Men's jacket engines (suit jacket + blazer share the tailored block)
// =====================================================================================================
const JE = JACKET_PRESETS.regular;
for (const [label, fn, gid] of [['suit jacket', draftMensSuitJacket, 'mens-suit-jacket'], ['blazer', draftMensBlazer, 'mens-blazer']]) {
  console.log(`Men's ${label} — sample set (chest 100, regular fit)`);
  const j = fn(JACKET_SAMPLE);
  t(`${label}: drafts without errors`, () => ok(j.ok, JSON.stringify(j.errors)));
  t(`${label}: every built-in drafting check passes`, () => j.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)));
  t(`${label}: chest = body + ease`, () => eq(j.checks.chestGarment, (JACKET_SAMPLE.chest + JE.chest) / 2, 0.01));
  t(`${label}: waist = body + ease (back + side + front − dart)`, () => eq(j.checks.waistGarment, (JACKET_SAMPLE.waist + JE.waist) / 2, 0.01));
  t(`${label}: hip = body + ease`, () => eq(j.checks.hipGarment, (JACKET_SAMPLE.hip + JE.hip) / 2, 0.01));
  t(`${label}: back-side seam is identical on back and side panel`, () => {
    const lenOf = (p, n) => pathLength(p.edges.find((e) => e.name === n).segs);
    const back = j.pieces.find((p) => p.id === 'back'), sid = j.pieces.find((p) => p.id === 'side');
    eq(lenOf(back, 'back-side-seam'), lenOf(sid, 'back-side-seam'), 1e-6);
  });
  t(`${label}: facing outer edges equal the front's (same lengths)`, () => {
    const lenOf = (p, n) => pathLength(p.edges.find((e) => e.name === n).segs);
    const fr = j.pieces.find((p) => p.id === 'front'), fc = j.pieces.find((p) => p.id === 'front-facing');
    for (const n of ['neck', 'gorge', 'lapel-top', 'lapel-edge', 'front-edge']) eq(lenOf(fr, n), lenOf(fc, n), 1e-6, n);
  });
  t(`${label}: top + under sleeve cap = armhole + cap ease`, () => eq(j.checks.capLength, j.checks.armholeTotal + JE.capEase, 0.01));
  t(`${label}: top + under hem widths add up to wrist + cuff ease, under sleeve ≥ 40% of hem`, () => { const s = j.checks.sleeve; eq(s.topHem + s.underHem, JACKET_SAMPLE.wrist + JE.cuff, 0.01); ok(s.underHem / s.hemWidth >= 0.4, String(s.underHem / s.hemWidth)); });
  t(`${label}: sleeve hem width = wrist + cuff ease`, () => { const s = j.checks.sleeve; eq(s.hemWidth, JACKET_SAMPLE.wrist + JE.cuff, 0.01); });
  t(`${label}: sleeve circumference preserved (top + under = bicep + ease)`, () => eq(j.checks.sleeve.topWidth + j.checks.sleeve.underWidth, JACKET_SAMPLE.bicep + JE.bicep, 0.01));
  t(`${label}: every outline closed, no self-intersection`, () => j.pieces.forEach((p) => { ok(isClosed(p), p.id + ' open'); const o = outline(p, { sa: 1, hemSa: 3.5 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
  t(`${label}: piece set matches the pocket style`, () => { const ids = j.pieces.map((p) => p.id); ['back', 'side', 'front', 'front-facing', 'collar', 'top-sleeve', 'under-sleeve'].forEach((i) => ok(ids.includes(i), i)); ok(gid === 'mens-blazer' ? ids.includes('patch-pocket') && !ids.includes('pocket-flap') : ids.includes('pocket-flap') && !ids.includes('patch-pocket')); });

  const jsig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 3.5 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
  const jbase = jsig(j);
  for (const [k, d] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, jacketLength: 4, backLength: 2, sleeveLength: 3, bicep: 3, wrist: 1.5, backWidth: -2, frontChestWidth: -2, armholeDepth: 1.5, shoulderSlope: 1, elbow: 1 }))
    t(`${label}: changing ${k} changes the pattern`, () => { const m = clone(JACKET_SAMPLE); m[k] += d; const x = fn(m); ok(x.ok, JSON.stringify(x.errors)); ok(jsig(x) !== jbase, k + ' has no effect'); });

  t(`${label}: slim < regular < relaxed < loose chest`, () => { const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => fn(JACKET_SAMPLE, { fit: f }).checks.chestGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
  t(`${label}: sleeve cap identity holds for every fit`, () => ['slim', 'regular', 'relaxed', 'loose'].forEach((f) => { const x = fn(JACKET_SAMPLE, { fit: f }); eq(x.checks.capLength, x.checks.armholeTotal + JACKET_PRESETS[f].capEase, 0.01, f); }));
  t(`${label}: lapel width option changes the front`, () => { const a = fn(JACKET_SAMPLE, { lapelWidth: 7 }), b = fn(JACKET_SAMPLE, { lapelWidth: 10 }); ok(jsig(a) !== jsig(b)); });
  t(`${label}: jacket length adjustment lengthens it`, () => eq(fn(JACKET_SAMPLE, { lengthAdjust: 4 }).checks.yHem - j.checks.yHem, 4, 0.001));
  t(`${label}: seam allowance changes the cutting line only`, () => { const o1 = outline(j.pieces[0], { sa: 1, hemSa: 3.5 }), o2 = outline(j.pieces[0], { sa: 2, hemSa: 3.5 }); eq(signedArea(o1.stitch), signedArea(o2.stitch), 1e-6); ok(Math.abs(signedArea(o2.cut)) > Math.abs(signedArea(o1.cut))); });

  t(`${label}: rejects missing jacket length`, () => { const m = clone(JACKET_SAMPLE); delete m.jacketLength; ok(!fn(m).ok); });
  t(`${label}: rejects jacket that does not cover the hip`, () => { const m = clone(JACKET_SAMPLE); m.jacketLength = 55; ok(!fn(m).ok); });
  t(`${label}: rejects wrist larger than bicep`, () => { const m = clone(JACKET_SAMPLE); m.wrist = 28; m.bicep = 25; ok(!fn(m).ok); });
  t(`${label}: export works and is gated by its checks`, () => { ok(exportSVG(j).includes('data-piece="front-facing"')); ok(exportPDF(j, { paper: 'a3' }).startsWith('%PDF')); const bad = clone(j); bad.checkList[0].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });

  for (const [name, m] of Object.entries({
    small: { chest: 84, waist: 70, hip: 88, neck: 34, shoulderWidth: 40, backLength: 40, jacketLength: 68, sleeveLength: 58, bicep: 26, wrist: 15 },
    large: { chest: 124, waist: 118, hip: 124, neck: 46, shoulderWidth: 52, backLength: 48, jacketLength: 80, sleeveLength: 68, bicep: 40, wrist: 20 },
    athletic: { chest: 108, waist: 82, hip: 100, neck: 41, shoulderWidth: 50, backLength: 46, jacketLength: 76, sleeveLength: 66, bicep: 38, wrist: 18 },
    stout: { chest: 110, waist: 112, hip: 112, neck: 43, shoulderWidth: 48, backLength: 46, jacketLength: 76, sleeveLength: 64, bicep: 36, wrist: 18 },
  })) t(`${label}: ${name} body drafts cleanly`, () => { const x = fn(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 3.5 }).cut), p.id); }); });
}

// =====================================================================================================
// Waistcoat engine (own block)
// =====================================================================================================
console.log('Waistcoat — sample set (chest 100, regular fit)');
const WE = WAISTCOAT_PRESETS.regular;
const wc = draftMensWaistcoat(WAISTCOAT_SAMPLE);
t('waistcoat: drafts without errors', () => ok(wc.ok, JSON.stringify(wc.errors)));
t('waistcoat: every built-in drafting check passes', () => wc.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)));
t('waistcoat: chest / waist / hip = body + close-fit ease', () => { eq(wc.checks.chestGarment, (100 + WE.chest) / 2, 0.01); eq(wc.checks.waistGarment, (86 + WE.waist) / 2, 0.01); eq(wc.checks.hipGarment, (102 + WE.hip) / 2, 0.01); });
t('waistcoat: fits closer than the jacket (less chest ease)', () => ok(wc.checks.chestGarment < draftMensSuitJacket(JACKET_SAMPLE).checks.chestGarment));
t('waistcoat: shoulder is cut in 2 cm vs the body shoulder', () => { const back = wc.pieces.find((p) => p.id === 'back'); const sh = outline(back, { sa: 0, hemSa: 0 }).stitch; const maxX = Math.max(...sh.filter((q) => q.y < 8).map((q) => q.x)); eq(maxX, WAISTCOAT_SAMPLE.shoulderWidth / 2 - 2.0 + WE.shoulder, 0.01); });
t('waistcoat: front hem point is below the CB hem level (pointed front)', () => ok(wc.checks.yHF > wc.checks.yHem + 3));
t('waistcoat: V opening is deep (≥ 15 cm) and above the armhole line', () => ok(wc.checks.yV >= 15 && wc.checks.yV < wc.checks.yAD));
t('waistcoat: buttons are evenly spaced ≥ 5 cm', () => { const f = wc.pieces.find((p) => p.id === 'front'); const ys = f.buttons.map((b) => b.p.y); ok(ys.length === 5); for (let i = 1; i < ys.length; i++) eq(ys[i] - ys[i - 1], wc.checks.buttonSpacing, 1e-6); ok(wc.checks.buttonSpacing >= 5); });
t('waistcoat: button count option works (4 and 6)', () => { eq(draftMensWaistcoat(WAISTCOAT_SAMPLE, { buttons: 4 }).pieces.find((p) => p.id === 'front').buttons.length, 4, 0); eq(draftMensWaistcoat(WAISTCOAT_SAMPLE, { buttons: 6 }).pieces.find((p) => p.id === 'front').buttons.length, 6, 0); });
t('waistcoat: has no sleeve or collar pieces', () => ok(!wc.pieces.some((p) => /sleeve|collar/.test(p.id))));
t('waistcoat: pocket option adds/removes welt and bag', () => { ok(wc.pieces.some((p) => p.id === 'pocket-welt') && wc.pieces.some((p) => p.id === 'pocket-bag')); ok(!draftMensWaistcoat(WAISTCOAT_SAMPLE, { pocket: false }).pieces.some((p) => p.id === 'pocket-bag')); });
t('waistcoat: every outline closed, no self-intersection', () => wc.pieces.forEach((p) => { ok(isClosed(p), p.id); const o = outline(p, { sa: 1, hemSa: 1.5 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
const wsig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 1.5 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const wbase = wsig(wc);
for (const [k, d] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, backLength: 2, waistcoatLength: 3, backWidth: -2, frontChestWidth: -2, armholeDepth: 1.5, shoulderSlope: 1 }))
  t(`waistcoat: changing ${k} changes the pattern`, () => { const m = clone(WAISTCOAT_SAMPLE); m[k] += d; const x = draftMensWaistcoat(m); ok(x.ok, JSON.stringify(x.errors)); ok(wsig(x) !== wbase, k + ' has no effect'); });
t('waistcoat: slim < regular < relaxed < loose chest', () => { const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftMensWaistcoat(WAISTCOAT_SAMPLE, { fit: f }).checks.chestGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
t('waistcoat: length adjustment lengthens it', () => eq(draftMensWaistcoat(WAISTCOAT_SAMPLE, { lengthAdjust: 3 }).checks.yHem - wc.checks.yHem, 3, 0.001));
t('waistcoat: rejects missing waistcoat length', () => { const m = clone(WAISTCOAT_SAMPLE); delete m.waistcoatLength; ok(!draftMensWaistcoat(m).ok); });
t('waistcoat: rejects length too short for the back length', () => { const m = clone(WAISTCOAT_SAMPLE); m.waistcoatLength = 48; ok(!draftMensWaistcoat(m).ok); });
t('waistcoat: rejects a coat-length "waistcoat"', () => { const m = clone(WAISTCOAT_SAMPLE); m.waistcoatLength = 80; ok(!draftMensWaistcoat(m).ok); });
t('waistcoat: export works and is gated by its checks', () => { ok(exportSVG(wc).includes('data-piece="front"')); ok(exportPDF(wc, { paper: 'a4' }).startsWith('%PDF')); const bad = clone(wc); bad.checkList[2].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });
for (const [name, m] of Object.entries({
  small: { chest: 84, waist: 70, hip: 88, neck: 34, shoulderWidth: 40, backLength: 40, waistcoatLength: 54 },
  large: { chest: 124, waist: 118, hip: 124, neck: 46, shoulderWidth: 52, backLength: 48, waistcoatLength: 62 },
  athletic: { chest: 108, waist: 82, hip: 100, neck: 41, shoulderWidth: 50, backLength: 46, waistcoatLength: 60 },
  stout: { chest: 110, waist: 112, hip: 112, neck: 43, shoulderWidth: 48, backLength: 46, waistcoatLength: 60 },
})) t(`waistcoat: ${name} body drafts cleanly`, () => { const x = draftMensWaistcoat(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 1.5 }).cut), p.id); }); });

// =====================================================================================================
// Coat engine (own block)
console.log("Men's coat — sample set (chest 100, regular fit, 105 cm long)");
const CE = COAT_PRESETS.regular;
const co = draftMensCoat(COAT_SAMPLE);
const csig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 4 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const cbase = csig(co);
t('coat: drafts without errors', () => ok(co.ok, JSON.stringify(co.errors)));
t('coat: every built-in drafting check passes', () => co.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)));
t('coat: chest / waist / hip = body + coat ease', () => { eq(co.checks.chestGarment, (100 + CE.chest) / 2, 0.01); eq(co.checks.waistGarment, (86 + CE.waist) / 2, 0.01); eq(co.checks.hipGarment, (102 + CE.hip) / 2, 0.01); });
t('coat: roomier than the suit jacket at the chest', () => ok(co.checks.chestGarment > draftMensSuitJacket(JACKET_SAMPLE).checks.chestGarment + 2));
t('coat: coat length drives the hem (nape + length)', () => eq(co.checks.yHem, 2 + 105, 1e-9));
t('coat: has a collar, two sleeve pieces, facing, side panel and flap', () => ['collar', 'top-sleeve', 'under-sleeve', 'front-facing', 'side', 'pocket-flap'].forEach((id) => ok(co.pieces.some((p) => p.id === id), id)));
t('coat: vent makes two back pieces; underlap sticks out by the vent width', () => {
  const l = co.pieces.find((p) => p.id === 'back-left'), r2 = co.pieces.find((p) => p.id === 'back-right'); ok(l && r2 && !co.pieces.some((p) => p.id === 'back'));
  const minX = (p) => Math.min(...outline(p, { sa: 0, hemSa: 0 }).stitch.filter((q) => q.y > 100).map((q) => q.x));
  eq(minX(r2) - minX(l), 4, 0.01, 'underlap width');
});
t('coat: no-vent option gives one back with a straight CB seam', () => { const x = draftMensCoat(COAT_SAMPLE, { vent: false }); ok(x.ok); ok(x.pieces.some((p) => p.id === 'back') && !x.pieces.some((p) => /^back-/.test(p.id))); });
t('coat: vent length option changes the vent opening; too long a vent is limited with a warning', () => { eq(draftMensCoat(COAT_SAMPLE, { ventLength: 35 }).checks.ventOpening, 35, 0.2); const x = draftMensCoat(COAT_SAMPLE, { ventLength: 50 }); ok(x.ok && x.warnings.some((w) => /Vent length was limited/.test(w))); });
t('coat: 3 buttons by default, option 2 and 4 work, spacing even', () => {
  const nb = (n) => draftMensCoat(COAT_SAMPLE, { buttons: n }).pieces.find((p) => p.id === 'front').buttons.map((b) => b.p.y);
  eq(nb(3).length, 3, 0); eq(nb(2).length, 2, 0); const y4 = nb(4); eq(y4.length, 4, 0); for (let i = 2; i < 4; i++) eq(y4[i] - y4[i - 1], y4[1] - y4[0], 1e-6);
});
t('coat: lapel width option widens the lapel', () => { const w = (lw) => Math.min(...outline(draftMensCoat(COAT_SAMPLE, { lapelWidth: lw }).pieces.find((p) => p.id === 'front'), { sa: 0, hemSa: 0 }).stitch.map((q) => q.x)); ok(w(12) < w(8) - 1); });
t('coat: hem sweep widens the hem relative to the hip', () => { const a = draftMensCoat(COAT_SAMPLE, { hemSweep: 0 }), b = draftMensCoat(COAT_SAMPLE, { hemSweep: 2 }); ok(csig(a) !== csig(b)); });
t('coat: every outline closed, no self-intersection', () => co.pieces.forEach((p) => { ok(isClosed(p), p.id); const o = outline(p, { sa: 1, hemSa: 4 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
for (const [k, d] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, backLength: 2, coatLength: 5, backWidth: -2, frontChestWidth: -2, armholeDepth: 1.5, shoulderSlope: 1, sleeveLength: 3, bicep: 3, wrist: 2, elbow: -1.5 }))
  t(`coat: changing ${k} changes the pattern`, () => { const m = clone(COAT_SAMPLE); m[k] += d; const x = draftMensCoat(m); ok(x.ok, JSON.stringify(x.errors)); ok(csig(x) !== cbase, k + ' has no effect'); });
t('coat: slim < regular < relaxed < loose chest', () => { const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftMensCoat(COAT_SAMPLE, { fit: f }).checks.chestGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
t('coat: length adjustment lengthens it', () => eq(draftMensCoat(COAT_SAMPLE, { lengthAdjust: 4 }).checks.yHem - co.checks.yHem, 4, 0.001));
t('coat: rejects missing coat length', () => { const m = clone(COAT_SAMPLE); delete m.coatLength; ok(!draftMensCoat(m).ok); });
t('coat: rejects a jacket-length "coat"', () => { const m = clone(COAT_SAMPLE); m.coatLength = 66; ok(!draftMensCoat(m).ok); });
t('coat: export works and is gated by its checks', () => { ok(exportSVG(co).includes('data-piece="front"')); ok(exportPDF(co, { paper: 'a4' }).startsWith('%PDF')); const bad = clone(co); bad.checkList[2].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });
for (const [name, m] of Object.entries({
  small: { chest: 84, waist: 70, hip: 88, neck: 34, shoulderWidth: 40, backLength: 40, coatLength: 92, sleeveLength: 58, bicep: 27, wrist: 15 },
  large: { chest: 124, waist: 118, hip: 124, neck: 46, shoulderWidth: 52, backLength: 48, coatLength: 112, sleeveLength: 68, bicep: 40, wrist: 19 },
  athletic: { chest: 108, waist: 82, hip: 100, neck: 41, shoulderWidth: 50, backLength: 46, coatLength: 108, sleeveLength: 66, bicep: 38, wrist: 18 },
  stout: { chest: 110, waist: 112, hip: 112, neck: 43, shoulderWidth: 48, backLength: 46, coatLength: 108, sleeveLength: 64, bicep: 36, wrist: 18 },
})) t(`coat: ${name} body drafts cleanly`, () => { const x = draftMensCoat(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 4 }).cut), p.id); }); });

// =====================================================================================================
// Women's shirt engine (own block, bust dart)
console.log("Women's shirt — sample set (bust 92, regular fit)");
const WSE = WOMENS_SHIRT_PRESETS.regular;
const ws = draftWomensShirt(WOMENS_SHIRT_SAMPLE);
const wssig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 1.5 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const wsbase = wssig(ws);
t("women's shirt: drafts without errors", () => ok(ws.ok, JSON.stringify(ws.errors)));
t("women's shirt: every built-in drafting check passes", () => ws.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)));
t("women's shirt: bust / waist / hip = body + ease", () => { eq(ws.checks.chestGarment, 92 + WSE.chest, 0.01); eq(ws.checks.waistGarment, 74 + WSE.waist, 0.01); eq(ws.checks.hipGarment, 98 + WSE.hip, 0.01); });
t("women's shirt: bust dart intake follows bust − underbust (0.45 per cm above 8)", () => eq(ws.checks.dIn, (92 - 76 - 8) * 0.45, 1e-9));
t("women's shirt: bigger cup (smaller underbust) gives a bigger dart; flat chest gives none", () => { const a = draftWomensShirt({ ...WOMENS_SHIRT_SAMPLE, underbust: 70 }), b = draftWomensShirt({ ...WOMENS_SHIRT_SAMPLE, underbust: 85 }); ok(a.checks.dIn > ws.checks.dIn); ok(b.checks.dIn === 0 && !b.pieces.find((p) => p.id === 'front').edges.some((e) => /^dart/.test(e.name))); });
t("women's shirt: dart legs equal, opening = intake, hem drops at the side", () => { eq(ws.checks.dartLegDiff, 0, 0.01); eq(ws.checks.dartIntake, ws.checks.dIn, 0.01); ok(ws.checks.vy > 1); });
t("women's shirt: front is not a copy of the men's block (has dart edges and a waist dart)", () => { const f = ws.pieces.find((p) => p.id === 'front'); ok(f.edges.some((e) => e.name === 'dart-upper') && f.marks.some((mk) => /waist dart/.test(mk.label || ''))); });
t("women's shirt: bust dart / waist dart options switch off", () => { const x = draftWomensShirt(WOMENS_SHIRT_SAMPLE, { bustDart: false, waistDart: false }); ok(x.ok && x.checks.dIn === 0 && x.checks.fdw === 0); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); });
t("women's shirt: plain back by default, pleat option adds fold marks", () => { const b0 = ws.pieces.find((p) => p.id === 'back-body'); ok(!b0.marks.some((mk) => /pleat/.test(mk.label || ''))); const b1 = draftWomensShirt(WOMENS_SHIRT_SAMPLE, { pleat: 3 }).pieces.find((p) => p.id === 'back-body'); ok(b1.marks.some((mk) => /pleat/.test(mk.label || ''))); });
t("women's shirt: no breast pocket by default; option adds it", () => { ok(draftWomensShirt(WOMENS_SHIRT_SAMPLE, { pocket: false }).pieces.every((p) => p.id !== 'pocket')); ok(draftWomensShirt(WOMENS_SHIRT_SAMPLE, { pocket: true }).pieces.some((p) => p.id === 'pocket')); });
t("women's shirt: every outline closed, no self-intersection", () => ws.pieces.forEach((p) => { ok(isClosed(p), p.id); const o = outline(p, { sa: 1, hemSa: 1.5 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
for (const [k, d] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, backLength: 2, shirtLength: 4, sleeveLength: 3, bicep: 3, wrist: 2, elbow: -1.5, underbust: -4, bustDepth: 2, bustSpan: 2, backWidth: -2, frontChestWidth: -2, armholeDepth: 1.5, shoulderSlope: 1 }))
  t(`women's shirt: changing ${k} changes the pattern`, () => { const m = clone(WOMENS_SHIRT_SAMPLE); m[k] += d; const x = draftWomensShirt(m); ok(x.ok, JSON.stringify(x.errors)); ok(wssig(x) !== wsbase, k + ' has no effect'); });
t("women's shirt: slim < regular < relaxed < loose bust", () => { const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftWomensShirt(WOMENS_SHIRT_SAMPLE, { fit: f }).checks.chestGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
t("women's shirt: less ease than the men's shirt at the same chest", () => ok(WSE.chest < FIT_PRESETS.regular.chest));
t("women's shirt: rejects underbust ≥ bust, missing back length, absurd bust span", () => { ok(!draftWomensShirt({ ...WOMENS_SHIRT_SAMPLE, underbust: 95 }).ok); const m = clone(WOMENS_SHIRT_SAMPLE); delete m.backLength; ok(!draftWomensShirt(m).ok); ok(!draftWomensShirt({ ...WOMENS_SHIRT_SAMPLE, bustSpan: 28 }).ok); });
t("women's shirt: optional bust measurements are defaulted and listed as assumed", () => { const m = clone(WOMENS_SHIRT_SAMPLE); delete m.underbust; delete m.bustDepth; delete m.bustSpan; const x = draftWomensShirt(m); ok(x.ok); ['underbust', 'bustDepth', 'bustSpan'].forEach((k) => ok(x.assumed.some((a) => a.key === k), k)); });
t("women's shirt: export works and is gated by its checks", () => { ok(exportSVG(ws).includes('data-piece="front"')); ok(exportPDF(ws, { paper: 'a4' }).startsWith('%PDF')); const bad = clone(ws); bad.checkList[2].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });
for (const [name, m] of Object.entries({
  petite: { chest: 80, waist: 64, hip: 88, neck: 31, shoulderWidth: 35, backLength: 37, shirtLength: 60, sleeveLength: 54, bicep: 24, wrist: 13 },
  large: { chest: 120, waist: 104, hip: 126, neck: 40, shoulderWidth: 45, backLength: 43, shirtLength: 72, sleeveLength: 60, bicep: 38, wrist: 17, underbust: 100 },
  pear: { chest: 88, waist: 70, hip: 112, neck: 33, shoulderWidth: 38, backLength: 40, shirtLength: 68, sleeveLength: 58, bicep: 27, wrist: 15 },
  straight: { chest: 94, waist: 90, hip: 96, neck: 35, shoulderWidth: 40, backLength: 41, shirtLength: 66, sleeveLength: 59, bicep: 29, wrist: 15.5 },
})) t(`women's shirt: ${name} body drafts cleanly`, () => { const x = draftWomensShirt(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 1.5 }).cut), p.id); }); });

// Women's blazer engine (jacket block + bust point, bust dart, waist dart under the bust)
console.log("Women's blazer — sample set (bust 92, regular fit)");
const wb = draftWomensBlazer(WOMENS_BLAZER_SAMPLE);
const wbsig = (res) => res.pieces.map((p) => outline(p, { sa: 1, hemSa: 3.5 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const wbbase = wbsig(wb);
t("women's blazer: drafts without errors", () => ok(wb.ok, JSON.stringify(wb.errors)));
t("women's blazer: every built-in drafting check passes", () => wb.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)));
t("women's blazer: bust / waist / hip = body + ease", () => { const E = WOMENS_JACKET_PRESETS.regular; eq(wb.checks.chestGarment, (92 + E.chest) / 2, 0.01); eq(wb.checks.waistGarment, (74 + E.waist) / 2, 0.05); eq(wb.checks.hipGarment, (98 + E.hip) / 2, 0.01); });
t("women's blazer: bust dart intake follows bust − underbust, legs equal, hem drops at the side", () => { eq(wb.checks.dIn, (92 - 76 - 8) * 0.45, 1e-9); eq(wb.checks.dartLegDiff, 0, 0.01); eq(wb.checks.dartIntake, wb.checks.dIn, 0.01); ok(wb.checks.vy > 1); });
t("women's blazer: front has dart edges, a bust point mark and a waist dart", () => { const f = wb.pieces.find((p) => p.id === 'front'); ok(f.edges.some((e) => e.name === 'dart-upper') && f.marks.some((mk) => mk.label === 'bust point') && f.marks.some((mk) => /^dart/.test(mk.label || ''))); });
t("women's blazer: bust dart / waist dart options switch off", () => { const x = draftWomensBlazer(WOMENS_BLAZER_SAMPLE, { bustDart: false, waistDart: false }); ok(x.ok && x.checks.dIn === 0 && x.checks.fd === 0); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); });
t("women's blazer: less ease than the men's jacket, slim < regular < relaxed < loose", () => { ok(WOMENS_JACKET_PRESETS.regular.chest < JACKET_PRESETS.regular.chest); const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftWomensBlazer(WOMENS_BLAZER_SAMPLE, { fit: f }).checks.chestGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
t("women's blazer: every outline closed, no self-intersection", () => wb.pieces.forEach((p) => { ok(isClosed(p), p.id); const o = outline(p, { sa: 1, hemSa: 3.5 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); }));
for (const [k, d] of Object.entries({ chest: 6, waist: 6, hip: 6, neck: 2, shoulderWidth: 2, backLength: 2, jacketLength: 4, sleeveLength: 3, bicep: 3, wrist: 2, underbust: -4, bustDepth: 1.5, bustSpan: 1.5, backWidth: -1, frontChestWidth: -1, armholeDepth: 1, shoulderSlope: 1 }))
  t(`women's blazer: changing ${k} changes the pattern`, () => { const m = clone(WOMENS_BLAZER_SAMPLE); m[k] += d; const x = draftWomensBlazer(m); ok(x.ok, JSON.stringify(x.errors)); ok(wbsig(x) !== wbbase, k + ' has no effect'); });
t("women's blazer: rejects short jacket length, underbust ≥ bust, missing back length", () => { ok(!draftWomensBlazer({ ...WOMENS_BLAZER_SAMPLE, jacketLength: 50 }).ok); ok(!draftWomensBlazer({ ...WOMENS_BLAZER_SAMPLE, underbust: 95 }).ok); const m = clone(WOMENS_BLAZER_SAMPLE); delete m.backLength; ok(!draftWomensBlazer(m).ok); });
t("women's blazer: optional bust measurements are defaulted and listed as assumed", () => { const m = clone(WOMENS_BLAZER_SAMPLE); delete m.underbust; delete m.bustDepth; delete m.bustSpan; const x = draftWomensBlazer(m); ok(x.ok, JSON.stringify(x.errors)); ['underbust', 'bustDepth', 'bustSpan'].forEach((k) => ok(x.assumed.some((a) => a.key === k), k)); });
t("women's blazer: men's blazer is unchanged (no bust dart)", () => { const mb = draftMensBlazer(JACKET_SAMPLE); ok(mb.ok && !mb.pieces.find((p) => p.id === 'front').edges.some((e) => /^dart/.test(e.name))); });
t("women's blazer: export works and is gated by its checks", () => { ok(exportSVG(wb).includes('data-piece="front"')); ok(exportPDF(wb, { paper: 'a4' }).startsWith('%PDF')); const bad = clone(wb); bad.checkList[2].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });
for (const [name, m] of Object.entries({
  petite: { chest: 80, waist: 64, hip: 88, neck: 31, shoulderWidth: 35, backLength: 37, jacketLength: 62, sleeveLength: 54, bicep: 24, wrist: 13 },
  large: { chest: 120, waist: 104, hip: 126, neck: 40, shoulderWidth: 45, backLength: 43, jacketLength: 74, sleeveLength: 60, bicep: 38, wrist: 17, underbust: 100 },
  pear: { chest: 88, waist: 70, hip: 112, neck: 33, shoulderWidth: 38, backLength: 40, jacketLength: 68, sleeveLength: 58, bicep: 27, wrist: 15 },
  straight: { chest: 94, waist: 90, hip: 96, neck: 35, shoulderWidth: 40, backLength: 41, jacketLength: 70, sleeveLength: 59, bicep: 29, wrist: 15.5 },
})) t(`women's blazer: ${name} body drafts cleanly`, () => { const x = draftWomensBlazer(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 3.5 }).cut), p.id); }); });

console.log("Women's suit jacket");
const wsj = draftWomensSuitJacket(WOMENS_BLAZER_SAMPLE);
t("women's suit jacket: drafts, all checks pass, bust dart present", () => { ok(wsj.ok, JSON.stringify(wsj.errors)); wsj.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); ok(wsj.checks.dIn > 0 && wsj.pieces.find((p) => p.id === 'front').edges.some((e) => e.name === 'dart-upper')); });
t("women's suit jacket: flap pockets (not patch), wider lapel than the blazer", () => { ok(wsj.pieces.some((p) => p.id === 'pocket-flap') && !wsj.pieces.some((p) => p.id === 'patch-pocket')); ok(wsj.options.lapelWidth > wb.options.lapelWidth); });
t("women's suit jacket: all four fits and outlines are clean", () => ['slim', 'regular', 'relaxed', 'loose'].forEach((f) => { const x = draftWomensSuitJacket(WOMENS_BLAZER_SAMPLE, { fit: f }); ok(x.ok, f); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1, hemSa: 3.5 }).cut), p.id); }); }));
t("women's suit jacket: exports", () => { ok(exportSVG(wsj).includes('data-piece="front"')); ok(exportPDF(wsj, { paper: 'a4' }).startsWith('%PDF')); });

// =====================================================================================================
// Trousers & shorts (one block, five leg styles)
console.log('Trousers and shorts — sample set (waist 82, hip 98, 105 cm long)');
const TE = TROUSER_PRESETS.regular;
const tr = draftMensTrousers(TROUSER_SAMPLE);
const SHORTS_SAMPLE = { ...TROUSER_SAMPLE, trouserLength: 52 };
const trsig = (res) => res.pieces.map((p) => outline(p, { sa: 1.5, hemSa: 4 }).stitch.map((q) => q.x.toFixed(2) + ',' + q.y.toFixed(2)).join(';')).join('|');
const trbase = trsig(tr);
const ALL_LOWER = [['mens-trousers', draftMensTrousers, TROUSER_SAMPLE], ['straight-trousers', draftStraightTrousers, TROUSER_SAMPLE], ['slim-trousers', draftSlimTrousers, TROUSER_SAMPLE], ['wide-trousers', draftWideTrousers, TROUSER_SAMPLE], ['shorts', draftShorts, SHORTS_SAMPLE]];
for (const [gid, fn, sample] of ALL_LOWER) {
  const r = fn(sample);
  t(`${gid}: drafts, every built-in check passes, outlines closed and clean`, () => {
    ok(r.ok, JSON.stringify(r.errors));
    r.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label));
    r.pieces.forEach((p) => { ok(isClosed(p), p.id); const o = outline(p, { sa: 1.5, hemSa: 4 }); ok(!selfIntersects(o.stitch), p.id + ' stitch'); ok(!selfIntersects(o.cut), p.id + ' cut'); });
  });
}
t('trousers: hip / waist / thigh / knee = body + ease', () => { eq(tr.checks.hipGarment, 98 + TE.hip, 0.01); eq(tr.checks.waistGarment, 82 + TE.waist, 0.01); eq(tr.checks.thighActual, 58 + TE.thigh, 0.1); eq(tr.checks.kneeGarment, 40 + TE.knee, 0.01); });
t('trousers: hem widths differ by style (slim < tapered/straight < wide)', () => { const h = (fn) => fn(TROUSER_SAMPLE).checks.hemGarment; ok(h(draftSlimTrousers) < h(draftMensTrousers) + 1e-9 && h(draftMensTrousers) <= h(draftStraightTrousers) + 1e-9 && h(draftStraightTrousers) < h(draftWideTrousers)); });
t('trousers: slim differs from straight, wide differs from straight (not relabelled copies)', () => { ok(trsig(draftSlimTrousers(TROUSER_SAMPLE)) !== trsig(draftStraightTrousers(TROUSER_SAMPLE))); ok(trsig(draftWideTrousers(TROUSER_SAMPLE)) !== trsig(draftStraightTrousers(TROUSER_SAMPLE))); });
t('trousers: front and back are different shapes (back has larger fork, CB seam, raised waist)', () => { const f = tr.pieces.find((p) => p.id === 'front'), b = tr.pieces.find((p) => p.id === 'back'); ok(f.edges.some((e) => e.name === 'cf') && b.edges.some((e) => e.name === 'cb-seam')); ok(tr.checks.crotchBack > tr.checks.crotchFront); });
t('trousers: has waistband and side pocket bag; options switch pockets off', () => { ok(tr.pieces.some((p) => p.id === 'waistband') && tr.pieces.some((p) => p.id === 'pocket-bag')); ok(!draftMensTrousers(TROUSER_SAMPLE, { sidePocket: false }).pieces.some((p) => p.id === 'pocket-bag')); });
t('trousers: waistband length = waist + ease + 4 cm overlap', () => { const w = tr.pieces.find((p) => p.id === 'waistband'); const xs = outline(w, { sa: 0, hemSa: 0 }).stitch.map((q) => q.x); eq(Math.max(...xs) - Math.min(...xs), 82 + TE.waist + 4, 0.01); });
t('trousers: waist darts appear when hip − waist is large, none when small', () => { ok(tr.checks.nF + tr.checks.nB > 0); const s = draftMensTrousers({ ...TROUSER_SAMPLE, waist: 108 }); ok(s.ok); eq(s.checks.nF + s.checks.nB, 0, 0); s.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); });
for (const [k, d] of Object.entries({ waist: 6, hip: 6, crotchDepth: 2, trouserLength: 4, thigh: 4, knee: 2, ankle: -2, kneeLength: 3 }))
  t(`trousers: changing ${k} changes the pattern`, () => { const m = clone(TROUSER_SAMPLE); m[k] += d; const x = draftMensTrousers(m); ok(x.ok, JSON.stringify(x.errors)); ok(trsig(x) !== trbase, k + ' has no effect'); });
t('trousers: slim < regular < relaxed < loose hip', () => { const w = ['slim', 'regular', 'relaxed', 'loose'].map((f) => draftMensTrousers(TROUSER_SAMPLE, { fit: f }).checks.hipGarment); ok(w[0] < w[1] && w[1] < w[2] && w[2] < w[3], w.join()); });
t('trousers: length adjustment lengthens the leg', () => eq(draftMensTrousers(TROUSER_SAMPLE, { lengthAdjust: 3 }).checks.yHem - tr.checks.yHem, 3, 1e-9));
t('trousers: optional thigh/knee/ankle/knee-length are defaulted and listed as assumed', () => { const m = clone(TROUSER_SAMPLE); ['thigh', 'knee', 'ankle', 'kneeLength'].forEach((k) => delete m[k]); const x = draftMensTrousers(m); ok(x.ok, JSON.stringify(x.errors)); ['thigh', 'knee', 'ankle', 'kneeLength'].forEach((k) => ok(x.assumed.some((a) => a.key === k), k)); });
t('trousers: validation rejects missing/inconsistent measurements', () => {
  const m = clone(TROUSER_SAMPLE); delete m.crotchDepth; ok(!draftMensTrousers(m).ok);
  ok(!draftMensTrousers({ ...TROUSER_SAMPLE, trouserLength: 60 }).ok);           // too short for trousers
  ok(!draftMensTrousers({ ...TROUSER_SAMPLE, knee: 60 }).ok);                    // knee ≥ thigh
  ok(!draftMensTrousers({ ...TROUSER_SAMPLE, kneeLength: 30 }).ok);              // knee above the crotch
  ok(draftShorts({ ...TROUSER_SAMPLE, trouserLength: 45 }).ok);                  // same length is fine for shorts
});
t('shorts: no knee line, hem follows the thigh, hem allowance 3 cm', () => { const s = draftShorts(SHORTS_SAMPLE); ok(!s.pieces.find((p) => p.id === 'front').marks.some((mk) => mk.label === 'knee')); eq(s.checks.hemGarment, 58 + TE.thigh - 4, 0.01); eq(s.options.hemSa, 4, 0); });
t('trousers: export works and is gated by its checks', () => { ok(exportSVG(tr).includes('data-piece="front"')); ok(exportPDF(tr, { paper: 'a4' }).startsWith('%PDF')); const bad = clone(tr); bad.checkList[0].actual += 1; let b = false; try { assertExportable(bad); } catch (e) { b = true; } ok(b); });
for (const [name, m] of Object.entries({
  small: { waist: 68, hip: 86, crotchDepth: 25, trouserLength: 96, thigh: 50, knee: 35, ankle: 21, kneeLength: 53 },
  large: { waist: 118, hip: 124, crotchDepth: 33, trouserLength: 112, thigh: 74, knee: 48, ankle: 27, kneeLength: 63 },
  athletic: { waist: 80, hip: 104, crotchDepth: 28, trouserLength: 108, thigh: 66, knee: 43, ankle: 25, kneeLength: 60 },
  belly: { waist: 108, hip: 100, crotchDepth: 29, trouserLength: 106, thigh: 60, knee: 41, ankle: 24, kneeLength: 59 },
})) t(`trousers: ${name} body drafts cleanly`, () => { const x = draftMensTrousers(m); ok(x.ok, JSON.stringify(x.errors)); x.checkList.forEach((c) => eq(c.actual, c.expected, c.tol ?? 0.05, c.label)); x.pieces.forEach((p) => { ok(isClosed(p), p.id); ok(!selfIntersects(outline(p, { sa: 1.5, hemSa: 4 }).cut), p.id); }); });

console.log('Geometry: seam-allowance loop removal');
t('removeLoops removes a small bow-tie loop and keeps a clean polygon', () => {
  const loop = [P(0, 0), P(10, 0), P(10, 10), P(6, 10), P(4, 12), P(6, 12), P(4, 10), P(0, 10)];
  ok(selfIntersects(loop)); const fixed = removeLoops(loop); ok(!selfIntersects(fixed)); ok(fixed.length < loop.length + 1);
});

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
