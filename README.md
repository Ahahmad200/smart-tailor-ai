# SMART TAILOR AI

Digital tailoring and garment pattern drafting. Enter a customer's body measurements, choose a garment and fit, and get a mathematically drafted, actual-size pattern with seam allowances, notches, grainlines, darts/pleats, fold marks, button positions and cutting instructions. Runs entirely in the browser as a static site (GitHub Pages compatible). No server needed.

> **Status: Phases 1–4 + 8–11 foundations are built; the men's shirt is the only garment engine so far.**
> Other garments are listed in the UI but disabled ("coming in phase N") — they are deliberately not faked.
> Shirt formulas are **DRAFT**: internally verified by tests, **not yet validated against sample garments**. Make a toile before cutting good fabric. See `tests/VALIDATION.md`.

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
53 checks cover: every drafting identity (chest, neckline, shoulder, sleeve cap = armhole + ease, collar lengths…), that **every measurement changes the pattern**, fit presets, validation of missing/impossible measurements, geometry sanity (closed outlines, no self-intersection), and export (scale, PDF size, export blocking).

## Project structure
```
index.html  style.css  app.js  storage.js
engines/
  geometry.js                 points, Béziers, arc length, polygon offset (seam allowance), solvers
  measurement-engine.js       measurement definitions, per-garment requirements, fit presets, validation
  piece.js                    pattern-piece model (edges, allowances, notches)
  shirt-pattern-engine.js     men's shirt: yoke, back, front, sleeve, cuff, placket, collar stand, collar, pocket
  sleeve-pattern-engine.js    one-piece sleeve; cap height is SOLVED so cap = armhole + ease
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
Phase 5 men's blazer / jacket / coat / waistcoat · 6 women's garments (bust darts etc.) · 7 trousers & shorts · 12 full validation against real garments · optional Supabase sync.
