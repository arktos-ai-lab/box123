// The licence page for working without a build (node server.mjs): the same text as the static /nl/licentie/ and /en/licence/ of build/seo.py.
// Texts: app/lang/site.<language>.json (lic_*); the address of the engine source: app/site.json (engineSourceUrl, set by build/site.py).
import { chosen, switcher } from '/app/langs.js'; import { settings, addFooter } from '/app/foot.js';
const $ = (s) => document.querySelector(s); let lang = chosen();
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) e.setAttribute(n, v); e.append(...k.filter((x) => x != null)); return e; };
const withLink = (text, key, link) => { const [a, b] = text.split(`{${key}}`); return el('p', {}, a, link, b ?? ''); };
async function draw() {
  const [S, x, cfg] = await Promise.all([fetch(`/app/lang/site.${lang}.json`).then((r) => r.json()), fetch(`/app/lang/start.${lang}.json`).then((r) => r.json()), settings]);
  document.documentElement.lang = lang; document.title = S.lic_title; $('#notbd').textContent = x.notbd;
  switcher($('#lang'), lang, (l) => { lang = l; const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); document.querySelector('.legal')?.remove(); draw(); });
  const src = cfg.engineSourceUrl ? withLink(S.lic_source, 'link', el('a', { href: cfg.engineSourceUrl }, cfg.engineSourceUrl)) : null;
  $('#main').replaceChildren(el('h1', {}, S.lic_h1), el('p', { class: 'lead' }, S.lic_all), el('h2', {}, S.lic_engine_h), el('p', {}, S.lic_engine), src,
    withLink(S.lic_source_here, 'link', el('a', { href: '/app/engine/source/' }, '/app/engine/source/')), el('p', {}, S.lic_rr),
    el('h2', {}, S.lic_bd_h), el('p', {}, S.lic_bd), withLink(S.lic_ask, 'mail', el('a', { href: 'mailto:info@arktosailab.com' }, 'info@arktosailab.com')));
  addFooter(lang);
}
draw();
