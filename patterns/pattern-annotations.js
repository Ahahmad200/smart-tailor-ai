// pattern-annotations.js — converts one pattern piece into drawing primitives (cm, piece-local coordinates).
// Primitives: {k:'poly',pts:[[x,y]..],closed,stroke,w,dash,fill} | {k:'text',x,y,s,size,anchor,rot,fill,bold} | {k:'circle',x,y,r,stroke,fill,w}
// The SAME primitives feed both the SVG and the PDF writer, so the two always agree.

import { P, add, sub, mul, unit, signedArea, pathLength, pointAtLength, bbox } from '../engines/geometry.js?v=0.5.0';
import { outline, resolveNotch, edgeByName, allowanceFor } from '../engines/piece.js?v=0.5.0';

export const COLORS = { cut: '#111827', stitch: '#2563eb', dim: '#047857', mark: '#6b7280', fold: '#b45309', text: '#111827', warn: '#b91c1c' };

const pt = (p) => [p.x, p.y];
const poly = (pts, o = {}) => ({ k: 'poly', pts: pts.map(pt), closed: false, stroke: COLORS.cut, w: 0.03, ...o });
const text = (x, y, s, o = {}) => ({ k: 'text', x, y, s, size: 0.4, anchor: 'middle', rot: 0, fill: COLORS.text, ...o });

function arrowHead(tip, dir, size, color) {
  const u = unit(dir), n = P(-u.y, u.x);
  const b = sub(tip, mul(u, size));
  return poly([tip, add(b, mul(n, size * 0.32)), sub(b, mul(n, size * 0.32))], { closed: true, fill: color, stroke: color, w: 0.01 });
}

function uprightAngle(u) {
  let a = Math.atan2(u.y, u.x) * 180 / Math.PI;
  if (a > 90) a -= 180;
  if (a < -90) a += 180;
  return a;
}

function dimension(d) {
  const u = unit(sub(d.b, d.a)), n = P(-u.y, u.x);
  const sg = d.off >= 0 ? 1 : -1;
  const p1 = add(d.a, mul(n, d.off)), p2 = add(d.b, mul(n, d.off));
  const ext = (from, to) => poly([from, add(to, mul(n, sg * 0.25))], { stroke: COLORS.dim, w: 0.015, dash: [0.15, 0.1] });
  const mid = P((p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
  const tp = add(mid, mul(n, sg * 0.3));
  return [
    ext(d.a, p1), ext(d.b, p2),
    poly([p1, p2], { stroke: COLORS.dim, w: 0.02 }),
    arrowHead(p1, sub(p1, p2), 0.35, COLORS.dim), arrowHead(p2, sub(p2, p1), 0.35, COLORS.dim),
    text(tp.x, tp.y + 0.13, d.label, { size: 0.38, rot: uprightAngle(u), fill: COLORS.dim }),
  ];
}

function boundsOf(prims) {
  const pts = [];
  for (const p of prims) {
    if (p.k === 'poly') p.pts.forEach((q) => pts.push(P(q[0], q[1])));
    else if (p.k === 'circle') { pts.push(P(p.x - p.r, p.y - p.r), P(p.x + p.r, p.y + p.r)); }
    else if (p.k === 'text') {
      const w = p.s.length * p.size * 0.55, a = (p.rot * Math.PI) / 180;
      const dx = Math.cos(a) * w / 2, dy = Math.sin(a) * w / 2;
      if (p.anchor === 'start') pts.push(P(p.x, p.y), P(p.x + 2 * dx, p.y + 2 * dy));
      else pts.push(P(p.x - dx, p.y - dy), P(p.x + dx, p.y + dy));
      pts.push(P(p.x, p.y - p.size));
    }
  }
  return bbox(pts);
}
export { boundsOf };

export function buildPieceScene(piece, opts) {
  const o = outline(piece, opts);
  const sgn = signedArea(o.stitch) > 0 ? 1 : -1;
  const outN = (t) => (sgn > 0 ? P(t.y, -t.x) : P(-t.y, t.x));
  const prims = [];
  const cutBox = bbox(o.cut);
  const stBox = bbox(o.stitch);

  // cutting line (solid) and stitching line (dashed)
  prims.push(poly(o.cut, { closed: true, stroke: COLORS.cut, w: 0.045, id: 'cut' }));
  prims.push(poly(o.stitch, { closed: true, stroke: COLORS.stitch, w: 0.025, dash: [0.35, 0.2], id: 'stitch' }));

  // grainline
  if (piece.grain) {
    const { a, b } = piece.grain;
    const u = unit(sub(b, a));
    prims.push(poly([a, b], { w: 0.04 }));
    prims.push(arrowHead(a, sub(a, b), 0.7, COLORS.cut), arrowHead(b, sub(b, a), 0.7, COLORS.cut));
    const m = P((a.x + b.x) / 2, (a.y + b.y) / 2);
    prims.push(text(m.x + (Math.abs(u.x) < 0.5 ? 0.45 : 0), m.y + (Math.abs(u.x) < 0.5 ? 0 : -0.3), 'GRAINLINE', { size: 0.34, rot: Math.abs(u.x) < 0.5 ? -90 : 0 }));
  }

  // fold edges: bracketed double arrow + text
  for (const e of piece.edges.filter((x) => x.kind === 'fold')) {
    const len = pathLength(e.segs);
    const p1 = pointAtLength(e.segs, len * 0.18), p2 = pointAtLength(e.segs, len * 0.82), pm = pointAtLength(e.segs, len * 0.5);
    const inw = mul(outN(pm.tan), -1.4);
    const q1 = add(p1.p, inw), q2 = add(p2.p, inw);
    prims.push(poly([p1.p, q1, q2, p2.p], { stroke: COLORS.fold, w: 0.04 }));
    prims.push(arrowHead(p1.p, sub(p1.p, q1), 0.55, COLORS.fold), arrowHead(p2.p, sub(p2.p, q2), 0.55, COLORS.fold));
    const tm = add(pm.p, mul(inw, 1.0));
    let ang = Math.atan2(pm.tan.y, pm.tan.x) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    prims.push(text(tm.x + (Math.abs(pm.tan.x) < 0.5 ? 0.2 : 0), tm.y, 'PLACE ON FOLD', { size: 0.36, rot: ang, fill: COLORS.fold }));
  }

  // notches (drawn from the stitch line out through the allowance)
  for (const n of piece.notches || []) {
    const r = resolveNotch(piece, n);
    if (!r) continue;
    const e = edgeByName(piece, n.edge);
    const sa = e.sa ?? allowanceFor(e.kind, opts);
    const len = Math.max(sa, 0.6) + (sa > 0 ? 0.3 : 0);
    const nn = outN(r.tan);
    const offs = r.count === 2 ? [-0.22, 0.22] : r.count === 3 ? [-0.4, 0, 0.4] : [0];
    for (const k of offs) {
      const base = add(r.p, mul(r.tan, k));
      prims.push(poly([sub(base, mul(nn, sa > 0 ? 0 : len)), add(base, mul(nn, sa > 0 ? len : 0))], { w: 0.05, id: 'notch' }));
    }
    if (n.label) { const tp = add(r.p, mul(nn, len + 0.45)); prims.push(text(tp.x, tp.y + 0.12, n.label, { size: 0.34, fill: COLORS.mark })); }
  }

  // construction marks
  for (const m of piece.marks || []) {
    if (m.pts) {   // polyline mark: darts, patch-pocket outlines
      prims.push(poly(m.pts, { stroke: COLORS.stitch, w: 0.03, dash: m.style === 'dash' ? [0.3, 0.2] : undefined }));
      if (m.label) { const q = m.pts[0]; prims.push(text(q.x + 0.4, q.y - 0.4, m.label, { size: 0.32, anchor: 'start', fill: COLORS.mark })); }
      continue;
    }
    prims.push(poly([m.a, m.b], { stroke: COLORS.mark, w: 0.02, dash: m.style === 'dash' ? [0.3, 0.2] : undefined }));
    if (m.label) {
      const mid = P((m.a.x + m.b.x) / 2, (m.a.y + m.b.y) / 2);
      const u = unit(sub(m.b, m.a));
      prims.push(text(mid.x + (Math.abs(u.x) < 0.5 ? 0.35 : 0), mid.y + (Math.abs(u.x) < 0.5 ? 0 : -0.2), m.label, { size: 0.32, rot: uprightAngle(u), fill: COLORS.mark }));
    }
  }
  for (const b of piece.buttons || []) {
    prims.push({ k: 'circle', x: b.p.x, y: b.p.y, r: b.r, stroke: COLORS.cut, w: 0.03 });
    prims.push(poly([P(b.p.x - b.r * 1.5, b.p.y), P(b.p.x + b.r * 1.5, b.p.y)], { stroke: COLORS.mark, w: 0.015 }));
    prims.push(poly([P(b.p.x, b.p.y - b.r * 1.5), P(b.p.x, b.p.y + b.r * 1.5)], { stroke: COLORS.mark, w: 0.015 }));
  }
  for (const h of piece.buttonholes || []) {
    const a = h.vertical ? P(h.p.x, h.p.y - h.len / 2) : P(h.p.x - h.len / 2, h.p.y);
    const b = h.vertical ? P(h.p.x, h.p.y + h.len / 2) : P(h.p.x + h.len / 2, h.p.y);
    prims.push(poly([a, b], { w: 0.06 }));
  }

  // dimensions
  const dimPrims = (piece.dims || []).flatMap(dimension);
  prims.push(...dimPrims);

  // label block
  const lines = [
    { s: piece.name.toUpperCase(), size: 0.75, bold: true },
    { s: `${piece.side} — ${piece.qty}`, size: 0.4 },
    { s: piece.material || '', size: 0.36 },
    { s: `Seam allowance ${opts.sa} cm${piece.edges.some((e) => e.kind === 'hem') ? ` · hem ${opts.hemSa} cm` : ''}`, size: 0.36 },
    { s: 'Inner dashed line = stitching · outer solid = cutting', size: 0.3 },
  ].filter((l) => l.s);
  const inside = stBox.w >= 15 && stBox.h >= 10;
  let ly;
  const lx = inside ? stBox.x0 + stBox.w * 0.5 : stBox.x0 + stBox.w * 0.5;
  if (inside) ly = stBox.y0 + stBox.h * 0.5 - 0.4 * lines.length;
  else ly = Math.max(cutBox.y1, boundsOf(dimPrims.length ? dimPrims : [{ k: 'poly', pts: [[0, cutBox.y1]] }]).y1) + 1.3;
  let y = ly;
  for (const l of lines) { prims.push(text(lx, y, l.s, { size: l.size, bold: l.bold })); y += l.size + 0.35; }

  // notes (below)
  const bnow = boundsOf(prims);
  let ny = bnow.y1 + 0.9;
  for (const n of piece.notes || []) { prims.push(text(stBox.x0, ny, `• ${n}`, { size: 0.33, anchor: 'start', fill: COLORS.mark })); ny += 0.6; }

  return { prims, bounds: boundsOf(prims), outline: o };
}
