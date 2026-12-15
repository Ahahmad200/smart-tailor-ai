# Validation status

## What IS verified (automated: `node tests/run-tests.mjs`)
Internal consistency of the men's shirt engine (chest 100 / regular fit and other body sizes), and of the men's suit jacket and blazer engines (chest 100 plus small, large, athletic and stout bodies):
- Garment chest width = body chest + fit ease; waist and hip follow body + ease.
- Neckline length = (neck + ease) / 2 (neck width is solved numerically, not guessed).
- Front and back shoulder seams are equal length.
- Sleeve cap length = armhole length + cap ease for every fit (cap height is solved).
- Collar stand length = neckline + 1.5 cm overlap; collar leaf neck edge = stand upper edge.
- Every measurement entered changes the pattern; impossible/missing measurements are rejected.
- Outlines are closed and do not self-intersect; PDF/SVG exports keep 1 unit = 1 cm.
- Jackets: chest, waist (back + side panel + front − dart) and hip equal body + ease; the back-side seam is the very same path on both pieces; side seams of back panel and front are equal; the facing shares the front's outer edges; top + under sleeve cap length = armhole + cap ease; top and under sleeve circumference add up to bicep + ease (and wrist + cuff ease at the hem); top/under seams differ by ≤ 2 cm (a deliberate elbow ease).

## What is NOT yet verified (required before calling anything "ready for professional cutting")
- The proportional constants (armhole curve control points, shoulder slope, cap shape, yoke depth, tail curve, collar shape) have not been compared with an established published shirt block or with sample garments.
- Jacket-specific constants: lapel geometry (break point, roll line, notch and peak positions), collar spring (0.6 rad), waist-suppression split (CB 20 % / side seams 50 % / dart 28 %), under-sleeve split ratio and cap shape, front cutaway, jacket ease presets. These are plausible tailoring proportions, not validated ones.
- Not drafted at all yet: centre-back vent, lining, back neck facing, pocket bags, besom/welt pieces.
- No physical toile has been made and fitted.

## Validation procedure
1. Print the pattern at 100% (verify the 10 cm calibration square).
2. Cut a toile in plain cotton; assemble with the printed seam allowances.
3. Fit on the customer / a dress form. Record deviations at: neck, shoulder tip, armhole, chest, sleeve cap, sleeve length, cuff.
4. Measure a well-fitting reference shirt and compare with the pattern's stitched lengths.
5. Adjust constants in `engines/shirt-pattern-engine.js` / `engines/jacket-pattern-engine.js`, add a test with the reference shirt's measurements and the expected results, and only then update this file with the sign-off date and reviewer.

Sign-off: _not yet signed off_

## Waistcoat — unvalidated constants (DRAFT)
Shoulder cut-in 2 cm · armhole deepening · V-neck depth (armhole depth − 3 cm) · pointed-hem drop 3.5 cm · suppression split (30% CB seam / 30% front dart / remainder side seams) · button spacing (even, from V point + 1.5 cm to hem point − 8 cm) · welt-pocket position. Identities (chest/waist/hip, side seams equal, neck, shoulder) are tested; fit on a real body is not.

## Men's coat — unvalidated constants (DRAFT)
Coat ease table (regular: chest 22, waist 26, hip 22, bicep 17) · hem sweep 1.2 cm per side seam · button stand 3 cm · lapel 9.5 cm · collar 7.5 cm · button spacing 11.5 cm (squeezed on short coats) · vent 30 x 4 cm, underlap on the wearer's LEFT back (convention, may differ by house style) · pocket flap 18 cm at waist + 15 cm · wide facing · sleeve top/under seam tolerance 3 cm (fuller than jackets). No lining, pocket bags or back neck facing yet.

## Women's shirt — unvalidated constants (DRAFT)
Ease table (regular: bust 10, waist 14, hip 10) · bust dart intake = 0.45 x (bust − underbust − 8), capped at 7 cm · dart starts 5 cm below the armhole line and stops 3 cm short of the bust point · front side seam below the dart is dropped by the dart intake (the dart takes it up) · front quarter = bust/4 − 0.5, back = bust/4 + 0.5 · waist dart = 25% of the waist suppression (max 5 cm; none under 0.8 cm) · defaults when optional measurements are left blank: underbust = bust − 14, bust depth = armhole depth + 3.5, bust span = 0.20 x bust, shoulder slope 4.5. The side-seam equality check has a 0.2 cm tolerance because the dropped lower seam is shifted perpendicular to the dart axis. Buttons on the LEFT front (women's convention). Not yet drafted: back darts, princess seams, cup-size grading, women's sleeve cap shaping.

## Trousers and shorts — unvalidated constants (DRAFT)
One drafting block (`trouser-pattern-engine.js`) serves men's, straight, slim, wide trousers and shorts; only the leg-shape rule differs (hem = min(knee, ankle+22) tapered · knee straight · min(0.92 x knee, ankle+14) slim · knee+8 wide · thigh−4 shorts). Constants not yet validated: ease table (regular: waist 2, hip 10, thigh 12, knee 6, rise 1) · hip line at 62% of the rise · fork widths hip/20 (front) and hip/10 (back), scaled by k so the thigh line equals thigh + ease · centre-back lean 2.5 cm and rise 2 cm · waist shaping split (side seams 40%, front darts 25%, back darts 35%) · dart lengths 9 / 12 cm · back crease placed so the back inseam is 1.2 cm longer than the front (eased/steam-stretched) · hem min 34 cm. Plausibility windows (not identities): back side seam within 1.8 cm of front, back inseam 0–2.5 cm longer. Not drafted yet: fly facing/extension piece, belt loops, back pocket jetting/facing, pleats, turn-ups, cuffs, lining, women's trousers (separate block planned).
