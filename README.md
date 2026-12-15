# SMART TAILOR AI

Digital tailoring and garment pattern drafting. Enter a customer's body measurements, choose a garment and fit, and get a mathematically drafted, actual-size pattern with seam allowances, notches, grainlines, darts/pleats, fold marks, button positions and cutting instructions. Runs entirely in the browser as a static site (GitHub Pages compatible). No server needed.

> **Status: foundations (phases 1–4, 8–11) plus phase 5 (jackets, waistcoat, coat) and phase 6 parts 1–2 (women's shirt, women's blazer, women's suit jacket) and phase 7 part 1 (men's, straight, slim, wide trousers and shorts) are built.**
> **Garment engines available:** men's shirt, men's suit jacket, men's blazer, men's waistcoat, men's coat, women's shirt, women's blazer, women's suit jacket.
> Everything else is listed in the UI but disabled ("coming in phase N") — it is deliberately not faked.
> Formulas are **DRAFT**: internally verified by tests, **not yet validated against sample garments**. Make a toile before cutting good fabric. See `tests/VALIDATION.md`.
>
> **Honest note on blazer vs suit jacket:** they share one tailored-jacket drafting block (`jacket-pattern-engine.js`). They differ only in styling parameters — blazer: patch pockets, 8 cm lapel, rounder front cutaway; suit jacket: flap pockets + chest welt, 8.5 cm lapel. The waistcoat has its own block (`waistcoat-pattern-engine.js`: cut-in shoulder, deep armhole, V neck, pointed hem, shaped CB, front darts, welt pockets). The women's shirt is its own block (`womens-shirt-pattern-engine.js`: bust dart sized from bust − underbust, waist dart, shaped side seams, bust point and span). The women's blazer reuses the tailored-jacket block (`jacket-pattern-engine.js`, `draftWomensBlazer`) with lighter women's ease, a bust point, a side-seam bust dart sized from bust − underbust, a waist dart centred under the bust, a 7.5 cm lapel, patch pockets and wrap closure reversed (buttonholes on the left). The women's suit jacket is the same women's block with flap pockets and an 8 cm lapel. The coat has its own block too (`coat-pattern-engine.js`: roomy coat ease, hem sweep, big lapel/collar, 2–4 buttons, flap pockets, wide facing and a centre-back vent drafted as two back pieces).
>
> **Not drafted yet for jackets:** centre-back vent, lining, back neck facing, pocket bags, welt/besom pieces.

## Run it locally
ES modules need a web server (opening `index.html` by double-click will not work):

```bash
cd smart-tailor-ai
python3 -m http.server 8000      # or: npx serve .
# open http://localhost:8000
```

## Run the tests
```bash
node tests/run-tests.mjs         # Node 18+; no dependencies
```
277 checks cover, for the shirts, both jackets, the waistcoat AND the coat: every drafting identity (chest/waist/hip = body + ease, neckline, shoulder, side-seam lengths, sleeve cap = armhole + ease, collar lengths, shared back-side seam, facing = front edges…), that **every measurement changes the pattern**, fit presets, validation of missing/impossible measurements, robustness across small/large/athletic/stout bodies, geometry sanity (closed outlines, no self-intersection, seam-allowance loop removal), and export (scale, PDF size, export blocking when a check fails).

## Project structure
```
index.html  style.css  app.js  storage.js
engines/
  geometry.js                 points, Béziers, arc length, polygon offset (seam allowance), solvers
  measurement-engine.js       measurement definitions, per-garment requirements, fit presets, validation
  piece.js                    pattern-piece model (edges, allowances, notches)
  common-drafting.js          shared: armhole curve, neckline solver, seam paths
  shirt-pattern-engine.js     men's shirt: yoke, back, front, sleeve, cuff, placket, collar stand, collar, pocket
  jacket-pattern-engine.js    men's tailored jacket block: back, side panel, front (lapel, dart, pockets), facing, collar, pockets
  blazer-pattern-engine.js    blazer = jacket block with blazer styling
  sleeve-pattern-engine.js    one-piece shirt sleeve + two-piece (top/under) jacket sleeve; cap height SOLVED so cap = armhole + ease
patterns/
  pattern-annotations.js      piece -> drawing primitives (cut/stitch lines, grain, notches, dims, fold…)
  pattern-renderer.js         sheet layout + SVG output
  pattern-exporter.js         SVG, own vector PDF writer (A4/A3 tiles, large format, per-piece), print
assets/measurement-diagrams.js
tests/run-tests.mjs  sample-measurements.js  VALIDATION.md
```
The PDF writer is self-contained (no jsPDF needed), produces true vector output at exactly 1 unit = 1 cm and never rescales.

## How to add the next garment engine (e.g. blazer)
1. Create `engines/blazer-pattern-engine.js` exporting `draftMensBlazer(rawMeasurements, options)` that returns the same shape as `draftMensShirt` (`{ok, errors, warnings, pieces, checks, summary, options, ...}`). Build pieces with the model in `piece.js`.
2. In `measurement-engine.js` set that garment's `available: true`, `req` and `opt`, and add its relational checks in `validate()`.
3. In `app.js` add it to the `ENGINES` map: `'mens-blazer': draftMensBlazer`.
4. Add `tests/` cases: sample measurements, identities, "every measurement matters".
5. Run `node tests/run-tests.mjs`, then try it in the browser.

## Deploy to GitHub Pages
```bash
cd smart-tailor-ai
git init && git add . && git commit -m "SMART TAILOR AI foundation"
git branch -M main
git remote add origin https://github.com/<your-username>/smart-tailor-ai.git
git push -u origin main
```
Then on GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch → Branch: `main` / `(root)` → Save.** After about a minute the site is at `https://<your-username>.github.io/smart-tailor-ai/`. To update: edit, `git add . && git commit -m "…" && git push`.

## Data & privacy
Customers and projects are stored in the browser's `localStorage` on that device only. For multi-device accounts, replace the functions in `storage.js` with Supabase calls (optional; the rest of the app does not change).

## Roadmap (per the brief)
Phase 5 (rest) jacket vent + lining, coat lining · Phase 6 (rest) women's coat, traditional garments · 7 (rest) women's trousers · 12 full validation against real garments · optional Supabase sync.

## Before you push to GitHub

1. Pick a new version number and stamp it everywhere: `node scripts/bump-version.mjs 0.5.1` (it adds `?v=0.5.1` to every import, `index.html` and `package.json`, so a browser can never mix old and new cached files).
2. Run `npm test`.


Run `npm test` (or `node tests/check-integrity.mjs`). It fails loudly if any `.js` file is empty, an import points at a missing file or name, or a garment is marked available without an engine. An empty file on GitHub is what blanks the whole site.
