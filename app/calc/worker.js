// Runs the calculation beside the page, so the page stays responsive. Nothing is sent anywhere.
// A couple's search for the cheapest split is spread over helper engines (app/calc/pool.js).
import { calculator } from './once.js'; import { pool, drive } from './pool.js';
const get = (n) => fetch(new URL('../engine/' + n, import.meta.url)).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r; });
const files = Promise.all([get('engine.wasm').then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)), get('laws.2025.json').then((r) => r.json()), get('shapes.json').then((r) => r.json())]);
let calc, helpers;
// one request at a time, in order (the result, split and print screens may ask at once; the second then comes from the memo)
let queue = Promise.resolve(); onmessage = ({ data }) => { queue = queue.then(() => work(data)); };
async function work({ n, asked }) { try { if (!calc) { const f = await files; calc = calculator(...f); helpers?.close(); helpers = pool(calc, f); } postMessage({ n, got: await drive(calc, asked, helpers.spread) }); } catch (e) { calc = null; postMessage({ n, error: String(e?.message || e) }); } } // after an error the engine starts afresh
