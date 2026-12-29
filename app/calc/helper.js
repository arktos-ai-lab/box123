// One more engine beside the calculation's worker (app/calc/pool.js). The first message brings the compiled engine, the laws and the
// shapes of the questions; every later one some splits of a return to work out (work() of app/calc/once.js, with records made here
// from the same answers). After an error the engine starts afresh, as in the worker. Nothing is sent anywhere.
import { calculator } from './once.js';
let files, calc, seen, facts;   // seen, facts: the answers of the last return as text and its facts, made once per return
onmessage = ({ data: { n, module, laws, shapes, job } }) => { try { if (module) files = [module, laws, shapes]; calc ??= calculator(...files); if (module) return postMessage({ n });
  const key = JSON.stringify(job.answers); if (key !== seen) { facts = calc.caseOf(job.answers); seen = key; } postMessage({ n, out: calc.work(job, facts) }); } catch (e) { calc = null; seen = null; postMessage({ n, error: String(e?.message || e) }); } };
