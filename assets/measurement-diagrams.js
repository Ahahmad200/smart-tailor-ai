// measurement-diagrams.js — schematic body figure with the selected measurement highlighted.
// Schematic only (not to scale); the text instruction in measurement-engine.js is authoritative.

const FIG = `
<g fill="none" stroke="#9aa3b2" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="60" cy="14" r="10"/>
  <path d="M55 24 L55 30 M65 24 L65 30"/>
  <path d="M55 30 L30 38 L26 60 L22 100 M65 30 L90 38 L94 60 L98 100"/>
  <path d="M30 38 L38 60 L40 84 L36 106 M90 38 L82 60 L80 84 L84 106"/>
  <path d="M36 106 L38 190 M60 106 L60 190 M84 106 L82 190 M36 106 L84 106"/>
</g>`;

const S = {
  chest: ['line', 36, 56, 84, 56], waist: ['line', 40, 84, 80, 84], hip: ['line', 35, 106, 85, 106],
  shoulderWidth: ['line', 28, 38, 92, 38], backWidth: ['line', 38, 50, 82, 50], frontChestWidth: ['line', 39, 50, 81, 50],
  neck: ['ring', 60, 29, 9, 3.2], neckWidth: ['line', 52, 30, 68, 30], neckDepth: ['line', 60, 30, 60, 42],
  armholeDepth: ['line', 60, 26, 60, 56], shoulderSlope: ['line', 60, 31, 92, 38], backLength: ['line', 60, 26, 60, 84],
  frontLength: ['line', 52, 30, 52, 84], jacketLength: ['line', 60, 26, 60, 122], shirtLength: ['line', 60, 26, 60, 130],
  sleeveLength: ['line', 92, 38, 100, 100], upperArm: ['ring', 96, 56, 4.5, 2], elbow: ['ring', 98, 76, 4, 2], wrist: ['ring', 100, 98, 3, 1.6], bicep: ['ring', 95, 48, 5, 2.2],
  thigh: ['ring', 47, 120, 11, 3], knee: ['ring', 47, 150, 8, 2.5], calf: ['ring', 47, 165, 7, 2.5], ankle: ['ring', 47, 185, 5, 1.8],
  trouserLength: ['line', 86, 84, 86, 190], inseam: ['line', 60, 106, 60, 190], outseam: ['line', 90, 84, 90, 186],
  crotchDepth: ['line', 94, 84, 94, 106], crotchLength: ['line', 60, 80, 60, 108], kneeLength: ['line', 90, 84, 90, 150], rise: ['line', 56, 84, 56, 106],
};

export function diagramSVG(key) {
  const s = S[key];
  let hi = '';
  if (s) {
    if (s[0] === 'line') hi = `<line x1="${s[1]}" y1="${s[2]}" x2="${s[3]}" y2="${s[4]}" stroke="#c2410c" stroke-width="2.4" stroke-linecap="round"/><circle cx="${s[1]}" cy="${s[2]}" r="2" fill="#c2410c"/><circle cx="${s[3]}" cy="${s[4]}" r="2" fill="#c2410c"/>`;
    else hi = `<ellipse cx="${s[1]}" cy="${s[2]}" rx="${s[3]}" ry="${s[4]}" fill="none" stroke="#c2410c" stroke-width="2.4"/>`;
  }
  return `<svg viewBox="0 0 120 196" role="img" aria-label="Where to measure" class="diagram">${FIG}${hi}</svg>`;
}
