// A couple's calculation spread over several engines at once. The search for the cheapest split (app/calc/once.js) asks the engine
// dozens of cases per round, each some 10 ms of work, and before 2026-12-29 one engine did them one after the other: a VA couple
// waited up to 45 seconds. Here helper workers (helper.js), each with the same engine and laws, take a part of every round, so a
// laptop with 8 cores gives the result several times sooner. The answers are the same: the engine works out every case on its own
// and keeps nothing between cases. Without helpers (or when one fails) the cases are worked out by the calculation's own engine.

// pool(calc, files): the helpers for this calculation (calc from calculator(...files); files: the compiled engine, the laws, the shapes)
export function pool(calc, [module, laws, shapes]) {
  const helpers = [], size = Math.max(0, Math.min((typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 4) ? 3 : 11 /* phones with little memory: at most 3 helper engines */, ((typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1) - 1)); let n = 0;
  for (let i = 0; i < size; i++) {
    let w; try { w = new Worker(new URL('./helper.js', import.meta.url), { type: 'module' }); } catch { break; }
    const h = { w, ready: false, wait: new Map() }, stop = () => { h.ready = false; h.up(); for (const f of h.wait.values()) f({ error: 'helper stopped' }); h.wait.clear(); };
    h.started = new Promise((ok) => { h.up = ok; });
    w.onmessage = ({ data }) => { if (data.n === 0) { h.ready = !data.error; h.up(); return; } const f = h.wait.get(data.n); h.wait.delete(data.n); f?.(data); };
    w.onerror = stop; w.onmessageerror = stop;
    try { w.postMessage({ n: 0, module, laws, shapes }); } catch { w.terminate(); break; }   // a browser that cannot hand over the engine: no helpers
    helpers.push(h);
  }
  // the first big question waits until the helpers have read the laws (about a tenth of a second), at most 2 seconds: the calculation
  // itself never gives the worker a moment to take their messages in
  let started = Promise.race([Promise.all(helpers.map((h) => h.started)), new Promise((ok) => setTimeout(ok, 2000))]);
  const on = (h, job) => new Promise((ok) => { const k = ++n; h.wait.set(k, ok); h.w.postMessage({ n: k, job }); });
  // the figures of the splits the calculation yields ({answers, splits, full, case_, made}): one split here, more in equal parts
  const spread = async (asked) => {
    const { answers, splits, full, case_, made } = asked, here = (l) => calc.work({ answers, splits: l, full }, case_, made);
    if (splits.length < 2 || !helpers.length || !answers.every((a) => a.v == null || typeof a.v !== 'object')) return here(splits);
    if (started) { await started; started = null; }
    const free = helpers.filter((h) => h.ready); if (!free.length) return here(splits);
    const per = Math.ceil(splits.length / (free.length + 1)), parts = []; for (let i = 0; i < splits.length; i += per) parts.push(splits.slice(i, i + per));
    const away = parts.slice(1).map((l, i) => on(free[i], { answers, splits: l, full }).then((d) => (d.error === 'helper stopped' ? here(l) : d.error ? Promise.reject(new Error(d.error)) : d.out)));   // a helper that stopped: its part here
    const mine = here(parts[0]);
    return Object.assign(mine, ...(await Promise.all(away)));
  };
  return { spread, size: helpers.length, close: () => helpers.forEach((h) => h.w.terminate()) };
}

// The rest of a calculation over the pool: run is calc.steps(asked), r where it stopped (null: from the start). Kept in calc's memo.
export async function finish(calc, key, run, r, spread) { r ??= run.next(); while (!r.done) r = run.next(await spread(r.value)); return calc.keep(key, r.value); }
export async function drive(calc, asked, spread) { const key = calc.keyOf(asked); return calc.memo.has(key) ? calc.keep(key, calc.memo.get(key)) : finish(calc, key, calc.steps(asked), null, spread); }
