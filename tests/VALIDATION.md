# Validation status

## What IS verified (automated: `node tests/run-tests.mjs`)
Internal consistency of the men's shirt engine for chest 100 / regular fit and two other body sizes:
- Garment chest width = body chest + fit ease; waist and hip follow body + ease.
- Neckline length = (neck + ease) / 2 (neck width is solved numerically, not guessed).
- Front and back shoulder seams are equal length.
- Sleeve cap length = armhole length + cap ease for every fit (cap height is solved).
- Collar stand length = neckline + 1.5 cm overlap; collar leaf neck edge = stand upper edge.
- Every measurement entered changes the pattern; impossible/missing measurements are rejected.
- Outlines are closed and do not self-intersect; PDF/SVG exports keep 1 unit = 1 cm.

## What is NOT yet verified (required before calling anything "ready for professional cutting")
- The proportional constants (armhole curve control points, shoulder slope, cap shape, yoke depth, tail curve, collar shape) have not been compared with an established published shirt block or with sample garments.
- No physical toile has been made and fitted.

## Validation procedure
1. Print the pattern at 100% (verify the 10 cm calibration square).
2. Cut a toile in plain cotton; assemble with the printed seam allowances.
3. Fit on the customer / a dress form. Record deviations at: neck, shoulder tip, armhole, chest, sleeve cap, sleeve length, cuff.
4. Measure a well-fitting reference shirt and compare with the pattern's stitched lengths.
5. Adjust constants in `engines/shirt-pattern-engine.js`, add a test with the reference shirt's measurements and the expected results, and only then update this file with the sign-off date and reviewer.

Sign-off: _not yet signed off_
