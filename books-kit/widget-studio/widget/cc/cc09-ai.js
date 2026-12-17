/* CBFDW09 · the AI-proposed piece for groups past Content Canvas's range (Admin, 4 Dec 2026: "Don't raise on the content canvas for now.
   Just build and add it as AI proposed in the appropriate files ... I don't want the content canvas to be a blocker"). State: ai_proposed,
   for Design to keep, change or move into Content Canvas. Books' own layer beside Design's widget; nothing in Content Canvas is copied or
   changed (CBFDW09.json `needs` and `ai_layer`, KIT.128).

   Content Canvas's counting.groups draws 1 to 8 things in a group and 24 things at most (canvas.js, limits.json limit:counting.collection),
   so the router refuses a larger collection in equal groups (ask:groups-capacity). This layer draws one of up to 8 equal groups of up to
   18 (36, 40 or 42 things, 48 at most; v15: past 4 groups, two rows of groups) and plays CBFDW09's moves on it:
     group     the groups made: the arrangement's own rows, columns or blocks ringed (ring_ways), else the things dealt into the groups
     take      the groups taken lit, the rest set back
     count     the taken things numbered 1 to k where each stands
     count_all every group counted where it stands, group after group: the groups taken keep the numbers the count gave them, the next
               group runs on (5 to 8, then 9 to 12), each group's last number boxed as the running total, then "3 groups of 4 = 12"
               written clear of the picture (6 Dec 2026, G4 Q827)
     write     the fraction, stacked, and "k of n" beside it
     taps      the things take the child's taps (each a 44 px target or more): a count judged on the page's Check, or the things tapped
               judged against the groups when as many are on as the share holds (listed things); untaps ends it, the picks kept
   Things in a box parted by lines (lines_inside) are its square pieces; the groups' rings are drawn over the things, so a ring shows
   between square pieces that touch (G4 Q827).

   A row of pictures (collections "a row of pictures", AI proposed, KIT.128, 6 Dec 2026; G4 Q828: a quarter of 12, 24, 36 and 40) whose
   pictures differ in number, or hold more than Content Canvas draws, is drawn here too: up to 4 sets, each loose, labelled with its
   letter and its number, laid in the board at one pitch (CC09AI.row works out the largest that fits every set, opened loose and dealt,
   in the board's frame). Each move names its set by its letter (`on`): group (or group with no letter: every set), take, count,
   count_all and write play on that set alone.

   How it plays: CBFDW09.js (when the router names ask:groups-capacity, or a row of pictures differs) composes the board on the router's
   own component for the groups alone (one thing in each), hands this layer the figure (CC09AI.figure or CC09AI.row: where every thing
   stands, worked out from the question's values, no DOM) as the board's `ai`, and writes the moves as acts { ai: 'g9:<piece>', set } in
   its steps. This file wraps ContentCanvasBoard.validate and .render (after cc08-ai.js, which it leaves as it is): its acts are taken out
   of the spec Content Canvas sees, and the player plays a step's acts after Content Canvas's own. The figure is drawn in the model's own
   frame (a row: in the board's own frame, at the board's width), over Content Canvas's component (kept, hidden), in Content Canvas's
   tokens only: colours var(--cc-*), timing --cc-enter, --cc-deal, --cc-deal-gap, --cc-stagger, --cc-ease-*, its rest opacity and its
   sounds; still under reduced motion. */
(function (root) {
'use strict';
/* CBFDW09 v15 (AI proposed, KIT.128, 14 Dec 2026; G4 1/6 of 36 and of 42, 1/7 of 42, 1/8 of 24 and of 40, half of 36): up to 8 groups of
   up to 18, dealt into rows of groups (4 to a row at most); a row of pictures keeps 4 groups of 12 */
var MAX = { perGroup: 18, groups: 8, things: 48, pictures: 4 }, ROWMAX = { perGroup: 12, groups: 4 };
var P = 56;   // one thing's pitch in the figure's own units (Content Canvas's collection draws at a pitch of up to 66)
function notYet(m) { var e = new Error('not yet: cc: ask:groups-capacity: ' + m); e.notYet = true; return e; }
function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
function isBlocks(x) { return Array.isArray(x) && Array.isArray(x[0]); }
var R1 = function (x) { return Math.round(x * 10) / 10; };

/* ---- the figure: where every thing stands, from the question's values (no DOM) ---- */
/* the rows the things stand in: the question's grid or rows; loose things in rows of up to 9 */
function rowsOf(p, n) {
  var a = p.arrangement || 'loose';
  if (a === 'grid') { var r = +p.grid_rows || 0, c = +p.grid_cols || 0; if (r * c !== n) throw notYet('a grid of ' + r + ' x ' + c + ' does not hold ' + n + ' things'); return range(r).map(function () { return c; }); }
  if (a === 'rows') { var rl = (p.row_lengths || []).map(Number), s = rl.reduce(function (x, y) { return x + y; }, 0); if (s !== n) throw notYet('rows of ' + rl.join(', ') + ' do not hold ' + n + ' things'); return rl; }
  var c2 = Math.max(4, Math.min(9, Math.ceil(Math.sqrt(n * 2)))), out = [];
  for (var k = n; k > 0; k -= c2) out.push(Math.min(c2, k));
  return out;
}
/* the groups a way of ringing makes on the rows (cells row by row): rows, cols, blocks [r0, c0, r1, c1] (ends included), or groups given */
function wayGroups(cells, way) {
  if (way && Array.isArray(way.groups)) return way.groups.map(function (a) { return a.map(Number); });
  if (isBlocks(way)) return way.map(function (b) { return cells.map(function (q, i) { return q[0] >= b[0] && q[0] <= b[2] && q[1] >= b[1] && q[1] <= b[3] ? i : -1; }).filter(function (i) { return i >= 0; }); }).filter(function (a) { return a.length; });
  if (way !== 'rows' && way !== 'cols') return [];
  var out = {}; cells.forEach(function (q, i) { var k = way === 'rows' ? q[0] : q[1]; (out[k] = out[k] || []).push(i); });
  return Object.keys(out).sort(function (a, b) { return a - b; }).map(function (k) { return out[k]; });
}
function waysOf(p) {
  var w = p.ring_ways; if (w == null || w === '' || (Array.isArray(w) && !w.length)) return [];
  if (typeof w === 'string') return [w];
  if (isBlocks(w) && typeof w[0][0] === 'number') return [w];
  return w.filter(function (x) { return typeof x === 'string' || isBlocks(x) || (x && Array.isArray(x.groups)); });
}
function boxOf(pts, m) { var xs = pts.map(function (q) { return q[0]; }), ys = pts.map(function (q) { return q[1]; }), x = Math.min.apply(0, xs) - m, y = Math.min.apply(0, ys) - m;
  return [R1(x), R1(y), R1(Math.max.apply(0, xs) + m - x), R1(Math.max.apply(0, ys) + m - y)]; }
function says(n, g, per, take) {
  return { groups: g + ' equal groups', top: String(take), bottom: String(g), taken: (take * per) + ' of ' + n, all: g + ' groups of ' + per + ' = ' + n,
    write: take + '/' + g + ' of ' + n + ' = ' + (take * per) };
}

/* ---- a row of sets: the board's frame (its width, and a height that fits the stage), one pitch for every set ---- */
var ROW = { vw: 640, vh: 590, head: 34, gap: 18, maxP: 56, minP: 14 };
/* Hithesh, 11 Dec 2026 (B009): a dealt group's ring holds its fraction, 1/g: this much of the ring is the fraction's (the board's units),
   beside the things in a row of sets (no pitch lost there), under them on one collection */
var SHARE = { w: 22, h: 30 };
/* every way to lay one set's g groups of per when dealt, as sizes in pitches: groups gx across and gy down, each a block cg wide and
   rr high, half a pitch between groups and a quarter round the set; only the sizes no other way beats on both sides are kept */
function shapesOf(g, per) {
  var out = [];
  for (var gx = 1; gx <= g; gx++) { var gy = Math.ceil(g / gx); if (gx > 1 && (gx - 1) * gy >= g) continue;
    for (var cg = 1; cg <= per; cg++) { var rr = Math.ceil(per / cg); if (cg > 1 && (cg - 1) * rr >= per) continue;
      out.push({ gx: gx, gy: gy, cg: cg, rr: rr, w: gx * cg + (gx - 1) * 0.5 + 0.5, h: gy * rr + (gy - 1) * 0.5 + 0.5 }); } }
  return out.filter(function (a, i) { return !out.some(function (b, j) { return (b.w < a.w && b.h <= a.h) || (b.w <= a.w && b.h < a.h) || (j < i && b.w === a.w && b.h === a.h); }); });
}
/* the sets' lines on the board: all in one line, two to a line, or one to a line */
function linesOf(k) {
  var all = range(k), two = []; for (var i = 0; i < k; i += 2) two.push(all.slice(i, i + 2));
  return [[all], two, all.map(function (x) { return [x]; })];
}
/* one line of sets at pitch p: the shapes that fit its width with the least height, or null */
function lineFit(line, sh, p) {
  var best = null;
  (function go(i, pick, w, h) {
    if (w > ROW.vw) return;
    if (i === line.length) { if (!best || h < best.h) best = { pick: pick.slice(), h: h, w: w }; return; }
    sh[line[i]].forEach(function (s) { pick.push(s); go(i + 1, pick, w + s.w * p + s.gx * SHARE.w + (i ? ROW.gap : 0), Math.max(h, s.h * p + ROW.head)); pick.pop(); });
  })(0, [], 0, 0);
  return best;
}
function rowFit(sets) {
  var sh = sets.map(function (s) { return shapesOf(s.g, s.per); }), ls = linesOf(sets.length);
  for (var p = ROW.maxP; p >= ROW.minP; p -= 0.5) {
    for (var k = 0; k < ls.length; k++) {
      var fits = ls[k].map(function (line) { return lineFit(line, sh, p); });
      if (fits.some(function (f) { return !f; })) continue;
      var H = fits.reduce(function (s, f) { return s + f.h; }, 0) + (fits.length - 1) * ROW.gap;
      if (H <= ROW.vh) return { p: p, lines: ls[k], fits: fits, H: H };
    }
  }
  return null;
}
/* one set of the row, placed in its cell: opened loose over its area, dealt into its groups' blocks */
function setFig(s, sp, x, y, p, seed) {
  var n = s.n, g = s.g, per = s.per, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  var area = { x: x, y: y + ROW.head, w: sp.w * p + sp.gx * SHARE.w, h: sp.h * p }, bw = (sp.cg + 0.5) * p + SHARE.w;
  var slot = range(n).map(function (j) { var k = j % g, q = Math.floor(j / g), gox = area.x + 0.25 * p + (k % sp.gx) * bw, goy = area.y + 0.25 * p + Math.floor(k / sp.gx) * (sp.rr + 0.5) * p;
    return [R1(gox + (q % sp.cg + 0.5) * p), R1(goy + (Math.floor(q / sp.cg) + 0.5) * p)]; });
  var rings = range(g).map(function (k) { var gox = area.x + 0.25 * p + (k % sp.gx) * bw, goy = area.y + 0.25 * p + Math.floor(k / sp.gx) * (sp.rr + 0.5) * p;
    return [R1(gox - 0.2 * p), R1(goy - 0.2 * p), R1(sp.cg * p + 0.4 * p + SHARE.w), R1(sp.rr * p + 0.4 * p)]; });
  var names = rings.map(function (b) { return [R1(b[0] + b[2] - SHARE.w / 2 - 2), R1(b[1] + b[3] / 2)]; });
  /* loose: the things on a grid as wide as the set, the cells they take picked at random and each nudged, so none touch */
  var aw = area.w - 0.5 * p, ah = area.h - 0.5 * p, C0 = Math.max(1, Math.floor(aw / p)), R0 = Math.ceil(n / C0), cells = range(R0 * C0);
  for (var i = cells.length - 1; i > 0; i--) { var j = Math.floor((rnd() + 0.5) * (i + 1)) % (i + 1), t = cells[i]; cells[i] = cells[j]; cells[j] = t; }
  var sx = aw / C0, sy = ah / R0, jx = Math.max(0, (sx - p) / 2 + 0.1 * p), jy = Math.max(0, (sy - p) / 2 + 0.1 * p);
  var at = range(n).map(function (j) { var c = cells[j], r = Math.floor(c / C0), cc = c % C0;
    return [R1(area.x + 0.25 * p + (cc + 0.5) * sx + rnd() * jx), R1(area.y + 0.25 * p + (r + 0.5) * sy + rnd() * jy)]; });
  return { kind: 'cc09-set', letter: s.letter, n: n, g: g, per: per, take: s.take, by: 'deal', P: p, at: at, slot: slot, rings: rings, names: names,
    groups: range(g).map(function (k) { return range(n).filter(function (j) { return j % g === k; }); }), shape: 'circle', thing: String(s.thing || 'thing'),
    taken: range(s.take), head: { x: R1(x + 2), y: R1(y + 24) }, say: says(n, g, per, s.take) };
}

var AI = {
  MAX: MAX,
  /* the router's refusal this layer answers */
  answers: function (e) { return !!e && /ask:groups-capacity/.test(String(e.message || e)); },
  /* the figure for a collection of s.n things in s.g equal groups, s.take of them taken (CBFDW09's sizes), from the question's values */
  figure: function (p, s) {
    var n = s.n, g = s.g, take = s.take;
    if (n % g) throw notYet(n + ' things do not make ' + g + ' equal groups (the layer draws equal groups with none left over)');
    var per = n / g;
    if (g > MAX.groups || per > MAX.perGroup || n > MAX.things) throw notYet(g + ' groups of ' + per + ': past what widget/cc/cc09-ai.js draws too (up to ' + MAX.groups + ' groups of up to ' + MAX.perGroup + ')');
    ['holder_sizes', 'holder_blocks', 'join_dots', 'already_ringed', 'already_shaded'].forEach(function (k) { var v = p[k]; if (v != null && !(Array.isArray(v) && !v.length)) throw notYet(k + ' on groups past Content Canvas’s range: widget/cc/cc09-ai.js draws the things loose, in rows or a grid, ringed or dealt');
    });
    if (p.half_shaded === true || p.arrangement === 'side by side') throw notYet('printed holders side by side or half-shaded things past Content Canvas’s range');
    if (p.collections === 'a row of pictures') throw notYet('a row of pictures is drawn by CC09AI.row, one set per picture');
    var rows = rowsOf(p, n), inRows = p.arrangement === 'grid' || p.arrangement === 'rows', cells = [];
    rows.forEach(function (m, i) { for (var j = 0; j < m; j++) cells.push([i, j]); });
    var cols = Math.max.apply(0, rows), r = rows.length, box = inRows && p.container && p.container !== 'none', pad = box ? 12 : 0;
    /* the way that makes the equal groups: the first way of ringing whose groups are g groups of per, else the deal */
    var ring = null;
    if (inRows) waysOf(p).some(function (w) { var gs = wayGroups(cells, w); if (gs.length === g && gs.every(function (a) { return a.length === per; })) { ring = gs; return true; } return false; });
    var by = ring ? 'ring' : 'deal';
    var cg = per <= 4 ? 2 : per <= 9 ? 3 : per <= 12 ? 4 : 6, rr = Math.ceil(per / cg), GG = 30, gx = g <= 4 ? g : Math.ceil(g / 2), gy = Math.ceil(g / gx), openW = cols * P + 2 * pad, dealW = gx * cg * P + (gx - 1) * GG;
    var openH = r * P + 2 * pad, dealH = gy * (rr * P + 16 + SHARE.h) + (gy - 1) * 14 - 4, bodyW = Math.max(openW, by === 'deal' ? dealW : 0), bodyH = Math.max(openH, by === 'deal' ? dealH : 0);
    var side = openH > openW + P && by === 'ring';   // a tall picture keeps its words beside it
    var top = 18, noteW = side ? 190 : 0, VW = Math.max(440, bodyW + noteW + 48), left = (VW - noteW - bodyW) / 2;
    var ox = left + (bodyW - openW) / 2 + pad, oy = top + pad, seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
    var loose = !inRows;
    var at = cells.map(function (q) { return [R1(ox + (q[1] + 0.5) * P + (loose ? rnd() * 10 : 0)), R1(oy + (q[0] + 0.5) * P + (loose ? rnd() * 10 : 0))]; });
    /* a box parted by lines holds square pieces (a bar of chocolate), whichever way its lines run (G4 Q827: lines_inside "rows") */
    var li = p.lines_inside, parted = box && li && li !== 'none';
    var fig = { kind: 'cc09-groups', n: n, g: g, per: per, take: take, by: by, P: P, at: at, shape: parted ? 'square' : 'circle',
      thing: String(p.thing || 'thing'), vw: R1(VW), taken: range(take) };
    if (box) { fig.box = [R1(ox - pad), R1(oy - pad), R1(cols * P + 2 * pad), R1(r * P + 2 * pad)]; fig.container = String(p.container);
      var L = '';
      if (li === 'rows' || li === 'both') for (var i = 1; i < r; i++) L += 'M' + R1(ox + 4) + ' ' + R1(oy + i * P) + 'H' + R1(ox + cols * P - 4);
      if (li === 'cols' || li === 'both') for (var j = 1; j < cols; j++) L += 'M' + R1(ox + j * P) + ' ' + R1(oy + 4) + 'V' + R1(oy + r * P - 4);
      if (L) fig.parting = L; }
    if (by === 'ring') { fig.groups = ring; fig.rings = ring.map(function (idx) { return boxOf(idx.map(function (i) { return at[i]; }), parted ? P / 2 - 2 : P / 2 - 4); }); }
    else {
      /* the deal: the j-th thing to group j mod g, round and round (as Content Canvas deals), each group a block of cg columns side by side */
      var dx = left + (bodyW - dealW) / 2, dy = top + 6;
      fig.groups = range(g).map(function (k) { return range(n).filter(function (j) { return j % g === k; }); });
      /* past 4 groups the groups stand in two rows (CBFDW09 v15) */
      var gX = function (k) { return dx + (k % gx) * (cg * P + GG); }, gY = function (k) { return dy + Math.floor(k / gx) * (rr * P + 30 + SHARE.h); };
      fig.slot = range(n).map(function (j) { var k = j % g, q = Math.floor(j / g); return [R1(gX(k) + (q % cg + 0.5) * P), R1(gY(k) + (Math.floor(q / cg) + 0.5) * P)]; });
      fig.rings = range(g).map(function (k) { return [R1(gX(k) - 8), R1(gY(k) - 8), R1(cg * P + 16), R1(rr * P + 16 + SHARE.h)]; });
      fig.names = fig.rings.map(function (b) { return [R1(b[0] + b[2] / 2), R1(b[1] + b[3] - SHARE.h / 2 - 2)]; });
    }
    var below = top + bodyH;
    if (p.printed_label) { fig.label = { x: R1(ox - pad + openW / 2), y: R1(below + 24), text: String(p.printed_label) }; below += 30; }
    if (side) { var nx = R1(left + bodyW + 28); fig.notes = { x: nx, anchor: 'start', groups: R1(top + 40), write: R1(top + 110) }; fig.vh = R1(Math.max(below + 16, top + 170)); }
    else { fig.notes = { x: R1(VW / 2), anchor: 'middle', groups: R1(below + 30), write: R1(below + 74) }; fig.vh = R1(below + 112); }
    fig.say = says(n, g, per, take);
    return { n: n, g: g, per: per, take: take, fig: fig };
  },
  /* a row of sets (AI proposed, KIT.128, 6 Dec 2026; G4 Q828): sets [{letter, n, g, take, thing}], each loose, each dealt into its own
     equal groups; every set and every thing in view at once, at the largest pitch that fits them all, opened and dealt */
  row: function (sets) {
    if (!Array.isArray(sets) || !sets.length || sets.length > MAX.pictures) throw notYet('a row of 1 to ' + MAX.pictures + ' pictures');
    var ss = sets.map(function (s) {
      var n = +s.n, g = +s.g, take = Math.min(+s.take || 1, g);
      if (!(n >= 1) || !(g >= 1)) throw notYet('picture ' + s.letter + ' gives no number of things or no fraction');
      if (n % g) throw notYet('picture ' + s.letter + ': ' + n + ' things do not make ' + g + ' equal groups');
      if (g > ROWMAX.groups || n / g > ROWMAX.perGroup || n > MAX.things) throw notYet('picture ' + s.letter + ': ' + g + ' groups of ' + (n / g) + ', past what widget/cc/cc09-ai.js draws in a row of pictures (up to ' + ROWMAX.groups + ' groups of up to ' + ROWMAX.perGroup + ')');
      return { letter: String(s.letter), n: n, g: g, per: n / g, take: take, thing: s.thing };
    });
    var F = rowFit(ss); if (!F) throw notYet('a row of ' + ss.length + ' pictures of ' + ss.map(function (s) { return s.n; }).join(', ') + ' things does not fit the board');
    var p = F.p, y = R1((ROW.vh - F.H) / 2), figs = [];
    F.lines.forEach(function (line, li) {
      var f = F.fits[li], x = (ROW.vw - f.w) / 2;
      line.forEach(function (k, i) { var sp = f.pick[i]; figs[k] = setFig(ss[k], sp, x, y, p, 11 + 7 * k); x += sp.w * p + sp.gx * SHARE.w + ROW.gap; });
      y += f.h + ROW.gap;
    });
    var fig = { kind: 'cc09-row', vw: ROW.vw, vh: ROW.vh, P: p, sets: figs, thing: String(ss[0].thing || 'thing') };
    return { row: true, n: ss.reduce(function (a, s) { return a + s.n; }, 0), sets: ss, letters: ss.map(function (s) { return s.letter; }), fig: fig };
  },
  /* CBFDW09's moves on it, as acts the layer plays (open draws nothing new: the figure stands from the start); on a row, the move's
     picture by its letter (m.on); group with no letter makes every set's groups */
  act: function (k, B, ctx, m) {
    var st = (ctx && ctx.step) || {};
    if (k === 'open') return [];
    var set = 0;
    if (B.row) {
      var on = m && m.on;
      if (on == null || on === '' || on === 'all') { if (k !== 'group' && k !== 'ring') throw notYet('a move on a row of pictures names its picture (on: a letter)'); set = 'all'; }
      else { set = B.letters.indexOf(String(on)); if (set < 0) throw notYet('the row has no picture ' + on + ' (its letters: ' + B.letters.join(', ') + ')'); }
    }
    if (k === 'group' || k === 'ring') return [{ ai: 'g9:group', set: set }];
    // the child's own take (a tap on the things): the picks are the take; the app's take and count are not played over them
    if (!B.row && (k === 'take' || k === 'count') && st.learner && st.answer === 'answer:on-model') return [];
    var piece = { take: 'take', count: 'count', write: 'write', count_all: 'countAll' }[k];
    if (piece) return [{ ai: 'g9:' + piece, set: set }];
    throw notYet('move ' + k + ' on groups past Content Canvas’s range: widget/cc/cc09-ai.js plays group, take, count, count_all and write');
  },
  /* the child's take by tapping things: a count (the record's accept is a number) is judged on the page's Check, which hands the board
     its answer (choose); listed things are judged when as many are on as the share holds, right when they are one of the equal groups
     taken (any take of the groups' things, by the layer's groups). None on a row: its steps are answered in numbers */
  onModel: function (step, B, ctx) {
    if (B.row) return null;
    var moves = (step.play || []).map(function (m) { return m.do; }); if (moves.indexOf('take') < 0 && moves.indexOf('count') < 0) return null;
    var inp = (ctx.step || {}).input || {}, k = B.take * B.per;
    if (typeof inp.accept === 'number') return { expect: { component: undefined, right: { '==': ['interaction', { lit: 'choose' }] } }, do: [{ ai: 'g9:taps', mode: 'count' }], play: false, afterRight: [{ ai: 'g9:untaps' }] };
    var sets = AI.takeSets(B).map(function (a) { return a.join(','); });
    return { expect: { component: undefined, right: { 'in': ['args.set', { lit: sets }] } }, do: [{ ai: 'g9:taps', mode: 'set', k: k, sets: sets }], play: false, afterRight: [{ ai: 'g9:untaps' }] };
  },
  /* every set of things that is the share: take of the equal groups, whole (at most 200 ways) */
  takeSets: function (B) {
    var gs = B.fig.groups, out = [], c = [];
    (function go(i) { if (out.length >= 200) return; if (c.length === B.take) { out.push([].concat.apply([], c.map(function (j) { return gs[j]; })).sort(function (a, b) { return a - b; })); return; }
      for (var j = i; j < gs.length; j++) { c.push(j); go(j + 1); c.pop(); } })(0);
    return out;
  }
};
root.CC09AI = AI;

/* ---- the wrap: after cc08-ai.js, whose board it wraps in turn ---- */
var B0 = root.ContentCanvasBoard;
if (!B0 || B0.__cc09ai) return;
var W = {}; Object.keys(B0).forEach(function (k) { W[k] = B0[k]; });
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf('g9:') === 0; };
/* the spec Content Canvas sees (no g9 acts), and the g9 acts by step: a step's own (do) before Content Canvas's step, so a learner step's
   things take taps while the board waits; what a right answer plays (afterRight) after it */
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {};
  (clean.steps || []).forEach(function (s) {
    var keep = function (list, when) { var k = []; (list || []).forEach(function (a) { if (mine(a)) { var x = ai[s.id] = ai[s.id] || { before: [], after: [] }; x[when].push(a); } else k.push(a); }); return k; };
    if (s.do) { var d = keep(s.do, 'before'); if (d.length) s.do = d; else delete s.do; }
    if (s.afterRight && s.afterRight.do) { var r = keep(s.afterRight.do, 'after'); if (r.length) s.afterRight.do = r; else delete s.afterRight.do; }
    if (s.expect && mine(s.expect.play)) delete s.expect.play;
  });
  if (!(clean.ai && /^cc10-/.test(clean.ai.kind || '') && B0.__cc10ai)) delete clean.ai;   // CBFDW10's tray heap, when its layer (CBFDW10.js) wraps the board under this one
  return { spec: clean, ai: ai };
}
var validate0 = B0.validate, render0 = B0.render;
W.validate = function (spec, cat) { return validate0.call(B0, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B0, el, sp.spec, cat, opts), fig = (spec || {}).ai;
  if (p && p.ok !== false && ((spec || {}).source || {}).widget === 'CBFDW09') gatherPicks(p);
  if (!p || p.ok === false || !fig || (fig.kind !== 'cc09-groups' && fig.kind !== 'cc09-row')) return p;
  /* a row is drawn in the board's own frame, at its width; one collection in the model's frame */
  var host = fig.kind === 'cc09-row' ? el : ((p.handles || {}).__host || {}).model || el.querySelector('[data-instance="model"]');
  if (!host) return p;
  var L = layer(host, fig), play0 = p.play, destroy0 = p.destroy;
  p.play = function (id, o) { var a = sp.ai[id] || { before: [], after: [] };
    return run(L, a.before).then(function () { return play0.call(p, id, o); }).then(function (x) { return run(L, a.after).then(function () { return x; }); }); };
  p.destroy = function () { try { L.clear(); } catch (e) { } return destroy0 ? destroy0.apply(p, arguments) : undefined; };
  p.g9 = L;
  return p;
};
/* AI proposed (KIT.128, 5 Dec 2026; Admin's correction 22, 3 Dec: "the picked pots move into one group"): things the child picked before
   the groups are made (a take by tapping any things, then the deal) are dealt into the groups taken, group 0 first, so the share the
   words then name (lit, counted, "3 of 15", 1/5) is the things the child picked (G4 Q11: the 3 pots were dealt one to each of 3 groups).
   Content Canvas deals the j-th thing of its deal order (values.order) to group j mod groups; the order is set, as Content Canvas's own
   value, just before its share plays: the picked things at the places of the groups taken, the rest in their order */
function gatherPicks(p) {
  Object.keys(p.handles || {}).forEach(function (id) {
    var h = p.handles[id]; if (id === '__host' || !h || typeof h.interact !== 'function' || h.__g9gather) return;
    var interact0 = h.interact; h.__g9gather = true;
    h.interact = function (name, args) {
      try {
        var c = h.getConfig(), v = c.values || {};
        if (name === 'share' && c.type === 'counting' && !v.dealt && Array.isArray(v.shaded) && v.shaded.length) {
          var g = +v.groups, n = g * (+v.perGroup) + (+v.left || 0), base = Array.isArray(v.order) && v.order.length === n ? v.order.slice() : range(n);
          var picks = base.filter(function (i) { return v.shaded.indexOf(i) >= 0; }), rest = base.filter(function (i) { return v.shaded.indexOf(i) < 0; });
          var slots = range(n).filter(function (j) { return j < g * (+v.perGroup); }).sort(function (a, b) { return (a % g) - (b % g) || a - b; });   // group 0's places first
          var order = new Array(n), used = {};
          picks.forEach(function (t, k) { if (k < slots.length) { order[slots[k]] = t; used[slots[k]] = true; } });
          var r = 0; for (var j = 0; j < n; j++) if (!used[j]) order[j] = rest[r++];
          if (order.join(',') !== base.join(',')) h.update({ values: { order: order } });
        }
      } catch (e) { }
      return interact0.apply(h, arguments);
    };
  });
}
W.__cc09ai = true;
if (B0.__cc08ai) W.__cc08ai = true;
root.ContentCanvasBoard = W;

/* ---- the drawing ---- */
var NS = 'http://www.w3.org/2000/svg';
var CSS = [
  '[data-cc09ai]{position:relative}',
  '[data-cc09ai]>:not(.cc09-ai-fig){visibility:hidden}',
  '[data-cc09row]{position:relative}',
  '[data-cc09row]>:not(.cc09-ai-fig){position:absolute;left:0;top:0;right:0;visibility:hidden;pointer-events:none}',
  '.cc09-ai-fig{position:absolute;inset:0;width:100%;height:100%;overflow:visible;z-index:1}',
  '.cc09-ai-fig.row9{position:relative;inset:auto;display:block;height:auto}',
  '.cc09-ai-fig .t9{cursor:default;outline:none}',
  '.cc09-ai-fig .t9[role=button]{cursor:pointer}',
  '.cc09-ai-fig .t9 .b9{fill:var(--cc-base);stroke:none}',
  '.cc09-ai-fig .t9.sq .b9{fill:var(--cc-surface);stroke:var(--cc-ink);stroke-width:2}',
  '.cc09-ai-fig .t9[aria-pressed=true] .b9{fill:var(--cc-fill2);stroke:var(--cc-base);stroke-width:3}',
  '.cc09-ai-fig .t9:focus-visible .hit9{stroke:var(--cc-focus);stroke-width:3}',
  '.cc09-ai-fig .ring9{fill:none;stroke:var(--cc-muted);stroke-width:1.5;stroke-dasharray:6 5}',
  '.cc09-ai-fig .ring9[data-lit]{stroke:var(--cc-base);stroke-width:3;stroke-dasharray:none}',
  '.cc09-ai-fig .lit9{fill:var(--cc-fill2);stroke:none;visibility:hidden}',
  '.cc09-ai-fig .lit9[data-lit]{visibility:visible}',
  '.cc09-ai-fig .box9{fill:none;stroke:var(--cc-base);stroke-width:2.5}',
  '.cc09-ai-fig .num9{font:700 18px system-ui,sans-serif;fill:var(--cc-ink);paint-order:stroke;stroke:var(--cc-surface);stroke-width:5px;stroke-linejoin:round}',
  '.cc09-ai-fig .say9{font:700 22px system-ui,sans-serif;fill:var(--cc-ink)}',
  '.cc09-ai-fig .cap9{font:18px system-ui,sans-serif;fill:var(--cc-muted)}',
  '.cc09-ai-fig .num-h9{font:600 18px system-ui,sans-serif;fill:var(--cc-ink)}'
].join('\n');
function style() { var s = document.getElementById('cc09-ai-css'); if (s && s.textContent === CSS) return; if (!s) { s = document.createElement('style'); s.id = 'cc09-ai-css'; document.head.appendChild(s); } s.textContent = CSS; }
var reduced = function () { try { return root.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } };
function ms(el, name, dflt) { var C = root.ContentCanvas;   // Content Canvas's own token and reduced motion (its pacing, its host's reducedMotion)
  if (C && C.token && C.reduced) return C.reduced() ? 0 : (C.token(el, name) || dflt);
  var v = (getComputedStyle(el).getPropertyValue(name) || '').trim(), n = parseFloat(v); return reduced() ? 0 : isNaN(n) ? dflt : /ms$/.test(v) ? n : n * 1000; }
function tok(el, name, dflt) { return (getComputedStyle(el).getPropertyValue(name) || '').trim() || dflt; }
var wait = function (t) { return new Promise(function (r) { setTimeout(r, t); }); };
// (no motion of its own: a press is Content Canvas's, .cc-svg-button / .cc-svg-front, --cc-press)
function node(tag, at, txt) { var e = document.createElementNS(NS, tag); Object.keys(at || {}).forEach(function (k) { e.setAttribute(k, at[k]); }); if (txt != null) e.textContent = txt; return e; }
function sfx(n) { try { root.ContentCanvas.sfx.play(n); } catch (e) { } }
var NAME = function (t) { t = String(t || 'thing'); return t.charAt(0).toUpperCase() + t.slice(1); };

function layer(host, fig) {
  var row = fig.kind === 'cc09-row';
  style(); host.setAttribute(row ? 'data-cc09row' : 'data-cc09ai', '');
  var all = row ? fig.sets : [fig], count = all.reduce(function (s, f) { return s + f.n; }, 0);
  var svg = node('svg', { 'class': 'cc09-ai-fig' + (row ? ' row9' : ''), viewBox: '0 0 ' + fig.vw + ' ' + fig.vh, preserveAspectRatio: 'xMidYMid meet', role: 'img',
    'aria-label': row ? all.map(function (f) { return f.letter + ': ' + f.n + ' ' + f.thing + 's'; }).join('; ') : fig.n + ' ' + fig.thing + (fig.n === 1 ? '' : 's') + ', to make ' + fig.g + ' equal groups' });
  host.insertBefore(svg, host.firstChild);   // first in the frame: the things a tap finds before Content Canvas's hidden ones
  var L = { host: host, svg: svg, fig: fig, row: row, count: count, state: {} };
  L.units = all.map(function (f, k) { return unitOf(L, f, k); });
  L.things = L.units[0].things;
  L.clear = function () { if (L.off) L.off(); svg.remove(); host.removeAttribute(row ? 'data-cc09row' : 'data-cc09ai'); };
  return L;
}
/* one collection drawn: its box, parting and caption (or, in a row, its letter and number), the lit backs of its groups, its things, its
   rings over them, and its marks over all */
function unitOf(L, f, k) {
  var U = { L: L, fig: f, things: [], rings: [], lits: [], pos: f.at.map(function (q) { return q.slice(); }), state: {} };
  var wrap = L.svg.appendChild(node('g', { 'data-cc-part': L.row ? 'picture' : 'collection', 'data-set': k }));
  ['back', 'litG', 'thingsG', 'ringsG', 'marks'].forEach(function (x) { U[x] = wrap.appendChild(node('g')); });
  if (f.box) U.back.appendChild(node('rect', { x: f.box[0], y: f.box[1], width: f.box[2], height: f.box[3], rx: 8, fill: 'var(--cc-surface2)', stroke: 'var(--cc-ink)', 'stroke-width': 2.5, 'data-cc-part': 'container' }));
  if (f.parting) U.back.appendChild(node('path', { d: f.parting, fill: 'none', stroke: 'var(--cc-line)', 'stroke-width': 2, 'data-cc-part': 'parting' }));
  if (f.label) U.back.appendChild(node('text', { x: f.label.x, y: f.label.y, 'text-anchor': 'middle', 'class': 'cap9', 'data-cc-part': 'caption' }, f.label.text));
  if (f.head) { [['say9', f.letter, 0, 'letter'], ['num-h9', String(f.n), 26, 'number']].forEach(function (h) {
    U['head_' + h[3]] = U.back.appendChild(node('text', { x: f.head.x + h[2], y: f.head.y, 'class': h[0], 'data-cc-part': 'picture-' + h[3] }, h[1])); }); }
  var p = f.P, h = p / 2, sq = f.shape === 'square';
  f.at.forEach(function (q, i) {
    var t = node('g', { 'class': 't9' + (sq ? ' sq' : ''), 'data-cc-part': 'thing', 'data-i': i, 'aria-label': (f.letter ? f.letter + ' ' : '') + NAME(f.thing) + ' ' + (i + 1) });
    t.appendChild(node('rect', { 'class': 'hit9', x: -h, y: -h, width: p, height: p, rx: R1(p * 10 / 56), fill: 'transparent', stroke: 'none' }));
    t.appendChild(sq ? node('rect', { 'class': 'b9', x: R1(-h + p * 8 / 56), y: R1(-h + p * 8 / 56), width: R1(p * 40 / 56), height: R1(p * 40 / 56), rx: R1(p * 6 / 56) }) : node('circle', { 'class': 'b9', r: R1(p * 17 / 56) }));
    t.style.transform = 'translate(' + q[0] + 'px,' + q[1] + 'px)';
    U.thingsG.appendChild(t); U.things.push(t);
  });
  return U;
}
function run(L, acts) { return (acts || []).reduce(function (pr, a) { return pr.then(function () { var f = PIECES[a.ai.slice(3)]; if (!f) return null;
  if (a.set === 'all') return Promise.all(L.units.map(function (U) { return f(U, a); }));
  return f(L.units[a.set || 0] || L.units[0], a); }); }, Promise.resolve()); }
/* D9 (Hithesh, 7 Dec 2026): what this layer shows and how it moves is Content Canvas's own, called by name (the same calls the
   in-range collection makes, cc09-ai-moves.js): fadeIn, arc (its deal), rest and unrest, countBadge (side inside, kept, quick, its
   count box kept on each group's last thing) and note. What Content Canvas has no part for yet is drawn here and asked of it
   (docs/rule-corrections/D9-cc-asks-cc09-cc10.md) */
var CC = function () { return root.ContentCanvas; };
function fadeIn(n) { return CC().fadeIn([n]); }   // Content Canvas's fadeIn (--cc-enter, --cc-ease-out, reduced motion)
/* the body a thing is drawn with: Content Canvas's countBadge numbers it inside, in the thing's own place (its group's transform) */
var body = function (U, i) { return U.things[i].querySelector('.b9'); };
/* a count run by Content Canvas's countBadge whose last count box stays, as the count so far (cc09-ai-moves.js keepBox: the box the
   badge takes off its last unit is put back where it was) */
function keepBox(svg, go) { var last = null, take = function (rs) { rs.forEach(function (r) { [].forEach.call(r.removedNodes, function (n) { if (n.classList && n.classList.contains('cc-count-box')) last = [n, r.target]; }); }); };
  var mo = typeof MutationObserver === 'function' ? new MutationObserver(take) : null; if (mo) mo.observe(svg, { childList: true, subtree: true });
  return Promise.resolve(go()).then(function (x) { if (mo) { take(mo.takeRecords()); mo.disconnect(); } if (last) last[1].appendChild(last[0]); return x; }); }
/* the words a set or a collection writes: a row's set beside its letter (its number, written over); one collection's words in
   Content Canvas's note beside or under the box the things are in (under where the figure leaves its room under the things) */
/* words written under the box stand under its printed caption too, never on it (CBFDW09 v14, 14 Dec 2026: CBSE-Q-1186304's wide 3 by 6
   bar, "Raj's Chocolate" under it, had "2 equal groups" and "2 groups of 9 = 18" written over the caption); beside, nothing changes */
function withCaption(U, els, under) { var cap = under && U.back.querySelector('[data-cc-part="caption"]'); return cap ? els.concat([cap]) : els; }
function say(U, text, role) { var f = U.fig;
  if (U.head_number) { U.head_number.textContent = text; return fadeIn(U.head_number); }
  if (U.groupsNote) { U.groupsNote.remove(); U.groupsNote = null; }
  var box = U.back.querySelector('[data-cc-part="container"]'), under = f.notes.anchor === 'middle';
  return CC().note(withCaption(U, (box ? [box] : U.things).concat(U.names || []), under), { text: text, role: role || 'name', place: under ? 'under' : 'beside' })
    .then(function (g) { U.groupsNote = g; return g; }); }

var PIECES = {
  /* the equal groups made: ringed where they stand, or the things dealt into them, then each group's ring and the words */
  group: function (U) {
    if (U.state.grouped) return null; U.state.grouped = true;
    var f = U.fig, el = U.L.host, go = Promise.resolve();
    if (f.by === 'deal') {
      // Content Canvas's deal (counting share): arc, one thing after another at its deal gap over --cc-deal, a tock as each lands; the
      // whole deal held to about two seconds however many things there are (more than counting share ever deals)
      var gap = Math.min(ms(el, '--cc-deal-gap', 70), 2000 / f.n);
      go = CC().arc(U.things, function () { U.things.forEach(function (t, j) { var to = f.slot[j]; U.pos[j] = to.slice(); t.style.transform = 'translate(' + to[0] + 'px,' + to[1] + 'px)'; }); },
        { stagger: gap, duration: ms(el, '--cc-deal', 420), landSound: 'tock' });
    }
    return go.then(function () { return drawRings(U); }).then(function () { return U.head_number ? null : say(U, f.say.groups); });
  },
  /* the groups taken lit (their rings filled), the other groups set back to Content Canvas's rest */
  take: function (U) {
    var f = U.fig, el = U.L.host; if (U.state.taken) return null; U.state.taken = true;
    return drawRings(U).then(function () {
      var on = [].concat.apply([], f.taken.map(function (g) { return f.groups[g]; }));
      f.taken.forEach(function (g) { U.rings[g].setAttribute('data-lit', ''); U.lits[g].setAttribute('data-lit', ''); });
      sfx('select');
      // Content Canvas's rest: the groups taken stay, the other things and rings recede to its rest
      var keep = U.things.filter(function (t, i) { return on.indexOf(i) >= 0; }).concat(U.rings.filter(function (r, g) { return f.taken.indexOf(g) >= 0; }));
      return CC().rest(keep, U.things.filter(function (t, i) { return on.indexOf(i) < 0; }).concat(U.rings.filter(function (r, g) { return f.taken.indexOf(g) < 0; })));
    });
  },
  /* the taken things (or the child's own picks) numbered 1 to k where each stands */
  count: function (U) {
    var f = U.fig, el = U.L.host; if (U.state.counted) return null;
    var picked = U.things.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).map(function (t) { return +t.getAttribute('data-i'); });
    var list = picked.length ? picked : [].concat.apply([], f.taken.map(function (g) { return f.groups[g]; }));
    U.state.counted = { picked: picked.length > 0, n: list.length };
    // Content Canvas's countBadge, each numeral inside its thing, quick (as the in-range collection counts, cc09-ai-moves.js)
    return CC().countBadge(list.map(function (i) { return body(U, i); }), { start: 1, side: 'inside', keep: true, pace: 'quick' });
  },
  /* AI proposed (KIT.128, 6 Dec 2026; G4 Q827, Q514, Q828): every group counted where it stands, group after group, the count running on
     from group to group: the groups taken keep the numbers the count gave them (1 to 4), the next group is 5 to 8, then 9 to 12; each
     group's last number is boxed as the count so far; then "<g> groups of <per> = <n>" where the words stand, clear of the things */
  countAll: function (U) {
    var f = U.fig, el = U.L.host; if (U.state.all) return null; U.state.all = true;
    return drawRings(U).then(function () {
      var c = U.state.counted, keep = c && !c.picked ? f.taken.slice() : [], order = f.taken.concat(range(f.g).filter(function (g) { return f.taken.indexOf(g) < 0; }));
      if (!keep.length) [].slice.call(U.thingsG.querySelectorAll('.cc-count-num, .cc-count-box')).forEach(function (n) { n.remove(); });
      // every thing and every ring back to full strength (Content Canvas's unrest): all the groups are counted now
      CC().unrest(U.things.concat(U.rings));
      var start = 1, svg = U.L.svg;
      /* group after group, Content Canvas's countBadge running on (start), its count box kept on the group's last thing; a group the
         count numbered already gets its box by a count of its last thing alone, whose numeral gives way to the one there (its label) */
      return order.reduce(function (pr, g) { return pr.then(function () {
        var list = f.groups[g], s0 = start, last = list[list.length - 1]; start += list.length;
        if (keep.indexOf(g) >= 0) { var n = U.things[last].querySelector('.cc-count-num');
          return keepBox(svg, function () { return CC().countBadge([body(U, last)], n ? { start: start - 1, side: 'inside', keep: true, pace: 'quick', label: n } : { start: start - 1, side: 'inside', keep: true, pace: 'quick' }); }); }
        return keepBox(svg, function () { return CC().countBadge(list.map(function (i) { return body(U, i); }), { start: s0, side: 'inside', keep: true, pace: 'quick' }); });
      }); }, Promise.resolve()).then(function () { return say(U, f.say.all, 'verdict'); });
    });
  },
  /* the fraction written stacked, and the share's things over the whole's beside it; in a row, beside the set's letter */
  write: function (U) {
    var f = U.fig, el = U.L.host; if (U.state.written) return null; U.state.written = true;
    if (U.head_number) return say(U, f.say.write);
    // Content Canvas's note: the fraction stacked (role fraction) under the groups' words (else where they would stand), and the
    // share's things over the whole's beside it
    var box = U.back.querySelector('[data-cc-part="container"]'), at = U.groupsNote ? [U.groupsNote] : withCaption(U, box ? [box] : U.things, f.notes.anchor === 'middle');
    return CC().note(at, { text: f.say.top + '/' + f.say.bottom, role: 'fraction', place: U.groupsNote || f.notes.anchor === 'middle' ? 'under' : 'beside' })
      .then(function (fr) { return CC().note([fr], { text: f.say.taken, role: 'label', place: 'beside' }); });
  },
  /* the things take the child's taps: each a button (Tab, Enter or Space), a second tap lets it go */
  taps: function (U, a) {
    var L = U.L, el = L.host, done = false;
    // each thing a Content Canvas SVG button: its press (translateY over --cc-press) and focus are Content Canvas's own
    U.things.forEach(function (t) { t.setAttribute('role', 'button'); t.setAttribute('tabindex', '0'); t.setAttribute('aria-pressed', 'false');
      t.classList.add('cc-svg-button'); var b = t.querySelector('.b9'); if (b) b.classList.add('cc-svg-front'); });
    var on = function () { return U.things.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; }).map(function (t) { return +t.getAttribute('data-i'); }).sort(function (x, y) { return x - y; }); };
    var press = function (t) {
      if (done) return;
      /* the child's next try starts again (KIT.64): a wrong set judged before is let go as the next tap lands, its marks with it */
      U.things.forEach(function (x) { if (x.getAttribute('data-verdict') !== 'wrong') return; x.removeAttribute('data-verdict'); x.setAttribute('aria-pressed', 'false'); try { root.ContentCanvas.unjudge(x); } catch (e) { } });
      var now = t.getAttribute('aria-pressed') !== 'true'; t.setAttribute('aria-pressed', String(now)); sfx(now ? 'select' : 'deselect');
      if (a.mode !== 'set') return;
      var picks = on(); if (picks.length !== a.k) return;
      /* as many on as the share holds: the board judges them (right when they are one of the groups taken) and paints the things picked
         (detail.target: Content Canvas's judge on a practice board; Books' one verdict path, 9 Dec 2026). A wrong set stays marked until the
         next try (was let go after --cc-hold, the taps held off meanwhile) */
      var set = picks.join(','), right = (a.sets || []).indexOf(set) >= 0;
      if (!right) picks.forEach(function (i) { U.things[i].setAttribute('data-verdict', 'wrong'); });
      else done = true;
      t.dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { interaction: 'pick', args: { set: set, count: picks.length }, target: picks.map(function (i) { return U.things[i]; }) } }));
    };
    var click = function (e) { var t = e.target.closest && e.target.closest('.t9'); if (t && L.svg.contains(t)) press(t); };
    var key = function (e) { if (e.key !== 'Enter' && e.key !== ' ') return; var t = e.target.closest && e.target.closest('.t9'); if (t && L.svg.contains(t)) { e.preventDefault(); press(t); } };
    L.svg.addEventListener('click', click); L.svg.addEventListener('keydown', key);
    L.off = function () { L.svg.removeEventListener('click', click); L.svg.removeEventListener('keydown', key); L.off = null; };
    return null;
  },
  /* the taps end: the things the child has on stay on, as the take */
  untaps: function (U) {
    if (U.L.off) U.L.off();
    U.things.forEach(function (t) { t.removeAttribute('role'); t.removeAttribute('tabindex'); t.classList.remove('cc-svg-button'); });
    return null;
  }
};
/* the groups' rings, once: each group's lit back under its things and its ring over them (a ring between square pieces that touch
   still shows), drawn round each group where its things now stand, one after another */
function drawRings(U) {
  if (U.rings.length) return Promise.resolve();
  var f = U.fig, el = U.L.host, gap = ms(el, '--cc-stagger', 60) * 3, rx = R1(12 * f.P / 56);
  f.rings.forEach(function (b, g) {
    [['lit9', U.litG, U.lits], ['ring9', U.ringsG, U.rings]].forEach(function (x) {
      var r = node('rect', { x: b[0], y: b[1], width: b[2], height: b[3], rx: rx, 'class': x[0], 'data-cc-part': x[0] === 'ring9' ? 'group' : 'group-back', 'data-g': g });
      if (x[0] === 'ring9') r.style.opacity = 0; x[1].appendChild(r); x[2].push(r); });
  });
  /* a dealt group's fraction, Content Canvas's stacked fraction, comes in with its ring (B009) */
  U.names = (f.names || []).map(function (q, g) { var t = CC().svgFraction(q[0], q[1], '1', String(f.g), { 'data-cc-part': 'share-name', 'data-g': g, 'aria-hidden': 'true', style: 'fill:var(--cc-ink);font-weight:700' }, { size: Math.min(14, Math.floor(f.rings[g][3] / 2.2)) });
    t.style.opacity = 0; U.ringsG.appendChild(t); return t; });
  return Promise.all(U.rings.concat(U.names).map(function (r, i) { return wait((i % f.rings.length) * gap).then(function () { return fadeIn(r, el); }); }));
}
AI.pieces = Object.keys(PIECES);
})(typeof window !== 'undefined' ? window : globalThis);
