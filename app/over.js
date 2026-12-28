// The story behind the project. Texts: app/lang/over.<language>.json, one file per language.
import { chosen, switcher, page } from '/app/langs.js';
const $ = (s) => document.querySelector(s); let lang = chosen();
const LI = 'https://www.linkedin.com/feed/update/urn:li:activity:';
const URL_OF = { post1: LI + '7168590689742626817/', post2: LI + '7298240093645918208/', post3: 'https://lnkd.in/p/ePfRdmkc', post4: 'https://lnkd.in/p/ejaMP64A', book: 'https://www.amazon.nl/dp/B0GQVPSX32', linkedin: 'https://www.linkedin.com/in/ernst-van-gassen-9196a7b5/', mail: 'mailto:info@arktosailab.com' };
const links = (t) => t.replace(/\{(\w+)\|([^}]*)\}/g, (m, k, x) => (k === 'mail' ? `<a href="${URL_OF[k]}">${x}</a>` : `<a href="${URL_OF[k]}" target="_blank" rel="noopener">${x}</a>`));
async function draw() { const x = await (await fetch(`/app/lang/over.${lang}.json`)).json(), p = (t) => `<p>${links(t)}</p>`; document.documentElement.lang = lang; if (!document.documentElement.hasAttribute('data-lang')) document.title = x.title; $('#back').textContent = x.back; $('#back').href = page('start', lang); switcher($('#lang'), lang, (l) => { lang = l; history.replaceState(null, '', '?lang=' + l); draw(); });
  $('#story').innerHTML = `<div class="hero"><div class="narrow"><h1>${x.h1}</h1><p>${x.lead}</p></div></div><div class="narrow"><h2>${x.how}</h2><ol class="time">${x.time.map(([d, h, t, l]) => `<li><b>${d}</b><h3>${h}</h3>${p(t)}${l ? p(l) : ''}</li>`).join('')}</ol><h2>${x.work}</h2><div class="figs">${x.figs.map(([n, t]) => `<div><strong>${n}</strong><span>${t}</span></div>`).join('')}</div><h2>${x.not}</h2>${x.nots.map(p).join('')}<h2>${x.who}</h2>${x.me.map(p).join('')}<div class="acts"><a href="${page('start', lang)}">${x.go[0]}</a><a href="${page('info', lang)}">${x.go[1]}</a></div></div>`; }
draw();
import('/app/foot.js').then((m) => m.addFooter(lang));   // our footer (copyright, byline, date, licence); a static page (build/seo.py) has it already
