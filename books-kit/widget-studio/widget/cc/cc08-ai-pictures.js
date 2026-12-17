/* CBFDW08 · AI-proposed moves, the pictures (4 Dec 2026, KIT.128; orchestrator's ruling: a move a widget lacks is built, never covered with
   the closest move). State: ai_proposed, for Design to keep, change or move into Content Canvas. Books' own layer beside Design's widget and
   beside cc08-ai.js; nothing in Content Canvas is copied or changed, and CBFDW08.js is not edited: this file extends the widget at load.

   The moves (each an option on CBFDW08's move list, drafts.json; the verb in CBFDW08.json `verbs`, `needs` and call-ref.json):
     dots     Open · dots on the outline (any shape; joindots, the old Cut option, is the same idea and stays accepted as its verb, the cut
              along the lines joined): dots on the whole's edge for the child to join (M07-A02 g2, M07-A04 g3); the join is
              Cut · along the line the child tries. A cut shape takes Content Canvas's own dots (figure cut-shape `dots`, brought in by
              move:fadeIn); a bar or a circle, which has none, takes the layer's dots, drawn as Content Canvas draws its own
     kcut     Cut · along the kept line only: a shape with named lines falls into its halves along the line(s) that make halves (Content
              Canvas's movePieces moves each side's pieces apart); after it Count numbers the halves and
              Write names a half (M07-A02 steps 3, 4)
     gcut     Cut · as the question gives it, equal or not: the given cut that does not say "equal" (M07-A03's sheet in one half and two
              quarters); it plays as Cut · into equal parts plays the given cut
     had      Copy · the ways already had, beside the sheet: small copies of the sheet above it, each cut a way already had (ways_had:
              upright, level, diagonal, other diagonal; default level and diagonal) (M07-A04 step 4)
     layhad   Lay · a part onto a way already had, turned or turned over: a copy of the sheet's first part glides onto a part of a way
              already had (on: that way's place), turning (turn, degrees) or turned over (flip); it covers (marked right: not a new way)
              or not (left dashed: a new way)
     row      Open · as a row of cut copies to pick from: copies of the shape under it, lettered, each cut its own way, some into the
              equal parts asked (copies: names or {lines, right}; default by the denominator) (M07-A03 g1 and g5, M07-A04 g1)
     another  Copy · the same fraction on another whole, to pick: lettered pictures under the whole, one the same fraction on another
              whole, the others not (other_wholes: [{shape, parts, shaded, right}]) (M08-A01 step 3)
   And on a row or the pictures to pick, the widget's own moves: Judge rings the right pictures; Spotlight · the shares only lights the
   right pictures and dims the rest (See it done's right path).

   How it plays: CBFDW08's act0 is wrapped (WidgetCC.widget('CBFDW08')): these verbs give Content Canvas acts and this layer's own acts,
   { ai8b: '<piece>', when: 'before' | 'after', … }. ContentCanvasBoard.validate and .render are wrapped as cc08-ai.js wraps them (this file
   loads after it): the ai8b acts are taken out of the spec, and the player plays a step's 'before' acts, then the step, then its 'after'
   acts. The layer draws in Content Canvas's tokens (var(--cc-*)) and timing, still under reduced motion. Read and play only. */
(function (root) {
'use strict';
var KEY = 'ai8b';
/* verbs by kind (tests/test_cc_maker_pack.py reads this line): {"one whole": ["dots", "kcut", "gcut", "had", "layhad", "row", "another"]} */
var VERBS = ['dots', 'kcut', 'gcut', 'had', 'layhad', 'row', 'another'];

/* ---- the board: ai8b acts out of the spec Content Canvas sees, played by this layer ---- */
var B = root.ContentCanvasBoard;
if (B && !B.__cc08pics) {
  var isMine = function (a) { return a && typeof a === 'object' && typeof a[KEY] === 'string'; };
  var split = function (spec) {
    var clean = JSON.parse(JSON.stringify(spec || {})), ai = {}, open = [];
    (clean.steps || []).forEach(function (s) {
      [['do', s.do], ['afterRight', (s.afterRight || {}).do]].forEach(function (l) {
        if (!l[1]) return; var keep = [];
        l[1].forEach(function (a) { if (isMine(a) && a.opening) { var key = JSON.stringify(a); if (open.indexOf(key) < 0) open.push(key); return; }   // the given picture: drawn as the board opens, every form
          if (isMine(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[a.when === 'before' && l[0] === 'do' ? 'before' : 'after'].push(a); } else keep.push(a); });
        if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; } else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
      });
      var ex = s.expect || {};
      if (isMine(ex.play)) { (ai[s.id] = ai[s.id] || { before: [], after: [] }).after.push(ex.play); delete ex.play; }
    });
    return { spec: clean, ai: ai, open: open.map(function (x) { return JSON.parse(x); }) };
  };
  var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
  var validate0 = B.validate, render0 = B.render;
  W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
  W.render = function (el, spec, cat, opts) {
    var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
    if (!p || p.ok === false) return p;
    var L = layer(el, p), play0 = p.play, destroy0 = p.destroy;
    /* a row of cut copies given at the opening (KIT.128, gap 1): the shape is drawn in the top of its slot, so the row has the band under it,
       in every form (a See it done board's shape fills its slot otherwise, and the row had no room) */
    if (sp.open.some(function (a) { return a[KEY] === 'pictures' && a.room; }) && modelSlot(el)) modelSlot(el).classList.add('cc08b-room');
    if (sp.open.length) { var A0 = el.__cc08ai; L.opened = new Promise(function (r) { setTimeout(function () { r(Promise.resolve(A0 && A0.opened).then(function () { return run(L, sp.open); })); }, 0); }); }
    p.play = function (id, o) {
      var a = sp.ai[id] || { before: [], after: [] };
      return Promise.resolve(L.opened).then(function () { return run(L, a.before); }).then(function () { return play0.call(p, id, o); }).then(function (x) { return run(L, a.after).then(function () { return x; }); });
    };
    if (sp.open.some(function (a) { return a[KEY] === 'pictures' && a.room; })) watchOpen(L);
    p.destroy = function () { if (L.unwatch) L.unwatch(); try { L.box.remove(); } catch (e) { } return destroy0 ? destroy0.apply(p, arguments) : undefined; };
    return p;
  };
  W.__cc08pics = true;
  root.ContentCanvasBoard = W;
}

/* ---- the layer ---- */
var NS = 'http://www.w3.org/2000/svg';
var CSS = [
  '.cc08b-layer{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:visible}',
  '.cc08b-layer svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
  // a dot as Content Canvas draws its own (figure cut-shape dots): the surface, a muted ring
  '.cc08b-dot{fill:var(--cc-surface);stroke:var(--cc-muted);stroke-width:2}',
  // a picture is Content Canvas's cut-shape in a foreignObject (C1): its drawing fills the picture's box, as cc08-ai's ways had do
  '.cc08b-pic-cc{overflow:visible}.cc08b-pic-cc svg{display:block;width:100%;height:100%}',
  '.cc08b-laid{fill-opacity:.85;stroke-width:2.5;transform-box:fill-box;transform-origin:center}.cc08b-laid:where(:not([data-state=correct],[data-state=wrong])){fill:var(--cc-surface2);stroke:var(--cc-ink)}',   // judged, Content Canvas's practice paint shows (this unlayered rule beats layer cc)
  '.cc08b-laid[data-verdict=short]{stroke:var(--cc-muted);stroke-dasharray:7 5}',
  // the shape in the top of its slot, the band under it for the row given at the opening (Content Canvas's drawing keeps its own frame)
  '.cc08b-room svg.cc-figure{height:60% !important}'
].join('\n');
function style() { if (document.getElementById('cc08b-css')) return; var s = document.createElement('style'); s.id = 'cc08b-css'; s.textContent = CSS; document.head.appendChild(s); }
var reduced = function () { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function ms(el, name, dflt) { var v = (getComputedStyle(el).getPropertyValue(name) || '').trim(), n = parseFloat(v); return reduced() ? 0 : isNaN(n) ? dflt : /ms$/.test(v) ? n : n * 1000; }
function tok(el, name, dflt) { return (getComputedStyle(el).getPropertyValue(name) || '').trim() || dflt; }
var wait = function (t) { return new Promise(function (r) { setTimeout(r, t); }); };
function anim(n, frames, dur, ease) { if (!dur || !n.animate) { Object.assign(n.style, frames[frames.length - 1]); return Promise.resolve(); } return n.animate(frames, { duration: dur, easing: ease, fill: 'forwards' }).finished.then(function () { Object.assign(n.style, frames[frames.length - 1]); }, function () { }); }
function mk(tag, at) { var n = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); return n; }
// the fade is Content Canvas's own (move:fadeIn: --cc-enter, --cc-ease-out, reduced motion); the layer only waits its stagger first, hidden
function fadeIn(n, el, delay) { n.style.opacity = 0; return wait(delay || 0).then(function () { return CC().fadeIn(n); }); }
/* D9 (Hithesh, 7 Dec 2026): the layer's moves are Content Canvas's own, called by name (fadeIn, leave, rest); what it still draws or
   moves itself is asked of Content Canvas (docs/rule-corrections/D9-cc-asks-cc09-cc10.md) */
var CC = function () { return root.ContentCanvas; };

/* the board in the page's own layout px, not on screen (as cc08-ai.js): a board in a scaled container (PBPlayer2's canvas, transform:
   scale(k)) is measured on screen k times its layout size, and this layer is drawn in layout px. pageK is el's screen px per layout px */
function pageK(el) { var w = el && el.offsetWidth, b = w ? el.getBoundingClientRect().width : 0; return w && b ? b / w : 1; }
function lrect(n, el) { var r = n.getBoundingClientRect(), z = pageK(el); return z === 1 ? r : { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z }; }

function layer(el, p) {
  style();
  var box = document.createElement('div'); box.className = 'cc08b-layer'; box.setAttribute('aria-hidden', 'true');
  var svg = mk('svg'); box.appendChild(svg); if (getComputedStyle(el).position === 'static') el.style.position = 'relative'; el.appendChild(box);
  var L = { el: el, box: box, svg: svg, p: p };
  L.rect = function (n) { var R = lrect(el, el), r = lrect(n, el); return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }; };
  // the question's own picture only (gap 2): none where On your own's board is the option pictures to choose from
  L.cells = function () { var sc = scopeOf(el); if (!sc) return []; var c = [].slice.call(sc.querySelectorAll('[data-cc-part="cell"]')); return c.length ? c : [].slice.call(sc.querySelectorAll('[data-cc-part="part"],[data-cc-part="piece"]')); };
  L.whole = function () { var u = null; L.cells().forEach(function (n) { var r = L.rect(n); if (!r.w) return; if (!u) u = { x: r.x, y: r.y, x2: r.x + r.w, y2: r.y + r.h }; else { u.x = Math.min(u.x, r.x); u.y = Math.min(u.y, r.y); u.x2 = Math.max(u.x2, r.x + r.w); u.y2 = Math.max(u.y2, r.y + r.h); } });
    return u ? { x: u.x, y: u.y, w: u.x2 - u.x, h: u.y2 - u.y } : null; };
  L.round = function () { var c = el.querySelector('[data-cc-part="cell"]'); return !!c && c.tagName.toLowerCase() === 'path' && !el.querySelector('[data-cc-part="edge"]') && /A/i.test(c.getAttribute('d') || ''); };
  L.handle = function () { var h = p && p.handles; return h ? h.model || h[Object.keys(h).filter(function (k) { return k.indexOf('__') !== 0; })[0]] : null; };
  L.size = function () { return { w: el.clientWidth, h: el.clientHeight }; };
  return L;
}
/* the layer's frame is its own px (a viewBox of its size, kept so), as Content Canvas's note and judge measure a figure by its viewBox */
function frame(L) { var z = L.size(); if (z.w && z.h) L.svg.setAttribute('viewBox', '0 0 ' + z.w + ' ' + z.h); }
/* a picture's letter (C2, D9): Content Canvas's note under it (name), kept in the picture's group so it rests and moves with it; still
   where the picture stands still (the opening) */
function letter(L, pc, text, still) {
  var C = CC(); if (!text || !C || !C.note) return Promise.resolve(); frame(L);
  var parts = [].slice.call(pc.g.children); if (!parts.length) return Promise.resolve();
  return Promise.resolve(C.note(parts, { text: text, role: 'name', place: 'under', sound: false })).then(function (n) {
    if (!n) return; if (still && n.getAnimations) n.getAnimations().forEach(function (x) { x.finish(); }); if (pc.g.isConnected) pc.g.appendChild(n); else n.remove(); }, function () { });
}
/* the right pictures judged (C4, D9): Content Canvas's judge, correct, its mark over each picture */
function judged(L, quiet) { var C = CC(); if (!C || !C.judge) return Promise.resolve(); frame(L);
  return Promise.all((L.row || []).filter(function (m) { return m.it.right; }).map(function (m) { return Promise.resolve(C.judge(m.g, 'correct', { at: [m.box.x + m.box.w / 2, m.box.y - 8], sound: !quiet })).catch(function () { }); })); }
function modelSlot(el) { return el.querySelector('.cc-slot[data-instance="model"]'); }
function scopeOf(el) { return modelSlot(el) ? el : el.querySelector('.cc-slot[data-cc-choosable]') ? null : el; }
function run(L, acts) { return (acts || []).reduce(function (pr, a) { return pr.then(function () { var f = PIECES[a[KEY]]; return f ? f(L, a) : null; }); }, Promise.resolve()); }

/* a small picture of a whole: a box (aspect) or a circle, its cuts as lines in its unit box, or n parts with k shaded. Content Canvas's own
   figure · cut-shape (D9 ask C1, switched): the outline traced in the picture's own px (a box, or a circle as 96 points), the cuts its lines,
   n parts its strips (a box) or its spokes from 12 o'clock (a circle), the first k shaded; made with createComponent in a foreignObject at
   the picture's place, so it moves, rests and is judged with the layer. null where Content Canvas is not loaded or refuses it */
var R2 = function (v) { return Math.round(v * 100) / 100; };
function picture(L, it, x, y, iw, ih) {
  var C = CC(); if (!C || !C.createComponent) return null;
  var round = it.shape === 'circle', r = Math.min(iw, ih) / 2, w = round ? 2 * r : iw, h = round ? 2 * r : ih, x0 = round ? x + iw / 2 - r : x, y0 = round ? y + ih / 2 - r : y;
  var n = it.parts || 1, parts = n > 1 && it.shaded != null, v = { outline: 'traced' };
  if (round) { v.vertices = []; for (var i = 0; i < 96; i++) { var t = -Math.PI / 2 + 2 * Math.PI * i / 96; v.vertices.push([R2(r + r * Math.cos(t)), R2(r + r * Math.sin(t))]); } }
  else v.vertices = [[0, 0], [R2(w), 0], [R2(w), R2(h)], [0, R2(h)]];
  var lines = (it.lines || []).map(function (l) { return [R2(l[0] * w), R2(l[1] * h), R2(l[2] * w), R2(l[3] * h)]; });
  if (parts && round && !lines.length) { v.spokes = []; for (var k = 0; k < n; k++) v.spokes.push(R2(360 * k / n)); }
  else if (parts && !round) for (var j = 1; j < n; j++) lines.push([R2(w * j / n), 0, R2(w * j / n), R2(h)]);
  if (lines.length) v.lines = lines;
  if (parts && it.shaded > 0) { v.shaded = []; for (var q = 0; q < Math.min(it.shaded, n); q++) v.shaded.push(q); }
  var m = 3, g = mk('g'), fo = mk('foreignObject', { x: R2(x0 - m), y: R2(y0 - m), width: R2(w + 2 * m), height: R2(h + 2 * m), 'class': 'cc08b-pic-cc' }), host = document.createElement('div');
  host.style.cssText = 'width:100%;height:100%'; host.dataset.ccFrame = [-m, -m, w + 2 * m, h + 2 * m].map(R2).join(' '); fo.appendChild(host); g.appendChild(fo); L.svg.appendChild(g);
  try { C.createComponent(host, { type: 'figure', variant: 'cut-shape', values: v }); } catch (e) { g.remove(); return null; }
  // a picture only: no part of it is a part of the board (the board's taps, the layer's whole and cc08-ai's cells read data-cc-part), as
  // cc08-ai's zoomed picture is; each part keeps its name as data-cc08b-part
  [].slice.call(host.querySelectorAll('[data-cc-part]')).forEach(function (n) { n.setAttribute('data-cc08b-part', n.getAttribute('data-cc-part')); ['data-cc-part', 'role', 'tabindex'].forEach(function (k) { n.removeAttribute(k); }); });
  g.remove();   // made in place (Content Canvas measures as it draws), handed back loose: the row puts it where it goes, or drops it
  return { g: g, box: { x: x0, y: y0, w: w, h: h } };
}
/* the row given at the opening, laid out on the board as it settles (D10, G4 Q171): the opening plays as the board is first drawn, before
   Content Canvas and the player (wx/cc-picture.js refit) have fitted it to its box; in Step by step's picture box the whole then measures
   too small for a tile, so no row was drawn in On your own or Step by step; and in See it done the row stood where the board first was
   (G4 Q171: the board settled 18 px shorter, the tiles 13 px under the shape's slot). The board watched until it is torn down: its
   viewport and slot sized, its scale set; the row drawn once the board gives it room, and laid out again wherever the board settles */
function watchOpen(L) {
  var el = L.el, T = 0, bd = el.querySelector('.cc-viewport > .cc-board') || el.querySelector('.cc-board'), slot = modelSlot(el);
  var again = function () { T = 0; if (!el.isConnected || !L.openA) return; drawOpen(L, L.openA); };
  var soon = function () { if (!T) T = setTimeout(again, 60); };
  var ro = typeof ResizeObserver === 'function' ? new ResizeObserver(soon) : null, mo = typeof MutationObserver === 'function' ? new MutationObserver(soon) : null;
  if (ro) { ro.observe(el); if (slot) ro.observe(slot); var fig = slot && slot.querySelector('svg.cc-figure'); if (fig) ro.observe(fig); }
  if (mo && bd) mo.observe(bd, { attributes: true, attributeFilter: ['style'] });
  L.unwatch = function () { if (ro) ro.disconnect(); if (mo) mo.disconnect(); if (T) clearTimeout(T); };
}
/* the opening row drawn in the band of the shape's slot (still, as the board opens); false where the board gives it no room yet. Drawn
   again where it stands elsewhere than the board now gives it, with the marks a step has put on it (rowMark: focus dims, judge rings) */
function drawOpen(L, a) {
  var pics = roomBand(L, a.items || []); if (!pics) return false;
  var old = L.openRow ? L.row || [] : null, same = function (b, c) { return Math.abs(b.x - c.x) < 0.5 && Math.abs(b.y - c.y) < 0.5 && Math.abs(b.w - c.w) < 0.5 && Math.abs(b.h - c.h) < 0.5; };
  if (old && old.length === pics.length && pics.every(function (pc, k) { return same(pc.box, old[k].box); })) return true;
  var g0 = mk('g'); if (L.openRow) L.svg.replaceChild(g0, L.openRow); else L.svg.appendChild(g0);
  L.row = pics.map(function (pc, k) { var it = a.items[k]; g0.appendChild(pc.g); letter(L, pc, it.letter, true);
    if (old && old[k] && old[k].g.style.opacity) pc.g.style.opacity = old[k].g.style.opacity;
    if (old && old[k] && old[k].g.dataset.rest) pc.g.dataset.rest = old[k].g.dataset.rest;   // a picture Content Canvas's rest set back stays so
    return { g: pc.g, box: pc.box, it: it }; });
  L.openRow = g0;
  if (old && L.judged) { try { CC().unjudge(L.svg); } catch (e) { } judged(L, true); }   // judged again on the pictures as they stand now
  return true;
}

/* a row is drawn whole or not at all: a picture Content Canvas refuses takes the row with it (none drawn, as where the board gives no room) */
function whole(pics) { if (pics.every(Boolean)) return pics; pics.forEach(function (pc) { if (pc) pc.g.remove(); }); return null; }

/* a row of pictures in a band of the board (top: from the top to the whole; else under the whole), each lettered under it */
function band(L, items, where) {
  var w = L.whole(), S = L.size(); if (!w) return null;
  // under the whole: clear of what Content Canvas writes under it (its numbers, a fraction written)
  var top = where === 'above', y0 = top ? 8 : w.y + w.h + 64, room = Math.min(top ? w.y - 36 : S.h - y0 - 26, 150), gap = 22, n = items.length;
  var a = Math.max(0.6, Math.min(3, w.w / w.h)), width = Math.min(S.w - 24, Math.max(w.w, S.w * 0.8));
  var iw = Math.min((width - gap * (n - 1)) / n, room * a, w.w * 0.42), ih = iw / a;
  if (items.some(function (it) { return it.shape === 'circle'; })) { iw = Math.min((width - gap * (n - 1)) / n, room, 120); ih = iw; }
  if (iw < 24 || ih < 16) return null;
  var x0 = w.x + w.w / 2 - (n * iw + (n - 1) * gap) / 2;
  return whole(items.map(function (it, k) { return picture(L, it, x0 + k * (iw + gap), y0 + (top ? Math.max(0, room - ih) : 0), iw, it.shape === 'circle' ? Math.min(iw, ih) : ih); }));
}

/* the row given at the opening (gap 1): in the band of the shape's slot under its drawing (the slot's figure drawn in its top, .cc08b-room),
   clear of a fraction written under the whole (cc08-ai equation, about 64 px under it), each tile the whole's own shape, lettered under it */
function roomBand(L, items) {
  var el = L.el, slot = modelSlot(el), fig = slot && slot.querySelector('svg.cc-figure'), w = L.whole(); if (!slot || !fig || !w) return null;
  var S = L.rect(slot), F = L.rect(fig), n = items.length, gap = 22, lt = 22;
  var y0 = Math.max(F.y + F.h + 4, w.y + w.h + 78), bottom = S.y + S.h - 2; if (bottom - y0 - lt < 24) y0 = F.y + F.h + 4;
  var a = Math.max(0.6, Math.min(3, w.w / w.h)), room = bottom - y0 - lt, width = Math.min(S.w, L.size().w - 24);
  var iw = Math.min((width - gap * (n - 1)) / n, room * a, w.w * 0.42, 150), ih = iw / a;
  if (items.some(function (it) { return it.shape === 'circle'; })) { iw = Math.min((width - gap * (n - 1)) / n, room, 120); ih = iw; }
  if (iw < 20 || ih < 12) return null;
  var x0 = w.x + w.w / 2 - (n * iw + (n - 1) * gap) / 2; x0 = Math.max(S.x, Math.min(x0, S.x + S.w - (n * iw + (n - 1) * gap)));
  return whole(items.map(function (it, k) { return picture(L, it, x0 + k * (iw + gap), y0, iw, ih); }));
}

var PIECES = {
  /* dots on the whole's edge (a bar or a circle: Content Canvas draws none there), as fractions of its box, or round its edge */
  dots: function (L, a) {
    var w = L.whole(); if (!w) return null; var el = L.el, pts, gap = ms(el, '--cc-stagger', 60);
    if (a.round) { var m = a.count, r = Math.min(w.w, w.h) / 2, cx = w.x + w.w / 2, cy = w.y + w.h / 2; pts = []; for (var i = 0; i < m; i++) { var t = -Math.PI / 2 + 2 * Math.PI * i / m; pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } }
    else pts = (a.at || []).map(function (q) { return [w.x + q[0] * w.w, w.y + q[1] * w.h]; });
    L.dots = pts.map(function (q) { var c = mk('circle', { cx: q[0], cy: q[1], r: 7, 'class': 'cc08b-dot' }); L.svg.appendChild(c); return c; });
    return Promise.all(L.dots.map(function (c, k) { return fadeIn(c, el, k * gap); }));
  },
  /* the kept line(s) only: each side's pieces move apart from the line (Content Canvas's movePieces). The halves keep the whole's own look:
     no hue of their own (G4 Q17, Q28, 10 Dec 2026: colour with no meaning) */
  halve: function (L, a) {
    var h = L.handle(), el = L.el; if (!h || !el.querySelector('[data-cc-part="edge"]')) return null;
    /* every other named line, with its letter, goes to nothing before the pieces move, and stays off while the halves stand apart (G4 Q17,
       10 and 11 Dec 2026). The lines are the other layer's (cc08-ai, el.__cc08ai; this layer holds none, so on On your own, with no keep
       before the cut, Q and T stood through the split). L.away there keeps a later fold from bringing them back; the picture drawn again
       whole draws them again. A line that fold has only just brought back (a tap folds and opens, then the cut) goes at once, unseen */
    var A = el.__cc08ai || {}, others = (A.named || []).filter(function (n) { return n.k !== a.k; }), out = [];
    var justOpened = A.unfoldedAt && Date.now() - A.unfoldedAt < 100;
    A.away = {}; others.forEach(function (n) { A.away[n.k] = true;
      var kept = A.tried && A.tried[n.k];   // a line already tried keeps its letter and cross to the end (B193); its line still goes
      if (kept) n.text.style.opacity = '';
      (kept ? [n.line] : [n.line, n.text]).forEach(function (x) { if (justOpened) x.style.opacity = '0'; else if (x.style.opacity !== '0') out.push(x); }); });
    /* nor as edges of the pieces: Content Canvas is given the line cut along only (as keep gives it the kept ones), while no part is coloured */
    var v = h.getConfig ? (h.getConfig().values || {}) : {}, l = a.line;
    var mine = (v.lines || []).filter(function (q) { return q.every(function (x, i) { return Math.abs(x - l[i]) < 0.6; }); });
    if (others.length && mine.length && (v.lines || []).length > mine.length && !(v.tints || []).length && !(v.shaded || []).length) {
      try { h.update({ values: { lines: mine } }); A.ccMap = {}; A.ccMap[a.k] = 0; } catch (e) { } }
    var edge = el.querySelector('[data-cc-part="edge"]');
    var cells = [].slice.call(edge.ownerSVGElement.querySelectorAll('[data-cc-part="cell"]')), dx = l[2] - l[0], dy = l[3] - l[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, gap = a.gap || 10;
    var side = {}, offs = [], one = [], two = [];
    // a piece's side of the line by the middle of its corners (a box's middle is the same point for the two triangles a diagonal makes)
    var mid = function (c) { var q = (c.getAttribute('d') || '').match(/-?[\d.]+/g) || [], x = 0, y = 0, n = 0; for (var k = 0; k + 1 < q.length; k += 2) { x += +q[k]; y += +q[k + 1]; n++; }
      if (n) return [x / n, y / n]; var b = c.getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    cells.forEach(function (c) { var m0 = mid(c), i = +c.getAttribute('data-i'), s = ((m0[0] - l[0]) * nx + (m0[1] - l[1]) * ny) > 0 ? 1 : -1; side[i] = s; offs[i] = [Math.round(nx * gap * s), Math.round(ny * gap * s)]; (s > 0 ? two : one).push(i); });
    for (var i = 0; i < offs.length; i++) if (!offs[i]) offs[i] = [0, 0];
    L.halves = [one, two].map(function (list) { return list.map(function (i) { return cells.filter(function (c) { return +c.getAttribute('data-i') === i; })[0]; }).filter(Boolean); });
    L.offs = offs;
    return Promise.resolve(out.length ? CC().leave(out, { hide: false }) : null)   // Content Canvas's leave: from where each rests, over --cc-enter, kept in place at 0
      .then(function () { return h.interact('movePieces', { offsets: offs }); }).then(function () { return wait(ms(el, '--cc-enter', 340)); });
  },
  /* the halves glide back together (movePieces, no offsets), so a fold lays the moved half itself on the other (gap 8); apart moves them
     apart again as they were */
  together: function (L) { var h = L.handle(); if (!h || !L.offs) return null; return Promise.resolve(h.interact('movePieces', { offsets: [] })).then(function () { return wait(ms(L.el, '--cc-enter', 340)); }); },
  apart: function (L) { var h = L.handle(); if (!h || !L.offs) return null; return Promise.resolve(h.interact('movePieces', { offsets: L.offs })).then(function () { return wait(ms(L.el, '--cc-enter', 340)); }); },
  /* the halves counted: one number on the biggest piece of each half (Content Canvas's countBadge) */
  countHalves: function (L) {
    var C = root.ContentCanvas, el = L.el, edge = el.querySelector('[data-cc-part="edge"]'); if (!C || !C.countBadge || !edge) return null;
    var svg = edge.ownerSVGElement, area = function (c) { var b = c.getBBox(); return b.width * b.height; };
    var pick = (L.halves || []).map(function (list) { var cur = list.map(function (c) { return svg.querySelector('[data-cc-part="cell"][data-i="' + c.getAttribute('data-i') + '"]') || c; }); return cur.sort(function (x, y) { return area(y) - area(x); })[0]; }).filter(Boolean).sort(function (x, y) { var a = x.getBBox(), b = y.getBBox(); return (a.x + a.y) - (b.x + b.y); });
    return pick.length ? C.countBadge(pick, { side: 'auto' }) : null;
  },
  /* pictures in a band: the ways already had (above the whole), the row to pick from or the other wholes (under it), each lettered */
  pictures: function (L, a) {
    if (a.opening && a.room) { L.openA = a; drawOpen(L, a); return null; }   // the given picture stands still as the board opens (watchOpen lays it out as the board settles)
    var el = L.el, pics = a.room ? roomBand(L, a.items || []) : band(L, a.items || [], a.where); if (!pics) return null; var gap = ms(el, '--cc-stagger', 60) * 2, g0 = mk('g'); L.svg.appendChild(g0);
    var made = pics.map(function (pc, k) { var it = a.items[k]; g0.appendChild(pc.g); letter(L, pc, it.letter, !!a.opening);
      return { g: pc.g, box: pc.box, it: it }; });
    if (a.where === 'above') L.had = made; else L.row = made;
    if (a.opening) return null;   // the given picture stands still as the board opens
    return Promise.all(made.map(function (m, k) { return fadeIn(m.g, el, k * gap); }));
  },
  /* the row marked: judge rings the right pictures; focus dims the others */
  rowMark: function (L, a) {
    var el = L.el, row = L.row || []; if (!row.length) return null;
    // focus: Content Canvas's rest, the right pictures kept, the others receding to its rest
    if (a.mode === 'focus') return CC().rest(row.filter(function (m) { return m.it.right; }).map(function (m) { return m.g; }), row.filter(function (m) { return !m.it.right; }).map(function (m) { return m.g; }));
    L.judged = true; return judged(L, false);
  },
  /* a copy of the sheet's first part glides onto a part of a way already had, turned or turned over; it covers or it falls short */
  layHad: function (L, a) {
    var el = L.el, cells = L.cells(), m = (L.had || [])[a.way || 0]; if (!cells.length || !m) return null;
    var c = L.rect(cells[0]), part = a.part, W0 = L.whole(), sx = m.box.w / W0.w, sy = m.box.h / W0.h, tx = m.box.x + (part[0] + part[2]) / 2 * m.box.w, ty = m.box.y + (part[1] + part[3]) / 2 * m.box.h;
    var r = mk('rect', { x: c.x, y: c.y, width: c.w, height: c.h, 'class': 'cc08b-laid' }); L.svg.appendChild(r);
    var to = 'translate(' + (tx - (c.x + c.w / 2)) + 'px,' + (ty - (c.y + c.h / 2)) + 'px) rotate(' + (a.turn || 0) + 'deg) scale(' + (a.flip ? -sx : sx) + ',' + sy + ')';
    return anim(r, [{ transform: 'translate(0px,0px) rotate(0deg) scale(1,1)' }, { transform: to }], ms(el, '--cc-morph', 420) * 2, tok(el, '--cc-ease-move', 'ease'))
      .then(function () { if (a.covers) { try { CC().judge(r, 'correct', { sound: false }); } catch (e) { /* none */ } } else r.setAttribute('data-verdict', 'short'); return wait(ms(el, '--cc-hold', 900)); });   // a right lay is Content Canvas's judge (one verdict paint, 9 Dec)
  }
};

/* ---- the moves: CBFDW08's act0, extended ---- */
var WCC = root.WidgetCC, D = WCC && WCC.widget && WCC.widget('CBFDW08');
if (!D || D.__cc08pics) return;
var NotYet = function (msg) { return root.WidgetCCConvert && root.WidgetCCConvert.NotYet ? root.WidgetCCConvert.NotYet(msg) : new Error('not yet: ' + msg); };
var LETTERS = 'ABCDEFGH';
/* a way of cutting a box in its unit square: halves (upright, level, the diagonals), off centre, quarters, or strips */
function cutsOf(name, d) {
  var strips = function (n, lv, off) { var o = []; for (var k = 1; k < n; k++) { var f = off ? Math.min(0.9, k / n + (k === 1 ? 0.12 : 0)) : k / n; o.push(lv ? [0, f, 1, f] : [f, 0, f, 1]); } return o; };
  return ({ upright: [[0.5, 0, 0.5, 1]], level: [[0, 0.5, 1, 0.5]], diagonal: [[0, 0, 1, 1]], 'other diagonal': [[1, 0, 0, 1]], 'off centre': [[0.32, 0, 0.32, 1]],
    'off level': [[0, 0.3, 1, 0.3]], cross: [[0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5]], diagonals: [[0, 0, 1, 1], [1, 0, 0, 1]],
    strips: strips(d, false), 'level strips': strips(d, true), 'off strips': strips(d, false, true) })[name] || null;
}
/* the copies in a row: the call's (names or {lines, right}), else by the denominator */
function copiesOf(p, d, round) {
  var given = p.copies;
  var dflt = round ? (d === 2 ? [['upright', 1], ['off centre', 0], ['level', 1], ['off level', 0]] : [['spokes', 1], ['off spokes', 0], ['turned spokes', 1]])
    : d === 2 ? [['upright', 1], ['off centre', 0], ['level', 1], ['diagonal', 1]] : d === 4 ? [['cross', 1], ['off strips', 0], ['strips', 1], ['diagonals', 1]] : [['strips', 1], ['off strips', 0], ['level strips', 1]];
  var list = Array.isArray(given) && given.length ? given.map(function (g) { return typeof g === 'string' ? [g, null] : g; }) : dflt;
  return list.slice(0, 6).map(function (g, k) {
    var name = Array.isArray(g) ? g[0] : null, o = Array.isArray(g) ? {} : g, lines = o.lines;
    if (!lines && round && /spokes/.test(name || '')) { var n = d, off = /off/.test(name), tn = /turned/.test(name) ? Math.PI / n / 2 : 0; lines = [];
      for (var i = 0; i < n; i++) { var t = -Math.PI / 2 + tn + 2 * Math.PI * (off && i === 1 ? i - 0.35 : i) / n; lines.push([0.5, 0.5, 0.5 + 0.5 * Math.cos(t), 0.5 + 0.5 * Math.sin(t)]); } }
    if (!lines && round && name) { var q = cutsOf(name, d); lines = q && q.map(function (l) { return /diagonal/.test(name) ? l : l; }); }
    if (!lines) lines = cutsOf(name, d);
    if (!lines) throw NotYet('a copy cut ' + JSON.stringify(name) + ': name a way (upright, level, diagonal, other diagonal, off centre, off level, cross, diagonals, strips, level strips, off strips) or give its lines');
    var right = Array.isArray(g) ? (g[1] == null ? !/off/.test(name) : !!g[1]) : !!o.right;
    return { shape: round ? 'circle' : 'box', lines: lines, right: right, letter: LETTERS[k] };
  });
}
function st(ctx) { var f = /^see/.test(ctx.where || '') ? 'see' : 'steps', s = (ctx.cc08 = ctx.cc08 || {}); s = s[f] = s[f] || { built: false, cut: false, round: 0, shaded: [] }; s.x8b = s.x8b || {}; return s; }
function only(kind, P, what) { if (P.kind !== kind) throw NotYet(what + ' on a ' + (P.kind === 'wholes' ? 'row of wholes side by side' : P.kind === 'sheet' ? 'folded sheet' : P.kind === 'shape' ? 'shape with cuts' : 'whole') + ': the layer plays it on ' + (kind === 'whole' ? 'one whole, a bar or a circle' : 'a shape with lines named on it')); }
function isRound(P) { return P.comp.component === 'variant:fraction.circle'; }

var MINE = {
  dots: function (m, p, P) {
    var n = Math.max(1, P.n || p.denominator || 2);
    // a shape whose named lines wait hidden (join_dots): its dots are the lines' ends, drawn still at the opening (cc08-ai); the move
    // brings them in again, never a second set (Open · dots on the outline: one option for every shape, WIDGET.19)
    if (P.kind === 'shape' && p.join_dots && P.lines.length) return [{ ai: 'dotsShow', when: 'after' }];
    if (P.kind === 'shape') {   // Content Canvas's own dots on the outline: the outline's points (up to 24), brought in by fadeIn
      var V = root.CC08AI && root.CC08AI.vertices(p); if (!V) throw NotYet('dots on a ' + p.shape + ': the layer puts dots on an outline it has the points of');
      var pts = V.length <= 24 ? V : V.filter(function (_, i) { return i % Math.ceil(V.length / 24) === 0; });
      return [{ component: 'model', update: { dots: pts.map(function (q) { return [q[0], q[1]]; }) }, move: 'move:fadeIn', part: 'dot-hit' }];
    }
    only('whole', P, 'dots to join');
    if (isRound(P)) { var c = +p.edge_dots || Math.max(4, Math.min(12, 2 * n)); return [{ ai8b: 'dots', round: true, count: c, when: 'after' }]; }
    var at = [], k = Math.min(12, 2 * n); for (var i = 0; i <= k; i++) { at.push([i / k, 0]); at.push([i / k, 1]); }   // corners, middles, every 1/2n of each long side
    return [{ ai8b: 'dots', at: at, when: 'after' }];
  },
  kcut: function (m, p, P, S) {
    only('shape', P, 'cut along the kept line only'); if (!P.lines.length) throw NotYet('cut along the kept line only: the shape has no lines named on it (fold_lines)');
    if (S.x8b.halves) return [];
    var keep = m.on != null && m.on !== '' ? [root.CC08AI.lineIndex(p, m.on)] : P.covers.slice(0, 1);
    if (!keep.length) throw NotYet('cut along the kept line only: no line on the shape makes halves');
    S.x8b.halves = 2; S.cut = true;
    return [{ ai8b: 'halve', line: P.lines[keep[0]], k: keep[0], when: 'after' }];
  },
  gcut: function (m, p, P, S, ctx, self) { return act00.call(self, Object.assign({}, m, { do: 'cut' }), ctx); },
  had: function (m, p, P, S) {
    // on a shape with named lines (join_dots, fold_lines): a copy of the shape beside it, cut each way had (cc08-ai hadWay); drawn at the
    // opening where the call gives ways_had, so the move then plays nothing more (gap 1; AI proposed, KIT.128)
    if (P.kind === 'shape') { var ws = (Array.isArray(p.ways_had) && p.ways_had.length ? p.ways_had : ['cross']).map(function (x) { return root.CC08AI.wayLines(x); });
      if (ws.some(function (x) { return !x; })) throw NotYet('a way already had ' + JSON.stringify(p.ways_had) + ': upright, level, diagonal, other diagonal, cross or diagonals');
      S.x8b.had = ws; if (S.hadDrawn) return []; S.hadDrawn = true; return [{ ai: 'hadWay', ways: ws, when: 'after' }]; }
    only('whole', P, 'the ways already had'); if (isRound(P)) throw NotYet('the ways already had on a circle: the layer draws them beside a bar, a strip or a sheet');
    var ways = (Array.isArray(p.ways_had) && p.ways_had.length ? p.ways_had : ['level', 'diagonal']).slice(0, 4);
    S.x8b.had = ways;
    return [{ ai8b: 'pictures', where: 'above', items: ways.map(function (w) { var l = cutsOf(w, 2); if (!l) throw NotYet('a way already had ' + JSON.stringify(w) + ': upright, level, diagonal or other diagonal'); return { shape: 'box', lines: l, name: w }; }), when: 'after' }];
  },
  layhad: function (m, p, P, S) {
    // on a shape with named lines: one of the shape's parts laid onto a part of the way had, turned or turned over, its cover measured
    // (cc08-ai layHadShape: the two outlines sampled), never read from the way's name (gaps 1 and 2)
    if (P.kind === 'shape') { if (!S.hadDrawn && !S.x8b.had) throw NotYet('a part laid on a way already had: Copy · the ways already had comes first');
      // which way had (gap 3, KIT.128): `on` "W:P" lays on way W's part P (0 first), a list "0:0,1:0" lays on each in turn; a plain "P" is way
      // `way` (the move's, else lay_way, else 0)'s part P, as before
      var nw = (Array.isArray(p.ways_had) && p.ways_had.length ? p.ways_had : ['cross']).length, w0 = +(m.way != null ? m.way : p.lay_way || 0) || 0;
      var at = String(m.on != null && m.on !== '' ? m.on : '0').split(',').map(function (x) { var q = x.trim().split(':'); return q.length > 1 ? [+q[0] || 0, +q[1] || 0] : [w0, +q[0] || 0]; });
      at.forEach(function (q) { if (!(q[0] >= 0 && q[0] < nw)) throw NotYet('a part laid on way ' + q[0] + ' already had: the call gives ' + nw + ' (ways_had, 0 first)'); });
      return at.map(function (q) { return { ai: 'layHadShape', way: q[0], on: q[1], part: +(m.part || p.lay_part || 0) || 0, turn: +(m.turn || p.lay_turn || 0), flip: !!(m.flip || p.lay_flip), when: 'after' }; }); }
    only('whole', P, 'a part laid on a way already had'); var ways = S.x8b.had; if (!ways) throw NotYet('a part laid on a way already had: Copy · the ways already had comes first');
    if (!S.cut || (P.n || 0) !== 2) throw NotYet('a part laid on a way already had: the sheet cut in two first');
    var k = Math.max(0, Math.min(ways.length - 1, +(m.on || 0))), w = ways[k], turn = +(m.turn || p.lay_turn || 0), flip = !!(m.flip || p.lay_flip);
    if (/diagonal/.test(w)) return [{ ai8b: 'layHad', way: k, part: [0, 0, 1, 1], turn: turn, flip: flip, covers: false, when: 'after' }];
    var lv = w === 'level', part = lv ? [0, 0, 1, 0.5] : [0, 0, 0.5, 1], turned = Math.round(turn / 90) % 2 !== 0;
    return [{ ai8b: 'layHad', way: k, part: part, turn: turn, flip: flip, covers: lv === turned, when: 'after' }];   // the sheet's half (upright) covers an upright half, or a level one turned a quarter
  },
  row: function (m, p, P, S) {
    var round = P.kind === 'whole' && isRound(P);
    if (P.kind === 'wholes' || P.kind === 'sheet') only('whole', P, 'a row of cut copies');
    if (S.x8b.rowOpen) return [];   // given at the opening (rowGiven): already drawn, in every form
    var items = copiesOf(p, Math.max(2, P.n || p.denominator || 2), round); S.x8b.row = items;
    return [{ ai8b: 'pictures', where: 'under', items: items, when: 'after' }];
  },
  another: function (m, p, P, S, ctx, self) {
    only('whole', P, 'the same fraction on another whole'); var F = self.fns || {}, n = P.n;
    var k = m.on ? F.groupParts(p, m.on).length : (S.shaded.length || (F.takenParts ? F.takenParts(p).length : 1));
    var other = isRound(P) ? 'box' : 'circle';
    var items = Array.isArray(p.other_wholes) && p.other_wholes.length ? p.other_wholes.map(function (o) { return { shape: o.shape === 'circle' ? 'circle' : 'box', parts: +o.parts, shaded: +o.shaded, right: !!o.right }; })
      : [{ shape: other, parts: n + 1, shaded: k, right: false }, { shape: other, parts: n, shaded: k, right: true }, { shape: other, parts: n, shaded: Math.max(1, n - k === k ? k - 1 : n - k), right: false }];
    items.forEach(function (it, i) { it.letter = LETTERS[i]; if (!(it.parts >= 1 && it.parts <= 24 && it.shaded >= 0 && it.shaded <= it.parts)) throw NotYet('another whole in ' + it.parts + ' parts with ' + it.shaded + ' shaded'); });
    S.x8b.row = items;
    return [{ ai8b: 'pictures', where: 'under', items: items, when: 'after' }];
  }
};
var act00 = D.act0;
D.act0 = function (m, ctx) {
  var f = MINE[m.do], self = this;
  if (f || ['judge', 'focus', 'number', 'count', 'write'].indexOf(m.do) >= 0) {
    var p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p), S = st(ctx);
    if (f) return f(m, p, P, S, ctx, self);
    var learner = ctx.step && ctx.step.learner;
    // on a row or the pictures to pick: Judge rings the right ones, Spotlight · the shares only lights them and dims the rest
    if (S.x8b.row && !learner && (m.do === 'judge' || m.do === 'focus') && !S.x8b.marked) { S.x8b.marked = true; return [{ ai8b: 'rowMark', mode: m.do, when: 'after' }]; }
    // a shape fallen into its halves: Count numbers the halves, Write names a half
    if (S.x8b.halves && (m.do === 'number' || m.do === 'count')) return [{ ai8b: 'countHalves', when: 'after' }];
    if (S.x8b.halves && m.do === 'write') return [{ ai: 'equation', chain: ['1/' + S.x8b.halves], when: 'after' }];
  }
  /* a fold once the shape has fallen into its halves (kcut; KIT.128, gap 8, FRAME.18): Content Canvas folds the paper as it lay uncut, so the
     flap stood where the moved half was not and a strip showed past it at full fold. The halves glide back together first, the moved half
     itself is folded onto the other, and they move apart again once it is opened (a fold kept folded leaves them together) */
  if (m.do === 'fold' || m.do === 'kfold') { var S2 = st(ctx); if (S2.x8b.halves) { var fo = act00.call(this, m, ctx), opened = !(fo || []).some(function (x) { return x && x.ai === 'fold' && x.open === false; });
    S2.x8b.together = !opened; return [{ ai8b: 'together', when: 'before' }].concat(fo || [], opened ? [{ ai8b: 'apart', when: 'after' }] : []); } }
  if ((m.do === 'unfold' || m.do === 'kunfold') && st(ctx).x8b.together) { var S3 = st(ctx); S3.x8b.together = false; return (act00.call(this, m, ctx) || []).concat([{ ai8b: 'apart', when: 'after' }]); }
  return act00.call(this, m, ctx);
};
/* a row of cut copies the act opens with (the call's first step opens it, or See it done's first card plays it; KIT.128, gap 1): the given
   picture, drawn as the board opens in every form (On your own and the Hint too), in the band under the shape, never only once a step plays */
function rowGiven(ctx) { var c = (ctx && ctx.call) || {}, has = function (l) { return (l || []).some(function (x) { return x && x.do === 'row'; }); };
  return has(((c.steps || [])[0] || {}).opens) || has((c.see_it_done || [])[0]); }
var before10 = D.before1;
if (typeof before10 === 'function') D.before1 = function (ctx, p, P, S) {
  var was = S.built, out = before10.apply(this, arguments);
  if (was || !S.built || P.kind !== 'shape' || !rowGiven(ctx)) return out;
  var x = st(ctx).x8b, items = copiesOf(p, Math.max(2, P.n || p.denominator || 2), false); x.row = items; x.rowOpen = true;
  return (out || []).concat([{ ai8b: 'pictures', where: 'under', room: true, items: items, opening: true, when: 'before' }]);
};
D.__cc08pics = true;
D.aiPictures = VERBS.slice();
})(typeof window !== 'undefined' ? window : globalThis);
