// Total rows in the tables of the business screens. test/totals.mjs checks every one against the figures the practice form showed.
// Each total: the column it stands in ('' = the only one) and what it adds up; '-' takes off, '=' takes another total.
const two = (p, codes) => [['boekb', codes.split(' ').map((c) => p + 'boekb' + c).join(' ')], ['boek', codes.split(' ').map((c) => p + 'boek' + c).join(' ')]];
const pair = (codes) => ['aang', 'part'].map((w) => [w, codes.split(' ').map((c) => c + w).join(' ')]);
const all = (...l) => [0, 1].map((i) => [i ? 'boek' : 'boekb', l.map((x) => x[i][1]).join(' ')]);
const immva = two('wactimmva', 'good ovr'), matva = two('wactmatva', 'geb mach ovr'), voor = two('wactvoor', 'voor ond'), vord = two('wactvordtab', 'omz hand ovr');
const verm = two('wpasverm', 'eig egal her oud'), voorz = two('wpasvoorz', 'gar ovr'), lang = two('wpaslang', 'schuld ovr'), kort = two('wpaskort', 'lev loon omz ovr');
export const TOTALS = {
  wwvopbtotaal: [['', 'wwvopbomz wwvopbloon wwvopbwijz wwvopbprod wwvopbovr']], wwvinktot: [['', 'wwvinkkost wwvinkext']], wwvperssub: [['', 'wwvpersloon wwvpersarb wwvperssoc wwvperspens wwvpersovr']], wwvperstot: [['', '=wwvperssub -wwvperskost']],
  wwvafschtot: [['', 'wwvafschgood wwvafschovrimm wwvafschgeb wwvafschmach wwvafschovrmat']], wwvafschgebtot: [['', 'wwvafschgebbodemeig wwvafschgebbodembes wwvafschgebgeenwill wwvafschgebgeenbedr']], wwvwrdtot: [['', 'wwvwrdov wwvwrdbijz']],
  wwvovrtot: [['', 'wwvovrauto wwvovrhuis wwvovronderh wwvovrverk wwvovrand']], lasten: [['', '=wwvinktot =wwvperstot =wwvafschtot =wwvwrdtot =wwvovrtot']], wwvsub: [['', '=wwvopbtotaal -=lasten']],
  wwvfinsub: [['', 'wwvfinbank wwvfindiv wwvfinkw wwvfinwvord wwvfinweff wwvfinopvord']], wwvfintot: [['', '=wwvfinsub -wwvfinkost']], wwvresgew: [['', '=wwvsub =wwvfintot']],
  hlpvwwvbgewtotbat: [['', 'wwvbgewoppos wwvbgewbwact wwvbgewovact']], hlpvwwvbgewtotlast: [['', 'wwvbgewaf wwvbgewopneg wwvbgewbvact wwvbgewov']], hlpvwwvbgewtot: [['', '=hlpvwwvbgewtotbat -=hlpvwwvbgewtotlast']], wwvtot: [['', '=wwvresgew =hlpvwwvbgewtot']],
  wactimmvatot: immva, wactmatvatot: matva, wactvoortot: voor, wactvordtabtot: vord, wacttot: all(immva, matva, two('wactfinva', 'fin'), voor, vord, two('wacteff', 'aff'), two('wactliq', 'liq')),
  wpasvermtot: verm, wpasvoorztot: voorz, wpaslangtot: lang, wpaskorttot: kort, wpastot: all(verm, two('wpastres', 'res'), voorz, lang, kort),
  wvrijwbtot: pair('wvrijwbbos wvrijwbkw wvrijwbov'), wtoerestotafn: pair('wtoeresafeg wtoeresafher wtoeresafoud'), wtoerestottoev: pair('wtoerestoeveg wtoerestoevher'), wpontnatgoedtot: pair('wpontnatgoedovp'), wpontoverigtot: pair('wpontoverig'), wponttotstort: pair('wpstortbdrg'), wactfinvatot: two('wactfinva', 'fin'), wactefftot: two('wacteff', 'aff'), wactliqtot: two('wactliq', 'liq'), wpastrestot: two('wpastres', 'res'), wpontconttot: pair('wpontcontbdrg'), wpontstorttot: pair('wpstortbdrg'), wsamentotkapaand: pair('wsamenkapsamov wsamenovkapaand'), wsamentotwinaand: pair('wsamenwinaandvergarb wsamenwinaandovverg wsamenwinverdrestwin'),
};
// sum(code) = what is filled in on this screen for that code, all rows together
export function total(name, column, sum) { const f = TOTALS[name]?.find(([c]) => c === column)?.[1]; if (f == null) return null; let t = 0; for (const part of f.split(' ')) { const m = part.match(/^(-?)(=?)(\w+)$/); t += (m[1] ? -1 : 1) * (m[2] ? total(m[3], column, sum) : sum(m[3])); } return t; }
