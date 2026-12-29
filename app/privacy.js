// Privacy mode (user's decisions of 2026-12-27): fields that identify a person or a firm get a made-up value and are locked, so a real
// value cannot be typed. Which fields: every free-text field of the forms (spec/<form>.screens.json, type text, and text cells of tables),
// classified by its Dutch label as the form shows it, not by a list of field codes. `node test/privacy.mjs` lists every free-text field of
// every form with the kind found here, so a new form or walk shows at once what is covered and what is not.
// A made-up value is never sent anywhere either: like every answer it stays in this browser.

// [Dutch label (start), kind, screen (start of the screen key) when the label alone does not say whose name it is]
const RULES = [
  [/^IBAN/, 'iban'], [/^Burgerservicenummer/, 'bsn'], [/^RSIN\b/, 'rsin'], [/(^TIN\b|fiscaal identificatienummer)/, 'tin'],
  [/^Telefoonnummer/, 'phone'], [/^Nummer belastingconsulent/, 'becon'], [/^Kenteken/, 'plate'],
  [/^Voorletter/, 'initials'], [/^(Tussenvoegsel|Toevoeging)/, 'blank'],
  [/^Straat/, 'street'], [/^Huisnummer/, 'housenr'], [/^Postcode/, 'postcode'], [/^(Woonplaats|Plaats)\b/, 'town'], [/^Adres$/, 'address'],
  [/^Gemeente \(kadastrale/, 'municipality'], [/^Sectie en nummer \(kadastrale/, 'number'],
  [/^Werkgever$/, 'employer'], [/^(Naam )?[Pp]ensioenfonds$/, 'pension'], [/^(Uitkeringsinstantie|Naam uitkerende instantie)$/, 'agency'],
  [/^(Verzekeringsmaatschappij$|Naam verzekeraar$)/, 'insurer'],
  [/^(Bank of verzekeringsmaatschappij$|Naam bank, verzekeringsmaatschappij|Verzekeringsmaatschappij en\/of product)/, 'provider'],
  [/^Bank of andere geldverstrekker/, 'lender'], [/^Organisatie$/, 'org'], [/^Naam bankrekening/, 'account'],
  [/^Naam onderneming/, 'business'], [/^Oude naam van de onderneming/, 'oldname'],
  [/^(Aanmerkelijk belang in$|Omschrijving van het aanmerkelijk belang)/, 'company'], [/^Naam schip/, 'ship'], [/^Naam taxateur/, 'valuer'],
  [/^Gift aan/, 'institution'],
  [/^(Polisnummer|Polis- of rekeningnummer|Rekening- of polisnummer|Nummer$|Meldingsnummer|Transactienummer|Nummer Speur)/, 'number'],
  [/^Naam echtgenoot$/, 'partner'], [/^Naam echtgenoot of huisgenoot/, 'housemate'], [/^Naam van uw ex-partner/, 'expartner'],
  [/^(Naam van de persoon|Naam verbonden persoon)/, 'person'],
  [/^Naam$/, 'child', 'kindereninvoer'], [/^Naam$/, 'entity', 'apvinvoer'],
  [/^Achternaam$/, 'expartner', 'alimentatiesinvoer'], [/^Achternaam$/, 'lender', 'schuldeninvoer'], [/^Achternaam$/, 'person', ''],
];
export function kindOf(label, screen) { const t = String(label || '').replace(/\s+/g, ' ').trim(); for (const [re, k, s] of RULES) if (re.test(t) && (s == null || screen.startsWith(s))) return k; return null; }

// every free-text field of a form: code -> kind (screens as loaded by app/ui.js)
export function privacyMap(screens) { const out = new Map(), code = (k) => k.split('_').pop();
  const walk = (a, screen) => a.forEach((n) => { if (n.t === 'field' && n.type === 'text') { const k = kindOf(n.text || n.texts?.[0]?.text, screen); if (k) out.set(code(n.key), k); }
    if (n.t === 'table') for (const r of n.rows) for (const c of r.cells) if (c.id && c.type === 'text') { const cc = code(c.id), h = n.head?.find((x) => x.key?.endsWith(`_${cc}_label`)), k = h && kindOf(h.text, screen); if (k) out.set(cc, k); }
    if (n.kids) walk(n.kids, screen); });
  for (const s of screens) walk(s.body, s.key); return out; }

// the made-up value of a kind; n: the number of the block the field is in (employer 1, 2, ...); S: the texts of this site in the page language
// one made-up BSN per person, the same on every screen: the filer 111111110, the partner 222222220, child 1, 2, ... 333333330,
// 444444440, ...; ex-partners and lenders their own series. All pass the 11 test.
const eleven = (p) => { let t = 0; for (let i = 0; i < 8; i++) t += (9 - i) * +p[i]; const c = t % 11; return c === 10 ? null : p + c; };
export function bsnOf(id, n) { const c = String(id || '').split('_').pop().replace(/~[be]$/, '');
  if (/partbsn$/.test(c)) return '222222220';
  if (/kindbsn$/.test(c)) return n <= 7 ? String(n + 2).repeat(8) + '0' : eleven('3000' + String(n).padStart(4, '0')) || eleven('3001' + String(n).padStart(4, '0'));
  const base = /alimbsn$/.test(c) ? '5000' : /hyp\w*bsn$/.test(c) ? '6000' : '7000';   // ex-partner, lender, anyone else
  for (let k = 0; ; k++) { const b = eleven(base + String(n * 10 + k).padStart(4, '0')); if (b) return b; } }
export function dummy(kind, n, S, id) { const t = (k) => (S[k] || k).replace('{n}', n);
  switch (kind) {
    case 'iban': return 'NL91ABNA0417164300';   // the usual documentation example, also in app/examples
    case 'bsn': return bsnOf(id, n);
    case 'rsin': return '111111110';   // passes the 11 test
    case 'tin': return '000000000';
    case 'phone': return '0600000000';
    case 'becon': return '000000';
    case 'plate': return 'XX000' + (n % 10);   // has letters: the car questions follow (app/engine.js test())
    case 'initials': return 'X';
    case 'blank': return '';
    case 'housenr': return String(n);
    case 'postcode': return '1234AB';   // the form's own example
    case 'number': return '00000000' + n;
    default: return t('d_' + kind);
  }
}
// the number of the block a field sits in: the last numbered part of its id
export const blockNo = (id) => { const m = [...String(id).split('_').slice(1, -1).join('_').matchAll(/(\d+)(?=_|$)/g)]; return m.length ? +m[m.length - 1][1] : 1; };
// the global default: on unless switched off (header switch); kept in this browser
const KEY = 'oefenaangifte-privacy';
export const globalOn = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };
export const setGlobal = (on) => { try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* storage off */ } };
