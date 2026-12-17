/* CBFDW10 · CC · Pieces against a whole (the package's "Pieces against a whole", replacing CBFDW05, CBFDW06). One piece and the whole it
   is measured against. Carries the 8 G4 questions on VM-2's MO-08 (3 Dec 2026). The widget is the integrator only: the router picks the
   component, its starting values, its layout and its interactions; the widget sets the question's values on it (rows, lays, dots, words),
   sequences the steps, and wires the child's taps (onModel). Each checking move lands right or wrong from the question's values, worked
   out by the move (WIDGET.7; endings): a tap by counting on the question's rows and pieces, a lay or a try by Content Canvas, which sees
   the shapes. It draws nothing, computes no geometry, copies no Content Canvas
   range or default, and writes no maths the question does not give: what only Content Canvas can do is a `cc:` requirement (ccAsks). */
(function (root) {
'use strict';
var CC = root.WidgetCC, NotYet = root.WidgetCCConvert.NotYet;
function flat(inp) { var o = {}; ['maths', 'visual', 'labels', 'start', 'taps'].forEach(function (g) { Object.assign(o, (inp || {})[g] || {}); }); return o; }
function ds(p) { return (p.chart_rows || [1, 2, 4]).map(Number).filter(function (d) { return d > 0; }); }
/* the piece's bottom number: the question's [1, d] or d */
/* end dots round a circle (CBFDW10 v18): each `at` a number of copies from 1 to 2 laps of the whole (the copies' ends: at d/n the whole) */
function roundDots(p, d) { var n = +(Array.isArray(p.piece) ? p.piece[0] : 1) || 1, lap = d / n, at = (p.end_dots || []).map(function (o) { return +o.at; });
  if (at.length > 6 || at.some(function (a) { return !(a >= 1 && a <= 2 * lap && a % 1 === 0); })) throw NotYet('end dots round a circle: 1 to 6 dots, each at a whole number of copies from 1 to ' + (2 * lap) + ' (two laps)');
  if (at.some(function (a, i) { return at.indexOf(a) !== i; })) throw NotYet('end dots round a circle: two dots at one place'); }
function den(x, dflt) { var d = Array.isArray(x) ? +x[1] : +x; return d > 0 ? d : dflt; }
/* a tray of one size: its bottom number and how many; null when its pieces differ */
function tray(p) {
  var t = (p.tray || []).map(Number);
  if (!t.length) return { d: den(p.piece, 4), n: +p.copies || den(p.piece, 4) };
  return t.every(function (x) { return x === t[0]; }) ? { d: t[0], n: t.length } : null;
}
/* a tray of mixed sizes as the question gives it, one entry per size in the order the sizes first come: [{d, count}] */
function sizes(p) { var o = []; (p.tray || []).map(Number).forEach(function (d) { var e = o.filter(function (x) { return x.d === d; })[0]; if (e) e.count++; else o.push({ d: d, count: 1 }); }); return o; }
function shadedOf(p, rows) {
  var out = [];
  (p.shaded || []).forEach(function (s) { out.push({ row: +s.row, from: +s.from || 0, n: +s.n || 1 }); });   // Content Canvas names a chart's pieces by row and place
  if (Array.isArray(p.marked) && p.marked.length >= 2) out.push({ row: +p.marked[0], from: +p.marked[1], n: +p.marked[2] || 1 });
  return out;
}
/* the piece the child measures against: the one the question marks (shaded, marked), else the one the step's lay lands on */
function target(p, A) {
  var m = shadedOf(p)[0]; if (m) return { row: m.row, from: m.from, n: m.n };
  return A ? { row: A.toRow, from: A.to, n: A.toN } : null;
}
/* the pieces of a row with d parts that lie exactly under the target piece (row t.row of the chart): their first place and how many;
   null when the row's pieces do not fit it exactly. Counting on the question's own numbers, no geometry: a piece of 1/dt is dr/dt of 1/dr */
function under(rows, t, r) {
  var dt = rows[t.row], dr = rows[r]; if (!(dt > 0 && dr > 0) || r === t.row || dr <= dt) return null;
  var a = t.from * dr, b = (t.from + t.n) * dr; if (a % dt || b % dt) return null;
  return { from: a / dt, n: (b - a) / dt };
}
/* a lay the question names: pieces [row, from, n] (or [row, n] from the edge) onto [toRow, to] */
function layArgs(L) {
  var pc = L.pieces || [], on = L.onto || [0, 0], three = pc.length >= 3;
  return { row: +pc[0], from: three ? +pc[1] : 0, n: three ? +pc[2] : +pc[1], toRow: +on[0], to: +on[1] || 0, toN: 1 };
}
/* the dotted line down the chart as it opens: where the question says (line_at; −1 none). Where it says nothing and the child compares
   smaller pieces against one marked piece, the line stands at that piece's far end before the child chooses (B026, 11 Dec 2026): it says
   where the marked piece ends, never which pieces end there. Not where the answer is a row tapped (the line would pick it out), nor with
   rows slid aside, nor with no marked piece (the end is then what is asked) */
function guideAt(p) {
  if (p.line_at != null && p.line_at !== '') return +p.line_at;
  var m = shadedOf(p, ds(p)).length === 1 && !p.tappable && !p.offset_rows ? shadedOf(p)[0] : null; if (!m) return null;
  var onIt = lays(p).some(function (L) { var on = L.onto || []; return +on[0] === m.row && (+on[1] || 0) === m.from; });
  return onIt ? (m.from + m.n) / ds(p)[m.row] : null;
}
/* the look the question gives the whole: its colours, and (chart, copies laid along) whether it is drawn dashed round its pieces */
function look(p, outlineDflt) {
  var o = {}; ['hue', 'fillHue', 'strokeHue'].forEach(function (k, i) { var v = p[['hue', 'fill_hue', 'stroke_hue'][i]]; if (v) o[k] = v; });
  if (outlineDflt != null) { var w = p.whole_outline; o.outline = w == null || w === '' ? outlineDflt : (w === true || w === 'on'); }
  return o;
}
/* each row its colour of the kit, top to bottom */
function hued(rows, p) {
  var h = p.row_hues || []; return rows.map(function (r, i) { var o = typeof r === 'number' ? { d: r } : Object.assign({}, r); if (h[i]) o.hue = h[i]; return o; });
}
function stay(args, p) { return p.laid_stay === 'yes' || p.laid_stay === true ? Object.assign({}, args, { stay: 'yes' }) : args; }
function first0(n) { var o = []; for (var i = 0; i < n; i++) o.push(i); return o; }
function lays(p) { var l = p.lays; if (typeof l === 'string') { try { l = JSON.parse(l); } catch (e) { l = []; } } return l || []; }
/* AI proposed (KIT.128, 4 Dec 2026): copies turned or turned over, as the question lays them on a whole (turned_copies). Content Canvas
   lays the faces out (its own validate, faceRow) and judges the copies laid (layCopies' verdict); this works out only where each copy's
   middle goes so that its box, once turned (turn, clockwise) or turned over (flip, about its upright middle line, as Content Canvas turns
   a laid piece), sits in the corner of the whole's box the question names, or (at, AI proposed 13 Dec 2026) at the place in it the
   question names */
function laidFaces(p) {
  var C = root.ContentCanvas; if (!C || !C.validate) throw NotYet('cc: Content Canvas is not loaded here, so the turned copies cannot be placed');
  return C.validate({ type: 'figure', variant: 'cut-shape', values: { outline: 'pieces', faces: F.triedFaces(p), faceRow: true } }).values.faces;
}
function middle(r) {   // a ring's middle (its centre of area)
  var A = 0, X = 0, Y = 0; for (var i = 0; i < r.length; i++) { var a = r[i], b = r[(i + 1) % r.length], k = a[0] * b[1] - b[0] * a[1]; A += k; X += (a[0] + b[0]) * k; Y += (a[1] + b[1]) * k; }
  return A ? [X / (3 * A), Y / (3 * A)] : r[0];
}
function boxOf(pts) { var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; }); return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; }
function layAt(a) { if (typeof a === 'string') { try { a = JSON.parse(a); } catch (e) { a = null; } }
  if (!Array.isArray(a) || a.length !== 2) return null; var x = +a[0], y = +a[1];
  if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) throw NotYet('turned_copies: a copy\u2019s at is [x, y], each from 0 to 1 of the whole\u2019s box');
  return [x, y]; }
function turnedCopies(p) { var t = p.turned_copies; if (typeof t === 'string') { try { t = JSON.parse(t); } catch (e) { t = null; } } return t && typeof t === 'object' ? t : {}; }
/* The widget's named functions, each cited by CBFDW10.derives.json (`fns`, `how.fn`, `fn.<name>`): pure, from the question's values
   (p, flattened) to what the widget sets. No drawing, no geometry Content Canvas owns. tools/cc_widgets.mjs refuses a file that cites
   a function not here, or a function here the file does not list. */
var F = {
  /* the need put to the router for the arrangement, in Content Canvas's vocabulary: every arrangement is the visual model "repeat a
     piece" (MO-08), whose verb is lay; only the question's own values go in */
  routingNeed: function (p) {
    var a = p.arrangement || 'the chart', n = { grade: p.grade || 4, band: p.band || 'band:middle', by: 'by:app', form: 'form:steps' };
    if (a === 'the chart') return Object.assign(n, { model: 'maths-model:length', idea: 'idea:equivalent-fractions', verb: 'verb:lay', asks: [p.tappable === 'wholes' || p.tappable === 'rows' ? 'asks:judge' : 'asks:compare'], gives: ['gives:chart-rows'], numbers: { denominators: ds(p) } });
    if (a === 'a piece laid along a whole') return Object.assign(n, { model: 'maths-model:length', idea: 'idea:unit-fraction', visual: 'visual-model:repeat-a-piece', verb: 'verb:lay', asks: ['asks:build-whole'], numbers: { numerator: 1, denominator: F.copiesForWhole(p) } });
    if (a === 'a whole to fill') { var t = tray(p);
      return Object.assign(n, { model: 'maths-model:part-whole', idea: 'idea:unit-fraction', visual: 'visual-model:repeat-a-piece.fill', asks: ['asks:build-whole'], gives: ['gives:pieces'],
        whole: p.shape === 'circle' ? 'circle' : 'strip',   // the whole's shape (its texture is a material, set on the component)
        numbers: t ? { numerator: t.n, denominator: t.d } : { tray: sizes(p).map(function (x) { return p.shape === 'circle' ? { d: x.d, count: x.count, shape: 'circle' } : x; }) } }); }
    return Object.assign(n, { model: 'maths-model:area', idea: 'idea:unit-fraction', visual: 'visual-model:repeat-a-piece.candidates', verb: 'verb:try', asks: ['asks:build-whole', 'asks:judge'], gives: ['gives:pieces', 'gives:several-pictures'], numbers: { numerator: 1, denominator: F.copiesForWhole(p) } });
  },
  /* how many copies of a unit piece make its whole: its bottom number */
  copiesForWhole: function (p) { return den(p.piece, 4); },
  /* the cut shape's faces: the piece, then each whole to try; and each face's name */
  triedFaces: function (p) { return [p.piece_shape].concat((p.candidate_wholes || []).map(function (w) { return w.outline; })); },
  /* AI proposed (KIT.128, 6 Dec 2026): the piece carries its name (piece_name) and its size, 1/n, as the act opens it (FRAME.17; G4 Q265
     "Q · 1/3", G4 Q5 and Q278 "1/2") */
  triedNames: function (p) { var pc = Array.isArray(p.piece) ? p.piece : [1, p.piece], says = (+pc[0] || 1) + '/' + den(p.piece, 4);
    return [p.piece_name ? String(p.piece_name) + ' \u00b7 ' + says : says].concat((p.candidate_wholes || []).map(function (w) { return w.label; })); },
  /* the faces that take the tap: every whole to try, never the piece (face 0) */
  triedWholes: function (p) { var o = []; for (var j = 1; j <= (p.candidate_wholes || []).length; j++) o.push(j); return o; },
  /* the face of the whole a move names: its place in the question's list, after the piece; 0 when there is none */
  wholeIndex: function (p, on) { return (p.candidate_wholes || []).map(function (w) { return w.label; }).indexOf(on) + 1; },
  /* the wholes the question lays turned copies on (turned_copies): their faces */
  turnedWholes: function (p) { var t = turnedCopies(p); return Object.keys(t).map(function (w) { return F.wholeIndex(p, w); }).filter(function (k) { return k > 0 && (t[(p.candidate_wholes || [])[k - 1].label] || []).length; }); },
  /* the copies laid on whole k as the question turns them: each {part 0, onto k, at [its middle], turn, flip}; null when it gives none */
  turnedLays: function (p, k) {
    var W = (p.candidate_wholes || [])[k - 1], list = W && turnedCopies(p)[W.label]; if (!Array.isArray(list) || !list.length) return null;
    var F0 = laidFaces(p), P = F0[0], c = middle(P), B = boxOf(F0[k]);
    return list.map(function (o) {
      var turn = +o.turn || 0, flip = o.flip === true || o.flip === 'yes', a = turn * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
      var pts = P.map(function (q) { var x = flip ? 2 * c[0] - q[0] : q[0], y = q[1], dx = x - c[0], dy = y - c[1]; return [c[0] + co * dx - si * dy, c[1] + si * dx + co * dy]; });
      var b = boxOf(pts), corner = String(o.corner || 'top-left'), right = /right/.test(corner), low = /bottom/.test(corner);
      var mx = right ? B[2] - b[2] : B[0] - b[0], my = low ? B[3] - b[3] : B[1] - b[1];
      /* AI proposed (KIT.128, Admin's ruling 13, 13 Dec 2026): `at` [x, y], each 0 to 1, puts the copy's box (once turned) with its
         top-left at that part of the whole's box, for a copy no corner holds (strips stacked, squares in a row, an L of squares);
         given, it wins over `corner` */
      var at = layAt(o.at);
      if (at) { mx = B[0] + at[0] * (B[2] - B[0]) - b[0]; my = B[1] + at[1] * (B[3] - B[1]) - b[1]; }
      return { part: 0, onto: k, at: [[+(c[0] + mx).toFixed(2), +(c[1] + my).toFixed(2)]], turn: turn, flip: flip };
    });
  },
  /* the faces of the wholes a step's own moves try the piece on (its play: try on <letter>), each once, in order; [] when it tries none (AI proposed, KIT.128) */
  triedNamed: function (p, play) { var o = []; (play || []).forEach(function (x) { var k = x && x.do === 'try' ? F.wholeIndex(p, x.on) : 0; if (k > 0 && o.indexOf(k) < 0) o.push(k); }); return o; },
  /* the lay a move names (or the first), as fraction.layOn takes it; null when the question names none */
  namedLay: function (p, on) { var L = lays(p).filter(function (x) { return on ? x.name === on : true; })[0]; return L ? layArgs(L) : null; },
  /* the piece the child measures against: the one the question marks, else the one the named lay lands on */
  markedPiece: function (p, A) { return target(p, A); },
  /* the rows whose pieces fit the marked piece exactly */
  fittingRows: function (p, T) { var rows = ds(p); return rows.map(function (d, r) { return under(rows, T, r) ? r : -1; }).filter(function (r) { return r >= 0; }); },
  /* the row the child taps pieces in: the question names it, else the named lay's row; -1 when neither */
  tapRow: function (p, A) { return (p.tap_rows || [])[0] != null ? +p.tap_rows[0] : A ? A.row : -1; },
  /* the rows that take the tap: every row but the marked piece's own (the piece compared against stays inert) */
  otherRows: function (p, T) { return ds(p).map(function (d, r) { return r; }).filter(function (r) { return r !== T.row; }); },
  /* the cells that take the tap: the pieces of the row the child taps in, and no other (the chart's cells count row by row) */
  tapCells: function (p, R) { var o = [], off = F.rowOffset(p, R); for (var k = 0; k < (ds(p)[R] || 0); k++) o.push(off + k); return o; },
  /* the chart's rows the question opens slid off to one side (offset_rows {"<d>": "right" | "left"}, by the row's bottom number), as
     { row: side }; drawn and laid into place by cc10-ai.js (AI proposed, KIT.128, 6 Dec 2026). A bottom number no single row has, or
     another side, is refused */
  offsetRows: function (p) {
    var o = p.offset_rows, out = {}; if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = null; } }
    if (!o || typeof o !== 'object' || Array.isArray(o)) return out;
    Object.keys(o).forEach(function (d) { var at = []; ds(p).forEach(function (x, i) { if (x === +d) at.push(i); });
      if (at.length !== 1) throw NotYet('offset_rows: no single row of pieces of 1/' + d + ' on the chart');
      if (o[d] !== 'right' && o[d] !== 'left') throw NotYet('offset_rows: a row slides off "right" or "left", not ' + o[d]);
      out[at[0]] = o[d]; });
    return out;
  },
  /* the chart's cells before row R (cells count row by row) */
  rowOffset: function (p, R) { return ds(p).slice(0, R).reduce(function (x, d) { return x + d; }, 0); },
  /* how many pieces of row R lie exactly under one piece the marked size; 0 when they do not fit */
  piecesPerPiece: function (p, T, R) { var U = under(ds(p), { row: T.row, from: 0, n: T.n }, R); return U ? U.n : 0; },
  /* the cells of row R that lie exactly under the marked piece itself (its place, not only its size); [] when they do not fit (AI proposed, KIT.128) */
  underCells: function (p, T, R) { var U = under(ds(p), T, R), o = []; if (!U) return o; for (var k = 0; k < U.n; k++) o.push(F.rowOffset(p, R) + U.from + k); return o; },
  /* the dot where the copies that make the whole end (a piece n/d: d/n copies): its place among the dots; -1 when no dot is there */
  /* the laid piece itself, on a piece laid along a whole: the chart's cells count row by row, the whole one cell, so the piece's first copy is cell 1 */
  laidPiece: function () { return 1; },
  /* AI proposed (KIT.128, 4 Dec 2026): the dot where the copies the question lays end (copies: G4 Q249, seven pieces of 1/8 end at the
     7th dot, not at the whole's end), else where the copies that make the whole end */
  endDot: function (p) { var pc = Array.isArray(p.piece) ? p.piece : [1, p.piece], whole = den(pc, 0) / (+pc[0] || 1), at = (p.end_dots || []).map(function (o) { return +o.at; });
    var c = +p.copies; return c > 0 && at.indexOf(c) >= 0 ? at.indexOf(c) : at.indexOf(whole); },
  /* in a tray of mixed sizes, the picked size's row (after the whole) and how many; null when the question picks none */
  pickedSize: function (p) { var S = sizes(p), k = S.map(function (x) { return x.d; }).indexOf(+p.pieces_to_pick); return k < 0 ? null : { row: k + 1, n: S[k].count }; },
  /* the picked pieces laid on the whole, to stay */
  layOnFill: function (p) { var k = F.pickedSize(p); return k ? { row: k.row, from: 0, n: k.n, toRow: 0, to: 0, toN: 1, stay: 'yes' } : null; }
};
CC.register('CBFDW10', {
  name: 'CC · Pieces against a whole', package: 'Pieces against a whole', replaces: ['CBFDW05', 'CBFDW06'],
  proves: 'A unit fraction is one piece whose copies, laid end to end, make the whole (or a bigger piece) exactly.',
  uses: ['variant:fraction.strip-stack', 'variant:fraction.circle', 'variant:fraction.bar', 'variant:figure.cut-shape'],
  maps: {
    'Piece’s shape': ['the variant'], 'Piece’s texture and dressing: what the piece is and what is drawn on it': ['not set: every piece in Content Canvas’s default look (no master list of materials; the user, 4 Dec 2026)'],
    'Cut pattern': ['the variant'], 'Arrangement': ['the variant', 'layout'], 'Denominators: rows of the chart': ['fraction.strip-stack rows[].d'],
    'How copies are counted': ['fraction.strip-stack labels'], 'Whole: wholes to try': ['figure.cut-shape faces, faceRow', 'figure.layCopies'], 'Shape of the whole': ['fraction.strip-stack rows[].shape', 'the variant'],
    'Texture and dressing: what the whole is and what is drawn on it': ['not set: the whole in Content Canvas’s default look (no master list of materials; the user, 4 Dec 2026)'], 'Squared paper': ['not drawn: figure.cut-shape has no squared paper; the copies laid show the fit'],
    'Unit fractions: pieces to compare': ['fraction.strip-stack rows[].pieces'], 'Dotted line down the chart': ['fraction.strip-stack line'],
    'Unit fraction 1/n: the piece': ['fraction.strip-stack shaded'], 'Numerator: copies laid': ['fraction.strip-stack rows[].count, laid'], 'Opens as': ['fraction.strip-stack uncut, shaded'],
    'What the child taps': ['the learner steps (learner): a row, a piece, a dot'], 'Dots along the row': ['fraction.strip-stack dots'], 'Pieces show their fraction': ['fraction.strip-stack labels'],
    'How copies go': ['fraction.strip-stack direction'], 'Unit fractions: loose pieces to try': ['fraction.strip-stack rows[].pieces', 'fraction.bar loose'],
    'The whole shown above': ['text slot', 'a second component'], 'Names of the wholes': ['text slot']
  },
  params: true,
  paramsFrom: function (inp) { return flat(inp); },
  /* the router's layout: S03 when the child answers by tapping the picture (the question's taps), S01 otherwise; a refused need keeps
     S01, since compose refuses it anyway */
  layout: function (p) {
    try { return this.routed(p || {}, p && this.taps(p) ? 'by:learner' : null).layout || 'layout:S01'; } catch (e) { return 'layout:S01'; }
  },
  /* the verbs of the package's moves that Content Canvas names otherwise (its vocabulary: verb:lay is "lay one piece on another, or
     copies end to end, to compare or fill", realised by fraction.repeat; verb:whole is "find or brace the whole") */
  /* the AI-proposed moves of cc10-ai.js (#1075, KIT.128) in Content Canvas's vocabulary too, so a step that plays one is a board step
     Content Canvas takes (Step by step refused verb:count_copies): count the copies, number under the marked piece, lay the tapped row,
     judge the whole the pieces make */
  verbs: { repeat: 'lay', fill: 'lay', name_whole: 'whole', count_copies: 'count', number_upto: 'number', lay_tapped: 'lay', judge_fill: 'judge' },
  ccAsks: [],
  fns: F,
  /* Content Canvas choices this widget does not offer, each with why */
  fixed: {
    'fraction.shadeable': 'driven by the widget: the pieces take a tap only in the step that asks for one (onModel sets it there)',
    'fraction.loose': 'a whole to fill always opens with its pieces loose on the tray: that is the arrangement, and assemble needs it',
    'fraction.whole': 'a whole to fill stands empty for its pieces; a whole that opens uncut and is cut is A whole in parts (CBFDW08)',
    'fraction.parted': 'the pieces glide into the whole and lie in place; parts set apart is A whole in parts (CBFDW08)',
    'fraction.bare': 'with loose pieces the whole stands dashed and empty until they are laid in, as Content Canvas draws it',
    'fraction.unshaded': 'with loose pieces the whole stands dashed and empty until they are laid in, as Content Canvas draws it',
    'fraction.fine': 'a fine strip is up to 100 parts too thin to tell apart; this widget’s pieces are 1/2 to 1/12, each seen',
    'fraction.joined': 'each whole past the first stays its own whole, so the pieces that make one whole are seen against it',
    'fraction.scored': 'score lines show where a learner will cut an uncut whole; nothing in this widget is cut (cutting a whole is A whole in parts, CBFDW08)',
    'fraction.shade.on': 'only the child plays shade (a tap on a piece), and Content Canvas applies the tap as it comes',
    'fraction.pickRows': 'not used: the child\u2019s tap on a row is a gesture step (learner), which arms the rows for that step only',
    'fraction.pickParts': 'not used: the child\u2019s tap on a piece is a gesture step (learner), which arms the pieces for that step only',
    'fraction.pickRow.on': 'not used: every row\u2019s ring waits hidden (rings) and the tapped one fades in (learner)',
    'fraction.pickPiece.on': 'not used: every piece\u2019s ring waits hidden (rings) and the tapped one fades in (learner)',
    'fraction.pickDot.on': 'not used: the dot the child taps is shaded in by move:shadePart (learner), and cleared when wrong',
    'figure.outline': 'always pieces: the piece and the wholes are the question\u2019s own outlines',
    'figure.faceRow': 'always on: Content Canvas lays out the piece and the wholes to try, one scale for all, in the question\u2019s order',
    'figure.shadeable': 'nothing is shaded on a whole tried: the child judges a whole by tapping it (learner)',
    'figure.foldBy': 'nothing folds in this widget (folding is A whole in parts, CBFDW08)',
    'figure.pickable': 'not used: the child\u2019s tap on a whole tried is a gesture step (learner), judged by the fit Content Canvas gives the whole (fitCopies, data-fit)',
    'figure.picked': 'not used: the child\u2019s tap on a whole tried is a gesture step (learner), judged by the fit Content Canvas gives the whole (fitCopies, data-fit)',
    'figure.pickParts': 'not used: the child\u2019s tap on a whole tried is a gesture step (learner), judged by the fit Content Canvas gives the whole (fitCopies, data-fit)',
    'figure.fillHue': 'set from the pieces\u2019 fill colour (fill_hue), the same choice as on the chart',
    'figure.strokeHue': 'set from the pieces\u2019 edge colour (stroke_hue), the same choice as on the chart',
    'figure.hue': 'the wholes tried keep the kit\u2019s surface; their colour is the fill and edge colours',
    'figure.material': 'plain: the question\u2019s wholes are outlines on paper, not a food or a card',
    'figure.layCopies.flip': 'the copies are laid as the piece lies, slid into place, unless the question lays them turned or turned over (turned_copies, AI proposed, KIT.128)'
  },
  /* the widget's own parameters, in the package's words (group: maths, look, words, start, touch); `cc` names the Content Canvas
     value set, read for its range and choices only */
  controls: [
    { key: 'chart_rows', group: 'maths', label: 'Denominators: rows of the chart (each row’s bottom number)', list: 'int', when: { arrangement: ['the chart'] } },
    { key: 'lays', group: 'maths', label: 'Copies laid on another row (each: pieces [row, first, how many] onto [row, piece], its letter)', say: 'e.g. [{"pieces":[3,0,2],"onto":[2,0],"name":"A"}]', when: { arrangement: ['the chart'] } },
    { key: 'piece', group: 'maths', label: 'Unit fraction 1/n: the piece (n, how many make the whole)', cc: 'fraction.denominator', when: { arrangement: ['a piece laid along a whole', 'a whole to fill'] } },
    { key: 'copies', group: 'maths', label: 'Numerator: copies of the piece laid', when: { arrangement: ['a piece laid along a whole', 'a whole to fill'] } },
    { key: 'turned_copies', group: 'maths', label: 'Copies turned or turned over on a whole (by its letter: each copy {turn, flip, corner, at})', say: 'e.g. {"A":[{},{"turn":180}]}', when: { arrangement: ['a piece tried on wholes'] } },   // AI proposed, KIT.128
    { key: 'tray', group: 'maths', label: 'Unit fractions: loose pieces to try (each one’s denominator)', list: 'int', when: { arrangement: ['a whole to fill'] } },
    { key: 'pieces_to_pick', group: 'maths', label: 'In a tray of mixed sizes: the bottom number of the pieces that make the whole', when: { arrangement: ['a whole to fill'] } },
    { key: 'arrangement', group: 'look', label: 'Arrangement: how it is laid out', values: ['the chart', 'a piece laid along a whole', 'a whole to fill', 'a piece tried on wholes'] },
    { key: 'shape', group: 'look', label: 'Shape of the whole', values: ['strip', 'circle'], when: { arrangement: ['a whole to fill', 'a piece laid along a whole'] } },
    { key: 'direction', group: 'look', label: 'Which way the pieces go', cc: 'fraction.direction', when: { arrangement: ['the chart', 'a piece laid along a whole'] } },
    { key: 'piece_names', group: 'words', label: 'Pieces show their fraction', values: ['on', 'off'], cc: 'fraction.labels', when: { arrangement: ['the chart'] } },
    { key: 'landings', group: 'words', label: 'How copies are counted', values: ['fraction', 'count'], cc: 'fraction.labels', when: { arrangement: ['a piece laid along a whole'] } },
    { key: 'whole_name', group: 'words', label: 'Names of the wholes: the whole’s name', when: { arrangement: ['a piece laid along a whole'] } },
    { key: 'caption', group: 'words', label: 'Words for the piece, beside its row', when: { arrangement: ['a piece laid along a whole'] } },
    { key: 'row_names', group: 'words', label: 'The words beside the rows', values: ['on', 'off'], when: { arrangement: ['a piece laid along a whole'] } },
    { key: 'show_count', group: 'words', label: 'The count beside the whole', values: ['on', 'off'], cc: 'fraction.count', when: { arrangement: ['a whole to fill'] } },
    { key: 'whole_outline', group: 'look', label: 'The whole drawn dashed round its pieces', values: ['on', 'off'], cc: 'fraction.outline', when: { arrangement: ['the chart', 'a piece laid along a whole'] } },
    { key: 'hue', group: 'look', label: 'Its colour', cc: 'fraction.hue', when: { arrangement: ['the chart', 'a piece laid along a whole'] } },
    { key: 'fill_hue', group: 'look', label: 'Colour the pieces are filled with', cc: 'fraction.fillHue' },
    { key: 'stroke_hue', group: 'look', label: 'Colour of the pieces’ edges', cc: 'fraction.strokeHue' },
    { key: 'row_hues', group: 'look', label: 'Each row’s colour, top to bottom (Content Canvas’s row hues; blank: none)', list: 'text', when: { arrangement: ['the chart', 'a piece laid along a whole'] } },
    { key: 'wholes_lay', group: 'look', label: 'Wholes past the first: one under another, or side by side', values: ['stack', 'row'], cc: 'fraction.lay', when: { arrangement: ['a whole to fill', 'a piece tried on wholes'], shape: ['strip'] } },   // tried on wholes: bands stacked from one left edge unless row (AI proposed, KIT.128)
    { key: 'piece_name', group: 'words', label: 'The piece\u2019s name, written on it with its size (a piece tried on wholes)', when: { arrangement: ['a piece tried on wholes'] } },   // AI proposed, KIT.128
    { key: 'laid_stay', group: 'look', label: 'Pieces laid on another row stay laid (yes: they stay through the later steps, AI proposed)', values: ['yes', 'no'], cc: 'fraction.layOn.stay', when: { arrangement: ['the chart'] } },
    { key: 'line_at', group: 'words', label: 'Dotted line down the chart, at how many wholes (−1: none)', cc: 'fraction.line', when: { arrangement: ['the chart'] } },
    { key: 'marked', group: 'start', label: 'The piece, shaded at the start (row, first piece, how many)', list: 'int', when: { arrangement: ['the chart'] } },
    { key: 'copies_laid', group: 'start', label: 'Copies already laid', when: { arrangement: ['a piece laid along a whole'] } }
  ],
  defaults: { arrangement: 'the chart', chart_rows: [1, 2, 4, 8], piece: 4, copies: 4, shape: 'strip', direction: 'right', landings: 'fraction', copies_laid: 1, piece_names: 'on', show_count: 'on', laid_stay: 'yes', wholes_lay: 'stack' },
  /* the question's need, in Content Canvas's vocabulary, for its router: every arrangement here is the visual model "repeat a piece"
     (MO-08), whose verb is lay. Only the question's own values go in: its pieces, its rows, its whole. */
  need: function (p) { return F.routingNeed(p); },
  /* whether the child answers on the picture: pieces or rows of the chart, a dot along the row, a whole tried */
  taps: function (p) { return !!(p.tappable || (p.end_dots || []).length || p.arrangement === 'a piece tried on wholes'); },
  /* where the child chooses on the chart, every row (or piece) has its ring drawn and waiting hidden (Content Canvas's hiddenParts), so a
     tap fades its ring in and a wrong choice fades out again by the same place (learner): composed from the component's own picked
     values and the general moves, with nothing kept by the widget between taps */
  rings: function (p, comp) {
    if (!this.taps(p)) return comp;
    var by; try { by = this.routed(p, 'by:learner').interaction; } catch (e) { return comp; }
    var e = this.learner.filter(function (x) { return x.router === by && x.ring; })[0]; if (!e) return comp;
    var all = ds(p).map(function (d, r) { return e.part === 'row' ? r : { row: r }; });   // every row, or every piece of every row
    comp[0].values[e.mark] = all; comp[0].hiddenParts = [{ part: e.ring }]; return comp;
  },
  /* the router's choice for this question when the app plays it (or the child, by: 'by:learner') */
  routed: function (p, by) { var n = this.need(p); if (by) n.by = by; return CC.routed(n); },
  compose: function (p) {
    var dir = p.direction && p.direction !== 'right' ? { direction: p.direction } : {}, a = p.arrangement || 'the chart';
    /* the router picks the component and its starting values (a refusal is the Content Canvas ask); the question's values go on top */
    var routed = this.routed(p), offer = routed.offer, base = Object.assign({}, routed.values), C = function (values) { return [{ id: 'model', slot: 'model', component: offer, values: values }]; };
    if (offer === 'variant:fraction.strip-stack') {
      if (a === 'the chart') {
        var sh = shadedOf(p, ds(p)), labels = p.piece_names === false || p.piece_names === 'off' ? 'none' : 'unit';
        var comp = C(Object.assign(base, look(p, false), { rows: hued(base.rows, p), labels: labels }, guideAt(p) != null ? { line: guideAt(p) } : {}, sh.length ? { shaded: sh } : {}, dir));
        return this.rings(p, comp);
      }
      if (a === 'a piece laid along a whole') {   // the router's rows are the whole and the piece's row; the question gives the copies, the dots, the words
        var d = den(p.piece, 4), c = +p.copies || d, dots = (p.end_dots || []).map(function (o) { return { row: 1, at: +o.at }; });
        var row = { d: d, count: Math.max.apply(0, [c].concat(dots.map(function (o) { return o.at; }))), laid: p.copies_laid == null ? 1 : +p.copies_laid };
        /* AI proposed (KIT.128, 4 Dec 2026): a round whole (shape circle, G4 Q865's quarter-circle) is a circle row, its piece a sector of
           it, as Content Canvas draws a chart's circle rows; dots stand only along a bar row */
        /* CBFDW10 v18 (AI proposed, KIT.128, 14 Dec 2026; BOOK-Q-35667-ch09-we128-1 to -3): Content Canvas stands dots on bar rows only, so
           on a round whole the end dots are the layer's (cc10-ai.js circleDots, the board's ai): Content Canvas is given none */
        var round = p.shape === 'circle'; if (round && dots.length) { roundDots(p, d); dots = []; row.count = c; }
        var rows = hued(round ? [{ d: 1, shape: 'circle' }, Object.assign(row, { shape: 'circle' })] : [{ d: 1 }, row], p);   // both rows in Content Canvas's default look, so the piece and the whole it makes match
        if (p.row_names !== 'off') { if (p.whole_name) rows[0].label = p.whole_name; if (p.caption) rows[1].label = p.caption; }
        /* AI proposed (KIT.128, 4 Dec 2026): copies counted (landings count) open with the piece named by its size, 1/n (G4 Q3, Q245: a
           lone "1" read as the whole); the count comes in as the copies are laid (repeat) */
        /* AI proposed (KIT.128, 14 Dec 2026; Admin on G4 Q920: "needs the numbers to be put on the pizza slices" and "the 6 slices should
           slide to the other pizza and show the gap"): on a round whole each piece is named by its size, 1/n, inside it (labels unit:
           Content Canvas names no landing on a circle row), and the whole stands uncut, so it carries no "1" of its own and the copies
           laid on it (repeat, below) show where they end and the gap they leave */
        if (round) return C(Object.assign(base, look(p, true), { rows: rows, labels: 'unit', uncut: [0] }, dir));
        return C(Object.assign(base, look(p, true), { rows: rows, labels: p.landings === 'count' ? 'unit' : 'landing' }, dots.length ? { dots: dots } : {}, dir));
      }
      if (a === 'a whole to fill')   // a tray of several sizes: the router's rows (the whole, then one row per size) as they are
        return C(Object.assign(base, look(Object.assign({}, p, { hue: '' })), { labels: 'unit' }));   // the whole in Content Canvas's default look
    }
    if ((offer === 'variant:fraction.circle' || offer === 'variant:fraction.bar') && a === 'a whole to fill') {
      var t = tray(p), all = []; for (var i = 0; i < t.n; i++) all.push(i);
      return C(Object.assign(base, look(Object.assign({}, p, { hue: '' })), { loose: true, numerator: t.n, denominator: t.d, shaded: all },
        p.show_count === 'off' || p.show_count === false ? { count: false } : {}, offer === 'variant:fraction.bar' && p.wholes_lay === 'row' ? { lay: 'row' } : {}));
    }
    if (offer === 'variant:figure.cut-shape' && a === 'a piece tried on wholes') {   // the piece, then the wholes to try, as the question draws them; Content Canvas lays them out (faceRow)
      var W = p.candidate_wholes || []; if (!p.piece_shape || !W.length) throw NotYet('the question gives no outlines for the piece and the wholes to try');
      return C(Object.assign(base, { outline: 'pieces', faces: F.triedFaces(p), faceRow: true, names: F.triedNames(p),
        fitCopies: [0, F.copiesForWhole(p)] },   // each whole carries the fit the piece's copies would make (data-fit), so the child's tap is judged on it
        p.fill_hue ? { fillHue: p.fill_hue } : {}, p.stroke_hue ? { strokeHue: p.stroke_hue } : {}));
    }
    throw NotYet('cc: the router chose ' + offer.replace('variant:', '') + ' for ' + a + ', which this widget sets no values on');
  },
  moves: [
    { k: 'open', l: 'Show the picture as the question opens it', t: 'the whole picture', n: 'nothing', lv: 'the picture as composed: nothing moves (the board brings it in)' },
    { k: 'lay', l: 'Lay one piece on another from the same edge', t: 'two rows of the chart', n: 'the chart, and the lay the question names', lv: 'the pieces laid on the run, Content Canvas’s verdict on them (cover, gap, more)' },
    { k: 'repeat', l: 'Lay the piece end to end, again and again', t: 'the piece', n: 'a piece laid along a whole', lv: 'copies end to end along the whole, each landing named' },
    { k: 'fill', l: 'Fill the whole with the right pieces', t: 'the loose pieces', n: 'a whole to fill', lv: 'one size: the pieces in place; several sizes: the right ones laid on the whole, Content Canvas’s verdict on them' },
    { k: 'name_whole', l: 'Name the whole', t: 'the words under the picture', n: 'the question’s words for the whole', lv: 'the question’s words for the whole; nothing when it gives none' },
    { k: 'write', l: 'Write what was found', t: 'the words under the picture', n: 'the question’s own words', lv: 'nothing of its own: the step’s line says it' },
    { k: 'try', l: 'Try the piece on a whole', t: 'the piece and a whole', n: 'a piece tried on wholes', lv: 'as many copies as the piece\u2019s bottom number laid on the whole by Content Canvas, ringed: fills, gap or over' },
    { k: 'judge', l: 'Mark the child’s taps right or wrong', t: 'the wholes tried', n: 'a piece tried on wholes', lv: 'on Step by step, the verdict ring of the whole named (on), else of every whole tried, shown after the step’s answer (AI proposed, KIT.128)' }
  ],
  /* each act carries the why of its interaction for this method and act, from CBFDW10.derives.json (the derivation on
     steps.<step>.acts.<act>.is of the act that is this interaction); tools/cc_widgets.mjs lifts it off before Content Canvas checks the board */
  act: function (m, ctx) {
    var self = this, out = this.play(m, ctx), v = this.serve(ctx); if (!v) return out;
    return out.map(function (x) {
      var why = null, w = x.slot ? self.derived(ctx, 'text.' + x.slot)[0] : null; if (w) why = w.why;   // words set on a slot: the derivation on text.<slot>
      v.steps.forEach(function (st) { (st.acts || []).forEach(function (a) { if (why || !x.interaction || a.is !== x.interaction) return;
        var d = (st.derives || []).filter(function (d) { return d.why && d.target.indexOf('steps.' + st.id + '.acts.' + a.id + '.') === 0; })[0]; if (d) why = d.why; }); });
      return why ? Object.assign({}, x, { trace: why }) : x;
    });
  },
  play: function (m, ctx) {
    var p = Object.assign({}, this.defaults, ctx.params), a = p.arrangement || 'the chart', M = function (i, args) { return { component: 'model', interaction: 'interaction:' + i, args: args || {} }; };
    var self = this, play = function () { return self.routed(p, 'by:app').interaction; };   // the app's interaction, as the router routes it
    var need = function (i) { var r = play(); if (r !== 'interaction:' + i) throw NotYet('cc: the router plays ' + (r || 'nothing') + ' for ' + a + ', not ' + i); };
    switch (m.do) {
      case 'open': return [];
      case 'lay': {   // the lay the question names, as Content Canvas's layOn takes it
        if (a !== 'the chart') throw NotYet('lay on ' + a);
        var named = F.namedLay(p, m.on);
        if (!named) throw NotYet(m.on ? 'no lay named ' + m.on : 'the question names no lay');
        need('fraction.layOn'); return [M('fraction.layOn', stay(named, p))];
      }
      case 'repeat': { if (a !== 'a piece laid along a whole') throw NotYet('repeat on ' + a);
        /* AI proposed (KIT.128, 14 Dec 2026; Admin on G4 Q920): on a round whole the copies are laid on the whole itself, not round the
           piece's own circle beside it: Content Canvas's layOn lifts a copy of each piece off the piece's row and lays them side by side
           on the whole, clockwise from its top, each named 1/n; its dashed radius marks where they end, so the gap left (or the whole
           filled) is seen on the whole the question names. They stay laid (stay) */
        if (p.shape === 'circle') return [M('fraction.layOn', { row: 1, from: 0, n: +p.copies || F.copiesForWhole(p), toRow: 0, to: 0, toN: 1, stay: 'yes' })];
        need('fraction.repeat');
        /* AI proposed (14 Dec 2026, G5 M06 A03 "Show 4/8 and 9/8"): `on` a number lays that many, for a question that lays two amounts of
           one piece in turn, each with its own dot; none given, the question's copies as before */
        var c = +m.on || +p.copies || F.copiesForWhole(p), rp = M('fraction.repeat', (p.end_dots || []).some(function (o) { return +o.at > c; }) ? { row: 1, upto: c } : { row: 1 });
        /* the copies counted as they land (the piece opened named 1/n), unless the question counts them itself later (count_copies,
           cc10-ai.js: the copies then land unnamed, STEP.26) */
        var cl = (ctx.call || {}), counted = [].concat.apply([], (cl.steps || []).map(function (x) { return (x.opens || []).concat(x.play || []); }).concat(cl.see_it_done || [])).some(function (x) { return x && x.do === 'count_copies'; });
        return p.landings === 'count' && !counted ? [{ component: 'model', update: { labels: 'count' } }, rp] : [rp]; }
      case 'fill': {
        if (a !== 'a whole to fill') throw NotYet('fill on ' + a);
        var r = play();
        if (r === 'interaction:fraction.assemble') return [M('fraction.assemble')];
        if (r === 'interaction:fraction.layOn') {   // the router's rows: the whole, then one row per size; the right size's row laid on the whole
          var f = F.layOnFill(p); if (!f) throw NotYet('the question names no pieces to pick (pieces_to_pick)');
          return [M('fraction.layOn', f)];
        }
        throw NotYet('cc: the router plays ' + (r || 'nothing') + ' for a whole to fill');
      }
      case 'name_whole': return p.whole_name ? [{ slot: 'label', text: String(p.whole_name) }] : [];
      // write (AI proposed, 4 Dec 2026): on the chart, the comparison the named lay makes written under the picture, as name_whole writes
      // its words: the laid pieces' fraction = the piece they land on (2/8 = 1/4). Elsewhere nothing of its own: the step's line says it
      case 'write': { var wl = a === 'the chart' && lays(p)[0]; if (!wl) return [];
        var wr = ds(p), wn = wl.pieces[2] || 1, wd = wr[wl.pieces[0]], od = wr[wl.onto[0]];
        return [{ slot: 'label', text: wn + '/' + wd + ' = ' + (+od === 1 ? '1' : '1/' + od) }]; }   // laid onto the whole (od 1): 3/3 = 1, not 1/1 (AI proposed, 14 Dec 2026)
      // the moves Design's build had no code for, composed from Content Canvas's own (AI proposed, 4 Dec 2026), on the chart
      case 'line': { if (a !== 'the chart') throw NotYet('line on ' + a); var ll = lays(p)[0], lr = ll ? ll.onto[0] : 1, lp = ll ? ll.onto[1] || 0 : 0;   // a dotted line down the chart at the end of the piece laid on
        return [{ component: 'model', move: 'move:endLine', part: 'cell', index: [F.rowOffset(p, lr) + lp], args: { axis: 'x' } }]; }
      // a row's pieces numbered 1, 2, 3 …, a note inside each (countBadge draws nothing on the chart's pieces; it numbers whole rows)
      case 'number': { if (a !== 'the chart') throw NotYet('number on ' + a); var nr = m.on != null ? +m.on : Math.min(2, ds(p).length - 1);
        return F.tapCells(p, nr).map(function (i, k) { return { component: 'model', move: 'move:note', part: 'cell', index: [i], args: { text: String(k + 1), role: 'label', place: 'inside' } }; }); }
      case 'shade': { if (a !== 'the chart') throw NotYet('shade on ' + a); var sr = m.on != null ? +m.on : 1;   // the share of a row shaded, piece by piece (fraction.shade)
        return [M('fraction.shade', { part: F.rowOffset(p, sr), on: 'on' })]; }
      case 'name': if (a !== 'the chart') throw NotYet('name on ' + a); return [{ component: 'model', update: { labels: 'unit' } }];   // every piece named with its unit fraction (a quiet update)
      case 'pair': { if (a !== 'the chart') throw NotYet('pair on ' + a); var pl = F.namedLay(p, m.on), pn = lays(p).filter(function (x) { return m.on ? x.name === m.on : true; })[0];   // the piece laid on its whole, the whole marked right and tagged with the pair's name
        if (!pl || !pn) throw NotYet('the question names no lay to pair'); var pto = F.rowOffset(p, pn.onto[0]) + (pn.onto[1] || 0);
        return [M('fraction.layOn', stay(pl, p)), { component: 'model', move: 'move:judge', part: 'cell', index: [pto], args: { state: 'correct', at: 'inside' } },
                { component: 'model', move: 'move:note', part: 'cell', index: [pto], args: { text: String(pn.name || 'P'), role: 'name', place: 'over' } }]; }
      case 'count_wholes': { if (a !== 'the chart') throw NotYet('count_wholes on ' + a); var cw = first0(ds(p).length);   // the wholes the piece fills exactly marked right, then numbered 1, 2, 3
        return cw.map(function (r) { return { component: 'model', move: 'move:judge', part: 'cell', index: [F.rowOffset(p, r) + ds(p)[r] - 1], args: { state: 'correct', at: 'inside' } }; })
          .concat([{ component: 'model', move: 'move:countBadge', part: 'row', index: cw, args: { side: 'auto' } }]); }
      case 'try': {   // copies of the piece laid on the whole the question names, placed by Content Canvas, which rings the whole with its verdict
        if (a !== 'a piece tried on wholes') throw NotYet('try on ' + a); need('figure.layCopies');
        var k = F.wholeIndex(p, m.on); if (k < 1) throw NotYet('no whole ' + m.on + ' to try');
        /* turned copies (AI proposed, KIT.128): each copy but the last laid as a copy (layPiece), the last by layCopies, so Content Canvas
           rings the whole once, with its verdict over every copy laid on it */
        var tl = F.turnedLays(p, k);
        if (tl) return tl.map(function (x, i) { return i < tl.length - 1 ? M('figure.layPiece', { part: 0, onto: k, at: x.at[0], turn: x.turn, flip: x.flip, copy: true }) : M('figure.layCopies', x); });
        return [M('figure.layCopies', { part: 0, onto: k, n: F.copiesForWhole(p) })];
      }
      /* AI proposed (KIT.128, 4 Dec 2026): on Step by step a whole tried shows its copies without their verdict ring until a step's judge
         plays it, after that step's answer (G4 Q278: the rings told steps 2 and 3 their answers, STEP.26); judge names a whole (on: its
         letter), else every whole tried so far. The tries layer at the end of this file keeps the rings hidden and plays this act */
      case 'judge': if (a === 'a piece tried on wholes') { var jk = m.on ? F.wholeIndex(p, m.on) : 0; if (m.on && jk < 1) throw NotYet('no whole ' + m.on + ' to judge'); return [{ ai: 'c10:verdict', on: jk || 'all' }]; }
        // judge played by the app on the chart (AI proposed): the pieces of the named lay marked right (move:judge), one other piece of their row wrong
        if (a !== 'the chart') throw NotYet('judge on ' + a);
        { var jl = lays(p)[0]; if (!jl) return []; var jo = F.rowOffset(p, jl.pieces[0]), jr = []; for (var q = 0; q < (jl.pieces[2] || 1); q++) jr.push(jo + (jl.pieces[1] || 0) + q);
          var jw = F.tapCells(p, jl.pieces[0]).filter(function (i) { return jr.indexOf(i) < 0; })[0];
          return jr.map(function (i) { return { component: 'model', move: 'move:judge', part: 'cell', index: [i], args: { state: 'correct', at: 'inside' } }; })
            .concat(jw != null ? [{ component: 'model', move: 'move:judge', part: 'cell', index: [jw], args: { state: 'wrong', at: 'inside' } }] : []); }
    }
    throw NotYet('move ' + m.do);
  },
  /* the child's steps on the picture, as Content Canvas's gesture steps with the component's own response off (effect none); what each
     is for, and how its right and wrong are worked out, is in CBFDW10.derives.json. `ring` is drawn from the component's picked values
     (`mark`) and waits hidden (rings); `router` is the learner interaction the router gives on the chart; `judge` marks the tapped part */
  learner: [
    { part: 'row', ring: 'row-picked', mark: 'rowsPicked', router: 'interaction:fraction.pickRow' },
    { part: 'cell', ring: 'piece-picked', mark: 'partsPicked', router: 'interaction:fraction.pickPiece' },
    { part: 'dot', router: null },
    { part: 'cell', judge: true, router: null }
  ],
  /* a step answered on the picture, played by today's interaction for its learner entry (above): the router's learner pick on the
     chart, the row's own dots along a piece laid along a whole; each tap right or wrong from the question's values (WIDGET.7, endings) */
  onModel: function (s, ctx) {
    var p = Object.assign({}, this.defaults, ctx.params), a = p.arrangement || 'the chart', self = this;
    var L = this.learner, tap = function (k, index, many, right, count, targets) {   // Content Canvas's gesture step: the trigger is a tap on a part, the effect is the widget's
      var e = L[k], M = function (o) { return Object.assign({ component: 'model' }, o); }, respond, wrong;
      if (e.judge) {  // the tapped whole is marked with its fit; a wrong mark stays until the next tap
        /* several to tap (AI proposed, KIT.128): the mark stays without its hold (Content Canvas's --cc-hold), so the next tap is taken
           at once and not dropped while the first mark swells */
        respond = [M({ move: 'move:judge', part: e.part, index: '{index}', args: Object.assign({ state: '{verdict}', at: 'inside' }, many ? { hold: 0 } : {}) })];
        wrong = [];   // a wrong mark stays until the child's next tap (KIT.64 v2), where Content Canvas's tap step takes it off (one verdict paint, 9 Dec 2026)
      } else if (e.ring) {   // the tapped part's ring, waiting hidden (rings), fades in; a wrong one fades out again
        respond = [M({ move: 'move:fadeIn', part: e.ring, index: '{index}' })];
        wrong = [M({ move: 'move:leave', part: e.ring, index: '{index}' })];
      } else {        // the dot is its own mark: it is shaded in when tapped, and a wrong one is cleared again
        respond = [M({ move: 'move:shadePart', part: e.part, index: '{index}', args: { on: true } })];
        wrong = [M({ move: 'move:shadePart', part: e.part, index: '{index}', args: { on: false } })];
      }
      var ex = { gesture: 'tap', part: e.part, effect: 'none', picks: many ? 'add' : 'one', respond: respond };
      if (index != null) ex.index = index; if (right) ex.right = right; if (targets) ex.targets = targets;   // only these parts of the name take the tap
      if (many) ex.until = right ? { '==': ['count', count] } : { every: [{ lit: index }, { includes: ['picked', '$'] }] };   // a wrong part is let go, so the picks are the right ones
      /* rung 2, the tutor's move after two wrong taps (Content Canvas c58c19e, 4 Dec 2026: validate refuses a step that can be answered
         wrong with none): where the right names its parts (index is, or is one of, a list), the step's own respond played on them, as
         the end dot's play does below. Not index: a step judged by its right keeps its right */
      var rp = index == null && right ? (right['=='] && right['=='][0] === 'index' && typeof right['=='][1] === 'number' ? [right['=='][1]]
        : right['in'] && right['in'][0] === 'index' && right['in'][1] && Array.isArray(right['in'][1].lit) ? right['in'][1].lit : null) : null;
      if (rp && rp.length) ex.play = JSON.parse(JSON.stringify(respond[0]), function (k, v) { return v === '{index}' ? (rp.length === 1 ? rp[0] : rp.slice()) : v === '{verdict}' ? 'correct' : v; });
      return { do: [], expect: ex, afterWrong: wrong };
    };
    if (a === 'the chart') {   // the child chooses rows or pieces, as the router gives a learner on the chart
      var by = this.routed(p, 'by:learner').interaction;
      var named = lays(p).filter(function (A) { return (s.play || []).some(function (x) { return x.do === 'lay' && (!x.on || x.on === A.name); }); }).map(layArgs);
      var T = F.markedPiece(p, named[0]); if (!T) return null;   // nothing marked and no lay: no piece to measure against
      if (by === 'interaction:fraction.pickRow') {   // right: every row whose pieces fit the target piece exactly
        var fit = F.fittingRows(p, T); if (!fit.length) return null;
        return tap(0, fit, true, null, null, F.otherRows(p, T));   // the marked row stays inert
      }
      if (by === 'interaction:fraction.pickPiece') {   // right: pieces of the row the child taps that lie together under one piece the target's size (STEP.23: any one, e.g. either half)
        var R = F.tapRow(p, named[0]), n = F.piecesPerPiece(p, T, R); if (!n) return null;
        var off = F.rowOffset(p, R), slot = function (x) { return { floor: { '/': [x, n] } }; };   // the chart's cells count row by row, so a pick's place is its index less the rows above
        /* AI proposed (KIT.128, 4 Dec 2026): a question that marks its piece (shaded, marked) asks for the pieces under that piece itself, so a
           tap is right only on one of them and a wrong one is judged, let go and replied to at once, not after the last tap; with no piece
           marked, any pieces that lie together under one piece the target's size (STEP.23) */
        var own = shadedOf(p)[0] ? F.underCells(p, T, R) : [];
        var t = own.length ? tap(1, null, true, { 'in': ['index', { lit: own }] }, own.length, F.tapCells(p, R))
          : tap(1, null, true, { all: [{ '==': ['data.r', R] }, { every: ['picked', { '==': [slot({ '-': ['$', off] }), slot('data.p')] }] }] }, n, F.tapCells(p, R));   // only the tap row's pieces take the tap
        if ((s.play || []).some(function (x) { return x.do === 'lay'; }))   // the step's lay is the child's own pieces, laid on the bigger piece they lie under (Content Canvas finds which)
          t.afterRight = [(function (x) { var w = self.derived(ctx, 'steps.s' + (s.n || 2) + '.acts.lay.args').filter(function (d) { return d.why; })[0]; return w ? Object.assign(x, { trace: w.why }) : x; })(
            { component: 'model', interaction: 'interaction:fraction.layOn', args: stay({ picks: '{picked}', toRow: T.row }, p) })];
        return t;
      }
      throw NotYet('cc: the router gives the child ' + (by || 'nothing') + ' on the chart, which this widget does not answer');
    }
    if (a === 'a piece laid along a whole' && (p.end_dots || []).length) {   // right: the dot where the copies that make the whole end (a piece n/d: d/n copies)
      var laid = (s.play || []).filter(function (x) { return x.do === 'repeat' && +x.on; })[0];   // a step that lays its own number of copies: the dot they end at
      var dot = laid ? p.end_dots.map(function (o) { return +o.at; }).indexOf(+laid.on) : F.endDot(p); if (dot < 0) return null;
      /* AI proposed (KIT.128, 4 Dec 2026): the right dot is a rule on the tap (right: index is the end dot), not the board's index, so a
         second wrong dot is never shown as the answer and taken (the board gives an index step's answer after two wrong taps); See it
         done shades the end dot itself (play) */
      var t2 = tap(2, null, false, { '==': ['index', dot] });
      t2.expect.play = { component: 'model', move: 'move:shadePart', part: 'dot', index: dot, args: { on: true } };
      return t2;
    }
    if (a === 'a piece laid along a whole') {   // no dots along the row: the child taps the piece the question gives, the only part that takes the tap
      /* AI proposed (KIT.128, 4 Dec 2026): a step answered on the picture with no dots was never taken (G4: "Tap the piece the question
         gives"); the laid piece is the one target, marked right when tapped */
      var lp = F.laidPiece(p);
      return tap(3, null, false, { '==': ['index', lp] }, null, [lp]);
    }
    /* AI proposed (KIT.128, 4 Dec 2026): a whole to fill takes the child's tap (STEP.49: every FW-2 question on it had no step on the picture):
       the child lays every piece of the size that fills it, one tap each (11 Dec 2026, the product owner; G4 Q39 step 2: one tap laid all
       five): each right piece is laid after the ones laid before it (Content Canvas's layOn, add: yes, which counts them), and the step
       waits for the last; a piece of another size gets the record's reply. The chart's cells count row by row: the whole is cell 0, then each size's pieces in the order the tray first
       gives them. The empty whole is not a piece (AI proposed, KIT.128, 6 Dec 2026; G4 Q39 step 2, "Tap one of Sumedha's pieces of 1/5
       in the tray": a tap on the dhokla was taken as right): it takes no tap at all (10 Dec 2026) */
    if (a === 'a whole to fill' && (s.play || []).some(function (x) { return x.do === 'fill'; })) {
      var S1 = sizes(p), pk = F.pickedSize(p), total = 1 + S1.reduce(function (t, x) { return t + x.count; }, 0), okc = [];
      if (!S1.length || tray(p)) return null;   // one size on a tray: Content Canvas's loose pieces glide in by assemble, which takes no tap here
      if (!pk) throw NotYet('the question names no pieces to pick (pieces_to_pick)');
      var at0 = 1 + S1.slice(0, pk.row - 1).reduce(function (t, x) { return t + x.count; }, 0); for (var c0 = 0; c0 < pk.n; c0++) okc.push(at0 + c0);
      // the pieces take the tap, never the empty whole (10 Dec 2026: "the hole is not tappable"), cell 0
      var one = tap(3, null, true, { 'in': ['index', { lit: okc }] }, pk.n, first0(total).slice(1));
      var lay = function (args) { return { component: 'model', interaction: 'interaction:fraction.layOn', args: Object.assign(args, { toRow: 0, stay: 'yes', add: 'yes' }) }; };
      var all = { row: pk.row, from: 0, n: pk.n, to: 0, toN: 1 };
      one.expect.respondRight = [lay({ picks: ['{index}'] })];
      one.expect.respondWrong = one.expect.respond; delete one.expect.respond;   // a piece of another size is marked, never laid
      one.expect.play = lay(Object.assign({}, all));
      one.play = false;
      one.afterRight = [lay(all)];   // lays nothing the child has laid; where the step is played for the child (a replay), it lays all of them
      return one;
    }
    if (a === 'a piece tried on wholes') {   // right: the whole the copies fill, as Content Canvas works it out from the shapes (data-fit); only the wholes take the tap
      var wholes = F.triedWholes(p); if (!wholes.length) return null;
      /* AI proposed (KIT.128, 4 Dec 2026): a step whose own moves try the piece on named wholes asks the child to tap those wholes (G4: "Tap
         whole B"), so the named ones are right whatever their fit, and the try plays after the tap; a step that tries none is judged by the
         fit Content Canvas gives each whole (data-fit) */
      var named = F.triedNamed(p, s.play), many = named.length > 1;
      var t3 = named.length ? tap(3, null, many, many ? { 'in': ['index', { lit: named }] } : { '==': ['index', named[0]] }, named.length, wholes)
        : tap(3, null, false, F.turnedWholes(p).length ? { any: [{ '==': ['data.fit', { lit: 'fills' }] }, { 'in': ['index', { lit: F.turnedWholes(p) }] }] } : { '==': ['data.fit', { lit: 'fills' }] }, null, wholes);   // a whole the question lays turned copies on is one they make   // after a wrong whole, the act tries the piece on it (A01: after_wrong try)
      /* AI proposed (KIT.128, 4 Dec 2026): a step that names its wholes (Tap whole B) tries none after a wrong tap: the reply names the
         whole to tap, and a whole tried in an earlier step keeps its own copies (turned_copies) and verdict (G4 Q278: A was redrawn red
         with copies laid as the piece lies) */
      if (!named.length) t3.afterWrong = t3.afterWrong.concat([{ component: 'model', interaction: 'interaction:figure.layCopies', args: { part: 0, onto: '{index}', n: F.copiesForWhole(p) } }]);
      return t3;
    }
    return null;
  },
  /* AI proposed (KIT.128, 4 Dec 2026): a tray of mixed sizes on a round whole is handed to the tray heap (the layer at the end of this
     file) as the board's `ai`: Content Canvas draws each size as its own circle row, so a size whose pieces make the whole stood already
     put together as a full circle, the answer (G4 Q39); none on any other board */
  aiLayer: function (p) { var q = Object.assign({}, this.defaults, p || {});
    if (q.arrangement === 'a piece tried on wholes') return { kind: 'cc10-tries' };   // the tries layer: verdict rings wait for judge on Step by step
    if (q.arrangement === 'a piece laid along a whole' && q.shape === 'circle' && (q.end_dots || []).length) { var dd = den(q.piece, 4); roundDots(q, dd);
      return { kind: 'cc10-along', circleDots: q.end_dots.map(function (o) { return { at: +o.at }; }), d: dd, n: +(Array.isArray(q.piece) ? q.piece[0] : 1) || 1 }; }   // v18
    return q.arrangement === 'a whole to fill' && q.shape === 'circle' && !tray(q) ? { kind: 'cc10-tray', order: [].concat(q.tray || []) } : null; },
  /* the derives file (CBFDW10.derives.json): what the widget reads and derives for each method and act, and why. tools/cc_widgets.mjs
     sets it on the def; every trace is generated from it */
  derives: null,
  serve: function (ctx) {
    var D = this.derives, m = (ctx && ctx.method) || '', a = (ctx && ctx.act) || '(none named)';
    return D ? D.serves.filter(function (x) { return x.method === m && x.act === a; })[0] || null : null;
  },
  /* the derivations of this method and act (and the widget's shared ones) whose target starts with t */
  derived: function (ctx, t) {
    var v = this.serve(ctx); if (!v) return [];
    var all = (this.derives.shared || []).concat(v.derives || [], [].concat.apply([], v.steps.map(function (x) { return x.derives || []; })));
    return all.filter(function (d) { return d.target.indexOf(t) === 0; });
  },
  /* a step's trace: the act step it delivers · each derivation for it with a why, its kind and why (a See it done card: see_cards) */
  trace: function (s, st, ctx) {
    var v = this.serve(ctx); if (!v) return null;
    if (s.see) { var c = this.derived(ctx, 'see.cards')[0]; return c ? 'see \u00b7 ' + st.id + ' \u00b7 see_cards: ' + c.why : null; }
    var x = v.steps.filter(function (y) { return y.id === st.id; })[0]; if (!x) return null;
    var ds = (x.derives || []).filter(function (d) { return d.why; });
    return x.act_step + (ds.length ? ' \u00b7 ' + ds.map(function (d) { return d.kind + ': ' + d.why; }).join('; ') : '');
  },
  cascade: function () { return []; },
  sequences: [
    { id: 'chart', label: 'Lay quarters on a half', trace: 'Equivalent fractions on the chart: the child chooses the quarters before the lay, so the fit confirms a prediction; strip-stack because the router routes chart rows there, a ring as the choosing tap (not shade), layOn as the proof.', sees: 'The chart: wholes, halves, quarters, eighths, the first half shaded; the child taps the two quarters under it, and they are laid on it.',
      params: { arrangement: 'the chart', chart_rows: [1, 2, 4, 8], marked: [1, 0, 1], lays: [{ pieces: [2, 0, 2], onto: [1, 0], name: 'A' }] },
      steps: [{ stage: 'comprehend', ask: 'Which pieces do we lay, and on which piece?', moves: ['open'], turn: 'MCQ' },
              { stage: 'compute', ask: 'Tap the one-fourths that fit under one half.', moves: [], turn: 'Tap the picture', right: ['lay'] },
              { stage: 'compute', ask: 'How many quarters make a half?', moves: [], turn: 'MCQ', right: ['write'] }] },
    { id: 'eighths', label: 'Lay eighths on a quarter', trace: 'The same method one row down (2/8 is 1/4): strip-stack and layOn, the router\u2019s choice for a lay on the chart.', sees: 'The chart to eighths; two eighths laid on the first quarter.', params: { arrangement: 'the chart', chart_rows: [1, 2, 4, 8], lays: [{ pieces: [3, 0, 2], onto: [2, 0], name: 'A' }] },
      steps: [{ stage: 'compute', ask: 'Lay the eighths on one quarter.', moves: ['lay', 'write'] }] },
    { id: 'repeat', label: 'Lay the ribbon to make the whole', trace: 'A unit fraction is a piece whose copies make the whole: the piece\u2019s row under the whole and repeat with counted landings, so the count is the number the child types.', sees: 'A ribbon one quarter of the whole, laid end to end and counted 1, 2, 3, 4; the whole named.',
      params: { arrangement: 'a piece laid along a whole', piece: 4, copies: 4, landings: 'count', whole_name: 'Ravi’s ribbon' },
      steps: [{ stage: 'comprehend', ask: 'Sandeep’s ribbon is one-fourth as long as Ravi’s.', moves: ['open'] },
              { stage: 'compute', ask: 'How many of Sandeep’s ribbon make Ravi’s?', moves: [], turn: 'Type a number', right: ['repeat', 'name_whole'] }] },
    { id: 'fill', label: 'Put the sixths into the whole', trace: 'n pieces of 1/n make one whole: a round whole, so the router gives a circle, and assemble glides the loose sixths into it.', sees: 'Six loose sixths of a paper circle put into the whole.', params: { arrangement: 'a whole to fill', tray: [6, 6, 6, 6, 6, 6], shape: 'circle', texture: 'paper' },
      steps: [{ stage: 'connect', ask: 'Put the pieces of 1/6 into the whole.', moves: ['fill', 'name_whole'] }] }
  ],
  /* a question written on the widget directly: two quarters laid on a half (the router routes it to the chart with layOn) */
  sample: { widget_id: 'CBFDW10', params: { arrangement: 'the chart', chart_rows: [1, 2, 4] }, text: [{ slot: 'label', text: '', id: 'result' }], tags: { item: 'sample-CBFDW10', name: 'Sample: two quarters on a half' },
    forms: { see: [
      { id: 'lay', by: 'by:app', stage: 'stage:connect', verb: 'verb:lay', line: 'Lay two quarters on one half.', do: [{ component: 'model', interaction: 'interaction:fraction.layOn', args: { row: 2, from: 0, n: 2, toRow: 1, to: 0, toN: 1 } }] },
      { id: 'say', by: 'by:app', stage: 'stage:compute', verb: 'verb:write', line: 'They cover it exactly: 2/4 is the same as 1/2.', do: [{ slot: 'label', text: '2/4 = 1/2' }] }] } }
});

/* ---- AI proposed (KIT.128, 4 Dec 2026), for Design to keep, change or move into Content Canvas: the tray. CBFDW10.json `needs`.
   A tray of mixed sizes on a round whole (a whole to fill, shape circle; G4 Q39): Content Canvas's chart draws each size as a circle row
   of its own, so the five pieces of 1/5 stood as a full circle, the answer before the child lays one. Here the tray's pieces stand in neat
   rows below the whole (10 Dec 2026, in place of the loose heap: "the pieces are all over the place"), sizes mixed in the question's own
   tray order, each the same way up, its name upright on it; and a piece the board lays on the whole with stay (fill: layOn, stay yes)
   leaves the tray. Nothing is drawn: Content Canvas's own pieces are moved by a style rule on their place (data-i) and the drawing's view
   is fitted to them, again after every redraw; the fade is Content Canvas's token (--cc-enter, --cc-ease-out). It wraps
   ContentCanvasBoard.validate and .render (the board's `ai` of kind cc10-tray, from def.aiLayer) and leaves every other board as it is. ---- */
(function () {
var B0 = root.ContentCanvasBoard;
if (!B0 || B0.__cc10ai) return;
root.CC10AI = { kind: 'cc10-tray' };
var W = {}; Object.keys(B0).forEach(function (k) { W[k] = B0[k]; });
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf('c10:') === 0; };
/* the spec Content Canvas sees (no c10 acts, no ai), the layer's figure, and its acts by step (played after the step) */
function strip(spec) {
  var s = JSON.parse(JSON.stringify(spec || {})), fig = s.ai && /^cc10-/.test(s.ai.kind || '') ? s.ai : null, acts = {};
  if (fig) delete s.ai;
  (s.steps || []).forEach(function (st) {
    var keep = function (l) { return (l || []).filter(function (a) { if (!mine(a)) return true; (acts[st.id] = acts[st.id] || []).push(a); return false; }); };
    if (st.do) { st.do = keep(st.do); if (!st.do.length) delete st.do; }
    if (st.afterRight && st.afterRight.do) { st.afterRight.do = keep(st.afterRight.do); if (!st.afterRight.do.length) delete st.afterRight.do; }
    if (st.expect && mine(st.expect.play)) delete st.expect.play;
  });
  return { spec: s, fig: fig, acts: acts };
}
/* the tries: on Step by step every whole's verdict ring (Content Canvas's fill-verdict) waits hidden until a judge act shows it */
function tries(host, spec) {
  var key = String(++seq), css = document.createElement('style'), T = { css: css, shown: [], all: false };
  host.setAttribute('data-cc10ai', key); css.setAttribute('data-cc10ai', key); document.head.appendChild(css);
  var hide = (spec.source || {}).form === 'steps';
  T.write = function () { if (!hide || T.all) { css.textContent = ''; return; }
    css.textContent = '[data-cc10ai="' + key + '"] [data-cc-part="fill-verdict"]' + T.shown.map(function (w) { return ':not([data-i="' + w + '"])'; }).join('') + '{visibility:hidden}'; };
  T.show = function (acts) { (acts || []).forEach(function (a) { if (a.ai !== 'c10:verdict') return; if (a.on === 'all') T.all = true; else if (T.shown.indexOf(+a.on) < 0) T.shown.push(+a.on); }); T.write(); };
  T.write();
  return T;
}
/* the pieces of each row, numbered across the chart row by row, as Content Canvas numbers them (a row counts `count`, else its pieces) */
function starts(rows) { var o = [], i = 0; (rows || []).forEach(function (r) { var x = typeof r === 'number' ? { d: r } : r || {}; o.push(i); i += x.count != null ? +x.count : Array.isArray(x.pieces) ? x.pieces.length : +x.d || 0; }); o.push(i); return o; }
function modelRows(spec) { var c = (spec.components || []).filter(function (x) { return x.id === 'model'; })[0]; return ((c || {}).values || {}).rows || []; }
/* the lays a step plays that keep the pieces laid on the whole (row 0): their pieces leave the tray */
function laidIn(spec, id) {
  var st = (spec.steps || []).filter(function (s) { return s.id === id; })[0]; if (!st) return [];
  var acts = (st.do || []).concat((st.afterRight || {}).do || [], st.expect && st.expect.play ? [st.expect.play] : []);
  return acts.filter(function (a) { return a && a.interaction === 'interaction:fraction.layOn' && a.args && a.args.stay === 'yes' && +a.args.row > 0; }).map(function (a) { return a.args; });
}
var seq = 0;
/* the sizes in the order the question's tray gives them (params.tray), as places among the chart's cells; else the chart's own order */
function inTrayOrder(rows, st, tray) {
  var next = {}, out = [];
  rows.forEach(function (r, k) { if (k) next[typeof r === 'number' ? r : (r || {}).d] = { at: st[k], end: st[k + 1] }; });
  (tray || []).forEach(function (d) { var n = next[d]; if (n && n.at < n.end) out.push(n.at++); });
  for (var i = st[1]; i < st[st.length - 1]; i++) if (out.indexOf(i) < 0) out.push(i);
  return out;
}
function heap(host, spec, order) {
  var rows = modelRows(spec), st = starts(rows), key = String(++seq), css = document.createElement('style'), H = { host: host, st: st, css: css, rules: [], gone: [], view: null };
  host.setAttribute('data-cc10ai', key); css.setAttribute('data-cc10ai', key); document.head.appendChild(css);
  var sel = function (part, i) { return '[data-cc10ai="' + key + '"] [data-cc-part="' + part + '"][data-i="' + i + '"]'; };
  var write = function () { var t = H.rules.concat(H.gone.map(function (i) { return sel('cell', i) + ',' + sel('label', i) + ',' + sel('piece-picked', i) + '{opacity:0;pointer-events:none;outline:none}'; })).join('\n'); if (css.textContent !== t) css.textContent = t; };   // its pick ring and its focus ring leave with it
  H.write = write;
  var fit = function () { var svg = host.querySelector('svg'); if (svg && H.view && svg.getAttribute('viewBox') !== H.view) svg.setAttribute('viewBox', H.view); };
  var place = function (tries) {
    var svg = host.querySelector('svg'), ids = inTrayOrder(rows, st, order);
    var q = function (part, i) { return svg && svg.querySelector('[data-cc-part="' + part + '"][data-i="' + i + '"]'); };
    var cells = ids.map(function (i) { return q('cell', i); }), whole = q('cell', 0);
    var drawn = whole && whole.getBBox().width > 0;   // a picture not yet laid out (See it done's card before its frame) measures 0
    if (!svg || !drawn || !ids.length || cells.some(function (c) { return !c; })) { if (tries > 0 && !H.off) setTimeout(function () { place(tries - 1); }, tries > 30 ? 20 : 100); return; }
    /* a board drawn while it is not shown measures 0 by 0 (See it done draws its card before it shows it; G4 Q39, 11 Dec 2026: the rows
       were worked out from nothing, so every piece left the view and only the names stayed): the rows wait until the whole has a size */
    var wb = whole.getBBox(), mid = wb.x + wb.width / 2, R = wb.width / 2;
    if (!wb.width) { if (!H.dead && (host.isConnected || tries > 0)) setTimeout(function () { place(Math.max(0, tries - 1)); }, 20); return; }
    /* each piece is a sector from its apex, the j-th of its row starting j parts round from the top: turned back so that its middle points
       up, its arc over its point */
    var P = cells.map(function (c, k) {
      var m = /^M\s*(-?[\d.]+)[ ,]+(-?[\d.]+)/.exec(c.getAttribute('d') || ''), i = ids[k], r = 1; while (r < rows.length - 1 && i >= st[r + 1]) r++;
      var d = typeof rows[r] === 'number' ? rows[r] : rows[r].d, half = Math.PI / d, bb = c.getBBox();
      return { i: i, ax: m ? +m[1] : bb.x, ay: m ? +m[2] : bb.y + bb.height, turn: -(i - st[r] + 0.5) * 360 / d, w: d < 2 ? 2 * R : 2 * R * Math.sin(Math.min(half, Math.PI / 2)) };
    });
    // room between the whole and the tray for the words written under the whole (a verdict with its fraction stacked, B242; G4 Q39)
    var head = 32, per = Math.ceil(P.length / Math.ceil(P.length / 5)), gap = 14, lines = [], widest = wb.width;
    for (var k = 0; k < P.length; k += per) lines.push(P.slice(k, k + per));
    H.rules = [];
    lines.forEach(function (line, n) {
      var w = line.reduce(function (t, x) { return t + x.w; }, 0) + gap * (line.length - 1), x = mid - w / 2, y = wb.y + wb.height + head + (n + 1) * (R + gap + 6);
      widest = Math.max(widest, w);
      line.forEach(function (pc) {
        var tx = +(x + pc.w / 2).toFixed(2), a = pc.turn * Math.PI / 180; x += pc.w + gap;
        H.rules.push(sel('cell', pc.i) + '{transform-box:view-box;transform-origin:0 0;transform:translate(' + tx + 'px,' + y.toFixed(2) + 'px) rotate(' + pc.turn.toFixed(2) + 'deg) translate(' + (-pc.ax) + 'px,' + (-pc.ay) + 'px);transition:opacity var(--cc-enter,340ms) var(--cc-ease-out,ease-out)}');
        var lab = q('label', pc.i);
        if (lab) { var lb = lab.getBBox(), cx = lb.x + lb.width / 2, cy = lb.y + lb.height / 2, lx = cx - pc.ax, ly = cy - pc.ay;
          H.rules.push(sel('label', pc.i) + '{scale:none!important;transform:translate(' + (tx + lx * Math.cos(a) - ly * Math.sin(a) - cx).toFixed(2) + 'px,' + (y + lx * Math.sin(a) + ly * Math.cos(a) - cy).toFixed(2) + 'px);transition:opacity var(--cc-enter,340ms) var(--cc-ease-out,ease-out)}'); }
      });
    });
    var bottom = wb.y + wb.height + head + lines.length * (R + gap + 6);
    H.view = [mid - widest / 2 - 8, wb.y - 8, widest + 16, bottom - wb.y + 16].map(function (v) { return +v.toFixed(1); }).join(' ');
    write(); fit();
  };
  if (typeof MutationObserver !== 'undefined') { H.fit = new MutationObserver(fit); H.fit.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox'] }); }
  /* shown later: placed before its first paint, so the pieces are never seen where the chart drew them (a whole's worth together) */
  if (typeof ResizeObserver !== 'undefined') { H.ro = new ResizeObserver(function () { if (!H.view && !H.dead) place(0); }); H.ro.observe(host); }
  place(200);
  return H;
}
/* the pieces a stayed lay took off the tray leave it */
function taken(H, lays) { var o = []; lays.forEach(function (a) { var from = H.st[+a.row] + (+a.from || 0); for (var k = 0; k < (+a.n || 1); k++) o.push(from + k); }); return o; }
function leave(H, lays) {
  taken(H, lays).forEach(function (i) { if (H.gone.indexOf(i) < 0) H.gone.push(i); });
  if (lays.length) H.write();
}
/* each tray piece a stayed lay takes leaves the tray as its copy sets off (AI proposed, KIT.128, 6 Dec 2026; G4 Q39: for about 3.5 s the
   five pieces of 1/5 stood in the tray while their copies glided into the dhokla, ten fifths on screen, close to the mistake the question
   checks). Content Canvas's layOn adds each piece's copy (lay-copy, data-i: the piece) just before it glides, one after another; the piece
   it copies fades out then (the tray's own opacity rule, --cc-enter), so one piece of each is ever seen */
function watch(H) {
  var svg = H.host.querySelector('svg'); if (!svg || typeof MutationObserver === 'undefined') return;
  H.mo = new MutationObserver(function (recs) {
    if (!H.want || !H.want.length) return; var hit = false;
    recs.forEach(function (r) { [].forEach.call(r.addedNodes || [], function (n) {
      if (!n || n.nodeType !== 1 || n.getAttribute('data-cc-part') !== 'lay-copy') return;
      var i = +n.getAttribute('data-i'); if (H.want.indexOf(i) >= 0 && H.gone.indexOf(i) < 0) { H.gone.push(i); hit = true; } }); });
    if (hit) H.write();
  });
  H.mo.observe(svg, { subtree: true, childList: true });
}
W.validate = function (spec, cat) { return B0.validate.call(B0, strip(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = strip(spec), pl = B0.render.call(B0, el, sp.spec, cat, opts);
  if (!pl || pl.ok === false || !sp.fig || typeof document === 'undefined' || !/^cc10-(tries|tray)$/.test(sp.fig.kind)) return pl;   // cc10-along: cc10-ai.js's own
  var host = ((pl.handles || {}).__host || {}).model || el.querySelector('[data-instance="model"]'); if (!host) return pl;
  var play0 = pl.play, destroy0 = pl.destroy, H;
  if (sp.fig.kind === 'cc10-tries') { H = tries(host, sp.spec); pl.play = function (id, o) { return play0.call(pl, id, o).then(function (x) { H.show(sp.acts[id]); return x; }); }; }
  else { H = heap(host, sp.spec, sp.fig.order); watch(H);
    pl.play = function (id, o) { var L = laidIn(sp.spec, id); H.want = taken(H, L); return play0.call(pl, id, o).then(function (x) { H.want = null; leave(H, L); return x; }); }; }
  pl.destroy = function () { H.off = true; try { H.dead = true; if (H.ro) H.ro.disconnect(); if (H.mo) H.mo.disconnect(); if (H.fit) H.fit.disconnect(); H.css.remove(); host.removeAttribute('data-cc10ai'); } catch (e) { } return destroy0 ? destroy0.apply(pl, arguments) : undefined; };
  return pl;
};
W.__cc10ai = true;
['__cc08ai', '__cc09ai'].forEach(function (k) { if (B0[k]) W[k] = true; });
root.ContentCanvasBoard = W;
})();
})(typeof window !== 'undefined' ? window : globalThis);
