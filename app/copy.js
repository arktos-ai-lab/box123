// The copy sheet (PREMISE recommendation 1): for every answered question, in the real screen order, the Dutch screen title, the Dutch question
// exactly as the real form shows it, the same question in the page language, and the value to type. app/ui.js draws every filled-in screen
// twice (once without the translation table, so in Dutch, once in the page language) and hands each drawn screen to harvest(); the rows
// are matched by the id of the field, which is the same in every language. Language-neutral: the columns come from app/lang/site.<language>.json.
const clean = (s) => String(s || '').replace(/\u00ad/g, '').replace(/\s+/g, ' ').trim();
const sane = (s) => (s && !/\[object /.test(s) ? clean(s) : '');
// one drawn screen (#main) -> { title, rows: [{ key, head, q, v, fake }] }; only questions with an answer, our own boxes left out
export function harvest(main) {
  const title = clean(main.querySelector('h1')?.textContent), rows = [], done = new Set(); let head = '';
  const walk = document.createTreeWalker(main, NodeFilter.SHOW_ELEMENT, { acceptNode: (n) => (n.closest('[data-ours], .go, .help, dialog') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  for (let n = walk.currentNode; n; n = walk.nextNode()) {
    if (/^H[2-4]$/.test(n.tagName)) { head = clean(n.textContent); continue; }
    if (!/^(INPUT|SELECT|TEXTAREA)$/.test(n.tagName) || n.type === 'hidden') continue;
    const key = n.type === 'radio' ? n.name : n.id; if (!key || done.has(key)) continue;
    let v = '';
    if (n.type === 'radio') { const on = [...main.querySelectorAll('input[type=radio]')].find((x) => x.name === n.name && x.checked); v = on ? clean(on.closest('label')?.textContent) : ''; }
    else if (n.type === 'checkbox') v = n.checked ? '✓' : '';
    else if (n.tagName === 'SELECT') v = n.value && n.value !== 'NULL' ? clean(n.selectedOptions[0]?.textContent) : '';
    else { if (n.readOnly && !n.dataset.priv) continue; v = clean(n.value); if (v && n.closest('.euro')) v = '€ ' + v; if (v && n.closest('.pct')) v += '%'; }
    if (!v) continue; done.add(key);
    const row = n.closest('.row, .chk, td'), lab = row && !/^TD$/.test(row.tagName) ? row.querySelector('.lab label, .lab > span, .lab, label') : null;
    const group = n.type === 'radio' ? n.closest('[role=radiogroup]')?.getAttribute('aria-label') : null;
    const q = sane(n.type === 'checkbox' ? row?.querySelector('label')?.textContent : '') || sane(group) || (row?.tagName === 'TD' ? sane(n.getAttribute('aria-label')) : '') || sane(lab?.textContent) || sane(n.getAttribute('aria-label'));
    rows.push({ key, head, q, v, fake: !!n.dataset.fake }); }
  return { title, rows }; }

// both languages of one screen -> rows of the sheet
export function pairUp(nl, mine) { const by = new Map(mine.rows.map((r) => [r.key, r])); return { title: nl.title, mine: mine.title, rows: nl.rows.map((r) => { const o = by.get(r.key) || r; return { head: r.head, q: r.q, tr: o.q, tv: o.v !== r.v ? o.v : '', v: r.v, fake: r.fake }; }) }; }

// the sheet itself: a section for the print (#paper) or the screen. S: texts of this site; dutch: the page is in Dutch (no translation column)
export function copySheet(screens, S, dutch, el) {
  const head = el('tr', {}, el('th', { scope: 'col' }, S.copy_col_q), dutch ? null : el('th', { scope: 'col' }, S.copy_col_tr), el('th', { scope: 'col' }, S.copy_col_val));
  const line = (r) => el('tr', {}, el('td', { lang: 'nl' }, r.q), dutch ? null : el('td', {}, r.tr + (r.tv ? ` (${r.tv})` : '')), el('td', { class: 'val' }, el('strong', { lang: 'nl' }, r.v), r.fake ? el('small', {}, ' ' + S.copy_dummy) : null));
  const sub = (t) => el('tr', { class: 'sub' }, el('th', { colspan: dutch ? 2 : 3, scope: 'colgroup', lang: 'nl' }, t));
  const title = (s) => el('h2', { lang: 'nl' }, s.title, dutch || !s.mine || s.mine === s.title ? null : el('span', { class: 'tr', lang: '' }, ' (' + s.mine + ')'));
  const body = screens.filter((s) => s.rows.length).map((s) => el('section', { class: 'copyscreen' }, title(s),
    el('table', { class: 'copy' }, el('thead', {}, head.cloneNode(true)), el('tbody', {}, ...s.rows.flatMap((r, i) => [r.head && r.head !== s.rows[i - 1]?.head ? sub(r.head) : null, line(r)]).filter(Boolean)))));
  return el('section', { class: 'copysheet' }, el('h1', {}, S.copy_title), el('p', {}, dutch ? S.copy_lead_nl : S.copy_lead), el('p', {}, S.copy_by_hand), ...(body.length ? body : [el('p', {}, S.copy_empty)]));
}
// the same as a CSV file (UTF-8, opens in a spreadsheet)
export function copyCsv(screens, S, dutch) { const q = (s) => '"' + String(s ?? '').replace(/"/g, '""') + '"', lines = [[S.copy_screen, S.copy_col_q, ...(dutch ? [] : [S.copy_col_tr]), S.copy_col_val].map(q).join(',')];
  for (const s of screens) for (const r of s.rows) lines.push([s.title + (r.head ? ' / ' + r.head : ''), r.q, ...(dutch ? [] : [r.tr + (r.tv ? ` (${r.tv})` : '')]), r.v + (r.fake ? ' (' + S.copy_dummy + ')' : '')].map(q).join(','));
  return '\ufeff' + lines.join('\r\n') + '\r\n'; }
