// What one business withdrew, paid in and earned, from its own answers. test/profit.mjs checks these figures against the ones the practice form showed.
// The answers come in as a list [id, value] of visible fields of that business; amounts as typed, choices as their code.
const num = (v) => (/^-/.test(String(v).trim()) ? -1 : 1) * (+String(v ?? '').replace(/,.*$/, '').replace(/\D/g, '') || 0);
const day = (s) => { const m = String(s || '').match(/(\d+)-(\d+)-(\d+)/); return m ? Date.UTC(+m[3], +m[2] - 1, +m[1]) / 864e5 : null; };
const Y = 2025, FIRST = day('01-01-' + Y), LAST = day('31-12-' + Y), DAYS = LAST - FIRST + 1;
const group = (list, re) => { const o = {}; for (const [id, v] of list) { const m = id.match(re); if (m) (o[m[1]] ||= {})[m[2]] = v; } return Object.values(o); };
export const sum = (list, codes) => list.reduce((t, [id, v]) => t + (codes.split(' ').includes(id.split('_').pop()) ? num(v) : 0), 0);
const period = (x, k) => { const b = Math.max(day(x[k + '~b'] ?? x[k + '_b']) ?? FIRST, FIRST), e = Math.min(day(x[k + '~e'] ?? x[k + '_e']) ?? LAST, LAST); return [b, Math.max(b - 1, e)]; };
// art. 3.19: private use of a home that belongs to the business
const homeOf = (x) => { const w = num(x.wpontwonwwd); if (!w) return 0; const [b, e] = period(x, 'wpontwonper'); const r = [[12500, .0065], [25000, .0085], [50000, .0095], [75000, .0105], [1330000, .012]].find(([t]) => w <= t); return (r ? w * r[1] : 15960 + (w - 1330000) * .0235) * (e - b + 1) / DAYS; };
// art. 3.20: private use of a car of the business. Electric cars keep the reduction of the year of first admission for 60 months: [percent, up to this catalogue value]
const LESS = { 2020: [.14, 45000], 2021: [.10, 40000], 2022: [.06, 35000], 2023: [.06, 30000], 2024: [.06, 30000], 2025: [.05, 30000] };
function carOf(x) { const own = num(x.wpontautstandcata), done = (full, net) => ({ full, net }); if (!own || x.wpontaut500meer === 'Nee') return done(0, 0); const [b, e] = period(x, 'wpontautstandper'); const old = x.wpontautbouw === 'BOUWJAARAUTO2', y = +(String(x.wpontauttoegel || '').match(/\d+$/)?.[0] || 0); if (x.wpontautbouw === 'BOUWJAARAUTO3' || (!old && !y)) return done(0, 0);
  const before2017 = !old && y === 1, rate = old || before2017 ? .25 : .22, energy = +(String(x.wpontautenergie || '').match(/\d$/)?.[0] || 4), since = before2017 ? +(String(x.wpontauttenaamgest || '').match(/\d+$/)?.[0] || 0) + 2010 : 2015 + y, month = +(String(x.wpontauttoegelbeginovergang || x.wpontautnaambeginovergang || '').match(/\d+$/)?.[0] || 0);
  const year = (which) => { const [p, top] = LESS[which]; return rate * own - (energy > 3 ? 0 : p * (energy === 3 ? Math.min(own, top) : own)); }; const n = e - b + 1; let t;
  if (since === Y - 5 && month) { const end = Math.min(Math.max(Date.UTC(Y, month, 0) / 864e5, b - 1), e); t = (year(Y - 5) * (end - b + 1) + year(Y) * (e - end)) / DAYS; } else t = (year(since > Y - 5 && LESS[since] ? since : Y) * n) / DAYS;
  const full = Math.floor(t + 1e-6), cost = x.wpontautkost == null || x.wpontautkost === '' ? full : Math.min(full, num(x.wpontautkost)); return done(full, Math.max(0, cost - num(x.wpontautafeigrek))); }
const share = (v, pct) => (pct == null || pct === '' ? null : v * num(pct) / 100);
// side: 'aang' or 'part'; both: the business is of both partners
export function withdrawals(list, side, both) { const s = (codes) => sum(list, codes.split(' ').map((c) => c + side).join(' ')), mine = !both || side === 'aang';
  const homes = group(list, /priveontwoninginvoerlijst(\d+)_(\w+(?:~[be])?)$/).reduce((t, x) => t + Math.floor((both ? share(homeOf(x), x['wpontwonspger' + side]) ?? 0 : homeOf(x)) + 1e-6), 0);
  const cars = group(list, /priveontautoinvoerlijst(\d+)_(\w+(?:~[be])?)$/).reduce((t, x) => t + Math.floor((both ? share(carOf(x).net, x['wpontautvan' + side]) ?? (mine ? carOf(x).net : 0) : carOf(x).net) + 1e-6) + num(x['wpontautbijz' + side]), 0);
  const prop = { out: 0, outLand: 0, in: 0 }; for (const x of group(list, /wontonrpan(\d+)_(\w+)$/)) { const v = Math.floor(both ? share(num(x.wontonrwrd), x['wontonrperc' + side]) ?? 0 : num(x.wontonrwrd)); if (/1$/.test(x.wontonrsoort)) prop.in += v; else if (/2$/.test(x.wontonrsoort)) prop[x.wontonrcult === 'Nee' ? 'outLand' : 'out'] += v; }
  return { homes, cars, ...prop, total: s('wpontcontbdrg wpontnatgoedovp wpontoverig') + homes + cars + prop.out + prop.outLand, paidIn: s('wpstortbdrg') + prop.in }; }
export const carFull = (list, n) => carOf(group(list, /priveontautoinvoerlijst(\d+)_(\w+(?:~[be])?)$/)[n - 1] || {});
// "Fiscalewinstberekening": the lines of the screen for one owner. capital: {begin, end} of this owner when the business is of both
export function profit(list, side, both, capital) { const s = (codes) => sum(list, codes.split(' ').map((c) => c + side).join(' ')), w = withdrawals(list, side, both); const eq = (p) => sum(list, ['eig', 'egal', 'her', 'oud'].map((c) => p + c).join(' '));
  const end = both ? capital.end : eq('wpasvermboek'), begin = both ? capital.begin : eq('wpasvermboekb'), o = { end, begin, change: end - begin, out: w.total, in: w.paidIn }; o.sub = o.change + o.out; o.gain = o.sub - o.in; o.costs = s('wnafkostboe wnafkostovr wnafkostovrged'); o.sub2 = o.gain + o.costs; o.reserves = s('wtoeresafeg wtoeresafher wtoeresafoud') - s('wtoerestoeveg wtoerestoevher'); o.sub3 = o.sub2 + o.reserves; o.exempt = s('wvrijwbbos wvrijwbkw wvrijwbov'); o.total = o.sub3 - o.exempt; return o; }
