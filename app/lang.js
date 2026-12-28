// Dutch is the source: every text is looked up by its Dutch wording. Without a translation the Dutch text is shown and noted in `missed`.
let table = null; export const missed = new Set(); export const setTable = (t) => { table = t; }; export const english = () => !!table;
const plain = (s) => !/[A-Za-z]{2}|^[Uu]$/.test(s.replace(/\{\{.*?\}\}/g, ''));
const RANGE = /^(\d\d-\d\d-\d{4}) (?:tot en met|t\/m) (\d\d-\d\d-\d{4})$/;   // a period as a text of its own (M form)
export function T(s) { if (!table || s == null) return s; const r = RANGE.exec(s); if (r) return fill(T('{{}} tot en met {{}}'), [r[1], r[2]]); const k = String(s).replace(/\{\{[\s\S]*?\}\}/g, '{{}}').trim(); if (plain(k)) return s; const e = table[k]; if (e == null) { missed.add(k); return s; } return e; }
// puts the values in the holes: {{}} in order, {{2}} = the second value of the Dutch text
export function fill(t, v) { let i = 0; const r = t.replace(/\{\{(.*?)\}\}/g, (_, n) => v[table && /^\d$/.test(n) ? n - 1 : i++] ?? ''); return table && /^\{\{/.test(t) ? r.charAt(0).toUpperCase() + r.slice(1) : r; }
export const L = (s, ...v) => fill(T(s.join('{{}}')), v);
