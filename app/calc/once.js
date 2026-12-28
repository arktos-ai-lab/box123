// One return -> figures per person, in the visitor's own browser. Port of calc/once.py (same names and order).
// Without a split, fiscal partners get the split with the lowest joint amount to pay.
import { toCase } from './convert.js';
import { JOINT, NOBODY, PARTNER, dumps, float } from './facts.js';
import { records as people } from './records.js';

const AMOUNT = { eigen_woning: ['saldo_eigen_woning', 'aftrek_kleine_schuld_toegerekend', '-voordeel_kapitaalverzekering_voor_2001'], box2: ['inkomen_box2'], zorgkosten: ['aftrek_specifieke_zorgkosten'], giften: ['aftrek_periodieke_giften', 'aftrek_andere_giften'], box3: ['grondslag_sparen_en_beleggen'], dividendbelasting: ['verrekende_dividendbelasting'] };
const KEYS = [...JOINT, 'alimentatie', 'weekend', 'studie', 'restant'];
const CARE = ['geneeskundige_hulp', 'medicijnen', 'hulpmiddelen', 'vervoer', 'gezinshulp'];
const add = (l) => l.reduce((t, x) => t + +(x || 0), 0);

// The engine (wasm/src/lib.rs): a JSON text goes in through shared memory, a JSON text comes out.
export function engine(module) {
  const imports = {}; for (const i of WebAssembly.Module.imports(module)) (imports[i.module] ??= {})[i.name] = () => { throw new Error('engine asks for ' + i.name); };
  const x = new WebAssembly.Instance(module, imports).exports;
  return (text) => { const b = new TextEncoder().encode(text), p = x.room(b.length); new Uint8Array(x.memory.buffer, p, b.length).set(b); const q = x.calculate(p, b.length), n = new DataView(x.memory.buffer).getUint32(q, true), out = new TextDecoder().decode(new Uint8Array(x.memory.buffer, q + 4, n)); x.done(q, n + 4); const got = JSON.parse(out); if (got.failed) throw new Error(got.failed); return got; };
}

// laws: {laws: [yaml], outputs: [names]}, made by build/engine.py
export function calculator(module, { laws, outputs }, shapes) {
  const send = engine(module), LAW = 'aangifteprogramma_2025';
  const ask = (names, jobs, yaml = []) => send(dumps({ laws: yaml, law: LAW, outputs: names, date: '2025-12-31', cases: jobs.map(([id, records, bsn]) => ({ id, people: records, bsn })), trace: null }));
  ask(outputs, [], laws);

  // Factor C of the care decree: the combined levy of the same return with the care costs left out (run.py: what_if_without_care_costs)
  const whatIf = (groups) => {
    const jobs = [], to = new Map();
    groups.forEach((g, i) => { if (!g.some((p) => CARE.some((k) => +(p[k] || 0)))) return; const without = g.map((p) => ({ ...p, ...Object.fromEntries(CARE.map((k) => [k, 0])) })); for (const p of g) if (p.bsn !== NOBODY) { jobs.push([`${i}|${p.bsn}`, without, p.bsn]); to.set(`${i}|${p.bsn}`, p); } });
    if (jobs.length) for (const [k, a] of Object.entries(ask(['toon_gecombineerde_inkomensheffing'], jobs))) { if (a.error) throw new Error(a.error); to.get(k).inkomensheffing_zonder_zorgkosten = a.outputs.toon_gecombineerde_inkomensheffing; }
  };

  return ({ answers, split }) => {
    const case_ = toCase(answers, shapes), given = case_.divide || {}, known = new Map(); let first;
    const solve = (splits) => {
      const fresh = splits.filter((s) => !known.has(s.join())), groups = fresh.map((s) => { const share = Object.fromEntries(KEYS.map((k, i) => [k, float(s[i])])); return people({ ...case_, divide: { ...given, alim: share.alimentatie, weekend: share.weekend, studie: share.studie, restant: share.restant } }, Object.fromEntries(JOINT.map((k) => [k, share[k]]))); });
      if (groups.length) {
        whatIf(groups); first ??= groups[0];
        const got = ask(outputs, groups.flatMap((g, i) => g.filter((p) => p.bsn !== NOBODY).map((p) => [`${i}|${p.bsn}`, g, p.bsn])));
        fresh.forEach((s) => known.set(s.join(), {}));
        for (const [k, a] of Object.entries(got)) { if (a.error) throw new Error(a.error); const [i, bsn] = k.split('|'); known.get(fresh[i].join())[bsn] = a.outputs; }
      }
      return splits.map((s) => add(Object.values(known.get(s.join())).map((o) => o.toon_te_betalen)));
    };
    const half = KEYS.map((k) => +(split?.[k] ?? 50)); solve([half]);
    const at = Object.values(known.get(half.join())), couple = PARTNER in known.get(half.join()), joined = answers.map((a) => a.id).join('');
    let items = {};
    if (couple) {
      for (const k of JOINT) items[k] = add(at.flatMap((o) => AMOUNT[k].map((n) => n[0] === '-' ? -o['toon_' + n.slice(1)] : o['toon_' + n]))) / 100;   // '-': taken off (a pre-2001 policy payout is in saldo_eigen_woning but not divided, LS_r42_a5)
      const pair = first.slice(0, 2), [filer, partner] = pair;
      if (+(filer.aandeel_weekend ?? 100) + +(partner.aandeel_weekend ?? 100) < 101) items.weekend = Math.max(0, Math.ceil((filer.weekend_dagen * 1300 + filer.weekend_km * 23 - (filer.weekend_vergoeding || 0)) / 100)); // both hold a share, so there is something to divide
      items.studie = add(pair.flatMap((p) => (p.studiejaren || []).map((y) => Math.max(0, y.bedrag - 25000)))) / 100;
      if (joined.includes('fipnaam')) items.restant = add(pair.map((p) => p.restant_persoonsgebonden_aftrek)) / 100;
      const paid = add(pair.map((p) => p.alimentatie_betaald)), own = answers.some((a) => a.id.includes('aftalim') && a.who === 'p');
      if (paid && !own && !answers.some((a) => a.id.endsWith('pgaanglandjaar'))) items.alimentatie = paid / 100;
      items = Object.fromEntries(Object.entries(items).filter(([, v]) => v));
    }
    let best = half;
    if (Object.keys(items).length && !split) for (const [n, step] of [[0, 25, 50, 75, 100], [-10, 10], [-5, 5], [-1, 1]].entries()) for (let round = 0; round < 6; round++) {
      const near = new Map([[best.join(), best]]);
      KEYS.forEach((k, i) => { if (k in items) for (const d of step) { const s = best.with(i, n ? Math.min(100, Math.max(0, best[i] + d)) : d); if (!near.has(s.join())) near.set(s.join(), s); } });
      const list = [...near.values()].sort((a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; }), tried = solve(list), now = tried[list.indexOf(best)], low = Math.min(...tried);
      if (low >= now) break;
      best = list[tried.indexOf(low)];
    }
    const figures = {}; for (const [bsn, o] of Object.entries(known.get(best.join()))) figures[bsn === PARTNER ? 'p' : 'a'] = Object.fromEntries(Object.entries(o).filter(([k, v]) => k.startsWith('toon_') && typeof v === 'number').map(([k, v]) => [k.slice(5), v / 100]));
    if (answers.some((a) => a.id.endsWith('_aanvgeginkdremp') && a.v === 'Ja')) delete figures.p; // what the partner earned was only asked for thresholds and credits; the partner files a return of their own
    return { people: figures, split: Object.fromEntries(KEYS.map((k, i) => [k, best[i]]).filter(([k]) => k in items)), items };
  };
}
