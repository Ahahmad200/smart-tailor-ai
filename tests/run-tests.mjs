// Run with:  node tests/run-tests.mjs   (or: npm test)
// Independent checks of the drafting calculations. Each expected value is derived from the
// drafting rule itself (not copied from output), so a formula change that breaks the rule fails here.

import { draftMensShirt } from '../engines/shirt-pattern-engine.js';
import { validate, resolveEase, FIT_PRESETS } from '../engines/measurement-engine.js';
import { isClosed, outline } from '../engines/piece.js';
import { selfIntersects, signedArea, pathLength, bbox } from '../engines/geometry.js';
import { exportSVG, exportPDF, assertExportable } from '../patterns/pattern-exporter.js';
import { SHIRT_SAMPLE } from './sample-measurements.js';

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
t('unbuilt garment is refused (not faked)', () => { const v = validate('mens-trousers', {}); ok(!v.ok && /not built yet/.test(v.errors[0].message)); });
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
t('export is blocked if a check fails', () => { const bad = clone(r); bad.checks.capLength += 1; let blocked = false; try { assertExportable(bad); } catch (e) { blocked = true; } ok(blocked); });

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
