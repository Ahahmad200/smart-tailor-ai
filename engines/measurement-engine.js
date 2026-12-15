// measurement-engine.js — measurement definitions, per-garment requirements, fit presets and validation.
// All measurements are in centimetres.

export const MEASUREMENTS = {
  // key: [label, group, min, max, how to measure]
  chest: ['Chest / bust circumference', 'upper', 60, 170, 'Around the fullest part of the chest, tape level across the back and under the arms. Relaxed breathing, tape snug but not tight.'],
  waist: ['Waist circumference', 'both', 50, 170, 'Around the natural waist (narrowest part of the torso), tape level.'],
  hip: ['Hip circumference', 'both', 60, 180, 'Around the fullest part of the hips/seat, tape level.'],
  shoulderWidth: ['Shoulder width (point to point)', 'upper', 30, 65, 'Across the back from one shoulder bone (end of shoulder) to the other.'],
  backWidth: ['Back width', 'upper', 28, 58, 'Across the back at armpit level, from one armpit crease to the other.'],
  frontChestWidth: ['Front chest width', 'upper', 26, 56, 'Across the front at armpit level, from one armpit crease to the other.'],
  neck: ['Neck circumference', 'upper', 28, 55, 'Around the base of the neck where a collar sits, one finger of room.'],
  neckWidth: ['Neck width', 'upper', 5, 12, 'Straight across the base of the neck from side neck point to side neck point (optional).'],
  neckDepth: ['Neck depth (front)', 'upper', 4, 14, 'Vertical drop from the side neck point level to the front neck point (optional).'],
  armholeDepth: ['Armhole depth', 'upper', 15, 35, 'From the nape (bone at back of neck) straight down to the level of the armpit, measured at centre back.'],
  shoulderSlope: ['Shoulder slope (drop)', 'upper', 2, 9, 'Vertical drop from the side neck point to the shoulder tip, in cm (optional; default 5).'],
  backLength: ['Back length (nape to waist)', 'upper', 30, 60, 'From the nape bone down the centre back to the natural waist.'],
  frontLength: ['Front length', 'upper', 30, 65, 'From the side neck point over the bust/chest down to the waist.'],
  waistcoatLength: ['Waistcoat length (nape to hem)', 'upper', 45, 85, 'From the nape (bone at back of neck) down the centre back to the desired waistcoat hem, normally 12–16 cm below the waist.'],
  underbust: ['Underbust circumference', 'upper', 55, 130, 'Around the ribcage directly under the bust, tape level (used to size the bust dart; optional).'],
  bustDepth: ['Bust point depth', 'upper', 18, 36, 'From the side neck point (where the neck meets the shoulder) straight down to the bust point (nipple), optional.'],
  bustSpan: ['Bust point span', 'upper', 11, 30, 'Distance between the two bust points, straight across (optional).'],
  coatLength: ['Coat length (nape to hem)', 'upper', 75, 140, 'From the nape (bone at back of neck) down the centre back to the desired coat hem: about knee level for an overcoat, mid-thigh for a short coat.'],
  jacketLength: ['Jacket length', 'upper', 55, 100, 'From the nape down the centre back to the desired jacket hem.'],
  shirtLength: ['Shirt length', 'upper', 50, 100, 'From the nape down the centre back to the desired shirt hem.'],
  sleeveLength: ['Sleeve length (shoulder tip to wrist)', 'upper', 40, 85, 'From the shoulder tip, down the slightly bent arm, to the wrist bone.'],
  upperArm: ['Upper arm circumference', 'upper', 18, 60, 'Around the upper arm, midway between shoulder and elbow.'],
  elbow: ['Elbow circumference', 'upper', 18, 45, 'Around the elbow with the arm slightly bent.'],
  wrist: ['Wrist circumference', 'upper', 12, 28, 'Around the wrist bone.'],
  bicep: ['Bicep circumference', 'upper', 20, 60, 'Around the fullest part of the upper arm (bicep), arm relaxed.'],
  thigh: ['Thigh circumference', 'lower', 35, 95, 'Around the fullest part of the thigh, just below the crotch.'],
  knee: ['Knee circumference', 'lower', 25, 60, 'Around the knee, leg straight.'],
  calf: ['Calf circumference', 'lower', 25, 60, 'Around the fullest part of the calf.'],
  ankle: ['Ankle circumference', 'lower', 18, 40, 'Around the ankle bone.'],
  trouserLength: ['Trouser length (waist to hem)', 'lower', 35, 130, 'From the waist down the outside of the leg to the desired hem.'],
  inseam: ['Inseam', 'lower', 20, 95, 'From the crotch down the inside of the leg to the hem.'],
  outseam: ['Outseam', 'lower', 50, 130, 'From the waist down the outside of the leg to the ankle bone.'],
  crotchDepth: ['Crotch depth', 'lower', 20, 40, 'Sitting on a hard chair: from the waist at the side down to the chair seat.'],
  crotchLength: ['Crotch length', 'lower', 50, 100, 'From centre front waist, between the legs, to centre back waist.'],
  kneeLength: ['Knee length', 'lower', 30, 70, 'From the waist at the side down to the middle of the knee.'],
  rise: ['Rise', 'lower', 18, 40, 'From the waist to the crotch level (front rise).'],
};

// Which measurements each garment needs. `req` must be entered, `opt` refine the draft when provided.
export const GARMENTS = {
  'mens-shirt': {
    name: "Men's shirt", category: 'upper', available: true, phase: 4,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'shirtLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'backLength', 'elbow'],
    defaults: { sa: 1.0, hemSa: 1.5 },
  },
  'womens-shirt': {
    name: "Women's shirt", category: 'upper', available: true, phase: 6,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'shirtLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['underbust', 'bustDepth', 'bustSpan', 'backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 1.5 },
  },
  'mens-blazer': {
    name: "Men's blazer", category: 'upper', available: true, phase: 5,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'jacketLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 3.5 },
  },
  'womens-blazer': {
    name: "Women's blazer", category: 'upper', available: true, phase: 6,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'jacketLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['underbust', 'bustDepth', 'bustSpan', 'backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 3.5 },
  },
  'mens-suit-jacket': {
    name: "Men's suit jacket", category: 'upper', available: true, phase: 5,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'jacketLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 3.5 },
  },
  'womens-suit-jacket': {
    name: "Women's suit jacket", category: 'upper', available: true, phase: 6,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'jacketLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['underbust', 'bustDepth', 'bustSpan', 'backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 3.5 },
  },
  'mens-coat': {
    name: "Men's coat", category: 'upper', available: true, phase: 5,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'coatLength', 'sleeveLength', 'bicep', 'wrist'],
    opt: ['backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope', 'elbow'],
    defaults: { sa: 1.0, hemSa: 4.0 },
  },
  'womens-coat': { name: "Women's coat", category: 'upper', available: false, phase: 6, req: [], opt: [] },
  'waistcoat': {
    name: 'Waistcoat', category: 'upper', available: true, phase: 5,
    req: ['chest', 'waist', 'hip', 'neck', 'shoulderWidth', 'backLength', 'waistcoatLength'],
    opt: ['backWidth', 'frontChestWidth', 'armholeDepth', 'shoulderSlope'],
    defaults: { sa: 1.0, hemSa: 1.5 },
  },
  'traditional': { name: 'Traditional garments', category: 'upper', available: false, phase: 6, req: [], opt: [] },
  'mens-trousers': {
    name: "Men's trousers", category: 'lower', available: true, phase: 7,
    req: ['waist', 'hip', 'crotchDepth', 'trouserLength'],
    opt: ['thigh', 'knee', 'ankle', 'kneeLength'],
    defaults: { sa: 1.5, hemSa: 4.0 },
  },
  'womens-trousers': { name: "Women's trousers", category: 'lower', available: false, phase: 7, req: [], opt: [] },
  'straight-trousers': {
    name: "Straight-leg trousers", category: 'lower', available: true, phase: 7,
    req: ['waist', 'hip', 'crotchDepth', 'trouserLength'],
    opt: ['thigh', 'knee', 'ankle', 'kneeLength'],
    defaults: { sa: 1.5, hemSa: 4.0 },
  },
  'slim-trousers': {
    name: "Slim-fit trousers", category: 'lower', available: true, phase: 7,
    req: ['waist', 'hip', 'crotchDepth', 'trouserLength'],
    opt: ['thigh', 'knee', 'ankle', 'kneeLength'],
    defaults: { sa: 1.5, hemSa: 4.0 },
  },
  'wide-trousers': {
    name: "Wide-leg trousers", category: 'lower', available: true, phase: 7,
    req: ['waist', 'hip', 'crotchDepth', 'trouserLength'],
    opt: ['thigh', 'knee', 'ankle', 'kneeLength'],
    defaults: { sa: 1.5, hemSa: 4.0 },
  },
  'shorts': {
    name: "Shorts", category: 'lower', available: true, phase: 7,
    req: ['waist', 'hip', 'crotchDepth', 'trouserLength'],
    opt: ['thigh', 'knee', 'ankle', 'kneeLength'],
    defaults: { sa: 1.5, hemSa: 3.0 },
  },
};

// Total garment ease in cm (added to the body measurement). `custom` starts from `regular`.
export const FIT_PRESETS = {
  slim:    { chest: 8,  waist: 10, hip: 8,  armholeDepth: 1.5, shoulder: 0,   bicep: 5,  cuff: 2.5, neck: 1.0, capEase: 1.5 },
  regular: { chest: 14, waist: 16, hip: 12, armholeDepth: 2.5, shoulder: 0.5, bicep: 9,  cuff: 3.5, neck: 1.5, capEase: 2.5 },
  relaxed: { chest: 20, waist: 24, hip: 18, armholeDepth: 3.5, shoulder: 1.0, bicep: 13, cuff: 4.5, neck: 2.0, capEase: 3.0 },
  loose:   { chest: 26, waist: 30, hip: 24, armholeDepth: 4.5, shoulder: 1.5, bicep: 17, cuff: 5.5, neck: 2.5, capEase: 3.5 },
};
// Jacket ease is larger than shirt ease (it is worn over a shirt). Total ease in cm added to the body measurement.
export const JACKET_PRESETS = {
  slim:    { chest: 10, waist: 12, hip: 8,  armholeDepth: 2.5, shoulder: 0.8, bicep: 9,  cuff: 5.0, neck: 1.5, capEase: 3.0 },
  regular: { chest: 16, waist: 18, hip: 12, armholeDepth: 3.0, shoulder: 1.0, bicep: 12, cuff: 6.0, neck: 2.0, capEase: 4.0 },
  relaxed: { chest: 22, waist: 26, hip: 18, armholeDepth: 4.0, shoulder: 1.3, bicep: 15, cuff: 7.0, neck: 2.5, capEase: 4.5 },
  loose:   { chest: 28, waist: 32, hip: 24, armholeDepth: 5.0, shoulder: 1.6, bicep: 18, cuff: 8.0, neck: 3.0, capEase: 5.0 },
};
// Women's shirt ease: total ease in cm added to the body measurement (bust, waist, hip).
export const WOMENS_SHIRT_PRESETS = {
  slim:    { chest: 6,  waist: 8,  hip: 6,  armholeDepth: 1.0, shoulder: 0,   bicep: 4,  cuff: 2.5, neck: 1.0, capEase: 2.0 },
  regular: { chest: 10, waist: 14, hip: 10, armholeDepth: 1.5, shoulder: 0.3, bicep: 7,  cuff: 3.5, neck: 1.5, capEase: 2.5 },
  relaxed: { chest: 16, waist: 20, hip: 16, armholeDepth: 2.5, shoulder: 0.8, bicep: 10, cuff: 4.5, neck: 2.0, capEase: 3.0 },
  loose:   { chest: 22, waist: 26, hip: 22, armholeDepth: 3.5, shoulder: 1.2, bicep: 14, cuff: 5.5, neck: 2.5, capEase: 3.5 },
};
// Women's jacket ease: worn over a blouse, less than the men's jacket. Total ease in cm added to the body measurement.
export const WOMENS_JACKET_PRESETS = {
  slim:    { chest: 8,  waist: 10, hip: 8,  armholeDepth: 1.8, shoulder: 0.5, bicep: 8,  cuff: 4.5, neck: 1.5, capEase: 3.0 },
  regular: { chest: 12, waist: 16, hip: 12, armholeDepth: 2.3, shoulder: 0.8, bicep: 10, cuff: 5.5, neck: 2.0, capEase: 3.5 },
  relaxed: { chest: 18, waist: 22, hip: 18, armholeDepth: 3.3, shoulder: 1.1, bicep: 13, cuff: 6.5, neck: 2.5, capEase: 4.0 },
  loose:   { chest: 24, waist: 28, hip: 24, armholeDepth: 4.3, shoulder: 1.4, bicep: 16, cuff: 7.5, neck: 3.0, capEase: 4.5 },
};
// Trouser ease: total ease in cm added to the body measurement. `crotch` is extra rise (sitting ease).
export const TROUSER_PRESETS = {
  slim:    { waist: 2, hip: 6,  thigh: 8,  knee: 4, crotch: 0.5 },
  regular: { waist: 2, hip: 10, thigh: 12, knee: 6, crotch: 1.0 },
  relaxed: { waist: 4, hip: 14, thigh: 16, knee: 8, crotch: 1.5 },
  loose:   { waist: 6, hip: 20, thigh: 22, knee: 12, crotch: 2.0 },
};
export const LOWER_GARMENTS = ['mens-trousers', 'straight-trousers', 'slim-trousers', 'wide-trousers', 'shorts'];
// Coat ease: worn over a jacket, so more than JACKET_PRESETS. Total ease in cm added to the body measurement.
export const COAT_PRESETS = {
  slim:    { chest: 16, waist: 20, hip: 16, armholeDepth: 3.5, shoulder: 1.0, bicep: 14, cuff: 6.5, neck: 3.0, capEase: 3.5 },
  regular: { chest: 22, waist: 26, hip: 22, armholeDepth: 4.5, shoulder: 1.3, bicep: 17, cuff: 7.5, neck: 3.5, capEase: 4.0 },
  relaxed: { chest: 28, waist: 32, hip: 28, armholeDepth: 5.5, shoulder: 1.6, bicep: 20, cuff: 8.5, neck: 4.0, capEase: 4.5 },
  loose:   { chest: 34, waist: 38, hip: 34, armholeDepth: 6.5, shoulder: 2.0, bicep: 23, cuff: 9.5, neck: 4.5, capEase: 5.0 },
};
// Waistcoats fit close to the body (worn under a jacket). Total ease in cm.
export const WAISTCOAT_PRESETS = {
  slim:    { chest: 4,  waist: 4,  hip: 4,  armholeDepth: 0.5, shoulder: 0,   neck: 1.0 },
  regular: { chest: 6,  waist: 6,  hip: 6,  armholeDepth: 1.0, shoulder: 0,   neck: 1.5 },
  relaxed: { chest: 9,  waist: 9,  hip: 9,  armholeDepth: 1.5, shoulder: 0.3, neck: 2.0 },
  loose:   { chest: 12, waist: 12, hip: 12, armholeDepth: 2.0, shoulder: 0.5, neck: 2.5 },
};
export const FIT_NAMES = { slim: 'Slim fit', regular: 'Regular fit', relaxed: 'Relaxed fit', loose: 'Loose fit', custom: 'Custom fit' };

export function resolveEase(fit = 'regular', overrides = {}, presets = FIT_PRESETS) {
  const base = presets[fit] || presets.regular;
  const out = { ...base };
  for (const k of Object.keys(overrides || {})) {
    const v = overrides[k];
    if (v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v))) out[k] = Number(v);
  }
  return out;
}

const isNum = (v) => v !== '' && v !== null && v !== undefined && Number.isFinite(Number(v));

export function cleanMeasurements(raw = {}) {
  const m = {};
  for (const k of Object.keys(MEASUREMENTS)) if (isNum(raw[k])) m[k] = Number(raw[k]);
  return m;
}

// Validate measurements for a garment. Returns { ok, errors:[{field,message}], warnings:[...] }
export function validate(garmentId, raw) {
  const g = GARMENTS[garmentId];
  const errors = [], warnings = [];
  const err = (field, message) => errors.push({ field, message });
  if (!g) { err(null, 'Unknown garment type.'); return { ok: false, errors, warnings }; }
  if (!g.available) { err(null, `${g.name} drafting engine is not built yet (planned for phase ${g.phase}).`); return { ok: false, errors, warnings }; }
  const m = cleanMeasurements(raw);

  for (const k of g.req) if (!(k in m)) err(k, `${MEASUREMENTS[k][0]} is required.`);
  for (const k of Object.keys(m)) {
    const [label, , min, max] = MEASUREMENTS[k];
    if (m[k] < min || m[k] > max) err(k, `${label} must be between ${min} and ${max} cm (entered ${m[k]}).`);
  }
  for (const k of Object.keys(raw || {})) {
    if (isNum(raw[k]) && Number(raw[k]) <= 0) err(k, `${(MEASUREMENTS[k] || [k])[0]} must be greater than zero.`);
  }
  if (errors.length) return { ok: false, errors, warnings };

  // relational (impossible-combination) checks
  const has = (k) => k in m;
  if (garmentId === 'mens-shirt') {
    if (m.shoulderWidth < m.neck / 2.2 + 12) err('shoulderWidth', 'Shoulder width is too small for this neck size.');
    if (m.neck > m.chest / 2) err('neck', 'Neck circumference is more than half the chest — check both values.');
    if (m.bicep > m.chest * 0.55) err('bicep', 'Bicep is too large compared with the chest.');
    if (m.wrist >= m.bicep) err('wrist', 'Wrist must be smaller than the bicep.');
    if (has('elbow') && !(m.elbow < m.bicep + 0.01 && m.elbow > m.wrist)) err('elbow', 'Elbow must be between wrist and bicep.');
    if (m.waist > m.hip + 25) err('waist', 'Waist is far larger than the hip — check both values.');
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (has('backWidth') && m.backWidth > m.shoulderWidth) err('backWidth', 'Back width cannot exceed shoulder width.');
    if (has('backWidth') && m.backWidth > m.chest / 2) err('backWidth', 'Back width cannot exceed half the chest.');
    if (has('frontChestWidth') && m.frontChestWidth > m.chest / 2) err('frontChestWidth', 'Front chest width cannot exceed half the chest.');
    if (has('backLength') && m.backLength >= m.shirtLength) err('shirtLength', 'Shirt length must be longer than the back length (nape to waist).');
    if (!has('backLength') && m.shirtLength < 55) err('shirtLength', 'Shirt length is too short to reach below the waist.');
    if (has('armholeDepth') && m.armholeDepth > (has('backLength') ? m.backLength : m.shirtLength * 0.6) - 8) err('armholeDepth', 'Armhole depth leaves no room above the waist.');
    if (m.sleeveLength < 35 + m.shoulderWidth * 0.2) warnings.push('Sleeve length looks short for this shoulder width.');
    if (m.sleeveLength > 75) warnings.push('Sleeve length is unusually long — check the value.');
  }
  if (garmentId === 'mens-blazer' || garmentId === 'mens-suit-jacket') {
    if (m.shoulderWidth < m.neck / 2.2 + 12) err('shoulderWidth', 'Shoulder width is too small for this neck size.');
    if (m.neck > m.chest / 2) err('neck', 'Neck circumference is more than half the chest — check both values.');
    if (m.bicep > m.chest * 0.55) err('bicep', 'Bicep is too large compared with the chest.');
    if (m.wrist >= m.bicep) err('wrist', 'Wrist must be smaller than the bicep.');
    if (has('elbow') && !(m.elbow < m.bicep + 0.01 && m.elbow > m.wrist)) err('elbow', 'Elbow must be between wrist and bicep.');
    if (m.waist > m.hip + 25) err('waist', 'Waist is far larger than the hip — check both values.');
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (m.waist > m.chest + 30) err('waist', 'Waist is far larger than the chest — check both values.');
    if (m.jacketLength < m.backLength + 15) err('jacketLength', 'Jacket length must be at least 15 cm longer than the back length (nape to waist) so the jacket covers the hip.');
    if (m.jacketLength > m.backLength + 45) warnings.push('Jacket length is very long compared with the back length — check the value.');
    if (has('backWidth') && m.backWidth > m.shoulderWidth) err('backWidth', 'Back width cannot exceed shoulder width.');
    if (has('backWidth') && m.backWidth > m.chest / 2) err('backWidth', 'Back width cannot exceed half the chest.');
    if (has('frontChestWidth') && m.frontChestWidth > m.chest / 2) err('frontChestWidth', 'Front chest width cannot exceed half the chest.');
    if (has('armholeDepth') && m.armholeDepth > m.backLength - 10) err('armholeDepth', 'Armhole depth leaves no room above the waist.');
    if (m.sleeveLength < 35 + m.shoulderWidth * 0.2) warnings.push('Sleeve length looks short for this shoulder width.');
    if (m.sleeveLength > 75) warnings.push('Sleeve length is unusually long — check the value.');
  }
  if (garmentId === 'womens-blazer' || garmentId === 'womens-suit-jacket') {
    if (m.jacketLength < m.backLength + 15) err('jacketLength', 'Jacket length must be at least 15 cm longer than the back length (nape to waist) so the jacket covers the hip.');
    if (m.jacketLength > m.backLength + 45) warnings.push('Jacket length is very long compared with the back length — check the value.');
  }
  if (garmentId === 'womens-shirt' || garmentId === 'womens-blazer' || garmentId === 'womens-suit-jacket') {
    if (m.shoulderWidth < m.neck / 2.2 + 10) err('shoulderWidth', 'Shoulder width is too small for this neck size.');
    if (m.neck > m.chest / 2) err('neck', 'Neck circumference is more than half the bust — check both values.');
    if (m.bicep > m.chest * 0.55) err('bicep', 'Bicep is too large compared with the bust.');
    if (m.wrist >= m.bicep) err('wrist', 'Wrist must be smaller than the bicep.');
    if (has('elbow') && !(m.elbow < m.bicep + 0.01 && m.elbow > m.wrist)) err('elbow', 'Elbow must be between wrist and bicep.');
    if (m.waist > m.chest + 30) err('waist', 'Waist is far larger than the bust — check both values.');
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (garmentId === 'womens-shirt' && m.shirtLength < m.backLength + 12) err('shirtLength', 'Shirt length must be at least 12 cm longer than the back length (nape to waist) so the shirt covers the hip.');
    if (m.backLength < 33 || m.backLength > 50) warnings.push('Back length (nape to waist) is unusual for an adult — check the value.');
    if (has('underbust') && m.underbust >= m.chest) err('underbust', 'Underbust must be smaller than the bust.');
    if (has('underbust') && m.chest - m.underbust > 30) err('underbust', 'Bust is more than 30 cm larger than the underbust — check both values.');
    if (has('bustSpan') && m.bustSpan > m.chest * 0.28) err('bustSpan', 'Bust point span is too wide for this bust.');
    if (has('bustDepth') && has('armholeDepth') && m.bustDepth < m.armholeDepth - 3) err('bustDepth', 'Bust point cannot be much higher than the armhole depth — check both values.');
    if (has('bustDepth') && m.bustDepth > m.backLength - 2) err('bustDepth', 'Bust point is too low for this back length.');
    if (has('backWidth') && m.backWidth > m.shoulderWidth) err('backWidth', 'Back width cannot exceed shoulder width.');
    if (has('backWidth') && m.backWidth > m.chest / 2) err('backWidth', 'Back width cannot exceed half the bust.');
    if (has('frontChestWidth') && m.frontChestWidth > m.chest / 2) err('frontChestWidth', 'Front chest width cannot exceed half the bust.');
    if (has('armholeDepth') && m.armholeDepth > m.backLength - 8) err('armholeDepth', 'Armhole depth leaves no room above the waist.');
    if (m.sleeveLength < 35 + m.shoulderWidth * 0.2) warnings.push('Sleeve length looks short for this shoulder width.');
    if (m.sleeveLength > 75) warnings.push('Sleeve length is unusually long — check the value.');
  }
  if (LOWER_GARMENTS.includes(garmentId)) {
    const isShorts = garmentId === 'shorts';
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (m.waist < m.hip * 0.55) err('waist', 'Waist is far smaller than the hip — check both values.');
    if (m.trouserLength < m.crotchDepth + (isShorts ? 8 : 45)) err('trouserLength', isShorts ? 'Shorts length must be at least 8 cm longer than the crotch depth.' : 'Trouser length must be at least 45 cm longer than the crotch depth (inseam too short for trousers).');
    if (m.crotchDepth > m.hip * 0.40) warnings.push('Crotch depth is very large for this hip — check the value.');
    if (has('thigh') && m.thigh > m.hip * 0.75) err('thigh', 'Thigh is too large compared with the hip.');
    if (has('thigh') && m.thigh < m.hip * 0.40) err('thigh', 'Thigh is too small compared with the hip.');
    if (has('knee') && has('thigh') && m.knee >= m.thigh) err('knee', 'Knee must be smaller than the thigh.');
    if (has('ankle') && has('knee') && m.ankle > m.knee) err('ankle', 'Ankle cannot be larger than the knee.');
    if (has('kneeLength') && !isShorts && !(m.kneeLength > m.crotchDepth + 8 && m.kneeLength < m.trouserLength - 8)) err('kneeLength', 'Knee position must be between the crotch level and the hem (at least 8 cm from each).');
  }
  if (garmentId === 'mens-coat') {
    if (m.shoulderWidth < m.neck / 2.2 + 12) err('shoulderWidth', 'Shoulder width is too small for this neck size.');
    if (m.neck > m.chest / 2) err('neck', 'Neck circumference is more than half the chest — check both values.');
    if (m.bicep > m.chest * 0.55) err('bicep', 'Bicep is too large compared with the chest.');
    if (m.wrist >= m.bicep) err('wrist', 'Wrist must be smaller than the bicep.');
    if (has('elbow') && !(m.elbow < m.bicep + 0.01 && m.elbow > m.wrist)) err('elbow', 'Elbow must be between wrist and bicep.');
    if (m.waist > m.hip + 25) err('waist', 'Waist is far larger than the hip — check both values.');
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (m.waist > m.chest + 30) err('waist', 'Waist is far larger than the chest — check both values.');
    if (m.coatLength < m.backLength + 30) err('coatLength', 'Coat length must be at least 30 cm longer than the back length (nape to waist) — shorter than that is a jacket.');
    if (m.coatLength > m.backLength + 85) warnings.push('Coat length is very long compared with the back length — check the value.');
    if (has('backWidth') && m.backWidth > m.shoulderWidth) err('backWidth', 'Back width cannot exceed shoulder width.');
    if (has('backWidth') && m.backWidth > m.chest / 2) err('backWidth', 'Back width cannot exceed half the chest.');
    if (has('frontChestWidth') && m.frontChestWidth > m.chest / 2) err('frontChestWidth', 'Front chest width cannot exceed half the chest.');
    if (has('armholeDepth') && m.armholeDepth > m.backLength - 10) err('armholeDepth', 'Armhole depth leaves no room above the waist.');
    if (m.sleeveLength < 35 + m.shoulderWidth * 0.2) warnings.push('Sleeve length looks short for this shoulder width.');
    if (m.sleeveLength > 75) warnings.push('Sleeve length is unusually long — check the value.');
  }
  if (garmentId === 'waistcoat') {
    if (m.shoulderWidth < m.neck / 2.2 + 12) err('shoulderWidth', 'Shoulder width is too small for this neck size.');
    if (m.neck > m.chest / 2) err('neck', 'Neck circumference is more than half the chest — check both values.');
    if (m.waist > m.hip + 25) err('waist', 'Waist is far larger than the hip — check both values.');
    if (m.hip < m.waist - 25) err('hip', 'Hip is far smaller than the waist — check both values.');
    if (m.waist > m.chest + 30) err('waist', 'Waist is far larger than the chest — check both values.');
    if (m.waistcoatLength < m.backLength + 6) err('waistcoatLength', 'Waistcoat length must be at least 6 cm longer than the back length (nape to waist).');
    if (m.waistcoatLength > m.backLength + 25) err('waistcoatLength', 'Waistcoat length is more than 25 cm below the waist — that is a long coat, not a waistcoat.');
    if (has('backWidth') && m.backWidth > m.shoulderWidth) err('backWidth', 'Back width cannot exceed shoulder width.');
    if (has('backWidth') && m.backWidth > m.chest / 2) err('backWidth', 'Back width cannot exceed half the chest.');
    if (has('frontChestWidth') && m.frontChestWidth > m.chest / 2) err('frontChestWidth', 'Front chest width cannot exceed half the chest.');
    if (has('armholeDepth') && m.armholeDepth > m.backLength - 10) err('armholeDepth', 'Armhole depth leaves no room above the waist.');
  }
  return { ok: errors.length === 0, errors, warnings };
}

// Fill optional measurements with proportional defaults. Returns { m, assumed:[{key,value,rule}] }
export function withDefaults(garmentId, raw) {
  const m = cleanMeasurements(raw);
  const assumed = [];
  const set = (k, v, rule) => { if (!(k in m)) { m[k] = Math.round(v * 10) / 10; assumed.push({ key: k, value: m[k], rule }); } };
  if (garmentId === 'mens-shirt' || garmentId === 'mens-blazer' || garmentId === 'mens-suit-jacket' || garmentId === 'mens-coat' || garmentId === 'waistcoat') {
    set('armholeDepth', m.chest / 6 + 7.5, 'chest ÷ 6 + 7.5');
    set('shoulderSlope', 5, 'standard male shoulder drop 5 cm');
    if (garmentId === 'mens-shirt') set('backLength', m.shirtLength * 0.58, '58% of shirt length');
    set('backWidth', Math.min(m.shoulderWidth - 4, m.chest * 0.36 + 2), 'shoulder width − 4 (max chest × 0.36 + 2)');
    set('frontChestWidth', m.backWidth - 2, 'back width − 2');
  }
  if (garmentId === 'womens-shirt' || garmentId === 'womens-blazer' || garmentId === 'womens-suit-jacket') {
    set('armholeDepth', m.chest / 6 + 6.5, 'bust ÷ 6 + 6.5');
    set('shoulderSlope', 4.5, 'standard female shoulder drop 4.5 cm');
    set('backWidth', Math.min(m.shoulderWidth - 3.5, m.chest * 0.36 + 1), 'shoulder width − 3.5 (max bust × 0.36 + 1)');
    set('frontChestWidth', m.backWidth - 2, 'back width − 2');
    set('underbust', m.chest - 14, 'bust − 14 (about a B cup)');
    set('bustDepth', m.armholeDepth + 3.5, 'armhole depth + 3.5');
    set('bustSpan', m.chest * 0.2, 'bust × 0.20');
  }
  if (LOWER_GARMENTS.includes(garmentId)) {
    set('thigh', m.hip * 0.60, 'hip × 0.60');
    set('knee', m.thigh * 0.66, 'thigh × 0.66');
    set('ankle', m.knee * 0.62, 'knee × 0.62');
    set('kneeLength', m.crotchDepth + (m.trouserLength - m.crotchDepth) / 2 - 4, 'crotch depth + half the inseam − 4');
  }
  return { m, assumed };
}
