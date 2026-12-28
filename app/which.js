// "Which form do I need?": a few plain questions on the start page lead to the IH return, the M form, the C form or a provisional assessment
// (VA, for people in the Netherlands or abroad), with the reason. Texts: app/lang/site.<language>.json (w_*). build/seo.py writes the same
// choice as a plain list for pages without JavaScript.
// The rules are the Belastingdienst's own (read 2026-12-27):
// - M form: "U moet aangifte M doen als u maar een deel van het jaar in Nederland hebt gewoond door emigratie of immigratie."
//   https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/deels-niet-in-nederland-wonen-m-aangifte-doen
// - C form: who lived abroad all year and had Dutch income on which tax or contributions are due is a non-resident taxpayer and files the C return.
//   https://www.belastingdienst.nl/wps/wcm/connect/nl/buitenland/content/buitenlands-belastingplichtig-hoe-doe-ik-aangifte-inkomstenbelasting
// - the ordinary return (IH) for who lived in the Netherlands all year; a provisional assessment (VA) to pay or get money back each month:
//   https://www.belastingdienst.nl/wps/wcm/connect/nl/voorlopige-aanslag/content/waarom-zou-ik-een-voorlopige-aanslag-aanvragen
export const FORM_OF = { nl: '2025', in: 'MIG2025', out: 'MIG2025', abroad: 'CA2025' };
const VA_YEARS = ['2026', '2027'];
// S: texts; FORMS: app/forms.js; url(form): the link that opens a form; name(form): its name in the page language; extra: the 30% ruling box
const el = (t, a = {}, ...k) => { const e = document.createElement(t); for (const [n, v] of Object.entries(a)) if (v != null) n.startsWith('on') ? e.addEventListener(n.slice(2), v) : e.setAttribute(n, v); e.append(...k.flat().filter((x) => x != null && x !== false)); return e; };
export function whichForm(S, FORMS, url, name, extra) {
  const box = el('section', { class: 'which', 'aria-labelledby': 'which-h' }), ans = {};
  const radio = (q, key, opts) => el('fieldset', {}, el('legend', {}, q), ...opts.map(([v, t]) => el('label', {}, el('input', { type: 'radio', name: 'w-' + key, value: v, ...(ans[key] === v ? { checked: '' } : {}), onchange: () => { ans[key] = v; if (key === 'where') delete ans.income; draw(); box.querySelector(`input[name=w-${key}][value=${v}]`)?.focus(); } }), ' ', t)));
  const formLink = (f) => el('a', { class: 'go', href: url(f) }, S.w_open + ': ' + name(f));
  function result() { const w = ans.where; if (!w || (w === 'abroad' && !ans.income) || !ans.va) return null;
    const f = w === 'abroad' && ans.income === 'no' ? null : FORM_OF[w], why = S[w === 'nl' ? 'w_r_IH' : w === 'abroad' ? (f ? 'w_r_CA' : 'w_r_none') : 'w_r_MIG'];
    const variant = w === 'nl' || w === 'in' ? 'NL' : 'BTL', va = ans.va === 'yes' ? VA_YEARS.map((y) => `VA${y}${variant}`).filter((x) => FORMS[x]) : [];
    return el('div', { class: 'answer', role: 'status' }, el('h3', {}, S.w_result), el('p', {}, why), f ? el('p', {}, formLink(f)) : null,
      va.length ? el('p', {}, S.w_r_VA + ' ' + S[variant === 'NL' ? 'w_r_VA_NL' : 'w_r_VA_BTL']) : null, va.length ? el('p', { class: 'links' }, ...va.flatMap((x, i) => [i ? ' ' : null, formLink(x)])) : null,
      el('p', { class: 'src' }, S.w_src + ' ', el('a', { href: S.w_src_M_url, target: '_blank', rel: 'noopener' }, S.w_src_M), '; ', el('a', { href: S.w_src_C_url, target: '_blank', rel: 'noopener' }, S.w_src_C), '.'),
      el('p', {}, el('button', { type: 'button', class: 'link', onclick: () => { for (const k of Object.keys(ans)) delete ans[k]; draw(); } }, S.w_again))); }
  function draw() { box.replaceChildren(...[el('h2', { id: 'which-h' }, S.w_h), el('p', { class: 'sub' }, S.w_lead),
    radio(S.w_q1, 'where', [['nl', S.w_a_nl], ['in', S.w_a_in], ['out', S.w_a_out], ['abroad', S.w_a_abroad]]),
    ans.where === 'abroad' ? radio(S.w_q2, 'income', [['yes', S.w_yes], ['no', S.w_no]]) : null,
    ans.where && (ans.where !== 'abroad' || ans.income) ? radio(S.w_q3, 'va', [['yes', S.w_yes], ['no', S.w_no]]) : null, result(), extra].filter(Boolean)); }   // replaceChildren would print null as text
  draw(); return box; }
// the 30% ruling in general (user's decisions 2026-12-27), on the start page next to the choice of form; the same box as at the wage screens
export const rulingBox = (S) => { const a = (t, href) => el('a', { href, target: '_blank', rel: 'noopener' }, t);
  return el('details', { class: 'ruling' }, el('summary', {}, S.r_h), el('p', {}, S.r_what), el('p', {}, S.r_wage), el('p', {}, S.r_box), el('p', { class: 'src' }, S.r_src + ' ', a(S.r_src1, S.r_src1_url), '; ', a(S.r_src2, S.r_src2_url), '.')); };
