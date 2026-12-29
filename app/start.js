// The start screen: pick a blank return, carry on with your own, or open a filled-in example. Texts: app/lang/start.<language>.json.
// An example is a saved return (app/examples/<id>.json) that matched the real practice form's outcome when it was played (test/drive.mjs).
// The other forms (app/forms.js) open with ?form=<key>; each keeps its own answers in this browser.
import { chosen, switcher, page } from '/app/langs.js'; import { FORMS } from '/app/forms.js'; import { whichForm, rulingBox } from '/app/which.js'; import { addFooter } from '/app/foot.js';
const $ = (s) => document.querySelector(s), KEY = 'oefenaangifte-2025', FORM_URL = (l, f) => '/app/index.html?' + (f ? `form=${f}&` : '') + 'lang=' + l; let lang = chosen();
{ // the root (/) is the English page; ?lang or an earlier choice of another language goes to that language's own page (build/seo.py)
  const H = document.documentElement; if (H.hasAttribute('data-root')) { let want = new URLSearchParams(location.search).get('lang'); if (!want) { try { want = localStorage.getItem('taal'); } catch { want = null; } }
    if (want && want !== lang && H.getAttribute('data-alt-' + want)) location.replace(H.getAttribute('data-alt-' + want)); } }
const mine = (key = KEY) => { try { const s = JSON.parse(localStorage.getItem(key) || 'null'); return s && Array.isArray(s.vals) && s.vals.length ? s : null; } catch { return null; } };
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) if (n === 'onclick') e.onclick = v; else e.setAttribute(n, v); e.append(...k.filter((x) => x != null)); return e; };
const card = (title, text, onclick, cls, extra) => el('li', cls ? { class: cls } : {}, el('button', { type: 'button', ...(cls === 'off' ? { 'aria-disabled': 'true' } : {}), onclick }, el('b', {}, title), el('span', {}, text), extra || null));
async function draw() {
  const x = await (await fetch(`/app/lang/start.${lang}.json`)).json(), S = await (await fetch(`/app/lang/site.${lang}.json`)).json(), list = await (await fetch('/app/examples/index.json')).json(), own = mine();
  document.documentElement.lang = lang; if (!document.documentElement.hasAttribute('data-lang')) document.title = x.title;   // a static page in one language (build/seo.py) keeps its own title
  $('#notbd').textContent = x.notbd; switcher($('#lang'), lang, (l) => { lang = l; const u = new URL(location.href); u.searchParams.set('lang', l); history.replaceState(null, '', u); draw(); });
  const replace = () => !mine() || confirm(x.replace), go = () => { location.href = FORM_URL(lang); };
  const blank = () => { if (!replace()) return; localStorage.removeItem(KEY); go(); };
  const open = async (id) => { if (!replace()) return; const s = await (await fetch(`/app/examples/${id}.json`)).json(); localStorage.setItem(KEY, JSON.stringify({ at: 0, done: s.done || [], vals: s.vals, count: s.count || {}, shut: s.shut || {}, base: s.base, assets: s.assets, notional: s.notional, split: s.split || null, dummy: s.dummy || {}, texts: s.texts || {} })); go(); };   /* an example opens at its first screen; its names are the made-up values of privacy mode (dummy) and its free text has a translation (texts), so both follow the page language (app/ui.js) */
  const forms = el('ul', { class: 'picks' }, card(x.blank[0], x.blank[1], blank, 'main'), own ? card(x.carry[0], x.carry[1], go) : null);
  const examples = el('ul', { class: 'picks' }, ...list.map((e) => card(e[lang][0], e[lang][1], () => open(e.id))));
  const other = (f, [t, d]) => card(t, d, () => { location.href = FORM_URL(lang, f); }, null, FORMS[f].calc ? (mine('oefenaangifte-' + f) ? el('em', {}, x.busy) : null) : el('em', {}, x.nocalc + (mine('oefenaangifte-' + f) ? ' ' + x.busy : '')));
  const forms2 = el('ul', { class: 'picks' }, ...Object.entries(x.forms).map(([f, td]) => other(f, td)));
  const va = el('ul', { class: 'picks' }, ...Object.keys(FORMS).filter((f) => FORMS[f].kind === 'VA').map((f) => other(f, x.va[FORMS[f].variant].map((t) => t.replace('{year}', FORMS[f].year)))));
  const name = (f) => (f === '2025' ? x.h_ib : x.forms[f]?.[0] || x.va[FORMS[f].variant][0].replace('{year}', FORMS[f].year));   // the form's name in the page language
  const which = whichForm(S, FORMS, (f) => FORM_URL(lang, f), name, rulingBox(S));   // "which form do I need?" (app/which.js) and the 30% ruling
  $('#start').replaceChildren(el('h1', {}, x.h1), el('p', { class: 'lead' }, x.lead), which,
    el('h2', {}, x.h_ib), el('p', { class: 'sub' }, x.s_ib), forms,
    el('h2', {}, x.h_ex), el('p', { class: 'sub' }, x.s_ex), examples,
    el('h2', {}, x.h_other), el('p', { class: 'sub' }, x.s_other), forms2,
    el('h2', {}, x.h_va), el('p', { class: 'sub' }, x.s_va), va,
    el('p', { class: 'foot' }, x.privacy, ' ', el('a', { href: page('about', lang) }, x.story)));
  document.querySelector('.legal:not([data-lang])')?.remove(); addFooter(lang);   // our footer in the page language (a static page brings its own)
}
draw();
