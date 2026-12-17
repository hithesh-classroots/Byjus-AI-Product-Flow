/* Answer types: sliders and the shading grid (load after answer-types.js).
   Ported from the Practice Room quiz template's interactive block (ixSliderOn / ixGridOn), parameterized.

     slider.numline   drag a marker along a number line to a value
     slider.height    slide a trapezoid's height until its area is the target
     slider.top       slide the top side's length
     slider.ruler     slide a ruler along a side to measure it
     slider.estimate  guess an area on a unit grid, right within a tolerance
     slider           the generic id: takes `kind` (numline | height | top | ruler | estimate)
     grid             shade squares on a grid to show an area

   Common slider spec: { q, kind, min, max, step, start, target, tol, unit, read, why | ok/no, hints }
     height   a, b       the trapezoid's parallel sides (default 5 and 11)
     top      b          the bottom side that stays fixed (default 10)
     ruler    side       the name drawn on the measured side (default 'b'); target is its length
     estimate a, b, h    the trapezoid drawn on the unit grid (default 4, 8, 4); target is its area
     numline  tickEvery, labelEvery   spacing of ticks and numbers (default max-min over 10 and over 5)
     read     the live read-out, with {v} {unit} {area} filled in
   Grid spec: { q, target, cols: 10, rows: 6, sq: 1, unit, why | ok/no, hints }  (target = how many squares make the area)
   `ok` / `no` (the bank's field names) are accepted in place of why:{ok,no}. */
(function () {
'use strict';
const AT = window.AnswerTypes;
if (!AT || !AT._register) throw new Error('types-slide.js: load answer-types.js first');

/* ---------- local helpers ---------- */
const { h, cls, norm, cleanSvg } = AT._util;   // the engine's helpers, shared
const fmt = (n) => String(Math.round(n * 1e6) / 1e6);
const num = (v, d) => (v == null || v === '' || isNaN(Number(v)) ? d : Number(v));

/* the template's colours */
const V = 'var(--at-v-base)', VB = 'var(--at-v-fill)', G = 'var(--at-g-base)', GI = 'var(--at-g-text)', R = 'var(--at-r-base)', RI = 'var(--at-r-text)', N = 'var(--at-line2)', INK = 'var(--at-body)';
const KINDS = ['numline', 'height', 'top', 'ruler', 'estimate'];
const kindOf = (s) => s.kind || (String(s.type).split('.')[1]) || 'numline';

/* the bank writes ok / no; the engine reads why:{ok,no}. Fill it in once, never overwrite a given why. */
function ensureWhy(spec) { if (!spec.why && (spec.ok || spec.no)) spec.why = { ok: spec.ok || spec.no, no: spec.no || spec.ok }; }
function warn(ctx, msg) { if (ctx.o.warn !== false && window.console) console.warn('AnswerTypes ' + ctx.spec.type + ': ' + msg); }

/* keep a set of keyed svg/html elements in step with a list: create on first sight, update in place, drop when gone */
function sync(layer, map, items, make, apply) {
  const seen = {};
  items.forEach((it) => { let e = map[it.key]; if (!e) { e = map[it.key] = make(it); layer.appendChild(e); } apply(e, it); seen[it.key] = 1; });
  for (const k in map) if (!seen[k]) { map[k].remove(); delete map[k]; }
}

/* ---------- the figure for each slider kind: polygons, lines, marks, texts on a 320 x 200 board ---------- */
function model(spec, kind, v, done, reveal, right) {
  const mk = done ? (right ? G : R) : V, unit = spec.unit == null ? (kind === 'numline' ? '' : 'cm') : spec.unit;
  const m = { grid: [], polys: [], lines: [], marks: [], texts: [], read: '' };
  const sub = (t, extra) => t.replace(/\{v\}/g, fmt(v)).replace(/\{unit\}/g, unit).replace(/\{area\}/g, extra == null ? '' : fmt(extra));
  const min = num(spec.min, 0), max = num(spec.max, 50);
  if (kind === 'numline') {
    const span = (max - min) || 1, X = (n) => 20 + (n - min) / span * 280;
    const te = num(spec.tickEvery, span / 10), le = num(spec.labelEvery, span / 5);
    m.lines.push({ key: 'ax', x1: 20, y1: 110, x2: 300, y2: 110, stroke: 'var(--at-muted)', sw: 3, dash: 'none' });
    const nt = Math.round(span / te); for (let k = 0; k <= nt; k++) m.lines.push({ key: 'tk' + k, x1: X(min + k * te), y1: k % 2 ? 104 : 100, x2: X(min + k * te), y2: k % 2 ? 116 : 120, stroke: 'var(--at-muted)', sw: 2, dash: 'none' });
    const nl = Math.round(span / le); for (let k = 0; k <= nl; k++) m.texts.push({ key: 'tx' + k, x: X(min + k * le), y: 140, t: fmt(min + k * le), fs: 14, fill: INK });
    m.marks.push({ key: 'm', x: X(v), y: 110, fill: mk });
    if (reveal && !right) m.marks.push({ key: 'mt', x: X(num(spec.target, 0)), y: 110, fill: G });
    m.read = sub(spec.read || 'Area = {v}');
  } else if (kind === 'height') {
    const a = num(spec.a, 5), b = num(spec.b, 11), yb = 170, py = Math.min(12, 120 / (max || 1)), sx = Math.min(20, 260 / b), yt = yb - v * py;
    const ta = 160 - a * sx / 2, tb = 160 + a * sx / 2, bl = 160 - b * sx / 2, br = 160 + b * sx / 2;
    m.polys.push({ key: 'p', pts: ta + ',' + yt + ' ' + tb + ',' + yt + ' ' + br + ',' + yb + ' ' + bl + ',' + yb, fill: VB, stroke: V, sw: 3 });
    m.lines.push({ key: 'h', x1: ta, y1: yt, x2: ta, y2: yb, stroke: mk, sw: 3, dash: '7 6' });
    m.texts.push({ key: 'a', x: 160, y: yt - 14, t: 'a = ' + fmt(a) + ' ' + unit, fs: 14, fill: INK }, { key: 'b', x: 160, y: 188, t: 'b = ' + fmt(b) + ' ' + unit, fs: 14, fill: INK }, { key: 'hh', x: ta - 14, y: (yt + yb) / 2, t: 'h', fs: 16, fill: mk });
    m.read = sub(spec.read || 'h = {v} {unit}  ·  Area = {area} {unit}²', (a + b) / 2 * v);
  } else if (kind === 'top') {
    const b = num(spec.b, 10), pu = 240 / Math.max(b, max), w = v * pu, x1 = 160 - w / 2, x2 = 160 + w / 2, bl = 160 - b * pu / 2, br = 160 + b * pu / 2;
    m.polys.push({ key: 'p', pts: x1 + ',50 ' + x2 + ',50 ' + br + ',160 ' + bl + ',160', fill: VB, stroke: V, sw: 3 });
    m.lines.push({ key: 't', x1, y1: 50, x2, y2: 50, stroke: mk, sw: 6, dash: 'none' });
    m.texts.push({ key: 'tt', x: 160, y: 32, t: fmt(v) + ' ' + unit, fs: 15, fill: mk }, { key: 'bb', x: 160, y: 180, t: fmt(b) + ' ' + unit, fs: 14, fill: INK });
    m.read = sub(spec.read || 'Top side = {v} {unit}');
  } else if (kind === 'ruler') {
    const len = num(spec.target, 8), px = Math.min(30, 300 / (max || 1)), W = len * px, end = 40 + v * px, side = spec.side || 'b';
    m.polys.push({ key: 'p', pts: (40 + W * .25) + ',50 ' + (40 + W * .75) + ',50 ' + (40 + W) + ',120 40,120', fill: 'var(--at-surface)', stroke: 'var(--at-faint)', sw: 3 });
    m.lines.push({ key: 'b', x1: 40, y1: 120, x2: 40 + W, y2: 120, stroke: V, sw: 5, dash: 'none' }, { key: 'r', x1: 40, y1: 150, x2: Math.max(41, end), y2: 150, stroke: 'var(--at-y-fill2)', sw: 22, dash: 'none' });
    const stride = Math.max(1, Math.ceil(22 / px));
    for (let k = 0; k <= Math.floor(v); k++) {
      m.lines.push({ key: 'rk' + k, x1: 40 + k * px, y1: 140, x2: 40 + k * px, y2: 150, stroke: 'var(--at-y-text)', sw: 2, dash: 'none' });
      if (k % stride === 0) m.texts.push({ key: 'rt' + k, x: 40 + k * px, y: 174, t: String(k), fs: 12, fill: 'var(--at-y-text)' });
    }
    m.texts.push({ key: 'bl', x: 40 + W / 2, y: 104, t: side, fs: 16, fill: V });
    m.read = sub(spec.read || 'Ruler reads {v} {unit}');
  } else {   // estimate: a trapezoid over a grid of unit squares
    const a = num(spec.a, 4), b = num(spec.b, 8), hh = num(spec.h, 4), s = Math.min(20, 300 / b, 190 / hh);
    const x0 = s * Math.round((320 - b * s) / 2 / s), yb = s * Math.min(Math.floor(200 / s), Math.max(8, Math.ceil(hh))), yt = yb - hh * s, off = (b - a) / 2 * s;
    for (let k = 0; k * s <= 320.01; k++) m.grid.push({ key: 'gx' + k, x1: k * s, y1: 0, x2: k * s, y2: 200 });
    for (let k = 0; k * s <= 200.01; k++) m.grid.push({ key: 'gy' + k, x1: 0, y1: k * s, x2: 320, y2: k * s });
    m.polys.push({ key: 'p', pts: (x0 + off) + ',' + yt + ' ' + (x0 + off + a * s) + ',' + yt + ' ' + (x0 + b * s) + ',' + yb + ' ' + x0 + ',' + yb, fill: 'color-mix(in srgb,var(--at-v-base) 18%,transparent)', stroke: V, sw: 3 });
    m.read = sub(spec.read || 'My guess: {v} {unit}²');
  }
  return m;
}

/* ---------- slider ---------- */
const sliderDef = {
  family: 'slide',
  answered: (s, S) => S.val !== '' && S.val != null,
  right: (s, S) => Math.abs(Number(S.val) - num(s.target, 0)) <= num(s.tol, 0) + 1e-9,
  response: (s, S) => (S.val === '' ? null : Number(S.val)),
  build(ctx) {
    const { spec, S } = ctx, kind = kindOf(spec);
    if (KINDS.indexOf(kind) < 0) throw new Error('AnswerTypes slider: kind must be one of ' + KINDS.join(', '));
    ensureWhy(spec);
    const min = num(spec.min, 0), max = num(spec.max, 50), step = num(spec.step, 1), start = num(spec.start, min), target = num(spec.target, 0);
    if (min >= max) warn(ctx, 'min must be below max');
    if (target < min || target > max) warn(ctx, 'target ' + target + ' is outside ' + min + ' to ' + max);
    else if (Math.abs((target - min) / step - Math.round((target - min) / step)) > 1e-9) warn(ctx, 'target ' + target + ' cannot be reached with step ' + step);

    const box = h('div', { class: 'at-sl-fig' });
    const svg = h('svg', { viewBox: '0 0 320 200' });
    const gGrid = h('g'), gPoly = h('g'), gLine = h('g'), gMark = h('g'); [gGrid, gPoly, gLine, gMark].forEach((g) => svg.appendChild(g));
    const tl = h('div', { class: 'at-sl-texts' });
    box.appendChild(svg); box.appendChild(tl);
    const input = h('input', { type: 'range', class: 'at-sl-range', min, max, step, value: start, 'aria-label': spec.ariaLabel || 'Slider' });
    input.addEventListener('input', () => { if (S.submitted) return; S.val = input.value; ctx.refresh(); });
    const read = h('span', { class: 'at-sl-read' });
    ctx.col.appendChild(h('div', { class: 'at-sl at-sl-' + kind }, [box, h('div', { class: 'at-sl-ctl' }, [input, read])]));
    const E = { grid: {}, poly: {}, line: {}, mark: {}, text: {} };
    return { update() {
      const done = S.submitted, reveal = ctx.reveal(), right = done && !!S.correct;
      const v = S.val === '' || S.val == null ? start : Number(S.val);
      if (input.value !== String(v)) input.value = v;
      input.disabled = done;
      const m = model(spec, kind, v, done, reveal, right);
      sync(gGrid, E.grid, m.grid, () => h('line', { stroke: 'var(--at-line)', 'stroke-width': 1 }), (e, g) => { e.setAttribute('x1', g.x1); e.setAttribute('y1', g.y1); e.setAttribute('x2', g.x2); e.setAttribute('y2', g.y2); });
      sync(gPoly, E.poly, m.polys, () => h('polygon', { class: 'at-sl-poly', 'stroke-linejoin': 'round' }), (e, p) => { e.setAttribute('points', p.pts); e.setAttribute('fill', p.fill); e.setAttribute('stroke', p.stroke); e.setAttribute('stroke-width', p.sw); });
      sync(gLine, E.line, m.lines, () => h('line', { class: 'at-sl-line', 'stroke-linecap': 'round' }), (e, l) => { e.setAttribute('x1', l.x1); e.setAttribute('y1', l.y1); e.setAttribute('x2', l.x2); e.setAttribute('y2', l.y2); e.setAttribute('stroke', l.stroke); e.setAttribute('stroke-width', l.sw); e.setAttribute('stroke-dasharray', l.dash); });
      sync(gMark, E.mark, m.marks, () => h('circle', { class: 'at-sl-mark', r: 10, stroke: 'var(--at-surface)', 'stroke-width': 3 }), (e, k) => { e.setAttribute('cx', k.x); e.setAttribute('cy', k.y); e.setAttribute('fill', k.fill); });
      sync(tl, E.text, m.texts, () => h('div', { class: 'at-sl-t' }), (e, t) => { e.textContent = t.t; e.style.left = (t.x / 320 * 100).toFixed(2) + '%'; e.style.top = (t.y / 200 * 100).toFixed(2) + '%'; e.style.fontSize = t.fs + 'px'; e.style.color = t.fill; });
      read.textContent = m.read; read.style.color = done ? (right ? GI : RI) : INK;
    } };
  },
};

/* ---------- grid: shade squares ---------- */
const gridDef = {
  family: 'slide',
  answered: (s, S) => S.picks.length > 0,
  right: (s, S) => S.picks.length === num(s.target, 0),
  response: (s, S) => S.picks.slice().sort((a, b) => a - b),
  build(ctx) {
    const { spec, S } = ctx; ensureWhy(spec);
    const cols = Math.max(1, Math.round(num(spec.cols, 10))), rows = Math.max(1, Math.round(num(spec.rows, 6))), target = num(spec.target, 0), sq = num(spec.sq, 1);
    if (target > cols * rows) warn(ctx, 'target ' + target + ' is more than the ' + cols * rows + ' squares on the grid');
    const cell = Math.min(28, Math.floor((400 - 3 * (cols - 1)) / cols)), unit = spec.unit || '';
    const grid = h('div', { class: 'at-sl-grid', style: 'grid-template-columns:repeat(' + cols + ',minmax(0,' + cell + 'px));grid-auto-rows:auto;justify-content:center;width:100%' });
    const cells = [];
    for (let i = 0; i < cols * rows; i++) {
      const c = h('button', { type: 'button', class: 'at-sl-cell', 'aria-label': 'Square ' + (i + 1), 'aria-pressed': 'false',
        onclick: () => { if (S.submitted) return; const at = S.picks.indexOf(i); if (at >= 0) S.picks.splice(at, 1); else S.picks.push(i); ctx.refresh(); } });
      cells.push(c); grid.appendChild(c);
    }
    const read = h('span', { class: 'at-sl-read' });
    ctx.col.appendChild(h('div', { class: 'at-sl at-sl-grids' }, [grid, read]));
    /* P5 (Hithesh, 20 Nov, DL-tappable): hover darkens a square on a mouse only; pressed darkens it as the finger lands; the colour ripples from there */
    const cellOf = (e) => { const c = e.target && e.target.closest && e.target.closest('.at-sl-cell'); return c && grid.contains(c) ? c : null; };
    grid.addEventListener('pointerover', (e) => { const c = cellOf(e); if (c && e.pointerType === 'mouse') c.classList.add('hov'); });
    grid.addEventListener('pointerout', (e) => { const c = cellOf(e); if (c) { c.classList.remove('hov'); c.classList.remove('press'); } });
    grid.addEventListener('pointerdown', (e) => { const c = cellOf(e); if (!c || c.disabled) return; c.classList.add('press');
      const r = c.getBoundingClientRect(), pc = (v, a, w) => Math.max(0, Math.min(100, (v - a) / (w || 1) * 100)).toFixed(1) + '%'; c.classList.add('at-aim'); c.style.setProperty('--rx', pc(e.clientX, r.left, r.width)); c.style.setProperty('--ry', pc(e.clientY, r.top, r.height)); void getComputedStyle(c, '::before').clipPath; c.classList.remove('at-aim'); });   // the ripple's centre jumps to the finger
    ['pointerup', 'pointercancel'].forEach((n) => grid.addEventListener(n, () => cells.forEach((c) => c.classList.remove('press'))));
    return { update() {
      const done = S.submitted, right = done && !!S.correct, n = S.picks.length;
      cells.forEach((c, i) => { const on = S.picks.indexOf(i) >= 0;
        c.style.background = on && done ? (right ? G : 'var(--at-r-base)') : ''; c.style.boxShadow = done ? 'inset 0 0 0 1px ' + (on ? 'transparent' : N) : '';   // before Check the rest cue, hover, pressed and the ripple are drawn by types-slide.css (P5)
        c.setAttribute('aria-pressed', on ? 'true' : 'false'); c.disabled = done; c.classList.toggle('bad', !!(done && on && !right)); c.classList.toggle('ok', !!(done && on && right)); c.classList.toggle('show', !!(done && !right && ctx.reveal() && i < target)); });   // Answer shown: the count of squares, dashed green
      read.textContent = (spec.read ? spec.read.replace(/\{n\}/g, n).replace(/\{area\}/g, fmt(n * sq)).replace(/\{unit\}/g, unit) : 'Shaded: ' + n + (n === 1 ? ' square' : ' squares') + (sq !== 1 || unit ? ' · ' + fmt(n * sq) + ' ' + unit : ''));
      read.style.color = done ? (right ? GI : RI) : INK;
      read.style.display = spec.tally || spec.read ? '' : 'none';   // 1.1.3: a running count only when the question is not asking for the count (spec.tally)
    } };
  },
};

/* ---------- registry ---------- */
const NEEDS = ['q', 'min', 'max', 'step', 'start', 'target'];
const OPT = ['tol', 'unit', 'read', 'why', 'hints', 'fig'];
const EXS = {
  numline: { type: 'slider', kind: 'numline', q: 'a = 4, b = 6, h = 5. Drag the marker to the trapezoid’s area.', min: 0, max: 50, step: 1, start: 0, target: 25, tol: 0, why: { ok: '½ × (4 + 6) × 5 = 25', no: '½ × (4 + 6) × 5 = 25' } },
  height: { type: 'slider', kind: 'height', q: 'a = 5 cm, b = 11 cm. Slide the height until the area is 40 cm².', a: 5, b: 11, unit: 'cm', min: 1, max: 10, step: 0.5, start: 2, target: 5, tol: 0, why: { ok: '½ × 16 × 5 = 40 cm²', no: '½ × (5 + 11) × h = 40, so h = 5 cm.' } },
  top: { type: 'slider', kind: 'top', q: 'Slide until the top side is 3 cm long.', b: 10, unit: 'cm', min: 1, max: 9, step: 0.5, start: 6, target: 3, tol: 0, why: { ok: 'Top side: 3 cm.', no: 'The top side should be 3 cm.' } },
  ruler: { type: 'slider', kind: 'ruler', q: 'Slide the ruler to measure side b.', side: 'b', unit: 'cm', min: 0, max: 10, step: 0.5, start: 0, target: 8, tol: 0, why: { ok: 'Side b is 8 cm.', no: 'Side b is 8 cm long: read the mark at its right end.' } },
  estimate: { type: 'slider', kind: 'estimate', q: 'Before you work it out, guess the area. One square is 1 cm².', a: 4, b: 8, h: 4, unit: 'cm', min: 0, max: 60, step: 1, start: 0, target: 24, tol: 5, why: { ok: 'Good guess! The area is 24 cm².', no: 'The area is 24 cm²: ½ × (4 + 8) × 4.' } },
};
const LABELS = { numline: 'Slider: number line', height: 'Slider: trapezoid height', top: 'Slider: top side', ruler: 'Slider: ruler', estimate: 'Slider: estimate an area' };
const EXTRA = { numline: ['tickEvery', 'labelEvery'], height: ['a', 'b'], top: ['b'], ruler: ['side'], estimate: ['a', 'b', 'h'] };
const share = (id) => Object.assign({}, sliderDef);

/* limits, measured in the browser (see the report): filled in below */
const LIM = {
  track: { track: 400, board: '400 x 250', note: 'Measured: the slider track is 400px wide (or its column if narrower) and the board above it is 400 x 250px (a 320 x 200 viewBox, 1.25px per unit). The number line axis runs 280 of 320 units (350px), so keep (max - min) / step at 100 or fewer to leave one step at least 3.5px.' },
  numline: { ticks: 11, labels: 6, labelChars: 7, labelGap: 70, note: 'Measured: eleven ticks and six numbers (70px apart). A number is about 8px a character at 14px bold, so up to 7 characters (56px, as in 1000000) still clear their neighbours; longer ones touch. Set tickEvery / labelEvery to change the spacing.' },
  ruler: { px: 30, maxLen: 10, note: 'Measured: the ruler draws 30px a unit up to max 10 (its end then sits at 340 of 320 units, a little past the board, as in the template). A larger max shrinks the scale to 300 / max (max 20 gives 15px) and numbers are then shown every 2nd unit; ticks stay every unit.' },
  estimate: { cell: 20, maxB: 16, maxH: 10, note: 'Measured: one grid square is 20px (25px on screen) up to b = 16 and h = 10 (b = 16, h = 10 gives 18.75 units and a shape touching the top of the board); a wider or taller shape shrinks the whole grid (b = 30 gives 10-unit squares). Keep a <= b.' },
  grid: { cols: 13, rows: 12, cell: 28, note: 'Measured: squares are 28px with a 3px gap. 10 columns are 307px wide, 13 fill the 400px column at full size; 20 columns shrink the squares to 17px, too small to tap well, so keep to 16 columns or fewer. 12 rows are 369px tall; target must not exceed cols x rows.' },
};

AT._register('slider', Object.assign({}, sliderDef), { label: 'Slider (generic: set kind)', family: 'slide', needs: NEEDS.concat('kind'), optional: OPT.concat('a', 'b', 'h', 'side', 'tickEvery', 'labelEvery'), example: EXS.numline, limits: { slider: LIM.track } });
KINDS.forEach((k) => AT._register('slider.' + k, share(k), { label: LABELS[k], family: 'slide', needs: NEEDS, optional: OPT.concat(EXTRA[k]), example: EXS[k], limits: Object.assign({ slider: LIM.track }, LIM[k] ? { [k]: LIM[k] } : {}) }));
AT._register('grid', gridDef, { label: 'Shade squares on a grid', family: 'slide', needs: ['q', 'target'], optional: ['cols', 'rows', 'sq', 'unit', 'read', 'why', 'hints', 'fig'],
  /* the example keeps to DL-tappable's most (24 tappable things; 12 parts of one whole): a 4 × 3 grid, 12 squares (Hithesh, 21 Nov; it was the 10 × 6 default, 60 squares) */
  example: { type: 'grid', q: 'Shade 3/4 of the grid.', cols: 4, rows: 3, target: 9, why: { ok: '3/4 of 12 squares: 12 ÷ 4 = 3, and 3 × 3 = 9 squares.', no: '3/4 of 12 squares: 12 ÷ 4 = 3, and 3 × 3 = 9 squares.' } },
  limits: { grid: LIM.grid } });

/* 1.1.3 (Hithesh, 20 Nov): sizes and limits on the picture; validate() warns (AT.limits.onPicture is set by types-figure.js) */
const origValidateGrid = AT.validate;
AT.validate = (spec) => {
  const w = origValidateGrid(spec) || []; if (!spec || spec.type !== 'grid') return w;
  const OP = AT.limits.onPicture || { part: 28, things: 24 }, cols = Math.max(1, Math.round(num(spec.cols, 10))), rows = Math.max(1, Math.round(num(spec.rows, 6))), n = cols * rows, cell = Math.min(28, Math.floor((400 - 3 * (cols - 1)) / cols));
  if (n > OP.things) w.push(n + ' squares to tap; at most ' + OP.things + ' tappable things in one picture (1.1.3)');
  if (cell < OP.part) w.push('the squares are ' + cell + 'px; a part needs ' + OP.part + 'px on its shorter side (13 columns or fewer)');
  if (num(spec.target, 0) > n) w.push('target ' + spec.target + ' is more than the ' + n + ' squares');
  if (spec.tally && /how many|count/i.test(spec.q || '')) w.push('tally: the question asks for the count, so no running count shows (1.1.3)');
  return w;
};
})();
