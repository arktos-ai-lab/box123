// The languages of the site. A new language: add it here, then one file per part (see README, "A new language").
export const LANGS = { nl: 'Nederlands', en: 'English' };
// The static pages build/seo.py makes in site/ carry <html data-built>; a page in one language also data-lang (its language is fixed)
// and data-alt-<language> (the same page in that language, where the switch goes). build/seo.py reads PAGES from here.
const H = () => document.documentElement;
export const PAGES = { start: { nl: '/nl/', en: '/en/' }, about: { nl: '/nl/over-dit-project/', en: '/en/about/' }, info: { nl: '/nl/fiscale-informatie/', en: '/en/tax-information/' }, licence: { nl: '/nl/licentie/', en: '/en/licence/' } };
export const page = (name, l) => (H().hasAttribute('data-built') ? PAGES[name][l] : { start: `/?lang=${l}`, about: `/app/over.html?lang=${l}`, info: `/app/info.html?lang=${l}`, licence: `/app/licence.html?lang=${l}` }[name]);
const alt = (l) => H().getAttribute('data-alt-' + l);
// the language of a static page, else the one asked for in the address, else the last one chosen, else Dutch
export function chosen() { if (LANGS[H().getAttribute('data-lang')]) return H().getAttribute('data-lang'); let l = new URLSearchParams(location.search).get('lang'); if (!LANGS[l]) { try { l = localStorage.getItem('taal'); } catch { l = null; } } return LANGS[l] ? l : 'en'; }   // English is the standard language (user 2026-12-28)
export function remember(l) { try { localStorage.setItem('taal', l); } catch { /* storage off */ } }
// the language switch: with two languages a button to the other one, with more a list
export function switcher(box, now, go) { const other = Object.keys(LANGS).filter((l) => l !== now);
  if (other.length === 1) { const b = document.createElement('button'); b.type = 'button'; b.id = box.id; b.lang = other[0]; b.textContent = LANGS[other[0]]; b.onclick = () => { remember(other[0]); if (alt(other[0])) location.href = alt(other[0]); else go(other[0]); }; box.replaceWith(b); return; }
  const s = document.createElement('select'); s.id = box.id; s.setAttribute('aria-label', 'Language / Taal'); for (const [l, n] of Object.entries(LANGS)) { const o = new Option(n, l, false, l === now); o.lang = l; s.add(o); } s.onchange = () => { remember(s.value); if (alt(s.value)) location.href = alt(s.value); else go(s.value); }; box.replaceWith(s); }
// fills {name} holes in a text
export const fill = (t, v) => t.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
