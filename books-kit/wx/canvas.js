/* The Playground as a CANVAS OF MOVES (Admin, 28 Nov 2026), an experiment: "the playground is essentially a canvas where you're giving
   controls or moves that are required to solve that question. The students basically pick what they want to do instead of setting up
   the moves: let them effectively do the moves."

   call.playground = { form: 'canvas', moves: [ {do: 'line', how: 'dots' | 'pick'}, {do: 'fold'}, {do: 'turn'} ], do, learn }
     line, how pick   the child taps one of the question's printed lines (inputs.maths.line_choices)
     line, how dots   the child taps two dots on the edge, and the line through them is drawn (the dots: the outline's corners and the
                      ends of its printed marks; a curved outline, 16 dots along it; a move may carry its own: dots: [[x, y], ...])
     fold             the part beyond the line folds over onto the other part (the drawing's fold, check fold)
     turn             the part beyond the line is given a half-turn onto the other part (the drawing's fold with check turn, the
                      half-turn about the line's middle, models.js mo5Lay)
   The picture is the widget's (WXForms.drawing: the call through the adapter to Books' drawing, MO-05 on the question's own outline);
   every move is the drawing's own animation, played by its own ids (fold, unfold), on the line the child chose (its pick, cut<i>).
   No Check, no score, no verdict of ours: after a fold or turn the drawing writes its own result line ("They cover exactly" / "They do
   not cover", models.js mo5Verdict) under the parts it laid one on the other. Undo takes back the last move, Start again goes back to
   the question's picture. "Now solve it step by step" opens the steps (the player, unchanged).

   What the widget layer does here that the drawing does not (models.js is not changed):
   - the drawing judges a printed or dot-drawn line by the question's answer key (values.answer), not by the shape; a canvas line is
     any line, so the canvas sets the answer for each move from the shape itself, by the drawing's own measure (mo5CoverMiss: the
     part laid by a mirror for fold, by a half-turn about the chord's middle for turn; under 3% uncovered, they cover);
   - the drawing gives a dot-drawn line a fold only (pairLine has no check), so a line drawn through two dots is laid on the drawing
     as a printed line of its own (values.cuts) with the move's check;
   - a part laid on its mirror image (a middle line) looks still while it moves: the canvas lifts it (a shadow) while it moves;
   - the drawing makes room for every fold it may play; the canvas keeps one frame for the lines drawn so far, so the picture keeps
     its size until a new line needs more room.

   WXCanvas.open(host, call, item, { onReady }) -> stop()   the canvas in host (the Play tab); onReady() when the child goes on to the steps
   WXCanvas.is(call)                                         whether the call opens a canvas Playground */
(function () {
'use strict';
var NS = 'http://www.w3.org/2000/svg';
var clone = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };
var el = function (tag, attrs, kids) { var e = document.createElement(tag); Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { if (c) e.appendChild(c); }); return e; };
var LABEL = { line_pick: 'Pick a line', line_dots: 'Draw a line', fold: 'Fold one part onto the other', turn: 'Turn one part onto the other' };
var ASK = { line_pick: 'Tap a line on the picture.', line_dots: 'Tap two dots on the edge of the shape.' };

/* ---------------------------------------------------------------- the shape's geometry (outline coordinates) */
function Geo(outline) {
  var sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path');
  sv.setAttribute('style', 'position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden'); sv.setAttribute('aria-hidden', 'true');
  pa.setAttribute('d', outline); sv.appendChild(pa); document.body.appendChild(sv);
  var L = pa.getTotalLength(), pts = [];
  for (var i = 0; i < 240; i++) { var q = pa.getPointAtLength(L * i / 240); pts.push([q.x, q.y]); }
  var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
  var bb = [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
  var dp = sv.createSVGPoint ? sv.createSVGPoint() : null;
  function inside(x, y) { if (dp) { dp.x = x; dp.y = y; return pa.isPointInFill(dp); } return pa.isPointInFill(new DOMPoint(x, y)); }
  function deep(x, y) { for (var a = 0; a < 8; a++) if (!inside(x + 2 * Math.cos(a * Math.PI / 4), y + 2 * Math.sin(a * Math.PI / 4))) return false; return inside(x, y); }   /* inside, not on the edge */
  return { pts: pts, bb: bb, inside: inside, deep: deep, path: pa, len: L, drop: function () { sv.remove(); } };
}
/* the line through p and q, as the drawing takes it: its chord across the shape (first and last inside points along it), unit u, normal n */
function chord(G, l) {
  var ax = l[0], ay = l[1], dx = l[2] - l[0], dy = l[3] - l[1], dl = Math.hypot(dx, dy) || 1, ux = dx / dl, uy = dy / dl;
  var R = Math.hypot(G.bb[2] - G.bb[0], G.bb[3] - G.bb[1]) * 1.5, lo = null, hi = null;
  for (var t = -R; t <= R; t += R / 600) { if (G.inside(ax + t * ux, ay + t * uy)) { if (lo == null) lo = t; hi = t; } }
  if (lo == null) return null;
  return { a: [ax + lo * ux, ay + lo * uy], b: [ax + hi * ux, ay + hi * uy], u: [ux, uy], n: [-uy, ux] };
}
function mirror(c, q) { var d = (q[0] - c.a[0]) * c.n[0] + (q[1] - c.a[1]) * c.n[1]; return [q[0] - 2 * d * c.n[0], q[1] - 2 * d * c.n[1]]; }
function mid(c) { return [(c.a[0] + c.b[0]) / 2, (c.a[1] + c.b[1]) / 2]; }
/* the drawing's measure (models.js mo5CoverMiss): the inside points of a 72 x 72 grid whose image (mirror for fold, half-turn about the
   chord's middle for turn) falls outside the shape, over all the inside points */
function miss(G, c, kind) {
  var b = G.bb, N = 72, tot = 0, bad = 0, m = mid(c);
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) {
    var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N; if (!G.inside(x, y)) continue; tot++;
    var q = kind === 'turn' ? [2 * m[0] - x, 2 * m[1] - y] : mirror(c, [x, y]); if (!G.inside(q[0], q[1])) bad++; }
  return tot ? bad / tot : 1;
}
/* the room a move needs (its box): a fold, the shape mirrored over the line; a turn, the circle the part sweeps about the chord's middle */
function room(G, c, kind) {
  if (kind === 'turn') { var m = mid(c), r = 0; G.pts.forEach(function (p) { r = Math.max(r, Math.hypot(p[0] - m[0], p[1] - m[1])); }); return [m[0] - r, m[1] - r, m[0] + r, m[1] + r]; }
  var ps = G.pts.map(function (p) { return mirror(c, p); }), xs = ps.map(function (p) { return p[0]; }), ys = ps.map(function (p) { return p[1]; });
  return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
}
/* the dots a line may be drawn through: a straight outline's corners and the ends of its printed marks on the edge; a curved one, 16 along it */
function dotsOf(G, v) {
  var nums = String(v.outline || '').match(/-?\d*\.?\d+/g) || [], curved = /[CQSAcqsa]/.test(v.outline || '') || nums.length > 40, out = [];
  var near = function (q) { return out.some(function (p) { return Math.hypot(p[0] - q[0], p[1] - q[1]) < 2; }); };
  var onEdge = function (q) { var n = 0; for (var a = 0; a < 8; a++) if (G.inside(q[0] + 2 * Math.cos(a * Math.PI / 4), q[1] + 2 * Math.sin(a * Math.PI / 4))) n++; return n > 0 && n < 8; };   /* some points round it inside, some outside */
  if (curved) { for (var i = 0; i < 16; i++) { var q = G.path.getPointAtLength(G.len * i / 16); out.push([+q.x.toFixed(1), +q.y.toFixed(1)]); } return out; }
  for (var k = 0; k + 1 < nums.length; k += 2) { var p = [+nums[k], +nums[k + 1]]; if (!near(p)) out.push(p); }
  (v.marks || []).forEach(function (m) { [[m[0], m[1]], [m[2], m[3]]].forEach(function (q) { if (onEdge(q) && !near(q)) out.push(q); }); });
  return out;
}

/* ---------------------------------------------------------------- the canvas */
function is(call) { return !!(call && call.playground && call.playground.form === 'canvas'); }

function open(host, call, item, opts) {
  opts = opts || {};
  var P = call.playground, offered = (P.moves || []).filter(function (m) { return m && LABEL[m.do === 'line' ? 'line_' + (m.how || 'dots') : m.do]; });
  var D = window.WXForms.drawing(call), base = clone(D.values), fig = D.fig;
  if (fig.model !== 'MO-05' || base.outline == null) { host.innerHTML = '<p class="wx-err">The canvas Playground plays on a drawn shape (MO-05 on its own outline); this call draws ' + fig.model + '.</p>'; return function () {}; }
  var G = Geo(base.outline), choices = (base.cuts || []).filter(Array.isArray), names = (base.labels || []).map(String);
  var lineMove = offered.find(function (m) { return m.do === 'line'; }), how = lineMove ? lineMove.how || 'dots' : null;
  var dots = lineMove && Array.isArray(lineMove.dots) ? lineMove.dots : how === 'dots' ? dotsOf(G, base) : [];
  var kinds = offered.filter(function (m) { return m.do === 'fold' || m.do === 'turn'; }).map(function (m) { return m.do; });
  var box0 = base.box && base.box.length === 4 ? [base.box[0], base.box[1], base.box[0] + base.box[2], base.box[1] + base.box[3]] : G.bb.slice(), frame = box0.slice();
  var grow = function (l) { var c = chord(G, l); if (!c) return; kinds.forEach(function (k) { var r = room(G, c, k); frame = [Math.min(frame[0], r[0]), Math.min(frame[1], r[1]), Math.max(frame[2], r[2]), Math.max(frame[3], r[3])]; }); };
  if (how === 'pick') choices.forEach(grow);   /* the printed lines: room for every move on any of them, from the start */

  /* the moves made: {do: 'line', line: [x1, y1, x2, y2], key: 'cut<i>' (a printed line) | null (drawn through dots)} | {do: 'fold' | 'turn'} */
  var made = [], api = null, mode = null, armed = null, busy = false, gone = false;
  var curLine = function () { for (var i = made.length - 1; i >= 0; i--) if (made[i].do === 'line') return made[i]; return null; };
  var laid = function () { var m = made[made.length - 1]; return m && (m.do === 'fold' || m.do === 'turn') ? m.do : null; };

  /* the drawing's values for a mode: pick (the printed lines, nothing chosen until tapped), dots (the dots to tap, no lines),
     drawn (the one line drawn through two dots, printed on the shape as its line: given); kind sets every line's check, and
     the answer each line's own result, from the shape */
  function valuesFor(md, kind, line, chosen) {
    var v = clone(base);
    ['cuts', 'labels', 'checks', 'answer', 'ask', 'one', 'dots', 'join', 'tries', 'given', 'halves', 'hidden', 'check'].forEach(function (k) { delete v[k]; });
    v.box = [frame[0], frame[1], frame[2] - frame[0], frame[3] - frame[1]];
    var ls = md === 'pick' ? choices : md === 'drawn' && line ? [line] : [];
    if (ls.length) {
      var k = kind || 'fold';
      var fits = function (l) { var c = chord(G, l); return !!c && miss(G, c, k) <= 0.03; };
      v.cuts = clone(ls); v.checks = ls.map(function () { return k; });
      if (md === 'pick') {   /* only the line in play is laid, so the answer need be right only about it: that line when it fits, else another line */
        v.ask = true; v.one = true; if (names.length) v.labels = names.slice();
        var at = chosen >= 0 ? chosen : 0; v.answer = fits(ls[at]) ? at : (at === 0 ? 1 : 0);
        if (ls.length < 2) { delete v.ask; delete v.one; v.given = true; v.halves = fits(ls[0]); delete v.answer; }
      } else { v.given = true; v.halves = fits(ls[0]); }   /* a line drawn through two dots: printed on the shape as its one line, its result from the shape */
    }
    if (md === 'dots') { v.dots = clone(dots); v.join = true; v.answer = [anyPair()]; }   /* the drawing needs an answer pair (two dots whose line crosses it) to draw dots; the canvas never lays a part in this mode, so it judges nothing */
    return v;
  }
  function anyPair() { for (var i = 0; i < dots.length; i++) for (var j = i + 1; j < dots.length; j++) if (G.deep((dots[i][0] + dots[j][0]) / 2, (dots[i][1] + dots[j][1]) / 2)) return [i, j]; return [0, 1]; }
  function mount(md, kind, line, chosen) {
    mode = md;
    var spec = { model: fig.model, values: valuesFor(md, kind, line, chosen == null ? -1 : chosen), renderer: 'canvas' }; if (fig.variant) spec.variant = fig.variant;
    api = window.VModels.mount(pic, spec, window.__VM_CAT);
    if (api.tapOnly) api.tapOnly(md === 'pick' ? function (k) { return /^cut\d+$/.test(k); } : md === 'dots' ? function (k) { return /^d\d+$/.test(k); } : false);
    return api;
  }
  function pickKey(m) { return m && m.key ? m.key : 'cut0'; }
  function modeOf(m) { return !m ? (how === 'pick' ? 'pick' : 'dots') : m.key ? 'pick' : 'drawn'; }
  function idxOf(m) { return m && m.key ? +m.key.slice(3) : -1; }
  /* the move itself: the part lifts while it moves (a part laid on its mirror would look still), and the drawing writes its result */
  function lay(kind, quick) {
    var L = curLine(); mount(modeOf(L), kind, L && L.line, idxOf(L)); api.ctx.picks.clear(); api.ctx.picks.add(pickKey(L));
    if (quick) return api.replaySteps([['fold'], []]);
    host.classList.add('wxc-moving');
    return api.playIds(['fold']).then(function () { host.classList.remove('wxc-moving'); }, function (e) { host.classList.remove('wxc-moving'); throw e; });
  }
  function unlay() { return laid() && api ? api.playIds(['unfold']) : Promise.resolve(); }
  /* the picture as the moves made so far leave it, at rest (Undo, Start again) */
  function rest() {
    var L = curLine(), k = laid();
    if (k) return lay(k, true);
    mount(modeOf(L), null, L && L.line, idxOf(L)); if (L) { api.ctx.picks.clear(); api.ctx.picks.add(pickKey(L)); return api.playIds(['sync']).catch(function () {}); }
    return Promise.resolve();
  }
  function run(fn) { if (busy || gone) return; busy = true; paint(); Promise.resolve().then(fn).catch(function (e) { if (window.console) console.error('canvas', e); }).then(function () { busy = false; paint(); }); }

  /* the buttons: one per move offered */
  function press(m) {
    var key = m.do === 'line' ? 'line_' + (m.how || 'dots') : m.do;
    if (m.do === 'line') return run(function () {
      armed = key; say(ASK[key] || '');
      return unlay().then(function () {
        if (laid()) made.push({ do: 'rest' });   /* the part goes back before the next line; Undo puts it down again */
        if (key === 'line_dots') return mount('dots');
        var L = curLine(); return rest().then(function () { if (!L) return; });
      });
    });
    var L = curLine(); if (!L) return;
    run(function () { armed = null; say(''); return unlay().then(function () { return lay(m.do); }).then(function () { made.push({ do: m.do }); }); });
  }
  /* the child's taps on the picture (after the drawing has taken them): a printed line, or the second of two dots */
  function onTap(e) {
    if (busy || gone || !api) return;
    var t = e.target.closest && e.target.closest('[data-key]'); if (!t || !pic.contains(t)) return;
    var k = t.getAttribute('data-key'), mc = /^cut(\d+)$/.exec(k), md = /^d(\d+)$/.exec(k);
    if (mc && mode === 'pick') {
      var i = +mc[1]; if (!choices[i]) return;
      run(function () { armed = null; say(''); var was = laid();
        return unlay().then(function () { made.push({ do: 'line', key: 'cut' + i, line: choices[i] }); if (was) return rest(); api.ctx.picks.clear(); api.ctx.picks.add('cut' + i); return api.playIds(['sync']).catch(function () {}); }); });
    } else if (md && mode === 'dots') {
      var ks = Array.from(api.ctx.picks).filter(function (x) { return /^d\d+$/.test(x); }).map(function (x) { return +x.slice(1); });
      if (ks.length < 2) return;
      var p = dots[ks[0]], q = dots[ks[1]], l = [p[0], p[1], q[0], q[1]];
      if (!chord(G, l) || !G.deep((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)) { api.ctx.picks.delete('d' + ks[0]); return; }   /* two dots on one edge make no cut: the first lets go */
      run(function () { armed = null; say(''); grow(l); made.push({ do: 'line', key: null, line: l, dots: ks }); return rest(); });
    }
  }

  /* ---------------------------------------------------------------- the panel */
  var pic = el('div', { class: 'wxc-pic' });
  pic.addEventListener('click', onTap); pic.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') setTimeout(function () { onTap(e); }, 0); });
  var status = el('div', { class: 'wxc-ask', 'aria-live': 'polite' });
  var say = function (s) { status.textContent = s; };
  var btns = offered.map(function (m) { var key = m.do === 'line' ? 'line_' + (m.how || 'dots') : m.do; var b = el('button', { type: 'button', class: 'wxc-move', 'data-move': key, onclick: function () { press(m); } }); b.textContent = LABEL[key]; return b; });
  var undoB = el('button', { type: 'button', class: 'wxc-ctl', onclick: function () { run(function () { made.pop(); while (made.length && made[made.length - 1].do === 'rest') made.pop(); armed = null; say(''); return rest(); }); } }); undoB.textContent = 'Undo';
  var againB = el('button', { type: 'button', class: 'wxc-ctl', onclick: function () { run(function () { made = []; armed = null; say(''); frame = box0.slice(); if (how === 'pick') choices.forEach(grow); return rest(); }); } }); againB.textContent = 'Start again';
  var readyB = el('button', { type: 'button', class: 'wxc-ready', onclick: function () { if (gone) return; stop(); if (opts.onReady) opts.onReady(); } }); readyB.textContent = 'Now solve it step by step →';
  function paint() {
    var L = curLine();
    btns.forEach(function (b) { var k = b.getAttribute('data-move'); b.disabled = busy || ((k === 'fold' || k === 'turn') && !L); b.setAttribute('aria-pressed', String(armed === k)); if ((k === 'fold' || k === 'turn') && !L) b.title = 'Make a line first'; else b.removeAttribute('title'); });
    undoB.disabled = busy || !made.length; againB.disabled = busy || !made.length;
  }
  var wrap = el('div', { class: 'wxc' }, [
    item && item.stem ? el('p', { class: 'wxc-stem', text: String(item.stem) }) : null,
    el('div', { class: 'wxc-head' }, [el('span', { class: 'wxc-tag', text: 'Playground' }), el('span', { class: 'wxc-free', text: 'Play and find out how it works. Nothing here is marked.' })]),
    el('div', { class: 'wxc-goal', text: String(P.learn || '') }),
    el('div', { class: 'wxc-do', text: String(P.do || '') }),
    el('div', { class: 'wxc-body' }, [pic, el('div', { class: 'wxc-side' }, [el('div', { class: 'wxc-moves', role: 'group', 'aria-label': 'Moves' }, btns), status,
      el('div', { class: 'wxc-row' }, [undoB, againB])])]),
    el('div', { class: 'sx-actions wxc-actions' }, [readyB])
  ]);
  host.innerHTML = ''; host.appendChild(wrap);
  try { rest(); } catch (e) { pic.innerHTML = '<p class="wx-err">The picture could not be drawn: ' + String(e.message) + '</p>'; }
  paint();
  /* the Play's first-time cue (the player's fingerCue: the design system's tap hint): on a dot or a printed line to tap, else the first move */
  setTimeout(function () { if (gone || !window.PBPlayer2 || !window.PBPlayer2.fingerCue) return; var t = pic.querySelector('[role=button][data-key]') || btns[0]; if (t) window.PBPlayer2.fingerCue(t); }, 1400);
  function stop() { gone = true; G.drop(); }
  /* for the test: the state, and the moves as the child would make them */
  host.__wxc = { made: function () { return clone(made); }, mode: function () { return mode; }, dots: dots, choices: choices, busy: function () { return busy; },
    verdict: function () { var t = pic.querySelector('text[data-verdict]'); return t && getComputedStyle(t).display !== 'none' && +getComputedStyle(t).opacity > 0 ? { verdict: t.getAttribute('data-verdict'), check: t.getAttribute('data-check'), text: t.textContent } : null; } };
  return stop;
}

window.WXCanvas = { open: open, is: is };
})();
