// The few rules of Python that the calculation relies on, so that convert.js, facts.js and records.js give exactly what the Python files give.
// Whole numbers are plain numbers. A float with a whole value (50.0) is a Float, because JSON writes it differently; any other float is a plain number.
export class ValueError extends Error {}
export class Float extends Number {}
const fail = (m, E = TypeError) => { throw new E(m); };
export const isFloat = (x) => x instanceof Float || (typeof x === 'number' && !Number.isInteger(x));
export const float = (x) => (Number.isInteger(+x) ? new Float(+x) : +x);   // number -> Python float
export const like = (ref, x) => (isFloat(ref) ? float(x) : x + 0);   // x was worked out with ref: a float when ref is one
export const none = (x) => x === null || x === undefined;
export const blank = (x) => none(x) || x === '';   // x in (None, "")
export const isDict = (x) => x instanceof Map || (typeof x === 'object' && x !== null && !Array.isArray(x) && !(x instanceof Number));
export const items = (d) => (d instanceof Map ? [...d] : Object.entries(d));
export const has = (o, k) => Object.hasOwn(o, k);
export const setdefault = (o, k, v) => { if (!has(o, k)) o[k] = v; return o[k]; };
export const T = (x) => (Array.isArray(x) ? x.length > 0 : x instanceof Number ? +x !== 0 : isDict(x) ? items(x).length > 0 : !!x);   // truthy as in Python
export const or = (...l) => l.find(T) ?? l.at(-1);
const repr = (x) => (typeof x === 'string' ? (x.includes("'") && !x.includes('"') ? `"${x}"` : `'${x.replace(/[\\']/g, '\\$&')}'`) : str(x));
const digits = (x) => { if (Object.is(x, -0)) return '-0.0'; const a = Math.abs(x); if (a && (a < 1e-4 || a >= 1e16)) return x.toExponential().replace(/e([+-])(\d)$/, 'e$10$2'); return Number.isInteger(x) ? x + '.0' : String(x); };
export const str = (x) => (typeof x === 'string' ? x : none(x) ? 'None' : x === true ? 'True' : x === false ? 'False' : Array.isArray(x) ? `[${x.map(repr).join(', ')}]` : isFloat(x) ? digits(+x) : isDict(x) ? `{${items(x).map(([k, v]) => `${repr(k)}: ${repr(v)}`).join(', ')}}` : String(x + 0));
// digits of other scripts (a full-width ５) count as digits in Python
const zero_of = (c) => { let n = c; while (/\p{Nd}/u.test(String.fromCodePoint(n - 1))) n--; return n; };
export const ascii = (s) => (/[^\0-\x7f]/.test(s) ? s.replace(/\p{Nd}/gu, (c) => (c.codePointAt(0) - zero_of(c.codePointAt(0))) % 10) : s);
export const strip = (x) => str(x).trim();
export const int = (x) => { if (typeof x === 'string') x = ascii(x); if (typeof x === 'string') return /^\s*[+-]?\d+(_\d+)*\s*$/.test(x) ? Number(x.replaceAll('_', '')) + 0 : fail('int: ' + x, ValueError); if (typeof x === 'boolean') return +x; if (typeof x !== 'number' && !(x instanceof Number)) fail('int: ' + x); return Number.isFinite(+x) ? Math.trunc(x) + 0 : fail('int: ' + x, ValueError); };
export const toFloat = (x) => {   // float(x), as a plain number
  if (typeof x === 'number' || typeof x === 'boolean' || x instanceof Number) return +x;
  if (typeof x !== 'string') fail('float: ' + x);
  const t = ascii(x).trim(), m = t.match(/^([+-]?)(inf|infinity|nan)$/i);
  if (m) return /nan/i.test(m[2]) ? NaN : m[1] === '-' ? -Infinity : Infinity;
  return /^[+-]?(\d+(_\d+)*\.?(\d+(_\d+)*)?|\.\d+(_\d+)*)(e[+-]?\d+)?$/i.test(t) ? Number(t.replaceAll('_', '')) : fail('float: ' + x, ValueError);
};
export const round = (x) => { const f = Math.floor(x), d = x - f; return (d < 0.5 ? f : d > 0.5 ? f + 1 : f % 2 ? f + 1 : f) + 0; };   // half to even
export const floordiv = (a, b) => {   // a // b, with the sign of zero that floats have
  a = +a; b = +b; const m = a % b; let d = (a - m) / b;
  if (m && (b < 0) !== (m < 0)) d -= 1;
  if (!d) return Object.is(a / b, -0) || a / b < 0 ? -0 : 0;
  const f = Math.floor(d); return d - f > 0.5 ? f + 1 : f;
};
export const muldiv = (a, b, c) => { const n = BigInt(a) * BigInt(b), d = BigInt(c); return Number(n / d - (n % d !== 0n && (n < 0n) !== (d < 0n) ? 1n : 0n)); };   // a * b // c for whole numbers whose product is too large for a double
export const mod = (a, b) => ((a % b) + b) % b;
export const num = (x) => (typeof x === 'number' || x instanceof Number || typeof x === 'boolean' ? +x : fail('not a number: ' + x));
export const sum = (l) => l.reduce((t, x) => t + num(x), 0);
export const index = (l, i) => { const n = i < 0 ? i + l.length : i; return n >= 0 && n < l.length ? l[n] : fail('index', RangeError); };
export const at = (l, i, d = 0) => (i < l.length ? index(l, i) : d);
export const range = (n) => Array.from({ length: Math.max(0, n) }, (_, i) => i);
export const zip = (...l) => range(Math.min(...l.map((x) => x.length))).map((i) => l.map((x) => x[i]));
export const sorted = (l) => [...l].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
export const rpartition = (k) => { const i = k.lastIndexOf('::'); return i < 0 ? ['', k] : [k.slice(0, i), k.slice(i + 2)]; };   // owner, rest
export const rsplit = (s) => { const i = s.lastIndexOf('_'); return i < 0 ? fail('no _ in ' + s, RangeError) : [s.slice(0, i), s.slice(i + 1)]; };
// dates are day numbers
export const date = (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && t.getUTCDate() === d ? t / 864e5 : fail(`date ${y}-${m}-${d}`, ValueError); };
export const monthOf = (n) => new Date(n * 864e5).getUTCMonth() + 1;
export const isodate = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
export const fromiso = (s) => { const m = s.match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? date(+m[1], +m[2], +m[3]) : fail('date ' + s, ValueError); };
// JSON text as Python writes it: 50.0 stays 50.0 (JSON.stringify would write 50)
export const dumps = (x) => (typeof x === 'string' ? JSON.stringify(x) : none(x) ? 'null' : typeof x === 'boolean' ? String(x) : isFloat(x) ? digits(+x) : typeof x === 'number' ? String(x + 0) : Array.isArray(x) ? `[${x.map(dumps).join(',')}]` : `{${items(x).map(([k, v]) => `${JSON.stringify(k)}:${dumps(v)}`).join(',')}}`);
