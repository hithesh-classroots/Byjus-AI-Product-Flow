/* Visual models: the player's motion controls over Content Canvas's moves (6 Nov 2026; on Content Canvas's own moves since 3 Dec 2026).
   The moves themselves are Content Canvas's (ContentCanvas.<move> in canvas.js, linked from the classrootsedu repo through the content-canvas/
   submodule; nothing is copied here). VMoves keeps the names models.js calls, and adds only what the player decides:
   - pace and lands-at-once (rate, setReduced), passed to ContentCanvas.host({pacing, reducedMotion});
   - KIT.120's beat budget (play, beatMark, later, level, holdFloor, stagger, copies) and KIT.70's cut style (cutStyle, eachCut, cutScope);
   - hush and the plain picture (a step's first miss writes, numbers, frames and judges nothing);
   - the sound gate (gate, sound, calls, violations): Books plays each move's sound through ContentCanvas.sfx, gated to the step's list,
     and passes the same list to ContentCanvas.host({sounds}) so a Content Canvas part's own sounds obey it too;
   - reveal (aria-hidden, tab order) and the safe zone (keepIn, room, liftRoom, boxIn, fitBoard, and the camera: reach, reachFor).
   Delegated to Content Canvas (Phase B, notes/10-B-moves-map.md): bringIn, fadeIn, appear, leave, typeIn, draw, countBadge's numbering,
   glide, arc, hop, the cutting tools' art. Content Canvas plays each with {sound:false} and Books plays the sound the move always played.
   Still drawn here, each a Practice design Content Canvas does not carry yet (the map lists the Content Canvas update each would need):
   rest/unrest (a hued fill keeps its hue), judge (KIT.67's one wrong shake; no tick on a right part, kit 6 Nov), shadePart (the overlay rises),
   focusFrame (a frame inside the picture), glyphArrive (KIT.23's room and pulse), copyMove/moveAway's closing (KIT.96), partBump, wiggle (KIT.99),
   recount (KIT.94's step-back), arc with scaleTo (a count's numeral growing into the fraction), the scene interactions (slice, flap, turn, lay,
   sheetFold, countingShare) and the instruments (compass, pencil, dial: Books' own drawings only, deleted with them in phase A),
   and the camera's viewBox ease (KIT.70, the player's). */
(function () {
'use strict';
var NS = 'http://www.w3.org/2000/svg', forced = null, M = {}, QUIET = 0;
/* the pace of every move (1 = as the tokens say). The player's See it done 'video' preview plays a run of near-identical steps
   at a higher rate, so each move is still seen, only faster; nothing else sets it. */
/* the player's pace and lands-at-once reach Content Canvas too (its host settings, 1 Dec 2026), so a model Content Canvas draws
   (MO-04, MO-07, MO-10) plays at the player's pace and lands at once when the player says so, as Books' own models do */
function ccHost(o) { var C = window.ContentCanvas; if (C && typeof C.host === 'function') { try { C.host(o); } catch (e) { } } }
var RATE = 1; M.rate = function (r) { RATE = r > 0 ? +r : 1; ccHost({ pacing: RATE }); return RATE; };
/* KIT.120's beats (22 Nov): a move marks each beat the child must see as it starts, M.beatMark(kind, key): 'cut' (one whole), 'fold', 'try' or 'lay' (one
   target, or one copy where the count is the answer), 'count' (a unit numbered), and models.js marks each move it plays ('move', its id). The motion audit listens
   (M.onBeat) to count a play's beats; the product sets no listener, and nothing plays differently. */
M.onBeat = null;
M.beatMark = function (kind, key) { if (reduced()) return; beatSeen(kind, key); if (M.onBeat) { try { M.onBeat(kind, key); } catch (e) { } } };
/* KIT.120 in the player (22 Nov): the beat budget. The host opens a play, VMoves.play({level}), and closes it after, VMoves.play(null).
   Inside a play, always: teach the first, shorten the rest. The first beat of a kind (a try, a lay, a cut, a fold) plays in full; a later beat of that
   kind plays shortened: no tool travels (its lines are drawn at once), the piece does not lift or settle, it arrives directly. Each keeps its result and
   its verdict. Over the play's range of beats, the host gives a level (VModels.budgetFor finds it), each keeping the ones before it:
     1  a later beat's copies of one piece on one target arrive together, the first copy too (M.copies; outside level 1 the first plays
        in full and the rest arrive together, always)
     2  the polish goes: a settle's bounce
     3  the way back is shortened: a laid piece that has shown its result fades where it is (I.lay back)
   The first verdict of a play is typed out; a later one fades in whole, over --cc-enter (M.typeIn).
   Under the range, at every level: each move holds its result until its beat reaches its floor (M.holdFloor; models.js holdBeat), never a slower move.
   Never: two beats merged, a move faster than its timing token, a verdict skipped. Outside a play (the learning pages, a catch-up) nothing changes. */
var PLAY = null, KEYS = new WeakMap(), NKEY = 0;
/* the floor of a beat (KIT.120, Design 23 Nov: a result never flashes past): inside a play, each move holds until its beat has lasted the low end of its
   kind's range (a try or lay: compare_first, or compare when later; every other beat: mark), counted from the beat's start on the play's clock (the page's,
   or the motion audit's own, M.clock). The ranges are KIT.120's beat_ms, given by the host (VModels.budgetFor sets M.RANGE); no range, no floor. */
M.clock = null; M.RANGE = null;
function clockMs() { return M.clock ? M.clock() : (window.performance && performance.now ? performance.now() : Date.now()); }
M.play = function (o) { PLAY = o ? { level: Math.max(0, Math.min(3, Math.floor(+o.level || 0))), first: {}, later: false, beat: null, verdicts: 0, range: o.range || M.RANGE, t: null, countAsked: !!o.countAsked } : null; return PLAY ? { level: PLAY.level } : null; };
M.countAsked = function () { return !!(PLAY && PLAY.countAsked); };   // the play's step asks how many: each number is its own beat (KIT.120)
M.holdFloor = function () { if (!PLAY || reduced() || PLAY.t == null || !PLAY.range) return 0; var r = PLAY.range, k = PLAY.beat,
  lo = ((k === 'try' || k === 'lay') ? (PLAY.later ? r.compare : r.compare_first) : r.mark) || [0]; return Math.max(0, (+lo[0] || 0) - (clockMs() - PLAY.t)) * 1; };
/* a beat is later when its kind's first beat was on another target (copies on the same target stay in the same beat) */
function beatSeen(kind, key) { if (!PLAY) return; if (kind !== 'count') { PLAY.beat = kind === 'move' ? null : kind; PLAY.t = clockMs(); }   /* a number counted inside a beat is part of it */ if (!/^(try|lay|cut|fold)$/.test(kind)) return;
  var k = key && typeof key === 'object' ? (KEYS.get(key) || (KEYS.set(key, 'o' + (++NKEY)), KEYS.get(key))) : String(key);
  if (!(kind in PLAY.first)) PLAY.first[kind] = k; PLAY.later = PLAY.first[kind] !== k; }
M.later = function () { return !!(PLAY && PLAY.later); };   // a later beat of its kind: shortened (KIT.120)
M.level = function () { return PLAY ? PLAY.level : 0; };
/* STAGGER (Hithesh, 26 Nov, M02: "make them appear in sequence itself … overlap them … all the numbering activity is done in 2 seconds"): every item
   starts a little after the one before and runs its own move, so they overlap and arrive in order. Content Canvas's behaviour:stagger-by-count
   (practice, D7, Hithesh 7 Dec 2026: ContentCanvas.staggerByCount / staggerGap, read from the model's practice context): the run starts within
   600 ms; up to 3 items 160 ms apart, up to 10 600 ms / n (55 at least), up to 30 600 ms / n (20 at least, 160 at most); past 30 a row at a time
   (o.key(item) -> [x, y]), the rows staggered the same way. Books keeps which items and in what order. */
var PRACTICE = typeof document !== 'undefined' ? document.createElement('div') : null; if (PRACTICE) { PRACTICE.className = 'cc-board'; PRACTICE.setAttribute('data-context', 'practice'); }   /* a visual model is Practice's (context:practice): a practice board, as its host is */
M.stagger = function (list, fn, o) { list = Array.prototype.slice.call(list || []);
  if (list[0] && list[0].nodeType) return CC().staggerByCount(list, fn, o && o.key ? { key: o.key } : {});   /* things on the page: Content Canvas's behaviour:stagger-by-count (practice, D7) */
  /* things not drawn yet (the copies M.copies lays: data, not elements): Content Canvas's practice gap for that many, each started that far after the one before */
  if (list.length < 2 || reduced()) return Promise.all(list.map(function (x, i) { return fn(x, i, 0); }));
  var g = CC().staggerGap(list.length, PRACTICE) * RATE; return Promise.all(list.map(function (x, i) { return wait(i * g).then(function () { return fn(x, i, i); }); })); };
/* M.copies(list, fn): copies of one piece on one target, staggered (M.stagger): each copy starts a little after the one before, so they overlap and arrive
   in order. At level 1 or more (over the range) a later beat's copies all arrive together. A count that is the answer never goes through here: each of
   its copies is a beat, and beats are never merged. */
M.copies = function (list, fn, o) { list = Array.prototype.slice.call(list || []);
  if (list.length < 2) return list.length ? Promise.resolve(fn(list[0], 0)) : Promise.resolve();
  if (M.level() >= 1 && M.later()) return Promise.all(list.map(function (x, i) { return fn(x, i); }));
  return M.stagger(list, function (x, i) { return fn(x, i); }, o); };
function reduced() { return forced !== null ? forced : !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
M.setReduced = function (v) { forced = v; ccHost({ reducedMotion: v == null ? null : !!v }); }; M.reduced = reduced; M.forcedValue = function () { return forced; };
/* one motion switch for both systems (17 Nov, G4 Q352): Content Canvas asks the browser itself (matchMedia) whether motion is reduced, so a fast-forward (a jump to a step, the
   player's catch-up of the earlier steps, forced here) used to replay Relay's own moves at full speed: every cut of a bar again, ~2 s each, on every step. While the flag is forced,
   the reduced-motion query answers with it; otherwise the browser's own answer stands. */
(function () { if (!window.matchMedia || window.matchMedia.__vm) return; var mm0 = window.matchMedia.bind(window), fake = function (q, on) { return { matches: on, media: q, onchange: null, addListener: function () { }, removeListener: function () { }, addEventListener: function () { }, removeEventListener: function () { }, dispatchEvent: function () { return false; } }; };
  window.matchMedia = function (q) { var m = /prefers-reduced-motion\s*:\s*(reduce|no-preference)/.exec(String(q)); if (forced !== null && m) return fake(q, m[1] === 'reduce' ? !!forced : !forced); return mm0(q); };
  window.matchMedia.__vm = true; })();
/* the cut's style, the host's to choose (17 Nov, Hithesh on G4 Q352: "for the practice ... we basically make all the slice lines simultaneously"): 'tool' (the default: the tool
   travels each line in turn, the design system's own slice) or 'together' (no tool: every line of a cut is cut at once, its trail drawn together with the tool's own sound, and the
   wholes a step cuts are cut at the same time). Practice sets 'together'; the learning pages keep the tool. */
/* KIT.70 (Hithesh, 21 Nov): the style is picked by how many cuts the step makes, the same on the learning pages and in practice. 'auto' (the
   default): a step of two cuts or fewer (one whole cut once or twice, two wholes cut once each) keeps the tool; three cuts or more, or three
   wholes or more, are cut at once with no tool. 'tool' and 'together' force one style (the motion audit plays both). */
var CUT_STYLE = 'auto', SCOPE = null;   // SCOPE: the cuts and wholes of the step now playing ({cuts, wholes}), set by M.cutScope and M.eachCut
M.cutStyle = function (v) { if (v === 'tool' || v === 'together' || v === 'auto') CUT_STYLE = v; return CUT_STYLE; };
M.CUT_TOOL_MAX = 2;   // the most cuts a step may make with the tool (KIT.70)
/* does a step of these cuts and wholes cut together? (KIT.70) */
M.cutsTogether = function (cuts, wholes) { if (M.later()) return true;   /* KIT.120: the tool travels on a play's first cut only */ if (CUT_STYLE !== 'auto') return CUT_STYLE === 'together'; return (wholes || 1) >= 3 || (cuts || 0) > M.CUT_TOOL_MAX; };
M.cutTogether = function () { return SCOPE ? M.cutsTogether(SCOPE.cuts, SCOPE.wholes) : CUT_STYLE === 'together'; };
/* M.cutScope({cuts, wholes}, fn): fn's cuts are one step's, so every slice in it takes the step's style (a model that cuts several wholes its own way) */
M.cutScope = function (sc, fn) { var was = SCOPE; SCOPE = { cuts: sc.cuts || 0, wholes: sc.wholes || 1 }; var done = function (r) { SCOPE = was; return r; };
  try { return Promise.resolve(fn()).then(done, function (e) { SCOPE = was; throw e; }); } catch (e) { SCOPE = was; throw e; } };
/* M.eachCut(list, fn, cutsEach): a step that cuts several wholes: with the tool one after another, together all at the same time. cutsEach (a
   number, or a function of the whole) counts each whole's cuts; unknown, each whole counts as one */
M.eachCut = function (list, fn, cutsEach) { list = Array.prototype.slice.call(list || []);
  var n = list.reduce(function (t, x, i) { return t + (typeof cutsEach === 'function' ? (+cutsEach(x, i) || 1) : (+cutsEach || 1)); }, 0), sc = { cuts: n, wholes: list.length };
  return M.cutScope(sc, function () { if (M.cutsTogether(sc.cuts, sc.wholes)) return Promise.all(list.map(function (x, i) { return fn(x, i); }));
    return list.reduce(function (ch, x, i) { return ch.then(function () { return fn(x, i); }); }, Promise.resolve()); }); };
M.cutLog = [];   // every slice played: {tool, cuts, together} (the motion audit reads it: a tool on three cuts or more fails KIT.70)
M.quiet = function (on) { QUIET = Math.max(0, QUIET + (on ? 1 : -1)); };   // a fast-forward (a jump to a step) plays no sound
/* hush (Admin, 26 Nov 2026: a step's first miss in Step by step plays its moves, never the answer): while hushed, a move that plays
   with motion writes no words (typeIn), numbers nothing (countBadge), frames no answer (answerFrame), brings in no sign (glyphArrive)
   and judges nothing (judge). A silent replay (quiet) is never hushed, so what earlier steps wrote stays written. */
var HUSH = 0;
M.hush = function (on) { HUSH = Math.max(0, HUSH + (on ? 1 : -1)); };
M.hushed = function () { return HUSH > 0 && QUIET === 0; };
/* a plain picture (the player's .vm-plain: Try it, a step's first miss; Admin, 26 Nov 2026): nothing written, numbered, framed or judged in it, live or replayed */
var plainAt = function (e) { e = Array.isArray(e) || (e && typeof e.length === 'number' && !e.nodeType) ? e[0] : e; return !!(e && e.closest && e.closest('.vm-plain')); };
function rootOf(el) { return (el && el.closest && el.closest('.vm')) || document.body; }
function token(root, name) { var c = root.__vmTok || (root.__vmTok = {}); return name in c ? c[name] : (c[name] = getComputedStyle(root).getPropertyValue('--vm-' + name).trim()); }
function ms(root, name, mul) { var v = token(root, name), n = parseFloat(v) || 0; if (!/ms$/.test(v) && /s$/.test(v)) n *= 1000; return n * (mul || 1) / RATE; }
function px(root, name) { return parseFloat(token(root, name)) || 0; }
/* --cc-overshoot is a ratio in Content Canvas 2.4.0 (.07): its settle overshoots by that share of the lift, 12 px for an object
   that was not held (canvas.js settle). Read in px here, the way the moves below use it; a px value (the old fallback) stays px. */
function overshoot(root) { var v = String(token(root, 'overshoot') || '').trim(), n = parseFloat(v); return !n ? 4 : /px$/.test(v) || n >= 1 ? n : 12 * n; }
function wait(t) { return new Promise(function (r) { setTimeout(r, t / RATE); }); }
function arr(x) { return x == null ? [] : (x.length != null && typeof x !== 'string' && !x.tagName ? Array.prototype.slice.call(x) : [x]); }
function apply(el, k) { for (var p in k) { if (p !== 'offset' && p !== 'easing') el.style[p] = k[p]; } }
function anim1(el, kf, o) {
  o = o || {}; var root = rootOf(el), last = kf[kf.length - 1];
  var dur = reduced() ? 0 : (o.dur != null ? o.dur / RATE : ms(root, o.token || 'enter'));
  if (!dur || !el.animate) { apply(el, last); return Promise.resolve(el); }
  if (!o.free) M.reachFor(el, kf);   // the camera pulls back first if the move would leave the safe zone (KIT.70)
  var a = el.animate(kf, { duration: dur, delay: o.delay || 0, easing: o.ease || token(root, 'ease-' + (o.easeName || 'move')) || 'ease', fill: 'both' });
  return a.finished.then(function () { apply(el, last); a.cancel(); return el; }, function () { apply(el, last); return el; });
}
/* a piece's edges and marks live in a layer above every fill (so a shared edge is never covered by a neighbour's shade): they follow the piece through every move */
function anim(el, kf, o) { var p = anim1(el, kf, o); if (el._edges) anim1(el._edges, kf, o); return p; }
function stagger(els, fn, root, mul) { var gap = ms(root, 'stagger', mul || 1); return Promise.all(els.map(function (e, i) { return fn(e, reduced() ? 0 : i * gap, i); })); }
function tr(x, y, s) { return 'translate(' + (+x || 0) + 'px,' + (+y || 0) + 'px)' + (s != null ? ' scale(' + s + ')' : ''); }
/* hidden things are not read and not tabbable until they are shown */
function reveal(e, on) {
  if (on && M.keepIn) M.keepIn(e);   // a text shown is inside the safe zone (KIT.70)
  [e, e && e._edges].forEach(function (t) { if (!t) return; if (t.classList && t.classList.contains('vm-n')) return; if (on) t.removeAttribute('aria-hidden'); else t.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(t.querySelectorAll('[data-ti]'), function (x) { x.setAttribute('tabindex', on ? x.getAttribute('data-ti') : '-1'); }); });
}
M.reveal = reveal; M.NS = NS; M.wait = wait;

/* ---------- entering and leaving: Content Canvas's moves ---------- */
function CC() { return window.ContentCanvas; }
var QUIET_CC = { sound: false };   // Content Canvas plays the motion; Books plays the move's sound (the gate, the audit)
/* a thing and its edges layer (a piece's edges and marks live in a layer above every fill, and follow it) */
function withEdges(els) { var out = []; arr(els).forEach(function (e) { out.push(e); if (e && e._edges) out.push(e._edges); }); return out; }
/* bringIn: Content Canvas brings a hidden object in to full strength over --cc-morph (through the recede level). Books hides by opacity, so the
   object is marked hidden at full opacity in the same frame, and Content Canvas brings it in from there, as Books always did from nothing. */
M.bringIn = function (el) { reveal(el, true);
  return Promise.all(withEdges(el).map(function (e) { e.style.opacity = 1; e.setAttribute('hidden', ''); return CC().bringIn(e); })).then(function () { return el; }); };
/* fadeIn, appear: the end state (opacity 1) is written first, and Content Canvas plays into it */
M.fadeIn = function (els) { els = arr(els); els.forEach(function (e) { reveal(e, true); }); var all = withEdges(els); all.forEach(function (e) { e.removeAttribute('hidden'); e.style.opacity = 1; }); return CC().fadeIn(all, QUIET_CC); };
M.appear = function (els) { els = arr(els); var gap = reduced() ? 0 : ms(rootOf(els[0]), 'stagger');
  els.forEach(function (e, i) { reveal(e, true); e.style.opacity = 1; M.sound('tick', 0, { delay: i * gap }); }); return CC().appear(els, { stagger: gap, sound: false }); };
/* leave: it fades from where it shows and stays in place at opacity 0 (hide:false), read by no one */
M.leave = function (els) { els = arr(els); return CC().leave(withEdges(els), { hide: false }).then(function () { els.forEach(function (e) { reveal(e, false); }); }); };
/* typeIn: the string is written into its text element a symbol each --cc-type-gap (Content Canvas's typeIn, one-element form); a tick per symbol, at most 6 */
M.typeIn = function (el, text, o) {
  if (M.hushed() || (plainAt(el) && !(el && el.matches && el.matches('.vm-pg-cut text[data-verdict]')))) { if (el) el.textContent = ''; return Promise.resolve(el); }   // hush: nothing written (the cut Playground's verdict excepted: Admin, 28 Nov 2026, G4 W01, "then say whether it is equal or not")
  text = String(text); reveal(el, true); el.removeAttribute('hidden'); el.style.opacity = 1;
  /* KIT.120: a verdict is the words a try or lay ends on; in a play the first verdict is typed out and later ones fade in whole */
  if (PLAY && /^(try|lay)$/.test(PLAY.beat || '') && !reduced() && PLAY.verdicts++ > 0) { el.textContent = text; M.keepIn(el); M.sound('tick'); return CC().fadeIn(el, QUIET_CC).then(function () { return el; }); }
  el.textContent = text; M.keepIn(el);   // placed by its whole wording, inside the safe zone (KIT.70)
  var gap = reduced() ? 0 : ms(rootOf(el), 'type-gap'); if (!gap) return Promise.resolve(el);
  for (var i = 0; i < Math.min(6, text.length); i++) M.sound('tick', 0, { delay: i * gap });
  return CC().typeIn(el, text, { sound: false }).then(function () { return el; });
};

/* ---------- attention: the part under study stays, the rest of its whole recedes in place (rest); honours the reduced-motion flag like every move ---------- */
/* rest and unrest are Content Canvas's (KIT.29, KIT.93): what rests takes data-rest at the kit's --cc-rest or --cc-recede and its readable text the
   muted state; unrest lifts it back over --cc-enter. Books shows a thing at inline opacity 1, which a stylesheet cannot lower, so a thing Content
   Canvas rests gives up its inline 1 while it rests (_ccOp) and takes it back as it comes up; M.shown reads a resting thing as shown. A hued fill keeps
   its hue (data-rested, moves.css). */
function lend(e) { if (e.dataset && e.dataset.rest && e.style.opacity === '1') { e.style.opacity = ''; e._ccOp = true; } }
M.rest = function (keep, others, o) { others = arr(others); var els = withEdges(others);
  others.forEach(function (e) { e._rested = true; if (e.hasAttribute && e.hasAttribute('data-hue') && e.classList.contains('vm-shade')) e.setAttribute('data-rested', ''); });
  var done = CC().rest(arr(keep), els, { level: o && o.level === 'recede' ? 'recede' : 'rest' });
  els.forEach(function (e) { lend(e); if (e.querySelectorAll) Array.prototype.forEach.call(e.querySelectorAll('[data-rest]'), lend); }); return done; };
M.unrest = function (els) { els = arr(els); var all = withEdges(els); els.forEach(function (e) { e._rested = false; if (e.removeAttribute) e.removeAttribute('data-rested'); });
  var done = CC().unrest(all);
  all.forEach(function (e) { [e].concat(e.querySelectorAll ? Array.prototype.slice.call(e.querySelectorAll('*')) : []).forEach(function (t) { if (t._ccOp) { t._ccOp = false; if (t.style.opacity === '') t.style.opacity = 1; } }); }); return done; };
/* shown: a thing Books has shown (inline opacity above 0), or one resting that Content Canvas holds at its rest level */
M.shown = function (e) { return +e.style.opacity > 0 || (!!e._ccOp && e.style.opacity === ''); };
M.full = function (e) { return e.style.opacity === '1' || (!!e._ccOp && e.style.opacity === ''); };   /* shown at full strength, or resting */

/* ---------- changing place ---------- */
function at(el) { return el._t || (el._t = [0, 0]); }
function moveBy(el, dx, dy, o) { var t = at(el), from = tr(t[0], t[1]), to = [t[0] + dx, t[1] + dy]; el._t = to; return anim(el, [{ transform: from }, { transform: tr(to[0], to[1]) }], o); }
M.moveBy = moveBy; M.at = at;
function dur(root, dist, minTok) { var perUnit = ms(root, 'morph') / 150; return Math.max(ms(root, minTok || 'fast'), Math.min(ms(root, 'morph') * 2, dist * perUnit)); }   // constant speed per unit distance
/* glide, arc, hop: Content Canvas's moves. Books keeps each thing's place as its transform (el._t, which models.js reads with M.at);
   Content Canvas measures the thing, lets the new transform place it, and travels the difference on its translate channel (FLIP), so both
   agree where it rests. The camera pulls back first when the path would leave the safe zone (KIT.70, M.reachFor). */
function travelTo(e, v) { var t = at(e), to = [t[0] + v[0], t[1] + v[1]]; return { from: tr(t[0], t[1]), to: tr(to[0], to[1]), set: function () { e._t = to; e.style.transform = tr(to[0], to[1]); if (e._edges) e._edges.style.transform = tr(to[0], to[1]); } }; }
M.glide = function (els, delta, o) { els = arr(els); M.sound('whoosh', 600);
  var moves = els.map(function (e, i) { var v = typeof delta === 'function' ? delta(e, i) : delta, m = travelTo(e, v); M.reachFor(e, [{ transform: m.from }, { transform: m.to }]); return m; });
  return CC().glide(withEdges(els), function () { moves.forEach(function (m) { m.set(); }); }); };
/* arc: one parabola to --cc-arc-lift (or the lift asked), never higher than the room above (KIT.70); a later beat travels flat (KIT.120) */
M.arc = function (el, o) {
  if (o.scaleTo) return arcScaled(el, o);
  var root = rootOf(el), dx = o.dx, dy = o.dy, lift = M.later() ? 0 : M.liftRoom(el, o.lift || (o.hop ? px(root, 'hop-lift') : px(root, 'arc-lift')) || 28, dx, dy), m = travelTo(el, [dx, dy]), t = at(el);
  M.reachFor(el, [{ transform: m.from }, { transform: tr(t[0] + dx / 2, t[1] + dy / 2 - lift) }, { transform: m.to }]);
  var D = reduced() ? 0 : ms(root, 'morph'), unit = px(root, 'arc-lift') || 50;
  if (!o.quiet) M.sound('whoosh', D, { delay: o.delay || 0 });
  return CC().arc(withEdges(el), function () { m.set(); }, { lift: lift / unit, delay: o.delay || 0, sound: false }).then(function () { M.sound(o.land || 'drop'); return el; });
};
/* arc with scaleTo: a count's numeral grows to the fraction's size on the way (models.js travel; part of the kit ask 'glyph arrive'). Content
   Canvas never scales to highlight (IR01), so this one stays Books' own until the ask is answered. */
function arcScaled(el, o) {
  var root = rootOf(el), t = at(el), dx = o.dx, dy = o.dy, lift = M.later() ? 0 : M.liftRoom(el, o.lift || px(root, 'arc-lift') || 28, dx, dy), d = Math.hypot(dx, dy), N = 14, kf = [], sc = o.scaleTo;
  el._t = [t[0] + dx, t[1] + dy];
  for (var k = 0; k <= N; k++) { var u = k / N; kf.push({ transform: tr(t[0] + dx * u, t[1] + dy * u - 4 * lift * u * (1 - u), 1 + (sc - 1) * u), offset: u }); }
  if (!o.quiet) M.sound('whoosh', dur(root, d), { delay: o.delay || 0 });
  return anim(el, kf, { dur: dur(root, d), easeName: 'move', delay: o.delay || 0 }).then(function () { M.sound(o.land || 'drop'); return el; });
}
/* hop: Content Canvas's hop (small arcs of --cc-hop-lift); a tick on landing, no whoosh */
M.hop = function (el, o) { var m = travelTo(el, [o.dx, o.dy]); M.reachFor(el, [{ transform: m.from }, { transform: m.to }]);
  var go = function () { return CC().hop(el, function () { m.set(); }, { sound: false }).then(function () { M.sound('tick'); return el; }); };
  return o.delay && !reduced() ? wait(o.delay).then(go) : go(); };
/* KIT.99 (22 Nov): a copy that does not fit wiggles once where it waits, just outside its target, before it goes back (el: a group of its own, so its
   travel stays its parent's) */
M.wiggle = function (el) { if (reduced()) return Promise.resolve(el); return anim1(el, [{ transform: tr(0, 0) }, { transform: tr(-5, 0) }, { transform: tr(5, 0) }, { transform: tr(-3, 0) }, { transform: tr(0, 0) }], { token: 'morph', easeName: 'move' }); };
/* COPY-AND-MOVE: the original is untouched; a copy bringIn()s on top of it, then glides (or arcs) away. Returns the copy. */
M.copyMove = function (src, o) {
  var c = src.cloneNode(true); c.removeAttribute('id'); c.setAttribute('data-copy', ''); c.style.opacity = 0; c._t = [0, 0]; c.setAttribute('aria-hidden', 'true'); c.style.pointerEvents = 'none';
  Array.prototype.forEach.call(c.querySelectorAll('[tabindex]'), function (x) { x.removeAttribute('tabindex'); });
  (o.layer || src.parentNode).appendChild(c);
  return M.bringIn(c).then(function () { c.removeAttribute('aria-hidden'); return (o.arc ? M.arc(c, { dx: o.dx, dy: o.dy, lift: o.lift }) : M.glide([c], [o.dx, o.dy])); }).then(function () { return c; });
};
/* MOVE-AWAY: the part leaves and the shape it left is closed: the edges of the open side are drawn (closing = path elements) */
M.moveAway = function (piece, o) { return M.arc(piece, { dx: o.dx, dy: o.dy, lift: o.lift }).then(function () { return Promise.all(arr(o.closing).map(function (p) { return M.draw(p); })); }); };

/* ---------- writing and drawing ---------- */
/* draw: Content Canvas's draw over --cc-draw (o.rule: a rule's tick or unit line, over --cc-enter); a dashed line keeps its dash (data-dash) once drawn. The sound is
   Books' (o.sound: a hundredths sweep draws with 'sweep'), once per step. */
M.draw = function (shape, o) { o = o || {};
  var root = rootOf(shape), dash = shape.getAttribute('data-dash'); reveal(shape, true); shape.style.opacity = 1; shape.removeAttribute('hidden');
  M.sound(o.sound || 'scratch', ms(root, 'draw'), { delay: o.delay || 0, once: true });
  shape.style.strokeDasharray = ''; shape.style.strokeDashoffset = '0';
  if (!shape.getTotalLength) return CC().fadeIn(shape, QUIET_CC).then(function () { return shape; });   // not a line: it fades in over the same beat
  var go = function () { return CC().draw(shape, { rule: !!o.rule, sound: false }).then(function () { shape.style.strokeDasharray = dash || 'none'; return shape; }); };
  return o.delay && !reduced() ? wait(o.delay).then(go) : go();
};
/* each unit is numbered in turn, one --cc-beat apart; o.keep leaves the numerals standing (counting a fraction's parts), else they give way to o.labelEl */
/* TWO COUNTS ON ONE PICTURE (Hithesh, 16 Nov, G4 Q111 in M5: every part numbered 1 to 6, then the coloured ones 1, 2 written beside them at the same size,
   "What are these numbers? ... it looks random"). A count that starts again at 1 while an earlier count's numerals still stand is a new count, and the
   picture says so: the earlier numerals step back, each to the top-right corner of its part (still inside it), small and half seen (history); the new
   count's numerals are written large in the middle of their parts. A part is the numeral's data-cell box ("x y w h") when the scene gives one, else the
   smallest filled shape under it. A numeral on no part (under a strip) steps back where it is. */
/* a filled shape under a point of the scene's own drawing (svg units): whether the point is in it, and its box in svg units. A Content Canvas part
   lies in its own svg inside a foreignObject, in its own units: the point is carried into them (and the box back) through the screen, so a count on a
   Content Canvas whole finds its parts as on Books' own (1 Dec 2026: earlier its points were tested in the wrong units and the numerals stepped back apart) */
function shapeAt(e, svg, px, py, t) {   /* t: the numeral; its own space is the one its x and y are in (a scene that stands shifted in the middle moves its numerals in a group: 3 Dec 2026) */
  var own = e.ownerSVGElement, bb; try { bb = e.getBBox(); } catch (x) { return null; }
  if (!own || own === svg) { var q = svg.createSVGPoint(); q.x = px; q.y = py; var ins = false; try { ins = e.isPointInFill(q); } catch (x) { } return { inside: ins, x: bb.x, y: bb.y, w: bb.width, h: bb.height }; }
  var sp = t && t.parentNode && t.parentNode.getScreenCTM ? t.parentNode : svg, a = sp.getScreenCTM && sp.getScreenCTM(), b = e.getScreenCTM && e.getScreenCTM(); if (!a || !b) return null;
  var toE = b.inverse().multiply(a), toS = a.inverse().multiply(b), p = new DOMPoint(px, py).matrixTransform(toE), q2 = own.createSVGPoint(); q2.x = p.x; q2.y = p.y;
  var inside = false; try { inside = e.isPointInFill(q2); } catch (x) { }
  var cs = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(function (c) { return new DOMPoint(c[0], c[1]).matrixTransform(toS); });
  var xs = cs.map(function (c) { return c.x; }), ys = cs.map(function (c) { return c.y; }), x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
  /* el: the part as recount asks of it (isPointInFill at a point in svg units), carried into the part's own units */
  var el = { isPointInFill: function (q) { var r = new DOMPoint(q.x, q.y).matrixTransform(toE), q3 = own.createSVGPoint(); q3.x = r.x; q3.y = r.y; return e.isPointInFill(q3); } };
  return { inside: inside, x: x0, y: y0, w: Math.max.apply(null, xs) - x0, h: Math.max.apply(null, ys) - y0, el: el };
}
function cellOf(t, svg) {
  var dc = t.getAttribute('data-cell'); if (dc) { var b = dc.split(/\s+/).map(Number); if (b.length === 4 && b.every(isFinite)) return { x: b[0], y: b[1], w: b[2], h: b[3], el: null }; }
  var px = +t.getAttribute('x'), py = +t.getAttribute('y') - 6, vb = svg.viewBox && svg.viewBox.baseVal, big = vb && vb.width ? vb.width * vb.height * 0.6 : Infinity, best = null;
  Array.prototype.forEach.call(svg.querySelectorAll('rect,path,polygon,circle,ellipse'), function (e) {
    if (!e.isPointInFill || e.closest('text') || e.closest('.cc-tool')) return; var cs = getComputedStyle(e); if (!cs.fill || cs.fill === 'none' || cs.display === 'none') return;
    var sh = shapeAt(e, svg, px, py, t); if (!sh) return; var area = sh.w * sh.h; if (!area || area > big || (best && area >= best.a)) return;
    if (sh.inside) best = { a: area, x: sh.x, y: sh.y, w: sh.w, h: sh.h, el: e.ownerSVGElement === svg ? e : sh.el }; });
  return best;
}
function wholeOf(t, svg) {   // the largest filled shape under a numeral, short of the board itself
  var c = cellOf(t, svg), px = c && !c.el ? c.x + c.w / 2 : +t.getAttribute('x'), py = c && !c.el ? c.y + c.h / 2 : +t.getAttribute('y') - 6, vb = svg.viewBox && svg.viewBox.baseVal, big = vb && vb.width ? vb.width * vb.height * 0.6 : Infinity, best = null, ba = 0;
  Array.prototype.forEach.call(svg.querySelectorAll('rect,path,polygon,circle,ellipse'), function (e) {
    if (!e.isPointInFill || e.closest('text') || e.closest('.cc-tool')) return; var cs = getComputedStyle(e); if (!cs.fill || cs.fill === 'none' || cs.display === 'none') return;
    var sh = shapeAt(e, svg, px, py, t); if (!sh) return; var area = sh.w * sh.h; if (!area || area > big || area <= ba) return;
    if (sh.inside) { best = e.ownerSVGElement === svg ? e : sh.el; ba = area; } });
  return best;
}
function cornerIn(c, svg) {   // the top-right corner of a part, pulled in until it lies inside the part
  var cx = c.x + c.w / 2, cy = c.y + c.h / 2, kx = c.x + c.w - 11, ky = c.y + 17;
  if (!c.el) return [kx, ky];
  for (var t = 1; t >= 0.2; t -= 0.1) { var x = cx + (kx - cx) * t, y = cy + (ky - cy) * t; try { var q = svg.createSVGPoint(); q.x = x; q.y = y - 6; var q2 = svg.createSVGPoint(); q2.x = x + 8; q2.y = y - 12; if (c.el.isPointInFill(q) && c.el.isPointInFill(q2)) return [x, y]; } catch (e) { break; } }
  return [cx + (kx - cx) * 0.2, cy + (ky - cy) * 0.2];
}
/* how strong a number that has stepped back stays: half, unless the scene says (MO-10: 1, in its muted colour; 3 Dec 2026) */
function oldOp(t) { var sv = t && t.ownerSVGElement, v = sv && sv.getAttribute('data-count-old-opacity'); return v ? +v : 0.5; }
M.oldOp = oldOp;
function recount(units) {
  var svg = units[0] && units[0].ownerSVGElement; if (!svg) return Promise.resolve();
  var run = svg._countRun || 0, fresh = String(units[0].textContent).trim() === '1';
  var earlier = fresh ? Array.prototype.filter.call(svg.querySelectorAll('text.vm-n[data-count-run]'), function (t) { return units.indexOf(t) < 0 && !t.hasAttribute('data-count-old') && !t.classList.contains('mut') && !t.classList.contains('vm-n-arrived') && !t.closest('[data-moving]') && +getComputedStyle(t).opacity > 0.3; }) : [];
  /* only the earlier count on the same thing steps back: the same numeral group when the scene keeps one per shape, else the same whole (the largest
     filled shape under the new count's first numeral), so counting whole B leaves whole A's numerals as they are */
  if (earlier.length) { var par = units[0].parentNode; if (par && par.parentNode !== svg) earlier = earlier.filter(function (t) { return t.parentNode === par; });
    else { var wh = wholeOf(units[0], svg); if (wh) earlier = earlier.filter(function (t) { try { var q = svg.createSVGPoint(); q.x = +t.getAttribute('x'); q.y = +t.getAttribute('y') - 6; return wh.isPointInFill(q); } catch (e) { return true; } }); } }
  if (fresh && (earlier.length || !run)) run = svg._countRun = run + 1;
  units.forEach(function (u) { u.setAttribute('data-count-run', String(run)); });
  if (!earlier.length) return Promise.resolve();
  /* a numeral is centred in its cell only when it is the cell's one numeral: where several fall in one cell (cells drawn with dashed lines inside one
     shape, MO-11), they stay where the scene put them (Design, 23 Nov: the 12 numbers sat on two spots) */
  var cs = units.map(function (u) { return cellOf(u, svg); }), ck = cs.map(function (c) { return c ? [c.x, c.y, c.w, c.h].map(Math.round).join(',') : null; });
  /* M02 live review (Admin, 24 Nov, G4 Q57: "the numbers are all messed up on that square"): a part that is not a box (a triangle of a square cut corner
     to corner) has the box round it as its cell, so a counted triangle whose square-mate was not counted was centred on the square, on the cut line, at the
     large size. Only a part that fills its box (its four inner corners inside it) is centred; any other keeps the place the scene gave it. */
  var boxy = function (c) { if (!c || !c.el || !c.el.isPointInFill) return true; try { return [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]].every(function (f) { var q = svg.createSVGPoint(); q.x = c.x + f[0] * c.w; q.y = c.y + f[1] * c.h; return c.el.isPointInFill(q); }); } catch (e) { return true; } };
  units.forEach(function (u, i) { var c = cs[i]; if (!c || ck.filter(function (k) { return k === ck[i]; }).length > 1 || !boxy(c)) return; u.setAttribute('x', (c.x + c.w / 2).toFixed(1)); u.setAttribute('y', (c.y + c.h / 2 + (Math.min(c.w, c.h) >= 48 ? 9 : 6)).toFixed(1)); if (Math.min(c.w, c.h) >= 48) u.classList.add('lg'); });
  /* several earlier numerals bound for one corner (a whole counted part by part, then counted again: Design, 23 Nov, the digits sat on top of each other in
     MO-10 and MO-11): only the earlier total steps back there; the others fade where they are */
  var dest = earlier.map(function (t) { var c = cellOf(t, svg); return c ? cornerIn(c, svg) : [+t.getAttribute('x'), +t.getAttribute('y')]; }), keepAt = {};
  earlier.forEach(function (t, i) { var k = Math.round(dest[i][0]) + ',' + Math.round(dest[i][1]), n = parseFloat(t.textContent) || 0; if (!(k in keepAt) || n > keepAt[k].n) keepAt[k] = { i: i, n: n }; });
  return Promise.all(earlier.map(function (t, i) {
    var x0 = +t.getAttribute('x'), y0 = +t.getAttribute('y'), to = dest[i], k = Math.round(to[0]) + ',' + Math.round(to[1]);
    t.setAttribute('data-count-old', ''); t.classList.remove('lg'); t.classList.add('sm');
    if (keepAt[k].i !== i) return anim(t, [{ opacity: +getComputedStyle(t).opacity || 1 }, { opacity: 0 }], { easeName: 'in' }).then(function () { t.style.opacity = 0; });
    return anim(t, [{ transform: tr(0, 0), opacity: 1 }, { transform: tr(to[0] - x0, to[1] - y0), opacity: oldOp(t) }], { token: 'morph', easeName: 'move' })
      .then(function () { t.style.transform = ''; t.setAttribute('x', to[0].toFixed(1)); t.setAttribute('y', to[1].toFixed(1)); t.style.opacity = oldOp(t); });
  }));
}
/* KIT.120 (Design, 23 Nov; staggered since 26 Nov, M.stagger): inside a play whose step does not ask for the count, the units are numbered staggered,
   in order, overlapping, the run in about 2 s; where the step asks how many (M.countAsked), or outside a play, each
   unit is numbered in turn, one --cc-beat apart, each its own beat. */
M.countBadge = function (units, o) {
  if (M.hushed() || plainAt(units)) return Promise.resolve();   // hush: nothing numbered
  o = o || {}; units = arr(units); var root = rootOf(units[0]), beat = M.beat(units[0]), chain = o.keep ? recount(units) : Promise.resolve();
  /* one numeral: Content Canvas's count badge in its numerals form (KIT.94: the numerals written in their parts, no box), held for `hold` */
  var one = function (u, tick, hold) { M.beatMark('count', u); reveal(u, true); u.style.opacity = 1; if (tick) M.sound('tick'); return CC().countBadge([u], { numerals: true, keep: true, beat: hold, sound: false }); };
  /* staggered (M.stagger; Hithesh, 26 Nov): each numeral starts a little after the one before, in order, the run in about 2 s; a tick at most every 120 ms */
  if (PLAY && !PLAY.countAsked && units.length > 1) { var gp = CC().staggerGap(units.length, units[0]) * RATE, every = gp >= 120 ? 1 : Math.ceil(120 / Math.max(gp, 1));
    chain = chain.then(function () { var ticked = {}; return M.stagger(units, function (u, i, k) { var t = k !== i ? !ticked[k] : k % every === 0; ticked[k] = 1; return one(u, t, 0); }, o); })   /* k !== i: Content Canvas goes a row at a time (k the row), a tick on each row's first */.then(function () { return beat ? wait(beat) : null; }); }
  else units.forEach(function (u) { chain = chain.then(function () { return one(u, true, beat); }); });
  if (o.keep) return chain;
  return chain.then(function () { return CC().leave(units, { hide: false }); }).then(function () { return o.labelEl ? M.typeIn(o.labelEl, o.label) : null; });
};
M.focusFrame = function (frame, box) {
  var root = rootOf(frame), shown = M.shown(frame);
  function set() { frame.setAttribute('x', box[0]); frame.setAttribute('y', box[1]); frame.setAttribute('width', box[2]); frame.setAttribute('height', box[3]); frame.style.transform = ''; }
  if (!shown) { set(); return anim(frame, [{ opacity: 0 }, { opacity: 1 }], { token: 'fast', easeName: 'out' }); }
  var dx = box[0] - (+frame.getAttribute('x')), dy = box[1] - (+frame.getAttribute('y'));
  return anim(frame, [{ transform: tr(0, 0) }, { transform: tr(dx, dy) }], { token: 'enter' }).then(set);
};
/* glyph arrive (the sign of a comparison, KIT.23 / KIT.28): Content Canvas's glyphArrive. The slot's neighbours (left, right) glide apart over
   --cc-morph to open a gap of o.gap where the sign sits; the sign comes in there over --cc-enter and pulses once (--cc-pulse-scale); > and <
   then teeter once (Content Canvas's teeter, --cc-teeter). Under reduced motion the gap is open and the sign in place at once. Books keeps
   which sign, between which two, and its sounds (Books hides by opacity, so the sign is marked hidden at full opacity, as M.bringIn does). */
M.glyphArrive = function (slot, glyph, o) {
  if (M.hushed() || plainAt(slot)) return Promise.resolve(slot);   // hush: no sign brought in
  o = o || {}; var root = rootOf(slot), D = reduced() ? 0 : ms(root, 'morph'); slot.textContent = glyph; reveal(slot, true); slot.style.opacity = 1; slot.setAttribute('hidden', '');
  M.sound('whoosh', D); M.sound('pop', 0, { delay: D });
  return CC().glyphArrive(slot, { aside: [o.left, o.right].filter(Boolean), room: o.gap || 28, sound: false }).then(function () {
    return glyph === '>' || glyph === '<' ? CC().teeter(slot, glyph).then(function () { return slot; }) : slot; });
};

/* ---------- judgement (KIT.27): shown only after the application has judged (IR05). A wrong part is Content Canvas's judge on a practice target (D6): the part
   is a target (data-cc-target) on the practice board (.vm.cc-board[data-context=practice]), so it takes the kit's × on a red disc at its corner (cornerMark, in place
   of Books' own cross, e._mark) and the wrong wiggle --cc-wrong-wiggles times; the hold is the wiggle's (--cc-morph), as before. A right one swells over
   --cc-hold (data-cc-scale), with no tick (D1). M.say, when set, announces it to a screen reader. ---------- */
M.judge = function (els, verdict, o) {
  if (M.hushed() || plainAt(els)) return Promise.resolve(els);   // hush: nothing judged
  els = arr(els); o = o || {}; var root = rootOf(els[0]), hold = ms(root, 'hold');
  if (o.sound) M.sound(verdict === 'wrong' ? 'wrong' : 'right');   /* the verdict's sound is the answer type's (KIT.114, hand-over gap 6): judge only shows; a caller that stands in for the answer passes {sound: true} */
  return Promise.all(els.map(function (e) {
    e.setAttribute('data-state', verdict); if (e._edges) e._edges.setAttribute('data-state', verdict);
    var t = at(e), tx = t[0], ty = t[1];
    if (M.say && e.getAttribute('aria-label')) M.say(e.getAttribute('aria-label') + (verdict === 'wrong' ? ': not yet' : ': right'));
    if (verdict === 'wrong') {
      if (!e.hasAttribute('data-cc-target')) { e.setAttribute('data-cc-target', 'zone'); e._ccT = true; }
      /* the part's one shake (KIT.64) is Content Canvas's cc-target-shake: the host is a practice board (.vm.cc-board[data-context=practice], 9 Dec 2026) */
      return CC().judge(e, 'wrong', { hold: ms(root, 'morph'), sound: false });
    }
    e.setAttribute('data-cc-scale', ''); [e, e._edges].forEach(function (t) { if (!t) return; if (o.origin) { t.style.transformBox = 'view-box'; t.style.transformOrigin = o.origin[0] + 'px ' + o.origin[1] + 'px'; } else { t.style.transformBox = 'fill-box'; t.style.transformOrigin = 'center'; } });   // parts judged right together swell about one centre, so neighbours stay neighbours
    return anim(e, [{ transform: tr(tx, ty, 1) }, { transform: tr(tx, ty, 1.05) }, { transform: tr(tx, ty, 1) }], { dur: hold, easeName: 'move' });
  })).then(function () { if (o.siblings) M.rest(null, o.siblings); });
};

/* a judgement cleared in place (a Clear): the elements given, with the marks Content Canvas drew for them (its × stands in the figure, not in the
   part), each part no longer a target; the caller fades and removes them */
M.unjudge = function (els) { var out = [];
  arr(els).forEach(function (e) { out.push(e); var id = e.dataset && e.dataset.ccMark, svg = e.ownerSVGElement; if (!id) return; if (e.ccMarkStop) e.ccMarkStop();
    if (svg) Array.prototype.push.apply(out, svg.querySelectorAll('[data-cc-mark-for="' + id + '"]')); delete e.dataset.ccMark; if (e._ccT) { e.removeAttribute('data-cc-target'); e._ccT = false; } });
  return out; };

/* ---------- colour: fill (fraction . shade). Content Canvas's shadePart (D3): a copy of the overlay opens under the clip, from the base on a bar or grid
   and from the centre on a circle, then the overlay holds the fill (data-cc-shade). Books keeps which overlays, their order (its stagger, .6) and the
   brush. A Books overlay is hidden by opacity, so it is shown clear (vm-ccsh, moves.css) and fills as the shade reaches it, in the taken part's
   colour (--vm-take). ---------- */
M.shadePart = function (overlays, o) {
  overlays = arr(overlays); o = o || {}; var root = rootOf(overlays[0]);
  M.sound('brush', 0, { once: true });
  return stagger(overlays, function (e, d) {
    return new Promise(function (r) { setTimeout(r, d); }).then(function () { delete e.dataset.ccShade; e.classList.add('vm-ccsh'); e.style.opacity = 1;
      return CC().shadePart(e, { from: o.from === 'centre' ? 'centre' : 'base', sound: false }); }).then(function () { e.classList.remove('vm-ccsh'); return e; });
  }, root, 0.6);
};

/* ---------- sounds: Content Canvas's palette (ContentCanvas.sfx, through cc-sfx.js as CCSfx), played by Books' rules: on through the Books sound
   switch (cc-sfx.js BookSound), silent under the host's mute (window.__MAX_MUTED__), none in a fast-forward, under reduced motion only an END sound,
   once; gated to the step's catalogue list, which Content Canvas also holds (ContentCanvas.host({sounds})) so its own components keep to it ---------- */
M.ALIAS = { tap: 'tick', thunk: 'thud', 'glide (rising)': 'lift', flutter: 'rustle', 'soft stop': 'drop' };
/* M.sound(name, durMs, {delay, always, force, free, end, once}): played only when sound is on, not muted by the host, not a fast-forward; under reduced motion only a tap (always) or an END sound plays;
   gated to the step's catalogue list (free: a tap or the script's end sound is not a step's); the same sound never starts twice within 40 ms; a delayed sound re-checks mute when it fires. */
var PEND = [], LAST = {}, GATE = null, ONCE = {};
var TIMED = { whoosh: 1, scratch: 1, blade: 1, rumble: 1, rustle: 1, brush: 1, pour: 1, sweep: 1, rattle: 1, fall: 1, pen: 1 };   // the palette's sounds whose first argument is a length (s)
function sfx() { return window.CCSfx || (window.ContentCanvas && ContentCanvas.sfx) || null; }
function known(name) { var x = sfx(); return !!(x && x.names.indexOf(name) >= 0); }
M.calls = []; M.violations = [];
M.gate = function (list) { GATE = list; ONCE = {}; ccHost({ sounds: list ? list.map(function (n) { return M.ALIAS[n] || n; }) : null }); };
M.cancelSounds = function () { PEND.forEach(clearTimeout); PEND = []; };
M.sound = function (name, dur, o) {
  o = o || {}; name = M.ALIAS[name] || name;
  if (QUIET || !known(name)) return;
  if (!o.free) { M.calls.push(name); if (GATE && GATE.indexOf(name) < 0) { M.violations.push(name); return; } }
  if (o.once) { if (ONCE[name]) return; ONCE[name] = 1; }
  var play = function () {
    if (!(M.soundIsOn() || o.force) || window.__MAX_MUTED__) return;
    if (reduced() && !o.always && !o.force && !o.end) return;
    var now = Date.now(); if (LAST[name] && now - LAST[name] < 40) return; LAST[name] = now;
    /* Content Canvas's own synth, so a model sounds exactly as it does in Relay. A duration goes only to the sounds that take one. A free sound
       (a tap, the script's end sound) is no step's: Content Canvas's gate is lifted for it alone. */
    var x = sfx(), C = window.ContentCanvas, lift = o.free && C && C.host && C.host().sounds;
    try { if (lift) C.host({ sounds: null }); x.play(name, dur && TIMED[name] ? dur / 1000 : undefined); } catch (e) { /* a sound never stops a move */ } finally { if (lift) C.host({ sounds: lift }); }
  };
  if (o.delay) PEND.push(setTimeout(play, o.delay)); else play();
};
/* one switch with the player (cc-sfx.js BookSound: on unless the learner turned it off); without it, this file's own, off */
/* the last input was a key (KIT.63): keyboard focus is drawn only then, so a tap never shows a focus mark (Safari counts a tap's
   focus as visible); one listener per page, on <html data-input> */
(function () { var de = document.documentElement; function set(v) { if (de.dataset.input !== v) de.dataset.input = v; }
  addEventListener('keydown', function (e) { if (e.key === 'Tab' || e.key === ' ' || e.key === 'Enter' || /^Arrow/.test(e.key)) set('key'); }, true);
  addEventListener('pointerdown', function () { set('pointer'); }, true); })();
M.keyboard = function () { return document.documentElement.dataset.input === 'key'; };
var SON = false;
M.soundOn = function (v) { if (window.BookSound) return BookSound.set(v); SON = !!v; return SON; };
M.soundIsOn = function () { return window.BookSound ? BookSound.on() : SON; };

/* ---------- the component interactions the models call ---------- */
var I = M.interactions = {};
/* the cutting tools are Content Canvas's own art (ContentCanvas.toolArt: knife, wheel, scissors), placed by the slice below */
function toolEl(name) { var g = CC().toolArt(document.createElementNS(NS, 'g'), name || 'knife'); g.removeAttribute('transform'); g.setAttribute('aria-hidden', 'true'); return g; }
var CONTACT = { chocolate: 'snap', paper: 'crease', food: 'crunch', pizza: 'crunch' };   // the material's contact sound; the wheel adds none

/* fraction . slice: per score line the tool appears at one end and travels the line leaving a cut trail (its own sound), is removed on arrival (scissors snip; knife and scissors add the
   material's contact sound), the trail fades; the cut line becomes an edge. o.parallel cuts that many lines at once (two scissors at a time). The pieces keep their place: the cut is an edge. */
I.slice = function (o) {
  var layer = o.layer, root = rootOf(layer), tool = o.tool || 'knife', cuts = o.cuts, contact = tool === 'wheel' ? null : CONTACT[o.material];
  if (cuts && cuts.length) M.beatMark('cut', o.whole || {});   // KIT.120: one cut of a whole is a beat, however many lines (a call cuts one whole; every call draws on the one tool layer)
  function one(c, i) {
    var ang = Math.atan2(c.y2 - c.y1, c.x2 - c.x1) * 180 / Math.PI, len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1);
    if (reduced()) return Promise.resolve(o.onCut ? o.onCut(i) : null);
    var D = ms(root, tool === 'knife' ? 'knife' : tool === 'wheel' ? 'wheel' : 'draw');
    var trail = document.createElementNS(NS, 'line'), tg = toolEl(tool), a = 'rotate(' + ang + 'deg)';
    ['x1', 'y1', 'x2', 'y2'].forEach(function (k) { trail.setAttribute(k, c[k]); }); trail.setAttribute('class', 'cc-cut-trail'); trail.setAttribute('aria-hidden', 'true');
    trail.style.strokeDasharray = len; trail.style.strokeDashoffset = len; tg.style.transform = 'translate(' + c.x1 + 'px,' + c.y1 + 'px) ' + a;
    layer.appendChild(trail); layer.appendChild(tg);
    M.sound(tool === 'knife' ? 'blade' : tool === 'wheel' ? 'rumble' : 'whoosh', D);
    var p1 = tg.animate([{ transform: 'translate(' + c.x1 + 'px,' + c.y1 + 'px) ' + a }, { transform: 'translate(' + c.x2 + 'px,' + c.y2 + 'px) ' + a }], { duration: D, easing: 'ease-in-out', fill: 'forwards' }).finished;
    var p2 = trail.animate([{ strokeDashoffset: len }, { strokeDashoffset: 0 }], { duration: D, easing: 'ease-in-out', fill: 'forwards' }).finished;
    return Promise.all([p1, p2]).then(function () {
      if (tool === 'scissors') M.sound('snip'); if (contact) M.sound(contact);
      if (tg.parentNode) tg.parentNode.removeChild(tg);
      var oc = o.onCut ? o.onCut(i) : null;   // the cut is recorded: whatever it swaps in or out finishes before the step moves on
      return Promise.all([oc, anim1(trail, [{ opacity: 1 }, { opacity: 0 }], { token: 'trail', easeName: 'out' })]);
    }).then(function () { if (trail.parentNode) trail.parentNode.removeChild(trail); return o.afterCut ? o.afterCut(i) : null; });
  }
  if (reduced() && contact) { /* the end sound is the script's, once */ }
  /* the cut all at once (cutStyle 'together', or o.together): no tool; every line's trail is drawn together over the tool's own time, with its travel sound once, then the contact
     sound once; each line is recorded (onCut, in order) as the trails land, and they fade together */
  /* KIT.70: the step's count picks the style; a whole cut more times than its step guessed (eachCut counts one a whole when it is not told) counts as cut that many times in every whole */
  var nStep = SCOPE ? Math.max(SCOPE.cuts, cuts.length * SCOPE.wholes) : cuts.length, wStep = SCOPE ? SCOPE.wholes : 1;
  var tog = o.together != null ? !!o.together : M.cutsTogether(nStep, wStep);
  if (!reduced() && cuts.length) M.cutLog.push({ tool: tog ? null : tool, cuts: nStep, wholes: wStep, together: tog });
  if (tog && !reduced() && cuts.length) {
    var D = ms(root, tool === 'knife' ? 'knife' : tool === 'wheel' ? 'wheel' : 'draw');
    var trails = cuts.map(function (c) { var t = document.createElementNS(NS, 'line'), len = Math.hypot(c.x2 - c.x1, c.y2 - c.y1); ['x1', 'y1', 'x2', 'y2'].forEach(function (k) { t.setAttribute(k, c[k]); });
      t.setAttribute('class', 'cc-cut-trail'); t.setAttribute('aria-hidden', 'true'); t.style.strokeDasharray = len; t.style.strokeDashoffset = len; layer.appendChild(t); t._len = len; return t; });
    M.sound(tool === 'knife' ? 'blade' : tool === 'wheel' ? 'rumble' : 'whoosh', D);
    return Promise.all(trails.map(function (t) { return t.animate([{ strokeDashoffset: t._len }, { strokeDashoffset: 0 }], { duration: D, easing: 'ease-in-out', fill: 'forwards' }).finished; })).then(function () {
      if (tool === 'scissors') M.sound('snip'); if (contact) M.sound(contact);
      var ocs = cuts.map(function (c, i) { return o.onCut ? o.onCut(i) : null; });
      return Promise.all(ocs.concat(trails.map(function (t) { return anim1(t, [{ opacity: 1 }, { opacity: 0 }], { token: 'trail', easeName: 'out' }); })));
    }).then(function () { trails.forEach(function (t) { if (t.parentNode) t.parentNode.removeChild(t); }); return cuts.reduce(function (ch, c, i) { return ch.then(function () { return o.afterCut ? o.afterCut(i) : null; }); }, Promise.resolve()); })
      .then(function () { return o.afterAll ? o.afterAll() : null; });
  }
  var groups = [], k = o.parallel || 1; for (var i = 0; i < cuts.length; i += k) groups.push(cuts.slice(i, i + k).map(function (c, j) { return [c, i + j]; }));
  var chain = Promise.resolve(); groups.forEach(function (g) { chain = chain.then(function () { return Promise.all(g.map(function (p) { return one(p[0], p[1]); })); }); });
  return chain.then(function () { return o.afterAll ? o.afterAll() : null; });
};

/* the safe zone (17 Nov, G4 Q352: a cut bar's pieces parted past the picture's edge and were cropped). The board is the model's view box less M.SAFE on every side; a move that
   spreads things apart asks M.room(box) how far it may go and never goes further. box is in the board's units ([x, y, w, h]); room is {l, r, t, b}, never below 0. */
M.SAFE = 8;
M.room = function (svg, box) { var vb = svg.viewBox && svg.viewBox.baseVal, W = vb && vb.width ? vb.width : 440, H = vb && vb.height ? vb.height : 300, x0 = vb ? vb.x : 0, y0 = vb ? vb.y : 0;
  return { l: Math.max(0, box[0] - x0 - M.SAFE), r: Math.max(0, x0 + W - M.SAFE - box[0] - box[2]), t: Math.max(0, box[1] - y0 - M.SAFE), b: Math.max(0, y0 + H - M.SAFE - box[1] - box[3]) }; };
/* an element's box in the board's units (any element under the board, inside a foreignObject too) */
/* the screen box of what an element shows: a clip-path (a part's printed lines, drawn long and clipped to the part) cuts its box down to the clip's */
function shownRect(e) { var r = e.getBoundingClientRect(), L = r.left, T = r.top, R = r.right, B = r.bottom;
  for (var x = e; x && x.getAttribute && x.tagName !== 'svg'; x = x.parentNode) { var cp = x.getAttribute('clip-path'), m = cp && /url\(#([^)]+)\)/.exec(cp), c = m && document.getElementById(m[1]);
    if (!c || !x.getScreenCTM) continue; var k = c.firstElementChild; if (!k || !k.getBBox) continue; var bb = k.getBBox(), M2 = x.getScreenCTM(); if (!M2) continue;
    var ps = [[bb.x, bb.y], [bb.x + bb.width, bb.y], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y + bb.height]].map(function (q) { return new DOMPoint(q[0], q[1]).matrixTransform(M2); });
    L = Math.max(L, Math.min.apply(null, ps.map(function (q) { return q.x; }))); T = Math.max(T, Math.min.apply(null, ps.map(function (q) { return q.y; }))); R = Math.min(R, Math.max.apply(null, ps.map(function (q) { return q.x; }))); B = Math.min(B, Math.max.apply(null, ps.map(function (q) { return q.y; }))); }
  return { left: L, top: T, right: Math.max(L, R), bottom: Math.max(T, B), width: Math.max(0, R - L), height: Math.max(0, B - T) }; }
M.shownRect = shownRect;
M.boxIn = function (svg, els) { var inv = svg.getScreenCTM && svg.getScreenCTM(); if (!inv) return null; inv = inv.inverse(); var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  arr(els).forEach(function (e) { var r = shownRect(e); if (!r.width && !r.height) return; [[r.left, r.top], [r.right, r.bottom]].forEach(function (p) { var q = new DOMPoint(p[0], p[1]).matrixTransform(inv); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }); });
  return x0 > x1 ? null : [x0, y0, x1 - x0, y1 - y0]; };
/* fraction . part, then close up: the cut pieces move apart by offs ([[dx, dy], ...], each piece's own) and come back together, over --cc-morph each way with a beat between; the
   pieces end exactly where they were (the move is a transform that is let go). The caller sizes offs to the safe zone (M.room). */
M.partBump = function (els, offs) { els = arr(els); if (reduced() || !els.length) return Promise.resolve(); var root = rootOf(els[0]), D = ms(root, 'morph'), B = Math.min(ms(root, 'beat'), 260);
  return Promise.all(els.map(function (e, i) { var o = offs[i] || [0, 0], t0 = 'translate(0px, 0px)', t1 = 'translate(' + o[0] + 'px, ' + o[1] + 'px)', T = 2 * D + B;
    return e.animate([{ transform: t0 }, { transform: t1, offset: D / T }, { transform: t1, offset: (D + B) / T }, { transform: t0 }], { duration: T, easing: 'ease-in-out' }).finished.then(function () { }, function () { }); })); };

/* sheet . flat . fold, unfold: the flap turns over its axis in 3D (a width that follows cos of the turn, its reverse side past 90 degrees), soft shading on the flap and the half beneath,
   the crease appears when it lands and stays. data-cc-scale marks the turning flap: the design system's own turn. o.quiet: the caller plays the sounds once per stage. */
/* the camera (17 Nov, KIT.70): a move that would carry something past the safe zone (a part folded over a cut near the edge, a piece turned while it is laid,
   a slide along the edge) does not leave the picture: the board's view eases out, over --cc-morph, just enough to hold it with the margin, at most M.REACH on
   any side, and stays out for the rest of the scene (a rebuild starts from the scene's own view). M.reach(svg, box) widens the view to hold box; svg._vbWant is
   where it is going. M.reachFor(el, keyframes) measures el at each keyframe's transform before it moves (anim1 calls it for every move it plays).
   M.fitBoard(svg) holds the scene's own drawing at rest, at once (a line drawn past the edge, a numeral at the top). */
M.REACH = 48;
function vbOf(svg) { var w = svg._vbWant; if (w) return w.slice(); var b = svg.viewBox.baseVal; return [b.x, b.y, b.width, b.height]; }
M.view = vbOf;
M.reach = function (svg, box, o) {
  if (!svg || !box || !svg.viewBox) return Promise.resolve(); o = o || {};
  var b0 = svg._vb0 || (svg._vb0 = (function () { var b = svg.viewBox.baseVal; return [b.x, b.y, b.width, b.height]; })()), cur = vbOf(svg), S = M.SAFE, R = M.REACH;
  var x0 = Math.min(cur[0], Math.max(b0[0] - R, box[0] - S)), y0 = Math.min(cur[1], Math.max(b0[1] - R, box[1] - S)),
    x1 = Math.max(cur[0] + cur[2], Math.min(b0[0] + b0[2] + R, box[0] + box[2] + S)), y1 = Math.max(cur[1] + cur[3], Math.min(b0[1] + b0[3] + R, box[1] + box[3] + S));
  var want = [x0, y0, x1 - x0, y1 - y0]; if (want.every(function (v, i) { return Math.abs(v - cur[i]) < 0.5; })) return Promise.resolve();
  svg._vbWant = want; var set = function (v) { svg.setAttribute('viewBox', v.map(function (n) { return +n.toFixed(2); }).join(' ')); };
  if (reduced() || o.instant || !window.requestAnimationFrame) { set(want); return Promise.resolve(); }
  var from = (function () { var b = svg.viewBox.baseVal; return [b.x, b.y, b.width, b.height]; })(), D = ms(rootOf(svg), 'morph') || 600, t0 = null;
  return new Promise(function (res) { requestAnimationFrame(function step(now) { if (t0 == null) t0 = now; var u = Math.min(1, (now - t0) / D), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    if (svg._vbWant !== want) return res(); set(from.map(function (c, i) { return c + (want[i] - c) * e; })); if (u < 1) requestAnimationFrame(step); else res(); }); });
};
function outside(svg, box) { var v = vbOf(svg), S = M.SAFE; return box[0] < v[0] + S - 0.5 || box[1] < v[1] + S - 0.5 || box[0] + box[2] > v[0] + v[2] - S + 0.5 || box[1] + box[3] > v[1] + v[3] - S + 0.5; }
M.reachFor = function (el, kf) {
  if (reduced() || !el || !el.closest || !kf.some(function (k) { return k.transform != null; })) return;
  var svg = el.closest('svg.vm-svg'); if (!svg || !svg.getScreenCTM()) return;
  var was = el.style.transform, u = null;
  kf.forEach(function (k) { if (k.transform == null) return; el.style.transform = k.transform; var b = M.boxIn(svg, drawn(el)); if (!b) return; u = u ? [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.max(u[0] + u[2], b[0] + b[2]) - Math.min(u[0], b[0]), Math.max(u[1] + u[3], b[1] + b[3]) - Math.min(u[1], b[1])] : b; });
  el.style.transform = was; if (u && outside(svg, u)) M.reach(svg, u);
};
/* the things a picture draws (never its tap targets, the cutting tool, or a Relay frame's empty pad) */
function drawn(el) { var all = [el].concat(Array.prototype.slice.call(el.querySelectorAll ? el.querySelectorAll('path,rect,line,circle,ellipse,polygon,polyline,text') : []));
  return all.filter(function (x) { if (!(x instanceof SVGGeometryElement || x instanceof SVGTextElement)) return false; if (x.closest('.cc-tool,[data-tap-pad],.vm-hit,.vm-hit-box') || /\bvm-hit/.test(x.getAttribute('class') || '')) return false; var cs = getComputedStyle(x); return cs.display !== 'none' && cs.visibility !== 'hidden'; }); }
M.drawn = drawn;
/* text a step writes or shows never starts past the safe zone (17 Nov, KIT.70, G4 Q181: "Way 1: covers exactly" centred under a shape at the board's left edge):
   each text (el, or the texts in it) is moved in by as much as it is past the margin, along x and y, once, where it is shown; it is never cut short */
M.keepIn = function (el) { if (!el || !el.closest) return; var svg = el.closest('svg.vm-svg'); if (!svg || !svg.getScreenCTM || !svg.getScreenCTM()) return; var v = vbOf(svg), S = M.SAFE;
  var ts = el.tagName === 'text' ? [el] : Array.prototype.slice.call(el.querySelectorAll ? el.querySelectorAll('text') : []);
  /* a stacked fraction moves as one: its top, its bar and its bottom by the same amount (Issues #370, G4 Q387: the bottom row's 1/5 had only its 5 moved in,
     onto its 1). Each fraction is one unit; any other text is its own. */
  var units = []; ts.forEach(function (t) { var u = t.closest('.vm-frac') || t; if (units.indexOf(u) < 0) units.push(u); });
  units.forEach(function (u) { if (u.closest('foreignObject')) return; var b = M.boxIn(svg, [u]); if (!b || b[2] > v[2] - 2 * S) return;
    var dx = Math.max(0, v[0] + S - b[0]) - Math.max(0, b[0] + b[2] - (v[0] + v[2] - S)), dy = Math.max(0, v[1] + S - b[1]) - Math.max(0, b[1] + b[3] - (v[1] + v[3] - S));
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    var parts = u.tagName === 'text' ? [u] : Array.prototype.slice.call(u.querySelectorAll('text, line'));
    parts.forEach(function (t) { var k = svg.getScreenCTM().a / (t.getScreenCTM().a || 1);   // board units to the part's own
      if (t.tagName === 'line') { ['x1', 'x2'].forEach(function (a) { t.setAttribute(a, (parseFloat(t.getAttribute(a)) || 0) + dx * k); }); ['y1', 'y2'].forEach(function (a) { t.setAttribute(a, (parseFloat(t.getAttribute(a)) || 0) + dy * k); }); return; }
      if (t.hasAttribute('x')) t.setAttribute('x', (parseFloat(t.getAttribute('x')) || 0) + dx * k); else if (dx) t.setAttribute('dx', dx * k);
      if (t.hasAttribute('y')) t.setAttribute('y', (parseFloat(t.getAttribute('y')) || 0) + dy * k); else if (dy) t.setAttribute('dy', dy * k); }); }); };
M.fitBoard = function (svg) { if (!svg || !svg.getScreenCTM || !svg.getScreenCTM()) return; var b = M.boxIn(svg, drawn(svg)); if (b && outside(svg, b)) M.reach(svg, b, { instant: true }); };
/* a lift never leaves the safe zone (17 Nov, KIT.70): a thing lifted before it travels rises at most as far as the room above it, where it starts and
   where it lands (the board less M.SAFE); dx, dy is the travel. A thing already past the margin is not lifted. */
M.liftRoom = function (el, want, dx, dy) { var svg = el && el.closest && el.closest('svg.vm-svg'), box = svg && M.boxIn(svg, el); if (!box) return want;
  var r0 = M.room(svg, box).t, r1 = M.room(svg, [box[0] + (dx || 0), box[1] + (dy || 0), box[2], box[3]]).t; return Math.max(0, Math.min(want, r0, r1)); };
var SAMPLES = 16;
I.flap = function (o) {   // { layer, rect:[x,y,w,h], axisX | axis:{x1,y1,x2,y2}, frontClass, backClass, hole, crease, axisLine, shadeBase, quiet }
  var layer = o.layer, r = o.rect, g = document.createElementNS(NS, 'g');
  function mk(cls) { var e; if (o.d) { e = document.createElementNS(NS, 'path'); e.setAttribute('d', o.d); if (o.clip) e.setAttribute('clip-path', o.clip); } else { e = document.createElementNS(NS, 'rect'); [['x', r[0]], ['y', r[1]], ['width', r[2]], ['height', r[3]]].forEach(function (k) { e.setAttribute(k[0], k[1]); }); } e.setAttribute('class', cls); return e; }   // a rectangle, or any shape (d) clipped to the flap's side
  var front = mk(o.frontClass || 'vm-flap-front'), back = mk(o.backClass || 'vm-flap-back'), shade = mk('vm-shade-soft');
  back.style.opacity = 0; g.appendChild(front); g.appendChild(back); g.appendChild(shade); g.setAttribute('data-cc-scale', ''); g.setAttribute('aria-hidden', 'true');
  /* o.marks (MO-05, 9 Nov): lines printed on the part (a path d); they are on its front face, so they show while the front does */
  var fm = null; if (o.marks) { fm = document.createElementNS(NS, 'path'); fm.setAttribute('d', o.marks); if (o.clip) fm.setAttribute('clip-path', o.clip); fm.setAttribute('class', 'vm-pe'); g.insertBefore(fm, back); }
  /* o.decor (MO-05, 9 Nov 2026): the part's decor (a stem, a leaf, spots: M.decor descriptors), on its front face like the marks, clipped the same way */
  var fd = null; if (o.decor && o.decor.length) { fd = document.createElementNS(NS, 'g'); M.decor(fd, o.decor, o.clip); g.insertBefore(fd, back); }
  /* the axis: a vertical line at axisX (the flap's width follows cos of the turn), or any line (o.axis, 9 Nov): the same turn about that line, as translate(P) rotate(psi) scaleX(cos)
     rotate(-psi) translate(-P), P a point on the line and psi its angle less 90 degrees, about the view box's origin. Samples, faces, shading, ghost and crease are the same either way. */
  var ax = o.axis, P0 = ax ? [(ax.x1 + ax.x2) / 2, (ax.y1 + ax.y2) / 2] : null, psi = ax ? Math.atan2(ax.y2 - ax.y1, ax.x2 - ax.x1) * 180 / Math.PI - 90 : 0;
  function tf(c) { return ax ? 'translate(' + P0[0] + 'px,' + P0[1] + 'px) rotate(' + psi + 'deg) scaleX(' + c + ') rotate(' + (-psi) + 'deg) translate(' + (-P0[0]) + 'px,' + (-P0[1]) + 'px)' : 'scaleX(' + c + ')'; }
  g.style.transformBox = 'view-box'; g.style.transformOrigin = ax ? '0px 0px' : o.axisX + 'px 0px'; g.style.opacity = 0; g.setAttribute('data-flap', '');
  /* the ghost: where the flap was, its outline in a thin dotted muted stroke (no fill), from the lift until the unfold lands, so the sheet always reads as one whole.
     A rectangle's ghost draws its top and bottom (and its far side only where no neighbour's edge is): an edge is drawn once. */
  var ghost = document.createElementNS(NS, 'path'), gd = o.d || ('M' + r[0] + ' ' + r[1] + 'H' + (r[0] + r[2]) + 'M' + r[0] + ' ' + (r[1] + r[3]) + 'H' + (r[0] + r[2]) + (o.ghostFar ? 'M' + (r[0] + r[2]) + ' ' + r[1] + 'V' + (r[1] + r[3]) : ''));
  ghost.setAttribute('d', gd); if (o.d && o.clip) ghost.setAttribute('clip-path', o.clip); ghost.setAttribute('class', 'vm-ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.style.opacity = 0;
  if (o.ghost !== false) layer.appendChild(ghost); layer.appendChild(g);   // o.ghost false: the caller holds the place itself (a piece flipped before it is laid, I.lay)
  var folded = false, st = { el: g };
  function samples(from, to) { var out = []; for (var k = 0; k <= SAMPLES; k++) out.push({ transform: tf(Math.cos((from + (to - from) * k / SAMPLES) * Math.PI / 180).toFixed(4)), offset: k / SAMPLES }); return out; }
  function turn(from, to) {
    var root = rootOf(g), d = Math.max(ms(root, 'fast'), ms(root, 'draw') * Math.abs(to - from) / 180) * (o.lift ? 2 : 1);   // o.lift: twice as long, so a fold onto its own mirror is seen
    g.style.opacity = 1; if (o.hole) o.hole.style.opacity = 1;
    var half = (from < 90 && to > 90) ? (90 - from) / (to - from) : (from > 90 && to < 90) ? (from - 90) / (from - to) : 0.5, fa = from < 90 ? front : back, fb = from < 90 ? back : front;
    var kOut = [{ opacity: 1, offset: 0 }, { opacity: 1, offset: half }, { opacity: 0, offset: Math.min(half + 0.001, 1) }, { opacity: 0, offset: 1 }], kIn = [{ opacity: 0, offset: 0 }, { opacity: 0, offset: half }, { opacity: 1, offset: Math.min(half + 0.001, 1) }, { opacity: 1, offset: 1 }];
    var jobs = [anim1(g, samples(from, to), { dur: d, easeName: 'move' }),
      anim1(fa, kOut, { dur: d, easeName: 'move' }),
      anim1(fb, kIn, { dur: d, easeName: 'move' }),
      anim1(shade, [{ opacity: 0, offset: 0 }, { opacity: o.lift ? 0.6 : 0.32, offset: 0.5 }, { opacity: 0, offset: 1 }], { dur: d, easeName: 'move' })];   // o.lift (MO-05's Playground): a deeper shade, so a fold onto its own mirror reads as a part lifted and laid
    if (fm) jobs.push(anim1(fm, from < 90 ? kOut : kIn, { dur: d, easeName: 'move' }));   // the printed marks go with the front face
    if (fd) jobs.push(anim1(fd, from < 90 ? kOut : kIn, { dur: d, easeName: 'move' }));   // and so does the decor
    if (o.shadeBase) jobs.push(anim1(o.shadeBase, [{ opacity: 0, offset: 0 }, { opacity: o.lift ? 0.4 : 0.22, offset: 0.5 }, { opacity: 0, offset: 1 }], { dur: d, easeName: 'move' }));
    return Promise.all(jobs);
  }
  st.fold = function () { if (folded) return Promise.resolve(); folded = true; M.beatMark('fold', g); ghost.style.opacity = 1; if (!o.quiet) M.sound('whoosh', ms(rootOf(g), 'draw')); if (o.axisLine) o.axisLine.style.opacity = 0; return turn(0, 180).then(function () { if (o.crease) o.crease.style.opacity = 1; if (!o.quiet) M.sound('crease'); }); };
  st.unfold = function () { if (!folded) return Promise.resolve(); folded = false; if (!o.quiet) M.sound('whoosh', ms(rootOf(g), 'draw')); return turn(180, 0).then(function () { g.style.opacity = 0; ghost.style.opacity = 0; if (o.hole) o.hole.style.opacity = 0; if (o.crease) o.crease.style.opacity = 1; if (!o.quiet) M.sound('crease'); }); };
  st.isFolded = function () { return folded; };
  return st;
};
/* sheet . turn (MO-05, 9 Nov): the other way to lay one part on the other. A cut through a shape's centre that is not a line of symmetry (a rectangle's diagonal) makes two equal parts
   that a fold cannot match: they match only when one is given a half-turn about the cut's midpoint. The part lifts (the design system's lift, --cc-rise-off, over --cc-fast), turns half a
   turn about the cut's midpoint as it travels (rotate, IR01; sampled over --cc-draw on --cc-ease-move), lands on the other part (settle: down with the --cc-overshoot bounce, over
   --cc-enter) with a tick; unturn() is the same move backwards with no landing sound, and the part is back in its place. A dotted ghost (vm-ghost, KIT.25) holds the place it left
   while it is away. Sounds: whoosh at the lift, tick on landing (no crease: nothing is folded). Under reduced motion each phase lands at once, so the end state is the same.
   { layer, d (the whole shape), clip (the moving side), c: [x, y] the cut's midpoint, marks (lines printed on the part), quiet } */
I.turn = function (o) {
  var layer = o.layer, c = o.c, g = document.createElementNS(NS, 'g');
  function mk(d, cls) { var e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); if (o.clip) e.setAttribute('clip-path', o.clip); e.setAttribute('class', cls); return e; }
  g.appendChild(mk(o.d, 'vm-flap-front')); if (o.marks) g.appendChild(mk(o.marks, 'vm-pe'));
  if (o.decor && o.decor.length) M.decor(g.appendChild(document.createElementNS(NS, 'g')), o.decor, o.clip);   // the part's decor turns with it (9 Nov)
  var shade = g.appendChild(mk(o.d, 'vm-shade-soft'));   // the flap's soft shading while the part is off the paper: it reads as lifted
  g.setAttribute('aria-hidden', 'true'); g.setAttribute('data-flap', ''); g.setAttribute('data-turn', ''); g.style.transformBox = 'view-box'; g.style.transformOrigin = '0px 0px'; g.style.opacity = 0;
  var ghost = mk(o.d, 'vm-ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.style.opacity = 0;
  layer.appendChild(ghost); layer.appendChild(g);
  function tf(dy, a) { return 'translate(' + c[0] + 'px,' + (c[1] + dy) + 'px) rotate(' + a + 'deg) translate(' + (-c[0]) + 'px,' + (-c[1]) + 'px)'; }
  var turned = false, st = { el: g };
  function go(from, to, land) {
    var root = rootOf(g), lifts = !M.later(), bounce = lifts && M.level() < 2, up = lifts ? px(root, 'rise-off') || 24 : 0, ov = overshoot(root), kf = [];   // KIT.120: a later beat arrives directly; the bounce is polish
    g.style.opacity = 1; if (!o.quiet) M.sound('whoosh', ms(root, 'fast') + ms(root, 'draw'));
    for (var k = 0; k <= SAMPLES; k++) kf.push({ transform: tf(-up, from + (to - from) * k / SAMPLES), offset: k / SAMPLES });
    anim1(shade, [{ opacity: 0 }, { opacity: 0.16 }], { token: 'fast', easeName: 'out' });
    return (lifts ? anim1(g, [{ transform: tf(0, from) }, { transform: tf(-up, from) }], { token: 'fast', easeName: 'out' }) : Promise.resolve())   // lift
      .then(function () { return anim1(g, kf, { token: 'draw', easeName: 'move' }); })   // the half-turn, travelling
      .then(function () { anim1(shade, [{ opacity: 0.16 }, { opacity: 0 }], { token: 'enter', easeName: 'out' });
        if (!bounce) return lifts ? anim1(g, [{ transform: tf(-up, to) }, { transform: tf(0, to) }], { token: 'fast', easeName: 'in' }) : (g.style.transform = tf(0, to), null);
        return anim1(g, [{ transform: tf(-up, to), offset: 0 }, { transform: tf(0, to), offset: 0.6 }, { transform: tf(-ov, to), offset: 0.8 }, { transform: tf(0, to), offset: 1 }], { token: 'enter', easeName: 'out' }); })   // settle
      .then(function () { if (land && !o.quiet) M.sound('tick'); });
  }
  st.fold = function () { if (turned) return Promise.resolve(); turned = true; M.beatMark('fold', g); ghost.style.opacity = 1; return go(0, 180, true); };
  st.unfold = function () { if (!turned) return Promise.resolve(); turned = false; return go(180, 0, false).then(function () { g.style.opacity = 0; ghost.style.opacity = 0; }); };
  st.isFolded = function () { return turned; };
  return st;
};
/* decor (MO-05, 9 Nov): paths that make a shape look like its object (a stem, a leaf, spots, a roti's brown marks); never cut, never judged. Each is {d, role, line?}: role is a kit
   colour role (neutrals ink, body, muted, line, surface2; hues emphasis, teal, gold: never right green, wrong red, picked or action, which carry meaning); line draws it as a stroke in
   that role, else it is a fill in that role with no outline. Drawn into parent, each path clipped by clip when given. Returns the paths. */
var DECOR_HUE = { teal: ['data-hue', 'teal'], gold: ['data-hue', 'gold'], emphasis: ['data-role', 'emphasis'] };
M.decor = function (parent, list, clip) {
  return arr(list).map(function (dc) { var p = document.createElementNS(NS, 'path'); p.setAttribute('d', dc.d); p.setAttribute('class', 'vm-decor'); p.setAttribute('data-decor', dc.role || 'ink'); p.setAttribute('aria-hidden', 'true');
    if (DECOR_HUE[dc.role]) p.setAttribute(DECOR_HUE[dc.role][0], DECOR_HUE[dc.role][1]); if (dc.line) p.setAttribute('data-line', ''); if (clip) p.setAttribute('clip-path', clip); parent.appendChild(p); return p; });
};
/* piece . lay (MO-05 pieces, 9 Nov): one loose piece is laid on another to compare them (M1, lay one on the other). The caller fills o.el (a group in a layer above every piece's edges)
   with the moving piece as it will travel, and hides the piece itself; a dotted ghost (vm-ghost, KIT.25) holds its place (o.ghost: its path d) while it is away. go(): the piece lifts
   (--cc-rise-off over --cc-fast), slides to its landing while it turns by o.angle about its own centre o.c (translate and rotate only, IR01; sampled over a time that follows the distance,
   --cc-ease-move), and settles on the other piece (down with the --cc-overshoot bounce over --cc-enter) with a tick. back(): the same path backwards, with no landing sound, and the
   ghost goes. Sounds: whoosh at the lift, tick on landing. Reduced motion: each phase lands at once (IR03). { layer, el, c: [x, y], to: [dx, dy], angle, ghost, quiet } */
I.lay = function (o) {
  var el = o.el, c = o.c, to = o.to || [0, 0], ang = +o.angle || 0, ghost = null;
  if (o.ghost) { ghost = document.createElementNS(NS, 'path'); ghost.setAttribute('d', o.ghost); ghost.setAttribute('class', 'vm-ghost'); ghost.setAttribute('aria-hidden', 'true'); ghost.style.opacity = 0; o.layer.insertBefore(ghost, o.layer.firstChild); }
  el.setAttribute('aria-hidden', 'true'); el.style.transformBox = 'view-box'; el.style.transformOrigin = '0px 0px';
  function tf(u, a, dy) { return 'translate(' + (to[0] * u) + 'px,' + (to[1] * u + dy) + 'px) translate(' + c[0] + 'px,' + c[1] + 'px) rotate(' + a + 'deg) translate(' + (-c[0]) + 'px,' + (-c[1]) + 'px)'; }
  var st = { el: el, laid: false };
  function go(u0, u1, land) {
    var root = rootOf(o.layer), lifts = !M.later(), bounce = lifts && M.level() < 2, up = lifts ? M.liftRoom(el, px(root, 'rise-off') || 24, to[0] * (u1 - u0), to[1] * (u1 - u0)) : 0, ov = Math.min(overshoot(root), up), kf = [], N = 16, a0 = ang * u0, a1 = ang * u1;   // KIT.120: a later beat arrives directly; the bounce is polish
    if (!o.quiet) M.sound('whoosh', ms(root, 'fast') + dur(root, Math.hypot(to[0], to[1])));
    for (var k = 0; k <= N; k++) { var t = k / N; kf.push({ transform: tf(u0 + (u1 - u0) * t, a0 + (a1 - a0) * t, -up), offset: t }); }
    return (lifts ? anim1(el, [{ transform: tf(u0, a0, 0) }, { transform: tf(u0, a0, -up) }], { token: 'fast', easeName: 'out' }) : Promise.resolve())   // lift
      .then(function () { return anim1(el, kf, { dur: Math.max(ms(root, 'morph'), dur(root, Math.hypot(to[0], to[1]))), easeName: 'move' }); })   // slide, turning on the way
      .then(function () { if (!bounce) return lifts ? anim1(el, [{ transform: tf(u1, a1, -up) }, { transform: tf(u1, a1, 0) }], { token: 'fast', easeName: 'in' }) : null;   // down, without the bounce
        return anim1(el, [{ transform: tf(u1, a1, -up), offset: 0 }, { transform: tf(u1, a1, 0), offset: 0.6 }, { transform: tf(u1, a1, -ov), offset: 0.8 }, { transform: tf(u1, a1, 0), offset: 1 }], { token: 'enter', easeName: 'out' }); })   // settle
      .then(function () { el.style.transform = tf(u1, a1, 0); if (land && !o.quiet) M.sound('tick'); });
  }
  st.go = function () { if (st.laid) return Promise.resolve(); st.laid = true; if (ghost) ghost.style.opacity = 1; el.style.opacity = 1; return go(0, 1, true); };
  st.back = function () { if (!st.laid) return Promise.resolve(); st.laid = false;
    if (M.level() >= 3) return anim1(el, [{ opacity: 1 }, { opacity: 0 }], { token: 'enter', easeName: 'in' }).then(function () { el.style.transform = tf(0, 0, 0); if (ghost) ghost.style.opacity = 0; });   // KIT.120 (3): it fades where it showed its result
    return go(1, 0, false).then(function () { if (ghost) ghost.style.opacity = 0; }); };
  st.hold = function () { if (ghost) ghost.style.opacity = 1; };   // the ghost holds the place from before the piece moves (a flip first)
  st.remove = function () { if (ghost && ghost.parentNode) ghost.parentNode.removeChild(ghost); };
  return st;
};
M.beat = function (el) { return reduced() ? 0 : ms(rootOf(el), 'beat'); };   // one --cc-beat (a hold), none under reduced motion
I.sheetFold = function (flaps, o) { flaps = arr(flaps); var root = rootOf(flaps[0].el), gap = reduced() ? 0 : ms(root, 'stagger'); return Promise.all(flaps.map(function (f, i) { return wait(i * gap).then(function () { return f.fold(); }); })); };
I.sheetUnfold = function (flaps) { flaps = arr(flaps); var root = rootOf(flaps[0].el), gap = reduced() ? 0 : ms(root, 'stagger'); return Promise.all(flaps.map(function (f, i) { return wait(i * gap).then(function () { return f.unfold(); }); })); };
/* counting . share: the things deal out into their groups, one stagger apart, each landing with a tock */
I.countingShare = function (things, targets) {
  var root = rootOf(things[0]);
  return stagger(things, function (e, d, i) { var dist = Math.hypot(targets[i][0], targets[i][1]); return moveBy(e, targets[i][0], targets[i][1], { dur: dur(root, dist), delay: d }).then(function () { M.sound('tock'); }); }, root, 0.7);
};
window.VMoves = M;
})();
