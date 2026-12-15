// pattern-renderer.js — lays pieces out on a sheet and renders scenes to SVG (1 unit = 1 cm).

import { buildPieceScene, boundsOf, COLORS } from './pattern-annotations.js?v=0.5.0';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const f = (n) => (Math.round(n * 1000) / 1000).toString();

export function translatePrims(prims, dx, dy) {
  return prims.map((p) => {
    if (p.k === 'poly') return { ...p, pts: p.pts.map(([x, y]) => [x + dx, y + dy]) };
    return { ...p, x: p.x + dx, y: p.y + dy };
  });
}

export function calibrationPrims(x, y, size = 10) {
  return [
    { k: 'poly', pts: [[x, y], [x + size, y], [x + size, y + size], [x, y + size]], closed: true, stroke: '#111827', w: 0.05 },
    { k: 'poly', pts: [[x + size / 2, y], [x + size / 2, y + size]], closed: false, stroke: '#9ca3af', w: 0.015 },
    { k: 'poly', pts: [[x, y + size / 2], [x + size, y + size / 2]], closed: false, stroke: '#9ca3af', w: 0.015 },
    { k: 'text', x: x + size / 2, y: y + size / 2 - 0.4, s: `${size} cm × ${size} cm`, size: 0.55, anchor: 'middle', rot: 0, fill: '#111827', bold: true },
    { k: 'text', x: x + size / 2, y: y + size / 2 + 0.5, s: 'CALIBRATION SQUARE', size: 0.4, anchor: 'middle', rot: 0, fill: '#111827' },
    { k: 'text', x: x + size / 2, y: y + size / 2 + 1.2, s: 'Measure after printing. Print at 100% / actual size.', size: 0.3, anchor: 'middle', rot: 0, fill: '#6b7280' },
  ];
}

export const DRAFT_NOTICE = 'DRAFT — drafting formulas not yet validated against sample garments. Make a toile (test garment) before cutting good fabric.';

function headerPrims(result, width, opts) {
  const prims = [];
  const t = (x, y, s, o = {}) => prims.push({ k: 'text', x, y, s, size: 0.5, anchor: 'start', rot: 0, fill: '#111827', ...o });
  t(1, 1.6, 'SMART TAILOR AI', { size: 1.0, bold: true });
  t(1, 2.6, `${result.title || 'Pattern'}${result.customer ? ' — ' + result.customer : ''}   ·   Scale 1:1 (actual size)   ·   ${result.date || ''}`, { size: 0.5 });
  t(1, 3.3, DRAFT_NOTICE, { size: 0.36, fill: COLORS.warn });
  let y = 4.4;
  t(1, y, 'MEASUREMENT SUMMARY (cm)', { size: 0.45, bold: true }); y += 0.8;
  for (const [k, v] of result.summary) { t(1, y, `${k}:`, { size: 0.38, bold: true }); t(6.2, y, String(v), { size: 0.38 }); y += 0.62; }
  const cutting = [
    'CUTTING INSTRUCTIONS',
    'Cut pieces with the grainline parallel to the selvedge.',
    '"Place on fold" edges are cut on the fold: do not add allowance.',
    'Solid outer line = cutting line (seam allowance included).',
    'Dashed inner line = stitching line. Notches: cut ticks into the allowance.',
    'Cut quantities are printed in each piece label.',
  ];
  let cy = 4.4;
  cutting.forEach((s, i) => { t(30, cy, s, { size: i === 0 ? 0.45 : 0.36, bold: i === 0 }); cy += i === 0 ? 0.8 : 0.62; });
  prims.push(...calibrationPrims(30, cy + 0.6, 10));
  const h = Math.max(y, cy + 11.5) + 1;  // header height
  return { prims, h };
}

/** Lay out all pieces on a sheet of the given width (cm). Returns a scene. */
export function layoutScene(result, opts = {}) {
  const o = { sa: 1, hemSa: 1.5, ...(result.options || {}), ...opts };
  const sheetW = opts.sheetWidth || 150;
  const items = result.pieces.map((p) => {
    const s = buildPieceScene(p, o);
    return { id: p.id, name: p.name, prims: s.prims, bounds: s.bounds, piece: p };
  });
  const head = headerPrims(result, sheetW, o);
  const pad = 2;
  const order = items.slice().sort((a, b) => b.bounds.h - a.bounds.h);
  let x = pad, y = head.h, rowH = 0, maxX = 0;
  for (const it of order) {
    const w = it.bounds.w + pad, h = it.bounds.h + pad;
    if (x + w > sheetW && x > pad) { x = pad; y += rowH; rowH = 0; }
    it.dx = x - it.bounds.x0; it.dy = y - it.bounds.y0;
    it.prims = translatePrims(it.prims, it.dx, it.dy);
    it.bounds = { x0: x, y0: y, x1: x + it.bounds.w, y1: y + it.bounds.h, w: it.bounds.w, h: it.bounds.h };
    x += w; rowH = Math.max(rowH, h); maxX = Math.max(maxX, x);
  }
  const header = head.prims;
  return { kind: 'sheet', width: Math.max(maxX, 60), height: y + rowH + 1, header, items };
}

/** Scene for ONE piece (for printing/exporting it alone) with its own calibration square. */
export function pieceSceneStandalone(result, pieceId, opts = {}) {
  const o = { sa: 1, hemSa: 1.5, ...(result.options || {}), ...opts };
  const p = result.pieces.find((x) => x.id === pieceId);
  const s = buildPieceScene(p, o);
  const m = 2;
  const prims = translatePrims(s.prims, m - s.bounds.x0, m - s.bounds.y0);
  const w = s.bounds.w + 2 * m, h = s.bounds.h + 2 * m;
  const cal = calibrationPrims(m, h, 10);
  const notice = { k: 'text', x: m, y: h + 11.8, s: DRAFT_NOTICE, size: 0.3, anchor: 'start', rot: 0, fill: COLORS.warn };
  const title = { k: 'text', x: m, y: h + 13, s: `${result.title || ''} — ${p.name} — scale 1:1`, size: 0.4, anchor: 'start', rot: 0, fill: '#111827' };
  return { kind: 'piece', width: Math.max(w, 14), height: h + 14, header: [...cal, notice, title],
    items: [{ id: p.id, name: p.name, prims, bounds: { x0: m, y0: m, x1: m + s.bounds.w, y1: m + s.bounds.h, w: s.bounds.w, h: s.bounds.h }, piece: p }] };
}

function primSVG(p) {
  if (p.k === 'poly') {
    const pts = p.pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ');
    const tag = p.closed ? 'polygon' : 'polyline';
    return `<${tag} points="${pts}" fill="${p.fill || 'none'}" stroke="${p.stroke || 'none'}" stroke-width="${p.w}"${p.dash ? ` stroke-dasharray="${p.dash.join(' ')}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  if (p.k === 'circle') return `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${p.r}" fill="${p.fill || 'none'}" stroke="${p.stroke || 'none'}" stroke-width="${p.w}"/>`;
  const rot = p.rot ? ` transform="rotate(${f(p.rot)} ${f(p.x)} ${f(p.y)})"` : '';
  return `<text x="${f(p.x)}" y="${f(p.y)}" font-size="${p.size}" fill="${p.fill}" text-anchor="${p.anchor}"${p.bold ? ' font-weight="700"' : ''} font-family="Helvetica, Arial, sans-serif"${rot}>${esc(p.s)}</text>`;
}

export function sceneToSVG(scene, { background = '#ffffff', interactive = false } = {}) {
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(scene.width)} ${f(scene.height)}" width="${f(scene.width)}cm" height="${f(scene.height)}cm" data-scale="1:1">`);
  parts.push(`<title>SMART TAILOR AI pattern — actual size, 1 unit = 1 cm</title>`);
  if (background) parts.push(`<rect x="0" y="0" width="${f(scene.width)}" height="${f(scene.height)}" fill="${background}"/>`);
  parts.push(`<g class="header">${scene.header.map(primSVG).join('')}</g>`);
  for (const it of scene.items) parts.push(`<g class="piece" data-piece="${esc(it.id)}"${interactive ? ' style="cursor:pointer"' : ''}>${interactive ? `<rect class="hit" x="${f(it.bounds.x0)}" y="${f(it.bounds.y0)}" width="${f(it.bounds.w)}" height="${f(it.bounds.h)}" fill="transparent"/>` : ''}${it.prims.map(primSVG).join('')}</g>`);
  parts.push('</svg>');
  return parts.join('\n');
}

export { boundsOf };
