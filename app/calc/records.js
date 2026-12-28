// The calculator's input for a return: facts.js, plus what it leaves out of returns with more than one of something. Same as calc/records.py, function by function.
import { people } from './facts.js';
import { Float, T, ascii, blank, date, floordiv, has, int, isFloat, items, like, mod, num, or, round, rsplit, sorted, str, sum, toFloat, zip } from './py.js';

const number = (v) => { const t = ascii(str(or(v, ''))).replaceAll('.', ''); return /^-?\d+$/.test(t) ? int(t) : 0; };
const YEAR = 2025, LAST = date(YEAR, 12, 31);
const day = (text, dflt) => { const m = ascii(str(or(text, ''))).match(/^(\d{1,2})[-/.](\d{1,2})/); return m ? date(YEAR, int(m[2]), int(m[1])) : dflt; };

// eigenwoningforfait for a whole year (art. 3.112 lid 1 and 5, 2025), in euros
function notional(woz, posted) {
  if (woz > 1330000) return (posted ? 7315 : 4655) + 0.0235 * (woz - 1330000);
  if (posted) return 0.0055 * woz;
  return woz * [[12500, 0], [25000, 0.001], [50000, 0.002], [75000, 0.0025], [1330000, 0.0035]].find(([top]) => woz <= top)[1];
}

// every property with its fields and the situation periods of the filer (0) and, where asked, of the partner (1), in the order of the form
function properties(answers) {
  const out = new Map();
  for (const a of answers) {
    const m = a.id.match(/onroerendezaakinvoerlijst(\d+)_(?:(\w+?)lijst(\d+)_)?(onrzaak\w+)$/);
    if (!m || blank(a.v)) continue;
    const n = int(m[1]); if (!out.has(n)) out.set(n, { periods: [new Map(), new Map()], rent: 0, cost: 0, let: 0 });
    const one = out.get(n), code = m[4].replace(/part$/, ''), part = +(m[4].endsWith('part') && m[4] !== 'onrzaakoudpart');
    if (['onrzaakpersit', 'onrzaakpereind', 'onrzaakperjaar'].includes(code)) { const p = one.periods[part], i = int(m[3] || 1); if (!p.has(i)) p.set(i, {}); p.get(i)[code] = a.v; }
    else if (m[4] === 'onrzaaktijverhpartbedr' || m[4] === 'onrzaaktijvhplatbedr') one.rent += number(a.v);
    else if (m[4] === 'onrzaaktijvhkstbedr') one.cost += number(a.v);
    else if (['onrzaakhuurpachtopbr', 'onrzaakhuurpachtopbrbnl', 'onrzaakhuurpachtopbrbtl'].includes(m[4])) one.let += number(a.v);   // MIG asks the rent per period (probe P13)
    else one[m[4]] = a.v;
  }
  return sorted(out.keys()).map((n) => out.get(n)).filter((h) => h.periods[0].size || h.periods[1].size);
}

// yearly rent or lease that lowers the value (art. 5.20 lid 3), and whether it is a part that cannot be sold apart from the building
function protected_(h, when) {
  const yes = (k) => h[k + when] === 'Ja';
  if (yes('onrzaakverhuur') && yes('onrzaakhuurbes')) {
    const kin = yes('onrzaakhuurbeslin') && !yes('onrzaakhuurbeszak');   // let to family below the market rent: no reduction
    return [kin ? 0 : number(h['onrzaakjrhuur' + when]), !kin && yes('onrzaakhuurbeszelf')];
  }
  if (yes('onrzaakpacht') && yes('onrzaakpachtduur') && yes('onrzaakpachtzak')) return [number(h['onrzaakpachtontv' + when]), yes('onrzaakerfsplits')];
  return [0, false];
}
// the market value that was typed because the table comes out more than 10% too high
const own_value = (h, when) => (h['onrzaakhuurbeswev' + when] === 'Ja' && T(h['onrzaakhuurbeswevbdrg' + when]) ? number(h['onrzaakhuurbeswevbdrg' + when]) : null);
const ground_of = (h, when) => (h.onrzaakerfvrg === 'Ja' ? 17 * number(h['onrzaakerf' + when]) : 0) + (protected_(h, when)[1] ? 20000 : 0);

// value in box 3 of a property at the beginning or the end of the year (art. 5.20)
function let_value(h, worth, when) {
  if (own_value(h, when) !== null) return own_value(h, when);
  const [rent] = protected_(h, when);
  worth -= ground_of(h, when);
  if (rent && worth > 0) worth *= [[1, 0.73], [2, 0.79], [3, 0.84], [4, 0.90], [5, 0.95]].find(([top]) => 100 * rent / worth <= top)?.[1] ?? 1;
  return Math.max(0, worth);
}

// property: more than one, and each has its own days as own home and its own place in box 3 on 1 January (art. 3.111, 3.112, 5.2, 5.20)
function homes(filer, answers, partner = null) {
  const every = properties(answers);
  if (!every.length || (every.length < 2 && every.some((h) => h.onrzaaktbs === 'Ja'))) return;
  const box3 = [], jan1 = date(YEAR, 1, 1); let total = 0, start_value = 0, end_value = 0, let_ = 0;
  const own_partner = !!(partner?.woz_waarde && partner?.dagen_eigen_woning);   // the partner's own share as main home has its forfait in the partner's record already (records.py)
  let canon = 0;   // form MIG: the ground rent of every own home, both periods (records.py)
  const mig = answers.some((a) => a.id.endsWith('pgaangeinddat') && T(a.v));   // form MIG: one yearly canon for both periods in box 3 (records.py)
  // form MIG: an own home abroad counts only for the days of the Dutch period (probe tijdbel, LG_r93_tb_h2: Belgian main home from 1 September,
  // moved out on 30 June, no forfait; the form's 2,994 against our 2,355 came from this home and the posted one below)
  const move = mig ? day(answers.find((a) => a.id.endsWith('pgaangeinddat') && T(a.v)).v, LAST) : null, left = mig && answers.some((a) => a.id.endsWith('pgaangwoonland') && a.v === 'NLD');
  const dutch = (b, e) => !mig ? e - b + 1 : left ? Math.min(e, move) - b + 1 : e - Math.max(b, move + 1) + 1;
  let mig_single = false;
  for (const h of every) {
    if (h.onrzaaktbs === 'Ja' && h.onrzaaktbsheel === 'Ja') continue;   // wholly business capital: no own home and not in box 3 (art. 3.111 lid 1, 5.3 lid 3)
    const abroad = (has(h, 'onrzaakland') ? h.onrzaakland : 'NLD') !== 'NLD';
    const worth = h.onrzaaktbs === 'Ja' ? number(or(h.onrzaaktbsbdrg, h.onrzaaktbswevdeel)) : number(h.onrzaakwoz) || number(h.onrzaakwev);   // partly business capital: only the private part
    for (const part of [0, 1]) {
      if (!h.periods[part].size) continue;
      const t = part ? 'part' : '';
      const yes = (k) => h[k + t] === 'Ja';
      const share = part || yes('onrzaakpereig') ? toFloat(str(or(h['onrzaakpereigdeel' + t], 100)).replaceAll(',', '.')) / 100 : 1;
      const empty = yes('onrzaakverleeg') ? 'plain' : yes('onrzaakuitg') ? 'posted' : yes('onrzaaktoehfd') || (yes('onrzaakvroehfd') && yes('onrzaaktekoop')) ? 'nil' : null;
      const left = ascii(str(or(h['onrzaakdathfd' + t], ''))).match(/^(\d+)[-/.](\d+)[-/.](\d{4})/);   // the ex-partner lives there: own home until two years after the filer left (art. 3.111 lid 4); the partner answers in its own fields (...part)
      const lived = [...h.periods[part].values()].some((p) => str(p.onrzaakpersit ?? '').slice(-1) === '1');   // no date asked: the filer lived there this year and left in 2025 (LX_M17_won_11: own home all year)
      const ex = h['onrzaakoudpart' + t] === 'Ja' && ((left && date(int(left[3]) + 2, int(left[2]), Math.min(28, int(left[1]))) > jan1) || (!left && lived)) ? 'plain' : null;
      const kind = (sit) => ({ 1: 'plain', 2: ex, 3: empty, 4: yes('onrzaakbijhfd') ? 'plain' : null })[str(sit).at(-1)] ?? null;
      const sit_key = part ? 'onrzaaksitpart' : 'onrzaaksitaang';
      let begin = h[sit_key + 'start'] === 'Nee' ? day(h[sit_key + 'startdat'], jan1) : jan1;
      const end = yes('onrzaakpereigjaar') && !yes('onrzaakpereigeindebezit') ? day(h['onrzaakpereigeind' + t], LAST) : LAST;
      const late = begin !== jan1, gone = end !== LAST; let ever_own = false, own_days = 0;
          [...h.periods[part]].sort(([a], [b]) => a - b).forEach(([, p], n) => {
        const sit = kind(p.onrzaakpersit); ever_own = ever_own || !!sit;
        if (n === 0 && !late && !sit) {
          const lease = yes('onrzaakpachtbegin'), base = own_value(h, 'begin');
          box3.push({ woz: round(100 * (base === null ? worth - ground_of(h, 'begin') - (mig && h.onrzaakerfvrg === 'Ja' ? 17 * number(h.onrzaakerfbegin) : 0) : base) * share), jaarhuur: 100 * number(h[lease ? 'onrzaakpachtontvbegin' : 'onrzaakjrhuurbegin']),
            verhuurd: base === null && ((h.onrzaakpachtbegin === 'Ja' && h.onrzaakpachtduurbegin === 'Ja' && h.onrzaakpachtzakbegin === 'Ja') || (h.onrzaakverhuurbegin === 'Ja' && h.onrzaakhuurbesbegin === 'Ja')),
            onzakelijke_huur_gelieerd: h.onrzaakhuurbeslinbegin === 'Ja' && h.onrzaakhuurbeszakbegin !== 'Ja', buitenlands: abroad,
            schuld: abroad ? round(100 * number(h.onrzaakbtlschuld) * share) : 0 });
        }
        const stop = Math.min(day(p.onrzaakpereind, end), end);
        own_days += sit ? Math.max(0, stop - begin + 1) : 0;
        if (sit && sit !== 'nil' && !(part && own_partner)) total += int(notional(worth, sit === 'posted') * share * Math.max(0, abroad ? dutch(begin, stop) : stop - begin + 1) / 365 + 1e-6);
        if (mig && sit && (abroad || sit === 'posted')) mig_single = true;
        begin = stop + 1;
      });
      if (ever_own && h['onrzaakerfvrg' + t] === 'Ja') canon += number(h['onrzaakerfcanbeginbnlper' + t]) + number(h['onrzaakerfcanbeginbtlper' + t]) + number(h['onrzaakerfbegin' + t]);   // yearly amount on top (records.py)
      const after = ['onrzaakwrdeindwoz', 'onrzaakwrdeindwev', 'onrzaakwrdeindwonwev'].map((k) => h[k]).find(T) ?? null;
      // form MIG: a home that is the own home only part of the year is in the actual return for the other days, its change in value
      // by days (probe P13, LM_r5_ph2: own home until 30 June, value 400,000 to 1,200, 184/365 of -398,800 is -201,039)
      const f = mig && ever_own ? 1 - Math.min(own_days, 365) / 365 : 1;
      if ((!ever_own || f > 0) && (after || h.let || gone)) {   // actual return: change in value without the part that an investment added, plus rent
        const first = late ? number(or(h.onrzaakaank, h.onrzaakwrdbeginwev, h.onrzaakwrdbeginwoz)) : let_value(h, worth, 'begin');
        const last = gone ? number(h.onrzaakverk) : after ? let_value(h, number(after), 'eind') : first;
        start_value += first * share * f; end_value += (last - (own_value(h, 'eind') !== null ? 0 : number(h.onrzaakinvwoz) + number(h.onrzaakinvwevbnl))) * share * f;
        let_ += part ? 0 : h.let;
      }
    }
  }
  if (filer.vraagt_werkelijk_rendement) {
    for (const [key, v] of [['beleggingen_1_januari', start_value], ['beleggingen_31_december', end_value], ['ontvangen_rente', let_]]) filer[key] = (filer[key] || 0) + round(100 * v);
    filer.huur_onroerend_werkelijk = (filer.huur_onroerend_werkelijk || 0) + round(100 * let_);   // display only: the rent line of the actual return
  }
  // form MIG: one home that stands empty while its owner is posted abroad (forfait 0.55%, LG_r93_tb_h3: 1,100) or lies abroad goes per period too
  if (every.length < 2 && every[0].periods[0].size < 2 && !mig_single) return;   // one property whose situation changes in the year also goes per period
  // the law engine knows two homes: one home of 400,000 (1,400 a year) for as many days as make the same total
  Object.assign(filer, { onroerende_zaken: box3, woz_waarde: 40000000, dagen_eigen_woning: total * 365 / 1400 + 1e-7, eigendomsaandeel: 1, woz_waarde_tweede: 0, dagen_eigen_woning_tweede: 0,
    forfait_nihil: false, tijdelijk_elders_verblijf: false, opbrengst_tijdelijke_verhuur: 100 * sum(every.map((h) => h.rent)), kosten_tijdelijke_verhuur: 100 * sum(every.map((h) => h.cost)), ...(canon ? { erfpachtcanon: 100 * canon } : {}) });
}

const euros = (every) => (code) => (every.get(code) || []).map((v) => 100 * number(v));
const divide = (case_, key) => { const d = or(case_.divide, {}); return has(d, key) ? d[key] : 50; };
const tell = (id, end) => id.slice(0, id.lastIndexOf(end));   // rsplit(end, 1)[0]

// rare fields that only the last walks filled in
function rest(case_, filer, partner, every, policies) {
  const euro = euros(every), answers = case_.answers, add = (who, key, v) => { who[key] = (who[key] || 0) + v; };
  // annuity premiums paid from the old-age reserve of the business: deducted on top of the annual allowance, and they lower the income for the healthcare contribution
  const reserve = sum([...every.keys()].filter((code) => code.startsWith('afttoelijfomzfor')).map((code) => sum(euro(code))));
  if (reserve && filer.lijfrentepremies) { add(filer, 'lijfrentepremies_uit_stakingswinst', reserve); add(filer, 'stakingswinst_lijfrente_invoer', reserve); add(filer, 'overig_werk_buiten_nederland', -reserve);
    // form CA: the credits keep the labour income before that (probe P3, LG_r91_P3_LC_r2_k10_r: labour credit 358 on 96,423, not 388; with the conversion amounts 0 both 358, LG_r93_P3_omz0)
    if (filer.kortingen_naar_wereldinkomen && !answers.some((a) => a.id.endsWith('pgaangeinddat') && T(a.v))) { add(filer, 'arbeidsinkomen_extra', reserve); add(filer, 'wereldinkomen_extra', reserve); } }   // and the world income (LG_r13_ca2025_17: 43,054, general credit 489)
  // wages inside the turnover of a business of both partners: each has the own part; the healthcare contribution leaves out only the own part
  if (euro('wwvopbloontotaang').some(T) && filer.loon_uit_omzet) filer.overig_werk_buiten_nederland = (filer.overig_werk_buiten_nederland || 0) + filer.loon_uit_omzet - sum(euro('wwvopbloontotaang'));
  // partners for the whole year whose partnership began in 2025: what one of them was taxed for before counts for the couple (art. 4.14a)
  const before = sum(euro('bnblabexclenbegpartditjrbdrg'));
  if (before && filer.schulden_vennootschap) filer.schulden_vennootschap = Math.max(0, filer.schulden_vennootschap - before);
  // study finance that did not become a gift: a couple divides the deduction. The law engine knows no shares, so each person gets the own part plus the threshold of 250
  if (euro('aftstuddeflen3').some(T) && partner.heeft_partner && !T(filer.studiejaren)) {
    let total = 0;
    for (const who of 'ap') {
      const mine = answers.filter((a) => a.who[0] === who && T(a.v)); let years = 0;
      for (const stem of mine.filter((a) => a.id.endsWith('_aftstuddeflen3') && number(a.v)).map((a) => tell(a.id, '_aftstuddeflen3'))) {
        const of = (tail) => { const re = new RegExp(tail + '$'), a = mine.find((x) => x.id.startsWith(stem + '_') && re.test(x.id)); return a ? ascii(str(a.v)) : ''; };
        const dates = ['b', 'e'].map((side) => of('aftstudper3[_~]' + side).match(/^\d+-(\d+)-/));
        const months = dates.every(Boolean) ? mod(int(dates[1][1]) - int(dates[0][1]), 12) + 1 : 12;
        years += Math.min(100 * number(of('aftstuddeflen3')), round((of('aftstudsoort3').endsWith('1') ? 169300 : 244300) * months / 12));
      }
      total += 0 - floordiv(0 - Math.max(0, years - 25000), 100);
    }
    const pct = divide(case_, 'studie'), share = like(pct, -floordiv(-total * pct, 100));
    for (const [who, part] of [[filer, share], [partner, like(pct, total - share)]]) if (T(part)) who.studiejaren = [{ bedrag: like(pct, 100 * part + 25000), hoger_onderwijs: true, maanden: 12 }];
  }
  // personal deductions left over from earlier years: a couple divides them
  const left = filer.restant_persoonsgebonden_aftrek || 0;
  if (left && partner.heeft_partner && !partner.restant_persoonsgebonden_aftrek && every.has('fipnaam')) {
    const pct = divide(case_, 'restant'), mine = like(pct, 100 * -floordiv(-left * pct, 10000));
    filer.restant_persoonsgebonden_aftrek = mine; partner.restant_persoonsgebonden_aftrek = like(pct, left - mine);
  }
  // not insured for any of the schemes: asked per person
  for (const [who, person] of [['a', filer], ['p', partner]]) {
    const none_ = answers.filter((a) => a.who[0] === who && a.v === 'Nee').map((a) => rsplit(a.id)[1]);
    if (none_.includes('aanvgegafwpraow') && none_.includes('aanvgegafwprawbz') && person.heeft_partner) person.premieplichtig = false;
  }
  // what was received for weekend care lowers the costs of both partners
  if (filer.weekend_vergoeding && partner.weekend_dagen) partner.weekend_vergoeding = filer.weekend_vergoeding;
  // interest on a building deposit, actual return
  if (filer.vraagt_werkelijk_rendement) {
    add(filer, 'ontvangen_rente', sum(euro('bouwdepotowrrente')));
    add(filer, 'ontvangen_rente_bank', sum(euro('bouwdepotowrrente')));
    for (const p of policies) {   // capital insurance in box 3: change in value, less the premiums, plus what was paid out
      const counts = p.bnblkapvuitv === 'Ja' ? p.bnblkapvuitvvrij === 'Ja' : p.bnblkapvaov !== 'Ja';
      if (counts && (T(p.bnblkapwreind) || T(p.bnblkapwruitk) || T(p.bnblkapwrtotbetaald))) {
        const first = number(or(p.bnblkapvuitvbedr, p.bnblkapvwaarde)), vals = {};
        for (const [key, v] of [['beleggingen_1_januari', first], ['beleggingen_31_december', T(p.bnblkapwreind) ? number(p.bnblkapwreind) : first], ['aankopen', number(p.bnblkapwrtotbetaald)], ['verkopen', T(p.bnblkapwruitk) ? number(p.bnblkapwruitk) : p.bnblkapvuitk === 'Ja' ? number(p.bnblkapvbedruitk) : 0]]) { add(filer, key, 100 * v); vals[key] = v; }   // the payout: asked again here only when the policy panel has none (LS_r42_a5)
        // display only: the return of this policy, as the form lists it apart from the other kinds of assets
        add(filer, 'rendement_kapitaalverzekering', 100 * (vals.beleggingen_31_december + vals.verkopen - vals.beleggingen_1_januari - vals.aankopen));
      }
    }
  }
  // other work in several countries: every country has its own costs, and whole euros; per person (VA: the partner fills in the
  // same panels, LV_r1_2025nl_couple: both 3 panels, other work the same for both)
  for (const [who, person] of [['a', filer], ['p', partner]]) {
    const jobs = new Map();
    for (const a of answers) {
      const m = a.id.match(/inkovwpan(\d+)_(?:\w+_)?(inkovw\w+)$/);
      if (!m || !T(a.v) || a.who[0] !== who) continue;
      if (!jobs.has(m[1])) jobs.set(m[1], {});
      const j = jobs.get(m[1]), had = has(j, m[2]) ? j[m[2]] : new Float(0);
      j[m[2]] = !/^-?[\d.]+$/.test(ascii(str(a.v))) ? a.v : isFloat(had) ? new Float(had + number(a.v)) : number(a.v);
    }
    const all = [...jobs.values()];
    if (jobs.size > 1 && T(person.werkzaamheden) && all.every((j) => T(j.inkovwink) && !T(j.inkovwbnlper))) {
      const of = (j, c) => num(j[c] ?? 0);
      const whole = all.map((j) => 100 * Math.floor(of(j, 'inkovwink') - sum(['inkovwafvast1', 'inkovwafvast2', 'inkovwafvast3', 'inkovwaf'].map((c) => of(j, c))) - 0.23 * of(j, 'inkovwafvastkm') + 1e-9));   // whole euros down, also below nil (VA LV_r1_2025nl_couple: -3,602.30 is -3,603)
      person.werkzaamheden = [...whole.map((v) => ({ inkomsten: v, kosten: 0, terbeschikkingstelling: false })), ...person.werkzaamheden.filter((w) => w.terbeschikkingstelling)];
      const free = sum(whole.filter((_, i) => all[i].inkovwdabelast === 'Nee' && (all[i].inkovwland ?? 'NLD') !== 'NLD'));
      if (free) {
        add(person, 'vrijgesteld_buitenlands_inkomen', free);
        if (!T(person.lonen) && !T(person.uitkeringen) && free === sum(whole)) person.premieplichtig = false;
      }
    }
    // income as an artist abroad on which that country levied tax: credited in box 1 per country (treaties art. 17, worked out as Bvdb 2001 art. 15 lid 2); a loss there leaves no credit, not a negative one (VA LV_r1_2025nl_single: form 0)
    const taxed = all.filter((j) => j.inkovwart === 'Ja' && T(j.inkovwbb) && T(j.inkovwink) && !T(j.inkovwbnlper) && (j.inkovwland ?? 'NLD') !== 'NLD');
    if (taxed.length && T(person.werkzaamheden)) {
      const of = (j, c) => num(j[c] ?? 0);
      person.buitenlandse_bronnen_box1 = [...(person.buitenlandse_bronnen_box1 || []), ...taxed.map((j) => ({ inkomen: Math.max(0, 100 * int(of(j, 'inkovwink') - sum(['inkovwafvast1', 'inkovwafvast2', 'inkovwafvast3', 'inkovwaf'].map((c) => of(j, c))) - 0.23 * of(j, 'inkovwafvastkm'))), belasting: 100 * int(of(j, 'inkovwbb')) }))];
    }
  }
}

// form CA: a main home abroad whose notional rental value is above the interest on it adds nothing to box 1 (no forfait, no interest, no
// small-debt deduction); the financing costs still count, less the part the form asks as foreign (hypdoelfinkosbtldeel). Probe C6:
// LG_r41_ca2025_h_jr1 (Belgium, 800,000, forfait 2,800 above interest 0: form 0), LG_r93_C6_jr1a (interest 50: 0), LG_r40_ca2025_h_hnl2
// (forfait 1,400 above interest 180; costs 4,750 less 300: -4,450), LG_r93_C6_hnl2a (no costs: 0). A negative saldo was not walked.
function caHomeAbroad(answers, filer) {
  const v = (re) => answers.filter((a) => re.test(a.id) && T(a.v));
  const home = v(/onrzaakpan(\d+)_.*onrzaakpersit$/).find((a) => /hoofdverblijf|PERIODE1$/.test(str(a.text ?? a.v)) || /PERIODE1$/.test(str(a.v)));
  if (!home || !filer.woz_waarde && !(filer.leningen || []).length) return;
  const n = home.id.match(/onrzaakpan(\d+)_/)[1], one = (code) => v(new RegExp(`onrzaakpan${n}_${code}$`))[0]?.v;
  if (str(one('onrzaakland') ?? 'NLD') === 'NLD' || !answers.some((a) => a.id.endsWith('pgaangwoonland') && a.v !== 'NLD') || answers.some((a) => a.id.endsWith('pgaangeinddat') && T(a.v))) return;
  const forfait = notional(number(one('onrzaakwev') ?? one('onrzaakwoz')), false), loans = filer.leningen || [];
  const interest = sum(loans.filter((l) => l.voor_eigen_woning).map((l) => l.rente)) / 100;
  if (forfait - interest < 0) return;
  const costs = sum(loans.map((l) => l.kosten || 0)), abroad = 100 * sum(v(/_hypdoelfinkosbtldeel$/).map((a) => number(a.v)));
  Object.assign(filer, { woz_waarde: 0, dagen_eigen_woning: 0, woz_waarde_tweede: 0, dagen_eigen_woning_tweede: 0 });
  filer.leningen = costs ? [{ schuld: 0, rente: 0, voor_eigen_woning: true, eigenwoningschuld: true, kosten: Math.max(0, costs - abroad) }] : [];
}

export function records(case_, split = null) {
  const out = people(case_, split);
  const every = new Map();
  for (const a of case_.answers || []) { const code = a.id.split('_').at(-1); if (!every.has(code)) every.set(code, []); every.get(code).push(a.v); }
  if (!every.size) return out;
  const euro = euros(every), answers = case_.answers;
  const yes = (code) => (every.get(code) || []).includes('Ja');
  const [filer, partner] = out;
  caHomeAbroad(answers, filer);
  // an insurance taken out before 14 September 1999 without yearly premiums stays in box 1: its value is not counted in box 3 (art. I onderdeel AL Invoeringswet Wet IB 2001)
  const by_policy = new Map();
  for (const a of answers) if (a.id.includes('_bnblkapvpan')) { const [stem, code] = rsplit(a.id); if (!by_policy.has(stem)) by_policy.set(stem, {}); by_policy.get(stem)[code] = a.v; }
  const policies = [...by_policy.values()];
  for (const policy of policies) if (policy.bnblkapv1999 === 'Ja' && policy.bnblkapvjaarl === 'Nee' && T(policy.bnblkapvwaarde)) {
    const value = 100 * number(policy.bnblkapvwaarde);
    for (const who of [filer, partner]) {
      const match = (who.bezittingen || []).find((b) => b.soort === 'kapitaalverzekering' && b.waarde === value);
      if (match) { who.bezittingen = who.bezittingen.filter((b) => b !== match); break; }
    }
  }
  // public transport over more than 90 km on one to three days a week: EUR 0.29 a km for every day travelled, at most 2,609 (art. 3.87 lid 5 b).
  // The engine only knows the yearly table, so the part above the real amount goes in as an allowance.
  for (const [who, person] of [['a', filer], ['p', partner]]) {
    const stems = [...new Set(answers.filter((a) => a.who[0] === who && a.id.endsWith('_inkwerkreiskm') && T(a.v)).map((a) => rsplit(a.id)[0]))];
    for (const [trip, stem] of zip(person.reizen || [], stems)) {
      const days = number(answers.find((a) => a.who[0] === who && a.id === stem + '_inkwerkreisdjaar' && T(a.v))?.v);
      if (trip.afstand > 90 && trip.dagen_per_week < 4 && days) Object.assign(trip, { dagen_per_week: 5, vergoeding: trip.vergoeding + 260900 - Math.min(260900, 29 * trip.afstand * days) });
    }
  }
  // gifts to a cultural organisation count for 125% (art. 6.39a); the form reads this from its register, these names from the recordings are in it as cultural
  const names = answers.filter((a) => /_(aftgiftnaamanbi|aftgifttot)$/.test(a.id) && T(a.v)).map((a) => a.v);
  const cultural = new Set(names.slice(0, -1).map((v, i) => [v, names[i + 1]]).filter(([v]) => /^(?:STICHTING RIJKSMUSEUM MUIDERSLOT|STICHTING HAAGS HISTORISCH MUSEUM|ALEXANDER STICHTING VOOR RUSSISCH)/.test(str(v))).map(([, v]) => 100 * number(v)));
  for (const gift of [...(filer.giften || []), ...(partner.giften || [])]) if (cultural.has(gift.bedrag) && !gift.periodiek) gift.cultureel = true;
  // separate returns: the filer fills in what the partner earned, because thresholds and some tax credits depend on it
  const told = Object.fromEntries(['dremploon', 'drempbtl', 'dremppens', 'dremppensbtl', 'drempwinst', 'drempovw', 'dremptbs', 'drempperu', 'drempalim', 'drempkapvz', 'dremptrgink', 'drempreis', 'drempinkvz', 'verzip'].map((code) => [code, sum((every.get('aanvgegink' + code) || []).map(number))]));
  if (yes('aanvgeginkdremp') && !T(partner.lonen)) {
    let income = told.verzip || sum(items(told).filter(([k]) => k !== 'drempreis' && k !== 'drempinkvz').map(([, v]) => v)) - told.drempreis - told.drempinkvz;
    if (yes('aanvgeginkhoger')) income = Math.max(income, sum((filer.lonen || []).map((w) => w.bedrag)) / 100 + (filer.belastbare_winst || 0) / 100 + 1);   // "more than you": any higher amount gives the same credits
    if (income > 0) partner.lonen = [{ bedrag: round(100 * income), ingehouden: 0, arbeidskorting: 0 }];
  }
  rest(case_, filer, partner, every, policies);
  // wage tax on wages inside the turnover: the partner's is withheld from the partner
  const held = sum(euro('wwvopbtotpart'));
  if (held) partner.lonen = [...(partner.lonen || []), { bedrag: 0, ingehouden: held, arbeidskorting: 0 }];
  // and the filer's own part is withheld from the filer when the filer's wage line did not take it already (CA LG_r92_C5_r: 30 and 150, both credited)
  const own = sum(euro('wwvopbtotaang'));
  if (own && held && !filer.loon_uit_omzet) filer.lonen = [...(filer.lonen || []), { bedrag: 0, ingehouden: own, arbeidskorting: 0 }];
  // gambling tax withheld from prizes that belong to the business
  for (const [who, share] of [[filer, 'aang'], [partner, 'part']]) who.kansspelbelasting = (who.kansspelbelasting || 0) + sum(euro('wwvbgewovactbdrg' + share));
  // debts to the own companies (art. 4.14a): the debts to all companies together, less the home loans among them
  const owed = euro('bnblabexclenschuldaang');
  if (owed.length > 1 && yes('bnblabexclenaangpartschuld')) filer.schulden_vennootschap = Math.max(0, sum(owed) + (every.has('fipnaam') ? sum(euro('bnblabexclenschuldpart')) : 0) - sum(euro('bnblabexclenschuldews')));
  // foreign tax on dividends of the own company: split like the dividend, counts up to 15% of the dividend (art. 19 lid 3 with art. 15 lid 3); the form credits all, we follow the law
  const typed = euro('bnblabbuitbel'), mine_pct = has(filer, 'aandeel_box2') ? filer.aandeel_box2 : 100;
  for (const [who, part] of [[filer, mine_pct], [partner, 100 - mine_pct]]) for (const [source, tax] of zip(who.buitenlandse_bronnen_box2 || [], typed)) if (source.dividend) source.belasting = Math.min(round(tax * part / 100), floordiv(source.dividend * 15, 100));
  homes(filer, answers, partner);
  // a business of both partners: each has the own share of an energy or environmental investment (art. 3.42 and 3.42a)
  const mine = euro('wmiaeiainvaandaang'), theirs = euro('wmiaeiainvaandpart'), kinds = every.get('wmiaeiakeuze') || [];
  if (mine.length && theirs.length && kinds.map(str).join('').includes('SOORTINVESTERING')) {
    const now = every.get('wmiaeiaboekj') || [], letters = every.get('wmiaeiaelbmc') || [];
    for (const [who, shares] of [[filer, mine], [partner, theirs]]) for (const [key, kind] of [['energie_investeringen', 'SOORTINVESTERING1'], ['milieu_investeringen', 'SOORTINVESTERING2']]) {
      const rows = shares.map((b, i) => [i, b]).filter(([i]) => i < kinds.length && kinds[i] === kind && now[i] !== 'Nee');
      if (rows.length) who[key] = rows.map(([i, b]) => ({ bedrag: b, ...(kind.endsWith('2') ? { letter: i < letters.length ? str(letters[i]) : '' } : {}) }));
    }
  }
  return out;
}
