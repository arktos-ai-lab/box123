// Our own footer on every page (user's decisions 2026-12-27: copyright, byline and date, general information, what counts, phishing link, licence),
// and the frame of every box of our own inside the form, so it is clear that it is not part of the form. Texts: app/lang/site.<language>.json.
// Settings: app/site.json (date and engineSourceUrl; build/site.py writes them into site/, like SITE_URL). The static pages (build/seo.py) carry
// the same footer in their HTML (class "legal"); addFooter() then adds nothing.
import { page } from '/app/langs.js';
const make = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) if (v != null) e.setAttribute(n, v); e.append(...k.filter((x) => x != null && x !== false)); return e; };
export const settings = fetch('/app/site.json').then((r) => r.json()).catch(() => ({}));
export const day = (iso, S) => new Date((iso || new Date().toISOString().slice(0, 10)) + 'T12:00:00Z').toLocaleDateString(S.locale || 'nl-NL', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// a box of our own: marked as such, never mistaken for a text of the form
export const siteBox = (S, ...kids) => make('div', { class: 'site', 'data-ours': '' }, make('p', { class: 'by' }, S.ours), ...kids);
// the print watermark (user 2026-12-27): BEAR logo, the lab's name and that the paper is not from the Belastingdienst, on every printed page (app/style.css, #paper)
export const watermark = (S) => { if (S.wm) document.documentElement.style.setProperty('--wm', '"' + S.wm.replace(/["\\]/g, '\\$&').replace(/\n/g, '\\A ') + '"'); };
// the footer; lang: the page language, date: ISO date of the last update
export function footer(S, lang, date) { watermark(S); const a = (t, href, out) => make('a', { href, ...(out ? { target: '_blank', rel: 'noopener' } : {}) }, t);
  return make('footer', { class: 'legal' }, make('div', { class: 'wrap' },
    make('p', {}, S.general, ' ', S.final), make('p', {}, a(S.phish, S.phish_url, true)),
    make('p', { class: 'own' }, S.copyright, ' ', S.byline, '. ', S.updated.replace('{date}', day(date, S)), '. ', a(S.licence, page('licence', lang)))));
}
export async function addFooter(lang, where = document.body) { if (document.querySelector('.legal')) return; const [S, cfg] = await Promise.all([fetch(`/app/lang/site.${lang}.json`).then((r) => r.json()), settings]); if (!document.querySelector('.legal')) where.append(footer(S, lang, cfg.date)); }
