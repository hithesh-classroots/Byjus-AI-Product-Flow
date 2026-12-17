/* Answer types, part 3: the Fill family built from boxes and a keypad (G4 list, spec 2026-11-06-g4-unbuilt-answer-types).
     fraction   fraction boxes: [whole] top / bar / bottom, unit after (Answer types (4a) fraction_pad; also mounts as 'fraction_pad')
     inputs     several labelled answers, each its own box or fraction boxes (Answer types (4a) several; also mounts as 'several')
     test_case  an example of the child's own, judged by a rule (pattern + slips), one box or fraction boxes
   ONE Box token and ONE keypad serve all three: the box is read-only (inputmode none, no device keyboard, no physical typing),
   tapped to select (empty, selected, filled, right, wrong); the keypad under the boxes shows digits 0 to 9 as the whole row,
   delete, and only the extra keys the spec lists. A fraction never shows "/" or a space key. A unit is printed, never keyed.
   Judged at Submit by the engine's Submit, each box on its own (Admin, 24 Nov, M02 live review, G4 Q10: "when I fundamentally write the
   wrong answer ... 4 is correct because the number of colored parts ... four should have actually got ticked, and the red should have only
   been on the denominator"): in a wrong fraction a box that is right turns green with a tick and stays on Try again; only a wrong box turns
   red with a cross above its corner and shakes, and Try again empties it and makes it the active box. A right fraction: every box green. State is in ctx.S.links (the engine's retry keeps it).
   The judge is a pure function: AnswerTypes.fillJudge(spec, response) -> { status, ok, text, per, bad }
     status   'right' | 'wrong' | 'incomplete' | 'invalid' (a zero denominator is invalid, never wrong)
     response a fraction: "3/4", "1 2/9" or {w,n,d}; inputs: an array of those or of numbers as text; test_case: the same as its box
   Load after answer-types.js (and types-fill.css). */
(function () {
'use strict';
const AT = window.AnswerTypes;
if (!AT || !AT._register) { if (window.console) console.error('types-fill.js: load answer-types.js first'); return; }
const { h } = AT._util;

/* ---------- texts (the Review Room player's own where it has one) ---------- */
const T_EMPTY = 'Tap a box, then tap the numbers.';
const T_TB = 'Fill the top and the bottom.';   /* Admin, 26 Nov 2026 ("Always reply", #181): the player says it in its strip on Check */
const T_WHOLE = 'Fill the whole number box too.';
const T_ALL = 'Fill every box.';
const T_ZERO = 'The bottom number cannot be 0. Change it.';
const T_SAME = 'That is the same amount, but not in the form asked for.';
const T_FRAC = 'Look again at what one part stands for.';
const T_NQ = 'Not quite.';
const MINUS = '−';
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const KEY_NAMES = { '−': 'minus', '.': 'point', ':': 'colon', '%': 'percent', '(': 'open bracket', ')': 'close bracket', '+': 'plus', '×': 'times', '÷': 'divided by', '=': 'equals' };

/* ---------- a spoken fraction (B124): "seventeen by nine", "17/9", "two and three by four", "one half" -> {w,n,d} in digits, else null */
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const NTH = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6, seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, twelfth: 12, twelfths: 12 };
const spokenFraction = (t) => {
  const words = String(t || '').toLowerCase().replace(/(\d)\s*\/\s*(\d)/g, '$1 by $2').replace(/\b(out of|divided by|upon|over)\b/g, 'by').replace(/[-,]|\.(?!\d)/g, ' ').split(/\s+/).filter(Boolean);
  const out = []; let open = false;   // open: the last number can still take a unit or a hundred ("twenty one", "one hundred five")
  words.forEach((x) => {
    const o = ONES.indexOf(x), tn = TENS.indexOf(x), last = out[out.length - 1];
    if (x === 'hundred' && typeof last === 'number') { out[out.length - 1] = last * 100; open = true; return; }
    const val = o >= 0 ? o : tn >= 0 ? (tn + 2) * 10 : null;
    if (val != null) { if (open && typeof last === 'number' && (last % 100 === 0 || (last % 10 === 0 && val < 10))) out[out.length - 1] = last + val; else out.push(val); open = true; return; }
    open = false;
    if (/^\d+$/.test(x)) out.push(+x); else if (NTH[x]) out.push('by', NTH[x]); else if (x === 'by' || x === 'and') out.push(x);
  });
  const m = out.join(' ').match(/^(?:(\d+) and )?(\d+) by (\d+)$/);
  return m ? { w: m[1] || '', n: m[2], d: m[3] } : null;
};

/* ---------- reading answers (Answer types (4a): the same tidy-up as the Review Room player) ---------- */
const tidy = (v) => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/[×*]/g, 'x').replace(/₹/g, '').replace(/,(?=\d{3}\b)/g, '').replace(/%$/, '');
const toNum = (v) => { const t = String(v == null ? '' : v).trim().replace(/[−–]/g, '-'); return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : null; };
const list = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]).map((v) => String(v));
const canon = (t) => (t === 'fraction_pad' ? 'fraction' : t === 'several' ? 'inputs' : t);
const hasSlash = (a) => String(a).indexOf('/') >= 0;
const hasSpace = (a) => /^\s*-?\d+\s+\d+\s*\/\s*\d+\s*$/.test(String(a));
/* Hithesh, 20 Nov (DL-answer-bar): variables are a, b, c, p, q, x, y, z only; their keys show only when the answer needs one */
const VARS = ['a', 'b', 'c', 'p', 'q', 'x', 'y', 'z'];
const hasVar = (a) => /[abcpqxyz]/i.test(String(a == null ? '' : a));
const VARFRAC = /^\s*(?:[0-9abcpqxyz]+\s+)?[0-9abcpqxyz]+\s*\/\s*[0-9abcpqxyz]+\s*$/i;
const asWritten = (s) => String(s == null ? '' : s).trim().toLowerCase().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ');
const clean = (s) => String(s == null ? '' : s).trim().replace(/^0+(?=\d)/, '');   // 007 -> 7, 0 stays 0

/* "3/4", "3 1/4" (and "5") as a written form + a value. The key is the written form (leading zeros and a 0 whole dropped). */
function parseFrac(s) {
  const t = String(s == null ? '' : s).trim().replace(/[−–]/g, '-').replace(/_/g, ' ');
  let m = t.match(/^(?:(-?\d+)\s+)?(-?\d+)\s*\/\s*(\d+)$/);
  if (m) {
    let w = m[1] != null ? parseInt(m[1], 10) : null; if (w === 0) w = null;
    const n = parseInt(m[2], 10), d = parseInt(m[3], 10);
    return { w, n, d, key: (w != null ? w + ' ' : '') + n + '/' + d, wl: m[1] != null ? m[1].replace(/^-/, '').length : 0, nl: m[2].replace(/^-/, '').length, dl: m[3].length };
  }
  if (/^-?\d+$/.test(t)) { const n = parseInt(t, 10); return { w: null, n, d: 1, key: String(n), wl: 0, nl: t.replace(/^-/, '').length, dl: 0 }; }
  return null;
}
const rat = (x) => { const neg = (x.w != null && x.w < 0) || x.n < 0; const t = (x.w == null ? 0 : Math.abs(x.w)) * x.d + Math.abs(x.n); return { n: neg ? -t : t, d: x.d }; };
const eqv = (a, b) => a.n * b.d === b.n * a.d;

/* boxes -> parts {w,n,d} (strings); a string "1 2/9" / "3/4" / "3/" / "/4" / "2" is split the same way */
function splitFrac(x) {
  const s = String(x == null ? '' : x).trim().replace(/_/g, ' ').replace(/[−–]/g, '-'), at = s.indexOf('/');
  if (at < 0) return { w: s, n: '', d: '' };
  const toks = s.slice(0, at).trim().split(/\s+/).filter(Boolean), d = s.slice(at + 1).trim();
  return toks.length >= 2 ? { w: toks[0], n: toks[1], d } : { w: '', n: toks[0] || '', d };
}
const ptrim = (p) => ({ w: String(p.w == null ? '' : p.w).trim(), n: String(p.n == null ? '' : p.n).trim(), d: String(p.d == null ? '' : p.d).trim() });
const noZeroWhole = (w) => (/^0*$/.test(w) ? '' : clean(w));
const compose = (p) => { const w = noZeroWhole(p.w), n = clean(p.n), d = clean(p.d); return n || d ? (w ? w + ' ' : '') + n + '/' + d : w; };

/* ---------- the model: what a spec means (fields, keys, widths) ---------- */
function slipList(slips) { return slips && !Array.isArray(slips) && typeof slips === 'object' ? Object.keys(slips).map((k) => ({ k, p: parseFrac(k), text: slips[k] })) : []; }
function mkFrac(o) {
  const accept = list(o.accept), acc = accept.map(parseFrac).filter((p) => p && p.d > 0);
  const slips = slipList(o.slips), also = Object.keys(o.also || {}).map((k) => ({ p: parseFrac(k), note: o.also[k] })).filter((x) => x.p && x.p.d > 0);
  const all = acc.concat(slips.map((s) => s.p).filter(Boolean), also.map((a) => a.p));
  const mx = (k) => all.reduce((m, p) => Math.max(m, p[k] || 0), 0);
  const dg = o.digits ? { w: o.digits, n: o.digits, d: o.digits } : null;
  return { kind: 'frac', mixed: !!o.mixed, vars: !!o.vars, label: o.label || '', unit: o.unit || '', accept, acc, slips, also, extras: [],
    max: dg || { w: Math.max(2, mx('wl')), n: Math.max(2, mx('nl')), d: Math.max(2, mx('dl')) } };
}
function mkNum(o) {
  const accept = list(o.accept), slipObj = o.slips && !Array.isArray(o.slips) && typeof o.slips === 'object' ? o.slips : {};
  const strs = accept.concat(Object.keys(slipObj));
  let extras;
  if (Array.isArray(o.keys)) extras = o.keys.map((k) => (String(k) === '-' ? MINUS : String(k))).filter((k, i, arr) => DIGITS.indexOf(k) < 0 && k !== '/' && k !== ' ' && arr.indexOf(k) === i);
  else { extras = []; strs.forEach((s) => String(s).replace(/\s/g, '').split('').forEach((ch) => { if (/\d/.test(ch)) return; const k = /[-−–]/.test(ch) ? MINUS : ch; if (extras.indexOf(k) < 0) extras.push(k); })); }
  extras.sort((a, b) => (a === MINUS ? -1 : b === MINUS ? 1 : a === '.' ? -1 : b === '.' ? 1 : 0));
  const sign = (extras.indexOf(MINUS) >= 0 ? 1 : 0) + (extras.indexOf('.') >= 0 ? 1 : 0);
  const longest = strs.reduce((m, s) => Math.max(m, String(s).replace(/\s/g, '').length), 0);
  const v = o.digits ? o.digits + sign : Math.min(10, Math.max(2, longest));
  return { kind: 'num', mixed: false, label: o.label || '', unit: o.unit || '', accept, slips: slipObj, extras, max: { v } };
}
function model(spec) {
  if (spec._fl) return spec._fl;
  const t = canon(spec.type), M = { type: t, exact: !!spec.exact, miss: spec.miss, fields: [], labelled: t === 'inputs', pattern: spec.pattern, tslips: [] };
  if (t === 'fraction') {
    const acc = list(spec.accept != null ? spec.accept : spec.answer);
    M.fields.push(mkFrac({ accept: acc, slips: spec.slips, also: spec.also, unit: spec.unit, digits: spec.digits, mixed: spec.form === 'mixed' || (spec.form == null && acc.some(hasSpace)), vars: spec.vars === true || (spec.vars !== false && acc.some(hasVar)) }));
  } else if (t === 'test_case') {
    const keys = list(spec.keys);
    M.tslips = Array.isArray(spec.slips) ? spec.slips.filter((p) => Array.isArray(p)) : (spec.slips && typeof spec.slips === 'object' ? Object.keys(spec.slips).map((k) => [k, spec.slips[k]]) : []);
    M.fields.push(keys.indexOf('/') >= 0 ? mkFrac({ accept: [], unit: spec.unit, digits: spec.digits || 2, mixed: spec.form === 'mixed', label: spec.label })
      : mkNum({ accept: [], keys: keys, digits: spec.digits || 4, unit: spec.unit, label: spec.label }));
  } else {
    let src = spec.fields;
    if (!src && Array.isArray(spec.inputs)) src = spec.inputs.map((x) => ({ label: x.label, accept: x.accept != null ? x.accept : x.answer, unit: x.unit, slips: x.slips }));
    list0(src).forEach((it) => {
      const o = Array.isArray(it) ? { label: it[0], accept: it[1], slips: it[2] } : it, acc = list(o.accept != null ? o.accept : o.answer);
      M.fields.push(acc.some(hasSlash) ? mkFrac({ accept: acc, slips: o.slips, also: o.also, unit: o.unit || spec.unit, label: o.label, digits: o.digits, mixed: acc.some(hasSpace) })
        : mkNum({ accept: acc, slips: o.slips, keys: spec.keys, unit: o.unit, label: o.label, digits: o.digits }));
    });
  }
  M.fields.forEach((f, k) => { f.k = k; });
  return M;
}
function list0(x) { return Array.isArray(x) ? x : []; }

/* ---------- the judge (pure) ---------- */
function getParts(f, x) {
  if (f.kind === 'frac') return x && typeof x === 'object' ? ptrim(x) : splitFrac(x);
  return x && typeof x === 'object' ? String(x.v == null ? '' : x.v) : String(x == null ? '' : x);
}
function fstat(f, v) {   // 'empty' | 'tb' | 'whole' | 'zero' | 'full'
  if (f.kind !== 'frac') return String(v).trim() === '' ? 'empty' : 'full';
  if (v.w === '' && v.n === '' && v.d === '') return 'empty';
  /* a mixed number written as a whole number alone, or as a fraction alone (5/2 for 2 1/2), is an answer: it is judged, its own slip or
     "the same amount" said, never left unanswered (#309, 26 Nov: G5 Q89's 2, 3 and 5 and its 5/2 got no reply) */
  if (f.mixed && v.w !== '' && v.n === '' && v.d === '') return 'full';
  if (v.n === '' || v.d === '') return 'tb';
  if (/^0+$/.test(v.d)) return 'zero';
  return 'full';
}
function jFrac(f, v, M) {
  if (f.vars) {   // a fraction with a variable is judged as written (capitals ignored): x/4 is right for x/4, 2x/8 is not
    const mine = asWritten(compose(v));
    if (f.accept.some((a) => asWritten(a) === mine)) return { ok: true };
    if (hasVar(mine) || !f.acc.length) { const sl = f.slips.find((s) => asWritten(s.k) === mine); return { ok: false, slip: sl ? sl.text : '' }; }
  }
  const w = noZeroWhole(v.w), n = clean(v.n), d = clean(v.d), exact = M.exact, lone = n === '' && d === '';   // lone: a whole number alone (#309)
  const me = lone ? { w: null, n: parseInt(w || '0', 10), d: 1 } : { w: w === '' ? null : parseInt(w, 10), n: parseInt(n, 10), d: parseInt(d, 10) };
  me.key = lone ? String(me.n) : (me.w != null ? me.w + ' ' : '') + me.n + '/' + me.d;
  const R = rat(me), isAcc = (a) => a.key === me.key, isEq = (a) => eqv(rat(a), R);
  if (f.acc.some(isAcc) || (!exact && f.acc.some(isEq))) return { ok: true };
  const al = f.also.find((a) => isAcc(a.p) || (!exact && isEq(a.p)));
  if (al) return { ok: true, note: al.note };
  const sl = f.slips.find((s) => s.p && isAcc(s.p)) || (exact ? null : f.slips.find((s) => s.p && isEq(s.p)));
  return { ok: false, slip: sl ? sl.text : '', same: exact && f.acc.some(isEq), boxes: f.mixed && (lone || me.w == null) ? null : boxesOf(f, me) };   // a box left empty in a mixed number: no box is said right
}
/* each box of a wrong fraction against the accepted answer it is closest to: { n, d } (and w for a mixed number), true where the box is right */
function boxesOf(f, me) {
  let best = null, bs = -1;
  f.acc.forEach((a) => { const r = { n: a.n === me.n, d: a.d === me.d }; if (f.mixed) r.w = (a.w == null ? null : a.w) === me.w;
    const sc = Object.keys(r).filter((k) => r[k]).length; if (sc > bs) { bs = sc; best = r; } });
  return best;
}
function jNum(f, s) {
  const t = tidy(s), x = toNum(s), hit = (a) => tidy(a) === t || (x != null && toNum(a) != null && Math.abs(toNum(a) - x) < 1e-9);
  if (f.accept.some(hit)) return { ok: true };
  const k = Object.keys(f.slips || {}).find(hit);
  return { ok: false, slip: k != null ? f.slips[k] : '' };
}
function jTest(M, f, v) {
  const s = f.kind === 'frac' ? compose(v) : tidy(v);
  const test = (re) => { try { return new RegExp(re).test(s); } catch (e) { return false; } };
  if (M.pattern != null && test(M.pattern)) return { ok: true };
  const hit = M.tslips.find((p) => test(p[0]));
  return { ok: false, slip: hit ? hit[1] : '' };
}
function judgeAll(M, resp) {
  const n = M.fields.length;
  const arr = Array.isArray(resp) ? resp : n === 1 ? [resp] : (resp && typeof resp === 'object' ? M.fields.map((_, i) => resp[i]) : []);
  const vals = M.fields.map((f, i) => getParts(f, arr[i])), sts = M.fields.map((f, i) => fstat(f, vals[i])), blank = sts.map(() => null);
  const zi = sts.indexOf('zero');
  if (zi >= 0) return { status: 'invalid', ok: false, text: T_ZERO, per: blank, bad: [zi] };
  if (sts.some((s) => s !== 'full')) {
    let text = T_EMPTY;
    if (sts.some((s) => s !== 'empty')) {
      const i = sts.findIndex((s) => s === 'tb' || s === 'whole'), j = i >= 0 ? i : sts.findIndex((s) => s !== 'full');
      text = sts[j] === 'tb' ? T_TB : sts[j] === 'whole' ? T_WHOLE : T_ALL;
    }
    return { status: 'incomplete', ok: false, text, per: blank, bad: [] };
  }
  const res = M.fields.map((f, i) => (M.type === 'test_case' ? jTest(M, f, vals[i]) : f.kind === 'frac' ? jFrac(f, vals[i], M) : jNum(f, vals[i])));
  const per = res.map((r) => (r.ok ? 'ok' : 'wrong')), bad = per.map((p, i) => (p === 'wrong' ? i : -1)).filter((i) => i >= 0), boxes = res.map((r) => (!r.ok && r.boxes) || null);
  if (!bad.length) return { status: 'right', ok: true, text: (res.find((r) => r.note) || {}).note || '', per, bad };
  const k = bad[0], r = res[k];
  let text;
  if (M.type === 'fraction') text = r.slip || (r.same ? T_SAME : '') || (typeof M.miss === 'string' ? M.miss : '') || T_FRAC;
  else if (M.type === 'test_case') text = r.slip || T_NQ;
  else { const ms = Array.isArray(M.miss) ? M.miss[k] : typeof M.miss === 'string' ? M.miss : ''; text = r.slip || (r.same ? T_SAME : '') || ms || 'Look again at "' + M.fields[k].label + '".'; }
  return { status: 'wrong', ok: false, text, per, bad, boxes };
}
AT.fillJudge = (spec, response) => judgeAll(model(spec), response);

/* ---------- state (S.links.v: { '0.n': '3', '0.d': '4', '1.v': '12' }, S.links.sel: the selected box) ---------- */
const V = (S) => (S.links.v || (S.links.v = {}));
function partsOf(M, S) {
  const v = V(S);
  return M.fields.map((f, k) => (f.kind === 'frac' ? { w: v[k + '.w'] || '', n: v[k + '.n'] || '', d: v[k + '.d'] || '' } : v[k + '.v'] || ''));
}
function respOf(M, S) {
  const out = partsOf(M, S).map((p, k) => (M.fields[k].kind === 'frac' ? compose(p) : p));
  return M.type === 'inputs' ? out : out[0];
}
function Jx(spec, S) {
  const M = model(spec), r = judgeAll(M, partsOf(M, S));
  if (typeof spec.judge === 'function' && r.status !== 'incomplete' && r.status !== 'invalid') {
    const ok = !!spec.judge(respOf(M, S));
    if (ok) return { status: 'right', ok: true, text: r.text, per: r.per.map(() => 'ok'), bad: [] };
    if (r.ok) return { status: 'wrong', ok: false, text: T_NQ, per: r.per.map(() => 'wrong'), bad: r.per.map((_, i) => i) };
  }
  return r;
}
const firstBox = (M, k) => k + '.' + (M.fields[k].kind === 'frac' ? 'n' : 'v');

/* ---------- the component ---------- */
function fillDef() {
  return {
    family: 'typed', wide: false,
    reopenOnTap: true,   // a tap or a key after a miss opens the boxes again, the answer kept (answer-types.js reopen)
    answered: (s, S) => { const M = model(s); return partsOf(M, S).every((p, k) => fstat(M.fields[k], p) === 'full'); },
    right: (s, S) => Jx(s, S).ok,
    response: (s, S) => respOf(model(s), S),
    /* Try again: a wrong box empties and the first wrong box is active; a right box keeps its number (per box, 24 Nov) */
    onRetry(ctx) { const M = model(ctx.spec), r = Jx(ctx.spec, ctx.S), v = V(ctx.S); let first = null;
      (r.bad || []).forEach((k) => { const bx = r.boxes && r.boxes[k]; if (!bx) { if (first == null) first = firstBox(M, k); return; }
        ['w', 'n', 'd'].forEach((p) => { if (p in bx && !bx[p]) { delete v[k + '.' + p]; if (first == null) first = k + '.' + p; } }); });
      ctx.S.links.sel = first || firstBox(M, r.bad && r.bad.length ? r.bad[0] : 0); },
    build(ctx) {
      const { spec, S } = ctx, M = model(spec), L = S.links, boxes = [], byId = {};
      V(S); if (L.sel == null || !M.fields.length) L.sel = M.fields.length ? firstBox(M, 0) : null;
      const rows = h('div', { class: 'at-fl-rows' + (M.labelled ? ' lab' : '') });
      M.fields.forEach((f, k) => {
        const aria = (part) => {
          const base = f.kind === 'frac' ? (part === 'w' ? 'Whole number' : part === 'n' ? 'Top number' : 'Bottom number') : (f.label || 'Your answer');
          return M.labelled && f.kind === 'frac' ? f.label + ': ' + base.toLowerCase() : base;
        };
        const mk = (part) => {
          const id = k + '.' + part;
          const input = h('input', { type: 'text', class: 'at-fl-box', readonly: true, inputmode: 'none', autocomplete: 'off', spellcheck: 'false', 'aria-label': aria(part), 'aria-readonly': 'true', 'data-id': id, style: '--fl-n:' + f.max[part] });
          const mkEl = h('span', { class: 'at-fl-mk', 'aria-hidden': 'true', text: '✕' }), okEl = h('span', { class: 'at-fl-tick', 'aria-hidden': 'true', text: '✓' });
          const wrap = h('span', { class: 'at-fl-bx' }, [input, mkEl, okEl]);
          const b = { id, k, f, part, max: f.max[part], input, wrap }; boxes.push(b); byId[id] = b;
          input.addEventListener('click', () => pick(b));
          input.addEventListener('keydown', (e) => nav(e, b));
          return wrap;
        };
        const unit = f.unit ? h('span', { class: 'at-fl-unit', text: f.unit }) : null;
        let body;
        if (f.kind === 'frac') {
          const wEl = f.mixed ? mk('w') : null, nEl = mk('n'), dEl = mk('d');
          body = [wEl, h('span', { class: 'at-fl-frac', role: 'group', 'aria-label': f.label || 'Fraction' }, [nEl, h('i', { class: 'at-fl-bar', 'aria-hidden': 'true' }), dEl]), unit];
        } else body = [mk('v'), unit];
        const fld = h('span', { class: 'at-fl-fld' }, body);
        if (f.kind === 'frac') { const mb = micFor(f, k); if (mb) fld.appendChild(mb); }
        rows.appendChild(M.labelled ? h('div', { class: 'at-fl-row' }, [h('span', { class: 'at-fl-lab', text: f.label }), fld]) : fld);
      });
      const note = h('div', { class: 'at-fl-note', role: 'status', 'aria-live': 'polite' });
      const pad = h('div', { class: 'at-fl-pad', role: 'group', 'aria-label': 'Number keys' });
      const flEl = h('div', { class: 'at-fl' }, [rows, note, pad]); ctx.col.appendChild(flEl);
      /* what a Check pressed now would leave unjudged, for a host to say (Admin, 26 Nov 2026, "Always reply"): null when the boxes name an
         answer, else { status: 'empty' | 'incomplete' | 'invalid', text } */
      flEl.__pending = () => { if (S.submitted) return null; const j = judgeAll(M, partsOf(M, S)); if (j.status !== 'incomplete' && j.status !== 'invalid') return null;
        return { status: j.status === 'incomplete' && j.text === T_EMPTY ? 'empty' : j.status, text: j.text }; };

      function pick(b) { if (S.submitted) return; L.sel = b.id; ctx.refresh(); }
      /* the microphone of a fraction (B124), as a number box has one: the fraction said fills its boxes */
      function micFor(f, k) {
        const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
        let rec = null;
        const b = h('button', { type: 'button', class: 'at-ib mic', 'aria-label': 'Speak your answer', title: 'Speak your answer', html: AT._util.icons.mic });
        b.onclick = () => {
          if (S.submitted) return; if (rec) { rec.stop(); return; }
          rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false;
          const end = () => { rec = null; b.classList.remove('on'); };
          rec.onresult = (e) => { const said = spokenFraction(e.results[0][0].transcript); if (!said || S.submitted) return; const v = V(S);
            boxes.filter((x) => x.k === k).forEach((x) => { if (!said[x.part]) return; v[x.id] = said[x.part]; if (S.fresh) S.fresh[x.id] = true; L.sel = x.id; }); ctx.refresh(); };
          rec.onend = end; b.classList.add('on'); try { rec.start(); } catch (e) { end(); }
        };
        return b;
      }
      function nav(e, b) {
        const i = boxes.indexOf(b), k = e.key; let to = null;
        if (k === 'ArrowRight' || k === 'ArrowDown') to = boxes[i + 1] || b;
        else if (k === 'ArrowLeft' || k === 'ArrowUp') to = boxes[i - 1] || b;
        else if (k === 'Home') to = boxes[0]; else if (k === 'End') to = boxes[boxes.length - 1];
        if (to) { e.preventDefault(); to.input.focus(); pick(to); }
        else if (k === 'Enter' || k === ' ') { e.preventDefault(); pick(b); }
        /* the device keyboard types too, as the on-screen keys do (Hithesh, 16 Nov: "keep the keyboard entry and also the
           virtual keyboard entry both open"): a digit, a point, a minus, Backspace or Delete, into this box */
        else if (/^[0-9]$/.test(k) || (b.f.vars && VARS.indexOf(k.toLowerCase()) >= 0) || k === '.' || k === '-' || k === MINUS || k === 'Backspace' || k === 'Delete') {
          e.preventDefault(); if (L.sel !== b.id) pick(b);
          press(k === 'Backspace' || k === 'Delete' ? 'del' : k === '-' ? MINUS : k.length === 1 ? k.toLowerCase() : k);
        }
      }
      function press(k) {
        if (S.submitted) return; const b = byId[L.sel]; if (!b) return;
        const v = V(S); let cur = v[b.id] || '';
        if (S.fresh && !S.fresh[b.id]) { S.fresh[b.id] = true; if (k !== 'del') cur = ''; }   // after a miss, the first key in a box replaces what it holds (reopen)
        if (k === 'del') cur = cur.slice(0, -1);
        else {
          if (cur.length >= b.max) return;                    // the box holds only the digits the answer needs
          if (k === MINUS && cur.length > 0) return;          // a minus only comes first
          if (k === '.' && cur.indexOf('.') >= 0) return;
          cur += k;
        }
        v[b.id] = cur; ctx.refresh();
      }
      let padSig = null;
      function drawPad(extras) {
        pad.innerHTML = '';
        const key = (k, c) => h('button', { type: 'button', class: 'at-fl-key' + (c ? ' ' + c : ''), 'aria-label': KEY_NAMES[k] || k, 'data-k': k, text: k, onclick: () => press(k) });
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].forEach((k) => pad.appendChild(key(k)));
        extras.forEach((k) => pad.appendChild(key(k, 'op')));
        /* Hithesh, 20 Nov: one keyboard fills every box: ↑ the top box, ↓ the bottom box, ← the whole-number box (only for a mixed number) */
        const cur = byId[L.sel], f = cur && cur.f, go = (part) => { const b = boxes.find((x) => x.f === f && x.part === part); if (b) pick(b); };
        if (f && f.vars) VARS.forEach((k) => pad.appendChild(key(k, 'var')));   // a b c p q x y z, only when the answer needs a variable
        if (f && f.kind === 'frac') {
          const nav = (t, part, aria) => { const b = h('button', { type: 'button', class: 'at-fl-key nav', 'aria-label': aria, text: t, onclick: () => go(part) }); pad.appendChild(b); };
          nav('↑', 'n', 'Top box'); nav('↓', 'd', 'Bottom box'); if (f.mixed) nav('←', 'w', 'Whole-number box');
        }
        pad.appendChild(h('button', { type: 'button', class: 'at-fl-key bk', 'aria-label': 'Delete', 'data-k': 'del', text: '⌫', onclick: () => press('del') }));
      }
      return {
        why() { if (!S.submitted) return ''; const r = Jx(spec, S); return r.ok ? r.text : (r.text === T_NQ ? '' : r.text); },
        update() {
          const done = S.submitted, v = V(S), r = done ? Jx(spec, S) : null;
          boxes.forEach((b) => {
            const val = v[b.id] || ''; if (b.input.value !== val) b.input.value = val;
            let c = '';
            const part = done && r.per[b.k] !== 'ok' && r.boxes && r.boxes[b.k] && r.boxes[b.k][b.part] === true;   /* a right box in a wrong fraction */
            if (done) c = r.per[b.k] === 'ok' ? ' ok' : part ? ' ok part' : ' bad';
            if (done && !r.ok && ctx.reveal() && typeof [].concat(spec.accept || [])[0] === 'string') {   /* Answer shown: the right fraction in its boxes, dashed green */
              const m = String([].concat(spec.accept)[0]).trim().match(/^(?:([0-9a-z]+)\s+)?([0-9a-z]+)\s*\/\s*([0-9a-z]+)$/i); if (m) { const want = { w: m[1] || '', n: m[2], d: m[3], v: m[2] }; b.input.value = want[b.part] != null ? want[b.part] : b.input.value; c = ' show'; } }
            else { if (L.sel === b.id) c += ' sel'; if (val !== '') c += ' has'; }
            b.wrap.className = 'at-fl-bx' + c;
            b.input.setAttribute('aria-invalid', done && r.per[b.k] !== 'ok' && !part ? 'true' : 'false');
          });
          const sel = byId[L.sel], sig = sel ? sel.f.extras.join('') + '|' + sel.id : '';
          if (sig !== padSig) { padSig = sig; drawPad(sel ? sel.f.extras : []); }
          Array.prototype.forEach.call(pad.querySelectorAll('button'), (k) => { k.disabled = done; });
          Array.prototype.forEach.call(rows.querySelectorAll('.at-ib.mic'), (k) => { k.disabled = done; });
          pad.classList.toggle('dis', done);
          let msg = '', warn = false;
          if (!done) { const j = judgeAll(M, partsOf(M, S)); if (j.status === 'incomplete' || j.status === 'invalid') { msg = j.text; warn = j.status === 'invalid'; }
            if (spec.strip && msg !== T_EMPTY) { msg = ''; warn = false; } }   /* a host that says it in its own strip on Check (the player, #181): the box keeps only its instruction */
          note.textContent = msg; note.classList.toggle('warn', warn);
        },
      };
    },
  };
}

/* ---------- limits (measured in the browser, 18px labels, 28px box digits) ---------- */
const Q = AT.limits && AT.limits.question;
const LIM = {
  fill: { note: "Measured at 28px box digits (24px in a container under 420px). A box is 67px wide for 1 or 2 digits (the default minimum is 2), 84px for 3, 134px for 6 characters, 118px for the test_case default (4 digits plus the minus), and 56px high. A digit past the box is refused, so an answer needs its digits to fit: 2 digits by default, 3 advised at most (validate warns over 3; the box then grows to fit). The bar spans the wider of the top and bottom boxes. The keypad is 340px wide (5 keys by 2 rows of digits, then extra keys, then a delete key 2 keys wide), 172px high with 48px keys; more than 3 extra keys wrap to a further row. Labelled rows (inputs) are 460px wide, label right-aligned beside the boxes; a fraction row is about 160px high. The cross mark sits 9px outside the box corner. Use up to 5 fields in inputs." },
};
if (AT.limits) AT.limits.fill = LIM.fill;

/* ---------- registry ---------- */
const EX = {
  fraction: { type: 'fraction', q: 'Three of the four equal parts are shaded. What fraction is shaded?', form: 'fraction', accept: ['3/4'],
    slips: { '3/1': 'That counts the shaded parts twice. Count all the equal parts for the bottom.', '1/4': 'That is one part. Count the shaded ones.' }, miss: 'Look again at what one part stands for.',
    why: { ok: 'Three of four equal parts make three quarters.', no: 'The bottom counts all the equal parts; the top counts the shaded ones.' } },
  mixed: { type: 'fraction', q: 'A ribbon is 2 whole metres and a quarter of a metre. How long is it?', form: 'mixed', accept: ['2 1/4'], unit: 'm',
    slips: { '1/2': 'That leaves out the 2 whole metres. Put them in the first box.' }, miss: 'Whole metres go in the first box, the part of a metre in the fraction.' },
  exact: { type: 'fraction', q: 'Six of the eight equal parts are shaded. Write the fraction in lowest terms.', form: 'fraction', accept: ['3/4'], exact: true,
    slips: { '6/2': 'The top counts the shaded parts and the bottom all the equal parts.' }, miss: 'Divide the top and the bottom by the same number.' },
  inputs: { type: 'inputs', q: 'A bar has 5 equal parts and 3 are shaded. Fill each box.',
    fields: [['Fraction shaded', ['3/5'], { '5/3': 'The top counts the shaded parts.' }], ['Ratio: shaded parts', ['3']], ['Ratio: parts not shaded', ['2'], { '5': 'That is all the parts. Count the ones not shaded.' }]],
    miss: ['Count the shaded parts for the top and all the parts for the bottom.', 'Count the shaded parts.', 'Count the parts left over.'] },
  test_case: { type: 'test_case', q: 'Give an integer that is not a whole number.', keys: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '−'], pattern: '^-\\d+$',
    slips: [['^\\d+$', 'That one is whole, so it fits the claim.']] },
};
const NEEDS = {
  fraction: { needs: ['q', 'accept[] (strings: "3/4", "3 1/4")'], optional: ['form (fraction | mixed)', 'exact', 'also{ "8/20": note }', 'unit', 'slips{ "3/1": reply }', 'miss', 'digits', 'fig', 'why', 'hints'] },
  inputs: { needs: ['q', 'fields[[label, accept[], slips?]] or inputs[{label, answer, unit?}]'], optional: ['miss[]', 'keys (number boxes only)', 'exact', 'fig', 'why', 'hints'] },
  test_case: { needs: ['q', 'keys[]', 'pattern (regex on the tidied answer)'], optional: ['slips[[regex, reply]]', 'form (mixed)', 'unit', 'digits', 'fig', 'why', 'hints'] },
};
const lim = (extra) => Object.assign({}, Q ? { question: Q } : {}, extra);
AT._register('fraction', fillDef(), { label: 'Fraction boxes', family: 'typed', needs: NEEDS.fraction.needs, optional: NEEDS.fraction.optional, limits: lim({ fill: LIM.fill }),
  example: EX.fraction, examples: { mixed: EX.mixed, exact: EX.exact } });
AT._register('fraction_pad', fillDef(), { label: 'Fraction boxes (Answer types (4a) fraction_pad, same as fraction)', merged_into: 'fraction', family: 'typed', needs: NEEDS.fraction.needs, optional: NEEDS.fraction.optional, limits: lim({ fill: LIM.fill }),
  example: Object.assign({}, EX.fraction, { type: 'fraction_pad' }), examples: { mixed: Object.assign({}, EX.mixed, { type: 'fraction_pad' }), exact: Object.assign({}, EX.exact, { type: 'fraction_pad' }) } });
AT._register('inputs', fillDef(), { label: 'Several answers', family: 'typed', needs: NEEDS.inputs.needs, optional: NEEDS.inputs.optional, limits: lim({ fill: LIM.fill }), example: EX.inputs });
AT._register('several', fillDef(), { label: 'Several answers (Answer types (4a) several, same as inputs)', merged_into: 'inputs', family: 'typed', needs: NEEDS.inputs.needs, optional: NEEDS.inputs.optional, limits: lim({ fill: LIM.fill }),
  example: Object.assign({}, EX.inputs, { type: 'several' }) });
AT._register('test_case', fillDef(), { label: 'Give your own example', family: 'typed', needs: NEEDS.test_case.needs, optional: NEEDS.test_case.optional, limits: lim({ fill: LIM.fill }), example: EX.test_case });

/* ---------- checks, and the mount wrapper (same pattern as types-figure.js) ---------- */
const MINE = ['fraction', 'fraction_pad', 'inputs', 'several', 'test_case'];
const len = (x) => String(x == null ? '' : x).length;
function validate(spec) {
  const w = [], t = canon(spec.type);
  if (Q && len(spec.q) > Q.chars) w.push('question is ' + len(spec.q) + ' characters; keep it to ' + Q.chars + ' or fewer');
  let M; try { M = model(spec); } catch (e) { return w.concat('spec could not be read: ' + e.message); }
  const fracField = M.fields.some((f) => f.kind === 'frac'), keys = Array.isArray(spec.keys) ? spec.keys.map(String) : null;
  if (t === 'fraction' && spec.keys != null) w.push('a fraction takes no keys (the boxes are always 0 to 9); remove keys');
  if (keys) {
    const miss = DIGITS.filter((d) => keys.indexOf(d) < 0);
    if (miss.length) w.push('keys is missing ' + miss.join(', ') + ': digits always come as the whole row 0 to 9');
    if (keys.indexOf(' ') >= 0) w.push('keys has a space key; a space is never keyed');
    if (keys.indexOf('/') >= 0 && (t === 'fraction' || (t === 'inputs' && fracField))) w.push('keys has "/": a fraction is built in boxes, there is no / key');
  }
  if (t === 'fraction' || t === 'inputs') {
    if (!M.fields.length) w.push(t === 'inputs' ? 'inputs needs fields' : 'fraction needs accept');
    M.fields.forEach((f, k) => {
      const at = t === 'inputs' ? 'field ' + (k + 1) + ' ' : '';
      if (!f.accept.length) w.push(at + 'has no accept');
      if (f.kind === 'frac') {
        f.accept.forEach((a) => { const p = parseFrac(a); if (/[d-or-w]/i.test(a)) w.push(at + 'accept "' + a + '" uses a letter that is not a variable; variables are a b c p q x y z only'); else if (!p && !(f.vars && VARFRAC.test(a))) w.push(at + 'accept "' + a + '" is not a fraction (write "3/4" or "3 1/4")'); else if (p && p.d === 0) w.push(at + 'accept "' + a + '" has a zero denominator'); });
        const need = Math.max(f.max.w, f.max.n, f.max.d);
        if (need > 3) w.push(at + 'the answer needs ' + need + ' digits in a box; 3 at most is advised (the box grows to fit)');
      } else {
        f.accept.forEach((a) => { if (/[a-z]/i.test(a)) w.push(at + 'accept "' + a + '" has letters; words are never typed (pick them)'); });
        if (f.max.v > 6) w.push(at + 'the answer is ' + f.max.v + ' characters; the box shows 6 comfortably');
      }
      const unit = tidy(f.unit || spec.unit);
      if (unit) f.accept.concat(f.kind === 'frac' ? f.slips.map((s) => s.k) : Object.keys(f.slips || {})).concat(f.kind === 'frac' ? f.also.map((a) => String(a.p.key)) : []).forEach((a) => { if (tidy(a).indexOf(unit) >= 0) w.push(at + '"' + a + '" contains the unit "' + (f.unit || spec.unit) + '"; the unit is printed, never keyed'); });
    });
  }
  if (t === 'fraction') {
    const f = M.fields[0], mixedAcc = f ? f.accept.some(hasSpace) : false;
    if (spec.form === 'mixed' && !mixedAcc) w.push('form is "mixed" but no accept is a mixed number (e.g. "2 1/4"); use form "fraction" (KIT.77)');
    if (spec.form !== 'mixed' && f && f.accept.length && f.accept.every(hasSpace)) w.push('every accept is a mixed number; set form "mixed" (KIT.77)');
    if (spec.exact && !(f && f.accept.length)) w.push('exact needs accept: only the form in accept is right');
  }
  if (t === 'inputs' && spec.exact && !M.fields.some((f) => f.accept.length)) w.push('exact needs accept');
  if (t === 'inputs' && Array.isArray(spec.miss) && spec.miss.length > M.fields.length) w.push('miss has more replies than fields');
  if (t === 'test_case') {
    if (!keys) w.push('test_case needs keys (the keypad shows exactly these, digits as the whole row)');
    if (spec.pattern == null) w.push('test_case needs a pattern');
    [spec.pattern].concat(M.tslips.map((p) => p[0])).forEach((re) => { if (re != null) { try { new RegExp(re); } catch (e) { w.push('"' + re + '" is not a valid regular expression'); } } });
    if (spec.form === 'mixed' && !(keys && keys.indexOf('/') >= 0)) w.push('form "mixed" needs "/" in keys (fraction boxes)');
  }
  return w;
}
const origMount = AT.mount, origValidate = AT.validate;
AT.mount = function (host, spec, options) {
  if (MINE.indexOf(spec.type) < 0) return origMount.call(AT, host, spec, options);
  if (!options || options.warn !== false) { const w = validate(spec); if (w.length && window.console) console.warn('AnswerTypes ' + spec.type + ': ' + w.join('; ')); }
  const s = Object.assign({}, spec), M = model(spec); s._fl = M;
  const hostReply = typeof spec.reply === 'function' ? spec.reply : null;
  s.reply = (resp, ok) => {   // the spec's own reply wins; else this type's reply (slip, miss, or the default); never the answer
    const u = hostReply ? hostReply(resp, ok) : ''; if (u) return u;
    const r = judgeAll(M, resp);
    if (ok) return (r.ok && r.text) || (spec.why && spec.why.ok) || '';
    const t = r.ok || r.status === 'incomplete' || r.status === 'invalid' || r.text === T_NQ ? '' : r.text;
    return t || (spec.why && spec.why.no) || '';
  };
  return origMount.call(AT, host, s, Object.assign({}, options, { warn: false }));
};
AT.validate = (spec) => (MINE.indexOf(spec.type) >= 0 ? validate(spec) : origValidate(spec));
})();
