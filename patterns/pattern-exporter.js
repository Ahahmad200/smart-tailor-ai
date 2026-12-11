// pattern-exporter.js — SVG download, vector PDF (own minimal PDF writer, no dependencies),
// actual-size tiled printing on A4/A3, large-format single page, and per-piece export.
// Patterns are NEVER scaled to fit: 1 drawing unit = 1 cm = 28.3465 PDF points.

import { layoutScene, pieceSceneStandalone, sceneToSVG } from './pattern-renderer.js';

const PT = 72 / 2.54; // points per cm
export const PAPER = { a4: [21.0, 29.7], a3: [29.7, 42.0] };

// Refuse to export anything incomplete (spec §10)
export function assertExportable(result) {
  const problems = [];
  if (!result || !result.ok) problems.push('The pattern has validation errors.');
  else {
    if (!result.pieces || !result.pieces.length) problems.push('No pattern pieces were generated.');
    const c = result.checks || {};
    if (Math.abs(c.chestGarment - c.chestExpected) > 0.05) problems.push('Chest width check failed.');
    if (Math.abs(c.capLength - c.capTarget) > 0.05) problems.push('Sleeve-cap length check failed.');
    if (Math.abs(c.neckHalfActual - c.neckHalfTarget) > 0.05) problems.push('Neckline length check failed.');
  }
  if (problems.length) throw new Error('Export blocked: ' + problems.join(' '));
}

export function exportSVG(result, opts = {}) {
  assertExportable(result);
  return sceneToSVG(layoutScene(result, opts));
}
export function exportPieceSVG(result, pieceId, opts = {}) {
  assertExportable(result);
  return sceneToSVG(pieceSceneStandalone(result, pieceId, opts));
}

// ---------------- minimal PDF writer ----------------
const pdfText = (s) => String(s).replace(/½/g, '1/2').replace(/→/g, '->').replace(/−/g, '-').replace(/×/g, 'x').replace(/÷/g, '/').replace(/·/g, '|').replace(/—/g, '-').replace(/•/g, '*')
  .replace(/[^\x20-\x7e]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const n2 = (v) => (Math.round(v * 100) / 100).toString();
const hexRGB = (h) => { const x = (h || '#000000').replace('#', ''); return [0, 2, 4].map((i) => (parseInt(x.slice(i, i + 2), 16) / 255).toFixed(3)).join(' '); };

class PDF {
  constructor() { this.pages = []; }
  addPage(wCm, hCm, content) { this.pages.push({ w: wCm * PT, h: hCm * PT, content }); }
  build() {
    const objs = [];
    const add = (s) => { objs.push(s); return objs.length; };
    add(''); // 1 catalog (filled later)
    add(''); // 2 pages
    const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const kids = [];
    for (const pg of this.pages) {
      const cid = add(`<< /Length ${pg.content.length} >>\nstream\n${pg.content}\nendstream`);
      const pid = add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(pg.w)} ${n2(pg.h)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cid} 0 R >>`);
      kids.push(`${pid} 0 R`);
    }
    objs[0] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
    let out = '%PDF-1.4\n';
    const offs = [];
    objs.forEach((o, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = out.length;
    out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('');
    out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
    return out;
  }
}

function sceneBounds(scene) { return { w: scene.width, h: scene.height }; }
function allPrims(scene) { return [...scene.header, ...scene.items.flatMap((i) => i.prims)]; }

// draw primitives for a window of the scene whose top-left is (ox, oy) cm, placed at (mx, my) cm from the page top-left
function drawWindow(prims, ox, oy, mx, my, pageH, clip) {
  const X = (x) => (x - ox + mx) * PT;
  const Y = (y) => pageH * PT - (y - oy + my) * PT;
  let s = `q ${n2(clip.x * PT)} ${n2(pageH * PT - (clip.y + clip.h) * PT)} ${n2(clip.w * PT)} ${n2(clip.h * PT)} re W n\n`;
  for (const p of prims) {
    if (p.k === 'poly') {
      if (p.pts.length < 2) continue;
      const path = p.pts.map(([x, y], i) => `${n2(X(x))} ${n2(Y(y))} ${i ? 'l' : 'm'}`).join(' ') + (p.closed ? ' h' : '');
      s += `${p.dash ? `[${p.dash.map((d) => n2(d * PT)).join(' ')}] 0 d` : '[] 0 d'} ${n2(p.w * PT)} w 1 J 1 j ${hexRGB(p.stroke)} RG ${p.fill ? hexRGB(p.fill) + ' rg ' : ''}${path} ${p.fill ? 'B' : 'S'}\n`;
    } else if (p.k === 'circle') {
      const k = 0.5523 * p.r, cx = X(p.x), cy = Y(p.y), r = p.r * PT, kk = k * PT;
      s += `[] 0 d ${n2(p.w * PT)} w ${hexRGB(p.stroke)} RG ${n2(cx + r)} ${n2(cy)} m ${n2(cx + r)} ${n2(cy + kk)} ${n2(cx + kk)} ${n2(cy + r)} ${n2(cx)} ${n2(cy + r)} c ${n2(cx - kk)} ${n2(cy + r)} ${n2(cx - r)} ${n2(cy + kk)} ${n2(cx - r)} ${n2(cy)} c ${n2(cx - r)} ${n2(cy - kk)} ${n2(cx - kk)} ${n2(cy - r)} ${n2(cx)} ${n2(cy - r)} c ${n2(cx + kk)} ${n2(cy - r)} ${n2(cx + r)} ${n2(cy - kk)} ${n2(cx + r)} ${n2(cy)} c S\n`;
    } else if (p.k === 'text') {
      const a = (-p.rot * Math.PI) / 180, c = Math.cos(a), sn = Math.sin(a);
      const size = p.size * PT, w = pdfText(p.s).length * size * 0.5;
      const ax = p.anchor === 'middle' ? -w / 2 : 0;
      const x0 = X(p.x) + ax * c, y0 = Y(p.y) + ax * sn;
      s += `BT /${p.bold ? 'F2' : 'F1'} ${n2(size)} Tf ${hexRGB(p.fill)} rg ${n2(c)} ${n2(sn)} ${n2(-sn)} ${n2(c)} ${n2(x0)} ${n2(y0)} Tm (${pdfText(p.s)}) Tj ET\n`;
    }
  }
  return s + 'Q\n';
}

function primBox(p) {
  if (p.k === 'poly') { const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
  if (p.k === 'circle') return [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r];
  const w = p.s.length * p.size * 0.55; return [p.x - w, p.y - p.size, p.x + w, p.y + p.size];
}

// 10 x 10 cm calibration square drawn at the bottom of the summary page (always whole, never split across tiles)
const calSquare = (pageH) => {
  const x = 1.5, y = pageH - 12.5, sz = 10 * PT;
  return `q 0 0 0 RG 1.4 w ${n2(x * PT)} ${n2((pageH - y - 10) * PT)} ${n2(sz)} ${n2(sz)} re S Q\n` +
    `BT /F2 ${n2(0.55 * PT)} Tf 0 0 0 rg ${n2((x + 2.2) * PT)} ${n2((pageH - y - 5) * PT)} Td (10 cm x 10 cm) Tj ET\n` +
    `BT /F1 ${n2(0.36 * PT)} Tf 0.3 0.3 0.3 rg ${n2((x + 0.4) * PT)} ${n2((pageH - y - 10.7) * PT)} Td (CALIBRATION SQUARE - must measure exactly 10 cm per side when printed at 100%) Tj ET\n`;
};

const textPage = (title, lines, pageW, pageH) => {
  let y = 2.2, s = '';
  const t = (x, yy, str, size, bold) => { s += `BT /${bold ? 'F2' : 'F1'} ${n2(size * PT)} Tf 0 0 0 rg ${n2(x * PT)} ${n2((pageH - yy) * PT)} Td (${pdfText(str)}) Tj ET\n`; };
  t(1.5, y, title, 0.8, true); y += 1.2;
  for (const l of lines) { t(1.5, y, l.text, l.size || 0.45, l.bold); y += l.gap || 0.7; }
  return s + calSquare(pageH);
};

/**
 * mode: 'tiled' (A4/A3 pages at 100%), 'large' (one page sized to the sheet, for plotters),
 *       'piece' (one piece, tiled)
 */
export function exportPDF(result, { paper = 'a4', mode = 'tiled', pieceId = null, sheetWidth, sa, hemSa } = {}) {
  assertExportable(result);
  const lo = { sheetWidth, sa, hemSa };
  Object.keys(lo).forEach((k) => lo[k] === undefined && delete lo[k]);
  const scene = pieceId ? pieceSceneStandalone(result, pieceId, lo) : layoutScene(result, lo);
  const prims = allPrims(scene);
  const pdf = new PDF();

  // page 1: measurement summary & printing instructions
  const [pw, ph] = PAPER[paper] || PAPER.a4;
  const lines = [{ text: `${result.title || 'Pattern'}${result.customer ? ' - ' + result.customer : ''}`, size: 0.6, bold: true, gap: 1.0 }];
  lines.push({ text: 'MEASUREMENT SUMMARY (cm)', bold: true, gap: 0.8 });
  for (const [k, v] of result.summary) lines.push({ text: `${k}: ${v}`, size: 0.4, gap: 0.6 });
  lines.push({ text: '', gap: 0.4 }, { text: 'PRINTING INSTRUCTIONS', bold: true, gap: 0.8 },
    { text: 'Print at 100% / ACTUAL SIZE. Do NOT choose "fit to page" or "shrink to fit".', size: 0.4, gap: 0.6 },
    { text: 'Check the 10 cm calibration square on the pattern pages with a ruler before cutting.', size: 0.4, gap: 0.6 },
    { text: 'Tiled pages carry row/column labels; butt the crosshair marks together and tape.', size: 0.4, gap: 0.6 },
    { text: '', gap: 0.4 }, { text: 'DRAFT: formulas not yet validated against sample garments. Make a toile first.', size: 0.4, gap: 0.6 });
  if (result.warnings && result.warnings.length) { lines.push({ text: 'WARNINGS', bold: true, gap: 0.8 }); result.warnings.forEach((w) => lines.push({ text: '- ' + w, size: 0.38, gap: 0.55 })); }

  if (mode === 'large') {
    const sheet = sceneBounds(scene);
    pdf.addPage(pw, ph, textPage('SMART TAILOR AI', lines, pw, ph));
    pdf.addPage(sheet.w, sheet.h, drawWindow(prims, 0, 0, 0, 0, sheet.h, { x: 0, y: 0, w: sheet.w, h: sheet.h }));
  } else {
    pdf.addPage(pw, ph, textPage('SMART TAILOR AI', lines, pw, ph));
    const margin = 1.0, overlap = 1.0;
    const ux = pw - 2 * margin, uy = ph - 2 * margin;
    const stepX = ux - overlap, stepY = uy - overlap;
    const cols = Math.max(1, Math.ceil((scene.width - overlap) / stepX)), rows = Math.max(1, Math.ceil((scene.height - overlap) / stepY));
    const boxes = prims.map(primBox);
    let page = 1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const ox = c * stepX, oy = r * stepY;
      const used = boxes.some((b) => b[2] >= ox && b[0] <= ox + ux && b[3] >= oy && b[1] <= oy + uy);
      if (!used) continue;
      let s = drawWindow(prims, ox, oy, margin, margin, ph, { x: margin, y: margin, w: ux, h: uy });
      // frame, crosshairs and tile label (outside the clip)
      const X = (x) => x * PT, Y = (y) => (ph - y) * PT;
      s += `q 0.5 0.5 0.5 RG 0.4 w ${[[margin, margin], [margin + ux, margin], [margin, margin + uy], [margin + ux, margin + uy]].map(([x, y]) => `${n2(X(x - 0.6))} ${n2(Y(y))} m ${n2(X(x + 0.6))} ${n2(Y(y))} l S ${n2(X(x))} ${n2(Y(y - 0.6))} m ${n2(X(x))} ${n2(Y(y + 0.6))} l S`).join(' ')} Q\n`;
      s += `BT /F1 ${n2(0.32 * PT)} Tf 0.3 0.3 0.3 rg ${n2(X(margin))} ${n2(Y(ph - 0.55))} Td (${pdfText(`Tile row ${r + 1} / col ${c + 1}  (of ${rows} x ${cols})  -  ${paper.toUpperCase()} at 100%  -  join to: ${c > 0 ? 'left ' : ''}${r > 0 ? 'above ' : ''}${c < cols - 1 ? 'right ' : ''}${r < rows - 1 ? 'below' : ''}`)}) Tj ET\n`;
      pdf.addPage(pw, ph, s);
      page++;
    }
  }
  return pdf.build();
}

// ---------------- browser helpers ----------------
export function download(filename, data, mime) {
  const blob = new Blob([data], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Print through a hidden window with @page size = actual size (no scaling)
export function printSVG(svg, title = 'Pattern', paper = 'a4') {
  const w = window.open('', '_blank');
  if (!w) throw new Error('Pop-up blocked. Allow pop-ups to print.');
  w.document.write(`<!doctype html><html><head><title>${title}</title><style>
    @page { size: ${paper === 'a3' ? 'A3' : 'A4'}; margin: 0 }
    html,body{margin:0;padding:0;background:#fff}
    svg{display:block;max-width:none}
    .note{font:12px sans-serif;padding:6px 10px;color:#444}
    @media print{.note{display:none}}
  </style></head><body><div class="note">Print at 100% / Actual size (turn OFF “Fit to page”). Check the 10 cm calibration square with a ruler.</div>${svg}</body></html>`);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 400);
}
