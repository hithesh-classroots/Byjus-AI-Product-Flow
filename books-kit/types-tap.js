/* Answer types, tap family: tap_model (alias tap), "tap or shade the picture model" (types-tap.js).
   Productionized from the lab's tap canvas (design-kit/answer-kit-lab, lab/tap-canvas.js) and the Review Room player's `tapm` widget
   (practice-bank-player2.js). Loaded after answer-types.js. Spec of Answer types (4a) (KIT.73, QUESTION.26) and docs/specs/2026-11-06-g4-unbuilt-answer-types.md §5.

     tap_model  select:'pieces'|'rows'|'cols'|'cells'|'parts'
                accept: a count (right when exactly that many are chosen) | ['2','3'] (right when exactly those keys are chosen)
                within?: [keys]    only these can be tapped; the rest look inert (KIT.73)
                slips?:  { '<count tapped>': reply }   miss?: reply for any other wrong tap   (else "Look at the picture again.")
                focus?:  [keys]    only these are bright, the rest dimmed (a step that is about some parts)
                given?:  [{ keys, hue, select? }]   parts painted in their own hue, not tappable, not counted (a part that was right earlier)
                model:   DATA that draws the figure AND makes the zones, with Answer types (4a)'s key scheme (below)

   The model (kind) and the keys it makes (every key is a string):
     whole    one whole in equal parts: shape 'rect' | 'circle' | 'strip' | 'tiles', parts, rows?, cols?, cut?:'h', label?, noun?
              keys 0..n-1 (rect and tiles row by row, circle clockwise from 12 o'clock)                              select 'pieces'
     bars     MO-02 bar of wholes: wholes, pieces (per whole), unit?, total?   keys 0..wholes*pieces-1 left to right across every whole   'pieces'
     area     MO-03 area square: rows, cols, side?   select 'cells' (row * cols + col) | 'rows' (0..) | 'cols' (0..)
     barmodel MO-04 bar model: bars:[{ name, len?, parts, text?, put?:{ '0':'72' } }]   keys "bar:part", for example "0:2"   'parts'
              (bars, area and barmodel are drawn by Content Canvas through question-pictures.js, QPictures: the zones are its parts)
     collection  MO-06 things in equal groups: things, groups?, thing:'pot'|'circle'|'square'|'cookie', noun?   keys 0..things-1        'pieces' or 'parts'
     cuts     MO-05 a rect | circle | convex polygon cut by straight lines (half-plane splitting): shape, w/h/r/poly, cuts:[{v},{h},{diag},{x1,y1,x2,y2}]
              keys 0..n-1 in reading order (circle: clockwise from the top)                                          'pieces'
     chart    MO-07 fraction chart: rows:[2,3,4,6] each row one whole cut in n pieces, labelled 1/n   keys "row:part"   'parts'
     repeat   MO-08 repeat a piece: d (the piece is 1/d), count (laid end to end), landings labelled   keys 0..count-1   'pieces'
     folded   MO-09 folded paper: parts, rows?, cols?, coloured?:[keys kept]   the folds dashed, the coloured part given   keys 0..n-1  'pieces'
     zones    any picture: figure:{ viewBox, layers:[{svg}|{image,x,y,w,h,alt}|{shapes}], description, maxWidth },
              zones:[{ key, label, shape:{kind:'rect'|'circle'|'ellipse'|'poly'|'path',…}, fillFrom?:'base'|'centre', origin?, hit? } | { gen:'grid'|'bar'|'pie'|'dots', … }]

   Judged at Submit by the engine. A chosen part that is right turns green, a wrong one red with a cross at its corner (and shakes once,
   the engine's own .at-shake); after the last try the right parts that were missed are dashed. No tick anywhere, no running count.
   When accept is a count, no single part can be called wrong, so a wrong count keeps the chosen parts as they are and the reply speaks. */
(function () {
'use strict';
const AT = window.AnswerTypes;
if (!AT || !AT._register) throw new Error('types-tap.js must load after answer-types.js');
const { h, cleanSvg } = AT._util;

/* ---------- small helpers ---------- */
const NS = 'http://www.w3.org/2000/svg';
function sv(tag, a, kids) {
  const e = document.createElementNS(NS, tag);
  for (const k in (a || {})) { const v = a[k]; if (v == null || v === false) continue; if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v); }
  (kids || []).forEach((c) => { if (c) e.appendChild(c); });
  return e;
}
const f2 = (v) => +(+v).toFixed(2);
const RAD = Math.PI / 180;
const el = (tag, a, text) => ({ tag, a: a || {}, text });                 // a drawing instruction, built into an element when drawn
const TXT = (x, y, t, o) => el('text', Object.assign({ class: 'at-tp-t', x: f2(x), y: f2(y), 'text-anchor': 'middle' }, o || {}), t);
const LINE = (x1, y1, x2, y2, c) => el('line', { class: 'at-tp-ln' + (c ? ' ' + c : ''), x1: f2(x1), y1: f2(y1), x2: f2(x2), y2: f2(y2) });
const RECT = (x, y, w, hh, c) => ({ kind: 'rect', x: f2(x), y: f2(y), w: f2(w), h: f2(hh), c });
const polyArea = (P) => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };
const centroid = (P) => { let a = 0, cx = 0, cy = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; cx += (p[0] + q[0]) * c; cy += (p[1] + q[1]) * c; } a /= 2; return Math.abs(a) < 1e-9 ? P[0] : [cx / (6 * a), cy / (6 * a)]; };
const num = (v, d) => (v == null || isNaN(+v) ? d : +v);

/* a zone: { key, label, shape, pts (outline sample, for the corner and the centre), bb, from, origin, hit } */
function ptsOf(s) {
  switch (s.kind) {
    case 'rect': return [[s.x, s.y], [s.x + s.w, s.y], [s.x + s.w, s.y + s.h], [s.x, s.y + s.h]];
    case 'circle': { const o = []; for (let i = 0; i < 16; i++) o.push([s.cx + s.r * Math.cos(i * 22.5 * RAD), s.cy + s.r * Math.sin(i * 22.5 * RAD)]); return o; }
    case 'ellipse': { const o = []; for (let i = 0; i < 16; i++) o.push([s.cx + s.rx * Math.cos(i * 22.5 * RAD), s.cy + s.ry * Math.sin(i * 22.5 * RAD)]); return o; }
    case 'poly': return s.pts;
    default: return null;
  }
}
function pathBox(d) {   // the exact box of a user path, measured in a hidden svg
  try { const svg = sv('svg', { width: 0, height: 0, style: 'position:absolute;visibility:hidden' }), p = sv('path', { d }); svg.appendChild(p); document.body.appendChild(svg); const b = p.getBBox(); document.body.removeChild(svg); return [b.x, b.y, b.x + b.width, b.y + b.height]; } catch (e) {
    const n = (d.match(/-?\d+\.?\d*/g) || []).map(Number), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1); return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  }
}
function zone(key, label, shape, extra) {
  const z = Object.assign({ key: String(key), label, shape, from: 'base' }, extra || {});
  if (!z.pts) z.pts = ptsOf(shape);
  if (!z.bb) { if (z.pts) { const xs = z.pts.map((p) => p[0]), ys = z.pts.map((p) => p[1]); z.bb = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]; } else z.bb = pathBox(shape.d); }
  return z;
}
function anchor(z) {   // where a wrong part carries its cross: its top right corner
  if (z.disc) return [z.disc.cx + z.disc.r * Math.SQRT1_2, z.disc.cy - z.disc.r * Math.SQRT1_2];   // an object: the top right of its disc
  const s = z.shape;
  if (s.kind === 'rect') return [s.x + s.w, s.y];
  if (s.kind === 'circle') return [s.cx + s.r * Math.SQRT1_2, s.cy - s.r * Math.SQRT1_2];
  if (s.kind === 'ellipse') return [s.cx + s.rx * Math.SQRT1_2, s.cy - s.ry * Math.SQRT1_2];
  if (z.pts) { let best = z.pts[0], bv = -1e9; z.pts.forEach((p) => { const v = p[0] - p[1]; if (v > bv) { bv = v; best = p; } }); return best; }
  return [z.bb[2], z.bb[1]];
}

/* ---------- model generators: each returns { vb:[w,h], w (display px), paper:[shape], art:[drawing], above:[drawing], zones, desc, given?, overlay? } ---------- */
const MARGIN_TOP = 30;   // room above the figure for a wrong part's cross

function sector(cx, cy, r, a0, a1) {
  const x0 = cx + r * Math.cos(a0 * RAD), y0 = cy + r * Math.sin(a0 * RAD), x1 = cx + r * Math.cos(a1 * RAD), y1 = cy + r * Math.sin(a1 * RAD), big = a1 - a0 > 180 ? 1 : 0;
  const pts = [[cx, cy]], st = Math.max(2, Math.ceil((a1 - a0) / 6)); for (let i = 0; i <= st; i++) { const a = (a0 + (a1 - a0) * i / st) * RAD; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
  return { shape: { kind: 'path', d: 'M' + f2(cx) + ' ' + f2(cy) + 'L' + f2(x0) + ' ' + f2(y0) + 'A' + r + ' ' + r + ' 0 ' + big + ' 1 ' + f2(x1) + ' ' + f2(y1) + 'Z' }, pts };
}

function gWhole(m) {
  const shape = m.shape || 'rect', noun = m.noun || 'Part', lab = m.label ? 30 : 0;
  let n = Math.max(1, num(m.parts, 0) | 0), zones = [], paper = [], art = [], vb, w, what;
  if (shape === 'circle') {
    const r = num(m.r, 120), cx = r + 20, cy = MARGIN_TOP + r; vb = [2 * r + 40, MARGIN_TOP + 2 * r + 14 + lab]; w = vb[0]; what = 'circle';
    paper.push({ kind: 'circle', cx, cy, r, c: 'whole' });
    for (let i = 0; i < n; i++) {
      if (n === 1) { zones.push(zone(i, noun + ' 1 of 1', { kind: 'circle', cx, cy, r }, { from: 'centre', origin: [cx, cy] })); continue; }
      const s = sector(cx, cy, r, -90 + i * 360 / n, -90 + (i + 1) * 360 / n);
      zones.push(zone(i, noun + ' ' + (i + 1) + ' of ' + n, s.shape, { pts: s.pts, from: 'centre', origin: [cx, cy] }));
    }
    if (m.label) art.push(TXT(cx, MARGIN_TOP + 2 * r + 30, m.label));
  } else {
    let cols, rows, W, H, x0 = 20, y0 = MARGIN_TOP, tile = false, gap = 0, cw, ch;
    if (shape === 'tiles') {
      cols = Math.max(1, num(m.cols, Math.ceil(Math.sqrt(n))) | 0); rows = Math.ceil(n / cols); tile = true; gap = 6; cw = ch = Math.min(72, Math.floor((400 - gap * (cols - 1)) / cols));
      W = cols * cw + (cols - 1) * gap; H = rows * ch + (rows - 1) * gap; what = 'tiled picture';
    } else {
      if (shape === 'strip') { cols = n; rows = 1; W = num(m.w, 400); H = num(m.h, 56); what = 'strip'; }
      else {
        cols = num(m.cols, 0) | 0; rows = num(m.rows, 0) | 0;
        if (cols && rows) n = cols * rows; else if (m.cut === 'h') { cols = 1; rows = n; } else if (rows) { cols = Math.ceil(n / rows); } else { cols = cols || n; rows = Math.ceil(n / cols); }
        W = num(m.w, rows > 1 && cols === 1 ? 200 : 340); cw = W / cols; H = num(m.h, rows === 1 ? 96 : Math.min(240, rows * Math.min(cw, 90))); what = 'rectangle';
      }
      cw = W / cols; ch = H / rows;
    }
    vb = [Math.max(W + 40, 120), MARGIN_TOP + H + 14 + lab]; x0 = (vb[0] - W) / 2; w = vb[0];
    if (!tile) paper.push(RECT(x0, y0, W, H, 'whole'));
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols, rc = RECT(x0 + c * (cw + gap), y0 + r * (ch + gap), cw, ch);
      if (tile) { rc.rx = 6; paper.push(Object.assign({}, rc)); }
      zones.push(zone(i, noun + ' ' + (i + 1) + ' of ' + n, rc));
    }
    if (m.label) art.push(TXT(vb[0] / 2, MARGIN_TOP + H + 32, m.label));
  }
  return { vb, w, paper, art, above: [], zones, desc: m.description || 'A ' + (m.label ? m.label + ', a ' : '') + what + ' cut into ' + n + ' equal parts.' + (shape === 'circle' ? ' Part 1 starts at the top and they go clockwise.' : ' Part 1 is the first at the top left.') };
}

/* MO-02, MO-03 and MO-04 are drawn by Content Canvas, the same picture a question's own scene gets (question-pictures.js, QPictures:
   3 Dec 2026, phase E): its parts are the tap zones, at the boxes the drawing gives them, so the keys, the judging and the replies are as before */
function ccModel(f, acts, w, zoneOf, desc, crop) {   // crop: [x, y, w, h] of the frame to show (the square and its labels, so its cells keep their size)
  const Q = window.QPictures;
  if (!Q || !Q.parts) throw new Error('tap_model ' + f.kind + ' needs question-pictures.js and Content Canvas loaded');
  const g = Q.parts(f, acts), cells = g.cells, zones = [];
  zoneOf(cells, zones);
  const markup = g.markup.replace(/^<svg /, '<svg x="0" y="0" width="' + g.vb[0] + '" height="' + g.vb[1] + '" ');   // its own size, so a crop of the answer type's frame does not rescale it
  return Object.assign({ vb: g.vb, w, paper: [], art: [{ layer: { svg: markup } }], above: [], zones, cells, desc }, crop ? { vb0: [crop[0], crop[1]], vb: [crop[2], crop[3]] } : {});
}
const cellRect = (c) => RECT(c.x, c.y, c.w, c.h);
const unionRect = (cs) => { const x0 = Math.min.apply(null, cs.map((c) => c.x)), y0 = Math.min.apply(null, cs.map((c) => c.y)), x1 = Math.max.apply(null, cs.map((c) => c.x + c.w)), y1 = Math.max.apply(null, cs.map((c) => c.y + c.h)); return RECT(x0, y0, x1 - x0, y1 - y0); };

function gBars(m) {
  const wholes = Math.max(1, num(m.wholes, 1) | 0), p = Math.max(1, num(m.pieces, 1) | 0), N = wholes * p;
  return ccModel({ kind: 'bar', wholes, unit: m.unit, total: m.total }, [{ do: 'cut', n: p }], 440, (cells, zones) => cells.forEach((c) => { const i = +c.sel; zones.push(zone(i, 'Piece ' + (i + 1) + ' of ' + N + (wholes > 1 ? ', whole ' + (Math.floor(i / p) + 1) : ''), cellRect(c))); }),
    m.description || (wholes === 1 ? 'One bar' : wholes + ' bars side by side, one for each whole,') + ' each cut into ' + p + ' equal pieces. Pieces are numbered from 1 at the left across every whole.');
}

function gArea(m, select) {
  const R = Math.max(1, num(m.rows, 1) | 0), C = Math.max(1, num(m.cols, 1) | 0);
  const M = ccModel({ kind: 'area', side: m.side || '1' }, [{ do: 'rows', n: R }, { do: 'cols', n: C }], 366, (cells, zones) => {
    const of = (k, v) => cells.filter((c) => c[k] === String(v));
    if (select === 'rows') for (let r = 0; r < R; r++) zones.push(zone(r, 'Row ' + (r + 1), unionRect(of('row', r))));
    else if (select === 'cols') for (let c = 0; c < C; c++) zones.push(zone(c, 'Column ' + (c + 1), unionRect(of('col', c))));
    else cells.slice().sort((a, b) => a.sel - b.sel).forEach((c) => zones.push(zone(+c.sel, 'Row ' + (+c.row + 1) + ', column ' + (+c.col + 1), cellRect(c))));
  }, m.description || 'A square cut into ' + R + ' rows and ' + C + ' columns of equal cells, ' + R * C + ' cells in all. ' + (select === 'rows' ? 'Tap rows' : select === 'cols' ? 'Tap columns' : 'Tap cells') + ', numbered from 1.', [56, 0, 258, 232]);
  const cells = M.cells;
  M.overlay = (kind, key) => { const i = String(key), cs = kind === 'rows' ? cells.filter((c) => c.row === i) : kind === 'cols' ? cells.filter((c) => c.col === i) : kind === 'cells' ? cells.filter((c) => c.sel === i) : []; return cs.length ? unionRect(cs) : null; };
  return M;
}

function gBarModel(m, chart) {
  let bars = m.bars || [{ name: '' }];
  if (!chart) {   /* MO-04 on Content Canvas (tape): each bar's parts, its values (put) and its note as the bar model draws them */
    const bs = bars.map((b) => ({ name: b.name || '', len: num(b.len, 1), parts: Math.max(1, num(b.parts != null ? b.parts : b.n, 1) | 0), text: b.text || '', label: b.label })), acts = [];
    bars.forEach((b, j) => Object.keys(b.put || {}).forEach((k) => acts.push({ do: 'put', bar: j, part: +k, text: b.put[k] })));
    return ccModel({ kind: 'barmodel', bars: bs.map((b) => ({ name: b.name, len: b.len, parts: b.parts, text: b.text })) }, acts, 430 + (bs.some((b) => b.text) ? 50 : 0), (cells, zones) => cells.forEach((c) => { const jk = c.sel.split(':'), b = bs[+jk[0]]; zones.push(zone(c.sel, (b.label || b.name || 'Bar ' + (+jk[0] + 1)) + ', part ' + (+jk[1] + 1) + ' of ' + b.parts, cellRect(c))); }),
      m.description || bars.length + (bars.length === 1 ? ' bar' : ' bars') + ' split into equal parts: ' + bs.map((b) => (b.name || 'bar') + ' in ' + b.parts + ' parts').join('; ') + '.');
  }
  if (chart) bars = (m.rows || [1, 2, 3, 4]).map((n, i) => ({ name: n === 1 ? '1 whole' : '', parts: n, chart: true, label: n === 1 ? 'Row 1 (1 whole)' : 'Row ' + (i + 1) + ' (' + n + ' parts)' }));
  const hasText = bars.some((b) => b.text), X0 = chart ? 70 : 100, Wmax = 300, H = 44, GAP = 26, top = MARGIN_TOP, zones = [], art = [], above = [], paper = [];
  const maxLen = Math.max.apply(null, bars.map((b) => num(b.len, 1)));
  bars.forEach((b, j) => {
    const n = Math.max(1, num(b.parts != null ? b.parts : b.n, 1) | 0), y = top + j * (H + GAP), wj = Wmax * num(b.len, 1) / maxLen, pw = wj / n, name = b.name || '', put = b.put || {};
    paper.push(RECT(X0, y, wj, H, 'whole'));
    if (name) art.push(TXT(X0 - 10, y + H / 2 + 5, name, { 'text-anchor': 'end' }));
    for (let k = 0; k < n; k++) {
      zones.push(zone(j + ':' + k, (b.label || name || 'Bar ' + (j + 1)) + ', part ' + (k + 1) + ' of ' + n, RECT(X0 + k * pw, y, pw, H)));
      if (b.chart) above.push(TXT(X0 + (k + 0.5) * pw, y + H / 2 + 5, '1/' + n, { class: 'at-tp-t small' }));
      else if (put[k] != null) above.push(TXT(X0 + (k + 0.5) * pw, y + H / 2 + 5, put[k], { class: 'at-tp-t small' }));
    }
    if (b.text) art.push(TXT(X0 + wj + 8, y + H / 2 + 5, b.text, { 'text-anchor': 'start', class: 'at-tp-t small' }));
  });
  const vbw = X0 + Wmax + (hasText ? 80 : 30);
  return { vb: [vbw, top + bars.length * (H + GAP) - GAP + 14], w: vbw, paper, art, above, zones, desc: m.description || (chart ? 'A fraction chart: ' + bars.length + ' bars of the same length, each cut into ' + bars.map((b) => b.parts).join(', ') + ' equal parts.' : bars.length + (bars.length === 1 ? ' bar' : ' bars') + ' split into equal parts: ' + bars.map((b) => (b.name || 'bar') + ' in ' + num(b.parts != null ? b.parts : b.n, 1) + ' parts').join('; ') + '.') };
}

function gCollection(m, spec) {
  /* Hithesh, 20 Nov (1.1.3): a set is laid out in even rows. In On your own it is drawn as plain rows (the child finds the groups);
     only in Step by step (spec.inSteps) are its equal groups drawn, as that is the method, and groups: 0 draws plain rows there too */
  const n = Math.max(1, num(m.things, 1) | 0), g = spec && spec.inSteps ? num(m.groups, 0) | 0 : 0, noun = m.noun || 'Thing', icon = m.thing || 'circle', CELL = 52, W = 440, padX = 16, zones = [], art = [], above = [], pos = [];
  let rows;
  if (g > 1) {
    const size = Math.floor(n / g), gc = Math.max(1, num(m.groupCols, Math.min(size, 4)) | 0), br = Math.ceil(size / gc), bw = gc * CELL + 16, bh = br * CELL + 16, gap = 14, per = Math.max(1, Math.floor((W - 2 * padX + gap) / (bw + gap)));
    rows = Math.ceil(g / per);
    for (let gi = 0; gi < g; gi++) {
      const row = Math.floor(gi / per), inRow = Math.min(per, g - row * per), rowW = inRow * bw + (inRow - 1) * gap, bx = (W - rowW) / 2 + (gi % per) * (bw + gap), by = MARGIN_TOP + row * (bh + gap);
      art.push(el('rect', { class: 'at-tp-ring', x: f2(bx), y: f2(by), width: bw, height: bh, rx: 14 }));
      for (let t = 0; t < size; t++) pos.push([bx + 8 + (t % gc) * CELL + CELL / 2, by + 8 + Math.floor(t / gc) * CELL + CELL / 2]);
    }
    for (let t = g * size; t < n; t++) pos.push([W / 2, MARGIN_TOP + rows * (bh + gap)]);   // leftovers (a non-divisible count) sit below, validate() warns
    var H = MARGIN_TOP + rows * (bh + gap) - gap + 14;
  } else {
    const most = Math.max(1, Math.floor((W - 2 * padX) / CELL)), rowsN = Math.ceil(n / most), CH = icon === 'pot' ? 64 : CELL;   // a pot's row leaves room for its flower
    let even = 0; for (let k = Math.min(most, n); k >= 2 && !even; k--) if (n % k === 0) even = k;   // even rows: the widest row that divides the set (15 pots: 3 rows of 5)
    const perRow = num(m.perRow, even || Math.ceil(n / rowsN)) | 0; rows = Math.ceil(n / perRow);
    for (let t = 0; t < n; t++) { const row = Math.floor(t / perRow), inRow = Math.min(perRow, n - row * perRow); pos.push([(W - inRow * CELL) / 2 + (t % perRow) * CELL + CELL / 2, MARGIN_TOP + row * CH + CH / 2]); }
    H = MARGIN_TOP + rows * CH + 6;
  }
  const verb = ['plant', 'choose', 'count'].indexOf(m.verb) >= 0 ? m.verb : icon === 'pot' ? 'plant' : 'count';   // the reward follows the question's verb (1.1.2): plant grows a flower, choose lifts and ticks, count pops
  pos.slice(0, n).forEach((p, i) => {
    const [cx, cy] = p; let shape;
    if (icon === 'pot') shape = { kind: 'poly', pts: [[cx - 16, cy - 14], [cx + 16, cy - 14], [cx + 11, cy + 15], [cx - 11, cy + 15]] };
    else if (icon === 'square') shape = { kind: 'rect', x: cx - 15, y: cy - 15, w: 30, h: 30, rx: 6 };
    else shape = { kind: 'circle', cx, cy, r: 16 };
    zones.push(zone(i, noun + ' ' + (i + 1), shape, { hit: { kind: 'circle', cx, cy, r: 22 }, from: icon === 'pot' || icon === 'square' ? 'base' : 'centre', origin: [cx, cy], flower: icon === 'pot' && verb === 'plant' ? [cx, cy - 14] : null, disc: { cx, cy, r: 21 }, verb }));   // Hithesh, 20 Nov: the reward follows the verb: a tapped pot grows a flower
    if (icon === 'cookie') [[-6, -5], [5, -3], [-1, 6]].forEach((d) => above.push(el('circle', { class: 'at-tp-chip', cx: f2(cx + d[0]), cy: f2(cy + d[1]), r: 2.4 })));
    if (icon === 'pot') above.push(el('line', { class: 'at-tp-ln thin', x1: f2(cx - 13), y1: f2(cy - 8), x2: f2(cx + 13), y2: f2(cy - 8) }));
  });
  return { vb: [W, H], w: W, paper: [], art, above, zones, desc: m.description || n + ' ' + noun.toLowerCase() + 's' + (g > 1 ? ' in ' + g + ' equal groups of ' + Math.floor(n / g) : '') + ', numbered from 1.' };
}

/* convex polygon split by half-planes (Sutherland-Hodgman against one line) */
function clipHalf(P, a, b, sign) {
  const side = (p) => sign * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), out = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], sp = side(p), sq = side(q);
    if (sp >= -1e-9) out.push(p);
    if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) { const t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return out;
}
function splitPoly(P, a, b) { const l = clipHalf(P, a, b, 1), r = clipHalf(P, a, b, -1), min = 1e-4 * polyArea(P); return [l, r].filter((x) => x.length >= 3 && polyArea(x) > min); }

function gCuts(m) {
  const kind = m.shape || 'rect', ox = 24, oy = MARGIN_TOP, noun = m.noun || 'Piece';
  let P, cx = null, cy = null, r = 0, what;
  if (kind === 'circle') { r = num(m.r, 110); cx = ox + r; cy = oy + r; P = []; for (let i = 0; i < 120; i++) P.push([cx + r * Math.cos(i * 3 * RAD), cy + r * Math.sin(i * 3 * RAD)]); what = 'circle'; }
  else if (kind === 'poly' || m.poly) { const src = m.poly || [[0, 0], [1, 0], [1, 1]], mx = Math.min.apply(null, src.map((p) => p[0])), my = Math.min.apply(null, src.map((p) => p[1])); P = src.map((p) => [p[0] - mx + ox, p[1] - my + oy]); what = 'shape'; }
  else { const w = num(m.w, 300), hh = num(m.h, 180); P = [[ox, oy], [ox + w, oy], [ox + w, oy + hh], [ox, oy + hh]]; what = 'rectangle'; }
  const xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), bx0 = Math.min.apply(null, xs), bx1 = Math.max.apply(null, xs), by0 = Math.min.apply(null, ys), by1 = Math.max.apply(null, ys), bw = bx1 - bx0, bh = by1 - by0;
  const lines = (m.cuts || []).map((c) => {
    if (c.v != null) return [[bx0 + c.v * bw, by0 - 1], [bx0 + c.v * bw, by1 + 1]];
    if (c.h != null) return [[bx0 - 1, by0 + c.h * bh], [bx1 + 1, by0 + c.h * bh]];
    if (c.diag != null) return c.diag === 'up' || c.diag === 2 ? [[bx0, by1], [bx1, by0]] : [[bx0, by0], [bx1, by1]];
    return [[bx0 + c.x1, by0 + c.y1], [bx0 + c.x2, by0 + c.y2]];
  });
  let pieces = [P];
  lines.forEach((ln) => { const nxt = []; pieces.forEach((pc) => splitPoly(pc, ln[0], ln[1]).forEach((x) => nxt.push(x))); pieces = nxt; });
  const info = pieces.map((pc) => ({ pc, c: centroid(pc) }));
  if (kind === 'circle' && m.order !== 'reading') info.sort((a, b) => { const A = (Math.atan2(a.c[1] - cy, a.c[0] - cx) / RAD + 90 + 360 + 1e-6) % 360, B = (Math.atan2(b.c[1] - cy, b.c[0] - cx) / RAD + 90 + 360 + 1e-6) % 360; return A - B; });
  else { const tol = 0.08 * bh; info.sort((a, b) => (Math.abs(a.c[1] - b.c[1]) > tol ? a.c[1] - b.c[1] : a.c[0] - b.c[0])); }
  const n = info.length, zones = info.map((it, i) => {
    const atCentre = kind === 'circle' && it.pc.some((p) => Math.hypot(p[0] - cx, p[1] - cy) < 1e-3);
    return zone(i, noun + ' ' + (i + 1) + ' of ' + n, { kind: 'poly', pts: it.pc.map((p) => [f2(p[0]), f2(p[1])]) }, { from: kind === 'circle' ? 'centre' : 'base', origin: atCentre ? [cx, cy] : [f2(it.c[0]), f2(it.c[1])] });
  });
  return { vb: [bx1 + ox, by1 + 14], w: bx1 + ox, paper: [{ kind: 'poly', pts: P.map((p) => [f2(p[0]), f2(p[1])]), c: 'whole' }], art: [], above: [], zones, desc: m.description || 'A ' + what + ' cut by ' + lines.length + ' straight ' + (lines.length === 1 ? 'line' : 'lines') + ' into ' + n + ' pieces' + (kind === 'circle' ? ', numbered clockwise from the top.' : ', numbered from 1 in reading order.') };
}

function gRepeat(m) {
  const d = Math.max(1, num(m.d, 4) | 0), count = Math.max(1, num(m.count, d) | 0), slots = Math.max(d, count), X0 = 40, W = 360, Y = 70, H = 50, pw = W / slots, zones = [], art = [], above = [], paper = [];
  for (let i = 0; i < count; i++) {
    zones.push(zone(i, 'Piece ' + (i + 1) + ' of ' + count, RECT(X0 + i * pw, Y, pw, H)));
    paper.push(RECT(X0 + i * pw, Y, pw, H));
    above.push(TXT(X0 + (i + 0.5) * pw, Y + H / 2 + 5, '1/' + d, { class: 'at-tp-t small' }));
    art.push(TXT(X0 + (i + 1) * pw, Y + H + 20, (i + 1) + '/' + d + (i + 1 === d ? ' = 1' : ''), { class: 'at-tp-t small' }));
  }
  if (m.whole !== false) { const x2 = X0 + d * pw; art.push(el('path', { class: 'at-tp-brace', d: 'M' + f2(X0) + ' ' + (Y - 8) + 'v-8H' + f2(x2) + 'v8' }), TXT((X0 + x2) / 2, Y - 26, m.wholeLabel || '1 whole')); }
  return { vb: [440, Y + H + 34], w: 440, paper, art, above, zones, desc: m.description || 'A piece, one ' + (d === 2 ? 'half' : d === 4 ? 'quarter' : '1/' + d) + ', laid ' + count + ' times end to end; each landing is named.' };
}

function gFolded(m) {
  const n0 = Math.max(1, num(m.parts, 0) | 0), cols = Math.max(1, num(m.cols, n0) | 0), rows = Math.max(1, num(m.rows, Math.ceil(n0 / cols)) | 0), n = cols * rows, W = num(m.w, 340), H = num(m.h, rows === 1 ? 110 : Math.min(240, rows * 80)), x0 = 20, y0 = MARGIN_TOP, cw = W / cols, ch = H / rows, zones = [], art = [];
  for (let i = 0; i < n; i++) zones.push(zone(i, 'Part ' + (i + 1) + ' of ' + n, RECT(x0 + (i % cols) * cw, y0 + Math.floor(i / cols) * ch, cw, ch)));
  const o = { vb: [W + 40, y0 + H + 14], w: W + 40, paper: [RECT(x0, y0, W, H, 'whole')], art, above: [], zones, desc: m.description || 'A sheet of paper folded into ' + n + ' equal parts and opened out; the folds are dashed' + (m.coloured && m.coloured.length ? ', and ' + m.coloured.length + ' parts are already coloured.' : '.') };
  for (let c = 1; c < cols; c++) o.above.push(LINE(x0 + c * cw, y0, x0 + c * cw, y0 + H, 'dash'));
  for (let r = 1; r < rows; r++) o.above.push(LINE(x0, y0 + r * ch, x0 + W, y0 + r * ch, 'dash'));
  if (m.coloured && m.coloured.length) o.given = [{ keys: m.coloured.map(String), hue: num(m.hue, 55) }];
  return o;
}

/* a picture with explicit zones (and the lab's generators) */
const GEN = {
  grid: (z, at) => { const cols = z.cols, rows = z.rows, cell = z.cell || 28, gap = z.gap == null ? 2 : z.gap, x = z.x || 0, y = z.y || 0, o = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) o.push({ key: String(at + r * cols + c), label: 'Square row ' + (r + 1) + ', column ' + (c + 1), shape: { kind: 'rect', x: x + c * (cell + gap), y: y + r * (cell + gap), w: cell, h: cell, rx: 3 } }); return o; },
  bar: (z, at) => Array.from({ length: z.parts }, (_, i) => ({ key: String(at + i), label: 'Part ' + (i + 1) + ' of ' + z.parts, shape: { kind: 'rect', x: (z.x || 0) + i * (z.w || 300) / z.parts, y: z.y || 0, w: (z.w || 300) / z.parts, h: z.h || 40 } })),
  pie: (z, at) => Array.from({ length: z.parts }, (_, i) => { const s = sector(z.cx, z.cy, z.r, (z.start == null ? -90 : z.start) + i * 360 / z.parts, (z.start == null ? -90 : z.start) + (i + 1) * 360 / z.parts); return { key: String(at + i), label: 'Slice ' + (i + 1) + ' of ' + z.parts, shape: s.shape, pts: s.pts, from: 'centre', origin: [z.cx, z.cy] }; }),
  dots: (z, at) => z.pts.map((p, i) => ({ key: String(at + i), label: (z.labels && z.labels[i]) || 'Point ' + (i + 1), shape: { kind: 'circle', cx: p[0], cy: p[1], r: z.r || 9 }, from: 'centre', origin: [p[0], p[1]] })),
};
function gZones(m, pic) {
  const f = Object.assign({}, m.figure || {}), vb = f.viewBox || (pic && pic.viewBox) || [0, 0, 320, 200], vbw = vb[2] - vb[0], vbh = vb[3] - vb[1], zones = [], art = [], above = [];
  [].concat(m.zones || []).forEach((z) => {
    const list = z.gen ? (GEN[z.gen] ? GEN[z.gen](z, zones.length) : []) : [z];
    list.forEach((q, i) => {
      const key = q.key != null ? q.key : q.id != null ? q.id : zones.length;
      zones.push(zone(key, q.label || '', q.shape || { kind: 'rect', x: 0, y: 0, w: 0, h: 0 }, { pts: q.pts, from: q.fillFrom || q.from || 'base', origin: q.origin, hit: q.hit }));
    });
  });
  const layers = (f.layers || []).slice();
  if (pic && (pic.src || pic.svg)) layers.unshift(pic.src ? { image: pic.src, x: vb[0], y: vb[1], w: vbw, h: vbh, alt: pic.alt } : { svg: pic.svg });
  layers.forEach((l) => (l.above ? above : art).push({ layer: l }));
  const dw = Math.min(f.maxWidth || vbw, 560);   // a picture from the item is drawn up to 560px so its parts are as big as the column allows
  return { vb: [vbw, vbh], vb0: [vb[0], vb[1]], w: dw, paper: [], art, above, zones, desc: f.description || m.description || '', picture: true };
}

/* markup: the item's own picture (an svg string); every element tagged data-sel="key" becomes a part. Its text goes above the shading. */
function gMarkup(m) {
  const src = cleanSvg(String(m.svg || m.markup || '')), doc = new DOMParser().parseFromString(src, 'image/svg+xml'), root = doc.documentElement;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('markup is not a valid svg');
  const vbA = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number), vb = vbA.length === 4 && vbA.every((x) => !isNaN(x)) ? vbA : [0, 0, num(root.getAttribute('width'), 320), num(root.getAttribute('height'), 200)];
  const zones = [], above = [];
  Array.prototype.slice.call(root.querySelectorAll('[data-sel]')).forEach((e, i) => {
    const key = e.getAttribute('data-sel'), t = e.tagName.toLowerCase(), g = (a) => num(e.getAttribute(a), 0);
    let shape = null;
    if (t === 'rect') shape = { kind: 'rect', x: g('x'), y: g('y'), w: g('width'), h: g('height') };
    else if (t === 'circle') shape = { kind: 'circle', cx: g('cx'), cy: g('cy'), r: g('r') };
    else if (t === 'ellipse') shape = { kind: 'ellipse', cx: g('cx'), cy: g('cy'), rx: g('rx'), ry: g('ry') };
    else if (t === 'polygon') shape = { kind: 'poly', pts: (e.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number).reduce((a, v, k) => { if (k % 2) a[a.length - 1].push(v); else a.push([v]); return a; }, []) };
    else if (t === 'path') shape = { kind: 'path', d: e.getAttribute('d') || '' };
    if (!shape) return;
    const tf = e.getAttribute('transform'); if (tf) shape.tf = tf;
    zones.push(zone(key, (m.labels && m.labels[key]) || 'Piece ' + (zones.length + 1), shape, {}));
  });
  Array.prototype.slice.call(root.querySelectorAll('text')).forEach((tx) => { above.push({ layer: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + vb.join(' ') + '">' + new XMLSerializer().serializeToString(tx) + '</svg>', above: true } }); tx.parentNode.removeChild(tx); });
  const art = [{ layer: { svg: new XMLSerializer().serializeToString(root) } }];
  return { vb: [vb[2], vb[3]], vb0: [vb[0], vb[1]], w: Math.min(m.maxWidth || Math.max(vb[2], 560), 560), paper: [], art, above, zones, desc: m.description || '', picture: true };
}
const GENS = { markup: gMarkup, whole: gWhole, bars: gBars, area: gArea, barmodel: gBarModel, collection: gCollection, cuts: gCuts, chart: (m) => gBarModel(m, true), repeat: gRepeat, folded: gFolded, zones: gZones };
const ALIAS = { parts: 'whole', 'one-whole': 'whole', one_whole: 'whole', 'MO-02': 'bars', 'MO-03': 'area', 'MO-04': 'barmodel', 'MO-05': 'cuts', 'MO-06': 'collection', 'MO-07': 'chart', 'MO-08': 'repeat', 'MO-09': 'folded', bar: 'bars' };
const kindOf = (m) => { const k = (m && m.kind) || ''; return GENS[k] ? k : ALIAS[k] || ''; };
function makeModel(spec) {
  const m = spec.model || {}, k = kindOf(m);
  if (!k) throw new Error('unknown model kind "' + m.kind + '"');
  const M = k === 'area' ? gArea(m, spec.select === 'rows' || spec.select === 'cols' ? spec.select : 'cells') : k === 'zones' ? gZones(m, spec.draw) : k === 'collection' ? gCollection(m, spec) : GENS[k](m);
  M.kind = k;
  /* D3: the edge each zone's pick opens from, from the question's call: from, one of base, top, start, end, centre for every zone, or a map
     { zone key: from }; a zone it does not name keeps its picture's own (centre for a circle or a sector, base for a bar, a rectangle or a cell) */
  const fr = spec.from;
  if (fr) M.zones.forEach((z) => { const v = typeof fr === 'string' ? fr : fr[z.key]; if (FROMS.indexOf(v) >= 0) z.from = v; });
  const keys = {}, dup = [];
  M.zones.forEach((z) => { if (keys[z.key]) dup.push(z.key); keys[z.key] = true; });
  M.dup = dup; M.keys = Object.keys(keys);
  return M;
}

/* ---------- judging ---------- */
const asCount = (a) => typeof a === 'number' || (typeof a === 'string' && /^\d+$/.test(a));
function judge(spec, picks) {
  const got = picks.map(String);
  if (Array.isArray(spec.accept)) { const want = spec.accept.map(String); return got.length === want.length && want.every((k) => got.indexOf(k) >= 0); }
  return got.length === +spec.accept;
}

/* ---------- the component ---------- */
function drawInstr(d, vbOff) {
  if (d.layer) {
    const l = d.layer;
    if (l.image || l.src) return sv('image', { href: l.image || l.src, x: l.x, y: l.y, width: l.w, height: l.h, preserveAspectRatio: 'xMidYMid meet', 'aria-hidden': 'true' });
    if (l.svg) {
      const s = String(l.svg).trim(), full = /^<svg[\s>]/i.test(s) ? s : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + (vbOff ? vbOff.join(' ') : '0 0 320 200') + '">' + s + '</svg>', g = sv('g', { class: 'at-tp-pic', 'aria-hidden': 'true' });
      g.innerHTML = cleanSvg(full); return g;
    }
    if (l.shapes) { const g = sv('g', { 'aria-hidden': 'true' }); l.shapes.forEach((s) => g.appendChild(shapeEl(s, { class: 'at-tp-art', fill: s.fill || 'none', stroke: s.stroke || 'var(--at-muted)', 'stroke-width': s.sw || 2 }))); return g; }
    return null;
  }
  const e = sv(d.tag, d.a); if (d.text != null) e.textContent = d.text; e.setAttribute('aria-hidden', 'true'); return e;
}
function shapeEl(s, a) {
  a = Object.assign({}, a);
  switch (s.kind) {
    case 'rect': return sv('rect', Object.assign({ x: s.x, y: s.y, width: s.w, height: s.h, rx: s.rx || 0 }, s.tf ? { transform: s.tf } : {}, a));
    case 'circle': return sv('circle', Object.assign({ cx: s.cx, cy: s.cy, r: s.r }, a));
    case 'ellipse': return sv('ellipse', Object.assign({ cx: s.cx, cy: s.cy, rx: s.rx, ry: s.ry }, a));
    case 'poly': return sv('polygon', Object.assign({ points: s.pts.map((p) => p.join(',')).join(' ') }, a));
    default: return sv('path', Object.assign({ d: s.d }, s.tf ? { transform: s.tf } : {}, a));
  }
}
const HUES = [145, 190, 55, 250, 95];

/* ---------- a part or an object on the picture: drawn and wired here, painted by Content Canvas (migration Phase 3) ----------
   Each is a CC target on the picture's practice board: a part is a zone (its face .cc-face), an object a thing (its disc .cc-target-disc),
   with its state in data-state and the edge its fill opens from in data-from (D3: base, top, start, end or centre, from the question). CC
   paints every state, shakes a wrong one once and draws its cross at the corner (judge, D6); this file draws no look, shake or ripple. A part
   that is not the child's to tap (given, out) is no target: CC has no term for it yet, and types-tap.css keeps its look. */
const FROMS = ['base', 'top', 'start', 'end', 'centre'];
function tpZoneEl(z, i, o) {   // one part or object, drawn: its face (or its disc and its drawing), its tap area, an object's reward; o: {hue (a given part's), gZ}
  const g = sv('g', { class: 'at-tp-z', 'data-i': i, 'data-key': z.key, role: 'checkbox', 'aria-label': z.label, 'aria-checked': 'false' });
  if (o.hue != null) g.style.setProperty('--tp-h', o.hue);
  const base = shapeEl(z.shape, { class: 'at-tp-base' + (z.disc ? '' : ' cc-face') });
  let face = base;
  if (z.disc) { face = sv('circle', { class: 'at-tp-disc cc-target-disc', cx: f2(z.disc.cx), cy: f2(z.disc.cy), r: z.disc.r }); g.appendChild(face); g.classList.add('obj'); g.classList.add('v-' + (z.verb || 'count')); }   // an object sits on a disc that carries the cue and the verdict (DL-verdict: whole)
  g.appendChild(base);
  g.dataset.from = FROMS.indexOf(z.from) >= 0 ? z.from : 'base';
  if (z.hit) g.appendChild(shapeEl(z.hit, { class: 'at-tp-hit' }));
  if (z.flower) { const fx = z.flower[0], fy = z.flower[1], fl = sv('g', { class: 'at-tp-flower', style: 'transform-origin:' + f2(fx) + 'px ' + f2(fy) + 'px' });
    fl.appendChild(sv('line', { x1: f2(fx), y1: f2(fy), x2: f2(fx), y2: f2(fy - 15), class: 'at-tp-stem' }));
    [[0, -24], [5.5, -20], [-5.5, -20], [3.5, -15.5], [-3.5, -15.5]].forEach((d) => fl.appendChild(sv('circle', { cx: f2(fx + d[0]), cy: f2(fy + d[1]), r: 4, class: 'at-tp-petal' })));
    fl.appendChild(sv('circle', { cx: f2(fx), cy: f2(fy - 19.5), r: 2.6, class: 'at-tp-heart' })); g.appendChild(fl); }
  if (z.verb === 'choose') { const a = anchor(z), bs = o.bs || 10; g.appendChild(sv('g', { transform: 'translate(' + f2(a[0]) + ' ' + f2(a[1] - bs * 0.15) + ')' }, [sv('g', { class: 'at-tp-tick' }, [sv('circle', { r: f2(bs) }), sv('path', { d: 'M' + f2(-bs * 0.45) + ' ' + f2(bs * 0.02) + 'L' + f2(-bs * 0.1) + ' ' + f2(bs * 0.38) + 'L' + f2(bs * 0.48) + ' ' + f2(-bs * 0.35) })])])); }   // choose: a tick badge pops on (a reward)
  o.gZ.appendChild(g);
  return { g, z, state: null, base, face };
}
/* a target's state, painted by Content Canvas: targetState for every state, and judge for wrong, on the target itself, so the judged target
   keeps the board's ladder (canvas.css practice: a judged target inherits it); CC draws the cross at its corner and shakes it; any other state
   takes the cross away (unjudge) */
function ccPaint(t, st) {
  const CC = window.ContentCanvas; if (!CC) return;
  if (t.dataset.state === st && (st !== 'wrong' || t.dataset.ccMark)) return;
  if (t.dataset.ccMark) CC.unjudge(t);
  if (st === 'wrong') CC.judge(t, 'wrong', { sound: false }); else CC.targetState(t, st);
}
AT._cc = { ccPaint };   // shared with types-figure.js
/* Books' words for a part's state (the engine's) and CC's target states: rest default, picked selected, right correct, wrong wrong, shown
   revealed; after Check a part not tapped is disabled (the kit's locked board). given and out are no CC target (types-tap.css) */
const CC_STATE = { default: 'default', picked: 'selected', ok: 'correct', bad: 'wrong', miss: 'revealed' };
function tpPaintZone(e, st, f) {   // st: default, picked, ok, bad, miss; f: {given, out, on, done, dim}
  const given = f.given, out = f.out, on = f.on, done = f.done, own = given ? 'given' : out ? 'out' : null;
  if (own) { if (e.g.hasAttribute('data-cc-target')) { if (e.g.dataset.ccMark && window.ContentCanvas) window.ContentCanvas.unjudge(e.g); e.g.removeAttribute('data-cc-target'); }
    if (given) e.g.setAttribute('data-state', 'given'); else e.g.removeAttribute('data-state'); }   // a part out of play is no target and has no state (glossary: out retired), only Books' faded look (at-out)
  else {
    if (!e.g.hasAttribute('data-cc-target')) { e.g.setAttribute('data-cc-target', e.z.disc ? 'thing' : 'zone'); if (e.z.over) e.g.dataset.ccOver = 'drawing'; if (e.g.dataset.state === 'given') e.g.removeAttribute('data-state'); }
    const cs = st === 'default' && done ? 'disabled' : CC_STATE[st] || 'default';
    if (cs === 'default' && /^(correct|wrong|revealed)$/.test(e.g.dataset.state || '')) { e.g.classList.add('at-snap'); setTimeout(() => e.g.classList.remove('at-snap'), 40); }   // Try again: the parts clear at once
    ccPaint(e.g, cs);
  }
  e.state = st;
  e.g.classList.toggle('at-out', !given && !!out);
  e.g.classList.toggle('on', given || on);
  e.g.classList.toggle('dim', !!f.dim);
  e.g.setAttribute('aria-checked', String(given || on));
  e.g.setAttribute('tabindex', given || out ? '-1' : '0');
  if (given || out || done) e.g.setAttribute('aria-disabled', 'true'); else e.g.removeAttribute('aria-disabled');
}
function tpWire(svg, els, ZI, api) {   // tap and drag to paint, the keyboard; api: {done(), locked(e), set(key, on), refresh(), toggle(key)}; hover and press are CC's (:hover, :active)
  const S = { get submitted() { return api.done(); }, get picks() { return api.picks(); } }, locked = api.locked, set = api.set, toggle = api.toggle, ctx = { refresh: api.refresh };
  const zoneAt = (cx, cy) => { const t = (svg.getRootNode().elementFromPoint ? svg.getRootNode() : document).elementFromPoint(cx, cy), g = t && t.closest && t.closest('.at-tp-z'); return g && svg.contains(g) ? g.getAttribute('data-key') : null; };
  let mode = null, last = null;
  svg.addEventListener('pointerdown', (e) => {
    if (S.submitted || e.button > 0) return;
    const key = zoneAt(e.clientX, e.clientY); if (key == null) return;
    const en = els[ZI[key]]; if (locked(en)) return;
    mode = S.picks.indexOf(key) >= 0 ? 'clear' : 'paint'; last = [e.clientX, e.clientY];
    if (set(key, mode === 'paint')) ctx.refresh();
    try { svg.setPointerCapture(e.pointerId); } catch (err) { /* a synthetic pointer */ }
    e.preventDefault();
  });
  svg.addEventListener('pointermove', (e) => {
    if (!mode) return;
    const x0 = last[0], y0 = last[1], dx = e.clientX - x0, dy = e.clientY - y0, steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5)); let ch = false;   // sample the stroke, so a quick drag skips no part
    for (let i = 1; i <= steps; i++) { const px = x0 + dx * i / steps, py = y0 + dy * i / steps, key = zoneAt(px, py); if (key != null && set(key, mode === 'paint')) ch = true; }
    last = [e.clientX, e.clientY]; if (ch) ctx.refresh();
  });
  const stop = () => { mode = null; last = null; };
  svg.addEventListener('pointerup', stop); svg.addEventListener('pointercancel', stop); svg.addEventListener('lostpointercapture', stop);
  svg.addEventListener('keydown', (e) => {
    const g = e.target.closest && e.target.closest('.at-tp-z'); if (!g || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = g.getAttribute('data-key');
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(key); return; }
    const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!dir) return;
    e.preventDefault(); let i = ZI[key];
    for (let n = 0; n < els.length; n++) { i = (i + dir + els.length) % els.length; if (els[i].g.getAttribute('tabindex') === '0') { els[i].g.focus(); break; } }
  });
}

function tapDef() {
  return {
    family: 'figure',
    answered: (s, S) => S.picks.length > 0,
    right: (s, S) => judge(s, S.picks),
    response: (s, S) => S.picks.slice(),
    onSubmit(ctx) { ctx.S.tpLast = ctx.S.picks.slice(); },
    onRetry(ctx) { ctx.S.picks = []; },   // Hithesh, 20 Nov: Try again starts the try again: the parts clear (KIT.64)
    build(ctx) {
      const { spec, S } = ctx, M = makeModel(spec), ZK = M.zones.map((z) => z.key), ZI = {}; ZK.forEach((k, i) => { ZI[k] = i; });
      const within = spec.within ? new Set(spec.within.map(String)) : null, focus = spec.focus ? new Set(spec.focus.map(String)) : null, listMode = Array.isArray(spec.accept), want = new Set(listMode ? spec.accept.map(String) : []);
      const dispW = M.w, scale = dispW / M.vb[0], bs = 10 / scale;   // a choose badge is 10 screen px in radius (a wrong part's cross is CC's)
      // given parts: with their own hue; a given with its own select paints an overlay (the area square's shaded rows, then its columns tapped)
      const givenKey = {}, overlays = []; (M.given || []).concat(spec.given || []).forEach((g, gi) => {
        const hue = g.hue != null ? g.hue : HUES[gi % HUES.length];
        (g.keys || []).forEach((k) => { if (g.select && g.select !== spec.select && M.overlay) { const sh = M.overlay(g.select, k); if (sh) overlays.push({ shape: sh, hue }); } else givenKey[String(k)] = hue; });
      });
      const vb0 = M.vb0 || [0, 0];
      const svg = sv('svg', { class: 'at-tp-svg', viewBox: vb0[0] + ' ' + vb0[1] + ' ' + M.vb[0] + ' ' + M.vb[1], role: 'group', 'aria-label': M.desc || 'Picture' });
      const gArt = sv('g', {}), gOv = sv('g', {}), gZ = sv('g', {}), gAbove = sv('g', { 'pointer-events': 'none' });   // a wrong part's cross: CC draws it last in the picture, on top (KIT.27)
      M.paper.forEach((p) => gArt.appendChild(shapeEl(p, { class: 'at-tp-paper' + (p.c ? ' ' + p.c : '') })));
      M.art.forEach((d) => { const e = drawInstr(d, vb0.concat(M.vb)); if (e) gArt.appendChild(e); });
      overlays.forEach((o) => gOv.appendChild(shapeEl(o.shape, { class: 'at-tp-ov', style: '--tp-h:' + o.hue })));
      const els = M.zones.map((z, i) => tpZoneEl(z, i, { bs, hue: givenKey[z.key], gZ }));
      M.above.forEach((d) => { const e = drawInstr(d, vb0.concat(M.vb)); if (e) gAbove.appendChild(e); });
      [gArt, gOv, gZ, gAbove].forEach((x) => svg.appendChild(x));
      const fig = h('div', { class: 'at-tp-fig' + (overlays.length ? ' has-ov' : ''), style: '--tp-w:' + dispW + 'px' }, AT.board(svg));   // the picture's practice board (CC paints its targets)
      fig.firstChild.classList.add('at-pic');
      const clear = h('button', { type: 'button', class: 'at-tp-clear', onclick() { if (S.submitted) return; S.picks = []; ctx.refresh(); } }, 'Clear');
      const tally = spec.tally ? h('div', { class: 'at-tp-tally', role: 'status', 'aria-live': 'polite' }) : null;   // 1.1.3: "2 tapped", only when the question is not asking for the count
      const wrap = h('div', { class: 'at-tp' }, [fig, tally]);   // Hithesh, 20 Nov: no Clear button; a second tap unpicks
      ctx.col.appendChild(wrap);

      const locked = (e) => givenKey[e.z.key] != null || (within && !within.has(e.z.key));
      const set = (key, on) => { if (S.submitted) return false; const e = els[ZI[key]]; if (!e || locked(e)) return false; const a = new Set(S.picks); if (a.has(key) === on) return false; if (on) a.add(key); else a.delete(key); S.picks = ZK.filter((k) => a.has(k)); return true; };
      const toggle = (key) => { if (set(key, S.picks.indexOf(key) < 0)) ctx.refresh(); };
      tpWire(svg, els, ZI, { done: () => S.submitted, picks: () => S.picks, locked, set, toggle, refresh: () => ctx.refresh() });

      return {
        why: null,
        update() {
          const done = S.submitted, rv = ctx.reveal(), picked = new Set(S.picks);
          /* Answer shown for a count: a right set of parts (the count, from those not tapped), Right with a dashed edge (Hithesh, 20 Nov) */
          const need = typeof spec.accept === 'number' ? spec.accept : 0;
          const missSet = new Set(done && rv && !S.correct && !listMode && need ? els.filter((x) => givenKey[x.z.key] == null && !(within && !within.has(x.z.key)) && !picked.has(x.z.key)).slice(0, need).map((x) => x.z.key) : []);
          els.forEach((e) => {
            const k = e.z.key, given = givenKey[k] != null, out = !given && within && !within.has(k), on = picked.has(k);
            let st = given ? 'given' : out ? 'out' : on ? 'picked' : 'default';
            if (done && !given && !out) {
              if (listMode) st = on ? (want.has(k) ? 'ok' : 'bad') : (want.has(k) && rv && !S.correct ? 'miss' : 'default');
              else if (on) st = S.correct ? 'ok' : 'bad';
              else if (missSet.has(k)) st = 'miss';   // judged by a count: every part tapped is wrong together, red, a cross, one shake (KIT.64; Hithesh, 20 Nov)
            }
            tpPaintZone(e, st, { given, out, on, done, dim: !!focus && !focus.has(k) });
          });
          svg.classList.toggle('locked', done);
          clear.disabled = done || !S.picks.length;
          if (tally) tally.textContent = S.picks.length ? S.picks.length + ' tapped' : '';
        },
      };
    },
  };
}

/* ---------- limits, measured on the rendered component (see the test page notes in the report) ---------- */
AT.limits.tapModel = {
  w: 440, wArea: 366, wBarModel: 480, wCollection: 440, minShort: 24, hit: 44, hitPad: 22,
  note: 'Measured at a 590px host column: the picture is drawn at its own width, 440px at most (strip, bar of wholes, collection and repeat 440px; a bar model 430px, 480px with end labels; the area square 366px; a rectangle 380px; a circle 280px; narrower hosts scale the same picture down, at 320px about 0.7). A part needs 24px on its short side and 44px on its long side (validate() says which part is under). By that rule one whole in equal parts holds 14 parts on a rectangle (340px, 24px each), 16 on a strip (400px), 31 on a circle, and a tiled picture any number that fits 72px tiles. Taps are taken on the part itself, never on a padded zone, because neighbours touch; only separate things (a collection) get a 44px hit circle. A drag paints across parts, so on a touch screen the figure takes the drag (touch-action none): leave room around it to scroll the page.',
};
AT.limits.tapCollection = { things: 20, hard: 40, perRow: 7, cell: 52, note: 'Measured: a collection draws its things 52px apart (Hithesh, 20 Nov, 1.1.3: a 44px tap circle each, 8px between; 7 to a row in 440px, laid out in even rows; a pot row is 64px high for its flower). Before 20 Nov they were 48px apart, 9 to a row, and the heights below are those. Ungrouped, 20 things are 3 rows (180px high), 30 are 4 (228px), 40 are 5 (276px). Ringed in groups the groups wrap 2 to a row of 3 things (15 in 5 groups is 264px high, 20 in 5 is 420px, 12 in 4 groups 186px). About 20 things or fewer is the limit: past that the child counts rather than sees (Visual models (4b) MO-06), so validate() warns at 21 and gives an error past 40. Groups must be equal, so the number of things divides by the number of groups.' };
AT.limits.tapParts = { bars: 6, parts: 12, pieces: 15, cells: 36, rows: 11, cuts: 12, note: 'Measured against the 24px and 44px part rule: at most 6 bars in a bar model (44px high, 26px apart), 12 equal parts in one bar of the model or one row of a fraction chart (25px each in 300px), 15 pieces across a bar of wholes (24px each in 360px, so 5 per whole for 3 wholes), 15 pieces in a repeat-a-piece bar, an area square of 36 cells (6 by 6, 45px each in 270px) or 11 rows or columns of an area square, and 12 pieces from straight cuts.' };

const Q = AT.limits.question, L = AT.limits;
const OP = L.onPicture || { tap: 44, part: 28, things: 24, points: 12, parts: 12, objMin: 40, objMax: 120 };   // 1.1.3 (types-figure.js)
const LIMS = { question: Q, tapModel: L.tapModel, tapCollection: L.tapCollection, tapParts: L.tapParts, onPicture: L.onPicture };

/* ---------- checks (the lab's rules) ---------- */
const len = (x) => String(x == null ? '' : x).length;
const MINE = ['tap_model', 'tap'];
function validate(spec) {
  const w = [], sel = spec.select, SEL = ['pieces', 'rows', 'cols', 'cells', 'parts'];
  if (len(spec.q) > Q.chars) w.push('question is ' + len(spec.q) + ' characters; keep it to ' + Q.chars + ' or fewer');
  if (SEL.indexOf(sel) < 0) w.push('select must be one of ' + SEL.join(', '));
  if (spec.accept == null || (Array.isArray(spec.accept) ? !spec.accept.length : !asCount(spec.accept) || +spec.accept < 1)) w.push('accept must be a count of 1 or more, or a list of keys');
  let M; try { M = makeModel(spec); } catch (e) { w.push('model: ' + e.message); return w; }
  const keys = new Set(M.keys), m = spec.model || {}, tappable = M.zones.filter((z) => !(spec.within && spec.within.map(String).indexOf(z.key) < 0)), givenAll = [];
  (M.given || []).concat(spec.given || []).forEach((g) => { if (!g.select || g.select === sel) (g.keys || []).forEach((k) => givenAll.push(String(k))); });
  if (M.dup.length) w.push('duplicate zone keys: ' + M.dup.join(', '));
  M.zones.forEach((z, i) => { if (!z.label) w.push('zone ' + z.key + ' has no label (a screen reader and the keyboard cannot name it)'); });
  if (!M.desc) w.push('the picture needs a description (figure.description) that names what the answer depends on');
  const kindSel = { whole: ['pieces'], bars: ['pieces'], area: ['cells', 'rows', 'cols'], barmodel: ['parts'], chart: ['parts'], collection: ['pieces', 'parts'], cuts: ['pieces'], repeat: ['pieces'], folded: ['pieces'], zones: SEL };
  if (kindSel[M.kind] && SEL.indexOf(sel) >= 0 && kindSel[M.kind].indexOf(sel) < 0) w.push('a ' + M.kind + ' model is selected by ' + kindSel[M.kind].join(' or ') + ', not ' + sel);
  const list = Array.isArray(spec.accept) ? spec.accept.map(String) : null;
  if (list) list.forEach((k) => { if (!keys.has(k)) w.push('accept key "' + k + '" is not a part of the model'); if (givenAll.indexOf(k) >= 0) w.push('accept key "' + k + '" is a given part (it cannot be tapped)'); });
  (spec.within || []).forEach((k) => { if (!keys.has(String(k))) w.push('within key "' + k + '" is not a part of the model'); });
  (spec.focus || []).forEach((k) => { if (!keys.has(String(k))) w.push('focus key "' + k + '" is not a part of the model'); });
  givenAll.forEach((k) => { if (!keys.has(k)) w.push('given key "' + k + '" is not a part of the model'); });
  if (spec.within && list) list.forEach((k) => { if (spec.within.map(String).indexOf(k) < 0) w.push('within must contain the accept key "' + k + '" (KIT.73)'); });
  const reach = tappable.filter((z) => givenAll.indexOf(z.key) < 0).length;
  if (asCount(spec.accept) && +spec.accept > reach) w.push('accept ' + spec.accept + ' is more than the ' + reach + ' parts that can be tapped');
  if (asCount(spec.accept) && !spec.within && ((M.kind === 'barmodel' && (m.bars || []).length > 1) || givenAll.length || (spec.given || []).length)) w.push('accept is a count and other parts are on the picture: list within so only the step\'s parts can be tapped (KIT.73)');
  Object.keys(spec.slips || {}).forEach((c) => { if (!/^\d+$/.test(c)) w.push('slips key "' + c + '" is not a count'); else if (+c > reach) w.push('slips key "' + c + '" can never be tapped (only ' + reach + ' parts)'); });
  if (M.kind === 'collection') {
    const n = num(m.things, 0), g = num(m.groups, 0);
    if (n > L.tapCollection.hard) w.push(n + ' things; over ' + L.tapCollection.hard + ' is an error, about ' + L.tapCollection.things + ' or fewer');
    else if (n > L.tapCollection.things) w.push(n + ' things; about ' + L.tapCollection.things + ' or fewer (Visual models (4b) MO-06: the child counts instead of seeing)');
    if (g > 1 && n % g) w.push(n + ' things do not split into ' + g + ' equal groups');
  }
  if (M.kind === 'barmodel' && (m.bars || []).length > L.tapParts.bars) w.push((m.bars || []).length + ' bars; at most ' + L.tapParts.bars);
  if (M.kind === 'barmodel' || M.kind === 'chart') (m.bars || m.rows || []).forEach((b, i) => { const p = typeof b === 'number' ? b : num(b.parts != null ? b.parts : b.n, 1); if (p > L.tapParts.parts) w.push('bar ' + (i + 1) + ' has ' + p + ' parts; at most ' + L.tapParts.parts); });
  if ((M.kind === 'bars' || M.kind === 'repeat') && M.zones.length > L.tapParts.pieces) w.push(M.zones.length + ' pieces; at most ' + L.tapParts.pieces);
  if (M.kind === 'area' && sel === 'cells' && M.zones.length > L.tapParts.cells) w.push(M.zones.length + ' cells; at most ' + L.tapParts.cells + ' (KIT.39: past that use the labelled area model)');
  if (M.kind === 'cuts' && M.zones.length > L.tapParts.cuts) w.push(M.zones.length + ' pieces; at most ' + L.tapParts.cuts);
  const scale = M.w / M.vb[0];   // part sizes in px at the declared width
  const shown = [];
  tappable.forEach((z) => { const wpx = (z.bb[2] - z.bb[0]) * scale, hpx = (z.bb[3] - z.bb[1]) * scale, lo = Math.min(wpx, hpx), hi = Math.max(wpx, hpx);
    if ((lo < OP.part || hi < L.tapModel.hit) && !z.hit) shown.push('part ' + z.key + ' is ' + Math.round(wpx) + ' by ' + Math.round(hpx) + 'px at ' + Math.round(M.w) + 'px wide (needs ' + OP.part + 'px on its short side and 44px on its long side, 1.1.3)'); });
  if (shown.length) w.push(shown[0] + (shown.length > 1 ? ' and ' + (shown.length - 1) + ' more' : ''));
  if (M.kind === 'zones') {   // zones the author drew by hand: overlap, and outside the picture
    const vb = [M.vb0 ? M.vb0[0] : 0, M.vb0 ? M.vb0[1] : 0], inter = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), ar = (b) => (b[2] - b[0]) * (b[3] - b[1]);
    for (let i = 0; i < M.zones.length; i++) { const a = M.zones[i];
      if (a.bb[0] < vb[0] - 1 || a.bb[1] < vb[1] - 1 || a.bb[2] > vb[0] + M.vb[0] + 1 || a.bb[3] > vb[1] + M.vb[1] + 1) w.push('zone ' + a.key + ' lies outside the picture');
      for (let j = i + 1; j < M.zones.length; j++) { const b = M.zones[j]; if (['rect', 'circle', 'ellipse'].indexOf(a.shape.kind) < 0 || ['rect', 'circle', 'ellipse'].indexOf(b.shape.kind) < 0) continue; const o = inter(a.bb, b.bb), mn = Math.min(ar(a.bb), ar(b.bb)); if (mn > 0 && o / mn > 0.4) w.push('zones ' + a.key + ' and ' + b.key + ' overlap ' + Math.round(100 * o / mn) + '% (a tap may be ambiguous)'); } }
  }
  /* 1.1.3 (Hithesh, 20 Nov): no more than 24 things to tap in one picture (12 parts of one whole, 12 points); an object 40 to 120px;
     a set in even rows; a running count only when the question is not asking for the count */
  const nTap = tappable.filter((z) => givenAll.indexOf(z.key) < 0).length, dots = tappable.filter((z) => z.shape.kind === 'circle' && !z.disc && 2 * z.shape.r * scale < OP.part).length;
  if (nTap > OP.things) w.push(nTap + ' things to tap in one picture; at most ' + OP.things + ' (a bigger set is asked as a count, or grouped)');
  else if (['whole', 'cuts', 'folded'].indexOf(M.kind) >= 0 && nTap > OP.parts) w.push(nTap + ' parts of one whole to tap; at most ' + OP.parts);
  if (dots > OP.points) w.push(dots + ' points to tap; at most ' + OP.points);
  if (M.kind === 'collection') {
    const z0 = M.zones[0], dpx = z0 && z0.disc ? 2 * z0.disc.r * scale : 0, rowsY = {};
    if (dpx && (dpx < OP.objMin || dpx > OP.objMax)) w.push('each thing is drawn ' + Math.round(dpx) + 'px; an object in a set is ' + OP.objMin + ' to ' + OP.objMax + 'px');
    if (z0 && z0.hit && 2 * z0.hit.r * scale < OP.tap) w.push('a thing\'s tap circle is ' + Math.round(2 * z0.hit.r * scale) + 'px; at least ' + OP.tap + 'px');
    M.zones.forEach((z) => { const y = Math.round(z.disc ? z.disc.cy : z.bb[1]); rowsY[y] = (rowsY[y] || 0) + 1; });
    const cs = Object.keys(rowsY).map((k) => rowsY[k]); if (!(spec.inSteps && num(m.groups, 0) > 1) && cs.some((c) => c !== cs[0])) w.push(num(m.things, 0) + ' things cannot sit in even rows (' + cs.join(' + ') + '): choose a count that splits into rows of 8 or fewer');
    if (m.verb != null && ['plant', 'choose', 'count'].indexOf(m.verb) < 0) w.push('model.verb is plant, choose or count');
  }
  if (spec.tally && /how many|count/i.test(spec.q || '')) w.push('tally: the question asks for the count, so no running count shows (1.1.3)');
  return w;
}

/* ---------- registry and the mount wrapper (spec.fig is the picture under the zones; the engine's side panel is not used) ---------- */
function reply(spec) {
  return (resp, ok) => {
    if (ok) return (spec.why && spec.why.ok) || spec.ok || '';
    const c = String((resp || []).length), sl = spec.slips || {};
    return sl[c] || spec.miss || 'Look at the picture again.';
  };
}
const NEEDS = ['q', 'select', 'accept (a count, or [keys])', 'model{kind,…}'], OPT = ['within[]', 'slips{count:reply}', 'miss', 'focus[]', 'given[{keys,hue,select?}]', 'why', 'ok', 'no', 'hints', 'fig{src|svg} (a picture under model:{kind:"zones"})', 'tally (a running count under the set; only when the question is not asking for the count)', 'inSteps (in Step by step: a collection draws its equal groups)', 'model.verb plant|choose|count (what a tapped object does)'];

const EX = {
  dhokla: { type: 'tap_model', q: 'A dhokla is cut into 8 equal pieces. Shade 3/8 of it.', select: 'pieces', accept: 3, slips: { 8: 'That is the whole dhokla. Take 3 of the 8 pieces.' }, miss: 'Count the pieces: 3 out of 8.', model: { kind: 'whole', shape: 'rect', parts: 8, label: 'Dhokla' }, ok: 'Right: 3 of the 8 equal pieces is 3/8.' },
  circle: { type: 'tap_model', q: 'A roti is cut into 6 equal parts. Shade 1/6.', select: 'pieces', accept: 1, model: { kind: 'whole', shape: 'circle', parts: 6, label: 'Roti' } },
  garden: { type: 'tap_model', q: 'The garden strip has 6 equal beds. Tap the 2 beds with roses (the first two).', select: 'pieces', accept: ['0', '1'], model: { kind: 'whole', shape: 'strip', parts: 6, label: 'Garden' }, miss: 'The roses are in the first two beds, at the left.' },
  /* DL-tappable: a part at least 28 px on its shorter side (Hithesh, 21 Nov; it was 3 km of 5 pieces each, 15 pieces about 24 px wide): 2 km of 4 pieces, 8 pieces of 45 */
  bars: { type: 'tap_model', q: 'A road is 2 km long. Each km is cut into 4 equal pieces. Tap the pieces that make 1/4 of the road.', select: 'pieces', accept: 2, within: Array.from({ length: 8 }, (_, i) => String(i)), slips: { 1: 'That is 1/4 of one km. The road is 2 km: take 1/4 of each km.', 4: 'That is 1 km, half of the road. 1/4 of the road is 2 pieces.', 8: 'That is the whole road.' }, model: { kind: 'bars', wholes: 2, pieces: 4, unit: 'km', total: '2 km' } },
  area: { type: 'tap_model', q: 'The rows show 1/2. Tap 1 of the 3 columns to show 1/3.', select: 'cols', accept: ['0'], model: { kind: 'area', rows: 2, cols: 3, side: '1' }, given: [{ select: 'rows', keys: ['0'], hue: 250 }] },
  cells: { type: 'tap_model', q: 'The square is cut into 4 rows and 5 columns. Tap the cells in the 2nd row and 3rd column that both shadings share.', select: 'cells', accept: ['7'], model: { kind: 'area', rows: 4, cols: 5, side: '1' }, within: ['2', '7', '12'] },
  barmodel: { type: 'tap_model', q: '3/5 of the tank is 360 litres. Tap the 3 parts of the tank bar.', select: 'parts', accept: 3, within: ['0:0', '0:1', '0:2', '0:3', '0:4'], slips: { 5: 'That is the whole tank. Take 3 of the 5 parts.' }, model: { kind: 'barmodel', bars: [{ name: 'Tank', parts: 5, text: '?' }, { name: 'Water', parts: 3, len: 0.6, text: '360' }] } },
  pots: { type: 'tap_model', inSteps: true, q: '15 pots are in 5 equal groups. One group of pots gets flowers (1/5 of 15). Tap them.', select: 'pieces', accept: 3, slips: { 5: 'That is one pot from each group. Take one whole group.' }, model: { kind: 'collection', things: 15, groups: 5, thing: 'pot', noun: 'Pot' } },
  choose: { type: 'tap_model', q: 'Riya gives away 1/3 of her 6 cookies. Choose the cookies she gives away.', select: 'pieces', accept: 2, tally: true, miss: 'Split the 6 cookies into 3 equal groups: how many in one group?', model: { kind: 'collection', things: 6, thing: 'cookie', noun: 'Cookie', verb: 'choose' } },
  cuts: { type: 'tap_model', q: 'A square is cut by one line. Tap one piece: it is half of the square.', select: 'pieces', accept: 1, model: { kind: 'cuts', shape: 'rect', w: 220, h: 220, cuts: [{ v: 0.5 }] } },
  cutcircle: { type: 'tap_model', q: 'Two lines cut the circle through its centre. Tap one quarter.', select: 'pieces', accept: 1, model: { kind: 'cuts', shape: 'circle', r: 100, cuts: [{ v: 0.5 }, { h: 0.5 }] } },
  chart: { type: 'tap_model', q: 'Tap the piece in the thirds row that is the same size as 2 pieces in the sixths row.', select: 'parts', accept: ['1:0'], model: { kind: 'chart', rows: [1, 3, 6] }, within: ['1:0', '1:1', '1:2'] },
  repeat: { type: 'tap_model', q: 'One quarter is laid 4 times. Tap the pieces that are 3/4 of the whole.', select: 'pieces', accept: 3, model: { kind: 'repeat', d: 4, count: 4 } },
  folded: { type: 'tap_model', q: 'The sheet is folded into 6 equal parts and opened. 2 parts are coloured. Tap 2 more to colour 4/6.', select: 'pieces', accept: 2, within: ['2', '3', '4', '5'], model: { kind: 'folded', parts: 6, coloured: ['0', '1'] } },
  focus: { type: 'tap_model', q: 'Tap the 1/6 piece of the pizza that is left.', select: 'pieces', accept: ['3'], focus: ['3', '4', '5'], within: ['3', '4', '5'], model: { kind: 'whole', shape: 'circle', parts: 6, label: 'Pizza' }, given: [{ keys: ['0', '1', '2'], hue: 95 }] },
  zones: { type: 'tap_model', q: 'Tap the two flags that have a star.', select: 'pieces', accept: ['a', 'c'], model: { kind: 'zones', figure: { viewBox: [0, 0, 320, 120], description: 'Four flags in a row. The first and third have a star.', layers: [{ svg: '<rect x="20" y="20" width="60" height="70" rx="6" fill="none" stroke="currentColor"/><rect x="110" y="20" width="60" height="70" rx="6" fill="none" stroke="currentColor"/><rect x="200" y="20" width="60" height="70" rx="6" fill="none" stroke="currentColor"/><path d="M50 40l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z M230 40l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="currentColor"/>' }] }, zones: [{ key: 'a', label: 'First flag', shape: { kind: 'rect', x: 20, y: 20, w: 60, h: 70, rx: 6 } }, { key: 'b', label: 'Second flag', shape: { kind: 'rect', x: 110, y: 20, w: 60, h: 70, rx: 6 } }, { key: 'c', label: 'Third flag', shape: { kind: 'rect', x: 200, y: 20, w: 60, h: 70, rx: 6 } }, { key: 'd', label: 'Fourth flag', shape: { kind: 'rect', x: 270, y: 20, w: 40, h: 70, rx: 6 } }] } },
};
const META = { label: 'Tap or shade the picture model', limits: LIMS, family: 'figure', needs: NEEDS, optional: OPT, example: EX.dhokla, examples: EX };
AT._register('tap_model', tapDef(), META);
AT._register('tap', tapDef(), Object.assign({}, META, { label: 'Tap or shade the picture model (alias of tap_model)', alias_of: 'tap_model', example: Object.assign({}, EX.dhokla, { type: 'tap' }), examples: {} }));

const origMount = AT.mount, origValidate = AT.validate;
AT.mount = function (host, spec, options) {
  if (MINE.indexOf(spec.type) < 0) return origMount.call(AT, host, spec, options);
  if (!options || options.warn !== false) { const w = validate(spec); if (w.length && window.console) console.warn('AnswerTypes ' + spec.type + ': ' + w.join('; ')); }
  const s = Object.assign({}, spec);
  if (s.fig) { s.draw = s.fig; delete s.fig; }
  if (!s.why && (s.ok || s.no)) s.why = { ok: s.ok, no: s.no };
  if (typeof s.reply !== 'function') s.reply = reply(s);
  return origMount.call(AT, host, s, Object.assign({}, options, { warn: false }));
};
AT.validate = (spec) => (MINE.indexOf(spec.type) >= 0 ? validate(spec) : origValidate(spec));
/* ---------- the On the picture targets on a picture this kit does not draw (a visual model's scene) ----------
   Hithesh, 24 Nov 2026: "when any visual model is used in the On your own format and some interaction is expected to be done by the
   student on the shown visual model, the states of the interaction on the visual rendered by the visual model must match exactly with
   the interaction states and behaviour from the 'On the picture' answer type. Including the first time cue."
   So the targets on a model are not drawn by the model and not imitated here: they are drawn, wired and painted by the very functions
   Tap on the figure (figTarget, figPaint: a line, a point, a shape) and Tap the picture model (tpZoneEl, tpPaintZone, tpWire: a part,
   an object) use for their own pictures, in a layer laid over the model's drawing. The model only says where each target is
   (VModels.tapTargets) and keeps the child's picks; its own tap looks give way while the layer is on (.vm-kitted).

     const pt = AnswerTypes.pictureTargets(svg, targets, { picked: key => bool, tap: key => …, locked: key => bool, root })
       targets: [{ key, label, kind: 'line'|'point'|'shape'|'part'|'whole', x1,y1,x2,y2 | x,y | d (+ tf) | disc }]
     pt.sync()            picked or at rest, from the model's picks (after every tap)
     pt.judge({ right, wrong, shown })   after Check: the component's right, wrong (its cross, its one shake) and Answer shown
     pt.rest()            Try again: every target back at rest at once (the component's snap)
     pt.lock(on)          answered: no more taps, the cursor goes
     pt.cue()             the first-time cue: Content Canvas's (firstCue on the layer's practice board: every target pulses twice, the hand taps the
                          first, at 0.5 s and again at 11 s), stopped by the first tap
     pt.show(on)          the layer on (the child answers) or off (the model plays its moves)
     pt.destroy() */
AT.pictureTargets = function pictureTargets(pic, targets, o) {
  o = o || {};
  const F = AT._fig, NSV = 'http://www.w3.org/2000/svg';
  /* the layer is a drawing of its own, laid exactly over the picture and drawn at the components' scale (a unit is 0.8 px, as Tap on
     the figure's 320 x 200 drawing shown 400 px wide), so a line, a band, a cross and a tap area are the components' sizes on screen
     whatever the model's own units; each target's place is mapped from the model's drawing */
  const U = 0.8, host = pic.parentNode; if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
  const svg = document.createElementNS(NSV, 'svg'); svg.setAttribute('class', 'at-ptsvg'); svg.setAttribute('aria-label', 'Picture, to tap'); svg.setAttribute('role', 'group');
  const brd = AT.board(svg); brd.classList.add('at-pic', 'at-ptboard'); host.appendChild(brd);   // the layer's own practice board: CC paints its targets
  const layer = document.createElementNS(NSV, 'g'); layer.setAttribute('class', 'at bare at-ptl');
  const gZ = document.createElementNS(NSV, 'g');
  layer.append(gZ); svg.appendChild(layer);
  const figs = [], zones = [], ZI = {}; let done = false, wired = false, shrink = 1;
  /* EXPERIMENT (guided ladder, local only, 1 Dec 2026; Admin: every tap target at least 44 px on a phone): where the picture is drawn smaller
     than its layout (a phone), a point's or a line's tap area grows by as much, so it stays 44 px on screen */
  const atLeast44 = (f) => { if (!f || !f.hit || !(shrink > 0 && shrink < 1)) return f; const h = f.hit;
    if (h.tagName === 'circle') h.setAttribute('r', (17.6 / shrink).toFixed(2)); else if (h.tagName === 'line') h.setAttribute('stroke-width', (35 / shrink).toFixed(2)); return f; };
  /* where line targets cross, the line nearest the finger takes the tap (G29, the SMEs' 790.4 review, 30 Nov 2026: on NEW-G4-790.4-S1 tile C's
     middle line could not be picked where the diagonal crosses it): each line's 44 px band lies over its neighbours', and the one drawn last
     took every tap near the crossing */
  svg.addEventListener('click', (e) => {
    const f0 = figs.find((f) => f.hit === e.target); if (!f0 || f0.kind !== 'line' || done) return;   /* a line's tap area (it lies over every drawing, apart from its target's group) */
    const m = svg.getScreenCTM(); if (!m) return; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const far = (f) => { const s = f.s, dx = s.x2 - s.x1, dy = s.y2 - s.y1, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / L2)) : 0; return Math.hypot(p.x - (s.x1 + t * dx), p.y - (s.y1 + t * dy)); };
    const near = figs.filter((f) => f.kind === 'line' && f.g && f.g.isConnected).sort((a, b) => far(a) - far(b))[0];
    if (!near || near === f0) return;
    e.stopPropagation(); e.preventDefault(); tapIt(String(near.key)); }, true);   // kept as one array and one map, rebuilt in place, so the wiring always reads the current targets
  const place = () => {
    const pr = pic.getBoundingClientRect(), k = pr.width / (pic.clientWidth || pr.width) || 1, hr = host.getBoundingClientRect(); shrink = k;
    Object.assign(brd.style, { position: 'absolute', left: ((pr.left - hr.left) / k) + 'px', top: ((pr.top - hr.top) / k) + 'px', width: (pr.width / k) + 'px', height: (pr.height / k) + 'px', overflow: 'visible', zIndex: 2 });
    svg.setAttribute('viewBox', '0 0 ' + (pr.width / k * U).toFixed(2) + ' ' + (pr.height / k * U).toFixed(2));
    return (el, x, y) => { const m = el.getScreenCTM(); const p = new DOMPoint(x, y).matrixTransform(m); return [+(((p.x - pr.left) / k) * U).toFixed(2), +(((p.y - pr.top) / k) * U).toFixed(2)]; };
  };
  const outline = (el, map) => {   // a part's outline in the layer's units: its path sampled finely (any transform, any curve), as a polygon
    let n, L; try { L = el.getTotalLength(); } catch (x) { L = 0; }
    if (!(L > 0)) { const b = el.getBBox(); return [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map((p) => map(el, p[0], p[1])); }
    n = Math.max(24, Math.min(360, Math.round(L / 2))); const P = [];
    for (let i = 0; i < n; i++) { const q = el.getPointAtLength(L * i / n); P.push(map(el, q.x, q.y)); } return P; };
  const build = () => {
    gZ.replaceChildren(); [...layer.querySelectorAll(':scope>.at-ixt,:scope>.at-ixhit')].forEach((x) => x.remove()); svg.querySelectorAll(':scope>[data-cc-part=target-mark]').forEach((x) => x.remove());
    figs.length = 0; zones.length = 0; Object.keys(ZI).forEach((k) => delete ZI[k]);
    const map = place(), bs = 10 * U;
    /* only what the picture shows takes a target (Hithesh, 24 Nov 2026, G4 Q34: shape B's lines and the first-time cue showed at the frame's
       right edge before B came in): a target whose middle lies outside the picture's frame waits until the picture brings it in */
    const vb = svg.viewBox.baseVal, inFrame = (q) => q[0] >= -2 && q[1] >= -2 && q[0] <= vb.width + 2 && q[1] <= vb.height + 2;
    (typeof targets === 'function' ? targets() : targets).forEach((t, i) => {
      const key = String(t.key), el = t.el;
      if (t.kind === 'line') { const a = map(el, t.x1, t.y1), b = map(el, t.x2, t.y2);
        if (!inFrame([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])) return;   // a line outside the picture's frame (a row's next shape, before the spotlight reaches it) is not drawn
        const f = atLeast44(F.figTarget(layer, { key, label: t.label, x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, i, () => tapIt(key))); f.key = key; figs.push(f); }
      else if (t.kind === 'point') { const a = map(el, t.x, t.y); if (!inFrame(a)) return; const f = atLeast44(F.figTarget(layer, { key, label: t.label, x: a[0], y: a[1] }, i, () => tapIt(key))); f.key = key; figs.push(f); }
      else {
        const P = outline(el, map), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
        let disc = null; if (t.kind === 'whole') { const c = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2]; disc = { cx: +c[0].toFixed(2), cy: +c[1].toFixed(2), r: +(Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 6 * U).toFixed(2) }; }
        const z = zone(key, t.label || key, { kind: 'poly', pts: P }, { pts: P, bb, from: 'base', disc, verb: t.verb, hit: disc ? { kind: 'circle', cx: disc.cx, cy: disc.cy, r: disc.r } : null });   // an object takes its tap anywhere on its disc
        const e = tpZoneEl(z, zones.length, { bs, hue: null, gZ }); ZI[key] = zones.length; zones.push(e);
        /* lines the model prints on a part (a card's cut, t.over) are copied over the zone, so its picked fill never hides them (Admin, W115, 30 Nov) */
        (t.over || []).forEach((ln) => { const o0 = map(ln, 0, 0), ox = map(ln, 1, 0), oy = map(ln, 0, 1), cs = getComputedStyle(ln);
          const w = document.createElementNS(NSV, 'g'); w.setAttribute('transform', 'matrix(' + [ox[0] - o0[0], ox[1] - o0[1], oy[0] - o0[0], oy[1] - o0[1], o0[0], o0[1]].map((v) => +v.toFixed(4)).join(',') + ')'); w.setAttribute('pointer-events', 'none'); w.setAttribute('class', 'pt-over');
          const c = ln.cloneNode(false); ['id', 'data-key', 'role', 'tabindex'].forEach((a) => c.removeAttribute(a)); ['fill', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'opacity'].forEach((pp) => { const v = cs.getPropertyValue(pp); if (v) c.style.setProperty(pp, v); });
          w.appendChild(c); e.g.appendChild(w); });
        if (disc) {   /* an object: as in the component, the object itself is the zone's base, drawn over its disc, so its reward (count's pop,
                         choose's lift) moves the object; here the object is the model's own drawing, copied into the layer at its place */
          const base = e.g.querySelector('.at-tp-base'), m = el.getScreenCTM(), o0 = map(el, 0, 0), ox = map(el, 1, 0), oy = map(el, 0, 1);
          const wrap = document.createElementNS(NSV, 'g'); wrap.setAttribute('class', 'at-tp-base pt-art');
          const inner = document.createElementNS(NSV, 'g'); inner.setAttribute('transform', 'matrix(' + [ox[0] - o0[0], ox[1] - o0[1], oy[0] - o0[0], oy[1] - o0[1], o0[0], o0[1]].map((v) => +v.toFixed(4)).join(',') + ')');
          const art = el.cloneNode(true); ['role', 'tabindex', 'data-key', 'aria-label', 'aria-pressed', 'data-picked', 'id'].forEach((a) => art.removeAttribute(a)); art.style.visibility = 'visible'; [art, ...art.querySelectorAll('*')].forEach((x) => { x.style.pointerEvents = ''; });
          /* the copy keeps the object's own colours (Hithesh, 25 Nov 2026, M08's G4 Q105: picked diyas came out dark, the copy taking the layer's
             fill): each drawn element's paint, as the model shows it at rest (its picked look held off), is written on the copy itself */
          { const src = [el, ...el.querySelectorAll('*')], dst = [art, ...art.querySelectorAll('*')], held = src.filter((x) => x.hasAttribute && x.hasAttribute('data-picked'));
            held.forEach((x) => x.removeAttribute('data-picked'));
            src.forEach((x, k) => { const y = dst[k]; if (!y || !y.style || x.nodeType !== 1) return; const cs = getComputedStyle(x);
              ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'opacity', 'stroke-dasharray'].forEach((pp) => { const v = cs.getPropertyValue(pp); if (v) y.style.setProperty(pp, v); }); });
            held.forEach((x) => x.setAttribute('data-picked', '')); }
          inner.appendChild(art); wrap.appendChild(inner); if (base) base.replaceWith(wrap); e.base = wrap; e.z.over = true;   // a thing over the model's drawing (data-cc-over)
          el.setAttribute('data-kit-drawn', '');   // the model's own copy rests unseen while the layer is on (.vm-kitted)
        }
      }
    });
    /* each target's tap area is inside it (CC's hover and press are the target's own); only tap areas take taps (types-figure.css) */
    if (zones.length && !wired) { wired = true; tpWire(svg, zones, ZI, {
      done: () => done, picks: () => zones.map((e) => e.z.key).filter((k) => o.picked(k)), locked: (e) => !!(o.locked && o.locked(e.z.key)),
      set: (key, on) => { if (done || (o.locked && o.locked(key)) || !!o.picked(key) === on) return false; o.tap(key); return true; },
      toggle: (key) => tapIt(key), refresh: () => api.sync() }); }
    api.sync();
  };
  const judged = {};
  const tapIt = (key) => { if (done || (o.locked && o.locked(key))) return; o.tap(key); api.sync(); };
  /* a verdict's marks stay until the child's next try (KIT.64): the first tap after one puts every target back at rest first */
  svg.addEventListener('pointerdown', () => { if (!done && Object.keys(judged).length) { if (o.onRetry) o.onRetry(); api.rest(); } }, true);
  const api = {
    svg, layer,
    build,
    sync() { const want = (f) => judged[f.key] || (o.picked(f.key) ? 'picked' : 'rest');
      /* the target in hand on top (Hithesh, 24 Nov, G4 Q100/Q29: a picked or judged line under Q and S): a target leaving rest is drawn after
         those at rest, under the tap areas. It is raised once, before it is painted, and the layer's style is settled in between, so its colour
         runs along it as in Tap on the figure; one already up is not moved again (Hithesh, 26 Nov 2026, G4 Q100: moving a line on every
         tap played its colour at once and replayed the first-time cue on it) */
      const firstHit = layer.querySelector(':scope > .at-ixhit'), up = figs.filter((f) => (f.st || 'rest') === 'rest' && want(f) !== 'rest');
      if (up.length) { up.forEach((f) => layer.insertBefore(f.g, firstHit));
        if (up.some((f) => f.st === 'rest')) { void layer.getBoundingClientRect(); up.forEach((f) => getComputedStyle(f.g.querySelector('.at-ixrun') || f.g).strokeDashoffset); } }   // a target just laid (the layer rebuilt) takes its look at once
      figs.forEach((f) => F.figPaint(f, want(f), done, !!o.picked(f.key)));
      zones.forEach((e) => tpPaintZone(e, judged[e.z.key] || (o.picked(e.z.key) ? 'picked' : (o.locked && o.locked(e.z.key)) ? 'out' : 'default'),
        { given: false, out: !!(o.locked && o.locked(e.z.key)), on: !!o.picked(e.z.key), done, dim: false })); },
    judge(v) { v = v || {}; const put = (ks, fst, zst) => (ks || []).map(String).forEach((k) => { judged[k] = ZI[k] != null ? zst : fst; });
      put(v.right, 'ok', 'ok'); put(v.wrong, 'bad', 'bad'); put(v.shown, 'show', 'miss'); api.sync(); },
    rest() { Object.keys(judged).forEach((k) => delete judged[k]); api.sync(); },
    lock(on) { done = !!on; svg.classList.toggle('locked', done); api.sync(); },
    show(on) { brd.style.display = on ? '' : 'none'; pic.classList.toggle('vm-kitted', !!on); if (on) build(); },
    cue() {
      /* the first-time cue: Content Canvas's practice cue on this layer's board (D2), its clock started once the picture is on screen (the
         step shown, the frame laid out), never while the player plans it unseen; it stops at the child's first tap, and nothing is remembered */
      if (api._cued) return; api._cued = true;
      const shown = () => { const r = svg.getBoundingClientRect(); return svg.isConnected && brd.style.display !== 'none' && r.width > 20 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(svg).visibility !== 'hidden' && !svg.closest('[aria-hidden=true],.pl2-plan'); };
      const start = () => { if (done) return; if (!shown()) { api._t = [setTimeout(start, 250)]; return; } api._cue = AT.cue(host); };
      start();
    },
    destroy() { (api._t || []).forEach(clearTimeout); if (api._cue) api._cue.stop(); brd.remove(); pic.classList.remove('vm-kitted'); },
  };
  /* the layer follows the picture: when the picture moves or scales (the frame fitted, the stage glided, a model fitting its view), it
     is laid again over it, so a target is always on the thing it stands for */
  /* the spotlight's view inside the picture (KIT.26, a row of shapes) moves the drawing without moving the picture: its transform is part of
     the signature (Hithesh, 24 Nov, G4 Q34: shape B's targets stayed where the view had been) */
  const sig = () => { const m = pic.getScreenCTM(), r = pic.getBoundingClientRect(), h = host.getBoundingClientRect(), cam = pic.querySelector(':scope > .vm-cam-view'); return m ? [m.a, m.d, m.e - h.left, m.f - h.top, r.width, r.height].map((v) => v.toFixed(1)).join() + '|' + (cam ? cam.getAttribute('transform') || '' : '') + '|' + tgtSig() : ''; };
  /* EXPERIMENT (the ladder, F2; local only, 1 Dec 2026): on the phone's stacked layout (the picture in a canvas scaled to 0.8) a layer was laid with its
     rings one picture-height below the kites, and took taps meant for the picture; the picture never moved after, so the watch above never laid it
     again. A ring whose middle is off its target's middle by more than 12 px lays the layer again. */
  const tgtSig = () => { const e = zones.find((x) => x.g && x.g.isConnected); if (!e) return ''; const t = pic.querySelector('[role=button][data-key="' + CSS.escape(String(e.z.key)) + '"]'); if (!t) return '';
    const a = e.g.getBoundingClientRect(), b = t.getBoundingClientRect(); if (!a.width || !b.width) return ''; const off = Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2);
    return off > 12 ? 'off' + Date.now() : 'on'; };
  let last = '';
  /* EXPERIMENT (guided ladder, local only, 1 Dec 2026; G4 W110 step 2): the layer was laid while the picture was half its height and the signature
     never moved again, so the lower dot inside the paratha had no target; the layer is laid again whenever its size is not the picture's */
  const offSize = () => { const pr = pic.getBoundingClientRect(), k = pr.width / (pic.clientWidth || pr.width) || 1; return pr.width > 0 && (Math.abs(parseFloat(brd.style.height) - pr.height / k) > 2 || Math.abs(parseFloat(brd.style.width) - pr.width / k) > 2); };
  const watch = () => { if (brd.style.display !== 'none' && svg.isConnected) { const s2 = sig(); if (s2 !== last || offSize()) { last = s2; build(); } } };
  api._w = setInterval(watch, 250);
  pic.addEventListener('vm-cam', () => { last = ''; watch(); });   // the spotlight aimed its view at another figure: lay the targets again at once
  const d0 = api.destroy; api.destroy = () => { clearInterval(api._w); d0(); };
  build(); last = sig();
  return api;
};
AT._tap = { makeModel, judge, validate, splitPoly, kinds: Object.keys(GENS) };   // for the lead's build and the test page

})();
