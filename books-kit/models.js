/* Visual models: the scenes and the player (6 Nov 2026).
   One scene builder per model of the catalogue (rulebooks/practice/kit/visual-models.json, served as model-catalogue.json by the build): it draws the model's example as SVG on the kit's tokens and plays the model's script with
   moves.js, one step per learner act. A scene opens in the state its `open` step leaves; every cut, fold, grouping and shading happens only when its step plays. A part the child taps is a
   real button (role, label, keyboard) with a touch target of at least 44 CSS px; what was tapped is kept across Play all, Step and the buttons below, and cleared by Reset.
   Drawing rules kept here: one stroke layer (a shared edge is owned by one piece and drawn once; every edge and mark sits above every fill), nothing from a previous state stays under its
   replacement, a cut leaves the pieces where they are (the cut is an edge), a copy is made on top of the original and the original is never touched (copyMove), a part that really leaves
   closes the shape it left (moveAway), a fraction is always written stacked, text is never under 12 rendered px, and every sound a step plays is one the catalogue lists for it. */
(function () {
'use strict';
var M = window.VMoves, NS = M.NS;
/* a replay (goTo, replaySteps) plays the earlier moves at once and silently: motion off and sound off while it runs. Two can overlap (a form left
   mid-replay while the next one replays, W603 review, 30 Nov 2026: Step by step after See it done), and each used to keep the value it found and put
   it back, so the second put back the first one's "off" and every later move jumped to its end. One hold for all: the first holds keep the value
   the page had, the last release puts it back. */
var replayHold = 0, replayBase = null;
function releaseReplay() { if (replayHold === 0) return; if (--replayHold === 0) { M.setReduced(replayBase); M.quiet(false); } }
function holdReplay() { if (replayHold++ === 0) replayBase = M.forcedValue(); M.quiet(true); M.setReduced(true);   /* -> release(), once; a replay that never ends (its scene gone) lets go after 20 s */
  var done = false, rel = function () { if (done) return; done = true; clearTimeout(t); releaseReplay(); }, t = setTimeout(rel, 20000); return rel; }
function el(tag, a, p, t) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; if (p) p.appendChild(e); return e; }
function rectD(x, y, w, h) { return 'M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z'; }
function sectorD(cx, cy, r, a0, a1) { var R = Math.PI / 180, x0 = cx + r * Math.cos(a0 * R), y0 = cy + r * Math.sin(a0 * R), x1 = cx + r * Math.cos(a1 * R), y1 = cy + r * Math.sin(a1 * R); return 'M' + cx + ' ' + cy + 'L' + x0.toFixed(2) + ' ' + y0.toFixed(2) + 'A' + r + ' ' + r + ' 0 ' + ((a1 - a0) > 180 ? 1 : 0) + ' 1 ' + x1.toFixed(2) + ' ' + y1.toFixed(2) + 'Z'; }
function line(p, x1, y1, x2, y2, c) { return el('line', { x1: x1, y1: y1, x2: x2, y2: y2, class: 'vm-ln' + (c ? ' ' + c : '') }, p); }
function hide(e) { e.style.opacity = 0; if (e._edges) e._edges.style.opacity = 0; M.reveal(e, false); return e; }
function show(e) { e.style.opacity = 1; if (e._edges) e._edges.style.opacity = 1; M.reveal(e, true); return e; }
function layers(svg) { return { base: el('g', {}, svg), pieces: el('g', {}, svg), edges: el('g', { class: 'vm-edges-layer' }, svg), labels: el('g', {}, svg), tool: el('g', {}, svg) }; }

/* a fraction is written the way it is written in mathematics: numerator on top, a bar, denominator below, never a/b on one line. ONE helper for every scene (SVG) and one for the page
   (HTML, below). The bar is as wide as the wider number plus a little, at least 1.5px; a mixed number is the whole number then the stack. (x, y) is the middle of the bar. */
function fsz(s) { return s + 'px'; }   /* words in the drawing's units, scaling with it (Hithesh, 25 Nov 2026: option A; KIT.37) */
function fracText(parent, x, y, num, den, o) {
  o = o || {}; var s = o.size || 22, bw = Math.max(1.5, s / 11), w = Math.max(String(num).length, String(den).length) * 0.62 * s + 0.4 * s;
  var g = el('g', { class: 'vm-frac' + (o.cls ? ' ' + o.cls : ''), role: 'img', 'aria-label': words(num, den, o.whole) }, parent);
  var n = el('text', { class: 'vm-ft', x: x, y: y - 0.2 * s - bw / 2, 'aria-hidden': 'true' }, g, String(num)), d = el('text', { class: 'vm-ft', x: x, y: y + 0.2 * s + 0.72 * s + bw / 2, 'aria-hidden': 'true' }, g, String(den));
  n.style.fontSize = d.style.fontSize = fsz(s);
  var bar = el('line', { class: 'vm-fbar', x1: x - w / 2, x2: x + w / 2, y1: y, y2: y }, g); bar.style.strokeWidth = bw;
  if (o.whole != null) { var wt = el('text', { class: 'vm-ft', x: x - w / 2 - 0.25 * s - String(o.whole).length * 0.31 * s, y: y + 0.36 * s, 'aria-hidden': 'true' }, g, String(o.whole)); wt.style.fontSize = fsz(s); g._whole = wt; }   // a mixed number: the whole, then the stack, the whole's middle on the bar
  g._n = n; g._d = d; g._bar = bar; g._s = s; g._x = x; g._y = y; return g;
}
var W = { 1: 'one', 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten', 11: 'eleven', 12: 'twelve' }, ORD = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'], 6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 11: ['eleventh', 'elevenths'], 12: ['twelfth', 'twelfths'] };
function words(n, d, whole) { var o = ORD[d], w = (W[n] || n) + ' ' + (o ? o[+n === 1 ? 0 : 1] : 'over ' + d); return (whole != null ? (W[whole] || whole) + ' and ' : '') + w; }
function setFrac(g, num, den) { var s = g._s, w = Math.max(String(num).length, String(den).length) * 0.62 * s + 0.4 * s; g._n.textContent = String(num); g._d.textContent = String(den); g._bar.setAttribute('x1', g._x - w / 2); g._bar.setAttribute('x2', g._x + w / 2); g.setAttribute('aria-label', words(num, den)); }
function writeFrac(g) {   // written the way it is read: the top, the bar, the bottom
  var n = g._n.textContent, d = g._d.textContent; show(g); g._bar.style.opacity = 0; g._n.textContent = ''; g._d.textContent = '';
  if (g._whole) g._whole.style.opacity = 0;
  return (g._whole ? M.fadeIn([g._whole]) : Promise.resolve()).then(function () { return M.typeIn(g._n, n); }).then(function () { return M.fadeIn([g._bar]); }).then(function () { return M.typeIn(g._d, d); });
}
function fracHtml(num, den, whole) { return (whole != null ? '<span class="frac-w">' + whole + '</span>' : '') + '<span class="frac" role="math" aria-label="' + words(num, den, whole) + '"><span class="n">' + num + '</span><span class="d">' + den + '</span></span>'; }
/* one pass over HTML text: digits/digits (and a mixed number) become the stacked form. Not preceded or followed by a letter, a digit, '.', '-' or '/'; both sides 1 to 3 digits; never inside
   <code>, <script>, a token chip or a button, nor in an attribute (those are data). */
var FRAC_RX = /(?<![A-Za-z0-9.\/\-])(?:(\d{1,3}) )?(\d{1,3})\/(\d{1,3})(?![A-Za-z0-9.\/\-])/g;
function fracify(html) {
  var skip = false;
  return String(html).split(/(<code[\s\S]*?<\/code>|<script[\s\S]*?<\/script>|<[^>]+>)/).map(function (p, i) {
    if (i % 2) { if (/^<(span class="vmc-chip|button)/.test(p)) skip = true; else if (skip && /^<\/(span|button)>/.test(p)) skip = false; return p; }
    return skip ? p : p.replace(FRAC_RX, function (mm, w, n, d) { return fracHtml(n, d, w); });
  }).join('');
}
function partG(L, key, label, d, c, ctx, o) {
  o = o || {}; var g = el('g', {}, L.pieces), pa = el('path', { d: d, class: 'vm-part vm-pf', 'data-key': key }, g), ge = el('g', { class: 'vm-pg' }, L.edges);
  var hitEl = o.pad ? el('circle', { class: 'vm-pad', cx: c[0], cy: c[1] }, g) : pa;   // a small part gets a transparent pad: a touch target is at least 44 CSS px across
  if (!o.plain) { hitEl.setAttribute('tabindex', 0); hitEl.setAttribute('data-ti', '0'); hitEl.setAttribute('role', 'button'); hitEl.setAttribute('data-key', key); hitEl.setAttribute('aria-label', label); hitEl.setAttribute('aria-pressed', String(ctx.picks.has(key))); if (o.pad) pa.style.pointerEvents = 'none'; } else { pa.style.pointerEvents = 'none'; pa.style.cursor = 'default'; }
  /* a picked shape: the tint fill and a rounded ring round it in the action role (KIT.63, locked 11 Nov; Content Canvas's selected frame) */
  var ring = function (on, shown) { if (on && !shown) ge.setAttribute('data-picked', ''); else if (!on) ge.removeAttribute('data-picked'); if (!on) return; var put = function () {
      /* the ring's shape (KIT.63): a rectangle takes the locked offset rounded ring, a round token a round ring, any other piece (a wedge,
         a triangle, a star's part) its ring traced on its own outline, so it never crosses a neighbour */
      var b, len; try { b = pa.getBBox(); len = pa.getTotalLength(); } catch (e) { return; } if (!b.width) return;
      var kind = Math.abs(len - 2 * (b.width + b.height)) < 2 ? 'rect' : Math.abs(b.width - b.height) < 1 && Math.abs(len - Math.PI * b.width) < 2 ? 'round' : 'outline';
      if (g._ring && g._ring._kind !== kind) { g._ring.remove(); g._ring = null; }
      var r = g._ring || (g._ring = kind === 'outline' ? el('path', { class: 'vm-selring vm-selring-trace', 'data-role': 'action', 'aria-hidden': 'true' }, ge) : el('rect', { class: 'vm-selring', 'data-role': 'action', 'aria-hidden': 'true' }, ge)); r._kind = kind;
      if (shown) r.classList.add('vm-ansring');
      if (kind === 'outline') { r.setAttribute('d', pa.getAttribute('d')); var cp = pa.getAttribute('clip-path'); if (cp) r.setAttribute('clip-path', cp); return; }
      r.setAttribute('x', b.x - 6); r.setAttribute('y', b.y - 6); r.setAttribute('width', b.width + 12); r.setAttribute('height', b.height + 12); r.setAttribute('rx', kind === 'round' ? (b.width + 12) / 2 : 10); };
    if (pa.isConnected) put(); else requestAnimationFrame(put); };
  if (ctx.picks.has(key)) { pa.setAttribute('data-picked', ''); ring(true); }
  g._edges = ge; g._c = c; g._key = key; g._path = pa; g._label = label; g._ringOn = ring;   /* the answer's ring (answerStands) uses the same shapes as a pick's */ g._own = el('path', { d: o.edges || '', class: 'vm-pe' }, ge);
  g._mark = el('text', { class: 'vm-mark', x: c[0], y: c[1] + 7, 'aria-hidden': 'true' }, ge, '✕');   // the cross sits on the part's own centre, above every fill
  if (!o.plain) {
    var unpick = function () { ctx.picks.delete(key); pa.removeAttribute('data-picked'); ring(false); hitEl.setAttribute('aria-pressed', 'false'); };
    (ctx._unpick || (ctx._unpick = {}))[key] = unpick;
    /* ctx.one (the step has one right part, M03 review, 23 Nov): a new tap moves the pick, so a child who tapped wrong and then the right part is not told "Not quite" for both */
    var tog = function () { var on = ctx.picks.has(key); if (!on && ctx.one) Array.from(ctx.picks).forEach(function (k) { if (k !== key && ctx._unpick && ctx._unpick[k]) ctx._unpick[k](); }); if (on) { ctx.picks.delete(key); pa.removeAttribute('data-picked'); } else { ctx.picks.add(key); pa.setAttribute('data-picked', ''); } ring(!on); hitEl.setAttribute('aria-pressed', String(!on)); M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); if (ctx.onTap) ctx.onTap(key, !on, unpick); };   /* EXPERIMENT (the ladder): ctx.onTap tells the host of each tap */
    hitEl.addEventListener('click', tog); hitEl.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } });
  }
  return g;
}
function rEdges(x, y, w, h, s) { var d = ''; if (s.top) d += 'M' + x + ' ' + y + 'H' + (x + w); if (s.bottom) d += 'M' + x + ' ' + (y + h) + 'H' + (x + w); if (s.left) d += 'M' + x + ' ' + y + 'V' + (y + h); if (s.right) d += 'M' + (x + w) + ' ' + y + 'V' + (y + h); return d; }
/* a rectangular piece owns its top, bottom and right edges (and its left if it is first): a shared edge is drawn once */
function rectPiece(L, key, label, r, first, ctx, plain) {
  var g = partG(L, key, label, rectD(r[0], r[1], r[2], r[3]), [r[0] + r[2] / 2, r[1] + r[3] / 2], ctx, { edges: rEdges(r[0], r[1], r[2], r[3], { top: 1, bottom: 1, right: 1, left: first }), plain: plain });
  g._box = r.slice();
  g.setRect = function (x, y, w, h) { g._path.setAttribute('d', rectD(x, y, w, h)); g._own.setAttribute('d', rEdges(x, y, w, h, { top: 1, bottom: 1, right: 1, left: first })); g._c = [x + w / 2, y + h / 2]; g._box = [x, y, w, h]; g._mark.setAttribute('x', g._c[0]); g._mark.setAttribute('y', g._c[1] + 7); };
  return g;
}
/* a strip cut left to right: the whole leaves (a short cross-fade of identical outlines) when the first cut lands and is replaced by its pieces, one new piece per cut plus the uncut rest */
function strip(L, o, ctx) {
  var n = o.n, pw = o.w / n, pg = [], i;
  var rem = rectPiece(L, 'rem', 'the uncut rest', [o.x, o.y, o.w, o.h], false, ctx, true); hide(rem);
  for (i = 0; i < n; i++) { var g = rectPiece(L, o.key(i), o.label(i), [o.x + i * pw, o.y, pw, o.h], i === 0, ctx, o.plain); hide(g); pg.push(g); }
  var gone = false;
  return { pg: pg, rem: rem, onCut: function (k) {   // cut k lands between piece k and piece k+1
    if (!gone) { gone = true; M.leave([o.whole]); }
    M.bringIn(pg[k]);
    if (k < n - 2) { rem.setRect(o.x + (k + 1) * pw, o.y, o.w - (k + 1) * pw, o.h); M.bringIn(rem); }
    else { M.leave([rem]); M.bringIn(pg[k + 1]); }
  } };
}
function chosen(ctx, dflt) { return ctx.picks.size ? Array.from(ctx.picks) : dflt; }
/* judge a set of groups: right and picked is right; picked and not right is wrong; right and not picked is missed (shown only after the tries) */
function judgeAll(ctx, groups, right, picked, o) {   /* o.choices: the groups are lettered choices the picture judges (the right answer then stands out, answerStands) */
  var ok = [], bad = [], miss = [];
  groups.forEach(function (g) { var k = g._key, r = right.indexOf(k) >= 0, p = picked.indexOf(k) >= 0; if (p && r) ok.push(g); else if (p) bad.push(g); else if (r) miss.push(g); });
  var jobs = [];
  var origin = null; if (ok.length > 1) { var bb = ok.map(function (g) { return g._path.getBBox(); }), x0 = Math.min.apply(null, bb.map(function (b) { return b.x; })), y0 = Math.min.apply(null, bb.map(function (b) { return b.y; })), x1 = Math.max.apply(null, bb.map(function (b) { return b.x + b.width; })), y1 = Math.max.apply(null, bb.map(function (b) { return b.y + b.height; })); origin = [(x0 + x1) / 2, (y0 + y1) / 2]; }
  if (ok.length) jobs.push(M.judge(ok, 'correct', { quiet: ctx.quietRight, origin: origin }));
  if (bad.length) jobs.push(M.judge(bad, 'wrong'));
  if (ctx.reveal && bad.length && miss.length) jobs.push(M.judge(miss, 'correct', { quiet: true }));   // the answer is shown only once the tries are used
  /* the right answer stands out (Design, 23 Nov, Hithesh: "the prominence has to go more to the correct answer… reduce the opacity of A and C"): once the
     judgement is final (all right, or the answer shown after the tries; never while a try is still open, KIT.64), as the right answer's swell ends every
     choice that is not an answer rests (the kit's --cc-rest), keeping its red and its cross, and each answer takes a mark that is not colour alone */
  var fin = (!bad.length && !miss.length) || (ctx.reveal && bad.length && miss.length), ans = !bad.length && !miss.length ? ok : miss;
  return Promise.all(jobs).then(function () { return o && o.choices && fin && ans.length ? answerStands(groups, ans) : null; }).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
}
/* answerStands(groups, answers): the choices that are not answers rest (with their letters, g._labEl); each answer takes the right answer's mark,
   VMoves.answerMark: 'ring' (KIT.63's rounded ring, the shape's own where the part draws one) or 'tick' (a tick where a wrong one's cross sits) */
function answerStands(groups, ans) {
  var others = []; groups.forEach(function (g) { if (ans.indexOf(g) < 0) others = others.concat([g, g._edges], [].concat(g._labEl || [])); });
  var mark = M.answerMark === 'tick' ? 'tick' : 'ring', made = [];
  ans.forEach(function (g) { var host = g._edges || g; if (!host || host._ans) return; host._ans = true; host.setAttribute('data-answer', mark);
    if (mark === 'tick') { var x = g._mark ? +g._mark.getAttribute('x') : null, y = g._mark ? +g._mark.getAttribute('y') : null;
      if (x == null || isNaN(x)) { try { var b = (g._path || g).getBBox(); x = b.x + b.width - 10; y = b.y + 22; } catch (e) { return; } }
      var t = el('text', { class: 'vm-mark vm-tick', x: x, y: y, 'aria-hidden': 'true' }, host, '\u2713'); made.push(t); return; }
    if (g._ringOn) { g._ringOn(true, true); var r = g._ring; if (r) { r.style.opacity = 0; made.push(r); } return; }
    try { var bb = (g._path || g).getBBox(); if (!bb.width) return; var rr = el('rect', { class: 'vm-selring vm-ansring', 'data-role': 'action', x: bb.x - 6, y: bb.y - 6, width: bb.width + 12, height: bb.height + 12, rx: 10, 'aria-hidden': 'true' }, host); rr.style.opacity = 0; made.push(rr); } catch (e) { } });
  return Promise.all([restOthers(others), made.length ? M.fadeIn(made) : null]);
}
function shadeEdges(gs) { gs.forEach(function (g) { g._edges.setAttribute('data-taken', ''); }); }
function num(parent, x, y, t, cls) { var e = el('text', { class: 'vm-n' + (cls ? ' ' + cls : ''), x: x, y: y, 'aria-hidden': 'true' }, parent, String(t)); e.style.opacity = 0; return e; }
/* the fraction comes from counting: the last numeral of each count itself travels to the fraction's top or bottom, growing to the fraction's size on the way (one move: a glide with the size
   change, data-cc-scale; part of the kit ask 'glyph arrive'); the place it left keeps the numeral faded to the muted role (history, IR07); then the bar draws between them. Nothing is doubled. */
function travel(svg, L, fromEls, frac) {
  var s = frac._s, jobs = [], targets = [[frac._x, +frac._n.getAttribute('y')], [frac._x, +frac._d.getAttribute('y')]];
  frac._n.style.opacity = 0; frac._d.style.opacity = 0; frac._bar.style.opacity = 0; show(frac); frac._n.style.opacity = 0; frac._d.style.opacity = 0; frac._bar.style.opacity = 0;
  fromEls.forEach(function (e, i) {
    var ghost = e.cloneNode(true); ghost.setAttribute('class', 'vm-n mut' + (e.classList.contains('lg') ? ' lg' : '') + (e.classList.contains('sm') ? ' sm' : '') + (e.classList.contains('act') ? ' act' : '') + (e.classList.contains('on-hue') ? ' on-hue' : ''));   /* on a taken or hued fill the ghost keeps its on-fill colour, faded */   /* the ghost keeps its size */ ghost.removeAttribute('data-moving'); e.parentNode.insertBefore(ghost, e); ghost.style.opacity = e.hasAttribute('data-count-old') ? M.oldOp(e) : 1; e._ghost = ghost; e.style.opacity = 1;   // the count still reads 1..n, muted (kept on the numeral, so a later count can take it away: MO-10 countKeys)
    var fs = parseFloat(getComputedStyle(e).fontSize) || 17, k = s / fs, ex = +e.getAttribute('x'), ey = +e.getAttribute('y'), dx = targets[i][0] - ex, dy = targets[i][1] - ey;
    /* the numeral moves in a wrapper scaled about the numeral's own baseline point (view-box origin): it grows to the fraction's size on the way, exactly onto its place */
    var wr = document.createElementNS(NS, 'g'); e.parentNode.insertBefore(wr, e); wr.appendChild(e); wr._t = [0, 0];
    e.setAttribute('class', 'vm-n actc'); e.setAttribute('data-moving', ''); wr.setAttribute('data-cc-scale', ''); wr.style.transformBox = 'view-box'; wr.style.transformOrigin = ex + 'px ' + ey + 'px';
    jobs.push(M.arc(wr, { dx: dx, dy: dy, lift: 22, delay: i * 120, scaleTo: k }));
  });
  frac._movers = fromEls;   // the travelled numerals are the fraction's top and bottom now
  return Promise.all(jobs).then(function () { fromEls.forEach(function (e) { e.removeAttribute('data-moving'); e.style.opacity = 0; M.reveal(e, false); }); frac._n.style.opacity = 1; frac._d.style.opacity = 1; frac._movers = []; return M.fadeIn([frac._bar]); });   // on landing the travelled numerals are the fraction's own digits
}

/* ================= the scenes: each lays itself out from its values (spec), on a board 440 wide; nothing is fixed for one example ================= */
var BW = 440, RAD = Math.PI / 180, BOARD_W = BW;
function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(String(i)); return a; }
function keysOf(t, n) { return Array.isArray(t) ? t.map(String) : range(Math.min(+t || 0, n)); }
function tap(w, h) { return Math.min(w, h) >= 60; }   // a part is tappable only when it can be a 44 CSS px target at the smallest scale (about 0.73)
function cnt(v) { return v.length; }
/* MO-10, one whole with its answer card on the right (Hithesh, 24 Nov 2026, S01: "keep the figure centered ... at the very start, there is only
   one circle ... when this 1/4 is about to come, taken by all is about to come, then we'll basically slide it"). While the card is unseen the
   drawing stands shifted so the whole is in the middle of the picture's frame; just before the write step shows the card it glides back
   (--cc-morph), and the card then comes in its place. When a step back hides the card, the whole glides to the middle again. The frame never
   changes (KIT.57): only the drawing moves inside it, and the kit's tap layer is laid again after each move (vm-cam). MO-10 only. */
function mo10Centre(svg, card, cx, steps, W) {
  var NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'mo10-centre');
  Array.prototype.slice.call(svg.childNodes).forEach(function (n) { if (n.nodeName !== 'defs') g.appendChild(n); }); svg.appendChild(g);
  var dx = 0, run = 0, still = function () { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var seen = function () { return card.some(function (e) { return e.isConnected && +getComputedStyle(e).opacity > 0.01; }); };
  /* parked: once a write has begun the whole stays aside, whatever the write plays first (3 Dec 2026: a write that numbered and counted first
     hid its card for a moment, so the whole slid back to the middle and out again); a fresh scene starts unparked */
  var parked = false, want = function () { var vb = svg.viewBox && svg.viewBox.baseVal; return parked || !vb || !vb.width || seen() ? 0 : vb.x + vb.width / 2 - cx; };
  var told = function () { try { svg.dispatchEvent(new CustomEvent('vm-cam', { bubbles: true })); } catch (e) {} };
  var set = function (x) { dx = x; g.setAttribute('transform', Math.abs(x) < 0.05 ? '' : 'translate(' + x.toFixed(2) + ' 0)'); };
  var glide = function (to, ms) { var my = ++run, from = dx; if (!ms || still() || Math.abs(to - from) < 0.5) { set(to); told(); return Promise.resolve(); }
    return new Promise(function (res) { var t0 = 0; var tick = function (now) { if (my !== run) return res(); if (!t0) t0 = now; var u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      set(from + (to - from) * e); if (u < 1) requestAnimationFrame(tick); else { told(); res(); } }; requestAnimationFrame(tick); setTimeout(function () { if (my === run && dx !== to) { set(to); told(); res(); } }, ms + 200); }); };
  var ms = function () { return parseFloat(getComputedStyle(svg).getPropertyValue('--cc-morph')) || 450; };
  var w0 = steps.write; steps.write = function () { var self = this, args = arguments; parked = true; return glide(0, ms()).then(function () { return w0.apply(self, args); }); };
  /* Content Canvas's scene (3 Dec 2026): a group's own write (write:g1) slides the whole aside too, however the player asks for it */
  if (W) { Object.keys(steps).forEach(function (k) { if (k.indexOf('write:') !== 0) return; var f = steps[k]; steps[k] = function () { var self = this, args = arguments; parked = true; return glide(0, ms()).then(function () { return f.apply(self, args); }); }; });
    var s0 = W.shape; W.shape = function (k, a) { if (k === 'write') parked = true; return k === 'write' ? glide(0, ms()).then(function () { return s0(k, a); }) : s0(k, a); }; }
  if (window.MutationObserver) {
    new MutationObserver(function () { glide(want(), 0); }).observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
    new MutationObserver(function () { var w = want(); if (Math.abs(w - dx) > 0.5) glide(w, w ? ms() : 0); }).observe(g, { subtree: true, attributes: true, attributeFilter: ['style'] });
  }
  set(want());
}
/* ---- MO-10 helpers (stage 2): layout, geometry, one whole, the row ---- */
function mo10Tool(kind) { return kind === 'circle' || kind === 'ring' || kind === 'polygon' ? 'wheel' : 'knife'; }
var MO10_HUES = ['gold', 'pink', 'teal'], MO10_ROLES = ['ink', 'body', 'muted', 'line', 'surface2', 'emphasis', 'teal', 'gold'];
/* the decor icons, each drawn in a 100 x 100 box centred on 50 50, in kit roles (never right green or wrong red; PIC.9: things look like themselves) */
var MO10_ICONS = {
  flower: [{ d: 'M50 12a14 14 0 1 1 0 28a14 14 0 1 1 0-28ZM83 36a14 14 0 1 1 -8 27a14 14 0 1 1 8-27ZM72 75a14 14 0 1 1 -22 16a14 14 0 1 1 22-16ZM28 75a14 14 0 1 1 22 16a14 14 0 1 1 -22-16ZM17 36a14 14 0 1 1 8 27a14 14 0 1 1 -8-27Z', role: 'gold' }, { d: 'M50 38a13 13 0 1 1 0 26a13 13 0 1 1 0-26Z', role: 'emphasis' }],
  cherry: [{ d: 'M30 52a17 17 0 1 1 0 34a17 17 0 1 1 0-34ZM70 56a17 17 0 1 1 0 34a17 17 0 1 1 0-34Z', role: 'emphasis' }, { d: 'M30 53Q40 25 62 12M70 57Q64 30 62 12', role: 'ink', line: true }, { d: 'M62 12Q80 4 88 18Q74 24 62 12Z', role: 'teal' }],
  person: [{ d: 'M50 10a17 17 0 1 1 0 34a17 17 0 1 1 0-34Z', role: 'body' }, { d: 'M18 94Q18 52 50 52Q82 52 82 94Z', role: 'body' }],
  leaf: [{ d: 'M14 86Q14 22 86 14Q86 82 14 86Z', role: 'teal' }, { d: 'M14 86L70 30', role: 'ink', line: true }],
  star: [{ d: 'M50 8L61 38L94 38L67 57L77 90L50 70L23 90L33 57L6 38L39 38Z', role: 'gold' }],
  dot: [{ d: 'M50 34a16 16 0 1 1 0 32a16 16 0 1 1 0-32Z', role: 'ink' }],
  stitch: [{ d: 'M10 50H30M42 50H58M70 50H90', role: 'ink', line: true }]
};
function mo10PolyD(ps) { return 'M' + ps.map(function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }).join('L') + 'Z'; }
function mo10Area(ps) { var a = 0; for (var i = 0, n = ps.length; i < n; i++) { var p = ps[i], q = ps[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; }
function mo10Cen(ps) { var a = 0, x = 0, y = 0; for (var i = 0, n = ps.length; i < n; i++) { var p = ps[i], q = ps[(i + 1) % n], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; } if (Math.abs(a) < 1e-9) return ps[0].slice(); return [x / (3 * a), y / (3 * a)]; }
function mo10Per(ps) { var s = 0; for (var i = 0, n = ps.length; i < n; i++) { var p = ps[i], q = ps[(i + 1) % n]; s += Math.hypot(q[0] - p[0], q[1] - p[1]); } return s; }
/* the cut levels: cuts [a, b, ...] (each part of a level cut again into the next number), else one level of parts */
function mo10Levels(w) { if (Array.isArray(w.cuts) && w.cuts.length) return w.cuts.map(Number); return null; }
/* the boundaries of a whole cut round its centre (circle, ring, polygon), in degrees clockwise from the top, each with the level that makes it */
function mo10Rays(w, N, lv) {
  if (Array.isArray(w.angles)) return w.angles.map(function (a) { return { a: +a, lv: 1 }; });
  var out = []; for (var i = 0; i < N; i++) { var l = 1; if (lv) { var p = 1; for (var k = 0; k < lv.length; k++) { p *= lv[k]; if (i % (N / p) === 0) { l = k + 1; break; } } } out.push({ a: i * 360 / N, lv: l }); }
  return out;
}
/* the edges each part owns: a segment shared with a part drawn earlier is not drawn again (one stroke layer, a shared edge drawn once) */
function mo10Own(polys) {
  var seen = [], same = function (a, b) { return Math.abs(a[0] - b[0]) < 0.6 && Math.abs(a[1] - b[1]) < 0.6; };
  return polys.map(function (ps) { var d = ''; for (var i = 0, n = ps.length; i < n; i++) { var a = ps[i], b = ps[(i + 1) % n]; if (seen.some(function (s) { return (same(s[0], a) && same(s[1], b)) || (same(s[0], b) && same(s[1], a)); })) continue; seen.push([a, b]); d += 'M' + a[0].toFixed(2) + ' ' + a[1].toFixed(2) + 'L' + b[0].toFixed(2) + ' ' + b[1].toFixed(2); } return d; });
}
/* the geometry of one whole fitted in box B {x, y, w, h}: parts [{d, c, edges, inP, nP, lP, r, poly, typ}], cut lines [{x1, y1, x2, y2, lv}], the outline, the centre; numOut: how far the
   numerals of `number` sit outside a circle. The first three kinds, in the single layout, are drawn exactly as before stage 2. */
function mo10Geo(w, B, numOut) {
  var kind = w.whole || 'circle', lv = mo10Levels(w), N, parts = [], lines = [], wholeD, center, rot = null, f2 = function (p) { return p[0].toFixed(2) + ' ' + p[1].toFixed(2); }, grooves = [];
  numOut = numOut == null ? 24 : numOut;
  if (kind === 'circle' || kind === 'ring') {
    var cx = B.x + B.w / 2, cy = B.y + B.h / 2, R = Math.min(B.w, B.h) / 2, r0 = kind === 'ring' ? 0.55 * R : 0;
    N = lv ? lv.reduce(function (a, b) { return a * b; }, 1) : Array.isArray(w.angles) ? w.angles.length : (w.parts || 2);
    var rays = mo10Rays(w, N, lv), P0 = function (a, r) { return [cx + r * Math.cos((a - 90) * RAD), cy + r * Math.sin((a - 90) * RAD)]; };
    wholeD = 'M' + cx + ' ' + (cy - R) + 'A' + R + ' ' + R + ' 0 1 1 ' + cx + ' ' + (cy + R) + 'A' + R + ' ' + R + ' 0 1 1 ' + cx + ' ' + (cy - R) + 'Z';
    if (r0) wholeD += 'M' + cx + ' ' + (cy - r0) + 'A' + r0 + ' ' + r0 + ' 0 1 0 ' + cx + ' ' + (cy + r0) + 'A' + r0 + ' ' + r0 + ' 0 1 0 ' + cx + ' ' + (cy - r0) + 'Z';
    for (var i = 0; i < N; i++) {
      var a0 = rays[i].a, a1 = i + 1 < N ? rays[i + 1].a : rays[0].a + 360, am = (a0 + a1) / 2, p0 = P0(a0, R), p1 = P0(a1, R), big = a1 - a0 > 180 ? 1 : 0, own, d;
      if (r0) { var q0 = P0(a0, r0), q1 = P0(a1, r0); d = 'M' + f2(q0) + 'L' + f2(p0) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + f2(p1) + 'L' + f2(q1) + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + f2(q0) + 'Z'; own = 'M' + f2(p0) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + f2(p1) + 'M' + f2(q1) + 'A' + r0 + ' ' + r0 + ' 0 ' + big + ' 0 ' + f2(q0) + 'M' + f2(q0) + 'L' + f2(p0); }
      else { d = sectorD(cx, cy, R, a0 - 90, a1 - 90); own = 'M' + f2(p0) + 'A' + R + ' ' + R + ' 0 ' + big + ' 1 ' + f2(p1) + 'M' + cx + ' ' + cy + 'L' + f2(p0); }
      var rm = r0 ? (R + r0) / 2 : 0.6 * R, c = P0(am, rm), span = (a1 - a0) * RAD, area = r0 ? span / 2 * (R * R - r0 * r0) : span / 2 * R * R, per = r0 ? 2 * (R - r0) + span * (R + r0) : 2 * R + span * R;
      parts.push({ d: d, c: c, edges: own, inP: [c[0], c[1] + 6], nP: [P0(am, R + numOut)[0], P0(am, R + numOut)[1] + 6], lP: P0(am, r0 ? rm : 0.42 * R), cP: P0(am, r0 ? rm : 0.76 * R), r: 2 * area / per, area: area, typ: 0, a0: a0, a1: a1 });
    }
    /* the cuts: legacy (one level, equal): an even count cuts diameters, an odd one rays from the rim to the centre; a ring's cut crosses the band only. With levels, a boundary and its
       opposite made by the same level are one diameter */
    if (r0) rays.forEach(function (ry) { var a = P0(ry.a, R + 0), b = P0(ry.a, r0); lines.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], lv: ry.lv }); });
    else if (!lv && !Array.isArray(w.angles)) { var Pq = function (a) { return [cx + R * Math.cos(a * RAD), cy + R * Math.sin(a * RAD)]; }; if (N % 2 === 0) for (var k = 0; k < N / 2; k++) { var e0 = Pq(-90 + k * 360 / N), e1 = Pq(90 + k * 360 / N); lines.push({ x1: e0[0], y1: e0[1], x2: e1[0], y2: e1[1], lv: 1 }); } else for (var k2 = 0; k2 < N; k2++) { var q = Pq(-90 + k2 * 360 / N); lines.push({ x1: q[0], y1: q[1], x2: cx, y2: cy, lv: 1 }); } }
    else { var used = {}; rays.forEach(function (ry, j) { if (used[j]) return; var o = -1; rays.forEach(function (rz, m) { if (m !== j && !used[m] && rz.lv === ry.lv && Math.abs(((rz.a - ry.a) % 360 + 360) % 360 - 180) < 1e-6) o = m; }); var a = P0(ry.a, R); used[j] = 1; if (o >= 0) { used[o] = 1; var b = P0(rays[o].a, R); lines.push({ x1: a[0], y1: a[1], x2: b[0], y2: b[1], lv: ry.lv }); } else lines.push({ x1: a[0], y1: a[1], x2: cx, y2: cy, lv: ry.lv }); }); lines.sort(function (p, q) { return p.lv - q.lv; }); }
    center = [cx, cy]; rot = { c: center, step: 360 / N, round: true };
    var bbox = [cx - R, cy - R, cx + R, cy + R];
  } else if (kind === 'bar' || kind === 'grid' || kind === 'diagrid') {
    var rows = kind === 'bar' ? 1 : (w.rows || 2), cols = kind === 'bar' ? 0 : (w.cols || 3), bx = B.x, by = B.y, bw = B.w, bh = B.h;
    wholeD = rectD(bx, by, bw, bh); center = [bx + bw / 2, by + bh / 2]; bbox = [bx, by, bx + bw, by + bh];
    if (kind === 'bar') {
      N = lv ? lv.reduce(function (a, b) { return a * b; }, 1) : Array.isArray(w.at) ? w.at.length + 1 : (w.parts || 6);
      var xs = [0].concat(Array.isArray(w.at) ? w.at.map(Number) : range(N - 1).map(function (j) { return (+j + 1) / N; })).concat([1]);
      for (var j = 0; j < N; j++) { var x0 = bx + xs[j] * bw, x1 = bx + xs[j + 1] * bw, pw = x1 - x0, l = 1; if (lv && j) { var p = 1; for (var kk = 0; kk < lv.length; kk++) { p *= lv[kk]; if (j % (N / p) === 0) { l = kk + 1; break; } } }
        if (j) lines.push({ x1: x0, y1: by - 14, x2: x0, y2: by + bh, lv: l });
        parts.push({ d: rectD(x0, by, pw, bh), c: [x0 + pw / 2, by + bh / 2], edges: rEdges(x0, by, pw, bh, { top: 1, bottom: 1, right: 1, left: j === 0 }), inP: [x0 + pw / 2, by + bh / 2 + 6], nP: [x0 + pw / 2, by + bh + 26], lP: [x0 + pw / 2, by + bh * 0.66], cP: [x0 + pw / 2, by + bh * 0.3 + 6], r: Math.min(pw, bh) / 2, area: pw * bh, typ: 0, box: [x0, by, pw, bh] }); }
      if (lv) lines.sort(function (p, q) { return p.lv - q.lv; });
    } else {
      var cw = bw / cols, ch = bh / rows, by2 = w.cutBy === 'cols' || w.cutBy === 'rows';
      if (kind === 'grid' && by2) {   /* grooves: the grid printed as light lines, the cut follows the columns (or rows): each part is a column (or a row) of cells */
        for (var gc = 1; gc < cols; gc++) grooves.push({ x1: bx + gc * cw, y1: by, x2: bx + gc * cw, y2: by + bh }); for (var gr = 1; gr < rows; gr++) grooves.push({ x1: bx, y1: by + gr * ch, x2: bx + bw, y2: by + gr * ch });
        var byCol = w.cutBy === 'cols', n2 = byCol ? cols : rows; N = n2;
        for (var t = 0; t < n2; t++) { var r4 = byCol ? [bx + t * cw, by, cw, bh] : [bx, by + t * ch, bw, ch]; if (t) lines.push(byCol ? { x1: r4[0], y1: by - 14, x2: r4[0], y2: by + bh, lv: 1 } : { x1: bx - 14, y1: r4[1], x2: bx + bw, y2: r4[1], lv: 1 });
          parts.push({ d: rectD(r4[0], r4[1], r4[2], r4[3]), c: [r4[0] + r4[2] / 2, r4[1] + r4[3] / 2], edges: rEdges(r4[0], r4[1], r4[2], r4[3], byCol ? { top: 1, bottom: 1, right: 1, left: t === 0 } : { left: 1, right: 1, bottom: 1, top: t === 0 }), inP: [r4[0] + r4[2] / 2, r4[1] + r4[3] / 2 + 6], nP: byCol ? [r4[0] + r4[2] / 2, by + bh + 26] : [bx - 18, r4[1] + r4[3] / 2 + 6], lP: [r4[0] + r4[2] / 2, r4[1] + r4[3] * 0.66], cP: [r4[0] + r4[2] / 2, r4[1] + r4[3] * 0.3 + 6], r: Math.min(r4[2], r4[3]) / 2, area: r4[2] * r4[3], typ: 0, box: r4 }); }
      } else if (kind === 'grid') {
        N = rows * cols;
        for (var r = 0; r < rows; r++) for (var q2 = 0; q2 < cols; q2++) parts.push({ d: rectD(bx + q2 * cw, by + r * ch, cw, ch), c: [bx + (q2 + .5) * cw, by + (r + .5) * ch], edges: rEdges(bx + q2 * cw, by + r * ch, cw, ch, { top: 1, left: 1, right: q2 === cols - 1, bottom: r === rows - 1 }), inP: [bx + (q2 + .5) * cw, by + (r + .5) * ch + 6], nP: [bx + q2 * cw + 14, by + r * ch + ch - 10], lP: [bx + (q2 + .5) * cw, by + r * ch + ch * 0.66], cP: [bx + (q2 + .5) * cw, by + r * ch + ch * 0.3 + 6], r: Math.min(cw, ch) / 2, area: cw * ch, typ: 0, box: [bx + q2 * cw, by + r * ch, cw, ch] });
        for (var c3 = 1; c3 < cols; c3++) lines.push({ x1: bx + c3 * cw, y1: by - 14, x2: bx + c3 * cw, y2: by + bh, lv: 1 });
        for (var r3 = 1; r3 < rows; r3++) lines.push({ x1: bx - 14, y1: by + r3 * ch, x2: bx + bw, y2: by + r3 * ch, lv: 1 });
      } else {   /* diagrid: every cell cut corner to corner, bottom left to top right: its upper-left triangle, then its lower-right one */
        N = rows * cols * 2; var polys = [];
        for (var r5 = 0; r5 < rows; r5++) for (var c5 = 0; c5 < cols; c5++) { var X0 = bx + c5 * cw, Y0 = by + r5 * ch, X1 = X0 + cw, Y1 = Y0 + ch; polys.push([[X0, Y0], [X1, Y0], [X0, Y1]]); polys.push([[X1, Y0], [X1, Y1], [X0, Y1]]); }
        var own2 = mo10Own(polys); polys.forEach(function (ps, k) { var c = mo10Cen(ps); parts.push({ d: mo10PolyD(ps), c: c, edges: own2[k], inP: [c[0], c[1] + 6], nP: [c[0], c[1] + 6], lP: c, cP: c, r: 2 * mo10Area(ps) / mo10Per(ps), area: mo10Area(ps), typ: k % 2, poly: ps }); });
        for (var c6 = 1; c6 < cols; c6++) lines.push({ x1: bx + c6 * cw, y1: by - 14, x2: bx + c6 * cw, y2: by + bh, lv: 1 });
        for (var r6 = 1; r6 < rows; r6++) lines.push({ x1: bx - 14, y1: by + r6 * ch, x2: bx + bw, y2: by + r6 * ch, lv: 1 });
        for (var s = 1; s < rows + cols; s++) { var pts = []; for (var r7 = 0; r7 < rows; r7++) { var c7 = s - 1 - r7; if (c7 >= 0 && c7 < cols) pts.push([[bx + c7 * cw, by + (r7 + 1) * ch], [bx + (c7 + 1) * cw, by + r7 * ch]]); } if (pts.length) { var lo = pts[0][0], hi = pts[pts.length - 1][1]; lines.push({ x1: lo[0], y1: lo[1], x2: hi[0], y2: hi[1], lv: 1 }); } }
      }
    }
  } else {   /* polygon (from its centre), trigrid (a triangle of triangles) or tiles (the question's own tiling): parts are polygons; each owns the edges not drawn before */
    var polys2 = [], cxp, cyp;
    if (kind === 'polygon') {
      var sd = w.sides || 6, R2 = Math.min(B.w, B.h) / 2; cxp = B.x + B.w / 2; cyp = B.y + B.h / 2; N = w.parts || sd;
      var st = -90 + (sd % 2 === 0 ? 180 / sd : 0), V = function (k) { var a = (st + k * 360 / sd) * RAD; return [cxp + R2 * Math.cos(a), cyp + R2 * Math.sin(a)]; }, vs = range(sd).map(function (k) { return V(+k); });
      var bnd = []; vs.forEach(function (p, k) { bnd.push(p); if (N === 2 * sd) { var q = vs[(k + 1) % sd]; bnd.push([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); } });
      for (var b = 0; b < N; b++) polys2.push([[cxp, cyp], bnd[b], bnd[(b + 1) % N]]);
      wholeD = mo10PolyD(vs); bnd.forEach(function (p) { lines.push({ x1: p[0], y1: p[1], x2: cxp, y2: cyp, lv: 1 }); }); rot = { c: [cxp, cyp], step: 360 / N * (N === 2 * sd ? 2 : 1), round: false, types: N === 2 * sd ? 2 : 1 };
    } else if (kind === 'trigrid') {
      var n = w.rows || 3, S = Math.min(B.w, B.h / (Math.sqrt(3) / 2)), hh = S * Math.sqrt(3) / 2 / n, sw = S / n, ax = B.x + B.w / 2, ay = B.y + (B.h - S * Math.sqrt(3) / 2) / 2;
      for (var rr = 0; rr < n; rr++) { var yt = ay + rr * hh, yb = yt + hh, xL = ax - (rr + 1) * sw / 2; for (var jj = 0; jj <= rr; jj++) { polys2.push([[xL + jj * sw, yb], [xL + jj * sw + sw / 2, yt], [xL + (jj + 1) * sw, yb]]); if (jj < rr) polys2.push([[xL + jj * sw + sw / 2, yt], [xL + (jj + 1) * sw + sw / 2, yt], [xL + (jj + 1) * sw, yb]]); } }
      N = n * n; var A0 = [ax, ay], BL = [ax - S / 2, ay + n * hh], BR = [ax + S / 2, ay + n * hh]; wholeD = mo10PolyD([A0, BR, BL]); cxp = ax; cyp = ay + 2 / 3 * n * hh;
      for (var k3 = 1; k3 < n; k3++) { var y3 = ay + k3 * hh, hw = k3 * sw / 2; lines.push({ x1: ax - hw, y1: y3, x2: ax + hw, y2: y3, lv: 1 }); }
      for (var k4 = 1; k4 < n; k4++) { lines.push({ x1: BL[0] + k4 * sw, y1: BL[1], x2: A0[0] + k4 * sw / 2, y2: A0[1] + k4 * hh, lv: 1 }); lines.push({ x1: BR[0] - k4 * sw, y1: BR[1], x2: A0[0] - k4 * sw / 2, y2: A0[1] + k4 * hh, lv: 1 }); }
    } else {   /* tiles: [d, ...] in the question's own frame (box [x, y, w, h], default their bounds), scaled to fit and centred */
      var tp = (w.tiles || []).map(function (d) { return pathPolys(pathParse(d))[0] || []; }), bb = w.box && w.box.length === 4 ? [w.box[0], w.box[1], w.box[0] + w.box[2], w.box[1] + w.box[3]] : pathBox(tp);
      var sc = Math.min(B.w / (bb[2] - bb[0]), B.h / (bb[3] - bb[1])), ox = B.x + (B.w - (bb[2] - bb[0]) * sc) / 2 - bb[0] * sc, oy = B.y + (B.h - (bb[3] - bb[1]) * sc) / 2 - bb[1] * sc;
      polys2 = tp.map(function (ps) { return ps.map(function (p) { return [p[0] * sc + ox, p[1] * sc + oy]; }); }); N = polys2.length;
      wholeD = polys2.map(mo10PolyD).join(''); var all2 = [].concat.apply([], polys2); cxp = (Math.min.apply(null, all2.map(function (p) { return p[0]; })) + Math.max.apply(null, all2.map(function (p) { return p[0]; }))) / 2; cyp = (Math.min.apply(null, all2.map(function (p) { return p[1]; })) + Math.max.apply(null, all2.map(function (p) { return p[1]; }))) / 2;
    }
    var own3 = mo10Own(polys2);
    polys2.forEach(function (ps, k) { var c = mo10Cen(ps), bx2 = pathBox([ps]); parts.push({ d: mo10PolyD(ps), c: c, edges: own3[k], inP: [c[0], c[1] + 6], nP: [c[0], c[1] + 6], lP: c, cP: c, r: 2 * mo10Area(ps) / mo10Per(ps), area: mo10Area(ps), typ: kind === 'polygon' ? (rot.types === 2 ? k % 2 : 0) : kind === 'trigrid' ? (ps[0][1] > ps[1][1] ? 0 : 1) : Math.round(bx2[2] - bx2[0]) + 'x' + Math.round(bx2[3] - bx2[1]), poly: ps }); });
    center = [cxp, cyp]; var allp = [].concat.apply([], polys2); bbox = [Math.min.apply(null, allp.map(function (p) { return p[0]; })), Math.min.apply(null, allp.map(function (p) { return p[1]; })), Math.max.apply(null, allp.map(function (p) { return p[0]; })), Math.max.apply(null, allp.map(function (p) { return p[1]; }))];
    if (kind === 'polygon') parts.forEach(function (p) { var dx = p.c[0] - cxp, dy = p.c[1] - cyp, l = Math.hypot(dx, dy) || 1; p.nP = [p.c[0] + dx / l * (Math.min(B.w, B.h) / 2 + numOut - l), p.c[1] + dy / l * (Math.min(B.w, B.h) / 2 + numOut - l) + 6]; });
  }
  var areas = parts.map(function (p) { return p.area; }), amax = Math.max.apply(null, areas), amin = Math.min.apply(null, areas);
  return { kind: kind, N: N, parts: parts, lines: lines, grooves: grooves, wholeD: wholeD, center: center, rot: rot, bbox: bbox, levels: lv ? lv.length : 1, equal: amax - amin <= 0.01 * amax, R: kind === 'circle' || kind === 'ring' ? Math.min(B.w, B.h) / 2 : null, box: B };
}
/* the single-whole layout: circle, bar and grid with no new value keep the old places exactly; a gather leaves room on the right for the gathered parts; decor round the whole leaves a margin */
/* MO-10 v23/v24 play on the ladder only (html.pl2-ladder, thin player 2b): off it the bank's questions draw and play as before */
function mo10Ladder() { return typeof document !== 'undefined' && !!document.documentElement && document.documentElement.classList.contains('pl2-ladder'); }
function mo10Layout1(v) {
  var kind = v.whole || 'circle', round = (v.decor || []).some(function (d) { return d && d.on === 'whole'; }), gat = !!v.gather, G, H = 300, fpos, cpos, slots = null, gather = null;
  var groups = mo10Groups(v), nG = groups.length + (groups.length && mo10Rest(v, groups).length && v.writeRest !== false ? 1 : 0);
  if (gat) {   /* the whole on the left, its outline again on the right: the parts gather there in order; the fraction below both */
    var Bl = kind === 'bar' ? { x: 20, y: 40, w: 190, h: 70 } : kind === 'grid' || kind === 'diagrid' ? mo10GridBox(v, { x: 20, y: 30, w: 190, h: 190 }) : { x: 25, y: 30, w: 180, h: 180 };
    /* a bar gathers below itself, not beside, so it keeps the picture's whole width and is drawn large (MO-10 v23; Admin, 3 Dec 2026, G4 Q64).
       What is written (the fractions) is laid out under the bar and moves down by the gather's room only once the parts are gathered
       (gather.shift): a form that never gathers (On your own) draws only what it shows, with no empty room kept for the gather */
    if (kind === 'bar' && mo10Ladder()) { Bl = { x: 20, y: 30, w: 400, h: 96 }; G = mo10Geo(v, Bl, 18); var dy = Bl.h + 56; gather = { dx: 0, dy: dy, shift: dy, G: mo10Geo(v, { x: Bl.x, y: Bl.y + dy, w: Bl.w, h: Bl.h }, 18) }; }
    else { G = mo10Geo(v, Bl, 18); var dx = 230; gather = { dx: dx, G: mo10Geo(v, { x: Bl.x + dx, y: Bl.y, w: Bl.w, h: Bl.h }, 18) }; }
    var yb = G.bbox[3]; fpos = [BW / 2 - 60, yb + 62, 30]; cpos = [BW / 2 + 60, yb + 62]; H = yb + 110 + (gather.shift || 0);
  } else if (kind === 'circle' && !round && !v.tiles) { G = mo10Geo(v, { x: 45, y: 35, w: 210, h: 210 }, 24); fpos = [350, 130, 34]; cpos = [350, 222]; }
  else if (kind === 'bar') { G = mo10Geo(v, { x: 30, y: round ? 80 : 60, w: 380, h: 100 }); fpos = [130, round ? 278 : 258, 30]; cpos = [270, round ? 278 : 258]; H = round ? 320 : 300; }
  else if (kind === 'grid' && !v.cutBy && !round) { var rows = v.rows || 2, cols = v.cols || 3, cw = Math.min(110, 300 / cols), ch = Math.min(90, 200 / rows), gx = 30, gy = 40; if (rows === cols) cw = ch = Math.min(cw, ch);   /* Issues #261 (26 Nov, G4 Q817): a grid of as many rows as columns is a square, its cells square */ G = mo10Geo(v, { x: gx, y: gy, w: cols * cw, h: rows * ch }); H = gy + rows * ch + 40; fpos = [gx + cols * cw + 55, gy + rows * ch / 2 - 10, 30]; cpos = [fpos[0], fpos[1] + 80]; }
  else {   /* the new wholes: fitted in a 230 box on the left, the fraction on the right */
    var m = round ? 34 : 0, B = kind === 'grid' || kind === 'diagrid' ? mo10GridBox(v, { x: 25 + m, y: 30 + m, w: 240 - 2 * m, h: 230 - 2 * m }) : { x: 25 + m, y: 30 + m, w: 240 - 2 * m, h: 230 - 2 * m };
    G = mo10Geo(v, B, 22); fpos = [355, 130, 32]; cpos = [355, 222]; H = Math.max(300, G.bbox[3] + 50 + m);
  }
  /* MO-10 v15 (Q767, Admin's option a, 1 Dec 2026): in a square picture area (VModels.area, its width over its height, under 1.2) a lone circle
     takes the box: it stands centred at the top, the groups' fractions with their swatches in a row under it, and the count (n/N, taken / all)
     in a row under that; a wider area keeps the fraction column on the right. The area is the form's, so the picture never changes size within
     it (KIT.57). */
  var area = +(window.VModels && window.VModels.area) || 0;
  if (!gat && kind === 'circle' && !round && !v.tiles && area > 0 && area < 1.2) {
    G = mo10Geo(v, { x: 95, y: 8, w: 250, h: 250 }, 24); var cx = BW / 2, y1 = G.bbox[3] + 44, SP = 92;
    slots = nG ? range(nG).map(function (i) { i = +i; return [cx + 22 + (i - (nG - 1) / 2) * SP, y1]; }) : null;   /* each slot's swatch sits 62 to the left of its fraction: the row is centred on the swatches and fractions together */
    var y2 = nG ? y1 + 72 : y1; fpos = [cx - 56, y2, 26]; cpos = [cx + 56, y2]; H = y2 + 36;
    return { G: G, H: H, fpos: fpos, cpos: cpos, slots: slots, gather: null, under: true };
  }
  if (nG) {   /* one fraction per group, each with its swatch: a column on the right, or a row under a bar */
    var right = !gat && kind !== 'bar', below = !!(gather && gather.shift), x0 = right ? fpos[0] + 14 : 0, top = right ? Math.max(40, (H - nG * 76) / 2 + 30) : (G.bbox[3] + 70);
    slots = range(nG).map(function (i) { i = +i; return right ? [x0, top + i * 76] : [BW / (nG + 1) * (i + 1) + 14, top]; });   /* range() gives strings: '1' + 1 was '11', so a bar's 2nd and 3rd group fractions landed off the picture (G4 Q454, Q95, Q437, 11 Nov) */
    if (below) { fpos = [fpos[0], top + 76, fpos[2]]; cpos = [cpos[0], top + 76]; H = top + 76 + 48 + gather.shift; }   /* a bar that gathers below: the groups' fractions in a row under the bar, the whole's a row lower; all move under the gathered parts once gathered, never onto them (MO-10 v21; G4 Q64 step 4: the written 1/5 lay on the gather's outline) */
    if (!right) H = Math.max(H, top + 50 + (below ? gather.shift : 0));
  }
  return { G: G, H: H, fpos: fpos, cpos: cpos, slots: slots, gather: gather };
}
function mo10GridBox(v, B) { var rows = v.whole === 'bar' ? 1 : (v.rows || 2), cols = v.cols || 3, cs = Math.min(B.w / cols, B.h / rows, v.whole === 'diagrid' ? 80 : 90); return { x: B.x + (B.w - cs * cols) / 2, y: B.y + (B.h - cs * rows) / 2, w: cs * cols, h: cs * rows }; }
/* the tint groups as drawn: [{id, keys, hue, label, printed}], keys given or the first `count` parts not in an earlier group */
function mo10Groups(v) {
  var N = mo10N(v), used = {}, out = [];
  (Array.isArray(v.groups) ? v.groups : []).forEach(function (g, i) { var ks; if (Array.isArray(g.keys)) ks = g.keys.map(String); else { ks = []; for (var k = 0; k < N && ks.length < (+g.count || 0); k++) if (!used[k]) ks.push(String(k)); } ks.forEach(function (k) { used[k] = 1; }); out.push({ id: String(g.id), keys: ks, hue: g.hue, label: g.label, printed: !!g.printed }); });
  out.forEach(function (g) { if (!g.hue) g.hue = MO10_HUES.concat(['azure', 'grape']).find(function (h) { return !out.some(function (x) { return x.hue === h; }); }); });   /* a group with no hue takes the first kit hue no other group uses */
  return out;
}
function mo10Rest(v, groups) { var N = mo10N(v), inG = {}; groups.forEach(function (g) { g.keys.forEach(function (k) { inG[k] = 1; }); }); return range(N).filter(function (k) { return !inG[k]; }); }
function mo10N(v) { var k = v.whole || 'circle', lv = Array.isArray(v.cuts) && v.cuts.length ? v.cuts.reduce(function (a, b) { return a * b; }, 1) : 0;
  if (k === 'grid') return v.cutBy === 'cols' ? (v.cols || 3) : v.cutBy === 'rows' ? (v.rows || 2) : (v.rows || 2) * (v.cols || 3); if (k === 'diagrid') return (v.rows || 2) * (v.cols || 3) * 2; if (k === 'trigrid') return (v.rows || 3) * (v.rows || 3); if (k === 'tiles') return (v.tiles || []).length;
  if (k === 'polygon') return v.parts || v.sides || 6; if (lv) return lv; if (Array.isArray(v.angles)) return v.angles.length; if (Array.isArray(v.at)) return v.at.length + 1; return v.parts || (k === 'bar' ? 6 : 2); }
function mo10Given(v) { var g = v.given; if (g === true || g === 'cut') return { cut: 99, shade: false }; if (g === 'shaded') return { cut: 99, shade: true }; if (typeof g === 'number') return { cut: g, shade: false }; return { cut: 0, shade: false }; }
function mo10Ring(p) { var b = p.box; return b ? [[b[0], b[1]], [b[0] + b[2], b[1]], [b[0] + b[2], b[1] + b[3]], [b[0], b[1] + b[3]]] : [p.c]; }
function mo10Hue(s, hue) { if (hue) { s.setAttribute('data-hue', hue); s.classList.add('mo10-tint'); } else { s.removeAttribute('data-hue'); s.classList.remove('mo10-tint'); } }
function mo10Labels(v, N) { var out = {}, l = v.labels; if (Array.isArray(l)) l.forEach(function (t, i) { if (t != null && t !== '' && i < N) out[String(i)] = String(t); }); else if (l && typeof l === 'object') Object.keys(l).forEach(function (k) { if (+k < N) out[String(+k)] = String(l[k]); }); return out; }
/* the row (W-MO10-1): 2 to 6 lettered wholes, 1 to 3 to a line, all at one scale. A whole is tapped by its cell, its body (pick key: its label); when its parts are tappable (tap: true)
   they lie above that target, and the host's gate (api.tapOnly, by the keys of the input in hand) leaves live the wholes or the parts; a step that names a whole (cut:A, take:A,
   number:A, count:A, write:A, check:A, judge:A) plays it alone while the others rest; a plain step plays every whole. ask 'equal' or [n, d] or {parts: d} computes the right wholes,
   judged by judge. */
var MO10_MATS = ['plain', 'paper', 'pizza', 'chocolate', 'cake', 'chapati', 'roti', 'chikki', 'dhokla', 'barfi', 'apple'], MO10_CONTACT = { cake: 'food', chapati: 'food', roti: 'food', dhokla: 'food', barfi: 'food', chikki: 'chocolate' };   /* round 2: the row's per-whole materials, and the sound each cut makes */
var MO10_ROW = { per: 2, given: 'shaded', ask: [1, 3], wholes: [{ label: 'A', whole: 'circle', parts: 3, taken: 2 }, { label: 'B', whole: 'circle', parts: 4, taken: 1 }, { label: 'C', whole: 'circle', parts: 3, taken: 1 }, { label: 'D', whole: 'circle', angles: [0, 90, 200], taken: 1 }] };
/* the wholes of a row that answer its ask, computed from the values (KIT.2): 'equal' (cut into equal parts), 'unequal', [n, d] (equal parts, d of them, n shaded), {parts: d} (equal, d parts) */
function mo10RowLines(ws, per) { var out = [], cur = []; ws.forEach(function (w, i) { if (w.gather) { if (cur.length) out.push(cur); out.push([i]); cur = []; return; } cur.push(i); if (cur.length === per) { out.push(cur); cur = []; } }); if (cur.length) out.push(cur); return out; }   /* round 2: a whole that gathers has a line of its own */
function mo10Equal(w) { var k = w.whole || 'circle', xs;
  if (k === 'bar' && Array.isArray(w.at) && !Array.isArray(w.cuts)) { xs = [0].concat(w.at.map(Number)).concat([1]); }
  else if (k === 'circle' && Array.isArray(w.angles) && !Array.isArray(w.cuts)) { xs = w.angles.map(Number).concat([+w.angles[0] + 360]); }
  else if (k === 'tiles' && Array.isArray(w.tiles)) { var ar = w.tiles.map(function (d) { var p = pathPolys(pathParse(d))[0] || []; return mo10Area(p); }), mx = Math.max.apply(null, ar); return mx - Math.min.apply(null, ar) <= 0.03 * mx; }
  else return true;
  var sp = []; for (var i = 1; i < xs.length; i++) sp.push(xs[i] - xs[i - 1]); var a = Math.max.apply(null, sp); return a - Math.min.apply(null, sp) <= 0.01 * a; }
function mo10RowRight(v) {
  var ask = v.ask; if (ask == null || !Array.isArray(v.wholes)) return [];
  return v.wholes.filter(function (w0) { if (w0.label == null) return false; var w = Object.assign({}, v.base || {}, w0); w.whole = w.whole || v.whole || 'circle'; var N = mo10N(w), eq = mo10Equal(w), gs = mo10Groups(w), t = w.taken == null ? (gs.length ? gs.reduce(function (a, g) { return a + g.keys.length; }, 0) : 1) : Array.isArray(w.taken) ? w.taken.length : +w.taken;
    if (ask === 'equal') return eq; if (ask === 'unequal') return !eq; if (Array.isArray(ask)) return eq && N === +ask[1] && t === +ask[0]; if (ask && ask.parts) return eq && N === +ask.parts; return false; }).map(function (w) { return String(w.label); });
}

/* a row of math blocks (fraction, sign, fraction): the gap between two blocks is one rule, measured from the ink edges (a fraction's bar ends), the same either side of the sign:
   --cc-work-gap when the design system defines it, else 0.35 of the digit height. The blocks start a single gap apart; glyph arrive opens exactly the sign's width plus one gap. */
function workGap(svg, s) { var root = svg.closest('.vm'), v = root ? parseFloat(getComputedStyle(root).getPropertyValue('--cc-work-gap')) : NaN; return isFinite(v) && v > 0 ? v : 0.35 * 0.72 * s; }
function fw(g) { return Math.abs(+g._bar.getAttribute('x2') - +g._bar.getAttribute('x1')); }
function moveFrac(g, x) { var dx = x - g._x; [g._n, g._d].forEach(function (t) { t.setAttribute('x', +t.getAttribute('x') + dx); }); g._bar.setAttribute('x1', +g._bar.getAttribute('x1') + dx); g._bar.setAttribute('x2', +g._bar.getAttribute('x2') + dx); if (g._whole) g._whole.setAttribute('x', +g._whole.getAttribute('x') + dx); g._x = x; }
function pairRow(svg, L, cx, y, A, B, sign, s) {
  var tA = fracText(L.labels, 0, y, A[0], A[1], { size: s }), tB = fracText(L.labels, 0, y, B[0], B[1], { size: s }), slot = el('text', { class: 'vm-t lg', x: cx, y: y + 10, 'aria-hidden': 'true' }, L.labels, sign);
  var g = workGap(svg, s), ws = slot.getBBox().width || 16; slot.textContent = '';
  moveFrac(tA, cx - g / 2 - fw(tA) / 2); moveFrac(tB, cx + g / 2 + fw(tB) / 2);
  [tA, slot, tB].forEach(function (e, i) { e.setAttribute('data-expr', 'cmp'); e.setAttribute('data-expr-i', i); });
  hide(tA); hide(tB); hide(slot); return { tA: tA, tB: tB, slot: slot, room: ws + g, gap: g };
}

/* MO-05  Shape with cuts: {shape: square|rect|circle|triangle, cuts:[fractions across, 0..1], answer: the index of the cut that halves it} */
var CLIPN = 0;

/* MO-05 on the question's own outline (9 Nov, LO L-NM-789 "Make and judge halves of a shape", method M1: lay one part on the other; if they cover exactly, the parts are equal).
   {outline: an SVG path d in the question's coordinates, box?: [x, y, w, h] the frame they live in, then one of:
     cuts: [[x1, y1, x2, y2], ...] (1 to 6 lines, any angle), labels?: one per cut, answer: an index or a list of indices, ask?: no cut chosen until one is tapped (picks cut0, cut1, ...);
     given: true, cuts: [one line] printed on the shape, halves: true|false;
     dots: [[x, y], ...] on the outline, join: true, answer: [[i, j], ...] the accepted pairs (picks d0, d1, ...)},
     with dots on one shape of several (on), layout: 'stack' | 'line' lays every shape out afresh at one size (mo5Stack, open point #12).
   The shape is scaled uniformly (the path itself is transformed, never a transformed group) to fit the board with room for every flap it may fold to land inside; the chosen cut is extended
   to cross the whole shape; the scissors cut along it (fraction . slice); the smaller part (the right or lower one when they are equal) folds over the cut line (sheet . fold at any angle:
   3D flap, dotted ghost, soft shading) and the verdict is written; then it unfolds (KIT.97). The sheet's own fill and outline are clipped to the part that stays while the flap is up. */
function mo5Geo(outline, box) { var segs = pathParse(outline), polys = pathPolys(segs), bb = pathBox(polys); var own = [bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]]; return { segs: segs, polys: polys, bb: own, box: box && box.length === 4 ? box.map(Number) : own }; }
function mo5Mirror(o, q) { var d = (q[0] - o.a[0]) * o.n[0] + (q[1] - o.a[1]) * o.n[1]; return [q[0] - 2 * d * o.n[0], q[1] - 2 * d * o.n[1]]; }
/* a cut in the outline's coordinates: its chord across the shape, the side that folds (the smaller part; the right or lower one when equal) and the box where that part lands */
function mo5Line(G, L, check) {
  if (L && !Array.isArray(L)) { if (!mo5IsCut(L)) return null; var P = L.pts.map(function (q) { return [+q[0], +q[1]]; }), a = P[0], b = P[P.length - 1], ux = b[0] - a[0], uy = b[1] - a[1], ul = Math.hypot(ux, uy) || 1, nn = [-uy / ul, ux / ul]; if (nn[0] < -1e-9 || (Math.abs(nn[0]) <= 1e-9 && nn[1] < 0)) nn = [-nn[0], -nn[1]];   // a cut drawn as it is (stage 2, W-MO05-1): never folded over, so no room beyond it
    return { a: a, b: b, u: [ux / ul, uy / ul], n: nn, side: 1, check: 'fold', rb: pathBox([P]), pl: P }; }
  var ch = pathChord(G.polys, L); if (!ch) return null;
  var sd = pathSides(G.polys, G.bb || G.box, ch), tot = sd.pos + sd.neg, side = Math.abs(sd.pos - sd.neg) <= 0.02 * tot ? 1 : (sd.pos < sd.neg ? 1 : -1), pts = [ch.a, ch.b];
  if (check === 'turn') {   // a half-turn about the cut's midpoint: the part sweeps a circle there, so the room it needs is that circle's box
    var c = [(ch.a[0] + ch.b[0]) / 2, (ch.a[1] + ch.b[1]) / 2], r = Math.hypot(ch.a[0] - c[0], ch.a[1] - c[1]);
    G.polys.forEach(function (p) { p.forEach(function (q) { if (side * ((q[0] - ch.a[0]) * ch.n[0] + (q[1] - ch.a[1]) * ch.n[1]) > 0) r = Math.max(r, Math.hypot(q[0] - c[0], q[1] - c[1])); }); });
    return { a: ch.a, b: ch.b, u: ch.u, n: ch.n, side: side, check: 'turn', rb: [c[0] - r, c[1] - r, c[0] + r, c[1] + r] };
  }
  G.polys.forEach(function (p) { p.forEach(function (q) { if (side * ((q[0] - ch.a[0]) * ch.n[0] + (q[1] - ch.a[1]) * ch.n[1]) > 0) pts.push(mo5Mirror(ch, q)); }); });
  return { a: ch.a, b: ch.b, u: ch.u, n: ch.n, side: side, check: 'fold', rb: pathBox([pts]) };
}
function mo5Union(G, ls) { var U = [G.box[0], G.box[1], G.box[0] + G.box[2], G.box[1] + G.box[3]]; ls.forEach(function (o) { if (!o) return; U = [Math.min(U[0], o.rb[0]), Math.min(U[1], o.rb[1]), Math.max(U[2], o.rb[2]), Math.max(U[3], o.rb[3])]; }); return U; }
function mo5Board(o, mp) { return o && { a: mp(o.a), b: mp(o.b), u: o.u, n: o.n, side: o.side, check: o.check, pl: o.pl ? o.pl.map(mp) : undefined }; }
/* stage 3 (10 Nov, W-MO05-10): how much of the shape a fold (or a half-turn, check turn) about a board line leaves uncovered: the inside points of a grid whose image falls outside
   the shape, over all the inside points (the audit's own measure, fold-verdict); under 3% the parts cover exactly */
function mo5CoverMiss(polys, o) {
  var b = pathBox(polys), N = 72, tot = 0, bad = 0, cx = (o.a[0] + o.b[0]) / 2, cy = (o.a[1] + o.b[1]) / 2;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N; if (!pathIn(polys, x, y)) continue; tot++;
    var q = o.check === 'turn' ? [2 * cx - x, 2 * cy - y] : mo5Mirror(o, [x, y]); if (!pathIn(polys, q[0], q[1])) bad++; }
  return tot ? bad / tot : 1;
}
/* how many parts some cuts make: the inside points of a grid, grouped by the side of each cut they lie on, joined where they touch */
function mo5Parts(polys, ls) {
  var b = pathBox(polys), N = 64, id = [], tot = 0, i, j;
  for (i = 0; i < N; i++) for (j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N; id[i * N + j] = pathIn(polys, x, y) ? ls.reduce(function (s, l, k) { return s + (((x - l.a[0]) * l.n[0] + (y - l.a[1]) * l.n[1]) > 0 ? 1 << k : 0); }, 0) : -1; if (id[i * N + j] >= 0) tot++; }
  var seen = [], parts = 0;
  for (i = 0; i < N * N; i++) { if (id[i] < 0 || seen[i]) continue; var st = [i], sz = 0; seen[i] = 1;
    while (st.length) { var q = st.pop(), qi = Math.floor(q / N), qj = q % N; sz++; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (dd) { var a = qi + dd[0], c = qj + dd[1], r = a * N + c; if (a >= 0 && a < N && c >= 0 && c < N && !seen[r] && id[r] === id[i]) { seen[r] = 1; st.push(r); } }); }
    if (sz >= Math.max(3, 0.004 * tot)) parts++; }
  return parts;
}
/* the scissors travel the chord from its upper end (its left end when level), starting just off the paper */
function mo5Path(o) { var p = o.a, q = o.b; if (p[1] > q[1] + 1e-6 || (Math.abs(p[1] - q[1]) <= 1e-6 && p[0] > q[0])) { p = o.b; q = o.a; } var L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L; return { x1: p[0] - 16 * ux, y1: p[1] - 16 * uy, x2: q[0], y2: q[1] }; }
function mo5Verdict(t, o, shapeId, txt, good) { t.setAttribute('data-verdict', good ? 'cover' : 'gap'); t.setAttribute('data-check', o.check === 'turn' ? 'turn' : 'fold'); t.setAttribute('data-axis', [o.a[0], o.a[1], o.b[0], o.b[1]].map(function (x) { return x.toFixed(2); }).join(' ')); t.setAttribute('data-side', String(o.side)); t.setAttribute('data-shape', shapeId); show(t); return M.typeIn(t, txt); }
function andList(a) { return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; }

/* layout 'stack' | 'line' (open point #12, Hithesh, 16 Nov, on G4 Q203: "stack the tiles (tiles 1 and 2 above, tile 3 below at full width, or let the row wrap), all three
   one size, every tap at least 44 px"; KIT.56): with dots on one shape of several (on), the shapes are laid out afresh, every shape the same size. stack: the others
   (the shapes shown for comparison) side by side on the upper line, in the outline's order, and the shape the dots are on alone on the lower line, centred. line: all of
   them in one line, in the outline's order. Each shape keeps its own proportions and is scaled so its longer side is as long as every other's. Everything the values place
   in the outline's coordinates goes with the shape it belongs to: the dots (with on), marks and cuts (by their middle), partLabels, decor, and a lay's move, onto, to and
   flip. The maker's own placement, sizes and box are not used, so the values need not change beyond layout. The scene then fits the shapes to the board's width (no
   250-unit cap) with no room kept for folding the answer's lines (they are cut and laid as parts; tries keep theirs), so the shapes are as large as the picture allows.
   Measured on Q203 in the review room's On your own (the 16:9 frame at scale 1): line 52 px between neighbouring dots (46 px once a miss strip shows), stack 32 px,
   the maker's own layout 52 px with tiles 1 and 2 at 38% of tile 3's size. The On your own picture is wide and short (1136 x 373 frame px), so two lines halve every shape:
   stack cannot reach 44 px there; line can. Returns the values re-laid (a copy), or the values themselves when there is nothing to lay out. */
function mo5Stack(v) {
  var segs = pathParse(v.outline), subs = mo5Subpaths(segs), polys = subs.map(function (q) { return pathPolys(q)[0]; }), n = subs.length, on = +v.on, line5 = v.layout === 'line';
  if (n < 2 || !(on >= 0 && on < n) || !Array.isArray(v.dots) || !v.dots.length) return v;
  var T = 100, GAP = 20, bbs = polys.map(function (p) { return pathBox([p]); }), ups = [];
  for (var i = 0; i < n; i++) if (line5 || i !== on) ups.push(i);
  var rowW = ups.length * T + (ups.length - 1) * GAP, W = Math.max(rowW, T), place = [];   // each shape's cell: its top-left corner; the shape centred in it at scale f
  ups.forEach(function (i, k) { place[i] = [(W - rowW) / 2 + k * (T + GAP), 0]; }); if (!line5) place[on] = [(W - T) / 2, T + GAP];
  var tf = polys.map(function (p, i) { var b = bbs[i], w = b[2] - b[0], h = b[3] - b[1], f = T / Math.max(w, h, 1e-6); return { f: f, tx: place[i][0] + (T - f * w) / 2 - f * b[0], ty: place[i][1] + (T - f * h) / 2 - f * b[1] }; });
  function owner(q) { for (var k = 0; k < n; k++) if (pathIn([polys[k]], q[0], q[1])) return k; var best = 0, bd = Infinity;   // the shape it is in, else the nearest (by its box)
    bbs.forEach(function (b, k) { var dx = Math.max(b[0] - q[0], 0, q[0] - b[2]), dy = Math.max(b[1] - q[1], 0, q[1] - b[3]), d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = k; } }); return best; }
  function at(q, k) { var t = tf[k == null ? owner(q) : k]; return [+(t.f * q[0] + t.tx).toFixed(2), +(t.f * q[1] + t.ty).toFixed(2)]; }
  function seg(c) { var k = owner([(c[0] + c[2]) / 2, (c[1] + c[3]) / 2]); return at([c[0], c[1]], k).concat(at([c[2], c[3]], k)); }
  function pt2(q) { return Array.isArray(q) && q.length === 2 && isFinite(q[0]) && isFinite(q[1]); }
  var o = Object.assign({}, v);
  o.outline = subs.map(function (q, i) { return pathMap(q, tf[i].f, tf[i].tx, tf[i].ty); }).join(' ');
  o.box = [0, 0, W, line5 ? T : 2 * T + GAP];   // the frame is the shapes' own bounds: the scene sizes them to the board, no margin of the maker's
  if (Array.isArray(v.dots)) o.dots = v.dots.map(function (q) { return at(q, on); });
  if (Array.isArray(v.marks)) o.marks = v.marks.map(seg);
  if (Array.isArray(v.cuts)) o.cuts = v.cuts.map(function (c) { if (Array.isArray(c)) return seg(c); if (c && Array.isArray(c.pts)) { var k = owner(pathBox([c.pts]).reduce(function (s, x, j) { s[j % 2] += x / 2; return s; }, [0, 0])); return Object.assign({}, c, { pts: c.pts.map(function (q) { return at(q, k); }) }); } return c; });
  if (Array.isArray(v.partLabels)) o.partLabels = v.partLabels.map(function (p) { var q = at([+p.x, +p.y]); return Object.assign({}, p, { x: q[0], y: q[1] }); });
  if (Array.isArray(v.decor)) o.decor = v.decor.map(function (dc) { var sg = pathParse(dc.d), b = segBox(sg), k = owner([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); return Object.assign({}, dc, { d: pathMap(sg, tf[k].f, tf[k].tx, tf[k].ty) }); });
  if (Array.isArray(v.lays)) o.lays = v.lays.map(function (l) { var c = Object.assign({}, l); ['move', 'onto', 'to'].forEach(function (key) { if (pt2(l[key])) c[key] = at(l[key]); }); if (Array.isArray(l.flip) && l.flip.length === 4) c.flip = seg(l.flip); return c; });
  return o;
}

/* MO-05 row (9 Nov): 2 to 8 shapes in a row (two rows from 5 up), each with its own printed cut and its label under it; the child taps the shapes that are halves
   (picks are the labels; each labelled shape is a real button). cut: the scissors cut each shape in turn; fold: each is checked one at a time (folded over its cut, or given a half-turn about
   the cut's midpoint: check 'turn') and its verdict is written under it; unfold: they all go back; judge: the picks against the shapes whose halves is true.
   {shapes: [{outline, box?, cut: [x1, y1, x2, y2] | cuts: [[...], [...]] (one or two lines), label?, halves (true | false | 'auto': the drawing measures whether the part laid by its check covers the other, G4 W115 Play), check?: 'fold' | 'turn'}, ...], groups?: [{title, from, to}, ...]}
   A shape with no label is a printed example: drawn, cut and checked like the others, its verdict written, but not a button. A shape cut twice is not folded: its verdict is the count of
   its parts ("3 parts"). groups: a short title over a run of shapes ("Jaya has cut:", "Which of these?"); each group starts its own row (at most 4 shapes a row). */
var MO5_ROW = [
  { outline: 'M0 0H160V100H0Z', cut: [80, -10, 80, 110], label: 'A', halves: true },
  { outline: 'M0 0H160V100H0Z', cut: [55, -10, 55, 110], label: 'B', halves: false },
  { outline: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z', cut: [12, 12, 88, 88], label: 'C', halves: true },
  { outline: 'M60 0L120 110L0 110Z', cut: [60, -10, 60, 120], label: 'D', halves: true }];
function mo5RowRuns(n, groups, cap, wide) {   // the rows: lists of shape indices, each with the title it starts with (if any); cap (polish, 10 Nov): at most that many shapes in a row; wide (v24): a wide board takes up to cap in one row
  cap = Math.max(1, cap || 4);
  if (!groups || !groups.length) { var rows0 = wide ? Math.ceil(n / cap) : n <= 4 ? 1 : 2, cols0 = Math.min(cap, Math.ceil(n / rows0)), out0 = []; rows0 = Math.ceil(n / cols0); for (var r0 = 0; r0 < rows0; r0++) out0.push({ ids: range(n).slice(r0 * cols0, (r0 + 1) * cols0).map(Number), title: null }); return out0; }
  var runs = [], at = 0, gs = groups.slice().sort(function (p, q) { return p.from - q.from; });
  gs.forEach(function (gr) { if (gr.from > at) runs.push({ from: at, to: gr.from - 1, title: null }); runs.push({ from: gr.from, to: gr.to, title: String(gr.title) }); at = gr.to + 1; });
  if (at < n) runs.push({ from: at, to: n - 1, title: null });
  var out = []; runs.forEach(function (ru) { var len = ru.to - ru.from + 1, k = Math.ceil(len / Math.min(4, cap)), per = Math.ceil(len / k); for (var j = 0; j < k; j++) { var ids = []; for (var q = ru.from + j * per; q <= Math.min(ru.to, ru.from + (j + 1) * per - 1); q++) ids.push(q); if (ids.length) out.push({ ids: ids, title: j === 0 ? ru.title : null }); } });
  return out;
}
/* polish (10 Nov): a row line's pad. The lines of one shape lie close together and cross, so a 44 px stroke along each line covered its neighbours' and many could not be
   tapped. Each line now has one round pad (.vm-pad: 44 CSS px down to a board of 312 px, a 375 px phone, so MO5_PAD_R user units) on its own length or just past one of its ends
   (a tab, at most MO5_TAB beyond the outline), marked by a knob on the line (at its end for a tab), and placed so that no two pads overlap: in its own cell, the pads of a shape at
   least two radii apart, the middle of each line first. A row whose lines cannot get such pads at its width takes fewer shapes in a row (mo5RowCap), so each is drawn larger. */
var MO5_PAD_R = 31, MO5_TAB = 19;
function mo5LinePts(o, n) { var p = o.pl || [o.a, o.b], ls = [], tot = 0, out = [], m = p.length - 1; for (var k = 0; k < m; k++) { var l = Math.hypot(p[k + 1][0] - p[k][0], p[k + 1][1] - p[k][1]); ls.push(l); tot += l; }
  for (var j = 0; j <= n; j++) { var d = tot * (0.06 + 0.88 * j / n), q = 0; while (q < ls.length - 1 && d > ls[q]) { d -= ls[q]; q++; } var f = ls[q] ? d / ls[q] : 0; out.push({ c: [p[q][0] + f * (p[q + 1][0] - p[q][0]), p[q][1] + f * (p[q + 1][1] - p[q][1])], r: Math.abs(j / n - 0.5) }); }
  out.forEach(function (x) { x.k = x.c; });   // on the line: the knob is the pad's centre
  [[p[0], p[1]], [p[m], p[m - 1]]].forEach(function (e) { var L = Math.hypot(e[0][0] - e[1][0], e[0][1] - e[1][1]) || 1, ux = (e[0][0] - e[1][0]) / L, uy = (e[0][1] - e[1][1]) / L;
    [0.35, 0.7, 1].forEach(function (f) { out.push({ c: [e[0][0] + f * MO5_TAB * ux, e[0][1] + f * MO5_TAB * uy], k: e[0], r: 0.5 + f }); }); });   // a tab past the end: its knob at the end
  return out.sort(function (a, b) { return a.r - b.r; }); }
function mo5PadPlace(lines, bound) {   // lines: each line's {a, b, pl?} (null skipped); bound(p): the pad's centre may sit there. Returns {at: [{c, k} or null], ok}
  var D = 2 * MO5_PAD_R, ids = [], cands = lines.map(function (o, i) { if (!o) return []; ids.push(i); var all = mo5LinePts(o, 24), in5 = all.filter(function (x) { return bound(x.c); }); return in5.length ? in5 : all; }), cur = [], nodes = 0;
  function far(p, upto, d) { for (var j = 0; j < upto; j++) { var q = cur[ids[j]].c; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < d) return false; } return true; }
  function dfs(j) { if (j === ids.length) return true; var cs = cands[ids[j]]; for (var c = 0; c < cs.length; c++) { if (++nodes > 40000) return false; if (far(cs[c].c, j, D)) { cur[ids[j]] = cs[c]; if (dfs(j + 1)) return true; } } return false; }
  var ok = dfs(0);
  if (!ok) ids.forEach(function (i, j) { var best = null, bd = -1; cands[i].forEach(function (x) { var m = 1e9; for (var q = 0; q < j; q++) { var r = cur[ids[q]].c; m = Math.min(m, Math.hypot(x.c[0] - r[0], x.c[1] - r[1])); } if (m > bd + 1e-6) { bd = m; best = x; } }); cur[i] = best; });   // best effort: each pad as far from the others as it can be
  return { at: lines.map(function (o, i) { return o && cur[i] ? cur[i] : null; }), ok: ok };
}
/* the most shapes a row may take so that every labelled shape's lines get pads that do not overlap (the scale each shape would have in a cell of that width, as the row draws it) */
function mo5RowCap(list, geo0, n, groups, bw) {   // bw (v24): the row's board width; a board wider than the kit's 440 may take every shape in one row
  bw = bw || BOARD_W; var top = bw > BOARD_W ? Math.max(4, Math.min(8, n)) : 4;
  var tab = list.some(function (sh) { return sh.label != null && String(sh.label) !== '' && (sh.lines || []).length; }); if (!tab) return top;
  for (var cap = top; cap > 1; cap--) { var runs = mo5RowRuns(n, groups, cap, bw > BOARD_W), cols = Math.max.apply(null, runs.map(function (r) { return r.ids.length; })), cw = (bw - 20) / cols, chH = runs.length === 1 ? 150 : 120;
    var fits = list.every(function (sh, i) { var q = geo0[i]; if (sh.label == null || String(sh.label) === '' || !q.cl.some(Boolean)) return true; var s = Math.min((cw - 18) / q.uw, chH / q.uh), c0 = (q.U[0] + q.U[2]) / 2, mp = function (p) { return [s * (p[0] - c0), s * p[1]]; };
      return mo5PadPlace(q.cl.map(function (o) { return o && mo5Board(o, mp); }), function (p) { return Math.abs(p[0]) <= cw / 2 - MO5_PAD_R; }).ok; });
    if (fits) return cap; }
  return 1;
}
function mo5RowBoard(v) { var a = +(window.VModels && window.VModels.area) || 0, n = (v.shapes || []).length || 4;   /* the shape of the box the player draws it in */ if (v.layout === 'column' || !(a > 1.6) || n < 3) return BOARD_W;
  return Math.round(Math.min(3 * BOARD_W, Math.max(BOARD_W, a * 300))); }   /* a one-line row is about 300 high: the board as wide as the area's shape allows */
function mo5RowGeo(sh) {   // a row shape's geometry in its own frame (its scale in a cell is set once the row's width is known)
  var G = mo5Geo(sh.outline, sh.box), raw = Array.isArray(sh.cuts) ? sh.cuts : sh.cut != null || !sh.lines ? [sh.cut] : [], two = raw.length > 1, chk = sh.check === 'turn' && !two ? 'turn' : undefined;
  var os = raw.map(function (c2) { return mo5Line(G, c2, chk); }), U = mo5Union(G, two || chk ? [] : os), DS = mo5DecorSegs(sh.decor);   // a turn lands on the shape itself: no room beyond it, so equal sheets are drawn the same size
  DS.forEach(function (dc) { var b = segBox(dc.segs); U = [Math.min(U[0], b[0]), Math.min(U[1], b[1]), Math.max(U[2], b[2]), Math.max(U[3], b[3])]; });   // decor (9 Nov, stage 1) has room too
  var uw = Math.max(1, U[2] - U[0]), uh = Math.max(1, U[3] - U[1]), cl = (sh.lines || []).map(function (c2) { return mo5Line(G, c2); });
  return { G: G, two: two, os: os, U: U, uw: uw, uh: uh, s: 1, DS: DS, cl: cl, plain: os.every(function (o) { return !o || !o.pl; }) && raw.length <= 2 };
}

/* MO-05 pieces (9 Nov, stage 1): loose pieces laid one on another (M1: lay one on the other; if it covers exactly, they are the same size). Torn chapatis, a piece of chikki and
   three to choose from, pairs of loose pieces, a cookie with its wedge pulled away, a napkin turned and laid on another: none is one shape with one straight cut.
   {pieces: [{outline, at?: [dx, dy], label?, caption?, tap?, decor?}, ...] (2 to 8, in one frame, box?: [x, y, w, h]),
    groups?: [{label?, caption?, pieces: [i, ...]}] (pairs and rows: each group in its own cell, a row of up to 4 cells, at one scale; a labelled group is tapped as one),
    lays: [{move, onto, turn?, flip?, to?, id?}] (move and onto: a piece's label or #i), want?: 'cover' | 'gap'}.
   A labelled piece (tap not false) or a labelled group is a real button; its pick is its label. caption: words under a piece or group that is not tapped ("Tara's part").
   lay: the moving piece lifts, turns over first if flip (the kit's fold-over, sheet . fold, about the line down its centre, or about the line flip gives), slides while it turns by
   turn degrees (clockwise) about its own centre, and settles with its centre on the other's centre (or on to); the verdict is written ("covers exactly" or "does not cover"), computed
   from the geometry (mo5Lays: what is left uncovered, over 3% is "does not cover"), then it goes back and keeps its result: its outline green when it covered, red with a cross when not. It is a little see-through while it lies there, so the piece under it shows where it
   is not covered. Script ids: lay (every lay in order), lay:<id> (one lay: its id, else the moving piece's label, else its group's label, else #k). judge: the picks against the
   labelled pieces or groups whose lay gives `want` (cover by default). */
var MO5_PIECES = { box: [0, 0, 470, 200], pieces: [
  { outline: 'M20 58h56v112h-56Z', caption: "Tara's part" }, { outline: 'M128 72h42v84h-42Z', label: 'A' }, { outline: 'M196 86h112v56h-112Z', label: 'B' }, { outline: 'M334 75h112v78h-112Z', label: 'C' }],
  lays: [{ move: 'A', onto: '#0' }, { move: 'B', onto: '#0', turn: 90 }, { move: 'C', onto: '#0', turn: 90 }] };
/* Split the stage (Hithesh, 21 Nov, G4 Q141: "in the glance we are not able to understand which is the reference shape and which are all the options"):
   when every lay goes onto one unlabelled piece on the left (Tara's part) and the pieces laid on it are the labelled choices, the given piece stands
   alone on the left, a dashed divider follows, and the choices sit to its right, moved MO5_SPLIT further from it. Pairs, groups and sets are drawn as before. */
var MO5_SPLIT = 84;
function mo5RefPiece(v) {
  var ps = v.pieces || [], ls = v.lays || []; if (v.groups && v.groups.length || !ls.length || ls.some(function (l) { return !l || Array.isArray(l.move); })) return -1;
  var t = mo5Ref(v, ls[0].onto); if (t < 0 || ls.some(function (l) { return mo5Ref(v, l.onto) !== t || mo5Ref(v, l.move) === t; })) return -1;
  var ref = ps[t], tapped = function (pc) { return pc && pc.label != null && String(pc.label) !== '' && pc.tap !== false; }; if (tapped(ref)) return -1;
  var opts = ps.map(function (pc, i) { return i; }).filter(function (i) { return i !== t && tapped(ps[i]); }); if (opts.length < 2) return -1;
  var bb = function (i) { return mo5PieceGeo(ps[i]).bb; }, rr = bb(t)[2]; return opts.every(function (i) { return bb(i)[0] > rr; }) ? t : -1;   // the given piece is left of every choice
}
function mo5SplitValues(v, t) {
  var sh = function (pc) { var at = Array.isArray(pc.at) ? pc.at : [0, 0]; return Object.assign({}, pc, { at: [(+at[0] || 0) + MO5_SPLIT, +at[1] || 0] }); };
  var moved = function (r) { var i = mo5Ref(v, r); return i >= 0 && i !== t; };
  return Object.assign({}, v, { pieces: v.pieces.map(function (pc, i) { return i === t ? pc : sh(pc); }), box: Array.isArray(v.box) ? [v.box[0], v.box[1], v.box[2] + MO5_SPLIT, v.box[3]] : v.box,
    lays: v.lays.map(function (l) { return Array.isArray(l.flip) && moved(l.move) ? Object.assign({}, l, { flip: [l.flip[0] + MO5_SPLIT, l.flip[1], l.flip[2] + MO5_SPLIT, l.flip[3]] }) : l; }) });
}
/* Play all in the parts mode (stage 2): open; cut (the chosen, joined or printed cuts, round by round); fold and unfold only where one straight cut is checked (a printed cut with
   halves, or one line through dots); number, lay and shade when the values use them; judge */
function mo5PlayScript(v, script) { var cuts = v.cuts || [], one = (v.given && cuts.length === 1 && Array.isArray(cuts[0]) && typeof v.halves === 'boolean') || (v.dots && (+v.joins || 1) === 1);
  var want = { open: 1, cut: 1, fold: one, unfold: one, number: v.number != null, lay: Array.isArray(v.lays) && v.lays.length, shade: (v.shade || []).some(function (g) { return g && !g.given; }), judge: 1 };
  return script.filter(function (s) { return want[s.id]; }); }
function mo5RowScript(v, script) { var sh = v.shapes || [], use = { number: sh.some(function (x) { return x && x.number != null; }), lay: Array.isArray(v.lays) && v.lays.length > 0, shade: sh.some(function (x) { return x && (x.shade || []).some(function (g) { return g && !g.given; }); }) };
  return script.filter(function (s) { return !(s.id in use) || use[s.id]; }); }
/* the cuts made, as the face engine takes them on the board: a straight cut by its chord's two ends (so a line through dots on one shape of several cuts that shape only) */
function mo5BoardCuts(os) { return os.filter(Boolean).map(function (q) { return { pts: q.pl || [q.a, q.b] }; }); }
function mo6None() { return Promise.resolve(); }
/* The acts of Step by step (the ladder; the thin player, 2 Dec 2026; Admin, 1 Dec 2026: "widget-specific behaviour belongs in the widget, not
   the player"). A step whose input is {type: 'act', do, ...} asks the child to DO one thing on the picture; what that thing does to the picture
   is the drawing's, said here; the player only shows the control the act names, judges the number the child set against the step's accept,
   and says the step's own words. actOf(fig, do) returns the act for the picture fig ({model, variant, values}), or null (a count with no
   picture change). An act is:
     control  'counter' (the design system's Counter: − and +, 56 px; a number from min to max) or 'press' (one big button, one press a move)
     live     the picture is drawn again on every change of the number (a cut), else only on Check (a deal)
     draw(fig, k, inp, store)   the picture for the number k: {model, variant, values}, or null (the step's own picture, nothing to play).
              store: the question's own memory across steps (a whole's count as earlier act steps left it), kept by the player per question
     plays(k) the moves played on Check once the picture for k is drawn (not live)
     keeps    the picture the child made stays when the step is shown after two misses (it is not drawn afresh)
     prep(fig, inp)   the picture a press or a fold-then-count act opens on; prepPlays(inp): the moves a fold-then-count plays first;
     press(n) the moves the n-th press plays
     words    what the act says (the input's own cue and replies come first) */
var cutWhole = function (fig, k) { var v0 = (fig && fig.values) || {};   /* the whole cut in k equal parts (MO-10's cut given): one whole, its look kept */
  return { model: 'MO-10', variant: undefined, values: { whole: v0.whole || 'circle', parts: k, given: 'cut', material: v0.material || 'plain', decor: v0.decor || [] } }; };
var ACTS = {
  'MO-06': { deal: { control: 'counter', keeps: true, plays: function () { return ['group']; },   /* the things dealt again into k groups, what will not share left over; then the groups are tapped whole */
    draw: function (fig, k) { if (k < 2) return null;   /* one group: the things as the step opens them, loose (null: the step's own picture, nothing played) */
      var v = fig.values || {}, o = {}; Object.keys(v).forEach(function (x) { o[x] = v[x]; }); delete o.layout; delete o.given; o.groups = k; o.spare = true; o.tap_groups = true; return { model: fig.model, variant: fig.variant, values: o }; } } },
  'MO-07': { cut: { control: 'counter', live: true, rows: true,   /* rows (two or more wholes), {on: <whole>}: that one whole cut, the others as earlier act steps left them (ladder 793, G4 W768) */
    start: function (inp, store) { return inp.start === 'carry' && store.rowsK && store.rowsK[+inp.on] ? store.rowsK[+inp.on] : null; },
    draw: function (fig, k, inp, store) { var v0 = fig.values || {}; if (fig.variant !== 'rows' || !Array.isArray(v0.rows) || inp.on == null) return cutWhole(fig, k);
      var K = {}, ks = store.rowsK || {}; Object.keys(ks).forEach(function (j) { K[j] = ks[j]; }); K[+inp.on] = k; var cutN = Object.keys(K).filter(function (j) { return K[j] > 1; }).length;
      var rows = v0.rows.map(function (r, j) { var o = {}; Object.keys(r).forEach(function (x) { o[x] = r[x]; }); o.f = K[j] > 1 ? [1, K[j]] : [0, 1]; return o; }), out = {};
      Object.keys(v0).forEach(function (x) { out[x] = v0[x]; }); out.rows = rows; out.given = 'shaded'; out.names = cutN === rows.length;   /* the drawing names every row or none: an uncut row would read 0/1 */
      delete out.lay;   /* no lay at rest: the rows share a left edge, so the shaded pieces read against each other as they are */
      return { model: fig.model, variant: fig.variant, values: out }; },
    right: function (k, inp, store) { if (inp.on != null) (store.rowsK = store.rowsK || {})[+inp.on] = k; } } },
  'MO-09': {
    fold: { control: 'press', max: 3, prep: function (fig, inp) { var v = {}; Object.keys(fig.values || {}).forEach(function (x) { v[x] = fig.values[x]; }); v.folds = +inp.max || 3; v.chain = false; v.named = 0; v.tap = !!inp.tap; return { model: fig.model, variant: fig.variant, values: v }; },
      press: function (n) { return ['fold:' + n]; }, words: { button: 'Fold', again: 'Start again', label: 'Folds' } },   /* each press the paper's own next fold, folded and opened, the crease kept (G4 Q530) */
    count: { control: 'counter', prep: function (fig) { var v = {}; Object.keys(fig.values || {}).forEach(function (x) { v[x] = fig.values[x]; }); v.chain = false; v.named = 0; return { model: fig.model, variant: fig.variant, values: v }; },
      prepPlays: function (inp) { return [].concat((inp.fold && inp.fold.plays) || ['fold:1']); }, words: { button: 'Fold' } } },   /* with inp.fold: one Fold button first, then the Counter (Admin, 1 Dec 2026: the fold is an interaction inside a step) */
  'MO-08': { lay: { control: 'taps', words: { turned: 'The piece is turned over.', back: 'The piece is back the way it was.', other: 'Lay them on {on}.', laid: '{n} laid.', cue: 'Tap the whole to lay a copy on it.' } },
    try: { control: 'taps', words: { done: 'Look at each whole. Then press Check.' } } },
  '*': { cut: { control: 'counter', live: true, draw: function (fig, k) { return cutWhole(fig, k); } } }   /* any other picture: the step's own whole, cut in k (G4 Q771) */
};
function actOf(fig, kind) { var model = fig && typeof fig === 'object' ? fig.model : fig; return (DEFINED[model] && DEFINED[model].acts && DEFINED[model].acts[kind]) || (ACTS[model] || {})[kind] || (ACTS['*'] || {})[kind] || null; }
/* W-MO06-7: the things look like themselves (PIC.9). Each icon is drawn in a 44 by 44 box about its centre: b its body (the tap part, the shade and the outline, in the kit's part
   roles), d its decor (kit roles only, never right green or wrong red: M.decor), eo an even-odd body (a ring). The noun picks the icon (plural or singular, its last word); icon names one.
   'dot' is the first form's plain circle, for a noun with no icon. */
var MO6_ICONS = (function () {
  function c(r, x, y) { x = x || 0; y = y || 0; return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0Z'; }
  function star(n, ro, ri) { var d = ''; for (var k = 0; k < 2 * n; k++) { var a = (k * 180 / n - 90) * Math.PI / 180, r = k % 2 ? ri : ro; d += (k ? 'L' : 'M') + (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a) + 1.5).toFixed(2); } return d + 'Z'; }
  function petals(n, ri, ro) { var d = '', P = function (r, a) { a = (a - 90) * Math.PI / 180; return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); }; for (var k = 0; k < n; k++) { var a0 = k * 360 / n, a1 = (k + 1) * 360 / n; d += (k ? '' : 'M' + P(ri, a0)) + 'Q' + P(ro, (a0 + a1) / 2) + ' ' + P(ri, a1); } return d + 'Z'; }
  var I = {
    dot: { b: c(22) },
    laddoo: { b: c(20), d: [{ d: c(2.4, -8, -7) + c(2, 6, -9) + c(2.4, -1, 4) + c(2, 9, 4) + c(2, -11, 6) + c(1.8, 2, 13), role: 'muted' }] },
    rasgulla: { b: c(19), d: [{ d: 'M-10 -7Q-6 -13 1 -13', role: 'surface2', line: true }] },
    ball: {  n: [22, -12], b: c(20), d: [{ d: 'M-20 0H20M-6 -19C6 -8 6 8 -6 19', line: true }] },
    marble: {  n: [22, -12], b: c(17), d: [{ d: 'M-9 5C-7 -7 7 -8 9 1', role: 'teal', line: true }] },
    bead: { b: c(16), d: [{ d: c(2.2, -9, -7), role: 'surface2' }] },
    bangle: { b: c(20) + c(13), eo: true, d: [{ d: c(2.2, 0, -16.5) + c(2.2, 0, 16.5) + c(2.2, -16.5, 0) + c(2.2, 16.5, 0), role: 'gold' }] },
    button: { b: c(18), d: [{ d: c(2.4, -5, -5) + c(2.4, 5, -5) + c(2.4, -5, 5) + c(2.4, 5, 5) }, { d: c(13), role: 'muted', line: true }] },
    cookie: { b: c(20), d: [{ d: c(2.6, -8, -6) + c(2.2, 6, -10) + c(2.6, 2, 2) + c(2.2, 10, 6) + c(2.2, -9, 9) }] },
    roti: { b: c(20), d: [{ d: 'M-12 -7a3.5 2.2 0 1 0 7 0a3.5 2.2 0 1 0 -7 0ZM3 4a4.5 2.6 0 1 0 9 0a4.5 2.6 0 1 0 -9 0ZM-10 9a3 2 0 1 0 6 0a3 2 0 1 0 -6 0ZM4 -12a2.2 2 0 1 0 4.4 0a2.2 2 0 1 0 -4.4 0Z', role: 'muted' }] },
    face: {  n: [0, 3], b: c(20), d: [{ d: c(2.6, -7, -5) + c(2.6, 7, -5) }, { d: 'M-8 6Q0 13 8 6', line: true }] },
    diya: {  n: [0, 15], b: 'M-21 -1H21C19 12 10 18 0 18C-10 18 -19 12 -21 -1Z', d: [{ d: 'M0 -21C6 -14 6 -8 0 -5C-6 -8 -6 -14 0 -21Z', role: 'gold' }] },
    candle: {  n: [22, -12], b: 'M-7 -8H7V21H-7Z', d: [{ d: 'M0 -22C5 -16 5 -12 0 -10C-5 -12 -5 -16 0 -22Z', role: 'gold' }] },
    kite: {  n: [22, -12], b: 'M0 -21L15 -3L0 21L-15 -3Z', d: [{ d: 'M0 -14V14M-9 -3H9', role: 'muted', line: true }] },
    balloon: {  n: [0, 2], b: 'M0 -21C11 -21 17 -13 17 -5C17 6 8 13 0 13C-8 13 -17 6 -17 -5C-17 -13 -11 -21 0 -21Z', d: [{ d: 'M-3.5 17L0 13L3.5 17Z' }, { d: 'M0 17C-4 19 4 20 0 22', role: 'muted', line: true }, { d: 'M-9 -9C-8 -14 -5 -16 -1 -16', role: 'surface2', line: true }] },
    flower: { b: petals(8, 12, 27), d: [{ d: c(6), role: 'gold' }] },
    star: {  n: [22, -12], b: star(5, 21, 9) },
    pot: {  n: [0, 13], b: 'M-17 -13H17V-5H13L10 20H-10L-13 -5H-17Z', d: [{ d: 'M-13 -5H13', line: true }] },
    egg: { b: 'M0 -21C11 -21 16 -3 16 6C16 15 9 21 0 21C-9 21 -16 15 -16 6C-16 -3 -11 -21 0 -21Z', d: [{ d: 'M-7 -8C-6 -12 -4 -14 -2 -15', role: 'surface2', line: true }] },
    mango: { b: 'M-4 -16C10 -19 19 -6 17 6C15 17 4 21 -6 19C-16 16 -19 4 -15 -6C-12 -12 -9 -15 -4 -16Z', d: [{ d: 'M-3 -16C1 -23 9 -23 12 -21C8 -16 3 -15 -3 -16Z', role: 'teal' }] },
    guava: { b: c(18, 0, 2), d: [{ d: 'M-4 -19.5L0 -23L4 -19.5', line: true }, { d: c(1.6, -6, 4) + c(1.6, 5, 8) + c(1.6, 3, -4), role: 'muted' }] },
    lemon: { b: 'M-21 0C-18 -10 -9 -14 0 -14C9 -14 18 -10 21 0C18 10 9 14 0 14C-9 14 -18 10 -21 0Z', d: [{ d: 'M-9 -7C-5 -10 0 -10 4 -9', role: 'surface2', line: true }] },
    banana: {  n: [22, -12], b: 'M-20 -9C-14 10 8 16 20 5C21 3 20 1 18 2C6 8 -10 3 -15 -11C-16 -14 -21 -13 -20 -9Z' },
    shell: {  n: [22, -12], b: 'M0 17L-19 -2C-15 -17 15 -17 19 -2Z', d: [{ d: 'M0 17L-9 -12M0 17V-15M0 17L9 -12', role: 'muted', line: true }, { d: 'M-5 16H5V21H-5Z' }] },
    toffee: { n: [24, -17], b: 'M-9 -8C-3 -11 3 -11 9 -8L20 -14V14L9 8C3 11 -3 11 -9 8L-20 14V-14Z', d: [{ d: 'M-3 -9V9M3 -9V9', role: 'muted', line: true }] },
    pencil: {  n: [22, -12], b: 'M-21 -6H11L21 0L11 6H-21Z', d: [{ d: 'M17 -2.4L21 0L17 2.4Z' }, { d: 'M11 -6V6', line: true }, { d: 'M-21 -6H-15V6H-21Z', role: 'gold' }] },
    eraser: {  n: [7, 6], b: 'M-18 -10H18V10H-18Z', d: [{ d: 'M-18 -10H-4V10H-18Z', role: 'teal' }] },
    samosa: {  n: [0, 12], b: 'M0 -18L21 15H-21Z', d: [{ d: 'M0 -18L-3 15', role: 'muted', line: true }] },
    katli: { b: 'M0 -21L21 0L0 21L-21 0Z', d: [{ d: 'M0 -9L9 0L0 9L-9 0Z', role: 'surface2' }] },
    barfi: {  n: [0, 8], b: 'M-17 -17H17V17H-17Z', d: [{ d: 'M-17 -7H17', role: 'muted', line: true }, { d: c(2.5, -7, -12) + c(2.5, 6, -12), role: 'teal' }] },
    idli: {  n: [0, 8], b: 'M-21 7C-21 -11 21 -11 21 7C21 11 -21 11 -21 7Z', d: [{ d: 'M-12 0Q0 -5 12 0', role: 'muted', line: true }] },
    bottle: { n: [22, -12], b: 'M-5 -21H5V-13C5 -10 12 -8 12 -2V21H-12V-2C-12 -8 -5 -10 -5 -13Z', d: [{ d: 'M-12 2H12V12H-12Z', role: 'surface2' }, { d: 'M-5 -21H5V-17H-5Z' }] },
    sheet: {  n: [22, -12], b: 'M-15 -20H9L15 -14V20H-15Z', d: [{ d: 'M-9 -8H9M-9 -1H9M-9 6H9M-9 13H4', role: 'muted', line: true }] },
    soldier: {  n: [22, -12], b: c(6, 0, -14) + 'M-9 -7H9V12H-9ZM-8 12H-1V21H-8ZM1 12H8V21H1Z', d: [{ d: 'M-6 -22H6V-17H-6Z' }, { d: 'M-9 2H9', line: true }] },
    chair: {  n: [22, -12], b: 'M-14 -21H-8V-3H14V4H-14ZM-14 4H-9V21H-14ZM9 4H14V21H9Z' },
    /* Issues #198 (Design, 26 Nov; G4 Q827): a piece of a chocolate bar, square, its raised middle (the bar's mould) drawn in */
    chocolate: { b: 'M-16 -18H16Q18 -18 18 -16V16Q18 18 16 18H-16Q-18 18 -18 16V-16Q-18 -18 -16 -18Z', d: [{ d: 'M-11 -11H11V11H-11Z', role: 'muted', line: true }, { d: 'M-18 -18L-11 -11M18 -18L11 -11M18 18L11 11M-18 18L-11 11', role: 'muted', line: true }] }
  };
  return I;
})();
var MO6_NOUNS = { marigold: 'flower', rose: 'flower', sticker: 'star', friend: 'face', tourist: 'face', child: 'face', children: 'face', guest: 'face', person: 'face', people: 'face', girl: 'face', boy: 'face', student: 'face', sweet: 'laddoo', ladoo: 'laddoo', 'kaju katli': 'katli', 'kaju-katli': 'katli', lassi: 'bottle', crayon: 'pencil', rubber: 'eraser', paper: 'sheet', page: 'sheet', coin: 'button', tomato: 'guava', apple: 'guava', orange: 'guava', lime: 'lemon', chapati: 'roti', dosa: 'roti', toy: 'ball', lamp: 'diya', flag: 'kite', toffees: 'toffee', candy: 'toffee', chocolate: 'chocolate', 'chocolate piece': 'chocolate', 'chocolate pieces': 'chocolate' };
function mo6Sing(w) { return /ies$/.test(w) ? w.slice(0, -3) + 'y' : /(oes|ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2) : /s$/.test(w) && !/ss$/.test(w) ? w.slice(0, -1) : w; }
function mo6IconOf(f) {
  if (f.icon != null) return MO6_ICONS[f.icon] ? f.icon : 'dot';
  var n = String(f.noun || '').toLowerCase().trim(), last = n.split(/\s+/).pop(), tries = [n, mo6Sing(n), last, mo6Sing(last)];
  for (var k = 0; k < tries.length; k++) { var w = tries[k]; if (MO6_NOUNS[w]) return MO6_NOUNS[w]; if (MO6_ICONS[w]) return w; }
  return 'dot';
}
function mo6Rows(f) { var lay = f.layout || {}, n = f.things; if (lay.grid) { var a = []; for (var i = 0; i < lay.grid[0]; i++) a.push(lay.grid[1]); return a; } if (lay.rows) return lay.rows.slice(); var per = n <= 6 ? n : Math.ceil(n / Math.ceil(n / 6)), out = []; while (n > 0) { out.push(Math.min(per, n)); n -= per; } return out; }
function mo6Ways(r) { if (r == null) return []; if (typeof r === 'string') return [r]; if (Array.isArray(r) && r.length && Array.isArray(r[0]) && typeof r[0][0] === 'number') return [r]; return Array.isArray(r) ? r : []; }
function mo6WayName(w) { return typeof w === 'string' ? w : 'blocks'; }
/* the arrangement laid out in a band W wide from y 0: the things' centres, their cells, the pitch, the container's box, the label's place and the printed holders (W-MO06-2).
   Printed blocks of a grid (given [[r0, c0, r1, c1], …]) part the grid with a gap between holders; printed sizes (given [n, …]) sit side by side, each holder's things in a small
   grid inside it (two rows of holders when one row would make the things too small). Dots map from cell units (W-MO06-4) through gx/gy. */
function mo6Geo(f, W, o) {
  o = o || {}; if (Array.isArray(f.given) && f.given.length && !Array.isArray(f.given[0])) return mo6GeoSizes(f, W, o);
  var rows = mo6Rows(f), r = rows.length, c = Math.max.apply(null, rows), blocks = Array.isArray(f.given) ? f.given : null, pad = f.container ? 14 : 0, hp = blocks ? 8 : 0, GAP = 30, k, g = { pos: [], cell: [], rows: rows, r: r, c: c, hold: [] };
  var gx = [], gy = []; for (k = 0; k <= c; k++) gx.push(0); for (k = 0; k <= r; k++) gy.push(0);
  if (blocks) blocks.forEach(function (b) { if (b[1] > 0) gx[b[1]] = GAP; if (b[3] + 1 < c) gx[b[3] + 1] = GAP; if (b[0] > 0) gy[b[0]] = GAP + 12; if (b[2] + 1 < r) gy[b[2] + 1] = GAP + 12; });   // rows of holders keep room for a checked holder's count under it
  var sx = gx.reduce(function (a, b) { return a + b; }, 0), sy = gy.reduce(function (a, b) { return a + b; }, 0);
  var p = Math.min(o.maxP || 66, (W - 2 * pad - 2 * hp - sx) / c); if (o.maxH) p = Math.min(p, (o.maxH - 2 * pad - 2 * hp - sy - (f.label ? 28 : 0)) / r);
  var w = 2 * pad + 2 * hp + c * p + sx, x0 = (W - w) / 2 + pad + hp, y0 = pad + hp, acc = 0;
  g.colX = []; g.rowY = []; for (k = 0; k < c; k++) { acc += gx[k]; g.colX.push(x0 + acc + (k + .5) * p); } acc = 0; for (k = 0; k < r; k++) { acc += gy[k]; g.rowY.push(y0 + acc + (k + .5) * p); }
  rows.forEach(function (m, i) { for (var j = 0; j < m; j++) { g.pos.push([g.colX[j], g.rowY[i]]); g.cell.push([i, j]); } });
  g.p = p; g.s = Math.min(1, p / 62); g.gx = gx; g.gy = gy; g.hp = hp; g.box = [x0 - hp - pad, 0, w, 2 * pad + 2 * hp + r * p + sy + (pad && blocks && blocks.some(function (b) { return b[2] + 1 >= r; }) ? GAP : 0)]; g.h = g.box[3];   /* in a container, the bottom row of holders keeps room for its checked count inside it, off the container's edge (G4 Issues #394, Q110, Q518, Q521) */
  if (blocks) blocks.forEach(function (b) { var idx = []; g.cell.forEach(function (q, i) { if (q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]) idx.push(i); }); var xa = g.colX[b[1]] - p / 2 - hp, ya = g.rowY[b[0]] - p / 2 - hp; g.hold.push({ idx: idx, box: [xa, ya, g.colX[b[3]] + p / 2 + hp - xa, g.rowY[b[2]] + p / 2 + hp - ya] }); });
  /* cell units to the board: a half is a column's (row's) middle, a whole number the middle of the gap between two, 0 and cols (rows) the outer edge (the container's, else the holders', else the cells') */
  var ex = pad ? pad : hp ? hp : 10, kn = function (cs, lo, hi) { var a = [[0, lo]]; cs.forEach(function (x, k) { if (k) a.push([k, (cs[k - 1] + x) / 2]); a.push([k + .5, x]); }); a.push([cs.length, hi]); return a; };
  var KX = kn(g.colX, g.colX[0] - p / 2 - ex, g.colX[c - 1] + p / 2 + ex), KY = kn(g.rowY, g.rowY[0] - p / 2 - ex, g.rowY[r - 1] + p / 2 + ex), lerp = function (K, u) { for (var i = 1; i < K.length; i++) if (u <= K[i][0]) { var a = K[i - 1], b = K[i]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0]); } return K[K.length - 1][1]; };
  g.ux = function (u) { return lerp(KX, u); }; g.uy = function (u) { return lerp(KY, u); };
  if (f.label != null && String(f.label) !== '') { g.labelY = g.h + 22; g.h += 30; }
  return g;
}
function mo6GeoSizes(f, W, o) {
  var sz = f.given, K = sz.length, hp = 8, GS = 14, LH = f.labels ? 26 : 0, hc = sz.map(function (z) { return z <= 3 ? z : z === 4 ? 2 : z <= 9 ? 3 : 4; }), hr = sz.map(function (z, i) { return Math.ceil(z / hc[i]); });
  function fit(lines) { var per = Math.ceil(K / lines), p = o.maxP || 66, rowsOf = []; for (var a = 0; a < K; a += per) rowsOf.push(range(Math.min(per, K - a)).map(function (x) { return a + +x; })); rowsOf.forEach(function (ix) { var cols = ix.reduce(function (s, i) { return s + hc[i]; }, 0); p = Math.min(p, (W - ix.length * 2 * hp - (ix.length - 1) * GS) / cols); }); if (o.maxH) { var hh = rowsOf.reduce(function (s, ix) { return s + Math.max.apply(null, ix.map(function (i) { return hr[i]; })); }, 0); p = Math.min(p, (o.maxH - rowsOf.length * (2 * hp + LH) - (rowsOf.length - 1) * GS) / hh); } return { p: p, rowsOf: rowsOf }; }
  var F = fit(1); if (F.p < 40 && K > 3) F = fit(2);
  var p = F.p, g = { pos: [], cell: null, hold: [], p: p, s: Math.min(1, p / 62), sizes: true }, y = 0;
  F.rowsOf.forEach(function (ix) {
    var mh = Math.max.apply(null, ix.map(function (i) { return hr[i]; })), wsum = ix.reduce(function (s, i) { return s + hc[i] * p + 2 * hp; }, 0) + (ix.length - 1) * GS, x = (W - wsum) / 2; y += LH;
    ix.forEach(function (i) { var bw = hc[i] * p + 2 * hp, bh = mh * p + 2 * hp, idx = [], base = g.pos.length;
      for (var j = 0; j < sz[i]; j++) { var row = Math.floor(j / hc[i]), inRow = Math.min(hc[i], sz[i] - row * hc[i]); g.pos.push([x + hp + (hc[i] - inRow) * p / 2 + (j % hc[i] + .5) * p, y + hp + (mh - hr[i]) * p / 2 + (row + .5) * p]); idx.push(base + j); }
      g.hold.push({ idx: idx, box: [x, y, bw, bh] }); x += bw + GS; });
    y += mh * p + 2 * hp + GS + 26;
  });
  g.h = y - GS - 26; g.box = [0, 0, W, g.h]; return g;
}
/* the groups a way makes: lists of thing indices (rows, columns, or blocks [r0, c0, r1, c1] of cells, ends included) */
function mo6WayGroups(geo, w) {
  var out = [], i, k;
  if (w === 'rows') for (k = 0; k < geo.r; k++) out.push([]);
  else if (w === 'cols') for (k = 0; k < geo.c; k++) out.push([]);
  else for (k = 0; k < w.length; k++) out.push([]);
  geo.cell.forEach(function (q, i) { if (w === 'rows') out[q[0]].push(i); else if (w === 'cols') out[q[1]].push(i); else w.forEach(function (b, k) { if (q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]) out[k].push(i); }); });
  return out.filter(function (a) { return a.length; });
}
function mo6Equal(sizes) { return sizes.length > 0 && sizes.every(function (z) { return z === sizes[0]; }); }
function mo6Plural(noun, k) { var s = String(noun || 'thing').toLowerCase(); return k === 1 ? s : /(s|x|ch|sh)$/.test(s) ? s + 'es' : /[^aeiou]y$/.test(s) ? s.slice(0, -1) + 'ies' : /[^aeiou]o$/.test(s) ? s + 'es' : s + 's'; }
/* W-MO06-5: a row of up to 4 collections, frames A-D, at one scale: each a still picture (shaded things, half of each thing shaded, one printed ring round some or all) or a
   collection with its own groups that plays its own steps (group:A, take:A, count:A). A frame is tapped whole (pick key: its label); which frames are right is computed from the
   question's groups and take (or want: 'whole'), never typed. */
function mo6FrameRight(f, G, T, want) {
  var n = f.things, q = n * T / G;
  if (want === 'whole') return f.ringed === 'all' || (Array.isArray(f.ringed) && f.ringed.length === n);
  if (f.half) return false;   // each thing taken as the whole: a part of every thing, not a group of the things
  if (Array.isArray(f.shaded)) return f.shaded.length === q;
  if (Array.isArray(f.ringed)) return f.ringed.length === q;
  if (Array.isArray(f.given)) { var sz = mo6GivenSizes(f); return mo6Equal(sz) && sz.length === G; }
  return false;
}
function mo6GivenSizes(f) { if (!Array.isArray(f.given)) return []; if (!Array.isArray(f.given[0])) return f.given.slice(); var geo = mo6Geo(f, 400); return f.given.map(function (b) { return geo.cell.filter(function (q) { return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]; }).length; }); }
function mo6Inherit(f, v) { var o = {}; ['noun', 'icon'].forEach(function (k) { if (v[k] != null) o[k] = v[k]; }); for (var k in f) if (k !== 'label') o[k] = f[k]; o._lab = f.label; return o; }   // a frame's label is its letter, not a printed label

/* MO-08 counted landings (10 Nov, stage 2: W-MO08-1). The piece is laid end to end and every landing is COUNTED, not named n/n (A13): {piece: [1, d], copies, label: 'count'
   | 'fraction', laid?, dir?, whole_ref?, rows?, ends?, look?, caption?}. label 'count': each copy is numbered as it lands, 1, 2, 3 ... (STEP.32) and the whole is written in words
   ("4 quarters make 1 whole"); 'fraction' keeps the old names under the copies (1/4, 2/4 ...). laid: k copies already laid at open (1 is the piece alone). dir: right (default) or
   up (one row, laid upward from the bottom). whole_ref: true or {caption, look}: the whole printed above the row (or beside it, up), from the same edge, a printed reference.
   copies past the whole (copies > d) are laid past its end and written "left over" (computed). rows: [{piece, copies, label?, caption?, look?}] 1 to 3 rows laid against one
   printed whole (the whole is then always drawn); lay:<label> (or lay:#i) lays one row. ends: [{label, at}] tappable dots along the row at `at` piece lengths from the start: the
   dot at 0 (where it starts) and the dot at d (where the whole ends) are right, computed. look: bar (default) | strip | ribbon | pencil | stick | rope, how the piece looks (PIC.9);
   the whole's look in whole_ref.look. Every count, sentence and verdict comes from the values. */
function mo8Pt(o, u, w) { return o.up ? [o.x + w, o.y - u] : [o.x + u, o.y + w]; }   // a point u along the piece and w across it, laid right or upward
function mo8Shape(look, o, len, th, ends) {   // the outline of a piece (or the whole) of length len and thickness th, in its look, from origin o; and its decor
  /* stage 3 (10 Nov, Hithesh: "the ribbon to be continuous when connected"): ends {s, e} says which ends keep their shape (default both); a copy joined to the next one has a flat end there,
     so copies laid end to end read as one continuous strip, a seam line between them */
  var S0 = !ends || ends.s !== false, E0 = !ends || ends.e !== false;
  var P = function (u, w) { var q = mo8Pt(o, u, w); return q[0].toFixed(2) + ' ' + q[1].toFixed(2); }, poly = function (pts) { return 'M' + pts.map(function (p) { return P(p[0], p[1]); }).join('L') + 'Z'; }, dec = [];
  var d = poly([[0, 0], [len, 0], [len, th], [0, th]]);
  if (look === 'pencil') { var t = Math.min(len * 0.25, th * 1.1); d = E0 ? poly([[0, 0], [len - t, 0], [len, th / 2], [len - t, th], [0, th]]) : poly([[0, 0], [len, 0], [len, th], [0, th]]);
    if (E0) dec.push({ d: poly([[len - t * 0.32, th / 2 - th * 0.16], [len, th / 2], [len - t * 0.32, th / 2 + th * 0.16]]), role: 'ink' });
    if (S0) dec.push({ d: poly([[0, 0], [Math.min(len * 0.07, 12), 0], [Math.min(len * 0.07, 12), th], [0, th]]), role: 'emphasis' }, { d: poly([[Math.min(len * 0.07, 12), 0], [Math.min(len * 0.12, 20), 0], [Math.min(len * 0.12, 20), th], [Math.min(len * 0.07, 12), th]]), role: 'gold' }); }
  else if (look === 'ribbon') { var n = Math.min(10, th * 0.45); d = poly([[0, 0], [len, 0], [len + n, th / 2], [len, th], [0, th], [n, th / 2]]); dec.push({ d: 'M' + P(n * 0.28 + 1, th * 0.14) + 'L' + P(len + n * 0.28 - 1, th * 0.14) + 'M' + P(n * 0.28 + 1, th * 0.86) + 'L' + P(len + n * 0.28 - 1, th * 0.86), role: 'emphasis', line: true }); }
  /* M09 review (Admin, 24 Nov, p91: "the parts overlap properly - the right initial unit needs to be chosen ... when merged it becomes a straight line - this is wrong"): the ribbon is a
     chevron, a notch at its start and a point of the same angle at its end, and it never changes when copies join (mo8Join leaves it): copy k's notch takes copy k-1's point exactly,
     so every laid copy is the piece the child saw alone, and the whole is the same shape. Replaces stage 3's flattened joins for the ribbon. */
  else if (look === 'stick') { var r = Math.min(th / 2, len / 2), pts = [], k; if (E0) { for (k = 0; k <= 8; k++) { var a = -Math.PI / 2 + Math.PI * k / 8; pts.push([len - r + r * Math.cos(a), th / 2 + r * Math.sin(a)]); } } else pts.push([len, 0], [len, th]);
    if (S0) { for (k = 0; k <= 8; k++) { var b = Math.PI / 2 + Math.PI * k / 8; pts.push([r + r * Math.cos(b), th / 2 + r * Math.sin(b)]); } } else pts.push([0, th], [0, 0]); d = poly(pts); }   /* a stick: its rounded ends; its middle stays clear for the count */
  else if (look === 'rope') { var s = ''; for (var u = 6; u < len - 4; u += 10) s += 'M' + P(u, 2) + 'L' + P(Math.min(len - 2, u + 6), th - 2); dec.push({ d: s, role: 'muted', line: true }); }
  return { d: d, decor: dec };
}
/* MO-08 candidates (10 Nov, stage 2: W-MO08-3, the whole from a part, C2): one piece of any outline says "I am 1/d of my whole"; d copies of it are laid on each of 2 to 5
   lettered candidate wholes, drawn at one scale, and whether they fill it exactly is computed (the copies cover the candidate with no gap, no overlap and nothing over: under 3% of
   its area wrong, MO-05 pieces' rule), kept green or red on the candidate. {pieces: [{outline, says: [1, d], label?, decor?, pivot?, of?}] (1 to 3; or piece: {...}),
   candidates: [{label, outline, decor?, fit?, centre?}] (2 to 5), fit?: 'tile' | 'around', ask?: <piece label>}. How the copies are laid (fit): 'tile' (default) end to end in rows
   from the candidate's top left corner, as many to a row as fit its width, the piece as it lies or turned a quarter (whichever covers better, as a child tries both); 'around': each
   copy turned 360/d further about the piece's pivot ([x, y], its corner or centre point), the pivot on the candidate's centre (centre, else the middle of its box); or a list
   [{to: [x, y], turn?}] (d of them): where each copy's centre lands, turned by turn degrees. Ids: try (every piece on every candidate), try:<candidate> (the piece, or the last piece
   named, on one candidate), try:<piece> (that piece on every candidate), try:<piece>.<candidate>. Each copy appears on the piece (the piece itself never moves), slides and turns to
   its place and is numbered as it lands (STEP.32); the verdict is written under the candidate; the copies leave, and the candidate keeps a fill (green) but not a miss: a wrong try's red lasts only while its copies lie there (v15); stay: true keeps the copies, numbered, until the next try (v16). pair:<piece>.<whole> acts out one match: the piece picked, then the whole, the try, then the piece's letter tagged beside the whole's, kept (v18). A try that goes past the whole lays the copies that fit and the first that does not, which stays where it would lie, numbered, faint and dashed past the whole's edge (v17; KIT.99's misfit, which wiggled and went back, only with VMoves.misfitOnto = false). judge: the tapped candidates
   against those the asked piece (ask, else the first) fills exactly. Copies are slid and turned, never turned over. */
/* KIT.84 (Hithesh, 17 Nov, G4 Q264-Q267: "if we don't put it on a grid ... I can only make very wild and senseless guesses"): grid: <cell> (squares)
   or {cell, kind: 'square' | 'tri'} (a triangle grid, for shapes made of equal triangles: rangoli tiles, pattern blocks). The cell is in the values' units; every corner of every
   piece and whole sits on the grid (vm_check), the wholes stand on one grid line and the pieces on another, so a length is read by counting cells. */
function mo8Lattice(kind, g, x0, y0) { var hh = kind === 'tri' ? g * Math.sqrt(3) / 2 : g;
  return { kind: kind, g: g, hh: hh, x0: x0, y0: y0, off: function (j) { return kind === 'tri' && ((j % 2) + 2) % 2 ? g / 2 : 0; },
    near: function (x, yy) { var j = Math.round((yy - y0) / hh), o = this.off(j), i = Math.round((x - x0 - o) / g); return [x0 + i * g + o, y0 + j * hh]; } }; }
function mo8Snap(o, s, lat) {   // moves a placed shape so its lowest corner (the leftmost of them) is on the grid: the rest follow, as the shape's corners are grid steps apart
  var a = null; o.polys.forEach(function (pp) { pp.forEach(function (q) { if (!a || q[1] > a[1] + 1e-6 || (Math.abs(q[1] - a[1]) <= 1e-6 && q[0] < a[0])) a = q; }); }); if (!a) return;
  var px = s * a[0] + o.tx, py = s * a[1] + o.ty, t = lat.near(px, py); o.tx += t[0] - px; o.ty += t[1] - py; }
function mo8GridPath(lat, xl, xr, top, bot) {   // the grid lines from the row at or above top to the row at or below bot, across xl to xr
  var j0 = Math.floor((top - lat.y0) / lat.hh + 1e-6), j1 = Math.ceil((bot - lat.y0) / lat.hh - 1e-6), d = [], f = function (n) { return n.toFixed(1); };
  for (var j = j0; j <= j1; j++) { var yy = lat.y0 + j * lat.hh; d.push('M' + f(xl) + ' ' + f(yy) + 'H' + f(xr)); }
  if (lat.kind === 'square') { for (var x = lat.x0 + Math.ceil((xl - lat.x0) / lat.g) * lat.g; x <= xr + 1e-6; x += lat.g) d.push('M' + f(x) + ' ' + f(lat.y0 + j0 * lat.hh) + 'V' + f(lat.y0 + j1 * lat.hh)); }
  else for (var jj = j0; jj < j1; jj++) { var ya = lat.y0 + jj * lat.hh, yb = ya + lat.hh, oa = lat.off(jj), ob = lat.off(jj + 1);
    for (var xa = lat.x0 + oa - lat.g * (1 + Math.ceil((lat.x0 + oa - xl) / lat.g)); xa <= xr + lat.g; xa += lat.g) [-1, 1].forEach(function (sg) { var xb = xa + sg * lat.g / 2; d.push('M' + f(xa) + ' ' + f(ya) + 'L' + f(xb) + ' ' + f(yb)); }); }   /* drawn past both edges; the caller clips it to xl..xr */
  return d.join(''); }
/* a shape of the question's own outline drawn by Content Canvas (figure · cut-shape, outline traced), in board units: each ring its own shape, scaled into
   Canvas's 30..410 x 30..235 room and mounted back at its place; cell: its unit sections (the whole's grid) dashed inside it; shaded: every piece shaded.
   Returns a <g> holding the frames (clone it for a laid copy). */
function ccShape(layer, rings, o) {
  o = o || {}; var g = el('g', { class: 'vm-ccshape' }, layer);
  rings.forEach(function (ring) { if (ring.length > 2 && Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 1e-6) ring = ring.slice(0, -1); if (ring.length < 3) return;
    var b = pathBox([ring]), w = Math.max(1, b[2] - b[0]), h = Math.max(1, b[3] - b[1]), k = Math.min(1, 380 / w, 205 / h);
    var vals = { outline: 'traced', vertices: ring.map(function (q) { return [+((q[0] - b[0]) * k + 30).toFixed(2), +((q[1] - b[1]) * k + 30).toFixed(2)]; }) }, nx = o.cell ? Math.round(w / o.cell) : 1, ny = o.cell ? Math.round(h / o.cell) : 1;
    if (nx * ny > 1 && nx * ny <= 24) { vals.across = range(nx - 1).map(function (i) { return (+i + 1) / nx; }); vals.down = range(ny - 1).map(function (i) { return (+i + 1) / ny; }); vals.dashed = ['across', 'down']; }
    var n = o.shaded ? (vals.across ? nx * ny : 1) : 0, ok = function (vv) { try { ContentCanvas.validate({ type: 'figure', variant: 'cut-shape', values: vv }); return null; } catch (e) { return e.message; } };
    for (var tries = 0; tries < 4; tries++) { if (n) vals.shaded = range(n).map(Number); var err = ok(vals); if (!err) break; var m = /pieces 0 to (\d+)/.exec(err); if (m && n) { n = +m[1] + 1; continue; } if (vals.across) { delete vals.across; delete vals.down; delete vals.dashed; n = o.shaded ? 1 : 0; continue; } break; }
    ccMount(g, b[0] - 30 / k, b[1] - 30 / k, 440 / k, 440, 280, { type: 'figure', variant: 'cut-shape', values: vals }); });
  return g;
}
function mo8TryCC(svg, v, P, ctx) {
  /* MO-08 candidate wholes on Content Canvas (1 Dec 2026, the fallbacks round): derived line for line from mo8Try, every piece and every candidate
     whole drawn by Content Canvas (figure · cut-shape, its own traced outline, its unit sections dashed), each laid copy a clone of the Canvas
     piece (turned over by a mirror, where Books' scene folded a flap). Books keeps the words, the pads, the grid of triangles, the decor and the motion. */
  svg.setAttribute('data-material', 'paper');
  if (!Array.isArray(v.candidates)) v = MO8_TRY;   // the gallery's example
  var L = layers(svg), PCS = mo8TryPieces(v), CS = v.candidates || [], uid = 'vmc8' + (++CLIPN);
  var pg = PCS.map(function (pc, i) { var g = mo5PieceGeo(pc); g.d = (pc.says || [1, 2])[1]; g.lab = pc.label != null && String(pc.label) !== '' ? String(pc.label) : (PCS.length > 1 ? '#' + i : null); g.pc = pc; return g; });
  var cg = CS.map(function (c, i) { var g = mo5PieceGeo(c); g.lab = c.label != null && String(c.label) !== '' ? String(c.label) : '#' + i; g.c = c; return g; });
  /* every try, computed once: tries[p][c] */
  var tries = pg.map(function (p, pi) { return cg.map(function (c) { var f = c.c.fit != null ? c.c.fit : v.fit; if (f && typeof f === 'object' && !Array.isArray(f)) f = f[p.lab] || 'tile'; var r = mo8Fits(p, c, p.d, f || 'tile', p.pc.pivot, c.c.centre); r.p = pi; return r; }); });
  function grow(b, q) { return [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
  var cbox = cg.map(function (c, ci) { var b = pathBox(c.polys); c.decor.forEach(function (dc) { b = grow(b, segBox(dc.segs)); }); tries.forEach(function (row) { var pb = pathBox(pg[row[ci].p].polys); row[ci].ms.forEach(function (m) { [[pb[0], pb[1]], [pb[2], pb[1]], [pb[0], pb[3]], [pb[2], pb[3]]].forEach(function (q) { var r = mo8Apply(m, q); b = grow(b, [r[0], r[1], r[0], r[1]]); }); }); }); return b; });
  var pbox = pg.map(function (p) { var b = p.bb.slice(); p.decor.forEach(function (dc) { b = grow(b, segBox(dc.segs)); }); return b; });
  var n = cg.length, pw = (BW - 20) / Math.max(1, pg.length), GR = mo8GridOf(v), perRow = n;
  var scaleAt = function (cw) { return Math.min.apply(null, cbox.map(function (b) { return Math.min((cw - 14) / Math.max(1, b[2] - b[0]), 150 / Math.max(1, b[3] - b[1])); }).concat(pbox.map(function (b) { return Math.min((pw - 30) / Math.max(1, b[2] - b[0]), 96 / Math.max(1, b[3] - b[1])); }))); };
  var s = scaleAt((BW - 20) / n);
  if (GR && n > 2 && s * GR.cell < 12) { perRow = Math.ceil(n / 2); s = scaleAt((BW - 20) / perRow); }   /* KIT.84 (17 Nov, G4 Q278): a grid too fine to count puts the wholes in two rows, each on its own grid line, so each is drawn bigger */
  var cw = (BW - 20) / perRow, nRows = Math.ceil(n / perRow), RG = 50;
  var y = 18, ph = Math.max.apply(null, pbox.map(function (b) { return s * (b[3] - b[1]); })), texts = [], items = [];
  /* the pieces, top row, each with what it says: "I am 1/d of my whole" */
  var lat = GR ? mo8Lattice(GR.kind, s * GR.cell, 10, 8) : null;   /* KIT.84 (17 Nov): one grid under the pieces and the wholes, its cell the values' grid unit */
  /* unit divisions (23 Nov): the values' square grid cell, else the largest square that divides every piece's own outline; drawn inside the pieces, the
     wholes and every copy, in place of KIT.84's square lattice behind the row (Design chose); a triangular grid keeps its lattice */
  var UU = (function () { if (GR) return GR.kind === 'square' ? GR.cell : null; var vs = []; pg.forEach(function (p) { vs.push(p.bb[2] - p.bb[0], p.bb[3] - p.bb[1]); });
    if (!vs.length || !vs.every(function (x) { return Math.abs(x - Math.round(x)) < 1e-6 && Math.round(x) > 0; })) return null; return vs.map(Math.round).reduce(unitGcd); })(), ucell = UU ? s * UU : 0;
  var boxOn = function (o) { var b = pathBox(o.polys.map(function (pp) { return pp.map(o.map); })); return [b[0], b[1], b[2] - b[0], b[3] - b[1]]; };
  pg.forEach(function (p, i) { var b = pbox[i], cx = BW / 2 + (i - (pg.length - 1) / 2) * pw; p.tx = cx - s * (b[0] + b[2]) / 2; p.ty = y + (ph - s * (b[3] - b[1])) / 2 - s * b[1];
    if (lat) { p.ty = y + ph - s * p.bb[3]; mo8Snap(p, s, lat); }
    p.map = function (q) { return [s * q[0] + p.tx, s * q[1] + p.ty]; }; p.D = pathMap(p.segs, s, p.tx, p.ty); p.decorB = p.decor.map(function (dc) { return { d: pathMap(dc.segs, s, p.tx, p.ty), role: dc.role, line: dc.line }; });
    p.art = ccShape(L.base, p.polys.map(function (pp) { return pp.map(p.map); }), { shaded: true, cell: ucell }); var g = partG(L, 'piece' + i, 'The piece' + (p.lab && p.lab.charAt(0) !== '#' ? ' ' + p.lab : ''), p.D, p.map(polyCentroid(p.polys)), ctx, { edges: p.D, plain: true }); g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); g._path.setAttribute('id', uid + 'P' + i); items.push(p.art);
    if (p.decorB.length) M.decor(el('g', { 'aria-hidden': 'true' }, g), p.decorB); p.g = g; items.push(g); p.ub = boxOn(p);
    var one = pg.length === 1, sy = y + ph + 34, says = fracText(L.labels, cx, sy, 1, p.d, { size: 20 }), w1 = el('text', { class: 'vm-t sm', x: 0, y: sy + 6, 'aria-hidden': 'true' }, L.labels, (p.lab && p.lab.charAt(0) !== '#' ? p.lab + (one ? ': ' : '') : '') + (one ? 'I am' : '')), w2 = el('text', { class: 'vm-t sm', x: 0, y: sy + 6, 'aria-hidden': 'true' }, L.labels, one ? p.pc.of || 'of my whole' : '');   /* two or more pieces: its letter and what it says, 'P 1/2' */
    var gap = 8, a = w1.getBBox().width, f = fw(says), c2 = w2.getBBox().width, tot = a + gap + f + gap + c2, x0 = cx - tot / 2; w1.setAttribute('x', x0 + a / 2); moveFrac(says, x0 + a + gap + f / 2); w2.setAttribute('x', x0 + a + gap + f + gap + c2 / 2); texts.push(w1, says, w2); p.txt = [w1, says, w2]; });
  y += ph + 70;
  /* the candidates, one row, at the same scale, each a button (its pick is its label), its letter under it */
  var ch = Math.max.apply(null, cbox.map(function (b) { return s * (b[3] - b[1]); })), taps = [];
  cg.forEach(function (c, i) { var b = cbox[i], r = Math.floor(i / perRow), col = i % perRow, inRow = Math.min(perRow, n - r * perRow), yr = y + r * (ch + RG), cx = BW / 2 + (col - (inRow - 1) / 2) * cw; c.tx = cx - s * (b[0] + b[2]) / 2; c.ty = yr + (ch - s * (b[3] - b[1])) / 2 - s * b[1]; c.cx = cx; c.ry = yr; c.row = r;
    if (lat) { c.ty = yr + ch - s * c.bb[3]; mo8Snap(c, s, lat); }   /* KIT.84: every whole stands on one grid line, its corners on the grid */
    c.map = function (q) { return [s * q[0] + c.tx, s * q[1] + c.ty]; }; c.D = pathMap(c.segs, s, c.tx, c.ty); var cb = pathBox(c.polys.map(function (pp) { return pp.map(c.map); })), small = Math.min(cb[2] - cb[0], cb[3] - cb[1]) < 62;
    var art, cpB = c.polys.map(function (pp) { return pp.map(c.map); }), cen = pathIn(cpB, polyCentroid(cpB)[0], polyCentroid(cpB)[1]) ? polyCentroid(cpB) : pathCentre(cpB), art = ccShape(L.base, cpB, { cell: ucell }), g = partG(L, c.lab, 'Whole ' + c.lab, c.D, cen, ctx, { edges: c.D, pad: small, plain: n === 1 }); g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); c.art = art; items.push(art);   /* round 2: one candidate is not a button: its verdict is judged */   /* its cross and its pad on a point inside it, off its edges */ g._path.setAttribute('id', uid + 'C' + i);
    if (c.decor.length) M.decor(el('g', { 'aria-hidden': 'true' }, g), c.decor.map(function (dc) { return { d: pathMap(dc.segs, s, c.tx, c.ty), role: dc.role, line: dc.line }; }));
    c.g = g; if (n > 1) taps.push(g); items.push(g);
    if (c.lab.charAt(0) !== '#') texts.push(c.labT = el('text', { class: 'vm-t', x: cx, y: yr + ch + 26, 'aria-hidden': 'true', 'data-label-kind': 'cand-label' }, L.labels, c.lab)); g._labEl = c.labT;
    g._mark.setAttribute('x', cx + 22); g._mark.setAttribute('y', yr + ch + 26);   /* the cross beside the whole's letter: a small whole cannot hold it without crossing its edges */
    c.vt = hide(el('text', { class: 'vm-t', x: BW / 2, y: y + (nRows - 1) * (ch + RG) + ch + 56, 'aria-hidden': 'true' }, L.labels, '')); });   /* one verdict line under the row, the latest try's (each whole keeps its own on its outline) */
  if (lat && !ucell) { var gl = el('g', { class: 'vm-grid', 'aria-hidden': 'true', 'data-grid': GR.kind + ' ' + GR.cell }, L.edges);
    [pg].concat(Array.apply(null, Array(nRows)).map(function (x, r) { return cg.filter(function (c) { return c.row === r; }); })).forEach(function (row) { var t = Infinity, bt = -Infinity; row.forEach(function (o) { var q = pathBox(o.polys.map(function (pp) { return pp.map(function (z) { return [s * z[0] + o.tx, s * z[1] + o.ty]; }); })); t = Math.min(t, q[1]); bt = Math.max(bt, q[3]); });
      var cid = uid + 'G' + (gl.childNodes.length), j0 = Math.floor((t - lat.y0) / lat.hh + 1e-6), j1 = Math.ceil((bt - lat.y0) / lat.hh - 1e-6), cp = el('clipPath', { id: cid }, gl);
      el('rect', { x: 10, y: lat.y0 + j0 * lat.hh - 0.5, width: BW - 20, height: (j1 - j0) * lat.hh + 1 }, cp);   /* a clean rectangle: no ragged half-triangles at the edges */
      el('path', { d: mo8GridPath(lat, 10, BW - 10, t, bt), 'clip-path': 'url(#' + cid + ')' }, gl); }); }
  var H = Math.round(y + (nRows - 1) * (ch + RG) + ch + 72), layL = el('g', {}, L.edges), cur = 0, shown = null;
  /* one try: d copies, one after another, from the piece onto the candidate; numbered as they land; the verdict; the copies leave; the candidate keeps its result */
  /* v16 (W603 review, 30 Nov 2026: "After a lay, the picture shows nothing laid, so 'leave a gap' has no gap to point at"): stay: true keeps a try's
     copies and their numbers on the whole, with that try's result, until the next try, which takes them away first (the whole goes back to what it
     stands as, as in v15); a rebuild (Undo, Reset) starts clean. With stay, a piece may be tried on a whole again. */
  var stayed = null;
  function letterBack(c) { [c.labT, c.g._mark].forEach(function (e) { if (e && e._x0 != null) { e.setAttribute('x', e._x0); e._x0 = null; } }); }   /* v17: the letter back under its whole once a copy past it leaves */
  function unstay() { if (!stayed) return Promise.resolve(); var s0 = stayed; stayed = null;
    return M.leave(s0.els).then(function () { s0.els.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); letterBack(s0.c); if (s0.c.covered) s0.c.g._edges.setAttribute('data-tone', 'correct'); else s0.c.g._edges.removeAttribute('data-tone'); hide(s0.c.g._mark); }); }
  function tryOne(pi, ci) {
    var p = pg[pi], c = cg[ci], t = tries[pi][ci]; if (t.done && !v.stay) return Promise.resolve(); if (v.stay && stayed) return unstay().then(function () { return tryOne(pi, ci); }); t.done = true; cur = pi; M.beatMark('try', c);
    var c1 = p.map(polyCentroid(p.polys)), cps = [], nums = [], chn = Promise.resolve();
    /* one focus at a time (Design, 23 Nov): the last verdict goes, every other whole and piece rests, and the piece, the whole being tried and the copies
       take the picked look; the whole's letter is in the action role. The rest comes back once this try's verdict has been read. */
    var others = []; cg.forEach(function (o) { if (o !== c) others.push(o.g, o.g._edges, o.labT); }); pg.forEach(function (q, i) { if (i !== pi) others = others.concat([q.g, q.g._edges], q.txt || []); });
    others = others.concat(Array.prototype.slice.call(L.labels.querySelectorAll('[data-count-whole]')));
    var was = shown, unrest = function () { return Promise.resolve(); }; shown = null; layFocus(true, [c.g]); layFocus(true, [p.g], true); roleOn(c.labT, true);
    var pre = Promise.all([restOthers(others, 'recede').then(function (f) { unrest = f; }), was && was.textContent ? M.leave([was]) : null, was !== c.vt && c.vt.textContent ? M.leave([c.vt]) : null]);
    /* KIT.99 (22 Nov): only the copies that fit are laid inside the whole; a copy that does not fit waits just outside it, in free space, wiggles once and
       goes back. A copy fits when every corner of it, drawn 3% in towards its own centre, lies inside the whole's outline. */
    var fitsIn = function (m) { var cc = mo8Apply(m, polyCentroid(p.polys)); return p.polys.every(function (pp) { return pp.every(function (q) { var r = mo8Apply(m, q); return pathIn(c.polys, cc[0] + (r[0] - cc[0]) * 0.97, cc[1] + (r[1] - cc[1]) * 0.97); }); }); };
    /* a try stops at its first misfit (Design, 23 Nov, Hithesh: "in the first try only we understood that it is not fitting… You don't need to show it for
       the next three times"): the copies before it that fit are laid (the first in full, the rest together, M.copies); the misfit waits beside the whole,
       wiggles once and goes back; the copies after it are not shown. The verdict is computed from every copy, as before. */
    var k0 = -1; t.ms.some(function (m, k) { if (!fitsIn(m)) { k0 = k; return true; } return false; });
    var laid = k0 < 0 ? t.ms : t.ms.slice(0, k0), misM = k0 < 0 ? null : t.ms[k0];
    var layCopy = function (m, nk, past) {   /* one copy, from the piece to where m lands it, numbered nk + 1 as it lands; past: the copy that goes past the whole (v17) */
      var over = m[0] * m[3] - m[1] * m[2] < 0, dest = c.map(mo8Apply(m, polyCentroid(p.polys))), ang = (over ? Math.atan2(-m[1], -m[0]) : Math.atan2(m[1], m[0])) / RAD, mv = el('g', { class: 'vm-lay', 'data-lay-focus': '' }, layL), flap = null; mv.style.opacity = 0;
      if (over) { var inner = el('g', { transform: 'translate(' + c1[0] + ' 0) scale(-1 1) translate(' + (-c1[0]) + ' 0)' }, mv); inner.appendChild(p.art.cloneNode(true)); if (p.decorB.length) M.decor(inner, p.decorB); }   /* round 2: turned over first, the kit's flap (MO-05's lay) */
      else { mv.appendChild(p.art.cloneNode(true)); if (p.decorB.length) M.decor(mv, p.decorB); }   /* the copy in the picked look (moves.css data-lay-focus), with its unit lines */
      var lay = M.interactions.lay({ layer: layL, el: mv, c: c1, to: [dest[0] - c1[0], dest[1] - c1[1]], angle: ang }); cps.push(mv);
      mv.style.opacity = 1; return (flap ? flap.fold() : Promise.resolve()).then(function () { return lay.go(); }).then(function () { return past ? pastWhole(mv, m) : null; })
        .then(function () { var nm = num(L.labels, dest[0], dest[1] + 6, nk + 1); nums.push(nm); return M.countBadge([nm], { keep: true }); }); };
    /* v17 (W603 review, 30 Nov 2026, Admin: "in play Q and Y is showing the wrong thing.. Q should exceed Y"): the copy that does not fit is laid where it
       would lie and stays there with the others, numbered, sticking out past the whole: the part inside the whole looks like every copy, the part past its
       edge is faint and dashed. No wrong role, no wiggle, no going back: it is a count, not a verdict. The copies after it are not shown (KIT.99, 23 Nov).
       VMoves.misfitOnto = false keeps the old way (it waits beside the whole, wiggles and goes back). */
    var pastWhole = function (mv, m) { mv.setAttribute('data-over', '');
      var defs = svg.querySelector('defs') || el('defs', {}, svg), kid = uid + 'K' + ci; if (!svg.querySelector('[id="' + kid + '"]')) el('path', { d: c.D }, el('clipPath', { id: kid }, defs));
      var a = m[0], b = m[1], cc = m[2], dd = m[3], tf = [a, b, cc, dd, s * m[4] + c.tx - (a * p.tx + cc * p.ty), s * m[5] + c.ty - (b * p.tx + dd * p.ty)].map(function (x) { return x.toFixed(4); }).join(' ');
      var ing = el('g', { class: 'vm-lay', 'data-lay-focus': '', 'data-over-in': '', 'clip-path': 'url(#' + kid + ')', 'aria-hidden': 'true' }, layL), inn = el('g', { transform: 'matrix(' + tf + ')' }, ing);
      inn.appendChild(p.art.cloneNode(true)); if (p.decorB.length) M.decor(inn, p.decorB);
      cps.push(ing); ing.style.opacity = 0;
      /* the whole's letter steps to the left of the copy, and its cross to the right, while the copy lies past the whole over them, so "4" and "Z" do not
         run together (sideways: below them is the try's line) */
      var ob = pathBox(p.polys.map(function (pp) { return pp.map(function (q) { return c.map(mo8Apply(m, q)); }); })), lb = null; try { lb = c.labT && c.labT.getBBox(); } catch (x) { }
      if (lb && lb.width && ob[0] < lb.x + lb.width && lb.x < ob[2] && ob[1] < lb.y + lb.height && lb.y < ob[3]) {
        [[c.labT, Math.max(6 + lb.width / 2, ob[0] - 8 - lb.width / 2)], [c.g._mark, Math.min(BW - 14, ob[2] + 16)]].forEach(function (q) { var e = q[0]; if (e && e.getAttribute('x') != null) { e._x0 = e.getAttribute('x'); e.setAttribute('x', q[1].toFixed(1)); } }); }
      return M.fadeIn([ing]); };
    chn = pre.then(function () { return M.copies(laid, function (m, k) { return Promise.resolve().then(function () { return layCopy(m, k); }); }); })   /* the copies that fit on this whole: one beat (KIT.120) */
      .then(function () { if (!misM) return null;
        if (M.misfitOnto !== false) return layCopy(misM, k0, true);
        return mo8Misfit(p, c1, mo8Outside(c, misM, p)); });
    var txt = (c.lab.charAt(0) === '#' ? '' : c.lab + ': ') + (pg.length > 1 && p.lab ? p.lab + ', ' : '') + (misM ? (M.misfitOnto !== false ? (W[k0 + 1] || k0 + 1) + (k0 ? ' go' : ' goes') + ' past it' : 'it does not fit') : (W[p.d] || p.d) + (t.cover ? ' fill it exactly' : ' do not fill it'));   /* a try that ended on a misfit says what the child saw (Design, 23 Nov; v17: the copies laid, the last past the whole) */
    c.vt.setAttribute('data-try-verdict', t.cover ? 'cover' : 'gap'); c.vt.setAttribute('data-miss', t.miss.toFixed(3)); c.vt.setAttribute('data-try', uid + 'P' + pi + ' ' + uid + 'C' + ci);
    c.vt.setAttribute('data-tfs', t.ms.map(function (m) { var a = m[0], b = m[1], cc = m[2], dd = m[3]; return [a, b, cc, dd, s * m[4] + c.tx - (a * p.tx + cc * p.ty), s * m[5] + c.ty - (b * p.tx + dd * p.ty)].map(function (x) { return x.toFixed(4); }).join(' '); }).join(';'));   // board matrices: from the piece's drawn path to each copy's landing
    /* the verdict reads under the whole it is about (centred on it, kept inside the board), not under the middle of the row */
    var vx = function () { c.vt.textContent = txt; var w = 0; try { w = c.vt.getBBox().width; } catch (x) { } c.vt.textContent = ''; c.vt.setAttribute('x', Math.max(w / 2 + 6, Math.min(BW - w / 2 - 6, c.cx))); };
    return chn.then(function () { shown = c.vt; vx(); show(c.vt); if (M.say) M.say((c.lab.charAt(0) === '#' ? 'The whole' : 'Whole ' + c.lab) + ': ' + txt); return M.typeIn(c.vt, txt); })
      .then(function () { c.g._edges.setAttribute('data-tone', t.cover ? 'correct' : 'negative'); return t.cover ? null : M.fadeIn([c.g._mark]); })   /* v15: the try's result while its copies lie on the whole */
      .then(function () { return M.wait(M.beat(c.vt)); }).then(function () { return v.stay ? null : M.leave(cps.concat(nums)); })
      .then(function () { if (v.stay) { if (t.cover) c.covered = true; stayed = { els: cps.concat(nums), c: c }; layFocus(false, [c.g, p.g]); roleOn(c.labT, false); return Promise.all([unrest(), M.fadeIn(nums.filter(function (e) { return +getComputedStyle(e).opacity < 0.5; }))]); }   /* v16: the copies stay, numbered (each copy's number shown), until the next try */
        cps.concat(nums).forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); layFocus(false, [c.g, p.g]); roleOn(c.labT, false); letterBack(c); fitWords(svg);
        /* v15 (W603 review, 30 Nov 2026): a wrong try marks only while it lasts. Once its copies leave, the whole goes back to what it stands as:
           filled exactly by an earlier try (its own piece), green; else plain, never left red by the last piece tried on it */
        if (t.cover) c.covered = true; if (c.covered) c.g._edges.setAttribute('data-tone', 'correct'); else c.g._edges.removeAttribute('data-tone');
        hide(c.g._mark); return unrest(); });
  }
  /* where a copy that does not fit waits (KIT.99): just outside its whole on the side it would have spilled to, or the next side that is free: inside the
     picture and clear of every other whole, the pieces and the words; null when no side is free (it then wiggles where it is) */
  function boxOf(c) { return pathBox(c.polys.map(function (pp) { return pp.map(c.map); })); }
  function hit(a, b) { return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; }
  function mo8Outside(c, m, p) {   /* KIT.99's freeSpot: on the side the copy would spill to first, clear of every other whole, the pieces and the words */
    var cb = boxOf(c), pb = pathBox(p.polys.map(function (pp) { return pp.map(function (q) { var r = mo8Apply(m, q); return c.map(r); }); }));
    var avoid = cg.filter(function (o) { return o !== c; }).map(boxOf).concat(pg.map(function (q) { return pathBox(q.polys.map(function (pp) { return pp.map(q.map); })); })).concat(textBoxes(L.labels));
    return freeSpot(cb, pb[2] - pb[0], pb[3] - pb[1], [(pb[0] + pb[2]) / 2, (pb[1] + pb[3]) / 2], avoid, BW, H);
  }
  /* the misfit (KIT.99's misfitLay): a copy, in the picked look, goes from the piece to its spot, wiggles once and goes back (no spot: it wiggles on the piece) */
  function mo8Misfit(p, c1, spot, angle, onto) {
    var mv = el('g', { class: 'vm-lay', 'data-misfit': onto ? 'onto-pending' : '', 'data-lay-focus': '' }, layL), inner = el('g', {}, mv); mv.style.opacity = 0;
    inner.appendChild(p.art.cloneNode(true)); if (p.decorB.length) M.decor(inner, p.decorB);
    return misfitLay(layL, mv, inner, c1, spot, angle);
  }
  function seq(list) { return list.reduce(function (chn, pc) { return chn.then(function () { return tryOne(pc[0], pc[1]); }); }, Promise.resolve()); }
  /* v18 (W603 review, 30 Nov 2026, Admin: "the see it done needs to do the match the following itself.. where it picks P and picks Y, does the animation
     and fits properly"): pair:<piece>.<whole> acts out one match, as a child makes it: the piece is picked, then the whole (each in the picked look, a
     beat apart); the piece's copies are laid on the whole (its try, numbered as they land); then the pair is joined: the piece's letter in a tag beside the
     whole's letter, in the action role, kept, and both picks let go. Pairs made before keep their tags. */
  function pairOne(pi, ci) {
    var p = pg[pi], c = cg[ci], t = tries[pi][ci], beat = function () { return M.wait(M.reduced() ? 0 : 450); };
    var pick = function (g, on) { if (on && M.reduced()) return; [g, g._path, g._edges].forEach(function (e) { if (e && e.setAttribute) { if (on) e.setAttribute('data-picked', ''); else e.removeAttribute('data-picked'); } }); };   /* a replay (motion off) shows no picks: they would flash for a frame */
    if (c.paired === pi) return Promise.resolve(); t.done = false;
    return Promise.resolve().then(function () { pick(p.g, true); return beat(); }).then(function () { pick(c.g, true); return beat(); })
      .then(function () { return tryOne(pi, ci); })
      .then(function () { pick(p.g, false); pick(c.g, false); c.paired = pi;
        /* the join: the piece's letter in a tag beside the whole's letter (lines from the pieces' row to the wholes' run along the narrow gap
           between the rows and cross one another; the tag reads "Y · P" where the child's eye already is) */
        var lb = null; try { lb = c.labT && c.labT.getBBox(); } catch (x) { } if (!lb || !lb.width || !p.lab || p.lab.charAt(0) === '#') return null;
        var tg = el('g', { class: 'vm-pair', 'data-pair': p.lab + '.' + c.lab, 'aria-hidden': 'true' }, L.labels), tw = 30, th = 26, tx = lb.x + lb.width + 8, ty = lb.y + lb.height / 2 - th / 2;
        el('rect', { x: tx.toFixed(1), y: ty.toFixed(1), width: tw, height: th, rx: 13 }, tg); el('text', { class: 'vm-t sm', x: (tx + tw / 2).toFixed(1), y: (ty + th / 2 + 6).toFixed(1), 'text-anchor': 'middle' }, tg, p.lab);
        tg.style.opacity = 0; return M.fadeIn([tg]); });
  }
  function pAt(k) { for (var i = 0; i < pg.length; i++) if (pg[i].lab === k) return i; return -1; }
  function cAt(k) { for (var i = 0; i < cg.length; i++) if (cg[i].lab === k) return i; return -1; }
  function canPlay(kind, key) { var k = String(key), d = k.indexOf('.');   /* fault #3: Widget.check asks it */
    if (kind === 'pair') { var pq = d > 0 ? pAt(k.slice(0, d)) : (pg.length === 1 ? 0 : -1); return pq >= 0 && cAt(d > 0 ? k.slice(d + 1) : k) >= 0; }
    if (kind !== 'try' && kind !== 'lay') return false; if (d > 0 && pAt(k.slice(0, d)) >= 0 && cAt(k.slice(d + 1)) >= 0) return true; return cAt(k) >= 0 || pAt(k) >= 0; }
  function shape(kind, key) {
    if (kind === 'pair') { var kq = String(key), dq = kq.indexOf('.'), pq = dq > 0 ? pAt(kq.slice(0, dq)) : (pg.length === 1 ? 0 : -1), cq = cAt(dq > 0 ? kq.slice(dq + 1) : kq);
      if (pq < 0 || cq < 0) return Promise.reject(new Error('pair:' + kq + ' names no piece and whole (pair:<piece>.<whole>, e.g. pair:' + (pg[0].lab || '#0') + '.' + cg[0].lab + ')')); return pairOne(pq, cq); }
    if (kind !== 'try' && kind !== 'lay') return Promise.reject(new Error(kind + ':' + key + ': candidates play try:<whole> or pair:<piece>.<whole>'));
    var k = String(key), dot = k.indexOf('.'), pi, ci;
    if (dot > 0) { pi = pAt(k.slice(0, dot)); ci = cAt(k.slice(dot + 1)); if (pi >= 0 && ci >= 0) return tryOne(pi, ci); }
    ci = cAt(k); if (ci >= 0) return tryOne(cur, ci);
    pi = pAt(k); if (pi >= 0) return seq(cg.map(function (c, j) { return [pi, j]; }));
    return Promise.reject(new Error('try:' + k + ' names no whole (' + cg.map(function (c) { return 'try:' + c.lab; }).join(', ') + ')' + (pg.length > 1 ? ' and no piece (' + pg.map(function (p) { return p.lab; }).join(', ') + ')' : '')));
  }
  var ask = v.ask != null ? Math.max(0, pAt(String(v.ask))) : 0, right = cg.filter(function (c, j) { return tries[ask][j].cover; }).map(function (c) { return c.lab; });
  var opening = items.concat(texts); if (P.hidden) opening.forEach(hide);
  var all = function () { var l = []; pg.forEach(function (p, i) { cg.forEach(function (c, j) { l.push([i, j]); }); }); return seq(l); };
  return { vb: [BW, H], base: opening, retryAt: 'judge', answer: function () { var c = cg.filter(function (q) { return right.indexOf(q.lab) >= 0; })[0]; return c ? [c.labT] : shown ? [shown] : []; }, shape: shape, canPlay: canPlay, shapeKinds: ['pair'],   /* v18: pair:<piece>.<whole> */
    tries: tries.map(function (row) { return row.map(function (t) { return { cover: t.cover, miss: t.miss }; }); }),
    say: { try: 'lays ' + pg.map(function (p) { return W[p.d] || p.d; }).join(', ') + ' copies of the piece on each whole: they fill it exactly, or they do not', judge: n === 1 ? 'the verdict on the one whole is the answer' : 'taps the whole' + (right.length === 1 ? '' : 's') + ' the piece is ' + (pg[ask] ? '1/' + pg[ask].d : '') + ' of' },
    pickEls: function (k) { var g = taps.filter(function (x) { return x._key === String(k); })[0]; return g ? [g, g._edges] : []; },
    steps: { open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); }, try: all, lay: all, whole: function () { return Promise.resolve(); },
      /* round 2 (792.2-S9, S10): the wholes the asked piece fills exactly, numbered 1, 2, 3 one by one beside their letters as each turns green (STEP.32); a whole not tried yet is tried first */
      count: function () { var k = 0; return cg.reduce(function (chn, c, j) { if (right.indexOf(c.lab) < 0) return chn; return chn.then(function () { return tryOne(ask, j); }).then(function () { c.g._edges.setAttribute('data-tone', 'correct');
        var nm = num(L.labels, c.cx - 24, c.ry + ch + 26, ++k); nm.setAttribute('data-count-whole', c.lab); return M.countBadge([nm], { keep: true }); }); }, Promise.resolve()); },
      judge: function () { if (!taps.length) return Promise.resolve(shown ? M.judge([shown], 'correct', { quiet: ctx.quietRight }) : null).then(function () { return { ok: true }; });
        /* the picture ends on the answer's own sentence (Design, 23 Nov): the last whole tried may be a wrong one ("D: four do not fill it") */
        var rc = cg.filter(function (c) { return right.indexOf(c.lab) >= 0 && c.vt.textContent; })[0], sw = rc && shown !== rc.vt ? Promise.all([shown ? M.leave([shown]) : null]).then(function () { shown = rc.vt; show(rc.vt); return M.fadeIn([rc.vt]); }) : Promise.resolve();
        return sw.then(function () { return judgeAll(ctx, taps, right, chosen(ctx, right), { choices: true }); }); } } };
}
var MO8_TRY = { piece: { outline: 'M0 0h80v16h-80Z', says: [1, 4] }, candidates: [{ label: 'A', outline: 'M0 0h60v40h-60Z' }, { label: 'B', outline: 'M70 35A35 35 0 1 1 0 35A35 35 0 1 1 70 35Z' }, { label: 'C', outline: 'M0 0h80v64h-80Z' }, { label: 'D', outline: 'M0 0h30v30h-30Z' }] };   // the book's p81 match: the strip is 1/4 of C
/* MO-08 fill a whole (10 Nov, stage 2: W-MO08-2): an empty whole (a bar or a circle, its outline dashed) and lettered heaps of fraction-kit pieces of it, each piece 1/d of
   the whole, at the whole's scale. {whole: 'bar' | 'circle', heaps: [{label?, pieces: [d, ...]}] (1 to 6 heaps, 1 to 12 pieces each, d 2 to 12), material?: 'paper' | 'pizza' |
   'chocolate'}. try:<heap> lays that heap's pieces into the whole one after another, end to end from the left (bar) or round from the top (circle), each numbered as it lands
   (STEP.32); a piece that would pass the whole's end is not laid: it is left over. The verdict is computed in whole numbers (the pieces over a common bottom): "fills it exactly",
   "leaves a gap", and how many are left over; written under the whole, kept on the heap (green when it fills exactly with none left over, red with the cross when not); the
   pieces go back to their heap. A heap is a button (its pick its label); judge: the heaps that fill the whole exactly. */
function mo8Gcd(a, b) { return b ? mo8Gcd(b, a % b) : a; }
function mo8FillOf(pieces) {   // which pieces fit, in order, and what is left: in units of 1/LCM, never in decimals
  var D = pieces.reduce(function (l, d) { return l / mo8Gcd(l, d) * d; }, 1), at = 0, fit = [], over = [];
  pieces.forEach(function (d, i) { var u = D / d; if (at + u <= D) { fit.push({ i: i, from: at, u: u }); at += u; } else over.push(i); });
  return { D: D, fit: fit, over: over, full: at === D, exact: at === D && !over.length };
}
var MO8_FILL = { whole: 'bar', heaps: [{ label: 'A', pieces: [2, 4, 4] }, { label: 'B', pieces: [3, 3, 4] }, { label: 'C', pieces: [4, 4, 4, 4, 4] }] };

/* MO-09 folded paper, the fold form (10 Nov, stage 2: W-MO-09-1, -2, -3). {start: [top, bottom], folds, before?, dir?, sheet?, chain?, sheets?}.
   The sheet is a grid: it opens in `bottom` columns, the first `top` coloured, with the creases of the `before` folds already made. Each fold doubles the columns (dir 'along': every
   part folds over its middle, the old form) or the rows (dir 'across': every row folds over its middle), or both in turn (dir 'alternate': odd folds across, even along, so 48 parts
   read as a 12 x 4 grid). sheet: strip (432 x 64, the old form) | card (300 x 170) | square (200 x 200); default strip along, card otherwise. chain: every name the paper takes is
   written in one row above it, "1/3 = 2/6 = 4/12 ..."; the names the question gives (start, and one per `before` fold) stand at open. Up to 16 parts a name is counted (every part
   numbered, then the coloured ones, the two last numerals travel into it, STEP.32); past 16 parts the chain is always drawn and a name is reached by doubling: "x 2" is written above and
   below the = before it, then the name is typed in (`double`; number and count are not played there). sheets: two strips one above the other, each with its label and its own chain
   ({start, label}); folds, before and dir are shared. Ids: fold:<n> / unfold:<n> / write:<n> play fold n after open (1..folds) on the one sheet; fold:<label> / unfold:<label> /
   write:<label> play the next fold (or write the newest name) of that sheet. fold:<n> opens the paper again after one beat unless the step also names unfold:<n>. Nothing is typed in by
   hand: every count and name comes from start and the folds.
   named (24 Nov, M05 act A01: the fold is shown, its name is the child's to read): how many of the `before` names stand at open (default before); folds 0 with
   before 1 or more draws the paper opened at folds already made and plays none: write writes the newest name, counted. */
var MO9_SHEET = { strip: [432, 64], card: [300, 170], square: [200, 200] };
function mo9Dir(dir, i) { return dir === 'across' ? 'across' : dir === 'alternate' ? (i % 2 ? 'across' : 'along') : 'along'; }   // fold i (from 1, counting the folds made before open)
function mo9Dims(b, dir, k) { var c = b, r = 1; for (var i = 1; i <= k; i++) { if (mo9Dir(dir, i) === 'across') r *= 2; else c *= 2; } return [c, r]; }

/* ================= The scenes: Content Canvas (plan step 3, 11 Nov; docs/specs/2026-11-11-one-design-system-with-relay.md) =================
   A scene whose geometry and gestures are Content Canvas's own component (site/content-canvas/canvas.js), with the question's own steps (braces,
   values, counts, the written answer) drawn around it by Books. One per model and variant in CC. Since 3 Dec 2026 it is the only drawing: Books'
   own scenes (ST) are deleted (fix list F1 to F3: they threw on presets no page still played) and every value the kit allows draws here
   (qsandbox/form_gen/vm_presets_check.py plays every preset). A mount's renderer, ?vm= and the vm-renderer key are no longer read; 'relay',
   'canvas' and 'books' are still accepted as a mount's renderer, for one release, and change nothing. */
var CC = {};
function canvasFor(m) { return !!(CC[m._variant ? m.id + ':' + m._variant : m.id] && window.ContentCanvas && ContentCanvas.createComponent); }
/* a Content Canvas component mounted in a scene: its own SVG (viewBox vbw x vbh) in a foreignObject at (x, y), w wide, so the scene's
   layers draw around and over it; cc:act (the learner's gesture) is handed to onAct, the application's decision (Content Canvas's pattern) */
function ccMount(layer, x, y, w, vbw, vbh, config, onAct) {
  /* the component's frame is padded by CC_PAD on every side (17 Nov, G4 Q352): a foreignObject crops what leaves it, and a cut whole's pieces move apart past the component's own
     view box; the component sits where it did, and its drawing may show in the pad (the safe zone, M.room, says how far a move may go) */
  var k = w / vbw, p = CC_PAD, fo = el('foreignObject', { x: x - p, y: y - p, width: w + 2 * p, height: vbh * k + 2 * p, class: 'vm-cc' }, layer), pad = document.createElement('div'), host = document.createElement('div');
  pad.className = 'vm-cc-pad'; pad.style.padding = p + 'px'; pad.style.boxSizing = 'border-box'; host.style.width = w + 'px'; pad.appendChild(host); fo.appendChild(pad);
  var h = ContentCanvas.createComponent(host, config); h.host = host; h.fo = fo; h.k = k;
  if (onAct) host.addEventListener('cc:act', function (e) { e.stopPropagation(); onAct(e.detail || {}); });
  return h;
}
var CC_PAD = 24;
/* a cut on a Content Canvas fraction (bar or circle) through Books' own slice (17 Nov): Content Canvas draws the whole with its score lines; Books' fraction . slice cuts along them (the tool in
   turn, or every line at once: M.cutStyle), each cut line turning solid where it lands; then done() lays down the closed-up parts (the model's own update), and the pieces part and
   close up again, as far as the safe zone lets them (M.room). Content Canvas's own slice parted the pieces past its view box, where the picture is cropped, and ignored a fast-forward. */
function ccCut(h, svg, L, o) {
  var rs = h.host.querySelector('svg'), sc = rs ? Array.prototype.slice.call(rs.querySelectorAll('[data-cc-part=score]')) : [], ctm = (L.tool && L.tool.getScreenCTM && L.tool.getScreenCTM()) || (svg.getScreenCTM && svg.getScreenCTM());
  /* MO-10 v25 (11 Dec 2026): the cuts are worked out in the tool layer's own space, where the knife and its trail are drawn. A scene that wraps its layers to centre itself
     (MO-10's g.mo10-centre) moved them by its shift twice when they were worked out in the svg's: the cut ran beside the whole while it stood centred. */
  /* o.only: the score lines to cut; the others are already cut (MO-09's strip cut again: the start's own lines), so they show solid and the tool passes them by */
  if (o.only) { sc.filter(function (e) { return !o.only(e); }).forEach(function (e) { e.style.opacity = 1; e.style.strokeDasharray = 'none'; e.style.strokeWidth = '1.5px'; e.style.stroke = 'var(--cc-body)'; if (!o.circle && !o.shape) { e.setAttribute('y1', 95); e.setAttribute('y2', 175); } }); sc = sc.filter(o.only); }
  if (M.reduced() || !sc.length || !ctm) { o.done(); return Promise.resolve(); }
  M.beatMark('cut', h);   /* KIT.120: one cut of a whole */
  sc.sort(function (a, b) { return +a.dataset.b - +b.dataset.b; });
  var inv = ctm.inverse(), pt = function (e, x, y) { var q = new DOMPoint(x, y).matrixTransform(inv.multiply(e.getScreenCTM())); return [q.x, q.y]; };
  var cuts = sc.map(function (e) { var a = pt(e, +e.getAttribute('x1'), +e.getAttribute('y1')), b = pt(e, +e.getAttribute('x2'), +e.getAttribute('y2')); return { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; });
  var scale = Math.hypot(cuts[0].x2 - cuts[0].x1, cuts[0].y2 - cuts[0].y1) / (Math.hypot(+sc[0].getAttribute('x2') - +sc[0].getAttribute('x1'), +sc[0].getAttribute('y2') - +sc[0].getAttribute('y1')) || 1);
  /* a line cut turns solid, cut back to the whole's own edge (a bar's score line runs past it); the last cut lays down the parts while its trail fades over them */
  var done = false;
  return M.interactions.slice({ layer: L.tool, cuts: cuts, tool: o.tool || 'knife', material: o.material || 'plain', parallel: o.parallel || undefined, onCut: function (i) { var e = sc[i]; e.style.opacity = 1; e.style.strokeDasharray = 'none'; e.style.strokeWidth = '1.5px'; e.style.stroke = 'var(--cc-body)';
      if (!o.circle && !o.shape) { e.setAttribute('y1', 95); e.setAttribute('y2', 175); } if (i === cuts.length - 1 && !done) { done = true; o.done(); } return null; } })
    .then(function () { if (!done) { done = true; o.done(); } return o.shape || o.noPart ? null : ccPart(h, svg, o.circle, scale); });   /* a shape's pieces (MO-10's other wholes) and a fine strip stay in place */
}
/* the parts of a Content Canvas fraction move apart and close up: a bar's pieces spread from its middle, a circle's sectors move out along their middles, each as far as Content Canvas would part
   them (its gap) or the safe zone allows, whichever is less */
function ccPart(h, svg, circle, scale) {
  var cells = Array.prototype.slice.call(h.host.querySelectorAll('[data-cc-part=cell]')), n = cells.length; if (n < 2) return Promise.resolve();
  var box = M.boxIn(svg, cells); if (!box) return Promise.resolve(); var room = M.room(svg, box), want = Math.min(12, 40 / Math.max(1, n - 1)), s = scale || h.k || 1;
  if (!circle) { var g = Math.min(want, 2 * Math.min(room.l, room.r) / (n - 1) / s); return M.partBump(cells, cells.map(function (c, j) { return [(j - (n - 1) / 2) * g, 0]; })); }
  var d = Math.min(Math.max(7, want * 1.2), Math.min(room.l, room.r, room.t, room.b) / s);
  return M.partBump(cells, cells.map(function (c, i) { var m = -Math.PI / 2 + (i + 0.5) * 2 * Math.PI / n; return [Math.cos(m) * d, Math.sin(m) * d]; }));
}

/* MO-04 on Content Canvas's fraction bar (fraction · bar, bare: Books writes the labels, stacked, Design language (4c)). The bar is cut into the units at split;
   the child shades the known units with the bar's own gesture (shade); Check is Content Canvas's judge on the shaded parts. Braces,
   the known value, the value of one unit and the whole stay Books' own, placed on the bar's geometry (cells 80 wide at the bar's scale). */
CC['MO-04'] = function (svg, v, P, ctx) {
  var L = layers(svg), n = v.units || 5, known = v.known || 3, value = v.value == null ? 360 : v.value, unitN = v.unit || 'km';
  var X = 90, W = 330, k = W / 400, uw = W / n, Y = 110, Hh = 80 * k, H = 270, i, canTap = tap(uw, Hh);
  var fmt = function (x) { return (Math.round(x * 10) / 10) + ' ' + unitN; }, per = value / known, tot = per * n, right = range(known).map(function (j) { return '0:' + j; });
  var name = el('text', { class: 'vm-t', x: 45, y: Y + Hh / 2 + 7, 'aria-hidden': 'true' }, L.labels, v.name || 'Tank');
  var parted = false, busy = Promise.resolve();
  var bar = ccMount(L.base, X - 6 * k, Y - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: 1, bare: true } }, function (d) {
    if (d.interaction !== 'shade' || !parted || !canTap) return; var key = '0:' + d.args.part, on = d.args.on === 'on' || (d.args.on === 'toggle' && !ctx.picks.has(key));
    if (on) ctx.picks.add(key); else ctx.picks.delete(key); cellBtns(); busy = busy.then(function () { return bar.interact('shade', { part: d.args.part, on: on ? 'on' : 'off' }); });
  });
  var cells = function () { return Array.prototype.slice.call(bar.host.querySelectorAll('[data-cc-part=cell]')); };
  var fillOf = function (j) { return bar.host.querySelector('[data-cc-part=cell][data-i="' + j + '"]'); };   // a shaded part is its cell, filled (the moving fill is only the animation)
  /* the bar's cells as real buttons (Books: every tap target has a role, a label and the keyboard; Content Canvas's cells take the pointer only) */
  function cellBtns() { if (!canTap || !parted) return; cells().forEach(function (c) { var j = +c.dataset.i, key = '0:' + j; c.setAttribute('role', 'button'); c.setAttribute('data-key', key); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', 'Unit ' + (j + 1) + ' of the bar'); c.setAttribute('aria-pressed', String(ctx.picks.has(key)));
    if (!c._kb) { c._kb = 1; c.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); } }); } }); }
  /* the player's Clear empties the picks: the bar lets its shading go with them */
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0(); if (parted) was.forEach(function (key) { bar.interact('shade', { part: +key.split(':')[1], on: 'off' }); }); cellBtns(); };
  var ul = []; for (i = 1; i < n; i++) ul.push(hide(line(L.edges, X + i * uw, Y, X + i * uw, Y + Hh)));   // drawn unit lines (Books' split), then the bar takes its n parts
  var braceTop = hide(el('path', { class: 'vm-brace', d: 'M' + X + ' ' + (Y - 8) + 'q0 -12 12 -12H' + (X + known * uw / 2 - 12) + 'q12 0 12 -12q0 12 12 12H' + (X + known * uw - 12) + 'q12 0 12 12' }, L.edges));
  var braceBot = hide(el('path', { class: 'vm-brace', d: 'M' + X + ' ' + (Y + Hh + 8) + 'q0 12 12 12H' + (X + W / 2 - 12) + 'q12 0 12 12q0 -12 12 -12H' + (X + W - 12) + 'q12 0 12 -12' }, L.edges));
  var kT = hide(el('text', { class: 'vm-t', x: X + known * uw / 2, y: Y - 44, 'aria-hidden': 'true' }, L.labels, '')), wT = hide(el('text', { class: 'vm-t lg', x: X + W / 2, y: Y + Hh + 70, 'aria-hidden': 'true' }, L.labels, ''));
  var cx = function (j) { return X + (j + 0.5) * uw; }, perT = range(n).map(function (j) { return hide(el('text', { class: 'vm-t sm', x: cx(+j), y: Y + Hh / 2 + 6, 'aria-hidden': 'true' }, L.labels, '')); });   /* ink, not on-base: Content Canvas shades with the light tint (fill2), in both themes */
  if (P.hidden) { hide(bar.fo); hide(name); }
  function partNow() { parted = true; bar.update({ values: { numerator: 0, denominator: n, bare: true, shadeable: canTap } }); ul.forEach(function (l) { l.parentNode && l.parentNode.removeChild(l); }); cellBtns(); }
  function shadeIds(ids) { return ids.reduce(function (p, key) { return p.then(function () { return bar.interact('shade', { part: +key.split(':')[1], on: 'on' }); }); }, busy); }
  return { vb: [BW, H], base: [name, bar.fo], retryAt: 'shade', answer: function () { return [wT]; },
    pickEls: function (key) { var m = /^0:(\d+)$/.exec(String(key)); return m ? [fillOf(+m[1])].filter(Boolean) : []; },
    say: { split: 'draws ' + n + ' equal units', shade: 'shades the ' + known + ' known units', brace: 'writes ' + fmt(value) + ' over them', unit: 'finds one unit: ' + fmt(per), whole: 'finds the whole: ' + fmt(tot) },
    steps: {
      open: function () { return P.hidden ? Promise.all([M.bringIn(bar.fo), M.bringIn(name)]) : Promise.resolve(); },
      split: function () { return ul.reduce(function (p, l) { return p.then(function () { return M.draw(l, { rule: true }); }).then(function () { M.sound('click'); }); }, Promise.resolve()).then(partNow); },
      shade: function () { if (!parted) partNow(); var picked = Array.from(ctx.picks), isOn = function (key) { var c = fillOf(+key.split(':')[1]); return c && c.getAttribute('fill') !== 'var(--cc-surface)'; };
        /* the child's picks, shaded if a rebuild (a replay, a jump to a step) drew the bar afresh; with no picks, the known units */
        return picked.length ? busy.then(function () { return shadeIds(picked.filter(function (key) { return !isOn(key); })); }) : shadeIds(right).then(function () { right.forEach(function (key) { ctx.picks.add(key); }); cellBtns(); }); },
      brace: function () { return M.draw(braceTop).then(function () { return M.typeIn(kT, fmt(value)); }); },
      unit: function () { var c2 = range(known).map(function (j) { return num(L.labels, cx(+j), Y + Hh / 2 + 6, +j + 1, 'act'); }); return M.countBadge(c2, {}).then(function () { c2.forEach(function (x) { x.parentNode && x.parentNode.removeChild(x); }); return perT.reduce(function (p, tx) { return p.then(function () { show(tx); return M.typeIn(tx, fmt(per)); }); }, Promise.resolve()); }); },
      whole: function () { return M.draw(braceBot).then(function () { return M.typeIn(wT, fmt(tot)); }); },
      /* Check: Content Canvas's own judge on each shaded part (its hue, and the check or the cross beside it, the cross kept until solved) */
      judge: function () {
        /* Content Canvas puts the mark beside its object; inside a bar that is the next unit's label, so it sits in its own unit's top-right corner */
        var cornerMark = function (f) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; var x = +f.getAttribute('x'), y = +f.getAttribute('y'), w = +f.getAttribute('width'); g.setAttribute('x', x + w - 12); g.setAttribute('y', y + 24); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; };
        var picked = Array.from(ctx.picks).length ? Array.from(ctx.picks) : right, ok = picked.filter(function (x) { return right.indexOf(x) >= 0; }), bad = picked.filter(function (x) { return right.indexOf(x) < 0; }), miss = right.filter(function (x) { return picked.indexOf(x) < 0; });
        var mark = function (keys, st, o) { return Promise.all(keys.map(function (key) { var f = fillOf(+key.split(':')[1]); if (!f) return null; var done = ContentCanvas.judge(f, st, Object.assign({ hold: Promise.resolve(), sound: !ctx.quietRight || st !== 'correct' }, o || {}));
          cornerMark(f); return done; })); };
        var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')];
        if (ctx.reveal && bad.length && miss.length) jobs.push(shadeIds(miss).then(function () { return mark(miss, 'correct', { sound: false }); }));
        return Promise.all(jobs).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
      } } };
};

/* MO-07 on Content Canvas's fraction bar (12 Nov; plan step 3, the second model). Two of Content Canvas's fraction · bar (bare: Books writes the names, stacked), one above the
   other: the copy is Books' copy-and-move of the top bar; the cut is the bar's own slice with the knife (whole, then every score line in turn), after which the pieces close up
   so their edges line up for the compare; the shading, and the child's taps, are the bar's own shade; Check is Content Canvas's judge on each piece, its mark in the piece's
   corner. The names, the dotted line and the written sign stay Books' own, placed on the bars' geometry. The wall and rows variants stay Books' (see the plan, §6). */
CC['MO-07'] = function (svg, v, P, ctx) {
  svg.setAttribute('data-material', 'plain');
  var L = layers(svg), A = v.a || [1, 2], B = v.b || [1, 3], F = [A, B], bx = 75, bw = 340, k = bw / 400, bh = 80 * k, y0 = 40, y1 = y0 + bh + 32, ys = [y0, y1], H = y1 + bh + 130;
  var va = A[0] / A[1], vb = B[0] / B[1], sign = va > vb + 1e-9 ? '>' : va < vb - 1e-9 ? '<' : '=', i;
  var canTap = [tap(bw / A[1], bh), tap(bw / B[1], bh)], parted = [false, false], busy = Promise.resolve();
  var right = range(A[0]).map(function (j) { return '0:' + j; }).concat(range(B[0]).map(function (j) { return '1:' + j; }));
  var bars = [0, 1].map(function (r) {
    return ccMount(L.base, bx - 6 * k, ys[r] - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: 1, bare: true } }, function (d) {
      if (d.interaction !== 'shade' || !parted[r] || !canTap[r]) return; var key = r + ':' + d.args.part, on = d.args.on === 'on' || (d.args.on === 'toggle' && !ctx.picks.has(key));
      if (on) ctx.picks.add(key); else ctx.picks.delete(key); cellBtns(r); busy = busy.then(function () { return bars[r].interact('shade', { part: d.args.part, on: on ? 'on' : 'off' }); });
    });
  });
  var cellOf = function (r, j) { return bars[r].host.querySelector('[data-cc-part=cell][data-i="' + j + '"]'); };
  var cells = function (r) { return Array.prototype.slice.call(bars[r].host.querySelectorAll('[data-cc-part=cell]')); };
  var isOn = function (key) { var c = cellOf(+key.split(':')[0], +key.split(':')[1]); return !!c && c.getAttribute('fill') !== 'var(--cc-surface)'; };
  /* the bars' pieces as real buttons (Books: every tap target has a role, a label and the keyboard; Content Canvas's cells take the pointer only: asked of Content Canvas, 12 Nov) */
  function cellBtns(r) { if (!canTap[r] || !parted[r]) return; cells(r).forEach(function (c) { var j = +c.dataset.i, key = r + ':' + j; c.setAttribute('role', 'button'); c.setAttribute('data-key', key); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', (r ? 'Bottom' : 'Top') + ' bar, piece ' + (j + 1) + ' of ' + F[r][1]); c.setAttribute('aria-pressed', String(ctx.picks.has(key)));
    if (!c._kb) { c._kb = 1; c.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); } }); } }); }
  /* the player's Clear empties the picks: the bars let their shading go with them */
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0(); was.forEach(function (key) { var r = +key.split(':')[0]; if (parted[r]) bars[r].interact('shade', { part: +key.split(':')[1], on: 'off' }); }); cellBtns(0); cellBtns(1); };
  var small = Math.min(va, vb), xLine = bx + small * bw;
  /* the dotted line runs through both bars, on top of them, with an even overshoot past each end; where a bar has its own edge there the line is drawn over it too (Design, 23 Nov: Hithesh, "it should pass on top of both") */
  var ov = 10, segs = [[y0 - ov, y0]];
  segs.push([y0, y0 + bh], [y0 + bh, y1], [y1, y1 + bh], [y1 + bh, y1 + bh + ov]);
  var merged = []; segs.forEach(function (sg) { var last = merged[merged.length - 1]; if (last && Math.abs(last[1] - sg[0]) < 1e-6) last[1] = sg[1]; else merged.push(sg.slice()); });
  var cmp = el('path', { d: merged.map(function (sg) { return 'M' + xLine + ' ' + sg[0] + 'V' + sg[1]; }).join(''), class: 'vm-edge' }, L.edges);
  cmp.setAttribute('data-dash', '6 5'); cmp.setAttribute('aria-hidden', 'true'); hide(cmp);
  function nameAt(r) { var g = fracText(L.labels, bx - 36, ys[r] + bh / 2, F[r][0], F[r][1], { size: 22 }); g.setAttribute('data-label-kind', 'bar-name'); return g; }   // both names outside, left of their bars
  var fA = hide(nameAt(0)), fB = hide(nameAt(1));
  var row = pairRow(svg, L, BW / 2, y1 + bh + 72, A, B, sign, 24), tA = row.tA, tB = row.tB, slot = row.slot;
  hide(bars[1].fo); var copied = false;
  if (P.hidden) hide(bars[0].fo);
  function bottomReady() { if (!copied) { copied = true; show(bars[1].fo); } }
  function partNow(r) { parted[r] = true; bars[r].update({ values: { numerator: 0, denominator: F[r][1], bare: true, shadeable: canTap[r], whole: false, parted: false, cuts: [], shaded: [] } }); cellBtns(r); }   // update merges: the slice's parted and cuts are let go here
  /* the cut: the bar shows its score lines, the knife runs along each in turn (the bar's own slice), the pieces part; then they close up, edges in line */
  function cutBar(r) { if (parted[r]) return Promise.resolve(); var n = F[r][1]; if (n < 2) { partNow(r); return Promise.resolve(); }
    bars[r].update({ values: { numerator: 0, denominator: n, whole: true, bare: true } });
    return ccCut(bars[r], svg, L, { tool: 'knife', done: function () { partNow(r); } }); }
  function shadeIds(ids) { return ids.reduce(function (p, key) { return p.then(function () { var r = +key.split(':')[0]; if (!parted[r]) partNow(r); return bars[r].interact('shade', { part: +key.split(':')[1], on: 'on' }); }); }, busy); }
  return { vb: [BW, H], base: [bars[0].fo], retryAt: 'shade', answer: function () { return [tA, slot, tB]; },
    pickEls: function (key) { var m = /^([01]):(\d+)$/.exec(String(key)); return m ? [cellOf(+m[1], +m[2])].filter(Boolean) : []; },
    say: { shade: 'shades ' + A[0] + ' of ' + A[1] + ' and ' + B[0] + ' of ' + B[1], write: 'writes ' + A[0] + '/' + A[1] + ' ' + sign + ' ' + B[0] + '/' + B[1] }, steps: {
      open: function () { return P.hidden ? M.bringIn(bars[0].fo) : Promise.resolve(); },
      copy: function () { if (copied) return Promise.resolve(); return M.copyMove(bars[0].fo, { dx: 0, dy: y1 - y0, layer: L.base }).then(function (c) { bottomReady(); if (c.parentNode) c.parentNode.removeChild(c); }); },
      cut: function () { bottomReady(); return M.eachCut([0, 1], cutBar); },
      shade: function () { bottomReady(); [0, 1].forEach(function (r) { if (!parted[r]) partNow(r); }); var picked = Array.from(ctx.picks);
        /* the child's picks, shaded if a rebuild (a replay, a jump to a step) drew the bars afresh; with no picks, the right pieces */
        return picked.length ? busy.then(function () { return shadeIds(picked.filter(function (key) { return !isOn(key); })); }) : shadeIds(right).then(function () { right.forEach(function (key) { ctx.picks.add(key); }); cellBtns(0); cellBtns(1); }); },
      name: function () { return writeFrac(fA).then(function () { return writeFrac(fB); }); },
      compare: function () { return M.draw(cmp); },
      write: function () { return Promise.all([M.bringIn(tA), M.bringIn(tB)]).then(function () { return M.glyphArrive(slot, sign, { left: tA, right: tB, gap: row.room }); }); },
      /* Check: Content Canvas's own judge on each picked piece (its hue, and the check or the cross), the mark moved into the piece's own top-right corner */
      judge: function () { bottomReady(); [0, 1].forEach(function (r) { if (!parted[r]) partNow(r); });
        var cornerMark = function (f) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; var x = +f.getAttribute('x'), y = +f.getAttribute('y'), w = +f.getAttribute('width'); g.setAttribute('x', x + w - Math.min(12, w / 2)); g.setAttribute('y', y + 24); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; };
        var picked = Array.from(ctx.picks).length ? Array.from(ctx.picks) : right, ok = picked.filter(function (x) { return right.indexOf(x) >= 0; }), bad = picked.filter(function (x) { return right.indexOf(x) < 0; }), miss = right.filter(function (x) { return picked.indexOf(x) < 0; });
        var mark = function (keys, st, o) { return Promise.all(keys.map(function (key) { var f = cellOf(+key.split(':')[0], +key.split(':')[1]); if (!f) return null; var done = ContentCanvas.judge(f, st, Object.assign({ hold: Promise.resolve(), sound: !ctx.quietRight || st !== 'correct' }, o || {})); cornerMark(f); return done; })); };
        var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')];
        if (ctx.reveal && bad.length && miss.length) jobs.push(shadeIds(miss).then(function () { return mark(miss, 'correct', { sound: false }); }));
        return Promise.all(jobs).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
      } } };
};

/* MO-07 wall on Content Canvas (1 Dec 2026, closing plan step C). The chart is Content Canvas's own fraction · strip-stack with rows (Canvas
   2026-12-01): every row one whole cut into its bottom number, its pieces named (labels: unit), the shading the chart's shade, the dotted line
   the chart's line (a name it would cross steps aside), and a lay the chart's lay (copies lifted, glided, numbered as they land, the verdict
   computed there as LIMITS computes it here). Books keeps what the chart does not draw: the copy (a copy of the first row moved down) and the
   knife along the chart's score lines, the names on the left, what is written (the chain, a lay's two fractions, the verdict's words), the focus
   (the rows not in play rest), the taps (pads over the pieces or the rows) and Check. What stays Books' scene (CC['MO-07:wall'].when): claim
   nothing since the fallbacks round (1 Dec 2026): claim cards, row letters, the Slider (the chart's own layOn, landed at once), a Playground's staying lay
   and a tapped row of more than 6 pieces (one pad a run of its lays) are all drawn here. */
function mo7WallCanvas(v) {
  var N; try { N = LIMITS['MO-07:wall'].norm(v); } catch (e) { return false; }
  if (!N.rows.length || N.rows.some(function (d) { return !(d >= 1 && d <= 12); })) return false;
  return true;
}
CC['MO-07:wall'] = function (svg, v, P, ctx) {
  svg.setAttribute('data-material', 'plain');
  var N = LIMITS['MO-07:wall'].norm(v), rows = N.rows, R = rows.length, L = layers(svg), tapP = N.tap === 'pieces', tapR = N.tap === 'rows', uid = 'vmw' + (++CLIPN);
  var tapC = N.tap === 'cards', runsOf = rows.map(function (d, r) { return tapP && N.tapRows.indexOf(r) >= 0 ? mo7TapRuns(rows, N.lays, r) : null; });   /* a row too narrow to tap piece by piece taps by its lays' runs */
  var wide = !!N.tap && !tapC, bx = wide ? (N.letters ? 44 : 20) : 75, bw = wide ? Math.max(N.letters ? 376 : 400, tapP ? 62 * Math.max.apply(null, N.tapRows.map(function (r) { return runsOf[r] ? Math.max(1, Math.ceil(rows[r] / Math.min.apply(null, runsOf[r].map(function (x) { return x[1]; })))) : rows[r] || 1; }).concat([1])) : 0) : 340, k = bw / 400, y0 = 40;
  var T = Math.round((N.tap && !tapC ? 60 : R <= 4 ? 46 : R <= 8 ? 40 : 34) / k), G = Math.round((R <= 4 && !wide ? 22 : R <= 8 ? 12 : 8) / k), bh = T * k, gap = G * k;
  var ys = rows.map(function (d, r) { return y0 + r * (bh + gap); }), pw = function (r) { return bw / rows[r]; }, xAt = function (r, p) { return bx + p * pw(r); };
  var first = rows.reduce(function (a, d, r) { a.push(r ? a[r - 1] + rows[r - 1] : 0); return a; }, []), flat = function (r, p) { return first[r] + p; }, given = N.given;
  var runFlat = function () { var out = []; N.runs.forEach(function (u) { for (var j = u.from; j < u.from + u.n; j++) if (out.indexOf(flat(u.row, j)) < 0) out.push(flat(u.row, j)); }); return out; };
  var uncut = given ? [] : rows.map(function (d, r) { return r; }), shown = given ? rows.map(function () { return true; }) : rows.map(function (d, r) { return r === 0; }), lineOn = false;
  var chart = ccMount(L.base, bx - 8 * k, y0 - 8 * k, 416 * k, 416, R * T + (R - 1) * G + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: rows, labels: N.labels ? 'unit' : 'none', line: N.line == null ? -1 : N.line, rowHeight: T, gap: G, uncut: uncut, shaded: N.shadedRest ? runFlat() : [] } });
  if (!given) chart.host.classList.add('vm-cc-unscored');   /* a row the knife cuts opens plain; each score line shows as the knife reaches it */
  var q = function (s) { return chart.host.querySelector(s); }, qa = function (s) { return Array.prototype.slice.call(chart.host.querySelectorAll(s)); };
  var rowEl = function (r) { return q('[data-cc-part=row][data-r="' + r + '"]'); }, cellEl = function (r, p) { return q('[data-cc-part=cell][data-i="' + flat(r, p) + '"]'); };
  var labelsOf = function (r, ps) { return (ps || range(rows[r]).map(Number)).map(function (p) { return q('[data-cc-part=label][data-i="' + flat(r, p) + '"]'); }).filter(Boolean); };
  var lineEl = function () { return q('[data-cc-part=line]'); };
  /* what a redraw of the chart (a row cut) lets go of, put back: the rows not copied yet, and the dotted line until its step draws it */
  function paint() { rows.forEach(function (d, r) { var e = rowEl(r); if (e && !shown[r]) e.style.opacity = 0; }); var ln = lineEl(); if (ln) { ln.setAttribute('data-dash', '6 5'); if (!lineOn) ln.style.opacity = 0; } }
  paint();
  var one = !given ? el('text', { class: 'vm-t', x: bx + bw / 2, y: y0 + bh / 2 + 8, 'aria-hidden': 'true' }, L.labels, '1') : null;
  var rowT = rows.map(function () { return el('g', {}, L.labels); });   // Books' own marks on a row (its numerals, its tap box), resting with it
  var rowEls = function (r) { return [rowEl(r), rowT[r]].filter(Boolean); };
  /* a letter per row (letters), at the left edge, in the row's own group (it rests with the row) */
  if (N.letters) rows.forEach(function (d, r) { el('text', { class: 'vm-t', x: wide ? 20 : 14, y: ys[r] + bh / 2 + 7, 'aria-hidden': 'true', 'data-label-kind': 'row-letter' }, rowT[r], N.letters[r]); });
  /* the names on the left and what is written: the last lay that covers, as two equal fractions, else the chain of the shaded runs (as Books' wall) */
  var named = []; N.runs.forEach(function (u) { if (named.indexOf(u.row) < 0) named.push(u.row); });
  var names = wide ? [] : named.map(function (r) { var u = N.runs.find(function (x) { return x.row === r; }), g = hide(fracText(L.labels, bx - 36, ys[r] + bh / 2, u.n, rows[r], { size: Math.min(22, bh / 2) })); g.setAttribute('data-label-kind', 'bar-name'); return g; });
  var bot = ys[R - 1] + bh, CH = 50, cardY = bot + 22, noteY = (N.cards.length ? cardY + N.cards.length * (CH + 8) : bot) + 34, items = [], wl = N.lays.filter(function (l) { return l.verdict === 'cover'; }).pop();
  if (wl) items = [{ f: [wl.mn, rows[wl.mr]] }, { t: '=', sign: true }, { f: [wl.tn, rows[wl.tr]] }];
  else named.forEach(function (r, j) { var u = N.runs.find(function (x) { return x.row === r; }); if (j) { var p0 = named[j - 1], u0 = N.runs.find(function (x) { return x.row === p0; }), a = u0.n * rows[r], b = u.n * rows[p0]; items.push({ t: a === b ? '=' : a > b ? '>' : '<', sign: true }); } items.push({ f: [u.n, rows[r]] }); });
  var ey = (N.lays.length ? noteY + 22 : bot) + 66, ex = items.length ? exprRow(svg, L, BW / 2, ey, items, 24, 'wall') : [], H = items.length ? ey + 40 : N.lays.length ? noteY + 22 : bot + 30;
  var SG = { cover: '=', gap: '<', more: '>' }, exL = {}; N.lays.forEach(function (l) { exL[l.id] = exprRow(svg, L, BW / 2, ey, [{ f: [l.mn, rows[l.mr]] }, { t: SG[l.verdict], sign: true }, { f: [l.tn, rows[l.tr]] }], 24, 'lay' + l.k); });
  if (N.lays.length) H = Math.max(H, ey + 40);
  /* claim cards under the chart, each tied to a lay: its name and the claim it makes about the lay's two runs; tap 'cards' makes them buttons (key: the name) */
  var cardG = N.cards.map(function (c) { var y = cardY + c.k * (CH + 8), l = c.lay, d = rectD(20, y, 400, CH), g = partG(L, c.who, c.who + "'s card", d, [400, y + CH / 2], ctx, { edges: d, plain: !tapC });
    g._path.setAttribute('class', g._path.getAttribute('class') + ' mo7-card'); g._mark.setAttribute('x', 404); var tl = el('g', { class: 'mo7-cardt' }, L.labels);
    var nm = el('text', { class: 'vm-t', x: 36, y: y + CH / 2 + 7, 'aria-hidden': 'true' }, tl, c.who); nm.style.textAnchor = 'start';
    if (l) { var e2 = exprRow(svg, { labels: tl }, 270, y + CH / 2, [{ f: [l.mn, rows[l.mr]] }, { t: SG[c.claim], sign: true }, { f: [l.tn, rows[l.tr]] }], 18, 'card' + c.k); e2.forEach(show); }
    g._txt = tl; return g; });
  /* the taps: a pad over each piece of a tappable row (its key r:p; the chart's piece shows through it), or a box over a whole row (key r) */
  var taps = [], right = LIMITS['MO-07:wall'].right(N);
  var canTap = function (r) { return tapP && N.tapRows.indexOf(r) >= 0 && (runsOf[r] ? runsOf[r].every(function (x) { return x[1] * pw(r) >= 60; }) : pw(r) >= 60) && bh >= 60; };
  if (tapP) rows.forEach(function (d, r) { if (!canTap(r)) return; var gs = range(d).map(Number).map(function (p) {
    var g = rectPiece(L, r + ':' + p, 'Row ' + (r + 1) + ', piece ' + (p + 1) + ' of ' + d, [xAt(r, p), ys[r], pw(r), bh], p === 0, ctx, false); g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); taps.push(g); return g; });
    /* a run target (mo7TapRuns): the run's pads keep their picks and rings but take no tap of their own; one target over the run, keyed by its first piece, picks them all */
    if (runsOf[r]) { gs.forEach(function (g) { var h = g._path; ['role', 'tabindex', 'data-ti', 'aria-pressed', 'aria-label'].forEach(function (a) { h.removeAttribute(a); }); h.style.pointerEvents = 'none'; });
      runsOf[r].forEach(function (x) { var ks = gs.slice(x[0], x[0] + x[1]); if (!ks.length) return;
        var t = el('rect', { x: xAt(r, x[0]), y: ys[r], width: x[1] * pw(r), height: bh, class: 'vm-pad vm-run', tabindex: 0, 'data-ti': '0', role: 'button', 'data-key': ks[0]._key, 'data-run': ks.map(function (g) { return g._key; }).join(' '), 'aria-label': 'Row ' + (r + 1) + ', pieces ' + (x[0] + 1) + ' to ' + (x[0] + x[1]) + ' of ' + rows[r], 'aria-pressed': 'false' }, rowT[r]);
        var tog = function () { var on = ks.every(function (g) { return ctx.picks.has(g._key); }); ks.forEach(function (g) { if (ctx.picks.has(g._key) === on) g._path.dispatchEvent(new MouseEvent('click')); }); t.setAttribute('aria-pressed', String(!on)); };
        t.addEventListener('click', tog); t.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }); }); } });
  if (tapC) cardG.forEach(function (g) { taps.push(g); });
  if (tapR) rows.forEach(function (d, r) {   /* a whole row as one pad (its key r), judged as one: the chart's row shows through it, green or red at Check */
    if (r === N.under.row) return; var dd = rectD(bx, ys[r], bw, bh), g = partG(L, String(r), 'Row ' + (r + 1) + ': pieces of 1/' + d, dd, [bx + bw / 2, ys[r] + bh / 2], ctx, { edges: dd });
    g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); g._mark.setAttribute('x', Math.min(bx + bw + 13, 429)); rowT[r].appendChild(g); taps.push(g); });
  /* the lays: each with its own verdict text (one shown at a time) and, for the audit, the two runs as reference paths (data-lay, data-tf) */
  var refs = el('g', { 'aria-hidden': 'true' }, L.base), shownT = null, lastNums = [];
  N.lays.forEach(function (l) {
    var x0 = xAt(l.mr, l.mf), x1 = xAt(l.tr, l.tf); l.dx = x1 - x0; l.dy = ys[l.tr] - ys[l.mr];
    el('path', { id: uid + 'm' + l.k, d: rectD(x0, ys[l.mr], l.mn * pw(l.mr), bh), class: 'mo7-ref' }, refs); el('path', { id: uid + 't' + l.k, d: rectD(x1, ys[l.tr], l.tn * pw(l.tr), bh), class: 'mo7-ref' }, refs);
    var t = hide(el('text', { class: 'vm-t', x: BW / 2, y: noteY, 'aria-hidden': 'true' }, L.labels, ''));
    t.setAttribute('data-lay', uid + 'm' + l.k + ' ' + uid + 't' + l.k); t.setAttribute('data-tf', '1 0 0 1 ' + l.dx.toFixed(3) + ' ' + l.dy.toFixed(3)); t.setAttribute('data-verdict', l.verdict === 'cover' ? 'cover' : 'gap');
    /* the moved pieces keep the lay's result once the copies are gone: their outline in the right role, or the wrong role with the kit's cross beside the row */
    var tone = el('g', { class: 'vm-pg' }, L.edges); el('path', { d: rectD(x0, ys[l.mr], l.mn * pw(l.mr), bh), class: 'vm-pe' }, tone); hide(tone);
    l.mark = hide(el('text', { class: 'vm-mark', x: Math.min(bx + bw + 13, 429), y: ys[l.mr] + bh / 2 + 7, 'aria-hidden': 'true' }, tone, '✕')); l.mark.style.opacity = 0;
    l.t = t; l.tone = tone; });
  if (ex.length) { if (wl) { ex[1].setAttribute('data-mo7-sign', '='); ex[1].setAttribute('data-mo7-runs', uid + 'm' + wl.k + ' ' + uid + 't' + wl.k); }
    else named.forEach(function (r, j) { var u = N.runs.find(function (x) { return x.row === r; }); el('path', { id: uid + 'r' + r, d: rectD(xAt(r, u.from), ys[r], u.n * pw(r), bh), class: 'mo7-ref' }, refs);
      if (j) { ex[2 * j - 1].setAttribute('data-mo7-sign', ex[2 * j - 1].textContent); ex[2 * j - 1].setAttribute('data-mo7-runs', uid + 'r' + named[j - 1] + ' ' + uid + 'r' + r); } }); }
  N.lays.forEach(function (l) { var e = exL[l.id]; el('path', { id: uid + 'wm' + l.k, d: rectD(xAt(l.mr, l.mf), ys[l.mr], l.mn * pw(l.mr), bh), class: 'mo7-ref' }, refs); el('path', { id: uid + 'wt' + l.k, d: rectD(xAt(l.tr, l.tf), ys[l.tr], l.tn * pw(l.tr), bh), class: 'mo7-ref' }, refs);
    e[1].setAttribute('data-mo7-sign', SG[l.verdict]); e[1].setAttribute('data-mo7-runs', uid + 'wm' + l.k + ' ' + uid + 'wt' + l.k); });
  function ready() { var c = Promise.resolve(); rows.forEach(function (d, r) { if (!shown[r]) { shown[r] = true; var e = rowEl(r); if (e) e.style.opacity = 1; } }); return c; }
  function cutAll() { ready(); if (uncut.length) { uncut = []; chart.update({ values: { uncut: [] } }); paint(); } if (one && rows[0] !== 1) hide(one); }
  /* the knife along a row's score lines (the chart's own, dashed until reached), each turning solid as it is cut; then the row is drawn in its pieces */
  function cutRow(r) {
    if (uncut.indexOf(r) < 0) return Promise.resolve();
    var done = function () { uncut = uncut.filter(function (x) { return x !== r; }); chart.update({ values: { uncut: uncut } }); paint(); };
    var sc = qa('[data-cc-part=score][data-r="' + r + '"]'), ctm = svg.getScreenCTM && svg.getScreenCTM();
    if (M.reduced() || !sc.length || !ctm) { done(); return Promise.resolve(); }
    M.beatMark('cut', chart); sc.sort(function (a, b) { return +a.dataset.b - +b.dataset.b; });
    var inv = ctm.inverse(), pt = function (e, x, y) { var p = new DOMPoint(x, y).matrixTransform(inv.multiply(e.getScreenCTM())); return [p.x, p.y]; };
    var cuts = sc.map(function (e) { var a = pt(e, +e.getAttribute('x1'), +e.getAttribute('y1')), b = pt(e, +e.getAttribute('x2'), +e.getAttribute('y2')); return { x1: a[0], y1: a[1] - 12, x2: b[0], y2: b[1] }; });
    return M.interactions.slice({ layer: L.tool, cuts: cuts, tool: 'knife', material: 'plain', onCut: function (i) { var e = sc[i]; e.style.opacity = 1; e.style.strokeDasharray = 'none'; e.setAttribute('opacity', 1); return null; } }).then(done);
  }
  function numberRow(r, only) {   // the row's pieces numbered one by one (only: the pieces of one run); a row's names give way to its numerals
    cutAll(); var ks = only ? range(only.n).map(function (i) { return only.from + +i; }) : range(rows[r]).map(Number), sh = chart.getConfig().values.shaded;
    var ns = ks.map(function (j, i) { return num(rowT[r], xAt(r, j + 0.5), ys[r] + bh / 2 + 6, i + 1, 'sm' + (sh.indexOf(flat(r, j)) >= 0 ? ' act' : '')); });
    var lb = labelsOf(r, ks); return (lb.length ? M.leave(lb) : Promise.resolve()).then(function () { return M.countBadge(ns, { keep: true }); });
  }
  function lightRows(list) { var on = list === 'all' ? rows.map(function (d, r) { return r; }) : list, keep = [], others = []; rows.forEach(function (d, r) { (on.indexOf(r) >= 0 ? keep : others).push.apply(on.indexOf(r) >= 0 ? keep : others, rowEls(r)); }); return Promise.all([M.unrest(keep), others.length ? M.rest(null, others) : null]); }
  function shadeRuns() { cutAll(); var sh = chart.getConfig().values.shaded, todo = runFlat().filter(function (i) { return sh.indexOf(i) < 0; });
    return todo.reduce(function (p, i) { return p.then(function () { return chart.interact('shade', { part: i, on: 'on' }); }); }, Promise.resolve()); }
  function layOne(l) {
    if (l.done) return Promise.resolve(); l.done = true; cutAll(); M.beatMark('lay', 'row ' + l.tr + ' ' + l.tf);
    var x1 = xAt(l.tr, l.tf), xe = x1 + l.mn * pw(l.mr), x0 = xAt(l.mr, l.mf), xm = xAt(l.mr, l.mf + l.mn);
    /* one focus at a time (Design, 23 Nov): every row but the two in play rests; the names the copies cover give way while they sit and come back when they go */
    var covered = labelsOf(l.tr).filter(function (lb) { var b = +lb.querySelector('text').getAttribute('x') * k + bx; return b > x1 + 0.5 && b < xe - 0.5; }).concat(labelsOf(l.mr, range(l.mn).map(function (i) { return l.mf + +i; })));
    covered = covered.concat(Array.prototype.filter.call(rowT[l.mr].querySelectorAll('.vm-n'), function (n) { var x = +n.getAttribute('x'); return x > x0 && x < xm; }));
    covered = covered.filter(function (e) { return e && +getComputedStyle(e).opacity > 0.5; });
    var others = []; rows.forEach(function (d, r) { if (r !== l.mr && r !== l.tr) others = others.concat(rowEls(r)); }); others = others.concat(names, cardG, cardG.map(function (g) { return g._txt; }));
    var unrest = function () { return Promise.resolve(); }, clear = (shownT && shownT !== l.t ? [shownT] : []).concat(lastNums);
    var txt = (N.lays.length > 1 && !tapP ? l.id.replace(/^#(\d+)$/, function (m, j) { return String(+j + 1); }) + ': ' : '') + MO7_SAYS[l.verdict];
    return Promise.all([clear.length ? M.leave(clear) : null, restOthers(others, 'recede').then(function (f) { unrest = f; }), covered.length ? M.leave(covered) : null])
      .then(function () { lastNums = []; return chart.interact('layOn', { row: l.mr, from: l.mf, n: l.mn, toRow: l.tr, to: l.tf, toN: l.tn, stay: 'yes' }); })
      .then(function () { show(l.t); if (M.say) M.say(txt); return M.typeIn(l.t, txt); })
      .then(function () { return M.wait(M.beat(svg)); })
      .then(function () { if (Array.isArray(v.stay_ids) && v.stay_ids.indexOf(l.id) >= 0) return null;   /* Playground (STEP.45): the child's last lay stays laid until the next (the chart lets it go at the next layOn) */
        var gone = qa('[data-cc-part=lay-copy]'); return M.leave(gone).then(function () { gone.forEach(function (e) { e.remove(); }); }); })
      .then(function () { shownT = l.t; l.tone.setAttribute('data-tone', l.verdict === 'cover' ? 'correct' : 'negative'); show(l.tone); return Promise.all([covered.length ? M.fadeIn(covered) : null, unrest(), l.verdict !== 'cover' ? M.fadeIn([l.mark]) : null]); });
  }
  function layAt(key) { var s = String(key); return N.lays.find(function (l) { return l.id === s; }) || null; }
  var exShown = null; function writeLay(id) { var e = exL[id]; if (!e) return Promise.resolve(); var prev = exShown || (ex.length && M.full(ex[0]) ? ex : null); exShown = e;
    return (prev && prev !== e ? M.leave(prev) : Promise.resolve()).then(function () { return Promise.all(e.map(function (x) { return M.fadeIn([x]); })); }); }
  var opening = [chart.fo].concat(one ? [one] : [], cardG, cardG.map(function (g) { return g._txt; }));
  /* KIT.72: the Slider lays k pieces of the lay's row on its target, from the target's start, numbered: the chart's own layOn, landed at once and kept */
  var lay7 = v.slide_lay != null ? N.lays.filter(function (x) { return x.id === String(v.slide_lay); })[0] : N.lays.length === 1 ? N.lays[0] : null;
  var sl7 = lay7 && +v.slide_max ? { min: 1, max: +v.slide_max, step: 1, start: 1, set: function (n) { n = Math.max(1, Math.min(+v.slide_max, rows[lay7.mr] - lay7.mf, Math.round(+n || 1))); cutAll();
      var was = ContentCanvas.host().reducedMotion; ContentCanvas.host({ reducedMotion: true });
      chart.interact('layOn', { row: lay7.mr, from: lay7.mf, n: n, toRow: lay7.tr, to: lay7.tf, toN: lay7.tn, stay: 'yes' }).then(function () { ContentCanvas.host({ reducedMotion: was }); }, function () { ContentCanvas.host({ reducedMotion: was }); });
      svg.setAttribute('data-slide', String(n)); return n; } } : null;
  if (P.hidden) opening.forEach(hide);
  var steps = {
    open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
    light: function () { return lightRows('all'); },
    /* copy: the first row copied and moved down to each row in turn, left edges in line (the chart's own rows, shown as each copy lands) */
    copy: function () { if (given) return Promise.resolve(); return rows.reduce(function (c, d, r) { return !r ? c : c.then(function () { if (shown[r]) return; var src = rowEl(0);
      return M.copyMove(src, { dx: 0, dy: r * (T + G), layer: src.parentNode }).then(function (cp) { if (cp.parentNode) cp.parentNode.removeChild(cp); shown[r] = true; var e = rowEl(r); if (e) e.style.opacity = 1; }); }); }, Promise.resolve()); },
    cut: function () { if (given) return Promise.resolve(); ready(); return (one && rows[0] !== 1 ? M.leave([one]) : Promise.resolve()).then(function () { return M.eachCut(rows, function (n, r) { return cutRow(r); }); }); },
    shade: shadeRuns,
    number: function () { cutAll(); return N.runs.reduce(function (p, u) { return p.then(function () { return numberRow(u.row, u); }); }, Promise.resolve()); },
    line: function () { var ln = lineEl(); if (!ln) return Promise.resolve(); lineOn = true; return M.draw(ln); },
    lay: function () {
      /* where the child taps pieces and the wall has a lay for each place they could be laid, the lay played is the one whose moving pieces are the ones tapped */
      if (tapP && N.lays.length > 1) { var pk = Array.from(ctx.picks || []).map(String).sort().join('|'), mine = N.lays.filter(function (l) { var ks = []; for (var i = 0; i < l.mn; i++) ks.push(l.mr + ':' + (l.mf + i)); return ks.sort().join('|') === pk; })[0] || N.lays[0]; return layOne(mine); }
      return N.lays.reduce(function (ch, l) { return ch.then(function () { return layOne(l); }); }, Promise.resolve()); },
    write: function () { var gone = exShown; exShown = null; return (gone ? M.leave(gone) : Promise.resolve()).then(function () { return names.reduce(function (p, g) { return p.then(function () { return writeFrac(g); }); }, Promise.resolve()); }).then(function () { return ex.length ? Promise.all(ex.map(function (e) { return M.fadeIn([e]); })) : null; }); },
    judge: function () {
      if (taps.length) return judgeAll(ctx, taps, right, chosen(ctx, right));
      var a = exShown || (ex.length ? ex : shownT ? [shownT] : []); return Promise.resolve(a.length ? M.judge(a, 'correct', { quiet: ctx.quietRight }) : null).then(function () { return { ok: true }; }); } };
  var dyn = function (key) { var m = /^(number|light|write):(.+)$/.exec(key); if (!m) return undefined; if (m[1] === 'write') return exL[m[2]] ? function () { return writeLay(m[2]); } : undefined; if (m[1] === 'number') return rows[+m[2]] && /^\d+$/.test(m[2]) ? function () { return numberRow(+m[2]); } : undefined; return function () { return lightRows(m[2] === 'all' ? 'all' : m[2].split(',').map(Number)); }; };
  if (typeof Proxy === 'function') steps = new Proxy(steps, { get: function (t, key) { return key in t ? t[key] : typeof key === 'string' ? dyn(key) : undefined; } });
  return { vb: [BW, H], base: opening, retryAt: taps.length ? 'judge' : null, slide: sl7, answer: function () { return exShown || (ex.length ? ex : shownT ? [shownT] : []); },
    say: { copy: 'copies the bar, left edges in line', cut: 'cuts the rows into ' + rows.join(', '), shade: 'shades ' + N.runs.map(function (u) { return u.n + ' of ' + rows[u.row]; }).join(', '), line: 'draws a line down: the rows that have an edge there match', lay: 'lays the small pieces on the bigger piece, numbering them as they land', write: ex.length ? 'writes ' + items.map(function (it) { return it.f ? it.f[0] + '/' + it.f[1] : it.t; }).join(' ') : 'reads the chart', judge: taps.length ? 'taps the ' + (tapR ? 'rows' : 'pieces') + ' that fit under the marked piece' : 'checks the answer' },
    lays: N.lays.map(function (l) { return { id: l.id, verdict: l.verdict }; }),
    canPlay: function (kind, key) { return (kind === 'lay' && !!layAt(key)) || kind === 'light' || (kind === 'write' && !!exL[String(key)]); },
    shape: function (kind, key) {
      if (kind === 'lay') { var l = layAt(key); if (!l) return Promise.reject(new Error('lay:' + key + ' names no lay of the wall (' + N.lays.map(function (x) { return 'lay:' + x.id; }).join(', ') + ')')); return layOne(l); }
      if (kind === 'light') return lightRows(String(key) === 'all' ? 'all' : String(key).split(',').map(Number));
      if (kind === 'write' && exL[String(key)]) return writeLay(String(key));
      return Promise.reject(new Error(kind + ':' + key + ' does not play one row of the wall')); },
    pickEls: function (key) { key = String(key); var g = taps.find(function (x) { return x._key === key; }); if (g) return [g, g._edges]; var m = /^(\d+):(\d+)$/.exec(key); return m && rows[+m[1]] != null ? [cellEl(+m[1], +m[2])].filter(Boolean) : []; },
    steps: steps };
};
CC['MO-07:wall'].when = mo7WallCanvas;

/* MO-08 on Content Canvas (1 Dec 2026, closing plan step C). The piece and its copies are a row of Content Canvas's fraction chart (fraction ·
   strip-stack with rows, Canvas 2026-12-01: d pieces to the whole, as many as the copies, the first laid), and each copy is laid by the chart's
   own repeat (it comes in on the copy before and hops one length along); a printed whole (whole_ref) is the chart's row of 1 above it. Books keeps
   its words: the landings' names (1/4, 2/4 …) or the count (1, 2, 3 …), the brace, the sentence, "left over", the captions, the taps (pads over
   the copies) and Check. What stays Books' scene (CC['MO-08'].when): candidate wholes, fill from heaps or a tray, rows against one whole, the end
   dots, a piece laid upward, the drawn looks (ribbon, pencil, stick, rope), a whole named and drawn dashed (whole_name), and the Slider. */
function mo8Canvas(v) { return true; }   /* every family of MO-08 draws on Content Canvas (the fallbacks round, 1 Dec 2026) */
/* the copies' pads (Books' taps over the chart's pieces: a key, a label, the kit's pick and its marks); a copy not laid yet has its pad hidden */
function mo8Pads(L, ctx, xs, y, w, h, d, plain) { return xs.map(function (x, i) { var g = rectPiece(L, String(i), 'Copy ' + (i + 1) + ', one ' + (ORD[d] ? ORD[d][0] : 'part') + ' long', [x, y, w, h], i === 0, ctx, plain); g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); if (i >= d) g.setAttribute('data-over', ''); return g; }); }
function mo8BaseCC(svg, v, P, ctx) {
  var L = layers(svg), d = (v.piece || [1, 4])[1], copies = v.copies || d, pw = Math.min(100, 400 / copies), X = (BW - pw * copies) / 2, Y = 40, H = 300, k = pw * d / 400, T = Math.round(64 / k), ph = T * k, W = Math.max(400, copies * 400 / d);
  var chart = ccMount(L.base, X - 8 * k, Y - 8 * k, (W + 16) * k, W + 16, T + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [{ d: d, count: copies, laid: 1 }], rowHeight: T, gap: 0, shaded: range(copies).map(Number) } });
  var cp = mo8Pads(L, ctx, range(copies).map(function (i) { return X + i * pw; }), Y, pw, ph, d, !tap(pw, ph)); cp.forEach(function (g, i) { if (i) hide(g); });
  var lb = range(copies).map(function (i) { return hide(fracText(L.labels, X + pw / 2 + i * pw, Y + ph + 36, +i + 1, d, { size: 22 })); }); show(lb[0]);
  var by = Y + ph + 70, brace = hide(el('path', { class: 'vm-brace', d: 'M' + X + ' ' + by + ' q0 14 14 14 H' + (X + copies * pw / 2 - 14) + ' q14 0 14 14 q0 -14 14 -14 H' + (X + copies * pw - 14) + ' q14 0 14 -14' }, L.edges));
  var wholeF = hide(fracText(L.labels, 0, by + 70, copies, d, { size: 24 })), wholeT = hide(el('text', { class: 'vm-t lg start', x: 0, y: by + 80, 'aria-hidden': 'true' }, L.labels, copies === d ? '= 1 whole' : '= ' + (copies / d) + ' wholes'));
  var gap = workGap(svg, 24), tw = wholeT.getBBox().width, total = fw(wholeF) + gap + tw; moveFrac(wholeF, BW / 2 - total / 2 + fw(wholeF) / 2); wholeT.setAttribute('x', BW / 2 - total / 2 + fw(wholeF) + gap); var keepT = wholeT.textContent; wholeT.textContent = '';
  if (P.hidden) { hide(chart.fo); hide(lb[0]); }
  return { vb: [BW, H], base: [chart.fo, lb[0]], retryAt: 'lay', answer: function () { return [wholeF, wholeT]; }, say: { lay: 'lays the 1/' + d + ' piece ' + copies + ' times', whole: 'names the whole: ' + copies + '/' + d },
    pickEls: function (key) { var g = cp[+key]; return /^\d+$/.test(String(key)) && g ? [g, g._edges] : []; },
    steps: {
      open: function () { return P.hidden ? Promise.all([M.bringIn(chart.fo), M.bringIn(lb[0])]) : Promise.resolve(); },
      lay: function () { var chain = Promise.resolve(); for (var j = 1; j < copies; j++) (function (j) { chain = chain.then(function () { M.beatMark('lay', 'copy ' + j); return chart.interact('repeat', { row: 0, upto: j + 1 }); }).then(function () { show(cp[j]); return writeFrac(lb[j]); }); })(j); return chain; },
      whole: function () { return M.draw(brace).then(function () { return writeFrac(wholeF); }).then(function () { show(wholeT); return M.typeIn(wholeT, keepT); }); },
      judge: function () { var all = cp.map(function (c) { return c._key; }); return judgeAll(ctx, cp, all, chosen(ctx, all)); } } };
}
function mo8LayCC(svg, v, P, ctx) {
  /* MO-08 counted landings on Content Canvas (1 Dec 2026, the fallbacks round): each row of copies, and the printed whole, is its own Content Canvas fraction chart
     (fraction · strip-stack with one row: the piece's look, its copies past the whole, the first `laid`; laid upward with direction up), placed where Books'
     scene placed it; each copy is laid by the chart's repeat. Books keeps the words (captions, the count or the landings' names, the sentence, left over),
     the brace, the end dots and the taps (pads in each copy's own outline), and Check. Values and ids as Books' old MO-08 scene's counted landings (mo8Lay). */
  var L = layers(svg), up = v.dir === 'up', mode = v.label === 'fraction' ? 'fraction' : 'count';
  var rows = (Array.isArray(v.rows) && v.rows.length ? v.rows : [{ piece: v.piece || [1, 4], copies: v.copies, look: v.look, caption: v.caption }]).map(function (r, i) {
    var d = (r.piece || [1, 4])[1]; return { i: i, d: d, n: r.copies || d, look: r.look || v.look || 'bar', caption: r.caption || null, id: r.label != null && String(r.label) !== '' ? String(r.label) : '#' + i, nums: [], done: false }; });
  var multi = rows.length > 1, ref = multi || (v.whole_ref != null && v.whole_ref !== false), refO = v.whole_ref && typeof v.whole_ref === 'object' ? v.whole_ref : {};
  var ends = Array.isArray(v.ends) ? v.ends : [], d0 = rows[0].d, laid = Math.max(1, Math.min(v.laid || 1, rows[0].n));
  var xtra = Math.max(0, (+v.slide_max || 0) - rows[0].n);   /* KIT.72: copies only the slider lays */
  var maxR = Math.max.apply(null, [1, (rows[0].n + xtra) / rows[0].d].concat(rows.map(function (r) { return r.n / r.d; })).concat(ends.map(function (e) { return (+e.at || 0) / d0; })));
  var dmin = Math.min.apply(null, rows.map(function (r) { return r.d; })), span = up ? 250 : 400, Lw = Math.min(span / maxR, (up ? 90 : 110) * dmin), k = Lw / 400, T = Math.round((up ? 40 : (multi ? 46 : 60)) / k), th = T * k, y = 24, H;
  var X0 = up ? BW / 2 - th / 2 : (BW - Lw * maxR) / 2, texts = [], dots = [], refEls = [], brace = null, sent = null, wholeF = null, charts = [];
  svg.setAttribute('data-material', 'paper');
  /* a one-row chart: its whole Lw long (k board units to a chart unit), drawn from o (right: its top left; up: its bottom left) */
  function chartAt(o, row, extra) { var cnt = row.count || row.d, W = 400 * Math.max(1, cnt / row.d), vals = Object.assign({ rows: [row], rowHeight: T, gap: 0 }, extra || {});
    if (up) { vals.direction = 'up'; var h = ccMount(L.base, o.x - 8 * k, o.y - W * k - 8 * k, (T + 16) * k, T + 16, W + 16, { type: 'fraction', variant: 'strip-stack', values: vals }); charts.push(h); return h; }
    var c = ccMount(L.base, o.x - 8 * k, o.y - 8 * k, (W + 16) * k, W + 16, T + 16, { type: 'fraction', variant: 'strip-stack', values: vals }); charts.push(c); return c; }
  /* the printed whole: above the rows (right) or to the left (up) */
  if (ref && !up) { if (refO.caption || multi) refEls.push(el('text', { class: 'vm-t sm start', x: X0, y: y + 14, 'aria-hidden': 'true' }, L.labels, refO.caption || 'the whole')); refEls.push(chartAt({ x: X0, y: y + 22 }, { d: 1, look: refO.look || 'bar' }).fo); y += 22 + th + 22; }
  var baseY = up ? 30 + Lw * maxR : 0;
  if (ref && up) { refEls.push(chartAt({ x: X0 - th - 30, y: baseY }, { d: 1, look: refO.look || 'bar' }).fo); if (refO.caption) refEls.push(el('text', { class: 'vm-t sm', x: X0 - th / 2 - 30, y: baseY + 24, 'aria-hidden': 'true' }, L.labels, refO.caption)); }
  rows.forEach(function (r) {
    /* Issues #321 (G4 Q830): a single counted row whose whole is named shows the piece's fraction and caption, and the whole it fills drawn dashed and named at its end */
    var named = !multi && !up && !ref && !ends.length && mode === 'count' && r.i === 0 && !!v.whole_name;
    if (named) { var pw0 = Lw / r.d, fy = y + 22, pf = fracText(L.labels, X0 + pw0 / 2, fy, 1, r.d, { size: 20 }); refEls.push(pf);
      var cx0 = X0 + pw0 / 2 + fw(pf) / 2 + 10; if (r.caption) texts.push(el('text', { class: 'vm-t sm start', x: cx0, y: fy + 6, 'aria-hidden': 'true' }, L.labels, r.caption));
      var wn = el('text', { class: 'vm-t sm', x: X0 + Lw, y: fy + 6, 'text-anchor': 'end', 'aria-hidden': 'true' }, L.labels, v.whole_name); wn.style.textAnchor = 'end'; refEls.push(wn);
      var cw = r.caption && texts.length ? texts[texts.length - 1].getBBox().width : 0, nw = wn.getBBox().width;
      if (cx0 + cw + 16 > X0 + Lw - nw) { wn.setAttribute('y', fy + 30); y += 24; }
      y += 52; }
    else if (!up && r.caption) { texts.push(el('text', { class: 'vm-t sm start', x: X0, y: y + 14, 'aria-hidden': 'true' }, L.labels, r.caption)); y += 22; }
    r.y = y; var pw = Lw / r.d; r.pw = pw; var cnt = r.n + (r.i === 0 ? xtra : 0);
    r.chart = chartAt(up ? { x: X0, y: baseY } : { x: X0, y: y }, { d: r.d, count: cnt, laid: r.i === 0 ? laid : 1, look: r.look }, { shaded: range(cnt).map(Number), outline: named });
    var plain = !!ends.length || multi || !tap(up ? th : pw, up ? pw : th); r.cp = [];
    for (var j = 0; j < cnt; j++) {
      var oj = up ? { x: X0, y: baseY - j * pw, up: true } : { x: X0 + j * pw, y: y }, shk = mo8Shape(r.look, oj, pw, th), c0 = up ? [X0 + th / 2, baseY - (j + .5) * pw] : [X0 + (j + .5) * pw, y + th / 2];
      var g = partG(L, multi ? r.id + '.' + j : String(j), 'Copy ' + (j + 1) + ', one ' + (ORD[r.d] ? ORD[r.d][0] : 'part') + ' long', shk.d, c0, ctx, { edges: shk.d, plain: plain });
      g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); if (j >= (r.i === 0 ? laid : 1)) hide(g); if (j >= r.d) g.setAttribute('data-over', ''); if (j >= r.n) g.setAttribute('data-extra', ''); r.cp.push(g);
      var cx = up ? X0 + th / 2 : X0 + (j + .5) * pw, cy = up ? baseY - (j + .5) * pw : y + th / 2;
      if (mode === 'count') r.nums.push(num(L.labels, cx, cy + 6, j + 1)); else r.nums.push(hide(fracText(L.labels, up ? X0 + th + 34 : cx, up ? cy : y + th + 36, j + 1, r.d, { size: up ? 18 : 22 })));
    }
    if (mode === 'fraction') show(r.nums[0]);
    if (!up) y += th + (mode === 'fraction' ? 56 : 14);
    if (multi) { r.sent = hide(el('text', { class: 'vm-t sm', x: X0 + Lw / 2, y: y + 12, 'aria-hidden': 'true' }, L.labels, '')); r.sentT = (W[r.n] || r.n) + ' ' + (r.caption ? r.caption.toLowerCase().replace(/^(a|an|the) /, '') + (r.n > 1 && !/s$/.test(r.caption) ? 's' : '') : (ORD[r.d] ? ORD[r.d][r.n === 1 ? 0 : 1] : 'pieces')) + ' make ' + (refO.caption ? 'the ' + refO.caption.toLowerCase().replace(/^(a|an|the) /, '') : '1 whole'); y += 30; }
  });
  /* the tappable ends: dots along the row (or the upright), each with its letter */
  if (ends.length) {
    var ly = up ? 0 : y + 14, lx = up ? X0 - 40 : 0;
    if (!up) el('path', { class: 'vm-ln thin', d: 'M' + X0 + ' ' + ly + 'H' + (X0 + Lw * maxR) }, L.base);
    ends.forEach(function (e) { var at = +e.at || 0, c = up ? [lx, baseY - at * Lw / d0] : [X0 + at * Lw / d0, ly], dd = 'M' + (c[0] - 8) + ' ' + c[1] + 'a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z';
      var g = partG(L, String(e.label), 'Dot ' + e.label, dd, c, ctx, { edges: dd, pad: true }); g._at = at; dots.push(g);
      g.setAttribute('data-at', String(at)); if (v.end_labels !== false) texts.push(el('text', { class: 'vm-t sm', x: up ? c[0] - 26 : c[0], y: up ? c[1] + 6 : c[1] + 32, 'aria-hidden': 'true' }, L.labels, String(e.label))); });
    if (!up) y += 46;
  }
  /* the whole: a brace round the d copies that make it, and its words (count) or its name (fraction) */
  var r0 = rows[0], over = r0.n - r0.d;
  if (!multi) {
    if (up) { var bx = X0 + th + 12; brace = hide(el('path', { class: 'vm-brace', d: 'M' + bx + ' ' + baseY + ' q14 0 14 -14 V' + (baseY - Lw / 2 + 14) + ' q0 -14 14 -14 q-14 0 -14 -14 V' + (baseY - Lw + 14) + ' q0 -14 -14 -14' }, L.edges)); }
    else { var by = y + 4; brace = hide(el('path', { class: 'vm-brace', d: 'M' + X0 + ' ' + by + ' q0 14 14 14 H' + (X0 + Lw / 2 - 14) + ' q14 0 14 14 q0 -14 14 -14 H' + (X0 + Lw - 14) + ' q14 0 14 -14' }, L.edges)); y = by + 28; }
    var words8 = (W[r0.d] || r0.d) + ' ' + (ORD[r0.d] ? ORD[r0.d][1] : 'parts') + ' make 1 whole' + (over > 0 ? ', ' + (W[over] || over) + ' left over' : '');
    if (v.whole_name && r0.caption && over <= 0) words8 = (W[r0.d] || r0.d) + ' of ' + r0.caption + ' make ' + v.whole_name;
    if (mode === 'count') { sent = hide(el('text', { class: 'vm-t', x: BW / 2, y: up ? baseY + 36 : y + 22, 'aria-hidden': 'true' }, L.labels, '')); sent._t2 = words8; if (!up) y += 40; }
    else { wholeF = hide(fracText(L.labels, up ? X0 + th + 120 : BW / 2 - 50, up ? baseY - Lw / 2 : y + 30, r0.d, r0.d, { size: 24 })); sent = hide(el('text', { class: 'vm-t lg start', x: up ? X0 + th + 146 : BW / 2 - 24, y: up ? baseY - Lw / 2 + 10 : y + 40, 'aria-hidden': 'true' }, L.labels, '')); sent._t2 = '= 1 whole' + (over > 0 ? ', ' + over + ' left over' : ''); if (!up) y += 66; }
    if (over > 0 && !up) r0.lo = hide(el('text', { class: 'vm-t sm mut', x: X0 + (r0.d + over / 2) * r0.pw, y: r0.y - 8, 'aria-hidden': 'true' }, L.labels, 'left over'));
  }
  H = up ? baseY + (mode === 'count' ? 60 : 30) : y + 10;
  var opening = refEls.concat(texts).concat(rows.map(function (r) { return r.chart.fo; })).concat(mode === 'fraction' ? rows.map(function (r) { return r.nums[0]; }) : []).concat(dots);
  if (P.hidden) opening.forEach(hide);
  function layRow(r) {
    if (r.done) return Promise.resolve(); r.done = true;
    var ch = Promise.resolve(), start = r.i === 0 ? laid : 1;
    if (mode === 'count') ch = ch.then(function () { return M.countBadge(r.nums.slice(0, start), { keep: true }); });
    else for (var q = 1; q < start; q++) (function (q) { ch = ch.then(function () { return writeFrac(r.nums[q]); }); })(q);
    for (var j = start; j < r.n; j++) (function (j) { ch = ch.then(function () { M.beatMark('lay', 'copy ' + j); return r.chart.interact('repeat', { row: 0, upto: j + 1 }); })
      .then(function () { show(r.cp[j]); return mode === 'count' ? M.countBadge([r.nums[j]], { keep: true }) : writeFrac(r.nums[j]); }); })(j);
    return ch.then(function () { return r.lo ? M.bringIn(r.lo) : null; });
  }
  function rowAt(key) { var s = String(key); return rows.filter(function (r) { return r.id === s || '#' + r.i === s; })[0] || null; }
  var right = dots.filter(function (g) { return g._at === 0 || g._at === d0; }).map(function (g) { return g._key; });
  var pairs8 = dots.length ? mo8EndPairs(v) : [], anyPair = v.ends_right != null && v.ends_right !== 'start'; if (dots.length) svg.setAttribute('data-mo8-ends', pairs8.map(function (p) { return p.join('|'); }).join(' ') + ';' + d0);
  function rightFor(picked) { if (!anyPair) return right; var best = pairs8[0] || [], bn = -1; pairs8.forEach(function (p) { var n = p.filter(function (x) { return picked.indexOf(x) >= 0; }).length; if (n > bn) { bn = n; best = p; } }); return best; }
  return { vb: [BW, H], base: opening, retryAt: dots.length ? 'judge' : 'lay', pairs: pairs8, answer: function () { return multi ? [rows[rows.length - 1].sent] : wholeF ? [wholeF, sent] : [sent]; },
    say: { lay: 'lays the piece end to end, ' + (mode === 'count' ? 'numbering each copy as it lands' : 'naming each landing'), whole: multi ? 'says how many of each make the whole' : 'says it: ' + (sent && sent._t2 ? (mode === 'count' ? sent._t2 : r0.d + '/' + r0.d + ' ' + sent._t2) : ''), judge: dots.length ? 'taps where the whole starts and ends' : 'checks the count' },
    /* KIT.72: the Slider under the picture: set(k) shows k copies laid end to end, each numbered, at once (the chart drawn with k laid) */
    slide: multi ? null : { min: 1, max: r0.cp.length, step: 1, start: laid, set: function (n) { n = Math.max(1, Math.min(r0.cp.length, Math.round(+n || 1)));
      r0.chart.update({ values: { rows: [{ d: r0.d, count: r0.cp.length, laid: n, look: r0.look }] } }); r0.cp.forEach(function (g, i) { if (i < n) show(g); else hide(g); });
      if (mode === 'count') r0.nums.forEach(function (nm, i) { if (i < n) show(nm); else hide(nm); }); if (r0.lo) hide(r0.lo); svg.setAttribute('data-slide', String(n)); return n; } },
    canPlay: function (kind, key) { return kind === 'lay' && !!rowAt(key); }, shape: function (kind, key) { var r = kind === 'lay' ? rowAt(key) : null; if (!r) return Promise.reject(new Error(kind + ':' + key + ' names no row (' + rows.map(function (q) { return 'lay:' + q.id; }).join(', ') + ')')); return layRow(r); },
    pickEls: function (key) { var g = dots.filter(function (x) { return x._key === String(key); })[0] || null; if (!g) rows.forEach(function (r) { r.cp.forEach(function (x) { if (x._key === String(key)) g = x; }); }); return g ? [g, g._edges] : []; },
    steps: {
      open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      lay: function () { return rows.reduce(function (ch, r) { return ch.then(function () { return layRow(r); }); }, Promise.resolve()); },
      whole: function () {
        if (multi) return rows.reduce(function (ch, r) { return ch.then(function () { show(r.sent); return M.typeIn(r.sent, r.sentT); }); }, Promise.resolve());
        return M.draw(brace).then(function () { return wholeF ? writeFrac(wholeF) : null; }).then(function () { show(sent); return M.typeIn(sent, sent._t2); }); },
      judge: function () { if (dots.length) { var pk = chosen(ctx, rightFor([])), rr = rightFor(pk); return judgeAll(ctx, dots, rr, chosen(ctx, rr)); } var all = []; rows.forEach(function (r) { r.cp.forEach(function (c) { if (!c.hasAttribute('data-over') && !c.hasAttribute('data-extra')) all.push(c); }); }); return judgeAll(ctx, all, all.map(function (c) { return c._key; }), chosen(ctx, all.map(function (c) { return c._key; }))); } } };
}
/* one loose fraction-kit piece drawn by Content Canvas (1 Dec 2026, the fallbacks round): 1/d of a bar Wb long and hb tall (its top left at x, y), or of a circle of
   radius r (a sector, its point at x, y, its middle turned `turn` degrees clockwise from the top: 0 stands it upright). In a <g> the caller moves or clones (a laid copy
   is a clone of the Canvas piece); g._fo is its frame, g._d its outline in board units (for a pad or a clip). units: the whole's sections, drawn inside it. */
function ccPiece(layer, circ, d, x, y, Wb, hb, r, turn, units) {
  var un = units && units % d === 0 && units / d > 1 && units <= 12 ? units / d : 0, row = function (o) { if (un) { o.pieces = range(un).map(function () { return units; }); } else o.pieces = [d]; return o; };   /* units (23 Nov): the piece in the whole's unit sections */
  var g = el('g', { class: 'vm-ccpiece' }, layer), a0 = (turn || 0) - 180 / d, h;
  if (circ) { var T = Math.max(20, Math.round(2 * r)), inner = el('g', { transform: 'rotate(' + a0.toFixed(3) + ' ' + x + ' ' + y + ')' }, g);
    h = ccMount(inner, x - T / 2 - 8, y - T / 2 - 8, T + 16, T + 16, T + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [row({ shape: 'circle' })], rowHeight: T, gap: 0, shaded: range(un || 1).map(Number) } });
    g._d = sectorD(x, y, r, -90 + a0, -90 + a0 + 360 / d); }
  else { var k = Wb / 400, Tb = Math.max(20, Math.round(hb / k));
    h = ccMount(g, x - 8 * k, y - 8 * k, 416 * k, 416, Tb + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [row({})], rowHeight: Tb, gap: 0, shaded: range(un || 1).map(Number) } });
    g._d = rectD(x, y, Wb / d, hb); }
  g._fo = h.fo; g._h = h; return g;
}
/* the empty whole (fill and tray) on Content Canvas: a chart row standing uncut, its unit divisions (DU sections, up to 12) dashed; more sections than a row holds: plain */
function ccWhole(layer, circ, DU, cx, cy, r, X0, y, Wb, hb) {
  var n = DU >= 2 && DU <= 12 ? DU : 1;
  if (circ) { var T = Math.round(2 * r); return ccMount(layer, cx - T / 2 - 8, cy - T / 2 - 8, T + 16, T + 16, T + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [{ shape: 'circle', d: n }], uncut: [0], rowHeight: T, gap: 0 } }); }
  var k = Wb / 400, Tb = Math.round(hb / k); return ccMount(layer, X0 - 8 * k, y - 8 * k, 416 * k, 416, Tb + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [{ d: n }], uncut: [0], rowHeight: Tb, gap: 0 } });
}
function ccWholeEl(h) { return h.host.querySelector('[data-cc-part=uncut]'); }
/* a laid copy: a clone of the Canvas piece, in the picked look, on the lay layer */
function ccCopy(pc, layer) { var mv = el('g', { class: 'vm-lay', 'data-lay-focus': '' }, layer); mv.appendChild(pc.g.cloneNode(true)); return mv; }
function mo8FillCC(svg, v, P, ctx) {
  if (Array.isArray(v.tray)) return mo8TrayCC(svg, v, P, ctx);
  if (!Array.isArray(v.heaps)) v = MO8_FILL;
  svg.setAttribute('data-material', 'plain');
  var L = layers(svg), circ = v.whole === 'circle', HS = v.heaps.map(function (h, i) { return { i: i, lab: h.label != null && String(h.label) !== '' ? String(h.label) : '#' + i, ps: h.pieces.slice(), f: mo8FillOf(h.pieces) }; });
  var n = HS.length, cw = (BW - 20) / Math.max(1, Math.min(n, 4)), dmin = Math.min.apply(null, HS.map(function (h) { return Math.min.apply(null, h.ps); }));
  var Wb = Math.min(400, (cw - 16) * dmin), hb = 44, r = Math.min(76, (cw - 16) / 2), y = 20, cx = BW / 2, cy, X0 = (BW - Wb) / 2, yW = y;
  var DU = HS.reduce(function (l, h) { return h.ps.reduce(function (m, d) { return m / mo8Gcd(m, d) * d; }, l); }, 1);
  if (circ) { cy = y + r; y += 2 * r; } else y += hb;
  var whole = ccWhole(L.base, circ, DU, cx, cy, r, X0, yW, Wb, hb); whole.fo.setAttribute('data-units', String(DU));
  var verY = y + 34, vt = HS.map(function () { return hide(el('text', { class: 'vm-t', x: BW / 2, y: verY, 'aria-hidden': 'true' }, L.labels, '')); }); y = verY + 26;
  var cols = Math.min(n, 4), rowsN = Math.ceil(n / cols), taps = [], items = [], texts = [], layL = el('g', {}, L.edges);
  for (var rr = 0; rr < rowsN; rr++) {
    var row = HS.slice(rr * cols, (rr + 1) * cols), top = y, rowH = 0;
    row.forEach(function (h, k) {
      var hx = BW / 2 + (k - (row.length - 1) / 2) * cw, x0 = hx - cw / 2 + 8, xr = hx + cw / 2 - 8, px = x0, py = top + 6, lineH = 0; h.cx = hx; h.pcs = [];
      h.ps.forEach(function (d) {
        var w = circ ? (d === 2 ? 2 * r : 2 * r * Math.sin(Math.PI / d)) : Wb / d, hh = circ ? r : hb;
        if (px + w > xr + 0.5 && px > x0) { px = x0; py += lineH + 6; lineH = 0; }
        var g, c; if (circ) { var ax = px + w / 2, ay = py + hh; g = ccPiece(L.pieces, true, d, ax, ay, 0, 0, r, 0, DU); c = [ax, ay]; } else { g = ccPiece(L.pieces, false, d, px, py, Wb, hb, 0, 0, DU); c = [px + w / 2, py + hh / 2]; }
        h.pcs.push({ g: g, D: g._d, c: c, d: d, w: w }); items.push(g); px += w + 6; lineH = Math.max(lineH, hh);
      });
      h.top = top; h.h = py + lineH - top + 6; rowH = Math.max(rowH, h.h);
    });
    row.forEach(function (h) {
      var bx = [h.cx - cw / 2 + 3, top - 2, cw - 6, rowH + 8], cell = el('rect', { class: 'vm-group', x: bx[0], y: bx[1], width: bx[2], height: bx[3], rx: 10 }, L.base); h.cell = cell; items.push(cell);
      var labT = h.lab.charAt(0) !== '#' ? el('text', { class: 'vm-t', x: h.cx, y: top + rowH + 32, 'aria-hidden': 'true', 'data-label-kind': 'heap-label' }, L.labels, h.lab) : null; if (labT) texts.push(labT); h.labT = labT;
      if (h.lab.charAt(0) === '#') return;
      var cg = el('g', {}, L.pieces), ce = el('g', { class: 'vm-pg' }, L.edges), hit = el('rect', { class: 'vm-hit-box vm-group-hit', x: bx[0], y: bx[1], width: bx[2], height: bx[3], rx: 10, tabindex: 0, 'data-ti': '0', role: 'button', 'data-key': h.lab, 'aria-label': 'Heap ' + h.lab, 'aria-pressed': String(ctx.picks.has(h.lab)) }, L.labels);
      el('rect', { class: 'vm-pe', x: bx[0], y: bx[1], width: bx[2], height: bx[3], rx: 10, style: 'opacity:0' }, ce);
      h.pcs.forEach(function (pc) { cg.appendChild(pc.g); }); cg.appendChild(cell);
      cg._edges = ce; cg._key = h.lab; cg._path = hit; cg._labEl = labT; cg._mark = el('text', { class: 'vm-mark', x: h.cx + 22, y: top + rowH + 32, 'aria-hidden': 'true' }, ce, '✕'); h.g = cg;
      function paint() { var on = ctx.picks.has(h.lab); hit.setAttribute('aria-pressed', String(on)); if (on) cell.setAttribute('data-picked', ''); else cell.removeAttribute('data-picked'); }
      function tog() { var on = ctx.picks.has(h.lab); if (on) ctx.picks.delete(h.lab); else ctx.picks.add(h.lab); paint(); M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); }
      hit.addEventListener('click', tog); hit.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }); paint(); taps.push(cg);
    });
    y = top + rowH + 52;
  }
  var H = Math.round(y), shown = null;
  function verdict(h) { var f = h.f, nO = f.over.length; return (h.lab.charAt(0) !== '#' ? h.lab + ': ' : '') + (f.full ? 'fills it exactly' : 'leaves a gap') + (nO ? ', ' + (W[nO] || nO) + ' left over' : ''); }
  function tryHeap(h) {
    if (h.done) return Promise.resolve(); h.done = true; M.beatMark('try', h);
    var lays = [], nums = [], ch = Promise.resolve();
    var others = []; HS.forEach(function (q) { if (q === h) return; others = others.concat(q.g ? [q.g, q.g._edges] : q.pcs.map(function (pc) { return pc.g; }).concat([q.cell]), q.labT ? [q.labT] : []); });
    var was = shown, unrest = function () { return Promise.resolve(); }; shown = null; roleOn(h.labT, true);
    var pre = Promise.all([restOthers(others, 'recede').then(function (f) { unrest = f; }), was && was !== vt[h.i] ? M.leave([was]) : null]);
    ch = pre.then(function () { return M.copies(h.f.fit, function (ft, k) { return Promise.resolve().then(function () {
      var pc = h.pcs[ft.i], mv = ccCopy(pc, layL), to, ang = 0, tc;
      if (circ) { var mid = -90 + (ft.from + ft.u / 2) * 360 / h.f.D; to = [cx - pc.c[0], cy - pc.c[1]]; ang = mid + 90; tc = [cx + 0.6 * r * Math.cos(mid * RAD), cy + 0.6 * r * Math.sin(mid * RAD)]; }
      else { var tx = X0 + (ft.from + ft.u / 2) * Wb / h.f.D, tyy = yW + hb / 2; to = [tx - pc.c[0], tyy - pc.c[1]]; tc = [tx, tyy]; }
      var lay = M.interactions.lay({ layer: layL, el: mv, c: pc.c, to: to, angle: ang, ghost: pc.D }); lays.push({ lay: lay, mv: mv, pc: pc }); pc.g.style.opacity = 0; mv.style.opacity = 1;
      return lay.go().then(function () { var nm = num(L.labels, tc[0], tc[1] + 6, k + 1); nums.push(nm); return M.countBadge([nm], { keep: true }); }); }); }); });
    var t = vt[h.i], txt = verdict(h);
    t.setAttribute('data-fill-verdict', h.f.exact ? 'exact' : h.f.full ? 'over' : 'gap'); t.setAttribute('data-fill', h.ps.join(' '));
    return ch.then(function () { shown = t; show(t); if (M.say) M.say(txt); return M.typeIn(t, txt); })
      .then(function () { return M.wait(M.beat(t)); }).then(function () { return M.leave(nums); })
      .then(function () { return Promise.all(lays.map(function (l) { return l.lay.back(); })); })
      .then(function () { lays.forEach(function (l) { l.pc.g.style.opacity = 1; if (l.mv.parentNode) l.mv.parentNode.removeChild(l.mv); l.lay.remove(); }); nums.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); });
        roleOn(h.labT, false); fitWords(svg);   /* the words fitted again once the copies have gone (a Canvas copy's frame crossed the verdict's line) */
        if (!h.g) return unrest(); h.g._edges.setAttribute('data-tone', h.f.exact ? 'correct' : 'negative'); h.g._edges.firstChild.style.opacity = 1; hide(h.g._mark); return Promise.all([unrest(), h.f.exact ? null : M.fadeIn([h.g._mark])]); });
  }
  function hAt(k) { for (var i = 0; i < HS.length; i++) if (HS[i].lab === String(k)) return HS[i]; return null; }
  var right = HS.filter(function (h) { return h.g && h.f.exact; }).map(function (h) { return h.lab; }), opening = [whole.fo].concat(items).concat(texts);
  if (P.hidden) opening.forEach(hide);
  var all = function () { return HS.reduce(function (c, h) { return c.then(function () { return tryHeap(h); }); }, Promise.resolve()); };
  return { vb: [BW, H], base: opening, retryAt: 'judge', answer: function () { var h = HS.filter(function (q) { return right.indexOf(q.lab) >= 0; })[0]; return h && h.labT ? [h.labT] : shown ? [shown] : []; },
    fills: HS.map(function (h) { return { id: h.lab, exact: h.f.exact, full: h.f.full, over: h.f.over.length }; }),
    canPlay: function (kind, key) { return (kind === 'try' || kind === 'lay') && !!hAt(key); }, shape: function (kind, key) { var h = hAt(key); if (!h || (kind !== 'try' && kind !== 'lay')) return Promise.reject(new Error(kind + ':' + key + ' names no heap (' + HS.map(function (q) { return 'try:' + q.lab; }).join(', ') + ')')); return tryHeap(h); },
    pickEls: function (k) { var g = taps.filter(function (x) { return x._key === String(k); })[0]; return g ? [g, g._edges] : []; },
    say: { try: 'lays each heap into the whole: it fills it exactly, leaves a gap, or has pieces left over', judge: 'taps the heap' + (right.length === 1 ? '' : 's') + ' that fill the whole exactly' },
    steps: { open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); }, try: all, lay: all, whole: function () {   /* a heap that fills the whole exactly: the whole's outline turns green, Content Canvas's judge */
        var hx = HS.filter(function (h) { return vt[h.i] === shown && h.f.exact; })[0], we = ccWholeEl(whole); if (!hx || !we) return Promise.resolve(); whole.fo.setAttribute('data-full', ''); return Promise.resolve(ContentCanvas.judge(we, 'correct', { hold: Promise.resolve(), sound: false })); },
      judge: function () { if (!taps.length) { return Promise.resolve(shown ? M.judge([shown], 'correct', { quiet: ctx.quietRight }) : null).then(function () { return { ok: true }; }); }
        var rh = HS.filter(function (h) { return right.indexOf(h.lab) >= 0 && vt[h.i].textContent; })[0], sw = rh && shown !== vt[rh.i] ? Promise.all([shown ? M.leave([shown]) : null]).then(function () { shown = vt[rh.i]; show(shown); return M.fadeIn([shown]); }) : Promise.resolve();
        return sw.then(function () { return judgeAll(ctx, taps, right, chosen(ctx, right), { choices: true }); }); } } };
}
function mo8TrayCC(svg, v, P, ctx) {
  /* MO-08 fill, tray mode, on Content Canvas: the empty whole (ccWhole), the pieces already in it (a Content Canvas heap row over it) and each tray piece (ccPiece) are
     Content Canvas's; a laid piece is a clone of its Canvas piece, moved by Books' lay; Books keeps the names, the count, the verdict, the pads and Check. Values and ids as mo8Tray. */
  var T = mo8TrayOf(v), circ = v.whole === 'circle', D = T.D, named = v.names !== false;
  svg.setAttribute('data-material', 'plain');
  var SM = +v.slide_max || 0, U1 = T.tray.length ? D / T.tray[0] : 1;
  var L = layers(svg), y = 20, cx = BW / 2, r = 72, Wb = SM && !circ ? Math.min(400, 400 * D / Math.max(D, SM * U1)) : 400, hb = 52, X0 = (BW - 400) / 2, cy;
  if (circ) { cy = y + r; y += 2 * r; } else y += hb;
  var whole = ccWhole(L.base, circ, v.units === false ? 1 : D, cx, cy, r, X0, 20, Wb, hb), items = [whole.fo]; whole.fo.setAttribute('data-units', String(v.units === false ? 1 : D));
  function placeD(from, u) { if (circ) { var a0 = -90 + from * 360 / D, a1 = -90 + (from + u) * 360 / D; return sectorD(cx, cy, r, a0, a1); } return rectD(X0 + from * Wb / D, 20, u * Wb / D, hb); }
  function placeC(from, u) { if (circ) { var mid = (-90 + (from + u / 2) * 360 / D) * RAD; return [cx + 0.62 * r * Math.cos(mid), cy + 0.62 * r * Math.sin(mid)]; } return [X0 + (from + u / 2) * Wb / D, 20 + hb / 2]; }
  function name(parent, c, d, sz) { return fracText(parent, c[0], c[1], 1, d, { size: sz || 15 }); }
  /* the pieces already laid: a heap row of the chart, over the whole */
  if (T.laid.length) { var kl = Wb / 400, Tl = circ ? Math.round(2 * r) : Math.round(hb / kl);
    items.push((circ ? ccMount(L.pieces, cx - Tl / 2 - 8, cy - Tl / 2 - 8, Tl + 16, Tl + 16, Tl + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [{ shape: 'circle', pieces: T.laid }], rowHeight: Tl, gap: 0, shaded: range(T.laid.length).map(Number) } })
      : ccMount(L.pieces, X0 - 8 * kl, 20 - 8 * kl, 416 * kl, 416, Tl + 16, { type: 'fraction', variant: 'strip-stack', values: { rows: [{ pieces: T.laid }], rowHeight: Tl, gap: 0, shaded: range(T.laid.length).map(Number) } })).fo); }
  var at = 0; T.laid.forEach(function (d) { var u = D / d; if (named) items.push(name(L.labels, placeC(at, u), d)); at += u; });
  var verY = y + 30, vt = hide(el('text', { class: 'vm-t', x: BW / 2, y: verY, 'aria-hidden': 'true' }, L.labels, '')); y = verY + 22;
  var ct = hide(el('text', { class: 'vm-t sm', x: BW - 10, y: verY, 'aria-hidden': 'true', 'data-count': '' }, L.labels, '')); ct.style.textAnchor = 'end'; var countOn = false;
  var x0 = 8, xr = BW - 8, px = x0 + 6, py = y + 10, lineH = 0, pcs = [], texts = [];
  T.tray.forEach(function (d, i) {
    var w = circ ? (d === 2 ? 2 * r : 2 * r * Math.sin(Math.PI / Math.max(d, 2))) : Wb / d, hh = circ ? r : hb, sw = Math.max(w, 60);
    if (px + sw > xr - 6 + 0.5 && px > x0 + 6) { px = x0 + 6; py += lineH + 10; lineH = 0; }
    var art, c, nc; if (circ) { var ax = px + sw / 2, ay = py + hh; art = ccPiece(L.pieces, true, d, ax, ay, 0, 0, r, 0, v.units === false ? 0 : D); c = [ax, ay]; nc = [ax, ay - 0.62 * r]; } else { art = ccPiece(L.pieces, false, d, px + (sw - w) / 2, py, Wb, hb, 0, 0, v.units === false ? 0 : D); c = [px + sw / 2, py + hh / 2]; nc = c; }
    var bb = [px, py, sw, Math.max(hh, 60)], small = !tap(w, hh), g = partG(L, String(i), 'Piece ' + (i + 1) + ', one ' + (ORD[d] ? ORD[d][0] : 'part'), art._d, small ? [px + sw / 2, py + Math.max(hh, 60) / 2] : nc, ctx, { edges: art._d, pad: small });
    g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); g._mark.setAttribute('x', nc[0]); g._mark.setAttribute('y', nc[1] + (named ? -14 : 7));
    var nm = named ? name(L.labels, nc, d) : null; if (nm) texts.push(nm);
    pcs.push({ i: i, d: d, u: D / d, g: g, art: art, D: art._d, c: c, nm: nm }); items.push(art, g); px += sw + 8; lineH = Math.max(lineH, bb[3]); });
  var trayR = el('rect', { class: 'vm-group', x: x0, y: y, width: xr - x0, height: py + lineH + 10 - y, rx: 12 }, L.base); items.push(trayR);
  var H = Math.round(py + lineH + 24), layL = el('g', {}, L.edges), fill = T.laidU, n = 0, nums = [], shown = false, order = [];
  var dim = function (pc, o) { pc.art.style.opacity = o; pc.g.style.opacity = o === 1 ? '' : o; if (pc.nm) pc.nm.style.opacity = o; };
  function verdict() { return fill === D ? 'fills it exactly' : fill < D ? 'leaves a gap' : 'goes past it'; }
  function layOne(pc, skipOver) {
    if (pc.laid && !v.source) return Promise.resolve(); if (skipOver && fill + pc.u > D) return Promise.resolve(); if (!v.source) pc.laid = true; order.push(pc.d); M.beatMark('lay', 'the whole');
    var from = fill; fill += pc.u; var mv = el('g', { class: 'vm-lay' }, layL), to, ang = 0, tc = placeC(from, pc.u);
    if (from + pc.u > D + 1e-9) {   /* KIT.99: a piece that would go past the whole lies where it would, sticking out past its end (bar), or waits beside it (circle) */
      var inner = el('g', {}, mv); inner.appendChild(pc.art.cloneNode(true));
      var pb = mv.getBBox(), pcC = [pb.x + pb.width / 2, pb.y + pb.height / 2], wb = circ ? [cx - r, cy - r, cx + r, cy + r] : [X0, 20, X0 + Wb, 20 + hb];
      var spot = !circ && M.misfitOnto !== false ? tc : freeSpot(wb, pb.width, pb.height, circ ? [cx + r, cy] : [X0 + Wb + 1, 20 + hb / 2], textBoxes(L.labels).concat([[x0, y, xr, H]]), BW, H);
      if (!circ && M.misfitOnto !== false) mv.setAttribute('data-misfit', 'onto-pending');
      return misfitLay(layL, mv, inner, pcC, spot).then(function () { if (!v.source) dim(pc, 0.35); if (build) pc.over = true; }); }
    mv.appendChild(pc.art.cloneNode(true));
    if (circ) { var mid = -90 + (from + pc.u / 2) * 360 / D; to = [cx - pc.c[0], cy - pc.c[1]]; ang = mid + 90; } else { var tx = X0 + from * Wb / D + pc.u * Wb / D / 2; to = [tx - pc.c[0], 20 + hb / 2 - pc.c[1]]; }
    var lay = M.interactions.lay({ layer: layL, el: mv, c: pc.c, to: to, angle: ang }); mv.style.opacity = 1;
    pc.mv = mv; pc.from = from;
    return lay.go().then(function () { if (!v.source) dim(pc, 0.35); var nm = num(L.labels, tc[0], tc[1] + 6, ++n); nums.push(nm); pc.num = nm; return M.countBadge([nm], { keep: true }); });
  }
  function say() { fitWords(svg); var txt = verdict(); vt.setAttribute('data-fill-verdict', fill === D ? 'exact' : fill < D ? 'gap' : 'over'); vt.setAttribute('data-fill', T.laid.concat(order).join(' '));
    return (shown ? M.leave([vt]) : Promise.resolve()).then(function () { shown = true; show(vt); if (M.say) M.say(txt); return M.typeIn(vt, txt); }).then(function () { if (countOn) { ct.textContent = countTxt(); ct.setAttribute('data-count', String(inWhole())); } }); }
  function inWhole() { return T.laid.length + pcs.filter(function (p) { return p.laid && !p.over; }).length; }
  function countTxt() { return 'pieces: ' + inWhole() + (+v.pieces ? ' of ' + (+v.pieces) : ''); }
  var build = v.units === false, tried = [];
  function unOver() { pcs.forEach(function (p) { if (p.over) { p.over = false; p.laid = false; fill -= p.u; order.splice(order.lastIndexOf(p.d), 1); dim(p, 1); } }); }
  function backOne(pc) {
    if (!pc || !pc.laid || pc.over || circ) return Promise.resolve();
    var u = pc.u, at0 = pc.from, dx = -u * Wb / D;
    return M.leave([pc.mv].concat(pc.num ? [pc.num] : [])).then(function () {
      if (pc.mv.parentNode) pc.mv.parentNode.removeChild(pc.mv); if (pc.num && pc.num.parentNode) pc.num.parentNode.removeChild(pc.num);
      nums = nums.filter(function (x) { return x !== pc.num; }); pc.laid = false; pc.mv = null; pc.num = null; fill -= u; order.splice(order.lastIndexOf(pc.d), 1); dim(pc, 1);
      var moved = pcs.filter(function (p) { return p.laid && !p.over && p.from > at0; });
      moved.forEach(function (p) { p.from -= u; p.shift = (p.shift || 0) + dx; p.mv.style.translate = p.shift.toFixed(2) + 'px 0px'; if (p.num) p.num.setAttribute('x', String(+p.num.getAttribute('x') + dx)); });
      n = 0; pcs.filter(function (p) { return p.laid && !p.over && p.num; }).sort(function (a, b) { return a.from - b.from; }).forEach(function (p) { p.num.textContent = String(++n); });
    }); }
  function seq(list, skip) { return M.copies(list, function (pc) { return layOne(pc, skip); }).then(say); }
  function picks() { return Array.from(ctx.picks).map(String).filter(function (k) { return /^\d+$/.test(k) && +k < pcs.length; }); }
  var opening = items.concat(texts); if (P.hidden) opening.forEach(hide);
  /* KIT.72: the Slider fills the whole with copies of the first tray piece, at once: each a clone of that Canvas piece where it lies */
  var slideG = el('g', { class: 'vm-slide' }, L.edges);
  var slide = SM && pcs.length ? { min: 1, max: SM, step: 1, start: 1, set: function (kk) { kk = Math.max(1, Math.min(SM, Math.round(+kk || 1))); slideG.innerHTML = '';
      for (var i = 0; i < kk; i++) { var from = T.laidU + i * U1, over = from + U1 > D + 1e-9, c = placeC(from, U1), p0 = pcs[0], g = el('g', {}, slideG);
        if (circ) { var mid = -90 + (from + U1 / 2) * 360 / D; ccPiece(g, true, p0.d, cx, cy, 0, 0, r, mid + 90); } else ccPiece(g, false, p0.d, X0 + from * Wb / D, 20, Wb, hb, 0, 0);
        if (over) { g.setAttribute('data-over', ''); g.style.opacity = 0.45;
          if (circ) { var md = (-90 + (from + U1 / 2) * 360 / D) * RAD, ox = Math.cos(md) * r * 0.55, oy = Math.sin(md) * r * 0.55; g.style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px)'; c = [c[0] + ox, c[1] + oy]; } }
        show(num(slideG, c[0], c[1] + 6, i + 1)); }
      svg.setAttribute('data-slide', String(kk)); return kk; } } : null;
  return { vb: [BW, H], base: opening, retryAt: 'judge', slide: slide, shapeKinds: ['take', 'back'], fills: { D: D, room: T.room, sets: T.sets.length, right: T.right([]) },
    answer: function () { return shown ? [vt] : T.right(picks()).map(function (k) { return pcs[+k].g; }); },
    canPlay: function (kind, key) { key = String(key); return ((kind === 'try' || kind === 'lay' || kind === 'back' || kind === 'take') && /^\d+$/.test(key) && !!pcs[+key]) || (kind === 'try' && key === 'all'); },
    shape: function (kind, key) { key = String(key);
      if ((kind === 'try' || kind === 'lay') && /^\d+$/.test(key) && pcs[+key]) { if (kind === 'try' && !pcs[+key].laid) tried.push(pcs[+key]); return layOne(pcs[+key], false).then(say).then(function () { if (build && pcs.some(function (p) { return p.over; })) { unOver(); return say(); } }); }
      if ((kind === 'back' || kind === 'take') && /^\d+$/.test(key) && pcs[+key]) return backOne(pcs[+key]).then(say);
      if (kind === 'try' && key === 'all') return seq(pcs, true);
      return Promise.reject(new Error(kind + ':' + key + ': the tray plays try:<piece> (' + pcs.map(function (p) { return 'try:' + p.i; }).join(', ') + '), try, try:all or back:<piece>')); },
    pickEls: function (k) { var p = pcs[+k]; return p && /^\d+$/.test(String(k)) ? [p.g, p.g._edges] : []; },
    say: { try: 'lays the pieces into the whole, one after another, numbering each: it fills it exactly, leaves a gap, or goes past it', judge: 'taps the pieces' },
    steps: { open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      try: function () { return seq(T.lays(picks()).map(function (i) { return pcs[i]; }), false); }, lay: function () { return seq(T.lays(picks()).map(function (i) { return pcs[i]; }), false); },
      whole: function () { var we = ccWholeEl(whole); if (fill !== D || !we) return Promise.resolve(); whole.fo.setAttribute('data-full', ''); if (whole.fo.parentNode) whole.fo.parentNode.appendChild(whole.fo); return Promise.resolve(ContentCanvas.judge(we, 'correct', { hold: Promise.resolve(), sound: false })); },
      count: function () { countOn = true; var t = countTxt(); ct.setAttribute('data-count', String(inWhole())); if (M.shown(ct) && ct.textContent === t) return Promise.resolve(); ct.textContent = ''; show(ct); return M.typeIn(ct, t); },
      split: function () { var ks = picks().map(function (k) { return pcs[+k]; }).filter(function (p) { return p && !p.laid; }), tg;
        if (!ks.length) { var on = pcs.filter(function (p) { return p.laid && !p.over; }); if (!on.length) return Promise.resolve();
          tg = on.reduce(function (a, p) { return p.u > a.u || (p.u === a.u && p.from > a.from) ? p : a; });
          var free = pcs.filter(function (p) { return !p.laid && p.u < tg.u && tg.u % p.u === 0; }).sort(function (a, b) { return a.u - b.u; });
          if (!free.length) return Promise.resolve(); var sm = free.filter(function (p) { return p.u === free[0].u; }); if (sm.length * sm[0].u < tg.u) return Promise.resolve(); ks = sm.slice(0, tg.u / sm[0].u); }
        else { var u = ks.reduce(function (a, p) { return a + p.u; }, 0); tg = pcs.filter(function (p) { return p.laid && !p.over && p.u === u; }).sort(function (a, b) { return b.from - a.from; })[0]; }
        return (tg ? backOne(tg) : Promise.resolve()).then(function () { return seq(ks, false); }); },
      untry: function () { var back = tried.splice(0).reverse().filter(function (p) { return p.laid && !p.over; }); if (!back.length) return Promise.resolve();
        return back.reduce(function (ch, p) { return ch.then(function () { return backOne(p); }); }, Promise.resolve()).then(say); },
      judge: function () { var rr = T.right(picks()); return judgeAll(ctx, pcs.map(function (p) { return p.g; }), rr, chosen(ctx, rr)); } } };
}

CC['MO-08'] = function (svg, v, P, ctx) {
  if (Array.isArray(v.candidates)) return mo8TryCC(svg, v, P, ctx);
  if (Array.isArray(v.tray) || Array.isArray(v.heaps)) return mo8FillCC(svg, v, P, ctx);
  return ['label', 'laid', 'dir', 'whole_ref', 'rows', 'ends', 'look', 'caption', 'whole_name', 'slide_max'].some(function (key) { return v[key] != null; }) ? mo8LayCC(svg, v, P, ctx) : mo8BaseCC(svg, v, P, ctx);
};
CC['MO-08'].when = mo8Canvas;
CC['MO-08:fill'] = function (svg, v, P, ctx) { return mo8FillCC(svg, v, P, ctx); };
CC['MO-08:candidates'] = function (svg, v, P, ctx) { return mo8TryCC(svg, v, P, ctx); };   /* the widget's match layout routes here */   /* the widget's fill layout routes here (heaps, or a tray) */

/* MO-10 on Content Canvas (12 Nov; plan step 3; widened 1 Dec 2026 and finished the same day, closing plan step C: every value the kit allows).
   One whole is ccMo10Whole: a plain circle or bar is Content Canvas's fraction · circle or · bar (its own slice and shade); every other whole is its
   fraction · shape, drawn from Books' own geometry (mo10Geo: a ring, a grid, a diagrid, a trigrid, a polygon, tiles, unequal cuts, cuts in stages),
   with a piece lifted out (out; back is the shape's back), decor over the parts, and the shaded parts gathered into an outline beside it (gather is
   the shape's gather). Either way the whole takes its food's own colour (values.hue: pizza, dhokla, roti, chapati and barfi gold, chocolate, chikki
   and cake cocoa, an apple red with its dip, stalk and leaf), tint groups (values.hues) and names inside parts (values.names). The cut is Books'
   tool along the component's score lines (ccCut), level by level; the numerals, the counts, the written fractions, the group swatches, the picks'
   rings, the tap pads and the equal-parts check's laid copy stay Books' own, placed on the same geometry. A row of wholes (wholes, MO-10.1) is one
   component a whole (CC['MO-10:row']). */
var MO10_CC_SAMPLE = ['paper', 'pizza', 'chocolate'];   /* the materials Content Canvas draws as its own sample on a fraction circle or bar (canvas.js MATERIAL_SAMPLES; card is a sheet's) */
var MO10_CC_HUE = { plain: '', paper: '', pizza: 'gold', dhokla: 'gold', roti: 'gold', chapati: 'gold', barfi: 'gold', chocolate: 'cocoa', chikki: 'cocoa', cake: 'cocoa', apple: 'apple' };
function mo10Mat(v) { var kind = v.whole || 'circle'; return v.material || (Array.isArray(v.groups) || ['circle', 'bar', 'grid'].indexOf(kind) < 0 ? 'plain' : kind === 'circle' ? 'pizza' : 'chocolate'); }   // as Books' old MO-10 scene picks it
function mo10Canvas(v) { return !!v; }   /* every value the kit allows draws on Content Canvas (1 Dec 2026) */
/* one whole on Content Canvas: the same API as mo10Whole (Books' own MO-10 scene, deleted 3 Dec 2026). o: {tool, mat, fpos, cpos, slots, gather, numOut, kp, tapParts, small, wholeName, vpos, hidden} */
function ccMo10Whole(svg, L, v, G, ctx, o) {
  var kind = G.kind, N = G.N, kp = o.kp || '', gv = mo10Given(v), multi = G.levels > 1, small = !!o.small, tool = o.tool, mat = v.material || o.mat || 'plain', hue = MO10_CC_HUE[mat] || '';
  var simple = (kind === 'circle' && !Array.isArray(v.angles) && !multi || kind === 'bar' && !Array.isArray(v.at) && !multi) && v.out == null && !o.gather && !(Array.isArray(v.decor) && v.decor.length) && mat !== 'apple', circ = kind === 'circle';
  var groups = mo10Groups(v), rest = mo10Rest(v, groups), printed = !!(gv.cut && gv.shade);
  /* a part asked about always stands out from the rest of its whole (Design, 3 Dec 2026): a group whose colour is the food's own is drawn on a plain
     whole; a plain take is shaded in the kit's grape, never in the food's own tint (a gold part on a gold roti read as unshaded) */
  if (hue && groups.some(function (g) { return g.hue === hue; })) hue = '';
  /* a material Content Canvas has a sample of (paper, pizza, chocolate) is drawn as that sample on a plain circle or bar, in place of its food hue
     (Aswin, Design, 3 Dec 2026: "a simple parameter into the components because we have those materials in Content Canvas"). A sample and a hue
     never mix (Content Canvas: "A whole in its own hue is plain"), and a part's own hue drops the sample from the unshaded parts, so on a sample a
     taken part is shaded in the kit's tint, never toned; a whole whose groups have their own colours keeps the hue. Cake, chapati, roti, chikki,
     dhokla and barfi have no sample in Content Canvas and keep their hue (asked of Content Canvas) */
  var ccMat = simple && o.sample !== false && MO10_CC_SAMPLE.indexOf(mat) >= 0 && !groups.some(function (g) { return g.hue; }) ? mat : '';   /* only a material the values name: a whole left to Books' old default (mo10Mat: a circle is pizza) keeps its hue (a dhokla is never drawn as a pizza) */
  if (ccMat) hue = '';
  var takeHue = groups.length || ccMat ? null : 'grape';
  var taken = v.taken == null ? (groups.length ? [].concat.apply([], groups.map(function (g) { return g.keys; })) : keysOf(1, N)) : keysOf(v.taken, N);
  var labs = mo10Labels(v, N), hasLab = Object.keys(labs).length > 0, hueNow = range(N).map(function () { return null; });
  var printKeys = printed ? taken.slice() : []; groups.forEach(function (g) { if (g.printed || printed) g.keys.forEach(function (x) { if (printKeys.indexOf(x) < 0) printKeys.push(x); }); });
  printKeys.forEach(function (x) { var g = groups.find(function (q) { return q.keys.indexOf(x) >= 0; }); hueNow[+x] = g ? g.hue : takeHue; });
  var key = function (j) { return kp + j; }, mine = function () { return Array.from(ctx.picks).map(String).filter(function (x) { return x.indexOf(kp) === 0 && /^\d+$/.test(x.slice(kp.length)) && +x.slice(kp.length) < N; }).map(function (x) { return x.slice(kp.length); }); }, ids = function (dflt) { var m = mine(); return m.length ? m : dflt; };
  /* the child's taps: on a plain take they shade the part; with printed shading, or tint groups, they pick it (a ring), and take:<g> shades the picks in its tint */
  var pickMode = printed || groups.length > 0, cutLv = 0, busy = Promise.resolve(), R = G.R || 0, cx = G.center[0], cy = G.center[1];
  /* where the shape's drawing reaches: the whole, a lifted piece, the decor round it, the outline it gathers into */
  var outOff = null; if (v.out != null && gv.cut && G.parts[+v.out]) { var pc = G.parts[+v.out], dx0 = pc.c[0] - cx, dy0 = pc.c[1] - cy, l0 = Math.hypot(dx0, dy0) || 1, dd = kind === 'bar' ? 0 : (R ? 0.3 * R : 34); outOff = kind === 'bar' ? [0, G.box.h * 0.55] : [dx0 / l0 * dd, dy0 / l0 * dd]; }
  var decor = [];
  if (mat === 'apple' && circ) { var ar = Math.max(9, (R || 100) * 0.11); decor.push({ at: [50, 50, 100], parts: [{ d: 'M' + (cx - ar) + ' ' + cy + 'a' + ar + ' ' + ar * 0.8 + ' 0 1 0 ' + 2 * ar + ' 0a' + ar + ' ' + ar * 0.8 + ' 0 1 0 ' + (-2 * ar) + ' 0Z', role: 'muted', line: true },
    { d: 'M' + cx + ' ' + cy + 'q' + ar * 0.3 + ' ' + (-ar * 0.9) + ' ' + ar * 0.9 + ' ' + (-ar * 1.5), role: 'body', line: true }, { d: 'M' + (cx + ar * 0.6) + ' ' + (cy - ar * 1.1) + 'q' + ar * 1.6 + ' ' + (-ar * 1.4) + ' ' + ar * 2.6 + ' ' + (-ar * 0.2) + 'q' + (-ar * 1.2) + ' ' + ar * 1.3 + ' ' + (-ar * 2.6) + ' ' + ar * 0.2 + 'Z', role: 'teal' }], whole: true, abs: true }); }
  (Array.isArray(v.decor) ? v.decor : []).forEach(function (dc) {
    var list = dc.icon ? MO10_ICONS[dc.icon] : [{ d: dc.d, role: dc.role || 'ink', line: !!dc.line }]; if (!list) return; if (dc.icon && dc.role) list = list.map(function (x, j) { return j === 0 ? Object.assign({}, x, { role: dc.role }) : x; });
    if (dc.on === 'whole') { var n = Math.max(1, Math.min(8, +dc.n || 3)), bb = G.bbox, rr = Math.max(bb[2] - bb[0], bb[3] - bb[1]) / 2 + 22, sz = 34;
      for (var k = 0; k < n; k++) { var a = (-90 + k * 360 / n) * RAD; decor.push({ at: kind === 'bar' || kind === 'grid' ? [bb[0] + (bb[2] - bb[0]) * (k + 0.5) / n, bb[1] - 22, sz] : [cx + rr * Math.cos(a), cy + rr * Math.sin(a), sz], parts: list, whole: true }); } }
    else { var p = G.parts[+dc.on]; if (!p) return; var s2 = Math.min(36, Math.max(14, p.r * 1.1)), up = labs[dc.on] != null ? s2 * 0.45 : 0; decor.push({ at: [p.c[0], p.c[1] - up, s2], parts: list, on: +dc.on }); } });
  /* a part with a drawing on it is counted in its corner, clear of the drawing (3 Dec 2026: the count sat inside the flower) */
  var decOn = {}; decor.forEach(function (dc) { if (dc.on != null) decOn[dc.on] = 1; });
  var ext = G.bbox.slice(); function grow(b) { ext[0] = Math.min(ext[0], b[0]); ext[1] = Math.min(ext[1], b[1]); ext[2] = Math.max(ext[2], b[2]); ext[3] = Math.max(ext[3], b[3]); }
  if (outOff) grow([G.bbox[0] + outOff[0], G.bbox[1] + outOff[1], G.bbox[2] + outOff[0], G.bbox[3] + outOff[1]]); if (o.gather) grow(o.gather.G.bbox);
  decor.forEach(function (dc) { if (!dc.abs) grow([dc.at[0] - dc.at[2] / 2, dc.at[1] - dc.at[2] / 2, dc.at[0] + dc.at[2] / 2, dc.at[1] + dc.at[2] / 2]); });
  var box = [Math.floor(ext[0] - 8), Math.floor(ext[1] - 8), Math.ceil(ext[2] - ext[0] + 16), Math.ceil(ext[3] - ext[1] + 16)];
  var outNow = outOff ? +v.out : -1, laid = null, gatheredNow = false;
  var vals = function (x) { var b = { numerator: 0, denominator: N, bare: true, hue: hue, hues: hueNow.some(Boolean) ? hueNow.slice() : [], names: hasLab ? range(N).map(function (j) { return labs[j] || ''; }) : [] };
    if (ccMat) b.material = ccMat;
    if (!simple) Object.assign(b, { box: box, contour: G.wholeD, pieces: G.parts.map(function (p) { return p.d; }), lines: G.lines.map(function (c) { return [c.x1, c.y1, c.x2, c.y2, c.lv || 1]; }).concat((G.grooves || []).map(function (c) { return [c.x1, c.y1, c.x2, c.y2, 0]; })),   /* a grid cut by columns or rows keeps its cells printed as grooves */ level: cutLv, at: hasLab ? G.parts.map(function (p) { return [p.lP[0], p.lP[1] + 1]; }) : [],
      out: outNow, outBy: outNow >= 0 ? outOff : [], decor: decor.filter(function (dc) { return dc.whole || cutLv > 0; }).map(function (dc) { return { at: dc.at, parts: dc.parts }; }), slots: laid ? [o.gather.G.wholeD].concat(mo10Ladder() ? o.gather.G.parts.map(function (p) { return p.d; }) : []) : [],   /* MO-10 v22: the gather target is the whole cut into its equal parts, all empty, and the taken parts land in their places (Admin, 3 Dec 2026, G4 Q64: 1 out of 5) */ laid: laid || [], gathered: gatheredNow });
    return Object.assign(b, x || {}); };
  /* a part can be tapped when it is a 44 CSS px target: big enough itself, or (a circle of 7 to 9 parts, a bar of 7 to 12) through a pad */
  var tapOK = o.tapParts !== false && (!kp || o.tapParts), canTap, padR = null, barPad = null;
  if (circ && !Array.isArray(v.angles)) { canTap = 2 * Math.PI * 0.6 * R / N >= 60; if (!canTap && N <= 9 && (!multi || G.equal)) { var rp = Math.max(0.6 * R, (kp ? 27 : 30) / Math.sin(Math.PI / N)); if (rp <= R - 10 || (kp && rp <= R + 15)) padR = rp; } }
  else if (kind === 'bar' && !multi && !Array.isArray(v.at) && G.parts[0] && G.parts[0].box) { var pb0 = G.parts[0].box; canTap = tap(pb0[2], pb0[3]); if (!canTap && pb0[2] >= 30 && pb0[3] >= 44) { var dyP = Math.sqrt(Math.max(0, 3600 - pb0[2] * pb0[2])) / 2; if (dyP <= pb0[3] / 2 - 6) barPad = dyP; } }
  else canTap = !G.parts.some(function (p) { return p.r * 2 < 60 * 0.62; }) && !G.parts.some(function (p) { return p.box ? !tap(p.box[2], p.box[3]) : false; });
  if (!tapOK) { canTap = false; padR = null; barPad = null; }
  var fo, kC = 1;
  if (simple && circ) { kC = R / 82; fo = ccMount(L.base, cx - 88 * kC, cy - 88 * kC, 176 * kC, 176, 176, { type: 'fraction', variant: 'circle', values: vals({ whole: true }) }, onAct); }
  else if (simple) { var Bb = G.box; kC = Bb.w / 400; fo = ccMount(L.base, Bb.x - 6 * kC, Bb.y + Bb.h / 2 - 47 * kC, 412 * kC, 412, 94, { type: 'fraction', variant: 'bar', values: vals({ whole: true }) }, onAct); }
  else { fo = ccMount(L.base, box[0], box[1], box[2], box[2], box[3], { type: 'fraction', variant: 'shape', values: vals({}) }, onAct); fo.fo.style.pointerEvents = 'none'; }   /* its box spans the outline beside it: only its parts take a tap */
  var parted = function () { return simple ? cutLv >= 1 : cutLv >= G.levels; };
  function onAct(d) {
    if (d.interaction !== 'shade' || !parted() || !canTap || pickMode) return; var k2 = key(d.args.part), on = d.args.on === 'on' || (d.args.on === 'toggle' && !ctx.picks.has(k2));
    if (on) ctx.picks.add(k2); else ctx.picks.delete(k2); cellBtns(); if (on && takeHue) tint([d.args.part], takeHue); busy = busy.then(function () { return fo.interact('shade', { part: d.args.part, on: on ? 'on' : 'off' }); });
  }
  var cellOf = function (j) { return fo.host.querySelector('[data-cc-part=cell][data-i="' + j + '"]'); };
  var isOn = function (j) { var c = cellOf(+j); return !!c && (c.dataset.on != null ? c.dataset.on === '1' : c.getAttribute('fill') !== 'var(--cc-surface)'); };
  var shadedSet = function () { return range(N).filter(function (j) { return isOn(j); }).map(Number); };
  var rings = {};
  function ring(j) { var on = ctx.picks.has(key(j)); if (on && !rings[j]) { var pj = G.parts[j], pb = pj.box;   /* a part drawn as a box or a polygon has no path of its own: its outline is built from its box or its corners, never empty (0 x 0) (MO-10 v23; Admin, 3 Dec 2026, G4 Q97) */
      rings[j] = el('path', { d: pj.d || (!mo10Ladder() ? pj.d : pb ? 'M' + pb[0] + ' ' + pb[1] + 'h' + pb[2] + 'v' + pb[3] + 'h' + (-pb[2]) + 'Z' : (pj.poly ? 'M' + pj.poly.map(function (q) { return q[0] + ' ' + q[1]; }).join('L') + 'Z' : '')), class: 'vm-selring vm-selring-trace', 'data-role': 'action', 'aria-hidden': 'true' }, L.edges); rings[j].style.pointerEvents = 'none'; if (+j === outNow) rings[j].setAttribute('transform', 'translate(' + outOff[0] + ' ' + outOff[1] + ')'); }
    else if (!on && rings[j]) { rings[j].remove(); delete rings[j]; }
    var cj = fo.host && fo.host.querySelector('[data-cc-part=cell][data-i="' + j + '"]'); if (cj && mo10Ladder()) cj.style.fill = on ? 'oklch(72% .15 300)' : '';   /* a picked part is coloured, not only outlined: "A tap colours a part" (MO-10 v23; Admin, 3 Dec 2026, G4 Q97) */ }
  function tapPart(j) { if (!parted()) return; var k2 = key(j);
    if (!pickMode) { var on = !ctx.picks.has(k2); if (on) ctx.picks.add(k2); else ctx.picks.delete(k2); cellBtns(); if (on && takeHue) tint([j], takeHue);
      if (!canTap && mo10Ladder()) { redraw(); M.sound(on ? 'select' : 'deselect', 0, { always: true, free: true }); return; }   /* a part tapped by its pad (too thin to tap itself) is drawn shaded at once: the shade interaction is off where the part takes no tap of its own, so the tap counted and nothing showed (MO-10 v23; Admin, 3 Dec 2026, G4 Q97) */
      busy = busy.then(function () { return fo.interact('shade', { part: j, on: on ? 'on' : 'off' }); }); return; }
    if (ctx.picks.has(k2)) ctx.picks.delete(k2); else ctx.picks.add(k2); ring(j); cellBtns(); M.sound(ctx.picks.has(k2) ? 'select' : 'deselect', 0, { always: true, free: true }); }
  var label = function (i) { return (o.wholeName ? o.wholeName + ', piece ' : 'Piece ') + (i + 1) + ' of ' + N; };
  var pads = [];
  if (padR != null || barPad != null) pads = G.parts.map(function (p, j) { var at = padR != null ? [cx + padR * Math.cos(((p.a0 + p.a1) / 2 - 90) * RAD), cy + padR * Math.sin(((p.a0 + p.a1) / 2 - 90) * RAD)] : [p.c[0], p.c[1] + (j % 2 ? barPad : -barPad)];
    var pd = el('circle', { class: 'vm-pad', cx: at[0], cy: at[1], role: 'button', tabindex: 0, 'data-ti': '0', 'data-key': key(j), 'aria-label': label(j) }, L.labels);
    pd.addEventListener('click', function () { tapPart(j); }); pd.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tapPart(j); } }); return pd; });
  function cellBtns() {
    pads.forEach(function (pd, j) { pd.setAttribute('aria-pressed', String(ctx.picks.has(key(j)))); pd.style.pointerEvents = parted() ? '' : 'none'; });
    if (!canTap || !parted()) return; Array.prototype.forEach.call(fo.host.querySelectorAll('[data-cc-part=cell]'), function (c) { var j = +c.dataset.i, k2 = key(j); c.style.pointerEvents = 'auto'; c.setAttribute('role', 'button'); c.setAttribute('data-key', k2); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', label(j)); c.setAttribute('aria-pressed', String(ctx.picks.has(k2)));
      if (c._kb) return; c._kb = 1; if (pickMode) { c.style.cursor = 'pointer'; c.addEventListener('click', function () { tapPart(j); }); }
      c.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (pickMode) tapPart(j); else { c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); } } }); }); }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks).map(String); if (was.length) ctx.mo10Last = was; clear0(); if (!pickMode && parted()) was.forEach(function (k2) { if (k2.indexOf(kp) === 0 && /^\d+$/.test(k2.slice(kp.length))) fo.interact('shade', { part: +k2.slice(kp.length), on: 'off' }); }); Object.keys(rings).forEach(function (j) { ring(+j); }); cellBtns(); };
  function redraw(x) { fo.update({ values: vals(Object.assign({ shadeable: canTap && !pickMode && parted(), shaded: shadedSet() }, x || {})) }); cellBtns(); }
  /* the cut: printed levels at open; then each level not yet cut, Books' tool along the component's score lines */
  function partNow() { if (simple) { if (cutLv >= 1) return; cutLv = 1; fo.host.classList.remove('vm-cc-unscored'); fo.update({ values: vals({ shadeable: canTap && !pickMode, whole: false, parted: false, cuts: [], shaded: printKeys.map(Number) }) }); cellBtns(); } }
  function cutTo(lvl) {
    if (simple) { if (cutLv >= 1) return Promise.resolve(); return ccCut(fo, svg, L, { tool: tool, circle: circ, material: MO10_CONTACT[mat] || mat, done: partNow }); }
    lvl = Math.min(lvl, G.levels); var ch = Promise.resolve();
    for (var l = cutLv + 1; l <= lvl; l++) (function (l) { ch = ch.then(function () { fo.update({ values: vals({ level: l - 1, scored: true, shaded: shadedSet() }) });
      return ccCut(fo, svg, L, { tool: tool, shape: true, material: MO10_CONTACT[mat] || mat, done: function () { cutLv = l; redraw({ scored: false }); } }); }); })(l);
    return ch;
  }
  var cutAll = function () { return cutTo(99); };
  function shadeIds(ks) { return ks.reduce(function (p, j) { return p.then(function () { return fo.interact('shade', { part: +j, on: 'on' }); }); }, busy).then(inkIn); }
  function tint(ks, h) { var ch = false; ks.forEach(function (j) { if (hueNow[+j] !== (h || null)) { hueNow[+j] = h || null; ch = true; } }); if (ch) redraw(); }
  var all = G.parts.map(function (p, i) { return num(L.labels, p.nP[0], p.nP[1], i + 1, small ? 'sm' : ''); }), ins = [], insG = {}, totR = N - 1, counted = [], countedKs = null, restLast = false;
  var inPart = G.parts.map(function (p, i) { return pathIn([p.poly || mo10Ring(p)], +all[i].getAttribute('x'), +all[i].getAttribute('y') - 6); });
  /* a number round the whole steps back where it is (its own small cell), never into a corner of what lies under it, nor about in a triangle; a lifted piece's numbers go with it */
  var ownCell = function (e) { e.setAttribute('data-cell', [+e.getAttribute('x') - 11, +e.getAttribute('y') - 17, 22, 22].join(' ')); };
  all.forEach(function (e, i) { if (!inPart[i] || !G.parts[i].box) ownCell(e); if (i === outNow && outOff) { e.setAttribute('transform', 'translate(' + outOff[0] + ' ' + outOff[1] + ')'); ownCell(e); } });
  var onCls = function (j) { var h = hueNow[+j]; return (isOn(j) ? (h ? 'act on-hue' + (h === 'gold' ? ' mo10-ink' : '') : 'act mo10-ink') : '') + (small ? ' sm' : ''); };
  var gotG = {}, autoG = {}, grp = function (id) { return groups.find(function (g) { return g.id === id; }); };
  /* number: 1 to n in the parts' own order, round the whole (Design, 3 Dec 2026, Hithesh's reference of 6 and 7 Nov, KIT.92); the parts asked about are
     counted apart, inside them, by count */
  var renumberR = function () { all.forEach(function (e, i) { e.textContent = String(i + 1); }); totR = N - 1; return range(N).map(Number); };
  var fr = o.fpos ? hide(fracText(L.labels, o.fpos[0], o.fpos[1], 0, N, { size: o.fpos[2] })) : null, cap = o.cpos ? hide(fracText(L.labels, o.cpos[0], o.cpos[1], 'taken', 'all', { size: 18, cls: 'mut' })) : null;
  var gfr = {}, sw = {}; (groups.length ? groups.map(function (g) { return g.id; }).concat(rest.length && v.writeRest !== false ? ['rest'] : []) : []).forEach(function (id, i) { if (!o.slots || !o.slots[i]) return; var s = o.slots[i], g = grp(id);
    sw[id] = hide(el('rect', { x: s[0] - 62, y: s[1] - 11, width: 22, height: 22, rx: 4, class: id === 'rest' ? 'vm-part mo10-sw' : 'vm-shade mo10-sw', 'aria-hidden': 'true' }, L.labels)); if (g) mo10Hue(sw[id], g.hue);
    gfr[id] = hide(fracText(L.labels, s[0], s[1], 0, N, { size: 26 })); });
  /* the opening: printed levels of cut and printed shading */
  if (gv.cut) { if (simple) partNow(); else { cutLv = Math.min(gv.cut, G.levels); redraw(); } } else if (simple) fo.host.classList.add('vm-cc-unscored');   /* a whole the child cuts opens plain; each score line shows as the knife reaches it */
  if (!simple && gv.cut && printKeys.length) redraw({ shaded: printKeys.map(Number) });
  cellBtns(); Array.from(ctx.picks).forEach(function (x) { x = String(x); if (pickMode && x.indexOf(kp) === 0 && /^\d+$/.test(x.slice(kp.length))) ring(+x.slice(kp.length)); });
  if (o.hidden) hide(fo.fo);
  var verdictEl = null;
  /* check (Books' own laid copy): the smallest part laid on the largest, turned about the centre on a round whole; the verdict computed from the values (KIT.2) */
  function check() {
    var arr = G.parts.map(function (p) { return p.area; }), iS = arr.indexOf(Math.min.apply(null, arr)), iB = arr.indexOf(Math.max.apply(null, arr)), ok = G.equal;
    if (iS === iB) iB = (iS + 1) % N; var ps = G.parts[iS], pbb = G.parts[iB], up = el('g', { class: 'vm-lay' }, L.labels), e = el('g', {}, up); el('path', { d: ps.d, class: 'vm-flap-front' }, e); el('path', { d: ps.d, class: 'vm-pe' }, e);
    var ang = G.rot ? ((pbb.a0 != null ? pbb.a0 : 0) - (ps.a0 != null ? ps.a0 : 0)) : 0, to = G.rot ? [0, 0] : (ps.box && pbb.box ? [pbb.box[0] - ps.box[0], pbb.box[1] - ps.box[1]] : [pbb.c[0] - ps.c[0], pbb.c[1] - ps.c[1]]);
    var st = M.interactions.lay({ layer: up, el: e, c: G.rot ? G.center : ps.c, to: to, angle: ang });
    var vx = o.vpos ? o.vpos[0] : cx, vy = o.vpos ? o.vpos[1] : G.bbox[3] + 30;
    if (!verdictEl) { verdictEl = el('text', { class: 'vm-t mo10-verdict', x: vx, y: vy, 'aria-hidden': 'false' }, L.labels); verdictEl.style.fontSize = fsz(small ? 13 : 15); }
    verdictEl.setAttribute('data-mo10-verdict', ok ? 'equal' : 'unequal'); verdictEl.setAttribute('data-areas', arr.map(function (a) { return a.toFixed(1); }).join(' '));
    return st.go().then(function () { show(verdictEl); return M.typeIn(verdictEl, ok ? 'equal parts' : 'not equal parts'); }).then(function () { return M.wait(M.beat(svg)); }).then(function () { return st.back(); }).then(function () { st.remove(); if (up.parentNode) up.parentNode.removeChild(up); });
  }
  /* the parts asked about on a whole that opens shaded (Design, 3 Dec 2026): each is outlined in turn, a tick each, while the rest of the whole recedes;
     the rest then comes back, the outlines stay until the parts are counted. Before, `take` played nothing there. */
  var asked = [];
  function unpoint() { var l = asked; asked = []; return l.length ? M.leave(l).then(function () { l.forEach(function (e) { e.remove(); }); }) : Promise.resolve(); }
  function pointOut(ks) {
    ks = ks.map(Number); if (!ks.length) return Promise.resolve();
    return unpoint().then(function () {
      var others = range(N).map(Number).filter(function (x) { return ks.indexOf(x) < 0; }).map(cellOf).filter(Boolean);
      asked = ks.map(function (x) { var e = el('path', { d: G.parts[x].d, class: 'mo10-ask', 'aria-hidden': 'true' }, L.edges); if (x === outNow && outOff) e.setAttribute('transform', 'translate(' + outOff[0] + ' ' + outOff[1] + ')'); e.style.opacity = 0; return e; });
      return M.rest(null, others).then(function () { return Promise.all(asked.map(function (e, i) { return M.wait(M.reduced() ? 0 : i * 220).then(function () { M.sound('tick'); return M.bringIn(e); }); })); }).then(function () { return M.wait(M.beat(svg)); }).then(function () { return M.unrest(others); });
    });
  }
  var restNow = function () { return range(N).filter(function (x) { return !groups.some(function (g) { return (gotG[g.id] || g.keys).map(String).indexOf(String(x)) >= 0; }); }); };
  var keysG = function (id) { return id === 'rest' ? restNow() : gotG[id] || (grp(id) || {}).keys || []; };
  function takeG(id, plainTake) { var g = grp(id); if (!g) return Promise.resolve(); if (g.printed || printed) { gotG[id] = g.keys.slice(); return pointOut(g.keys); }
    var mem = ctx.mo10Tapped || (ctx.mo10Tapped = {}), mk = kp + '|' + id, m = ctx.replaying ? [] : mine().filter(function (x) { return !isOn(x); });
    if (!m.length && !plainTake && !ctx.replaying && ctx.mo10Last) { m = ctx.mo10Last.filter(function (x) { return x.indexOf(kp) === 0 && /^\d+$/.test(x.slice(kp.length)) && +x.slice(kp.length) < N; }).map(function (x) { return x.slice(kp.length); }).filter(function (x) { return !isOn(x); }); if (m.length === g.keys.length) ctx.mo10Last = null; }
    if (m.length !== g.keys.length) m = [];
    if (!m.length && mem[mk]) m = mem[mk].filter(function (x) { return !isOn(x); });
    if (m.length && !ctx.replaying) Object.keys(autoG).forEach(function (a) { (gotG[a] || []).forEach(function (x) { if (isOn(x)) fo.interact('shade', { part: +x, on: 'off' }); }); delete gotG[a]; delete autoG[a]; });
    var ks = m.length ? m : g.keys.filter(function (x) { return !isOn(x); }); if (!m.length && plainTake) autoG[id] = 1;
    if (m.length) { mem[mk] = m.slice(); m.forEach(function (x) { ctx.picks.delete(key(x)); ring(+x); }); }
    gotG[id] = m.length ? m.slice() : g.keys.slice(); return cutAll().then(function () { tint(ks, g.hue); return shadeIds(ks); }); }
  function countKeys(ks, store) { unpoint(); countedKs = store ? null : ks.map(Number); var vis = function (e) { return e && e.isConnected && M.shown(e); }, drop = function (e) { if (e.parentNode) e.parentNode.removeChild(e); };
    var olds = counted.concat(counted.map(function (e) { return e._ghost; }).filter(Boolean)), earlier = olds.filter(vis); counted = []; olds.filter(function (e) { return !vis(e); }).forEach(drop); if (earlier.length) M.leave(earlier).then(function () { earlier.forEach(drop); });
    var made = ks.map(function (x, j) { var p = G.parts[+x], dcell = decOn[+x] && p.box ? [p.box[0] + p.box[2] - 25, p.box[1] + 3, 22, 22] : null, at = dcell ? [dcell[0] + 11, dcell[1] + 17] : labs[x] != null ? p.cP : p.inP, e = num(L.labels, at[0], at[1], j + 1, onCls(x)); if (dcell) e.setAttribute('data-cell', dcell.join(' ')); if (+x === outNow && outOff) { e.setAttribute('transform', 'translate(' + outOff[0] + ' ' + outOff[1] + ')'); ownCell(e); } return e; }); ins = made; counted = counted.concat(made);
    /* the whole's numbers stay, faded back (KIT.94: countBadge's recount): only one under the new count's own numeral goes. Before 3 Dec a counted group took
       every number of the whole away but n, so n had nothing to be counted from */
    var under = all.filter(function (a, i) { return i !== totR && M.shown(a) && made.some(function (m) { return Math.hypot(+a.getAttribute('x') - +m.getAttribute('x'), +a.getAttribute('y') - +m.getAttribute('y')) < 10; }); });
    under.forEach(function (a) { a._mo10Gone = true; });
    /* n itself stays, to become the bottom number: where its own part is counted, it stands just above the count */
    var tN = all[totR]; if (tN && M.shown(tN)) made.forEach(function (m) { if (Math.hypot(+tN.getAttribute('x') - +m.getAttribute('x'), +tN.getAttribute('y') - +m.getAttribute('y')) < 10) { tN.setAttribute('y', +tN.getAttribute('y') - 16); m.setAttribute('y', +m.getAttribute('y') + 4); ownCell(tN); ownCell(m); } });
    return (under.length ? M.leave(under) : Promise.resolve()).then(function () { return M.countBadge(made, { keep: true }); }).then(function () { return made; }); }
  var numbered = function () { return all.some(function (a) { return M.shown(a) || a._mo10Gone; }); };
  /* a number standing inside a part reads on the part's colour, whenever the part takes it */
  function inkIn() { all.forEach(function (e, i) { if (inPart[i] && isOn(i) && !e.hasAttribute('data-count-old')) e.setAttribute('class', 'vm-n ' + onCls(i)); }); }
  /* quick: the write's own run of numbers, all in under a second */
  function numberAll(quick) { return cutAll().then(function () { var ord = renumberR(); inkIn(); if (quick === true) { svg._countRun = (svg._countRun || 0) + 1; all.forEach(function (e) { e.setAttribute('data-count-run', String(svg._countRun)); }); return M.stagger(all, function (e) { e.style.opacity = 1; M.sound('tick'); return M.bringIn(e); }).then(function () { return ins.some(seenNum) ? recede() : null; }); } return M.countBadge(ord.map(function (x) { return all[x]; }), { keep: true }); }); }
  /* the whole's numbers step back as the gathered copies are counted beside it (KIT.94) */
  function recede() { unpoint(); var l = all.filter(function (e) { return M.shown(e) && !e._rested; }); l.forEach(function (e) { e.setAttribute('data-count-old', ''); e.classList.add('sm'); }); return Promise.resolve(); }
  var seenNum = function (e) { return !!(e && e.isConnected && M.shown(e)); };
  /* a fraction is never written from nothing (KIT.92, KIT.93): what the steps before have not played, the write plays first, in the same order:
     the cut, the parts shaded, every part numbered, the asked parts counted */
  function ready(shadeFirst) { return cutAll().then(shadeFirst).then(function () { return numbered() ? null : numberAll(true); }); }
  var wroteOnce = false;
  /* MO-10 v23: a bar that gathers below (o.gather.shift): what is written sits under the bar, and under the gathered parts once they are gathered */
  function placeWriting() { var want = o.gather && o.gather.shift && gathered ? o.gather.shift : 0, mv = function (e, a, d) { e.setAttribute(a, +e.getAttribute(a) + d); };
    [fr, cap].concat(Object.keys(gfr).map(function (k) { return gfr[k]; })).forEach(function (g) { if (!g) return; var d = want - (g._dyAt || 0); if (!d) return; g._dyAt = want; g._y += d;
      [g._n, g._d, g._whole].forEach(function (t) { if (t) mv(t, 'y', d); }); if (g._bar) { mv(g._bar, 'y1', d); mv(g._bar, 'y2', d); } });
    Object.keys(sw).forEach(function (k) { var r = sw[k], d = want - (r._dyAt || 0); if (d) { r._dyAt = want; mv(r, 'y', d); } }); }
  function writeTo(frEl, n, lastIns, capEl) { placeWriting(); setFrac(frEl, n, N); var top = lastIns || num(L.labels, G.parts[0].inP[0], G.parts[0].inP[1], n, 'act mo10-ink'), bot = all[totR];
    if (!wroteOnce && !bot._mo10Gone && M.shown(bot)) { wroteOnce = true; return travel(svg, L, [top, bot], frEl).then(function () { return capEl ? writeFrac(capEl) : null; }); }
    wroteOnce = true; var den = frEl._d.textContent; frEl._d.textContent = ''; return travel(svg, L, [top], frEl).then(function () { frEl._d.style.opacity = 1; return M.typeIn(frEl._d, den); }).then(function () { return capEl ? writeFrac(capEl) : null; }); }
  /* gather: copies of the shaded parts glide into the outline drawn beside the whole, in order (turning about the centre on a round whole); Content Canvas's gather */
  var gathered = null;
  function gatherKeys(ks) {
    if (!o.gather || simple) return Promise.resolve(); var T = o.gather.G, dxg = o.gather.dx, free = T.parts.map(function () { return true; }), made = [], ll = [];
    ks.forEach(function (k2) { var p = G.parts[+k2], slot = -1; for (var s = 0; s < T.parts.length; s++) if (free[s] && (G.rot && G.rot.round ? true : String(T.parts[s].typ) === String(p.typ))) { slot = s; break; } if (slot < 0) return; free[slot] = false;
      var ang = 0; if (G.rot) { ang = G.rot.round ? (T.parts[slot].a0 - p.a0) : 0; if (!G.rot.round && G.rot.types) ang = (slot - +k2) * 360 / T.N; }
      if (G.rot) ll.push({ i: +k2, dx: dxg, dy: 0, angle: ang, cx: G.center[0], cy: G.center[1] }); else ll.push({ i: +k2, dx: T.parts[slot].c[0] - p.c[0], dy: T.parts[slot].c[1] - p.c[1], angle: 0, cx: 0, cy: 0 }); made.push({ slot: slot, k: k2 }); });
    laid = ll; redraw(); gathered = made; return fo.interact('gather', {}).then(function () { gatheredNow = true; }); }
  var say = { simplify: 'writes it in its simplest form', take: 'shades ' + taken.length + ' of the ' + N + ' parts', number: 'numbers all ' + N + ' parts', count: 'numbers the ' + taken.length + ' shaded parts', write: 'writes ' + taken.length + '/' + N };
  groups.forEach(function (g) { say['take:' + g.id] = 'shades the ' + (g.label || g.id) + ' parts'; say['count:' + g.id] = 'numbers the ' + g.keys.length + ' ' + (g.label || g.id) + ' parts'; say['write:' + g.id] = 'writes ' + g.keys.length + '/' + N; });
  function judgeKeys(right, picked) {
    var inMark = function (f, j) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; var x, y;
      if (simple && circ) { var am = (-90 + (j + 0.5) * 360 / N) * Math.PI / 180; x = 220 + 0.84 * 82 * Math.cos(am); y = 126 + 0.84 * 82 * Math.sin(am) + 7; }
      else if (simple) { var w = +f.getAttribute('width'); x = +f.getAttribute('x') + w - Math.min(12, w / 2); y = +f.getAttribute('y') + 24; }
      else { var p = G.parts[j], q = circ || kind === 'ring' || kind === 'polygon' ? [p.c[0] + (p.c[0] - cx) * 0.35, p.c[1] + (p.c[1] - cy) * 0.35] : [p.c[0], p.c[1] - Math.min(16, p.r * 0.7)]; x = q[0] + (j === outNow ? outOff[0] : 0); y = q[1] + 7 + (j === outNow ? outOff[1] : 0); }   /* on a grid's cell or a triangle the mark stands above the count's numeral */
      g.setAttribute('x', x); g.setAttribute('y', y); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = (small ? 16 : 20) + 'px'; };
    right = right.map(String); var ok = picked.filter(function (x) { return right.indexOf(x) >= 0; }), bad = picked.filter(function (x) { return right.indexOf(x) < 0; }), miss = right.filter(function (x) { return picked.indexOf(x) < 0; });
    var mark = function (keys, st, op) { return Promise.all(keys.map(function (j) { var f = cellOf(+j); if (!f) return null; var done = ContentCanvas.judge(f, st, Object.assign({ hold: Promise.resolve(), sound: !ctx.quietRight || st !== 'correct' }, op || {})); inMark(f, +j); return done; })); };
    var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')];
    if (ctx.reveal && bad.length && miss.length) jobs.push((pickMode ? Promise.resolve() : shadeIds(miss)).then(function () { return mark(miss, 'correct', { sound: false }); }));
    return Promise.all(jobs).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; }); }
  var wrote = false, isAnyOn = function () { return shadedSet().length > 0; };
  function writeNow() { var n = gathered ? gathered.length : groups.length ? shadedSet().length : ((!restLast && ins.length) || ids(taken).length);
      if (restLast) { placeWriting(); setFrac(fr, n, N); wroteOnce = true; return writeFrac(fr).then(function () { return cap ? writeFrac(cap) : null; }); } return writeTo(fr, n, ins[n - 1], cap); }
  var steps = {
    open: function () { return o.hidden ? M.bringIn(fo.fo) : Promise.resolve(); },
    cut: cutAll,
    check: function () { return cutAll().then(check); },
    take: function () { if (groups.length) return groups.reduce(function (ch, g) { return ch.then(function () { return takeG(g.id, true); }); }, Promise.resolve()); if (printed) return pointOut(taken);
      return cutAll().then(function () { var m = mine(); if (takeHue) tint(m.length ? m : taken, takeHue); return m.length ? busy.then(function () { return shadeIds(m.filter(function (j) { return !isOn(j); })); }) : shadeIds(taken.filter(function (j) { return !isOn(j); })).then(function () { taken.forEach(function (j) { ctx.picks.add(key(j)); }); cellBtns(); }); }); },
    back: function () { if (outNow < 0) return Promise.resolve(); var j = outNow; return fo.interact('back', {}).then(function () { outNow = -1; if (rings[j]) rings[j].removeAttribute('transform'); all[j].removeAttribute('transform'); counted.forEach(function (e) { e.removeAttribute('transform'); }); }); },
    gather: function () { var ks = shadedSet().map(String); if (!ks.length) ks = ids(taken); return gatherKeys(ks); },
    number: function () { return numberAll(); },
    count: function () { restLast = false; if (gathered) { recede(); ins = gathered.map(function (gk, j) { var p = o.gather.G.parts[gk.slot]; return num(L.labels, p.inP[0], p.inP[1], j + 1, 'act mo10-ink' + (small ? ' sm' : '')); }); return M.countBadge(ins, { keep: true }); }
      var ks = groups.length && !mine().length ? shadedSet() : ids(taken); if (!ks.length) ks = taken;
      return countKeys(ks, false); },
    write: function () { if (!fr || wrote) return Promise.resolve(); wrote = true;
      var first = function () { return groups.length && !shadedSet().length ? groups.reduce(function (ch, g) { return ch.then(function () { return takeG(g.id, true); }); }, Promise.resolve()) : groups.length || printed || isAnyOn() ? null : steps.take(); };
      return ready(first).then(function () { var k = gathered ? gathered.length : groups.length ? shadedSet().length : 0; return restLast || (ins.some(seenNum) && (!k || ins.length === k)) ? null : steps.count(); }).then(writeNow); },
    simplify: function () { if (!fr) return Promise.resolve(); return steps.write().then(function () {
      var a = +fr._n.textContent, b = +fr._d.textContent, gcd = function (x, y) { return y ? gcd(y, x % y) : x; }, n = a && b ? gcd(a, b) : 1; if (n <= 1) return null;
      var s = fr._s, wf = Math.max(String(a).length, String(b).length) * 0.62 * s + 0.4 * s, ex = fr._x + wf / 2 + 0.42 * s, w2 = Math.max(String(a / n).length, String(b / n).length) * 0.62 * s + 0.4 * s, fx = ex + 0.42 * s + w2 / 2;
      var eq = el('text', { class: 'vm-ft mo10-simp', x: ex, y: fr._y + 0.36 * s, 'aria-hidden': 'true' }, L.labels, ''); eq.style.fontSize = fsz(s); show(eq);
      var dvT = el('text', { class: 'vm-t mut mo10-simp', x: ex, y: fr._y - 0.5 * s, 'aria-hidden': 'true' }, L.labels, ''), dvB = el('text', { class: 'vm-t mut mo10-simp', x: ex, y: fr._y + 1.25 * s, 'aria-hidden': 'true' }, L.labels, '');
      [dvT, dvB].forEach(function (t) { t.style.fontSize = fsz(Math.round(s * 0.5)); show(t); });
      var f2 = hide(fracText(L.labels, fx, fr._y, a / n, b / n, { size: s })); f2.classList.add('mo10-simp');
      return M.typeIn(eq, '=').then(function () { return Promise.all([M.typeIn(dvT, '÷' + n), M.typeIn(dvB, '÷' + n)]); }).then(function () { return writeFrac(f2); }); }); },
    judge: function () { if (simple) partNow(); var got = [].concat.apply([], Object.keys(gotG).map(function (g) { return gotG[g]; })).map(String), m = mine(); return judgeKeys(taken, m.length ? m : got.length ? got : taken.map(String)); } };
  function canPlay(kindId, arg) { arg = String(arg); if (kindId === 'cut') return /^\d+$/.test(arg) && +arg >= 1 && +arg <= G.levels; if (['take', 'count', 'write', 'judge', 'gather'].indexOf(kindId) < 0) return false; return (arg === 'rest' && kindId !== 'take') || !!grp(arg); }
  function shape(kindId, arg) {
    arg = String(arg); if (kindId === 'cut' && /^\d+$/.test(arg)) return cutTo(+arg);
    var g = arg === 'rest' ? { id: 'rest', keys: rest, hue: null } : grp(arg); if (!g) return Promise.reject(new Error(kindId + ':' + arg + ': this whole has no group ' + arg));
    if (kindId === 'take') return arg === 'rest' ? Promise.resolve() : takeG(arg);
    if (kindId === 'count') { var ks = keysG(arg); insG[arg] = null; restLast = arg === 'rest';
      if (gathered && gathered.length === ks.length && gathered.every(function (gk) { return ks.map(String).indexOf(String(gk.k)) >= 0; })) { recede(); var gm = gathered.map(function (gk, j) { var p = o.gather.G.parts[gk.slot]; return num(L.labels, p.inP[0], p.inP[1], j + 1, 'act on-hue' + (small ? ' sm' : '')); }); insG[arg] = gm; ins = gm; counted = counted.concat(gm); return M.countBadge(gm, { keep: true }); }
      return countKeys(ks, true).then(function (m) { insG[arg] = m; }); }
    if (kindId === 'write') return ready(function () { return arg === 'rest' || keysG(arg).some(isOn) ? null : takeG(arg, true); }).then(function () { if (!(insG[arg] || []).some(seenNum) && groups.length === 1 && arg !== 'rest' && ins.some(seenNum)) insG[arg] = ins; return (insG[arg] || []).some(seenNum) ? null : shape('count', arg); }).then(function () { var ks2 = keysG(arg), m = insG[arg] || [], f = gfr[arg]; if (!f && !o.slots && fr) return writeTo(fr, ks2.length, m[ks2.length - 1], null); if (!f) return Promise.resolve();
      /* MO-10 v25 (Design, 11 Dec 2026, G4 Q532): a group's colour key tells two written fractions apart; one fraction alone has none (its colour is on the whole).
         When a second is written, the keys come in for every one written. */
      var keyed = Object.keys(gfr).filter(function (id) { return id !== arg && M.shown(gfr[id]); }), keys = keyed.length ? keyed.concat([arg]).map(function (id) { return sw[id]; }).filter(function (r) { return r && !M.shown(r); }) : [];
      placeWriting(); return (keys.length ? M.fadeIn(keys) : Promise.resolve()).then(function () { return writeTo(f, ks2.length, m[ks2.length - 1], null); }); });
    if (kindId === 'judge') { var m2 = mine(); return judgeKeys(arg === 'rest' ? restNow() : g.keys, m2.length ? m2 : (gotG[arg] || (arg === 'rest' ? restNow() : g.keys)).map(String)); }
    if (kindId === 'gather') return gatherKeys(keysG(arg));
    return Promise.reject(new Error('MO-10 has no move ' + kindId + ':' + arg));
  }
  ['cut', 'take', 'count', 'write', 'judge', 'gather'].forEach(function (kd) { (kd === 'cut' ? range(G.levels).map(function (i) { return String(+i + 1); }) : groups.map(function (g) { return g.id; }).concat(kd === 'take' ? [] : ['rest'])).forEach(function (a) { steps[kd + ':' + a] = function () { return shape(kd, a); }; }); });
  function pickEls(k2) { k2 = String(k2); if (k2.indexOf(kp) !== 0 || !/^\d+$/.test(k2.slice(kp.length))) return []; return [cellOf(+k2.slice(kp.length))].filter(Boolean); }
  function answer() { var a = []; if (!groups.length) return [fr, cap].filter(Boolean); if (fr && M.shown(fr)) a.push(fr, cap); Object.keys(gfr).forEach(function (id) { if (M.shown(gfr[id])) a.push(gfr[id]); }); return a.filter(Boolean); }
  function cards() { return [fr, cap].concat(Object.keys(gfr).map(function (id) { return gfr[id]; })).filter(Boolean); }
  return { whole: fo.fo, cards: cards, G: G, steps: steps, shape: shape, canPlay: canPlay, say: say, pickEls: pickEls, answer: answer, taken: taken, groups: groups, equal: G.equal, N: N };
}
CC['MO-10'] = function (svg, v, P, ctx) {
  if (Array.isArray(v.wholes)) return CC['MO-10:row'](svg, v, P, ctx);
  var kind = v.whole || 'circle', L = layers(svg), mat = mo10Mat(v), lay = mo10Layout1(v), G = lay.G;
  svg.setAttribute('data-material', 'plain');
  svg.setAttribute('data-count-old-opacity', '1');   /* a number that steps back stays at full strength, in the muted colour (Hithesh, 3 Dec) */
  if (kind === 'bar' && !lay.gather) { var lb = G.box; G = mo10Geo(v, { x: lb.x, y: lb.y + (lb.h - 76) / 2, w: lb.w, h: 76 }); }   /* a bar stands 76 tall, as Content Canvas's bar at that width */
  var W = ccMo10Whole(svg, L, Object.assign({}, v, { material: mat }), G, ctx, { sample: v.material != null, tool: v.tool || mo10Tool(kind), mat: mat, fpos: lay.fpos, cpos: lay.cpos, slots: lay.slots, gather: lay.gather, numOut: 24, hidden: P.hidden });
  /* the whole stands in the middle until its fraction is about to come (Hithesh, 24 Nov 2026, S01), as Books' own scene did: Content Canvas's lost it on 1 Dec */
  var card = lay.fpos && !lay.gather && !lay.under ? W.cards() : [];
  if (card.length && W.steps.write) mo10Centre(svg, card, (G.bbox[0] + G.bbox[2]) / 2, W.steps, W);
  return { vb: [BW, lay.H], base: [W.whole], retryAt: 'take', answer: W.answer, frameAfter: ['write', 'simplify'], say: W.say, pickEls: W.pickEls, shape: function (k, a) { return W.shape(k, a); }, canPlay: W.canPlay, steps: W.steps };
};
CC['MO-10'].when = mo10Canvas;
/* the row (W-MO10-1) on Content Canvas: Books' old MO-10:row scene with each whole ccMo10Whole (its letter tab, its frame and its tap box stay Books' row chrome) */
CC['MO-10:row'] = function (svg, v, P, ctx) {
  if (!Array.isArray(v.wholes) || v.wholes.length < 2) v = MO10_ROW;
  var ws = v.wholes, n = ws.length, allBar = ws.every(function (w) { return (w.whole || v.whole) === 'bar'; }), per = v.per || (allBar ? (n <= 4 ? 1 : 2) : (n <= 4 ? 2 : 3)), LN = mo10RowLines(ws.map(function (w0) { return Object.assign({}, v.base || {}, w0); }), per), lines = LN.length, mat = v.material || 'plain', L = layers(svg);
  svg.setAttribute('data-material', 'plain'); svg.setAttribute('data-count-old-opacity', '1');
  var cellW0 = (BW - 20) / per, y = 10, Ws = [], tabs = [], right = mo10RowRight(v);
  for (var li = 0; li < lines; li++) {
    var row = LN[li].map(function (q) { return ws[q]; }), cellW = Object.assign({}, v.base || {}, row[0]).gather ? (BW - 20) / 2 : cellW0, bh = Math.max.apply(null, row.map(function (w0) { var w = Object.assign({}, v.base || {}, w0), k = w.whole || v.whole || 'circle'; return k === 'bar' ? Math.min(80, (cellW - 30) / 4.5) : k === 'grid' || k === 'diagrid' ? Math.min(cellW - 30, 150) * (w.rows || 2) / Math.max(w.cols || 3, w.rows || 2) : Math.min(cellW - 30, 150); }));
    var pitch = 40 + bh + 100 + (row.some(function (w0) { return !mo10Equal(Object.assign({ whole: v.whole || 'circle' }, v.base || {}, w0)); }) ? 34 : 0);
    row.forEach(function (w0, j) {
      var i = LN[li][j], w = Object.assign({ given: v.given }, v.base || {}, w0), lab = w.label != null ? String(w.label) : null, k = w.whole || v.whole || 'circle'; w.whole = k; w.material = w0.material != null ? w0.material : mat;
      var x0 = 10 + j * cellW, g = el('g', { class: 'mo10-cell' }, L.base), CL = layers(g), bw = cellW - 30, B;
      if (k === 'bar') B = { x: x0 + 15, y: y + 40 + (bh - Math.min(80, bw / 4.5)) / 2, w: bw, h: Math.min(80, bw / 4.5) };
      else if (k === 'grid' || k === 'diagrid') B = mo10GridBox(w, { x: x0 + 15, y: y + 40, w: bw, h: bh });
      else { var s = Math.min(bw, 150); B = { x: x0 + 15 + (bw - s) / 2, y: y + 40 + (bh - s) / 2, w: s, h: s }; }
      var G = mo10Geo(w, B, 20), fy = y + 40 + bh + 64, gat = w.gather ? { dx: cellW, G: mo10Geo(w, { x: B.x + cellW, y: B.y, w: B.w, h: B.h }, 20) } : null;
      var W = ccMo10Whole(svg, CL, w, G, ctx, { sample: w0.material != null || v.material != null, tool: w.tool || mo10Tool(k), mat: w.material, fpos: [x0 + cellW / 2, fy, 24], cpos: null, slots: null, gather: gat, numOut: 20, kp: lab ? lab + ':' : '#' + i + ':', tapParts: !!w.tap, small: true, wholeName: lab ? 'whole ' + lab : null, vpos: [x0 + cellW / 2, fy + 40], hidden: P.hidden });
      W.cell = g; W.label = lab; W.i = i; W.box = [x0 + 4, y, cellW - 8, bh + 110]; Ws.push(W);
      if (lab) {   /* the letter tab, and the whole's tap target (its cell, keyed by its label) */
        var tb = el('g', { class: 'mo10-tabg' }, CL.labels), tr2 = el('rect', { x: x0 + 12, y: y + 4, width: 34, height: 30, rx: 8, class: 'mo10-tab' }, tb); el('text', { class: 'vm-t', x: x0 + 29, y: y + 26, 'aria-hidden': 'true' }, tb, lab);
        var hit = el('rect', { x: x0 + 4, y: y, width: cellW - 8, height: bh + 110, class: 'vm-hit-box' }, CL.base); CL.base.insertBefore(hit, CL.base.firstChild);
        if (w.tap) { tb.style.pointerEvents = 'none'; hit.style.width = 'min(' + (cellW - 4) + 'px, max(' + (cellW - 8) + 'px, calc(44px / var(--vm-k, 1))))'; hit.style.height = 'min(' + pitch + 'px, max(' + (bh + 110) + 'px, calc(44px / var(--vm-k, 1))))'; }
        hit.setAttribute('tabindex', 0); hit.setAttribute('data-ti', '0'); hit.setAttribute('role', 'button'); hit.setAttribute('aria-label', 'Whole ' + lab); hit.setAttribute('aria-pressed', String(ctx.picks.has(lab))); hit.setAttribute('data-key', lab);
        var fm = el('rect', { x: x0 + 4, y: y, width: cellW - 8, height: bh + 110, rx: 12, class: 'mo10-frame', 'aria-hidden': 'true' }, CL.base); if (ctx.picks.has(lab)) { fm.setAttribute('data-picked', ''); tr2.setAttribute('data-picked', ''); }
        W.whole.style.pointerEvents = 'none';   /* the whole is picked through its cell's tap box, beneath it; its parts take taps only when the row asks for them */
        (function (lab, hit, fm, tr2) { var tog = function () { var on = ctx.picks.has(lab); if (on) { ctx.picks.delete(lab); fm.removeAttribute('data-picked'); tr2.removeAttribute('data-picked'); } else { ctx.picks.add(lab); fm.setAttribute('data-picked', ''); tr2.setAttribute('data-picked', ''); } hit.setAttribute('aria-pressed', String(!on)); M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); };
          hit.addEventListener('click', tog); hit.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }); })(lab, hit, fm, tr2);
        g._key = lab; g._path = fm; g._edges = null; g._mark = el('text', { class: 'vm-mark', x: x0 + 58, y: y + 28, 'aria-hidden': 'true' }, CL.labels, '✕'); tabs.push(tb);
      } else g._key = '#' + i;
    });
    y += pitch;
  }
  var H = y;
  function byArg(a) { return Ws.find(function (x) { return x.label === a; }) || (/^#\d+$/.test(a) ? Ws[+a.slice(1)] : null); }
  function solo(W) { return Promise.all(Ws.map(function (x) { return x === W ? M.unrest([x.cell]) : M.rest(W.cell, [x.cell]); })); }
  function every(id) { return Promise.all(Ws.map(function (x) { return x.cell._rested ? M.unrest([x.cell]) : null; })).then(function () { return Ws.reduce(function (ch, W) { return ch.then(function () { return W.steps[id] ? W.steps[id]() : null; }); }, Promise.resolve()); }); }
  function judgeRow() { var picked = Array.from(ctx.picks).map(String).filter(function (k) { return Ws.some(function (W) { return W.label === k; }); }); return judgeAll(ctx, Ws.filter(function (W) { return W.label; }).map(function (W) { return W.cell; }), right, picked.length ? picked : right, { choices: true }); }
  function owner(kindId, arg) { return Ws.find(function (x) { return x.groups.some(function (g) { return g.id === arg; }) || (arg === 'rest' && x.groups.length); }) || Ws.find(function (x) { return x.steps[kindId + ':' + arg]; }); }
  function canPlay(kindId, arg) { arg = String(arg); var W = byArg(arg); if (W) return !!W.steps[kindId]; var ow = owner(kindId, arg); return ow ? ow.canPlay(kindId, arg) !== false : false; }
  function shape(kindId, arg) {
    var W = byArg(arg);
    if (W) return solo(W).then(function () { var f = W.steps[kindId]; if (!f) throw new Error(kindId + ':' + arg + ': no such move'); return f(); });
    var ow = owner(kindId, arg); if (ow) return solo(ow).then(function () { return ow.shape(kindId, arg); });
    throw new Error(kindId + ':' + arg + ': the row has no whole or group ' + arg);
  }
  var steps = { open: function () { return Promise.all(Ws.map(function (W) { return W.steps.open(); })); },
    cut: function () { return Promise.all(Ws.map(function (x) { return x.cell._rested ? M.unrest([x.cell]) : null; })).then(function () { return M.eachCut(Ws, function (W) { return W.steps.cut ? W.steps.cut() : null; }); }); }, check: function () { return Promise.all(Ws.map(function (x) { return x.cell._rested ? M.unrest([x.cell]) : null; })).then(function () { return Ws.filter(function (W) { return !W.equal; }).reduce(function (ch, W) { return ch.then(function () { return W.steps.check(); }); }, Promise.resolve()); }); },
    take: function () { return every('take'); }, back: function () { return every('back'); }, gather: function () { return every('gather'); }, number: function () { return every('number'); }, count: function () { return every('count'); }, write: function () { return every('write'); }, simplify: function () { return every('simplify'); }, judge: judgeRow };   /* simplify: each whole's fraction in its simplest form (Books' own row plays none) */
  var famArgs = []; Ws.forEach(function (W) { if (W.label) famArgs.push(W.label); W.groups.forEach(function (g) { famArgs.push(g.id); }); });
  ['cut', 'check', 'take', 'number', 'count', 'write', 'judge', 'gather'].forEach(function (k) { famArgs.forEach(function (a) { steps[k + ':' + a] = function () { return shape(k, a); }; }); });
  function pickEls(k) { k = String(k); var W = byArg(k); if (W) return [W.cell]; for (var i = 0; i < Ws.length; i++) { var e = Ws[i].pickEls(k); if (e.length) return e; } return []; }
  function focus(on) { Ws.forEach(function (W) { if (!W.label) return; var dim = !!on && on.indexOf(W.label) < 0; if (!!W._rest === dim) return; W._rest = dim; if (dim) M.rest(null, [W.cell]); else M.unrest([W.cell]); }); }
  return { vb: [BW, H], base: Ws.map(function (W) { return W.whole; }), retryAt: 'judge', focus: focus, figs: function () { var o = {}; Ws.forEach(function (W) { if (W.label) o[W.label] = W.box; }); return o; }, figOf: function (a) { var W = Ws.find(function (x) { return x.label === a; }) || Ws.find(function (x) { return x.label && x.groups.some(function (g) { return g.id === a; }); }); return W ? W.label : a; },
    answer: function () { if (right.length !== 1) return []; var W = Ws.find(function (x) { return x.label === right[0]; }); var f = W.answer().filter(function (e) { return e && M.shown(e); }); if (!f.length) f = [W.cell.querySelector('.mo10-tabg')]; f.forEach(function (e) { L.labels.appendChild(e); }); return f; },
    say: { judge: 'picks ' + (right.length ? right.join(', ') : 'none') }, pickEls: pickEls, shape: shape, canPlay: canPlay, steps: steps };
};
CC['MO-10:row'].when = function () { return true; };

/* MO-09 on Content Canvas (1 Dec 2026, closing plan step C). The fold form (G4) is Content Canvas's sheet · grid: the paper ruled in its start's
   parts, the coloured ones coloured, the creases of the folds made before; a fold is the sheet's own fold (every part over its middle, along,
   across or by turns) and it opens with its unfold, the creases staying. The cut form (G5, cutAgain) is Content Canvas's fraction · bar: the
   strip's parts and the coloured ones are the bar's, the cut is Books' scissors along the bar's score lines (ccCut), each part of the start cut
   into b. The captions, the numerals and counts, the chain of names, x 2 and x b, and every written name stay Books' own, placed on the same
   geometry. Every value the kit allows draws here (1 Dec 2026): two sheets are two sheet · grid, a shading given by cell is the sheet's cells,
   and a strip cut past 24 parts is Content Canvas's fine strip (up to 100 parts). */
function mo9Canvas(v) { return !!v; }   /* every value the kit allows draws on Content Canvas (1 Dec 2026) */
CC['MO-09'] = function (svg, v, P, ctx) {
  return v.cutAgain ? ccMo9Cut(svg, v, P, ctx) : ccMo9Fold(svg, v, P, ctx);
};
CC['MO-09'].when = mo9Canvas;
/* the cut form: {start:[num,den], cutAgain:b}; fold:<b>, write:<b>, times:<b>, write:<n>/<d> as Books' old MO-09 scene plays them */
function ccMo9Cut(svg, v, P, ctx) {
  var st = v.start || [1, 3], b0 = v.cutAgain || 2, X = 4, Y = 70, W = 432, k = W / 400, Hh = 80 * k, L = layers(svg), H = 275;
  svg.setAttribute('data-material', 'plain');
  var first = range(st[0]).map(Number), bar = ccMount(L.base, X - 6 * k, Y - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: st[1], shaded: first, bare: true } });
  var capt = el('text', { class: 'vm-t sm mut', x: BW / 2, y: 40, 'aria-hidden': 'true' }, L.labels, 'the coloured part, uncut');
  function caption(t) { return M.leave([capt]).then(function () { capt.textContent = t; return M.bringIn(capt); }); }
  /* the names: the first name, "=", the new name; "x b" above and below the = */
  var NY = 226, f0 = hide(fracText(L.labels, BW / 2 - 78, NY, st[0], st[1], { size: 30 })), eq = hide(el('text', { class: 'vm-t', x: BW / 2, y: NY + 10, 'aria-hidden': 'true' }, L.labels, '='));
  var xT = hide(el('text', { class: 'vm-t sm', x: BW / 2, y: NY - 16, 'aria-hidden': 'true', 'data-double': 'top' }, L.labels, '')), xB = hide(el('text', { class: 'vm-t sm', x: BW / 2, y: NY + 40, 'aria-hidden': 'true', 'data-double': 'bottom' }, L.labels, ''));
  var fr = hide(fracText(L.labels, BW / 2 + 78, NY, st[0] * b0, st[1] * b0, { size: 30 }));
  var G = null;   /* the cut now: {b, parts, colN, cw, all, ins, cut, numbered} */
  function geom(b) {
    if (G && G.b === b) return G;
    if (G) G.all.concat(G.ins).forEach(function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); });
    var parts = st[1] * b, cw = W / parts, g = { b: b, parts: parts, colN: st[0] * b, cw: cw, all: [], ins: [], cut: false };
    if (parts <= 16) for (var i = 0; i < parts; i++) g.all.push(hide(num(L.labels, X + (i + .5) * cw, Y + Hh + 28, i + 1)));
    G = g; return g;
  }
  geom(b0);
  function bOf(key) { var n = +key; return key != null && n % 1 === 0 && n >= 2 && st[1] * n <= 100 ? n : null; }
  function cutTo(b) {
    var was = G;
    if (was && was.cut && was.b === b) return Promise.resolve();
    var old = was && was.cut ? was.all.concat(was.ins) : [], g; G = was && was.cut ? null : G; g = geom(b);
    return (old.length ? M.leave(old) : Promise.resolve()).then(function () { old.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); return slice(g); });
  }
  /* the strip shows the new score lines; the scissors cut each in turn along them (the start's own lines are already edges); the parts part and close up */
  function slice(g) {
    var colIds = range(g.colN).map(Number);
    var fine = g.parts > 24;   /* past 24 parts Content Canvas's fine strip (up to 100), cut many lines at once */
    bar.update({ values: { numerator: 0, denominator: g.parts, whole: true, parted: false, cuts: [], shaded: colIds, bare: true, fine: fine } });
    return caption('every part cut into ' + g.b).then(function () {
      return ccCut(bar, svg, L, { tool: 'scissors', material: 'paper', parallel: g.parts > 16 ? 6 : 0, noPart: fine, only: function (e) { return +e.dataset.b % g.b !== 0; }, done: function () { bar.update({ values: { numerator: 0, denominator: g.parts, whole: false, parted: false, cuts: [], shaded: colIds, bare: true, fine: fine } }); } });
    }).then(function () { g.cut = true; });
  }
  function numberAll() { var g = G; if (!g.all.length || g.numbered) return Promise.resolve(); g.numbered = true; g.all.forEach(show); return M.countBadge(g.all, { keep: true }); }
  function countShaded() { var g = G; if (g.parts > 16 || g.ins.length) return Promise.resolve(); for (var j = 0; j < g.colN; j++) g.ins.push(num(L.labels, X + (j + .5) * g.cw, Y + Hh / 2 + 6, j + 1, 'act mo10-ink')); return M.countBadge(g.ins, { keep: true }); }   /* on the bar's light tint the numeral is ink */
  function firstName() { if (f0._shown) return Promise.resolve(); f0._shown = true; return Promise.all([M.bringIn(f0), M.bringIn(eq)]); }
  function timesBy(b) { if (xT._b === b) return Promise.resolve(); xT._b = b; return firstName().then(function () { show(xT); return M.typeIn(xT, '×' + b); }).then(function () { show(xB); return M.typeIn(xB, '×' + b); }); }
  function writeBy(b) {
    var g = G; setFrac(fr, st[0] * b, st[1] * b);
    if (g && g.cut && g.b === b && g.parts <= 16) return firstName().then(numberAll).then(countShaded).then(function () { return travel(svg, L, [g.ins[g.ins.length - 1], g.all[g.parts - 1]], fr); });
    return firstName().then(function () { return writeFrac(fr); });   /* past 16 parts, or a name the strip is not cut for: written by the rule, typed in */
  }
  if (P.hidden) { hide(bar.fo); hide(capt); }
  var steps = {
    open: function () { return P.hidden ? Promise.all([bar.fo, capt].map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
    fold: function (b) { return cutTo(b || b0); },
    unfold: function () { return Promise.resolve(); },
    number: function () { return numberAll(); },
    count: function () { return countShaded(); },
    double: function () { return Promise.resolve(); },
    times: function (b) { return timesBy(b || (G ? G.b : b0)); },
    write: function (b) { return writeBy(b || (G ? G.b : b0)); },
    judge: function () { var cs = Array.prototype.slice.call(bar.host.querySelectorAll('[data-cc-part=cell]')).filter(function (c) { return +c.dataset.i < (G && G.cut ? G.colN : st[0]); });
      /* Content Canvas puts the mark beside its part, which is the next part: it sits in the part's own top-right corner, clear of the count's numeral (as MO-04, MO-07) */
      var corner = function (f) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; var x = +f.getAttribute('x'), y = +f.getAttribute('y'), w = +f.getAttribute('width'); g.setAttribute('x', x + w - Math.min(12, w / 2)); g.setAttribute('y', y + 24); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; };
      /* parts under 48 wide (a strip of 11 parts or more) have no room for a mark beside the count's numeral: one mark stands over the coloured run instead */
      var narrow = cs.length && +cs[0].getAttribute('width') < 48, over = function (f) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; if (f !== cs[0]) { g.remove(); return; } var x0 = +f.getAttribute('x'), w = +f.getAttribute('width') * cs.length; g.setAttribute('x', x0 + w / 2); g.setAttribute('y', +f.getAttribute('y') - 8); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; };
      return Promise.all(cs.map(function (c, i) { var done = ContentCanvas.judge(c, 'correct', { hold: Promise.resolve(), sound: !ctx.quietRight && i === 0 }); (narrow ? over : corner)(c); return done; })).then(function () { return { ok: true }; }); } };
  return { vb: [BW, H], base: [bar.fo, capt], retryAt: null, answer: function () { return [fr]; }, say: { fold: 'cuts every part into ' + b0, number: 'numbers all ' + st[1] * b0 + ' parts', count: 'numbers the ' + st[0] * b0 + ' coloured parts', times: 'writes ×' + b0 + ' above and below the =', write: 'writes ' + st[0] * b0 + '/' + st[1] * b0 }, steps: steps,
    shapeKinds: ['write', 'times'], canPlay: function (kind, arg) { var nd = /^(\d+)\/(\d+)$/.exec(String(arg)); if (nd && kind === 'write') { var n9 = +nd[1], d9 = +nd[2], k9 = d9 / st[1]; return !(n9 * st[1] !== d9 * st[0] || d9 % st[1] || k9 < 2 || d9 > 100); } return !!bOf(arg) && ['fold', 'write', 'times'].indexOf(kind) >= 0; }, shape: function (kind, arg) {
      var nd = /^(\d+)\/(\d+)$/.exec(String(arg));   /* write:<n>/<d> (Design, Issues #306, 26 Nov): that name of the start; a name the strip is not cut for is written with x k on the = */
      if (nd && kind === 'write') { var n9 = +nd[1], d9 = +nd[2], k9 = d9 / st[1]; if (n9 * st[1] !== d9 * st[0] || d9 % st[1] || k9 < 2 || d9 > 100) return Promise.reject(new Error('write:' + arg + ' is not a name of ' + st[0] + '/' + st[1] + ' this strip makes'));
        return (G && G.cut && G.b === k9 ? Promise.resolve() : timesBy(k9)).then(function () { return writeBy(k9); }); }
      var b = bOf(arg); if (!b || ['fold', 'write', 'times'].indexOf(kind) < 0) return Promise.reject(new Error(kind + ':' + arg + ': the cut form takes fold, write or times with a number 2 or more (at most 100 parts)')); return steps[kind](b); } };
}
/* the fold form: {start: [top, bottom], folds, before?, dir?, sheet?, chain?, named?, shade?, sheets?}, as mo9Fold (below) plays it; each paper is Content Canvas's sheet · grid
   (two sheets: two strips, each its own sheet · grid with its label and chain; shade: the cells of the folded paper given one by one, sheet · grid's cells) */
function ccMo9Fold(svg, v, P, ctx) {
  var L = layers(svg), dir = v.dir || 'along', kind = v.sheet || (dir === 'along' ? 'strip' : 'card'), before = v.before || 0, k = v.folds != null ? v.folds : 2, total = before + k, named = v.named != null ? v.named : before;
  var multi = Array.isArray(v.sheets) && v.sheets.length > 1, specs = multi ? v.sheets : [{ start: v.start || [1, 3], label: null }];
  var chainOn = v.chain === false ? false : multi || !!v.chain || specs.some(function (sp) { return sp.start[1] * Math.pow(2, total) > 16; });
  svg.setAttribute('data-material', 'plain');
  var SZ = MO9_SHEET[multi ? 'strip' : kind] || MO9_SHEET.strip, W = multi ? 392 : SZ[0], Hh = SZ[1], X = multi ? 40 : (BW - W) / 2, Ys = [], capY, H, y0;
  if (!multi) { Ys.push(chainOn ? 116 : 70); capY = chainOn ? 100 : 40; }
  else { capY = 26; y0 = 44; specs.forEach(function () { Ys.push(y0 + 64); y0 += 64 + Hh + 50; }); }
  var SH = specs.map(function (sp, si) {
    var st = sp.start, Y = Ys[si], S = { i: si, st: st, label: sp.label != null ? String(sp.label) : null, Y: Y, stage: before, folded: false, numG: null, all: [], ins: [], written: named };
    var cellsV = {}; if (!multi && Array.isArray(v.shade)) { var crF = mo9Dims(st[1], dir, total); S.shadeSet = {}; v.shade.forEach(function (c) { S.shadeSet[c] = 1; }); cellsV = { coloured: 0, cells: v.shade.map(Number), cellGrid: crF }; }
    var SW = MO9_SHEET[multi ? 'strip' : kind][0];
    S.sheet = ccMount(L.base, X - 6, Y - 6, SW + 12, SW + 12, Hh + 12, { type: 'sheet', variant: 'grid', values: Object.assign({ columns: st[1], coloured: st[0], dir: dir, shape: multi ? 'strip' : kind, creases: before, folded: false, material: 'paper' }, cellsV) });
    var paper = S.sheet.host.querySelector('[data-cc-part=sheet]');
    if (multi && paper) { paper.style.transform = 'scaleX(' + (W / SW) + ')'; paper.style.transformOrigin = '6px 0px'; }   /* two strips stand 392 wide beside their labels: Content Canvas's 432 strip, drawn across 392 */ if (paper) { paper.removeAttribute('role'); paper.tabIndex = -1; paper.style.cursor = 'default'; paper.setAttribute('aria-label', 'The paper' + (S.label ? ' ' + S.label : '') + ', ' + st[0] + ' of ' + st[1] + ' parts coloured'); }   /* the app folds it, never a tap */
    S.base = [S.sheet.fo];
    if (S.label) S.base.push(el('text', { class: 'vm-t', x: X - 20, y: Y + Hh / 2 + 7, 'aria-hidden': 'true' }, L.labels, S.label));
    return S;
  });
  var capt = el('text', { class: 'vm-t sm mut', x: BW / 2, y: capY, 'aria-hidden': 'true' }, L.labels, multi ? 'two strips of the same size, uncut' : before ? 'opened out' : 'the coloured part, uncut');
  function caption(t) { return M.leave([capt]).then(function () { capt.textContent = t; return M.bringIn(capt); }); }
  var grid = mo9Dims(specs[0].start[1], dir, total)[1] > 1, frY = Ys[0] + Hh + (grid ? 60 : 92), fr = chainOn ? null : hide(fracText(L.labels, BW / 2, frY, specs[0].start[0], specs[0].start[1], { size: 30 }));
  SH.forEach(function (S) {
    S.names = []; for (var s = 0; s <= total; s++) S.names.push([S.st[0] * Math.pow(2, s), S.st[1] * Math.pow(2, s)]);
    if (!chainOn) return;
    var bar = S.Y - (multi ? 36 : 68), sep = 46;
    S.slots = S.names.map(function (nm) { return fracText(L.labels, 0, bar, nm[0], nm[1], { size: 22 }); });
    var tot = S.slots.reduce(function (a, g) { return a + fw(g); }, 0) + sep * (S.slots.length - 1), x = X + W / 2 - tot / 2;
    S.eqs = []; S.x2 = [];
    S.slots.forEach(function (g, s) {
      moveFrac(g, x + fw(g) / 2); x += fw(g);
      if (s < S.slots.length - 1) { var ex = x + sep / 2; S.eqs.push(el('text', { class: 'vm-t', x: ex, y: bar + 7, 'aria-hidden': 'true' }, L.labels, '='));
        S.x2.push([el('text', { class: 'vm-t sm', x: ex, y: bar - 9, 'aria-hidden': 'true', 'data-double': 'top' }, L.labels, ''), el('text', { class: 'vm-t sm', x: ex, y: bar + 25, 'aria-hidden': 'true', 'data-double': 'bottom' }, L.labels, '')]); }
      x += sep;
      if (s > named) { hide(g); if (s > 0) hide(S.eqs[s - 1]); } else { S.base.push(g); if (s > 0) S.base.push(S.eqs[s - 1]); }
    });
    S.x2.forEach(function (p) { hide(p[0]); hide(p[1]); });
  });
  H = multi ? y0 - 10 : chainOn ? Ys[0] + Hh + (grid ? 20 : 44) : frY + 49;
  function parts(S) { var cr = mo9Dims(S.st[1], dir, S.stage); return cr[0] * cr[1]; }
  function foldStage(S, txt) {
    if (S.folded) return unfoldStage(S).then(function () { return foldStage(S, txt); });
    var gone = S.numG; S.numG = null; S.all = []; S.ins = []; S.stage += 1; S.folded = true;
    return Promise.all([caption(txt), gone ? M.leave([gone]) : null]).then(function () { if (gone && gone.parentNode) gone.parentNode.removeChild(gone); return S.sheet.interact('fold', {}); }).then(function () { return M.wait(M.reduced() ? 0 : 420); });
  }
  function unfoldStage(S) { if (!S.folded) return Promise.resolve(); S.folded = false; return S.sheet.interact('unfold', {}); }
  function foldText(S) { var i = S.stage + 1, pre = S.label ? S.label + ': ' : '', across = mo9Dir(dir, i) === 'across'; return pre + (i === 1 ? (across ? 'folded in half, across' : 'folded: every part over its middle') : 'folded again' + (dir === 'alternate' ? (across ? ', across' : ', along') : '')); }
  function foldTo(S, s, keep) {
    var ch = Promise.resolve();
    for (var i = S.stage + 1; i <= s; i++) (function (i) { ch = ch.then(function () { return unfoldStage(S); }).then(function () { return foldStage(S, foldText(S)); }).then(function () { return i === s && keep ? null : unfoldStage(S); }); })(i);
    return ch;
  }
  function cells(S) { var cr = mo9Dims(S.st[1], dir, S.stage), c = cr[0], r = cr[1], cw = W / c, chh = Hh / r, out = [], shadedCols = S.st[0] * c / S.st[1];
    for (var rr = 0; rr < r; rr++) for (var cc = 0; cc < c; cc++) out.push({ cx: X + (cc + .5) * cw, cy: S.Y + (rr + .5) * chh, cw: cw, ch: chh, shaded: S.shadeSet && S.stage === total ? !!S.shadeSet[rr * c + cc] : !S.shadeSet && cc < shadedCols, rows: r }); return out; }
  function cellAt(t, c) { t.setAttribute('data-cell', [c.cx - c.cw / 2, c.cy - c.ch / 2, c.cw, c.ch].map(function (z) { return z.toFixed(1); }).join(' ')); return t; }
  function colouredFirst(cs) { return cs.filter(function (c) { return c.shaded; }).concat(cs.filter(function (c) { return !c.shaded; })); }
  function inCell(S, c, n, role) { if (c.rows === 1) return cellAt(num(S.numG, c.cx, S.Y + Hh / 2 + 6, n, role), c); var side = c.cw >= 64; return cellAt(num(S.numG, side ? c.cx - c.cw * 0.22 : c.cx, side ? c.cy + 6 : c.cy - c.ch * 0.25 + 6, n, role), c); }
  function numberAll(S) {
    if (parts(S) > 16 || S.all.length) return Promise.resolve();
    S.numG = S.numG || el('g', {}, L.labels);
    if (S.ins.length) { var n0 = S.ins.length, rs = cells(S).filter(function (c) { return !c.shaded; }).map(function (c, n) { return inCell(S, c, n0 + n + 1, ''); }); S.all = S.ins.concat(rs); return M.countBadge(rs, { keep: true }); }
    S.all = colouredFirst(cells(S)).map(function (c, n) { if (c.rows === 1) return num(S.numG, c.cx, S.Y + Hh + 28, n + 1); var side = c.cw >= 64; return cellAt(num(S.numG, side ? c.cx + c.cw * 0.22 : c.cx, side ? c.cy + 6 : c.cy + c.ch * 0.25 + 6, n + 1, c.shaded ? 'act mo10-ink' : ''), c); });
    return M.countBadge(S.all, { keep: true });
  }
  function countShaded(S) {
    if (parts(S) > 16 || S.ins.length) return Promise.resolve();
    S.numG = S.numG || el('g', {}, L.labels);
    if (S.all.length) { S.ins = S.all.slice(0, cells(S).filter(function (c) { return c.shaded; }).length); return Promise.resolve(); }
    S.ins = cells(S).filter(function (c) { return c.shaded; }).map(function (c, n) { return inCell(S, c, n + 1, 'act mo10-ink'); });   /* on the sheet's light tint the numeral is ink */
    return M.countBadge(S.ins, { keep: true });
  }
  function doubleTo(S, s) {
    if (!chainOn || S.written >= s) return Promise.resolve();
    var p = S.x2[s - 1];
    return (S.written < s - 1 ? writeTo(S, s - 1, true) : Promise.resolve()).then(function () { return M.bringIn(S.eqs[s - 1]); })
      .then(function () { show(p[0]); return M.typeIn(p[0], '×2'); }).then(function () { show(p[1]); return M.typeIn(p[1], '×2'); })
      .then(function () { S.written = s; return writeFrac(S.slots[s]); });
  }
  function writeTo(S, s, noCount) {
    if (S.written >= s || (!chainOn && multi)) return Promise.resolve();
    var now = s === S.stage && !noCount, pr = S.names[s][1] <= 16;
    if (!now || !pr) return doubleTo(S, s);
    var ch = S.written < s - 1 ? writeTo(S, s - 1, true) : Promise.resolve();
    return ch.then(function () { return numberAll(S); }).then(function () { return countShaded(S); }).then(function () {
      S.written = s; var tgt = chainOn ? S.slots[s] : fr; if (!chainOn) setFrac(fr, S.names[s][0], S.names[s][1]);
      return (chainOn ? M.bringIn(S.eqs[s - 1]) : Promise.resolve()).then(function () { return travel(svg, L, [S.ins[S.ins.length - 1], S.all[S.all.length - 1]], tgt); }); });
  }
  function bySheet(key) { if (multi) return SH.filter(function (S) { return S.label === String(key); })[0] || null; var n = +key; return n % 1 === 0 && n >= 1 && n <= k ? SH[0] : null; }
  function each(f) { return SH.reduce(function (ch, S) { return ch.then(function () { return f(S); }); }, Promise.resolve()); }
  function canPlay(kind2, key) { return !!bySheet(key) && ['fold', 'unfold', 'write', 'double'].indexOf(kind2) >= 0; }
  function shape(kind2, key, keep) {
    var S = bySheet(key); if (!S) return Promise.reject(new Error(kind2 + ':' + key + ' names no ' + (multi ? 'sheet (' + SH.map(function (q) { return q.label; }).join(', ') + ')' : 'fold (1 to ' + k + ')')));
    var s = multi ? (kind2 === 'fold' ? Math.min(total, S.stage + 1) : S.stage) : before + (+key);
    function opened() { return capt.textContent === (S.label ? S.label + ': ' : '') + 'opened out' ? null : caption((S.label ? S.label + ': ' : '') + 'opened out'); }
    if (kind2 === 'fold') return foldTo(S, s, keep).then(function () { return keep ? null : opened(); });
    if (kind2 === 'unfold') return unfoldStage(S).then(opened);
    if (kind2 === 'write') return foldTo(S, s, false).then(function () { return unfoldStage(S); }).then(opened).then(function () { return writeTo(S, s); });
    if (kind2 === 'double') return foldTo(S, s, false).then(function () { return unfoldStage(S); }).then(opened).then(function () { return doubleTo(S, s); });
    return Promise.reject(new Error(kind2 + ':' + key + ': MO-09 plays fold, unfold, write or double on one ' + (multi ? 'sheet' : 'fold')));
  }
  var opening = []; SH.forEach(function (S) { opening = opening.concat(S.base); }); opening.push(capt);
  if (P.hidden) opening.forEach(hide);
  var pF = SH.map(function (S) { var cr = mo9Dims(S.st[1], dir, total); return cr[0] * cr[1]; }), big = pF.some(function (n) { return n > 16; });
  var steps = {
    open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
    fold: function () { return each(function (S) { return S.stage < total ? foldStage(S, foldText(S)) : null; }); },
    unfold: function () { return each(function (S) { var ch = unfoldStage(S); for (var i = S.stage + 1; i <= total; i++) ch = ch.then(function () { return foldStage(S, foldText(S)); }).then(function () { return unfoldStage(S); }); return ch; })
      .then(function () { return caption('opened out: the creases make equal parts'); }); },
    number: function () { return each(numberAll); },
    count: function () { return each(countShaded); },
    double: function () { return each(function (S) { if (parts(S) <= 16) return null; var ch = Promise.resolve(); for (var s = S.written + 1; s <= S.stage; s++) (function (s) { ch = ch.then(function () { return doubleTo(S, s); }); })(s); return ch; }); },
    write: function () { return each(function (S) { return writeTo(S, S.stage); }); },
    times: function () {
      if (chainOn || multi) return steps.double();
      var S = SH[0], m = Math.pow(2, S.stage);
      if (!fr._t0) { fr._t0 = { f0: hide(fracText(L.labels, BW / 2 - 78, frY, S.st[0], S.st[1], { size: 30 })), eq: hide(el('text', { class: 'vm-t', x: BW / 2, y: frY + 10, 'aria-hidden': 'true' }, L.labels, '=')), xT: hide(el('text', { class: 'vm-t sm', x: BW / 2, y: frY - 16, 'aria-hidden': 'true', 'data-double': 'top' }, L.labels, '')), xB: hide(el('text', { class: 'vm-t sm', x: BW / 2, y: frY + 40, 'aria-hidden': 'true', 'data-double': 'bottom' }, L.labels, '')) }; moveFrac(fr, BW / 2 + 78); }
      var T = fr._t0; return Promise.all([M.bringIn(T.f0), M.bringIn(T.eq)]).then(function () { show(T.xT); return M.typeIn(T.xT, '×' + m); }).then(function () { show(T.xB); return M.typeIn(T.xB, '×' + m); }); },
    /* Check: Content Canvas's judge on each sheet's coloured part (or its coloured cells) */
    judge: function () { return Promise.all(SH.map(function (S, i) { var c = S.sheet.host.querySelector('[data-cc-part=coloured]') || S.sheet.host.querySelector('[data-cc-part=cells]'); return c ? ContentCanvas.judge(c, 'correct', { hold: Promise.resolve(), sound: !ctx.quietRight && i === 0, at: 'inside' }) : null; })).then(function () { return { ok: true }; }); } };
  (multi ? SH.map(function (S) { return S.label; }) : range(k).map(function (i) { return String(+i + 1); })).forEach(function (key) {
    steps['write:' + key] = function () { return shape('write', key); }; steps['double:' + key] = function () { return shape('double', key); }; });
  var fNow = SH[0].names[total];
  return { vb: [BW, H], base: opening, retryAt: null, answer: function () { var S = SH[SH.length - 1]; return !chainOn ? (fr ? [fr] : []) : [S.slots[S.written]]; }, shape: shape, canPlay: canPlay, steps: steps,
    say: { fold: (dir === 'along' ? 'folds every part over its middle' : dir === 'across' ? 'folds the sheet in half across: every row over its middle' : 'folds the sheet in half, across then along'), number: big ? 'past 16 parts the parts are not numbered: the doubling is written' : 'numbers all ' + pF[0] + ' parts', count: big ? 'past 16 parts the coloured parts are not counted one by one' : 'numbers the ' + fNow[0] + ' coloured parts', double: big ? 'writes ×2 above and below for each fold past 16 parts, and the new name' : 'counts instead: 16 parts or fewer', write: 'writes ' + fNow[0] + '/' + fNow[1] } };
}

/* MO-01 on Content Canvas's number line (1 Dec 2026; closing plan C1). number-line · point with its parts line (parts: the bottom number's
   steps in each whole), drawn in the figure frame, 440 x 300, which is this board's own units: the line and its wholes, the split in the
   point's hue, the hops and the count over each landing, the 1/d piece (lay), the first step of a length line, reach and each whole named
   both ways (2/2 = 1), the reading under a mark (7/2 = 3 1/2), the points in their hues, and the child's tap (place, snapping to the
   nearest 1/d) are Content Canvas's own. The fractions over the line and their landing as a point's label, the comparison row and the
   written sign stay Books'. One point hops at a time (Content Canvas's token); a point placed before the next one starts stays as a mark
   in its hue. The steps, the taps (d<k>, band._xOf, _snapKeys), the shapes (hop:<k>, land:<i>) and the answer are Books' old MO-01 scene's. */
function mo01Canvas(v) {   /* every value the kit allows (LIMITS['MO-01']: one to three points, bottom numbers 1 to 12, the line from a whole number, at most 100 wholes) */
  var pts = v.points || [[7, 8, 'teal'], [8, 6, 'pink']], from = v.from == null ? 0 : v.from;
  if (!Array.isArray(pts) || !pts.length || pts.length > 3) return false;
  var val = function (p) { return p.length === 4 ? p[0] + p[1] / p[2] : p[0] / p[1]; }, to = Math.ceil(Math.max(v.to || 1, Math.max.apply(null, pts.map(val))) - 1e-9);
  if (!Number.isInteger(from) || to - from < 1 || to - from > 100) return false;
  return pts.every(function (p) { var d = Array.isArray(p) ? (p.length === 4 ? p[2] : p[1]) : 0; return d >= 1 && d <= 12 && Number.isInteger(d) && val(p) >= from - 1e-9; });
}
CC['MO-01'] = function (svg, v, P, ctx) {
  var L = layers(svg), pts = v.points || [[7, 8, 'teal'], [8, 6, 'pink']], val = function (p) { return p.length === 4 ? p[0] + p[1] / p[2] : p[0] / p[1]; };
  var from = v.from || 0, to = Math.ceil(Math.max(v.to || 1, Math.max.apply(null, pts.map(val))) - 1e-9), X0 = 30, X1 = 410, U = (X1 - X0) / (to - from), Y = 150, H = 330, xo = function (t) { return X0 + (t - from) * U; };   /* a line to a fraction ends at the next whole (Content Canvas's parts line runs between whole numbers) */
  var reach = !!(v.reach || v.unit), nd = function (p) { return p.length === 4 ? [p[0] * p[2] + p[1], p[2]] : [p[0], p[1]]; }, hueOf = function (p) { var h = p[p.length - 1]; return ['teal', 'pink', 'gold', 'grape', 'azure'].indexOf(h) >= 0 ? h : ''; };   /* Content Canvas's hues; any other is the line's own colour */
  var D = nd(pts[0])[1], hue0 = hueOf(pts[0]);
  var line = ccMount(L.base, 0, 0, BW, 440, 300, { type: 'number-line', variant: 'point', values: { min: from, max: to, value: from, valueLabel: false, parts: D, hue: hue0, point: false, counts: true,
    reach: reach, reached: reach && v.unit ? from : from + 1, unit: v.unit || '', first: !!v.first, place: !!v.tap } }, onAct);
  var fr = pts.map(function (p, i) { var f = nd(p); return fracText(L.labels, BW / 2 + (i - (pts.length - 1) / 2) * 90, 42, f[0], f[1], { size: 24 }); });
  if (v.tap && !v.show) fr.forEach(function (g) { g.style.display = 'none'; });   /* a tap question: the fraction is the question's, not printed over the line where it would land itself */
  var cur = -1, owner = 0, hopped = {}, markAt = {}, dots = [], reads = [], busy = Promise.resolve();
  var two = pts.length === 2, a = pts[0], b = pts[1], sign = two ? (val(a) > val(b) + 1e-9 ? '>' : val(a) < val(b) - 1e-9 ? '<' : '=') : '';
  var row = two && !v.tap ? pairRow(svg, L, BW / 2, 276, nd(a), nd(b), sign, 24) : null;
  var V = function () { return line.getConfig().values; }, part = function (n) { return line.host.querySelector('[data-cc-part=' + n + ']'); };
  /* one queue for everything played on the line: a step's moves, the child's taps, the player's Clear (Content Canvas plays one interaction on a component at a time) */
  var seq = function (fn) { busy = busy.then(fn, fn); return busy; }, play = function (n, args) { return line.interact(n, args || {}); };
  /* the band takes the child's tap; the player's gate (data-tap-off) and the checks' snap keys are Books' and ride on Content Canvas's band */
  function deco() { var band = part('band'); if (!band) return; band.setAttribute('data-snap', ''); band._xOf = function (k) { return xo(from + k / D); };   /* where mark k is, in the picture's own units (the sweep taps there as a child would) */
    band._snapKeys = function () { var o = []; for (var k = 0; k <= (to - from) * D; k++) o.push('d' + k); return o; }; }   /* every mark a tap can land on, for the checks (one_way) */
  /* a redraw (another point's turn) keeps the gate the player set on the band */
  function upd(values) { var b0 = part('band'), gate = b0 && ['data-tap-off', 'aria-disabled', 'tabindex'].map(function (k) { return [k, b0.getAttribute(k)]; });
    line.update({ values: values }); deco(); var b1 = part('band'); if (b1 && gate) gate.forEach(function (g) { if (g[1] == null) b1.removeAttribute(g[0]); else b1.setAttribute(g[0], g[1]); }); }
  deco();
  function onAct(d) { if (d.interaction !== 'place') return; var band = part('band'); if (band && band.hasAttribute('data-tap-off')) return;
    clear0(); ctx.picks.add('d' + d.args.k); seq(function () { return play('place', { k: d.args.k }); }); }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { clear0(); seq(unTap); };   /* the player's Clear: the placed point goes with the pick */
  function unTap() { return v.tap && V().placed >= 0 ? play('place', { k: -1 }) : Promise.resolve(); }   /* played inside the queue */
  /* point i's turn on the line: the token is the point that hops; a point that hopped before stays as a mark in its hue */
  function turn(i) {
    var p = nd(pts[i]), d = p[1], c = V(), patch = {};
    if (owner !== i) { if (owner >= 0 && hopped[owner]) markAt[owner] = hopped[owner] / nd(pts[owner])[1]; delete markAt[i]; owner = i;
      var ks = Object.keys(markAt).map(Number).sort(); patch = { marks: ks.map(function (k) { return markAt[k]; }), hues: ks.map(function (k) { return hueOf(pts[k]); }), value: (hopped[i] || from * d) / d, point: !!hopped[i], hue: hueOf(pts[i]) }; }
    if (c.parts !== d) { patch.parts = d; if (c.split) patch.split = false; }
    if (Object.keys(patch).length) upd(patch);
  }
  function hopTo(upto) {
    /* hopped[i]: the parts of 1/d point i stands on, counted from 0; it starts at the line's start (from x d) and hops to n (hop:<k>: k hops from the start) */
    if (cur < 0) cur = 0; var i = cur, p = nd(pts[i]), n = p[0], d = p[1], f = fr[i], start = from * d, end = upto == null ? n : Math.min(start + +upto, n);
    f._d.removeAttribute('data-role'); f._n.setAttribute('data-role', 'action');
    return seq(function () { return unTap().then(function () { turn(i); var at = hopped[i] || start; if (end <= at) return null; hopped[i] = end; return play('jump', { to: end / d, step: 1 / d }); }); });
  }
  var elOf = function (i) { if (owner === i) return part('token'); var ks = Object.keys(markAt).map(Number).sort(), j = ks.indexOf(i), ms = line.host.querySelectorAll('[data-cc-part=mark]'); return j >= 0 ? ms[j] : null; };
  if (P.hidden) { hide(line.fo); fr.forEach(hide); }
  var api; return api = { vb: [BW, H], base: [line.fo].concat(fr), retryAt: null, answer: function () { return row ? [row.tA, row.slot, row.tB] : reads; }, say: row ? { write: 'writes the comparison: ' + sign } : { read: 'reads the mark in wholes' },
    pickEls: function (k) { var dot = part('placed'); return dot && ctx.picks.has(String(k)) ? [dot] : []; },
    shapeKinds: ['hop', 'land'], canPlay: function (kind, arg) { return (kind === 'hop' && /^\d+$/.test(arg)) || (kind === 'land' && /^\d+$/.test(arg) && !!pts[+arg]); },
    shape: function (kind, arg) { if (kind === 'hop' && /^\d+$/.test(arg)) return hopTo(+arg); if (kind === 'land' && /^\d+$/.test(arg) && pts[+arg]) { var was = cur; cur = +arg; return hopTo(null).then(function () { return api.steps.land(); }).then(function () { cur = was; }); }   /* land:<i>: point i stepped from 0 and landed (G5 Q174 See it done: the part the steps did not work) */ return Promise.reject(new Error(kind + ':' + arg + ' names nothing on this line')); },
    steps: {
      open: function () { return P.hidden ? Promise.all([line.fo].concat(fr).map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      sync: function () { return ctx.picks.size ? busy : seq(unTap); },
      lay: function () { return seq(function () { turn(Math.max(cur, 0)); return V().split ? null : play('lay'); }); },   // one 1/d piece laid from 0, the try that finds the cut
      focus: function () { cur++; var f = fr[cur]; fr.forEach(function (g) { g._n.removeAttribute('data-role'); g._d.removeAttribute('data-role'); }); f._d.setAttribute('data-role', 'action'); return M.unrest([f]).then(function () { return M.rest(f, fr.filter(function (g) { return g !== f; })); }); },
      split: function () { if (cur < 0) cur = 0; var i = cur; return seq(function () { return unTap().then(function () { turn(i); return play('split'); }); }); },   // every whole into the bottom number of steps, in the fraction's hue, left to right
      hop: function () { return hopTo(null); },   // the top number: that many hops from 0, each landing counted; on the book's line a whole comes in as a hop lands on it
      land: function () {   // the point stays; the fraction itself travels down to label it
        if (cur < 0) cur = 0; var i = cur, f = fr[i], x = xo(val(pts[i])), up = i % 2 && Math.abs(x - xo(val(pts[0]))) < 60 ? 62 : 0; dots.push(hopped[i] ? i : -1);
        return seq(function () {
          if (f.style.display === 'none') { f.style.display = ''; hide(f); return M.bringIn(f).then(function () { return M.arc(f, { dx: x - f._x - M.at(f)[0], dy: (Y - 70 - up) - f._y - M.at(f)[1], lift: 20, quiet: true, land: 'tock' }); }); }
          f._n.removeAttribute('data-role'); return M.unrest([f]).then(function () { return M.arc(f, { dx: x - f._x - M.at(f)[0], dy: (Y - 70 - up) - f._y - M.at(f)[1], lift: 20, quiet: true, land: 'tock' }); });   /* the catalogue's land sound is tock alone */
        });
      },
      read: function () {   // the mark read in wholes, under the line: 7/2 = 3 1/2, 6/2 = 3; on the book's line each whole passed is named k/d = w first (2/2 = 1, the book's p.24)
        var i = Math.max(cur, 0), p = nd(pts[i]), n = p[0], d = p[1], wh = Math.floor(n / d), r = n - wh * d;
        return seq(function () { turn(i); var c = Promise.resolve();
          if (reach && !v.unit) for (var ww = from + 1; ww <= from + wh; ww++) (function (w) { c = c.then(function () { return play('name', { at: w }); }); })(ww);
          if (!r && reach && !v.unit) return c.then(function () { var g = line.host.querySelector('[data-cc-part=whole][data-v="' + (from + wh) + '"]'); if (g) reads.push(g); });   /* on a whole the line's own name is the reading (12/4 = 3), not written twice */
          return c.then(function () { return play('read', { n: n, d: d }); }).then(function () { var g = line.host.querySelector('[data-cc-part=reading][data-v="' + n / d + '"]'); if (g) reads.push(g); });
        });
      },
      clear: function () { return seq(function () { return play('unsplit'); }); },
      compare: function () { return M.unrest(fr); },
      write: function () { if (!row) return Promise.resolve(); return Promise.all([M.bringIn(row.tA), M.bringIn(row.tB)]).then(function () { return M.glyphArrive(row.slot, sign, { left: row.tA, right: row.tB, gap: row.room }); }); },
      /* Check: Content Canvas's own judge on each point placed (or the child's tap) */
      judge: function () { return seq(function () { var els = dots.map(function (i) { return i >= 0 ? elOf(i) : part('placed'); }).filter(Boolean); if (!els.length && part('placed') && V().placed >= 0) els = [part('placed')];
        return Promise.all(els.map(function (e) { return ContentCanvas.judge(e, 'correct', { hold: Promise.resolve(), sound: !ctx.quietRight }); })); }).then(function () { return { ok: true }; }); } } };
};
CC['MO-01'].when = mo01Canvas;

/* MO-01.1, the zoom (G7, a decimal placed on the line): Content Canvas's decimal number line in the figure frame (number-line · point, set: decimal,
   compact, step 1: the top level counts in wholes), zoom opening the whole that holds the number into tenths and that tenth into hundredths, each
   level below the one it came from, and hop counting the hundredths to the number, where its pin stays. The big number and its digits' roles, the frame
   round the interval asked about and the number written under its point stay Books'. Any number with two decimal places. */
function zoomValue(x) { if (x == null) return '2.37'; if (/^\d+\.\d\d$/.test(String(x))) return String(x); var n = +x; return isFinite(n) && n >= 0 ? n.toFixed(2) : '2.37'; }
function mo01zCanvas(v) { return /^\d+\.\d\d$/.test(String(v.value == null ? '2.37' : v.value)); }
CC['MO-01:zoom'] = function (svg, v, P, ctx) {
  v = Object.assign({}, v, { value: zoomValue(v.value) });   // a value to hundredths, as the zoom reads it (a number, or a decimal with one or three places, is written to two)
  var L = layers(svg), val = String(v.value == null ? '2.37' : v.value), W0 = +val.split('.')[0], t1 = +val.split('.')[1][0], t2 = +val.split('.')[1][1];
  var lo = W0 + 1 <= 4 ? 0 : W0 - 3, hi = lo + 4, OY = 50, X0 = 30, X1 = 410, Y = OY + 100, Y1 = Y + 110, Y2 = Y + 220, U = (X1 - X0) / (hi - lo), step = (X1 - X0) / 10, H = Y2 + 92;
  var line = ccMount(L.base, 0, OY, BW, 440, 380, { type: 'number-line', variant: 'point', values: { set: 'decimal', min: lo, max: hi, step: 1, compact: true, levels: 3, marks: [] } });
  var num = bigNumber(L, BW / 2, 56, val), dot = val.indexOf('.'), dW = num._sp[dot - 1], d1 = num._sp[dot + 1], d2 = num._sp[dot + 2];
  var frame = el('rect', { class: 'vm-frame', x: 0, y: 0, width: 10, height: 10, 'aria-hidden': 'true' }, L.labels);
  var lab = hide(el('text', { class: 'vm-t vm-num', x: X0 + t2 * step, y: Y2 + 76, 'aria-hidden': 'true' }, L.labels, val)); lab.style.fontSize = fsz(20); lab.setAttribute('data-role', 'action');
  var busy = Promise.resolve(), seq = function (fn) { busy = busy.then(fn, fn); return busy; }, V = function () { return line.getConfig().values; };
  function zoomTo(n) { return [function () { return V().opened.length >= 1 ? null : line.interact('zoom', { from: W0 }); }, function () { return V().opened.length >= 2 ? null : line.interact('zoom', { from: +(W0 + t1 / 10).toFixed(1) }); }].slice(0, n).reduce(function (p, f) { return p.then(f); }, Promise.resolve()); }
  var pinEl = function () { return line.host.querySelector('[data-cc-part=level][data-i="2"] [data-cc-part=zmark]'); };
  if (P.hidden) { hide(line.fo); hide(num); }
  return { vb: [BW, H], base: [line.fo], retryAt: null, answer: function () { return [lab]; },
    say: { whole: 'finds the whole numbers ' + W0 + ' and ' + (W0 + 1) + ' around ' + val, tenths: 'opens ' + W0 + ' to ' + (W0 + 1) + ': tenths', hundredths: 'opens ' + W0 + '.' + t1 + ' to ' + W0 + '.' + (t1 + 1) + ': hundredths, and hops ' + t2 + ' of them', land: 'places ' + val }, steps: {
    open: function () { return P.hidden ? Promise.all([M.bringIn(line.fo), M.fadeIn([num])]) : Promise.resolve(); },
    whole: function () { roleOn(dW, true); return M.focusFrame(frame, [X0 + (W0 - lo) * U - 12, Y - 26, U + 24, 74]); },
    tenths: function () { roleOn(dW, false); return M.leave([frame]).then(function () { return seq(function () { return zoomTo(1); }); })
      .then(function () { roleOn(d1, true); return M.focusFrame(frame, [X0 + t1 * step - 18, Y1 - 22, step + 36, 72]); }); },
    hundredths: function () { roleOn(d1, false); return M.leave([frame]).then(function () { return seq(function () { return zoomTo(2).then(function () { roleOn(d2, true); return V().marks.length ? null : line.interact('hop', { n: t2 }); }); }); }); },
    land: function () { roleOn(d2, false); M.sound('pop'); return seq(function () { return zoomTo(2).then(function () { return V().marks.length ? null : line.interact('hop', { n: t2 }); }); }).then(function () { return M.fadeIn([lab]); }); },
    judge: function () { return seq(function () { var p = pinEl(); return p ? ContentCanvas.judge(p, 'correct', { hold: Promise.resolve(), sound: !ctx.quietRight }) : null; }).then(function () { return { ok: true }; }); } } };
};
CC['MO-01:zoom'].when = mo01zCanvas;

/* ================= bars and lengths on Content Canvas (1 Dec 2026, closing plan step C: MO-02, MO-04 chain, MO-13) ================= */
/* a Content Canvas bar's parts as real buttons, keyed as the scene keys them (Books: every tap target has a role, a label and the keyboard) */
function ccCellBtns(h, keyOf, label, ctx) {
  Array.prototype.forEach.call(h.host.querySelectorAll('[data-cc-part=cell]'), function (c) { var j = +c.dataset.i, key = keyOf(j); c.setAttribute('role', 'button'); c.setAttribute('data-key', key); c.setAttribute('tabindex', '0'); c.setAttribute('aria-label', label(j)); c.setAttribute('aria-pressed', String(ctx.picks.has(key)));
    if (!c._kb) { c._kb = 1; c.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); c.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); } }); } });
}
/* Content Canvas's judge on picked parts of a bar, its mark in each part's own top-right corner (Canvas puts it beside the part, which is the next part) */
function ccJudgeParts(ctx, cellOf, right, shadeIds) {
  var cornerMark = function (f) { var g = f.parentNode && f.parentNode.querySelector(':scope > [data-cc-mark-for="' + f.dataset.ccMark + '"]'); if (!g) return; var x = +f.getAttribute('x'), y = +f.getAttribute('y'), w = +f.getAttribute('width'); g.setAttribute('x', x + w - Math.min(12, w / 2)); g.setAttribute('y', y + 24); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; };
  var picked = Array.from(ctx.picks).length ? Array.from(ctx.picks).map(String) : right, ok = picked.filter(function (x) { return right.indexOf(x) >= 0; }), bad = picked.filter(function (x) { return right.indexOf(x) < 0; }), miss = right.filter(function (x) { return picked.indexOf(x) < 0; });
  var mark = function (keys, st, o) { return Promise.all(keys.map(function (key) { var f = cellOf(key); if (!f) return null; var done = ContentCanvas.judge(f, st, Object.assign({ hold: Promise.resolve(), sound: !ctx.quietRight || st !== 'correct' }, o || {})); cornerMark(f); return done; })); };
  var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')];
  if (ctx.reveal && bad.length && miss.length) jobs.push(shadeIds(miss).then(function () { return mark(miss, 'correct', { sound: false }); }));
  return Promise.all(jobs).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
}

/* MO-02 on Content Canvas's fraction · bar with its wholes in a row (lay: row, Canvas 2026-12-01). One bar of w wholes side by side, uncut at open (each whole one
   part); the cut is Books' knife along each whole's lines in turn (Canvas's slice cuts one whole only), after which the bar takes its c parts to a whole; the pieces
   taken are the bar's own shade (and the child's taps); Check is Content Canvas's judge, its mark in the piece's corner. The numerals, the fraction from the count, the
   braces over the full wholes and the mixed number stay Books', placed on the bar's geometry. Up to 6 wholes (a bar in a row holds 6, Canvas 2026-12-01, #2). pass: the
   next share is a second bar of the same wholes standing empty (unshaded: hidden), only its first whole shown; the passed piece leaves its whole (its part let go) and,
   carried by Books' move as a copy of the part, is shaded into the share's first part. The fill variation is CC['MO-02:fill']. Nothing falls back to Books' scene. */
CC['MO-02'] = function (svg, v, P, ctx) {
  if (v.fill != null) return CC['MO-02:fill'](svg, v, P, ctx);   /* G5 M06: the fill variation, given as values.fill without its variant */
  svg.setAttribute('data-material', 'pizza');
  var L = layers(svg), w = v.wholes || 3, c = v.cutInto || 2, t = v.taken == null ? 5 : v.taken, X0 = 16, WT = 408, k = WT / 400, gap = 12 * k, ww = (WT - (w - 1) * gap) / w, pw = ww / c, Y = 90, Hh = 80 * k, dy = Hh - 64, Y2 = 300 + dy, H = v.pass ? Y2 + Hh + 40 : 300 + dy, i;
  var canTap = tap(pw, Hh), parted = false, busy = Promise.resolve(), right = range(t), wx = function (q) { return X0 + q * (ww + gap); }, cx = function (j) { return wx(Math.floor(j / c)) + (j % c + 0.5) * pw; };
  var vals = function (n) { return { numerator: 0, denominator: n, wholes: w, lay: 'row', bare: true }; };
  var bar = ccMount(L.base, X0 - 6 * k, Y - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: vals(1) }, function (d) {
    if (d.interaction !== 'shade' || !parted || !canTap) return; var key = String(d.args.part), on = d.args.on === 'on' || (d.args.on === 'toggle' && !ctx.picks.has(key));
    if (on) ctx.picks.add(key); else ctx.picks.delete(key); btns(); busy = busy.then(function () { return bar.interact('shade', { part: d.args.part, on: on ? 'on' : 'off' }); });
  });
  var cellOf = function (j) { return bar.host.querySelector('[data-cc-part=cell][data-i="' + j + '"]'); }, isOn = function (j) { var f = cellOf(+j); return !!f && f.getAttribute('fill') !== 'var(--cc-surface)'; };
  function btns() { if (canTap && parted) ccCellBtns(bar, String, function (j) { return 'Piece ' + (j + 1) + ', whole ' + (Math.floor(j / c) + 1); }, ctx); }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0(); if (parted) was.forEach(function (key) { if (/^\d+$/.test(key)) bar.interact('shade', { part: +key, on: 'off' }); }); btns(); };
  var cutLn = [];
  function partNow() { if (parted) return; parted = true; bar.update({ values: Object.assign(vals(c), { shadeable: canTap, shaded: [] }) }); cutLn.forEach(function (l) { l.parentNode && l.parentNode.removeChild(l); }); cutLn = []; btns(); }
  function shadeIds(ids) { return ids.reduce(function (p, j) { return p.then(function () { return bar.interact('shade', { part: +j, on: 'on' }); }); }, busy); }
  var all = range(w * c).map(function (j) { return num(L.labels, cx(+j), Y + Hh + 26, +j + 1); }), ins = [];
  var fr = hide(fracText(L.labels, 60, 246 + dy, t, c, { size: 30 })), eq = hide(el('text', { class: 'vm-t lg', x: 118, y: 256 + dy, 'aria-hidden': 'true' }, L.labels, '=')), full = Math.floor(t / c), rem = t % c;
  var mixed = rem ? hide(fracText(L.labels, 200, 246 + dy, rem, c, { size: 30, whole: full || null })) : hide(el('text', { class: 'vm-t lg', x: 180, y: 256 + dy, 'aria-hidden': 'true' }, L.labels, String(full)));
  (function () { var gp = workGap(svg, 30), x = 20, wf = fw(fr); moveFrac(fr, x + wf / 2); x += wf + gp; eq.setAttribute('x', x + 9); x += 18 + gp; if (mixed._n) { var whw = mixed._whole ? mixed._whole.getBBox().width + 0.25 * 30 : 0; moveFrac(mixed, x + whw + fw(mixed) / 2); var lx = mixed._whole ? mixed._whole.getBBox().x : x; moveFrac(mixed, mixed._x + (x - lx)); } else mixed.setAttribute('x', x + 10); [fr, eq, mixed].forEach(function (e, i) { e.setAttribute('data-expr', 'mix'); e.setAttribute('data-expr-i', i); }); })();
  var brk = [], blab = [];
  for (i = 0; i < full; i++) { brk.push(hide(el('path', { class: 'vm-brace', d: 'M' + wx(i) + ' ' + (Y - 8) + 'v-12H' + (wx(i) + ww) + 'v12' }, L.edges))); blab.push(hide(el('text', { class: 'vm-t', x: wx(i) + ww / 2, y: Y - 28, 'aria-hidden': 'true' }, L.labels, '1'))); }
  if (rem) { var rx = wx(full); brk.push(hide(el('path', { class: 'vm-brace', d: 'M' + rx + ' ' + (Y - 8) + 'v-12H' + (rx + rem * pw) + 'v12' }, L.edges))); blab.push(hide(fracText(L.labels, rx + rem * pw / 2, Y - 50, rem, c, { size: 18 }))); }
  /* pass: the next share, a second bar of the same wholes standing empty, only its first whole shown, and its words */
  var share = v.pass ? ccMount(L.base, X0 - 6 * k, Y2 - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: c, wholes: w, lay: 'row', bare: true, unshaded: 'hidden' } }) : null, shareT = null, passed = false;
  if (share) { hide(share.fo); Array.prototype.forEach.call(share.host.querySelectorAll('[data-cc-part=whole]'), function (e) { if (e.getAttribute('data-k') !== 'whole0') e.style.display = 'none'; }); shareT = hide(el('text', { class: 'vm-t sm mut start', x: X0, y: Y2 + Hh + 24, 'aria-hidden': 'true' }, L.labels, 'the next share')); }
  function passOne() { if (!share || passed) return Promise.resolve(); passed = true; var j = Math.max(0, t - 1), from = cellOf(j), x = wx(Math.floor(j / c)) + (j % c) * pw;
    var cp = el('g', { class: 'vm-lay' }, L.edges), d0 = rectD(x, Y, pw, Hh), fp = el('path', { d: d0, class: 'vm-flap-front' }, cp); fp.style.fill = 'var(--cc-fill2)'; el('path', { d: d0, class: 'vm-pe' }, cp);
    if (from) from.style.opacity = 0;   /* the piece leaves its whole: its part let go, the whole's outline round the gap */
    return M.bringIn(share.fo).then(function () { return M.bringIn(shareT); }).then(function () { return M.moveAway(cp, { dx: X0 - x, dy: Y2 - Y, lift: 30 }); })
      .then(function () { return share.interact('shade', { part: 0, on: 'on' }); }).then(function () { if (cp.parentNode) cp.parentNode.removeChild(cp); }); }
  if (P.hidden) hide(bar.fo);
  /* the cut: Books' knife along each whole's lines, whole after whole (or together, as the player's cut style says); each cut stays drawn until the bar takes its parts */
  function cutAll() { if (parted) return Promise.resolve(); if (M.reduced()) { partNow(); return Promise.resolve(); }
    return M.eachCut(range(w), function (q) { var cuts = []; for (var j = 1; j < c; j++) { var x = wx(+q) + j * pw; cuts.push({ x1: x, y1: Y - 14, x2: x, y2: Y + Hh }); }
      return M.interactions.slice({ layer: L.tool, cuts: cuts, tool: 'knife', material: 'pizza', onCut: function (j) { var x = cuts[j].x1; cutLn.push(line(L.edges, x, Y, x, Y + Hh)); return null; } }); }).then(partNow); }
  return { vb: [BW, H], base: [bar.fo], retryAt: 'take', answer: function () { return v.group === false ? [fr] : [fr, eq, mixed]; },
    pickEls: function (key) { return /^\d+$/.test(String(key)) ? [cellOf(+key)].filter(Boolean) : []; },
    say: { take: 'shades ' + t + ' pieces of ' + c + ' in a whole, numbers them and writes ' + t + '/' + c, group: 'groups the pieces into wholes: ' + (full ? full + ' whole' + (full > 1 ? 's' : '') : '') + (rem ? (full ? ' and ' : '') + rem + '/' + c : '') }, steps: {
      open: function () { return P.hidden ? M.bringIn(bar.fo) : Promise.resolve(); },
      cut: cutAll,
      take: function () {   // shade the pieces taken (the child's picks, or the right ones), number every piece below, number the shaded ones inside, then the fraction from the last two numerals
        return cutAll().then(function () { var mine = Array.from(ctx.picks).map(String).filter(function (x) { return /^\d+$/.test(x); }), ids = mine.length ? mine : right;
          return busy.then(function () { return shadeIds(ids.filter(function (j) { return !isOn(j); })); }).then(function () { if (!mine.length) { right.forEach(function (j) { ctx.picks.add(j); }); btns(); } return ids; }); })
          .then(function (ids) { return M.countBadge(all, { keep: true }).then(function () { ins.forEach(function (x) { x.parentNode && x.parentNode.removeChild(x); }); ins = ids.map(function (j, q) { return num(L.labels, cx(+j), Y + Hh / 2 + 6, q + 1, 'act'); }); return M.countBadge(ins, { keep: true }); }); })
          .then(function () { setFrac(fr, ins.length, c); return travel(svg, L, [ins[ins.length - 1], all[c - 1]], fr); });
      },
      group: function () { if (v.group === false) return Promise.resolve(); return brk.reduce(function (pr, b, q) { return pr.then(function () { return M.draw(b); }).then(function () { return blab[q]._n ? writeFrac(blab[q]) : M.bringIn(blab[q]); }); }, Promise.resolve()).then(function () { return M.bringIn(eq); }).then(function () { return mixed._n ? writeFrac(mixed) : M.bringIn(mixed); }); },
      pass: function () { return cutAll().then(passOne); },   /* MOVE-AWAY into the next share, drawn inside the board */
      judge: function () { return cutAll().then(function () { return ccJudgeParts(ctx, function (j) { return passed && +j === Math.max(0, t - 1) ? share.host.querySelector('[data-cc-part=cell][data-i="0"]') : cellOf(j); }, right, shadeIds); }); } } };   /* a piece passed on is judged where it now lies */
};

/* MO-02 fill on Content Canvas (G5 method 6; Canvas 2026-12-01, #2: unshaded: hidden). The same values, steps and picks as Books' mo2Fill: every whole is Content Canvas's
   own, standing empty (its dashed outline, no cut drawn) until its pieces are shaded in. A round whole is one fraction · circle; bar wholes are one fraction · bar to a row
   (lay: row, up to 6), every row the same size, its wholes past the last never shown. A piece put in is carried by Books' lay (a copy of the piece) into its slot, where the
   whole's own part is shaded in under it. light is Content Canvas's tint on the last whole's parts. The waiting pieces and lots are the child's buttons, the numerals,
   braces, counts and the written amount stay Books'. Halves fill left then right, other pieces round from the top, as Books' scene does. */
CC['MO-02:fill'] = function (svg, v, P, ctx) {
  var F = v.fill, d = F.piece, circ = F.shape !== 'bar', lots = Array.isArray(F.lots) ? F.lots.map(function (l) { return { name: l.name || '', n: +l.n }; }) : null;
  var N = lots ? lots.reduce(function (a, l) { return a + l.n; }, 0) : +F.count, W = Math.max(1, Math.ceil(N / d)), full = Math.floor(N / d), rem = N % d;
  svg.setAttribute('data-material', F.material || (circ ? 'pizza' : 'paper'));
  var L = layers(svg), per = Math.min(W, 6), rows = Math.ceil(W / per), cell = 408 / per, r = Math.min(46, cell / 2 - 10), y0 = 46, i;
  var wwc = (400 - 12 * (per - 1)) / per, kb = (per === 1 ? 280 : Math.min(408, per * 160)) / 412, hh = circ ? 2 * r : 80 * kb, rowH = hh + 46;
  var numbered = circ ? r >= 30 && d <= 4 : wwc * kb / d >= 26;   /* each piece numbered as it lands where its slot has room (STEP.32) */
  var A0 = d === 2 ? 90 : -90, slotOf = function (q) { return circ && d === 2 ? 1 - q : q; };   /* halves fill left then right; Canvas's circle counts its parts from the top */
  function inRow(row) { return Math.min(per, W - row * per); }
  function rowLeft(row) { return (BW - (inRow(row) * wwc + (inRow(row) - 1) * 12) * kb) / 2; }   /* a bar row's first whole, the row's shown wholes centred */
  function geo(k) { var row = Math.floor(k / per), col = k % per, cy = y0 + row * rowH + hh / 2;
    if (circ) return { cx: (BW - inRow(row) * cell) / 2 + (col + 0.5) * cell, cy: cy, hw: r, hh: r };
    var x0 = rowLeft(row) + col * (wwc + 12) * kb; return { cx: x0 + wwc * kb / 2, cy: cy, hw: wwc * kb / 2, hh: hh / 2, x0: x0 }; }
  function wc(k) { var g = geo(k); return [g.cx, g.cy]; }
  function slotC(k, q) { var g = geo(k); if (circ) { var m = (A0 + (q + 0.5) * 360 / d) * RAD; return [g.cx + 0.6 * r * Math.cos(m), g.cy + 0.6 * r * Math.sin(m)]; } return [g.x0 + (q + 0.5) * 2 * g.hw / d, g.cy]; }
  /* the wholes: Content Canvas's, empty; laid at open are shaded at once */
  var pre = Math.min(+F.laid || 0, N), shadedOf = function (k) { var s = []; for (var q = 0; q < d && k * d + q < pre; q++) s.push(circ ? slotOf(q) : (k % per) * d + q); return s; };
  var comps = [], wEls = [];
  if (circ) for (i = 0; i < W; i++) { var c0 = wc(i), kc = r / 82; comps.push(ccMount(L.base, c0[0] - 88 * kc, c0[1] - 88 * kc, 176 * kc, 176, 176, { type: 'fraction', variant: 'circle', values: { numerator: 0, denominator: d, bare: true, unshaded: 'hidden', shaded: shadedOf(i) } })); wEls.push(comps[i].fo); }
  else for (i = 0; i < rows; i++) { var sh = []; for (var k2 = i * per; k2 < Math.min(W, (i + 1) * per); k2++) sh = sh.concat(shadedOf(k2));
    comps.push(ccMount(L.base, rowLeft(i) - 6 * kb, y0 + i * rowH - 7 * kb, 412 * kb, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: d, wholes: per, lay: 'row', bare: true, unshaded: 'hidden', shaded: sh } }));
    for (var q2 = 0; q2 < per; q2++) { var we = comps[i].host.querySelector('[data-cc-part=whole][data-k="whole' + q2 + '"]'); if (i * per + q2 < W) wEls.push(we); else if (we) we.style.display = 'none'; } }
  function compOf(k) { return circ ? comps[k] : comps[Math.floor(k / per)]; }
  function partOf(k, q) { return circ ? slotOf(q) : (k % per) * d + q; }
  function cellAt(k, q) { return compOf(k).host.querySelector('[data-cc-part=cell][data-i="' + partOf(k, q) + '"]'); }
  var yT = y0 + rows * rowH + 10, items = [], pcs = [], heaps = [], j;
  /* the pieces waiting: one tray of loose pieces, or one button per lot (Books' buttons, as before; a piece in Content Canvas's shaded tint) */
  var x0 = 8, xr = BW - 8, px = x0 + 6, py = yT + 10, lineH = 0, bw = 2 * geo(0).hw, bh = 2 * geo(0).hh, tr = circ ? Math.min(r, 34) : 0, tw = circ ? 0 : Math.min(bw / d, 70), th = circ ? 0 : Math.min(bh, 46);
  function pieceAt(x, y) { if (circ) return { D: sectorD(x, y, tr, -90 - 180 / d, -90 + 180 / d), c: [x, y], s: tr / r }; return { D: rectD(x - tw / 2, y - th / 2, tw, th), c: [x, y], s: tw / (bw / d) }; }
  if (!lots) {
    for (i = 0; i < N; i++) { var sw = Math.max(circ ? 2 * tr * (d === 2 ? 1 : Math.sin(Math.PI / Math.max(d, 2))) : tw, 60), sh2 = Math.max(circ ? tr : th, 60);
      if (px + sw > xr - 6 && px > x0 + 6) { px = x0 + 6; py += lineH + 10; lineH = 0; }
      var pp = pieceAt(px + sw / 2, py + (circ ? sh2 * 0.5 + tr * 0.5 : sh2 / 2)), g = partG(L, String(i), 'Piece ' + (i + 1) + ', one ' + (ORD[d] ? ORD[d][0] : 'part'), pp.D, pp.c, ctx, { edges: pp.D, pad: !tap(sw, sh2) });
      g._path.style.fill = 'var(--cc-fill2)'; var nm = fracText(L.labels, pp.c[0], pp.c[1] + (circ ? -tr * 0.35 : 0), 1, d, { size: 13 }); pcs.push({ k: String(i), n: 1, g: g, nm: nm, at: pp, laid: 0 }); items.push(g, nm); px += sw + 8; lineH = Math.max(lineH, sh2); }
  } else {
    var hw = Math.max(60, Math.min(132, (xr - x0 - 12 - (lots.length - 1) * 8) / Math.min(lots.length, 3)));
    lots.forEach(function (l, li) { if (px + hw > xr - 6 && px > x0 + 6) { px = x0 + 6; py += lineH + 10; lineH = 0; }
      var bx = px, by = py, hh2 = 70, box = rectD(bx, by, hw, hh2), g = partG(L, 'L' + li, (l.name ? l.name + ': ' : '') + l.n + ' pieces of one ' + (ORD[d] ? ORD[d][0] : 'part'), box, [bx + hw / 2, by + hh2 / 2], ctx, { edges: box });
      g._path.style.fill = 'var(--cc-surface)'; var pp = pieceAt(bx + 26, by + hh2 / 2 + (circ ? tr * 0.3 : 0)); var ic = el('path', { d: pieceAt(bx + 26, by + hh2 / 2 + (circ ? 8 : 0)).D, class: 'vm-pf' }, L.labels); ic.style.fill = 'var(--cc-fill2)'; ic.style.transform = 'scale(1)';
      var t1 = el('text', { class: 'vm-t sm start', x: bx + 50, y: by + 26, 'aria-hidden': 'true' }, L.labels, l.name || ''), t2 = el('text', { class: 'vm-t sm start', x: bx + 50, y: by + 50, 'aria-hidden': 'true' }, L.labels, l.n + (l.n === 1 ? ' piece' : ' pieces'));
      heaps.push({ k: 'L' + li, n: l.n, g: g, nm: null, at: pp, laid: 0, deco: [ic, t1, t2] }); items.push(g, ic, t1, t2); px += hw + 8; lineH = Math.max(lineH, hh2); });
    pcs = heaps;
  }
  var trayR = el('rect', { class: 'vm-group', x: x0, y: yT, width: xr - x0, height: py + lineH + 10 - yT, rx: 12 }, L.base), H = Math.round(py + lineH + 26);
  var layL = el('g', {}, L.edges), filled = 0, nums = [], shownW = 1;
  for (i = 1; i < W; i++) hide(wEls[i]);
  function bringWhole(k) { if (k < shownW || k >= W) return Promise.resolve(); shownW = k + 1; return M.bringIn(wEls[k]); }
  function layPiece(src) {
    if (filled >= N) return Promise.resolve();
    var k = Math.floor(filled / d), q = filled % d, idx = ++filled, c = wc(k), g0 = geo(k);
    var mv = el('g', { class: 'vm-lay' }, layL), pa = el('path', { d: src.at.D, class: 'vm-flap-front' }, mv); pa.style.fill = 'var(--cc-fill2)'; el('path', { d: src.at.D, class: 'vm-pe' }, mv);
    var to, ang = 0, sc = src.at.s || 1;
    if (circ) { to = [c[0] - src.at.c[0], c[1] - src.at.c[1]]; ang = A0 + 90 + (q + 0.5) * 360 / d; } else { var t = slotC(k, q); to = [t[0] - src.at.c[0], t[1] - src.at.c[1]]; }
    if (Math.abs(sc - 1) > 0.01) { pa.setAttribute('d', circ ? sectorD(src.at.c[0], src.at.c[1], r, -90 - 180 / d, -90 + 180 / d) : rectD(src.at.c[0] - g0.hw / d, src.at.c[1] - g0.hh, 2 * g0.hw / d, 2 * g0.hh)); mv.lastChild.setAttribute('d', pa.getAttribute('d')); }
    var lay = M.interactions.lay({ layer: layL, el: mv, c: src.at.c, to: to, angle: ang });
    return bringWhole(k).then(function () { return lay.go(); })
      .then(function () { return compOf(k).interact('shade', { part: partOf(k, q), on: 'on' }); }).then(function () { lay.remove ? lay.remove() : null; if (mv.parentNode) mv.parentNode.removeChild(mv); })   /* the whole's own part, shaded in under the copy */
      .then(function () { if (!numbered) return null; var tc = slotC(k, q), nm = num(L.labels, tc[0], tc[1] + 6, idx); nums.push(nm); M.sound('tick'); return M.bringIn(nm); })
      .then(function () { if (filled % d === 0 && filled < N) return bringWhole(k + 1); });
  }
  function laySrc(p) { if (!p || p.laid >= p.n) return Promise.resolve(); var left = [], z;   /* a lot's pieces go in as one beat (KIT.120): the first, then the rest together */
    for (z = p.laid; z < p.n; z++) left.push(z);
    p.laid = p.n; p.g.style.opacity = 0.35; if (p.nm) p.nm.style.opacity = 0.35; (p.deco || []).forEach(function (e) { e.style.opacity = 0.35; });
    return M.copies(left, function () { return layPiece(p); }); }
  function picks() { return Array.from(ctx.picks).map(String).filter(function (k) { return pcs.some(function (p) { return p.k === k; }); }); }
  function byKey(k) { return pcs.filter(function (p) { return p.k === String(k); })[0]; }
  function layList(keys) { var chain = Promise.resolve(); keys.forEach(function (k) { chain = chain.then(function () { return laySrc(byKey(k)); }); }); return chain; }
  var braced = 0, counted = 0, cntEls = [];
  function fullNow() { return Math.floor(filled / d); }
  function brace(i) { var g = geo(i), bot = g.cy + g.hh;
    var b = hide(el('path', { class: 'vm-brace', d: circ ? 'M' + (g.cx - r) + ' ' + (bot + 8) + 'q0 10 10 10H' + (g.cx + r - 10) + 'q10 0 10 -10' : 'M' + (g.cx - g.hw) + ' ' + (bot + 8) + 'v10H' + (g.cx + g.hw) + 'v-10' }, L.edges));
    var t = hide(el('text', { class: 'vm-t', x: g.cx, y: bot + 38, 'aria-hidden': 'true' }, L.labels, '1')); return M.draw(b).then(function () { return M.bringIn(t); }); }
  var partLab = null;
  H += 70; var wy = H - 28, sumT = null, mixF = null;
  function writeEls() { var f = fullNow(), k = filled % d;
    if (sumT) { [sumT, mixF].forEach(function (e) { if (e && e.parentNode) e.parentNode.removeChild(e); }); }
    sumT = hide(el('text', { class: 'vm-t lg', x: BW / 2, y: wy, 'aria-hidden': 'true' }, L.labels, k ? (f ? f + ' + ' + k + '/' + d + ' = ' : '') : String(f))); mixF = null;
    if (k && f) { sumT.style.textAnchor = 'end'; sumT.setAttribute('x', BW / 2 + 20); mixF = hide(fracText(L.labels, BW / 2 + 60, wy - 10, k, d, { size: 24, whole: f })); }
    else if (k) { sumT.textContent = ''; mixF = hide(fracText(L.labels, BW / 2, wy - 10, k, d, { size: 24 })); } }
  writeEls();
  var opening = [wEls[0], trayR].concat(items); if (P.hidden) opening.forEach(hide);
  /* laid at open: the parts are drawn shaded (above), here only the count, the numerals and the wholes shown */
  (function () { for (var z = 0; z < pre; z++) { var p = pcs.filter(function (x) { return x.laid < x.n; })[0]; if (!p) break; p.laid++; var k = Math.floor(filled / d), q = filled % d; filled++;
      var tc = slotC(k, q); if (numbered) show(num(L.labels, tc[0], tc[1] + 6, filled)); if (p.laid >= p.n) p.g.style.opacity = 0.35; if (k > 0) show(wEls[k]); var nx = filled % d === 0 && k + 1 < W; if (nx) show(wEls[k + 1]); shownW = Math.max(shownW, k + (nx ? 2 : 1)); } })();
  var right = pcs.map(function (p) { return p.k; });
  return { vb: [BW, H], base: opening, retryAt: 'judge', shapeKinds: ['lay'], fills: { piece: d, count: N, wholes: full, part: rem },
    answer: function () { return mixF ? [sumT, mixF] : [sumT]; },
    canPlay: function (kind, key) { return kind === 'lay' && !!byKey(key); }, shape: function (kind, key) { if (kind === 'lay' && byKey(key)) return laySrc(byKey(key)); return Promise.reject(new Error(kind + ':' + key + ': MO-02 fill plays lay:<piece> (' + right.join(', ') + ')')); },
    pickEls: function (k) { var p = byKey(k); return p ? [p.g, p.g._edges] : []; },
    say: { lay: 'puts the pieces into the wholes, one at a time; a whole holding ' + d + ' is full and the next starts a new one', group: 'braces each full whole: 1', count: 'counts the full wholes: ' + full, light: rem ? 'lights the part left: ' + rem + '/' + d : 'nothing is left over', write: 'writes ' + (rem ? (full ? full + ' + ' + rem + '/' + d + ' = ' + full + ' ' + rem + '/' + d : rem + '/' + d) : String(full)), judge: 'taps the pieces' },
    steps: {
      open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      lay: function () { var ks = picks(); return layList(ks.length ? ks : right); },
      group: function () { var f = fullNow(), chain = Promise.resolve(); for (var i = braced; i < f; i++) (function (i) { chain = chain.then(function () { return brace(i); }); })(i); braced = Math.max(braced, f); return chain; },
      count: function () { var f = fullNow(); for (var i = counted; i < f; i++) { var g = geo(i); cntEls.push(num(L.labels, g.cx - g.hw + 4, g.cy - g.hh + 2, i + 1, 'act')); } counted = Math.max(counted, f); return M.countBadge(cntEls, { keep: true }); },
      light: function () { var f = fullNow(), k = filled % d; if (partLab) return Promise.resolve();
        if (!k) { writeEls(); return M.typeIn(sumT, sumT.textContent); }   /* nothing left: the amount is the full wholes, written (STEP.41: this step settles it) */
        var g = geo(f), cells = []; for (j = 0; j < k; j++) { var ce = cellAt(f, j); if (ce) cells.push(ce); }
        partLab = hide(fracText(L.labels, g.cx, g.cy + g.hh + 30, k, d, { size: 18 }));
        M.sound('brush'); return Promise.resolve(ContentCanvas.tint(cells, 'pink')).then(function () { return writeFrac(partLab); }); },   /* Content Canvas's tint on the part left (its shaded fill in another hue) */
      write: function () { writeEls(); return (sumT.textContent ? M.typeIn(sumT, sumT.textContent) : Promise.resolve()).then(function () { return mixF ? writeFrac(mixF) : null; }); },
      judge: function () { var ks = picks(); return judgeAll(ctx, pcs.map(function (p) { return p.g; }), right, ks.length ? ks : right); } } };
};

/* MO-02 compare on Content Canvas (G5 M08, M09): one fraction · bar (lay: row) for each row, every row the same wholes, each whole in the fraction's d parts; take:<r>
   is the bar's own shade, part after part from the left and on into the next whole; the reference line, the names, where each run ends, the braces and the count of
   wholes stay Books', placed on the bars' geometry. A bar in a row holds 32 parts to a whole (Canvas 2026-12-01, #2), so every bottom number (2 to 31) is Canvas's. */
CC['MO-02:compare'] = function (svg, v, P, ctx) {
  svg.setAttribute('data-material', 'pizza');
  var L = layers(svg), pair = v.pair || [[8, 7], [9, 15]], ref = v.ref === 0.5 ? 0.5 : 1, names = v.names || null, i;
  var w = Math.min(4, Math.max(1, v.wholes || 0, Math.max.apply(null, pair.map(function (f) { return Math.ceil(f[0] / f[1]); })))), X0 = 92, WT = 336, kk = WT / 400, gap = 12 * kk, ww = (WT - (w - 1) * gap) / w, Hh = 80 * kk, Y0 = 70, DY = 112 + (Hh - 46);
  var rows = pair.map(function (f, r) {
    var n = f[0], d = f[1], y = Y0 + r * DY, pw = ww / d, lab;
    var bar = ccMount(L.base, X0 - 6 * kk, y - 7 * kk, 412 * kk, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: d, wholes: w, lay: 'row', bare: true } });
    lab = fracText(L.labels, 40, y + Hh / 2, n, d, { size: 22 });
    var nm = names ? el('text', { class: 'vm-t sm mut', x: 40, y: y - 10, 'aria-hidden': 'true' }, L.labels, names[r]) : null;
    var val = n / d, side = val > ref ? 'more than ' : val === ref ? 'exactly ' : 'less than ', refW = ref === 1 ? '1' : '1/2';
    var endX = X0 + Math.floor((n - 1) / d) * (ww + gap) + ((n - 1) % d + 1) * pw;
    var lx = Math.max(endX, X0 + (ref === 1 ? ww : ww / 2)) + 8, say = hide(el('text', { class: 'vm-t sm', x: lx > BW - 96 ? BW - 4 : lx, y: y + Hh + 22, 'aria-hidden': 'true' }, L.labels, side + refW)); say.style.textAnchor = lx > BW - 96 ? 'end' : 'start';   /* right of both the run's end and the line, so it never sits across the line */
    var full = Math.floor(n / d), brk = [], bl = [];
    for (i = 0; i < full; i++) { var bx = X0 + i * (ww + gap); brk.push(hide(el('path', { class: 'vm-brace', d: 'M' + bx + ' ' + (y - 6) + 'v-10H' + (bx + ww) + 'v10' }, L.edges))); bl.push(hide(el('text', { class: 'vm-t sm', x: bx + ww / 2, y: y - 22, 'aria-hidden': 'true' }, L.labels, '1'))); }
    var cnt = hide(el('text', { class: 'vm-t sm', x: X0 + WT, y: y + Hh + 22, 'aria-hidden': 'true' }, L.labels, full + (full === 1 ? ' whole' : ' wholes') + (n % d ? ' and ' + (n % d) + '/' + d : ''))); cnt.style.textAnchor = 'end';
    return { n: n, d: d, bar: bar, lab: lab, nm: nm, say: say, brk: brk, bl: bl, cnt: cnt, side: side + refW, full: full, taken: false };
  });
  var rx = X0 + (ref === 1 ? ww : ww / 2), yTop = Y0 - 34, yBot = Y0 + DY * (pair.length - 1) + Hh + 34;
  var refLn = el('line', { x1: rx, y1: yTop, x2: rx, y2: yBot, class: 'vm-ln ref' }, L.labels);   /* over the bars (their own drawing sits in the base layer) */
  var refLab = ref === 1 ? el('text', { class: 'vm-t', x: rx, y: yBot + 22, 'aria-hidden': 'true' }, L.labels, '1') : fracText(L.labels, rx, yBot + 24, 1, 2, { size: 18 });
  var H = yBot + 54, base = [];
  rows.forEach(function (R) { base = base.concat([R.bar.fo, R.lab]); if (R.nm) base.push(R.nm); });
  base.push(refLn, refLab);
  if (P.hidden) base.forEach(hide);
  var take = function (r) { var R = rows[r]; if (!R || R.taken) return Promise.resolve(); R.taken = true; var ch = Promise.resolve(); for (var j = 0; j < R.n; j++) (function (j) { ch = ch.then(function () { return R.bar.interact('shade', { part: j, on: 'on' }); }); })(j); return ch.then(function () { return M.fadeIn([R.say]); }); };
  var group = function (r) { var R = rows[r]; if (!R || !R.full) return Promise.resolve(); return R.brk.reduce(function (pr, b, j) { return pr.then(function () { return M.draw(b); }).then(function () { return M.bringIn(R.bl[j]); }); }, Promise.resolve()).then(function () { return M.leave([R.say]); }).then(function () { return M.fadeIn([R.cnt]); }); };
  return { vb: [BW, H], base: base, retryAt: null, answer: function () { return []; },
    say: (function () { var o = { take: 'takes each fraction’s pieces along its row and says where it ends: ' + rows.map(function (R) { return R.n + '/' + R.d + ' ' + R.side; }).join('; '), group: 'braces each full whole and counts the wholes: ' + rows.map(function (R) { return R.n + '/' + R.d + ' makes ' + R.full; }).join(', ') };
      rows.forEach(function (R, r) { var who = names && names[r] ? names[r] + '’s' : null, fr = words(R.n, R.d), rem = R.n % R.d;
        o['take:' + r] = (who ? who + ' pieces are laid along the bar: ' + fr + ', ' : 'The pieces of ' + fr + ' are laid along the bar: ') + R.side;
        o['group:' + r] = R.full ? (who ? who + ' full wholes' : 'The full wholes of ' + fr) + ' are grouped: ' + R.full + (R.full === 1 ? ' whole' : ' wholes') + (rem ? ' and ' + words(rem, R.d) : '')
          : (who ? who + ' pieces' : 'The pieces of ' + fr) + ' make no full whole to group'; });
      return o; })(),
    steps: {
      open: function () { return P.hidden ? Promise.all(base.map(function (b) { return M.bringIn(b); })) : Promise.resolve(); },
      take: function () { return take(0).then(function () { return take(1); }); }, 'take:0': function () { return take(0); }, 'take:1': function () { return take(1); },
      group: function () { return group(0).then(function () { return group(1); }); }, 'group:0': function () { return group(0); }, 'group:1': function () { return group(1); },
      judge: function () { return Promise.resolve({ ok: true }); } } };
};

/* MO-13 on Content Canvas's tape · double-scale (Canvas 2026-12-01: shown, split, match, take). One bar, the amount above and the per cent below: it opens at its
   ends (0% and 100%, 0 and the whole); split draws the ticks and the per cents, match the amounts over them, take fills the bar to the per cent asked and writes it bold
   on both scales. Books frames the matched pair and writes the working line (25% of 80 = 20), as before. The tape's amount goes to 10^15 (Canvas 2026-12-01, #2), the
   kit's own limit for the whole, so nothing falls back to Books' scene. */
CC['MO-13'] = function (svg, v, P, ctx) {
  var L = layers(svg), whole = v.whole || 80, pc = v.percent || 25, n = Math.round(100 / pc), Y0 = 24, stage = 'ends';
  var fmt = function (x) { return String(Math.round(x * 100) / 100); }, ans = fmt(whole * pc / 100), amT = []; for (var i = 1; i < n; i++) amT.push(fmt(i * whole / n));
  var sc = ccMount(L.base, 0, Y0, BW, 440, 154, { type: 'tape', variant: 'double-scale', values: { amount: whole, unit: '', step: pc, filled: 0, spans: [], shown: 'ends' } });
  sc.fo.setAttribute('data-figure', ''); sc.fo.setAttribute('data-fig-box', '60 380');
  var frame = el('rect', { class: 'vm-frame', x: 0, y: 0, width: 10, height: 10, 'aria-hidden': 'true' }, L.labels);
  var ey = Y0 + 154 + 50, H = ey + 40;
  var ex = exprRow(svg, L, BW / 2, ey, [{ t: pc + '%' }, { t: 'of' }, { t: fmt(whole) }, { t: '=', sign: true }, { t: ans }], 24, 'pct');
  if (P.hidden) hide(sc.fo);
  var split = function () { if (stage !== 'ends') return Promise.resolve(); stage = 'percent'; return sc.interact('split'); };
  var match = function () { return split().then(function () { if (stage !== 'percent') return null; stage = 'all'; return sc.interact('match'); }); };
  var take = function () { return match().then(function () { if (stage === 'taken') return null; stage = 'taken'; return sc.interact('take', { to: pc }); })
    .then(function () { var vals = Array.prototype.slice.call(sc.host.querySelectorAll('text[data-cc-part=value]')), b = vals.length && M.boxIn(svg, vals); if (!b) return null; return M.focusFrame(frame, [b[0] - 10, b[1] - 8, b[2] + 20, b[3] + 16]); }); };
  return { vb: [BW, H], base: [sc.fo], retryAt: null, answer: function () { return ex; },
    say: { split: 'splits 100% into ' + n + ' equal parts of ' + pc + '%', match: 'finds each part’s amount: ' + amT.join(', '), take: 'takes ' + pc + '%: it lines up with ' + ans, write: 'writes ' + pc + '% of ' + fmt(whole) + ' = ' + ans }, steps: {
      open: function () { return P.hidden ? M.bringIn(sc.fo) : Promise.resolve(); },
      split: split, match: match, take: take,
      write: function () { return take().then(function () { return Promise.all(ex.map(function (e) { return M.fadeIn([e]); })); }); },
      judge: function () { return Promise.resolve(M.judge(ex, 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; }); } } };
};

/* ================= MO-03, MO-11 and MO-12 on Content Canvas (closing plan C, 1 Dec 2026; Canvas 2026-12-01, journey_studio_mcpiser#752) ================= */
/* a Content Canvas figure · cut-shape square, side 200 in its own 440 x 280 space ((120, 32) to (320, 232)), mounted so it lands on Books' square (X, Y, side S) */
var CC_SQ = { outline: 'polygon', vertices: [[120, 32], [320, 32], [320, 232], [120, 232]] };
function ccSquare(layer, X, Y, S, values, onAct) { var k = S / 200, h = ccMount(layer, X - 120 * k, Y - 32 * k, 440 * k, 440, 280, { type: 'figure', variant: 'cut-shape', values: Object.assign({}, CC_SQ, values || {}) }, onAct); h.piece = function (i) { return h.host.querySelector('[data-cc-part=cell][data-i="' + i + '"]'); }; return h; }
function ccFracs(n) { var a = []; for (var i = 1; i < n; i++) a.push(i / n); return a; }

/* MO-03 on Content Canvas's figure · cut-shape: the square is Canvas's own, cut into columns for the second fraction (cutAt) and those columns tinted gold (tint), then
   into rows and the part of the tinted columns in the first fraction's rows hatched pink, the part of a part; its cells are the cut's pieces and take the child's taps
   (shadePiece, Books' ring round a pick, since a tinted cell hides the shading under it); Check is Content Canvas's judge, its mark in the cell's lower corner, clear of the counts. The braces, the fractions
   beside them, the answer cells' mark, the counts and the written product stay Books', on the square's geometry. Every value the kit allows (20 cells at most) draws here; only a value past it would go to Books' scene. */
function mo3Canvas(v) { var r = v.rows || 2, c = v.cols || 3, sr = v.shadeRows || 1, sc = v.shadeCols || 1; return r * c >= 1 && r * c <= 24 && sr <= r && sc <= c; }   // the kit allows 20 cells at most (KIT.39): every value it allows
CC['MO-03'] = function (svg, v, P, ctx) {
  var L = layers(svg), rows = v.rows || 2, cols = v.cols || 3, sr = v.shadeRows || 1, sc = v.shadeCols || 1, S = 220, X = (BW - S) / 2, Y = 92, cw = S / cols, ch = S / rows, r, c, N = rows * cols, canTap = tap(cw, ch);
  var ey = Y + S + 52, H = ey + 40, HUE_A = 'gold', HUE_B = 'pink', cutCols = false, cutRows = false, busy = Promise.resolve();
  /* the whole, unseen, under the Canvas square: Books' count finds it as the thing counted (wholeOf), so every earlier count in it steps back, as on Books' own square */
  var room = el('rect', { x: X, y: Y, width: S, height: S, fill: 'transparent', 'pointer-events': 'none', 'aria-hidden': 'true' }, L.base);
  var sq = ccSquare(L.base, X, Y, S, {}, function (d) {
    if (d.interaction !== 'shadePiece' || !cutRows || !canTap) return; var key = String(d.args.part), on = d.args.on === 'on';
    if (on) ctx.picks.add(key); else ctx.picks.delete(key); cellBtns(); busy = busy.then(function () { return sq.interact('shadePiece', { part: d.args.part, on: on ? 'on' : 'off' }); });
  });
  sq.fo.setAttribute('data-figure', ''); sq.fo.setAttribute('data-fig-box', X + ' ' + (X + S));
  var unit = el('text', { class: 'vm-t sm mut', x: X + S, y: Y - 12, 'aria-hidden': 'true' }, L.labels, '1 whole'); unit.style.textAnchor = 'end';
  var ctr = function (k) { return [X + (k % cols + .5) * cw, Y + (Math.floor(k / cols) + .5) * ch]; };
  /* a numeral names the cell it counts (data-cell): Books' count steps it back to that cell's corner, as on Books' own cells, which the Canvas square's cells are not */
  var inCell = function (e, k) { var p = ctr(k); e.setAttribute('data-cell', (p[0] - cw / 2) + ' ' + (p[1] - ch / 2) + ' ' + cw + ' ' + ch); return e; };
  var right = []; for (r = 0; r < sr; r++) for (c = 0; c < sc; c++) right.push(String(r * cols + c));
  /* a pick's ring (KIT.63), Books' own: a cell under a tint does not show the shading the tap lays under it */
  var rings = {}; function ringOf(key) { if (!rings[key]) { var p = ctr(+key), g = el('g', { class: 'vm-pg' }, L.edges); el('rect', { class: 'vm-selring', 'data-role': 'action', x: p[0] - cw / 2 + 4, y: p[1] - ch / 2 + 4, width: cw - 8, height: ch - 8, rx: 8, 'aria-hidden': 'true' }, g); rings[key] = g; } return rings[key]; }
  function cellBtns() { if (!canTap || !cutRows) return; for (var k = 0; k < N; k++) { var key = String(k), e = sq.piece(k), on = ctx.picks.has(key); if (e) { e.setAttribute('data-key', key); e.setAttribute('aria-label', 'Cell in row ' + (Math.floor(k / cols) + 1) + ', column ' + (k % cols + 1)); e.setAttribute('aria-pressed', String(on)); } var g = ringOf(key); if (on) g.setAttribute('data-picked', ''); else g.removeAttribute('data-picked'); } }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0(); if (cutRows) was.forEach(function (key) { sq.interact('shadePiece', { part: +key, on: 'off' }); }); cellBtns(); };
  var ans = right.map(function (k) { var p = ctr(+k), o = el('rect', { x: p[0] - cw / 2, y: p[1] - ch / 2, width: cw, height: ch, class: 'vm-shade vm-ar-ans' }, L.pieces); o.setAttribute('data-role', 'action'); return o; });
  /* the labels: a brace and the fraction in the same hue as the part they name */
  var wA = sc * cw, bA = wA >= 48 ? 'M' + X + ' ' + (Y - 8) + 'q0 -12 12 -12H' + (X + wA / 2 - 12) + 'q12 0 12 -12q0 12 12 12H' + (X + wA - 12) + 'q12 0 12 12' : 'M' + X + ' ' + (Y - 8) + 'v-12H' + (X + wA) + 'v12';
  var braceA = hide(el('path', { class: 'vm-brace', d: bA }, L.edges)); braceA.setAttribute('data-hue', HUE_A);
  var labA = hide(fracText(L.labels, X + wA / 2, Y - 59, sc, cols, { size: 22 })); labA.setAttribute('data-hue', HUE_A); labA.setAttribute('data-label-kind', 'part-name');
  var hB = sr * ch, bB = hB >= 48 ? 'M' + (X - 8) + ' ' + Y + 'q-12 0 -12 12V' + (Y + hB / 2 - 12) + 'q0 12 -12 12q12 0 12 12V' + (Y + hB - 12) + 'q0 12 12 12' : 'M' + (X - 8) + ' ' + Y + 'h-12V' + (Y + hB) + 'h12';
  var braceB = hide(el('path', { class: 'vm-brace', d: bB }, L.edges)); braceB.setAttribute('data-hue', HUE_B);
  var ofIt = hide(el('text', { class: 'vm-t sm', x: X - 40, y: Y + hB / 2 + 6, 'aria-hidden': 'true' }, L.labels, 'of it')); ofIt.style.textAnchor = 'end'; ofIt.setAttribute('data-hue', HUE_B);
  var labB = hide(fracText(L.labels, 0, Y + hB / 2, sr, rows, { size: 22 })); labB.setAttribute('data-hue', HUE_B); labB.setAttribute('aria-label', words(sr, rows) + ' of it');
  /* the question under the square, as Books' scene writes it: a/b x c/d = ?, the answer completing it in place */
  var s = 24, tA = fracText(L.labels, 0, ey, sr, rows, { size: s }), tB = fracText(L.labels, 0, ey, sc, cols, { size: s }), fr = fracText(L.labels, 0, ey, right.length, N, { size: s });
  var times = el('text', { class: 'vm-t lg', x: 0, y: ey + 10, 'aria-hidden': 'true' }, L.labels, '×'), eq = el('text', { class: 'vm-t lg', x: 0, y: ey + 10, 'aria-hidden': 'true' }, L.labels, '='), q = el('text', { class: 'vm-t lg', x: 0, y: ey + 10, 'aria-hidden': 'true' }, L.labels, '?');
  var gp = workGap(svg, s), wd = function (e) { return e.classList.contains('vm-frac') ? fw(e) : (e.getBBox().width || 16); }, seq = [tA, times, tB, eq, fr], tot = seq.reduce(function (a, e) { return a + wd(e); }, 0) + gp * 4, x = X + S / 2 - tot / 2;
  seq.forEach(function (e, i) { var w = wd(e); if (e.classList.contains('vm-frac')) moveFrac(e, x + w / 2); else e.setAttribute('x', x + w / 2); if (e === fr) q.setAttribute('x', x + wd(q) / 2); x += w + gp; e.setAttribute('data-expr', 'prod'); e.setAttribute('data-expr-i', i); });
  q.setAttribute('data-expr', 'prod'); q.setAttribute('data-expr-i', 4); fr.removeAttribute('data-expr'); hide(fr);
  moveFrac(labB, X - 40 - (ofIt.getBBox().width || 30) - gp - fw(labB) / 2);
  var all = [], ins = [];
  if (P.hidden) { hide(sq.fo); [tA, times, tB, eq, q, unit].forEach(hide); }
  function role(f, on) { [f._n, f._d].forEach(function (t) { if (on) t.setAttribute('data-role', 'action'); else t.removeAttribute('data-role'); }); }
  /* each cut and tint once: a step replayed or jumped to (a rebuild plays the earlier ones) finds them done */
  function third() { if (cutCols) return Promise.resolve(); cutCols = true; return sq.interact('cutAt', { across: ccFracs(cols) }).then(function () { return sq.interact('tint', { pieces: range(sc).map(Number), hue: HUE_A }); }); }
  function half() { return third().then(function () { if (cutRows) return null; cutRows = true; return sq.interact('cutAt', { down: ccFracs(rows) }).then(function () { return sq.interact('tint', { pieces: right.map(Number), hue: HUE_B, hatch: true }); })
    .then(function () { if (canTap) return sq.update({ values: { shadeable: true } }); return null; }).then(function () { Array.from(ctx.picks).forEach(function (key) { if (/^\d+$/.test(key) && +key < N) sq.interact('shadePiece', { part: +key, on: 'on' }); }); cellBtns(); }); }); }
  return { vb: [BW, H], base: [sq.fo], retryAt: 'count', answer: function () { return [tA, times, tB, eq, fr]; },
    pickEls: function (key) { return /^\d+$/.test(String(key)) ? [sq.piece(+key)].filter(Boolean) : []; },
    say: { third: 'splits the square into ' + cols + ' equal columns and shades ' + sc + ': ' + words(sc, cols), half: 'splits it into ' + rows + ' equal rows and shades ' + words(sr, rows) + ' of the shaded part only', product: 'the part shaded twice is the answer', write: words(sr, rows) + ' of ' + words(sc, cols) + ' is ' + words(right.length, N) }, steps: {
    open: function () { return P.hidden ? Promise.all([M.bringIn(sq.fo), M.fadeIn([unit, tA, times, tB, eq, q])]) : Promise.resolve(); },
    third: function () { role(tB, true); return third().then(function () { return M.fadeIn([braceA, labA]); }).then(function () { role(tB, false); }); },
    half: function () { role(tA, true); return half().then(function () { return M.fadeIn([braceB, labB, ofIt]); }).then(function () { role(tA, false); }); },
    product: function () { return half().then(function () { ans.forEach(function (o) { o.style.opacity = 0; }); return M.fadeIn(ans); }).then(function () { return M.rest(ans, [sq.fo, braceA, labA, braceB, labB, ofIt, unit]); }); },
    count: function () {
      all = range(N).map(function (kk) { var k = +kk, p = ctr(k), inAns = right.indexOf(kk) >= 0, inA = k % cols < sc; return inCell(num(L.labels, p[0] - cw / 2 + 12, p[1] - ch / 2 + 20, k + 1, 'sm ' + (inAns ? 'act' : inA ? 'mut on-hue' : 'mut')), k); });
      return M.countBadge(all, { keep: true }).then(function () { var ids = chosen(ctx, right); ins = ids.map(function (k, j) { var p = ctr(+k); return inCell(num(L.labels, p[0], p[1] + 10, j + 1, 'act lg'), +k); }); return M.countBadge(ins, { keep: true }); });
    },
    write: function () { setFrac(fr, ins.length || right.length, N); fr.setAttribute('data-expr', 'prod'); return M.leave([q]).then(function () { q.removeAttribute('data-expr'); return ins.length ? travel(svg, L, [ins[ins.length - 1], all[N - 1]], fr) : writeFrac(fr); }); },
    /* Check: Content Canvas's own judge inside each picked cell (with no picks, the cells shaded twice) */
    judge: function () { return half().then(function () {
      var picked = chosen(ctx, right).map(String), ok = picked.filter(function (x) { return right.indexOf(x) >= 0; }), bad = picked.filter(function (x) { return right.indexOf(x) < 0; }), miss = right.filter(function (x) { return picked.indexOf(x) < 0; });
      var mark = function (keys, st, o) { return Promise.all(keys.map(function (key) { var f = sq.piece(+key); if (!f) return null; var bb = f.getBBox(); return ContentCanvas.judge(f, st, Object.assign({ hold: Promise.resolve(), sound: !ctx.quietRight || st !== 'correct', at: [bb.x + bb.width - 14, bb.y + bb.height - 10] }, o || {})); })); };
      var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')]; if (ctx.reveal && bad.length && miss.length) jobs.push(mark(miss, 'correct', { sound: false }));
      return Promise.all(jobs).then(function () { return { ok: !bad.length && !miss.length, missed: miss }; }); }); } } };
};
CC['MO-03'].when = mo3Canvas;

/* MO-11 on Content Canvas's figure · cut-shape: the two wholes are two of Canvas's squares, each cut for its own fraction (cutAt) and its part tinted (tint: gold, then
   pink), then cut the other way, dashed (cutAt, dashed), so both sit on the same cells. The names under each whole, the counts inside, the corner count and the sum stay
   Books', on the squares' geometry. Every value the kit allows (12 common cells at most, proper fractions) draws here. */
function mo11Canvas(v) { var A = v.a || [1, 4], B = v.b || [1, 3]; return A[1] * B[1] <= 24 && A[0] >= 1 && A[0] < A[1] && B[0] >= 1 && B[0] < B[1]; }   // the kit allows 12 common cells at most and proper fractions; op is not read, as in Books' scene (it adds)
CC['MO-11'] = function (svg, v, P, ctx) {
  var L = layers(svg), A = v.a || [1, 4], B = v.b || [1, 3], q = A[1], s = B[1], N = q * s, S = 160, G = 40, X1 = (BW - 2 * S - G) / 2, X2 = X1 + S + G, Y = 40, cw = S / q, ch = S / s, HUE_A = 'gold', HUE_B = 'pink', r, c;
  var wA = ccSquare(L.base, X1, Y, S), wB = ccSquare(L.base, X2, Y, S), own = false, other = false;
  /* each whole, unseen, under its Canvas square: Books' count finds it as the thing counted (wholeOf), so counting one whole leaves the other's numerals as they are */
  [X1, X2].forEach(function (x) { el('rect', { x: x, y: Y, width: S, height: S, fill: 'transparent', 'pointer-events': 'none', 'aria-hidden': 'true' }, L.base); });
  wA.fo.setAttribute('data-figure', ''); wA.fo.setAttribute('data-fig-box', X1 + ' ' + (X2 + S));
  function cellC(X, rr, cc) { return [X + (cc + .5) * cw, Y + (rr + .5) * ch]; }
  var inA = [], inB = []; for (c = 0; c < A[0]; c++) for (r = 0; r < s; r++) inA.push(cellC(X1, r, c)); for (r = 0; r < B[0]; r++) for (c = 0; c < q; c++) inB.push(cellC(X2, r, c));
  var ly = Y + S + 38;
  function nameRow(X, f, hue) { var row = exprRow(svg, L, X + S / 2, ly, [{ f: f }, { t: '=', sign: true }, { f: [f[0] * N / f[1], N] }], 20, 'name' + X); row.forEach(function (e) { e.setAttribute('data-hue', hue); }); row[0].setAttribute('data-label-kind', 'whole-name'); return row; }
  var nA = nameRow(X1, A, HUE_A), nB = nameRow(X2, B, HUE_B);
  var ey = Y + S + 112, H = ey + 42, sum = A[0] * s + B[0] * q;
  var ex = exprRow(svg, L, BW / 2, ey, [{ f: A }, { t: '+', sign: true }, { f: B }, { t: '=', sign: true }, { f: [A[0] * s, N] }, { t: '+', sign: true }, { f: [B[0] * q, N] }, { t: '=', sign: true }, { f: [sum, N] }], 22, 'sum');
  var qm = el('text', { class: 'vm-t lg', x: ex[4]._x0 + 8, y: ey + 10, 'aria-hidden': 'true' }, L.labels, '?'); qm.setAttribute('data-expr', 'sum'); qm.setAttribute('data-expr-i', 4); var wq = qm.getBBox().width || 16; qm.setAttribute('x', ex[4]._x0 + wq / 2); hide(qm);
  var qEls = ex.slice(0, 4).concat([qm]), qL = ex[0]._x0, qR = ex[4]._x0 + wq, dx = BW / 2 - (qL + qR) / 2; shiftTo(qEls, dx);
  var nums = [], tot = [], corner = [];
  /* a numeral in the first whole names its tinted columns (data-cell), as Books' own tinted rectangle is found under it, so the count steps back to their corner;
     the second whole's stay in their cells, as on Books' scene */
  var boxA = X1 + ' ' + Y + ' ' + A[0] * cw + ' ' + S, nA0 = inA.length, inPart = function (e, k) { if (k < nA0) e.setAttribute('data-cell', boxA); return e; };
  if (P.hidden) { hide(wA.fo); hide(wB.fo); } else qEls.forEach(show);
  function role(f, on) { [f._n, f._d].forEach(function (t) { if (on) t.setAttribute('data-role', 'action'); else t.removeAttribute('data-role'); }); }
  function ownCuts() { if (own) return Promise.resolve(); own = true; return wA.interact('cutAt', { across: ccFracs(q) }).then(function () { return wA.interact('tint', { pieces: range(A[0]).map(Number), hue: HUE_A }); })
    .then(function () { return wB.interact('cutAt', { down: ccFracs(s) }); }).then(function () { return wB.interact('tint', { pieces: range(B[0]).map(Number), hue: HUE_B }); }); }
  function otherCuts() { return ownCuts().then(function () { if (other) return null; other = true; return wA.interact('cutAt', { down: ccFracs(s), dashed: true }).then(function () { return wB.interact('cutAt', { across: ccFracs(q), dashed: true }); }); }); }
  return { vb: [BW, H], base: [wA.fo, wB.fo], retryAt: null, answer: function () { return ex; },
    say: { own: 'cuts each whole for its own fraction', other: 'cuts each whole the other way too: both are now in ' + N + ' equal cells', rename: 'names each fraction in ' + ORD[N][1] + ' by counting the shaded cells', add: 'adds the shaded cells: ' + sum + ' of ' + N, write: 'writes ' + words(A[0], A[1]) + ' and ' + words(B[0], B[1]) + ' is ' + words(sum, N) }, steps: {
    open: function () { return P.hidden ? Promise.all([M.bringIn(wA.fo), M.bringIn(wB.fo), M.fadeIn(qEls)]) : Promise.resolve(); },
    own: function () {
      if (own) return Promise.resolve();
      own = true; role(ex[0], true);
      return wA.interact('cutAt', { across: ccFracs(q) }).then(function () { return wA.interact('tint', { pieces: range(A[0]).map(Number), hue: HUE_A }); }).then(function () { return writeFrac(nA[0]); })
        .then(function () { role(ex[0], false); role(ex[2], true); return wB.interact('cutAt', { down: ccFracs(s) }); }).then(function () { return wB.interact('tint', { pieces: range(B[0]).map(Number), hue: HUE_B }); }).then(function () { return writeFrac(nB[0]); }).then(function () { role(ex[2], false); });
    },
    other: otherCuts,
    rename: function () {
      var a = inA.map(function (p, k) { return inPart(num(L.labels, p[0], p[1] + 6, k + 1, 'on-hue'), k); }), b = inB.map(function (p, k) { return inPart(num(L.labels, p[0], p[1] + 6, k + 1, 'on-hue'), nA0 + k); }); nums = a.concat(b);
      return otherCuts().then(function () { return M.countBadge(a, { keep: true }); }).then(function () { show(nA[1]); return writeFrac(nA[2]); }).then(function () { return M.countBadge(b, { keep: true }); }).then(function () { show(nB[1]); return writeFrac(nB[2]); });
    },
    add: function () {
      return M.leave(nums).then(function () {
        tot = inA.concat(inB).map(function (p, k) { var e = inPart(num(L.labels, p[0], p[1] + 6, k + 1, 'on-hue'), k); e.setAttribute('data-role', 'action'); return e; });
        return M.countBadge(tot, { keep: true });
      }).then(function () { var k = 0; corner = []; for (r = 0; r < s; r++) for (c = 0; c < q; c++) corner.push(num(L.labels, X1 + c * cw + 9, Y + r * ch + 16, ++k, c < A[0] ? 'sm on-hue' : 'sm mut')); return M.countBadge(corner.slice().sort(function (p, o) { return +p.textContent - +o.textContent; }), { keep: true }); });
    },
    write: function () {
      return M.leave([qm]).then(function () { return M.glide(ex.slice(0, 4), [-dx, 0]); }).then(function () { return M.fadeIn(ex.slice(4, 8)); })
        .then(function () { return tot.length ? travel(svg, L, [tot[tot.length - 1], corner[corner.length - 1]], ex[8]) : writeFrac(ex[8]); });
    },
    judge: function () { return Promise.resolve(M.judge(ex, 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; }); } } };
};
CC['MO-11'].when = mo11Canvas;

/* MO-12 on Content Canvas's hundred grid (fraction · grid, hundred: true; ruled, legend, rule and addShare): the whole stands uncut, is ruled into tenths and the
   tenths taken in gold (a share), then ruled into hundredths and the hundredths taken in pink, counted, as Canvas counts, up the next column from the bottom. The
   labels over the columns (none for 0 tenths or 0 hundredths), the counts, the 100 beside the grid and the three names stay Books'. Every value the kit allows (0.00 to 0.99) draws here. */
function mo12Canvas(v) { return /^0?\.\d{1,2}$/.test(String(v.value || '0.37')); }   // every value the kit allows (0.00 to 0.99): 0 tenths or 0 hundredths take no share
CC['MO-12'] = function (svg, v, P, ctx) {
  var L = layers(svg), val = String(v.value || '0.37'), dg = (val.split('.')[1] || '') + '00', t = +dg[0], o = +dg[1], hun = t * 10 + o, S = 250, X = (BW - S) / 2, Y = 72, cw = S / 10, HUE_A = 'gold', HUE_B = 'pink', i, k = S / 240;
  var grid = ccMount(L.base, X - 16 * k, Y - 20 * k, 440 * k, 440, 280, { type: 'fraction', variant: 'grid', values: { hundred: true, denominator: 100, numerator: 0, ruled: 'none', legend: false } });
  grid.fo.setAttribute('data-figure', ''); grid.fo.setAttribute('data-fig-box', X + ' ' + (X + S));
  el('rect', { x: X, y: Y, width: S, height: S, fill: 'transparent', 'pointer-events': 'none', 'aria-hidden': 'true' }, L.base);   // the whole, unseen, for Books' count (wholeOf)
  var unit = el('text', { class: 'vm-t sm mut', x: X + S, y: Y - 12, 'aria-hidden': 'true' }, L.labels, '1 whole'); unit.style.textAnchor = 'end';
  var bA = hide(el('path', { class: 'vm-brace', d: bracketTop(X + 2, Y - 8, t * cw - 4) }, L.edges)), bB = hide(el('path', { class: 'vm-brace', d: bracketTop(X + t * cw + 2, Y - 8, cw - 4) }, L.edges)); bA.setAttribute('data-hue', HUE_A); bB.setAttribute('data-hue', HUE_B);
  var lA = hide(el('text', { class: 'vm-t sm', x: X + t * cw / 2, y: Y - 30, 'aria-hidden': 'true' }, L.labels, '')), lB = hide(el('text', { class: 'vm-t sm', x: X + t * cw + 4, y: Y - 30, 'aria-hidden': 'true' }, L.labels, '')); lB.style.textAnchor = 'start';
  lA.setAttribute('data-hue', HUE_A); lB.setAttribute('data-hue', HUE_B); lA.setAttribute('data-label-kind', 'part-name'); lB.setAttribute('data-label-kind', 'part-name');
  var tA = t + ' tenth' + (t === 1 ? '' : 's'), tB = o + ' hundredth' + (o === 1 ? '' : 's');
  var ey = Y + S + 46, H = ey + 40;
  var ex = exprRow(svg, L, BW / 2, ey, [{ t: val }, { t: '=', sign: true }, { f: [hun, 100] }, { t: '=', sign: true }, { t: hun + '%' }], 24, 'names');
  var dec = ex[0], parts = val.split(''); dec.textContent = ''; var sp = parts.map(function (chr) { return el('tspan', {}, dec, chr); }), dot = val.indexOf('.'), d3 = sp[dot + 1], d7 = sp[dot + 2];
  var dx = BW / 2 - (ex[0]._x0 + ex._wd(ex[0]) / 2); shiftTo([dec], dx);
  var cnt = [], n100 = num(L.labels, X + S + 26, Y + S - 24, 100), cap = hide(el('text', { class: 'vm-t sm mut', x: X + S + 26, y: Y + S - 4, 'aria-hidden': 'true' }, L.labels, 'squares'));
  if (P.hidden) { hide(grid.fo); hide(unit); } else show(dec);
  var ruled = 0, took = 0;   /* each ruling and each share once: a step replayed or jumped to finds them done */
  function rule(n) { if (ruled >= n) return Promise.resolve(); ruled = n; return grid.interact('rule', { to: n === 1 ? 'tenths' : 'hundredths' }); }
  function take(n) { return rule(n).then(function () { if (took >= n) return null; took = n; var c = n === 1 ? t * 10 : o; return c ? grid.interact('addShare', { count: c, hue: n === 1 ? HUE_A : HUE_B }) : null; }); }
  return { vb: [BW, H], base: [grid.fo], retryAt: null, answer: function () { return ex; },
    say: { tenths: 'cuts the whole into 10 equal columns: each is a tenth', 'shade-tenths': 'takes ' + tA, hundredths: 'cuts every column into 10: 100 small squares, each a hundredth', 'shade-hundredths': 'takes ' + tB, count: 'counts ' + hun + ' of the 100 squares', write: 'writes ' + val + ' = ' + hun + '/100 = ' + hun + '%' }, steps: {
    open: function () { return P.hidden ? Promise.all([M.bringIn(grid.fo), M.fadeIn([unit, dec])]) : Promise.resolve(); },
    tenths: function () { return rule(1); },
    'shade-tenths': function () { if (d3) d3.setAttribute('data-role', 'action'); return take(1).then(function () { if (!t) return null; show(bA); return M.fadeIn([bA]).then(function () { show(lA); return M.typeIn(lA, tA); }); }).then(function () { if (d3) d3.removeAttribute('data-role'); }); },
    hundredths: function () { return take(1).then(function () { return rule(2); }); },
    'shade-hundredths': function () { if (d7) d7.setAttribute('data-role', 'action'); return take(1).then(function () { return take(2); }).then(function () { if (!o) return null; show(bB); return M.fadeIn([bB]).then(function () { show(lB); return M.typeIn(lB, tB); }); }).then(function () { if (d7) d7.removeAttribute('data-role'); }); },
    count: function () {
      /* by tens, a numeral in the middle of each tenth; then the ones, up the next column from the bottom, as Canvas fills it */
      cnt = []; for (i = 0; i < t; i++) cnt.push(num(L.labels, X + (i + .5) * cw, Y + 4.5 * cw + 6, (i + 1) * 10, 'on-hue')); for (i = 0; i < o; i++) cnt.push(num(L.labels, X + (t + .5) * cw, Y + (9 - i + .5) * cw + 5, t * 10 + i + 1, 'sm on-hue'));
      /* each numeral names its share's run (data-cell), as Books' own tinted rectangles are found under it: the count steps back to that run's corner */
      cnt.forEach(function (e, j) { e.setAttribute('data-cell', j < t ? X + ' ' + Y + ' ' + t * cw + ' ' + S : (X + t * cw) + ' ' + (Y + (10 - o) * cw) + ' ' + cw + ' ' + o * cw); });
      cnt.forEach(function (e) { e.setAttribute('data-role', 'action'); });
      return take(2).then(function () { return cnt.length ? M.countBadge(cnt, { keep: true }) : null; }).then(function () { return M.countBadge([n100], { keep: true }); }).then(function () { return M.fadeIn([cap]); });
    },
    write: function () { return M.glide([dec], [-dx, 0]).then(function () { return M.fadeIn([ex[1]]); }).then(function () { return cnt.length ? travel(svg, L, [cnt[cnt.length - 1], n100], ex[2]) : writeFrac(ex[2]); }).then(function () { return M.fadeIn([ex[3], ex[4]]); }); },
    judge: function () { return Promise.resolve(M.judge(ex, 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; }); } } };
};
CC['MO-12'].when = mo12Canvas;

/* MO-14 on Content Canvas (Canvas 2026-12-01: number-line · point's parts line, journey_studio_mcpiser#753; instrument · compass construct with
   places, open and a clockwise arc, #754): the line is Canvas's parts line (its wholes as long ticks, their numbers under them), and the construction
   is Canvas's compass in the same frame as the board: the pencil draws the upright side and the long side, the compass comes from the tool dial,
   opens from 0 to the top corner and turns down to the line drawing the arc, then leaves; the point lands as the line's own mark. The right-angle
   mark, the sides' lengths and the square roots stay Books'. Every value the kit allows (sides 1 to 3) draws here: a tall triangle takes a smaller unit. */
function mo14Geo(v) { var a = v.a || 1, b = v.b || 1, sq = a * a + b * b, r1 = Math.sqrt(sq), X0 = 55, Y = 196, top = Math.max(3, Math.ceil(r1) + 1), U = Math.min(330 / top, (Y - 30) / b);   /* a tall triangle (b 3 on a 0 to 5 line) takes a smaller unit, so its top stays on the board */
  return { a: a, b: b, sq: sq, r1: r1, X0: X0, Y: Y, top: top, U: U, ax: X0 + a * U, ay: Y - b * U, r: r1 * U }; }
function mo14Canvas(v) { var g = mo14Geo(v); return g.a > 0 && g.b > 0 && g.top <= 10 && g.ay >= 30 && g.ax <= 410; }
CC['MO-14'] = function (svg, v, P, ctx) {
  var L = layers(svg), G = mo14Geo(v), a = G.a, b = G.b, sq = G.sq, r1 = G.r1, X0 = G.X0, Y = G.Y, top = G.top, U = G.U, ax = G.ax, ay = G.ay, r = G.r, H = Y + 92;
  /* the parts line: 0 to top, one part to a whole (no marks between), laid so its wholes sit at X0 + t U on y = Y (its own frame: 30 to 410 on y 150) */
  var k = U * top / 380, line = ccMount(L.base, X0 - 30 * k, Y - 150 * k, 440 * k, 440, 300, { type: 'number-line', variant: 'point', values: { set: 'whole', min: 0, max: top, value: 0, parts: 1, point: false, valueLabel: false } });
  line.host.style.height = (300 * k) + 'px'; line.fo.setAttribute('data-figure', ''); line.fo.setAttribute('data-fig-box', (X0 - 16) + ' ' + (X0 + top * U + 16));
  /* the construction, in the board's own frame (the compass's 440 x 280 is the board's) */
  var deg = Math.atan2(Y - ay, ax - X0) * 180 / Math.PI, O = [X0, Y], A = [ax, Y], T = [ax, ay];
  var steps = [{ op: 'segment', from: A, to: T }, { op: 'join', from: O, to: T }, { op: 'open', centre: O, through: T, fromDial: true }, { op: 'arc', centre: O, through: T, from: deg, to: 0 }];
  var cp = ccMount(L.tool, 0, 0, 440, 440, 280, { type: 'instrument', variant: 'compass', values: { result: false, steps: steps } });
  Array.prototype.forEach.call(cp.host.querySelectorAll('[data-cc-part=centre],[data-cc-part=centre-label]'), function (e) { e.remove(); });   // the compass's own centre O: this construction names its places
  var done = 0; function upTo(n) { var p = Promise.resolve(); while (done < n) { done++; p = p.then(function () { return cp.interact('construct', { next: true }); }); } return p; }
  var rt = hide(el('path', { d: 'M' + (ax - 12) + ' ' + Y + 'V' + (Y - 12) + 'H' + ax, class: 'vm-ln thin' }, L.edges));
  var sUp = hide(el('text', { class: 'vm-t', x: ax + 16, y: (Y + ay) / 2 + 8, 'aria-hidden': 'true' }, L.labels, String(b))), sBase = hide(el('text', { class: 'vm-t', x: (X0 + ax) / 2, y: Y - 12, 'aria-hidden': 'true' }, L.labels, String(a)));
  var mx = (X0 + ax) / 2, my = (Y + ay) / 2, len = Math.hypot(ax - X0, ay - Y), nx = (ay - Y) / len, ny = -(ax - X0) / len;
  var rootL = hide(rootText(L.labels, mx + nx * 22 - 30, my + ny * 22 + 4, sq, 22));
  var about = (Math.round(r1 * 100) / 100).toFixed(2), tmp = rootText(L.labels, 0, Y + 74, sq, 22, ['≈ ' + about, 'about ' + about]), wl = tmp.getBBox().width; tmp.remove();
  var land = hide(rootText(L.labels, X0 + r - wl / 2, Y + 74, sq, 22, ['≈ ' + about, 'about ' + about]));
  var landed = false, dotOf = function () { return line.host.querySelector('[data-cc-part=mark]'); };
  function landNow() { if (landed) return Promise.resolve(); landed = true; line.update({ values: { set: 'whole', min: 0, max: top, value: 0, parts: 1, point: false, valueLabel: false, marks: [r1] } }); line.host.style.height = (300 * k) + 'px';
    var d = dotOf(); if (d) { d.setAttribute('aria-label', 'the point: square root of ' + sq); d.setAttribute('role', 'img'); } M.sound('pop'); return d ? M.bringIn(d) : Promise.resolve(); }
  if (P.hidden) hide(line.fo);
  return { vb: [BW, H], base: [line.fo], retryAt: null, answer: function () { return [land]; },
    say: { side: 'draws a side ' + b + ' long, upright at ' + a, long: 'draws the long side from 0 to its top: the square root of ' + sq, compass: 'takes the compass from the tool dial and opens it from 0 to the top of the long side', arc: 'turns the compass down to the line, drawing the arc', land: 'places the point: the square root of ' + sq + ', about ' + about }, steps: {
    open: function () { return P.hidden ? M.bringIn(line.fo) : Promise.resolve(); },
    side: function () { if (done >= 1) return Promise.resolve(); return upTo(1).then(function () { M.sound('pop'); return Promise.all([M.bringIn(rt), M.fadeIn([sBase, sUp])]); }); },
    long: function () { if (done >= 2) return Promise.resolve(); return upTo(2).then(function () { return M.fadeIn([rootL]); }); },
    compass: function () { return upTo(3); },
    arc: function () { return upTo(4); },
    land: function () { return upTo(4).then(landNow).then(function () { return M.fadeIn([land]); }); },
    judge: function () { return upTo(4).then(landNow).then(function () { var d = dotOf(); return d ? ContentCanvas.judge(d, 'correct', { hold: Promise.resolve(), sound: !ctx.quietRight }) : M.judge([land], 'correct', { quiet: ctx.quietRight }); }).then(function () { return { ok: true }; }); } } };
};
CC['MO-14'].when = mo14Canvas;

/* MO-04 chain on Content Canvas: the 1 km whole is Content Canvas's fraction · bar (one part, bare), the walk under it on the same scale, its labels and the lines of
   working stay Books' (Canvas has no lengths laid end to end against a unit yet). The bar is Canvas's own shape (5 to 1), so it stands a little taller than Books' (52, not 40). */
CC['MO-04:chain'] = function (svg, v, P, ctx) {
  var L = layers(svg), parts = v.parts || [[3, 4], [2, 5]], A = parts[0], B = parts[1], X = 40, U = 260, k = U / 400, Y1 = 56, bh0 = 80 * k, Y2 = 172 + (bh0 - 40), bh = 40, HUE = ['gold', 'pink'];
  var den = A[1] * B[1], tot = A[0] * B[1] + B[0] * A[1], ex1 = tot - den, xa = X + U * A[0] / A[1], xe = X + U * tot / den;
  var km = ccMount(L.base, X - 6 * k, Y1 - 7 * k, 412 * k, 412, 94, { type: 'fraction', variant: 'bar', values: { numerator: 0, denominator: 1, bare: true } });
  km.fo.setAttribute('data-figure', ''); km.fo.setAttribute('data-fig-box', X + ' ' + (BW - X));
  var kmL = el('text', { class: 'vm-t', x: X + U / 2, y: Y1 - 12, 'aria-hidden': 'true' }, L.labels, '1 km');   /* over its bar, centred: clear of the extra's label */
  var segA = hide(el('path', { d: rectD(X, Y2, xa - X, bh), class: 'vm-ln vm-walk' }, L.edges)), segB = hide(el('path', { d: 'M' + xa + ' ' + Y2 + 'H' + xe + 'V' + (Y2 + bh) + 'H' + xa, class: 'vm-ln vm-walk' }, L.edges));
  var fillA = hide(el('rect', { x: X, y: Y2, width: xa - X, height: bh, class: 'vm-shade vm-ar-a' }, L.pieces)), fillB = hide(el('rect', { x: xa, y: Y2, width: xe - xa, height: bh, class: 'vm-shade vm-ar-a' }, L.pieces)); fillA.setAttribute('data-hue', HUE[0]); fillB.setAttribute('data-hue', HUE[1]);
  function kmLab(cx, f, hue) { var row = exprRow(svg, L, cx, Y2 + bh + 30, [{ f: f }, { t: 'km' }], 20, 'seg' + cx); row.forEach(function (e) { e.setAttribute('data-hue', hue); }); row[0].setAttribute('data-label-kind', 'segment'); return row; }
  var lA = kmLab((X + xa) / 2, A, HUE[0]), lB = kmLab((xa + xe) / 2, B, HUE[1]);
  var y3 = Y2 + bh + 100, y4 = y3 + 76, H = y4 + 42;
  var r1 = exprRow(svg, L, BW / 2, y3, [{ f: A }, { t: '+', sign: true }, { f: B }, { t: '=', sign: true }, { f: [tot, den] }, { t: 'km' }], 24, 'first');
  var r2 = exprRow(svg, L, BW / 2, y4, [{ f: [tot, den] }, { t: '−', sign: true }, { t: '1' }, { t: '=', sign: true }, { f: [ex1, den] }, { t: 'km' }], 24, 'next');
  var frame = el('rect', { class: 'vm-frame', x: 0, y: 0, width: 10, height: 10, 'aria-hidden': 'true' }, L.labels);
  var brace = hide(el('path', { class: 'vm-brace', d: 'M' + (X + U) + ' ' + (Y2 - 6) + 'v-10H' + xe + 'v10' }, L.edges)), gq = workGap(svg, 20), bRow = exprRow(svg, L, (X + U + xe) / 2, Y2 - 16 - gq - 0.94 * 20, [{ f: [ex1, den] }, { t: 'km' }], 20, 'extra'), bl = bRow[0], bk = bRow[1];   /* above the bracket, centred on it, one gap clear */
  var cpy = null, stretch = el('rect', { class: 'vm-frame', x: 0, y: 0, width: 10, height: 10, 'aria-hidden': 'true' }, L.labels);
  function act(f, on) { roleOn([f._n, f._d], on); }
  if (P.hidden) { hide(km.fo); hide(kmL); }
  return { vb: [BW, H], base: [km.fo, kmL], retryAt: null, answer: function () { return r2; },
    say: { first: 'draws the walk against 1 km: ' + A[0] + '/' + A[1] + ' km then ' + B[0] + '/' + B[1] + ' km, ' + tot + '/' + den + ' km in all', carry: 'carries ' + tot + '/' + den + ' km into the next question', compare: 'finds the stretch past 1 km: ' + ex1 + '/' + den + ' km', write: 'writes ' + tot + '/' + den + ' − 1 = ' + ex1 + '/' + den + ' km' }, steps: {
    open: function () { return P.hidden ? Promise.all([M.bringIn(km.fo), M.fadeIn([kmL])]) : Promise.resolve(); },
    first: function () {
      return M.draw(segA).then(function () { show(fillA); return writeFrac(lA[0]); }).then(function () { show(lA[1]); return M.draw(segB); }).then(function () { show(fillB); return writeFrac(lB[0]); }).then(function () { show(lB[1]); return Promise.all(r1.slice(0, 4).map(function (e) { return M.fadeIn([e]); })); })
        .then(function () { return writeFrac(r1[4]); }).then(function () { show(r1[5]); var b = r1[4].getBBox(), kb = r1[5].getBBox(); return M.focusFrame(frame, [b.x - 3, b.y - 8, kb.x + kb.width - b.x + 6, b.height + 16]); });
    },
    carry: function () { act(r1[4], true); return M.leave([frame]).then(function () { cpy = r1[4].cloneNode(true); cpy.setAttribute('data-copy', ''); cpy.removeAttribute('data-expr'); L.labels.appendChild(cpy); cpy._t = [0, 0]; cpy.style.opacity = 1; return M.arc(cpy, { dx: r2[0]._x - r1[4]._x, dy: y4 - y3 }); })
      .then(function () { cpy.remove(); show(r2[0]); act(r2[0], true); return Promise.all(r2.slice(1, 4).map(function (e) { return M.fadeIn([e]); })); }); },
    compare: function () { return M.focusFrame(stretch, [X + U - 4, Y2 - 4, xe - X - U + 8, bh + 8]).then(function () { show(brace); return M.draw(brace); }).then(function () { return writeFrac(bl); }).then(function () { show(bk); }); },
    write: function () { return M.leave([stretch]).then(function () { return Promise.all([r2[4], r2[5]].map(function (e) { return M.fadeIn([e]); })); }); },
    judge: function () { return Promise.resolve(M.judge(r2, 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; }); } } };
};
/* MO-06 on Content Canvas's counting · groups, drawn as a collection in columns (1 Dec 2026; closing plan C, the set of things; round two the same day: every form).
   Content Canvas carries the whole collection: the scattered things, the question's own rows or grid (container, parting lines, label), printed holders (given: sizes side
   by side or blocks of the arrangement; holder, labels) checked one by one (check) and picked whole (pickHolder), dots on the arrangement's gaps picked (dot) and joined by
   lines (join), each thing as itself (its kit icon), the deal into equal groups (share, the child's picks kept together), spare left over, the rows, columns, blocks or the
   groups the lines make ringed in place (ring), each thing's tap and shading (shade), still marks (half, circled), and a row of pictures (frames: one collection each, at a
   narrower width); Check is Content Canvas's judge, its mark in the thing's (or holder's) corner. The words over the picture, the verdicts, the count's numerals, the written
   fraction and a picture's card (its letter, tapped whole) stay Books'. */
function mo6Canvas(v) { var S = window.ContentCanvas && ContentCanvas.componentSpecs && ContentCanvas.componentSpecs.counting; return !!(S && S.values.arrange && S.values.holders && S.values.dots && S.values.width); }   // a Canvas with every MO-06 form (2026-12-01, round two)
/* where a Content Canvas thing (or dot) stands, in the component's own units */
function mo6ccAt(fo, k) { var t = fo.host.querySelector('[data-cc-part=thing][data-i="' + k + '"],[data-cc-part=left][data-i="' + k + '"]'), m = t && /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(t.getAttribute('transform') || ''); return m ? [+m[1], +m[2]] : [0, 0]; }
function mo6ccScale(fo) { var g = fo.host.querySelector('[data-cc-part=thing] g[transform^=scale]'); return g ? +(/scale\(([\d.]+)/.exec(g.getAttribute('transform')) || [0, 1])[1] : 1; }
function mo6ccVb(fo) { var s = fo.host.querySelector('svg'), vb = s && s.getAttribute('viewBox'); return vb ? vb.split(/\s+/).map(Number) : [0, 0, 440, 300]; }
/* Content Canvas's judge on a thing or a holder, its mark in the object's upper right corner, placed by x and y (a mark carrying the object's transform would be scaled off
   it by the words' fit, --vm-fit) */
function mo6ccJudge(el, st, o) { var done = ContentCanvas.judge(el, st, Object.assign({ hold: Promise.resolve(), at: 'inside' }, o || {})), g = el.parentNode && el.parentNode.querySelector(':scope > [data-cc-mark-for="' + el.dataset.ccMark + '"]'); if (!g) return done;
  var m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(el.getAttribute('transform') || ''), x, y;
  if (m) { var sc = el.querySelector('g[transform^=scale]'), R = 22 * (sc ? +(/scale\(([\d.]+)/.exec(sc.getAttribute('transform')) || [0, 1])[1] : 1); x = +m[1] + 0.8 * R; y = +m[2] - 0.45 * R + 7; }
  else { var b = el.querySelector('[data-cc-part=holder-body]') || el; x = +b.getAttribute('x') + +b.getAttribute('width') - 10; y = +b.getAttribute('y') - 6; }
  g.removeAttribute('transform'); g.setAttribute('x', x); g.setAttribute('y', y); g.setAttribute('text-anchor', 'middle'); g.style.fontSize = '20px'; return done; }
/* a collection's values for Content Canvas: where its things stand (scattered, its rows, or printed holders side by side), its holders, dots and still marks */
function mo6ccValues(f, g, take, o) {
  var n = +f.things, sizes = Array.isArray(f.given) && f.given.length && !Array.isArray(f.given[0]), blocks = Array.isArray(f.given) && Array.isArray(f.given[0]), lay = f.layout != null || o.frame;
  var per = Math.floor(n / g), left = n - g * per;
  return { arrange: 'columns', start: sizes ? 'holders' : lay ? 'rows' : 'scatter', rows: !sizes && lay ? mo6Rows(f) : [], groups: g, perGroup: per, left: left, thing: mo6IconOf(f), dealt: false, counts: false, sentence: false, shadeable: !o.frame,
    container: f.container || 'none', parted: f.parted || 'none', label: !o.frame && f.label != null ? String(f.label) : '', holders: sizes || blocks ? f.given.slice() : [], holder: f.holder || 'box', holderLabels: Array.isArray(f.labels) ? f.labels.map(String) : [],
    dots: Array.isArray(f.dots) ? f.dots : [], half: !!(o.frame && f.half), circled: o.frame && f.ringed != null ? (f.ringed === 'all' ? range(n).map(Number) : f.ringed.slice()) : [], shaded: o.frame && Array.isArray(f.shaded) ? f.shaded.slice() : [],
    width: o.width || 430, pitch: o.pitch || 66, fit: o.fit || 'deal' };
}
CC['MO-06'] = function (svg, v, P, ctx) {
  return Array.isArray(v.frames) ? mo6ccFrames(svg, v, P, ctx) : mo6ccScene(svg, v, P, ctx);
};
CC['MO-06'].when = mo6Canvas;
function mo6ccScene(svg, v, P, ctx) {
  var L = layers(svg), n = +v.things, g = +v.groups || 2, take = v.take || 1, spare = v.spare ? n % g : 0, per = (n - spare) / g, noun = v.noun || 'Thing', icon = mo6IconOf(v), i;
  var sizes = Array.isArray(v.given) && v.given.length && !Array.isArray(v.given[0]), lay = v.layout != null && !sizes, rowsOf = lay ? mo6Rows(v) : [], cells = [], ways = mo6Ways(v.ring);
  rowsOf.forEach(function (m, r) { for (var j = 0; j < m; j++) cells.push([r, j]); });
  var Y0 = 32, busy = Promise.resolve(), shown = null, cst = {};
  var conf = { type: 'counting', variant: 'groups', values: mo6ccValues(v, g, take, { fit: ways.length ? 'arrangement' : 'deal' }) };
  var fo = ccMount(L.base, 0, Y0, BW, BW, 300, conf, onAct);
  fo.fo.setAttribute('height', mo6ccVb(fo)[3] + 2 * CC_PAD);
  var thingOf = function (k) { return fo.host.querySelector('[data-cc-part=thing][data-i="' + k + '"],[data-cc-part=left][data-i="' + k + '"]'); };
  var holdEl = function (h) { return fo.host.querySelector('[data-cc-part=holder][data-h="' + h + '"]'); };
  var isOn = function (k) { var t = thingOf(+k), b = t && t.querySelector('[data-cc-part=body]'); return !!b && b.hasAttribute('data-cc-shade'); };
  var at = function (k) { var p = mo6ccAt(fo, +k); return [p[0], p[1] + Y0]; };
  var labels = Array.isArray(v.labels) ? v.labels.map(String) : [];
  /* the printed holders: their things (by index) and sizes */
  var holds = (Array.isArray(v.given) ? v.given : []).map(function (b, h) { var idx;
    if (sizes) { var s0 = v.given.slice(0, h).reduce(function (a, z) { return a + z; }, 0); idx = range(b).map(function (j) { return s0 + +j; }); }
    else { idx = []; cells.forEach(function (q, k) { if (q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]) idx.push(k); }); }
    return { i: h, idx: idx, key: labels[h] != null ? labels[h] : 'g' + h, lab: labels[h] != null ? labels[h] : null }; });
  var hsz = holds.map(function (h) { return h.idx.length; }), holdMain = holds.length === g && mo6Equal(hsz);
  function onAct(d) {
    if (d.interaction === 'shade') { var key = String(d.args.part), on = d.args.on === 'on' || (d.args.on === 'toggle' && !ctx.picks.has(key)); if (on) ctx.picks.add(key); else ctx.picks.delete(key); tapBtns(); busy = busy.then(function () { return fo.interact('shade', { part: +key, on: on ? 'on' : 'off' }); }).then(tapBtns); return; }
    if (d.interaction === 'pickHolder') { var h = holds[d.args.holder]; if (!h) return; var on2 = !ctx.picks.has(h.key); if (on2) ctx.picks.add(h.key); else ctx.picks.delete(h.key); busy = busy.then(function () { return fo.interact('pickHolder', { holder: h.i, on: on2 ? 'on' : 'off' }); }).then(tapBtns); return; }
    if (d.interaction === 'dot') { var dk = 'd' + d.args.dot, on3 = !ctx.picks.has(dk); if (on3) ctx.picks.add(dk); else ctx.picks.delete(dk); busy = busy.then(function () { return fo.interact('dot', { dot: +d.args.dot, on: on3 ? 'on' : 'off' }); }).then(tapBtns); }
  }
  /* the tap targets as Books keys them: a thing by its index, a holder by its label, a dot as d<i> */
  function tapBtns() {
    Array.prototype.forEach.call(fo.host.querySelectorAll('[data-cc-part=thing],[data-cc-part=left]'), function (t) { var k = String(t.dataset.i); t.setAttribute('data-key', k); t.setAttribute('aria-label', noun + ' ' + (+k + 1)); if (t.hasAttribute('role')) t.setAttribute('aria-pressed', String(ctx.picks.has(k))); });
    Array.prototype.forEach.call(fo.host.querySelectorAll('[data-cc-part=holder][role=button]'), function (e) { var h = holds[+e.dataset.h]; if (h) e.setAttribute('data-key', h.key); });
    Array.prototype.forEach.call(fo.host.querySelectorAll('[data-cc-part=dot-hit]'), function (e) { e.setAttribute('data-key', 'd' + e.dataset.i); });
    holds.forEach(function (h) { if (h.st) paintHold(h); });   // a pick redraws the collection: the checked holders keep their verdict
  }
  tapBtns();
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0();
    was.forEach(function (k) { if (/^\d+$/.test(k) && isOn(k)) busy = busy.then(function () { return fo.interact('shade', { part: +k, on: 'off' }); }); else if (/^d\d+$/.test(k)) busy = busy.then(function () { return fo.interact('dot', { dot: +k.slice(1), on: 'off' }); }); else { var h = holds.filter(function (x) { return x.key === k; })[0]; if (h) busy = busy.then(function () { return fo.interact('pickHolder', { holder: h.i, on: 'off' }); }); } });
    busy = busy.then(tapBtns); };
  function shadeIds(ids) { return ids.reduce(function (p, k) { return p.then(function () { return isOn(k) ? null : fo.interact('shade', { part: +k, on: 'on' }); }); }, busy); }
  /* the ways the arrangement is ringed (rows, columns or blocks), each way's groups and verdict from the cells, as Books' own scene */
  var geoW = { r: rowsOf.length, c: Math.max.apply(null, rowsOf.concat([1])), cell: cells };
  var W6 = lay ? ways.map(function (w, wi) {
    var grs = mo6WayGroups(geoW, w), sz = grs.map(function (a) { return a.length; }), eq = mo6Equal(sz), ok = eq && grs.length === g, nm = mo6WayName(w);
    var what = nm === 'rows' ? (grs.length === 1 ? 'row' : 'rows') : nm === 'cols' ? (grs.length === 1 ? 'column' : 'columns') : (grs.length === 1 ? 'block' : 'blocks');
    return { i: wi, name: nm, blocks: typeof w === 'string' ? [] : w, groups: grs, sizes: sz, equal: eq, ok: ok, text: grs.length + ' ' + what + ': ' + (ok ? g + ' equal groups' : eq ? grs.length + ' equal groups, not ' + g : 'not equal groups') };
  }) : [];
  var main = W6.filter(function (w) { return w.equal && w.groups.length === g; })[0] || null;
  /* dots and lines (W-MO06-4): the dots where Content Canvas stands them; a line is cut when it passes through a thing; the things grouped by holder and by the side of every line */
  var nd = Array.isArray(v.dots) ? v.dots.length : 0;
  function dotAt(k) { var c = fo.host.querySelector('[data-cc-part=dot][data-i="' + k + '"]'); return c ? [+c.getAttribute('cx'), +c.getAttribute('cy')] : [0, 0]; }
  var R0 = 22 * mo6ccScale(fo);
  function segNear(a, b, q) { var dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0; return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy); }
  var pos0 = range(n).map(function (k) { return mo6ccAt(fo, +k); });
  function lineOf(pr) { var a = dotAt(pr[0]), b = dotAt(pr[1]); return { pr: pr, a: a, b: b, cut: pos0.some(function (q) { return segNear(a, b, q) < 0.8 * R0; }) }; }
  function regions(ls) { var by = {}, order = []; pos0.forEach(function (q, k) { var h = holds.filter(function (x) { return x.idx.indexOf(k) >= 0; })[0], sig = (h ? h.i : '-') + ':' + ls.map(function (o) { return ((o.b[0] - o.a[0]) * (q[1] - o.a[1]) - (o.b[1] - o.a[1]) * (q[0] - o.a[0])) > 0 ? 1 : 0; }).join(''); if (!by[sig]) { by[sig] = []; order.push(sig); } by[sig].push(k); }); return order.map(function (k) { return by[k]; }); }
  var ansL = nd && Array.isArray(v.answer) ? v.answer.map(lineOf) : [], ansR = ansL.length ? regions(ansL) : [], joinMain = ansL.length && !ansL.some(function (o) { return o.cut; }) && ansR.length === g && mo6Equal(ansR.map(function (a) { return a.length; }));
  function childPairs() { var ks = Array.from(ctx.picks).filter(function (k) { return /^d\d+$/.test(k); }).map(function (k) { return +k.slice(1); }).filter(function (k) { return k < nd; }), out = []; for (var q = 0; q + 1 < ks.length; q += 2) out.push([ks[q], ks[q + 1]]); return out; }
  var jlines = null, jd = 0;
  function joinLines() { if (!jlines) { var cp = childPairs(); jlines = (cp.length ? cp : (v.answer || [])).map(lineOf); } return jlines; }
  function joinOne(k) {
    var ls = joinLines(), o = ls[k]; if (!o || o.done) return Promise.resolve(); o.done = true;
    return fo.interact('join', { a: o.pr[0], b: o.pr[1] }).then(function () { var l = fo.host.querySelector('[data-cc-part=join][data-a="' + o.pr[0] + '"][data-b="' + o.pr[1] + '"]'); if (l) { l.setAttribute('data-state', o.cut ? 'wrong' : 'correct'); l.setAttribute('stroke', 'var(--cc-base)'); }
      if (!o.cut) return null; var mk = el('text', { class: 'vm-mark', x: (o.a[0] + o.b[0]) / 2 + 14, y: (o.a[1] + o.b[1]) / 2 + Y0 - 8, 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); return M.fadeIn([mk]); })
      .then(function () { jd++; return jd === ls.length ? joinDone(ls) : null; });
  }
  function joinDone(ls) {
    var rg = regions(ls), sz = rg.map(function (a) { return a.length; }), cut = ls.some(function (o) { return o.cut; }), ok = !cut && rg.length === g && mo6Equal(sz), pitch = Math.min.apply(null, pos0.map(function (q, a) { return Math.min.apply(null, pos0.map(function (o, b) { return a === b ? 1e9 : Math.hypot(o[0] - q[0], o[1] - q[1]); })); })), rm = Math.min(R0 + 9, pitch / 2 - 3);
    var boxes = rg.map(function (idx) { var xs = idx.map(function (k) { return pos0[k][0]; }), ys = idx.map(function (k) { return pos0[k][1]; }); return [Math.min.apply(null, xs) - rm, Math.min.apply(null, ys) - rm, Math.max.apply(null, xs) + rm, Math.max.apply(null, ys) + rm]; });
    var clash = boxes.some(function (b, p) { return boxes.some(function (c, q) { return q > p && b[0] < c[2] && c[0] < b[2] && b[1] < c[3] && c[1] < b[3]; }); });
    return (!cut && !clash ? fo.interact('ring', { way: 'groups', groups: rg }).then(function () { shown = null; Array.prototype.forEach.call(fo.host.querySelectorAll('[data-cc-part=way-ring]'), function (r) { r.classList.add('vm-group', 'vm-mo6-ring'); r.setAttribute('data-mo6-set', 'j'); r.setAttribute('data-state', ok ? 'correct' : 'wrong'); }); }) : Promise.resolve())
      .then(function () { return say(cut ? 'a line cuts through a ' + noun.toLowerCase() : ok ? g + ' equal groups' : rg.length + ' groups, not ' + g + ' equal groups', ok, 'j', cut || clash ? [] : sz); });
  }
  /* the right things: the first take groups of the grouping the scene makes (a way that makes g equal groups, the answer lines, the printed holders when they are g equal groups, else the deal) */
  var right = []; if (main) main.groups.slice(0, take).forEach(function (a) { a.forEach(function (k) { right.push(String(k)); }); }); else if (joinMain) ansR.slice(0, take).forEach(function (a) { a.forEach(function (k) { right.push(String(k)); }); }); else if (holdMain) holds.slice(0, take).forEach(function (h) { h.idx.forEach(function (k) { right.push(String(k)); }); }); else for (i = 0; i < n - spare; i++) if (i % g < take) right.push(String(i));
  var rightH = holds.filter(function (h) { return h.idx.length === per; }).map(function (h) { return h.key; });   // a holder that holds one equal share (W-MO06-2: tap the packet that holds 1/4)
  var dealt = false, order = null;
  /* a wide box (the picture's own box 2.2 or more times as wide as it is tall: On your own's stage, KIT.52) takes the words beside the things,
     not above and below them: the line over the groups and the written fraction stand in a column to the right, so the things keep the box's
     height (Admin, 3 Dec 2026, G4 Q11: the title above and 1/5 below took a third of the stage's height from the pots). Decided when the words
     show, from the box as it is then (a form may become the stage after the picture is drawn); a narrower box keeps them above and below */
  var LAD6 = !!(document.documentElement && document.documentElement.classList.contains('pl2-ladder'));   /* the ladder's (html.pl2-ladder): off it the words stay above and below, and the box is as before */
  var SW = LAD6 ? 190 : 0, bandM = Y0 + CC_PAD + mo6ccVb(fo)[3] / 2, fyB = Y0 + mo6ccVb(fo)[3] + 40 + (holds.length ? 14 : 0), H = fyB + 44, tx = BW / 2;
  var note = hide(el('text', { class: 'vm-t', x: BW / 2, y: 24, 'aria-hidden': 'true' }, L.labels, '')), nmark = el('text', { class: 'vm-mark', x: BW / 2, y: 31, 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕');
  var fr = hide(fracText(L.labels, BW / 2, fyB, take, g, { size: 24 })), side = false;
  var area0 = +(window.VModels && window.VModels.area) || 0;   /* the box's shape the drawing was mounted with (the thin player's area) */
  function sideNow() { var b = (svg.closest && svg.closest('.vm-board')) || svg.parentNode, r = b && b.getBoundingClientRect && b.getBoundingClientRect(), sr = svg.getBoundingClientRect && svg.getBoundingClientRect();
    var held = !!r && !!sr && r.height > 40 && r.height > sr.height + 2;   /* the board is given a box of its own (the stage): its shape now; else the shape mounted with */
    return (held ? r.width / r.height : area0) >= 2.2; }
  function placeWords() { if (!LAD6) return; side = !holds.length && sideNow(); tx = side ? BW + SW / 2 : BW / 2; note.setAttribute('x', tx); note.setAttribute('y', side ? bandM - 22 : 24); nmark.setAttribute('y', side ? bandM - 15 : 31);
    moveFrac(fr, tx); var dy = (side ? bandM + 30 : fyB) - fr._y; if (dy) { [fr._n, fr._d].forEach(function (t) { t.setAttribute('y', +t.getAttribute('y') + dy); }); ['y1', 'y2'].forEach(function (a) { fr._bar.setAttribute(a, +fr._bar.getAttribute(a) + dy); }); fr._y += dy; } }
  if (P.hidden) hide(fo.fo);
  function say(text, ok, set, sz) { placeWords(); note.removeAttribute('data-mo6-plain'); nmark.style.opacity = 0; note.setAttribute('data-state', ok ? 'correct' : 'wrong'); note.setAttribute('data-mo6-sizes', sz.join(' ')); note.setAttribute('data-mo6-set', set); note.setAttribute('data-mo6-want', g); if (M.say) M.say(text); show(note);
    return M.typeIn(note, text).then(function () { if (ok) return null; var w = note.getComputedTextLength ? note.getComputedTextLength() : 0; nmark.setAttribute('x', tx + w / 2 + 18); return M.fadeIn([nmark]); }); }
  function ringWay(w) {
    if (!w || w === shown) return Promise.resolve(); shown = w;
    var counts = Array.prototype.slice.call(fo.host.querySelectorAll('[data-cc-part=holder-count]'));   /* the check's counts go when new groups are ringed (G4 Issues #393, #394) */
    return (counts.length ? M.leave(counts) : Promise.resolve()).then(function () { return fo.interact('ring', { way: w.name === 'blocks' ? 'blocks' : w.name, groups: w.blocks }); }).then(function () { var rs = Array.prototype.slice.call(fo.host.querySelectorAll('[data-cc-part=way-ring]')), plain = W6.length === 1 && w.ok;
      /* one way only (Admin's corrections, 28 Nov 2026, G4 W403): ringed in place, its rings and words stay plain; a way that does not make the shares is shown wrong */
      rs.forEach(function (r) { r.classList.add('vm-group', 'vm-mo6-ring'); r.setAttribute('data-mo6-set', 'w' + w.i); if (plain) r.removeAttribute('data-state'); else r.setAttribute('data-state', w.ok ? 'correct' : 'wrong'); });
      return say(w.text, w.ok, 'w' + w.i, w.sizes).then(function () { if (plain) { note.removeAttribute('data-state'); note.setAttribute('data-mo6-plain', ''); } }); });
  }
  function paintHold(h) { var e = holdEl(h.i), c = e && e.querySelector('[data-cc-part=holder-count]'), b = e && e.querySelector('[data-cc-part=holder-body]'); if (!e) return; e.setAttribute('data-state', h.st); if (c) { c.setAttribute('data-state', h.st); c.style.fill = 'var(--cc-base)'; } if (b && b.getAttribute('stroke') !== 'none') { b.setAttribute('stroke', 'var(--cc-base)'); b.setAttribute('stroke-width', 3); b.setAttribute('stroke-dasharray', 'none'); } }
  /* check one printed holder: Content Canvas numbers its things and writes its count under it; right (one equal share, things/groups) only when the whole set is groups
     equal groups, wrong with the kit's cross when it is not a fair share, a fair share in an unfair set plain; after the last, the verdict from the counts */
  function checkOne(h) {
    if (!h || h.checked) return Promise.resolve(); h.checked = true; var ok = h.idx.length === per, st = holdMain ? 'correct' : ok ? null : 'wrong';
    return fo.interact('check', { holder: h.i }).then(function () { var e = holdEl(h.i), b = e && e.querySelector('[data-cc-part=holder-body]'); if (st) { h.st = st; paintHold(h); }
      if (M.say) M.say((h.lab ? h.lab + ' holds ' : '') + h.idx.length + (ok ? ': one equal share' : ': not one equal share'));
      if (st !== 'wrong' || h.lab == null || !b) return null; var mk = el('text', { class: 'vm-mark', x: +b.getAttribute('x') + +b.getAttribute('width') - 10, y: +b.getAttribute('y') + Y0 - 6, 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); return M.fadeIn([mk]); })
      .then(function () { return holds.every(function (x) { return x.checked; }) ? say(holdMain ? g + ' equal groups' : mo6Equal(hsz) ? holds.length + ' equal groups, not ' + g : 'not equal groups', holdMain, 'h', hsz) : null; });
  }
  function holdAt(key) { key = String(key); if (/^#\d+$/.test(key)) return holds[+key.slice(1)] || null; return holds.filter(function (h) { return h.key === key; })[0] || null; }
  /* the deal, in turns, with the things the child picked kept together in the taken groups (mo6DealOrder; the deal the child saw is kept for a replay) */
  function dealOrder() {
    var pk = (ctx.mo6Deal || Array.from(ctx.picks)).map(String).filter(function (k) { return /^\d+$/.test(k) && +k < n; }), ord = range(n).map(Number);
    if (pk.length && pk.length === take * per) { var a = 0, b = 0, mine = ord.filter(function (k) { return pk.indexOf(String(k)) >= 0; }), rest = ord.filter(function (k) { return pk.indexOf(String(k)) < 0; }); ord = ord.map(function (j) { return j < n - spare && j % g < take ? mine[a++] : rest[b++]; }); }
    if (!ctx.mo6Deal && !ctx.replaying) ctx.mo6Deal = ord.filter(function (k, j) { return j < n - spare && j % g < take; }).map(String);
    return ord;
  }
  function deal() {
    if (dealt) return Promise.resolve(); dealt = true; order = dealOrder(); var shaded = Array.from(ctx.picks).filter(function (k) { return /^\d+$/.test(k) && +k < n; }).map(Number);
    fo.update({ values: { order: order, shaded: shaded } }); tapBtns(); nmark.style.opacity = 0;
    return fo.interact('share').then(function () { tapBtns(); if (v.spare) { note.setAttribute('data-pg-quiet', ''); return null; } placeWords(); show(note); ['data-state', 'data-mo6-set', 'data-mo6-sizes', 'data-mo6-want'].forEach(function (a) { note.removeAttribute(a); }); return M.typeIn(note, g + ' equal groups'); });
  }
  function rightNow() { if (main || joinMain || holdMain || !order) return right; return order.filter(function (k, j) { return j < n - spare && j % g < take; }).map(String); }
  /* nothing tapped (See it done): where the printed groups are not the equal groups but a holder holds one equal share, that holder is the share taken (G4 Issues #400, Q523) */
  var fallback = function () { return !main && !joinMain && !holdMain && rightH.length ? rightH.slice(0, take) : rightNow(); };
  function picked() { var ks = Array.from(ctx.picks).filter(function (k) { return !/^d\d+$/.test(k); }), ids = []; (ctx.picks.size ? ks : fallback()).forEach(function (k) { var h = holdAt(k); if (h && /\D/.test(k)) h.idx.forEach(function (j) { ids.push(String(j)); }); else ids.push(String(k)); }); return ids; }
  function els(ids) { return ids.map(function (k) { return thingOf(+k); }).filter(Boolean); }
  var steps = {
    open: function () { return P.hidden ? M.bringIn(fo.fo) : Promise.resolve(); },
    check: function () { return holds.reduce(function (ch, h) { return ch.then(function () { return checkOne(h); }); }, Promise.resolve()); },
    group: function () { if (main) return ringWay(main); if (joinMain) return steps.join(); if (holdMain) return steps.check(); return deal(); },   /* the groups the arrangement, the lines or the holders already make are never dealt */
    ring: function () { return W6.reduce(function (ch, w) { return ch.then(function () { return ringWay(w); }); }, Promise.resolve()); },
    take: function () { var ids = picked(), keep = els(ids), rest = els(range(n).filter(function (k) { return ids.indexOf(k) < 0; }));
      return (main && shown !== main && !ctx.picks.size ? ringWay(main) : Promise.resolve()).then(function () { return shadeIds(ids); }).then(function () { return M.rest(keep, rest); }); },
    write: function () { var ids = picked(), xs = ids.map(function (k) { return at(k)[0]; }); placeWords(); if (xs.length && !side) moveFrac(fr, Math.max(34, Math.min(BW - 34, (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2))); return M.shown(fr) ? Promise.resolve() : writeFrac(fr); },
    /* W-MO06-6 count: the taken things numbered 1..k on the picture, inside each thing where it stands (STEP.32); on Content Canvas's light tint the numeral is ink */
    count: function () { if (cst.counted) return Promise.resolve(); cst.counted = true; var ids = picked(), nn = (MO6_ICONS[icon] || {}).n, s = mo6ccScale(fo);
      var nums = ids.map(function (k, j) { var p = at(k), inside = !nn || Math.abs(nn[0]) < 10, dx = nn ? (inside ? nn[0] * s : Math.min(nn[0] * s, 20)) : 0, dy = nn ? (inside ? nn[1] * Math.max(.75, s) : Math.max(nn[1] * s, -17)) : 6 * Math.max(.75, s);
        var e = num(L.labels, p[0] + dx, p[1] + dy, j + 1, s < .85 ? 'sm' : ''); e.setAttribute('data-mo6-count', 'c'); return e; });
      if (M.say) M.say(ids.length + ' in the group'); return M.countBadge(nums, { keep: true }); },
    /* Check: Content Canvas's judge. Dots: judged on how they are paired (each pair the child joined must be an answer line). Holders tapped: against the holders that
       hold one equal share. Things: against the right group */
    judge: function () { var cp = nd ? childPairs() : [], q = function (st) { return { sound: !ctx.quietRight || st !== 'correct' }; };
      if (cp.length) { var key = function (p) { return Math.min(p[0], p[1]) + '-' + Math.max(p[0], p[1]); }, want = (v.answer || []).map(key), got = cp.map(key), bad = cp.filter(function (p) { return want.indexOf(key(p)) < 0; }), okJ = !bad.length && want.every(function (k) { return got.indexOf(k) >= 0; });
        var dotEl = function (k) { return fo.host.querySelector('[data-cc-part=dot][data-i="' + k + '"]'); }, badD = [], goodD = []; cp.forEach(function (p) { (bad.indexOf(p) >= 0 ? badD : goodD).push(dotEl(p[0]), dotEl(p[1])); });
        return Promise.all(goodD.filter(Boolean).map(function (e) { return okJ ? ContentCanvas.judge(e, 'correct', Object.assign({ hold: Promise.resolve() }, q('correct'))) : null; }).concat(badD.filter(Boolean).map(function (e) { return ContentCanvas.judge(e, 'wrong', { hold: Promise.resolve() }); }))).then(function () { return { ok: okJ }; }); }
      var ks = Array.from(ctx.picks).filter(function (k) { return !/^d\d+$/.test(k); }), hk = ks.filter(function (k) { return holdAt(k) && /\D/.test(k); });
      if (hk.length || (!ks.length && rightH.length && !right.length)) { var pk = hk.length ? hk : rightH, okH = pk.filter(function (k) { return rightH.indexOf(k) >= 0; }), badH = pk.filter(function (k) { return rightH.indexOf(k) < 0; }), missH = rightH.filter(function (k) { return pk.indexOf(k) < 0; });
        return Promise.all(okH.map(function (k) { return mo6ccJudge(holdEl(holdAt(k).i), 'correct', q('correct')); }).concat(badH.map(function (k) { return mo6ccJudge(holdEl(holdAt(k).i), 'wrong', q('wrong')); }))).then(function () { return { ok: !badH.length && !missH.length, missed: missH }; }); }
      var R = ctx.picks.size ? rightNow() : picked(), mine = ks.filter(function (k) { return /^\d+$/.test(k); }),   /* nothing tapped (See it done): the things take shaded are the ones marked */ pk2 = mine.length ? mine : R, ok = pk2.filter(function (x) { return R.indexOf(x) >= 0; }), bad2 = pk2.filter(function (x) { return R.indexOf(x) < 0; }), miss = R.filter(function (x) { return pk2.indexOf(x) < 0; });
      var mark = function (keys, st, o) { return Promise.all(keys.map(function (k) { var t = thingOf(+k); return t ? mo6ccJudge(t, st, Object.assign(q(st), o || {})) : null; })); };
      var jobs = [mark(ok, 'correct'), mark(bad2, 'wrong')];
      if (ctx.reveal && bad2.length && miss.length) jobs.push(shadeIds(miss).then(function () { return mark(miss, 'correct', { sound: false }); }));
      return Promise.all(jobs).then(function () { return { ok: !bad2.length && !miss.length, missed: miss }; }); },
    join: function () { return joinLines().reduce(function (ch, o, k) { return ch.then(function () { return joinOne(k); }); }, Promise.resolve()); } };
  ansL.forEach(function (o, k) { steps['join:' + k] = steps['join:#' + k] = function () { return joinOne(k); }; });
  W6.forEach(function (w) { steps['ring:' + w.name] = steps['ring:#' + w.i] = function () { return ringWay(w); }; });
  holds.forEach(function (h) { steps['check:#' + h.i] = function () { return checkOne(h); }; if (h.lab != null) steps['check:' + h.lab] = steps['check:#' + h.i]; });
  return { vb: [BW + SW, H], base: [fo.fo], retryAt: 'take', answer: function () { return [fr]; }, steps: steps,
    say: { check: holds.length ? 'counts the things in each printed group: ' + hsz.join(', ') : 'has no printed groups to check', group: joinMain ? 'joins the dots: the lines make the ' + g + ' equal groups' : main ? 'rings the ' + g + ' equal groups the arrangement already makes' : holdMain ? 'checks the printed groups: ' + g + ' equal groups' : 'deals the ' + n + ' ' + mo6Plural(noun, n) + ' into ' + g + ' equal groups',
      join: nd ? 'joins the dots: ' + (v.answer || []).length + ' lines between the ' + mo6Plural(noun, n) : 'has no dots to join', ring: W6.length ? 'rings the ' + W6.map(function (w) { return w.name === 'cols' ? 'columns' : w.name; }).join(', then the ') + ' of the arrangement' : 'has nothing to ring here',
      take: 'takes ' + take + ' of the ' + g + ' groups', write: 'writes ' + take + '/' + g + ' under the taken group', count: 'counts the things in the taken group: ' + right.length },
    canPlay: function (kind, key) { return !!steps[kind + ':' + key]; }, shape: function (kind, key) { var f = steps[kind + ':' + key]; return f ? f() : Promise.reject(new Error(kind + ':' + key + ' names nothing in this collection')); },
    pickEls: function (k) { var dm = /^d(\d+)$/.exec(String(k)); if (dm) { var dd = fo.host.querySelector('[data-cc-part=dot][data-i="' + dm[1] + '"]'); return dd ? [dd] : []; } if (/^\d+$/.test(String(k))) { var t = thingOf(+k); return t ? [t] : []; } var h = holdAt(k); return h && holdEl(h.i) ? [holdEl(h.i)] : []; } };
}
/* W-MO06-5 on Content Canvas: a row of up to 4 pictures, each its own collection (counting · groups at a picture's width, pitch 52, no room for a deal), at one scale,
   2 across when each fits; the picture's card, its letter and its tap (key: the letter) are Books'; a picture with its own fraction rings its own groups (group:A), shades them
   (take:A), writes its fraction at its foot, counts them (count:A); check:A counts its printed holders; the right picture is computed, never typed (mo6FrameRight) */
function mo6ccFrames(svg, v, P, ctx) {
  var L = layers(svg), F = v.frames, G = v.groups, T = v.take, want = v.want || 'part', ML = el('g', {}), FR = [], i;
  svg.insertBefore(ML, L.edges);   // the pictures lie over the cards' fills, under their edges and marks
  var fit2 = F.length >= 2 && F.every(function (f) { return mo6Geo(mo6Inherit(f, v), 192, { maxP: 52 }).p >= 34; }), cols = fit2 ? 2 : 1, fw = cols === 2 ? 213 : 430;
  F.forEach(function (f0, k) {
    var f = mo6Inherit(f0, v), n = +f.things, og = Math.max(1, Math.ceil(n / 8)),   /* a picture is never dealt: Content Canvas's groups only hold its things (its own fraction is Books', below) */ vals = mo6ccValues(f, og, f.take || 1, { frame: true, width: fw - 20, pitch: 52, fit: 'arrangement' });
    var fo = ccMount(ML, 0, 0, fw - 10, fw - 10, 200, { type: 'counting', variant: 'groups', values: vals }); fo.host.style.pointerEvents = 'none';   // a picture is tapped whole, on its card
    var vb = mo6ccVb(fo), hasHold = Array.isArray(f.given) && f.given.length > 0; fo.fo.setAttribute('height', vb[3] + 2 * CC_PAD);
    FR.push({ f: f, fo: fo, i: k, lab: String(f._lab), hh: 34 + vb[3] + 4 + (f.groups ? 46 : 0) + (hasHold ? 12 : 0), hold: hasHold });
  });
  var y = 8;
  for (i = 0; i < FR.length; i += cols) { var row = FR.slice(i, i + cols), rh = Math.max.apply(null, row.map(function (r) { return r.hh; })); row.forEach(function (r, k) { r.x = 5 + k * (fw + 4); r.y = y; r.h = rh; }); y += rh + 8; }
  var H = y, frames = [], opening = [];
  FR.forEach(function (r) {
    var f = r.f, lab = r.lab, d = 'M' + (r.x + 12) + ' ' + r.y + 'H' + (r.x + fw - 12) + 'Q' + (r.x + fw) + ' ' + r.y + ' ' + (r.x + fw) + ' ' + (r.y + 12) + 'V' + (r.y + r.h - 12) + 'Q' + (r.x + fw) + ' ' + (r.y + r.h) + ' ' + (r.x + fw - 12) + ' ' + (r.y + r.h) + 'H' + (r.x + 12) + 'Q' + r.x + ' ' + (r.y + r.h) + ' ' + r.x + ' ' + (r.y + r.h - 12) + 'V' + (r.y + 12) + 'Q' + r.x + ' ' + r.y + ' ' + (r.x + 12) + ' ' + r.y + 'Z';
    var fg = partG(L, lab, 'Picture ' + lab, d, [r.x + fw / 2, r.y + r.h / 2], ctx, { edges: d }); fg._path.classList.add('vm-mo6-frame'); fg._mark.setAttribute('x', r.x + fw - 22); fg._mark.setAttribute('y', r.y + 28); frames.push(fg); opening.push(fg);
    r.ox = r.x + 10 - 5; r.oy = r.y + 34; r.fo.fo.setAttribute('x', r.ox - CC_PAD); r.fo.fo.setAttribute('y', r.oy - CC_PAD); opening.push(r.fo.fo);
    r.tl = el('text', { class: 'vm-t start', x: r.x + 12, y: r.y + 25, 'aria-hidden': 'true' }, L.labels, lab); opening.push(r.tl);
    r.thingOf = function (k) { return r.fo.host.querySelector('[data-cc-part=thing][data-i="' + k + '"]'); };
    r.at = function (k) { var p = mo6ccAt(r.fo, k); return [p[0] + r.ox, p[1] + r.oy]; };
    r.right = mo6FrameRight(f, G, T, want); r.cst = {};
    if (f.groups) {   // a picture with its own fraction: its own way of ringing (rows or columns that make its groups, or blocks), taken and written at its foot
      var ways = mo6Ways(f.ring), w = ways[0] || (mo6Rows(f).length === f.groups ? 'rows' : 'cols'), rowsF = mo6Rows(f), cellsF = []; rowsF.forEach(function (m, q) { for (var j = 0; j < m; j++) cellsF.push([q, j]); });
      var grs = mo6WayGroups({ r: rowsF.length, c: Math.max.apply(null, rowsF), cell: cellsF }, w);
      r.way = { name: mo6WayName(w), blocks: typeof w === 'string' ? [] : w };
      r.rightIds = []; grs.slice(0, f.take || 1).forEach(function (a) { a.forEach(function (k) { r.rightIds.push(k); }); });
      r.fr = hide(fracText(L.labels, r.x + fw / 2, r.y + r.h - 30, f.take || 1, f.groups, { size: 20 }));
    }
  });
  if (P.hidden) opening.forEach(hide);
  var right = FR.filter(function (r) { return r.right; }).map(function (r) { return r.lab; });
  function groupOne(r) { if (!r || !r.way || r.ringed) return Promise.resolve(); r.ringed = true; return r.fo.interact('ring', { way: r.way.name, groups: r.way.blocks }).then(function () { Array.prototype.forEach.call(r.fo.host.querySelectorAll('[data-cc-part=way-ring]'), function (e) { e.classList.add('vm-group', 'vm-mo6-ring'); }); }); }
  function keepOf(r) { return r.rightIds.map(function (k) { return r.thingOf(k); }).filter(Boolean); }
  function writeUnder(r) { var xs = r.rightIds.map(function (k) { return r.at(k)[0]; }); if (xs.length) moveFrac(r.fr, (Math.min.apply(null, xs) + Math.max.apply(null, xs)) / 2); return M.shown(r.fr) ? Promise.resolve() : writeFrac(r.fr); }
  function takeOne(r) { if (!r || !r.way || r.taken) return Promise.resolve(); r.taken = true; var rest = range(+r.f.things).map(Number).filter(function (k) { return r.rightIds.indexOf(k) < 0; }).map(function (k) { return r.thingOf(k); }).filter(Boolean);
    return groupOne(r).then(function () { return r.rightIds.reduce(function (p, k) { return p.then(function () { return r.fo.interact('shade', { part: k, on: 'on' }); }); }, Promise.resolve()); }).then(function () { return M.rest(keepOf(r), rest); }).then(function () { return writeUnder(r); }); }   /* the fraction under the group take shaded (Issues #383) */
  function writeOne(r) { return r && r.fr && r.taken ? writeUnder(r) : Promise.resolve(); }   /* Issues #382: take:A has written it already, so after take it adds nothing */
  function countOne(r) { if (!r || !r.way) return Promise.resolve(); return takeOne(r).then(function () { if (r.cst.counted) return null; r.cst.counted = true; var s = mo6ccScale(r.fo), nums = r.rightIds.map(function (k, j) { var p = r.at(k), e = num(L.labels, p[0], p[1] + 6 * Math.max(.75, s), j + 1, 'sm'); e.setAttribute('data-mo6-count', r.lab); return e; }); return M.countBadge(nums, { keep: true }); }); }
  /* check:A: each printed holder of picture A counted by Content Canvas, its count under it: right when it holds one equal share of the question's groups and the set is G equal groups */
  function checkFrame(r) {
    var hs = Array.isArray(r.f.given) ? r.f.given : []; if (!r || r.checked || !hs.length) return Promise.resolve(); r.checked = true; var per = r.f.things / G, sz = Array.from(r.fo.host.querySelectorAll('[data-cc-part=holder]')).map(function (e) { return +e.dataset.h; }), setOk = mo6Equal(mo6GivenSizes(r.f)) && mo6GivenSizes(r.f).length === G;
    return sz.reduce(function (ch, h) { return ch.then(function () { return r.fo.interact('check', { holder: h }).then(function () { var e = r.fo.host.querySelector('[data-cc-part=holder][data-h="' + h + '"]'), c = e && e.querySelector('[data-cc-part=holder-count]'), ok = mo6GivenSizes(r.f)[h] === per, st = setOk ? 'correct' : ok ? null : 'wrong';
      if (st && c) { e.setAttribute('data-state', st); c.style.fill = 'var(--cc-base)'; } }); }); }, Promise.resolve());
  }
  function each(fn) { return function () { return FR.reduce(function (ch, r) { return ch.then(function () { return fn(r); }); }, Promise.resolve()); }; }
  var steps = { open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
    group: each(groupOne), take: each(takeOne), count: each(countOne), write: each(writeOne), check: each(checkFrame), ring: mo6None, join: mo6None,
    judge: function () { if (!right.length && !ctx.picks.size) return Promise.resolve({ ok: true }); return judgeAll(ctx, frames, right, chosen(ctx, right)); } };
  FR.forEach(function (r) { steps['group:' + r.lab] = function () { return groupOne(r); }; steps['take:' + r.lab] = function () { return takeOne(r); }; steps['count:' + r.lab] = function () { return countOne(r); }; steps['write:' + r.lab] = function () { return writeOne(r); }; steps['check:' + r.lab] = function () { return checkFrame(r); }; });
  return { vb: [BW, H], base: frames, retryAt: 'judge', steps: steps,
    answer: function () { var a = FR.filter(function (r) { return r.right; }).map(function (r) { return r.tl; }); return a.length ? a : FR.filter(function (r) { return r.fr && r.taken; }).map(function (r) { return r.fr; }).slice(-1); },
    say: { open: 'sees the pictures ' + FR.map(function (r) { return r.lab; }).join(', '), group: 'rings the equal groups in each picture that has its own', take: 'takes the groups and writes each picture\'s fraction', judge: right.length ? 'picks ' + andList(right) + ': ' + (want === 'whole' ? 'the ring round the whole collection' : 'the picture that shows ' + T + '/' + G) : 'checks each picture' },
    canPlay: function (kind, key) { return !!steps[kind + ':' + key]; }, shape: function (kind, key) { var f = steps[kind + ':' + key]; return f ? f() : Promise.reject(new Error(kind + ':' + key + ' names no frame (' + FR.map(function (r) { return r.lab; }).join(', ') + ')')); },
    pickEls: function (k) { var g = frames.filter(function (x) { return x._key === String(k); })[0]; if (g) return [g, g._edges]; var r = FR.filter(function (q) { return String(k).indexOf(q.lab + '.') === 0; })[0], t = r && r.thingOf(+String(k).slice(r.lab.length + 1)); return t ? [t] : []; } };
}

/* MO-05 on Content Canvas's figure · cut-shape (1 Dec 2026, plan step C; AI Agent, `changed` until Design approves). One shape and its straight cuts: the question's own
   outline (traced: any closed path, a hollow allowed) or the first form's square, rectangle, circle or triangle cut at fractions across. Canvas draws the shape, its lines
   offered faint (the child's tap is the offer's own button, cc:act cutAlong, which Books turns into a pick; the picked line is lit, chosen), the cut (cutAlong: the cut
   draws along the line and the shape is in its pieces) and the check (foldOver: the smaller side folded over the cut, or given a half-turn about its middle, check 'turn',
   its ghost dotted; Canvas measures whether it covers). Books keeps the words around it: the line labels, the verdict, each tried line's record and cross, and the scissors
   over a printed cut. Everything else stays Books' scene (CC['MO-05'].when): the row and the loose pieces, dots to join, the parts mode (tap or shade parts, lays, numbers,
   rounds, hidden cuts, cuts drawn as paths), kept folds, decor, printed marks and part labels, several shapes in one outline, check 'auto', and the Playground. */
var MO5_CC_KEYS = { shape: 1, cuts: 1, answer: 1, ask: 1, outline: 1, box: 1, labels: 1, given: 1, halves: 1, check: 1, checks: 1, one: 1 };
function mo5CanvasForm(v) {
  if (!v || typeof v !== 'object' || Object.keys(v).some(function (k) { return !MO5_CC_KEYS[k] && v[k] != null; })) return null;
  var i, ring, box, cuts, isIdx = function (x, n) { return typeof x === 'number' && x % 1 === 0 && x >= 0 && x < n; };
  if (v.outline == null) {   // the first form: {shape, cuts: fractions across, answer: the index of the cut that halves it}
    var shape = v.shape || 'square', at = v.cuts || [0.25, 0.5, 0.75]; if (['square', 'rect', 'circle', 'triangle'].indexOf(shape) < 0 || !Array.isArray(at) || !at.length || at.length > 6) return null;
    if (at.some(function (f) { return typeof f !== 'number' || !(f > 0 && f < 1); }) || v.given || v.labels || v.check || v.checks) return null;
    var bw = shape === 'rect' ? 270 : 230, bh = shape === 'rect' ? 170 : 230;
    ring = shape === 'circle' ? range(96).map(function (k) { var a = 2 * Math.PI * k / 96 - Math.PI / 2; return [bw / 2 + bw / 2 * Math.cos(a), bh / 2 + bh / 2 * Math.sin(a)]; })
      : shape === 'triangle' ? [[bw / 2, 0], [bw, bh], [0, bh]] : [[0, 0], [bw, 0], [bw, bh], [0, bh]];
    var good = v.answer == null ? 1 : v.answer; if (!isIdx(good, at.length)) return null;
    return { ring: ring, box: [0, 0, bw, bh], cuts: at.map(function (f) { return [f * bw, -10, f * bw, bh + 10]; }), labels: [], given: false, goods: [good], checks: at.map(function () { return 'fold'; }), ask: !!v.ask, multi: false };
  }
  if (typeof v.outline !== 'string') return null;
  var polys; try { polys = pathPolys(pathParse(v.outline)); } catch (e) { return null; }
  if (polys.length !== 1 || polys[0].length < 3) return null; ring = polys[0];
  if (Math.hypot(ring[0][0] - ring[ring.length - 1][0], ring[0][1] - ring[ring.length - 1][1]) < 1e-6) ring = ring.slice(0, -1);
  if (ring.length < 3 || ring.length > 600) return null;
  cuts = v.cuts; if (!Array.isArray(cuts) || !cuts.length || cuts.length > 6 || !cuts.every(function (c) { return Array.isArray(c) && c.length === 4 && c.every(function (x) { return typeof x === 'number' && isFinite(x); }); })) return null;
  var given = !!v.given; if (given && (cuts.length !== 1 || typeof v.halves !== 'boolean')) return null;
  var checks = Array.isArray(v.checks) ? v.checks : cuts.map(function () { return v.check; }); if (checks.length !== cuts.length || checks.some(function (c) { return c != null && c !== 'fold' && c !== 'turn'; })) return null;
  var goods = given ? [0] : [].concat(v.answer == null ? 0 : v.answer); if (!goods.every(function (g) { return isIdx(g, cuts.length); })) return null;
  if (v.labels != null && (!Array.isArray(v.labels) || v.labels.length > cuts.length)) return null;
  box = Array.isArray(v.box) && v.box.length === 4 && v.box.every(function (x) { return typeof x === 'number' && isFinite(x); }) ? v.box.slice() : null;
  for (i = 0; i < ring.length; i++) if (!isFinite(ring[i][0]) || !isFinite(ring[i][1])) return null;
  return { ring: ring, box: box, cuts: cuts, labels: (v.labels || []).map(function (t) { return t == null ? '' : String(t); }), given: given, halves: given ? !!v.halves : null, goods: goods,
    checks: checks.map(function (c) { return c === 'turn' ? 'turn' : 'fold'; }), ask: !!v.ask, multi: !given && !v.one && Array.isArray(v.answer) && v.answer.length > 1 };
}
/* the form laid out on the board, in Canvas's own 440 x 280 space (the component is mounted at 0, 0 at full width, so its units are the board's): every line's chord and
   the room every flap it may fold needs, scaled and centred as Books' scene does; null when Canvas would refuse it (ContentCanvas.validate) */
function mo5CanvasPlan(v) {
  var F = mo5CanvasForm(v); if (!F || !window.ContentCanvas || !ContentCanvas.validate) return null;
  var bb = pathBox([F.ring]), own = [bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]], G = { polys: [F.ring], bb: own, box: F.box || own };
  var src = F.cuts.map(function (c, i) { return mo5Line(G, c, F.checks[i]); }); if (src.some(function (o) { return !o; })) return null;
  var U = mo5Union(G, src), SM = 30, TOP = 36, uw = Math.max(1, U[2] - U[0]), uh = Math.max(1, U[3] - U[1]);
  var s = Math.min((BW - 2 * SM) / uw, (280 - TOP - 8) / uh, 250 / Math.max(own[2], own[3])), tx = BW / 2 - s * (U[0] + U[2]) / 2, ty = TOP - s * U[1];
  var mp = function (q) { return [+(s * q[0] + tx).toFixed(2), +(s * q[1] + ty).toFixed(2)]; }, ringB = F.ring.map(mp);
  var lines = src.map(function (o, i) { var b = mo5Board(o, mp); b.i = i; b.label = F.labels[i] || ''; b.good = F.given ? F.halves : F.goods.indexOf(i) >= 0; return b; });
  var segs = lines.map(function (o) { return [o.a[0] - 6 * o.u[0], o.a[1] - 6 * o.u[1], o.b[0] + 6 * o.u[0], o.b[1] + 6 * o.u[1]].map(function (x) { return +x.toFixed(2); }); });
  var values = { outline: 'traced', vertices: ringB, lines: F.given ? [segs[0]] : [], offers: F.given ? [] : segs.slice(), chosen: [] };
  try { ContentCanvas.validate({ type: 'figure', variant: 'cut-shape', values: values }); } catch (e) { return null; }
  return { F: F, lines: lines, segs: segs, ringB: ringB, values: values, bottom: ty + s * U[3], box: [s * U[0] + tx, s * U[2] + tx] };
}
/* each line's label just outside the shape beyond one end of its line (its upper end first), clear of the shape, of the other labels and of the verdict's row, inside the board */
function mo5CanvasLabels(lines, polysB, H, noteY) {
  var placed = [[2, noteY - 24, BW - 4, 34]], out = [];
  lines.forEach(function (o, i) {
    if (!o.label) return; var w = 8 + 11 * o.label.length, h = 20, ends = [[o.a, -1], [o.b, 1]].sort(function (p, q) { return p[0][1] - q[0][1] || p[0][0] - q[0][0]; }), cs = [];
    ends.forEach(function (en, k) { for (var d = 16; d <= 58; d += 6) [0, 1, -1, 2, -2].forEach(function (lat) { var c = [en[0][0] + en[1] * d * o.u[0] + lat * 13 * o.n[0], en[0][1] + en[1] * d * o.u[1] + lat * 13 * o.n[1]]; cs.push({ c: c, b: [c[0] - w / 2, c[1] - h / 2, w, h], r: 2 * (d - 16) + 40 * Math.abs(lat) + (k ? 14 : 0) }); }); });
    cs.sort(function (p, q) { return p.r - q.r; });
    var ok = function (x) { var b = x.b, g = [b[0] - 12, b[1] - 12, b[2] + 24, b[3] + 24]; if (b[0] < 2 || b[1] < 2 || b[0] + b[2] > BW - 2 || b[1] + b[3] > H - 2) return false;
      if (placed.some(function (t) { return g[0] < t[0] + t[2] && t[0] < g[0] + g[2] && g[1] < t[1] + t[3] && t[1] < g[1] + g[3]; })) return false;
      for (var gx = 0; gx <= 4; gx++) for (var gy = 0; gy <= 3; gy++) if (pathIn(polysB, b[0] + b[2] * gx / 4, b[1] + b[3] * gy / 3)) return false; return true; };
    var pick = cs.find(ok) || cs[0]; placed.push(pick.b); out[i] = pick.c;
  });
  return out;
}
CC['MO-05'] = function (svg, v, P, ctx) {
  var PL = mo5CanvasPlan(v); if (!PL) return cc5Route(svg, v, P, ctx);   // round 2 (1 Dec): every other MO-05 value draws on Content Canvas too
  svg.setAttribute('data-material', 'paper');
  var F = PL.F, lines = PL.lines, given = F.given, multi = F.multi, goods = F.goods, L = layers(svg), polysB = [PL.ringB], noteY = PL.bottom + 42, H = Math.max(300, Math.round(PL.bottom + 64));
  var names = lines.map(function (o, i) { return o.label || 'Cut ' + (i + 1); }), all = range(lines.length).map(Number);
  var id = 'vmclip' + (++CLIPN), defs = el('defs', {}, svg), shapeD = 'M' + PL.ringB.map(function (q) { return q[0] + ' ' + q[1]; }).join('L') + 'Z'; el('path', { d: shapeD, id: id + 'O' }, el('clipPath', { id: id + 'S' }, defs));
  var clipS = 'url(#' + id + 'S)', shapeId = id + 'O';
  /* Canvas's own state, kept here so every update says it whole: the lines cut (in the order cut), the lines offered (by their index in the values) */
  var cutI = given ? [0] : [], offered = given ? [] : all.slice(), folded = -1, busy = false;
  var h = ccMount(L.base, 0, 0, BW, 440, 280, { type: 'figure', variant: 'cut-shape', values: PL.values }, onAct);
  h.fo.setAttribute('data-figure', ''); h.fo.setAttribute('data-fig-box', PL.box[0].toFixed(2) + ' ' + PL.box[1].toFixed(2));
  var cs = function () { return h.host.querySelector('svg'); };
  function canvasValues(extra) { return Object.assign({ lines: cutI.map(function (i) { return PL.segs[i]; }), offers: offered.map(function (i) { return PL.segs[i]; }), chosen: [], foldedOver: -1 }, extra || {}); }
  /* the lines offered as Books' buttons: their key (cut<i>), their name, and whether the child has picked them */
  function tagOffers() { var sv = cs(); if (!sv) return; Array.prototype.forEach.call(sv.querySelectorAll('[data-cc-part=offer]'), function (g) { var i = offered[+g.dataset.i]; if (i == null) return; g.setAttribute('data-key', 'cut' + i); g.setAttribute('data-ti', '0'); g.setAttribute('aria-label', (lines[i].label ? 'Line ' : '') + names[i]); g.setAttribute('aria-pressed', String(ctx.picks.has('cut' + i))); }); }
  function cutKeys() { return Array.from(ctx.picks).filter(function (k) { return /^cut\d+$/.test(k); }).map(function (k) { return +k.slice(3); }).filter(function (i) { return !!lines[i]; }); }
  function paint() { if (folded >= 0) return; var ks = cutKeys(), lit = ks.length ? (multi ? ks : [ks[ks.length - 1]]) : F.ask || given ? [] : multi ? goods : [goods[0]];
    h.update({ values: canvasValues({ chosen: lit.map(function (i) { return offered.indexOf(i); }).filter(function (p) { return p >= 0; }) }) }); tagOffers(); }
  function onAct(d) {
    if (d.interaction !== 'cutAlong' || given || busy) return; var i = offered[d.args.offer]; if (i == null) return;
    var k = 'cut' + i, on = ctx.picks.has(k); if (multi) { if (on) ctx.picks.delete(k); else ctx.picks.add(k); } else { ctx.picks.clear(); ctx.picks.add(k); ctx.cut = i; }
    M.sound(multi && on ? 'deselect' : 'select', 0, { always: true, free: true }); paint();
  }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { clear0(); if (!busy) paint(); };   // the player's Clear: the lit line goes with the picks
  /* the labels, each in a group keyed by its line (the judge's target in a choice of lines), and a cross beside it for a line that does not make halves */
  var labAt = mo5CanvasLabels(lines, polysB, H, noteY), note = hide(el('text', { class: 'vm-t', x: BW / 2, y: noteY, 'aria-hidden': 'true' }, L.labels, ''));
  var jgs = lines.map(function (o, i) {
    var g = el('g', {}, L.labels), t = null, at = labAt[i]; g._key = 'cut' + i; g.setAttribute('aria-label', names[i]);
    if (at) t = el('text', { class: 'vm-t', x: at[0].toFixed(2), y: (at[1] + 6).toFixed(2), 'aria-hidden': 'true', 'data-label-of': 'cut' + i }, g, o.label);
    var up = o.a[1] <= o.b[1] ? [o.a, -1] : [o.b, 1], mx = at ? at[0] + 8 + 6 * o.label.length : up[0][0] + up[1] * 14 * o.u[0] + 14 * o.n[0], my = at ? at[1] + 8 : up[0][1] + up[1] * 14 * o.u[1] + 14 * o.n[1] + 7;
    g._mark = el('text', { class: 'vm-mark', x: mx.toFixed(2), y: my.toFixed(2), 'aria-hidden': 'true' }, t ? g : L.labels, '✕'); g._path = t || g._mark; return g;   // a line with no label: its cross stands on the layer itself (a group with nothing to show rests)
  });
  if (P.hidden) { hide(h.fo); jgs.forEach(hide); }
  tagOffers(); if (!given && !F.ask) paint();
  function chosenLines() { var ks = cutKeys(), ids = ks.length ? (multi ? ks.slice().sort(function (a, b) { return a - b; }) : [ks[ks.length - 1]]) : given ? [0] : multi ? goods.slice() : [goods[0]]; return ids.filter(function (i) { return !!lines[i]; }); }
  /* the cut: Canvas's cutAlong on a line offered (the others stay offered until the step lets them go); a printed cut is already an edge, so the scissors travel it (Books') */
  function cutLine(i) {
    if (cutI.indexOf(i) >= 0) return given ? M.interactions.slice({ layer: L.tool, cuts: [mo5Path(lines[i])], tool: 'scissors', material: 'paper' }) : Promise.resolve();
    var p = offered.indexOf(i); if (p < 0) { cutI.push(i); h.update({ values: canvasValues() }); return Promise.resolve(); }
    return h.interact('cutAlong', { offer: p }).then(function () { offered.splice(p, 1); cutI.push(i); tagOffers(); });
  }
  /* the check: the side of the cut laid on the other (fold, or a half-turn: check turn), Canvas's own verdict written under the shape ("they cover exactly") */
  function foldOne(i, said) {
    return together().then(function () { return unfoldNow(); }).then(function () {
      if (cutI.indexOf(i) < 0) { cutI.push(i); offered = offered.filter(function (j) { return j !== i; }); h.update({ values: canvasValues() }); }   // a fold on a line not cut yet: it is laid on as a crease
      var k = cutI.indexOf(i), o = lines[i]; folded = k;
      return h.interact('foldOver', { line: k, by: o.check === 'turn' ? 'turn' : 'fold' }).then(function () {
        var cov = (cs() || {}).dataset ? cs().dataset.ccCover === 'true' : o.good, txt = said || (multi ? names[i] + ': t' : 'T') + (cov ? 'hey cover exactly' : 'hey do not cover');
        return mo5Verdict(note, o, shapeId, txt, said ? o.good : cov); }).then(function () { return M.wait(M.reduced() ? 0 : 420); });
    });
  }
  function unfoldNow() { if (folded < 0) return Promise.resolve(); folded = -1; return h.interact('unfoldOver', {}); }
  /* apart (stage 3's apart, on Canvas's pieces): the pieces the cuts made move a little apart along each cut's normal and rest there; any later step brings them back first */
  var apartOn = null;
  function apart() {
    if (apartOn || !cutI.length) return Promise.resolve(); var sv = cs(), cells = sv ? Array.prototype.slice.call(sv.querySelectorAll('[data-cc-part=cell]')) : []; if (cells.length < 2) return Promise.resolve();
    var b = pathBox(polysB), gap = Math.min(10, 0.05 * Math.max(b[2] - b[0], b[3] - b[1])), edge = sv.querySelector('[data-cc-part=edge]');
    var offs = cells.map(function (c) { var bx = c.getBBox(), m = [bx.x + bx.width / 2, bx.y + bx.height / 2]; return cutI.reduce(function (s, i) { var o = lines[i], sd = (m[0] - o.a[0]) * o.n[0] + (m[1] - o.a[1]) * o.n[1] > 0 ? 1 : -1; return [s[0] + sd * gap * o.n[0] / 2, s[1] + sd * gap * o.n[1] / 2]; }, [0, 0]); });
    apartOn = { cells: cells, offs: offs, edge: edge }; if (edge) edge.style.opacity = 0;
    return M.glide(cells, function (e, j) { return offs[j]; });
  }
  function together() { var A = apartOn; if (!A) return Promise.resolve(); apartOn = null; return M.glide(A.cells, function (e, j) { return [-A.offs[j][0], -A.offs[j][1]]; }).then(function () { if (A.edge) A.edge.style.opacity = ''; }); }
  /* try each line (as Books' scene, 9 Nov stage 1): lit as the line in play, cut, laid, the verdict written ("P: they cover exactly"), laid back, the cut closed and the shape
     whole again; the line stays as its record, solid in the right role when it makes halves, in the wrong role with the kit's cross beside its label when not */
  var recs = [], tried = [];
  function tryOne(i) {
    if (given || tried[i] || !lines[i]) return Promise.resolve(); tried[i] = true; M.beatMark('try', 'line' + i); var o = lines[i], g = jgs[i], t = g.querySelector('text:not(.vm-mark)');
    if (t) t.setAttribute('data-role', 'action'); busy = true;
    return together().then(function () { h.update({ values: canvasValues({ chosen: offered.indexOf(i) >= 0 ? [offered.indexOf(i)] : [] }) }); tagOffers(); return M.wait(M.beat(note)); })
      .then(function () { return cutLine(i); }).then(function () { return foldOne(i, names[i] + ': t' + (o.good ? 'hey cover exactly' : 'hey do not cover')); })
      .then(unfoldNow).then(function () { cutI = cutI.filter(function (j) { return j !== i; }); offered = all.filter(function (j) { return cutI.indexOf(j) < 0; }); busy = false; paint(); })   // the cut closes: the shape is whole again
      .then(function () {
        var r = line(L.edges, o.a[0] - 6 * o.u[0], o.a[1] - 6 * o.u[1], o.b[0] + 6 * o.u[0], o.b[1] + 6 * o.u[1], 'vm-rec'); r.setAttribute('clip-path', clipS); r.setAttribute('aria-hidden', 'true'); r.setAttribute('data-state', o.good ? 'correct' : 'wrong');
        ['data-verdict', 'data-check', 'data-axis', 'data-side', 'data-shape'].forEach(function (a) { if (note.hasAttribute(a)) r.setAttribute(a, note.getAttribute(a)); }); r.setAttribute('data-label', names[i]); r.style.opacity = 0; recs[i] = r;
        if (t) { t.removeAttribute('data-role'); t.setAttribute('data-state', o.good ? 'correct' : 'wrong'); } g.setAttribute('data-state', o.good ? 'correct' : 'wrong'); g._mark.setAttribute('data-state', o.good ? 'correct' : 'wrong');
        if (M.say) M.say(names[i] + (o.good ? ': makes halves' : ': does not make halves'));
        return Promise.all([M.fadeIn([r])].concat(o.good ? [] : [M.fadeIn([g._mark])]));
      });
  }
  function tryAll() { return all.reduce(function (ch, i) { return ch.then(function () { return tryOne(i); }); }, Promise.resolve()); }
  function lineAt(key) { var k = String(key), i = k.charAt(0) === '#' ? +k.slice(1) : F.labels.indexOf(k); return i >= 0 && i % 1 === 0 && lines[i] && !given ? i : -1; }
  /* cut every chosen line in turn; the lines not chosen leave with their labels */
  function cutChosen(ids) {
    busy = true; var others = all.filter(function (j) { return ids.indexOf(j) < 0 && cutI.indexOf(j) < 0; }), away = others.map(function (j) { return jgs[j]; }).concat(others.map(function (j) { return recs[j]; })).filter(function (e) { return e && +getComputedStyle(e).opacity > 0; });
    return together().then(unfoldNow).then(function () { return ids.reduce(function (ch, i) { return ch.then(function () { if (recs[i]) recs[i].style.opacity = 0; return cutLine(i); }); }, Promise.resolve()); })
      .then(function () { offered = []; h.update({ values: canvasValues() }); return away.length ? M.leave(away) : null; }).then(function () { busy = false; });
  }
  function keepLines(spec) {
    if (spec != null && spec !== '') { var out = [], bad = []; String(spec).split(',').forEach(function (w) { var i = lineAt(w.trim()); if (i >= 0) { if (out.indexOf(i) < 0) out.push(i); } else bad.push(w.trim()); });
      if (bad.length) throw new Error('keep:' + spec + ' names no line ' + bad.join(', ') + ' (' + names.join(', ') + ')'); return out; }
    var green = all.filter(function (i) { return recs[i] && recs[i].getAttribute('data-state') === 'correct'; }); return green.length ? green : chosenLines();
  }
  function keep(spec) { var ks; try { ks = keepLines(spec); } catch (e) { return Promise.reject(e); } if (M.say) M.say('Kept: ' + ks.map(function (i) { return names[i]; }).join(', '));
    var lose = note.textContent && +getComputedStyle(note).opacity > 0 ? M.leave([note]) : Promise.resolve(); return lose.then(function () { return cutChosen(ks); }); }
  function canPlay(kind, key) { var k5 = String(key);
    if (kind === 'try') return lineAt(k5) >= 0;
    if (kind === 'cut') { var h5 = /^#(\d+)$/.exec(k5); return !!h5 && +h5[1] < chosenLines().length; }
    if (kind === 'fold') { var f5 = /^#(\d+)$/.exec(k5), ls = given ? [0] : chosenLines(); return f5 ? +f5[1] < ls.length : F.labels.indexOf(k5) >= 0; }
    if (kind === 'keep') { try { keepLines(k5); return true; } catch (e) { return false; } }
    return kind === 'apart' && k5 === ''; }
  function shape(kind, key) { var k5 = String(key);
    if (kind === 'try') { var i = lineAt(k5); return i >= 0 ? tryOne(i) : Promise.reject(new Error('try:' + k5 + ' names no line of the shape (' + all.map(function (j) { return F.labels[j] || '#' + j; }).join(', ') + ')')); }
    if (kind === 'cut') { var h5 = /^#(\d+)$/.exec(k5), ls = chosenLines(); return h5 && ls[+h5[1]] != null ? cutChosen(ls.slice(0, +h5[1] + 1)) : Promise.reject(new Error('cut:' + k5 + ' names no line of the cut (cut:#0 to cut:#' + (ls.length - 1) + ')')); }
    if (kind === 'fold') { var f5 = /^#(\d+)$/.exec(k5), lf = given ? [0] : chosenLines(), j = f5 ? lf[+f5[1]] : F.labels.indexOf(k5); return j != null && j >= 0 && lines[j] ? foldOne(j) : Promise.reject(new Error('fold:' + k5 + ' names no line of the cut (fold:#0 to fold:#' + (lf.length - 1) + ') and no named line')); }
    if (kind === 'keep') return keep(k5);
    if (kind === 'apart' && k5 === '') return apart();
    return Promise.reject(new Error(kind + ':' + k5 + ': this shape plays try, cut, fold and keep by a line, and apart')); }
  var none5 = function () { return Promise.resolve(); };
  var say = { try: 'tries each line in turn: cuts along it, lays one part on the other, and keeps its result', cut: 'cuts along ' + andList(chosenLines().map(function (i) { return names[i]; })), fold: 'lays one part on the other', unfold: 'lays it back', keep: 'keeps the lines that make halves and cuts them', apart: 'moves the parts a little apart',
    judge: given ? 'submits' : 'submits: ' + (multi ? 'the lines that make halves' : 'the cut ' + (goods.indexOf(chosenLines()[0]) >= 0 ? 'makes halves' : 'does not make halves')) };
  return { vb: [BW, H], base: [h.fo], retryAt: given ? null : 'cut', answer: function () { return [note]; }, say: say, shape: shape, canPlay: canPlay, lines: lines.length,
    pickEls: function (k) { var m = /^cut(\d+)$/.exec(String(k)); if (!m || !lines[+m[1]]) return []; var i = +m[1], sv = cs(), p = offered.indexOf(i), off = sv && p >= 0 ? sv.querySelector('[data-cc-part=offer][data-i="' + p + '"]') : null; return [recs[i] || off, jgs[i]].filter(Boolean); },
    steps: {
      open: function () { return P.hidden ? Promise.all([M.bringIn(h.fo)].concat(jgs.filter(function (g) { return g.querySelector('text:not(.vm-mark)'); }).map(function (g) { return M.bringIn(g); }))) : Promise.resolve(); },
      try: tryAll,
      sync: function () { paint(); return Promise.resolve(); },
      untry: function () {   // Clear: every tried line's record, cross and verdict go, and each line can be tried again
        var gone = M.unjudge(recs.filter(Boolean)), marks = []; recs = []; tried = [];
        jgs.forEach(function (g) { g.removeAttribute('data-state'); g._mark.removeAttribute('data-state'); var t = g.querySelector('text:not(.vm-mark)'); if (t) t.removeAttribute('data-state'); if (+getComputedStyle(g._mark).opacity > 0) marks.push(g._mark); });
        return M.leave(gone.concat(marks, [note])).then(function () { gone.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); paint(); });
      },
      keep: function () { return keep(null); },
      apart: apart,
      cut: function () { return cutChosen(chosenLines()); },
      fold: function () { var ls = given ? [0] : chosenLines(); return ls.reduce(function (ch, i) { return ch.then(function () { return foldOne(i); }); }, Promise.resolve()); },
      unfold: function () { return unfoldNow(); },
      /* the parts mode's and kept folds' steps: this form has neither, so they rest, as on Books' scene (no parts kit, no kept folds) */
      kfold: none5, kunfold: none5, lay: none5, number: none5, shade: none5, mark: none5, write: none5,
      judge: function () {
        if (given) return Promise.resolve(M.judge([note], 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; });
        if (multi) {
          var ls5 = goods.filter(function (i) { return lines[i]; }), nm5 = andList(ls5.map(function (i) { return names[i]; })), each = ls5.every(function (i) { var f1 = mo5Faces(polysB, mo5BoardCuts([lines[i]])); return f1.length === 2 && mo5Equal(f1); });
          var fc5 = each ? null : mo5Faces(polysB, mo5BoardCuts(ls5.map(function (i) { return lines[i]; }))), said = each ? 'Halves: ' + nm5 : nm5 + ': ' + fc5.length + (mo5Equal(fc5) ? ' equal parts' : ' parts, not equal');
          var right = goods.map(function (i) { return 'cut' + i; }), picked = chosenLines().map(function (i) { return 'cut' + i; });
          return M.leave([note]).then(function () { ['data-verdict', 'data-axis', 'data-side', 'data-shape', 'data-check'].forEach(function (a) { note.removeAttribute(a); }); note.textContent = said; return M.fadeIn([note]); })
            .then(function () { return judgeAll(ctx, jgs, right, picked); });
        }
        var i = chosenLines()[0], good = goods.indexOf(i) >= 0;
        if (v.outline == null && recs[i] && cutI.indexOf(i) < 0) return Promise.resolve(M.judge([recs[i]], good ? 'correct' : 'wrong', { quiet: ctx.quietRight && good })).then(function () { return { ok: good }; });   // after the tries the shape is whole: the chosen line's record is judged
        /* Check on the shape: Content Canvas's judge, its mark where it is clear of the outline and of every line (as Books' scene places its cross) */
        var edge = (cs() || svg).querySelector('[data-cc-part=edge]'), st = good ? 'correct' : 'wrong', bb = pathBox(polysB), best = null, bd = -1;
        for (var gi = 0; gi < 24; gi++) for (var gj = 0; gj < 24; gj++) { var q = [bb[0] + (gi + 0.5) * (bb[2] - bb[0]) / 24, bb[1] + (gj + 0.5) * (bb[3] - bb[1]) / 24]; if (!pathIn(polysB, q[0], q[1])) continue;
          var dd = lines.reduce(function (m, l) { return Math.min(m, Math.abs((q[0] - l.a[0]) * l.n[0] + (q[1] - l.a[1]) * l.n[1])); }, pathNear(polysB, q)); if (dd > bd) { bd = dd; best = q; } }
        return Promise.resolve(edge ? ContentCanvas.judge(edge, st, { hold: Promise.resolve(), sound: !(ctx.quietRight && good), at: best || 'inside' }) : M.judge([note], st)).then(function () { return { ok: good }; });
      } } };
};
CC['MO-05'].when = function () { return true; };   /* round 2 (1 Dec 2026, Hithesh: "finish the fallbacks too"): every MO-05 value draws on Content Canvas */
/* which Content Canvas scene draws MO-05's values: the first round's (one shape, straight cuts), else the row, the loose pieces, a sheet kept folded, or the
   rest of the outline form; the first form's values with keys its scene ignores are drawn as that scene draws them */
function cc5Route(svg, v, P, ctx) {
  if (v.pieces) return cc5Pieces(svg, v, P, ctx);
  if (v.shapes) return cc5Row(svg, v, P, ctx);
  if (v.outline != null && v.folds && !(Array.isArray(v.cuts) && v.cuts.length)) return cc5Folds(svg, v, P, ctx);
  if (v.outline != null) return cc5Outline(svg, v, P, ctx);
  var w = {}; ['shape', 'cuts', 'answer', 'ask'].forEach(function (k) { if (v[k] != null) w[k] = v[k]; }); return mo5CanvasPlan(w) ? CC['MO-05'](svg, w, P, ctx) : cc5Outline(svg, { outline: 'M0 0H230V230H0Z', cuts: [[115, -10, 115, 240]], given: true, halves: true }, P, ctx);
}
CC['MO-05:row'] = function (svg, v, P, ctx) { return cc5Row(svg, v, P, ctx); };
CC['MO-05:pieces'] = function (svg, v, P, ctx) { return cc5Pieces(svg, v, P, ctx); };
CC['MO-05:smallest'] = function (svg, v, P, ctx) { return cc5Smallest(svg, v, P, ctx); };

/* ================= MO-05 on Content Canvas: every family (1 Dec 2026, round 2: "finish the fallbacks too", Hithesh) =================
   The row, loose pieces, dots, the parts mode, kept folds and decor draw on Content Canvas's figure · cut-shape too: the shapes and their parts are the
   component's pieces (outline 'pieces', faces: Books' own geometry computes them, mo5Faces, so p<i> keeps its reading order), the decor is its decor,
   the cut its cutThrough or cutAlong, the check its foldOver, a part laid on a part its layPiece (or, across two shapes of a row, a component laid
   over both for the lay), the parts apart its movePieces, the kept folds its foldKept / unfoldKept, the dots its dots (pickDot), the taps its
   pickPiece / pickShape / cutAlong buttons. Books keeps the words (labels, verdicts, counts, the summary), each result's record and cross, and
   the judge's choices. */
/* one component over the board box B = [x, y, w, h]: its 440 x 280 space is scaled to cover the box (it may reach past the box's sides, where it is
   empty); c(q) takes a board point into the component, b(q) back. Its host passes taps through except on its own buttons (.vm-cc5) */
function cc5Mount(layer, B, values, onAct) {
  var k = Math.max(B[2] / 440, B[3] / 280), w = 440 * k, x = B[0] + (B[2] - w) / 2, y = B[1] + (B[3] - 280 * k) / 2;
  var h = ccMount(layer, x, y, w, 440, 280, { type: 'figure', variant: 'cut-shape', values: values }, onAct); h.fo.classList.add('vm-cc5');
  h.kk = k; h.c = function (q) { return [+((q[0] - x) / k).toFixed(2), +((q[1] - y) / k).toFixed(2)]; }; h.b = function (q) { return [x + q[0] * k, y + q[1] * k]; };
  h.ring = function (r) { return r.map(h.c); }; h.svgEl = function () { return h.host.querySelector('svg'); };
  h.cell = function (i) { var sv = h.svgEl(); return sv ? sv.querySelector('[data-cc-part=cell][data-i="' + i + '"]') : null; };
  h.cells = function () { var sv = h.svgEl(); return sv ? Array.prototype.slice.call(sv.querySelectorAll('[data-cc-part=cell]')) : []; };
  h.line = function (o) { var a = h.c(o.a), b = h.c(o.b); return [a[0] - 6 * o.u[0] / k, a[1] - 6 * o.u[1] / k, b[0] + 6 * o.u[0] / k, b[1] + 6 * o.u[1] / k].map(function (z) { return +z.toFixed(2); }); };
  h.decor = function (list) { return list.map(function (dc) { return { d: pathMap(dc.segs, dc.s / k, (dc.tx - x) / k, (dc.ty - y) / k), role: dc.role, line: !!dc.line }; }); };   // decor segs in the values' frame, with its board fit (s, tx, ty)
  return h;
}
/* a face ring for Canvas: closed rings lose a repeated last point; very fine rings (a traced curve) keep at most 600 points */
function cc5Ring(r) { var p = r.slice(); if (p.length > 1 && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-6) p.pop(); if (p.length > 600) { var st = p.length / 600, q = []; for (var i = 0; i < 600; i++) q.push(p[Math.floor(i * st)]); p = q; } return p; }
/* the kit's tints on Canvas: take is the component's shaded, teal and gold its hues, emphasis its grape */
function cc5Hue(role) { return role === 'teal' || role === 'gold' ? role : role === 'emphasis' ? 'grape' : null; }
/* Content Canvas's judge on some of the component's pieces (the choices of a lay or a tap): the hue and the mark inside each piece */
function cc5Judge(h, idx, st, ctx, o) { return Promise.all(idx.map(function (i) { var c = h.cell(i); return c ? ContentCanvas.judge(c, st, Object.assign({ hold: Promise.resolve(), sound: !(ctx.quietRight && st === 'correct'), at: 'inside' }, o || {})) : null; })); }
/* a toned rim on a piece after its lay (the record of its result) and its cross when the result is not what was wanted */
function cc5Rim(L, h, ring, good) { var d = 'M' + ring.map(function (q) { var b = h.b(q); return b[0].toFixed(2) + ' ' + b[1].toFixed(2); }).join('L') + 'Z', g = el('g', { class: 'vm-pg', 'data-tone': good ? 'correct' : 'negative', 'aria-hidden': 'true' }, L.edges); el('path', { d: d, class: 'vm-pe' }, g); return g; }
var CC5_NONE = function () { return Promise.resolve(); };
/* the order parts are numbered in: reading order, or clockwise from the top when there are more than 2 and every part meets the middle (a roti cut through its centre) */
function cc5Order(fs, polys) { var c = pathCentre(polys), b = pathBox(polys), tol = 0.03 * Math.max(b[2] - b[0], b[3] - b[1]), ix = fs.map(function (f, j) { return j; });
  if (fs.length > 2 && fs.every(function (f) { return f.some(function (q) { return Math.hypot(q[0] - c[0], q[1] - c[1]) <= tol; }); })) { var ang = function (f) { var m = pathCentre([f]), a = Math.atan2(m[1] - c[1], m[0] - c[0]) + Math.PI / 2; return (a + 4 * Math.PI) % (2 * Math.PI); }; ix.sort(function (p, q) { return ang(fs[p]) - ang(fs[q]); }); }
  return ix; }

/* MO-05.2 loose pieces on Content Canvas: every piece one face of one component over the board, laid on another by its layPiece (turned, turned over
   about a line, landing where Books' mo5LayGeo says), the verdict Books' (mo5Lays, computed in the values' frame); a set laid end to end, piece by
   piece, numbered as it lands. Layout, taps, words and judge as Books' old MO-05:pieces scene (deleted 3 Dec 2026). */
function cc5Pieces(svg, v, P, ctx) {
  svg.setAttribute('data-material', 'paper');
  var vv0 = v.pieces && v.pieces.length ? v : MO5_PIECES, refI = mo5RefPiece(vv0), vv = refI >= 0 ? mo5SplitValues(vv0, refI) : vv0, PS = vv.pieces.map(function (pc) { return mo5PieceGeo(pc); }), LS = mo5Lays(vv), want = vv.want === 'gap' ? 'gap' : 'cover';
  var groups = Array.isArray(vv.groups) && vv.groups.length ? vv.groups : null, L = layers(svg);
  var cells = groups ? groups.map(function (gr) { return { ids: gr.pieces.slice(), label: gr.label != null && String(gr.label) !== '' ? String(gr.label) : null, caption: gr.caption || null }; }) : [{ ids: PS.map(function (p, i) { return i; }), label: null, caption: null }];
  function grow(b, q) { return [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; }
  cells.forEach(function (c) { var b = [Infinity, Infinity, -Infinity, -Infinity]; c.ids.forEach(function (i) { b = grow(b, PS[i].bb); PS[i].decor.forEach(function (dc) { b = grow(b, segBox(dc.segs)); }); });
    LS.forEach(function (l) { if (c.ids.indexOf(l.mi) < 0) return; (l.set ? l.mis.map(function (mi, k) { return [mi, l.ms[k]]; }) : [[l.mi, l.geo.m]]).forEach(function (pm) { var m = pm[1], bm = PS[pm[0]].bb; [[bm[0], bm[1]], [bm[2], bm[1]], [bm[0], bm[3]], [bm[2], bm[3]]].forEach(function (q) { var x = m[0] * q[0] + m[2] * q[1] + m[4], y = m[1] * q[0] + m[3] * q[1] + m[5]; b = grow(b, [x, y, x, y]); }); }); });
    if (!groups && Array.isArray(vv.box)) b = grow(b, [vv.box[0], vv.box[1], vv.box[0] + vv.box[2], vv.box[1] + vv.box[3]]);
    c.b = b; c.w = Math.max(1, b[2] - b[0]); c.h = Math.max(1, b[3] - b[1]); });
  var cols = groups ? Math.min(4, cells.length) : 1, rows = Math.ceil(cells.length / cols), cw = groups ? (BW - 20) / cols : BW - 60, chMax = groups ? (rows === 1 ? 150 : 120) : 250;
  var s = Math.min.apply(null, cells.map(function (c) { return Math.min((cw - (groups ? 18 : 0)) / c.w, chMax / c.h); })), y = 24;
  for (var r = 0; r < rows; r++) { var row = cells.slice(r * cols, (r + 1) * cols), rh = Math.max.apply(null, row.map(function (c) { return s * c.h; }));
    row.forEach(function (c, k) { var cx = groups ? BW / 2 + (k - (row.length - 1) / 2) * cw : BW / 2; c.tx = cx - s * (c.b[0] + c.b[2]) / 2; c.ty = y + (rh - s * c.h) / 2 - s * c.b[1]; c.cx = cx; c.top = y; c.rh = rh; c.labY = y + rh + 26; c.verY = y + rh + 50; });
    y += rh + 66; }
  var cellOf = []; cells.forEach(function (c, k) { c.ids.forEach(function (i) { cellOf[i] = k; }); });
  var anyText = !groups && vv.pieces.some(function (pc) { return (pc.label != null && String(pc.label) !== '') || pc.caption; }), noteY = groups ? 0 : cells[0].labY + (anyText ? 34 : 6), sumY = groups ? y + 30 : noteY + 34, H = Math.round(sumY + 24);
  /* the pieces in the board's frame, then one component over the figure's part of the board */
  var items = PS.map(function (p, i) { var pc = vv.pieces[i], c = cells[cellOf[i]], mp = function (q) { return [s * q[0] + c.tx, s * q[1] + c.ty]; }, lab = pc.label != null && String(pc.label) !== '' ? String(pc.label) : null;
    return { i: i, c: c, mp: mp, polysB: p.polys.map(function (pp) { return pp.map(mp); }), lab: lab, tap: !groups && !!lab && pc.tap !== false, shade: pc.shade || null, decor: p.decor.map(function (dc) { return { segs: dc.segs, role: dc.role, line: dc.line, s: s, tx: c.tx, ty: c.ty }; }) }; });
  var figBot = groups ? y - 66 + 4 : cells[0].top + cells[0].rh + 4, h = cc5Mount(L.base, [0, 4, BW, figBot], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] }, onAct);
  var faces = [], owner = [];   // one face per polygon of each piece (a piece is one polygon in every value seen; extra polygons follow, owned by their piece)
  items.forEach(function (it) { it.faces = []; it.polysB.forEach(function (pp) { it.faces.push(faces.length); owner.push(it.i); faces.push(cc5Ring(h.ring(pp))); }); });
  var decorAll = [].concat.apply([], items.map(function (it) { return h.decor(it.decor); }));
  var shaded = [], tints = {}; items.forEach(function (it) { if (!it.shade) return; var hue = cc5Hue(it.shade); if (!hue) shaded = shaded.concat(it.faces); else (tints[hue] = tints[hue] || []).push.apply(tints[hue], it.faces); });
  var picked = [], laid = [];
  function vals() { return { outline: 'pieces', faces: faces, decor: decorAll, shaded: shaded, tints: Object.keys(tints).map(function (k) { return { hue: k, pieces: tints[k] }; }), pickParts: items.some(function (it) { return it.tap; }), partsPicked: picked, laid: laid }; }
  h.update({ values: vals() }); h.fo.setAttribute('data-figure', ''); h.fo.setAttribute('data-fig-box', '10 ' + (BW - 10));
  /* taps: a lettered piece is its own button (pickPiece), its unlettered mates (a lay names them #i) ring with it; a lettered group is one button over its cell */
  var keyOf = {}, targets = [];
  items.forEach(function (it) { if (!it.tap) return; it.key = it.lab; it.mates = (vv.lays || []).map(function (l) { var ix = function (x) { var m = /^#(\d+)$/.exec(String(x)); return m && items[+m[1]] && !items[+m[1]].tap ? +m[1] : -1; }; return String(l.move) === it.lab ? ix(l.onto) : String(l.onto) === it.lab ? ix(l.move) : -1; }).filter(function (j) { return j >= 0; });
    it.ids = [it.i].concat(it.mates); keyOf[it.key] = it; targets.push(it); });
  var groupBtns = [];
  if (groups) cells.forEach(function (c) { if (!c.label) return; var bx = [c.cx - cw / 2 + 4, c.top - 6, cw - 8, c.rh + 12], t = { key: c.label, ids: c.ids.slice(), cell: c };
    t.hit = el('rect', { class: 'vm-hit-box vm-group-hit', x: bx[0].toFixed(2), y: bx[1].toFixed(2), width: bx[2].toFixed(2), height: bx[3].toFixed(2), rx: 10, tabindex: 0, 'data-ti': '0', role: 'button', 'data-key': c.label, 'aria-label': 'Pair ' + c.label, 'aria-pressed': 'false' }, L.labels);
    var tap5 = function () { toggle(t.key); }; t.hit.addEventListener('click', tap5); t.hit.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap5(); } }); keyOf[t.key] = t; targets.push(t); groupBtns.push(t); });
  function toggle(key) { var on = ctx.picks.has(key); if (on) ctx.picks.delete(key); else { if (ctx.one && keyOf[key] && !keyOf[key].cell) targets.forEach(function (t) { if (t.key !== key && !t.cell) ctx.picks.delete(t.key); }); ctx.picks.add(key); } M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); paint(); }
  function onAct(d) { if (d.interaction !== 'pickPiece') return; var i = owner[d.args.part], it = items[i]; if (!it) return; var t = it.tap ? it : targets.filter(function (x) { return !x.cell && x.ids.indexOf(i) >= 0; })[0]; if (t) toggle(t.key); }
  function tag() { h.cells().forEach(function (c) { var it = items[owner[+c.dataset.i]]; if (!it || !it.tap) { c.removeAttribute('role'); c.removeAttribute('tabindex'); c.classList.remove('cc-svg-button'); c.style.pointerEvents = 'none'; c.style.cursor = ''; return; }
    c.setAttribute('data-key', it.key); c.setAttribute('data-ti', '0'); c.setAttribute('aria-label', 'Piece ' + it.lab); c.setAttribute('aria-pressed', String(ctx.picks.has(it.key))); }); }
  function paint() { picked = []; targets.forEach(function (t) { if (ctx.picks.has(t.key)) t.ids.forEach(function (i) { picked = picked.concat(items[i].faces); }); if (t.hit) t.hit.setAttribute('aria-pressed', String(ctx.picks.has(t.key))); }); h.update({ values: vals() }); tag(); }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { clear0(); paint(); };
  paint();
  /* the words: labels under their pieces (no groups) or under their cells */
  var texts = [];
  if (!groups) items.forEach(function (it, i) { var t = it.lab || vv.pieces[i].caption; if (!t) return; var bb = pathBox(it.polysB); texts.push(el('text', { class: 'vm-t' + (it.lab ? '' : ' sm'), x: ((bb[0] + bb[2]) / 2).toFixed(2), y: cells[0].labY.toFixed(2), 'aria-hidden': 'true', 'data-label-kind': 'piece-label' }, L.labels, String(t))); });
  else cells.forEach(function (c, k) { var t = c.label || c.caption; if (t) texts.push(el('text', { class: 'vm-t' + (c.label ? '' : ' sm'), x: c.cx.toFixed(2), y: c.labY.toFixed(2), 'aria-hidden': 'true', 'data-label-kind': 'cell-label-' + Math.floor(k / cols) }, L.labels, String(t))); });
  /* the given piece alone on the left, a dashed line between it and the choices */
  var split = null; if (refI >= 0) { var tb = pathBox(items[refI].polysB), others = items.filter(function (it) { return it.i !== refI; }).map(function (it) { return pathBox(it.polysB)[0]; }), xm = (tb[2] + Math.min.apply(null, others)) / 2;
    split = el('line', { x1: xm.toFixed(2), y1: (cells[0].top - 8).toFixed(2), x2: xm.toFixed(2), y2: (cells[0].labY + 10).toFixed(2), class: 'vm-split', 'data-split': String(refI), 'aria-hidden': 'true' }, L.base); }
  if (P.hidden) { hide(h.fo); texts.forEach(hide); if (split) hide(split); }
  var notes = [], shown = null, rims = [], marks = [];
  function noteFor(l) { var t = el('text', { class: 'vm-t' + (groups ? ' sm' : ''), x: (groups ? cells[cellOf[l.mi]].cx : BW / 2).toFixed(2), y: (groups ? cells[cellOf[l.mi]].verY : noteY).toFixed(2), 'aria-hidden': 'true' }, L.labels, ''); t.setAttribute('data-verdict', l.cover ? 'cover' : 'gap'); t.setAttribute('data-miss', l.miss.toFixed(3)); return hide(t); }
  function sayOf(l) { var pre = !groups && LS.length > 1 ? mo5LayName({ id: l.id }) : '', w = l.cover ? 'over exactly' : l.more ? 'over it and more' : '';
    if (l.set) return (groups ? '' : pre + l.mis.length + ' pieces ') + (l.cover ? 'cover exactly' : l.more ? 'cover it and more' : 'do not cover');
    return pre + (l.cover ? 'covers exactly' : l.more ? 'covers it and more' : 'does not cover'); }
  /* where a piece lands: its board landing (mo5LayGeo's matrix on its centroid), and the turn its matrix makes */
  function landing(it, m) { var c0 = polyCentroid(it.polysB.map(function (pp) { return pp.map(function (q) { return [(q[0] - it.c.tx) / s, (q[1] - it.c.ty) / s]; }); })), d = mo5Rot(m, c0); return it.mp(d); }
  var done = {};
  function layOne(k) {
    var l = LS[k]; if (!l || done[k]) return Promise.resolve(); done[k] = true; M.beatMark('lay', 'onto ' + l.ti);
    var lay = l.lay, mv = items[l.mi], on = items[l.ti], pre = shown && !groups ? M.leave([shown]) : Promise.resolve(), t = notes[k] = noteFor(l);
    var flip = lay.flip ? (Array.isArray(lay.flip) ? h.c(mv.mp([lay.flip[0], lay.flip[1]])).concat(h.c(mv.mp([lay.flip[2], lay.flip[3]]))) : true) : false;
    var plays = l.set ? l.mis.map(function (mi, j) { var it = items[mi], m = l.ms[j]; return { part: it.faces[0], onto: on.faces[0], turn: Math.atan2(m[1], m[0]) * 180 / Math.PI, at: h.c(landing(it, m)) }; })
      : [{ part: mv.faces[0], onto: on.faces[0], turn: +lay.turn || 0, flip: flip, at: h.c(mv.mp(l.geo.dest ? [(l.geo.dest[0]), l.geo.dest[1]] : [0, 0])) }];
    var nums = [];
    return pre.then(function () { return plays.reduce(function (ch, a, j) { return ch.then(function () { return h.interact('layPiece', a); }).then(function () { if (!l.set) return null; var at = h.b(a.at), n = num(L.labels, at[0], at[1] + 6, j + 1, 'act'); nums.push(n); return M.countBadge([n], { keep: true }); }); }, Promise.resolve()); })
      .then(function () { show(t); shown = t; var txt = sayOf(l); if (M.say) M.say(txt); return M.typeIn(t, txt); })
      .then(function () { return M.wait(M.beat(t)); })
      .then(function () { return Promise.all([h.interact('unlay', {}), nums.length ? M.leave(nums) : null]); })
      .then(function () { nums.forEach(function (n) { if (n.parentNode) n.parentNode.removeChild(n); });
        var keep = l.set ? on : mv; keep.faces.forEach(function (f) { rims.push(cc5Rim(L, h, faces[f], l.cover)); });
        if (!l.cover) { var cen = pathCentre(keep.polysB), mk = el('text', { class: 'vm-mark', x: cen[0].toFixed(2), y: (cen[1] + 7).toFixed(2), 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); marks.push(mk); return M.fadeIn([mk]); } return null; });
  }
  function layAll() { return LS.reduce(function (ch, l, k) { return ch.then(function () { return layOne(k); }); }, Promise.resolve()); }
  /* which taps are right: a target is right when every lay of its pieces (as the moving piece, else as the one laid on) gives the verdict wanted */
  var right = targets.filter(function (t) { var ls = LS.filter(function (l) { return t.ids.indexOf(l.mi) >= 0; }); if (!ls.length) ls = LS.filter(function (l) { return t.ids.indexOf(l.ti) >= 0; }); return ls.length && ls.every(function (l) { return (l.cover ? 'cover' : 'gap') === want; }); }).map(function (t) { return t.key; });
  var sum = hide(el('text', { class: 'vm-t', x: BW / 2, y: sumY.toFixed(2), 'aria-hidden': 'true' }, L.labels, ''));
  var ids = LS.map(function (l) { return l.id; });
  return { vb: [BW, H], base: [h.fo].concat(texts, split ? [split] : []), retryAt: null, lays: LS.map(function (l) { return { id: l.id, cover: l.cover, more: l.more, miss: l.miss }; }),
    answer: function () { return targets.length ? [sum] : [shown || notes[notes.length - 1]].filter(Boolean); },
    say: { lay: 'lays one piece on the other: it covers exactly, or it does not', judge: targets.length ? 'picks the ' + (groups ? 'pairs' : 'pieces') + ' that ' + (want === 'cover' ? 'cover exactly' : 'do not cover') : 'judges what the lay shows' },
    pickEls: function (k) { var t = keyOf[String(k)]; if (!t) return []; return t.ids.map(function (i) { return h.cell(items[i].faces[0]); }).concat(t.hit ? [t.hit] : []).filter(Boolean); },
    canPlay: function (kind, key) { return kind === 'lay' && ids.indexOf(String(key)) >= 0; },
    shape: function (kind, key) { var k = kind === 'lay' ? ids.indexOf(String(key)) : -1; return k >= 0 ? layOne(k) : Promise.reject(new Error(kind + ':' + key + ' names no lay of the pieces (' + ids.map(function (i) { return 'lay:' + i; }).join(', ') + ')')); },
    steps: {
      open: function () { return P.hidden ? Promise.all([M.bringIn(h.fo)].concat(texts.map(function (t) { return M.bringIn(t); }), split ? [M.bringIn(split)] : [])) : Promise.resolve(); },
      lay: layAll, sync: function () { paint(); return Promise.resolve(); },
      kfold: CC5_NONE, kunfold: CC5_NONE, try: CC5_NONE, keep: CC5_NONE, cut: CC5_NONE, fold: CC5_NONE, unfold: CC5_NONE, apart: CC5_NONE, number: CC5_NONE, mark: CC5_NONE, write: CC5_NONE, shade: CC5_NONE,
      judge: function () {
        var picks = Array.from(ctx.picks).filter(function (k) { return keyOf[k]; });
        if (!targets.length) { var t = shown || notes[notes.length - 1]; return Promise.resolve(t && t.textContent ? M.judge([t], 'correct', { quiet: ctx.quietRight }) : null).then(function () { return { ok: true }; }); }
        var mine = picks.length ? picks : right, ok = mine.filter(function (k) { return right.indexOf(k) >= 0; }), bad = mine.filter(function (k) { return right.indexOf(k) < 0; }), miss = right.filter(function (k) { return mine.indexOf(k) < 0; });
        sum.textContent = right.length ? (want === 'cover' ? 'Covers exactly: ' : 'Does not cover: ') + andList(right) : want === 'cover' ? 'None of them covers exactly' : 'Every one covers exactly';
        var faceIds = function (keys) { return [].concat.apply([], keys.map(function (k) { var t = keyOf[k]; return [].concat.apply([], (t.cell ? t.ids : [t.i]).map(function (i) { return items[i].faces; })); })); };   // a lettered piece is judged alone, not its unlettered mate
        return (shown && !groups ? M.leave([shown]) : Promise.resolve()).then(function () { show(sum); return M.fadeIn([sum]); })
          .then(function () { var jobs = [cc5Judge(h, faceIds(ok), 'correct', ctx), cc5Judge(h, faceIds(bad), 'wrong', ctx)]; if (ctx.reveal && bad.length && miss.length) jobs.push(cc5Judge(h, faceIds(miss), 'correct', ctx, { sound: false })); return Promise.all(jobs); })
          .then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
      } } };
}

/* MO-05.1 a row of shapes on Content Canvas: each shape its own component, laid out as Books' row lays it out (mo5RowRuns, mo5RowCap, mo5RowGeo); a
   lettered shape is one button (pickShape, ringed when picked); its printed cuts make its pieces (mo5Faces); the cut is cutThrough along each, the
   check foldOver (fold, or a half-turn with check turn) and no words, a toned rim and a cross; lines to tap are its offers (picks <label>.cut<k>);
   parts are its pieces (tap, shade in kit tints, numbered); a lay of a part on a part (of the same shape or another) is played on a component laid
   over both parts for the lay. */
function cc5Row(svg, v, P, ctx) {
  var BW = mo5RowBoard(v); svg.setAttribute('data-material', 'paper');
  var col5 = v.layout === 'column', list = (v.shapes && v.shapes.length ? v.shapes : MO5_ROW).slice(0, 8), n = list.length;
  var geo = list.map(function (sh) { return mo5RowGeo(sh); }), runs = col5 ? list.map(function (x, i) { return { ids: [i], title: null }; }) : mo5RowRuns(n, v.groups, mo5RowCap(list, geo, n, v.groups, BW), BW > BOARD_W), rows = runs.length, cols = Math.max.apply(null, runs.map(function (r) { return r.ids.length; }));
  var cw = (BW - 20) / cols, chH = rows === 1 ? 150 : 120, TOP = 18, TT = 28, L = layers(svg), items = [], titles = [], y = TOP;
  var layRefs = {}; (v.lays || []).forEach(function (l) { [l && l.move, l && l.onto].forEach(function (r) { var m5 = /^(.+)\.p\d+$/.exec(String(r)); if (m5) layRefs[m5[1]] = 1; }); });
  geo.forEach(function (q) { q.s = Math.min((cw - 18) / q.uw, chH / q.uh); });
  runs.forEach(function (ru, r) {
    var inRow = ru.ids.length, top = y + (ru.title ? TT : 0), named = ru.ids.some(function (i) { return list[i].label != null && String(list[i].label) !== ''; });
    var tight = v.groups || col5, rch = tight ? Math.max(48, Math.max.apply(null, ru.ids.map(function (i) { return geo[i].s * geo[i].uh; }))) : chH, vy = top + rch + (tight && !named ? 28 : 52);
    if (ru.title) titles.push(el('text', { class: 'vm-t sm', x: (BW / 2).toFixed(2), y: (y + 18).toFixed(2), 'aria-hidden': 'true', 'data-group-title': '' }, L.labels, ru.title));
    ru.ids.forEach(function (i, c) {
      var sh = list[i], cx = BW / 2 + (c - (inRow - 1) / 2) * cw, q = geo[i], G = q.G, U = q.U, s = q.s, tx = cx - s * (U[0] + U[2]) / 2, ty = top + (rch - s * q.uh) / 2 - s * U[1], mp = function (p) { return [s * p[0] + tx, s * p[1] + ty]; };
      var polysB = G.polys.map(function (p) { return p.map(mp); }), labelled = sh.label != null && String(sh.label) !== '', key = labelled ? String(sh.label) : 's' + i, two = q.two;
      var bos = q.os.map(function (o) { return mo5Board(o, mp); }).filter(Boolean), good5 = [].concat(sh.answer == null ? [] : sh.answer).map(Number);
      var cl = q.cl.map(function (o, k) { var bo = mo5Board(o, mp); if (!bo) return null; bo.k = k; bo.good = good5.indexOf(k) >= 0; bo.pk = key + '.cut' + k; return bo; });
      var sayLift = sh.say ? Math.max(0, (rch - s * q.uh) / 2) : 0, lab = labelled ? el('text', { class: 'vm-t', x: cx.toFixed(2), y: top + rch + 28 - sayLift, 'aria-hidden': 'true', 'data-label-kind': 'row-label-' + r }, L.labels, key) : null;
      var ver = hide(el('text', { class: 'vm-t sm', x: cx.toFixed(2), y: vy - sayLift, 'aria-hidden': 'true', 'data-verdict': '' }, L.labels, ''));
      var it = items[i] = { i: i, sh: sh, key: key, labelled: labelled, polysB: polysB, mp: mp, bos: bos, cl: cl, cutL: [], two: two, lab: lab, ver: ver, cx: cx, top: top, rch: rch, s: s, tx: tx, ty: ty, q: q,
        o: two ? null : bos[0], parts: two ? (q.plain ? mo5Parts(polysB, bos) : mo5Faces(polysB, mo5BoardCuts(bos)).length) : 0,
        halves: sh.halves === 'auto' ? !!bos[0] && !two && mo5CoverMiss(polysB, Object.assign({}, bos[0], { check: sh.check === 'turn' ? 'turn' : 'fold' })) <= 0.03 : !!sh.halves,
        hasParts: sh.shade != null || sh.tap === 'parts' || sh.number != null || !!layRefs[key] || !!layRefs['#' + i], open: sh.tap === 'parts' && !labelled, shaded: {}, picked: false, checked: false, folded: false };
      it.box = sh.say ? [cx - cw / 2 + 4, top + sayLift - 10, cw - 8, (vy - sayLift + 34) - (top + sayLift - 10)] : [cx - cw / 2 + 4, top - 4, cw - 8, vy + 12 - (top - 4)];
      it.h = cc5Mount(L.base, [cx - cw / 2, top - 6, cw, rch + 12], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] }, function (d) { onAct(it, d); });
      it.decor = it.h.decor(q.DS.map(function (dc) { return { segs: dc.segs, role: dc.role, line: dc.line, s: s, tx: tx, ty: ty }; }));
      it.faces = function () { return mo5Faces(polysB, mo5BoardCuts(bos.concat(it.cutL))); };
      if (it.hasParts && sh.shade) sh.shade.forEach(function (g, k) { if (g && g.given) shadeGroupNow(it, k, true); });
      draw(it);
    });
    y = top + rch + (tight && !named ? 42 : 66);
  });
  var sumY = y + 34, H = Math.round(sumY + 30), sum = hide(el('text', { class: 'vm-t', x: (BW / 2).toFixed(2), y: sumY.toFixed(2), 'aria-hidden': 'true' }, L.labels, ''));
  items[0].h.fo.setAttribute('data-figure', ''); items[0].h.fo.setAttribute('data-fig-box', '10 ' + (BW - 10));
  /* a shape's values for Canvas: its pieces, its decor, the lines still to tap, the shaded and tinted parts, the pick */
  function hueOf(it, k) { return cc5Hue(mo5Tint(it.sh.shade || [], k)); }
  function vals(it, extra) {
    var fs = it.faces(), tints = {}, shaded = []; Object.keys(it.shaded).forEach(function (pi) { var k = it.shaded[pi], hue = hueOf(it, k); if (+pi >= fs.length) return; if (!hue) shaded.push(+pi); else (tints[hue] = tints[hue] || []).push(+pi); });
    var offers = it.cl.filter(function (o) { return o && it.cutL.indexOf(o) < 0 && !it.linesGone; });
    return Object.assign({ outline: 'pieces', faces: fs.map(function (f) { return cc5Ring(it.h.ring(f)); }), decor: it.decor, shaded: shaded, tints: Object.keys(tints).map(function (h5) { return { hue: h5, pieces: tints[h5] }; }),
      offers: offers.map(function (o) { return it.h.line(o); }), chosen: offers.map(function (o, j) { return ctx.picks.has(o.pk) ? j : -1; }).filter(function (j) { return j >= 0; }),
      pickable: it.labelled && !it.open, picked: it.labelled && ctx.picks.has(it.key), pickParts: !!it.open, partsPicked: it.open ? fs.map(function (f, j) { return ctx.picks.has(it.key + '.p' + j) ? j : -1; }).filter(function (j) { return j >= 0; }) : [],
      lines: it.o && !it.o.pl ? [it.h.line(it.o)] : [], foldedOver: -1, foldBy: it.sh.check === 'turn' && !it.two ? 'turn' : 'fold', tag: '' }, extra || {});
  }
  function draw(it, extra) { it.offersNow = it.cl.filter(function (o) { return o && it.cutL.indexOf(o) < 0 && !it.linesGone; }); it.h.update({ values: vals(it, extra) }); tag(it); }
  function tag(it) { var sv = it.h.svgEl(); if (!sv) return; var pb = sv.querySelector('[data-cc-part=pick]'); if (pb) { pb.setAttribute('data-key', it.key); pb.setAttribute('data-ti', '0'); pb.setAttribute('aria-label', 'Shape ' + it.key); }
    Array.prototype.forEach.call(sv.querySelectorAll('[data-cc-part=offer]'), function (g) { var o = it.offersNow[+g.dataset.i]; if (!o) return; g.setAttribute('data-key', o.pk); g.setAttribute('data-ti', '0'); g.setAttribute('aria-label', 'Shape ' + it.key + ', line ' + (o.k + 1)); g.setAttribute('aria-pressed', String(ctx.picks.has(o.pk))); if (!it.labelled) { g.style.pointerEvents = 'none'; g.removeAttribute('role'); g.removeAttribute('tabindex'); } });
    it.h.cells().forEach(function (c) { if (!it.open) return; var j = +c.dataset.i; c.setAttribute('data-key', it.key + '.p' + j); c.setAttribute('data-ti', '0'); c.setAttribute('aria-label', 'Shape ' + it.key + ', part ' + (j + 1)); if (it.shaded[j] != null) { c.style.pointerEvents = 'none'; c.setAttribute('tabindex', '-1'); } }); }
  function onAct(it, d) {
    var k, on;
    if (d.interaction === 'pickShape' && it.labelled) { k = it.key; on = ctx.picks.has(k); if (on) ctx.picks.delete(k); else { if (ctx.one) items.forEach(function (x) { if (x !== it) ctx.picks.delete(x.key); }); ctx.picks.add(k); if (it.sh.tap === 'parts') it.open = true; } }
    else if (d.interaction === 'cutAlong' && it.labelled) { var o = it.offersNow[d.args.offer]; if (!o) return; k = o.pk; on = ctx.picks.has(k); if (on) ctx.picks.delete(k); else ctx.picks.add(k); }
    else if (d.interaction === 'pickPiece' && it.open) { k = it.key + '.p' + d.args.part; on = ctx.picks.has(k); Array.from(ctx.picks).forEach(function (x) { if (x.indexOf(it.key + '.p') !== 0) ctx.picks.delete(x); }); if (on) ctx.picks.delete(k); else ctx.picks.add(k); }
    else return;
    M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); items.forEach(function (x) { draw(x); });
  }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear = function () { clear0(); items.forEach(function (x) { draw(x); }); };
  var opening = [].concat(items.map(function (it) { return it.h.fo; }), items.map(function (it) { return it.lab; }).filter(Boolean), titles);
  if (P.hidden) opening.forEach(hide);
  /* the cut: each printed cut traced by Canvas's cutThrough, then the lines picked on the shape (else its answer's), the shape in its new pieces */
  function cutOne(it) {
    if (it.cutDone) return Promise.resolve(); it.cutDone = true;
    var chosen = it.cl.filter(function (o) { return o && ctx.picks.has(o.pk); }); if (!chosen.length) chosen = it.cl.filter(function (o) { return o && o.good; });
    var ch = it.bos.reduce(function (p, o) { return p.then(function () { return it.h.interact('cutThrough', { pts: (o.pl || [o.a, o.b]).map(it.h.c), faces: vals(it).faces }); }); }, Promise.resolve());
    return ch.then(function () { return chosen.reduce(function (p, o) { return p.then(function () { it.cutL.push(o); ctx.picks.delete(o.pk); var f = vals(it).faces; it.linesGone = true; return it.h.interact('cutThrough', { pts: (o.pl || [o.a, o.b]).map(it.h.c), faces: f }); }); }, Promise.resolve()); })
      .then(function () { if (it.sh.tap === 'parts') it.open = true; draw(it); if (it.cl.length) { it.checked = true; return equalNote(it, it.faces()); } return null; });
  }
  function equalNote(it, fs) { var eq = mo5Equal(fs), t = fs.length + (eq ? ' equal parts' : ' parts, not equal'); it.ver.setAttribute('data-parts', String(fs.length)); it.ver.setAttribute('data-equal', String(eq)); show(it.ver); return M.typeIn(it.ver, cw < 130 ? fs.length + (eq ? ' equal' : ' not equal') : t); }
  /* the check: one straight cut folds (or turns) on Canvas; two cuts or a drawn cut write their count of parts */
  function foldOne(it) {
    if (it.checked) return Promise.resolve(); it.checked = true;
    if (it.two || (it.o && it.o.pl)) { if (it.sh.mark === 'equal') return equalNote(it, mo5Faces(it.polysB, mo5BoardCuts(it.bos))); it.ver.setAttribute('data-parts', String(it.parts)); show(it.ver); return M.typeIn(it.ver, it.parts + ' parts'); }
    if (!it.o) return Promise.resolve();
    it.folded = true; return it.h.interact('foldOver', { line: 0, by: it.sh.check === 'turn' ? 'turn' : 'fold' }).then(function () { return rowResult(it); });
  }
  function rowResult(it) { var good = it.halves, o = it.o; ['data-verdict', 'data-check', 'data-axis', 'data-side'].forEach(function (a) { it.ver.removeAttribute(a); });
    it.ver.setAttribute('data-verdict', good ? 'cover' : 'gap'); it.ver.setAttribute('data-check', it.sh.check === 'turn' ? 'turn' : 'fold'); it.ver.setAttribute('data-axis', [o.a[0], o.a[1], o.b[0], o.b[1]].map(function (x) { return x.toFixed(2); }).join(' ')); it.ver.setAttribute('aria-label', 'Shape ' + it.key + ': the parts ' + (good ? 'cover exactly' : 'do not cover'));
    if (M.say) M.say(it.key + ': they ' + (good ? 'cover exactly' : 'do not cover'));
    it.rim = it.rim || cc5Rim(L, it.h, it.h.ring(it.polysB[0]), good); it.rim.setAttribute('data-row-result', good ? 'cover' : 'gap'); it.rim.setAttribute('data-row-key', it.key);
    if (it.sh.say) { show(it.ver); it.ver.textContent = good ? 'Covers completely' : 'Does not cover completely'; }
    if (!good) { var b = pathBox(it.polysB); it.mark = it.mark || el('text', { class: 'vm-mark', x: (b[2] - 4).toFixed(2), y: (b[1] + 14).toFixed(2), 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); return M.fadeIn([it.mark]); } return Promise.resolve(); }
  function unfoldOne(it) { if (!it.folded) return Promise.resolve(); it.folded = false; return it.h.interact('unfoldOver', {}); }
  function together(list, f) { return M.cutsTogether && M.cutsTogether(list.length, list.length) || list.length >= 3 ? Promise.all(list.map(f)) : list.reduce(function (p, it) { return p.then(function () { return f(it); }); }, Promise.resolve()); }
  /* numbers on the parts (Books' words), in reading order */
  function numberOne(it) { if (!it.sh.number) return Promise.resolve(); var fs = it.faces(), ns = cc5Order(fs, it.polysB).map(function (j, r) { var c = pathCentre([fs[j]]); return num(L.labels, c[0], c[1] + 6, r + 1, it.shaded[j] != null ? 'act' : ''); }); it.nums = ns; if (M.say) M.say(fs.length + ' parts'); return M.countBadge(ns, { keep: true }); }
  /* shading: a group's parts (the parts tapped, else its own), on Canvas, in the group's kit tint */
  function shadeGroupNow(it, k, quiet) {
    var g = (it.sh.shade || [])[k]; if (!g) return Promise.resolve(); var fs = it.faces(), want = g.parts.map(function (r) { return mo5PartRef(fs, mo5IsPt(r) ? it.mp(r) : r); }).filter(function (j) { return j >= 0; });
    var tapped = fs.map(function (f, j) { return ctx.picks.has(it.key + '.p' + j) && it.shaded[j] == null ? j : -1; }).filter(function (j) { return j >= 0; });
    var ids = !quiet && tapped.length ? tapped : want.filter(function (j) { return it.shaded[j] == null; });
    ids.forEach(function (j) { it.shaded[j] = k; ctx.picks.delete(it.key + '.p' + j); });
    if (quiet) return Promise.resolve();
    draw(it); var nm = g.name != null ? String(g.name) : null, nn = Object.keys(it.shaded).filter(function (j) { return it.shaded[j] === k; }).length;
    if (M.say) M.say((nm || 'The shape') + ': ' + nn + ' part' + (nn === 1 ? '' : 's') + ' shaded');
    if (it.ver.textContent) return Promise.resolve(); show(it.ver); return M.typeIn(it.ver, nm ? nm.charAt(0).toUpperCase() + nm.slice(1) + ': ' + nn + ' of the ' + fs.length + ' parts' : nn + ' of the ' + fs.length + ' parts shaded');
  }
  function shadeAll(it) { return (it.sh.shade || []).reduce(function (p, g, k) { return p.then(function () { return g && !g.given ? shadeGroupNow(it, k) : null; }); }, Promise.resolve()); }
  /* a lay of a part on a part: a component over both parts plays it (Canvas's layPiece), the verdict Books' (mo5LayGeo, mo5LayMiss) */
  var layIds = (v.lays || []).map(function (l, k) { return mo5PartLayId(l, k); }), layDone = {}, layNote = null;
  function partRef(r) { var m5 = /^(.+)\.(p\d+)$/.exec(String(r)); if (!m5) return null; var it = items.filter(function (x) { return x.labelled ? x.key === m5[1] : '#' + x.i === m5[1]; })[0]; if (!it) return null; var fs = it.faces(), j = mo5PartRef(fs, m5[2]); return j >= 0 ? { it: it, j: j, f: fs[j] } : null; }
  function partRefPt(r) { if (!Array.isArray(r)) return partRef(r); var hit = null; items.some(function (it) { var fs = it.faces(), j = mo5PartRef(fs, it.mp(r)); if (j >= 0) { hit = { it: it, j: j, f: fs[j] }; return true; } return false; }); return hit; }
  function layOne(k) {
    var l = (v.lays || [])[k]; if (!l || layDone[k]) return Promise.resolve(); layDone[k] = true; M.beatMark('lay', 'onto ' + l.onto);
    var A = partRefPt(l.move), B = partRefPt(l.onto); if (!A || !B) return Promise.reject(new Error('lay:' + layIds[k] + ': its parts are not in the row'));
    var mp5 = A.it.mp, g = mo5LayGeo([A.f], [B.f], l, mp5), miss = mo5LayMiss([A.f], [B.f], g.m), cover = miss <= 0.03, want = l.want === 'gap' ? 'gap' : 'cover';
    var bb = pathBox([A.f, B.f, A.f.map(function (q) { return mo5Rot(g.m, q); })]), pad = 8, ov = cc5Mount(L.tool, [bb[0] - pad, bb[1] - pad, bb[2] - bb[0] + 2 * pad, bb[3] - bb[1] + 2 * pad], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] });
    ov.update({ values: { outline: 'pieces', faces: [cc5Ring(ov.ring(A.f)), cc5Ring(ov.ring(B.f))], shaded: A.it.shaded[A.j] != null && !hueOf(A.it, A.it.shaded[A.j]) ? [0] : [] } });
    var hideA = A.it.h.cell(A.j); if (hideA) hideA.style.opacity = 0;
    var flip = l.flip ? (Array.isArray(l.flip) ? ov.c(mp5([l.flip[0], l.flip[1]])).concat(ov.c(mp5([l.flip[2], l.flip[3]]))) : true) : false;
    var note = layNote = layNote || hide(el('text', { class: 'vm-t', x: Math.min(BW - 70, Math.max(70, pathCentre([A.f])[0])).toFixed(2), y: sumY.toFixed(2), 'aria-hidden': 'true' }, L.labels, ''));
    var txt = ((v.lays || []).length > 1 ? mo5LayName(l) : '') + (cover ? 'covers exactly' : 'does not cover');
    return (note.textContent ? M.leave([note]) : Promise.resolve()).then(function () { return ov.interact('layPiece', { part: 0, onto: 1, turn: +l.turn || 0, flip: flip, at: ov.c(g.dest) }); })
      .then(function () { note.setAttribute('x', Math.min(BW - 70, Math.max(70, pathCentre([A.f])[0])).toFixed(2)); note.setAttribute('data-verdict', cover ? 'cover' : 'gap'); note.setAttribute('data-want', want); show(note); if (M.say) M.say(txt); return M.typeIn(note, txt); })
      .then(function () { return M.wait(M.beat(note)); }).then(function () { return ov.interact('unlay', {}); })
      .then(function () { if (ov.fo.parentNode) ov.fo.parentNode.removeChild(ov.fo); if (hideA) hideA.style.opacity = ''; [A, B].forEach(function (X) { cc5Rim(L, X.it.h, X.it.h.ring(X.f), cover).setAttribute('data-lay-rec', layIds[k]); });
        if ((cover ? 'cover' : 'gap') !== want) { var c5 = pathCentre([A.f]), mk = el('text', { class: 'vm-mark', x: c5[0].toFixed(2), y: (c5[1] + 7).toFixed(2), 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); return M.fadeIn([mk]); } return null; });
  }
  function layAll() { return (v.lays || []).reduce(function (p, l, k) { return p.then(function () { return layOne(k); }); }, Promise.resolve()); }
  /* the answer: the shapes asked for (answer), else the shapes cut into halves */
  var right = Array.isArray(v.answer) ? v.answer.map(String) : items.filter(function (it) { return it.labelled && it.halves; }).map(function (it) { return it.key; });
  function itemAt(k5) { return items.filter(function (it) { return it.labelled ? it.key === k5 : '#' + it.i === k5; })[0]; }
  function groupAt(key) { var m5 = /^(.+)\.(.+)$/.exec(key), out = null; if (m5) { var it = itemAt(m5[1]); if (it) (it.sh.shade || []).forEach(function (g, k) { if (out || !g || g.given) return; if (String(k) === m5[2] || (g.name != null && String(g.name) === m5[2])) out = { it: it, k: k }; }); }
    if (!out) items.some(function (it) { return (it.sh.shade || []).some(function (g, k) { if (g && !g.given && g.name != null && String(g.name) === key) { out = { it: it, k: k }; return true; } return false; }); }); return out; }
  function shape(kind, key, keep) {
    var k5 = String(key);
    if (kind === 'shade') { var gk = groupAt(k5); return gk ? shadeGroupNow(gk.it, gk.k) : Promise.reject(new Error('shade:' + key + ' names no tint of the row (shade:<label>.<k or name>)')); }
    if (kind === 'lay') { var li = layIds.indexOf(k5); return li >= 0 ? layOne(li) : Promise.reject(new Error('lay:' + key + ' names no lay of the row')); }
    var list5 = k5.split(','), its = list5.map(function (x) { var it = itemAt(x.trim()); if (!it) throw new Error('no shape ' + x + ' in the row'); return it; });
    if (kind === 'cut') return together(its, cutOne);
    if (kind === 'unfold') return Promise.all(its.map(unfoldOne));
    var was = its.map(function (it) { return it.checked; });
    return together(its, cutOne).then(function () { return together(its, foldOne); }).then(function () { if (keep || was.every(Boolean) || !its.some(function (it) { return it.folded; })) return null; return M.wait(M.beat(its[0].ver)).then(function () { return Promise.all(its.map(unfoldOne)); }); });
  }
  function canPlay(kind, key) { var k5 = String(key); if (kind === 'shade') return !!groupAt(k5); if (kind === 'lay') return layIds.indexOf(k5) >= 0; return k5.split(',').every(function (x) { return !!itemAt(x.trim()); }); }
  var say = { cut: 'cuts each shape along its line' + (list.some(function (sh) { return Array.isArray(sh.cuts) && sh.cuts.length > 1; }) ? 's' : ''), fold: list.some(function (sh) { return sh.check === 'turn'; }) ? 'lays one part of each shape on the other: folds it over its cut, or turns it half a turn' : 'folds each shape over its cut',
    judge: Array.isArray(v.answer) ? 'picks the shapes the question asks for' : 'picks the shapes cut into halves', shade: 'shades the parts of each shape', number: 'numbers the parts', lay: 'lays a part on a part: it covers exactly, or it does not' };
  return { vb: [BW, H], base: opening, retryAt: null, say: say, shape: shape, canPlay: canPlay,
    answer: function () { return layNote && layNote.textContent && v.answer == null ? [layNote] : [sum]; },
    figs: function () { var o = {}; items.forEach(function (it) { if (it.labelled) o[it.key] = it.box; }); return o; },
    done: function () { var o = {}; items.forEach(function (it) { if (it.labelled && it.checked) o[it.key] = it.halves ? 1 : 'gap'; }); return o; },
    focus: function (labels) { items.forEach(function (it) { if (!it.labelled) return; it.h.fo.style.opacity = labels && labels.indexOf(it.key) < 0 ? 'var(--cc-rest, .4)' : ''; }); },
    spotted: function (key) { items.forEach(function (it) { it.ver.style.visibility = key && it.key !== key ? 'hidden' : ''; }); },
    pickEls: function (k) { var k5 = String(k), it = items.filter(function (x) { return x.key === k5; })[0]; if (it) return [it.h.fo];
      var m5 = /^(.+)\.(cut|p)(\d+)$/.exec(k5); if (!m5) return []; it = items.filter(function (x) { return x.key === m5[1]; })[0]; if (!it) return []; var sv = it.h.svgEl(); if (!sv) return [];
      if (m5[2] === 'p') return [it.h.cell(+m5[3])].filter(Boolean); var o = it.cl[+m5[3]], p = it.offersNow ? it.offersNow.indexOf(o) : -1; return [p >= 0 ? sv.querySelector('[data-cc-part=offer][data-i="' + p + '"]') : sv.querySelector('[data-cc-part=edge]')].filter(Boolean); },
    steps: {
      open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      sync: function () { items.forEach(function (x) { draw(x); }); return Promise.resolve(); },
      cut: function () { return together(items.filter(function (it) { return !it.cutDone; }), cutOne); },
      fold: function () { return together(items.filter(function (it) { return !it.checked; }), foldOne); },
      unfold: function () { return Promise.all(items.map(unfoldOne)); },
      number: function () { return items.reduce(function (p, it) { return p.then(function () { return numberOne(it); }); }, Promise.resolve()); },
      lay: layAll,
      shade: function () { return items.reduce(function (p, it) { return p.then(function () { return shadeAll(it); }); }, Promise.resolve()); },
      kfold: CC5_NONE, kunfold: CC5_NONE, try: CC5_NONE, keep: CC5_NONE, apart: CC5_NONE, mark: CC5_NONE, write: CC5_NONE,
      judge: function () {
        if (layNote && layNote.textContent && v.answer == null) return Promise.resolve(M.judge([layNote], 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; });
        sum.textContent = Array.isArray(v.answer) ? (right.length ? (right.every(function (k) { var it = itemAt(k); return it && mo5Equal(it.faces()); }) ? 'Equal parts: ' : '') + andList(right) : 'None of them') : right.length ? 'Halves: ' + andList(right) : 'None of them is cut into halves';
        var picks = Array.from(ctx.picks).filter(function (k) { return items.some(function (it) { return it.labelled && it.key === k; }); }), mine = picks.length ? picks : right;
        var ok = mine.filter(function (k) { return right.indexOf(k) >= 0; }), bad = mine.filter(function (k) { return right.indexOf(k) < 0; }), miss = right.filter(function (k) { return mine.indexOf(k) < 0; });
        var mark = function (keys, st, o) { return Promise.all(keys.map(function (k) { var it = itemAt(k), e = it && it.h.svgEl() && it.h.svgEl().querySelector('[data-cc-part=edge]'); return e ? ContentCanvas.judge(e, st, Object.assign({ hold: Promise.resolve(), sound: !(ctx.quietRight && st === 'correct'), at: 'inside' }, o || {})) : null; })); };
        return (layNote && layNote.textContent ? M.leave([layNote]) : Promise.resolve()).then(function () { show(sum); return M.fadeIn([sum]); })
          .then(function () { var jobs = [mark(ok, 'correct'), mark(bad, 'wrong')]; if (ctx.reveal && bad.length && miss.length) jobs.push(mark(miss, 'correct', { sound: false })); return Promise.all(jobs); })
          .then(function () { return { ok: !bad.length && !miss.length, missed: miss }; });
      } } };
}

/* a sheet folded and kept folded, then opened with every crease (folds, no cuts: Books' mo5Folds): Canvas's foldKept and unfoldKept, its creases;
   judge writes how many parts the creases make and whether they are equal */
function cc5Folds(svg, v, P, ctx) {
  svg.setAttribute('data-material', 'paper');
  var G = mo5Geo(v.outline, v.box), DS = mo5DecorSegs(v.decor), U = [G.box[0], G.box[1], G.box[0] + G.box[2], G.box[1] + G.box[3]], L = layers(svg);
  DS.forEach(function (dc) { var b = segBox(dc.segs); U = [Math.min(U[0], b[0]), Math.min(U[1], b[1]), Math.max(U[2], b[2]), Math.max(U[3], b[3])]; });
  var uw = Math.max(1, U[2] - U[0]), uh = Math.max(1, U[3] - U[1]), s = Math.min((BW - 60) / uw, 230 / uh, 250 / Math.max(G.bb[2], G.bb[3])), tx = BW / 2 - s * (U[0] + U[2]) / 2, ty = 36 - s * U[1], bottom = ty + s * U[3], H = Math.round(bottom + 64);
  var mp = function (q) { return [s * q[0] + tx, s * q[1] + ty]; }, polysB = G.polys.map(function (p) { return p.map(mp); });
  var h = cc5Mount(L.base, [0, 0, BW, bottom + 8], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] });
  var folds = (v.folds || []).map(function (f) { var a = h.c(mp([f[0], f[1]])), b = h.c(mp([f[2], f[3]])); return a.concat(b); }), made = 0;
  h.update({ values: { outline: 'pieces', faces: polysB.map(function (p) { return cc5Ring(h.ring(p)); }), decor: h.decor(DS.map(function (dc) { return { segs: dc.segs, role: dc.role, line: dc.line, s: s, tx: tx, ty: ty }; })) } });
  h.fo.setAttribute('data-figure', ''); h.fo.setAttribute('data-fig-box', '10 ' + (BW - 10));
  var note = hide(el('text', { class: 'vm-t', x: BW / 2, y: bottom + 42, 'aria-hidden': 'true' }, L.labels, ''));
  if (P.hidden) hide(h.fo);
  function foldTo(k) { var ch = Promise.resolve(); for (var j = made; j < k; j++) (function (j) { ch = ch.then(function () { made = j + 1; if (M.say) M.say('Fold ' + (j + 1) + (j ? ', on the paper still folded' : '')); return h.interact('foldKept', { line: folds[j] }); }); })(j); return ch; }
  function unfoldAll() { var ch = Promise.resolve(); for (var j = made; j > 0; j--) ch = ch.then(function () { made--; return h.interact('unfoldKept', {}); }); return ch; }
  return { vb: [BW, H], base: [h.fo], retryAt: null, answer: function () { return [note]; }, say: { fold: 'folds the paper and keeps it folded', unfold: 'opens it: every fold leaves a crease', judge: 'counts the parts the creases make' },
    canPlay: function (kind, key) { return kind === 'fold' && /^\d+$/.test(String(key)) && +key >= 1 && +key <= folds.length; },
    shape: function (kind, key) { return kind === 'fold' && /^\d+$/.test(String(key)) && +key >= 1 && +key <= folds.length ? foldTo(+key) : Promise.reject(new Error('fold:' + key + ' names no fold (fold:1 to fold:' + folds.length + ')')); },
    steps: { open: function () { return P.hidden ? M.bringIn(h.fo) : Promise.resolve(); }, fold: function () { return foldTo(folds.length); }, unfold: unfoldAll,
      kfold: CC5_NONE, kunfold: CC5_NONE, try: CC5_NONE, keep: CC5_NONE, cut: CC5_NONE, lay: CC5_NONE, apart: CC5_NONE, number: CC5_NONE, mark: CC5_NONE, write: CC5_NONE, shade: CC5_NONE, sync: CC5_NONE,
      judge: function () { var fc = mo5Faces(polysB, (v.folds || []).map(function (f) { return [mp([f[0], f[1]])[0], mp([f[0], f[1]])[1], mp([f[2], f[3]])[0], mp([f[2], f[3]])[1]]; })), eq = mo5Equal(fc);
        note.setAttribute('data-parts', String(fc.length)); note.setAttribute('data-equal', String(eq)); show(note);
        return M.typeIn(note, fc.length + (eq ? ' equal parts' : ' parts, not equal')).then(function () { return M.judge([note], 'correct', { quiet: ctx.quietRight }); }).then(function () { return { ok: true }; }); } } };
}

/* the outline form on Content Canvas, everything beyond one shape with straight cuts (CC['MO-05']'s first round): dots to join (one or several
   lines), the parts mode (parts tapped, shaded, numbered, laid, apart, marked; cuts in rounds, hidden, drawn as paths, several printed), kept folds
   with cuts (kfold, kunfold), decor, printed marks and part labels, several shapes in one outline (on, layout stack or line), a strip's lines, the
   Playground. The shape's parts are the component's pieces (mo5Faces of the cuts made and the marks); Books keeps the words and each result's record */
function cc5Outline(svg, v, P, ctx) {
  svg.setAttribute('data-material', 'paper');
  var v5 = v.layout === 'stack' || v.layout === 'line' ? mo5Stack(v) : v, same5 = v5 !== v; v = v5;
  var G = mo5Geo(v.outline, v.box), dots = Array.isArray(v.dots) && v.dots.length ? v.dots : null, given = !!v.given && !dots;
  var srcCuts = dots ? [] : (v.cuts || []), multi = !dots && !given && !v.one && Array.isArray(v.answer) && v.answer.length > 1;
  var joins = dots ? Math.max(1, Math.min(4, Math.round(+v.joins || 1))) : 0, sets = joins > 1 ? (v.answer || []).map(function (st) { return (st || []).map(function (p) { return [+p[0], +p[1]]; }); }) : null;
  var goods = dots || given ? [0] : [].concat(v.answer == null ? 0 : v.answer).map(Number), pairs = sets ? [].concat.apply([], sets) : dots ? (v.answer || []).map(function (p) { return [+p[0], +p[1]]; }) : [];
  if (given) goods = srcCuts.map(function (c, i) { return i; });
  var on = dots && v.on != null && G.polys[+v.on] ? +v.on : -1, Gon = on >= 0 ? (function () { var b = pathBox([G.polys[on]]); return { polys: [G.polys[on]], bb: [b[0], b[1], b[2] - b[0], b[3] - b[1]], box: G.box }; })() : G, PM = mo5PartsMode(v);
  var MK = (v.marks || []).concat(dots && v.given && Array.isArray(v.cuts) ? v.cuts.map(function (c) { var ch = Array.isArray(c) ? pathChord(G.polys.filter(function (q, k) { return k !== on; }), c) : null; return ch ? [ch.a[0], ch.a[1], ch.b[0], ch.b[1]] : null; }).filter(Boolean) : []);
  var checks = Array.isArray(v.checks) ? v.checks : srcCuts.map(function () { return v.check === 'auto' ? undefined : v.check; });
  var src = srcCuts.map(function (c, i) { return mo5Line(G, c, checks[i]); }), dotLine = function (p) { var a = dots[p[0]], b = dots[p[1]]; return a && b ? mo5Line(Gon, [a[0], a[1], b[0], b[1]]) : null; };
  if (v.layout === 'strip') G.box = G.bb.slice();
  var tryPairs = dots && Array.isArray(v.tries) ? v.tries.map(function (p) { return [+p[0], +p[1]]; }) : [], tryLine = function (p) { var a = dots[p[0]], b = dots[p[1]]; if (!a || !b) return null; var sg = [a[0], a[1], b[0], b[1]]; if (v.check !== 'auto') return mo5Line(Gon, sg, v.check); var f = mo5Line(Gon, sg, 'fold'); if (!f || mo5CoverMiss(Gon.polys, f) <= 0.03) return f; var t = mo5Line(Gon, sg, 'turn'); return t && mo5CoverMiss(Gon.polys, t) <= 0.03 ? t : f; };
  var U = mo5Union(G, src.concat(same5 ? [] : pairs.map(dotLine), tryPairs.map(tryLine))), DS = mo5DecorSegs(v.decor); DS.forEach(function (dc) { var b = segBox(dc.segs); U = [Math.min(U[0], b[0]), Math.min(U[1], b[1]), Math.max(U[2], b[2]), Math.max(U[3], b[3])]; });
  var strip5 = v.layout === 'strip', SM = 30, TOP = same5 ? 24 : 36 + (strip5 ? 34 : 0), uw = Math.max(1, U[2] - U[0]), uh = Math.max(1, U[3] - U[1]);
  var s = Math.min((BW - 2 * SM) / uw, 260 / uh, strip5 || same5 ? Infinity : 250 / Math.max(G.bb[2], G.bb[3])), tx = BW / 2 - s * (U[0] + U[2]) / 2, ty = TOP - s * U[1], bottom = ty + s * U[3], H = Math.round(bottom + 64 + (strip5 ? 40 : 0));
  var mp = function (q) { return [s * q[0] + tx, s * q[1] + ty]; }, polysB = G.polys.map(function (p) { return p.map(mp); }), polysOn = on >= 0 ? [polysB[on]] : polysB;
  var labels = (v.labels || []).map(String), names = srcCuts.map(function (c, i) { return labels[i] || 'Cut ' + (i + 1); });
  var lines = src.map(function (o, i) { var b = mo5Board(o, mp); if (b) { b.i = i; b.label = names[i]; b.good = given ? !!v.halves : goods.indexOf(i) >= 0; } return b; });
  var marksB = MK.map(function (m) { return { pts: [mp([m[0], m[1]]), mp([m[2], m[3]])] }; }), L = layers(svg), PARTS = +v.parts > 2 ? +v.parts : 0;
  var h = cc5Mount(L.base, [0, 0, BW, bottom + 8], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] }, onAct), decorC = h.decor(DS.map(function (dc) { return { segs: dc.segs, role: dc.role, line: dc.line, s: s, tx: tx, ty: ty }; }))
    .concat(marksB.map(function (m) { var a = h.c(m.pts[0]), b = h.c(m.pts[1]); return { d: 'M' + a[0] + ' ' + a[1] + 'L' + b[0] + ' ' + b[1], role: 'ink', line: true }; }));
  h.fo.setAttribute('data-figure', ''); h.fo.setAttribute('data-fig-box', (s * U[0] + tx).toFixed(2) + ' ' + (s * U[2] + tx).toFixed(2));
  var id = 'vmclip' + (++CLIPN), defs = el('defs', {}, svg); el('path', { d: polysB.map(function (p) { return 'M' + p.map(function (q) { return q[0].toFixed(2) + ' ' + q[1].toFixed(2); }).join('L') + 'Z'; }).join(''), id: id + 'O' }, el('clipPath', { id: id + 'S' }, defs)); var clipS = 'url(#' + id + 'S)', shapeId = id + 'O';
  /* the state Canvas draws from */
  var cutList = given && !v.hidden ? lines.filter(Boolean) : [], shadedBy = {}, marked = [], tryShaded = [], offsets = [], partsOpen = v.tap === 'parts' && (cutList.length > 0 || MK.length > 0 || !lines.length), kept = 0, folded = -1, foldLine = null, joinShow = [];
  var KF = !dots && Array.isArray(v.folds) && v.folds.length && G.polys.length === 1 ? mo5FoldSteps(polysB[0], v.folds.map(function (f) { var a = mp([f[0], f[1]]), b = mp([f[2], f[3]]); return [a[0], a[1], b[0], b[1]]; })) : null;
  var kfLines = KF ? v.folds.map(function (f) { var a = h.c(mp([f[0], f[1]])), b = h.c(mp([f[2], f[3]])); return a.concat(b); }) : [];
  function facesNow() { return mo5Faces(polysB, mo5BoardCuts(cutList).concat(marksB)); }
  function finalFaces() { return mo5Faces(polysB, mo5BoardCuts(chosenLines()).concat(marksB)); }
  var shadeGs = Array.isArray(v.shade) ? v.shade : [], hueOf = function (k) { return k === 'try' ? 'pink' : k === 'mark' ? 'azure' : cc5Hue(mo5Tint(shadeGs, k)); };
  function vals(extra) {
    var fs = facesNow(), shaded = [], tints = {};
    Object.keys(shadedBy).forEach(function (j) { if (+j >= fs.length) return; var hue = hueOf(shadedBy[j]); if (!hue) shaded.push(+j); else (tints[hue] = tints[hue] || []).push(+j); });
    tryShaded.forEach(function (j) { if (j < fs.length) (tints.pink = tints.pink || []).push(j); }); marked.forEach(function (j) { if (j < fs.length) (tints.azure = tints.azure || []).push(j); });
    var offers = offerList(), dk = dotKeys();
    return Object.assign({ outline: 'pieces', faces: fs.map(function (f) { return cc5Ring(h.ring(f)); }), decor: decorC, shaded: shaded, tints: Object.keys(tints).map(function (k) { return { hue: k, pieces: tints[k] }; }),
      offers: offers.map(function (x) { return h.line(x.o); }), chosen: offers.map(function (x, j) { return x.lit ? j : -1; }).filter(function (j) { return j >= 0; }),
      dots: dots ? dots.map(function (q) { return h.c(mp(q)); }) : [], dotsPicked: dk, pickParts: !!partsOpen, partsPicked: partsOpen ? fs.map(function (f, j) { return ctx.picks.has('p' + j) ? j : -1; }).filter(function (j) { return j >= 0; }) : [],
      offsets: offsets.length === fs.length ? offsets.map(function (o) { return [o[0] / h.kk, o[1] / h.kk]; }) : [], lines: foldLine ? [h.line(foldLine)] : [], foldedOver: folded, foldBy: foldLine && foldLine.check === 'turn' ? 'turn' : 'fold',
      keptFolds: kfLines.slice(0, kept), creaseLines: [] }, extra || {});
  }
  /* the lines offered: the candidates not cut, not given, not hidden (a drawn cut is offered along its ends); a joined pair's line, lit, while it is picked */
  var hiddenLines = !!v.hidden, gone = {};
  function offerList() { var out = []; if (!given && !hiddenLines) lines.forEach(function (o) { if (!o || cutList.indexOf(o) >= 0 || gone[o.i] || folded >= 0) return; out.push({ o: o, key: 'cut' + o.i, lit: isLit(o.i) }); });
    joinShow.forEach(function (o) { if (cutList.indexOf(o) < 0) out.push({ o: o, key: o.pk, lit: true, join: true }); }); return out; }
  var offersNow = [];
  function draw(extra) { offersNow = offerList(); h.update({ values: vals(extra) }); tag(); }
  function tag() { var sv = h.svgEl(); if (!sv) return;
    Array.prototype.forEach.call(sv.querySelectorAll('[data-cc-part=offer]'), function (g) { var x = offersNow[+g.dataset.i]; if (!x) return; if (x.join) { g.removeAttribute('role'); g.removeAttribute('tabindex'); g.style.pointerEvents = 'none'; g.setAttribute('data-try', x.key); return; } g.setAttribute('data-key', x.key); g.setAttribute('data-ti', '0'); g.setAttribute('aria-label', (labels[x.o.i] ? 'Line ' : '') + names[x.o.i]); g.setAttribute('aria-pressed', String(ctx.picks.has(x.key))); });
    Array.prototype.forEach.call(sv.querySelectorAll('[data-cc-part=dot-hit]'), function (g) { g.setAttribute('data-key', 'd' + g.dataset.i); g.setAttribute('data-ti', '0'); });
    h.cells().forEach(function (c) { var j = +c.dataset.i; if (!partsOpen) return; c.setAttribute('data-key', 'p' + j); c.setAttribute('data-ti', '0'); c.setAttribute('aria-label', 'Part ' + (j + 1)); if (shadedBy[j] != null) { c.style.pointerEvents = 'none'; c.setAttribute('tabindex', '-1'); } }); }
  function cutKeys() { return Array.from(ctx.picks).filter(function (k) { return /^cut\d+$/.test(k); }).map(function (k) { return +k.slice(3); }).filter(function (i) { return !!lines[i]; }); }
  function isLit(i) { var ks = cutKeys(); return ks.length ? (multi ? ks.indexOf(i) >= 0 : ks[ks.length - 1] === i) : !v.ask && !given && !dots && (multi ? goods.indexOf(i) >= 0 : goods[0] === i); }
  function dotKeys() { return Array.from(ctx.picks).filter(function (k) { return /^d\d+$/.test(k); }).map(function (k) { return +k.slice(1); }).filter(function (i) { return dots && i < dots.length; }); }
  function pairKeys() { return Array.from(ctx.picks).filter(function (k) { return /^d\d+-d\d+$/.test(k); }).map(function (k) { var m = /^d(\d+)-d(\d+)$/.exec(k); return [+m[1], +m[2]]; }).filter(function (p) { return dots && p[0] < dots.length && p[1] < dots.length; }); }
  var pairCache = {};
  function pairLine(p) { var key = Math.min(p[0], p[1]) + '-' + Math.max(p[0], p[1]); if (key in pairCache) return pairCache[key]; var o = mo5Board(dotLine(p), mp); if (o) { o.label = 'the line'; o.good = pairs.some(function (q) { return (q[0] === p[0] && q[1] === p[1]) || (q[0] === p[1] && q[1] === p[0]); }); o.pk = 'd' + Math.min(p[0], p[1]) + '-d' + Math.max(p[0], p[1]); } return (pairCache[key] = o); }
  function paintJoins() { joinShow = []; if (!dots) return; if (joins > 1) pairKeys().forEach(function (p) { var o = pairLine(p); if (o) joinShow.push(o); }); else { var dk = dotKeys(); if (dk.length === 2) { var o = pairLine(dk); if (o) joinShow.push(o); } } }
  function paint() { paintJoins(); draw(); }
  function onAct(d) {
    var k, on5;
    if (d.interaction === 'cutAlong') { var x = offersNow[d.args.offer]; if (!x || x.join || given || dots) return; k = x.key; on5 = ctx.picks.has(k); if (multi) { if (on5) ctx.picks.delete(k); else ctx.picks.add(k); } else { ctx.picks.clear0(); ctx.picks.add(k); ctx.cut = x.o.i; } }
    else if (d.interaction === 'pickDot' && dots) { var i = d.args.dot; k = 'd' + i; on5 = ctx.picks.has(k); if (on5) ctx.picks.delete(k); else { ctx.picks.add(k); var ks = dotKeys(); if (joins > 1) joinPick(ks); else while (ks.length > 2) ctx.picks.delete('d' + ks.shift()); } if (v.pg && dotKeys().length === 2 && ctx.onPair) ctx.onPair(dotKeys()); }
    else if (d.interaction === 'pickPiece' && partsOpen) { k = 'p' + d.args.part; on5 = ctx.picks.has(k); Array.from(ctx.picks).forEach(function (x5) { if (!/^p\d+$/.test(x5)) ctx.picks.delete(x5); }); if (on5) ctx.picks.delete(k); else ctx.picks.add(k); }
    else return;
    M.sound(on5 ? 'deselect' : 'select', 0, { always: true, free: true }); paint();
  }
  function joinPick(ks) { if (ks.length < 2) return; var p = [Math.min(ks[0], ks[1]), Math.max(ks[0], ks[1])], o = pairLine(p); if (!o) { ctx.picks.delete('d' + ks[0]); return; }
    ctx.picks.delete('d' + ks[0]); ctx.picks.delete('d' + ks[1]); ctx.picks.add('d' + p[0] + '-d' + p[1]); var pk = pairKeys(); while (pk.length > joins) { var q = pk.shift(); ctx.picks.delete('d' + q[0] + '-d' + q[1]); } }
  var clear0 = ctx.picks.clear.bind(ctx.picks); ctx.picks.clear0 = clear0; ctx.picks.clear = function () { var was = Array.from(ctx.picks); clear0(); if (was.length) ctx.mo5Last = was; paint(); };
  /* the words: line labels outside the shape, part labels, the verdict under it */
  var noteY = bottom + 42 + (strip5 ? 36 : 0), note = hide(el('text', { class: 'vm-t', x: BW / 2, y: noteY, 'aria-hidden': 'true' }, L.labels, ''));
  var labAt = mo5CanvasLabels(lines.map(function (o) { return o && !given ? o : { label: '' }; }).map(function (o) { return o.a ? o : { label: '', a: [0, 0], b: [0, 0], u: [1, 0], n: [0, 1] }; }), polysB, H, noteY);
  var jgs = lines.map(function (o, i) { var g = el('g', {}, L.labels), t = null, at = labAt[i]; g._key = 'cut' + i; g.setAttribute('aria-label', names[i]); if (!o) return g;
    if (at && labels[i]) t = el('text', { class: 'vm-t', x: at[0].toFixed(2), y: (at[1] + 6).toFixed(2), 'aria-hidden': 'true', 'data-label-of': 'cut' + i }, g, labels[i]);
    var up = o.a[1] <= o.b[1] ? [o.a, -1] : [o.b, 1], mx = t ? at[0] + 8 + 6 * labels[i].length : up[0][0] + up[1] * 14 * o.u[0] + 14 * o.n[0], my = t ? at[1] + 8 : up[0][1] + up[1] * 14 * o.u[1] + 14 * o.n[1] + 7;
    g._mark = el('text', { class: 'vm-mark', x: mx.toFixed(2), y: my.toFixed(2), 'aria-hidden': 'true' }, t ? g : L.labels, '✕'); g._path = t || g._mark; return g; });
  var plabs = (v.partLabels || []).map(function (pl) { var c = mp([+pl.x, +pl.y]); return el('text', { class: 'vm-t sm ink', x: c[0].toFixed(2), y: (c[1] + 6).toFixed(2), 'aria-hidden': 'true', 'data-part-label': '' }, L.labels, String(pl.text)); });
  var opening = [h.fo].concat(jgs.filter(function (g) { return g.querySelector('text:not(.vm-mark)'); }), plabs);
  if (P.hidden) opening.forEach(hide);
  paint();
  function chosenLines() {
    if (dots && joins > 1) { var pk = pairKeys(), st = pk.length === joins ? pk : sets[0] || []; return st.map(function (p) { return pairLine(p); }).filter(Boolean); }
    if (dots) { var dk = dotKeys(), p = dk.length >= 2 ? [dk[0], dk[1]] : pairs[0] || [0, 1], o = pairLine(p); return o ? [o] : []; }
    var ks = cutKeys(), ids = ks.length ? (multi ? ks.slice().sort(function (a, b) { return a - b; }) : [ks[ks.length - 1]]) : given ? goods.slice() : multi ? goods.slice() : [goods[0]];
    return ids.map(function (i) { return lines[i]; }).filter(Boolean);
  }
  /* moves on Canvas: a cut (cutThrough along the line or drawn path, the parts redrawn), a fold over a line (foldOver), back */
  function cutLine(o) { if (cutList.indexOf(o) >= 0) return Promise.resolve(); var pts = (o.pl || [o.a, o.b]).map(h.c); cutList.push(o); var f = vals().faces; return h.interact('cutThrough', { pts: pts, faces: f }).then(function () { draw(); }); }
  function uncut(o) { var j = cutList.indexOf(o); if (j >= 0) cutList.splice(j, 1); draw(); }
  function exitPieces() { if (!offsets.length) return Promise.resolve(); offsets = []; return h.interact('movePieces', { offsets: [] }).then(function () { draw(); }); }
  function foldOn(o, said) {
    return exitPieces().then(unfoldNow).then(function () { foldLine = o; folded = 0; var cov = o.pl ? !!o.good : mo5CoverMiss(polysOn, o) <= 0.03; draw({ foldedOver: -1 }); plabs.forEach(function (t) { t.style.opacity = 0; });
      return h.interact('foldOver', { line: 0, by: o.check === 'turn' ? 'turn' : 'fold' }).then(function () { var txt = said || (multi ? o.label + ': t' : 'T') + (cov ? 'hey cover exactly' : 'hey do not cover'); return mo5Verdict(note, o, shapeId, txt, said ? o.good : cov); })
        .then(function () { return M.wait(M.reduced() ? 0 : 420); }); });
  }
  function unfoldNow() { if (folded < 0) return Promise.resolve(); return h.interact('unfoldOver', {}).then(function () { folded = -1; foldLine = null; draw(); plabs.forEach(function (t) { t.style.opacity = ''; }); }); }
  /* try a line (lettered, or two dots): lit, cut, laid, the verdict, laid back, the cut closed; it stays as its record (solid in its role), a cross when it does not make halves */
  var recs = [], dotRecs = {}, dotMarks = {}, dotTryC = {};
  function lineAt(key) { var k = String(key), i = k.charAt(0) === '#' ? +k.slice(1) : labels.indexOf(k); return i >= 0 && i % 1 === 0 && lines[i] && !given ? i : -1; }
  function dotTry(p) { var q = [Math.min(p[0], p[1]), Math.max(p[0], p[1])], k = 'd' + q[0] + '-d' + q[1]; if (dotTryC[k]) return dotTryC[k]; var o = mo5Board(tryLine(q), mp); if (!o) return null; o.pk = k; o.pair = q; o.label = null; o.good = mo5CoverMiss(polysOn, o) <= 0.03; return (dotTryC[k] = o); }
  function crossAt(o) { var up = o.a[1] <= o.b[1] ? [o.a, -1] : [o.b, 1]; return [up[0][0] + up[1] * 18 * o.u[0] + 12 * o.n[0], up[0][1] + up[1] * 18 * o.u[1] + 12 * o.n[1]]; }
  function record(o, good) { var r = line(L.edges, o.a[0] - 6 * o.u[0], o.a[1] - 6 * o.u[1], o.b[0] + 6 * o.u[0], o.b[1] + 6 * o.u[1], 'vm-rec'); r.setAttribute('clip-path', clipS); r.setAttribute('aria-hidden', 'true'); r.setAttribute('data-state', good ? 'correct' : 'wrong');
    ['data-verdict', 'data-check', 'data-axis', 'data-side', 'data-shape'].forEach(function (a) { if (note.hasAttribute(a)) r.setAttribute(a, note.getAttribute(a)); }); r.style.opacity = 0; return r; }
  function tryOne(o) {
    if (!o || o.tried) return Promise.resolve(); o.tried = true; M.beatMark('try', o); var byDot = o.i == null, g = byDot ? null : jgs[o.i], t = g && g.querySelector('text:not(.vm-mark)'), nm = byDot ? null : names[o.i];
    if (t) t.setAttribute('data-role', 'action');
    if (byDot) { joinShow = [o]; draw(); } else { var keep5 = Array.from(ctx.picks); ctx.picks.clear0(); ctx.picks.add('cut' + o.i); draw(); ctx.picks.clear0(); keep5.forEach(function (x) { ctx.picks.add(x); }); }
    var quick = byDot && v.pg;
    return (quick ? Promise.resolve() : M.wait(M.beat(note))).then(function () { return cutLine(o); })
      .then(function () { return PARTS ? partsShowLines([o], nm) : foldOn(o, byDot ? null : nm + ': t' + (o.good ? 'hey cover exactly' : 'hey do not cover')).then(unfoldNow); })
      .then(function () { joinShow = []; uncut(o); if (byDot) { paintJoins(); draw(); } })
      .then(function () { var r = record(o, o.good); r.setAttribute('data-label', byDot ? o.pk : names[o.i]);
        if (byDot) { dotRecs[o.pk] = r; r._line = o; if (!o.good) { var at = crossAt(o), mg = el('g', { 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels); mg._mark = el('text', { class: 'vm-mark', x: at[0].toFixed(2), y: (at[1] + 7).toFixed(2), 'aria-hidden': 'true' }, mg, '✕'); dotMarks[o.pk] = mg; g = mg; } } else recs[o.i] = r;
        if (t) { t.removeAttribute('data-role'); t.setAttribute('data-state', o.good ? 'correct' : 'wrong'); } if (g && !byDot) { g.setAttribute('data-state', o.good ? 'correct' : 'wrong'); g._mark.setAttribute('data-state', o.good ? 'correct' : 'wrong'); }
        if (M.say) M.say((nm || 'The line') + (PARTS ? (o.good ? ': one of the lines for ' + PARTS + ' equal parts' : ': does not make ' + PARTS + ' equal parts') : (o.good ? ': makes halves' : ': does not make halves')));
        return Promise.all([M.fadeIn([r])].concat(o.good || !g || !g._mark ? [] : [M.fadeIn([g._mark])])); });
  }
  function tryAll() { return lines.reduce(function (ch, o) { return ch.then(function () { return given ? null : tryOne(o); }); }, Promise.resolve()); }
  /* the parts test (parts: n): the lines cut, the parts they make numbered and counted against n, the cut closed */
  function partsShowLines(ls, nm, whole) {
    var ans = Array.isArray(v.answer) ? v.answer : [], inAns = ls.every(function (o) { return o.i != null ? ans.indexOf(o.i) >= 0 : !!o.pk && pairs.some(function (q) { return 'd' + Math.min(q[0], q[1]) + '-d' + Math.max(q[0], q[1]) === o.pk; }); });
    if (whole) inAns = inAns && ls.length === ans.length; if (ls.length === 1 && !whole) ls[0].good = inAns;
    var fc = mo5Faces(polysOn, mo5BoardCuts(ls)), n5 = fc.length, eq = mo5Equal(fc), who = nm || (ls.length > 1 ? andList(ls.map(function (o) { return o.i != null ? names[o.i] : 'the line'; })) : 'The cut');
    var txt = n5 === PARTS && eq ? who + ': ' + n5 + ' equal parts' : n5 === PARTS ? who + (ls.length > 1 ? ' make ' : ' makes ') + n5 + ' parts, but not equal' : who + (ls.length > 1 ? ' make ' : ' makes ') + n5 + ' part' + (n5 === 1 ? '' : 's') + ', not ' + PARTS;
    var ns = fc.map(function (f, j) { var c = pathCentre([f]); return num(L.labels, c[0], c[1] + 6, j + 1, ''); });
    return (ls.length === 1 && inAns && !whole ? Promise.resolve() : M.countBadge(ns, {})).then(function () { note.removeAttribute('data-verdict'); show(note); return M.typeIn(note, txt); })
      .then(function () { return M.wait(M.beat(note)); }).then(function () { return M.leave(ns); }).then(function () { ns.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); }); });
  }
  function trySet(ls) { return ls.reduce(function (p, o) { return p.then(function () { return cutLine(o); }); }, Promise.resolve()).then(function () { return partsShowLines(ls, null, true); }).then(function () { ls.forEach(uncut); }); }
  /* keep: the right lines stay and are cut for real; every other line leaves with its label and cross */
  function keepLines(spec) {
    if (spec != null && spec !== '') { var out = [], bad = []; String(spec).split(',').forEach(function (w) { w = w.trim(); var dp = /^d(\d+)-d(\d+)$/.exec(w), o = null; if (dp && dots) o = dotTry([+dp[1], +dp[2]]); else if (!dp) { var i = lineAt(w); o = i >= 0 ? lines[i] : null; } if (o) { if (out.indexOf(o) < 0) out.push(o); } else bad.push(w); });
      if (bad.length) throw new Error('keep:' + spec + ' names no line ' + bad.join(', ')); return out; }
    var green = lines.filter(function (o, i) { return o && recs[i] && recs[i].getAttribute('data-state') === 'correct'; }).concat(Object.keys(dotRecs).filter(function (k) { return dotRecs[k].getAttribute('data-state') === 'correct'; }).map(function (k) { return dotRecs[k]._line; }));
    return green.length ? green : chosenLines();
  }
  function keep(spec) { var ks; try { ks = keepLines(spec); } catch (e) { return Promise.reject(e); }
    var away = []; lines.forEach(function (o, i) { if (!o || ks.indexOf(o) >= 0) return; gone[i] = true; [recs[i], jgs[i]].forEach(function (x) { if (x && +getComputedStyle(x).opacity > 0) away.push(x); }); });
    Object.keys(dotRecs).forEach(function (k) { if (ks.indexOf(dotRecs[k]._line) >= 0) return; away.push(dotRecs[k]); if (dotMarks[k]) away.push(dotMarks[k]); });
    if (M.say) M.say('Kept: ' + ks.map(function (o) { return o.i != null ? names[o.i] : 'the line'; }).join(', ')); if (note.textContent) away.push(note);
    return exitPieces().then(function () { return away.length ? M.leave(away) : null; }).then(function () { ks.forEach(function (o) { var r = o.i != null ? recs[o.i] : dotRecs[o.pk]; if (r) r.style.opacity = 0; }); return cutSome(ks); }); }
  function roundsOf() { var ls = chosenLines(); if (!Array.isArray(v.rounds)) return [ls]; return v.rounds.map(function (r) { return (r || []).map(function (i) { return lines[i]; }).filter(Boolean); }); }
  function cutSome(ls) { var others = lines.filter(function (o, i) { return o && ls.indexOf(o) < 0 && cutList.indexOf(o) < 0; }); others.forEach(function (o) { gone[o.i] = true; });
    var away = others.map(function (o) { return jgs[o.i]; }).filter(function (g) { return g && +getComputedStyle(g).opacity > 0; }); hiddenLines = false;
    return exitPieces().then(unfoldNow).then(function () { return ls.reduce(function (p, o) { return p.then(function () { if (given && cutList.indexOf(o) >= 0) return h.interact('cutThrough', { pts: (o.pl || [o.a, o.b]).map(h.c), faces: vals().faces }); return cutLine(o); }); }, Promise.resolve()); })
      .then(function () { if (v.tap === 'parts') partsOpen = true; joinShow = []; draw(); return away.length ? M.leave(away) : null; }); }
  function cutRounds(rs) { return rs.reduce(function (ch, r, k) { return ch.then(function () { return k ? M.wait(M.beat(note)) : null; }).then(function () { return cutSome(r); }); }, Promise.resolve()); }
  /* apart: the parts move a little apart along each cut's normal (5% of the shape), and rest there */
  function apart(spec) {
    var go = function (ls) { var b = pathBox(polysB), gap = 0.05 * Math.max(b[2] - b[0], b[3] - b[1]), fs = facesNow(); if (!ls.length || fs.length < 2) return Promise.resolve();
      offsets = fs.map(function (f) { var c = pathCentre([f]); return ls.reduce(function (s5, o) { var sd = (c[0] - o.a[0]) * o.n[0] + (c[1] - o.a[1]) * o.n[1] > 0 ? 1 : -1; return [s5[0] + sd * gap * o.n[0] / 2, s5[1] + sd * gap * o.n[1] / 2]; }, [0, 0]); });
      if (M.say) M.say('The ' + fs.length + ' parts move apart'); return h.interact('movePieces', { offsets: offsets.map(function (o) { return [o[0] / h.kk, o[1] / h.kk]; }) }).then(function () { draw(); }); };
    if (spec == null || spec === '') return go(cutList.filter(function (o) { return !o.pl; }));
    var r = /^r(\d+)$/.exec(String(spec)), rs = roundsOf(); if (!r || !Array.isArray(v.rounds) || !rs[+r[1] - 1]) return Promise.reject(new Error('apart:' + spec + ' names no round (apart:r1 to apart:r' + (Array.isArray(v.rounds) ? v.rounds.length : 0) + ')'));
    return cutRounds(rs.slice(0, +r[1])).then(function () { return go(rs[+r[1] - 1]); });
  }
  /* numbers on the parts (Books' words), in reading order */
  var nums = [];
  function numberAll() { var fs = v.number === 'cells' ? mo5Faces(polysB, marksB) : cutList.length ? facesNow() : finalFaces(); if (!cutList.length && v.number !== 'cells') ensureCut(); return M.leave(nums).then(function () { nums.forEach(function (x) { if (x.parentNode) x.parentNode.removeChild(x); });
    var ord = cc5Order(fs, polysB); nums = ord.map(function (j, r) { var c = pathCentre([fs[j]]), off = offsets[j] || [0, 0]; var t = num(L.labels, c[0] + off[0], c[1] + off[1] + 6, r + 1, shadedBy[j] != null ? 'act' : ''); t._face = j; return t; }); if (M.say) M.say(fs.length + ' parts'); return M.countBadge(nums, { keep: true }); }); }
  function ensureCut() { if (cutList.length) return; chosenLines().forEach(function (o) { cutList.push(o); }); if (v.tap === 'parts') partsOpen = true; draw(); }
  /* shading in the kit's tints: a group's parts (the parts tapped, else the picks the player just cleared, else its own, topped up) */
  function groupAt(key) { var k5 = String(key), g = -1; shadeGs.forEach(function (x, j) { if (g < 0 && x && (String(j) === k5 || (x.name != null && String(x.name) === k5))) g = j; }); return g; }
  function shadeGroup(k) {
    var g = shadeGs[k]; if (!g) return Promise.resolve(); ensureCut(); var fs = facesNow(), own = g.parts.map(function (r) { return mo5PartRef(fs, mo5IsPt(r) ? mp(r) : r); }).filter(function (j) { return j >= 0; });
    var tapped = fs.map(function (f, j) { return ctx.picks.has('p' + j) && shadedBy[j] == null ? j : -1; }).filter(function (j) { return j >= 0; });
    if (!tapped.length && ctx.mo5Last) { tapped = ctx.mo5Last.filter(function (x) { return /^p\d+$/.test(x); }).map(function (x) { return +x.slice(1); }).filter(function (j) { return j < fs.length && shadedBy[j] == null; }); ctx.mo5Last = null; }
    var ids = tapped.length ? tapped : own.filter(function (j) { return shadedBy[j] == null; }); if (!tapped.length && ids.length < own.length) for (var j = 0; j < fs.length && ids.length < own.length; j++) if (shadedBy[j] == null && ids.indexOf(j) < 0) ids.push(j);
    ids.forEach(function (j) { shadedBy[j] = k; ctx.picks.delete('p' + j); }); draw();
    var nm = g.name != null ? String(g.name) : null, nn = Object.keys(shadedBy).filter(function (j) { return shadedBy[j] === k; }).length, N = fs.length;
    if (M.say) M.say((nm || 'The shape') + ': ' + nn + ' part' + (nn === 1 ? '' : 's') + ' shaded');
    ['data-verdict', 'data-axis', 'data-side', 'data-shape', 'data-check'].forEach(function (a) { note.removeAttribute(a); }); var was5 = shownLay; shownLay = null;
    return (was5 ? M.leave([was5]) : Promise.resolve()).then(function () { show(note); return M.typeIn(note, nm ? nm.charAt(0).toUpperCase() + nm.slice(1) + ': ' + nn + ' of the ' + N + ' parts' : nn + ' of the ' + N + ' parts shaded'); });
  }
  function shadeAll() { return exitPieces().then(function () { return shadeGs.reduce(function (p, g, k) { return p.then(function () { return g && !g.given ? shadeGroup(k) : null; }); }, Promise.resolve()); }); }
  shadeGs.forEach(function (g, k) { if (g && g.given) { var fs = facesNow(); g.parts.forEach(function (r) { var j = mo5PartRef(fs, mo5IsPt(r) ? mp(r) : r); if (j >= 0) shadedBy[j] = k; }); } }); if (shadeGs.some(function (g) { return g && g.given; })) draw();
  /* a part laid on a part (Canvas's layPiece on the component's own pieces), the verdict Books' (mo5LayGeo, mo5LayMiss) */
  var layIds = (v.lays || []).map(function (l, k) { return mo5PartLayId(l, k); }), layDone = {}, shownLay = null, rims = [];
  function layOne(k) {
    var l = (v.lays || [])[k]; if (!l || layDone[k]) return Promise.resolve(); layDone[k] = true; ensureCut(); M.beatMark('lay', 'onto ' + l.onto);
    var fs = facesNow(), mi = mo5PartRef(fs, Array.isArray(l.move) ? mp(l.move) : l.move), ti = mo5PartRef(fs, Array.isArray(l.onto) ? mp(l.onto) : l.onto); if (mi < 0 || ti < 0) return Promise.reject(new Error('lay:' + layIds[k] + ' names parts the shape does not have'));
    var g = mo5LayGeo([fs[mi]], [fs[ti]], l, mp), miss = mo5LayMiss([fs[mi]], [fs[ti]], g.m), cover = miss <= 0.03, want = l.want === 'gap' ? 'gap' : 'cover', off = offsets[mi] || [0, 0];
    var flip = l.flip ? (Array.isArray(l.flip) ? h.c(mp([l.flip[0], l.flip[1]])).concat(h.c(mp([l.flip[2], l.flip[3]]))) : true) : false, txt = ((v.lays || []).length > 1 ? mo5LayName(l) : '') + (cover ? 'covers exactly' : 'does not cover');
    var cap = el('text', { class: 'vm-t', x: BW / 2, y: noteY, 'aria-hidden': 'true', 'data-lay': mi + ' ' + ti, 'data-verdict': cover ? 'cover' : 'gap', 'data-miss': miss.toFixed(3), 'data-want': want }, L.labels, ''); hide(cap);
    return M.leave([note].concat(shownLay ? [shownLay] : [])).then(function () { return h.interact('layPiece', { part: mi, onto: ti, turn: +l.turn || 0, flip: flip, at: h.c([g.dest[0] + off[0], g.dest[1] + off[1]]) }); })
      .then(function () { shownLay = cap; show(cap); if (M.say) M.say(txt); return M.typeIn(cap, txt); }).then(function () { return M.wait(M.beat(cap)); }).then(function () { return h.interact('unlay', {}); })
      .then(function () { draw(); [fs[mi], fs[ti]].forEach(function (f) { var r5 = cc5Rim(L, h, h.ring(f), cover); r5.setAttribute('data-lay-rec', layIds[k]); rims.push(r5); });
        if ((cover ? 'cover' : 'gap') !== want) { var c5 = pathCentre([fs[mi]]), mk = el('text', { class: 'vm-mark', x: c5[0].toFixed(2), y: (c5[1] + 7).toFixed(2), 'aria-hidden': 'true', 'data-state': 'wrong' }, L.labels, '✕'); return M.fadeIn([mk]); } return null; });
  }
  function layAll() { return exitPieces().then(function () { return (v.lays || []).reduce(function (p, l, k) { return p.then(function () { return layOne(k); }); }, Promise.resolve()); }); }
  /* kept folds with cuts (kfold:k, kunfold, kunfold:all): Canvas's foldKept on the sheet, the cuts that lie on each fold's creases lit and named */
  function kfCuts(k) { if (!KF || !KF[k]) return []; var bb = pathBox(polysB), tol = 0.01 * Math.max(bb[2] - bb[0], bb[3] - bb[1]); return lines.map(function (o, i) { if (!o || o.pl) return -1; var onL = function (q) { return Math.abs((q[0] - o.a[0]) * o.n[0] + (q[1] - o.a[1]) * o.n[1]) <= tol; }; return KF[k].creases.some(function (c) { return onL(c[0]) && onL(c[1]); }) ? i : -1; }).filter(function (i) { return i >= 0; }); }
  function kfSay(t) { ['data-verdict', 'data-axis', 'data-side', 'data-shape', 'data-check'].forEach(function (a) { note.removeAttribute(a); }); note.setAttribute('data-kfold', String(kept)); show(note); return M.typeIn(note, t); }
  function kfLight(ix) { var keep5 = Array.from(ctx.picks).filter(function (x) { return !/^cut\d+$/.test(x); }); ctx.picks.clear0(); ix.forEach(function (i) { ctx.picks.add('cut' + i); }); draw(); ctx.picks.clear0(); keep5.forEach(function (x) { ctx.picks.add(x); });
    jgs.forEach(function (g, i) { var t = g.querySelector('text:not(.vm-mark)'); if (t) { if (ix.indexOf(i) >= 0) t.setAttribute('data-role', 'action'); else t.removeAttribute('data-role'); } }); }
  function kfFold(k) { if (!KF) return Promise.resolve(); if (k < 0 || k >= KF.length) return Promise.reject(new Error('kfold:' + (k + 1) + ' names no fold (kfold:1 to kfold:' + KF.length + '; the figure needs folds as well as cuts)'));
    var ch = exitPieces(); for (var j = kept; j <= k; j++) (function (j) { ch = ch.then(function () { kept = j + 1; draw({ keptFolds: kfLines.slice(0, j) }); return h.interact('foldKept', { line: kfLines[j] }); }); })(j);
    return ch.then(function () { if (k === 0) { var ix = kfCuts(0); kfLight(ix); return kfSay('Fold 1: the first crease' + (ix.length ? ', ' + andList(ix.map(function (i) { return names[i]; })) : '')); } kfLight([]); return kfSay('Fold ' + (k + 1) + ', kept folded: ' + (KF[k].before.length === 2 ? 'both layers at once' : 'every layer at once')); }); }
  function kfUnfold(all) { if (!kept) return Promise.resolve(); var last = kept, ch = Promise.resolve(); for (var j = kept; j > 0; j--) ch = ch.then(function () { return h.interact('unfoldKept', {}).then(function () { kept--; }); });
    return ch.then(function () { draw(); if (all) { var per = [], every = []; for (var j = 0; j < last; j++) { var ij = kfCuts(j).filter(function (i) { return every.indexOf(i) < 0; }); every = every.concat(ij); if (ij.length) per.push('Fold ' + (j + 1) + ': ' + andList(ij.map(function (i) { return names[i]; }))); } kfLight(every); return per.length ? kfSay(per.join(' · ')) : null; }
      var ix = kfCuts(last - 1); kfLight(ix); return ix.length ? kfSay('Fold ' + last + ' made ' + andList(ix.map(function (i) { return names[i]; }))) : null; }); }
  /* mark:<n>: the numbered parts or cells marked in the action hue (a tint on Canvas) */
  function mark(spec) { var want = String(spec).split(',').map(function (x) { return +x.trim(); }); if (!PM || v.number == null) return Promise.reject(new Error('mark:' + spec + ': give number (cells or parts): the parts are marked by their numbers'));
    var fs = facesNow(); if (want.some(function (n) { return !(n >= 1 && n <= fs.length); })) return Promise.reject(new Error('mark:' + spec + ' names no cell (1 to ' + fs.length + ')'));
    var ord5 = nums.length ? nums.map(function (t) { return t._face; }) : cc5Order(fs, polysB); marked = want.map(function (n) { return ord5[n - 1]; }); nums.forEach(function (t) { if (marked.indexOf(t._face) >= 0) t.setAttribute('data-role', 'action'); else t.removeAttribute('data-role'); }); draw(); if (M.say) M.say('Marked: ' + andList(want.map(String))); return Promise.resolve(); }
  /* tryshade:<n>: the tapped parts shaded as a try, and how many they are of the whole */
  function tryShade(want5) { ensureCut(); var fs = facesNow(), gs = fs.map(function (f, j) { return ctx.picks.has('p' + j) && shadedBy[j] == null && tryShaded.indexOf(j) < 0 ? j : -1; }).filter(function (j) { return j >= 0; });
    tryShaded = tryShaded.concat(gs); draw(); var n5 = tryShaded.length, N5 = fs.length; show(note); return M.typeIn(note, n5 + ' of the ' + N5 + ' parts' + (n5 === N5 ? ': the whole, not ' + want5 : ' shaded, not ' + want5)); }
  /* write: the fraction the shaded parts make (or one tint's parts), written stacked beside the shape */
  var wrote5 = null;
  function writeParts(key) { var fs = facesNow(), all5 = fs.length, gk = -1; if (key != null) { gk = groupAt(key); if (gk < 0) return Promise.reject(new Error('write:' + key + ' names no tint of the shape')); }
    var n5 = Object.keys(shadedBy).filter(function (j) { return gk < 0 || shadedBy[j] === gk; }).length; if (!n5 && gk >= 0) n5 = shadeGs[gk].parts.length; if (!n5 || !all5) return Promise.resolve();
    var bb5 = pathBox(polysB), x5 = bb5[2] + 40, y5 = (bb5[1] + bb5[3]) / 2; if (x5 > BW - 30) x5 = bb5[0] - 40 >= 30 ? bb5[0] - 40 : BW - 30; if (wrote5 && wrote5.parentNode) wrote5.parentNode.removeChild(wrote5);
    wrote5 = hide(fracText(L.labels, x5, y5, n5, all5, { size: 26 })); if (M.say) M.say('writes ' + n5 + '/' + all5); return writeFrac(wrote5); }
  function foldSpec(k5) { var r = /^r(\d+)$/.exec(k5), hh = /^#(\d+)$/.exec(k5), rs = roundsOf(), ls = given ? lines.filter(Boolean) : chosenLines();
    var go = function (os) { return os.filter(function (o) { return !o.pl; }).reduce(function (p, o, j) { return p.then(function () { return j ? unfoldNow() : null; }).then(function () { return cutSome([o].filter(function (x) { return cutList.indexOf(x) < 0; })).then(function () { return foldOn(o); }); }); }, Promise.resolve()); };
    if (r && Array.isArray(v.rounds) && rs[+r[1] - 1]) return go(rs[+r[1] - 1]); if (hh && ls[+hh[1]]) return go([ls[+hh[1]]]); var li = labels.indexOf(String(k5)); if (li >= 0 && lines[li]) return go([lines[li]]);
    return Promise.reject(new Error('fold:' + k5 + ' names no round (fold:r1 to fold:r' + (Array.isArray(v.rounds) ? v.rounds.length : 0) + '), no line of the cut (fold:#0 to fold:#' + (ls.length - 1) + ') and no named line' + (labels.length ? ' (fold:' + labels.filter(Boolean).join(', fold:') + ')' : ''))); }
  function foldChosen() { if (PARTS) { var ch5 = chosenLines().filter(function (o) { return !o.pl; }); return ch5.length ? partsShowLines(ch5) : Promise.resolve(); } return chosenLines().filter(function (o) { return !o.pl; }).reduce(function (ch, o, k) { return ch.then(function () { return k ? unfoldNow() : null; }).then(function () { return foldOn(o); }); }, Promise.resolve()); }
  function canPlay(kind, key) { var k5 = String(key), nL = lines.filter(Boolean).length;
    if (kind === 'kfold') return /^\d+$/.test(k5) && !!KF && +k5 >= 1 && +k5 <= KF.length; if (kind === 'kunfold') return k5 === 'all';
    if (kind === 'cut' || kind === 'fold') { var r5 = /^r(\d+)$/.exec(k5), h5 = /^#(\d+)$/.exec(k5); if (r5) return Array.isArray(v.rounds) && !!roundsOf()[+r5[1] - 1]; if (h5) return +h5[1] < nL; return kind === 'fold' && labels.indexOf(k5) >= 0 && !!lines[labels.indexOf(k5)]; }
    if (kind === 'shade' || kind === 'write') return groupAt(k5) >= 0; if (kind === 'lay') return layIds.indexOf(k5) >= 0;
    if (kind === 'keep' || kind === 'apart' || kind === 'mark' || kind === 'tryshade') return true; if (kind !== 'try') return false;
    var dp = /^d(\d+)-d(\d+)$/.exec(k5); if (dp) return !!dots && +dp[1] < dots.length && +dp[2] < dots.length && dp[1] !== dp[2];
    if (k5.indexOf('+') > 0) return k5.split('+').filter(Boolean).every(function (x) { return lineAt(x) >= 0; }); return lineAt(k5) >= 0; }
  function shape(kind, key) { var k5 = String(key);
    if (kind === 'kfold') return kfFold(/^\d+$/.test(k5) ? +k5 - 1 : -1);
    if (kind === 'kunfold') return k5 === 'all' ? kfUnfold(true) : Promise.reject(new Error('kunfold:' + k5 + ': only kunfold or kunfold:all'));
    if (kind === 'cut') { var r5 = /^r(\d+)$/.exec(k5), h5 = /^#(\d+)$/.exec(k5), rs = roundsOf(), ls5 = chosenLines(); if (r5 && Array.isArray(v.rounds) && rs[+r5[1] - 1]) return cutRounds(rs.slice(0, +r5[1])); if (h5 && ls5[+h5[1]]) return cutSome(ls5.slice(0, +h5[1] + 1));
      return Promise.reject(new Error('cut:' + k5 + ' names no round (cut:r1 to cut:r' + (Array.isArray(v.rounds) ? v.rounds.length : 0) + ') and no line of the cut (cut:#0 to cut:#' + (ls5.length - 1) + ')')); }
    if (kind === 'shade') { var gk = groupAt(k5); if (gk < 0 || (shadeGs[gk] && shadeGs[gk].given)) return Promise.reject(new Error('shade:' + k5 + ' names no tint of the shape')); return exitPieces().then(function () { return shadeGroup(gk); }); }
    if (kind === 'lay') { var lk = layIds.indexOf(k5); return lk >= 0 ? layOne(lk) : Promise.reject(new Error('lay:' + k5 + ' names no lay of the parts')); }
    if (kind === 'keep') return keep(k5); if (kind === 'tryshade') return tryShade(+k5); if (kind === 'apart') return apart(k5); if (kind === 'mark') return mark(k5); if (kind === 'write') return writeParts(k5); if (kind === 'fold') return foldSpec(k5);
    var dp5 = kind === 'try' && /^d(\d+)-d(\d+)$/.exec(k5);
    if (dp5) { if (!dots) return Promise.reject(new Error('try:' + k5 + ': this figure has no dots')); var p5 = [+dp5[1], +dp5[2]]; if (!(p5[0] < dots.length && p5[1] < dots.length && p5[0] !== p5[1])) return Promise.reject(new Error('try:' + k5 + ' names no two dots (d0 to d' + (dots.length - 1) + ')')); var od = dotTry(p5); if (!od) return Promise.reject(new Error('try:' + k5 + ': the line through those dots misses the shape')); return exitPieces().then(function () { return tryOne(od); }); }
    if (kind === 'try' && PARTS && k5.indexOf('+') > 0) { var ks5 = k5.split('+').filter(Boolean), is5 = ks5.map(lineAt); if (is5.some(function (x) { return x < 0; })) return Promise.reject(new Error('try:' + k5 + ' names no line')); return exitPieces().then(function () { return trySet(is5.map(function (j) { return lines[j]; })); }); }
    if (kind !== 'try') return Promise.reject(new Error(kind + ':' + key + ' plays one shape of a row; this figure is one shape (try:<label> tries one line)')); var i = lineAt(key); if (i < 0) return Promise.reject(new Error('try:' + key + ' names no line of the shape')); return exitPieces().then(function () { return tryOne(lines[i]); }); }
  function answerEls() { return shownLay ? [shownLay] : [note]; }
  var say = { try: 'tries each line in turn: cuts along it, lays one part on the other, and keeps its result', cut: 'cuts along the line', fold: 'lays one part on the other', unfold: 'lays it back', keep: 'keeps the lines that make halves and cuts them', apart: 'moves the parts a little apart',
    shade: 'shades the parts', number: v.number === 'cells' ? 'numbers the squares one by one' : 'numbers the parts one by one', lay: 'lays one part on another: it covers exactly, or it does not', write: 'writes the shaded parts over all the parts',
    judge: v.tap === 'parts' ? 'submits the parts it shaded' : Array.isArray(v.lays) && v.lays.length ? 'judges what the lays show' : PM ? 'judges the parts' : 'submits: the cut ' + ((chosenLines()[0] || {}).good ? 'makes halves' : 'does not make halves') };
  return { vb: [BW, H], base: opening, retryAt: given ? null : 'cut', answer: answerEls, say: say, shape: shape, canPlay: canPlay, shapeKinds: ['write'], lines: lines.filter(Boolean).length,
    pickEls: function (k) { var m = /^cut(\d+)$/.exec(k), d = /^d(\d+)$/.exec(k), pj = /^d(\d+)-d(\d+)$/.exec(k), pp = /^p(\d+)$/.exec(k), sv = h.svgEl();
      if (m) { var i = +m[1], p = offersNow.map(function (x) { return x.key; }).indexOf('cut' + i); return [recs[i] || (sv && p >= 0 ? sv.querySelector('[data-cc-part=offer][data-i="' + p + '"]') : null), jgs[i]].filter(Boolean); }
      if (d) return sv ? [sv.querySelector('[data-cc-part=dot][data-i="' + d[1] + '"]')].filter(Boolean) : [];
      if (pj) return [dotRecs['d' + pj[1] + '-d' + pj[2]], dotMarks['d' + pj[1] + '-d' + pj[2]]].concat(sv ? [sv.querySelector('[data-cc-part=dot][data-i="' + pj[1] + '"]'), sv.querySelector('[data-cc-part=dot][data-i="' + pj[2] + '"]')] : []).filter(Boolean);
      if (pp) return [h.cell(+pp[1])].filter(Boolean); if (k === 'shape') return [h.fo]; return []; },
    steps: {
      write: function () { return writeParts(null); },
      open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
      try: function () { return exitPieces().then(tryAll); },
      trysets: PARTS ? CC5_NONE : undefined,
      sync: function () { paint(); return Promise.resolve(); },
      untry: function () { var gone5 = M.unjudge(recs.filter(Boolean)).concat(Object.keys(dotRecs).map(function (k) { return dotRecs[k]; }), Object.keys(dotMarks).map(function (k) { return dotMarks[k]; })), marks5 = [];
        recs = []; dotRecs = {}; dotMarks = {}; lines.forEach(function (o, i) { if (!o) return; o.tried = false; var g = jgs[i]; g.removeAttribute('data-state'); g._mark.removeAttribute('data-state'); var t = g.querySelector('text:not(.vm-mark)'); if (t) t.removeAttribute('data-state'); if (+getComputedStyle(g._mark).opacity > 0) marks5.push(g._mark); });
        Object.keys(dotTryC).forEach(function (k) { dotTryC[k].tried = false; }); tryShaded = [];
        return M.leave(gone5.concat(marks5, [note])).then(function () { gone5.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); paint(); }); },
      keep: function () { return keep(null); }, apart: function () { return apart(null); },
      cut: function () { return cutRounds(roundsOf()); },
      number: function () { return numberAll(); },
      lay: layAll, shade: shadeAll,
      fold: function () { return exitPieces().then(foldChosen); }, unfold: function () { return unfoldNow(); },
      kfold: function () { return KF ? kfFold(KF.length - 1) : Promise.resolve(); }, kunfold: function () { return kfUnfold(); }, mark: CC5_NONE,
      judge: function () {
        if (v.tap === 'parts') { var fs = facesNow(), pk5 = Array.from(ctx.picks).filter(function (x) { return /^p\d+$/.test(x); }), rt = [];
          shadeGs.forEach(function (g) { if (g && !g.given) g.parts.forEach(function (r) { var j = mo5PartRef(fs, mo5IsPt(r) ? mp(r) : r); if (j >= 0 && shadedBy[j] == null) rt.push('p' + j); }); });
          if (shadeGs.some(function (g) { return g && !g.given && g.any; }) && pk5.length === rt.length) rt = pk5.slice();
          if (pk5.length) { var ok5 = pk5.filter(function (x) { return rt.indexOf(x) >= 0; }), bad5 = pk5.filter(function (x) { return rt.indexOf(x) < 0; }), miss5 = rt.filter(function (x) { return pk5.indexOf(x) < 0; }), ixs = function (a) { return a.map(function (x) { return +x.slice(1); }); };
            var jobs = [cc5Judge(h, ixs(ok5), 'correct', ctx), cc5Judge(h, ixs(bad5), 'wrong', ctx)]; if (ctx.reveal && bad5.length && miss5.length) jobs.push(cc5Judge(h, ixs(miss5), 'correct', ctx, { sound: false }));
            return Promise.all(jobs).then(function () { return { ok: !bad5.length && !miss5.length, missed: miss5 }; }); } }
        if (PM) { var gi = shadeGs.map(function (g, j) { return g && g.given ? j : -1; }).filter(function (j) { return j >= 0; }).pop(), fc = mo5Faces(polysB, mo5BoardCuts(cutList.length ? cutList : chosenLines()));
          var pre5 = shownLay || note.textContent ? Promise.resolve() : (function () { show(note); if (gi != null) { var nn = Object.keys(shadedBy).filter(function (j) { return shadedBy[j] === gi; }).length, gn = shadeGs[gi].name != null ? String(shadeGs[gi].name) : null; return M.typeIn(note, gn ? gn.charAt(0).toUpperCase() + gn.slice(1) + ': ' + nn + ' of the ' + fc.length + ' parts' : nn + ' of the ' + fc.length + ' parts shaded'); } return M.typeIn(note, fc.length + (mo5Equal(fc) ? ' equal parts' : ' parts, not equal')); })();
          return pre5.then(function () { return M.judge([shownLay || note], 'correct', { quiet: ctx.quietRight }); }).then(function () { return { ok: true }; }); }
        if (given) return Promise.resolve(M.judge([note], 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; });
        if (multi) { var ls5 = goods.map(function (i) { return lines[i]; }).filter(Boolean), nm5 = andList(goods.filter(function (i) { return lines[i]; }).map(function (i) { return names[i]; })), each = !PARTS && ls5.every(function (o) { var f1 = mo5Faces(polysOn, mo5BoardCuts([o])); return f1.length === 2 && mo5Equal(f1); });
          var fc5 = each ? null : mo5Faces(polysOn, mo5BoardCuts(ls5)), said = each ? 'Halves: ' + nm5 : nm5 + ': ' + fc5.length + (mo5Equal(fc5) ? ' equal parts' : ' parts, not equal'), right = goods.map(function (i) { return 'cut' + i; }), picked = chosenLines().map(function (o) { return 'cut' + o.i; });
          return M.leave([note]).then(function () { ['data-verdict', 'data-axis', 'data-side', 'data-shape'].forEach(function (a) { note.removeAttribute(a); }); note.textContent = said; return M.fadeIn([note]); }).then(function () { return judgeAll(ctx, jgs.filter(function (g, i) { return !!lines[i]; }), right, picked); }); }
        var o = chosenLines()[0], good = !!(o && o.good), bb = pathBox(polysB), best = null, bd = -1, made = cutList.concat(o ? [o] : []);
        for (var gi2 = 0; gi2 < 24; gi2++) for (var gj = 0; gj < 24; gj++) { var q = [bb[0] + (gi2 + 0.5) * (bb[2] - bb[0]) / 24, bb[1] + (gj + 0.5) * (bb[3] - bb[1]) / 24]; if (!pathIn(polysB, q[0], q[1])) continue; var dd = made.reduce(function (m5, l) { return Math.min(m5, Math.abs((q[0] - l.a[0]) * l.n[0] + (q[1] - l.a[1]) * l.n[1])); }, pathNear(polysB, q)); if (dd > bd) { bd = dd; best = q; } }
        var edge = h.svgEl() && h.svgEl().querySelector('[data-cc-part=edge]'), st = good ? 'correct' : 'wrong';
        return Promise.resolve(edge ? ContentCanvas.judge(edge, st, { hold: Promise.resolve(), sound: !(ctx.quietRight && good), at: best ? h.c(best) : 'inside' }) : M.judge([note], st)).then(function () { return { ok: good }; });
      } } };
}

/* MO-05 smallest (G6, G7): the square in 1 half, 1 quarter and 2 eighths, one eighth shaded (asked), on Content Canvas: the smallest piece ringed
   (find), copies of it laid on every part in turn (layPiece, copies), each numbered as it lands; 8 cover the whole; 1/8 written */
function cc5Smallest(svg, v, P, ctx) {
  var L = layers(svg), S = 220, X = (BW - S) / 2, Y = 40, hh = S / 2, e = S / 4, R = function (x, y, w, h5) { return [[x, y], [x + w, y], [x + w, y + h5], [x, y + h5]]; };
  var facesB = [R(X, Y, hh, S), R(X + hh, Y, hh, hh), R(X + hh, Y + hh, e, hh), R(X + hh + e, Y + hh, e, hh)], ASK = 3;
  var h = cc5Mount(L.base, [0, 0, BW, Y + S + 10], { outline: 'pieces', faces: [[[0, 0], [10, 0], [10, 10]]] }), picked = [];
  function vals() { return { outline: 'pieces', faces: facesB.map(function (f) { return h.ring(f); }), shaded: [ASK], partsPicked: picked }; }
  h.update({ values: vals() }); h.fo.setAttribute('data-figure', ''); h.fo.setAttribute('data-fig-box', X + ' ' + (X + S));
  var spots = [[X + hh + e, Y + hh], [X + hh, Y + hh], [X + hh, Y], [X + hh + e, Y], [X, Y], [X + e, Y], [X, Y + hh], [X + e, Y + hh]], under = [3, 2, 1, 1, 0, 0, 0, 0], ns = [];
  var note = hide(el('text', { class: 'vm-t', x: BW / 2, y: Y + S + 32, 'aria-hidden': 'true' }, L.labels, ''));
  var ey = Y + S + 84, H = ey + 58, ex = exprRow(svg, L, BW / 2, ey, [{ t: 'shaded' }, { t: '=', sign: true }, { f: [1, 8] }], 24, 'ask');
  if (P.hidden) hide(h.fo);
  return { vb: [BW, H], base: [h.fo], retryAt: null, answer: function () { return ex; },
    say: { find: 'finds the smallest piece', lay: 'lays copies of the smallest piece over every part, counting them', count: 'counts 8 smallest pieces in the whole', write: 'writes the shaded part as 1/8' }, steps: {
      open: function () { return P.hidden ? M.bringIn(h.fo) : Promise.resolve(); },
      find: function () { picked = [ASK]; h.update({ values: vals() }); return M.wait(M.beat(note)); },
      lay: function () { picked = []; h.update({ values: vals() });
        return spots.reduce(function (c, p, k) { return c.then(function () { return k ? h.interact('layPiece', { part: ASK, onto: under[k] === ASK ? 2 : under[k], at: h.c([p[0] + e / 2, p[1] + hh / 2]), copy: true }) : null; })
          .then(function () { var n = num(L.labels, p[0] + e / 2, p[1] + hh / 2 + 6, k + 1, k ? '' : 'act'); ns.push(n); return M.countBadge([n], { keep: true }); }); }, Promise.resolve()); },
      count: function () { show(note); return M.typeIn(note, '8 smallest pieces make the whole'); },
      write: function () { return Promise.all([ex[0], ex[1]].map(function (x) { return M.fadeIn([x]); })).then(function () { return travel(svg, L, [ns[0], ns[7]], ex[2]); }); },
      judge: function () { return Promise.resolve(M.judge(ex, 'correct', { quiet: ctx.quietRight })).then(function () { return { ok: true }; }); } } };
}


/* ================= four models approved 7 Nov (MO-11 to MO-14): later grades, drawn on their default example ================= */
/* an expression of any length on one line: fractions stacked, numbers and words at the digit size, signs larger; one gap (KIT.91) between the ink edges of neighbours */
function exprRow(svg, L, cx, y, items, s, key) {
  var gp = workGap(svg, s), els = items.map(function (it) {
    if (it.f) return fracText(L.labels, 0, y, it.f[0], it.f[1], { size: s });
    var t = el('text', { class: it.sign ? 'vm-t lg' : 'vm-t vm-num', x: 0, y: it.sign ? y + 10 : y + 0.36 * s, 'aria-hidden': 'true' }, L.labels, it.t); if (!it.sign) t.style.fontSize = fsz(s); return t;
  });
  var wd = function (e) { return e.classList.contains('vm-frac') ? fw(e) : (e.getBBox().width || 16); }, tot = els.reduce(function (a, e) { return a + wd(e); }, 0) + gp * (els.length - 1), x = cx - tot / 2;
  els.forEach(function (e, i) { var w = wd(e); if (e.classList.contains('vm-frac')) moveFrac(e, x + w / 2); else e.setAttribute('x', x + w / 2); e._x0 = x; x += w + gp; e.setAttribute('data-expr', key); e.setAttribute('data-expr-i', i); hide(e); });
  els._gap = gp; els._wd = wd; return els;
}
/* the question shown first, centred; at write it glides back to its place in the full expression */
function shiftTo(els, dx) { els.forEach(function (e) { e._t = [dx, 0]; e.style.transform = 'translate(' + dx + 'px,0px)'; }); }
/* a square root written with the radical sign: the check, then the bar over the whole radicand (never 'sqrt'); (x, y) is its left end on the baseline */
function rootText(parent, x, y, n, s, after) {
  var g = el('g', { class: 'vm-rootg', role: 'img', 'aria-label': 'square root of ' + n + (after ? ', ' + after[1] : '') }, parent), wr = String(n).length * 0.6 * s, end = x + 0.6 * s + wr + 0.06 * s;
  var p = el('path', { class: 'vm-root', d: 'M' + x + ' ' + (y - 0.36 * s) + 'L' + (x + 0.13 * s) + ' ' + (y - 0.42 * s) + 'L' + (x + 0.32 * s) + ' ' + y + 'L' + (x + 0.55 * s) + ' ' + (y - 0.88 * s) + 'H' + end }, g); p.style.strokeWidth = Math.max(1.5, s / 12);
  var t = el('text', { class: 'vm-t vm-num', x: x + 0.6 * s, y: y, 'aria-hidden': 'true' }, g, String(n)); t.style.fontSize = fsz(s); t.style.textAnchor = 'start';
  if (after) { var a = el('text', { class: 'vm-t vm-num', x: end + 0.3 * s, y: y, 'aria-hidden': 'true' }, g, after[0]); a.style.fontSize = fsz(s); a.style.textAnchor = 'start'; }
  return g;
}
function bracketTop(x, y, w) { return w >= 48 ? 'M' + x + ' ' + y + 'q0 -12 12 -12H' + (x + w / 2 - 12) + 'q12 0 12 -12q0 12 12 12H' + (x + w - 12) + 'q12 0 12 12' : 'M' + x + ' ' + y + 'v-10H' + (x + w) + 'v10'; }

/* ================= the second examples (variants, 7 Nov): each a scene of its own, keyed 'MO-xx:variant', on the card beside the default ================= */
function roleOn(ts, on) { (Array.isArray(ts) ? ts : [ts]).forEach(function (t) { if (!t) return; if (on) t.setAttribute('data-role', 'action'); else t.removeAttribute('data-role'); }); }
function bigNumber(L, x, y, str) { var t = el('text', { class: 'vm-t vm-num', x: x, y: y, 'aria-hidden': 'true' }, L.labels); t.style.fontSize = fsz(30); var sp = str.split('').map(function (ch) { return el('tspan', {}, t, ch); }); t._sp = sp; return t; }

/* MO-07 wall (1/2 = 2/4 = 4/8): one bar labelled 1; two copies glide below it (copy and move, left edges aligned); the knife cuts the rows into 2, 4, 8; 1, 2, 4 pieces shaded from
   the left; a dotted line down the rows at the end of the shading (where a row has its own edge there, that edge is the line); names on the left, the same x; the chain written.
   9 Nov, stage 2 (W-MO-07-1, W-MO-07-2): the chart as the question prints it. rows: 1 to 12 rows, each a bottom number 1 to 12 (1 is the whole, labelled 1); given: true opens copied, cut
   (and labelled, labels: true: each piece named with its unit fraction); shade: counts per row (from the left) or runs [{row, from, n}] from any piece; line_at: where the dotted line
   runs (default the end of the first run); tap: 'pieces' (keys r:p, rows of up to 6 pieces) or 'rows' (keys r), judged against what the values say lies under the marked run (under, default
   the first run); light:<rows> lights only those rows while a step is open (A14); number:<r> numbers a row's pieces one by one (number: the shaded pieces of every run); lays: n small pieces
   copied out of their row are laid one by one on a bigger piece or run, numbered as they land (STEP.32), the dotted line marks where they end, the verdict is computed ("covers exactly",
   "does not cover", "covers it and more") and written, and they go back leaving the target green or red (lay, lay:<id>). The lay is mo7Lay, the same engine as the pair's lay. */
/* MO-07 v14 (G4 Q15, p93s2-5, the cut-over's "chart pieces too narrow to tap"): a tapped row of more than 6 pieces is too narrow to tap piece by
   piece on a phone (under 44 px); where the chart's lays move runs of that row (move: [row, from, n]) that do not overlap, each run is one target,
   and a tap on it picks every piece of the run (the 1/8 pieces under one 1/4). Returns [[from, n], …] in order, or null. */
function mo7TapRuns(rows, lays, r) {
  var d = rows[r]; if (!(d > 6)) return null;
  var runs = (lays || []).filter(function (l) { return l && l.mr === r && l.mn > 0 && l.mf >= 0 && l.mf + l.mn <= d; }).map(function (l) { return [l.mf, l.mn]; }).sort(function (a, b) { return a[0] - b[0]; });
  if (!runs.length || runs.some(function (x, i) { return i && x[0] < runs[i - 1][0] + runs[i - 1][1]; })) return null;
  return runs;
}
var MO7_SAYS = { cover: 'covers exactly', gap: 'does not cover', more: 'covers it and more' };
/* Issues #364 (Design, 26 Nov 2026; Hithesh: "Yes for both"): the rows' lay verdict is written as the question writes its fractions, stacked
   (fracText), with the words between them: "7/9 covers 7/11 and more", "7/9 covers 7/11 exactly", "7/9 does not cover 7/11". Number words
   ("seven ninths covers seven elevenths, and more") are left to the screen reader (M.say). The row is laid out once, its bars on y, centred on cx, each
   part hidden until mo7WriteRow writes it: a fraction fades in, the words are typed. */
function mo7VerdictRow(svg, g, cx, y, vd, a, b, pre, un) {
  /* un (26 Nov, G4 Q380): a row cut into unequal parts (`cuts`) is no fraction of its whole, so its piece is never named by one: the
     verdict says only whether the pieces match */
  var s = 20, items = (pre ? [{ t: pre.replace(/\s+$/, '') }] : []).concat(un ? [{ t: vd === 'cover' ? 'the pieces match' : 'the pieces do not match' }]
    : [{ f: a }, { t: vd === 'gap' ? 'does not cover' : 'covers' }, { f: b }].concat(vd === 'gap' ? [] : [{ t: vd === 'cover' ? 'exactly' : 'and more' }]));
  var els = items.map(function (it) { if (it.f) return fracText(g, 0, y, it.f[0], it.f[1], { size: s }); var t = el('text', { class: 'vm-t', x: 0, y: y + 6, 'aria-hidden': 'true' }, g, it.t); t._w = it.t; return t; });
  var gp = workGap(svg, s), wd = function (e) { return e.classList.contains('vm-frac') ? fw(e) : (e.getBBox().width || 8 * e._w.length); }, tot = els.reduce(function (t, e) { return t + wd(e); }, 0) + gp * (els.length - 1), x = cx - tot / 2;
  els.forEach(function (e) { var w = wd(e); if (e.classList.contains('vm-frac')) moveFrac(e, x + w / 2); else e.setAttribute('x', x + w / 2); x += w + gp; hide(e); });
  return els;
}
function mo7WriteRow(els) {
  if (M.hushed() || (els[0] && els[0].closest && els[0].closest('.vm-plain'))) return Promise.resolve();   // hush and a plain picture write nothing, as typeIn
  return els.reduce(function (ch, e) { return ch.then(function () { if (e.classList.contains('vm-frac')) return M.fadeIn([e]); show(e); return M.typeIn(e, e._w); }); }, Promise.resolve());
}
function mo7Says(vd, a, b) { return vd === 'cover' ? a + ' covers ' + b + ' exactly' : vd === 'more' ? a + ' covers ' + b + ', and more' : a + ' does not cover ' + b; }   // the pair's verdict in words (a fraction is never written on one line)
/* the one lay of MO-07 (9 Nov, stage 2; the wall's and the pair's): copies of the moving pieces, one by one, lift off their place, slide and settle on the target (piece . lay, translate
   only; the original is untouched, copy and move), each numbered as it lands (STEP.32: o.number); the dotted line (o.line) marks where they end; the verdict (computed by the caller) is typed;
   o.shows (the part of the bigger piece that still shows) is outlined; after one beat the copies go back the same way and leave. The numerals stay on the moved pieces at home; o.tone
   (the moved pieces, at home) keeps the result: their outline in the right role when they cover exactly, in the wrong role with the kit's cross (o.mark) when not. Reduced motion lands at once.
   { layer, pieces: [{d, c}], to: [dx, dy] or per piece pieces[i].to, number, line, shows, verdict, text, say, tone, mark, numLayer }. Resolves to the numerals left standing.
   One focus at a time (Design, 23 Nov): o.focus draws the copies in the picked look (opaque, moves.css data-lay-focus); o.numsGo lets the numerals go with
   the copies (a laid run carries its numbers with it and leaves none behind, "MO-07 numbers once after a lay"); o.settle runs as the copies are gone,
   before the result's tone, so the caller's focus is off before the outline turns right or wrong. */
function mo7Lay(L, o) {
  var movers = [], nums = [], chain = Promise.resolve();
  chain = M.copies(o.pieces, function (p, i) { return Promise.resolve().then(function () {   /* the pieces on one piece: one beat (KIT.120: together when over the range) */
    var g = el('g', { class: 'vm-lay' }, o.layer); g.style.opacity = 0; if (o.focus) g.setAttribute('data-lay-focus', ''); var fp = p.node ? g.appendChild(p.node) : el('path', { d: p.d, class: 'vm-flap-front' + (p.cls ? ' ' + p.cls : '') }, g); if (p.hue && !p.node) fp.setAttribute('data-hue', p.hue); if (o.solid) g.setAttribute('data-solid', '');   /* a piece that stays laid is solid, as at rest: see-through, gold over azure reads green */   /* the laid copy keeps its row's hue, as the laid-at-rest pieces do (S01 review: it drew navy) */
    var n = o.number ? el('text', { class: 'vm-n sm', x: p.c[0], y: p.c[1] + 6, 'aria-hidden': 'true' }, g, String(i + 1)) : null; if (n) n.style.opacity = 0;
    var ly = M.interactions.lay({ layer: o.layer, el: g, c: p.c, to: p.to || o.to, angle: p.angle || o.angle || 0 }); movers.push(ly);
    return ly.go().then(function () { if (n) { nums.push(n); return M.countBadge([n], { keep: true }); } }); }); });
  return chain.then(function () { return o.line ? M.draw(o.line) : null; })
    .then(function () { if (!o.text) return null; show(o.text); if (M.say) M.say(o.say); return o.write ? o.write() : M.typeIn(o.text, o.say); })   // o.write: a verdict written as its own row (stacked fractions and words)
    .then(function () { return o.shows ? M.draw(o.shows) : null; })
    .then(function () { return M.wait(M.beat(o.layer)); })
    .then(function () { return o.stay ? null : Promise.all(movers.map(function (ly) { return ly.back(); })); })
    .then(function () {
      if (!o.stay) { if (o.numsGo) nums = []; else nums.forEach(function (n) { (o.numLayer || L.labels).appendChild(n); }); movers.forEach(function (ly) { if (ly.el.parentNode) ly.el.parentNode.removeChild(ly.el); ly.remove(); }); }
      if (o.settle) o.settle();
      if (o.tone) { o.tone.forEach(function (g) { g._edges.setAttribute('data-tone', o.verdict === 'cover' ? 'correct' : 'negative'); }); if (o.verdict !== 'cover' && o.mark && o.mark._mark) return M.fadeIn([o.mark._mark]).then(function () { return nums; }); }
      return nums; });
}
/* MO-07 rows on Content Canvas: a whole's chart row (fraction · strip-stack, one row: a bar G.w long and G.h tall, or a circle of radius G.r), cut equally or at its
   own cuts (q.b), in its hue (a food's material tints it as Books' rows do, through --cc-h); loose kit pieces (pcs) show only the run, no whole. Opens uncut.
   A chart row takes no material in Content Canvas (only a kit hue): pizza, dhokla, roti, chapati and barfi take the kit's gold, as on MO-10 (3 Dec 2026);
   chocolate, chikki and cake keep --cc-h (a row takes no cocoa). */
var MO7_MAT_H = { chocolate: 55, chikki: 55, cake: 55, garden: 55 };
function mo7RowChart(layer, q, g, circ, pcs) {
  var eq = q.b.every(function (b, i) { return Math.abs(b - i / q.k) < 1e-9; }), row = { d: q.k };
  if (!eq && !pcs) row.at = q.b.slice(1, -1); if (circ) row.shape = 'circle'; if (q.hue) row.hue = q.hue; else if (MO10_CC_HUE[q.material] === 'gold') row.hue = 'gold'; if (pcs) row.count = Math.max(1, q.n);
  var vals = { rows: [row], uncut: pcs ? [] : [0], rowHeight: 0, gap: 0 }, h;
  if (circ) { var T = Math.max(20, Math.min(160, Math.round(2 * g.r))), kc = 2 * g.r / T; vals.rowHeight = T; h = ccMount(layer, g.cx - (T / 2 + 8) * kc, g.cy - (T / 2 + 8) * kc, (T + 16) * kc, T + 16, T + 16, { type: 'fraction', variant: 'strip-stack', values: vals }); }
  else { var k = g.w / 400, Tb = Math.max(20, Math.min(160, Math.round(g.h / k))); vals.rowHeight = Tb; h = ccMount(layer, g.x - 8 * k, g.y - 8 * k, 416 * k, 416, Tb + 16, { type: 'fraction', variant: 'strip-stack', values: vals }); }
  if (pcs) h.update({ values: { shaded: range(Math.max(1, q.n)).map(Number) } });
  h.host.classList.add('vm-cc-unscored');   /* an uncut whole is plain: its score lines are not shown (the cut is Books' knife, then the pieces) */
  if (q.material && !q.hue && !row.hue) h.fo.style.setProperty('--cc-h', String(MO7_MAT_H[q.material] || 75));
  return h;
}
function mo7CcCut(o) { if (!o.cc || o.ccCut) return; o.ccCut = true; var u = o.cc.getConfig().values.uncut; if (u && u.length) o.cc.update({ values: { uncut: [] } }); }
function mo7CcShade(o, n) { if (!o.cc) return Promise.resolve(); mo7CcCut(o); var sh = o.cc.getConfig().values.shaded || [];
  return range(n).map(Number).filter(function (i) { return sh.indexOf(i) < 0; }).reduce(function (ch, i) { return ch.then(function () { return o.cc.interact('shade', { part: i, on: 'on' }); }); }, Promise.resolve()); }
function mo7CcShadeNow(o) { if (!o.cc) return; mo7CcCut(o); o.cc.update({ values: { shaded: range(o.q.n).map(Number) } }); }
/* a Canvas piece cloned into the board where it lies (its own outline and fill), for a lay to move */
function mo7CcNode(svg, o, i) { var c = o.cc && o.cc.host.querySelector('[data-cc-part=cell][data-i="' + i + '"]'); if (!c || !svg.getScreenCTM() || !c.getScreenCTM()) return null;
  var m = svg.getScreenCTM().inverse().multiply(c.getScreenCTM()), w = document.createElementNS('http://www.w3.org/2000/svg', 'g'), k = c.cloneNode(false);
  ['data-cc-part', 'data-i', 'data-k', 'role', 'tabindex', 'aria-label', 'aria-pressed', 'style'].forEach(function (x) { k.removeAttribute(x); }); k.setAttribute('stroke-width', 2);
  w.setAttribute('transform', 'matrix(' + [m.a, m.b, m.c, m.d, m.e, m.f].map(function (x) { return x.toFixed(4); }).join(' ') + ')'); w.appendChild(k); return w; }
CC['MO-07:rows'] = function (svg, v, P, ctx) {
  /* MO-07 rows on Content Canvas (1 Dec 2026, the fallbacks round): derived line for line from Books' old MO-07:rows scene. Each whole is its own Content Canvas fraction
     chart row (fraction · strip-stack: a bar, or a circle, cut equally or at its own cuts, in its hue), mounted in the row's group so it rests and is rebuilt
     with it; Books' wholes and pieces stay as clear pads (the taps, the picks, the marks), and each cut, shading and copy is played on the chart (its shade,
     the uncut whole letting go of its score lines). A laid piece is a clone of the Canvas piece. Books keeps the words, the sharers, the decor and the motion. */
  svg.classList.add('vm-ccrows');
  var LM = LIMITS['MO-07:rows'], N = LM.norm(v), RS = N.rows, R = RS.length, L = layers(svg), circ = N.whole === 'circle', pcs = N.show === 'pieces', uid = 'vmr' + (++CLIPN), groups = N.groups;
  svg.setAttribute('data-material', 'plain');
  var tapS = N.tap === 'sharers', hasTok = RS.some(function (q) { return q.sharers.length || q.apart.length; }), hasLab = RS.some(function (q) { return q.label; }) || !!groups;
  var groupOf = []; if (groups) groups.forEach(function (g, k) { g.rows.forEach(function (r) { groupOf[r] = k; }); });
  /* ---- layout: bars stacked (sharers above their bar), or circles in lines (one per line with sharers, beside it) ---- */
  var G = [], GL = null, H, noteY, writeY, tokR = tapS ? 30 : 16, bx, bw, bh, rad;
  if (!circ) {
    bx = hasLab ? 100 : 75; bw = (groups ? 300 : 415) - bx; bh = N.tap === 'pieces' || N.tap === 'shaded' || N.tap === 'rows' ? 60 : R <= 2 ? 60 : R <= 4 ? 46 : 36;
    var y = 34;
    RS.forEach(function (q, r) { if (groups && r && groupOf[r] !== groupOf[r - 1]) y += 18; var tokY = null; if (q.sharers.length || q.apart.length) { tokY = y + tokR; y += 2 * tokR + 8; }
      G[r] = { x: bx, y: y, w: bw * q.size, h: bh, tokY: tokY }; y += bh + (R <= 2 ? 40 : 16); });
    noteY = y + 8; writeY = noteY + 50;
  } else {
    var per = hasTok ? 1 : R <= 3 ? R : R === 4 ? 2 : R <= 6 ? 3 : 4; if (groups) per = 2;
    rad = Math.min(hasTok ? 52 : 92, (420 - 30 * (per - 1)) / (2 * per));
    /* round 2 (10 Nov): tap pieces on circles of many parts: one circle a line, big enough that every piece is a 44 px target (60 units across at 0.6 of the radius) */
    if (N.tap === 'pieces') { var kmax = Math.max.apply(null, RS.map(function (q) { return q.k * (q.cuts ? 2 : 1) / q.size; })), need = 60 * kmax / (2 * Math.PI * 0.6) + 1; if (need > rad) { per = 1; rad = Math.min(205, need); } } var lines = Math.ceil(R / per), cy = 34 + rad + (hasLab ? 20 : 0), stepY = 2 * rad + 76 + (hasLab ? 34 : 0);
    RS.forEach(function (q, r) { var ln = Math.floor(r / per), i = r % per, k = Math.min(per, R - ln * per), cx = hasTok ? 34 + rad : BW / 2 + (i - (k - 1) / 2) * (2 * rad + 30);
      G[r] = { ln: ln, cx: cx, cy: cy + ln * stepY, r: rad * q.size, R: rad, tokY: cy + ln * stepY, tokX: cx + rad + 20 + tokR }; });
    noteY = cy + (lines - 1) * stepY + rad + 86; writeY = noteY + 54;
    /* stage 3 (10 Nov): lay.rest 'below': the two circles stay whole, cut and shaded (their pieces can be counted), and the pair rests laid below them, point on point */
    if (N.rest === 'below') { var cyL = cy + (lines - 1) * stepY + 2 * rad + 78; GL = { cx: BW / 2 - rad / 2, cy: cyL, R: rad }; noteY = cyL + 44; writeY = noteY + 54; }
  }
  /* ---- geometry: a piece of row r, from b[p] to b[p+1] of its whole ---- */
  function pieceD(r, p, gg) { var q = RS[r], g = gg || G[r]; if (!circ) { var x0 = g.x + q.b[p] * g.w, x1 = g.x + q.b[p + 1] * g.w; return { d: rectD(x0, g.y, x1 - x0, g.h), c: [(x0 + x1) / 2, g.y + g.h / 2], w: x1 - x0, box: [x0, g.y, x1 - x0, g.h] }; }
    var a0 = -90 + 360 * q.b[p], a1 = -90 + 360 * q.b[p + 1], am = (a0 + a1) / 2 * RAD, rr = g.r; return { d: q.k === 1 ? circD(g.cx, g.cy, rr) : sectorD(g.cx, g.cy, rr, a0, a1), c: [g.cx + 0.6 * rr * Math.cos(am), g.cy + 0.6 * rr * Math.sin(am)], w: 2 * Math.PI * 0.6 * rr * (q.b[p + 1] - q.b[p]), a: [a0, a1] }; }
  function circD(cx, cy, r) { return 'M' + cx + ' ' + (cy - r) + 'A' + r + ' ' + r + ' 0 1 1 ' + cx + ' ' + (cy + r) + 'A' + r + ' ' + r + ' 0 1 1 ' + cx + ' ' + (cy - r) + 'Z'; }
  function wholeD(r, gg) { var g = gg || G[r]; return circ ? circD(g.cx, g.cy, g.r) : rectD(g.x, g.y, g.w, g.h); }
  function runD(r) { var q = RS[r], g = G[r]; if (!circ) return rectD(g.x, g.y, q.run * g.w, g.h); return q.run >= 1 - 1e-9 ? circD(g.cx, g.cy, g.r) : sectorD(g.cx, g.cy, g.r, -90, -90 + 360 * q.run); }
  /* ---- each row: its group (material), whole, pieces (buttons when tapped), shading, decor, name, label, sharers ---- */
  var rows = RS.map(function (q, r) { return { q: q, g: el('g', { class: 'mo7-row' }, L.pieces), e: el('g', {}, L.edges), t: el('g', {}, L.labels), tk: el('g', {}, L.pieces), tke: el('g', {}, L.edges), pg: [], cut: false, shaded: false }; });
  function canTap(r, p) { var q = RS[r], s = pieceD(r, p); if (N.tap === 'pieces') return circ ? s.w >= 60 : s.w >= 60 && G[r].h >= 60; return N.tap === 'shaded' && p < q.n; }
  function build(r) {
    var o = rows[r], q = o.q; o.g.innerHTML = ''; o.e.innerHTML = ''; o.pg = []; o.cut = false; o.shaded = false; o.g._edges = o.e; o.g._key = q.label || String(r);
    if (q.material) o.g.setAttribute('data-material', q.material); else o.g.removeAttribute('data-material');
    o.cc = mo7RowChart(o.g, q, G[r], circ, pcs); o.whole = el('path', { d: wholeD(r), class: 'vm-whole' }, o.g); if (pcs) o.whole.style.display = 'none';
    for (var p = 0; p < q.k; p++) { var s = pieceD(r, p), tp = canTap(r, p), pad = tp && s.w < 60, own = circ ? null : rEdgeRun(s.box, p === 0);
      var g = partG(L, r + ':' + p, (q.label ? 'Row ' + q.label : 'Whole ' + (r + 1)) + ', piece ' + (p + 1) + ' of ' + q.k, s.d, s.c, ctx, { edges: own || sectorEdges(r, p), plain: !tp, pad: pad });
      o.g.appendChild(g); o.e.appendChild(g._edges); g.classList.add('vm-ccpad'); g._edges.classList.add('vm-ccpad'); hide(g); if (pcs && p >= q.n) g.style.display = 'none'; if (pcs && p >= q.n) g._edges.style.display = 'none'; o.pg.push(g); }
    o.clip = uid + 'c' + r; var cp = el('clipPath', { id: o.clip }, o.g); el('path', { d: wholeD(r) }, cp);
    o.decor = q.decor.length ? el('g', { 'aria-hidden': 'true', 'clip-path': 'url(#' + o.clip + ')' }, o.g) : null; if (o.decor) M.decor(o.decor, q.decor.map(function (dc) { return { d: mo7DecorD(dc.d, circ, G[r]), role: dc.role, line: dc.line }; }));
    if (o.decor && pcs) o.decor.style.display = 'none';
    return o;
  }
  function rEdgeRun(b, first) { return 'M' + b[0] + ' ' + b[1] + 'H' + (b[0] + b[2]) + 'V' + (b[1] + b[3]) + 'H' + b[0] + (first ? 'V' + b[1] : ''); }
  function sectorEdges(r, p) { var q = RS[r], g = G[r], s = pieceD(r, p); if (q.k === 1) return circD(g.cx, g.cy, g.r); var a0 = s.a[0] * RAD, a1 = s.a[1] * RAD, p0 = [g.cx + g.r * Math.cos(a0), g.cy + g.r * Math.sin(a0)], p1 = [g.cx + g.r * Math.cos(a1), g.cy + g.r * Math.sin(a1)];
    return 'M' + g.cx + ' ' + g.cy + 'L' + p0[0].toFixed(2) + ' ' + p0[1].toFixed(2) + 'A' + g.r + ' ' + g.r + ' 0 ' + (s.a[1] - s.a[0] > 180 ? 1 : 0) + ' 1 ' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + (pcs ? 'Z' : ''); }
  rows.forEach(function (o, r) { build(r); });
  /* names, labels, who, sharers: in each row's label group */
  var names = [], labs = [], whoT = [], toks = [], lastIn = {}; RS.forEach(function (q, r) { q.sharers.concat(q.apart).forEach(function (s) { if (s) lastIn[s] = r; }); });   // round 2: a person in several rows is tapped where they last appear
  RS.forEach(function (q, r) { var g = G[r], o = rows[r];
    var nm = circ ? fracText(o.t, g.cx, g.cy + g.R + 34, q.n, q.d, { size: 22 }) : fracText(o.t, bx - 36, g.y + g.h / 2, q.n, q.d, { size: Math.min(22, bh / 2) }); nm.setAttribute('data-label-kind', 'row-name' + (circ ? '-' + g.ln : '')); names[r] = hide(nm);   // circles in lines: one kind a line (the audit aligns a kind)
    if (q.label) labs[r] = el('text', { class: 'vm-t', x: circ ? g.cx : 22, y: circ ? g.cy - g.R - 12 : g.y + g.h / 2 + 7, 'aria-hidden': 'true', 'data-label-kind': 'row-label' + (circ ? '-' + g.ln : '') }, o.t, q.label);
    if (labs[r] && q.labelIn && !labs[r]._in) hide(labs[r]);   /* G1 (W711): a whole whose words a step writes (label:<r>) shows none until then */
    if (q.who) { var c0 = pieceD(r, 0).c; if (!circ) c0 = [Math.min(c0[0], g.x + 18), c0[1]]; whoT[r] = hide(el('text', { class: 'vm-t sm mo7-ob', x: c0[0], y: c0[1] + 6, 'aria-hidden': 'true' }, o.t, q.who)); }
    toks[r] = mo7Tokens(o, q, g, circ, tokR, tapS, ctx, function (s) { return lastIn[s] === r; }); });
  var glabs = groups ? groups.map(function (gr) { var ys = gr.rows.map(function (r) { return circ ? G[r].cy : G[r].y + G[r].h / 2; }); return el('text', { class: 'vm-t', x: circ ? 22 : 22, y: (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2 + 7, 'aria-hidden': 'true', 'data-label-kind': 'group-label' }, L.labels, gr.label); }) : [];
  var first = rows[0].whole; first.setAttribute('data-figure', ''); first.setAttribute('data-fig-box', circ ? (BW / 2 - 200) + ' ' + (BW / 2 + 200) : (hasLab ? 10 : bx - 56) + ' ' + (groups ? 430 : bx + bw));
  if (circ && hasTok) first.setAttribute('data-fig-box', '10 430');
  /* ---- the pairs: compare lines (bars), lays, what is written ---- */
  var PR = N.pairs, pairAt = function (k) { return PR.find(function (p) { return p.key === String(k); }) || null; }, layL = el('g', {}, L.edges);
  var refs = el('g', { 'aria-hidden': 'true' }, L.base), shownLay = null, runRef = RS.map(function (q, r) { return el('path', { id: uid + 'run' + r, d: runD(r), class: 'mo7-ref' }, refs); });
  function signOf(t, a, b, s) { t.setAttribute('data-mo7-sign', s); t.setAttribute('data-mo7-runs', uid + 'run' + a + ' ' + uid + 'run' + b); }   // audit.js mo7Signs checks it against the drawn shares
  PR.forEach(function (p) {
    if (!circ) { var A = G[p.a], B = G[p.b], la = RS[p.a].run * A.w, lb = RS[p.b].run * B.w, x = bx + Math.min(la, lb), ov = 10, top = Math.min(A.y, B.y), botR = A.y > B.y ? A : B, topR = A.y > B.y ? B : A;
      /* 23 Nov: the line runs on top of both rows, over a row's own edge too; it gives way only to the lower row's sharers (round 2). Until now the lower row's part
         and the overshoot sat inside a comment, so the line stopped at the lower row's top. */
      var segs = [[topR.y - ov, topR.y], [topR.y, topR.y + topR.h]]; if (botR.tokY != null) { segs.push([topR.y + topR.h, botR.tokY - tokR - 4]); segs.push([botR.y - 4, botR.y]); } else segs.push([topR.y + topR.h, botR.y]);
      segs.push([botR.y, botR.y + botR.h], [botR.y + botR.h, botR.y + botR.h + ov]);
      var merged = []; segs.forEach(function (sg) { var last = merged[merged.length - 1]; if (last && Math.abs(last[1] - sg[0]) < 1e-6) last[1] = sg[1]; else merged.push(sg.slice()); });
      p.line = hide(el('path', { d: merged.map(function (sg) { return 'M' + x + ' ' + sg[0] + 'V' + sg[1]; }).join(''), class: 'vm-edge' }, L.edges)); p.line.setAttribute('data-dash', '6 5'); p.line.setAttribute('aria-hidden', 'true'); }
    /* the lay's verdict text carries both runs for the audit: data-lay (the mover's run and the other's), data-tf (where it lands) */
    var Mv = p.mover, U = p.under, tf = layTf(p); el('path', { id: uid + 'm' + p.key, d: runD(Mv), class: 'mo7-ref' }, refs); el('path', { id: uid + 'u' + p.key, d: runD(U), class: 'mo7-ref' }, refs);
    p.vt = hide(N.align === 'edge' ? el('g', { class: 'vm-verdict', 'aria-hidden': 'true' }, L.labels) : el('text', { class: 'vm-t', x: BW / 2, y: noteY, 'aria-hidden': 'true' }, L.labels, '')); if (N.align === 'edge') {   /* Issues #364 (Design, 26 Nov): the lay's verdict is a row of its own, the fractions stacked as the question writes them (mo7VerdictRow) */ p.vt.setAttribute('data-lay', uid + 'm' + p.key + ' ' + uid + 'u' + p.key); p.vt.setAttribute('data-tf', tf.m.join(' ')); p.vt.setAttribute('data-verdict', p.verdict === 'cover' ? 'cover' : 'gap'); }
  });
  /* where the mover's piece lands: bars from the same left end (dy only); circles point on point (both start at the top, so a translation lines up one straight edge); the wrong ways
     (align): apart (shifted, the ends or points apart), side (beside it), turned (a quarter turn about its point) */
  function layTf(p) { var a = G[p.mover], b = G[p.under], dx, dy, ang = 0, w = circ ? 0 : RS[p.under].run * b.w;
    if (!circ) { dx = 0; dy = b.y - a.y; if (N.align === 'apart') dx = 0.3 * w; else if (N.align === 'side') { dx = w + 12; } else if (N.align === 'turned') dx = 0.15 * w; }
    else { dx = b.cx - a.cx; dy = b.cy - a.cy; if (N.align === 'apart') { dx += 0.35 * b.r; dy += 0.12 * b.r; } else if (N.align === 'side') dx -= 1.1 * b.r; else if (N.align === 'turned') ang = 90; }
    var co = Math.cos(ang * RAD), si = Math.sin(ang * RAD), c = circ ? [a.cx, a.cy] : [0, 0];
    return { dx: dx, dy: dy, ang: ang, c: c, m: [co, si, -si, co, (c[0] - co * c[0] + si * c[1] + dx), (c[1] - si * c[0] - co * c[1] + dy)].map(function (x) { return +x.toFixed(4); }) }; }
  /* what is written: one pair, the sign between them; groups, each pair's beside it; a chain or a reference, the rows in order with their signs */
  var ex = [], exG = {};
  if (groups) PR.forEach(function (p) { var A = G[p.a], B = G[p.b], cy = circ ? (A.cy + B.cy) / 2 + rad + 34 : (A.y + B.y + B.h) / 2 + 2, cx = circ ? BW / 2 : 372; exG[p.key] = exprRow(svg, L, cx, cy, [{ f: RS[p.a].f }, { t: p.sign, sign: true }, { f: RS[p.b].f }], circ ? 22 : 18, 'g' + p.key); signOf(exG[p.key][1], p.a, p.b, p.sign); });
  else if (R === 2 && PR.length === 1) { var pr = pairRow(svg, L, BW / 2, writeY, RS[0].f, RS[1].f, PR[0].sign, 24); ex = [pr.tA, pr.slot, pr.tB]; ex._pair = pr; signOf(pr.slot, 0, 1, PR[0].sign); }
  else if (R > 1 && (N.chain || v.ref != null)) { var its = []; RS.forEach(function (q, r) { if (r) { var e = 1e-9, s = RS[r - 1].amount > q.amount + e ? '>' : RS[r - 1].amount < q.amount - e ? '<' : '='; its.push({ t: s, sign: true }); } its.push({ f: q.f }); }); ex = exprRow(svg, L, BW / 2, writeY, its, R > 5 ? 20 : 24, 'chain'); ex.forEach(function (e, i) { if (i % 2) signOf(e, (i - 1) / 2, (i + 1) / 2, e.textContent); }); }
  H = Math.round((ex.length ? writeY + 40 : noteY + 24));
  if (circ && groups) H = Math.max(H, Math.round(Math.max.apply(null, PR.map(function (p) { return G[p.b].cy + rad + 60; }))));
  if (circ && N.align === 'edge' && PR.length && !ex.length) H = Math.max(H, Math.round(noteY + 30));   /* Issues #364: the verdict's stacked fractions sit on noteY, below the circles' names, and keep the board's margin under them */
  /* ---- the steps ---- */
  var cutDone = function (r) { return rows[r].cut; };
  function cutRow(r) {
    var o = rows[r], q = o.q, g = G[r]; if (o.cut) return Promise.resolve(); o.cut = true;
    if (pcs || q.k === 1) { mo7CcCut(o); var jobs = o.pg.map(function (x) { return M.bringIn(x); }); if (!pcs) jobs.push(M.leave([o.whole])); return Promise.all(jobs); }
    var cuts = [], cl = []; for (var k = 1; k < q.k; k++) { if (!circ) { var x = g.x + q.b[k] * g.w; cuts.push({ x1: x, y1: g.y - 12, x2: x, y2: g.y + g.h }); } else { var a = (-90 + 360 * q.b[k]) * RAD; cuts.push({ x1: g.cx + g.r * Math.cos(a), y1: g.cy + g.r * Math.sin(a), x2: g.cx, y2: g.cy }); } }
    cl = cuts.map(function (c) { return hide(line(o.e, c.x1, circ ? c.y1 : g.y, c.x2, c.y2)); });
    return M.interactions.slice({ layer: L.tool, cuts: cuts, tool: circ ? 'wheel' : 'knife', material: q.material || 'plain', onCut: function (i) { var jobs = [M.bringIn(cl[i])]; if (i === cuts.length - 1) { mo7CcCut(o); jobs.push(M.leave([o.whole].concat(cl))); o.pg.forEach(function (x) { jobs.push(M.bringIn(x)); }); } return Promise.all(jobs); } })
      .then(function () { cl.forEach(function (c) { c.remove(); }); });
  }
  function cutNow(r) { var o = rows[r]; if (o.cut) return; o.cut = true; mo7CcCut(o); if (!pcs) hide(o.whole); o.pg.forEach(show); }
  function shadeRow(r) { var o = rows[r], q = o.q; cutNow(r); if (o.shaded || !q.n) return Promise.resolve(); o.shaded = true; var gs = o.pg.slice(0, q.n), sh = gs.map(function (g) { return mo7ShadeEl(g, q); });
    shadeEdges(gs); var g = G[r]; return Promise.all([M.shadePart(sh, circ ? { from: 'centre', origin: [g.cx, g.cy] } : { from: 'base' }), mo7CcShade(o, q.n)]).then(function () { return whoT[r] ? M.fadeIn([whoT[r]]) : null; }); }
  function numberRow(r) { cutNow(r); var o = rows[r], ns = o.pg.map(function (g, p) { var c = pieceD(r, p).c; return num(o.t, c[0], c[1] + 6, p + 1, 'sm' + (p < o.q.n && o.shaded ? ' act' : '')); }); if (whoT[r]) hide(whoT[r]); return M.countBadge(ns, { keep: true }); }
  function lightRows(list) { var on = list === 'all' ? RS.map(function (q, r) { return r; }) : list, keep = [], others = []; rows.forEach(function (o, r) { (on.indexOf(r) >= 0 ? keep : others).push(o.g, o.t); }); return Promise.all([M.unrest(keep), others.length ? M.rest(null, others) : null]); }
  function focusAll() { var others = []; rows.forEach(function (o) { o.pg.forEach(function (g, p) { if (p >= o.q.n) others.push(g); }); if (o.decor) others.push(o.decor); }); return others.length ? M.rest(null, others) : Promise.resolve(); }
  function groupLight(p) { if (!groups) return Promise.resolve(); var keep = [p.a, p.b]; return lightRows(keep); }
  function compareOne(p) { if (p.compared) return groupLight(p); p.compared = true;   /* round 2: a pair named again is lit again (the last pair named stays lit) */ /* Issues #301 (26 Nov, G4 Q55): only the pair's own rows are cut; a row not yet told stays whole */ [p.a, p.b].forEach(function (r) { if (!rows[r].shaded) { shadeRow(r); } });
    return groupLight(p).then(function () { return circ ? layOne(p) : M.draw(p.line); }).then(function () { return cntN[p.key] ? M.countBadge([cntN[p.key]], { keep: true }) : null; }); }
  function mo7ShowsD(p, gU, gM) { var q = RS[p.mover], U = gU || G[p.under], Mv = gM || G[p.mover], qU = RS[p.under]; if (N.align !== 'edge' || p.verdict === 'cover') return null;
    /* drawn just inside the part (4 to 5 px in), so it never lies on an edge */
    if (!circ) { var lm = q.run * Mv.w, lu = qU.run * U.w, x0 = bx + Math.min(lm, lu), x1 = bx + Math.max(lm, lu); p.showsC = [(x0 + x1) / 2, U.y + U.h / 2]; return x1 - x0 > 12 ? rectD(x0 + 4, U.y + 4, x1 - x0 - 8, U.h - 8) : null; }
    var big = p.verdict === 'more' ? { r: Mv.r, t: q.run } : { r: U.r, t: qU.run }, sm = p.verdict === 'more' ? qU.run : q.run, a0 = -90 + 360 * sm, a1 = -90 + 360 * big.t, dA = 5 / big.r / RAD, am = (a0 + a1) / 2 * RAD, k0 = 6 / Math.max(0.2, Math.sin((a1 - a0) / 2 * RAD));
    p.showsC = [U.cx + 0.62 * big.r * Math.cos(am), U.cy + 0.62 * big.r * Math.sin(am)];
    return a1 - a0 > 2 * dA + 2 ? sectorD(U.cx + k0 * Math.cos(am), U.cy + k0 * Math.sin(am), big.r - 5 - k0, a0 + dA, a1 - dA) : null; }
  function layOne(p) {
    if (p.laid) return Promise.resolve(); p.laid = true; M.beatMark('lay', 'row ' + (p.mover === p.a ? p.b : p.a)); [p.a, p.b].forEach(function (r) { cutNow(r); if (!rows[r].shaded) shadeRow(r); });
    var q = RS[p.mover], tf = layTf(p), pieces = range(q.n).map(Number).map(function (i) { var s = pieceD(p.mover, i); return { d: s.d, c: circ ? [G[p.mover].cx, G[p.mover].cy] : s.c, cls: q.hue ? 'mo7-hue' : '', hue: q.hue || null, node: mo7CcNode(svg, rows[p.mover], i) }; });
    var shows = mo7ShowsD(p), qU = RS[p.under];   // the part of the bigger piece that still shows, outlined
    if (shows) shows = hide(el('path', { d: shows, class: 'mo7-shows' }, L.edges));
    var pre5 = PR.length > 1 ? String(groups ? p.key : (RS[p.b].label != null ? RS[p.b].label : '')) : '';   /* a pair is named by its row's label; an index or key ("3", "C2") is never shown (SEE.27, G4 Q315) */
    var un = !!(q.cuts || qU.cuts);   // an unequal row (not yet fixed by copy:<r>): its piece is named by no fraction (G4 Q380)
    var pre6 = pre5 && !/^[A-Za-z]?\d+$/.test(pre5) ? pre5 + ': ' : '', txt = pre6 + (N.align !== 'edge' ? '' : un ? (p.verdict === 'cover' ? 'the pieces match' : 'the pieces do not match')
      : mo7Says(p.verdict, words(q.f[0], q.f[1]), words(qU.f[0], qU.f[1])));   // a wrong way of laying is drawn, not captioned (a drawing to judge)   // the words are what a screen reader hears (M.say)
    var vrow = N.align === 'edge' ? (p.vt._row || (p.vt._row = mo7VerdictRow(svg, p.vt, BW / 2, circ ? noteY : noteY - 6, p.verdict, q.f, qU.f, pre6, un))) : null;   /* written: the fractions stacked, never in number words (Issues #364, QUESTION.38) */
    var prev = shownLay; shownLay = p;
    /* one focus at a time (Design, 23 Nov): the rows not in this pair rest while it is laid and come back after its verdict (a row a group's light rested stays so) */
    var others = []; rows.forEach(function (o, r) { if (r !== p.a && r !== p.b) others.push(o.g, o.e, o.t); }); var unrest = function () { return Promise.resolve(); };
    return Promise.all([prev && prev.vt !== p.vt ? M.leave([prev.vt].concat(prev.shows ? [prev.shows] : [])) : null, restOthers(others, 'recede').then(function (f) { unrest = f; })]).then(function () {
      p.shows = shows; return mo7Lay(L, { layer: layL, pieces: pieces, to: [tf.dx, tf.dy], angle: tf.ang, number: q.n > 1, verdict: p.verdict, text: N.align === 'edge' ? p.vt : null, say: txt, write: vrow ? function () { return mo7WriteRow(vrow); } : null, shows: shows, stay: N.align !== 'edge' || N.stay, solid: !!N.stay }); })   /* lay.stay (Admin, S01 review, 24 Nov: "the smaller part needs to overlay the larger part and the difference needs to be shown"): the laid piece stays on the bigger one, its uncovered part outlined */
      .then(function (nums) { nums.forEach(function (n) { n.remove(); }); return unrest(); });
  }
  function writeOne(p) { var e = exG[p.key]; if (!e || e._done) return Promise.resolve(); e._done = true; return Promise.all(e.map(function (x) { return M.fadeIn([x]); })); }
  function copyFix(r) {   // copy:<r>: row r leaves; a copy of row 0's whole, same size, glides into its place; row r is drawn again from it, uncut, equal
    var o = rows[r], g0 = G[0], gr = G[r], q = o.q; if (o.fixed) return Promise.resolve(); o.fixed = true;
    var dx = circ ? gr.cx - g0.cx : 0, dy = circ ? gr.cy - g0.cy : gr.y - g0.y;
    return M.leave([o.g, o.e].concat(whoT[r] ? [whoT[r]] : [])).then(function () { return M.copyMove(rows[0].cc.fo, { dx: dx, dy: dy, layer: L.base }); })
      .then(function (cp) { var b = []; for (var k = 0; k <= q.d; k++) b.push(k / q.d); q.b = b; q.k = q.d; q.cuts = null; q.size = RS[0].size; q.fair = true; q.run = b[q.n]; if (circ) { gr.r = G[0].r; } else gr.w = G[0].w;
        build(r); o.g.style.opacity = 1; o.e.style.opacity = 1; M.reveal(o.g, true); cp.remove(); show(o.whole); o.whole.style.opacity = 1; o.shaded = false; o.cut = false; mo7Refix(r); });
  }
  /* round 2 (10 Nov): after the fix (copy:<r>) the comparisons are computed again from the fixed row (the values with row r equal and the size of row 0): signs, verdicts, the lay's
     reference runs, the chain's written signs */
  function mo7Refix(r) { var src = (Array.isArray(v.rows) ? v.rows : [{ f: v.a || [1, 2] }, { f: v.b || [1, 3] }]).map(function (q, k) { q = Object.assign({}, q); if (k === r) { delete q.cuts; q.size = RS[0].size; } return q; });
    var N2 = LM.norm(Object.assign({}, v, { rows: src, a: undefined, b: undefined })); RS[r].amount = N2.rows[r].amount;
    PR.forEach(function (p, i) { var p2 = N2.pairs[i]; if (!p2) return; p.sign = p2.sign; p.verdict = p2.verdict; p.under = p2.under; p.mover = p2.mover; if (p.vt.hasAttribute('data-verdict')) { p.vt.setAttribute('data-verdict', p.verdict === 'cover' ? 'cover' : 'gap'); p.vt.setAttribute('data-tf', layTf(p).m.join(' ')); }
      var m = svg.querySelector('[id="' + uid + 'm' + p.key + '"]'), u = svg.querySelector('[id="' + uid + 'u' + p.key + '"]'); if (m) m.setAttribute('d', runD(p.mover)); if (u) u.setAttribute('d', runD(p.under)); });
    runRef[r].setAttribute('d', runD(r));
    if (ex._pair) ex._pair.slot.setAttribute('data-mo7-sign', PR[0].sign);
    else if (!groups && ex.length > 1) ex.forEach(function (e, i) { if (i % 2) { var a = RS[(i - 1) / 2].amount, b = RS[(i + 1) / 2].amount, t = 1e-9, sg = a > b + t ? '>' : a < b - t ? '<' : '='; e.textContent = sg; e.setAttribute('data-mo7-sign', sg); } });
    if (groups) PR.forEach(function (p) { var e = exG[p.key]; if (e && e[1]) { e[1].textContent = p.sign; e[1].setAttribute('data-mo7-sign', p.sign); } }); }
  var opening = [].concat(rows.map(function (o) { return pcs ? null : o.whole; }).filter(Boolean), rows.reduce(function (a, o) { return a.concat(o.decor && !pcs ? [o.decor] : []); }, []), labs.filter(Boolean), glabs, toks.reduce(function (a, t) { return a.concat(t); }, []));
  if (pcs) rows.forEach(function (o) { o.cut = true; o.pg.forEach(function (g, p) { if (p < o.q.n) show(g); }); });
  if (N.build) rows.forEach(function (o, r) { if (r) { hide(o.whole); hide(o.cc.fo); if (o.decor) hide(o.decor); } });
  /* round 2 (10 Nov): join: newcomers wait off the picture until join:<r> glides them in; count: the chain's compares that count, numbered one by one as they play (STEP.32) */
  var joinT = RS.map(function (q, r) { if (!N.join || !r) return []; var nc = LM.newcomers(N, r); return toks[r].filter(function (t) { return !t._apart && nc.indexOf(t._who) >= 0; }); }), JX = 48;
  joinT.forEach(function (ts) { ts.forEach(function (t) { opening = opening.filter(function (e) { return e !== t; }); [t, t._txt].forEach(function (e) { hide(e); e._t = [JX, 0]; e.style.transform = 'translate(' + JX + 'px,0px)'; if (e._edges) e._edges.style.transform = e.style.transform; }); }); });
  function joinRow(r) { var ts = joinT[r] || []; if (!ts.length || ts._done) return Promise.resolve(); ts._done = true; var els = []; ts.forEach(function (t) { els.push(t, t._txt); });
    return Promise.all([M.glide(els, [-JX, 0]), M.fadeIn(els)]); }
  var counted = LM.counted(N), cntN = {}; counted.forEach(function (key, i) { var p = pairAt(key), g = G[p.b], x = circ ? Math.min(g.cx + g.R + 14, 428) : Math.min(g.x + g.w + 13, 428), y = circ ? g.cy - g.R + 6 : g.y + g.h / 2 + 6; cntN[key] = num(L.labels, x, y, i + 1, 'sm'); cntN[key].setAttribute('data-mo7-count', String(i + 1)); });
  if (N.given) rows.forEach(function (o, r) { cutNow(r); opening = opening.filter(function (e) { return e !== o.whole; }); opening.push.apply(opening, o.pg); if (N.given === 'shaded') mo7ShadeNow(o, RS[r], whoT[r]); mo7CcShadeNow(o); });   // round 2: the wholes open cut (and shaded) at rest
  if (P.hidden) opening.forEach(hide);
  var right = LM.right(N), taps = [];
  if (N.tap === 'pieces' || N.tap === 'shaded') rows.forEach(function (o, r) { o.pg.forEach(function (g, p) { if (canTap(r, p)) taps.push(g); }); });
  if (N.tap === 'rows') rows.forEach(function (o, r) { taps.push(mo7RowButton(o, r, circ ? [G[r].cx - G[r].R - 6, G[r].cy - G[r].R - 6, 2 * G[r].R + 12, 2 * G[r].R + 12] : [G[r].x - 4, G[r].y - 4, bw + 8, G[r].h + 8], ctx)); });
  if (tapS) toks.forEach(function (t) { t.forEach(function (g) { if (g._key) taps.push(g); }); });
  /* round 2 (10 Nov): lay.rest: the pair rests laid (a still for a picture option or a figure): the mover's shaded piece is moved onto the other (moved, not copied: its own place is
     empty), the part of the bigger piece that still shows outlined; tap 'laid': the laid piece (key: the mover's row key) and the part that shows (key: the other row's key) are buttons */
  if (N.rest === 'below' && PR[0]) { var p0 = PR[0], qm = RS[p0.mover], qu = RS[p0.under], gU = { cx: GL.cx, cy: GL.cy, r: GL.R * qu.size }, gM = { cx: GL.cx, cy: GL.cy, r: GL.R * qm.size }; p0.laid = true;
    rows.forEach(function (o, r) { cutNow(r); opening = opening.filter(function (e) { return e !== o.whole; }); opening.push.apply(opening, o.pg); mo7ShadeNow(o, RS[r], whoT[r]); mo7CcShadeNow(o); });
    var sec = function (g, q) { return q.run >= 1 - 1e-9 ? 'M' + g.cx + ' ' + (g.cy - g.r) + 'A' + g.r + ' ' + g.r + ' 0 1 1 ' + g.cx + ' ' + (g.cy + g.r) + 'A' + g.r + ' ' + g.r + ' 0 1 1 ' + g.cx + ' ' + (g.cy - g.r) + 'Z' : sectorD(g.cx, g.cy, g.r, -90, -90 + 360 * q.run); };
    var lgU = el('g', { 'aria-hidden': 'true' }, L.pieces), pu = el('path', { d: sec(gU, qu), class: 'vm-flap-front' + (qu.hue ? ' mo7-hue' : '') }, lgU); if (qu.hue) pu.setAttribute('data-hue', qu.hue);
    var am = (-90 + 180 * qm.run) * RAD, laidB = partG({ pieces: el('g', {}, L.pieces), edges: el('g', {}, L.edges) }, qm.label || String(p0.mover), 'the laid piece, ' + words(qm.f[0], qm.f[1]), sec(gM, qm), [gM.cx + 0.6 * gM.r * Math.cos(am), gM.cy + 0.6 * gM.r * Math.sin(am)], ctx, { edges: '', plain: N.tap !== 'laid', pad: N.tap === 'laid' && 2 * Math.PI * 0.6 * gM.r * qm.run < 60 });
    laidB._path.setAttribute('class', laidB._path.getAttribute('class') + ' vm-flap-front' + (qm.hue ? ' mo7-hue' : '')); if (qm.hue) laidB._path.setAttribute('data-hue', qm.hue); laidB.setAttribute('data-laid-below', ''); opening.push(mo7UnderRim(svg, L, uid + 'ub', sec(gU, qu), qu));   // polish: the piece under it keeps its edge in sight
    var shB = mo7ShowsD(p0, gU, gM); if (shB) { var sgB = el('path', { d: shB, class: 'mo7-shows' }, L.edges); sgB.style.opacity = 1;
      if (N.tap === 'laid') { var hitB = partG(L, qu.label || String(p0.under), 'the part of ' + words(qu.f[0], qu.f[1]) + ' that shows', shB, p0.showsC, ctx, { edges: '' }); hitB._path.style.fillOpacity = 0; taps.push(hitB); } }
    if (N.tap === 'laid') taps.push(laidB); opening.push(lgU, laidB, laidB._edges); }
  else if (N.rest && PR[0]) { var p0 = PR[0], qm = RS[p0.mover], tf0 = layTf(p0), mo = rows[p0.mover], qu = RS[p0.under]; mo.cut = true; mo.shaded = true; p0.laid = true; [p0.a, p0.b].forEach(function (r) { cutNow(r); if (r !== p0.mover) mo7ShadeNow(rows[r], RS[r], whoT[r]); });
    [mo.g, mo.e].forEach(function (x) { x.style.display = 'none'; }); if (whoT[p0.mover]) whoT[p0.mover].style.display = 'none';
    var lg = el('g', { transform: 'matrix(' + tf0.m.join(' ') + ')' }, L.pieces), lge = el('g', { transform: 'matrix(' + tf0.m.join(' ') + ')' }, L.edges), runM = runD(p0.mover);
    var laidG = partG({ pieces: lg, edges: lge }, qm.label || String(p0.mover), 'the laid piece, ' + words(qm.f[0], qm.f[1]), runM, (function () { var s0 = pieceD(p0.mover, 0); return circ ? [G[p0.mover].cx + 0.45 * G[p0.mover].r * Math.cos(((s0.a[0] + -90 + 360 * qm.run) / 2) * RAD), G[p0.mover].cy + 0.45 * G[p0.mover].r * Math.sin(((s0.a[0] + -90 + 360 * qm.run) / 2) * RAD)] : s0.c; })(), ctx, { edges: '', plain: N.tap !== 'laid' });   // its outline is the flap's own stroke (one line where it lies on the other's edge)
    laidG._path.setAttribute('class', laidG._path.getAttribute('class') + ' vm-flap-front' + (qm.hue ? ' mo7-hue' : '')); if (qm.hue) laidG._path.setAttribute('data-hue', qm.hue); laidG._edges.setAttribute('data-laid', ''); opening.push(mo7UnderRim(svg, L, uid + 'ur', runD(p0.under), qu));   // polish: the piece under it keeps its edge in sight
    var shD = mo7ShowsD(p0); if (shD) { var sg = el('path', { d: shD, class: 'mo7-shows' }, L.edges); sg.style.opacity = 1;
      if (N.tap === 'laid') { var hitS = partG(L, qu.label || String(p0.under), 'the part of ' + words(qu.f[0], qu.f[1]) + ' that shows', shD, p0.showsC, ctx, { edges: '' }); hitS._path.style.fillOpacity = 0; taps.push(hitS); } }
    if (N.tap === 'laid') taps.push(laidG); opening.push(lg, lge); }
  if (N.names) names.forEach(function (g) { show(g); opening.push(g); });   // round 2: each row's fraction written at rest (names; kit pieces named)
  var steps = {
    open: function () { return P.hidden ? Promise.all(opening.map(function (e) { return M.bringIn(e); })) : Promise.resolve(); },
    join: function () { return RS.reduce(function (ch, q, r) { return ch.then(function () { return joinRow(r); }); }, Promise.resolve()); },
    copy: function () { if (!N.build) return Promise.resolve(); return rows.reduce(function (ch, o, r) { return !r || M.full(o.whole) ? ch : ch.then(function () { var dx = circ ? G[r].cx - G[0].cx : 0, dy = circ ? G[r].cy - G[0].cy : G[r].y - G[0].y; return M.copyMove(rows[0].cc.fo, { dx: dx, dy: dy, layer: L.base }).then(function (cp) { cp.remove(); show(o.whole); show(o.cc.fo); if (o.decor) show(o.decor); }); }); }, Promise.resolve()); },
    cut: function () { return M.eachCut(rows, function (o, r) { if (N.build) show(o.whole); return cutRow(r); }); },
    shade: function () { return rows.reduce(function (ch, o, r) { return ch.then(function () { return shadeRow(r); }); }, Promise.resolve()); },
    name: function () { return names.reduce(function (ch, g, r) { return ch.then(function () { return M.full(g) && g._n.textContent ? null : writeFrac(g); }); }, Promise.resolve()); },
    number: function () { return Promise.resolve(); },
    focus: function () { RS.forEach(function (q, r) { cutNow(r); }); return focusAll(); },
    compare: function () { return PR.reduce(function (ch, p) { return ch.then(function () { return compareOne(p); }); }, Promise.resolve()).then(function () { return groups ? lightRows('all') : null; }); },
    lay: function () { if (!circ && !v.lay) return Promise.resolve(); return PR.reduce(function (ch, p) { return ch.then(function () { return layOne(p); }); }, Promise.resolve()); },
    write: function () { if (groups) return PR.reduce(function (ch, p) { return ch.then(function () { return writeOne(p); }); }, Promise.resolve()).then(function () { return lightRows('all'); });
      if (ex._pair) { var pr = ex._pair; return Promise.all([M.bringIn(pr.tA), M.bringIn(pr.tB)]).then(function () { return M.glyphArrive(pr.slot, PR[0].sign, { left: pr.tA, right: pr.tB, gap: pr.room }); }); }
      return Promise.all(ex.map(function (x) { return M.fadeIn([x]); })); },
    light: function () { return lightRows('all'); },   /* 17 Nov: the script's plain light (Play all, and a catch-up through it) lights every row, as the wall does; light:<rows> stays one at a time */
    judge: function () { if (taps.length) return judgeAll(ctx, taps, right, chosen(ctx, right)); var a = groups ? [].concat.apply([], PR.map(function (p) { return exG[p.key]; })) : ex.length ? ex : shownLay ? [shownLay.vt] : []; return Promise.resolve(a.length ? M.judge(a, 'correct', { quiet: ctx.quietRight }) : null).then(function () { return { ok: true }; }); } };
  var dyn = function (k) { var m = /^(join|copy|cut|shade|name|label|number|compare|lay|write|light):(.+)$/.exec(k); if (!m) return undefined; var w = m[2], r = /^\d+$/.test(w) ? +w : -1, p = pairAt(w);
    switch (m[1]) {
      case 'join': return joinT[r] && joinT[r].length ? function () { return joinRow(r); } : undefined;
      case 'copy': return r > 0 && r < R ? function () { return copyFix(r); } : undefined;
      case 'cut': return r >= 0 && r < R ? function () { return cutRow(r); } : undefined;
      case 'shade': return r >= 0 && r < R ? function () { return shadeRow(r); } : undefined;
      case 'name': return r >= 0 && r < R ? function () { return writeFrac(names[r]); } : undefined;
      /* G1 (W711, "6 grandchildren"): label:<r> writes that whole's own words at its step (typed in, as a step's words are); a whole with no words names nothing */
      case 'label': return r >= 0 && r < R && labs[r] ? function () { var t = labs[r]; t._in = true; if (+getComputedStyle(t).opacity > 0.5 && t.textContent) return Promise.resolve(); var w = RS[r].label; show(t); if (M.say) M.say(w); return M.typeIn(t, w); } : undefined;
      case 'number': return r >= 0 && r < R ? function () { return numberRow(r); } : undefined;
      case 'compare': return p ? function () { return compareOne(p); } : undefined;
      case 'lay': return p ? function () { return groupLight(p).then(function () { return layOne(p); }); } : undefined;
      case 'write': return p && groups ? function () { return groupLight(p).then(function () { return writeOne(p); }); } : undefined;
      case 'light': return function () { return lightRows(w === 'all' ? 'all' : w.split(',').map(Number)); };
    } };
  if (typeof Proxy === 'function') steps = new Proxy(steps, { get: function (t, k) { return k in t ? t[k] : typeof k === 'string' ? dyn(k) : undefined; } });
  return { vb: [BW, H], base: opening, retryAt: taps.length ? 'judge' : null,
    answer: function () { return groups ? [].concat.apply([], PR.map(function (p) { return exG[p.key]._done ? exG[p.key] : []; })) : ex.length ? ex : shownLay ? [shownLay.vt] : []; },
    say: { cut: 'cuts each whole into its pieces', shade: 'shades ' + RS.map(function (q) { return q.n + ' of ' + q.d; }).join(', '), name: 'names each shaded part', focus: 'keeps only the shaded pieces in view', compare: circ ? 'lays one shaded piece on the other' : 'draws a dotted line at the end of the smaller piece', lay: 'lays the smaller piece on the bigger, from the same edge', write: 'writes what the comparison shows', judge: taps.length ? 'taps the ' + N.tap + ' the question asks for' : 'checks the answer' },
    lays: PR.map(function (p) { return { id: p.key, verdict: p.verdict, sign: p.sign }; }),
    canPlay: function (kind, key) { return !!dyn(kind + ':' + key); },
    shape: function (kind, key) { var f = dyn(kind + ':' + key); if (!f) return Promise.reject(new Error(kind + ':' + key + ' names nothing in these rows (pairs: ' + PR.map(function (p) { return p.key; }).join(', ') + ')')); return f(); },
    pickEls: function (k) { k = String(k); var g = taps.find(function (x) { return x._key === k; }); return g ? [g, g._edges].filter(Boolean) : []; },
    steps: steps };
};
CC['MO-07:rows'].when = function () { return true; };
/* polish (10 Nov): lay.rest: the laid piece is solid (a see-through one would mix two hues, and gold with azure reads green), so the piece under it keeps its edge in sight: a rim
   just inside its outline (its own outline clipped to it, so only the stroke's inner half shows and it never doubles the laid piece's edge), in its hue's edge step, above the laid piece */
function mo7UnderRim(svg, L, id, d, q) { var defs = svg.querySelector('defs') || el('defs', {}, svg); el('path', { d: d }, el('clipPath', { id: id }, defs));
  var rim = el('path', { d: d, class: 'mo7-under', 'clip-path': 'url(#' + id + ')', 'aria-hidden': 'true' }, L.edges); if (q.hue) rim.setAttribute('data-hue', q.hue); return rim; }
/* round 2 (10 Nov): a shaded piece's fill (the story's hue when given), and a row shaded at rest (given 'shaded': no move, it is printed so) */
function mo7ShadeEl(g, q) { var s = el('path', { d: g._path.getAttribute('d'), class: 'vm-shade' + (q.hue ? ' mo7-hue' : '') }, g); if (q.hue) s.setAttribute('data-hue', q.hue); g.insertBefore(s, g._path.nextSibling); g._shade = s; return s; }
function mo7ShadeNow(o, q, who) { if (o.shaded || !q.n) return; o.shaded = true; var gs = o.pg.slice(0, q.n); gs.forEach(function (g) { mo7ShadeEl(g, q).style.opacity = 1; }); shadeEdges(gs); if (who) show(who); }
/* decor for a row: in the whole's own frame (bar: 0 to 100 across and down; circle: -100 to 100 about its centre), mapped onto the row, clipped to the whole */
function mo7DecorD(d, circ, g) { var segs = pathParse(d); return circ ? pathMap(segs, g.r / 100, g.cx, g.cy) : mo7MapXY(segs, g.w / 100, g.h / 100, g.x, g.y); }
function mo7MapXY(segs, sx, sy, tx, ty) { return segs.map(function (s) { if (s.c === 'Z') return 'Z'; if (s.c === 'A') { var a = s.a; return 'A' + (a[0] * sx).toFixed(2) + ' ' + (a[1] * sy).toFixed(2) + ' ' + a[2] + ' ' + a[3] + ' ' + a[4] + ' ' + (a[5] * sx + tx).toFixed(2) + ' ' + (a[6] * sy + ty).toFixed(2); } var o = []; for (var k = 0; k + 1 < s.a.length; k += 2) o.push((s.a[k] * sx + tx).toFixed(2) + ' ' + (s.a[k + 1] * sy + ty).toFixed(2)); return s.c + o.join(' '); }).join(''); }
/* the people sharing a whole: one token per sharer (an initial, KIT.56) in a line beside it (above a bar; to the right of a circle), the ones apart pale after a gap and not counted;
   with tap 'sharers' each token is a button (key: its initial) at least 44 px */
function mo7Tokens(o, q, g, circ, rr, tapS, ctx, isLast) {
  var out = [], list = q.sharers.map(function (s) { return { s: s, apart: false }; }).concat(q.apart.map(function (s) { return { s: s, apart: true }; })), x = circ ? g.tokX : g.x + rr, y = g.tokY, step = 2 * rr + 6, perLine = circ ? Math.max(1, Math.floor((430 - (g.tokX - rr)) / step)) : 99;
  list.forEach(function (it, i) { if (it.apart && i && !list[i - 1].apart) x += rr; var ln = Math.floor(i / perLine), cx = x + (i % perLine) * step, cy = y + (circ ? (ln - (Math.ceil(list.length / perLine) - 1) / 2) * step : 0);
    var d = 'M' + cx + ' ' + (cy - rr) + 'A' + rr + ' ' + rr + ' 0 1 1 ' + cx + ' ' + (cy + rr) + 'A' + rr + ' ' + rr + ' 0 1 1 ' + cx + ' ' + (cy - rr) + 'Z', key = it.s && tapS && (!isLast || isLast(it.s)) ? it.s : null;
    var pg = partG({ pieces: o.tk, edges: o.tke }, key || 'tok' + q.r + '_' + i, (it.apart ? 'Not sharing: ' : 'Sharer ') + (it.s || (i + 1)), d, [cx, cy], ctx, { edges: d, plain: !key });
    pg.setAttribute('class', 'mo7-tok' + (it.apart ? ' mo7-apart' : '')); if (!key) pg._key = null;
    pg._edges.setAttribute('class', 'vm-pg' + (it.apart ? ' mo7-apart' : '')); var t = el('text', { class: 'vm-t sm' + (it.apart ? ' mo7-apart' : ''), x: cx, y: cy + 6, 'aria-hidden': 'true' }, o.t, it.s || ''); pg._txt = t; pg._who = it.s; pg._apart = it.apart; out.push(pg); });
  return out;
}
/* a whole row (or circle) as one button: its pieces show the pick, its edges and its cross judge with it */
function mo7RowButton(o, r, b, ctx) {
  var key = o.q.label || String(r), hit = el('rect', { class: 'vm-hit-box vm-group-hit mo7-hit', x: b[0], y: b[1], width: b[2], height: b[3], rx: 10, tabindex: 0, 'data-ti': '0', role: 'button', 'data-key': key, 'aria-label': (o.q.label ? 'Row ' + o.q.label : 'Whole ' + (r + 1)), 'aria-pressed': String(ctx.picks.has(key)) }, o.t);
  var g = o.g; g._key = key; g._path = hit; g._hit = hit; g._mark = el('text', { class: 'vm-mark', x: b[0] + b[2] - 4, y: b[1] + 22, 'aria-hidden': 'true' }, o.e, '✕');
  function paint() { var on = ctx.picks.has(key); hit.setAttribute('aria-pressed', String(on)); o.pg.forEach(function (pg) { if (on) pg._path.setAttribute('data-picked', ''); else pg._path.removeAttribute('data-picked'); }); }
  function tog() { var on = ctx.picks.has(key); if (on) ctx.picks.delete(key); else ctx.picks.add(key); paint(); M.sound(on ? 'deselect' : 'select', 0, { always: true, free: true }); }
  hit.addEventListener('click', tog); hit.addEventListener('keydown', function (e) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tog(); } }); paint(); return g;
}

/* ================= values: limits as data, presets from real questions ================= */
var LIMITS = {
  'MO-11': function (v) { var e = [], A = v.a || [1, 4], B = v.b || [1, 3]; if (!(A[1] >= 2 && B[1] >= 2 && A[1] * B[1] <= 12)) e.push('the common unit is drawn for 12 cells or fewer (the two bottom numbers multiplied)'); if (!(A[0] >= 1 && A[0] < A[1] && B[0] >= 1 && B[0] < B[1])) e.push('each fraction is less than one whole'); return e; },
  'MO-12': function (v) { var e = []; if (!/^0\.\d\d?$/.test(String(v.value || '0.37'))) e.push('a value from 0.01 to 0.99, to hundredths'); return e; },
  'MO-13': function (v) { var e = []; if ([10, 20, 25, 50].indexOf(v.percent || 25) < 0) e.push('benchmark percentages only: 10, 20, 25 or 50'); if (!((v.whole || 80) > 0)) e.push('the whole is a positive amount'); else if ((v.whole || 80) > 1e15) e.push('the whole is at most 10^15, so it is written in full'); return e; },
  'MO-14': function (v) { var e = []; if (!((v.a || 1) >= 1 && (v.a || 1) <= 3 && (v.b || 1) >= 1 && (v.b || 1) <= 3)) e.push('sides of 1 to 3 units'); return e; },
  'MO-10': function (v) { var e = [], KINDS = ['circle', 'bar', 'grid', 'polygon', 'ring', 'trigrid', 'diagrid', 'tiles'], HUES = ['gold', 'pink', 'teal', 'azure', 'grape'], ROLES = ['ink', 'body', 'muted', 'line', 'surface2', 'emphasis', 'teal', 'gold'], ICONS = ['flower', 'cherry', 'person', 'leaf', 'star', 'dot', 'stitch'], gids = {};   /* stage 2 (9-10 Nov): one whole, or a row of 2 to 6 (wholes) */
    function area(p) { var a = 0; for (var i = 0; i < p.length; i++) { var q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1]; } return Math.abs(a) / 2; }
    function rising(a, lo, hi) { return a.every(function (x, i) { return typeof x === 'number' && x >= lo && x < hi && (i === 0 || x > a[i - 1]); }); }
    function one(w, pre, inRow) {
      var k = w.whole, er = function (m) { e.push(pre + m); }, lv = Array.isArray(w.cuts) ? w.cuts : null, n;
      if (KINDS.indexOf(k) < 0) { er('whole must be ' + KINDS.join(', ')); return; }
      if (lv && (lv.length < 2 || lv.length > 4 || !lv.every(function (x) { return x >= 2 && x % 1 === 0; }) || (k !== 'circle' && k !== 'bar' && k !== 'ring'))) er('cuts: 2 to 4 levels, each 2 or more, on a circle, a ring or a bar');   /* a ring: MO-10 v25 (Design, 11 Dec 2026, Issues #431, G4 Q534) */
      if (k === 'grid') { n = (w.rows || 0) * (w.cols || 0); if (!(n >= 2 && n <= 20)) er('parts must be 2 to 20 cells'); if (w.cutBy != null) { if (['cols', 'rows'].indexOf(w.cutBy) < 0) er('cutBy must be cols or rows'); n = w.cutBy === 'rows' ? w.rows : w.cols; if (!(n >= 2)) er('cutBy: at least 2 parts'); } }
      else if (k === 'diagrid') { n = (w.rows || 0) * (w.cols || 0) * 2; if (!(n >= 2 && n <= 24)) er('diagrid: rows x cols x 2 must be 2 to 24 triangles'); }
      else if (k === 'trigrid') { n = (w.rows || 0) * (w.rows || 0); if (!(w.rows >= 2 && w.rows <= 4)) er('trigrid: rows must be 2 to 4'); }
      else if (k === 'polygon') { var s = w.sides || 0; n = w.parts || s; if (!(s >= 3 && s <= 8)) er('polygon: sides must be 3 to 8'); if (n !== s && n !== 2 * s) er('polygon: parts must be the sides or twice the sides'); }
      else if (k === 'tiles') { var ts = w.tiles; if (!Array.isArray(ts) || ts.length < 2 || ts.length > 24) { er('tiles: 2 to 24 part paths'); return; } n = ts.length;
        try { var ar = ts.map(function (d) { var p = pathPolys(pathParse(d)); if (p.length !== 1) throw new Error('each tile is one closed path'); return area(p[0]); }), mx = Math.max.apply(null, ar), mn = Math.min.apply(null, ar); if (w.equal !== false && mx - mn > 0.03 * mx) er('tiles: the parts are not equal (areas ' + ar.map(Math.round).join(', ') + '): fix the paths, or set equal: false for a drawing to judge'); } catch (x) { er('tiles: ' + x.message); return; }
        if (!w.given) er('tiles: the tiling is printed, so given must be true or shaded'); }
      else {
        if (lv) n = lv.reduce(function (a, b) { return a * b; }, 1);
        else if (Array.isArray(w.angles)) { if (k !== 'circle') er('angles: a circle only'); n = w.angles.length; if (!rising(w.angles, 0, 360) || w.angles[0] !== 0) er('angles: 2 to 12 cut angles in degrees clockwise from the top, the first 0, rising, under 360'); }
        else if (Array.isArray(w.at)) { if (k !== 'bar') er('at: a bar only'); n = w.at.length + 1; if (!rising(w.at, 1e-9, 1)) er('at: the cut places, rising, between 0 and 1'); }
        else n = w.parts;
        var mxp = k === 'bar' ? 20 : 12; if (!(n >= 2 && n <= mxp)) er('parts must be 2 to ' + mxp);
      }
      if (!(n >= 2)) return;
      var key = function (x) { return /^\d+$/.test(String(x)) && +x < n; }, t = w.taken, gv = w.given;
      if (Array.isArray(t)) { if (!t.every(key) || new Set(t.map(String)).size !== t.length) er('taken: part keys 0 to ' + (n - 1) + ', each once'); } else if (t != null && !(t >= 0 && t <= n && t % 1 === 0)) er('taken must be 0 to ' + n);
      if (gv != null && [true, false, 'cut', 'shaded'].indexOf(gv) < 0 && !(typeof gv === 'number' && lv && gv >= 1 && gv < lv.length)) er('given: true, cut, shaded, or (with cuts) how many levels are printed, 1 to ' + (lv ? lv.length - 1 : 0));
      if (w.out != null) { if (!key(w.out)) er('out: a part key 0 to ' + (n - 1)); if (!gv || inRow) er('out: a piece lifted out of its gap needs given, on one whole'); }
      if (w.cutBy != null && k !== 'grid') er('cutBy: a grid only');
      if (w.groups != null) { if (!Array.isArray(w.groups) || w.groups.length < 1 || w.groups.length > 3) er('groups: 1 to 3 tint groups');
        else { var used = {}, tot = 0; w.groups.forEach(function (g, i) { var gp = 'group ' + (i + 1) + ': ', id = g && g.id; if (!/^[a-z][a-z0-9_-]*$/.test(String(id)) || id === 'rest') er(gp + 'id must be a lower-case word (not rest)'); else if (gids[id]) er(gp + 'id ' + id + ' is used twice'); gids[id] = 1;
          if (g.hue != null && HUES.indexOf(g.hue) < 0) er(gp + 'hue must be ' + HUES.join(', ') + ' (never green or red: they mean right and wrong)');
          if (Array.isArray(g.keys)) { if (!g.keys.length || !g.keys.every(key)) er(gp + 'keys: part keys 0 to ' + (n - 1)); g.keys.forEach(function (x) { if (used[x]) er(gp + 'part ' + x + ' is in two groups'); used[x] = 1; }); tot += g.keys.length; }
          else if (!(g.count >= 1 && g.count % 1 === 0)) er(gp + 'keys or a count of 1 or more'); else tot += g.count; });
          if (tot > n) er('groups: ' + tot + ' parts in groups, but the whole has ' + n); } }
      if (w.labels != null) { var lk = Array.isArray(w.labels) ? w.labels.map(function (x, i) { return [i, x]; }) : typeof w.labels === 'object' ? Object.keys(w.labels).map(function (x) { return [x, w.labels[x]]; }) : null; if (!lk) er('labels: {key: text} or a list'); else lk.forEach(function (p) { if (p[1] == null || p[1] === '') return; if (!key(p[0])) er('labels: ' + p[0] + ' is not a part key'); if (String(p[1]).length > 14) er('labels: "' + p[1] + '" is longer than 14 letters'); }); }
      if (w.decor != null) { if (!Array.isArray(w.decor) || w.decor.length > 16) er('decor: at most 16'); else w.decor.forEach(function (dc, i) { var dp = 'decor ' + (i + 1) + ': '; if (!dc || (dc.on !== 'whole' && !key(dc.on))) er(dp + "on must be a part key or 'whole'"); if (dc.icon != null) { if (ICONS.indexOf(dc.icon) < 0) er(dp + 'icon must be ' + ICONS.join(', ')); } else { try { pathParse(dc.d); } catch (x) { er(dp + 'd: ' + x.message); } } if (dc.role != null && ROLES.indexOf(dc.role) < 0) er(dp + 'role must be ' + ROLES.join(', ')); }); }
      if (inRow && w.material != null && ['plain', 'paper', 'pizza', 'chocolate', 'cake', 'chapati', 'roti', 'chikki', 'dhokla', 'barfi', 'apple'].indexOf(w.material) < 0) er('material must be plain, paper, pizza, chocolate, cake, chapati, roti, chikki, dhokla, barfi or apple');   /* round 2: per whole in a row */
      if (w.gather && !(t != null || w.groups)) er('gather: the parts to gather are the taken ones (taken or groups)');
    }
    if (Array.isArray(v.wholes)) {
      if (v.wholes.length < 2 || v.wholes.length > 6) e.push('wholes: 2 to 6 in a row'); if (v.per != null && !(v.per >= 1 && v.per <= 3)) e.push('per: 1 to 3 wholes to a line');
      var labs = {}; v.wholes.forEach(function (w0, i) { var w = Object.assign({ given: v.given }, v.base || {}, w0); w.whole = w.whole || v.whole || 'circle'; if (w.label != null) { if (!/^[A-Z0-9]{1,3}$/.test(String(w.label))) e.push('whole ' + (i + 1) + ': label must be 1 to 3 capitals or digits'); if (labs[w.label]) e.push('whole ' + (i + 1) + ': label ' + w.label + ' is used twice'); labs[w.label] = 1; } one(w, 'whole ' + (w.label != null ? w.label : '#' + i) + ': ', true); });
      var ask = v.ask; if (ask != null && ask !== 'equal' && ask !== 'unequal' && !(Array.isArray(ask) && ask.length === 2 && ask[0] >= 0 && ask[1] >= 2) && !(ask && ask.parts >= 2)) e.push("ask: 'equal', 'unequal', [n, d] or {parts: d}");
    } else one(v, '', false);
    return e; },
  'MO-07': function (v) { var e = []; [['a', v.a], ['b', v.b]].forEach(function (p) { var f = p[1]; if (!f || !(f[1] >= 1 && f[1] <= 12)) e.push(p[0] + ': the bottom number must be 1 to 12'); else if (!(f[0] >= 0 && f[0] <= f[1])) e.push(p[0] + ': the top number must be 0 to ' + f[1]); }); return e; },
  /* 9 Nov, stage 2: the wall's own limits (vm_check used to test wall values against MO-07's {a, b}, so no wall item could pass). norm(v) reads the values once for the scene and the
     checks; right(N) is what the taps should pick (computed: the pieces that lie under the marked run, or the rows with an edge at both its ends); ids(v) the lays' script ids */
  'MO-07:wall': (function () {
    var isI = function (x, lo, hi) { return typeof x === 'number' && x % 1 === 0 && x >= lo && x <= hi; };
    function norm(v) {
      var rows = Array.isArray(v.rows) ? v.rows : [2, 4, 8], sh = v.shade != null ? v.shade : v.rows ? [] : [1, 2, 4], runs = [];
      if (Array.isArray(sh)) sh.forEach(function (s, k) { if (typeof s === 'number') { if (s > 0) runs.push({ row: k, from: 0, n: s }); } else if (s && typeof s === 'object') runs.push({ row: s.row, from: s.from || 0, n: s.n }); });
      var lays = (Array.isArray(v.lays) ? v.lays : []).map(function (l, k) { l = l || {}; var m = Array.isArray(l.move) ? l.move : [], o = Array.isArray(l.onto) ? l.onto : [];
        var x = { k: k, id: l.id != null ? String(l.id) : '#' + k, mr: m[0], mf: m.length === 3 ? m[1] : 0, mn: m.length === 3 ? m[2] : m[1], tr: o[0], tf: o[1], tn: o.length === 3 ? o[2] : 1 }, dm = rows[x.mr], dt = rows[x.tr];
        if (dm && dt && x.mn > 0 && x.tn > 0) { var a = x.mn * dt, b = x.tn * dm; x.verdict = a === b ? 'cover' : a < b ? 'gap' : 'more'; } return x; });
      var la = v.line_at, line = Array.isArray(la) ? la[0] / la[1] : typeof la === 'number' ? la : runs.length && rows[runs[0].row] ? (runs[0].from + runs[0].n) / rows[runs[0].row] : null;
      var u = Array.isArray(v.under) ? { row: v.under[0], from: v.under.length === 3 ? v.under[1] : 0, n: v.under.length === 3 ? v.under[2] : v.under[1] } : runs[0] || { row: -1, from: 0, n: 0 };
      var tapRows = Array.isArray(v.tap_rows) ? v.tap_rows : rows.map(function (d, r) { return r; }).filter(function (r) { return r !== u.row; });
      /* round 2 (10 Nov): given 'shaded' (the runs rest shaded); cards [{who, lay, claim?}] tied to a lay (claim: 'cover' default, 'gap', 'more'; right when the lay's verdict is the claim); letters per row */
      var cards = (Array.isArray(v.cards) ? v.cards : []).map(function (c, k) { c = c || {}; var l = lays.find(function (x) { return x.id === String(c.lay); }) || null; return { k: k, who: String(c.who == null ? '' : c.who), lay: l, claim: c.claim || 'cover' }; });
      return { rows: rows, runs: runs, lays: lays, line: line, under: u, tapRows: tapRows, given: !!v.given, shadedRest: v.given === 'shaded', labels: !!v.labels, tap: v.tap || null, cards: cards, letters: Array.isArray(v.letters) ? v.letters.map(String) : null };
    }
    function right(N) {
      if (N.tap === 'cards') return N.cards.filter(function (c) { return c.lay && c.lay.verdict === c.claim; }).map(function (c) { return c.who; });
      var u = N.under, D = N.rows[u.row], out = []; if (!D || !N.tap) return out;
      N.rows.forEach(function (d, r) { if (r === u.row) return;
        if (N.tap === 'rows') { if ((u.from * d) % D === 0 && ((u.from + u.n) * d) % D === 0) out.push(String(r)); return; }
        if (N.tapRows.indexOf(r) < 0) return; for (var p = 0; p < d; p++) if (p * D >= u.from * d && (p + 1) * D <= (u.from + u.n) * d) out.push(r + ':' + p); });
      return out;
    }
    function runCheck(rows, u, w, e) { if (!u || !isI(u.row, 0, rows.length - 1)) { e.push(w + 'row must name a row of the chart (0 to ' + (rows.length - 1) + ')'); return false; } var d = rows[u.row]; if (!isI(u.from, 0, d - 1) || !isI(u.n, 1, d) || u.from + u.n > d) { e.push(w + 'from and n must be pieces of the row (it has ' + d + '): from 0 to ' + (d - 1) + ', from + n up to ' + d); return false; } return true; }
    var f = function (v) {
      var e = []; if (v.rows != null && (!Array.isArray(v.rows) || v.rows.length < 1 || v.rows.length > 12 || v.rows.some(function (d) { return !isI(d, 1, 12); }))) { e.push('rows: 1 to 12 rows, each a bottom number 1 to 12 (1 is the whole)'); return e; }
      var N = norm(v), rows = N.rows;
      if (v.shade != null) { if (!Array.isArray(v.shade)) e.push('shade: counts per row [n, …] (from the left) or runs [{row, from, n}, …]');
        else v.shade.forEach(function (s, k) { if (typeof s === 'number') { if (k >= rows.length) e.push('shade: ' + (k + 1) + ' counts for ' + rows.length + ' rows'); else if (!isI(s, 0, rows[k])) e.push('shade: row ' + k + ' has ' + rows[k] + ' pieces: shade 0 to ' + rows[k]); } else if (s && typeof s === 'object') runCheck(rows, { row: s.row, from: s.from == null ? 0 : s.from, n: s.n }, 'shade run ' + k + ': ', e); else e.push('shade: each a count or a run {row, from, n}'); }); }
      if (v.line_at != null) { var la = N.line; if (!(la > 0 && la <= 1)) e.push('line_at: a fraction of the whole [n, d] (or a number) more than 0, up to 1'); }
      ['labels'].forEach(function (k) { if (v[k] != null && typeof v[k] !== 'boolean') e.push(k + ' must be true or false'); });
      if (v.given != null && typeof v.given !== 'boolean' && v.given !== 'shaded') e.push("given must be true, false or 'shaded' (copied, cut and the shade runs drawn at rest)");
      if (v.given === 'shaded' && !N.runs.length) e.push("given 'shaded': give the shade (counts or runs) to rest shaded");
      if (v.letters != null && (!Array.isArray(v.letters) || v.letters.length !== rows.length || v.letters.some(function (x) { return !/^[A-Za-z0-9]{1,2}$/.test(String(x)); }) || new Set(v.letters.map(String)).size !== v.letters.length)) e.push('letters: one letter (or two) per row, ' + rows.length + ', all different');
      if (v.cards != null) { if (!Array.isArray(v.cards) || v.cards.length < 2 || v.cards.length > 4) e.push('cards: 2 to 4 claim cards [{who, lay, claim?}]');
        else { var whos = {}; v.cards.forEach(function (c, k) { var w = 'card ' + k + ': '; c = c || {}; if (c.who == null || !/^[A-Za-z][A-Za-z ]{0,11}$/.test(String(c.who))) e.push(w + 'who: a name of 1 to 12 letters'); else if (whos[c.who]) e.push(w + 'the name ' + c.who + ' is used twice'); whos[c.who] = 1;
          if (!N.lays.some(function (l) { return l.id === String(c.lay); })) e.push(w + 'lay names no lay of the wall (' + N.lays.map(function (l) { return l.id; }).join(', ') + ')');
          if (c.claim != null && ['cover', 'gap', 'more'].indexOf(c.claim) < 0) e.push(w + "claim: 'cover' (default: the pieces make the same), 'gap' (less) or 'more'"); }); } }
      if (v.under != null) runCheck(rows, N.under, 'under: ', e);
      if (v.tap === 'cards') { if (!N.cards.length) e.push('tap cards: give the cards'); else if (!right(N).length) e.push('tap cards: no card is true (the values make no right answer)'); }
      else if (v.tap != null) {
        if (['pieces', 'rows', 'cards'].indexOf(v.tap) < 0) e.push("tap: 'pieces' (keys r:p), 'rows' (keys r) or 'cards' (keys the names)");
        else if (N.under.row < 0) e.push('tap: the run the taps are about is needed (under: [row, from, n], or a shade run)');
        if (v.tap_rows != null && (!Array.isArray(v.tap_rows) || !v.tap_rows.length || v.tap_rows.some(function (r) { return !isI(r, 0, rows.length - 1) || r === N.under.row; }))) e.push('tap_rows: rows of the chart other than the marked one');
        if (v.tap === 'pieces') { var tr = N.tapRows.filter(function (r) { return rows[r] <= 6 || mo7TapRuns(rows, N.lays, r); }); if (!tr.length) e.push('tap pieces: no row has pieces wide enough to tap (6 pieces or fewer: a 44 px target on a phone, or runs of a row its lays move); tap rows instead');
          else if (v.tap_rows != null && tr.length < N.tapRows.length) e.push('tap_rows: a row of more than 6 pieces cannot be tapped piece by piece (under 44 px on a phone) unless the lays move runs of it, each run one tap'); }
        if (v.tap === 'rows' && rows.length * 66 + 140 > 1000) e.push('tap rows: at most 12 rows');
      }
      if (v.lays != null) {
        if (!Array.isArray(v.lays) || !v.lays.length || v.lays.length > 8) e.push('lays: 1 to 8, each {id?, move: [row, n] or [row, from, n], onto: [row, piece] or [row, from, n]}');
        else N.lays.forEach(function (l, k) { var w = 'lay ' + k + ': ', src = v.lays[k] || {};
          if (!Array.isArray(src.move) || [2, 3].indexOf(src.move.length) < 0) { e.push(w + 'move must be [row, n] (n pieces from the left) or [row, from, n]'); return; }
          if (!Array.isArray(src.onto) || [2, 3].indexOf(src.onto.length) < 0) { e.push(w + 'onto must be [row, piece] (one piece) or [row, from, n] (a run)'); return; }
          var okM = runCheck(rows, { row: l.mr, from: l.mf, n: l.mn }, w + 'move: ', e), okT = runCheck(rows, { row: l.tr, from: l.tf, n: l.tn }, w + 'onto: ', e); if (!okM || !okT) return;
          if (l.mr === l.tr) e.push(w + 'the pieces are laid on a piece of another row');
          if (l.tf * rows[l.mr] + l.mn * rows[l.tr] > rows[l.tr] * rows[l.mr]) e.push(w + 'laid from the start of the target, the pieces would run past the end of the chart');
          var A = l.mn / rows[l.mr], B = l.tn / rows[l.tr]; if (l.verdict !== 'cover' && Math.abs(A - B) / (A + B) <= 0.03) e.push(w + 'the two ends are too close to see apart (under 3%): choose pieces that cover exactly or clearly do not');
          if (src.id != null && (String(src.id) === '' || /^#/.test(String(src.id)))) e.push(w + 'an id cannot be empty or start with #'); });
        var ids = N.lays.map(function (l) { return l.id; }), dup = ids.filter(function (x, i) { return ids.indexOf(x) !== i; }); if (dup.length) e.push('two lays have the id ' + dup[0]);
      }
      return e;
    };
    f.norm = norm; f.right = right; f.ids = function (v) { return norm(v).lays.map(function (l) { return l.id; }); };
    /* arg(base, who, v): null when <base>:<who> names something of these values (vm_check), else why not */
    f.arg = function (base, who, v) { var N = norm(v), R = N.rows.length, ids = N.lays.map(function (l) { return l.id; }), isRow = function (x) { return /^\d+$/.test(x) && +x < R; };
      if (base === 'lay') return ids.indexOf(who) >= 0 ? null : '"lay:' + who + '" names no lay of the wall (it has ' + (ids.map(function (x) { return 'lay:' + x; }).join(', ') || 'none') + ')';
      if (base === 'number') return isRow(who) ? null : '"number:' + who + '" names no row (rows 0 to ' + (R - 1) + ')';
      if (base === 'write') return ids.indexOf(who) >= 0 ? null : '"write:' + who + '" names no lay of the wall (write:<lay id> writes that lay)';
      if (base === 'light') return who === 'all' || who.split(',').every(isRow) ? null : '"light:' + who + '": rows by index, comma-separated (0 to ' + (R - 1) + '), or all';
      return '"' + base + ':' + who + '": the wall plays lay:<id>, write:<id>, number:<row> and light:<rows> one at a time, not ' + base; };
    return f;
  })(),
  /* 9 Nov, stage 2 (M3: W-MO07-1 to -7): the rows variant's limits and values. norm(v) reads them once for the scene and the checks: each row's pieces as fractions of its whole (equal,
     or the cuts given), its shaded run, its size; the pairs compared (a pair, groups, a chain, or every row against ref); each pair's sign and lay verdict, computed (never typed) */
  'MO-07:rows': (function () {
    var isI = function (x, lo, hi) { return typeof x === 'number' && x % 1 === 0 && x >= lo && x <= hi; }, KINDS = ['plain', 'paper', 'chocolate', 'pizza', 'roti', 'dhokla', 'chikki', 'watermelon', 'cucumber', 'cake', 'barfi', 'ribbon', 'sugarcane', 'garden'], HUES = ['teal', 'gold', 'azure', 'grape', 'pink'];
    var ALIGN = ['edge', 'apart', 'side', 'turned'], TAPS = ['pieces', 'shaded', 'rows', 'sharers', 'laid'], WANT = ['bigger', 'smaller', 'fair', 'smaller_than_before', 'bigger_than_before', 'same_as_before', 'smaller_than_ref', 'bigger_than_ref'], COUNT = ['smaller', 'bigger', 'same', 'changes'];
    function rowsOf(v) { return Array.isArray(v.rows) ? v.rows : [{ f: v.a || [1, 2] }, { f: v.b || [1, 3] }]; }
    function norm(v) {
      var src = rowsOf(v), circ = v.whole === 'circle';
      var rows = src.map(function (q, r) { q = q || {}; var f = Array.isArray(q.f) ? q.f : [1, 2], d = f[1], cuts = Array.isArray(q.cuts) ? q.cuts.slice().sort(function (x, y) { return x - y; }) : null, b = [0];
        if (cuts) b = b.concat(cuts); else for (var k = 1; k < d; k++) b.push(k / d); b.push(1);
        var sh = Array.isArray(q.sharers) ? q.sharers.map(String) : isI(q.sharers, 1, 12) ? range0(q.sharers).map(function () { return ''; }) : [];
        var size = q.size == null ? 1 : +q.size, run = b[Math.min(f[0], b.length - 1)];
        return { r: r, f: f, n: f[0], d: d, k: b.length - 1, b: b, cuts: cuts, size: size, run: run, amount: circ ? run * size * size : run * size, label: q.label != null && String(q.label) !== '' ? String(q.label) : null,
          who: q.who != null ? String(q.who) : null, sharers: sh, apart: Array.isArray(q.apart) ? q.apart.map(String) : [], material: q.material || v.material || null, decor: Array.isArray(q.decor) ? q.decor : Array.isArray(v.decor) ? v.decor : [], hue: q.hue || null,
          fair: !cuts && size === 1, labelIn: !!q.label_in, plates: !circ && isI(q.plates, 1, 12) ? q.plates : 0 }; });   /* plates (1 Dec 2026, local experiment): slots under a bar its pieces fill, one piece a plate */   /* label_in (v15, G1): the whole's words come in with label:<r>, not at the start */
      var groups = Array.isArray(v.groups) ? v.groups.map(function (g) { return { label: String(g.label), rows: g.rows }; }) : null, pairs = [];
      if (groups) groups.forEach(function (g) { pairs.push({ key: g.label, a: g.rows[0], b: g.rows[1] }); });
      else if (v.chain) rows.forEach(function (q, r) { if (r) pairs.push({ key: String(r), a: r - 1, b: r }); });
      else { var ref = isI(v.ref, 0, rows.length - 1) ? v.ref : 0; rows.forEach(function (q, r) { if (r !== ref) pairs.push({ key: String(r), a: ref, b: r }); }); }
      var lay = v.lay && typeof v.lay === 'object' ? v.lay : {};
      pairs.forEach(function (p) { var A = rows[p.a], B = rows[p.b]; if (!A || !B) return; var e = 1e-9 * Math.max(1, A.amount, B.amount);
        p.sign = A.amount > B.amount + e ? '>' : A.amount < B.amount - e ? '<' : '=';
        /* the lay: the piece laid on the other is the smaller one (lay.on names the one laid under: a row index, or 'a' / 'b' of the pair) */
        var under = lay.on === 'a' ? p.a : lay.on === 'b' ? p.b : isI(lay.on, 0, rows.length - 1) && (lay.on === p.a || lay.on === p.b) ? lay.on : (A.amount >= B.amount ? p.a : p.b);
        p.under = under; p.mover = under === p.a ? p.b : p.a; var Mv = rows[p.mover], U = rows[p.under];
        if (circ) { var ra = Mv.size, rb = U.size, ta = Mv.run, tb = U.run, eq = function (x, y) { return Math.abs(x - y) < 1e-9; };
          p.verdict = eq(ra, rb) && eq(ta, tb) ? 'cover' : ra >= rb - 1e-9 && ta >= tb - 1e-9 ? 'more' : ra <= rb + 1e-9 && ta <= tb + 1e-9 ? 'gap' : 'cross'; }
        else { var la = Mv.run * Mv.size, lb = U.run * U.size; p.verdict = Math.abs(la - lb) < 1e-9 ? 'cover' : la > lb ? 'more' : 'gap'; } });
      return { rows: rows, whole: circ ? 'circle' : 'bar', pairs: pairs, groups: groups, chain: !!v.chain, ref: v.ref, show: v.show === 'pieces' ? 'pieces' : 'wholes', align: ALIGN.indexOf(lay.align) >= 0 ? lay.align : 'edge',
        tap: v.tap || null, want: v.want || 'bigger', rest: lay && lay.rest === 'below' ? 'below' : !!(lay && lay.rest), stay: !!(lay && lay.stay), names: v.names === true, material: v.material || null, build: !!v.build, given: v.given === 'cut' || v.given === 'shaded' ? v.given : null, join: !!v.join, count: COUNT.indexOf(v.count) >= 0 ? v.count : null };
    }
    function range0(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
    function mo7Newcomers(N, r) { var q = N.rows[r], p = N.rows[r - 1]; return q && p ? q.sharers.filter(function (s) { return s && p.sharers.indexOf(s) < 0 && p.apart.indexOf(s) < 0; }) : []; }   // round 2: who comes in at row r
    /* what the taps should pick, computed: the rows (or their shaded pieces, or their sharers) with the biggest share (want bigger), the smallest (smaller), or drawn fairly (fair: equal
       parts of a whole the size of the first) */
    function right(N) {
      var rs = N.rows, top = Math.max.apply(null, rs.map(function (q) { return q.amount; })), low = Math.min.apply(null, rs.map(function (q) { return q.amount; }));
      /* round 2 (10 Nov): a computed set against the row before: each row (or each sharer, against the last row before it where they share) smaller, bigger or the same */
      var one = function (q) { return (N.whole === 'circle' ? q.size * q.size : q.size) / q.d; }, bef = /_than_before$|^same_as_before$/.test(N.want), rel = function (x, y) { var e = 1e-9 * Math.max(1, x, y); return x < y - e ? 'smaller' : x > y + e ? 'bigger' : 'same'; }, wantRel = N.want.split('_')[0];
      if (bef && N.tap === 'sharers') { var outS = [], last = {}; rs.forEach(function (q) { q.sharers.concat(q.apart).forEach(function (s) { if (s) last[s] = q.r; }); });
        Object.keys(last).forEach(function (s) { var r1 = last[s], q1 = rs[r1]; if (q1.sharers.indexOf(s) < 0) return; for (var r0 = r1 - 1; r0 >= 0; r0--) if (rs[r0].sharers.indexOf(s) >= 0) { if (rel(one(q1), one(rs[r0])) === wantRel) outS.push(s); return; } });
        return outS; }
      if (/_than_ref$/.test(N.want)) { var rf = isI(N.ref, 0, rs.length - 1) ? N.ref : 0; rs = rs.filter(function (q) { return q.r !== rf && rel(q.amount, N.rows[rf].amount) === wantRel; }); top = low = NaN; bef = false; }
      var pick = rs.filter(function (q) { return /_than_ref$/.test(N.want) ? true : bef ? q.r > 0 && rel(q.amount, rs[q.r - 1].amount) === wantRel : N.want === 'fair' ? q.fair : Math.abs(q.amount - (N.want === 'smaller' ? low : top)) < 1e-9; }), out = [];
      pick.forEach(function (q) { if (N.tap === 'rows' || N.tap === 'laid') out.push(q.label || String(q.r)); else if (N.tap === 'shaded') out.push(q.r + ':0'); else if (N.tap === 'sharers') q.sharers.forEach(function (s) { if (s && out.indexOf(s) < 0) out.push(s); }); else if (N.tap === 'pieces') for (var p = 0; p < q.n; p++) out.push(q.r + ':' + p); });
      return out;
    }
    var f = function (v) {
      var e = [];
      if (v.rows != null) { if (!Array.isArray(v.rows) || v.rows.length < 1 || v.rows.length > 8) { e.push('rows: 1 to 8 rows, each {f: [n, d], label?, size?, cuts?, sharers?, apart?, who?, material?, decor?, hue?}'); return e; } if (v.a != null || v.b != null) e.push('give rows or a and b, not both'); }
      else ['a', 'b'].forEach(function (k) { var x = v[k]; if (x != null && !(Array.isArray(x) && isI(x[1], 1, 12) && isI(x[0], 0, x[1]))) e.push(k + ': a fraction [n, d], d 1 to 12, n 0 to d'); });
      if (v.whole != null && ['bar', 'circle'].indexOf(v.whole) < 0) e.push("whole: 'bar' (default) or 'circle'");
      var N = norm(v), rs = N.rows, seen = {}, labels = 0;
      (v.rows || []).forEach(function (q, r) { var w = 'row ' + r + ': '; q = q || {};
        if (!Array.isArray(q.f) || !isI(q.f[1], 1, 12) || !isI(q.f[0], 0, q.f[1])) { e.push(w + 'f must be [n, d], d 1 to 12, n 0 to d'); return; }
        if (q.size != null && !(q.size >= 0.4 && q.size <= 1)) e.push(w + 'size is the whole\'s scale, 0.4 to 1');
        if (q.cuts != null) { if (!Array.isArray(q.cuts) || q.cuts.length !== q.f[1] - 1 || q.cuts.some(function (c) { return !(c > 0 && c < 1); })) e.push(w + 'cuts: ' + (q.f[1] - 1) + ' positions between 0 and 1 (one fewer than the pieces, d)'); else { var b = rs[r].b; for (var k = 1; k < b.length; k++) if (b[k] - b[k - 1] < 0.04) e.push(w + 'two cuts are too close to see a piece between them'); } }
        if (q.label != null && String(q.label) !== '') { labels++; if (seen[q.label]) e.push(w + 'the label ' + q.label + ' is used twice'); seen[q.label] = 1; }
        if (q.sharers != null && !(isI(q.sharers, 1, 12) || (Array.isArray(q.sharers) && q.sharers.length >= 1 && q.sharers.length <= 12))) e.push(w + 'sharers: a number 1 to 12, or the initials [\'M\', \'N\', …]');
        if (q.apart != null && (!Array.isArray(q.apart) || q.apart.length > 3)) e.push(w + 'apart: up to 3 initials, who are there but do not share');
        var inRow = {}; [].concat(Array.isArray(q.sharers) ? q.sharers : [], q.apart || []).forEach(function (s) { s = String(s); if (!/^[A-Za-z][A-Za-z]?$/.test(s)) e.push(w + 'an initial is one or two letters: ' + s); else if (inRow[s]) e.push(w + 'the initial ' + s + ' is used twice in the row'); inRow[s] = 1; });   // round 2: one person may be in several rows (the same initial), once a row
        if (Array.isArray(q.sharers) && !q.cuts && q.sharers.length !== q.f[1]) e.push(w + 'the sharers (' + q.sharers.length + ') are the bottom number (' + q.f[1] + '): one piece each');
        if (q.who != null && (!/^[A-Za-z][A-Za-z]?$/.test(String(q.who)) || q.f[0] < 1)) e.push(w + 'who: the initial written on the shaded piece (the row needs a shaded piece)');
        if (q.material != null && KINDS.indexOf(q.material) < 0) e.push(w + 'material: one of ' + KINDS.join(', '));
        if (q.hue != null && HUES.indexOf(q.hue) < 0) e.push(w + 'hue (the story\'s colour of the shaded piece): ' + HUES.join(', ') + ' (never right green or wrong red)');
        mo7Decor(q.decor, w, e); });
      if (v.material != null && KINDS.indexOf(v.material) < 0) e.push('material: one of ' + KINDS.join(', ')); mo7Decor(v.decor, '', e);
      if (v.chain != null && typeof v.chain !== 'boolean') e.push('chain must be true or false'); if (v.chain && v.ref != null) e.push('give ref or chain, not both');
      if (v.ref != null && !isI(v.ref, 0, rs.length - 1)) e.push('ref names a row (0 to ' + (rs.length - 1) + ')');
      if (v.groups != null) {
        if (!Array.isArray(v.groups) || v.groups.length < 1 || v.groups.length > 4) e.push('groups: 1 to 4 pairs, each {label, rows: [i, j]}');
        else { var used = {}; v.groups.forEach(function (g, k) { var w = 'group ' + k + ': '; if (!g || g.label == null || String(g.label) === '' || /:|,|#/.test(String(g.label))) e.push(w + 'a label (A, B, …) is needed');
            else if (seen[g.label] || /^\d+$/.test(String(g.label))) e.push(w + 'the label ' + g.label + ' is used twice or is a number'); else seen[g.label] = 1;
            if (!g || !Array.isArray(g.rows) || g.rows.length !== 2 || g.rows.some(function (r) { return !isI(r, 0, rs.length - 1); }) || g.rows[0] === g.rows[1]) e.push(w + 'rows: two different rows [i, j]');
            else g.rows.forEach(function (r) { if (used[r]) e.push(w + 'row ' + r + ' is already in a group'); used[r] = 1; }); });
          if (v.chain || v.ref != null) e.push('groups compare each pair on its own: no chain or ref with groups'); if (labels) e.push('with groups, the groups carry the labels (A to D), not the rows'); }
      }
      if (v.show != null && ['wholes', 'pieces'].indexOf(v.show) < 0) e.push("show: 'wholes' (default) or 'pieces' (only the shaded pieces, as loose kit pieces)");
      if (v.show === 'pieces' && rs.some(function (q) { return q.n < 1; })) e.push("show 'pieces': every row needs a shaded piece (it is the loose piece)");
      if (v.lay != null) { var l = v.lay; if (typeof l !== 'object' || Array.isArray(l)) e.push('lay: {on?, align?}');
        else { if (l.rest != null && typeof l.rest !== 'boolean' && l.rest !== 'below') e.push("lay.rest must be true, false or 'below'"); if (l.stay != null && typeof l.stay !== 'boolean') e.push('lay.stay must be true or false (the laid piece stays on the other, the difference outlined)'); if (l.rest === 'below' && v.whole !== 'circle') e.push("lay.rest 'below': on circles (whole: 'circle')"); if (l.rest === 'below' && v.show === 'pieces') e.push("lay.rest 'below' keeps the whole circles: not with show pieces"); if (l.rest && (v.rows || [1, 2]).length !== 2) e.push('lay.rest: one pair (two rows), laid at rest');
          if (l.align != null && ALIGN.indexOf(l.align) < 0) e.push('lay.align: ' + ALIGN.join(', ') + " (edge is the right way; the others are wrong ways, for a drawing to judge)"); if (l.on != null && ['a', 'b'].indexOf(l.on) < 0 && !isI(l.on, 0, rs.length - 1)) e.push("lay.on: 'a', 'b' or a row: the piece laid under"); } }
      if (v.tap != null) { if (TAPS.indexOf(v.tap) < 0) e.push('tap: ' + TAPS.join(', '));
        if (v.tap === 'sharers' && !rs.some(function (q) { return q.sharers.some(Boolean); })) e.push('tap sharers: give the sharers\' initials');
        if (v.tap === 'rows' && rs.length < 2) e.push('tap rows: two or more rows');
        if (v.tap === 'laid' && !(v.lay && v.lay.rest)) e.push("tap laid: the laid piece and the part that shows are tapped on a lay at rest (lay: {rest: true})");
        if (v.tap === 'laid' && N.pairs[0] && N.pairs[0].verdict === 'cover') e.push('tap laid: the pieces cover exactly, so no part shows'); }
      if (v.names != null && typeof v.names !== 'boolean') e.push('names must be true or false (names written at rest)');
      if (v.want != null && WANT.indexOf(v.want) < 0) e.push('want: ' + WANT.join(', '));
      if (/_before$/.test(v.want || '') && rs.length < 2) e.push('want ' + v.want + ': two or more rows (each against the one before)');
      if (/_before$/.test(v.want || '') && v.tap === 'sharers' && rs.some(function (q) { return q.cuts; })) e.push('want ' + v.want + ' with tap sharers: equal pieces (one each)');
      if (v.join != null && typeof v.join !== 'boolean') e.push('join must be true or false');
      if (v.join && !rs.some(function (q, r) { return r && mo7Newcomers(N, r).length; })) e.push('join: no row has a newcomer (a sharer not in the row before)');
      if (v.count != null) { if (COUNT.indexOf(v.count) < 0) e.push('count: ' + COUNT.join(', ') + ' (the compares numbered one by one)'); else if (!v.chain) e.push('count numbers a chain\'s compares: give chain true'); }
      if (v.tap != null && !right(N).length) e.push('tap: the values make no right answer to tap');
      ['build'].forEach(function (k) { if (v[k] != null && typeof v[k] !== 'boolean') e.push(k + ' must be true or false'); });
      /* round 2 (10 Nov): given 'cut' opens every whole already cut (the question prints the drawings cut); 'shaded' cut and its run shaded */
      if (v.given != null && ['cut', 'shaded'].indexOf(v.given) < 0) e.push("given: 'cut' (the wholes open already cut) or 'shaded' (cut, the runs shaded)");
      if (v.given != null && (v.build || (v.show === 'pieces' && v.given !== 'shaded'))) e.push("given opens the wholes cut: not with build; with show pieces only 'shaded' (the loose pieces rest shaded)");
      if (v.build && rs.some(function (q) { return q.size !== rs[0].size; })) e.push('build copies the first whole: every row the same size');
      return e;
    };
    function mo7Decor(list, w, e) { if (list == null) return; if (!Array.isArray(list) || list.length > 16) { e.push(w + 'decor: up to 16 paths [{d, role, line?}]'); return; } list.forEach(function (dc, k) { var okD = false; try { okD = !!dc && typeof dc.d === 'string' && pathParse(dc.d).length > 0; } catch (x) { okD = false; } if (!okD) e.push(w + 'decor ' + k + ': d is an SVG path (bar: 0 to 100 across and down; circle: -100 to 100 about its centre)'); else if (dc.role != null && ['ink', 'body', 'muted', 'line', 'surface2', 'emphasis', 'teal', 'gold'].indexOf(dc.role) < 0) e.push(w + 'decor ' + k + ': role ink, body, muted, line, surface2, emphasis, teal or gold (never right green or wrong red)'); }); }
    f.norm = norm; f.right = right; f.newcomers = mo7Newcomers; f.counted = function (N) { return N.count ? N.pairs.filter(function (p) { var A = N.rows[p.a].amount, B = N.rows[p.b].amount, e = 1e-9 * Math.max(1, A, B), c = B < A - e ? 'smaller' : B > A + e ? 'bigger' : 'same'; return N.count === 'changes' ? c !== 'same' : c === N.count; }).map(function (p) { return p.key; }) : []; };
    /* arg(base, who, v): null when <base>:<who> names something of these values (vm_check), else why not */
    f.arg = function (base, who, v) { var N = norm(v), R = N.rows.length, keys = N.pairs.map(function (p) { return p.key; }), isRow = function (x) { return /^\d+$/.test(x) && +x < R; };
      if (['copy', 'cut', 'shade', 'name', 'number'].indexOf(base) >= 0) return isRow(who) ? (base === 'copy' && +who === 0 ? '"copy:0": copy:<r> replaces row r with a copy of row 0' : null) : '"' + base + ':' + who + '" names no row (0 to ' + (R - 1) + ')';
      if (base === 'compare' || base === 'lay' || base === 'write') return keys.indexOf(who) >= 0 ? (base === 'write' && !N.groups ? '"write:' + who + '": write names a group (only groups write one pair at a time)' : null) : '"' + base + ':' + who + '" names no pair (it has ' + keys.join(', ') + ')';
      if (base === 'light') return who === 'all' || who.split(',').every(isRow) ? null : '"light:' + who + '": rows by index, comma-separated, or all';
      if (base === 'join') return v.join && isRow(who) && mo7Newcomers(N, +who).length ? null : '"join:' + who + '": join:<r> needs join: true and a newcomer in row r (a sharer not in the row before)';
      return '"' + base + ':' + who + '" is not played one at a time'; };
    return f;
  })(),
  'MO-01': function (v) { var e = []; (v.points || []).forEach(function (p) { var d = p.length === 4 ? p[2] : p[1]; if (d > 12) e.push('a unit split into more than 12 parts cannot be read: label it instead'); else if (!(Number.isInteger(d) && d >= 1)) e.push('a bottom number is a whole number from 1'); }); if (!(v.to > v.from)) e.push('to must be more than from'); if (!Number.isInteger(v.from || 0)) e.push('the line starts at a whole number'); if ((v.to || 1) - (v.from || 0) > 100) e.push('a line of at most 100 wholes can be read'); if (!v.points || !v.points.length || v.points.length > 3) e.push('one to three points'); (v.points || []).forEach(function (p) { var t = p.length === 4 ? p[0] + p[1] / p[2] : p[0] / p[1]; if (!(t >= v.from)) e.push('a point before ' + v.from); });   /* the line grows to fit the largest fraction (IR29) */ return e; },
  'MO-02:compare': function (v) { var e = [], P = v.pair; if (!Array.isArray(P) || P.length < 1 || P.length > 2) return ['pair must be one or two [n, d]']; P.forEach(function (f, i) { if (!Array.isArray(f) || !(f[1] >= 2 && f[1] <= 31)) e.push('row ' + i + ': d must be 2 to 31'); else if (!(f[0] >= 1 && f[0] <= 19)) e.push('row ' + i + ': n must be 1 to 19'); else if (Math.ceil(f[0] / f[1]) > 4) e.push('row ' + i + ': at most 4 wholes'); else if (v.wholes != null && v.wholes < Math.ceil(f[0] / f[1])) e.push('row ' + i + ': wholes must be at least ' + Math.ceil(f[0] / f[1])); }); if (v.wholes != null && !(v.wholes === Math.floor(v.wholes) && v.wholes >= 1 && v.wholes <= 4)) e.push('wholes must be 1 to 4'); if (v.ref != null && v.ref !== 1 && v.ref !== 0.5) e.push('ref must be 1 or 0.5'); if (v.names && (!Array.isArray(v.names) || v.names.length !== P.length)) e.push('names: one per row'); return e; },
  'MO-02:fill': function (v) { var e = []; (function (v, e) {
  var F = v.fill || {}, d = F.piece; if ([2, 3, 4, 8].indexOf(d) < 0) e.push('fill.piece: the bottom number of the pieces, 2, 3, 4 or 8 (the chapter\'s pieces, KG L-NM-804)');
  if (F.lots != null) { if (!Array.isArray(F.lots) || F.lots.length < 1 || F.lots.length > 6 || !F.lots.every(function (l) { return l && l.n >= 1 && l.n <= 52 && l.n % 1 === 0; })) e.push('fill.lots: 1 to 6 lots, each {name?, n} with n 1 to 52'); if (F.count != null) e.push('fill.count or fill.lots, not both'); }
  else if (!(F.count >= 1 && F.count <= 12 && F.count % 1 === 0)) e.push('fill.count: 1 to 12 loose pieces (more come in lots)');
  var N = F.lots ? (F.lots || []).reduce(function (a, l) { return a + (+l.n || 0); }, 0) : +F.count;
  if (N > 52 || Math.ceil(N / (d || 1)) > 18) e.push('at most 52 pieces and 18 wholes (KG L-NM-804 limits)');
  if (F.shape != null && ['circle', 'bar'].indexOf(F.shape) < 0) e.push('fill.shape: circle (default) or bar');
  if (F.laid != null && !(F.laid >= 0 && F.laid < N)) e.push('fill.laid: 0 to one less than the pieces');
  if (F.material != null && ['paper', 'pizza', 'chocolate'].indexOf(F.material) < 0) e.push('fill.material: paper, pizza or chocolate');
})(v, e); return e; },
  'MO-02': function (v) { var e = []; if (v.fill != null) return LIMITS['MO-02:fill'](v); if (!(v.wholes >= 1 && v.wholes <= 6)) e.push('wholes must be 1 to 6'); if (!(v.cutInto >= 2 && v.cutInto <= 8)) e.push('cutInto must be 2 to 8'); if (!(v.taken >= 1 && v.taken <= v.wholes * v.cutInto)) e.push('taken must be 1 to ' + v.wholes * v.cutInto); if ((408 - (v.wholes - 1) * 12) / v.wholes / v.cutInto < 22) e.push('the pieces would be too small to read'); return e; },
  'MO-03': function (v) { var e = []; if (!(v.rows >= 1 && v.cols >= 1 && v.rows * v.cols <= 20)) e.push('rows times cols must be 20 cells or fewer (KIT.39)'); if (!(v.shadeRows >= 0 && v.shadeRows <= v.rows && v.shadeCols >= 0 && v.shadeCols <= v.cols)) e.push('shaded rows and columns must fit the square'); return e; },
  'MO-04': function (v) { var e = []; if (!(v.units >= 2 && v.units <= 12)) e.push('units must be 2 to 12'); if (!(v.known >= 1 && v.known <= v.units)) e.push('known must be 1 to ' + v.units); if (!(v.value > 0)) e.push('value must be more than 0'); return e; },
  'MO-05': function (v) {
    var e = [];
    var isLine = function (c) { return Array.isArray(c) && c.length === 4 && !c.some(function (x) { return !isFinite(x); }); }, CHECKS = ['fold', 'turn'];
    if (v.pieces != null) { mo5PiecesCheck(v, e); return e; }   // loose pieces laid one on another (9 Nov, stage 1)
    if (v.shapes != null) {   // a row: 2 to 8 shapes, each with its outline, its printed cut (or two), its label (none for a printed example), whether it makes halves and how it is checked
      if (!Array.isArray(v.shapes) || v.shapes.length < 2 || v.shapes.length > 8) { e.push('a row has 2 to 8 shapes'); return e; }
      var seen = {}, nl = 0;
      var rowFaces = {};
      v.shapes.forEach(function (sh, i) { var w = 'shape ' + (i + 1) + ': '; sh = sh || {}; var G = mo5Check(sh.outline, sh.box, w, e), cs = null;
        /* stage 2 (10 Nov, W-MO05-2): 1 to 16 cuts (lines across, or drawn cuts {pts}), or none with its own candidate lines (lines, answer) */
        if (sh.cuts != null) { if (!Array.isArray(sh.cuts) || !sh.cuts.length || sh.cuts.some(function (c) { return !mo5IsCut(c); })) e.push(w + 'cuts must be 1 to 16 cuts, each [x1, y1, x2, y2] or {pts: [[x, y], ...]}'); else if (sh.cuts.length > 16) e.push(w + 'at most 16 cuts on a shape in a row'); else cs = sh.cuts; }
        else if (sh.cut != null) { if (!mo5IsCut(sh.cut)) e.push(w + 'cut must be [x1, y1, x2, y2]'); else cs = [sh.cut]; }
        else if (sh.lines == null) e.push(w + 'give cut (one line), cuts (1 to 16) or lines (the lines to tap)');
        if (cs && G) cs.forEach(function (c, k) { if (Array.isArray(c) && !pathChord(G.polys, c)) e.push(w + (cs.length > 1 ? 'cut ' + k : 'the cut') + ' does not cross the shape'); });
        var ls = null; if (sh.lines != null) { if (!Array.isArray(sh.lines) || !sh.lines.length || sh.lines.length > 6 || sh.lines.some(function (c) { return !mo5IsCut(c); })) e.push(w + 'lines: 1 to 6 lines to tap, each [x1, y1, x2, y2] or {pts}'); else { ls = sh.lines; if (G) ls.forEach(function (c, k) { if (Array.isArray(c) && !pathChord(G.polys, c)) e.push(w + 'line ' + k + ' does not cross the shape'); });
            var an5 = [].concat(sh.answer == null ? [] : sh.answer); if (!an5.length || an5.some(function (k) { return !(k % 1 === 0 && k >= 0 && k < ls.length); })) e.push(w + 'answer must name the lines to cut (indices into lines)'); } }
        if (sh.label != null && String(sh.label) !== '') { nl++; if (seen[sh.label]) e.push(w + 'the label ' + sh.label + ' is used twice'); else seen[sh.label] = 1; }
        var oneCut = cs && cs.length === 1 && !ls;
        if (oneCut || sh.halves != null) { if (typeof sh.halves !== 'boolean' && !(sh.halves === 'auto' && !(cs && cs.length > 1) && !ls)) e.push(w + 'halves must be true, false or auto (one cut)'); else if (sh.halves === true && ((cs && cs.length > 1) || ls)) e.push(w + 'a shape cut twice is in 3 or more parts: halves must be false'); }
        if (sh.check != null && CHECKS.indexOf(sh.check) < 0) e.push(w + "check must be 'fold' or 'turn'"); mo5DecorCheck(sh.decor, w, e);
        if (sh.mark != null && ['count', 'equal'].indexOf(sh.mark) < 0) e.push(w + "mark must be 'count' (how many parts, as before) or 'equal' (how many, and whether they are equal: computed)");
        if (sh.tap != null && sh.tap !== 'parts') e.push(w + "tap must be 'parts'"); if (sh.number != null && sh.number !== 'parts') e.push(w + "number must be 'parts'");
        if (G && (sh.shade != null || sh.tap != null || sh.number != null || ls)) { var fc = mo5Faces(G.polys, (cs || []).concat(ls ? [].concat(sh.answer).map(function (k) { return ls[k]; }).filter(Boolean) : [])); rowFaces[sh.label != null && String(sh.label) !== '' ? String(sh.label) : '#' + i] = fc; mo5ShadeCheck(sh.shade, fc, w, e); }
        else if (G) rowFaces[sh.label != null && String(sh.label) !== '' ? String(sh.label) : '#' + i] = mo5Faces(G.polys, cs || []); });
      if (v.answer != null && (!Array.isArray(v.answer) || v.answer.some(function (k) { return !seen[k]; }))) e.push('answer: the labels of the shapes the child taps (a list, maybe empty)');
      if (v.layout != null && v.layout !== 'column') e.push("layout must be 'column' (each shape on its own row: long strips)"); if (v.layout === 'column' && v.groups != null) e.push('layout column has no groups');
      mo5LaysCheck(v.lays, function (r) { var m5 = /^(.+)\.(p\d+)$/.exec(String(r)); return m5 && rowFaces[m5[1]] ? mo5PartRef(rowFaces[m5[1]], m5[2]) + (m5[1] === String(r) ? 0 : 0) : -1; }, '', e);
      if (!nl) e.push('at least one shape needs a label (the shapes the child taps)');
      if (v.groups != null) {
        if (!Array.isArray(v.groups)) e.push('groups must be a list of {title, from, to}');
        else { var gs = v.groups.slice().sort(function (p, q) { return (p && p.from) - (q && q.from); }), end = -1;
          gs.forEach(function (gr, k) { var w = 'group ' + (k + 1) + ': '; if (!gr || typeof gr.title !== 'string' || !gr.title.trim()) e.push(w + 'a title is needed'); if (!gr || !(gr.from % 1 === 0 && gr.to % 1 === 0 && gr.from >= 0 && gr.from <= gr.to && gr.to < v.shapes.length)) e.push(w + 'from and to must name shapes in the row, from <= to'); else { if (gr.from <= end) e.push(w + 'groups must not overlap'); end = gr.to; } }); }
      }
      return e;
    }
    if (v.outline != null && v.folds != null && Array.isArray(v.cuts) && v.cuts.length) {   // 11 Nov (drafted for the design team): kept folds on the outline form, its lines labelled and tapped (kfold:k, kunfold)
      var Gk = mo5Check(v.outline, v.box, '', []);
      if (!Array.isArray(v.folds) || !v.folds.length || v.folds.length > 3 || v.folds.some(function (c) { return !Array.isArray(c) || c.length !== 4 || c.some(function (x) { return x === null || !isFinite(x); }); })) e.push('folds: 1 to 3 lines [x1, y1, x2, y2], each made on the paper still folded');
      else if (Gk && Gk.polys.length !== 1) e.push('folds: the outline is one sheet (one closed path)');
      else if (Gk) mo5FoldSteps(Gk.polys[0], v.folds).forEach(function (st, k) { if (!st.moving.length || !st.stay.length) e.push('fold ' + (k + 1) + ' does not cross the paper as it lies folded'); });
      if (v.dots != null) e.push('folds with cuts: no dots');
    } else if (v.outline != null && v.folds != null) {   // stage 2 (W-MO05-4): folds kept folded, then opened
      var Gf = mo5Check(v.outline, v.box, '', e); mo5DecorCheck(v.decor, '', e);
      if (!Array.isArray(v.folds) || !v.folds.length || v.folds.length > 3 || v.folds.some(function (c) { return !Array.isArray(c) || c.length !== 4 || c.some(function (x) { return x === null || !isFinite(x); }); })) { e.push('folds: 1 to 3 lines [x1, y1, x2, y2], each made on the paper still folded'); return e; }
      if (v.cuts != null || v.dots != null) e.push('folds is a sheet folded and opened: no cuts, no dots');
      if (Gf) { if (Gf.polys.length !== 1) e.push('folds: the outline is one sheet (one closed path)'); else mo5FoldSteps(Gf.polys[0], v.folds).forEach(function (st, k) { if (!st.moving.length || !st.stay.length) e.push('fold ' + (k + 1) + ' does not cross the paper as it lies folded'); }); }
      if (v.labels != null && (!Array.isArray(v.labels) || v.labels.length !== v.folds.length)) e.push('labels: one per fold');
      return e;
    }
    if (v.outline != null) {   // the question's own outline, any straight cut
      var G = mo5Check(v.outline, v.box, '', e); mo5DecorCheck(v.decor, '', e);
      if (v.dots != null) {
        if (!Array.isArray(v.dots) || v.dots.length < 3 || v.dots.some(function (d) { return !Array.isArray(d) || d.length !== 2 || !isFinite(d[0]) || !isFinite(d[1]); })) { e.push('dots: at least 3, each [x, y]'); return e; }
        /* stage 2 (10 Nov): on (the dots are on one polygon of the outline, W-MO05-1 of M3) and joins (2 to 4 lines, W-MO05-6: answer lists the accepted sets of pairs) */
        var onP = G ? G.polys : null; if (v.on != null) { if (!(v.on % 1 === 0 && v.on >= 0 && G && v.on < G.polys.length)) e.push('on must name one polygon of the outline, 0 to ' + (G ? G.polys.length - 1 : 0)); else onP = [G.polys[v.on]]; }
        if (onP) { var tol = Math.max(3, 0.03 * Math.hypot(G.box[2], G.box[3])); v.dots.forEach(function (d, i) { if (pathNear(onP, d) > tol && !pathIn(onP, d[0], d[1])) e.push('dot ' + i + ' is not on or inside the outline' + (v.on != null ? ' of polygon ' + v.on : '')); }); }   // round 3: a dot may lie inside (the diamond's centre, 795.9 kishore); the line through two dots still runs across the whole shape
        var jn = v.joins == null ? 1 : v.joins; if (!(jn % 1 === 0 && jn >= 1 && jn <= 4)) { e.push('joins must be 1 to 4 (the lines the child draws)'); return e; }
        var isPair = function (p) { return Array.isArray(p) && p.length === 2 && p[0] !== p[1] && [p[0], p[1]].every(function (k) { return k >= 0 && k < v.dots.length && k % 1 === 0; }); }, ps = v.answer, pl5 = [];
        if (jn > 1) { if (!Array.isArray(ps) || !ps.length || ps.some(function (st) { return !Array.isArray(st) || st.length !== jn || !st.every(isPair); })) e.push('with joins ' + jn + ', answer lists the accepted sets, each ' + jn + ' pairs of dots: [[[i, j], [k, l]], ...]'); else ps.forEach(function (st) { pl5 = pl5.concat(st); }); }
        else if (!Array.isArray(ps) || !ps.length || !ps.every(isPair)) e.push('answer must list the accepted pairs of dots, [[i, j], ...], each two different dots'); else pl5 = ps;
        if (onP) pl5.forEach(function (p) { var a = v.dots[p[0]], b = v.dots[p[1]]; if (!pathChord(onP, [a[0], a[1], b[0], b[1]])) e.push('the line through dots ' + p[0] + ' and ' + p[1] + ' does not cross the shape'); });
        /* stage 3 (10 Nov, W-MO05-10): tries, the pairs of dots a step may try (try:d<i>-d<j>; room is kept for each one's fold or turn), and check, how every try lays one part on the other */
        if (v.tries != null) { if (!Array.isArray(v.tries) || !v.tries.length || v.tries.length > 12 || !v.tries.every(isPair)) e.push('tries: 1 to 12 pairs of dots [[i, j], …], the lines a step may try (try:d<i>-d<j>)'); else if (onP) v.tries.forEach(function (p) { var a = v.dots[p[0]], b = v.dots[p[1]]; if (!pathChord(onP, [a[0], a[1], b[0], b[1]])) e.push('tries: the line through dots ' + p[0] + ' and ' + p[1] + ' does not cross the shape'); }); }
        if (v.check != null && CHECKS.concat(['auto']).indexOf(v.check) < 0) e.push("check must be 'fold', 'turn' or 'auto' (how a tried line lays one part on the other; auto: a fold where it matches, else a half-turn where that matches, else the fold)");
        /* open point #12 (16 Nov): layout 'stack' or 'line' lays the shapes out afresh, one size (mo5Stack): it needs the dots on one shape of several */
        if (v.layout != null && (['stack', 'line'].indexOf(v.layout) < 0 || v.on == null || !G || G.polys.length < 2)) e.push("layout: 'stack' (the other shapes above, the one with the dots below) or 'line' (all in one line), every shape one size: with dots, it needs on and an outline of two or more shapes");
        if (G && !e.length && mo5PartsMode(v)) mo5PartsLimits(v, G, (jn > 1 ? ps[0] : [ps[0]]).map(function (p) { var a = v.dots[p[0]], b = v.dots[p[1]], ch = pathChord(onP, [a[0], a[1], b[0], b[1]]); return { pts: [ch.a, ch.b] }; }), e);
        return e;
      }
      var cuts = v.cuts, PMv = mo5PartsMode(v), nMax = PMv ? 16 : 6;   // stage 2: up to 16 cuts, and drawn cuts {pts}, in the parts mode
      if (!Array.isArray(cuts) || cuts.length < 1 || cuts.length > nMax || cuts.some(function (c) { return !mo5IsCut(c); })) { e.push(PMv ? 'one to 16 cuts, each [x1, y1, x2, y2] (a line across the shape) or {pts: [[x, y], ...]} (a cut drawn as it is: 2 to 16 points)' : 'one to six cuts, each [x1, y1, x2, y2] in the outline\'s coordinates'); return e; }
      if (v.check != null && CHECKS.indexOf(v.check) < 0) e.push("check must be 'fold' or 'turn'");
      if (v.checks != null) { if (!Array.isArray(v.checks) || v.checks.length !== cuts.length) e.push('checks: one per cut (' + cuts.length + ')'); else if (v.checks.some(function (c) { return CHECKS.indexOf(c) < 0; })) e.push("checks: each 'fold' or 'turn'"); }
      if (v.marks != null) { if (!Array.isArray(v.marks) || v.marks.some(function (c) { return !isLine(c); })) e.push('marks: each [x1, y1, x2, y2] in the outline\'s coordinates'); }
      if (v.partLabels != null) { if (!Array.isArray(v.partLabels) || v.partLabels.some(function (p) { return !p || !isFinite(p.x) || !isFinite(p.y) || p.text == null || String(p.text) === ''; })) e.push('partLabels: each {x, y, text}'); else if (G) v.partLabels.forEach(function (p, k) { if (!pathIn(G.polys, +p.x, +p.y)) e.push('partLabels: "' + p.text + '" (' + k + ') is outside the shape'); }); }
      if (G) cuts.forEach(function (c, i) { if (Array.isArray(c) ? !pathChord(G.polys, c) : !c.pts.every(function (q) { return q[0] >= G.box[0] - 0.1 * G.box[2] && q[0] <= G.box[0] + 1.1 * G.box[2] && q[1] >= G.box[1] - 0.1 * G.box[3] && q[1] <= G.box[1] + 1.1 * G.box[3]; })) e.push('cut ' + i + (Array.isArray(c) ? ' does not cross the shape' : ' has a point far outside the shape')); });
      if (v.labels != null && (!Array.isArray(v.labels) || v.labels.length !== cuts.length)) e.push('labels: one per cut');
      if (v.layout != null && (v.layout !== 'strip' || v.given)) e.push("layout: 'strip' (a long strip's lines tapped on tabs above and below it) is for lines to tap, not a given cut");
      if (v.given) { if (cuts.length !== 1 && !PMv) e.push('a given cut is exactly one line'); if (PMv ? v.halves != null && typeof v.halves !== 'boolean' : typeof v.halves !== 'boolean') e.push('given: halves must be true or false'); }
      else { var an = [].concat(v.answer == null ? [] : v.answer); if (!an.length || an.some(function (k) { return !(k >= 0 && k < cuts.length && k % 1 === 0); })) e.push('answer must name one of the cuts (an index, or a list of indices)'); }
      if (G && !e.length && PMv) mo5PartsLimits(v, G, v.given ? cuts : [].concat(v.answer).map(function (k) { return cuts[k]; }), e);
      return e;
    }
    if (['square', 'rect', 'circle', 'triangle'].indexOf(v.shape) < 0) e.push('shape must be square, rect, circle or triangle, or give an outline'); if (!v.cuts || !v.cuts.length || v.cuts.length > 4 || v.cuts.some(function (f) { return !(f > 0 && f < 1); })) e.push('one to four cuts, each between 0 and 1 across'); if (!(v.answer >= 0 && v.answer < (v.cuts || []).length)) e.push('answer must name one of the cuts'); return e;
  },
  'MO-06': function (v) {   /* widened 9-10 Nov (stage 2): every value the catalogue's MO-06 entry lists; the scene computes every verdict from them */
    var e = [], isInt = function (x) { return typeof x === 'number' && x % 1 === 0; }, ICONS = ['dot', 'laddoo', 'rasgulla', 'ball', 'marble', 'bead', 'bangle', 'button', 'cookie', 'roti', 'face', 'diya', 'candle', 'kite', 'balloon', 'flower', 'star', 'pot', 'egg', 'mango', 'guava', 'lemon', 'banana', 'shell', 'toffee', 'pencil', 'eraser', 'samosa', 'katli', 'barfi', 'idli', 'bottle', 'sheet', 'soldier', 'chair', 'chocolate'];   // MO6_ICONS in the scene, the same names (W-MO06-7)
    var fr = function (G, T, w) { if (!(G >= 2 && G <= 6 && isInt(G))) e.push(w + 'groups must be 2 to 6'); if (!(T >= 1 && T <= G && isInt(T))) e.push(w + 'take must be 1 to ' + G); };
    /* one collection (the figure, or one frame): its things, look, arrangement, container and still marks */
    function coll(f, w, G, T) {
      var n = f.things, rows = null, R = 0, C = 0, cells = null;
      if (!(n >= 2 && n <= 24 && isInt(n))) e.push(w + 'things must be 2 to 24 (about 20 or fewer can be read at a glance)');
      if (f.icon != null && ICONS.indexOf(f.icon) < 0) e.push(w + 'icon must be one of ' + ICONS.join(', '));
      if (f.noun != null && (typeof f.noun !== 'string' || !f.noun.trim())) e.push(w + 'noun: the thing, in words');
      /* W-MO06-1: the arrangement, its container and the ways it is ringed */
      if (f.layout != null) {
        var lay = f.layout;
        if (!lay || typeof lay !== 'object' || (lay.rows == null) === (lay.grid == null)) e.push(w + 'layout must be {rows: [n, …]} or {grid: [rows, cols]}');
        else if (lay.rows != null) { if (!Array.isArray(lay.rows) || lay.rows.length < 1 || lay.rows.length > 6 || lay.rows.some(function (m) { return !isInt(m) || m < 1 || m > 10; })) e.push(w + 'layout.rows: 1 to 6 rows of 1 to 10 things'); else rows = lay.rows; }
        else if (!Array.isArray(lay.grid) || lay.grid.length !== 2 || !isInt(lay.grid[0]) || !isInt(lay.grid[1]) || lay.grid[0] < 1 || lay.grid[0] > 6 || lay.grid[1] < 1 || lay.grid[1] > 10) e.push(w + 'layout.grid: [rows 1 to 6, cols 1 to 10]');
        else { rows = []; for (var q = 0; q < lay.grid[0]; q++) rows.push(lay.grid[1]); }
        if (rows) { var sum = rows.reduce(function (a, b) { return a + b; }, 0); if (sum !== n) e.push(w + 'the layout holds ' + sum + ' things, not ' + n); R = rows.length; C = Math.max.apply(null, rows); cells = []; rows.forEach(function (m, i) { for (var j = 0; j < m; j++) cells.push([i, j]); }); }
      }
      if (f.container != null && ['box', 'tray', 'card', 'crate', 'ring'].indexOf(f.container) < 0) e.push(w + 'container must be box, tray, card, crate or ring');
      if ((f.container != null || f.label != null || f.parted != null || f.ring != null) && f.layout == null) e.push(w + 'container, label, parted and ring need a layout');
      if (f.label != null && (typeof f.label !== 'string' || !f.label.trim() || f.label.length > 24)) e.push(w + 'label: a short printed label, 24 characters or fewer (numbers and the noun)');
      if (f.parted != null) { if (['rows', 'cols', 'both'].indexOf(f.parted) < 0) e.push(w + "parted must be 'rows', 'cols' or 'both'"); if (!f.container || !(f.layout && f.layout.grid)) e.push(w + 'parted draws lines inside a container on a grid layout'); }
      var blockOk = function (b) { return Array.isArray(b) && b.length === 4 && b.every(isInt) && b[0] >= 0 && b[1] >= 0 && b[0] <= b[2] && b[1] <= b[3] && b[2] < R && b[3] < C; };
      var inB = function (q, b) { return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3]; };
      if (f.ring != null && cells) {
        var ways = typeof f.ring === 'string' ? [f.ring] : Array.isArray(f.ring) && f.ring.length && Array.isArray(f.ring[0]) && typeof f.ring[0][0] === 'number' ? [f.ring] : f.ring, seenW = {}, mainOk = false;
        if (!Array.isArray(ways) || !ways.length || ways.length > 3) e.push(w + "ring: 'rows', 'cols', a list of blocks [[r0, c0, r1, c1], …], or a list of up to 3 of those");
        else ways.forEach(function (wy) { var nm = typeof wy === 'string' ? wy : 'blocks', grs;
          if (seenW[nm]) e.push(w + 'ring: ' + nm + ' is given twice'); seenW[nm] = 1;
          if (typeof wy === 'string') { if (['rows', 'cols'].indexOf(wy) < 0) { e.push(w + "ring: a way is 'rows', 'cols' or a list of blocks"); return; } grs = []; var m = wy === 'rows' ? R : C; for (var a = 0; a < m; a++) grs.push(cells.filter(function (q) { return q[wy === 'rows' ? 0 : 1] === a; }).length); }
          else { if (!Array.isArray(wy) || !wy.length || wy.some(function (b) { return !blockOk(b); })) { e.push(w + 'ring blocks: each [r0, c0, r1, c1] inside the ' + R + ' by ' + C + ' layout, r0 <= r1, c0 <= c1'); return; }
            if (cells.some(function (q) { return wy.filter(function (b) { return inB(q, b); }).length > 1; })) e.push(w + 'ring blocks must not overlap');
            grs = wy.map(function (b) { return cells.filter(function (q) { return inB(q, b); }).length; }); if (grs.some(function (z) { return !z; })) e.push(w + 'ring: a block holds no things'); }
          if (grs.length === G && grs.every(function (z) { return z === grs[0]; })) mainOk = true; });
        if (Array.isArray(ways) && ways.length && !mainOk) e.push(w + 'ring: no way makes ' + G + ' equal groups, so take has no group to shade (the question\'s groups)');
      }
      /* W-MO06-2: printed holders: sizes side by side, or blocks of the layout's cells */
      if (f.given != null) {
        if (!Array.isArray(f.given) || !f.given.length || f.given.length > 12) e.push(w + 'given: 1 to 12 printed groups');
        else if (!Array.isArray(f.given[0])) {
          if (f.given.some(function (z) { return !isInt(z) || z < 1 || z > 12; })) e.push(w + 'given: each printed group holds 1 to 12 things');
          else { var gs = f.given.reduce(function (a, b) { return a + b; }, 0); if (gs !== n) e.push(w + 'the printed groups hold ' + gs + ' things, not ' + n); }
          if (f.layout != null) e.push(w + 'given sizes lay out their own holders side by side: no layout (for holders on an arrangement give blocks [[r0, c0, r1, c1], …])');
        } else if (!cells) e.push(w + 'given blocks need a layout');
        else { if (f.given.some(function (b) { return !blockOk(b); })) e.push(w + 'given blocks: each [r0, c0, r1, c1] inside the ' + R + ' by ' + C + ' layout');
          else if (cells.some(function (q) { return f.given.filter(function (b) { return inB(q, b); }).length > 1; })) e.push(w + 'given blocks must not overlap'); }
      }
      if (f.holder != null) { if (['packet', 'basket', 'plate', 'box', 'tray', 'pair', 'ring', 'none'].indexOf(f.holder) < 0) e.push(w + 'holder must be packet, basket, plate, box, tray, pair, ring or none'); if (f.given == null) e.push(w + 'holder goes with given'); }
      if (f.labels != null) { if (!Array.isArray(f.given) || !Array.isArray(f.labels) || f.labels.length !== f.given.length) e.push(w + 'labels: one per printed group'); else { var sl = {}; f.labels.forEach(function (l) { l = String(l); if (!/^\S{1,3}$/.test(l) || !/\D/.test(l)) e.push(w + 'labels: 1 to 3 characters, not only digits (' + l + ')'); else if (sl[l]) e.push(w + 'labels: ' + l + ' is used twice'); sl[l] = 1; }); } }
      /* W-MO06-4: dots on the arrangement's gaps (cell units) and the lines that join them */
      if (f.dots != null || f.answer != null || f.join != null) {
        if (!cells) e.push(w + 'dots need a layout');
        else if (!Array.isArray(f.dots) || f.dots.length < 2 || f.dots.length > 16 || f.dots.some(function (d) { return !Array.isArray(d) || d.length !== 2 || !(d[0] >= 0 && d[0] <= C && d[1] >= 0 && d[1] <= R); })) e.push(w + 'dots: 2 to 16, each [x, y] in cell units (x 0 to ' + C + ', y 0 to ' + R + ': a whole number is a gap or an edge, a half a column\'s or a row\'s middle)');
        else if (!Array.isArray(f.answer) || f.answer.length < 1 || f.answer.length > 6 || f.answer.some(function (p) { return !Array.isArray(p) || p.length !== 2 || p[0] === p[1] || !(isInt(p[0]) && isInt(p[1]) && p[0] >= 0 && p[1] >= 0 && p[0] < f.dots.length && p[1] < f.dots.length); })) e.push(w + 'answer: 1 to 6 lines, each [i, j], two different dots');
        if (f.join != null && f.join !== true) e.push(w + 'join must be true');
      }
      /* W-MO06-5: still marks (a picture to judge) */
      var idxOk = function (a) { return Array.isArray(a) && a.length >= 1 && a.every(function (i) { return isInt(i) && i >= 0 && i < n; }) && a.every(function (i, k) { return a.indexOf(i) === k; }); };
      if (f.shaded != null && !idxOk(f.shaded)) e.push(w + 'shaded: the things shaded, by index (0 to ' + (n - 1) + '), each once');
      if (f.half != null && typeof f.half !== 'boolean') e.push(w + 'half must be true or false (the left half of every thing shaded)');
      if (f.half && f.shaded != null) e.push(w + 'half and shaded do not go together');
      if (f.ringed != null && f.ringed !== 'all' && !idxOk(f.ringed)) e.push(w + "ringed: 'all', or the things one printed ring goes round, by index");
      return cells;
    }
    if (v.frames != null) {   // W-MO06-5: a row of 1 to 4 frames A-D
      if (!Array.isArray(v.frames) || v.frames.length < 1 || v.frames.length > 4) { e.push('frames: 1 to 4 pictures'); return e; }
      var own = v.frames.every(function (f) { return f && f.groups != null; });
      if (!own || v.groups != null || v.take != null) fr(v.groups, v.take, '');
      if (v.want != null && ['part', 'whole'].indexOf(v.want) < 0) e.push("want must be 'part' (the default: the picture that shows take/groups) or 'whole' (the picture that rings the whole)");
      if (v.icon != null && ICONS.indexOf(v.icon) < 0) e.push('icon must be one of ' + ICONS.join(', '));
      var seenL = {};
      v.frames.forEach(function (f, i) { var w = 'frame ' + (i + 1) + ': '; f = f || {};
        if (f.label == null || !/^[A-Z]$/.test(String(f.label))) e.push(w + 'label: one capital letter (A to D, P to R …)'); else if (seenL[f.label]) e.push(w + 'the label ' + f.label + ' is used twice'); else seenL[f.label] = 1;
        if (f.groups != null || f.take != null) { fr(f.groups, f.take, w); if (f.things % f.groups) e.push(w + 'the things must share equally into its groups'); }
        var fc = {}; for (var kk in f) if (kk !== 'label') fc[kk] = f[kk]; var cells = coll(fc, w, f.groups, f.take);   // a frame's label is its letter
        if (f.groups != null && !f.ring && cells) { var rs = f.layout.grid ? f.layout.grid : [f.layout.rows.length, Math.max.apply(null, f.layout.rows)]; if (rs[0] !== f.groups && rs[1] !== f.groups) e.push(w + 'its own groups need ring (its rows or columns do not make ' + f.groups + ')'); }
        if (f.groups != null && !cells) e.push(w + 'a frame with its own groups needs a layout'); });
      return e;
    }
    fr(v.groups, v.take, ''); if (v.spare != null && (v.spare !== true || v.layout || Array.isArray(v.given))) e.push('spare: true, on scattered things only (the Playground: what will not share equally is left over)'); if (v.groups >= 2 && v.things % v.groups && !v.spare) e.push('the things must share equally into the groups'); else if (Math.floor(v.things / v.groups) > 8) e.push('at most 8 things in a group (a group of 6 to 8 is dealt into two short columns)');
    if (v.want != null) e.push('want goes with frames');
    coll(v, '', v.groups, v.take);
    return e;
  },
  'MO-08': function (v) { var e = [];   /* 10 Nov, stage 2: counted landings (W-MO08-1) and candidate wholes (W-MO08-3) */
    function pc(p, w) { if (!(Array.isArray(p) && p[0] === 1 && p[1] % 1 === 0 && p[1] >= 2 && p[1] <= 12)) e.push(w + 'the piece must be 1/2 to 1/12'); }
    if (Array.isArray(v.candidates)) { if (typeof mo8TryCheck === 'function') mo8TryCheck(v, e); return e; }
    if (v.tray != null) { if (typeof mo8TrayCheck === 'function') mo8TrayCheck(v, e); return e; }   /* round 2: fill, tray mode */
    if (v.heaps != null) { if (!Array.isArray(v.heaps) || v.heaps.length < 1 || v.heaps.length > 6) e.push('heaps: 1 to 6 heaps [{label?, pieces: [d, ...]}]'); else { var hs = {}; v.heaps.forEach(function (h, i) { var w = 'heap ' + i + ': '; if (!h || !Array.isArray(h.pieces) || h.pieces.length < 1 || h.pieces.length > 12 || !h.pieces.every(function (d) { return d % 1 === 0 && d >= 2 && d <= 12; })) e.push(w + 'pieces: 1 to 12 pieces, each the bottom number of its fraction (2 to 12)'); if (h && h.label != null && String(h.label) !== '') { if (hs[h.label] || /[.#]/.test(String(h.label))) e.push(w + 'its own label, without . or #'); hs[h.label] = 1; } else if (v.heaps.length > 1) e.push(w + 'with two or more heaps each has a label'); }); }
      if (v.whole != null && ['bar', 'circle'].indexOf(v.whole) < 0) e.push('whole must be bar or circle'); if (v.material != null && ['paper', 'pizza', 'chocolate'].indexOf(v.material) < 0) e.push('material must be paper, pizza or chocolate'); return e; }
    var rows = Array.isArray(v.rows) ? v.rows : null, looks = ['bar', 'strip', 'ribbon', 'pencil', 'stick', 'rope'];
    if (v.rows != null && (!rows || rows.length < 1 || rows.length > 3)) e.push('rows: 1 to 3 rows [{piece, copies, label?, caption?, look?}]');
    (rows || [{ piece: v.piece, copies: v.copies }]).forEach(function (r, i) { var w = rows ? 'row ' + i + ': ' : ''; r = r || {}; pc(r.piece, w); var d = r.piece && r.piece[1]; if (!(r.copies % 1 === 0 && r.copies >= 1 && r.copies <= 12)) e.push(w + 'copies must be 1 to 12'); else if (d && r.copies > 2 * d) e.push(w + 'at most twice the whole (' + 2 * d + ' copies)'); if (r.look != null && looks.indexOf(r.look) < 0) e.push(w + 'look must be ' + looks.join(', ')); });
    if (v.label != null && ['count', 'fraction'].indexOf(v.label) < 0) e.push('label must be count or fraction');
    if (v.whole_name != null && !(typeof v.whole_name === 'string' && v.whole_name.length >= 2 && v.whole_name.length <= 30 && !Array.isArray(v.rows))) e.push('whole_name: the whole\'s name, 2 to 30 letters, on one row');
    if (v.laid != null && !(v.laid % 1 === 0 && v.laid >= 1 && v.laid <= (v.copies || 1))) e.push('laid must be 1 to copies (the piece alone is 1)');
    if (v.dir != null && ['right', 'up'].indexOf(v.dir) < 0) e.push('dir must be right or up'); if (v.dir === 'up' && rows && rows.length > 1) e.push('rows are laid right');
    if (v.look != null && looks.indexOf(v.look) < 0) e.push('look must be ' + looks.join(', '));
    if (v.whole_ref != null && v.whole_ref !== true && v.whole_ref !== false && !(typeof v.whole_ref === 'object' && (v.whole_ref.look == null || looks.indexOf(v.whole_ref.look) >= 0))) e.push('whole_ref must be true or {caption?, look?}');
    if (v.ends_right != null) { var labs8 = (Array.isArray(v.ends) ? v.ends : []).map(function (x) { return x && String(x.label); });   /* stage 3 (p91s2-2): which pairs of dots mark the whole */
      if (!Array.isArray(v.ends)) e.push('ends_right needs ends'); else if (v.ends_right !== 'start' && v.ends_right !== 'any' && !(Array.isArray(v.ends_right) && v.ends_right.length && v.ends_right.every(function (p) { return Array.isArray(p) && p.length === 2 && p[0] !== p[1] && labs8.indexOf(String(p[0])) >= 0 && labs8.indexOf(String(p[1])) >= 0; }))) e.push("ends_right must be 'start', 'any' or a list of [label, label] pairs of the dots");
      else if (!mo8EndPairs(v).length) e.push('ends_right: no two dots are the whole apart (d piece lengths)'); }
    if (v.end_labels != null && typeof v.end_labels !== 'boolean') e.push('end_labels must be true or false');
    if (v.slide_max != null && !(v.slide_max % 1 === 0 && v.slide_max >= 2 && v.slide_max <= 12)) e.push('slide_max must be a whole number 2 to 12 (the most copies the slider lays)');
    if (v.ends != null) { if (!Array.isArray(v.ends) || v.ends.length < 2 || v.ends.length > 6) e.push('ends: 2 to 6 dots [{label, at}]'); else { var seen = {}; v.ends.forEach(function (x, i) { if (!x || x.label == null || String(x.label) === '' || seen[x.label]) e.push('end ' + i + ': its own label'); else seen[x.label] = 1; if (!(x && +x.at >= 0 && +x.at <= 24)) e.push('end ' + i + ': at is 0 to 24 piece lengths'); }); } }
    return e; },
  'MO-09': function (v) { var e = [];   /* 10 Nov, stage 2 (W-MO-09-1/2/3): the cut form keeps its old limits; the fold form: bottom 2 to 12, before + folds up to 4, up to 48 parts, dir, sheet, two sheets */
    function fr(s, b, all) { return Array.isArray(s) && s[1] % 1 === 0 && s[1] >= 2 && s[1] <= b && s[0] % 1 === 0 && s[0] >= 1 && (s[0] < s[1] || (all && s[0] === s[1])); }   /* round 2: the fold form may start t/t, coloured all over */
    if (v.cutAgain) { var s = v.start; if (!fr(s, 6)) e.push('start must be a fraction like 1/3 (bottom 2 to 6)'); if (s && s[1] * v.cutAgain > 16) e.push('more than 16 parts cannot be numbered at a glance'); return e; }
    var multi = v.sheets != null, specs = multi ? (Array.isArray(v.sheets) ? v.sheets : []) : [{ start: v.start }], k = v.folds, b0 = v.before || 0;
    if (multi && (specs.length !== 2 || v.start != null)) e.push('sheets: exactly 2 sheets [{start, label}], and no start of its own');
    specs.forEach(function (sp, i) { if (!sp || !fr(sp.start, 12, true)) e.push((multi ? 'sheet ' + (i + 1) + ': ' : '') + 'start must be a fraction like 1/3 (bottom 2 to 12, top 1 to bottom; top = bottom: coloured all over)'); });
    if (v.chain != null && typeof v.chain !== 'boolean') e.push('chain must be true or false');
    if (v.shade != null) { var pz = specs[0] && fr(specs[0].start, 12, true) && b0 + k >= 0 ? (function () { var c = specs[0].start[1], r = 1; for (var i = 1; i <= b0 + (k || 0); i++) { if ((v.dir === 'across') || (v.dir === 'alternate' && i % 2)) r *= 2; else c *= 2; } return c * r; })() : 0;
      if (multi) e.push('shade: one sheet only'); else if (!Array.isArray(v.shade) || v.shade.some(function (c, i) { return !(c % 1 === 0 && c >= 0 && c < pz) || v.shade.indexOf(c) !== i; })) e.push('shade: the coloured cells of the paper once every fold is made, each once, 0 to ' + (pz - 1) + ' (row by row, left to right)'); }
    if (multi) { var labs = specs.map(function (sp) { return sp && sp.label != null ? String(sp.label) : ''; }); if (labs.some(function (l) { return !/^[A-Za-z][A-Za-z]?$/.test(l); }) || labs[0] === labs[1]) e.push('each sheet has its own label, one or two letters (R, N)'); if (v.sheet && v.sheet !== 'strip') e.push('two sheets are strips'); }
    if (!(k % 1 === 0 && k >= (b0 >= 1 ? 0 : 1) && k <= 4)) e.push('folds must be 1 to 4 (0 only when before is 1 or more: the fold is shown made)');
    if (v.named != null && !(v.named % 1 === 0 && v.named >= 0 && v.named <= b0)) e.push('named: how many of the before names stand at open, 0 to before');
    if (!(b0 % 1 === 0 && b0 >= 0 && b0 <= 3)) e.push('before must be 0 to 3 (folds already made at open)');
    if (b0 + (k || 0) > 4) e.push('before and folds together are at most 4 folds');
    if (v.dir != null && ['along', 'across', 'alternate'].indexOf(v.dir) < 0) e.push('dir must be along, across or alternate');
    if (v.sheet != null && ['strip', 'card', 'square'].indexOf(v.sheet) < 0) e.push('sheet must be strip, card or square');
    specs.forEach(function (sp) { if (sp && fr(sp.start, 12, true) && sp.start[1] * Math.pow(2, b0 + (k || 0)) > 48) e.push('more than 48 parts cannot be seen: ' + sp.start[1] + ' parts folded ' + (b0 + k) + ' times make ' + sp.start[1] * Math.pow(2, b0 + k)); });
    return e; }
};
/* The shape geometry MO-05 needs, as plain functions (qsandbox/form_gen/vm_check.mjs evaluates this block from `var LIMITS` to `var PRESETS` on its own, so the limits and the scenes share
   them): an SVG path read into absolute segments (M L H V C S Q T A Z, absolute or relative); the same path moved by a uniform scale and a shift (arcs scale their radii and end points);
   flattened into polygons; a point inside it (nonzero, as SVG fills); a line's chord across it; the areas on either side of a line; its centre. */
function pathParse(d) {
  var tk = String(d == null ? '' : d).match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g) || [], i = 0, out = [], cmd = null, x = 0, y = 0, sx = 0, sy = 0, pc = null, pq = null;
  function isC(t) { return /^[A-Za-z]$/.test(t); }
  function n() { var t = tk[i++]; if (t == null || isC(t)) throw new Error('the outline is missing a number'); return +t; }
  function flag() { var t = tk[i]; if (t == null || isC(t) || !/^[01]/.test(t)) throw new Error('an arc flag must be 0 or 1'); if (t.length > 1) tk[i] = t.slice(1); else i++; return +t.charAt(0); }
  if (!tk.length || !/^[Mm]$/.test(tk[0])) throw new Error('the outline must start with M');
  while (i < tk.length) {
    if (isC(tk[i])) { cmd = tk[i++]; if (cmd === 'Z' || cmd === 'z') { out.push({ c: 'Z' }); x = sx; y = sy; pc = pq = null; continue; } }
    else if (!cmd || cmd === 'Z' || cmd === 'z') throw new Error('the outline has a number with no command');
    var C = cmd.toUpperCase(), ox = cmd !== C ? x : 0, oy = cmd !== C ? y : 0, x1, y1, x2, y2;
    if (C === 'M') { x = ox + n(); y = oy + n(); sx = x; sy = y; out.push({ c: 'M', a: [x, y] }); cmd = cmd === 'm' ? 'l' : 'L'; pc = pq = null; }
    else if (C === 'L') { x = ox + n(); y = oy + n(); out.push({ c: 'L', a: [x, y] }); pc = pq = null; }
    else if (C === 'H') { x = ox + n(); out.push({ c: 'L', a: [x, y] }); pc = pq = null; }
    else if (C === 'V') { y = oy + n(); out.push({ c: 'L', a: [x, y] }); pc = pq = null; }
    else if (C === 'C' || C === 'S') { if (C === 'C') { x1 = ox + n(); y1 = oy + n(); } else { x1 = pc ? 2 * x - pc[0] : x; y1 = pc ? 2 * y - pc[1] : y; } x2 = ox + n(); y2 = oy + n(); x = ox + n(); y = oy + n(); out.push({ c: 'C', a: [x1, y1, x2, y2, x, y] }); pc = [x2, y2]; pq = null; }
    else if (C === 'Q' || C === 'T') { if (C === 'Q') { x1 = ox + n(); y1 = oy + n(); } else { x1 = pq ? 2 * x - pq[0] : x; y1 = pq ? 2 * y - pq[1] : y; } x = ox + n(); y = oy + n(); out.push({ c: 'Q', a: [x1, y1, x, y] }); pq = [x1, y1]; pc = null; }
    else if (C === 'A') { var rx = Math.abs(n()), ry = Math.abs(n()), rot = n(), fa = flag(), fs = flag(); x = ox + n(); y = oy + n(); out.push({ c: 'A', a: [rx, ry, rot, fa, fs, x, y] }); pc = pq = null; }
    else throw new Error('the outline has an unknown command ' + cmd);
    if (out.length && out[out.length - 1].a && out[out.length - 1].a.some(function (k) { return !isFinite(k); })) throw new Error('the outline has a number that is not finite');
  }
  return out;
}
function pathMap(segs, s, tx, ty) {
  function f(v) { return String(Math.round(v * 100) / 100); }
  function pt(a, k) { return f(a[k] * s + tx) + ' ' + f(a[k + 1] * s + ty); }
  return segs.map(function (g) { var a = g.a;
    if (g.c === 'Z') return 'Z'; if (g.c === 'M' || g.c === 'L') return g.c + pt(a, 0); if (g.c === 'C') return 'C' + pt(a, 0) + ' ' + pt(a, 2) + ' ' + pt(a, 4); if (g.c === 'Q') return 'Q' + pt(a, 0) + ' ' + pt(a, 2);
    return 'A' + f(a[0] * s) + ' ' + f(a[1] * s) + ' ' + f(a[2]) + ' ' + a[3] + ' ' + a[4] + ' ' + pt(a, 5); }).join('');
}
function pathArc(x1, y1, a) {   // an arc's points (SVG's end-point to centre conversion)
  var rx = a[0], ry = a[1], ph = a[2] * Math.PI / 180, fa = a[3], fs = a[4], x2 = a[5], y2 = a[6], out = [], c = Math.cos(ph), s = Math.sin(ph), dx = (x1 - x2) / 2, dy = (y1 - y2) / 2;
  if (!rx || !ry || (!dx && !dy)) return [[x2, y2]];
  var xp = c * dx + s * dy, yp = -s * dx + c * dy, lam = xp * xp / (rx * rx) + yp * yp / (ry * ry); if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
  var num = rx * rx * ry * ry - rx * rx * yp * yp - ry * ry * xp * xp, den = rx * rx * yp * yp + ry * ry * xp * xp, k = Math.sqrt(Math.max(0, num / den)) * (fa === fs ? -1 : 1);
  var cxp = k * rx * yp / ry, cyp = -k * ry * xp / rx, cx = c * cxp - s * cyp + (x1 + x2) / 2, cy = s * cxp + c * cyp + (y1 + y2) / 2;
  function ang(ux, uy, vx, vy) { return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); }
  var t1 = ang(1, 0, (xp - cxp) / rx, (yp - cyp) / ry), dt = ang((xp - cxp) / rx, (yp - cyp) / ry, (-xp - cxp) / rx, (-yp - cyp) / ry);
  if (!fs && dt > 0) dt -= 2 * Math.PI; else if (fs && dt < 0) dt += 2 * Math.PI;
  for (var N = Math.max(4, Math.ceil(Math.abs(dt) / (Math.PI / 24))), j = 1; j <= N; j++) { var t = t1 + dt * j / N; out.push([cx + rx * Math.cos(t) * c - ry * Math.sin(t) * s, cy + rx * Math.cos(t) * s + ry * Math.sin(t) * c]); }
  return out;
}
function pathPolys(segs) {
  var polys = [], cur = null, x = 0, y = 0;
  segs.forEach(function (g) { var a = g.a, k;
    if (g.c === 'M') { cur = [[a[0], a[1]]]; polys.push(cur); x = a[0]; y = a[1]; return; }
    if (g.c === 'Z') { if (cur) { x = cur[0][0]; y = cur[0][1]; } cur = null; return; }
    if (!cur) { cur = [[x, y]]; polys.push(cur); }
    if (g.c === 'L') cur.push([a[0], a[1]]);
    else if (g.c === 'C') for (k = 1; k <= 16; k++) { var t = k / 16, m = 1 - t; cur.push([m * m * m * x + 3 * m * m * t * a[0] + 3 * m * t * t * a[2] + t * t * t * a[4], m * m * m * y + 3 * m * m * t * a[1] + 3 * m * t * t * a[3] + t * t * t * a[5]]); }
    else if (g.c === 'Q') for (k = 1; k <= 12; k++) { var q = k / 12, r = 1 - q; cur.push([r * r * x + 2 * r * q * a[0] + q * q * a[2], r * r * y + 2 * r * q * a[1] + q * q * a[3]]); }
    else if (g.c === 'A') pathArc(x, y, a).forEach(function (p) { cur.push(p); });
    var last = cur[cur.length - 1]; x = last[0]; y = last[1]; });
  return polys.filter(function (p) { return p.length >= 3; });
}
function pathBox(polys) { var b = [Infinity, Infinity, -Infinity, -Infinity]; polys.forEach(function (p) { p.forEach(function (q) { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); }); return b; }
function pathIn(polys, x, y) {
  var w = 0; polys.forEach(function (p) { for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n], cr = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]); if (a[1] <= y) { if (b[1] > y && cr > 0) w++; } else if (b[1] <= y && cr < 0) w--; } });
  return w !== 0;
}
function pathNear(polys, q) { var best = Infinity; polys.forEach(function (p) { for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / l)) : 0; best = Math.min(best, Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy)); } }); return best; }
/* the line through [x1, y1, x2, y2], extended: where it enters and leaves the shape (a, b), its direction u and its normal n (pointing right, or down when the line is level); null when it misses */
function pathChord(polys, L) {
  var dx = L[2] - L[0], dy = L[3] - L[1], len = Math.hypot(dx, dy); if (!(len > 0)) return null;
  var u = [dx / len, dy / len], ts = [];
  polys.forEach(function (p) { for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], den = u[0] * ey - u[1] * ex; if (Math.abs(den) < 1e-12) continue;
    var wx = a[0] - L[0], wy = a[1] - L[1], t = (wx * ey - wy * ex) / den, w = (wx * u[1] - wy * u[0]) / den; if (w >= -1e-9 && w < 1 - 1e-9) ts.push(t); } });   /* 11 Nov: a cut ending exactly on a corner of the outline (a circle's rim point) could fall just outside both edges by rounding, and was refused from that end; the window shifted by 1e-9 gives each corner to exactly one edge */
  ts.sort(function (p, q) { return p - q; }); if (ts.length < 2 || ts[ts.length - 1] - ts[0] < 1e-6) return null;
  var inside = false; for (var k = 0; k < ts.length - 1 && !inside; k++) { var tm = (ts[k] + ts[k + 1]) / 2; if (ts[k + 1] - ts[k] > 1e-6 && pathIn(polys, L[0] + tm * u[0], L[1] + tm * u[1])) inside = true; }
  if (!inside) return null;
  var nn = [-u[1], u[0]]; if (nn[0] < -1e-9 || (Math.abs(nn[0]) <= 1e-9 && nn[1] < 0)) nn = [-nn[0], -nn[1]];
  var t0 = ts[0], t1 = ts[ts.length - 1];
  return { a: [L[0] + t0 * u[0], L[1] + t0 * u[1]], b: [L[0] + t1 * u[0], L[1] + t1 * u[1]], u: u, n: nn };
}
function pathSides(polys, box, ch) {   // the shape's area on the normal's side (pos) and the other (neg), counted on a grid
  var N = 72, pos = 0, neg = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = box[0] + (i + 0.5) * box[2] / N, y = box[1] + (j + 0.5) * box[3] / N; if (!pathIn(polys, x, y)) continue; var d = (x - ch.a[0]) * ch.n[0] + (y - ch.a[1]) * ch.n[1]; if (d > 0) pos++; else if (d < 0) neg++; }
  return { pos: pos, neg: neg };
}
function pathCentre(polys) {   // the middle of the shape's area, or the inside point nearest it (a crescent's middle is outside)
  var b = pathBox(polys), N = 40, sx = 0, sy = 0, c = 0, ins = [];
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N; if (pathIn(polys, x, y)) { sx += x; sy += y; c++; ins.push([x, y]); } }
  if (!c) return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; var m = [sx / c, sy / c]; if (pathIn(polys, m[0], m[1])) return m;
  return ins.reduce(function (best, q) { return Math.hypot(q[0] - m[0], q[1] - m[1]) < Math.hypot(best[0] - m[0], best[1] - m[1]) ? q : best; }, ins[0]);
}
/* an outline the limits can read: it parses, it has an area, its box (when given) is [x, y, w, h] */
function mo5Check(outline, box, w, e) {
  if (typeof outline !== 'string' || !outline.trim()) { e.push(w + 'outline must be an SVG path (d)'); return null; }
  var G; try { var segs = pathParse(outline), polys = pathPolys(segs), bb = pathBox(polys); if (!polys.length || !(bb[2] - bb[0] > 0) || !(bb[3] - bb[1] > 0)) throw new Error('the outline encloses no area'); G = { polys: polys, box: [bb[0], bb[1], bb[2] - bb[0], bb[3] - bb[1]] }; }
  catch (x) { e.push(w + 'the outline cannot be read: ' + x.message); return null; }
  if (box != null) { if (!Array.isArray(box) || box.length !== 4 || box.some(function (k) { return !isFinite(k); }) || !(box[2] > 0 && box[3] > 0)) e.push(w + 'box must be [x, y, w, h]'); else G.box = box.map(Number); }
  return G;
}
/* decor (9 Nov, stage 1): [{d, role, line?}] in the shape's own coordinates; not cut, not judged. Its box (every point and control point: generous) and its check. */
var MO5_DECOR_ROLES = ['ink', 'body', 'muted', 'line', 'surface2', 'emphasis', 'teal', 'gold'];
function segShift(segs, dx, dy) { if (!dx && !dy) return segs; return segs.map(function (g) { if (!g.a) return g; var a = g.a.slice(); if (g.c === 'A') { a[5] += dx; a[6] += dy; } else for (var k = 0; k + 1 < a.length; k += 2) { a[k] += dx; a[k + 1] += dy; } return { c: g.c, a: a }; }); }
function segBox(segs) { var b = [Infinity, Infinity, -Infinity, -Infinity]; segs.forEach(function (g) { if (!g.a) return; var a = g.c === 'A' ? [g.a[5], g.a[6]] : g.a; for (var k = 0; k + 1 < a.length; k += 2) b = [Math.min(b[0], a[k]), Math.min(b[1], a[k + 1]), Math.max(b[2], a[k]), Math.max(b[3], a[k + 1])]; }); return b; }
function mo5DecorSegs(list, dx, dy) { return (Array.isArray(list) ? list : []).map(function (dc) { return { segs: segShift(pathParse(dc.d), dx || 0, dy || 0), role: dc.role || 'ink', line: !!dc.line }; }); }
function mo5DecorCheck(list, w, e) {
  if (list == null) return; if (!Array.isArray(list) || list.length > 16) { e.push(w + 'decor: a list of at most 16 paths, each {d, role, line?}'); return; }
  list.forEach(function (dc, k) { var x = w + 'decor ' + k + ': '; if (!dc || typeof dc.d !== 'string') { e.push(x + 'd must be an SVG path'); return; }
    try { var sg = pathParse(dc.d); if (!(segBox(sg)[2] > -Infinity)) throw new Error('it has no points'); } catch (er) { e.push(x + 'the path cannot be read: ' + er.message); }
    if (dc.role != null && MO5_DECOR_ROLES.indexOf(dc.role) < 0) e.push(x + 'role must be one of ' + MO5_DECOR_ROLES.join(', ') + ' (kit roles: never right green or wrong red)');
    if (dc.line != null && typeof dc.line !== 'boolean') e.push(x + 'line must be true or false'); });
}
/* pieces (9 Nov, stage 1): loose pieces, each its own outline, laid one on another. The geometry the scene and the limits share: a polygon's centroid; where a lay puts the moving
   piece (turned over about a line first if flip, then turned by an angle about its own centre and slid so its centre lands on the other's centre, or on `to`); how much of the two is
   left uncovered after it (the cells in one piece and not the other, over the cells in either, counted on a grid). Under 3% is "covers exactly", the fold check's tolerance. */
function polyCentroid(polys) {
  var A = 0, cx = 0, cy = 0; polys.forEach(function (p) { for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n], cr = a[0] * b[1] - b[0] * a[1]; A += cr; cx += (a[0] + b[0]) * cr; cy += (a[1] + b[1]) * cr; } });
  return Math.abs(A) < 1e-9 ? pathCentre(polys) : [cx / (3 * A), cy / (3 * A)];
}
function mo5PieceGeo(pc) { var at = Array.isArray(pc.at) ? pc.at : [0, 0], segs = segShift(pathParse(pc.outline), +at[0] || 0, +at[1] || 0), polys = pathPolys(segs); return { segs: segs, polys: polys, bb: pathBox(polys), decor: mo5DecorSegs(pc.decor, +at[0] || 0, +at[1] || 0) }; }
function mo5Ref(v, r) { var ps = v.pieces || [], s = String(r); if (s.charAt(0) === '#') { var i = +s.slice(1); return i % 1 === 0 && i >= 0 && i < ps.length ? i : -1; } for (var k = 0; k < ps.length; k++) if (ps[k] && ps[k].label != null && String(ps[k].label) === s) return k; return -1; }
function mo5GroupOf(v, i) { var gs = v.groups || []; for (var k = 0; k < gs.length; k++) if ((gs[k].pieces || []).indexOf(i) >= 0) return k; return -1; }
/* a lay's script id: its own id, else the moving piece's label, else the label of the moving piece's group, else #k (the k-th lay) */
function mo5LayIds(v) { return (v.lays || []).map(function (l, k) { if (l && l.id != null) return String(l.id); if (l && Array.isArray(l.move)) { var g0 = mo5GroupOf(v, mo5Ref(v, l.move[0])); return g0 >= 0 && v.groups[g0].label != null && String(v.groups[g0].label) !== '' ? String(v.groups[g0].label) : '#' + k; } var mi = mo5Ref(v, l && l.move), p = (v.pieces || [])[mi], gi = mi >= 0 ? mo5GroupOf(v, mi) : -1; return p && p.label != null && String(p.label) !== '' ? String(p.label) : gi >= 0 && v.groups[gi].label != null ? String(v.groups[gi].label) : '#' + k; }); }
function mo5LayGeo(Pm, Pt, l, mp) {   // mp maps a point of the values' frame into the drawing's (identity when omitted): the flip line and `to` are given in the frame
  mp = mp || function (q) { return q; }; var cm = polyCentroid(Pm), ct = polyCentroid(Pt), A = [1, 0, 0, 1], b = [0, 0], axis = null;
  if (l.flip) { var f = Array.isArray(l.flip) ? [mp([l.flip[0], l.flip[1]]), mp([l.flip[2], l.flip[3]])] : [[cm[0], cm[1] - 1], [cm[0], cm[1] + 1]], ux = f[1][0] - f[0][0], uy = f[1][1] - f[0][1], L = Math.hypot(ux, uy); ux /= L; uy /= L;
    A = [ux * ux - uy * uy, 2 * ux * uy, 2 * ux * uy, uy * uy - ux * ux]; b = [f[0][0] - (A[0] * f[0][0] + A[2] * f[0][1]), f[0][1] - (A[1] * f[0][0] + A[3] * f[0][1])]; axis = [f[0][0], f[0][1], f[1][0], f[1][1]]; }
  var c1 = [A[0] * cm[0] + A[2] * cm[1] + b[0], A[1] * cm[0] + A[3] * cm[1] + b[1]], th = (+l.turn || 0) * Math.PI / 180, co = Math.cos(th), si = Math.sin(th);
  var dest = Array.isArray(l.to) ? mp(l.to) : Array.isArray(l.flip) && !l.turn ? c1 : ct;
  var Lm = [co * A[0] - si * A[1], si * A[0] + co * A[1], co * A[2] - si * A[3], si * A[2] + co * A[3]], r = [b[0] - c1[0], b[1] - c1[1]];
  return { m: [Lm[0], Lm[1], Lm[2], Lm[3], co * r[0] - si * r[1] + dest[0], si * r[0] + co * r[1] + dest[1]], c1: c1, dest: dest, axis: axis, angle: +l.turn || 0 };
}
function mo5LayMiss(Pm, Pt, m, out) {   // out (Issues #185, 26 Nov): out.left, the share of the piece laid on that stays uncovered
  var det = m[0] * m[3] - m[1] * m[2], inv = function (x, y) { var X = x - m[4], Y = y - m[5]; return [(m[3] * X - m[2] * Y) / det, (-m[1] * X + m[0] * Y) / det]; };
  var bm = pathBox(Pm), bt = pathBox(Pt), cs = [[bm[0], bm[1]], [bm[2], bm[1]], [bm[0], bm[3]], [bm[2], bm[3]]].map(function (q) { return [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]]; });
  var b = [Math.min(bt[0], Math.min.apply(null, cs.map(function (q) { return q[0]; }))), Math.min(bt[1], Math.min.apply(null, cs.map(function (q) { return q[1]; }))), Math.max(bt[2], Math.max.apply(null, cs.map(function (q) { return q[0]; }))), Math.max(bt[3], Math.max.apply(null, cs.map(function (q) { return q[1]; })))];
  var N = 96, inT = 0, inM = 0, xr = 0, tl = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N, q = inv(x, y), t = pathIn(Pt, x, y), s = pathIn(Pm, q[0], q[1]); if (t) inT++; if (s) inM++; if (t !== s) xr++; if (t && !s) tl++; }
  if (out) out.left = inT ? tl / inT : 1;
  return inT + inM ? xr / (inT + inM) : 1;
}
/* every lay of the values: which piece moves onto which, where it lands, how much is left uncovered and the verdict (computed, never typed in) */
function mo5Lays(v) { var ids = mo5LayIds(v), geo = (v.pieces || []).map(function (pc) { return mo5PieceGeo(pc); });
  return (v.lays || []).map(function (l, k) { if (Array.isArray(l.move)) { var mis = l.move.map(function (r) { return mo5Ref(v, r); }), ti5 = mo5Ref(v, l.onto), Ps = mis.map(function (i) { return geo[i].polys; }), ms = mo5SetGeo(Ps, geo[ti5].polys, l), o5 = {}, miss5 = mo5SetMiss(Ps, geo[ti5].polys, ms, o5);
      return { k: k, id: ids[k], set: true, mis: mis, mi: mis[0], ti: ti5, lay: l, ms: ms, geo: { m: ms[0] }, miss: miss5, cover: miss5 <= 0.03, more: miss5 > 0.03 && o5.left <= 0.03 }; }
    var mi = mo5Ref(v, l.move), ti = mo5Ref(v, l.onto), g = mo5LayGeo(geo[mi].polys, geo[ti].polys, l), o1 = {}, miss = mo5LayMiss(geo[mi].polys, geo[ti].polys, g.m, o1); return { k: k, id: ids[k], mi: mi, ti: ti, lay: l, geo: g, miss: miss, cover: miss <= 0.03, more: miss > 0.03 && o1.left <= 0.03 }; }); }   /* more (Issues #185, 26 Nov): what is laid covers the piece and sticks out: "covers it and more", as MO-07's lay says */
function mo5PiecesCheck(v, e) {
  var ps = v.pieces, nMax = (v.lays || []).some(function (l) { return l && Array.isArray(l.move); }) ? 24 : 8;   // stage 2: up to 24 when sets are laid (four pairs of a piece and its set)
  if (!Array.isArray(ps) || ps.length < 2 || ps.length > nMax) { e.push('pieces: 2 to ' + nMax + ' pieces, each {outline, at?, label?, caption?, tap?, decor?, shade?}'); return; }
  var seen = {}, isPt = function (p) { return Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1]); };
  ps.forEach(function (pc, i) { var w = 'piece ' + i + ': '; pc = pc || {}; mo5Check(pc.outline, null, w, e); if (pc.at != null && !isPt(pc.at)) e.push(w + 'at must be [dx, dy]');
    if (pc.label != null && String(pc.label) !== '') { if (/^#/.test(String(pc.label))) e.push(w + 'a label cannot start with #'); else if (seen[pc.label]) e.push(w + 'the label ' + pc.label + ' is used twice'); else seen[pc.label] = 1; }
    if (pc.tap != null && typeof pc.tap !== 'boolean') e.push(w + 'tap must be true or false'); mo5DecorCheck(pc.decor, w, e); });
  if (v.box != null && !(Array.isArray(v.box) && v.box.length === 4 && v.box.every(function (k) { return isFinite(k); }) && v.box[2] > 0 && v.box[3] > 0)) e.push('box must be [x, y, w, h]');
  if (v.groups != null) {
    if (!Array.isArray(v.groups) || !v.groups.length || v.groups.length > 8) e.push('groups: 1 to 8, each {label?, caption?, pieces: [i, ...]}');
    else { var owner = {}; v.groups.forEach(function (gr, k) { var w = 'group ' + k + ': '; if (!gr || !Array.isArray(gr.pieces) || !gr.pieces.length) { e.push(w + 'pieces must list the pieces in it'); return; }
        gr.pieces.forEach(function (i) { if (!(i % 1 === 0 && i >= 0 && i < ps.length)) e.push(w + 'piece ' + i + ' is not in pieces'); else if (owner[i] != null) e.push(w + 'piece ' + i + ' is already in group ' + owner[i]); else owner[i] = k; });
        if (gr.label != null && String(gr.label) !== '') { if (seen[gr.label]) e.push(w + 'the label ' + gr.label + ' is used twice'); else seen[gr.label] = 1; }
        if (gr.pieces.some(function (i) { return ps[i] && ps[i].label != null && String(ps[i].label) !== '' && ps[i].tap !== false; }) && gr.label != null) e.push(w + 'a labelled group is tapped as one: its pieces take a caption, not a label'); });
      ps.forEach(function (pc, i) { if (owner[i] == null) e.push('piece ' + i + ' is in no group: with groups, every piece is in one'); }); }
  }
  var ls = v.lays; if (!Array.isArray(ls) || !ls.length || ls.length > 8) { e.push('lays: 1 to 8, each {move, onto, turn?, flip?, to?, id?}'); return; }
  ls.forEach(function (l, k) { var w = 'lay ' + k + ': '; l = l || {}; var mi = Array.isArray(l.move) ? (l.move.every(function (r) { return mo5Ref(v, r) >= 0; }) ? mo5Ref(v, l.move[0]) : -1) : mo5Ref(v, l.move), ti = mo5Ref(v, l.onto);
    if (Array.isArray(l.move) && ti >= 0 && l.move.some(function (r) { return mo5Ref(v, r) === ti; })) e.push(w + 'a set cannot hold the piece it is laid on');
    if (Array.isArray(l.move) && (l.flip || l.to)) e.push(w + 'a set is laid end to end from an edge (from): no flip, no to');
    if (Array.isArray(l.move) && v.groups && ti >= 0 && l.move.some(function (r) { var q = mo5Ref(v, r); return q >= 0 && mo5GroupOf(v, q) !== mo5GroupOf(v, ti); })) e.push(w + 'with groups, a set is laid on a piece of its own group');
    if (mi < 0) e.push(w + 'move must name a piece (its label, or #i), or list pieces [label, ...] laid in turn'); if (ti < 0) e.push(w + 'onto must name a piece (its label, or #i)'); if (mi >= 0 && mi === ti) e.push(w + 'a piece cannot be laid on itself');
    if (l.turn != null && !(isFinite(l.turn) && Math.abs(l.turn) <= 360)) e.push(w + 'turn is an angle in degrees, -360 to 360 (clockwise)');
    if (l.flip != null && l.flip !== true && l.flip !== false && !(Array.isArray(l.flip) && l.flip.length === 4 && l.flip.every(function (x) { return isFinite(x); }) && Math.hypot(l.flip[2] - l.flip[0], l.flip[3] - l.flip[1]) > 0)) e.push(w + 'flip is true (over, about the line down its centre) or a line [x1, y1, x2, y2] to turn it over about');
    if (l.to != null && !isPt(l.to)) e.push(w + 'to must be [x, y], where its centre lands');
    if (v.groups && mi >= 0 && ti >= 0 && mo5GroupOf(v, mi) !== mo5GroupOf(v, ti)) e.push(w + 'with groups, a piece is laid on a piece of its own group'); });
  var ids = mo5LayIds(v), dup = ids.filter(function (x, i) { return ids.indexOf(x) !== i; }); if (dup.length) e.push('two lays have the script id ' + dup[0] + ': give each an id (lay:<id>)');
  if (v.want != null && ['cover', 'gap'].indexOf(v.want) < 0) e.push("want must be 'cover' (the pieces that cover are the answer, the default) or 'gap'");
  mo5SetCheck(v, e);   // stage 2 (10 Nov): a lay that moves a set of pieces in turn, and shaded pieces
}
/* ===== MO-05 stage 2 (10 Nov 2026): the geometry the widened scenes and the limits share =====
   The parts a shape's cuts make (W-MO05-1, -3, -5): a cut is [x1, y1, x2, y2], a straight line across the whole shape (as before), or {pts: [[x, y], ...]}, a cut drawn as it is: it
   stops at its two ends (on the outline, on an earlier cut, or at a point inside where a later cut meets it) and bends at each point between (a staircase, a radius from the centre, a
   crease across one half). Each cut, in order, splits every part it crosses from edge to edge into two (a polygon split along the cut's path); a cut that only enters a part and stops
   splits nothing until another cut closes it. The parts are keyed p0, p1, ... in reading order: by the middle of each part, top to bottom, then left to right (rows within 4% of the
   shape's height). A part may also be named by a point inside it, [x, y], in the outline's coordinates. */
/* the parts mode: a figure whose parts are shaded, tapped, laid, numbered, cut in rounds or hidden, joined by several lines, or cut by drawn (stopping, bent) cuts or several printed cuts */
function mo5PartsMode(v) { return !!v && v.outline != null && (v.shade != null || v.tap === 'parts' || v.lays != null || v.number != null || v.rounds != null || !!v.hidden || (+v.joins || 1) > 1 || (Array.isArray(v.cuts) && (v.cuts.some(function (c) { return c && !Array.isArray(c); }) || (!!v.given && v.cuts.length > 1)))); }
function mo5Subpaths(segs) { var out = [], cur = null; segs.forEach(function (g) { if (g.c === 'M') { cur = [g]; out.push(cur); } else if (cur) cur.push(g); }); return out.filter(function (q) { return pathPolys(q).length; }); }
function mo5PartLayId(l, k) { return l && l.id != null ? String(l.id) : l && typeof l.move === 'string' ? l.move : '#' + k; }
/* the parts mode's own limits: tap, number, hidden, rounds, shade and lays, against the parts the final cuts make (with the marks) */
function mo5PartsLimits(v, G, finalCuts, e) {
  if (v.tap != null && v.tap !== 'parts') e.push("tap must be 'parts' (the parts are buttons once the shape is cut: picks p0, p1, ...)");
  if (v.number != null && ['parts', 'cells'].indexOf(v.number) < 0) e.push("number must be 'parts' (the parts the cuts make) or 'cells' (the cells the printed marks make)");
  if (v.number === 'cells' && !(v.marks || []).length) e.push("number 'cells' counts the cells printed marks make: give marks");
  if (v.hidden != null && typeof v.hidden !== 'boolean') e.push('hidden must be true or false');
  if (v.rounds != null) { var seenR = {}; if (!v.given) e.push('rounds cut printed cuts (given: true) in turn'); if (!Array.isArray(v.rounds) || !v.rounds.length || v.rounds.length > 4 || v.rounds.some(function (r) { return !Array.isArray(r) || !r.length || r.some(function (k) { var bad = !(k % 1 === 0 && k >= 0 && k < (v.cuts || []).length) || seenR[k]; seenR[k] = 1; return bad; }); })) e.push('rounds: 1 to 4 lists of cut indices, each cut in one round at most'); }
  var marks = (v.marks || []).map(function (m) { return { pts: [[m[0], m[1]], [m[2], m[3]]] }; }), faces = mo5Faces(G.polys, finalCuts.concat(marks));
  if (faces.length > 48) e.push('the cuts make ' + faces.length + ' parts: at most 48 can be told apart');
  mo5ShadeCheck(v.shade, faces, '', e);
  mo5LaysCheck(v.lays, function (r) { return mo5PartRef(faces, r); }, '', e);
  return faces;
}
function mo5IsPt(p) { return Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1]) && p[0] !== null && p[1] !== null; }
function mo5IsCut(c) { return Array.isArray(c) ? c.length === 4 && c.every(function (x) { return x !== null && isFinite(x); }) : !!c && Array.isArray(c.pts) && c.pts.length >= 2 && c.pts.length <= 16 && c.pts.every(mo5IsPt); }
function polyArea(p) { var A = 0; for (var i = 0, n = p.length; i < n; i++) { var a = p[i], b = p[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; } return A / 2; }
/* the path a cut takes through the shape: a straight line's chord (null when it misses the shape), or the drawn points with both ends pushed out by ext, so an end placed on a line
   (by eye, to a decimal) reaches it */
function mo5CutPath(c, polys, ext) {
  if (Array.isArray(c)) { var ch = pathChord(polys, c); return ch ? [ch.a, ch.b] : null; }
  var p = c.pts.map(function (q) { return [+q[0], +q[1]]; }), n = p.length;
  function push(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1], L = Math.hypot(dx, dy) || 1; return [a[0] + ext * dx / L, a[1] + ext * dy / L]; }
  p[0] = push(p[0], p[1]); p[n - 1] = push(p[n - 1], p[n - 2]); return p;
}
function mo5Split(face, pl, tol) {   // one part split along a path that crosses it from edge to edge: [part, part], or null
  var n = face.length, hits = [], s0 = 0, cum = [0];
  for (var k = 0; k + 1 < pl.length; k++) { var p = pl[k], q = pl[k + 1], dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy); cum.push(s0 + L); if (!L) continue;
    for (var i = 0; i < n; i++) { var a = face[i], b = face[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-12) continue;
      var wx = a[0] - p[0], wy = a[1] - p[1], t = (wx * ey - wy * ex) / den, w = (wx * dy - wy * dx) / den;
      if (t >= -1e-9 && t <= 1 + 1e-9 && w >= -1e-9 && w < 1 - 1e-9) hits.push({ s: s0 + Math.max(0, Math.min(1, t)) * L, i: i, w: Math.max(0, w), pt: [p[0] + t * dx, p[1] + t * dy] }); }
    s0 += L; }
  hits.sort(function (x, y) { return x.s - y.s; }); var hs = []; hits.forEach(function (h) { if (!hs.length || h.s - hs[hs.length - 1].s > tol * 1e-3) hs.push(h); });
  function at(s) { for (var k = 0; k + 1 < pl.length; k++) if (s <= cum[k + 1] || k + 2 === pl.length) { var L = cum[k + 1] - cum[k] || 1, t = (s - cum[k]) / L; return [pl[k][0] + t * (pl[k + 1][0] - pl[k][0]), pl[k][1] + t * (pl[k + 1][1] - pl[k][1])]; } return pl[pl.length - 1]; }
  for (var j = 0; j + 1 < hs.length; j++) {
    var A = hs[j], B = hs[j + 1]; if (B.s - A.s < tol * 0.05) continue; var mid = at((A.s + B.s) / 2);
    if (!pathIn([face], mid[0], mid[1]) || pathNear([face], mid) < tol * 0.01) continue;
    var C = []; for (var k2 = 1; k2 + 1 < pl.length; k2++) if (cum[k2] > A.s + 1e-9 && cum[k2] < B.s - 1e-9) C.push(pl[k2]);
    var walk = function (f, t) { var out = [f.pt]; if (f.i === t.i && f.w <= t.w) { out.push(t.pt); return out; } var i = (f.i + 1) % n; for (var g = 0; g <= n; g++) { out.push(face[i]); if (i === t.i) break; i = (i + 1) % n; } out.push(t.pt); return out; };
    var clean = function (P) { var o = []; P.forEach(function (q) { var l = o[o.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > tol * 1e-4) o.push(q); }); if (o.length > 1 && Math.hypot(o[0][0] - o[o.length - 1][0], o[0][1] - o[o.length - 1][1]) <= tol * 1e-4) o.pop(); return o; };
    var f1 = clean(walk(A, B).concat(C.slice().reverse())), f2 = clean(walk(B, A).concat(C));
    if (f1.length < 3 || f2.length < 3 || Math.abs(polyArea(f1)) < tol * tol * 1e-5 || Math.abs(polyArea(f2)) < tol * tol * 1e-5) continue;
    return [f1, f2];
  }
  return null;
}
function mo5Order(faces, h) { var cs = faces.map(function (f) { return pathCentre([f]); }), ix = faces.map(function (f, i) { return i; }), tol = 0.04 * h;
  ix.sort(function (a, b) { return Math.abs(cs[a][1] - cs[b][1]) > tol ? cs[a][1] - cs[b][1] : cs[a][0] - cs[b][0]; }); return ix.map(function (i) { return faces[i]; }); }
/* the parts: polys the outline's polygons, cuts the cuts as values give them (marks too: a printed line also bounds a part), in the outline's coordinates */
function mo5Faces(polys, cuts) {
  var bb = pathBox(polys), diag = Math.hypot(bb[2] - bb[0], bb[3] - bb[1]) || 1, faces = polys.map(function (p) { return p.slice(); });
  cuts.forEach(function (c) { var pl = mo5CutPath(c, polys, 0.02 * diag); if (!pl) return; var out = [], q = faces.slice(), guard = 0;
    while (q.length && guard++ < 600) { var f = q.shift(), sp = mo5Split(f, pl, diag); if (sp) q.push(sp[0], sp[1]); else out.push(f); } faces = out.concat(q); });
  var tot = faces.reduce(function (s, f) { return s + Math.abs(polyArea(f)); }, 0);
  return mo5Order(faces.filter(function (f) { return Math.abs(polyArea(f)) > 1e-4 * tot; }), bb[3] - bb[1]);
}
function mo5FaceAt(faces, q) { for (var i = 0; i < faces.length; i++) if (pathIn([faces[i]], q[0], q[1])) return i; return -1; }
function mo5PartRef(faces, r) { if (mo5IsPt(r)) return mo5FaceAt(faces, r); var m = /^p(\d+)$/.exec(String(r)); return m && +m[1] < faces.length ? +m[1] : -1; }
/* equal parts (W-MO05-2): every part's area within 3% of the largest (the fold check's tolerance) */
function mo5Equal(faces) { var a = faces.map(function (f) { return Math.abs(polyArea(f)); }), mx = Math.max.apply(null, a); return faces.length > 1 && a.every(function (x) { return mx - x <= 0.03 * mx; }); }
/* shading (W-MO05-5): 1 to 3 groups [{parts, role?, name?, given?}]: given ones are printed (drawn shaded from the start), the others shaded when their step plays (shade, shade:<k>,
   shade:<name>). role: take (the kit's taken colour, MO-10's), teal, gold or emphasis: never right green or wrong red. Default: take for one group; teal, gold, emphasis for several. */
var MO5_TINTS = ['take', 'teal', 'gold', 'emphasis'];
function mo5Tint(gs, k) { var g = gs[k] || {}; return g.role || (gs.length > 1 ? ['teal', 'gold', 'emphasis'][k] : 'take'); }
function mo5ShadeCheck(sh, faces, w, e, shapeKey) {
  if (sh == null) return; if (!Array.isArray(sh) || !sh.length || sh.length > 3) { e.push(w + 'shade: 1 to 3 groups, each {parts, role?, name?, given?}'); return; }
  var names = {}, used = {};
  sh.forEach(function (g, k) { var x = w + 'shade ' + k + ': '; if (!g || !Array.isArray(g.parts) || !g.parts.length) { e.push(x + 'parts must list the parts (p<i>, or a point [x, y] inside one)'); return; }
    if (g.role != null && MO5_TINTS.indexOf(g.role) < 0) e.push(x + 'role must be take, teal, gold or emphasis (kit tints: never right green or wrong red)');
    if (g.name != null) { if (String(g.name) === '' || /[:\s]/.test(String(g.name)) || /^\d+$/.test(String(g.name))) e.push(x + 'name is one word, no colon, not a number (it is the script id shade:<name>)'); else if (names[g.name]) e.push(x + 'the name ' + g.name + ' is used twice'); else names[g.name] = 1; }
    if (g.given != null && typeof g.given !== 'boolean') e.push(x + 'given must be true or false');
    if (faces) g.parts.forEach(function (r) { var i = mo5PartRef(faces, r); if (i < 0) e.push(x + 'the part ' + JSON.stringify(r) + ' is not one of the ' + faces.length + ' parts (p0 to p' + (faces.length - 1) + ')'); else if (used[i] != null) e.push(x + 'p' + i + ' is already shaded by group ' + used[i]); else used[i] = k; }); });
}
function mo5ShadeIds(sh, pre) { return (Array.isArray(sh) ? sh : []).map(function (g, k) { return g && g.given ? null : (pre || '') + (g && g.name != null ? String(g.name) : String(k)); }); }
function mo5LaysCheck(lays, ref, w, e) {
  if (lays == null) return; if (!Array.isArray(lays) || !lays.length || lays.length > 8) { e.push(w + "lays: 1 to 8, each {move, onto, turn?, flip?, to?, id?, want?: 'cover' | 'gap'}"); return; }
  var ids = {}; lays.forEach(function (l, k) { var x = w + 'lay ' + k + ': '; l = l || {}; var mi = ref(l.move), ti = ref(l.onto);
    if (mi < 0) e.push(x + 'move must name a part (p<i>' + (w ? '' : '') + ', or a point inside it)'); if (ti < 0) e.push(x + 'onto must name a part'); if (mi >= 0 && mi === ti && String(l.move) === String(l.onto)) e.push(x + 'a part cannot be laid on itself');
    if (l.turn != null && !(isFinite(l.turn) && Math.abs(l.turn) <= 360)) e.push(x + 'turn is an angle in degrees, -360 to 360 (clockwise)');
    if (l.flip != null && l.flip !== true && l.flip !== false && !(Array.isArray(l.flip) && l.flip.length === 4 && l.flip.every(function (q) { return isFinite(q); }))) e.push(x + 'flip is true or a line [x1, y1, x2, y2]');
    if (l.to != null && !mo5IsPt(l.to)) e.push(x + 'to must be [x, y]');
    if (l.want != null && l.want !== 'cover' && l.want !== 'gap') e.push(x + "want must be 'cover' (the default) or 'gap' (does not cover is the point: a new shape)");
    var id = mo5PartLayId(l, k); if (/:/.test(id)) e.push(x + 'give it an id with no colon (lay:<id>)'); else if (ids[id]) e.push(x + 'two lays have the script id ' + id + ': give each an id'); ids[id] = 1; });
}
function freeSpot(tb, w, h, hint, avoid, W, H) {
  var g = 8, hx = hint ? hint[0] : (tb[0] + tb[2]) / 2, hy = hint ? hint[1] : (tb[1] + tb[3]) / 2, cx = (tb[0] + tb[2]) / 2, cy = (tb[1] + tb[3]) / 2;
  var sides = { right: [tb[2] + g + w / 2, Math.min(Math.max(hy, tb[1] + h / 2), tb[3] - h / 2)], left: [tb[0] - g - w / 2, Math.min(Math.max(hy, tb[1] + h / 2), tb[3] - h / 2)],
    below: [Math.min(Math.max(hx, tb[0] + w / 2), tb[2] - w / 2), tb[3] + g + h / 2], above: [Math.min(Math.max(hx, tb[0] + w / 2), tb[2] - w / 2), tb[1] - g - h / 2] };
  var first = Math.abs(hx - cx) / Math.max(1, tb[2] - tb[0]) >= Math.abs(hy - cy) / Math.max(1, tb[3] - tb[1]) ? (hx >= cx ? 'right' : 'left') : (hy >= cy ? 'below' : 'above');
  var order = [first].concat(['right', 'left', 'below', 'above'].filter(function (k) { return k !== first; }));
  /* a piece longer than the target's side (Design, 23 Nov: a strip tried on a small square) also tries that side centred on the target, then on where it
     would have landed, so it waits beside the target rather than not at all */
  var free = function (q) { var b = [q[0] - w / 2, q[1] - h / 2, q[0] + w / 2, q[1] + h / 2]; return b[0] >= 4 && b[1] >= 4 && b[2] <= W - 4 && b[3] <= H - 4 && !avoid.some(function (a) { return a && b[0] < a[2] && a[0] < b[2] && b[1] < a[3] && a[1] < b[3]; }); };
  for (var i = 0; i < order.length; i++) { var k = order[i], q = sides[k], alt = [q];
    if ((k === 'below' || k === 'above') && w > tb[2] - tb[0]) alt.push([cx, q[1]], [hx, q[1]]); if ((k === 'left' || k === 'right') && h > tb[3] - tb[1]) alt.push([q[0], cy], [q[0], hy]);
    for (var j = 0; j < alt.length; j++) if (free(alt[j])) return alt[j]; }
  return null;
}
function textBoxes(layer) { return Array.prototype.map.call(layer.querySelectorAll('text'), function (e) { try { if (getComputedStyle(e).display === 'none') return null; var b = e.getBBox(); return b.width ? [b.x, b.y, b.x + b.width, b.y + b.height] : null; } catch (x) { return null; } }).filter(Boolean); }
function misfitLay(layer, mv, inner, c, spot, angle) {   /* angle: the misfit laid onto its target lands turned as it would lie there (VMoves.misfitOnto) */
  var lay = M.interactions.lay({ layer: layer, el: mv, c: c, to: spot ? [spot[0] - c[0], spot[1] - c[1]] : [0, 0], angle: angle || 0 }); mv.style.opacity = 1;
  return (spot ? lay.go() : Promise.resolve()).then(function () { if (mv.getAttribute('data-misfit') === 'onto-pending') mv.setAttribute('data-misfit', 'onto'); return M.wiggle(inner); }).then(function () { return spot ? lay.back() : null; })
    .then(function () { if (mv.parentNode) mv.parentNode.removeChild(mv); lay.remove(); });
}
/* One focus at a time (Design, 23 Nov): while a piece is laid or tried, what moves and its target take the picked look (layFocus: data-lay-focus on a part
   and its edges, moves.css) and the rest of the picture rests (restOthers: M.rest at the kit's --cc-rest). restOthers rests only what is shown and
   resolves to the function that brings exactly those back to full strength, so nothing hidden is shown by it. While a piece is laid or tried
   what is not in play recedes (the kit's --cc-recede, 0.2: Design, 23 Nov, a 10-row chart at --cc-rest still read as all there); the end of a
   judgement rests (--cc-rest). */
/* Unit divisions (Design, 23 Nov, Hithesh: "if… the main shape that has to be filled has total of 10 internal sections… A has 4… 3… 3, the student can at
   least make an educated guess"; chosen as a general rule, shown from the start, wherever a child compares sizes among choices, even where they show the
   answer): faint unit lines inside a shape, clipped to its own outline, in the muted line colour, so a child counts rather than guesses. None where a section
   would be under 12 px (KIT.84's floor). unitGrid: lines every cw across and ch down from the box's corner; unitRays: a disc's turns of 360/n from the top. */
var UNIT_MIN = 12, UCLIP = 0;
function unitGcd(a, b) { return b ? unitGcd(b, a % b) : a; }
function layFocus(on, gs, moving) { (gs || []).forEach(function (g) { if (!g) return; [g, g._edges].forEach(function (e) { if (!e || !e.setAttribute) return; if (on) { e.setAttribute('data-lay-focus', ''); if (moving) e.setAttribute('data-lay-move', ''); } else { e.removeAttribute('data-lay-focus'); e.removeAttribute('data-lay-move'); } }); }); }   /* moving: the piece the copies come from takes the tint too */
function restOthers(els, level) { var on = (els || []).filter(function (e) { if (!e || !e.isConnected) return false; try { return +getComputedStyle(e).opacity > 0.5; } catch (x) { return false; } });
  return (on.length ? M.rest(null, on, level ? { level: level } : null) : Promise.resolve()).then(function () { return function () { return on.length ? M.unrest(on) : Promise.resolve(); }; }); }
function mo5Rot(m, q) { return [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]]; }
function mo5SetGeo(Ps, Pt, l) {   // where each piece of a set lands: matrices [a, b, c, d, e, f] (SVG matrix order), in the frame the polygons are in
  var from = l.from || 'left', out = [];
  function cr(u, w) { return u[0] * w[1] - u[1] * w[0]; } function sub(p, q) { return [p[0] - q[0], p[1] - q[1]]; } function ang(u) { return Math.atan2(u[1], u[0]); }
  function rotAbout(th, p, to) { var c = Math.cos(th), s5 = Math.sin(th); return [c, s5, -s5, c, to[0] - (c * p[0] - s5 * p[1]), to[1] - (s5 * p[0] + c * p[1])]; }
  if (from === 'straight') {   // a half (or quarter) disc: the pieces' corners on its centre (its first point), fanned from its straight edge round its arc
    var T = Pt[0], C = T[0], st = cr(sub(T[1], C), sub(T[Math.floor(T.length / 2)], C)) < 0 ? -1 : 1, cur = ang(sub(T[1], C));
    Ps.forEach(function (P) { var Q = P[0], A = Q[0], e1 = sub(Q[1], A), e2 = sub(Q[Q.length - 1], A), ext = Math.abs(Math.atan2(cr(e1, e2), e1[0] * e2[0] + e1[1] * e2[1])), sp = cr(e1, sub(Q[Math.floor(Q.length / 2)], A)) < 0 ? -1 : 1;
      var th = cur - ang(sp === st ? e1 : e2); out.push(rotAbout(th, A, C)); cur += st * ext; });
    return out;
  }
  var bt = pathBox(Pt), th0 = (+l.turn || 0) * Math.PI / 180, cursor = from === 'left' ? bt[0] : from === 'right' ? bt[2] : from === 'top' ? bt[1] : bt[3];
  Ps.forEach(function (P) { var cm = polyCentroid(P), m = rotAbout(th0, cm, cm), bb = pathBox(P.map(function (p) { return p.map(function (q) { return mo5Rot(m, q); }); })), dx, dy;
    if (from === 'left') { dx = cursor - bb[0]; dy = bt[1] - bb[1]; cursor += bb[2] - bb[0]; } else if (from === 'right') { dx = cursor - bb[2]; dy = bt[1] - bb[1]; cursor -= bb[2] - bb[0]; }
    else if (from === 'top') { dy = cursor - bb[1]; dx = bt[0] - bb[0]; cursor += bb[3] - bb[1]; } else { dy = cursor - bb[3]; dx = bt[0] - bb[0]; cursor -= bb[3] - bb[1]; }
    m[4] += dx; m[5] += dy; out.push(m); });
  return out;
}
function mo5SetMiss(Ps, Pt, ms, out) {   // what the set and the piece leave uncovered: cells in one and not the other, over the cells in either (the set counted as one)
  var inv = ms.map(function (m) { var det = m[0] * m[3] - m[1] * m[2]; return function (x, y) { var X = x - m[4], Y = y - m[5]; return [(m[3] * X - m[2] * Y) / det, (-m[1] * X + m[0] * Y) / det]; }; });
  var b = pathBox(Pt); Ps.forEach(function (P, k) { var bm = pathBox(P); [[bm[0], bm[1]], [bm[2], bm[1]], [bm[0], bm[3]], [bm[2], bm[3]]].forEach(function (q) { var r = mo5Rot(ms[k], q); b = [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[0]), Math.max(b[3], r[1])]; }); });
  var N = 96, inT = 0, inM = 0, xr = 0, tl = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N, t = pathIn(Pt, x, y), s5 = Ps.some(function (P, k) { var q = inv[k](x, y); return pathIn(P, q[0], q[1]); }); if (t) inT++; if (s5) inM++; if (t !== s5) xr++; if (t && !s5) tl++; }
  if (out) out.left = inT ? tl / inT : 1;
  return inT + inM ? xr / (inT + inM) : 1;
}
/* kept folds (W-MO05-4): the paper as layers (each a polygon where it lies now, and the matrix that took it there from the flat sheet); a fold along a line takes every layer's
   part on the folding side (the smaller side of the packet; the right or lower one when equal) across the line. mo5HalfClip: a polygon cut by a half-plane (Sutherland-Hodgman). */
function mo5HalfClip(P, a, n, keep) { var out = [], f = function (q) { return keep * ((q[0] - a[0]) * n[0] + (q[1] - a[1]) * n[1]); };
  for (var i = 0; i < P.length; i++) { var p = P[i], q = P[(i + 1) % P.length], fp = f(p), fq = f(q); if (fp >= 0) out.push(p); if ((fp >= 0) !== (fq >= 0)) { var t = fp / (fp - fq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }
  return out.length >= 3 && Math.abs(polyArea(out)) > 1e-6 ? out : null; }
function mo5FoldSteps(poly, folds) {   // [{line: {a, u, n}, side, moving: [polys], stay: [polys], after: layers, creases: [segments in the flat sheet]}]
  var layers = [{ p: poly, m: [1, 0, 0, 1, 0, 0] }], out = [];
  folds.forEach(function (F) { var a = [F[0], F[1]], dx = F[2] - F[0], dy = F[3] - F[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L], n = [-u[1], u[0]]; if (n[0] < -1e-9 || (Math.abs(n[0]) <= 1e-9 && n[1] < 0)) n = [-n[0], -n[1]];
    var pos = 0, neg = 0; layers.forEach(function (ly) { var A = mo5HalfClip(ly.p, a, n, 1), B = mo5HalfClip(ly.p, a, n, -1); pos += A ? Math.abs(polyArea(A)) : 0; neg += B ? Math.abs(polyArea(B)) : 0; });
    var side = Math.abs(pos - neg) <= 0.02 * (pos + neg) ? 1 : pos < neg ? 1 : -1, R = [1 - 2 * n[0] * n[0], -2 * n[0] * n[1], -2 * n[0] * n[1], 1 - 2 * n[1] * n[1]], c = R, d0 = a[0] * n[0] + a[1] * n[1], ref = [c[0], c[1], c[2], c[3], 2 * d0 * n[0], 2 * d0 * n[1]];
    var next = [], moving = [], stay = [], creases = [];
    layers.forEach(function (ly) { var keep = mo5HalfClip(ly.p, a, n, -side), go = mo5HalfClip(ly.p, a, n, side);
      if (keep) { next.push({ p: keep, m: ly.m }); stay.push(keep); } if (go) { moving.push(go); next.push({ p: go.map(function (q) { return mo5Rot(ref, q); }), m: mo5Mul(ref, ly.m) }); }
      var ch = pathChord([ly.p], [a[0], a[1], a[0] + u[0], a[1] + u[1]]); if (ch) { var inv = mo5Inv(ly.m); creases.push([mo5Rot(inv, ch.a), mo5Rot(inv, ch.b)]); } });
    out.push({ a: a, u: u, n: n, side: side, moving: moving, stay: stay, before: layers, after: next, creases: creases }); layers = next; });
  return out;
}
/* a lay's name before its verdict when a step has several (SEE.27, 11 Nov: the child never sees a key): its `name` or `label`
   if it has one, else its id when that reads as words ("Top left", "strip"); an authoring key is dropped: "Lay 3" (no lay is called that on the picture; G4 Q478, Q495), a number ("12"), a digit
   glued to a letter ("C2", "w2", "Q2"), camelCase ("pieceA") or a '-'/'_' ("column-3-turned"). Every MO-05 lay caption comes through here
   (pieces, parts and row lays; G4 Q196 'pieceA:', 11 Nov) */
function mo5LayName(l) { var n = l && (l.name != null ? l.name : l.label != null ? l.label : null); if (n != null && String(n).trim()) return String(n) + ': ';
  var id = l && l.id != null ? String(l.id).trim() : ''; return id && !/^\d+$|^[Ll]ay\s*\d+$|[A-Za-z]\d|\d[A-Za-z]|[a-z][A-Z]|[-_]/.test(id) ? id + ': ' : ''; }
function mo5Mul(A, B) { return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]]; }
function mo5Inv(m) { var det = m[0] * m[3] - m[1] * m[2]; return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det]; }
function mo5SetCheck(v, e) {
  (v.lays || []).forEach(function (l, k) { if (!l) return; var w = 'lay ' + k + ': ';
    if (Array.isArray(l.move)) { if (l.move.length < 2 || l.move.length > 12) e.push(w + 'a set moves 2 to 12 pieces'); }
    if (l.from != null && ['left', 'right', 'top', 'bottom', 'straight'].indexOf(l.from) < 0) e.push(w + 'from must be left, right, top, bottom or straight'); });
  (v.pieces || []).forEach(function (pc, i) { if (pc && pc.shade != null && MO5_TINTS.indexOf(pc.shade) < 0) e.push('piece ' + i + ': shade must be take, teal, gold or emphasis'); });
}
function mo8Rot(polys, a) { var c = Math.cos(a * (Math.PI / 180)), s = Math.sin(a * (Math.PI / 180)); return polys.map(function (p) { return p.map(function (q) { return [c * q[0] - s * q[1], s * q[0] + c * q[1]]; }); }); }
function mo8Apply(m, q) { return [m[0] * q[0] + m[2] * q[1] + m[4], m[1] * q[0] + m[3] * q[1] + m[5]]; }
function mo8Miss(cp, pp, ms) {   // the part of the candidate's area laid wrong: left uncovered, covered twice, or covered outside it
  var inv = ms.map(function (m) { var det = m[0] * m[3] - m[1] * m[2]; return function (x, y) { var X = x - m[4], Y = y - m[5]; return [(m[3] * X - m[2] * Y) / det, (-m[1] * X + m[0] * Y) / det]; }; });
  var b = pathBox(cp), pb = pathBox(pp); ms.forEach(function (m) { [[pb[0], pb[1]], [pb[2], pb[1]], [pb[0], pb[3]], [pb[2], pb[3]]].forEach(function (q) { var r = mo8Apply(m, q); b = [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[0]), Math.max(b[3], r[1])]; }); });
  var N = 96, inC = 0, bad = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + .5) * (b[2] - b[0]) / N, y = b[1] + (j + .5) * (b[3] - b[1]) / N, c = pathIn(cp, x, y), n = 0;
    for (var k = 0; k < inv.length; k++) { var q = inv[k](x, y); if (pathIn(pp, q[0], q[1])) n++; } if (c) inC++; if (c ? n !== 1 : n > 0) bad++; }
  return inC ? bad / inC : 1;
}
function mo8Fits(pg, cg, d, fit, pivot, centre) {   // the d landings of the piece on the candidate, as matrices from the piece's frame to the candidate's, and how much is laid wrong
  var cb = pathBox(cg.polys), best = null;
  function score(ms) { var miss = mo8Miss(cg.polys, pg.polys, ms); return { ms: ms, miss: miss, cover: miss <= 0.03 }; }
  if (Array.isArray(fit)) return score(fit.slice(0, d).map(function (f) { return mo5LayGeo(pg.polys, cg.polys, { to: f.to, turn: f.turn || 0, flip: f.flip === true }).m; }));   /* round 2: flip true, the copy turned over (about the upright through its middle) before it is turned and slid */
  if (fit === 'around' && Array.isArray(pivot)) { var cc = Array.isArray(centre) ? centre : [(cb[0] + cb[2]) / 2, (cb[1] + cb[3]) / 2], ms = [];
    for (var k = 0; k < d; k++) { var a = k * 360 / d * (Math.PI / 180), co = Math.cos(a), si = Math.sin(a); ms.push([co, si, -si, co, cc[0] - (co * pivot[0] - si * pivot[1]), cc[1] - (si * pivot[0] + co * pivot[1])]); }
    return score(ms); }
  [0, 90].forEach(function (t) {
    var rb = pathBox(mo8Rot(pg.polys, t)), w = rb[2] - rb[0], h = rb[3] - rb[1], cols = Math.max(1, Math.round((cb[2] - cb[0]) / w)), co = Math.cos(t * (Math.PI / 180)), si = Math.sin(t * (Math.PI / 180)), ms = [];
    for (var i = 0; i < d; i++) { var tx = cb[0] + (i % cols + .5) * w, ty = cb[1] + (Math.floor(i / cols) + .5) * h; ms.push([co, si, -si, co, tx - (rb[0] + rb[2]) / 2, ty - (rb[1] + rb[3]) / 2]); }
    var r = score(ms); r.turn = t; if (!best || r.miss < best.miss - 1e-9) best = r; });
  return best;
}
/* KIT.84 (17 Nov): a comparison picture can be read on the screen, not guessed. Run on candidates' values that pass their limits:
   (1) a whole is one shape, not a set of separate parts (G4 Q264: four petals and a gold centre);
   (2) a straight-edged piece is drawn on a grid (grid: cell), and every corner of every straight-edged shape sits on it;
   (3) no wrong whole is a near miss: it holds at least half a piece more or less than d pieces, or the piece clearly does not tile it (a quarter of it laid wrong);
   (4) no wrong whole is the right one scaled by less than a third (G4 Q264's petals 54, 40, 28; Q271's rotis of radius 40 and 52);
   (5) a piece laid on its right whole end to end lies as it is drawn, not turned a quarter (G4 Q264's petal lies flat, the flower's stand up). */
function mo8GridOf(v) { var g = v && v.grid; if (g == null || g === false) return null; var o = typeof g === 'object' ? g : { cell: +g }; return o.cell > 0 ? { cell: +o.cell, kind: o.kind === 'tri' ? 'tri' : 'square' } : null; }
function mo8TryPieces(v) { return Array.isArray(v.pieces) ? v.pieces : v.piece && typeof v.piece === 'object' && !Array.isArray(v.piece) ? [v.piece] : []; }
function mo8Outer(polys) { return polys.filter(function (pp, i) { var q = pp[0]; return !polys.some(function (o, k) { return k !== i && pathIn([o], q[0], q[1]); }); }); }
function mo8Parts(out) {   // separate parts: outlines that touch (a corner or an edge in common, as a bow-tie's two triangles) are one part
  var near = function (a, b) { return a.some(function (p) { return b.some(function (q) { return Math.abs(p[0] - q[0]) < 0.5 && Math.abs(p[1] - q[1]) < 0.5; }) || pathIn([b], p[0], p[1]); }); };
  var id = out.map(function (x, i) { return i; }), root = function (i) { while (id[i] !== i) i = id[i]; return i; };
  out.forEach(function (a, i) { out.forEach(function (b, k) { if (k > i && (near(a, b) || near(b, a))) id[root(k)] = root(i); }); });
  return out.filter(function (x, i) { return root(i) === i; }).length; }
function mo8Curved(segs) { return segs.some(function (g) { return g.c === 'A' || g.c === 'C' || g.c === 'Q' || g.c === 'S' || g.c === 'T'; }); }
function mo8OnGrid(polys, gr) { var u = gr.cell, hh = gr.kind === 'tri' ? u * Math.sqrt(3) / 2 : u, o = polys[0][0], tol = 0.02;
  return polys.every(function (pp) { return pp.every(function (q) { var dy = (q[1] - o[1]) / hh, j = Math.round(dy); if (Math.abs(dy - j) > tol) return false;
    var dx = (q[0] - o[0] - (gr.kind === 'tri' ? j * u / 2 : 0)) / u; return Math.abs(dx - Math.round(dx)) <= tol; }); }); }
function mo8Area(polys) { var out = mo8Outer(polys); return polys.reduce(function (a, pp) { var A = Math.abs(polyArea(pp)); return a + (out.indexOf(pp) >= 0 ? A : -A); }, 0); }
function mo8Fair(v, e) {   /* authoring only: vm_check runs it after the limits pass; a drawn picture never throws on it */
  var ps = mo8TryPieces(v), cs = v.candidates, gr = mo8GridOf(v), any = false;
  var pg = ps.map(function (pc) { var g = mo5PieceGeo(pc); g.d = pc.says[1]; g.lab = pc.label != null ? String(pc.label) : 'the piece'; g.pc = pc; g.round = mo8Curved(g.segs); g.A = mo8Area(g.polys); return g; });
  var cg = cs.map(function (c, i) { var g = mo5PieceGeo(c); g.lab = c.label != null && String(c.label) !== '' ? String(c.label) : '#' + i; g.c = c; g.round = mo8Curved(g.segs); g.A = mo8Area(g.polys); return g; });
  pg.concat(cg).forEach(function (g) { var n = mo8Parts(mo8Outer(g.polys)); if (n > 1) e.push((g.c ? 'candidate ' : 'piece ') + g.lab + ': its outline draws ' + n + ' separate parts; a whole (and a piece) is one shape, or it is a collection, not one whole (KIT.84)'); });
  if (pg.some(function (g) { return !g.round; }) && !gr) e.push('a straight-edged piece is compared on a grid: give grid: <cell> (or {cell, kind: \'tri\'}) and draw every corner on it (KIT.84)');
  if (gr) { var W8 = typeof BW !== "undefined" ? BW : 440, n8 = cg.length, cw8 = (W8 - 20) / n8, pw8 = (W8 - 20) / Math.max(1, pg.length), s8 = Math.min.apply(null, cg.map(function (c) { var b = c.bb; return Math.min((cw8 - 14) / Math.max(1, b[2] - b[0]), 150 / Math.max(1, b[3] - b[1])); }).concat(pg.map(function (p) { var b = p.bb; return Math.min((pw8 - 30) / Math.max(1, b[2] - b[0]), 96 / Math.max(1, b[3] - b[1])); })));
    if (n8 > 2 && s8 * gr.cell < 12) { cw8 = (W8 - 20) / Math.ceil(n8 / 2); s8 = Math.min.apply(null, cg.map(function (c) { var b = c.bb; return Math.min((cw8 - 14) / Math.max(1, b[2] - b[0]), 150 / Math.max(1, b[3] - b[1])); }).concat(pg.map(function (p) { var b = p.bb; return Math.min((pw8 - 30) / Math.max(1, b[2] - b[0]), 96 / Math.max(1, b[3] - b[1])); }))); }   /* two rows, as mo8Try lays them */
    if (s8 * gr.cell < 12) e.push('a grid cell of ' + gr.cell + ' shows about ' + (s8 * gr.cell).toFixed(0) + ' px on the screen: too fine to count; use a bigger cell (at least ' + Math.ceil(12 / s8) + ') or fewer or smaller wholes (KIT.84)'); }
  if (gr) pg.forEach(function (g) { var m = Math.min(g.bb[2] - g.bb[0], g.bb[3] - g.bb[1]); if (!g.round && gr.cell < m / 4 - 1e-6) e.push('piece ' + g.lab + ': a grid cell of ' + gr.cell + ' is too fine to count; make it at least a quarter of the piece\'s shorter side (' + (m / 4) + ') (KIT.84)'); });
  if (gr) pg.concat(cg).forEach(function (g) { if (!g.round && !mo8OnGrid(g.polys, gr)) e.push((g.c ? 'candidate ' : 'piece ') + g.lab + ': a corner is off the ' + gr.kind + ' grid of ' + gr.cell + ' (KIT.84)'); });
  pg.forEach(function (p) { var right = [];
    var fits = cg.map(function (c) { var f = c.c.fit != null ? c.c.fit : v.fit; if (f && typeof f === 'object' && !Array.isArray(f)) f = f[p.lab] || 'tile'; f = f || 'tile'; var t = mo8Fits(p, c, p.d, f, p.pc.pivot, c.c.centre); t.f = f; if (t.cover) right.push(c); return t; });
    if (right.length) any = true;
    cg.forEach(function (c, ci) { var t = fits[ci]; if (t.cover) { if (Array.isArray(t.f) ? t.f.slice(0, p.d).some(function (q) { return !q.flip && mo8SameTurned(p.polys, +q.turn || 0); }) : !(t.f === 'tile' && t.turn === 90)) p.lies = true; return; }
      var r = c.A / p.A; if (Math.abs(r - p.d) < 0.5 && t.miss < 0.25) e.push('candidate ' + c.lab + ' holds ' + r.toFixed(2) + ' of piece ' + p.lab + ', within half a piece of ' + p.d + ': too near to tell on the screen; make it at least half a piece more or less (KIT.84)');
      right.forEach(function (w) { var k = mo8Similar(w, c); if (k && k > 0.75 && k < 4 / 3 && Math.abs(k - 1) > 0.01) e.push('candidate ' + c.lab + ' is ' + w.lab + ' scaled by ' + k.toFixed(2) + ': a wrong whole of the same shape is at least a third bigger or a quarter smaller (KIT.84)'); }); });
    if (right.length && !p.lies) e.push('piece ' + p.lab + ' lies turned in every whole it fills (' + right.map(function (w) { return w.lab; }).join(', ') + '): draw it the way it lies in at least one of them (KIT.84)'); });
  if (!any && cg.length > 1) e.push('no whole is filled exactly by its piece: the right whole is exactly d copies of the piece, nothing more (KIT.84)');
}
function mo8SameTurned(polys, turn) {   // the piece turned by turn looks the same as drawn (turn 0, or a turn its symmetry hides)
  var norm = function (ps) { var b = pathBox(ps); return ps.map(function (pp) { return pp.map(function (q) { return [Math.round((q[0] - b[0]) * 10) / 10, Math.round((q[1] - b[1]) * 10) / 10].join(','); }).sort().join(' '); }).sort().join('|'); };
  return norm(polys) === norm(mo8Rot(polys, turn)); }
function mo8Similar(a, b) {   // b as a scaled copy of a: the scale, or 0 when the shapes differ (box sides in the same ratio and the same share of the box filled)
  var ba = a.bb, bb = b.bb, wa = ba[2] - ba[0], ha = ba[3] - ba[1], wb = bb[2] - bb[0], hb = bb[3] - bb[1]; if (!(wa > 0 && ha > 0 && wb > 0 && hb > 0)) return 0;
  if (Math.abs(wa / ha - wb / hb) > 0.02 * wa / ha) return 0; if (Math.abs(a.A / (wa * ha) - b.A / (wb * hb)) > 0.02) return 0; return wb / wa; }
/* MO-08 candidates (10 Nov, stage 2: W-MO08-3): the values' check, here so vm_check reads it with LIMITS */
function mo8TryCheck(v, e) {
  var ps = Array.isArray(v.pieces) ? v.pieces : v.piece && typeof v.piece === 'object' && !Array.isArray(v.piece) ? [v.piece] : null, cs = v.candidates, labs = {}, isPt = function (p) { return Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1]); };
  if (!ps || ps.length < 1 || ps.length > 3) { e.push('pieces: 1 to 3 pieces [{outline, says: [1, d], label?, decor?, pivot?, of?}] (or piece: {...})'); return; }
  ps.forEach(function (pc, i) { var w = 'piece ' + i + ': '; pc = pc || {}; mo5Check(pc.outline, null, w, e); var d = pc.says && pc.says[1]; if (!(Array.isArray(pc.says) && pc.says[0] === 1 && d % 1 === 0 && d >= 2 && d <= 12)) e.push(w + 'says must be [1, d], d 2 to 12');
    if (ps.length > 1 && (pc.label == null || String(pc.label) === '')) e.push(w + 'with two or more pieces each has a label (P, Q, R)'); if (pc.label != null && String(pc.label) !== '') { if (labs[pc.label] || /[.#]/.test(String(pc.label))) e.push(w + 'its label must be its own, without . or #'); labs[pc.label] = 1; }
    if (pc.pivot != null && !isPt(pc.pivot)) e.push(w + 'pivot must be [x, y]'); mo5DecorCheck(pc.decor, w, e); });
  if (!Array.isArray(cs) || cs.length < 1 || cs.length > 5) { e.push('candidates: 1 to 5 wholes [{label, outline, decor?, fit?, centre?}] (one: its verdict is judged, its label may be left out)'); return; }
  cs.forEach(function (c, i) { var w = 'candidate ' + i + ': '; c = c || {}; mo5Check(c.outline, null, w, e); if (cs.length === 1 && (c.label == null || String(c.label) === '')) { /* one whole: no letter */ } else if (c.label == null || String(c.label) === '' || labs[c.label] || /[.#]/.test(String(c.label))) e.push(w + 'its own label (A to E), not a piece\'s'); else labs[c.label] = 1;
    if (c.centre != null && !isPt(c.centre)) e.push(w + 'centre must be [x, y]'); mo5DecorCheck(c.decor, w, e);
    [c.fit, v.fit].forEach(function (f) { if (f == null) return; var list = f && typeof f === 'object' && !Array.isArray(f) ? Object.keys(f).map(function (k) { return f[k]; }) : [f];
      list.forEach(function (g) { if (g === 'tile') return; if (g === 'around') { if (!ps.every(function (pc) { return pc && isPt(pc.pivot); })) e.push(w + 'fit around turns each copy about the piece\'s pivot: give pivot [x, y]'); return; }
        if (!Array.isArray(g) || !g.every(function (x) { return x && isPt(x.to) && (x.turn == null || isFinite(x.turn)) && (x.flip == null || typeof x.flip === 'boolean'); })) e.push(w + "fit must be 'tile', 'around' or [{to: [x, y], turn?, flip?}] (copies are slid and turned; flip: true turns one over first)");
        else if (!ps.some(function (pc) { return pc && pc.says && g.length === pc.says[1]; })) e.push(w + 'a fit list gives one landing per copy (d of them)'); }); }); });
  if (v.fit != null && Array.isArray(v.fit)) e.push('fit for every candidate is tile or around; a list of landings belongs to one candidate');
  if (v.ask != null && !ps.some(function (pc) { return pc && String(pc.label) === String(v.ask); })) e.push('ask must name a piece');
  if (v.grid != null && !mo8GridOf(v)) e.push('grid must be a cell size, or {cell, kind: \'square\' | \'tri\'}');
}
/* MO-08 fill, tray mode (10 Nov, round 2): the sets of tray pieces that fill the room left exactly, in whole numbers over a common bottom; here so vm_check reads it with LIMITS */
function mo8TrayOf(v) {
  var g = function (a, b) { return b ? g(b, a % b) : a; }, tray = (v.tray || []).map(Number), laid = (Array.isArray(v.laid) ? v.laid : []).map(Number);
  var D = tray.concat(laid).reduce(function (l, d) { return l / g(l, d) * d; }, 1), laidU = laid.reduce(function (a, d) { return a + D / d; }, 0), room = D - laidU, sets = [], n = tray.length;
  for (var m = 1; m < (1 << n); m++) { var s = 0, ks = [], dd = {}; for (var i = 0; i < n; i++) if (m & (1 << i)) { s += D / tray[i]; ks.push(i); dd[tray[i]] = 1; } if (s === room && (!v.one_size || Object.keys(dd).length === 1)) sets.push(ks); }
  sets.sort(function (a, b) { for (var i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; });
  var want = v.want == null ? 'fill' : v.want, all = tray.map(function (d, i) { return i; });
  function key(ks) { return ks.slice().sort(function (a, b) { return a - b; }).join(','); }
  var setK = sets.map(key), canon = typeof want === 'number' ? all.filter(function (i) { return tray[i] === want; }) : !sets.length ? [] : want === 'left' ? all.filter(function (i) { return sets[0].indexOf(i) < 0; }) : sets[0];
  /* the right taps: the child's own when they answer (any set that fills it, or the pieces left out of one), else the first set */
  function right(picks) { var p = (picks || []).map(Number).filter(function (i) { return i >= 0 && i < n; }); if (typeof want === 'number' || !p.length) return canon.map(String);
    var fillK = want === 'left' ? key(all.filter(function (i) { return p.indexOf(i) < 0; })) : key(p); return setK.indexOf(fillK) >= 0 ? p.map(String) : canon.map(String); }
  /* the pieces laid by try: the fill the right taps make (want left: the others), or the pieces of 1/want */
  function lays(picks) { var r = right(picks).map(Number); return want === 'left' ? all.filter(function (i) { return r.indexOf(i) < 0; }) : r; }
  return { D: D, laidU: laidU, room: room, sets: sets, want: want, right: right, lays: lays, tray: tray, laid: laid };
}
function mo8TrayCheck(v, e) {
  var ok = function (d) { return d % 1 === 0 && d >= 2 && d <= 12; };
  if (!Array.isArray(v.tray) || v.tray.length < 1 || v.tray.length > 12 || !v.tray.every(ok)) { e.push('tray: 1 to 12 pieces, each the bottom number of its fraction (2 to 12)'); return; }
  if (v.laid != null && (!Array.isArray(v.laid) || v.laid.length > 11 || !v.laid.every(ok))) { e.push('laid: the pieces already in the whole at open, each the bottom number of its fraction (2 to 12)'); return; }
  if (v.heaps != null) e.push('tray or heaps, not both');
  var T = mo8TrayOf(v);
  if (T.room <= 0) e.push('laid: the pieces already laid must leave room in the whole');
  if (v.want != null && v.want !== 'fill' && v.want !== 'left' && !(typeof v.want === 'number' && v.tray.indexOf(v.want) >= 0)) e.push("want must be fill, left or a bottom number d of a tray piece (the pieces of 1/d)");
  if ((T.want === 'fill' || T.want === 'left') && !T.sets.length) e.push('no set of tray pieces fills the room left exactly' + (v.one_size ? ' with pieces of one size' : '') + ': the question has no answer');
  if (v.one_size != null && typeof v.one_size !== 'boolean') e.push('one_size must be true or false');
  if (v.names != null && typeof v.names !== 'boolean') e.push('names must be true or false');
  if (v.units != null && v.units !== false) e.push('units: false (a plain empty whole), or left out');
  if (v.whole != null && ['bar', 'circle'].indexOf(v.whole) < 0) e.push('whole must be bar or circle'); if (v.material != null && ['paper', 'pizza', 'chocolate'].indexOf(v.material) < 0) e.push('material must be paper, pizza or chocolate');
}
/* MO-08 ends (10 Nov, stage 3: p91s2-2): the right pairs of end dots, computed from the values: ends_right 'start' (default, the old rule: the dot at 0 and the dot at d),
   'any' (every two dots d piece lengths apart: the piece laid d times from any start), or a list of [label, label] pairs */
function mo8EndPairs(v) {
  var ends = Array.isArray(v.ends) ? v.ends : [], d = (Array.isArray(v.rows) && v.rows.length ? v.rows[0].piece : v.piece || [1, 4])[1], r = v.ends_right, out = [];
  if (Array.isArray(r)) return r.map(function (p) { return [String(p[0]), String(p[1])]; });
  if (r === 'any') { for (var i = 0; i < ends.length; i++) for (var j = i + 1; j < ends.length; j++) if (Math.abs(Math.abs(+ends[i].at - +ends[j].at) - d) < 1e-9) out.push([String(ends[i].label), String(ends[j].label)]); return out; }
  var a = ends.filter(function (x) { return +x.at === 0 || +x.at === d; }).map(function (x) { return String(x.label); }); return a.length ? [a] : [];
}
function validate(model, values) { var f = LIMITS[model]; if (!f) return ['no model ' + model]; try { return f(values || {}); } catch (e) { return ['the values could not be read: ' + e.message]; } }
var PRESETS = {
  'MO-10': [['G4 Q89: 1/2 of a dhokla', { whole: 'circle', parts: 2, taken: 1 }], ['G4 Q90: a dhokla shared by 3', { whole: 'circle', parts: 3, taken: 1 }], ['G4 Q41: a dhokla shared by 4', { whole: 'circle', parts: 4, taken: 1 }], ['G4 Q3: six pieces of 1/6 make a dhokla', { whole: 'circle', parts: 6, taken: 6 }], ['G5 Q1: a chocolate of 6 squares shared by 2', { whole: 'grid', rows: 2, cols: 3, taken: 3 }],
    /* stage 2 (9-10 Nov): one preset per widening, each from a real question it unlocks */
    ['NEW-G4-795.5-R2: a rangoli in 8, one part printed shaded (given)', { whole: 'circle', parts: 8, given: 'shaded', taken: [2], material: 'plain' }],
    ['BOOK-Q-43974-p85s8-5: one piece out of its gap (given, out, back)', { whole: 'circle', parts: 3, given: 'cut', out: 1, taken: [1], material: 'plain' }],
    ['NEW-G4-795.7-R1: yellow, pink and blue squares (groups)', { whole: 'grid', rows: 3, cols: 3, given: 'shaded', groups: [{ id: 'yellow', keys: [0, 1, 3, 6], hue: 'gold' }, { id: 'pink', keys: [2, 4, 5], hue: 'pink' }, { id: 'blue', keys: [7, 8], hue: 'azure' }] }],
    ["NEW-G4-796.1-T1: which roti is one friend's share? (row)", { given: 'shaded', ask: [1, 3], wholes: [{ label: 'A', whole: 'circle', parts: 3, taken: [0, 1] }, { label: 'B', whole: 'circle', parts: 4, taken: [0] }, { label: 'C', whole: 'circle', parts: 3, taken: [0] }, { label: 'D', whole: 'circle', parts: 3, taken: 3 }] }],
    ['BOOK-Q-43974-p89s1-d1-1: topping numbers printed on the dosa (labels)', { whole: 'circle', parts: 6, given: 'cut', material: 'plain', labels: ['1', '2', '1', '1', '2', '1'], groups: [{ id: 'paneer', keys: [0, 2, 3, 5], hue: 'gold', label: 'Chilli paneer' }], writeRest: false }],
    ['BOOK-Q-43974-p86s7-jasmine: the garden beds, named, with flowers (labels, decor)', { whole: 'bar', parts: 5, given: 'cut', material: 'plain', labels: ['Rose', 'Mogra', 'Rose', 'Marigold', 'Jasmine'], decor: [{ on: 0, icon: 'flower', role: 'emphasis' }, { on: 1, icon: 'flower', role: 'surface2' }, { on: 2, icon: 'flower', role: 'emphasis' }, { on: 3, icon: 'flower' }, { on: 4, icon: 'flower', role: 'surface2' }], groups: [{ id: 'jasmine', keys: [4], hue: 'teal' }], writeRest: false }],
    ['NEW-G4-791.3-S5: whose pieces are equal? (unequal, check)', { given: 'cut', per: 3, ask: 'equal', wholes: [{ label: 'R', whole: 'bar', parts: 2, taken: 1 }, { label: 'A', whole: 'circle', parts: 4, taken: 1 }, { label: 'M', whole: 'bar', at: [0.68], taken: 1 }, { label: 'K', whole: 'circle', parts: 4, taken: 1 }, { label: 'S', whole: 'bar', parts: 2, taken: 1 }] }],
    ['NEW-G4-795.8-R2: a triangle of 9 triangles, the top 4 shaded (trigrid)', { whole: 'trigrid', rows: 3, given: 'shaded', taken: [0, 1, 2, 3] }],
    ['BOOK-Q-43974-p95s1-4-f1: a honeycomb of 6, blue and orange (tiles)', { whole: 'tiles', given: 'shaded', tiles: ['M25.98 0L51.96 15L51.96 45L25.98 60L0 45L0 15Z', 'M77.94 0L103.92 15L103.92 45L77.94 60L51.96 45L51.96 15Z', 'M129.9 0L155.88 15L155.88 45L129.9 60L103.92 45L103.92 15Z', 'M51.96 45L77.94 60L77.94 90L51.96 105L25.98 90L25.98 60Z', 'M103.92 45L129.9 60L129.9 90L103.92 105L77.94 90L77.94 60Z', 'M155.88 45L181.87 60L181.87 90L155.88 105L129.9 90L129.9 60Z'], groups: [{ id: 'orange', keys: [0, 3], hue: 'gold' }, { id: 'blue', keys: [1, 2, 4, 5], hue: 'azure' }] }],
    ['NEW-G4-796.4-R11: a roti cut through the centre in three rounds (cuts)', { whole: 'circle', cuts: [2, 2, 2], taken: 3, material: 'pizza' }],
    ['NEW-G4-795.10-R1: the shaded squares here and there, gathered (gather)', { whole: 'grid', rows: 3, cols: 4, given: 'shaded', taken: [0, 1, 7, 8, 10], gather: true }],
    ['BOOK-Q-43974-p85s1-2-9p-shade: a dhokla in 9, each part tappable (pads)', { whole: 'circle', parts: 9, given: 'cut', taken: 1, material: 'plain' }],
    ['795.5-R5 (round 2, row): four foods, each its own material', { given: 'shaded', wholes: [{ label: 'A', whole: 'circle', parts: 8, taken: [2], material: 'pizza' }, { label: 'B', whole: 'grid', rows: 2, cols: 3, taken: [4], material: 'cake' }, { label: 'C', whole: 'circle', parts: 6, taken: [0], material: 'chapati' }, { label: 'D', whole: 'grid', rows: 2, cols: 4, taken: [5], material: 'chikki' }] }],
    ['p87s7-1-a (round 3): the garden strip of 7, each part tappable (pads up and down by turns)', { whole: 'bar', parts: 7, given: 'cut', taken: [0] }],
    ['p89s7-b (round 3, row): dosas of 9, 8, 7 and 6 parts, each part tappable through its pad', { given: 'cut', per: 2, wholes: [{ label: 'A', whole: 'circle', parts: 9, tap: true, taken: 0 }, { label: 'B', whole: 'circle', parts: 8, tap: true, taken: 0 }, { label: 'C', whole: 'circle', parts: 7, tap: true, taken: 0 }, { label: 'D', whole: 'circle', parts: 6, tap: true, taken: 0 }] }],
    ['795.10-R3 (round 2, row): Asha\'s and Bilal\'s tiles, each one\'s painted squares gathered beside it (gather:A)', { given: 'shaded', wholes: [{ label: 'A', whole: 'grid', rows: 3, cols: 3, taken: [0, 2, 4, 8], gather: true }, { label: 'B', whole: 'grid', rows: 4, cols: 4, taken: [1, 6, 9, 12, 15], gather: true }] }]],
  'MO-07': [['G4 Q6: 1/9 and 1/6', { a: [1, 9], b: [1, 6] }], ['G4 Q7: shared by 9 or by 11', { a: [1, 9], b: [1, 11] }], ['G4 Q8: shared by 6 or by 8', { a: [1, 6], b: [1, 8] }], ['G4 Q51: a 1/3 piece and a 1/7 piece', { a: [1, 3], b: [1, 7] }], ['G5 Q14: 5/8 and 3/6', { a: [5, 8], b: [3, 6] }]],
  /* 9 Nov, stage 2: the wall as the question prints it (W-MO-07-1) and the lay on it (W-MO-07-2), from real questions */
  'MO-07:wall': [['BOOK-Q-43974-p93s2-1: how many 1/4s are equal to 1/2 (the printed chart, laid)', { rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], given: true, labels: true, lays: [{ move: [3, 2], onto: [1, 0] }] }],
    ['NEW-G4-798.6-R1: which sets cover the 1/2 piece exactly (one lay a set)', { rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], given: true, labels: true, shade: [{ row: 1, from: 0, n: 1 }], lays: [{ id: 'A', move: [7, 4], onto: [1, 0] }, { id: 'B', move: [7, 3], onto: [1, 0] }, { id: 'C', move: [5, 3], onto: [1, 0] }, { id: 'D', move: [9, 4], onto: [1, 0] }, { id: 'E', move: [2, 2], onto: [1, 0] }] }],
    ['BOOK-Q-43974-p93s2-6: tap every row whose pieces fit under the first 1/3', { rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], given: true, labels: true, shade: [{ row: 2, from: 0, n: 1 }], tap: 'rows', lays: [{ move: [8, 3], onto: [2, 0] }] }],
    ['NEW-G4-798.5-R13: tap the 1/6 pieces under the shaded middle 1/3', { rows: [3, 6], given: true, labels: true, shade: [{ row: 0, from: 1, n: 1 }], tap: 'pieces', lays: [{ move: [1, 2, 2], onto: [0, 1] }] }],
    ['NEW-G4-791.6-S5: seven pieces of 1/8 laid on the whole', { rows: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], given: true, labels: true, lays: [{ move: [7, 7], onto: [0, 0] }] }],
    ['G4-35661-0858: 1/3 = ?/9 (two printed bars)', { rows: [3, 9], given: true, shade: [1], lays: [{ move: [1, 3], onto: [0, 0] }] }],
    ['G6 M3: 1/2 = 2/4 = 4/8 (built: copy, cut, shade)', { rows: [2, 4, 8], shade: [1, 2, 4] }],
    ['NEW-G4-798.5-R12 (round 2): the 1/2 piece rests shaded; tap the 1/6 pieces under it (given shaded)', { rows: [2, 6], given: 'shaded', labels: true, shade: [{ row: 0, from: 0, n: 1 }], tap: 'pieces', lays: [{ move: [1, 3], onto: [0, 0] }] }],
    ['NEW-G4-798.5-R7 (round 2): sixths, then ninths, laid on a third, each lay written (write:A, write:B)', { rows: [3, 6, 9], given: true, labels: true, shade: [{ row: 0, from: 0, n: 1 }], lays: [{ id: 'A', move: [1, 2], onto: [0, 0] }, { id: 'B', move: [2, 3], onto: [0, 0] }] }],
    ['NEW-G4-799.3-R5 (round 2): three claim cards, one true; tap it (cards tied to lays)', { rows: [4, 8, 3, 9, 6, 10], given: true, labels: true, lays: [{ id: 'G', move: [1, 2], onto: [0, 0, 2] }, { id: 'H', move: [3, 4], onto: [2, 0, 2] }, { id: 'I', move: [5, 5], onto: [4, 0, 3] }], cards: [{ who: 'Gopi', lay: 'G' }, { who: 'Hema', lay: 'H' }, { who: 'Ira', lay: 'I' }], tap: 'cards' }],
    ['NEW-G4-793.6-R9 (round 2): the friends\' rows lettered P, A to E, each first piece shaded at rest (letters)', { rows: [8, 10, 3, 9, 7, 11], given: 'shaded', shade: [1, 1, 1, 1, 1, 1], letters: ['P', 'A', 'B', 'C', 'D', 'E'] }]],
  /* 9 Nov, stage 2: the rows variant (M3's W-MO07-1 to -7), one preset a widening, from real questions */
  'MO-07:rows': [['NEW-G4-793.4-R5: a 1/8 kit piece laid on a 1/3 piece, points together (focus, lay, show pieces)', { whole: 'circle', show: 'pieces', rows: [{ f: [1, 3], hue: 'azure' }, { f: [1, 8], hue: 'grape' }], lay: { align: 'edge' } }],
    ['NEW-G4-793.3-R10: two rotis in 6 and 9, tap the bigger shaded piece (circles)', { whole: 'circle', material: 'roti', rows: [{ f: [1, 6] }, { f: [1, 9] }], tap: 'shaded' }],
    ['BOOK-Q-43974-p84s6-1: one dhokla shared by 2, 3, 4, then 5 (a chain)', { material: 'dhokla', chain: true, rows: [{ f: [1, 2] }, { f: [1, 3] }, { f: [1, 4] }, { f: [1, 5] }] }],
    ['NEW-G4-794.1-R1: one cucumber shared by 2, 3, then 5; Jeet\'s piece (material, decor, who)', { material: 'cucumber', chain: true, decor: [{ d: 'M9 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM19 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM29 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM39 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM49 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM59 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM69 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM79 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0ZM89 50a1.2 10 0 1 0 2.4 0a1.2 10 0 1 0 -2.4 0Z', role: 'muted' }], rows: [{ f: [1, 2], who: 'J' }, { f: [1, 3], who: 'J' }, { f: [1, 5], who: 'J' }] }],
    ['NEW-G4-793.5-R15: M, N, O share one roti; P, Q, R, S another; tap who gets more (sharers)', { whole: 'circle', material: 'roti', rows: [{ f: [1, 3], sharers: ['M', 'N', 'O'] }, { f: [1, 4], sharers: ['P', 'Q', 'R', 'S'] }], tap: 'sharers' }],
    ['NEW-G4-794.2-R5: tap the two drawings of the one roti, for 3 and for 6 (size, unequal cuts)', { whole: 'circle', material: 'roti', rows: [{ f: [1, 3], label: 'P' }, { f: [1, 6], label: 'Q', size: 0.6 }, { f: [1, 6], label: 'R', cuts: [0.1, 0.3, 0.42, 0.62, 0.8] }, { f: [1, 6], label: 'S' }], tap: 'rows', want: 'fair' }],
    ['NEW-G4-793.6-R3: four pairs A to D from one sheet (groups)', { groups: [{ label: 'A', rows: [0, 1] }, { label: 'B', rows: [2, 3] }, { label: 'C', rows: [4, 5] }, { label: 'D', rows: [6, 7] }], rows: [{ f: [1, 2] }, { f: [1, 6] }, { f: [1, 10] }, { f: [1, 3] }, { f: [1, 4] }, { f: [1, 11] }, { f: [1, 9] }, { f: [1, 5] }] }],
    ['NEW-G4-794.2-R5 (round 2): the four rotis printed cut, tap the two fair drawings (given cut)', { whole: 'circle', material: 'roti', given: 'cut', rows: [{ f: [1, 3], label: 'P' }, { f: [1, 6], label: 'Q', size: 0.625 }, { f: [1, 6], label: 'R', cuts: [0.111, 0.306, 0.472, 0.653, 0.833] }, { f: [1, 6], label: 'S' }], tap: 'rows', want: 'fair' }],
    ['NEW-G4-794.1-R6 (round 2): tap every picture where Kavya\'s piece is smaller than before (want smaller_than_before, join)', { material: 'chocolate', chain: true, join: true, tap: 'rows', want: 'smaller_than_before', rows: [{ f: [1, 2], sharers: ['K', 'M'] }, { f: [1, 3], sharers: ['K', 'M', 'B'] }, { f: [1, 3], sharers: ['K', 'M', 'B'] }, { f: [1, 5], sharers: ['K', 'M', 'B', 'Na', 'Ni'] }] }],
    ['NEW-G4-794.1-R7 (round 2): Uncle joins, Baby sleeps apart; tap every person whose slice gets smaller (a person in two rows, apart tappable, join:1)', { whole: 'circle', material: 'pizza', join: true, tap: 'sharers', want: 'smaller_than_before', rows: [{ f: [1, 4], sharers: ['A', 'Bi', 'C', 'D'], apart: ['Ba'] }, { f: [1, 5], sharers: ['A', 'Bi', 'C', 'D', 'U'], apart: ['Ba'] }] }],
    ['NEW-G4-794.1-R5 (round 2): one sugarcane shared by 2, 4, 5, then 8; the times Mehul\'s piece gets smaller numbered (count)', { material: 'sugarcane', chain: true, join: true, count: 'smaller', rows: [{ f: [1, 2], sharers: ['Me', 'Pa'] }, { f: [1, 4], sharers: ['Me', 'Pa', 'Ca', 'Cb'] }, { f: [1, 5], sharers: ['Me', 'Pa', 'Ca', 'Cb', 'Ch'] }, { f: [1, 8], sharers: ['Me', 'Pa', 'Ca', 'Cb', 'Ch', 'Fa', 'Fb', 'Fc'] }] }],
    ['NEW-G4-793.3-R4 (round 2): a small cake for 5 and a big one for 8, printed cut and shaded (given shaded with size); the fix copy:1', { whole: 'circle', material: 'cake', given: 'shaded', rows: [{ f: [1, 8] }, { f: [1, 5], size: 0.583 }] }],
    ['NEW-G4-793.4-R1 option B (round 2): the 1/6 piece laid on the 1/4, points together, at rest (lay.rest, names)', { whole: 'circle', show: 'pieces', names: true, rows: [{ f: [1, 4], hue: 'azure' }, { f: [1, 6], hue: 'grape' }], lay: { align: 'edge', rest: true } }],
    ['NEW-G4-793.4-R4 (round 2): a 1/9 piece laid on a 1/5, at rest; tap the 1/9 piece (tap laid, want smaller)', { whole: 'circle', show: 'pieces', rows: [{ f: [1, 5], hue: 'gold' }, { f: [1, 9], hue: 'azure' }], lay: { rest: true }, tap: 'laid', want: 'smaller' }],
    ['NEW-G4-793.4-R3 (round 2): kit pieces named at rest; tap every piece smaller than the 1/4 (names, want smaller_than_ref)', { whole: 'circle', show: 'pieces', names: true, ref: 0, given: 'shaded', rows: [{ f: [1, 4], hue: 'azure' }, { f: [1, 2] }, { f: [1, 3] }, { f: [1, 5] }, { f: [1, 6] }, { f: [1, 8] }], tap: 'shaded', want: 'smaller_than_ref' }],
    ['NEW-G4-793.3-R10 (round 2): rotis in 6 and 9, tap the bigger shaded piece among all the pieces (circles of 9 parts tappable)', { whole: 'circle', material: 'roti', given: 'shaded', rows: [{ f: [1, 6] }, { f: [1, 9] }], tap: 'pieces' }],
    ['NEW-G4-793.4-R8: Gauri\'s yellow circle in 7 and teal circle in 5, the two pieces laid below (lay.rest below); count the yellow circle\'s pieces (number:0)', { whole: 'circle', rows: [{ f: [1, 7], hue: 'gold' }, { f: [1, 5], hue: 'teal' }], lay: { rest: 'below' } }]],
  'MO-01': [['G5 Q13: 7/8 and 8/6', { from: 0, to: 2, landmarks: [[1, 2], 1], points: [[7, 8, 'teal'], [8, 6, 'pink']] }], ['G5 Q14: 5/8 and 3/6', { from: 0, to: 1, landmarks: [[1, 2]], points: [[5, 8, 'teal'], [3, 6, 'pink']] }], ['G5 Q15: 1/3 and 5/9', { from: 0, to: 1, landmarks: [[1, 2]], points: [[1, 3, 'teal'], [5, 9, 'pink']] }], ['G5 Q16: 15/5 and 16/4', { from: 0, to: 4, landmarks: [1, 2, 3], points: [[15, 5, 'teal'], [16, 4, 'pink']] }]],
  'MO-02': [['G5 Q6: 5 pieces of 1/2 paratha', { wholes: 3, cutInto: 2, taken: 5, group: true, pass: false }], ['G5 Q11: 7 pieces of 1/2 paratha', { wholes: 4, cutInto: 2, taken: 7, group: true, pass: false }], ['G5 Q5: parathas cut in quarters', { wholes: 2, cutInto: 4, taken: 5, group: true, pass: false }], ['G5 Q8: pizzas in thirds, one slice passed on', { wholes: 2, cutInto: 3, taken: 4, group: true, pass: true }]],
  'MO-03': [['G7 style: 1/2 of 1/3', { rows: 2, cols: 3, shadeRows: 1, shadeCols: 1 }], ['G7 style: 2/3 of 1/2', { rows: 3, cols: 2, shadeRows: 2, shadeCols: 1 }], ['G7 style: 1/2 of 1/2', { rows: 2, cols: 2, shadeRows: 1, shadeCols: 1 }]],
  'MO-04': [['G7 style: 3/5 of the tank is 360 km', { units: 5, known: 3, value: 360, unit: 'km', name: 'Tank' }], ['G7 style: 1/4 of a sack is 25 kg', { units: 4, known: 1, value: 25, unit: 'kg', name: 'Sack' }], ['G7 style: 2/3 of a jug is 8 litres', { units: 3, known: 2, value: 8, unit: 'litres', name: 'Jug' }]],
  'MO-05': [['G4 Q1: a square into halves', { shape: 'square', cuts: [0.25, 0.5, 0.75], answer: 1 }], ['G4 Q2: a rectangle into halves', { shape: 'rect', cuts: [0.25, 0.5, 0.75], answer: 1 }], ['G4 Q19: a flower into halves (drawn as a circle)', { shape: 'circle', cuts: [0.22, 0.5, 0.78], answer: 1 }], ['G4 Q21: a shape into halves (drawn as a triangle)', { shape: 'triangle', cuts: [0.22, 0.5, 0.78], answer: 1 }],
    /* LO L-NM-789 (9 Nov): the question's own outline, any straight cut */
    ['L-NM-789: which line cuts the star into halves', { outline: 'M150 35 L177.4 82.5 L232.3 82.5 L204.8 130 L232.3 177.5 L177.4 177.5 L150 225 L122.6 177.5 L67.7 177.5 L95.2 130 L67.7 82.5 L122.6 82.5 Z', box: [0, 0, 300, 250], cuts: [[150, 20, 150, 240], [112, 20, 112, 240], [118, 30, 196, 230]], labels: ['P', 'Q', 'T'], answer: 0, ask: true }],
    ['L-NM-789: a heart cut straight across: halves?', { outline: 'M100 180C40 130 0 95 0 55C0 25 22 5 50 5C72 5 90 18 100 35C110 18 128 5 150 5C178 5 200 25 200 55C200 95 160 130 100 180Z', cuts: [[0, 48, 200, 132]], given: true, halves: false }],
    ['L-NM-789: a kite cut on its diagonal: halves?', { outline: 'M100 0L200 100L100 200L0 100Z', cuts: [[0, 100, 200, 100]], given: true, halves: true }],
    ['L-NM-789: which shapes are cut into halves', { shapes: MO5_ROW }],
    ['L-NM-789: join two dots to cut the leaf into halves', { outline: 'M30 150 C39 58.2 109.9 2.5 193.8 35.3 C195.9 125.4 119.3 172.9 30 150 Z', dots: [[30, 150], [53.5, 78.6], [92.9, 40], [145.4, 25.8], [193.8, 35.3], [186.2, 84], [154.8, 128.5], [105.2, 152.4]], join: true, answer: [[0, 4]] }],
    ['L-NM-789: tap every line that makes halves', { outline: 'M0 0H200V200H0Z', cuts: [[0, 0, 200, 200], [100, -10, 100, 210], [0, 200, 200, 0], [140, -10, 140, 210]], labels: ['P', 'Q', 'R', 'S'], answer: [0, 1, 2], ask: true }],
    /* LO L-NM-789, second widening (9 Nov): halves seen by turning, a shape cut twice, rows of up to 8 with printed examples and titles, a printed sheet with its parts marked */
    ['L-NM-789: a door card cut on its diagonal: halves? (turn)', { outline: 'M0 0H100V200H0Z', cuts: [[0, 0, 100, 200]], given: true, check: 'turn', halves: true }],
    ['L-NM-789: Jaya has cut: which of these are halves?', { groups: [{ title: 'Jaya has cut:', from: 0, to: 1 }, { title: 'Which of these?', from: 2, to: 5 }], shapes: [
      { outline: 'M0 0H160V100H0Z', cut: [80, -10, 80, 110], halves: true },
      { outline: 'M0 0H160V100H0Z', cut: [0, 0, 160, 100], check: 'turn', halves: true },
      { outline: 'M0 0H160V100H0Z', cut: [0, 100, 160, 0], check: 'turn', label: 'A', halves: true },
      { outline: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z', cuts: [[33, -10, 33, 110], [67, -10, 67, 110]], label: 'B', halves: false },
      { outline: 'M0 0H160V100H0Z', cut: [55, -10, 55, 110], label: 'C', halves: false },
      { outline: 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z', cut: [-10, 50, 110, 50], label: 'D', halves: true }] }],
    ["L-NM-789: Ikra's sheet, its parts marked: halves?", { outline: 'M0 0H240V160H0Z', cuts: [[120, -10, 120, 170]], given: true, halves: true, marks: [[120, 80, 240, 80]], partLabels: [{ x: 60, y: 80, text: 'One Half' }, { x: 180, y: 40, text: 'One Quarter' }, { x: 180, y: 120, text: 'One Quarter' }] }],
    ['L-NM-789: tap every line that makes halves (fold or turn)', { outline: 'M0 0H240V140H0Z', cuts: [[120, -10, 120, 150], [0, 0, 240, 140], [80, -10, 80, 150]], checks: ['fold', 'turn', 'fold'], labels: ['P', 'Q', 'R'], answer: [0, 1], ask: true }],
    /* stage 1 kit (9 Nov): try each line (one rectangle, five lines: P, Q, R make halves), loose pieces laid one on another, and decor that makes a shape look like its object */
    ['CBSE-Q-991011: try each line, P to T (try)', {"outline": "M60 40 L380 40 L380 200 L60 200 Z", "box": [0, 0, 440, 240], "cuts": [[220, 28, 220, 212], [48, 120, 392, 120], [49.3, 34.6, 390.7, 205.4], [120, 28, 120, 212], [48, 175, 392, 175]], "labels": ["P", "Q", "R", "S", "T"], "checks": ["fold", "fold", "turn", "fold", "fold"], "answer": [0, 1, 2], "ask": true}],
    ["NEW-G4-789.1-K2: which piece can be Ali's? (pieces)", MO5_PIECES],
    ["NEW-G4-789.2-K1: Rohan's apple, its stem and leaf (decor)", {"outline": "M202.5 50.5 L194.7 48.3 L186.7 46.8 L178.5 46.1 L170.4 46.1 L162.3 46.9 L154.3 48.5 L146.5 50.9 L138.9 53.9 L131.7 57.7 L124.9 62.1 L118.5 67.2 L112.6 72.8 L107.3 79.0 L102.5 85.7 L98.5 92.7 L95.1 100.2 L92.5 107.9 L90.5 115.8 L89.4 123.9 L89.0 132.0 L89.4 140.1 L90.5 148.2 L92.5 156.1 L95.1 163.8 L98.5 171.3 L102.5 178.3 L107.3 185.0 L112.6 191.2 L118.5 196.8 L124.9 201.9 L131.7 206.3 L138.9 210.1 L146.5 213.1 L154.3 215.5 L162.3 217.1 L170.4 217.9 L178.5 217.9 L186.7 217.2 L194.7 215.7 L202.5 213.5 L207.5 211.6 L212.4 209.4 L217.2 207.0 L221.8 204.2 L226.2 201.1 L230.4 197.8 L234.3 194.2 L238.1 190.4 L241.6 186.4 L244.9 182.1 L247.9 177.7 L250.6 173.1 L253.0 168.3 L255.1 163.4 L256.9 158.3 L258.3 153.2 L259.5 148.0 L260.3 142.7 L260.8 137.4 L261.0 132.0 L260.8 126.6 L260.3 121.3 L259.5 116.0 L258.3 110.8 L256.9 105.7 L255.1 100.6 L253.0 95.7 L250.6 90.9 L247.9 86.3 L244.9 81.9 L241.6 77.6 L238.1 73.6 L234.3 69.8 L230.4 66.2 L226.2 62.9 L221.8 59.8 L217.2 57.0 L212.4 54.6 L207.5 52.4 Z", "box": [0, 0, 360, 250], "cuts": [[202.5, 30, 202.5, 235]], "given": true, "halves": false, "decor": [{"d": "M175 48Q177 32 183 24", "role": "ink", "line": true}, {"d": "M179 34Q197 16 213 28Q195 42 179 34Z", "role": "teal"}]}],
    /* stage 2 (10 Nov), W-MO05-5: parts tapped and shaded after the cut, in 1 to 3 kit tints; printed shading */
    ["BOOK-Q-43974-p95s1-5-f1: tap the lines, cut, then shade 2/3 (tap parts, shade)", {"outline": "M40 40 L200 40 L200 160 L40 160 Z", "box": [0, 0, 270, 200], "cuts": [[40, 80, 200, 80], [80, 40, 80, 160], [40, 120, 200, 120], [120, 40, 120, 160]], "labels": ["P", "Q", "R", "S"], "answer": [0, 2], "ask": true, "tap": "parts", "shade": [{"parts": ["p0", "p1"]}], "decor": [{"d": "M37 40a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM37 80a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM37 120a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM37 160a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM77 40a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM77 80a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM77 120a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM77 160a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM117 40a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM117 80a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM117 120a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM117 160a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM157 40a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM157 80a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM157 120a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM157 160a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM197 40a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM197 80a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM197 120a3 3 0 1 0 6 0a3 3 0 1 0 -6 0ZM197 160a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z", "role": "line"}]}],
    ["NEW-G4-796.3-R9: a chikki bar, 1/3 sesame and 2/3 peanut (joins 2, two tints)", {"outline": "M20 40 H340 V150 H20 Z", "box": [0, 0, 360, 196], "dots": [[70.7, 40], [126.7, 40], [180, 40], [233.3, 40], [290, 40], [70.7, 150], [126.7, 150], [180, 150], [233.3, 150], [290, 150]], "join": true, "joins": 2, "answer": [[[1, 6], [3, 8]]], "tap": "parts", "shade": [{"parts": ["p0"], "role": "teal", "name": "sesame"}, {"parts": ["p1", "p2"], "role": "gold", "name": "peanut"}], "decor": [{"d": "M146 70a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM186 95a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM161 125a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM206 70a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM256 110a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM296 80a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM246 135a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM314 128a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM201 128a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM276 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", "role": "muted"}, {"d": "M35 60l6 3M60 80l6 3M90 62l6 3M45 110l6 3M80 120l6 3M100 95l6 3M55 135l6 3M105 135l6 3", "role": "ink", "line": true}]}],
    ["NEW-G4-790.1-K2: Leela's card in 4 strips, Ravi's strip printed shaded (given shade)", {"outline": "M105 26 L255 26 L255 176 L105 176 Z", "box": [90, 12, 180, 178], "cuts": [[142.5, 26, 142.5, 176], [180, 26, 180, 176], [217.5, 26, 217.5, 176]], "given": true, "shade": [{"parts": ["p0"], "given": true, "name": "Ravi"}], "decor": [{"d": "M158 101a22 22 0 1 0 44 0a22 22 0 1 0 -44 0ZM208.0 101.0A16 8 0 1 0 240.0 101.0A16 8 0 1 0 208.0 101.0ZM199.8 120.8A16 8 45 1 0 222.4 143.4A16 8 45 1 0 199.8 120.8ZM180.0 129.0A16 8 90 1 0 180.0 161.0A16 8 90 1 0 180.0 129.0ZM160.2 120.8A16 8 135 1 0 137.6 143.4A16 8 135 1 0 160.2 120.8ZM152.0 101.0A16 8 180 1 0 120.0 101.0A16 8 180 1 0 152.0 101.0ZM160.2 81.2A16 8 225 1 0 137.6 58.6A16 8 225 1 0 160.2 81.2ZM180.0 73.0A16 8 270 1 0 180.0 41.0A16 8 270 1 0 180.0 73.0ZM199.8 81.2A16 8 315 1 0 222.4 58.6A16 8 315 1 0 199.8 81.2Z", "role": "line", "line": true}]}],
    /* stage 2 (10 Nov), W-MO05-2: row shapes with 1 to 16 cuts, their own lines to tap, a computed equal mark, parts shaded per shape */
    ["BOOK-Q-43974-p81s1-2: five rectangles, each its own lines to tap; cut:A cuts A's (lines per shape)", {"shapes": [{"outline": "M0 0H160V90H0Z", "label": "A", "lines": [[80, 0, 80, 90], [0, 45, 160, 45], [53.3, 0, 53.3, 90], [0, 0, 80, 90]], "answer": [0, 1]}, {"outline": "M0 0H160V90H0Z", "label": "B", "lines": [[40, 0, 40, 90], [80, 0, 80, 90], [120, 0, 120, 90], [0, 30, 160, 30]], "answer": [0, 1, 2]}, {"outline": "M0 0H160V90H0Z", "label": "C", "lines": [[0, 22.5, 160, 22.5], [0, 45, 160, 45], [0, 67.5, 160, 67.5], [33.3, 0, 33.3, 90]], "answer": [0, 1, 2]}, {"outline": "M0 0H160V90H0Z", "label": "D", "lines": [[80, 0, 80, 90], {"pts": [[0, 90], [80, 0]]}, {"pts": [[80, 90], [160, 0]]}, [53.3, 0, 53.3, 90]], "answer": [0, 1, 2]}, {"outline": "M0 0H160V90H0Z", "label": "E", "lines": [[0, 45, 160, 45], [0, 45, 160, 0], [0, 90, 160, 45], [53.3, 0, 53.3, 90]], "answer": [0, 1, 2]}], "answer": ["A", "B", "C", "D", "E"]}],
    ["BOOK-Q-43974-p87s7-1-b: four garden strips, 6 to 8 cuts; C's parts tapped in three tints (layout column, shade per shape)", {"layout": "column", "shapes": [{"outline": "M0 0H420V36H0Z", "label": "A", "cuts": [[54, -4, 54, 40], [144, -4, 144, 40], [180, -4, 180, 40], [252, -4, 252, 40], [294, -4, 294, 40], [378, -4, 378, 40]], "mark": "equal"}, {"outline": "M0 0H420V36H0Z", "label": "B", "cuts": [[70, -4, 70, 40], [140, -4, 140, 40], [210, -4, 210, 40], [280, -4, 280, 40], [350, -4, 350, 40]], "mark": "equal"}, {"outline": "M0 0H420V36H0Z", "label": "C", "cuts": [[60, -4, 60, 40], [120, -4, 120, 40], [180, -4, 180, 40], [240, -4, 240, 40], [300, -4, 300, 40], [360, -4, 360, 40]], "mark": "equal", "tap": "parts", "shade": [{"parts": ["p0", "p1", "p2"], "name": "Lily", "role": "teal"}, {"parts": ["p3", "p4"], "name": "Marigold", "role": "gold"}, {"parts": ["p5", "p6"], "name": "Periwinkle", "role": "emphasis"}]}, {"outline": "M0 0H420V36H0Z", "label": "D", "cuts": [[52.5, -4, 52.5, 40], [105.0, -4, 105.0, 40], [157.5, -4, 157.5, 40], [210.0, -4, 210.0, 40], [262.5, -4, 262.5, 40], [315.0, -4, 315.0, 40], [367.5, -4, 367.5, 40]], "mark": "equal"}], "answer": ["C"]}],
    /* stage 2 (10 Nov), W-MO05-1 and W-MO05-3, one face engine: cuts that stop at a cut or a point, radii, bent cuts; a part laid on any part */
    ["BOOK-Q-43974-p89s7-a: four dosas, C in thirds by radii from the centre; tap C, then its parts for two toppings (drawn cuts that stop)", {"shapes": [{"outline": "M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z", "label": "A", "cuts": [[50, -5, 50, 105], [-5, 50, 105, 50]], "mark": "equal", "decor": [{"d": "M30 30q4 -3 8 0M62 24q4 -3 8 0M70 62q4 -3 8 0M36 66q4 -3 8 0M52 44q4 -3 8 0M24 52q4 -3 8 0M74 40q4 -3 8 0", "role": "muted", "line": true}]}, {"outline": "M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z", "label": "B", "cuts": [{"pts": [[50.0, 0.0], [50, 50], [100.0, 50.0]]}, {"pts": [[50, 50], [6.7, 75.0]]}], "mark": "equal", "decor": [{"d": "M30 30q4 -3 8 0M62 24q4 -3 8 0M70 62q4 -3 8 0M36 66q4 -3 8 0M52 44q4 -3 8 0M24 52q4 -3 8 0M74 40q4 -3 8 0", "role": "muted", "line": true}]}, {"outline": "M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z", "label": "C", "cuts": [{"pts": [[50.0, 0.0], [50, 50], [93.3, 75.0]]}, {"pts": [[50, 50], [6.7, 75.0]]}], "mark": "equal", "tap": "parts", "decor": [{"d": "M30 30q4 -3 8 0M62 24q4 -3 8 0M70 62q4 -3 8 0M36 66q4 -3 8 0M52 44q4 -3 8 0M24 52q4 -3 8 0M74 40q4 -3 8 0", "role": "muted", "line": true}], "shade": [{"parts": ["p0", "p1"], "name": "onion", "role": "gold"}, {"parts": ["p2"], "name": "potato", "role": "teal"}]}, {"outline": "M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z", "label": "D", "cuts": [[-5, 50, 105, 50]], "halves": true, "decor": [{"d": "M30 30q4 -3 8 0M62 24q4 -3 8 0M70 62q4 -3 8 0M36 66q4 -3 8 0M52 44q4 -3 8 0M24 52q4 -3 8 0M74 40q4 -3 8 0", "role": "muted", "line": true}]}], "answer": ["C"]}],
    ["BOOK-Q-43974-p94s1-1-f3: Bablu's square, lines down that stop at the line across; the shaded piece laid on each piece (stop at a cut, lays of parts)", {"outline": "M20 20 H180 V220 H20 Z", "box": [0, 0, 200, 240], "cuts": [[10, 180, 190, 180], {"pts": [[73.3, 20], [73.3, 180]]}, {"pts": [[126.7, 20], [126.7, 180]]}], "given": true, "tap": "parts", "shade": [{"parts": ["p0"], "given": true, "role": "take"}, {"parts": ["p1", "p2"], "role": "teal", "name": "same"}], "lays": [{"move": "p0", "onto": "p1", "id": "B"}, {"move": "p0", "onto": "p2", "id": "C"}, {"move": "p0", "onto": "p3", "turn": 90, "id": "D"}]}],
    ["NEW-G4-790.4-S4: Kabir's two square rotis; roti 2's strip turned and laid on roti 1's (a part laid on a part of another shape)", {"shapes": [{"outline": "M0 0H150V150H0Z", "label": "1", "cuts": [[37.5, -5, 37.5, 155], [75, -5, 75, 155], [112.5, -5, 112.5, 155]], "mark": "equal", "decor": [{"d": "M20 25q5 -4 10 0M95 20q5 -4 10 0M60 60q5 -4 10 0M120 70q5 -4 10 0M30 110q5 -4 10 0M85 120q5 -4 10 0M50 90q5 -4 10 0", "role": "muted", "line": true}]}, {"outline": "M0 0H150V150H0Z", "label": "2", "cuts": [[-5, 37.5, 155, 37.5], [-5, 75, 155, 75], [-5, 112.5, 155, 112.5]], "mark": "equal", "decor": [{"d": "M20 25q5 -4 10 0M95 20q5 -4 10 0M60 60q5 -4 10 0M120 70q5 -4 10 0M30 110q5 -4 10 0M85 120q5 -4 10 0M50 90q5 -4 10 0", "role": "muted", "line": true}]}], "lays": [{"move": "2.p0", "onto": "1.p0", "turn": 90, "id": "strip"}]}],
    /* stage 2 (10 Nov), W-MO05-6: join the dots with 2 to 4 cuts (picks d<i>-d<j>), and dots on one shape of several (on) */
    ["NEW-G4-796.4-R2: Didi's pizza, 8 dots: draw 4 cuts dot to dot, then paneer on 7 of the 8 slices (joins 4, tap parts)", {"outline": "M40 135 A100 100 0 1 0 240 135 A100 100 0 1 0 40 135 Z", "box": [0, 0, 280, 270], "dots": [[140, 35], [210.71, 64.29], [240, 135], [210.71, 205.71], [140, 235], [69.29, 205.71], [40, 135], [69.29, 64.29]], "join": true, "joins": 4, "answer": [[[0, 4], [1, 5], [2, 6], [3, 7]]], "tap": "parts", "shade": [{"parts": ["p0", "p1", "p2", "p3", "p4", "p5", "p6"], "name": "paneer", "role": "gold"}], "decor": [{"d": "M52 135A88 88 0 1 0 228 135A88 88 0 1 0 52 135Z", "role": "muted", "line": true}, {"d": "M109 85a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM164 95a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM189 140a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM154 180a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM104 170a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM79 125a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM134 120a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM179 70a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM89 200a6 6 0 1 0 12 0a6 6 0 1 0 -12 0ZM199 180a6 6 0 1 0 12 0a6 6 0 1 0 -12 0Z", "role": "emphasis"}]}],
    ["NEW-G4-793.3-R1: two dosas as one sheet, the first in 3 (printed); join two dots on the second only (dots on one shape of several, on: 1)", {"outline": "M15 100 A70 70 0 1 0 155 100 A70 70 0 1 0 15 100 Z M185 100 A70 70 0 1 0 325 100 A70 70 0 1 0 185 100 Z", "box": [0, 0, 340, 212], "marks": [[85, 100, 85, 30], [85, 100, 145.6, 135], [85, 100, 24.4, 135]], "dots": [[255.0, 30.0], [304.5, 50.5], [325.0, 100.0], [304.5, 149.5], [255.0, 170.0], [205.5, 149.5], [185.0, 100.0], [205.5, 50.5]], "on": 1, "join": true, "answer": [[0, 4], [1, 5], [2, 6], [3, 7]]}],
    /* stage 2 (10 Nov), W-MO-05-1 of M5 (799.1): one lay moves a set of pieces in turn, end to end from an edge, numbered as they land; one verdict for the set */
    ["NEW-G4-799.1-R8: Zoya's four pairs; the small pieces laid on the bigger one in turn from its left edge, numbered (a set laid in turn)", {"pieces": [{"outline": "M0 0H80V50H0Z"}, {"outline": "M0 70H40V120H0Z"}, {"outline": "M48 70H88V120H48Z"}, {"outline": "M0 0H120V50H0Z"}, {"outline": "M0 70H30V120H0Z"}, {"outline": "M38 70H68V120H38Z"}, {"outline": "M76 70H106V120H76Z"}, {"outline": "M0 0H48V50H0Z"}, {"outline": "M0 70H24V120H0Z"}, {"outline": "M32 70H56V120H32Z"}, {"outline": "M0 0H60V50H0Z"}, {"outline": "M0 70H30V120H0Z"}, {"outline": "M38 70H68V120H38Z"}, {"outline": "M76 70H106V120H76Z"}], "groups": [{"label": "A", "pieces": [0, 1, 2]}, {"label": "B", "pieces": [3, 4, 5, 6]}, {"label": "C", "pieces": [7, 8, 9]}, {"label": "D", "pieces": [10, 11, 12, 13]}], "lays": [{"move": ["#1", "#2"], "onto": "#0", "from": "left", "id": "A"}, {"move": ["#4", "#5", "#6"], "onto": "#3", "from": "left", "id": "B"}, {"move": ["#8", "#9"], "onto": "#7", "from": "left", "id": "C"}, {"move": ["#11", "#12", "#13"], "onto": "#10", "from": "left", "id": "D"}]}],
    ["NEW-G4-799.1-R11: Sanju's half of a round card; three eighths, quarters, sixths or fifths fanned on it from its straight edge, numbered (a set laid in turn, from straight)", {"pieces": [{"outline": "M60 60L120.0 60.0A60 60 0 0 0 0.0 60.0Z"}, {"outline": "M8.1 140L31.1 84.6A60 60 0 0 0 -14.9 84.6Z"}, {"outline": "M60.0 140L83.0 84.6A60 60 0 0 0 37.0 84.6Z"}, {"outline": "M111.9 140L134.9 84.6A60 60 0 0 0 88.9 84.6Z"}, {"outline": "M60 60L120.0 60.0A60 60 0 0 0 0.0 60.0Z"}, {"outline": "M-30.9 140L11.5 97.6A60 60 0 0 0 -73.3 97.6Z"}, {"outline": "M60.0 140L102.4 97.6A60 60 0 0 0 17.6 97.6Z"}, {"outline": "M150.9 140L193.3 97.6A60 60 0 0 0 108.5 97.6Z"}, {"outline": "M60 60L120.0 60.0A60 60 0 0 0 0.0 60.0Z"}, {"outline": "M-6.0 140L24.0 88.0A60 60 0 0 0 -36.0 88.0Z"}, {"outline": "M60.0 140L90.0 88.0A60 60 0 0 0 30.0 88.0Z"}, {"outline": "M126.0 140L156.0 88.0A60 60 0 0 0 96.0 88.0Z"}, {"outline": "M60 60L120.0 60.0A60 60 0 0 0 0.0 60.0Z"}, {"outline": "M-16.5 140L18.8 91.5A60 60 0 0 0 -51.8 91.5Z"}, {"outline": "M60.0 140L95.3 91.5A60 60 0 0 0 24.7 91.5Z"}, {"outline": "M136.5 140L171.8 91.5A60 60 0 0 0 101.2 91.5Z"}], "groups": [{"label": "A", "pieces": [0, 1, 2, 3]}, {"label": "B", "pieces": [4, 5, 6, 7]}, {"label": "C", "pieces": [8, 9, 10, 11]}, {"label": "D", "pieces": [12, 13, 14, 15]}], "lays": [{"move": ["#1", "#2", "#3"], "onto": "#0", "from": "straight", "id": "A"}, {"move": ["#5", "#6", "#7"], "onto": "#4", "from": "straight", "id": "B"}, {"move": ["#9", "#10", "#11"], "onto": "#8", "from": "straight", "id": "C"}, {"move": ["#13", "#14", "#15"], "onto": "#12", "from": "straight", "id": "D"}]}],
    /* stage 2 (10 Nov), W-MO05-7: hidden cuts played in rounds (cut:r1, cut:r2), parts or printed cells numbered one by one (number) */
    ["NEW-G4-790.3-S4: Ravi's chikki of 8 squares, numbered; the cuts hidden until played, halved then each half halved (hidden, rounds, number cells)", {"outline": "M30 30 H430 V80 H30 Z", "box": [0, 0, 460, 110], "marks": [[80, 30, 80, 80], [130, 30, 130, 80], [180, 30, 180, 80], [230, 30, 230, 80], [280, 30, 280, 80], [330, 30, 330, 80], [380, 30, 380, 80]], "cuts": [[130, 20, 130, 90], [230, 20, 230, 90], [330, 20, 330, 90]], "given": true, "hidden": true, "rounds": [[1], [0, 2]], "number": "cells", "decor": [{"d": "M45 45a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM98 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM140 42a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM195 62a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM250 44a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM300 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM345 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM398 58a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", "role": "muted"}]}],
    ["NEW-G4-796.4-R11: Dadi's roti cut through the centre in three rounds (2, 4, 8 parts, numbered each time), then ghee on 3 of the 8 (rounds, number parts, shade)", {"outline": "M40 140 A100 100 0 1 0 240 140 A100 100 0 1 0 40 140 Z", "box": [0, 0, 280, 280], "cuts": [[140, 30, 140, 250], [30, 140, 250, 140], [62, 62, 218, 218], [218, 62, 62, 218]], "given": true, "hidden": true, "rounds": [[0], [1], [2, 3]], "number": "parts", "tap": "parts", "shade": [{"parts": ["p0", "p1", "p3"], "name": "ghee", "role": "gold"}], "decor": [{"d": "M90 90q5 -4 10 0M150 80q5 -4 10 0M120 130q5 -4 10 0M180 140q5 -4 10 0M80 160q5 -4 10 0M140 180q5 -4 10 0M200 110q5 -4 10 0M100 200q5 -4 10 0", "role": "muted", "line": true}]}],
    /* stage 2 (10 Nov), W-MO05-9: line pads on a long strip, on tabs staggered above and below */
    ["BOOK-Q-43974-p80s1-3-f2: the long thin strip (11 : 1), five lines 1/12 apart, each tapped on its tab above or below; the three picked cut it in 4, numbered (layout strip)", {"ask": true, "box": [0, 0, 580, 150], "cuts": [[290, 50, 290, 114], [165, 50, 165, 114], [415, 50, 415, 114], [206.7, 50, 206.7, 114], [373.3, 50, 373.3, 114]], "answer": [0, 1, 2], "labels": ["P", "A", "B", "Q", "R"], "outline": "M40.0 60.0 L540.0 60.0 L540.0 104.0 L40.0 104.0 Z", "layout": "strip", "number": "parts"}],
    /* stage 2 (10 Nov), W-MO05-4: a second fold made on the paper kept folded, then opened with every crease (fold:1, fold:2, unfold) */
    ["NEW-G4-790.2-S12: Ammi's chapati folded in half, kept folded and folded again (a quarter), then opened: two creases, 4 equal parts (kept folds)", {"outline": "M30 120 A100 100 0 1 0 230 120 A100 100 0 1 0 30 120 Z", "box": [0, 0, 260, 240], "folds": [[30, 120, 230, 120], [130, 20, 130, 220]], "decor": [{"d": "M80 80q5 -4 10 0M150 70q5 -4 10 0M120 120q5 -4 10 0M170 140q5 -4 10 0M70 150q5 -4 10 0M110 175q5 -4 10 0M180 100q5 -4 10 0M95 100q5 -4 10 0", "role": "muted", "line": true}]}],
    ["NEW-G4-790.2-S3: Meena's notebook page folded in half, then in half again still folded, then opened (kept folds)", {"outline": "M40.0 50.0 L260.0 50.0 L260.0 200.0 L40.0 200.0 Z", "box": [0, 0, 300, 230], "folds": [[150, 50, 150, 200], [40, 125, 260, 125]]}],
    /* stage 3 (10 Nov, 790.3 review): the moves that explain. A preset's third entry {plays} is a question's steps, played in turn as the player plays them (VAudit.scene) */
    /* W-MO05-10: try:d<i>-d<j> tries the line two dots join on the On your own picture (no lettered lines); check: 'turn' lays a diagonal's part by a half-turn */
    ["BOOK-Q-43974-p80s1-3: the rectangle, 12 dots; try the lines two dots join, off the middle and through it (try on dots, check turn)", {"outline": "M40 40 H260 V156 H40 Z", "box": [0, 0, 300, 196], "dots": [[40, 40], [95, 40], [150, 40], [205, 40], [260, 40], [260, 98], [260, 156], [205, 156], [150, 156], [95, 156], [40, 156], [40, 98]], "join": true, "joins": 2, "answer": [[[2, 8], [5, 11]], [[0, 6], [4, 10]]], "number": "parts", "check": "turn", "tries": [[1, 9], [3, 7]]}, { plays: [["try:d1-d9", "try:d2-d8"], ["try:d0-d6", "try:d3-d7"]] }],
    ["NEW-G4-790.3-S1: Amma's roti, 8 dots: a chord off the centre, then a diameter (try on dots, fold)", {"outline": "M40 120 A90 90 0 1 0 220 120 A90 90 0 1 0 40 120 Z", "box": [0, 0, 260, 240], "dots": [[130, 30], [193.6, 56.4], [220, 120], [193.6, 183.6], [130, 210], [66.4, 183.6], [40, 120], [66.4, 56.4]], "join": true, "joins": 2, "answer": [[[0, 4], [2, 6]], [[1, 5], [3, 7]]], "number": "parts", "tries": [[1, 4], [0, 3]], "decor": [{"d": "M80 80q5 -4 10 0M150 70q5 -4 10 0M120 120q5 -4 10 0M170 140q5 -4 10 0M70 150q5 -4 10 0M110 175q5 -4 10 0M180 100q5 -4 10 0M95 100q5 -4 10 0", "role": "muted", "line": true}]}, { plays: [["try:d1-d4", "try:d0-d4"], ["try:d0-d3", "try:d2-d6"]] }],
    /* W-MO05-11: keep, after tries: the right lines stay and are cut, every other line leaves with its label; number then counts the parts */
    ["BOOK-Q-43974-p80s1-3-f1: the rhombus, 6 lettered lines tried in two steps, then the right ones kept and the 4 parts numbered (try, keep, number)", {"ask": true, "box": [0, 0, 300, 196], "cuts": [[10, 100, 290, 100], [150, 25, 150, 175], [106.7, 25, 106.7, 175], [10, 56.7, 290, 56.7], [143.94, 25.02, 237.79, 165.78], [193.3, 25, 193.3, 175]], "answer": [0, 1], "labels": ["H", "V", "Q", "T", "R", "U"], "outline": "M20.0 100.0 L150.0 35.0 L280.0 100.0 L150.0 165.0 Z", "number": "parts"}, { plays: [["try:H", "try:T", "try:R"], ["try:V", "try:Q", "try:U"], ["keep", "number"]] }],
    ["BOOK-Q-43974-p80s1-3-f2: the strip, the middle line tried, then P, A and B kept by name (the lines a quarter in are not halves of the whole strip) and the 4 parts numbered (keep:<labels>)", {"ask": true, "box": [0, 0, 580, 150], "cuts": [[290, 50, 290, 114], [165, 50, 165, 114], [415, 50, 415, 114], [206.7, 50, 206.7, 114], [373.3, 50, 373.3, 114]], "answer": [0, 1, 2], "labels": ["P", "A", "B", "Q", "R"], "outline": "M40.0 60.0 L540.0 60.0 L540.0 104.0 L40.0 104.0 Z", "layout": "strip", "number": "parts"}, { plays: [["try:P", "try:Q"], ["keep:P,A,B", "number"]] }],
    ["NEW-G4-790.3-S1: Amma's roti, the lines two dots join tried on the picture itself, the two diameters kept and the 4 pieces numbered (try on dots, keep)", {"outline": "M40 120 A90 90 0 1 0 220 120 A90 90 0 1 0 40 120 Z", "box": [0, 0, 260, 240], "dots": [[130, 30], [193.6, 56.4], [220, 120], [193.6, 183.6], [130, 210], [66.4, 183.6], [40, 120], [66.4, 56.4]], "join": true, "joins": 2, "answer": [[[0, 4], [2, 6]], [[1, 5], [3, 7]]], "number": "parts", "tries": [[1, 4]], "decor": [{"d": "M80 80q5 -4 10 0M150 70q5 -4 10 0M120 120q5 -4 10 0M170 140q5 -4 10 0M70 150q5 -4 10 0M110 175q5 -4 10 0M180 100q5 -4 10 0M95 100q5 -4 10 0", "role": "muted", "line": true}]}, { plays: [["try:d1-d4", "try:d0-d4"], ["try:d2-d6"], ["keep", "number"]] }],
    /* W-MO05-12: apart (every cut made so far) and apart:r<k> (a round's cuts): the parts move a little apart and rest there; number then counts the separate pieces */
    ["NEW-G4-790.3-S4: Ravi's chikki, 8 squares numbered; round 1 cut, the halves apart; round 2 cut on the halves where they lie, all apart, the 4 pieces numbered (apart:r1, cut on pieces, apart, number)", {"outline": "M30 30 H430 V80 H30 Z", "box": [0, 0, 460, 110], "marks": [[80, 30, 80, 80], [130, 30, 130, 80], [180, 30, 180, 80], [230, 30, 230, 80], [280, 30, 280, 80], [330, 30, 330, 80], [380, 30, 380, 80]], "cuts": [[230, 20, 230, 90], [130, 20, 130, 90], [330, 20, 330, 90]], "given": true, "hidden": true, "rounds": [[0], [1, 2]], "number": "cells", "decor": [{"d": "M45 45a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM98 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM140 42a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM195 62a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM250 44a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM300 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM345 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM398 58a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", "role": "muted"}]}, { plays: [["number"], ["cut:r1"], ["apart:r1"], ["cut:r2"], ["apart", "number"]] }],
    ["NEW-G4-790.3-S10: Dadi's bread, cut down the middle then each half down its middle, the 4 fingers apart and numbered (rounds, apart)", {"outline": "M58 30 H182 A18 18 0 0 1 200 48 V172 A18 18 0 0 1 182 190 H58 A18 18 0 0 1 40 172 V48 A18 18 0 0 1 58 30 Z", "box": [0, 0, 240, 220], "cuts": [[120, 20, 120, 200], [80, 20, 80, 200], [160, 20, 160, 200]], "given": true, "hidden": true, "rounds": [[0], [1, 2]], "number": "parts", "decor": [{"d": "M59 39 H181 A10 10 0 0 1 191 49 V171 A10 10 0 0 1 181 181 H59 A10 10 0 0 1 49 171 V49 A10 10 0 0 1 59 39 Z", "role": "line", "line": true}]}, { plays: [["cut:r1", "number"], ["cut:r2"], ["apart", "number"]] }],
    ["BOOK-Q-43974-p80s1-3-f1: the rhombus, the lines tried, H and V kept, the 4 parts apart and numbered (try, keep, apart, number)", {"ask": true, "box": [0, 0, 300, 196], "cuts": [[10, 100, 290, 100], [150, 25, 150, 175], [106.7, 25, 106.7, 175], [10, 56.7, 290, 56.7], [143.94, 25.02, 237.79, 165.78], [193.3, 25, 193.3, 175]], "answer": [0, 1], "labels": ["H", "V", "Q", "T", "R", "U"], "outline": "M20.0 100.0 L150.0 35.0 L280.0 100.0 L150.0 165.0 Z", "number": "parts"}, { plays: [["try:H", "try:T"], ["try:V", "try:Q"], ["keep"], ["apart", "number"]] }],
    /* W-MO05-13: mark:<n>, mark:2,6: a numbered cell (or part) and its number in the action role, until the next mark */
    ["NEW-G4-790.3-S4: Ravi's chikki, 8 squares numbered; the cut after square 4 with square 4 marked, then the cuts after squares 2 and 6 with those marked (mark)", {"outline": "M30 30 H430 V80 H30 Z", "box": [0, 0, 460, 110], "marks": [[80, 30, 80, 80], [130, 30, 130, 80], [180, 30, 180, 80], [230, 30, 230, 80], [280, 30, 280, 80], [330, 30, 330, 80], [380, 30, 380, 80]], "cuts": [[230, 20, 230, 90], [130, 20, 130, 90], [330, 20, 330, 90]], "given": true, "hidden": true, "rounds": [[0], [1, 2]], "number": "cells", "decor": [{"d": "M45 45a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM98 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM140 42a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM195 62a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM250 44a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM300 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM345 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM398 58a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", "role": "muted"}]}, { plays: [["number"], ["cut:r1", "mark:4"], ["cut:r2", "mark:2,6"]] }],
    /* W-MO05-14: a check after any cut: fold:r<k> (a round's cut, on each part it was made on) or fold:#k (the k-th line of the cut), the verdict computed, then unfold */
    ["NEW-G4-790.3-S4: Ravi's chikki, the whole explanation: numbered 1 to 8; cut after square 4 (marked); folded: covers exactly; apart; each half cut after squares 2 and 6 (marked); each half folded; apart; the 4 pieces numbered (fold:r1, fold:r2, apart)", {"outline": "M30 30 H430 V80 H30 Z", "box": [0, 0, 460, 110], "marks": [[80, 30, 80, 80], [130, 30, 130, 80], [180, 30, 180, 80], [230, 30, 230, 80], [280, 30, 280, 80], [330, 30, 330, 80], [380, 30, 380, 80]], "cuts": [[230, 20, 230, 90], [130, 20, 130, 90], [330, 20, 330, 90]], "given": true, "hidden": true, "rounds": [[0], [1, 2]], "number": "cells", "decor": [{"d": "M45 45a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM98 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM140 42a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM195 62a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM250 44a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM300 60a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM345 46a4 4 0 1 0 8 0a4 4 0 1 0 -8 0ZM398 58a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z", "role": "muted"}]}, { plays: [["number"], ["cut:r1", "mark:4"], ["fold:r1"], ["unfold", "apart"], ["cut:r2", "mark:2,6"], ["fold:r2"], ["unfold", "apart"], ["number"]] }],
    ["NEW-G4-790.3-S1: Amma's roti, the first cut dot to dot folded (covers exactly), then the second cut folded on each half, the 4 pieces numbered (fold:#k after a join)", {"outline": "M40 120 A90 90 0 1 0 220 120 A90 90 0 1 0 40 120 Z", "box": [0, 0, 260, 240], "dots": [[130, 30], [193.6, 56.4], [220, 120], [193.6, 183.6], [130, 210], [66.4, 183.6], [40, 120], [66.4, 56.4]], "join": true, "joins": 2, "answer": [[[0, 4], [2, 6]], [[1, 5], [3, 7]]], "number": "parts", "decor": [{"d": "M80 80q5 -4 10 0M150 70q5 -4 10 0M120 120q5 -4 10 0M170 140q5 -4 10 0M70 150q5 -4 10 0M110 175q5 -4 10 0M180 100q5 -4 10 0M95 100q5 -4 10 0", "role": "muted", "line": true}]}, { plays: [["cut:#0"], ["fold:#0"], ["unfold", "cut:#1"], ["fold:#1"], ["unfold", "number"]] }],
    /* W-MO05-15: labels at their own line's end, 1.6 heights apart, each nearest its own line; the caption row under the figure is the caption's alone (two real failing cases) */
    ["BOOK-Q-43974-p80s1-3 (steps): the rectangle, 6 lettered lines tried in two steps (S and T used to sit on one another at the left; U and Q crowded at the top)", {"ask": true, "box": [0, 0, 300, 196], "cuts": [[150, 30, 150, 166], [113.3, 30, 113.3, 166], [139, 28.4, 271, 167.6], [30, 98, 270, 98], [30, 78.7, 270, 78.7], [95, 30, 95, 166]], "answer": [0, 3], "labels": ["P", "Q", "R", "S", "T", "U"], "outline": "M40.0 40.0 L260.0 40.0 L260.0 156.0 L40.0 156.0 Z"}, { plays: [["try:P", "try:Q", "try:R"], ["try:S", "try:T", "try:U"]] }],
    ["BOOK-Q-43974-p80s1-3-f2 (steps): the strip cut on P, A and B, each lay's caption under the lower tabs (it used to be written over Q and R)", {"ask": true, "box": [0, 0, 580, 150], "cuts": [[290, 50, 290, 114], [165, 50, 165, 114], [415, 50, 415, 114], [206.7, 50, 206.7, 114], [373.3, 50, 373.3, 114]], "answer": [0, 1, 2], "labels": ["P", "A", "B", "Q", "R"], "outline": "M40.0 60.0 L540.0 60.0 L540.0 104.0 L40.0 104.0 Z", "layout": "strip", "number": "parts", "lays": [{"move": "p1", "onto": "p2", "flip": [290, 60, 290, 104], "id": "P"}, {"move": "p0", "onto": "p1", "flip": [165, 60, 165, 104], "id": "A"}, {"move": "p3", "onto": "p2", "flip": [415, 60, 415, 104], "id": "B"}]}, { plays: [["cut:#0"], ["cut:#1", "cut:#2", "lay", "number"]] }]],
  'MO-06': [['G4 Q11: 1/5 of 15 pots', { things: 15, groups: 5, take: 1, noun: 'Pot' }], ['G4 Q12: 1/4 of 16 barfis', { things: 16, groups: 4, take: 1, noun: 'Barfi' }], ['G4 Q13: 12 cookies shared by 3', { things: 12, groups: 3, take: 1, noun: 'Cookie' }], ['G4 Q105: 1/4 of 8 diyas', { things: 8, groups: 4, take: 1, noun: 'Diya' }],
    /* stage 2 (9-10 Nov), one preset per widening, each from a real LO 797 question */
    ['NEW-G4-797.5-R1: a box of 12 laddoos in 4 rows of 3; the columns are 3 equal groups (ring)', { things: 12, groups: 3, take: 1, noun: 'Laddoo', layout: { grid: [4, 3] }, container: 'box', parted: 'rows', ring: 'cols' }],
    ['NEW-G4-797.3-R5: 1/3 of 12 bangles: how many? (count)', { things: 12, groups: 3, take: 1, noun: 'Bangle' }],
    ['NEW-G4-797.4-T9: 20 balloons in rows of 6 shared by 4 (icons)', { things: 20, groups: 4, take: 1, noun: 'Balloon', layout: { rows: [6, 6, 6, 2] } }],
    ['NEW-G4-797.4-T7: 14 shells in rows of 5, 5 and 4 shared by 2: 7 a group', { things: 14, groups: 2, take: 1, noun: 'Shell', layout: { rows: [5, 5, 4] } }],
    ['NEW-G4-797.5-R5: which card shades 1/4 of the 16 buttons? (frames)', { groups: 4, take: 1, noun: 'Button', frames: [
      { label: 'A', things: 16, layout: { grid: [2, 8] }, container: 'card', shaded: [0, 1, 2, 3, 4, 5, 6, 7] }, { label: 'B', things: 16, layout: { grid: [2, 8] }, container: 'card', shaded: [0, 1, 2, 3] },
      { label: 'C', things: 16, layout: { grid: [2, 8] }, container: 'card', shaded: [0, 8] }, { label: 'D', things: 16, layout: { grid: [2, 8] }, container: 'card', shaded: [0] }] }],
    ['NEW-G4-797.5-R10: 12 toffees in packets of 4, 1, 3 and 4: check each, deal 4 equal groups (given, check)', { things: 12, groups: 4, take: 1, noun: 'Toffee', given: [4, 1, 3, 4], holder: 'packet', labels: ['A', 'B', 'C', 'D'] }],
    ['NEW-G4-797.5-R13: a tray of 12 rasgullas in 2 rows of 6: join 2 lines for 4 equal groups (dots, join)', { things: 12, groups: 4, take: 1, noun: 'Rasgulla', layout: { grid: [2, 6] }, container: 'tray', dots: [[0, 0], [3, 0], [6, 0], [6, 1], [6, 2], [3, 2], [0, 2], [0, 1]], join: true, answer: [[1, 5], [7, 3]] }],
    ['NEW-G4-797.6-R6: four collections, each ringed in its own step (frames, group:A, take:A …)', { frames: [
      { label: 'A', things: 8, groups: 4, take: 1, noun: 'Banana', layout: { grid: [2, 4] } }, { label: 'B', things: 10, groups: 5, take: 1, noun: 'Bead', layout: { grid: [2, 5] } },
      { label: 'C', things: 9, groups: 3, take: 1, noun: 'Button', layout: { grid: [3, 3] } }, { label: 'D', things: 8, groups: 2, take: 1, noun: 'Egg', layout: { grid: [2, 4] } }] }]],
  'MO-08': [['G4 Q3: pieces of 1/6 make a dhokla', { piece: [1, 6], copies: 6 }], ['G4 Q39: 5 pieces of 1/5', { piece: [1, 5], copies: 5 }], ['G4 Q4: a ribbon a quarter as long', { piece: [1, 4], copies: 4 }],
    ['792.1-K1 (W-MO08-1): Ira\'s pencil laid 4 times against Sonu\'s', { piece: [1, 4], copies: 4, label: 'count', look: 'pencil', caption: "Ira's pencil", whole_ref: { caption: "Sonu's pencil", look: 'pencil' } }],
    ['792.1-K2 (W-MO08-1): shoelaces and ribbons against the rope', { rows: [{ piece: [1, 2], copies: 2, label: 'S', caption: 'Shoelace', look: 'stick' }, { piece: [1, 4], copies: 4, label: 'R', caption: 'Ribbon', look: 'ribbon' }], label: 'count', whole_ref: { caption: 'Rope', look: 'rope' } }],
    ['792.3-S4 (W-MO08-1): the stick laid upward, tap the flagpole\'s top', { piece: [1, 2], copies: 2, label: 'count', dir: 'up', look: 'stick', ends: [{ label: 'A', at: 1 }, { label: 'B', at: 1.5 }, { label: 'C', at: 2 }, { label: 'D', at: 3 }] }],
    ['792.3-S3 (W-MO08-1): one kite strip stuck down, 3 more to lay', { piece: [1, 4], copies: 4, laid: 1, label: 'count', look: 'strip' }],
    ['p91s2-2 (stage 3): Mohan\'s ribbon and six dots one ribbon apart: any two dots 4 ribbons apart draw Rohan\'s (ends_right any)', { piece: [1, 4], copies: 4, label: 'count', look: 'ribbon', caption: 'Mohan\'s ribbon', ends: [{ label: 'd1', at: 0 }, { label: 'd2', at: 1 }, { label: 'd3', at: 2 }, { label: 'd4', at: 3 }, { label: 'd5', at: 4 }, { label: 'd6', at: 5 }], ends_right: 'any', end_labels: false }],
    ['p81s1-3 (W-MO08-3, variant candidates): the strip that is 1/4 of A to D', MO8_TRY],
    ['35666 eg-2-b (W-MO08-3): a quarter circle, which whole?', { piece: { outline: 'M0 0H50A50 50 0 0 1 0 50Z', says: [1, 4], pivot: [0, 0] }, fit: 'around', candidates: [{ label: 'A', outline: 'M0 50A50 50 0 0 1 100 50Z' }, { label: 'B', outline: 'M50 50V0A50 50 0 1 1 0 50Z' }, { label: 'C', outline: 'M100 50A50 50 0 1 1 0 50A50 50 0 1 1 100 50Z' }, { label: 'D', outline: 'M0 0H25A25 25 0 0 1 0 25Z' }] }],
    ['792.2-S2 (W-MO08-3): strips P, Q, R to their bands', { pieces: [{ outline: 'M0 0h50v16h-50Z', says: [1, 2], label: 'P' }, { outline: 'M0 0h50v16h-50Z', says: [1, 3], label: 'Q' }, { outline: 'M0 0h50v16h-50Z', says: [1, 4], label: 'R' }], candidates: [{ label: 'A', outline: 'M0 0h200v16h-200Z' }, { label: 'B', outline: 'M0 0h100v16h-100Z' }, { label: 'C', outline: 'M0 0h150v16h-150Z' }], ask: 'P' }],
    ['791.4-S2 (W-MO08-2, variant fill): which heap fills the strip exactly?', { whole: 'bar', heaps: [{ label: 'A', pieces: [2, 4, 4] }, { label: 'B', pieces: [3, 3, 4] }, { label: 'C', pieces: [4, 4, 4, 4, 4] }] }],
    ['791.4-S8 (W-MO08-2): 7 fifths into a dosa', { whole: 'circle', heaps: [{ pieces: [5, 5, 5, 5, 5, 5, 5] }] }],
    ['35666-ex61-F (round 2, candidates): the triangle is half; B is two, the copy turned round; D is two, the copy turned over (flip)', { piece: { outline: 'M0 0L40 0L0 60Z', says: [1, 2] }, candidates: [{ label: 'A', outline: 'M0 0h80v60h-80Z' }, { label: 'B', outline: 'M0 0h40v60h-40Z', fit: [{ to: [13.333, 20] }, { to: [26.667, 40], turn: 180 }] }, { label: 'C', outline: 'M0 0L80 0L0 120Z' }, { label: 'D', outline: 'M0 0L80 0L40 60Z', fit: [{ to: [53.333, 20] }, { to: [26.667, 20], flip: true }] }] }],
    ['792.2-S9 (round 2, candidates, count): the chikki piece is 1/3: the slabs it fills, counted 1, 2', { piece: { outline: 'M0 0h30v30h-30Z', says: [1, 3] }, candidates: [{ label: 'A', outline: 'M0 0h90v30h-90Z' }, { label: 'B', outline: 'M0 0h60v60h-60Z' }, { label: 'C', outline: 'M0 0h30v30h30v30h-60Z', fit: [{ to: [15, 15] }, { to: [15, 45] }, { to: [45, 45] }] }, { label: 'D', outline: 'M0 0h60v30h-60Z' }, { label: 'E', outline: 'M0 0h120v30h-120Z' }] }],
    ['792.3-S2 (round 2, candidates): one whole, Asha\'s 2-tile square: do 4 tiles fill it?', { piece: { outline: 'M0 0H60L0 60Z', says: [1, 4] }, candidates: [{ outline: 'M0 0h60v60h-60Z', decor: [{ d: 'M60 0L0 60', role: 'line', line: true }], fit: [{ to: [20, 20] }, { to: [40, 40], turn: 180 }, { to: [80, 20] }, { to: [100, 40], turn: 180 }] }] }],
    ['791.4-S1 (round 2, fill tray): Neha\'s 5 thirds, tap the ones that make one roti', { whole: 'circle', tray: [3, 3, 3, 3, 3] }],
    ['791.4-S7 (round 2, fill tray): 2 quarters laid, finish the paratha', { whole: 'circle', laid: [4, 4], tray: [4, 3, 4, 5] }],
    ['791.4-S10 (round 2, fill tray): the chikki pieces Lata leaves out', { whole: 'bar', material: 'chocolate', tray: [5, 6, 5, 5, 6, 5, 6, 5], want: 'left', one_size: true }]],
  'MO-09': [['G4 Q14: 1/3, folded in half twice', { start: [1, 3], folds: 2 }], ['G4 Q111: 1/3, folded in half once', { start: [1, 3], folds: 1 }], ['G4 Q115: 1/2, folded in half twice', { start: [1, 2], folds: 2 }], ['G5 Q2: every third cut into 4', { start: [1, 3], cutAgain: 4 }],
    ['798.4-R1 (W-MO-09-1): 3/4 opened at 12/16, one more fold, doubled past 16', { start: [3, 4], before: 2, folds: 1, chain: true }],
    ['p92s1-6 (W-MO-09-2): 1/3 opened at 2/6, folded across then along to 16/48', { start: [1, 3], before: 1, folds: 3, dir: 'alternate', sheet: 'card', chain: true }],
    ['798.3-R11 (W-MO-09-2): 3/8 folded once across', { start: [3, 8], folds: 1, dir: 'across', sheet: 'card' }],
    ['798.4-R8 (W-MO-09-3): Ravi 1/4 and Neha 3/8, folded twice', { sheets: [{ start: [1, 4], label: 'R' }, { start: [3, 8], label: 'N' }], folds: 2 }],
    ['798.3-R4 (round 2): an option still: Tara\'s card, 2/3 folded across once, only the top row coloured (shade)', { start: [2, 3], folds: 1, dir: 'across', sheet: 'card', shade: [0, 1] }],
    ['798.3-R4 (round 2): an option still: the card coloured all over (start t/t)', { start: [3, 3], folds: 1, dir: 'across', sheet: 'card' }],
    ['798.4-R2 (round 2): an option still past 16 parts, no names (chain: false)', { sheets: [{ start: [2, 5], label: 'R' }, { start: [2, 5], label: 'N' }], before: 1, folds: 1, chain: false }]]
};

/* ================= the player ================= */
function follow(host) {
  var sys = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var anc = function () { return host.parentNode && host.parentNode.closest ? host.parentNode.closest('[data-theme]') : null; };
  var apply = function () { var a = anc(), v = a && a.getAttribute('data-theme'), t = v === 'dark' || v === 'light' ? v : (sys && sys.matches ? 'dark' : 'light'); host.setAttribute('data-theme', t); host.style.colorScheme = t; };
  apply(); var a = anc(); if (a && window.MutationObserver) new MutationObserver(apply).observe(a, { attributes: true, attributeFilter: ['data-theme'] });
  if (sys && sys.addEventListener) sys.addEventListener('change', apply);
}
function esc(t) { return String(t).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); }

/* stage 3 (10 Nov, 790.3 review): MO-05's moves that explain a solution (keep, apart, mark) are never in Play all: a question's step names them (api.knows, playIds) */
var MO5_EXPLAIN = ['keep', 'apart', 'mark', 'write'];   // write (v15, 28 Nov): the fraction, only where a question's step names it
/* READABLE TEXT ON A FILL (Design language (4c) DL, Hithesh, 16 Nov: G4 M2's gold parts carried gold-white numerals, "I can't even see what it is").
   A design-kit rule for every model, not one model's colours: text drawn on the picture must stand out from what is under it, at
   least 4.5:1 (WCAG AA), or 3:1 for large text (18.66 CSS px bold, or 24 px). The kit's own colours mostly meet it; where a text lands
   on a fill whose colour its class did not plan for (a numeral on a gold group, a label on a shade the question chose), the scene
   writes it in the theme's ink or in white, whichever reads better, and takes that back when it no longer sits there. Texts with
   their own halo (a stroke) and numerals in flight are left alone. audit.js checks the same ratio. */
var LG = { cvs: null, rgb: {} };
function lgRgb(css) { if (LG.rgb[css]) return LG.rgb[css]; LG.cvs = LG.cvs || document.createElement('canvas').getContext('2d', { willReadFrequently: true }); var c = LG.cvs; c.clearRect(0, 0, 1, 1); c.fillStyle = '#000'; c.fillStyle = css; c.fillRect(0, 0, 1, 1); var d = c.getImageData(0, 0, 1, 1).data; return (LG.rgb[css] = [d[0], d[1], d[2]]); }
function lgLum(c) { var f = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
function lgRatio(a, b) { var A = lgLum(a), B = lgLum(b); return (Math.max(A, B) + 0.05) / (Math.min(A, B) + 0.05); }
function lgAlpha(e, svg) { var o = 1; for (var x = e; x && x !== svg.parentNode; x = x.parentNode) { if (x.nodeType !== 1) continue; var cs = getComputedStyle(x); if (cs.display === 'none' || cs.visibility === 'hidden') return 0; o *= parseFloat(cs.opacity); } return o; }
function legibleNeed(t) { var cs = getComputedStyle(t), px = parseFloat(cs.fontSize) * ((t.ownerSVGElement && t.ownerSVGElement.getScreenCTM()) ? t.ownerSVGElement.getScreenCTM().a : 1), bold = (parseInt(cs.fontWeight, 10) || 400) >= 600; return px >= 24 || (bold && px >= 18.66) ? 3 : 4.5; }
/* the words in a picture fit the room they have (Hithesh, 24 Nov 2026: "the fonts are not responsive to the space that is available";
   G4 Q15's chart, where a 1/8's numerals piled onto each other, and "1 of my whole" ran over a 1/2). Every word and number keeps the size
   it is designed at (a model's large answer, MO-10's 1/4 in its card, stays large: Hithesh, 24 Nov, S01); it only ever shrinks:
   - inside a part or a cell (the smallest shape around its middle), a label (a number, a letter, a stacked fraction as one) is never
     wider or taller than that shape allows;
   - where a number or fraction still overlaps another label, it shrinks until it does not, down to FIT_MIN_PX; words never shrink for it;
   - a lone number or fraction that cannot fit its own cell even at FIT_MIN_PX is not drawn there, rather than drawn over its neighbours;
     words are never left out. */
var FIT_MIN_PX = 12;   // KIT.37, in the lesson frame's own pixels (the 1280 x 720 canvas); screen pixels where no lesson frame is known
function fitWords(svg) {
  if (!svg || !svg.isConnected || svg.closest('.vm-cam-strip')) return;
  var cv = svg.closest('.p2-canvas, .sx-frame, .player'), Z = cv && cv.offsetWidth ? cv.getBoundingClientRect().width / cv.offsetWidth : 1;
  var all = Array.prototype.slice.call(svg.querySelectorAll('.vm-frac, text')).filter(function (e) {
    if (e.closest('defs,clipPath,mask,.vm-cam-strip,[data-moving]')) return false;
    if (e.tagName.toLowerCase() === 'text') { if (e.closest('.vm-frac') || /vm-mark/.test(e.getAttribute('class') || '') || !e.textContent.trim()) return false; }
    return true; });
  all.forEach(function (e) { e.style.removeProperty('--vm-fit'); e.removeAttribute('data-fit-off'); });
  var U = all.map(function (e) { var r = e.getBoundingClientRect(), t = e.tagName.toLowerCase() === 'text' ? e : e.querySelector('text');
    var fs = t ? parseFloat(getComputedStyle(t).fontSize) : 0, k = t && t.getScreenCTM() ? Math.hypot(t.getScreenCTM().a, t.getScreenCTM().b) : 1;
    return { e: e, r: r, px: fs * k / (Z || 1), s: 1, words: /[A-Za-z]{2,}/.test(e.textContent || '') }; })
    .filter(function (u) { if (!(u.r.width > 0 && u.r.height > 0 && u.px > 0) || getComputedStyle(u.e).visibility === 'hidden') return false;
      for (var n = u.e; n && n !== svg; n = n.parentNode) if (+getComputedStyle(n).opacity < 0.05) return false;   // unseen words are fitted when they show, where they show (MO-10's answer, hidden over the whole until it glides aside)
      return true; });
  if (!U.length) return;
  var sb = svg.getBoundingClientRect(), big = sb.width * sb.height * 0.4;
  /* an unseen shape is no word's room: MO-06's dealt-group rings wait hidden over the verdict line, and shrank '3 blocks: 3 equal groups'
     to a third (G4 Issues #392, Q517, Q525) */
  var seen = function (e) { for (var n = e; n && n !== svg; n = n.parentNode) { var cs = getComputedStyle(n); if (+cs.opacity < 0.05 || cs.visibility === 'hidden' || cs.display === 'none') return false; } return true; };
  var shapes = Array.prototype.slice.call(svg.querySelectorAll('rect,path,polygon,circle,ellipse')).filter(function (e) {
    return !e.closest('defs,clipPath,mask,.vm-cam-strip,text,.vm-frac') && !/vm-hit|vm-pad|vm-halo/.test(e.getAttribute('class') || ''); })
    .map(function (e) { return { e: e, r: e.getBoundingClientRect() }; }).filter(function (q) { return q.r.width > 4 && q.r.height > 4 && q.r.width * q.r.height < big && seen(q.e); });
  U.forEach(function (u) {
    var cx = u.r.left + u.r.width / 2, cy = u.r.top + u.r.height / 2, cell = null;
    shapes.forEach(function (q) { var r = q.r; if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom && (!cell || r.width * r.height < cell.width * cell.height)) cell = r; });
    u.cell = cell; u.s = cell ? Math.min(1, cell.width * 0.84 / u.r.width, cell.height * 0.84 / u.r.height) : 1;
    u.min = u.words ? u.s : Math.min(u.s, Math.max(FIT_MIN_PX / u.px, 0)); });   // words never shrink for a crowd
  var box = function (u) { var w = u.r.width * u.s, h = u.r.height * u.s, cx = u.r.left + u.r.width / 2, cy = u.r.top + u.r.height / 2; return [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2]; };
  var hit = function (a, b) { var A = box(a), B = box(b), w = Math.min(A[2], B[2]) - Math.max(A[0], B[0]), h = Math.min(A[3], B[3]) - Math.max(A[1], B[1]); return w > 1 && h > 1 ? (w * h) / Math.min((A[2] - A[0]) * (A[3] - A[1]), (B[2] - B[0]) * (B[3] - B[1])) : 0; };
  /* a line of text drawn in pieces ("I am", 1/4, "of my whole": one baseline, side by side) shrinks as one, by one factor, until its pieces no
     longer overlap (Hithesh, 25 Nov 2026, M02's G4 Q5: the words, at their designed size, ran over each other and squeezed the 1/4 out) */
  var lineOf = function (u) { return U.filter(function (o) { var a = u.r, b = o.r, cy = (a.top + a.bottom) / 2, dy = Math.abs(cy - (b.top + b.bottom) / 2);
    return dy < Math.max(a.height, b.height) * 0.6 && Math.max(a.left, b.left) - Math.min(a.right, b.right) < Math.max(a.height, b.height) * 1.2; }); };
  U.forEach(function (u) { if (u.line) return; var L0 = [u], k = 0; while (k < L0.length) { lineOf(L0[k]).forEach(function (o) { if (L0.indexOf(o) < 0) L0.push(o); }); k++; }
    if (L0.length > 1 && L0.some(function (o) { return o.words; })) L0.forEach(function (o) { o.line = L0; o.words = false; o.min = Math.min(o.s, Math.max(FIT_MIN_PX / o.px, 0.4)); }); });
  for (var pass = 0; pass < 8; pass++) { var any = false;
    for (var i = 0; i < U.length; i++) for (var j = i + 1; j < U.length; j++) if (hit(U[i], U[j]) > (U[i].line && U[i].line === U[j].line ? 0.02 : 0.12)) {
      [U[i], U[j]].forEach(function (u) { if (!u.words && u.s > u.min) { var f = Math.max(u.min / u.s, 0.88); (u.line || [u]).forEach(function (o) { o.s = Math.max(o.min, o.s * f); }); any = true; } }); }
    if (!any) break; }
  U.forEach(function (u) {
    var off = !u.words && u.cell && u.s * u.px < FIT_MIN_PX * 0.999 && u.s * u.r.width > u.cell.width * 0.84 * 1.05;   // a lone number or fraction only when its own cell cannot hold it readably
    if (off) u.e.setAttribute('data-fit-off', ''); else if (Math.abs(u.s - 1) > 0.02) u.e.style.setProperty('--vm-fit', u.s.toFixed(3)); });
}
function legible(svg) {
  if (!svg || !svg.isConnected) return 0;
  try { fitWords(svg); } catch (e) { if (window.console) console.warn('fitWords', e); }
  var texts = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return t.textContent.trim() && !t.closest('[data-moving]'); }); if (!texts.length) return 0;
  texts.forEach(function (t) { if (t.hasAttribute('data-legible')) { t.style.fill = ''; t.removeAttribute('data-legible'); } });   // judged afresh each time: a numeral may have moved off its fill
  var host = svg.closest('.vm-board') || svg, cs0 = getComputedStyle(svg.closest('.vm') || svg), paper = cs0.getPropertyValue('--cc-surface').trim() || 'white', board = lgRgb(getComputedStyle(host).backgroundColor || paper);   /* paper: the board's own surface (Content Canvas), else the browser's blank page */
  if (/rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(host).backgroundColor)) { var up = host.parentNode; while (up && up.nodeType === 1 && /rgba\(0, 0, 0, 0\)|transparent/.test(getComputedStyle(up).backgroundColor)) up = up.parentNode; board = lgRgb(up && up.nodeType === 1 ? getComputedStyle(up).backgroundColor : paper); }
  var inks = ['--cc-ink', '--cc-on-base', '--cc-surface'].map(function (k) { return cs0.getPropertyValue(k).trim(); }).filter(Boolean).map(lgRgb);   /* the theme's own inks (Content Canvas roles), never Books' */
  var vis = texts.map(function (t) { return { t: t, al: lgAlpha(t, svg), r: t.getBoundingClientRect() }; }).filter(function (T) { return T.al > 0.25 && T.r.width; }); if (!vis.length) return 0;
  var cen = vis.map(function (T) { return [T.r.left + T.r.width / 2, T.r.top + T.r.height / 2]; }), fills = [];
  Array.prototype.forEach.call(svg.querySelectorAll('rect,path,circle,ellipse,polygon'), function (e) {
    if (!e.isPointInFill || e.closest('.cc-tool') || e.closest('text')) return; var b = e.getBoundingClientRect(); if (!b.width || !b.height) return;
    if (!cen.some(function (c) { return c[0] >= b.left && c[0] <= b.right && c[1] >= b.top && c[1] <= b.bottom; })) return;
    var cs = getComputedStyle(e); if (!cs.fill || cs.fill === 'none' || /^url/.test(cs.fill) || /rgba\(.*,\s*0\)$/.test(cs.fill)) return;
    var al = (parseFloat(cs.fillOpacity) || 0) * lgAlpha(e, svg), m = e.getScreenCTM(); if (al < 0.03 || !m) return; fills.push({ e: e, f: lgRgb(cs.fill), al: Math.min(1, al), inv: m.inverse(), b: b }); });
  var n = 0;
  vis.forEach(function (T, k) {
    var c = board.slice(), px = cen[k][0], py = cen[k][1], onFill = false;
    fills.forEach(function (F) { if (px < F.b.left || px > F.b.right || py < F.b.top || py > F.b.bottom) return; var q = new DOMPoint(px, py).matrixTransform(F.inv), inside = false; try { inside = F.e.isPointInFill(q); } catch (x) { inside = false; } if (!inside) return; onFill = true; c = [0, 1, 2].map(function (i) { return c[i] * (1 - F.al) + F.f[i] * F.al; }); });
    if (!onFill) return; var cs = getComputedStyle(T.t); if (!cs.fill || cs.fill === 'none') return;
    if (cs.stroke && cs.stroke !== 'none' && !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.stroke) && parseFloat(cs.strokeWidth) >= 2) return;   // its own halo carries it
    var need = legibleNeed(T.t); if (lgRatio(lgRgb(cs.fill), c) >= need) return;
    var best = inks.reduce(function (a, b) { return lgRatio(b, c) > lgRatio(a, c) ? b : a; }); T.t.style.fill = 'rgb(' + best.join(',') + ')'; T.t.setAttribute('data-legible', ''); n++; });
  return n;
}
function mount(host, m, values) {
  var area0 = +(window.VModels && window.VModels.area) || 0;   /* MO-05 v24: the box's shape this scene was asked for, kept for each of its builds (another scene may be made in between) */
  host.classList.add('vm', 'cc-theme', 'cc-board'); host.setAttribute('data-context', 'practice'); follow(host); host.innerHTML = '';   /* a visual model is Practice's (context:practice), its host a Content Canvas board (.cc-board, no box of its own: moves.css), so CC's practice CSS reaches it as its JS does (Aswin, 9 Dec 2026). Content Canvas's moves on it take the practice values (D7) */
  var pres = m._variant ? [] : PRESETS[m.id] || [], vals = JSON.parse(JSON.stringify(values || (pres[0] && pres[0][1]) || {}));
  var ccKey = m._variant ? m.id + ':' + m._variant : m.id, useCC = true; host.setAttribute('data-renderer', 'canvas');   /* every scene is Content Canvas's (3 Dec 2026: Books' own drawings, ST, deleted; fix list F1 to F3) */
  if (m.id === 'MO-01' && !m._variant) {   // focus, split, hop, land, clear repeat once for each fraction placed
    var per = ['focus', 'split', 'hop', 'land', 'clear'], byId = {}; m.script.forEach(function (s) { byId[s.id] = s; });
    var sc = [byId.open]; (vals.points || []).forEach(function (p) { var f = p.length === 4 ? (p[0] * p[2] + p[1]) + '/' + p[2] : p[0] + '/' + p[1]; per.forEach(function (id) { if (byId[id]) sc.push(Object.assign({}, byId[id], { label: f + ' ' + id })); }); });
    ['compare', 'write', 'judge'].forEach(function (id) { if (byId[id]) sc.push(byId[id]); });
    m = Object.assign({}, m, { script: sc });
  }
  if (m.id === 'MO-05' && !m._variant) {   /* 9 Nov, stage 1: loose pieces play the pieces script (open, lay, judge); a shape with two or more candidate lines tries each line
       (open, try, judge: never every line cut at once, Visual models (4b)); any other figure plays the script without try */
    var vrP = (m.variants || []).find(function (x) { return x.id === 'pieces'; }), ids5 = m.script.map(function (s) { return s.id; });
    var nC = vals.pieces ? 0 : vals.shapes ? 0 : vals.outline != null ? (vals.given || vals.dots ? 0 : (vals.cuts || []).length) : (vals.cuts || [0.25, 0.5, 0.75]).length;
    if (vals.pieces && vrP) m = Object.assign({}, m, { script: vrP.script });
    else if (vals.folds && vals.outline != null) m = Object.assign({}, m, { script: m.script.filter(function (s) { return ['open', 'fold', 'unfold', 'judge'].indexOf(s.id) >= 0; }) });   // kept folds (stage 2): fold, then open with every crease
    else if (mo5PartsMode(vals)) m = Object.assign({}, m, { script: mo5PlayScript(vals, m.script) });
    else if (vals.shapes) m = Object.assign({}, m, { script: mo5RowScript(vals, m.script.filter(function (s) { return s.id !== 'try'; })) });   // a row named by its values: its own steps (stage 2)   // stage 2 (10 Nov): the parts mode plays only the steps its values use
    else if (nC >= 2 && ids5.indexOf('try') >= 0) m = Object.assign({}, m, { script: m.script.filter(function (s) { return ['open', 'try', 'judge'].indexOf(s.id) >= 0; }) });
    else m = Object.assign({}, m, { script: m.script.filter(function (s) { return ['try', 'number', 'lay', 'shade'].indexOf(s.id) < 0; }) });
  }
  if (m.id === 'MO-05' && m._variant === 'row') m = Object.assign({}, m, { script: mo5RowScript(vals, m.script) });   // stage 2: a row plays number, lay and shade only when its values use them
  if (m.id === 'MO-05') m = Object.assign({}, m, { script: m.script.filter(function (s) { return MO5_EXPLAIN.indexOf(s.id) < 0; }) });   // stage 3: the moves that explain play only where a question's steps name them
  var n = m.script.length, vb = [440, 300];
  function div(cls, p) { var d = document.createElement('div'); d.className = cls; (p || host).appendChild(d); return d; }
  var board = div('vm-board'), svgHost = div('', board), actions = div('vm-bar'), opts = div('vm-opts'), steps = document.createElement('ol'); steps.className = 'vm-steps'; host.appendChild(steps);
  var now = div('vm-now'), chips = div('vm-chips'), hint = div('vm-hint'), live = div('vm-sr'), liveJ = div('vm-sr');
  live.setAttribute('aria-live', 'polite'); liveJ.setAttribute('aria-live', 'polite');
  var answered = false, user = {}, ctx = { picks: new Set(), tries: 0, reveal: false, quietRight: false, cut: null }, scene = null, idx = 1, busy = false, token = 0, failed = '', inAll = false, ro = null, svg = null;
  function btn(label, fn, primary, parent) { var b = document.createElement('button'); b.type = 'button'; b.className = 'vm-btn'; if (primary) b.setAttribute('data-primary', ''); b.textContent = label; b.addEventListener('click', fn); (parent || actions).appendChild(b); return b; }
  var bPlay = btn('Play all', function () { playAll(); }, true), bStep = btn('Step', function () { step(); }), bBack = btn('Back', function () { goTo(Math.max(0, idx - 1), false); }), bReplay = btn('Replay this step', function () { goTo(Math.max(0, idx - 1), true); }), bRetry = btn('Try again', retry), bReset = btn('Reset', reset);
  bRetry.hidden = true;
  var segs = [];
  function sync() {}
  var SHOW_VALUES_UI = false;   /* presets and Try values are built and tested but switched off until Hithesh asks for parameterization */
  var pr = div('vm-presets', opts); if (!SHOW_VALUES_UI) opts.hidden = true; pr.setAttribute('role', 'group'); pr.setAttribute('aria-label', 'Presets from real questions'); var plab = document.createElement('span'); plab.className = 'vm-lab'; plab.textContent = 'Questions'; pr.appendChild(plab);
  var pbs = pres.map(function (p) { var b = document.createElement('button'); b.type = 'button'; b.className = 'vm-btn vm-opt'; b.textContent = p[0]; b.addEventListener('click', function () { setValues(p[1]); }); pr.appendChild(b); return b; });
  var tv = document.createElement('details'); tv.className = 'vm-try'; tv.innerHTML = '<summary>Try values</summary>'; var ta = document.createElement('textarea'); ta.rows = 3; ta.setAttribute('aria-label', 'The values, as JSON'); var ap = document.createElement('button'); ap.type = 'button'; ap.className = 'vm-btn'; ap.textContent = 'Apply'; var er = document.createElement('div'); er.className = 'vm-err'; er.setAttribute('role', 'alert'); tv.appendChild(ta); tv.appendChild(ap); tv.appendChild(er); opts.appendChild(tv);
  ap.addEventListener('click', function () { var v2; try { v2 = JSON.parse(ta.value); } catch (e) { er.textContent = 'Not valid JSON: ' + e.message; return; } setValues(v2); });
  function setValues(v2) { var errs = validate(m.id, v2); er.textContent = errs.join('; '); if (errs.length) return; vals = JSON.parse(JSON.stringify(v2)); ta.value = JSON.stringify(vals); pbs.forEach(function (b, i) { b.setAttribute('aria-pressed', String(JSON.stringify(pres[i][1]) === JSON.stringify(vals))); }); reset(); }
  ta.value = JSON.stringify(vals); pbs.forEach(function (b, i) { b.setAttribute('aria-pressed', String(JSON.stringify(pres[i][1]) === JSON.stringify(vals))); });
  var pills = m.script.map(function (s, i) { var li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.className = 'vm-pill'; b.innerHTML = fracify((i + 1) + ' ' + esc(s.label || s.id)); b.addEventListener('click', function () { goTo(i, true); }); li.appendChild(b); steps.appendChild(li); return b; });
  function mark() {
    pills.forEach(function (b, i) { var li = b.parentNode; if (i < idx) li.setAttribute('data-done', ''); else li.removeAttribute('data-done'); if (i === idx && idx < n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); b.disabled = busy; });
    bStep.disabled = busy || idx >= n; bPlay.disabled = busy; bBack.disabled = busy || idx <= 0; bReplay.disabled = busy || idx <= 0; bReset.disabled = busy;
  }
  /* the screen reader's caption (Issues #360, Design, 26 Nov 2026; Hithesh: "Yes for both"): "Step N: " and, in plain words, what the
     picture does: the scene's own `say` sentence for each move played (a move on one row, take:1, by its own sentence, else its family's,
     take), else the script step's `learner` words; a bare move id only where no sentence exists at all. A host that tells its own steps (the
     player: a question's step, See it done's card) gives the step and its moves with stepNo(n, ids) and the caption is that step's: a step
     that plays nothing says the picture stays as it is. Without a host (Play all, the model's page) the script step being played is
     captioned, by its number. Nothing visible changes. */
  var capN = null;
  function sentOf(id) { id = String(id); var sy = scene && scene.say, fam = id.split(':')[0], sc = m.script.find(function (x) { return x.id === id; }) || m.script.find(function (x) { return x.id === fam; });
    var t = sy && (typeof sy[id] === 'string' && sy[id] ? sy[id] : sy[fam]); return (typeof t === 'string' && t) || (sc && sc.learner) || null; }
  function capText(ids) { var ss = [], seen = {}; ids.forEach(function (id) { var t = sentOf(id); if (t && !seen[t]) { seen[t] = 1; ss.push(t); } });
    var t = ss.length ? ss.join('; ') : ids.join(', '); return t.charAt(0).toUpperCase() + t.slice(1); }
  function caption(n, ids) { ids = [].concat(ids || []).map(String); live.textContent = 'Step ' + n + ': ' + (ids.length ? capText(ids) : 'The picture stays as it is'); }
  function stepNo(n, ids) { capN = n == null ? null : n; if (capN != null) caption(capN, ids); }
  function say(i) {
    var s = m.script[i]; chips.innerHTML = ''; if (capN == null) caption(i + 1, [s.id]);
    var said = scene && scene.say && scene.say[s.id];
    now.innerHTML = fracify('<b>' + (i + 1) + ' · ' + s.id + '.</b> The learner ' + esc(said || s.learner || '') + '.' + (s.rests_as ? ' <span class="vm-hint">Ends as: ' + esc(s.rests_as) + '.</span>' : ''));
    (s.plays || []).forEach(function (p) { var e = document.createElement('span'); e.className = 'vm-chip'; e.textContent = p; chips.appendChild(e); });
  }
  function fit() { if (!svg) return; var w = svg.getBoundingClientRect().width; if (w) host.style.setProperty('--vm-k', (w / vb[0]).toFixed(3)); }   /* screen px per unit: only the tap areas' finger-sized floors use it now; the words scale with the drawing */
  function build(hidden) {
    token++; M.cancelSounds(); svgHost.innerHTML = ''; bRetry.hidden = true;
    svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'vm-svg'); svg.setAttribute('viewBox', '0 0 ' + vb[0] + ' ' + vb[1]); svg.setAttribute('role', 'group'); svg.setAttribute('aria-label', m.name); svgHost.appendChild(svg);
    M.say = function (t) { if (host.closest && host.closest('.vm-plain')) return; liveJ.textContent = t; };   /* a plain picture (Try it, a first miss) says no verdict */
    fit(); if (window.VModels) window.VModels.area = area0; var sk = m._variant ? m.id + ':' + m._variant : m.id; scene = CC[sk](svg, vals, { hidden: hidden }, ctx); vb = scene.vb || vb; svg.setAttribute('viewBox', '0 0 ' + vb[0] + ' ' + vb[1]); M.fitBoard(svg); fit(); answered = false;
    if (!ro && window.ResizeObserver) { ro = new ResizeObserver(fit); ro.observe(svgHost); }
    markBeside(svg);   /* G33 */
    idx = hidden ? 0 : 1; busy = false; failed = ''; sync(); mark(); say(Math.min(idx, n - 1));
    hint.textContent = scene.retryAt ? 'Tap the parts to answer yourself: the shading and the judging use what you tapped.' : '';
    if (camKey) { var k0 = camKey; camKey = null; cam = null; camAt = [1, 0, 0]; camTo([k0], 0); }   /* KIT.26: a scene drawn afresh keeps the figure in hand */
  }
  function reset() { ctx.picks.clear(); ctx.mo5Last = null; ctx.mo5Tapped = null; ctx.tries = 0; ctx.cut = null; ctx.reveal = false; build(false); }
  /* One way to answer (QUESTION.27, PIC.7, QUESTION.27; 12 Nov, G4 Q34: five rectangles took taps at once, each rectangle's body
     too, while the question judged only rectangle A's lines). The host says which taps the picture takes: tapOnly(false) makes it a
     still (nothing takes a tap: the answer is given elsewhere, or not yet asked); tapOnly(test, focus) leaves live only the targets
     whose pick key passes test, and focus (shape labels) rests every other shape of a row (KIT.68's rest) so the one being answered
     stands out; tapOnly(null) opens every target again. A target that is off takes no tap and no focus (aria-disabled) and its
     point marker (a line's knob) is not drawn: nothing invites a tap that cannot count. The gate holds through rebuilds and through
     parts a step makes (a cut's pieces): it is laid again whenever the scene adds anything. */
  var gate = null;
  /* KIT.26 (Hithesh, 18 Nov 2026): the spotlight. In a picture of three or more lettered figures (a row of shapes, a row of wholes),
     a step, a part or a told step that works on one figure gives it the picture: the view eases onto that figure, which grows to
     fill the picture's box above a strip, and its neighbours leave the main view; the strip under it shows every figure small,
     live, lettered, the one in hand outlined. spotlight(null) eases back to every figure at its own size, the strip gone. The
     picture's frame and box never change (KIT.57): only the view inside them moves. Nothing leaves its layer, so every move,
     cut, fold and tap plays as before, on the figure in hand. */
  var cam = null, camAt = [1, 0, 0], camKey = null, camT = 0, CAMN = (window.__vmCamN = (window.__vmCamN || 0) + 1);
  function camMake() {
    if (cam && cam.view.parentNode === svg) return cam;
    var NS = 'http://www.w3.org/2000/svg', view = document.createElementNS(NS, 'g'), inner = document.createElementNS(NS, 'g'), clip = document.createElementNS(NS, 'clipPath'), cr = document.createElementNS(NS, 'rect'), id = 'vmcam' + CAMN;
    inner.setAttribute('id', id); view.setAttribute('class', 'vm-cam-view'); clip.setAttribute('id', id + 'c'); clip.setAttribute('clipPathUnits', 'userSpaceOnUse'); clip.appendChild(cr);
    Array.prototype.slice.call(svg.childNodes).forEach(function (n) { if (n.nodeName !== 'defs') inner.appendChild(n); });
    var defs = svg.querySelector(':scope > defs') || svg.insertBefore(document.createElementNS(NS, 'defs'), svg.firstChild); defs.appendChild(clip);
    view.appendChild(inner); svg.appendChild(view);
    cam = { view: view, inner: inner, id: id, clipRect: cr, strip: null };
    /* the frame is set by the host after the drawing (KIT.57), and the box may change size: the view is aimed again at once */
    var again = function () { if (!camKey || !cam || cam.view.parentNode !== svg) return; var k0 = camKey; camKey = null; camTo([k0], 0); };
    if (window.MutationObserver) new MutationObserver(again).observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
    if (window.ResizeObserver) { var lastR = ''; new ResizeObserver(function () { var r = svg.getBoundingClientRect(), k = Math.round(r.width) + 'x' + Math.round(r.height); if (k !== lastR) { lastR = k; again(); } }).observe(svg); }
    return cam;
  }
  /* the part of the picture's box the drawing can use, in its own units: the frame (viewBox), widened or heightened to the box's shape as
     the drawing is centred in it (xMidYMid meet), so the spotlight uses the whole box, not only the frame's own shape */
  function camFrame() { var b = svg.viewBox && svg.viewBox.baseVal, F = b && b.width ? [b.x, b.y, b.width, b.height] : [0, 0, +svg.getAttribute('width') || 470, +svg.getAttribute('height') || 300], r = svg.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) { var a = r.width / r.height, va = F[2] / F[3]; if (a > va) { var w = F[3] * a; F = [F[0] - (w - F[2]) / 2, F[1], w, F[3]]; } else { var h = F[2] / a; F = [F[0], F[1] - (h - F[3]) / 2, F[2], h]; } }
    return F; }
  function camSet(to, ms) {
    var from = camAt.slice(), t0 = 0, reduce = !ms || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches), my = ++camT;
    var put = function (c) { camAt = c; cam.view.setAttribute('transform', c[0] === 1 && !c[1] && !c[2] ? '' : 'translate(' + c[1].toFixed(2) + ' ' + c[2].toFixed(2) + ') scale(' + c[0].toFixed(4) + ')'); cam.view.style.setProperty('--vm-cam-k', (1 / (c[0] || 1)).toFixed(4)); };   /* the words keep their own size whatever the zoom (Hithesh, 24 Nov, G4 Q34: moves.css .vm-cam-view text) */
    if (reduce) { put(to); return Promise.resolve(); }
    return new Promise(function (res) { var done = false, fin = function () { if (done) return; done = true; if (my === camT) put(to); res(); };
      setTimeout(fin, ms + 120);   /* a page whose frames are paused (a hidden tab) still lands where it was going */
      var tick = function (now) { if (done) return; if (my !== camT) { done = true; return res(); } if (!t0) t0 = now; var u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      put([0, 1, 2].map(function (k) { return from[k] + (to[k] - from[k]) * e; })); if (u < 1) requestAnimationFrame(tick); else fin(); }; requestAnimationFrame(tick); });
  }
  function camStrip(figs, names, key, F, SH) {
    var NS = 'http://www.w3.org/2000/svg', g = document.createElementNS(NS, 'g'), y0 = F[1] + F[3] - SH, n = names.length, cw = F[2] / n, pad = Math.max(4, SH * 0.08);
    g.setAttribute('class', 'vm-cam-strip'); g.setAttribute('aria-hidden', 'true'); g.style.pointerEvents = 'none'; g.style.setProperty('--vm-thumb-words', 'hidden');   /* a verdict is written only under the figure in hand, never in the strip (Hithesh, 24 Nov, G4 Q34) */ var done = (scene && scene.done && scene.done()) || {};
    var bg = document.createElementNS(NS, 'rect'); [['x', F[0]], ['y', y0], ['width', F[2]], ['height', SH], ['class', 'vm-cam-bg']].forEach(function (a) { bg.setAttribute(a[0], a[1]); }); g.appendChild(bg);
    names.forEach(function (k, i) { var b = figs[k], x = F[0] + i * cw, cell = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'), fr = document.createElementNS(NS, 'rect');
      /* each cell takes its figure's own shape, so nothing of a neighbour shows above or below it (a phone's tall box, 19 Nov) */
      var aw = cw - 2 * pad, ah = SH - 2 * pad, sc = Math.min(aw / b[2], ah / b[3]), tw = b[2] * sc, th = b[3] * sc;
      [['x', x + pad + (aw - tw) / 2], ['y', y0 + pad + (ah - th) / 2], ['width', tw], ['height', th], ['viewBox', b.join(' ')], ['preserveAspectRatio', 'xMidYMid meet']].forEach(function (a) { cell.setAttribute(a[0], a[1]); });
      u.setAttribute('href', '#' + cam.id); cell.appendChild(u); g.appendChild(cell);
      var dn = k !== key && done[k]; if (dn) cell.setAttribute('class', 'vm-cam-was');   /* a figure already done rests in the strip (Hithesh, 24 Nov, G4 Q34): dimmed, with a tick */
      [['x', x + pad / 2], ['y', y0 + pad / 2], ['width', cw - pad], ['height', SH - pad], ['rx', 8], ['class', 'vm-cam-cell' + (k === key ? ' on' : '')]].forEach(function (a) { fr.setAttribute(a[0], a[1]); }); g.appendChild(fr);
      if (dn) { var tz = SH * 0.36, tk = document.createElementNS(NS, 'text'); [['x', x + cw - pad - tz * 0.15], ['y', y0 + pad + tz * 0.85], ['text-anchor', 'end'], ['class', 'vm-cam-tick']].forEach(function (a) { tk.setAttribute(a[0], a[1]); }); tk.style.fontSize = tz.toFixed(1) + 'px'; tk.textContent = dn === 'gap' ? '\u2715' : '\u2713'; if (dn === 'gap') tk.setAttribute('data-state', 'wrong'); g.appendChild(tk); } });
    return g;
  }
  /* spotlight(keys): one figure, ['B']; none, null; or 'follow': while moves play (playIds), each move that names a figure (cut:B,
     fold:C, take:D) gives that figure the picture before it plays, and the last figure worked keeps it until a move names another
     or the host asks for something else (the next step or card: one figure, or every figure).
     A step or card about several figures one after another so shows each as it is worked, the same in every form. */
  var camFollow = false;
  function spotlight(keys, ms) { var was = camFollow; camFollow = keys === 'follow'; if (camFollow) return was ? Promise.resolve() : camTo(null, ms); return camTo(keys, ms); }   /* follow starts on every figure, and keeps the last figure worked between its moves */
  function figOfId(id) { var m = /^[a-z]+:(.+)$/.exec(String(id)), f = m ? m[1].split(/[.:]/)[0] : null; return f != null && scene && scene.figOf ? scene.figOf(f) : f; }   /* a group's move is on its whole (Issues #151) */
  /* the spotlight changes figure by a fade in place (Hithesh, 24 Nov 2026, G4 Q34: "don't do the sliding in, sliding out ... one figure fade
     out, the next figure fade in"): the view and the kit's tap layer over the picture fade out, the view is aimed at the next figure (its clip
     too) while unseen, the layer is told to lay itself again, and both fade in. Before, the view glided from figure to figure, so the next
     figure's lines, and its first-time cue, showed at the frame's edge while it travelled. */
  function camFade(apply, ms) {
    var v = cam.view, lay = svg.parentNode ? Array.prototype.filter.call(svg.parentNode.children, function (c) { return c.classList && c.classList.contains('at-ptsvg'); }) : [], d = ms == null ? 220 : Math.min(ms, 220);
    var reduce = !d || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || +getComputedStyle(v).opacity === 0;
    var after = function () { try { svg.dispatchEvent(new CustomEvent('vm-cam', { bubbles: true })); } catch (e) {} };
    if (reduce) { apply(); after(); return Promise.resolve(); }
    var my = ++camT, fade = function (to) { [v].concat(lay).forEach(function (e) { e.style.transition = 'opacity ' + d + 'ms'; e.style.opacity = to; }); };
    fade('0');
    return new Promise(function (res) { setTimeout(function () { if (my === camT) { apply(); after(); } requestAnimationFrame(function () { fade(''); setTimeout(res, d); }); }, d); });
  }
  function camTo(keys, ms) {
    if (!svg || !scene || typeof scene.figs !== 'function') return Promise.resolve();
    var figs = scene.figs() || {}, names = Object.keys(figs), key = Array.isArray(keys) && keys.length === 1 ? String(keys[0]) : null;
    if (names.length < 3 || !figs[key]) key = null;
    if (key === camKey && (!cam || cam.view.parentNode === svg)) return Promise.resolve();
    camKey = key; camMake();
    if (cam.strip) { cam.strip.remove(); cam.strip = null; }
    if (scene.spotted) scene.spotted(key);
    if (!key) return camFade(function () { cam.view.removeAttribute('clip-path'); camSet([1, 0, 0], 0); }, ms);
    var F = camFrame(), SH = Math.min(F[3] * 0.22, Math.max.apply(null, names.map(function (k) { var b = figs[k]; return (F[2] / names.length) * 0.84 * b[3] / b[2]; })) + 0.03 * F[3]),   /* the strip as tall as its thumbnails need, at most a fifth of the box */ A = [F[0], F[1], F[2], F[3] - SH], b = figs[key], p = 0.04 * Math.max(b[2], b[3]);
    var s = Math.max(1, Math.min(3, A[2] / (b[2] + 2 * p), A[3] / (b[3] + 2 * p))), tx = A[0] + A[2] / 2 - s * (b[0] + b[2] / 2), ty = A[1] + A[3] / 2 - s * (b[1] + b[3] / 2);
    var strip = cam.strip = camStrip(figs, names, key, F, SH); svg.appendChild(strip);   // the strip stays put: only its outline moves on to the figure in hand
    return camFade(function () {
      [['x', b[0] - p], ['y', b[1] - p], ['width', b[2] + 2 * p], ['height', b[3] + 2 * p]].forEach(function (a) { cam.clipRect.setAttribute(a[0], a[1]); });
      cam.view.setAttribute('clip-path', 'url(#' + cam.id + 'c)'); camSet([s, tx, ty], 0); }, ms);
  }
  function applyGate() {
    if (!svg) return; var t = gate && gate.test;
    svg.querySelectorAll('[role=button], .vm-knob[data-key]').forEach(function (b) {
      var btn = b.getAttribute('role') === 'button', k = b.getAttribute('data-key'), snap = b.hasAttribute('data-snap') && typeof b._snapKeys === 'function', on = !gate || (snap ? !!t && b._snapKeys().some(t) : k != null && !!t && t(k));   /* a snapping line (MO-01 draft) is on while the gate takes any of its marks */
      if (on === !b.hasAttribute('data-tap-off')) return;
      if (on) { b.removeAttribute('data-tap-off'); if (btn) { b.removeAttribute('aria-disabled'); b.setAttribute('tabindex', '0'); } }
      else { b.setAttribute('data-tap-off', ''); if (btn) { b.setAttribute('aria-disabled', 'true'); b.setAttribute('tabindex', '-1'); } } });
    if (scene && scene.focus) scene.focus(gate && gate.focus && gate.focus.length ? gate.focus.map(String) : null);
  }
  function tapOnly(test, focus) { gate = test == null ? null : { test: typeof test === 'function' ? test : null, focus: focus || null }; applyGate(); }
  if (window.MutationObserver) new MutationObserver(function () { if (gate) applyGate(); }).observe(svgHost, { childList: true, subtree: true });
  /* readable text on a fill (16 Nov): judged in the next frame after the picture changes, before it is seen */
  if (window.MutationObserver) { var lgT = null, lgOwn = false, lgMo = new MutationObserver(function () { if (!lgOwn) lgRun(); });
    /* a fill that fades in (an animation, not a change to the page) is followed frame by frame while anything in the picture moves */
    var lgRun = function () { if (lgT) return; lgT = requestAnimationFrame(function () { lgT = null; lgOwn = true; try { legible(svg); } catch (e) { if (window.console) console.warn('legible', e); } lgMo.takeRecords(); lgOwn = false;
      if (svg && svg.isConnected && svg.getAnimations && svg.getAnimations({ subtree: true }).some(function (a) { return a.playState === 'running'; })) lgRun(); }); };
    lgMo.observe(svgHost, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'transform', 'd', 'x', 'y', 'data-shaded', 'data-hue', 'data-state', 'opacity', 'aria-hidden'] }); }   /* aria-hidden: a text brought in (M.reveal) is judged and fitted once it shows (25 Nov: a sentence or an answer faded in by an animation was never fitted) */
  function goTo(i, runIt) {   // the scene as it stands just before step i (the earlier steps replayed at once and silently), then step i if asked
    token++; M.cancelSounds(); build(i === 0); ctx.tries = 0;
    var rel = holdReplay(); M.gate(null); ctx.replaying = true;
    var chain = Promise.resolve(); for (var k = 1; k < i; k++) (function (k) { chain = chain.then(function () { return scene.steps[m.script[k].id](); }); })(k);
    return chain.then(function () { ctx.replaying = false; rel(); idx = i; mark(); say(Math.min(i, n - 1)); return runIt ? run(i) : null; }, function (e) { ctx.replaying = false; rel(); throw e; });
  }
  function run(i) {
    var tk = token, s = m.script[i]; busy = true; mark(); say(i); M.beatMark('move', s.id); ctx.reveal = ctx.tries >= 1; M.gate(Array.isArray(s.sounds) ? s.sounds : null);
    var f = scene.steps[s.id];
    return Promise.resolve().then(function () { if (!f) throw new Error('no step ' + s.id); return f(); }).then(holdBeat).then(function (r) {
      if (tk !== token) return r; idx = i + 1; busy = false; M.gate(null);
      if (s.id === 'judge' && r) { if (r.ok === false) { ctx.tries++; bRetry.hidden = !(scene.retryAt && ctx.tries < 2); } if (!inAll) M.sound(r.ok === false ? 'wrong' : 'right', 0, { end: true, free: true }); }   /* here the model's own Check stands in for the answer type, so it plays the verdict's sound once (KIT.114, gap 6) */
      mark(); if (idx < n) say(idx); else return answerSurface().then(function () { return r; }); return r;
    }, function (e) { busy = false; failed = e.message; mark(); M.gate(null); now.textContent = 'This step could not play: ' + e.message; if (window.console) console.error(m.id, e); });
  }
  function answerSurface(again) {   // the final answer gets the design system's answerFrame: a rounded surface in the action role, padded evenly, behind the whole expression; one per scene
    /* again: drawn afresh round every answer now shown (a question's write, played by playIds: 3 Dec 2026, KIT.95; until then only a model's Play all framed its answer) */
    if (again) { Array.prototype.forEach.call(svg.querySelectorAll('.vm-answer'), function (x) { x.remove(); }); answered = false; }
    if (answered || !scene.answer) return Promise.resolve(); answered = true;
    var els = scene.answer().filter(Boolean); els = els.concat.apply(els, els.map(function (e) { return e._movers || []; })); if (!els.length) return Promise.resolve();
    var inv = svg.getScreenCTM().inverse(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    els.forEach(function (e) { e.setAttribute('data-answer', ''); var r = e.getBoundingClientRect(); if (!r.width && !r.height) return; [[r.left, r.top], [r.right, r.bottom]].forEach(function (p) { var q = new DOMPoint(p[0], p[1]).matrixTransform(inv); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }); });
    if (x0 > x1) return Promise.resolve();
    /* the layers are the svg's children, or one group's where a scene wraps them to centre itself (MO-10's g.mo10-centre); the frame goes
       first in the labels layer, behind the whole expression, or behind the answer itself where neither holds */
    var root = svg.children.length === 1 && svg.firstElementChild.tagName === 'g' ? svg.firstElementChild : svg;
    var pad = 8, lay = root.children[3] || els[0].parentNode, rc = document.createElementNS(NS, 'rect');
    rc.setAttribute('class', 'vm-answer'); rc.setAttribute('data-role', 'action'); rc.setAttribute('aria-hidden', 'true'); rc.setAttribute('x', Math.max(1, x0 - pad)); rc.setAttribute('y', Math.max(1, y0 - pad)); rc.setAttribute('width', Math.min(vb[0] - 2, x1 + pad) - Math.max(1, x0 - pad)); rc.setAttribute('height', Math.min(vb[1] - 2, y1 + pad) - Math.max(1, y0 - pad)); rc.setAttribute('rx', 12);
    lay.insertBefore(rc, lay.firstChild); rc.style.opacity = 0;
    return M.fadeIn([rc]).then(function () { M.sound('soft-hit', 0, { free: true }); });
  }
  function step() { if (busy || idx >= n) return Promise.resolve(); return run(idx); }
  function retry() { var sid = m.script.map(function (s) { return s.id; }), at = scene.retryAt ? sid.indexOf(scene.retryAt) : -1; if (at < 0 && scene.retryAt) at = sid.indexOf('judge'); /* a script without the retry step (try each line) retries at the judge */ if (at < 0) return; var t = ctx.tries; ctx.picks.clear(); return goTo(at, false).then(function () { ctx.tries = t; bRetry.hidden = true; }); }
  function playAll() {
    if (busy) return Promise.resolve(); inAll = true; ctx.quietRight = true; build(true); var myTk = token, last = null;
    var chain = Promise.resolve(); m.script.forEach(function (s, i) { chain = chain.then(function () { if (token === myTk && !failed) return run(i).then(function (r) { last = r; }); }); });
    return chain.then(function () { inAll = false; ctx.quietRight = false; if (!failed && token === myTk) { if (!last || last.ok !== false) M.sound('solved', 0, { end: true, free: true }); else if (M.reduced()) M.sound('wrong', 0, { end: true, free: true }); } });   // Play all ends with solved alone
  }
  /* a question's steps may name one shape's move (MO-05 row, 9 Nov): ids of the form cut:A, fold:A, unfold:A (an unlabelled shape by its index, fold:#0) beside the script's own ids.
     playIds(ids) plays one question step's ids in order on the scene as it stands (fold:A keeps A folded when the same step also names unfold:A); its sounds are gated to the catalogue's
     lists for the steps it touches (fold:A may cut and lay back: cut, fold and unfold). replaySteps(lists) rebuilds the scene, plays every earlier step's ids at once and silently, then the
     last step's with motion: the scene as a question's step leaves it, reached from a reset. */
  /* 9 Nov, stage 1: try:P (MO-05: try one line, by label or #i) and lay:B (MO-05 pieces: one lay, by its id) are named the same way */
  var SHAPE_ID = /^(cut|fold|unfold|try|lay|shade|keep|apart|mark|kfold|kunfold|tryshade|show|hide):(.+)$/;
  function ownShape(id) { var m = /^([a-z]+):(.+)$/.exec(String(id)); return m && scene && Array.isArray(scene.shapeKinds) && scene.shapeKinds.indexOf(m[1]) >= 0 ? m : null; }   /* a scene's own one-at-a-time moves (26 Nov: the MO-08 tray's take:<piece>, back:<piece>), only where the scene names them */   // kfold:<k> (11 Nov): a kept fold on the outline form   // keep:<lines>, apart:r<k>, mark:<n> (MO-05 stage 3, W-MO05-11 to -13)   // shade:<g> (MO-05 stage 2, 10 Nov): one tint of a cut shape's parts
  /* KIT.120's floor (Design, 23 Nov): inside a play, a move holds its result until its beat reaches the low end of its range (VMoves.holdFloor) */
  function holdBeat(r) { var h = M.holdFloor ? M.holdFloor() : 0; return h > 0 ? M.wait(h).then(function () { return r; }) : r; }
  function runIds(ids, before) {   /* before(id): a promise awaited before each move (KIT.26 follow) */
    return ids.reduce(function (ch, id) { return ch.then(function () { return before ? before(id) : null; }).then(function () { M.beatMark('move', id); var mm = !scene.steps[id] && (SHAPE_ID.exec(id) || ownShape(id)); if (mm) { if (!scene.shape) throw new Error('step ' + id + ': this scene has nothing to play one at a time'); return scene.shape(mm[1], mm[2], mm[1] === 'fold' && ids.indexOf('unfold:' + mm[2]) >= 0); } var f = scene.steps[id]; return f ? f() : null; }).then(holdBeat); }, Promise.resolve());
  }
  function soundsFor(ids) { var want = {}, all = m.script.slice(); if (m.id === 'MO-05') (window.__VM_CAT && window.__VM_CAT.models.find(function (x) { return x.id === 'MO-05'; }) || { script: [] }).script.forEach(function (s) { if (!all.some(function (q) { return q.id === s.id; })) all.push(s); });   // a question step may name cut or fold on a scene whose Play-all script left them out
    ids.forEach(function (id) { var mm = SHAPE_ID.exec(id), k = mm ? mm[1] : id.split(':')[0];   /* a step on one part or group (take:g, count:A) sounds as its family */ (k === 'fold' && mm ? ['cut', 'fold', 'unfold'] : [k]).forEach(function (x) { want[x] = 1; }); }); var out = []; all.forEach(function (s) { if (want[s.id] && Array.isArray(s.sounds)) out = out.concat(s.sounds); }); return out; }
  var idsQ = Promise.resolve();   // a question step that arrives while the last one still plays waits its turn (a child may answer before a move ends); a rebuild drops what is queued
  function playIds(ids) {
    ids = [].concat(ids || []); if (!ids.length) return idsQ; var tk = token;
    idsQ = idsQ.then(function () { if (tk !== token) return; busy = true; mark(); M.gate(soundsFor(ids)); if (capN == null) caption(capNo(ids), ids);
      var follow = camFollow && scene && typeof scene.figs === 'function' && Object.keys(scene.figs() || {}).length >= 3;
      /* KIT.26 follow: each move's own figure takes the picture before it plays */
      var run0 = !follow ? runIds(ids) : runIds(ids, function (id) { if (tk !== token) return null; var f = figOfId(id), figs = scene.figs() || {}; return f && figs[f] ? camTo([f]) : null; })

      /* KIT.95: a scene that names its answer moves (frameAfter) frames its answer once one of them has played */
      var framing = scene && Array.isArray(scene.frameAfter) && ids.some(function (id) { return scene.frameAfter.indexOf(String(id).split(':')[0]) >= 0; });
      return run0.then(function () { return framing && tk === token ? answerSurface(true) : null; }).then(function () { if (tk !== token) return; busy = false; M.gate(null); mark(); }, function (e) { busy = false; failed = e.message; M.gate(null); mark(); now.textContent = 'This step could not play: ' + e.message; if (window.console) console.error(m.id, e); }); });
    return idsQ;
  }
  function capNo(ids) { var k = m.script.findIndex(function (x) { return x.id === String(ids[0]).split(':')[0]; }); return k >= 0 ? k + 1 : idx + 1; }   /* no host step: the script step the first move belongs to */
  function replaySteps(lists) {
    token++; M.cancelSounds(); build(false); idsQ = Promise.resolve(); lists = (lists || []).map(function (l) { return [].concat(l || []); });
    { var lastL = lists.filter(function (l) { return l.length; }).pop(); if (lastL && capN == null) caption(capNo(lastL), lastL); }   /* a picture reached from a reset rests on what its last moves did */
    var rel = holdReplay(); M.gate(null); ctx.replaying = true;   /* the earlier steps replay from what each one kept, never from the taps waiting for the last step (M08 review, 23 Nov: Rose's replay took Hibiscus's 3 taps) */
    return lists.slice(0, -1).reduce(function (ch, l) { return ch.then(function () { return runIds(l); }); }, Promise.resolve())
      .then(function () { ctx.replaying = false; rel(); return lists.length ? playIds(lists[lists.length - 1]) : null; }, function (e) { ctx.replaying = false; rel(); throw e; });
  }
  build(false);
  /* pickEls(key): the visible SVG elements that stand for a pick key (what the child sees, never the invisible hit strokes), for the player's own wrong shake: MO-05 lines cut<i> its
     dashed line (or its record, once tried) and its label; dots d<i> the dot; a row shape, a piece or a pair its group; any part drawn with partG (every model) its fill group and its
     edges. An unknown key gives []. Nothing is animated here. */
  function pickEls(key) {
    if (!svg || key == null) return []; key = String(key);
    if (scene && scene.pickEls) return (scene.pickEls(key) || []).filter(Boolean);   // a scene that keys its own picks answers for them all
    var p = svg.querySelector('[data-key="' + (window.CSS && CSS.escape ? CSS.escape(key) : key.replace(/"/g, '\\"')) + '"]'), g = p && p.parentNode;
    return g ? [g, g._edges].filter(Boolean) : [];
  }
  /* settle(what) (the thin player's contract, 1 Dec 2026): what a step leaves on the picture that is not the picture's state, cleared by
     the drawing that drew it, so a player never looks inside the picture for it:
       'verdicts'  a verdict a move wrote (a try's "B: Q, three go past it", a lay's or a fold's) leaves, faded with the kit's leave; the
                   copies, a whole's fill stay (W603, Admin, 1 Dec 2026)
       'picks'     the child's picks let go: the picks, their tint (data-picked) and their pressed state (G24, W724, 30 Nov 2026)
       'tabs'      a part the gate holds closed is never a tab stop, after a silent rest gave it back (QUESTION.27)
     returns a promise once it is done. */
  function settle(what) {
    if (what === 'verdicts') { var vs = svg ? [].slice.call(svg.querySelectorAll('text[data-try-verdict], text[data-verdict]')).filter(function (t) { return (t.textContent || '').trim() && +getComputedStyle(t).opacity > 0.05; }) : [];
      return vs.length && M.leave ? Promise.resolve(M.leave(vs)).catch(function () {}) : Promise.resolve(); }
    if (what === 'picks') { ctx.picks.clear(); host.querySelectorAll('[data-picked]').forEach(function (e) { e.removeAttribute('data-picked'); });
      host.querySelectorAll('[aria-pressed="true"]').forEach(function (e) { e.setAttribute('aria-pressed', 'false'); }); return Promise.resolve(); }
    if (what === 'tabs') { host.querySelectorAll('svg [data-tap-off][role=button]').forEach(function (b) { b.setAttribute('tabindex', '-1'); }); return Promise.resolve(); }
    return Promise.resolve();
  }   // settle
  /* dealt(played) and judge(inp, got, played) (the thin player's contract, 1 Dec 2026): a tap answer judged by the drawing that was tapped.
     played: the move ids the steps have played so far (a step's opens with it). A share (MO-06) dealt into groups (a 'group' played) is
     judged as whole groups: thing i is in group i mod g, and taps that break a group are not a share (M08 review, 23 Nov).
     judge returns { right, acc (the accepted set nearest the taps, or the count), split, outside (a tap outside `within`), countOnly (a count
     of an outline's parts on MO-05: the parts are not wrong, the count is; Admin, 23 Nov), wrong (the keys to mark wrong), marks (for the
     kit's targets), few (every tap right, not all of them tapped), slip (the input's own reply for these very taps or for how many, or
     null), lines (the taps are lines) }. The words around a slip are the player's. */
  function dealt(played) { if (m.id !== 'MO-06' || [].concat(played || []).indexOf('group') < 0) return null; return { groups: +vals.groups, per: (+vals.things || 0) / (+vals.groups || 1) }; }
  function judge(inp, got, played) {
    got = got.map(String); var within = (inp.within || []).map(String), d = dealt(played), groups = d ? d.groups : 0, per = d ? d.per : 0;
    var has = function (k) { return got.indexOf(k) >= 0; }, inW = function (k) { return within.indexOf(k) >= 0; };
    var outside = !!(within.length && got.some(function (k) { return !inW(k); }));
    var byG = groups ? got.reduce(function (o, k) { o[+k % groups] = (o[+k % groups] || 0) + 1; return o; }, {}) : null;
    var split = !!(groups && per && Object.keys(byG).some(function (g) { return byG[g] !== per; }));
    var alts = Array.isArray(inp.accept) && inp.accept.length && inp.accept.every(Array.isArray) ? inp.accept.map(function (a) { return a.map(String); }) : null;
    var acc = alts ? alts.reduce(function (b, a) { return a.filter(has).length > b.filter(has).length ? a : b; }, alts[0]) : inp.accept, accS = Array.isArray(acc) ? acc.map(String) : null;
    var right = !outside && !split && (typeof acc === 'number' ? got.length === acc : accS ? accS.length === got.length && accS.every(has) : false);
    var countOnly = typeof acc === 'number' && !split && !outside && got.every(function (k) { return /^p\d+$/.test(k); }) && m.id === 'MO-05';
    var wrong = accS && !split ? got.filter(function (k) { return accS.indexOf(k) < 0 || (within.length && !inW(k)); }) : got;
    var marks = typeof acc === 'number' || split ? { wrong: got } : { wrong: wrong, right: got.filter(function (k) { return wrong.indexOf(k) < 0; }) };
    var few = !!(accS && !split && !outside && got.length < accS.length && got.every(function (k) { return accS.indexOf(k) >= 0; }));
    var slips = inp.slips || {}, sorted = got.slice().sort().join('|'), named = got.length > 1 || !/^\d+$/.test(got[0]), byKey = !!(accS && !split && got.length === 1 && /^\d+$/.test(got[0]));
    var slip = few ? (named ? slips[sorted] : null) : split ? ((got.length !== acc && slips[String(got.length)]) || null) : (((named || byKey) && slips[sorted]) || (!byKey && slips[String(got.length)]) || null);
    return { right: right, acc: acc, split: split, outside: outside, countOnly: countOnly, wrong: wrong, marks: marks, few: few, slip: slip || null,
      lines: got.every(function (k) { return /^(.+\.)?cut\d+$/.test(k) || /^d\d+-d\d+$/.test(k); }) };
  }   // judge
  /* tryPicked(got, stepPlays) and missMoves(plays, own) (the thin player's contract, 1 Dec 2026): what a wrong answer plays, worked out
     by the drawing, whose moves they are.
     tryPicked: in Step by step a wrong pick is tried, that pick only, then the picture is the child's again (Hithesh, 24 and 25 Nov 2026):
       lines cut<i> are tried together (trysets) or each (try:#i); any other pick with a try of its own is tried (try:<key>), and where the
       step's own moves name a piece (pair:<piece>.<whole>, try:<piece>.<whole>) a whole is tried with that piece, never with the last piece
       this picture tried (W603, Admin, 1 Dec 2026: try:<whole> lays the current piece). Returns the ids to play, or [].
     missMoves: a step's first miss shows its move (STEP.24, METHOD.26): the step's own moves, or Design's after_wrong as this question
       names them (try -> try:Q), with every move the kit marks as telling left out; an empty after_wrong plays nothing. */
  function tryPicked(got, stepPlays) {
    got = (got || []).map(String); if (!got.length) return [];
    var isCut = got.every(function (k) { return /^cut\d+$/.test(k); });
    if (isCut) return knows('trysets') ? ['try:' + got.map(function (k) { return '#' + k.slice(3); }).join('+') + (got.length === 1 ? '+' : '')] : knows('try') ? got.map(function (k) { return 'try:#' + k.slice(3); }) : [];
    if (!knows('try')) return [];
    var n = {}, piece = null; [].concat(stepPlays || []).forEach(function (id) { var mm = /^(?:pair|try):([^.:]+)\.[^.]+$/.exec(String(id)); if (mm) { n[mm[1]] = (n[mm[1]] || 0) + 1; if (piece == null || n[mm[1]] > n[piece]) piece = mm[1]; } });
    return got.map(function (k) { return 'try:' + (piece && k.indexOf('.') < 0 && k !== piece ? piece + '.' : '') + k; }).filter(knows);
  }
  function missMoves(plays, own) {
    var base = function (id) { return String(id).split(':')[0]; }; plays = [].concat(plays || []);
    if (Array.isArray(own) && !own.length) return [];
    var picked = Array.isArray(own) && own.length ? (plays.filter(function (id) { return own.indexOf(base(id)) >= 0; }).length ? plays.filter(function (id) { return own.indexOf(base(id)) >= 0; }) : own.slice()) : plays;
    var cat = window.__VM_CAT && window.__VM_CAT.models ? window.__VM_CAT.models.find(function (x) { return x.id === m.id; }) : null, pool = (m.script || []).concat((cat && cat.script) || []);
    ((cat && cat.variants) || []).forEach(function (v) { pool = pool.concat(v.script || []); });
    return picked.filter(function (id) { var e = pool.find(function (x) { return x.id === base(id); }); return !!e && e.tells === false; });
  }   // missMoves
  /* knows(id) (stage 3, 10 Nov): whether the scene plays an id its Play-all script leaves out (MO-05 keep, apart, unfold after fold:r1, mark:4, keep:H,V): a host plays such an id with
     playIds or replaySteps, as it plays a shape's own move */
  function knows(id) { id = String(id); return !!(scene && ((scene.steps && scene.steps[id]) || ((SHAPE_ID.test(id) || ownShape(id)) && scene.shape))); }
  /* canPlay(id) (fault #3, the cut-over, 1 Dec 2026): knows(id), and where the id is one shape's move (kind:target) played through the scene's
     shape(), whether that target names something in the scene, asked of the scene's own canPlay(kind, target) without playing it. Widget.check
     asks it, so a move whose target names nothing (fold:R with no line R, lay:Z with no lay Z) is refused before any form plays it. The player
     still plays through knows: nothing here changes what plays. A scene with no canPlay is taken at its word, as before. */
  function canPlay(id) { id = String(id); if (!knows(id)) return false; if (scene.steps && scene.steps[id]) return true;
    var m = /^([a-z]+):(.+)$/.exec(id); return !m || typeof scene.canPlay !== 'function' || scene.canPlay(m[1], m[2]) !== false; }
  return { model: m, play: playAll, step: step, reset: reset, goTo: goTo, playIds: playIds, replaySteps: replaySteps, stepNo: stepNo, pickEls: pickEls, dealt: dealt, judge: judge, settle: settle, tryPicked: tryPicked, missMoves: missMoves, discs: m.id !== 'MO-10', knows: knows, canPlay: canPlay, tapOnly: tapOnly, spotlight: spotlight, slider: function () { return scene && scene.slide || null; }, quiet: function () { return scene && scene.quiet || null; },   /* the ladder: MO-08's quiet lay */ order: function () { return (m.script || []).map(function (x) { return x.id; }); },   /* the drawing's moves in its Play-all order (the thin player: never read from the model) */ wipes: function () { return knows('untry') ? ['untry'] : []; },   /* the move that wipes the lines a wrong Check tried (Admin, 23 Nov), for the host to play */ picks: function () { return ctx.picks; }, one: function (on) { ctx.one = !!on; }, unpick: function (keys) { [].concat(keys || []).map(String).forEach(function (x) { if (ctx._unpick && ctx._unpick[x]) ctx._unpick[x](); else ctx.picks.delete(x); }); }, onTap: function (fn) { ctx.onTap = fn || null; },   /* the child's taps, as the drawing keeps them (the thin player, 2 Dec 2026): the picks as keys, one pick at a time, let go of some, and each tap told */ state: function () { return { idx: idx, busy: busy, failed: failed, tries: ctx.tries }; }, ctx: ctx };
}

/* a model with variants gets a second example on the same card: a small switch at the top ('Example: default | variant'); each example is its own player (Play all, Step, Back,
   Replay, Reset, its own step pills); switching resets the scene. The default stays exactly as it was. */
function variantModel(m, vid) { var vr = (m.variants || []).find(function (x) { return x.id === vid; }); if (!vr) return null; return Object.assign({}, m, { script: vr.script, _variant: vr.id, _label: vr.label, example: vr.example }); }
function mountSwitch(h, m) {
  h.innerHTML = ''; h.classList.add('cc-theme'); follow(h); var bar = document.createElement('div'); bar.className = 'vm-ex'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Example');
  var lab = document.createElement('span'); lab.className = 'vm-lab'; lab.textContent = 'Example:'; bar.appendChild(lab);
  var stage = document.createElement('div'), api = { cur: null }, opts = [{ id: null, label: m.default_label || 'The G4 and G5 example' }].concat(m.variants.map(function (x) { return { id: x.id, label: x.label }; }));
  var bs = opts.map(function (o) { var b = document.createElement('button'); b.type = 'button'; b.className = 'vm-btn vm-opt'; b.textContent = o.label; b.setAttribute('data-variant', o.id || 'default'); b.addEventListener('click', function () { pick(o.id); }); bar.appendChild(b); return b; });
  function pick(id) { bs.forEach(function (b, i) { b.setAttribute('aria-pressed', String((opts[i].id || null) === (id || null))); }); var mm = id ? variantModel(m, id) : m; stage.className = ''; api.cur = mount(stage, mm); api.model = mm; return api.cur; }
  h.appendChild(bar); h.appendChild(stage); pick(null); api.pick = pick; return api;
}
function mountAll(root, cat) {
  window.__VM_CAT = cat; var by = {}; cat.models.forEach(function (m) { by[m.id] = m; }); var out = {};
  Array.prototype.forEach.call(root.querySelectorAll('[data-vm]'), function (h) {
    var m = by[h.getAttribute('data-vm')]; if (!m || !CC[m.id]) return;
    try { if (m.variants && m.variants.length && m.variants.every(function (x) { return CC[m.id + ':' + x.id]; })) { var sw = mountSwitch(h, m); out[m.id] = sw.cur; out[m.id + ':switch'] = sw; } else out[m.id] = mount(h, m); } catch (e) { h.textContent = 'This model could not be drawn: ' + e.message; if (window.console) console.error(m.id, e); }
  });
  return out;
}
/* One way to answer (QUESTION.27): what a tap input lets the picture take. A pick key names one kind of target, on one shape:
   <shape>.cut<k> a shape's line, <shape>.p<k> a shape's part, <shape>:<k> a whole's part (MO-10, MO-07), cut<k> a line, p<k> a part,
   d<k> a dot (d<i>-d<j> a join), anything else a whole picked as one (its label). gateOf(input) → {test, focus} for api.tapOnly:
   with `within`, exactly those targets (a join's dots from its pairs); else the kinds and shapes its `accept` and its slips name
   (a count with nothing named leaves every target live: test null). focus: the shapes the keys sit on, when every key sits on one
   (a whole picked as one is a choice among the wholes: no focus). An input that is not a tap on the picture: a still (test false). */
function keyKind(k) { k = String(k); var m = /^(.+)\.(cut|p)(\d+)$/.exec(k); if (m) return { shape: m[1], kind: m[2] }; m = /^(.+):(\d+)$/.exec(k); if (m) return { shape: m[1], kind: 'part' };
  if (/^cut\d+$/.test(k)) return { shape: '', kind: 'cut' }; if (/^d\d+(-d\d+)?$/.test(k)) return { shape: '', kind: 'dot' }; if (/^p\d+$/.test(k)) return { shape: '', kind: 'p' }; return { shape: k, kind: 'whole' }; }
function gateOf(inp) {
  if (!inp || ['tap_model', 'tap_picture'].indexOf(inp.type) < 0) return { test: false, focus: null };
  var flat = function (a) { return [].concat.apply([], [].concat(a == null ? [] : a).map(function (x) { return Array.isArray(x) ? x : [x]; })).map(String); };
  var dots = function (ks) { var o = {}; ks.forEach(function (k) { o[k] = 1; String(k).split('-').forEach(function (d) { if (/^d\d+$/.test(d)) o[d] = 1; }); }); return o; };
  var within = flat(inp.within), named = within.length ? within : flat(typeof inp.accept === 'number' ? [] : inp.accept).concat(Object.keys(inp.slips || {}).filter(function (k) { return !/^\d+$/.test(k); }).join('|').split('|').filter(Boolean));
  if (!named.length) return { test: null, focus: null };
  var kk = named.map(keyKind), shapes = {}, kinds = {}; kk.forEach(function (x) { kinds[x.kind] = 1; shapes[x.shape] = 1; });
  var focus = kk.every(function (x) { return x.kind !== 'whole' && x.shape; }) ? Object.keys(shapes) : null, test;
  if (within.length) { var ok = dots(within); test = function (k) { return !!ok[String(k)]; }; }
  else test = function (k) { var x = keyKind(k); return !!kinds[x.kind] && (x.kind === 'whole' || !!shapes[x.shape]); };
  return { test: test, focus: focus };
}
/* G33 (the SMEs' 790.5 review, 30 Nov 2026, p94s1-1-f2-790: "red crosses cover the letters A and B"): a part's cross sits on its centre, where a
   part's letter often sits too. Once a scene is drawn, a cross that would lie over a letter (any word of the picture) is moved to just beside it,
   on its right, at its height; the tick that takes its place later takes the same place. */
function markBeside(svg) {
  var texts = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return !t.classList.contains('vm-mark') && (t.textContent || '').trim(); }).map(function (t) { try { var b = t.getBBox(); return b.width ? b : null; } catch (e) { return null; } }).filter(Boolean);
  if (!texts.length) return;
  var beside = function (mk, t) { var b = mk.getBBox(); mk.setAttribute('x', (t.x + t.width + b.width / 2 + 4).toFixed(2)); mk.setAttribute('y', (t.y + t.height / 2 + b.height * 0.35).toFixed(2)); };
  /* a part that knows its own letter (g._labEl) puts its cross beside that letter: its centre can fall inside another part (an L round a cross) */
  var words = Array.prototype.filter.call(svg.querySelectorAll('text'), function (t) { return !t.classList.contains('vm-mark') && /^\s*\S{1,3}\s*$/.test(t.textContent || ''); });   /* a part's letter: a short word */
  Array.prototype.forEach.call(svg.querySelectorAll('g'), function (g) { var mk = g._mark; if (!mk || !mk.getBBox || !mk.classList || !mk.classList.contains('vm-mark')) return;
    var lb = g._labEl && (g._labEl.textContent || '').trim() ? g._labEl : null;
    /* else the short word drawn inside the part's own shape (a part lettered on the picture, its centre in another part) */
    if (!lb && g._path && g._path.isPointInFill) lb = words.find(function (t) { try { var b = t.getBBox(), pt = svg.createSVGPoint(); pt.x = b.x + b.width / 2; pt.y = b.y + b.height / 2; return b.width && g._path.isPointInFill(pt); } catch (e) { return false; } }) || null;
    if (!lb) return; try { var t = lb.getBBox(); if (t.width) { beside(mk, t); mk._beside = true; } } catch (e) { } });
  Array.prototype.forEach.call(svg.querySelectorAll('text.vm-mark'), function (mk) { if (mk._beside) return; var b; try { b = mk.getBBox(); } catch (e) { return; } if (!b.width) return;
    var hit = texts.find(function (t) { return b.x < t.x + t.width && t.x < b.x + b.width && b.y < t.y + t.height && t.y < b.y + b.height; }); if (!hit) return;
    beside(mk, hit); });
}
/* MO-08 thumbnails (17 Nov): each piece and whole of a candidates scene as its own small picture, all at ONE scale and on the scene's grid, for a
   Match pairs tile (KIT.74): { P: '<svg …>', A: '<svg …>' }, keyed by label. Colours follow the tile's text (currentColor), so both themes read. */
function mo8Thumbs(v, o) {
  o = o || {}; var maxW = o.w || 140, maxH = o.h || 76, gr = mo8GridOf(v), pad = 3, out = {};
  var all = mo8TryPieces(v).map(function (pc) { return { o: pc, piece: true }; }).concat((v.candidates || []).map(function (c) { return { o: c }; }));
  all.forEach(function (x) { x.g = mo5PieceGeo(x.o); x.b = x.g.bb; });
  var s = Math.min.apply(null, all.map(function (x) { return Math.min(maxW / Math.max(1, x.b[2] - x.b[0]), maxH / Math.max(1, x.b[3] - x.b[1])); }));
  all.forEach(function (x, i) { var b = x.b, w = s * (b[2] - b[0]), hh = s * (b[3] - b[1]), W = Math.ceil(w + 2 * pad), H = Math.ceil(hh + 2 * pad), tx = pad - s * b[0], ty = pad - s * b[1], grid = '';
    if (gr) { var lat = mo8Lattice(gr.kind, s * gr.cell, 0, 0), a = null; x.g.polys.forEach(function (pp) { pp.forEach(function (q) { if (!a || q[1] > a[1] + 1e-6 || (Math.abs(q[1] - a[1]) <= 1e-6 && q[0] < a[0])) a = q; }); });
      lat.x0 = s * a[0] + tx; lat.y0 = s * a[1] + ty; lat.x0 -= Math.ceil(lat.x0 / lat.g) * lat.g; lat.y0 -= Math.ceil(lat.y0 / (2 * lat.hh)) * 2 * lat.hh;   /* the grid through the shape's corner, started off the left and top edges (an even row, so the triangles keep their parity) */
      grid = '<path d="' + mo8GridPath(lat, 0, W, 0, H) + '" fill="none" stroke="currentColor" stroke-width="1" opacity=".28"/>'; }
    var lab = x.o.label != null && String(x.o.label) !== '' ? String(x.o.label) : (x.piece ? 'piece' : '#' + i);
    out[lab] = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' + (gr ? '<clipPath id="mo8t' + (++CLIPN) + '"><path d="' + pathMap(x.g.segs, s, tx, ty) + '"/></clipPath>' : '')
      + '<path d="' + pathMap(x.g.segs, s, tx, ty) + '" fill="currentColor" fill-opacity="' + (x.piece ? '.22' : '.08') + '"/>' + (gr ? '<g clip-path="url(#mo8t' + CLIPN + ')">' + grid + '</g>' : '')
      + '<path d="' + pathMap(x.g.segs, s, tx, ty) + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'; });
  return out;
}
/* what On your own plays once a tap answer is right (OWN.1; moved here from practice-bank-player2.js on 21 Nov so the motion audit plays what the
   player plays): MO-05 lines tried only where tapped (Hithesh, 12 Nov), MO-08 candidates only those tapped, MO-05's row only the shapes picked (21 Nov) */
function ownPlays(plays, got, vf, typed) {
  var ids = [].concat(plays || []), keys = [].concat(got || []).map(String);
  /* MO-09's cut form (v8, 26 Nov, G5 M02): a right name the child typed that is not the strip's own (8/20 on 2/5 cut into 3) replays the cut by
     the child's number: fold, write and times take it (fold:4, write:4); past 100 parts the strip stays and only the name is written by the rule */
  var cv = vf && vf.model === 'MO-09' && vf.values && vf.values.cutAgain ? vf.values : null, tm = cv && typed != null ? /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(typed)) : null;
  if (tm && cv.start) { var tn = +tm[1], td = +tm[2], s0 = cv.start, bb = td / s0[1];
    if (bb % 1 === 0 && bb >= 2 && tn === s0[0] * bb && bb !== +cv.cutAgain) return ids.filter(function (id) { return !(String(id) === 'fold' && s0[1] * bb > 100); }).map(function (id) { return /^(fold|write|times)$/.test(String(id)) ? id + ':' + bb : id; }); }
  /* OWN.1 (Hithesh, 21 Nov, on MO-05's row: "whichever is the selection that student is doing, we will only do the animation of that one particular
     shape"): once right, a row replays only the shapes picked, in the row's order, as one move (fold:A,B,D cuts, folds and lays them back
     together when there are three or more, KIT.70), never every shape of the row */
  var shs = vf && ((vf.values || {}).shapes || vf.shapes), row = vf && vf.model === 'MO-05' && Array.isArray(shs) && shs.length ? shs.map(sh => sh && sh.label != null ? String(sh.label) : null) : null;   /* a figure keeps its shapes in values */
  if (row && keys.every(k => row.includes(k)) && ids.some(id => /^(cut|fold|unfold|try)(:|$)/.test(id))) {
    var pick = row.filter(l => l != null && keys.includes(l)).join(',');
    return [(ids.some(id => /^(fold|try)(:|$)/.test(id)) ? 'fold:' : 'cut:') + pick];
  }
  /* a tap on lines: a try names a line the child picked, never another (Hithesh, 24 Nov, G4 Q29 step 2: H and V picked, and the step's plays
     tried T, R, H, V): try:<label> / try:#i of a line not picked is dropped; a try of the picked lines, keep, cut and the rest stay */
  if (keys.length && keys.every(k => /^cut\d+$/.test(k)) && ids.some(id => /^try:[^+]+$/.test(id))) {
    var labs = ((vf && vf.values) || {}).labels || [], picked = keys.map(k => +k.slice(3));
    var lineOf = function (a) { if (/^#\d+$/.test(a)) return +a.slice(1); var j = labs.indexOf(a); return j; };
    ids = ids.filter(function (id) { var mm = /^try:([^+]+)$/.exec(id); if (!mm) return true; var j = lineOf(mm[1]); return j < 0 || picked.indexOf(j) >= 0; });
  }
  /* any other tap whose pick has its own try (MO-08's wholes, a row's shapes, MO-07's pieces): a step's tries are kept only for what the child
     picked (Hithesh, 25 Nov 2026, M02's G4 Q5: "try A, try B, try D, try C" played every whole after C was tapped); a list with no try
     of the pick is left as it is */
  if (keys.length && !keys.every(k => /^cut\d+$/.test(k)) && ids.some(id => /^try:[^+]+$/.test(id))) {
    var mine = ids.filter(function (id) { var mm = /^try:([^+]+)$/.exec(id); return !mm || keys.indexOf(mm[1]) >= 0; });
    if (mine.some(function (id) { return /^try:/.test(id); })) ids = mine;
  }
  if (ids.length !== 1 || ids[0] !== 'try' || !keys.length) return ids;
  /* a cut into n > 2 equal parts (MO-05 `parts`, PIC.17): the picked lines are cut together and the parts counted, one try of the set (24 Nov) */
  if (keys.every(k => /^cut\d+$/.test(k)) && vf && vf.model === 'MO-05' && +((vf.values || {}).parts) > 2) return ['try:' + keys.map(k => +k.slice(3)).sort((a, b) => a - b).map(i => '#' + i).join('+') + (keys.length === 1 ? '+' : '')];
  if (keys.every(k => /^cut\d+$/.test(k))) return keys.map(k => 'try:#' + k.slice(3)).sort((a, b) => +a.slice(5) - +b.slice(5));
  if (vf && vf.model === 'MO-08' && vf.variant === 'candidates') return keys.slice().sort().map(k => 'try:' + k);
  return ids;
}
/* the beat budget (KIT.120, 22 Nov): before a question plays, each of its plays (every Step by step step, every See it done card, On your own's replay of a
   right answer) is timed in a hidden frame of its own (the motion audit's clock: timers and moves run in their own time, at once, in their own window, so
   nothing on the page waits or is touched), as the player plays it: teach the first, shorten the rest (VMoves.play). A play's range is the sum of its beats'
   ranges by kind (a kind's first comparison beat, a later one, or a mark beat: KIT.120's beat_ms {compare_first, compare, mark}); a play over it is timed again at each
   level in turn (1 a target's copies together, 2 the bounce dropped, 3 the way back faded) and keeps the lightest that brings it within its
   range; still over at level 3, it plays there (never merged, never sped up: Design splits the step). The range is KIT.120's, from the catalogue
   (time_budget.beat_ms, written from design-language.json); no range, no budget. budgetFor(item[, {cat, range}]) resolves to
   {'step 2': {beats, range: [lo, hi], level, ms0, ms, fits}, …} for every play that moves, or null. */
var BUDGET_PLANS = {}, BUDGET_FRAME = null;
function budgetFrame() {
  if (BUDGET_FRAME) return BUDGET_FRAME;
  BUDGET_FRAME = new Promise(function (res, rej) {
    var src = function (name) { var s = Array.prototype.filter.call(document.scripts, function (x) { return x.src && (x.src.split('?')[0].split('/').pop() === name); })[0]; return s ? s.src : null; };
    var me = src('models.js'); if (!me) return rej(new Error('budgetFor: models.js is not loaded from a file'));
    var js = ['canvas.js', 'cc-sfx.js', 'moves.js', 'models.js'].map(src).filter(Boolean).concat([me.replace(/models\.js(\?.*)?$/, 'motion-audit.js')]);
    var css = Array.prototype.map.call(document.querySelectorAll('link[rel="stylesheet"]'), function (l) { return l.href; }), q = function (u) { return String(u).replace(/&/g, '&amp;').replace(/"/g, '&quot;'); };
    var f = document.createElement('iframe'); f.setAttribute('aria-hidden', 'true'); f.setAttribute('tabindex', '-1'); f.setAttribute('title', 'beat budget');
    f.style.cssText = 'position:fixed;left:-12000px;top:0;width:1200px;height:900px;border:0;visibility:hidden;pointer-events:none';
    f.srcdoc = '<!doctype html><html><head><meta charset="utf-8">' + css.map(function (h) { return '<link rel="stylesheet" href="' + q(h) + '">'; }).join('') + '</head><body>'
      + js.map(function (u) { return '<script src="' + q(u) + '"><\/script>'; }).join('') + '</body></html>';
    f.onload = function () { var w = f.contentWindow; if (w && w.VMotion && w.VModels && w.VMoves && w.VMoves.play) res(w); else rej(new Error('budgetFor: the frame did not load the models')); };
    (document.body || document.documentElement).appendChild(f);
  });
  return BUDGET_FRAME;
}
function budgetFor(item, o) {
  o = o || {}; var cat = o.cat || window.__VM_CAT, range = o.range || (cat && cat.time_budget && cat.time_budget.beat_ms);
  if (!item || !cat || !range || !Array.isArray(range.compare_first) || !Array.isArray(range.compare) || !Array.isArray(range.mark)) return Promise.resolve(null);
  /* a play's range (KIT.120): the first comparison beat of each kind (try, lay) compare_first, each later one compare, every other beat mark */
  var rangeOf = function (p) { var kc = p.beat_kinds || {}, f = (kc.try ? 1 : 0) + (kc.lay ? 1 : 0), l = (kc.try || 0) + (kc.lay || 0) - f, nu = kc.numeral || 0, nm = Math.max(0, p.beats - f - l - nu), rc = range.count || range.mark;
    return [0, 1].map(function (i) { return f * range.compare_first[i] + l * range.compare[i] + nm * range.mark[i] + nu * rc[i]; }); };   /* numeral: each number of a count the step asks for (23 Nov) */
  var copy = JSON.parse(JSON.stringify(item)), key = JSON.stringify([copy.item_id || copy.id, copy.figure, copy.steps_figure, copy.steps, copy.see, copy.respond]);
  if (window.VMoves) window.VMoves.RANGE = range;   /* the player's plays hold each beat to its floor (KIT.120) */
  if (BUDGET_PLANS[key]) return BUDGET_PLANS[key];
  return (BUDGET_PLANS[key] = budgetFrame().then(function (F) { if (F.VMoves) F.VMoves.RANGE = range;
    var plan = {}, open = function (k, n) { var e = plan[k + ' ' + n]; return !!e && !e.fits; };
    var run = function (pick, only) { return F.VMotion.check([JSON.parse(JSON.stringify(copy))], { cat: cat, budget: pick, only: only }).then(function (r) { return r.plays; }); };
    var chain = run(function () { return null; }).then(function (plays) { plays.forEach(function (p) { if (!p.beats) return; var rg = rangeOf(p);
      plan[p.kind + ' ' + p.n] = { beats: p.beats, kinds: p.beat_kinds, range: rg, level: 0, ms0: p.ms, ms: p.ms, fits: p.ms <= rg[1] }; }); });
    [1, 2, 3].forEach(function (L) { chain = chain.then(function () { if (!Object.keys(plan).some(function (k) { return !plan[k].fits; })) return;
      return run(function (k, n) { return open(k, n) ? { level: L } : null; }, open).then(function (plays) { plays.forEach(function (p) { var e = plan[p.kind + ' ' + p.n]; if (!e || e.fits) return;
        e.level = L; e.ms = p.ms; e.fits = p.ms <= e.range[1]; }); }); }); });
    return chain.then(function () { return plan; });
  }).catch(function (e) { if (window.console) console.warn('beat budget', e); return null; }));
}
/* whether a play's step asks for the count (KIT.120, 23 Nov): its ask (or a card's words, or On your own's question for its replay) says "how many" or
   "count". Then each number is its own beat; else numbers after the first arrive together (VMoves.countBadge). key: 'step n', 'card n', 'feedback n' */
function countAsked(item, key) {
  var m = /^(step|card|feedback) (\d+)$/.exec(String(key || '')); if (!item || !m) return false; var n = +m[2] - 1, txt = '';
  if (m[1] === 'step') { var s = (item.steps || [])[n] || {}; txt = [s.ask, s.nav].join(' '); }
  else if (m[1] === 'card') { var c = ((item.see || {}).cards || [])[n] || {}; txt = [c.reads, c.say].join(' '); }
  else { var r = [].concat(item.respond || [])[n] || {}; txt = [r.ask, r.label, n === 0 ? item.stem : ''].join(' '); }
  return /\bhow many\b|\bcount\b/i.test(txt);
}

/* where each thing a child may tap on this picture is (Hithesh, 24 Nov 2026: a tap on a visual model takes the On the picture answer
   types' states exactly, so the kit draws the targets, AnswerTypes.pictureTargets, and the model only says where they are): every
   live target (role=button, data-key, not gated off) as { key, label, kind, el } and its place in el's own units: a cut line
   { x1, y1, x2, y2 }, a dot { x, y }, a part (its outline is el's), a whole object on its disc (el is the object). pickEls is the
   scene's api.pickEls, which knows what each key shows on. */
function tapTargets(svg, pickEls) {
  var out = [], seen = {};
  Array.prototype.forEach.call(svg.querySelectorAll('[role=button][data-key]'), function (h) {
    var key = h.getAttribute('data-key'); if (seen[key] || h.hasAttribute('data-tap-off') || (h.closest && h.closest('.at-ptsvg'))) return; seen[key] = 1;
    var label = h.getAttribute('aria-label') || key, els = []; try { els = (pickEls && pickEls(key)) || []; } catch (e) { els = []; }
    els = [].concat(els).filter(function (e) { return e && e.nodeType === 1; });
    var isLine = function (e) { return /^line$/i.test(e.tagName) && e.getAttribute('x1') != null && !e.classList.contains('vm-halo'); };
    if (/(^|\.)cut\d+$/.test(key) || /^line$/i.test(h.tagName)) {   /* a row's line is <label>.cut<k> (MO-05.1; Hithesh, 24 Nov, G4 Q34): the line itself is the target, as on one shape, never the row's round pad */
      var L = els.filter(isLine).find(function (e) { return e.classList.contains('cand'); }) || els.find(isLine) || (isLine(h) ? h : null);
      if (!L) return;
      var a = [+L.getAttribute('x1'), +L.getAttribute('y1')], b = [+L.getAttribute('x2'), +L.getAttribute('y2')];
      /* a line the model clips to its shape (MO-05's cuts through a rhombus) is the part of it the child sees: its ends where it meets the shape */
      var cp = L.getAttribute('clip-path') || (L.parentNode && L.parentNode.getAttribute && L.parentNode.getAttribute('clip-path')), m = cp && /url\(#([^)]+)\)/.exec(cp), clip = m && svg.querySelector('#' + CSS.escape(m[1])), sh = clip && clip.querySelector('path,polygon,rect,circle,ellipse');
      if (sh && sh.isPointInFill) { var N = 240, inside = []; for (var i = 0; i <= N; i++) { var t = i / N, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; var pt = svg.createSVGPoint(); pt.x = q[0]; pt.y = q[1]; if (sh.isPointInFill(pt) || (sh.isPointInStroke && sh.isPointInStroke(pt))) inside.push(q); }
        if (inside.length > 1) { a = inside[0]; b = inside[inside.length - 1]; } }
      out.push({ key: key, label: label, kind: 'line', el: L, x1: a[0], y1: a[1], x2: b[0], y2: b[1] }); return;
    }
    if (/^d\d+$/.test(key) && /^circle$/i.test(h.tagName)) { out.push({ key: key, label: label, kind: 'point', el: h, x: +h.getAttribute('cx'), y: +h.getAttribute('cy') }); return; }
    var g = h.parentNode, obj = h.classList.contains('vm-pad') && !h.hasAttribute('data-tap-shape') && g && Array.prototype.find.call(g.children, function (c) { return c.classList && c.classList.contains('vm-pf') && !c.classList.contains('mo5-pf'); });
    if (obj && !svg.querySelector('.vm-whole')) { out.push({ key: key, label: label, kind: 'whole', el: obj }); return; }
    var shape = els.map(function (e) { return /^(path|rect|polygon|circle|ellipse)$/i.test(e.tagName) ? e : e.querySelector && e.querySelector('path.vm-pf, path.vm-part'); }).find(Boolean)
      || (/^(path|rect|polygon|circle|ellipse)$/i.test(h.tagName) ? h : g && g.querySelector && g.querySelector('path.vm-pf, path.vm-part'));
    if (shape) { var tgt = { key: key, label: label, kind: 'part', el: shape };
      /* a card tapped as a shape (data-tap-shape, MO-05's row) keeps its printed cut in sight: the lines drawn on it go with its target, and the kit draws them over its picked fill (Admin, W115, 30 Nov) */
      if (h.hasAttribute('data-tap-shape') || (els.length && /vm-pf/.test(shape.getAttribute('class') || '') && !/mo5-pf/.test(shape.getAttribute('class') || ''))) { var sb = shape.getBoundingClientRect();   /* G33 (790.4-S3): a whole sheet tapped as one keeps its cut lines over its pick too, not only a short card */
        tgt.over = Array.prototype.filter.call(svg.querySelectorAll('line.vm-pe, path.vm-pe'), function (e) { if (e.closest('.at-ptsvg')) return false; var r = e.getBoundingClientRect(); if (/^path$/i.test(e.tagName) && r.width > sb.width * 0.9 && r.height > sb.height * 0.9) return false; var mx = r.left + r.width / 2, my = r.top + r.height / 2; return mx > sb.left && mx < sb.right && my > sb.top && my < sb.bottom; }); }
      out.push(tgt); }
  });
  return out;
}

/* The thin player's contract (1 Dec 2026): what a player needs of a drawn picture, asked of the drawing, so no player keeps a list of a
   drawing's insides.
   still(svg): a copy of the picture as it stands, for the picture build (See it done's answer as the picture, G41): what is the child's
     to tap (a pad, a hit area, a target's mark) and what a move said (a verdict, a lay's caption, a ghost) left out (p80s1-3).
   notesOff(svg): See it done's picture shows the picture, not the notes a drawing writes in words ("4 equal parts", SEE.12): those
     are hidden, a verdict written as a row goes whole; a name the drawing marks as a label (data-label-kind, its small captions apart)
     and words read aloud (data-say) stay (Issues #364, G4 Q61); of numerals stacked on one spot only the newest shows (G4 Q57). */
var STILL_DROP = '.vm-mark, [role=button], .vm-pad, .vm-hit, text[data-verdict], text[data-lay], .mo10-verdict, .vm-ghost';
function still(svg) { if (!svg) return null; var cp = svg.cloneNode(true); cp.removeAttribute('id'); cp.setAttribute('aria-hidden', 'true');
  cp.querySelectorAll(STILL_DROP).forEach(function (e) { e.remove(); }); return cp; }
var isWords = function (t) { var s = String(t == null ? '' : t); return (s.match(/[a-z]{2,}/gi) || []).length >= 2 || /[a-z]{4,}/i.test(s); };
function notesOff(svg) { if (!svg) return; var at = {};
  svg.querySelectorAll('text.vm-n').forEach(function (t) { var key = Math.round(+t.getAttribute('x') || 0) + ',' + Math.round(+t.getAttribute('y') || 0); (at[key] = at[key] || []).push(t); });
  Object.keys(at).forEach(function (k) { var ts = at[k], seen = {}; ts.forEach(function (t) { seen[t.textContent.trim()] = 1; });
    if (Object.keys(seen).length > 1) ts.forEach(function (t, i) { t.style.display = i === ts.length - 1 ? '' : 'none'; }); });
  svg.querySelectorAll('text').forEach(function (t) { if (t.closest('[data-label-kind]') && !t.classList.contains('sm')) return; if (t.hasAttribute('data-say')) return;
    if (document.documentElement.classList.contains('pl2-ladder') && t.closest('[data-cc-part=label]')) return;   /* a name Content Canvas draws on a part (Rose, Mogra, Marigold) is the picture's own label: it stays through every card (Admin, 3 Dec 2026, G4 Q64) */
    if (isWords(t.textContent)) (t.closest('.vm-verdict') || t).style.display = 'none'; }); }
/* The Playground a picture plays (the thin player, 1 Dec 2026; STEP.45, STEP.47): asked of the drawings, never kept in a player.
   playground(f, form): whether the picture f ({model, variant, values}) plays the question's Playground form, its usual form or another
     whose idea it carries (G4 Q100, Q820, Q376), and that form as the Play draws it so far.
   tryIt(f): whether its moves can be played before step 1 (Try it, STEP.45). */
var PLAY_TRY = ['MO-05', 'MO-06', 'MO-07', 'MO-08', 'MO-09'];
function playFormOf(f) { var v = (f && f.values) || {};
  if (f.model === 'MO-05') return 'cut';
  if (f.model === 'MO-07') return f.variant === 'wall' || (Array.isArray(v.rows) && typeof v.rows[0] === 'number') ? 'wall' : 'rows';
  if (f.model === 'MO-08') return Array.isArray(v.tray) ? 'tray' : 'lay';
  if (f.model === 'MO-06') return 'share';
  if (f.model === 'MO-09') return 'fold';
  if (f.model === 'MO-10') return 'parts';
  return null; }   /* the form a picture plays as its own */
function playFits(f, form) { var v = (f && f.values) || {};
  if (form === playFormOf(f)) return form !== 'cut' || !Array.isArray(v.folds);
  if (f.model === 'MO-05' && form === 'fold') return Array.isArray(v.folds) && /^M00H(\d+)V\1H0Z$/.test(String(v.outline || '').replace(/\s+/g, ''));   /* a square sheet folded in half and in half again */
  if (f.model === 'MO-05' && form === 'row') return Array.isArray(v.shapes) && v.shapes.filter(function (sh) { return sh && sh.label != null && String(sh.label) !== ''; }).length >= 2;   /* a row of cards, each with its printed cut (G4 W115) */
  if (f.model === 'MO-05' && form === 'parts') return Array.isArray(v.cuts) && Array.isArray(v.lays) && v.tap === 'parts';   /* a rectangle to cut into equal parts and shade */
  return false; }
function playCan(f) { var v = (f && f.values) || {};   /* the pictures each form's Play draws so far */
  if (f.model === 'MO-05') return (v.outline != null && !v.shapes || Array.isArray(v.shapes) && v.shapes.length && v.shapes.every(function (sh) { return sh && sh.outline && !sh.folds; })) && !v.pieces && !v.folds && !(+v.parts > 2);   /* halves on one outline, or on each sheet of a row (G27: one sheet at a time) */
  if (f.model === 'MO-07' && Array.isArray(v.a) && Array.isArray(v.b)) return true;   /* a pair, a against b (G4 Q376) */
  if (f.model === 'MO-07') return f.variant === 'wall' || (Array.isArray(v.rows) && typeof v.rows[0] === 'number')
    || (Array.isArray(v.rows) && v.rows.length >= 2 && v.rows.every(function (q) { return q && Array.isArray(q.f) && +q.f[1] >= 2; }) && !v.show);   /* rows: two or more wholes of one size, each cut into equal parts (G4 M03) */
  if (f.model === 'MO-10') return !Array.isArray(v.wholes) && ['circle', 'bar', 'grid', 'tiles'].indexOf(v.whole || 'circle') >= 0;   /* one whole in equal parts (G4 M01, M02) */
  if (f.model === 'MO-09') return !v.cutAgain && !Array.isArray(v.sheets) && Array.isArray(v.start) && (+v.before || 0) < 4;   /* folded paper (G4 M05) */
  if (f.model === 'MO-06') return !Array.isArray(v.frames) && +v.things >= 4 && +v.things <= 48 && +v.groups >= 2;   /* sharing: the question's own things, dealt loose */
  if (f.model === 'MO-08') return (!Array.isArray(v.tray) || +v.want >= 2) && !Array.isArray(v.heaps) && (!Array.isArray(v.candidates) || v.candidates.length >= 1);   /* laying copies; a tray with one kind wanted (G4 Q39); candidate wholes (G4 W603) */
  return false; }
function playground(f, form) { return !!(f && form) && !!playFits(f, form) && (form !== playFormOf(f) || !!playCan(f)); }
function tryIt(f) { return !!f && PLAY_TRY.indexOf(f.model) >= 0; }
/* optionPicture(pic, figs, label) (the thin player, 1 Dec 2026; W-KIT-1, KIT.102): a picture option drawn by a drawing, as the still
   to mount: {model, variant, values, at}. figs are the question's pictures ({kind: 'vm', model, variant, values}); an option of the same
   drawing shares their values, overriding only the keys it gives. An option on a row (a variant 'row' of the drawings that hold a row of
   shapes) is one shape, taking from the row only what holds for one shape, and the row's entry with the option's letter where its own
   values draw no shape (G4 Q465, Q466). An option that brings its own list takes everything the figure sets except what points into the
   figure's list by place (open point #19, G4 Q590, Q753). Moved from the player unchanged. */
var OPT_ROW = { 'MO-10': ['wholes', ['whole']], 'MO-05': ['shapes', ['outline', 'shape']] };
var OPT_OWN_LIST = ['rows', 'wholes', 'shapes', 'candidates', 'heaps'], OPT_BY_PLACE = ['groups', 'pairs', 'lays', 'lay', 'compare', 'focus', 'order', 'links'];
function optBase(bv, ov) {
  if (!OPT_OWN_LIST.some(function (k) { return ov[k] != null && bv[k] != null; })) return bv;
  var keep = Object.assign({}, bv); OPT_BY_PLACE.forEach(function (k) { if (ov[k] === undefined) delete keep[k]; }); return keep;
}
function optionPicture(pic, figs, label) {
  var o = pic.vm || pic; figs = (figs || []).filter(function (f) { return f && f.kind === 'vm'; }); var own = 'variant' in o;   /* variant: null is the drawing's own scene */
  var base = figs.find(function (f) { return (!o.model || f.model === o.model) && (!own || (f.variant || null) === (o.variant || null)); }) || null;
  var row = !own && base && base.variant === 'row' && OPT_ROW[base.model];
  if (row) { var bv = base.values || {}, ov = o.values || {}, listK = row[0], shapeK = row[1], one = {};
    ['material', 'given'].forEach(function (k) { if (bv[k] !== undefined) one[k] = bv[k]; });
    if (!shapeK.some(function (k) { return ov[k] != null; })) { var e = (bv[listK] || []).find(function (x) { return x && label != null && String(x.label) === String(label); });
      if (e) { var shape = Object.assign({}, e); delete shape.label; Object.assign(one, bv.base || {}, shape); if (!shapeK.some(function (k) { return one[k] != null; }) && bv[shapeK[0]] != null) one[shapeK[0]] = bv[shapeK[0]]; } }
    return { model: base.model, variant: undefined, values: Object.assign({}, one, ov), at: o.at != null ? o.at : null }; }
  var b0 = base || figs[0];
  return { model: o.model || (b0 && b0.model), variant: (own ? o.variant : base && base.variant) || undefined,
    values: Object.assign({}, optBase((base && base.values) || {}, o.values || {}), o.values || {}), at: o.at != null ? o.at : null };
}
/* tapAnswer(inp, fig) (the thin player, 1 Dec 2026): moved from the Review Room's call reader (wx/player.js) unchanged. */
/* join the dots on the widget's picture (G4 W214, 30 Nov 2026): the original's join answer (`sets` / `pairs` of dot ids, slips keyed
     "d0|d4" for one cut) was written for its own drawn dots, judged by the player's join input; on the widget's picture the model's
     dots take the taps (models.js MO-05: two dots tapped make the pick d<i>-d<j>, i < j, where the picture draws more than one line,
     else the two dots stay picked), and the player judges those picks by `accept` (and `within`). The original's accept names dots
     ([["d0", "d4", "d2", "d6"]]), so a set of lines never matched and Check always missed. Where the picture draws lines, each join input
     is given its answer as the model's line picks (["d0-d4", "d2-d6"]), loses a `within` of dots, and has its slips keyed as the picks
     the player reads ([...picks].sort().join('|')). */
  var dotN = function (k) { return +String(k).replace(/^d/, ''); }, lineKey = function (a, b) { var p = [dotN(a), dotN(b)].sort(function (x, y) { return x - y; }); return 'd' + p[0] + '-d' + p[1]; };
function tapAnswer(inp, fig) {
    if (!inp || typeof inp !== 'object' || inp.type !== 'tap_picture' || !inp.join || !fig || fig.kind !== 'vm') return;
    var vals = fig.values || {}; if (!Array.isArray(vals.dots)) return;
    var lines = +vals.joins > 1; if (!lines && inp.accept != null) return;   /* one line: the model keeps the two dots picked, as the answer names them */
    var asPick = function (p) { return lines ? [lineKey(p[0], p[1])] : [p[0], p[1]].map(function (k) { return 'd' + dotN(k); }); };
    var sets = Array.isArray(inp.sets) ? inp.sets : Array.isArray(inp.pairs) ? inp.pairs.map(function (p) { return [p]; }) : (vals.answer || []).map(function (s) { return (Array.isArray(s) && Array.isArray(s[0])) ? s : [s]; });
    var alts = sets.filter(Array.isArray).map(function (S) { return [].concat.apply([], S.filter(Array.isArray).map(asPick)); }).filter(function (a) { return a.length; });
    if (!alts.length) return;
    inp.accept = alts.length === 1 ? alts[0] : alts;
    /* `within` named the dots a tap may land on; the picks are lines now, so a list of dots alone limits nothing the model takes */
    if (lines && Array.isArray(inp.within) && inp.within.every(function (k) { return /^d\d+$/.test(String(k)); })) delete inp.within;
    if (inp.slips && typeof inp.slips === 'object') {
      var sl = {}; Object.keys(inp.slips).forEach(function (k) { var ps = String(k).split('|'), ks;
        if (ps.every(function (x) { return /^d\d+-d\d+$/.test(x); })) ks = ps.map(function (x) { var q = x.split('-'); return lines ? lineKey(q[0], q[1]) : null; });   /* lines: "d0-d1|d0-d2" */
        else if (ps.length === 2 && ps.every(function (x) { return /^d?\d+$/.test(x); })) ks = asPick(ps);   /* one cut, its two dots: "d0|d4" */
        if (!ks || ks.some(function (x) { return !x; })) { sl[k] = inp.slips[k]; return; }
        sl[ks.slice().sort().join('|')] = inp.slips[k]; });
      inp.slips = sl;
    }
}

/* sayKeys(figs, keys) (the thin player, 1 Dec 2026): a tap answer's keys said in words, by the drawing whose keys they are, for the box
   that shows an answer: lines (cut<i>) by their letters on the picture, else '' (the box gives way to the question's answer in words;
   dots too, 11 Nov, G4 Q19); an unlabelled row of the comparison chart (MO-07) by its fraction (Issues #364, G5 Q88); null where the
   keys are said as they are. figs: the steps' picture, then On your own's. Moved from the player unchanged. */
function sayKeys(figs, ks) {
  var steps = figs[0], own = figs[1];
  if (ks.length && ks.every(function (k) { return /^(cut\d+|d\d+(-d\d+)?)$/.test(k); })) { var fv = ((steps && steps.values) || (own && own.values) || {}), lab = fv.labels || [];
    var named = ks.map(function (k) { var mm = /^cut(\d+)$/.exec(k); return mm && lab[+mm[1]] != null ? String(lab[+mm[1]]) : null; });
    return named.every(Boolean) ? named.join(' and ') : ''; }
  var rv = (steps || own || {}), rr = rv.kind === 'vm' && rv.model === 'MO-07' && rv.values && Array.isArray(rv.values.rows) ? rv.values.rows : null;
  if (rr && ks.length && ks.every(function (k) { return /^\d+$/.test(k) && rr[+k] && Array.isArray(rr[+k].f) && rr[+k].label == null; })) return ks.map(function (k) { return rr[+k].f[0] + '/' + rr[+k].f[1]; }).join(', ');
  return null;
}
/* taken(fig, moves): the keys a list of moves colours: each take:<group> of the figure, by its group's keys (#13; moved from the player, 2 Dec 2026).
   paints(fig, parts): whether On your own's parts are coloured on one picture (tap_model.paint; Kishor, 12 Nov, G4 Q456): two or more parts, each a
   count of pieces tapped on the same one-whole picture, each playing one take:<group> of the figure (moved from the player unchanged).
   discsOn(box): the objects of a drawn scene that take the tap disc (a dashed disc under an object tapped; none for the parts of a whole, a cut's tab
   or a dot): [{g, obj}], the disc's group and the object it sits under (moved from the player unchanged). */
function taken(fig, moves) { var gs = fig && fig.values && Array.isArray(fig.values.groups) ? fig.values.groups : [], out = new Set();
  [].concat(moves || []).forEach(function (id) { var mm = /^take:(.+)$/.exec(String(id)), g = mm && gs.find(function (x) { return String(x.id) === mm[1]; }); if (g) [].concat(g.keys || []).forEach(function (k) { out.add(String(k)); }); }); return out; }
function takes(moves) { return [].concat(moves || []).some(function (m) { return /^take:/.test(String(m)); }); }
function paints(fig, P) { if (P.length < 2 || !fig || fig.model !== 'MO-10' || !P.every(function (p) { return p.pic; }) || P.some(function (p) { return p.inp.paint === false; })) return false;
  var ids = new Set(((fig.values && fig.values.groups) || []).map(function (g) { return String(g.id); }));
  return P.every(function (p) { return typeof p.inp.accept === 'number' && Array.isArray(p.inp.plays) && p.inp.plays.length === 1 && /^take:/.test(p.inp.plays[0]) && ids.has(String(p.inp.plays[0]).slice(5)); }); }
function discsOn(box) { var out = []; box.querySelectorAll('.vm-pad').forEach(function (pad) { if (pad.hasAttribute('data-tap-shape') || (pad.closest('svg') && pad.closest('svg').querySelector('.vm-whole'))) return;
    var g = pad.parentNode, obj = g && [].slice.call(g.children).find(function (c) { return c.classList && c.classList.contains('vm-pf') && !c.classList.contains('mo5-pf'); }); if (obj) out.push({ g: g, obj: obj }); }); return out; }
/* The drawing contract (the thin player, 2 Dec 2026): what a player asks of any drawn picture, so a new drawing plays with no player change.
   Any new widget's drawing (Design's, on Content Canvas) registers itself: VModels.define(id, { mount(host, values, opts) -> api,
   check?(values) -> [problems], acts?: { <do>: act }, still?(svg), playground?(fig, form), tryIt?(fig) }). VModels.mount then mounts it as it
   mounts Books' drawings, and the api it returns is filled out to the contract with the defaults below, so a drawing gives only what it does.
   The contract, method by method (a drawing's own reading of each):
     order()                the moves in its Play-all order (ids)          knows(id) / canPlay(id)   whether it plays a move id
     playIds(ids)           play moves, a promise when they rest            replaySteps(lists)        replay steps' moves silently, to the end
     goTo(k, anim) / play() / step() / reset()                              stepNo(n, ids)            the screen reader's caption for a step
     tapOnly(on, focus)     which parts take taps (false: none; null: all)  spotlight(what)           the view on one figure of a row, or none
     pickEls(key)           the drawn things a tap key stands for           picks() / one(on) / unpick(keys) / onTap(fn)   the child's taps
     judge(inp, got, played) a tap answer judged: {right, acc, wrong, marks, few, slip, ...}  dealt(played)   a share's groups, or null
     tryPicked(got, plays) / missMoves(plays, own)   what a wrong answer plays                wipes()   the move that wipes a wrong try
     settle('verdicts'|'picks'|'tabs')   a step's marks cleared             quiet()   the child's own moves on the picture (lay, try), or null
     discs                  whether its objects take the tap disc           state() / slider()
   A move id is the drawing's own ('cut', 'take:g1'): the widget's adapter turns a call's {do, on} into it; the player plays it as given. */
var DEFINED = {}, P0 = function () { return Promise.resolve(); };
var CONTRACT = { order: function () { return []; }, knows: function () { return false; }, canPlay: function () { return false; }, playIds: P0, replaySteps: P0, goTo: P0, play: P0, step: P0, reset: P0,
  stepNo: function () {}, tapOnly: function () {}, spotlight: P0, pickEls: function () { return []; }, one: function () {}, unpick: function () {}, onTap: function () {},
  judge: function (inp, got) { return { right: false, acc: inp && inp.accept, wrong: got || [], marks: { wrong: got || [] }, few: false, slip: null, lines: false, split: false, outside: false, countOnly: false }; },
  dealt: function () { return null; }, tryPicked: function () { return []; }, missMoves: function () { return []; }, wipes: function () { return []; }, settle: P0,
  quiet: function () { return null; }, slider: function () { return null; }, state: function () { return {}; } };
function define(id, drawing) { if (!id || !drawing || typeof drawing.mount !== 'function') throw new Error('VModels.define: ' + id + ' needs a mount(host, values, opts)'); DEFINED[id] = drawing; }
function defined(id) { return DEFINED[id] || null; }
function mountDefined(host, spec) { var d = DEFINED[spec.model || spec.id], errs = d.check ? [].concat(d.check(spec.values || {}) || []) : []; if (errs.length) throw new Error(errs.join('; '));
  var api = d.mount(host, spec.values || {}, { variant: spec.variant, area: spec.area }) || {}, picks = new Set(), out = { model: { id: spec.model || spec.id, script: [] }, discs: false };
  Object.keys(CONTRACT).forEach(function (k) { out[k] = typeof api[k] === 'function' ? api[k].bind(api) : CONTRACT[k]; });
  if (typeof api.picks !== 'function') out.picks = function () { return picks; }; else out.picks = api.picks.bind(api);
  if (api.discs != null) out.discs = !!api.discs; return out; }
/* the contract's own names (site/WIDGET-CONTRACT.md) on every mounted drawing, over the methods the player calls: light(what) the view lit before
   an answer, playMove(name, on) one move by its name, still() a clean copy of the picture at rest */
function named(api, host) { if (!api || api.playMove) return api; api.light = function (what) { return api.spotlight(what == null ? null : what); };
  api.playMove = function (name, on) { return api.playIds([String(name) + (on != null && on !== '' ? ':' + on : '')]); };
  api.still = function () { return still(host && host.querySelector('svg')); }; return api; }
window.VModels = { define: define, defined: defined, contract: Object.keys(CONTRACT).concat(['picks', 'discs']), actOf: actOf, taken: taken, takes: takes, paints: paints, discsOn: discsOn, budgetFor: budgetFor, thumbs: function (f) { return f && f.model === 'MO-08' ? mo8Thumbs(f.values || {}) : {}; },   /* Match pairs' tiles (KIT.74): each piece's and whole's own picture, where the drawing makes them */  playground: playground, tryIt: tryIt, still: still, notesOff: notesOff, tapAnswer: tapAnswer, optionPicture: optionPicture, sayKeys: sayKeys, tapTargets: tapTargets, countAsked: countAsked, ownPlays: ownPlays, legible: legible, mo8Thumbs: mo8Thumbs, gateOf: gateOf, keyKind: keyKind, variantModel: variantModel, frac: fracHtml, fracify: fracify, words: words, mount: function (host, spec, cat) { if (spec && spec.area !== undefined) window.VModels.area = spec.area; if (spec && DEFINED[spec.model || spec.id]) return named(mountDefined(host, spec), host);   /* a drawing registered with define: mounted by its own mount, filled out to the contract (site/WIDGET-CONTRACT.md) */   /* the box the picture is drawn in, its width over its height (0: not known), given with the picture (the thin player, 1 Dec 2026): a drawing that lays out to it reads it as it is made (MO-05 v24, MO-10 v15) */ var c = cat || window.__VM_CAT, m = c && c.models.find(function (x) { return x.id === (spec.model || spec.id); }); if (m && spec.renderer) m = Object.assign({}, m, { _renderer: spec.renderer });   /* accepted, and read by no scene (3 Dec 2026: Content Canvas draws every scene) */ if (m && spec.variant) { var vm = variantModel(m, spec.variant) || (CC[m.id + ':' + spec.variant] ? Object.assign({}, m, { _variant: spec.variant }) : null); if (!vm) throw new Error('VModels.mount: ' + m.id + ' has no variant ' + spec.variant); var ve = spec.values && (spec.values.shapes || spec.values.pieces) ? validate(m.id, spec.values) : []; if (ve.length) throw new Error(ve.join('; ')); if (spec.renderer) vm._renderer = spec.renderer; return named(mount(host, vm, spec.values || {}), host); }   /* a variant the catalogue does not list yet but a scene draws (MO-05 row, 9 Nov) plays the model's own script, whose ids it shares */ if (!m) throw new Error('VModels.mount: no model ' + (spec.model || spec.id) + ' in the catalogue'); var errs = validate(m.id, spec.values || {}); if (errs.length) throw new Error(errs.join('; ')); return named(mount(host, m, spec.values), host); }, mountModel: mount, validate: validate, presets: PRESETS, limits: LIMITS, mountAll: mountAll, scenes: CC, canvasScenes: CC, relayScenes: CC, canvasFor: canvasFor, relayFor: canvasFor, stepSounds: function (id, s) { return s.sounds || []; } };
})();
