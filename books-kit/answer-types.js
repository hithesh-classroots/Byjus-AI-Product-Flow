/* Answer types: the design kit's parameterized answer components.
   One module, no framework. Each answer type is a component that takes its question as parameters (the "spec": q, opts, ans,
   fig, why, hints …) and keeps the behaviour and animation of the Practice Room quiz template it was ported from
   (states, colours, the match slide-and-draw reveal, the wiggle on a wrong pair, the on-screen keyboard, one try then the
   answer, hints on a retry).

     AnswerTypes.mount(hostElement, spec, options) → instance
       spec     the question, by type (see AnswerTypes.schema(type) for what each type needs and may take)
       options  { maxTries: 1, onAnswer(result), onNext(), nextLabel: 'Next', showNext: false, showCheck: true, bare: false,
                  instant: false,   a tap on a choice answers at once (no Submit); after a wrong tap the next tap starts again
                  decorate(el),     called on the component after every draw, for a host that sets text itself (fractions, maths)
                  triesText: true,  false: a wrong answer just says Not quite, never 'N tries left'
                  theme: 'auto' }   'light' | 'dark' | 'auto' (default): follows the host, see Theme below
       spec     may also carry  reply(response, correct) -> text, the host's own reply for this response (it replaces the hint),
                and judge(response) -> boolean, the host's own check for a typed answer; an empty q draws no question line
       result   { type, correct, tries, final, response }
     instance   { destroy(), reset(), submit(), state() }

     AnswerTypes.types()          the ids this module draws
     AnswerTypes.schema(type)     { id, label, family, needs, optional, example }
     AnswerTypes.example(type)    a ready spec to mount (the quiz's own example for that type)

   Types here: single · multi · truefalse (with picture options and a question figure on any of them),
   blank and numeric (ONE Fill component; the on-screen keyboard opens on 123 when the answer is a number), match. */
(function (root) {
'use strict';

/* ---------- tiny DOM helpers ---------- */
const SVGNS = 'http://www.w3.org/2000/svg';
function h(tag, attrs, kids) {
  const svg = /^(svg|g|path|line|polygon|polyline|circle|ellipse|rect|text|tspan|defs)$/.test(tag);
  const e = svg ? document.createElementNS(SVGNS, tag) : document.createElement(tag);
  for (const k in (attrs || {})) {
    const v = attrs[k]; if (v == null || v === false) continue;
    if (k === 'class') e.setAttribute('class', v);
    else if (k === 'style') e.setAttribute('style', v);
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'text') e.textContent = v;
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  (Array.isArray(kids) ? kids : kids == null ? [] : [kids]).forEach((c) => { if (c != null) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
  return e;
}
const cls = (e, map) => { for (const k in map) e.classList.toggle(k, !!map[k]); };
const norm = (v) => String(v == null ? '' : v).trim().toLowerCase().replace(/\s+/g, ' ');
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

/* A spec can carry an svg string (a figure, an option, an item). It comes from question records, so it is parsed and
   rebuilt from drawing elements only: no script, style, foreignObject, image or link elements, no on* handlers, and no
   reference except to an id in the same drawing. Malformed or non-svg input gives '' (nothing is drawn). */
const SVG_OK = new Set(['svg', 'g', 'path', 'line', 'polyline', 'polygon', 'circle', 'ellipse', 'rect', 'text', 'tspan', 'defs', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'mask', 'pattern', 'marker', 'symbol', 'use', 'title', 'desc']);
function cleanSvg(src) {
  let text = String(src == null ? '' : src).trim();
  if (!/^<svg[\s>]/i.test(text)) return '';
  if (!/xmlns\s*=/.test(text)) text = text.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  let doc; try { doc = new DOMParser().parseFromString(text, 'image/svg+xml'); } catch (e) { return ''; }
  const root = doc.documentElement;
  if (!root || root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) return '';
  (function walk(el) {
    Array.prototype.slice.call(el.children).forEach((c) => { if (!SVG_OK.has(c.localName)) c.remove(); else walk(c); });
    Array.prototype.slice.call(el.attributes).forEach((a) => {
      const n = a.name.toLowerCase(), v = a.value.replace(/[\s\u0000-\u001f]/g, '').toLowerCase();
      if (n.indexOf('on') === 0 || /javascript:|data:text|expression\(/.test(v)
        || ((n === 'href' || n === 'xlink:href') && v.charAt(0) !== '#')
        || (n === 'style' && /url\(|@import/.test(v))) el.removeAttribute(a.name);
    });
  })(root);
  return new XMLSerializer().serializeToString(root);
}
/* Vector icons (24px grid, stroke follows the button's colour): the keyboard and the microphone */
const ICON_KB = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7 14h10"/></svg>';
const ICON_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3M8.5 21h7"/></svg>';

/* ---------- the question figure (a trapezoid, a parallelogram, or any polygon) ---------- */
const BASE = 'var(--at-v-base)', OKC = 'var(--at-g-base)';
function polyFig(f) {
  if (f.shapes) {
    const out = { polys: [], lines: [], texts: [] };
    f.shapes.forEach((sh, i) => { const r = polyFig(Object.assign({}, sh, { labels: [] })); r.polys.forEach((p) => out.polys.push(Object.assign({}, p, { key: p.key + i }))); r.lines.forEach((l) => out.lines.push(Object.assign({}, l, { key: l.key + 's' + i }))); });
    out.texts = (f.labels || []).map((l, i) => ({ key: 'px' + i, x: l[0], y: l[1], tf: 'translate(-50%,-50%)', s: l[2], c: 'var(--at-body)', op: '1' }));
    return out;
  }
  const P = f.pts, n = P.length, lines = [];
  for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n]; lines.push({ key: 'pe' + k, x1: a[0], y1: a[1], x2: b[0], y2: b[1], c: BASE, w: 2.5, dash: 'none', op: '1' }); }
  (f.ticks || []).forEach((k) => { const a = P[k], b = P[(k + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * 7, ny = (b[0] - a[0]) / L * 7;
    lines.push({ key: 'pt' + k, x1: m[0] - nx, y1: m[1] - ny, x2: m[0] + nx, y2: m[1] + ny, c: BASE, w: 2.5, dash: 'none', op: '1' }); });
  (f.arcs || []).forEach((k) => { const v = P[k], p1 = P[(k + n - 1) % n], p2 = P[(k + 1) % n];
    const a0 = Math.atan2(p1[1] - v[1], p1[0] - v[0]), a1 = Math.atan2(p2[1] - v[1], p2[0] - v[0]); let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const r = 20, N = 8; for (let j = 0; j < N; j++) { const t0 = a0 + d * j / N, t1 = a0 + d * (j + 1) / N;
      lines.push({ key: 'pa' + k + '_' + j, x1: v[0] + Math.cos(t0) * r, y1: v[1] + Math.sin(t0) * r, x2: v[0] + Math.cos(t1) * r, y2: v[1] + Math.sin(t1) * r, c: BASE, w: 2, dash: 'none', op: '1' }); } });
  if (f.right) { const [x, y, sx, sy] = f.right, z = 14;
    lines.push({ key: 'pr1', x1: x, y1: y + sy * z, x2: x + sx * z, y2: y + sy * z, c: BASE, w: 2, dash: 'none', op: '1' });
    lines.push({ key: 'pr2', x1: x + sx * z, y1: y + sy * z, x2: x + sx * z, y2: y, c: BASE, w: 2, dash: 'none', op: '1' }); }
  const texts = (f.labels || []).map((l, i) => ({ key: 'px' + i, x: l[0], y: l[1], tf: 'translate(-50%,-50%)', s: l[2], c: 'var(--at-body)', op: '1' }));
  return { polys: [{ key: 'pp', pts: P.map((p) => p.join(',')).join(' '), fill: 'var(--at-surface)' }], lines, texts };
}
function sideFig(f, done) {   // shape: 'trap' | 'para' with named sides (top, bottom, left, right, height, height2)
  const P = f.shape === 'para' ? { A: [90, 50], B: [250, 50], C: [210, 160], D: [50, 160] } : { A: [100, 50], B: [200, 50], C: [260, 160], D: [40, 160] };
  const seg = { top: [P.A, P.B], bottom: [P.D, P.C], left: [P.D, P.A], right: [P.B, P.C], height: [[P.A[0], P.A[1]], [P.A[0], P.D[1]]], height2: [[160, 50], [160, 160]] };
  const key = f.key || [], lab = f.labels || {};
  const on = (k) => done && key.indexOf(k) >= 0, off = (k) => done && key.indexOf(k) < 0, lines = [];
  ['top', 'bottom', 'left', 'right'].concat(f.parts || []).forEach((k) => { const [a, b] = seg[k], dashed = k === 'height' || k === 'height2';
    lines.push({ key: 'fl' + k, x1: a[0], y1: a[1], x2: b[0], y2: b[1], c: on(k) ? OKC : BASE, w: on(k) ? 4 : (dashed ? 2 : 2.5), dash: dashed ? '6 5' : 'none', op: off(k) ? '.32' : '1' }); });
  if (f.rightAngle) { const x = 160, y = 160;
    lines.push({ key: 'fra1', x1: x, y1: y - 10, x2: x + 10, y2: y - 10, c: done ? OKC : BASE, w: 2, dash: 'none', op: '1' });
    lines.push({ key: 'fra2', x1: x + 10, y1: y - 10, x2: x + 10, y2: y, c: done ? OKC : BASE, w: 2, dash: 'none', op: '1' }); }
  if (done) (f.arrows || []).forEach(([k1, k2, count]) => { [k1, k2].forEach((k) => {
    const [a, b] = seg[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len], nv = [-u[1], u[0]], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (let c = 0; c < count; c++) { const o = (c - (count - 1) / 2) * 8, tip = [m[0] + u[0] * (o + 4), m[1] + u[1] * (o + 4)], back = [m[0] + u[0] * (o - 4), m[1] + u[1] * (o - 4)], color = count === 2 ? 'var(--at-v-base)' : OKC;
      lines.push({ key: 'fa' + k + c + 'a', x1: back[0] + nv[0] * 5, y1: back[1] + nv[1] * 5, x2: tip[0], y2: tip[1], c: color, w: 2.5, dash: 'none', op: '1' });
      lines.push({ key: 'fa' + k + c + 'b', x1: back[0] - nv[0] * 5, y1: back[1] - nv[1] * 5, x2: tip[0], y2: tip[1], c: color, w: 2.5, dash: 'none', op: '1' }); } }); });
  if (done && f.arrows && f.arrows.some((a) => a[2] === 2)) ['left', 'right'].forEach((k) => { const L = lines.find((l) => l.key === 'fl' + k); if (L) { L.c = 'var(--at-v-base)'; L.op = '1'; L.w = 4; } });
  const at = { top: [(P.A[0] + P.B[0]) / 2, P.A[1] - 16], bottom: [(P.D[0] + P.C[0]) / 2, P.D[1] + 18], left: [(P.A[0] + P.D[0]) / 2 - 10, (P.A[1] + P.D[1]) / 2], right: [(P.B[0] + P.C[0]) / 2 + 10, (P.B[1] + P.C[1]) / 2], height: [P.A[0] + 8, (P.A[1] + P.D[1]) / 2], height2: [168, 105] };
  const tf = { top: 'translate(-50%,-50%)', bottom: 'translate(-50%,-50%)', left: 'translate(-100%,-50%)', right: 'translate(0,-50%)', height: 'translate(0,-50%)', height2: 'translate(0,-50%)' };
  const texts = Object.keys(lab).map((k) => ({ key: 'ft' + k, x: at[k][0], y: at[k][1], tf: tf[k], s: lab[k], c: on(k) ? 'var(--at-g-text)' : 'var(--at-body)', op: off(k) ? '.4' : '1' }));
  return { polys: [{ key: 'fp', pts: [P.A, P.B, P.C, P.D].map((p) => p.join(',')).join(' '), fill: 'var(--at-surface)' }], lines, texts };
}
/* fig: { shape:'poly', pts, labels, ticks, arcs, right } | { shape:'trap'|'para', parts, labels, key, arrows, rightAngle }
        | { svg:'<svg …>' } | { src:'image url', alt } */
function figModel(f, done) { if (f.shape === 'poly') return polyFig(f); return sideFig(f, done); }
function figBox(f) {
  const box = h('div', { class: 'at-figbox' });
  /* Hithesh, 20 Nov (DL-option-box): the question's own picture gets the same maximize button as a picture option */
  if (f.src) { box.appendChild(h('img', { src: f.src, alt: f.alt || '' })); box.appendChild(maxBtn()); return { box, set() {} }; }
  if (f.svg) { box.innerHTML = cleanSvg(f.svg); box.appendChild(maxBtn()); return { box, set() {} }; }
  const svg = h('svg', { viewBox: '0 0 300 200' }); box.appendChild(svg);
  const tl = h('div', { style: 'position:absolute;inset:0;pointer-events:none' }); box.appendChild(tl);
  const els = {};
  function set(done) {
    const m = figModel(f, done);
    m.polys.forEach((p) => { let e = els[p.key]; if (!e) { e = els[p.key] = h('polygon', { stroke: 'none' }); svg.insertBefore(e, svg.firstChild); } e.setAttribute('points', p.pts); e.setAttribute('fill', p.fill); });
    m.lines.forEach((l) => { let e = els[l.key]; if (!e) { e = els[l.key] = h('line', { 'stroke-linecap': 'round' }); svg.appendChild(e); }
      e.setAttribute('x1', l.x1); e.setAttribute('y1', l.y1); e.setAttribute('x2', l.x2); e.setAttribute('y2', l.y2);
      e.setAttribute('stroke', l.c); e.setAttribute('stroke-width', l.w); e.setAttribute('stroke-dasharray', l.dash); e.setAttribute('opacity', l.op); });
    m.texts.forEach((t) => { let e = els[t.key]; if (!e) { e = els[t.key] = h('div', { class: 'at-figtxt' }); tl.appendChild(e); }
      e.textContent = t.s; e.style.left = (t.x / 3) + '%'; e.style.top = (t.y / 2) + '%'; e.style.transform = t.tf; e.style.color = t.c; e.style.opacity = t.op; });
  }
  set(false); box.appendChild(maxBtn());
  return { box, set };
}

/* ---------- Theme: light and dark, from the host ----------
   Content Canvas contract: the host passes the resolved theme as data-theme on the .cc-theme root (and color-scheme); the
   token ladder in content-canvas.css does the rest. Here that root is the component, and the theme is the host's: an explicit
   options.theme, else the nearest ancestor's data-theme (the platform's), else the system setting. The component has no room
   or background of its own, and follows later changes of the host's data-theme or of the system setting. */
function followTheme(host, root, want) {
  const sys = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const anc = () => (host.closest ? host.closest('[data-theme]') : null);
  const resolve = () => { if (want === 'light' || want === 'dark') return want; const a = anc(), v = a && a.getAttribute('data-theme'); return v === 'dark' || v === 'light' ? v : (sys && sys.matches ? 'dark' : 'light'); };
  const apply = () => { const t = resolve(); root.setAttribute('data-theme', t); root.style.colorScheme = t; };
  apply();
  if (want === 'light' || want === 'dark') return () => {};
  /* A host mounted before it is on the page (the Review Room's player builds each answer in a detached box, then places it)
     has no ancestor yet: it would take the system's theme and keep it, light rows in a dark room (Hithesh, 11 Nov, G4 Q178).
     So the ancestor is looked for again once the host is on the page, and followed from then on. */
  let mo = null, raf = 0, stopped = false;
  const watch = () => { apply(); const a = anc(); if (a && window.MutationObserver) { mo = new MutationObserver(apply); mo.observe(a, { attributes: true, attributeFilter: ['data-theme'] }); } };
  if (host.isConnected === false && window.requestAnimationFrame) { const tick = () => { if (stopped) return; if (host.isConnected) watch(); else raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); }
  else watch();
  if (sys && sys.addEventListener) sys.addEventListener('change', apply);
  return () => { stopped = true; if (raf) cancelAnimationFrame(raf); if (mo) mo.disconnect(); if (sys && sys.removeEventListener) sys.removeEventListener('change', apply); };
}

/* ---------- the shared engine: state, check, feedback, retry ---------- */
const TYPES = {};
const DEFAULT_HINTS = ['Read the question again and check each part of your answer.', 'Look closely at the picture or numbers for a clue.'];

function mount(host, spec, options) {
  const def = TYPES[spec.type];
  if (!def) throw new Error('AnswerTypes: unknown type "' + spec.type + '"');
  const o = Object.assign({ maxTries: 1, onAnswer: null, onNext: null, nextLabel: 'Next', showNext: false, showCheck: true, bare: false, instant: false, decorate: null, triesText: true, theme: 'auto' }, options || {});
  const S = { pick: null, picks: [], val: '', links: {}, sel: null, submitted: false, tries: 1, kb: false, kbTab: null, mic: false, anim: null, animT: 0, hold: false, correct: null };
  const timers = {}; let raf = 0, dead = false;

  const root = h('div', { class: 'at cc-theme' + (o.bare ? ' bare' : '') });
  const stage = h('div', { class: 'at-stage' });
  const col = h('div', { class: 'at-col' });
  const qEl = h('div', { class: 'at-q', text: spec.q || '' }); if (!spec.q) qEl.style.display = 'none';
  const figHost = h('div', { class: 'at-fig' });
  const fbHost = h('div', { class: 'at-fb', role: 'status', 'aria-live': 'polite' });
  const actHost = h('div', { class: 'at-act' });
  const flash = h('div', { class: 'at-flash' });
  stage.appendChild(col); root.appendChild(flash); root.appendChild(qEl); root.appendChild(stage); root.appendChild(fbHost); root.appendChild(actHost);
  host.innerHTML = ''; host.appendChild(root);
  const stopTheme = followTheme(host, root, o.theme);

  const hasFig = !!spec.fig;
  cls(root, { 'has-fig': hasFig });
  let qFig = null, fbFig = null, verdictEl = null, subBtn, nextBtn, retryBtn;
  if (hasFig) { qFig = figBox(spec.fig); figHost.appendChild(qFig.box); verdictEl = h('div', { class: 'at-verdict', 'aria-live': 'polite' }); figHost.appendChild(verdictEl); stage.appendChild(figHost); }
  else if (spec.fbFig) { fbFig = figBox(spec.fbFig); figHost.appendChild(fbFig.box); verdictEl = h('div', { class: 'at-verdict', 'aria-live': 'polite' }); figHost.appendChild(verdictEl); figHost.classList.add('fade'); }

  const ctx = {
    spec, S, o, root, col, def,
    canRetry: () => S.submitted && !S.correct && S.tries < o.maxTries,
    retry: () => retry(),
    reopen: () => reopen(),
    answered: () => def.answered(spec, S),
    right: () => def.right(spec, S),
    reveal: () => S.submitted && (S.correct || S.tries >= o.maxTries),
    hint() { const hs = spec.hints || DEFAULT_HINTS; return hs[Math.min(S.tries, hs.length) - 1] || hs[0]; },
    why(ok) { return spec.why ? (ok ? spec.why.ok : spec.why.no) || '' : ''; },
    timers, raf: (f) => { raf = requestAnimationFrame(f); }, cancelRaf: () => cancelAnimationFrame(raf),
    refresh: update, submit,
  };
  const built = def.build(ctx);   // appends to ctx.col and returns { update(), inlineFeedback? }
  if (def.wide && spec.fbFig) root.classList.add('at-wide');
  if (hasFig && def.wide) root.classList.add('at-wide');

  subBtn = h('button', { type: 'button', class: 'at-btn', onclick: submit }, 'Submit');
  retryBtn = h('button', { type: 'button', class: 'at-btn retry', onclick: retry }, 'Try again');
  nextBtn = h('button', { type: 'button', class: 'at-btn next', onclick: () => { if (o.onNext) o.onNext(); } }, o.nextLabel);
  actHost.appendChild(subBtn); actHost.appendChild(retryBtn); actHost.appendChild(nextBtn);
  if (!o.showCheck) actHost.style.display = 'none';

  function submit() {
    if (S.submitted || !ctx.answered()) return;
    const ok = !!ctx.right(); S.correct = ok; S.submitted = true; S.fresh = null;
    if (def.onSubmit) def.onSubmit(ctx, ok);
    root.querySelector('.at-flash').className = 'at-flash ' + (ok ? 'success' : 'fail');
    clearTimeout(timers.fx); timers.fx = setTimeout(() => { flash.className = 'at-flash'; }, 1050);
    update();
    if (!ok) shakeWrong();
    if (o.onAnswer) o.onAnswer({ type: spec.type, correct: ok, tries: S.tries, final: ok || S.tries >= o.maxTries, response: def.response ? def.response(spec, S) : null });
  }
  /* Hithesh, 20 Nov (DL-verdict): Wrong = red, a cross and one shake, on every surface. An option and a picture option are Content Canvas targets
     on a practice board (data-cc-target=option): CC shakes them (cc-target-shake, D6). What CC has no target kind for yet (the typed bar, a fill
     box, an order row, a grid cell, a match tile) still takes this shake, until CC holds one (a CC ask, migration Phase 3). */
  function shakeWrong() {
    setTimeout(() => root.querySelectorAll('.at-field.bad, .at-fl-bx.bad, .at-ixrow.bad, .at-sl-cell.bad, .at-mtile.at-shakeme').forEach((el) => {
      el.classList.remove('at-shakex'); void el.offsetWidth; el.classList.add('at-shakex');
      el.addEventListener('animationend', () => el.classList.remove('at-shakex'), { once: true });
    }), 0);
  }
  /* a typed answer opens again where it is (Hithesh, 26 Nov 2026, G4 Q10: "as soon as ... it is a wrong answer, you enable overwriting"):
     after a miss with tries left, a tap or a key in the answer starts the next try with the answer kept, and the first key in a box
     replaces what that box holds (S.fresh), so the child changes only the box that was wrong. Try again still empties it (KIT.64). */
  function reopen() {
    if (!(S.submitted && !S.correct && S.tries < o.maxTries)) return false;
    S.tries += 1; S.submitted = false; S.correct = null; S.anim = null; S.hold = false; S.fresh = {};
    clearTimeout(timers.fx); flash.className = 'at-flash'; update();
    root.dispatchEvent(new CustomEvent('at-reopen', { bubbles: true })); return true;
  }
  if (def.reopenOnTap) {
    const go = (e) => { if (e.target.closest && e.target.closest('.at-act')) return; reopen(); };
    col.addEventListener('pointerdown', go, true); col.addEventListener('keydown', go, true);
    root.addEventListener('at:reopen', (e) => { if (reopen()) e.preventDefault(); });   // a host that unlocks a wrong part (the parts row) keeps its answer
  }
  /* a host that takes over after its own last miss (Step by step) has the wrong answer shown as the last try shows it: the pieces slide to
     where they belong and the child's own links stay as a ghost (B164, 10 Dec 2026), never cleared and filled in */
  if (def.showsOnAsk) root.addEventListener('at:reveal', (e) => { if (!S.submitted || S.correct) return;
    o.maxTries = S.tries; S.anim = null; if (def.onSubmit) def.onSubmit(ctx, false); update(); shakeWrong(); e.preventDefault(); });
  function retry() {
    S.tries += 1; S.submitted = false; S.pick = null; S.picks = []; S.correct = null; S.anim = null; S.hold = false; S.fresh = null;
    clearTimeout(timers.fx); flash.className = 'at-flash';
    if (def.onRetry) def.onRetry(ctx);
    update();
  }
  function update() {
    if (dead) return;
    const ok = S.submitted ? S.correct : null, reveal = ctx.reveal();
    cls(root, { long: def.long ? def.long(spec) : false });
    built.update();
    // verdict + why: bar under the answers, or the card under the picture / tiles
    const canRetry = S.submitted && !ok && S.tries < o.maxTries;
    const hostReply = typeof spec.reply === 'function' && S.submitted ? (spec.reply(def.response ? def.response(spec, S) : null, !!ok) || '') : null;
    const why = hostReply != null ? hostReply : canRetry ? ((def.retryWhy && def.retryWhy(spec, S)) || ctx.hint()) : (built.why ? built.why() : '') || ctx.why(ok);
    const left = o.maxTries - S.tries;
    const text = ok ? 'Correct' : canRetry && o.triesText ? 'Not quite · ' + (left === 1 ? '1 try left' : left + ' tries left') : 'Not quite';
    const show = S.submitted && !S.hold;
    const inline = hasFig || !!spec.imgOpts;
    fbHost.innerHTML = '';
    if (show && !inline) fbHost.appendChild(h('div', { class: 'at-fbbar ' + (ok ? 'ok' : 'no') }, [h('b', { text: (ok ? '' : '✕ ') + text }), why ? h('span', { text: why }) : null]));
    if (verdictEl) {
      const figOn = hasFig || (fbFig && show && reveal && !ok);
      verdictEl.innerHTML = '';
      if (fbFig) figHost.style.display = figOn ? '' : 'none';
      if (show && (hasFig || figOn)) { verdictEl.className = 'at-verdict ' + (ok ? 'ok' : 'no'); verdictEl.appendChild(h('b', { text: (ok ? '' : '✕ ') + text })); if (why) verdictEl.appendChild(h('span', { text: why })); }
      if (qFig) qFig.set(reveal); if (fbFig) fbFig.set(true);
    }
    if (spec.imgOpts && built.card) {
      const c = built.card; c.innerHTML = '';
      if (show) { c.className = 'at-verdict ' + (ok ? 'ok' : 'no'); c.style.animation = 'at-popIn .3s cubic-bezier(.2,.8,.3,1) both'; c.appendChild(h('b', { text: (ok ? '' : '✕ ') + (canRetry ? text : ok ? 'Correct' : 'Not quite') })); if (why) c.appendChild(h('span', { text: why })); }
    }
    const answered = ctx.answered();
    subBtn.style.display = S.submitted || (o.instant && def.instant) ? 'none' : '';
    subBtn.disabled = !answered;
    retryBtn.style.display = canRetry && !S.hold ? '' : 'none';
    nextBtn.style.display = S.submitted && !canRetry && (o.showNext || o.onNext) && !S.hold ? '' : 'none';
    if (o.instant && def.instant) retryBtn.style.display = 'none';   // the next tap starts again
    if (o.decorate) o.decorate(root);
  }
  update();
  /* the first-time cue (DL-tappable, D2): Content Canvas's practice cue (firstCue on a practice board: every target pulses twice, the hand
     taps the first, at 0.5 s and again at 11 s, stopped by the first touch). A type that draws a picture to tap marks its board .at-pic */
  const cue = startCue(root);
  const inst = {
    destroy() { dead = true; stopTheme(); clearTimeout(timers.fx); clearTimeout(timers.a); if (cue) cue.stop(); cancelAnimationFrame(raf); if (def.destroy) def.destroy(ctx); host.innerHTML = ''; },
    reset() { inst.destroy(); return mount(host, spec, options); },
    submit, state: () => JSON.parse(JSON.stringify(S)),
  };
  return inst;
}

/* ---------- choice: single · multi · truefalse (text rows, or picture tiles with imgOpts) ---------- */
function polyPts(s) { return s.split(' ').map((p) => p.split(',').map(Number)); }
function tileSvg(op, st) {   // st: {stroke, fill, lineColor}
  if (op.src || op.svg) {   // an image (src) or an svg string as the option: drawn square, contained, never stretched
    const box = h('div', { class: 'at-tileimg' }); if (op.src) box.appendChild(h('img', { src: op.src, alt: op.alt || '' })); else box.innerHTML = cleanSvg(op.svg);
    return { svg: box, paint() {} };
  }
  const svg = h('svg', { viewBox: '0 0 100 100' });
  const poly = h('polygon', { points: op.pts, 'stroke-width': 3, 'stroke-linejoin': 'round' }); svg.appendChild(poly);
  const P = polyPts(op.pts), n = P.length, ticks = [];
  (op.ticks || []).forEach((k) => { const a = P[k], b = P[(k + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / L * 4, ny = (b[0] - a[0]) / L * 4;
    const t = h('line', { x1: m[0] - nx, y1: m[1] - ny, x2: m[0] + nx, y2: m[1] + ny, 'stroke-width': 3, 'stroke-linecap': 'round' }); ticks.push(t); svg.appendChild(t); });
  let ln = null;
  if (op.line) { ln = h('line', { x1: op.line[0], y1: op.line[1], x2: op.line[2], y2: op.line[3], 'stroke-width': 2.5, 'stroke-dasharray': '5 4', 'stroke-linecap': 'round' }); svg.appendChild(ln); }
  const dyn = [];
  return { svg, paint(c, hl) {
    poly.setAttribute('stroke', c.stroke); poly.setAttribute('fill', c.fill);
    ticks.forEach((t) => t.setAttribute('stroke', c.stroke)); if (ln) ln.setAttribute('stroke', c.lineColor);
    dyn.splice(0).forEach((e) => e.remove());
    (hl || []).forEach((x) => { const e = x.d ? h('path', { d: x.d, fill: 'none', stroke: x.c, 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) : h('line', { class: 'at-hl', x1: x.x1, y1: x.y1, x2: x.x2, y2: x.y2, stroke: x.c, 'stroke-width': 5, 'stroke-linecap': 'round' }); svg.appendChild(e); dyn.push(e); });
  } };
}
function parallelMarks(pts, color) {   // each pair of parallel sides drawn on the shape, with a chevron
  const P = polyPts(pts), n = P.length, E = [], out = [];
  for (let k = 0; k < n; k++) E.push([P[k], P[(k + 1) % n]]);
  const dir = (e) => { const dx = e[1][0] - e[0][0], dy = e[1][1] - e[0][1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
  const par = new Set();
  for (let x = 0; x < n; x++) for (let y = x + 1; y < n; y++) { const u = dir(E[x]), v = dir(E[y]); if (Math.abs(u[0] * v[1] - u[1] * v[0]) < 0.02) { par.add(x); par.add(y); } }
  par.forEach((k) => { const e = E[k]; out.push({ x1: e[0][0], y1: e[0][1], x2: e[1][0], y2: e[1][1], c: color });
    const mx = (e[0][0] + e[1][0]) / 2, my = (e[0][1] + e[1][1]) / 2, d = dir(e), s = d[0] < 0 || (d[0] === 0 && d[1] < 0) ? -1 : 1, ux = d[0] * s, uy = d[1] * s, nx = -uy, ny = ux;
    out.push({ c: color, d: 'M' + (mx - ux * 4 + nx * 3.5).toFixed(1) + ',' + (my - uy * 4 + ny * 3.5).toFixed(1) + ' L' + (mx + ux * 1.5).toFixed(1) + ',' + (my + uy * 1.5).toFixed(1) + ' L' + (mx - ux * 4 - nx * 3.5).toFixed(1) + ',' + (my - uy * 4 - ny * 3.5).toFixed(1) }); });
  return out;
}
/* Hithesh, 20 Nov (DL-option-box): maximize, two diagonal arrows bottom right, grey, never a box; the tile grows over the
   others from its own outer corner and is for looking only; minimize (or Esc) sends it back into the same corner */
const MAX_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h4v4"/><path d="M14 10l6-6"/><path d="M8 20h-4v-4"/><path d="M4 20l6-6"/></svg>';
const MIN_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 9h4v-4"/><path d="M3 3l6 6"/><path d="M19 15h-4v4"/><path d="M15 15l6 6"/></svg>';
/* P2 (Hithesh, 20 Nov, DL-option-box): maximize grows the picture IN PLACE over its area (all the option tiles; for the
   question's own picture, the question's stage). The grown copy starts as exactly the tile: its transform origin is the one
   point that maps the area onto the tile, so a corner tile grows from that corner and a middle tile from the middle of its
   outer edge. The icon becomes minimize; minimize or Esc shrinks it back into the same place. Looking only: it never picks,
   is not a try, reveals nothing, and stays available after the answer is judged. */
function maxBtn() {
  const b = h('span', { class: 'at-max', role: 'button', tabindex: '0', 'aria-label': 'See it bigger', title: 'See it bigger' });
  b.innerHTML = MAX_SVG;
  const go = (e) => {
    e.stopPropagation(); e.preventDefault();
    const tile = b.closest('.at-tile, .at-figbox'); if (!tile) return;
    if (tile.classList.contains('at-tilebig')) { if (tile._close) tile._close(); return; }
    const fig = tile.classList.contains('at-figbox'), area = fig ? tile.closest('.at-stage') : tile.parentElement; if (!area) return;
    const open = [...area.children].find((x) => x.classList.contains('at-tilebig')); if (open) { open._close(); return; }
    /* layout px relative to the area's padding box (offsets ignore a page's zoom or scale, as the transform does) */
    const at = (el) => { let x = 0, y = 0, n = el; while (n && n !== area) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y, w: el.offsetWidth, h: el.offsetHeight }; };
    let U = { x: 0, y: 0, w: area.clientWidth, h: area.clientHeight };
    if (!fig) { const r = [...area.children].filter((x) => x.classList.contains('at-tile') && !x.classList.contains('at-tilebig')).map(at), x0 = Math.min(...r.map((q) => q.x)), y0 = Math.min(...r.map((q) => q.y));
      U = { x: x0, y: y0, w: Math.max(...r.map((q) => q.x + q.w)) - x0, h: Math.max(...r.map((q) => q.y + q.h)) - y0 };
      /* B084: tiles in one row are only as tall as a tile, so the card widened and its picture stayed the same size: it takes the
         height of the pane that holds them */
      let p = area.parentElement; while (p && !/hidden|auto|scroll/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
      if (p) { const a = area.getBoundingClientRect(), c = p.getBoundingClientRect(), s = a.width / area.offsetWidth || 1, tall = c.height / s - 16;
        if (tall > U.h * 1.2) U = { x: U.x, y: (c.top - a.top) / s - area.clientTop + 8, w: U.w, h: tall }; } }
    const T = at(tile), sx = T.w / U.w, sy = T.h / U.h;
    const ox = sx < 0.999 ? (T.x - U.x) / (1 - sx) : 0, oy = sy < 0.999 ? (T.y - U.y) / (1 - sy) : 0, from = 'scale(' + sx.toFixed(4) + ',' + sy.toFixed(4) + ')';
    const big = tile.cloneNode(true); big.classList.add('at-tilebig'); big.classList.remove('at-shakex'); big.style.animation = 'none';   // the grown copy keeps its look, never its shake big.removeAttribute('onclick'); big.removeAttribute('disabled');
    big.setAttribute('aria-label', (tile.getAttribute('aria-label') || 'Picture') + ', bigger');
    Object.assign(big.style, { inset: 'auto', left: U.x + 'px', top: U.y + 'px', width: U.w + 'px', height: U.h + 'px', maxWidth: 'none', transformOrigin: ox.toFixed(1) + 'px ' + oy.toFixed(1) + 'px', transform: from });
    big.dataset.from = from;
    if (fig) { const k = T.w / T.h, cw = Math.min(U.w, U.h * k), ch = cw / k;   // the picture keeps its own shape, centred (its labels stay on it)
      [...big.children].forEach((c) => { if (!c.classList.contains('at-max')) Object.assign(c.style, { inset: 'auto', left: ((U.w - cw) / 2) + 'px', top: ((U.h - ch) / 2) + 'px', width: cw + 'px', height: ch + 'px' }); }); }
    const mb = big.querySelector('.at-max'); mb.innerHTML = MIN_SVG; mb.setAttribute('aria-label', 'Back to size'); mb.title = 'Back to size';
    const esc = (ev) => { if (ev.key === 'Escape') big._close(); };
    big._close = () => { if (big._shut) return; big._shut = true; document.removeEventListener('keydown', esc); big.style.transform = from; setTimeout(() => big.remove(), 290); try { b.focus({ preventScroll: true }); } catch (x) { /* focus is a courtesy */ } };
    const shut = (ev) => { ev.stopPropagation(); ev.preventDefault(); big._close(); };
    mb.addEventListener('click', shut); mb.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') shut(ev); });
    big.addEventListener('click', (ev) => ev.stopPropagation());   // looking only: a grown picture picks nothing and is not a try
    area.appendChild(big); void big.offsetWidth; big.style.transform = 'none';
    document.addEventListener('keydown', esc); try { mb.focus({ preventScroll: true }); } catch (x) { /* focus is a courtesy */ }
  };
  b.addEventListener('click', go); b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') go(e); });
  return b;
}
function choiceDef(kind) {
  const multi = kind === 'multi';
  return {
    family: 'choice', wide: false, instant: true,
    long: (s) => Array.isArray(s.opts) && !s.imgOpts && s.opts.some((x) => typeof x === 'string' && x.length > 26),
    answered: (s, S) => multi ? S.picks.length > 0 : S.pick != null,
    retryWhy: multi ? (s, S) => { const ans = s.ans || [], wrong = S.picks.filter((i) => ans.indexOf(i) < 0), miss = ans.filter((i) => S.picks.indexOf(i) < 0);
      if (wrong.length) return (wrong.length === 1 ? 'Option ' + LETTERS[wrong[0]] + ' does not fit.' : 'Options ' + wrong.map((i) => LETTERS[i]).join(' and ') + ' do not fit.') + (miss.length ? ' And one that fits is missing.' : '');
      return s.missText || (miss.length === 1 ? 'One that fits is missing.' : miss.length + ' that fit are missing.'); } : null,   // Hithesh, 20 Nov (2.2)
    right: (s, S) => multi ? S.picks.slice().sort().join(',') === (s.ans || []).slice().sort().join(',') : S.pick === s.ans,
    response: (s, S) => multi ? S.picks.slice() : S.pick,
    build(ctx) {
      const { spec, S } = ctx;
      const opts = spec.opts || (kind === 'truefalse' ? ['True', 'False'] : []);
      const isAns = (i) => multi ? (spec.ans || []).indexOf(i) >= 0 : spec.ans === i;
      const chosen = (i) => multi ? S.picks.indexOf(i) >= 0 : S.pick === i;
      const instant = () => ctx.o.instant && !multi;
      const pickIt = (i) => {
        if (S.submitted && instant() && ctx.canRetry()) ctx.retry();   // a tap after a wrong answer starts again
        if (S.submitted) return;
        if (multi) { const at = S.picks.indexOf(i); if (at >= 0) S.picks.splice(at, 1); else S.picks.push(i); } else S.pick = i; ctx.refresh(); if (instant()) ctx.submit(); };
      const els = [];
      if (spec.imgOpts) {
        const tiles = h('div', { class: 'at-tiles n' + opts.length, role: 'group', 'aria-label': 'Answer options' }), card = h('div', { class: 'at-verdict', 'aria-live': 'polite' });   // n2..n5: the layout for that many pictures (Hithesh, 20 Nov)
        opts.forEach((op, i) => {
          const sv = tileSvg(op), t = h('button', { type: 'button', class: 'at-tile' + (multi ? ' multi' : ''), 'data-cc-target': 'option', 'data-state': 'default', onclick: () => pickIt(i), 'aria-label': 'Option ' + LETTERS[i] }, [
            h('div', { class: 'at-let', text: LETTERS[i] }), h('div', { class: 'at-mark' }), sv.svg, maxBtn()]);
          tiles.appendChild(t); els.push({ t, sv, op, mark: t.querySelector('.at-mark') });
        });
        ctx.col.appendChild(board(h('div', { class: 'at-tilewrap' }, tiles), 'contents')); ctx.col.appendChild(card);   // a picture option is a CC target (option): CC shakes a wrong one   // the wrap is the size container the layouts step down by
        return { card, why: null, update() {
          const done = S.submitted, reveal = ctx.reveal();
          els.forEach((e, i) => {
            const pick = chosen(i), ans = isAns(i) && (reveal || pick);
            let c = { stroke: 'var(--at-v-base)', fill: 'var(--at-v-fill)', lineColor: 'var(--at-e-base)' }, k = '', mk = '';
            if (!done) { if (pick) { k = 'pick'; c.fill = 'var(--at-surface)'; } }
            else if (pick && ans) { k = 'ok'; mk = ''; c = { stroke: 'var(--at-g-base)', fill: 'var(--at-surface)', lineColor: 'var(--at-g-base)' }; }
            else if (pick) { k = 'bad'; mk = '✕'; c = { stroke: 'var(--at-r-base)', fill: 'var(--at-surface)', lineColor: 'var(--at-r-base)' }; }   // one wrong look with the text option (Hithesh, 20 Nov)
            else if (ans) { k = 'show'; mk = ''; c = { stroke: 'var(--at-g-base)', fill: 'var(--at-v-fill)', lineColor: 'var(--at-g-base)' }; }
            else if (reveal) c = { stroke: 'var(--at-line2)', fill: 'var(--at-surface2)', lineColor: 'var(--at-line2)' };
            e.t.className = 'at-tile' + (multi ? ' multi' : '') + (k ? ' ' + k : ''); e.t.dataset.state = { pick: 'selected', ok: 'correct', bad: 'wrong', show: 'revealed' }[k] || 'default'; e.t.disabled = done && !(instant() && ctx.canRetry()); e.t.setAttribute('aria-pressed', String(pick)); e.mark.textContent = mk;
            const hl = done && spec.hlPar && (ans || pick) ? parallelMarks(e.op.pts, ans ? 'var(--at-g-base)' : 'var(--at-r-base)') : [];
            e.sv.paint(c, hl);
          });
        } };
      }
      const wrap = h('div', { class: 'at-opts' + (opts.length > 2 && opts.every((x) => (typeof x === 'string' || typeof x === 'number') && String(x).length <= 8) ? ' short' : ''), role: 'group', 'aria-label': 'Answer options' });
      /* each option is Content Canvas's option box (control · option, surface box: ContentCanvas.createOption, 3 Dec 2026); the
         at-* classes stay on it and its parts as this module's and the player's hooks (layouts, fitting, the sweeps), never its look */
      const CC = root.ContentCanvas;
      if (!CC || !CC.createOption) throw new Error('AnswerTypes: load Content Canvas (canvas.js) before mounting a choice');
      opts.forEach((label, i) => {
        const o = CC.createOption(wrap, { label, letter: LETTERS[i], badge: multi ? 'square' : 'letter', onPick: () => pickIt(i),
          parts: { option: 'at-opt' + (multi ? ' multi' : ''), letter: 'at-let', label: 'at-lbl', mark: 'at-mark' } });
        o.el.dataset.ccTarget = 'option';   // a CC target on the practice board: CC paints, and shakes a wrong one
        o.el.ccOption = o;   // its own handle, for a host that keeps a wrong pick's look after unlocking the part (the player's holdWrong: F9, 9 Dec 2026)
        els.push({ b: o.el, o });
      });
      ctx.col.appendChild(board(wrap, 'contents'));
      return { why: null, update() {
        const done = S.submitted, reveal = ctx.reveal();
        els.forEach((e, i) => {
          const pick = chosen(i), ans = isAns(i) && (reveal || pick);
          let k = '';   // the box draws the cross on a wrong pick itself
          if (!done) { if (pick) k = 'pick'; }
          else if (pick && ans) k = 'ok'; else if (pick) k = 'bad'; else if (ans) k = 'show'; else k = reveal ? 'dim' : '';   // greyed only once the answer is shown: while another try is allowed they may be right
          ['pick', 'ok', 'bad', 'show', 'dim'].forEach((c) => e.b.classList.toggle(c, c === k));   // the hooks; the look is the box's state
          e.o.setState({ pick: 'selected', ok: 'correct', bad: 'wrong', show: 'revealed', dim: 'muted' }[k] || 'default');
          e.b.disabled = done && !(instant() && ctx.canRetry()); e.b.setAttribute('aria-pressed', String(pick));
        });
      } };
    },
  };
}

/* ---------- fill in the blank · numeric (typed, with the on-screen keyboard) ---------- */
const K = (t, o) => Object.assign({ t, ins: t, cls: '' }, o || {});
/* Hithesh, 20 Nov (DL-answer-bar): variables are a, b, c, p, q, x, y, z only */
const VARS = ['a', 'b', 'c', 'p', 'q', 'x', 'y', 'z'];
const needsVars = (s) => s.vars === true || (s.vars !== false && [].concat(s.accept || [s.answer]).some((a) => /[abcpqxyz]/i.test(String(a == null ? '' : a))));
function kbRows(tab, vars) {
  const op = (t, ins) => K(t, { ins: ins != null ? ins : t, cls: 'op' });
  const BK = K('⌫', { id: 'bk', cls: 'bk', aria: 'Backspace' }), SP = K('space', { ins: ' ', cls: 'sp' });
  if (tab === 'digits') return [['1', '2', '3', '4', '5', '6', '7'].map((t) => K(t)), ['8', '9', '0'].map((t) => K(t)).concat([BK])];   // a whole-number box: only the keys it needs, as the fraction boxes' pad (Admin, S01 review, 24 Nov)
  if (tab === '123') return [
    ['1', '2', '3'].map((t) => K(t)).concat([op('+'), op('−', '-')]),
    ['4', '5', '6'].map((t) => K(t)).concat([op('×'), op('÷')]),
    ['7', '8', '9'].map((t) => K(t)).concat([op('('), op(')')]),
    [K('.'), K('0'), op('/'), op('%'), BK]];
  if (tab === 'math') return [
    [{ lbl: 'x² up' }].concat(['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', 'ⁿ'].map((t) => K(t, { cls: 'sup' }))),
    [{ lbl: 'x₂ down' }].concat(['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉', 'ₙ'].map((t) => K(t, { cls: 'sub' }))),
    ['√', '∛', '∜', '½', '⅓', '¼', '¾', '⁄', 'π', '°'].map((t) => K(t)),
    ['=', '≠', '<', '>', '≤', '≥', '±', '∞', '≈'].map((t) => K(t)).concat([BK])].concat(vars ? [VARS.map((t) => K(t, { cls: 'var' }))] : []);   // the variables row, only when the answer needs one
  return ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'].map((r) => r.split('').map((t) => K(t))).concat([[SP, BK]]);
}
/* a typed number as a value: 21, 21.0, 021 and +21 are the same number; 2,1 is not a number (the pad has no comma) */
function toNum(v) { const t = String(v == null ? '' : v).trim().replace(/\u2212/g, '-'); return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? parseFloat(t) : null; }
/* Which keyboard tab opens first is a state of the one Fill component, decided by the answer it expects (or spec.keyboard):
   a number opens on 123, anything else on abc. The tabs stay available; the student can switch. */
const expectsNumber = (s) => s.keyboard === '123' || s.type === 'numeric' || (s.keyboard == null && [].concat(s.accept || [s.answer]).length > 0 && [].concat(s.accept || [s.answer]).every((a) => toNum(a) != null));
function fieldDef() {   // blank and numeric are ONE component: a Fill whose first keyboard tab depends on the expected answer
  return {
    family: 'typed',
    reopenOnTap: true,   // a tap or a key after a miss opens it again, the answer kept (reopen)
    answered: (s, S) => String(S.val || '').trim().length > 0,
    /* a reply for a common wrong word (answer-types-cleanup.md 1.1.5: "each blank lists its accepted answer and replies for the common wrong words"); slips: {word: reply}, matched as the answer is, capitals ignored */
    retryWhy: (s, S) => { const sl = s.slips || {}, v = norm(S.val); const k = Object.keys(sl).find((w) => norm(w) === v); return k ? sl[k] : null; },
    onRetry(ctx) { ctx.S.val = ''; },   // Try again empties the bar (DL-moments: the answer returns to how it opened; answer-types-cleanup.md: "The bar empties")
    right: (s, S) => {
      if (typeof s.judge === 'function') return !!s.judge(S.val);
      const list = s.accept || [s.answer];
      if (expectsNumber(s)) { const v = toNum(S.val); if (v != null && list.some((a) => { const w = toNum(a); return w != null && Math.abs(v - w) < 1e-9; })) return true; }
      return list.some((a) => norm(S.val) === norm(a));
    },
    response: (s, S) => S.val,
    onSubmit(ctx) { ctx.S.kb = false; },
    build(ctx) {
      const { spec, S } = ctx;
      const numeric = spec.type === 'numeric' || (spec.type !== 'blank' && expectsNumber(spec)), first = ['abc', '123', 'math', 'digits'].indexOf(spec.keyboard) >= 0 ? spec.keyboard : (numeric ? '123' : 'abc');   // Hithesh, 20 Nov: Number answer has no abc; Fill the blank opens on abc   // the tab that opens first
      const vars = numeric && needsVars(spec);   // Hithesh, 20 Nov: a b c p q x y z on Number answer's symbols tab only when the answer needs a variable
      const input = h('input', { type: 'text', inputmode: 'none', placeholder: spec.placeholder || (numeric ? 'Enter a number' : 'Type your answer'), autocomplete: 'off', 'aria-label': 'Your answer' });
      input.addEventListener('beforeinput', (e) => { if (S.submitted || !S.fresh || S.fresh.v) return; S.fresh.v = true; if (e.inputType && e.inputType.indexOf('insert') === 0) { input.value = ''; S.val = ''; } });   // the first key after a miss replaces the answer
      input.addEventListener('input', () => { if (S.submitted) return; S.val = input.value; ctx.refresh(); });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ctx.submit(); });
      if (spec.keyboard === 'digits') input.addEventListener('click', () => { if (S.submitted || S.kb) return; S.kb = true; ctx.refresh(); });   // the digits pad opens on a tap in the box, as the fraction boxes' does
      const kbBtn = h('button', { type: 'button', class: 'at-ib kb', 'aria-label': 'On-screen keyboard', title: 'On-screen keyboard', html: ICON_KB, onclick: () => { if (S.submitted) return; S.kb = !S.kb; ctx.refresh(); } });
      const SR = root.SpeechRecognition || root.webkitSpeechRecognition;
      const micBtn = SR ? h('button', { type: 'button', class: 'at-ib mic', 'aria-label': 'Speak your answer', title: 'Speak your answer', html: ICON_MIC }) : null;
      let rec = null;
      if (micBtn) micBtn.onclick = () => {
        if (S.submitted) return;
        if (rec) { rec.stop(); return; }
        rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = false;
        rec.onresult = (e) => { const t = e.results[0][0].transcript.replace(/\.$/, ''); S.val = (S.val ? S.val + ' ' : '') + t; ctx.refresh(); };
        rec.onend = () => { rec = null; S.mic = false; ctx.refresh(); };
        S.mic = true; ctx.refresh(); try { rec.start(); } catch (e) { rec = null; S.mic = false; ctx.refresh(); }
      };
      const unit = spec.unit ? h('span', { class: 'at-unit r', text: spec.unit }) : null;
      const row = h('div', { class: 'at-fieldrow' + (unit ? ' unit' : '') }, [input, unit, h('div', { class: 'at-fieldbtns' }, [kbBtn, micBtn])]);
      const kb = h('div', { class: 'at-kb' }), kbw = h('div', { class: 'at-kbwrap', 'aria-hidden': 'true' }, kb);
      const field = h('div', { class: 'at-field' }, [row, kbw]);
      ctx.col.appendChild(h('div', { class: 'at-fieldwrap' }, h('div', { class: 'at-bar' }, field)));
      let lastTab = null;
      function drawKb(tab) {
        kb.innerHTML = '';
        if (tab !== 'digits') kb.appendChild(h('div', { class: 'at-kbtabs' }, [['abc', 'abc'], ['123', '123'], ['math', '√ x² ½']].filter(([id]) => !(numeric && id === 'abc')).map(([id, t]) => h('button', { type: 'button', class: 'at-kbtab' + (id === tab ? ' on' : ''), text: t, onclick: () => { S.kbTab = id; ctx.refresh(); } }))));
        kbRows(tab, vars).forEach((r) => kb.appendChild(h('div', { class: 'at-kbrow' }, r.map((k) => k.lbl ? h('div', { class: 'at-keylbl', text: k.lbl }) :
          h('button', { type: 'button', class: 'at-key ' + k.cls, text: k.t, 'aria-label': k.aria || k.t, onclick: () => {
            if (S.submitted) return;
            if (S.fresh && !S.fresh.v) { S.fresh.v = true; if (k.id !== 'bk') S.val = ''; }   // the first key after a miss replaces the answer
            if (k.id === 'bk') S.val = (S.val || '').slice(0, -1); else S.val = (S.val || '') + k.ins;
            ctx.refresh(); } })))));
      }
      /* the unit reads with the number (Admin, 3 Dec 2026, G4 Q64: "5 beds", never a 5 in the box and "beds" in its corner): it sits right
         after what the box shows (the answer, else the placeholder), on its line, wherever the box sets its text */
      let pen = null;
      const placeUnit = () => { if (!unit || !input.isConnected) return;   /* on every path, not the ladder's alone (B258, 10 Dec 2026) */
        const cs = getComputedStyle(input), t = input.value || input.placeholder || '';
        pen = pen || document.createElement('canvas').getContext('2d'); pen.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
        const w = pen.measureText(t).width, pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0,
          box = input.offsetWidth - (parseFloat(cs.borderLeftWidth) || 0) - (parseFloat(cs.borderRightWidth) || 0) - pl - pr;   /* offsetWidth: a text input's clientWidth is its text box alone, without the padding, so box came out 0 and the unit sat over the words (B067, G4 Q620) */
        const x = cs.textAlign === 'left' || cs.textAlign === 'start' ? pl + w : pl + box / 2 + w / 2;
        unit.style.left = Math.round(input.offsetLeft + x + 6) + 'px'; unit.style.right = 'auto'; };
      if (unit) { input.addEventListener('input', placeUnit); if (root.ResizeObserver) new ResizeObserver(placeUnit).observe(input); }
      return { update() {
        const done = S.submitted, ok = S.correct;
        if (input.value !== S.val) input.value = S.val; input.readOnly = done;
        const shownNow = done && !ok && ctx.reveal(); cls(field, { ok: done && ok, bad: done && !ok && !shownNow, show: shownNow }); if (shownNow) input.value = String([].concat(spec.accept || spec.answer)[0]);   // Answer shown (Hithesh, 20 Nov)
        placeUnit();
        const open = S.kb && !done; kbw.classList.toggle('open', open); kbw.setAttribute('aria-hidden', String(!open));
        kbBtn.classList.toggle('on', open); if (micBtn) micBtn.classList.toggle('on', !!S.mic);
        const tab = S.kbTab || first; if (tab !== lastTab) { lastTab = tab; drawKb(tab); }
      }, why: null };
    },
  };
}

/* ---------- match: link each term to its meaning; the meanings then slide into place and the right lines draw ---------- */
const ROW = 56, GAP = 6, W = 56;
function matchDef() {
  return {
    family: 'arrange', wide: true, showsOnAsk: true,   // a host that takes over a wrong match asks for the answer to be shown (at:reveal; B164)
    answered: (s, S) => Object.keys(S.links).length === s.left.length,
    right: (s, S) => s.ans.every((r, i) => S.links[i] === r),
    response: (s, S) => Object.assign({}, S.links),
    onSubmit(ctx) {   // hold the verdict while the meanings slide (650ms, ease-out) then the corrections draw (550ms)
      const { S, timers } = ctx; clearTimeout(timers.a); ctx.cancelRaf();
      if (!(S.correct || ctx.reveal())) return;   // Kishor, 27 Nov (G4 Q50): while another try is allowed nothing slides and no right answer is drawn
      S.anim = 'move'; S.animT = 0; S.hold = true; const t0 = performance.now(), D = 650;
      const tick = (now) => { if (S.anim !== 'move') return; S.animT = Math.min(1, (now - t0) / D); ctx.refresh();
        if (S.animT < 1) { ctx.raf(tick); return; }
        S.anim = 'draw'; ctx.refresh();
        timers.a = setTimeout(() => { S.anim = null; S.hold = false; ctx.refresh(); }, 550); };
      ctx.raf(tick);
    },
    onRetry(ctx) { ctx.S.sel = null; ctx.S.selG = null; ctx.S.links = {}; },   // Hithesh, 20 Nov: Try again starts the try again: every line clears
    destroy(ctx) { ctx.cancelRaf(); },
    build(ctx) {
      /* a tile is text, or {text?, svg?}: a picture above its text (17 Nov, Hithesh on G4 Q265: "a match the following where the tiles are
         basically showing images rather than the text"); spec.rowH sets the row height (pictures: 112 by default); spec.many lets one right
         tile take several left ones (G4 Q266: two pieces of one tile), so the right tiles stay where they are when it is checked */
      const { spec, S } = ctx, pics = [...spec.left, ...spec.right].some((x) => x && typeof x === 'object' && x.svg), RH = spec.rowH || (pics ? 112 : ROW);
      const rows = Math.max(spec.left.length, spec.right.length), span = rows ? rows * (RH + GAP) - GAP : RH;
      const txt = (x) => (x && typeof x === 'object' ? String(x.text || '') : String(x)), body = (x) => { if (!(x && typeof x === 'object' && x.svg)) return h('span', { class: 'at-mt', text: txt(x) });
        const b = h('span', { class: 'at-mpic' }); b.innerHTML = '<span class="at-mfig">' + x.svg + '</span>' + (x.text ? '<span class="at-mt">' + String(x.text).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</span>' : ''); return b; };
      const L = (i) => S.links[i];
      /* a tile can be dragged onto its partner as well as tapped then tapped (B122, 10 Dec 2026): the drag arms the tile it starts on and
         links it to the tile it is let go on, whichever side it starts from. join(i, j) is set by the layout drawn below */
      let join = null;
      ctx.col.addEventListener('pointerdown', (e) => {
        const from = e.target.closest && e.target.closest('.at-mtile'); if (!from || S.submitted || (e.pointerType === 'mouse' && e.button !== 0)) return;
        const x0 = e.clientX, y0 = e.clientY;
        const off = () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', off); };
        const up = (ev) => { off(); if (S.submitted || Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;   // a tap: the tile's own click
          const at = document.elementFromPoint(ev.clientX, ev.clientY), to = at && at.closest('.at-mtile'); if (!to || to === from || !ctx.col.contains(to)) return;
          const side = (b) => { const col = b.closest('.at-mcol'); return col === col.parentElement.querySelector('.at-mcol') ? 0 : 1; };
          const n = (b) => [...b.closest('.at-mcol').querySelectorAll('.at-mtile')].indexOf(b);
          if (side(from) === side(to)) return; const a = side(from) ? to : from, b = side(from) ? from : to; if (join) join(n(a), n(b)); };
        window.addEventListener('pointerup', up); window.addEventListener('pointercancel', off);
      });
      if (spec.many) {
        /* Many to one (Hithesh, 21 Nov, on G4 Q216): the child reads each item on the left and picks its group on the right, as always; on Check
           the feedback is the left column's: each item slides beside the group it belongs to, each group stretching to hold its items, a wrong
           item shakes once and carries a cross, and the child's own line stays behind as a faint ghost, as in a 1 : 1 match (where the right column
           moves). The data and the judging are unchanged: links go item -> group (ans[i] is item i's group). */
        const G = spec.right, I = spec.left, cnt = G.map((_, g) => spec.ans.filter((a) => a === g).length), band = cnt.map((c) => Math.max(1, c)), start = [];
        band.reduce((acc, b, g) => { start[g] = acc; return acc + b; }, 0);
        const rowAfter = {}, seen = G.map(() => 0); I.forEach((_, i) => { const g = spec.ans[i]; rowAfter[i] = start[g] + seen[g]++; });
        const span2 = Math.max(band.reduce((a, b) => a + b, 0), I.length, G.length) * (RH + GAP) - GAP;
        const tapItem = (i) => { if (S.submitted) return; const links = S.links;
          if (S.selG != null) { links[i] = S.selG; S.selG = null; ctx.refresh(); return; }
          if (links[i] != null && S.sel == null) { delete links[i]; ctx.refresh(); return; }
          S.sel = S.sel === i ? null : i; ctx.refresh(); };
        const tapGroup = (g) => { if (S.submitted) return;
          if (S.sel != null) { S.links[S.sel] = g; S.sel = null; ctx.refresh(); return; }
          S.selG = S.selG === g ? null : g; ctx.refresh(); };
        const col = () => h('div', { class: 'at-mcol', style: 'position:relative;display:block;height:' + span2 + 'px' });
        const lc = col(), rc = col();
        const mk = (label, on, host) => { const b = h('button', { type: 'button', class: 'at-mtile', title: txt(label), onclick: on }, body(label)); b.style.height = RH + 'px'; b.style.width = '100%';
          const w = h('div', { class: 'at-mrt', style: 'position:absolute;left:0;right:0;top:0' }, b); host.appendChild(w); return { w, b }; };
        const gt = G.map((label, g) => mk(label, () => tapGroup(g), rc)), it = I.map((label, i) => mk(label, () => tapItem(i), lc));   // items on the left (they move), groups on the right
        join = (i, g) => { S.links[i] = g; S.sel = null; S.selG = null; ctx.refresh(); };
        const svg2 = h('svg', { class: 'at-msvg', width: W, height: span2, viewBox: '0 0 ' + W + ' ' + span2 });
        ctx.col.appendChild(h('div', { class: 'at-match at-match-many' }, [h('div', { class: 'at-mhead' }, [h('div', { text: spec.leftHead || 'ITEM' }), h('div'), h('div', { text: spec.rightHead || 'GROUP' })]), h('div', { class: 'at-mgrid' }, [lc, svg2, rc])]));
        const yAt2 = (r) => r * (RH + GAP) + RH / 2, curve2 = (y1, y2) => 'M 0 ' + y1 + ' C ' + (W * 0.45) + ' ' + y1 + ' ' + (W * 0.55) + ' ' + y2 + ' ' + W + ' ' + y2;
        return { update() {
          const done = S.submitted, fin = done && (S.correct || ctx.reveal()), anim = S.anim, t = !fin ? 0 : (anim === 'move' ? S.animT : 1), e = 1 - Math.pow(1 - t, 3), lerp = (a, b) => a + (b - a) * e;
          const okAt = (i) => L(i) === spec.ans[i], gTop = (g) => lerp(g, start[g]), gRows = (g) => lerp(1, band[g]), iRow = (i) => lerp(i, rowAfter[i]);
          const yG = (g) => gTop(g) * (RH + GAP) + (gRows(g) * (RH + GAP) - GAP) / 2;
          gt.forEach((r, g) => { r.w.style.transform = 'translateY(' + (gTop(g) * (RH + GAP)).toFixed(2) + 'px)'; r.b.style.height = (gRows(g) * (RH + GAP) - GAP).toFixed(2) + 'px';
            const mine = I.filter((_, i) => L(i) === g);
            let k = ''; if (done && !fin) { if (mine.length) k = I.every((_, i) => L(i) !== g || okAt(i)) ? 'ok' : 'bad'; }   // a try with another to come: only the groups the child linked are marked
            else if (done) { const ok = I.every((_, i) => (spec.ans[i] === g) === (L(i) === g)); k = ok ? 'ok' : 'bad'; } else if (S.selG === g) k = 'arm'; else if (Object.keys(S.links).some((x) => S.links[x] === g)) k = 'join';
            r.b.className = 'at-mtile' + (k ? ' ' + k : ''); r.b.disabled = done; });   // the groups never slide or wiggle: they are the column that stays
          it.forEach((r, i) => { r.w.style.zIndex = done ? String(10 + rowAfter[i]) : '1'; r.w.style.transform = 'translateY(' + (iRow(i) * (RH + GAP)).toFixed(2) + 'px)';
            let k = ''; if (done) k = okAt(i) ? 'ok' : 'bad'; else if (S.sel === i) k = 'arm'; else if (L(i) != null) k = 'join';
            r.b.className = 'at-mtile' + (k ? ' ' + k : '') + (done && k === 'bad' && !anim ? ' at-shakeme' : ''); r.b.disabled = done;   // a wrong piece shakes once, where it now sits (DL: wrong)
            if (done && !okAt(i) && !S.correct && ctx.reveal() && anim !== 'move') r.b.classList.add('show'); });
          svg2.innerHTML = '';
          const add = (d, c, op, cl, dash) => svg2.appendChild(h('path', { d, class: cl || '', fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linecap': 'round', 'stroke-dasharray': dash || '', style: 'opacity:' + op }));
          const dot = (cx, cy, c, op) => svg2.appendChild(h('circle', { cx, cy, r: 3.5, fill: c, style: 'opacity:' + op }));
          I.forEach((_, i) => { const g = L(i), yi = yAt2(iRow(i));
            if (!done) { if (g == null) return; const c = 'var(--at-v-base)'; add(curve2(yi, yG(g)), c, 1); dot(0, yi, c, 1); dot(W, yG(g), c, 1); return; }
            if (okAt(i)) { const c = 'var(--at-g-base)'; add(curve2(yi, yG(g)), c, 1); dot(0, yi, c, 1); dot(W, yG(g), c, 1); return; }
            /* as Match pairs: while the pieces slide, the child's wrong line stays on in red; once they land it stays behind as a faint ghost (.1),
               so the final frame shows the right groups and, under them, what the child picked (Hithesh, 21 Nov) */
            if (g != null) { const gop = (anim === 'move' || !fin) ? '1' : '.1'; add(curve2(yi, yG(g)), 'var(--at-r-base)', gop); dot(0, yi, 'var(--at-r-base)', gop); dot(W, yG(g), 'var(--at-r-base)', gop); }
            if (anim === 'move' || !fin) return;
            const shown = !S.correct && ctx.reveal(), c = shown ? 'var(--at-g-base)' : 'var(--at-r-base)', y1 = yG(spec.ans[i]);   // then the line to where it belongs: red, or Right with a dashed edge once the answer is shown
            add(curve2(yi, y1), c, 1, anim === 'draw' ? 'draw' : '', shown ? '7 5' : ''); dot(0, yi, c, 1); dot(W, y1, c, 1); });
        }, why: null };
      }
      const tapLeft = (i) => { if (S.submitted) return; const links = S.links;
        if (links[i] != null && S.sel == null) { delete links[i]; S.sel = i; ctx.refresh(); return; }   // a linked piece is picked up again: the next whole tapped takes it (G4 Q50, 27 Nov)
        S.sel = S.sel === i ? null : i; ctx.refresh(); };
      const tapRight = (j) => { if (S.submitted) return; const links = S.links, owner = Object.keys(links).find((k) => links[k] === j);
        if (owner != null && S.sel == null) { delete links[owner]; ctx.refresh(); return; }
        if (S.sel == null) return;
        if (owner != null && !spec.many) delete links[owner];
        links[S.sel] = j; S.sel = null; ctx.refresh(); };
      join = (i, j) => { delete S.links[i]; S.sel = i; tapRight(j); };
      if (spec.rows && pics) {
        /* Two rows (v6, 1 Dec 2026; Admin on G4 W603, ledger G38: "Strips go in one row on top, bands in one row below, each tile as big as the
           width allows"): picture tiles of a 1 : 1 match lie in two rows, the pieces on top and the wholes below, the lines running down between
           them. Every picture keeps the one scale it was drawn at (KIT.74): each is sized against the widest picture of both rows, so the widest
           fills its tile and the rest follow; the tallest stops at about 160 px. On Check each whole slides along its row to sit under its piece. */
        const N = Math.max(spec.left.length, spec.right.length), dims = (x) => { const s = x && typeof x === 'object' && x.svg ? String(x.svg) : '', w = /width="([\d.]+)"/.exec(s), hh = /height="([\d.]+)"/.exec(s); return w && hh ? [+w[1], +hh[1]] : null; };
        const all = [...spec.left, ...spec.right].map(dims).filter(Boolean), maxW = Math.max(1, ...all.map((d) => d[0])), maxH = Math.max(1, ...all.map((d) => d[1])), figs = [];
        const tile = (label, on) => { const b = h('button', { type: 'button', class: 'at-mtile', title: txt(label), onclick: on }, body(label)), d = dims(label), f = b.querySelector('.at-mfig');
          if (f && d) { figs.push(f); const sv = f.querySelector('svg'); if (sv) sv.style.width = (100 * d[0] / maxW).toFixed(2) + '%'; } return b; };
        let capH = 160; const setCap = () => figs.forEach((f) => { f.style.maxWidth = Math.round(capH * maxW / maxH) + 'px'; });
        const grid = () => h('div', { class: 'at-mrow', style: 'grid-template-columns:repeat(' + N + ',minmax(0,1fr))' });
        const lrow = grid(), rrow = grid(), lt2 = spec.left.map((label, i) => { const b = tile(label, () => tapLeft(i)); lrow.appendChild(h('div', { class: 'at-mcell' }, b)); return b; });
        const rt2 = spec.right.map((label, j) => { const b = tile(label, () => tapRight(j)), w = h('div', { class: 'at-mrt at-mcell' }, b); rrow.appendChild(w); return { w, b }; });
        const G = 100, svgR = h('svg', { class: 'at-msvg', viewBox: '0 0 ' + (N * 100) + ' ' + G, preserveAspectRatio: 'none' });
        const rootR = h('div', { class: 'at-match at-match-rows' }, h('div', { class: 'at-mgrid' }, [
          h('div', { class: 'at-mcol' }, [h('div', { class: 'at-mhead', text: spec.leftHead || 'TERM' }), lrow]), svgR,
          h('div', { class: 'at-mcol' }, [h('div', { class: 'at-mhead', text: spec.rightHead || 'MEANING' }), rrow])]));
        ctx.col.appendChild(rootR); setCap();
        /* as big as fits: where the screen holding the match would scroll, the tallest picture comes down by what overflows (never under 72 px),
           so the child sees both rows whole; worked out afresh from 160 each time the screen settles or resizes, and left at 160 on a page that
           scrolls anyway (one even 72 px pictures would not bring to rest) */
        const fit = () => { if (!rootR.isConnected) return; let p = rootR.parentElement; while (p && !/(auto|scroll)/.test(getComputedStyle(p).overflowY)) p = p.parentElement;
          if (!p) return; capH = 160; setCap(); const over = () => p.scrollHeight - p.clientHeight, o160 = over(); if (o160 <= 1) return;
          const h160 = rootR.offsetHeight; capH = 72; setCap(); const room = h160 - rootR.offsetHeight;
          if (o160 > room + 1) { capH = 160; setCap(); return; }
          capH = Math.max(72, 160 - Math.ceil(o160 * 88 / Math.max(1, room)) - 1); setCap();
          for (let k = 0; k < 4 && over() > 1 && capH > 72; k++) { capH = Math.max(72, capH - Math.ceil(over()) - 1); setCap(); } };
        let frames = 0; const settle = () => { fit(); if (++frames < 90) requestAnimationFrame(settle); };   // the first second and a half: the screen lays out around it
        requestAnimationFrame(settle); if (window.ResizeObserver) { const ro = new ResizeObserver(() => fit()); ro.observe(rootR); }
        const xAt = (k) => k * 100 + 50, curveR = (x1, x2) => 'M ' + x1 + ' 0 C ' + x1 + ' ' + (G * 0.5) + ' ' + x2 + ' ' + (G * 0.5) + ' ' + x2 + ' ' + G;
        return { update() {
          const done = S.submitted, fin = done && (S.correct || ctx.reveal()), anim = S.anim, rowOf = {};
          spec.ans.forEach((j, i) => { rowOf[j] = i; }); let spare = spec.left.length; spec.right.forEach((_, j) => { if (rowOf[j] == null) rowOf[j] = spare++; });
          const okAt = (i) => L(i) === spec.ans[i], t = !fin ? 0 : (anim === 'move' ? S.animT : 1), e = 1 - Math.pow(1 - t, 3), slotNow = (j) => j + (rowOf[j] - j) * e;
          lt2.forEach((b, i) => { let k = ''; if (done) k = okAt(i) ? 'ok' : 'bad'; else if (S.sel === i) k = 'arm'; else if (L(i) != null) k = 'join'; b.className = 'at-mtile' + (k ? ' ' + k : ''); b.disabled = done; });
          rt2.forEach((r, j) => { let k = '';
            if (done) { r.w.style.zIndex = String(10 + rowOf[j]); const owners = Object.keys(S.links).filter((k2) => S.links[k2] === j);
              if (owners.length) { const ok = owners.every((o) => L(o) === spec.ans[o]) && (!fin || spec.ans.every((a, i) => a !== j || L(i) === j)); k = ok ? 'ok' : 'bad'; }
              else if (fin && !S.correct && anim !== 'move' && rowOf[j] < spec.left.length) k = 'show';
            } else { r.w.style.zIndex = '1'; if (Object.keys(S.links).some((k2) => S.links[k2] === j)) k = 'join'; }
            r.w.style.transform = 'translateX(' + ((slotNow(j) - j) * 100).toFixed(2) + '%)';
            r.b.className = 'at-mtile' + (k ? ' ' + k : '') + (k === 'bad' ? ' at-shakeme' : ''); r.b.disabled = done; });
          svgR.innerHTML = '';
          const add = (d, c, op, cl, dash) => svgR.appendChild(h('path', { d, class: cl || '', fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke', 'stroke-dasharray': dash || '', style: 'opacity:' + op }));
          const dot = (x, y, c, op) => svgR.appendChild(h('path', { d: 'M ' + x + ' ' + y + ' h 0.01', stroke: c, 'stroke-width': 7, 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke', style: 'opacity:' + op }));
          Object.keys(S.links).forEach((k) => { const i = +k, j = S.links[k], x1 = xAt(i), x2 = xAt(slotNow(j)), ok = okAt(i);
            const c = !done ? 'var(--at-v-base)' : (ok ? 'var(--at-g-base)' : 'var(--at-r-base)'), op = (fin && !ok && anim !== 'move') ? '.1' : '1';
            add(curveR(x1, x2), c, op); dot(x1, 0, c, op); dot(x2, G, c, op); });
          if (done && !S.correct && ctx.reveal() && anim !== 'move') spec.left.forEach((_, i) => { if (okAt(i)) return; const j = spec.ans[i];   /* Answer shown: Right with a dashed edge, as in two columns */
            add(curveR(xAt(i), xAt(slotNow(j))), 'var(--at-g-base)', 1, 'show', '7 5'); if (rt2[j]) rt2[j].b.classList.add('show'); });
        }, why: null };
      }
      const lcol = h('div', { class: 'at-mcol' }), rcol = h('div', { class: 'at-mcol' });
      const lt = spec.left.map((label, i) => { const b = h('button', { type: 'button', class: 'at-mtile', title: txt(label), onclick: () => tapLeft(i) }, body(label)); if (pics) b.style.height = RH + 'px'; lcol.appendChild(b); return b; });
      const rt = spec.right.map((label, j) => { const b = h('button', { type: 'button', class: 'at-mtile', title: txt(label), onclick: () => tapRight(j) }, body(label)); if (pics) b.style.height = RH + 'px'; const w = h('div', { class: 'at-mrt' }, b); rcol.appendChild(w); return { w, b }; });
      const svg = h('svg', { class: 'at-msvg', width: W, height: span, viewBox: '0 0 ' + W + ' ' + span });
      const root2 = h('div', { class: 'at-match' }, [h('div', { class: 'at-mhead' }, [h('div', { text: spec.leftHead || 'TERM' }), h('div'), h('div', { text: spec.rightHead || 'MEANING' })]), h('div', { class: 'at-mgrid' }, [lcol, svg, rcol])]);
      ctx.col.appendChild(root2);
      const yAt = (r) => r * (RH + GAP) + RH / 2, curve = (y1, y2) => 'M 0 ' + y1 + ' C ' + (W * 0.45) + ' ' + y1 + ' ' + (W * 0.55) + ' ' + y2 + ' ' + W + ' ' + y2;
      return { update() {
        const done = S.submitted, fin = done && (S.correct || ctx.reveal()), anim = S.anim, rowOf = {};
        if (spec.many) spec.right.forEach((_, j) => { rowOf[j] = j; }); else { spec.ans.forEach((j, i) => { rowOf[j] = i; }); let spare = spec.left.length; spec.right.forEach((_, j) => { if (rowOf[j] == null) rowOf[j] = spare++; }); }
        const okAt = (i) => L(i) === spec.ans[i];
        const t = !fin ? 0 : (anim === 'move' ? S.animT : 1), e = 1 - Math.pow(1 - t, 3), rowNow = (j) => j + (rowOf[j] - j) * e;
        lt.forEach((b, i) => { let k = ''; if (done) k = okAt(i) ? 'ok' : 'bad'; else if (S.sel === i) k = 'arm'; else if (L(i) != null) k = 'join'; b.className = 'at-mtile' + (k ? ' ' + k : '') + (spec.many && k === 'bad' ? ' at-shakeme' : ''); b.disabled = done; });
        rt.forEach((r, j) => {
          const owner = Object.keys(S.links).find((k) => S.links[k] === j); let k = '', wig = false;
          if (done) { r.w.style.zIndex = String(10 + rowOf[j]);
            const owners = Object.keys(S.links).filter((k2) => S.links[k2] === j), wanted = spec.ans.some((a) => a === j);
            /* Kishor, 27 Nov (G4 Q50: "two reds ... the greens and the reds need to come properly"): only what the child linked is marked, right
               green and wrong red; a whole the child never linked is left alone, and once the answer is shown it is Right with a dashed edge */
            if (owners.length) { const ok = owners.every((o) => L(o) === spec.ans[o]) && (!fin || spec.ans.every((a, i) => a !== j || L(i) === j)); k = ok ? 'ok' : 'bad'; if (!ok && !anim && !spec.many) wig = true; }
            else if (fin && !S.correct && anim !== 'move' && (spec.many ? wanted : rowOf[j] < spec.left.length)) k = 'show';
          } else { r.w.style.zIndex = '1'; if (owner != null) k = 'join'; }
          r.w.style.transform = 'translateY(' + ((rowNow(j) - j) * (RH + GAP)).toFixed(2) + 'px)';
          r.b.className = 'at-mtile' + (k ? ' ' + k : '') + (!spec.many && k === 'bad' ? ' at-shakeme' : ''); r.b.disabled = done;   // the engine shakes it once (DL: wrong)
        });
        svg.innerHTML = '';
        const add = (d, c, op, cl) => svg.appendChild(h('path', { d, class: cl || '', fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linecap': 'round', style: 'opacity:' + op }));
        const dot = (cx, cy, c, op) => svg.appendChild(h('circle', { cx, cy, r: 3.5, fill: c, style: 'opacity:' + op }));
        Object.keys(S.links).forEach((k) => { const i = +k, j = S.links[k], y1 = yAt(i), y2 = yAt(rowNow(j)), ok = okAt(i);
          const c = !done ? 'var(--at-v-base)' : (ok ? 'var(--at-g-base)' : 'var(--at-r-base)'), op = (fin && !ok && anim !== 'move') ? '.1' : '1';
          add(curve(y1, y2), c, op); dot(0, y1, c, op); dot(W, y2, c, op); });
        if (done && !S.correct && ctx.reveal() && anim !== 'move') spec.left.forEach((_, i) => { if (okAt(i)) return; const j = spec.ans[i];   /* Answer shown: Right with a dashed edge (Hithesh, 20 Nov) */
          svg.appendChild(h('path', { d: curve(yAt(i), yAt(rowNow(j))), fill: 'none', stroke: 'var(--at-g-base)', 'stroke-width': 2.5, 'stroke-dasharray': '7 5', class: 'show' })); if (rt[j]) rt[j].b.classList.add('show'); });
      }, why: null };
    },
  };
}

/* ---------- registry: what each type needs, with the quiz's own example ---------- */
const POLY = { shape: 'poly', pts: [[90, 20], [90, 170], [230, 170]], right: [90, 170, 1, -1], labels: [[74, 95, 'c'], [170, 86, 'a'], [160, 188, 'b']] };
const TRAP = '30,26 70,26 90,74 10,74', SQ = '22,22 78,22 78,78 22,78', KI = '50,12 80,50 50,88 20,50', TRI = '50,18 88,80 12,80', PA = '30,26 90,26 70,74 10,74';
function register(id, def, meta) { def.id = id; TYPES[id] = def; def.meta = meta; }
register('single', choiceDef('single'), { label: 'Single choice', family: 'choice', needs: ['q', 'opts', 'ans'], optional: ['fig', 'fbFig', 'why', 'hints', 'imgOpts', 'hlPar'],
  example: { type: 'single', q: 'A triangle has three equal sides. What type of triangle is it?', opts: ['Scalene triangle', 'Isosceles triangle', 'Equilateral triangle', 'Right-angled triangle'], ans: 2, why: { ok: 'Three equal sides make it equilateral.', no: 'Three equal sides make it equilateral.' } } });
register('single.picture', Object.assign(choiceDef('single'), {}), { label: 'Single choice, picture options', family: 'choice', needs: ['q', 'opts[{pts,ticks?,line?}]', 'ans', 'imgOpts:true'], optional: ['hlPar', 'why', 'hints'],
  example: { type: 'single', imgOpts: true, hlPar: true, q: 'Only one of these four shapes has exactly one pair of parallel sides. Which one is the trapezoid?', ans: 1, opts: [{ pts: SQ }, { pts: TRAP }, { pts: PA }, { pts: KI }], why: { ok: 'A trapezoid has exactly one pair of parallel sides.', no: 'A trapezoid has exactly one pair of parallel sides.' } } });
register('multi', choiceDef('multi'), { label: 'Multiple choice', family: 'choice', needs: ['q', 'opts', 'ans[]'], optional: ['fig', 'why', 'hints', 'imgOpts'],
  example: { type: 'multi', q: 'Which statements are always true for a triangle? Select all correct answers.', opts: ['It has three sides', 'Its angles add up to 180°', 'All its sides are equal', 'It has three corners'], ans: [0, 1, 3], why: { ok: 'Every triangle has 3 sides, 3 corners and angles summing to 180°.', no: 'Not every triangle has equal sides.' } } });
register('multi.picture', choiceDef('multi'), { label: 'Multiple choice, picture options', family: 'choice', needs: ['q', 'opts[{pts,ticks?}]', 'ans[]', 'imgOpts:true'], optional: ['why', 'hints'],
  example: { type: 'multi', imgOpts: true, q: 'Select all the shapes that are trapezoids.', ans: [0, 2], opts: [{ pts: TRAP }, { pts: SQ }, { pts: '20,26 64,26 90,74 10,74' }, { pts: KI }], why: { ok: 'Each has exactly one pair of parallel sides.', no: 'A trapezoid has exactly one pair of parallel sides.' } } });
register('truefalse', choiceDef('truefalse'), { label: 'True or false', family: 'choice', needs: ['q', 'ans'], optional: ['opts', 'fig', 'why', 'hints'],
  example: { type: 'truefalse', q: 'The triangle shown has one right angle.', opts: ['True', 'False'], ans: 0, fig: POLY, why: { ok: 'The little square marks a right angle.', no: 'The little square marks a right angle.' } } });
register('blank', fieldDef(), { label: 'Fill in the blank', family: 'typed', needs: ['q', 'answer'], optional: ['accept[]', 'placeholder', 'fig', 'why', 'hints'],
  /* Fill the blank types a word (answer-types-cleanup.md 1.1.5; Hithesh, 21 Nov: its example was a number, Number answer's job): judged exactly, capitals ignored, with a reply for the common wrong word */
  example: { type: 'blank', q: 'In the fraction 3/8, the number 8 is called the ___.', answer: 'denominator', placeholder: 'Enter the answer', keyboard: 'abc', slips: { numerator: 'The numerator is the top number, 3. The bottom number names the parts.' }, why: { ok: 'The bottom number, 8, is the denominator: it names the equal parts the whole is cut into.', no: 'The bottom number, 8, is the denominator: it names the equal parts the whole is cut into.' } } });
register('numeric', fieldDef(), { label: 'Numeric answer (Fill, keyboard opens on 123)', merged_into: 'blank', family: 'typed', needs: ['q', 'answer'], optional: ['unit', 'accept[]', 'placeholder', 'keyboard', 'fig', 'why', 'hints'],
  example: { type: 'numeric', q: 'A triangle has side lengths of 5 cm, 7 cm and 9 cm. What is its perimeter?', answer: '21', unit: 'cm', placeholder: 'Enter a number', why: { ok: '5 + 7 + 9 = 21 cm.', no: '5 + 7 + 9 = 21 cm.' } } });
register('match', matchDef(), { label: 'Match the following', family: 'arrange', needs: ['q', 'left[]', 'right[]', 'ans[] (right index for each left)'], optional: ['leftHead', 'rightHead', 'fig', 'fbFig', 'why', 'hints', 'left[] / right[] as {text?, svg?} (a picture tile)', 'rowH', 'many'],
  example: { type: 'match', q: 'Match each description to the correct triangle type.', left: ['All sides equal', 'Two sides equal', 'No sides equal', 'One 90° angle'], right: ['Scalene', 'Right-angled', 'Equilateral', 'Isosceles'], ans: [2, 3, 0, 1], why: { no: 'Count the equal sides to tell them apart.' } } });

/* ---------- size limits, measured on the rendered components (18px labels, default widths) ----------
   Text never clips except match labels (clamped to two lines, full text on hover). Past a limit the layout still works but
   rows grow; validate(spec) lists what is over, and mount() warns in the console (options.warn:false silences it). */
const LIMITS = {
  question:    { chars: 140, hard: null, note: 'Wraps, never clips. About 55 characters a line, so 110 is two lines and 140 is three.' },
  option:      { chars: 77, hard: 112, perLine: 38, withFig: 55, min: 2, max: 5, gap: 6, short: { chars: 8, w: 160, gap: 12 }, note: 'A choice row is 358px wide (at least 48px tall, 6px apart), and 460px once any option is over 26 characters. One line holds about 38 characters, two about 77, three about 112; beside a figure the row is 380px and two lines hold about 55. When every answer is 8 characters or fewer (numbers, fractions) the rows sit in two columns, at least 160px wide and 12px apart; 5 fill A B / C D / E. 2 to 5 options, lettered A to E (Hithesh, 20 Nov).' },
  match:       { chars: 38, oneLine: 20, rows: 6, note: 'Each label sits in a 56px tile: one line holds about 20 characters and two about 38. A third line is cut off with an ellipsis. Both columns have the same number of rows or fewer meanings than terms; 6 rows at most.' },
  pictureTile: { tileW: 200, tileH: 150, minW: 160, minH: 120, ratio: '4:3', gap: 24, draw: 102, drawRatio: '1:1', maxTiles: 5, note: 'A picture option is the text option\'s box with a picture in it, 4:3: 200 by 150px, never under 160 by 120, 24px apart, the letter top left and maximize bottom right, 8px in. 2 pictures sit in a row, 3 in a row (2 + 1 when 528px does not fit), 4 two by two, 5 as 3 + 2 with the second row centred; a box never shrinks, the layout steps down. The drawing is centred at one scale across the boxes: shapes are points on a 0 to 100 grid, kept 10 to 90 so the stroke is not cut. An image or svg option is contained; a 4:3 image of at least 400 by 300px is sharp (Hithesh, 20 Nov).' },
  figure:      { w: 420, h: 280, ratio: '3:2', viewBox: '300 x 200', note: 'The figure panel is 420 by 280px (3:2); an svg figure uses a 300 by 200 viewBox. An image is contained, so any ratio fits but 3:2 fills it; use at least 840 by 560px for sharp screens. The panel sits beside the answers and drops below them in a container narrower than 760px.' },
  typed:       { chars: 24, withUnit: 20, withFig: 17, withFigUnit: 13, note: 'The box shows about 24 characters (20 beside a unit, 17 beside a figure, 13 for both); longer answers scroll inside the box. A numeric answer is a number of 10 digits or fewer.' },
};
function validate(spec) {
  const w = [], L = LIMITS, t = spec.type, len = (x) => String(x == null ? '' : x).length;
  if (len(spec.q) > L.question.chars) w.push('question is ' + len(spec.q) + ' characters; keep it to ' + L.question.chars + ' or fewer');
  if (t === 'single' || t === 'multi' || t === 'truefalse') {
    const o = spec.opts || (t === 'truefalse' ? ['True', 'False'] : []);
    /* Hithesh, 20 Nov (DL-option-box): 2 to 5 options, never 1, never 6 or more; Select all's right answer is two or more */
    if (o.length < L.option.min) w.push(o.length + ' option' + (o.length === 1 ? '' : 's') + '; a choice needs ' + L.option.min + ' to ' + L.option.max + ' options');
    else if (o.length > L.option.max) w.push(o.length + ' options; a choice takes ' + L.option.min + ' to ' + L.option.max + ' (letters A to E)');
    if (t === 'multi' && Array.isArray(spec.ans) && spec.ans.length < 2) w.push('Select all needs two or more right options; ans has ' + spec.ans.length);
    if (spec.imgOpts) {
      o.forEach((x, i) => { if (!x.pts && !x.src && !x.svg) w.push('picture option ' + (i + 1) + ' needs pts, src or svg'); });
    } else {
      /* the count of options (2 to 5) is checked above, for text and pictures alike */
      const cap = spec.fig ? L.option.withFig : L.option.chars;
      o.forEach((x, i) => { if (len(x) > L.option.hard) w.push('option ' + (i + 1) + ' is ' + len(x) + ' characters; over ' + L.option.hard + ' runs to four lines'); else if (len(x) > cap) w.push('option ' + (i + 1) + ' is ' + len(x) + ' characters; keep to ' + cap + (spec.fig ? ' beside a figure' : '')); });
    }
    const n = o.length, a = spec.ans; const bad = t === 'multi' ? (a || []).some((i) => i < 0 || i >= n) : (a == null || a < 0 || a >= n);
    if (bad && t !== 'truefalse') w.push('ans points outside the options');
  }
  if (t === 'match') {
    ['left', 'right'].forEach((k) => (spec[k] || []).forEach((x, i) => { x = x && typeof x === 'object' ? String(x.text || '') : x; if (len(x) > L.match.chars) w.push(k + ' label ' + (i + 1) + ' is ' + len(x) + ' characters; over ' + L.match.chars + ' is cut off'); }));
    if (Math.max((spec.left || []).length, (spec.right || []).length) > L.match.rows) w.push('more than ' + L.match.rows + ' rows');
    if ((spec.ans || []).length !== (spec.left || []).length) w.push('ans needs one right index for each left item');
  }
  if (t === 'blank' || t === 'numeric') {
    const cap = spec.fig ? (spec.unit ? L.typed.withFigUnit : L.typed.withFig) : (spec.unit ? L.typed.withUnit : L.typed.chars);
    if (len(spec.answer) > cap) w.push('answer is ' + len(spec.answer) + ' characters; the box shows about ' + cap);
    if (t === 'numeric' && len(spec.answer) > 10) w.push('numeric answer over 10 digits');
    if (t === 'numeric') [].concat(spec.accept || [spec.answer]).forEach((a) => { if (/[d-or-w]/i.test(String(a == null ? '' : a))) w.push('answer "' + a + '" uses a letter that is not a variable; variables are a b c p q x y z only'); });
  }
  if (spec.fig && !(spec.fig.shape || spec.fig.svg || spec.fig.src)) w.push('fig needs shape, svg or src');
  return w;
}


/* ---------- the practice board: what a child taps is drawn by Content Canvas (migration Phase 3, D1-D8) ----------
   Every picture or set of options these types mount sits on a Content Canvas board in the practice context (.cc-board[data-context=practice],
   cc-migration-plan section 2a): CC paints each target (data-cc-target: option, point, line, zone, thing) in its state (data-state), shakes a
   wrong one, draws a wrong part's cross (judge) and plays the first-time cue (firstCue). The board is only a box here (.at-board: it keeps the
   layout the kit gives it, answer-types.css); flow keeps the box of the element it wraps (the picture), contents leaves no box (a set of options). */
function board(kids, flow) {
  const b = h('div', { class: 'cc-board at-board' + (flow === 'contents' ? ' at-board-c' : ''), 'data-context': 'practice' }, kids);
  return b;
}
function startCue(at) {   // the first-time cue on every picture board at holds: CC firstCue (practice), stopped by the first touch
  const CC = root.ContentCanvas, pics = [...at.querySelectorAll('.at-board.at-pic')].filter((b) => b.querySelector('[data-cc-target]'));
  if (!CC || !CC.firstCue || !pics.length) return null;
  const run = pics.map((b) => { try { return CC.firstCue(b); } catch (e) { return null; } }).filter(Boolean);
  return { stop() { run.forEach((r) => r.stop()); } };
}

const API = {
  mount(host, spec, options) {
    const t = Object.assign({}, spec, spec.type === 'single.picture' ? { type: 'single', imgOpts: true } : spec.type === 'multi.picture' ? { type: 'multi', imgOpts: true } : {});   // a copy: no type writes into the caller's spec
    if (!options || options.warn !== false) { const w = validate(t); if (w.length && root.console) console.warn('AnswerTypes ' + spec.type + ': ' + w.join('; ')); }
    return mount(host, t, options);
  },
  types: () => Object.keys(TYPES),
  has: (id) => !!TYPES[id],
  limits: LIMITS,
  validate: (spec) => validate(spec.type === 'single.picture' || spec.type === 'multi.picture' ? Object.assign({}, spec, { type: spec.type.split('.')[0], imgOpts: true }) : spec),
  schema: (id) => {
    if (!TYPES[id]) return null;
    const base = id.split('.')[0], pic = /\.picture$/.test(id);
    const lim = { question: LIMITS.question };
    if (['single', 'multi', 'truefalse'].indexOf(base) >= 0) lim[pic ? 'pictureTile' : 'option'] = LIMITS[pic ? 'pictureTile' : 'option'];
    if (base === 'match') lim.match = LIMITS.match;
    if (base === 'blank' || base === 'numeric') lim.typed = LIMITS.typed;
    if (base !== 'match') lim.figure = LIMITS.figure;
    return Object.assign({ id, limits: lim }, TYPES[id].meta);
  },
  example: (id) => TYPES[id] && JSON.parse(JSON.stringify(TYPES[id].meta.example)),
  _register: register,
  board,   // the practice board a picture or a set of options sits on (Content Canvas paints what is on it)
  cue: startCue,   // the first-time cue on the picture boards an element holds (Content Canvas firstCue, practice)
  follow: (el) => followTheme(el.parentNode || el, el, 'auto'),   // lets a page's static samples follow the host's light/dark like a mounted component
  _util: { h, cls, norm, cleanSvg, icons: { kb: ICON_KB, mic: ICON_MIC } },   // shared by the type files (types-*.js)
};
root.AnswerTypes = API;
})(typeof window !== 'undefined' ? window : globalThis);
