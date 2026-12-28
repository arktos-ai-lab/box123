// Runs the calculation beside the page, so the page stays responsive. Nothing is sent anywhere.
import { calculator } from './once.js';
const get = (n) => fetch(new URL('../engine/' + n, import.meta.url)).then((r) => { if (!r.ok) throw new Error(n + ' ' + r.status); return r; });
const files = Promise.all([get('engine.wasm').then((r) => r.arrayBuffer()).then((b) => WebAssembly.compile(b)), get('laws.2025.json').then((r) => r.json()), get('shapes.json').then((r) => r.json())]);
let calc;
onmessage = async ({ data: { n, asked } }) => { try { calc ??= calculator(...(await files)); postMessage({ n, got: calc(asked) }); } catch (e) { calc = null; postMessage({ n, error: String(e?.message || e) }); } }; // after an error the engine starts afresh
