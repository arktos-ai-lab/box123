// A case (convert.js) -> the facts the laws ask for. No tax rules here. Amounts in cents.
// Same as ../regelrecht-pilot/facts.py, function by function; the reason and the recordings behind each rule stand there (R.., P..).
import { T, ValueError, ascii, at, blank, date, float, floordiv, fromiso, has, index, int, isDict, isFloat, isodate, items, like, mod, monthOf, muldiv, none, num, or, range, round, rpartition, setdefault, sorted, str, strip, sum, toFloat, zip } from './py.js';
export { dumps, float } from './py.js';

export const FILER = '999990019', PARTNER = '123456782', NOBODY = '000000000';
export const JOINT = ['eigen_woning', 'box2', 'zorgkosten', 'giften', 'box3', 'dividendbelasting'];
const CARE_KINDS = ['genees', 'reisk', 'medic', 'hulpm', 'verv', 'kled', 'gezinsh'];

// forms CA and MIG: the part of a Dutch income that the Netherlands may not tax, "Vrijstelling box 1" on the form (facts.py NIET_IN_NL_BELAST)
const NIET_IN_NL_BELAST = ['inkwerknlnietbelast', 'inkovwnlnietbelast', 'inkpenspensbelastdeel', 'inkpenslijfbelastdeel', 'inkpensarbbelastdeel', 'inkpensuitkbelastdeel', 'inkpensovpubelastdeel'];
const MIG_OVB_KIND = { 'contant geld': 'contant', 'uitgeleend geld': 'uitgeleend_geld', 'rechten op periodieke uitkeringen': 'periodiek_recht' };
const ASSETS = { belegging: 'bnblbelgrktwrde', crypto: 'bnblcryptowrde0101', uitgeleend_geld: 'bnbluitgeldwrd0101', overig: 'bnblovbovbe', periodiek_recht: 'bnblpuwrd0101', premiedepot: 'bnblprdepotwrd0101' };

const _num = (v) => { try { return toFloat(v); } catch { return 0; } };
const isdigit = (s) => /^\d+$/.test(ascii(s));
export function cents(value) {
  if (typeof value === 'string' && !isdigit(value.trim().replace(/^-+/, ''))) value = value.trim().replaceAll('.', '').split(',')[0] || 0;   // the form reads 50.000 as 50000 and 1.234,56 as 1234
  return int(value) * 100;
}
const two = (n) => String(n).padStart(2, '0');
export function iso(text) {
  if (typeof text !== 'string') throw new TypeError('date: ' + str(text));
  const [day, month, year] = (text.replace(/[/.]/g, '-') + '-2025').split('-'); if (year === undefined) throw new ValueError('date: ' + text);   // the form also takes 1/1/1980 and 01.01.1980
  return `${year}-${two(int(month))}-${two(int(day))}`;
}

// Capital insurance from before 2001: on a Nee to the question whether the 2001 value was above the remaining exemption
// (bnblkapvwrd2001extra1/extra2) the form takes the payout as that value. true copies the form; false follows the wording
// of the question (nothing in box 1). DECISION FOR THE USER, see rebuild/README.md. Same switch as facts.py.
/* KIA at exactly EUR 2,900 of investment: art. 3.41 lid 2 Wet IB 2001 gives it only above 2,900, the form gives it at 2,900 (LF_kia_2x1450, T_M_kia_2900).
   We follow the form (user 2026-12-31): the form's 28% of 2,900 (812) is added to the carried-over KIA, which the law file adds to the deduction as given.
   Filer's own business only (no walk has a partner at exactly 2,900). Law warning: spec/law_deviations.json */
export const KIA_AT_LIMIT_AS_FORM = true;
const kia_limit_extra = (list) => (KIA_AT_LIMIT_AS_FORM && list.length && list.reduce((s, x) => s + x.bedrag, 0) === 290000 ? 81200 : 0);
export const KV_EXTRA_NEE_PAYOUT_AS_VALUE = true; /* user 2026-12-31: follow the form (the law would tax nothing in box 1); the field carries a law warning. Was false (the law) since 2026-12-21 */

// Default for anyone the form does not ask about (the partner, the empty record): living in the Netherlands, insured.
const RESIDENT = { woonland: 'NLD', binnenlands_belastingplichtig: true, kwalificerend_buitenlands_belastingplichtig: false,
  premieplichtig: true, aow_deel_jaar: 1, wlz_deel_jaar: 1, premie_prorata: false, winst_buiten_nederland: 0, winst_buitenland_mkb: 0, loon_buiten_nederland: 0, overig_werk_buiten_nederland: 0,
  kortingen_naar_wereldinkomen: false, box2_vrijgesteld: false, box2_vrijstelling: 0, wereldinkomen_extra: 0, arbeidsinkomen_extra: 0, winst_medegerechtigde: 0, schulden_zonder_drempel: 0, inkomsten_in_nederland_belast: true, bank_buitenland: 0, overig_buitenland: 0, schulden_buitenland: 0,
  premievrij_inkomen: 0, bijdragevrij_inkomen: 0, militair: false, buitenlandse_bronnen_box1: [], overig_buiten_nederland: 0, maanden_binnenlandse_belastingplicht: 12, maanden_buitenlandse_periode: 0, drempel_deel_jaar: 1, drempel_deel_jaar_giften: 1, terugtrekkingsakkoord: false, dagen_eigen_woning: 365, woz_waarde_tweede: 0, dagen_eigen_woning_tweede: 0, dagen_in_jaar: 365,
  eigendomsaandeel: 1, forfait_nihil: false, tijdelijk_elders_verblijf: false, erfpachtcanon: 0,
  opbrengst_tijdelijke_verhuur: 0, kosten_tijdelijke_verhuur: 0,
  uitkering_kapitaalverzekering: 0, premies_kapitaalverzekering: 0, premievoorwaarde_niet_voldaan: false,
  waarde_kapitaalverzekering_2001: 0, premies_kapitaalverzekering_2001: 0, vrijstelling_kapitaalverzekering_2001: 12342800,
  uitkering_kapitaalverzekering_ongelijke_premies: 0, premies_kapitaalverzekering_ongelijke_premies: 0 };

const date25 = (text) => fromiso(iso(text));

// calendar months of 2025 wholly within first..last, minus the months in ignore (the month of a move)
function whole_months(first, last, ignore = []) {
  let count = 0;
  for (let m = 1; m < 13; m++) { const begin = date(2025, m, 1), end = (m < 12 ? date(2025, m + 1, 1) : date(2026, 1, 1)) - 1; count += first <= begin && end <= last && !ignore.includes(m); }
  return count;
}
const _ls = (v) => (Array.isArray(v) ? v : [v]);
const set_at = (l, i, v) => { index(l, i); l[i < 0 ? i + l.length : i] = v; };

// pension panel rows named one by one (inkpenspanlijst3_inkpenspuitkink$) -> the list form; gaps stay empty
function numbered_panels(values) {
  const _lit = (k) => k.replace(/(inkpenspanlijst\d+_inkpens)\\w\*(oms|rev)\$$/, '$1$2').replace(/(inkpenspanlijst\d+_inkpens)\\w\*\(lh\|loonh\)\$$/, '$1lh$$').replace(/(inkpenspanlijst\d+_inkpens)\\w\*\(ink\|uitk\|bdrg\)\$$/, '$1ink$$');
  values = Object.fromEntries(Object.entries(values).map(([k, v]) => [_lit(k), v]));
  const sub = (m, k) => { if (!m.has(k)) m.set(k, new Map()); return m.get(k); };
  const pat = /^(?<who>.*::)?inkpenspanlijst(?<n>\d+)_(?<f>\w+)\$$/, found = new Map();
  for (const [key, val] of Object.entries(values)) { const m = key.match(pat)?.groups; if (m) sub(sub(found, m.who || ''), int(m.n)).set(m.f, val); }
  const depot = /^(?<who>.*::)?(?:bouwdepotsinvoer_)?(?<p>bouwdepotpan|looninvoerlijst)(?<n>\d+)_(?<f>\w+)\$$/, depots = new Map();   // same for the building deposit panel
  for (const [key, val] of Object.entries(values)) { const m = key.match(depot)?.groups; if (m) sub(depots, (m.who || '') + m.p + '\\d+_' + m.f).set(m.n, val); }
  if (depots.size) {
    values = Object.fromEntries(Object.entries(values).filter(([k]) => !depot.test(k)));
    for (const [f, byrow] of depots) { const first = values[f + '$'];
      values[f + '$'] = f.includes('_inkwerkreis') ? [...byrow.keys()].sort((a, b) => a - b).map((k) => byrow.get(k)) : byrow;   // travel fields: one entry per row that has them, like the km list
      if (f.includes('_inkwerkreisverg') && Array.isArray(first)) values[f + '$'] = [...first, ...values[f + '$']]; }   // the allowance of the first job stays in front of those of the next jobs (VA LG_r4_2025btl_05)
  }
  if (!found.size) return values;
  const out = Object.fromEntries(Object.entries(values).filter(([k]) => !pat.test(k)));
  for (const [who, panel] of found) {
    const top = Math.max(...panel.keys()), lists = {}, extra = {}, gaps = () => Array(top).fill('');
    const put = (name, n, val) => set_at(setdefault(lists, name, gaps()), n - 1, val);
    for (const [n, fields] of panel) for (const [f, val] of fields) {
      if (f === 'inkpenssoort' || f === 'inkpensland') put('inkpenspanlijst\\d+_' + f, n, val);
      else if (f.endsWith('oms')) put('inkpenspanlijst\\d+_inkpens\\w*oms', n, val);
      else if (/(ink|uitk|bdrg)$/.test(f) && f !== 'inkpenseuvp') put('inkpenspanlijst\\d+_inkpens\\w*(ink|uitk|bdrg)', n, val);
      else if (/(lh|loonh)$/.test(f)) put('inkpenspanlijst\\d+_inkpens\\w*(lh|loonh)', n, val);
      else if (f.endsWith('nietbel')) set_at(setdefault(extra, f, gaps()), n - 1, val);   // indexed by panel row: keep the row position
      else { setdefault(extra, f, []).push(val); if (f === 'inkpenseuvp') put('inkpenspanlijst\\d+_inkpens\\w*(ink|uitk|bdrg)', n, val); }
    }
    for (const [name, lst] of Object.entries(lists)) out[who + name + '$'] = lst;
    for (const [f, lst] of Object.entries(extra)) out[who + 'inkpenspanlijst\\d+_' + f + '$'] = lst;
  }
  return out;
}

// One record per person; whoever has no partner gets an empty record as partner. Joint facts stand in the filer's record.
// split: the filer's share in percent per joint item, default the case's own, else half each. Use float(50) for what Python gets as 50.0.
export function people(case_, split = null) {
  const _plain = (k) => k.replace(/(onroerendezaakinvoerlijst\d+_)\\w\*/g, '$1');
  const _fil = (k) => k.replace(/^\d+_[^:]*::/, 'Blanco::');   // a screen caption as owner is the filer
  const rename = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [f(k), v]));
  let values = rename(rename(numbered_panels(case_.values), _fil), _plain), choices = rename(rename(case_.choices, _fil), _plain);
  // forms CA and MIG ask property, debts and bank accounts per person: the filer's keys (Blanco::) move to the joint keys (facts.py)
  if ([...Object.keys(values), ...Object.keys(choices)].some((k) => k.endsWith('pgaangwoonland$'))) {
    const box = /^Blanco::(?=(?:onrzaak|onroerendezaak|hyp|schuld|bnbl|bouwdepot))/, move = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [box.test(k) && !(k.replace(box, '') in o) ? k.replace(box, '') : k, v]));
    values = move(values); choices = move(choices);
  }
  const bare = (k) => k.replace(/\$+$/, ''), cut = (l) => l.map(([k, v]) => { const [owner, rest] = rpartition(k); return [owner, bare(rest), v]; });
  const V = Object.entries(values), C = Object.entries(choices), VS = cut(V), CS = cut(C);   // values and choices as [key, value] and as [owner, name, value]
  const picked = (key, dflt = null) => (has(choices, key) ? choices[key] : dflt);   // choices.get
  const ends = (s, l) => l.some((x) => s.endsWith(x));
  let has_partner = V.some(([k]) => k.startsWith('fipnaam'));
  // the form keeps a partner row only with fipgetr Ja and fipsain Ja (plus name and BSN); otherwise a single filer
  if (has_partner && has(values, 'fippartbsn$') && picked('fipsain$') === 'Nee' && picked('fipecht$') === 'Nee' && picked('fipgetr$') === 'Nee') has_partner = false;
  let always_single = picked('fipkies1$') === 'Nee';
  // form CA: a partner without screens of his own is left out of the calculation, one heffingsvrij vermogen and every joint item with the filer (facts.py, LC_r6_b8, LC_r5_s2)
  const first_ = (name) => { const hit = V.find(([k]) => !k.includes('::') && bare(k).endsWith(name)); return hit ? hit[1] : null; };
  if (has_partner && first_('pgaangwoonland') !== null && first_('pgaangwoonland') !== 'NLD' && first_('pgaangtweedewoonl') !== 'NLD'
      && ![...V, ...C].some(([k]) => k.startsWith('Partner::'))) always_single = true;
  const couple = has_partner && !always_single;

  let owners = [''];   // whose keys get()/rows()/every() read by default; personal() sets it per person

  const belg_asked = C.some(([k, v]) => ends(k, ['bnblbelg0101$', 'owrverzoek$']) && v === 'Ja');
  const belg_shut = (p) => p.startsWith('bnblbelg') && ends(p, ['rktwrde', 'rktwrde3112', 'aankoop', 'verkoop', 'dividend']) && !belg_asked;   // the securities screens open only on bnblbelg0101 = Ja

  // who: '' joint or single, 'Partner', 'Blanco' (the filer); null = the owners set by personal()
  function get(pattern, dflt = null, who = null) {
    if (belg_shut(pattern)) return dflt;
    const bnl = pattern.startsWith('aft') || pattern.startsWith('inkov');   // wages count in full on the form; deductions and other work only the Dutch period
    for (const owner_now of who !== null ? [who] : owners) for (const [owner, name, value] of VS) if (owner === owner_now && (name.endsWith(pattern) || (bnl && name.endsWith(pattern + 'bnlper')))) return value;
    return dflt;
  }
  // a choice by exact key, bound to the owners set by personal() or unbound
  function choice(key, dflt = null) { for (const owner of owners) { const k = owner ? owner + '::' + key : key; if (has(choices, k)) return choices[k]; } return dflt; }
  function rows(pattern, who = null) {
    const value = get(pattern, [], who);
    if (isDict(value)) { const keys = new Map(items(value).map(([k, v]) => [int(k.replace(/\D/g, '') || 0), v])); return range(Math.max(0, ...keys.keys())).map((i) => (keys.has(i + 1) ? keys.get(i + 1) : '')); }   // by line number: gaps empty
    return _ls(value);
  }
  // all values of a field that sits once per line (venpan1_..., venpan2_...)
  function every(pattern, who = null, periods = false) {
    if (belg_shut(pattern)) return [];
    const out = [], bnl = pattern.startsWith('aft') || pattern.startsWith('inkov'), p = bnl || periods ? [pattern, pattern + 'bnlper', pattern + 'btlper'] : [pattern], whose = who !== null ? [who] : owners;
    for (const [owner, name, value] of VS) if (whose.includes(owner) && ends(name, p)) out.push(...(isDict(value) ? items(value).sort(([x], [y]) => int(x) - int(y)).map(([, v]) => v) : _ls(value)));   // a field of a later wage row comes by row number (numbered_panels; MIG LG_r31_mig2025_h_intorg)
    return out;
  }
  // who: look first at the answers bound to that person, then at the unbound ones
  function yes(pattern, n = null, who = '') {
    for (const owner of who ? [who, ''] : ['']) for (const [prefix, key, value] of CS) if (prefix === owner && key.endsWith(pattern)) { const number = key.match(/(?:panlijst|lijst|bouwdepotpan)(\d+)_/); if (n === null || !number || int(number[1]) === n + 1) return value.toLowerCase() === 'ja'; }
    return (case_.default ?? 'nee').toLowerCase() === 'ja';
  }
  // switch for the non-resident rules: only forms CA and MIG ask the country of residence; the IH return never does
  const NOT_RESIDENT_ALL_YEAR = get('pgaangwoonland') !== null;
  const CA_FORM = NOT_RESIDENT_ALL_YEAR && ![get('pgaangwoonland'), get('pgaangtweedewoonl')].includes('NLD');   // form CA: not resident at all in 2025 (a move between two other countries, LC_r1_a4, stays CA)
  const EMIGRANT = get('pgaangeinddat') !== null && !CA_FORM && get('pgaangwoonland') === 'NLD';   // form MIG: left the Netherlands during 2025
  // form CA, per person: country, qualifying, insured and the income outside the Netherlands, as the practice form uses them for the credits (facts.py non_resident)
  function non_resident(who, partner = false) {
    owners = who;
    let land, qualifies, insured = null;
    if (partner) { land = get('fipwoonland', 'NLD', ''); qualifies = picked('fippartkwalif$') === 'Ja'; insured = picked('fippremiepl$', 'Ja') === 'Ja'; if (land !== 'NLD') land = get('pgaangwoonland', land, ''); }   // a partner abroad gets the credits of the filer's country (LC_r7_p3, LC_r7_p4)
    else { land = get('pgaangwoonland', 'NLD', ''); qualifies = picked('pgaangkwalif$') === 'Ja' || (picked('pgaangbelwoonl$') === 'Nee' && picked('pgaanglaaginkomen$') === 'Ja'); if (picked('pgaangkbbvorigjaar$') === 'Nee' && picked('pgaanginkverkl$') === 'Nee') qualifies = false; }   // the form also calls qualifying whoever paid no tax at home because of a low income
    const exempt = sum(NIET_IN_NL_BELAST.map((p) => cents_filled(every(p)))), exempt_work = sum(NIET_IN_NL_BELAST.slice(0, 1).map((p) => cents_filled(every(p))));   // only the wage: the exempt part of other work stays in the labour income for the credits (LC_r1_a1, LC_r1_s4, LC_r2_k22)
    const out = { woonland: land, inkomsten_in_nederland_belast: picked((partner ? 'fip' : 'pgaang') + 'belgink$') !== 'Nee', binnenlands_belastingplichtig: partner && land === 'NLD', kwalificerend_buitenlands_belastingplichtig: qualifies,
      terugtrekkingsakkoord: !partner && land === 'GBR' && picked('pgaangvk$') === 'Ja',   // probe V12 (VA2027BTL h_nqw: labour credit 1,253)
      winst_buiten_nederland: total('aanvgegkwalifwuobtl'), winst_buitenland_mkb: total('aanvgegkwalifvamkb'),   // the last only from the VA abroad (app/forms/calc.js abroad)
      loon_buiten_nederland: total('aanvgegkwaliflzwbtl', 'aanvgegkwaliffooibtl'),
      overig_werk_buiten_nederland: total('aanvgegkwalifinkowbtl'),
      overig_buiten_nederland: total('aanvgegkwalifaowbtl', 'aanvgegkwaliflijfbtl', 'aanvgegkwalifbgbbtl', 'aanvgegkwalifalimbtlna', 'aanvgegkwalifuitkbtl'),
      kortingen_naar_wereldinkomen: true, box2_vrijgesteld: box2_exempt,   // form data model: credits on the world income of everyone (laws: art. 7.8)
      wereldinkomen_extra: exempt + total('aanvgegkwalifabbtl', 'aanvgegkwalifewbtl', 'aanvgegkwalifvawereld'),   // the last only from the VA abroad: corrections of the world income (app/forms/calc.js worldFix)
      arbeidsinkomen_extra: total('aanvgegkwalifvrijtbtl', 'aanvgegkwalifvrijvbtl', 'aanvgegkwalifbgbbtl') - exempt_work,
      bank_buitenland: total('aanvgegkwalifbankwrde'), overig_buitenland: total('aanvgegkwalifbelegwrde', 'aanvgegkwalifonrbtlwrde'), schulden_buitenland: total('aanvgegkwalifschuldwrde') };   // box 3 outside the Netherlands (LC_r2_k12)
    if (insured !== null) out.premieplichtig = insured;
    owners = [''];
    return out;
  }
  const filled = (x) => strip(x) !== '';
  const cents_of = (l) => sum(l.map(cents)), cents_filled = (l) => cents_of(l.filter(filled)), cents_or0 = (l) => sum(l.map((b) => cents(or(b, 0))));
  const gc = (f, who = null) => cents(or(get(f, 0, who), 0)), gcs = (l) => sum(l.map((f) => gc(f)));   // cents(get(f, 0) or 0)

  // art. 6.33 to 6.35: periodic gifts to an ANBI or a vereniging, other gifts to an ANBI or a steunstichting SBBI
  function gift_recipient_ok(i) {
    if (yes('aftgiftanb', i)) return true;
    if (yes('aftgiftper', i)) return yes('aftgiftver', i) && yes('aftgiftver25', i) && yes('aftgiftverrb', i) && !yes('aftgiftvervpb', i) && (yes('aftgiftvernl', i) || yes('aftgiftvereu', i));
    return yes('aftgiftsteun', i);
  }
  // a fixed amount per diet type, part of a year by days
  function diet_costs() {
    if (!yes('aftzorgdieetvrg')) return 0;
    const table = [['energieverrijkt in combinatie', 65000], ['eiwitverrijkt', 30000], ['energieverrijkt', 50000], ['glutenvrij', 120000], ['lactose', 20000], ['fodmap', 135000]], seen = new Set();
    let total = 0;
    for (const [typ, b, e] of zip(rows('aftzorgdieettyp'), rows('aftzorgdieetper_b'), rows('aftzorgdieetper_e'))) {
      const t = str(typ).toLowerCase(), amount = table.find(([k]) => t.includes(k))?.[1]; let days;
      if (amount === undefined || seen.has(t)) continue;
      seen.add(t);
      try { const d0 = date(2025, int(b.slice(3, 5)), int(b.slice(0, 2))), d1 = date(2025, int(e.slice(3, 5)), int(e.slice(0, 2))); days = d1 - d0 + 1; } catch { days = 365; }
      total += round(amount * Math.min(365, Math.max(0, days)) / 365);
    }
    return total;
  }
  const wage_lines_present = (w) => w.some(filled);

  function income(who) {
    let [wage, held, credit] = ['inkwerknlloon', 'inkwerknlloonh', 'inkwerknlarbk'].map((p) => rows(p, who));
    if (!wage.length) wage = rows('inkwerknlloontot', who);   // form MIG: the wage of the whole year
    let [kind, benefit, benefit_held] = ['inkpenssoort', '(ink|uitk|bdrg)', '(lh|loonh)'].map((p) => rows(p, who));
    let costs = or(rows('inkpenslijfafko', who), rows('inkpensovpuafko', who));   // art. 3.108: deductible costs
    const _panel = new Map();   // every pension row has its own deductible costs field
    for (const [_k, _v] of Object.entries(case_.values)) { const _m = _k.match(CA_FORM ? /inkpenspanlijst(\d+)_inkpens(?:lijf|puitk|arb|pens|ovpu)afko\$?$/ : /inkpenspanlijst(\d+)_inkpens(?:lijf|puitk|arb|pens)afko\$?$/);   /* form CA does deduct the costs of a payment without wage tax (LC_r1_s1, LG_r4_ca2025_23) */ if (_m && _k.startsWith('Partner::') === (who === 'Partner') && !Array.isArray(_v) && filled(_v)) _panel.set(int(_m[1]), _v); }
    if (_panel.size && rows('inkpenssoort', who).length > 1) costs = rows('inkpenssoort', who).map((_, i) => (_panel.has(i + 1) ? _panel.get(i + 1) : 0));
    const _credit = new Map();   // art. 8.11 lid 2 slotzin: the arbeidskorting the payer applied on a ZW/WAZO benefit, per panel
    for (const [_k, _v] of Object.entries(case_.values)) { const _m = _k.match(/inkpenspanlijst(\d+)_inkpenspuitkarbk\$?$/); if (_m && _k.startsWith('Partner::') === (who === 'Partner') && !Array.isArray(_v) && filled(_v)) _credit.set(int(_m[1]), _v); }
    let benefit_credit = rows('inkpenssoort', who).map((_, i) => (_credit.has(i + 1) ? _credit.get(i + 1) : 0));
    const _buib = new Map();   // foreign tax withheld on a foreign pension, per panel: with "the Netherlands may tax it" answered Nee the form credits it instead of exempting the pension
    for (const [_k, _v] of Object.entries(case_.values)) { const _m = _k.match(/inkpenspanlijst(\d+)_inkpenspensbuib\$?$/); if (_m && _k.startsWith('Partner::') === (who === 'Partner') && !Array.isArray(_v) && filled(_v)) _buib.set(int(_m[1]), _v); }
    const pension_tax = _buib.size ? rows('inkpenssoort', who).map((_, i) => (_buib.has(i + 1) ? _buib.get(i + 1) : 0)) : rows('inkpenspensbuib', who).length === rows('inkpenssoort', who).length ? rows('inkpenspensbuib', who) : [];
    let io_pension = rows('inkpenseuvp', who).filter(filled), io_exempt_total = 0;   // pension of an international organisation
    if (yes('inkpensintorgvrijgeu')) {
      if (yes('inkpensintorgwlzzvw') && !yes('inkpensintorgaowanw')) io_exempt_total = cents_of(io_pension);   // the exempt pension still carries premium and Zvw base
      io_pension = [];
    }
    const io_insured = io_pension.length > 0 && yes('inkpensintorgwlzzvw') && !yes('inkpensintorgaowanw');   // taxable: still insured (LS_r31_p2_intorg_taxable)
    // migration cases list every field set of every row: the amount of row i is the field of its own kind
    const per_row = new Set();
    const _pre = { 'Pensioenuitkering of afkoopsom': 'pens', 'Lijfrente-uitkering of afkoopsom': 'lijf', 'Periodieke uitkeringen of afkoopsom bij arbeidsongeschiktheid': 'arb', 'Uitkeringen zonder loonheffing': 'ovpu', 'Andere uitkeringen': 'uitk' };
    if (kind.length && Object.values(_pre).some((p) => rows('inkpens' + p + 'ink', who).length === kind.length)) {
      const _lands = rows('inkpensland', who);
      benefit = []; benefit_held = [];
      kind.forEach((k, i) => {
        if (k.startsWith('Pensioen internationale')) { benefit.push(at(or(rows('inkpenseuvpbnlper', who), rows('inkpenseuvp', who)), 0, 0)); benefit_held.push(0); return; }
        const pre = has(_pre, k) ? _pre[k] : null;
        if (kind.length > 1 && i === kind.length - 1) { benefit.push(0); benefit_held.push(0); return; }   // form MIG: the last row of a fully filled list adds nothing
        const [full, nlp] = pre ? ['ink', 'bnlper'].map((f) => rows('inkpens' + pre + f, who)) : [[], []];
        const foreign = !['', 'NLD'].includes(strip(at(_lands, i, 'NLD'))), dutch_part = foreign && nlp.length === kind.length;
        benefit.push(dutch_part ? at(nlp, i, 0) : at(full, i, 0));
        if (dutch_part) per_row.add(i);
        benefit_held.push(at(pre ? rows('inkpens' + pre + 'lh', who) : [], i, 0));
      });
    }
    if (!benefit.length && io_pension.length && kind.some((k) => k.startsWith('Pensioen internationale'))) { benefit = io_pension; benefit_held = []; }
    if (!benefit.length) { benefit = rows('inkpenspensink', who); benefit_held = rows('inkpenspenslh', who); }   // form CA: one pension
    if (!benefit.length) { benefit = rows('inkpenslijfink', who); benefit_held = rows('inkpenslijfinklh', who); }   // form MIG: one annuity
    const tips = rows('inkwerknlfooi', who).map((t) => (filled(t) ? t : 0));   // art. 3.81: tips from third parties
    let [km, dpw, comp] = ['inkwerkreiskm', 'inkwerkreisdpw', 'inkwerkreisverg'].map((p) => rows(p, who));
    // the allowance is narrowed in two steps: the part for home-work, then for public transport; the narrowest given counts
    const comp_wd = rows('inkwerkreisvergwoonwerkdl', who), comp_ov = rows('inkwerkreisvergov', who);
    comp = comp.map((c, i) => (filled(at(comp_ov, i, '')) ? at(comp_ov, i, '') : filled(at(comp_wd, i, '')) ? at(comp_wd, i, '') : c));
    // wage lines from abroad, embassies, international organisations (Besluit voorkoming dubbele belasting 2001 art. 8-10, Wfsv art. 8, Zvw art. 43)
    const soort = rows('inkwerksoort', who).map(str);
    const amt = (x) => (filled(x) ? cents(x) : 0);
    let [ab_loon, ab_held, ab_deel] = ['inkwerkbtlloon', 'inkwerkbtllhbdrg', 'inkwerkbelastdeel'].map((p) => rows(p, who));
    if (!ab_loon.length) ab_loon = rows('inkwerkbtlloonbnlper', who);   // form MIG: the part earned in the Dutch period
    const [io_loon, io_ph, io_held] = ['inkwerkintorgloon', 'inkwerkintorgphloon', 'inkwerkintorgloonh'].map((p) => rows(p, who));
    const abroad = { buitenlandse_bronnen_box1: [], vrijgesteld_buitenlands_inkomen: 0, vrijgesteld_buitenlands_inkomen_box2: 0, vrijgesteld_inkomen_buitenlandse_periode_box1: 0, loon_zonder_zvw: 0, loon_io_zonder_zvw: 0, premieloon_internationale_organisatie: 0, arbeidsinkomen_internationale_organisatie: 0 };
    const foreign = []; let ab_lines = 0, io_lines = 0, em_lines = 0;
    soort.forEach((k, i) => {
      if (k === 'Loon buiten Nederland' || k === 'Loon van ambassades en consulaten') {
        const w = amt(at(ab_loon, i, 0)), [taxed, taxed_all, zvw_paid] = ['inkwerkbelast', 'inkwerkbelastgeh', 'inkwerkbtllnzvw'].map((p) => yes(p, i, who));
        foreign.push({ bedrag: w, ingehouden: amt(at(ab_held, i, 0)), arbeidskorting: 0 });
        const embassy = k !== 'Loon buiten Nederland';
        em_lines += embassy; ab_lines += !embassy;
        if (!embassy && (yes('inkwerkbtlart', i, who) || yes('inkwerkbtlschip', i, who) || (yes('inkwerkbtlbest', i, who) && str(at(rows('inkwerkland', who), i, '')) !== 'BEL'))) abroad.buitenlandse_bronnen_box1.push({ inkomen: w, belasting: amt(at(rows('inkwerkbtlbbingb', who), i, 0)) });   // artist or sportsperson, ship's crew, a director outside Belgium: credit, not exemption (LR_r8_j_loon; probe P8, LG_r93_P8_noreis: credit 100)
        else abroad.vrijgesteld_buitenlands_inkomen += !taxed ? w : embassy || taxed_all ? 0 : Math.min(w, amt(at(ab_deel, i, 0)));   // not taxed abroad: all exempt; taxed and "geheven" Ja: nothing; Nee: the part the form names
        if (!zvw_paid) abroad.loon_zonder_zvw += w;
      } else if (k.startsWith('Vrijgesteld loon van een volkenrechtelijke')) {
        const w = amt(at(io_loon, i, 0));
        io_lines += 1;
        foreign.push({ bedrag: 0, ingehouden: amt(at(io_held, i, 0)), arbeidskorting: 0 });
        abroad.arbeidsinkomen_internationale_organisatie += w;
        if (yes('inkwerkintorgphvt', i, who)) {
          const base = yes('inkwerkintorgpphheel', i, who) ? w : amt(at(io_ph, i, 0));
          abroad.premieloon_internationale_organisatie += base;
          if (!yes('inkwerkintorgzvw', i, who)) abroad.loon_io_zonder_zvw += base;
        }
      }
    });
    // pensions and benefits paid from abroad; form MIG splits them in a Dutch and a foreign period
    const land = rows('inkpensland', who), is_abroad = (i) => !['', 'NLD'].includes(strip(at(land, i, 'NLD')));
    const NL_PART_FIELD = { 'Pensioenuitkering of afkoopsom': 'inkpenspensbnlper', 'Lijfrente-uitkering of afkoopsom': 'inkpenslijfbnlper', 'Periodieke uitkeringen of afkoopsom bij arbeidsongeschiktheid': 'inkpensarbbnlper', 'Andere uitkeringen': 'inkpensuitkbnlper' };
    const nl_part = new Map([['Pensioenuitkering of afkoopsom', 'inkpenspensbnlper'], ['Lijfrente-uitkering of afkoopsom', 'inkpenslijfbnlper'], ['Periodieke uitkeringen of afkoopsom bij arbeidsongeschiktheid', 'inkpensarbbnlper'], ['Andere uitkeringen', 'inkpensuitkbnlper']].map(([k, p]) => [k, rows(p, who)]));
    const seen_kind = new Map(), split_lines = new Set();
    kind.forEach((k, i) => {
      let n = (seen_kind.get(k) ?? -1) + 1; const part = nl_part.get(k); seen_kind.set(k, n);
      // a row of another kind with the same fields (a Ziektewet benefit asks inkpenspuitkink and inkpensuitkbnlper, like "Andere uitkeringen")
      // takes its place in that list too (probe P10, LG_r1_mig2025_14: Ziektewet, German other benefit, Ziektewet: the German row's Dutch part is 11,400, not 600)
      if (part) n = kind.slice(0, i).filter((x) => (NL_PART_FIELD[x] ?? (x === 'Ziektewetuitkering of WAZO' ? 'inkpensuitkbnlper' : null)) === NL_PART_FIELD[k]).length;
      if (part && !Array.isArray(get(NL_PART_FIELD[k], [], who))) n = 0;
      if (per_row.has(i)) split_lines.add(i);
      else if (!per_row.size && part?.length && n < part.length && filled(part[n]) && i < benefit.length && is_abroad(i)) { benefit = [...benefit]; benefit[i] = part[n]; split_lines.add(i); if (i < costs.length) { costs = [...costs]; costs[i] = 0; } }   // a Dutch payer: the whole amount counts; the form deducts no costs from the Dutch part (facts.py, LG_r22_mig2025_t_afko2)
    });
    // display only (user's decision, 2026-12-24): the form shows the buy-out of a Dutch lijfrente without loonheffing as "Negatieve uitgaven voor inkomensvoorzieningen", not as pension (not on form MIG); the amount stays in the benefits, so the tax is the same
    const lijfrente_afkoop = get('pgaangeinddat') !== null ? 0 : sum(kind.map((k, i) => (k === 'Lijfrente-uitkering of afkoopsom' && i < benefit.length && filled(benefit[i]) && !cents(at(benefit_held, i)) && yes('inkpenslijfafk', i, who) && !is_abroad(i) ? cents(benefit[i]) - cents(at(costs, i, 0)) : 0)));
    const skip = new Set(), foreign_benefits = []; let pension_lines = 0, foreign_pension = 0, zw_lines = [];
    /* treaty NL-DE 2012 art. 17 lid 2, as the form applies it (probe LG_r94_p_pens3_one_row, 2026-12-31): German pensions of at most 15,000 gross a year are taxed only here, whatever inkpenspensbelast says */
    const deu_pension = (k, i) => k === 'Pensioenuitkering of afkoopsom' && i < benefit.length && filled(benefit[i]) && strip(at(land, i, '')) === 'DEU' && !yes('inkpenspensafk', i, who);
    const deu_pensions = sum(kind.map((k, i) => ((k.startsWith('Pensioenuitkering') || k.startsWith('Lijfrente')) && i < benefit.length && filled(benefit[i]) && strip(at(land, i, '')) === 'DEU' ? cents(benefit[i]) : 0)));   /* every German pension and annuity row, lump sums too (LR_r4_b_widow) */
    const deu_small = deu_pensions > 0 && deu_pensions <= 1500000;
    kind.forEach((k, i) => {
      if (i >= benefit.length || !filled(benefit[i])) return;
      const abroad_line = is_abroad(i) && !split_lines.has(i), deu = strip(at(land, i, '')) === 'DEU';
      if ((k === 'Pensioen internationale volkenrechtelijke organisatie' && !io_pension.length) || (k === 'Uitkeringen zonder loonheffing' && yes('inkpensuitkdrvuitk', i, who) && yes('inkpensuitkdrvuitkverf', i, who))) {
        skip.add(i);
        pension_lines += k.startsWith('Pensioen');   // the DRV line leaves the filer insured
      } else if (abroad_line && ((k === 'Pensioenuitkering of afkoopsom' && !yes('inkpenspensbelast', i, who) && !(deu_small && deu_pension(k, i)) && !(yes('inkpenspensduitsoverh', i, who) && yes('inkpenspensduitsoverhnat', i, who)))
        || (k.startsWith('Lijfrente') && (deu || !yes('inkpenslijfbelast', i, who)))
        || (k === 'Andere uitkeringen' && yes('inkpensuitkcordui', i, who) && yes('inkpensuitkdrvuitk', i, who)))) {
        skip.add(i);
        const net_b = cents(benefit[i]) - cents(at(costs, i, 0));
        foreign_benefits.push({ soort: k, bedrag: net_b, ingehouden: deu ? 0 : cents(at(benefit_held, i)), onder_loonheffing: true });   // German-paid rows carry no Dutch loonheffing
        if (k === 'Pensioenuitkering of afkoopsom' && yes('inkpenspensafk', i, who)) abroad.buitenlandse_bronnen_box1.push({ inkomen: net_b, belasting: cents(or(at(pension_tax, i, 0), 0)) });   // a lump sum is taxed here and the foreign tax credited, also when none; a periodic pension is exempt
        else abroad.vrijgesteld_buitenlands_inkomen += net_b;
        abroad.loon_zonder_zvw += net_b;
        ab_lines += 1;
      } else if (abroad_line && k === 'Andere uitkeringen' && yes('inkpensuitkontslag', i, who) && !yes('inkpensuitkontslagbel', i, who) && !['', '0'].includes(strip(at(rows('inkpensuitkontslagnietbel', who), i, '')))) {
        const part = Math.min(cents(benefit[i]), cents(at(rows('inkpensuitkontslagnietbel', who), i, 0)));   // dismissal payment: the part that may not be taxed here
        abroad.vrijgesteld_buitenlands_inkomen += part;
        abroad.loon_zonder_zvw += cents(benefit[i]);
        foreign_pension += 1;
      } else if (abroad_line && (k === 'Ziektewetuitkering of WAZO' || (k === 'Andere uitkeringen' && kind.length > 1 && cents(at(costs, i, 0)))) && deu) {   // a German ZW/WAZO or other benefit row is exempt
        const net_b = cents(benefit[i]) - cents(at(costs, i, 0));
        abroad.vrijgesteld_buitenlands_inkomen += net_b;
        abroad.loon_zonder_zvw += net_b;
        foreign_pension += 1;
      } else if (abroad_line) {
        abroad.loon_zonder_zvw += cents(benefit[i]);
        foreign_pension += 1;
      } else if (io_pension.length && k.startsWith('Pensioen internationale')) abroad.loon_zonder_zvw += cents(benefit[i]);
    });
    // a benefit paid in the Netherlands keeps the filer insured
    const dutch_benefit = kind.some((k, i) => !skip.has(i) && i < benefit.length && filled(benefit[i]) && !k.startsWith('Pensioen internationale') && !is_abroad(i));
    benefit_held = benefit_held.map((h, i) => (i < kind.length && kind[i] === 'Ziektewetuitkering of WAZO' && strip(at(land, i, '')) === 'DEU' ? 0 : h));
    const leave = (out) => { [benefit_held, costs, kind, benefit, benefit_credit] = [benefit_held, costs, kind, benefit, benefit_credit].map((l) => l.filter((_, i) => !out.has(i))); };
    if (skip.size) leave(skip);
    // ZW (while employed or voluntary insurance) and WAZO benefits are wage lines (art. 8.1 lid 2 onder c en d)
    const zw_sub = rows('inkpensuitkzwofwazo', who).filter(filled);
    const zw_rows = range(kind.length).filter((i) => kind[i] === 'Ziektewetuitkering of WAZO' && i < benefit.length && filled(benefit[i]));
    const zw_idx = new Set(zw_rows.filter((i, j) => str(at(zw_sub, j, '')).startsWith('WAZO') || yes('inkpensuitkzwcontr', i, who) || yes('inkpensuitkvrijw', i, who)));
    if (zw_idx.size) {
      zw_lines = [...zw_idx].map((i) => ({ bedrag: cents(benefit[i]) - cents(at(costs, i, 0)), ingehouden: cents(at(benefit_held, i)), arbeidskorting: cents(or(at(benefit_credit, i, 0), 0)) }));
      leave(zw_idx);
    }
    if (io_exempt_total) { abroad.premieloon_internationale_organisatie += io_exempt_total; abroad.loon_io_zonder_zvw += io_exempt_total; }
    if ((pension_lines || foreign_pension) && !(wage_lines_present(wage) || em_lines || has_business || io_exempt_total) && land.every((_, i) => is_abroad(i))) abroad.premieplichtig = false;
    if ((ab_lines || io_lines || io_pension.length) && !(em_lines || abroad.premieloon_internationale_organisatie || wage.some(filled) || (benefit.length && !io_pension.length) || dutch_benefit || has_business || io_insured || picked('afwijkendpremieinkomeninvoer_aanvgegafwpraow$') === 'Ja')) abroad.premieplichtig = false;   // only foreign wages and no premium part: not insured (art. 2 Wfsv); the insured panel can say insured
    if (picked('aftrekdubbelebelastinginvoer_aanvgegbuitbox1aang$') === 'Ja') abroad.vrijgesteld_buitenlands_inkomen += gc('aftrekdubbelebelastinginvoer_aanvgegbuitaangbdrg');   // foreign income from before 2025 that still qualifies
    // business screen "Aftrek om dubbele belasting over buitenlandse winst te voorkomen": exempt foreign profit (winst x koers, whole euros down) and credited withholding tax per row
    if (yes('wbuitvrij', null, who || '')) zip(rows('wbuitvrijval', who), rows('wbuitvrijkoers', who)).forEach(([v, k]) => {
      if (filled(v)) abroad.vrijgesteld_buitenlands_inkomen += floordiv(int(cents(v) * (filled(k) ? _num(strip(k).replaceAll('.', '').replaceAll(',', '.') || 1) : 1)), 100) * 100;
    });
    if (yes('wbuitbron', null, who || '')) {
      const lines = ['wbuitverdiv', 'wbuitverint', 'wbuitverroyal', 'wbuitverovr', 'wbuitveraft', 'wbuitverboek', 'wbuitvervorige'].map((q) => rows(q, who));
      for (let i = 0; i < Math.max(...lines.map((l) => l.length)); i++) {
        const v = lines.map((l) => cents(or(at(l, i, 0), 0)));
        if (v.some((x) => x)) abroad.buitenlandse_bronnen_box1.push({ inkomen: Math.max(0, v[0] + v[1] + v[2] + v[3] - v[4]), belasting: v[5] + v[6] });
      }
    }
    abroad.vrijgesteld_inkomen_buitenlandse_periode_box1 = NOT_RESIDENT_ALL_YEAR ? 0 : cents_filled(rows('inkovwbtlper', who));   // display line only; not on form MIG as walked from 2026-12 (facts.py)
    if (NOT_RESIDENT_ALL_YEAR) abroad.vrijgesteld_inkomen_buitenlandse_periode_box1 += sum(NIET_IN_NL_BELAST.map((p) => cents_filled(every(p, who))));   // forms CA and MIG: the part the Netherlands may not tax
    // other work abroad: income the treaty leaves to the other state is exempt in box 1
    if (picked('inkovwdavi$') === 'Ja') {
      const i = 0, row = (q) => at(rows(q, who).map(amt), i, 0), net = Math.max(0, row('inkovwink') - sum(['inkovwafvast1', 'inkovwafvast2', 'inkovwafvast3', 'inkovwaf'].map(row)));
      const dab = picked('inkovwdabelast$', ''), geh = picked('inkovwdabelastgeh$', '');
      if (dab === 'Nee') abroad.vrijgesteld_buitenlands_inkomen += net;
      else if (dab === 'Ja' && geh === 'Nee') abroad.vrijgesteld_buitenlands_inkomen += cents(or(at(rows('inkovwbelastdeel', who), i, 0), 0));
      // only other work abroad, some of it exempt here: no volksverzekeringen
      if ((dab === 'Nee' || (dab === 'Ja' && geh === 'Nee')) && !['', 'Nederland'].includes(strip(at(rows('inkovwland', who), i, ''))) && !(wage.some(filled) || benefit.length || has_business || em_lines)) abroad.premieplichtig = false;
    }
    // wage paid out of the business counts as ordinary wage for Zvw and credits, yet stays inside the profit
    const wv_loon = who === '' || who === 'Blanco' ? gc('wwvopbloon', who) : 0;
    const wv_loon_line = wv_loon ? [{ bedrag: wv_loon, ingehouden: gc('wwvopbtotaang', who), arbeidskorting: 0 }] : [];
    return {
      loon_uit_omzet: wv_loon,
      fooien: sum(wage.map((b, i) => [b, i]).filter(([b]) => filled(b)).map(([b, i]) => cents(or(at(tips, i, 0), 0)))),   // tips from third parties: loon only for Wet IB (art. 3.81), outside the Zvw base and its maximum
      ...abroad,
      // art. 3.87: public transport travel, one line per employer
      reizen: km.map((k, i) => [k, i]).filter(([k]) => filled(k)).map(([k, i]) => ({ afstand: int(str(k).replaceAll('.', '') || 0), dagen_per_week: int(str(at(dpw, i, 5)) || 5), vergoeding: filled(at(comp, i, 0)) ? cents(at(comp, i, 0)) : 0 })),
      lonen: [...wage.map((b, i) => [b, i]).filter(([b]) => filled(b)).map(([b, i]) => ({ bedrag: cents(b) + cents(or(at(tips, i, 0), 0)), ingehouden: cents(at(held, i)), arbeidskorting: cents(at(credit, i)) })), ...foreign, ...zw_lines, ...wv_loon_line],
      // form CA has one pension screen without a kind per line: a pension under wage tax
      afkoop_lijfrente_getoond: lijfrente_afkoop,   // display only, see above
      uitkeringen: [...benefit.map((b, i) => ({ soort: at(kind, i, 'Pensioenuitkering of afkoopsom'), bedrag: cents(b) - cents(at(costs, i, 0)), ingehouden: cents(at(benefit_held, i)), onder_loonheffing: at(kind, i, '') !== 'Uitkeringen zonder loonheffing' })), ...foreign_benefits,
        ...(total('inkovwlh') && !(picked('inkovwdavi$') === 'Ja' && picked('inkovwdabelast$') === 'Nee') ? [{ soort: 'Andere uitkeringen', bedrag: 0, ingehouden: total('inkovwlh'), onder_loonheffing: false }] : [])] };   // loonheffing on other work counts as withheld, unless fully exempt abroad
  }

  const debt = rows('hypwrde0101'), interest = rows('hyprente');
  const start_year = rows('hypstartjaar');
  // form MIG: a loan taken out during the year (hypovk Ja) has no value on 1 January, only one on 31 December; it is still a loan of the
  // own home with its interest (probe P12, LG_r93_P12_a: forfait 1,399 less interest 90 + 600 is 709, the small-debt deduction 544 on that)
  const new_loans = get('pgaangeinddat') !== null ? rows('hypwrde3112') : [];
  const home_interest = rows('hypverdhfdrentehfdvblf');
  const residual_costs = CA_FORM && yes('hypschuldrest') && !debt.length;   // form CA: costs of a residual debt without a loan list (facts.py)
  let financing = yes('hypdoelfinkos') || residual_costs ? sum(['hypdoelfinkostax', 'hypdoelfinkosnot', 'hypdoelfinkosnhg', 'hypdoelfinkosbem', 'hypdoelfinkosand'].map((p) => cents_filled([...rows(p), ...rows(p + 'bnlper')]))) : 0;   // MIG: only the Dutch period

  const mig_home = get('pgaangeinddat') !== null;   // form MIG
  const persit = V.filter(([k]) => k.includes('onrzaakpersit')).map(([, v]) => v);
  let let_home = persit.length > 0 && persit.every((v) => str(v).includes('bewoond door een ander'));
  // financing costs asked in both periods and loan 1 for the home: the form treats the loans as home debt although the home is let
  let fin_home = false;
  const first_row_only = let_home && mig_home && yes('hypdoelfinkosbtlheel') && !yes('hypdoelfinkos');
  if (let_home && mig_home && yes('hypdoelfinkos') && yes('hypdoelfinkosbtlheel') && CS.some(([, _k, _v]) => _k.endsWith('schuldlijst1_hypwon') && str(_v).toLowerCase() === 'ja')) { let_home = false; fin_home = true; }
  if (first_row_only) let_home = false;   // the form takes only loan row 1 and splits it
  // form MIG as walked from 2026-12 (no hypdoelfinkosbtlheel asked; interest asked per period): interest and financing costs of a home loan count for
  // both periods, of a split loan the main-home part; a loan for the debt left after selling a former home (hyprest Ja on its row) stays own-home debt
  // although the home is let (art. 3.120a Wet IB 2001). Walks in facts.py.
  const mig_new = mig_home && !yes('hypdoelfinkosbtlheel'), mig_rest = mig_new && let_home;
  const both = (p, i) => sum(['bnlper', 'btlper'].filter((s) => filled(at(rows(p + s), i, ''))).map((s) => cents(at(rows(p + s), i, 0))));
  if (mig_new && yes('hypdoelfinkos')) { financing += sum(['hypdoelfinkostax', 'hypdoelfinkosnot', 'hypdoelfinkosnhg', 'hypdoelfinkosbem', 'hypdoelfinkosand'].map((p) => cents_filled(rows(p + 'btlper')))); financing -= cents_filled(rows('hypdoelfinkosbtldeelbnlper')) + cents_filled(rows('hypdoelfinkosbtldeelbtlper')); }   // the part for the home abroad comes off, as on form CA (probe tijdbel, LG_r31_mig2025_h_tijdbel: 6,000 + 1,200 - 1,200)

  // One loan. eigenwoningschuld (art. 3.119a lid 1, Besluit 10bis.1): for the home, and from 2013 on also repaid at least annuity within 30 years
  function loan(i, d) {
    let for_home = yes('hypdoel');
    for (const [_k, _v] of C) if (bare(rpartition(_k)[1]).endsWith('hypwon') && str(_v).toLowerCase() === 'nee') { const _n = _k.match(/lijst(\d+)_/); if (!_n || int(_n[1]) === i + 1) for_home = false; }   // "Is this loan for the home?" Nee: box 3 debt
    const _split = rows('hypverd0101hfdvblf');
    if (!for_home && i < _split.length && filled(_split[i]) && cents(_split[i]) > 0) for_home = true;   // an amount in the main-home column is home debt
    const old_loan = ['voor 2012', '2012'].includes(at(start_year, i, ''));
    if (for_home && let_home) for_home = false;
    if (fin_home) for_home = true;
    let qualifies = for_home && (old_loan || yes('hypaflsrt') || yes('hypaflstart') || fin_home);
    let interest_home = cents(at(interest, i));
    const own_part = for_home && i < home_interest.length && filled(home_interest[i]);
    if (own_part) interest_home = cents(home_interest[i]);
    if (first_row_only && for_home && i === 0 && rows('hypverdhfdrentebtlperhfdvblf').length) interest_home += cents(rows('hypverdhfdrentebtlperhfdvblf')[0]);   // the foreign-period home interest counts too
    const part_debt = rows('hypverd0101hfdvblf');
    if (for_home && i < part_debt.length && filled(part_debt[i])) d = part_debt[i];   // the loan is split over the main home and the rest
    const share = rows('hypdlwrde0101');   // a loan shared with an ex-partner: only the filer's share counts
    if (i < share.length && filled(share[i])) {
      d = share[i];
      const share_interest = rows('hypdlrente');
      if (i < share_interest.length && filled(share_interest[i]) && !own_part) interest_home = cents(share_interest[i]);
    }
    if (mig_rest && yes('hyprest', i)) {   // see mig_new above
      for_home = true; qualifies = true;
      const split = rows('hypverd0101hfdvblf');
      if (i < split.length && filled(split[i])) d = split[i];
    }
    if (mig_new && for_home) {
      if (i < home_interest.length && filled(home_interest[i])) interest_home = cents(home_interest[i]) + cents(or(at(rows('hypverdhfdrentebtlperhfdvblf'), i, 0), 0));
      else if (i < share.length && filled(share[i]) && both('hypdlrente', i)) interest_home = both('hypdlrente', i);
      else if (!interest.length) interest_home = both('hyprente', i);
    }
    return { schuld: cents(d), rente: interest_home, voor_eigen_woning: for_home, eigenwoningschuld: qualifies, kosten: i === 0 ? financing : 0 };
  }
  // kinds of home on the property screen (art. 3.111, 3.112)
  const HFD = 'Woning: hoofdverblijf';
  const empty = or(get('onrzaakpersit'), '').startsWith('Woning: leegstaand');
  const care_home = empty && yes('onrzaakverleeg');
  let posted_away = empty && !care_home && yes('onrzaakuitg');
  const nihil_home = empty && !care_home && !posted_away && (yes('onrzaaktoehfd') || (yes('onrzaakvroehfd') && yes('onrzaaktekoop')));
  // forms CA and MIG: a home lived in by the former partner stays an own home for two years after leaving it (art. 3.111 lid 4; facts.py)
  const _left = str(or(get('onrzaakdathfd'), ''));
  const ex_partner_home = NOT_RESIDENT_ALL_YEAR && str(or(get('onrzaakpersit'), '')).startsWith('Woning: bewoond door een ander') && yes('onrzaakoudpart') && /^\d{2}-\d{2}-\d{4}$/.test(_left) && int(_left.slice(-4)) >= 2023;
  let own_home = ex_partner_home || get('onrzaakpersit') === HFD || V.some(([k, v]) => k.includes('_onrzaakpersit') && str(v).includes('hoofdverblijf')) || care_home || posted_away || nihil_home;
  if (CA_FORM && ex_partner_home) let_home = false;   // form CA (and VA abroad): the loans of the former partner's home stay home debt (VA BTL LG_r1_2025btl_02: interest 1,200 + costs 6,000)
  const on_top = V.filter(([k]) => rpartition(k)[1] === 'onrzaakpersit$').map(([, v]) => v);
  // form CA: a former main home standing empty while its owner is posted abroad is the own home whichever row it is (facts.py ca_posted)
  let ca_posted = null, ca_posted_row = 0;
  if (CA_FORM && posted_away && picked('onrzaakpan1_onrzaakuitg$') !== 'Ja' && Object.keys(values).some((k) => k.startsWith('onrzaakpan2_'))) {   // the posted-away answer belongs to a later row (facts.py, LC_r5_h4)
    posted_away = false;
    own_home = ex_partner_home || get('onrzaakpersit') === HFD || V.some(([k, v]) => k.includes('_onrzaakpersit') && str(v).includes('hoofdverblijf')) || care_home || nihil_home;
  }
  if (CA_FORM && !own_home) for (let n = 1; n < 10; n++) {
    const sit = has(values, `onrzaakpan${n}_situatieperiodeaangeverinvoerlijst1_onrzaakpersit$`) ? values[`onrzaakpan${n}_situatieperiodeaangeverinvoerlijst1_onrzaakpersit$`] : n === 1 ? values['onrzaakpersit$'] : null;
    if (str(or(sit, '')).startsWith('Woning: leegstaand') && picked(`onrzaakpan${n}_onrzaakuitg$`) === 'Ja' && picked(`onrzaakpan${n}_onrzaakverleeg$`) !== 'Ja') {
      ca_posted = cents(or(has(values, `onrzaakpan${n}_onrzaakwoz$`) ? values[`onrzaakpan${n}_onrzaakwoz$`] : n === 1 ? or(values['onrzaakwoz$'], 0) : 0, 0));
      posted_away = own_home = true;
      ca_posted_row = n;
      break;
    }
  }
  const box3_home = !(ex_partner_home || get('onrzaakpersit') === HFD || on_top.includes(HFD) || care_home || posted_away || nihil_home);   // peildatum 1 januari (art. 5.2)
  let persit_rows = (rows('onrzaakpersit').length <= 1 ? every('onrzaakpersit') : rows('onrzaakpersit')).filter(filled).map(str);
  // several homes in one year: one list per home, each with its own situation periods
  const by_key = (l) => [...l].sort(([a], [b]) => (a < b ? -1 : 1)), home_periods = new Map();
  for (const [k, v] of by_key(V)) { const m_home = k.match(/invoerlijst(\d+)_/); if (!k.includes('::') && m_home && k.includes('_onrzaakpersit')) { const n = int(m_home[1]); if (!home_periods.has(n)) home_periods.set(n, []); home_periods.get(n).push([k, v]); } }
  if (home_periods.size > 1) persit_rows = sorted(home_periods.keys()).map((n) => str(home_periods.get(n)[0][1]));
  let top_hfd = mig_home && on_top.includes(HFD);
  if (mig_home && V.some(([k, v]) => !k.includes('::') && k.includes('invoerlijst1_') && k.endsWith('onrzaakpersit$') && v === HFD)) top_hfd = true;
  const non_dwelling = mig_home && str(has(values, 'onrzaakpersit$') ? values['onrzaakpersit$'] : 'Woning') !== '' && !on_top.some((v) => str(v).startsWith('Woning')) && on_top.length > 0;   // the letting percentage is for dwellings only
  // each property row is classified by its own situation; one value stands on every row
  function row_box3(i) {
    if (top_hfd) return false;
    if (CA_FORM && picked(`onrzaakpan${i + 1}_onrzaaksitaangstart$`, picked('onrzaaksitaangstart$')) === 'Nee') return false;   // form CA: the situation only began during the year, not there on 1 January (facts.py)
    if (persit_rows.length > 1) return persit_rows[i < persit_rows.length ? i : persit_rows.length - 1] !== HFD;
    return box3_home;
  }
  // number of rows of a list on the form: the rows given, or how often the case says "add another"
  function listed(pattern, repeat_key, cap = null) { const n = get(pattern) !== null ? Math.max(rows(pattern).length, int(or(case_.repeat?.[repeat_key], 0))) : 0; return cap ? Math.min(n, cap) : n; }
  // row i of a list field; one value stands on every row
  function per_row(pattern, i, dflt = null) { const l = rows(pattern); return !l.length ? dflt : l.length > 1 ? index(l, i) : l[0]; }
  const businesses = listed('wondnaam', 'wondpantoev$', 3);   // the business list stops at 3 firms
  const has_business = businesses > 0;

  // each business belongs to the filer ("1") or the partner ("2"); each reports only the own businesses (art. 3.2)
  const owner_of = couple && has_business ? rows('wondvan').map(str) : [];
  const split_firms = couple && has_business && owner_of.includes('2') && get('wsamenwinverdrestwinpart') === null;
  const mine = (j, who) => (split_firms ? (j < owner_of.length ? owner_of[j] : owner_of.at(-1)) === who : who === '1');
  const filer_n = range(businesses).filter((j) => mine(j, '1')).length;
  // one amount given for several businesses stands on the screen of each of them
  function equity(field, who = '1') {
    const value = get(field, []), of_firm = (j) => get(field, null, 'Bedrijf ' + 'ABC'[j]); let total = 0;
    if (split_firms) {
      for (let j = 0; j < businesses; j++) {
        if (!mine(j, who)) continue;
        let own = of_firm(j);
        if (own === null && who === '2') own = get(field, null, 'Partner');
        if (own === null) own = value;
        total += Array.isArray(own) ? cents_of(own) : !blank(own) ? cents(own) : 0;
      }
      return total;
    }
    if (Array.isArray(value)) return cents_of(value);
    for (let j = 0; j < Math.max(1, businesses); j++) {   // a key "Bedrijf B::field" gives business B its own value
      let own = businesses > 1 ? of_firm(j) : null;
      if (own === null) own = value;
      total += !blank(own) && !(Array.isArray(own) && !own.length) ? cents(own) : 0;
    }
    return total;
  }

  // art. 3.41: an item not invested in this year has no investment amount; the carried-over remainder is the deduction
  const kia_earlier = get('wkiaboekj$') === 'Nee' || picked('wkiaboekj$') === 'Nee';
  const kia_items = Math.max(rows('wkiainvbedr').length, 1);
  const kia_rest_rows = rows('wkiarestvorigaang');
  let kia_restant = 0;
  if (kia_earlier && kia_rest_rows.length) kia_restant = kia_rest_rows.length > 1 ? cents_or0(kia_rest_rows) : cents(or(kia_rest_rows[0], 0)) * kia_items;
  let eia_kind = rows('wmiaeiakeuze'), eia_amount = rows('wmiaeiainvbedr'), eia_letter = rows('wmiaeiaelbmc');
  // the form repeats the KIA and EIA/MIA questions per panel (wkiapanN_, wmiaeiapanN_)
  function panel_items(prefix) {
    const nums = sorted(new Set([...V, ...C].map(([k]) => k.match(new RegExp(prefix + 'pan(\\d+)_'))).filter(Boolean).map((m) => int(m[1]))));
    const pick = (src, field) => { const out = new Map(), re = new RegExp(`^${prefix}pan(\\d+)_${field}\\$?$`); for (const [k, v] of src) { const [owner, rest] = rpartition(k), m = rest.match(re); if (m && owners.includes(owner)) out.set(int(m[1]), v); } return out; };
    return [nums, pick(V, prefix + 'invbedr'), pick(V, prefix + 'restvorigaang'), pick(C, prefix + 'boekj')];
  }
  const [kia_nums, kia_inv_p, kia_rest_p, kia_book_p] = panel_items('wkia');
  const [eia_nums, eia_inv_p, eia_rest_p, eia_book_p] = panel_items('wmiaeia');
  let panel_restant = 0, kia_panel_amounts = null, kia_inv = [];
  if (kia_nums.length) {
    kia_panel_amounts = kia_nums.filter((n) => kia_book_p.get(n) !== 'Nee' && !blank(kia_inv_p.get(n))).map((n) => cents(kia_inv_p.get(n)));
    panel_restant += cents_or0(kia_nums.filter((n) => kia_book_p.get(n) === 'Nee').map((n) => or(kia_rest_p.get(n), or(rows('wkiarestvorigaang'), [0])[0])));   // the remainder may be typed without the panel prefix
    kia_restant = 0;
  }
  if (eia_nums.length) {
    const eia_kind_all = eia_kind, eia_letter_all = eia_letter, sel = eia_nums.filter((n) => eia_book_p.get(n) !== 'Nee' && !blank(eia_inv_p.get(n)));
    eia_amount = sel.map((n) => eia_inv_p.get(n));
    eia_kind = sel.map((n) => at(eia_kind_all, n - 1, ''));
    eia_letter = sel.map((n) => at(eia_letter_all, n - 1, ''));
    panel_restant += cents_or0(eia_nums.filter((n) => eia_book_p.get(n) === 'Nee').map((n) => or(eia_rest_p.get(n), or(rows('wmiaeiarestvorigaang'), [0])[0])));
  }
  const helped = (k) => { if (k !== null && typeof k === 'object') throw new TypeError('not a key'); return new Map([['525 tot 875', 525], ['875 tot 1225', 875], ['1225 tot 1750', 1225], ['1750 of meer', 1750]]).get(k) ?? 0; };
  // two partners in one firm: each reports the own share and answers the entrepreneur's questions on the own screen
  const firm_two = has_business && get('wsamenwinverdrestwinpart') !== null;
  const share = (tag) => gcs(['aandvergarb', 'aandovverg', 'verdrestwin'].map((k) => `wsamenwin${k}${tag}`));
  const who_a = firm_two ? 'Blanco' : '';
  const law_rule = false;   // FORM rule: profit is the change of the own capital share plus the own withdrawals. The LAW rule (OLA_FIRM_RULE=law in Python) is off
  const firm_loss = firm_two && law_rule && share('aang') + share('part') < 0;
  const cap = (field) => cents_of(rows(field));
  // art. 3.19 lid 2: private use of a home that belongs to the business
  function woning_prive(who, solo = false) {
    const wwd = gc('wpontwonwwd');
    const pct = solo && wwd ? 100 : get('wpontwonspger' + who, null);
    if (!wwd || blank(pct)) return 0;
    const band = [[1250000, 65], [2500000, 85], [5000000, 95], [7500000, 105], [133000000, 120]].find(([top]) => wwd <= top);
    const tax = band ? floordiv(wwd * band[1], 10000) : 1596000 + floordiv((wwd - 133000000) * 235, 10000);
    const m = ['b', 'e'].map((k) => ascii(str(or(get('wpontwonper_' + k, ''), ''))).match(/^(\d+)-(\d+)-(\d+)/)), day = (x) => date(int(x[3]), int(x[2]), int(x[1]));
    const days = m.every(Boolean) ? day(m[1]) - day(m[0]) + 1 : 365;
    return int(tax * Math.min(days, 365) / 365 * toFloat(pct) / 100 / 100 + 1e-9) * 100;   // whole euros, rounded down
  }
  // a property withdrawn from a firm of both: the value by the percentage asked (wontonrperc<person>; CA LG_r25_ca2025_h_onr5: 750 each)
  function onr_drawn(who) {
    const whole = gc('_wontonrwrd') * Math.max(1, listed('_wontonrwrd', 'wontonrpantoev$')), pct = firm_two ? get('wontonrperc' + who) : null;
    if (blank(pct)) return who === 'aang' ? whole : 0;
    return int(whole * toFloat(str(pct).replace(',', '.')) / 100);
  }
  const old_car = strip(get('wpontautbouw', '')).toLowerCase().startsWith('voor');
  const admitted = ascii(str(get('wpontauttoegel', ''))).match(/\d{4}/);
  const car_on = yes('wpontaut500meer') && T(get('wpontautstandcata')) && !old_car;
  const car_25 = +(strip(get('wpontautbouw', '')) === '2010' && !admitted);
  // the actual-cost cap only with the asked cost field (wpontautkost), never from the P&L car costs (facts.py)
  let car_kosten = cents(get('wpontautkost', 0));
  if (get('wpontautkost') === null) car_kosten = gc('wpontautstandcata');
  const _va = get('wpontautvanaang'), _vp = get('wpontautvanpart');
  let car_share = 100;
  try { if (firm_two && _va !== null && _vp !== null && Math.abs(toFloat(_va) + toFloat(_vp) - 100) < 1e-9) car_share = int(toFloat(_va)); } catch { car_share = 100; }
  const car_sh_a = car_share;
  const energy = (...l) => l.some((w) => str(get('wpontautenergie', '')).toLowerCase().includes(w));
  // one owner's share of the same calculation (cars with emission only)
  function car_part(sh) {
    if (!(car_on && firm_two) || energy('elektriciteit', 'waterstof')) return 0;
    const cat = floordiv(cents(get('wpontautstandcata')) * sh, 100);
    return Math.max(0, Math.min(floordiv(cat * (car_25 ? 25 : 22), 100), floordiv(car_kosten * sh, 100)) - floordiv(cents(get('wpontautafeigrek', 0)) * sh, 100));
  }
  const equities = (l, who = '1') => sum(l.map((f) => equity(f, who)));
  const drawn = (w) => equities(['wpontcontbdrg' + w, 'wpontoverig' + w, 'wpontnatgoedovp' + w]) + woning_prive(w);
  const business = {
    heeft_winstaandeel: firm_loss, winstaandeel_samenwerking: firm_loss ? share('aang') : 0,
    is_ondernemer: has_business && filer_n > 0, aantal_ondernemingen: filer_n,
    // equity plus the fiscal reserves
    ondernemingsvermogen_begin: equities(['wpasvermboekbeig', 'wpasvermboekbegal', 'wpasvermboekbher', 'wpasvermboekboud']),
    ondernemingsvermogen_einde: equities(['wpasvermboekeig', 'wpasvermboekegal', 'wpasvermboekher', 'wpasvermboekoud']),
    firm_kapitaal_getoond: str(get('wondsamwijze', '')) === 'Samenwerkingsverband' ? cap('wsamenkapsamovaang') + cap('wsamenovkapaandaang') : 0,   // display only
    firm_twee: firm_two ? 1 : 0,
    firm_vorm: firm_two && !law_rule ? 1 : 0,
    'firm_filer_privé': firm_two ? (car_share < 100 ? drawn('aang') + (old_car ? 0 : gc('wpontautbijzaang')) + car_part(car_share) : drawn('aang')) : 0,
    firm_filer_begin: firm_two ? cap('wsamenkapboekbaang') : 0,
    firm_filer_einde: firm_two ? cap('wsamenkapsamovaang') + cap('wsamenovkapaandaang') : 0,
    'firm_partner_privé': firm_two ? (car_share < 100 ? drawn('part') + gc('wpontautbijzpart') + car_part(100 - car_share) : drawn('part')) : 0,
    firm_kapitaal_partner_einde: firm_two ? cap('wsamenkapsamovpart') + cap('wsamenovkapaandpart') : 0,
    firm_kapitaal_partner_begin: firm_two ? cap('wsamenkapboekbpart') : 0,
    afname_fiscale_reserves: equities(['wtoeresafegaang', 'wtoeresafegalaang', 'wtoeresafheraang', 'wtoeresafoudaang']),
    toevoeging_fiscale_reserves: equities(['wtoerestoevegaang', 'wtoerestoevegalaang', 'wtoerestoevheraang', 'wtoerestoevoudaang']),
    prive_stortingen: equity('wpstortbdrgaang'), is_mig_form: mig_home && picked('fipsain$') !== 'Ja' ? 1 : 0, sanctie_veld: get('aanvgegafksancink') !== null ? 1 : 0, sanctiewaarde: gc('aanvgegafksancink'),
    firm_filer_nak: firm_two ? gcs(['wnafkostboeaang', 'wnafkostovraang', 'wnafkostovrgedaang']) : 0, firm_partner_nak: firm_two ? gcs(['wnafkostboepart', 'wnafkostovrpart', 'wnafkostovrgedpart']) : 0,
    firm_filer_vrij: firm_two ? gcs(['wvrijwbbosaang', 'wvrijwbkwaang', 'wvrijwbovaang']) : 0, firm_partner_vrij: firm_two ? gcs(['wvrijwbbospart', 'wvrijwbkwpart', 'wvrijwbovpart']) : 0,
    firm_filer_stort: firm_two ? equity('wpstortbdrgaang') : 0, firm_partner_stort: firm_two ? equity('wpstortbdrgpart') : 0,
    priveonttrekkingen: equities(['wpontcontbdrgaang', 'wpontoverigaang', 'wpontnatgoedovpaang']) - equity('wpstortbdrgaang') + (old_car ? 0 : gc('wpontautbijzaang')) + woning_prive('aang', !firm_two) + onr_drawn('aang'),
    ...(firm_two && !law_rule ? { ondernemingsvermogen_begin: cap('wsamenkapboekbaang'), ondernemingsvermogen_einde: cap('wsamenkapsamovaang') + cap('wsamenovkapaandaang') } : {}),
    investeringen: (kia_inv = kia_panel_amounts !== null ? (firm_two && kia_panel_amounts.length && !blank(get('wkiainvaandaang')) ? [{ bedrag: gc('wkiainvaandaang') }] : kia_panel_amounts.map((b) => ({ bedrag: b }))) : kia_earlier ? [] : rows('wkiainvbedr').map((b) => ({ bedrag: cents(b) }))),
    restant_investeringsaftrek: kia_restant + panel_restant + kia_limit_extra(kia_inv),
    // art. 3.41 lid 3: the KIA band is read on the firm total, each partner gets the share
    investeringsbedrag_samenwerkingsverband: firm_two && kia_panel_amounts?.length && !blank(get('wkiainvaandaang')) && !blank(get('wkiainvaandpart')) ? gc('wkiainvaandaang') + gc('wkiainvaandpart') : 0,
    energie_investeringen: eia_amount.filter((_, i) => at(eia_kind, i, '') === 'Energie-investering').map((b) => ({ bedrag: cents(b) })),
    milieu_investeringen: eia_amount.map((b, i) => [b, i]).filter(([, i]) => at(eia_kind, i, '') === 'Milieu-investering').map(([b, i]) => ({ bedrag: cents(b), letter: str(at(eia_letter, i, '')) })),
    meewerkuren_partner: yes('wondgegmee') && yes('wondaftmee525') ? helped(get('wondaftmeeuur')) : 0,
    meewerken_betaald: yes('wondaftmeeverg'),
    meewerkaftrek_opgegeven: 0,   // the VA request asks it as an amount (va_rows)
    ondernemersaftrek_gegeven: false, ondernemersaftrek_opgegeven: 0, ondernemersaftrek_volledig: 0,   // VA BTL: the Dutch share of the deduction (va_rows)
    kiest_voor_kleinschaligheidsinvesteringsaftrek: kia_panel_amounts !== null ? kia_panel_amounts.length > 0 : rows('wkiainvbedr').length > 0,
    ten_minste_1225_uren: has_business && filer_n > 0 && yes('wondaftuur', null, who_a) && !(yes('wondgegzee') && !rows('wzeedag').some((d) => _num(d) > 366)),
    grotendeels_onderneming: has_business && yes('wondaftmeer', null, who_a),
    eerder_geen_ondernemer: has_business && !yes('wondaftpergeen', null, who_a),
    hoogstens_tweemaal_zelfstandigenaftrek: has_business && !yes('wondaftzelfmeer', null, who_a) };
  const lease = yes('onrzaakpachtbegin');   // art. 5.20 lid 3
  const lease_ok = lease && yes('onrzaakpachtduurbegin') && yes('onrzaakpachtzakbegin');   // at least 12 years, at arm's length
  // form CA, several property rows: each row in box 3 by its own answers (facts.py ca_property_rows, LC_r5_h4)
  const ca_pan = CA_FORM && [...Object.keys(values), ...Object.keys(choices)].some((k) => k.startsWith('onrzaakpan2_'));
  const pan = (n, field, dflt = null) => {
    for (const src of [values, choices]) for (const [k, v] of Object.entries(src)) { if (k.includes('::')) continue; if (k === `onrzaakpan${n}_${field}$` || (k.startsWith(`onrzaakpan${n}_`) && k.endsWith(`_${field}$`))) return v; }
    if (n === 1) for (const src of [values, choices]) if (has(src, `${field}$`)) return src[`${field}$`];
    return dflt; };
  // row n is a home the former partner lives in, left in 2023 or later (facts.py ca_ex_partner_row)
  const ca_ex_partner_row = (n) => { const part = pan(n, 'onrzaakpersit') !== null ? '' : 'part', left = str(or(pan(n, 'onrzaakdathfd' + part), ''));
    return str(or(pan(n, 'onrzaakpersit' + part), '')).startsWith('Woning: bewoond door een ander') && str(or(pan(n, 'onrzaakoudpart' + part), '')) === 'Ja' && /^\d{2}-\d{2}-\d{4}$/.test(left) && int(left.slice(-4)) >= 2023; };
  // with a posted-away home: the WOZ value of another row that is an own home too (facts.py ca_second_home, LG_r2_ca2025_22)
  const ca_second_home = () => {
    for (let n = 1; n < 10; n++) {
      if (n > 1 && ![...Object.keys(values), ...Object.keys(choices)].some((k) => k.startsWith(`onrzaakpan${n}_`))) break;
      if (n === ca_posted_row) continue;
      const part = pan(n, 'onrzaakpersit') !== null ? '' : 'part', sit = str(or(pan(n, 'onrzaakpersit' + part), ''));
      const care = sit.startsWith('Woning: leegstaand') && str(or(pan(n, 'onrzaakverleeg' + part), '')) === 'Ja';
      if (sit.includes('hoofdverblijf') || care || ca_ex_partner_row(n)) return cents(or(pan(n, 'onrzaakwoz', 0), 0)); }
    return 0; };
  const ca_property_rows = () => { const out = [];
    for (let n = 1; n < 10; n++) {
      if (n > 1 && ![...Object.keys(values), ...Object.keys(choices)].some((k) => k.startsWith(`onrzaakpan${n}_`))) break;
      const part = pan(n, 'onrzaakpersit') !== null ? '' : 'part', sit = str(or(pan(n, 'onrzaakpersit' + part), '')), ja = (f) => str(or(pan(n, f + part), '')) === 'Ja', is = (f) => str(or(pan(n, f), '')) === 'Ja';
      if (str(or(pan(n, 'onrzaaksitaangstart'), '')) === 'Nee' || sit.includes('hoofdverblijf') || ja('onrzaaktoehfd2')) continue;
      if (sit.startsWith('Woning: leegstaand') && (ja('onrzaakverleeg') || ja('onrzaakuitg') || ja('onrzaaktoehfd') || (ja('onrzaakvroehfd') && ja('onrzaaktekoop')))) continue;
      if (ca_ex_partner_row(n)) continue;   // the former partner lives there: an own home, not box 3 (LG_r3_ca2025_28)
      const abroad = str(or(pan(n, 'onrzaakland'), 'NLD')) !== 'NLD';
      if (abroad) continue;   // no box 3 on property abroad for a non-resident (facts.py, LG_r6_ca2025_12)
      const worth = (abroad || sit.startsWith('Ander gebouw')) && strip(str(or(pan(n, 'onrzaakwev'), ''))) ? pan(n, 'onrzaakwev') : pan(n, 'onrzaakwoz', 0);
      const share = is('onrzaakpereig') ? toFloat(pan(n, 'onrzaakpereigdeel', 100)) / 100 : 1;
      const leased = is('onrzaakpachtbegin'), let_ = (leased && is('onrzaakpachtduurbegin') && is('onrzaakpachtzakbegin')) || (is('onrzaakverhuurbegin') && is('onrzaakhuurbesbegin'));
      const part_of_building = let_ && is(leased ? 'onrzaakerfsplitsbegin' : 'onrzaakhuurbeszelfbegin');
      const ground = is('onrzaakerfvrg') ? 17 * cents(or(pan(n, 'onrzaakerfbegin', 0), 0)) : 0;
      out.push({ woz: round((cents(or(worth, 0)) - (part_of_building ? 2000000 : 0) - ground) * share),
        jaarhuur: cents(or(pan(n, leased ? 'onrzaakpachtontvbegin' : 'onrzaakjrhuurbegin', 0), 0)),
        verhuurd: let_,
        onzakelijke_huur_gelieerd: (is('onrzaakhuurbesbegin') || is('onrzaakhuurbeslinbegin')) && str(or(pan(n, 'onrzaakhuurbeszakbegin'), '')) !== 'Ja',   // form CA: a rent not at market level, related or not (LG_r5_ca2025_27)
        buitenlands: abroad,
        schuld: abroad ? round(cents(or(pan(n, 'onrzaakbtlschuld', 0), 0)) * share) : 0 }); }
    return out; };
  // a capital-insurance value per policy: bnblkapvpan<n>_name, else the plain name (the first policy, or a case file)
  const kv_text = (name, i) => (has(values, `bnblkapvpan${i + 1}_${name}$`) ? values[`bnblkapvpan${i + 1}_${name}$`] : has(values, `${name}$`) ? values[`${name}$`] : null);
  // a capital-insurance answer, or null when not asked: per policy from the page answers, else the single answer of a case file (keys may be patterns)
  function kv_choice(name, i = null) {
    if (i !== null && Object.keys(choices).some((k) => k.startsWith('bnblkapvpan'))) return has(choices, `bnblkapvpan${i + 1}_${name}$`) ? choices[`bnblkapvpan${i + 1}_${name}$`] : null;
    for (const [k, v] of C) {
      const key = rpartition(k)[1].replace(/\$+$/, '').split('_').pop();   // the field name after the screen and panel prefixes
      if (key === name || (key.includes('\\') && new RegExp('^(?:' + key + ')$').test(name))) return v;
    }
    return null;
  }
  // payouts in 2025 per person [filer, partner] (art. 10bis.4; Invoeringswet Wet IB 2001 art. I onderdelen AL, AM, AP, APa)
  function kapitaalverzekering_uitkeringen() {
    const out = [0, 1].map(() => ({ uitkering_kapitaalverzekering: 0, premies_kapitaalverzekering: 0, premievoorwaarde_niet_voldaan: false, waarde_kapitaalverzekering_2001: 0, premies_kapitaalverzekering_2001: 0, uitkering_kapitaalverzekering_ongelijke_premies: 0, premies_kapitaalverzekering_ongelijke_premies: 0 }));
    const used = yes('bnblkapveerder') ? [cents(or(get('bnblkapvvrijstlalleaang', 0), 0)), cents(or(get('bnblkapvvrijstlallepart', 0), 0))] : [0, 0];   // onderdeel AP lid 1: exemption used before, per partner
    for (const who of [0, 1]) out[who].vrijstelling_kapitaalverzekering_2001 = Math.max(0, 12342800 - used[who]);
    const extra = or(kv_choice('bnblkapvwrd2001extra1'), kv_choice('bnblkapvwrd2001extra2'));
    let paid = 0, prem = 0, failed = false;
    if (yes('bnblvarkap')) for (let i = 0; i < Math.max(rows('bnblkapvwaarde').length, rows('bnblkapvbedruitk').length); i++) {
      if (!yes('bnblkapvuitk', i)) continue;
      if (yes('bnblkapvew', i)) {   // own-home policy: no benefit when the payout repaid the home debt in full or there is no own home any more
        if (yes('bnblkapvewver', i)) continue;
        if (yes('bnblkapvjaarl', i) && !yes('bnblkapvbandb1', i) && !yes('bnblkapvews', i) && (yes('bnblkapv2001', i) || yes('bnblkapv2001'))) continue;
        failed = true;
        if (yes('bnblkapvews', i) && yes('bnblkapvaflews', i) && yes('bnblkapvjaarl', i)) {   // the interest is exempt for the part that was repaid, at most EUR 204,000, with yearly premiums only (art. 10bis.2 lid 1 b; MIG LG_r30_mig2025_h_kapvews)
          const pay = cents(at(rows('bnblkapvbedruitk'), i)), pr = cents(at(rows('bnblkapvprem'), i)), exempt = Math.min(pay, cents(at(rows('bnblkapvdeelews'), i)), 20400000);
          if (pay > 0) { const gain = Math.max(0, pay - pr); paid += pay; prem += pay - floordiv(muldiv(gain, pay - exempt, pay), 100) * 100; }   // whole euros, rounded down
          continue;
        }
      }
      const pay = cents(at(rows('bnblkapvbedruitk'), i)), pr = cents(at(rows('bnblkapvprem'), i));
      if (!yes('bnblkapvew', i) && (kv_choice('bnblkapv2001', i) === 'Ja' || kv_choice('bnblkapv1999', i) === 'Ja')) {   // a policy of 31 December 2000, not for the own home
        // onderdeel APa: with a full-year partner half each when both received it or when they ask for it; each half has its own exemption
        const received = str(or(kv_text('bnblkapvwie', i), ''));
        const halves = !couple ? [2, 0] : received.endsWith('samen') || received === '2' || kv_choice('bnblkapvdubvrijst', i) === 'Ja' ? [1, 1] : received === 'Partner' || received === '1' ? [0, 2] : [2, 0];
        const even = kv_choice('bnblkapvjaarl', i) === 'Ja' && (kv_choice('bnblkapvbandb1', i) !== 'Ja' || (kv_choice('bnblkapvbandb5', i) === 'Ja' && kv_choice('bnblkapvbandb2', i) === 'Ja'));
        if (even) {   // AL lid 1 a, so AM: the interest built up until 2001, from the value of 1 January 2001; nothing on a payout on death
          if (kv_choice('bnblkapvoverl', i) === 'Ja') continue;
          const radio = kv_choice('bnblkapvwrd2001radio', i);
          let value;
          if (radio === 'Ja' || (radio === null && extra === 'Ja')) value = cents(at(rows('bnblkapvwrd2001'), i));
          else if (radio === null && extra === 'Nee' && KV_EXTRA_NEE_PAYOUT_AS_VALUE) value = pay;
          else continue;   // value not above the exemption: nothing in box 1
          for (const who of [0, 1]) { out[who].waarde_kapitaalverzekering_2001 += floordiv(value * halves[who], 2); out[who].premies_kapitaalverzekering_2001 += floordiv(pr * halves[who], 2); }
          continue;
        }
        // premiums not yearly or uneven: the payout counts at most 123,428 per policy or half policy (AM lid 3 b), less the premiums
        for (const who of [0, 1]) {
          out[who].uitkering_kapitaalverzekering_ongelijke_premies += Math.min(floordiv(pay * halves[who], 2), 12342800);
          out[who].premies_kapitaalverzekering_ongelijke_premies += floordiv(pr * halves[who], 2);
        }
        continue;
      }
      paid += pay;
      prem += pr;
      failed = failed || !yes('bnblkapvjaarl', i) || yes('bnblkapvbandb1', i);
    }
    out[0].uitkering_kapitaalverzekering += paid;
    out[0].premies_kapitaalverzekering += prem;
    out[0].premievoorwaarde_niet_voldaan = out[0].premievoorwaarde_niet_voldaan || failed;
    return out;
  }
  const kv_paid = kapitaalverzekering_uitkeringen();

  // capital insurances as other assets (art. 5.3 lid 2, 5.10, 5.19)
  function kapitaalverzekeringen() {
    const out = [];
    if (!yes('bnblvarkap')) return out;
    let an_room = couple ? 24685600 : 12342800;   // Invoeringswet Wet IB 2001, art. I onderdeel AN
    for (let i = 0; i < Math.max(rows('bnblkapvwaarde').length, rows('bnblkapvuitvbedr').length); i++) {
      if (yes('bnblkapvaov', i)) continue;
      if (yes('bnblkapv2001', i) && !yes('bnblkapvjaarl', i) && !yes('bnblkapv1999', i)) continue;   // onderdeel AL: stays in box 1
      if (yes('bnblkapvuitk', i) && yes('bnblkapvew', i) && !yes('bnblkapvjaarl', i) && yes('bnblkapv1999verh', i) && yes('bnblkapv1999verl', i)) continue;   // taxed in box 1
      let value;
      if (yes('bnblkapvuitv', i)) {
        if (!(yes('bnblkapvuitvverzbedr', i) && yes('bnblkapvuitvvrij', i))) continue;
        value = at(rows('bnblkapvuitvbedr'), i);
      } else {
        value = at(rows('bnblkapvwaarde'), i);
        if (yes('bnblkapv1999', i) && !yes('bnblkapv1999verh', i) && !yes('bnblkapv1999verl', i)) { const spare = Math.min(an_room, cents(value)); an_room -= spare; value = (cents(value) - spare) / 100; }
      }
      out.push({ soort: 'kapitaalverzekering', waarde: cents(value), groen: false });
    }
    return out;
  }

  // Actual return (art. 5.26 to 5.28) of the other kinds of assets: change in value, plus taken out, minus put in, plus regular benefits
  const other_assets = { begin: 0, einde: 0, aankopen: 0, verkopen: 0, rente: 0, per_soort: {} };
  for (const [kind, [begin_f, end_f, put_in, take_out, benefits]] of Object.entries({
    crypto: ['bnblcryptowrde0101', 'bnblcryptowrde3112', ['bnblcryptoaankoop'], ['bnblcryptoverkoop'], ['bnblcryptoopbr']],
    uitgeleend: ['bnbluitgeldwrd0101', 'bnbluitgeldwrd3112', ['bnbluitgeldverlen'], ['bnbluitgeldaflos'], ['bnbluitgeldrente']],
    rechten: ['bnblpuwrd0101', 'bnblpuwrd3112', ['bnblpuwrdbetpr'], ['bnblpuwrduitk'], []],
    depot: ['bnblprdepotwrd0101', 'bnblprdepotwrd3112', [], [], ['bnblprdepotrente']],
    overig: ['bnblovbovbe', 'bnblovbwrd3112', ['bnblovbaank'], ['bnblovbverk'], ['bnblovbopbr']] })) {
    const begin = cents_filled(rows(begin_f)), end_rows = rows(end_f).filter(filled), o = other_assets;
    o.begin += begin;
    o.einde += end_rows.length ? cents_of(end_rows) : begin;   // no 31 December value: no change in value
    for (const f of put_in) o.aankopen += cents_filled(rows(f));
    for (const f of take_out) o.verkopen += cents_filled(rows(f));
    for (const f of benefits) o.rente += cents_filled(rows(f));
    o.per_soort[kind] = o.einde + o.verkopen - o.begin - o.aankopen + o.rente - sum(Object.values(o.per_soort));
  }

  const pad = (l, x) => [...l, ...Array(99).fill(x)], home_land = (l) => ['', 'NLD'].includes(strip(l)), inner = (e) => (isDict(e) ? items(e).map(([, v]) => v) : [e]);
  const royalty = picked('bnblovbroybron$') === 'Ja';
  // foreign source tax on bank interest: credited up to 10% of that account's interest, rounded up to whole euros (facts.py)
  const bank_source_tax = sum(zip(rows('bnblbankrktbron'), rows('bnblbankrktrente')).filter(([b, r]) => filled(b) && filled(r)).map(([b, r]) => Math.min(cents(b), -floordiv(-cents(r), 1000) * 100)));
  // a single filer whose answers carry the filer's name (the answers named a partner whom the facts leave out, form CA) keeps them
  // for the joint items too: the care costs on the filer's own screen (facts.py, LC_r2_k11: Zorg 22,467)
  const blanco_single = !couple && V.some(([k]) => k.startsWith('Blanco::')); if (blanco_single) owners = ['', 'Blanco'];
  const joint = {
    rekeningen: [...rows('bnblbankrktwrde').map((b) => ({ saldo: cents(b), groen: false })),   // a building depot taxed in box 3 counts as a bank balance
      ...rows('bouwdepotbeg').filter((b, i) => filled(b) && !yes('bouwdepotbox1of3', i) && !(filled(at(rows('bouwdepoteind'), i, '')) && cents(rows('bouwdepoteind')[i]) === 0)).map((b) => ({ saldo: cents(b), groen: false })),
      ...V.filter(([k]) => k === 'bankrktwrde$').flatMap(([, v]) => [...v]).map((b) => ({ saldo: cents(b), groen: true }))],
    bezittingen: [...Object.entries(ASSETS).flatMap(([kind, field]) => rows(field).map((b, i) => ({ soort: kind, waarde: cents(b), groen: kind === 'belegging' && yes('bnblbelgrktgroen', i) }))), ...kapitaalverzekeringen(),
      ...zip(rows('bnblovbsoort'), rows('bnblovb1jan')).filter(([k, v]) => has(MIG_OVB_KIND, strip(k)) && MIG_OVB_KIND[strip(k)] !== 'contant' && filled(v)).map(([k, v]) => ({ soort: MIG_OVB_KIND[strip(k)], waarde: cents(v), groen: false })),
      ...(T(get('aanvgegafksancink')) ? [{ soort: 'overig', waarde: cents(get('aanvgegafksancink')), groen: false }] : []),   // sanction value of a net annuity (art. 5.16c lid 3)
      ...['bnblovbwinstrecht0101', 'bnblovbrechtonr0101'].filter((f) => filled(get(f, '')) && picked(f.slice(0, -4) + 'vervrvrg$') !== 'Ja').map((f) => ({ soort: 'overig', waarde: cents(get(f)), groen: false }))],   // form CA: profit rights in Dutch businesses and rights on Dutch property (art. 7.7 lid 2 b, c; LC_r1_a3); one that ended in the year the form leaves out (LC_r2_v3)
    // form CA: the debts on Dutch box 3 items count in full, without the threshold (laws: art. 5.3, schulden_zonder_drempel; LC_r1_a3)
    schulden_zonder_drempel: CA_FORM ? cents(or(get('bnblovbschuld0101', 0), 0)) + (box3_home || persit_rows.length > 1 ? sum(range(listed('onrzaakwoz', 'onrzaakpantoev$')).filter((i) => row_box3(i) && per_row('onrzaakland', i) === null).map((i) => cents(or(per_row('onrzaakbtlschuld', i, 0), 0)))) : 0) : 0,
    contant_geld: cents_of(rows('bnblcontantbdrg')) + cents_of(zip(rows('bnblovbsoort'), rows('bnblovb1jan')).filter(([k, v]) => strip(k) === 'contant geld' && filled(v)).map(([, v]) => v)),
    onroerende_zaken: ca_pan ? ca_property_rows() : !(box3_home || persit_rows.length > 1) ? [] : [
      ...range(listed('onrzaakwoz', 'onrzaakpantoev$')).filter(row_box3).map((i) => {
        const worth = str(per_row('onrzaakpersit', i, '')).startsWith('Ander gebouw') && filled(per_row('onrzaakwev', i, '')) && per_row('onrzaakland', i, 'NLD') === 'NLD' ? per_row('onrzaakwev', i) : per_row('onrzaakwoz', i);
        const ground = yes('onrzaakerfvrg') ? 17 * ((mig_home ? 2 : 1) * cents(per_row('onrzaakerfbegin', i, 0)) + (mig_home ? cents(per_row('onrzaakerfcanbeginbnlper', i, 0)) + cents(per_row('onrzaakerfcanbeginbtlper', i, 0)) : 0)) : 0;
        return { woz: round((cents(worth) - ground) * (yes('onrzaakpereig') ? toFloat(per_row('onrzaakpereigdeel', i, 100)) / 100 : 1)),
          jaarhuur: lease ? cents(per_row('onrzaakpachtontvbegin', i, 0)) : cents(per_row('onrzaakjrhuurbegin', i, 0)),
          verhuurd: lease_ok || (yes('onrzaakverhuurbegin', i) && yes('onrzaakhuurbesbegin', i) && !non_dwelling),
          onzakelijke_huur_gelieerd: (yes('onrzaakhuurbeslinbegin', i) || (CA_FORM && yes('onrzaakhuurbesbegin', i))) && !yes('onrzaakhuurbeszakbegin', i),   // form CA: related or not (facts.py)
          buitenlands: per_row('onrzaakland', i, 'NLD') !== 'NLD',
          schuld: per_row('onrzaakland', i, 'NLD') !== 'NLD' ? round(cents(per_row('onrzaakbtlschuld', i, 0) || 0) * (yes('onrzaakpereig') ? toFloat(per_row('onrzaakpereigdeel', i, 100)) / 100 : 1)) : 0 }; }),   // debt on a property abroad (Bvdb 2001 art. 24 lid 5 a)
      ...range(listed('onrzaakwev', 'onrzaakpantoev$')).filter((i) => per_row('onrzaakland', i, 'NLD') !== 'NLD' && get('onrzaakwoz') === null).map((i) => ({ woz: cents(per_row('onrzaakwev', i)), jaarhuur: 0, verhuurd: false, onzakelijke_huur_gelieerd: false, buitenlands: true, schuld: cents(per_row('onrzaakbtlschuld', i, 0) || 0) }))],   // abroad: value in the economic market (5.19)
    rente_bouwdepot_box1: cents_of(rows('bouwdepotrente').filter((b, i) => filled(b) && yes('bouwdepotbox1of3', i)))
      + (range(rows('bouwdepotbeg').length || 1).some((i) => yes('bouwdepotbox1of3', i)) ? Math.min(cents_filled(every('bouwdepotdeel').flatMap(inner)), cents_filled(every('bouwdepotrente').flatMap(inner))) : 0),
    // source tax counts up to 15 percent of the dividend (Besluit voorkoming dubbele belasting 2001 art. 19 lid 3 with 15 lid 3)
    buitenlandse_bronnen_box2: zip(every('bnblabbuitbel'), every('bnblabreg'), pad(every('bnblabaft'), 0), pad(every('bnblabland'), '')).map(([t, r, a, l]) => ({
      belasting: filled(t) && filled(r) && !home_land(l) ? Math.min(cents(t), floordiv((cents(r) - cents(a)) * 15, 100)) : filled(t) ? cents(t) : 0, dividend: filled(r) && !home_land(l) && filled(t) && cents(t) > 0 ? cents(r) - cents(a) : 0 })),
    // foreign tax on royalties is credited like the box 3 dividend tax, without a 15% cap
    buitenlandse_belasting_box3: cents_filled(rows('bnblbelgrktregelbtl')) + (royalty ? gc('bnblovbroybronbdrg') : 0) + bank_source_tax,
    buitenlandse_dividenden_box3: cents_filled(rows('bnblbelgrktregeldiv')) + (royalty ? floordiv(gc('bnblovbroybronbdrg') * 100, 15) + 1 : 0) + (bank_source_tax ? floordiv(bank_source_tax * 100, 15) + 1 : 0),
    dividendbelasting_box2: cents_filled(every('bnblabdivbel')) + cents(get('bnblabdivbijverk', 0)) + gc('wwvfindivingdiv'),   // business dividend tax is also a voorheffing
    dividendbelasting_box2_verkoop: cents(get('bnblabdivbijverk', 0)),   // display only
    kansspelbelasting: cents_filled(every('inkovwkanssb')),
    dividendbelasting_box3: cents_of(rows('bnblbelgrktbuitbel')),
    vraagt_werkelijk_rendement: picked('owrverzoek$') === 'Ja',
    ontvangen_rente: cents_of(rows('bnblbankrktrente')) + cents_of(rows('bnblbankkoers')) + cents_of(rows('bnblcontantkoers')) + other_assets.rente,
    ontvangen_rente_bank: cents_of(rows('bnblbankrktrente')) + cents_of(rows('bnblbankkoers')),
    koers_contant: cents_of(rows('bnblcontantkoers')),
    ...Object.fromEntries(['crypto', 'uitgeleend', 'rechten', 'depot', 'overig'].map((k) => ['rendement_' + k, other_assets.per_soort[k]])),
    ontvangen_dividend: cents_of(rows('bnblbelgdividend')),
    rendement_beleggingen: cents_of(rows('bnblbelgrktwrde3112')) + cents_of(rows('bnblbelgverkoop')) - cents_of(rows('bnblbelgrktwrde')) - cents_of(rows('bnblbelgaankoop')) + cents_of(rows('bnblbelgdividend')),   // display only
    betaalde_rente_box3: cents_of(rows('hypowrrente')) - cents_or0(rows('hypowrkoers')) - cents_or0(rows('hypowrkoersbtl')) - cents_or0(rows('hypowrkoerskwijtbdrg')),   // MIG: the exchange result of the foreign period too (probe P13, LG_r93_P13_b: 2 x 1,200)
    beleggingen_1_januari: cents_of(rows('bnblbelgrktwrde')) + other_assets.begin,
    beleggingen_31_december: cents_of(rows('bnblbelgrktwrde3112')) + other_assets.einde,
    aankopen: cents_of(rows('bnblbelgaankoop')) + other_assets.aankopen,
    verkopen: cents_of(rows('bnblbelgverkoop')) + other_assets.verkopen,
    // the loop runs over the loan rows themselves (a loan taken out in the year has no opening debt); MIG with the home let: only the first row
    leningen: [...range(Math.max(debt.length, interest.length, start_year.length, new_loans.length)).filter((i) => !((let_home || first_row_only) && mig_home && i >= 1)).map((i) => loan(i, filled(at(debt, i, '')) ? at(debt, i, 0) : or(at(rows('hypverd3112hfdvblf'), i, null), at(new_loans, i, 0)))),
      ...rows('hypverd0101ander').filter((b, _j) => filled(b) && cents(b) > 0 && (!let_home || (mig_rest && yes('hyprest', _j))) && !fin_home && !(first_row_only && _j >= 1)).map((b) => ({ schuld: cents(b), rente: 0, voor_eigen_woning: false, eigenwoningschuld: false, kosten: 0 })),
      ...(residual_costs && financing ? [{ schuld: 0, rente: 0, voor_eigen_woning: true, eigenwoningschuld: true, kosten: financing }] : [])],
    giften: rows('aftgifttot').map((b, i) => ({ bedrag: cents(b), periodiek: yes('aftgiftper', i), cultureel: yes('aftgiftcult', i), ontvanger_ok: gift_recipient_ok(i) })),
    kinderen: rows('pgkindgebd').map((d) => ({ geboortedatum: iso(d), zes_maanden_in_huishouden: yes('pgkindiacka') && iso(d) <= '2025-07-01' })),
    // with a partner the form asks who the child lives with (art. 8.14a)
    kinderen_partner: rows('pgkindgebd').map((d) => ({ geboortedatum: iso(d), zes_maanden_in_huishouden: (yes('pgkindiackap') || yes('pgkindiackapco') || yes('pgkindiackp')) && iso(d) <= '2025-07-01' })),
    // a home abroad is valued at the economic market value; a home partly business capital at its private part
    woz_waarde: ca_posted !== null ? ca_posted : own_home ? cents(yes('onrzaaktbs') && C.some(([k, v]) => bare(k).endsWith('onrzaaktbsheel') && str(v) === 'Nee') && isdigit(strip(or(get('onrzaaktbsbdrg', ''), ''))) ? get('onrzaaktbsbdrg')
      : str(or(get('onrzaakland', 'NLD'), 'NLD')) !== 'NLD' && T(get('onrzaakwev')) && !Array.isArray(get('onrzaakwev')) ? get('onrzaakwev', 0)
        : Array.isArray(get('onrzaakwoz', 0)) ? or(get('onrzaakwoz', 0), [0])[0] : get('onrzaakwoz', 0)) : 0,
    // MIG: a company in a foreign land counts only the Dutch-period part
    reguliere_voordelen: (every('bnblabregbnlper').length ? sum(zip(every('bnblabregbnlper'), pad(every('bnblabregbtlper'), 0), pad(every('bnblabland'), '')).map(([n, b, l]) => cents(n) + (home_land(l) ? cents(b) : 0))) : cents_filled(every('bnblabreg', null, true))) + (yes('bnblabelradio') ? cents(get('bnblabelbedr', 0)) : 0),   // VA asks a fictief regulier voordeel (art. 4.12a) on its own (LV_r1_2025nl_single: box 2 1,200)
    // form MIG: bnblabbelast Nee with the part not taxed here gives "Vrijstelling box 2", at most the positive box 2 income (facts.py, LM_r2_c3)
    box2_vrijstelling: every('bnblabregbnlper').length || CA_FORM ? cents_filled(every('bnblabnietbelast')) : 0,   // CA too (probe P5, LG_r90_ca_P5r: 1,200)
    kosten_reguliere_voordelen: cents_filled(every('bnblabaft')) + sum(zip(every('bnblabaftbnlper'), pad(every('bnblabaftbtlper'), 0), pad(every('bnblabland'), '')).map(([n, b, l]) => cents(n) + (home_land(l) ? cents(b) : 0))),   // MIG: per period too (facts.py)
    // excessive borrowing (art. 4.14a, 4.14b): the follow-up fields only show when the gate is Ja
    // MIG, left during the year: no excessive-borrowing benefit, but the deemed dividend taxed before comes off box 2 (probe P5, LG_r90_mig_P5a: -1,200)
    schulden_vennootschap: EMIGRANT ? 0 : yes('bnblabexclenaangpartschuld') ? Math.max(0, cents(get('bnblabexclenschuldaang', 0)) + (couple ? cents(get('bnblabexclenschuldpart', 0)) : 0) - (yes('bnblabexclenschuldewsradio') ? cents(get('bnblabexclenschuldews', 0)) : 0)) : 0,
    schulden_verbonden_personen: !EMIGRANT && yes('bnblabexclenaangpartschuld') && yes('bnblabexclenverbpersschuld') ? Math.max(0, cents(get('bnblabexclenverbpersschuldbdrg', 0)) - cents(get('bnblabexclenverbpersews', 0))) : 0,
    eerder_belast_saldo: (yes('bnblabexclenaangpartschuld') || EMIGRANT) && yes('bnblabexclenfictdivradio') ? cents(get('bnblabexclenfictdiv', 0)) : 0,
    schulden_bij_immigratie: yes('bnblabexclenaangpartschuld') && yes('bnblabexclenimmigr') ? cents(get('bnblabexclenimmigrschuld', 0)) : 0,
    ab_beeindigd: yes('bnblabactstpa') && !yes('bnblabactstpv') && yes('bnblabexclenaangpartschuld') ? 1 : 0,   // art. 4.14a lid 5
    vervreemdingsvoordelen: yes('bnblabactstpv') ? cents(get('bnblabopbv', 0)) - cents(get('bnblabvpbv', 0)) : 0,
    geneeskundige_hulp: cents(get('aftzorggenees', 0)), medicijnen: cents(get('aftzorgmedic', 0)),
    hulpmiddelen: cents(get('aftzorghulpm', 0)), vervoer: cents(get('aftzorgverv', 0)),
    ziekenbezoek: cents(get('aftzorgreisk', 0)), kleding_beddengoed: cents(get('aftzorgkled', 0)),
    gezinshulp: cents(get('aftzorggezinsh', 0)),
    dieetkosten: diet_costs() + cents(get('aftzorgdieet', 0)),   // forms CA and VA ask the diet costs as one amount (aftzorgdieet), the return never (facts.py)
    inkomensheffing_zonder_zorgkosten: 0,   // factor C of the care decree, filled in later when there are care costs
  };
  if (blanco_single) owners = [''];
  // form CA: bnblabbelast Ja for every company, the form exempts the whole box 2 income (facts.py, LC_r5_s1)
  const ab_taxed = C.filter(([k]) => bare(rpartition(k)[1]).endsWith('bnblabbelast')).map(([, v]) => v);
  const box2_exempt = !!(CA_FORM && ab_taxed.length);   /* clean walks LG_r94_a_ca_ab_* (2026-12-31): only the excessive-borrowing benefit is exempt, with Ja and with Nee */
  // an annuity row in a foreign country gives no revisierente
  function lijf_revisierente() {
    let out = total('inkpenslijfrev'); const all = Object.entries(case_.values);
    for (const [k, v] of all) { const m = k.match(/inkpenspanlijst(\d+)_inkpenslijfrev\$?$/); if (!m || Array.isArray(v) || !filled(v)) continue; const re = new RegExp(`inkpenspanlijst${m[1]}_inkpensland\\$?$`), land = all.find(([kk]) => re.test(kk)); if (land && str(land[1]) !== 'NLD') out -= cents(v); }
    return out;
  }
  // a row whose buy-out question is Nee gives no revisierente
  function arb_revisierente() {
    const by_row = (o, re) => Object.entries(o).map(([k, v]) => [k.match(re), v]).filter(([m]) => m).map(([m, v]) => [int(m[1]), v]);
    const panel = new Map(by_row(case_.values, /inkpenspanlijst(\d+)_inkpensarbrev\$?$/).filter(([, v]) => !Array.isArray(v)));
    if (panel.size > 1) { const nee = by_row(case_.choices, /inkpenspanlijst(\d+)_inkpensarbafk\$?$/).filter(([, v]) => str(v) === 'Nee').map(([n]) => n); return cents_filled([...panel].filter(([n]) => !nee.includes(n)).map(([, v]) => v)); }
    return C.some(([k, v]) => bare(k).endsWith('inkpensarbafk') && str(v) === 'Nee') ? 0 : total('inkpensarbrev');
  }
  function total(...patterns) { return sum(patterns.map((p) => cents_filled(rows(p)))); }

  // one amount field per kind of maintenance; interest on the ex-partner's home is deducted with it
  function alimony_paid() {
    const soorten = rows('aftalimsoort').filter(filled).map(str);
    if (soorten.length !== 1) return total('aftalimink', 'aftalimovon', 'aftalimbijst');
    const field = soorten[0].startsWith('Bijstand') ? 'aftalimbijst' : soorten[0].startsWith('Andere') ? 'aftalimovon' : 'aftalimink';
    let btl = 0;
    if (field === 'aftalimink' && get('pgaangeinddat') !== null) {   // the foreign-period part by the share of foreign-period income that is taxed here, rounded up
      const taxed = cents_filled(rows('inkwerknlloonbtlper')), allfor = taxed + sum(['inkpenspensbtlper', 'inkpenslijfbtlper', 'inkovwbtlper'].map((pat) => cents_filled(rows(pat))));
      let part = cents_filled(rows('aftaliminkbtlper'));
      btl = allfor ? -muldiv(-part, taxed, allfor) : 0;
      if (yes('aftalimbtlperpart')) { part = Math.min(part, cents_filled(rows('aftalimbtlperpartbedr'))); btl = allfor ? -muldiv(-part, taxed, allfor) : 0; }   // the typed amount caps the part
      btl = -floordiv(-(total(field) + btl), 100) * 100 - total(field);   // whole euros up
    }
    return total(field) + btl + (yes('aftalimrentevrg') ? total('aftalimrentebdrg', 'aftalimrentebnlper') : 0) + ex_in_home();
  }
  // the ex-partner stays in the filer's home without rent: the eigenwoningforfait for the share and days is alimony in kind (rounded up when paid, down when received)
  function ex_in_home(pre = 'aftalim') {
    if (!yes(pre + 'woongen') || (yes(pre + 'woongenhuur') && yes(pre + 'woongenhelehuur'))) return 0;
    const woz = cents(get(pre + 'woongenwoz', 0)) / 100, share = toFloat(or(get(pre + 'woongeneigperc', 0), 0)) / 100;
    const day = (text, dflt) => { const m = ascii(str(or(text, ''))).match(/^(\d\d)-(\d\d)/); return m ? date(2025, int(m[2]), int(m[1])) : dflt; };
    const begin = day(get(pre + 'woongenper_b', ''), date(2025, 1, 1)), end = day(get(pre + 'woongenper_e', ''), date(2025, 12, 31));
    if (!(75000 < woz && woz <= 1330000)) return 0;
    let days = end - begin + 1;
    if (yes(pre + 'woongenhuur')) { const hb = day(get(pre + 'woongenhuurper_b', ''), null), he = day(get(pre + 'woongenhuurper_e', ''), null); if (hb !== null && he !== null) days -= Math.max(0, Math.min(he, end) - Math.max(hb, begin) + 1); }   // only the days that are not rented out
    const amount = woz * 0.0035 * share * days / 365;
    return int(pre === 'inkalim' ? Math.floor(amount + 1e-9) : Math.ceil(amount)) * 100;
  }
  // art. 3.23 lid 1: per ship a profit per day per 1,000 net tons by bracket; the total rounded down to whole euros
  function tonnage_profit(field = 'wzeedeelaang') {   // a firm of both: the partner's share wzeedeelpart (CA LG_r23_ca2025_h_inv: 1,051)
    if (!yes('wondgegzee')) return 0;
    const tiers = [[1000, 9.08], [10000, 6.81], [25000, 4.54], [50000, 2.27], [Infinity, 0.50]], shares = rows(field);
    let out = 0;
    zip(rows('wzeenetto'), rows('wzeedag')).forEach(([net, days], k) => {
      let share = k < shares.length ? shares[k] : '';   // no share typed: the whole ship
      try { net = toFloat(net); days = toFloat(days); share = filled(share) ? toFloat(share) : 100; } catch (e) { if (e instanceof ValueError) return; throw e; }
      if (days > 366) return;   // the form ignores such a ship
      let per_day = 0, low = 0;
      for (const [top, rate] of tiers) { per_day += Math.max(0, Math.min(net, top) - low) / 1000 * rate; low = top; }
      if (!((yes('wzeevlag', k) && yes('wzeevlagton', k)) || yes('wzeevlag5', k))) per_day += Math.max(0, net - 50000) / 1000 * 1.77;   // lid 1 tweede volzin
      if (yes('wzeeverr', k)) per_day *= 0.25;   // lid 1 derde volzin: crew and technical management for another, 75% less
      out += per_day * days * share / 100;
    });
    return int(out) * 100;
  }
  // one entry per year on the annuity screen
  function jaarruimte() {
    const out = [];
    for (let n = 1; n < 14; n++) {
      const p = `afttoelijfjaarpanlijst${n}_`, year = get(p + 'afttoelijfjaarkeuze');
      if (year === null) continue;
      const known = choice(p + 'afttoelijfjaarzelf$', 'Ja') === 'Ja';
      out.push({ jaar: int(year), bekend: known,
        bedrag: known && int(year) === 2025 ? 0 : cents(get(p + 'afttoelijfjaarbedrzelf', 0)),   // a known amount for 2025 itself is not taken as the year's jaarruimte
        winst: gc(p + 'afttoelijfjaarwinst'),
        premiebedrag_a: cents(get(p + 'afttoelijfprembedra', 0)),
        // art. 3.127 lid 3 b, c, d and lid 4 (facts.py)
        loon: gc(p + 'afttoelijfjaarloon') + gc(p + 'afttoelijfjaarpens') - gc(p + 'afttoelijfjaarreis'),
        overig_werk: gc(p + 'afttoelijfjaarovwerk') + gc(p + 'afttoelijfjaartbs'),
        periodieke_uitkeringen: gc(p + 'afttoelijfjaarpu'),
        poppp: gc(p + 'afttoelijfjaarpoppp'),
        nettopensioen: gc(p + 'afttoelijfjaarnettobedr'),
        factor_a: cents(get(p + 'afttoelijfjaarfacta', 0)) });
    }
    return out;
  }
  // partial insurance periods: [aow share, wlz share, same partial period], by 30/360 days
  const AFW = 'afwijkendpremieinkomeninvoer_aanvgegafw';
  function premie_perioden() {
    const share = (scheme) => {
      if (picked(AFW + scheme + '$') !== 'Ja') return 1;
      try { const b = get(AFW + scheme + 'per_b'), e = get(AFW + scheme + 'per_e'); const days = (int(e.slice(3, 5)) - int(b.slice(3, 5))) * 30 + int(e.slice(0, 2)) - int(b.slice(0, 2)); return Math.min(1, Math.max(0, days / 360)); } catch { return 1; }
    };
    let a = share('praow'); const w = share('prawbz'), ja = (k) => picked(AFW + k + '$') === 'Ja';
    if (ja('praow') !== ja('prawbz') && ja('prawbz') && w === 1) a = 0;   // AOW answered Nee while Wlz is Ja: the form books 0%
    return [a, w, a === w && a < 1];
  }
  // study finance that did not become a gift: per study year the amount, the kind of education and the months
  function studiejaren() {
    const months = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'], month = (x) => { const i = months.indexOf(x); if (i < 0) throw new ValueError('month ' + str(x)); return i; };
    const amount = rows('aftstuddeflen\\d*'), kind = rows('aftstudsoort\\d*'), start = rows('aftstudper\\d*_b'), end = rows('aftstudper\\d*_e');
    return amount.map((b, i) => { const first = month(at(start, i, 'september')), last = month(at(end, i, 'augustus')); return { bedrag: cents(b), hoger_onderwijs: !str(at(kind, i, 'Hbo')).toLowerCase().startsWith('mbo'), maanden: mod(last - first, 12) + 1 }; });
  }
  // form MIG: lived in one country up to and including pgaangeinddat, then in another
  // thresholds for care costs and gifts: the year threshold times the share of the costs that fall in the Dutch period
  // (probe P4/P11: 1,000 of 2,000 gives 1,373 x 1/2 = 687; LX_M3_zorg_a, all 8,000 in the Dutch period, keeps 1,373)
  function cost_share(...pairs) { const dutch = sum(pairs.map(([a]) => total(a))), other = sum(pairs.map(([, b]) => total(b))); return dutch > 0 && other > 0 ? dutch / (dutch + other) : 1; }
  function migration() {
    let last = get('pgaangeinddat');
    if (last === null || CA_FORM) return {};   // form CA: a move between two other countries (LC_r1_a4) is no migration
    last = date25(last);
    const left = get('pgaangwoonland') === 'NLD';
    const [first_day, last_day] = left ? [date(2025, 1, 1), last] : [last + 1, date(2025, 12, 31)];
    const home_from = date25(get('onrzaaksitaangstartdat', '01-01'));
    const home_until = date25(get('onrzaakpereigeind', '31-12'));
    const months = whole_months(first_day, last_day, [monthOf(left ? last : last + 1)]);
    return { woonland: 'NLD', binnenlands_belastingplichtig: true, maanden_binnenlandse_belastingplicht: months, maanden_buitenlandse_periode: 11 - months, drempel_deel_jaar: cost_share(...CARE_KINDS.map((k) => ['aftzorg' + k + 'bnlper', 'aftzorg' + k + 'btlper'])), drempel_deel_jaar_giften: cost_share(['aftgifttotbnlper', 'aftgifttotbtlper']), dagen_eigen_woning: home_until - home_from + 1,
      ...(ex_partner_home && yes('onrzaakerfvrg') ? { erfpachtcanon: gc('onrzaakerfcanbeginbnlper') + gc('onrzaakerfcanbeginbtlper') } : {}),   // both periods (LX_M14_won_alleja)
      ...(nihil_home ? { forfait_nihil: true } : {}) };   // a former main home standing empty and for sale: no forfait (art. 3.112 lid 4; LG_r4_mig2025_09)
  }
  // form MIG: the partner's own move (fipwoonland, fipeinddat) sets the partner's months in box 3 (LG_r5_mig2025_17: 5 of 12, as the filer)
  function partner_migration() {
    let last = get('fipeinddat');
    if (last === null || get('pgaangeinddat') === null || CA_FORM || !couple) return {};
    last = date25(last);
    const left = get('fipwoonland') === 'NLD';
    const [first_day, last_day] = left ? [date(2025, 1, 1), last] : [last + 1, date(2025, 12, 31)];
    const months = whole_months(first_day, last_day, [monthOf(left ? last : last + 1)]);
    return { maanden_binnenlandse_belastingplicht: months, maanden_buitenlandse_periode: 11 - months };
  }
  // own home: days owned and my share of the ownership
  function home_period() {
    if (ca_posted !== null) { const second = ca_second_home(); return { tijdelijk_elders_verblijf: true, ...(second ? { woz_waarde_tweede: second, dagen_eigen_woning_tweede: 365 } : {}) }; }   // the start date asked belongs to another row; the home stands empty all year
    if (!own_home || get('pgaangeinddat') !== null) {
      // a building plot or home being built meant as the future main home (art. 3.111 lid 3) is own home: its ground rent comes off
      // box 1 (VA LG_r5_2027nl_20: -1,200; the request moves that row's answers out of the list, app/forms/calc.js bought)
      // MIG the same, with the canon of both periods (probe P14, LG_r92_P14_r: 900 + 900 = -1,800)
      const plot = picked('onrzaaktoehfd2$') === 'Ja' && picked('onrzaakerfvrg$') === 'Ja';
      if (plot && get('pgaangeinddat') !== null) return { erfpachtcanon: gc('onrzaakerfcanbeginbnlper') + gc('onrzaakerfcanbeginbtlper') };
      return plot && !own_home && get('pgaangeinddat') === null ? { erfpachtcanon: cents(or(get('onrzaakerfcan', 0), 0)) } : {};
    }
    const day_month = (x) => { const l = str(x).split('-').slice(0, 2).map(int); if (l.length < 2) throw new ValueError('date ' + str(x)); return date(2025, l[1], l[0]); };
    const end_of = (k) => { const e = k.replaceAll('onrzaakpersit', 'onrzaakpereind'); return has(values, e) ? values[e] : null; };
    const bounds = (idx = null) => [T(get('onrzaaksitaangstartdat')) && !yes('onrzaaksitaangstart', idx) ? date25(get('onrzaaksitaangstartdat')) : date(2025, 1, 1),
      T(get('onrzaakpereigeind')) && yes('onrzaakpereigjaar', idx) && !yes('onrzaakpereigeindebezit', idx) ? date25(get('onrzaakpereigeind')) : date(2025, 12, 31)];
    const [first, last] = bounds();
    const share = yes('onrzaakpereig') ? float(toFloat(or(rows('onrzaakpereigdeel'), [100])[0]) / 100) : 1;
    let days = last - first + 1;
    // situation periods: the forfait runs only over the days the home is the own home (art. 3.112)
    const periods = by_key(V.filter(([k]) => !k.includes('::') && k.includes('_onrzaakpersit')));
    if (periods.some(([, v]) => !str(v).includes('hoofdverblijf'))) {
      let begin = first; days = 0;
      for (const [k, v] of periods) {
        const end_text = end_of(k);
        if (none(end_text)) break;
        const end = Math.min(day_month(end_text), last);
        if (str(v).includes('hoofdverblijf')) days += Math.max(0, end - begin + 1);
        begin = end + 1;
      }
    }
    let extra = {};
    if (home_periods.size > 1 && !V.some(([k]) => k.includes('_onrzaakpersit') && k.includes('::'))) {   // days as main home per home
      const days_of = (n, idx) => {
        const [first_n, last_n] = bounds(idx);
        let total = 0, begin_n = first_n;
        for (const [k, v] of home_periods.get(n)) {
          const end_text = end_of(k), end_n = none(end_text) ? last_n : Math.min(day_month(end_text), last_n);
          if (str(v).includes('hoofdverblijf')) total += Math.max(0, end_n - begin_n + 1);
          if (none(end_text)) break;
          begin_n = end_n + 1;
        }
        return total;
      };
      const order = sorted(home_periods.keys());
      days = days_of(order[0], 0);
      const wozs = rows('onrzaakwoz');
      extra = { woz_waarde_tweede: wozs.length > 1 ? cents(wozs[1]) : 0, dagen_eigen_woning_tweede: days_of(order[1], 1) };
    }
    const any_ja = (code) => C.some(([k, v]) => bare(k).endsWith(code) && str(v) === 'Ja');
    const rent = (yes('onrzaaktijdvh') || any_ja('onrzaaktijdvh')) && (get('onrzaaktijverhpartbedr') !== null || get('onrzaaktijvhplatbedr') !== null);   // platform rental has its own field
    return { ...extra, dagen_eigen_woning: days, eigendomsaandeel: share,
      forfait_nihil: nihil_home || (yes('onrzaaktbs') && yes('onrzaaktbsheel') && yes('onrzaaktbsheeljaar')),   // business capital for the whole year: no forfait
      tijdelijk_elders_verblijf: posted_away,
      erfpachtcanon: yes('onrzaakerfvrg') ? cents(periods.length && get('onrzaakerfbegin') !== null ? get('onrzaakerfbegin') : get('onrzaakerfcan', 0)) : 0,   // with situation periods the form uses the "Jaarbedrag"
      opbrengst_tijdelijke_verhuur: rent ? cents(get('onrzaaktijverhpartbedr') !== null ? get('onrzaaktijverhpartbedr') : get('onrzaaktijvhplatbedr', 0)) : 0,
      kosten_tijdelijke_verhuur: rent && (yes('onrzaaktijvhkst') || any_ja('onrzaaktijvhkst')) ? cents(get('onrzaaktijvhkstbedr', 0)) : 0 };
  }
  // form MIG, other work: per row (panel inkovwpanN) the Dutch-period part, plus the foreign-period part of a Dutch row (probe P7)
  function ovw_periods() {
    const panel = (f) => { const m = new Map(); for (const owner_now of owners) for (const [owner, name, value] of VS) { const r = owner === owner_now && name.match(new RegExp('(?:^|[_^])(?:inkovwpan(\\d+)_)?' + f + '\\$?$')), n = r && (r[1] ? int(r[1]) : 1); if (r && Array.isArray(value)) value.forEach((x, i) => { if (!m.has(i + 1)) m.set(i + 1, x); }); else if (r && !m.has(n)) m.set(n, value); } return m; };   // a list answer holds the rows in order
    const nl = panel('inkovwbnlper'), abroad = panel('inkovwbtlper'), land = panel('inkovwland');
    if (!nl.size) return null;
    let t = 0;
    for (const [n, v] of nl) if (filled(v)) t += cents(v);
    for (const [n, v] of abroad) if (filled(v) && ['', 'NLD', 'Nederland'].includes(str(or(land.get(n), '')).trim())) t += cents(v);
    return t;
  }
  // items that belong to one person
  function personal(who) {
    owners = who;
    const voorlopig = total('aanvgegvaibbdrg'), work_abroad = rows('inkovwbnlper').length > 0 && !['', 'Nederland'].includes(strip(or(get('inkovwland'), '')));
    const out = {
      lijfrentepremies: get('pgaangeinddat') !== null && rows('afttoelijfomzbnlper').length ? Math.max(0, total('afttoelijfomzbnlper')) + total('afttoelijfomzbtlper') : total('afttoelijfinleg'),   // MIG: the premiums of both periods as the form deducts them (h_lijfstak: 3,000 shown plus 1,000 not shown; LM_r6_bz3: -600 shows 0)
      stakingswinst_lijfrente_invoer: total('afttoelijfomzstakingswinst') + total('afttoelijfomzstakingswinstvlgdjr'), stakingslijfrente_aanwezig: total('afttoelijfomzstakingswinst') + total('afttoelijfomzforstak'),
      lijfrentepremies_uit_stakingswinst: get('pgaangeinddat') !== null && jaarruimte().some((j) => j.bekend && j.jaar === 2025) ? 0 : total('afttoelijfomzstakingswinst') + total('afttoelijfomzstakingswinstvlgdjr'),
      jaarruimte_opgaven: jaarruimte(),
      premies_arbeidsongeschiktheid: total('afttoeovaovzbedr'), premies_lijfrente_invalide_kind: total('afttoeovinvakkbedr'),
      opgegeven_revisierente: total('inkpenspensrev', 'inkpensrev') + lijf_revisierente() + arb_revisierente(),
      alimentatie_betaald: alimony_paid(), afkoop_alimentatie_betaald: total('aftalimafk'),
      verrekening_pensioenrechten: total('aftalimbetverr'),
      alimentatie_ontvangen: total('inkalimink') - total('inkalimafko') + ex_in_home('inkalim') + (yes('inkalimrentevrg') ? total('inkalimrente') : 0),
      // form MIG: the period parts of other work are results after costs; every row's Dutch-period part counts, and the foreign-period part
      // of a Dutch row (probe P7, LG_r91_P7_LM_r1_w1_r: 5,297 + 600 + 5,297 + 600 + 600 = 12,394, less 500 not taxed here; LG_r93_P7_deu: 600)
      werkzaamheden: [...(rows('inkovwink').length && get('pgaangeinddat') !== null && ovw_periods() !== null ? [{ inkomsten: ovw_periods(), kosten: 0, terbeschikkingstelling: false }]
        : rows('inkovwink').length ? [{ inkomsten: work_abroad ? total('inkovwbnlper') : total('inkovwink'), kosten: total('inkovwafvast1', 'inkovwafvast2', 'inkovwafvast3', ...(work_abroad ? [] : ['inkovwaf'])) + Math.ceil(total('inkovwafvastkm') * 23 / 10000) * 100, terbeschikkingstelling: false }] : []),   // EUR 0.23 per km, rounded up to whole euros as the form does
        ...(rows('inktbsinkbdrg').length ? [{ inkomsten: total('inktbsinkbdrg'), kosten: total('inktbsaftbdrg'), terbeschikkingstelling: true }] : [])],
      teruggaaf_onderhoud: total('inktbvali', 'inktbvmonu'),
      teruggaaf_zorgkosten: total('inktbvzorgk'), teruggaaf_giften: total('inktbvgift'), teruggaaf_scholing: total('inktbvstud'), teruggaaf_durfkapitaal: total('inktbvkdurf'),
      teruggaaf_lijfrentepremies: total('inktbvlijf'), teruggaaf_premies_arbeidsongeschiktheid: total('inktbvaov'),
      restant_persoonsgebonden_aftrek: total('aftvoorrest'),
      voorlopige_aanslag_zvw: total('aanvgegvazvwbdrg'),
      voorlopige_aanslag: get('aanvgegvaibricht') === 'Ontvangen' ? 0 - voorlopig : voorlopig,
      te_verrekenen_verlies_box1: total('aanvgegverliesbdrg'), te_verrekenen_verlies_box2: total('aanvgegverliesbox2bdrg'),
      belastingkorting_verlies_aanmerkelijk_belang: total('aanvgegbelkortbox2bdrg'), belastingkorting_verlies_ab: total('aanvgegbelkortbox2bdrg'),
    };
    owners = [''];
    return out;
  }

  const blanco = V.some(([k]) => k.startsWith('Blanco::'));
  const filer_owners = blanco ? ['Blanco', ''] : [''];
  const insured = premie_perioden();
  const other = {
    ...personal(filer_owners),
    studiejaren: studiejaren(),
    weekend_dagen: int(sum(_ls(get('aftgehanthuis', 0)))), weekend_km: int(sum(_ls(get('aftgehankm', 0)))), weekend_vergoeding: cents(sum(_ls(or(get('aftgehanverg', 0), 0)))),
    recht_op_wajong: picked('inkwerkwajong$') === 'Ja',
    // form CA (non-residents); a return on form IH is of a resident who is insured all year
    woonland: get('pgaangwoonland', 'NLD'),
    binnenlands_belastingplichtig: get('pgaangwoonland') === null,
    kwalificerend_buitenlands_belastingplichtig: picked('pgaangkwalif$') === 'Ja',
    premieplichtig: picked('pgaangpremiepl$', 'Ja') === 'Ja' && !(picked(AFW + 'praow$') === 'Nee' && picked(AFW + 'prawbz$') === 'Nee'),   // no AOW/Anw and no Wlz period: not insured
    aow_deel_jaar: insured[0], wlz_deel_jaar: insured[1], premie_prorata: insured[2],
    winst_buiten_nederland: total('aanvgegkwalifwuobtl'),
    loon_buiten_nederland: total('aanvgegkwaliflzwbtl', 'aanvgegkwaliffooibtl'),
    overig_werk_buiten_nederland: total('aanvgegkwalifinkowbtl'),
    premievrij_inkomen: (picked(AFW + 'prwelradio$') === 'Ja' ? gc(AFW + 'prwel') : 0) + (CA_FORM ? total('aanvgegkwalifalimbedrag', 'aanvgegkwalifzorgkbedrag', 'aanvgegkwalifstudbedrag', 'aanvgegkwalifgehandbedrag', 'aanvgegkwalifgiftbedrag') : 0)
      + (!insured[2] ? gc(AFW + 'prniet') : 0),   // the income of the period not insured, when the schemes have different periods (probe V2, LG_r90_2025nl_V2r: 6,000)
    militair: picked(AFW + 'prmilitair$') === 'Ja',   // Zvw art. 2 lid 2 a: no Zvw contribution, form: whole year (LS_r38_a2b)
    bijdragevrij_inkomen: picked(AFW + 'prnietnlszradio$') === 'Ja' ? gc(AFW + 'prwel') : 0,   // also under another country's healthcare scheme: off the Zvw base (Correctie bijdrage-inkomen)
    overig_buiten_nederland: total('aanvgegkwalifaowbtl', 'aanvgegkwaliflijfbtl', 'aanvgegkwalifbgbbtl', 'aanvgegkwalifalimbtlna', 'aanvgegkwalifuitkbtl'),
  };
  Object.assign(other, migration());
  if (CA_FORM) Object.assign(other, non_resident(filer_owners));
  Object.assign(other, home_period());
  Object.assign(other, kv_paid[0]);
  Object.assign(business, other);
  const of_car = (x) => floordiv(x * car_sh_a, 100), closed = () => str(choice('wstakvrg$', '')).toLowerCase() === 'nee', earlier = ascii(str(get('wondaftwaohoev', '')));
  Object.assign(business, {
    vrijgestelde_baten: total('wvrijwbbosaang', 'wvrijwbkwaang', 'wvrijwbovaang'),
    winst_tonnage: tonnage_profit(),
    eliminatie_zeescheepvaart: yes('wondgegzee') && !rows('wzeedag').some((d) => _num(d) > 366) ? cents_or0(rows('wzeeelimaang')) : 0,
    desinvesteringsbijtelling: total('wdestotaang'),
    niet_aftrekbare_kosten: total('wnafkostboeaang', 'wnafkostovraang', 'wnafkostovrgedaang'),
    speur_en_ontwikkelingswerk: has_business && yes('wondaftsoverkl') && yes('wondaftso500'),
    eerder_tweemaal_so_aftrek: yes('wondaftsomeer'),
    recht_op_arbeidsongeschiktheidsuitkering: has_business && yes('wondaftwaorecht'),
    ten_minste_800_uren: has_business && yes('wondaftwao800'),
    eerder_geen_ondernemer_ao: has_business && !yes('wondaftpergeenao'),
    eerder_startersaftrek_ao: yes('wondaftwaoeerder'),
    eerdere_toepassingen_startersaftrek_ao: /^\d/.test(earlier) ? int(earlier[0]) : yes('wondaftwaoeerder') ? 1 : 0,   // art. 3.78a lid 4
    niet_gerealiseerde_zelfstandigenaftrek: total('wondaftzelfvorigbdrg'),
    stakingswinst: closed() ? 0 : total('wstakonraang', 'wstakimmactaang', 'wstakovactaang', 'wstakvrijforaang', 'wstakdesbijaang', 'wstakvrijovresaang', 'wstakovresaang'),
    winst_bij_beeindiging_meewerkaftrek: total('wondaftmeeeindbdrg'),
    eerder_genoten_stakingsaftrek: total('wondaftstaeerderbdrg'),
    autos: car_on ? [{ cataloguswaarde: of_car(cents(get('wpontautstandcata'))), kosten: of_car(car_kosten), eigen_bijdrage: of_car(cents(get('wpontautafeigrek', 0))), nul_emissie: +energy('elektriciteit', 'waterstof'), waterstof: +energy('waterstof'), tarief_25: car_25, toelating_jaar: admitted ? int(admitted[0]) : 0 }] : [],
  });
  const zero = (v) => (isFloat(v) ? float(0) : typeof v === 'number' ? 0 : typeof v === 'boolean' ? false : typeof v === 'string' ? '' : Array.isArray(v) ? [] : none(v) ? null : {});
  const nothing = Object.fromEntries(Object.entries({ ...joint, ...business, ...income('nobody') }).map(([k, v]) => [k, zero(v)]));
  const ratio = (d, ...keys) => { const k = keys.find((x) => has(d, x)); return k === undefined ? 50 : d[k]; };   // the first key that the case has, else half
  if (split === null) {
    const _dv = case_.divide === undefined ? {} : case_.divide;
    split = Object.fromEntries(JOINT.map((k) => [k, k === 'eigen_woning' ? ratio(_dv, k, 'ew', '*') : ratio(_dv, k, '*')]));   // art. 2.17 lid 2: any chosen ratio per item
    if (get('pgaangeinddat') !== null && couple) split.eigen_woning = 100;   // form MIG: the whole own-home items go to the filer
  }

  // other: [number, date of birth] of the partner
  function person(bsn, born, own, other = null, share = null, more = {}) {
    const part = (k) => { if (!share) return 100; if (!has(share, k)) throw new RangeError('no share for ' + k); return share[k]; };
    return { bsn, geboortedatum: born, partner_bsn: other ? other[0] : NOBODY,
      heeft_partner: !!other && !part_year, geboortedatum_partner: other ? other[1] : born,
      partner_van: partner_from, partner_tot: other ? partner_until : partner_from,
      is_aangever: bsn !== PARTNER, aow_voor_alleenstaande: false,
      ...Object.fromEntries(JOINT.map((k) => ['aandeel_' + k, part(k)])), aandeel_weekend: 100, maatstaf_zonder_partner: false,
      bronbelasting_box3_naar_aandeel: picked('vabronbox3aandeel$') === 'Ja', noemer_voor_aftrekposten: picked('vabronbox3aandeel$') === 'Ja', drempels_naar_wereldinkomen: picked('vabronbox3aandeel$') === 'Ja', kleine_bedragen_onverkort: picked('vabronbox3aandeel$') === 'Ja' && total('aanvgegvaibbdrg') !== 0, een_heffingvrij_vermogen: picked('vaeenhefvrij$') === 'Ja', box3_samen_verdelen: picked('migbox3samen$') === 'Ja', ...(bsn !== PARTNER && picked('vaeenhefvrij$') === 'Ja' ? { aandeel_box3: 100, aandeel_eigen_woning: 100 } : {}),   // and the whole joint box 3 base and own home with the filer (LG_r1_2025btl_05: 142,316 and 71,158; LG_r51_2025btl_h_home: -6,400 and -3,200)
      ...nothing, ...RESIDENT, ...own, ...more };
  }
  const partner_from = iso(get('fippead_b', '01-01'));
  const last = date25(get('fippead_e', '31-12'));
  let partner_until = isodate(last + 1), part_year = false;
  if (couple && get('pgaangeinddat') !== null && get('fipeinddat') !== null && get('fipeinddat') !== get('pgaangeinddat')) { partner_until = isodate(date25(get('fipeinddat')) + 1); part_year = true; }   // other end date: no fiscal partner for box 3
  else if (couple && get('pgaangeinddat') !== null && get('fipeinddat') !== null && (picked('pgaangbelgink$') === 'Nee' || get('pgaangwoonland') === 'BEL') && picked('fipsain$') !== 'Ja') part_year = true;   // a partner all year (fipsain Ja) keeps two (LM_r1_s2: 115,368)
  const born = iso(get('pgaanggebd'));
  const nobody = person(NOBODY, '2000-01-01', {});
  // VA (only the request has these fields): the profit of each business is asked as one amount ("Winst vóór ondernemersaftrek",
  // inkwinstondbdrg) and the deductions as questions; the return works the profit out from the balance sheet. The amount goes in
  // as the equity at the end with nothing at the start, so art. 3.8 gives the same profit (facts.py va_business).
  // profit as co-entitled or lender: app/forms/calc.js moves it to other work and leaves its total here, out of the labour income
  function va_business(who, mine) { const mdg = cents(or(get('inkwinstmdgtotaal', 0, who), 0)), out = va_rows(who, mine); return mdg ? { ...out, winst_medegerechtigde: mdg } : out; }
  function va_rows(who, mine) {
    const profit = every('inkwinstondbdrg', who).filter(filled), y = (k) => yes(k, null, who), amount = (k) => cents(or(get(k, 0, who), 0));
    // only profit as co-entitled or lender (app/forms/calc.js moves it to other work): the gambling tax on prizes in it still counts (LG_r21_2025nl_t_mdg: 1,200)
    if (!profit.length) return y('inkwinstprijs') && amount('inkwinstkanssb') ? { kansspelbelasting: (mine.kansspelbelasting || 0) + amount('inkwinstkanssb') } : {};
    return { is_ondernemer: true, aantal_ondernemingen: Math.min(profit.length, 3), heeft_winstaandeel: false, ondernemingsvermogen_begin: 0, ondernemingsvermogen_einde: cents_of(profit), priveonttrekkingen: 0,
      ten_minste_1225_uren: y('inkwinsturencrit'), grotendeels_onderneming: y('inkwinstzelfaftr'), eerder_geen_ondernemer: !y('inkwinstvijfjrgn'), hoogstens_tweemaal_zelfstandigenaftrek: true,
      niet_gerealiseerde_zelfstandigenaftrek: y('inkwinstvorig') ? amount('inkwinstvorigbdrg') : 0, speur_en_ontwikkelingswerk: y('inkwinstso') && y('inkwinstspeur'),
      meewerkuren_partner: y('inkwinstmeep') && y('inkwinstmeepuren') ? 525 : 0, meewerken_betaald: y('inkwinstmeew'),
      meewerkaftrek_opgegeven: y('inkwinstmeep') && !y('inkwinstmeew') ? amount('inkwinstmeewbdrg') : 0,   // the request asks the amount and takes it (LG_r23_2025nl_t_winstnl: 3,000)
      ...(get('inkwinstondaftrekdeel', null, who) !== null ? { ondernemersaftrek_gegeven: true, ondernemersaftrek_opgegeven: amount('inkwinstondaftrekdeel'), ondernemersaftrek_volledig: amount('inkwinstondaftrektotaal') } : {}),   // VA BTL: the Dutch share (app/forms/calc.js)
      stakingswinst: y('inkwinstbee') && y('inkwinststaking') ? amount('inkwinststakingbdrg') : 0,   // the request asks the stakingsaftrek itself (art. 3.79: at most the stakingswinst)
      kansspelbelasting: (mine.kansspelbelasting || 0) + (y('inkwinstprijs') ? amount('inkwinstkanssb') : 0),
      // the starter's deduction with a disability benefit (art. 3.78a), asked as on the return: right to a benefit, 800 hours, every
      // year an entrepreneur in the five years before, the years it was given before (LG_r21_2025nl_t_winstao: 3,600, capped at the profit)
      recht_op_arbeidsongeschiktheidsuitkering: y('inkwinstaou'), ten_minste_800_uren: y('inkwinstverluc'), eerder_geen_ondernemer_ao: !y('inkwinstvijfjrgnao'),
      ...(() => { const n = int(str(get('inkwinstaobdrg', '0', who)).replace(/\D/g, '') || 0); return { eerder_startersaftrek_ao: n > 0, eerdere_toepassingen_startersaftrek_ao: n }; })() };
  }
  let own = { ...joint, ...business, ...income(blanco ? 'Blanco' : '') };
  if (has_business && filer_n === 0) own = { ...own, is_ondernemer: false, aantal_ondernemingen: 0, ten_minste_1225_uren: false, grotendeels_onderneming: false, eerder_geen_ondernemer: false, hoogstens_tweemaal_zelfstandigenaftrek: false, winst_tonnage: 0, eliminatie_zeescheepvaart: 0 };   // every business is the partner's
  own = { ...own, ...va_business(blanco ? 'Blanco' : '', own) };
  if (!couple) {
    const single = ['inkpensallaow$', 'inkpensallgeenaow$'].some((k) => picked(k) === 'Ja');
    const married = has_partner && yes('fipgetr') ? { partner_tot: partner_until } : {};   // a spouse during part of the year (art. 8.14a)
    return [person(FILER, born, own, null, null, { aow_voor_alleenstaande: single, ...married }), nobody];
  }
  const born_partner = iso(or(get('pgpartgebd'), '01-01-1980'));   // no birth date given: a working-age default
  const asked = () => ({ ten_minste_1225_uren: yes('wondaftuur', null, 'Partner'), grotendeels_onderneming: yes('wondaftmeer', null, 'Partner'), eerder_geen_ondernemer: !yes('wondaftpergeen', null, 'Partner'), hoogstens_tweemaal_zelfstandigenaftrek: !yes('wondaftzelfmeer', null, 'Partner') });
  let partner_firm = {};
  if (firm_two) {
    const invested = kia_panel_amounts?.length && !blank(get('wkiainvaandpart'));
    partner_firm = { is_ondernemer: true, aantal_ondernemingen: 1, heeft_winstaandeel: law_rule, winstaandeel_samenwerking: law_rule ? share('part') : 0,
      ondernemingsvermogen_begin: cap('wsamenkapboekbpart'), ondernemingsvermogen_einde: cap('wsamenkapsamovpart') + cap('wsamenovkapaandpart'),
      // the partner's own columns (art. 3.8, 3.14, 3.19, 3.20)
      priveonttrekkingen: gcs(['wpontcontbdrgpart', 'wpontoverigpart', 'wpontnatgoedovppart', 'wpontautbijzpart']) - gc('wpstortbdrgpart') + woning_prive('part') + car_part(100 - car_share) + onr_drawn('part'),
      niet_aftrekbare_kosten: gcs(['wnafkostboepart', 'wnafkostovrpart', 'wnafkostovrgedpart']),
      vrijgestelde_baten: gcs(['wvrijwbbospart', 'wvrijwbkwpart', 'wvrijwbovpart']),
      afname_fiscale_reserves: gcs(['wtoeresafegpart', 'wtoeresafegalpart', 'wtoeresafherpart', 'wtoeresafoudpart']),
      toevoeging_fiscale_reserves: gcs(['wtoerestoevegpart', 'wtoerestoevegalpart', 'wtoerestoevherpart', 'wtoerestoevoudpart']),
      ...(invested ? { investeringen: [{ bedrag: gc('wkiainvaandpart') }], kiest_voor_kleinschaligheidsinvesteringsaftrek: true } : {}),
      ...(invested && !blank(get('wkiainvaandaang')) ? { investeringsbedrag_samenwerkingsverband: gc('wkiainvaandaang') + gc('wkiainvaandpart') } : {}),
      ...asked(),
      stakingswinst: closed() ? 0 : total('wstakonrpart', 'wstakimmactpart', 'wstakovactpart', 'wstakvrijforpart', 'wstakdesbijpart', 'wstakvrijovrespart', 'wstakovrespart'),
      eerder_genoten_stakingsaftrek: total('wondaftstaeerderbdrg') };
    // the partner's own carried-over remainders (art. 3.41 lid 1) and desinvestering (art. 3.43)
    partner_firm.restant_investeringsaftrek = sum(kia_nums.filter((n) => kia_book_p.get(n) === 'Nee').map(() => gc('wkiarestvorigpart'))) + sum(eia_nums.filter((n) => eia_book_p.get(n) === 'Nee').map(() => gc('wmiaeiarestvorigpart')));
    partner_firm.desinvesteringsbijtelling = gc('wdestotpart');
    // the partner's share of the tonnage profit and the own elimination (art. 3.22, 3.23)
    if (yes('wondgegzee') && rows('wzeedeelpart').length) {
      partner_firm.winst_tonnage = tonnage_profit('wzeedeelpart');
      partner_firm.eliminatie_zeescheepvaart = !rows('wzeedag').some((d) => _num(d) > 366) ? cents_or0(rows('wzeeelimpart')) : 0;
    }
  }
  if (split_firms) {
    const partner_n = businesses - filer_n;
    partner_firm = { is_ondernemer: partner_n > 0, aantal_ondernemingen: partner_n, heeft_winstaandeel: false, winstaandeel_samenwerking: 0,
      ondernemingsvermogen_begin: equities(['wpasvermboekbeig', 'wpasvermboekbegal', 'wpasvermboekbher', 'wpasvermboekboud'], '2'),
      ondernemingsvermogen_einde: equities(['wpasvermboekeig', 'wpasvermboekegal', 'wpasvermboekher', 'wpasvermboekoud'], '2'),
      priveonttrekkingen: equity('wpontcontbdrgpart', '2'),
      ...asked() };
    // every business the partner's: tonnage profit, its elimination and the exempt profit go with them (CA LG_r25_ca2025_h_inv3: 2,002)
    if (filer_n === 0 && yes('wondgegzee')) Object.assign(partner_firm, { winst_tonnage: tonnage_profit('wzeedeelpart'),
      eliminatie_zeescheepvaart: !rows('wzeedag').some((d) => _num(d) > 366) ? cents_or0(rows('wzeeelimpart')) : 0,
      vrijgestelde_baten: gcs(['wvrijwbbospart', 'wvrijwbkwpart', 'wvrijwbovpart']) });
  }
  // foreign source tax on box 2 dividends follows the chosen split of box 2
  const box2_part = (percent) => joint.buitenlandse_bronnen_box2.map((b2) => Object.fromEntries(Object.entries(b2).map(([k, v]) => [k, round(v * percent / 100)])));
  own = { ...own, buitenlandse_bronnen_box2: box2_part(num(split.box2)) };
  // MIG with a fiscal partner: the benefits of the foreign period stay wholly with the filer
  let maatstaf_los = false;
  if (every('bnblabregbnlper').length && 0 < split.box2 && split.box2 < 100) {
    const _b = zip(every('bnblabregbnlper'), pad(every('bnblabregbtlper'), 0), pad(every('bnblabland'), '')).filter(([n]) => filled(n)).map(([n, b, l]) => [cents(n), home_land(l) && filled(b) ? cents(b) : 0]);
    const _n_nl = sum(_b.map((x) => x[0])), _n_btl = sum(_b.map((x) => x[1]));
    if (_n_nl + _n_btl) { split = { ...split, box2: float((split.box2 * _n_nl + 100 * _n_btl) / (_n_nl + _n_btl)) }; maatstaf_los = true; }
  }
  // paid alimony is also split when the case sets a divide; whole euros, the larger share rounded up (tie: the filer)
  const divided = T(case_.divide); let partner_alim = 0;
  if (divided && !V.some(([k]) => k.startsWith('Partner::') && k.includes('aftalim')) && !C.some(([k]) => k.endsWith('pgaanglandjaar$'))) {
    const al_pct = ratio(case_.divide, 'alim', '*'), al = own.alimentatie_betaald, up = (pct) => -floordiv((0 - al) * pct, 10000) * 100;
    const own_share = like(al_pct, al_pct >= 50 ? up(al_pct) : al - up(100 - al_pct));
    own = { ...own, alimentatie_betaald: own_share };
    partner_alim = like(al_pct, al - own_share);
  }
  // weekend expenses for the disabled are divided the same way
  let weekend_part = {};
  if (divided && (own.weekend_dagen || own.weekend_km)) {
    const wk_pct = ratio(case_.divide, 'weekend', '*');
    weekend_part = { weekend_dagen: own.weekend_dagen, weekend_km: own.weekend_km };
    own = { ...own, aandeel_weekend: wk_pct };
    const wk_total = own.weekend_dagen * 1300 + own.weekend_km * 23, ceil100 = (c) => -floordiv(-c, 100) * 100;
    if (wk_total) {
      const tot_c = ceil100(wk_total) + 0, f_c = wk_pct >= 50 ? ceil100(wk_total * wk_pct / 100) : tot_c - ceil100(wk_total * (100 - wk_pct) / 100);
      own = { ...own, aandeel_weekend: float(f_c * 100 / wk_total * (1 - 1e-9)) };   // a tiny nudge down, so that it does not land a hair above a whole euro
      weekend_part.aandeel_weekend = float((tot_c - f_c) * 100 / wk_total * (1 - 1e-9));
    } else weekend_part.aandeel_weekend = like(wk_pct, 100 - wk_pct);
  }
  // the partner's own share of the home gives a forfait of its own over the partner's period
  let partner_home = {};
  if (own_home && get('onrzaakpereigdeelpart', null, '') !== null && own.woz_waarde && str(get('onrzaakpersitpart', '', '')).includes('hoofdverblijf')) {
    const p_first = T(get('onrzaaksitpartstartdat', null, '')) ? date25(get('onrzaaksitpartstartdat', '01-01', '')) : date(2025, 1, 1);
    const p_last = T(get('onrzaakpereigeindpart', null, '')) && yes('onrzaakpereigjaarpart') && !yes('onrzaakpereigeindebezitpart') ? date25(get('onrzaakpereigeindpart', null, '')) : date(2025, 12, 31);
    partner_home = { woz_waarde: own.woz_waarde, dagen_eigen_woning: Math.max(0, p_last - p_first + 1), eigendomsaandeel: float(toFloat(get('onrzaakpereigdeelpart', 100, '')) / 100) };
  } else if (CA_FORM && !own_home && get('onrzaakpereigdeelpart', null, '') !== null && str(get('onrzaakpersitpart', '', '')).includes('hoofdverblijf')) {   // form CA: the partner's share as own home (LC_r8_p1x)
    const rented = picked('onrzaaktijdvh$') === 'Ja' && get('onrzaaktijvhplatbedrbtl') !== null;
    partner_home = { woz_waarde: cents(or(get('onrzaakwoz', 0), 0)), dagen_eigen_woning: 365, eigendomsaandeel: float(toFloat(get('onrzaakpereigdeelpart', 100, '')) / 100), opbrengst_tijdelijke_verhuur: rented ? cents(get('onrzaaktijvhplatbedrbtl', 0)) : 0 };
  }
  return [person(FILER, born, own, [PARTNER, born_partner], split, { maatstaf_zonder_partner: maatstaf_los }),
    person(PARTNER, born_partner, { ...partner_home, ...weekend_part, ...partner_firm, buitenlandse_bronnen_box2: box2_part(100 - split.box2), ...personal(['Partner']), ...(picked('Partner::inkwerkwajong$') === 'Ja' ? { recht_op_wajong: true } : {}), ...kv_paid[1], ...(T(partner_alim) ? { alimentatie_betaald: partner_alim } : {}), ...(CA_FORM ? non_resident(['Partner'], true) : {}), ...partner_migration(), ...income('Partner'), ...va_business('Partner', {}), ...(has(choices, 'Partner::inkwerkwajong$') ? { recht_op_wajong: choices['Partner::inkwerkwajong$'] === 'Ja' } : {}), kinderen: joint.kinderen_partner, vraagt_werkelijk_rendement: joint.vraagt_werkelijk_rendement }, [FILER, born],
      Object.fromEntries(Object.entries(split).map(([k, v]) => [k, like(v, 100 - v)]))), nobody];
}
