import { T, fill as holes } from './lang.js'; import { hasPartner, alone, joint, BIZ } from './flow.js';
// Menu and order of the screens of the forms other than the IH return (app/forms.js), from spec/<form>.flow.json (build/flows.mjs).
// A screen below a menu item comes with the tick on that item's screen; per person ("each") for the filer and, with a partner, the partner.
const any = (E, c, v = 'Ja') => E.all(c).some((x) => x.v === v), neither = (E) => any(E, 'fipkies2', '2');
const two = (E) => hasPartner(E) && !neither(E);
// The screens of a business follow the rules of the IH return (app/flow.js): the gates worked out from the walks of these forms took the wrong
// question (M form: no profit calculation unless "vrijgestelde winst" was Ja). A business abroad has no such screens.
const inland = (E) => any(E, 'wondbuit', 'Nee') || !E.all('wondbuit').length && any(E, 'wondond');
const business = (E, [, , gate, want = 'Ja']) => inland(E) && (!gate || [gate].flat().some((c) => any(E, c, want)));
// the bank and other assets screen: ticked, and not only the total of the bank accounts (as app/flow.js box())
const assets = (E, c) => c === 'bnblvarab' || !any(E, 'bnblvarmeer', 'Nee') || E.all('bnblvardiv').length > 0;
// provisional assessment: with the total under the limit (bnblvarmeer Nee) its walks skip bank accounts, crypto and other assets; bank accounts still come with green savings ticked
const vaAssets = (E, c) => !['bnblvarbnk', 'bnblvarcrypto', 'bnblvarovbez'].includes(c) || !any(E, 'bnblvarmeer', 'Nee') || c === 'bnblvarbnk' && any(E, 'bnblvarbnkgroen');
// the tick that brings in a screen on the IH return (app/flow.js), where build/flows.mjs picked another box from the walks (VA BTL: the partner's
// "andere inkomensvoorzieningen" hung on the box for old deductions, so it never came for the partner); used when the form has that box
const IH_TICK = { andereinkomensvoorzieningeninvoer: 'aftvaruitgikv', restantpersoonsgebondenaftrekinvoer: 'aftvarrest' };
export const divide = (E) => hasPartner(E) && (joint(E) || alone(E) || !E.all('fipgez').length) && !any(E, 'fipkies1', 'Nee') && !neither(E);
function on(s, E, w, va) {
  if (s.key.startsWith('partnerinvoer/')) return hasPartner(E) && E.all('fippartbsn').some((x) => x.v);
  if (s.key.startsWith('verdeelinvoer/')) return divide(E);
  if (s.key.endsWith('/verdeelkwal')) return hasPartner(E);   // the split of the ownership: every walk with this screen had a partner
  // the business deduction: only for whoever had a business (no walk of the M or C form showed it with "Had u een onderneming?" Nee)
  if (s.key.startsWith('ondernemersaftrek/') && E.where.has('wondond')) { const p = w === 'p' ? 'part' : 'aang', per = ['wondondib', 'wondondmg'].filter((c) => E.all(c + p).length); return per.length ? per.some((c) => any(E, c + p)) : w !== 'p' && any(E, 'wondond'); }
  // the actual return of box 3: as on the IH return (app/flow.js), only with a box 3 base or when asked for (no walk with "meer dan ..." Nee showed it)
  if (s.key.startsWith('opgaafwerkelijkrendementinvoer/')) return any(E, 'owrverzoek') || E.box3();
  const biz = BIZ.find(([key]) => key.split('/')[1] === s.key.split('/')[1]); if (biz) return business(E, biz);
  const ih = IH_TICK[s.key.split('/')[0]], g = ih && s.gate && E.where.has(ih) ? { ...s.gate, c: ih } : s.gate; if (!g) return true;
  if (g.v != null) return any(E, g.c, g.v);
  if (!any(E, g.c) || (g.c.startsWith('bnblvar') && !(va ? vaAssets : assets)(E, g.c))) return false;
  if (w === 'g' || w === 'a' && !E.all(g.c + 'a').length && !E.all(g.c + 'p').length) return true;   // no boxes per person below the tick: the filer
  return any(E, g.c + w); }
// the menu names of the practice form carry the names of the made-up persons of the walks
const named = (t) => t.replace(/ Blanco$/, ' {aangever}').replace(/ Partner$/, ' {partner}');
export function formSteps(F, E) { const out = [], name = { aangever: E.name('a'), partner: E.name('p') }, people = two(E) ? ['a', 'p'] : ['a'];
  const va = F.screens.some((s) => s.key.endsWith('/bnblvartitel'));   // provisional assessment: only the bank accounts depend on "more than the bank total", as its walks show
  const fill = (s) => { if (/^Persoonlijke gegevens (van )?\{aangever\}$/.test(s)) return T('Uw persoonlijke gegevens'); /* as on the income tax return: 'Uw persoonlijke gegevens', not 'Persoonlijke gegevens (van) u' */ const v = []; const t = s.replace(/\{(\w+)\}/g, (_, k) => { v.push(name[k] || ''); return '{{}}'; }); return holes(T(t), v); };
  let up = true; for (const s of F.screens) { if (!s.level) up = s.gate ? on(s, E, 'g', va) : true; if (s.level && !up) continue;
    for (const w of s.who === 'each' ? people : ['g']) if (on(s, E, w, va)) out.push({ key: s.key, who: w, nav: fill(named(s.nav)), sub: s.who === 'each' && people.length > 1 ? E.name(w) : undefined, level: s.level }); }
  out.push({ key: 'result', who: 'g', nav: T(F.result?.[0]?.nav || 'Overzicht'), level: 0 }, { key: 'end', who: 'g', nav: T('Einde'), level: 0 }); return out; }
