// Answers on the page -> the case format the calculation reads. No tax rules here. Same as to_case in calc/convert.py, step by step.
// An answer is {who, id, type, v, text}. shapes: calc/shapes.json, how the engine wants each field.
import { T, ascii, at, blank, has, int, setdefault, sorted, str, sum } from './py.js';

// screens whose fields the engine looks up by their full id
const FULL = ['afwijkendpremieinkomeninvoer', 'aftrekdubbelebelastinginvoer'];
// screens the return has once, so their answers carry no owner
const ONCE = ['aangeverinvoer', 'partnerinvoer', 'fiscaalpartnersinvoer', 'kindereninvoer', 'winstaangifteinvoer', 'ondernemingeninvoer'];
const BUSINESS = /^(?:ondernemingsgegs|wwv|activa|passiva|stakingswinst|kia|winstkapitaal|onttrekkingonrz|willafschr|agrarische|priveonttr|eiamia|zeescheep|nietaftrek|vrijgesteldewinst|desinvest|toelaatbare|winstbuitenland)/;

// the repeat numbers in an id: kindereninvoer_pgkindtitel2_pgkindnaam -> [['pgkindtitel', 2]]
const rows_of = (parts) => parts.slice(1, -1).filter((p) => /\d$/.test(p) && !/box\d$/i.test(p)).map((p) => [p.replace(/\d+$/, ''), int(p.match(/\d+$/)[0])]);

// a loan wholly for the debt left after selling a home counts like a home loan: the same as a division with all of it for the home
function leftover_debt(answers) {
  const have = new Map(answers.map((a) => [a.who + '|' + a.id, a])), extra = [];
  for (const { who, id: name, v } of have.values()) if (name.endsWith('_hyprestheel') && v === 'Ja') {
    const stem = name.slice(0, -'hyprestheel'.length);
    for (const [total, part] of [['hypwrde0101', 'hypverd0101'], ['hypwrde3112', 'hypverd3112'], ['hyprente', 'hypverdhfdrente']]) {
      const amount = have.get(who + '|' + stem + total)?.v;
      if (T(amount) && !have.has(who + '|' + stem + part + 'hfdvblf')) for (const [end, x] of [['hfdvblf', amount], ['ander', '0']]) extra.push({ who, id: stem + part + end, type: 'amount', v: x, text: null });
    }
  }
  return [...answers, ...extra];
}

export function toCase(answers, shapes) {
  answers = leftover_debt(answers);
  const mine = Object.fromEntries(answers.filter((a) => /_(bnblbankrktuwdl|bnblbelgrktuwdl)$/.test(a.id) && T(a.v)).map((a) => [a.id.replace(/uwdl$/, 'wrde'), a.v]));
  answers = answers.map((a) => (has(mine, a.id) ? { ...a, v: mine[a.id] } : a));   // shared with others: only the own share of the value counts
  const given = Object.fromEntries(answers.map((a) => [a.id, a.v])), ids = Object.keys(given);
  const other = new Map(answers.map((a) => [a.who[0] + '|' + a.id, a.v]));
  const tail = (code, v = null) => ids.some((k) => k.endsWith('_' + code) && T(given[k]) && (v === null || given[k] === v));
  const nobody = answers.some((a) => a.id.endsWith('_fipkies2') && (a.text || '').startsWith('GEEN'));   // two partners this year, and the filer chose neither
  const couple = tail('fipnaam') && !tail('fipkies1', 'Nee') && !nobody;
  const couple_firms = new Set(answers.map((a) => a.who).filter((w) => w.slice(1))).size;
  let values = {}; const choices = {}, short = {}, numbered = {}, lists = new Map();
  const cell = (key, n, v) => { if (!lists.has(key)) lists.set(key, new Map()); lists.get(key).set(n.join(), [n, v]); };
  const periods = Math.max(1, ...ids.map((k) => [k.match(/invoerlijst1_situatieperiode\w+lijst(\d+)_onrzaakpersit/), given[k]]).filter(([m, v]) => m && T(v)).map(([m]) => int(m[1])));
  for (const a of answers) {
    if (blank(a.v) || a.v === 'NULL') continue;
    const parts = a.id.split('_');
    if (parts.length > 2 && ['b', 'e'].includes(parts.at(-1))) parts.push(parts.splice(-2).join('_'));   // a period: begin and end belong to one field
    let code = parts.at(-1); const rows = rows_of(parts), inner = parts.slice(1).join('_');
    let who = couple && !ONCE.includes(parts[0]) && !BUSINESS.test(parts[0]) ? { a: 'Blanco::', p: 'Partner::' }[a.who[0]] || '' : '';
    const twin = { a: 'p', p: 'a' }[a.who[0]] + '|' + a.id;
    if (parts[0] === 'ondernemersaftrek' && (!other.has(twin) || other.get(twin) === a.v)) who = a.who[0] === 'a' || other.has('a|' + a.id) ? '' : who;   // the same for both, or asked of one: no owner
    const first = rows.every(([, n]) => n === 1);
    if (couple_firms > 1 && BUSINESS.test(parts[0]) && a.who.slice(1)) who = 'Bedrijf ' + at('ABC', Math.min(int(a.who.slice(1)), 3) - 1) + '::';   // the engine knows the businesses by these names
    if (a.type === 'radio' || a.type === 'checkbox') {
      if (code.includes('bnblabactstp') && a.v === 'Nee' && tail(code, 'Ja')) continue;   // a sale in one company counts, whatever the other companies answer
      choices[who + inner + '$'] = a.v;
      if (first) { setdefault(short, who + code + '$', a.v); if (a.who[0] === 'a') setdefault(short, code + '$', a.v); }
      if (FULL.includes(parts[0])) choices[who + parts.join('_') + '$'] = a.v;
      continue;
    }
    let shape = has(shapes, code) ? shapes[code] : { shape: 'one', code: false };
    let v = a.type !== 'select' || shape.code ? a.v : a.text || a.v;
    if ((a.type === 'amount' || a.type === 'text') && /^(?:-?\d{1,3}(\.\d{3})+|-?\d+)$/.test(ascii(str(v))) && !/bsn|rsin|nr$|zaakhuis$|iban|telnr/.test(code)) v = int(str(v).replaceAll('.', ''));
    if (code.endsWith('iban')) v = str(v).replaceAll(' ', '');
    if (parts[0] === 'studieskosteninvoer') { const k = who + code.replace(/\d+(?=$|_)/g, '\\d*') + '$'; cell(k, [(lists.get(k)?.size || 0) + 1], v); continue; }
    if (/^inkwerkreisverg/.test(code) && rows.length && rows[0][1] > 1) { numbered[who + inner + '$'] = v; continue; }   // travel allowance of a second job, with its owner (VA LV_r1_2025nl_couple: lost for both partners)
    if (/^(wkia|wmiaeia)(invbedr|restvorigaang)$/.test(code)) numbered[inner + '$'] = v;   // read per investment as well as in a list
    if (['wondnaam', 'wondoms', 'wondvorm'].includes(code) && ids.some((k) => k.includes('wondpanlijst2_'))) shape = { shape: 'list' };
    if (parts[1].startsWith('inkpenspanlijst')) values[who + inner + '$'] = v;   // the engine turns these numbered rows into lists itself
    else if (code === 'bnblbankrktwrde' && given[parts.slice(0, -1).join('_') + '_bnblbankrktgroen'] === 'Ja') setdefault(values, who + 'bankrktwrde$', []).push(v);   // green savings have their own key
    else if (periods > 1 && /^onroerendezaakinvoerlijst1_situatieperiode/.test(inner)) {   // a home whose use changed during the year
      const re = new RegExp('^' + a.id.replace(/\d+_[^_]+$/, '(\\d+)_')), begin = Math.min(...ids.map((k) => k.match(re)).filter(Boolean).map((m) => int(m[1]))), last = rows.at(-1)[1];
      values[who + (last > begin || !code.endsWith('part') ? `lijst${last}_` : '') + code + '$'] = v;   // the first period of the partner carries no number
    } else if (/_[be]$/.test(code) || FULL.includes(parts[0])) values[who + parts.join('_') + '$'] = v;
    else if (rows.length && shape.shape === 'list') cell(who + [...parts.slice(1, -1).map((p) => p.replace(/\d+$/, '\\d+')), code].join('_') + '$', rows.map(([, n]) => n), v);
    else values[who + (first && !code.startsWith('wontonr') ? '' : parts.slice(1, -1).join('_') + '_') + code + '$'] = v;
  }
  for (const [key, map] of lists) {
    const cells = [...map.values()], depth = Math.max(...cells.map(([k]) => k.length));
    if (depth === 1) values[key] = Array.from({ length: Math.max(...cells.map(([k]) => k[0])) }, (_, i) => (map.has(String(i + 1)) ? map.get(String(i + 1))[1] : ''));
    else values[key] = cells.sort(([p], [q]) => { const i = p.findIndex((x, n) => x !== q[n]); return i < 0 ? p.length - q.length : i >= q.length ? 1 : p[i] - q[i]; }).map(([, v]) => v);
  }
  Object.assign(values, numbered);
  if (couple_firms > 1) {   // the engine falls back on the key without a name, so that key and every business must have a value of its own
    for (const d of [choices, values]) {
      for (const k of new Set(Object.keys(d).filter((x) => x.startsWith('Bedrijf ')).map((x) => x.split('::')[1]))) {
        const names = ['A', 'B', 'C'].slice(0, couple_firms).map((n) => `Bedrijf ${n}::${k}`), got = names.map((n) => d[n]), some = got.find((x) => x !== undefined);
        if (some === undefined) throw new RangeError('no value for ' + k);
        got.forEach((x, n) => { if (x === undefined) d[names[n]] = d === choices ? 'Nee' : typeof some === 'number' ? 0 : Array.isArray(some) ? [] : ''; });
        setdefault(d, k, d[names[0]]);
      }
    }
  }
  // What the form never asks, but the engine needs to hear.
  for (const k of Object.keys(values)) if (k.endsWith('_afttoelijfjaarkeuze$')) setdefault(choices, k.replaceAll('jaarkeuze$', () => 'jaarzelf$'), 'Nee');   // the annuity room was worked out on the form itself, unless the filer gave the amount
  if (tail('pgkindiackap', 'Ja') && !tail('pgkindiacka')) setdefault(short, 'pgkindiacka$', 'Ja');
  for (const k of Object.keys(values)) if (k.endsWith('onrzaakwev$')) setdefault(values, k.replaceAll('wev$', () => 'woz$'), values[k]);   // other buildings and land: the market value takes the place of the WOZ value
  // Questions the form did not ask, with the answer the engine should assume.
  for (const code of ['hypaflsrt', 'wondaftmeer', 'inkpensuitkdrvuitk']) if (!tail(code)) choices[code + '$'] = 'Ja';
  for (const [k, v] of Object.entries(choices)) { const m = k.match(/^(.*::)?inkpenspanlijst\d+_(inkpensuitk\w+\$)$/); if (m && v === 'Ja') short[(m[1] || '') + m[2]] = 'Ja'; }   // asked per row: a yes anywhere is the general answer, each row keeps its own
  const whose = new Map(answers.map((a) => [a.id.match(/wondpanlijst(\d+)_wondvan$/), a.v]).filter(([m, v]) => m && T(v)).map(([m, v]) => [int(m[1]), v]));
  if (whose.size) {   // by number: 1 filer, 2 partner, 3 both; the text on the form is the person's name
    for (const k of Object.keys(values)) if (k.endsWith('wondvan$')) delete values[k];
    values['wondpanlijst\\d+_wondvan$'] = Array.from({ length: Math.max(...whose.keys()) }, (_, i) => whose.get(i + 1) ?? '');
  }
  const drawn = Object.keys(values).filter((k) => k.endsWith('_wontonrwrd$'));
  if (drawn.length > 1) { const l = drawn.map((k) => values[k]); for (const k of drawn) delete values[k]; values['_wontonrwrd$'] = sum(l); }   // the engine takes one amount for all withdrawals
  if (tail('awawondondibpart', 'Ja') && !tail('awawondondibaang', 'Ja') && !tail('awawondondmgaang', 'Ja')) setdefault(values, 'wondpanlijst\\d+_wondvan$', ['2']);   // only the partner has a business
  const homes = sorted(new Set(ids.map((k) => [k.match(/_onroerendezaakinvoerlijst(\d+)_\w*onrzaakpersit(part)?$/), given[k]]).filter(([m, v]) => m && T(v)).map(([m]) => int(m[1]))));
  const both_own = answers.some((a) => /_onrzaakpersitpart$/.test(a.id) && T(a.v));
  if (homes.length > 1 && !both_own) {   // more than one home: the first one gets its number too
    for (const k of ['onrzaakpersit$', 'onrzaakwoz$', 'onrzaakland$']) if (has(values, k)) setdefault(values, 'onroerendezaakinvoerlijst1_' + k, values[k]);
    const worth = homes.map((n) => { for (const code of ['woz', 'wev']) { const re = new RegExp(`_onroerendezaakinvoerlijst${n}_onrzaak${code}$`), k = ids.find((x) => re.test(x) && T(given[x])); if (k) return given[k]; } return ''; });
    const main = new Set(answers.filter((a) => /_onrzaakpersit(part)?$/.test(a.id) && a.v === 'SOORTENSITUATIEONROERENDEZAAKPERIODE1').map((a) => int(a.id.match(/zaakinvoerlijst(\d+)_/)[1])));
    if (worth.every(T) && main.size < 2) values['onrzaakwoz$'] = worth.map((w) => int(str(w).replaceAll('.', '')));
  }
  if (nobody) choices['fipkies1$'] = 'Nee';
  if (!tail('wondaftzelfmeer')) choices['wondaftzelfmeer$'] = 'Ja';   // asked of starters only
  for (const k of Object.keys(choices)) if (/inkpenspanlijst\d+_inkpensarbafk\$$/.test(k) && choices[k] === 'Nee') setdefault(values, k.replaceAll('arbafk$', () => 'arbrev$'), 0);   // a row without a buy-out has no penalty interest; the engine counts the rows
  if (tail('bouwdepotbox1of3', 'Ja') && tail('bouwdepotdeel')) values = { 'bouwdepotsinvoer_bouwdepotrente$': '', ...values };   // building deposit in box 1: only the part of the interest that was filled in counts, not the interest itself as well
  for (const [k, v] of Object.entries(short)) setdefault(choices, k, v);   // last, so that a numbered key wins
  return { default: 'nee', choices, values, repeat: {}, checks: [], answers };
}
