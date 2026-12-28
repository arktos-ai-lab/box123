// Form engine: holds the answers and decides what is visible. No page code here, so the same file runs in the browser and in tests.
// a repeat number is the number at the end of a middle part of an id: kindereninvoer_pgkindtitel2_pgkindnaam -> kindereninvoer_pgkindtitel#_pgkindnaam
export const bare = (id) => id.split('_').map((x, i, a) => (i && i < a.length - 1 && !/box\d$/i.test(x) ? x.replace(/\d+$/, '#') : x)).join('_');
// the code of an element is the last part of its id; a notice (x_i01, x_w02, x_maximum) keeps the part before it, or all notices would share one code
export const code = (id) => { const p = id.split('_'), l = p.pop(); return p.length && /^([a-z]?\d+|maximum|intro)$/.test(l) ? p.pop().replace(/#$/, '') + '_' + l : l; };
export const nums = (id) => id.split('_').slice(1, -1).filter((x) => /\d$/.test(x) && !/box\d$/i.test(x)).map((x) => [x.replace(/\d+$/, ''), x.match(/\d+$/)[0]]);
const common = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
export class Engine {
  constructor(screens, rules, helpers = {}, derived = {}) { this.derived = derived;
    this.values = new Map(); this.screens = new Map(screens.map((s) => [s.key, s])); this.where = new Map(); this.helpers = helpers; this.unknown = new Set(); this.ctx = { who: 'a', at: '' };
    for (const s of screens) { s.shared = !s.perPerson; const put = (id, n) => { const c = code(bare(id)); if (!this.where.has(c)) this.where.set(c, []); const l = this.where.get(c); if (!l.some((x) => x.id === id)) l.push({ id, screen: s, node: n }); };
      const walk = (a) => { for (const n of a) { if (n.t === 'field' || n.t === 'panel' || n.t === 'notice' || n.t === 'heading') put(n.key, n); for (const r of n.rows || []) for (const c of r.cells) if (c.id) put(c.id.replace(/_[be]$/, ''), c); if (n.kids) walk(n.kids); } }; walk(s.body); }
    const isJa = (h) => this.val(h) === 'Ja', isNee = (h) => this.val(h) === 'Nee', gevuld = (h) => { const v = this.val(h); return v != null && v !== ''; };
    this.rules = rules({ isJa, isNee, isNietJa: (h) => !isJa(h), isNietNee: (h) => !isNee(h), gevuld, leeg: (h) => !gevuld(h), zichtbaar: (h) => this.vis(h), waarde: (h) => { const v = this.val(h); return v == null || v === '' ? null : v; }, F: (c) => this.find(c), E: (n) => n });
    this.memo = new Map(); this.busy = new Set(); }
  slot(who, id) { return `${who}|${id}`; }
  set(who, id, v) { const k = this.slot(who, id); if (v == null || v === '') this.values.delete(k); else this.values.set(k, v); this.memo.clear(); }
  get(who, id) { return this.values.get(this.slot(who, id)) ?? null; }
  // the field with this code that is closest to where we are: same panel, same screen, then elsewhere
  find(c) { const l = this.where.get(c); if (!l) return { code: c, who: this.ctx.who, id: null }; const at = this.ctx.at, b = bare(at);
    const best = l.length === 1 ? l[0] : l.reduce((x, y) => (common(y.id, b) > common(x.id, b) ? y : x)); let id = best.id; for (const [n, i] of nums(at)) id = id.replace(`${n}#`, n + i); { const b = this.ctx.who.match(/\d+$/); if (b) id = id.replace('wondpanlijst#', 'wondpanlijst' + b[0]); } id = id.replace(/#/g, '1'); // on the screens of the second business: that business
    const own = this.screens.get(this.ctx.screen) === best.screen; return { code: c, id, who: own || best.screen.perBusiness && /\d/.test(this.ctx.who) ? this.ctx.who : best.screen.shared ? 'g' : this.ctx.who === 'g' ? 'a' : this.ctx.who[0], screen: best.screen.key }; }
  val(h) { if (!h) return null; if (!h.id) { const f = this.helpers[h.code]; if (f) return f(this, this.ctx); this.unknown.add(h.code); return null; } if (!this.vis(h)) return null; return this.get(h.who, h.id) ?? this.computed(h); }
  computed(h) { const f = this.helpers[h.code]; return f ? f(this, this.ctx) : null; }
  vis(h) { if (!h.id) return this.val(h) != null; const k = h.who + '|' + h.id; if (this.memo.has(k)) return this.memo.get(k); if (this.busy.has(k)) return true; this.busy.add(k);
    const old = this.ctx; this.ctx = { ...old, who: h.who, at: h.id, screen: h.screen || old.screen }; let r; try { const c = h.code ?? code(bare(h.id)), d = this.derived[c], f = this.rules[c]; const own = this.helpers.$show?.[c] ?? this.helpers.$family?.(c, h, this); r = own ? !!own(this, h) : f && !d ? !!f() : d ? this.tree(d.tree, h) : this.fallback(h); } finally { this.ctx = old; this.busy.delete(k); } this.memo.set(k, r); return r; }
  // a row is only on screen when every panel around it is
  shownIn(id, who, sc) { const b = bare(id); const path = []; const go = (a) => a.some((n) => n.key === b || n.rows?.some((r) => r.cells.some((c) => c.id?.replace(/_[be]$/, '') === b)) || (n.kids && go(n.kids) && path.push(n))); go(sc.body);
    return path.every((n) => { let k = n.key; for (const [x, i] of nums(id)) k = k.replace(`${x}#`, x + i); return this.vis({ code: code(b === n.key ? b : bare(k)), id: k, who, screen: sc.key }); }); }
  // derived rule: a yes/no tree over answers given earlier in the form
  tree(z, h) { while (Array.isArray(z)) z = this.test(z[0], h) ? z[1] : z[2]; return !!z; }
  test(k, h) { if (k.startsWith('who=')) return k.slice(4) === h.who[0]; const any = k.startsWith('any:'), m = k.replace(/^(any:|\^)/, '').match(/^(\w+)(=|>)(.*)$/), [, c, op, want] = m; const ok = (v) => (v == null || v === '' ? false : op === '>' ? (/standken$/.test(c) && (h.code ?? code(bare(h.id || ''))) === 'wpontautvervgoed' && /[A-Za-z]/.test(String(v)) ? true : parseFloat(String(v).replace(/\./g, '')) > 0) /* a registration number that starts with letters (AB123C) opens the first car question too; the recordings of the income tax return only had ones that start with a digit */ : want === '*' ? true : v === want);
    if (!any) { const f = this.find(c); if (!f.id) return false; if (want === 'Nee' && op === '=' && this.where.get(c)?.every((x) => x.node?.type === 'checkbox') && this.vis(f)) return !this.all(c).some((x) => x.v === 'Ja' && (k[0] === '^' || x.id === f.id)); if (k[0] === '^') return this.all(c).some((x) => ok(x.v)); return ok(this.val(f)); }
    const l = this.where.get(c)?.find((x) => this.screens.get(h.screen) === x.screen); if (!l) return false; const re = this.anyRe(l.id, h.id);
    for (const [s, v] of this.values) { const [w, id] = s.split('|'); if (w === h.who && re.test(id) && ok(v) && this.vis({ code: c, id, who: w, screen: h.screen })) return true; } return false; }
  anyRe(key, at) { return new RegExp('^' + key.replace(/([^_]+)#/g, (x, n) => { const i = nums(at).find(([y]) => y === n); return n + (i ? i[1] : '\\d+'); }) + '$'); }
  // all values given anywhere in the form for one question, with the person they belong to
  all(c) { const l = this.where.get(c) || [], o = []; for (const [s, v] of this.values) { const [who, id] = s.split('|'); for (const x of l) if (bare(id) === x.id) { const h = { code: c, id, who, screen: x.screen.key }; if (this.vis(h)) o.push({ ...h, v }); } } return o; }
  fallback(h) { return this.guess?.(h) ?? true; } }
