// The calculation part of the print (pdf): the order and the wording of a tax return's own calculation overview, built only from the
// engine's figures (r, per person) and from the answers (names of employers, the house, bank accounts, debts). Nothing is calculated here
// except the bases shown beside a rate and the shares shown as a percentage. Where the engine gives no figure, the line is left out.
// Rates printed beside the amounts come from the laws, as figures of the engine (tarief_*, percentage_*), so a new year needs no edit here.
const P = (v, min = 0) => ((v || 0) * 100).toLocaleString('nl-NL', { minimumFractionDigits: min, maximumFractionDigits: 2 });

// ctx: { el, T, L, eur(no sign form), r (people), who ['a','p'], name(w), answers (list), num(text) }
export function calcPrint({ el, T, L, r, who, name, answers, num, euro }) {
  const out = [], two = Object.keys(r).length > 1, m = (v) => euro(Math.round(v)), n = (x, k) => Math.round(x?.[k] || 0), any = (k) => Math.max(0, ...Object.values(r).map((x) => n(x, k)));
  const row = (label, amt, o = {}) => el('div', { class: 'cl' + (o.cls ? ' ' + o.cls : '') }, el('span', { class: 'l' }, label), el('span', { class: 's' }, o.sign || ''), el('span', { class: 'a' }, amt == null ? '' : m(amt)));
  const pct = (label, rate, base) => L`${label}: ${rate}% van ${base}`, head = (label, amt, cls = '') => row(label, amt, { cls: 'h ' + cls });
  const tbl = (cols, rows) => el('table', { class: 'ct' }, el('thead', {}, el('tr', {}, cols.map((c) => el('th', { scope: 'col' }, c)))), el('tbody', {}, rows.map((x) => el('tr', {}, typeof x === 'string' ? el('td', { class: 'cn', colSpan: cols.length }, x) : x.map((c, i) => el('td', { class: i === x.length - 1 && typeof c === 'string' && c.startsWith('€') ? 'num' : /^[A-Z]{2}\d{2}[A-Z0-9]{10,}$/.test(c) ? 'iban' : null }, ...(/^[A-Z]{2}\d{2}[A-Z0-9]{10,}$/.test(c) ? [el('div', {}, c.slice(0, 11)), el('div', {}, c.slice(11))] : [c])))))));
  const A = (code, w) => answers.filter((x) => x.id.endsWith('_' + code) && (!w || x.who === w || x.who === 'g'));
  // list rows (employers, bank accounts, debts): fields of one entry share the id up to the last underscore
  const list = (codes, w) => { const g = new Map(); for (const [i, c] of codes.entries()) for (const x of A(c, w)) { const k = x.id.slice(0, x.id.lastIndexOf('_')); (g.get(k) || g.set(k, {}).get(k))[c] = x; } return [...g.values()].filter((e) => codes.some((c) => e[c])); };
  const val = (e, c) => e?.[c]?.text ?? e?.[c]?.v ?? '';
  const amt = (e, c) => (e?.[c] ? num(e[c].v) || 0 : 0);
  const grp4 = (s) => s.replace(/\s+/g, '').replace(/(.{4})/g, '$1 ').trim();
  const share = (x) => (n(x, 'gezamenlijke_grondslag_sparen_en_beleggen') ? x.grondslag_sparen_en_beleggen / x.gezamenlijke_grondslag_sparen_en_beleggen : 1);
  const box3 = (x) => n(x, 'voordeel_box3') || n(x, 'belastbaar_inkomen_box3') || n(x, 'grondslag_sparen_en_beleggen');
  const net = (x) => (x.te_betalen || 0);
  const people = who.map((w) => [w, r[w]]);
  const sp = ['a', 'p'].filter((w) => r[w]).map((w) => [w, r[w]]);
  const total = (x) => (net(x) >= 0 ? T('Te betalen') : T('Terug te krijgen'));

  // ---- summary
  out.push(el('h2', { class: 'ph' }, T('Overzicht belasting en premies')));
  out.push(el('h3', { class: 'sh' }, sp.some(([, x]) => box3(x)) ? T('Overzicht belasting, inkomen en vermogen') : T('Overzicht belasting en inkomen')));
  const zvwAny = sp.some(([, x]) => n(x, 'bijdrage_zvw'));
  if (zvwAny) out.push(head(T('Inkomstenbelasting en premie volksverzekeringen')));
  for (const [w, x] of sp) out.push(row(`${net(x) >= 0 ? T('Te betalen inkomstenbelasting en premie volksverzekeringen') : T('Terug te krijgen inkomstenbelasting en premie volksverzekeringen')}${sp.length > 1 ? ' ' + name(w) : ''}`, Math.abs(net(x)), { cls: 'sum' }));
  if (zvwAny) { out.push(head(T('Bijdrage Zorgverzekeringswet'))); for (const [w, x] of sp) if (n(x, 'bijdrage_zvw')) out.push(row(`${T('Te betalen bijdrage Zorgverzekeringswet')}${sp.length > 1 ? ' ' + name(w) : ''}`, n(x, 'bijdrage_zvw'), { cls: 'sum' })); }
  out.push(el('p', { class: 'yel' }, sp.length > 1 ? T('Deze bedragen zijn exclusief eventuele belastingrente. U kunt geen rechten ontlenen aan deze bedragen of de berekening ervan.') : T('Dit bedrag is exclusief eventuele belastingrente. U kunt geen rechten ontlenen aan dit bedrag of de berekening ervan.')), el('p', { class: 'yel' }, zvwAny ? T("De details van de berekening ziet u hierna bij 'Berekening inkomstenbelasting en premie volksverzekeringen' en bij 'Berekening bijdrage Zorgverzekeringswet'.") : T("De details van de berekening ziet u hierna bij 'Berekening inkomstenbelasting en premie volksverzekeringen'.")));
  if (sp.some(([, x]) => box3(x) && n(x, 'gezamenlijke_rendementsgrondslag'))) { out.push(head(T('Vermogen voor inkomensafhankelijke regelingen, zoals toeslagen'))); for (const [w, x] of sp) if (n(x, 'gezamenlijke_rendementsgrondslag')) out.push(row(`${T('Rendementsgrondslag')} ${name(w)}`, n(x, 'gezamenlijke_rendementsgrondslag') * share(x))); }
  out.push(head(T('Verzamelinkomen'))); for (const [w, x] of sp) out.push(row(`${T('Verzamelinkomen')} ${sp.length > 1 ? name(w) : ''}`.trim(), n(x, 'verzamelinkomen')));

  // ---- one block per person
  for (const [w, x] of people) {
    const nm = name(w), G = n(x, 'belastbaar_inkomen_box1'), hoofd = (k) => el('h3', { class: 'ph2' }, k), deel = w === 'a' || !two ? T('Uw deel') : `${T('Deel')} ${nm}`;
    out.push(el('div', { class: 'pb' }));
    out.push(el('h2', { class: 'ph' }, people.length > 1 ? nm : T('Inkomstenbelasting')));
    out.push(head(`${T('Berekening inkomstenbelasting en premie volksverzekeringen')}: ${nm}`));
    out.push(head(total(x), Math.abs(net(x)), 'big'));
    out.push(hoofd(T('Inkomen')));
    out.push(head(n(x, 'persoonsgebonden_aftrek_box1') ? T('Box 1: werk en woning, aftrekposten') : T('Box 1: werk en woning'), n(x, 'inkomen_box1')));
    out.push(head(T('Inkomsten uit werk en woning')), head(T('Inkomsten uit werk en woning')));
    // work
    const jobs = list(['inkwerksoort', 'inkwerkwg', 'inkwerknlloon', 'inkwerknlfooi'], w);
    if (n(x, 'loon_tegenwoordige_arbeid') || jobs.length) {
      out.push(head(T('Inkomsten uit werk'), n(x, 'loon_tegenwoordige_arbeid')), head(T('Inkomsten uit werk')));
      out.push(tbl([T('Soort inkomsten'), T('Land'), T('Werkgever'), ''], jobs.map((e) => [T(val(e, 'inkwerksoort') || 'Loon in Nederland'), T('Nederland'), val(e, 'inkwerkwg'), m(amt(e, 'inkwerknlloon') + amt(e, 'inkwerknlfooi'))])));   // the form shows wage plus tips per employer (LS_r42_q1, LS_r42_o8)
      out.push(row(T('Totaal inkomsten uit werk'), n(x, 'loon_tegenwoordige_arbeid')));
    }
    // the buy-out of a Dutch lijfrente: the form shows it as negative payments for income provisions, not as pension (user's decision 2026-12-24; LS_r44_p1/p2)
    if (n(x, 'afkoop_lijfrente_getoond')) out.push(head(T('Negatieve uitgaven voor inkomensvoorzieningen'), n(x, 'negatieve_uitgaven_inkomensvoorzieningen') + n(x, 'afkoop_lijfrente_getoond')));
    // own home
    const homes = list(['onrzaakpc', 'onrzaakhuis', 'onrzaaktoev', 'onrzaakgem', 'onrzaakland', 'onrzaakwoz', 'onrzaaksitaangstart', 'onrzaaksitaangstartdat'], 'g'), forfait = any('eigenwoningforfait'), kosten = any('aftrekbare_kosten_eigen_woning') - any('rente_bouwdepot_eigen_woning'),   // the form takes the bouwdepot interest off the deductible interest (LS_r42_q1)
       debts = list(['hypnaam', 'hypreknr', 'hyprente', 'hypwon'], 'g').filter((e) => val(e, 'hypwon') !== 'Nee');
    // which property stands where: the own home table lists the homes that were the main home (or count as such), box 3 lists the others (LS_r42_o8)
    const prop = (e) => { const k = Object.values(e)[0].id.match(/onroerendezaakinvoerlijst(\d+)_/)?.[1], of = (c) => answers.filter((y) => y.id.endsWith('_' + c) && (!k || y.id.includes(`onroerendezaakinvoerlijst${k}_`))).map((y) => y.text ?? y.v);
      const sits = of('onrzaakpersit').map(String), yes = (c) => of(c).includes('Ja'), main = sits.some((t) => t.includes('hoofdverblijf')), empty = sits.some((t) => t.startsWith('Woning: leegstaand')), care = empty && yes('onrzaakverleeg'), posted = empty && !care && yes('onrzaakuitg');
      return { own: !sits.length || main || care || posted || (empty && (yes('onrzaaktoehfd') || (yes('onrzaakvroehfd') && yes('onrzaaktekoop')))), note: main ? T('woning was hoofdverblijf') : posted ? T('tijdelijk uitgezonden of overgeplaatst') : null, posted };
    };
    const mine = homes.map((e) => [e, prop(e)]).filter(([, p]) => p.own), let3 = homes.filter((e) => !prop(e).own), addr = (e) => `${val(e, 'onrzaakpc')} ${val(e, 'onrzaakhuis')}${val(e, 'onrzaaktoev')}`.trim();
    const from = (e) => (val(e, 'onrzaaksitaangstart') === 'Nee' && /^\d\d-\d\d(-\d{4})?$/.test(val(e, 'onrzaaksitaangstartdat') || '') ? val(e, 'onrzaaksitaangstartdat').slice(0, 5) : '01-01');   // typed as dd-mm or as a full date
    // with more than one home the form shows the forfait of each (art. 3.112: a percentage of the WOZ value, for the days of the period)
    const perHome = (e, p) => { const woz = amt(e, 'onrzaakwoz'), [d, mo] = from(e).split('-').map(Number), days = (Date.UTC(2025, 11, 31) - Date.UTC(2025, mo - 1, d)) / 864e5 + 1;
      const year = woz > 1330000 ? (p.posted ? 7315 : 4655) + 0.0235 * (woz - 1330000) : woz * (p.posted ? 0.0055 : [[12500, 0], [25000, 0.001], [50000, 0.002], [75000, 0.0025], [1330000, 0.0035]].find(([top]) => woz <= top)[1]); return Math.floor(year * days / 365 + 1e-6); };
    // payouts of a capital insurance are their own box 1 item on the form, not part of the own home (LS_r42_a5)
    // (a policy from before 2001 that is not an own-home policy; the detail rows only for the route that caps the payout at 123,428)
    const kv = n(x, 'voordeel_kapitaalverzekering_voor_2001'), home = n(x, 'saldo_eigen_woning') - kv, kvPaid = n(x, 'uitkering_getoond');
    if (kv) out.push(head(T('Uitkeringen uit een kapitaalverzekering'), kv), head(T('Uitkeringen uit een kapitaalverzekering')), ...(kvPaid ? [row(T('Uitkering'), kvPaid), row(T('Vrijgesteld deel'), 0), row('', kvPaid), row(T('Premie niet-vrijgesteld deel van de uitkering'), n(x, 'premies_getoond'), { sign: '-' })] : []), row(T('Belastbaar deel van de uitkeringen uit een kapitaalverzekering'), kv, { sign: '-' }));
    if (home || forfait) {
      out.push(head(T('Eigen woning'), home), head(T('Eigen woning')), head(T('Inkomsten uit eigen woning')));
      const several = mine.length > 1;
      out.push(tbl([`${T('Postcode en huisnummer')}`, T('Periode'), T('WOZ-waarde'), T('Eigendom'), T('Eigenwoningforfait')], mine.flatMap(([e, p]) => [[addr(e), T(`${from(e)}-2025 tot en met 31-12-2025`).replace(' tot en met ', ' t/m '), m(amt(e, 'onrzaakwoz')), '100,0%', m(several ? perHome(e, p) : forfait)], ...(several && p.note ? [p.note] : [])])));
      if (!several) out.push(el('p', { class: 'cn' }, mine[0]?.[1].note || T('woning was hoofdverblijf'))); else out.push(row('', forfait, { sign: '+' }));
      out.push(row(T('Totaal inkomsten uit eigen woning'), forfait));
      out.push(head(T('Aftrekbare uitgaven eigen woning')));
      for (const e of debts) out.push(row(`${T('Aftrekbare rente van schuld')} ${val(e, 'hypnaam').trim()}, ${grp4(val(e, 'hypreknr'))}`, amt(e, 'hyprente')));
      // the interest and the financing costs of the loans, as the engine adds them up (the bouwdepot interest comes off the interest)
      const bd = any('rente_bouwdepot_eigen_woning'), fin = any('financieringskosten_getoond');
      if (bd) out.push(row(T('Rente over verbouwings- of nieuwbouwdepot'), bd), row(T('Aftrekbare rente voor de eigen woning'), any('rente_eigen_woning_getoond') - bd));
      if (fin) out.push(row(T('Aftrekbare financieringskosten'), fin));
      out.push(row(T('Totaal aftrekbare uitgaven eigen woning'), kosten), row(T('Totaal inkomsten uit eigen woning'), forfait), row(T('Totaal aftrekbare uitgaven eigen woning'), kosten), row(T('Totaal eigen woning'), forfait - kosten, { sign: '-' }));
      out.push(row(w === 'a' || !two ? T('Uw deel') : `${T('Deel')} ${nm}`, home));
    }
    // business (only figures the engine returns; the profit per business is not a figure of its own)
    if (n(x, 'winst_voor_investeringsaftrek') || n(x, 'belastbare_winst')) {
      const biz = list(['wondnaam'], 'g');
      out.push(head(T('Winst uit onderneming'), n(x, 'winst_voor_investeringsaftrek')), head(T('Winst uit onderneming')));   // the form heads the block with the profit before the deductions (LS_r42_c2)
      const typed = biz.map((e, i) => answers.find((y) => y.id.endsWith('_wsamenwinverdrestwinaang') && y.who === w + (i + 1))), open = typed.filter((y) => !y).length;
      biz.forEach((e, i) => { const pa = typed[i]; out.push(row(`${T('Fiscalewinstberekening')} ${val(e, 'wondnaam')}`.trim(), pa ? num(pa.v) || 0 : open === 1 ? n(x, 'winst_voor_investeringsaftrek') - typed.reduce((t, y) => t + (y ? num(y.v) || 0 : 0), 0) : null)); });   // one business without a typed profit gets the rest of the total   // the profit per business is typed in, so it is printed from the answers
      out.push(row(T('Saldo fiscalewinstberekening'), n(x, 'winst_voor_investeringsaftrek'), { sign: '+' }), row(T('Winst uit onderneming'), n(x, 'winst_voor_investeringsaftrek'), { sign: '-' }));
      out.push(head(T('Ondernemersaftrek'), n(x, 'ondernemersaftrek')));
      if (n(x, 'zelfstandigenaftrek')) out.push(row(T('Zelfstandigenaftrek'), n(x, 'zelfstandigenaftrek')), row(T('Niet-gerealiseerde zelfstandigenaftrek 2025'), n(x, 'verrekende_niet_gerealiseerde_zelfstandigenaftrek')), row('', n(x, 'zelfstandigenaftrek'), { sign: '-' }));
      out.push(row(T('Totaal ondernemersaftrek'), n(x, 'ondernemersaftrek'), { sign: '-' }));
      if (n(x, 'mkb_winstvrijstelling')) out.push(row(L`${T('Mkb-winstvrijstelling')} (${P(x.percentage_mkb_winstvrijstelling, 2)}% van ${m(n(x, 'winst_na_ondernemersaftrek'))})`, n(x, 'mkb_winstvrijstelling')));
      out.push(row(T('Subtotaal'), n(x, 'winst_voor_investeringsaftrek') - n(x, 'belastbare_winst'), { sign: '+' }), row(T('Belastbare winst uit onderneming'), n(x, 'belastbare_winst'), { sign: '-' }));   // Subtotaal: all deductions together, profit minus Subtotaal is the taxable profit (LS_r42_c2: 2.470 + 628 = 3.098)
    }
    if (!(n(x, 'belastbare_winst') && (n(x, 'inkomen_box1_voor_persoonsgebonden_aftrek') || n(x, 'inkomen_box1')) === n(x, 'belastbare_winst'))) out.push(row(T('Totaal inkomsten uit werk en woning'), n(x, 'inkomen_box1_voor_persoonsgebonden_aftrek') || n(x, 'inkomen_box1'), { sign: '+' }));   // a business-only return has no such row (LS_r42_c2)
    // personal deductions: the care costs and gifts as the engine returns them, the gift per organisation as typed in
    const pga = n(x, 'persoonsgebonden_aftrek_box1');
    if (pga) {
      const hulp = Object.values(r).reduce((t, y) => t + n(y, 'eigen_geneeskundige_hulp'), 0), zk = any('gezamenlijke_aftrek_zorgkosten'), gg = any('gezamenlijke_andere_giften');
      out.push(head(T('Persoonsgebonden aftrek')));
      if (zk || hulp) out.push(head(T('Zorg'), n(x, 'aftrek_specifieke_zorgkosten')), head(T('Zorg')), row(T('Geneeskundige hulp'), hulp), row(T('Totaal'), hulp, { sign: '+' }), row(T('Drempel'), any('drempel_zorgkosten')), row(T('Aftrekbare zorgkosten'), zk, { sign: '-' }), row(deel, n(x, 'aftrek_specifieke_zorgkosten')));
      if (gg) {
        out.push(head(T('Giften'), n(x, 'aftrek_andere_giften') + n(x, 'aftrek_periodieke_giften')), head(T('Giften')), head(T('Gewone giften')));
        for (const e of list(['aftgiftanb', 'aftgiftnaamanbi', 'aftgifttot'], 'g')) out.push(row(val(e, 'aftgiftnaamanbi'), null), row(val(e, 'aftgiftanb') === 'Nee' ? T('Geen ANBI') : 'ANBI', amt(e, 'aftgifttot')));
        out.push(row('', gg, { sign: '+' }), row('', gg, { sign: '+' }), row(T('Drempel gewone giften'), any('drempel_giften')), row(T('Totaal aftrek gewone giften'), any('gezamenlijke_aftrek_andere_giften'), { sign: '-' }), row(T('Aftrekbare giften'), any('gezamenlijke_aftrek_andere_giften'), { sign: '+' }), row(deel, n(x, 'aftrek_andere_giften')));
      }
      out.push(row(T('Totaal persoonsgebonden aftrek'), pga, { sign: '+' }), row(T('Totaal inkomsten uit werk en woning'), n(x, 'inkomen_box1_voor_persoonsgebonden_aftrek')), row(T('Persoonsgebonden aftrek verrekend in box 1'), pga));
    }
    out.push(row(T('Totaal box 1: werk en woning'), n(x, 'inkomen_box1'), pga ? { sign: '-' } : {}));
    // box 2
    if (n(x, 'inkomen_aanmerkelijk_belang')) {
      const ab = n(x, 'inkomen_aanmerkelijk_belang');
      out.push(head(T('Box 2: aanmerkelijk belang'), ab), head(T('Voordeel uit aanmerkelijk belang')), head(T('Voordeel uit aanmerkelijk belang')), head(T('Voordeel uit aanmerkelijk belang'), ab), head(T('Voordeel uit aanmerkelijk belang')));
      out.push(row(T('Reguliere voordelen, zoals dividend'), n(x, 'reguliere_voordelen_getoond')), row(T('Vervreemdingsvoordelen, zoals verkoopwinst op aandelen'), n(x, 'vervreemdingsvoordelen_getoond')), row(T('Fictief regulier voordeel'), n(x, 'fictief_regulier_voordeel')));
      out.push(row(T('Totaal voordeel uit aanmerkelijk belang'), ab, { sign: '+' }), row(T('Totaal voordeel uit aanmerkelijk belang'), ab), row(T('Totaal box 2: aanmerkelijk belang'), ab));
    }
    // box 3
    if (box3(x) || n(x, 'gezamenlijke_banktegoeden') || n(x, 'gezamenlijke_overige_bezittingen')) {   // also when the benefit taken is 0 (LS_r42_q1)
      const banks = list(['bnblbankrktproduct', 'bnblbankrktland', 'bnblbankrktiban', 'bnblbankrktwrde'], 'g');
      // the bank lines hold only the listed accounts (premium deposits count as bank savings in the return calculation, not here: LS_r42_q1); box 3 and its total show the benefit taken, which is the actual return when that is lower (LS_r42_o8)
      const accounts = banks.length ? banks.reduce((t, e) => t + amt(e, 'bnblbankrktwrde'), 0) : n(x, 'gezamenlijke_banktegoeden'), taken = n(x, 'in_aanmerking_te_nemen_voordeel_box3');
      out.push(head(T('Box 3: sparen en beleggen'), taken), head(T('Fictief rendement')), head(T('Bankrekeningen'), accounts));
      out.push(tbl([T('Bank'), T('Land'), T('IBAN (rekeningnummer)'), T('Saldo op 01-01-2025')], banks.map((e) => [val(e, 'bnblbankrktproduct').trim(), T(val(e, 'bnblbankrktland')).replace(/^[A-Z]{3} /, ''), val(e, 'bnblbankrktiban').replace(/\s+/g, ''), m(amt(e, 'bnblbankrktwrde'))])));
      out.push(row(T('Bankrekeningen in box 3'), accounts));
      const estateValue = any('waarde_onroerende_zaken');   // the joint figure, shown with each partner (LS_r42_o8)
      if (estateValue) out.push(head(T('Onroerende zaken'), estateValue), head(T('Onroerende zaken')), ...let3.map((e) => row(`${addr(e)}, ${T('gemeente')} ${val(e, 'onrzaakgem')}`, let3.length === 1 ? estateValue : null)), row(T('Onroerende zaken in box 3'), estateValue, { sign: '+' }));
      // the other categories hold what was typed in per category (the engine returns only the total of them)
      const sumA = (c) => A(c, 'g').reduce((t, y) => t + (num(y.v) || 0), 0), has = (c) => A(c, 'g').length > 0, kap = sumA('bnblkapvwaarde');
      if (has('bnblkapvwaarde')) out.push(head(T('Kapitaalverzekeringen'), kap), head(T('Kapitaalverzekeringen')), row(T('Niet-vrijgestelde kapitaalverzekeringen'), kap), row(T('Belast bedrag kapitaalverzekeringen'), kap));
      if (has('bnblcontantbdrg')) out.push(row(L`Contant geld (€ 1 min de vrijstelling van ${m(n(x, 'vrijstelling_contant_geld'))})`, n(x, 'gezamenlijk_contant_geld_belast')));
      for (const [c, lab] of [['bnblcryptowrde0101', 'Cryptobezittingen'], ['bnbluitgeldwrd0101', 'Uitgeleend geld'], ['bnblpuwrd0101', 'Rechten op periodieke uitkeringen'], ['bnblovbovbe', 'Overige bezittingen'], ['bnblprdepotwrd0101', 'Premiedepots']]) if (has(c)) out.push(row(T(lab), sumA(c)));
      out.push(row('', n(x, 'gezamenlijke_banktegoeden') + n(x, 'gezamenlijke_overige_bezittingen'), { sign: '+' }), row(T('Heffingsvrij vermogen'), n(x, 'heffingvrij_vermogen')), row('', n(x, 'heffingvrij_vermogen'), { sign: '+' }), row(T('Grondslag sparen en beleggen'), n(x, 'gezamenlijke_grondslag_sparen_en_beleggen'), { sign: '-' }));
      out.push(row(w === 'a' || !two ? T('Uw deel') : `${T('Deel')} ${nm}`, n(x, 'grondslag_sparen_en_beleggen')), row(T('Voordeel sparen en beleggen (fictief)'), n(x, 'voordeel_box3')));
      const rg = n(x, 'gezamenlijke_rendementsgrondslag') || n(x, 'gezamenlijke_banktegoeden'), bk = n(x, 'gezamenlijke_banktegoeden');
      if (bk) out.push(row(T('Bank- en spaarrekeningen'), bk), row(`x ${P(x.percentage_banktegoeden, 2)}% =`, bk * (x.percentage_banktegoeden || 0)));
      if (n(x, 'gezamenlijke_overige_bezittingen')) out.push(row(T('Beleggingen en andere vermogensbestanddelen'), n(x, 'gezamenlijke_overige_bezittingen')), row(`x ${P(x.percentage_overige_bezittingen, 2)}% =`, Math.floor(n(x, 'gezamenlijke_overige_bezittingen') * (x.percentage_overige_bezittingen || 0))));
      if (n(x, 'rendement_afgerond')) out.push(row(T('Grondslag rendementsberekening'), rg, { sign: '+' }), row('', n(x, 'rendement_afgerond'), { sign: '+' }));
      out.push(row(`${T('Grondslag sparen en beleggen')} (${m(rg)} - ${m(n(x, 'heffingvrij_vermogen'))})`, n(x, 'gezamenlijke_grondslag_sparen_en_beleggen')));
      out.push(row(w === 'a' || !two ? T('Uw grondslag sparen en beleggen') : L`Grondslag ${nm} sparen en beleggen`, n(x, 'grondslag_sparen_en_beleggen')));
      out.push(el('div', { class: 'cl' }, el('span', { class: 'l' }, `${w === 'a' || !two ? T('Uw aandeel') : `${T('Aandeel')} ${nm}`} (${m(n(x, 'grondslag_sparen_en_beleggen'))} / ${m(rg)})`), el('span', { class: 's' }), el('span', { class: 'a' }, `${(Math.floor(n(x, 'grondslag_sparen_en_beleggen') / (rg || 1) * 10000) / 100).toLocaleString('nl-NL', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} %`)));
      if (n(x, 'rendement_afgerond')) out.push(row(`${T('Voordeel sparen en beleggen')} (${(Math.floor(n(x, 'grondslag_sparen_en_beleggen') / (rg || 1) * 10000) / 100).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}% x ${m(n(x, 'rendement_afgerond'))})`, n(x, 'voordeel_box3')));
      out.push(row(T('Voordeel sparen en beleggen'), n(x, 'voordeel_box3')));
      // actual return: only the bank interest (typed in) and the totals are known; the other categories need a calculation the laws do not make
      const gw = n(x, 'gezamenlijk_werkelijk_rendement');
      if (gw) {
        out.push(head(T('Werkelijk rendement')));
        if (has('bnblbankrktrente')) out.push(row(T('Bankrekeningen'), sumA('bnblbankrktrente')));
        // the engine has no figure for the return on property: it is what is left of the total (not with box 3 debts, whose interest is in it too)
        const shown = ['rendement_beleggingen_getoond', 'rendement_kapitaalverzekering_getoond', 'rendement_contant_getoond', 'rendement_crypto_getoond', 'rendement_uitgeleend_getoond', 'rendement_rechten_getoond', 'rendement_overig_getoond', 'rendement_depot_getoond'];
        const estate = gw - sumA('bnblbankrktrente') - Object.values(r).reduce((t, y) => t + shown.reduce((q, k) => q + n(y, k), 0), 0);
        if (estate && let3.length && let3.every((e) => ['', 'NLD', 'Nederland'].includes(val(e, 'onrzaakland'))) && !list(['hypnaam', 'hypwon'], 'g').some((e) => val(e, 'hypwon') === 'Nee')) out.push(row(T('Onroerende zaken in Nederland'), estate));
        // the actual return per kind of asset, as the engine adds it up (the form shows the joint figure with each partner)
        const jt = (k) => Object.values(r).reduce((t, y) => t + n(y, k), 0);
        for (const [k, lab] of [['rendement_beleggingen_getoond', 'Beleggingen'], ['rendement_kapitaalverzekering_getoond', 'Kapitaalverzekeringen'], ['rendement_contant_getoond', 'Contant geld'], ['rendement_crypto_getoond', 'Cryptobezittingen'], ['rendement_uitgeleend_getoond', 'Uitgeleend geld'], ['rendement_rechten_getoond', 'Rechten op periodieke uitkeringen'], ['rendement_overig_getoond', 'Overige bezittingen'], ['rendement_depot_getoond', 'Premiedepots']]) if (jt(k)) out.push(row(T(lab), jt(k)));
        out.push(row('', gw, { sign: '+' }), row(T('Voordeel sparen en beleggen (werkelijk)'), gw), row(w === 'a' || !two ? T('Uw voordeel sparen en beleggen') : `${T('Voordeel sparen en beleggen')} ${nm}`, n(x, 'toegerekend_werkelijk_rendement')));
      }
      out.push(row(T('Totaal box 3: sparen en beleggen'), taken));
    }
    out.push(row(T('Verzamelinkomen'), n(x, 'verzamelinkomen'), { sign: '+' }));
    // tax
    out.push(head(T('Berekening belasting en premie')), head(T('Inkomstenbelasting'), n(x, 'inkomstenbelasting')), head(T('Inkomstenbelasting box 1')));
    const g1 = n(x, 'bovengrens_schijf_1'), g2 = n(x, 'bovengrens_schijf_2'), base = [Math.max(0, Math.min(G, g1)), Math.max(0, Math.min(G, g2) - g1), Math.max(0, G - g2)];
    [['1e', 1], ['2e', 2], ['3e', 3]].forEach(([nth, i]) => { const t = n(x, 'belasting_schijf_' + i); if (i === 1 || t || base[i - 1] > 0) out.push(row(pct(T(`${nth} schijf`), P(x[['tarief_eerste_schijf', 'tarief_tweede_schijf', 'tarief_derde_schijf'][i - 1]], 2), m(base[i - 1])), t)); });
    if (n(x, 'tariefsaanpassing_aftrekposten')) out.push(row(pct(T('Tariefsaanpassing aftrekposten'), P(x.tarief_correctie_aftrekposten, 2), m(n(x, 'grondslag_tariefsaanpassing'))), n(x, 'tariefsaanpassing_aftrekposten')));
    out.push(row(T('Inkomstenbelasting box 1'), n(x, 'belasting_box1'), { sign: '+' }));
    const b2 = n(x, 'belasting_box2'), b3 = n(x, 'belasting_box3_netto');
    if (b2) { out.push(head(T('Inkomstenbelasting box 2'))); const i2 = n(x, 'inkomen_aanmerkelijk_belang'), l2 = n(x, 'bovengrens_box2_schijf_1'); out.push(row(pct(T('1e schijf'), P(x.tarief_box2_laag, 2), m(Math.min(i2, l2))), n(x, 'box2_schijf_1'))); if (n(x, 'box2_schijf_2')) out.push(row(pct(T('2e schijf'), P(x.tarief_box2_hoog, 2), m(Math.max(0, i2 - l2))), n(x, 'box2_schijf_2'))); out.push(row(T('Inkomstenbelasting box 2'), b2, { sign: '-' })); }
    // the foreign tax credit is shown when anyone has one or a foreign benefit exists (LS_r42_a5, LS_r42_q1)
    const cr = n(x, 'verrekening_buitenlandse_bronbelasting_box3'), crAny = any('verrekening_buitenlandse_bronbelasting_box3'), b3show = b3 || crAny || any('buitenlands_voordeel_box3_getoond') || any('waarde_buitenland_getoond') > 0 || any('rendement_afgerond') > 0;
    // the two relief lines also show at 0 when the answers name foreign tax or foreign assets with a claim (LS_r42_q1)
    const claim = A('bnblovbovbebtl', 'g').some((y) => y.v === 'Ja'), abroadTax = A('bnblbelgrktregelbtl', 'g').some((y) => num(y.v) > 0);
    if (b3show) {
      out.push(head(T('Inkomstenbelasting box 3')), row(pct(T('Inkomstenbelasting box 3'), P(x.tarief_box3), m(n(x, 'belastbaar_inkomen_box3'))), n(x, 'belasting_box3')));
      if (any('waarde_buitenland_getoond') > 0 || claim) out.push(row(T('Vrijstelling buitenlandse inkomsten box 3'), n(x, 'vermindering_buitenlands_voordeel_box3_getoond')));
      if (crAny || any('waarde_buitenland_getoond') > 0 || claim || abroadTax) out.push(row(T('Verrekening buitenlandse bronbelasting box 3'), cr));
      out.push(row(T('Inkomstenbelasting box 3'), b3, { sign: '-' }));
    }
    if ([b2, b3show].some(Boolean)) { out.push(row(T('Inkomstenbelasting box 1'), n(x, 'belasting_box1'))); if (b2) out.push(row(T('Inkomstenbelasting box 2'), b2)); if (b3show) out.push(row(T('Inkomstenbelasting box 3'), b3)); }
    out.push(row(T('Totaal inkomstenbelasting'), n(x, 'inkomstenbelasting'), { sign: '+' }));
    // premiums
    out.push(head(T('Premie volksverzekeringen'), n(x, 'premie_volksverzekeringen')));
    const pb = m(n(x, 'premie_inkomen')); for (const [k, lab, rate] of [['aow', 'Premie AOW', 'heffingspercentage_aow'], ['anw', 'Premie Anw', 'percentage_anw'], ['wlz', 'Premie Wlz', 'percentage_wlz']]) out.push(row(pct(T(lab), P(x[rate]), pb), n(x, 'premie_' + k)));
    out.push(row(T('Premie volksverzekeringen'), n(x, 'premie_volksverzekeringen'), { sign: '+' }), row('', n(x, 'gecombineerde_inkomensheffing'), { sign: '+' }));
    // credits and what was withheld
    out.push(head(T('Heffingskortingen'), n(x, 'gecombineerde_heffingskorting')));
    const credits = [['Algemene heffingskorting', 'algemene_heffingskorting'], ['Arbeidskorting', 'arbeidskorting']]; for (const [lab, k] of credits) if (x[k] != null || n(x, 'totaal_heffingskortingen')) out.push(row(T(lab), n(x, k)));
    out.push(row(T('Totaal heffingskortingen'), n(x, 'totaal_heffingskortingen'), { sign: '+' }));
    if (n(x, 'gecombineerde_heffingskorting') !== n(x, 'totaal_heffingskortingen')) out.push(row(T('Te verrekenen heffingskortingen'), n(x, 'gecombineerde_heffingskorting')));
    const paid = [['Ingehouden loonheffing', 'ingehouden_loonheffing'], ['Ingehouden dividendbelasting', 'verrekende_dividendbelasting'], ['Voorlopige aanslag', 'te_verrekenen_voorlopige_aanslag']]; let run = n(x, 'gecombineerde_heffingskorting');
    for (const [lab, k] of paid) {
      const div = k === 'verrekende_dividendbelasting';
      // the withheld dividend tax per investment account and for a substantial interest, as typed in
      const dv = div ? [...list(['bnblbelgrktoms', 'bnblbelgrktreknr', 'bnblbelgrktbuitbel'], 'g').map((e) => [val(e, 'bnblbelgrktoms'), val(e, 'bnblbelgrktreknr'), amt(e, 'bnblbelgrktbuitbel')]), ...list(['bnblabdivbel'], 'g').map((e) => [T('Aanmerkelijk belang'), '', amt(e, 'bnblabdivbel')])] : [];
      if (!n(x, k) && !dv.length) continue;
      run += n(x, k); out.push(div ? head(T(lab), n(x, k)) : row(T(lab), n(x, k)));
      if (dv.length) out.push(tbl([T('Omschrijving'), T('Nummer'), ''], dv.map((e) => [e[0], e[1], m(e[2])])), row(T('Totaal dividendbelasting'), dv.reduce((t, e) => t + e[2], 0), { sign: '+' }), ...(two ? [row(deel, n(x, k))] : []));
    }
    out.push(row('', run, { sign: '+' }), row(T('Totaal inkomstenbelasting en premie volksverzekeringen'), x.totaal_voor_kleine_bedragen ?? net(x), { sign: '-' }));   // before the small-amount rule of art. 9.4 (LS_r42_q1: -2, nothing paid back)
    // Zvw contribution (only when the engine returns it)
    if (n(x, 'bijdrage_zvw')) {
      out.push(head(T('Bijdrage Zorgverzekeringswet')), head(`${T('Berekening inkomensafhankelijke bijdrage Zorgverzekeringswet (Zvw)')}: ${nm}`), head(T('Te betalen'), n(x, 'bijdrage_zvw'), 'big'), hoofd(T('Inkomen')), head(T('Bijdrage-inkomen Zorgverzekeringswet'), n(x, 'bijdrage_inkomen')));
      if (n(x, 'belastbare_winst')) out.push(row(T('Belastbare winst uit onderneming'), n(x, 'belastbare_winst')));
      out.push(row(T('Totaal bijdrage-inkomen Zorgverzekeringswet'), n(x, 'bijdrage_inkomen')), head(T('Berekening inkomensafhankelijke bijdrage Zorgverzekeringswet')));
      out.push(row(pct(T('Verschuldigde inkomensafhankelijke bijdrage Zorgverzekeringswet'), P(x.bijdragepercentage_zvw, 2), m(Math.min(n(x, 'bijdrage_inkomen'), n(x, 'maximum_bijdrage_inkomen') || n(x, 'bijdrage_inkomen')))), n(x, 'bijdrage_zvw')));
      out.push(row(T('Totaal inkomensafhankelijke bijdrage Zorgverzekeringswet'), n(x, 'bijdrage_zvw'), { sign: '-' }));
    }
  }
  return out;
}

// The calculation part of the print for a form that cannot calculate yet (app/forms.js, calc null): the headings of that form's own
// calculation overview, as in its captured PDFs (ola-capture/explore/<form>/pdf/), each with a line that the calculation is not there yet.
// ctx: { el, T, kind ('CA', 'MIG', 'VA'), who ['a','p'], name(w), answers (list) }
export function formPrint({ el, T, kind, who, name, answers }) {
  const out = [], two = who.length > 1, na = () => el('p', { class: 'na' }, T('Berekening nog niet beschikbaar'));
  const head = (label) => el('div', { class: 'cl h' }, el('span', { class: 'l' }, label), el('span', { class: 's' }), el('span', { class: 'a' }));
  const part = (label) => out.push(head(label), na());
  if (kind === 'MIG') {   // the M form shows only the collective income (LX_M22_c661, T_N_left_wage_both)
    out.push(el('h2', { class: 'ph' }, T('Overzicht kwalificerende buitenlandse belastingplicht')), el('h3', { class: 'sh' }, T('Kwalificerende buitenlandse belastingplicht')), el('p', { class: 'na' }, T('Deze oefenversie kan voor dit formulier nog niet rekenen.')));
    part(T('Verzamelinkomen'));
    for (const w of who) part(`${T('Berekening verzamelinkomen')}: ${name(w)}`);
    return out;
  }
  // C form and provisional assessment: the summary, then per person the calculation (T_U_be_world_income, LG_r1_2025nl_06)
  out.push(el('h2', { class: 'ph' }, T('Overzicht belasting en premies')), el('h3', { class: 'sh' }, T('Overzicht belasting en inkomen')));
  if (kind === 'CA' && answers.some((x) => /_(pgaang|fippart)kwalif$/.test(x.id) && x.v === 'Ja')) out.push(el('h3', { class: 'sh' }, T('Kwalificerende buitenlandse belastingplicht')));   // only for a qualifying non-resident (T_U_us_no_qualify_30000 has none)
  out.push(el('p', { class: 'na' }, T('Deze oefenversie kan voor dit formulier nog niet rekenen.')));
  part(T('Inkomstenbelasting en premie volksverzekeringen'));
  if (kind === 'CA') part(T('Bijdrage Zorgverzekeringswet'));
  part(T('Verzamelinkomen'));
  for (const w of who) {
    out.push(el('div', { class: 'pb' }), el('h2', { class: 'ph' }, two ? name(w) : T('Inkomstenbelasting')));
    part(`${T('Berekening inkomstenbelasting en premie volksverzekeringen')}: ${name(w)}`);
    if (kind === 'CA') part(`${T('Berekening inkomensafhankelijke bijdrage Zorgverzekeringswet (Zvw)')}: ${name(w)}`);
  }
  return out;
}
