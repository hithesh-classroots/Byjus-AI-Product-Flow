/* CBFDW08 · the AI-proposed pieces (Admin, 4 Dec 2026: "Don't raise on the content canvas for now. Just build and add it as AI proposed in
   the appropriate files ... I don't want the content canvas to be a blocker"). State: ai_proposed, for Design to keep, change or move into
   Content Canvas. Books' own layer beside Design's widget; nothing in Content Canvas is copied or changed.

   Seven pieces Content Canvas did not have when CBFDW08 was built (CBFDW08.json `needs`, state "built, ai_proposed"):
     frame      a focus frame that travels from one set of parts to the next, and leaves (unframe)
     outline    a whole's outline drawn round a group's parts gathered beside the whole (after move:glide copy)
     tryLine    a line tried on an uncut whole: green when it makes equal parts, red and crossed when not
     offer      lines offered to choose from, each with its letter; keep turns the right ones green, the others leave with their letters
     walkIn     people (lettered tokens) who walk in beside the whole to share it
     equation   n/d = n'/d' written stacked, with the multiplier (×2) above and below the = sign
     dim        a part at rest visibly dimmed on a bar's white parts (CSS on Content Canvas's own data-rest, with its tokens)

   And, 4 Dec 2026 (KIT.128; G4 Q17, Q86, Q120), for a shape with cuts that Content Canvas's figure · cut-shape draws and folds itself once
   Books gives its outline (ask:books-outline; CC08AI below holds the outline library and the geometry CBFDW08 reads):
     names      each line across the whole drawn past its outline, with its letter
     tapLines   each named line a tap target (44 px or more) raising the board's cc:act pick { part: the line's index }; untapLines ends it
     fold       Content Canvas's foldOver on a named line, then the verdict: the line green when the sides cover, red with the part that
                sticks out shown when not; then unfoldOver, unless kept folded (unfold opens it); keepLines keeps the lines that make halves
     recut      parts cut again, each cut drawn in turn before the board takes the parts as Content Canvas's pieces
     layOn      one part laid on another: Content Canvas's layPiece (cut-shape), the shape says cover or gap, then unlay

   How it plays: the widget writes these acts into a board step beside Content Canvas's own, as { ai: '<piece>', when: 'before' | 'after',
   … }. This file wraps ContentCanvasBoard.validate and .render: the ai acts are taken out of the spec Content Canvas sees (it validates
   and plays only its own acts), and the player returned plays a step's 'before' acts, then Content Canvas's step, then its 'after' acts.
   Everything is drawn in an overlay over the board, placed from the parts Content Canvas drew (data-cc-part), coloured and timed with its
   tokens (var(--cc-*), read at run time from the submodule's stylesheet), and still under reduced motion. Read and play only. */
(function (root) {
'use strict';
var B = root.ContentCanvasBoard;
if (!B || B.__cc08ai) return;
// Content Canvas freezes its board API: the wrapped API is a new object on the same global name, every other function Content Canvas's own
var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
/* the board is playing See it done (p.play below marks it): a wrong verdict is not given there and a misfit not drawn (SEE.41, B237) */
var seeing = function (n) { return !!(n && n.closest && n.closest('[data-cc08-see]')); };
var isAi = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string'; };
var LISTS = function (s) { return [['do', s.do], ['afterRight', (s.afterRight || {}).do]]; };

/* the spec Content Canvas sees (no ai acts), and the ai acts by step: { id: { before: [], after: [] } } */
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {}, open = [];
  (clean.steps || []).forEach(function (s) {
    LISTS(s).forEach(function (l) {
      if (!l[1]) return;
      var keep = [];
      l[1].forEach(function (a) { if (isAi(a) && a.opening) { var key = JSON.stringify(a); if (open.indexOf(key) < 0) open.push(key); return; }   // drawn as the board opens, once (every form, the Hint too)
        if (isAi(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[a.when === 'before' && (l[0] === 'do' || a.ai === 'pace') ? 'before' : 'after'].push(a); } else keep.push(a); });
      if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; }
      else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
    });
    // a learner step's shown answer (expect.play, played after two wrong tries) is one Content Canvas act: an ai act there plays after it
    var ex = s.expect || {};
    if (isAi(ex.play)) { var k2 = ai[s.id] = ai[s.id] || { before: [], after: [] }; k2.after.push(ex.play); var cc = ((s.afterRight || {}).do || []).filter(function (x) { return !isAi(x); })[0]; if (cc) ex.play = JSON.parse(JSON.stringify(cc)); else delete ex.play; }
  });
  return { spec: clean, ai: ai, open: open.map(function (x) { return JSON.parse(x); }) };
}

var validate0 = B.validate, render0 = B.render;
W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
  if (!p || p.ok === false) return p;
  var widget = ((spec || {}).source || {}).widget;
  if (widget === 'CBFDW08') el.classList.add('cc08-ai');
  var L = layer(el), play0 = p.play, destroy0 = p.destroy; L.p = p; el.__cc08ai = L; L.spec = sp.spec; L.aiOf = sp.ai;
  try { artFace(L); } catch (e) { }
  if (sp.open.length) { var opened = new Promise(function (r) { setTimeout(function () { r(run(L, sp.open)); }, 0); }); L.opened = opened; }
  p.play = function (id, o) {
    var a = sp.ai[id] || { before: [], after: [] };
    // See it done plays only the right path (SEE.41, B237): a board played as a video gives no wrong verdict and draws no misfit (seeing)
    if (o && o.mode === 'video') el.setAttribute('data-cc08-see', ''); else el.removeAttribute('data-cc08-see');
    // a step (or See card) opens: a wrong line or join of the step before leaves at once (gap 5, KIT.128)
    return Promise.resolve(L.opened).then(function () { clearWrong(L); if (L.picksOff) { L.picksOff(); L.picksOff = null; } L.stepId = id; if (o && o.mode === 'applet') rowUnpick(L); followShare(L, sp.spec, id); followHues(L); pieceFollow(L, sp.spec, id); pickFollow(L, sp.spec, id); oneFollow(L, sp.spec, id); return run(L, a.before); }).then(function () { return play0.call(p, id, o); }).then(function (x) { return run(L, a.after).then(function () { return x; }); });
  };
  p.destroy = function () { try { L.clear(); } catch (e) { } return destroy0 ? destroy0.apply(p, arguments) : undefined; };
  p.aiActs = sp.ai;
  return p;
};
W.__cc08ai = true;
root.ContentCanvasBoard = W;

/* the child's own share, followed (AI proposed, KIT.128, 6 Dec 2026): where a step's key is a count the child makes by colouring any parts
   (CBFDW08.js tapCount), the share the question names (g1, the parts the call gives it) is the parts the child coloured, so what later steps
   play on that share (take, count, write) is played on the child's parts. CBSE-Q-95566: the child coloured the 6th part of 10, and 1/10 was
   written over the first, uncoloured part. shareCount (parts 'new', from: the share's parts in the call) records it as L.share; each later
   step's own Content Canvas acts on exactly those parts are given the child's parts instead, place for place */
/* a piece of a whole picked on wholes side by side (the step's pickRow, CBFDW08.js chartTap: a key of one piece per whole picks the whole):
   the piece the child tapped is the share the step's own moves and the later steps play on (take lights it, count numbers it, write
   writes by it), never the whole's first piece (CBSE-Q-622351: a tap on the third piece of the first plank lit and ticked the first).
   Heard as the tap lands, before the board plays what a right pick plays */
function pickFollow(L, spec, id) {
  var st = ((spec || {}).steps || []).filter(function (x) { return x.id === id; })[0], ex = (st && st.expect) || {};
  if (L.pickOff) { L.pickOff(); L.pickOff = null; }
  if (ex.interaction !== 'interaction:fraction.pickRow') return;
  var rows = ex.right && ex.right['in'] && ex.right['in'][1] && ex.right['in'][1].lit; if (!Array.isArray(rows)) return;
  var hear = function (e) {
    var hit = e.target && e.target.closest && e.target.closest('[data-cc-part="row-hit"]'); if (!hit || !L.el.contains(hit)) return;
    var hs = [].slice.call(L.el.querySelectorAll('[data-cc-part="row-hit"]')), r = hs.indexOf(hit); if (rows.indexOf(r) < 0) return;
    var x = e.clientX, y = e.clientY, b = hit.getBoundingClientRect(); if (!x && !y) { x = b.left + b.width / 2; y = b.top + b.height / 2; }
    var cells = [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"][data-r="' + r + '"]')).filter(function (c) { return !c.closest('.cc08-ai-layer,[data-cc-zoom]'); });
    var c = cells.filter(function (n) { var q = n.getBoundingClientRect(); return x >= q.left && x <= q.right; })[0], c0 = cells.filter(function (n) { return n.getAttribute('data-p') === '0'; })[0];
    if (!c || !c0) return;
    L.share = { from: [+c0.getAttribute('data-i')], to: [+c.getAttribute('data-i')] };
    if (st.__shared) delete st.__shared; followShare(L, spec, id);   // what this pick plays follows it too
  };
  L.el.addEventListener('pointerdown', hear, true); L.pickOff = function () { L.el.removeEventListener('pointerdown', hear, true); };
}
/* the colour the question gives the share (its groups' hues, one per part) goes with the child's share (AI proposed, KIT.128, 13 Dec 2026;
   NEW-G4-795.3-R1: the child took pieces 3 to 6 and the next step drew 3 and 4 in Gauri's pink, 5 and 6 in the plain shade, the pink
   left on pieces 1 and 2 the child never took): once a step's count of the child's own parts has given the share (shareCount), the
   parts the call names give their hues to the child's parts, place for place, as the next step opens */
function followHues(L) {
  var sh = L.share; if (!sh || !sh.hues || sh.hued || sh.from.length !== sh.to.length) return; sh.hued = true;
  var h = handle(L), v = h && h.getConfig && (h.getConfig().values || {}), hs = v && v.hues; if (!h || !h.update || !Array.isArray(hs)) return;
  if (!L.hues0) L.hues0 = hs.slice();   // the call's own hues, as the first share found them
  var nh = hs.slice();
  // a second share (shareAfter): every part's hue comes from the call's own hues, place for place over the whole, never from hues already moved
  if (sh.whole) { nh = L.hues0.map(function () { return ''; }); sh.from.forEach(function (i, k) { nh[sh.to[k]] = L.hues0[i] || ''; }); }
  else { sh.from.forEach(function (i) { nh[i] = ''; }); sh.from.forEach(function (i, k) { nh[sh.to[k]] = hs[i] || ''; }); }
  if (nh.join() === hs.join()) return;
  try { h.update({ values: { hues: nh } }); artFace(L); } catch (e) { }
}
/* two shares of one whole, each the child's own (AI proposed, KIT.128, 15 Dec 2026; Admin on G4 Q768: "I can tap any three pieces of the
   pizza"): Ram's 3 slices tapped anywhere (step 2), then the 5 left for Amrit (step 3). The second share alone (the call's 3..7 to the
   child's 0, 2, 3, 5, 7) took parts the first had already moved, so step 4 painted Ram's and Amrit's slices mixed. A share that follows
   another is one place-for-place map of the whole: the first share's parts stay where the child put them, the second's go where the child
   put them, and any part neither names keeps a place no other part has. A first share is as before (from, to: only its own parts) */
function shareAfter(L, from, to) {
  var was = L.share;
  if (!was || !was.hues || was.picks || !was.from.length || was.from.length !== was.to.length) return { from: from, to: to, hues: true };
  var n = Math.max(cellsOf(L).length, Math.max.apply(null, from.concat(to, was.from, was.to)) + 1), M = [], i;
  if (was.whole) M = was.to.slice(); else { for (i = 0; i < n; i++) M[i] = i; was.from.forEach(function (f, k) { place(M, f, was.to[k]); }); }
  from.forEach(function (f, k) { place(M, f, to[k]); });
  var all = []; for (i = 0; i < n; i++) all.push(i);
  return { from: all, to: M, hues: true, whole: true };
}
function place(M, f, t) { var j = M.indexOf(t); if (j >= 0 && j !== f) M[j] = M[f]; M[f] = t; }   // part f to place t; the part standing there takes f's old place
function followShare(L, spec, id) {
  var sh = L.share; if (!sh || !sh.from.length || sh.from.length !== sh.to.length) return;
  var st = ((spec || {}).steps || []).filter(function (x) { return x.id === id; })[0]; if (!st || st.__shared === sh) return; st.__shared = sh;
  var same = function (l) { return Array.isArray(l) && l.length === sh.from.length && l.slice().sort(function (x, y) { return x - y; }).every(function (v, i) { return v === sh.from[i]; }); };
  var to = function (i) { return sh.to[sh.from.indexOf(i)]; }, all = function (l) { return Array.isArray(l) && l.length && l.every(function (i) { return sh.from.indexOf(i) >= 0; }); };
  var one = function (a) { if (!a || typeof a !== 'object' || (a.component && a.component !== 'model') || (a.part && a.part !== 'cell')) return;
    if (same(a.index)) a.index = sh.to.slice(); else if (all(a.index)) a.index = a.index.map(to); else if (typeof a.index === 'number' && sh.from.indexOf(a.index) >= 0) a.index = to(a.index);   // the share whole, or a part of it (a verdict's tick on each)
    if (a.args && typeof a.args.part === 'number' && sh.from.indexOf(a.args.part) >= 0) a.args.part = sh.to[sh.from.indexOf(a.args.part)];
    if (sh.picks && a.args && same(a.args.pieces)) a.args.pieces = sh.to.slice(); };   // a tint on the share (a cut shape's group: followPicks)
  (st.do || []).forEach(one); ((st.afterRight || {}).do || []).forEach(one); if (st.expect && st.expect.play) one(st.expect.play);
  // the layer's own acts on the share (its count, its "1 of 6", its written fraction), where the child's parts came from followPicks
  if (sh.picks) { var A = (L.aiOf || {})[id] || {}; (A.before || []).concat(A.after || []).forEach(function (a) { if (a && same(a.parts)) a.parts = sh.to.slice(); }); }
  /* a share that follows another (shareAfter, `whole`: every part placed), its layer acts too: a later group's count and its "5 of 8"
     (G4 pizza golden, CBSE-Q-1110757: the 5 slices left after mom's 2 and the brother's 1, tapped anywhere, were lit right but numbered
     on the call's places 3..7, mom's and the brother's slices among them; AI proposed, KIT.128, 15 Dec 2026) */
  else if (sh.whole) { var W = (L.aiOf || {})[id] || {}; (W.before || []).concat(W.after || []).forEach(function (a) { if (a && all(a.parts) && !a.__whole) { a.parts = a.parts.map(to); a.__whole = true; } }); }
}
/* a count key on a shape drawn cut (CBFDW08.js shapeCount; AI proposed, KIT.128, 13 Dec 2026): the parts the child taps, heard as each tap
   lands (before the board takes it), are the share; once a.k of the step's own parts are tapped, the step's moves after it (its take, count,
   write) and every later step's moves on the share (a.from, the parts the call names) play on them instead (followShare) */
function followPicks(L, a) {
  var st = ((L.spec || {}).steps || []).filter(function (x) { return x.id === L.stepId; })[0], ex = (st && st.expect) || {}, id = L.stepId;
  var ok = ex.right && ex.right['in'] && ex.right['in'][1] && ex.right['in'][1].lit; if (!st || !Array.isArray(ok) || !Array.isArray(a.from) || a.from.length !== a.k) return null;
  var got = [], hear = function (e) {
    var c = e.target && e.target.closest && e.target.closest('[data-cc-part="cell"]'); if (!c || !L.el.contains(c) || c.closest('.cc08-ai-layer, [data-cc-zoom]')) return;
    var i = +c.getAttribute('data-i'); if (ok.indexOf(i) < 0 || got.indexOf(i) >= 0 || got.length >= a.k) return;
    got.push(i); if (got.length < a.k) return;
    var to = got.slice().sort(function (x, y) { return x - y; }), from = a.from.map(Number).sort(function (x, y) { return x - y; });
    if (to.join() === from.join()) return;
    L.share = { from: from, to: to, picks: true }; delete st.__shared; followShare(L, L.spec, id);
  };
  L.el.addEventListener('click', hear, true); L.picksOff = function () { L.el.removeEventListener('click', hear, true); };
  return null;
}

/* the piece the child coloured on a "tap one piece" step (CBFDW08.js chartTap: one piece of each whole) is the one the later steps' moves work
   on: the spotlight, the count and the lay were built on each whole's first piece (10 Dec 2026; G4 Q322 step 3 lit two pieces the child
   never tapped). As a step opens, its own moves are pointed at the pieces coloured */
function pieceFollow(L, spec, id) {
  var steps = (spec || {}).steps || [], k = steps.map(function (x) { return x.id; }).indexOf(id), st = steps[k]; if (!st || st.__piece) return;
  var h = L.p && L.p.handles && L.p.handles.model, sh = h && (h.getConfig().values || {}).shaded; if (!Array.isArray(sh)) return;
  var wholes = [];
  steps.slice(0, k).forEach(function (x) { var u = ((x.expect || {}).until) || {}; if (u.every && u.every[1] && u.every[1].overlaps) wholes = wholes.concat(u.every[0].lit); });
  wholes.forEach(function (l) {
    var on = sh.filter(function (i) { return l.indexOf(i) >= 0; }); if (on.length !== 1 || on[0] === l[0]) return;
    st.__piece = true;
    var cell = L.el.querySelector('[data-cc-part="cell"][data-i="' + l[0] + '"]'), r = cell && +cell.getAttribute('data-r'), p = on[0] - l[0];
    var swap = function (v, a, b) { return v === a ? b : v === b ? a : v; };
    (st.do || []).concat((st.afterRight || {}).do || []).forEach(function (a) {
      // only a move on the pieces follows: a move on a whole (part 'row') names wholes by their places (G4 Q819 step 6 lit the plank of 5)
      if ((!a.part || a.part === 'cell') && Array.isArray(a.index) && a.index.indexOf(l[0]) >= 0 && a.index.indexOf(on[0]) < 0) a.index = a.index.map(function (v) { return swap(v, l[0], on[0]); });
      if (a.interaction === 'interaction:fraction.layOn') { if (a.args.row === r) a.args.from = swap(a.args.from, 0, p); if (a.args.toRow === r) a.args.to = swap(a.args.to, 0, p); } });
  });
}

/* "tap one piece" of one whole (any of its pieces is right): the step's own moves, written on one fixed piece (CBFDW08.js chartTap counts
   piece 0), play on the piece the child tapped, and so do the later steps (followShare). pieceFollow points only the later steps, so the
   number landed on another piece than the one tapped (10 Dec 2026; G4 Q819 step 1: the third piece tapped, the 1 written on the first).
   Heard as the tap lands, before the board plays what a right pick plays */
function oneFollow(L, spec, id) {
  var st = ((spec || {}).steps || []).filter(function (x) { return x.id === id; })[0], ex = (st && st.expect) || {};
  if (L.oneOff) { L.oneOff(); L.oneOff = null; }
  var ev = ex.until && ex.until.every, sets = ev && ev[1] && ev[1].overlaps && ev[0] && ev[0].lit;
  if (ex.interaction !== 'interaction:fraction.shade' || !Array.isArray(sets)) return;
  var hear = function (e) {
    var d = e.detail || {}, a = d.args || {}, p = a.part; if (d.page || typeof p !== 'number' || a.on === 'off') return;
    var set = sets.filter(function (l) { return Array.isArray(l) && l.indexOf(p) >= 0; })[0]; if (!set) return;
    var named = [];   // the pieces of this whole the step's own moves name
    (st.do || []).concat((st.afterRight || {}).do || []).forEach(function (x) {
      var ix = [].concat(x.index != null ? x.index : [], x.args && x.args.part != null ? x.args.part : []);
      if (set.every(function (i) { return ix.indexOf(i) >= 0; })) return;   // a move naming every piece (the whole brought into view) names none
      ix.forEach(function (i) { if (set.indexOf(i) >= 0 && named.indexOf(i) < 0) named.push(i); }); });
    if (named.length !== 1 || named[0] === p) return;
    L.share = { from: [named[0]], to: [p] };
    if (st.__shared) delete st.__shared; followShare(L, spec, id);
  };
  L.el.addEventListener('cc:act', hear, true); L.oneOff = function () { L.el.removeEventListener('cc:act', hear, true); };
}

/* ---- the overlay ---- */
var CSS = [
  '.cc08-ai{position:relative}',
  /* a given colour kept on a part armed for the child's tap (keepHues): only while the part waits (state default); its verdict is Content Canvas's */
  '.cc08-ai [data-cc-target=zone][data-cc08-given]:is([data-state=default],:not([data-state])):not(g):not(#cc08-none){fill:var(--cc08-given)}',
  '.cc08-ai-layer{position:absolute;inset:0;pointer-events:none;z-index:4;overflow:visible}',
  '.cc08-ai-had-way{overflow:visible}.cc08-ai-had-way svg{display:block;width:100%;height:100%}',
  '.cc08-ai-layer svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}',
  '.cc08-ai-frame{position:absolute;box-sizing:border-box;border:var(--cc-ring) solid var(--cc-focus);border-radius:10px;opacity:0}',
  '.cc08-ai-token{position:absolute;display:grid;place-items:center;border-radius:50%;background:var(--cc-surface2);border:2px solid var(--cc-line2);color:var(--cc-ink);font:700 13px/1 system-ui,sans-serif;opacity:0}',
  // the board draws in Content Canvas's own tokens whatever the page's theme: words the layer writes sit on its surface (a chip, a halo)
  '.cc08-ai-letter{font:700 14px system-ui,sans-serif;paint-order:stroke;stroke:var(--cc-surface);stroke-width:5px;stroke-linejoin:round}',
  '.cc08-ai-letter{font-size:22px;padding:2px 10px}',
  '.cc08-ai-of,.cc08-ai-word{position:absolute;padding:4px 10px;border-radius:10px;background:var(--cc-surface);color:var(--cc-ink);font:700 18px/1.1 system-ui,sans-serif;white-space:nowrap;pointer-events:none}',
  '.cc08-ai-eq{position:absolute;display:flex;align-items:center;gap:10px;padding:6px 12px;border-radius:10px;background:var(--cc-surface);color:var(--cc-ink);font:700 20px/1.1 system-ui,sans-serif;opacity:0}',
  '.cc08-ai-rownote{padding:0 4px;font:700 15px/1.05 system-ui,sans-serif;opacity:1}',
  '.cc08-ai-eq .fr{display:inline-flex;flex-direction:column;align-items:center}.cc08-ai-eq .fr i{font-style:normal;border-top:2px solid currentColor;padding-top:1px}',
  '.cc08-ai-eq .eqs{display:inline-flex;flex-direction:column;align-items:center;gap:2px}.cc08-ai-eq .eqs b{font:700 13px system-ui,sans-serif;color:var(--cc-muted)}',
  // dim: a bar part at rest drawn with Content Canvas's muted line colour, so a white part dims visibly (its opacity stays Content Canvas's --cc-rest)
  '.cc08-ai .cc-theme [data-cc-part=cell][data-rest]:not([data-on="1"]),.cc08-ai.cc-theme [data-cc-part=cell][data-rest]:not([data-on="1"]){fill:var(--cc-line2) !important}',
  // a part drawn with no edge and the surface's own fill (a parted pizza or paper circle, Content Canvas 271db1a: its slices vanish once cut,
  // G4 Q854, Q856, Q768): drawn with Content Canvas's second surface and line, so every part stays in view (AI proposed, KIT.128)
  // (an uncut whole is drawn whole, 6 Dec 2026: its parts have no edge until a cut makes them, so no faint line shows where a cut will
  // fall, unless the question scores them; Content Canvas marks an uncut whole "whole: true")
  '.cc08-ai svg.cc-figure:not([aria-label*="whole: true;"]) [data-cc-part=cell][data-on="0"][stroke="none"]:where(:not([data-cc-bare])):where(:not([data-state=correct],[data-state=wrong],[data-state=revealed])){stroke:var(--cc-line2) !important;stroke-width:1.5px;fill:var(--cc-surface2) !important}',
  // (not the pieces of a side folded over, which Content Canvas leaves bare: G4 Q803, Q17, 11 Dec 2026, the other lines stayed as faint
  // edges on the half that does not move)
  // (and its parts' own edges meet without a seam: no faint line where a cut, or the next round's cut, will fall)
  '.cc08-ai svg.cc-figure[aria-label*="whole: true;"] rect[data-cc-part=cell]{shape-rendering:crispEdges}',
  // what the whole is (pizza, chocolate, paper, card) drawn as that on every part not coloured, uncut or cut, as Content Canvas draws it with no
  // group colours (its own pattern, --cc08-art, set by artFace from the drawing's defs); a coloured part keeps its group's tint; the parts
  // of a cut one edged in the food's own edge colour (Content Canvas's --cc-sample-<food>-edge). AI proposed, KIT.128, 6 Dec 2026
  // a whole not yet cut (a chart row held uncut) is the same food: it showed as a bare outline (G4 Q398 step 2)
  '.cc08-ai svg.cc-figure[data-cc08-art] [data-cc-part=uncut]{fill:var(--cc08-art) !important}',
  /* the material under an uncoloured part never covers a verdict: a wrong tap on a plain part of a paper, roti or chocolate stayed its
     own colour with only a small cross on the rim (B199; G4 Q218 step 2, 11 Dec 2026) */
  '.cc08-ai svg.cc-figure[data-cc08-art] [data-cc-part=cell]:not([data-on="1"]):not([data-loose]):not([data-state=wrong],[data-state=correct],[data-state=revealed]){fill:var(--cc08-art) !important}',
  '.cc08-ai svg.cc-figure[data-cc08-art]:not([aria-label*="whole: true;"]) [data-cc-part=cell][stroke="none"]:where(:not([data-cc-bare])){stroke:var(--cc08-art-edge) !important;stroke-width:1.5px}',
  // a cut circle's parts sit together, as the whole they were cut from (6 Dec 2026): Content Canvas rests a parted circle's sectors a gap
  // apart (fraction.parted, by each sector's transform); a move that moves them (move:part, a glide) moves them by translate, kept
  // (and the copy of a sector Content Canvas shades over it as it is tapped, which keeps the sector's parted offset: it grew 10 px off the
  // piece tapped, so the piece seemed to jump, G4 Q772)
  '.cc08-ai svg.cc-figure[aria-label^="fraction; circle;"] path[data-i]:not([data-loose]),.cc08-ai svg.cc-figure[aria-label^="fraction; circle;"] [data-cc-part=cell]:not([data-loose]),.cc08-ai svg.cc-figure[aria-label^="fraction; circle;"] .cc-count-num,.cc08-ai svg.cc-figure[aria-label^="fraction; circle;"] .cc-count-box{transform:none}'
].join('\n');
function style() { if (document.getElementById('cc08-ai-css')) return; var s = document.createElement('style'); s.id = 'cc08-ai-css'; s.textContent = CSS; document.head.appendChild(s); }
// timing tokens read by Content Canvas's own reader (ContentCanvas.token, .reduced: its pacing and its host's reduced motion); the default only
// where the token is not set, or Content Canvas is not loaded
var reduced = function () { var C = root.ContentCanvas; if (C && C.reduced) return !!C.reduced(); try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function ms(el, name, dflt) { if (reduced()) return 0; var v = (getComputedStyle(el).getPropertyValue(name) || '').trim(), n = parseFloat(v); if (isNaN(n)) return dflt;
  var C = root.ContentCanvas; return C && C.token ? C.token(el, name) : /ms$/.test(v) ? n : n * 1000; }
function tok(el, name, dflt) { return (getComputedStyle(el).getPropertyValue(name) || '').trim() || dflt; }
var wait = function (t) { return new Promise(function (r) { setTimeout(r, t); }); };
function anim(node, frames, dur, ease) { if (!dur || !node.animate) { Object.assign(node.style, frames[frames.length - 1]); return Promise.resolve(); } var a = node.animate(frames, { duration: dur, easing: ease, fill: 'forwards' }); return a.finished.then(function () { Object.assign(node.style, frames[frames.length - 1]); }, function () { }); }

/* the board in the page's own layout px, not on screen: a board in a scaled container (PBPlayer2's canvas, transform: scale(k)) is
   measured on screen k times its layout size, and the layer, drawn inside the board, is in layout px (G4 Q203: its dots drawn 1/k too
   large and off their parts at k = 0.34). pageK is the screen px per layout px of el (1 where nothing is scaled); lrect a node's box in el's
   layout px (its origin the page's, scaled; only differences and sizes are used) */
function pageK(el) { var w = el && el.offsetWidth, b = w ? el.getBoundingClientRect().width : 0; return w && b ? b / w : 1; }
function lrect(n, el) { var r = n.getBoundingClientRect(), z = pageK(el); return z === 1 ? r : { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z }; }

function layer(el) {
  style();
  var box = document.createElement('div'); box.className = 'cc08-ai-layer'; box.setAttribute('aria-hidden', 'true');
  var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); box.appendChild(svg); el.appendChild(box);
  var L = { el: el, box: box, svg: svg, NS: NS, frame: null, lines: [] };
  L.rect = function (node) { var R = lrect(el, el), r = lrect(node, el); return { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }; };
  L.union = function (nodes) { var u = null; nodes.forEach(function (n) { var r = L.rect(n); if (!u) u = { x: r.x, y: r.y, x2: r.x + r.w, y2: r.y + r.h }; else { u.x = Math.min(u.x, r.x); u.y = Math.min(u.y, r.y); u.x2 = Math.max(u.x2, r.x + r.w); u.y2 = Math.max(u.y2, r.y + r.h); } }); return u ? { x: u.x, y: u.y, w: u.x2 - u.x, h: u.y2 - u.y } : null; };
  L.parts = function (part, index) { var q = '[data-cc-part="' + (part || 'cell') + '"]', sc = scope(el); var all = sc ? [].slice.call(sc.querySelectorAll(q)).filter(function (n) { return !box.contains(n); }) : [];   /* never the layer's own Content Canvas drawings (the ways had) */ if (!index) return all; var want = [].concat(index).map(String); return all.filter(function (n) { return want.indexOf(n.getAttribute('data-i')) >= 0; }); };
  L.whole = function () { var cells = L.parts('cell'); if (!cells.length) cells = L.parts('part'); if (!cells.length) cells = L.parts('piece'); return L.union(cells); };
  L.round = function () { return !!el.querySelector('[data-cc-part="cell"]') && el.querySelector('[data-cc-part="cell"]').tagName.toLowerCase() === 'path'; };
  L.clear = function () { box.remove(); if (L.tapBox) L.tapBox.remove(); try { L.mo.disconnect(); L.ro.disconnect(); } catch (e) { } };
  // the drawing Content Canvas frames again (a cut or fold changes its lines, so its viewBox; a redraw puts in a new svg): what this layer
  // drew on the shape (its lines, letters, dots, the ways had) moves with it (gap 6, KIT.128)
  var re = function () { try { artFace(L); } catch (e) { } try { syncAnchor(L); } catch (e) { } try { recount(L); } catch (e) { } try { unstack(L); } catch (e) { } try { placeEq(L); } catch (e) { } try { placeRowNotes(L); } catch (e) { } try { placeCreases(L); } catch (e) { } try { placeMarks(L); } catch (e) { } };
  try { L.mo = new MutationObserver(function (rs) { if (rs.some(function (r) { return !box.contains(r.target) && !(L.tapBox && L.tapBox.contains(r.target)); })) re();
      // a fold over a cut, as Content Canvas lays it (KIT.128, gap 9): the flap is painted the moving part's colour before its first frame
      rs.forEach(function (r) { [].forEach.call(r.addedNodes || [], function (n) { if (n.nodeType !== 1 || box.contains(n)) return;
        var f = n.matches && n.matches('[data-cc-part=flap][data-by]') ? n : n.querySelector && n.querySelector('[data-cc-part=flap][data-by]'); if (f) paintFlap(f); }); }); });
    L.mo.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox', 'style', 'class'] }); } catch (e) { }
  try { L.ro = new ResizeObserver(re); L.ro.observe(el); } catch (e) { }
  return L;
}
/* the shape's part `k` as the call numbers it: the parts every named line makes (KIT.128, gap 9). Where Content Canvas holds fewer lines
   (See it done's right lines, the lines kept), part k of the whole cut by all of them (sampled, row by row as Content Canvas numbers its
   strips) is found in the part that holds its middle now (G4 Q28: lay_part 2, the bottom half, once only line A is kept) */
function polyOf(n) { var q = (n.getAttribute('d') || '').match(/-?[\d.]+/g) || [], V = []; for (var i = 0; i + 1 < q.length; i += 2) V.push([+q[i], +q[i + 1]]); return V; }
function partCell(L, s, k) {
  var cells = [].slice.call(s.querySelectorAll('[data-cc-part="cell"]')), byI = function (i) { return cells.filter(function (c) { return +c.getAttribute('data-i') === i; })[0]; };
  var all = L.allLines || [], now = ccLines(L), edge = s.querySelector('[data-cc-part="edge"]');
  if (!edge || all.length <= now.length) return byI(k) || cells[0];
  var V = polyOf(edge), b = boxOf(V), N = 60, regs = {};
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = b[0] + (i + 0.5) * (b[2] - b[0]) / N, y = b[1] + (j + 0.5) * (b[3] - b[1]) / N; if (!inPoly(V, x, y)) continue;
    var key = all.map(function (l) { return ((l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0])) > 0 ? 1 : 0; }).join(''); (regs[key] = regs[key] || []).push([x, y]); }
  var h = (b[3] - b[1]) || 1, list = Object.keys(regs).map(function (key) { var p = regs[key], cx = 0, cy = 0; p.forEach(function (q) { cx += q[0]; cy += q[1]; }); return [cx / p.length, cy / p.length]; })
    .sort(function (p, q) { return Math.abs(p[1] - q[1]) > 0.05 * h ? p[1] - q[1] : p[0] - q[0]; });
  var c = list[Math.max(0, Math.min(list.length - 1, k))]; if (!c) return byI(k) || cells[0];
  return cells.filter(function (n) { return inPoly(polyOf(n), c[0], c[1]); })[0] || byI(k) || cells[0];
}
/* a fold over a cut (Content Canvas's foldOver, KIT.128, gap 9; FRAME.18): Content Canvas hides the moving pieces and lays a flap of the
   paper's back on the other side, but a hue laid on those pieces (its tints) stayed in their old place and the flap came in the surface's
   white, so the child saw the other part go white. The moving pieces' tints leave with them (their place empties to the dotted ghost) and
   the flap shows in their colour, as Content Canvas lays a tinted piece (laid-face: --cc-fill2 in its data-hue), or in their shading */
function paintFlap(f) {
  var s = f.ownerSVGElement, face = f.querySelector('[data-cc-part=flap-face]'); if (!s || !face) return;
  var moved = [].slice.call(s.querySelectorAll('[data-cc-part=cell][data-cc-moved=true]')).map(function (c) { return c.getAttribute('data-i'); }); if (!moved.length) return;
  var hues = [], untinted = 0;
  moved.forEach(function (i) { var ts = [].slice.call(s.querySelectorAll('[data-cc-part=tint][data-i="' + i + '"]')); if (!ts.length) untinted++;
    ts.forEach(function (t) { t.style.opacity = 0; var h = t.getAttribute('data-hue'); if (h && hues.indexOf(h) < 0) hues.push(h); }); });
  if (hues.length === 1 && !untinted) { face.setAttribute('fill', 'var(--cc-fill2)'); face.setAttribute('data-hue', hues[0]); return; }
  var on = moved.map(function (i) { var c = s.querySelector('[data-cc-part=cell][data-i="' + i + '"]'); return c && c.getAttribute('data-on') === '1' ? c.getAttribute('fill') : null; });
  if (!hues.length && on.every(function (x) { return x && x === on[0]; })) face.setAttribute('fill', on[0]);
}
/* the part of the board the question's own picture is on (KIT.128, gap 2): the board itself, or none where On your own's board is only the
   option pictures to choose from (Content Canvas's choosable slots and no model slot): the layer then draws nothing of the model there */
function scope(el) { if (el.querySelector('.cc-slot[data-instance="model"]')) return el; return el.querySelector('.cc-slot[data-cc-choosable]') ? null : el; }
function run(L, acts) { return (acts || []).reduce(function (pr, a) { return pr.then(function () { var f = PIECES[a.ai]; return f ? f(L, a) : null; }); }, Promise.resolve()); }

/* ---- the pieces ---- */
var PIECES = {
  followPicks: function (L, a) { return followPicks(L, a); },
  /* the last round's halves folded (fold on r<k>; ai_proposed, KIT.128, 7 Dec 2026, M05-A07 g5 and g6: G4 Q535's beds across the path,
     G4 Q533's big pieces of the bar): every pair at once, the second half turned over its cut onto the first, as it is (flipCells), with
     the verdict on the cut, then opened; nothing given is cut or drawn again and no part moves */
  flipPairs: function (L, a) {
    var cells = L.parts('cell').filter(function (n) { return !L.box.contains(n); }), byI = function (i) { return cells.filter(function (c) { return +c.getAttribute('data-i') === i; })[0]; };
    return Promise.all((a.pairs || []).map(function (q) { var x = byI(q[0]), y = byI(q[1]); return x && y ? flipCells(L, y, x, a.axis === 'y' ? 'y' : 'x', a.open, false) : null; }));
  },
  /* the first round's big pieces outlined once a later round has cut them (ai_proposed, KIT.128, 7 Dec 2026; G4 Q533): which small
     pieces made a big piece, seen at a glance */
  bigPieces: function (L, a) { if (L.big) L.big.els.forEach(function (e) { e.remove(); }); L.big = { groups: a.groups || [], els: [], key: '' }; placeMarks(L); return null; },
  /* the group's word on its parts (ai_proposed, KIT.128, 7 Dec 2026; G4 Q533's "Rani") */
  groupWord: function (L, a) { L.words = (L.words || []).filter(function (w) { if (w.word === a.word) { w.e.remove(); return false; } return true; });
    var e = document.createElement('div'); e.className = 'cc08-ai-word'; e.textContent = a.word; L.box.appendChild(e); L.words.push({ e: e, word: a.word, parts: a.parts || [] }); placeMarks(L); return null; },
  /* letters_across (CBFDW08 v57, AI proposed, KIT.128; Admin on G4 Q815, 15 Dec 2026): each whole's letter (whole_words) written over
     its own whole, in the group word's look, so the words name a whole by its letter, never by its place on the page (QUESTION.57) */
  wholeLetters: function (L, a) { (L.letters || []).forEach(function (w) { w.e.remove(); }); L.letters = [];
    (a.letters || []).forEach(function (t, r) { if (!t) return; var e = document.createElement('div'); e.className = 'cc08-ai-word cc08-ai-letter'; e.setAttribute('data-cc08', 'whole-letter');
      e.setAttribute('data-r', r); e.textContent = t; L.box.appendChild(e); L.letters.push({ e: e, r: r }); });
    placeMarks(L); return null; },
  /* a count of a share ends with its total, "k of n", under the picture, clear of the numbers (ai_proposed, KIT.128, 7 Dec 2026) */
  ofTotal: function (L, a) { if (L.of) L.of.e.remove(); var e = document.createElement('div'); e.className = 'cc08-ai-of'; e.textContent = a.text; L.box.appendChild(e);
    L.of = { e: e, parts: a.parts || [] }; placeMarks(L); return fadeIn(e, L.el); },   // Content Canvas's fadeIn
  /* a focus frame round parts: the first draws it, a later one glides it to the new parts, unframe takes it away */
  frame: function (L, a) {
    var u = L.union(L.parts(a.part, a.index)); if (!u) return null; var pad = 5, el = L.el, dur = ms(el, '--cc-enter', 340), ease = tok(el, '--cc-ease-move', 'ease');
    var to = { left: (u.x - pad) + 'px', top: (u.y - pad) + 'px', width: (u.w + 2 * pad) + 'px', height: (u.h + 2 * pad) + 'px' };
    if (!L.frame) { var f = L.frame = document.createElement('div'); f.className = 'cc08-ai-frame'; Object.assign(f.style, to); L.box.appendChild(f); return anim(f, [{ opacity: 0, transform: 'scale(1.06)' }, { opacity: 1, transform: 'scale(1)' }], dur, ease); }
    var f2 = L.frame, from = { left: f2.style.left, top: f2.style.top, width: f2.style.width, height: f2.style.height };
    return anim(f2, [Object.assign({ opacity: 1 }, from), Object.assign({ opacity: 1 }, to)], dur * 1.4, ease);
  },
  unframe: function (L) { var f = L.frame; if (!f) return null; L.frame = null; return fadeOut(f, L.el); },   // Content Canvas's leave

  /* a whole's outline round the gathered copies: Content Canvas's outlineParts ring round the whole's own parts (D9, 8 Dec 2026), moved
     with the copies (the copies' offset from their parts), so the child sees how much of a whole they make */
  outline: function (L, a) {
    var C = root.ContentCanvas, copies = L.parts('copy'), cells = L.parts('cell'); if (!C || !C.outlineParts || !copies.length || !cells.length) return null;
    var first = copies[0], orig = L.parts('cell', [first.getAttribute('data-i')])[0], svg = orig && orig.ownerSVGElement; if (!svg) return null;
    var c = first.getBoundingClientRect(), o = orig.getBoundingClientRect(), M = svg.getScreenCTM(), k = M ? Math.hypot(M.a, M.b) || 1 : 1;
    var had = [].slice.call(svg.querySelectorAll('[data-cc-part="mark-outline"]'));
    var go = Promise.resolve(C.outlineParts(cells, { kind: 'ring', role: 'concept', sound: false })).catch(function () { });
    var made = [].slice.call(svg.querySelectorAll('[data-cc-part="mark-outline"]')).filter(function (m) { return had.indexOf(m) < 0; });
    made.forEach(function (m) { m.setAttribute('transform', 'translate(' + R2((c.left - o.left) / k) + ' ' + R2((c.top - o.top) / k) + ')'); });
    return go;
  },

  /* a line tried on the whole: drawn across it, then green when it makes equal parts, red and crossed when not */
  tryLine: function (L, a) {
    var w = L.whole(); if (!w) return null; var el = L.el, round = L.round(), at = a.at != null ? a.at : 0.5, right = a.right !== false;
    var ln = line(L, round, w, at), len = round ? w.h : w.h + 12;
    ln.setAttribute('stroke', tok(el, '--cc-ink', '')); ln.setAttribute('stroke-dasharray', len); ln.setAttribute('stroke-dashoffset', len);
    L.lines.push(ln); var d = ms(el, '--cc-enter', 340);
    return anim(ln, [{ strokeDashoffset: len }, { strokeDashoffset: 0 }], d * 1.6, tok(el, '--cc-ease-move', 'ease')).then(function () {
      // the line's verdict is Content Canvas's judge on a practice board (Books' one verdict path, 9 Dec 2026): right, the right hue; wrong, the
      // wrong hue with its × on a red disc and one shake (verdict_states); its marks leave with the line (clearLines)
      var C = root.ContentCanvas; if (right || !seeing(el)) { try { C.judge(ln, right ? 'correct' : 'wrong', { sound: false, hold: d }); } catch (e) { } }
      return wait(d);
    });
  },
  /* lines offered to choose from, each with its letter (A, B, C …); keep turns the right ones green and the others leave with their letters */
  offer: function (L, a) {
    var w = L.whole(); if (!w) return null; var el = L.el, round = L.round(), d = ms(el, '--cc-enter', 340), gap = ms(el, '--cc-line-gap', 30);
    L.offered = (a.lines || []).map(function (o, k) {
      var ln = line(L, round, w, o.at, o.turn); ln.setAttribute('stroke', tok(el, '--cc-ink', '')); ln.setAttribute('opacity', 0);
      var t = document.createElementNS(L.NS, 'text'); t.textContent = o.letter || 'ABCDEFGH'[k]; t.setAttribute('class', 'cc08-ai-letter'); t.setAttribute('text-anchor', 'middle'); t.setAttribute('fill', tok(el, '--cc-ink', '')); t.setAttribute('opacity', 0);
      var p = endOf(ln); t.setAttribute('x', p[0]); t.setAttribute('y', p[1] - 8); L.svg.appendChild(t);
      return { line: ln, text: t, right: !!o.right };
    });
    return L.offered.reduce(function (pr, o) { return pr.then(function () { return Promise.all([anim(o.line, [{ opacity: 0 }, { opacity: 1 }], d, 'ease-out'), anim(o.text, [{ opacity: 0 }, { opacity: 1 }], d, 'ease-out')]).then(function () { return wait(gap * 4); }); }); }, Promise.resolve());
  },
  keep: function (L) {
    var el = L.el, d = ms(el, '--cc-enter', 340), out = [];
    (L.offered || []).forEach(function (o) {
      if (o.right) { try { root.ContentCanvas.judge(o.line, 'correct', { sound: false, hold: d }); } catch (e) { } L.lines.push(o.line, o.text); }   // Content Canvas's right paint (no Books colour on the line or its letter)
      else out.push(Promise.all([anim(o.line, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-18px)' }], d * 1.4, tok(el, '--cc-ease-in', 'ease-in')),
                                 anim(o.text, [{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-18px)' }], d * 1.4, tok(el, '--cc-ease-in', 'ease-in'))]));
    });
    return Promise.all(out).then(function () { return wait(d); });
  },
  /* lines drawn by tryLine or kept by keep fade once the whole is cut along them */
  clearLines: function (L) { var ls = L.lines.splice(0); ls.forEach(function (n) { try { root.ContentCanvas.unjudge(n); } catch (e) { } }); return Promise.all(ls.map(function (n) { return fadeOut(n, L.el); })); },   // Content Canvas's leave, its verdict marks first

  /* people who walk in beside the whole's end, one by one, each a lettered token */
  walkIn: function (L, a) {
    var w = L.whole(); if (!w) return null; var el = L.el, k = Math.max(1, Math.min(6, +a.count || 2)), names = a.names || [], d = ms(el, '--cc-enter', 340), size = Math.max(26, Math.min(40, w.h * 0.45));
    var x0 = w.x + w.w + 14, y0 = w.y + (w.h - size) / 2, ps = [];
    // at 'below' (wholes side by side, cc08-ai-moves.js join): the newcomers stand in a row under the wholes, where the board has room
    if (a.at === 'below') { size = 34; x0 = w.x; y0 = w.y + w.h + 14; }
    for (var i = 0; i < k; i++) (function (i) {
      var t = document.createElement('div'); t.className = 'cc08-ai-token'; t.textContent = String(names[i] || 'ABCDEFGH'[i]).slice(0, 2);
      Object.assign(t.style, { width: size + 'px', height: size + 'px', left: (x0 + i * (size + 8)) + 'px', top: y0 + 'px' }); L.box.appendChild(t);
      ps.push(wait(i * d * 0.6).then(function () { return anim(t, [{ opacity: 0, transform: 'translateX(60px)' }, { opacity: 1, transform: 'translateX(0)' }], d * 1.6, tok(el, '--cc-ease-out', 'ease-out')); }));
    })(i);
    return Promise.all(ps);
  },

  /* n/d = n'/d', stacked, the multiplier above and below the = (under the whole). a.under: one written fraction under each share the
     move names ([{chain, parts}], write on "g1,g2": G4 Q120's "each share is one half", 1/2 under Ikra's half and Samina's share under
     hers; AI proposed, KIT.128, 6 Dec 2026), each under its own parts, side by side, clear of the model and of each other */
  equation: function (L, a) {
    var w = L.whole(); if (!w) return null; var el = L.el, f = function (s) { var q = String(s).split('/'); return '<span class="fr"><span>' + q[0] + '</span><i>' + (q[1] || '') + '</i></span>'; };
    var html = function (b) { var steps = [].concat(b.chain || [b.left, b.right]).filter(Boolean), h = '';
      steps.forEach(function (s, k) { if (k) h += '<span class="eqs"><b>' + (b.mult || '×2') + '</b><span>=</span><b>' + (b.mult || '×2') + '</b></span>'; h += f(s); }); return h; };
    // a later row of names (÷2 back along the row, cc08-ai-moves.js halve; or the next ×2) takes the place of the one before: never two on top of each other
    (L.eqs || []).forEach(function (x) { x.e.remove(); }); if (L.of) { L.of.e.remove(); L.of = null; }   // the count's "k of n" gives way to the fraction
    L.eqs = (Array.isArray(a.under) && a.under.length ? a.under : [a]).map(function (b) {
      var e = document.createElement('div'); e.className = 'cc08-ai-eq'; e.innerHTML = html(b); L.box.appendChild(e);
      return { e: e, parts: Array.isArray(b.parts) && b.parts.length ? b.parts.slice() : null }; });   // under the parts it names, else the whole
    placeEq(L);
    return Promise.all(L.eqs.map(function (x) { return anim(x.e, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], ms(el, '--cc-enter', 340), tok(el, '--cc-ease-out', 'ease-out')); }));
  },
  /* the numbers on the parts give way to a count (ai_proposed, KIT.128, 6 Dec 2026; G4 marigold): Content Canvas's count numbers leave the
     model, all of them, or (within: parts) those standing on those parts */
  /* the parts given coloured keep their colour while the child taps the white ones (ai_proposed, KIT.128, 14 Dec 2026; Admin's ruling 12,
     the white part as the asked part; NEW-G4-795.7-F1): Content Canvas draws every part armed for a tap in its one target look, so a
     whole whose every part is armed (each tap judged where it lands, tapColoured) lost the colours the question gives. Each given part's
     own colour is read before the step arms and stands under the target's dashed edge; a right or wrong verdict draws as Content
     Canvas draws it */
  keepHues: function (L, a) {
    L.parts('cell', a.parts).forEach(function (c) { var f = getComputedStyle(c).fill; if (!f || f === 'none') return; c.style.setProperty('--cc08-given', f); c.setAttribute('data-cc08-given', ''); });
    return null;
  },
  unkeepHues: function (L) {
    L.parts('cell').forEach(function (c) { if (!c.hasAttribute('data-cc08-given')) return; c.removeAttribute('data-cc08-given'); c.style.removeProperty('--cc08-given'); });
    return null;
  },
  unnumber: function (L, a) {
    var sc = scope(L.el); if (!sc) return null; var nums = [].slice.call(sc.querySelectorAll('text.cc-count-num, .cc-count-box')).filter(function (n) { return !L.box.contains(n) && !n.hasAttribute('data-cc08-count'); });
    if (a.keep > 0) nums = nums.filter(function (n) { return n.tagName.toLowerCase() === 'text'; }).slice(0, Math.max(0, nums.filter(function (n) { return n.tagName.toLowerCase() === 'text'; }).length - a.keep));
    if (Array.isArray(a.within)) { var cs = L.parts('cell', a.within).map(function (c) { return L.rect(c); }); nums = nums.filter(function (n) { var r = L.rect(n), x = r.x + r.w / 2, y = r.y + r.h / 2; return cs.some(function (c) { return x >= c.x - 1 && x <= c.x + c.w + 1 && y >= c.y - 1 && y <= c.y + c.h + 1; }); }); }
    return Promise.all(nums.map(function (n) { return fadeOut(n, L.el); }));
  },
  /* a whole's share written by that whole of a fraction chart, clear of its words and of the other wholes (ai_proposed, KIT.128, 6 Dec
     2026; G4 Q859: Content Canvas's note before the whole runs off the chart's frame and is turned to the other side, onto the whole's
     words): stacked, before the whole where there is room on the board, else after its words; one note a whole */
  rowNote: function (L, a) {
    var r = +a.row || 0, q = String(a.text || '').split('/'); L.rowNotes = L.rowNotes || {};
    if (L.rowNotes[r]) L.rowNotes[r].remove();
    var e = L.rowNotes[r] = document.createElement('div'); e.className = 'cc08-ai-eq cc08-ai-rownote'; e.setAttribute('data-r', r);
    e.innerHTML = '<span class="fr"><span>' + q[0] + '</span><i>' + (q[1] || '') + '</i></span>'; L.box.appendChild(e); placeRowNotes(L);
    return fadeIn(e, L.el);   // Content Canvas's fadeIn
  }
};
/* the big pieces' outlines, the group's word and the count's total, placed again on every redraw */
function placeMarks(L) {
  if (L.dotEnds) markDots(L);
  var cells = L.parts('cell').filter(function (n) { return !L.box.contains(n) && !n.closest('.cc08-ai-tapparts,[data-cc-zoom]'); }), byI = function (list) { return cells.filter(function (c) { return list.indexOf(+c.getAttribute('data-i')) >= 0; }); };
  /* each big piece: Content Canvas's outlineParts, a ring round the run of its small pieces in the concept role, drawn in the drawing itself
     (it scales and moves with it; D9, 8 Dec 2026). Drawn again only when the drawing is new or its pieces moved: the ring fades in */
  if (L.big) { var C = root.ContentCanvas, gs = L.big.groups.map(byI).filter(function (cs) { return cs.length; });
    var key = gs.map(function (cs) { return cs.map(function (c) { var b = c.getBBox(); return [b.x, b.y, b.width, b.height].map(R2).join(' '); }).join(';'); }).join('|');
    if (C && C.outlineParts && (key !== L.big.key || !L.big.els.length || L.big.els.some(function (e) { return !e.isConnected; }))) {
      L.big.els.forEach(function (e) { e.remove(); }); L.big.els = []; L.big.key = key;
      gs.forEach(function (cs) { var svg = cs[0].ownerSVGElement, had = [].slice.call(svg.querySelectorAll('[data-cc-part="mark-outline"]'));
        try { C.outlineParts(cs, { kind: 'ring', role: 'concept', sound: false }); } catch (e) { return; }
        [].slice.call(svg.querySelectorAll('[data-cc-part="mark-outline"]')).forEach(function (m) { if (had.indexOf(m) < 0) L.big.els.push(m); }); }); } }
  // on the group's part nearest its middle (the first of two as near), never across a cut
  (L.words || []).forEach(function (w) { var cs = byI(w.parts); if (!cs.length) return; var u = L.union(cs), mx = u.x + u.w / 2, my = u.y + u.h / 2;
    var c = cs.map(function (n) { return L.rect(n); }).sort(function (p, q) { var dp = Math.hypot(p.x + p.w / 2 - mx, p.y + p.h / 2 - my), dq = Math.hypot(q.x + q.w / 2 - mx, q.y + q.h / 2 - my); return Math.abs(dp - dq) > 1 ? dp - dq : p.x - q.x; })[0];
    w.e.style.left = Math.round(c.x + c.w / 2 - w.e.offsetWidth / 2) + 'px'; w.e.style.top = Math.round(c.y + c.h / 2 - w.e.offsetHeight / 2) + 'px'; });
  // each whole's letter centred over its own whole (its cells, or the whole uncut), clear of it (wholeLetters)
  (L.letters || []).forEach(function (w) { var q = '[data-r="' + w.r + '"]', ns = [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"]' + q + ',[data-cc-part="uncut"]' + q + ',[data-cc-part="row"]' + q)).filter(function (n) { return !L.box.contains(n); });
    if (!ns.length) return; var u = L.union(ns), e = w.e;
    e.style.left = Math.round(u.x + u.w / 2 - e.offsetWidth / 2) + 'px'; e.style.top = Math.round(Math.max(0, u.y - e.offsetHeight - 6)) + 'px'; });
  if (L.of && L.of.e.isConnected) { var m = modelBox(L) || L.whole(); if (!m) return; var sc = scope(L.el), bottom = m.y + m.h;
    (sc ? [].slice.call(sc.querySelectorAll('text.cc-count-num, .cc-count-box, [data-cc-part="note"]')) : []).forEach(function (n) { if (L.box.contains(n)) return; var r = L.rect(n); if (r.w && r.y < bottom + 60) bottom = Math.max(bottom, r.y + r.h); });
    var cs = byI(L.of.parts), u = cs.length ? L.union(cs) : m, e = L.of.e;
    e.style.left = Math.round(Math.max(0, u.x + u.w / 2 - e.offsetWidth / 2)) + 'px'; e.style.top = Math.ceil(bottom + EQ_GAP) + 'px'; }
}
function placeRowNotes(L) {
  var R = L.rowNotes || {}; Object.keys(R).forEach(function (r) { var e = R[r]; if (!e || !e.isConnected) return;
    var cells = [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"][data-r="' + r + '"]')).filter(function (n) { return !L.box.contains(n); }); if (!cells.length) return;
    var b = L.union(cells), W = L.rect(L.el).w, cy = b.y + b.h / 2, w = e.offsetWidth, h = e.offsetHeight;
    // wholes lettered in one row (wholeLetters): the fraction under its own whole, centred, never in the gap beside the next one (G4 Q815)
    if ((L.letters || []).length) { var lx = Math.round(Math.max(2, b.x + b.w / 2 - w / 2)) + 'px', ly = Math.round(b.y + b.h + 8) + 'px';
      if (e.style.left !== lx) e.style.left = lx; if (e.style.top !== ly) e.style.top = ly; return; }
    var lab = [].slice.call(L.el.querySelectorAll('[data-cc-part="row-label"]')).map(function (n) { return L.rect(n); }).filter(function (x) { return x.y <= cy && x.y + x.h >= cy; })[0];
    var x = b.x - w - 10; if (x < 2) x = Math.max(b.x + b.w, lab ? lab.x + lab.w : 0) + 10; if (x + w > W - 2) x = Math.max(2, b.x - w - 10);
    var left = Math.round(x) + 'px', top = Math.round(cy - h / 2) + 'px'; if (e.style.left !== left) e.style.left = left; if (e.style.top !== top) e.style.top = top; });
}
/* the written fraction stands clear of the model, with a gap, wherever the model is drawn now (AI proposed, KIT.128; STEP.30, SEE.17: no
   text overlaps anything on the widget). It is placed from every part the model draws (its parts, its edge with its stroke, a fold's flap
   and ghost), not from the parts alone, and placed again each time Content Canvas draws the model again: a fold after the write draws the
   cut shape larger (NEW-G4-791.3-P1 as a 2 x 2 grid opened cut: the square grew 16 px each way and its edge ran 2 px into the chip) */
var MODEL_PARTS = ['cell', 'part', 'piece', 'edge', 'ghost', 'flap-face', 'tint', 'dot'];   // the dots on the outline too: a written fraction stands clear under them (B243, G4 Q203)
function modelBox(L) { var sc = scope(L.el); if (!sc) return null;
  var ns = [].slice.call(sc.querySelectorAll(MODEL_PARTS.map(function (k) { return '[data-cc-part="' + k + '"]'; }).join(','))).filter(function (n) {
    if (L.box.contains(n) || (L.tapBox && L.tapBox.contains(n))) return false; var r = n.getBoundingClientRect(); return r.width || r.height; });
  var u = ns.length ? L.union(ns) : null; if (!u) return null;
  var sw = Math.max.apply(0, ns.map(function (n) { return parseFloat(getComputedStyle(n).strokeWidth) || 0; }));   // the edge's stroke stands half outside its box
  return { x: u.x - sw / 2, y: u.y - sw / 2, w: u.w + sw, h: u.h + sw }; }
var EQ_GAP = 12;
/* the words on a part (Content Canvas's piece-name, part_words: "Meena") and what Content Canvas writes inside that part after (count's
   number, a judged tap's ✓ or ×) stand apart, stacked about the part's middle, the name on top (AI proposed, KIT.128; STEP.30, SEE.17:
   no text over text; G4 Q647: count's "1" and the tick after the right tap were drawn on the middle of "Meena"). Each pass starts from
   where Content Canvas put them (data-cc08-y0), so it can run on every redraw; a text that leaves lets the name go back */
var STACK_GAP = 4;
function textBox(n) { var r = n.getBoundingClientRect(); return r.width && r.height ? r : null; }
/* what the whole is, as Content Canvas's fraction samples draw it (its material: pizza, chocolate, paper, card), on a fraction drawing
   of one whole: its own pattern (cc-mat-N in the drawing's defs; card is a plain fill, --cc-sample-card) named on the drawing, for the
   CSS above to lay on the parts not coloured (Content Canvas paints them plain once groups give them colours, fraction tone over
   facing; CBSE-Q-1182204's pizza, NEW-G4-798.3-R6's chocolate). Any other texture is not a Content Canvas material: drawn plain */
/* every material Content Canvas draws for a fraction (its samples: the foods, paper, card), read from Content Canvas, not listed here: a
   cut chikki bar lost its look and became plain squares, since only pizza, chocolate, paper and card were listed (NEW-G4-795.3-R1, 13 Dec
   2026: a cut whole keeps its material) */
var ART0 = ['pizza', 'chocolate', 'paper', 'card'];
function arts() { try { var l = root.WidgetCC && root.WidgetCC.samples('fraction', 'material'); if (l && l.length) return l; } catch (e) { } return ART0; }
function artFace(L) {
  var ART = arts();
  [].forEach.call(L.el.querySelectorAll('svg.cc-figure'), function (s) {
    var lab = s.getAttribute('aria-label') || '';
    if (L.box.contains(s) || !/^fraction;/.test(lab)) return; var m = /material: "([a-z]+)"/.exec(lab), k = m && ART.indexOf(m[1]) >= 0 ? m[1] : null;
    var pats = k && k !== 'card' ? s.querySelectorAll('defs pattern[id^="cc-mat-"]') : [];
    if (!k || (k !== 'card' && pats.length !== 1)) { if (s.hasAttribute('data-cc08-art')) s.removeAttribute('data-cc08-art'); return; }
    var url = k === 'card' ? 'var(--cc-sample-card)' : 'url(#' + pats[0].id + ')';
    if (s.getAttribute('data-cc08-art') !== k) s.setAttribute('data-cc08-art', k);
    if (s.style.getPropertyValue('--cc08-art') !== url) { s.style.setProperty('--cc08-art', url); s.style.setProperty('--cc08-art-edge', k === 'card' ? 'var(--cc-sample-card-edge)' : k === 'chocolate' ? 'var(--cc-sample-chocolate-line)' : 'var(--cc-sample-line)'); }   // a cut line is Content Canvas's sample line (3:1), not the food's own edge (11 Dec 2026, G4 Q854)
  });
}
function unstack(L) {
  var sc = scope(L.el); if (!sc) return;
  // a cut shape's names (piece-name) and a circle's or a bar's (its label text: G4 Q647's way g9, "Ravi" on a roti's sector under the count)
  var names = [].slice.call(sc.querySelectorAll('[data-cc-part="piece-name"], text[data-cc-part="label"]')).filter(function (n) { return (n.textContent || '').trim() && !L.box.contains(n); }); if (!names.length) return;
  // piece_edges (CBFDW08 v55): a counted piece's words stand as a tag outside the grid (cornerNames), never in a square with a count
  // and any grid's names (gridNames, CBFDW08 v58), with or without piece_edges: a name never shares a square with a count, in any form
  if (L.pieceEdges || L.gridNames) { var cn = cornerNames(L, names); names = names.filter(function (n) { return cn.indexOf(n) < 0; }); }
  var y0 = function (n) { if (!n.hasAttribute('data-cc08-y0')) n.setAttribute('data-cc08-y0', n.getAttribute('y') || '0'); return +n.getAttribute('data-cc08-y0'); };
  var x0 = function (n) { if (!n.hasAttribute('data-cc08-x0')) n.setAttribute('data-cc08-x0', n.getAttribute('x') || '0'); return +n.getAttribute('data-cc08-x0'); };
  var home = function (n) { var v = y0(n), u = x0(n); if (+n.getAttribute('y') !== v) n.setAttribute('y', v); if (+n.getAttribute('x') !== u) n.setAttribute('x', u); };
  var meets = function (a, r) { return Math.min(a.right, r.right) - Math.max(a.left, r.left) > 0.5 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 0.5; };
  var sectors = [].slice.call(sc.querySelectorAll('path[data-cc-part="cell"]')).filter(function (n) { return !L.box.contains(n) && !n.closest('.cc08-ai-tapparts,[data-cc-zoom]'); });
  var inside = [].slice.call(sc.querySelectorAll('text.cc-count-num-in, text.cc-mark-glyph')).filter(function (n) { return !L.box.contains(n); });
  names.concat(inside).forEach(home);
  names.forEach(function (nm) {
    var a = textBox(nm); if (!a) return;
    var on = inside.filter(function (n) { var r = textBox(n); return r && Math.min(a.right, r.right) - Math.max(a.left, r.left) > 0.5 && Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top) > 0.5; });
    if (!on.length) return;
    /* a slice of a circle is narrow across and long along its middle: the name goes out towards the rim and the number in towards the
       centre, along the slice's middle, until they stand apart (a slice is too narrow to stack them: G4 Q647's way g9, "Ravi" over 2) */
    if (sectors.length && nm.getAttribute('data-cc-part') === 'label') {   // a circle's slices (a cut shape's parts are paths too, its names piece-name)
      var rs = sectors.map(textBox).filter(Boolean), cx = (Math.min.apply(0, rs.map(function (r) { return r.left; })) + Math.max.apply(0, rs.map(function (r) { return r.right; }))) / 2,
        cyc = (Math.min.apply(0, rs.map(function (r) { return r.top; })) + Math.max.apply(0, rs.map(function (r) { return r.bottom; }))) / 2;
      var dx = a.left + a.width / 2 - cx, dy0 = a.top + a.height / 2 - cyc, d = Math.sqrt(dx * dx + dy0 * dy0) || 1, ux = dx / d, uy = dy0 / d;
      /* the steps are the drawing's own units, so a board drawn larger (the tap step's zoom, about 2.5 times in today's player) moves them
         as far as it did at the kit's size: screen px steps stopped short there, "Ravi" on the count's 1 by 9 px (D10, G2) */
      var put = function (n, t) { n.setAttribute('x', Math.round((x0(n) + ux * t) * 10) / 10); n.setAttribute('y', Math.round((y0(n) + uy * t) * 10) / 10); };
      for (var t = 1; t <= 120; t++) { put(nm, t * 0.3); on.forEach(function (n) { put(n, -t * 0.2); });
        var na = textBox(nm); if (!on.some(function (n) { var r = textBox(n); return r && na && meets(na, r); })) break; }
      inside = inside.filter(function (n) { return on.indexOf(n) < 0; });
      return;
    }
    on.sort(function (x, y) { return y0(x) - y0(y); });
    var list = [nm].concat(on), bx = list.map(textBox), H = bx.reduce(function (t, r) { return t + r.height; }, 0) + STACK_GAP * pageK(L.el) * (list.length - 1);
    var cy = a.top + a.height / 2, top = cy - H / 2, svg = nm.ownerSVGElement, M = svg && svg.getScreenCTM(), k = M && M.d ? M.d : 1;   // screen px per unit
    list.forEach(function (n, i) { var r = bx[i], want = top + r.height / 2, dy = want - (r.top + r.height / 2); n.setAttribute('y', Math.round((y0(n) + dy / k) * 10) / 10); top += r.height + STACK_GAP * pageK(L.el); });
    inside = inside.filter(function (n) { return on.indexOf(n) < 0; });
  });
}
function placeEq(L) {
  var es = (L.eqs || []).filter(function (x) { return x.e.isConnected; }); if (!es.length) return; var m = modelBox(L) || L.whole(); if (!m) return;
  var top = Math.ceil(m.y + m.h + EQ_GAP) + 'px', at = es.map(function (x) { var pw = x.parts ? L.union(L.parts('cell', x.parts)) : null;
    return { x: x, cx: pw ? pw.x + pw.w / 2 : m.x + m.w / 2, w: x.e.offsetWidth }; }).sort(function (a, b) { return a.cx - b.cx; });
  // each under the middle of its parts; two that would meet are moved apart about their middle, a gap between (no text over text)
  var lefts = at.map(function (q) { return q.cx - q.w / 2; });
  for (var i = 1; i < at.length; i++) { var over = lefts[i - 1] + at[i - 1].w + EQ_GAP - lefts[i]; if (over > 0) { lefts[i - 1] -= over / 2; lefts[i] += over / 2; } }
  at.forEach(function (q, i) { var e = q.x.e, left = Math.round(Math.max(0, lefts[i])) + 'px'; if (e.style.left !== left) e.style.left = left; if (e.style.top !== top) e.style.top = top; });
  beside(L, es, m);
}
/* a row of option pictures stands under the whole: a single fraction written is not put between those pictures and under the middle, it is
   written beside the whole, level with the parts it names (B098, G4 Q171: the 1/2 stood between cut pictures B and C). No room beside: it
   stays under */
function beside(L, es, m) {
  if (es.length !== 1) return;
  var under = [].some.call(L.el.querySelectorAll('.cc08b-pic-cc'), function (f) { var r = L.rect(f); return r.w && r.y > m.y + m.h - 2; }); if (!under) return;
  var e = es[0].e, pw = es[0].parts ? L.union(L.parts('cell', es[0].parts)) : null, W = L.rect(L.el).w;
  var x = m.x + m.w + EQ_GAP * 2; if (x + e.offsetWidth > W - 2) x = m.x - e.offsetWidth - EQ_GAP * 2; if (x < 2) return;
  var left = Math.round(x) + 'px', top = Math.round((pw ? pw.y + pw.h / 2 : m.y + m.h / 2) - e.offsetHeight / 2) + 'px';
  if (e.style.left !== left) e.style.left = left; if (e.style.top !== top) e.style.top = top;
}
/* a line across the whole at a fraction of its width (a bar: upright; a circle: through the centre, turned by `turn` degrees) */
function line(L, round, w, at, turn) {
  var ln = document.createElementNS(L.NS, 'line'), cx = w.x + w.w / 2, cy = w.y + w.h / 2;
  if (round) { var r = Math.max(w.w, w.h) / 2 + 6, t = ((turn != null ? turn : 90) * Math.PI) / 180; ln.setAttribute('x1', cx + r * Math.cos(t)); ln.setAttribute('y1', cy - r * Math.sin(t)); ln.setAttribute('x2', cx - r * Math.cos(t)); ln.setAttribute('y2', cy + r * Math.sin(t)); }
  else { var x = w.x + w.w * at; ln.setAttribute('x1', x); ln.setAttribute('y1', w.y - 6); ln.setAttribute('x2', x); ln.setAttribute('y2', w.y + w.h + 6); }
  ln.setAttribute('stroke-width', 4); ln.setAttribute('stroke-linecap', 'round'); L.svg.appendChild(ln); return ln;
}
function endOf(ln) { var y1 = +ln.getAttribute('y1'), y2 = +ln.getAttribute('y2'); return y1 <= y2 ? [+ln.getAttribute('x1'), y1] : [+ln.getAttribute('x2'), y2]; }

/* ---- the own outline, its named lines and parts cut again (ai_proposed, 4 Dec 2026: G4 Q17's star, Q86's circle in unequal strips, Q120's
   half and two quarters). Content Canvas's figure · cut-shape draws and plays them (its traced outline, lines, cutAt, foldOver, shadePiece,
   tint, as the router gives it for visual-model:shape-with-cuts); what it lacked is Books' (ask:books-outline): the outline itself, from a
   library; names on its lines; a fold's verdict on the line with the part that sticks out; a tap on a line as an answer; a part cut again;
   and one part laid on another with what is left over. Coordinates are Content Canvas's own 440 x 280 frame. */
var NS2 = 'http://www.w3.org/2000/svg', uid = 0;
function ring(n, f) { var out = []; for (var i = 0; i < n; i++) out.push(f(i, n)); return out; }
var R2 = function (v) { return Math.round(v * 10) / 10; };
var OUTLINES = {
  // a five-pointed star, point up
  star: function () { return ring(10, function (i) { var a = (-90 + 36 * i) * Math.PI / 180, r = i % 2 ? 44 : 110; return [R2(220 + r * Math.cos(a)), R2(140 + r * Math.sin(a))]; }); },
  // a heart, its point down
  heart: function () { return ring(48, function (i, n) { var t = 2 * Math.PI * i / n, x = 16 * Math.pow(Math.sin(t), 3), y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); return [R2(220 + 6.2 * x), R2(128 - 6.2 * y)]; }); },
  // a leaf, lying along: two arcs from tip to tip
  leaf: function () { var top = ring(16, function (i, n) { var u = i / n; return [R2(110 + 220 * u), R2(140 - 62 * Math.sin(Math.PI * u))]; }), bot = ring(16, function (i, n) { var u = 1 - i / n; return [R2(110 + 220 * u), R2(140 + 62 * Math.sin(Math.PI * u))]; }); return top.concat(bot); },
  // a house: a square under a roof
  house: function () { return [[140, 250], [140, 130], [220, 46], [300, 130], [300, 250]]; },
  // a kite, long below
  kite: function () { return [[220, 30], [300, 110], [220, 250], [140, 110]]; }
};
// the outlines Content Canvas draws itself (cut-shape's own), as their vertices, for the parts cut again and the lines named on them
var OWN = { rectangle: [[70, 62], [370, 62], [370, 202], [70, 202]], square: [[150, 62], [290, 62], [290, 202], [150, 202]] };
OWN.strip = OWN.rectangle;
var DIAGRID = 'corner to corner', DIAGONALS = ['down', 'up', 'alternate up', 'alternate down'];
/* a rectangle at a given aspect (aspect "w:h", or a number w / h; AI proposed, KIT.128, 7 Dec 2026; G4 Q37's square of the book, 4 dots
   wide and 5 tall): in Content Canvas's frame, centred where its own rectangle stands (220, 132), at most 300 wide and 200 tall */
function aspectRect(a) {
  var m = /^\s*([\d.]+)\s*[:/x\u00d7]\s*([\d.]+)\s*$/.exec(String(a)), r = m ? +m[1] / +m[2] : +a;
  if (!(r > 0.1 && r < 10)) throw new Error('not yet: aspect ' + JSON.stringify(a) + ': give it as width:height, such as "4:5"');
  var w = Math.min(300, 200 * r), h = w / r, x = R2(220 - w / 2), y = R2(132 - h / 2);
  return [[x, y], [R2(x + w), y], [R2(x + w), R2(y + h)], [x, R2(y + h)]];
}
// a polygon whose sides never turn inward (its turns all one way): a part way line cuts such an outline's parts as half-planes do
function convex(V) { var sg = 0; for (var i = 0, n = V.length; i < n; i++) { var a = V[i], b = V[(i + 1) % n], c = V[(i + 2) % n], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  if (Math.abs(z) < 1e-6) continue; if (!sg) sg = z > 0 ? 1 : -1; else if ((z > 0 ? 1 : -1) !== sg) return false; } return true; }
/* a segment [x1, y1, x2, y2] cut down to the part of it inside a convex outline V (Cyrus-Beck); null when none of it is inside. A
   given cut drawn edge to edge, never past the outline (AI proposed, KIT.128, 7 Dec 2026) */
/* the part of a polygon (any, its sides may turn inward) inside a convex one (Sutherland-Hodgman); [] when none */
function clipConvex(S, C) {
  var ar = 0; for (var i = 0; i < C.length; i++) { var u = C[i], v = C[(i + 1) % C.length]; ar += u[0] * v[1] - u[1] * v[0]; }
  var o = ar > 0 ? 1 : -1, out = S.slice();
  for (var j = 0; j < C.length && out.length; j++) { var a = C[j], c = C[(j + 1) % C.length], inn = function (q) { return o * ((c[0] - a[0]) * (q[1] - a[1]) - (c[1] - a[1]) * (q[0] - a[0])) >= -1e-9; };
    var cut = function (p, q) { var dx = c[0] - a[0], dy = c[1] - a[1], ex = q[0] - p[0], ey = q[1] - p[1], den = ex * dy - ey * dx; if (Math.abs(den) < 1e-12) return p.slice();
      var t = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / den; return [p[0] + t * ex, p[1] + t * ey]; };
    var src = out; out = [];
    for (var k = 0; k < src.length; k++) { var P0 = src[k], P1 = src[(k + 1) % src.length], i0 = inn(P0), i1 = inn(P1);
      if (i0) out.push(P0); if (i0 !== i1) out.push(cut(P0, P1)); } }
  var r = []; out.forEach(function (q) { q = [R2(q[0]), R2(q[1])]; var l = r[r.length - 1]; if (!l || Math.abs(l[0] - q[0]) > 0.01 || Math.abs(l[1] - q[1]) > 0.01) r.push(q); });
  if (r.length > 1 && Math.abs(r[0][0] - r[r.length - 1][0]) < 0.01 && Math.abs(r[0][1] - r[r.length - 1][1]) < 0.01) r.pop();
  return r;
}
function polyArea(V) { var a = 0; for (var i = 0; i < V.length; i++) { var p = V[i], q = V[(i + 1) % V.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a / 2); }
function clipSeg(l, V) {
  if (!convex(V)) { var b = boxOf(V); V = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]; }
  var ar = 0; for (var i = 0; i < V.length; i++) { var u = V[i], v = V[(i + 1) % V.length]; ar += u[0] * v[1] - u[1] * v[0]; }
  var o = ar > 0 ? 1 : -1, dx = l[2] - l[0], dy = l[3] - l[1], t0 = 0, t1 = 1;
  for (var j = 0; j < V.length; j++) { var a = V[j], c = V[(j + 1) % V.length], nx = -o * (c[1] - a[1]), ny = o * (c[0] - a[0]);   // inward normal
    var num = nx * (l[0] - a[0]) + ny * (l[1] - a[1]), den = nx * dx + ny * dy;
    if (Math.abs(den) < 1e-9) { if (num < 0) return null; continue; }
    var t = -num / den; if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); if (t0 > t1) return null; }
  return [R2(l[0] + t0 * dx), R2(l[1] + t0 * dy), R2(l[0] + t1 * dx), R2(l[1] + t1 * dy)];
}
/* shape_parts squares joined into pieces (CBFDW08 v50): each piece's outline is the edges of its cells no other cell of it shares, walked
   round; a piece in two bits, or with a hole, is refused */
function joinCells(C, pieces, at, no) {
  if (!Array.isArray(pieces) || pieces.length < 2 || pieces.length > 12) no('squares pieces: 2 to 12 pieces, each a list of cells');
  var seen = {}, key = function (q) { return q[0] + ',' + q[1]; };
  C.forEach(function (q) { if (q[0] % 1 || q[1] % 1) no('squares pieces: whole cells only (no half-square cells)'); });
  return pieces.map(function (pc, k) {
    if (!Array.isArray(pc) || !pc.length) no('squares pieces: piece ' + k + ' holds no cell');
    var edges = {};
    pc.forEach(function (i) { var q = C[i]; if (!q) no('squares pieces: no cell ' + JSON.stringify(i)); if (seen[i]) no('squares pieces: cell ' + i + ' is in two pieces'); seen[i] = true;
      var x = q[0], y = q[1], sides = [[[x, y], [x + 1, y]], [[x + 1, y], [x + 1, y + 1]], [[x + 1, y + 1], [x, y + 1]], [[x, y + 1], [x, y]]];
      sides.forEach(function (sd) { var back = key(sd[1]) + '>' + key(sd[0]); if (edges[back]) delete edges[back]; else edges[key(sd[0]) + '>' + key(sd[1])] = sd; }); });
    var list = Object.keys(edges).map(function (k2) { return edges[k2]; }), from = {};
    list.forEach(function (sd) { var k3 = key(sd[0]); if (from[k3]) no('squares pieces: piece ' + k + ' touches itself at a corner only'); from[k3] = sd; });
    var loop = [list[0][0]], cur = list[0], n = 0;
    while (n++ <= list.length) { var nx = from[key(cur[1])]; if (!nx) no('squares pieces: piece ' + k + ' is not one outline'); if (nx === list[0]) break; loop.push(nx[0]); cur = nx; }
    if (loop.length !== list.length) no('squares pieces: piece ' + k + ' is in two bits or has a hole');
    var pts = loop.filter(function (q, i) { var a = loop[(i + loop.length - 1) % loop.length], b = loop[(i + 1) % loop.length]; return (q[0] - a[0]) * (b[1] - q[1]) !== (q[1] - a[1]) * (b[0] - q[0]); });   // corners only
    return pts.map(at);
  }).concat(C.some(function (_, i) { return !seen[i]; }) ? no('squares pieces: every cell is in a piece (' + C.map(function (_, i) { return i; }).filter(function (i) { return !seen[i]; }).join(', ') + ' are in none)') : []);
}
/* shape_parts moved, apart and gone (CBFDW08 v50): the pieces set off their places (Content Canvas's offsets), and the pieces eaten */
function placeParts(sp, faces, out, no) {
  var n = faces.length, b = boxOf([].concat.apply([], faces)), W = b[2] - b[0], H = b[3] - b[1], off = faces.map(function () { return [0, 0]; }), any = false;
  var mid = function (F) { var x = 0, y = 0; F.forEach(function (q) { x += q[0]; y += q[1]; }); return [x / F.length, y / F.length]; };
  if (sp.apart != null) { var ap = +sp.apart; if (!(ap > 0 && ap <= 0.5)) no('apart ' + JSON.stringify(sp.apart) + ': more than 0, up to 0.5 of the whole');
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, d = ap * Math.max(W, H);
    faces.forEach(function (F, i) { var m = mid(F), dx = m[0] - cx, dy = m[1] - cy, r = Math.hypot(dx, dy); if (r > 0.5) { off[i] = [R2(dx / r * d), R2(dy / r * d)]; any = true; } }); }
  if (sp.moved != null) { if (typeof sp.moved !== 'object' || Array.isArray(sp.moved)) no('moved: {piece: [dx, dy]}');
    Object.keys(sp.moved).forEach(function (k) { var i = +k, m = sp.moved[k];
      if (!(i >= 0 && i < n && i % 1 === 0)) no('moved: no piece ' + k + ' (0 to ' + (n - 1) + ')');
      if (!Array.isArray(m) || m.length !== 2 || !m.every(function (x) { return typeof x === 'number' && x >= -1 && x <= 1; })) no('moved ' + k + ': [dx, dy], each -1 to 1 of the whole\'s larger side');
      var M = Math.max(W, H); off[i] = [R2(off[i][0] + m[0] * M), R2(off[i][1] + m[1] * M)]; any = true; }); }
  if (sp.gone != null) { if (!Array.isArray(sp.gone) || !sp.gone.length || sp.gone.length >= n) no('gone: a list of the pieces eaten, at least one piece left');
    sp.gone.forEach(function (i) { if (!(i >= 0 && i < n && i % 1 === 0)) no('gone: no piece ' + JSON.stringify(i)); if (sp.moved && sp.moved[i] != null) no('gone: piece ' + i + ' is eaten, it cannot be moved too'); });
    out.gone = sp.gone.map(Number); }
  if (any) out.offsets = off;
}
function boxOf(V) { var xs = V.map(function (q) { return q[0]; }), ys = V.map(function (q) { return q[1]; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; }
function inPoly(V, x, y) { var w = false; for (var i = 0, n = V.length; i < n; i++) { var a = V[i], b = V[(i + 1) % n]; if ((a[1] > y) !== (b[1] > y) && x < a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])) w = !w; } return w; }
// a point inside the outline, more than 2 units from its edge (an end of a line drawn part way)
function inside(V, x, y) { if (!inPoly(V, x, y)) return false; for (var i = 0, n = V.length; i < n; i++) { var a = V[i], b = V[(i + 1) % n], ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / L2)); if (Math.hypot(a[0] + t * ex - x, a[1] + t * ey - y) <= 2) return false; } return true; }
// a convex part split along a line into its two sides (each clipped to its half-plane); a side with no area is left out
function halve(F, l) {
  var dx = l[2] - l[0], dy = l[3] - l[1], side = function (q) { return (q[0] - l[0]) * dy - (q[1] - l[1]) * dx; };
  var area = function (r) { var s = 0; for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - a[1] * b[0]; } return Math.abs(s / 2); };
  return [1, -1].map(function (sg) { var out = []; for (var i = 0, n = F.length; i < n; i++) { var a = F[i], b = F[(i + 1) % n], sa = side(a) * sg, sb = side(b) * sg;
    if (sa >= 0) out.push(a); if ((sa >= 0) !== (sb >= 0)) { var t = sa / (sa - sb); out.push([R2(a[0] + t * (b[0] - a[0])), R2(a[1] + t * (b[1] - a[1]))]); } } return out; })
    .filter(function (r) { return r.length >= 3 && area(r) > 1; });
}
function libOf(p) { var o = p.outline; if (Array.isArray(o)) return o; if (Array.isArray(p.vertices)) return p.vertices; return o && OUTLINES[o] ? OUTLINES[o]() : null; }
var AI = {
  outlines: Object.keys(OUTLINES),
  /* the question needs this layer: its own outline (shape own outline, outline from the library or its vertices), lines named on a whole,
     a single whole cut at given places (cut_at) or a round that cuts only some parts again (stages with a {cut, into} round) */
  shaped: function (p) {
    if (p && Array.isArray(p.row) && p.row.length) return true;   // a row of shapes, each in its own outline with its own cut (5 Dec 2026)
    if (!p || p.wholes === 'side by side') return false;
    return !!((p.shape === 'own outline' && (p.outline || p.vertices)) || (Array.isArray(p.fold_lines) && p.fold_lines.length) || (Array.isArray(p.cut_at) && p.cut_at.length) || AI.recutRounds(p) || AI.grid(p) || AI.isDiagrid(p) || (p.zigzag && typeof p.zigzag === 'object') || (p.shape_parts && typeof p.shape_parts === 'object'));
  },
  /* a whole in upright strips, each cut by a zigzag (stepped) cut into 2 pieces (ai_proposed, KIT.128, 6 Dec 2026; G4 Q79, Maths Mela G4
     p.78, Let Us Do 1, the first square: 3 strips, each cut from its top right corner in, down and out to its bottom left corner, into 2
     equal pieces facing different ways, each its partner turned half round). zigzag: {strips: 1 to 6, path: [[x, y], …] in one strip's own
     box (0 its left or top, 1 its right or bottom), from its top edge (y 0) to its bottom edge (y 1), going down or along, never up, every
     point but the ends inside the strip}; the path when not given is the book's: [[1, 0], [0.5, 0.2], [0.5, 0.8], [0, 1]]. The pieces in a
     stated order: strip by strip from the left, in each strip the piece left of the cut (it holds the strip's left side) first, then the
     piece right of it; so piece 2k is strip k's left piece, 2k + 1 its right. Gives the faces (Content Canvas's outline 'pieces', in that
     order: it keeps the order of faces given), each piece's share ([1, 2 x strips] when every piece is the same size, else null), the
     pieces' areas */
  zigzag: function (p) {
    var z = p && p.zigzag; if (!z || typeof z !== 'object') return null;
    var V = OWN[p.shape] ? AI.vertices(p) : null; if (!V) throw new Error('not yet: a zigzag cut on a ' + p.shape + ': the layer cuts strips by a zigzag on a rectangle, square or strip');
    var n = z.strips == null ? 1 : +z.strips, path = z.path == null ? [[1, 0], [0.5, 0.2], [0.5, 0.8], [0, 1]] : z.path;
    if (!(n >= 1 && n <= 6 && Math.round(n) === n)) throw new Error('not yet: zigzag strips ' + JSON.stringify(z.strips) + ': 1 to 6 upright strips');
    var num = function (q) { return Array.isArray(q) && q.length === 2 && q.every(function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 && x <= 1; }); };
    if (!Array.isArray(path) || path.length < 2 || !path.every(num)) throw new Error('not yet: zigzag path ' + JSON.stringify(z.path) + ': 2 or more points [x, y], each 0 to 1 of a strip\u2019s box');
    if (path[0][1] !== 0 || path[path.length - 1][1] !== 1) throw new Error('not yet: zigzag path: it runs from the strip\u2019s top edge (y 0) to its bottom edge (y 1)');
    if (path.some(function (q, i) { return i && q[1] < path[i - 1][1]; })) throw new Error('not yet: zigzag path: it goes down or along, never up');
    if (path.slice(1, -1).some(function (q) { return !(q[0] > 0 && q[0] < 1); })) throw new Error('not yet: zigzag path: every point but its ends stands inside the strip (x between 0 and 1)');
    var b = boxOf(V), w = (b[2] - b[0]) / n, h = b[3] - b[1];
    var ring = function (r) { var o = []; r.forEach(function (q) { var l = o[o.length - 1]; if (!l || Math.abs(l[0] - q[0]) > 0.05 || Math.abs(l[1] - q[1]) > 0.05) o.push(q); });
      while (o.length > 1 && Math.abs(o[0][0] - o[o.length - 1][0]) <= 0.05 && Math.abs(o[0][1] - o[o.length - 1][1]) <= 0.05) o.pop(); return o; };
    var area = function (r) { var s = 0; for (var i = 0; i < r.length; i++) { var a = r[i], c = r[(i + 1) % r.length]; s += a[0] * c[1] - c[0] * a[1]; } return Math.abs(s / 2); };
    var faces = [], areas = [];
    for (var k = 0; k < n; k++) { var at = function (q) { return [R2(b[0] + (k + q[0]) * w), R2(b[1] + q[1] * h)]; }, P = path.map(at);
      var left = ring([at([0, 0])].concat(P, [at([0, 1])])), right = ring([at([1, 0]), at([1, 1])].concat(P.slice().reverse()));
      [left, right].forEach(function (F) { if (F.length < 3 || area(F) <= 1) throw new Error('not yet: zigzag path: it leaves a piece with no area (it runs along the strip\u2019s side)'); faces.push(F); areas.push(R2(area(F))); }); }
    var big = Math.max.apply(0, areas), same = areas.every(function (a) { return Math.abs(a - big) <= 0.02 * big; });
    return { faces: faces, areas: areas, strips: n, path: path, shares: same ? faces.map(function () { return [1, faces.length]; }) : null };
  },
  /* a whole Content Canvas cannot draw, given as its pieces (shape_parts; ai_proposed, KIT.128, 13 Dec 2026, Admin's ruling 13: hexagon,
     octagon, pentagon, oval, kite of 8 triangles, cross or joined squares, trapezium in triangles, ring of parts; Design reviews later).
     shape own outline with shape_parts {kind, …}; the pieces go to Content Canvas's figure · cut-shape as they are (outline pieces, faces),
     as the zigzag's do, so they take a tap, a colour, a count and a write like any part, and each one's share is 1 over the pieces when
     they are the same size (measured on their outlines). kind:
       polygon    a regular shape of `sides` 3 to 8, its first corner at the top (turn: degrees clockwise); cut `centre to corners`
                  (sides parts, the default), `centre to corners and middles` (2 x sides) or `halves` (the line from the top corner through the
                  centre), or `centre to middles` (sides parts, one round each corner: a triangle in 3 kites, CBFDW08 v54); the parts from
                  the centre numbered clockwise from the top corner, the halves left first
       kite       a kite stood on its point, as tall as it is wide x 1.25 (both diagonals cross at their middles, so its parts from the
                  centre are equal); cut `centre to corners` (4) or `centre to corners and middles` (8, the default)
       oval       an oval lying along (wide:tall 1.6), in `parts` 2 to 12 from the centre, equal (each the same share of the oval), clockwise
                  from the top; 2 parts are its halves by an upright line
       ring       a ring (its hole `hole` 0.3 to 0.7 of its width, 0.5 the default) in `parts` 2 to 12 equal pieces, clockwise from the top
       triangles  a whole of small equal triangles in `rows` 1 to 6, its top side `top` small sides long (0: a triangle; 2 with 2 rows: the
                  trapezium of 12), each row's triangles pointing up and down in turn; numbered row by row from the top, left to right
       squares    joined squares of the same size: `cells` [[x, y], …], x across and y down in squares (halves allowed: [0.5, 1] sets a
                  square half a square along), 2 to 30 cells, none overlapping; numbered row by row from the top, left to right
       circle     a circle in `parts` 2 to 12 equal pieces from the centre, clockwise from the top; 2 parts are its halves by an upright line
                  (CBFDW08 v50, 14 Dec 2026)
       strip      a strip lying along, `long` 2 to 12 times as long as it is tall (6 the default), cut across into `parts` 2 to 12 equal
                  pieces, numbered left to right (CBFDW08 v50)
     More (CBFDW08 v50, AI proposed, KIT.128, 14 Dec 2026; Admin's ruling 13: the gap369 Part A questions):
       right_angle  triangles with top 0 only: `left` or `right`, the whole a right-angled triangle (its square corner at that bottom
                  corner, its two short sides the same length), the small triangles laid in it as in the equal one (rows of 1, 3, 5 …);
                  each still a 1 over n share (the book's triangle tiled into 9, three shaded)
       pieces     squares only: the cells joined into pieces, [[cell, …], …], each cell (its place in `cells`, from 0) in exactly one piece,
                  each piece one outline with no hole (the dot-grid square cut into a stair piece, a plus piece and the rest); whole cells
                  only; the pieces numbered in the order given, each its share when they measure the same, else none (not equal)
       moved      {piece: [dx, dy]}: that piece set off from its place by dx across and dy down, each in the whole's larger side (-1 to 1):
                  a piece lifted out of the row and laid below it; Content Canvas's offsets, so it is still that piece (tap, colour)
       apart      0 to 0.5: every piece pulled out from the whole's centre by that much of the whole's larger side (pieces set apart with
                  their cut edges facing); Content Canvas's offsets too
       gone       [piece, …]: pieces eaten or taken away: each stands as a gap (no fill, a dashed outline in the muted ink) that takes no
                  tap, and the whole's edge leaves it out; its share still counts in the whole (half a cake left: the half left is 1/2)
     Frame: Content Canvas's 440 x 280, centred where its own shapes stand (220, 132), at most 300 wide and 200 tall */
  shapeParts: function (p) {
    var sp = p && p.shape_parts; if (!sp || typeof sp !== 'object') return null;
    var no = function (s) { throw new Error('not yet: shape_parts ' + s); };
    if (p.shape !== 'own outline') no('on a ' + p.shape + ': give shape "own outline" with it (shape_parts draws the whole itself)');
    var CX = 220, CY = 132, faces, kind = String(sp.kind || ''), whole = function (v, lo, hi, d) { var x = v == null ? d : +v; return Math.round(x) === x && x >= lo && x <= hi ? x : NaN; };
    var deg = function (a) { return a * Math.PI / 180; }, at = function (r, a, ry) { return [R2(CX + r * Math.cos(a)), R2(CY + (ry || r) * Math.sin(a))]; };
    var mid = function (a, b) { return [R2((a[0] + b[0]) / 2), R2((a[1] + b[1]) / 2)]; };
    // a convex outline cut from a centre to its corners (and the middles of its sides), clockwise from its first corner
    var radial = function (V, c, cut) {
      var cuts = ['centre to corners', 'centre to corners and middles', 'centre to middles', 'halves'], out = [];
      if (cuts.indexOf(cut) < 0) no('cut ' + JSON.stringify(cut) + ' (' + cuts.join(', ') + ')');
      if (cut === 'halves') { var n = V.length, far = n % 2 ? mid(V[(n - 1) / 2], V[(n + 1) / 2]) : V[n / 2], two = halve(V, [V[0][0], V[0][1], far[0], far[1]]);
        var cx = function (F) { return F.reduce(function (s, q) { return s + q[0]; }, 0) / F.length; }; return two.sort(function (F, G) { return cx(F) - cx(G); }); }
      // centre to middles (CBFDW08 v54, AI proposed, KIT.128, 15 Dec 2026; the book's triangle in 3 equal pieces, BOOK-Q-43972-ch04-61-3-2):
      // one piece round each corner, from the middle of the side before it to the middle of the side after (a triangle: 3 kites)
      if (cut === 'centre to middles') { V.forEach(function (a, k) { var pv = V[(k + V.length - 1) % V.length], nx = V[(k + 1) % V.length]; out.push([c, mid(pv, a), a, mid(a, nx)]); }); return out; }
      V.forEach(function (a, k) { var b = V[(k + 1) % V.length]; if (cut === 'centre to corners') out.push([c, a, b]); else { var m = mid(a, b); out.push([c, a, m], [c, m, b]); } });
      return out;
    };
    if (kind === 'polygon') {
      var n = whole(sp.sides, 3, 8, NaN); if (isNaN(n)) no('polygon sides ' + JSON.stringify(sp.sides) + ': 3 to 8');
      var t0 = -90 + (+sp.turn || 0), r = 100, V = ring(n, function (i) { return at(r, deg(t0 + 360 * i / n)); });
      faces = radial(V, [CX, CY], sp.cut == null ? 'centre to corners' : String(sp.cut));
    } else if (kind === 'kite') {
      var Vk = [[CX, CY - 100], [CX + 80, CY], [CX, CY + 100], [CX - 80, CY]], ck = sp.cut == null ? 'centre to corners and middles' : String(sp.cut);
      if (ck === 'halves') no('kite cut halves: centre to corners (4) or centre to corners and middles (8)');
      faces = radial(Vk, [CX, CY], ck);
    } else if (kind === 'oval' || kind === 'ring' || kind === 'circle') {
      var np = whole(sp.parts, 2, 12, NaN); if (isNaN(np)) no(kind + ' parts ' + JSON.stringify(sp.parts) + ': 2 to 12');
      var oval = kind === 'oval' || kind === 'circle', rx = kind === 'oval' ? 150 : 100, ry = kind === 'oval' ? 94 : 100, hole = sp.hole == null ? 0.5 : +sp.hole, seg = Math.max(6, Math.ceil(72 / np));
      if (!oval && !(hole >= 0.3 && hole <= 0.7)) no('ring hole ' + JSON.stringify(sp.hole) + ': 0.3 to 0.7 of its width');
      faces = [];
      for (var k = 0; k < np; k++) { var a0 = deg(-90 + 360 * k / np), a1 = deg(-90 + 360 * (k + 1) / np), arc = [];
        for (var j = 0; j <= seg; j++) arc.push(at(rx, a0 + (a1 - a0) * j / seg, ry));
        if (oval) faces.push([[CX, CY]].concat(arc));
        else { var inner = []; for (var j2 = seg; j2 >= 0; j2--) inner.push(at(rx * hole, a0 + (a1 - a0) * j2 / seg)); faces.push(arc.concat(inner)); } }
    } else if (kind === 'strip') {
      var ns = whole(sp.parts, 2, 12, NaN), lg = sp.long == null ? 6 : +sp.long; if (isNaN(ns)) no('strip parts ' + JSON.stringify(sp.parts) + ': 2 to 12');
      if (!(lg >= 2 && lg <= 12)) no('strip long ' + JSON.stringify(sp.long) + ': 2 to 12 times as long as it is tall');
      var sw = Math.min(360, 60 * lg), sh0 = sw / lg, sx = CX - sw / 2, sy = CY - sh0 / 2; faces = [];
      for (var q0 = 0; q0 < ns; q0++) { var xa = R2(sx + sw * q0 / ns), xb = R2(sx + sw * (q0 + 1) / ns); faces.push([[xa, R2(sy)], [xb, R2(sy)], [xb, R2(sy + sh0)], [xa, R2(sy + sh0)]]); }
    } else if (kind === 'triangles') {
      var R = whole(sp.rows, 1, 6, NaN), T = whole(sp.top, 0, 6, 0); if (isNaN(R)) no('triangles rows ' + JSON.stringify(sp.rows) + ': 1 to 6'); if (isNaN(T)) no('triangles top ' + JSON.stringify(sp.top) + ': 0 to 6');
      var h3 = Math.sqrt(3) / 2, s = Math.min(300 / (T + R), 200 / (R * h3)), y0 = CY - R * s * h3 / 2; faces = [];
      for (var i = 0; i < R; i++) { var a = T + i, yt = R2(y0 + i * s * h3), yb = R2(y0 + (i + 1) * s * h3), xT = CX - a * s / 2, xB = xT - s / 2;
        for (var u = 0; u <= a; u++) { faces.push([[R2(xB + u * s), yb], [R2(xT + u * s), yt], [R2(xB + (u + 1) * s), yb]]);   // pointing up
          if (u < a) faces.push([[R2(xT + u * s), yt], [R2(xT + (u + 1) * s), yt], [R2(xB + (u + 1) * s), yb]]); } }        // pointing down
      if (sp.right_angle != null) {   // the same tiling laid in a right-angled triangle (an affine map: equal pieces stay equal)
        var ra = String(sp.right_angle); if (['left', 'right'].indexOf(ra) < 0) no('triangles right_angle ' + JSON.stringify(sp.right_angle) + ': left or right');
        if (T !== 0) no('triangles right_angle with top ' + T + ': a right-angled triangle has top 0');
        var hA = R * s * h3, yA = y0, yBt = y0 + hA, xL = CX - R * s / 2, xR = CX + R * s / 2, leg = Math.min(200, 300), L0 = CX - leg / 2, T0 = CY - leg / 2;
        // the equal triangle's apex (CX, yA), base left (xL, yBt), base right (xR, yBt) go to the right triangle's corners
        var A2 = ra === 'left' ? [L0, T0] : [L0 + leg, T0], B2 = [L0, T0 + leg], C2 = [L0 + leg, T0 + leg];
        var map = function (q) { var v = (yBt - q[1]) / hA, w = (q[0] - xL - v * (CX - xL)) / (xR - xL), u2 = 1 - v - w;   // barycentric: apex v, right w, left u2
          return [R2(v * A2[0] + w * C2[0] + u2 * B2[0]), R2(v * A2[1] + w * C2[1] + u2 * B2[1])]; };
        faces = faces.map(function (F) { return F.map(map); });
      }
    } else if (kind === 'squares') {
      var C = sp.cells; if (!Array.isArray(C) || C.length < 2 || C.length > 30 || !C.every(function (q) { return Array.isArray(q) && q.length === 2 && q.every(function (x) { return typeof x === 'number' && isFinite(x) && x >= 0 && x <= 20; }); }))
        no('squares cells ' + JSON.stringify(sp.cells) + ': 2 to 30 squares, each [x, y] (across, down) in squares from 0 to 20');
      C.forEach(function (q, i) { C.forEach(function (w, j) { if (j > i && Math.abs(q[0] - w[0]) < 1 - 1e-6 && Math.abs(q[1] - w[1]) < 1 - 1e-6) no('squares: cells ' + JSON.stringify(q) + ' and ' + JSON.stringify(w) + ' overlap'); }); });
      var xs = C.map(function (q) { return q[0]; }), ys = C.map(function (q) { return q[1]; }), x0 = Math.min.apply(0, xs), yq = Math.min.apply(0, ys), wc = Math.max.apply(0, xs) + 1 - x0, hc = Math.max.apply(0, ys) + 1 - yq;
      var e = Math.min(300 / wc, 200 / hc, 64), ox = CX - wc * e / 2, oy = CY - hc * e / 2;
      if (sp.pieces != null) faces = joinCells(C, sp.pieces, function (q) { return [R2(ox + (q[0] - x0) * e), R2(oy + (q[1] - yq) * e)]; }, no);
      else faces = C.slice().sort(function (q, w) { return q[1] !== w[1] ? q[1] - w[1] : q[0] - w[0]; }).map(function (q) { var x = ox + (q[0] - x0) * e, y = oy + (q[1] - yq) * e; return [[x, y], [x + e, y], [x + e, y + e], [x, y + e]].map(function (v) { return v.map(R2); }); });
    } else no('kind ' + JSON.stringify(sp.kind) + ' (polygon, kite, oval, ring, circle, strip, triangles, squares)');
    if (sp.right_angle != null && kind !== 'triangles') no('right_angle on ' + kind + ': triangles only');
    if (sp.pieces != null && kind !== 'squares') no('pieces on ' + kind + ': squares only (cells joined into pieces)');
    var area = function (F) { var s2 = 0; for (var i2 = 0; i2 < F.length; i2++) { var a2 = F[i2], c2 = F[(i2 + 1) % F.length]; s2 += a2[0] * c2[1] - c2[0] * a2[1]; } return Math.abs(s2 / 2); };
    var areas = faces.map(function (F) { return R2(area(F)); }), big = Math.max.apply(0, areas), same = areas.every(function (a3) { return Math.abs(a3 - big) <= 0.02 * big; });
    var out = { faces: faces, areas: areas, kind: kind, shares: same ? faces.map(function () { return [1, faces.length]; }) : null, offsets: null, gone: [] };
    placeParts(sp, faces, out, no);
    return out;
  },
  // a grid on one whole (cut_pattern rows × columns grid; G4 Q647's square cake in 2 x 2): Content Canvas's router refuses it, so the layer
  // gives the whole its upright and level cuts as a cut shape (ai_proposed, KIT.128, 5 Dec 2026); a rectangle, square or strip
  grid: function (p) { return !!p && p.cut_pattern === 'rows \u00d7 columns grid' && +p.rows >= 1 && +p.cols >= 1 && +p.rows * +p.cols >= 2 && !!OWN[p.shape]; },
  /* a grid whose every square is cut corner to corner into two triangles (cut_pattern "corner to corner" with rows and cols, as Design's widget names it,
     every grid cell cut corner to corner, rows x cols x 2 parts, at most 20 cells; G4 Q58's big square of 3 x 3 squares in 18 triangles; ai_proposed, KIT.128, 6 Dec 2026). Content Canvas refuses
     corner to corner on a grid (route:refuse-shape-cuts), so the layer gives its cut shape the triangles as they are (outline pieces), as
     it gives the parts cut again: every triangle the same size, so each has its share (1 over 2 x rows x cols) and write, count, take and
     tap play on them. The parts are numbered square by square, row by row from the top left, and in each square the triangle on its top
     edge first: the square in row r, column c (from 0) holds parts 2(r x cols + c) and 2(r x cols + c) + 1.
     diagonal: down (each square from its top-left corner down to its bottom-right), up (from its bottom-left corner up to its top-right),
     alternate up / alternate down (the top-left square's way first, then each square's neighbours the other way, so the slanting lines
     join into longer lines across the whole, as on dotted paper). The cuts as rounds drawn together: the upright cuts, the level cuts,
     then the corner-to-corner cuts (each run of them that joins into one line drawn as that line) */
  isDiagrid: function (p) { return !!p && p.cut_pattern === DIAGRID && +p.rows >= 1 && +p.cols >= 1 && +p.rows * +p.cols <= 20 && !!OWN[p.shape]; },
  diagrid: function (p) {
    if (!AI.isDiagrid(p)) throw new Error('not yet: a grid cut corner to corner is 1 to 20 squares (rows x cols) on a rectangle, square or strip');
    var dg = p.diagonal == null ? 'down' : String(p.diagonal); if (DIAGONALS.indexOf(dg) < 0) throw new Error('not yet: diagonal ' + JSON.stringify(p.diagonal) + ' (' + DIAGONALS.join(', ') + ')');
    var V = OWN[p.shape], b = boxOf(V), R = +p.rows, C = +p.cols, X = function (c) { return R2(b[0] + (b[2] - b[0]) * c / C); }, Y = function (r) { return R2(b[1] + (b[3] - b[1]) * r / R); };
    var faces = [], diag = [], n = 2 * R * C;
    for (var r = 0; r < R; r++) for (var c = 0; c < C; c++) {
      var tl = [X(c), Y(r)], tr = [X(c + 1), Y(r)], br = [X(c + 1), Y(r + 1)], bl = [X(c), Y(r + 1)];
      var up = dg === 'up' || (dg === 'alternate up' && (r + c) % 2 === 0) || (dg === 'alternate down' && (r + c) % 2 === 1);
      if (up) { faces.push([tl, tr, bl], [tr, br, bl]); diag.push([bl[0], bl[1], tr[0], tr[1]]); }   // the top triangle is the top-left one
      else { faces.push([tl, tr, br], [tl, br, bl]); diag.push([tl[0], tl[1], br[0], br[1]]); }      // the top triangle is the top-right one
    }
    // the corner-to-corner cuts that meet end to end on one slant are one cut across the whole (a long slanting line), drawn as one
    var same = function (a, q) { return Math.abs(a[0] - q[0]) < 0.2 && Math.abs(a[1] - q[1]) < 0.2; }, slope = function (s) { return (s[3] - s[1]) / ((s[2] - s[0]) || 1e-9); };
    for (var joined = true; joined;) { joined = false;
      for (var i = 0; i < diag.length && !joined; i++) for (var j = 0; j < diag.length && !joined; j++) { if (i === j || Math.abs(slope(diag[i]) - slope(diag[j])) > 1e-6) continue;
        if (same([diag[i][2], diag[i][3]], [diag[j][0], diag[j][1]])) { diag[i] = [diag[i][0], diag[i][1], diag[j][2], diag[j][3]]; diag.splice(j, 1); joined = true; } } }
    var upr = [], lev = [], sh = [];
    for (var a = 1; a < C; a++) upr.push([X(a), b[1], X(a), b[3]]);
    for (var e = 1; e < R; e++) lev.push([b[0], Y(e), b[2], Y(e)]);
    for (var k = 0; k < n; k++) sh.push([1, n]);
    return { faces: faces, shares: sh, segs: upr.concat(lev, diag), rounds: [upr, lev, diag].filter(function (x) { return x.length; }), rows: R, cols: C, diagonal: dg };
  },
  recutRounds: function (p) { return Array.isArray(p.stages) && p.stages.length > 1 && p.stages.some(function (x) { return x && typeof x === 'object'; }); },
  // the need's whole: an outline Books gives is traced (Content Canvas routes it as a shape with cuts); else the question's own shape
  whole: function (p) { return Array.isArray(p.row) && p.row.length ? 'rectangle' : p.shape === 'own outline' ? 'traced' : p.shape || 'rectangle'; },
  vertices: function (p) {
    // a whole given as its pieces (shape_parts): the box round its pieces, for what reads the whole's outline (its lines, its covers)
    if (p.shape === 'own outline' && p.shape_parts && typeof p.shape_parts === 'object') { var sb = boxOf([].concat.apply([], AI.shapeParts(p).faces)); return [[sb[0], sb[1]], [sb[2], sb[1]], [sb[2], sb[3]], [sb[0], sb[3]]]; }
    if (p.shape === 'own outline') { var v = libOf(p); if (!v) throw new Error('not yet: cc: ask:books-outline: the outline ' + JSON.stringify(p.outline) + ' is not in the library (' + Object.keys(OUTLINES).join(', ') + ') and no vertices are given'); return v; }
    return OWN[p.shape] ? (p.aspect != null && p.aspect !== '' ? aspectRect(p.aspect) : OWN[p.shape]) : null;
  },
  /* the lines named on the whole (fold_lines: [{name, way: upright | level, at: 0..1 of the outline's box}, or {name, through: [x1, y1, x2, y2] as
     fractions of the box}]), each [x1, y1, x2, y2] in Content Canvas's frame, the end its letter stands at first (the top, or the left) */
  lines: function (p) {
    var V = AI.vertices(p), L = p.fold_lines || []; if (!L.length) return { lines: [], names: [] };
    if (!V) throw new Error('not yet: lines named on a ' + p.shape + ': the layer names lines on an outline it has the vertices of (own outline, rectangle, square, strip)');
    var b = boxOf(V), w = b[2] - b[0], h = b[3] - b[1], ext = 16, names = toNames(p, L.length);
    var lines = L.map(function (l, k) {
      l = typeof l === 'object' && l ? l : { way: 'upright', at: +l };
      if (Array.isArray(l.through)) { var t = l.through, q = [b[0] + t[0] * w, b[1] + t[1] * h, b[0] + t[2] * w, b[1] + t[3] * h].map(R2);
        // a line drawn part way (an end inside the outline, KIT.128, 5 Dec 2026): its end on the outline first, where its letter stands
        if (inside(V, q[0], q[1]) && !inside(V, q[2], q[3])) q = [q[2], q[3], q[0], q[1]];
        return q; }
      var at = l.at != null ? +l.at : 0.5;
      if (l.way === 'level') { var y = R2(b[1] + at * h); return [R2(b[0] - ext), y, R2(b[2] + ext), y]; }
      var x = R2(b[0] + at * w); return [x, R2(b[1] - ext), x, R2(b[3] + ext)];
    });
    return { lines: lines, names: names };
  },
  // a line named by the move's on: its letter (P), or its index (0, or cut0 / line0)
  lineIndex: function (p, on) {
    var n = (p.fold_lines || []).length, names = toNames(p, n), s = on == null ? '' : String(on), k = names.indexOf(s);
    if (k < 0 && /^(cut|line)?\d+$/.test(s)) k = +s.replace(/\D/g, '');
    if (!(k >= 0 && k < n)) throw new Error('not yet: no line ' + JSON.stringify(on) + ' on the whole (its lines: ' + names.join(', ') + ')');
    return k;
  },
  /* which named lines make halves: folded over the line, one side covers the other (Content Canvas's own test, measured the same way: the
     points inside one side and not the other's image, over the points inside either, under 3 percent) */
  covers: function (p, given) {
    var V = AI.vertices(p), ls = given || AI.lines(p).lines; if (!V) return [];   // given: other lines on the outline (its given cuts)
    var part = given ? [] : AI.partial(p, ls);   // a line drawn part way cuts one part only: folded over, it makes no halves
    var bb = boxOf(V), N = 72;
    return ls.map(function (l, k) {
      var dx = l[2] - l[0], dy = l[3] - l[1], d2 = dx * dx + dy * dy || 1, img = function (x, y) { var t = ((x - l[0]) * dx + (y - l[1]) * dy) / d2, fx = l[0] + t * dx, fy = l[1] + t * dy; return [2 * fx - x, 2 * fy - y]; };
      var tot = 0, bad = 0;
      for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = bb[0] + (i + 0.5) * (bb[2] - bb[0]) / N, y = bb[1] + (j + 0.5) * (bb[3] - bb[1]) / N, q = img(x, y), a = inPoly(V, x, y), c = inPoly(V, q[0], q[1]); if (a || c) { tot++; if (a !== c) bad++; } }
      return tot && bad / tot < 0.03 && part.indexOf(k) < 0 ? k : -1;
    }).filter(function (k) { return k >= 0; });
  },
  /* the named lines drawn only part way (KIT.128, 5 Dec 2026; a `through` line with an end inside the outline, more than 2 units from its
     edge): their indexes */
  partial: function (p, ls) {
    var V = AI.vertices(p), FL = p.fold_lines || []; if (!V) return [];
    return (ls || []).map(function (l, k) { var f = FL[k]; return f && typeof f === 'object' && Array.isArray(f.through) && (inside(V, l[0], l[1]) || inside(V, l[2], l[3])) ? k : -1; }).filter(function (k) { return k >= 0; });
  },
  /* a whole cut by its named lines where some run only part way (ai_proposed, KIT.128, 5 Dec 2026): Content Canvas cuts along a line right
     across the shape, so the layer gives it the parts as they are (its outline 'pieces', faces): the outline split by every full line,
     then the part each partial line lies in split along it; Content Canvas keeps the full lines (it folds over them), the partial ones
     are the layer's, drawn only between their ends. The parts in reading order (top to bottom, left to right), as Content Canvas numbers
     its pieces. Null when no line is partial */
  partCut: function (p, ls) {
    var part = AI.partial(p, ls); if (!part.length) return null;
    var V0 = AI.vertices(p);   // a rectangle, square or strip (at its aspect), or an own outline that is convex (its vertices, or the library's kite)
    if (!V0 || !convex(V0)) throw new Error('not yet: a line drawn part way on a ' + p.shape + ': the layer cuts part way on a rectangle, square or strip, or an own outline whose sides never turn inward (a star or a heart does)');
    if (p.join_dots) throw new Error('not yet: dots to join on a line drawn part way: the dots stand where a line meets the outline');
    var faces = [V0.slice()];
    ls.forEach(function (l, k) { if (part.indexOf(k) >= 0) return; var nx = []; faces.forEach(function (F) { var two = halve(F, l); [].push.apply(nx, two.length === 2 ? two : [F]); }); faces = nx; });
    part.forEach(function (k) { var l = ls[k], mx = (l[0] + l[2]) / 2, my = (l[1] + l[3]) / 2, fi = -1;
      faces.forEach(function (F, i) { if (fi < 0 && inPoly(F, mx, my)) fi = i; });
      if (fi < 0) throw new Error('not yet: the line drawn part way (' + toNames(p, ls.length)[k] + ') lies in no part of the whole');
      var two = halve(faces[fi], l); if (two.length === 2) faces.splice.apply(faces, [fi, 1].concat(two)); });
    var mid = function (F) { return F.reduce(function (o, q) { return [o[0] + q[0] / F.length, o[1] + q[1] / F.length]; }, [0, 0]); };
    faces.sort(function (F, G) { var a = mid(F), b = mid(G); return Math.abs(a[1] - b[1]) > 8 ? a[1] - b[1] : a[0] - b[0]; });
    return { faces: faces, partial: part, full: ls.filter(function (_, k) { return part.indexOf(k) < 0; }) };
  },
  /* an own outline whose sides turn inward, cut right across by its named lines (CBFDW08 v53, AI proposed, KIT.128, 14 Dec 2026; G4 ex29:
     three squares one above another with the middle one set right (2-a, NEW-G4-796.1-Z50-2), a plus of 5 squares (4-a), steps of 9
     (5-d), a hexagon with its sides curved in (5-f), a cross of 11 (5-g)): the halving of a convex part cannot cut it, so the lines cut
     the outline's box into convex cells and each cell keeps the outline's part inside it. The parts in reading order; Content Canvas is
     given them as they are (outline pieces). Null for a convex outline, no lines, or a line drawn part way */
  concaveCut: function (p, ls) {
    if (p.shape !== 'own outline' || !ls || !ls.length) return null;
    /* only a whole that opens cut or shaded along the question's own lines (G4 ex29): an outline that opens whole keeps the folds it always had (a star's lines fold; G4 Q17) */
    if (!(p.opens_as === 'cut' || p.opens_as === 'shaded') || p.cut_pattern !== 'the question\u2019s own lines') return null;
    var V = AI.vertices(p); if (!V || convex(V)) return null;
    if (AI.partial(p, ls).length) throw new Error('not yet: a line drawn part way on an outline whose sides turn inward: give each line from edge to edge');
    var b = boxOf(V), cells = [[[b[0] - 20, b[1] - 20], [b[2] + 20, b[1] - 20], [b[2] + 20, b[3] + 20], [b[0] - 20, b[3] + 20]]];
    ls.forEach(function (l) { var nx = []; cells.forEach(function (F) { var two = halve(F, l); [].push.apply(nx, two.length === 2 ? two : [F]); }); cells = nx; });
    var tot = polyArea(V), faces = cells.map(function (c) { return clipConvex(V, c); }).filter(function (F) { return F.length >= 3 && polyArea(F) > tot * 0.004; });
    var sum = faces.reduce(function (o, F) { return o + polyArea(F); }, 0);
    if (Math.abs(sum - tot) > tot * 0.01 || faces.length < 2 || faces.length > 16) throw new Error('not yet: the lines on this outline whose sides turn inward make ' + faces.length + ' parts the layer cannot draw');
    var mid = function (F) { return F.reduce(function (o, q) { return [o[0] + q[0] / F.length, o[1] + q[1] / F.length]; }, [0, 0]); };
    faces.sort(function (F, G) { var a = mid(F), c = mid(G); return Math.abs(a[1] - c[1]) > 8 ? a[1] - c[1] : a[0] - c[0]; });
    return { faces: faces };
  },
  /* the parts of a rectangle cut in rounds where a round may cut only some parts again (stages [2, {cut: [1], into: 2}]: a half, then the
     second half in two): each part a rectangle, numbered with its round's parts in place of the part they were cut from; the rounds
     cut upright, then level, in turn. Gives the faces (Content Canvas's outline 'pieces'), each part's share, and the cuts as lines */
  recut: function (p) {
    var V = OWN[p.shape]; if (!V) throw new Error('not yet: a round that cuts only some parts again, on a ' + p.shape + ': the layer cuts again on a rectangle, square or strip');
    var b = boxOf(V), parts = [{ r: b, share: [1, 1] }], segs = [], pairs = null, pairAxis = null;
    p.stages.forEach(function (st, k) {
      // a round that names no parts cuts every part (G4 Q535's path: {way: level, into: 2} across the 4 beds); before, it cut none
      var into = typeof st === 'number' ? st : +(st.into || 2), which = typeof st === 'number' || (st.cut == null && st.parts == null) ? null : [].concat(st.cut != null ? st.cut : st.parts).map(Number), level = st.way ? st.way === 'level' : k % 2 === 1, next = [];
      if (!(into >= 2 && into <= 6)) throw new Error('not yet: a round cuts a part into 2 to 6');
      var piece = function (pt, j) { var r = pt.r, q = level ? [r[0], r[1] + (r[3] - r[1]) * j / into, r[2], r[1] + (r[3] - r[1]) * (j + 1) / into] : [r[0] + (r[2] - r[0]) * j / into, r[1], r[0] + (r[2] - r[0]) * (j + 1) / into, r[3]];
        if (j) segs.push(level ? [r[0], q[1], r[2], q[1]] : [q[0], r[1], q[0], r[3]]); return { r: q.map(R2), share: [pt.share[0], pt.share[1] * into] }; };
      // a round that cuts every part numbers the new parts row by row (the beds above the path, then those below it), as a grid reads;
      // a round that cuts some parts numbers each one's pieces in place of the part they were cut from
      if (!which) { for (var j0 = 0; j0 < into; j0++) parts.forEach(function (pt) { next.push(piece(pt, j0)); }); }
      else parts.forEach(function (pt, i) { if (which.indexOf(i) < 0) { next.push(pt); return; } for (var j = 0; j < into; j++) next.push(piece(pt, j)); });
      // the last round halving its parts: each part's two halves, the second turned onto the first by a fold on the round (fold on r<k>)
      if (k === p.stages.length - 1 && into === 2) { pairs = []; var at0 = 0; if (!which) parts.forEach(function (_, i) { pairs.push([i, i + parts.length]); });
        else parts.forEach(function (_, i) { if (which.indexOf(i) < 0) { at0++; return; } pairs.push([at0, at0 + 1]); at0 += 2; }); pairAxis = level ? 'y' : 'x'; }
      if (which && which.some(function (i) { return i >= parts.length; })) throw new Error('not yet: round ' + (k + 1) + ' cuts part ' + which.join(', ') + ' of ' + parts.length);
      parts = next;
    });
    return { faces: parts.map(function (pt) { var r = pt.r; return [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]; }), shares: parts.map(function (pt) { return pt.share; }), segs: segs.map(function (s) { return s.map(R2); }) , pairs: pairs, pairAxis: pairAxis };
  },
  /* the given cuts as lines in Content Canvas's frame (ai_proposed, KIT.128): cut_at's level or upright cuts across the outline's box,
     each a little past it, or the cuts of the rounds (their segments); null where the whole has none or the layer has no outline */
  cutLines: function (p, P) {
    // the rounds: only a cut across the whole outline is a line to fold on (Content Canvas cuts its shape along every line it is given,
    // so a cut of one part only, given as a line, would cut the other parts too)
    if (P && P.recut) { var V0 = AI.vertices(Object.assign({}, p, { shape: p.shape === 'circle' ? 'rectangle' : p.shape })), b0 = V0 && boxOf(V0);
      return b0 ? P.recut.segs.filter(function (sg) { return (sg[0] === sg[2] && sg[1] <= b0[1] + 0.5 && sg[3] >= b0[3] - 0.5) || (sg[1] === sg[3] && sg[0] <= b0[0] + 0.5 && sg[2] >= b0[2] - 0.5); }).map(function (sg) { return sg.slice(); }) : null; }
    if (!Array.isArray(p.cut_at) || !p.cut_at.length) return null;
    var V = AI.vertices(p); if (!V) return null; var b = boxOf(V), w = b[2] - b[0], h = b[3] - b[1], ext = 16;
    return p.cut_at.map(Number).sort(function (x, y) { return x - y; }).map(function (t) {
      if (p.cut_way === 'upright') { var x = R2(b[0] + t * w); return [x, R2(b[1] - ext), x, R2(b[3] + ext)]; }
      var y = R2(b[1] + t * h); return [R2(b[0] - ext), y, R2(b[2] + ext), y]; });
  },
  /* the whole's parts as Content Canvas numbers them (its pieces, reading order: top to bottom, left to right), each a polygon in its frame
     (ai_proposed, KIT.128, 6 Dec 2026): a whole cut by named lines (part way or right across) on a rectangle, square or strip, cut at given
     places (cut_at), in a grid, or in rounds; null where the layer does not know the parts (a traced outline Content Canvas cuts itself) */
  faces: function (p) {
    var zz = AI.zigzag(p); if (zz) return zz.faces;   // a whole in strips cut by a zigzag: its pieces in their stated order
    var spf = AI.shapeParts(p); if (spf) return spf.faces;   // a whole given as its pieces (shape_parts): in their stated order
    var V = OWN[p.shape] ? AI.vertices(p) : null, R = function (q) { return q.map(R2); };
    var read = function (fs) { var mid = function (F) { return F.reduce(function (o, q) { return [o[0] + q[0] / F.length, o[1] + q[1] / F.length]; }, [0, 0]); };
      return fs.slice().sort(function (F, G) { var a = mid(F), b = mid(G); return Math.abs(a[1] - b[1]) > 8 ? a[1] - b[1] : a[0] - b[0]; }); };
    if (Array.isArray(p.fold_lines) && p.fold_lines.length) { if (!V && p.shape === 'own outline') { var Vo = AI.vertices(p); if (Vo && convex(Vo)) V = Vo; else if (Vo) { var kc = AI.concaveCut(p, AI.lines(p).lines); return kc ? kc.faces : null; } } if (!V || !convex(V)) return null; var ls = AI.lines(p).lines, pc = AI.partCut(p, ls); if (pc) return pc.faces;
      var fs = [V.slice()]; ls.forEach(function (l) { var nx = []; fs.forEach(function (F) { var two = halve(F, l); [].push.apply(nx, two.length === 2 ? two : [F]); }); fs = nx; }); return read(fs); }
    if (AI.recutRounds(p)) { if (!V && p.shape !== 'circle') return null; return AI.recut(Object.assign({}, p, { shape: V ? p.shape : 'rectangle' })).faces; }
    if (!V) return null; var b = boxOf(V), w = b[2] - b[0], h = b[3] - b[1], out = [];
    if (AI.grid(p)) { for (var j = 0; j < +p.rows; j++) for (var i = 0; i < +p.cols; i++) out.push(R([[b[0] + w * i / p.cols, b[1] + h * j / p.rows], [b[0] + w * (i + 1) / p.cols, b[1] + h * j / p.rows], [b[0] + w * (i + 1) / p.cols, b[1] + h * (j + 1) / p.rows], [b[0] + w * i / p.cols, b[1] + h * (j + 1) / p.rows]])); return out; }
    if (Array.isArray(p.cut_at) && p.cut_at.length) { var at = [0].concat(p.cut_at.map(Number).sort(function (x, y) { return x - y; }), [1]), up = p.cut_way === 'upright';
      for (var k = 0; k + 1 < at.length; k++) out.push(R(up ? [[b[0] + w * at[k], b[1]], [b[0] + w * at[k + 1], b[1]], [b[0] + w * at[k + 1], b[3]], [b[0] + w * at[k], b[3]]]
        : [[b[0], b[1] + h * at[k]], [b[2], b[1] + h * at[k]], [b[2], b[1] + h * at[k + 1]], [b[0], b[1] + h * at[k + 1]]])); return out; }
    return null;
  },
  /* a fold over a line drawn part way (ai_proposed, KIT.128, 6 Dec 2026; G4 Q37's three strips over a fourth: FRAME.18, a part folds over its
     cut onto the next): the two parts the line lies between, found by its geometry (the parts on either side of its middle); the smaller
     turns over the line onto the other, the later (reading order) onto the earlier when they are the same size. Covers: the part turned over
     laid on the other, sampled on the true outlines, under 3 percent apart */
  partFold: function (p, k) {
    var ls = AI.lines(p).lines, l = ls[k], fs = AI.faces(p); if (!l || !fs) return null;
    var dx = l[2] - l[0], dy = l[3] - l[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d, mx = (l[0] + l[2]) / 2, my = (l[1] + l[3]) / 2;
    var at = function (s) { for (var i = 0; i < fs.length; i++) if (inPoly(fs[i], mx + s * 3 * nx, my + s * 3 * ny)) return i; return -1; }, a = at(1), b = at(-1);
    if (a < 0 || b < 0 || a === b) return null;
    var ar = function (F) { var s = 0; for (var i = 0; i < F.length; i++) { var u = F[i], v = F[(i + 1) % F.length]; s += u[0] * v[1] - u[1] * v[0]; } return Math.abs(s / 2); };
    var A1 = ar(fs[a]), B1 = ar(fs[b]), same = Math.abs(A1 - B1) <= 0.02 * Math.max(A1, B1), mv = same ? Math.max(a, b) : A1 < B1 ? a : b, onto = mv === a ? b : a;
    var img = function (q) { var t = ((q[0] - l[0]) * dx + (q[1] - l[1]) * dy) / (d * d), fx = l[0] + t * dx, fy = l[1] + t * dy; return [R2(2 * fx - q[0]), R2(2 * fy - q[1])]; };
    var turned = fs[mv].map(img);
    return { line: l, move: mv, onto: onto, from: fs[mv], to: fs[onto], turned: turned, covers: overlapGap(turned, fs[onto]) < 0.03, sticks: outShare(turned, fs[onto]) > 0.01, leaves: outShare(fs[onto], turned) > 0.01 };
  },
  /* one part lifted, turned in place (turn: 90, -90 or 180 degrees; flip: turned over) and laid on another (ai_proposed, KIT.128, 6 Dec
     2026; G4 Q37: D, the strip along the bottom, turned a quarter and laid on C; FRAME.18: a part is turned and laid, never slid). Laid
     corner on corner: its left on the other's left and its bottom on the other's bottom, so a part that does not fit stands past it
     upward or to the right, never down onto the shape. Covers: measured on the true outlines (as layHadShape), under 4 percent apart */
  layTurn: function (p, on, onto, turn, flip) {
    var fs = AI.faces(p); if (!fs || !fs[on] || !fs[onto] || on === onto) return null;
    var F = fs[on], c = F.reduce(function (o, q) { return [o[0] + q[0] / F.length, o[1] + q[1] / F.length]; }, [0, 0]), t = (+turn || 0) * Math.PI / 180, fl = flip ? -1 : 1;
    var rot = F.map(function (q) { var x = (q[0] - c[0]) * fl, y = q[1] - c[1]; return [c[0] + x * Math.cos(t) - y * Math.sin(t), c[1] + x * Math.sin(t) + y * Math.cos(t)]; });
    var mb = boxOf(rot), tb = boxOf(fs[onto]), sh = [tb[0] - mb[0], tb[3] - mb[3]];
    var laid = rot.map(function (q) { return [R2(q[0] + sh[0]), R2(q[1] + sh[1])]; });
    return { from: F, to: fs[onto], centre: c.map(R2), shift: sh.map(R2), laid: laid, covers: overlapGap(laid, fs[onto]) < 0.04, sticks: outShare(laid, fs[onto]) > 0.01, leaves: outShare(fs[onto], laid) > 0.01 };
  },
  // a way already had, as lines in the whole's unit box (upright, level, diagonal, other diagonal, cross: both middle lines, diagonals)
  wayLines: function (name) { return ({ upright: [[0.5, 0, 0.5, 1]], level: [[0, 0.5, 1, 0.5]], diagonal: [[0, 0, 1, 1]], 'other diagonal': [[1, 0, 0, 1]],
    cross: [[0.5, 0, 0.5, 1], [0, 0.5, 1, 0.5]], diagonals: [[0, 0, 1, 1], [1, 0, 0, 1]] })[name] || null; },
  // the parts' share as a fraction over the smallest part's whole (two quarters: 2/4), or null when the parts are not all the same size
  shareOf: function (shares, list) { var ds = list.map(function (i) { return (shares[i] || [0, 0])[1]; }); if (!ds.length || ds.some(function (d) { return d !== ds[0]; })) return null; return list.length + '/' + ds[0]; }
};
/* two outlines laid on each other: the points inside one and not the other, over the points inside either (sampled over both boxes) */
/* the share of outline P1 that lies outside P2 (sampled over P1's box): what of a part laid sticks out past the other (P1 the part laid),
   or what of the other it leaves uncovered (P1 the other); a piece under 1 percent is not drawn (AI proposed, KIT.128, 7 Dec 2026: at the
   book's 4:5, D turned on C leaves C uncovered and sticks out nowhere, so nothing is drawn sticking out) */
function outShare(P1, P2) {
  var a = boxOf(P1), N = 96, tot = 0, out = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = a[0] + (i + 0.5) * (a[2] - a[0]) / N, y = a[1] + (j + 0.5) * (a[3] - a[1]) / N; if (inPoly(P1, x, y)) { tot++; if (!inPoly(P2, x, y)) out++; } }
  return tot ? out / tot : 0;
}
function overlapGap(P1, P2) {
  var a = boxOf(P1), b = boxOf(P2), x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), x1 = Math.max(a[2], b[2]), y1 = Math.max(a[3], b[3]), N = 96, tot = 0, bad = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = x0 + (i + 0.5) * (x1 - x0) / N, y = y0 + (j + 0.5) * (y1 - y0) / N, u = inPoly(P1, x, y), v = inPoly(P2, x, y); if (u || v) { tot++; if (u !== v) bad++; } }
  return tot ? bad / tot : 1;
}
function toNames(p, n) { var out = []; for (var k = 0; k < n; k++) { var l = (p.fold_lines || [])[k], nm = l && typeof l === 'object' && l.name ? l.name : (p.line_names || [])[k]; out.push(String(nm || 'ABCDEFGH'[k])); } return out; }

/* the overlay in Content Canvas's own frame: a point of the drawing (its 440 x 280 coordinates) where it stands on the board */
function ccSvg(L) { var el = L.el, m = el.querySelector('.cc-slot[data-instance="model"]'), sc = m || scope(el), e = sc && sc.querySelector('[data-cc-part="edge"]'); return e ? e.ownerSVGElement : null; }
/* the layer's drawing on the shape is anchored (KIT.128, gap 6): it is drawn in the frame Content Canvas's drawing stood in when the layer
   first drew on it (L.ref, a matrix from its 440 x 280 space to the board), inside a group (anc) whose transform carries that frame to the
   frame the drawing stands in now; Content Canvas frames its drawing again on a cut or a fold, and the dots, lines and letters go with it */
function ccNow(L, s) { var m = s.getScreenCTM(), R = L.el.getBoundingClientRect(), z = pageK(L.el); return m ? [m.a / z, m.b / z, m.c / z, m.d / z, (m.e - R.left) / z, (m.f - R.top) / z] : null; }
function mmul(A, B) { return [A[0] * B[0] + A[2] * B[1], A[1] * B[0] + A[3] * B[1], A[0] * B[2] + A[2] * B[3], A[1] * B[2] + A[3] * B[3], A[0] * B[4] + A[2] * B[5] + A[4], A[1] * B[4] + A[3] * B[5] + A[5]]; }
function minv(M) { var d = M[0] * M[3] - M[1] * M[2] || 1; return [M[3] / d, -M[1] / d, -M[2] / d, M[0] / d, (M[2] * M[5] - M[3] * M[4]) / d, (M[1] * M[4] - M[0] * M[5]) / d]; }
/* the board scaled or moved in its box after the layer drew (the player's picture fits Content Canvas's board to its box a frame after
   Content Canvas's own fit, cc-picture.js; a box that changes size): that is no reframe of the drawing, so what the layer drew is moved
   with the board but keeps the kit's size in page px (G4 Q203: the board grew 5.8 times after the dots were drawn, and the anchor drew
   them 70 px across). A point mark (a dot, a tap target, a line, a letter at its line's end) is placed again; a drawn shape (a path, a
   group: a part laid, a way had) is wrapped in the move, its own transform kept. A reframe of the drawing (a cut, a fold) is still
   the anchor's (above) */
var IDENT = [1, 0, 0, 1, 0, 0];
/* the board's own frame: its page px (Content Canvas's 924 x 519.75 board, scaled to its viewport) in the layer's px */
function boardFrame(L, s) { var bd = s.closest('.cc-board:not(.p2-canvas, .vm)'), w = bd && bd.offsetWidth; if (!w) return null; var B = bd.getBoundingClientRect(), R = L.el.getBoundingClientRect(), z = pageK(L.el), k = B.width / w / z;
  return k ? [k, 0, 0, k, (B.left - R.left) / z, (B.top - R.top) / z] : null; }
function rebase(L, T) {
  var map = function (x, y) { return [T[0] * x + T[2] * y + T[4], T[1] * x + T[3] * y + T[5]]; }, sc = Math.sqrt(Math.abs(T[0] * T[3] - T[1] * T[2])) || 1;
  var put = function (n, a, b) { var p = map(+n.getAttribute(a) || 0, +n.getAttribute(b) || 0); n.setAttribute(a, Math.round(p[0] * 100) / 100); n.setAttribute(b, Math.round(p[1] * 100) / 100); };
  var mstr0 = function (M) { return 'matrix(' + M.map(function (x) { return Math.round(x * 1e4) / 1e4; }).join(',') + ')'; };
  [L.anc, L.tapAnc && L.tapAnc.isConnected ? L.tapAnc : null].forEach(function (root) { if (!root) return;
    [].slice.call(root.children).forEach(function (n) { var t = n.tagName.toLowerCase();
      if (t === 'circle') put(n, 'cx', 'cy');
      else if (t === 'line') { put(n, 'x1', 'y1'); put(n, 'x2', 'y2'); }
      else if (t === 'text') { var fx = n.getAttribute('data-fx'); if (fx == null) put(n, 'x', 'y'); else {   // a letter: its line's end moves, the letter stays as far from it
        var f = [+fx, +n.getAttribute('data-fy')], q = map(f[0], f[1]), dx = (+n.getAttribute('x') || 0) - f[0], dy = (+n.getAttribute('y') || 0) - f[1];
        n.setAttribute('data-fx', q[0]); n.setAttribute('data-fy', q[1]); n.setAttribute('x', Math.round((q[0] + dx) * 100) / 100); n.setAttribute('y', Math.round((q[1] + dy) * 100) / 100); } }
      else if (t === 'defs' || t === 'clippath' || t === 'style' || t === 'title') return;
      else if (n.hasAttribute('data-cc08-rb')) { var M = n.getAttribute('data-cc08-rb').split(',').map(Number), M2 = mmul(T, M); n.setAttribute('data-cc08-rb', M2.join(',')); n.setAttribute('transform', mstr0(M2)); if (!n.firstChild) n.remove(); }
      else { var w = document.createElementNS(NS2, 'g'); w.setAttribute('data-cc08-rb', T.join(',')); w.setAttribute('transform', mstr0(T)); root.insertBefore(w, n); w.appendChild(n); }
    });
  });
  (L.named || []).forEach(function (nl) { nl.p1 = map(nl.p1[0], nl.p1[1]); nl.p2 = map(nl.p2[0], nl.p2[1]); });
  (L.had || []).forEach(function (h) { var a = map(h.box.x, h.box.y), b = map(h.box.x + h.box.w, h.box.y + h.box.h); h.box = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }; });
  return sc;
}
function syncAnchor(L) {
  var s = ccSvg(L); if (!s || !L.ref) return; var now = ccNow(L, s); if (!now || !now[0]) return;
  var B = boardFrame(L, s);
  if (B && L.refB) { var Tb = mmul(B, minv(L.refB)); if (Tb.some(function (x, i) { return Math.abs(x - IDENT[i]) > (i < 4 ? 1e-4 : 0.01); })) { rebase(L, Tb); L.ref = mmul(Tb, L.ref);
    // the ways had are laid out by the room the board leaves beside the whole: laid out again on the board as it stands now, unless a part was laid on one
    if (L.hadA && L.had && L.had.length && !L.hadLaid && !L.hadRe) { L.hadRe = true; Promise.resolve().then(function () { L.hadRe = false; if (L.el.isConnected && L.hadA && !L.hadLaid) PIECES.hadWay(L, L.hadA); }); } } }
  if (B) L.refB = B;
  var T = mmul(now, minv(L.ref)), v = 'matrix(' + T.map(function (x) { return Math.round(x * 1e4) / 1e4; }).join(',') + ')'; L.T = T;
  /* the view framed anew since the ways had were laid out (the frame planned arrives after the first draw): laid out again in the room it
     leaves now, or they shrink with the zoom (G4 Q203 reached by two misses: a 40 px copy beside a 230 px napkin) */
  if (L.hadT && L.had && L.had.length && !L.hadLaid && !L.hadRe && T.some(function (x, i) { return Math.abs(x - L.hadT[i]) > (i < 4 ? 0.02 : 2); })) { L.hadRe = true; Promise.resolve().then(function () { L.hadRe = false; if (L.el.isConnected && L.hadA && !L.hadLaid) PIECES.hadWay(L, L.hadA); }); }
  if (L.anc && L.anc.getAttribute('transform') !== v) L.anc.setAttribute('transform', v);
  if (L.tapAnc && L.tapAnc.isConnected) L.tapAnc.style.transform = v;
}
function ccPx(L) { var s = ccSvg(L); if (!s) return null; if (!L.ref) { var n = ccNow(L, s); if (!n || !n[0]) return null; L.ref = n; L.refB = boardFrame(L, s); } syncAnchor(L); var m = L.ref;
  return { m: m.slice(), at: function (x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; } }; }
function anc(L) { if (!L.anc || !L.anc.isConnected) { L.anc = document.createElementNS(NS2, 'g'); L.anc.setAttribute('class', 'cc08-ai-anchor'); L.svg.appendChild(L.anc); } ccPx(L); syncAnchor(L); return L.anc; }
// a box on the board now, in the anchored frame (the inverse of the anchor's transform: a scale and a shift)
function unanchor(L, r) { if (!r) return r; var T = L.T; if (!T) return r; var I = minv(T), p = function (x, y) { return [I[0] * x + I[2] * y + I[4], I[1] * x + I[3] * y + I[5]]; }, a = p(r.x, r.y), b = p(r.x + r.w, r.y + r.h);
  return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(b[0] - a[0]), h: Math.abs(b[1] - a[1]) }; }
function edgeBoxA(L) { var s = ccSvg(L), e = s && s.querySelector('[data-cc-part="edge"]'), P = ccPx(L); if (!e || !P) return null; anc(L);
  var b = e.getBBox(), p = P.at(b.x, b.y), q = P.at(b.x + b.width, b.y + b.height); return { x: Math.min(p[0], q[0]), y: Math.min(p[1], q[1]), w: Math.abs(q[0] - p[0]), h: Math.abs(q[1] - p[1]) }; }
function wholeA(L) { anc(L); return unanchor(L, L.whole()); }
function ccGroup(L) { var P = ccPx(L); if (!P) return null; var g = document.createElementNS(NS2, 'g'); g.setAttribute('transform', 'matrix(' + P.m.join(',') + ')'); anc(L).appendChild(g); return g; }
function node(tag, at, style) { var n = document.createElementNS(NS2, tag); Object.keys(at || {}).forEach(function (k) { n.setAttribute(k, at[k]); }); Object.assign(n.style, style || {}); return n; }
function handle(L) { var h = L.p && L.p.handles; return h ? h.model || h[Object.keys(h).filter(function (k) { return k.indexOf('__') !== 0; })[0]] : null; }
function ccLines(L) { var h = handle(L); return h ? (h.getConfig().values || {}).lines || [] : []; }
/* the part of one shape outside another: drawn clipped to everything but the other (even-odd, round a frame far larger than the board) */
var FAR = 'M-4000 -4000H4400V4400H-4000Z';
function outside(g, d, tf, notD, notTf) {
  // the far frame is moved with the shape left out (a fold, a glide) and stays far larger than the board, so only that shape is left out
  var id = 'cc08ai-clip-' + (++uid), cp = node('clipPath', { id: id }), cut = node('path', { d: FAR + ' ' + notD, 'clip-rule': 'evenodd' });
  if (notTf) cut.setAttribute('transform', notTf);
  cp.appendChild(cut); g.appendChild(cp);
  var out = node('path', { d: d, 'clip-path': 'url(#' + id + ')', 'class': 'cc08-ai-misfit' }, { opacity: 0 }); if (tf) out.setAttribute('transform', tf); g.appendChild(out); return out;
}
// the dots: where each named line meets the whole's side (its ends clamped to the outline's box), and which dots end which line; in
// Content Canvas's frame (the named lines' own coordinates there), as figure · cut-shape takes them (dots)
function dotPoints(L) {
  var s = ccSvg(L), edge = s && s.querySelector('[data-cc-part="edge"]'), ls = L.coords || L.allLines; if (!edge || !ls) return null;
  var bb = edge.getBBox(), x0 = bb.x, x1 = bb.x + bb.width, y0 = bb.y, y1 = bb.y + bb.height;
  var clamp = function (p) { return [R2(Math.max(x0, Math.min(x1, p[0]))), R2(Math.max(y0, Math.min(y1, p[1])))]; }, dots = [], ends = [];
  var dotAt = function (p) { for (var i = 0; i < dots.length; i++) if (Math.hypot(dots[i][0] - p[0], dots[i][1] - p[1]) < 4) return i; dots.push(p); return dots.length - 1; };
  (L.named || []).forEach(function (nl) { var l = ls[nl.k]; if (l) ends.push({ k: nl.k, a: dotAt(clamp([l[0], l[1]])), b: dotAt(clamp([l[2], l[3]])) }); });
  return { dots: dots, ends: ends };
}
/* the dots on the outline are Content Canvas's (figure · cut-shape dots, pickDot, dotsPicked; D9, 8 Dec 2026): given to the shape as its
   dots, each its own button. At rest they take no tap (a pickDot then is let go); on a tap step (tapDots) the first dot picked is lit
   (dotsPicked) and a second joins them: the two ends of a named line pick that line (cc:act pick, as a tap on the line), any other pair is
   a wrong pick. While a fold lies over the shape the dots are taken off it (a dot stays where the paper was: G4 Q171) */
function setDots(L, dots, picked) { var h = handle(L); if (!h || !h.update) return; L.ccDots = dots; try { h.update({ values: { dots: dots || [], dotsPicked: picked || [] } }); } catch (e) { }  markDots(L); }
// each Content Canvas dot names the lines it ends (data-lines), as the layer's own dots did, for a check that joins a line's two dots
function markDots(L) { var s = ccSvg(L); if (!s || !L.dotEnds) return; [].slice.call(s.querySelectorAll('[data-cc-part="dot"]')).forEach(function (n) { var i = +n.getAttribute('data-i');
  n.setAttribute('data-lines', L.dotEnds.filter(function (e) { return e.a === i || e.b === i; }).map(function (e) { return e.k; }).join(' ')); }); clearLetters(L, s); }
/* a line's letter stands clear of Content Canvas's dots (KIT.128, 8 Dec 2026; G4 Q203: the dots at the corners covered A and B): from its
   place 16 past the line's end it moves on along the line, 2 at a time, until its box stands at least 3 px clear of every dot drawn (the dot's
   tap target is Content Canvas's own and stays as it is) */
function clearLetters(L, s) {
  var ds = [].slice.call(s.querySelectorAll('[data-cc-part="dot"]')).map(function (n) { return n.getBoundingClientRect(); }).filter(function (r) { return r.width; }); if (!ds.length) return;
  var hit = function (r) { return ds.some(function (d) { return r.left < d.right + 3 && r.right > d.left - 3 && r.top < d.bottom + 3 && r.bottom > d.top - 3; }); };
  (L.named || []).forEach(function (nl) { var tx = nl.text; if (!tx || !tx.textContent || !tx.isConnected) return;
    if (nl.tx0 == null) { nl.tx0 = +tx.getAttribute('x'); nl.ty0 = +tx.getAttribute('y'); }
    var dx = nl.p1[0] - nl.p2[0], dy = nl.p1[1] - nl.p2[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    for (var k = 0; k <= 30; k++) { tx.setAttribute('x', R2(nl.tx0 + ux * 2 * k)); tx.setAttribute('y', R2(nl.ty0 + uy * 2 * k)); if (!hit(tx.getBoundingClientRect())) break; } });
}
function staticDots(L) { var D = dotPoints(L); if (!D) return; L.dotEnds = D.ends; setDots(L, D.dots, []); dotTaps(L); }
/* dot_letters (CBFDW08 v51): each letter beside the dot nearest its place, 18 units outward from the outline's middle, in the lines'
   letter look (cc08-ai-name); the dot's button is named by it. Two letters on one dot are refused */
function dotLetters(L, list) {
  var s = ccSvg(L), e = s && s.querySelector('[data-cc-part="edge"]'), P = ccPx(L), D = L.ccDots || []; if (!e || !P || !D.length) return;
  (L.dotLetterEls || []).forEach(function (t) { t.remove(); }); L.dotLetterEls = [];
  var bb = e.getBBox(), cx = bb.x + bb.width / 2, cy = bb.y + bb.height / 2, used = {};
  list.forEach(function (o) { var tx = bb.x + o.at[0] * bb.width, ty = bb.y + o.at[1] * bb.height, best = -1, bd = Infinity;
    D.forEach(function (q, i) { var d = Math.hypot(q[0] - tx, q[1] - ty); if (d < bd) { bd = d; best = i; } });
    if (best < 0) return; if (used[best]) throw new Error('not yet: dot_letters ' + used[best] + ' and ' + o.letter + ' fall on one dot'); used[best] = o.letter;
    var q = D[best], dx = q[0] - cx, dy = q[1] - cy, r = Math.hypot(dx, dy) || 1, at = P.at(q[0] + dx / r * 18, q[1] + dy / r * 18);
    var t = node('text', { x: at[0], y: at[1] + 7, 'text-anchor': 'middle', 'class': 'cc08-ai-name', 'data-cc08': 'dot-letter', 'data-dot': best }); t.textContent = o.letter;
    anc(L).appendChild(t); L.dotLetterEls.push(t);
    var b = s.querySelector('[data-cc-part="dot-hit"][data-i="' + best + '"]'); if (b) b.setAttribute('aria-label', 'Dot ' + o.letter); });
}
function dotTaps(L) {
  if (L.dotTap) return;
  L.dotTap = function (e) { var d = e.detail || {}; if (d.interaction !== 'pickDot' || !L.ccDots) return; e.stopPropagation(); if (!L.dotsLive) return;
    var i = +(d.args || {}).dot; if (L.dotDown && L.dotDown.i === i && Date.now() - L.dotDown.at < 1500) { L.dotDown = null; return; }   // the press took it already
    pick(i); };
  /* a press on a dot is taken as it lands (pointerdown): the board lets go of a wrong reply on the press and draws the shape again, so the
     dot pressed is gone before its click (the click is then let go, above); a key (Enter, Space) comes as Content Canvas's pickDot */
  L.dotPress = function (e) { if (!L.dotsLive || !L.ccDots || e.button > 0) return; var g = e.target && e.target.closest && e.target.closest('[data-cc-part="dot-hit"]'); if (!g) return;
    var i = +g.getAttribute('data-i'); if (!(i >= 0)) return; L.dotDown = { i: i, at: Date.now() }; pick(i); };
  var pick = function (i) {
    var a = L.firstDot;
    // several cuts asked for: a dot whose every cut is already made takes no more taps (G4 Q203: a used corner tapped again counted a miss)
    var ends = (L.dotEnds || []).filter(function (x) { return x.a === i || x.b === i; });
    if (L.need && ends.length && ends.every(function (x) { return (L.got || []).indexOf(x.k) >= 0; })) return;
    // the shape is drawn again a moment after the tap (a redraw at once would take the other dots from under a second tap in flight)
    if (a == null) { clearWrong(L); L.firstDot = i; setTimeout(function () { if (L.firstDot === i) { setDots(L, L.ccDots, [i]); paintDots(L); } }, 0); try { root.ContentCanvas.sfx.play('select'); } catch (x) { } return; }
    L.firstDot = null; setTimeout(function () { if (L.firstDot == null) setDots(L, L.ccDots, []); paintDots(L); }, 0); if (a === i) return;   // drawn again, the judged lines' dots keep their paint (B160)
    var hitl = (L.dotEnds || []).filter(function (x) { return (x.a === a && x.b === i) || (x.a === i && x.b === a); })[0], P = ccPx(L);
    // two dots that end no line: the line joined is drawn, and judged wrong as the pick is heard; it stays until the next try (KIT.64)
    pickLine(L, hitl ? hitl.k : -1, !hitl && P ? { p1: P.at(L.ccDots[a][0], L.ccDots[a][1]), p2: P.at(L.ccDots[i][0], L.ccDots[i][1]), dots: [a, i] } : null); };
  L.el.addEventListener('cc:act', L.dotTap, true); L.el.addEventListener('pointerdown', L.dotPress, true);
}
function dotsOn(L) { var D = dotPoints(L); if (!D) return; L.dotEnds = D.ends; L.firstDot = null; L.dotsLive = true; setDots(L, D.dots, []); dotTaps(L); }
// opened, the creases are every line the folds made through the layers: k folds leave 2^(k-1) lines through the middle, dashed
function creasesOn(L, k, fade) {
  if (!L.whole()) return;
  (L.creases || []).forEach(function (c) { c.remove(); }); L.creases = []; L.creaseK = k;
  for (var i = 0, nl = Math.pow(2, k - 1); i < nl; i++) { var c = node('line', { 'class': 'cc08-ai-crease' });
    if (L.el.querySelector('[data-cc-face]')) c.style.cssText = 'stroke:var(--cc-sample-line);opacity:1';   // a food or paper face stays pale in dark: its crease is Content Canvas's line for faces (3:1, G4 Q218)
    L.svg.appendChild(c); L.creases.push(c); if (fade) fadeIn(c, L.el); }
  placeCreases(L);
}
/* the creases through the sheet's middle as it stands now: placed again whenever the drawing or the board moves (G4 Q218, 10 Dec 2026: the
   cross stood off the sheet's middle, measured before the picture was fitted to its box) */
function placeCreases(L) {
  var nl = (L.creases || []).length; if (!nl || !L.creaseK || nl !== Math.pow(2, L.creaseK - 1)) return;
  var box = L.whole(); if (!box || !box.w) return; var cx = box.x + box.w / 2, cy = box.y + box.h / 2, r = Math.min(box.w, box.h) / 2;
  var pt = function (t) { var q = t * Math.PI / 180; return [R2(cx + r * Math.sin(q)), R2(cy - r * Math.cos(q))]; };
  L.creases.forEach(function (c, i) { var m = 90 + i * 180 / nl, p0 = pt(m), p1 = pt(m + 180); c.setAttribute('x1', p0[0]); c.setAttribute('y1', p0[1]); c.setAttribute('x2', p1[0]); c.setAttribute('y2', p1[1]); });
}
/* two parts side by side along an axis, folded over the cut between them (ai_proposed, KIT.128): the narrower part, as paper from the
   back (Content Canvas's surface and ink), turns over onto the wider (the later onto the earlier when the same); the same size, the cut
   is marked right; else the part of the wider it leaves uncovered is shown and the cut marked wrong; held, then opened again (unless
   open is false). The cut's mark stays */
/* a part turned over its cut onto the next part, as it is (ai_proposed, KIT.128, 6 Dec 2026; G4 Q86's circle in strips, G4 Q859's bars
   in 3 and 4 parts; FRAME.18): the part's own outline (a strip of a circle is no rectangle), in its own colour (its fill, or the tint laid
   over it), turns over the cut line onto the next part, the part itself staying where it is under it. The verdict is measured on the real
   shapes (points sampled over both: in one and not in the other, over in either, under 3 percent): the same size and shape, the cut is
   marked right; else what sticks out of the next part and what it leaves uncovered are shown and the cut marked wrong. Held, then
   turned back (unless open is false; one pair of several in turn is held a beat, --cc-beat, not --cc-hold). The cut's mark stays. a and b are Content Canvas's parts (path or rect) side by side along ax */
function mdec(m) { return [m.a, m.b, m.c, m.d, m.e, m.f]; }
function mstr(M) { return 'matrix(' + M.map(function (x) { return Math.round(x * 1e4) / 1e4; }).join(',') + ')'; }
function mapt(M, x, y) { return [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]]; }
function partD(n) { if (n.tagName.toLowerCase() === 'rect') { var x = +n.getAttribute('x') || 0, y = +n.getAttribute('y') || 0, w = +n.getAttribute('width'), h = +n.getAttribute('height'); return 'M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z'; } return n.getAttribute('d') || ''; }
function partFill(n) {
  var s = n.ownerSVGElement, t = s && n.hasAttribute('data-i') ? s.querySelector('[data-cc-part="tint"][data-i="' + n.getAttribute('data-i') + '"]') : null, f = getComputedStyle(t || n).fill;
  return f && f !== 'none' ? f : getComputedStyle(n).fill;
}
function flipCells(L, a, b, ax, open, series) {
  style2(); var el = L.el, s = a.ownerSVGElement; if (!s || !b) return Promise.resolve(null);
  var R = el.getBoundingClientRect(), S0 = s.getScreenCTM(); if (!S0) return Promise.resolve(null);
  var G = mdec(S0), z = pageK(el); G[4] -= R.left; G[5] -= R.top; G = G.map(function (v) { return v / z; }); var SI = minv(mdec(S0));
  var MA = mmul(SI, mdec(a.getScreenCTM())), MB = mmul(SI, mdec(b.getScreenCTM()));   // each part in the drawing's own units (its own transform kept)
  var box = function (n, M) { var bb = n.getBBox(), ps = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(function (q) { return mapt(M, q[0], q[1]); });
    var xs = ps.map(function (q) { return q[0]; }), ys = ps.map(function (q) { return q[1]; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; };
  var A = box(a, MA), B = box(b, MB), X = ax !== 'y', cu = X ? (A[2] + B[0]) / 2 : (A[3] + B[1]) / 2;
  if (X ? B[0] < A[0] : B[1] < A[1]) cu = X ? (B[2] + A[0]) / 2 : (B[3] + A[1]) / 2;
  var REF = X ? [-1, 0, 0, 1, 2 * cu, 0] : [1, 0, 0, -1, 0, 2 * cu], MA2 = mmul(REF, MA);
  // the verdict, on the real shapes: a point of the drawing in the part turned over (its image back in the part) and in the next part
  var IA = minv(MA), IB = minv(MB), pt = s.createSVGPoint(), inP = function (n, I, x, y) { var q = mapt(I, x, y); pt.x = q[0]; pt.y = q[1]; try { return n.isPointInFill(pt); } catch (e) { return false; } };
  var A2 = [Math.min(2 * cu - A[2], A[0]), A[1], Math.max(2 * cu - A[0], A[2]), A[3]]; if (!X) A2 = [A[0], Math.min(2 * cu - A[3], A[1]), A[2], Math.max(2 * cu - A[1], A[3])];
  var U = [Math.min(A2[0], B[0]), Math.min(A2[1], B[1]), Math.max(A2[2], B[2]), Math.max(A2[3], B[3])], N = 64, tot = 0, bad = 0;
  for (var i = 0; i < N; i++) for (var j = 0; j < N; j++) { var x = U[0] + (i + 0.5) * (U[2] - U[0]) / N, y = U[1] + (j + 0.5) * (U[3] - U[1]) / N, r = mapt(REF, x, y), ia = inP(a, IA, r[0], r[1]), ib = inP(b, IB, x, y); if (ia || ib) { tot++; if (ia !== ib) bad++; } }
  var same = tot > 0 && bad / tot < 0.03;
  var g = node('g', { transform: mstr(G), 'class': 'cc08-ai-flip' }); L.svg.appendChild(g);
  var lo = X ? Math.min(A[1], B[1]) : Math.min(A[0], B[0]), hi = X ? Math.max(A[3], B[3]) : Math.max(A[2], B[2]);
  var cut = lineTarget(g, X ? [cu, lo - 6] : [lo - 6, cu], X ? [cu, hi + 6] : [hi + 6, cu], 'muted'); if (cut) cut.classList.add('cc08-ai-named');
  var turn = node('g', {}), flap = node('path', { d: partD(a), transform: mstr(MA), 'class': 'cc08-ai-flap' }, { fill: partFill(a), stroke: 'var(--cc-body)', strokeWidth: '2', vectorEffect: 'non-scaling-stroke' });
  turn.appendChild(flap); g.insertBefore(turn, g.firstChild);
  var d = ms(el, '--cc-morph', 420) * 1.6, ease = tok(el, '--cc-ease-move', 'ease'), at = function (k) { return { transform: X ? 'translate(' + cu + 'px,0px) scale(' + k + ',1) translate(' + (-cu) + 'px,0px)' : 'translate(0px,' + cu + 'px) scale(1,' + k + ') translate(0px,' + (-cu) + 'px)' }; };
  turn.style.transformOrigin = '0 0';
  var tween = function (a0, a1) { return anim(turn, [at(a0), at(a1)], d, ease); };
  var mis = [];
  try { root.ContentCanvas.sfx.play('whoosh'); } catch (e) { }
  return tween(1, -1).then(function () {
    if (!same && seeing(el)) return null;   // See it done: no wrong verdict, no misfit (SEE.41, B237)
    verdictOf(cut, same ? 'correct' : 'wrong'); g.setAttribute('data-verdict', same ? 'correct' : 'wrong'); flapPaint(flap, same ? 'correct' : 'wrong'); if (same) return null;
    mis = [outside(g, partD(a), mstr(MA2), partD(b), mstr(MB)), outside(g, partD(b), mstr(MB), partD(a), mstr(MA2))];
    return Promise.all(mis.map(function (m) { return fadeIn(m, el); }));
  }).then(function () { return wait(series ? ms(el, '--cc-beat', 450) : ms(el, '--cc-hold', 900) || 0); }).then(function () {
    if (open === false) return same;
    // the check done, the flap opens back once over its cut, the crease marked (B002; Hithesh, 10 Dec 2026, issue log F18: the fade where it
    // lay, F8 of 9 Dec, left the part never seen to open); it turns over once and back once, never again
    return Promise.all([tween(-1, 1)].concat(mis.map(function (m) { return fadeOut(m, el); }))).then(function () { turn.remove(); return same; });
  });
}
/* a flap turned over takes its line's verdict (F8, 9 Dec 2026; was the line's default hue, its data-verdict data only: G4 Q859, Q863):
   Content Canvas's practice paint of a part (a zone target's state, as the dots a judged line joins), its own fill given way */
function flapPaint(f, v) { var C = root.ContentCanvas; if (!f || !C) return; f.setAttribute('data-verdict', v); f.setAttribute('data-cc-target', 'zone');
  // the flap stands in the layer, outside Content Canvas's board: its group is named a practice board, so the practice paint reaches it
  var pg = f.parentNode; if (pg && !f.closest('.cc-board[data-context="practice"]')) { pg.classList.add('cc-board'); pg.setAttribute('data-context', 'practice'); }
  try { C.targetState(f, v); } catch (e) { } f.style.removeProperty('fill'); f.style.removeProperty('stroke'); }
/* several folds or turns play one after another, one at a time, each given its full time (B014) */
function inTurn(list, play) { return list.reduce(function (pr, x, i) { return pr.then(function (out) { return Promise.resolve(play(x, i)).then(function (v) { out.push(v); return out; }); }); }, Promise.resolve([])); }
function foldPair(L, c0, c1, ax, open) {
  style2(); var el = L.el, X = ax === 'y';
  var pos = function (c) { return X ? c.y : c.x; }, len = function (c) { return X ? c.h : c.w; };
  var at = pos(c1), w0 = at - pos(c0), w1 = len(c1), same = Math.abs(w0 - w1) <= 0.03 * Math.max(w0, w1), first = w1 > w0, fc = first ? c0 : c1, fw = first ? w0 : w1, fp = first ? pos(c0) : at;
  var rect = function (p, w, cls) { return node('rect', X ? { x: fc.x, y: p, width: fc.w, height: w, 'class': cls } : { x: p, y: fc.y, width: w, height: fc.h, 'class': cls }); };
  var flap = rect(fp, fw, 'cc08-ai-laid'); flap.style.transformOrigin = X ? (fc.x + fc.w / 2) + 'px ' + at + 'px' : at + 'px ' + (fc.y + fc.h / 2) + 'px'; L.svg.appendChild(flap);
  var lo = X ? Math.min(c0.x, c1.x) : Math.min(c0.y, c1.y), hi = X ? Math.max(c0.x + c0.w, c1.x + c1.w) : Math.max(c0.y + c0.h, c1.y + c1.h);
  var cut = lineTarget(L.svg, X ? [lo - 6, at] : [at, lo - 6], X ? [hi + 6, at] : [at, hi + 6], 'muted'); if (cut) cut.classList.add('cc08-ai-named');
  var sc = X ? 'scaleY' : 'scaleX', d = ms(el, '--cc-morph', 420) * 1.6, ease = tok(el, '--cc-ease-move', 'ease'), mis = null;
  return anim(flap, [{ transform: sc + '(1)' }, { transform: sc + '(-1)' }], d, ease).then(function () {
    if (!same && seeing(el)) return null;   // See it done: no wrong verdict, no misfit (SEE.41, B237)
    verdictOf(cut, same ? 'correct' : 'wrong'); flapPaint(flap, same ? 'correct' : 'wrong'); if (same) { flap.setAttribute('data-verdict', 'correct'); return null; }
    mis = rect(first ? at + w0 : pos(c0), Math.abs(w1 - w0), 'cc08-ai-misfit'); mis.style.opacity = 0; L.svg.appendChild(mis); return fadeIn(mis, el);
  }).then(function () { return wait(ms(el, '--cc-hold', 900) || 0); }).then(function () {
    if (open === false) return null;
    // the check done, the flap opens back once over its cut (B002, 10 Dec 2026; F8's fade where it lay undone)
    return Promise.all([anim(flap, [{ transform: sc + '(-1)' }, { transform: sc + '(1)' }], d, ease), mis ? fadeOut(mis, el) : null]).then(function () { flap.remove(); });
  });
}
/* a line the child picks (a tap on it, or its two dots joined): the board's own cc:act pick { part: the line } judges it. Where the step
   needs every line its key names (L.need: two cuts, ai_proposed, KIT.128), each right line is kept, marked right, and the board hears
   the pick only once the last is joined; a wrong line is heard at once. Hidden lines (join_dots) show as they are joined: right, marked
   right; wrong, marked wrong and taken away again */
/* of the named lines taking a tap (Content Canvas's line targets), the one whose line runs nearest the screen point (x, y), in screen pixels */
function nearestLine(L, x, y) {
  var best = null, bd = Infinity;
  (L.named || []).forEach(function (nl) { var g = nl.line, h = g && g.hasAttribute('data-live') && g.querySelector('.cc-target-line'); if (!h) return; var svg = h.ownerSVGElement;
    var m = h.getScreenCTM && h.getScreenCTM(); if (!m) return;
    var p = function (a, b) { var q = svg.createSVGPoint(); q.x = a; q.y = b; return q.matrixTransform(m); };
    var a = p(+h.getAttribute('x1'), +h.getAttribute('y1')), b = p(+h.getAttribute('x2'), +h.getAttribute('y2'));
    var dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy, t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0;
    var d = Math.hypot(x - a.x - t * dx, y - a.y - t * dy); if (d < bd) { bd = d; best = nl; }
  });
  return best;
}
/* Books' one verdict path (9 Dec 2026): Books judges (L.want, the step's key) and names the line its act is about (detail.target); the board
   paints it (Content Canvas's judge on a practice board: right, the right hue, no tick; wrong, the wrong hue, a × on a red disc, one shake).
   A wrong line or join stays until the child's next try (KIT.64): the next tap or the next dot pressed (clearWrong), Try again, or the next step */
function pickLine(L, k, join) {
  var s = ccSvg(L); if (!s) return;
  var nl = (L.named || []).filter(function (x) { return x.k === k; })[0], right = L.want ? L.want.indexOf(k) >= 0 : null, target = nl ? nl.line : null;
  clearWrong(L);   // the next try starts again
  if (join) { target = stray(L, join.p1, join.p2); if (target) target.ccDots = join.dots; }   // a join that is no line: the line joined, judged by the board
  if (L.need && right) { if (L.got.indexOf(k) >= 0) return; L.got.push(k); if (nl) { if (L.hiddenLines) { reveal(L, nl, 'correct'); addCut(L, k); } else mark(L, k, 'correct'); }
    try { root.ContentCanvas.sfx.play('scratch'); } catch (e) { }
    if (L.got.length < L.need.length) { setTimeout(function () { paintDots(L); }, 0); return; } }   // the dots are drawn again after the tap (setDots): the kept line's end dots painted again (B160)
  else if (L.hiddenLines && nl && right !== null) { if (right) { reveal(L, nl, 'correct'); addCut(L, k); } else if (!nl.shown) flash(L, nl); }
  if (target) raise(target);   // judged by the board: over the other lines (B175)
  (ccSvg(L) || s).dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { interaction: 'pick', args: { part: k }, target: target ? function () { setTimeout(function () { paintDots(L); }, 0); return [target]; } : undefined } }));   // Content Canvas's drawing as it is now (a cut redraws it)
  paintDots(L);
}
/* the lines joined, given to Content Canvas as the shape's lines (join_dots, ai_proposed, KIT.128): the shape then stands in the parts
   they cut, Content Canvas's own pieces, which take a shade, a count and a fold like any; a quiet redraw, the lines already drawn where
   Content Canvas draws them */
function setCuts(L) { var h = handle(L); if (!h || !L.coords) return; try { h.update({ values: { lines: L.cutKs.map(function (k) { return L.coords[k]; }) } }); } catch (e) { } }
function addCut(L, k) { if (!L.coords || L.cutKs.indexOf(k) >= 0) return; L.cutKs.push(k); setCuts(L); }
// a hidden line drawn in from its first end (a cut's stroke), its verdict marked; it stays
function reveal(L, nl, verdict) {
  var el = L.el, len = Math.hypot(nl.p2[0] - nl.p1[0], nl.p2[1] - nl.p1[1]) || 1; nl.shown = true; nl.flash = false;
  if (verdict) mark(L, nl.k, verdict); else verdictOf(nl.line, null);
  nl.line.style.opacity = 1; var C = root.ContentCanvas, h = nl.line.querySelector('.cc-target-line'); void len; void el;
  return h && C && C.draw ? Promise.resolve(C.draw(h, { sound: false })).catch(function () { }) : Promise.resolve();   // Content Canvas's draw (--cc-draw, --cc-ease-move)
}
// a hidden line joined wrong: drawn in, judged wrong by the board (the act names it), and it stays until the child's next try (KIT.64; was
// taken away again after --cc-hold, about 2.7 s: F3), when clearWrong hides it
function flash(L, nl) { (L.flashing = L.flashing || []).push(nl); raise(nl.line); var r = reveal(L, nl, null); nl.flash = true; nl.shown = false;   /* flagged after reveal, which clears the flag: clearWrong then hides it on the next try (F19, B154) */ nl.line.setAttribute('data-verdict', 'wrong'); nl.text.setAttribute('data-verdict', 'wrong'); return r; }
/* a wrong line or join leaves at once (KIT.128, gap 5): when the step is answered right, and as the next step opens; the child's wrong try
   stood drawn about 2.7 s (its draw, Content Canvas's --cc-hold, its fade), into the next step */
function clearWrong(L) {
  (L.flashing || []).splice(0).forEach(function (nl) { if (!nl.flash) return; nl.flash = false; nl.shown = false; (nl.line.getAnimations ? nl.line.getAnimations() : []).forEach(function (x) { x.cancel(); });
    nl.line.style.opacity = 0; verdictOf(nl.line, null); nl.text.removeAttribute('data-verdict'); });
  // a line tapped wrong (it stands): its verdict leaves, the line stays
  (L.named || []).forEach(function (nl) { if (nl.line && vOf(nl.line) === 'wrong') { verdictOf(nl.line, null); nl.text.removeAttribute('data-verdict'); } });
  (L.wrongs || []).splice(0).forEach(function (n) { n.remove(); });
  paintDots(L);
}
/* the dots a judged line joins take its verdict too (F6: a right line, all of it, with its end dots): Content Canvas's practice paint of a
   part (judged as a zone: canvas.js judge), the line itself carrying the ×. Content Canvas draws the dots again on each tap (setDots), so
   they are painted again from the lines' verdicts each time */
// a line's verdict as it stands: Books' data-verdict, or the state the board's judge gave it
function vOf(g) { var v = g && (g.getAttribute('data-verdict') || g.getAttribute('data-state')); return v === 'correct' || v === 'wrong' ? v : null; }
function paintDots(L) {
  var s = ccSvg(L), C = root.ContentCanvas; if (!s || !C) return; var v = {};
  (L.named || []).forEach(function (nl) { var x = vOf(nl.line), e = (L.dotEnds || []).filter(function (d) { return d.k === nl.k; })[0]; if (!x || !e || nl.line.style.opacity === '0') return; [e.a, e.b].forEach(function (i) { if (v[i] !== 'wrong') v[i] = x; }); });
  (L.wrongs || []).forEach(function (n) { var g = n.querySelector && n.querySelector('[data-cc-target]'); (g && g.ccDots || []).forEach(function (i) { v[i] = 'wrong'; }); });
  [].slice.call(s.querySelectorAll('[data-cc-part="dot"]')).forEach(function (n) { var i = n.getAttribute('data-i'), w = v[i];
    if (w) { n.setAttribute('data-cc08-dot', ''); n.setAttribute('data-cc-target', 'zone'); try { C.targetState(n, w); } catch (e) { } }
    else if (n.hasAttribute('data-cc08-dot')) { n.removeAttribute('data-cc08-dot'); n.removeAttribute('data-cc-target'); n.removeAttribute('data-state'); } });
}
// two dots joined that end no line: the line between them drawn (it fades in), for the board to judge wrong; it stays until the next try
// (clearWrong; was taken away after --cc-hold: F3). Its target g, or null
function stray(L, p1, p2) {
  var el = L.el, g = lineTarget(anc(L), p1, p2, 'default'); if (!g) return null; var n = g.ccFo; g.setAttribute('data-verdict', 'wrong'); g.classList.add('cc08-ai-named'); n.style.opacity = 0;
  (L.wrongs = L.wrongs || []).push(n); fadeIn(n, el); return g;
}
var CSS2 = [
  '.cc08-ai-misfit{fill:var(--cc-wrong-mark);fill-opacity:.3;stroke:var(--cc-wrong-mark);stroke-width:2;vector-effect:non-scaling-stroke}',
  // a line is Content Canvas's target · line (D9 rows 4, 5): its own practice look by state; it takes a tap only while live
  '.cc08-ai-lt{overflow:visible}.cc08-ai-lt svg{position:absolute;left:0;top:0;display:block;width:100%;height:100%;overflow:visible}',
  '.cc08-ai-lt [data-cc-target] .cc-target-hit{pointer-events:none}.cc08-ai-lt [data-cc-target][data-live] .cc-target-hit{pointer-events:all;cursor:pointer}',
  // a row cell's verdict line and a fold's line stand in a drawing scaled to its cell or slot: Content Canvas's stroke kept at its own width on screen
  '.cc08-row-ov .cc08-ai-lt .cc-target-line,.cc08-ai-flip .cc08-ai-lt .cc-target-line{vector-effect:non-scaling-stroke}',
  '.cc08-ai-lt [data-cc-target]:focus-visible{outline:none}.cc08-ai-lt [data-cc-target][data-live]:focus-visible>.cc-target-band{opacity:1;stroke:var(--cc-focus)}',
  '.cc08-ai-name{font:800 20px system-ui,sans-serif;fill:var(--cc-ink);paint-order:stroke;stroke:var(--cc-surface);stroke-width:6px;stroke-linejoin:round}',
  // a laid piece judged takes Content Canvas's practice paint: this unlayered rule would beat Content Canvas's (layer cc) whatever its weight
  '.cc08-ai-laid{fill-opacity:.9;stroke-width:2.5;vector-effect:non-scaling-stroke}.cc08-ai-laid:where(:not([data-state=correct],[data-state=wrong],[data-state=revealed])){fill:var(--cc-surface2);stroke:var(--cc-ink)}',
  '.cc08-ai-crease{stroke:var(--cc-ink);stroke-width:2;stroke-dasharray:7 6;stroke-linecap:round;opacity:.75;pointer-events:none}'
].join('\n');
function style2() { if (document.getElementById('cc08-ai-css2')) return; var s = document.createElement('style'); s.id = 'cc08-ai-css2'; s.textContent = CSS2; document.head.appendChild(s); }
// the fade lets go of the node when it lands (no animation left filling forwards), so a later dim on its style shows
// Content Canvas's own fadeIn and leave (--cc-enter, --cc-ease-out / --cc-ease-in; at once under reduced motion); the frames below only where
// Content Canvas is not loaded (D9, 7 Dec 2026: the motion is Content Canvas's)
function fadeIn(n, el) { var C = root.ContentCanvas; if (C && C.fadeIn) return Promise.resolve(C.fadeIn(n)).then(function () { }, function () { });
  return anim(n, [{ opacity: 0 }, { opacity: 1 }], ms(el, '--cc-enter', 340), tok(el, '--cc-ease-out', 'ease-out')).then(function () { (n.getAnimations ? n.getAnimations() : []).forEach(function (x) { x.cancel(); }); n.style.opacity = ''; }); }
function fadeOut(n, el) { var C = root.ContentCanvas, go = C && C.leave ? Promise.resolve(C.leave(n)).catch(function () { }) : anim(n, [{ opacity: 1 }, { opacity: 0 }], ms(el, '--cc-enter', 340), tok(el, '--cc-ease-in', 'ease-in'));
  return go.then(function () { n.remove(); }); }
// a fold along a given cut (no named line there): the cut drawn as a line of the layer, so the fold's verdict stands on it
function cutMark(L, k) {
  if ((L.named || []).some(function (x) { return x.k === k; })) return; var P = ccPx(L), l = ccLines(L)[k]; if (!P || !l) return; style2();
  var p1 = P.at(l[0], l[1]), p2 = P.at(l[2], l[3]), ln = named(anc(L), p1, p2, k), t = node('text', {}); if (!ln) return;
  (L.named = L.named || []).push({ k: k, line: ln, text: t, p1: p1, p2: p2, cut: true });
}
/* lines folded one at a time (two or more named) each keep their tick or cross by the letter to the end (B193, 11 Dec 2026): the fold's line
   paint goes at the next step as before, this mark does not */
function tried(L, k, v) { if (L.el.closest('[data-wx-own]')) return; (L.tried = L.tried || {})[k] = v; showTried(L); }   // not On your own: its fold answers the tap
function showTried(L) { var C = root.ContentCanvas, named = L.named || []; if (!L.tried || named.length < 2 || !C || !C.thumbMark) return;
  named.forEach(function (nl) { if (L.tried[nl.k]) C.thumbMark(nl.text, L.tried[nl.k]); }); }
// a line folded with no verdict (fold mark 'covers'): Content Canvas's selected look while folded (on), its standing look after (off)
function neutral(L, k, on) { var nl = (L.named || []).filter(function (x) { return x.k === k; })[0]; if (!nl) return; verdictOf(nl.line, null); nl.text.removeAttribute('data-verdict');
  try { root.ContentCanvas.targetState(nl.line, on ? 'selected' : nl.line.hasAttribute('data-live') ? 'default' : 'muted'); if (on) root.ContentCanvas.thumbMark(nl.text, null); } catch (e) { } }
function mark(L, k, verdict) { var nl = (L.named || []).filter(function (x) { return x.k === k; })[0] || (L.named || [])[k]; if (!nl) return;
  if (L.hiddenLines && !nl.shown && !nl.cut) { reveal(L, nl, verdict); return; }   // a hidden line given a verdict (a fold on it, kept): drawn in with it
  verdictOf(nl.line, verdict); nl.text.setAttribute('data-verdict', verdict); paintDots(L); }
/* a line as Content Canvas draws one to pick (target · line, its practice look: D9, rows 4 and 5), from p1 to p2 in parent's own units, in
   state (muted: standing, no tap; default: live; correct, wrong): one target in a foreignObject round it, so it moves and scales with its
   frame. A line under 60 units (the target's least) runs on past its ends to 60. Its target g (the line; .ccFo, what holds it), or null */
function lineTarget(parent, p1, p2, state, label, clip) {
  var C = root.ContentCanvas; if (!C || !C.createComponent) return null;
  var dx = p2[0] - p1[0], dy = p2[1] - p1[1], d = Math.hypot(dx, dy) || 1, e = Math.max(0, (61 - d) / 2), a = [p1[0] - dx / d * e, p1[1] - dy / d * e], b = [p2[0] + dx / d * e, p2[1] + dy / d * e];
  var m = 30, x = Math.min(a[0], b[0]) - m, y = Math.min(a[1], b[1]) - m, w = Math.abs(b[0] - a[0]) + 2 * m, h = Math.abs(b[1] - a[1]) + 2 * m, B = [x, y, w, h].map(R2);
  var fo = node('foreignObject', { x: B[0], y: B[1], width: B[2], height: B[3], 'class': 'cc08-ai-lt' }), host = document.createElement('div');
  // the target's practice look is Content Canvas's under a practice board (canvas.css: .cc-board[data-context=practice]); the host is one, at its own size
  host.className = 'cc-board'; host.dataset.context = 'practice'; host.style.cssText = 'position:relative;width:100%;height:100%;padding:0;box-sizing:border-box;transform:none;background:none;overflow:visible';
  fo.appendChild(host); parent.appendChild(fo);
  /* a short line is lengthened to a tap target's size; a cut that stops at the outline is then seen only inside it (clip: the outline's
     clipPath; CBFDW08 v53, G4 ex29-5-e's triangle in 9: its short cuts stuck out past the sides) */
  if (clip && e > 0) fo.setAttribute('clip-path', 'url(#' + clip + ')');   // only a line lengthened past its ends; a full cut keeps its whole tap band
  try { C.createComponent(host, { type: 'target', variant: 'line', values: { targets: [[a.map(R2), b.map(R2)]], targetStates: [state || 'muted'], labels: [label || 'Line'], box: B } }); } catch (err) { fo.remove(); return null; }
  var g = host.querySelector('[data-cc-part="target"]'); if (!g) { fo.remove(); return null; } g.ccFo = fo; return g;
}
// a named line (k): a target, standing (muted) until it takes a tap; class and data-i as the player and the tests find it
/* the outline as a clipPath in the anchored frame (a hair larger, so a cut's stroke on the edge stays whole): its id */
var clipSeq = 0;
function outlineClip(L, P, V) {
  var g = anc(L), c = g.querySelector(':scope > clipPath[data-cc08="outline-clip"]'), m = V.reduce(function (o, q) { return [o[0] + q[0] / V.length, o[1] + q[1] / V.length]; }, [0, 0]);
  if (!c) { c = node('clipPath', { id: 'cc08-oc-' + (++clipSeq), 'data-cc08': 'outline-clip' }); c.appendChild(node('polygon', {})); g.insertBefore(c, g.firstChild); }
  c.firstChild.setAttribute('points', V.map(function (q) { var x = m[0] + (q[0] - m[0]) * 1.02, y = m[1] + (q[1] - m[1]) * 1.02, a = P.at(x, y); return R2(a[0]) + ',' + R2(a[1]); }).join(' '));
  return c.id;
}
function named(parent, p1, p2, k, label, clip) { var g = lineTarget(parent, p1, p2, 'muted', label, clip); if (!g) return null; g.classList.add('cc08-ai-named'); g.setAttribute('data-i', k); return g; }
// what holds a line in its frame (its foreignObject, or the group a rebase wrapped it in), to move it between the marks and the tap layer
function held(L, g) { var n = g.ccFo; while (n.parentNode && n.parentNode !== L.anc && n.parentNode !== L.tapAnc) n = n.parentNode; return n.parentNode ? n : g.ccFo; }
// a line's verdict: Content Canvas's judge on the target (its practice paint: right the right hue; wrong the wrong hue, a × on a red disc, one
// shake: Books' one verdict path, 9 Dec 2026), and data-verdict as the player clears it; null: the judge taken off, back as it stood
/* the line judged is drawn over the other named lines (B175, G4 Q17: dashed lines crossed the red one), the dots still over them all */
function raise(g) { var n = g && g.ccFo; if (!n) return;
  var holds = function (e) { return e !== n && (e.matches('.cc08-ai-lt') || !!e.querySelector('.cc08-ai-lt')); };
  for (; n.parentNode && n.tagName !== 'svg'; n = n.parentNode) { var sib = [].filter.call(n.parentNode.children, holds); if (!sib.length) continue;
    var last = sib[sib.length - 1]; if (n.compareDocumentPosition(last) & 4) n.parentNode.insertBefore(n, last.nextSibling); return; } }
function raiseJudged(L) { (L.named || []).forEach(function (nl) { if (nl.line && vOf(nl.line)) raise(nl.line); }); }   // lines moved between layers keep it
function verdictOf(g, v) { if (!g) return; var C = root.ContentCanvas; if (v === 'wrong' && seeing(g)) v = null; if (v) { g.setAttribute('data-verdict', v); raise(g); } else g.removeAttribute('data-verdict');
  try { if (v) C.judge(g, v, { sound: false }); else { C.unjudge(g); C.targetState(g, g.hasAttribute('data-live') ? 'default' : 'muted'); } } catch (e) { } }
/* during a fold only the line folded over is drawn; the others go to nothing (not dimmed: a dimmed line still crossed the fold, G4 Q17 and
   Q803, 10 Dec 2026) and come back as it opens. L.away: lines taken off for good by the cut (cc08-ai-pictures halve), which stay off */
function dimOthers(L, k, on) { (L.named || []).forEach(function (nl) { if (nl.k === k || (L.hiddenLines && !nl.shown)) return; var off = on || (L.away && L.away[nl.k]), kept = !on && L.tried && L.tried[nl.k];
  [nl.line, nl.text].forEach(function (n) { n.style.opacity = off && !(kept && n === nl.text) ? '0' : ''; }); }); }   // a hidden line stays hidden
function clearMisfit(L) { var ms0 = L.misfit || []; L.misfit = []; return Promise.all(ms0.map(function (n) { return fadeOut(n, L.el); })); }

/* a way already had, as Content Canvas draws it (figure · cut-shape: the whole's outline, the way's lines across it), standing at x, y, cw
   by ch of the anchored frame, so it moves and scales with the marks; its frame is the shape's own, so the shape fills the box. null where
   Content Canvas is not loaded or refuses it */
function hadBox(L, x, y, cw, ch, lines) {
  var C = root.ContentCanvas, s = ccSvg(L), e = s && s.querySelector('[data-cc-part="edge"]'); if (!C || !C.createComponent || !e) return null;
  var b = e.getBBox(), m = 3, kx = cw / b.width, ky = ch / b.height, V = [[b.x, b.y], [b.x + b.width, b.y], [b.x + b.width, b.y + b.height], [b.x, b.y + b.height]].map(function (q) { return q.map(R2); });
  var fo = node('foreignObject', { x: R2(x - m * kx), y: R2(y - m * ky), width: R2(cw + 2 * m * kx), height: R2(ch + 2 * m * ky), 'class': 'cc08-ai-had-way' }), host = document.createElement('div');
  host.style.cssText = 'width:100%;height:100%'; host.dataset.ccFrame = [b.x - m, b.y - m, b.width + 2 * m, b.height + 2 * m].map(R2).join(' '); fo.appendChild(host);
  // drawn under the marks (KIT.128, 14 Dec 2026; Z07-2's check): a copy placed above the whole, on the letters' row, hid P and R; the lines'
  // letters and their ticks now stand over it (nothing else moves); the copies keep their order (way 0 first)
  var ga = anc(L), at = [].filter.call(ga.children, function (c) { return !c.classList.contains('cc08-ai-had-way'); })[0] || null; ga.insertBefore(fo, at);
  var ls = lines.map(function (l) { return [b.x + l[0] * b.width, b.y + l[1] * b.height, b.x + l[2] * b.width, b.y + l[3] * b.height].map(R2); });
  try { C.createComponent(host, { type: 'figure', variant: 'cut-shape', values: { outline: 'traced', vertices: V, lines: ls } }); } catch (err) { fo.remove(); return null; }
  return fo;
}
/* piece_edges (CBFDW08 v55, AI proposed, KIT.128, 15 Dec 2026; G4 Q994): a rows × columns grid whose groups hold every cell, cut along the
   grid into pieces. Content Canvas draws its edge as every cell's outline, each line as thick as a cut, so the child saw 25 squares, not 3
   pieces. The edge now runs only where two cells of different pieces meet, and round the outline (the cuts); a faint thin grid laid under it
   (data-cc08="grid-thin", over the colours) keeps each small square to count. Painted again whenever Content Canvas draws the figure again.
   a: { rows, cols, of: [the group of each cell] } */
var PE_THIN = 0.9, PE_CUT = 3;
function pieceEdgesDraw(L, a) {
  var s = ccSvg(L); if (!s || !a || !a.of) return; var e = s.querySelector('[data-cc-part="edge"]'); if (!e) return;
  var R = +a.rows, C = +a.cols, of = a.of, box = [], R2 = function (v) { return Math.round(v * 100) / 100; };
  for (var i = 0; i < R * C; i++) { var c = s.querySelector('[data-cc-part="cell"][data-i="' + i + '"]'); if (!c) return; try { box.push(c.getBBox()); } catch (err) { return; } }
  var segs = [], seg = function (x1, y1, x2, y2) { segs.push('M' + R2(x1) + ' ' + R2(y1) + 'L' + R2(x2) + ' ' + R2(y2)); };
  for (var r = 0; r < R; r++) for (var k = 0; k < C; k++) { var j = r * C + k, b = box[j], x2 = b.x + b.width, y2 = b.y + b.height;
    if (r === 0) seg(b.x, b.y, x2, b.y);
    if (k === 0) seg(b.x, b.y, b.x, y2);
    if (k === C - 1 || of[j + 1] !== of[j]) seg(x2, b.y, x2, y2);   // the right side: the outline, or a cut between two pieces
    if (r === R - 1 || of[j + C] !== of[j]) seg(b.x, y2, x2, y2); }   // the bottom side
  var d = segs.join(''), thin = s.querySelector('path[data-cc08="grid-thin"]');
  if (!thin || thin.nextElementSibling !== e) {   // the faint grid: every cell's outline, under the cuts and over the colours
    if (thin) thin.remove(); thin = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    thin.setAttribute('data-cc08', 'grid-thin'); thin.setAttribute('fill', 'none'); thin.setAttribute('stroke', 'var(--cc-ink)'); thin.setAttribute('stroke-opacity', '0.45');
    thin.setAttribute('stroke-width', String(PE_THIN)); thin.setAttribute('pointer-events', 'none'); thin.setAttribute('aria-hidden', 'true'); e.parentNode.insertBefore(thin, e); }
  var td = box.map(function (b) { return 'M' + R2(b.x) + ' ' + R2(b.y) + 'h' + R2(b.width) + 'v' + R2(b.height) + 'h' + R2(-b.width) + 'Z'; }).join('');
  if (thin.getAttribute('d') !== td) thin.setAttribute('d', td);
  if (e.getAttribute('d') !== d) { e.setAttribute('d', d); e.setAttribute('stroke-linecap', 'round'); e.setAttribute('data-cc08-pe', ''); }
  if (e.getAttribute('stroke-width') !== String(PE_CUT)) e.setAttribute('stroke-width', String(PE_CUT));
  [].forEach.call(s.querySelectorAll('[data-cc-part="cell"]'), function (c) {   // a cell's own line is the faint grid's, never a cut's thickness
    if (c.getAttribute('stroke-width') !== String(PE_THIN)) { c.setAttribute('stroke-width', String(PE_THIN)); c.setAttribute('stroke-opacity', '0.45'); } });
  // a part's words keep their place against Content Canvas's count: a numeral it draws in the part never takes them away (they move to a tag outside the grid, cornerNames)
  [].forEach.call(s.querySelectorAll('[data-cc-part="piece-name"]'), function (n) { if (!n.hasAttribute('data-cc-gave-way')) n.setAttribute('data-cc-gave-way', ''); });
}
/* with piece_edges, a piece's words (part_words: A, B, C) and its count (Admin, 15 Dec 2026, G4 Q994: a letter and a count number never share
   a square; over a square is fine only where no letter stands). Once any of a piece's squares holds a count number, its letter leaves the
   grid: a small tag just outside the outline, beside the piece's nearest side (the side square nearest the piece, then nearest the letter's
   own square; left, top or right, never below, where the count's caption stands), in the piece's own colour (Content Canvas's tint on it,
   as drawn) outlined in ink, so it still says which piece is which; every number
   keeps the middle of its square. With no count in the piece the letter stands in its square again (AI proposed, KIT.128; STEP.30).
   Each letter's place outside is worked out for all of them at once, so a tag never moves when another piece is counted. */
var PE_TAG = 0.6, PE_OFF = 0.62, PE_SIDES = ['left', 'top', 'right'], PE_KEEP = ['x', 'y', 'font-size', 'text-anchor', 'dominant-baseline'];
function pieceTagSlots(a, box, letters, wide) {
  var R = +a.rows, C = +a.cols, of = a.of, used = {}, out = {}, rc = function (i) { return [Math.floor(i / C), i % C]; };
  var gx = Math.min.apply(null, box.map(function (b) { return b.x; })), gy = Math.min.apply(null, box.map(function (b) { return b.y; }));
  var gx2 = Math.max.apply(null, box.map(function (b) { return b.x + b.width; })), gy2 = Math.max.apply(null, box.map(function (b) { return b.y + b.height; }));
  var slots = [];
  PE_SIDES.forEach(function (side, si) { var n = side === 'left' || side === 'right' ? R : C;
    for (var j = 0; j < n; j++) { var face = side === 'left' ? j * C : side === 'right' ? j * C + C - 1 : side === 'top' ? j : (R - 1) * C + j, b = box[face];
      var off = (side === 'left' || side === 'right' ? b.width : b.height) * PE_OFF;
      slots.push({ key: side + j, si: si, face: face, x: side === 'left' ? gx - off : side === 'right' ? gx2 + off : b.x + b.width / 2,
        y: side === 'top' ? gy - off : side === 'bottom' ? gy2 + off : b.y + b.height / 2 }); } });
  var dist = function (i, j) { var p = rc(i), q = rc(j); return Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]); };
  letters.slice().sort(function (x, y) { return x - y; }).forEach(function (i) { var k = of[i], mine = []; of.forEach(function (g, c) { if (g === k) mine.push(c); });
    var w = wide && wide[i], best = null, score = function (sl) { var near = Math.min.apply(null, mine.map(function (c) { return dist(sl.face, c); }));
      return w ? [sl.si === 1 ? 0 : 1, near, dist(sl.face, i)] : [near, dist(sl.face, i), sl.si]; };   // a word: above the grid first
    slots.forEach(function (sl) { if (used[sl.key]) return; var sc = score(sl); if (!best || sc[0] < best.sc[0] || (sc[0] === best.sc[0] && (sc[1] < best.sc[1] || (sc[1] === best.sc[1] && sc[2] < best.sc[2])))) best = { sl: sl, sc: sc }; });
    if (best) { used[best.sl.key] = true; out[i] = { x: best.sl.x, y: best.sl.y, side: PE_SIDES[best.sl.si], gx: gx, gx2: gx2, gy: gy, cells: mine }; } });
  return out;
}
function cornerNames(L, names) {
  var s = ccSvg(L), a = L.pieceEdges || L.gridNames; if (!s || !a || !a.of) return [];
  var nums = [].slice.call(s.querySelectorAll('text.cc-count-num-in')).filter(function (t) { return !t.hasAttribute('data-cc-gave-way') && t.style.opacity !== '0'; });
  var box = []; for (var i = 0; i < +a.rows * +a.cols; i++) { var c = s.querySelector('[data-cc-part="cell"][data-i="' + i + '"]'); if (!c) return []; try { box.push(c.getBBox()); } catch (err) { return []; } }
  var mine = names.filter(function (n) { return n.getAttribute('data-cc-part') === 'piece-name' && n.ownerSVGElement === s && box[+n.getAttribute('data-i')]; });
  var wide = {}; mine.forEach(function (n) { if ((n.textContent || '').trim().length > 1) wide[+n.getAttribute('data-i')] = true; });
  var slots = pieceTagSlots(a, box, mine.map(function (n) { return +n.getAttribute('data-i'); }), wide);
  var inBox = function (t, b) { var x = +t.getAttribute('x'), y = +t.getAttribute('y'); return x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height + 8; };
  return mine.filter(function (n) {
    var i = +n.getAttribute('data-i'), sl = slots[i]; if (!sl) return false;
    PE_KEEP.forEach(function (k) { var h = 'data-cc08-pe-' + k, o = n.getAttribute('data-cc08-' + k + '0'); if (!n.hasAttribute(h)) n.setAttribute(h, o || n.getAttribute(k) || ''); });
    var set = function (k, v) { if (v === '' || v == null) { if (n.hasAttribute(k)) n.removeAttribute(k); } else if (n.getAttribute(k) !== String(v)) n.setAttribute(k, v); };
    var sty = function (k, v) { if (n.style[k] !== v) n.style[k] = v; };
    if (n.style.opacity === '0') n.style.opacity = '';
    var counted = nums.some(function (t) { return sl.cells.some(function (c) { return inBox(t, box[c]); }); });
    if (!n.hasAttribute('data-cc08-pe-fs')) n.setAttribute('data-cc08-pe-fs', parseFloat(getComputedStyle(n).fontSize) || 0);   // its size as drawn in its square
    if (counted) { var b = box[i], fs0 = +n.getAttribute('data-cc08-pe-fs'), fs = Math.round(Math.min(b.height * PE_TAG, fs0 > 0 ? fs0 : Infinity) * 10) / 10, tint = s.querySelector('[data-cc-part="tint"][data-i="' + i + '"]'), hue = tint && getComputedStyle(tint).fill;
      var wd = wide[i] && sl.side !== 'top', gap = b.width * 0.15, tx = !wd ? sl.x : sl.side === 'left' ? sl.gx - gap : sl.gx2 + gap;   // a word beside the grid reads away from it
      var ty = wide[i] && sl.side === 'top' ? sl.gy - Math.max(fs * 0.8, 6) : sl.y;   // a word above the grid: just clear of it, at its own size
      set('x', Math.round(tx * 10) / 10); set('y', Math.round(ty * 10) / 10); set('font-size', fs); set('text-anchor', !wd ? 'middle' : sl.side === 'left' ? 'end' : 'start'); set('dominant-baseline', 'central');
      n.setAttribute('data-cc08-tag', ''); sty('fontSize', fs + 'px');   // the stylesheet's size wins over the attribute
      sty('fill', hue && hue !== 'none' ? hue : ''); sty('stroke', 'var(--cc-ink)'); sty('strokeWidth', '1.2px'); sty('paintOrder', 'stroke'); sty('strokeLinejoin', 'round'); }
    else { PE_KEEP.forEach(function (k) { set(k, n.getAttribute('data-cc08-pe-' + k)); }); n.removeAttribute('data-cc08-tag');
      ['fontSize', 'fill', 'stroke', 'strokeWidth', 'paintOrder', 'strokeLinejoin'].forEach(function (k) { sty(k, ''); }); }
    return true;
  });
}
Object.assign(PIECES, {
  // names on a grid's squares (CBFDW08 v58): no drawing of their own; the names' place is kept by unstack and cornerNames
  gridNames: function (L, a) { L.gridNames = a; return null; },
  pieceEdges: function (L, a) { L.pieceEdges = a; pieceEdgesDraw(L, a); if (L.peMo || typeof MutationObserver !== 'function') return null;
    L.peMo = new MutationObserver(function () { pieceEdgesDraw(L, L.pieceEdges); }); L.peMo.observe(L.el, { childList: true, subtree: true }); return null; },
  gone: function (L, a) { goneDraw(L, a); if (L.goneMo || typeof MutationObserver !== 'function') return null;
    L.goneMo = new MutationObserver(function () { goneDraw(L, a); }); L.goneMo.observe(L.el, { childList: true, subtree: true }); return null; },
  /* each line on the whole drawn past its outline, with its letter at its top (or left) end */
  names: function (L, a) {
    style2(); var P = ccPx(L), ls = a.coords || ccLines(L), el = L.el; if (!P || !ls.length) return null;   // coords: lines Content Canvas does not draw (join_dots)
    (L.named || []).forEach(function (nl) { (nl.line.ccFo || nl.line).remove(); nl.text.remove(); });
    L.away = null;
    var names = a.names || [], idx = a.lines || ls.map(function (_, k) { return k; }), clipId = a.clip ? outlineClip(L, P, a.clip) : null;
    L.named = idx.map(function (k, i) {
      var l = a.clip ? clipSeg(ls[k], a.clip) || ls[k] : ls[k], p1 = P.at(l[0], l[1]), p2 = P.at(l[2], l[3]), dx = p1[0] - p2[0], dy = p1[1] - p2[1], d = Math.hypot(dx, dy) || 1;   // a.clip: the outline the cut stops at
      var nm = String(names[k] != null ? names[k] : 'ABCDEFGH'[k]), ln = named(anc(L), p1, p2, k, 'Line ' + nm, clipId);
      var t = node('text', { x: p1[0] + dx / d * 16, y: p1[1] + dy / d * 16 + 7, 'data-fx': p1[0], 'data-fy': p1[1], 'text-anchor': 'middle', 'class': 'cc08-ai-name' }); t.textContent = a.letters === false ? '' : String(names[k] != null ? names[k] : 'ABCDEFGH'[k]);   // letters false: the parts carry the names, the lines none
      var g = anc(L); g.appendChild(t); if (ln) ln.style.opacity = 0; t.style.opacity = 0;
      return ln ? { k: k, line: ln, text: t, p1: p1, p2: p2 } : (t.remove(), null);
    }).filter(Boolean);
    showTried(L);   // a tick or cross already earned stays by its letter
    // join_dots (ai_proposed, KIT.128): the lines wait hidden, letters too; the opening shows the whole and its dots only (still), the child
    // finds a line by joining its two dots, and a line shows once it is joined (or cut by the app: joinLine), so the picture never shows
    // the answer before the child gives it
    L.hiddenLines = !!a.hidden; L.coords = a.hidden ? ls : null; L.cutKs = L.cutKs || [];
    // only some of the lines drawn (See it done's right path, a.lines): Content Canvas holds those lines only, in that order
    L.ccMap = a.lines && !a.hidden ? idx.reduce(function (o, k, i) { o[k] = i; return o; }, {}) : null; L.allLines = ls.slice();
    if (L.wantTap) PIECES.tapLines(L, L.wantTap);   // a tap asked for before the lines were named (the step's own act comes first): the lines take it at once
    if (a.hidden) { staticDots(L); if (a.dotLetters) dotLetters(L, a.dotLetters); return null; }
    // the opening is still (Admin, 4 Dec 2026): the named lines and their letters stand as they rest, all at once, never drawn in one by one
    L.named.forEach(function (nl) { nl.line.style.opacity = ''; nl.text.style.opacity = ''; });
    return null;
  },
  /* the named lines take a tap, for an answer on the picture: each line is Content Canvas's target · line, live (its band 44 units across,
     its hover and press its own), raising the board's own cc:act on the drawing, { interaction: 'pick', args: { part: the line's index } },
     so the step's expect judges it */
  tapLines: function (L, a) {
    a = a && typeof a === 'object' ? a : {};
    style2(); if (!L.named || !L.named.length) { L.wantTap = a; return null; } L.wantTap = false;
    L.want = Array.isArray(a.want) ? a.want.map(Number) : null; L.need = a.all && L.want && L.want.length > 1 ? L.want.slice() : null; L.got = [];
    // while live the lines stand in a layer first in the board (a tap's target before the parts under it, as the page and the keys find
    // it), in the anchored frame too (its transform, as CSS), so they stay on the picture (gap 6); back in the marks once the step ends
    if (!L.hiddenLines && !L.tapBox) { var box = document.createElement('div'); box.className = 'cc08-ai-layer cc08-ai-tap'; var svg = node('svg'); box.appendChild(svg);
      L.el.insertBefore(box, L.el.firstChild); L.tapBox = box; svg.style.transformOrigin = '0 0'; L.tapAnc = svg; anc(L); syncAnchor(L); }
    if (!L.hiddenLines) L.named.forEach(function (nl) {   // hidden lines take no tap of their own: the dots are the only targets
      var g = nl.line; g.setAttribute('data-live', ''); g.ccFo.classList.add('cc08-ai-tap'); if (!g.hasAttribute('data-verdict')) verdictOf(g, null); L.tapAnc.appendChild(held(L, g));
      if (g.ccTap) return; g.ccTap = true;
      var go = function () { if (g.hasAttribute('data-live') && ccSvg(L)) pickLine(L, nl.k); };
      // two named lines' bands overlap where the lines cross or run close (G4 Q17: a star's upright P crossed by T, P's middle lay under T's band): a tap goes to the line
      // nearest the finger, not to the band drawn last; a tap with no point (a key, a click sent to the line itself) is the line's own
      g.addEventListener('click', function (e) { var t = (e.clientX || e.clientY) ? nearestLine(L, e.clientX, e.clientY) : null; if (t && t !== nl && t.line.hasAttribute('data-live')) pickLine(L, t.k); else go(); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    raiseJudged(L);
    if (L.dots) dotsOn(L);
    return null;
  },
  /* the dots on the outline brought in again (Open · dots on the outline on a join_dots shape): the still dots fade in */
  dotsShow: function (L) { style2(); if (!L.ccDots || !L.ccDots.length) staticDots(L); var s = ccSvg(L), C = root.ContentCanvas; if (!s || !C || !C.fadeIn) return null;
    return Promise.resolve(C.fadeIn([].slice.call(s.querySelectorAll('[data-cc-part="dot-hit"]')), { sound: false })).catch(function () { }); },
  untapLines: function (L) { L.wantTap = false; L.dots = false; L.dotsLive = false; if (L.firstDot != null) { L.firstDot = null; setDots(L, L.ccDots, []); } L.want = null; L.need = null; L.got = [];
    (L.named || []).forEach(function (nl) { var g = nl.line; if (!g.hasAttribute('data-live')) return; g.removeAttribute('data-live'); g.ccFo.classList.remove('cc08-ai-tap'); if (!g.hasAttribute('data-verdict')) verdictOf(g, null); anc(L).appendChild(held(L, g)); });
    raiseJudged(L);
    if (L.tapBox) { L.tapBox.remove(); L.tapBox = null; L.tapAnc = null; } return null; },
  /* a named line drawn as a cut, from one end to the other (join_dots: the app joins the two dots; ai_proposed, KIT.128): a line already
     shown stays as it is */
  joinLine: function (L, a) {
    style2(); var nl = (L.named || []).filter(function (x) { return x.k === +a.line; })[0]; if (!nl) return null; addCut(L, nl.k); if (nl.shown) return null;
    var C = root.ContentCanvas, h = a.tool && nl.line.querySelector('.cc-target-line');
    if (h && C && C.toolCut) { nl.shown = true; nl.flash = false; verdictOf(nl.line, null); nl.line.style.opacity = 1; return Promise.resolve(C.toolCut(h, { tool: a.tool, material: 'paper' })).catch(function () { }); }   // Content Canvas's cutting tool travels the line as it draws
    return reveal(L, nl, null);
  },
  /* dots on the whole's sides (ai_proposed, KIT.128, 4 Dec 2026; G4 Q790.4 S6): the ends of the named lines, where they meet the outline
     (a side's middle, a corner), each a tap target; the child joins two dots, and a pair that are the two ends of a named line picks that
     line (cc:act pick, as a tap on the line); any other pair is a wrong pick (part -1). The lines stay tappable too */
  tapDots: function (L, a) { L.dots = true; return PIECES.tapLines(L, a); },
  /* fold over a named line (Content Canvas's foldOver on its handle): the line turns green when the two sides cover each other exactly; when
     not, it is marked red and the part that sticks out (and the part left uncovered) is shown; then it opens again (unfoldOver) unless kept */
  fold: function (L, a) {
    style2(); var h = handle(L), el = L.el, k = +a.line || 0; if (!h) return null;
    var pre = L.folded != null && L.folded !== k ? PIECES.unfold(L) : Promise.resolve();
    // a hidden line (join_dots) is given to Content Canvas to fold over (its lines are only those cut so far); a fold on one not cut is
    // taken back as it opens
    var ci = L.ccMap && L.ccMap[k] != null ? L.ccMap[k] : k, hid = L.hiddenLines && L.coords; if (hid) { if (L.cutKs.indexOf(k) < 0) { addCut(L, k); L.tmpFold = k; } ci = L.cutKs.indexOf(k); }
    /* the line folded over is found among Content Canvas's lines by its geometry (KIT.128, 5 Dec 2026): Content Canvas holds only the lines
       that run right across the whole (a line drawn part way is the layer's), only some of them (See it done's right path, the lines kept),
       or the given cuts as across / down; a cut given as across / down (a grid, a.asLines) is given to it as lines first, the same parts */
    var want = !hid && (a.at || (L.allLines || [])[k]), find = function () { var cl = ccLines(L); for (var j = 0; j < cl.length; j++) if (want && cl[j].every(function (x, i) { return Math.abs(x - want[i]) < 0.6; })) return j; return -1; };
    return pre.then(function () { if (L.folded === k) return null; dimOthers(L, k, true);
      if (want && find() < 0 && Array.isArray(a.asLines)) { try { h.update({ values: Object.assign({ lines: a.asLines, across: [], down: [] }, a.asFaces ? { outline: 'pieces', faces: a.asFaces } : {}) }); } catch (e) { } }
      if (want && find() >= 0) ci = find();
      return h.interact('foldOver', { line: ci }); }).then(function () {
      // the verdict: the widget's own measure where it gives one (a.cover: the sides of the line laid on each other, sampled), else
      // Content Canvas's (data-cc-cover), which misjudges some traced outlines (G4 Q21's rhombus on its diagonal)
      L.folded = k; var s = ccSvg(L), cover = a.cover != null ? !!a.cover : !!s && s.dataset.ccCover === 'true'; cutMark(L, k);
      // a.mark 'covers' (the step's verdict: it folds exactly, but is not one of the answer's lines): no tick, no cross; Content Canvas's
      // selected look while folded, its standing look again once open
      if (cover && a.mark === 'covers') { neutral(L, k, true); L.neutralK = k; tried(L, k, null); } else { mark(L, k, cover ? 'correct' : 'wrong'); tried(L, k, cover ? 'correct' : 'wrong'); }
      if (!cover && s && !seeing(el)) { var g = ccGroup(L), flap = s.querySelector('[data-cc-part="flap"]'), face = flap && flap.querySelector('[data-cc-part="flap-face"]'), edge = s.querySelector('[data-cc-part="edge"]');
        if (g && face && edge) { var fd = face.getAttribute('d'), tf = flap.getAttribute('transform'), sd = edge.getAttribute('d');
          L.misfit = [g]; var a1 = outside(g, fd, tf, sd, null), a2 = outside(g, sd, null, fd, tf); return Promise.all([fadeIn(a1, el), fadeIn(a2, el)]); } }
      return null;
    }).then(function () { return wait(ms(el, '--cc-hold', 900) || 0); }).then(function () { return a.open === false ? null : PIECES.unfold(L); });
  },
  /* a fold kept folded, and the next made on the paper as it lies (Content Canvas's foldKept; G4 Q203): the layer's own lines and letters
     leave while the paper lies folded (the dots ride their layers, Content Canvas), and come back once it is flat again, every crease kept (unfoldKept) */
  foldKeep: function (L, a) {
    var h = handle(L); if (!h || !a.at) return null; style2();
    (L.named || []).forEach(function (nl) { [nl.line, nl.text].forEach(function (n) { n.style.opacity = '0'; }); });
    // a.mark (the step's verdict, kept fold on an answer line): its line and letter take the tick a single fold gives, shown once open
    if (a.mark) { mark(L, +a.line, a.mark); tried(L, +a.line, a.mark); }
    return Promise.resolve(h.interact('foldKept', { line: a.at.slice() })).then(function () { return wait(ms(L.el, '--cc-hold', 900) || 0); });
  },
  /* the folded shape coloured while the paper lies kept folded (G4 Q820): Content Canvas draws the packet as its layers and hides the parts'
     tints until it is open, so every layer of the packet takes the group's hue (the tint Content Canvas keeps shows once it opens) */
  keptTint: function (L, a) {
    var s = ccSvg(L); if (!s || !a.hue) return null;
    var ls = [].slice.call(s.querySelectorAll('[data-cc-part="layer"]')); if (!ls.length) return null;
    ls.forEach(function (n) { n.setAttribute('data-hue', a.hue); n.setAttribute('fill', 'var(--cc-fill2)'); n.setAttribute('data-wx-kept-tint', ''); });
    L.keptTint = { hue: a.hue, faces: a.faces || [] };
    return Promise.all(ls.map(function (n) { return fadeIn(n, L.el); }));
  },
  unfoldKeep: function (L, a) {
    var h = handle(L); if (!h) return null;
    var folds = function () { return ((h.getConfig().values || {}).keptFolds || []).length; };
    /* a folded shape coloured (keptTint): as the paper opens, the colour stays on the part that remained and the layers turn back plain,
       so the parts the folds bring back are not coloured (G4 Q820): the packet's layers lose the hue, the coloured parts are drawn over
       the paper, again after each fold opens (Content Canvas draws the paper anew), until it is flat and its own tint shows them */
    var kt = L.keptTint, over = function () { var s = ccSvg(L); if (!s || !kt || !kt.faces.length) return;
      var ly = s.querySelector('[data-cc-part="layer"]');   // the paper's own layer, Content Canvas's drawing: its copy draws each coloured part
      [].slice.call(s.querySelectorAll('[data-wx-kept-tint]')).forEach(function (n) { n.removeAttribute('data-hue'); n.removeAttribute('data-wx-kept-tint'); n.setAttribute('fill', 'var(--cc-surface)'); });
      if (s.querySelector('[data-wx-kept-over]') || !ly) return;
      kt.faces.forEach(function (F) { var d = 'M' + F.map(function (q) { return q[0] + ' ' + q[1]; }).join('L') + 'Z';
        var e = ly.cloneNode(false); ['data-cc-part', 'transform', 'class', 'style'].forEach(function (k) { e.removeAttribute(k); }); var at = { d: d, fill: 'var(--cc-fill2)', 'data-hue': kt.hue, stroke: 'var(--cc-ink)', 'stroke-width': 2, 'stroke-linejoin': 'round', 'pointer-events': 'none', 'data-wx-kept-over': '' };
        Object.keys(at).forEach(function (k) { e.setAttribute(k, at[k]); }); s.appendChild(e); }); };
    var one = function () { var n = folds(); if (!n) return Promise.resolve(); over();
      return Promise.resolve(h.interact('unfoldKept', {})).then(function () { return a.all && folds() < n ? one() : null; }); };
    return one().then(function () { if (kt && !folds()) { L.keptTint = null; var s0 = ccSvg(L); if (s0) [].slice.call(s0.querySelectorAll('[data-wx-kept-over]')).forEach(function (n) { n.remove(); }); }
      if (folds()) return; dimOthers(L, -1, false); (L.named || []).forEach(function (nl) { if (L.hiddenLines && !nl.shown) return; if (!(L.away && L.away[nl.k])) [nl.line, nl.text].forEach(function (n) { n.style.opacity = ''; }); }); });
  },
  unfold: function (L) {
    if (L.pfold) return closePart(L);   // a part turned over a line drawn part way (foldPartial) opens again
    var h = handle(L); if (!h || L.folded == null) return null;
    return clearMisfit(L).then(function () { return h.interact('unfoldOver', {}); }).then(function () { L.folded = null; L.unfoldedAt = Date.now(); dimOthers(L, -1, false);
      if (L.neutralK != null) { neutral(L, L.neutralK, false); L.neutralK = null; }   // a fold marked 'covers' stands plain again once open
      if (L.tmpFold != null) { L.cutKs = L.cutKs.filter(function (x) { return x !== L.tmpFold; }); L.tmpFold = null; setCuts(L); } });
  },
  /* keep the lines that make halves: they stay marked right, the others leave with their letters */
  keepLines: function (L, a) {
    var right = (a.right || []).map(Number), out = [];
    (L.named || []).forEach(function (nl) { if (right.indexOf(nl.k) >= 0) { mark(L, nl.k, 'correct'); if (L.hiddenLines) addCut(L, nl.k); }   // a hidden line kept is cut along
      else if (!L.hiddenLines) { out.push(fadeOut(nl.line, L.el));
        // a.named (keep on the lines the move names): the line leaves with its letter and its mark, and they stay away (L.away) unless the
        // line is drawn again (names); without it a line tried keeps its letter and cross to the end (B193)
        if (a.named) { if (L.tried) delete L.tried[nl.k]; (L.away = L.away || {})[nl.k] = true; }
        if (a.named || !(L.tried && L.tried[nl.k] && (L.named || []).length > 1)) out.push(fadeOut(nl.text, L.el)); } });
    /* a line taken away leaves no trace (KIT.128, gap 9a): Content Canvas held every named line as a cut, so a faint edge stayed where it
       was. It is given the kept lines only (its parts then the ones they make), while nothing is coloured or shaded on the old parts */
    var h = handle(L), v = h && h.getConfig ? (h.getConfig().values || {}) : {};
    if (!L.hiddenLines && !a.partial && h && L.allLines && !(v.tints || []).length && !(v.shaded || []).length) {   // a.partial: lines drawn part way stand in the parts Content Canvas was given
      var kept = (L.named || []).map(function (nl) { return nl.k; }).filter(function (k) { return right.indexOf(k) >= 0; }).sort(function (x, y) { return x - y; });
      if (kept.length && kept.length < (v.lines || []).length) out.push(Promise.all(out.slice()).then(function () {
        try { h.update({ values: { lines: kept.map(function (k) { return L.allLines[k]; }) } }); L.ccMap = kept.reduce(function (o, k, i) { o[k] = i; return o; }, {}); } catch (e) { } }));
    }
    return Promise.all(out);
  },
  /* parts cut again: each cut drawn in turn across the part it cuts, by Content Canvas's cutThrough (its trail drawn in over --cc-morph,
     its snip; D9, 8 Dec 2026), a round's cuts together; the board then takes the parts as Content Canvas's pieces. The shape's lines are
     given back as they were once the cuts are in, so the pieces the board gives next carry no line twice */
  recut: function (L, a) {
    var h = handle(L), el = L.el; if (!h) return null; var gap = ms(el, '--cc-beat', 600) / 3, lines0 = ccLines(L).slice();
    // a.rounds (a grid cut corner to corner): each round's cuts drawn together, the rounds in turn; else each cut in turn
    var rounds = Array.isArray(a.rounds) && a.rounds.length ? a.rounds : (a.segs || []).map(function (sg) { return [sg]; });
    return rounds.reduce(function (pr, rd) { return pr.then(function () {
      return Promise.all(rd.map(function (sg) { return Promise.resolve(h.interact('cutThrough', { pts: [[sg[0], sg[1]], [sg[2], sg[3]]] })).catch(function () { }); }))   // a round's cuts together, each over --cc-morph (KIT.120)
        .then(function () { return wait(gap); }); }); }, Promise.resolve())
      .then(function () { try { h.update({ values: { lines: lines0 } }); } catch (e) { } });
  },
  /* a whole of a fraction chart folded along its one cut (ai_proposed, KIT.128; Admin, 4 Dec 2026, M07-A03): the right part, as paper seen
     from the back (Content Canvas's surface and ink), turns over the cut onto the other; the same width, the cut is marked right; else the
     part it leaves uncovered is shown and the cut marked wrong; held, then opened again. The
     cut's mark stays, so a row of wholes shows which fold covered */
  foldRow: function (L, a) {
    var r = +a.row || 0, cells = [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"][data-r="' + r + '"]')).map(function (n) { return L.rect(n); }).sort(function (x, y) { return x.x - y.x; });
    var k = a.cut != null ? +a.cut : 0; if (cells.length < 2 || !(k >= 0 && k < cells.length - 1)) return null;
    return foldPair(L, cells[k], cells[k + 1], 'x', a.open);
  },
  /* a part of a shape cut in strips turned over its cut onto the next part (ai_proposed, KIT.128; 3 or more strips, G4 Q37): only the two
     parts beside cut a.cut are compared, never the whole side (Content Canvas's foldOver lays the whole side over) */
  flipPart: function (L, a) {
    var s = ccSvg(L); if (!s) return null; var ax = a.axis === 'y' ? 'y' : 'x';
    // each part as it is (6 Dec 2026: a strip of a circle is no rectangle; G4 Q86), in reading order along the cuts; the cuts named in turn
    var cells = [].slice.call(s.querySelectorAll('[data-cc-part="cell"]')).map(function (n) { return { n: n, r: L.rect(n) }; }).sort(function (p, q) { return p.r[ax] - q.r[ax]; });
    var ks = (Array.isArray(a.cuts) ? a.cuts : [a.cut != null ? a.cut : 0]).map(Number).filter(function (k) { return k >= 0 && k < cells.length - 1; });
    return ks.reduce(function (pr, k) { return pr.then(function () { return flipCells(L, cells[k].n, cells[k + 1].n, ax, a.open, ks.length > 1); }); }, Promise.resolve());
  },
  /* a whole of a fraction chart in 3 or more parts: each cut named, in turn, its part turned over onto the next (flipCells; G4 Q859) */
  flipRow: function (L, a) {
    var r = +a.row || 0, cells = [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"][data-r="' + r + '"]')).filter(function (n) { return !L.box.contains(n); }).map(function (n) { return { n: n, r: L.rect(n) }; }).sort(function (p, q) { return p.r.x - q.r.x; });
    var ks = (a.cuts || [0]).map(Number).filter(function (k) { return k >= 0 && k < cells.length - 1; });
    return ks.reduce(function (pr, k) { return pr.then(function () { return flipCells(L, cells[k].n, cells[k + 1].n, 'x', a.open, ks.length > 1); }); }, Promise.resolve());
  },
  flipRows: function (L, a) { return inTurn(a.rows || [], function (x) { return PIECES.flipRow(L, { row: x.row, cuts: x.cuts, open: a.open }); }); },
  /* a round sheet folded in half, and in half again (ai_proposed, KIT.128): the sheet as paper (Content Canvas's surface and ink) stands
     over Content Canvas's round whole while it folds: each fold turns one half of what is left over the line through the middle onto
     the other half; then it opens again fold by fold, and the creases stay, dashed, on Content Canvas's whole, which is whole again under
     them (its parts the creases make). A.folds folds, the sheet in a.n parts at most */
  foldRound: function (L, a) {
    style2(); var el = L.el, cells = L.parts('cell'), box = L.whole(); if (!box || !cells.length) return null;
    var k = Math.max(1, +a.folds || 1), cx = box.x + box.w / 2, cy = box.y + box.h / 2, r = Math.min(box.w, box.h) / 2;
    var cc = cells[0].ownerSVGElement, d = ms(el, '--cc-morph', 420) * 1.6, ease = tok(el, '--cc-ease-move', 'ease'), gap = ms(el, '--cc-beat', 450) / 3;
    var pt = function (t) { var q = t * Math.PI / 180; return [R2(cx + r * Math.sin(q)), R2(cy - r * Math.cos(q))]; };
    var sector = function (a0, a1) { if (a1 - a0 >= 360) return 'M ' + (cx - r) + ' ' + cy + ' a ' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0 a ' + r + ' ' + r + ' 0 1 0 ' + -2 * r + ' 0 Z';
      var p0 = pt(a0), p1 = pt(a1); return 'M ' + cx + ' ' + cy + ' L ' + p0[0] + ' ' + p0[1] + ' A ' + r + ' ' + r + ' 0 ' + (a1 - a0 > 180 ? 1 : 0) + ' 1 ' + p1[0] + ' ' + p1[1] + ' Z'; };
    var g = node('g', {}); L.svg.appendChild(g); var base = node('path', { d: sector(0, 360), 'class': 'cc08-ai-laid' }); g.appendChild(base);
    // each fold: the packet [a0, a1] in halves at its middle m; the half before m turns over the line through m onto the half after it
    var spans = [[-90, 270]]; for (var j = 1; j < k; j++) { var s0 = spans[j - 1], m0 = (s0[0] + s0[1]) / 2; spans.push([m0, s0[1]]); }
    var flip = function (span, back) { var m = (span[0] + span[1]) / 2, beta = m - 90, flap = node('path', { d: sector(span[0], m), 'class': 'cc08-ai-laid' });
      flap.style.transformOrigin = cx + 'px ' + cy + 'px'; g.appendChild(flap); base.setAttribute('d', sector(back ? span[0] : m, span[1]));
      var A = 'rotate(' + beta + 'deg) scaleY(1) rotate(' + -beta + 'deg)', B = 'rotate(' + beta + 'deg) scaleY(-1) rotate(' + -beta + 'deg)';
      return anim(flap, back ? [{ transform: B }, { transform: A }] : [{ transform: A }, { transform: B }], d, ease).then(function () { flap.remove(); base.setAttribute('d', sector(back ? span[0] : m, span[1])); return wait(gap); }); };
    if (cc) cc.style.visibility = 'hidden';
    try { root.ContentCanvas.sfx.play('whoosh'); } catch (e) { }
    var pr = Promise.resolve(); spans.forEach(function (sp) { pr = pr.then(function () { return flip(sp, false); }); });
    pr = pr.then(function () { return wait(ms(el, '--cc-hold', 900) / 2 || 0); });
    spans.slice().reverse().forEach(function (sp) { pr = pr.then(function () { return flip(sp, true); }); });
    return pr.then(function () {
      if (cc) cc.style.visibility = ''; g.remove();
      // the creases: every line a fold made, through the middle, dashed, kept
      (L.creases || []).forEach(function (c) { c.remove(); }); L.creases = [];
      creasesOn(L, k, true);
      return null;
    });
  },
  /* a whole of the fraction chart folded like a napkin (ai_proposed, KIT.128): over Content Canvas's uncut whole, a sheet in the whole's
     own fill (read from Content Canvas's drawing) folds in half, and in half again (the right half over the middle onto the left), then
     opens fold by fold; while it lies open over the whole, Content Canvas's own cut of that whole (fraction.cut, its handle) gives it its
     parts under the sheet, and the sheet fades, leaving the whole in its parts where the creases were. Several wholes fold at once, each
     on its own (foldStrips) */
  foldStrip: function (L, a) {
    style2(); var el = L.el, r = +a.row || 0, h = handle(L);
    var u = el.querySelector('[data-cc-part="uncut"][data-r="' + r + '"]') || el.querySelector('[data-cc-part="row"][data-r="' + r + '"]'); if (!u || !h) return null;
    var R = L.rect(u), k = Math.max(1, +a.folds || 1), cs = getComputedStyle(u), fill = cs.fill && cs.fill !== 'none' && !/rgba\(.*,\s*0\)$/.test(cs.fill) && cs.fill !== 'transparent' ? cs.fill : 'var(--cc-surface2)', stroke = cs.stroke && cs.stroke !== 'none' ? cs.stroke : 'var(--cc-ink)';
    var d = ms(el, '--cc-morph', 420) * 1.4, ease = tok(el, '--cc-ease-move', 'ease'), gap = ms(el, '--cc-beat', 450) / 3;
    var g = node('g', {}); L.svg.appendChild(g);
    var sheet = function (x0, x1) { var n = node('rect', { x: x0, y: R.y, width: Math.max(0, x1 - x0), height: R.h }); n.style.fill = fill; n.style.stroke = stroke; n.style.strokeWidth = '2'; return n; };
    var base = sheet(R.x, R.x + R.w); g.appendChild(base);
    var spans = [[R.x, R.x + R.w]]; for (var j = 1; j < k; j++) { var s0 = spans[j - 1]; spans.push([s0[0], (s0[0] + s0[1]) / 2]); }
    var flip = function (sp, back) { var m = (sp[0] + sp[1]) / 2, flap = sheet(m, sp[1]); flap.style.transformOrigin = m + 'px ' + (R.y + R.h / 2) + 'px'; g.appendChild(flap);
      base.setAttribute('width', (back ? sp[1] : m) - sp[0]);
      return anim(flap, back ? [{ transform: 'scaleX(-1)' }, { transform: 'scaleX(1)' }] : [{ transform: 'scaleX(1)' }, { transform: 'scaleX(-1)' }], d, ease).then(function () { flap.remove(); base.setAttribute('width', (back ? sp[1] : m) - sp[0]); return wait(gap); }); };
    try { root.ContentCanvas.sfx.play('whoosh'); } catch (e) { }
    var pr = Promise.resolve(); spans.forEach(function (sp) { pr = pr.then(function () { return flip(sp, false); }); });
    pr = pr.then(function () { return wait(ms(el, '--cc-hold', 900) / 2 || 0); });
    spans.slice().reverse().forEach(function (sp) { pr = pr.then(function () { return flip(sp, true); }); });
    return pr.then(function () {   // open: the creases dashed on the sheet, the whole cut under it, then the sheet fades
      for (var i = 1, n = Math.pow(2, k); i < n; i++) { var x = R.x + R.w * i / n; g.appendChild(node('line', { x1: x, y1: R.y, x2: x, y2: R.y + R.h, 'class': 'cc08-ai-crease' })); }
      return wait(gap * 2).then(function () { return Promise.resolve(h.interact('cut', { row: r, tool: a.tool || 'auto' })).catch(function () { }); });
    }).then(function () { return fadeOut(g, el); });
  },
  foldStrips: function (L, a) { return Promise.all((a.rows || []).map(function (r) { return PIECES.foldStrip(L, { row: r, folds: a.folds && a.folds[r], tool: a.tool }); })); },
  /* a round sheet's creases drawn still, as the board opens (a.folds folds): the sheet given opened at its creases */
  creases: function (L, a) { style2(); creasesOn(L, Math.max(1, +a.folds || 1), false); return null; },
  /* the ways already had, on a shape with named lines (ai_proposed, KIT.128; M07-A04, NEW-G4-790.4-S6: Meena's middle lines): a copy of the
     whole beside it, the same size where the board has room, each cut a way already had (a.ways: lists of lines in the whole's unit box),
     in Content Canvas's surface and ink; kept for a part laid onto it (layHadShape) */
  hadWay: function (L, a) {
    style2(); var w = wholeA(L), el = L.el; if (!w) return null; (L.had || []).forEach(function (h) { h.g.remove(); }); L.had = []; L.hadA = Object.assign({}, a, { opening: true });
    var ways = a.ways || [], n = ways.length; if (!n) return null; var R = el.getBoundingClientRect(), gap = 24;
    // beside it, clear of a named line's letter at its left end (the line runs 16 past the outline, its letter 16 further: Content Canvas's units)
    var P0 = ccPx(L), lead = Math.max(44, (P0 ? Math.abs(P0.m[0]) : 1) * 32 + 24);
    // the layer's own left and top edge, as seen now, in the frame the drawing is anchored in
    var edge = unanchor(L, { x: 0, y: 0, w: 0, h: 0 }), room = Math.max(0, w.x - edge.x - lead - gap * n), sz = Math.min(1, room / (n * w.w)), cw = w.w * sz, ch = w.h * sz;
    L.hadT = L.T ? L.T.slice() : null;
    if (cw < 40) { sz = Math.min(1, Math.max((w.y - edge.y - 30) / w.h, 64 / w.w)); cw = w.w * sz; ch = w.h * sz; }   // never so small it reads as broken fragments (G4 Q28)
      // no room beside it: above it
    var beside = room / n >= 40;
    ways.forEach(function (lines, k) {
      var x = beside ? w.x - lead + gap - (n - k) * (cw + gap) : w.x + w.w / 2 - (n * cw + (n - 1) * gap) / 2 + k * (cw + gap), y = beside ? w.y + (w.h - ch) / 2 : Math.max(edge.y + 4, w.y - ch - 24);
      // Content Canvas's own figure · cut-shape, the whole's outline cut by the way's lines, made with createComponent at that size (D9,
      // 8 Dec 2026), in the anchored frame, so it moves and scales with the drawing
      var g = hadBox(L, x, y, cw, ch, lines); if (!g) return; L.had.push({ g: g, box: { x: x, y: y, w: cw, h: ch }, lines: lines });
      if (!a.opening) fadeIn(g, el);
    });
    return null;
  },
  /* a part laid onto a part of a way already had (ai_proposed, KIT.128): a copy of the shape's part (Content Canvas's own piece, its
     outline) glides onto the had copy's part (on: its place, row by row), turned (turn, degrees) or turned over (flip), keeping its own
     size where the copy is drawn the same size; the verdict is measured, the two outlines laid on each other and sampled: it covers
     (marked right: a way already had) or not (left dashed: a new way) */
  layHadShape: function (L, a) {
    // a.way: which way already had (0 first; KIT.128, gap 3: it was always the first)
    // the whole's box from its outline (Content Canvas's edge), never the union of its parts: parts moved apart (kcut) widen that union
    style2(); L.hadLaid = true; var el = L.el, s = ccSvg(L), P = ccPx(L), w = edgeBoxA(L) || wholeA(L), H = (L.had || [])[Math.max(0, Math.min((L.had || []).length - 1, +a.way || 0))]; if (!s || !P || !w || !H) return null;
    var cell = partCell(L, s, +a.part || 0); if (!cell) return null;
    var nums = (cell.getAttribute('d') || '').match(/-?[\d.]+/g) || [], poly = []; for (var i = 0; i + 1 < nums.length; i += 2) { var q = P.at(+nums[i], +nums[i + 1]); poly.push([(q[0] - w.x) / w.w, (q[1] - w.y) / w.h]); }
    if (poly.length < 3) return null;
    /* measured on the true outlines (KIT.128, gap 4): the whole's box is A wide to 1 high (A its width over its height), so a quarter turn of a
       half of a rectangle is a quarter turn of that half's real outline, never of a square's */
    var A = w.w / w.h, U = function (q) { return [q[0] * A, q[1]]; };
    // the had copy's parts: the box split by its lines, each sample point placed by its side of every line, the parts row by row
    var side = function (x, y) { return H.lines.map(function (l) { return ((l[2] - l[0]) * (y - l[1]) - (l[3] - l[1]) * (x - l[0])) > 0 ? 1 : 0; }).join(''); };
    var N = 64, regs = {}; for (var gx = 0; gx < N; gx++) for (var gy = 0; gy < N; gy++) { var x = (gx + 0.5) / N, y = (gy + 0.5) / N, k = side(x, y); (regs[k] = regs[k] || []).push([x, y]); }
    var list = Object.keys(regs).map(function (k) { var pts = regs[k], cx = 0, cy = 0; pts.forEach(function (q) { cx += q[0]; cy += q[1]; }); return { k: k, pts: pts, c: [cx / pts.length, cy / pts.length] }; })
      .sort(function (p1, p2) { return Math.abs(p1.c[1] - p2.c[1]) > 0.05 ? p1.c[1] - p2.c[1] : p1.c[0] - p2.c[0]; });
    var T = list[Math.max(0, Math.min(list.length - 1, +a.on || 0))]; if (!T) return null;
    var pu = poly.map(U), pc = pu.reduce(function (o, q) { return [o[0] + q[0] / pu.length, o[1] + q[1] / pu.length]; }, [0, 0]), tcU = U(T.c), t = (+a.turn || 0) * Math.PI / 180, fl = a.flip ? -1 : 1;
    var moved = pu.map(function (q) { var dx = (q[0] - pc[0]) * fl, dy = q[1] - pc[1]; return [tcU[0] + dx * Math.cos(t) - dy * Math.sin(t), tcU[1] + dx * Math.sin(t) + dy * Math.cos(t)]; });
    /* laid exactly on the outline (KIT.128, gap 9b): the part's corner on the way's part's corner, its bottom on that part's bottom edge and its
       left on its left edge, so a part that does not fit stands past it upward, never down onto the shape under the copies; a part that
       covers lands where it did (the two boxes are the same) */
    var bb = function (V) { return V.reduce(function (o, q) { return [Math.min(o[0], q[0]), Math.min(o[1], q[1]), Math.max(o[2], q[0]), Math.max(o[3], q[1])]; }, [1e9, 1e9, -1e9, -1e9]); };
    var mB = bb(moved), tB = bb(T.pts.map(U)), sh = [tB[0] - mB[0], tB[3] - mB[3]]; if (Math.abs(sh[0]) < 0.02) sh[0] = 0; if (Math.abs(sh[1]) < 0.02) sh[1] = 0;
    moved = moved.map(function (q) { return [q[0] + sh[0], q[1] + sh[1]]; });
    var inPoly = function (V, x, y) { var c = false; for (var i = 0, j = V.length - 1; i < V.length; j = i++) { var a1 = V[i], b1 = V[j]; if ((a1[1] > y) !== (b1[1] > y) && x < a1[0] + (y - a1[1]) * (b1[0] - a1[0]) / (b1[1] - a1[1])) c = !c; } return c; };
    // sampled over a frame round both the box and the part laid (a turned part may stand past the box)
    var bx = moved.reduce(function (o, q) { return [Math.min(o[0], q[0]), Math.min(o[1], q[1]), Math.max(o[2], q[0]), Math.max(o[3], q[1])]; }, [0, 0, A, 1]);
    var bad = 0, tot = 0, M = 96; for (var ix = 0; ix < M; ix++) for (var iy = 0; iy < M; iy++) { var X = bx[0] + (ix + 0.5) * (bx[2] - bx[0]) / M, Y = bx[1] + (iy + 0.5) * (bx[3] - bx[1]) / M, inB = X >= 0 && X <= A && Y >= 0 && Y <= 1, inT = inB && side(X / A, Y) === T.k, inM = inPoly(moved, X, Y); if (inT || inM) { tot++; if (inT !== inM) bad++; } }
    var covers = tot > 0 && bad / tot < 0.04; L.lastCover = covers; (L.lastCovers = L.lastCovers || []).push(covers);
    // drawn: the part's outline at the whole's place, glided onto the had copy (its scale the copy's: 1 where drawn the same size)
    var sc = H.box.w / w.w, toPx = function (q) { return [H.box.x + q[0] * H.box.w, H.box.y + q[1] * H.box.h]; };
    var from = poly.map(function (q) { return [w.x + q[0] * w.w, w.y + q[1] * w.h]; }), d0 = 'M' + from.map(function (q) { return q.join(' '); }).join('L') + 'Z';
    var laid = node('path', { d: d0, 'class': 'cc08-ai-laid', 'data-way': +a.way || 0 }); anc(L).appendChild(laid);
    var pcPx = poly.reduce(function (o, q) { return [o[0] + q[0] / poly.length, o[1] + q[1] / poly.length]; }, [0, 0]);
    var fc = [w.x + pcPx[0] * w.w, w.y + pcPx[1] * w.h], tc = toPx([T.c[0] + sh[0] / A, T.c[1] + sh[1]]); laid.style.transformOrigin = fc[0] + 'px ' + fc[1] + 'px';
    var to = 'translate(' + (tc[0] - fc[0]) + 'px,' + (tc[1] - fc[1]) + 'px) rotate(' + (+a.turn || 0) + 'deg) scale(' + (fl * sc) + ',' + sc + ')';
    return anim(laid, [{ transform: 'translate(0px,0px) rotate(0deg) scale(1,1)' }, { transform: to }], ms(el, '--cc-morph', 420) * 2, tok(el, '--cc-ease-move', 'ease'))
      .then(function () { if (covers || !seeing(el)) { laid.setAttribute('data-verdict', covers ? 'correct' : 'wrong'); try { root.ContentCanvas.judge(laid, covers ? 'correct' : 'wrong', { sound: false }); } catch (e) { } } return wait(ms(el, '--cc-hold', 900) || 0); });   // Content Canvas's paint (was Books' green edge, or a dashed one)
  },
  foldRows: function (L, a) { return inTurn(a.rows || [], function (r) { return PIECES.foldRow(L, { row: r, open: a.open }); }); },
  /* one part laid on another: a copy of the part glides onto the other's middle; same size, it is marked right; not, what is left over
     (of either) is shown, then the copy leaves */
  layOn: function (L, a) {   // Content Canvas's layPiece (cut-shape): the part glides onto the other, its ghost dotted, and the shape says cover or gap (D9)
    var h = handle(L); if (!h) return null; var el = L.el;
    return lay(h, { part: +a.from || 0, onto: a.to != null ? +a.to : 1 }).then(function () { return wait(ms(el, '--cc-hold', 900) * 2 || 0); })
      .then(function () { return a.stay ? null : unlay(h); });
  }
});
/* ---- a part folded over a line drawn part way, and a part turned and laid on another (ai_proposed, KIT.128, 6 Dec 2026; G4 Q37: three
   tall strips A, B, C over a strip D lying along the bottom). Content Canvas's foldOver lays a whole side over a line right across the
   shape, so over a cut that stops part way the one part is laid over the line (layPiece, flip: the line); a part laid on another is
   lifted, turned in place and laid, never slid (FRAME.18: layPiece, turn, flip, at). Content Canvas draws the move, the dotted ghost and
   the verdict (cover or gap) since 8 Dec 2026 (D9); the widget's own measure (CC08AI.partFold, CC08AI.layTurn) still judges the line ---- */
function dOf(V) { return 'M' + V.map(function (q) { return R2(q[0]) + ' ' + R2(q[1]); }).join('L') + 'Z'; }
// Content Canvas's part whose outline holds the middle of polygon V (its frame), with its tints and its name
/* a point inside polygon V: its centroid (by area), else its vertices' mean, else a point sampled inside (a piece cut by a zigzag is not
   convex: its middle by area may stand outside it) */
function midIn(V) {
  var A = 0, X = 0, Y = 0; for (var i = 0; i < V.length; i++) { var a = V[i], b = V[(i + 1) % V.length], k = a[0] * b[1] - b[0] * a[1]; A += k; X += (a[0] + b[0]) * k; Y += (a[1] + b[1]) * k; }
  var c = A ? [X / (3 * A), Y / (3 * A)] : null; if (c && inPoly(V, c[0], c[1])) return c;
  var m = V.reduce(function (o, q) { return [o[0] + q[0] / V.length, o[1] + q[1] / V.length]; }, [0, 0]); if (inPoly(V, m[0], m[1])) return m;
  var bb = boxOf(V); for (var u = 1; u < 12; u++) for (var v = 1; v < 12; v++) { var x = bb[0] + (bb[2] - bb[0]) * u / 12, y = bb[1] + (bb[3] - bb[1]) * v / 12; if (inPoly(V, x, y)) return [x, y]; }
  return m;
}
function partOf(s, V) {
  var c = midIn(V);
  var cell = [].slice.call(s.querySelectorAll('[data-cc-part="cell"]')).filter(function (n) { return inPoly(polyOf(n), c[0], c[1]); })[0]; if (!cell) return null;
  var i = cell.getAttribute('data-i');
  return { cell: cell, i: i, tints: [].slice.call(s.querySelectorAll('[data-cc-part="tint"][data-i="' + i + '"]')), names: [].slice.call(s.querySelectorAll('[data-cc-part="piece-name"][data-i="' + i + '"]')) };
}
// Content Canvas's layPiece and unlay on the model (figure · cut-shape), through the board's handle; a lay it refuses plays nothing
function lay(h, o) { try { return Promise.resolve(h.interact('layPiece', o)).catch(function () { }); } catch (e) { return Promise.resolve(); } }
function unlay(h) { try { return Promise.resolve(h.interact('unlay', {})).catch(function () { }); } catch (e) { return Promise.resolve(); } }
function closePart(L) {
  var F = L.pfold; if (!F) return Promise.resolve(); L.pfold = null;
  return unlay(F.h).then(function () { dimOthers(L, -1, false); });
}
Object.assign(PIECES, {
  /* a part turned over a line drawn part way onto the part beside it (CBFDW08.js fold, on a line drawn part way): a.from the part that turns
     (its polygon in Content Canvas's frame), a.turned where it lands, a.to the part it lands on, a.at the line, a.cover the verdict */
  foldPartial: function (L, a) {
    style2(); var s = ccSvg(L), el = L.el; if (!s || !ccPx(L) || !a.from || !a.at) return null;
    return closePart(L).then(function () {
      // Content Canvas's layPiece, turned over the line (flip: the line): the part folds onto the part beside it, its ghost dotted, and the
      // shape says cover or gap (D9, 8 Dec 2026); the verdict on the named line stays the widget's (a.cover)
      var h = handle(L), pt = partOf(s, a.from), to = a.to ? partOf(s, a.to) : null; if (!h || !pt) return null;
      dimOthers(L, a.line, true); L.pfold = { h: h };
      return lay(h, { part: +pt.i, onto: to ? +to.i : +pt.i, flip: a.at.slice(0, 4) }).then(function () { mark(L, a.line, a.cover ? 'correct' : 'wrong'); })
        .then(function () { return wait(ms(el, '--cc-hold', 900) || 0); }).then(function () { return a.open === false ? null : closePart(L); });
    });
  },
  /* a part lifted, turned in place and laid on another (CBFDW08.js layturn): a.from the part, a.centre its middle, a.turn degrees, a.flip
     turned over, a.shift the glide after the turn, a.laid where it lands, a.to the part it is laid on, a.cover the verdict; held, then it
     goes back to its place (unless a.stay) */
  layTurn: function (L, a) {
    style2(); var s = ccSvg(L), P = ccPx(L), el = L.el; if (!s || !P || !a.from) return null;
    // Content Canvas's layPiece: the part lifts, turns (turn) or turns over (flip) and glides to its place on the other (at), its ghost dotted,
    // and the shape says cover or gap (D9, 8 Dec 2026); held, then laid back (unlay) unless it stays
    var h = handle(L), pt = partOf(s, a.from), to = a.to ? partOf(s, a.to) : null; if (!h || !pt) return null;
    // where Content Canvas puts the part's middle (its area centroid, as it measures a piece) so the part lands where the widget lays it:
    // the widget turns about the vertices' mean c and shifts by sh; Content Canvas turns about the centroid m, so m lands at R·S(m - c) + c + sh
    var F = a.from, A2 = 0, MX = 0, MY = 0; F.forEach(function (q, i) { var r = F[(i + 1) % F.length], k = q[0] * r[1] - r[0] * q[1]; A2 += k; MX += (q[0] + r[0]) * k; MY += (q[1] + r[1]) * k; });
    var m = A2 ? [MX / (3 * A2), MY / (3 * A2)] : a.centre, c = a.centre, sh = a.shift || [0, 0], t = (+a.turn || 0) * Math.PI / 180, sx = a.flip ? -1 : 1, vx = (m[0] - c[0]) * sx, vy = m[1] - c[1];
    var at = [R2(c[0] + sh[0] + vx * Math.cos(t) - vy * Math.sin(t)), R2(c[1] + sh[1] + vx * Math.sin(t) + vy * Math.cos(t))];
    return lay(h, { part: +pt.i, onto: to ? +to.i : +pt.i, turn: +a.turn || 0, flip: !!a.flip, at: at })
      .then(function () { bareMark(L, a); return wait((ms(el, '--cc-hold', 900) || 0) * 2); })
      .then(function () { if (!a.stay) bareClear(L); return a.stay ? null : unlay(h); });
  }
});
/* what a part laid on another leaves bare of it, marked (AI proposed, KIT.128, 13 Dec 2026; G4 Q81, the bottom strip turned a quarter onto
   the tall strip C: at the book's 4:5.2 it covers all of C but a strip 5 units wide along its right edge, and laid white on white the
   "does not cover" could not be seen, the strip read as a sliver at the square's edge). Where the lay leaves some of the other bare
   (a.leaves), that bare part is filled in Content Canvas's wrong-mark ink, faint, edged dashed as a whole a lay leaves a gap on
   (layCopies' fill-verdict), under the part laid; it goes as the part is laid back. a.to and a.laid are in Content Canvas's frame */
function clipHalf(V, a, b, keepLeft) {   // V clipped to the side of line a->b (left: cross > 0)
  var side = function (q) { var c = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]); return keepLeft ? c : -c; }, out = [];
  for (var i = 0; i < V.length; i++) { var p = V[i], q = V[(i + 1) % V.length], sp = side(p), sq = side(q);
    if (sp >= 0) out.push(p); if ((sp >= 0) !== (sq >= 0)) { var t = sp / (sp - sq); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }
  return out;
}
function polyArea(V) { var s = 0; for (var i = 0; i < V.length; i++) { var u = V[i], v = V[(i + 1) % V.length]; s += u[0] * v[1] - u[1] * v[0]; } return s / 2; }
function bareOf(to, laid) {   // to less laid (laid convex): the pieces of to outside each edge of laid in turn
  var C = laid.slice(); if (polyArea(C) < 0) C.reverse(); var rest = to.slice(), out = [];
  for (var i = 0; i < C.length && rest.length >= 3; i++) { var a = C[i], b = C[(i + 1) % C.length], o = clipHalf(rest, a, b, false); if (o.length >= 3 && Math.abs(polyArea(o)) > 0.5) out.push(o); rest = clipHalf(rest, a, b, true); }
  return out;
}
function bareDraw(L, a) {
  var s = ccSvg(L), C = root.ContentCanvas; if (!s || !C || !C.svgNode || s.querySelector('[data-cc-part="lay-bare"]')) return;
  var laid = [].slice.call(s.querySelectorAll('[data-cc-part="laid"]')).pop(), at = laid ? laid.parentNode : s, whole = Math.abs(polyArea(a.to)) || 1;
  bareOf(a.to, a.laid).filter(function (V) { return Math.abs(polyArea(V)) > 0.01 * whole; }).forEach(function (V) {
    var n = C.svgNode('path', { d: dOf(V), fill: 'var(--cc-wrong-mark)', 'fill-opacity': 0.28, stroke: 'var(--cc-wrong-mark)', 'stroke-width': 2, 'stroke-dasharray': '6 4', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none', 'data-cc-part': 'lay-bare', 'aria-hidden': 'true' });
    if (laid) at.insertBefore(n, laid); else at.appendChild(n); });
}
// drawn again while the lay is held: the board may draw its figure again meanwhile (its fit, a card's own redraw), and the mark with it
function bareMark(L, a) {
  bareClear(L); if (!a || !a.leaves || !Array.isArray(a.to) || !Array.isArray(a.laid)) return;
  bareDraw(L, a); if (typeof MutationObserver !== 'function') return;
  var mo = new MutationObserver(function () { bareDraw(L, a); }); mo.observe(L.el, { childList: true, subtree: true }); L.bare = mo;
}
/* shape_parts gone (CBFDW08 v50, AI proposed, KIT.128): a piece eaten stands as a gap: its cell keeps its place, unfilled, edged in the
   muted ink dashed, taking no tap, and the whole's edge leaves it out; painted again whenever Content Canvas draws the figure again */
function goneDraw(L, a) {
  var s = ccSvg(L); if (!s) return; var off = {};
  (a.parts || []).forEach(function (i) { off[i] = true; var c = s.querySelector('[data-cc-part="cell"][data-i="' + i + '"]'); if (!c || c.getAttribute('data-cc-gone')) return;
    c.setAttribute('data-cc-gone', '1'); c.setAttribute('fill', 'none'); c.setAttribute('stroke', 'var(--cc-muted)'); c.setAttribute('stroke-dasharray', '6 5');
    c.setAttribute('pointer-events', 'none'); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('role'); c.removeAttribute('tabindex'); c.classList.remove('cc-svg-button'); });
  var e = s.querySelector('[data-cc-part="edge"]'), d = (a.faces || []).filter(function (_, i) { return !off[i]; }).map(dOf).join(' ');
  if (e && d && e.getAttribute('d') !== d) e.setAttribute('d', d);
}
function bareClear(L) { if (L.bare) { L.bare.disconnect(); L.bare = null; } var s = ccSvg(L); if (s) [].slice.call(s.querySelectorAll('[data-cc-part="lay-bare"]')).forEach(function (n) { n.remove(); }); }
/* ---- taps on a whole not yet cut through (ai_proposed, KIT.128, 4 Dec 2026; G4 Q798.3 R6, CBSE 426557): Content Canvas lets a whole's
   parts take the child's shade only once the whole is cut through (bindShade skips values.whole), and a tap on a whole cut part-way
   cuts its nearest score line (bindSlice). On a step the child answers by tapping such a whole, a target stands over each finest part
   (a count: over each piece the cuts so far make); a tap raises the board's own cc:act shade for the parts of the piece tapped, one after
   another, so a big piece is taken whole and each part is judged by the step's expect. Part numbers are the finest parts, from 0 ---- */
// the pieces the cuts so far make, each a list of finest parts: a bar's cuts are its score lines 1 … n-1 (line b between parts b-1 and b),
// a circle's its radii 0 … n-1 (radius i starts part i); a whole cut through, or drawn in its parts, is one piece to a part
function piecesOf(v, circle) {
  var n = +v.denominator || 0, all = []; for (var i = 0; i < n; i++) all.push(i);
  if (!v.whole) return all.map(function (i) { return [i]; });
  var cuts = (v.cuts || []).map(Number).sort(function (a, b) { return a - b; }), out = [];
  if (circle) { if (cuts.length < 2) return [all]; cuts.forEach(function (c, k) { var to = cuts[(k + 1) % cuts.length], p = []; for (var j = c; j !== to || !p.length; j = (j + 1) % n) { p.push(j); if (p.length > n) break; } out.push(p); }); return out; }
  var b = [0].concat(cuts.filter(function (c) { return c > 0 && c < n; }), [n]); for (var k = 0; k < b.length - 1; k++) out.push(all.slice(b[k], b[k + 1])); return out;
}
AI.piecesOf = piecesOf;
// the taps still being taken on a board (a page judges a count once they have landed): resolves when the layer's queue is empty
AI.idle = function (el) { var host = el && el.closest && el.closest('.cc08-ai'), L = host && host.__cc08ai, T = L && L.tapParts; return T ? T.q.then(function () { return T.q; }) : Promise.resolve(); };
var CSS3 = [
  '.cc08-ai-tapparts{z-index:5}.cc08-ai-tapparts svg{position:absolute}',
  '.cc08-ai-tapparts [data-cc-part=tap]{pointer-events:all;cursor:pointer;fill:transparent;stroke:none}',
  '.cc08-ai-tapparts [data-cc-part=tap]:focus-visible{outline:none;stroke:var(--cc-focus);stroke-width:var(--cc-ring)}',
  // the zoomed strip: a band of its own over the board, on Content Canvas's surface and line tokens, scrolled sideways when wider
  '.cc08-ai-zoom{position:absolute;overflow-x:auto;overflow-y:hidden;pointer-events:auto;background:var(--cc-surface);border:2px solid var(--cc-line2);border-radius:10px;box-sizing:border-box;-webkit-overflow-scrolling:touch}',
  // a line the child may cut along is unseen, as Content Canvas's own uncut whole keeps its score lines (scored: false): no hover shows it,
  // only the keyboard's focus ring (13 Dec 2026, G4 NEW-G4-796.3-R10: the card's "must not show" forbids cut, dashed or score lines)
  '.cc08-ai-tapparts .cc08-ai-cutline{pointer-events:stroke;cursor:pointer;stroke:var(--cc-focus);stroke-opacity:0}.cc08-ai-tapparts .cc08-ai-cutline:focus-visible{stroke-opacity:.18;outline:none}',
  '.cc08-ai-zoom>div{position:relative;margin:4px 0}.cc08-ai-zoom svg{position:absolute}.cc08-ai-zoompic{pointer-events:none}'
].join('\n');
function style3() { if (document.getElementById('cc08-ai-css3')) return; var s = document.createElement('style'); s.id = 'cc08-ai-css3'; s.textContent = CSS3; document.head.appendChild(s); }
function ccCells(L, box) { return [].slice.call(L.el.querySelectorAll('[data-cc-part="cell"]')).filter(function (n) { return !box || !box.contains(n); }); }
Object.assign(PIECES, {
  tapParts: function (L, a) {
    style3(); PIECES.untapParts(L);
    var box = document.createElement('div'); box.className = 'cc08-ai-layer cc08-ai-tapparts'; L.el.insertBefore(box, L.el.firstChild);   // first in the board: a tap's target before the parts under it
    var T = L.tapParts = { box: box, svg: null, sig: '', want: {} }, key = (a.parts || null) && a.parts.map(Number);
    var vals = function () { var h = handle(L); return h ? h.getConfig().values || {} : {}; };
    var on = function (v, i) { return (v.shaded || []).indexOf(i) >= 0; };
    var draw = function () {
      var cells = ccCells(L, box); if (!cells.length) return; var s = cells[0].ownerSVGElement, v = vals(), circle = cells[0].tagName.toLowerCase() === 'path';
      // a whole not cut at all as the step opens is cut by the child (AT-F01), one line at a time along the lines the child picks; the
      // targets are the pieces its cuts so far make (13 Dec 2026, G4 NEW-G4-796.3-R10: one tap cut the pizza into the call's quarters, so
      // the child never chose the cut)
      if (T.cutting == null) T.cutting = !a.relay && !a.noCut && !!v.whole && !(v.cuts || []).length;
      var whole0 = T.cutting && !!v.whole;
      var P = T.pieces = piecesOf(v, circle), R = lrect(L.el, L.el), r = lrect(s, L.el);
      var vb = (s.getAttribute('viewBox') || '0 0 440 280').split(/[\s,]+/).map(Number), k = r.width / (vb[2] || 440);
      // a part narrower than a tap target (44 px, or Content Canvas's --cc-hit where larger) is never shrunk: the strip is shown zoomed in
      // a band of its own over the board, every part at least a tap target wide, scrolled sideways where the board is narrower (item 2:
      // strips of 11, 18, 22 parts). The band shows Content Canvas's own drawing of the strip, copied as it stands, under the targets
      var hitpx = Math.max(44, parseFloat(tok(L.el, '--cc-hit', '44')) || 44);
      // each part where it stands in the drawing's units, its own transform taken in (a cut bar's pieces stand a little apart)
      var boxes = cells.map(function (c) { var b = c.getBBox(), t = /translate\(\s*([-\d.e]+)[\s,]*([-\d.e]*)/.exec(c.getAttribute('transform') || '') || [0, 0, 0];
        return { x: b.x + (+t[1] || 0), y: b.y + (+t[2] || 0), width: b.width, height: b.height }; });
      var narrow = Math.min.apply(null, boxes.map(function (b) { return b.width; })) * k, zoom = !circle && narrow < hitpx;
      var Z0 = function () { return T.Z || k; };
      var geo = function (c) { return ['d', 'x', 'y', 'width', 'height', 'transform'].map(function (k) { return c.getAttribute(k) || ''; }).join(','); };
      // zoomed, the band copies the drawing, so it is copied again when a part's mark or a number on it changes (a right tap's tick, the
      // child's running count; AI proposed, KIT.128, 6 Dec 2026, G4-35657-0002)
      var marks = zoom ? cells.map(function (c) { return c.getAttribute('data-state') || ''; }).join(',') + [].slice.call(s.querySelectorAll('text.cc-count-num, .cc-mark-glyph')).map(function (t) { return t.textContent + '@' + t.getAttribute('x') + ',' + t.getAttribute('y'); }).join(',') : '';
      var sig = [s.getAttribute('viewBox'), r.left - R.left, r.top - R.top, r.width, r.height, JSON.stringify(P), zoom ? JSON.stringify(v.shaded || []) : '', marks].concat(cells.map(geo)).join('|');
      if (sig !== T.sig) {
        T.sig = sig; while (box.firstChild) box.removeChild(box.firstChild);
        // the targets' frame is Content Canvas's own drawing, copied bare (its viewBox), so each target lies exactly over its part
        var bare = function (deep) { var x = s.cloneNode(!!deep); [].slice.call(x.attributes).forEach(function (at) { if (['viewBox', 'preserveAspectRatio', 'xmlns'].indexOf(at.name) < 0) x.removeAttribute(at.name); }); return x; };
        var svg = T.svg = bare(false); svg.setAttribute('aria-label', 'The parts of the whole'); svg.addEventListener('click', onClick); svg.addEventListener('keydown', onKey);
        if (zoom) {
          var x0 = Math.min.apply(null, boxes.map(function (b) { return b.x; })), x1 = Math.max.apply(null, boxes.map(function (b) { return b.x + b.width; }));
          var y0 = Math.min.apply(null, boxes.map(function (b) { return b.y; })), y1 = Math.max.apply(null, boxes.map(function (b) { return b.y + b.height; })), pad = 8;
          // the band shows the parts' count numbers too, standing under or in them (AI proposed, KIT.128, 6 Dec 2026; G4-35657-0002 step 2:
          // the band, cut to the parts alone, hid step 1's 1 to 11 as the tap step opened)
          [].slice.call(s.querySelectorAll('text.cc-count-num')).forEach(function (t) { try { var b = t.getBBox(); if (b.width) { y0 = Math.min(y0, b.y); y1 = Math.max(y1, b.y + b.height); } } catch (e) { } });
          // the band never runs past the board (AI proposed, KIT.128, 4 Dec 2026: a band that scrolled hid most of the strip, G4 Q58):
          // each part as wide as a tap target where the board has room, else as wide as the board allows, the whole strip in view
          var Z = hitpx * 1.1 / Math.min.apply(null, boxes.map(function (b) { return b.width; })); Z = T.Z = Math.min(Z, (R.width - 8) / (x1 - x0 + 2 * pad), (R.height - 8) / (y1 - y0 + 2 * pad));   // and as tall: a square's strips are as tall as the square is wide, so the band stays whole in the board (B096, G4 Q871)
          var W = (x1 - x0 + 2 * pad) * Z, H = (y1 - y0 + 2 * pad) * Z;
          var view = [x0 - pad, y0 - pad, x1 - x0 + 2 * pad, y1 - y0 + 2 * pad].join(' '), band = T.band = document.createElement('div'), inner = document.createElement('div');
          band.className = 'cc08-ai-zoom'; band.setAttribute('data-cc-zoom', ''); Object.assign(band.style, { left: Math.max(0, Math.min(r.left - R.left + (r.width - W) / 2, R.width - W - 4)) + 'px', width: (W + 4) + 'px', top: Math.max(0, Math.min((r.top - R.top) + ((y0 + y1) / 2 - vb[1]) * k - H / 2 - 6, R.height - H - 12)) + 'px', height: (H + 12) + 'px' });   // never past the board's foot
          Object.assign(inner.style, { width: W + 'px', height: H + 'px' }); band.appendChild(inner);
          var pic = bare(true); pic.setAttribute('aria-hidden', 'true'); pic.setAttribute('class', 'cc08-ai-zoompic');
          [].slice.call(pic.querySelectorAll('*')).forEach(function (n) { ['data-cc-part', 'data-i', 'role', 'tabindex', 'aria-label', 'aria-pressed', 'data-cc-tap'].forEach(function (k) { n.removeAttribute(k); }); });   // a picture only: no part of it is a part of the board
          [pic, svg].forEach(function (x) { x.setAttribute('viewBox', view); x.setAttribute('preserveAspectRatio', 'none'); Object.assign(x.style, { left: '0px', top: '0px', width: W + 'px', height: H + 'px' }); inner.appendChild(x); });
          box.appendChild(band);
          if (band.scrollLeft === 0 && T.scroll) band.scrollLeft = T.scroll; band.addEventListener('scroll', function () { T.scroll = band.scrollLeft; });
        } else {
          svg.setAttribute('viewBox', s.getAttribute('viewBox') || ''); svg.setAttribute('preserveAspectRatio', s.getAttribute('preserveAspectRatio') || 'xMidYMid meet');
          Object.assign(svg.style, { left: (r.left - R.left) + 'px', top: (r.top - R.top) + 'px', width: r.width + 'px', height: r.height + 'px', right: 'auto', bottom: 'auto' });
          box.appendChild(svg);
        }
        var shape = function (c) { var k = c.cloneNode(false); [].slice.call(k.attributes).forEach(function (at) { if (['d', 'x', 'y', 'width', 'height', 'transform'].indexOf(at.name) < 0) k.removeAttribute(at.name); }); return k; };
        var target = function (el, i, label) { el.setAttribute('data-cc-part', 'tap'); el.setAttribute('data-i', i); el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-label', label); svg.appendChild(el); };
        // a count: each part of a piece is a target for that piece; the first carries the piece's state (aria-pressed), one to a piece
        if (a.count) P.forEach(function (p, k) { p.forEach(function (i, m) { var c = cells.filter(function (x) { return +x.getAttribute('data-i') === i; })[0]; if (!c) return; var el = shape(c); target(el, k, 'Piece ' + (k + 1) + ' of ' + P.length); if (m) el.setAttribute('data-cc-same', ''); }); });
        else cells.forEach(function (c) { var i = +c.getAttribute('data-i'); target(shape(c), i, 'Part ' + (i + 1) + ' of ' + cells.length); });
      }
      // a whole the child cuts (AT-F01): each line not yet cut is a tap target (44 px or more), unseen as Content Canvas keeps it (scored:
      // false: the picture never shows where the cuts go or how many parts there will be); a tap on it cuts that line alone
      T.uncut = whole0;
      if (T.uncut) [].slice.call(T.svg.querySelectorAll('[data-cc-part=cutline]')).forEach(function (n) { if ((v.cuts || []).map(Number).indexOf(+n.getAttribute('data-line')) >= 0) n.remove(); });
      if (T.uncut && !T.svg.querySelector('[data-cc-part=cutline]')) {
        [].slice.call(L.el.querySelectorAll('[data-cc-part="score"]')).filter(function (n) { return !box.contains(n) && (v.cuts || []).map(Number).indexOf(+n.getAttribute('data-b')) < 0; }).forEach(function (sc) {
          var ln = sc.cloneNode(false); [].slice.call(ln.attributes).forEach(function (at) { if (['x1', 'y1', 'x2', 'y2', 'transform'].indexOf(at.name) < 0) ln.removeAttribute(at.name); });
          ln.setAttribute('class', 'cc08-ai-cutline'); ln.setAttribute('data-cc-part', 'cutline'); ln.setAttribute('data-line', sc.getAttribute('data-b')); ln.setAttribute('role', 'button'); ln.setAttribute('tabindex', '0');
          ln.setAttribute('aria-label', 'Cut along this line'); ln.style.strokeWidth = (hitpx / (zoom ? Z0() : k)) + 'px'; T.svg.appendChild(ln); });
      }
      if (!T.uncut) [].slice.call(T.svg.querySelectorAll('[data-cc-part=cutline],.cc08-ai-cutvis')).forEach(function (n) { n.remove(); });
      if (a.relay) return;   // a gesture step: the board keeps each part's state (its marks), and the targets only pass the tap on
      // a part Content Canvas already keeps pressed (its own shade tap, once the whole is cut through) says its state itself: the target
      // carries none, so a part is never counted twice
      var own = cells.some(function (c) { return c.hasAttribute('aria-pressed'); });
      [].slice.call(T.svg.querySelectorAll('[data-cc-part=tap]:not([data-cc-same])')).forEach(function (t) { var i = +t.getAttribute('data-i'), list = a.count ? P[i] || [] : [i];
        if (own) { t.removeAttribute('aria-pressed'); return; }
        t.setAttribute('aria-pressed', String(T.want[i] != null ? T.want[i] : list.length > 0 && list.every(function (j) { return on(v, j); }))); });
    };
    // the parts the tap raises, one after another: each waits for the board to take the one before (its values show it), so the board,
    // which hears one act at a time, judges every one; a part judged wrong is not taken, and the rest of the piece is left
    var raise = function (list, off) {
      var go = function (k) {
        if (k >= list.length) return Promise.resolve();
        var j = list[k], c = ccCells(L, box).filter(function (x) { return +x.getAttribute('data-i') === j; })[0]; if (!c) return Promise.resolve();
        c.dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { type: 'fraction', interaction: 'shade', args: { part: j, on: off ? 'off' : 'on' } } }));
        var t0 = Date.now(), lim = Math.max(1200, ms(L.el, '--cc-enter', 340) * 4);
        return new Promise(function (res) { (function poll() { if (on(vals(), j) !== !!off) return res(true); if (Date.now() - t0 > lim) return res(false); setTimeout(poll, 40); })(); })
          .then(function (took) { return took ? go(k + 1) : null; });
      };
      return go(0).then(function () { draw(); }, function () { });
    };
    // taps queue: a tap made while the parts of the one before are still being taken is played after them, never dropped
    T.q = Promise.resolve();
    var tap = function (t) { if (!t) return; var want;
      if (T.uncut && t.getAttribute('data-cc-part') === 'tap' && (T.pieces || []).length < 2) return;   // the whole not cut yet: no part to take
      // a count: the piece shows its new state at once, before the taps queued ahead of it land (a cut first, the pieces before it)
      if (a.count && t.getAttribute('data-cc-part') === 'tap' && t.hasAttribute('aria-pressed')) { var i0 = t.getAttribute('data-i'), cur = T.want[i0] != null ? T.want[i0] : t.getAttribute('aria-pressed') === 'true'; want = !cur; T.want[i0] = want; t.setAttribute('aria-pressed', String(want)); }
      T.q = T.q.then(function () { return L.tapParts === T ? tap1(t, want) : null; }); };
    // the child's cut (AT-F01): Content Canvas's own slice, played on the component (its handle), every line at once and paced; the step
    // goes on waiting for the parts the child takes
    // a whole of up to 4 parts is cut on screen, line by line; past that the parts stand cut at once, with the cut's sound, so the child's
    // next tap is never kept waiting behind the knife (each cut at least 180 ms in Content Canvas)
    // the child's cut (AT-F01): Content Canvas's own slice of the one line tapped, played on the component (its handle); the step goes on
    // waiting for the parts the child takes. A whole the child has not cut yet takes no part: there is no part to take
    var cut = function (line) { var h = handle(L); if (!h || !T.uncut || !(line >= 0)) return Promise.resolve();
      var done = function () { T.sig = ''; draw(); };
      return Promise.resolve(h.interact('slice', { line: line, tool: a.tool || 'auto' })).catch(function () { }).then(done); };
    T.cut = cut;
    var tap1 = function (t, want) {
      if (t.getAttribute('data-cc-part') === 'cutline') return cut(+t.getAttribute('data-line'));
      if (T.uncut && (T.pieces || []).length < 2) return Promise.resolve();   // still one piece (no cut yet, or one radius of a circle)
      var i = +t.getAttribute('data-i'), v = vals(), P = T.pieces || [];
      if (a.relay) { var cc = ccCells(L, box).filter(function (x) { return +x.getAttribute('data-i') === i; })[0];   // a gesture step: the board hears the tap on its own part
        if (cc) cc.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return wait(ms(L.el, '--cc-press', 70)); }
      if (a.count) { var pc = P[i] || [], full = want != null ? !want : pc.every(function (j) { return on(v, j); });   // a count: a piece on lets go on a second tap
        return raise(full ? pc.filter(function (j) { return on(vals(), j); }) : pc.filter(function (j) { return !on(vals(), j); }), full).then(function () { if (T.want[i] === !full) delete T.want[i]; draw(); }); }
      var piece = P.filter(function (p) { return p.indexOf(i) >= 0; })[0] || [i];
      if (key && key.indexOf(i) < 0) return raise([i]);   // a part the key does not name: the board judges it, and it is not taken
      return raise(piece.filter(function (j) { return (!key || key.indexOf(j) >= 0) && !on(v, j); }));
    };
    function onClick(e) { var t = e.target.closest && e.target.closest('[data-cc-part=tap],[data-cc-part=cutline]'); if (t) { e.stopPropagation(); tap(first1(t)); } }
    function onKey(e) { if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target.closest && e.target.closest('[data-cc-part=tap],[data-cc-part=cutline]'); if (t) { e.preventDefault(); tap(first1(t)); } }
    function first1(t) { if (t.getAttribute('data-cc-part') !== 'tap') return t; return T.svg.querySelector('[data-cc-part=tap][data-i="' + t.getAttribute('data-i') + '"]:not([data-cc-same])') || t; }   // a piece's state is on its first target
    // the targets follow Content Canvas's drawing: each change on the board (a cut landing, a part shaded) redraws them or their state
    T.mo = new MutationObserver(function (recs) { if (recs.every(function (m) { return box.contains(m.target); })) return; if (!T.raf) T.raf = setTimeout(function () { T.raf = 0; if (L.tapParts === T) draw(); }, 0); });
    T.mo.observe(L.el, { subtree: true, childList: true, attributes: true });
    draw(); return null;
  },
  untapParts: function (L) { var T = L.tapParts; if (!T) return null; L.tapParts = null; try { T.mo.disconnect(); } catch (e) { } if (T.raf) clearTimeout(T.raf); T.box.remove(); return null; }
});
/* ---- Count · by the child, a tap on each part (tapcount; ai_proposed, KIT.128, 5 Dec 2026; G4 Q647: "Tap each equal piece of the cake once to
   count them"). The board's gesture step takes the tap (CBFDW08.js tapCountStep: every part, the colour left as it is, done once every part
   is picked); this piece writes the count on the part tapped: the next number, 1, 2, 3 … in the order tapped, inside the part, with Content
   Canvas's own countBadge (side inside, no box, its tick), never a tick mark. A part tapped again keeps its number and is not counted again;
   each tap is told to the page as cc08:count { part, again, counted, of } on the part, so it can reply. The numbers stay after the step
   (untapCount stops listening only), and are written again, in the child's order, when Content Canvas draws the whole again (a redraw drops
   what countBadge drew); a part's name and its number stand apart (unstack) ---- */
function cellsOf(L) { var sc = scope(L.el); return sc ? [].slice.call(sc.querySelectorAll('[data-cc-part="cell"]')).filter(function (n) { return !L.box.contains(n) && !n.closest('.cc08-ai-tapparts,[data-cc-zoom]'); }) : []; }
function countText(L, i) { var sc = scope(L.el); return sc ? sc.querySelector('text[data-cc08-count="' + i + '"]') : null; }
function writeCount(L, i, k) {
  var c = cellsOf(L).filter(function (n) { return +n.getAttribute('data-i') === i; })[0], C = root.ContentCanvas; if (!c || !C || !C.countBadge) return;
  var par = c.parentNode, was = [].slice.call(par.querySelectorAll('text.cc-count-num'));
  var pr = C.countBadge([c], { side: 'inside', start: k, box: false, beat: 0 });   // the numeral is in the drawing as the call returns
  [].slice.call(par.querySelectorAll('text.cc-count-num')).filter(function (t) { return was.indexOf(t) < 0; }).forEach(function (t) { t.setAttribute('data-cc08-count', i); });
  try { unstack(L); } catch (e) { }
  return pr;
}
function recount(L) { var T = L.count; if (!T || !T.order.length) return; T.order.forEach(function (i, k) { if (!countText(L, i)) writeCount(L, i, k + 1); }); }
Object.assign(PIECES, {
  tapCount: function (L, a) {
    PIECES.untapCount(L);
    var T = L.count = { order: [], n: +a.n || 0, on: true };
    var hit = function (e) {
      if (!T.on || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
      var c = e.target && e.target.closest && e.target.closest('[data-cc-part="cell"]');
      if (!c || !L.el.contains(c) || L.box.contains(c) || c.closest('.cc08-ai-tapparts,[data-cc-zoom]') || !c.hasAttribute('data-cc-tap')) return;   // only a part the board waits on
      var i = +c.getAttribute('data-i'), again = T.order.indexOf(i) >= 0;
      if (!again) { T.order.push(i); writeCount(L, i, T.order.length); }
      c.dispatchEvent(new CustomEvent('cc08:count', { bubbles: true, detail: { part: i, again: again, counted: T.order.length, of: T.n } }));
    };
    T.off = function () { L.el.removeEventListener('click', hit, true); L.el.removeEventListener('keydown', hit, true); };
    L.el.addEventListener('click', hit, true); L.el.addEventListener('keydown', hit, true);
    return null;
  },
  untapCount: function (L) { var T = L.count; if (!T || !T.on) return null; T.on = false; T.off(); return null; },
  /* a share counted on its own (AI proposed, KIT.128, 6 Dec 2026; cc08-ai-moves shareMoves): the numbers standing on the whole (Content
     Canvas's count numerals, the child's tap order) give way, and the share's parts are numbered 1 .. k with Content Canvas's countBadge
     (side auto, its tick, the numbers stay), so "counted: 1" shows as 1 on the share and no number stands on another. parts: the share's
     parts, or 'new': the parts coloured since the step opened (shareMark), the child's own count */
  shareMark: function (L) { var h = handle(L); L.shadedAt = h ? (((h.getConfig().values || {}).shaded) || []).slice() : []; return null; },
  shareCount: function (L, a) {
    var C = root.ContentCanvas, sc = scope(L.el), h = handle(L); if (!C || !C.countBadge || !sc) return null;
    var list = a.parts;
    if (list === 'new') { var now = h ? (((h.getConfig().values || {}).shaded) || []) : [], was = L.shadedAt || []; list = now.filter(function (i) { return was.indexOf(i) < 0; }); }
    list = (Array.isArray(list) ? list : []).map(Number).sort(function (x, y) { return x - y; });
    var fr = Array.isArray(a.first) && a.first.length === list.length && (!Array.isArray(a.from) || a.from.length !== list.length) ? a.first : a.from;   // every take's parts, else the first take's (cc08-ai-moves onModel)
    if (a.parts === 'new' && Array.isArray(fr)) L.share = shareAfter(L, fr.map(Number).sort(function (x, y) { return x - y; }), list.slice());   // later steps follow the child's share (followShare), its colour too (followHues)
    if (a.count === false) return null;   // a take with no count: the child's share is only followed
    var cells = list.map(function (i) { return cellsOf(L).filter(function (n) { return +n.getAttribute('data-i') === i; })[0]; }).filter(Boolean);
    if (!cells.length) return null;
    if (L.count) L.count.order = [];   // the tap order is not written again on a redraw (recount)
    var old = [].slice.call(sc.querySelectorAll('text.cc-count-num, text[data-cc08-count]')).filter(function (t) { return !L.box.contains(t); });
    // a count the child made by tapping is seen whole, its last number too, before it gives way to the share's count (B146; G4 Q647:
    // "finishes on the last piece" and the 4 was never seen)
    var tapped = old.some(function (t) { return t.hasAttribute('data-cc08-count'); });
    return wait(tapped ? ms(L.el, '--cc-hold', 900) : 0).then(function () { return Promise.all(old.map(function (t) { return fadeOut(t, L.el); })); }).then(function () {
      return C.countBadge(cells, { side: 'auto', box: false, beat: ms(L.el, '--cc-beat', 450) }); }).then(function () { try { unstack(L); } catch (e) { } return null; });
  }
});
/* ---- a cut of many parts, bounded (ai_proposed, KIT.128, 4 Dec 2026): Content Canvas cuts one line at a time, each cut its tool's time
   (at least 180 ms, cutPace), its trail and, on a bar, the parts' morph, so an 18-part bar took about 26 s. pace sets Content Canvas's own
   motion tokens on this board for the step, so the whole cut takes about 2.4 s (each cut its floor, 180 ms, past 13 cuts): --cc-hold (what
   cutPace shares out over the cuts), --cc-morph, --cc-trail and --cc-enter (each new piece fades in); unpace gives the board its tokens back ---- */
var PACED = ['--cc-hold', '--cc-morph', '--cc-trail', '--cc-enter'];
Object.assign(PIECES, {
  pace: function (L, a) {
    var c = Math.max(1, +a.cuts || 1), per = 2400 / c, cut = Math.max(180, per), rest = Math.max(1, Math.round((per - cut) / 2) || 1);
    L.paced = L.paced || PACED.map(function (k) { return [k, L.el.style.getPropertyValue(k)]; });
    // cutPace: each cut --cc-hold x 1.5 / the cuts of that slice, at least 180 ms; past 13 cuts every cut is held to that floor
    L.el.style.setProperty('--cc-hold', (cut > 180 ? Math.round(cut * c / 1.5) : 1) + 'ms');
    L.el.style.setProperty('--cc-enter', '60ms');
    L.el.style.setProperty('--cc-morph', Math.min(rest, ms(L.el, '--cc-morph', 600)) + 'ms'); L.el.style.setProperty('--cc-trail', Math.min(rest, ms(L.el, '--cc-trail', 160)) + 'ms');
    return null;
  },
  unpace: function (L) { (L.paced || []).forEach(function (kv) { if (kv[1]) L.el.style.setProperty(kv[0], kv[1]); else L.el.style.removeProperty(kv[0]); }); L.paced = null; return null; }
});
/* ---- the open sheet's parts keep their tapped state (ai_proposed, KIT.128): on a step that counts the parts the child taps on a ruled
   sheet, each part says whether it is tapped (aria-pressed), so the page can count them on Check; the board judges each tap ---- */
Object.assign(PIECES, {
  markParts: function (L, a) {
    PIECES.unmarkParts(L); var sel = '[data-cc-part="' + (a.part || 'part') + '"]', on = {};
    var mark = function () { [].slice.call(L.el.querySelectorAll(sel)).forEach(function (n) { var i = n.getAttribute('data-i'); if (n.getAttribute('aria-pressed') !== String(!!on[i])) n.setAttribute('aria-pressed', String(!!on[i])); }); };
    var click = function (e) { var n = e.target.closest && e.target.closest(sel); if (!n || !L.el.contains(n)) return; on[n.getAttribute('data-i')] = true; mark(); };
    var mo = new MutationObserver(function (r) { if (r.some(function (m) { return m.type === 'childList'; })) mark(); });
    L.el.addEventListener('click', click, true); mo.observe(L.el, { subtree: true, childList: true }); mark();
    L.marking = function () { L.el.removeEventListener('click', click, true); mo.disconnect(); [].slice.call(L.el.querySelectorAll(sel)).forEach(function (n) { n.removeAttribute('aria-pressed'); }); };
    return null;
  },
  unmarkParts: function (L) { if (L.marking) { L.marking(); L.marking = null; } return null; }
});
/* the copies out beside the whole numbered 1, 2 … where they now stand, one beat apart (cc08-ai-moves.js together, then count; AI Agent,
   4 Dec 2026, KIT.128): Content Canvas's countBadge places a badge from a part's untransformed box, so a glided copy's badge would stand
   on the part it was copied from */
PIECES.numberCopies = function (L) {
  var cs = L.parts('copy'), el = L.el, d = ms(el, '--cc-enter', 340), gap = ms(el, '--cc-beat', 450);
  return cs.reduce(function (pr, c, k) { return pr.then(function () {
    var r = L.rect(c), t = document.createElement('div'), s = 30; t.className = 'cc08-ai-token'; t.textContent = String(k + 1);
    Object.assign(t.style, { width: s + 'px', height: s + 'px', left: (r.x + r.w / 2 - s / 2) + 'px', top: (r.y + r.h / 2 - s / 2) + 'px' }); L.box.appendChild(t);
    return anim(t, [{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'scale(1)' }], d, tok(el, '--cc-ease-out', 'ease-out')).then(function () { return wait(gap); });
  }); }, Promise.resolve());
};
/* ---- a row of shapes, each in its own outline with its own cut (ai_proposed, KIT.128, 5 Dec 2026; G4 Q1: leaf, house, heart, pie, star;
   G4 Q153: four hearts A to D, each cut its own way). params.row: [{outline | shape | vertices, lines: [{way, at} | {through}]}], 2 to 6
   shapes, each named by whole_words (its place from 0: the name the record's keys and slips use), else its own name, else A, B, C.
   Content Canvas's board lays one model, and its several-pictures layouts hold 3 or 4 choosable pictures, so each shape is Content
   Canvas's own figure · cut-shape, made with ContentCanvas.createComponent in a cell of the model's slot (the board's own model there is
   kept unseen): it draws the outline and the cut, and folds over the cut itself (foldOver, unfoldOver). The layer adds the name under each
   shape, a tap target over each (data-cc-part row-hit, data-r its place: a tap raises the board's cc:act pick { row }), the fold's
   verdict on each (the line green when the sides cover, red with the part that sticks out and the part left uncovered when not, the
   widget's own measure), and the shapes ringed (judge) or lit (spotlight) ---- */
var circ = function (n, r, a0) { var o = []; for (var i = 0; i < n; i++) { var t = a0 + i * 2 * Math.PI / n; o.push([R2(220 + r * Math.cos(t)), R2(132 + r * Math.sin(t))]); } return o; };
// Content Canvas's own outlines (cut-shape, centred on 220, 132), as their vertices, for the lines named on them and the cover measure
var NATIVE = { circle: function () { return circ(96, 72, -Math.PI / 2); }, triangle: function () { return circ(3, 92, -Math.PI / 2).map(function (q) { return [q[0], R2(q[1] + 16)]; }); },
  hexagon: function () { return circ(6, 80, 0); }, rectangle: function () { return OWN.rectangle; }, square: function () { return OWN.square; } };
NATIVE.pie = NATIVE.circle; NATIVE.roti = NATIVE.circle;
function rowOutline(e) {
  var o = e.outline || e.shape;
  if (Array.isArray(e.vertices)) return { cc: { outline: 'traced', vertices: e.vertices }, V: e.vertices };
  if (o && NATIVE[o]) return { cc: { outline: NATIVE[o] === NATIVE.circle ? 'circle' : o }, V: NATIVE[o]() };
  if (o && OUTLINES[o]) return { cc: { outline: 'traced', vertices: OUTLINES[o]() }, V: OUTLINES[o]() };
  throw new Error('not yet: cc: ask:books-outline: a shape of the row has no outline the layer knows (' + JSON.stringify(o) + '): give outline (' + Object.keys(OUTLINES).concat(Object.keys(NATIVE)).join(', ') + ') or vertices');
}
/* the row's shapes: each its name, Content Canvas's values (outline, lines), its lines, the lines whose fold covers, and its frame (the
   outline and its sides folded over each line, so a fold never leaves the cell) */
AI.row = function (p) {
  var row = p.row; if (!Array.isArray(row) || row.length < 2 || row.length > 6) throw new Error('not yet: a row holds 2 to 6 shapes, not ' + (row || []).length);
  var ww = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words : {};
  return row.map(function (e, i) {
    e = e && typeof e === 'object' ? e : { outline: e };
    var o = rowOutline(e), q = { shape: 'own outline', vertices: o.V, fold_lines: e.lines || e.fold_lines || [] };
    if (!q.fold_lines.length) throw new Error('not yet: shape ' + (i + 1) + ' of the row gives no cut (lines: [{way: upright | level, at}] or [{through}])');
    var ls = AI.lines(q).lines, pts = o.V.slice();
    ls.forEach(function (l) { pts.push([l[0], l[1]], [l[2], l[3]]); });   // the side that folds is the smaller (Content Canvas's foldOver): it lands inside the outline's box
    // a square frame round the outline and its sides folded over (each cell's drawing and the layer's marks on it then stand in the same
    // place whatever the cell's size)
    var b = boxOf(pts), side = Math.max(b[2] - b[0], b[3] - b[1]) + 12, cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, nm = ww[i] != null && String(ww[i]).trim() ? String(ww[i]) : e.name != null ? String(e.name) : 'ABCDEF'[i];
    var x = { name: nm.slice(0, 24), values: Object.assign({}, o.cc, { lines: ls }), lines: ls, covers: AI.covers(q), frame: [cx - side / 2, cy - side / 2, side, side].map(R2).join(' ') };
    /* a line drawn part way on a shape of the row (part_way: true on the shape; AI proposed, KIT.128, 14 Dec 2026; NEW-G4-790.2-Z04-1's
       handkerchief B, NEW-G4-790.5-Z08-3's sandwich C): a `through` line with an end inside the outline is drawn only between its ends, as
       on one shape (partCut: Content Canvas is given the parts as they are and the full lines); a fold over it turns the part beside it over
       it onto the part across it (partFold, Content Canvas's layPiece), with the widget's measured verdict. Without it, every line edge to edge */
    if (e.part_way === true) { var pc = AI.partCut(q, ls);
      if (pc) { x.values = { outline: 'pieces', faces: pc.faces, lines: pc.full }; x.partial = pc.partial; x.cc = {};
        ls.forEach(function (_, k) { if (pc.partial.indexOf(k) < 0) x.cc[k] = pc.full.indexOf(ls[k]); });
        x.parts = {}; pc.partial.forEach(function (k) { var pf = AI.partFold(q, k); if (!pf) throw new Error('not yet: shape ' + x.name + "'s line " + k + ' is drawn part way, and the layer finds no part on each side of it'); x.parts[k] = { from: pf.from, to: pf.to, at: pf.line, covers: pf.covers }; }); } }
    /* a shape of the row given as its pieces (pieces: true; AI proposed, KIT.128, 14 Dec 2026; NEW-G4-790.5-Z08-3, Admin's ruling 11): Content
       Canvas holds its parts as they are, so every cut stays drawn on the side that folds (the flap carries them) and a fold kept folded is
       folded again on the paper as it lies (kfold, kfold, kunfold: its quarters, not its halves twice); a fold over a line that does not
       halve the shape turns the part beside it onto the part across it (a strip onto the next), with the widget's measured verdict */
    if (e.pieces === true) { var fz = x.values.faces || AI.faces(q); if (!fz) throw new Error('not yet: shape ' + x.name + ' given as its pieces: the layer cuts a rectangle, square or an outline whose sides never turn inward');
      if (!x.values.faces) x.values = { outline: 'pieces', faces: fz, lines: ls };
      x.pieces = true; x.parts = x.parts || {};
      ls.forEach(function (l, k) { if (x.parts[k] || x.covers.indexOf(k) >= 0) return; var pf = AI.partFold(q, k); if (pf) x.parts[k] = { from: pf.from, to: pf.to, at: pf.line, covers: pf.covers }; }); }
    /* a shape of the row with its pieces set apart, or a part of it coloured (CBFDW08 v52, AI proposed, KIT.128, 14 Dec 2026; NEW-G4-789.4-Z03-5:
       roti, chikki, sandwich and barfi, each cut once and its two pieces pulled a little apart; NEW-G4-789.4-Z03-3: four flags, one part of
       each coloured): apart (more than 0, up to 0.5 of the shape's larger side) pulls each piece out from the shape's middle, Content
       Canvas's offsets, and needs the shape given as its pieces; coloured [part, ...] stands those parts coloured from the opening
       (Content Canvas's shaded), the parts counted as Content Canvas draws them (on a shape given as its pieces, its pieces in order) */
    if (e.apart != null) { if (!x.pieces) throw new Error('not yet: shape ' + x.name + ' set apart: give it as its pieces too (pieces: true)');
      var po = {}; placeParts({ apart: e.apart }, x.values.faces, po, function (m) { throw new Error('not yet: shape ' + x.name + ': ' + m); });
      var F2 = x.values.faces; if (ls.length === 1 && F2.length === 2) {   // one cut: each piece straight off the cut, its cut edge facing the other's
        var l1 = ls[0], nx = l1[1] - l1[3], ny = l1[2] - l1[0], nr = Math.hypot(nx, ny) || 1, bx = boxOf([].concat.apply([], F2)), dd = +e.apart * Math.max(bx[2] - bx[0], bx[3] - bx[1]);
        po.offsets = F2.map(function (F) { var m = F.reduce(function (o, q) { return [o[0] + q[0] / F.length, o[1] + q[1] / F.length]; }, [0, 0]), sd = (m[0] - l1[0]) * nx + (m[1] - l1[1]) * ny > 0 ? 1 : -1;
          return [R2(sd * nx / nr * dd), R2(sd * ny / nr * dd)]; }); }
      if (po.offsets) x.values = Object.assign({}, x.values, { offsets: po.offsets }); }
    if (e.coloured != null) { var np = x.values.faces ? x.values.faces.length : ls.length + 1;
      if (!Array.isArray(e.coloured) || !e.coloured.length || !e.coloured.every(function (k) { return k % 1 === 0 && k >= 0 && k < np; }))
        throw new Error('not yet: shape ' + x.name + ' coloured: a list of its parts, 0 to ' + (np - 1));
      x.values = Object.assign({}, x.values, { shaded: e.coloured.map(Number) }); }
    return x;
  });
};
var CSS4 = [
  '.cc08-rowed>.cc-component-frame{visibility:hidden}',
  // a row Content Canvas lays round the shape in hand (data-cc-spot: ContentCanvas.spotlight, its layer's rules) is left to it
  '.cc08-row{position:absolute;inset:0;gap:8px;padding:4px 2px;box-sizing:border-box}.cc08-row:not([data-cc-spot]){display:flex;align-items:stretch;justify-content:center}',
  '.cc08-row-cell{position:relative;flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:center;align-items:center;border-radius:14px;container-type:size;transition:opacity var(--cc-enter) var(--cc-ease-out)}',
  '.cc08-row-cell[data-rest]{opacity:var(--cc-rest)}',
  /* the shapes of a row the child may tap look tappable before any tap, as Content Canvas paints a target (dashed in the base hue over a
     light tint), never a faint grey box round them (B135, G4 Q153 step 3) */
  '.cc08-row[data-armed] .cc08-row-cell:not([data-verdict]){background:color-mix(in oklab,var(--cc-fill) 60%,transparent)}.cc08-row[data-armed] .cc08-row-cell:not([data-verdict]) .cc08-row-hit{border:1.6px dashed var(--cc-base)}',
  '.cc08-row-pic{position:relative;flex:0 0 auto;aspect-ratio:1/1}.cc08-row:not([data-cc-spot]) .cc08-row-pic,[data-cc-spot-on] .cc08-row-pic{width:min(100cqw, 100cqh - 52px)}',
  '.cc08-row-pic>.cc08-row-host,.cc08-row-ov{position:absolute;inset:0;width:100%;height:100%}.cc08-row-host svg.cc-figure{width:100%;height:100%;display:block;overflow:visible}',
  '.cc08-row-ov{pointer-events:none;overflow:visible}',
  // a shape drawn small in its cell keeps Content Canvas's own stroke widths on screen (its edges and cuts would thin to a hairline). Not
  // the flap a fold turns over: over a slanted line its transform passes through a flat (singular) matrix mid-turn, which a non-scaling
  // stroke must invert, and the page crashed (G4 Q153's heart D, given as vertices turned 28 degrees, folded on its slanted cut; AI
  // proposed, KIT.128). The flap keeps Content Canvas's own stroke, scaled with its cell
  '.cc08-row-host svg [data-cc-part]:not([data-cc-part=flap]):not([data-cc-part=flap] *){vector-effect:non-scaling-stroke}',
  '.cc08-row-name{margin:4px 0 0;max-width:100%;text-align:center;font-weight:800;line-height:1.1;font-family:system-ui,sans-serif;color:var(--cc-ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cc08-row:not([data-cc-spot]) .cc08-row-name,[data-cc-spot-on] .cc08-row-name{font-size:30px}',
  '.cc08-row-hit{position:absolute;inset:0;border-radius:14px;z-index:3;pointer-events:none}',
  '.cc08-row[data-armed] .cc08-row-hit{pointer-events:auto;cursor:pointer}.cc08-row-hit:focus-visible{outline:var(--cc-ring) solid var(--cc-focus);outline-offset:-2px}'
].join('\n');
function style4() { style2(); if (document.getElementById('cc08-ai-css4')) return; var s = document.createElement('style'); s.id = 'cc08-ai-css4'; s.textContent = CSS4; document.head.appendChild(s); }
function sfx(n) { try { root.ContentCanvas.sfx.play(n); } catch (e) { /* no sound */ } }
function rowVerdict(c, cover, mk) {
  var l = c.lines[c.line || 0]; if (!l) return; if (c.mark) (c.mark.ccFo || c.mark).remove();
  c.mark = lineTarget(c.ov, [l[0], l[1]], [l[2], l[3]], 'muted'); if (c.mark) c.mark.classList.add('cc08-ai-named');
  // mark 'covers' (the step's verdict: it folds exactly, but is not the answer's): no tick and no cross on its line or its small picture;
  // Content Canvas's selected look while folded, and the line goes once the shape is open (rowUnfold)
  if (cover && mk === 'covers') { c.neutral = true; try { if (c.mark) root.ContentCanvas.targetState(c.mark, 'selected'); } catch (e) { } return; }
  if (c.mark) verdictOf(c.mark, cover ? 'correct' : 'wrong'); rowWas(c, cover ? 'correct' : 'wrong');
}
/* kept folds marked right (kfold mark 'right' on a shape of pieces): once the shape is open again, each such line and its small picture
   take the tick a single fold gives (c.kr: the lines, c.km: their marks) */
function rowKeptRight(c) {
  (c.km || []).forEach(function (g) { (g.ccFo || g).remove(); }); c.km = [];
  (c.kr || []).forEach(function (k) { var l = c.lines[k]; if (!l) return; var g = lineTarget(c.ov, [l[0], l[1]], [l[2], l[3]], 'muted'); if (!g) return; g.classList.add('cc08-ai-named'); verdictOf(g, 'correct'); c.km.push(g); });
  if ((c.kr || []).length) rowWas(c, 'correct');
}   // the verdict is the line's (Content Canvas's judge); the row's name stays as it is written (one verdict paint, 9 Dec 2026)
/* the one in hand (Hithesh, 18-24 Nov 2026, KIT.26, MD.73 in the old drawings; never built on these boards: issue log F17; B111-B115,
   B194, B195, 10 Dec 2026). With three or more shapes, a move on one shape gives it the main area, large, and the others wait small and
   lettered in a strip below, in their order; a shape already judged keeps its own tick or cross there, dimmed (the words stay under the
   shape in hand). The next comes from the strip by a fade in place, never a slide. A move on several, a judge, a light on several or
   taps on the shapes bring every shape back at its own equal size, the right ones lit as the move says. Which shape is in hand is decided
   here; Content Canvas lays and fades the row (ContentCanvas.spotlight) and marks a thumbnail (thumbMark). k: the shape's place, or null */
function rowSpot(L, k) {
  var R = L.row, C = root.ContentCanvas; if (!R || R.cells.length < 3 || !C || !C.spotlight) return Promise.resolve(); if (k == null || !R.cells[k]) k = null;
  return Promise.resolve(C.spotlight(R.box, k)).catch(function () { });   // Content Canvas lays the row and fades it in place
}
/* every shape of the row seen again, none resting or away */
function rowBack(R) { R.cells.forEach(function (c) { c.el.removeAttribute('data-rest'); c.el.removeAttribute('data-cc-away'); }); }
/* a shape judged (a fold's verdict, a tap judged): its thumbnail's mark */
function rowWas(c, v) { var C = root.ContentCanvas; try { C.thumbMark(c.el, v); } catch (e) { } }
Object.assign(PIECES, {
  /* the row, mounted in the model's slot as the board opens (every form; none where On your own's board is option pictures) */
  row: function (L, a) {
    if (L.row) return null; var sc = scope(L.el), slot = sc && L.el.querySelector('.cc-slot[data-instance="model"]'), C = root.ContentCanvas; if (!slot || !C || !C.createComponent) return null;
    style4(); var box = document.createElement('div'); box.className = 'cc08-row'; box.setAttribute('data-cc-row', ''); slot.classList.add('cc08-rowed');
    var R = L.row = { box: box, slot: slot, cells: [], want: null, need: null, got: [], folded: [] };
    (a.row || []).forEach(function (x, i) {
      var c = document.createElement('div'), pic = document.createElement('div'), host = document.createElement('div'), ov = node('svg', { 'class': 'cc08-row-ov', viewBox: x.frame }), nm = document.createElement('p'), hit = document.createElement('div');
      c.className = 'cc08-row-cell'; c.setAttribute('data-r', i); pic.className = 'cc08-row-pic'; pic.setAttribute('data-cc-spot-pic', ''); host.className = 'cc08-row-host'; host.dataset.ccFrame = x.frame;   // Content Canvas keeps this frame on every redraw
      nm.className = 'cc08-row-name'; nm.setAttribute('data-cc-spot-name', ''); nm.textContent = x.name;
      hit.className = 'cc08-row-hit'; hit.setAttribute('data-cc-part', 'row-hit'); hit.setAttribute('data-r', i); hit.setAttribute('role', 'button'); hit.tabIndex = 0; hit.setAttribute('aria-label', x.name); hit.setAttribute('aria-pressed', 'false');
      pic.appendChild(host); pic.appendChild(ov); c.appendChild(pic); c.appendChild(nm); c.appendChild(hit); box.appendChild(c);
      var cell = { el: c, host: host, ov: ov, name: nm, hit: hit, lines: x.lines, line: 0, misfit: [], h: null, parts: x.parts || null, cc: x.cc || null };
      try { cell.h = C.createComponent(host, { type: 'figure', variant: 'cut-shape', values: x.values }); } catch (e) { nm.textContent = x.name + ' (' + e.message + ')'; }
      var go = function () { rowTapped(L, i); };
      hit.addEventListener('click', go); hit.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      R.cells.push(cell);
    });
    slot.appendChild(box);
    // Content Canvas draws its model into the slot again (an update, a state): the row is put back each time
    R.mo = new MutationObserver(function () { if (!slot.contains(box)) slot.appendChild(box); if (!slot.classList.contains('cc08-rowed')) slot.classList.add('cc08-rowed'); });
    R.mo.observe(slot, { childList: true, attributes: true, attributeFilter: ['class'] });
    var clear0 = L.clear; L.clear = function () { try { R.mo.disconnect(); } catch (e) { } box.remove(); slot.classList.remove('cc08-rowed'); return clear0(); };
    return null;
  },
  /* shapes of the row folded over their own cuts, all at once (a.shapes, each over its line a.lines[i]): each by its own foldOver, then the
     verdict on it (a.cover: the widget's own measure); held, then opened again unless kept folded (rowUnfold opens them). The other shapes
     are away while they fold, not seen at all (data-cc-away, Content Canvas's look; Design's G4 review, Q1 and Q153: they stayed faintly
     visible), and come back once the fold is opened; each verdict stays on its shape */
  rowFold: function (L, a) {
    var R = L.row; if (!R) return null; var el = L.el, list = (a.shapes || []).filter(function (i) { return R.cells[i] && R.cells[i].h; }); if (!list.length) return null;
    var pre = R.folded.length ? PIECES.rowUnfold(L) : Promise.resolve();
    return pre.then(function () {
      R.cells.forEach(function (c, i) { c.el.removeAttribute('data-rest'); if (list.indexOf(i) < 0) c.el.setAttribute('data-cc-away', ''); else c.el.removeAttribute('data-cc-away'); });
      return rowSpot(L, list.length === 1 ? list[0] : null);
    }).then(function () { return list.length < R.cells.length ? wait((ms(el, '--cc-enter', 340) || 0) + 80) : null; }).then(function () {   // the others gone before the first fold
      // one shape at a time (B014): it folds, shows what does not match, and only then does the next one fold
      return inTurn(list, function (i, j) { var c = R.cells[i]; c.line = +((a.lines || {})[i] || 0); R.folded.push(i);
        var pw = c.parts && c.parts[c.line], s0 = pw && c.host.querySelector('svg'), pt = s0 && partOf(s0, pw.from), to = s0 && partOf(s0, pw.to);
        var go = pw ? (pt ? (c.laid = true, lay(c.h, { part: +pt.i, onto: to ? +to.i : +pt.i, flip: pw.at.slice(0, 4) })) : Promise.resolve())
          : c.h.interact('foldOver', { line: c.cc && c.cc[c.line] != null ? c.cc[c.line] : c.line });
        return Promise.resolve(go).then(function () { if (pw) { rowVerdict(c, !!(a.cover || [])[j], a.mark); return null; } var cover = !!(a.cover || [])[j]; rowVerdict(c, cover, a.mark); if (cover || seeing(el)) return null;
          var s = c.host.querySelector('svg'), flap = s && s.querySelector('[data-cc-part="flap"]'), face = flap && flap.querySelector('[data-cc-part="flap-face"]'), edge = s && s.querySelector('[data-cc-part="edge"]'); if (!face || !edge) return null;
          var g = node('g', {}); c.ov.appendChild(g); c.misfit = [g]; var fd = face.getAttribute('d'), tf = flap.getAttribute('transform'), sd = edge.getAttribute('d');
          return Promise.all([fadeIn(outside(g, fd, tf, sd, null), el), fadeIn(outside(g, sd, null, fd, tf), el)]); }); });   // the part sticking out; the part left uncovered
    }).then(function () { return wait(ms(el, '--cc-hold', 900) || 0); }).then(function () { return a.open === false ? null : PIECES.rowUnfold(L); });
  },
  rowUnfold: function (L) {
    var R = L.row; if (!R || !R.folded.length) return null; var el = L.el, list = R.folded.slice(); R.folded = [];
    return Promise.all(list.map(function (i) { var c = R.cells[i], m0 = c.misfit; c.misfit = []; if (c.neutral) { c.neutral = false; if (c.mark) { (c.mark.ccFo || c.mark).remove(); c.mark = null; } } return Promise.all(m0.map(function (n) { return fadeOut(n, el); })).then(function () { if (c.laid) { c.laid = false; return unlay(c.h); } return c.h.interact('unfoldOver', {}); }); }))
      .then(function () { rowBack(R); });
  },
  /* a shape of the row given as its pieces, folded and kept folded, then folded again on the paper as it lies (Content Canvas's foldKept,
     as one shape's foldKeep): a.shape its place, a.at the line, a.first the first of the kept folds (the others go away, the shape in hand) */
  rowFoldKeep: function (L, a) {
    var R = L.row, c = R && R.cells[+a.shape]; if (!c || !c.h || !a.at) return null; var el = L.el;
    var pre = a.first ? (R.folded.length ? PIECES.rowUnfold(L) : Promise.resolve()).then(function () {
      R.cells.forEach(function (x, i) { x.el.removeAttribute('data-rest'); if (i !== +a.shape) x.el.setAttribute('data-cc-away', ''); else x.el.removeAttribute('data-cc-away'); });
      return rowSpot(L, +a.shape); }).then(function () { return wait((ms(el, '--cc-enter', 340) || 0) + 80); }) : Promise.resolve();
    if (a.first) { (c.km || []).forEach(function (g) { (g.ccFo || g).remove(); }); c.km = []; c.kr = []; } if (a.mark && a.line != null) (c.kr = c.kr || []).push(+a.line);
    return pre.then(function () { R.kept = +a.shape; if (c.mark) { (c.mark.ccFo || c.mark).remove(); c.mark = null; } return c.h.interact('foldKept', { line: a.at.slice() }); })
      .then(function () { return wait(ms(el, '--cc-hold', 900) || 0); });
  },
  rowUnfoldKeep: function (L) {
    var R = L.row, c = R && R.kept != null ? R.cells[R.kept] : null; if (!c || !c.h) return null; R.kept = null;
    var folds = function () { return ((c.h.getConfig().values || {}).keptFolds || []).length; };
    var one = function () { var n = folds(); if (!n) return Promise.resolve(); return Promise.resolve(c.h.interact('unfoldKept', {})).then(function () { return folds() < n ? one() : null; }); };
    return one().then(function () { rowBack(R); rowKeptRight(c); });
  },
  /* the child taps the shapes the step names (rowArm: a.want their places, a.all every one before the board hears the pick) */
  rowArm: function (L, a) { var R = L.row; if (!R) return null; rowBack(R); rowSpot(L, null); R.want = (a.want || []).map(Number); R.need = a.all && R.want.length > 1 ? R.want.slice() : null; R.got = []; R.box.setAttribute('data-armed', ''); return null; },
  rowDisarm: function (L) { var R = L.row; if (!R) return null; R.want = null; R.need = null; R.got = []; R.box.removeAttribute('data-armed'); return null; },
  /* See it done, a judge: the right shapes ringed and picked (Content Canvas's own picked), the rest resting */
  rowJudge: function (L, a) {
    var R = L.row; if (!R) return null; var right = (a.right || []).map(Number);
    rowBack(R); return rowSpot(L, null).then(function () { R.cells.forEach(function (c, i) { if (right.indexOf(i) >= 0) { c.el.removeAttribute('data-rest'); cellVerdict(c, 'correct'); try { c.h.update({ values: { picked: true } }); } catch (e) { } }
      else { cellVerdict(c, null); c.el.setAttribute('data-rest', ''); } });
    sfx('right'); return wait(ms(L.el, '--cc-enter', 340)); });
  },
  /* spotlight: only the shapes named lit, the rest resting */
  rowLight: function (L, a) { var R = L.row; if (!R) return null; var keep = (a.keep || []).map(Number); rowBack(R);
    return rowSpot(L, keep.length === 1 ? keep[0] : null).then(function () { R.cells.forEach(function (c, i) { if (keep.indexOf(i) >= 0) c.el.removeAttribute('data-rest'); else c.el.setAttribute('data-rest', ''); }); return wait(ms(L.el, '--cc-enter', 340)); }); }
});
/* a shape of the row tapped while the step takes taps: a right one is ringed and picked (and, where the step needs every one it names, the
   board hears the pick once the last is tapped); a wrong one flashes red and the board hears it at once (its reply, the record's slip
   by the shape's name) */
/* a step opens (On your own, Step by step): a shape the child tapped, or the board judged, in the step before goes back to its plain
   state, its ring and fill gone, as a judged part does on every other whole (AI proposed, KIT.128; G4 Q153: step 3's fill and ring stood
   on heart A through steps 4 and 5 while heart D, halves too, stood plain). A fold's verdict on a shape's name stays */
function rowUnpick(L) {
  var R = L.row; if (!R) return;
  R.cells.forEach(function (c) { var was = c.hit.getAttribute('aria-pressed') === 'true' || c.el.hasAttribute('data-verdict');
    cellVerdict(c, null); c.hit.setAttribute('aria-pressed', 'false'); if (was && c.h) { try { c.h.update({ values: { picked: false } }); } catch (e) { } } });
}
/* a shape's cell takes the verdict as Content Canvas paints a card on a practice board (judge: its ring in the state's hue; wrong, a × on a red
   disc and one shake; Books' one verdict path, 9 Dec 2026); data-verdict stays as the player and the tests read it. null: taken off */
function cellVerdict(c, v) { var C = root.ContentCanvas; if (v === 'wrong' && seeing(c.el)) v = null; if (v) { c.el.setAttribute('data-verdict', v); try { C.judge(c.el, v, { sound: false }); } catch (e) { } } else { c.el.removeAttribute('data-verdict'); try { C.unjudge(c.el); } catch (e) { } } }
function rowTapped(L, i) {
  var R = L.row; if (!R || !R.want) return; var c = R.cells[i], right = R.want.indexOf(i) >= 0;
  R.cells.forEach(function (x) { if (x.el.getAttribute('data-verdict') === 'wrong') cellVerdict(x, null); });   // the next try starts again (KIT.64)
  if (right) { cellVerdict(c, 'correct'); c.hit.setAttribute('aria-pressed', 'true'); try { c.h.update({ values: { picked: true } }); } catch (e) { }
    if (R.need) { if (R.got.indexOf(i) >= 0) return; R.got.push(i); sfx('tick'); if (R.got.length < R.need.length) return; } }
  else cellVerdict(c, 'wrong');   // it stays until the next try (was taken off after --cc-hold)
  var s = R.slot.querySelector(':scope > .cc-component-frame svg') || R.slot;   // the board's own model: the pick is the model's
  s.dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { interaction: 'pick', args: { row: i }, target: [c.el] } }));
}
AI.pieces = Object.keys(PIECES);
root.CC08AI = Object.assign(AI, { split: split });
})(typeof window !== 'undefined' ? window : globalThis);
