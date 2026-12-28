// Shows blocks of the tax information: [[section, kind, html or table rows, id]]. Used by the information page and by the question marks in the return.
export const bare = (h) => h.replace(/<br>/g, ' ').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&amp;/g, '&');
export const heading = (k) => (/^h[2-5]$/.test(k) ? +k[1] : 0);
export const anchor = (b, i) => b[3] || '@' + i;
// the blocks of one section: the heading and everything under it
export function section(blocks, at) { const i = blocks.findIndex((b, n) => heading(b[1]) && anchor(b, n) === at); if (i < 0) return null; let j = i + 1; while (j < blocks.length && !(heading(blocks[j][1]) && heading(blocks[j][1]) <= heading(blocks[i][1]))) j++; return blocks.slice(i, j); }
// href(topic, anchor) gives the address for a link inside the tax information, or null if the topic does not exist
export function html(blocks, { year, href, ids = true, start = 0 }) {
  const links = (h) => h.replace(/<a href="([^"]*)">/g, (m, u) => { const i = u.match(/^([\w-]*)(?:#(.*))?$/), to = i && href(i[1], i[2] || ''); return to ? `<a ${to}>` : `<a href="${/^https?:|^mailto:/.test(u) ? u : 'https://www.belastingdienst.nl' + (u[0] === '/' ? '' : `/wps/wcm/connect/fisin/fisin${year}/`) + u}" target="_blank" rel="noopener">`; });
  let h = '', box = '', list = 0; const shut = () => { h += '</ul>'.repeat(list); list = 0; };
  blocks.forEach((b, i) => { const [f, k] = b[1].includes(':') ? b[1].split(':') : ['', b[1]], depth = k.endsWith('li') ? 1 + (k.length - 2) / 3 : 0, at = ids && (b[3] || heading(k)) ? ` id="${anchor(b, i + start)}"` : '';
    if (f !== box || k === 'head') { shut(); if (box) h += '</div>'; if (f) h += `<div class="box b-${f}">`; box = f; }
    if (list > depth) { h += '</ul>'.repeat(list - depth); list = depth; } while (list < depth) { h += '<ul>'; list++; }
    if (k === 'table') h += `<div class="scroll"><table>${b[2].map((r) => `<tr>${r.map(([g, cs, rs, s]) => `<${g} colspan="${cs}" rowspan="${rs}">${links(s)}</${g}>`).join('')}</tr>`).join('')}</table></div>`;
    else { const g = heading(k) ? k : depth ? 'li' : 'p'; h += `<${g}${at}>${k === 'head' ? `<strong>${links(b[2])}</strong>` : links(b[2])}</${g}>`; } });
  shut(); return h + (box ? '</div>' : '');
}
