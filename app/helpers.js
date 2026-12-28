// Values the form works out from other answers. Each gets (engine, context) and returns 'Ja'/'Nee', a value or null.
import { FORMS, chosenForm } from './forms.js';
const yn = (b) => (b ? 'Ja' : 'Nee'); const is = (E, c, v = 'Ja') => E.all(c).some((x) => x.v === v); const HOME = 'SOORTENSITUATIEONROERENDEZAAKPERIODE1';
const BIZ = (E) => ['awawondondibaang', 'awawondondibpart', 'awawondondmgaang', 'awawondondmgpart'].some((c) => is(E, c));
const BUS = (E, w) => is(E, 'awawondondib' + w) || is(E, 'awawondondmg' + w);
// the provisional assessment asks these without the home questions of the return (its walks show them for filers without a home)
const va = (E) => !!E.where.get('bnblvarbnk')?.[0].screen.key.endsWith('bnblvartitel');
// a question that every walk of this form showed (spec/<form>.derived.json: constant): the C and M forms ask some questions always that the return asks only now and then
const always = (E, c) => E.derived[c]?.constant === true && E.derived[c].tree === true;
// the provisional assessment: its own rule from its walks (spec/<form>.derived.json) instead of the one of the return
const vaOwn = (E, c, h, f) => (va(E) && E.derived[c] ? E.tree(E.derived[c].tree, h) : f(E, h));
const homes = (E) => [...E.all('onrzaakpersit'), ...E.all('onrzaakpersitpart')].filter((x) => x.v === HOME).map((x) => x.id.split('_').slice(0, 2).join('_'));
const land = (E, pre) => E.all('onrzaakland').find((x) => x.id.startsWith(pre))?.v; const here = (E, c) => c.at.split('_').slice(0, 2).join('_');
// the year of the form (app/forms.js; 2025 without ?form=, also in the node tests)
const YEAR = globalThis.location ? FORMS[chosenForm(location.search)].year : 2025;
// Care credit: asked for the first child born 12 years before the form's year or later (2013 for 2025) and before July of that year; for the next such child only when the answer for the one before was no.
const asked = (E, h) => { const day = (s) => { const m = String(s || '').match(/(\d\d?)-(\d\d?)-(\d{4})/); return m ? +m[3] * 10000 + +m[2] * 100 + +m[1] : 0; }; const no = (x, p) => ['pgkindiackap', 'pgkindiacka'].some((c) => E.get(x.who, p + c) === 'Nee') && !['pgkindiackapco', 'pgkindiackaco'].some((c) => E.get(x.who, p + c) === 'Ja');
  const me = h.id.slice(0, h.id.lastIndexOf('_') + 1), num = (x) => +(x.id.match(/\d+(?=_[^_]*$)/)?.[0] || 1);
  for (const x of E.all('pgkindgebd').sort((a, b) => num(a) - num(b))) { const d = day(x.v), p = x.id.slice(0, -'pgkindgebd'.length); if (d < (YEAR - 12) * 10000 + 101 || d > YEAR * 10000 + 630) { if (p === me) return false; continue; } if (p === me) return true; if (!no(x, p)) return false; } return false; };
// how each owner used a property through the year ("12": own home, then someone else living there), and whether it was theirs on 1 January. Checked against every recording.
const uses = (E, pre) => ['', 'part'].map((side) => ({ late: E.all(side ? 'onrzaaksitpartstart' : 'onrzaaksitaangstart').some((x) => x.id.startsWith(pre) && x.v === 'Nee'), side,
  seq: E.all('onrzaakpersit' + side).filter((x) => x.id.startsWith(pre)).map((x) => [+x.id.match(/lijst(\d+)_[^_]*$/)?.[1], String(x.v).slice(-1)]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).join('') })).filter((x) => /^\d/.test(x.seq));
const says = (E, pre, c, v = 'Ja') => E.all(c).some((x) => x.id.startsWith(pre) && x.v === v); const at = (h) => h.id.match(/^.*onroerendezaakinvoerlijst\d+_/)?.[0] || '\0';
// not an own home on 1 January: the property counts in box 3
const inBox3 = (E) => [...new Set(E.all('onrzaaksitaangstart').concat(E.all('onrzaaksitpartstart')).map((x) => at(x)))].some((p) => uses(E, p).some(({ late, seq, side: t }) => { const y = (c) => says(E, p, 'onrzaak' + c + t), k = seq[0]; return !late && !(k === '1' || (k === '2' && y('oudpart')) || (k === '3' && (y('verleeg') || y('uitg') || y('toehfd') || (y('vroehfd') && y('tekoop')))) || (k === '4' && y('bijhfd'))); }));
const pre = (h) => h.id.slice(0, h.id.lastIndexOf('_') + 1), of = (E, h, c) => E.get(h.who, pre(h) + c), tillEnd = (E, h) => /^31[-/.]12/.test(of(E, h, 'fippead~e') || of(E, h, 'fippead') || '');
const embassy = (E, h) => String(of(E, h, 'inkwerksoort') || '').endsWith('INKOMSTEN4'), noAge = (E, h) => !pension(E, h) && !E.all('wondaftwaorecht').some((x) => x.v === 'Ja');
const LISTED = /^(BELGISCH RODE KRUIS|STICHTING VRIENDEN VAN HET RODE KRUIS ZIEKENHUIS|ANBI STICHTING LIONSCLUB DEN HAAG|STICHTING RIJKSMUSEUM MUIDERSLOT|STICHTING HAAGS HISTORISCH MUSEUM|ALEXANDER STICHTING VOOR RUSSISCH|ADVIES- EN BEHEERSSTICHTING KERKELIJK|VRIJE UNIVERSITEIT BRUSSEL|DIACONIE VAN DE PROTESTANTSE GEMEENTE TE HEEG|HANBIT EVANGELISCHE|\s*LOGE\s*$)/;
// returns filed separately: the form asks what the partner earned when a threshold (care, gifts) or a tax credit (born before 1963, young child) depends on it
const deducts = (E) => is(E, 'aftvarzorg') || is(E, 'aftvargift'), early = (E) => { const y = +String(E.all('pgaanggebd')[0]?.v || '').slice(-4); return y > 0 && y < 1963; };
const partnerIncome = (E) => (E.all('fipgez').some((x) => x.v === 'Nee') || is(E, 'fippartnerbtlkwalif')) && (deducts(E) || early(E) || E.all('pgkindiacka').some((x) => x.v === 'Ja'));
const EXEMPT = /^(CYP|ESP|ISR)$/, lateStart = (E, h) => { const b = of(E, h, 'fippead~b'); return !!b && !/^0?1[-/.]0?1\b/.test(b); };
// one partner, married, but not the whole year at one address: the couple may choose a whole year as partners when they divorced, one died, or they married during the year. null = another situation
const marriedPart = (E) => { const v = (c) => E.all(c)[0]?.v; if (E.all('fipnaam').length !== 1 || v('fipsain') !== 'Nee' || v('fipgetr') !== 'Ja' || v('fippartnerbtl') === 'Ja') return null; if (v('fipecht') == null && v('fipoverl') == null && !v('fipdagetr')) return null; const d = v('fipdagetr') || ''; return v('fipecht') === 'Ja' || v('fipoverl') === 'Ja' || (/2025$/.test(d) && !/^0?1[-/.]0?1[-/.]/.test(d)); };
const wajong = (E, h) => { const kinds = E.all('inkpenssoort').filter((x) => x.who === h.who); return !pension(E, h) && kinds.length > 0 && !kinds.some((x) => x.v.endsWith('UITKERINGEN10')) && !is(E, 'inkvarwerk') && E.all('inkpenspantoev').some((x) => x.who === h.who && x.v === 'Nee'); };
// reaches the state pension age in 2025 or earlier: born in 1958 or before
const pension = (E, h) => { const b = E.all(h.who[0] === 'p' ? 'pgpartgebd' : 'pgaanggebd')[0]?.v || ''; const y = +b.slice(-4); return y > 0 && y <= 1958; };
const value = (E, h) => { const p = h.id.slice(0, -'onrzaakwoz'.length), S = 'SOORTENSITUATIEONROERENDEZAAKPERIODE'; const use = [...E.all('onrzaakpersit'), ...E.all('onrzaakpersitpart')].filter((x) => x.id.startsWith(p)).map((x) => x.v.replace(S, '')).filter((x) => /^\d+$/.test(x));
  if (!use.length) return null; if (E.get(h.who, p + 'onrzaakland') !== 'NLD') return 'wev'; return use.some((x) => /^[1235]$/.test(x)) || E.get(h.who, p + 'onrzaakbijhfd') === 'Ja' ? 'woz' : 'wev'; };
const wholeYear = (E) => is(E, 'fipsain') && is(E, 'fipgez');
const own = (c, f) => (E, x) => yn(f(E, here(E, x), c));
const H = {
  // when a question shows, worked out from the captures where the form's own rule could not be used (every one checked by test/fidelity.mjs)
  // families of fields with one rule: "x" for filer (xa, ..aang) and partner (xp, ..part)
  $family: (c, h, E) => {
    if (/^(inkvar|aftvar|aanvgegvar)\w+[ap]$/.test(c) && E.where.has(c.slice(0, -1))) return () => is(E, c.slice(0, -1)) && is(E, 'fipgez');
    if (/^wpontwonspger(aang|part)$/.test(c) && E.firmOwner) return () => /[36]$/.test(E.firmOwner(h.who));
    const m = c.match(/^(wpontcontbdrg|wpontoverig|wnafkostboe|wnafkostovr|wnafkostovrged|wpontnatgoedovp|wpstortbdrg|wtoeresafeg|wtoeresafher|wtoeresafoud|wtoerestoeveg|wtoerestoevher)(aang|part)$/); if (!m || !E.firmOwner) return null;
    const o = E.firmOwner(h.who); return () => (m[2] === 'aang' ? !/[25]$/.test(o) : /[2356]$/.test(o)); // whose firm: 1 filer, 2 partner, 3 both, 4 to 6 the same with others
  },
  $show: {
    fipecht: (E, h) => of(E, h, 'fipsain') === 'Nee' && of(E, h, 'fipgetr') === 'Ja' && !!of(E, h, 'fipsainde') && !tillEnd(E, h),
    fipdagetr: (E, h) => of(E, h, 'fipsain') === 'Nee' && of(E, h, 'fipgetr') === 'Ja' && (of(E, h, 'fipsainde') === 'Nee' || tillEnd(E, h) || lateStart(E, h)),
    bnblkapvbedruitkdatum: (E) => E.all('bnblkapvbedruitk').filter((x) => parseFloat(String(x.v).replace(/\./g, '')) > 0).length > 1,   // the date is asked when there are two or more payouts (LS_r42_a5)
    wondgeginvbuitvno: (E, h) => { const n = (E.ctx.who.match(/\d+$/) || h.who.match(/\d+$/) || ['1'])[0]; return E.all('wondsamwijze').some((x) => x.id.includes(`lijst${n}_`) && x.v.endsWith('WIJZE3')); },   // only for assets outside the partnership (LS_r42_c2)
    aftgiftanr: (E, h) => (of(E, h, 'aftgiftanb') === 'Ja' && of(E, h, 'aftgiftper') === 'Ja') || of(E, h, 'aftgiftvereu') === 'Ja' || of(E, h, 'aftgiftvernl') === 'Ja',
    fipkies1: (E, h) => { if (E.all('fipnaam').length > 1) return false; const m = marriedPart(E); return m == null ? E.tree(E.derived.fipkies1.tree, h) : m && is(E, 'fippantoev', 'Nee'); },
    fippantoev: (E, h) => marriedPart(E) ?? E.tree(E.derived.fippantoev.tree, h),
    inkovwart: (E, h) => always(E, 'inkovwart') || (() => { const l = of(E, h, 'inkovwland'); return !!l && !EXEMPT.test(l); })(), inkovwartvrijst: (E, h) => EXEMPT.test(of(E, h, 'inkovwland') || ''),   // three countries where the treaty exempts artists instead of giving a credit
    fipkies2: (E) => { const d = (c) => E.all(c).map((x) => String(x.v).split(/[-/.]/).reverse().join('')); const [gone] = d('fipdaec'), came = d('fipdagetr').pop(); return E.all('fipnaam').length > 1 && !!gone && !!came && gone < came; },
    ...Object.fromEntries(['datum', 'min', 'over', 'prive', 'in', 'gewerkn', 'scheid'].map((x) => ['wondgegsta' + x, (E, h) => !!of(E, h, 'wondgegstaheel')])), wondgegstaderde: (E, h) => { const n = E.ctx.who.match(/\d+$/)?.[0] || h.who.match(/\d+$/)?.[0] || '1'; return !!of(E, h, 'wondgegstaheel') && !E.all('wondsamwijze').some((x) => x.id.includes(`lijst${n}_`) && x.v.endsWith('WIJZE2')); },
    bnblbankrktgez: (E, h) => { const v = String(of(E, h, 'bnblbankrktwrde') ?? '').replace(/[^0-9-]/g, ''); return !!+v && !E.all('fipecht').some((x) => x.v === 'Ja'); },   // not asked about an empty account
    aanvgegafwprniet: (E, h) => ['aanvgegafwpraowper', 'aanvgegafwprawbzper'].some((c) => { const b = of(E, h, c + '~b'), e = of(E, h, c + '~e') || of(E, h, c); return (!!e && !/^31[-/.]12/.test(e)) || (!!b && !/^0?1[-/.]0?1/.test(b)); }),   // only when part of the year was insured
    inkwerkdipl: (E, h) => embassy(E, h) && of(E, h, 'inkwerkbelast') === 'Nee', inkwerklandamb: (E, h) => embassy(E, h) && of(E, h, 'inkwerkbelast') === 'Nee',
    inkwerkbelastgeh: (E, h) => !embassy(E, h) && of(E, h, 'inkwerkbelast') === 'Ja',
    wondaftwajong: noAge, wondaftwajongkop: noAge,
    bnblkapvew: (E) => va(E) || always(E, 'bnblkapvew') || is(E, 'onrzaaksitaangstart'),
    bnblkapv1992: (E, h) => vaOwn(E, 'bnblkapv1992', h, (E, h) => { const v = of(E, h, 'bnblkapv1999'); return v === 'Ja' ? !of(E, h, 'bnblkapvdatumvervvrijst') : v === 'Nee' ? false : of(E, h, 'bnblkapvbandb1') === 'Nee'; }),
    ...Object.fromEntries(['0101hfdvblf', '0101ander', '3112hfdvblf', '3112ander', 'hfdrentehfdvblf', 'hfdrenteander'].map((x) => ['hypverd' + x, (E, h) => { const whole = of(E, h, 'hyprestheel'); return whole ? whole === 'Nee' : E.tree(E.derived['hypverd' + x].tree, h); }])),   // a loan wholly for the leftover debt needs no division
    inkwerkreisdjaar: (E, h) => { const n = (c) => +String(of(E, h, c) || '0').replace(/\D/g, ''); return n('inkwerkreiskm') > 90 && n('inkwerkreisdpw') > 0 && n('inkwerkreisdpw') < 4; },
    aftgiftcult: (E, h) => of(E, h, 'aftgiftanb') === 'Ja' && !!of(E, h, 'aftgiftnaamanbi') && !LISTED.test(of(E, h, 'aftgiftnaamanbi')),   // the form knows this from its register; we have no register, so we ask (as the form does for an organisation that is not in it)
    aanvgegvarink: partnerIncome,
    ...Object.fromEntries(['aanvgeginkdremploon', 'aanvgeginkdrempbtl', 'aanvgeginkdremppens', 'aanvgeginkdremppensbtl', 'aanvgeginkdrempwinst', 'aanvgeginkdrempovw', 'aanvgeginkdremptbs', 'aanvgeginkdrempperu', 'aanvgeginkdrempalim', 'aanvgeginkdrempkapvz', 'aanvgeginkdremptrgink', 'aanvgeginkdrempreis', 'aanvgeginkdrempinkvz', 'aanvgeginkblok_i01'].map((c) => [c, (E) => is(E, 'aanvgeginkdremp') && deducts(E)])),
    aanvgeginkverzip: (E) => is(E, 'aanvgeginkdremp') && !deducts(E) && early(E), aanvgeginkverzip_m01: (E) => is(E, 'aanvgeginkdremp') && !deducts(E) && early(E), aanvgeginkhoger: (E) => is(E, 'aanvgeginkdremp') && !deducts(E) && !early(E),
    wondaftstaeerder: (E) => is(E, 'wondgegstaheel'),
    hypdoeloverw: (E, h) => { const n = (id) => +id.match(/schuldlijst(\d+)_/)?.[1], full = E.all('hypdoelheel').filter((x) => x.v).map((x) => n(x.id)).sort((a, b) => a - b); return full[0] === n(h.id); },   // asked once, at the first loan for the home
    bouwdepotrente: (E, h) => of(E, h, 'bouwdepotbox1of3') === 'Ja' && !!of(E, h, 'bouwdepotovk') && +String(of(E, h, 'bouwdepotovk')).slice(-4) >= 2023,   // recordings: 2022 no, 2024 yes; the limit in between follows the two years a building deposit counts for the own home
    bnblvarmeer: (E) => [...E.values].some(([k, v]) => v === 'Ja' && /_bnblvar(?!meer|div)\w+$/.test(k)) && !inBox3(E),
    onrzaakoudpart: (E, h) => uses(E, at(h)).some((u) => !u.side && ((!u.late && u.seq[0] === '2') || u.seq.includes('12'))),
    onrzaakverhuurbegin: (E, h) => uses(E, at(h)).some((u) => !u.late && u.seq[0] === '2') && !says(E, at(h), 'onrzaakoudpart') && !says(E, at(h), 'onrzaakoudpartpart'),
    onrzaakpachtbegin: (E, h) => says(E, at(h), 'onrzaakverhuurbegin', 'Nee'),
    onrzaakerfvrg: (E, h) => !says(E, at(h), 'onrzaakpachtbegin') && uses(E, at(h)).some((u) => u.seq.includes('1') || (!u.late && !/^[46]/.test(u.seq))),
    onrzaakerfbegin: (E, h) => says(E, at(h), 'onrzaakerfvrg') && uses(E, at(h)).some((u) => !u.late && /[^1]/.test(u.seq)),
    onrzaaktijdvh: (E, h) => uses(E, at(h)).some((u) => u.seq.includes('1')),
    aanvgeguitvaang: (E) => always(E, 'aanvgeguitvaang') || BUS(E, 'aang'), aanvgeguitvpart: (E) => (ih(E) ? BUS(E, 'part') : E.all('fipnaam').some((x) => x.v)),   // C and M form: asked of every filer, and of the partner of a couple wwvpersarb: (E) => E.all('fipnaam').length > 0,
    inkpensaanw: (E, h) => always(E, 'inkpensaanw') || pension(E, h), inkpenswajong: wajong, inkpenswajongkop: wajong, inkwerkwajong: (E, h) => !pension(E, h), inkwerkwajongkop: (E, h) => !pension(E, h),
    inkpensallgeenaow: (E, h) => { const s = E.all('inkpenssoort').filter((x) => x.who[0] === h.who[0] || x.who === 'g' || h.who === 'g').map((x) => x.v); return pension(E, h) && !s.some((v) => /UITKERINGEN4$/.test(v)); },
    bnblkapvwie: (E, h) => vaOwn(E, 'bnblkapvwie', h, (E, h) => E.get(h.who, h.id.replace(/wie$/, 'dubvrijst')) === 'Nee'),
    bouwdepotbox1of3: (E) => homes(E).length > 0, bouwdepotbeg: (E) => va(E) || homes(E).length > 0,
    // council value for a Dutch home or rented home, market value for other property and property abroad
    onrzaakwoz: (E, h) => value(E, h) === 'woz', onrzaakwev: (E, h) => value(E, h) === 'wev',
    aanvgegafwprnietnlszradio: (E) => is(E, 'inkwerkbtlcompdu') || E.all('inkwerkland').some((x) => x.v === 'DEU') && is(E, 'aanvgegafwpraow'),
    inkwerkbtllohnsteuer: (E, h) => E.get(h.who, 'inkomstenuitwerkinvoer_inkwerkbtlcompdu') === 'Ja',
    inkwerkbtlbest: (E, h) => { const p = h.id.slice(0, -'inkwerkbtlbest'.length), v = (c) => E.get(h.who, p + c); return E.tree(E.derived.inkwerkbtlbest.tree, h) || v('inkwerkland') === 'DEU' && v('inkwerkbelast') === 'Nee'; },
    // the two insurance questions exclude each other: yes to one hides the other
    bnblkapvaov: (E, h) => va(E) ? E.get(h.who, h.id.replace(/aov$/, 'ew')) === 'Nee' : !(homes(E).length > 0 && E.get(h.who, h.id.replace(/aov$/, 'ew')) === 'Ja'),
    pgkindiackap: (E, h) => wholeYear(E) && asked(E, h), pgkindiacka: (E, h) => !wholeYear(E) && asked(E, h), pgkindiackp: (E, h) => is(E, 'fipgez') && !is(E, 'fipsain') && asked(E, h),
    wondvan: (E, h) => { const p = h.id.slice(0, -'wondvan'.length); return ['aang', 'part'].every((w) => ['ib', 'mg'].some((s) => is(E, 'awawondond' + s + w))) || E.get(h.who, p + 'wondvorm') === 'ONDERNEMINGSVORM2' && /[23]$/.test(E.get(h.who, p + 'wondsamwijze') || ''); },
    bnblbankrktgroen: (E, h) => { const p = h.id.slice(0, -'bnblbankrktgroen'.length); return is(E, 'bnblvarbnkgroen') && E.get(h.who, p + 'bnblbankrktland') === 'NLD' && E.get(h.who, p + 'bnblbankrktzak') !== 'Ja'; },
    aanvgegvararbitrage: (E) => E.box3?.() ?? false, aanvgegvararbitrage_i01: (E) => E.box3?.() ?? false,
  },
  hlpvonrzaakheeftbox1woning: (E) => yn(homes(E).length), hlpvonrzaakheeftnlbox1woning: (E) => yn(homes(E).some((h) => land(E, h) === 'NLD')), hlpvonrzaakheeftbtlbox1woning: (E) => yn(homes(E).some((h) => land(E, h) && land(E, h) !== 'NLD')),
  hlpvonrzaakisbox1woning: own('', (E, p) => homes(E).includes(p)),
  // every situation of this property is a dwelling (values 1 to 3): the form then asks about the WOZ value after an investment (LS_r42_o8)
  hlpvonrzaakallesitbox3iswoning: own('', (E, p) => [...E.all('onrzaakpersit'), ...E.all('onrzaakpersitpart')].filter((x) => x.id.startsWith(p + '_')).every((x) => /[123]$/.test(x.v))),
  hlpvwondwinstaangifte: (E) => yn(BIZ(E)), hlpvheeftonderneming: (E) => yn(BIZ(E)),
  invfmwrbox3verzoek: (E) => yn(is(E, 'owrverzoek')), hlpvfipnaamdef: (E) => E.all('fipnaam')[0]?.v ?? null,
  // divorce requested (fipecht Ja) and the partner not in this return: not partners for the whole year (fipkies1 Nee), neither of two partners
  // chosen (fipkies2 2, read as given: our rule for that question never shows it, 3 walks) or no partner details asked (fippartbsn). The form then asks the filer's own share of a joint asset or debt (bnblbankrktuwdl,
  // bnblbelgrktuwdl) instead of whether it was joint (gez). With the partner in the return the screens are the couple's and the form asks gez, also
  // after a divorce request (MIG LG_r30_mig2025_h_uwdl, LG_r31_mig2025_h_uwdl3, VA BTL LG_r1_2025btl_05; alone: IH LG_r1_ih2025_30, LQ_r3_g_alim_switch_home, MIG LM_r5_bz5)
  hlpvfipheeftfiscalepartnervoorhethelejaar: (E) => yn(E.all('fipnaam').length && !is(E, 'fipkies1', 'Nee') && !is(E, 'fipsain', 'Nee')), hlpvfipdatumoverlijden: (E) => E.all('fipoverldat')[0]?.v ?? null,
  hlpvfipisgescheidennietdef: (E) => yn(is(E, 'fipecht') && (is(E, 'fipkies1', 'Nee') || [...E.values].some(([k, v]) => k.endsWith('_fipkies2') && v === '2') || !E.all('fippartbsn').some((x) => x.v))), hlpvfipaangheefteenkind: (E) => yn(is(E, 'pgkindaanw')), hlpvaftvarminimaal1gevinkt: (E) => yn([...E.values].some(([k, v]) => v === 'Ja' && /_aftvar\w+$/.test(k))),
  umfipgezamenlijkeaangiftegez: (E) => yn(is(E, 'fipgez')), hlpvbnblbankrktisbox3: (E) => yn(E.val(E.find('bnblbankrktzak')) !== 'Ja'),
};
// The forms other than the IH return (spec/<form>.derived.json): where a question's own rule from that form's walks was right on every walk
// it was checked on (at least 5), it wins over the hand rule of the return above. Not a rule on "who": a shared screen is 'g' on this page also for a filer alone. Fidelity on unseen walks rose on all eight forms (2026-12-25).
const ih = (E) => E.screens.has('aangeverinvoer/pgaangtitel');
for (const [c, f] of Object.entries(H.$show)) H.$show[c] = (E, h) => { const d = E.derived[c]; return !ih(E) && d?.score === 1 && (d.checked || 0) >= 5 && !JSON.stringify(d.tree).includes('who=') ? E.tree(d.tree, h) : f(E, h); };
// M form profit calculation: the partner's row and the split only for a business of both partners (wondvan 3 or 6: the six such walks, none of the
// others). The walks' own rule says "who=g", which on this page is every business screen, also of a filer without a partner; so it comes after the loop.
// C and M form investment deduction: the car question follows the answer on the business screen, and the filer's share of an asset is asked only
// of a couple (the return's rule). Here the business screens are one shared screen, so the answer is looked up on any of them (LM_r6_bz4).
H.$show.wkiacar = (E, h) => (ih(E) ? E.tree(E.derived.wkiacar.tree, h) : is(E, 'wondgeginvcar'));
H.$show.wkiainvaandaang = (E, h) => (ih(E) ? E.tree(E.derived.wkiainvaandaang.tree, h) : is(E, 'fipgetr') && of(E, h, 'wkiaboekj') === 'Ja');
for (const c of ['wberverdkop', 'wbertotpartregel', 'wbertotpartbnlper', 'wbertotpartbtlper']) H.$show[c] = (E) => E.all('wondvan').some((x) => /[36]$/.test(x.v));
export default H;
