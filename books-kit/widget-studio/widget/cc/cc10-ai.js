/* CBFDW10 · the AI-proposed moves (KIT.128, 4 Dec 2026; Admin: "Don't raise on the content canvas for now. Just build and add it as AI
   proposed in the appropriate files"). State: ai_proposed, for Design to keep, change or move into Content Canvas. Books' own layer beside
   Design's widget: CBFDW10.js is not changed; nothing of Content Canvas is copied or changed.

   The moves the act presets needed that CBFDW10 did not play (CBFDW10.json `needs`, state "built, ai_proposed"):
     count_copies  Count · the copies laid along the whole, 1, 2, 3 … up to the count (M09-A02 step 2): each copy that makes the whole
                   numbered in turn inside it (Content Canvas's note). And Lay · copies end to end (repeat) then lays them without its
                   landing names or numbers when the count is asked later in the same question (STEP.26: the lay must not show the count
                   before the step that asks it): a quiet update of the chart's labels (labels: none) before Content Canvas's repeat.
     number_upto   Count · the pieces under the marked piece only, 1, 2, 3 … up to the count (M09-A03 step 1): on the chart, only the
                   pieces of the row named (on) that lie under the marked piece are numbered in turn, each numeral under its piece, clear
                   of its name (drawn over the board: Content Canvas's note would flip onto the row above past the chart's frame).
     name_whole    Write · the whole's name, braced over its copies (M09-A01, M09-A02): a brace drawn under (or over) the copies that make
                   the whole, its name at the brace's point; the question's whole_name, else "1 whole". Was a plain label under the
                   picture, and nothing without whole_name.
     lay_tapped    Lay · the row the child tapped, to show it does not fit (M09-A04 step 1, after a wrong answer): the pieces of that row
                   (on: the row, else the first row that does not fit) laid on the marked piece by Content Canvas's layOn, its own
                   verdict (gap, or more) shown, then back.
     judge_fill    Judge · the whole the pieces make, as the closing verdict (M09-A01 claim step): on a whole to fill, the whole copies
                   are laid along, the whole a lay on the chart lands on, or the whole tried that fills, the whole marked right when the
                   pieces make it exactly, wrong when not (Content Canvas's judge), and the verdict written over it in the question's
                   numbers ("5 pieces of 1/5 make 1 whole").

   How it plays: CBFDW10's play(m, ctx) is wrapped (WidgetCC.widget('CBFDW10')). A move composed of Content Canvas's own acts returns them;
   a move that needs the layer returns { ai: 'cc10.<piece>', when, … }. ContentCanvasBoard.validate and .render are wrapped as cc08-ai.js
   wraps them: the cc10 acts are taken out of the spec Content Canvas sees, and the player plays a step's 'before' acts, Content Canvas's
   step, then its 'after' acts. The brace and the numerals under the pieces are the things drawn here, over the board, placed from the parts Content Canvas drew
   (data-cc-part), in its tokens (var(--cc-*)) and timing (--cc-enter, --cc-ease-*), still under reduced motion; the judge and its words are
   Content Canvas's own judge and note. Load it after CBFDW10.js and after cc08-ai.js. */
(function (root) {
'use strict';
var CC = root.WidgetCC, def = CC && CC.widget && CC.widget('CBFDW10'), B = root.ContentCanvasBoard;
if (!def || !B || def.__cc10ai) return;
def.__cc10ai = true;
var NotYet = root.WidgetCCConvert.NotYet, PRE = 'cc10.', F = def.fns;
function ds(p) { return (p.chart_rows || [1, 2, 4]).map(Number).filter(function (d) { return d > 0; }); }
function den(x, dflt) { var d = Array.isArray(x) ? +x[1] : +x; return d > 0 ? d : dflt; }
function lays(p) { var l = p.lays; if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = []; } } return l || []; }
function range(a, n) { var o = []; for (var i = 0; i < n; i++) o.push(a + i); return o; }
var M = function (move, part, index, args) { var x = { component: 'model', move: move, part: part, index: index }; if (args) x.args = args; return x; };
var QUIET_OFF = { component: 'model', update: { labels: 'none' } };

/* the moves of the question in the order they play (its steps' opens and play, then See it done's cards), and where this one stands */
function order(ctx) {
  var c = (ctx && ctx.call) || {}, all = [];
  (c.steps || []).forEach(function (s, i) { (s.opens || []).forEach(function (m, j) { all.push({ at: 'steps[' + i + '].opens', j: j, m: m }); }); (s.play || []).forEach(function (m, j) { all.push({ at: 'steps[' + i + '].play', j: j, m: m }); }); });
  (c.see_it_done || []).forEach(function (l, i) { (l || []).forEach(function (m, j) { all.push({ at: 'see_it_done[' + i + ']', j: j, m: m, see: true }); }); });
  return all;
}
/* a count of the copies asked later in the same form (Step by step, or See it done) */
function countedLater(ctx) {
  var all = order(ctx), k = -1; all.forEach(function (x, i) { if (x.at === (ctx || {}).where && x.j === (ctx || {}).at) k = i; });
  if (k < 0) return false; var see = all[k].see;
  return all.slice(k + 1).some(function (x) { return !!x.see === !!see && x.m && x.m.do === 'count_copies'; });
}
/* See it done asks nothing, so a count it plays later is made as the copies land (B016: each landing counted): the lay counts them, and the
   count's own card then finds the numbers standing */
function seeCounts(ctx) { return /^see/.test((ctx || {}).where || '') && countedLater(ctx); }
function seeCounted(ctx) {
  var all = order(ctx), k = -1; all.forEach(function (x, i) { if (x.at === (ctx || {}).where && x.j === (ctx || {}).at) k = i; });
  return k >= 0 && all[k].see && all.slice(0, k).some(function (x) { return x.see && x.m && x.m.do === 'repeat'; });
}
/* the piece the child measures against on the chart, and a row's pieces that lie under it: { from, n } (n not whole when they do not fit) */
function target(p) { var T = F.markedPiece(p, F.namedLay(p)); if (!T) throw NotYet('the chart marks no piece and names no lay'); return T; }
function span(p, T, r) { var rows = ds(p), dt = rows[T.row], dr = rows[r]; return { from: T.from * dr / dt, n: T.n * dr / dt, d: dr }; }

var play0 = def.play;
def.play = function (m, ctx) {
  var p = Object.assign({}, this.defaults, ctx.params), a = p.arrangement || 'the chart';
  switch (m.do) {
    case 'repeat': {   // STEP.26: the copies land without their names when the count is asked later
      var out = play0.call(this, m, ctx);
      if (a !== 'a piece laid along a whole' || !countedLater(ctx)) return out;
      if (seeCounts(ctx)) out = out.map(function (x) { return x && x.interaction === 'interaction:fraction.repeat' ? Object.assign({}, x, { args: Object.assign({}, x.args, { count: true }) }) : x; });
      return [QUIET_OFF].concat(out);
    }
    case 'count_copies': {
      if (a !== 'a piece laid along a whole') throw NotYet('count_copies on ' + a);
      if (seeCounted(ctx)) return [];   // counted as they landed
      var c = Math.min(F.copiesForWhole(p), +p.copies || F.copiesForWhole(p));   // the row's cells come after the whole's one cell
      return [QUIET_OFF].concat(range(1, c).map(function (i, k) { return M('move:note', 'cell', [i], { text: String(k + 1), role: 'label', place: 'inside' }); }));
    }
    case 'number_upto': {
      if (a !== 'the chart') throw NotYet('number_upto on ' + a);
      var T = target(p), L = F.namedLay(p), r = m.on != null && m.on !== '' ? +m.on : L ? L.row : T.row + 1, s = span(p, T, r);
      if (r === T.row || !(r >= 0 && r < ds(p).length)) throw NotYet('no row ' + m.on + ' to count under the marked piece');
      if (s.from % 1 || s.n % 1) throw NotYet('the pieces of row ' + r + ' do not fit the marked piece exactly');
      var off = F.rowOffset(p, r);
      return [{ ai: PRE + 'numbers', when: 'after', cells: range(off + s.from, s.n) }];   // under the pieces, past the chart's frame (a note there would flip onto the row above)
    }
    case 'name_whole': {
      var text = String(p.whole_name || '1 whole'), br = { ai: PRE + 'brace', when: 'after', text: text };
      if (a === 'a piece laid along a whole') return [Object.assign(br, p.shape === 'circle'
        ? { prefer: 'lay-copy', side: 'under' }   // CBFDW10 v17: a round whole's copies are laid on the whole itself (repeat), so the brace is under it (G4 Q865, Q920)
        : { cells: range(1, F.copiesForWhole(p)), side: 'under' })];
      if (a === 'the chart') { var wl = lays(p).filter(function (x) { return ds(p)[(x.onto || [])[0]] === 1; })[0] || lays(p)[0];
        if (!wl) throw NotYet('the chart names no lay to brace'); var three = wl.pieces.length >= 3;
        return [Object.assign(br, { cells: range(F.rowOffset(p, +wl.pieces[0]) + (three ? +wl.pieces[1] : 0), three ? +wl.pieces[2] : +wl.pieces[1]), side: 'under' })]; }
      if (a === 'a whole to fill') return [Object.assign(br, { prefer: 'lay-copy', cells: [0], side: 'over' })];
      return [Object.assign(br, { prefer: 'fit', side: 'under' })];
    }
    case 'lay_tapped': {
      if (a !== 'the chart') throw NotYet('lay_tapped on ' + a);
      var T2 = target(p), rows = ds(p), fit = F.fittingRows(p, T2), R = m.on != null && m.on !== '' ? +m.on
        : rows.map(function (d, i) { return i; }).filter(function (i) { return i !== T2.row && rows[i] > rows[T2.row] && fit.indexOf(i) < 0; })[0];
      if (R == null || !(R >= 0 && R < rows.length) || R === T2.row) throw NotYet('no row that does not fit to lay');
      var s2 = span(p, T2, R), from = Math.floor(s2.from), n = Math.ceil(s2.n);
      if (from + n > s2.d) n = Math.floor(s2.n); if (n < 1) n = 1;
      return [{ component: 'model', interaction: 'interaction:fraction.layOn', args: { row: R, from: from, n: n, toRow: T2.row, to: T2.from, toN: T2.n } }];
    }
    case 'judge_fill': {   // the whole the pieces make, judged: right when they make it exactly
      var J = { ai: PRE + 'judgeWhole', when: 'after' }, say = function (k, d, of, right) { return k + ' pieces of 1/' + d + (right ? ' make ' : ' do not make ') + of; };
      if (a === 'a whole to fill') { var tray = (p.tray || []).map(Number), d = +p.pieces_to_pick || tray[0] || den(p.piece, 4), k = tray.length ? tray.filter(function (x) { return x === d; }).length : +p.copies || d;
        return [Object.assign(J, { cells: [0], prefer: 'lay-copy', state: k === d ? 'correct' : 'wrong', text: say(k, d, '1 whole', k === d) })]; }
      if (a === 'a piece laid along a whole') { var d2 = F.copiesForWhole(p), k2 = Math.min(+p.copies || d2, d2);
        return [Object.assign(J, { cells: [0], state: k2 === d2 ? 'correct' : 'wrong', text: say(k2, d2, '1 whole', k2 === d2) })]; }
      if (a === 'the chart') { var jl = lays(p).filter(function (x) { return ds(p)[(x.onto || [])[0]] === 1; })[0] || lays(p)[0]; if (!jl) throw NotYet('the chart names no lay to judge');
        var A2 = F.namedLay(p, jl.name), rs = ds(p), dp = rs[A2.row], dor = rs[A2.toRow], ok = A2.n * dor === dp * A2.toN;
        return [Object.assign(J, { cells: [F.rowOffset(p, A2.toRow) + A2.to], state: ok ? 'correct' : 'wrong', text: say(A2.n, dp, dor === 1 ? '1 whole' : '1/' + dor, ok) })]; }
      var d3 = F.copiesForWhole(p);
      return [Object.assign(J, { prefer: 'fit', state: 'correct', text: d3 + ' pieces of 1/' + d3 + ' make the whole' })];
    }
  }
  return play0.call(this, m, ctx);
};

/* ---- the child's pieces tapped on the chart (pickPiece), judged against the step's own key (AI proposed, KIT.128, 5 Dec 2026) ----
   G4 Q563 step 1 (chart_rows [1, 3, 6], no marked piece, tap_rows [2], key 4,5): with no piece marked, the board's rule was "any pieces
   that lie together under one third" (STEP.23), so a wrong first tap (6, 7 or 8) was kept as a pick, the right pair after it was let go
   with no reply and the step stayed open; and 6,7 (under the middle third) was taken and laid there. Where the step's key names the
   pieces (cell places, "4", or "row:place", "2:0"), each tap is judged against that key: a right piece is picked and ringed, a wrong one
   is judged, let go and replied to at once (the page gives the record's slip, else its miss), so the child can always reach the key. */
function keyCells(p, inp, targets) {
  var acc = inp && Array.isArray(inp.accept) ? inp.accept.map(String) : null; if (!acc || !acc.length) return null;
  var cells = acc.map(function (k) {
    if (/^\d+$/.test(k)) return +k;
    var m = k.match(/^(\d+):(\d+)$/); if (m && +m[1] < ds(p).length && +m[2] < ds(p)[+m[1]]) return F.rowOffset(p, +m[1]) + +m[2];
    return -1;
  });
  return cells.every(function (i) { return targets.indexOf(i) >= 0; }) ? cells.filter(function (i, k) { return cells.indexOf(i) === k; }) : null;
}
var onModel0 = def.onModel;
def.onModel = function (s, ctx) {
  var out = onModel0.apply(this, arguments), ex = out && out.expect, p = Object.assign({}, this.defaults, ctx.params);
  if (!ex || (p.arrangement || 'the chart') !== 'the chart' || ex.gesture !== 'tap' || ex.part !== 'cell' || ex.picks !== 'add' || !Array.isArray(ex.targets)) return out;
  var want = keyCells(p, (ctx.step || {}).input, ex.targets); if (!want) return out;
  ex.right = { 'in': ['index', { lit: want }] }; ex.until = { '==': ['count', want.length] };
  return out;
};
/* a picked piece shows its pick: Content Canvas's own ring (piece-picked, in the base hue round the piece, clear of its name) waits hidden
   on every piece and the tap fades it in (rings, onModel's respond). The rings were drawn only for a question with a `tappable` value,
   which no chart question carries, so a piece tapped showed only the focus ring; a chart whose child taps pieces (tap_rows) rings them */
var rings0 = def.rings;
def.rings = function (p, comp) {
  if (!this.taps(p) && (p.arrangement || 'the chart') === 'the chart' && (p.tap_rows || []).length) return rings0.call(this, Object.assign({}, p, { tappable: 'pieces' }), comp);
  return rings0.apply(this, arguments);
};

/* ---- the board: the cc10 acts out of the spec Content Canvas sees, played around each step ---- */
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf(PRE) === 0; };
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {};
  (clean.steps || []).forEach(function (s) {
    [['do', s.do], ['afterRight', (s.afterRight || {}).do]].forEach(function (l) {
      if (!l[1]) return; var keep = [];
      l[1].forEach(function (a) { if (mine(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[a.when === 'before' && l[0] === 'do' ? 'before' : 'after'].push(a); } else keep.push(a); });
      if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; } else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
    });
    var ex = s.expect || {};
    if (mine(ex.play)) { (ai[s.id] = ai[s.id] || { before: [], after: [] }).after.push(ex.play); var cc = ((s.afterRight || {}).do || [])[0]; if (cc) ex.play = JSON.parse(JSON.stringify(cc)); else delete ex.play; }
  });
  return { spec: clean, ai: ai };
}
var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
var validate0 = B.validate, render0 = B.render;
W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
  if (!p || p.ok === false) return p;
  var L = { el: el, made: [] }, play0 = p.play, destroy0 = p.destroy;
  p.play = function (id, o) {
    var a = sp.ai[id] || { before: [], after: [] };
    return run(L, a.before).then(function () { return play0.call(p, id, o); }).then(function (x) { return run(L, a.after).then(function () { return x; }); });
  };
  p.destroy = function () { L.made.forEach(function (n) { n.remove(); }); L.made = []; return destroy0 ? destroy0.apply(p, arguments) : undefined; };
  return p;
};
root.ContentCanvasBoard = W;
function run(L, acts) { return (acts || []).reduce(function (pr, a) { return pr.then(function () { var f = PIECES[a.ai.slice(PRE.length)]; return f ? f(L, a) : null; }); }, Promise.resolve()); }

/* ---- the pieces ---- */
var CSS = [
  '.cc10-ai-layer{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:visible}',
  '.cc10-ai-layer svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
  // the board draws in Content Canvas's own tokens whatever the page's theme: what the layer draws sits on its surface (a halo)
  '.cc10-ai-brace{fill:none;stroke:var(--cc-ink);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 1.5px var(--cc-surface)) drop-shadow(0 0 1.5px var(--cc-surface))}',
  '.cc10-ai-end{stroke:var(--cc-ink);stroke-width:3;stroke-linecap:round;filter:drop-shadow(0 0 1.5px var(--cc-surface))}',
  '.cc10-ai-name{font:700 16px system-ui,sans-serif;fill:var(--cc-ink);paint-order:stroke;stroke:var(--cc-surface);stroke-width:5px;stroke-linejoin:round}'
].join('\n');
function style() { if (document.getElementById('cc10-ai-css')) return; var s = document.createElement('style'); s.id = 'cc10-ai-css'; s.textContent = CSS; document.head.appendChild(s); }
var reduced = function () { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function ms(el, name, dflt) { var C = root.ContentCanvas;   // Content Canvas's own token and reduced motion (its pacing, its host's reducedMotion)
  if (C && C.token && C.reduced) return C.reduced() ? 0 : (C.token(el, name) || dflt);
  var v = (getComputedStyle(el).getPropertyValue(name) || '').trim(), n = parseFloat(v); return reduced() ? 0 : isNaN(n) ? dflt : /ms$/.test(v) ? n : n * 1000; }
function tok(el, name, dflt) { return (getComputedStyle(el).getPropertyValue(name) || '').trim() || dflt; }
/* D9 (Hithesh, 7 Dec 2026): every move this layer plays is Content Canvas's own, called by name (countBadge's numerals, draw, fadeIn,
   leave, note); what it still draws itself is asked of Content Canvas (docs/rule-corrections/D9-cc-asks-cc09-cc10.md) */
var CC = function () { return root.ContentCanvas; };
function layer(L) {
  if (L.box && L.box.isConnected) return L; style();
  if (getComputedStyle(L.el).position === 'static') L.el.style.position = 'relative';
  var box = document.createElement('div'); box.className = 'cc10-ai-layer'; box.setAttribute('aria-hidden', 'true');
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); box.appendChild(svg); L.el.appendChild(box);
  L.box = box; L.svg = svg; L.NS = NS; L.made.push(box); return L;
}
/* the board in the page's own layout px, not on screen (as cc08-ai.js): a board in a scaled container (PBPlayer2's canvas, transform:
   scale(k)) is measured on screen k times its layout size, and this layer is drawn in layout px. pageK is el's screen px per layout px */
function pageK(el) { var w = el && el.offsetWidth, b = w ? el.getBoundingClientRect().width : 0; return w && b ? b / w : 1; }
function lrect(n, el) { var r = n.getBoundingClientRect(), z = pageK(el); return z === 1 ? r : { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z }; }
function union(L, nodes) {
  var R = lrect(L.el, L.el), u = null;
  nodes.forEach(function (n) { var r = lrect(n, L.el); if (!r.width && !r.height) return; var x1 = r.left - R.left, y1 = r.top - R.top, x2 = x1 + r.width, y2 = y1 + r.height;
    u = u ? { x1: Math.min(u.x1, x1), y1: Math.min(u.y1, y1), x2: Math.max(u.x2, x2), y2: Math.max(u.y2, y2) } : { x1: x1, y1: y1, x2: x2, y2: y2 }; });
  return u;
}
var cellsOf = function (el, idx) { var want = (idx || []).map(String); return [].slice.call(el.querySelectorAll('[data-cc-part="cell"]')).filter(function (n) { return want.indexOf(n.getAttribute('data-i')) >= 0; }); };
var PIECES = {
  /* pieces numbered 1 to k in turn, each numeral under its piece (clear of the piece's own name), a quick beat apart */
  numbers: function (L, a) {
    var el = L.el, nodes = cellsOf(el, a.cells); if (!nodes.length) return null;
    // Content Canvas's countBadge (side below, no box, kept, quick): each numeral drawn under its piece in the piece's own figure, with its
    // tick, a quick beat apart (D9 ask B2, switched); each is the widget's to take away with the rest of its marks
    var svg = nodes[0].ownerSVGElement, was = svg ? [].slice.call(svg.querySelectorAll('text.cc-count-num')) : [];
    var tag = function () { if (!svg) return; [].slice.call(svg.querySelectorAll('text.cc-count-num')).filter(function (t) { return was.indexOf(t) < 0 && !t.hasAttribute('data-cc10'); })
      .forEach(function (t) { t.setAttribute('data-cc10', 'number'); L.made.push(t); }); };
    var mo = svg && root.MutationObserver ? new MutationObserver(tag) : null; if (mo) mo.observe(svg, { childList: true, subtree: true });
    return Promise.resolve(CC().countBadge(nodes, { side: 'below', box: false, keep: true, pace: 'quick' })).then(function (r) { tag(); if (mo) mo.disconnect(); return r; }, function (e) { if (mo) mo.disconnect(); throw e; });
  },
  /* a brace under (or over) the copies that make the whole, its name at the brace's point */
  brace: function (L, a) {
    var el = L.el, nodes = [];
    if (a.prefer === 'lay-copy') nodes = [].slice.call(el.querySelectorAll('[data-cc-part="lay-copy"]'));
    if (a.prefer === 'fit') nodes = [].slice.call(el.querySelectorAll('[data-fit="fills"]'));
    if (!nodes.length && a.cells) nodes = cellsOf(el, a.cells);
    if (!nodes.length) nodes = [].slice.call(el.querySelectorAll('[data-cc-part="whole"]'));
    var u = union(L, nodes); if (!u) return null; layer(L); u = braceRoom(L, u, a.side !== 'over');   // clear of the names under (or over) the copies
    var under = a.side !== 'over', k = under ? 1 : -1, x1 = u.x1 + 2, x2 = u.x2 - 2, mx = (x1 + x2) / 2;
    // a whole near the board's foot leaves no room under it: the brace is drawn close and shallow, its name still inside (G4 Q865's
    // "the whole shape" was cut off at the bottom)
    var room = under ? L.el.offsetHeight - u.y2 : 99, tight = room < 54, gap = tight ? 2 : 8, r = Math.min(tight ? Math.max(4, (room - 19) / 2) : 12, (x2 - x1) / 4), y0 = under ? u.y2 + gap : u.y1 - gap;
    var d = 'M' + x1 + ' ' + y0 + 'q0 ' + k * r + ' ' + r + ' ' + k * r + 'H' + (mx - r) + 'q' + r + ' 0 ' + r + ' ' + k * r + 'q0 ' + -k * r + ' ' + r + ' ' + -k * r + 'H' + (x2 - r) + 'q' + r + ' 0 ' + r + ' ' + -k * r;
    var path = document.createElementNS(L.NS, 'path'); path.setAttribute('d', d); path.setAttribute('class', 'cc10-ai-brace'); path.setAttribute('data-cc10', 'brace'); L.svg.appendChild(path);
    var t = document.createElementNS(L.NS, 'text'); t.textContent = a.text; t.setAttribute('class', 'cc10-ai-name'); t.setAttribute('data-cc10', 'brace-name'); t.setAttribute('text-anchor', 'middle');
    t.setAttribute('x', mx); t.setAttribute('y', under ? y0 + 2 * r + (tight ? 13 : 18) : y0 - 2 * r - 8); t.style.opacity = 0; L.svg.appendChild(t);
    // the brace drawn in by Content Canvas's draw (--cc-draw, --cc-ease-move, its scratch), then its name by Content Canvas's fadeIn
    return CC().draw(path).then(function () { return CC().fadeIn([t]); }).then(function () { t.style.opacity = 1; });
  },
  /* the whole filled, judged: Content Canvas's judge on it, and its note with the verdict in the question's numbers */
  judgeWhole: function (L, a) {
    var C = root.ContentCanvas, el = L.el; if (!C) return null;
    var whole = (a.prefer === 'fit' ? [].slice.call(el.querySelectorAll('[data-fit="fills"]')) : []).concat(cellsOf(el, a.cells), [].slice.call(el.querySelectorAll('[data-cc-part="whole"]'))).filter(function (n) { return n.ownerSVGElement; });
    if (!whole.length) return null;
    var copies = a.prefer !== 'lay-copy' ? [] : [].slice.call(el.querySelectorAll('[data-cc-part="lay-copy"]')).filter(function (n) { return n.ownerSVGElement === whole[0].ownerSVGElement; });
    return Promise.resolve(C.judge(whole[0], a.state, { at: 'beside' })).then(function () { return C.note(whole.slice(0, 1).concat(copies), { text: a.text, role: 'verdict', place: 'over' }); });
  }
};
/* ==== AI proposed (KIT.128, 6 Dec 2026), for Design to keep, change or move into Content Canvas: pictures that read as the question
   means them. G4 Q265 (NEW-G4-792.2-S2, M09-A01 way g7): a strip Q, 1/3 of its band, tried on bands A (4 strips long), B (2) and C (3).
   The faults, and what this part does (its own functions; Content Canvas's components, moves and tokens only):
   1 a piece tried on wholes: the copies were drawn white in the whole's ink, so the gap left on band A read as a fourth laid strip.
     The piece and its copies are now in the piece's fill (Content Canvas's own `shaded` on the cut shape), the gap the whole's
     plain surface;
   2 the copies were laid row by row (Content Canvas's layCopies with n), so the third copy on band B was parked under its first
     cell. On a band (a whole as high as the piece) the copies are laid end to end from its left edge, in its row, each at its place
     (layCopies' own `at`), so one that does not fit runs on past the right end;
   3 the piece carried no name and no size: CBFDW10.js's triedNames writes the piece's name (piece_name) and its 1/n on it, and on a
     band each laid copy shows its 1/n too (drawn here, over the board, after the copies land);
   4 the bands stood side by side in a small row, each from its own left edge: bands are stacked one per row from one shared left
     edge, the piece in the top row, as large as the board allows (faces laid out here; wholes_lay "row" keeps the row), each
     band's letter moved to the left of its row (a style rule on Content Canvas's own name);
   5 a try lays a given number of copies (the move's `copies`: G4 Q265's 2 on B, 4 on A), else the piece's bottom number.
   And, on a piece laid along a whole (G4 Q245 NEW-G4-791.6-S1, G4 Q248 NEW-G4-791.6-S4, G4 Q830 BOOK-Q-35666-hots102-2):
   6 the end dots stood from the opening of every form, On your own and See it done too, and See it done kept the wrong ones on every
     card (SEE.41): they wait hidden until the step that taps them opens; See it done shows only the dots its right path names, at its card;
   7 copies laid before a later count kept no name: they keep their 1/n (labels unit), the count's numbers written under them (the
     numbers piece, as number_upto writes them);
   8 the whole's brace covered the landing names under the copies, and wrote the whole's name a second time: the brace goes below
     every name under the copies, and the whole's own row name gives way to it.
   And on the chart:
   9 write printed the lay's equivalence the other way round from the question (G4 Q548: "3/9 = 1/3" for its "1/3 = 3/9"): it is written in the
     order the step's (or the card's, or the question's) own words give it. ==== */
var TRYW = 'a piece tried on wholes', ALONG = 'a piece laid along a whole';
/* a face given as a path of straight lines (M L H V Z, either case) as its points; null for a curve or anything else */
function pathPts(d) {
  var t = String(d || '').match(/[MmLlHhVvZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|[A-Za-z]/g) || [], i = 0, c = '', x = 0, y = 0, o = [];
  var num = function () { var v = +t[i++]; if (!isFinite(v)) throw 0; return v; };
  try {
    while (i < t.length) {
      if (/^[A-Za-z]$/.test(t[i])) { c = t[i++]; if (!/[MmLlHhVvZz]/.test(c)) return null; if (/z/i.test(c)) continue; }
      var r = c === c.toLowerCase();
      if (/m|l/i.test(c)) { var a = num(), b = num(); x = r ? x + a : a; y = r ? y + b : b; if (/m/i.test(c)) c = r ? 'l' : 'L'; }
      else if (/h/i.test(c)) { var h = num(); x = r ? x + h : h; } else if (/v/i.test(c)) { var v = num(); y = r ? y + v : v; } else return null;
      o.push([x, y]);
    }
  } catch (e) { return null; }
  return o.length > 2 ? o : null;
}
function ptsBox(r) { var xs = r.map(function (q) { return q[0]; }), ys = r.map(function (q) { return q[1]; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; }
/* an upright rectangle: every point on its box's edge, the box's four corners among them */
function rectBox(r) {
  if (!r) return null; var b = ptsBox(r), e = 1e-6 * (b[2] - b[0] + b[3] - b[1]) + 1e-9, on = function (q) { return (Math.abs(q[0] - b[0]) < e || Math.abs(q[0] - b[2]) < e) || (Math.abs(q[1] - b[1]) < e || Math.abs(q[1] - b[3]) < e); };
  var corner = function (cx, cy) { return r.some(function (q) { return Math.abs(q[0] - cx) < e && Math.abs(q[1] - cy) < e; }); };
  return r.every(on) && corner(b[0], b[1]) && corner(b[2], b[1]) && corner(b[2], b[3]) && corner(b[0], b[3]) && b[2] > b[0] && b[3] > b[1] ? b : null;
}
/* the bands: the piece and every whole an upright rectangle, each whole as high as the piece (within 4%), no copies turned. null else */
function bands(p) {
  if ((p.arrangement || '') !== TRYW || Object.keys(p.turned_copies || {}).length) return null;
  var P = rectBox(pathPts(p.piece_shape)), W = (p.candidate_wholes || []).map(function (w) { return rectBox(pathPts(w.outline)); });
  if (!P || !W.length || W.some(function (b) { return !b || Math.abs((b[3] - b[1]) - (P[3] - P[1])) > 0.04 * (P[3] - P[1]); })) return null;
  return { P: P, W: W };
}
/* the bands stacked one per row from one shared left edge, the piece in the top row, in the board's 440 x 280: each face's corners, its
   box, and where each band's letter stands (left of its row). The longest row (a whole, or the piece's copies run past a band's end) fits */
var BOARD = { w: 440, h: 280, left: 48, right: 16, gap: 18, edge: 22 };
function stackLayout(p) {
  if (p.wholes_lay === 'row') return null; var S = bands(p); if (!S) return null;
  var n = den(p.piece, 4), pw = S.P[2] - S.P[0], all = [S.P].concat(S.W), H = all.reduce(function (t, b) { return t + b[3] - b[1]; }, 0);
  var ext = Math.max.apply(0, all.map(function (b) { return b[2] - b[0]; }).concat([n * pw]));
  var s = Math.min((BOARD.w - BOARD.left - BOARD.right) / ext, (BOARD.h - 2 * BOARD.edge - BOARD.gap * (all.length - 1)) / H);
  var y = (BOARD.h - (H * s + BOARD.gap * (all.length - 1))) / 2, out = { s: s, boxes: [], faces: [], letterX: BOARD.left - 18 };
  all.forEach(function (b) {
    var bx = [BOARD.left, y, BOARD.left + (b[2] - b[0]) * s, y + (b[3] - b[1]) * s].map(function (v) { return +v.toFixed(2); });
    out.boxes.push(bx); out.faces.push([[bx[0], bx[1]], [bx[2], bx[1]], [bx[2], bx[3]], [bx[0], bx[3]]]); y += (b[3] - b[1]) * s + BOARD.gap;
  });
  return out;
}
/* where k copies of the piece lie on band w, end to end from its left edge in its row: each copy's middle (layCopies' `at`) */
function copiesAlong(L, w, k) { var P = L.boxes[0], B = L.boxes[w], pw = P[2] - P[0], my = (B[1] + B[3]) / 2, o = []; for (var i = 0; i < k; i++) o.push([+(B[0] + (i + 0.5) * pw).toFixed(2), +my.toFixed(2)]); return o; }
/* the piece's size as the question gives it: 1/n, or n/d */
function pieceSays(p) { var pc = Array.isArray(p.piece) ? p.piece : [1, p.piece]; return (+pc[0] || 1) + '/' + (+pc[1] || den(p.piece, 4)); }

var compose2 = def.compose;
def.compose = function (p) {
  var out = compose2.apply(this, arguments), q = p || {};
  if ((q.arrangement || '') !== TRYW || !out || !out[0] || !out[0].values) return out;
  var v = out[0].values; v.shaded = [0];   // 1: the piece and its copies in the piece's fill; the whole's gap stays its plain surface
  var L = stackLayout(q); if (L) { v.faces = L.faces; v.faceRow = false; }   // 4: the bands stacked from one left edge
  return out;
};
/* B086: a round whole whose dashed outline the question turns off (whole_outline off: G4 Q865, a quarter of a circle, "Which is the whole
   shape?") is the answer itself: only the piece is given; the whole is never drawn ready made, the copies laid make it. Any shape (CBFDW10
   v19, AI proposed, KIT.128, 14 Dec 2026; G4 NEW-G4-792.3-Z16-1: a strip, Tara's skipping rope, stood as an empty band of 3 lengths from the
   opening, before step 1 asked for it) */
function wholeAsked(p) { return (p.arrangement || '') === ALONG && (p.whole_outline === 'off' || p.whole_outline === false); }
var aiLayer2 = def.aiLayer;
def.aiLayer = function (p) {
  var a = aiLayer2.apply(this, arguments), q = Object.assign({}, this.defaults, p || {});
  if (!a && wholeAsked(q)) return { kind: 'cc10-along', noWhole: true };
  if (!a || a.kind !== 'cc10-tries') return a;
  var L = stackLayout(p || {}); if (!L) return a;
  /* 3, 4: each band's letter left of its row (how far Content Canvas's name moves), and the copies' own name */
  return Object.assign({}, a, { bands: { copy: pieceSays(q), letters: L.boxes.slice(1).map(function (b, k) { return { i: k + 1, dx: +(L.letterX - (b[0] + b[2]) / 2).toFixed(2) }; }) } });
};
/* 9: the two fractions of an equivalence, in the order the words around this move write them ("1/3 = 3/9"); null when none do */
function sayOrder(ctx, f1, f2) {
  var it = (ctx && ctx.item) || {}, st = (ctx && ctx.step) || null, where = String((ctx && ctx.where) || ''), see = where.match(/^see_it_done\[(\d+)\]/), texts = [];
  var step = st && st.index != null ? (it.steps || [])[st.index] : null; if (step) texts.push(step.ask, step.reason);
  if (see) { var cd = (((it.see || {}).cards) || [])[+see[1]]; if (cd) texts.push(cd.say, cd.reads); }
  (it.steps || []).forEach(function (x) { texts.push(x.ask, x.reason); });
  texts.push(it.stem, ((it.outro || {}).answer_line));
  var esc = function (f) { return f.replace('/', '\\s*/\\s*'); }, A = new RegExp(esc(f1) + '\\s*=\\s*' + esc(f2)), Z = new RegExp(esc(f2) + '\\s*=\\s*' + esc(f1));
  for (var i = 0; i < texts.length; i++) { var t = String(texts[i] || ''); if (A.test(t)) return [f1, f2]; if (Z.test(t)) return [f2, f1]; }
  var lead = new RegExp('(^|[^0-9/])(' + esc(f1) + '|' + esc(f2) + ')\\s*=');   // "1/3 = ?" in the question: that one first
  for (var j = 0; j < texts.length; j++) { var m = String(texts[j] || '').match(lead); if (m) return m[2].replace(/\s/g, '') === f2 ? [f2, f1] : [f1, f2]; }
  return null;
}
var play2 = def.play;
def.play = function (m, ctx) {
  var p = Object.assign({}, this.defaults, ctx.params), a = p.arrangement || 'the chart';
  if (a === TRYW && m.do === 'try') {   // 2, 5
    var given = m.copies != null && m.copies !== '', k = given ? +m.copies : F.copiesForWhole(p);
    if (given && !(k >= 1 && k <= 48 && k % 1 === 0)) throw NotYet('try: copies is how many copies to lay, a whole number from 1 to 48');
    var out = play2.call(this, m, ctx), L = stackLayout(p), w = F.wholeIndex(p, m.on);
    if (given && out.length !== 1) throw NotYet('try: a count of copies on a whole the question lays turned copies on');
    if (L && w > 0) out = [Object.assign({}, out[0], { args: { part: 0, onto: w, at: copiesAlong(L, w, k) } })];
    else if (given) out = [Object.assign({}, out[0], { args: Object.assign({}, out[0].args, { n: k }) })];
    return out;
  }
  var res = play2.call(this, m, ctx);
  if (a === ALONG && (m.do === 'repeat' || m.do === 'count_copies')) {   // 7: the copies keep their 1/n; the count is written under them
    var cells = [], kept = res.map(function (x) { return x && x.update && x.update.labels === 'none' ? { component: 'model', update: { labels: 'unit' } } : x; })
      .filter(function (x) { if (m.do === 'count_copies' && x && x.move === 'move:note' && (x.args || {}).place === 'inside') { cells = cells.concat(x.index); return false; } return true; });
    return cells.length ? kept.concat([{ ai: PRE + 'numbers', when: 'after', cells: cells }]) : kept;   // under each copy, clear of its 1/n (a note under flips onto the row above)
  }
  if (a === ALONG && m.do === 'name_whole' && p.row_names !== 'off' && p.whole_name)   // 8: the whole's row already says this name
    return res.map(function (x) { return x && x.ai === PRE + 'brace' ? Object.assign({}, x, { rowName: true }) : x; });
  if (a === 'the chart' && m.do === 'write') return res.map(function (x) {   // 9
    var g = x && x.slot === 'label' && String(x.text || '').match(/^(\d+\/\d+) = (\d+\/\d+)$/); if (!g) return x;
    var o = sayOrder(ctx, g[1], g[2]); return o ? Object.assign({}, x, { text: o[0] + ' = ' + o[1] }) : x;
  });
  return res;
};

/* 8: the brace stands clear of every name, number or dot under (or over) the copies it spans */
function braceRoom(L, u, under) {
  var R = lrect(L.el, L.el), mine = L.box;
  [].slice.call(L.el.querySelectorAll('svg text, svg [data-cc-part="dot"], svg [data-cc-part="label"]')).forEach(function (n) {
    if (mine && mine.contains(n) && !/^(number|copy-name)$/.test(n.getAttribute('data-cc10') || '')) return; var r = lrect(n, L.el);   // the layer's own numbers count if (!r.width && !r.height) return;
    var x1 = r.left - R.left, x2 = x1 + r.width, y1 = r.top - R.top, y2 = y1 + r.height; if (x2 < u.x1 || x1 > u.x2) return;
    if (under && y1 >= u.y2 - 2 && y1 < u.y2 + 48) u = Object.assign({}, u, { y2: Math.max(u.y2, y2) });
    if (!under && y2 <= u.y1 + 2 && y2 > u.y1 - 48) u = Object.assign({}, u, { y1: Math.min(u.y1, y1) });
  });
  return u;
}
var brace2 = PIECES.brace;
PIECES.brace = function (L, a) {
  if (a.rowName) [].slice.call(L.el.querySelectorAll('svg text')).forEach(function (n) {   // the whole's own name gives way to the brace's
    if ((!L.box || !L.box.contains(n)) && String(n.textContent).trim() === String(a.text).trim()) { var C = root.ContentCanvas;   // Content Canvas's leave, kept in place at 0
      C.leave([n], { hide: false }).then(function () { n.style.opacity = 0; }); }
  });
  return brace2(L, a);
};

/* ---- CBFDW10 v18 (AI proposed, KIT.128, 14 Dec 2026; BOOK-Q-35667-ch09-we128-1 to -3, "How many halves (thirds, fourths) are there in a
   whole?" on a round whole): end dots round a circle laid along. Content Canvas stands dots on bar rows only, so the layer draws them on the
   piece's circle, the row the copies are laid round: dot k where k copies end, clockwise from the top as the copies go (at d/n, the whole,
   the top again); a dot past one lap stands on a second ring just outside the rim, so it never sits on a dot of the first lap. Each is a
   Content Canvas-looking dot (data-cc-part dot, data-i its place in end_dots), in the figure itself, so the board's own tap step arms it,
   judges it and marks it (its gesture's part dot), and the dots wait hidden as the bar's do (6). Drawn again when the figure is ---- */
function circleDots(el, A) {
  var draw = function () {
    var row = [].slice.call(el.querySelectorAll('[data-cc-part="row"][data-r="1"]')).filter(function (n) { return !n.closest('[data-cc-zoom]'); })[0];
    var s = row && row.ownerSVGElement; if (!s) return;
    var b = row.getBBox(), sig = [b.x, b.y, b.width, b.height].map(function (v) { return v.toFixed(1); }).join(' '), have = s.querySelector('[data-cc10="circle-dots"]');
    if (have && have.getAttribute('data-for') === sig && have.parentNode === s) return;
    var cx = b.x + b.width / 2, cy = b.y + b.height / 2, r = Math.min(b.width, b.height) / 2, lap = A.d / A.n, NS = 'http://www.w3.org/2000/svg';
    if (have) have.remove(); var g = document.createElementNS(NS, 'g'); g.setAttribute('data-cc10', 'circle-dots'); g.setAttribute('data-for', sig);
    A.circleDots.forEach(function (o, i) { var t = -Math.PI / 2 + 2 * Math.PI * o.at / lap, rr = o.at > lap ? r + 16 : r, c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', (cx + rr * Math.cos(t)).toFixed(2)); c.setAttribute('cy', (cy + rr * Math.sin(t)).toFixed(2)); c.setAttribute('r', 7);
      c.setAttribute('class', 'cc-dot cc10-round-dot'); c.setAttribute('data-cc-part', 'dot'); c.setAttribute('data-i', i); c.setAttribute('data-at', o.at); g.appendChild(c); });
    s.appendChild(g);
  };
  draw(); if (typeof MutationObserver === 'function') { var q = false; new MutationObserver(function () { if (q) return; q = true; setTimeout(function () { q = false; draw(); }, 0); }).observe(el, { childList: true, subtree: true }); }
}
/* ---- the board: the bands' letters and copies' names (3, 4), the end dots held back (6) ---- */
var B2 = root.ContentCanvasBoard, W2 = {}; Object.keys(B2).forEach(function (k) { W2[k] = B2[k]; });
var lookSeq = 0;
function modelValues(spec) { var c = ((spec || {}).components || []).filter(function (x) { return x.id === 'model'; })[0]; return (c && c.values) || {}; }
/* the dots a step's acts name (part dot, its index or indices) */
function dotsNamed(st) { var o = []; (function walk(x) { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(walk); return; }
  if (/^dot(-hit)?$/.test(x.part) && x.index != null) [].concat(x.index).forEach(function (i) { if (o.indexOf(+i) < 0 && isFinite(+i)) o.push(+i); });
  Object.keys(x).forEach(function (k) { walk(x[k]); }); })(st); return o; }
var usesDots = function (st) { return /"part":"dot(-hit)?"/.test(JSON.stringify(st || {})); };
W2.render = function (el, spec, cat, opts) {
  var pl = B2.render.call(B2, el, spec, cat, opts), src = (spec || {}).source || {};
  if (!pl || pl.ok === false || typeof document === 'undefined' || src.widget !== 'CBFDW10') return pl;
  var bandsFig = ((spec || {}).ai || {}).bands, roundD = ((spec || {}).ai || {}).circleDots, dots = roundD || (modelValues(spec).dots || []).length && (modelValues(spec).rows || []).length, noWhole = ((spec || {}).ai || {}).noWhole;
  if (!bandsFig && !dots && !noWhole) return pl;
  var key = 'l' + (++lookSeq), css = document.createElement('style'), rules = {}, L = { el: el, made: [] }, play0 = pl.play, destroy0 = pl.destroy, mo = null;
  el.setAttribute('data-cc10look', key); css.setAttribute('data-cc10look', key); document.head.appendChild(css);
  var sel = function (s) { return '[data-cc10look="' + key + '"] ' + s; }, write = function () { css.textContent = Object.keys(rules).map(function (k) { return rules[k]; }).join('\n'); };
  if (noWhole) rules.whole = sel('[data-cc-part="row"][data-r="0"]') + ',' + sel('[data-cc-part="row-label"][data-r="0"]') + '{visibility:hidden;pointer-events:none}';
  if (bandsFig) {
    bandsFig.letters.forEach(function (x) { rules['n' + x.i] = sel('[data-cc-part="piece-name"][data-i="' + x.i + '"]') + '{transform:translate(' + x.dx + 'px,0)}'; });
    var labels = {}, sync = function () {   // each copy laid on a band named with its 1/n, once it has landed
      var laid = [].slice.call(el.querySelectorAll('[data-cc-part="laid"]')).filter(function (g) { return !g.closest('[data-cc-zoom]'); }), keep = {};
      return Promise.all(laid.map(function (g) { return Promise.all((g.getAnimations ? g.getAnimations() : []).map(function (x) { return x.finished.catch(function () { }); })); })).then(function () {
        if (!el.isConnected) return; layer(L); var R = lrect(el, el);
        /* 1: each copy named with its 1/n inside it: Content Canvas's note (role label, place inside), on the copy in its own figure */
        laid.forEach(function (g) { if (!g.isConnected) return; var k = g.getAttribute('data-k'); keep[k] = 1; var t = labels[k];
          if (t && t.isConnected) return; var fig = g.ownerSVGElement; if (!fig) return;
          try { CC().note([g], { text: bandsFig.copy, role: 'label', place: 'inside' }); } catch (e) { return; }
          t = labels[k] = fig.lastElementChild; if (t) t.setAttribute('data-cc10', 'copy-name'); });
        /* 2: each band copies lie on keeps its end in sight, a stop line over the copies, so one run past it is seen to stick out */
        laid.forEach(function (g) { var w = g.getAttribute('data-onto'), c = [].slice.call(el.querySelectorAll('[data-cc-part="cell"][data-i="' + w + '"]')).filter(function (n) { return !n.closest('[data-cc-zoom]'); })[0];
          if (!c) return; keep['end' + w] = 1; var r = lrect(c, el), t = labels['end' + w];
          if (!t) { t = labels['end' + w] = document.createElementNS(L.NS, 'line'); t.setAttribute('class', 'cc10-ai-end'); t.setAttribute('data-cc10', 'band-end'); L.svg.insertBefore(t, L.svg.firstChild); }
          t.setAttribute('x1', r.right - R.left); t.setAttribute('x2', r.right - R.left); t.setAttribute('y1', r.top - R.top - 7); t.setAttribute('y2', r.bottom - R.top + 7); });
        Object.keys(labels).forEach(function (k) { if (!keep[k]) { labels[k].remove(); delete labels[k]; } });
      });
    };
    var queued = false; mo = typeof MutationObserver === 'function' ? new MutationObserver(function () { if (queued) return; queued = true; setTimeout(function () { queued = false; sync(); }, 30); }) : null;
    if (mo) mo.observe(el, { childList: true, subtree: true });
  }
  if (roundD) circleDots(el, spec.ai);   // v18: the end dots round a circle, drawn by the layer (Content Canvas stands dots on bar rows only)
  if (dots) {   // 6: hidden until a step that taps or shades a dot opens; in See it done, only the dots its right path uses, at that card
    var see = src.form === 'see', shown = {}, dotSel = function (i) { var q = i == null ? '' : '[data-i="' + i + '"]'; return ['dot', 'dot-hit', 'dot-mark', 'dot-reach'].map(function (n) { return sel('[data-cc-part="' + n + '"]' + q); }).join(','); };   // its stem and the edge carried to it wait with it Left alone a tick stood as a stray line (B003; G4 Q3)
    var dotSteps = {}; (spec.steps || []).forEach(function (s) { if (usesDots(s)) dotSteps[s.id] = see ? dotsNamed(s) : 'all'; });
    rules.dots = dotSel() + '{opacity:0;pointer-events:none}';
    rules.dotsIn = dotSel() + '{transition:opacity var(--cc-enter,340ms) var(--cc-ease-out,ease-out)}';
    pl.play = function (id, o) {
      var d = dotSteps[id];
      if (d === 'all' && rules.dots) { delete rules.dots; Object.keys(rules).forEach(function (k) { if (/^dot\d/.test(k)) delete rules[k]; }); write(); }
      else if (d && d !== 'all' && rules.dots) { d.forEach(function (i) { if (!shown[i]) { shown[i] = 1; rules['dot' + i] = dotSel(i) + '{opacity:1;pointer-events:auto}'; } }); write(); }
      return play0.call(pl, id, o);
    };
  }
  write();
  pl.destroy = function () { try { if (mo) mo.disconnect(); css.remove(); el.removeAttribute('data-cc10look'); L.made.forEach(function (n) { n.remove(); }); } catch (e) { } return destroy0 ? destroy0.apply(pl, arguments) : undefined; };
  return pl;
};
root.ContentCanvasBoard = W2;

root.CC10AI = { pieces: Object.keys(PIECES), split: split };
})(typeof window !== 'undefined' ? window : globalThis);

/* ---- The chart: a row drawn off to one side, slid into its place (Lay · a row into its place under a row), labels kept clear of a line,
   a step's pick ring gone as the next step opens (AI proposed, KIT.128, 6 Dec 2026; CBG04P1C05M09-A01 way g5, G4 Q16) ----
     offset_rows   (params) {"<d>": "right" | "left"}: the chart's row of pieces of 1/d opens slid off to that side by 0.3 of its length
                   (its pieces line up with no edge above them), its pieces, names and pick ring with it, still tapped as a row; the
                   picture is widened to hold it, from the first frame of every form.
     lay row:<d>   verb:lay on "row:<d>" onto "row:<e>": that offset row glides (over --cc-morph, --cc-ease-move; never a jump) into its
                   own place under the row of 1/e, ending exactly lined up, so the pieces are compared by laying one under the other
                   (two quarters end where the half ends). A `line` after it in the same list is drawn when the row has landed, at the
                   end of the marked piece (else of the onto row's first piece), with Content Canvas's endLine.
     labels        a dotted line down the chart (Content Canvas's endLine, end-line) never runs through a piece's name: a name it crosses
                   is moved aside, inside its piece, just clear of the line (a style rule on its place, kept through every redraw).
     pick rings    the ring a tapped row or piece shows (row-picked, piece-picked) leaves as the next step (or card) opens; a later step
                   that asks for a row or piece again shows its own.
   Nothing of Content Canvas is copied or changed: its own parts are moved by style rules on their places (data-r, data-i), in its tokens. */
(function (root) {
'use strict';
var CC = root.WidgetCC, def = CC && CC.widget && CC.widget('CBFDW10'), B = root.ContentCanvasBoard;
if (!def || !B || def.__cc10chart) return;
def.__cc10chart = true;
var NotYet = root.WidgetCCConvert.NotYet, PRE = 'cc10r.', F = def.fns, SHIFT = 0.3;
function ds(p) { return (p.chart_rows || [1, 2, 4]).map(Number).filter(function (d) { return d > 0; }); }
/* a row named by its pieces, "row:<d>": the chart's one row of pieces of 1/d */
function rowOf(p, name, must) {
  var m = /^row:(\d+)$/.exec(String(name == null ? '' : name)); if (!m) return -1;
  var at = []; ds(p).forEach(function (d, i) { if (d === +m[1]) at.push(i); });
  if (at.length !== 1) { if (must) throw NotYet('no single row of pieces of 1/' + m[1] + ' on the chart (' + name + ')'); return -1; }
  return at[0];
}
function offsets(p) { return F.offsetRows(p); }   /* the rows the question opens off to one side: { row: 'right' | 'left' } (CBFDW10.js) */
var chart = function (p) { return (p.arrangement || 'the chart') === 'the chart'; };
var before0 = def.before;
def.before = function (ctx) {
  var o = before0 ? before0.apply(this, arguments) || [] : [], p = Object.assign({}, this.defaults, ctx.params);
  if (!chart(p)) return o; var off = offsets(p); if (!Object.keys(off).length) return o;
  return [{ ai: PRE + 'offset', when: 'before', rows: off }].concat(o);
};
/* the moves a list plays before this one: a row slid in earlier in the same list draws the line after it lands */
function slidBefore(ctx) { var l = (ctx && ctx.moves) || [], k = (ctx && ctx.at) || 0; return l.slice(0, k).some(function (m) { return m && (m.do === 'lay' || m.do === 'lay_row') && /^row:/.test(String(m.on || '')); }); }
var play0 = def.play;
def.play = function (m, ctx) {
  var p = Object.assign({}, this.defaults, ctx.params);
  switch (m.do) {   // Lay · a row slid off, laid into its place (the Moves tab's option, an act preset's): lay on "row:<d>"
    case 'lay_row': if (!/^row:/.test(String(m.on || ''))) throw NotYet('lay_row names its row: on "row:<d>"'); m = Object.assign({}, m, { do: 'lay' }); break;
  }
  if (m.do === 'lay' && /^row:/.test(String(m.on || ''))) {
    if (!chart(p)) throw NotYet('lay ' + m.on + ': a row is laid into its place on the chart only');
    var r = rowOf(p, m.on, true), off = offsets(p);
    if (!off[r]) throw NotYet('lay ' + m.on + ': that row opens in its place (offset_rows names the rows that open slid off)');
    var to = m.onto != null && m.onto !== '' ? rowOf(p, m.onto, true) : r - 1;
    if (!(to >= 0 && to < r)) throw NotYet('lay ' + m.on + ' onto ' + m.onto + ': the row it is laid under is a row above it');
    return [{ ai: PRE + 'slide', when: 'after', row: r, onto: to }];
  }
  if (m.do === 'line' && chart(p) && slidBefore(ctx)) {
    var T = F.markedPiece(p, F.namedLay(p)), rows = ds(p), L = ((ctx.moves || []).filter(function (x) { return x && (x.do === 'lay' || x.do === 'lay_row') && /^row:/.test(String(x.on || '')); })[0]) || {};
    var onto = L.onto != null ? rowOf(p, L.onto) : -1, cell = T ? F.rowOffset(p, T.row) + T.from + T.n - 1 : F.rowOffset(p, onto >= 0 ? onto : 1);
    if (!(cell >= 0)) throw NotYet('line: no piece to draw the line at');
    return [{ ai: PRE + 'line', when: 'after', cell: cell }];
  }
  return play0.apply(this, arguments);
};

/* ---- the board ---- */
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf(PRE) === 0; };
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {};
  (clean.steps || []).forEach(function (s) {
    [['do', s.do], ['afterRight', (s.afterRight || {}).do]].forEach(function (l) {
      if (!l[1]) return; var keep = [];
      l[1].forEach(function (a) { if (mine(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[a.when === 'before' && l[0] === 'do' ? 'before' : 'after'].push(a); } else keep.push(a); });
      if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; } else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
    });
    var ex = s.expect || {};
    if (mine(ex.play)) { (ai[s.id] = ai[s.id] || { before: [], after: [] }).after.push(ex.play); var cc = ((s.afterRight || {}).do || [])[0]; if (cc) ex.play = JSON.parse(JSON.stringify(cc)); else delete ex.play; }
  });
  return { spec: clean, ai: ai };
}
var seq = 0;
var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
var validate0 = B.validate, render0 = B.render;
W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
  if (!p || p.ok === false || typeof document === 'undefined' || ((spec || {}).source || {}).widget !== 'CBFDW10') return p;
  var host = ((p.handles || {}).__host || {}).model || el.querySelector('[data-instance="model"]'); if (!host || !host.querySelector('[data-cc-part="row"]')) return p;
  var X = board(host), all = [].concat.apply([], Object.keys(sp.ai).map(function (k) { return sp.ai[k].before; }));
  all.forEach(function (a) { if (a.ai === PRE + 'offset') X.offset(a.rows); });
  var play0b = p.play, destroy0 = p.destroy, last = null;
  p.play = function (id, o) {
    var a = sp.ai[id] || { before: [], after: [] }, st = (sp.spec.steps || []).filter(function (s) { return s.id === id; })[0] || {};
    if (last !== null && last !== id) X.unring(st);   // a step's pick ring leaves as the next step opens
    last = id;
    return play0b.call(p, id, o).then(function (x) {
      return a.after.reduce(function (pr, q) { return pr.then(function () { return q.ai === PRE + 'slide' ? X.slide(q.row) : q.ai === PRE + 'line' ? X.line(q.cell) : null; }); }, Promise.resolve()).then(function () { return x; });
    });
  };
  p.destroy = function () { X.off(); return destroy0 ? destroy0.apply(p, arguments) : undefined; };
  return p;
};
root.ContentCanvasBoard = W;

var reduced = function () { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function ms(el, name, dflt) { var C = root.ContentCanvas;   // Content Canvas's own token and reduced motion (its pacing, its host's reducedMotion)
  if (C && C.token && C.reduced) return C.reduced() ? 0 : (C.token(el, name) || dflt);
  var v = (getComputedStyle(el).getPropertyValue(name) || '').trim(), n = parseFloat(v); return reduced() ? 0 : isNaN(n) ? dflt : /ms$/.test(v) ? n : n * 1000; }
/* the style rules on one board: rows slid off (and back), names moved aside, rings gone; written again whenever they change */
function board(host) {
  var key = String(++seq) + 'r', css = document.createElement('style'), X = { rows: {}, names: {}, rings: { row: [], cell: [] }, widen: 0 };
  host.setAttribute('data-cc10r', key); css.setAttribute('data-cc10r', key); document.head.appendChild(css);
  var S = function (s) { return '[data-cc10r="' + key + '"] ' + s; };
  var svg = function () { return host.querySelector('svg'); };
  X.write = function () {
    var out = [];
    Object.keys(X.rows).forEach(function (r) { var o = X.rows[r];
      out.push(S('[data-cc-part="row"][data-r="' + r + '"]') + ',' + S('[data-cc-part="row-picked"][data-r="' + r + '"]') + '{transform:translate(' + o.dx.toFixed(2) + 'px,0px);transition:' + (o.glide ? 'transform var(--cc-morph,600ms) var(--cc-ease-move,ease-in-out)' : 'none') + '}'); });
    Object.keys(X.names).forEach(function (i) { out.push(S('[data-cc-part="label"][data-i="' + i + '"]') + '{transform:translate(' + X.names[i].toFixed(2) + 'px,0px)}'); });
    X.rings.row.forEach(function (r) { out.push(S('[data-cc-part="row-picked"][data-r="' + r + '"]') + '{visibility:hidden !important}'); });
    X.rings.cell.forEach(function (i) { out.push(S('[data-cc-part="piece-picked"][data-i="' + i + '"]') + '{visibility:hidden !important}'); });
    css.textContent = out.join('\n');
  };
  /* the picture is widened to hold a row slid off (its viewBox, from the first frame and after each redraw) */
  var vb0 = null;
  X.fit = function () { var s = svg(); if (!s || !X.widen) return; var v = (s.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number); if (v.length !== 4) return;
    var key2 = v.join(' '); if (vb0 && key2 === vb0.out) return;
    var base = vb0 && key2 === vb0.out ? vb0.base : v, left = X.widen < 0 ? X.widen : 0, w = base[2] + Math.abs(X.widen);
    var out = [base[0] + left, base[1], w, base[3]]; vb0 = { base: base, out: out.join(' ') }; s.setAttribute('viewBox', vb0.out); };
  X.offset = function (rows) {
    var s = svg(); if (!s) return;
    Object.keys(rows).forEach(function (r) { var g = s.querySelector('[data-cc-part="row"][data-r="' + r + '"]'); if (!g) return;
      var w = g.getBBox().width, dx = (rows[r] === 'left' ? -1 : 1) * SHIFT * w; X.rows[r] = { dx: dx, glide: false };
      X.widen = Math.abs(dx) > Math.abs(X.widen) ? dx : X.widen; });
    X.write(); X.fit();
  };
  /* the row glides into its place: its rule's offset to none, with Content Canvas's move timing */
  X.slide = function (r) {
    var o = X.rows[r]; if (!o || !o.dx) return null;
    o.glide = true; X.write();
    var s = svg(); if (s) s.getBoundingClientRect();   // the rule with the glide is in place before the offset goes
    o.dx = 0; X.write(); try { root.ContentCanvas.sfx.play('tick'); } catch (e) { }
    return new Promise(function (res) { setTimeout(res, ms(host, '--cc-morph', 600) + 60); }).then(function () { o.glide = false; X.write(); });
  };
  /* the line at the end of a piece, after the row has landed: Content Canvas's endLine on it */
  X.line = function (cell) { var s = svg(), c = s && s.querySelector('[data-cc-part="cell"][data-i="' + cell + '"]'), C = root.ContentCanvas; if (!c || !C || !C.endLine) return null;
    return Promise.resolve(C.endLine([c], { axis: 'x' })).then(function () { X.clear(); }); };
  /* a name a dotted line crosses moves aside, inside its piece, just clear of the line */
  X.clear = function () {
    var s = svg(); if (!s) return; var lines = [].slice.call(s.querySelectorAll('[data-cc-part="end-line"]')).filter(function (l) { return l.getAttribute('x1') === l.getAttribute('x2'); });
    if (!lines.length) return; var xs = lines.map(function (l) { return +l.getAttribute('x1'); }), changed = false;
    [].slice.call(s.querySelectorAll('[data-cc-part="label"]')).forEach(function (n) {
      var i = n.getAttribute('data-i'); if (i == null) return; var had = X.names[i] || 0, b; try { b = n.getBBox(); } catch (e) { return; }
      var x0 = b.x, x1 = b.x + b.width, pad = 5, hit = xs.filter(function (x) { return x > x0 - pad && x < x1 + pad; })[0];
      if (hit == null) return;
      var mid = (x0 + x1) / 2, dx = mid <= hit ? hit - pad - x1 : hit + pad - x0;   // to the side its middle is on
      if (Math.abs((X.names[i] || 0) - dx) > 0.01) { X.names[i] = dx; changed = true; } });
    if (changed) X.write();
  };
  /* the pick rings showing now leave; a step that picks a row or piece itself starts with none hidden */
  X.unring = function (st) {
    var s = svg(); if (!s) return; var ex = st.expect || {};
    if (ex.gesture && (ex.part === 'row' || ex.part === 'cell')) { X.rings = { row: [], cell: [] }; X.write(); return; }
    var on = function (n) { var c = getComputedStyle(n); return c.visibility !== 'hidden' && +c.opacity > 0 && c.display !== 'none'; };
    [].slice.call(s.querySelectorAll('[data-cc-part="row-picked"]')).filter(on).forEach(function (n) { var r = n.getAttribute('data-r'); if (r != null && X.rings.row.indexOf(r) < 0) X.rings.row.push(r); });
    [].slice.call(s.querySelectorAll('[data-cc-part="piece-picked"]')).filter(on).forEach(function (n) { var i = n.getAttribute('data-i'); if (i != null && X.rings.cell.indexOf(i) < 0) X.rings.cell.push(i); });
    X.write();
  };
  var mo = new MutationObserver(function () { X.fit(); if (host.querySelector('[data-cc-part="end-line"]')) X.clear(); });
  mo.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox'] });
  X.off = function () { try { mo.disconnect(); css.remove(); host.removeAttribute('data-cc10r'); } catch (e) { } };
  return X;
}
root.CC10AIChart = { rowOf: rowOf, offsets: offsets, split: split };
})(typeof window !== 'undefined' ? window : globalThis);

/* v18: a dot round a circle in Content Canvas's dot look (its fill, edge and selected paint, as the bar's dots stand) */
(function () { if (typeof document === 'undefined' || document.getElementById('cc10-round-dot-css')) return; var st = document.createElement('style'); st.id = 'cc10-round-dot-css';
  st.textContent = '.cc10-round-dot{fill:var(--cc-surface,#fff);stroke:var(--cc-ink,#222);stroke-width:2}.cc10-round-dot[data-state="selected"],.cc10-round-dot[data-on="1"],.cc10-round-dot[data-state="correct"]{fill:var(--cc-base,#6b3fd4)}';
  (document.head || document.documentElement).appendChild(st); })();
