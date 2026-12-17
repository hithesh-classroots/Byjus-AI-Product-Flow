/* CBFDW09 · CC · A set of things (the package's "A set of things", replacing CBFDW07). A collection made into equal groups. Built on
   Content Canvas: counting.groups (things drawn as themselves, loose, in rows, a grid or printed holders side by side; share and dealOne
   deal them, ring rings rows, columns, blocks or the groups joined lines make, check counts the printed groups, join draws lines between
   dots, shade and light take the groups asked; countBadge counts the group taken, rest sets it apart).
   The widget reads the question's values to say WHICH groups are the equal groups (a way of ringing that makes them, the lines joined, the
   printed holders, or else the deal) and which things are taken; how each is drawn and moved is Content Canvas's.
   The router picks the component and writes the board's components (WidgetCC.board: ContentCanvasRouter.toBoard). The groups each
   way makes are Content Canvas's (ContentCanvas.groupsOf); the widget only says which way makes the fraction's equal groups.
   CBFDW09.derives.json beside this file is the widget's executable spec (WIDGET.19): every value it sets, how (run as written) and why,
   for each M08 act it plays (each serves entry is the act's preset). This file is the engine that runs it and the named functions it cites;
   the arrangement-to-groups choice is one of them (groupsWay: plan below). */
(function (root) {
'use strict';
var CC = root.WidgetCC, NotYet = root.WidgetCCConvert.NotYet;
/* the chapter the widget serves (the file's g sources: g.grade, g.band). The grade and band of a given question now come from its
   data (its method, via convert-common's schoolOf, injected onto params; read by gOf below for the per-question subject). This
   constant is the fallback/home grade — this widget serves G4 M08 (fraction of a collection); no G5 Fractions act maps to the set
   model (notes/11 §Act map) — and the subject used for the generic arrangement-capacity need (numbersNeed), which carries no
   question. */
var CHAPTER = { grade: 4, band: 'band:middle' };
function gOf(p) { return { grade: (p && p.grade) || CHAPTER.grade, band: (p && p.band) || CHAPTER.band }; }
var GROUPING = ['dealt out one at a time', 'ringed by rows, columns or blocks', 'printed groups', 'joined dots'];
function flat(inp) { var o = {}; ['maths', 'visual', 'labels', 'start', 'taps'].forEach(function (g) { Object.assign(o, (inp || {})[g] || {}); }); return o; }
function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
function equal(a) { return a.length > 0 && a.every(function (x) { return x === a[0]; }); }
function isBlocks(x) { return Array.isArray(x) && Array.isArray(x[0]); }
/* a row of pictures: each picture is its own collection, written in today's words inside the list (set_out), with the question's
   thing, look and fraction unless it names its own */
var SET_OUT = { scattered: 'loose', loose: 'loose', rows: 'rows', grid: 'grid', holders: 'side by side' };
function pictureOf(p, pic) {
  var q = { thing: p.thing, drawn_as: p.drawn_as, fraction: p.fraction, texture: p.texture, colour: p.colour, fill_colour: p.fill_colour, line_colour: p.line_colour, child_taps: p.child_taps };
  Object.keys(pic || {}).forEach(function (k) { if (k !== 'set_out' && k !== 'letter') q[k] = pic[k]; });
  q.arrangement = pic.arrangement || SET_OUT[pic.set_out] || setting('arrangement');
  if (q.ring_ways || q.ring_way) q.grouping = 'ringed by rows, columns or blocks';
  return q;
}
/* Content Canvas draws a collection of things as themselves only in columns (arrange: columns), so every collection here is in columns;
   the router picks the components (need, compose: WidgetCC.routed). */
function picturesOf(p) { return p.collections === 'a row of pictures' && Array.isArray(p.pictures) ? p.pictures : null; }
function sizes(p) {
  /* the question's own numbers: how many, the fraction (its bottom is the number of equal groups); how many in each equal group and how
     many are left over are the router's (it binds groups, perGroup, left from these numbers) */
  var f = Array.isArray(p.fraction) && p.fraction.length === 2 ? p.fraction.map(Number) : null, n = +p.how_many;
  if (!f || !(f[1] >= 1) || !(f[0] >= 1)) throw NotYet('the question gives no fraction (fraction: [top, bottom])');
  if (!(n >= 1)) throw NotYet('the question gives no number of things (how_many)');
  var g = f[1];
  var s = { n: n, g: g, take: Math.min(f[0], g) };
  s.per = CC.routed(numbersNeed(s)).values.perGroup;
  return s;
}
/* the numbers of a collection in equal groups, as a need: the file's need.* derivations for one collection made into equal groups (its
   rules over fn.groupsWay at their default, '*'; the chapter, g; fixed values), with the question's numbers; the router binds perGroup
   from them (the same for sharing or equal groups). Rules that read the question's own picture (needNumbers, needVerb) are left out. */
function numbersNeed(s) {
  var S = { q: {}, g: CHAPTER, fn: { groupsWay: '*' } }, n = {};
  (F().shared || []).forEach(function (d) { var m = /^need\.([A-Za-z]+)$/.exec(d.target); if (!m || 'fn' in d.how || /"fn\.(?!groupsWay")/.test(JSON.stringify(d.how))) return;
    var v = run(d, S); if (given(v)) n[m[1]] = v; });
  return Object.assign(n, { numbers: { total: s.n, groups: s.g, numerator: s.take, denominator: s.g } });
}
/* a collection past counting.groups's range (AI proposed, KIT.128, 4 Dec 2026; Admin: "Don't raise on the content canvas for now. Just
   build and add it as AI proposed"): Content Canvas draws 1 to 8 things in a group and 24 at most, and the router refuses more
   (ask:groups-capacity). Up to 4 equal groups of up to 12 are drawn and played by widget/cc/cc09-ai.js beside this widget (CBFDW09.json
   needs and ai_layer), on the router's own component for the groups alone (one thing in each, kept under the layer's drawing). null when
   Content Canvas draws the question itself */
function big(p) {
  if (!p) return null;
  var pics = picturesOf(p); if (pics) return bigRow(p, pics);
  var f = Array.isArray(p.fraction) && p.fraction.length === 2 ? p.fraction.map(Number) : null, n = +p.how_many;
  if (!f || !(f[1] >= 1) || !(f[0] >= 1) || !(n >= 1)) return null;
  var s = { n: n, g: f[1], take: Math.min(f[0], f[1]) };
  try { CC.routed(numbersNeed(s)); return null; } catch (e) {
    var A = root.CC09AI; if (!/ask:groups-capacity/.test(e.message)) return null;
    if (!A) throw NotYet('cc: ask:groups-capacity: groups past Content Canvas\u2019s range are drawn by widget/cc/cc09-ai.js, which is not loaded here');
    /* the router's component stands hidden under the layer's figure: past its 6 groups (7 or 8, CBFDW09 v15) it stands for 6 */
    var B = A.figure(p, s), sg = Math.min(s.g, 6); B.stand = numbersNeed({ n: sg, g: sg, take: Math.min(s.take, sg) }); return B;
  }
}
/* a row of pictures Content Canvas cannot draw as one row (AI proposed, KIT.128, 6 Dec 2026; G4 Q828: a quarter of 12, 24, 36 and 40):
   the router takes one set of numbers for a row, and draws 24 things and 8 in a group at most, so a row whose pictures differ in number,
   or hold more, is drawn by widget/cc/cc09-ai.js (CC09AI.row), each picture a loose set with its letter and number, on the router's own
   component for the groups alone. null when Content Canvas draws the row (every picture the same numbers, in its range), as before */
function bigRow(p, pics) {
  var sets = pics.map(function (pic, i) { var q = pictureOf(p, pic), f = Array.isArray(q.fraction) && q.fraction.length === 2 ? q.fraction.map(Number) : null;
    return { letter: letterOf(pic, i), n: +q.how_many, g: f ? f[1] : NaN, take: f ? Math.min(f[0], f[1]) : NaN, thing: q.thing || q.drawn_as, q: q }; });
  if (sets.some(function (s) { return !(s.n >= 1) || !(s.g >= 1) || !(s.take >= 1); })) return null;   /* sizes() says what is missing */
  var same = sets.every(function (s) { return s.n === sets[0].n && s.g === sets[0].g && s.take === sets[0].take; });
  var inRange = sets.every(function (s) { try { CC.routed(numbersNeed(s)); return true; } catch (e) { if (/ask:groups-capacity/.test(e.message)) return false; throw e; } });
  if (same && inRange) return null;
  var A = root.CC09AI;
  if (!A) throw NotYet('cc: a row of pictures that differ in number, or hold more than Content Canvas draws, is drawn by widget/cc/cc09-ai.js, which is not loaded here');
  var printed = sets.filter(function (s) { var q = s.q; return (q.arrangement && q.arrangement !== 'loose') || given(q.already_ringed) || given(q.already_shaded) || q.half_shaded === true
    || (Array.isArray(q.holder_sizes) && q.holder_sizes.length) || (Array.isArray(q.join_dots) && q.join_dots.length) || (q.ring_ways != null && q.ring_ways !== '' && !(Array.isArray(q.ring_ways) && !q.ring_ways.length)); });
  if (printed.length) throw NotYet('cc: a row of pictures past one row of Content Canvas is drawn by widget/cc/cc09-ai.js as loose sets, dealt; picture ' + printed[0].letter + ' prints its rows, rings, holders or marks');
  var B = A.row(sets.map(function (s) { return { letter: s.letter, n: s.n, g: s.g, take: s.take, thing: s.thing }; }));
  B.stand = numbersNeed({ n: sets[0].g, g: sets[0].g, take: sets[0].take }); return B;
}
/* the rows the things stand in (start rows): the question's own rows, or its grid */
function rowsOf(p) {
  var a = p.arrangement || setting('arrangement');
  if (a === 'rows') return (p.row_lengths || []).map(Number);
  if (a === 'grid') { var r = +p.grid_rows || 0, c = +p.grid_cols || 0; return r && c ? range(r).map(function () { return c; }) : []; }
  return [];
}
/* the ways the question rings its arrangement: 'rows', 'cols', or blocks [[r0, c0, r1, c1], …] */
function waysOf(p) {
  var w = p.ring_ways;
  if (w == null || w === '' || (Array.isArray(w) && !w.length)) return boxWays(p);
  if (typeof w === 'string') return [w];
  if (isBlocks(w) && typeof w[0][0] === 'number') return [w];
  return w.filter(function (x) { return typeof x === 'string' || isBlocks(x) || (x && Array.isArray(x.groups)); });
}
/* AI proposed (KIT.128, 4 Dec 2026): things printed in rows or a grid inside a container (a box, a tray) stay where they are printed: with
   no ring_ways and the grouping not "dealt", the way of ringing them in place that makes the fraction's equal groups is worked out from
   the values: the rows, the columns, else equal blocks that tile the rows (G4 Q514: 2 rows of 6 in a box, thirds: three blocks of 2 by
   2), never a deal out of the box over its frame; none when no such way exists */
function boxWays(p) {
  if (!p.container || p.container === 'none' || p.grouping === 'dealt out one at a time') return [];
  var a = p.arrangement || setting('arrangement'); if (a !== 'rows' && a !== 'grid') return [];
  var rows = rowsOf(p), f = Array.isArray(p.fraction) ? +p.fraction[1] : 0; if (!rows.length || !(f > 1) || !rows.every(function (n) { return n === rows[0]; })) return [];
  var R = rows.length, C = rows[0]; if ((R * C) % f) return [];
  if (R === f) return ['rows']; if (C === f) return ['cols'];
  var best = null;
  for (var h = 1; h <= R; h++) for (var w = 1; w <= C; w++) if (!(R % h) && !(C % w) && (R / h) * (C / w) === f && (!best || Math.abs(h - w) < Math.abs(best[0] - best[1]))) best = [h, w];
  if (!best) return [];
  var blocks = []; for (var r = 0; r < R; r += best[0]) for (var c = 0; c < C; c += best[1]) blocks.push([r, c, r + best[0] - 1, c + best[1] - 1]);
  return [blocks];
}
/* a value the component would have anyway is left out (the router's values come with Content Canvas's defaults filled in) */
function quiet(vals) {
  var spec = ((root.ContentCanvas || {}).componentSpecs || {}).counting || {}, dflt = function (k) { var x = (spec.values || {})[k]; return x && x.default; };
  var o = {}; Object.keys(vals || {}).forEach(function (k) { if (JSON.stringify(vals[k]) !== JSON.stringify(dflt(k))) o[k] = vals[k]; }); return o;
}
/* one collection as the board holds it (the router's values under the question's picture), extra set on it: what groupsOf reads */
function configOf(p, extra) {
  var c = (CC.board(numbersNeed(sizes(p))).components || []).filter(function (x) { return x.component === 'variant:counting.groups'; })[0] || {};
  return { type: 'counting', variant: 'groups', values: Object.assign(DEF.values(p, quiet(c.values)), extra || {}) };
}
function groupsOf(p, way, rings, extra) { return root.ContentCanvas.groupsOf(configOf(p, extra), way, rings); }
/* which groups the question's picture makes, and how (the groups themselves are Content Canvas's: ContentCanvas.groupsOf): the first
   way of ringing that makes the fraction's number of equal groups, else the lines joined (when no line cuts a thing), else the printed
   holders, else the deal; with none of these, a printed holder that holds one equal share is the share (G4 Issues #400, Q523) */
function plan(p) {
  var s = sizes(p), eq = function (gs) { return gs.length === s.g && equal(gs.map(function (a) { return a.length; })); };
  var ways = waysOf(p).map(function (w) {
    var arg = typeof w === 'string' ? { way: w } : w.groups ? { way: 'groups', groups: w.groups.map(function (a) { return a.map(Number); }) } : { way: 'blocks', groups: w };
    return { arg: arg, ok: eq(groupsOf(p, arg.way, arg.way === 'blocks' || arg.way === 'groups' ? arg.groups : undefined).groups) };
  });
  var holds = configOf(p).values.holders ? groupsOf(p, 'holders').groups : [];
  var lines = Array.isArray(p.join_dots) && Array.isArray(p.join_answer) ? p.join_answer : [];
  var joined = lines.length ? groupsOf(p, 'joined', undefined, { joined: lines }) : null;
  var main = ways.filter(function (w) { return w.ok; })[0] || null;
  var by = main ? 'ring' : joined && !joined.cut && eq(joined.groups) ? 'join' : eq(holds) ? 'holders' : 'deal';
  var share = holds.map(function (h, k) { return h.length === s.per ? k : -1; }).filter(function (k) { return k >= 0; });
  if (by === 'deal' && share.length) by = 'holder';
  /* the way a group is named by its number once the step's acts have made them (an act index {group, way}) */
  var way = { ring: main && main.arg.way, join: 'joined', holders: 'holders', holder: 'holders', deal: 'dealt' }[by];
  return { s: s, ways: ways, main: main, holds: holds, held: eq(holds),   /* held: the printed holders are the fraction's equal groups */
    lines: lines, cut: !!(joined && joined.cut), by: by, way: way, share: share,
    taken: by === 'holder' ? share.slice(0, s.take) : range(s.take) };   /* the groups taken, by number */
}
/* what the things look like is the file's lookup (KIT.127, components.model.values.thing): the record's thing where Content Canvas draws a
   thing of that name, else its drawn_as, else Content Canvas's default. The widget hands the lookup Content Canvas's own list of things
   (cc.things) and holds no list, map or hue of its own */
function ccThings() { var S = ((root.ContentCanvas || {}).componentSpecs || {}).counting; return ((S && S.values.thing) || {}).values || []; }
/* the question checks its printed groups (a check move with holders to check): its verdict stands on the picture until the take */
function checked(ctx, P) { var c = (ctx && ctx.call) || {}; return P.holds.length > 0 && [].concat.apply([], (c.steps || []).map(function (s) { return (s.opens || []).concat(s.play || []); }).concat(c.see_it_done || [])).some(function (m) { return m.do === 'check'; }); }

/* ---- the engine: CBFDW09.derives.json beside this file (rulebooks/practice/kit/widget-derives.schema.json 2, WIDGET.19) is the widget's
   executable spec. Every value the widget sets on Content Canvas is a derivation there, run as written (from, map, expr in Content
   Canvas's predicate language, fn, router, fixed, runtime); this code is the engine that runs them and the named functions (FNS) they
   cite. tools/cc_widgets.mjs hands the file in as WidgetDerives.CBFDW09 (the browser: derives-load.js). ---- */
function F() { var f = (root.WidgetDerives || {}).CBFDW09; if (!f) throw NotYet('CBFDW09.derives.json is not loaded (WidgetDerives.CBFDW09)'); return f; }
function PR() { return root.ContentCanvasPredicates; }
function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
function given(x) { return x !== undefined && x !== null; }
/* a setting the question leaves unsaid: its default in the file's exposes */
function setting(k) { var x = F().exposes.filter(function (e) { return e.key === k; })[0]; return x ? clone(x.default) : undefined; }
/* the named functions the file cites: pure, from the question's values (S.q) and the plan; no drawing, no geometry Content Canvas owns */
function planOf(S) { return S._P || (S._P = plan(S._p)); }
var FNS = {
  numbers: function (S) { return sizes(S._p); },
  groupsWay: function (S) { return picturesOf(S._p) && !S._letter ? 'pictures' : planOf(S).by; },
  groupsName: function (S) { return planOf(S).way; },
  needNumbers: function (S) { var p = S._p, pics = picturesOf(p);
    /* a row of pictures: each picture is its own collection (pictureOf); the row is routed on the numbers its pictures share (each picture's
       values are then its own), and refused when they differ */
    if (pics) { var each = pics.map(function (pic, i) { return sizes(pictureOf(p, pic)); }), one = each[0];
      /* pictures that differ in number never reach here: widget/cc/cc09-ai.js draws them (bigRow) */
      if (!each.every(function (x) { return x.n === one.n && x.g === one.g && x.take === one.take; })) throw NotYet('cc: a row of pictures whose collections differ in number is drawn by widget/cc/cc09-ai.js (bigRow)');
      return Object.assign(numbersNeed(one).numbers, { pictures: pics.length }); }
    var n = numbersNeed(sizes(p)).numbers, P = planOf(S); if (P.by === 'ring') Object.assign(n, { way: P.main.arg.way, rows: rowsOf(p) });
    return n; },
  needVerb: function (S) { var p = S._p; if (picturesOf(p)) return undefined; if (planOf(S).by === 'ring') return 'verb:group'; return Array.isArray(p.join_dots) && p.join_dots.length ? 'verb:join' : undefined; },
  startOf: function (S) { return { loose: 'scatter', rows: 'rows', grid: 'rows', 'side by side': 'holders' }[shownAs(S._p)]; },
  rowsOf: function (S) { return inRows(S._p) ? rowsOf(S._p) : undefined; },
  holdersOf: function (S) { var p = S._p; if (inRows(p)) return isBlocks(p.holder_blocks) ? p.holder_blocks.map(function (b) { return b.map(Number); }) : undefined;
    return p.arrangement === 'side by side' ? (p.holder_sizes || []).map(Number) : undefined; },
  dotsOf: function (S) { var p = S._p; return inRows(p) && Array.isArray(p.join_dots) && p.join_dots.length ? p.join_dots.map(function (d) { return d.map(Number); }) : undefined; },
  /* KIT.127, exactly: the record's thing where Content Canvas draws a thing of that name (its own list, cc.things), else its drawn_as, else
     none (Content Canvas's default) */
  thingOf: function (S) { var t = S._p.thing == null ? '' : String(S._p.thing).toLowerCase().trim();
    if (t && S.cc.things.indexOf(t) >= 0) return t; return S._p.drawn_as || undefined; },
  containerOf: function (S) { var p = S._p; return inRows(p) && p.container && p.container !== 'none' ? p.container : undefined; },
  partedOf: function (S) { var p = S._p; return inRows(p) && p.lines_inside && p.lines_inside !== 'none' ? p.lines_inside : undefined; },
  labelOf: function (S) { var p = S._p; return inRows(p) && p.printed_label ? String(p.printed_label) : undefined; },
  holderOf: function (S) { return S.fn.holdersOf && S._p.holder ? S._p.holder : undefined; },
  holderLabelsOf: function (S) { var g = S._p.group_letters; return S.fn.holdersOf && Array.isArray(g) && g.length ? g.map(String) : undefined; },
  pictureLetters: function (S) { var pics = picturesOf(S._p) || [];
    return pics.map(function (pic, i) { var L = letterOf(pic, i); return { slot: 'control-' + (i + 1), text: L, id: 'letter-' + L.toLowerCase(), class: 'cc-picture-letter' }; }); },
  optionPictures: function (S) { var o = S._p.options; if (!Array.isArray(o) || o.length < 2) return undefined;
    var pics = o.map(function (x, i) { var f = flat(x), one = Array.isArray(f.pictures) && f.pictures.length === 1 ? f.pictures[0] : null, pic = {};
      Object.keys(f).forEach(function (k) { if (k !== 'pictures' && !(one && k === 'set_out')) pic[k] = f[k]; });
      if (one) Object.assign(pic, one); else if (Array.isArray(f.pictures)) return null;
      if (pic.letter == null) pic.letter = 'ABCDEF'[i];
      return given(pic.how_many) ? pic : null; });
    return pics.every(given) ? pics : undefined; },
  ringedOf: function (S) { var r = S._p.already_ringed; return r === 'all' || (Array.isArray(r) && r.length) ? 'groups' : undefined; },
  ringsOf: function (S) { var r = S._p.already_ringed; if (r === 'all') return [range(+S._p.how_many)]; return Array.isArray(r) && r.length ? [r.map(Number)] : undefined; },
  shadedOf: function (S) { var x = S._p.already_shaded; return Array.isArray(x) && x.length ? x.map(Number) : undefined; },
  halfOf: function (S) { return S._p.half_shaded === true ? true : undefined; },
  componentIdOf: function (S) { return S._letter ? 'pic-' + S._letter.toLowerCase() : 'model'; },
  choosableOf: function (S) { return S._letter ? 'Picture ' + S._letter : undefined; },
  shadeableOf: function (S) { return S._letter ? undefined : true; },
  ringGroups: function (S) { var P = planOf(S); return P.main && P.main.arg.groups ? { groups: P.main.arg.groups } : {}; },
  joinArgs: function (S) { var P = planOf(S); if (!P.lines.length) throw NotYet('join: the question names no dots to join (join_dots, join_answer)');
    return P.lines.map(function (pr) { return { a: pr[0], b: pr[1] }; }); },
  ringJoinedArgs: function (S) { var P = planOf(S); return P.lines.length && !P.cut ? { way: 'joined' } : undefined; },
  checkArgs: function (S) { return planOf(S).holds.map(function (_, h) { return { holder: h }; }); },
  heldEqual: function (S) { var P = planOf(S); return P.holds.length ? P.held : undefined; },
  /* the check's verdict on the printed groups, from their count and sizes: as many equal groups as the bottom; else that many groups, not the
     bottom's (equal but too many or too few); else not equal */
  heldVerdict: function (S) { var P = planOf(S), h = P.holds; if (!h.length) return undefined;
    var same = equal(h.map(function (x) { return x.length; }));
    return P.held ? P.s.g + ' equal groups' : same ? h.length + ' groups, not ' + P.s.g : 'not equal groups'; },
  checksPrinted: function (S) { var pics = !S._letter && picturesOf(S._p);
    /* a row of pictures checks printed groups when any of its pictures does */
    if (pics) return pics.some(function (pic) { return checked(S._ctx, plan(pictureOf(S._p, pic))); });
    return checked(S._ctx, planOf(S)); },
  shareHolders: function (S) { return planOf(S).share; },
  /* the fraction's equal groups a take is judged against, worked out from the values (never the groups the picture happens to show when the
     child taps): every way of ringing that makes them, the lines joined, the printed holders that are them, or the deal */
  answerGroups: function (S) { var P = planOf(S), p = S._p;
    if (P.by === 'ring') return [].concat.apply([], P.ways.filter(function (w) { return w.ok; }).map(function (w) { return groupsOf(p, w.arg.way, w.arg.way === 'blocks' || w.arg.way === 'groups' ? w.arg.groups : undefined).groups; }));
    if (P.by === 'join') return groupsOf(p, 'joined', undefined, { joined: P.lines }).groups;
    if (P.by === 'holders') return P.holds;
    return groupsOf(p, 'dealt').groups; },
  /* the groups a take is judged against when the child takes it: the groups on screen when an earlier move made them (group, join); else,
     printed holders smaller than one equal group, every set of whole holders that makes one (G4 Q519: any 2 whole pairs); else none, and
     the take is judged by its count: any things of one equal group's number are the fraction (G4 Q518: any 4 buttons; Q521: a row or a
     column) */
  takeGroups: function (S) { var P = planOf(S), p = S._p;
    if (groupsShown(S._ctx)) return FNS.answerGroups(S);
    var h = P.holds, k = h.length && equal(h.map(function (x) { return x.length; })) ? h[0].length : 0;
    if (k && k < P.s.per && P.s.per % k === 0) return choose(h.length, P.s.per / k, 200).map(function (c) { return [].concat.apply([], c.map(function (j) { return h[j]; })).sort(function (a, b) { return a - b; }); });
    return undefined; },
  groupSize: function (S) { return sizes(S._p).per; },
  takeIndex: function (S) { return S.fn.takeGesture === 'holder' ? planOf(S).share : undefined; },
  /* AI proposed (KIT.128, 4 Dec 2026): the part the written fraction and count sit on: the dealt groups' rings, else (groups ringed in
     place) the things of the groups taken, whose box Content Canvas places the note against (G4 Q514) */
  notePart: function (S) { return planOf(S).by === 'ring' ? 'thing' : 'group'; },
  takenIndex: function (S) { var P = planOf(S); return { group: P.taken.slice(), way: P.way }; },
  shadeArgs: function (S) { return planOf(S).taken.map(function (k) { return { group: k }; }); },
  takeGesture: function (S) { var P = planOf(S); return P.by === 'holder' || (P.by === 'holders' && S._p.arrangement === 'side by side') ? 'holder' : 'things'; },
  joinEnds: function (S) { var ends = []; (S._p.join_answer || []).forEach(function (pr) { pr.forEach(function (d) { if (ends.indexOf(+d) < 0) ends.push(+d); }); });
    if (!ends.length) throw NotYet('join: the question names no dots to join (join_answer)'); return ends; },
  fractionText: function (S) { var s = sizes(S._p); return s.take + '/' + s.g; },
  takenText: function (S) { var s = sizes(S._p); return (s.take * s.per) + ' of ' + (s.g * s.per); },
  answerFacts: function (S) { var ops = !S._letter && !picturesOf(S._p) && FNS.optionPictures(S);
    /* option pictures: the letter of each that is the share, from its values (optionIsShare) */
    if (ops) return ops.filter(function (pic) { return optionIsShare(pictureOf(S._p, pic)); }).map(function (pic, i) { return String(pic.letter); });
    var pics = !S._letter && picturesOf(S._p);
    /* a row of pictures: the letter of each picture whose collection is the fraction's equal groups (printed, ringed or joined) */
    if (pics) return pics.map(function (pic, i) { var P = plan(pictureOf(S._p, pic)); return (P.holds.length && P.held) || P.by === 'ring' || P.by === 'join' ? letterOf(pic, i) : null; }).filter(given);
    var s = sizes(S._p), P = planOf(S), act = (serveOf(S._ctx, S) || {}).act, g = S._p.group_letters || [];
    if (act === 'A06' && P.holds.length && !P.held && P.share.length && g[P.share[0]] != null) return [String(g[P.share[0]])];
    var named = P.by === 'ring' && { rows: 'row', cols: 'column', blocks: 'block' }[P.main.arg.way];
    return (act === 'A07' ? [s.per, '1/' + s.g] : [s.per]).concat(named ? [named] : []); }
};
/* the arrangement the things are drawn in: the question's, except that rows or a grid that already make the fraction's equal groups (as many
   rows, or as many in a row, as the bottom) on a question whose groups are dealt (no ways to ring, no dots to join, no printed holders) open
   loose: drawn in its rows, the picture would give the count away before the deal (WIDGET.7: worked out from the values) */
function shownAs(p) {
  var a = p.arrangement || setting('arrangement'); if (a !== 'rows' && a !== 'grid') return a;
  if (waysOf(p).length || (Array.isArray(p.join_dots) && p.join_dots.length) || isBlocks(p.holder_blocks)) return a;
  /* a picture that prints its rings or colours (an option picture), or a question that prints its figure, is drawn as printed: the words
     point at the printed rows (G4 Q109: "3 is the rows of the picture") */
  if (given(p.already_ringed) || given(p.already_shaded) || p.half_shaded === true || p.figure === true) return a;
  var f = Array.isArray(p.fraction) ? +p.fraction[1] : 0, rows = rowsOf(p);
  return f > 1 && rows.length && (rows.length === f || rows.every(function (n) { return n === f; })) ? 'loose' : a;
}
function inRows(p) { var a = shownAs(p); return a === 'rows' || a === 'grid'; }
/* an option picture is the share when what it marks is the fraction's: one ring round every thing when it shows the whole; else the share's
   number of things ringed or coloured, in whole printed groups where it prints them; or, marking nothing, printed holders as many as the
   bottom and all equal. Half of every thing coloured is never a share of a collection. */
function optionIsShare(p) {
  var s = sizes(p), share = s.take * s.per, r = p.already_ringed, sh = p.already_shaded, h = Array.isArray(p.holder_sizes) ? p.holder_sizes.map(Number) : [];
  if (p.half_shaded === true) return false;
  if (r != null) { var n = r === 'all' ? s.n : r.length; return p.picture_shows === 'whole' ? n === s.n : n === share; }
  if (Array.isArray(sh)) { if (sh.length !== share) return false; if (!h.length) return true;
    var at = 0, whole = h.map(function (k) { var g = range(k).map(function (j) { return at + j; }); at += k; return g; }).filter(function (g) { return g.some(function (i) { return sh.indexOf(i) >= 0; }); });
    return whole.every(function (g) { return g.every(function (i) { return sh.indexOf(i) >= 0; }); }); }
  return h.length === s.g && equal(h);
}
/* whether an earlier move has made the groups the child takes from: a group or join move before the step's take (the steps before it, the
   step's own opening, and its moves before the take); with no step known (See it done, the studio), they are */
function groupsShown(ctx) {
  var st = ctx && ctx.step, steps = ctx && ctx.call && ctx.call.steps; if (!st || st.index == null || !Array.isArray(steps)) return true;
  var moves = []; steps.slice(0, st.index).forEach(function (x) { moves = moves.concat(x.opens || [], x.play || []); });
  var cur = steps[st.index] || {}, play = cur.play || [], t = play.map(function (m) { return m.do; }).indexOf('take');
  moves = moves.concat(cur.opens || [], t < 0 ? play : play.slice(0, t));
  return moves.some(function (m) { return m && (m.do === 'group' || m.do === 'join'); });
}
/* every way of choosing k of n (indices), at most cap */
/* the sets of things a take by tapping is right on, once the groups are made on the picture: every choice of whole groups as many as the
   fraction takes (fn.answerGroups), of k things; [] while no group is made (the count alone is judged) */
/* the words ask the child for a group, a plate, or one sharer's share ("one child's marbles", "the cookies one child gets"): only
   then must the things tapped be one whole group */
function asksGroup(words) { return /\b(groups?|plates?)\b|\bone (child|sibling|friend|person)\b|\b(child|sibling|friend)['\u2019]s\b/i.test(String(words || '')); }
function takeSetsOf(S, ctx, k) {
  if (!groupsShown(ctx)) return [];
  var gs = FNS.answerGroups(S) || [], t = sizes(S._p).take, seen = {};
  return choose(gs.length, t, 200).map(function (c) { return [].concat.apply([], c.map(function (j) { return gs[j]; })).sort(function (a, b) { return a - b; }); })
    .filter(function (x) { var key = x.join(','); if (x.length !== k || seen[key]) return false; seen[key] = true; return true; });
}
function choose(n, k, cap) { var out = [], c = []; (function go(i) { if (out.length >= cap) return; if (c.length === k) { out.push(c.slice()); return; } for (var j = i; j < n; j++) { c.push(j); go(j + 1); c.pop(); } })(0); return out; }
function letterOf(pic, i) { return String(pic && pic.letter != null ? pic.letter : 'ABCD'[i]); }
/* the subject a derivation runs over: the question's values (q), the chapter (g), each function's result (fn, worked out when read) */
function subjectOf(p, ctx, letter) {
  var c = (ctx && ctx.call) || {}, it = (ctx && ctx.item) || {};
  var q = Object.assign({}, p, { steps: c.steps || [], see: c.see_it_done || [], answer: it.answer, act: it.act });
  var S = { q: q, g: gOf(p), cc: { things: ccThings() }, fn: {}, _p: p, _ctx: ctx || null, _letter: letter || null };
  Object.keys(FNS).forEach(function (k) { var done = false, v; Object.defineProperty(S.fn, k, { enumerable: true, get: function () { if (!done) { v = FNS[k](S); done = true; } return v; } }); });
  return S;
}
/* the serves entry (the act's preset) the question plays: its M08 act; a question with none plays as A06 when it checks printed groups, else A05 */
function m08(ctx) { return [].concat(((ctx && ctx.item) || {}).act || []).filter(function (a) { return a && a.method === 'CBG04P1C05M08'; })[0] || null; }
function serveOf(ctx, S) {
  var m = m08(ctx), id = m ? m.id : S && FNS.checksPrinted(S) ? 'A06' : 'A05', sv = F().serves;
  return sv.filter(function (x) { return x.act === id; })[0] || sv.filter(function (x) { return x.act === 'A05'; })[0];
}
/* the step that plays a move (the act steps' ids: groups, check, take); a question with no act plays a move in the first act that has its step */
var SID = { group: 'groups', join: 'groups', check: 'check', take: 'take', count: 'take' };
function stepIn(sv, sid, ctx) {
  var find = function (x) { return (x.steps || []).filter(function (st) { return st.id === sid; })[0]; };
  return find(sv) || (m08(ctx) ? null : F().serves.map(find).filter(Boolean)[0]) || null;
}
/* the derivation for a target: the step's, then the act's, then the shared one (an act or a step overrides by stating the same target) */
function D(target, sv) {
  var pick = function (l) { return (l || []).filter(function (d) { return d.target === target; })[0]; };
  return (sv && [].concat.apply([], (sv.steps || []).map(function (st) { return st.derives || []; })).filter(function (d) { return d.target === target; })[0]) || (sv && pick(sv.derives)) || pick(F().shared);
}
function under(prefix, sv) { var all = (F().shared || []).concat((sv && sv.derives) || []); return all.filter(function (d) { return d.target.indexOf(prefix) === 0 && d.target.length > prefix.length; }); }
/* one derivation's `how`, run as written */
function run(d, S, names) {
  var h = d && d.how; if (!h) return undefined;
  if ('from' in h) { var v = PR().value(h.from, S); if (!h.map) return clone(v); var m = h.map, k = String(v); return clone(k in m ? m[k] : m['*']); }
  if ('expr' in h) return PR().value(h.expr, S);
  if ('fn' in h) return clone(S.fn[h.fn]);
  if ('router' in h) return routerField(S, h.router);
  if ('fixed' in h) return clone(h.fixed);
  if ('setting' in h) return clone(S.q[h.setting]);
  if ('runtime' in h) return compile(h.runtime, S, names || {});
  return undefined;   /* default_kept: Content Canvas's default */
}
/* a runtime rule for the board: the sources and functions it reads become literals, the runtime names the board's (taps: the tap's index;
   picked: what the child has picked, or shaded on a step whose tap shades), an `if` on compile-time values is decided, and `every` over a
   known list is written out */
var SRC = /^(q|g|fn)\.[A-Za-z0-9_.]+$/;
function compile(r, S, names) {
  if (typeof r === 'string') { if (names[r]) return names[r]; if (SRC.test(r)) { var v = PR().value(r, S); return typeof v === 'number' ? v : { lit: v }; } return r; }
  if (Array.isArray(r)) return r.map(function (x) { return compile(x, S, names); });
  if (!r || typeof r !== 'object') return r;
  var ks = Object.keys(r);
  if (ks.length === 1 && ks[0] === 'if') { var c = PR().test(r['if'][0], S); var b = c ? r['if'][1] : r['if'][2]; return b == null ? undefined : compile(b, S, names); }
  if (ks.length === 1 && ks[0] === 'every' && typeof r.every[0] === 'string' && SRC.test(r.every[0])) {
    var list = PR().value(r.every[0], S) || [];
    return { all: list.map(function (x) { return compile(r.every[1], S, Object.assign({}, names, { $: x })); }) };
  }
  var o = {}; ks.forEach(function (k) { o[k] = compile(r[k], S, names); }); return o;
}
/* the router's answer for the board's need: offer, layout, values (Content Canvas's defaults left out), as WidgetCC.board writes them */
function needOf(S, sv) {
  var n = {}; (F().shared || []).concat((sv && sv.derives) || []).forEach(function (d) { var m = /^need\.([A-Za-z]+)$/.exec(d.target); if (!m) return; var v = run(d, S); if (given(v)) n[m[1]] = v; });
  return n;
}
function boardComponent(S) {
  var top = S._letter ? S._top : S, comps = (CC.board(needOf(top)).components || []).filter(function (c) { return c.component === 'variant:counting.groups'; });
  return comps[S._index || 0] || comps[0] || {};
}
function routerField(S, f) {
  if (f === 'layout') return CC.routed(needOf(S)).layout;
  if (f === 'offer') return boardComponent(S).component;
  if (f === 'values') return quiet(boardComponent(S).values);
  throw NotYet('cc: router field ' + f);
}
/* the app's acts the router names for a verb (its interaction with args, then after), with the question's own args added */
var ROUTED = { 'router:verb:group': 'counting.ring', 'router:verb:take': 'counting.share' };
function routerActs(verb, S, cid, extra) {
  var P = planOf(S), o = Object.assign(numbersNeed(P.s), { verb: verb });
  if (P.by === 'ring' && verb !== 'verb:take') o.numbers = Object.assign(numbersNeed(P.s).numbers, { way: P.main.arg.way, rows: rowsOf(S._p) });
  var c = CC.routed(o); if (!c.interaction) throw NotYet('cc: the router names no app interaction for ' + verb);
  return [{ component: cid, interaction: c.interaction, args: Object.assign({}, c.args || {}, extra || {}) }].concat((c.after || []).map(function (x) {
    return typeof x === 'string' ? { component: cid, interaction: x, args: {} } : { component: cid, interaction: x.interaction, args: x.args || {} }; }));
}
/* one act of a step, from its declaration (is) and its derivations (steps.<step>.acts.<act>.args / part / index): an act whose args, or one
   of whose arg values, derives to nothing does not play; a list of args plays one act each */
function buildAct(decl, sid, S, sv, cid, why) {
  var base = 'steps.' + sid + '.acts.' + decl.id + '.', aD = D(base + 'args', sv), out = [];
  var trace = function (a, d) { a.trace = sv.act + ' ' + (stepIn(sv, sid, S._ctx) || {}).act_step + ' · ' + ((d && d.why) || why || ''); return a; };
  if (/^router:/.test(decl.is)) return routerActs(decl.is.replace(/^router:/, ''), S, cid, aD ? run(aD, S) : null).map(function (a) { return trace(a, aD); });
  var args = aD ? run(aD, S) : {}; if (!given(args)) return [];
  var subs = under(base + 'args.', sv).filter(function (d) { return !('default_kept' in d.how); }), ok = true;
  var list = (Array.isArray(args) ? args : [args]).map(function (a) { subs.forEach(function (d) { var v = run(d, S); if (!given(v)) ok = false; else a[d.target.slice((base + 'args.').length)] = v; }); return a; });
  if (!ok) return [];
  list.forEach(function (a) {
    if (/^interaction:/.test(decl.is)) out.push(trace({ component: cid, interaction: decl.is, args: a }, aD || subs[0]));
    else { var x = { component: cid, move: decl.is }, pt = run(D(base + 'part', sv), S), ix = run(D(base + 'index', sv), S);
      if (given(pt)) x.part = pt; if (given(ix)) x.index = ix; if (Object.keys(a).length) x.args = a;
      out.push(trace(x, aD || D(base + 'index', sv) || subs[0])); }
  });
  return out;
}
/* a move of the question's step, played: the act ids its step plays after a right answer (steps.<step>.afterRight.<move>), each built */
function playMove(k, S, ctx, cid) {
  if (k === 'open') return [];
  var sv = serveOf(ctx, S);
  if (k === 'write') return ['fraction', 'taken'].map(function (n) { return noteOf('text.' + n, S, sv, cid); }).filter(Boolean);
  // the moves Design's build had no code for, composed from Content Canvas's own (AI proposed, 4 Dec 2026)
  // ring: the question's way of ringing (ringArgs: ring_way, else the ring_ways that make the equal groups, else the rows)
  if (k === 'ring') return [{ component: cid, interaction: 'interaction:counting.ring', args: ringArgs(S) }];
  // judge, played by the app: the first group's things marked right and one thing of another group wrong (move:judge on the things)
  if (k === 'judge') { var per = Math.max(1, Math.round((+((S._p || {}).how_many) || 6) / Math.max(1, +(((S._p || {}).fraction || [1, 2])[1]) || 2)));
    var jr = []; for (var q = 0; q < per; q++) jr.push(q);
    return jr.map(function (i) { return { component: cid, move: 'move:judge', part: 'thing', index: [i], args: { state: 'correct', at: 'inside' } }; })
      .concat([{ component: cid, move: 'move:judge', part: 'thing', index: [per], args: { state: 'wrong', at: 'inside' } }]); }
  var sid = SID[k]; if (!sid) throw NotYet('move ' + k);
  var st = stepIn(sv, sid, ctx); if (!st) return [];
  /* the child's own take (a gesture step on the model): steps.take.afterRight.child replaces the app's take and count */
  var byChild = sid === 'take' && ctx && ctx.step && ctx.step.learner && ctx.step.answer === 'answer:on-model' && !picturesOf(S._p) && given(run(D('steps.take.afterRight.child', sv), S));
  if (byChild && k === 'count') return [];
  var lD = D('steps.' + sid + '.afterRight.' + (byChild ? 'child' : k), sv), ids = run(lD, S) || [];
  return [].concat.apply([], ids.map(function (id) { var decl = (st.acts || []).filter(function (a) { return a.id === id; })[0];
    if (!decl) throw NotYet('CBFDW09.derives.json: step ' + sid + ' declares no act ' + id); return buildAct(decl, sid, S, sv, cid, lD.why); }));
}
/* the way ring rings (AI proposed, KIT.128, 6 Dec 2026; G4 Q514: ring rang the box's printed rows, not its three blocks of 4, and
   ring_way "blocks" was refused): ring_way rows or cols as named; ring_way blocks, the question's blocks (ring_ways, else the box's own
   blocks, boxWays); none named, the way that makes the fraction's equal groups (plan: the first of ring_ways that does), else the first
   of ring_ways, else the rows */
function ringArgs(S) {
  var p = S._p || {}, rw = p.ring_way, ways = waysOf(p), P = null;
  var argOf = function (w) { return typeof w === 'string' ? { way: w } : w.groups ? { way: 'groups', groups: w.groups.map(function (a) { return a.map(Number); }) } : { way: 'blocks', groups: w.map(function (b) { return b.map(Number); }) }; };
  if (rw === 'rows' || rw === 'cols') return { way: rw };
  if (rw === 'blocks') { var b = ways.filter(isBlocks)[0]; if (!b) throw NotYet('ring_way "blocks": the question names no blocks (ring_ways [[r0, c0, r1, c1], …]) and its box makes none'); return argOf(b); }
  try { P = planOf(S); } catch (e) { P = null; }
  if (P && P.main) return clone(P.main.arg);
  return ways.length ? argOf(ways[0]) : { way: 'rows' };
}
/* a note the widget writes (text.<name>): its text, role, place, part and index, each the file's; Content Canvas works out the point */
function noteOf(base, S, sv, cid) {
  var tD = D(base + '.text', sv), text = run(tD, S); if (!given(text)) return null;
  var x = { component: cid, move: 'move:note', part: run(D(base + '.part', sv), S), args: { text: String(text), role: run(D(base + '.role', sv), S), place: run(D(base + '.place', sv), S) } };
  var ix = run(D(base + '.index', sv), S); if (given(ix)) x.index = ix;
  x.trace = sv.act + ' · ' + tD.why; return x;
}
/* the question's numbers and pictures, for a move on one picture of a row (on: its letter) */
function onPicture(p, m) {
  var pics = picturesOf(p); if (!pics) return { p: p, cid: 'model', letter: null };
  var at = pics.map(letterOf).indexOf(String(m.on)); if (at < 0) throw NotYet('a move on a row of pictures names its picture (on: a letter)');
  return { p: pictureOf(p, pics[at]), cid: 'pic-' + String(m.on).toLowerCase(), letter: letterOf(pics[at], at) };
}
/* the widget's settings: the file's `exposes`, with how the Widget Studio draws each field */
var FIELD = { fraction: { list: 'int', min: 1, max: 8 }, how_many: { min: 2, max: 48 }, holder_sizes: { list: 'int', min: 1, max: 12 }, holder_blocks: { list: 'blocks' },
  ring_ways: { list: 'ways' }, join_dots: { list: 'points' }, join_answer: { list: 'pairs' }, collections: { values: ['one', 'a row of pictures'] }, pictures: { list: 'pictures' },
  arrangement: { values: ['loose', 'rows', 'grid', 'side by side'], cc: 'counting.start' }, grouping: { values: GROUPING }, row_lengths: { list: 'int', min: 1, max: 10 },
  grid_rows: { min: 1, max: 6 }, grid_cols: { min: 1, max: 10 }, drawn_as: { cc: 'counting.thing' }, container: { cc: 'counting.container' }, lines_inside: { cc: 'counting.parted' },
  holder: { cc: 'counting.holder' }, thing: { maxl: 24 }, printed_label: { cc: 'counting.label' }, group_letters: { list: 'text' } };
var DEF = CC.register('CBFDW09', {
  name: 'CC · A set of things', package: 'A set of things', replaces: ['CBFDW07'],
  proves: 'A fraction of a collection is some of its equal groups.',
  uses: ['variant:counting.groups'],
  /* count_all (cc09-ai-moves.js, #1075, AI proposed, KIT.128) in Content Canvas's vocabulary, so a step that plays it is a board step it takes */
  verbs: { count_all: 'count' },
  maps: {
    'Arrangement': ['start', 'rows'], 'Grouping pattern': ['fit', 'ringed', 'rings', 'holders', 'dots', 'joined'], 'Collections': ['one counting.groups per picture, on layout S04 (3) or S05 (4)', 'each picture choosable (the child taps it), its letter under it'],
    'Texture and dressing: what the things are and what they sit in': ['thing', 'holder', 'container', 'parted'], 'Numerator / denominator: groups taken / number of equal groups': ['groups', 'lit', 'shaded'],
    'The whole: number of things': ['groups', 'perGroup', 'left'], 'Right dots to join': ['joined'], 'Label under the things': ['label'], 'Group letters': ['holderLabels']
  },
  params: true,
  /* the figure the AI-proposed layer draws (cc09-ai.js), on the board as its `ai`; none when Content Canvas draws the question */
  aiLayer: function (p) { var B = big(p || {}); return B ? B.fig : null; },
  /* the call's inputs, and each option's own inputs (call.options[].inputs) as q.options: an option's picture is read by the file's
     components.own.pictures derivation, never drawn here */
  paramsFrom: function (inp, call, item) { var o = flat(inp); if (call && Array.isArray(call.options) && call.options.length) o.options = call.options.map(function (x) { return (x && x.inputs) || {}; });
    if (item && item.figure) o.figure = true;   /* the question prints its picture (q.figure): the board draws its arrangement as printed */
    return o; },
  /* a form drawn on its own composition: On your own, when the file derives option pictures (components.own.pictures), is that row of
     choosable pictures, routed as a row of pictures; every other form keeps the question's own picture (none: null) */
  formComposition: function (f, p) {
    if (f !== 'own' || big(p || {})) return null;
    var pics = run(D('components.own.pictures'), subjectOf(p || {})); if (!given(pics)) return null;
    var q = Object.assign({}, p, { collections: 'a row of pictures', pictures: pics }); delete q.options;
    return { layout: this.layout(q), components: this.compose(q), text: this.text(q) };
  },
  /* a row of pictures: one letter under each picture (text.letters) */
  text: function (p) { if (big(p || {})) return []; return run(D('text.letters'), subjectOf(p || {})) || []; },
  /* the question's need, for its router: the file's need.* derivations */
  need: function (p) { var B = big(p || {}); if (B) return Object.assign({}, B.stand); return needOf(subjectOf(p || {})); },
  layout: function (p) { var B = big(p || {}); if (B) return CC.routed(B.stand).layout; return run(D('board.layout'), subjectOf(p || {})); },
  /* the settings (the file's exposes), their defaults, and the Content Canvas choices the file sets or keeps, each with its reason */
  get controls() { return F().exposes.map(function (x) { var c = { key: x.key, group: x.group, label: x.label }; Object.assign(c, FIELD[x.key] || {}); if (x.when) c.when = x.when; if (x.say) c.say = x.say; return c; }); },
  get defaults() { var o = {}; F().exposes.forEach(function (x) { if (x.default !== undefined) o[x.key] = clone(x.default); }); return o; },
  get fixed() {
    var o = {}, acts = {}; F().serves.forEach(function (sv) { sv.steps.forEach(function (st) { (st.acts || []).forEach(function (a) { acts[st.id + '.' + a.id] = ROUTED[a.is] || a.is.replace(/^(interaction|move):/, ''); }); }); });
    (F().shared || []).forEach(function (d) {
      var h = d.how, why = h.reason || h.default_kept || d.why || '', m = /^components\.model\.values\.([A-Za-z]+)$/.exec(d.target), a = /^steps\.([a-z-]+)\.acts\.([a-z-]+)\.args\.([A-Za-z]+)$/.exec(d.target);
      if (m) o['counting.' + m[1]] = o['counting.' + m[1]] || why;
      else if (a && acts[a[1] + '.' + a[2]] && /^counting\./.test(acts[a[1] + '.' + a[2]])) o[acts[a[1] + '.' + a[2]] + '.' + a[3]] = o[acts[a[1] + '.' + a[2]] + '.' + a[3]] || why;
    });
    return o;
  },
  compose: function (p) {
    var pics = picturesOf(p), self = this, B = big(p);
    /* past Content Canvas's range: the router's own component for the groups alone; cc09-ai.js draws the question's things over it */
    if (B) { var sc = (CC.board(B.stand).components || []).filter(function (c) { return c.component === 'variant:counting.groups'; })[0];
      if (!sc) throw NotYet('cc: the router names no counting.groups for the groups alone'); return [Object.assign({}, sc, { values: quiet(sc.values) })]; }
    if (p.collections === 'a row of pictures' && !pics) throw NotYet('a row of pictures with no pictures');
    /* the router picks the component and writes the board's components (one model, or one choosable picture per slot); a refusal is the
       Content Canvas ask. The file's component derivations lay the question's own picture on their values. */
    var S = subjectOf(p), board = CC.board(needOf(S)), comps = (board.components || []).filter(function (c) { return c.component === 'variant:counting.groups'; });
    if (!comps.length) throw NotYet('cc: the router chose ' + ((board.components || [])[0] || {}).component + ' for a collection in equal groups, which does not draw counting.groups’s values');
    /* Hithesh, 11 Dec 2026 (B009): once the things are dealt, each group is named by its fraction (Content Canvas draws it,
       shareNames); the question's own collection only, never a picture the child picks from */
    if (!pics) return [Object.assign({}, comps[0], { values: Object.assign(this.values(p, quiet(comps[0].values)), planOf(S).by === 'deal' ? { shareNames: true } : {}) })];
    return comps.map(function (c, i) {
      var L = letterOf(pics[i], i), Sp = subjectOf(pictureOf(p, pics[i] || {}), null, L);
      return Object.assign({}, c, { id: run(D('components.model.id'), Sp), choosable: run(D('components.model.choosable'), Sp), values: self.values(pictureOf(p, pics[i] || {}), quiet(c.values), L) });
    });
  },
  /* one collection's values: the router's (base), then every components.model.values.<k> derivation the file has, run for this picture */
  values: function (p, base, letter) {
    var S = subjectOf(p, null, letter), v = Object.assign({}, base || {});
    (F().shared || []).forEach(function (d) { var m = /^components\.model\.values\.([A-Za-z]+)$/.exec(d.target); if (!m) return; var x = run(d, S); if (given(x)) v[m[1]] = x; });
    return v;
  },
  /* the package's moves, in the package's words; what each delivers (the act steps that play it) and why (the file's afterRight derivation) */
  get moves() {
    return [
      { k: 'open', l: 'Show the picture as the question opens it', t: 'the picture', n: 'the picture as given', lv: 'the picture as given (it is on the board from the start)' },
      { k: 'group', l: 'Make the equal groups', t: 'the things', n: 'no groups', lv: 'the equal groups: dealt, or found where they stand' },
      { k: 'check', l: 'Count each printed group', t: 'the printed groups', n: 'printed groups', lv: 'each group counted, then judged equal groups or not' },
      { k: 'join', l: 'Join the dots', t: 'the dots', n: 'dots between the things', lv: 'the right line drawn, and the groups it makes ringed' },
      { k: 'take', l: 'Take the groups asked', t: 'the groups', n: 'equal groups', lv: 'the groups taken lit or shaded, the rest set back' },
      { k: 'count', l: 'Count the things in one group', t: 'the taken things', n: 'the taken group', lv: 'the taken things numbered 1 to k' },
      { k: 'write', l: 'Write the fraction', t: 'the words under the picture', n: 'nothing', lv: 'the groups taken over all the groups' }
    ].map(function (m) {
      var d = [], why = '';
      F().serves.forEach(function (sv) { var sid = SID[m.k], st = sid && (sv.steps || []).filter(function (x) { return x.id === sid; })[0], lD = sid && D('steps.' + sid + '.afterRight.' + m.k, sv);
        if (st && lD) { d.push('M08 ' + sv.act + ' ' + st.act_step); why = lD.why || why; } });
      if (m.k === 'write') why = (D('text.fraction.text') || {}).why || '';
      return Object.assign(m, { delivers: d.join('; '), cc: why });
    });
  },
  /* a step's or a card's trace: the act step each of its moves plays in, and why (the file) */
  trace: function (step, st, ctx) {
    if (big(ctx.params || {})) return { delivers: 'M08 ' + ((m08(ctx) || {}).id || 'A05'), usage: 'groups past Content Canvas\u2019s range: widget/cc/cc09-ai.js (AI proposed, KIT.128)' };
    var self = this, list = step.see ? step.play : (step.opens || []).concat(step.play || []), p = ctx.params || {}, d = [], u = [];
    (list || []).forEach(function (m) {
      var plays; try { plays = self.act(m, ctx); } catch (e) { return; } if (!plays.length) return;   /* a move that plays nothing here derives nothing */
      var o = onPicture(p, m), S = subjectOf(o.p, ctx, o.letter), sv = serveOf(ctx, S), sid = SID[m.do], stp = sid && stepIn(sv, sid, ctx);
      var head = 'M08 ' + sv.act + ' ' + (stp ? stp.act_step : 'no act step'); if (d.indexOf(head) < 0) d.push(head);
      var lD = sid ? D('steps.' + sid + '.afterRight.' + m.do, sv) : D('text.fraction.text', sv); if (lD && lD.why) u.push(m.do + ': ' + lD.why);
    });
    return d.length ? { delivers: d.join('; '), usage: u.join('; ') } : null;
  },
  /* the equal groups a question's picture makes (by the plan: the way ringed, the lines joined, the printed holders, else the deal), as
     Content Canvas numbers its things, and the groups taken: what count_all counts group after group (cc09-ai-moves.js; AI proposed,
     KIT.128, 6 Dec 2026). On a row of pictures, the picture named by its letter */
  groupsMade: function (p, on) {
    var o = onPicture(p || {}, { on: on }), q = o.p, P = plan(q), gs;
    if (P.by === 'ring') gs = groupsOf(q, P.main.arg.way, P.main.arg.way === 'blocks' || P.main.arg.way === 'groups' ? P.main.arg.groups : undefined).groups;
    else if (P.by === 'join') gs = groupsOf(q, 'joined', undefined, { joined: P.lines }).groups;
    else if (P.by === 'holders' || P.by === 'holder') gs = P.holds;
    else gs = groupsOf(q, 'dealt').groups;
    return { groups: gs.map(function (g) { return g.slice(); }), taken: P.taken.slice(), n: P.s.n, g: P.s.g, per: P.s.per, cid: o.cid };
  },
  /* a move, played: the file's acts for it on this question's picture */
  act: function (m, ctx) { var B = big(ctx.params || {}); if (B) return root.CC09AI.act(m.do, B, ctx, m);
    /* any k things taken by the child (no group asked): their own picks are the take and stay; the reply's take, count and write would
       colour the first group over them (Hithesh, 10 Dec 2026, G4 Q11). Where the groups are dealt, the reply's group does play
       (Hithesh, 11 Dec 2026, B103): the picks are dealt into one group (cc09-ai.js gatherPicks) and every group is ringed */
    var st = ctx.step || {}; if (st.learner && st.answer === 'answer:on-model' && (ctx.params || {}).taps === 'any' && !asksGroup(st.ask)
      && (m.do !== 'group' || planOf(subjectOf(ctx.params, ctx)).by !== 'deal')) return [];
    var o = onPicture(ctx.params || {}, m); return playMove(m.do, subjectOf(o.p, ctx, o.letter), ctx, o.cid); },
  /* the child's own act on the picture, as a Content Canvas gesture step: the file's steps.<step>.expect derivations; its need is routed
     (by the learner, answered on the model): a refusal is the Content Canvas ask */
  onModel: function (step, ctx) {
    var p = ctx.params || {}; if (picturesOf(p)) return null;
    var B = big(p); if (B) return root.CC09AI.onModel(step, B, ctx);
    var moves = (step.play || []).map(function (m) { return m.do; }), sid = moves.indexOf('join') >= 0 ? 'groups' : moves.indexOf('take') >= 0 ? 'take' : null; if (!sid) return null;
    var S = subjectOf(p, ctx), sv = serveOf(ctx, S), base = 'steps.' + sid + '.expect.', gD = D(base + 'gesture', sv); if (!gD) return null;
    var g = run(gD, S), names = { taps: 'index', picked: g.effect === 'own' ? 'values.shaded' : 'picked' }, expect = Object.assign({}, g);
    ['index', 'right', 'until', 'play', 'respond'].forEach(function (k) { var d = D(base + k, sv), v = d ? run(d, S, names) : undefined;
      if (!given(v)) return; if (k === 'play') v.trace = d.why; if (k === 'respond') v.forEach(function (a) { a.trace = d.why; }); expect[k] = v; });
    var n = Object.assign(this.need(p), { by: 'by:learner', answer: 'answer:on-model', asks: run(D(base + 'asks', sv), S) }), verb = run(D('steps.' + sid + '.verb', sv), S);
    if (verb) n.verb = verb;
    CC.routed(n);
    var wD = D('steps.' + sid + '.afterWrong.do', sv), wrong = (run(wD, S, names) || []).map(function (a) { a.trace = wD.why; return a; });
    /* the check's verdict leaves the picture before the child picks (the child's pick takes the only mark) */
    var tst = stepIn(sv, 'take', ctx), un = tst && (tst.acts || []).filter(function (a) { return a.id === 'unjudge'; })[0];
    var undo = un ? buildAct(un, 'take', S, sv, 'model').map(function (a) { delete a.trace; return a; }) : [];
    /* taps: 'any' (AI proposed, KIT.128, 4 Dec 2026): on a take by tapping things, every thing takes a tap and lets go on a second, so
       the child can tap any number of them (8, 12) and a wrong count gets its own reply. No tap is judged on its own: the page that
       plays the step judges the count the child has on (the Review Room's Check, wx/cc-player.js); a board left alone ends the step when
       the key's count of things is shaded (the step's own `accept` number, else one share, fn.groupSize) */
    if (sid === 'take' && p.taps === 'any' && S.fn.takeGesture === 'things') {
      var inp = (ctx.step || {}).input, k = inp && typeof inp.accept === 'number' ? inp.accept : sizes(p).per;
      /* whole groups are asked of the child only where the words ask for a group or a plate; "Tap the pots that get flowers",
         "Colour 1/3 of the hats" take any k of the things (Hithesh, 10 Dec 2026, G4 Q11: "Any 3 parts you pick, it is the right answer") */
      var until = { '==': [{ len: 'values.shaded' }, { lit: k }] }, sets = asksGroup((step && step.ask) || '') ? takeSetsOf(S, ctx, k) : [];
      /* AI proposed (KIT.128, 4 Dec 2026): once the groups are made on the picture, the things on are right only when they are whole groups,
         as many as the fraction takes (G4 Q128, Q620, Q779, Q833: taps split across groups were taken as one); the page's Check reads the
         same rule (wx/cc-player.js), so a right count of things from different groups gets its own reply */
      if (sets.length) until = { all: [until, { some: [{ lit: sets }, { same: ['values.shaded', '$'] }] }] };
      return { expect: { until: until }, afterWrong: [], do: undo };
    }
    return { expect: expect, afterWrong: wrong, do: undo };
  },
  /* the act's checks (the file's `checks`): the widget's facts and the question's key agree when the key names one of them (a number, a
     fraction or a letter in its words); none to check on a row of pictures. A disagreement is a finding: the question or the widget is wrong */
  agree: function (p, ctx) {
    var B = big(p || {});
    if (B && B.row) { var keyR = String((((ctx || {}).item) || {}).answer == null ? '' : ctx.item.answer).match(/\d+\s*\/\s*\d+|\d+/g) || [], pers = B.sets.map(function (s) { return s.per; });
      /* a row of sets: the key names each set's share (G4 Q828: 3, 6, 9, 10) */
      return [{ act: (m08(ctx) || {}).id || 'A05', agree: ['fn.answerFacts', 'q.answer'], values: [pers, ctx && ctx.item && ctx.item.answer], ok: keyR.length ? pers.every(function (x) { return keyR.indexOf(String(x)) >= 0; }) : null }]; }
    if (B) { var key = String((((ctx || {}).item) || {}).answer == null ? '' : ctx.item.answer).match(/\d+\s*\/\s*\d+|\d+/g) || [];
      return [{ act: (m08(ctx) || {}).id || 'A05', agree: ['fn.answerFacts', 'q.answer'], values: [[B.per], ctx && ctx.item && ctx.item.answer], ok: key.length ? key.indexOf(String(B.per)) >= 0 : null }]; }
    var S = subjectOf(p, ctx), sv = serveOf(ctx, S), tokens = function (v) { return String(v == null ? '' : v).match(/\d+\s*\/\s*\d+|\d+|\b[A-Z]\b/g) || []; };
    return (sv.checks || []).map(function (c) { var vs = c.agree.map(function (x) { return PR().value(x, S); }), facts = vs[0], key = tokens(vs[1]).map(function (x) { return x.replace(/\s+/g, ''); });
      var words = String(vs[1] == null ? '' : vs[1]).toLowerCase().match(/[a-z]+/g) || [];
      return { act: sv.act, agree: c.agree, values: vs, ok: !given(facts) ? null : [].concat(facts).some(function (x) { return key.indexOf(String(x)) >= 0 || words.indexOf(String(x).toLowerCase()) >= 0; }) }; });
  },
  /* what this widget asks of Content Canvas, found playing it (never coded here) */
  ccAsks: [
    'the app’s take on groups found in place: routes.json appIf binds verb:take to share then light (dealt groups), so a ringed take plays the ring then light {count} here, and a take on joined or printed groups plays shade {group} and move:rest here; wanted: verb:take with numbers.way (rows, cols, blocks, groups, joined, holders) routed to the act that takes the groups where they stand',
    'the blocks or groups a ring names: appIf binds ring args {way} from numbers.way only, so the widget adds the question’s blocks (ring_ways) to the args; wanted: numbers.rings bound to args.groups',
  ],
  cascade: function () { return []; },
  sequences: [
    { id: 'deal', delivers: 'M08 A04: a collection drawn loose: how 1 (dealt, none left), then the child takes one group on the picture (how 2) and it is counted (how 3)', label: 'Deal into equal groups, take one', sees: '12 cookies dealt into 3 equal groups; one group is a third.', params: { arrangement: 'loose', grouping: 'dealt out one at a time', how_many: 12, fraction: [1, 3], drawn_as: 'cookie' },
      steps: [{ stage: 'comprehend', ask: 'How many equal groups does 1/3 need? See the 12 cookies dealt, one at a time, none left.', moves: ['group'] },
              { stage: 'compute', ask: 'One group is 1/3. Tap the cookies of one group.', moves: [], turn: 'Tap the picture', right: ['take', 'count'] }] },
    { id: 'grid', delivers: 'M08 A05 on a printed grid: how 1 deals the grid’s things into the groups (a grid is not the groups), then how 2 and 3', label: 'Deal a grid into equal groups', sees: '12 cookies in 3 rows of 4, dealt into 4 equal groups; one is a quarter.', params: { arrangement: 'grid', how_many: 12, fraction: [1, 4], grid_rows: 3, grid_cols: 4, drawn_as: 'cookie' },
      steps: [{ stage: 'connect', ask: 'Make 4 equal groups.', moves: ['group'] },
              { stage: 'compute', ask: 'How many cookies in one group?', moves: [], turn: 'Type a number', right: ['take', 'count'] }] },
    { id: 'ring', delivers: 'M08 A05 on a printed box: how 1 by ringing the way that makes 3 equal groups (its columns, not its 4 rows), then how 2 and 3', label: 'Ring the columns: equal groups', sees: '12 laddoos in a box of 4 rows of 3, ringed by rows (4, not 3) then by columns: 3 equal groups.', params: { arrangement: 'grid', grouping: 'ringed by rows, columns or blocks', how_many: 12, fraction: [1, 3], grid_rows: 4, grid_cols: 3, ring_ways: ['rows', 'cols'], drawn_as: 'laddoo', container: 'box', lines_inside: 'rows' },
      steps: [{ stage: 'connect', ask: 'How many equal groups does 1/3 need? See the box’s columns ringed.', moves: ['group'] },
              { stage: 'compute', ask: 'How many laddoos in one group?', moves: [], turn: 'Type a number', right: ['take', 'count'] }] },
    { id: 'blocks', delivers: 'M08 A05 where the picture’s blocks are the groups: how 1 by ringing the blocks (nothing dealt), then how 2 and 3', label: 'A chocolate in two blocks', sees: 'Rani’s chocolate, 16 pieces in 4 rows of 4, ringed in two blocks of 8: half is one block.', params: { arrangement: 'grid', grouping: 'ringed by rows, columns or blocks', how_many: 16, fraction: [1, 2], grid_rows: 4, grid_cols: 4, ring_ways: [[0, 0, 1, 3], [2, 0, 3, 3]], drawn_as: 'barfi', container: 'box', lines_inside: 'both', printed_label: 'Rani’s chocolate' },
      steps: [{ stage: 'connect', ask: 'Make 2 equal groups.', moves: ['group'] },
              { stage: 'compute', ask: 'How many pieces are half?', moves: [], turn: 'Type a number', right: ['take', 'count'] }] },
    { id: 'check', delivers: 'M08 A06: a collection already set out in groups; the check shows they are not all equal, and the share is the packet that holds one equal group', label: 'Count each packet: are they equal?', sees: 'Four packets of toffees, 4, 1, 3 and 4: not equal groups; packet C holds one equal share.', params: { arrangement: 'side by side', grouping: 'printed groups', how_many: 12, fraction: [1, 4], holder_sizes: [4, 1, 3, 4], drawn_as: 'toffee', holder: 'packet', group_letters: ['A', 'B', 'C', 'D'] },
      steps: [{ stage: 'connect', ask: 'Count the toffees in each packet.', moves: ['check'] },
              { stage: 'compute', ask: 'Which packet holds 1/4 of the toffees?', moves: [], turn: 'MCQ', right: ['take', 'count'] }] },
    { id: 'join', delivers: 'M08 how 1 where the question prints dots: the line joined makes the equal groups, then how 2 and 3', label: 'Join the dots: two equal groups', sees: 'A row of 6 dots; the line joined between the third and fourth makes 2 equal groups of 3.', params: { arrangement: 'rows', grouping: 'joined dots', how_many: 6, fraction: [1, 2], row_lengths: [6], drawn_as: 'dot', join_dots: [[2, 0], [3, 0], [4, 0], [2, 1], [3, 1], [4, 1]], join_answer: [[1, 4]] },
      steps: [{ stage: 'connect', ask: 'Join two dots to make 2 equal groups.', moves: ['join'] },
              { stage: 'compute', ask: 'How many dots in half?', moves: [], turn: 'Type a number', right: ['take', 'count'] }] }
  ]
  ,
  sample: { widget_id: 'CBFDW09', params: { arrangement: 'loose', fraction: [1, 3], how_many: 12, drawn_as: 'cookie' }, text: [{ slot: 'label', text: '', id: 'result' }], tags: { item: 'sample-CBFDW09', name: 'Sample: a third of 12 cookies' },
    forms: { see: [
      { id: 'deal', by: 'by:app', stage: 'stage:connect', verb: 'verb:group', line: 'Share the 12 cookies into 3 equal groups.', do: [{ component: 'model', interaction: 'interaction:counting.share', args: {} }] },
      { id: 'take', by: 'by:app', stage: 'stage:compute', verb: 'verb:take', line: 'One group of the three is one third: 4 cookies.', do: [{ component: 'model', interaction: 'interaction:counting.light', args: { group: 0 } }] }] } }
});
})(typeof window !== 'undefined' ? window : globalThis);
