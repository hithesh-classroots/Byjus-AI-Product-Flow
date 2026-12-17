// A question's own built-in picture, drawn by Content Canvas (phase E, 3 Dec 2026: one design system, nothing drawn twice).
// The built-in formats an item may write its picture in (kit entry DL-figure-formats: "A built-in shape"; the number line,
// MO-01's older scene) are read here as values for Content Canvas components; Books draws none of them itself. The step
// actions answered so far change the values (a split, a shade, a highlight, a jump, a mark), and the component is drawn at
// rest with them. Shared by the Review Room's player (practice-bank-player2.js) and the agents' renderer (render.mjs), so a
// checker sees what a child sees.
//   shapes       {shape: circle|square|rectangle|strip, parts, shaded: n | [n per shape], count}
//                split {parts} · shade {count, shape?} · highlight {count, shape?}     -> fraction · circle / fraction · bar, one per shape
//   number_line  {from, to, divisions}                                                 -> number-line · point, a parts line (split)
//                jump {from, to, label?} · mark {at, label?}                              -> its trails (labelled where they land) and marks
// The older scenes of Visual models (4b), still read on items made before `vm` figures (3 Dec 2026: these too, from practice-models.js):
//   bar          MO-02 bar of wholes {wholes, unit, total}                              -> fraction · bar, its wholes in a row (lay: row)
//                cut {n} · colour {count|pieces, text, color?} · fit {size, count, text}  -> its parts, shaded (hues), spans, fits; heads and ends
//   area         MO-03 area square {side}                                               -> figure · cut-shape, a square cut across and down
//                rows {n} · cols {n} · shade {rows|cols, color?} · unitrow {row}           -> its cuts, tints (the later one hatched), sides
//   barmodel     MO-04 bar model {bars: [{name, len, text, hidden?}]}                    -> tape · part-whole (one bar) / comparison (2 to 6)
//                split {bar, n} · shade {bar, parts|count, color?} · put · brace · show    -> its bars' parts, shading, values and braces
// A part a child can tap carries data-sel (a bar's pieces 0.., the square's cells row * cols + col with data-row and data-col, a bar
// model's parts "bar:part"), which the tap_model input (Answer types (4a)) selects. QPictures.parts(figure, actions) gives the same
// picture with its parts' boxes, for the tap_model answer type's own picture (types-tap.js).
// A label, line, fill, arrow or math action (the written working) is drawn over the picture in the frame the player always
// used for it (360 wide), by the player's own drawing (PBDraw): the component sits in that frame where the old drawing sat.
//   QPictures.has(kind) · QPictures.svg(figure, actions, freshFrom) -> '<svg class="fig">…</svg>'
// A figure Content Canvas refuses (its limits) throws, with the component's own reason: the item fails its picture check.
(function (root) {
'use strict';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const WORKING = new Set(['label', 'line', 'fill', 'arrow', 'math']);

/* a component drawn at rest: Content Canvas draws synchronously, so its markup is read straight back. `crop` frames it to what it
   drew (a fraction's own frame leaves room for its moves and its label; a still picture needs none), measured once off screen */
function cc(config, crop, read) {
  const CC = root.ContentCanvas;
  if (!CC || !CC.createComponent) throw new Error('Content Canvas is not loaded (content-canvas/canvas.js)');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-10000px;top:0;width:400px;visibility:hidden';
  (document.querySelector('.cc-theme') || document.body).append(box);
  try {
    CC.createComponent(box, config);
    const svg = box.querySelector('svg');
    if (!svg) throw new Error(config.type + ' · ' + config.variant + ' drew nothing');
    if (crop) { const b = svg.getBBox(), p = 2; if (b.width && b.height) svg.setAttribute('viewBox', [b.x - p, b.y - p, b.width + 2 * p, b.height + 2 * p].map(v => +v.toFixed(2)).join(' ')); }
    if (read) read(svg);
    return svg;
  } finally { box.remove(); }
}
/* one component placed in the picture's frame: its own svg, at (x, y), w wide, keeping its view box */
function place(svg, x, y, w) {
  const vb = (svg.getAttribute('viewBox') || '0 0 100 100').split(/[\s,]+/).map(Number), h = w * vb[3] / vb[2];
  svg.removeAttribute('style'); svg.removeAttribute('width'); svg.removeAttribute('height');
  ['x', 'y', 'width', 'height'].forEach((k, i) => svg.setAttribute(k, +[x, y, w, h][i].toFixed(2)));
  return { markup: svg.outerHTML, h };
}
/* a component placed by its own coordinates, so a written-working overlay drawn in the old frame still lines up: Content Canvas's point
   (x, y) lands at (ox + k x, oy + k y) of the picture's frame, whatever view box the component chose */
function placeAt(svg, ox, oy, k) {
  const vb = (svg.getAttribute('viewBox') || '0 0 440 280').split(/[\s,]+/).map(Number);
  svg.removeAttribute('style'); svg.removeAttribute('width'); svg.removeAttribute('height');
  ['x', 'y', 'width', 'height'].forEach((a, i) => svg.setAttribute(a, +[ox + vb[0] * k, oy + vb[1] * k, vb[2] * k, vb[3] * k][i].toFixed(2)));
  return svg.outerHTML;
}
/* the parts a child taps: each cell given its key (data-sel, and data-row / data-col on the square), and its box kept, in the frame's own
   coordinates, for the tap_model answer type (QPictures.parts) */
function tapParts(svg, keyOf, geo, ox, oy, k) {
  svg.querySelectorAll('[data-cc-part=cell]').forEach(c => { const b = c.getBBox(), key = keyOf(c, b); if (!key) return;
    c.setAttribute('data-sel', key.sel); if (key.row != null) { c.setAttribute('data-row', key.row); c.setAttribute('data-col', key.col); }
    if (geo) geo.push({ ...key, x: +(ox + b.x * k).toFixed(2), y: +(oy + b.y * k).toFixed(2), w: +(b.width * k).toFixed(2), h: +(b.height * k).toFixed(2) }); });
}
/* a colour an older scene names, as one of Content Canvas's tints (its hues); a colour not named there keeps the shading's own colour */
const HUE = { red: 'pink', pink: 'pink', yellow: 'gold', orange: 'gold', gold: 'gold', blue: 'azure', azure: 'azure', green: 'teal', teal: 'teal', purple: 'grape', grape: 'grape' };
const hueOf = c => (c && HUE[c]) || '';
const frac = v => { const m = String(v).trim().match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/); return m ? (+(m[1] || 0)) + m[2] / m[3] : +v; };
/* the written working, where the player's own drawing (PBDraw) is not loaded: a label or a line, as the player draws them */
const ownWork = a => a.do === 'label' ? `<text x="${+a.x || 0}" y="${+a.y || 0}" font-size="${+a.size || 13}" text-anchor="${a.anchor === 'start' || a.anchor === 'end' ? a.anchor : 'middle'}" font-weight="700" style="fill:var(--cc-text)">${esc(a.text)}</text>`
  : a.do === 'line' ? `<line x1="${+a.x1 || 0}" y1="${+a.y1 || 0}" x2="${+a.x2 || 0}" y2="${+a.y2 || 0}" stroke-width="${+a.width || 2.5}" style="stroke:var(--cc-ink)"/>` : '';
const working = (acts, freshFrom) => acts.map((a, i) => WORKING.has(a.do) ? `<g${i >= freshFrom ? ' class="enter"' : ''}>${(root.PBDraw || ownWork)(a)}</g>` : '').join('');
const frame = (w, h, inner, fresh) => `<svg viewBox="0 0 ${w} ${+h.toFixed(1)}" class="fig" xmlns="http://www.w3.org/2000/svg"><g${fresh ? ' class="enter"' : ''}>${inner}</g></svg>`;

/* shapes: the same reading of the actions as before (shading fills shape by shape, left to right; a split keeps the shaded share) */
function shapes(f, acts, freshFrom) {
  const n = Math.max(1, +f.count || 1); let parts = Math.max(1, +f.parts || 1);
  const sh = Array.from({ length: n }, (_, i) => Array.isArray(f.shaded) ? +f.shaded[i] || 0 : 0);
  if (!Array.isArray(f.shaded)) { let left = +f.shaded || 0; for (let i = 0; i < n && left > 0; i++) { sh[i] = Math.min(parts, left); left -= sh[i]; } }
  const glow = Array(n).fill(0); let fresh = false;
  const spread = (arr, k, cap, at) => { if (at != null) { arr[at] = Math.min(cap, arr[at] + k); return; } for (let i = 0; i < n && k > 0; i++) { const add = Math.min(cap - arr[i], k); arr[i] += add; k -= add; } };
  acts.forEach((a, i) => { if (i >= freshFrom && !WORKING.has(a.do)) fresh = true;
    if (a.do === 'split') { const m = Math.max(1, Math.round((+a.parts || parts) / parts)); for (let j = 0; j < n; j++) sh[j] *= m; parts = +a.parts || parts; }
    else if (a.do === 'shade') spread(sh, +a.count || 0, parts, a.shape != null ? +a.shape : null);
    else if (a.do === 'highlight') spread(glow, +a.count || 0, parts, a.shape != null ? +a.shape : null); });
  const circle = f.shape === 'circle', W = circle ? 96 : f.shape === 'strip' ? Math.min(320, 320 / Math.min(n, 2)) : f.shape === 'square' ? 96 : 140;
  const per = Math.max(1, Math.floor(340 / (W + 16)));
  let inner = '', bottom = 0;
  for (let i = 0; i < n; i++) {
    /* the parts shaded and the parts lit: a lit part is drawn in gold (the kit's highlight), a shaded one in the whole's own colour */
    const on = [], hues = [];
    for (let k = 0; k < parts; k++) { const lit = k < glow[i], sd = k < sh[i]; if (lit || sd) on.push(k); hues.push(lit ? 'gold' : ''); }
    const values = { numerator: on.length, denominator: parts, shaded: on, count: false, unshaded: 'empty' };
    if (glow[i]) values.hues = hues;
    let svg;
    if (circle && parts === 1) svg = cc({ type: 'fraction', variant: 'circle', values: { numerator: on.length ? 2 : 0, denominator: 2, whole: true, count: false, unshaded: 'empty', ...(glow[i] ? { hue: 'gold' } : {}) } }, true);
    else if (circle || f.shape === 'strip') svg = cc({ type: 'fraction', variant: circle ? 'circle' : 'bar', values }, true);
    else {   /* a rectangle (140 x 84) or a square (96 x 96) cut into columns: a fraction · shape, its outline and pieces given */
      const w = W, h = f.shape === 'square' ? 96 : 84, cw = w / parts, r = v => +v.toFixed(2);
      svg = cc({ type: 'fraction', variant: 'shape', values: { numerator: on.length, denominator: parts, shaded: on, count: false, ...(glow[i] ? { hues } : {}),
        box: [0, 0, w, h], contour: `M0 0H${w}V${h}H0Z`, pieces: Array.from({ length: parts }, (_, k) => `M${r(k * cw)} 0H${r((k + 1) * cw)}V${h}H${r(k * cw)}Z`),
        lines: Array.from({ length: parts - 1 }, (_, k) => [r((k + 1) * cw), 0, r((k + 1) * cw), h, 1]) } }, true);
    }
    const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number), h = W * vb[3] / vb[2], y = 10 + Math.floor(i / per) * (h + 8);
    inner += place(svg, 10 + (i % per) * (W + 16), y, W).markup; bottom = Math.max(bottom, y + h);
  }
  return frame(360, bottom + 6, inner + working(acts, freshFrom), fresh);
}

/* number_line: a parts line between whole numbers, each whole in `divisions` parts; a jump's trail is labelled where it lands, in
   the line's own parts (PIC.13: 3/4, or 2/4 = 1/2), a mark carries its label above it */
function numberLine(f, acts, freshFrom) {
  const d = Math.max(1, +f.divisions || 1), from = +f.from, to = +f.to;
  const own = v => { const n = Math.round(v * d); if (d === 1) return String(n); const g2 = (a, b) => b ? g2(b, a % b) : a, g = g2(Math.abs(n), d) || 1;
    return g > 1 ? `${n}/${d} = ${d / g === 1 ? n / g : `${n / g}/${d / g}`}` : `${n}/${d}`; };
  const trails = [], marks = [], markLabels = []; let fresh = false;
  acts.forEach((a, i) => {
    if (a.do === 'jump') { trails.push({ from: +a.from, to: +a.to, at: 'to', label: a.label === false ? '' : String(a.label ?? own(+a.to)) }); if (i >= freshFrom) fresh = true; }
    else if (a.do === 'mark') { marks.push(+a.at); markLabels.push(String(a.label ?? a.at)); if (i >= freshFrom) fresh = true; } });
  const svg = cc({ type: 'number-line', variant: 'point', values: { min: from, max: to, value: from, parts: d, split: d > 1, point: false, valueLabel: false, trails, marks, markLabels } });
  /* the line sits where the old drawing's did (x 20 to 340, at y 130 of a 360 x 200 frame), so the written working lines up with it */
  const k = 320 / 380, p = place(svg, 20 - 30 * k, 130 - 150 * k, 440 * k);
  return frame(360, 200, p.markup + working(acts, freshFrom), fresh);
}

/* MO-02 bar of wholes: one bar per whole, side by side, cut into equal pieces; pieces coloured into runs (each run's words under it), or
   a size laid along the bar to count how many fit. Each whole is labelled 1 <unit> over it, 0 and the total under the ends. The bar sits where
   the old drawing's did (x 20 to 340, its top at y 34, or 64 when some step fits a size, so it keeps one place in every frame) */
function bar(f, acts, freshFrom, geo) {
  const n = Math.max(1, +f.wholes || 1), Y = f._fit || acts.some(a => a.do === 'fit') ? 64 : 34;
  let p = 1, fresh = false; const col = {}, spans = [], fits = [];
  acts.forEach((a, i) => { if (i >= freshFrom && !WORKING.has(a.do)) fresh = true;
    if (a.do === 'cut') { p = Math.max(1, +a.n || 1); Object.keys(col).forEach(k => delete col[k]); spans.length = 0; }
    else if (a.do === 'colour') {
      const idx = Array.isArray(a.pieces) ? a.pieces.map(Number).filter(k => k >= 0 && k < n * p) : (() => { const r = []; for (let k = 0; k < n * p && r.length < (+a.count || 0); k++) if (!(k in col)) r.push(k); return r; })();
      idx.forEach(k => { col[k] = hueOf(a.color); });
      if (a.text != null && a.text !== '' && idx.length) spans.push({ from: Math.min(...idx), to: Math.max(...idx), label: String(a.text) });
    } else if (a.do === 'fit' && +a.count > 0) fits.push({ size: frac(a.size), count: +a.count, label: a.text == null ? '' : String(a.text) }); });
  const shaded = Object.keys(col).map(Number).sort((a, b) => a - b), values = { numerator: shaded.length, denominator: p, shaded, count: false, unshaded: 'empty',
    heads: Array(n).fill('1' + (f.unit ? ' ' + f.unit : '')), ends: ['0', f.total == null ? '' : String(f.total)], spans, fits };
  if (n > 1) Object.assign(values, { wholes: n, lay: 'row', joined: true });
  if (shaded.some(k => col[k])) values.hues = Array.from({ length: n * p }, (_, k) => col[k] || '');
  const k = 0.8, ox = 4, oy = Y - 76;
  const svg = cc({ type: 'fraction', variant: 'bar', values }, false, s => tapParts(s, c => ({ sel: c.dataset.i }), geo, ox, oy, k));
  return frame(360, Y + 128, placeAt(svg, ox, oy, k) + working(acts, freshFrom), fresh);
}

/* MO-03 area square: a unit square cut into rows and columns; shading some rows and some columns makes the product the overlap (the
   later shading hatched, so the one under it reads). Past 24 cells the square is a sketch: cut only where the shadings end, its rows and
   columns counted beside it, and a unit row (unitrow) outlined with its cells. Drawn where the old square was (x 90 to 270, y 26 to 206) */
function area(f, acts, freshFrom, geo) {
  let r = 1, c = 1, sr = null, sc = null, unit = null, fresh = false;
  acts.forEach((a, i) => { if (i >= freshFrom && !WORKING.has(a.do)) fresh = true;
    if (a.do === 'rows') { r = Math.max(1, +a.n || 1); sr = null; }
    else if (a.do === 'cols') { c = Math.max(1, +a.n || 1); sc = null; }
    else if (a.do === 'shade' && a.rows != null) sr = { n: Math.min(r, +a.rows || 0), hue: hueOf(a.color) || 'azure', i };
    else if (a.do === 'shade' && a.cols != null) sc = { n: Math.min(c, +a.cols || 0), hue: hueOf(a.color) || 'gold', i };
    else if (a.do === 'unitrow') unit = { row: +a.row || 0 }; });
  const sketch = r * c > 24, cuts = m => Array.from({ length: m - 1 }, (_, j) => +((j + 1) / m).toFixed(4)), side = String(f.side || '1');
  /* the pieces' grid: every row and column, or, in a sketch, only the lines where the shadings end */
  const across = sketch ? (sc && sc.n > 0 && sc.n < c ? [+(sc.n / c).toFixed(4)] : []) : cuts(c), down = sketch ? (sr && sr.n > 0 && sr.n < r ? [+(sr.n / r).toFixed(4)] : []) : cuts(r);
  const gc = across.length + 1, gr = down.length + 1, inCol = x => sketch ? (across.length ? x === 0 : sc.n >= c) : x < sc.n, inRow = y => sketch ? (down.length ? y === 0 : sr.n >= r) : y < sr.n;
  const pieces = test => { const o = []; for (let y = 0; y < gr; y++) for (let x = 0; x < gc; x++) if (test(x, y)) o.push(y * gc + x); return o; };
  const tints = [sr && sr.n > 0 && { at: sr.i, pieces: pieces((x, y) => inRow(y)), hue: sr.hue }, sc && sc.n > 0 && { at: sc.i, pieces: pieces(x => inCol(x)), hue: sc.hue }]
    .filter(Boolean).sort((a, b) => a.at - b.at).map((t, j) => ({ pieces: t.pieces, hue: t.hue, ...(j ? { hatch: true } : {}) }));
  const values = { outline: 'square', across, down, tints, sides: [side, sketch && r > 1 ? r + ' rows' : '', sketch && c > 1 ? c + ' columns' : '', side] };
  const k = 180 / 140, ox = 90 - 150 * k, oy = 26 - 62 * k;
  const svg = cc({ type: 'figure', variant: 'cut-shape', values }, false, s => { if (!sketch) tapParts(s, (el, b) => { const x = Math.floor((b.x + b.width / 2 - 150) / (140 / c)), y = Math.floor((b.y + b.height / 2 - 62) / (140 / r)); return { sel: String(y * c + x), row: String(y), col: String(x) }; }, geo, ox, oy, k); });
  let unitRow = '';
  if (sketch && unit) { const y0 = 26 + unit.row * 180 / r, h = 180 / r;   /* the unit that repeats, one row with its cells */
    unitRow = `<g style="stroke:var(--cc-ink)" fill="none"><rect x="90" y="${+y0.toFixed(2)}" width="180" height="${+h.toFixed(2)}" stroke-width="2.2"/>${Array.from({ length: c - 1 }, (_, x) => `<line x1="${+(90 + (x + 1) * 180 / c).toFixed(2)}" y1="${+y0.toFixed(2)}" x2="${+(90 + (x + 1) * 180 / c).toFixed(2)}" y2="${+(y0 + h).toFixed(2)}" stroke-width="1"/>`).join('')}</g>`; }
  return frame(360, 240, placeAt(svg, ox, oy, k) + unitRow + working(acts, freshFrom), fresh);
}

/* MO-04 bar model: a bar per quantity, split into equal units; known values go on parts, a brace names a stretch; a bar set up hidden
   comes in with a show action. Drawn where the old bars were (x 96 to 346, the first at y 24, each row 60 high plus 34 for each brace) */
function barmodel(f, acts, freshFrom, geo) {
  const B = (f.bars || [{ name: '' }]).map(b => ({ name: String(b.name || ''), len: +b.len || 1, text: String(b.text || ''), n: Math.max(1, +(b.parts ?? b.n) || 1), shade: {}, put: {}, braces: [], hidden: !!b.hidden }));
  let fresh = false;
  acts.forEach((a, i) => { if (i >= freshFrom && !WORKING.has(a.do)) fresh = true; const b = B[+a.bar || 0]; if (!b) return;
    if (a.do === 'show') b.hidden = false;
    else if (a.do === 'split') { b.n = Math.max(1, +a.n || 1); b.shade = {}; b.put = {}; }
    else if (a.do === 'shade') (Array.isArray(a.parts) ? a.parts.map(Number) : Array.from({ length: +a.count || 0 }, (_, k) => k)).forEach(k => { if (k >= 0 && k < b.n) b.shade[k] = hueOf(a.color); });
    else if (a.do === 'put') b.put[+a.part || 0] = a.text == null ? '' : String(a.text);
    else if (a.do === 'brace') b.braces.push({ from: +a.from || 0, to: +(a.to ?? b.n - 1), label: a.text == null ? '' : String(a.text) }); });
  const bars = B.map(b => { const sh = Object.keys(b.shade).map(Number).sort((x, y) => x - y), o = { name: b.name, len: b.len, parts: b.n, shaded: sh, text: b.text, braces: b.braces };
    if (sh.some(k => b.shade[k])) o.hues = Array.from({ length: b.n }, (_, k) => b.shade[k] || '');
    if (Object.keys(b.put).length) o.put = Array.from({ length: b.n }, (_, k) => b.put[k] ?? '');
    if (b.hidden) o.hidden = true; return o; });
  const nb = Math.max(1, ...B.map(b => b.braces.length)), k = 250 / 300, ox = 96 - 120 * k, oy = 24 - 28 * k;
  const svg = cc({ type: 'tape', variant: B.length === 1 ? 'part-whole' : 'comparison', values: { bars } }, false, s => tapParts(s, c => ({ sel: c.dataset.bar + ':' + c.dataset.i }), geo, ox, oy, k));
  return frame(360, 24 + B.length * (60 + nb * 34) + 10 + (+f.pad || 0), placeAt(svg, ox, oy, k) + working(acts, freshFrom), fresh);
}

const DRAW = { shapes, number_line: numberLine, bar, area, barmodel };
root.QPictures = {
  kinds: Object.keys(DRAW),
  has: k => Object.prototype.hasOwnProperty.call(DRAW, k),
  svg: (f, acts = [], freshFrom = Infinity) => DRAW[f.kind](f, acts, freshFrom),
  /* the picture at rest with the boxes of the parts a child taps, in its frame's coordinates (the tap_model answer type draws on it) */
  parts: (f, acts = []) => { const geo = [], markup = DRAW[f.kind](f, acts, Infinity, geo), vb = markup.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return { markup, vb: [+vb[1], +vb[2]], cells: geo }; },
  /* what failed, said in the picture's place (an item a component refuses fails its picture check, PIC.5) */
  safe: (f, acts, freshFrom) => { try { return root.QPictures.svg(f, acts, freshFrom); } catch (e) { return `<div class="fb bad">Picture not drawn: ${esc(e.message)}</div>`; } },
};
})(typeof window !== 'undefined' ? window : globalThis);
