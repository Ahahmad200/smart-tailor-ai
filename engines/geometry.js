// geometry.js — shared 2D geometry used by every drafting engine and the renderer.
// All drafting coordinates are in centimetres. x grows to the right, y grows DOWN (SVG convention).

export const P = (x, y) => ({ x, y });
export const add = (a, b) => P(a.x + b.x, a.y + b.y);
export const sub = (a, b) => P(a.x - b.x, a.y - b.y);
export const mul = (a, s) => P(a.x * s, a.y * s);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => P(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const unit = (a) => { const l = Math.hypot(a.x, a.y) || 1; return P(a.x / l, a.y / l); };
export const perp = (a) => P(-a.y, a.x);
export const polar = (o, r, ang) => P(o.x + r * Math.cos(ang), o.y + r * Math.sin(ang));

// ---- segments -------------------------------------------------------------
export const L = (a, b) => ({ t: 'L', a, b });
export const C = (a, c1, c2, b) => ({ t: 'C', a, c1, c2, b });

export function cubicAt(s, t) {
  const u = 1 - t;
  const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
  return P(
    w0 * s.a.x + w1 * s.c1.x + w2 * s.c2.x + w3 * s.b.x,
    w0 * s.a.y + w1 * s.c1.y + w2 * s.c2.y + w3 * s.b.y
  );
}

export function segSample(s, n = 32) {
  if (s.t === 'L') return [s.a, s.b];
  const out = [];
  for (let i = 0; i <= n; i++) out.push(cubicAt(s, i / n));
  return out;
}

export function polylineLength(pts) {
  let l = 0;
  for (let i = 1; i < pts.length; i++) l += dist(pts[i - 1], pts[i]);
  return l;
}

export const segLength = (s) => polylineLength(segSample(s, s.t === 'L' ? 1 : 200));
export const pathLength = (segs) => segs.reduce((a, s) => a + segLength(s), 0);

export function pathSample(segs, n = 32) {
  const out = [];
  segs.forEach((s, i) => {
    const p = segSample(s, n);
    out.push(...(i === 0 ? p : p.slice(1)));
  });
  return out;
}

// de Casteljau split of a cubic at t -> [first, second]
export function splitCubic(s, t) {
  const a = s.a, b = s.c1, c = s.c2, d = s.b;
  const ab = lerp(a, b, t), bc = lerp(b, c, t), cd = lerp(c, d, t);
  const abc = lerp(ab, bc, t), bcd = lerp(bc, cd, t);
  const m = lerp(abc, bcd, t);
  return [C(a, ab, abc, m), C(m, bcd, cd, d)];
}

export function reverseSegs(segs) {
  return segs.slice().reverse().map((s) => (s.t === 'L' ? L(s.b, s.a) : C(s.b, s.c2, s.c1, s.a)));
}

// find t where a cubic's y equals `y` (assumes y is monotone along the curve)
export function tForY(s, y) {
  let lo = 0, hi = 1;
  const inc = s.b.y >= s.a.y;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const v = cubicAt(s, mid).y;
    if ((v < y) === inc) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

// point + unit tangent at a given arc length along a path
export function pointAtLength(segs, len) {
  let rest = len;
  for (const s of segs) {
    const pts = segSample(s, s.t === 'L' ? 1 : 200);
    for (let i = 1; i < pts.length; i++) {
      const d = dist(pts[i - 1], pts[i]);
      if (rest <= d || (s === segs[segs.length - 1] && i === pts.length - 1)) {
        const k = d ? Math.min(1, Math.max(0, rest / d)) : 0;
        return { p: lerp(pts[i - 1], pts[i], k), tan: unit(sub(pts[i], pts[i - 1])) };
      }
      rest -= d;
    }
  }
  return null;
}

// circular arc approximated by cubic Béziers (each piece <= 90 degrees)
export function arcSegs(center, r, a0, a1) {
  const segs = [];
  const n = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2)));
  const step = (a1 - a0) / n;
  const k = (4 / 3) * Math.tan(step / 4) * r;
  for (let i = 0; i < n; i++) {
    const s = a0 + step * i, e = s + step;
    const p0 = polar(center, r, s), p3 = polar(center, r, e);
    const c1 = P(p0.x - k * Math.sin(s), p0.y + k * Math.cos(s));
    const c2 = P(p3.x + k * Math.sin(e), p3.y - k * Math.cos(e));
    segs.push(C(p0, c1, c2, p3));
  }
  return segs;
}

export function bbox(pts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}

export function signedArea(pts) {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

// Offset a closed polygon outward. d[i] is the offset of the segment pts[i] -> pts[i+1].
// Different distances per segment give per-edge seam allowances with mitred corners.
export function offsetPolygon(pts, d) {
  const n = pts.length;
  const s = signedArea(pts) > 0 ? 1 : -1;
  const lines = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
    const nx = (s > 0 ? dy : -dy) / len, ny = (s > 0 ? -dx : dx) / len;
    lines.push({ p: P(a.x + nx * d[i], a.y + ny * d[i]), dir: P(dx / len, dy / len), n: P(nx, ny) });
  }
  const out = [];
  for (let j = 0; j < n; j++) {
    const pr = lines[(j - 1 + n) % n], cu = lines[j];
    const dp = d[(j - 1 + n) % n], dc = d[j];
    const cross = pr.dir.x * cu.dir.y - pr.dir.y * cu.dir.x;
    if (Math.abs(cross) < 1e-7) { out.push(P(pts[j].x + cu.n.x * dc, pts[j].y + cu.n.y * dc)); continue; }
    const t = ((cu.p.x - pr.p.x) * cu.dir.y - (cu.p.y - pr.p.y) * cu.dir.x) / cross;
    const q = P(pr.p.x + pr.dir.x * t, pr.p.y + pr.dir.y * t);
    const limit = 3 * Math.max(Math.abs(dp), Math.abs(dc), 0.01);
    if (dist(q, pts[j]) > limit) {
      out.push(P(pts[j].x + pr.n.x * dp, pts[j].y + pr.n.y * dp));
      out.push(P(pts[j].x + cu.n.x * dc, pts[j].y + cu.n.y * dc));
    } else out.push(q);
  }
  return out;
}

// do any two non-adjacent segments of a closed polygon cross?
export function selfIntersects(pts) {
  const n = pts.length;
  const ccw = (a, b, c) => (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      const c = pts[j], d = pts[(j + 1) % n];
      if (ccw(a, c, d) * ccw(b, c, d) < -1e-9 && ccw(a, b, c) * ccw(a, b, d) < -1e-9) return true;
    }
  }
  return false;
}

// solve f(x)=0 on [lo,hi] for monotone f
export function bisect(f, lo, hi, iters = 80) {
  let flo = f(lo);
  for (let i = 0; i < iters; i++) {
    const mid = (lo + hi) / 2, fm = f(mid);
    if ((fm < 0) === (flo < 0)) { lo = mid; flo = fm; } else hi = mid;
  }
  return (lo + hi) / 2;
}

// Remove small loops that appear when an offset curve is tighter than the offset distance
// (e.g. a seam allowance around a concave curve of radius < allowance). Returns the cleaned polygon.
export function removeLoops(pts, maxLoopFrac = 0.25) {
  let p = pts.slice();
  const ccw = (a, b, c) => (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
  for (let pass = 0; pass < 20; pass++) {
    const n = p.length;
    let hit = null;
    outer: for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        const c = p[j], d = p[(j + 1) % n];
        if (ccw(a, c, d) * ccw(b, c, d) < -1e-12 && ccw(a, b, c) * ccw(a, b, d) < -1e-12) {
          if (j - i <= n * maxLoopFrac) { hit = [i, j]; break outer; }
        }
      }
    }
    if (!hit) break;
    const [i, j] = hit, a = p[i], b = p[(i + 1) % n], c = p[j], d = p[(j + 1) % n];
    const r1x = b.x - a.x, r1y = b.y - a.y, r2x = d.x - c.x, r2y = d.y - c.y;
    const den = r1x * r2y - r1y * r2x;
    const t = ((c.x - a.x) * r2y - (c.y - a.y) * r2x) / den;
    const q = P(a.x + r1x * t, a.y + r1y * t);
    p = [...p.slice(0, i + 1), q, ...p.slice(j + 1)];
  }
  return p;
}
