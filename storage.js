// storage.js — customers & saved projects in the browser (localStorage).
// Optional cloud sync with Supabase can replace these functions later without touching the rest of the app.

const KEY = { customers: 'smarttailor.customers', projects: 'smarttailor.projects' };
const mem = { customers: [], projects: [] };

function read(k) {
  try { const v = JSON.parse(localStorage.getItem(KEY[k]) || 'null'); if (Array.isArray(v)) { mem[k] = v; return v; } } catch (e) { /* storage unavailable */ }
  return mem[k];
}
function write(k, v) {
  mem[k] = v;
  try { localStorage.setItem(KEY[k], JSON.stringify(v)); return true; } catch (e) { return false; }
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const customers = {
  all: () => read('customers'),
  get: (id) => read('customers').find((c) => c.id === id),
  save(c) {
    const list = read('customers').slice();
    if (!c.id) c.id = uid();
    c.updated = new Date().toISOString();
    const i = list.findIndex((x) => x.id === c.id);
    if (i >= 0) list[i] = c; else list.unshift(c);
    write('customers', list);
    return c;
  },
  remove: (id) => write('customers', read('customers').filter((c) => c.id !== id)),
};

export const projects = {
  all: () => read('projects'),
  get: (id) => read('projects').find((p) => p.id === id),
  save(p) {
    const list = read('projects').slice();
    if (!p.id) p.id = uid();
    p.updated = new Date().toISOString();
    const i = list.findIndex((x) => x.id === p.id);
    if (i >= 0) list[i] = p; else list.unshift(p);
    write('projects', list.slice(0, 200));
    return p;
  },
  remove: (id) => write('projects', read('projects').filter((p) => p.id !== id)),
};

export function storageWorks() { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return true; } catch (e) { return false; } }
