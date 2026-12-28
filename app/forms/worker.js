// The calculation of the other forms beside the page: the engine of the income tax return (app/calc/, app/engine/) with the
// steps of app/forms/calc.js before it. Nothing is sent anywhere.
import { calculator } from '../calc/once.js'; import { prepare } from './calc.js'; import { FORMS } from '../forms.js';
const get = (n) => fetch(new URL('../engine/' + n, import.meta.url)).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r; });
// a provisional assessment has the amounts of its own year (FORMS[form].laws, build/va_laws.mjs)
const wasm = get('engine.wasm').then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)), shapes = get('shapes.json').then((r) => r.json());
const files = (form) => Promise.all([wasm, get(FORMS[form]?.laws || 'laws.2025.json').then((r) => r.json()), shapes]);
let calc, made;
onmessage = async ({ data: { n, asked, form } }) => { try { if (made !== form) { calc = null; made = form; } calc ??= calculator(...(await files(form))); const p = prepare(form, asked.answers, calc); postMessage({ n, got: calc({ ...p, split: FORMS[form]?.kind === 'VA' ? p.split || asked.split : asked.split || (['CA', 'MIG'].includes(FORMS[form]?.kind) ? p.split : null) }) }); } catch (e) { calc = null; postMessage({ n, error: String(e?.message || e) }); } };
// CA and MIG: the split asked on the form itself; VA: the split the request asks (verdeel answers) counts first
