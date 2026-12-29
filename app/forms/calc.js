// The calculation of the other forms, on top of the calculation of the income tax return (app/calc/, not changed here).
// prepare(form, answers, calc) gives what calc() of app/calc/once.js takes: {answers, split}.
// VA: the request for a provisional assessment asks no withheld wage tax; the form works it out itself per wage, pension and
// benefit and subtracts it. We do the same with the same engine (wageTax below). The amounts of 2026 and 2027 come from the laws
// of the form's year (FORMS[form].laws, build/va_laws.mjs); the dates move back to 2025. Checked against the walks:
// test/forms_calc.mjs. Still different on 2026-12-24 (README, "Other forms"): the business screens of the request, some
// deductions of the "all yes" walks (income provisions, alimony, care costs threshold), a partner who only pays because of
// the other's income, and VA BTL as a whole (it needs the rules for non-residents of the CA work below).
// CA (163 of 201 walks, calculation on): the non-resident rules are in the engine (NOT_RESIDENT_ALL_YEAR in app/calc/facts.js); still open: see README.
// MIG (357 of 448 walks, 2026-12-24): the collective income over the part of the year in and out of the Netherlands, many small gaps.
// These need the engine (app/calc/, app/engine/, owned by the IH calculation work): listed for that work, not changed here.
import { FORMS } from '../forms.js';
const BORN = { a: 'aangeverinvoer_pgaanggebd', p: 'partnerinvoer_pgpartgebd' };
// A couple's figures at the even split, without the search for the cheapest one (app/calc/once.js): for the steps below that read only
// the profit, the entrepreneur's deduction or the travel deduction of a person. Those come before the joint items a couple divides
// (art. 2.17 Wet IB 2001: own home, box 2, box 3, personal deductions, dividend tax), so every split gives the same figure; the search
// made each such step take seconds for a couple (checked on every recorded walk, 2026-12-29: no result changed).
const EVEN = {};
const CREDITS = ['algemene_heffingskorting', 'arbeidskorting', 'ouderenkorting', 'alleenstaande_ouderenkorting', 'jonggehandicaptenkorting'];
const amount = (v) => Number(String(v ?? '').replace(/\./g, '')) || 0;
// VA: every income with Dutch wage tax (a wage in the Netherlands, a Dutch pension, annuity or benefit) and the field of the
// return that holds its withheld tax. Read from the walks (the form's "Ingehouden loonheffing" per row, test/forms_calc.mjs):
// - below the state pension age the form pools the first wage and every Dutch benefit: the tax and premium on the total
//   (wage without tips), minus the general, elderly and young-disabled credits, shared out by amount; the labour credit
//   on that total only over the rows that are work (wages, a Ziektewet benefit with a contract or voluntary insurance);
//   a second and third wage are taxed on their own without credits;
// - at the state pension age every row is taxed on its own, the first one with the credits.
const LH_ROWS = [[/^(inkomstenuitwerkinvoer_looninvoerlijst)(\d+)_inkwerknlloon$/, () => 'inkwerknlloonh'],
  [/^(pensioenenenandereuitkeringeninvoer_inkpenspanlijst)(\d+)_inkpens(pens|lijf|puitk|arb)ink$/, (k) => ({ pens: 'inkpenspenslh', lijf: 'inkpenslijfinklh', puitk: 'inkpenspuitklh', arb: 'inkpensarblh' })[k]]];
const WAGE = (x) => [{ who: 'a', id: 'inkomstenuitwerkinvoer_looninvoerlijst1_inkwerksoort', type: 'select', v: 'SOORTINKOMSTEN1', text: 'Loon binnen Nederland' },
  { who: 'a', id: 'inkomstenuitwerkinvoer_looninvoerlijst1_inkwerknlloon', type: 'amount', v: String(x), text: null }];
// the part of the year a non-resident lived in Belgium: the whole year, nothing, or up to the end date asked when the country changed
const belgiumPart = (answers, who) => { const v = (k) => answers.find((a) => a.id.endsWith('_' + k))?.v;
  const land = who === 'p' ? v('fipwoonland') : v('pgaangwoonland'); if (!land) return 1;
  if (who === 'p' || v('pgaanglandjaar') !== 'Nee') return land === 'BEL' ? 1 : 0;
  const end = yday(v('pgaangeinddat')); if (!end) return land === 'BEL' ? 1 : 0;
  const first = land === 'BEL' ? end : 0, second = v('pgaangtweedewoonl') === 'BEL' ? 365 - end : 0; return (first + second) / 365; };
export function wageTax(answers, calc, year = 2025, resident = false) {
  const out = [...answers], born = (w) => answers.find((a) => a.id === BORN[w] || (w === 'a' && a.id.endsWith('_pgaanggebd')))?.v, rows = {};
  for (const a of answers) for (const [re, lh] of LH_ROWS) { const m = a.id.match(re); if (!m || !amount(a.v)) continue; const who = a.who[0], pre = m[1] + m[2] + '_', val = (k) => answers.find((x) => x.who[0] === who && x.id === pre + k)?.v;
    if (m[3] && (val('inkpensland') || 'NLD') !== 'NLD') continue;   // a foreign pension or benefit has no Dutch wage tax
    const work = !m[3] || (val('inkpenssoort') === 'SOORTPENSIOENENANDEREUITKERINGEN9' && (val('inkpensuitkvrijw') === 'Ja' || val('inkpensuitkzwcontr') === 'Ja'));
    // a bought-out annuity the form withholds nothing on: one from before 16 October 1990 without a later premium increase,
    // and one above the threshold it asks (lijfvrg) when not bought out during disability
    const free = m[3] === 'lijf' && val('inkpenslijfafk') === 'Ja' && ((val('inkpenslijfafk1992a') === 'Ja' && val('inkpenslijfafk1992b') === 'Ja' && val('inkpenslijfafk1992c') === 'Nee') || (val('inkpenslijfvrg') === 'Ja' && val('inkpenslijfarbongesch') === 'Nee'));
    (rows[who] ||= []).push({ who: a.who, id: pre + lh(m[3]), amt: amount(a.v), wage: !m[3], work, free }); }
  let whole = null; try { whole = calc({ answers, split: null }).people; } catch { /* the pooled tax then counts every premium */ }
  for (const [who, list] of Object.entries(rows)) { const b = born(who); if (!b) continue;
    // what the tax on the income alone still depends on: young disabled (asked, or a Wajong benefit), the premium periods asked (not the amounts),
    // and not being insured at all (the engine finds that from the whole request: no premium in its result)
    const own = answers.filter((x) => x.who[0] === who && /_inkwerkwajong$|^afwijkendpremieinkomeninvoer_aanvgegafwpr(aow|awbz)(per_[be])?$/.test(x.id)).map((x) => ({ ...x, who: 'a' }));
    if (answers.some((x) => x.who[0] === who && x.v === 'SOORTPENSIOENENANDEREUITKERINGEN10' && /_inkpenssoort$/.test(x.id))) own.push({ who: 'a', id: 'inkomstenuitwerkinvoer_inkwerkwajong', type: 'radio', v: 'Ja', text: null });
    // VA BTL: not insured answered (pgaangpremiepl / fippremiepl Nee) counts too when the return has no tax to show it (probe V12,
    // LG_r50_2027btl_h_nqp: United Kingdom, pension 1,200 exempt, estimate 98 = 8.19%, no premium)
    const noPrem = !resident && answers.some((x) => x.who[0] === 'a' && x.id.endsWith(who === 'p' ? '_fippremiepl' : '_pgaangpremiepl') && x.v === 'Nee');
    const g0 = whole?.[who]; if (g0 && ((g0.inkomstenbelasting > 0 && Math.abs((g0.gecombineerde_inkomensheffing || 0) - g0.inkomstenbelasting) < 1) || noPrem))
      own.push(...['praow', 'prawbz'].map((k) => ({ who: 'a', id: 'afwijkendpremieinkomeninvoer_aanvgegafw' + k, type: 'radio', v: 'Nee', text: null })));
    const run = (x) => { try { return calc({ answers: [{ who: 'a', id: BORN.a, type: 'text', v: b, text: null }, ...own, ...WAGE(x)], split: null }).people.a; } catch { return null; } };
    // the young disabled credit is no part of the wage tax credit; only UWV gives it on a Wajong benefit (VA BTL LG_r1_2025btl_02: wage 46,200 with Wajong asked, 3,888 not 3,680)
    // and not for someone not insured for national insurance (VA BTL LV_r2_2025btl_pens: 22,666 not 22,545; LG_r5_2027btl_10)
    const uninsured = g0 && ((g0.inkomstenbelasting > 0 && Math.abs((g0.gecombineerde_inkomensheffing || 0) - g0.inkomstenbelasting) < 1) || noPrem);
    // VA NL: a resident who says to have a right to Wajong (inkwerkwajong Ja) gets the young disabled credit in the wage tax too
    // (LV_r1_2025nl_single: 7,826 on the first wage, 909 less than without it); the BTL form does not give it there
    const uwv = !uninsured && (answers.some((x) => x.who[0] === who && x.v === 'SOORTPENSIOENENANDEREUITKERINGEN10' && /_inkpenssoort$/.test(x.id))
      || (resident && answers.some((x) => x.who[0] === who && /_inkwerkwajong$/.test(x.id) && x.v === 'Ja')));
    // VA BTL: who is insured and says to have a right to Wajong gets the premium part of the young disabled credit in the wage tax
    // (LV_r1_2025btl_single: first wage 8,033, that is 909 x 27.65 / 35.82 = 702 less; not insured: nothing, LG_r1_2025btl_02)
    const btlWajong = !resident && !uwv && !uninsured && answers.some((x) => x.who[0] === who && /_inkwerkwajong$/.test(x.id) && x.v === 'Ja');
    const premPart = (g) => { const p = (g.heffingspercentage_aow || 0) + (g.percentage_anw || 0) + (g.percentage_wlz || 0), t = p + (g.tarief_eerste_schijf || 0); return t ? (g.jonggehandicaptenkorting || 0) * p / t : 0; };
    // VA BTL: the general credit in the wage tax only for the part of the year lived in Belgium (LG_r23_2025btl_t_cyp, t_vk: Cyprus and
    // the United Kingdom, none, 425 more wage tax; t_landjaar: Belgium until 30 June, then Germany, half of it)
    // VA BTL: living in Suriname the whole year, the wage tax has the general credit and no labour credit, as the return does
    // (LG_r52_2025btl_h_sunar: 5,598 less 461 is 5,137; 2026 4,961; 2027 4,855; filer and partner both)
    const sur = !resident && answers.find((a) => a.id.endsWith(who === 'p' ? '_fipwoonland' : '_pgaangwoonland'))?.v === 'SUR' && (who === 'p' || answers.find((a) => a.id.endsWith('_pgaanglandjaar'))?.v !== 'Nee');
    const inBel = resident || sur ? 1 : belgiumPart(answers, who);
    const credits = (g, work) => CREDITS.reduce((t, k) => t + ((k === 'arbeidskorting' && !work) || (k === 'jonggehandicaptenkorting' && !uwv) || (k === 'ouderenkorting' && uninsured) ? 0 : (g[k] || 0) * (k === 'algemene_heffingskorting' ? inBel : 1)), 0) + (btlWajong ? premPart(g) : 0);
    const put = (r, v) => out.push({ who: r.who, id: r.id, type: 'amount', v: String(Math.max(0, Math.floor(v + 1e-6))), text: null });
    const aow = +b.slice(-4) <= year - 67;
    // "2 banen of uitkeringen tegelijk" answered Nee: the jobs follow each other, so every wage goes into the pool (VA BTL LG_r4_2025btl_05: 11,733 each)
    const oneAtATime = answers.some((x) => x.who[0] === who && /_inkwerkdubbloonvraag$/.test(x.id) && x.v === 'Nee');
    const firstWage = list.find((r) => r.wage), pool = aow ? [] : list.filter((r) => !r.wage || r === firstWage || (oneAtATime && r.wage));
    const taxed = pool.filter((r) => !r.free), X = taxed.reduce((t, r) => t + r.amt, 0), g = X ? run(X) : null;
    for (const r of pool) put(r, r.free || !g ? 0 : r.amt / X * ((g.gecombineerde_inkomensheffing || 0) - credits(g, false)) - (r.work && !sur ? r.amt / X * (g.arbeidskorting || 0) : 0));
    list.filter((r) => !pool.includes(r)).forEach((r, i) => { const g = r.free ? null : run(r.amt); put(r, g ? (g.gecombineerde_inkomensheffing || 0) - (i === 0 && aow ? credits(g, r.work && !sur) : 0) : 0); }); }
  return out; }
// the request asks the country of residence of everyone; the return of a resident does not, and the engine reads the answer as living abroad
const resident = (answers) => answers.filter((a) => !(a.id.endsWith('_pgaangwoonland') && a.v === 'NLD'));
// the same choice with the wording of the return, which the engine reads ("Te ontvangen" on the request is "Ontvangen" on the return)
const WORDS = { aanvgegvaibricht: { VOORLOPIGEAANSLAGIBRICHTING1: 'Ontvangen', VOORLOPIGEAANSLAGIBRICHTING2: 'Betaald' } };
const reword = (answers) => answers.map((a) => { const w = WORDS[a.id.split('_').pop()]?.[a.v]; return w ? { ...a, text: w } : a; });
// VA: a payment "without wage tax" that is a government contribution to the own home (ovpuovew Ja) is no income on the request,
// and the tax withheld by an international organisation it asks is not subtracted (no line under "Ingehouden loonheffing")
// (its costs, ovpuafko, go with it: VA BTL LG_r1_2025btl_06, no -1,200 in box 1, world income 49,800)
const homeAid = (answers) => { const out = new Set(answers.filter((a) => /_inkpensovpuovew$/.test(a.id) && a.v === 'Ja').flatMap((a) => ['ovpuink', 'ovpuafko'].map((k) => a.who[0] + a.id.replace(/ovpuovew$/, k))));
  return answers.filter((a) => !out.has(a.who[0] + a.id) && !/_inkwerkintorgloonh$/.test(a.id)); };
// VA: the request asks the split of the joint items itself, as amounts for each partner (verdeel<item>aang / part); the engine takes a share in percent
const SHARE = { ew: 'eigen_woning', box2: 'box2', box3: 'box3', divb: 'dividendbelasting', zorg: 'zorgkosten', gift: 'giften', alim: 'alimentatie', stud: 'studie', afvo: 'restant', geha: 'weekend' };
function share(answers) { const got = {};
  for (const [k, key] of Object.entries(SHARE)) { const v = (s) => answers.find((a) => a.id.endsWith('_verdeel' + k + s)); const a = v('aang'), p = v('part'); if (!a && !p) continue;
    const x = amount(a?.v), y = amount(p?.v); got[key] = x + y ? 100 * x / (x + y) : 50; }
  return Object.keys(got).length ? got : null; }
// VA of a later year: the engine has the rules of 2025 (with the amounts of the form's year, FORMS[form].laws), so every date
// moves back to 2025 by whole years; ages and parts of the year stay the same (29 February becomes 28 February)
const back = (answers, years) => !years ? answers : answers.map((a) => { const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(a.v || ''); if (!m) return a;
  const d = m[1] === '29' && m[2] === '02' ? '28' : m[1]; return { ...a, v: `${d}-${m[2]}-${+m[3] - years}` }; });
// VA (BTL): the part of a wage not taxed in the Netherlands, asked per wage; the engine only adds these up and cannot read them
// from a second or third wage row (they become numbered rows there), so the total goes on the first row
const NOT_TAXED = /^(.*(?:looninvoerlijst|inkovwpan))(\d+)_(inkwerknlnietbelast|inkovwnlnietbelast)$/;
const gaps = (answers) => { const sum = new Map(), out = [];
  for (const a of answers) { const m = NOT_TAXED.exec(a.id); if (!m) { out.push(a); continue; } const k = a.who + '|' + m[1] + '1_' + m[3]; if (!sum.has(k)) sum.set(k, { ...a, id: m[1] + '1_' + m[3], v: 0 }); sum.get(k).v += amount(a.v); }
  return [...out, ...[...sum.values()].map((a) => ({ ...a, v: String(a.v) }))]; };
// VA asks the letting or lease of a property once (onrzaakverhuur, huurbes, jrhuur, pacht, ...); the return asks it at the start
// of the year with the suffix "begin", which the facts read for the empty-value ratio (art. 5.20 lid 3, Uitv.besl. art. 17a;
// LG_r21_2025nl_t_verh: 300,000 less 20,000 for part of a building, rent 4.3%, 95%: 266,000; t_pacht: 79%, 221,200). The facts
// of a whole-year row do not take the 20,000 off a part that cannot be sold apart (art. 17a lid 4; records.js does), so it goes here.
const LET = /_onrzaak(verhuur|huurbes|huurbeszelf|huurbeszak|huurbeslin|jrhuur|pacht|pachtduur|pachtzak|pachtontv|erfsplits)$/;
const letBegin = (answers) => { if (answers.some((a) => /_onrzaak(verhuur|pacht)begin$/.test(a.id))) return answers;
  const row = (a) => { const m = ROW.exec(a.id); return m && a.who + '|' + m[1]; }, v = (r, k) => answers.find((a) => row(a) === r && a.id.endsWith('_onrzaak' + k))?.v;
  // VA 2027 asks first whether the tenant is related (huurbeslin, pachtlin); not related means no question on a market rent, which
  // the facts would read as a rent below market (LG_r21_2027btl_t_verh: 342,000, LG_r21_2027nl_t_pacht)
  const market = [...new Set(answers.map(row).filter(Boolean))].flatMap((r) => [['huurbeslin', 'huurbeszak'], ['pachtlin', 'pachtzak']].filter(([q, z]) => v(r, q) === 'Nee' && v(r, z) === undefined)
    .map(([q, z]) => { const a = answers.find((x) => row(x) === r && x.id.endsWith('_onrzaak' + q)); return { ...a, id: a.id.replace(/[a-z]+$/, 'onrzaak' + z + 'begin'), v: 'Ja', text: null }; }));
  // VA 2025 and 2026 do not ask whether the tenant is related; a rent below the market (huurbeszak Nee) then gives no reduction, the
  // value less the 20,000 of a part not sold apart counts in full, as on form CA (LG_r23_2025nl_t_verh2: 280,000, not 73% of it)
  for (const r of new Set(answers.map(row).filter(Boolean))) if (v(r, 'huurbes') === 'Ja' && v(r, 'huurbeslin') === undefined && v(r, 'huurbeszak') === 'Nee') {
    const a = answers.find((x) => row(x) === r && x.id.endsWith('_onrzaakhuurbeszak')); market.push({ ...a, id: a.id.replace(/[a-z]+$/, 'onrzaakhuurbeslinbegin'), type: 'radio', v: 'Ja', text: null }); }
  const ok = (r) => v(r, 'pachtzak') === 'Ja' || v(r, 'pachtlin') === 'Nee';
  const part = (r) => (v(r, 'verhuur') === 'Ja' && v(r, 'huurbes') === 'Ja' && !(v(r, 'huurbeslin') === 'Ja' && v(r, 'huurbeszak') !== 'Ja') && v(r, 'huurbeszelf') === 'Ja')
    || (v(r, 'verhuur') !== 'Ja' && v(r, 'pacht') === 'Ja' && v(r, 'pachtduur') === 'Ja' && (ok(r) || v(r, 'pachtlin') === undefined) && v(r, 'erfsplits') === 'Ja');   // VA 2025, 2026: also a lease not at arm's length (LG_r23_2025nl_t_pacht2: 280,000)
  return [...answers.map((a) => LET.test(a.id) ? { ...a, id: a.id + 'begin' } : /_onrzaakwoz$/.test(a.id) && row(a) && part(row(a)) ? { ...a, v: String(Math.max(0, amount(a.v) - 20000)) } : a), ...market]; };
// VA: a wage of an embassy or consulate is asked as inkwerkambassadeloon under its own wording; the return calls it a wage line
// inkwerkbtlloon of "Loon van ambassades en consulaten", which the facts exempt unless taxed (inkwerkbelast), a question the request
// does not ask: the form taxes it in full in box 1, without withheld wage tax (LG_r21_2025nl_t_amb: 30,000, 2,475 to pay)
const embassy = (answers) => !answers.some((a) => /_inkwerkambassadeloon$/.test(a.id)) ? answers : answers.flatMap((a) => /_inkwerkambassadeloon$/.test(a.id)
  ? [{ ...a, id: a.id.replace(/ambassadeloon$/, 'btlloon') }, { ...a, id: a.id.replace(/ambassadeloon$/, 'belast'), type: 'radio', v: 'Ja', text: null }]
  : /_inkwerksoort$/.test(a.id) && a.v === 'SOORTINKOMSTEN4' ? [{ ...a, text: 'Loon van ambassades en consulaten' }] : [a]);
// VA: a starter with an S&O statement chooses the S&O deduction itself (inkwinstspeurtype: SPEURTYPE1 the plain 15,738, SPEURTYPE2
// with the starter's increase); the facts give the increase to every starter unless S&O was claimed more than twice before
// (wondaftsomeer of the return), so the plain choice says that (LG_r21_2025nl_t_winst: winst -15,480, not -22,355)
const speurType = (answers) => [...answers, ...answers.filter((a) => /_inkwinstspeurtype$/.test(a.id) && a.v === 'SPEURTYPE1').map((a) => ({ who: a.who, id: 'ondernemersaftrek_wondaftsomeer', type: 'radio', v: 'Ja', text: null }))];
// VA: profit as co-entitled or lender (inkwinstsoort WINSTONDERNEMER2, one amount inkwinstmdgbdrg per row) is profit from a business
// without the entrepreneur's deductions and the MKB exemption (art. 3.3, 3.79a). The engine knows profit only as an entrepreneur's,
// so each row goes in as a row of other work with the same amount and country: box 1, labour income, premium base and, abroad,
// the same treatment (LG_r21_2025nl_t_mdg: 3 x 5,000, "Winst uit onderneming" 15,000)
const MDG = /^(winstinvoer_winstuitonderneminginvoerlijst)(\d+)_/;
const coEntitled = (answers) => { const rows = new Map(); for (const a of answers) { const m = MDG.exec(a.id); if (m) { const k = a.who + '|' + m[2]; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(a); } }
  const mdg = [...rows].filter(([, l]) => l.some((a) => a.id.endsWith('_inkwinstsoort') && a.v === 'WINSTONDERNEMER2') && l.some((a) => a.id.endsWith('_inkwinstmdgbdrg') && amount(a.v))); if (!mdg.length) return answers;
  const drop = new Set(mdg.map(([k]) => k)), top = new Map();
  for (const a of answers) { const m = /^inkomstenoverigwerkinvoer_inkovwpan(\d+)_/.exec(a.id); if (m) top.set(a.who, Math.max(top.get(a.who) || 0, +m[1])); }
  const add = mdg.flatMap(([k, l]) => { const who = k.split('|')[0], n = (top.get(who) || 0) + 1; top.set(who, n); const v = (s) => l.find((a) => a.id.endsWith('_' + s))?.v, p = `inkomstenoverigwerkinvoer_inkovwpan${n}_`;
    return [{ who, id: p + 'inkovwland', type: 'select', v: v('inkwinstland') || 'NLD', text: l.find((a) => a.id.endsWith('_inkwinstland'))?.text ?? null }, { who, id: p + 'inkovwinkregel1_inkovwink', type: 'amount', v: v('inkwinstmdgbdrg'), text: null }]; });
  // the rows left keep their numbers in order (the facts count them); the co-entitled rows go
  const left = new Map(); for (const k of [...rows.keys()].filter((k) => !drop.has(k)).sort((x, y) => +x.split('|')[1] - +y.split('|')[1])) { const w = k.split('|')[0]; left.set(w, (left.get(w) || 0) + 1); left.set(k, left.get(w)); }
  // the total per person goes along: it is no labour income (app/calc/facts.js va_business, winst_medegerechtigde)
  const sums = new Map(); for (const [k, l] of mdg) { const w = k.split('|')[0]; sums.set(w, (sums.get(w) || 0) + amount(l.find((a) => a.id.endsWith('_inkwinstmdgbdrg'))?.v)); }
  add.push(...[...sums].map(([who, v]) => ({ who, id: 'vawinstmdginvoer_inkwinstmdgtotaal', type: 'amount', v: String(v), text: null })));
  return [...answers.filter((a) => { const m = MDG.exec(a.id); return !m || !drop.has(a.who + '|' + m[2]); }).map((a) => { const m = MDG.exec(a.id); return m ? { ...a, id: a.id.replace(MDG, `$1${left.get(a.who + '|' + m[2])}_`) } : a; }), ...add]; };
// VA asks "Betaalt u erfpacht?" as onrzaakerf, the return as onrzaakerfvrg (VA BTL LG_r1_2025btl_02: ground rent 1,200 deducted)
const groundRent = (answers) => answers.some((a) => /_onrzaakerfvrg$/.test(a.id)) ? answers : answers.map((a) => /_onrzaakerf$/.test(a.id) ? { ...a, id: a.id + 'vrg' } : a);
// VA: a property partly made available to an own company (onrzaaktbs Ja, not wholly) asks the part of the WOZ value that is no
// business capital (onrzaaktbsbdrg); outside the main home that part is what box 3 holds (LG_r8_2027nl_22: 150,000 of 400,000)
const tbsPart = (answers) => { const part = new Map(); for (const a of answers) { const m = /_onroerendezaakinvoerlijst(\d+)_onrzaaktbsbdrg$/.exec(a.id); if (m && amount(a.v)) part.set(a.who + '|' + m[1], a.v); }
  if (!part.size) return answers; const row = (a) => { const m = /_onroerendezaakinvoerlijst(\d+)_/.exec(a.id); return m && a.who + '|' + m[1]; };
  const v = (r, k) => answers.find((a) => row(a) === r && a.id.endsWith('_' + k))?.v, main = (r) => answers.some((a) => row(a) === r && /_onrzaakpersit(part)?$/.test(a.id) && a.v === 'SOORTENSITUATIEONROERENDEZAAKPERIODE1');
  return answers.map((a) => { const r = row(a); return r && part.has(r) && /_onrzaak(woz|wev)$/.test(a.id) && v(r, 'onrzaaktbs') === 'Ja' && v(r, 'onrzaaktbsheel') === 'Nee' && !main(r) ? { ...a, v: part.get(r) } : a; }); };
// VA: property bought during the year (not owned on 1 January, onrzaaksitaangstart Nee) and not the main home is not in box 3,
// which counts what one has on 1 January; the form leaves it out (the engine does this only for form CA), so the row goes
const ROW = /_onroerendezaakinvoerlijst(\d+)_/;
const bought = (answers) => { const rows = new Map();
  for (const a of answers) { const m = ROW.exec(a.id); if (m) { const n = +m[1]; if (!rows.has(n)) rows.set(n, []); rows.get(n).push(a); } }
  const drop = new Set([...rows].filter(([, l]) => { const v = (k) => l.find((a) => a.id.endsWith('_' + k))?.v;
    if (v('onrzaaktbs') === 'Ja' && v('onrzaaktbsheel') === 'Ja' && v('onrzaaktbsheeljaar') === 'Ja') return true;   // wholly made available to an own company all year: box 1 only, the rows after it move up (VA BTL LG_r1_2025btl_02)
    // a building plot or home being built meant as the future main home: out of box 3 (LG_r5_2027nl_20: 300,000 of 540,000). Its ground rent
    // and the plot's own question go out of the list for the facts, which deduct that ground rent in box 1 (-1,200, art. 3.111 lid 3)
    if (v('onrzaaktoehfd2') === 'Ja') return true;
    return v('onrzaaksitaangstart') === 'Nee' && v('onrzaaksitpartstart') !== 'Ja' && !l.some((a) => /_onrzaakpersit(part)?$/.test(a.id) && a.v === 'SOORTENSITUATIEONROERENDEZAAKPERIODE1'); }).map(([n]) => n));
  if (!drop.size) return answers; const keep = [...rows.keys()].filter((n) => !drop.has(n)).sort((x, y) => x - y), to = new Map(keep.map((n, i) => [n, i + 1]));
  const rent = [...drop].flatMap((n) => rows.get(n).some((a) => a.id.endsWith('_onrzaaktoehfd2') && a.v === 'Ja') ? rows.get(n).filter((a) => /_onrzaak(?:erf(?:vrg|can|canbeginbnlper|canbeginbtlper)|toehfd2)$/.test(a.id)).map((a) => ({ ...a, id: a.id.replace(ROW, '_') })) : []);
  return [...rent, ...answers].filter((a) => { const m = ROW.exec(a.id); return !m || !drop.has(+m[1]); }).map((a) => { const m = ROW.exec(a.id); return m ? { ...a, id: a.id.replace(ROW, `_onroerendezaakinvoerlijst${to.get(+m[1])}_`) } : a; }); };
// VA BTL: the labour income for the credits keeps the part of a wage not taxed in the Netherlands (LG_r1_2025btl_27: 71,200 with
// 1,200 not taxed; form CA leaves it out). The engine takes it off on form CA, so the request gives it back through the field
// of exempt foreign work that the C form adds to that labour income (aanvgegkwalifvrijtbtl, app/calc/facts.js non_resident).
const keepExempt = (answers) => { const sum = new Map(); for (const a of answers) if (/_inkwerknlnietbelast$/.test(a.id)) sum.set(a.who, (sum.get(a.who) || 0) + amount(a.v));
  return [...answers, ...[...sum].filter(([, v]) => v).map(([who, v]) => ({ who, id: 'kwalificatieinvoer_aanvgegkwalifvrijtbtl', type: 'amount', v: String(v), text: null }))]; };
// VA BTL: every income row asks its country. A row from outside the Netherlands (a wage "buiten Nederland", a pension, benefit,
// profit, other work or asset put at someone's disposal with another country) is no Dutch income of a non-resident: the form
// leaves it out of box 1 and only counts it in the income from the Netherlands and abroad, which sets the credits
// (LG_r1_2025btl_18: a Canadian pension, LG_r4_2025btl_05: a wage abroad of 1,200). The row goes, its net amount goes to the
// field of form CA for that income abroad (app/calc/facts.js non_resident). A Dutch pension or benefit that the treaty does not
// let the Netherlands tax (inkpens...belast Nee; the request asks no part) is exempt in full, "Vrijstelling box 1"
// (LG_r1_2025btl_18: 500 + 1,200 + 1,200 = 2,900).
const ABROAD = [[/^(pensioenenenandereuitkeringeninvoer_inkpenspanlijst)(\d+)_/, 'inkpensland', 'aanvgegkwalifuitkbtl', /_inkpens(?:pens|lijf|puitk|arb|ovpu)ink$|_inkpenseuvp$/, /_inkpens(?:pens|lijf|puitk|arb|ovpu)afko$/],
  [/^(winstinvoer_winstuitonderneminginvoerlijst)(\d+)_/, 'inkwinstland', 'aanvgegkwalifwuobtl', /_inkwinstondbdrg$/, null],
  [/^(inkomstenoverigwerkinvoer_inkovwpan)(\d+)_/, 'inkovwland', 'aanvgegkwalifinkowbtl', /_inkovwink$/, /_inkovwafvast\d$|_inkovwaf$/],
  [/^(inkomstentbsinvoer_inktbsinvlijst)(\d+)_/, 'inktbsland', 'aanvgegkwalifbgbbtl', /_inktbsinkbdrg$/, /_inktbsaftbdrg$/],
  [/^(inkomstenuitwerkinvoer_looninvoerlijst)(\d+)_/, 'inkwerksoort', 'aanvgegkwaliflzwbtl', /_inkwerkbtl(?:loon|fooi)$/, null]];
const BTL_FREE = { pens: 'inkpenspensbelastbtl', puitk: 'inkpensuitkbelast', lijf: 'inkpenslijfbelast', arb: 'inkpensarbbelast' };
const abroad = (answers) => { let out = answers; const world = new Map(), free = new Map();
  for (const [re, land, to, plus, minus] of ABROAD) { const rows = new Map();
    for (const a of out) { const m = re.exec(a.id); if (m) { const k = a.who + '|' + m[2]; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(a); } }
    const drop = new Set();
    for (const [k, l] of rows) { const c = l.find((a) => a.id.endsWith('_' + land))?.v, who = k.split('|')[0];
      const org = land === 'inkpensland' && l.some((a) => a.id.endsWith('_inkpenssoort') && a.v === 'SOORTPENSIOENENANDEREUITKERINGEN15');   // a pension of an international organisation is no Dutch income of a non-resident (VA BTL LV_r2_2025btl_pens: 5,000 not in box 1)
      if (!org && (land === 'inkwerksoort' ? c !== 'SOORTINKOMSTEN2' : !c || c === 'NLD')) {   // a Dutch row: the part the treaty leaves to the other country
        if (land === 'inkpensland') for (const [kind, q] of Object.entries(BTL_FREE)) if (l.some((a) => a.id.endsWith('_' + q) && a.v === 'Nee')) { const v = amount(l.find((a) => a.id.endsWith(`_inkpens${kind}ink`))?.v); if (v) free.set(who + '|' + kind, (free.get(who + '|' + kind) || 0) + v); }
        continue; }
      // other work: also EUR 0.23 per km of own transport, each row in whole euros down (as app/calc/records.js; VA BTL LV_r1_2025btl_couple:
      // three rows with 10 km, -3,603, -3,603 and -2,403, world income 124,461)
      const net = l.reduce((t, a) => t + (plus.test(a.id) ? amount(a.v) : minus?.test(a.id) ? -amount(a.v) : 0), 0), km = land === 'inkovwland' ? amount(l.find((a) => a.id.endsWith('_inkovwafvastkm'))?.v) : 0;
      drop.add(k); world.set(who + '|' + to, (world.get(who + '|' + to) || 0) + (km ? Math.floor(net - 0.23 * km + 1e-9) : net));
      // the MKB exemption of a foreign profit as entrepreneur still joins the base of the rate cut on deductions (art. 2.10 lid 3;
      // VA BTL LG_r1_2025btl_02: 12.7% x 3,600 = 457, tariefsaanpassing 1,371 not 1,316), so its profit goes along on its own
      if (land === 'inkwinstland' && l.some((a) => a.id.endsWith('_inkwinstsoort') && a.v === 'WINSTONDERNEMER1')) world.set(who + '|aanvgegkwalifvamkb', (world.get(who + '|aanvgegkwalifvamkb') || 0) + l.reduce((t, a) => t + (plus.test(a.id) ? amount(a.v) : 0), 0)); }
    if (!drop.size) continue; const left = new Map();
    for (const k of [...rows.keys()].filter((k) => !drop.has(k)).sort((x, y) => +x.split('|')[1] - +y.split('|')[1])) { const w = k.split('|')[0]; left.set(k, (left.get(w) || 0) + 1); left.set(w, left.get(k)); }
    out = out.filter((a) => { const m = re.exec(a.id); return !m || !drop.has(a.who + '|' + m[2]); }).map((a) => { const m = re.exec(a.id); return m ? { ...a, id: a.id.replace(re, `$1${left.get(a.who + '|' + m[2])}_`) } : a; }); }
  // a business abroad next to a Dutch one with the deduction shared (bizShare): its taxable part, also a loss, and no MKB of its own
  // (the labour income for the credits keeps the profit of the rows abroad as asked: LG_r23_2025btl_t_winst2, labour credit 0, through
  // the field of form CA that corrects that labour income, aanvgegkwalifvrijvbtl, which the request does not ask)
  const given = new Set(); for (const a of out) if (/_inkwinstbtlnetto$/.test(a.id)) { const k = a.who + '|aanvgegkwalifwuobtl', rows = world.get(k) || 0;
    world.set(k, amount(a.v)); given.add(k); if (rows !== amount(a.v)) world.set(a.who + '|aanvgegkwalifvrijvbtl', rows - amount(a.v));
    if (out.some((x) => x.who === a.who && /_inkwinstbtlgeenmkb$/.test(x.id))) world.delete(a.who + '|aanvgegkwalifvamkb'); }
  // a loss from other work abroad lowers the world income too (VA BTL LG_r1_2026btl_02: three rows, -9,600 less, labour credit 5)
  for (const [k, v] of world) { const [who, id] = k.split('|'); if (v > 0 || (v < 0 && (id === 'aanvgegkwalifinkowbtl' || given.has(k)))) out.push({ who, id: 'kwalificatieinvoer_' + id, type: 'amount', v: String(v), text: null }); }
  for (const [k, v] of free) { const [who, kind] = k.split('|'); out.push({ who, id: `pensioenenenandereuitkeringeninvoer_inkpenspanlijst1_inkpens${kind === 'puitk' ? 'uitk' : kind}belastdeel`, type: 'amount', v: String(v), text: null }); }
  return out; };
// VA BTL: the request asks no "qualifying in 2024" (pgaangkbbvorigjaar); who says qualifying without an income statement from the
// country of residence (pgaanginkverkl Nee) gets no general credit, as on form CA (LV_r2_2025btl_wage: labour credit 1,231 only)
// VA BTL: box 3 of a non-resident holds only Dutch property and rights on it and profit rights in a Dutch business (art. 7.7 Wet
// IB 2001). The request asks every asset, for the test of qualifying, but its box 3 shows only those two (LG_r6_2025btl_02:
// 1,200 + 1,200, no bank, investments, capital insurance, crypto, cash or loans). The others go; the split the form asks for them
// (verdeelkwal...) or, without a partner, their total goes to the assets abroad of form CA, which count in the world income.
const BOX3_NOT_NL = /_bankrekeninglijst\d+_|_bnblbelgpanlijst\d+_|_bnblkapvwaarde$|_bnblcrypto|_bnblovb(?:gldco|glduit\w*|pu|puvrg|ovbe|rechtschuld)$/;
// VA: the request asks the conversion of the old-age reserve (with and without stopping the business) and of a stopping profit
// into an annuity as plain amounts (afttoeovomz...) and deducts them in full as "Uitgaven voor inkomensvoorzieningen" (art. 3.128,
// 3.129; VA BTL LG_r5_2025btl_24: 5 x 1,200 = 6,000, LG_r4_2025btl_01: 1,000 + 3 x 1,200 + 600 + 600 = 5,800). The engine knows
// these fields only from the return's annuity screens, so they join the disability premiums (afttoeovaovzbedr), also deducted in full.
const OMZ = /_afttoeovomz(?:fornietstak|forstak|stakingswinst)$/;
const conversions = (answers) => { const sum = new Map(); for (const a of answers) if (OMZ.test(a.id) && amount(a.v)) sum.set(a.who, (sum.get(a.who) || 0) + amount(a.v)); if (!sum.size) return answers;
  const out = answers.filter((a) => !OMZ.test(a.id));
  for (const [who, v] of sum) { const i = out.findIndex((a) => a.who === who && /_afttoeovaovzbedr$/.test(a.id));
    if (i >= 0) out[i] = { ...out[i], v: String(amount(out[i].v) + v) }; else out.push({ who, id: 'andereinkomensvoorzieningeninvoer_afttoeovaovzbloklijst1_afttoeovaovzbedr', type: 'amount', v: String(v), text: null }); }
  return out; };
// VA: periodic partner alimony is asked as aftalimper; the return (and the engine) calls it aftalimink (VA BTL LG_r5_2025btl_24:
// 1,200 periodic + 1,200 buy-out + 1,200 pension rights = 3,600)
// The facts read one row of each alimony amount and divide only the periodic part between partners; the request may list up to
// three payees, each row deducted in full (VA NL LV_r1_2025nl_single: 3 x (1,200 + 1,200 + 1,200) = 10,800), and its Verdelen
// divides buy-outs and pension-rights payments too (LG_r7_2025nl_23: 3,600, 1,800 each). So all of it goes into one periodic amount.
const ALIM = /^alimentatiesinvoer_alimentatielijst(\d+)_(aftalimink|aftalimafk|aftalimbetverr)$/;
const alimonyRows = (answers) => { const sum = new Map(); for (const a of answers) if (ALIM.test(a.id) && amount(a.v)) sum.set(a.who, (sum.get(a.who) || 0) + amount(a.v));
  if (!answers.some((a) => { const m = ALIM.exec(a.id); return m && (m[1] !== '1' || m[2] !== 'aftalimink') && amount(a.v); })) return answers;
  return [...answers.filter((a) => !ALIM.test(a.id)), ...[...sum].map(([who, v]) => ({ who, id: 'alimentatiesinvoer_alimentatielijst1_aftalimink', type: 'amount', v: String(v), text: null }))]; };
const alimony = (answers) => alimonyRows(answers.some((a) => /_aftalimink$/.test(a.id)) ? answers : answers.map((a) => /_aftalimper$/.test(a.id) ? { ...a, id: a.id.replace(/_aftalimper$/, '_aftalimink') } : a));
// VA: the request numbers the years of the annuity room afttoelijfjaarlijst<n>, the return afttoelijfjaarpanlijst<n>; the facts
// read the return's names (LV_r1_2025nl_single: reserve room of 2015 and 2016 known, 1,200 each, makes 2,400 of the 3,600 paid deductible)
const annuityYears = (answers) => answers.map((a) => /_afttoelijfjaarlijst\d+_/.test(a.id) ? { ...a, id: a.id.replace(/_afttoelijfjaarlijst(\d+)_/, '_afttoelijfjaarpanlijst$1_') } : a);
// VA: gifts are asked as two totals (periodic, ordinary), each with the part to cultural institutions; the return asks one row per
// gift. Each total becomes rows to an ANBI (periodic ones in writing), the cultural part its own row (VA BTL LG_r5_2025btl_24: 1,200).
const GIFT = /_aftgift(per|gew)(bdrg|cult|cultbdrg)?$/;
const gifts = (answers) => { if (answers.some((a) => /_aftgifttot$/.test(a.id)) || !answers.some((a) => /_aftgift(?:per|gew)bdrg$/.test(a.id))) return answers;
  const out = answers.filter((a) => !GIFT.test(a.id)); let n = 0;
  const row = (who, v, per, cult) => { n += 1; const k = `gifteninvoer_aftgiftlijst${n}_aftgift`, r = (id, x) => ({ who, id: k + id, type: 'radio', v: x, text: null });
    out.push({ who, id: k + 'tot', type: 'amount', v: String(v), text: null }, r('anb', 'Ja'), r('per', per ? 'Ja' : 'Nee'), r('cult', cult ? 'Ja' : 'Nee')); };
  for (const kind of ['per', 'gew']) for (const t of answers.filter((a) => a.id.endsWith(`_aftgift${kind}bdrg`))) {
    const yes = answers.some((a) => a.who === t.who && a.id.endsWith(`_aftgift${kind}`) && a.v === 'Ja'), all = amount(t.v);
    if (!yes || !all) continue;
    const c = answers.some((a) => a.who === t.who && a.id.endsWith(`_aftgift${kind}cult`) && a.v === 'Ja') ? Math.min(all, amount(answers.find((a) => a.who === t.who && a.id.endsWith(`_aftgift${kind}cultbdrg`))?.v)) : 0;
    if (all - c) row(t.who, all - c, kind === 'per', false); if (c) row(t.who, c, kind === 'per', true); }
  return out; };
// VA BTL: the split of the alimony (verdeelalimaang / part) covers all of it, buy-outs and pension-rights payments too, and the
// engine divides only the periodic part of a resident couple; so each partner gets the amount the form split to them (VA BTL
// LG_r4_2025btl_01: 1,200 + 1,200 + 1,200 = 3,600, 1,800 each).
const ALIM_ALL = /_aftalim(?:ink|afk|betverr|ovon|bijst|soort)$/, ALIM_MIG = /_aftalim(?:ink|afk|betverr|ovon|bijst|soort)(?:bnlper|btlper)?$/;
const alimonySplit = (answers, mig = false) => { const v = (s) => answers.find((a) => a.id.endsWith('_verdeelalim' + s)); if (!v('aang') && !v('part')) return answers;
  return [...answers.filter((a) => !(mig ? ALIM_MIG : ALIM_ALL).test(a.id)), ...[['a', v('aang')], ['p', v('part')]].filter(([, x]) => amount(x?.v)).map(([who, x]) => ({ who, id: 'alimentatiesinvoer_alimentatielijst1_aftalimink', type: 'amount', v: String(amount(x.v)), text: null }))]; };
// VA BTL: an allowance "alleen voor het openbaar vervoer" (inkwerkreisvergdl Ja) leaves no travel deduction for that job; the form
// counts the wage in full (the NL form does deduct here) (VA BTL LG_r1_2025btl_02, LV_r1_2025btl_single: two trips of 100 km, 2,609 each by the law, form 0)
const ovOnly = (answers) => { const rows = new Set(answers.filter((a) => /_inkwerkreisvergdl$/.test(a.id) && a.v === 'Ja').map((a) => a.who + '|' + a.id.replace(/_inkwerkreisvergdl$/, '')));
  return rows.size ? answers.filter((a) => { const m = /^(.*looninvoerlijst\d+)_(?:reiskosten_tabel\d+_inkwerkreis\w+|inkwerkreisverg\w*)$/.exec(a.id); return !(m && rows.has(a.who + '|' + m[1])); }) : answers; };
// VA BTL: the world income ("Inkomen uit Nederland en buiten Nederland", which sets the credits) is worked out by the rules for
// residents, so two things differ from box 1 (field aanvgegkwalifvawereld, app/calc/facts.js wereldinkomen_extra):
// - a trip by public transport with an allowance "alleen voor het openbaar vervoer" keeps the travel deduction the NL form gives
//   (ovOnly takes it out of box 1): LG_r21_2025btl_t_winst, t_mdg: 2,209, 2026: 2,249, 2027: 2,291, the travel caps of those years;
// - a profit as entrepreneur abroad counts after the MKB exemption (12.7%, whole euros up; LG_r2_2025btl_01: 3,600 less 458).
const worldFix = (before, answers, calc) => { const add = new Map();
  if (answers !== before) { let g = null; try { g = calc({ answers: travelCap(before, calc), split: EVEN }).people; } catch { /* no correction */ }
    for (const w of ['a', 'p']) if (g?.[w]?.reisaftrek) add.set(w, -g[w].reisaftrek); }
  const mkb = answers.filter((a) => /_aanvgegkwalifvamkb$/.test(a.id) && amount(a.v));
  if (mkb.length) { let pct = 0; try { pct = calc({ answers: [{ who: 'a', id: BORN.a, type: 'text', v: '01-01-1980', text: null }, ...WAGE(50000)], split: null }).people.a.percentage_mkb_winstvrijstelling || 0; } catch { /* none */ }
    for (const a of mkb) add.set(a.who, (add.get(a.who) || 0) - Math.ceil(pct * amount(a.v) - 1e-9)); }
  return add.size ? [...answers, ...[...add].filter(([, v]) => v).map(([who, v]) => ({ who, id: 'kwalificatieinvoer_aanvgegkwalifvawereld', type: 'amount', v: String(v), text: null }))] : answers; };
// The loans of the debts screen are no box 3 debt there either: the form takes only the debt it asks per property (onrzaakbtlschuld).
// A loan the facts would put in box 3 (no "used for the home" answered Ja, or this loan not for the home) goes (LG_r2_2027btl_27:
// loan 220,000, box 3 440,000 less 60,280 with no debts; LG_r6_2025btl_30: only the property debt 1,200). A home loan stays (LG_r2_2027btl_01).
const box3Loans = (answers) => { const purpose = answers.some((a) => /_hypdoel$/.test(a.id) && a.v === 'Ja');
  const row = (a) => /_schuldlijst(\d+)_/.exec(a.id)?.[1], home = (n) => answers.some((a) => row(a) === n && /_hypverd0101hfdvblf$/.test(a.id) && amount(a.v) > 0);
  const out = new Set(answers.filter((a) => row(a) && /_hyp/.test(a.id)).map(row).filter((n) => !home(n) && (!purpose || answers.some((a) => row(a) === n && /_hypwon$/.test(a.id) && a.v === 'Nee'))));
  return (a) => /_hypverd0101ander$/.test(a.id) || (out.has(row(a)) && /_hyp/.test(a.id)); };
// VA: rights on Dutch real estate and profit rights in a Dutch enterprise are box 3 assets at the rate of other assets (probe V8,
// VA BTL LG_r12_2025btl_02: 402,400 = the property plus both rights of 1,200); the engine reads them under the names of the return
const rights = (answers) => answers.map((a) => /_bnblovb(winstrecht|rechtonr)$/.test(a.id) ? { ...a, id: a.id + '0101' } : a);
const box3Dutch = (answers) => { const depot = new Set(answers.filter((a) => /_bouwdepotbox1of3$/.test(a.id) && a.v === 'Ja').map((a) => a.id.replace(/_bouwdepotbox1of3$/, '')));
  // a green savings account stays: the form gives its credit for green investments (0.1%) to the non-resident too, on the exempt part
  // split as the request asks (VA BTL LG_r9_2025btl_21: 40,000 green, 20,000 each, credit 10 each); being exempt it adds nothing to box 3
  const green = new Set(answers.filter((a) => /_bankrekeninglijst\d+_bnblbankrktgroen$/.test(a.id) && a.v === 'Ja').map((a) => a.who + '|' + a.id.replace(/_bnblbankrktgroen$/, '')));
  // a property abroad is no Dutch income either: the form leaves the whole row out of box 3, also the part made available to a
  // business (tbs Ja, tbswevdeel; VA BTL LG_r3_2025btl_05: real estate 400,000, the Dutch home only; not 500,000)
  const abroadRow = new Set(answers.filter((a) => /_onrzaakland$/.test(a.id) && a.v && a.v !== 'NLD').map((a) => a.who + '|' + a.id.replace(/_onrzaakland$/, '')));
  const propAbroad = (a) => /_onrzaak\w+$/.test(a.id) && abroadRow.has(a.who + '|' + a.id.replace(/_onrzaak\w+$/, ''));
  const loan = box3Loans(answers), gone = (a) => propAbroad(a) || (BOX3_NOT_NL.test(a.id) && !green.has(a.who + '|' + a.id.replace(/_bnblbankrkt\w+$/, ''))) || loan(a) || (/_bouwdepotbeg$/.test(a.id) && !depot.has(a.id.replace(/_bouwdepotbeg$/, '')));
  const out = answers.filter((a) => !gone(a)), split = answers.filter((a) => /_verdeelkwal\w+(aang|part)$/.test(a.id));
  const to = (k) => /_verdeelkwalbank/.test(k) ? 'aanvgegkwalifbankwrde' : /_verdeelkwalbox3btl(aang|part)$/.test(k) ? 'aanvgegkwalifonrbtlwrde' : /schuld/.test(k) ? 'aanvgegkwalifschuldwrde' : /_verdeelkwal(belg|crypto|ovbez)(aang|part)$/.test(k) ? 'aanvgegkwalifbelegwrde' : null;
  const sum = new Map(), add = (who, id, v) => { if (id && v) sum.set(who + '|' + id, (sum.get(who + '|' + id) || 0) + v); };
  // a bank account or investment row asks the value, the filer's part of it (uwdl), the interest and foreign tax withheld: only the
  // part counts, or the value when no part is given (LG_r21_2025btl_t_alimb: 200,000 and part 200,000, world box 3 on 200,000)
  const ROWV = /^(.*_(?:bankrekeninglijst|bnblbelgpanlijst)\d+)_bnbl(?:bank|belg)rkt(wrde|uwdl|rente|buitbel)$/, part = new Set(answers.filter((a) => ROWV.exec(a.id)?.[2] === 'uwdl' && a.v !== '').map((a) => a.who + '|' + ROWV.exec(a.id)[1]));
  const skip = (a) => { const m = ROWV.exec(a.id); return m && (m[2] === 'rente' || m[2] === 'buitbel' || (m[2] === 'wrde' && part.has(a.who + '|' + m[1]))); };
  // a loan held with someone else (hypgez Nee asks the filer's part, hypdlwrde0101): the part is the debt (LG_r5_2025btl_14: 100,000 of
  // 200,000, world income 78,242)
  const dl = (a) => answers.find((x) => x.who === a.who && x.id === a.id.replace(/_hypwrde0101$/, '_hypdlwrde0101') && x.v !== '');
  if (split.length) for (const a of split) add(a.id.endsWith('part') ? 'p' : 'a', to(a.id), amount(a.v));
  // without a split the property abroad counts in the world income with its value (the box 3 part when partly made available,
  // tbswevdeel) and its debt (btlschuld), as the split fields of a couple give them (LG_r3_2025btl_05: 50,000 and 600 each)
  else for (const a of answers) if (propAbroad(a)) { const k = a.id.replace(/^.*_onrzaak/, ''), tbs = answers.some((x) => x.who === a.who && x.id === a.id.replace(/_onrzaak\w+$/, '_onrzaaktbswevdeel') && amount(x.v));
    if (k === 'btlschuld') add('a', 'aanvgegkwalifschuldwrde', amount(a.v)); else if (k === (tbs ? 'tbswevdeel' : 'wev')) add('a', 'aanvgegkwalifonrbtlwrde', amount(a.v)); }
  else if (gone(a) && a.type === 'amount' && !/iban|reknr|nr$/.test(a.id) && !skip(a)) { if (loan(a)) { if (/_hyp(wrde0101|verd0101ander)$/.test(a.id)) add('a', 'aanvgegkwalifschuldwrde', amount((/_hypwrde0101$/.test(a.id) && dl(a)?.v) || a.v)); } else add('a', /_bankrekeninglijst/.test(a.id) ? 'aanvgegkwalifbankwrde' : 'aanvgegkwalifbelegwrde', amount(a.v)); }
  return [...out, ...[...sum].map(([k, v]) => { const [who, id] = k.split('|'); return { who, id: 'kwalificatieinvoer_' + id, type: 'amount', v: String(v), text: null }; })]; };
// VA: the request asks some box 3 items under names of its own; the facts read the names of the return (VA NL LG_r1_2027nl_02:
// crypto 1,200, cash 1,500 less the exemption and money lent 1,200 were missing from box 3). VA BTL moves these out first (box3Dutch).
const VA_BOX3 = { bnblcryptobdrg: 'bnblcryptowrde0101', bnblovbgldco: 'bnblcontantbdrg', bnblovbglduitbdrg: 'bnbluitgeldwrd0101', bnblovbpu: 'bnblpuwrd0101', bnblovbprembdrg: 'bnblprdepotwrd0101' };
const box3Names = (answers) => answers.map((a) => { const k = a.id.split('_').pop(); return VA_BOX3[k] ? { ...a, id: a.id.slice(0, -k.length) + VA_BOX3[k] } : a; });
// VA: assets made available (terbeschikkingstelling) may have several rows, each with its own income and cost lines; the facts read
// one income and one cost amount, so all rows add up into the first (VA NL LG_r4_2027nl_15: 2 x (2,000 - 200) = 3,600, less 12%: 3,168)
const TBS = /^inkomstentbsinvoer_inktbsinvlijst\d+_inktbs(ink|aft)regel\d+_inktbs(inkbdrg|aftbdrg)$/;
const tbsRows = (answers) => { const sum = new Map(); for (const a of answers) { const m = TBS.exec(a.id); if (m) sum.set(a.who + '|' + m[2], (sum.get(a.who + '|' + m[2]) || 0) + amount(a.v)); }
  if (!answers.some((a) => TBS.test(a.id) && !/invlijst1_inktbs(ink|aft)regel1_/.test(a.id))) return answers;
  return [...answers.filter((a) => !TBS.test(a.id)), ...[...sum].map(([k, v]) => { const [who, f] = k.split('|'); return { who, id: `inkomstentbsinvoer_inktbsinvlijst1_inktbs${f.slice(0, 3)}regel1_inktbs${f}`, type: 'amount', v: String(v), text: null }; })]; };
const notQualified = (answers) => answers.some((a) => a.who === 'a' && a.id.endsWith('_pgaanginkverkl') && a.v === 'Nee') ? [...answers, { who: 'a', id: 'aangeverinvoer_pgaangkbbvorigjaar', type: 'radio', v: 'Nee', text: null }] : answers;
// VA: travel by public transport for part of the year (inkwerkreisper_b / _e): the form takes the yearly table amount for that part
// only, before the allowance comes off (art. 3.87; LG_r4_2025btl_05: 20 km three days a week from January to June, allowance 500,
// no deduction). The engine knows only the yearly table, so the part of the year without travel goes in as extra allowance,
// like the long trips in app/calc/records.js. The table amount comes from the engine itself (one trip, no allowance).
const TRIP = /^(inkomstenuitwerkinvoer_looninvoerlijst\d+)_reiskosten_tabel1_inkwerkreisper_b$/;
const yday = (dm) => { const m = /^(\d{2})-(\d{2})/.exec(dm || ''); return m ? Math.round((Date.UTC(2025, +m[2] - 1, +m[1]) - Date.UTC(2025, 0, 1)) / 864e5) + 1 : null; };
const partYear = (answers, calc) => { let out = answers;
  for (const a of answers) { const m = TRIP.exec(a.id); if (!m) continue; const v = (k) => answers.find((x) => x.who === a.who && x.id === `${m[1]}_${k}`);
    const b = yday(a.v), e = yday(v('reiskosten_tabel1_inkwerkreisper_e')?.v), km = v('reiskosten_tabel1_inkwerkreiskm')?.v; if (!b || !e || !km || (b === 1 && e === 365)) continue;
    // a long trip (over 90 km) on one to three days a week counts the days actually travelled (inkwerkreisdjaar), which already belong to
    // that part of the year: no second cut (probe P8, VA NL LG_r12_2025nl_19: three trips of 100 km, 45 days, January to June, allowance
    // 200 each: 3 x 1,305 capped at 2,609, less 600, is 2,009)
    if (amount(km) > 90 && amount(v('reiskosten_tabel1_inkwerkreisdpw')?.v) < 4 && amount(v('reiskosten_tabel1_inkwerkreisdjaar')?.v)) continue;
    let T = 0; try { T = calc({ answers: [{ who: 'a', id: BORN.a, type: 'text', v: '01-01-1980', text: null }, ...WAGE(50000),
      ...['inkwerkreiskm', 'inkwerkreisdpw'].map((k) => ({ who: 'a', id: 'inkomstenuitwerkinvoer_looninvoerlijst1_reiskosten_tabel1_' + k, type: 'amount', v: v('reiskosten_tabel1_' + k)?.v ?? '', text: null })).filter((x) => x.v !== '')], split: null }).people.a.reisaftrek || 0; } catch { continue; }
    const extra = Math.round(T * (1 - (e - b + 1) / 365)); if (!extra) continue;
    const field = ['inkwerkreisvergov', 'inkwerkreisvergwoonwerkdl'].map((k) => v(k)).find((x) => x && amount(x.v)) || v('inkwerkreisverg');
    out = field ? out.map((x) => x === field ? { ...x, v: String(amount(x.v) + extra) } : x) : [...out, { who: a.who, id: `${m[1]}_inkwerkreisverg`, type: 'amount', v: String(extra), text: null }]; }
  return out; };
// VA: with more than one trip the form caps the table amounts of all trips together at the yearly maximum first and then takes
// every allowance off (LV_r1_2025nl_single: two trips of 100 km, 2 x 2,609 capped at 2,609, less 2 x 200: 2,209); the engine takes
// each allowance off its own trip and caps after that (2,609). So the allowances are set again such that the engine's sum comes
// out at the form's amount: the trips keep their table amount in order until that amount is used up.
const TRIPS = /^(inkomstenuitwerkinvoer_looninvoerlijst\d+)_reiskosten_tabel1_inkwerkreiskm$/;
const travelCap = (answers, calc) => { let out = answers;
  for (const who of ['a', 'p']) { const stems = [...new Set(answers.filter((a) => a.who === who && TRIPS.test(a.id) && amount(a.v)).map((a) => TRIPS.exec(a.id)[1]))]; if (stems.length < 2) continue;
    const v = (s, k) => out.find((x) => x.who === who && x.id === `${s}_${k}`), field = (s) => ['inkwerkreisvergov', 'inkwerkreisvergwoonwerkdl'].map((k) => v(s, k)).find((x) => x && amount(x.v)) || v(s, 'inkwerkreisverg');
    const allow = stems.map((s) => amount(field(s)?.v)); if (!allow.some(Boolean)) continue;
    const trip = (s, n) => ['inkwerkreiskm', 'inkwerkreisdpw', 'inkwerkreisdjaar'].map((k) => ({ who: 'a', id: `inkomstenuitwerkinvoer_looninvoerlijst${n}_reiskosten_tabel1_${k}`, type: 'amount', v: v(s, 'reiskosten_tabel1_' + k)?.v ?? '', text: null })).filter((x) => x.v !== '');
    const wage = (n) => [{ who: 'a', id: `inkomstenuitwerkinvoer_looninvoerlijst${n}_inkwerksoort`, type: 'select', v: 'SOORTINKOMSTEN1', text: 'Loon binnen Nederland' }, { who: 'a', id: `inkomstenuitwerkinvoer_looninvoerlijst${n}_inkwerknlloon`, type: 'amount', v: '50000', text: null }];
    const run = (list) => { try { return calc({ answers: [{ who: 'a', id: BORN.a, type: 'text', v: '01-01-1980', text: null }, ...list], split: null }).people.a.reisaftrek || 0; } catch { return null; } };
    const T = stems.map((s) => run([...wage(1), ...trip(s, 1)])), all = run(stems.flatMap((s, i) => [...wage(i + 1), ...trip(s, i + 1)]));
    if (all === null || T.includes(null)) continue;
    let left = Math.max(0, all - allow.reduce((t, x) => t + x, 0));
    stems.forEach((s, i) => { const give = Math.min(T[i], left), f = field(s), x = String(Math.round(T[i] - give)); left -= give;
      out = f ? out.map((y) => y === f ? { ...y, v: x } : y) : [...out, { who, id: `${s}_inkwerkreisverg`, type: 'amount', v: x, text: null }]; }); }
  return out; };
// VA NL: profit as entrepreneur from a business in another country (inkwinstland) is foreign income in the exemption of box 1
// (Besluit art. 9 lid 1 a), at its taxable amount after the entrepreneur's deductions and the MKB exemption, so a loss there
// lowers the exempt total (LV_r1_2025nl_single: foreign pension 1,200 and a business loss abroad of 14,787, exemption 0). The
// return asks it on the business screen "Aftrek om dubbele belasting" (wbuitvrij); the request only asks the country, so the
// taxable profit of a first run goes there, the foreign rows' part of it.
// (screen name vawinst...: the return puts its business screens on no person, app/calc/convert.js BUSINESS; these are per person)
const foreignProfit = (answers, calc) => { let out = answers;
  for (const who of ['a', 'p']) {
    const rows = new Map(); for (const a of answers) { const m = MDG.exec(a.id); if (a.who === who && m) { if (!rows.has(m[2])) rows.set(m[2], {}); rows.get(m[2])[a.id.slice(m[0].length)] = a.v; } }
    const biz = [...rows.values()].filter((r) => amount(r.inkwinstondbdrg)), abroad = biz.filter((r) => (r.inkwinstland || 'NLD') !== 'NLD');
    if (!abroad.length) continue;
    let winst; try { winst = calc({ answers: out, split: EVEN }).people[who]?.belastbare_winst; } catch { continue; }
    if (!winst) continue;
    const part = Math.round(winst * abroad.reduce((t, r) => t + amount(r.inkwinstondbdrg), 0) / biz.reduce((t, r) => t + amount(r.inkwinstondbdrg), 0));
    out = [...out, { who, id: 'vawinstbuitenlandinvoer_wbuitvrij', type: 'radio', v: 'Ja', text: null }, { who, id: 'vawinstbuitenlandinvoer_wbuitvrijpan1_wbuitvrijval', type: 'amount', v: String(part), text: null }, { who, id: 'vawinstbuitenlandinvoer_wbuitvrijpan1_wbuitvrijkoers', type: 'text', v: '1', text: null }]; }
  return out; };
// VA: a capital insurance of before 2001 (not for the own home) with an extra deposit of more than 10 times the lowest yearly
// premium (bnblkapvbandb3 and bandb4 Ja) keeps no exemption: the form taxes the interest built up until 2001 in full, the value of
// 1 January 2001 less the premiums (VA BTL LG_r3_2025btl_03, VA NL LG_r1_2025nl_02: 2 x (150,000 - 1,200) = 297,600). In the
// engine that is the route of even premiums (bandb1 Nee, the 2001 value given) with the whole exemption used before. Only when
// the filer alone received it and no other policy of the filer pays out (the exemption used counts for all the filer's policies).
const KV = /^(kapitaalverzekeringeninvoer_bnblkapvpan\d+)_bnblkapvbandb4$/;
const extraDeposit = (answers) => { const rows = new Set(answers.filter((a) => /_bnblkapvpan\d+_bnblkapvuitk$/.test(a.id) && a.v === 'Ja').map((a) => a.id.replace(/_bnblkapvuitk$/, '')));
  const hit = [...rows].filter((r) => { const v = (k) => answers.find((x) => x.id === `${r}_bnblkapv${k}`)?.v;
    return v('bandb4') === 'Ja' && v('bandb3') === 'Ja' && v('ew') === 'Nee' && [v('2001'), v('1999')].includes('Ja') && amount(v('wrd2001')) && v('dubvrijst') !== 'Ja' && ['0', undefined].includes(v('wie')) && v('overl') !== 'Ja'; });
  if (!hit.length || hit.length !== rows.size) return answers;
  const to = Object.assign({ kapitaalverzekeringeninvoer_bnblkapveerder: 'Ja', kapitaalverzekeringeninvoer_bnblkapvvrijstlalleaang: '123.428' }, ...hit.map((r) => ({ [`${r}_bnblkapvbandb1`]: 'Nee', [`${r}_bnblkapvwrd2001radio`]: 'Ja' })));
  const who = answers.find((a) => a.id === `${hit[0]}_bnblkapvuitk`).who;
  return [...answers.filter((a) => !(a.id in to)), ...Object.entries(to).map(([id, v]) => ({ who, id, type: /alleaang$/.test(id) ? 'amount' : 'radio', v, text: null }))]; };
// VA: the request asks the value of 1 January 2001 of a policy of before 2001 straight away, without the return's question whether
// that value was above the remaining exemption (bnblkapvwrd2001radio), and always works with it: two policies of 90,000, premiums
// 20,000 each, together above 123,428, give a payout line of 140,000 x (1 - 123,428 / 180,000) = 44,000 (probe V11, VA2027BTL
// LG_r10b7_04; one policy under the exemption gives 0, LG_r93_V11_one). We follow the request (user, 2026-12-28): a given 2001
// value counts as answered Ja. The return (IH, MIG) asks the question, so this is for the request only; CA asks no 2001 value.
const value2001 = (answers) => { const rows = answers.filter((a) => /_bnblkapvpan\d+_bnblkapvwrd2001$/.test(a.id) && amount(a.v)).map((a) => [a.who, a.id.replace(/_bnblkapvwrd2001$/, '')]);
  const add = rows.filter(([who, r]) => !answers.some((a) => a.who === who && a.id === `${r}_bnblkapvwrd2001radio`));
  return add.length ? [...answers, ...add.map(([who, r]) => ({ who, id: `${r}_bnblkapvwrd2001radio`, type: 'radio', v: 'Ja', text: null }))] : answers; };
// VA: a sickness benefit after a temporary contract (zwwwtijdeind Ja) is asked in two parts, before the contract ends (zwwwtijdvoor)
// and after (zwwwtijd), with no amount of its own. The form counts the first part as work (a wage line, "Inkomsten uit werk") and the
// second as a benefit ("Pensioen en andere uitkeringen"), each with its own wage tax line, and leaves both in box 1 whatever the treaty
// question (inkpensuitkbelast) says (VA BTL LV_r2_2027btl_pens10: werk 47,400, uitkeringen 2,400; LG_r1_2027btl_08). So the row keeps
// the first part as its amount and the second becomes a row of its own, a sickness benefit without a contract.
const ZW_PARTS = /^(pensioenenenandereuitkeringeninvoer_inkpenspanlijst)(\d+)_inkpensuitkzwwwtijdvoor$/;
const zwParts = (answers) => { const hits = answers.filter((a) => ZW_PARTS.test(a.id) && amount(a.v)).filter((a) => { const p = a.id.replace(/uitkzwwwtijdvoor$/, ''); return !answers.some((x) => x.who === a.who && x.id === p + 'puitkink' && amount(x.v)); });
  // not when no income is taxed in the Netherlands (pgaangbelgink Nee): the form then exempts the benefit as well (LV_r2_2026btl_pens10)
  if (!hits.length || answers.some((a) => /_pgaangbelgink$/.test(a.id) && a.v === 'Nee')) return answers; let out = [...answers];
  for (const a of hits) { const [, stem, n] = ZW_PARTS.exec(a.id), p = `${stem}${n}_inkpens`, after = answers.find((x) => x.who === a.who && x.id === p + 'uitkzwwwtijd')?.v;
    const top = Math.max(...out.filter((x) => x.who === a.who).map((x) => +(new RegExp(`^${stem}(\\d+)_`).exec(x.id)?.[1] || 0))) + 1, q = `${stem}${top}_inkpens`;
    out = out.filter((x) => !(x.who === a.who && x.id === p + 'uitkbelast'));
    out.push({ who: a.who, id: p + 'puitkink', type: 'amount', v: a.v, text: null });
    if (amount(after)) out.push(...[['soort', 'select', 'SOORTPENSIOENENANDEREUITKERINGEN9'], ['land', 'select', 'NLD'], ['uitkzwofwazo', 'select', 'SOORTUITKERINGZWOFWAZO1'], ['uitkvrijw', 'radio', 'Nee'], ['uitkzwcontr', 'radio', 'Nee'], ['puitkink', 'amount', after]].map(([k, type, v]) => ({ who: a.who, id: q + k, type, v, text: k === 'soort' ? 'Ziektewetuitkering of WAZO' : null }))); }
  return out; };
// VA BTL: with a business in the Netherlands and one abroad the request asks which part of the entrepreneur's deduction goes to the
// Dutch profit (wondaftperc). The form works the deduction out over all businesses and takes that part of it off the Dutch profit
// (LG_r23_2025btl_t_winst2: 1,200 in the Netherlands and 1,200 in Belgium, deduction 2,400 + 15,738 + 1,200 = 19,338, 50%: 9,669).
// The deduction of a first run with every row counted goes to the facts as the part given (inkwinstondaftrekdeel).
const bizShare = (answers, calc) => { let out = answers;
  for (const a of answers.filter((x) => /_wondaftperc$/.test(x.id) && x.v !== '')) {
    if (!answers.some((x) => x.who === a.who && /_inkwinstland$/.test(x.id) && x.v && x.v !== 'NLD')) continue;
    let all; try { all = calc({ answers, split: EVEN }).people[a.who]; } catch { continue; }
    const pct = Number(String(a.v).replace(',', '.')), X = all?.ondernemersaftrek; if (X == null || !Number.isFinite(pct)) continue;
    const put = (k, v) => ({ who: a.who, id: 'vawinstaftrekinvoer_inkwinst' + k, type: 'amount', v: String(v), text: null });
    out = [...out, put('ondaftrekdeel', Math.round(X * pct / 100)), put('ondaftrektotaal', X)];
    // the foreign businesses count in the world income at what is left of the taxable profit of all businesses, after the Dutch
    // part (LG_r23_2025btl_t_winst2: -14,787 for both, -7,394 in the Netherlands, -7,393 abroad); their MKB exemption joins the
    // base of the rate cut only when the profit of all businesses after the deduction is positive (form: 19,338 + 8,400 + 18,068)
    let nl; try { nl = calc({ answers: abroad(out), split: EVEN }).people[a.who]?.belastbare_winst; } catch { continue; }
    if (nl == null) continue;
    out = [...out, put('btlnetto', Math.round((all.belastbare_winst || 0) - nl)), ...((all.winst_na_ondernemersaftrek || 0) <= 0 ? [put('btlgeenmkb', 1)] : [])]; }
  return out; };
// VA 2027: other work counts EUR 0.25 per km of own transport (the screen says so; probe V6, LG_r91_V6_LG_r23n7_t_ovw_r: 1,000 km = 250,
// result 6,850); the engine has the 0.23 of 2025, so the difference per row joins a fixed cost of that row
const KM = /^(inkomstenoverigwerkinvoer_inkovwpan\d+)_inkovwafvastkm$/;
const km2027 = (answers) => { let out = answers;
  for (const a of answers.filter((x) => KM.test(x.id) && amount(x.v))) { const stem = KM.exec(a.id)[1], km = amount(a.v), extra = Math.ceil(0.25 * km - 1e-9) - Math.ceil(0.23 * km - 1e-9); if (!extra) continue;
    const f = out.find((x) => x.who === a.who && x.id === stem + '_inkovwafvast3');
    out = f ? out.map((x) => x === f ? { ...x, v: String(amount(x.v) + extra) } : x) : [...out, { who: a.who, id: stem + '_inkovwafvast3', type: 'amount', v: String(extra), text: null }]; }
  return out; };
export function prepare(form, answers, calc) { const F = FORMS[form], va = F?.kind === 'VA'; if (va) answers = rights(zwParts(answers)); if (va && F.year >= 2027) answers = km2027(answers); if (va) answers = coEntitled(speurType(embassy(letBegin(groundRent(annuityYears(gifts(alimony(conversions(value2001(extraDeposit(answers)))))))))));
  if (va) answers = partYear(tbsPart(bought(gaps(back(homeAid(reword(resident(answers))), F.year - 2025)))), calc);
  if (va && F.variant === 'BTL') { const before = notQualified(alimonySplit(keepExempt(abroad(box3Dutch(bizShare(answers, calc)))))); answers = worldFix(before, ovOnly(before), calc); }
  if (va) answers = tbsRows(box3Names(travelCap(answers, calc)));
  if (va && F.variant !== 'BTL') answers = foreignProfit(answers, calc);
  // VA NL: a German government pension is exempt whatever the answer on Dutch nationality (probe V3, LG_r92_V3_r: box 1 tax 1,470 all
  // exempt, no premium, to pay 0; the return taxes it for a Dutch national, art. 19 treaty NL-DE)
  if (va && F.variant !== 'BTL') answers = answers.map((a) => /_inkpenspensduitsoverhnat$/.test(a.id) ? { ...a, v: 'Nee' } : a);
  // VA splits the foreign tax on box 3 between partners by the box 3 share (VA LG_r6_2027nl_29: 120, 60 each); the return credits
  // it to the filer (IH LS_r42_a5). This answer, which no screen asks, tells the facts (bronbelasting_box3_naar_aandeel); it also
  // sets the divisor of the foreign exemption in box 1 the request uses: income before the expenses for income provisions and
  // the personal deductions (noemer_voor_aftrekposten; VA LG_r21_2025nl_t_mdg: 347, the law 416)
  if (va) answers = [...answers, { who: 'a', id: 'verdeelinvoer_vabronbox3aandeel', type: 'radio', v: 'Ja', text: null }];
  // VA BTL: a partner at the same address only part of the year, full-year partners chosen (fipsainde Ja, fipkiesca Ja): the request
  // gives the couple one box 3 exemption, 57,684 (DIFFERENCES.md, the partner home group: LG_r10_2025btl_18); the law gives two
  const ja = (re) => answers.some((a) => a.who === 'a' && re.test(a.id) && a.v === 'Ja');
  if (va && F.variant === 'BTL' && answers.some((a) => a.who === 'p') && ja(/_fipsainde$/) && ja(/_fipkiesca$/)) answers = [...answers, { who: 'a', id: 'verdeelinvoer_vaeenhefvrij', type: 'radio', v: 'Ja', text: null }];
  // CA: an insured filer's labour income for the credits keeps the part of the wage not taxed here, as on VA BTL (probe C2,
  // LG_r91_C2_LC_r1_a4_r: labour credit 5,396 on 46,200, general credit 1,941); not insured, it comes off (LC_r1_a1)
  if (F?.kind === 'CA' && answers.some((a) => a.who === 'a' && /_pgaangpremiepl$/.test(a.id) && a.v === 'Ja')) { const free = answers.filter((a) => a.who === 'a' && /_inkwerknlnietbelast$/.test(a.id)).reduce((t, a) => t + amount(a.v), 0);
    if (free) answers = [...answers, { who: 'a', id: 'kwalificatieinvoer_aanvgegkwalifvrijtbtl', type: 'amount', v: String(free), text: null }]; }
  if (F?.kind === 'CA') answers = alimonySplit(answers);   // CA as VA BTL: each partner deducts the alimony the form split to them (LC_r7_d1: 1,933 and 1,932)
  if (F?.kind === 'MIG') answers = zwTwice(payoutAbroad(euPension(cars(bought(answers)))));   // MIG too: box 3 counts what one had on 1 January (LG_r8_mig2025_08: no box 3)
  // MIG with a partner for the whole year (fipsain Ja) or part of it (fipsainde Ja) who files along: each deducts the alimony the form
  // split to them (LG_r14_mig2025_01: 596 and 595)
  if (F?.kind === 'MIG' && answers.some((a) => a.who === 'p') && answers.some((a) => /_fipsain(de)?$/.test(a.id) && a.v === 'Ja')) answers = alimonySplit(answers, true);
  // MIG couple for the whole year: the box 3 benefit of both together is divided by the split (probe P1, LG_r90_mig_P1a: 4,559, 2,279 each);
  // only when both hold part of the split (LG_r12_mig2025_09, split 1 and 0: each keeps the own benefit, 56 and 56)
  if (F?.kind === 'MIG' && answers.some((a) => /_fippartbsn$/.test(a.id) && a.v) && answers.some((a) => /_fipsain$/.test(a.id) && a.v === 'Ja') && ['aang', 'part'].every((w) => answers.some((a) => a.id.endsWith('_verdeelkwalbox3' + w) && amount(a.v) > 0))) answers = [...answers, { who: 'a', id: 'verdeelinvoer_migbox3samen', type: 'radio', v: 'Ja', text: null }];
  // CA and MIG ask the split the same way (verdeel* amounts) and the form follows it (CA LG_r1_ca2025_17: own home 5,350 each)
  return { answers: (F?.calc || F?.try) === 'va' ? wageTax(answers, calc, 2025, va && F.variant !== 'BTL') : answers, split: va || F?.kind === 'CA' ? share(answers) : F?.kind === 'MIG' ? ownHome(answers) : null }; }
// MIG: the addition for private use of every company car counts (art. 3.20 Wet IB 2001); the engine reads only the first car row, so the total
// goes there (LX_M22_pb1: two cars of 1,200, profit 109,735 as the split the form asks over the two periods)
const CAR = /^(.*priveontautoinvoerlijst)(\d+)_wpontautbijzaang$/;
// MIG: a pension of an international organisation counts for the Dutch period only (inkpenseuvpbnlper; LX_M21_pens_3: 600 of 2,000, LX_M18_w_pbf1)
const euPension = (answers) => answers.map((a) => { if (!a.id.endsWith('_inkpenseuvp')) return a; const n = answers.find((b) => b.who === a.who && b.id === a.id + 'bnlper'); return n ? { ...a, v: n.v } : a; });
const cars = (answers) => { const sum = new Map(), out = [];
  for (const a of answers) { const m = CAR.exec(a.id); if (!m) { out.push(a); continue; } const k = a.who + '|' + m[1]; if (!sum.has(k)) sum.set(k, { ...a, id: m[1] + '1_wpontautbijzaang', v: 0 }); sum.get(k).v += amount(a.v); }
  return [...out, ...[...sum.values()].map((a) => ({ ...a, v: String(a.v) }))]; };
// MIG: a capital insurance paid out in the period abroad (bnblkapvbedruitkdatum outside the Dutch period) is no Dutch income: the form
// puts nothing of it in box 1 (LM_r1_s2: arrived 1 July, 2 x 200,000 paid out on 1 January; LM_r1_s1, left 30 June: taxed)
const dutchDays = (answers) => { const end = yday(answers.find((a) => a.id.endsWith('_pgaangeinddat'))?.v), nl = answers.find((a) => a.id.endsWith('_pgaangwoonland'))?.v === 'NLD';
  return end ? (d) => (nl ? d <= end : d > end) : () => true; };
const payoutAbroad = (answers) => { const inNL = dutchDays(answers);
  const rows = new Set(answers.filter((a) => /_bnblkapvbedruitkdatum$/.test(a.id) && yday(a.v) && !inNL(yday(a.v))).map((a) => a.id.replace(/_bnblkapvbedruitkdatum$/, '')));
  if (!rows.size) return answers;   // the payout stays in the actual return of box 3 (bnblkapwruitk, LM_r1_s2: 397,600)
  const paid = answers.filter((a) => /_bnblkapvbedruitk$/.test(a.id) && rows.has(a.id.replace(/_bnblkapvbedruitk$/, '')));
  return [...answers.map((a) => paid.includes(a) ? { ...a, v: '0' } : a), ...paid.filter((a) => !answers.some((b) => b.id === a.id.replace(/_bnblkapvbedruitk$/, '_bnblkapwruitk'))).map((a) => ({ ...a, id: a.id.replace(/_bnblkapvbedruitk$/, '_bnblkapwruitk') }))]; };
// MIG: a Ziektewet benefit after a temporary contract ended (inkpensuitkzwwwtijdmig) with a part not taxed in the Netherlands: the
// form counts that part twice in "Vrijstelling box 1" (LM_r1_p1, LG_r8_mig2025_07, LG_r11_mig2025_06: 500 + 500 + 500 + 500 = 2,000
// with three rows of 500). A form quirk we follow (README, "Where the form and the law differ").
const zwTwice = (answers) => { const rows = new Set(answers.filter((a) => /_inkpensuitkzwwwtijdmig$/.test(a.id) && amount(a.v)).map((a) => a.who + '|' + a.id.replace(/_inkpensuitkzwwwtijdmig$/, '')));
  return rows.size ? answers.map((a) => /_inkpensuitkbelastdeel$/.test(a.id) && rows.has(a.who + '|' + a.id.replace(/_inkpensuitkbelastdeel$/, '')) ? { ...a, v: String(2 * amount(a.v)) } : a) : answers; };
// MIG asks the property per person: a home on the filer's own screen is the filer's, unless the form's split says otherwise (LS_r21_e1_mig_partner_stays)
const ownHome = (answers) => { const s = share(answers); return !s?.eigen_woning && answers.some((a) => a.who === 'a' && /_onrzaakpersit$/.test(a.id)) && answers.some((a) => a.who === 'p') ? { ...s, eigen_woning: 100 } : s; };
