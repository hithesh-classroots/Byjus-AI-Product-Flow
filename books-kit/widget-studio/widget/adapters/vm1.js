/* VM-1 · One whole, cut into parts: the adapter. The only code that knows today's drawings for this widget.
   route: which family draws the call, from the shape alone (never a name the question sends):
     drawn -> MO-05 (the question's own outline) · loose -> MO-05 variant pieces · row -> MO-05 variant row ·
     sheet -> MO-09 (folded paper) · every other shape -> MO-10 (equal parts of one whole).
   values: the inputs as that drawing's values. id: a move as the drawing's own move id. check: cross-field rules. */
(function () {
'use strict';
function v(call, g) { return ((call.inputs || {})[g]) || {}; }
function val(call, M, k) { var x = Widget.valueOf(call, k); if (x !== undefined) return x; for (var i = 0; i < Widget.GROUPS.length; i++) { var g = M && M.inputs[Widget.GROUPS[i]]; if (g && g.fields && g.fields[k]) return g.fields[k].default; } return undefined; }
function moves(call) {   // every move the call plays, in its steps and its See it done cards
  var out = []; (call.steps || []).forEach(function (s) { (s.play || []).forEach(function (a) { out.push(a); }); });
  (call.see_it_done || []).forEach(function (c) { c.forEach(function (a) { out.push(a); }); }); return out;
}
function shapeOf(call) { return v(call, 'visual').shape || 'circle'; }
function pk(i) { return 'p' + i; }
function hue(c) { var h = Widget.hueOf ? Widget.hueOf(c) : null; return h ? h.hue : c; }   // a question's colour -> the kit hue it is drawn in (28 Nov 2026)
function tasks(call) { var o = {}; (call.steps || []).forEach(function (s) { if (s.task) o[s.task] = 1; }); return o; }

/* ---- a circle, bar or square with marked lines: drawn by MO-05 on an outline the widget makes ---- */
var SIMPLE = ['circle', 'bar', 'square'];
var FRAME = { circle: [200, 200], bar: [400, 100], square: [200, 200] };   // a bar keeps MO-10's long proportions (4 by 1)
function simpleOutline(s) {
  var W = FRAME[s][0], H = FRAME[s][1];
  return s === 'circle' ? 'M100 0 A100 100 0 1 1 100 200 A100 100 0 1 1 100 0 Z' : 'M0 0 H' + W + ' V' + H + ' H0 Z';
}
/* one marked line, in plain words, as [x1, y1, x2, y2] in the outline's frame, run a little past the shape so it crosses it */
function lineOf(L, s) {
  var W = FRAME[s][0], H = FRAME[s][1], e = 0.06, cx = W / 2, cy = H / 2;
  if (Array.isArray(L)) return [L[0] * W, L[1] * H, L[2] * W, L[3] * H];
  if (!L || typeof L !== 'object') return null;
  var at = L.at == null ? 0.5 : +L.at;
  if (L.kind === 'down') return [at * W, -e * H, at * W, (1 + e) * H];
  if (L.kind === 'across') return [-e * W, at * H, (1 + e) * W, at * H];
  if (L.kind === 'corner') return L.corner === 'tr-bl' ? [(1 + e) * W, -e * H, -e * W, (1 + e) * H] : [-e * W, -e * H, (1 + e) * W, (1 + e) * H];
  if (L.kind === 'centre') { var a = (+L.angle || 0) * Math.PI / 180, R = 0.6 * Math.hypot(W, H), dx = -Math.sin(a) * R, dy = Math.cos(a) * R; return [cx - dx, cy - dy, cx + dx, cy + dy]; }
  return null;
}
function marked(call) { var s = shapeOf(call); return (v(call, 'maths').marked_lines || []).map(function (L) { return lineOf(L, s); }); }
/* a circle, a rectangle and a square are the same turned half round: a straight cut makes halves exactly when it passes through the middle */
function halves(c, s) { var W = FRAME[s][0], H = FRAME[s][1], dx = c[2] - c[0], dy = c[3] - c[1], d = Math.abs(dy * (W / 2 - c[0]) - dx * (H / 2 - c[1])) / (Math.hypot(dx, dy) || 1); return d <= 0.01 * Math.min(W, H); }
/* the dots for draw_line: the two ends of every marked line on the outline (shared ends once); line k -> its pair */
function dotsOf(lines, s) {
  var W = FRAME[s][0], H = FRAME[s][1], dots = [], pairs = [];
  function clip(c) {   // where the line meets the outline
    var x1 = c[0], y1 = c[1], dx = c[2] - c[0], dy = c[3] - c[1], ts = [];
    if (s === 'circle') { var fx = x1 - 100, fy = y1 - 100, A = dx * dx + dy * dy, Bq = 2 * (fx * dx + fy * dy), Cq = fx * fx + fy * fy - 10000, D = Bq * Bq - 4 * A * Cq; if (D < 0) return null; ts = [(-Bq - Math.sqrt(D)) / (2 * A), (-Bq + Math.sqrt(D)) / (2 * A)]; }
    else { var lo = 0, hi = 1; [[-dx, x1], [dx, W - x1], [-dy, y1], [dy, H - y1]].forEach(function (pq) { var p = pq[0], q = pq[1]; if (p === 0) { if (q < 0) lo = 2; return; } var r = q / p; if (p < 0) lo = Math.max(lo, r); else hi = Math.min(hi, r); }); if (lo > hi) return null; ts = [lo, hi]; }
    return ts.map(function (t) { return [+(x1 + t * dx).toFixed(2), +(y1 + t * dy).toFixed(2)]; });
  }
  function dot(p) { for (var i = 0; i < dots.length; i++) if (Math.hypot(dots[i][0] - p[0], dots[i][1] - p[1]) < 1) return i; dots.push(p); return dots.length - 1; }
  lines.forEach(function (c) { var e = c && clip(c); pairs.push(e ? [dot(e[0]), dot(e[1])].sort(function (a, b) { return a - b; }) : null); });
  return { dots: dots, pairs: pairs };
}
/* dots on the edge, in plain words: on a circle n dots spaced evenly from the top; on a bar or square the corners, the corners and the
   middles of the sides, or every quarter of each side. Returned in the outline's frame, clockwise from the top (left). */
function edgeDots(spec, s) {
  var W = FRAME[s][0], H = FRAME[s][1], out = [];
  if (s === 'circle') { var n = Math.max(2, parseInt(spec, 10) || 8); for (var i = 0; i < n; i++) { var a = i * 2 * Math.PI / n; out.push([+(100 + 100 * Math.sin(a)).toFixed(2), +(100 - 100 * Math.cos(a)).toFixed(2)]); } return out; }
  var steps = spec === 'corners' ? 1 : spec === 'every quarter of each side' ? 4 : 2, perim = [[0, 0], [W, 0], [W, H], [0, H]];
  for (var k = 0; k < 4; k++) { var a0 = perim[k], b0 = perim[(k + 1) % 4]; for (var j = 0; j < steps; j++) out.push([+(a0[0] + (b0[0] - a0[0]) * j / steps).toFixed(2), +(a0[1] + (b0[1] - a0[1]) * j / steps).toFixed(2)]); }
  return out;
}
/* the joins that cut the shape into equal parts: one cut, any line through the middle (two dots opposite each other); two or three
   cuts, the sets that make equal parts: on a circle diameters spaced evenly, on a bar or square both middle lines or both corner-to-corner lines */
function rightJoins(D, s, k) {
  var W = FRAME[s][0], H = FRAME[s][1], opp = [];
  D.forEach(function (p, i) { D.forEach(function (q, j) { if (j > i && Math.abs(p[0] + q[0] - W) < 0.6 && Math.abs(p[1] + q[1] - H) < 0.6) opp.push([i, j]); }); });
  if (k <= 1) return opp;
  if (s === 'circle') { var n = D.length, half = n / 2, sets = []; if (n % 2 || half % k) return []; var stp = half / k;
    for (var st = 0; st < stp; st++) { var set = []; for (var j = 0; j < k; j++) { var a = st + j * stp; set.push([a, a + half]); } sets.push(set); } return sets; }
  if (k !== 2) return [];
  var find = function (p, q) { var i = D.findIndex(function (d) { return Math.abs(d[0] - p[0]) < 0.6 && Math.abs(d[1] - p[1]) < 0.6; }), j = D.findIndex(function (d) { return Math.abs(d[0] - q[0]) < 0.6 && Math.abs(d[1] - q[1]) < 0.6; }); return i >= 0 && j >= 0 ? [Math.min(i, j), Math.max(i, j)] : null; };
  var mids = [find([W / 2, 0], [W / 2, H]), find([0, H / 2], [W, H / 2])], diag = [find([0, 0], [W, H]), find([W, 0], [0, H])], out = [];
  if (mids[0] && mids[1]) out.push(mids); if (diag[0] && diag[1]) out.push(diag); return out;
}
function simple(call, M) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), lab = v(call, 'labels'), st = v(call, 'start'), s = shapeOf(call), T = tasks(call), out = {};
  var lines = marked(call), right = m.right_lines != null ? [].concat(m.right_lines) : lines.map(function (c, i) { return c && halves(c, s) ? i : -1; }).filter(function (i) { return i >= 0; });
  out.outline = simpleOutline(s); out.box = [0, 0, FRAME[s][0], FRAME[s][1]];
  if (Widget.valueOf(call, 'edge_dots') && !T.judge_cut) {   // dots spaced on the edge (shown as soon as they are set); the child joins dots to make the cuts
    var k0 = Math.max(1, Math.min(3, m.cuts_to_make || 1)); out.dots = edgeDots(Widget.valueOf(call, 'edge_dots'), s); out.join = true;
    if (k0 > 1) out.joins = k0;
    out.answer = m.right_pairs != null ? m.right_pairs : rightJoins(out.dots, s, k0);
    /* EXPERIMENT (guided ladder, local only, 1 Dec 2026): dots inside the shape (taps.inner_dots), after the edge dots, each a target of its own
       (a step names the ones that take a tap); the right joins stay the edge dots' */
    var inner = v(call, 'taps').inner_dots; if (Array.isArray(inner) && inner.length) { out.inner_from = out.dots.length; inner.forEach(function (q) { if (Array.isArray(q) && q.length === 2) out.dots.push([+q[0], +q[1]]); }); }   // hidden until a step shows them (show:inner)
  } else if (T.judge_cut || st.opens_as === 'cut') {   // the one marked line is the printed cut
    out.cuts = lines; out.given = true; out.halves = m.cut_makes_halves != null ? m.cut_makes_halves : !!(lines[0] && halves(lines[0], s));
  } else if (Widget.valueOf(call, 'edge_dots')) {   // dots spaced on the edge (shown as soon as they are set); the child joins dots to make the cuts
    var k = Math.max(1, Math.min(3, m.cuts_to_make || 1)); out.dots = edgeDots(Widget.valueOf(call, 'edge_dots'), s); out.join = true;
    if (k > 1) out.joins = k;
    out.answer = m.right_pairs != null ? m.right_pairs : rightJoins(out.dots, s, k);
  } else if (T.draw_line) {   // the lines' ends are the dots; the child joins two
    var D = dotsOf(lines, s); out.dots = D.dots; out.join = true;
    out.answer = m.right_pairs != null ? m.right_pairs : right.map(function (k) { return D.pairs[k]; }).filter(Boolean);
  } else {   // lines to pick from
    out.cuts = lines; out.answer = right.length === 1 ? right[0] : right;
    if (T.pick_line || val(call, M, 'choose') === 'lines') out.ask = true;
  }
  if (lab.line_names) out.labels = lab.line_names;
  if (v(call, 'taps').pick_one) out.one = true;
  if (vis.check_by && vis.check_by.length) { var n = (out.cuts || []).length; if (n && vis.check_by.length === n) out.checks = vis.check_by; else out.check = vis.check_by[0]; }
  if (T.tap_parts || v(call, 'taps').tappable === 'pieces') out.tap = 'parts';   // only when asked: parts that take a tap change how the drawing cuts
  if (moves(call).some(function (a) { return a.do === 'number'; })) out.number = 'parts';
  return out;
}
function isSimpleLines(call) { var s = shapeOf(call), m = v(call, 'maths'); return s === 'square' || (SIMPLE.indexOf(s) >= 0 && ((m.marked_lines || []).length > 0 || Widget.valueOf(call, 'edge_dots'))); }

/* coloured groups (the widget's input) as the drawing's owners: ids g1, g2 ..., the colour and the words each group carries */
function asOwners(I) {
  var m = I.maths || {}, gs = m.groups || [];
  return { owners: gs.map(function (g, i) { var o = { id: 'g' + (i + 1), parts: g.parts || [] }; if (g.count != null && !g.parts) o.count = g.count; if (g.words) o.label = g.words; return o; }),
           colours: gs.reduce(function (c, g, i) { if (g.colour) c['g' + (i + 1)] = hue(g.colour); return c; }, {}),   // the question's colour, in the kit hue the drawing paints (28 Nov 2026)
           shaded: (I.start || {}).coloured || [] };
}
/* MO-10: the template's own mapping, unchanged */
function mo10(call) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), lab = v(call, 'labels'), st = v(call, 'start'), out = {}, acts = {};
  moves(call).forEach(function (a) { acts[a.do] = 1; });
  if (vis.shape) out.whole = vis.shape;
  if (vis.sides != null) out.sides = vis.sides;
  if (vis.tiles) out.tiles = vis.tiles;
  if (vis.frame) out.box = vis.frame;
  if (m.denominator != null) out.parts = m.denominator;
  ['rows', 'cols', 'taken'].forEach(function (k) { if (m[k] != null) out[k] = m[k]; });
  if (m.cut_at) { out.at = m.cut_at; delete out.parts; }
  if (m.cut_angles) { out.angles = m.cut_angles; delete out.parts; }
  if (m.stages) { out.cuts = m.stages; delete out.parts; }
  var P = asOwners({ maths: m, start: st });
  if (P.owners.length) out.groups = P.owners.map(function (o) {
    var g = o.count != null ? { id: o.id, count: o.count } : { id: o.id, keys: o.parts.slice() }; if (o.label) g.label = o.label;   // a count: any that many parts (the child's taps decide)
    if (P.colours[o.id]) g.hue = P.colours[o.id];
    if (P.shaded.indexOf(o.id) >= 0) g.printed = true; return g; });
  out.material = vis.texture || 'plain';   /* the five drawing faults, #4 (cut-over, 1 Dec 2026): an unset texture draws plain, never MO-10's default pizza or chocolate */
  if (vis.part_words != null) out.labels = vis.part_words;
  if (vis.decor != null) out.decor = vis.decor;
  if (lab.rest_fraction === false) out.writeRest = false;
  if (st.opens_as && st.opens_as !== 'whole') out.given = st.opens_as;
  if (st.stages_cut != null) out.given = st.stages_cut;   // the first stages printed cut (28 Nov 2026)
  if (st.lifted != null) out.out = st.lifted;
  if (vis.gather_space) out.gather = true;   // room set aside to gather into, when the call asks (28 Nov 2026: no longer worked out from a gather move, G4 Q61, Q826)
  return out;
}

/* the parts to shade on a drawn shape: taken (how many: any that many; or which) and owners, as the drawing's shade groups */
var ROLES = ['teal', 'gold'];
function shadeOf(m, vis, st) {
  var out = [];
  if (typeof m.taken === 'number') { var ps = []; for (var i = 0; i < m.taken; i++) ps.push(pk(i)); out.push({ any: true, parts: ps }); }
  else if (Array.isArray(m.taken)) out.push({ parts: m.taken.map(pk) });
  var P = asOwners({ maths: m, start: st });
  P.owners.forEach(function (o) { var ps = o.parts || []; if (o.count != null) { ps = []; for (var q = 0; q < o.count; q++) ps.push(q); } var g = { name: o.id, parts: ps.map(pk) }, c = P.colours[o.id]; if (o.count != null) g.any = true;
    if (ROLES.indexOf(c) >= 0) g.role = c; if (P.shaded.indexOf(o.id) >= 0) g.given = true; out.push(g); });
  return out.length ? out : null;
}

/* MO-05 on the question's own outline */
function drawn(call, M) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), lab = v(call, 'labels'), st = v(call, 'start'), out = {}, all = moves(call);
  if (vis.outline != null) out.outline = vis.outline;
  if (vis.frame) out.box = vis.frame;
  if (vis.decor != null) out.decor = vis.decor;
  if (vis.part_words != null) out.partLabels = vis.part_words;
  if (vis.printed_lines) out.marks = vis.printed_lines;
  if (lab.line_names) out.labels = lab.line_names;
  if (m.fold_lines) out.folds = m.fold_lines;
  if (m.cut_lines) { out.cuts = m.cut_lines; out.given = true; if (val(call, M, 'opens_as') === 'whole') out.hidden = true; }
  else if (m.line_choices) out.cuts = m.line_choices;
  if (m.cut_makes_halves != null) out.halves = m.cut_makes_halves;
  if (m.right_lines != null) out.answer = m.right_lines;
  if (m.dots) { out.dots = m.dots; if (m.right_pairs != null) out.answer = m.right_pairs; if (m.lines_to_draw != null) out.joins = m.lines_to_draw; }
  var choose = val(call, M, 'choose'), T = tasks(call);   // a step's task says the same as choose, per step
  if (choose === 'lines' || (T.pick_line && m.line_choices)) out.ask = true;
  if (choose === 'dots' || (T.draw_line && m.dots)) out.join = true;
  if (v(call, 'taps').pick_one) out.one = true;
  if (!m.fold_lines && (val(call, M, 'tappable') === 'pieces' || T.tap_parts)) out.tap = 'parts';
  if (vis.check_by && vis.check_by.length) { var n = (out.cuts || []).length; if (n && vis.check_by.length === n) out.checks = vis.check_by; else out.check = vis.check_by[0]; }
  if (m.denominator != null) out.parts = m.denominator;
  if (m.stages) out.rounds = m.stages;
  if (m.lay_on) out.lays = m.lay_on;
  var sh = shadeOf(m, vis, st); if (sh) out.shade = sh;
  var nums = all.filter(function (a) { return a.do === 'number'; });   // the drawing counts parts (or printed cells) only when a step numbers them: the widget knows
  if (nums.length) out.number = nums.some(function (a) { return a.on === 'cells'; }) ? 'cells' : 'parts';
  return out;
}
function loose(call) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), out = {};
  if (vis.pieces) out.pieces = vis.pieces;
  if (vis.frame) out.box = vis.frame;
  if (m.lay_on) out.lays = m.lay_on;
  return out;
}
function row(call) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), out = {};
  if (vis.row_shapes) out.shapes = vis.row_shapes;
  if (vis.row_groups) out.groups = vis.row_groups;   /* titled runs (G40, 789.5-S2: the story's sheets apart from the options), drawn as MO-05's row groups */
  if (m.right_shapes) out.answer = m.right_shapes;
  if (m.lay_on) out.lays = m.lay_on;
  return out;
}
/* MO-09 folded paper: the coloured fraction at the start, then the folds */
function sheet(call) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), lab = v(call, 'labels'), st = v(call, 'start'), out = {};
  var top = Array.isArray(m.taken) ? m.taken.length : m.taken;
  out.start = [top, m.denominator];
  if (m.folds != null) out.folds = m.folds;
  if (st.folds_before) out.before = st.folds_before;
  if (lab.names_at_start != null) out.named = lab.names_at_start;
  if (lab.name_chain != null) out.chain = lab.name_chain;
  if (vis.fold_way) out.dir = vis.fold_way;
  if (vis.paper) out.sheet = vis.paper;
  return out;
}

/* MO-10 row: a row of wholes, each in widget words; groups g1, g2 ... across the row */
function rowOfWholes(call) {
  var m = v(call, 'maths'), vis = v(call, 'visual'), st = v(call, 'start'), out = {}, gi = 0;
  out.wholes = (m.row_wholes || []).map(function (w) {
    var o = {}; if (w.label) o.label = w.label; if (w.shape) o.whole = w.shape; if (w.sides != null) o.sides = w.sides; if (w.tiles) o.tiles = w.tiles;
    if (w.denominator != null) o.parts = w.denominator; ['rows', 'cols', 'taken'].forEach(function (k) { if (w[k] != null) o[k] = w[k]; });
    if (w.cut_at) { o.at = w.cut_at; delete o.parts; } if (w.cut_angles) { o.angles = w.cut_angles; delete o.parts; } if (w.stages) { o.cuts = w.stages; delete o.parts; }
    if (w.opens_as && w.opens_as !== 'whole') o.given = w.opens_as; if (w.tappable) o.tap = true;
    if (w.groups) o.groups = w.groups.map(function (g) { gi++; var x = g.count != null && !g.parts ? { id: 'g' + gi, count: g.count } : { id: 'g' + gi, keys: (g.parts || []).slice() }; if (g.colour) x.hue = hue(g.colour); if (g.words) x.label = g.words; return x; });
    return o; });
  if (m.row_per != null) out.per = m.row_per; if (m.row_ask_parts != null) out.ask = { parts: m.row_ask_parts };
  if (vis.texture) out.material = vis.texture; if (st.opens_as && st.opens_as !== 'whole') out.given = st.opens_as;
  if (vis.gather_space) out.wholes.forEach(function (w) { if (w.groups) w.gather = true; });   // when the call asks (28 Nov 2026), as on one whole
  return out;
}

var A1 = {};
Widget.register('VM-1', A1);
Object.assign(A1, {
  route: function (call) {
    var s = shapeOf(call), m = v(call, 'maths');
    if (s === 'sheet') return { model: 'MO-09' };
    if (s === 'loose') return { model: 'MO-05', variant: 'pieces' };
    if (s === 'row') return { model: 'MO-05', variant: 'row', cuts: true };
    if (s === 'row of wholes') return { model: 'MO-10', variant: 'row', cuts: true };
    if (s === 'drawn') return { model: 'MO-05', cuts: !(m.fold_lines && !m.cut_lines && !m.line_choices) };
    if (isSimpleLines(call)) return { model: 'MO-05', cuts: true, outline: s };   // a circle, bar or square cut along marked lines: MO-05 on an outline the widget makes
    return { model: 'MO-10', cuts: true };
  },
  values: function (call, route, M) {
    var s = shapeOf(call);
    if (s === 'sheet') return sheet(call);
    if (s === 'loose') return loose(call);
    if (s === 'row') return row(call);
    if (s === 'row of wholes') return rowOfWholes(call);
    if (s === 'drawn') return drawn(call, M);
    if (isSimpleLines(call)) return simple(call, M);
    return mo10(call);
  },
  id: function (a, route) {
    var on = a.on;
    if (route && route.model === 'MO-10' && a.do === 'cut' && /^r\d+$/.test(on || '')) on = on.slice(1);   // a stage is r1, r2 in the widget; MO-10 names it 1, 2
    if (route && route.model === 'MO-05') {
      if (a.do === 'take') return 'shade' + (on ? ':' + on : '');   // MO-05 calls lighting up the parts "shade"
      if (a.do === 'number') return 'number';                      // number:cells is set in the values (number: 'cells')
    }
    return a.do + (on ? ':' + on : '');
  },
  check: function (call, M) {
    var s = shapeOf(call), m = v(call, 'maths'), vis = v(call, 'visual'), st = v(call, 'start'), out = [], choose = val(call, M, 'choose');
    var bad = function (g, k, says) { out.push({ group: g, field: k, says: says }); };
    if (s === 'drawn') {
      if (vis.outline == null) bad('visual', 'outline', 'a drawn shape needs its outline');
      var kinds = ['cut_lines', 'line_choices', 'dots'].filter(function (k) { return m[k] != null; });
      if (kinds.length > 1) bad('maths', kinds[1], 'a drawn shape takes printed cuts, lines to choose from or dots to join: one of them');
      if (!kinds.length && !m.fold_lines) bad('maths', 'cut_lines', 'a drawn shape needs printed cuts, lines to choose from, dots to join or folds');
      if (m.line_choices && m.right_lines == null) bad('maths', 'right_lines', 'lines to choose from need the right lines');
      if (m.line_choices && m.right_lines != null) [].concat(m.right_lines).forEach(function (k) { if (!(k % 1 === 0 && k >= 0 && k < m.line_choices.length)) bad('maths', 'right_lines', 'line ' + k + ' is not one of the ' + m.line_choices.length + ' lines (counted from 0)'); });
      if (m.dots && m.right_pairs == null) bad('maths', 'right_pairs', 'dots to join need the right pairs');
      if (choose === 'lines' && !m.line_choices) bad('taps', 'choose', 'the child can pick a line only from lines to choose from');
      if (choose === 'dots' && !m.dots) bad('taps', 'choose', 'the child can join dots only when there are dots');
      if (m.stages && !m.cut_lines) bad('maths', 'stages', 'stages cut printed cuts in turn');
    }
    var T = tasks(call), known = (M && M.behaviour && M.behaviour.tasks) || {};
    (call.steps || []).forEach(function (st1) { if (st1.task && !known[st1.task]) bad('behaviour', 'task', 'step ' + st1.n + ': the widget has no task "' + st1.task + '" (' + Object.keys(known).join(', ') + ')'); });
    var lineTask = T.pick_line || T.draw_line || T.judge_cut, nl = (m.marked_lines || []).length;
    var rowLines = s === 'row' && (vis.row_shapes || []).some(function (sh) { return sh && Array.isArray(sh.lines) && sh.lines.length; });   // a row shape's own lines to pick (28 Nov 2026, G4 W03: MO-05:row lines, answer)
    if (lineTask && ['drawn'].concat(SIMPLE).indexOf(s) < 0 && !(rowLines && T.pick_line && !T.draw_line && !T.judge_cut)) bad('behaviour', 'task', 'picking, drawing or judging a cut needs a drawn shape, a circle, a bar or a square' + (s === 'row' ? ' (on a row, a line is picked from a shape\'s own lines: row_shapes[i].lines)' : ''));
    var dotsOnEdge = !!Widget.valueOf(call, 'edge_dots');
    if (s === 'square' && !nl && !dotsOnEdge) bad('maths', 'marked_lines', 'a square is cut along lines marked on it, or along dots the child joins: give marked lines or dots on the edge');
    if (SIMPLE.indexOf(s) >= 0 && lineTask && !nl && !dotsOnEdge) bad('maths', 'marked_lines', 'picking, drawing or judging a cut on a ' + s + ' needs lines marked on it' + (T.draw_line ? ', or dots on the edge' : ''));
    if (dotsOnEdge && m.right_pairs == null) { var kk = Math.max(1, Math.min(3, m.cuts_to_make || 1)), rj = rightJoins(edgeDots(Widget.valueOf(call, 'edge_dots'), s), s, kk);
      if (!rj.length) bad('maths', 'cuts_to_make', kk + ' cut' + (kk > 1 ? 's' : '') + ' cannot make equal parts with these dots' + (s === 'circle' ? ': on a circle the dots must allow ' + kk + ' lines through the middle spaced evenly (e.g. ' + (4 * kk) + ' dots)' : ': on a bar or square, 1 or 2 cuts, with the corners and middles') ); }
    if (nl) {
      var ls = marked(call);
      ls.forEach(function (c, i) { if (!c) bad('maths', 'marked_lines', 'line ' + i + ': kind must be down, across, corner or centre (or [x1, y1, x2, y2] as fractions)'); });
      if ((T.judge_cut || st.opens_as === 'cut') && nl !== 1) bad('maths', 'marked_lines', 'a printed cut to judge is exactly one marked line');
      if (T.judge_cut && T.pick_line) bad('behaviour', 'task', 'one picture cannot both print its cut (judge_cut) and offer lines to pick');
      if (m.right_lines != null) [].concat(m.right_lines).forEach(function (k) { if (!(k % 1 === 0 && k >= 0 && k < nl)) bad('maths', 'right_lines', 'line ' + k + ' is not one of the ' + nl + ' marked lines (counted from 0)'); });
      else if (!T.judge_cut && st.opens_as !== 'cut' && !ls.some(function (c) { return c && halves(c, s); })) bad('maths', 'right_lines', 'no marked line passes through the middle, so none makes halves: say which lines are right');
      if (nl > 6) bad('maths', 'marked_lines', 'at most 6 marked lines');
    }
    if (s === 'drawn') {
      if (T.pick_line && !m.line_choices) bad('behaviour', 'task', 'pick_line on a drawn shape needs lines to choose from');
      if (T.draw_line && !m.dots) bad('behaviour', 'task', 'draw_line on a drawn shape needs dots');
      if (T.judge_cut && !m.cut_lines) bad('behaviour', 'task', 'judge_cut on a drawn shape needs the printed cut');
    }
    if (s === 'loose' && (!vis.pieces || !m.lay_on)) bad('visual', 'pieces', 'loose pieces need the pieces and the parts laid one on another');
    if (s === 'row' && !vis.row_shapes) bad('visual', 'row_shapes', 'a row needs its shapes');
    if (s === 'row' && choose === 'lines' && !rowLines) bad('taps', 'choose', 'on a row the child can pick a line only from a shape\'s own lines (row_shapes[i].lines)');
    if (s === 'row') (vis.row_shapes || []).forEach(function (sh, i) { if (!sh || sh.lines == null) return; var nl5 = Array.isArray(sh.lines) ? sh.lines.length : 0;
      if (!nl5 || nl5 > 6) bad('visual', 'row_shapes', 'shape ' + (sh.label || i) + ': 1 to 6 lines to pick');
      if (sh.label == null || String(sh.label) === '') bad('visual', 'row_shapes', 'shape ' + i + ': lines to pick need the shape\'s letter (a tap picks <letter>.cut<k>)');
      if (sh.answer == null) bad('visual', 'row_shapes', 'shape ' + (sh.label || i) + ': lines to pick need the right ones (answer)');
      else [].concat(sh.answer).forEach(function (k) { if (!(k % 1 === 0 && k >= 0 && k < nl5)) bad('visual', 'row_shapes', 'shape ' + (sh.label || i) + ': line ' + k + ' is not one of its ' + nl5 + ' lines (counted from 0)'); }); });
    /* a field the drawing does not read is refused, never ignored (28 Nov 2026, G4 W308): on MO-10 a whole that opens shaded opens
       every group coloured, so `coloured` naming only some of them draws nothing; opening as cut colours just the ones it names */
    var gn = (m.groups || []).length, col = Array.isArray(st.coloured) ? st.coloured : [];
    if (st.opens_as === 'shaded' && col.length && gn && A1.route(call, M).model === 'MO-10') {
      var allG = []; for (var gi = 1; gi <= gn; gi++) allG.push('g' + gi);
      if (allG.some(function (g) { return col.indexOf(g) < 0; })) bad('start', 'coloured', 'opens as shaded colours every group (' + allG.join(', ') + ') as it opens, so coloured (' + col.join(', ') + ') is not read: to open only ' + col.join(', ') + ' coloured, open as cut with coloured ' + JSON.stringify(col));
    }
    if (s === 'sheet') {
      if (m.denominator == null || m.taken == null) bad('maths', 'denominator', 'a sheet needs its parts at the start (denominator) and how many are coloured (taken)');
      if (st.opens_as && st.opens_as !== 'shaded') bad('start', 'opens_as', 'a sheet opens in its parts with the taken ones coloured: opens as shaded');
    }
    return out;
  },
  /* tapTest(task, route, M): which pick keys the child may tap in a step with that task; null: everything (no task) */
  tapTest: function (task, route) {
    var mo10 = route && route.model === 'MO-10';
    if (!task) return null;
    if (task === 'watch' || task === 'judge_cut') return function () { return false; };
    if (task === 'tap_parts') return function (k) { k = String(k); return /^p\d+$/.test(k) || /\.p\d+$/.test(k) || /:\d+$/.test(k) || (mo10 && /^\d+$/.test(k)); };
    if (task === 'pick_line') return function (k) { return /^(.+\.)?cut\d+$/.test(String(k)); };
    if (task === 'draw_line') return function (k) { return /^d\d+(-d\d+)?$/.test(String(k)); };
    return null;
  }
});
})();

/* repair(call, M): after an input changes, put the inputs that depend on it back inside what the drawing can draw, and say
   what changed and why (the Build page shows it). Mutates call.inputs; returns [{field, from, to, why}]. */
(function () {
'use strict';
var A = Widget.adapter('VM-1'); if (!A) return;
A.repair = function (call, M) {
  var I = call.inputs = call.inputs || {}, m = I.maths = I.maths || {}, vis = I.visual = I.visual || {}, st = I.start || {}, out = [];
  var note = function (field, from, to, why) { out.push({ field: field, from: from, to: to, why: why }); };
  var shape = vis.shape || 'circle';
  var tasks = (call.steps || []).map(function (x) { return x.task; });
  var dotsSet = !!(call.inputs.taps && call.inputs.taps.edge_dots);
  if (['circle', 'bar', 'square'].indexOf(shape) >= 0 && (tasks.indexOf('pick_line') >= 0 || tasks.indexOf('draw_line') >= 0 || dotsSet) && st.opens_as && st.opens_as !== 'whole') {
    note('opens_as', st.opens_as, 'whole', dotsSet ? 'dots to join mean the child makes the cut: the shape opens uncut' : 'a step where the child picks or draws the cut needs the shape uncut, with the lines marked on it'); st.opens_as = 'whole'; call.inputs.start = st;
  }
  if (['circle', 'bar', 'square'].indexOf(shape) >= 0 && tasks.indexOf('judge_cut') >= 0 && Array.isArray(m.marked_lines) && m.marked_lines.length > 1) {
    note('marked_lines', m.marked_lines.length + ' lines', '1 line', 'a printed cut to judge is one line: the first is kept'); m.marked_lines = m.marked_lines.slice(0, 1);
  }
  if (shape === 'polygon') {
    if (vis.sides == null) { vis.sides = 6; note('sides', undefined, 6, 'a polygon needs its number of sides'); }
    var s = vis.sides, d = m.denominator;
    if (d !== s && d !== 2 * s) { m.denominator = s; note('denominator', d, s, 'a ' + s + '-sided polygon is cut into ' + s + ' or ' + (2 * s) + ' parts (from the centre to its corners, or to its corners and the middles of its sides)'); }
  }
  if (['circle', 'ring', 'bar'].indexOf(shape) >= 0 && m.denominator == null && !m.cut_at && !m.cut_angles && !m.stages) {
    var was = Widget.partCount({ rows: m.rows, cols: m.cols, tiles: vis.tiles }) || 4; m.denominator = Math.max(2, was);
    note('denominator', undefined, m.denominator, 'a ' + shape + ' needs its number of equal parts' + (was !== 4 ? ' (kept from before: ' + was + ')' : ''));
  }
  if (shape === 'tiles') {
    if (!vis.tiles) { vis.tiles = ['M0 0 L100 0 L50 50 Z', 'M100 0 L100 100 L50 50 Z', 'M100 100 L0 100 L50 50 Z', 'M0 100 L0 0 L50 50 Z']; vis.frame = [0, 0, 100, 100]; note('tiles', undefined, 'a square in 4 triangles', 'drawn tiles need their pieces; change them under Rare inputs'); }
    var I4 = call.inputs.start = call.inputs.start || {}; if (I4.opens_as !== 'cut' && I4.opens_as !== 'shaded') { note('opens_as', I4.opens_as || 'whole', 'cut', 'drawn tiles are printed, so they open already cut'); I4.opens_as = 'cut'; st = I4; }
  }
  var maxD = { circle: 12, ring: 12, bar: 20 }[shape];
  if (maxD && m.denominator > maxD) { note('denominator', m.denominator, maxD, 'a ' + shape + ' takes at most ' + maxD + ' parts'); m.denominator = maxD; }
  if (m.denominator != null && m.denominator < 2 && ['circle', 'ring', 'bar', 'polygon'].indexOf(shape) >= 0) { note('denominator', m.denominator, 2, 'a whole needs at least 2 parts'); m.denominator = 2; }
  if (shape === 'grid') {
    if (m.rows == null) { m.rows = 2; note('rows', undefined, 2, 'a grid needs rows'); }
    if (m.cols == null) { m.cols = 3; note('cols', undefined, 3, 'a grid needs columns'); }
    if (m.rows * m.cols > 20) { var c = Math.max(1, Math.floor(20 / m.rows)); note('cols', m.cols, c, 'a grid takes at most 20 cells'); m.cols = c; }
  }
  if (['circle', 'ring', 'bar', 'polygon', 'grid', 'tiles'].indexOf(shape) < 0) return out;   // drawn shapes, sheets, loose pieces: their own inputs decide the parts
  var n = Widget.partCount(m, shape); if (!n) return out;
  if (m.groups) {   // coloured groups keep only the parts the whole still has; an emptied group goes (the later ones move up: g3 becomes g2)
    var kept = [];
    m.groups.forEach(function (g, gi) { var id = 'g' + (gi + 1); if (g.count != null && !g.parts) { if (g.count > n) { note('groups', 'group ' + (gi + 1) + ' any ' + g.count, 'any ' + n, 'the whole now has ' + n + ' parts'); g = Object.assign({}, g, { count: n }); } kept.push(g); return; } var p = (g.parts || []).filter(function (x) { return x < n; });
      if (p.length < (g.parts || []).length) note('groups', 'group ' + (gi + 1) + ' ' + JSON.stringify(g.parts), p.length ? JSON.stringify(p) : 'removed', 'the whole now has ' + n + ' parts (0 to ' + (n - 1) + ')');
      if (p.length) kept.push(Object.assign({}, g, { parts: p })); else if (st.coloured) st.coloured = st.coloured.filter(function (x) { return x !== id; }); });
    if (kept.length) m.groups = kept; else delete m.groups;
  }
  if (Array.isArray(m.taken)) { var t = m.taken.filter(function (x) { return x < n; }); if (t.length < m.taken.length) { note('taken', JSON.stringify(m.taken), JSON.stringify(t), 'the whole now has ' + n + ' parts'); m.taken = t; } if (!m.taken.length) delete m.taken; }
  else if (typeof m.taken === 'number' && m.taken > n) { note('taken', m.taken, n, 'the whole now has ' + n + ' parts'); m.taken = n; }
  if (st.lifted != null && st.lifted >= n) { note('lifted', st.lifted, 'none', 'there is no part ' + st.lifted + ' now'); delete st.lifted; }
  if (Array.isArray(vis.part_words) && vis.part_words.length > n) { note('part_words', vis.part_words.length + ' words', n + ' words', 'one word per part'); vis.part_words = vis.part_words.slice(0, n); }
  return out;
};
})();
