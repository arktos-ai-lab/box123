// Dutch is the source: every text is looked up by its Dutch wording. Without a translation the Dutch text is shown and noted in `missed`.
let table = null; export const missed = new Set(); export const setTable = (t) => { table = t; }; export const english = () => !!table;
const plain = (s) => !/[A-Za-z]{2}|^[Uu]$/.test(s.replace(/\{\{.*?\}\}/g, ''));
const RANGE = /^(\d\d-\d\d-\d{4}) (?:tot en met|t\/m) (\d\d-\d\d-\d{4})$/;   // a period as a text of its own (M form)
export function T(s) { if (!table || s == null) return s; const r = RANGE.exec(s); if (r) return fill(T('{{}} tot en met {{}}'), [r[1], r[2]]); const k = String(s).replace(/\{\{[\s\S]*?\}\}/g, '{{}}').trim(); if (plain(k)) return s; const e = table[k]; if (e == null) { missed.add(k); return s; } return e; }
// puts the values in the holes: {{}} in order, {{2}} = the second value of the Dutch text
export function fill(t, v) { let i = 0; const r = t.replace(/\{\{(.*?)\}\}/g, (_, n) => { const x = v[table && /^\d$/.test(n) ? n - 1 : i++] ?? ''; return table ? numEn(x) : x; }); return table && /^\{\{/.test(t) ? r.charAt(0).toUpperCase() + r.slice(1) : r; }
// English number style in English (user 2027-01-01): 60,000 and 12.5%. The answers stay stored in the Dutch style (60.000, 12,5), as the form and
// the engine read them; numEn turns a Dutch number round for showing, toNl turns a number typed in English back. The same rules as build/numfmt.py,
// which does this for the translated texts: holes, tags, entities and links stay; law references ("article 3.116") and a value to type into the
// form ("enter: 1,0840") stay; a comma with three digits that is no percentage or 0,xxx is English already (60,000), so numEn can run twice.
const SKIP = /(\{\{.*?\}\}|<[^>]*>|&#?\w+;|https?:\/\/\S+)/s, NUM = /(?<![\d.,])(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+,\d+)(?!\d|[.,]\d)/g;
const LEGAL = /(?:articles?|sections?|art\.|artikel(?:en)?|paragraphs?|chapters?|§)\s*(?:\d+(?:[.:]\d+)*[a-z]?\s*(?:,|and|or|to)\s*)*$/i, ENTRY = /\benter:?\s*$/i;
const turn = (s) => s.replace(/\./g, '\0').replace(/,/g, '.').replace(/\0/g, ',');
export function numEn(s) { if (!table || typeof s !== 'string' || !/\d[.,]\d/.test(s)) return s; return s.split(SKIP).map((p, i) => (i % 2 ? p : p.replace(NUM, (m, _, at) => { const before = p.slice(0, at); if (LEGAL.test(before.slice(-60)) || ENTRY.test(before.slice(-12))) return m; if (!m.includes('.') && /^[1-9]\d*,\d{3}$/.test(m) && !p.slice(at + m.length).trimStart().startsWith('%')) return m; return turn(m); }))).join(''); }
export const toNl = (s) => { const t = String(s ?? '').trim(); return table && /^-?(\d+\.\d+|\d{1,3}(,\d{3})+(\.\d+)?)$/.test(t) ? turn(t) : s; };   /* a whole number typed in English ("12.5", "1,250.75") into a text field */
export const numLocale = () => (table ? 'en-GB' : 'nl-NL');   /* for toLocaleString of our own figures */
export const L = (s, ...v) => fill(T(s.join('{{}}')), v);
