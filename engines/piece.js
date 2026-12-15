// piece.js — pattern-piece data model shared by all engines and the renderer.
//
// A piece is closed outline made of edges. Each edge is a list of line/cubic segments and carries
// a seam-allowance kind: 'seam' | 'hem' | 'fold' (cut on fold, no allowance) | 'edge' (finished edge, no allowance).

import { P, dist, pathSample, pathLength, pointAtLength, bbox, offsetPolygon, polylineLength, reverseSegs, removeLoops } from './geometry.js?v=0.5.0';

export function allowanceFor(kind, opts) {
  if (kind === 'seam') return opts.sa;
  if (kind === 'hem') return opts.hemSa;
  return 0;
}

// Convert a piece to stitching-line polygon + per-segment allowance array.
export function outline(piece, opts) {
  const pts = [], d = [], ranges = {};
  for (const e of piece.edges) {
    const s = pathSample(e.segs, 40);
    const sa = e.sa ?? allowanceFor(e.kind, opts);
    const start = pts.length;
    for (let i = 0; i < s.length - 1; i++) { pts.push(s[i]); d.push(sa); }
    ranges[e.name] = [start, pts.length];
  }
  // drop zero-length segments (keeps the allowance array aligned)
  const P2 = [], D2 = [];
  for (let i = 0; i < pts.length; i++) {
    if (dist(pts[i], pts[(i + 1) % pts.length]) < 1e-6) continue;
    P2.push(pts[i]); D2.push(d[i]);
  }
  return { stitch: P2, allowances: D2, cut: removeLoops(offsetPolygon(P2, D2)), ranges };
}

export function edgeByName(piece, name) { return piece.edges.find((e) => e.name === name); }

// resolve a notch spec {edge, at, count, fromEnd} to point + tangent on the stitching line
export function resolveNotch(piece, n) {
  const e = edgeByName(piece, n.edge);
  if (!e) return null;
  const total = pathLength(e.segs);
  const at = n.fromEnd ? total - n.at : n.at;
  const r = pointAtLength(e.segs, Math.min(total, Math.max(0, at)));
  return r ? { p: r.p, tan: r.tan, count: n.count || 1, label: n.label || '' } : null;
}

export function pieceBounds(piece, opts) {
  const o = outline(piece, opts);
  return bbox(o.cut);
}

// closed-loop sanity: edges must join end-to-start
export function isClosed(piece, tol = 1e-4) {
  const es = piece.edges;
  for (let i = 0; i < es.length; i++) {
    const a = es[i].segs[es[i].segs.length - 1].b;
    const b = es[(i + 1) % es.length].segs[0].a;
    if (dist(a, b) > tol) return false;
  }
  return true;
}

export function stitchLength(piece, edgeName) {
  const e = edgeByName(piece, edgeName);
  return e ? pathLength(e.segs) : 0;
}

export { P, reverseSegs, polylineLength };
