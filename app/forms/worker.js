// The calculation of the other forms beside the page: the engine of the income tax return (app/calc/, app/engine/) with the
// steps of app/forms/calc.js before it. Nothing is sent anywhere.
import { calculator } from '../calc/once.js'; import { pool, finish, drive } from '../calc/pool.js'; import { prepare } from './calc.js'; import { FORMS } from '../forms.js';
const get = (n) => fetch(new URL('../engine/' + n, import.meta.url)).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r; });
// a provisional assessment has the amounts of its own year (FORMS[form].laws, build/va_laws.mjs)
const wasm = get('engine.wasm').then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)), shapes = get('shapes.json').then((r) => r.json());
const files = (form) => Promise.all([wasm, get(FORMS[form]?.laws || 'laws.2025.json').then((r) => r.json()), shapes]);
let calc, made, helpers;
// prepare() asks the calculation for figures as it goes and cannot wait. A question that turns into a couple's search for the cheapest
// split stops it: the search runs over the helper engines (app/calc/pool.js), then prepare runs again from the start and finds that
// answer ready. Small questions (one person, the even split) are answered at once, as before. What a stopped run did is thrown away.
const STOP = new Error('stopped for the search');
async function prepared(form, answers) {
  const done = new Map(); let wanted;
  const quick = (asked) => { if (wanted) throw STOP; const key = calc.keyOf(asked);
    if (!done.has(key)) { if (calc.memo.has(key)) done.set(key, calc.memo.get(key)); else { const run = calc.steps(asked); let r = run.next(); while (!r.done && r.value.splits.length < 2) r = run.next(calc.work(r.value, r.value.case_, r.value.made)); if (!r.done) { wanted = { key, run, r }; throw STOP; } done.set(key, calc.keep(key, r.value)); } }
    const got = done.get(key); if (got instanceof Error) throw got; return structuredClone(got); };
  for (;;) { wanted = null; try { const p = prepare(form, answers, helpers.size ? quick : calc); if (!wanted) return p; } catch (e) { if (!wanted) throw e; }
    done.set(wanted.key, await finish(calc, wanted.key, wanted.run, wanted.r, helpers.spread).catch((e) => e)); }   // an error goes back to prepare where it asked, as before
}
// one request at a time, in order (the result, split and print screens may ask at once; the second then comes from the memo)
let queue = Promise.resolve(); onmessage = ({ data }) => { queue = queue.then(() => work(data)); };
async function work({ n, asked, form }) { try { if (made !== form) { calc = null; made = form; } if (!calc) { const f = await files(form); calc = calculator(...f); helpers?.close(); helpers = pool(calc, f); }
  const p = await prepared(form, asked.answers); postMessage({ n, got: await drive(calc, { ...p, split: FORMS[form]?.kind === 'VA' ? p.split || asked.split : asked.split || (['CA', 'MIG'].includes(FORMS[form]?.kind) ? p.split : null) }, helpers.spread) }); } catch (e) { calc = null; postMessage({ n, error: String(e?.message || e) }); } }
// CA and MIG: the split asked on the form itself; VA: the split the request asks (verdeel answers) counts first
