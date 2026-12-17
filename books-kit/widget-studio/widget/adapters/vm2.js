/* VM-2 · Pieces and wholes compared (Books: "Bars and lengths"): the adapter. The only code that knows today's drawings for this widget.
   route: the widget's layout and what is set pick the drawing: wholes -> MO-07 (the plain pair) or MO-07 rows; chart -> MO-07 wall;
   repeat -> MO-08; match -> MO-08 candidates; fill -> MO-08 fill. values: the inputs as that drawing's values. id: a move as its move id. */
(function () {
'use strict';
function v(call, g) { return ((call.inputs || {})[g]) || {}; }
function allMoves(call) {
  var out = [];
  (call.steps || []).forEach(function (s) { (s.play || []).forEach(function (a) { out.push(a); }); });
  (call.see_it_done || []).forEach(function (c) { (c || []).forEach(function (a) { out.push(a); }); });
  return out;
}
var ASKS = { 'biggest': 'bigger', 'smallest': 'smaller', 'drawn fairly': 'fair', 'smaller than the one before': 'smaller_than_before',
  'bigger than the one before': 'bigger_than_before', 'same as the one before': 'same_as_before',
  'smaller than the one compared with': 'smaller_than_ref', 'bigger than the one compared with': 'bigger_than_ref' };
var TAP_ROWS = { 'pieces': 'pieces', 'shaded pieces': 'shaded', 'wholes': 'rows', 'sharers': 'sharers', 'laid piece': 'laid' };
var TAP_WALL = { 'pieces': 'pieces', 'wholes': 'rows', 'cards': 'cards' };
var PAIR_KEYS = { layout: 1, fractions: 1, opens_as: 1 };   // all the plain pair takes
var PAIR_MOVES = { open: 1, copy: 1, cut: 1, shade: 1, name: 1, compare: 1, write: 1, judge: 1 };   // open: the drawing's own opening (28 Nov 2026)
/* widget move -> the drawing's own move, per drawing (a move a drawing does not have keeps its name, and the drawing says it does not know it) */
var IDS = {
  'MO-07': { spotlight: 'light' }, 'MO-07:rows': { spotlight: 'light' }, 'MO-07:wall': { spotlight: 'light' },
  'MO-08': { repeat: 'lay', name_whole: 'whole' },
  'MO-08:candidates': { count_wholes: 'count' },
  'MO-08:fill': { fill: 'try', name_whole: 'whole' }
};

function isPlainPair(call) {
  var I = call.inputs || {}, ok = true;
  Object.keys(I).forEach(function (g) { Object.keys(I[g] || {}).forEach(function (k) { if (!PAIR_KEYS[k]) ok = false; }); });
  var m = v(call, 'maths'), st = v(call, 'start'), vis = v(call, 'visual');
  if (!ok || !Array.isArray(m.fractions) || m.fractions.length !== 2 || st.opens_as !== 'one whole' || (vis.shape && vis.shape !== 'bar')) return false;
  return allMoves(call).every(function (a) { return PAIR_MOVES[a.do] && !a.on; });
}

Widget.register('VM-2', {
  route: function (call) {
    var lay = v(call, 'visual').layout || 'wholes';
    if (lay === 'chart') return { model: 'MO-07', variant: 'wall', limits: 'MO-07:wall' };
    if (lay === 'repeat') return { model: 'MO-08' };
    if (lay === 'match') return { model: 'MO-08', variant: 'candidates', limits: 'MO-08' };
    if (lay === 'fill') return { model: 'MO-08', variant: 'fill', limits: 'MO-08' };
    if (isPlainPair(call)) return { model: 'MO-07' };
    return { model: 'MO-07', variant: 'rows', limits: 'MO-07:rows' };
  },
  values: function (call, route) {
    var m = v(call, 'maths'), vis = v(call, 'visual'), lab = v(call, 'labels'), st = v(call, 'start'), tp = v(call, 'taps'), out = {}, acts = {};
    allMoves(call).forEach(function (a) { acts[a.do] = 1; });
    var key = route.model + (route.variant ? ':' + route.variant : '');
    if (key === 'MO-07') { out.a = m.fractions[0]; out.b = m.fractions[1]; return out; }
    if (key === 'MO-07:rows') {
      var rows = (m.fractions || []).map(function (f) { return { f: f }; });
      var each = function (src, k) { Object.keys(src || {}).forEach(function (i) { if (rows[+i]) rows[+i][k] = src[i]; }); };
      each(Object.keys(vis.colours || {}).reduce(function (o, k) { var h = Widget.hueOf ? Widget.hueOf(vis.colours[k]) : null; o[k] = h ? h.hue : vis.colours[k]; return o; }, {}), 'hue');   // the question's colour, in the kit hue the drawing paints (28 Nov 2026)
      each(lab.share_words, 'who'); each(lab.whole_words, 'label'); each(m.sizes, 'size');
      allMoves(call).forEach(function (a) { if (a.do === 'label' && a.on != null && rows[+a.on]) rows[+a.on].label_in = true; });   /* G1: a whole a step labels (label:<i>) starts without its words */
      each(m.unequal_cuts, 'cuts'); each(m.plates, 'plates');   // plates (1 Dec 2026, local experiment): slots under a bar its pieces fill
      /* tokens: counts in the widget, letters for the drawing (the setup's letters when given, else A, B, C ... so a letter is the same token in every whole) */
      var AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', TW = lab.token_words || {};
      rows.forEach(function (r, i) { var ns = +((m.sharers || {})[i] || 0), na = +((m.not_sharing || {})[i] || 0), tw = TW[i] || [];
        if (ns) r.sharers = AB.slice(0, ns).split('').map(function (x, j) { return tw[j] || x; });
        if (na) r.apart = AB.split('').reverse().slice(0, na).map(function (x, j) { return tw[ns + j] || x; }); });   // the ones apart from Z back, so a new sharer's letter is never one that stood apart
      each(vis.textures, 'material'); each(vis.decor_each, 'decor');   // (28 Nov 2026: these two had slipped into the comment above, so a texture or decor per whole was never drawn)
      out.rows = rows;
      if (vis.shape) out.whole = vis.shape;
      if (vis.texture) out.material = vis.texture;
      if (vis.decor) out.decor = vis.decor;
      if (vis.show) out.show = vis.show;
      if (m.compared === 'each with the one before') out.chain = true;
      if (m.compared === 'in pairs') out.groups = (m.pairs || []).map(function (p) { return { label: p.name, rows: p.wholes }; });
      if (m.compared === 'each with one whole') out.ref = m.against || 0;
      if (m.asks_for) out.want = ASKS[m.asks_for];
      if (m.count_the) out.count = m.count_the;
      /* the drawing lays on bars only when a lay is given: the call asks for it (lay_shares, or a lay option set), never the moves
         (28 Nov 2026: a lay move alone wrote lay: {} where today's question sets none, G4 Q380, Q387) */
      var lay = {};
      if (vis.lay_way) lay.align = vis.lay_way;
      if (vis.laid_piece_stays) lay.stay = true;
      if (st.laid_at_start) lay.rest = st.laid_at_start === 'below' ? 'below' : true;
      if (m.laid_under != null) lay.on = m.laid_under;
      if (vis.lay_shares || Object.keys(lay).length) out.lay = lay;
      if (tp.tappable && tp.tappable !== 'none') out.tap = TAP_ROWS[tp.tappable] || tp.tappable;
      if (st.opens_as === 'one whole') out.build = true;
      else if (st.opens_as === 'cut' || st.opens_as === 'shaded') out.given = st.opens_as;
      if (lab.names_written) out.names = true;
      if (acts.join) out.join = true;   // newcomers wait off the picture only when a join move brings them in
      return out;
    }
    if (key === 'MO-07:wall') {
      if (m.chart_rows) out.rows = m.chart_rows;
      if (st.opens_as === 'cut') out.given = true; else if (st.opens_as === 'shaded') out.given = 'shaded';
      if (lab.piece_names) out.labels = true;
      if (m.shaded) out.shade = m.shaded;
      if (m.marked) out.under = m.marked;
      if (m.line_at != null) out.line_at = m.line_at;
      if (m.lays) out.lays = m.lays.map(function (l) { var x = {}; if (l.name != null) x.id = l.name; x.move = l.pieces; x.onto = l.onto; return x; });
      if (m.claims) out.cards = m.claims.map(function (c) { var o = Object.assign({}, c); if (o.words != null) { o.who = o.words; delete o.words; } return o; });
      if (lab.row_letters) out.letters = lab.row_letters;
      if (tp.tappable && tp.tappable !== 'none') out.tap = TAP_WALL[tp.tappable] || tp.tappable;
      if (tp.tap_rows) out.tap_rows = tp.tap_rows;
      return out;
    }
    if (key === 'MO-08') {
      if (m.piece) out.piece = m.piece;
      if (m.copies != null) out.copies = m.copies;
      if (m.piece_rows) out.rows = m.piece_rows;
      if (m.whole_ends != null) out.ends_right = m.whole_ends;
      if (vis.piece_look) out.look = vis.piece_look;
      if (vis.direction) out.dir = vis.direction;
      if (vis.whole_shown != null) out.whole_ref = vis.whole_shown;
      if (lab.landings) out.label = lab.landings;
      if (lab.caption) out.caption = lab.caption;
      if (lab.whole_name) out.whole_name = lab.whole_name;
      if (lab.dot_letters != null) out.end_labels = lab.dot_letters;
      if (st.copies_laid != null) out.laid = st.copies_laid;
      if (tp.end_dots) out.ends = tp.end_dots;
      if (tp.slider_max != null) out.slide_max = tp.slider_max;
      return out;
    }
    if (key === 'MO-08:candidates') {
      if (m.pieces) out.pieces = m.pieces;
      else { var pc = {}; if (vis.piece_shape) pc.outline = vis.piece_shape; if (m.piece) pc.says = m.piece; if (lab.piece_name != null) pc.label = lab.piece_name;
        if (lab.piece_says_of) pc.of = lab.piece_says_of; if (vis.piece_pivot) pc.pivot = vis.piece_pivot; if (vis.piece_decor) pc.decor = vis.piece_decor; out.piece = pc; }
      if (m.candidate_wholes) out.candidates = m.candidate_wholes;
      if (m.fit != null) out.fit = m.fit;
      if (m.asked_piece != null) out.ask = m.asked_piece;
      if (vis.grid != null) out.grid = vis.grid;
      return out;
    }
    /* MO-08 fill */
    if (vis.shape) out.whole = vis.shape;
    out.material = vis.texture || 'paper';   /* #4 (cut-over, 1 Dec 2026): an unset texture draws the plain surface, never MO-08's default pizza on a circle */
    if (m.tray) out.tray = m.tray;
    if (m.heaps) out.heaps = m.heaps;
    if (m.pieces_to_pick != null) out.want = m.pieces_to_pick;
    if (m.one_size != null) out.one_size = m.one_size;
    if (st.pieces_in_whole) out.laid = st.pieces_in_whole;
    if (lab.tray_names != null) out.names = lab.tray_names;
    return out;
  },
  id: function (a, route) {
    var key = route.model + (route.variant ? ':' + route.variant : ''), d = (IDS[key] || {})[a.do] || a.do;
    return d + (a.on ? ':' + a.on : '');
  },
  check: function (call) {   // what the lists cannot see: a move that belongs to another layout
    var lay = v(call, 'visual').layout || 'wholes', out = [];
    var FOR = { wholes: ['copy', 'cut', 'shade', 'name', 'label', 'number', 'focus', 'compare', 'lay', 'write', 'spotlight', 'join', 'judge'],
      chart: ['copy', 'cut', 'shade', 'number', 'line', 'lay', 'write', 'spotlight', 'judge'],
      repeat: ['repeat', 'name_whole', 'judge'], match: ['try', 'pair', 'count_wholes', 'judge'], fill: ['fill', 'name_whole', 'judge'] }[lay] || [];
    FOR = FOR.concat(['open']);   /* open: the drawing's own opening, in every layout (28 Nov 2026) */
    var seen = {};
    allMoves(call).forEach(function (a) { if (FOR.indexOf(a.do) < 0 && !seen[a.do]) { seen[a.do] = 1; out.push({ group: 'behaviour', field: a.do, says: 'the move "' + a.do + '" is not played in the ' + lay + ' layout' }); } });
    var m = v(call, 'maths');
    if (lay === 'wholes' && !Array.isArray(m.fractions)) out.push({ group: 'maths', field: 'fractions', says: 'the wholes layout needs the fractions compared' });
    return out;
  }
});
})();

/* One widget (Admin, 27 Nov 2026): VM-1's adapter is VM-2's layout "one whole". The call's layout picks it; a route already made
   says by its drawing (MO-10, MO-05, MO-09 are the one whole's). VM-1 stays registered without a list, so no page shows it. */
(function () {
  var A1 = Widget.adapter('VM-1'), A2 = Widget.adapter('VM-2'); if (!A1 || !A2) return;
  var ONE = ['MO-10', 'MO-05', 'MO-09'];
  var one = function (call) { return Widget.valueOf(call, 'layout') === 'one whole'; }, byRoute = function (r) { return !!r && ONE.indexOf(r.model) >= 0; };
  var M = {
    route: function (call, Mn) { return one(call) ? A1.route(call, Mn) : A2.route(call, Mn); },
    values: function (call, route, Mn) { return byRoute(route) ? A1.values(call, route, Mn) : A2.values(call, route, Mn); },
    id: function (a, route, Mn) { return byRoute(route) ? A1.id(a, route, Mn) : A2.id(a, route, Mn); },
    check: function (call, Mn) { var A = one(call) ? A1 : A2; return A.check ? A.check(call, Mn) : []; },
    tapTest: function (task, route, Mn) { var A = byRoute(route) ? A1 : A2; return A.tapTest ? A.tapTest(task, route, Mn) : null; },
    repair: function (call, Mn) { var A = one(call) ? A1 : A2; return A.repair ? A.repair(call, Mn) : []; },
    parts: { 'one whole': A1, 'other layouts': A2 }
  };
  Object.keys(A2).forEach(function (k) { if (!(k in M)) M[k] = A2[k]; });
  Widget.register('VM-2', M);
})();
