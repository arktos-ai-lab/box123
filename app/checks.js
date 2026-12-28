import { T, L } from './lang.js'; import { FORMS, chosenForm } from './forms.js';
// the year the form is about (app/forms.js; the IH return 2025 without ?form=)
const YEAR = globalThis.location ? FORMS[chosenForm(location.search)].year : 2025;
// What the form says about an answer. The wording and the order are those of the practice form (test/checks.mjs replays what it answered).
export const MINUS_OK = /^(inkwerknlloon|inkpenspensink|bnblbankrktwrde|wpasvermboekeig|wwvovrand|wactliqboekliq)$/;
const isDay = (d, m, y) => { const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCDate() === d && x.getUTCMonth() === m - 1; };
export const elfproef = (s) => /^\d{9}$/.test(s) && !/^0+$/.test(s) && [...s].reduce((t, c, i) => t + c * (i === 8 ? -1 : 9 - i), 0) % 11 === 0;
export const toNumber = (s) => { const t = String(s ?? '').trim(); return /^-?(\d+|\d{1,3}(\.\d{3})+)$/.test(t) ? Number(t.replace(/\./g, '')) : NaN; };
export const asMoney = (s) => { const n = toNumber(s); return Number.isNaN(n) || Math.abs(n) > 999999999 ? String(s).trim() : n.toLocaleString('nl-NL'); }; // anything that is no whole amount stays exactly as typed
// empty answer
export const missing = (type, label) => (type === 'radio' ? L`Beantwoord de vraag '${label}' met 'Ja' of 'Nee'.` : L`U hebt '${label}' nog niet ingevuld.`);
// filled in, but not right: returns the message, or null. minus: a negative amount is allowed here
export function wrong(type, code, label, v, { minus = false } = {}) { const s = String(v ?? '').trim(); if (!s) return null;
  if (/bsn$/.test(code) && type !== 'radio') return elfproef(s) ? null : /^0+$/.test(s) ? T('U hebt een ongeldig Burgerservicenummer ingevuld. Controleer het nummer en vul het Burgerservicenummer opnieuw in.') : L`U hebt een ongeldig '${label}' ingevuld. Controleer het nummer en vul '${label}' opnieuw in.`;
  if (/telnr$/.test(code)) return !/^[\d+\- ]+$/.test(s) ? T('U hebt het telefoonnummer onjuist ingevuld. Gebruik alleen cijfers, +, - en spatie(s) en vul het nummer opnieuw in.') : s.replace(/\D/g, '').length < 10 ? T('U hebt een telefoonnummer ingevuld dat uit minder dan 10 cijfers bestaat. Controleer het nummer en vul het opnieuw in.') : null;
  if (/becon$/.test(code)) return /^\d{6}$/.test(s) ? null : T("BECON 'Nummer belastingconsulent' niet herkend. Gebruik exact 6 cijfers.");
  if (code === 'onrzaakpc') return /^[1-9]\d{3} ?[A-Za-z]{2}$/.test(s) ? null : T("U hebt de postcode niet juist ingevuld. Vul de postcode in. Bijvoorbeeld: '1234AB'.");
  if (code === 'onrzaakhuis') return /^\d+$/.test(s) ? null : T('Vul alleen cijfers in.');
  if (type === 'date') { const full = !/^\d\d?-\d\d?$/.test(s), m = (full ? s : s + '-' + YEAR).match(/^(\d\d?)-(\d\d?)-(\d{4})$/); if (!m || +m[3] < 1900 || !isDay(+m[1], +m[2], +m[3])) return full ? T('Vul een juiste datum in op de volgende manier: dd-mm-jjjj.') : T('Vul een juiste datum in op de volgende manier: dd-mm.');
    if (/gebd$/.test(code) && +m[3] > YEAR) return T('Vul een datum in die voor of op 31-12-2025 ligt.').replaceAll('2025', YEAR); if (code === 'pgkindgebd' && +m[3] <= YEAR - 19) return L`Vul alleen gegevens in van kinderen geboren na ${YEAR - 19}`; /* 2006, 2007, 2008 for the forms of 2025, 2026, 2027 */ return null; }
  if (type === 'amount') { if (/^-?[\d.]+,\d+$/.test(s)) return T('Vul alleen hele getallen in. U mag afronden in uw voordeel.'); if (/^-?\d{10,}$/.test(s)) return T('Vul maximaal 999.999.999 in.'); const n = toNumber(s); if (Number.isNaN(n)) return T('Vul alleen cijfers in.'); if (Math.abs(n) > 999999999) return T('Vul maximaal 999.999.999 in.');
    if (n < 0 && code === 'hyprente') return T('U hebt een negatief bedrag aan betaalde rente ingevuld. Dit kan alleen als u in 2025 meer (boete)rente hebt teruggekregen dan u aan rente hebt betaald.'); if (n < 0 && !minus && !MINUS_OK.test(code)) return T('Bedrag mag niet negatief zijn.'); }
  return null; }
// whole screen: get(code) gives every answer to that question with the id it belongs to. Returns {id: message}
export function together(screen, ids, get) { const out = {}; const n = (id) => toNumber(get(id)) || 0;
  if (screen === 'passivainvoer/wpas' || screen === 'activainvoer/wact') return out; // the balance is compared in the page, with the totals of both screens
  for (const id of ids) { const m = id.match(/^(.*)(inkwerknlloonh|inkpenspenslh)$/); if (!m) continue; const pen = m[2] === 'inkpenspenslh', pay = m[1] + (pen ? 'inkpenspensink' : 'inkwerknlloon'); if (n(id) > Math.max(n(pay), n(pay + 'tot'))) out[id] = pen ? T('De loonheffing is hoger dan het pensioen. Dit is niet gebruikelijk. Controleer of het ingevulde bedrag overeenkomt met het bedrag op de jaaropgaaf.') : T('De loonheffing is hoger dan het loon. Dit is niet gebruikelijk. Controleer of het ingevulde bedrag overeenkomt met het bedrag op uw jaaropgaaf.'); } return out; } // warnings: they do not stop you
