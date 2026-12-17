/* VM-5 · A set of things: the adapter. The only code that knows today's drawing for this widget (MO-06, Collection in equal groups).
   route: MO-06 draws every call (it has no variants; it picks scattered, arranged, printed or a row of pictures from the values).
   values: the inputs as MO-06's values; a lettered picture is read by the same function as the figure.
   id: a move as MO-06's own id (write is MO-06's write since 28 Nov 2026, G4 Q296; before, it played nothing). */
(function () {
'use strict';
function v(call, g) { return ((call.inputs || {})[g]) || {}; }
/* one collection, flat in the widget's words -> MO-06's values */
function coll(f) {
  var o = {};
  if (f.how_many != null) o.things = f.how_many;
  if (Array.isArray(f.fraction)) { o.groups = f.fraction[1]; o.take = f.fraction[0]; }
  if (f.set_out === 'rows' && f.row_lengths) o.layout = { rows: f.row_lengths.slice() };
  if (f.set_out === 'grid' && f.grid_rows != null && f.grid_cols != null) o.layout = { grid: [f.grid_rows, f.grid_cols] };
  if (f.holder_sizes) o.given = f.holder_sizes;
  if (f.holder_blocks) o.given = f.holder_blocks;
  if (f.join_dots) { o.dots = f.join_dots; o.join = true; }   // dots on the gaps the child joins (28 Nov 2026, G4 Q834)
  if (f.join_answer) o.answer = f.join_answer;
  [['thing', 'noun'], ['drawn_as', 'icon'], ['container', 'container'], ['lines_inside', 'parted'], ['holder', 'holder'], ['ring_ways', 'ring'],
   ['group_letters', 'labels'], ['already_shaded', 'shaded'], ['half_shaded', 'half'], ['already_ringed', 'ringed']].forEach(function (p) { if (f[p[0]] != null) o[p[1]] = f[p[0]]; });
  return o;
}
function flat(call) { var o = {}; Widget.GROUPS.forEach(function (g) { var x = v(call, g); for (var k in x) o[k] = x[k]; }); return o; }
var TARGETED = { group: 1, take: 1, count: 1 };
Widget.register('VM-5', {
  route: function () { return { model: 'MO-06' }; },
  values: function (call) {
    var f = flat(call), out = coll(f);
    if (f.set_out === 'pictures') {
      delete out.things; delete out.layout; delete out.given;   // a row of pictures: each picture is its own collection
      out.frames = (f.pictures || []).map(function (p) { var fr = coll(p); if (p.letter != null) fr = Object.assign({ label: p.letter }, fr); return fr; });
      if (f.picture_shows != null) out.want = f.picture_shows;
    }
    if (f.printed_label != null) out.label = f.printed_label;
    return out;
  },
  id: function (a) { return a.do + (a.on ? ':' + a.on : ''); },
  /* what the lists cannot see: a target must name something this collection has */
  check: function (call) {
    var f = flat(call), out = [], letters = (f.pictures || []).map(function (p) { return String(p.letter); }), gl = (f.group_letters || []).map(String);
    (f.pictures || []).forEach(function (p) { (p.group_letters || []).forEach(function (l) { gl.push(String(l)); }); });
    var lists = (call.steps || []).map(function (s) { return { n: s.n, play: s.play }; }).concat((call.see_it_done || []).map(function (c, i) { return { n: 'card ' + (i + 1), play: c }; }));
    lists.forEach(function (s) { (s.play || []).forEach(function (a) {
      if (!a.on) return;
      var on = String(a.on), ok;
      if (TARGETED[a.do]) ok = letters.indexOf(on) >= 0;
      else if (a.do === 'check') ok = letters.indexOf(on) >= 0 || gl.indexOf(on) >= 0 || /^#\d+$/.test(on);
      else if (a.do === 'ring') ok = ['rows', 'cols', 'blocks'].indexOf(on) >= 0 || /^#\d+$/.test(on);
      else ok = false;
      if (!ok) out.push({ group: 'behaviour', field: a.do, says: 'step ' + s.n + ': "' + a.do + '" on "' + on + '" names nothing in this collection' + (TARGETED[a.do] ? ' (it takes a picture\'s letter)' : '') });
    }); });
    return out;
  }
});
})();
