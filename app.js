// app.js — SMART TAILOR AI: routing, dashboard, customers, creation form, pattern workspace.
// Drafting maths lives in /engines, drawing in /patterns. This file only wires UI to them.

import { MEASUREMENTS, GARMENTS, FIT_NAMES, FIT_PRESETS, JACKET_PRESETS, WOMENS_JACKET_PRESETS, COAT_PRESETS, WOMENS_SHIRT_PRESETS, WAISTCOAT_PRESETS, TROUSER_PRESETS, LOWER_GARMENTS, validate, cleanMeasurements } from './engines/measurement-engine.js?v=0.5.0';
import { draftMensShirt } from './engines/shirt-pattern-engine.js?v=0.5.0';
import { draftWomensShirt } from './engines/womens-shirt-pattern-engine.js?v=0.5.0';
import { draftMensBlazer, draftWomensBlazer } from './engines/blazer-pattern-engine.js?v=0.5.0';
import { draftMensSuitJacket, draftWomensSuitJacket } from './engines/jacket-pattern-engine.js?v=0.5.0';
import { draftMensCoat } from './engines/coat-pattern-engine.js?v=0.5.0';
import { draftMensTrousers, draftStraightTrousers, draftSlimTrousers, draftWideTrousers, draftShorts } from './engines/trouser-pattern-engine.js?v=0.5.0';
import { draftMensWaistcoat } from './engines/waistcoat-pattern-engine.js?v=0.5.0';
import { layoutScene, pieceSceneStandalone, sceneToSVG } from './patterns/pattern-renderer.js?v=0.5.0';
import { exportSVG, exportPieceSVG, exportPDF, download, printSVG } from './patterns/pattern-exporter.js?v=0.5.0';
import { customers, projects, storageWorks } from './storage.js?v=0.5.0';
import { diagramSVG } from './assets/measurement-diagrams.js?v=0.5.0';

const ENGINES = { 'mens-trousers': draftMensTrousers, 'straight-trousers': draftStraightTrousers, 'slim-trousers': draftSlimTrousers, 'wide-trousers': draftWideTrousers, 'shorts': draftShorts, 'mens-shirt': draftMensShirt, 'mens-blazer': draftMensBlazer, 'mens-suit-jacket': draftMensSuitJacket, 'waistcoat': draftMensWaistcoat, 'mens-coat': draftMensCoat, 'womens-shirt': draftWomensShirt, 'womens-blazer': draftWomensBlazer, 'womens-suit-jacket': draftWomensSuitJacket };   // add new garment engines here

// Garment-specific controls shown in the form and the workspace. `def` is the engine default (used when blank).
const GARMENT_FIELDS = {
  'mens-shirt': { lengthLabel: 'Shirt length', extra: [{ k: 'pleat', label: 'Back box pleat (cm each side)', step: 0.5, def: 3 }, { k: 'pocket', type: 'check', label: 'Breast pocket' }] },
  'mens-blazer': { lengthLabel: 'Jacket length', extra: [{ k: 'lapelWidth', label: 'Lapel width (cm)', step: 0.5, def: 8 }, { k: 'chestPocket', type: 'check', label: 'Chest patch pocket' }] },
  'mens-suit-jacket': { lengthLabel: 'Jacket length', extra: [{ k: 'lapelWidth', label: 'Lapel width (cm)', step: 0.5, def: 8.5 }, { k: 'chestPocket', type: 'check', label: 'Chest welt pocket' }] },
  'womens-shirt': { lengthLabel: 'Shirt length', extra: [{ k: 'pleat', label: 'Back box pleat (cm each side, 0 = none)', step: 0.5, def: 0 }, { k: 'bustDart', type: 'check', label: 'Bust dart' }, { k: 'waistDart', type: 'check', label: 'Waist dart' }, { k: 'pocket', type: 'check', label: 'Breast pocket' }] },
  'womens-suit-jacket': { lengthLabel: 'Jacket length', extra: [{ k: 'lapelWidth', label: 'Lapel width (cm)', step: 0.5, def: 8 }, { k: 'bustDart', type: 'check', label: 'Bust dart' }, { k: 'waistDart', type: 'check', label: 'Waist dart' }, { k: 'chestPocket', type: 'check', label: 'Chest welt pocket' }] },
  'womens-blazer': { lengthLabel: 'Jacket length', extra: [{ k: 'lapelWidth', label: 'Lapel width (cm)', step: 0.5, def: 7.5 }, { k: 'bustDart', type: 'check', label: 'Bust dart' }, { k: 'waistDart', type: 'check', label: 'Waist dart' }, { k: 'chestPocket', type: 'check', label: 'Chest patch pocket' }] },
  'mens-coat': { lengthLabel: 'Coat length', extra: [{ k: 'lapelWidth', label: 'Lapel width (cm)', step: 0.5, def: 9.5 }, { k: 'buttons', label: 'Buttons (2–4)', step: 1, def: 3 }, { k: 'vent', type: 'check', label: 'Centre-back vent' }] },
  'mens-trousers': { lengthLabel: 'Trouser length', noSleeve: true, ease: ['waist', 'hip', 'thigh', 'knee', 'crotch'], extra: [{ k: 'sidePocket', type: 'check', label: 'Side pockets' }, { k: 'backPocket', type: 'check', label: 'Back welt pocket' }] },
  'straight-trousers': { lengthLabel: 'Trouser length', noSleeve: true, ease: ['waist', 'hip', 'thigh', 'knee', 'crotch'], extra: [{ k: 'sidePocket', type: 'check', label: 'Side pockets' }, { k: 'backPocket', type: 'check', label: 'Back welt pocket' }] },
  'slim-trousers': { lengthLabel: 'Trouser length', noSleeve: true, ease: ['waist', 'hip', 'thigh', 'knee', 'crotch'], extra: [{ k: 'sidePocket', type: 'check', label: 'Side pockets' }, { k: 'backPocket', type: 'check', label: 'Back welt pocket' }] },
  'wide-trousers': { lengthLabel: 'Trouser length', noSleeve: true, ease: ['waist', 'hip', 'thigh', 'knee', 'crotch'], extra: [{ k: 'sidePocket', type: 'check', label: 'Side pockets' }, { k: 'backPocket', type: 'check', label: 'Back welt pocket' }] },
  'shorts': { lengthLabel: 'Shorts length', noSleeve: true, ease: ['waist', 'hip', 'thigh', 'knee', 'crotch'], extra: [{ k: 'sidePocket', type: 'check', label: 'Side pockets' }, { k: 'backPocket', type: 'check', label: 'Back welt pocket' }] },
  'waistcoat': { lengthLabel: 'Waistcoat length', noSleeve: true, ease: ['chest', 'waist', 'hip', 'shoulder', 'neck'], extra: [{ k: 'buttons', label: 'Buttons (4–7)', step: 1, def: 5 }, { k: 'pocket', type: 'check', label: 'Lower welt pockets' }] },
};
const presetsFor = (g) => (LOWER_GARMENTS.includes(g) ? TROUSER_PRESETS : g === 'waistcoat' ? WAISTCOAT_PRESETS : g === 'mens-coat' ? COAT_PRESETS : g === 'womens-shirt' ? WOMENS_SHIRT_PRESETS : g === 'womens-blazer' || g === 'womens-suit-jacket' ? WOMENS_JACKET_PRESETS : g === 'mens-blazer' || g === 'mens-suit-jacket' ? JACKET_PRESETS : FIT_PRESETS);
function extraFieldsHTML(d, idp) {
  return (GARMENT_FIELDS[d.garment]?.extra || []).map((f) => f.type === 'check'
    ? `<label class="row" style="align-self:end"><input type="checkbox" data-c="${f.k}" id="${idp}-${f.k}" ${d[f.k] ? 'checked' : ''}> ${f.label}</label>`
    : `<div class="field" data-field="${f.k}"><label for="${idp}-${f.k}">${f.label}</label><input id="${idp}-${f.k}" data-o="${f.k}" type="number" step="${f.step}" value="${esc(d[f.k] === '' || d[f.k] == null ? f.def : d[f.k])}"><span class="msg" data-msg="${f.k}"></span></div>`).join('');
}
function applyGarmentDefaults(d) { const gd = GARMENTS[d.garment]?.defaults; if (gd) { d.sa = gd.sa; d.hemSa = gd.hemSa; } d.lapelWidth = ''; d.pleat = GARMENT_FIELDS[d.garment]?.extra?.find((f) => f.k === 'pleat')?.def ?? 3; d.buttons = ''; d.pocket = d.garment !== 'womens-shirt'; d.chestPocket = !String(d.garment).startsWith('womens-'); d.bustDart = true; d.waistDart = true; d.sidePocket = true; d.backPocket = true; }
const PX_PER_CM = 96 / 2.54;                           // CSS pixel density (approximate on-screen actual size)
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (v) => (v === '' || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));
const slug = (s) => String(s || 'pattern').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pattern';
const view = $('#view');

const blankDraft = () => ({ id: null, customerId: '', customerName: '', garment: 'mens-shirt', fit: 'regular', m: {}, ease: {}, sa: 1, hemSa: 1.5, sleeveWidthAdjust: '', lengthAdjust: '', sleeveLengthAdjust: '', pleat: 3, pocket: true, lapelWidth: '', chestPocket: true, vent: true, bustDart: true, waistDart: true, sidePocket: true, backPocket: true, buttons: '' });
const state = { draft: blankDraft(), result: null, selected: 'all', tab: 'adjust', view: { x: 0, y: 0, w: 100 }, scene: null };

function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 3200); }
function fmtDate(iso) { try { return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return ''; } }

// ---------------------------------------------------------------- engine glue
function engineOptions(d) {
  const ease = {};
  for (const [k, v] of Object.entries(d.ease || {})) if (num(v) !== null) ease[k] = num(v);
  return { fit: d.fit, ease, sa: num(d.sa) ?? 1, hemSa: num(d.hemSa) ?? 1.5, sleeveWidthAdjust: num(d.sleeveWidthAdjust) || 0, lengthAdjust: num(d.lengthAdjust) || 0, sleeveLengthAdjust: num(d.sleeveLengthAdjust) || 0, pleat: num(d.pleat) ?? (d.garment === 'womens-shirt' ? 0 : 3), pocket: !!d.pocket, chestPocket: !!d.chestPocket, vent: d.vent !== false, bustDart: d.bustDart !== false, sidePocket: d.sidePocket !== false, backPocket: d.backPocket !== false, waistDart: d.waistDart !== false, ...(num(d.lapelWidth) !== null ? { lapelWidth: num(d.lapelWidth) } : {}), ...(num(d.buttons) !== null ? { buttons: num(d.buttons) } : {}) };
}
function optionErrors(d) {
  const e = [];
  const sa = num(d.sa), hs = num(d.hemSa), pl = num(d.pleat);
  if (sa === null || sa < 0.3 || sa > 3) e.push({ field: 'sa', message: 'Seam allowance must be between 0.3 and 3 cm.' });
  if (hs === null || hs < 0.5 || hs > 6) e.push({ field: 'hemSa', message: 'Hem allowance must be between 0.5 and 6 cm.' });
  if ((d.garment === 'mens-shirt' || d.garment === 'womens-shirt') && (pl === null || pl < 0 || pl > 6)) e.push({ field: 'pleat', message: 'Back pleat must be between 0 and 6 cm.' });
  const nb = num(d.buttons), [bLo, bHi] = d.garment === 'mens-coat' ? [2, 4] : [4, 7];
  if ((d.garment === 'waistcoat' || d.garment === 'mens-coat') && d.buttons !== '' && d.buttons != null && (nb === null || nb < bLo || nb > bHi || !Number.isInteger(nb))) e.push({ field: 'buttons', message: `Buttons must be a whole number from ${bLo} to ${bHi}.` });
  const lw = num(d.lapelWidth); if (d.lapelWidth !== '' && d.lapelWidth != null && (lw === null || lw < 5 || lw > 12)) e.push({ field: 'lapelWidth', message: 'Lapel width must be between 5 and 12 cm.' });
  for (const [k, v] of Object.entries(d.ease || {})) { const n = num(v); if (v !== '' && (n === null || n < 0 || n > 40)) e.push({ field: 'ease-' + k, message: 'Ease must be between 0 and 40 cm.' }); }
  for (const k of ['sleeveWidthAdjust', 'lengthAdjust', 'sleeveLengthAdjust']) { const n = num(d[k]); if (d[k] !== '' && (n === null || n < -15 || n > 15)) e.push({ field: k, message: 'Adjustment must be between −15 and +15 cm.' }); }
  return e;
}
function runEngine() {
  const d = state.draft, eng = ENGINES[d.garment];
  if (!eng) {
    const g = GARMENTS[d.garment], name = g?.name || d.garment;
    // Listed as available but no engine registered = a stale cached copy of app.js, not a missing feature.
    const msg = g?.available ? `${name} is available, but this page is running an out-of-date copy of the app. Hard-refresh (Ctrl+Shift+R, or Cmd+Shift+R on Mac) to load the latest version.` : `${name} is not built yet.`;
    return { ok: false, errors: [{ field: null, message: msg }], warnings: [] };
  }
  const oe = optionErrors(d);
  if (oe.length) return { ok: false, errors: oe, warnings: [] };
  const res = eng(d.m, engineOptions(d));
  if (res.ok) { res.title = GARMENTS[d.garment].name; res.customer = d.customerName; res.date = new Date().toISOString().slice(0, 10); }
  return res;
}

// ---------------------------------------------------------------- routing
const routes = { dashboard: renderDashboard, create: renderCreate, customers: renderCustomers, customer: renderCustomerEditor, projects: renderProjects, workspace: renderWorkspace };
function route() {
  const [name = 'dashboard', arg] = location.hash.replace(/^#\/?/, '').split('/');
  const fn = routes[name] || renderDashboard;
  view.classList.toggle('wide', name === 'workspace');
  $$('.nav button').forEach((b) => b.removeAttribute('aria-current'));
  const navKey = name === 'customer' ? 'customers' : name === 'workspace' ? 'create' : name;
  $(`.nav button[data-nav="${navKey}"]`)?.setAttribute('aria-current', 'page');
  fn(arg);
  window.scrollTo(0, 0);
}
const go = (r) => { if (location.hash === '#/' + r) route(); else location.hash = '#/' + r; };
document.addEventListener('click', (e) => { const n = e.target.closest('[data-nav]'); if (n) { e.preventDefault(); go(n.dataset.nav); } });
window.addEventListener('hashchange', route);

// ---------------------------------------------------------------- dashboard
function renderDashboard() {
  const ps = projects.all(), cs = customers.all();
  view.innerHTML = `
  <section class="hero">
    <div><h1>Welcome to the studio</h1>
    <p>Enter a customer's measurements, choose a garment and fit, and get a real, actual-size pattern with seam allowances, notches, grainlines and cutting instructions.</p></div>
    <div class="row"><button class="btn brass" data-nav="create">＋ New pattern</button><button class="btn ghost" style="color:#fff;border-color:#ffffff66" data-nav="customers">Customer measurements</button></div>
  </section>
  ${storageWorks() ? '' : '<div class="alert warn">Browser storage is unavailable (private mode?). Customers and projects cannot be saved in this session.</div>'}
  <div class="grid g3" style="margin:1rem 0">
    <div class="card stat"><b>${ps.length}</b><span class="muted">Saved patterns</span></div>
    <div class="card stat"><b>${cs.length}</b><span class="muted">Customers</span></div>
    <div class="card stat"><b>${Object.values(GARMENTS).filter((g) => g.available).length} / ${Object.keys(GARMENTS).length}</b><span class="muted">Garment engines built</span></div>
  </div>
  <div class="grid g2">
    <section class="card"><div class="row spread"><h2>Recent patterns</h2><button class="btn ghost sm" data-nav="projects">All saved</button></div>
      ${ps.length ? `<ul class="list">${ps.slice(0, 5).map(projectRow).join('')}</ul>` : '<p class="muted">Nothing saved yet. Generate a pattern and press “Save project”.</p>'}</section>
    <section class="card"><div class="row spread"><h2>Customers</h2><button class="btn ghost sm" data-nav="customer/new">＋ Add</button></div>
      ${cs.length ? `<ul class="list">${cs.slice(0, 5).map((c) => `<li><span><b>${esc(c.name)}</b><br><small class="muted">${Object.keys(c.m || {}).length} measurements · ${fmtDate(c.updated)}</small></span><span class="row"><button class="btn sm" data-newfor="${c.id}">New garment</button><button class="btn ghost sm" data-nav="customer/${c.id}">Edit</button></span></li>`).join('')}</ul>` : '<p class="muted">No customers yet.</p>'}</section>
  </div>
  <section class="card" style="margin-top:1rem"><h2>Garment engines</h2>
    <div class="row">${Object.entries(GARMENTS).map(([id, g]) => `<span class="tag ${g.available ? '' : 'soon'}">${esc(g.name)}${g.available ? '' : ' · phase ' + g.phase}</span>`).join('')}</div>
    <p class="muted small" style="margin-bottom:0">Only engines with real drafting calculations are enabled. The rest are not faked — they are added phase by phase.</p></section>`;
}
function projectRow(p) {
  return `<li><span><b>${esc(p.title || GARMENTS[p.garment]?.name)}</b><br><small class="muted">${esc(p.customerName || 'No customer')} · ${esc(FIT_NAMES[p.fit] || p.fit)} · ${fmtDate(p.updated)}</small></span><span class="row"><button class="btn sm" data-open="${p.id}">Open</button><button class="btn danger sm" data-delproj="${p.id}">Delete</button></span></li>`;
}
view.addEventListener('click', (e) => {
  const o = e.target.closest('[data-open]'); if (o) { openProject(o.dataset.open); return; }
  const dp = e.target.closest('[data-delproj]'); if (dp && confirm('Delete this saved pattern?')) { projects.remove(dp.dataset.delproj); route(); return; }
  const nf = e.target.closest('[data-newfor]'); if (nf) { newFor(nf.dataset.newfor); }
});
function openProject(id) {
  const p = projects.get(id); if (!p) return;
  state.draft = { ...blankDraft(), ...p.draft, id: p.id };
  state.selected = 'all'; state.result = null; go('workspace');
}
function newFor(customerId) {
  const c = customers.get(customerId); state.draft = blankDraft();
  if (c) { state.draft.customerId = c.id; state.draft.customerName = c.name; state.draft.m = { ...c.m }; }
  go('create');
}

// ---------------------------------------------------------------- measurement fields
function mfield(key, val, { required = false, unused = false } = {}) {
  const [label, , min, max] = MEASUREMENTS[key];
  return `<div class="field mfield" data-field="${key}"><div class="field"><label for="m-${key}">${esc(label)}${required ? ' <span class="req" title="required">*</span>' : ''}</label>
    <input id="m-${key}" data-m="${key}" type="number" inputmode="decimal" step="0.1" min="${min}" max="${max}" value="${esc(val ?? '')}" placeholder="${min}–${max} cm"${required ? ' required' : ''}></div>
    <button type="button" class="info" data-info="${key}" aria-label="How to measure: ${esc(label)}">?</button>
    ${unused ? '<span class="hint">Stored, not used by this garment yet.</span>' : ''}<span class="msg" data-msg="${key}"></span></div>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-info]'); if (!b) return;
  const k = b.dataset.info, [label, , min, max, how] = MEASUREMENTS[k];
  let dlg = $('#infoDlg'); if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'infoDlg'; document.body.appendChild(dlg); }
  dlg.innerHTML = `<div class="row" style="align-items:flex-start;flex-wrap:nowrap">${diagramSVG(k)}<div><h3>${esc(label)}</h3><p>${esc(how)}</p><p class="muted small">Accepted range: ${min}–${max} cm. Use a flexible tape, keep it level, record in centimetres. Diagram is schematic.</p></div></div><form method="dialog" style="text-align:right"><button class="btn">Close</button></form>`;
  dlg.showModal();
});
function readMeasurements(root) { const m = {}; $$('[data-m]', root).forEach((i) => { if (i.value !== '') m[i.dataset.m] = i.value; }); return m; }

// ---------------------------------------------------------------- customers
function renderCustomers() {
  const cs = customers.all();
  view.innerHTML = `<div class="row spread"><h1>Customers</h1><button class="btn brass" data-nav="customer/new">＋ New customer</button></div>
  <div class="card">${cs.length ? `<ul class="list">${cs.map((c) => `<li><span><b>${esc(c.name)}</b><br><small class="muted">${esc(c.phone || '')} ${c.phone ? '· ' : ''}${Object.keys(c.m || {}).length} measurements · updated ${fmtDate(c.updated)}</small></span>
    <span class="row"><button class="btn sm" data-newfor="${c.id}">New garment</button><button class="btn ghost sm" data-nav="customer/${c.id}">Edit</button><button class="btn danger sm" data-delcust="${c.id}">Delete</button></span></li>`).join('')}</ul>` : '<p class="muted">No customers yet. Add one to store and reuse their measurements.</p>'}</div>`;
  $$('[data-delcust]', view).forEach((b) => b.addEventListener('click', () => { if (confirm('Delete this customer profile? Saved patterns are kept.')) { customers.remove(b.dataset.delcust); renderCustomers(); } }));
}
function renderCustomerEditor(id) {
  const c = id && id !== 'new' ? customers.get(id) : null;
  const group = (g, title) => `<fieldset><legend>${title}</legend><div class="mgrid">${Object.keys(MEASUREMENTS).filter((k) => MEASUREMENTS[k][1] === g).map((k) => mfield(k, c?.m?.[k])).join('')}</div></fieldset>`;
  view.innerHTML = `<h1>${c ? 'Edit customer' : 'New customer'}</h1>
  <form id="custForm" class="card" novalidate>
    <div class="grid g2"><div class="field"><label for="cname">Name <span class="req">*</span></label><input id="cname" value="${esc(c?.name || '')}" required autocomplete="off"><span class="msg" id="cnameMsg"></span></div>
    <div class="field"><label for="cphone">Phone / notes</label><input id="cphone" value="${esc(c?.phone || '')}" autocomplete="off"></div></div>
    <p class="muted small">Measurements in centimetres. Tap “?” beside any field for instructions and a diagram. Leave out what you don't need; each garment tells you what it requires.</p>
    ${group('upper', 'Upper body')}${group('both', 'Waist & hip (upper and lower garments)')}${group('lower', 'Lower body')}
    <div class="row"><button class="btn">Save customer</button><button type="button" class="btn ghost" data-nav="customers">Cancel</button></div>
  </form>`;
  $('#custForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('#cname').value.trim();
    if (!name) { $('#cnameMsg').textContent = 'Name is required.'; $('#cname').focus(); return; }
    const raw = readMeasurements(view), m = cleanMeasurements(raw), bad = [];
    for (const k of Object.keys(raw)) { const n = Number(raw[k]), [l, , mn, mx] = MEASUREMENTS[k]; if (!(n >= mn && n <= mx)) bad.push(`${l}: ${mn}–${mx} cm`); }
    if (bad.length) { toast('Out of range — ' + bad[0]); return; }
    customers.save({ ...(c || {}), name, phone: $('#cphone').value.trim(), m });
    toast('Customer saved'); go('customers');
  });
}

// ---------------------------------------------------------------- create
function garmentOptions(sel) {
  const grp = (cat, label) => `<optgroup label="${label}">${Object.entries(GARMENTS).filter(([, g]) => g.category === cat).map(([id, g]) => `<option value="${id}" ${id === sel ? 'selected' : ''} ${g.available && ENGINES[id] ? '' : 'disabled'}>${esc(g.name)}${g.available ? '' : ' — coming in phase ' + g.phase}</option>`).join('')}</optgroup>`;
  return grp('upper', 'Upper-body garments') + grp('lower', 'Lower-body garments');
}
function easeFields(d, prefix = 'e') {
  const PR = presetsFor(d.garment), P = PR[d.fit] || PR.regular;
  const defs = [['chest', 'Chest ease'], ['waist', 'Waist ease'], ['hip', 'Hip ease'], ['shoulder', 'Shoulder ease (per side)'], ['bicep', 'Sleeve (bicep) ease'], ['cuff', 'Cuff ease'], ['neck', 'Neck ease'], ['thigh', 'Thigh ease'], ['knee', 'Knee ease'], ['crotch', 'Rise (sitting) ease']].filter(([k]) => (GARMENT_FIELDS[d.garment]?.ease ? GARMENT_FIELDS[d.garment].ease.includes(k) : !['thigh', 'knee', 'crotch'].includes(k)));
  return defs.map(([k, l]) => `<div class="field" data-field="ease-${k}"><label for="${prefix}-${k}">${l} (cm)</label><input id="${prefix}-${k}" data-e="${k}" type="number" step="0.5" min="0" max="40" value="${esc(d.ease?.[k] ?? '')}" placeholder="${P[k]} (${esc(FIT_NAMES[d.fit] || '')})"><span class="msg" data-msg="ease-${k}"></span></div>`).join('');
}
function renderCreate() {
  const d = state.draft, g = GARMENTS[d.garment], cs = customers.all();
  const rest = Object.keys(MEASUREMENTS).filter((k) => !g.req.includes(k) && !g.opt.includes(k));
  view.innerHTML = `<h1>New pattern</h1>
  <form id="createForm" novalidate>
   <fieldset><legend>1 · Customer & garment</legend><div class="grid g3">
     <div class="field"><label for="cust">Saved customer</label><select id="cust"><option value="">— none / walk-in —</option>${cs.map((c) => `<option value="${c.id}" ${c.id === d.customerId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select><span class="hint">Choosing one loads their saved measurements.</span></div>
     <div class="field"><label for="cn">Customer name (printed on pattern)</label><input id="cn" value="${esc(d.customerName)}" autocomplete="off"></div>
     <div class="field"><label for="garment">Garment <span class="req">*</span></label><select id="garment">${garmentOptions(d.garment)}</select></div></div></fieldset>
   <fieldset><legend>2 · Measurements (cm) — ${esc(g.name)}</legend>
     <p class="legend muted"><span class="req">*</span> required. Optional ones refine the fit; if left blank a documented proportional default is used and listed on the pattern.</p>
     <div class="mgrid">${g.req.map((k) => mfield(k, d.m[k], { required: true })).join('')}</div>
     ${g.opt.length ? `<h3 style="margin-top:1rem">Optional refinements</h3><div class="mgrid">${g.opt.map((k) => mfield(k, d.m[k])).join('')}</div>` : ''}
     <details style="margin-top:1rem"><summary>Additional measurements (stored with the customer, not used by this garment)</summary><div class="mgrid" style="margin-top:.6rem">${rest.map((k) => mfield(k, d.m[k], { unused: true })).join('')}</div></details></fieldset>
   <fieldset><legend>3 · Fit & adjustments</legend><div class="grid g3">
     <div class="field"><label for="fit">Fitting style</label><select id="fit">${Object.entries(FIT_NAMES).map(([k, v]) => `<option value="${k}" ${k === d.fit ? 'selected' : ''}>${v}</option>`).join('')}</select><span class="hint">Custom fit starts from Regular — set the ease values below.</span></div>
     <div class="field" data-field="sa"><label for="sa">Seam allowance (cm)</label><input id="sa" data-o="sa" type="number" step="0.1" value="${esc(d.sa)}"><span class="msg" data-msg="sa"></span></div>
     <div class="field" data-field="hemSa"><label for="hemSa">Hem allowance (cm)</label><input id="hemSa" data-o="hemSa" type="number" step="0.1" value="${esc(d.hemSa)}"><span class="msg" data-msg="hemSa"></span></div>
     ${GARMENT_FIELDS[d.garment]?.noSleeve ? '' : `<div class="field" data-field="sleeveWidthAdjust"><label for="swa">Sleeve width adjust (± cm)</label><input id="swa" data-o="sleeveWidthAdjust" type="number" step="0.5" value="${esc(d.sleeveWidthAdjust)}" placeholder="0"><span class="msg" data-msg="sleeveWidthAdjust"></span></div>`}
     <div class="field" data-field="lengthAdjust"><label for="la">${GARMENT_FIELDS[d.garment]?.lengthLabel || 'Length'} adjust (± cm)</label><input id="la" data-o="lengthAdjust" type="number" step="0.5" value="${esc(d.lengthAdjust)}" placeholder="0"><span class="msg" data-msg="lengthAdjust"></span></div>
     ${GARMENT_FIELDS[d.garment]?.noSleeve ? '' : `<div class="field" data-field="sleeveLengthAdjust"><label for="sla">Sleeve length adjust (± cm)</label><input id="sla" data-o="sleeveLengthAdjust" type="number" step="0.5" value="${esc(d.sleeveLengthAdjust)}" placeholder="0"><span class="msg" data-msg="sleeveLengthAdjust"></span></div>`}
     ${extraFieldsHTML(d, 'o')}</div>
     <details style="margin-top:1rem"><summary>Garment ease overrides (blank = use fit preset)</summary><div class="grid g3" style="margin-top:.6rem">${easeFields(d)}</div></details></fieldset>
   <div id="errBox" aria-live="polite"></div>
   <div class="row"><button class="btn brass" id="gen">GENERATE PATTERN</button><button type="button" class="btn ghost" id="saveMeas">Save measurements to customer</button></div>
  </form>`;
  const form = $('#createForm');
  const sync = () => {
    d.customerName = $('#cn').value; d.m = readMeasurements(form); d.garment = $('#garment').value; d.fit = $('#fit').value; $$('[data-c]', form).forEach((i) => { d[i.dataset.c] = i.checked; });
    $$('[data-o]', form).forEach((i) => { d[i.dataset.o] = i.value; });
    d.ease = {}; $$('[data-e]', form).forEach((i) => { if (i.value !== '') d.ease[i.dataset.e] = i.value; });
  };
  $('#cust').addEventListener('change', (e) => { sync(); const c = customers.get(e.target.value); d.customerId = e.target.value; if (c) { d.customerName = c.name; d.m = { ...d.m, ...c.m }; } renderCreate(); });
  $('#garment').addEventListener('change', () => { sync(); applyGarmentDefaults(d); renderCreate(); });
  $('#fit').addEventListener('change', () => { sync(); renderCreate(); });
  $('#saveMeas').addEventListener('click', () => {
    sync();
    let c = d.customerId ? customers.get(d.customerId) : null;
    const name = (d.customerName || '').trim() || prompt('Customer name?'); if (!name) return;
    c = customers.save({ ...(c || {}), name, m: { ...(c?.m || {}), ...cleanMeasurements(d.m) } }); d.customerId = c.id; d.customerName = c.name; toast('Measurements saved to ' + c.name); renderCreate();
  });
  form.addEventListener('submit', (e) => { e.preventDefault(); sync(); const res = runEngine(); showErrors(form, res); if (res.ok) { state.result = res; state.selected = 'all'; state.tab = 'adjust'; go('workspace'); } });
}
function showErrors(form, res) {
  $$('.err', form).forEach((n) => n.classList.remove('err')); $$('[data-msg]', form).forEach((n) => { n.textContent = ''; });
  const box = $('#errBox', form);
  if (res.ok) { box.innerHTML = ''; return; }
  let first = null;
  for (const er of res.errors) {
    if (!er.field) continue;
    const f = $(`[data-field="${er.field}"]`, form); if (f) { f.classList.add('err'); const m = $(`[data-msg="${er.field}"]`, f); if (m) m.textContent = er.message; first = first || f; }
  }
  box.innerHTML = `<div class="alert err" role="alert"><b>The pattern cannot be generated yet.</b><ul>${res.errors.map((er) => `<li>${esc(er.message)}</li>`).join('')}</ul></div>`;
  (first?.querySelector('input,select') || box).focus?.();
}

// ---------------------------------------------------------------- projects
function renderProjects() {
  const ps = projects.all();
  view.innerHTML = `<h1>Saved projects</h1><div class="card">${ps.length ? `<ul class="list">${ps.map(projectRow).join('')}</ul>` : '<p class="muted">No saved projects yet.</p>'}</div>`;
}

// ---------------------------------------------------------------- workspace
function renderWorkspace() {
  if (!state.result) { const res = runEngine(); if (!res.ok) { toast('Fix the measurements first'); go('create'); return; } state.result = res; }
  const d = state.draft;
  view.innerHTML = `<div class="ws">
    <aside class="panel" aria-label="Pattern pieces"><div class="row spread"><h3 style="margin:0">Pieces</h3><button class="btn ghost sm" data-nav="create">← Edit</button></div><div class="pieces" id="navList"></div></aside>
    <section class="stage" id="stage" aria-label="Pattern view"></section>
    <aside class="panel side-r" aria-label="Pattern settings">
      <div class="row spread"><b>${esc(state.result.title)}</b><button class="btn brass sm" id="saveProj">Save project</button></div>
      <div class="muted small" style="margin-bottom:.5rem">${esc(d.customerName || 'No customer')}</div>
      <div class="tabs" role="tablist">${[['adjust', 'Adjust'], ['details', 'Details'], ['export', 'Export']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${state.tab === k}">${l}</button>`).join('')}</div>
      <div id="tabBody"></div>
    </aside></div>`;
  $('#saveProj').addEventListener('click', saveProject);
  $$('[data-tab]', view).forEach((b) => b.addEventListener('click', () => { state.tab = b.dataset.tab; $$('[data-tab]', view).forEach((x) => x.setAttribute('aria-selected', x === b)); renderTab(); }));
  renderTab(); renderNav(); mountStage(true);
}
function saveProject() {
  const d = state.draft;
  const title = `${state.result.title}${d.customerName ? ' — ' + d.customerName : ''}`;
  const p = projects.save({ id: d.id, title, customerId: d.customerId, customerName: d.customerName, garment: d.garment, fit: d.fit, draft: JSON.parse(JSON.stringify(d)) });
  d.id = p.id; toast('Project saved');
}
function renderNav() {
  const res = state.result, el = $('#navList'); if (!el) return;
  el.innerHTML = `<button aria-pressed="${state.selected === 'all'}" data-sel="all"><b>All pieces</b><small>${res.pieces.length} pieces · full layout</small></button>` +
    res.pieces.map((p) => `<button aria-pressed="${state.selected === p.id}" data-sel="${p.id}"><b>${esc(p.name)}</b><small>${esc(p.side)} · ${esc(p.qty)}</small></button>`).join('');
  $$('[data-sel]', el).forEach((b) => b.addEventListener('click', () => selectPiece(b.dataset.sel)));
}
function selectPiece(id) { state.selected = id; renderNav(); mountStage(true); }

function sceneFor() {
  const res = state.result, o = { sa: res.options.sa, hemSa: res.options.hemSa };
  return state.selected === 'all' ? layoutScene(res, o) : pieceSceneStandalone(res, state.selected, o);
}
function mountStage(fit) {
  const host = $('#stage'); if (!host) return;
  const scene = state.scene = sceneFor();
  host.innerHTML = `<div class="tools"><button data-z="in" aria-label="Zoom in">+</button><button data-z="out" aria-label="Zoom out">−</button><button data-z="fit" title="Fit pattern to window">Fit</button><button data-z="actual" title="Approximate actual size on this screen">1:1</button></div>${sceneToSVG(scene, { interactive: true })}<div class="hint">Scroll / pinch to zoom · drag to pan${state.selected === 'all' ? ' · tap a piece to inspect it' : ''}</div>`;
  const svg = $('svg', host);
  svg.removeAttribute('width'); svg.removeAttribute('height');
  if (state.selected !== 'all') $$('g.piece', svg).forEach((g) => g.classList.add('sel'));
  if (fit) fitView();
  applyView();
  bindStage(host, svg);
}
function box() { const r = $('#stage').getBoundingClientRect(); return { w: r.width || 800, h: r.height || 600 }; }
function fitView() { const b = box(), s = state.scene, w = Math.max(s.width, (s.height * b.w) / b.h) * 1.04; state.view = { x: s.width / 2 - w / 2, y: s.height / 2 - (w * b.h / b.w) / 2, w }; }
function applyView() { const svg = $('#stage svg'); if (!svg) return; const b = box(), v = state.view; svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.w * b.h / b.w}`); }
function zoomAt(f, cx, cy) { const b = box(), v = state.view; const px = v.x + (cx / b.w) * v.w, py = v.y + (cy / b.h) * (v.w * b.h / b.w); const nw = Math.min(1500, Math.max(3, v.w / f)); const k = nw / v.w; state.view = { x: px - (px - v.x) * k, y: py - (py - v.y) * k, w: nw }; applyView(); }
function bindStage(host, svg) {
  host.querySelector('.tools').addEventListener('click', (e) => {
    const z = e.target.closest('[data-z]')?.dataset.z; if (!z) return; const b = box();
    if (z === 'in') zoomAt(1.4, b.w / 2, b.h / 2); else if (z === 'out') zoomAt(1 / 1.4, b.w / 2, b.h / 2); else if (z === 'fit') { fitView(); applyView(); }
    else { const c = { x: state.view.x + state.view.w / 2, y: state.view.y + (state.view.w * b.h / b.w) / 2 }; const w = b.w / PX_PER_CM; state.view = { x: c.x - w / 2, y: c.y - (w * b.h / b.w) / 2, w }; applyView(); toast('Approx. actual size (screen density varies — check printed calibration square)'); }
  });
  svg.addEventListener('wheel', (e) => { e.preventDefault(); const r = host.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  const ptrs = new Map(); let moved = 0, pinch = 0;
  svg.addEventListener('pointerdown', (e) => { svg.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; pinch = 0; });
  svg.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return; const b = box();
    if (ptrs.size === 2) {
      const [a, c] = [...ptrs.values()]; const before = Math.hypot(a.x - c.x, a.y - c.y); p.x = e.clientX; p.y = e.clientY; const [a2, c2] = [...ptrs.values()]; const after = Math.hypot(a2.x - c2.x, a2.y - c2.y);
      const r = host.getBoundingClientRect(); if (before > 0) zoomAt(after / before, (a2.x + c2.x) / 2 - r.left, (a2.y + c2.y) / 2 - r.top); moved += 10; return;
    }
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
    const s = state.view.w / b.w; state.view.x -= dx * s; state.view.y -= dy * s; applyView();
  });
  const up = (e) => { const had = ptrs.delete(e.pointerId); if (had && moved < 5 && ptrs.size === 0 && e.type === 'pointerup' && state.selected === 'all') { const g = document.elementFromPoint(e.clientX, e.clientY)?.closest('g.piece'); if (g) selectPiece(g.dataset.piece); } };
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
}

// ----- right panel tabs
function renderTab() {
  const el = $('#tabBody'); if (!el) return;
  if (state.tab === 'adjust') renderAdjust(el); else if (state.tab === 'details') renderDetails(el); else renderExport(el);
}
function renderAdjust(el) {
  const d = state.draft;
  el.innerHTML = `<form id="adj" class="grid" style="gap:.6rem" novalidate>
    <div class="field"><label for="a-fit">Fitting style</label><select id="a-fit">${Object.entries(FIT_NAMES).map(([k, v]) => `<option value="${k}" ${k === d.fit ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    ${[['sa', 'Seam allowance (cm)', 0.1], ['hemSa', 'Hem allowance (cm)', 0.1], ['sleeveWidthAdjust', 'Sleeve width ± (cm)', 0.5], ['lengthAdjust', (GARMENT_FIELDS[d.garment]?.lengthLabel || 'Length') + ' ± (cm)', 0.5], ['sleeveLengthAdjust', 'Sleeve length ± (cm)', 0.5], ].filter(([k]) => !(GARMENT_FIELDS[d.garment]?.noSleeve && k.startsWith('sleeve'))).map(([k, l, st]) => `<div class="field" data-field="${k}"><label for="a-${k}">${l}</label><input id="a-${k}" data-o="${k}" type="number" step="${st}" value="${esc(d[k])}"><span class="msg" data-msg="${k}"></span></div>`).join('')}
    ${extraFieldsHTML(d, 'a')}
    <details><summary>Ease overrides</summary><div class="grid" style="gap:.5rem;margin-top:.5rem">${easeFields(d, 'ae')}</div></details>
    <div id="adjErr" aria-live="polite"></div></form>`;
  const form = $('#adj'); let t;
  const apply = () => {
    if (!form.isConnected || !$('#a-fit')) return;   // tab was switched before the debounce fired
    d.fit = $('#a-fit').value; $$('[data-c]', form).forEach((i) => { d[i.dataset.c] = i.checked; });
    $$('[data-o]', form).forEach((i) => { d[i.dataset.o] = i.value; });
    d.ease = {}; $$('[data-e]', form).forEach((i) => { if (i.value !== '') d.ease[i.dataset.e] = i.value; });
    const res = runEngine();
    $$('.err', form).forEach((n) => n.classList.remove('err')); $$('[data-msg]', form).forEach((n) => { n.textContent = ''; });
    const box2 = $('#adjErr');
    if (!res.ok) {
      for (const er of res.errors) { const f = er.field && $(`[data-field="${er.field}"]`, form); if (f) { f.classList.add('err'); const m = $('[data-msg]', f); if (m) m.textContent = er.message; } }
      box2.innerHTML = `<div class="alert err" role="alert">${res.errors.map((e2) => esc(e2.message)).join('<br>')}<br><small>Showing the last valid pattern.</small></div>`; return;
    }
    box2.innerHTML = ''; state.result = res;
    if (state.selected !== 'all' && !res.pieces.some((p) => p.id === state.selected)) state.selected = 'all';
    renderNav(); mountStage(false);   // keep the current zoom/pan
  };
  form.addEventListener('input', () => { clearTimeout(t); t = setTimeout(apply, 250); });
  form.addEventListener('change', () => { clearTimeout(t); t = setTimeout(apply, 50); });
}
function renderDetails(el) {
  const r = state.result, c = r.checks, ok = (a, b) => Math.abs(a - b) < 0.05;
  const f = (n) => (Math.round(n * 100) / 100).toString();
  const checks = (r.checkList || []).map((c) => [Math.abs(c.actual - c.expected) <= (c.tol ?? 0.05), `${c.label}: ${f(c.actual)}${c.expected ? ' vs ' + f(c.expected) : ''}`]);
  el.innerHTML = `<h3>Measurement summary</h3><table class="kv">${r.summary.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
  <h3 style="margin-top:.9rem">Drafting checks</h3>${checks.map(([p, t]) => `<div class="small ${p ? 'check-ok' : 'check-bad'}">${esc(t)}</div>`).join('')}
  ${r.warnings.length ? `<div class="alert warn"><b>Warnings</b><ul>${r.warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul></div>` : ''}
  ${r.assumed.length ? `<h3 style="margin-top:.9rem">Defaults used (not measured)</h3><table class="kv">${r.assumed.map((a) => `<tr><td>${esc(MEASUREMENTS[a.key][0])}</td><td>${a.value} cm<br><span class="muted">${esc(a.rule)}</span></td></tr>`).join('')}</table>` : ''}
  <div class="alert warn" style="margin-top:.9rem"><b>Status: DRAFT.</b> Formulas have not yet been validated against sample garments. Make a test garment (toile) and see <code>tests/VALIDATION.md</code> before cutting good fabric.</div>`;
}
function renderExport(el) {
  const sel = state.selected !== 'all', name = state.result.pieces.find((p) => p.id === state.selected)?.name;
  el.innerHTML = `<p class="small muted">All exports are actual size (1 unit = 1 cm) and never scaled to fit. Each includes a 10 cm calibration square and the measurement summary.</p>
  <h3>Whole pattern</h3><div class="export-grid">
    <button class="btn sm" data-x="svg">SVG</button><button class="btn sm" data-x="pdf-a4">PDF · A4 tiles</button>
    <button class="btn sm" data-x="pdf-a3">PDF · A3 tiles</button><button class="btn sm" data-x="pdf-large">PDF · large format</button>
    <button class="btn sm ghost" data-x="print-all" style="grid-column:1/-1">Print whole sheet…</button></div>
  <h3 style="margin-top:.9rem">Selected piece ${sel ? '— ' + esc(name) : ''}</h3>
  ${sel ? '' : '<p class="small muted">Select a piece in the list to enable these.</p>'}
  <div class="export-grid"><button class="btn sm" data-x="piece-svg" ${sel ? '' : 'disabled'}>SVG</button><button class="btn sm" data-x="piece-pdf-a4" ${sel ? '' : 'disabled'}>PDF · A4 tiles</button>
    <button class="btn sm" data-x="piece-pdf-a3" ${sel ? '' : 'disabled'}>PDF · A3 tiles</button><button class="btn sm ghost" data-x="piece-print" ${sel ? '' : 'disabled'}>Print…</button></div>
  <div class="alert warn small" style="margin-top:.9rem">In the print dialog choose <b>100% / Actual size</b> and turn off “Fit to page”. Then measure the calibration square: it must be 10 × 10 cm.</div>`;
  el.onclick = (e) => { const b = e.target.closest('[data-x]'); if (!b || b.disabled) return; try { doExport(b.dataset.x); } catch (err) { toast(err.message); } };
}
function doExport(kind) {
  const res = state.result, d = state.draft, base = slug(`${res.title}-${d.customerName || 'pattern'}`), o = { sa: res.options.sa, hemSa: res.options.hemSa };
  const id = state.selected;
  const pdf = (opts, tag) => download(`${base}${tag}.pdf`, exportPDF(res, { ...opts, ...o }), 'application/pdf');
  switch (kind) {
    case 'svg': download(`${base}.svg`, exportSVG(res, o), 'image/svg+xml'); break;
    case 'pdf-a4': pdf({ paper: 'a4' }, '-A4'); break;
    case 'pdf-a3': pdf({ paper: 'a3' }, '-A3'); break;
    case 'pdf-large': pdf({ mode: 'large', paper: 'a4' }, '-large-format'); break;
    case 'piece-svg': download(`${base}-${id}.svg`, exportPieceSVG(res, id, o), 'image/svg+xml'); break;
    case 'piece-pdf-a4': pdf({ paper: 'a4', pieceId: id }, `-${id}-A4`); break;
    case 'piece-pdf-a3': pdf({ paper: 'a3', pieceId: id }, `-${id}-A3`); break;
    case 'piece-print': printSVG(exportPieceSVG(res, id, o), `${res.title} — ${id}`); break;
    case 'print-all': printSVG(exportSVG(res, o), res.title, 'a3'); break;
  }
  toast('Export ready — print at 100% / actual size');
}

if (!location.hash) location.hash = '#/dashboard'; else route();
