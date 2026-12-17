/* CBFDW08 · CC · A whole in parts (Practice V2, Admin, 2 Dec 2026; the package's "A whole in parts", replacing CBFDW01 … CBFDW04).
   One whole, or a few side by side, cut into equal parts, some coloured.
   Which Content Canvas component draws a question is never chosen here: the question's need (its idea, maths model, asks, numbers,
   what it gives, who acts) is routed by Content Canvas's router (router.js, routes.json, through WidgetCC.route), and the composition
   is the router's choice; each move is routed too, and must be played by that same component. A refusal is Content Canvas's own ask,
   thrown as not yet with its reason; never a hand-picked substitute (the user, 3 Dec 2026: USE-THE-ROUTER.md).
   A whole the question gives cut (opens_as cut or shaded) opens settled in the first frame, its parts given coloured coloured (givenState,
   Admin, 4 Dec 2026: a given cut is never replayed); a whole the child or a step cuts (opens_as whole) opens uncut, and the question's own
   moves play on it. What Content Canvas cannot yet play is a "cc:" requirement (ccAsks). */
(function (root) {
'use strict';
var CC = root.WidgetCC, NotYet = root.WidgetCCConvert.NotYet;
var FRAME = 'a board\u2019s focusFrame that travels and leaves: a second focusFrame on the same component moves its frame (frame.to), and a move takes it away (unfocusFrame); today each focusFrame on a board makes a new frame and none is removed, so a part pointed at a second time, or a frame lifted before the picture changes, would stack frames';
function flat(inp) { var o = {}; ['maths', 'visual', 'labels', 'start', 'taps'].forEach(function (g) { Object.assign(o, (inp || {})[g] || {}); }); return o; }
function parts(p) { return p.cut_pattern === 'rows × columns grid' && p.rows && p.cols ? p.rows * p.cols : isDiagrid(p) ? 2 * p.rows * p.cols : isRounds(p.stages) ? p.stages.reduce(function (a, b) { return a * b; }, 1) : p.denominator || 0; }
/* a whole cut in rounds (stages [4, 2]: quarters, then each quarter in two): round r cuts every k-th score line, k the parts still to come */
function roundEvery(st, r) { var k = 1; for (var i = r; i < st.length; i++) k *= st[i]; return k; }
function isRounds(st) { return Array.isArray(st) && st.length > 1 && st.every(function (x) { return typeof x === 'number'; }); }
/* how many pieces a whole stands in: one uncut, the rounds' parts so far multiplied (stages [3, 2] after one round: 3), all its parts once cut */
function piecesNow(p, S) { if (S.cut) return parts(p) || 1; if (!isRounds(p.stages) || !S.round) return 1; return p.stages.slice(0, S.round).reduce(function (a, b) { return a * b; }, 1); }
/* a bar whose parts are narrower than a tap target as Content Canvas lays it out: a bar's part is 400 / parts of its units (Content
   Canvas, limit:fraction.part-size), scaled 1.5 into layout S01's model slot, against the band's hit target, 56 (limits fit.hit, band:middle) */
function narrowBar(P) { return !!P && P.comp && P.comp.component === 'variant:fraction.bar' && ((P.comp.values || {}).square ? 216 : 400) / (P.n || 1) * 1.5 < 56; }
/* a cut of many parts bounded in time (AI proposed, KIT.128, 4 Dec 2026): where a move's acts cut more than 3 lines, the step plays them
   paced (cc08-ai pace: Content Canvas's motion tokens set on the board for the step, about 2.4 s whatever the parts), then unpaced */
function paced(list, P) {
  var c = 0, rc = 0; (list || []).forEach(function (a) { if (a && a.interaction === 'interaction:fraction.slice') { var k = +((a.args || {}).every) || 1, round = P.comp.component === 'variant:fraction.circle';
    c = Math.max(c, Math.floor(P.n / k) - (round ? 0 : 1)); }
    // wholes side by side: each whole of the chart cut (fraction.cut on its row), its lines counted together
    if (a && a.interaction === 'interaction:fraction.cut' && P.W) { var rw = P.W.rows[+((a.args || {}).row) || 0]; rc += rw ? rw.d - 1 : 0; } });
  c = Math.max(c, rc);
  return c > 3 ? [{ ai: 'pace', cuts: c, when: 'before' }].concat(list, [{ ai: 'unpace' }]) : list;
}
/* the parts numbered or counted, bounded in time and legible (AI proposed, KIT.128): each label's beat is Content Canvas's --cc-beat
   (450 ms) shared over about 2.4 s, never under --cc-stagger (70 ms); past 12 parts a label stands on every fifth part and the last, a
   running total, since a numeral on each of 24 to 48 thin parts cannot be read */
function countMoves(list, n, part) {
  part = part || 'cell'; var beat = Math.max(70, Math.min(450, Math.round(2400 / Math.max(1, list.length))));
  if (list.length <= 12) { var one = { component: 'model', move: 'move:countBadge', part: part, args: { side: 'auto', beat: beat } }; if (part === 'cell') one.index = list; return [one]; }
  var at = list.filter(function (_, j) { return (j + 1) % 5 === 0 || j === list.length - 1; }), b2 = Math.max(70, Math.min(450, Math.round(2400 / at.length)));
  // each a running total: the one before it leaves, so only the last stays (B035: G4 Q869's strip kept 5 and 10 beside 14)
  return at.map(function (i) { return { component: 'model', move: 'move:countBadge', part: part, index: [i], args: { side: 'auto', start: list.indexOf(i) + 1, beat: b2, running: true } }; });
}
/* the bottom number is counted outside the figure, the top number inside it (review of 11 Dec 2026; G4 Q772, Q218, Q58, as Q855's strip):
   on a circle, or a grid cut corner to corner, a count of every part in Step by step or On your own stands outside (Content Canvas
   countBadge side outside). See it done keeps its own order */
function outsideAll(list, p, P, ctx) {
  var round = P.kind === 'whole' && !P.row && p.shape === 'circle', tri = P.kind === 'shape' && isDiagrid(p);
  if (/^see/.test(ctx.where || '') || !(round || tri)) return list;
  return list.map(function (a) { return a && a.move === 'move:countBadge' && a.part === 'cell' && (!a.index || a.index.length === P.n) ? Object.assign({}, a, { args: Object.assign({}, a.args, { side: 'outside' }) }) : a; });
}
/* B008 (a fraction is read off in a fixed order: cut, colour, number every part 1 to n round the whole, then count the asked parts 1 to k
   inside them): one whole in 2 to 12 equal parts, a circle or a strip, whose numbers can stand outside it. A grid, a row of wholes, a sheet
   or unequal parts keep their own counting */
function readsOff(p, P) { return !!P && P.kind === 'whole' && !P.row && !P.rounds && !P.roundSheet && !p.cut_at && !p.paper && (p.shape === 'circle' || p.shape === 'strip') && P.n >= 2 && P.n <= 12; }
function placed(list, side) { return list.map(function (a) { return Object.assign({}, a, { args: Object.assign({}, a.args, { side: side }) }); }); }
/* the parts of the open sheet: its columns, doubled by each crease */
/* the coloured parts of the open sheet, numbered as Content Canvas's sheet.grid numbers its parts (row by row, from 0): a fold along
   doubles the columns, a fold across the rows (alternate: along, then across, …); the coloured columns are the first taken, doubled by
   each fold along */
function sheetGrid(p, S, P) { var k = S.creases || 0, al = 0, ac = 0; for (var i = 0; i < k; i++) { if (p.fold_way === 'across' || (p.fold_way === 'alternate' && i % 2)) ac++; else al++; }
  return { cols: (P.n || 1) * Math.pow(2, al), rows: Math.pow(2, ac), lit: Math.max(0, Math.min(P.n || 1, +p.taken || 0)) * Math.pow(2, al) }; }
function sheetColoured(p, S, P) { var g = sheetGrid(p, S, P), out = []; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.lit; c++) out.push(r * g.cols + c); return out; }
function sheetParts(P, S) { return (P.n || 1) * Math.pow(2, S.creases || 0); }
function first(k) { var a = []; for (var i = 0; i < k; i++) a.push(i); return a; }
function idx(s) { return +String(s).replace(/\D/g, ''); }
/* a group's hue on a food whose own colour is that hue (AI proposed, KIT.128, 13 Dec 2026; G4 NEW-G4-796.3-R10: corn's gold slices on a
   gold pizza read as the pizza itself): the first hue of Content Canvas's cut-shape tints no other group takes, in an order that stands
   apart from the food (teal, grape, azure, pink), so a part coloured never looks like a part left as the food. The foods' own hues are
   Content Canvas's (canvas.js MATERIAL_STROKE); Design approves or replaces the order */
var FOOD_HUE = { chocolate: 'cocoa', pizza: 'gold', cake: 'pink', chapati: 'cocoa', roti: 'cocoa', chikki: 'cocoa', dhokla: 'gold', barfi: 'gold' };
var APART = ['teal', 'grape', 'azure', 'pink'];
function groupHue(p, g) {
  var c = g && g.colour; if (!c) return c; var food = FOOD_HUE[p && p.texture]; if (!food || c !== food) return c;
  var taken = (p.groups || []).map(function (x) { return x && x.colour; });
  return APART.filter(function (h) { return h !== food && taken.indexOf(h) < 0; })[0] || c;
}
function hueOf(c) { return c || null; }   // the question's colour, passed to Content Canvas as it is: Content Canvas refuses a hue it has not
var TOOLS = { 'Knife': 'knife', 'Pizza wheel': 'wheel', 'Scissors': 'scissors' };
/* the cutting tool the question names; with none, Content Canvas chooses it from the material (tool:'auto': pizza the wheel, paper or card
   scissors, else the knife) */
function cutArgs(p, a) { a = a || {}; a.tool = TOOLS[p.tool] || 'auto'; return a; }
/* the whole's material (KIT.127, 4 Dec 2026: a thing's look is Content Canvas's): the record's texture is taken only when Content Canvas
   already has it as a sample of the component's material (its vocabulary, WidgetCC.samples); otherwise Content Canvas's own default
   stands (plain for a fraction model, paper for a sheet). No food is mapped to a material and the widget keeps no list */
function material(p, type) {
  var t = p && p.texture; if (!t || t === 'plain') return null;
  return CC.samples(type || 'fraction', 'material').indexOf(t) >= 0 ? t : null;
}
function toList(v, n) { if (Array.isArray(v)) return v; var a = []; for (var i = 0; i < n; i++) a.push((v || {})[i] != null ? String(v[i]) : ''); return a; }
// the shares a move names (on "g1,g2", or "g1, rest"): each its own; one, or none, as named
/* write · by its size (name "by_size"; ai_proposed, KIT.128, 6 Dec 2026; the audit on G4 Q120, by KNOWS.md: M07-A03 comes before the M09
   acts teach 2/4 = 1/2): a share named by how much of the whole it is, its parts' sizes added and put in simplest form (Samina's two
   quarters: 1/2), never by counting its parts (2/4). Without it, write counts the parts, as before */
function gcd(a, b) { return b ? gcd(b, a % b) : Math.abs(a); }
function simplest(n, d) { var g = gcd(n, d) || 1; return (n / g) + '/' + (d / g); }
function sizeOf(shares, list) { var n = 0, d = 1; for (var i = 0; i < list.length; i++) { var s = shares[list[i]]; if (!s) return null; n = n * s[1] + s[0] * d; d = d * s[1]; } return list.length ? simplest(n, d) : null; }
function bySize(m) { if (m.name == null || m.name === 'by_parts') return false; if (m.name === 'by_size') return true; throw NotYet('write name ' + JSON.stringify(m.name) + ': by_size (how much of the whole) or by_parts (the parts counted, the default)'); }
/* a whole cut in rounds (a bar): the first round's big pieces, each its small pieces' places, once a later round has cut them; and the
   words of the groups given coloured, each on its parts (ai_proposed, KIT.128, 7 Dec 2026; M05-A07 g6, G4 Q533's bar and Rani's pieces) */
function roundMarks(p, P, S) {
  if (!P.rounds || P.comp.component === 'variant:fraction.circle' || (S.round || 0) < 2 && !S.cut) return [];
  var k = P.n / (+p.stages[0] || 1), groups = []; for (var j = 0; j < +p.stages[0]; j++) { var g = []; for (var i = j * k; i < (j + 1) * k; i++) g.push(i); groups.push(g); }
  var out = k > 1 && +p.stages[0] > 1 ? [{ ai: 'bigPieces', groups: groups, opening: true, when: 'before' }] : [], on = startShaded(p);
  (p.groups || []).forEach(function (g) { var ps = (g.parts || []).map(Number); if (g.words && ps.length && ps.every(function (i) { return on.indexOf(i) >= 0 && i < P.n; })) out.push({ ai: 'groupWord', word: String(g.words), parts: ps, opening: true, when: 'before' }); });
  return out;
}
/* the last round's halves, each pair (fold on r<k>, k the last round, which halves its parts): on a bar, the small pieces 2j and 2j+1 */
function roundPairs(p, P, m) {
  var rk = /^r(\d+)$/.exec(String(m.on == null ? '' : m.on).trim()); if (!rk) return null;
  var st = p.stages || [], last = st.length, k = +rk[1];
  if (k !== last) throw NotYet(m.do + ' on round ' + k + ': a fold plays on the last round\u2019s cuts (r' + last + ')');
  if (P.recut) { if (!P.recut.pairs) throw NotYet(m.do + ' on r' + k + ': the last round must cut its parts in 2'); return { pairs: P.recut.pairs, axis: P.recut.pairAxis }; }
  if (!P.rounds || +st[last - 1] !== 2) throw NotYet(m.do + ' on r' + k + ': a fold on a round plays on a whole cut in rounds whose last round halves its parts');
  var pairs = []; for (var j = 0; j < P.n / 2; j++) pairs.push([2 * j, 2 * j + 1]); return { pairs: pairs, axis: 'x' };
}
function onList(on) { return on == null || on === '' ? [] : String(on).split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
function groupParts(p, on) {
  if (on === 'rest') { var inG = [].concat.apply([], (p.groups || []).map(function (x) { return (x.parts || []).map(Number); })), all = first(parts(p) || (p.tiles || []).length);
    return all.filter(function (i) { return inG.indexOf(i) < 0; }); }
  var g = (p.groups || [])[idx(on) - 1]; if (!g || !g.parts) throw NotYet('take on ' + on + ' with no parts'); return g.parts.map(Number); }
function startShaded(p) {   // the parts coloured as the question opens
  var out = [];
  if (p.coloured && p.groups) p.coloured.forEach(function (g) { var j = idx(g) - 1; ((p.groups || [])[j] || {}).parts && out.push.apply(out, p.groups[j].parts.map(Number)); });
  else if (p.opens_as === 'shaded' && Array.isArray(p.taken)) out = p.taken.map(Number);
  else if (p.opens_as === 'shaded' && typeof p.taken === 'number' && !p.folds && p.folds !== 0) out = first(p.taken);
  else if (p.shaded_n) out = first(p.shaded_n);
  return out;
}
function takenParts(p) { if (Array.isArray(p.taken)) return p.taken.map(Number); if (p.groups && p.groups.length === 1) return p.groups[0].parts.map(Number); return first(typeof p.taken === 'number' ? p.taken : 1); }

/* ---- the question's need, in Content Canvas's vocabulary, for its router ---- */
var ASKS = { cut: 'asks:make', take: 'asks:make', shade: 'asks:make', name: 'asks:name', write: 'asks:name', double: 'asks:name', compare: 'asks:compare',
  lay: 'asks:compare', spotlight: 'asks:compare', number: 'asks:find-number', count: 'asks:find-number', fold: 'asks:make', unfold: 'asks:make', copy: 'asks:make', gather: 'asks:make' };
function fracs(p) { return (p.fractions || [[1, 2], [1, 3]]).map(function (f) { return Array.isArray(f) ? { n: +f[0], d: +f[1] } : { n: 1, d: +f }; }); }
/* the need's whole is the question's shape (its geometry): which wholes are round is the router's (routes.json), never a list here */
function needOf(p) {
  var n = { grade: p.grade || 4, by: 'by:app', form: 'form:steps', gives: ['gives:whole-to-cut'], numbers: {} }, cp = p.cut_pattern, s = p.shape;
  // the question's own outline (from the library or its vertices), lines named on a whole, one whole cut at given places, or a round that
  // cuts only some parts again: a shape with cuts (visual-model:shape-with-cuts), its outline and cuts the AI layer's (cc08-ai, ai_proposed),
  // which answers Content Canvas's ask:books-outline; the need's whole is the outline traced, or the question's own shape
  if (shaped(p)) return Object.assign(n, { model: 'maths-model:part-whole', idea: 'idea:equal-parts', visual: 'visual-model:shape-with-cuts', whole: ai().whole(p) });
  if (p.wholes === 'side by side') return Object.assign(n, { model: 'maths-model:comparison', idea: 'idea:compare-fractions', asks: ['asks:compare'], gives: ['gives:chart-rows'],
    numbers: { denominators: fracs(p).map(function (f) { return f.d; }) } });
  if (s === 'own outline' || p.pieces || p.tiles || cp === 'rows × columns grid' || cp === 'corner to corner' || cp === 'the question’s own lines' || ['triangle', 'regular shape', 'ring'].indexOf(s) >= 0) {
    if (p.pieces) n.gives.push('gives:pieces');
    return Object.assign(n, { model: 'maths-model:part-whole', idea: cp === 'by folding' ? 'idea:halves-by-folding' : 'idea:equal-parts', whole: 'shape' });
  }
  // a round sheet folded (ai_proposed, KIT.128): Content Canvas's sheets are strips, cards and squares, so the sheet is the round whole
  // Content Canvas draws (fraction.circle, its sectors the creases' parts) and the folding is the AI layer's (cc08-ai foldRound)
  if (roundSheet(p)) return Object.assign(n, { model: 'maths-model:part-whole', idea: 'idea:fraction-of-whole', asks: ['asks:make'], whole: 'circle',
    numbers: { numerator: Math.max(1, takenParts(p).length), denominator: p.denominator || 4 } });
  if (cp === 'by folding') return Object.assign(n, { model: 'maths-model:part-whole', idea: 'idea:halves-by-folding', verb: 'verb:fold', visual: 'visual-model:folded-paper',
    numbers: { numerator: Math.max(0, takenParts(p).length), denominator: p.denominator || 2 } });
  return Object.assign(n, { model: 'maths-model:part-whole', idea: 'idea:fraction-of-whole', asks: ['asks:make'],
    whole: s, numbers: { numerator: Math.max(1, takenParts(p).length), denominator: parts(p) || 4 } });
}
/* a package move Content Canvas's vocabulary names otherwise: spotlight (light only the wholes named) is verb:focus; the move that realises it
   on the composed component is Content Canvas's (moveFor): move:rest on a circle, move:focusFrame on a bar or a chart */
var VERBS = { spotlight: 'focus', foldcut: 'fold', flippart: 'fold', foldshapes: 'fold', foldpart: 'fold', gridcut: 'cut', diagcut: 'cut', foldrow: 'fold', foldround: 'fold', foldpair: 'fold', cutbychild: 'cut', joindots: 'cut', takesheet: 'take',
  dots: 'open', kcut: 'cut', gcut: 'cut', had: 'copy', layhad: 'lay', row: 'open', another: 'copy', light: 'focus', together: 'gather', halve: 'write', verdict: 'judge', rest: 'write', resize: 'copy', tapcount: 'count', layturn: 'lay' };   // an option's own id: its move's verb
/* the options of the moves list played by their own ids: the verb each plays, and its on when the call gives none (foldcut, flippart: the
   first cut; foldrow, foldpair: every whole; foldround: in half once more) */
var OPTION_VERB = { foldcut: ['fold', '0'], flippart: ['fold', '0'], foldshapes: ['fold'], foldpart: ['fold', '0'], gridcut: ['cut'], diagcut: ['cut'], foldrow: ['fold'], foldround: ['fold'], foldpair: ['fold'], cutbychild: ['cut'], joindots: ['cut'], takesheet: ['take'] };
function optionMove(m) { var o = m && OPTION_VERB[m.do]; if (!o) return m; var x = Object.assign({}, m, { do: o[0] }); if (x.on == null && o[1] != null) x.on = o[1]; return x; }
/* a square drawn square (gap 3; AI proposed, KIT.128): Content Canvas's router gives one square whole a fraction.bar, which has no aspect
   and draws it as a long bar. A square in equal strips, with nothing a bar alone plays, is drawn as Content Canvas's cut shape (figure
   cut-shape, outline square) cut at its equal places (cut_at, upright): every move it plays (open, cut, take, shade, number, count, write,
   spotlight, focus, judge, fold, check, lay, and the layer's had, layhad, row, dots, light, verdict) plays there, and its copies (the ways
   had, a row to pick) are square too. A child who cuts the square (a step's own cut) keeps the bar's tap-to-cut */
var SQUARE_MOVES = ['open', 'cut', 'take', 'shade', 'number', 'count', 'write', 'spotlight', 'focus', 'judge', 'fold', 'unfold', 'check', 'lay', 'had', 'layhad', 'row', 'dots', 'light', 'verdict', 'kfold', 'tapcount', 'layturn'];
function squareAsShape(o, call) {
  if (o.shape !== 'square' || (o.wholes && o.wholes !== 'one') || (o.cut_pattern && o.cut_pattern !== 'across in strips') || o.cut_at || o.stages || o.fold_lines || o.outline || o.vertices || o.zigzag) return;
  var n = +o.denominator || 0; if (!(n >= 2 && n <= 12)) return;
  var ok = true, steps = (call && call.steps) || [];
  [].concat(steps.map(function (s) { return [].concat(s.opens || [], s.play || []); }), (call && call.see_it_done) || [], (call && call.own_reply) || []).forEach(function (l) { (l || []).forEach(function (m) { if (m && SQUARE_MOVES.indexOf(optionMove(m).do) < 0) ok = false; }); });
  steps.forEach(function (s) { [].concat(s.play || [], s.unplayed || []).forEach(function (m) { if (m && /cut/.test(m.do || '')) ok = false; }); });   // the child's own cut
  if (!ok) return;
  o.cut_at = []; for (var k = 1; k < n; k++) o.cut_at.push(k / n); o.cut_way = 'upright'; o.square_shape = true;
}
/* a square of one whole in equal strips that the cut shape does not draw (squareAsShape): drawn as the bar's own square, so every move a bar plays plays on it
   (the child's own cut, tap to colour, the number, See it done's cuts made together) and the picture is a square, not a long bar (B096; G4 Q871) */
function squareBar(o, n) {
  return o.shape === 'square' && !o.square_shape && (!o.wholes || o.wholes === 'one') && (!o.cut_pattern || o.cut_pattern === 'across in strips') && !o.cut_at && !o.stages && !o.fold_lines && !o.outline && !o.vertices && !o.zigzag && n >= 2 && n <= 12;
}
/* a round sheet that folds: in half, and in half again (2, 4 or 8 parts), opened to show its creases */
function roundSheet(p) { return !!p && p.cut_pattern === 'by folding' && p.wholes !== 'side by side' && p.paper === 'round'; }   // paper round: the sheet is round
function foldsFor(n) { return n === 2 ? 1 : n === 4 ? 2 : n === 8 ? 3 : 0; }
function shaped(p) { return !!(p && ((Array.isArray(p.row) && p.row.length) || (p.wholes !== 'side by side' && ((p.shape === 'own outline' && (p.outline || p.vertices)) || (Array.isArray(p.fold_lines) && p.fold_lines.length)
  || (Array.isArray(p.cut_at) && p.cut_at.length) || (Array.isArray(p.stages) && p.stages.some(function (x) { return x && typeof x === 'object'; })) || isGrid(p) || isDiagrid(p) || (p.zigzag && typeof p.zigzag === 'object') || (p.shape_parts && typeof p.shape_parts === 'object'))))); }
/* a grid on one whole (cut_pattern rows × columns grid: G4 Q647's square cake in 2 x 2), which Content Canvas's router refuses (route:refuse-
   shape-cuts): drawn as a cut shape (figure · cut-shape), its upright and level cuts given (ai_proposed, KIT.128, 5 Dec 2026) */
function isGrid(p) { return !!p && p.cut_pattern === 'rows \u00d7 columns grid' && +p.rows >= 1 && +p.cols >= 1 && +p.rows * +p.cols >= 2 && ['rectangle', 'square', 'strip'].indexOf(p.shape) >= 0; }
/* a grid whose every square is cut corner to corner into two triangles (cut_pattern corner to corner with rows and cols, as Design's widget
   names it: "every grid cell cut corner to corner (rows × columns × 2 parts)", at most 20 cells; G4 Q58),
   which Content Canvas refuses: drawn by the layer as a cut shape given its triangles as pieces (cc08-ai diagrid; ai_proposed, KIT.128, 6 Dec 2026) */
var DIAGRID = 'corner to corner';
function isDiagrid(p) { return !!p && p.cut_pattern === DIAGRID && +p.rows >= 1 && +p.cols >= 1 && +p.rows * +p.cols <= 20 && ['rectangle', 'square', 'strip'].indexOf(p.shape) >= 0; }
function ai() { if (!root.CC08AI || !root.CC08AI.shaped) throw NotYet('cc: ask:books-outline: the question\u2019s outline and cuts are drawn by widget/cc/cc08-ai.js, which is not loaded here'); return root.CC08AI; }
function refusal(f) { return 'cc: ' + (f.ask ? f.ask + ': ' : '') + f.reason + (f.rule ? ' (' + f.rule + ')' : ''); }
function routed(need) { var r = CC.route(need); if (!r.choice) throw NotYet(refusal(r.refusal)); return r; }
/* a move routed as its own need (its verb, what it asks, who acts): the component composed must be among the router's candidates */
function routeMove(p, m, ctx, offer) {
  var need = needOf(p), st = ctx.step, learner = st && st.learner && /\.play$/.test(ctx.where || '') && ctx.at === 0 && m.do !== 'tapcount';   // a count by the child is the layer's (tapCountStep): routed as the app's count
  need.verb = 'verb:' + (VERBS[m.do] || m.do); if (ASKS[m.do]) need.asks = [ASKS[m.do]];
  if (learner) { need.by = 'by:learner'; if (st.answer && st.answer !== 'answer:on-model') need.answer = st.answer; }
  var r = CC.route(need);
  if (!r.choice) throw NotYet(refusal(r.refusal));
  if (!r.candidates.some(function (c) { return c.offer === offer; })) throw NotYet('cc: route: ' + m.do + (learner ? ' by the child' : '') + ' routes to ' + r.choice.offer + ', not to ' + offer + ' the question is composed on');
}
function stateOf(ctx) { var f = /^see/.test(ctx.where || '') ? 'see' : 'steps', s = (ctx.cc08 = ctx.cc08 || {}); return s[f] = s[f] || { built: false, cut: false, round: 0, shaded: [] }; }

/* ---- wholes side by side: one strip-stack, a row for each whole (as routed) ---- */
function wholes(p) {
  var fs = fracs(p);
  var circle = p.shape === 'circle', cols = p.colours || {}, sizes = p.sizes || {}, une = p.unequal_cuts || {};
  var rows = fs.map(function (f, k) { var r = { d: f.d }; if (circle) r.shape = 'circle'; if (sizes[k] != null) r.size = +sizes[k]; if (une[k]) r.at = une[k];
    if (hueOf(cols[k])) r.hue = cols[k];
    // each whole's own words beside it (whole_words: G4 Q1's Leaf, House, Heart, Pie, Star), a row's label (up to 24 letters)
    var ww = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words[k] : null; if (ww != null && String(ww).trim()) r.label = String(ww).slice(0, 24);
    return r; });
  var off = [], o = 0; rows.forEach(function (r) { off.push(o); o += r.d; });
  // every chart opens on its wholes uncut and uncoloured (the user, 3 Dec 2026); the cut and the shares are built on screen. A whole the
  // question makes as a copy of the first waits off the chart (waiting) until it is copied (copyRow): all but the first when it opens as one whole
  // A copy is the same whole: a whole copied in takes the size of the first, whatever size the call gives it (G4 Q381's copy of the smaller
  // cake is that cake), so copyRow is never asked to copy a whole into one of another size
  var waiting = (p.opens_as === 'one whole' ? first(rows.length).slice(1) : (p.copied || []).map(Number)).filter(function (k) { return k > 0 && k < rows.length; });
  waiting.forEach(function (k) { if (rows[0].size != null) rows[k].size = rows[0].size; else delete rows[k].size; });
  var mat = material(p, 'fraction');
  var values = { rows: rows, labels: p.names_written ? 'unit' : 'none', uncut: first(rows.length), shaded: [] };
  // circles side by side, each as wide as the board allows, so a piece of the circle cut into 12 is at least 44 px to tap (B132; G4 Q686's three
  // circles stood one under another, 23 px a slice): two to four circles with no name beside them (a name takes the width a circle needs)
  // letters_across: wholes named by a letter each (pizza A, B, C) stand in the row too, each letter over its own whole, so the words never
  // name a whole by its place on the page (QUESTION.57; Admin on G4 Q815, 15 Dec 2026; AI proposed, KIT.128). A letter takes little width.
  // written by the layer over each whole (wholeLetters), so the chart draws no name beside it
  var lettered = letters(p, rows.length); if (lettered) rows.forEach(function (r) { delete r.label; });
  if (circle && rows.length >= 2 && rows.length <= 4 && !rows.some(function (r) { return r.label; })) values.lay = 'row';
  if (waiting.length) values.waiting = waiting;
  if (mat) values.material = mat;
  if (p.hue) values.hue = p.hue;
  return { fs: fs, rows: rows, off: off, values: values, circle: circle, waiting: waiting };
}
/* letters_across: each whole named by one capital letter (whole_words) -> the letters by place, else null */
function letters(p, n) {
  if (p.letters_across !== true) return null; var ww = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words : {}, out = [];
  for (var k = 0; k < n; k++) { var t = ww[k] == null ? '' : String(ww[k]).trim(); if (!/^[A-Z]$/.test(t)) throw NotYet('letters_across: whole_words names each whole by one capital letter, A, B, C (whole ' + k + ': ' + JSON.stringify(t) + ')'); out.push(t); }
  return out;
}
function lettersAct(p, P) { var ls = P.kind === 'wholes' ? letters(p, P.W.rows.length) : null; return ls ? [{ ai: 'wholeLetters', letters: ls, opening: true, when: 'before' }] : []; }
function rowsOn(on, p, n) {   // the rows a move names: a whole (3), a list (4,5), a pair by its name (B), or none (every row)
  if (on == null || on === '') return null;
  var pair = (p.pairs || []).filter(function (x) { return x.name === on; })[0]; if (pair) return pair.wholes.slice();
  return String(on).split(',').map(Number).filter(function (k) { return k >= 0 && k < n; });
}

/* ---- traces, generated from the widget's derivation file (CBFDW08.derives.json, beside this file; tools/cc_widgets.mjs loads it as
   def.derives): the act the question serves (its method and act, or its method alone), the step of that act a move plays, and why ---- */
function servesOf(D, item) {
  var S = (D && D.serves) || [], acts = Array.isArray((item || {}).act) ? item.act.filter(function (a) { return a && a.method; }) : [];
  var hit = acts.map(function (a) { return S.filter(function (e) { return e.method === a.method && e.act === a.id; })[0]; }).filter(Boolean);
  if (hit.length) return hit;
  return [].concat((item || {}).method || []).map(function (m) { return S.filter(function (e) { return e.method === m && e.act === 'none'; })[0]; }).filter(Boolean);
}
function howOf(h) { return !h ? '' : h.router ? 'router: ' + h.router : h.fn ? 'fn ' + h.fn + (h.uses ? '(' + h.uses.join(', ') + ')' : '') : h.expr !== undefined ? 'expr ' + JSON.stringify(h.expr) : h.runtime !== undefined ? 'runtime ' + JSON.stringify(h.runtime) : h.setting ? 'setting ' + h.setting : h.map ? (h.from || '') + ' mapped' : h.from ? 'from ' + h.from : h.fixed !== undefined ? 'fixed: ' + JSON.stringify(h.fixed) + (h.reason ? ' (' + h.reason + ')' : '') : h.default_kept ? 'Content Canvas default kept: ' + h.default_kept : ''; }
/* the Content Canvas acts each widget move plays, by their ids in the derivation file (steps.<id>.acts.<id>); a move that writes text
   sets text.label, a chart's names its labels */
var MOVE_ACTS = { given: ['build', 'given-shade'], cut: ['cut', 'slice'], take: ['take', 'point'], shade: ['shade'], name: ['name'], compare: ['compare', 'compare-lay'], double: [],
  lay: ['lay'], spotlight: ['focus'], number: ['number'], count: ['count'], copy: ['copy'], fold: ['fold', 'unfold'], unfold: ['unfold'] };
var ACT_ID = { 'move:focusFrame': 'focus', 'move:rest': 'focus', 'move:countBadge': 'count', 'interaction:fraction.layOn': 'lay' };
var MOVE_TEXT = { write: 'text.label', name: 'components.model.values.labels', gather: '' };
function withWhy(list, k, D, item) {
  // the step of the act that plays move k: one whose acts include the move's act ids, or that sets its text, or the widget's own step for a
  // move no act step names (its id is the move, act_step none)
  var ids = MOVE_ACTS[k] || [], txt = MOVE_TEXT[k], step = null;
  var mine = function (s) { return function (x) { var t = String(x.target); return ids.some(function (a) { return t.indexOf('steps.' + s.id + '.acts.' + a) === 0; }) || (txt && t === txt) || (txt === '' && t === 'steps.' + s.id); }; };
  var find = function (E) { E.some(function (e) { step = (e.steps || []).filter(function (s) { return s.id === k || (s.derives || []).some(mine(s)); })[0]; return !!step; }); };
  find(servesOf(D, item)); if (!step) find((D && D.serves) || []);   // On your own's printed picture (def.given) knows no act: the widget's own step for the move
  var d = step && ((step.derives || []).filter(mine(step))[0] || (step.derives || [])[0]);
  var at = step && step.act_step !== 'none' ? ' (act step ' + step.act_step + (step.note ? ', ' + step.note.split('; ')[0] : '') + ')' : '';
  (list || []).forEach(function (a) { if (!a || typeof a !== 'object' || a.trace !== undefined) return;
    var aid = ACT_ID[a.move || a.interaction || ''], own = aid && step && (step.derives || []).filter(function (x) { return String(x.target).indexOf('steps.' + step.id + '.acts.' + aid) === 0; })[0], x = own || d;
    a.trace = x ? { delivers: (x.why || '') + at, usage: x.kind + ': ' + howOf(x.how) } : 'untraced: CBFDW08.derives.json has no step for move ' + k + ' on this act'; });
  return list;
}
/* the question's printed picture (item.figure: a question made before the cutover keeps it as On your own's picture, WORK.28), read as the
   state the widget's whole stands in: every form opens on it as a still, as printed (PIC.7, OWN.15; the user, 4 Dec 2026: "If the original
   question itself has an associated image, that image should be rendered as is"). A question with no printed picture gets null: On your own
   shows none, and Step by step and See it done build the picture from the whole (before). Content Canvas's own values, nothing drawn here:
   a whole cut is {whole: false, parted: true} as fraction.slice leaves it, a round cut is its score lines (cuts), a chart's rows cut leave
   uncut, a sheet is coloured and creased as it lies opened */
function printedState(f, p, P) {
  // a figure that only describes the picture (G4 Q64's {kind: 'cc', description}, no values) prints nothing: it is a question with no printed
  // picture, so the givens are built (before). Read as printed, it left the whole uncut, its words never brought in and its parts taking
  // no tap (Content Canvas shades by hand only a whole in its parts: bindShade skips values.whole); AI Agent, 4 Dec 2026
  if (!f || typeof f !== 'object' || !f.values || typeof f.values !== 'object') return null;
  var v = f.values || {}, given = v.given, keys = function (gs, all) { var out = []; (gs || []).forEach(function (g) { if (all || g.printed) (g.keys || []).forEach(function (k) { if (out.indexOf(+k) < 0) out.push(+k); }); }); return out; };
  if (P.kind === 'sheet') { var st = v.start || [], cr = +v.before || 0; return { values: { coloured: +st[0] || 0, creases: cr }, seed: { cut: true, creases: cr } }; }
  if (P.kind === 'wholes') { var W = P.W, cut = given === 'cut' || given === 'shaded';
    if (!cut) return { values: {}, seed: {} };
    var sh = []; if (given === 'shaded') first(W.rows.length).forEach(function (k) { if (W.waiting.indexOf(k) < 0) sh = sh.concat(shareOf(W, k)); });
    return { values: { uncut: W.waiting.slice(), shaded: sh }, seed: { chart: { uncut: W.waiting.slice(), shaded: sh.slice() } } }; }
  var n = P.n, r = typeof given === 'number' ? given : (given === 'cut' || given === 'shaded') ? Infinity : 0;
  if (!r) return { values: {}, seed: {} };
  var out = { values: {}, seed: { cut: true } };
  if (P.rounds && r < p.stages.length) { var k = roundEvery(p.stages, r), circle = P.comp.component === 'variant:fraction.circle';
    out.values = { whole: true, cuts: first(n).filter(function (i) { return (circle || i > 0) && i % k === 0; }) }; out.seed = { cut: false, round: r }; }
  else { out.values = { whole: false, parted: true, cuts: [] }; if (P.rounds) out.seed.round = p.stages.length; }
  var sh2 = given === 'shaded' ? (keys(v.groups, true).length ? keys(v.groups, true) : (Array.isArray(v.taken) ? v.taken.map(Number) : [])) : keys(v.groups, false);
  sh2 = sh2.filter(function (i) { return i >= 0 && i < n; });
  if (sh2.length) { out.values.shaded = sh2; out.seed.shaded = sh2.slice(); }
  var w = namesOf(p, n); if (w) { var nf = nameFit(P, out.values, w); if (nf.names) out.values.names = nf.names; out.seed.named = true;
    if (nf.beside.length) out.seed.beside = { names: w, parts: nf.beside }; }   // a name too wide for its part: written beside it as each form opens (before1)
  return out;
}
/* the givens a question with no printed picture opens on, settled in the first frame (AI proposed, KIT.128; Admin, 4 Dec 2026: a given cut
   is never replayed by a knife): a whole given cut (opens_as cut or shaded, or not set) stands in its parts, a round given so far stands
   with its cuts, the parts given coloured coloured, the words on its parts; wholes side by side given cut or shaded stand so. A folded
   sheet and a round sheet keep their folds played on screen (the folding is the story) */
function givenState(p, P) {
  if (P.kind === 'wholes') { var ow = p.opens_as || 'whole'; return ow === 'cut' || ow === 'shaded' ? printedState({ values: { given: ow } }, p, P) : null; }
  var opens = p.opens_as == null ? 'cut' : p.opens_as;
  // a folded sheet: its given colour and the folds made before the question stand settled, the creases in place (gap 5: a sheet opened
  // blank and its colour came in; only a fold a step plays is played)
  if (P.kind === 'sheet') { var fb0 = +p.folds_before || 0, col = opens === 'whole' ? 0 : (+p.taken || 0); if (!fb0 && !col) return null;
    return printedState({ values: { start: [col, P.n], before: fb0 } }, p, P); }
  // a round sheet: opened at its creases, its given colour on (NEW-G4-791.3-S7: its folds_before played about 5 s in every form); the
  // creases are drawn still as the board opens (cc08-ai creases, opening)
  if (P.roundSheet) { var fb = Math.min(+p.folds_before || 0, foldsFor(P.n)); if (!fb) return null; var cut = Math.pow(2, fb) >= P.n, sh = cut && opens === 'shaded' ? startShaded(p).filter(function (i) { return i < P.n; }) : [];
    return { values: sh.length ? { shaded: sh } : {}, seed: { cut: cut, creases: fb, shaded: sh.slice() } }; }
  if (P.kind !== 'whole' || opens === 'whole' || opens === 'one whole') return null;
  var r = P.rounds ? Math.max(1, Math.min(p.stages_cut || p.stages.length, p.stages.length)) : 'cut', out = printedState({ values: { given: r } }, p, P);
  if (!out) return null;
  var sh = (out.seed.cut || out.seed.round) ? startShaded(p).filter(function (i) { return i >= 0 && i < P.n; }) : [];
  if (sh.length) { out.values.shaded = sh; out.seed.shaded = sh.slice(); }
  return out;
}
/* an option's picture at rest: its inputs' opening, and the moves it rests after (call.options[].rest: shade, unfold), read as a printed state */
function optionStill(q, P, rest) {
  var did = function (k) { return (rest || []).some(function (m) { return m && m.do === k; }); }, o = q.opens_as;
  if (P.kind === 'sheet') return printedState({ values: { start: [o === 'shaded' ? +q.taken || 0 : 0, P.n], before: (+q.folds_before || 0) + (rest || []).filter(function (m) { return m && m.do === 'unfold'; }).length } }, q, P);
  var given = did('shade') || did('take') || o === 'shaded' ? 'shaded' : did('cut') || o === 'cut' ? 'cut' : null;
  return given ? printedState({ values: { given: given, taken: Array.isArray(q.taken) ? q.taken : undefined, groups: (q.groups || []).map(function (g) { return { keys: g.parts }; }) } }, q, P) : null;
}
/* the named pure functions the derivation file cites (CBFDW08.derives.json fns): same inputs, same output, no drawing, no geometry
   Content Canvas owns. tools/cc_widgets.mjs refuses a fn the file names and this table lacks, and one here the file never names */
var FNS = { partsNamed: function (p, P, on) { return partsNamed(p, P, on); }, needOf: needOf, material: material, partsOf: parts, roundEvery: roundEvery, isRounds: isRounds, startShaded: startShaded, takenParts: takenParts, groupParts: groupParts,
  shares: fracs, smallerShare: smallerShare, layArgs: layArgs, cutTool: cutArgs, namesOf: namesOf, rowsOn: rowsOn,
  acceptedOn: acceptedOn, nameChain: chain, shareOf: shareOf, wholes: wholes, tapColoured: tapColoured, countedParts: countedParts, signedShares: signedShares, laterWrite: laterWrite, layNamed: layNamed, actNamed: actNamed, tapCount: tapCount, optionStill: optionStill,
  printedState: printedState };
CC.register('CBFDW08', {
  fns: FNS,
  // a See it done card's hue that names a group drawn in another hue (groupHue: a group on a food of its own hue) takes the group's hue
  // drawn, so the card and its parts keep one colour (SEE: one colour ties the words to the parts)
  seeHue: function (p, hue) { var g = ((p && p.groups) || []).filter(function (x) { return x && x.colour === hue; })[0]; return g ? groupHue(p, g) : hue; },
  name: 'CC · A whole in parts', package: 'A whole in parts', replaces: ['CBFDW01', 'CBFDW02', 'CBFDW03', 'CBFDW04'],
  proves: 'A fraction is some of the equal parts of one whole: one whole, or two side by side, cut, coloured or compared.',
  /* the Content Canvas components the router gives this widget's questions (it routes folding to sheet.flat / sheet.strip, and a drawn
     shape nowhere: those questions wait on the router's asks); tools/cc_widgets.mjs --manifest writes their values from component-specs.json */
  uses: ['variant:fraction.circle', 'variant:fraction.bar', 'variant:fraction.strip-stack', 'variant:sheet.grid'],
  maps: {
    'Shape of the whole': ['the need\'s whole (the router picks circle or bar)'],
    'Texture and dressing: what the whole is and what is drawn on it': ['material', 'hue'],
    'The wholes: one, or side by side, each its own fraction and size': ['fraction.strip-stack rows (one row a whole), as routed'],
    'Wholes of different sizes': ['fraction.strip-stack rows[].size'],
    'Cut pattern': ['the need (a drawn shape, a grid or folding is routed by Content Canvas)'],
    'Denominator by folding: number of folds': ['sheet.grid: a fold, then its unfold (the crease stays)'],
    'Which way each fold goes': ['sheet.grid dir'],
    'Denominator: number of equal parts': ['denominator', 'fraction.strip-stack rows[].d'],
    'Where the cuts are': ['fraction.strip-stack rows[].at'],
    'Denominator in rounds: rounds of cuts': ['fraction.slice every: each round cuts every k-th line, k the parts still to come'],
    'Numerator: parts taken': ['shaded (built at the first step)', 'hues'],
    'Words on parts': ['fraction.name: the names fade in on the parts once the whole is cut'],
    'Write the rest': ['text slot label'],
    'Names in one row': ['text slot label'],
    'Fractions written at the start': ['fraction.strip-stack labels', 'text slots']
  },
  params: true,
  verbs: VERBS,
  paramsFrom: function (inp, call) { var o = flat(inp), cp = [];
    // the wholes some move brings in as a copy of the first (copy on a whole; copy alone: every whole after the first)
    [].concat((call && call.steps) || [], [{ play: [].concat.apply([], (call && call.see_it_done) || []) }]).forEach(function (st) {
      [].concat(st.opens || [], st.play || []).forEach(function (m) { if (m && m.do === 'copy' && m.on != null && cp.indexOf(+m.on) < 0) cp.push(+m.on); }); });
    if (cp.length && o.opens_as !== 'one whole') o.copied = cp.sort();
    // each option's own inputs and the state its picture rests in (call.options[]: inputs, rest), for the option pictures (formComposition)
    // (On your own's: those of the question's options, else of respond's; a step's own option pictures are its own, call.options[].where)
    var ow = function (re) { return ((call && call.options) || []).filter(function (x) { return x && re.test(x.where || ''); }); }, oo = ow(/^options\[\d+\]$/);
    if (!oo.length) oo = ow(/^respond\.options\[\d+\]$/);
    // each option's inputs read as the question's are (WidgetV2.fromToday: today's call → the widget's inputs)
    var V2 = root.WidgetV2, norm = function (inp) { var n = V2 && V2.fromToday(Object.assign({}, call, { inputs: inp, steps: [], see_it_done: [] })); return n ? n.inputs || {} : inp; };
    if (oo.length) o.options = oo.map(function (x) { return { inputs: norm(x.inputs || {}), rest: x.rest || [] }; });
    squareAsShape(o, call);
    return o; },
  /* On your own whose options are pictures (call.options): one choosable picture per option, as Content Canvas's router lays several pictures
     out (gives:several-pictures: S04 for three, S05 for four, each its letter under it), each the widget's own picture of that option's inputs
     at rest (optionStill). Every other form keeps the question's own picture (null) */
  formComposition: function (f, p) {
    if (f !== 'own' || !p || !Array.isArray(p.options) || p.options.length < 2) return null;
    var self = this, pics = p.options.map(function (o) { var q = Object.assign({}, self.defaults, flat(o.inputs)); return { q: q, P: self.plan(q), rest: o.rest }; });
    var need = JSON.parse(JSON.stringify(needOf(pics[0].q)));
    need.gives = (need.gives || []).concat(['gives:several-pictures']); need.numbers = Object.assign({}, need.numbers, { pictures: pics.length }); need.answer = 'answer:choose';
    var board = CC.board(need), slots = (board.components || []).filter(function (c) { return c.choosable; });
    if (slots.length !== pics.length) throw NotYet('cc: the router lays ' + slots.length + ' choosable pictures for ' + pics.length + ' option pictures');
    var comps = slots.map(function (c, i) { var x = pics[i];
      if (x.P.comp.component !== c.component) throw NotYet('cc: option ' + 'ABCDEF'[i] + ' is a ' + x.P.comp.component + ', the router\u2019s picture a ' + c.component);
      return Object.assign({}, c, { values: Object.assign({}, x.P.comp.values, (optionStill(x.q, x.P, x.rest) || {}).values || {}) }); });
    return { layout: board.layout, components: comps, text: board.text || [] };
  },
  layout: function () { return 'layout:S01'; },
  /* the widget's own parameters, in the package's words (group: maths, look, words, start, touch). `cc` names the Content Canvas value a
     parameter sets; the others feed the question's need, which Content Canvas routes */
  controls: [
    { key: 'wholes', group: 'maths', label: 'The wholes: one, or side by side', values: ['one', 'side by side'] },
    { key: 'denominator', group: 'maths', label: 'Denominator: number of equal parts (the bottom number)', cc: 'fraction.denominator', min: 2, max: 12, when: { wholes: ['one'], cut_pattern: ['across in strips', 'from the centre in slices', 'by folding'] } },
    { key: 'stages', group: 'maths', label: 'Denominator in rounds: parts in each round', list: 'int', min: 2, max: 6, when: { wholes: ['one'], cut_pattern: ['in rounds'] } },
    { key: 'stages_cut', group: 'start', label: 'Rounds given cut (built at the first step)', min: 0, max: 3, when: { wholes: ['one'], cut_pattern: ['in rounds'] } },
    { key: 'taken', group: 'maths', label: 'Numerator: parts taken (what the child colours)', min: 1, max: 12, when: { wholes: ['one'] } },
    { key: 'fractions', group: 'maths', label: 'Fractions: each whole’s numerator and denominator (side by side)', list: 'fraction', min: 1, max: 12, cc: 'fraction.rows', when: { wholes: ['side by side'] } },
    { key: 'sizes', group: 'maths', label: 'Wholes of different sizes (each whole’s length, a quarter to one)', list: 'number', cc: 'fraction.rows', when: { wholes: ['side by side'] } },
    { key: 'compared', group: 'maths', label: 'Which wholes are compared', values: ['each with the one before', 'in pairs'], when: { wholes: ['side by side'] } },
    { key: 'shape', group: 'look', label: 'Shape of the whole (the need\'s whole: Content Canvas routes it)', values: ['strip', 'rectangle', 'square', 'circle', 'triangle', 'regular shape', 'ring', 'own outline'] },
    { key: 'cut_pattern', group: 'look', label: 'Cut pattern (routed: a grid, a drawn shape or folding)', values: ['across in strips', 'rows × columns grid', 'corner to corner', 'from the centre in slices', 'in rounds', 'by folding', 'the question’s own lines'], when: { wholes: ['one'] } },
    { key: 'texture', group: 'look', label: 'What the whole is (a food, paper, card): drawn when Content Canvas has it as a material, else Content Canvas\u2019s default look' },
    { key: 'hue', group: 'look', label: 'Its colour', cc: 'fraction.hue' },
    { key: 'tool', group: 'look', label: 'Cutting tool', values: ['As the whole is cut', 'Knife', 'Pizza wheel', 'Scissors'], cc: 'fraction.slice.tool' },
    { key: 'colours', group: 'look', label: 'Each whole’s colour (side by side)', list: 'hue', cc: 'fraction.rows', when: { wholes: ['side by side'] } },
    { key: 'paper', group: 'look', label: 'The folded sheet', values: ['strip', 'card', 'square', 'round'], cc: 'sheet.shape', when: { wholes: ['one'], cut_pattern: ['by folding'] } },
    { key: 'fold_way', group: 'look', label: 'Which way each fold goes', values: ['along', 'across', 'alternate'], cc: 'sheet.dir', when: { wholes: ['one'], cut_pattern: ['by folding'] } },
    { key: 'folds_before', group: 'start', label: 'Folds made before the question (each built on screen, then opened)', min: 0, max: 3, when: { wholes: ['one'], cut_pattern: ['by folding'] } },
    { key: 'part_words', group: 'words', label: 'Words on parts', list: 'text', cc: 'fraction.names', when: { wholes: ['one'] } },
    { key: 'names_written', group: 'words', label: 'Fractions written at the start (side by side)', values: [false, true], cc: 'fraction.labels', when: { wholes: ['side by side'] } },
    { key: 'opens_as', group: 'start', label: 'Given (built at the first step: the whole always opens uncut)', values: ['whole', 'cut', 'shaded', 'one whole'] },
    { key: 'copied', group: 'start', label: 'Wholes brought in later as a copy of the first (side by side: they wait off the chart)', list: 'int', min: 1, max: 11, cc: 'fraction.waiting', when: { wholes: ['side by side'] } },
    { key: 'shaded_n', group: 'start', label: 'Parts given coloured (built at the first step)', min: 0, max: 12, when: { wholes: ['one'] } }
  ],
  /* every other Content Canvas choice of these components and moves, set by the widget, with why (tools/cc_widgets.mjs --choices) */
  fixed: {
    'fraction.whole': 'true where the whole opens uncut (opens_as whole: the cut asked is played on screen); a cut given opens settled, false (Admin, 4 Dec 2026)',
    'fraction.parted': 'false: the parts rest in their places; parting them apart is the cut’s own glide',
    'fraction.shadeable': 'the widget sets it per step: true on the step where the child taps the parts',
    'fraction.bare': 'false: the whole keeps Content Canvas’s own edges and labels; the widget writes no figure on it',
    'fraction.unshaded': 'faded (Content Canvas’s default): every part is drawn; a whole filled piece by piece belongs to "Pieces against a whole" (CBFDW10)',
    'fraction.loose': 'false: the parts start in the whole; loose pieces on a tray belong to "Pieces against a whole" (CBFDW10)',
    'fraction.count': 'false: the count of parts coloured is what the child works out, so it never stands beside the whole',
    'fraction.fillHue': 'the whole takes a kit hue ("Its colour", each group its colour); a free fill colour is not the package’s choice',
    'fraction.strokeHue': 'Content Canvas’s own edge colour; the package sets no edge colour',
    'sheet.material': 'the question\u2019s texture where Content Canvas has it as a material; else paper, Content Canvas\u2019s default for a sheet',
    'sheet.folded': 'false: the sheet opens flat; every fold is played on screen (sheet.fold), and opened again when the question does not',
    'sheet.hue': 'the coloured part takes Content Canvas’s own concept colour; the package names no colour for a folded sheet',
    'sheet.fillHue': 'the paper keeps Content Canvas’s own face; the package sets no fill colour',
    'sheet.strokeHue': 'Content Canvas’s own edge colour; the package sets no edge colour',
    'fraction.lay': 'one whole to a circle or bar; wholes side by side are rows of the chart (fraction.strip-stack), as routed',
    'fraction.fine': 'false: G4 wholes have at most 12 parts, each one to see and tap',
    'fraction.joined': 'false: one whole to a bar',
    'fraction.outline': 'false: every whole of the chart is drawn, uncut; no dashed outline stands in for one',
    'fraction.direction': 'right: the wholes read left to right, as the book prints them',
    'fraction.shade.on': 'on: a part taken is coloured, never cleared or toggled by the widget',
    'fraction.scored': 'false: an uncut whole is plain (Content Canvas 98672e4); the app cuts it on screen, so no dashed line waits for the child to cut along',
    'fraction.pickRow.on': 'toggle (Content Canvas\u2019s default): a second pick lets the whole go',
    'fraction.pickRows': 'the widget sets it on the step where the child picks a whole of the chart, as the router routes that tap (pickRow)',
    'fraction.pickParts': 'the widget sets it on the step where the child taps a share of the chart, once Content Canvas routes that tap to pickPiece',
    'fraction.pickPiece.on': 'toggle (Content Canvas’s default): a second tap lets the piece go',
    'fraction.cut.tool': 'the question’s tool (Cutting tool); with none, auto: Content Canvas chooses it from the material',
    'fraction.layOn.stay': 'no (Content Canvas’s default): the laid share shows its verdict, then glides back where it came from, leaving no copy on the other share (B006, B054; Hithesh, 10 Dec 2026)'
  },
  defaults: { shape: 'circle', cut_pattern: 'from the centre in slices', wholes: 'one', denominator: 4, taken: 1, shaded_n: 0, texture: 'plain', tool: 'As the whole is cut', hue: '', fractions: [[1, 2], [1, 3], [1, 4]] },
  /* the composition: the router's choice for the question's need, drawn as the whole uncut and uncoloured */
  need: function (p) { return needOf(Object.assign({}, this.defaults, p)); },   // the question's need, as Content Canvas's router reads it
  plan: function (p0) {
    var p = Object.assign({}, this.defaults, p0), r = routed(needOf(p)), offer = r.choice.offer;
    if (offer === 'variant:fraction.strip-stack') { var W = wholes(p), cv = Object.assign({}, r.choice.values, W.values); delete cv.denominators;   // rows set: a fraction chart
      return { kind: 'wholes', W: W, need: r, comp: { id: 'model', slot: 'model', component: offer, values: cv } }; }
    if (offer === 'variant:sheet.grid') {   // a ruled sheet: it opens whole, nothing coloured; the board builds the given (the router's builds)
      var sv = Object.assign({}, r.choice.values, { coloured: 0, creases: 0, folded: false }), sh = p.paper || { rectangle: 'card' }[p.shape] || p.shape;
      if (['strip', 'card', 'square'].indexOf(sh) >= 0) sv.shape = sh;   // the sheet's own shape: a strip, a card or a square
      if (['along', 'across', 'alternate'].indexOf(p.fold_way) >= 0) sv.dir = p.fold_way;   // which way each fold goes
      var sm = material(p, 'sheet'); if (sm) sv.material = sm;   // the record's texture where Content Canvas has it (KIT.127)
      return { kind: 'sheet', n: sv.columns, need: r, comp: { id: 'model', slot: 'model', component: offer, values: sv } };
    }
    if (offer === 'variant:figure.cut-shape') return shapePlan(p, r);
    if (offer === 'variant:sheet.flat' || offer === 'variant:sheet.strip') throw NotYet('cc: route: a folded sheet with no parts given routes to ' + offer + ', which takes no colour or parts');
    if (offer !== 'variant:fraction.circle' && offer !== 'variant:fraction.bar') throw NotYet('cc: route: the question routes to ' + offer + ', which no move of "A whole in parts" plays');
    var n = parts(p) || 4, hue = p.hue ? { hue: p.hue } : {}, mat = material(p, 'fraction'), rounds = isRounds(p.stages);
    var base = Object.assign({ numerator: 0, denominator: n, shaded: [], whole: true, count: false }, mat ? { material: mat } : {}, hue);
    // one square whole in equal strips that stays a bar (the child cuts it, or a move only a bar plays): the bar's own square (values.square, B096; G4 Q871)
    if (offer === 'variant:fraction.bar' && squareBar(p, n)) base.square = true;
    // a chocolate bar with one owner stands in chocolate's own colour (Content Canvas's hue cocoa on a plain whole: light on every part, full on
    // the owner's), never an owner's hue over the chocolate (G4 Q533, 10 Dec 2026: Rani's pieces drawn azure)
    if (mat === 'chocolate' && (p.groups || []).length === 1) { delete base.material; base.hue = 'cocoa'; }
    else if (p.groups && p.groups.some(function (g) { return hueOf(g.colour); })) { var hs = toList({}, n); p.groups.forEach(function (g) { var gh = groupHue(p, g); (g.parts || []).forEach(function (i) { if (hueOf(gh)) hs[+i] = gh; }); }); base.hues = hs; }
    if (roundSheet(p)) { if (offer !== 'variant:fraction.circle' || !foldsFor(n)) throw NotYet('a round sheet folds in half, again and again: 2, 4 or 8 parts on a round whole (the router gives ' + offer + ' for ' + n + ')');
      return { kind: 'whole', n: n, rounds: false, roundSheet: true, need: r, comp: { id: 'model', slot: 'model', component: offer, values: base } }; }
    return { kind: 'whole', n: n, rounds: rounds, need: r, comp: { id: 'model', slot: 'model', component: offer, values: base } };
  },
  compose: function (p) { return [this.plan(p).comp]; },
  /* the quiet update that lets the child tap the parts, put first on a step the child answers on the picture (convert-common) */
  // (a chart takes one kind of tap: its step sets the routed one itself, chartTap)
  tapReady: function (ctx) { var k0 = this.plan(Object.assign({}, this.defaults, ctx.params)); if (k0.kind === 'wholes' || k0.kind === 'sheet' || (k0.kind === 'shape' && (k0.lines.length || k0.row))) return null;   // a sheet's parts take a gesture's tap, armed by the board
    if (k0.kind === 'shape' && stateOf(ctx).tapKind === 'pick') return { component: 'model', update: { pickParts: true, shadeable: false }, trace: 'the parts take the child\u2019s pick on this step (quiet values)' };
    return { component: 'model', update: { shadeable: true }, trace: 'the parts take the child\u2019s tap on this step only (a quiet value)' }; },
  /* a step the child answers on the chart by tapping a share (the biggest, the smallest): what takes the tap and how it is judged (convert-common) */
  onModel: function (s, ctx) {
    var p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p), first0 = optionMove((s.play || [])[0] || {}).do;
    var TC = stateOf(ctx); if (TC.tapcount) { var tc = TC.tapcount; TC.tapcount = null; return tapCountStep(tc.n, TC.playActs || []); }   // Count · by the child (tapcount)
    if (P.kind === 'shape') return shapeTap(p, P, stateOf(ctx), ctx, s);
    // the open sheet's coloured parts, tapped (AI proposed, KIT.128): a gesture on the sheet's parts, each judged where it is, the colour
    // left as it is; the step's own key, a list of parts from 0, names them where it gives one
    if (P.kind === 'sheet') { var SS = stateOf(ctx), ts = SS.tapSheet; SS.tapSheet = null; var kk = ((ctx.step || {}).input || {}).accept;
      if (Array.isArray(kk) && kk.length && kk.every(function (k) { return /^\d+$/.test(String(k)); })) ts = kk.map(Number);
      // a count (CBSE 771624: "tap the part the folded shape covers", any one of the 4): any parts of the open sheet, each marked as tapped,
      // the step done once that many are tapped
      if (typeof kk === 'number' || (typeof kk === 'string' && /^\d+$/.test(kk))) { var cnt = +kk;
        return { do: [{ ai: 'markParts', part: 'part', when: 'before' }, { ai: 'unmarkParts' }], expect: { gesture: 'tap', component: 'model', part: 'part', effect: 'none', picks: 'add', play: undefined, interaction: undefined, right: undefined,
          until: { '>=': [{ len: 'picked' }, { lit: cnt }] }, respond: [{ component: 'model', move: 'move:judge', part: 'part', index: '{index}', args: { state: 'correct', hold: TAP_HOLD } }] } }; }
      if (!ts) return null; var ex = tapColoured(ts); ex.part = 'part'; ex.respond[0].part = 'part'; return { expect: ex }; }
    if (P.kind === 'whole') { var S = stateOf(ctx), g = S.tapGiven, t = S.tapList; S.tapGiven = null; S.tapList = null;
      // the step's own key decides what a tap answers (item.steps[].input.accept), never the parts its act colours: a list names the parts
      // (G4 Q777: Rajni's piece and her mother's), a bare number is a count, any that many parts not yet coloured (G4 Q767: "tap two parts
      // Sanjay did not eat")
      var S0 = S.pre || S; S.pre = null;   // the whole as the child meets it, before the step's own moves
      var key = ((ctx.step || {}).input || {}).accept, prev = S0.shaded.filter(function (i) { return (t || []).indexOf(i) < 0; });
      // a whole not yet cut through (a round still to come, or not cut at all) takes no shade tap of Content Canvas's own (bindShade skips
      // values.whole): the AI layer's targets take the tap (cc08-ai tapParts, ai_proposed, KIT.128), a piece at a time; part numbers are
      // the finest parts. A count is then of pieces: each piece the child takes colours its finest parts
      // a strip of many parts (more than 10 on a bar: G4 Q35657-0172's 18, CBSE 623695's 22) is narrower than a tap target: the same
      // targets show it zoomed, each part at least a tap target wide (cc08-ai), so the step names no Content Canvas tap of its own (whose
      // part-size check refuses it) and a gesture's tap is passed on to the board's own part (relay)
      // a whole not cut at all is cut by the child first (AT-F01: a tap on a cut line, or on the whole, cuts it into its parts), so a count is
      // then of its parts
      var mid = !S0.cut, uncut = mid && !S0.round, narrow = narrowBar(P), per = mid && !uncut ? P.n / piecesNow(p, S0) : 1, tp = function (o, parts, count) { var gest = !!o.expect.gesture;
        if (!(mid && !gest) && !narrow) return o;
        o.do = [{ ai: 'tapParts', when: 'before', parts: parts || null, count: !!count, relay: gest, tool: cutArgs(p).tool }, { ai: 'untapParts' }];
        if (uncut && !gest) { var keep = (S.playActs || []).filter(function (x) { return x && x.interaction !== 'interaction:fraction.slice' && x.ai !== 'pace' && x.ai !== 'unpace' && !(o.play === false && x.interaction === 'interaction:fraction.shade'); });
          o.afterRight = keep.length ? keep : [{ ai: 'untapParts' }]; o.expect.play = undefined; }   // the child cut it: what follows a right answer replays no cut
        if (narrow && !gest) o.expect.interaction = undefined; return o; };
      // a count of parts already coloured (G4 Q798.3 R8 step 3: the 6 small beds with marigolds, coloured since step 1): a count on top of
      // them could never be tapped, so each coloured part is tapped and judged where it is, the step done once every one is (tapColoured)
      if ((typeof key === 'number' || (typeof key === 'string' && /^\d+$/.test(key))) && g && g.length === +key) return tp({ expect: tapColoured(g) });
      if (typeof key === 'number' || (typeof key === 'string' && /^\d+$/.test(key))) return tp({ expect: tapCount(prev, +key * per), play: false }, null, true);   // the child's own parts stay: the act's parts are not coloured over them
      if (Array.isArray(key) && key.length && key.every(function (k) { return /^\d+$/.test(String(k)); })) {
        var kp = key.map(Number).filter(function (i) { return i < P.n; });
        if (kp.length === key.length) { if (kp.some(function (i) { return prev.indexOf(i) >= 0; })) return tp({ expect: tapColoured(kp) });
          var free = []; for (var fi = 0; fi < P.n; fi++) if (prev.indexOf(fi) < 0) free.push(fi);
          if (!p.unequal_cuts && asksColour(s.ask) && free.length > kp.length) return tp({ expect: anyParts(kp, free, function () { return { '>=': [{ len: 'values.shaded' }, { lit: prev.length + kp.length }] }; }), play: false }, free);
          /* the white or removed parts asked while other parts stand coloured (AI proposed, KIT.128, 14 Dec 2026; Admin's ruling 12, the white
             part as the asked part: NEW-G4-795.7-F1's empty slices of the pookalam, CBSE-Q-888169's slices left, CBSE-Q-756984's half left):
             a step that asks the child to tap them, not colour them, is judged part by part where they are (tapColoured), as on a grid.
             Content Canvas's own shade tap redrew the circle without the given colours and judged a tap on a coloured part with no reply */
          if (prev.length && !asksColour(s.ask)) { var wt = tp({ expect: tapColoured(kp) });   // the given parts keep their colour while armed (cc08-ai keepHues)
            if (!wt.do) wt.do = [{ ai: 'keepHues', when: 'before', parts: prev.slice() }, { ai: 'unkeepHues' }]; return wt; }
          t = kp; g = null; } }
      if (g) return tp({ expect: tapColoured(g) });   // the parts given coloured: a tap leaves them coloured and is judged on the part
      // the child shades the parts the step names: each tap judged by its part, the step done once every one is shaded
      if (t) return tp({ expect: { interaction: 'interaction:fraction.shade', right: { all: [{ 'in': ['args.part', { lit: t }] }, { '!=': ['args.on', { lit: 'off' }] }] },
        until: { every: [{ lit: t }, { includes: ['values.shaded', '$'] }] } } }, t);
      return null; }
    // light (Spotlight · the parts compared) as the move after the answer takes the child's tap as spotlight does (G4 Q311; AI proposed)
    if (P.kind !== 'wholes' || ['compare', 'lay', 'judge', 'spotlight', 'light', 'shade', 'take', 'fold'].indexOf(first0) < 0) return null;   // shade, take: a share the child taps on a whole of the chart (G4 Q383 step 2, "0:0"), which took no tap before (AI Agent, 4 Dec 2026)
    return chartTap(p, P.W, chartOf(ctx, P.W), s, ctx);
  },
  /* the question's printed picture, for On your own: the app acts that draw its givens (the cut, the parts coloured, folds made before),
     played at once before the child answers. Step by step and See it done build the same givens on screen (before) */
  printed: function (ctx) { var p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p); if (shaped(p)) return shapeOpenCut(p, P);
    var pr = printedState((ctx.item || {}).figure, p, P); return pr || givenState(p, P); },
  /* See it done shows only the right path (SEE.41; KIT.128, gap 7, G4 Q28): on a shape whose named lines are drawn in every form, its
     shape opens with only the lines its cards take (seeLines), the wrong lines offered left off */
  formsOpening: function (ctx) { var p = Object.assign({}, this.defaults, ctx.params), Pw = this.plan(p);
    if (storyCuts(p, Pw, ctx)) return { steps: { model: { uncut: first(Pw.W.rows.length) } } };
    if (!shaped(p) || p.join_dots) return null; var P = this.plan(p);
    if (P.kind !== 'shape' || !P.lines.length) return null; var ks = seeLines(p, P, ctx.call); if (ks.length === P.lines.length) return null;
    if (P.partial) { ks = ks.filter(function (k) { return P.partial.indexOf(k) < 0; }); if (ks.length === P.lines.length - P.partial.length) return null; }   // a line drawn part way is the layer's
    return { see: { model: { lines: ks.map(function (k) { return P.lines[k]; }) } } }; },
  given: function (p0) { if (this.formComposition('own', p0)) return [];   // On your own drawn as its option pictures: no picture of its own to build
 var ctx = { params: Object.assign({}, p0), where: 'own', gaps: [], call: { see_it_done: [] }, item: {} }; return this.before(ctx); },
  /* the givens, built on screen before the first step's or card's own moves (convert-common): the cut, then the parts coloured */
  /* B008: a See it done that reads a fraction off a whole follows the order whatever its record left out: where it never numbers the
     parts, they are numbered after the first colouring (before the first count); where it colours asked parts and never counts them, each
     colouring is counted. Moves as { do, on }; -> the cards' moves */
  seeOrder: function (see, params, item) {
    var p = Object.assign({}, this.defaults, params), P; try { P = this.plan(p); } catch (e) { return see; }
    var all = [].concat.apply([], see), is = function (m, list) { return m && list.indexOf(m.do) >= 0; };
    /* B206: a share the picture names but no card ever colours (G4 Q780: 1/5 of a strip that opens plain) is coloured by the last card
       that counts before the whole is folded or cut again, so every card after it, and the answer, shows it on the picture */
    var groups = [].concat(p.groups || []);
    if (p.opens_as === 'whole' && groups.length === 1 && !all.some(function (m) { return is(m, ['take', 'shade', 'colour', 'layhad', 'had']); })) {
      var at0 = -1; see.some(function (l, i) { if (l.some(function (m) { return is(m, ['fold', 'double', 'cut']); })) return true; if (l.some(function (m) { return is(m, ['count']); })) at0 = i; return false; });
      if (at0 >= 0) { see = see.map(function (l, i) { return i === at0 ? [{ do: 'take', on: 'g1' }].concat(l) : l; }); all = [].concat.apply([], see); }
    }
    var reads = all.some(function (m) { return is(m, ['count', 'write']); }) || [].concat((item || {}).respond || []).some(function (r) { return r && (r.type === 'fraction_pad' || r.type === 'tap_model'); });
    /* B048: two unequal strips of a circle, each picked out and never compared by a move (G4 Q86): after the second is picked out the
       first is turned and laid on it, so the child sees it does not cover */
    var one = function (g) { return g && [].concat(g.parts || []).length === 1; };
    if (p.shape === 'circle' && Array.isArray(p.cut_at) && groups.length === 2 && one(groups[0]) && one(groups[1])
      && !all.some(function (m) { return is(m, ['lay', 'layturn', 'layhad', 'fold', 'foldcut', 'flippart']); })) {
      var took = function (l, g) { return l.some(function (m) { return is(m, ['take', 'shade']) && m.on === g; }); };
      if (see.some(function (l) { return took(l, 'g1'); }) && see.some(function (l) { return took(l, 'g2'); }))
        return see.map(function (l) { return took(l, 'g2') ? l.concat([{ do: 'turnonto', on: 'g1', onto: 'g2' }]) : l; });
    }
    if (!readsOff(p, P) || !reads || !all.some(function (m) { return is(m, ['take', 'shade', 'count']); })) return see;
    var out = see.map(function (l) { return l.slice(); });
    if (!all.some(function (m) { return is(m, ['count']); })) out = out.map(function (l) { return [].concat.apply([], l.map(function (m) {
      if (!is(m, ['take', 'shade'])) return [m];
      var on = m.on || ([].concat(p.groups || []).length === 1 ? 'g1' : null);
      return [m, on ? { do: 'count', on: on } : { do: 'count' }]; })); });
    if (!all.some(function (m) { return is(m, ['number', 'tapcount']); })) {
      var done = false;
      out.forEach(function (l) { if (done) return; var at = -1; l.forEach(function (m, i) { if (at < 0 && is(m, ['take', 'shade', 'count'])) at = i; });
        if (at < 0) return; done = true; l.splice(l[at].do === 'count' ? at : at + 1, 0, { do: 'number' }); });
    }
    return out;
  },
  before: function (ctx) { return withWhy(this.before0(ctx), 'given', this.derives, ctx.item); },
  before0: function (ctx) {
    var p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p), S = stateOf(ctx);
    if (P.row) return rowAsked(P, ctx).concat(this.before1(ctx, p, P, S));
    if (P.kind === 'wholes') { var cs0 = chartOf(ctx, P.W); if (cs0.relabel) { cs0.relabel = false; return [{ component: 'model', update: { labels: 'unit' } }].concat(this.before1(ctx, p, P, S)); } }
    return this.before1(ctx, p, P, S);
  },
  before1: function (ctx, p, P, S) {
    var M = function (i, args) { return { component: 'model', interaction: 'interaction:' + i, args: args || {} }; };
    var see = /^see/.test(ctx.where || ''), card = see ? +(/\[(\d+)\]/.exec(ctx.where) || [0, 0])[1] : 0, cards = (ctx.call && ctx.call.see_it_done) || [];
    // a card that takes a group colours it there: a given part some later card takes stays uncoloured until that card
    var takenLater = function (from) { var out = []; cards.slice(from).forEach(function (l) { (l || []).forEach(function (m) {
      if ((m.do === 'take' || m.do === 'shade') && m.on) out = out.concat(groupParts(p, m.on)); }); }); return out; };
    if (S.built) {
      // a See card with no move of its own, once the whole is cut: the parts the question takes are shown on it, unless a later card does
      if (!see || (cards[card] || []).length || !S.cut || P.kind !== 'whole') return [];
      var later = takenLater(card + 1), show = takenParts(p).filter(function (i) { return S.shaded.indexOf(i) < 0 && later.indexOf(i) < 0; });
      show.forEach(function (i) { S.shaded.push(i); });
      return show.map(function (i) { return M('fraction.shade', { part: i, on: 'on' }); });
    }
    S.built = true;
    if (ctx.printed) {   // the printed picture is already on the board as it opens (printedState): nothing to build, the state is as printed
      var sd = ctx.printed.seed || {};
      if (P.kind === 'wholes') { var ws0 = (ctx.cc08ws = ctx.cc08ws || {})[see ? 'see' : 'steps'] = chartState(P.W); if (sd.chart) { ws0.uncut = sd.chart.uncut.slice(); ws0.shaded = sd.chart.shaded.slice(); }
        if (see || !storyCuts(p, P, ctx)) return lettersAct(p, P);
        ws0.uncut = first(P.W.rows.length); var gc = []; first(P.W.rows.length).forEach(function (k) { gc = gc.concat(cutRow(ws0, k, p, M)); }); return lettersAct(p, P).concat(paced(gc, P)); }
      if (sd.cut) S.cut = true; if (sd.recutPart) S.recutPart = true; if (sd.round) S.round = sd.round; if (sd.shaded) S.shaded = sd.shaded.slice(); if (sd.named) S.named = true; if (sd.creases != null) S.creases = sd.creases;
      if (P.roundSheet && sd.creases) return [{ ai: 'creases', folds: sd.creases, opening: true, when: 'before' }];   // drawn still as the board opens
      // a shape opened already cut (shapeOpenCut): the parts given coloured stand coloured in frame 0; any not in it are coloured here;
      // its named lines (their letters, the ways had) are drawn as the board opens, as on a shape that opens uncut (shapeGiven)
      if (P.kind === 'shape') return shapeGiven(p, P, S, p.opens_as == null ? 'cut' : p.opens_as, ctx);
      return roundMarks(p, P, S).concat(sd.beside ? namesBeside(P, sd.beside.names, sd.beside.parts) : []);   // the names written beside their parts (nameFit)
    }
    var opens = p.opens_as == null ? 'cut' : p.opens_as;
    if (P.kind === 'wholes') {   // the givens: each whole on the chart cut (a whole still to be copied is cut once it comes in), then the shares shaded
      opens = p.opens_as || 'whole';   // a chart is given cut only where the question says so; its own moves cut it otherwise
      var W = P.W, cs = ctx.cc08ws = ctx.cc08ws || {}, ws = cs[see ? 'see' : 'steps'] = chartState(W), g = [];
      if (opens === 'cut' || opens === 'shaded') first(W.rows.length).forEach(function (k) { if (ws.waiting.indexOf(k) < 0) g = g.concat(cutRow(ws, k, p, M)); });
      if (opens === 'shaded') first(W.rows.length).forEach(function (k) { if (ws.waiting.indexOf(k) < 0) g = g.concat(shadeRow(ws, W, k, M)); });
      return lettersAct(p, P).concat(paced(g, P));
    }
    if (P.kind === 'shape') return shapeGiven(p, P, S, p.opens_as == null ? 'cut' : p.opens_as, ctx);
    if (P.kind === 'sheet') {   // the router's builds (the given colour), then the folds made before the question, each opened again so its crease stays
      var b = [];
      (P.need.choice.builds || []).forEach(function (x) { if (opens !== 'whole') b.push({ component: 'model', interaction: x.interaction, args: x.args }); });
      for (var f = 0; f < (p.folds_before || 0); f++) { b.push(M('sheet.fold')); b.push(M('sheet.unfold')); }
      S.creases = p.folds_before || 0; S.cut = true; return b;
    }
    if (P.roundSheet) {   // the folds made before the question, played on screen and opened, the creases left; then the parts coloured
      var fb = Math.min(+p.folds_before || 0, foldsFor(P.n)), rs = [];
      if (fb) { rs.push({ ai: 'foldRound', folds: fb, n: P.n, when: 'before' }); S.creases = fb; S.cut = Math.pow(2, fb) >= P.n; }
      if (S.cut && opens === 'shaded') startShaded(p).forEach(function (i) { rs.push(M('fraction.shade', { part: i, on: 'on' })); S.shaded.push(i); });
      return rs;
    }
    if (opens === 'whole') return [];
    var out = [];
    if (P.rounds) { var given = Math.max(1, Math.min(p.stages_cut || p.stages.length, p.stages.length));   // the rounds given cut, each a slice of every k-th line
      for (var r = 1; r <= given; r++) out.push(M('fraction.slice', cutArgs(p, { every: roundEvery(p.stages, r) })));
      S.round = given; S.cut = given >= p.stages.length; out = out.concat(roundMarks(p, P, S).map(function (a) { return Object.assign({}, a, { opening: false, when: 'after' }); })); }
    else { out.push(M('fraction.slice', cutArgs(p))); S.cut = true; }
    out = paced(out, P).concat(nameIn(p, P.n, M, S, P));
    var wait = see ? takenLater(0) : [];
    if (S.cut || S.round) startShaded(p).filter(function (i) { return wait.indexOf(i) < 0; }).forEach(function (i) { out.push(M('fraction.shade', { part: i, on: 'on' })); S.shaded.push(i); });
    return out;
  },
  /* the widget's 13 moves (Admin, 4 Dec 2026): one action each; an option plays the old move id it maps to (maps_to), the ids below */
  moves13: [{"id": "open", "name": "Open", "does": "Shows the picture the question gives, before anything happens.", "options": [{"label": "as given", "maps_to": "open"}, {"label": "dots on the outline", "maps_to": "dots", "state": "ai_proposed", "aliases": ["joindots"]}], "not_confused_with": "Not cut or take: open plays no action, even when the question opens with parts already cut or taken (those are moves already played)."}, {"id": "cut", "name": "Cut", "does": "Cuts the whole into parts along lines.", "options": [{"label": "into equal parts", "maps_to": "cut"}, {"label": "by the child: a tap on a cut line, or on the whole", "maps_to": "cutbychild", "state": "ai_proposed"}, {"label": "along lines given to choose from", "maps_to": "keep"}, {"label": "along the line the child tries", "maps_to": "try"}, {"label": "after a marked square (grid)", "maps_to": "mark"}, {"label": "into a grid: rows and columns of equal parts", "maps_to": "gridcut", "state": "ai_proposed"}, {"label": "into a grid, each square corner to corner: two equal triangles a square", "maps_to": "diagcut", "state": "ai_proposed"}], "not_confused_with": "Not fold: cut separates the parts; fold creases the paper and the parts stay joined."}, {"id": "fold", "name": "Fold", "does": "Folds the paper over a line.", "options": [{"label": "then open it out", "maps_to": "fold"}, {"label": "keep it folded for the next fold", "maps_to": "kfold"}, {"label": "along its given cut: one part onto the other", "maps_to": "foldcut", "state": "ai_proposed"}, {"label": "each whole of a row, along its cut", "maps_to": "foldrow", "state": "ai_proposed"}, {"label": "a round sheet: in half, and in half again, opened to its creases", "maps_to": "foldround", "state": "ai_proposed"}, {"label": "two sheets side by side, each folded on its own into its parts", "maps_to": "foldpair", "state": "ai_proposed"}, {"label": "a part over its cut onto the next part (strips)", "maps_to": "flippart", "state": "ai_proposed"}, {"label": "each shape of a row, in its own outline, on its own cut", "maps_to": "foldshapes", "state": "ai_proposed"}, {"label": "over a line, a cut drawn part way folding with its side", "maps_to": "foldpart", "state": "ai_proposed"}], "not_confused_with": "Not cut: nothing separates. Not unfold, which opens it."}, {"id": "unfold", "name": "Unfold", "does": "Opens a fold, showing the creases as parts.", "options": [{"label": "the last fold", "maps_to": "unfold"}, {"label": "all folds kept folded", "maps_to": "kunfold"}], "not_confused_with": "Not fold, which closes it."}, {"id": "take", "name": "Take", "does": "Colours the parts someone has.", "options": [{"label": "one person's parts", "maps_to": "take"}, {"label": "a share, shaded", "maps_to": "shade"}, {"label": "the coloured parts of an opened folded sheet", "maps_to": "takesheet", "state": "ai_proposed"}], "not_confused_with": "Not spotlight: take colours parts as a share; spotlight only dims the rest to draw the eye. Not move parts: the parts stay in place."}, {"id": "move-parts", "name": "Move parts", "does": "Moves parts without changing them.", "options": [{"label": "out beside the whole", "maps_to": "gather"}, {"label": "a little apart", "maps_to": "apart"}, {"label": "back in place", "maps_to": "back"}], "not_confused_with": "Not lay: move parts does not put one part on another to compare."}, {"id": "lay", "name": "Lay", "does": "Puts one piece on another to compare their sizes.", "options": [{"label": "a part on a part: are they equal?", "maps_to": "check"}, {"label": "a share against a share: which runs past?", "maps_to": "compare"}, {"label": "one part on another, no verdict", "maps_to": "lay"}, {"label": "a part turned, then laid on another part", "maps_to": "layturn", "state": "ai_proposed"}], "not_confused_with": "Not move parts, which only moves. Not judge, which marks the child's answer."}, {"id": "count", "name": "Count", "does": "Puts a number on parts, one by one.", "options": [{"label": "every part: 1, 2, 3 …", "maps_to": "number"}, {"label": "one person's parts, with the total", "maps_to": "count"}, {"label": "by the child: a tap on each part, 1, 2, 3 …", "maps_to": "tapcount", "state": "ai_proposed"}], "not_confused_with": "Not write: count numbers the parts; write puts a fraction or words on the picture."}, {"id": "write", "name": "Write", "does": "Writes on the picture.", "options": [{"label": "the fraction of a share", "maps_to": "write"}, {"label": "each shaded share's fraction", "maps_to": "name"}, {"label": "a whole's own words", "maps_to": "label"}, {"label": "the next name after a fold (by doubling)", "maps_to": "double"}], "not_confused_with": "Not count: write never numbers parts one by one."}, {"id": "spotlight", "name": "Spotlight", "does": "Lights what matters and dims the rest.", "options": [{"label": "the shares only", "maps_to": "focus"}, {"label": "the wholes the answer names", "maps_to": "spotlight"}], "not_confused_with": "Not take: nothing is coloured as a share."}, {"id": "copy", "name": "Copy", "does": "Makes a second whole the same size as the first.", "options": [{"label": "equal wholes", "maps_to": "copy"}], "not_confused_with": "Not cut: copy adds a whole; it does not divide one."}, {"id": "join", "name": "Join", "does": "More people come to share the same whole.", "options": [{"label": "newcomers join", "maps_to": "join"}], "not_confused_with": "Not cut: join changes how many share; the cut that follows is a cut."}, {"id": "judge", "name": "Judge", "does": "Marks the child's taps right or wrong.", "options": [{"label": "right and wrong taps", "maps_to": "judge"}], "not_confused_with": "Not lay with a verdict: judge marks the child's answer; lay shows the comparison."}],
  /* the widget's moves, in the package's words: what each does, what it needs, what it leaves (Settings › Moves) */
  moves: [
    { k: 'open', l: 'Show the picture as the question opens it', t: 'the picture', n: 'nothing', lv: 'the whole, uncut; the givens are built at the first step' },
    { k: 'cut', l: 'Cut the whole into its equal parts', t: 'the whole (or one round)', n: 'a whole not yet cut, or a round not yet cut', lv: 'the whole in its equal parts, each keeping its place' },
    { k: 'take', l: 'Colour the parts taken', t: 'the parts (a group: its parts, in its colour)', n: 'a whole in parts', lv: 'the taken parts coloured' },
    { k: 'shade', l: 'Shade the share', t: 'one whole of a row (or every whole)', n: 'wholes side by side, cut', lv: 'each whole’s share shaded' },
    { k: 'name', l: 'Name each shaded share with its fraction', t: 'the wholes side by side', n: 'wholes side by side, cut', lv: 'every piece named with its unit fraction' },
    { k: 'compare', l: 'Compare two shares: count each whole’s equal parts', t: 'the wholes compared', n: 'wholes side by side, cut', lv: 'every equal part of each whole compared numbered: more equal parts, smaller parts' },
    { k: 'lay', l: 'Lay the smaller share on the other', t: 'two wholes of a row', n: 'wholes side by side, cut', lv: 'the smaller share (worked out from the shares) laid on the other from the same edge, and left laid: it falls short, or covers exactly when the shares are equal' },
    { k: 'spotlight', l: 'Light only the wholes the answer names', t: 'the wholes named', n: 'wholes side by side', lv: 'those wholes lit, the rest resting' },
    { k: 'number', l: 'Number the parts 1, 2, 3 …', t: 'every part', n: 'a whole in parts', lv: 'every part counted with a badge' },
    { k: 'count', l: 'Count parts', t: 'the parts taken (or a group’s)', n: 'a whole in parts', lv: 'those parts counted with a badge' },
    { k: 'judge', l: 'Mark the child’s answer', t: 'the child’s answer', n: 'a step the child answers', lv: 'the board’s own reply: Content Canvas judges the answer (expect)' },
    { k: 'write', l: 'Write the fraction', t: 'the words under the picture', n: 'nothing', lv: 'the coloured parts over all the parts, as top over bottom' }
  ],
  /* a fraction is typed only once its parts are numbered (KIT.92, KIT.94; G4 Q855, 10 Dec 2026: the step asked for 1/10 with a lone 1 on the
     picture and the child counted ten pieces by eye): as the step opens every part of the whole the fraction is of is numbered, under a bar and
     in the cells of a grid, and the parts taken are counted again inside them. Only where the key's bottom number is the number of parts that
     stand on the picture: a name asked for before a fold, or one in other parts, is numbered by no one. A circle's numbers stand in its slices
     (Content Canvas's countBadge numbers a path inside it; round the circle is its to add) */
  opened: function (s, ctx, d) {
    var p0 = Object.assign({}, this.defaults, ctx.params), P = this.plan(p0);
    // a step whose own opening already lights a part keeps its own light: only the focus kept from the step before is lifted first
    var own = d.some(function (a) { return a && /^move:(rest|unrest|focusFrame)$/.test(a.move || ''); }), lift = [], mine = [];
    if (own) { if (ctx.cc08focus) lift = [{ component: 'model', move: 'move:unrest', part: 'cell' }]; ctx.cc08focus = ''; }
    else mine = focusActs(s, ctx, p0, P);
    return lift.concat(d, mine, this.numbered(s, ctx));
  },
  numbered: function (s, ctx) {
    if (!ctx.step || ctx.step.answer !== 'answer:fraction') return [];
    var key = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String([].concat((ctx.step.input || {}).accept || [])[0])); if (!key) return [];
    // never on On your own's board (Q64, Q857, Q606 opened numbered), nor where the step's question is the count itself (Q533 step 1,
    // "Count all the small pieces ..."): there the numbers would answer it (11 Dec 2026)
    if ((ctx.item || {}).on_your_own || /\bcount\b/i.test(ctx.step.ask || '')) return [];
    // where the child has counted the parts one by one by tapping (tapcount) they are not numbered again over that count
    if ((((ctx.call || {}).steps) || []).slice(0, ctx.step.index + 1).some(function (x) { return [].concat((x || {}).opens || [], (x || {}).play || []).some(function (m) { return m && m.do === 'tapcount'; }); })) return [];
    var top = +key[1], den = +key[2], p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p), S = stateOf(ctx);
    var num = function (list, part, side) { return { component: 'model', move: 'move:countBadge', part: part || 'cell', index: list, args: { side: side || 'auto', beat: 70 } }; };
    var fresh = { ai: 'unnumber', when: 'before' };
    if (P.row || den > 24) return [];
    if (P.kind === 'sheet') { if (S.folded || sheetParts(P, S) !== den) return []; S.numbered = true; return [fresh, num(first(den), 'part')]; }
    if (P.kind === 'wholes') {   // one whole of the row: the one the step writes, else the one the key reads
      var W = P.W, cs = chartOf(ctx, W), on = ((s.play || []).filter(function (m) { return m && m.do === 'write'; })[0] || {}).on;
      var fits = function (k) { return W.rows[k] && W.rows[k].d === den && cs.uncut.indexOf(k) < 0 && cs.waiting.indexOf(k) < 0; };
      var k = on != null && /^\d+$/.test(String(on)) ? +on : first(W.rows.length).filter(function (i) { return fits(i) && W.fs[i].n === top; })[0];
      if (k == null || !fits(k)) return [];
      return [fresh, num(first(den).map(function (j) { return W.off[k] + j; }), 'cell', 'inside')];
    }
    var taken = S.shaded.length === top && top < den ? num(S.shaded.slice().sort(function (a, b) { return a - b; }), 'cell', 'inside') : null;
    if (P.kind === 'shape') { if (P.n !== den || !S.cut) return []; S.numbered = true; var tri = isDiagrid(p);   // a cut shape (a grid, triangles): its faces
      return [fresh, num(first(den), 'cell', tri ? 'outside' : 'auto')].concat(tri && taken ? [taken] : []); }
    if (P.kind !== 'whole' || P.n !== den || !(S.cut || P.rounds && S.round >= (p.stages || []).length)) return [];
    S.numbered = true;
    var circle = p.shape === 'circle' || /circle/.test(P.comp.component);
    var out = [fresh, num(first(den), 'cell', circle ? 'outside' : 'below')];
    if (taken) out.push(taken);
    return out;
  },
  act: function (m, ctx) { var out = withWhy(this.act0(m, ctx), optionMove(m).do, this.derives, ctx.item);
    // a learner step's own moves, kept for onModel: where the child cuts the whole itself (AT-F01) they replay without the cut
    if (/\.play$/.test(ctx.where || '') && ctx.step && ctx.step.learner) { var SA = stateOf(ctx); if (ctx.at === 0) SA.playActs = []; SA.playActs = (SA.playActs || []).concat(out); }
    return out; },
  act0: function (m, ctx) {
    m = optionMove(m);   // an option played by its own id (the preset player sends an option's maps_to as the verb, as for kfold): OPTION_VERB
    var p = Object.assign({}, this.defaults, ctx.params), P = this.plan(p), val = P.comp.values;
    if (m.do === 'open') return [];   // the whole as it opens
    // a child's answer: Content Canvas judges it (expect). Not on a row of shapes in a step answered off the picture: there judge is the
    // picture's verdict after the right answer, every shape that makes halves ringed alike (G4 Q153 step 5: dropped, so heart A alone
    // stood marked from its tap step; AI proposed, KIT.128)
    if (m.do === 'judge' && ctx.step && ctx.step.learner && !(P.row && ctx.step.answer !== 'answer:on-model')) return [];
    // a fold on a whole of the chart is the AI layer's (foldRow: Content Canvas has no fold on a fraction chart), so it is not routed
    if (!(P.kind === 'wholes' && m.do === 'fold') && !(P.roundSheet && ['fold', 'unfold'].indexOf(m.do) >= 0) && !(P.rounds && m.do === 'fold' && /^r\d+$/.test(String(m.on || '')))) routeMove(p, m, ctx, P.comp.component);
    var M = function (i, args) { return { component: 'model', interaction: 'interaction:' + i, args: args || {} }; };
    // where each numeral stands is Content Canvas's (side auto: inside a sector or a close-packed part, else below)
    // past 6 parts the numerals' beat is shared over about 2.4 s, as countMoves bounds it (6 Dec 2026: G4 Q58's 18 triangles took 8 s)
    var badge = function (part, list) { var a = { component: 'model', move: 'move:countBadge', part: part, args: { side: 'auto' } }, k = list ? list.length : P.n || 0; if (list) a.index = list; if (k > 6) a.args.beat = Math.max(70, Math.round(2400 / k)); return a; };
    var say = function (t) { return { slot: 'label', text: t }; };
    if (P.kind === 'wholes') { var CS = chartOf(ctx, P.W); if (/\.play$/.test(ctx.where || '') && ctx.at === 0 && ctx.step && ctx.step.learner) CS.had = CS.shaded.slice();   // coloured before the step's own moves (chartTap)
      return paced(actWholes(m, p, P.W, CS, M, say, ctx), P); }
    if (P.kind === 'sheet') return sheetAct(m, p, stateOf(ctx), M, say, ctx, P);
    if (P.kind === 'shape') return outsideAll(actShape(m, p, P, stateOf(ctx), badge, ctx), p, P, ctx);
    // the child's own act on a step answered on the picture: what the tap does (convert-common judges it by this interaction)
    var tap = !!(ctx.step && ctx.step.learner && ctx.step.answer === 'answer:on-model' && /\.play$/.test(ctx.where || '') && ctx.at === 0);
    var SW = stateOf(ctx); if (/\.play$/.test(ctx.where || '') && ctx.at === 0 && ctx.step && ctx.step.learner) SW.pre = { cut: SW.cut, round: SW.round, shaded: SW.shaded.slice() };   // the whole as the child meets it, before the step's own moves (On your own: its reply moves)
    return paced(outsideAll(actWhole(m, p, P, SW, M, badge, say, tap, ctx), p, P, ctx), P);
  },
  cascade: function () { return []; },
  /* each step's trace, generated from the derivation file: the act it serves and what that act teaches, the question's own act step;
     then how the child answers (the act's answer derivation) and the Content Canvas acts it plays (each traced from its move's step) */
  traceStep: function (st, ist, ctx) {
    var E = servesOf(this.derives, ctx.item), chain = E.map(function (e) { return e.method + ' ' + e.act + ': ' + (e.teaches || ''); }).join('; ');
    var acts = [].concat(st.do || [], (st.afterRight || {}).do || []).map(function (a) { return (a.interaction || a.move || (a.update ? 'update ' + Object.keys(a.update).join(',') : a.slot ? 'label' : '')).replace(/^(interaction|move):/, ''); }).filter(Boolean);
    var ex = st.expect || {}, how = ex.answer === 'answer:on-model' ? 'the child taps the picture (' + (ex.interaction || 'shade').replace('interaction:', '') + ', right by the key)' : ex.answer ? 'the child answers beside the picture (' + ex.answer.replace('answer:', '') + ')' : 'the app shows it';
    var step = (ist.act_step ? 'act step ' + ist.act_step + ': ' : '') + (ist.why || ist.say || ist.line || st.line || '');
    return { delivers: [chain || 'CBFDW08.derives.json serves no act or method of this question', step].filter(Boolean).join(' · '), usage: how + (acts.length ? '; ' + acts.filter(function (x, i) { return acts.indexOf(x) === i; }).join(', ') : '') };
  },
  /* what Content Canvas is asked for, found building and playing this widget (the router's own refusals carry their asks too) */
  ccAsks: [
    FRAME,
    'a fraction.strip-stack of round wholes, or a sheet.grid, in a several-pictures slot (S05): drawn at its own size, it overflows its slot into the next picture (G4 Q383\u2019s three rotis per option, G4 Q301\u2019s cards); a bar strip-stack fits (Q389, Q396)',
    'a loose piece in its group\u2019s colour: a printed piece lifted out beside its gap (G4 Q46, its figure\u2019s out: 1) is fraction loose with shaded [1], but a whole drawn loose refuses hue, hues and names ("its parts in place"), so the lifted piece cannot keep the colour the story names',
    'a move\u2019s parts read from the values (move:countBadge index, hues by part): after a step that takes any N parts (until len(values.shaded)), a later step\u2019s countBadge and the group hues are fixed indices, so a child who shaded parts 3 and 4 sees the badges and colours on parts they did not shade (G4 Q767, Q768, Q770); {picked} fills only the tapping step\u2019s own afterRight. Wanted: index from values.shaded or its complement, and a shaded part taking its step\u2019s hue',
    'a parted pizza circle draws nothing (271db1a): fraction.circle with material pizza, parted true and nothing shaded gives every sector fill --cc-surface, stroke none and no pizza art, so G4 Q768\u2019s printed pizza in 8 slices is a blank card in every form (plain draws the sectors with --cc-body edges; a parted chocolate bar, G4 Q533, draws its art)',
    'a round whole in 9 parts drawn round (KIT.127: the shape carries the maths): G4 Q775\u2019s dhokla (need.whole circle, 9 parts) is refused a circle by route:circle-friendly-parts (2, 3, 4, 5, 6, 8, 10, 12 only) and falls to fraction.bar by route:bar-is-the-default-fraction; ninths (and sevenths, elevenths) on a circle',
    'countBadge on a fraction.strip-stack whose pieces carry their names (labels unit): the numerals of the last whole counted stand over the names (they give way only when the next count starts), so a compare that counts each whole leaves "1 2 3 4 5" printed on "1/5"; the numerals should give way to the named label at the end of every count, as the move says',
    'a gesture step\'s wrong tap told to the host: the board judges it itself (respond: move:judge on the part) and tells the host nothing (no cc:act, no onWait again), so the question\'s reply for the part tapped (its slips, or its miss line) is never said; the board should raise the part tapped and its verdict (cc:act pick, or onWait again with them)',
    'expect.play as a list: a learner step\'s shown answer (played after two wrong tries) is one act, so a step whose key is several parts (G4 Q777: parts 0 and 1) shows only the first coloured; convert-common takes play[0] because the board plays one',
    'gather on fraction.circle / fraction.bar (pull a group\u2019s parts out beside the whole, as fraction.gather does on a shape)',
    'check a step\'s act against the composition before it plays (copyRow of a whole of another size, layOn of circle rows of different sizes are refused only at play): until then a question whose values disagree with its moves compiles and is refused when played; the widget does not repeat the refusal'
  ],
  /* sequences: questions written on the widget directly, each its starting values and its steps in the widget's moves (Presets) */
  sequences: [
    { id: 'pizza', label: 'Cut, then colour the parts taken', sees: 'A pizza cut into 4 equal parts; the child colours the 2 taken and writes the fraction.',
      params: { shape: 'circle', cut_pattern: 'from the centre in slices', denominator: 4, opens_as: 'whole', texture: 'pizza', taken: 2 },
      steps: [{ stage: 'comprehend', ask: 'The pizza is cut into 4 equal parts.', moves: ['cut'] },
              { stage: 'connect', ask: 'Sanjay ate 2 parts. Colour the parts he ate.', moves: [], turn: 'Tap the picture', right: ['take'] },
              { stage: 'compute', ask: 'What fraction did he eat?', moves: [], turn: 'MCQ', right: ['write'] }] },
    { id: 'groups', label: 'The parts someone has, in their colour, counted', sees: 'A roti in 6 parts; Suresh has 2, coloured in azure and counted.',
      params: { shape: 'circle', cut_pattern: 'from the centre in slices', denominator: 6, opens_as: 'whole', texture: 'roti', taken: [1, 2], groups: [{ parts: [1, 2], colour: 'azure', words: 'Suresh' }] },
      steps: [{ stage: 'comprehend', ask: 'The roti is cut into 6 equal parts.', moves: ['cut'] },
              { stage: 'connect', ask: 'Colour Suresh’s parts.', moves: [], turn: 'Tap the picture', right: ['take'] },
              { stage: 'compute', ask: 'How many parts did Suresh get?', moves: ['count'], turn: 'Type a number' }] },
    { id: 'strip', label: 'A strip cut, a share coloured', sees: 'A strip cut into 5 equal parts; the child colours 1.',
      params: { shape: 'strip', cut_pattern: 'across in strips', denominator: 5, opens_as: 'whole', taken: 1 },
      steps: [{ stage: 'comprehend', ask: 'Cut the strip into 5 equal parts.', moves: ['cut'] },
              { stage: 'compute', ask: 'Colour one part. What fraction is it?', moves: [], turn: 'Tap the picture', right: ['take', 'write'] }] }
  ],
  /* a question written on the widget directly (what a new question looks like): a whole cut into quarters, one shaded */
  sample: { widget_id: 'CBFDW08', params: { shape: 'circle', cut_pattern: 'from the centre in slices', wholes: 'one', denominator: 4, opens_as: 'whole', shaded_n: 0 },
    text: [{ slot: 'label', text: '', id: 'result' }], tags: { item: 'sample-CBFDW08', name: 'Sample: one quarter' },
    forms: { steps: [
      { id: 'cut', by: 'by:app', stage: 'stage:comprehend', verb: 'verb:cut', line: 'Watch: the whole is cut into 4 equal parts.', do: [{ component: 'model', interaction: 'interaction:fraction.slice', args: {} }] },
      { id: 'take', by: 'by:learner', stage: 'stage:compute', verb: 'verb:take', line: 'Shade 1 of the 4 equal parts.', do: [{ component: 'model', update: { shadeable: true } }],
        expect: { answer: 'answer:on-model', component: 'model', interaction: 'interaction:fraction.shade', right: { '==': ['interaction', { lit: 'shade' }] }, play: { component: 'model', interaction: 'interaction:fraction.shade', args: { part: 0, on: 'on' } } },
        afterRight: { line: '1 of 4 equal parts: one quarter.', do: [{ slot: 'label', text: '1 of 4 equal parts' }] }, afterWrong: { after: 'after-wrong:reply', line: 'Tap one of the five parts.' } }] } }
});


/* the parts' words, brought in once the whole stands in its parts: the names set, and faded in on their parts (labels) */
/* the parts' names a call gives on one whole: part_words, or whole_words given part by part (a list, or keyed by part) */
function partNames(p, n) { var w = namesOf(p, n); if (w) return w.slice(0, n);
  var ww = p.whole_words; if (!ww || typeof ww !== 'object') return null; var l = toList(ww, n).slice(0, n); return l.some(function (x) { return x; }) ? l.map(function (x) { return x || ''; }) : null; }
/* the parts a move's `on` names on a cut shape: names (part names), places from 0 or groups (g1), "D,C" or "3,2" or "g1"; null when none */
function partsNamed(p, P, on) { if (on == null || on === '') return null; var out = [];
  String(on).split(',').forEach(function (x) { x = x.trim(); var l = /^g\d+$/.test(x) ? groupParts(p, x).map(Number) : [partIndex(P, x)];
    l.forEach(function (i) { if (i >= 0 && (!P.n || i < P.n) && out.indexOf(i) < 0) out.push(i); }); });
  if (!out.length) throw NotYet('no part ' + JSON.stringify(on) + ' on the whole (its parts: ' + ((P.partNames || []).filter(Boolean).join(', ') || '0 to ' + ((P.n || 1) - 1)) + ')');
  return out; }
/* a part a move or a key names: its name (part names), or its place from 0 */
function partIndex(P, s) { s = String(s == null ? '' : s).trim(); var k = (P.partNames || []).indexOf(s); if (k < 0 && /^\d+$/.test(s)) k = +s; return k >= 0 && k < (P.n || 0) ? k : -1; }
function namesOf(p, n) { var w = p.part_words ? toList(p.part_words, n) : []; return w.some(function (x) { return x; }) ? w.map(function (x) { return x || ''; }) : null; }
function nameIn(p, n, M, S, P) { var w = namesOf(p, n); if (!w || S.named || !S.cut) return []; S.named = true;
  var f = nameFit(P, { whole: false, parted: true, cuts: [] }, w);
  return (f.names ? [{ component: 'model', update: { names: f.names }, move: 'move:fadeIn', part: 'label' }] : []).concat(namesBeside(P, w, f.beside)); }
/* a name that does not fit on its part (Content Canvas 5d51166, limit:fraction.name-fits: "a name stands on its part, since words never
   shrink"; a name wider than its part is refused, and the limit says: name the parts beside the model with a note). The names that fit
   stay on their parts; each one that does not is left off them and written beside its part (move:note, role name: over a bar's part, as
   CBFDW08's other words on a part are; beside a circle's sector). Content Canvas's own check decides, one name at a time
   (ContentCanvas.validate on the whole's values with that name alone). -> { names: the names on the parts, or null when none is left;
   beside: the parts whose name is written beside } */
function nameFit(P, values, w) {
  var C = root.ContentCanvas, comp = (P && P.comp) || {}, m = /^variant:([a-z-]+)\.(.+)$/.exec(comp.component || '');
  if (!w || !C || typeof C.validate !== 'function' || !m || m[1] !== 'fraction') return { names: w, beside: [] };
  var on = w.slice(), beside = [];
  w.forEach(function (t, i) { if (!t) return; var one = w.map(function (x, k) { return k === i ? x : ''; });
    try { C.validate({ type: m[1], variant: m[2], values: Object.assign({}, comp.values, values, { names: one }) }); }
    catch (e) { if (/A name fits on its part/.test(String(e && e.message))) { on[i] = ''; beside.push(i); } } });
  return { names: on.some(function (x) { return x; }) ? on : null, beside: beside };
}
/* a name beside a circle's sector stands outward from it (move:note place out, Content Canvas 13ddc7e, 8 Dec 2026): along the sector's
   middle, past the arc, clear of the other sectors and of the fraction written beside the whole (G4 Q65's five friends, Q46's Sumedha);
   the other places stand off the sector's box and land on the circle. A bar's name stands over its part. */
function namesBeside(P, w, beside) {
  var circle = ((P && P.comp) || {}).component === 'variant:fraction.circle';
  return (beside || []).map(function (i) { return { component: 'model', move: 'move:note', part: 'cell', index: [i], args: { text: String(w[i]), role: 'name', place: circle ? 'out' : 'over' } }; });
}
function actWhole(m, p, P, S, M, badge, say, tap, ctx) {
  var n = P.n, circle = P.comp.component === 'variant:fraction.circle';
  // parts pointed at: verb:focus, realised on this component as Content Canvas's vocabulary says (moveFor): move:rest, lifted before the next
  // move that changes the picture; or move:focusFrame round the parts, which a board cannot yet move or take away (FRAME)
  var fm = CC.moveFor('verb:focus', P.comp.component);
  var unrest = { component: 'model', move: 'move:unrest', part: 'cell' };
  var point = function (list) { var key = list.join(',');
    if (S.rested === key) return [];   // already the part looked at
    // a frame round the parts pointed at, that travels to the next parts and leaves (cc08-ai frame, AI proposed: Content Canvas's focusFrame
    // can neither move nor leave, FRAME)
    if (fm === 'move:focusFrame') { S.rested = key; S.framed = true; return [{ ai: 'frame', part: 'cell', index: list, when: 'after' }]; }
    if (fm !== 'move:rest') throw NotYet('cc: verb:focus on ' + P.comp.component + ' is ' + fm + ', which the widget does not play');
    var out = S.rested ? [unrest] : []; S.rested = key; return out.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: list }]); };
  var out = actWholeMove();
  // a move that changes the picture (a cut, a part coloured, the parts numbered) lifts the rest first
  if (S.rested && out.some(function (a) { return a.interaction || a.move === 'move:countBadge'; }) && !out.some(function (a) { return a.move === 'move:rest' || a.move === 'move:focusFrame'; })) {
    if (S.framed) { S.framed = false; S.rested = false; out = [{ ai: 'unframe', when: 'before' }].concat(out); } else { S.rested = false; out = [unrest].concat(out); } }
  return out;
  function actWholeMove() {
  // a round sheet folds (cc08-ai foldRound): each fold is in half again, played from flat and opened, so its creases stay; it is never cut
  if (P.roundSheet) { if (m.do === 'fold') { var nf = (S.creases || 0) + 1; if (nf > foldsFor(n)) return []; S.creases = nf; S.cut = Math.pow(2, nf) >= n; return [{ ai: 'foldRound', folds: nf, n: n, when: 'before' }]; }
    if (m.do === 'unfold') return [];
    if (['cut', 'keep', 'try', 'mark', 'kfold', 'kunfold', 'apart', 'back', 'gather'].indexOf(m.do) >= 0) throw NotYet(m.do + ' on a round sheet: it is folded, not cut');
    if (!S.cut && ['take', 'shade', 'number', 'count', 'write', 'judge', 'focus', 'check'].indexOf(m.do) >= 0) throw NotYet(m.do + ' on a round sheet not yet folded into its parts'); }
  switch (m.do) {
    case 'cut': {
      if (S.cut) return [];
      if (P.rounds) {   // the round the move names (on), else the next: every k-th line, the rounds before it already cut
        var to = m.on ? Math.min(+m.on, p.stages.length) : S.round + 1, sl = [];
        for (var r = S.round + 1; r <= to; r++) sl.push(M('fraction.slice', cutArgs(p, { every: roundEvery(p.stages, r) })));
        S.round = Math.max(S.round, to); S.cut = S.round >= p.stages.length; return sl.concat(S.cut ? nameIn(p, n, M, S, P) : [], roundMarks(p, P, S).map(function (a) { return Object.assign({}, a, { opening: false, when: 'after' }); }));
      }
      S.cut = true; return [M('fraction.slice', cutArgs(p))].concat(nameIn(p, n, M, S, P));
    }
    case 'take': case 'shade': {
      var list = m.on ? groupParts(p, m.on) : takenParts(p).filter(function (i) { return S.shaded.indexOf(i) < 0; });
      if (!m.on && typeof p.taken === 'number' && !Array.isArray(p.taken)) { list = []; for (var i = S.shaded.length; i < Math.min(n, S.shaded.length + p.taken); i++) list.push(i); }
      // the child taps parts already coloured (a given): a gesture step (onModel), the colour left as it is; once right they are pointed at
      if (tap && list.some(function (i) { return S.shaded.indexOf(i) >= 0; })) { S.tapGiven = list.slice(); S.rested = null; return point(list); }
      if (tap) { S.tapList = list.slice(); list.forEach(function (i) { if (S.shaded.indexOf(i) < 0) S.shaded.push(i); }); return list.map(function (i) { return M('fraction.shade', { part: i, on: 'on' }); }); }
      var already = list.filter(function (i) { return S.shaded.indexOf(i) >= 0; }), more = list.filter(function (i) { return S.shaded.indexOf(i) < 0; });
      more.forEach(function (i) { S.shaded.push(i); });
      return (already.length ? point(already) : [])
        .concat(more.map(function (i) { return M('fraction.shade', { part: i, on: 'on' }); }));
    }
    // fold on the last round's cuts (on r<k>): each big piece's two halves, the second turned onto the first (cc08-ai flipPairs)
    case 'fold': { var rp = roundPairs(p, P, m); if (!rp) throw NotYet('fold on a ' + (circle ? 'circle' : 'bar') + ': only on a round\u2019s cuts (on r<k>, the last round)');
      if ((S.round || 0) < p.stages.length && !S.cut) throw NotYet('fold on r' + p.stages.length + ' before that round is cut');
      return [{ ai: 'flipPairs', pairs: rp.pairs, axis: rp.axis, when: 'after' }]; }
    case 'tapcount': if (childCount(P, S, tap)) return [];   // by the app it numbers every part in turn, as number (falls through)
    case 'number': if (S.allNumbered === true) return []; if (S.allNumbered) S.allNumbered = true; S.numbered = S.cut;   // after a tap count the numbers stand
      return /^see/.test(ctx.where || '') && readsOff(p, P) ? placed(countMoves(first(n), n), 'outside') : countMoves(first(n), n);
    case 'count': { var c = m.on ? groupParts(p, m.on) : S.shaded.length ? S.shaded : takenParts(p);
      // a count after number counts its own parts, 1, 2 …, the numbers giving way to it (6 Dec 2026, G4 marigold: a count on the one bed
      // drew no 1, only pointed at it); after the child's own count (tapcount) its numbers stand and the count points at its parts
      if (S.numbered && S.allNumbered === true) return point(c);
      // See it done reads a fraction off in one order (B008): the parts numbered round the whole stay, small and grey (Content Canvas),
      // and the asked parts are counted inside them
      var round = /^see/.test(ctx.where || '') && readsOff(p, P), cm = countMoves(c, n);
      if (round) cm = placed(cm, 'inside');
      var un = S.numbered && !round ? [unnumber(ctx, cm.reduce(function (t, a) { return t + (a.index || []).length; }, 0))] : []; S.numbered = false;
      return un.concat(cm, m.on ? [{ ai: 'ofTotal', text: c.length + ' of ' + n, parts: c, when: 'after' }] : []); }   // a share counted ends with "k of n"
    // write (fixed 4 Dec 2026, AI proposed): the fraction stacked, top over bottom, beside the whole's end (move:note, role fraction); before,
    // a line of words under the picture wrote it flat (2/5)
    // the fraction stands by the parts it names, clear of the counts (AI proposed, KIT.128; G4 Q58's 3/18 sat on the count 18, the A15
    // preset's 2/5 read as "4 2/5"): over those parts on a bar (its counts stand under it), beside the whole on a circle (its counts stand
    // inside the sectors)
    case 'write': { var wo1 = onList(m.on);   // write on more than one share (on "g1,g2"): a fraction on each share named
      if (wo1.length > 1 && circle) throw NotYet('write on more than one share of a circle: Content Canvas writes its note beside the whole for one share; a second note lands on the slices');
      if (wo1.length > 1) return wo1.map(function (o) { var gp = groupParts(p, o).filter(function (i) { return i >= 0 && i < n; }); if (!gp.length) throw NotYet('write on ' + o + ' with no parts');
        return { component: 'model', move: 'move:note', part: 'cell', index: gp, args: { text: bySize(m) ? simplest(gp.length, n) : gp.length + '/' + n, role: 'fraction', place: circle ? 'beside' : 'over' } }; });
      var wp = m.on ? groupParts(p, m.on) : S.shaded.length ? S.shaded.slice() : takenParts(p), top = m.on ? wp.length : Math.max(S.shaded.length, takenParts(p).length);
      wp = wp.filter(function (i) { return i >= 0 && i < n; }); if (!wp.length) wp = [n - 1];
      return [{ component: 'model', move: 'move:note', part: 'cell', index: circle ? first(n) : wp, args: { text: bySize(m) ? simplest(top, n) : top + '/' + n, role: 'fraction', place: circle ? 'beside' : 'over' } }]; }
    // one part gathered is that part itself, already pointed at by the take; parts gathered into a whole's outline beside it need Content
    // Canvas: fraction.gather plays on fraction.shape only (component-specs.json fraction.interactions.gather.variants), and the router gives a circle or bar
    // gather (AI proposed, 4 Dec 2026): Content Canvas's fraction.gather plays on fraction.shape only, so the group's parts are copied out beside
    // the whole with move:glide (copy: the parts stay in place, their copies travel); the outline of a whole round them is a Content Canvas ask
    case 'gather': { var gl = m.on ? groupParts(p, m.on) : S.shaded.length ? S.shaded.slice() : takenParts(p); if (!gl.length) return [];
      S.gathered = gl.slice();
      return [{ component: 'model', move: 'move:glide', part: 'cell', index: gl, args: circle ? { dx: 220, copy: true, stagger: 150 } : { dy: 90, copy: true, stagger: 150 } },
              { ai: 'outline', when: 'after' }]; }   // the whole's outline round them (cc08-ai, AI proposed)
    // judge, played by the app (AI proposed): the parts taken marked right, inside them, and the first other part marked wrong (move:judge)
    case 'judge': { var jr = m.on ? groupParts(p, m.on) : S.shaded.length ? S.shaded.slice() : takenParts(p), jw = first(n).filter(function (i) { return jr.indexOf(i) < 0; })[0];
      return jr.map(function (i) { return { component: 'model', move: 'move:judge', part: 'cell', index: [i], args: { state: 'correct', at: 'inside' } }; })
        .concat(jw != null ? [{ component: 'model', move: 'move:judge', part: 'cell', index: [jw], args: { state: 'wrong', at: 'inside' } }] : []); }
    // focus, the shares only (AI proposed): the coloured parts kept lit and the rest dimmed (move:rest names the parts kept lit). A circle's
    // parts dim visibly; a bar draws its parts' outlines apart, so a white part at rest looks the same in light theme (a Content Canvas ask)
    case 'focus': { var fl = S.shaded.length ? S.shaded.slice() : takenParts(p); S.rested = fl.join(','); return [{ component: 'model', move: 'move:rest', part: 'cell', index: fl }]; }
    // check, are the parts equal? (AI proposed): a copy of the first part glides onto the next (move:glide copy), and it is marked as it lands
    // (the parts of a whole the widget cuts are equal, so right); a verdict worked out from unequal printed parts waits for those parts
    case 'check': { if (n < 2) return []; var ck = m.on != null ? +m.on : 0, to = (ck + 1) % n;
      return [{ component: 'model', move: 'move:glide', part: 'cell', index: [ck], args: { to: { part: 'cell', index: to }, copy: true } },
              { component: 'model', move: 'move:judge', part: 'cell', index: [to], args: { state: 'correct', at: 'inside' } }]; }
    // apart (AI proposed): the parts drawn a little apart (move:part); a bar's parts already stand apart, so it shows on a circle
    case 'apart': S.parted = true; return [{ component: 'model', move: 'move:part', part: 'cell', args: { gap: 10 } }];
    // back (AI proposed): the parts moved apart put back in place (move:unpart); with nothing moved apart it plays nothing
    case 'back': if (!S.parted) return []; S.parted = false; return [{ component: 'model', move: 'move:unpart', part: 'cell' }];
    // try a line (AI proposed): the line tried is drawn across the whole (cc08-ai tryLine); when it makes equal parts it turns green, the whole
    // is cut along it and each part marked right; when not (on: 'wrong'), it turns red and is crossed, and the whole stays as it was
    case 'try': { var wrong = m.on === 'wrong' || m.right === false, at = n > 1 ? 1 / n : 0.5;
      if (wrong) return [{ ai: 'tryLine', right: false, at: n === 2 ? 1 / 3 : at / 2, when: 'before' }];
      var tr = S.cut ? [] : [M('fraction.slice', cutArgs(p))]; S.cut = true;
      return [{ ai: 'tryLine', right: true, at: at, when: 'before' }].concat(tr, first(n).map(function (i) { return { component: 'model', move: 'move:judge', part: 'cell', index: [i], args: { state: 'correct', at: 'inside' } }; }), [{ ai: 'clearLines', when: 'after' }]); }
    // keep the right lines and cut along them (AI proposed): lines offered to choose from, each with its letter (cc08-ai offer); the right ones
    // turn green and the others leave with their letters (keep); then the whole is cut along the kept lines
    case 'keep': { if (S.cut) return []; S.cut = true; var offer = linesOffered(n, circle);
      return [{ ai: 'offer', lines: offer, when: 'before' }, { ai: 'keep', when: 'before' }, M('fraction.slice', cutArgs(p))].concat(nameIn(p, n, M, S, P), [{ ai: 'clearLines', when: 'after' }]); }
    // mark, the cut comes after square k (AI proposed): a note over that part (move:note)
    case 'mark': { var mk = Math.max(1, Math.min(n - 1, m.on != null ? +m.on : Math.ceil(n / 2)));
      return [{ component: 'model', move: 'move:note', part: 'cell', index: [mk - 1], args: { text: 'cut after square ' + mk, role: 'label', place: 'over' } }]; }
    // label, a whole's own words at its step (AI proposed): a note over the whole's middle part (move:note, at most 24 characters)
    case 'label': { var lw = String(p.whole_words || p.label || 'the whole').slice(0, 24);
      return [{ component: 'model', move: 'move:note', part: 'cell', index: [Math.floor((n - 1) / 2)], args: { text: lw, role: 'label', place: 'over' } }]; }
    // join, newcomers come in to share (AI proposed): that many people walk in beside the whole's end, each a lettered token (cc08-ai walkIn)
    case 'join': { var jn = +(m.on || p.joining || 2); return [{ ai: 'walkIn', count: jn, names: p.joining_names || [], when: 'after' }]; }
  }
  throw NotYet('move ' + m.do + ' on ' + P.comp.component.replace('variant:', ''));
  }
}
/* the lines offered to choose from (keep): the cuts that make n equal parts, and as many others that do not, lettered left to right (a bar) or
   round (a circle cut through its centre into 2 or 4) */
function linesOffered(n, circle) {
  var L = [];
  if (circle) { [90, 0].slice(0, n >= 4 ? 2 : 1).forEach(function (t) { L.push({ turn: t, right: true }); }); L.push({ turn: 35, right: false }); if (n >= 4) L.push({ turn: 125, right: false }); L.sort(function (a, b) { return b.turn - a.turn; }); }
  else { for (var k = 1; k < n; k++) L.push({ at: k / n, right: true }); var wr = [0.5 / n, 1 - 0.5 / n].slice(0, Math.max(1, Math.min(2, n - 1))); wr.forEach(function (a) { L.push({ at: a, right: false }); }); L.sort(function (a, b) { return a.at - b.at; }); }
  return L.map(function (o, i) { o.letter = 'ABCDEFGH'[i]; return o; });
}
/* ---- a ruled sheet (sheet.grid, as routed): a fold turns every part over its middle; opened, its creases stay and the parts double ---- */
function chain(p, upto) { var a = [], t = Math.max(1, takenParts(p).length), d = p.denominator || 2; for (var j = 0; j <= upto; j++) a.push((t << j) + '/' + (d << j)); return a.join(' = '); }
/* whether a later step (or See card) of this form writes: the form's own moves after the one playing (ctx.where names its step or card) */
function laterWrite(ctx) { var w = (ctx && ctx.where) || '', see = /^see/.test(w), at = +((/\[(\d+)\]/.exec(w) || [0, 0])[1]), call = (ctx && ctx.call) || {};
  var list = see ? (call.see_it_done || []).map(function (l) { return l || []; }) : (call.steps || []).map(function (st) { return [].concat(st.play || []); });
  return list.slice(at + 1).some(function (l) { return l.some(function (x) { return x && x.do === 'write'; }); }); }
/* whether this step or card, or a later one of the form, plays a lay of its own: a compare then only counts, and the lay waits for its move */
function actNamed(ctx) { return (((ctx && ctx.item) || {}).act || []).some(function (a) { return a && typeof a === 'object' && a.id; }); }
function layNamed(ctx) { var w = (ctx && ctx.where) || '', see = /^see/.test(w), at = +((/\[(\d+)\]/.exec(w) || [0, 0])[1]), call = (ctx && ctx.call) || {};
  var list = see ? (call.see_it_done || []).map(function (l) { return l || []; }) : (call.steps || []).map(function (st) { return [].concat(st.play || [], st.opens || []); });
  return list.slice(at).some(function (l) { return l.some(function (x) { return x && x.do === 'lay'; }); }); }
function sheetAct(m, p, S, M, say, ctx, P) {
  S.creases = S.creases || 0;
  // a fold or an unfold first takes away the marks a tap left on the parts (they would stay over the paper as it moves, G4 Q111, Q866)
  if (['fold', 'kfold', 'unfold', 'kunfold'].indexOf(m.do) >= 0) { var o0 = actSheet(m, p, S, M, say, ctx, P); return o0.length ? [{ component: 'model', move: 'move:unjudge', part: 'part' }].concat(o0) : o0; }
  return actSheet(m, p, S, M, say, ctx, P);
}
function actSheet(m, p, S, M, say, ctx, P) {
  switch (m.do) {
    case 'fold': {   // a fold the question does not open again is opened at once: the crease stays and the parts double
      if (S.folded) return [];
      var rest = ((ctx && ctx.moves) || []).slice(((ctx && ctx.at) || 0) + 1);
      if (rest.some(function (x) { return x && x.do === 'unfold'; })) { S.folded = true; return [M('sheet.fold')]; }
      S.creases++; return [M('sheet.fold'), M('sheet.unfold')];
    }
    case 'unfold': if (!S.folded) return []; S.folded = false; S.creases++; return [M('sheet.unfold')];
    // take or shade on the open sheet (AI proposed, KIT.128, 4 Dec 2026; G4 Q111): the coloured parts as the opened sheet shows them, its
    // finest parts numbered from 0. The child taps them (a gesture step on the sheet's parts, onModel); played by the app, they are
    // pointed at (move:rest keeps them lit). A folded sheet is opened first
    case 'take': case 'shade': { var tk = []; if (S.folded) { S.folded = false; S.creases++; tk.push(M('sheet.unfold')); }
      var col = sheetColoured(p, S, P); if (ctx && ctx.step && ctx.step.learner && ctx.step.answer === 'answer:on-model' && /\.play$/.test(ctx.where || '') && ctx.at === 0) { S.tapSheet = col; return tk; }
      // See it done on a sheet that opens plain: taking the share colours it (B206, G4 Q780: 1/5 was never on the picture)
      if (p.opens_as === 'whole' && !S.painted && ctx && /^see/.test(ctx.where || '')) { S.painted = true; return tk.concat([M('sheet.colour', { coloured: sheetGrid(p, S, P).lit })]); }
      return tk.concat([{ component: 'model', move: 'move:rest', part: 'part', index: col }]); }
    // kfold, fold kept folded for the next fold (AI proposed): sheet.fold, not opened again; the packet stays folded
    case 'kfold': S.kept = (S.kept || 0) + 1; return [M('sheet.fold')];
    // kunfold, open every fold kept folded (AI proposed): sheet.unfold once; every crease is kept and the parts double for each fold
    case 'kunfold': if (!S.kept) return []; S.creases += S.kept; S.kept = 0; return [M('sheet.unfold')];
    case 'number': {   // the open sheet's parts (its columns, doubled by each crease), each numbered (countBadge on part: part)
      var a = []; if (S.folded) { S.folded = false; S.creases++; a.push(M('sheet.unfold')); }   // a folded sheet shows no parts: it is opened first
      return a.concat(countMoves(first(sheetParts(P, S)), 0, 'part'));
    }
    case 'count': {   // the coloured parts of the open sheet, each numbered: sheet.grid names them part-coloured
      var c = []; if (S.folded) { S.folded = false; S.creases++; c.push(M('sheet.unfold')); }
      return c.concat(countMoves(first(sheetParts(P, S) * Math.max(1, +p.taken || 1) / Math.max(1, P.n)), 0, 'part-coloured'));
    }
    // double shows the doubling on the open sheet the fold left; where a later step or card of this form writes the new name, it counts and
    // writes nothing (a count of the parts, or the name, would answer that step before it asks); else it writes the name chain
    case 'double': {
      if (laterWrite(ctx)) { var dd = []; if (S.folded) { S.folded = false; S.creases++; dd.push(M('sheet.unfold')); } return dd; }   // nothing counted: the counts are the write step's answer
      // ×2 above and below the = (AI proposed): the names written stacked as an equation, the multiplier over and under each = (cc08-ai equation)
      return [{ ai: 'equation', chain: chain(p, S.creases).split(' = '), mult: '×2', when: 'after' }]; }
    /* written stacked right under the sheet, as double writes it (cc08-ai equation): the board's own label stood at the foot of the board,
       far below the sheet and small, and the frame that held both drew the sheet at a third of its box (B109; G4 Q867) */
    case 'write': return [{ ai: 'equation', chain: chain(p, S.creases).split(' = '), when: 'after' }];
  }
  throw NotYet('move ' + m.do + ' on a ruled sheet');
}
/* ---- many figures (G4 Q819, 10 Dec 2026) ---- */
/* wholes the story itself cuts ("Woody divides wooden planks", "Amma cuts") are cut on screen as Step by step opens, one after another,
   not found already cut (the cut was never seen). On your own and See it done keep the picture as printed. A whole given coloured, or one
   the question only shows cut ("the picture shows") or the story folds, is not cut */
function storyCuts(p, P, ctx) {
  if (!P || P.kind !== 'wholes' || p.opens_as !== 'cut') return false;
  var stem = String(((ctx && ctx.item) || {}).stem || '');
  return /\b(cuts|divides|splits|breaks|shares)\b|\b(cut|divided|split|broke|shared) (each|one|it|them|the|a|an|her|his|their)\b/i.test(stem);
}
/* the rows of the chart a step's moves name (their on and onto: a place, "place:piece", a whole's name, or a list of these); null where one
   names something else (a group), so nothing is dimmed on a guess */
function rowsNamedBy(s, p, n) {
  var out = [], bad = false, names = p.whole_words || {};
  [].concat(s.opens || [], s.play || []).forEach(function (m) { [m && m.on, m && m.onto].forEach(function (v) {
    if (v == null) return; String(v).split(',').forEach(function (t) {
      var head = t.split(':')[0].trim(), k = /^\d+$/.test(head) ? +head : -1;
      if (k < 0) Object.keys(names).forEach(function (i) { if (String(names[i]) === head) k = +i; });
      if (k < 0 || k >= n) bad = true; else if (out.indexOf(k) < 0) out.push(k); }); }); });
  return bad ? null : out;
}
/* a step's moves play after its answer and may name the right whole, so focus is taken only where the ask itself says which whole it is
   about ("the first plank", "the top pizza", "shape B"), never where it asks the child to choose one; on a step the child answers by
   tapping, only by its place ("first", "top"): a name alone ("Joy's piece", "cut for 9") is what the child has to find */
function askNamesOne(ask, p, tapped) {
  var t = String(ask || '');
  if (!t || /\b(which|whose|who|compare)\b/i.test(t)) return false;
  if (/\b(first|second|third|fourth|fifth|top|middle|bottom|left-hand|right-hand)\b/i.test(t)) return true;
  var names = tapped ? {} : p.whole_words || {};
  return Object.keys(names).some(function (i) { var w = String(names[i]).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); return w && new RegExp('[a-z,] ' + w + '\\b').test(t); });
}
/* the whole being worked stands in focus, the others rest (Content Canvas's move rest, kept lit: its parts); a step that names none, or all
   of them, shows every whole at full again */
function focusActs(s, ctx, p, P) {
  if (!P || P.kind !== 'wholes' || P.W.rows.length < 2) return [];
  var ks = askNamesOne((((ctx.item || {}).steps || [])[(ctx.step || {}).index] || {}).ask || s.ask, p, (ctx.step || {}).answer === 'answer:on-model') ? rowsNamedBy(s, p, P.W.rows.length) : null, key = ks && ks.length && ks.length < P.W.rows.length ? ks.sort().join(',') : '';
  if (key === (ctx.cc08focus || '')) return [];
  var was = ctx.cc08focus; ctx.cc08focus = key;
  var out = was ? [{ component: 'model', move: 'move:unrest', part: 'cell' }] : [];
  if (!key) return out;
  var cells = []; ks.forEach(function (k) { for (var j = 0; j < P.W.rows[k].d; j++) cells.push(P.W.off[k] + j); });
  return out.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: cells }]);
}
/* ---- the fraction chart, as it stands in one form: rows still uncut, rows waiting to be copied in, pieces shaded ---- */
/* ---- a shape with cuts (Content Canvas's figure · cut-shape, routed for visual-model:shape-with-cuts), ai_proposed 4 Dec 2026 (KIT.128):
   the question's own outline from the AI layer's library (outline: star, heart, leaf, house, kite, or vertices), lines named on it
   (fold_lines), one whole cut at given places (cut_at: unequal strips), or rounds that cut only some parts again (stages [2, {cut: [1], into: 2}]).
   Content Canvas draws and plays the shape (cutAt, foldOver, shadePiece, tint, its badges and marks); cc08-ai.js names the lines, gives a fold's
   verdict on its line with the part that sticks out, takes a tap on a line, draws a part cut again, and lays one part on another */
var HUES = ['teal', 'pink', 'gold', 'grape', 'azure'];   // the hues a cut shape's tints take (Content Canvas's CUT_HUES)
function shapePlan(p, r) {
  if (Array.isArray(p.row) && p.row.length) return rowPlan(p, r);
  var A = ai(), offer = r.choice.offer, v = Object.assign({}, r.choice.values, { lines: [], across: [], down: [], spokes: [], shaded: [], tints: [], offers: [], chosen: [], foldedOver: -1, faces: [], tag: '' });
  delete v.vertices;
  /* a whole Content Canvas cannot draw, given as its pieces (shape_parts {kind: polygon, kite, oval, ring, triangles, squares}; AI proposed,
     KIT.128, 13 Dec 2026, Admin's ruling 13: hexagon, octagon, pentagon, oval, kite of 8 triangles, cross or joined squares, trapezium in
     triangles, ring of parts): cc08-ai shapeParts draws the pieces and Content Canvas is given them as they are (outline pieces, faces), as
     the zigzag's are, so the whole stands cut from frame 0 in every form and its pieces take a tap, a colour, a count and a write; each
     piece's share is 1 over the pieces when they are the same size. Its cuts are given, so it never opens whole, and no other cut joins them */
  var spp = A.shapeParts(p);
  if (spp) { if (p.opens_as === 'whole') throw NotYet('shape_parts opening whole: its pieces are given, so the whole opens cut (opens_as cut or shaded)');
    /* its own cuts named (CBFDW08 v54, AI proposed, KIT.128, 15 Dec 2026; the book's triangle in 3 kites, BOOK-Q-43972-ch04-61-3-2): fold_lines
       that are `through` lines drawn part way, each along a cut between two of its pieces, name those cuts, so a fold on one turns a piece
       over it onto the next (cc08-ai partFold) and a tap on it is taken; they cut nothing new */
    var spl = Array.isArray(p.fold_lines) && p.fold_lines.length ? A.lines(p) : null;
    if (spl) { var spart = A.partial(p, spl.lines);
      if (spart.length !== spl.lines.length || !(p.fold_lines || []).every(function (l) { return l && typeof l === 'object' && Array.isArray(l.through); }))
        throw NotYet('shape_parts with fold_lines drawn right across: name its own cuts only, each a through line from the centre to the edge (drawn part way)');
      spl.lines.forEach(function (l, k) { var pf = A.partFold(p, k); if (!pf) throw NotYet('shape_parts fold line ' + spl.names[k] + ' lies along no cut between two of its pieces'); }); }
    if ((Array.isArray(p.cut_at) && p.cut_at.length) || isGrid(p) || isDiagrid(p) || A.recutRounds(p) || p.join_dots || p.zigzag || p.outline || p.vertices)
      throw NotYet('shape_parts with other cuts or another outline (cut_at, a grid, rounds, join_dots, zigzag, outline or vertices): shape_parts gives the whole and every cut');
    v.outline = 'pieces'; v.faces = spp.faces; delete v.vertices; if (spp.offsets) v.offsets = spp.offsets;   // moved, apart (CBFDW08 v50)
    var P0 = { kind: 'shape', need: r, lines: [], names: [], covers: [], n: spp.faces.length, shares: spp.shares, cuts: null, recut: null, shapeParts: spp, faces: spp.faces, zigzag: null };
    if (spl) { P0.lines = spl.lines; P0.names = spl.names; P0.partial = spl.lines.map(function (_, k) { return k; }); }
    var sw = partNames(p, P0.n); if (sw) { v.names = sw; P0.partNames = sw; }
    P0.cutLines = null; P0.cutCovers = []; P0.lineLetters = !!spl && p.line_letters !== false && (p.fold_lines || []).some(function (l) { return l && l.name; });
    P0.comp = { id: 'model', slot: 'model', component: offer, values: v };
    return P0; }
  if (p.shape === 'own outline') { v.outline = 'traced'; v.vertices = A.vertices(p); }
  /* a rectangle, square or strip at a given aspect (aspect "4:5", width to height; AI proposed, KIT.128, 7 Dec 2026; G4 Q37: the book's
     square is 4 dots wide and 5 tall): drawn as Content Canvas's traced outline at that aspect (its own rectangle has one shape) */
  else if (p.aspect != null && p.aspect !== '' && ['rectangle', 'square', 'strip'].indexOf(p.shape) >= 0) { v.outline = 'traced'; v.vertices = A.vertices(p); }
  else if (p.aspect != null && p.aspect !== '') throw NotYet('aspect on a ' + p.shape + ': a rectangle, square or strip takes an aspect');
  else if (['rectangle', 'square', 'circle', 'triangle', 'hexagon'].indexOf(p.shape) >= 0) v.outline = p.shape;
  else if (p.shape === 'strip') v.outline = 'rectangle';
  else throw NotYet('cc: ask:books-outline: a ' + p.shape + ' with cuts: give its outline (shape own outline, outline from the library or vertices)');
  var P = { kind: 'shape', need: r, lines: [], names: [], covers: [], n: 0, shares: null, cuts: null, recut: null };
  /* upright strips each cut by a zigzag (stepped) cut into 2 pieces (zigzag: {strips, path}; AI proposed, KIT.128, 6 Dec 2026; G4 Q79's
     square, Maths Mela G4 p.78): Content Canvas is given the pieces as they are (outline pieces, faces, in their stated order: strip by
     strip, the piece left of the cut first), so the cut is on the picture from frame 0 in every form; the pieces take a tap, a colour, a
     count and a write like any part, and their share is 1 over the pieces when they are the same size. A piece is its partner turned
     half round, so they are compared by Lay · a part turned (layturn, turn 180), never by a fold or a slide */
  var zz = A.zigzag(p);
  if (zz) { if (p.opens_as === 'whole') throw NotYet('a zigzag cut opening whole: the strips and their zigzag cuts are given, so the whole opens cut (opens_as cut or shaded)');
    if ((Array.isArray(p.fold_lines) && p.fold_lines.length) || (Array.isArray(p.cut_at) && p.cut_at.length) || isGrid(p) || isDiagrid(p) || A.recutRounds(p) || p.join_dots)
      throw NotYet('a zigzag cut with other cuts (fold_lines, cut_at, a grid, rounds or join_dots): the zigzag gives every cut of the whole');
    v.outline = 'pieces'; v.faces = zz.faces; delete v.vertices; P.zigzag = zz; P.faces = zz.faces; P.n = zz.faces.length; P.shares = zz.shares;
    var zw = partNames(p, P.n); if (zw) { v.names = zw; P.partNames = zw; }
    P.cutLines = null; P.cutCovers = []; P.lineLetters = false; P.comp = { id: 'model', slot: 'model', component: offer, values: v };
    return P; }
  var L = A.lines(p); if (L.lines.length) { v.lines = L.lines; P.lines = L.lines; P.names = L.names; P.covers = A.covers(p); }   // lines drawn on the whole: the question's picture
  /* a line drawn only part way (a `through` line with an end inside the outline; KIT.128, 5 Dec 2026): Content Canvas cuts along a line
     right across the shape, so it is given the parts as they are (outline pieces) and the full lines only; the partial line is the
     layer's, drawn between its ends, and a fold finds its line among Content Canvas's by geometry */
  var pc = L.lines.length ? A.partCut(p, L.lines) : null;
  if (pc) { v.outline = 'pieces'; v.faces = pc.faces; delete v.vertices; v.lines = pc.full; P.partial = pc.partial; P.n = pc.faces.length; }
  /* an own outline whose sides turn inward (a plus, steps, a cross, squares set off, a hexagon curved in), cut by its lines (CBFDW08 v53):
     Content Canvas is given its parts as they are (outline pieces) and no lines; the layer draws the lines inside the outline. Its lines
     take no fold (no side folds over a line of such a shape as a half-plane does) */
  var kc = !pc && L.lines.length && !p.join_dots ? A.concaveCut(p, L.lines) : null;
  if (kc) { v.outline = 'pieces'; v.faces = kc.faces; delete v.vertices; v.lines = []; P.concave = true; P.n = kc.faces.length; }
  /* the parts' names (part_words; AI proposed, KIT.128, 6 Dec 2026; G4 Q37: A, B, C, D on the strips) written on the parts by Content Canvas
     (its piece names, each at its part's middle, clear of the lines), where the layer knows the parts the lines make; the lines then carry
     no letter unless the call names them (fold_lines[].name) */
  if (L.lines.length && !p.join_dots) { var fz = A.faces(p); P.faces = fz; if (fz) { if (!P.n) P.n = fz.length; var pw = partNames(p, fz.length); if (pw) { v.names = pw; P.partNames = pw; } } }
  P.lineLetters = p.line_letters !== false && (!P.partNames || (p.fold_lines || []).some(function (l) { return l && typeof l === 'object' && l.name; }));   // line_letters: false, the question has no lettered lines (G4 Q28; the Explore step)
  if (p.join_dots && P.lines.length) v.lines = [];   // join_dots: Content Canvas draws none of them; the AI layer holds them hidden until joined
  if (Array.isArray(p.cut_at) && p.cut_at.length) { var at = p.cut_at.map(Number).sort(function (a, b) { return a - b; });   // level cuts, from the top (strips one above another)
    P.cuts = p.cut_way === 'upright' ? { across: at } : { down: at }; P.n = at.length + 1;
    // cuts at equal places make equal parts: each part's share is 1 over the parts, so write names them (a square in strips, gap 3)
    if (at.every(function (t, k) { return Math.abs(t - (k + 1) / P.n) < 1e-6; })) { P.shares = []; for (var q = 0; q < P.n; q++) P.shares.push([1, P.n]); }
    // cuts at unequal places whose every part is a unit fraction of the whole (a half and two quarters, G4 Q120's sheet; handover E,
    // KIT.128, 5 Dec 2026): each part's share is its own, so write names a part, or parts of one size (2/4)
    else { var gaps = at.map(function (t, k) { return t - (k ? at[k - 1] : 0); }).concat([1 - at[at.length - 1]]), dens = gaps.map(function (g) { return g > 0 ? Math.round(1 / g) : 0; });
      if (dens.every(function (d, k) { return d >= 1 && Math.abs(1 / d - gaps[k]) < 1e-3; })) P.shares = dens.map(function (d) { return [1, d]; }); } }
  else if (isGrid(p)) {   // a grid: rows x cols equal parts, its upright cuts (across) and level cuts (down), numbered row by row
    var gr = +p.rows, gc = +p.cols, ac = [], dn = []; for (var gi = 1; gi < gc; gi++) ac.push(gi / gc); for (var gj = 1; gj < gr; gj++) dn.push(gj / gr);
    P.cuts = { across: ac, down: dn }; P.n = gr * gc; P.grid = { rows: gr, cols: gc }; P.shares = []; for (var gq = 0; gq < P.n; gq++) P.shares.push([1, P.n]); }
  // a grid cut corner to corner: its triangles as the parts cut again are given (pieces, each its share), its cuts drawn in rounds
  else if (isDiagrid(p)) { P.recut = A.diagrid(p); P.diagrid = { rows: P.recut.rows, cols: P.recut.cols, diagonal: p.diagonal || 'down' }; P.n = P.recut.faces.length; P.shares = P.recut.shares; }
  else if (A.recutRounds(p)) { if (v.outline === 'circle') v.outline = 'rectangle'; P.recut = A.recut(Object.assign({}, p, { shape: p.shape === 'circle' ? 'rectangle' : p.shape })); P.n = P.recut.faces.length; P.shares = P.recut.shares;
    // the rounds given cut (stages_cut, all when unset or 0, as on Content Canvas's own rounds): fewer than all, the whole opens in the
    // parts the given rounds leave, and Cut makes the rest (FRAME.17; AI proposed, KIT.128, 6 Dec 2026)
    var rg = +p.stages_cut || p.stages.length; if (rg >= 1 && rg < p.stages.length) P.recutOpen = A.recut(Object.assign({}, p, { shape: p.shape === 'circle' ? 'rectangle' : p.shape, stages: p.stages.slice(0, rg) })); }
  // the given cuts as lines on the whole (cut_at, or every cut of the rounds), so a fold can lay one part over the other along a cut
  // (ai_proposed, KIT.128; Admin, 4 Dec 2026, M07-A03: fold one part onto the other to show it covers or sticks out). Content Canvas folds
  // over the lines in its values, so they are given only where the whole opens already cut (opens_as cut): there they stand on the cuts
  P.cutLines = P.grid ? gridLines(A, p, P.grid) : A.cutLines(p, P); P.cutCovers = P.cutLines && P.cutLines.length ? A.covers(Object.assign({}, p, { shape: p.shape === 'circle' && P.recut ? 'rectangle' : p.shape }), P.cutLines) : [];   // which given cuts halve it, by the layer's own measure
  // (the cuts' lines go to Content Canvas only where it folds over one: one cut across the whole, or the rounds' cuts across it; strips
  // of three or more fold part on part, cc08-ai flipPart)
  if (P.cutLines && P.cutLines.length && !P.lines.length && p.opens_as !== 'whole') { P.foldCut = true; if (P.recut || P.grid || P.cutLines.length === 1) v.lines = P.cutLines;
    if (P.grid) { v.outline = 'pieces'; v.faces = gridFaces(A, p, P.grid); delete v.vertices; } }   // a grid given cut: its parts as they are
  // a grid cut on screen (opens_as whole): its cuts are given to Content Canvas as lines once it is folded over one (cc08-ai fold, asLines)
  if ((P.grid || P.diagrid) && p.opens_as === 'whole') P.foldCut = 'after the cut';
  if (v.outline === 'pieces' && hasUnits()) { var un = unitOf(v.faces); if (un) v.unit = un; }
  else if (Array.isArray(p.cut_at) && p.cut_at.length && P.cuts && hasUnits()) { var us = stripUnit(v, p, p.cut_at); if (us) v.unit = us; }
  P.comp = { id: 'model', slot: 'model', component: offer, values: v };
  return P;
}
/* unit squares where a size must be judged (B088; Design's rule of 23 Nov 2026; G4 Q37: "I can't visually compare A, B, C, and D"): a whole
   in parts of different sizes, every edge upright or level, carries Content Canvas's faint square grid (figure cut-shape `unit`), its side
   the largest that puts every corner on it, so each part is a whole number of squares. None where the parts are the same size (nothing to
   judge) or where the squares would be under 12 board units. Where this Content Canvas has no unit, nothing is passed */
function hasUnits() { var s = root.ContentCanvas && root.ContentCanvas.componentSpecs, f = s && s.figure; return !!(f && f.values && f.values.unit); }
function unitOf(faces) {
  if (!Array.isArray(faces) || faces.length < 2) return 0;
  var x0 = Infinity, y0 = Infinity, areas = [], i, k, F;
  for (i = 0; i < faces.length; i++) { F = faces[i]; var a = 0;
    for (k = 0; k < F.length; k++) { var q = F[k], r = F[(k + 1) % F.length]; if (Math.abs(q[0] - r[0]) > 0.5 && Math.abs(q[1] - r[1]) > 0.5) return 0;   // a slanted edge: squares do not fit it
      a += q[0] * r[1] - r[0] * q[1]; x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); }
    areas.push(Math.abs(a) / 2); }
  if (Math.max.apply(0, areas) - Math.min.apply(0, areas) < 0.02 * Math.max.apply(0, areas)) return 0;
  var ds = []; faces.forEach(function (G) { G.forEach(function (q) { [q[0] - x0, q[1] - y0].forEach(function (d) { if (d > 0.5) ds.push(d); }); }); });
  var least = Math.min.apply(0, ds);
  for (var m = 1; m <= 8; m++) { var n = least / m; if (n < 12) break; if (ds.every(function (d) { return Math.abs(d / n - Math.round(d / n)) * n < 0.7; })) return +n.toFixed(2); }
  return 0;
}
/* the same where a whole is cut into unequal strips (G4 Q863; Design's G4 review: sizes compared carry unit divisions): the side of the
   squares is the largest that puts every cut and both ends on the grid. A circle's strips differ in size even when equally wide. The box is
   Content Canvas's own for the outline (figure cut-shape). None where the strips are the same size, or where the cuts share no step of 12
   board units or more (G4 Q86 as recorded: cuts at 0.12 and 0.88 share only a step of 0.02) */
function stripUnit(v, p, at) {
  var box = { rectangle: [300, 140], square: [140, 140], circle: [144, 144] }[v.outline], level = p.cut_way !== 'upright'; if (!box) return 0;
  var cuts = [0].concat(at.map(Number).sort(function (a, b) { return a - b; }), [1]), w = cuts.slice(1).map(function (c, i) { return c - cuts[i]; });
  if (v.outline !== 'circle' && Math.max.apply(0, w) - Math.min.apply(0, w) < 0.02) return 0;
  var side = box[level ? 1 : 0], ds = cuts.slice(1).map(function (c) { return c * side; });
  for (var m = 1; m <= 8; m++) { var n = Math.min.apply(0, w) * side / m; if (n < 12) break; if (ds.every(function (d) { return Math.abs(d / n - Math.round(d / n)) * n < 0.7; })) return +n.toFixed(2); }
  return 0;
}
/* a grid's cuts as lines in Content Canvas's frame: its upright cuts left to right, then its level cuts top to bottom, each a little past
   the outline (cut k of a fold counts them in that order) */
function gridLines(A, p, g, ext) {
  var V = A.vertices(p), b = V && [Math.min.apply(0, V.map(function (q) { return q[0]; })), Math.min.apply(0, V.map(function (q) { return q[1]; })), Math.max.apply(0, V.map(function (q) { return q[0]; })), Math.max.apply(0, V.map(function (q) { return q[1]; }))];
  if (!b) return null; var out = [], R = function (x) { return Math.round(x * 10) / 10; }; ext = ext == null ? 16 : ext;
  for (var i = 1; i < g.cols; i++) { var x = R(b[0] + (b[2] - b[0]) * i / g.cols); out.push([x, R(b[1] - ext), x, R(b[3] + ext)]); }
  for (var j = 1; j < g.rows; j++) { var y = R(b[1] + (b[3] - b[1]) * j / g.rows); out.push([R(b[0] - ext), y, R(b[2] + ext), y]); }
  return out;
}
/* a grid's parts as Content Canvas's pieces given as they are (outline pieces, faces), row by row: a fold then lays each part of the side
   that moves, its cuts showing on the flap (a grid given as lines folds its side as one plain sheet) */
function gridFaces(A, p, g) {
  var V = A.vertices(p), xs = V.map(function (q) { return q[0]; }), ys = V.map(function (q) { return q[1]; }), x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys), w = Math.max.apply(0, xs) - x0, h = Math.max.apply(0, ys) - y0, out = [], R = function (x) { return Math.round(x * 10) / 10; };
  for (var j = 0; j < g.rows; j++) for (var i = 0; i < g.cols; i++) { var a = R(x0 + w * i / g.cols), b = R(x0 + w * (i + 1) / g.cols), c = R(y0 + h * j / g.rows), d = R(y0 + h * (j + 1) / g.rows); out.push([[a, c], [b, c], [b, d], [a, d]]); }
  return out;
}
/* a row of shapes, each in its own outline with its own cut (params.row; ai_proposed, KIT.128, 5 Dec 2026; G4 Q1, G4 Q153): each shape is
   Content Canvas's own figure · cut-shape in a cell of the model's slot (cc08-ai row), named by whole_words; the board's model, the
   router's cut shape, stays unseen under them. Its moves: open (the row as given), fold (every shape on its own cut at once, or the
   shapes `on` names: "Heart", "Heart,Star", "2", "Heart:1" its second line), unfold, judge (the right shapes ringed), spotlight, focus
   and light (only those lit); a tap step takes a tap on a shape (args.row, its place) */
function rowPlan(p, r) {
  var items = ai().row(p), v = Object.assign({}, r.choice.values, { outline: 'rectangle', lines: [], across: [], down: [], spokes: [], shaded: [], tints: [], offers: [], chosen: [], foldedOver: -1, faces: [], tag: '' });
  delete v.vertices;
  return { kind: 'shape', row: items, need: r, lines: [], names: items.map(function (x) { return x.name; }), covers: [], n: 0, shares: null, cuts: null, recut: null, cutLines: null, cutCovers: [],
    comp: { id: 'model', slot: 'model', component: r.choice.offer, values: v } };
}
/* the shapes `on` names: names (whole_words), places from 0, each with its line ("Heart:1"); null when none is named */
function rowOn(P, on) {
  if (on == null || on === '') return null; var out = [], lines = {};
  String(on).split(',').forEach(function (x) { var t = x.trim(), m = /^(.*?)(?::(\d+))?$/.exec(t), nm = m[1].trim(), k = P.names.indexOf(nm);
    if (k < 0 && /^\d+$/.test(nm)) k = +nm;
    if (!(k >= 0 && k < P.row.length)) throw NotYet('no shape ' + JSON.stringify(t) + ' in the row (its shapes: ' + P.names.join(', ') + ')');
    var ln = m[2] != null ? +m[2] : 0; if (!P.row[k].lines[ln]) throw NotYet('shape ' + P.names[k] + ' has no line ' + ln);
    if (out.indexOf(k) < 0) out.push(k); lines[k] = ln; });
  return { list: out, lines: lines };
}
/* a step about one shape of the row (its first move folds or lights that shape alone) gives it the picture while it is asked, the others
   resting (B116; behaviours list, 10 Dec 2026; G4 Q1: the leaf, then the heart, were lit only after the child answered); a step the child
   answers by tapping the shapes shows them all. Content Canvas lays the row (cc08-ai rowLight, ContentCanvas.spotlight) */
function rowAsked(P, ctx) {
  var m = /^steps\[(\d+)\]$/.exec(ctx.where || ''), st = ctx.step; if (!m || !st || !st.learner || st.answer === 'answer:on-model') return [];
  var s = ((ctx.call || {}).steps || [])[+m[1]] || {}, first = (s.play || [])[0];
  if (!first || ['fold', 'kfold', 'try', 'spotlight', 'focus', 'light'].indexOf(first.do) < 0) return [];
  var on = null; try { on = rowOn(P, first.on); } catch (e) { return []; }
  return on && on.list.length === 1 ? [{ ai: 'rowLight', keep: on.list, when: 'before' }] : [];
}
function rowRight(P) { return P.row.map(function (x, i) { return x.covers.length ? i : -1; }).filter(function (i) { return i >= 0; }); }
/* the shapes On your own's key names (a tap's accept by name, or the right options a shape's name begins: "C", "C (rectangle)"); null
   where it names none */
function rowKey(P, ctx) {
  var it = (ctx || {}).item || {}, out = [], add = function (t) { var s = String(t), k = P.names.indexOf(s);
    if (k < 0) P.names.forEach(function (n, i) { if (s.indexOf(n + ' ') === 0 || s.indexOf(n + '(') === 0) k = i; });
    if (k >= 0 && out.indexOf(k) < 0) out.push(k); };
  (Array.isArray(it.respond) ? it.respond : it.respond ? [it.respond] : []).forEach(function (r) { if (!r || typeof r !== 'object') return;
    if (r.type === 'tap_model' && Array.isArray(r.accept)) r.accept.forEach(add);
    (r.options || []).forEach(function (o) { var t = Array.isArray(o) ? o[0] : o && o.text, ok = Array.isArray(o) ? !!o[1] : !!(o && o.right); if (ok && t != null) add(t); }); });
  return out.length ? out : null;
}
function rowAct(m, p, P, S, ctx) {
  var rest = (ctx.moves || []).slice((ctx.at || 0) + 1), on = rowOn(P, m.on), all = P.row.map(function (_, i) { return i; });
  switch (m.do) {
    case 'open': case 'cut': return [];   // each shape opens with its own cut drawn
    case 'fold': case 'kfold': case 'try': {
      /* a row fold's mark by the step's verdict (move field `mark`, as on one shape's line; AI proposed, KIT.128, 14 Dec 2026,
         NEW-G4-790.2-Z04-1): "covers", a fold that covers but is not the answer's, leaves its shape and line with no tick and no cross;
         "right", kept folds on a shape given as its pieces give it its tick once it is open again. Without it: each fold's own measure */
      var rmk = m.mark;
      if (rmk != null && rmk !== 'covers' && rmk !== 'right') throw NotYet(m.do + ' mark ' + JSON.stringify(rmk) + ': "covers" (folds exactly, not the answer: no tick) or "right" (kept folds on a shape of pieces: its tick)');
      // kept folds on one shape given as its pieces (pieces: true; AI proposed, KIT.128, 14 Dec 2026): each folded on the paper as it lies
      if (m.do === 'kfold' && on && on.list.length === 1 && P.row[on.list[0]].pieces && (S.rowKept || rest.some(function (x) { return x && x.do === 'kfold'; }))) {
        if (rmk === 'covers') throw NotYet('kfold mark covers on ' + m.on + ': kept folds on a shape of pieces take "right" or no mark');
        var ki = on.list[0]; S.rowKept = (S.rowKept || 0) + 1; return [Object.assign({ ai: 'rowFoldKeep', shape: ki, line: on.lines[ki] || 0, at: P.row[ki].lines[on.lines[ki] || 0], first: S.rowKept === 1, when: 'after' }, rmk === 'right' ? { mark: 'correct' } : {})]; }
      var keep = m.do === 'kfold' || (m.do === 'fold' && rest.some(function (x) { return x && (x.do === 'unfold' || x.do === 'kunfold'); }));
      var list = on ? on.list : all, lines = on ? on.lines : {};
      var cover = list.map(function (i) { var pw = P.row[i].parts && P.row[i].parts[lines[i] || 0]; return pw ? !!pw.covers : P.row[i].covers.indexOf(lines[i] || 0) >= 0; });
      if (rmk != null && cover.indexOf(false) >= 0) throw NotYet(m.do + ' mark ' + rmk + ' on ' + P.names[list[cover.indexOf(false)]] + ': its fold does not cover');
      S.rowFolded = keep ? list : null;
      return [Object.assign({ ai: 'rowFold', shapes: list, lines: lines, cover: cover, open: !keep, when: 'after' }, rmk === 'covers' ? { mark: 'covers' } : {})]; }
    case 'unfold': case 'kunfold': if (S.rowKept) { S.rowKept = 0; return [{ ai: 'rowUnfoldKeep', when: 'after' }]; } if (!S.rowFolded) return []; S.rowFolded = null; return [{ ai: 'rowUnfold', when: 'after' }];
    case 'judge': case 'keep': return [{ ai: 'rowJudge', right: on ? on.list : rowRight(P), when: 'after' }];
    case 'spotlight': case 'focus': case 'light': {
      var lit = on ? on.list : rowRight(P);
      // B115: a light on every right shape that closes the whole play is its answer: they are ringed, as a judge rings them (G4 Q1)
      var plays = [].concat.apply([], ((ctx.call || {}).steps || []).map(function (x) { return x.play || []; })), last = plays[plays.length - 1];
      var closes = m.do === 'spotlight' && last && String(optionMove(last).on) === String(m.on) && optionMove(last).do === m.do;
      // a "pick the one that is NOT" question (ruling 16): its answer is the shape On your own's key names, not the shapes whose cut makes
      // halves, so a closing light on that answer, one shape or more, rings it as the answer (AI proposed, KIT.128, 14 Dec 2026;
      // NEW-G4-789.4-Z03-1: the last card, "The rectangle is not cut into two equal halves.", left the rectangle a plain outline)
      var key = rowKey(P, ctx), halves = rowRight(P), sorted = function (l) { return String(l.slice().sort()); }, notQ = !!key && sorted(key) !== sorted(halves);
      var judge = closes && (notQ ? sorted(lit) === sorted(key) : lit.length > 1 && sorted(lit) === String(halves));
      return [{ ai: judge ? 'rowJudge' : 'rowLight', keep: lit, right: lit, when: 'after' }]; }
  }
  throw NotYet('move ' + m.do + ' on a row of shapes: the row opens as given, folds each shape on its own cut, judges and lights its shapes');
}
/* the child taps shapes of the row: the step's key names them (their names, or places from 0), else the shapes whose cut makes halves;
   every one the key names is needed before the board hears the pick (as two cuts are), a wrong one is heard at once */
function rowTap(p, P, S, ctx) {
  var want = [], acc = [].concat(((ctx.step || {}).input || {}).accept || []);
  acc.forEach(function (k) { var s = String(k), i = P.names.indexOf(s); if (i < 0 && /^\d+$/.test(s)) i = +s; if (i >= 0 && i < P.row.length && want.indexOf(i) < 0) want.push(i); });
  var all = want.length > 1; if (!want.length) want = rowRight(P);
  if (!want.length) throw NotYet('a tap on the row: the step names no shape, and no shape\u2019s cut makes halves');
  return { do: [{ ai: 'rowArm', want: want, all: all, when: 'before' }, { ai: 'rowDisarm', when: 'after' }],
    expect: { right: { all: [{ 'in': ['interaction', { lit: ['pick'] }] }, { 'in': ['args.row', { lit: want }] }] }, play: undefined } };
}
/* a shape whose cuts are given, opened already cut (opens_as cut): its opening values, as Content Canvas's cutAt or the parts cut again
   leave it, so the cuts are on the opening picture in every form (Admin, 4 Dec 2026, M07-A03) */
function shapeOpenCut(p, P) {
  // every opening is still: the given cuts stand as they rest, the lines named on the whole too (G4 Q120's sheet: the middle line P and
  // the parts cut again; the level cut between Samina's two quarters was drawn over 1.2 s in every form and missing on the Hint; FRAME.17,
  // AI proposed, KIT.128, 6 Dec 2026). A line drawn part way gives the whole as its own parts (partCut), so it opens as that
  // a line drawn part way: the whole is already its own parts in the plan's values, so it opens as they stand, its given colour on them in
  // frame 0 as on any shape opened cut (FRAME.17; AI proposed, KIT.128, 13 Dec 2026: G4 Q81, three tall strips over a fourth, opened
  // white in See it done and Step by step until the first card or step coloured the given strip, while Q79, cut by a zigzag, opened coloured)
  if (p.opens_as === 'whole' || !(P.cuts || P.recut || P.zigzag || P.shapeParts || P.partial || P.concave)) return null;
  if (P.recutOpen) return { values: { outline: 'pieces', faces: P.recutOpen.faces, across: [], down: [] }, seed: { recutPart: true } };   // the given rounds only: Cut makes the rest
  var out = P.zigzag || P.shapeParts || P.concave || (P.partial && !P.cuts && !P.recut) ? { values: {}, seed: { cut: true } } : P.cuts ? { values: { across: (P.cuts.across || []).slice(), down: (P.cuts.down || []).slice() }, seed: { cut: true } }
    : { values: { outline: 'pieces', faces: P.recut.faces, across: [], down: [] }, seed: { cut: true } };
  // the words on its parts stand on them in frame 0 too (part_words: A, B, C, D on G4 Q37's strips; Content Canvas's names), never only
  // after a cut is played, which a given cut never is
  var nw = namesOf(p, P.n || 0); if (nw) { out.values.names = nw; out.seed.named = true; }
  // the parts given coloured are coloured in frame 0 too, in every form (FRAME.17, open as given; AI proposed, KIT.128, 5 Dec 2026): they
  // were tinted by the first step's own acts, so Meena's piece on G4 Q647's cake stood white for 0.2 to 0.35 s (On your own, Step by step)
  // and never coloured on the Hint. A group's hue is a tint layer, a part with none is shaded, as shapeShade colours them
  var sh = startShaded(p).filter(function (i) { return !P.n || i < P.n; });
  if (sh.length) { var byHue = {}, plain = [];
    sh.forEach(function (i) { var h = hueFor(p, i); if (h) (byHue[h] = byHue[h] || []).push(i); else plain.push(i); });
    out.values.tints = Object.keys(byHue).map(function (h) { return { pieces: byHue[h], hue: h }; }); if (plain.length) out.values.shaded = plain;
    out.seed.shaded = sh.slice(); }
  return out;
}
function shapeCut(P, S) {   // the given cuts, made on screen: Content Canvas's cutAt, or parts cut again (cc08-ai recut, then its pieces)
  if (S.cut) return []; S.cut = true;
  if (P.cuts) return [{ component: 'model', interaction: 'interaction:figure.cutAt', args: P.cuts }];
  if (P.recut) return [Object.assign({ ai: 'recut', segs: S.recutPart ? P.recut.segs.slice(P.recutOpen.segs.length) : P.recut.segs, when: 'before' }, P.recut.rounds && !S.recutPart ? { rounds: P.recut.rounds } : {}), { component: 'model', update: { outline: 'pieces', faces: P.recut.faces, across: [], down: [] }, move: 'move:fadeIn', part: 'edge' }];   // the new edges come in under the cuts just drawn
  return [];
}
function hueFor(p, i) { var g = (p.groups || []).filter(function (x) { return (x.parts || []).map(Number).indexOf(i) >= 0; })[0], h = groupHue(p, g); return g && HUES.indexOf(h) >= 0 ? h : null; }
function shapeShade(p, S, list) {   // a group in its own hue is a tint laid over its parts; a part with no hue is shaded (Content Canvas's concept fill)
  var more = list.filter(function (i) { return S.shaded.indexOf(i) < 0; }), out = [], byHue = {};
  more.forEach(function (i) { S.shaded.push(i); var h = hueFor(p, i); if (h) (byHue[h] = byHue[h] || []).push(i); else out.push({ component: 'model', interaction: 'interaction:figure.shadePiece', args: { part: i, on: 'on' } }); });
  Object.keys(byHue).forEach(function (h) { out.push({ component: 'model', interaction: 'interaction:figure.tint', args: { pieces: byHue[h], hue: h } }); });
  return out;
}
/* the named lines See it done shows (SEE.41, its right path only; KIT.128, gap 7): those its cards name (a fold, a keep, a cut on a line),
   with the lines that make halves where a card keeps or cuts along them unnamed; none named, the lines that make halves; the whole's
   lines all where none makes halves */
function seeLines(p, P, call) {
  var ks = [], add = function (k) { if (k >= 0 && ks.indexOf(k) < 0) ks.push(k); }, ON = ['fold', 'kfold', 'try', 'keep', 'kcut', 'cut', 'unfold'];
  /* a whole that opens cut or shaded along its lines (the question's own lines are its parts' edges) keeps every line in See it done: a
     line left off took its parts with it (CBFDW08 v53; G4 ex29-5-h's 8 triangles stood as 2 halves, ex29-5-i's 16 as 8) */
  if ((p.opens_as === 'cut' || p.opens_as === 'shaded') && p.cut_pattern === 'the question\u2019s own lines' && !p.stages && !(P.partial || []).length) { for (var k0 = 0; k0 < P.lines.length; k0++) add(k0); return ks; }
  ((call || {}).see_it_done || []).forEach(function (l) { (l || []).forEach(function (m) { if (!m || ON.indexOf(m.do) < 0) return;
    if (m.on == null || m.on === '') { if (m.do === 'keep' || m.do === 'kcut') P.covers.forEach(add); return; }
    String(m.on).split(',').forEach(function (x) { try { add(ai().lineIndex(p, x.trim())); } catch (e) { /* not a line */ } }); }); });
  if (!ks.length) P.covers.forEach(add);
  if (!ks.length) for (var k = 0; k < P.lines.length; k++) add(k);
  (P.partial || []).forEach(add);   // a line drawn part way is a given cut of the picture, never a wrong line offered
  return ks.sort(function (a, b) { return a - b; });
}
/* dot_letters (CBFDW08 v51, AI proposed, KIT.128, 14 Dec 2026; NEW-G4-789.3-Z01-4's leaf, dots A to F; NEW-G4-789.3-Z02-2's paratha, dots A to
   H): on a join_dots shape, each letter {letter: [x, y]} stands beside the dot nearest that place (x, y from 0 to 1 of the outline's box),
   outward from the shape; the lines then carry no letters of their own (a line is named by its two dots). 2 to 12 letters, one to a dot */
function dotLettersOf(p, P, V) {
  var m = p.dot_letters; if (m == null) return {};
  if (!p.join_dots) throw NotYet('dot_letters on a shape with no dots to join: give join_dots true and the lines (fold_lines) whose ends are the dots');
  var ks = m && typeof m === 'object' && !Array.isArray(m) ? Object.keys(m) : [];
  if (ks.length < 2 || ks.length > 12 || !ks.every(function (k) { var v = m[k]; return /^[A-Z]$/.test(k) && Array.isArray(v) && v.length === 2 && v.every(function (x) { return typeof x === 'number' && x >= 0 && x <= 1; }); }))
    throw NotYet('dot_letters: {letter: [x, y]}, 2 to 12 capital letters, x and y from 0 to 1 of the outline\'s box');
  if (V && V.length && P && (P.lines || []).length) {   // the dots are the lines' ends: two letters nearest one dot are refused here, as the board is composed
    var xs = V.map(function (q) { return q[0]; }), ys = V.map(function (q) { return q[1]; }), x0 = Math.min.apply(0, xs), y0 = Math.min.apply(0, ys), w = Math.max.apply(0, xs) - x0, h = Math.max.apply(0, ys) - y0, D = [];
    P.lines.forEach(function (l) { [[l[0], l[1]], [l[2], l[3]]].forEach(function (q) { if (!D.some(function (d) { return Math.hypot(d[0] - q[0], d[1] - q[1]) < 4; })) D.push(q); }); });
    var on = {}; ks.forEach(function (k) { var t = [x0 + m[k][0] * w, y0 + m[k][1] * h], b = 0;
      D.forEach(function (d, i) { if (Math.hypot(d[0] - t[0], d[1] - t[1]) < Math.hypot(D[b][0] - t[0], D[b][1] - t[1])) b = i; });
      if (on[b]) throw NotYet('dot_letters ' + on[b] + ' and ' + k + ' fall on one dot: place each letter at its own dot'); on[b] = k; }); }
  return { letters: false, dotLetters: ks.map(function (k) { return { letter: k, at: m[k].slice() }; }) };
}
/* piece_edges (CBFDW08 v55, AI proposed, KIT.128, 15 Dec 2026; G4 Q994, NEW-G4-790.5-Z08-1: Bablu's square on a 5 x 5 grid cut along the
   grid into pieces A, B and C of 6, 5 and 14 small squares): on a rows × columns grid whose groups hold every cell once, the lines between
   two cells of one group are drawn thin and faint (each small square still there to count), the edges between groups and the outline
   thick, as cuts: the child sees the pieces, not 25 squares (cc08-ai pieceEdges). A piece's words (part_words: A, B, C) never share a
   square with a count: once the piece is counted they stand as a small tag in its colour just outside the grid, beside its nearest side,
   and every count is in the middle of its square (Admin, 15 Dec 2026); the count's caption names each piece counted (A 6 · B 5) */
function pieceEdgesOf(p, P) {
  if (!p.piece_edges) return null;
  if (!isGrid(p) || p.wholes === 'side by side') throw NotYet('piece_edges on a whole that is not one rows × columns grid: its thick edges are drawn between the grid’s cells');
  var n = +p.rows * +p.cols, of = []; for (var i = 0; i < n; i++) of.push(-1);
  (p.groups || []).forEach(function (g, k) { (g.parts || []).forEach(function (x) { var c = +x;
    if (!(c >= 0 && c < n && c % 1 === 0)) throw NotYet('piece_edges: group ' + (k + 1) + ' names part ' + JSON.stringify(x) + ', not a cell of the ' + p.rows + ' x ' + p.cols + ' grid');
    if (of[c] >= 0) throw NotYet('piece_edges: cell ' + c + ' is in groups ' + (of[c] + 1) + ' and ' + (k + 1) + ': each cell is in one piece'); of[c] = k; }); });
  if (of.some(function (k) { return k < 0; })) throw NotYet('piece_edges: the groups must hold every cell of the grid (cells ' + of.map(function (k, c) { return k < 0 ? c : null; }).filter(function (c) { return c != null; }).join(', ') + ' are in none)');
  return { ai: 'pieceEdges', rows: +p.rows, cols: +p.cols, of: of, opening: true, when: 'before' };
}
/* names on a grid's squares (CBFDW08 v58, AI proposed, KIT.128; Admin, 15 Dec 2026, G4 Q994's second report: "2 is not centered in that
   square ... number 2 is sitting below the letter A"): on any one rows × columns grid whose part_words name a square (A, B, C; "Meena";
   "sister"), with or without piece_edges, a name never shares a square with a count number. Once a square of its piece (its group's
   squares, else its own square) holds a count, the name stands as a tag just outside the grid (cc08-ai cornerNames), and every count
   number keeps the middle of its square, in every form. piece_edges carries the same rule with its own pieces (pieceEdgesOf). */
function gridNamesOf(p) {
  if (!isGrid(p) || p.wholes === 'side by side' || !Array.isArray(p.part_words) || !p.part_words.some(function (w) { return w && String(w).trim(); })) return null;
  var n = +p.rows * +p.cols, of = []; for (var i = 0; i < n; i++) of.push(n + i);   // a square in no group is a piece of its own
  (p.groups || []).forEach(function (g, k) { (g.parts || []).forEach(function (x) { var c = +x; if (c >= 0 && c < n && c % 1 === 0 && of[c] >= n) of[c] = k; }); });
  return { ai: 'gridNames', rows: +p.rows, cols: +p.cols, of: of, opening: true, when: 'before' };
}
// the caption of a piece counted with piece_edges: each piece counted so far, by its name (its part's words, else its group's), and its count
function pieceCaption(p, S, on, c) {
  var g = (p.groups || [])[idx(on) - 1] || {}, w = Array.isArray(p.part_words) ? c.map(function (i) { return p.part_words[i]; }).filter(Boolean)[0] : '';
  var name = w || g.words || String(on), l = S.pieceCounts = S.pieceCounts || [], had = l.filter(function (x) { return x.on === String(on); })[0];
  if (had) had.k = c.length; else l.push({ on: String(on), name: name, k: c.length });
  return l.map(function (x) { return x.name + ' ' + x.k; }).join(' · ');
}
function shapeGiven(p, P, S, opens, ctx) {
  // the named lines (or, join_dots, the still dots at their ends) are the given picture: drawn as the board opens, in every form, the Hint
  // too, never only once a step plays (G4 Q203: the Hint's napkin had no dots; AI proposed, KIT.128); See it done only the right path's (seeLines)
  if (P.row) { S.cut = true; return [{ ai: 'row', row: P.row, opening: true, when: 'before' }]; }   // the row stands in the opening picture, every form
  var see = /^see/.test((ctx && ctx.where) || ''), sl = see && !p.join_dots ? seeLines(p, P, ctx.call) : null;
  // the lines named by their own coordinates (a line drawn part way is not among Content Canvas's lines)
  var named = sl && sl.length < P.lines.length ? { ai: 'names', names: P.names, coords: P.lines, lines: sl, opening: true, when: 'before' } : { ai: 'names', names: P.names, coords: P.partial || P.concave ? P.lines : undefined, opening: true, when: 'before' };
  if (!named.coords) delete named.coords;
  if (!P.lineLetters) named.letters = false;   // the parts carry their names; the lines none, unless the call names them
  /* the given cuts stop at the outline (AI proposed, KIT.128, 7 Dec 2026; G4 Q37: the level cut ran past both sides): a whole that opens
     cut, or whose parts carry the names, draws its lines inside its outline only; lines offered to fold or pick still run past it, their
     letters at the end */
  if ((p.opens_as === 'cut' || !P.lineLetters) && !p.join_dots) { var cv = ai().vertices(p); if (cv) named.clip = cv; }
  var dl = dotLettersOf(p, P, p.dot_letters != null && p.join_dots ? ai().vertices(p) : null);
  var out = P.lines.length ? [p.join_dots ? Object.assign({ ai: 'names', names: P.names, hidden: true, coords: P.lines, opening: true, when: 'before' }, dl) : named] : [];   // join_dots: the lines wait hidden, found by joining the dots
  // shape_parts gone (CBFDW08 v50): the pieces eaten stand as gaps from the opening, in every form
  if (P.shapeParts && P.shapeParts.gone.length) out.push({ ai: 'gone', parts: P.shapeParts.gone.slice(), faces: P.shapeParts.faces, opening: true, when: 'before' });
  var pe = pieceEdgesOf(p, P); if (pe) out.push(pe);   // piece_edges (CBFDW08 v55): the pieces' edges thick, the grid inside them thin
  else { var gn = gridNamesOf(p); if (gn) out.push(gn); }   // names on a grid's squares leave a counted square (CBFDW08 v58)
  // the ways already had (ways_had), drawn still beside the shape as the board opens (M07-A04's opening: Meena's middle lines; AI proposed)
  if (P.lines.length && Array.isArray(p.ways_had) && p.ways_had.length) { var hw = p.ways_had.map(function (x) { return ai().wayLines(x); });
    if (hw.some(function (x) { return !x; })) throw NotYet('a way already had ' + JSON.stringify(p.ways_had) + ': upright, level, diagonal, other diagonal, cross or diagonals');
    S.hadDrawn = true; out.unshift({ ai: 'hadWay', ways: hw, opening: true, when: 'before' }); }
  if (P.lines.length && !P.cuts && !P.recut) S.cut = true;
  if (opens === 'whole' || S.recutPart) return out;   // the rounds not given are cut by a step's Cut
  out = out.concat(shapeCut(P, S));
  return out.concat(shapeShade(p, S, startShaded(p)));
}
function actShape(m, p, P, S, badge, ctx) {
  var tap = !!(ctx.step && ctx.step.learner && ctx.step.answer === 'answer:on-model' && /\.play$/.test(ctx.where || '') && ctx.at === 0);
  var unrest = function (o) { if (!S.rested) return o; S.rested = null; return [{ component: 'model', move: 'move:unrest', part: 'cell' }].concat(o); };
  var point = function (list) { var key = list.join(','); if (S.rested === key) return []; var o = S.rested ? [{ component: 'model', move: 'move:unrest', part: 'cell' }] : []; S.rested = key; return o.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: list }]); };
  var lines = function (what) { if (!P.lines.length) throw NotYet(what + ' on a shape with no lines named on it (fold_lines)'); };
  if (P.row) return rowAct(m, p, P, S, ctx);
  switch (m.do) {
    case 'open': return [];
    // a cut on a whole whose lines wait hidden (join_dots, ai_proposed, KIT.128): the named lines (on: letters or indexes, "A,B"; none: the
    // lines that make halves) drawn as cuts from one dot to the other; a line already drawn stays as it is
    case 'cut': if (p.join_dots && P.lines.length) { S.joined = S.joined || [];
        var jk = (m.on != null ? String(m.on).split(',').map(function (x) { return ai().lineIndex(p, x.trim()); }) : P.covers.slice()).filter(function (k) { return S.joined.indexOf(k) < 0; });
        // paper or card is cut with scissors (B028): the words say so where the whole's look does not; two cuts or fewer show the tool (KIT.70)
        var paper = jk.length <= 2 && /\b(paper|napkin|card)\b/i.test(String((ctx && ctx.item || {}).stem || ''));
        S.joined = S.joined.concat(jk); return jk.map(function (k) { return Object.assign({ ai: 'joinLine', line: k, when: 'after' }, paper ? { tool: 'scissors' } : {}); }); }
      return unrest(shapeCut(P, S));
    // fold over a named line (on: its letter or index): opened again at once unless a later move of the list unfolds it (kfold keeps it folded)
    case 'fold': case 'kfold': case 'try': { var k, rp2 = m.do === 'fold' ? roundPairs(p, P, m) : null;
      // fold on the last round's cuts (on r<k>): each part's two halves at once, the second turned onto the first (G4 Q535's beds across the
      // path; cc08-ai flipPairs), nothing redrawn
      if (rp2) { if (S.recutPart) throw NotYet('fold on r' + p.stages.length + ' before that round is cut'); return unrest([{ ai: 'flipPairs', pairs: rp2.pairs, axis: rp2.axis, when: 'after' }]); }
      // a piece cut by a zigzag is its partner turned half round, not turned over: a fold over the cut would read "does not cover"
      // though the pieces are equal (KG-100386-3), so it is never what plays; Lay · a part turned (layturn, turn 180) compares them
      if (P.zigzag) throw NotYet(m.do + ' on a whole cut by a zigzag: each piece is its partner turned half round, not turned over, so a fold over the cut never covers; lay it turned instead (verb:layturn, on the piece, onto its partner, turn 180)');
      // strips given by cut_at (2 or more parts, on any outline: a circle's strips too, G4 Q86): each part named turns over its cut onto
      // the next part, as it is (cc08-ai flipPart, flipCells; ai_proposed, KIT.128, 6 Dec 2026), the cuts on names in turn ("0", "0,1,2",
      // or cutN), else the first; a whole opens cut, or is cut first
      if (!P.lines.length && P.cuts && !P.grid && (!P.cutLines || P.cutLines.length > 1)) {
        if (!S.cut) throw NotYet(m.do + ' along a given cut on a whole not yet cut: Cut comes first');
        if (m.do === 'kfold' || ((ctx.moves || []).slice((ctx.at || 0) + 1).some(function (x) { return x && (x.do === 'unfold' || x.do === 'kunfold'); }))) throw NotYet(m.do + ' kept folded on a shape cut in strips: a part turns over its cut and opens again');
        var ks = String(m.on != null && m.on !== '' ? m.on : '0').split(',').map(function (x) { return +String(x).replace(/\D/g, ''); });
        ks.forEach(function (c) { if (!(c >= 0 && c < P.n - 1)) throw NotYet('no cut ' + c + ' on the whole (it has ' + (P.n - 1) + ', 0 first)'); });
        return unrest([{ ai: 'flipPart', cut: ks[0], cuts: ks, axis: P.cuts.across ? 'x' : 'y', when: 'after' }]); }
      // a fold along a given cut (on: the cut, 0 first, or cutN): one part laid over the other along it, its verdict on the cut line
      if (!P.lines.length && P.cutLines && P.cutLines.length) { if (!P.foldCut) throw NotYet(m.do + ' along a given cut: the whole opens already cut (opens_as cut), so its cuts are lines Content Canvas folds over');
        if ((P.grid || P.diagrid) && !S.cut) throw NotYet(m.do + ' on a grid not yet cut: Cut comes first');
        k = m.on != null ? +String(m.on).replace(/\D/g, '') : 0; if (!(k >= 0 && k < P.cutLines.length)) throw NotYet('no cut ' + m.on + ' on the whole (it has ' + P.cutLines.length + ')'); }
      else { lines(m.do); k = ai().lineIndex(p, m.on != null ? m.on : 0);
        }
      var rest = (ctx.moves || []).slice((ctx.at || 0) + 1);
      var keep = m.do === 'kfold' || (m.do === 'fold' && rest.some(function (x) { return x && (x.do === 'unfold' || x.do === 'kunfold'); }));
      /* the line's mark by the step's verdict (move field `mark`; AI proposed, KIT.128, 14 Dec 2026, NEW-G4-790.3-Z37-1): "covers", a line
         that folds the whole exactly but is not one of the answer's lines, folds as before with no tick and no cross (Content Canvas's
         selected look while it is folded); "right", a kept fold on an answer line keeps its tick by the letter, as a single fold does.
         Without it every fold is marked by the widget's own measure, as before */
      var mk = m.mark, halves = (P.lines.length ? P.covers : P.cutCovers || []).indexOf(k) >= 0;
      if (mk != null && mk !== 'covers' && mk !== 'right') throw NotYet(m.do + ' mark ' + JSON.stringify(mk) + ': "covers" (folds exactly, not one of the answer\'s lines: no tick) or "right" (a kept fold keeps its tick)');
      if (mk != null && (!halves || (P.partial && P.partial.indexOf(k) >= 0))) throw NotYet(m.do + ' mark ' + mk + ' on line ' + (P.names || [])[k] + ': its fold does not cover');
      /* a line drawn part way (AI proposed, KIT.128, 6 Dec 2026; FRAME.18): no side of the whole folds over it, so the part beside it turns
         over it onto the part on its other side (found by the line's geometry), in its own colour, and the widget measures whether it covers */
      if (P.concave) throw NotYet(m.do + ' over line ' + (P.names || [])[k] + ': the outline\'s sides turn inward, and the layer folds no side of it over a line');
      if (P.partial && P.partial.indexOf(k) >= 0) { var pf = ai().partFold(p, k);
        if (!pf) throw NotYet(m.do + ' over line ' + P.names[k] + ': it is drawn only part way, and the layer finds no part on each side of it');
        S.folded = keep ? k : null;
        return [{ ai: 'foldPartial', line: k, at: pf.line, from: pf.from, turned: pf.turned, to: pf.to, part: pf.move, onto: pf.onto, cover: pf.covers, sticks: pf.sticks, leaves: pf.leaves, open: !keep, when: 'after' }]; }
      /* two folds kept one on another (fold, keep it folded, fold again, then open: G4 Q203, 10 Dec 2026): each is Content Canvas's
         foldKept on the paper as it lies, never a side folded over the whole, which opened the first fold before the second */
      if (m.do === 'kfold' && !P.grid && !P.diagrid && (S.keptOn || rest.some(function (x) { return x && x.do === 'kfold'; }))) {
        S.keptOn = (S.keptOn || 0) + 1; S.keptLines = (S.keptLines || []).concat([k]); return [Object.assign({ ai: 'foldKeep', line: k, at: P.lines[k] || (P.cutLines || [])[k], when: 'after' }, mk === 'right' ? { mark: 'correct' } : {})]; }
      S.folded = keep ? k : null; var fo = { ai: 'fold', line: k, open: !keep, when: 'after' }; fo.cover = halves;   // every fold's verdict: the widget's own measure (covers), never Content Canvas's data-cc-cover
      if (mk === 'covers') fo.mark = 'covers';
      // a grid: its parts given to Content Canvas as they are, with its cuts as lines (edge to edge, so the drawing keeps its frame), first
      if (P.grid) { var gl = gridLines(ai(), p, P.grid, 0); fo.at = gl[k]; fo.asLines = gl; fo.asFaces = gridFaces(ai(), p, P.grid); }
      // a grid cut corner to corner: folded over a cut between its squares, its triangles given as they are (the flap carries their cuts)
      if (P.diagrid) { fo.at = P.cutLines[k]; fo.asLines = P.cutLines; fo.asFaces = P.recut.faces; }
      return [fo]; }
    case 'unfold': case 'kunfold':
      if (S.keptOn) { var all = m.do === 'kunfold'; S.keptOn = all ? 0 : S.keptOn - 1; if (all) { S.creased = (S.creased || []).concat(S.keptLines || []); S.keptLines = []; }
        return [{ ai: 'unfoldKeep', all: all, when: 'after' }]; }
      if (S.folded == null) return []; S.folded = null; return [{ ai: 'unfold', when: 'after' }];
    // keep: the lines that make halves stay marked right, the others leave with their letters
    /* keep on named lines (on: "P,Q,R"; AI proposed, KIT.128, 14 Dec 2026, NEW-G4-790.4-Z07-2): only those stay, marked right; every other
       line leaves, so the parts are the ones the named lines make (a fold kept folded shows their strip; a lay lays one of them). Without
       on, the lines that make halves, as before */
    case 'keep': { if (P.zigzag) throw NotYet('keep on a whole cut by a zigzag: it has no lines to keep'); lines('keep');
      var kr = m.on != null && m.on !== '' ? String(m.on).split(',').map(function (x) { return ai().lineIndex(p, x.trim()); }) : P.covers.slice();
      if (p.join_dots) { S.joined = (S.joined || []).concat(kr.filter(function (k) { return (S.joined || []).indexOf(k) < 0; })); }
      // named (keep with on): a line taken away takes its letter, tick or cross with it (KIT.128, 14 Dec 2026; Z07-2's check: S kept its tick)
      return [Object.assign({ ai: 'keepLines', right: kr, when: 'after' }, P.partial ? { partial: true } : {}, m.on != null && m.on !== '' ? { named: true } : {})]; }
    case 'take': case 'shade': { var list = m.on ? groupParts(p, m.on) : takenParts(p).filter(function (i) { return S.shaded.indexOf(i) < 0; });
      if (tap && list.length && list.every(function (i) { return S.shaded.indexOf(i) >= 0; })) { S.tapGiven = list.slice(); return point(list); }
      if (tap) { S.tapList = list.slice(); return unrest(shapeShade(p, S, list)); }
      /* the folded shape coloured while the paper lies kept folded (AI proposed, KIT.128, 15 Dec 2026; G4 Q820, Admin: "whatever gets
         folded, whatever is remaining is what I'm colouring"): Content Canvas keeps the tint on the parts the packet lies on and shows it
         once the paper is open, but hides tints while it is folded, so the layer paints the packet itself in the group's hue */
      if (S.keptOn) { var kh = list.length && hueFor(p, list[0]);
        if (!kh) throw NotYet(m.do + ' while kept folded: the group taken needs its own colour (groups[].colour), the colour the folded shape takes');
        return unrest(shapeShade(p, S, list).concat([{ ai: 'keptTint', hue: kh, faces: list.map(function (i) { return (P.faces || [])[i]; }).filter(Boolean), when: 'after' }])); }
      var already = list.filter(function (i) { return S.shaded.indexOf(i) >= 0; });
      return already.length && already.length === list.length ? point(already) : unrest(shapeShade(p, S, list)); }
    case 'tapcount': if (childCount(P, S, tap)) return [];   // by the app it numbers every part in turn, as number (falls through)
    case 'number': if (S.allNumbered === true) return []; if (S.allNumbered) S.allNumbered = true; S.numbered = true;   // after a tap count the numbers stand
      if (S.turned) { S.turned = false; return [{ component: 'model', interaction: 'interaction:figure.unlay', args: {} }].concat(unrest([badge('cell')])); }
      return unrest([badge('cell')]);
    // a shape cut along the lines joined (join_dots): with nothing named or coloured, a count numbers every part the cuts make
    case 'count': { var jn = joinedParts(p, P, S); if (!m.on && !S.shaded.length && jn) { S.numbered = true; return unrest([badge('cell', first(jn))]); }
      var c = m.on ? groupParts(p, m.on) : S.shaded.length ? S.shaded.slice() : takenParts(p);
      // after number, the count's own 1, 2 … with the numbers giving way (as on a whole); after the child's own count, a point
      if (S.numbered && S.allNumbered === true) return point(c);
      var un2 = S.numbered ? [unnumber(ctx, c.length)] : []; S.numbered = false;
      // piece_edges (CBFDW08 v55): "14 of 25" after the third piece read as the whole count; the caption names each piece counted, A 6 · B 5 · C 14
      var cap = m.on && p.piece_edges ? pieceCaption(p, S, m.on, c) : m.on && P.n ? c.length + ' of ' + P.n : null;
      return unrest(un2.concat([badge('cell', c)], cap ? [{ ai: 'ofTotal', text: cap, parts: c, when: 'after' }] : [])); }
    // write: the parts' share, top over bottom, when they are all the same size (two quarters: 2/4); unequal parts have no fraction to write
    // write on more than one share (on "g1,g2"): a fraction under each share named, each its own (G4 Q120: "each share is one half")
    case 'write': { var wo = onList(m.on), bs = bySize(m), nameOf = function (gl) { return P.shares && (bs ? sizeOf(P.shares, gl) : ai().shareOf(P.shares, gl)); };
      if (wo.length > 1) return [{ ai: 'equation', when: 'after', under: wo.map(function (o) { var gl = groupParts(p, o), gf = nameOf(gl);
        if (!gf) throw NotYet('write on ' + o + ': its parts are not all the same size, so no fraction names them'); return { chain: [gf], parts: gl }; }) }];
      var wl = m.on ? groupParts(p, m.on) : S.shaded.slice(), f = nameOf(wl), jp = joinedParts(p, P, S);
      // a shape cut along lines that halve it (join_dots): one line, two halves; two such lines through its middle, four quarters
      if (!f && jp) f = Math.max(1, wl.length) + '/' + jp;
      // a whole folded on every one of its lines, kept folded and opened (G4 Q820: in half, then in half again): its parts are the ones the
      // creases make; where they are all the same size, each is 1 over the parts (AI proposed, KIT.128, 15 Dec 2026)
      if (!f && wl.length && creasedEqual(p, P, S)) f = wl.length + '/' + P.faces.length;
      if (!f) throw NotYet('write on parts that are not all the same size: no fraction names them');
      // written stacked on its own line under the whole, clear of it (cc08-ai equation, one fraction): Content Canvas's move:note stands
      // on the shape's edge here, as a cut shape's frame closes in on the shape (Admin, 3 Dec: no text ever overlaps the widget)
      return [{ ai: 'equation', chain: [f], parts: wl, when: 'after' }]; }   // under the parts it names (G4 Q120: 1/2 under the half)
    // lay one part on another (on: "1,3"; one part: on the next): a copy glides onto it; same size, marked right; not, the part left over shows
    case 'check': case 'lay': { if (P.zigzag) throw NotYet(m.do + ' on a whole cut by a zigzag: a piece slid onto its partner never covers it (FRAME.18); lay it turned (verb:layturn, turn 180)');
      var on = String(m.on != null ? m.on : '0').split(',').map(Number); return unrest([{ ai: 'layOn', from: on[0], to: on.length > 1 ? on[1] : on[0] + 1, when: 'after' }]); }
    /* Lay · a part turned, then laid on another (layturn; AI proposed, KIT.128, 6 Dec 2026; G4 Q37: D, the strip along the bottom, turned a
       quarter and laid on C; FRAME.18: a part is turned and laid, never slid): on the part laid and onto the part it is laid on (a name or
       a place from 0), turn 90, -90 or 180, flip true to turn it over too. Lifted, turned in place, laid corner on corner; the verdict is
       the widget's own measure on the true outlines */
    case 'layturn': { if (!P.faces) throw NotYet('layturn on a whole whose parts the layer does not know: a rectangle, square or strip cut by named lines, at given places, in a grid or in rounds');
      var lo = partIndex(P, m.on), lt = partIndex(P, m.onto), tn = m.turn == null ? 90 : +m.turn;
      if (lo < 0 || lt < 0 || lo === lt) throw NotYet('layturn on ' + JSON.stringify(m.on) + ' onto ' + JSON.stringify(m.onto) + ': name two parts of the whole (' + (P.partNames || []).filter(Boolean).concat(['0 to ' + (P.n - 1)]).join(', ') + ')');
      if ([90, -90, 180].indexOf(tn) < 0) throw NotYet('layturn turn ' + JSON.stringify(m.turn) + ': 90, -90 or 180');
      var lt0 = ai().layTurn(p, lo, lt, tn, m.flip === true || m.flip === 'true'); if (!lt0) throw NotYet('layturn: the layer finds no part ' + lo + ' or ' + lt);
      return unrest([{ ai: 'layTurn', on: lo, onto: lt, turn: tn, flip: !!(m.flip === true || m.flip === 'true'), from: lt0.from, to: lt0.to, centre: lt0.centre, shift: lt0.shift, laid: lt0.laid, cover: lt0.covers, sticks: lt0.sticks, leaves: lt0.leaves, when: 'after' }]); }
    // the parts `on` names (their names, places or groups: G4 Q37's "D,C"; AI proposed, KIT.128, 6 Dec 2026), else the coloured parts
    case 'focus': case 'spotlight': return point(partsNamed(p, P, m.on) || (S.shaded.length ? S.shaded.slice() : takenParts(p)));
    case 'judge': { var jr = m.on ? groupParts(p, m.on) : S.shaded.slice(); return jr.map(function (i) { return { component: 'model', move: 'move:judge', part: 'cell', index: [i], args: { state: 'correct', at: 'inside' } }; }); }
    // turnonto (seeOrder's own, B048): one part turned half round and laid on another, Content Canvas's layPiece saying cover or gap
    case 'turnonto': { S.turned = true; return [{ component: 'model', interaction: 'interaction:figure.layPiece', args: { part: groupParts(p, m.on)[0], onto: groupParts(p, m.onto)[0], turn: 180 } }]; }
  }
  throw NotYet('move ' + m.do + ' on a shape with cuts');
}
/* the child's tap on a shape: on a named line (cc08-ai tapLines raises cc:act pick with the line's index, judged by the step's key cutN, or
   the lines that make halves), or on its parts as on a whole (the parts given coloured: a gesture; else the parts shaded) */
/* the parts a join_dots shape stands in once cut along the lines joined: every line joined halves it (its covers), one line 2, two 4; else
   none (unequal parts have no fraction to name them, and count numbers nothing it cannot size) */
function creasedEqual(p, P, S) { var c = S.creased || [], F = P.faces || [];
  if (!c.length || !P.lines.length || !F.length || !P.lines.every(function (_, k) { return c.indexOf(k) >= 0; })) return false;
  var ar = F.map(function (f) { var a = 0; for (var i = 0; i < f.length; i++) { var u = f[i], w = f[(i + 1) % f.length]; a += u[0] * w[1] - w[0] * u[1]; } return Math.abs(a) / 2; });
  var hi = Math.max.apply(0, ar), lo = Math.min.apply(0, ar); return hi > 0 && hi - lo < 0.01 * hi; }
function joinedParts(p, P, S) { var j = (S.joined || []); if (!p.join_dots || !j.length || j.length > 2 || !j.every(function (k) { return P.covers.indexOf(k) >= 0; })) return 0; return j.length === 1 ? 2 : 4; }
function shapeTap(p, P, S, ctx, s) {
  if (P.row) return rowTap(p, P, S, ctx);
  var cnt = countKey(((ctx.step || {}).input || {}).accept);
  /* a step whose key names parts (their places from 0, or their names: AI proposed, KIT.128, 6 Dec 2026; G4 Q37's "tap D") takes its taps
     on the parts, even where the whole has named lines; a key of lines (cutN) or of line names takes them on the lines */
  var acc0 = [].concat(((ctx.step || {}).input || {}).accept || []), partKey = null;
  // words that ask for lines ("Tap every line whose fold ...") on a whole with named lines: bare numbers are the lines' places, never the
  // parts' (G4 Q803 step 6, review of 11 Dec 2026: a tap on a line coloured a slice and the step never ended)
  var askT = (((ctx.item || {}).steps || [])[(ctx.step || {}).index] || {}).ask || '';
  var asksLine = P.lines.length > 0 && /\btap\s+(\S+\s+){0,2}?lines?\b/i.test(askT) && acc0.every(function (k) { return /^\d+$/.test(String(k)) && +k < P.lines.length; });
  // a count key on a shape drawn cut (a grid, fold lines, a cut shape): any that many of its parts (shapeCount)
  if (cnt != null && !asksLine && P.n) return shapeCount(p, P, S, cnt, anyColoured(s));
  if (!asksLine && acc0.length && P.n && acc0.every(function (k) { var s = String(k); return !/^(cut|line)\d+$/.test(s) && (/^\d+$/.test(s) || (P.partNames || []).indexOf(s) >= 0) && partIndex(P, s) >= 0; })
      && !(P.lines.length && P.lineLetters && acc0.some(function (k) { return P.names.indexOf(String(k)) >= 0 && !/^\d+$/.test(String(k)); }))) partKey = acc0.map(function (k) { return partIndex(P, k); });
  if (P.lines.length && !partKey) {
    var want = []; [].concat(((ctx.step || {}).input || {}).accept || []).forEach(function (k) { var s = String(k), i = P.names.indexOf(s); if (/^(cut|line)\d+$/.test(s)) want.push(+s.replace(/\D/g, '')); else if (i >= 0) want.push(i); else if (asksLine) want.push(+s); });
    // every line the step's key names is needed (two cuts make 4 parts; ai_proposed, KIT.128): the board hears the pick once the last is
    // joined. With no key, any line that makes halves is right
    var all = want.length > 1;
    if (!want.length) want = P.covers.slice();
    if (!want.length) throw NotYet('a tap on a line: the step names no line (cutN), and no line of the whole makes halves');
    if (p.join_dots && (all || want.length === 1)) { var S1 = stateOf(ctx); S1.joined = (S1.joined || []).concat(want.filter(function (k) { return (S1.joined || []).indexOf(k) < 0; })); }   // the lines the child joins stay drawn
    // join_dots (AI proposed, KIT.128): dots on the whole's sides, the ends of its lines; the child joins two of them (or taps the line)
    return { do: [{ ai: p.join_dots ? 'tapDots' : 'tapLines', want: want, all: all, when: 'before' }, { ai: 'untapLines', when: 'after' }], expect: { right: { all: [{ 'in': ['interaction', { lit: ['pick'] }] }, { 'in': ['args.part', { lit: want }] }] }, play: undefined } };
  }
  var g = S.tapGiven, t = S.tapList; S.tapGiven = null; S.tapList = null;
  // the step's own key decides which parts a tap answers (G4 Q535 step 1: the first bed's 2 small beds of the 6 coloured), as on a whole
  var k0 = ((ctx.step || {}).input || {}).accept;
  if ((g || t) && Array.isArray(k0) && k0.length && k0.every(function (k) { return /^\d+$/.test(String(k)); })) { var kk = k0.map(Number).filter(function (i) { return i < (P.n || 0); });
    if (kk.length === k0.length) { if (kk.every(function (i) { return S.shaded.indexOf(i) >= 0; })) { g = kk; t = null; } else if (t) t = kk; } }
  // the parts given coloured: each a pick button (pickParts, a quiet value), the tap judged by its part and the part ringed as picked
  // the parts given coloured: each tap judged where it lands, the colour left as it is (a gesture, as on a whole): a pick button toggled,
  // so a part picked at an earlier step was let go by the next step's tap (G4 Q535 step 3)
  if (g) { S.tapKind = 'shade'; return { expect: tapColoured(g) }; }
  S.tapKind = 'shade';
  // a part the child picks out by tapping, with nothing to colour (G4 Q37 step 4: "Tap it", key "3"): each tap judged where it is, a
  // wrong one marked and let go with its reply, the right one marked right and then coloured (AI proposed, KIT.128)
  var key = partKey ? partKey.map(String) : ((ctx.step || {}).input || {}).accept;
  if (!t && Array.isArray(key) && key.length && key.every(function (k) { return /^\d+$/.test(String(k)); }) && P.n) {
    var kp = key.map(Number).filter(function (i) { return i < P.n; });
    /* what a right tap plays: the step's own moves where it has any (G4 Q37 step 3: tap C, then light D,C; AI proposed, KIT.128, 7 Dec
       2026: the light was dropped and only the tap's shade on C stood), else the part tapped coloured */
    if (kp.length === key.length) { var ex = tapColoured(kp), own = (S.playActs || []).filter(function (a) { return a; });
      /* the part picked reads as picked, never as shaded (AI proposed, KIT.128, 13 Dec 2026; G4 Q81 step 1: the bottom strip tapped stayed
         in the concept fill, nearly the grape of the given share, so it looked like a second shaded part): Content Canvas's selection
         outline traced round its own shape (move:outlineParts, kind trace, the Action role), the part's fill left as it is */
      return { expect: ex, afterRight: own.length ? own : [{ component: 'model', move: 'move:outlineParts', part: 'cell', index: kp, args: { kind: 'trace', role: 'action' } }], play: false }; } }
  if (t) return { expect: { interaction: 'interaction:figure.shadePiece', right: { all: [{ 'in': ['args.part', { lit: t }] }, { '!=': ['args.on', { lit: 'off' }] }] }, until: { every: [{ lit: t }, { includes: ['values.shaded', '$'] }] } } };
  return null;
}

/* a key that is a count (a bare number, not a list): "Tap any one part", "Colour any 2 parts" -> the count, else null */
function countKey(k) { return typeof k === 'number' || (typeof k === 'string' && /^\d+$/.test(k)) ? +k : null; }
/* take · any part, coloured or not (move field `any: "coloured or not"` on the step's take; AI proposed, KIT.128, 13 Dec 2026,
   BOOK-Q-35666-eg-1-b step 3, "Tap any one part of the shape", with 3 of the 6 parts shaded): on a step whose key is a count, the parts
   already coloured as the step opens take the child's tap too. Not given, only the parts not yet coloured take it (as before) */
function anyColoured(s) { var bad = null, on = ((s || {}).play || []).concat((s || {}).opens || []).some(function (m) { if (!m || m.any == null) return false;
    if (m.any !== 'coloured or not') bad = m.any; return m.any === 'coloured or not'; });
  if (bad != null) throw NotYet('take any ' + JSON.stringify(bad) + ': "coloured or not" is the one value (the parts already coloured take the tap too)');
  return on; }
/* a count key on a shape drawn cut (AI proposed, KIT.128, 13 Dec 2026; BOOK-Q-35666-eg-1-b: a rectangle in 2 rows of 3, "Tap any one
   part"): as on a whole the widget cuts (tapCount), any k parts are right, never the one part the step's own take names. Each tap is a
   gesture on the part (the colour left as it is), marked right where it lands; the step ends once k parts are tapped. The parts already
   coloured as the step opens take no tap unless the take says `any: "coloured or not"`. What the step plays after it (its take, count,
   write) and every later step's moves on that share play on the parts the child tapped (cc08-ai followPicks, followShare) */
function shapeCount(p, P, S, k, any) {
  var t = S.tapList || [], prev = S.shaded.filter(function (i) { return t.indexOf(i) < 0; }), all = [];
  S.tapGiven = null; S.tapList = null; S.tapKind = 'shade';
  for (var i = 0; i < P.n; i++) if (any || prev.indexOf(i) < 0) all.push(i);
  if (k < 1 || k > all.length) throw NotYet('a count of ' + k + ' on a shape of ' + P.n + ' parts, ' + all.length + ' of them to tap' + (any ? '' : ' (the parts coloured as the step opens take no tap unless the take says any: "coloured or not")'));
  var own = (S.playActs || []).filter(function (a) { return a; }), from = t.length === k ? t.slice() : all.slice(0, k);   // the share the step's moves name (else the first k), followed onto the child's parts
  return { do: [{ ai: 'followPicks', from: from, k: k, when: 'before' }],
    expect: { gesture: 'tap', component: 'model', part: 'cell', effect: 'none', picks: 'add', index: all.slice(), targets: any ? undefined : all,   // index: every part that takes the tap is right (the page reads it so) play: undefined, interaction: undefined,
      right: { 'in': ['index', { lit: all }] }, until: { '>=': [{ len: 'picked' }, { lit: k }] },
      respond: [{ component: 'model', move: 'move:judge', part: 'cell', index: '{index}', args: { state: '{verdict}', hold: TAP_HOLD, at: 'inside' } }] },
    afterRight: own.length ? own : shapeShade(p, S, from), play: false };
}

function chartState(W) { return { uncut: first(W.rows.length), waiting: W.waiting.slice(), shaded: [], named: false }; }
function chartOf(ctx, W) { var f = /^see/.test(ctx.where || '') ? 'see' : 'steps', cs = ctx.cc08ws = ctx.cc08ws || {}; return cs[f] = cs[f] || chartState(W); }
function cutRow(S, k, p, M) {   // a whole of the chart cut where its score lines stand (fraction.cut), once
  if (S.uncut.indexOf(k) < 0 || S.waiting.indexOf(k) >= 0) return [];
  S.uncut = S.uncut.filter(function (x) { return x !== k; }); return [M('fraction.cut', cutArgs(p, { row: k }))];
}
/* the share laid in a compare: the smaller (n_a*d_b < n_b*d_a); equal shares lay the later on the earlier, in the question's order */
function smallerShare(fs, a, b) { return fs[a].n * fs[b].d < fs[b].n * fs[a].d ? a : b; }
function layArgs(fs, a, b) { var s = smallerShare(fs, a, b), t = s === a ? b : a; return { row: s, from: 0, n: fs[s].n, toRow: t, to: 0, toN: fs[t].n }; }
function countedRows(pr) { var r = []; pr.forEach(function (x) { x.forEach(function (k) { if (r.indexOf(k) < 0) r.push(k); }); }); return r.sort(function (a, b) { return a - b; }); }
function countedParts(W, rows) { var c = []; rows.forEach(function (k) { for (var j = 0; j < W.rows[k].d; j++) c.push(W.off[k] + j); }); return c; }
/* the shares written as the comparison they make: n/d, then each next one after its sign (the compare's verdict, from the shares) */
function signedShares(fs) { return fs.map(function (f, k) { if (!k) return f.n + '/' + f.d; var a = fs[k - 1], x = a.n * f.d, y = f.n * a.d; return (x > y ? '> ' : x < y ? '< ' : '= ') + f.n + '/' + f.d; }).join(' '); }
function shareOf(W, k) { var a = []; for (var j = 0; j < W.fs[k].n; j++) a.push(W.off[k] + j); return a; }
function shadeRow(S, W, k, M) {   // a whole's share shaded, piece by piece (fraction.shade)
  return shareOf(W, k).filter(function (i) { return S.shaded.indexOf(i) < 0; }).map(function (i) { S.shaded.push(i); return M('fraction.shade', { part: i, on: 'on' }); });
}
function actWholes(m, p, W, S, M, say, ctx) {
  var n = W.rows.length, cutOn = m.do === 'fold' ? foldCutsOn(m.on, p, n) : null, on = cutOn ? cutOn.rows : rowsOn(m.on, p, n), all = first(n).filter(function (k) { return S.waiting.indexOf(k) < 0; });
  var ready = function (rows) {   // a share is laid, counted or pointed at on a whole in its pieces: one still waiting is not on the chart yet
    var w = rows.filter(function (k) { return S.waiting.indexOf(k) >= 0; });
    if (w.length) throw NotYet('whole ' + w.join(', ') + ' is not on the chart yet: the question copies it in later');
    var out = []; rows.forEach(function (k) { out = out.concat(cutRow(S, k, p, M)); }); return out; };
  var lay = function (a, b) {   // the smaller share laid on the other from the same edge (layOn); circle rows of different sizes are Content Canvas's refusal (layOn)
    // the widget works out the verdict from the question's shares (WIDGET.7): the smaller share is laid on the bigger, so it falls short;
    // equal shares cover exactly, and then the later whole's share is laid on the earlier's, in the question's order
    var args = layArgs(W.fs, a, b), key = JSON.stringify(args);
    // the laid share shows its verdict and glides back where it came from (stay no, Content Canvas's default: B006, B054, 10 Dec 2026), with
    // Content Canvas's own lay line where it ends (radial on circles) while it lies there: the widget adds no line.
    // A share already laid on that whole is not laid again (a step that names both compare and lay plays one lay)
    if (S.laid === key) return [];
    S.laid = key; return ready([a, b]).concat([M('fraction.layOn', Object.assign({ keepLine: 'yes' }, args))]);   // the dotted compare line stays (B007)
  };
  var pairs = function (rows) {   // which pairs a compare names: two rows, a pair, a whole with the one before, or each with the one before
    if (rows && rows.length === 2) return [rows];
    if (rows && rows.length === 1) return rows[0] > 0 ? [[rows[0] - 1, rows[0]]] : [];
    if (p.pairs && p.pairs.length && !rows) return p.pairs.map(function (x) { return x.wholes; });
    var out = []; for (var k = 1; k < all.length; k++) out.push([all[k - 1], all[k]]); return out;
  };
  var rest = { component: 'model', move: 'move:unrest', part: 'row' };
  var out = move();
  // the chart's labels name every piece of every whole cut (labels unit, chart-wide): a whole cut before the child answers a step would come
  // in already named, answering it (G4 Q375, Q686). So the names are taken off while that whole is cut, and come back once the step is
  // answered (its afterRight), or as the next step begins (before)
  var cuts = out.some(function (a) { return a.interaction === 'interaction:fraction.cut'; });
  if (cuts && S.named && !S.relabel && ctx.step && ctx.step.learner && /\.opens$/.test(ctx.where || '')) { S.relabel = true; out = [{ component: 'model', update: { labels: 'none' } }].concat(out); }
  else if (S.relabel && /\.play$/.test(ctx.where || '') && ctx.at === (ctx.moves || []).length - 1) { S.relabel = false; out = out.concat([{ component: 'model', update: { labels: 'unit' } }]); }
  // the rows looked at (spotlight) rest the others; a move that changes the picture lifts the rest first
  // (a move on the whole in focus itself, once cut, keeps the focus: nothing it changes is dimmed)
  var inFocus = !!(S.rested && !S.framed && m.on != null && on.every(function (k) { return S.rested.split(',').indexOf(String(k)) >= 0; }));
  if (S.rested && !inFocus && m.do !== 'spotlight' && out.some(function (a) { return a.interaction || a.update; })) {
    // a move on a whole these moves go on to point at: the focus goes there first and stays, never lifted while that whole is cut (G4 Q819:
    // every plank stood at full strength while each later one was cut)
    var next = ((ctx.moves || []).slice((ctx.at || 0) + 1).filter(function (x) { return x && x.do === 'spotlight'; })[0] || {}).on;
    var to = next == null || m.on == null ? null : rowsOn(next, p, n);
    if (!S.framed && to && on.every(function (k) { return to.indexOf(k) >= 0; })) { if (S.rested !== to.join(',')) { S.rested = to.join(','); out = [{ component: 'model', move: 'move:rest', part: 'row', index: to }].concat(out); } }
    else if (S.framed) { S.framed = false; S.rested = null; out = [{ ai: 'unframe', when: 'before' }].concat(out); } else { S.rested = null; out = [rest].concat(out); } }
  return out;
  function move() {
  switch (m.do) {
    case 'cut': { var c = []; (on || all).forEach(function (k) { c = c.concat(cutRow(S, k, p, M)); }); return c; }
    case 'copy': {   // a whole made as a copy of the first: it comes in uncut, the same whole (copyRow)
      // the wholes the move names (else every whole after the first) not yet copied; one already on the chart or of another size is Content Canvas's refusal
      var to = (on || first(n).slice(1)).filter(function (k) { return S.waiting.indexOf(k) >= 0 || (on && on.indexOf(k) >= 0); });
      return to.map(function (k) {
        S.waiting = S.waiting.filter(function (x) { return x !== k; }); return M('fraction.copyRow', { from: 0, to: k }); });
    }
    case 'shade': { var sh = []; (on || all).forEach(function (k) { sh = sh.concat(ready([k])).concat(shadeRow(S, W, k, M)); }); return sh; }
    // take on each whole named (none: every whole) colours its share, as shade does (gap 6: M02-A14 way g7, G4 Q819's planks; AI proposed)
    case 'take': { var tk = []; (on || all).forEach(function (k) { tk = tk.concat(ready([k])).concat(shadeRow(S, W, k, M)); }); return tk; }
    // the pieces' names (the chart's own labels, unit): a quiet value, every piece of every whole cut named at once, each whole cut later named as it is cut
    case 'name': if (S.named || p.names_written) return []; S.named = true; return [{ component: 'model', update: { labels: 'unit' } }];
    // compare is the method's reason: the equal parts of each whole compared are counted (more equal parts, smaller parts); the lay that shows
    // the verdict is its own move (lay), played where the act plays it, never with the compare
    case 'compare': { S.counted = S.counted || []; var cr = countedRows(pairs(on)).filter(function (k) { return S.counted.indexOf(k) < 0; });   // a whole already counted is not counted again
      var cmp = []; if (cr.length) { S.counted = S.counted.concat(cr); cmp = ready(cr).concat(cr.map(function (k) { return { component: 'model', move: 'move:countBadge', part: 'cell', index: countedParts(W, [k]), args: { side: 'inside' } }; })); }   // each whole counted from 1
      // a question made before the cutover names no act: its compare is "see it laid" (its words say laid, covers, runs past the line), so
      // where its form names no lay of its own the compare also lays the smaller share on the other, the lay drawing its own end line
      // (layOn stay). A question asked by an act lays only where the act does (M03: compare is the method's step 2, lay its step 3)
      if (!actNamed(ctx) && !layNamed(ctx)) pairs(on).forEach(function (x) { cmp = cmp.concat(lay(x[0], x[1])); });
      return cmp; }
    case 'lay': { var cm = []; pairs(on).forEach(function (x) { cm = cm.concat(lay(x[0], x[1])); });   // the laid share shows the verdict, then glides back (B006, B054)
      // See it done ends a compare in the fractions (B007): where no card writes them, they follow the lay
      if (cm.length && /^see/.test(ctx.where || '') && !((ctx.call && ctx.call.see_it_done) || []).some(function (l) { return (l || []).some(function (x) { return x && x.do === 'write'; }); })) cm.push(say(signedShares(W.fs)));
      return cm; }
    case 'spotlight': { var keep = on || all, key = keep.join(','), others = all.filter(function (k) { return keep.indexOf(k) < 0; });
      if (S.rested === key) return [];
      // fixed 4 Dec 2026 (AI proposed): Content Canvas's moveFor gives focusFrame on the chart, which drew a filled frame over the whole and
      // dimmed nothing; move:rest keeps the wholes it names lit and dims the others, as the move asks. `on` counts the wholes from 0
      var o = S.rested ? [rest] : []; S.rested = key;
      return others.length ? o.concat([{ component: 'model', move: 'move:rest', part: 'row', index: keep }]) : o; }
    case 'number': case 'count': {
      // each whole counted from 1 (a countBadge numbers its own list in turn: one list for the chart would count on across the wholes)
      var rows = on || all, b = ready(rows);
      // a count on a whole numbered before: its numbers give way to the count (each whole numbered stands in its own parts)
      S.numberedRows = S.numberedRows || []; var again = m.do === 'count' ? rows.filter(function (k) { return S.numberedRows.indexOf(k) >= 0; }) : [];
      if (m.do === 'number') rows.forEach(function (k) { if (S.numberedRows.indexOf(k) < 0) S.numberedRows.push(k); });
      else S.numberedRows = S.numberedRows.filter(function (k) { return again.indexOf(k) < 0; });
      if (again.length) b = [Object.assign(unnumber(ctx, rows.reduce(function (t, k) { return t + W.fs[k].n; }, 0)), { within: countedParts(W, again) })].concat(b);
      return b.concat(rows.map(function (k) { var cells = [], c = m.do === 'count' ? W.fs[k].n : W.rows[k].d; for (var j = 0; j < c; j++) cells.push(W.off[k] + j);
        // inside its own parts: under or over the whole they stood in the next whole's row, under its fill (6 Dec 2026, G4 Q859)
        return { component: 'model', move: 'move:countBadge', part: 'cell', index: cells, args: { side: 'inside' } }; }));
    }
    // write on wholes named: each whole's own share written by it (beside it, or before it where its words stand beside it; gap 6); none:
    // the shares in the question's order, each pair joined by its sign (>, <, =)
    case 'write': { if (!on) return [say(signedShares(W.fs))];
      return ready(on).concat(on.map(function (k) { var cells = []; for (var j = 0; j < W.rows[k].d; j++) cells.push(W.off[k] + j);
        // by the whole, clear of its words and of the other wholes (cc08-ai rowNote; 6 Dec 2026, G4 Q859: a long label took the note)
        return { ai: 'rowNote', row: k, text: W.fs[k].n + '/' + W.fs[k].d, when: 'after' }; })); }
    // fold each whole named (none: every whole on the chart) along its one cut, one part laid over the other: it covers exactly (the cut
    // marked right) or a part sticks out or is left uncovered (shown, the cut marked wrong), then opened again (ai_proposed, KIT.128;
    // Admin, 4 Dec 2026, M07-A03: fold one part onto the other, not slide parts). A whole is cut first if it is not yet
    // a whole not yet cut is folded like a napkin into its parts (2, 4 or 8: in half, and in half again), each whole named on its own, at
    // once (cc08-ai foldStrip: the sheet folds and opens, Content Canvas's cut gives the whole its parts under it; ai_proposed, KIT.128)
    case 'fold': { var fr = (on || all).filter(function (k) { return S.waiting.indexOf(k) < 0; }), fo = [];
      if (W.circle) throw NotYet('fold on a round whole of the chart: the layer folds a bar');
      // (wholes by folding: cut_pattern "by folding"; any other whole is cut first, then folded along its cut)
      var byFold = p.cut_pattern === 'by folding', raw = byFold ? fr.filter(function (k) { return S.uncut.indexOf(k) >= 0; }) : [], cutr = fr.filter(function (k) { return raw.indexOf(k) < 0; });
      if (raw.length) { var fl = {}; raw.forEach(function (k) { var f2 = { 2: 1, 4: 2, 8: 3 }[W.rows[k].d]; if (!f2 || W.rows[k].at) throw NotYet('fold on whole ' + k + ' of the chart: a whole folds in half again and again into 2, 4 or 8 equal parts (it has ' + W.rows[k].d + ')'); fl[k] = f2; });
        S.uncut = S.uncut.filter(function (x) { return raw.indexOf(x) < 0; }); fo.push({ ai: 'foldStrips', rows: raw, folds: fl, tool: cutArgs(p).tool, when: 'before' }); }
      // a whole already cut folds along its one cut (2 parts) to show it covers or not (foldRows); a whole in 3 or more parts turns each
      // part over its cut onto the next, one pair after another (cc08-ai flipRows, the parts as they are; ai_proposed, KIT.128, 6 Dec
      // 2026; G4 Q859): the cuts `on` names ("0:1", whole 0's cut 1; "0:0,0:1"), else every cut of the whole in turn
      var two = cutr.filter(function (k) { return W.rows[k].d === 2 && !(cutOn && cutOn.cuts[k]); }), more = cutr.filter(function (k) { return two.indexOf(k) < 0; });
      more.forEach(function (k) { (cutOn && cutOn.cuts[k] || []).forEach(function (c) { if (!(c >= 0 && c < W.rows[k].d - 1)) throw NotYet('fold on whole ' + k + ', cut ' + c + ': it has ' + (W.rows[k].d - 1) + ' cut(s), 0 first'); }); });
      if (cutr.length) fo = fo.concat(ready(cutr));
      if (two.length) fo.push({ ai: 'foldRows', rows: two, when: 'after' });
      if (more.length) fo.push({ ai: 'flipRows', rows: more.map(function (k) { return { row: k, cuts: cutOn && cutOn.cuts[k] ? cutOn.cuts[k] : first(W.rows[k].d - 1) }; }), when: 'after' });
      return fo; }   // every whole named folds at once: the time stays one fold's
  }
  throw NotYet('move ' + m.do + ' on wholes side by side');
  }
}
/* the numbers on the parts giving way to a count (cc08-ai unnumber): before the step's own moves where the numbering was an earlier step
   or card; where it is a move of the same list (On your own's reply: number, take, count), after them, every number but the count's own
   (its last `keep` numbers) */
function unnumber(ctx, keep) {
  var ms = (ctx.moves || []).slice(0, ctx.at || 0), same = ms.some(function (x) { return x && x.do === 'number'; });
  return same ? { ai: 'unnumber', keep: keep, when: 'after' } : { ai: 'unnumber', when: 'before' };
}
/* a fold's on, on wholes side by side: whole:cut pairs ("0:1": whole 0 turned over its cut 1, the cuts counted from 0, left to right;
   the whole by its place from 0 or its whole_words name, "B:0", or a whole alone by its name, "B", every cut in turn;
   "0:0,0:1" one after the other), or wholes as rowsOn reads them (each folded on every cut in turn). Null when on names no cut */
function foldCutsOn(on, p, n) {
  var ww0 = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words : {}, named = function (t) { return Object.keys(ww0).some(function (j) { return String(ww0[j]) === t.trim(); }); };
  if (on == null || !(/:/.test(String(on)) || String(on).split(',').some(named))) return null;
  var rows = [], cuts = {};
  String(on).split(',').forEach(function (t) { var x = /^\s*(\d+|[A-Za-z][\w' ]*?)\s*(?::\s*(\d+))?\s*$/.exec(t); if (!x) throw NotYet('fold on ' + JSON.stringify(on) + ': name each cut as whole:cut ("0:1"), or a whole');
    var ww = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words : {}, byName = Object.keys(ww).filter(function (j) { return String(ww[j]) === x[1]; })[0];
    var k = /^\d+$/.test(x[1]) ? +x[1] : byName != null ? +byName : (rowsOn(x[1], p, n) || [])[0]; if (!(k >= 0 && k < n)) throw NotYet('fold on ' + JSON.stringify(t) + ': no such whole');
    if (rows.indexOf(k) < 0) rows.push(k); if (x[2] != null) (cuts[k] = cuts[k] || []).push(+x[2]); });
  return { rows: rows, cuts: cuts };
}
/* the wholes (and pieces) the question accepts for a tap on the chart, from its own key: "row:piece" (0:0), or a whole's own label (whole_words) */
function acceptedOn(p, W, input) {
  var acc = (input && input.accept) || [], ww = p.whole_words || {}, rows = [], pieces = [];
  acc.forEach(function (a) { var m = /^(\d+):(\d+)$/.exec(String(a)), k;
    if (m) { k = +m[1]; pieces.push(W.off[k] + +m[2]); }
    else { k = Object.keys(ww).filter(function (x) { return String(ww[x]) === String(a); }).map(Number)[0]; if (k == null) throw NotYet('the question accepts "' + a + '", which names no whole of the chart'); }
    if (rows.indexOf(k) < 0) rows.push(k); });
  if (!rows.length) throw NotYet('the step takes a tap on the chart, but the question accepts none');
  return { rows: rows, pieces: pieces };
}
/* the routed learner interaction for a tap on the chart (Content Canvas's router, by:learner asks:judge) */
/* a tap on parts already coloured (Content Canvas 140eb59, a gesture step): the tap is heard by the board, not the component (effect none:
   the colour stays), each part tapped is judged where it is (move:judge on it), and the step is done once every part the key names is tapped */
/* a tap step whose key is a count (AI proposed, KIT.128, 4 Dec 2026; as CBFDW09's taps: 'any'): every part takes a tap and lets go on a
   second, and no tap is judged on its own, so the child can have any number on and a wrong count gets its own reply (G4 Q65 step 4: the
   slips for 2, 3 and 4 parts could never show while the first new part was taken as right). The page that plays the step judges the count
   on Check (the Review Room's, wx/cc-player.js); a board left alone ends the step once exactly that many more parts are coloured than
   before it (prev: the parts coloured as the step opens) */
/* Count · by the child, a tap on each part (tapcount; AI proposed, KIT.128, 5 Dec 2026; G4 Q647 step 1, "Tap each equal piece of the cake
   once to count them"): a gesture step on every part of the whole, a given share too. The part tapped is not coloured (effect none: only
   the given share stays coloured); cc08-ai tapCount writes the next number on it, 1, 2, 3 … in the order tapped, with Content Canvas's own
   countBadge, and the numbers stay. A part tapped again is not counted again (picks add); the page that plays the step says so (wx/
   cc-player.js: the record's slips.again). The step settles itself once every part is counted (until: n picked), in every player; its
   shown answer numbers every part in turn. What the step's other moves play follows the count (afterRight: the moves after tapcount) */
function childCount(P, S, tap) {   // true: the step's tap is the child's count (onModel takes it); false: the app numbers the parts
  if (!S.cut) throw NotYet('tapcount on a whole not yet cut: Cut comes first (the child counts the parts the picture stands in)');
  if (S.allNumbered === true) return true;   // every part already carries its number
  if (tap) { S.allNumbered = true; S.numbered = true; S.tapcount = { n: P.n }; return true; }
  S.allNumbered = 'now'; return false;
}
function tapCountStep(n, rest) {
  var all = { component: 'model', move: 'move:countBadge', part: 'cell', args: { side: 'auto' } };
  return { do: [{ ai: 'tapCount', when: 'before', n: n }, { ai: 'untapCount' }],
    expect: { gesture: 'tap', component: 'model', part: 'cell', effect: 'none', picks: 'add', index: undefined, targets: undefined, interaction: undefined, right: undefined,
      until: { '>=': [{ len: 'picked' }, { lit: n }] }, respond: [], play: all },
    play: false, afterRight: rest.slice() };
}
function tapCount(prev, n) { return { interaction: 'interaction:fraction.shade', right: undefined,
  until: { '==': [{ len: 'values.shaded' }, { lit: prev.length + n }] } }; }
/* "Colour 2/4 of the first circle", "shade the friend's part": the words ask only for a number of equal parts, so any that many of the
   free ones count, whatever parts the key names (Hithesh, 10 Dec 2026, G4 Q11: "Any 3 parts you pick, it is the right answer"; found on
   G4 Q864, Q721). The key's parts stay first in the lists: they are the ones shown when the answer is shown */
function asksColour(words) { return /\b(colour|color|shade)\b/i.test(String(words || '')); }
function asksPiece(words) { return /\btap\s+(\S+\s+){0,2}?(piece|part|slice)\b/i.test(String(words || '')); }   // "Tap one girl's piece": a piece, not a whole
function anyParts(keyed, free, until) {
  var first = keyed.concat(free.filter(function (i) { return keyed.indexOf(i) < 0; }));
  return { interaction: 'interaction:fraction.shade', right: { all: [{ 'in': ['args.part', { lit: first }] }, { '!=': ['args.on', { lit: 'off' }] }] }, until: until(first) };
}
/* every choice of k of the list, the first k first; null when there are too many to list */
function choices(list, k) {
  var out = [], pick = function (from, got) { if (out.length > 20000) return; if (got.length === k) { out.push(got); return; }
    for (var i = from; i <= list.length - (k - got.length); i++) pick(i + 1, got.concat(list[i])); };
  pick(0, []); return out.length > 20000 ? null : out;
}
/* how long a tapped part's mark moves before the board takes the next tap (AI proposed, KIT.128, 4 Dec 2026): Content Canvas's --cc-beat
   (450 ms). The board hears no tap while a mark moves, and the default, --cc-hold (1800 ms), lost a child's next tap made inside it, so a
   part tapped soon after a wrong one (or the next of several) took a second tap (G4 Q798.3 R6, CBSE 426557 step 3) */
var TAP_HOLD = 450;
function tapColoured(list) {
  return { gesture: 'tap', component: 'model', part: 'cell', effect: 'none', picks: 'add', index: list, play: undefined, interaction: undefined,
    right: { 'in': ['index', { lit: list }] }, until: { every: [{ lit: list }, { includes: ['picked', '$'] }] },
    respond: [{ component: 'model', move: 'move:judge', part: 'cell', index: '{index}', args: { state: '{verdict}', hold: TAP_HOLD, at: 'inside' } }] };   // the mark on the part tapped, never beside the whole
}
function chartRoute(p, verb) { var need = needOf(p); need.by = 'by:learner'; need.asks = ['asks:judge']; need.verb = 'verb:' + (VERBS[verb] || verb || 'compare');
  var r = CC.route(need); if (!r.choice) throw NotYet(refusal(r.refusal)); return r.choice.interaction; }
/* a step the child answers by tapping the chart: trigger (the routed interaction) -> the widget's effect, judged by the question's key.
   pickRow: the whole is ringed, judged by the row, done once every accepted whole is picked. A share already shaded: a gesture step
   (tapColoured), the shading left as it is and each piece judged where it is */
function chartTap(p, W, S, s, ctx) {
  var v0 = optionMove((s.play || [])[0] || {}).do, it = chartRoute(p, v0 === 'fold' ? 'compare' : v0 === 'light' ? 'spotlight' : v0), a = acceptedOn(p, W, ctx.step && ctx.step.input);   // a fold after the pick: the pick is a compare's
  // the child colours pieces the key names on the wholes (shade or take, keys "w:p"; G4 Q864: 2 of 4 and 4 of 8): the pieces take the
  // shade, not a pick of the whole the router gives for a compare (AI proposed, KIT.128)
  // (a key of one piece per whole, "0:0", still picks the whole, as G4 Q383 asks)
  var perRow = {}; a.pieces.forEach(function (i) { var r = W.off.filter(function (o) { return o <= i; }).length - 1; perRow[r] = (perRow[r] || 0) + 1; });
  if ((v0 === 'shade' || v0 === 'take') && Object.keys(perRow).some(function (r) { return perRow[r] > 1; })) it = 'interaction:fraction.shade';
  // the child is asked for a piece of a whole and the step colours one (G4 Q322, Q606, Q8): the pieces take the tap, so the piece tapped is
  // the one coloured, one of each whole the key names. A pick of the whole left the step's own move to colour, always its first piece
  if ((v0 === 'shade' || v0 === 'take') && it !== 'interaction:fraction.shade' && W.rows && asksPiece(s.ask)) {
    var of = a.rows.map(function (r) { var l = []; for (var i = 0; i < W.rows[r].d; i++) l.push(W.off[r] + i); return l; }), given = S.had || S.shaded;
    if (of.every(function (l) { return !l.some(function (i) { return given.indexOf(i) >= 0; }); })) {
      S.had = null;
      var more = { some: [{ lit: of }, { all: [{ 'in': ['args.part', '$'] }, { overlaps: ['values.shaded', '$'] }] }] };   // a second piece of a whole done
      return { do: [{ component: 'model', update: { shadeable: true }, trace: 'the pieces take the child\u2019s tap (the routed learner interaction, shade)' }],
        expect: { interaction: 'interaction:fraction.shade', right: { all: [{ 'in': ['args.part', { lit: [].concat.apply([], of) }] }, { '!=': ['args.on', { lit: 'off' }] }, { not: more }] },
          until: { every: [{ lit: of }, { overlaps: ['values.shaded', '$'] }] } },
        play: false, afterRight: (stateOf(ctx).playActs || []).filter(function (x) { return x.interaction !== 'interaction:fraction.shade'; }) }; } }
  if (it === 'interaction:fraction.pickRow') return { do: [{ component: 'model', update: { pickRows: true }, trace: 'each whole of the chart takes the child\u2019s pick (the routed learner interaction, pickRow)' }],
    expect: { interaction: it, right: { 'in': ['args.row', { lit: a.rows }] }, until: { every: [{ lit: a.rows }, { includes: ['values.rowsPicked', '$'] }] } } };
  if (!a.pieces.length) throw NotYet('cc: route: the tap routes to ' + it + ', a piece, but the question accepts whole pictures');
  if (it === 'interaction:fraction.pickPiece') return { do: [{ component: 'model', update: { pickParts: true }, trace: 'each piece of the chart takes the child\u2019s pick (the routed learner interaction, pickPiece)' }],
    expect: { interaction: it, right: { 'in': ['args.part', { lit: a.pieces }] } } };
  if (it === 'interaction:fraction.shade') {
    // "colour 2/4 of the first circle": any 2 pieces of that circle (anyParts); coloured already means before the step's own moves
    var rr = Object.keys(perRow), had = S.had || S.shaded; S.had = null;
    if (asksColour(s.ask) && rr.length === 1 && W.rows && !W.rows[+rr[0]].at && !a.pieces.some(function (i) { return had.indexOf(i) >= 0; })) {
      var free = []; for (var fi = 0; fi < W.rows[+rr[0]].d; fi++) if (had.indexOf(W.off[+rr[0]] + fi) < 0) free.push(W.off[+rr[0]] + fi);
      var k = a.pieces.length, key = a.pieces.concat(free.filter(function (i) { return a.pieces.indexOf(i) < 0; })), sets = free.length > k ? choices(key, k) : null;
      if (sets) return { do: [{ component: 'model', update: { shadeable: true }, trace: 'the pieces take the child\u2019s tap (the routed learner interaction, shade)' }],
        expect: anyParts(a.pieces, free, function () { return { some: [{ lit: sets }, { within: ['$', 'values.shaded'] }] }; }), play: false };
    }
    if (a.pieces.some(function (i) { return S.shaded.indexOf(i) >= 0; })) return { expect: tapColoured(a.pieces) };   // a shaded share: tapped, it stays shaded
    // every piece the key names is shaded before the step ends (G4 Q864: 2 of 4 and 4 of 8, six taps); before, the first right tap ended it
    return { do: [{ component: 'model', update: { shadeable: true }, trace: 'the pieces take the child\u2019s tap (the routed learner interaction, shade)' }], expect: { interaction: it, right: { all: [{ 'in': ['args.part', { lit: a.pieces }] }, { '!=': ['args.on', { lit: 'off' }] }] },
      until: { every: [{ lit: a.pieces }, { includes: ['values.shaded', '$'] }] } } }; }
  throw NotYet('cc: route: a learner\'s tap on the fraction chart routes to ' + it + ', which the widget does not judge');
}
})(typeof window !== 'undefined' ? window : globalThis);
