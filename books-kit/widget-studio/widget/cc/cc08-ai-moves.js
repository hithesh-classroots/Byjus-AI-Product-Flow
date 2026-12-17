/* CBFDW08 · moves the widget lacked, built by the AI Agent (state ai_proposed, KIT.128; the orchestrator, 4 Dec 2026: a move a widget lacks
   is never covered with the closest move: build it, record it, use it). For Design to keep, change or move into Content Canvas.

   Each move is composed only of Content Canvas's own acts (move:rest, move:glide, move:countBadge, move:judge, move:note, a model update, the
   label slot) and of the AI-proposed pieces cc08-ai.js already plays (outline, equation, walkIn); this file draws nothing itself.

     light     Spotlight · the parts compared: the parts being compared kept lit, every other part dimmed (move:rest on the parts). On one whole
               `on` names the parts ("0,1", or a group "g1"; else the first part and the next, the pair Lay · a part on a part lays); on wholes
               side by side `on` names the wholes ("0,1") and their shares stay lit, every other piece dimmed; on a folded sheet a
               frame goes round the coloured parts (its parts are drawn unfilled, so a rest would show nothing) and leaves before a fold
     together  Move parts · two shares out beside the whole, together: the parts of the groups named (on "g1,g2"; else every group) glide out
               together beside the whole as copies (move:glide copy), a whole's outline drawn round them (cc08-ai outline); a Count after it
               counts them together 1, 2 … where they now stand (cc08-ai numberCopies: Content Canvas's countBadge
               places a badge from a part's untransformed box, so it would stand on the part copied from)
     halve     Write · the name before a fold (by halving): the row of names written back from the last, ÷2 above and below each = (cc08-ai
               equation, which takes the place of the ×2 row)
     verdict   Judge · the claim: right or not: the closing verdict, on one whole (a cut shape too: a grid), wholes side by side or a folded sheet: what the steps found
               written with ✓ (right) or ✗ (on "wrong": the claim is not right), and the parts that show it marked right (move:judge)
     rest      Write · the rest: the parts no one has: the fraction of the parts no group has (else no part taken), written over
               the first of them
     resize    Copy · a whole drawn the wrong size, made the right size: the wholes named (on; else every whole whose size is not the first's)
               redrawn at the first whole's size (a model update of its rows), and marked right beside it
     join      Join · newcomers join, on wholes side by side (one whole: CBFDW08.js): the newcomers walk in, in a row under the wholes (cc08-ai walkIn, at below),
               as many as the whole named (on; else the last) has more sharers than the one before it, or the call's `joining`

   How it plays: CBFDW08.js registers the widget (WidgetCC.register); this file wraps its act0 at load: the moves above are answered here, the
   rest go to the widget's own act0 unchanged. Load it after CBFDW08.js, wherever CBFDW08.js is loaded. Read and play only. */
(function (root) {
'use strict';
var CC = root.WidgetCC, def = CC && CC.widget && CC.widget('CBFDW08');
if (!def || def.__aiMoves) return;
var F = def.fns, act00 = def.act0;
var MINE = ['light', 'together', 'halve', 'verdict', 'resize', 'rest'];

/* the wholes a verdict names: places from 0 or whole_words names ("B", "1,2"); "wrong" or nothing names every whole on the chart */
function verdictRows(on, p, W, all) {
  var ww = p.whole_words && typeof p.whole_words === 'object' ? p.whole_words : {}, out = [];
  String(on == null ? '' : on).split(',').forEach(function (x) { var t = x.trim(), k = /^\d+$/.test(t) ? +t : +(Object.keys(ww).filter(function (j) { return String(ww[j]) === t; })[0]);
    if (k >= 0 && k < W.rows.length && all.indexOf(k) >= 0 && out.indexOf(k) < 0) out.push(k); });
  return out.length ? out : all;
}
function nums(on) { return String(on).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return /^\d+$/.test(x); }).map(Number); }
function stateOf(ctx) { var f = /^see/.test(ctx.where || '') ? 'see' : 'steps', s = (ctx.cc08 = ctx.cc08 || {}); return s[f] = s[f] || { built: false, cut: false, round: 0, shaded: [] }; }
function chartOf(ctx, W) { var f = /^see/.test(ctx.where || '') ? 'see' : 'steps', cs = ctx.cc08ws = ctx.cc08ws || {};
  return cs[f] = cs[f] || { uncut: W.rows.map(function (r, k) { return k; }), waiting: W.waiting.slice(), shaded: [], named: false }; }
function partsOn(p, on, n) {   // "g1" or "g1,g2": the groups' parts; "0,1": those parts
  if (on == null || on === '') return null;
  var out = [];
  String(on).split(',').forEach(function (x) { x = x.trim(); var l = /^g\d+$/.test(x) ? F.groupParts(p, x) : /^\d+$/.test(x) ? [+x] : [];
    l.forEach(function (i) { i = +i; if (i < n && out.indexOf(i) < 0) out.push(i); }); });
  return out;
}
function allGroups(p) { var out = []; (p.groups || []).forEach(function (g) { (g.parts || []).forEach(function (i) { if (out.indexOf(+i) < 0) out.push(+i); }); }); return out; }
var judgeOn = function (part, list, state) { return list.map(function (i) { return { component: 'model', move: 'move:judge', part: part, index: [i], args: { state: state || 'correct', at: 'inside' } }; }); };
var say = function (t) { return { slot: 'label', text: t }; };
var mark = function (right) { return right ? '✓ right: ' : '✗ not right: '; };
/* the claim a verdict judges, as the question states it (AI proposed, KIT.128, 6 Dec 2026; NEW-G4-791.3-S7: "✗ not right: 1/4" put the
   cross on the fraction the child had found, as if 1/4 were wrong, when it is Kavya's half that is not right). Read from the record's own
   words, the steps' asks first, then the stem: who says it and the fraction said ("Kavya said her part is a half" -> Kavya's 1/2); a
   pronoun names no one. -> "Kavya's 1/2", "1/2", or null where the words state no fraction */
var ORD = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6,
  seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, twelfth: 12, twelfths: 12 };
var CARD = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
var PRON = /^(i|he|she|they|it|we|you|her|his|their)$/i;
function claimOf(ctx) {
  var it = (ctx && ctx.item) || {}, ts = (it.steps || []).map(function (s) { return (s && s.ask) || ''; }).concat([it.stem || '']);
  var frac = '(\\d+\\s*/\\s*\\d+|(?:(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten)[\\s-]+)?(?:' + Object.keys(ORD).join('|') + ')\\b)';
  var re = new RegExp("\\b([A-Z][a-z]+)\\s+(?:says|said|thinks|thought|claims|claimed|writes|wrote)\\b[^.?!]*?\\b(?:is|are|was|were|makes|gets|got|has|ate|took)\\s+" + frac, '');
  var num = function (f) { var m = /^(\d+)\s*\/\s*(\d+)$/.exec(f); if (m) return m[1] + '/' + m[2]; var w = f.toLowerCase().split(/[\s-]+/), d = ORD[w[w.length - 1]], n = w.length > 1 ? CARD[w[0]] : 1; return d && n ? n + '/' + d : null; };
  for (var i = 0; i < ts.length; i++) { var m = re.exec(ts[i]); if (!m) continue; var f = num(m[2]); if (!f) continue; return PRON.test(m[1]) ? f : m[1] + '’s ' + f; }
  return null;
}
/* a claim found not right: the cross on the claim, and what the steps found said as right, "✗ Kavya's 1/2: not right; it is 1/4" (the
   claim not stated: "✗ the claim: not right; it is 1/4"). It is written in the label slot under the picture, where a line this long
   stands clear of the whole */
function notRight(ctx, found) { var c = claimOf(ctx); return '✗ ' + (c || 'the claim') + ': not right' + (found ? '; it is ' + found : ''); }

/* whether the verdict goes against the claim: as the call says (on), else by value: a claimed 1/2 beside a found 1/4 is not right, and
   "✓ right: 1/4" read as the child's claim being right (Books B259; G4 Q218) */
function refuted(ctx, on, found) {
  if (on != null && on !== '') return on === 'wrong';
  var c = claimOf(ctx), m = c && /(\d+)\/(\d+)$/.exec(c), f = /^(\d+)\/(\d+)$/.exec(found || '');
  return !!(m && f && m[1] * f[2] !== f[1] * m[2]);
}

/* ---- one whole (fraction.circle, fraction.bar) ---- */
function aiWhole(m, p, P, S, ctx) {
  var n = P.n, circle = P.comp.component === 'variant:fraction.circle', unrest = { component: 'model', move: 'move:unrest', part: 'cell' };
  switch (m.do) {
    case 'light': { var list = partsOn(p, m.on, n) || (n > 1 ? [0, 1] : [0]), key = list.join(',');
      if (S.rested === key) return [];
      var out = S.rested ? [unrest] : []; S.rested = key;
      return out.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: list }]); }
    case 'together': { var gl = partsOn(p, m.on, n) || allGroups(p); if (!gl.length) gl = S.shaded.slice(); if (!gl.length) return [];
      gl.sort(function (a, b) { return a - b; }); S.gathered = gl.slice(); S.together = gl.slice();
      return [{ component: 'model', move: 'move:glide', part: 'cell', index: gl, args: circle ? { dx: 190, copy: true, stagger: 150 } : { dy: 90, copy: true, stagger: 150 } },
              { ai: 'outline', when: 'after' }]; }
    // a count once the shares are out together: they are counted together, 1, 2 …, where they now stand (the copies)
    case 'count': return [{ ai: 'numberCopies', when: 'after' }];
    // the rest: the parts no group has (else no part taken), their fraction written over the first of them (move:note, role fraction;
    // under them it would stand on the parts' count numbers)
    case 'rest': { var had = allGroups(p); if (!had.length) had = S.shaded.length ? S.shaded.slice() : F.takenParts(p);
      var rl = []; for (var i = 0; i < n; i++) if (had.indexOf(i) < 0) rl.push(i); if (!rl.length) return [];
      return [{ component: 'model', move: 'move:note', part: 'cell', index: [rl[0]], args: { text: rl.length + '/' + n, role: 'fraction', place: 'over' } }]; }
    case 'verdict': { var jr = S.took && S.took.length ? S.took.slice() : S.shaded.length ? S.shaded.slice() : F.takenParts(p), right = !refuted(ctx, m.on, Math.max(jr.length, 1) + '/' + n);
      var t = mark(right) + Math.max(jr.length, 1) + '/' + n;
      if (!right) return [say(notRight(ctx, Math.max(jr.length, 1) + '/' + n))];
      // written in the label slot under the picture, never as a note on the whole: it ran across the pizza and its numbers (B243, G4 Q856)
      return judgeOn('cell', jr).concat([say(t)]); }
  }
  return null;
}

/* ---- wholes side by side (fraction.strip-stack) ---- */
function aiWholes(m, p, P, S, ctx) {
  var W = P.W, n = W.rows.length, all = W.rows.map(function (r, k) { return k; }).filter(function (k) { return S.waiting.indexOf(k) < 0; });
  var on = m.on != null && m.on !== '' ? nums(m.on).filter(function (k) { return k < n; }) : null;
  var lift = function () { return S.rested ? [{ component: 'model', move: 'move:unrest', part: 'row' }, { component: 'model', move: 'move:unrest', part: 'cell' }] : []; };
  switch (m.do) {
    case 'light': { var rows = (on && on.length ? on : all).filter(function (k) { return S.waiting.indexOf(k) < 0; }), key = 'lit:' + rows.join(',');
      if (S.rested === key || !rows.length) return [];
      var cells = []; rows.forEach(function (k) { cells = cells.concat(F.shareOf(W, k)); });
      var out = lift(); S.rested = key; S.lit = true;
      return out.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: cells }]); }
    // the claim's verdict on the wholes `on` names (their places from 0, or their whole_words names: "1", "B"), else on every whole: only
    // those wholes' shaded parts ticked, and only their shares written (6 Dec 2026, G4 Q859: on was ignored, every whole ticked)
    case 'verdict': { var right = !/^\s*wrong\s*$/.test(String(m.on || '')), vr = verdictRows(m.on, p, W, all), cs = []; vr.forEach(function (k) { cs = cs.concat(F.shareOf(W, k).filter(function (i) { return S.shaded.indexOf(i) >= 0; })); });
      // the count numbers standing in those parts give way to the ticks (each would stand on the other)
      var un = right && cs.length ? [{ ai: 'unnumber', within: cs.slice(), when: 'before' }] : [];
      var found = F.signedShares(vr.map(function (k) { return W.fs[k]; })); right = !refuted(ctx, m.on, found);
      return un.concat(right ? judgeOn('cell', cs) : []).concat([say(right ? mark(right) + found : notRight(ctx, found))]); }
    case 'resize': { var s0 = W.rows[0].size, same = function (r) { return (r.size == null ? 1 : r.size) === (s0 == null ? 1 : s0); };
      var to = (on && on.length ? on : all.filter(function (k) { return !same(W.rows[k]); })).filter(function (k) { return k > 0; });
      S.resized = S.resized || []; to = to.filter(function (k) { return S.resized.indexOf(k) < 0; }); if (!to.length) return [];
      S.resized = S.resized.concat(to);
      var rows2 = W.rows.map(function (r, k) { var x = JSON.parse(JSON.stringify(r)); if (k === 0 || S.resized.indexOf(k) >= 0) { if (s0 == null) delete x.size; else x.size = s0; } return x; });
      return [{ component: 'model', update: { rows: rows2 } }].concat(to.map(function (k) { return { component: 'model', move: 'move:judge', part: 'row', index: [k], args: { state: 'correct', at: 'beside' } }; })); }
    case 'join': { var k = on && on.length ? on[0] : n - 1, prev = k > 0 ? W.rows[k].d - W.rows[k - 1].d : 0, jn = prev > 0 ? prev : +(p.joining || 1);
      return [{ ai: 'walkIn', count: jn, names: p.joining_names || [], at: 'below', when: 'after' }]; }
  }
  return null;
}

/* ---- a ruled sheet (sheet.grid): folds, opened, their creases kept ---- */
function aiSheet(m, p, P, S, ctx) {
  var names = F.nameChain(p, S.creases || 0).split(' = ');
  switch (m.do) {
    // the coloured parts lit: a sheet's parts are drawn unfilled (part-coloured), so resting the others shows nothing; a frame goes round
    // the coloured parts (cc08-ai frame, Content Canvas's focus on a sheet's part is a frame), and leaves before the next fold
    case 'light': S.framed = true; return [{ ai: 'frame', part: 'part-coloured', when: 'after' }];
    case 'halve': if (names.length < 2) return []; return [{ ai: 'equation', chain: names.slice().reverse(), mult: '÷2', when: 'after' }];
    case 'verdict': { var right = m.on !== 'wrong', s = names.length > 1 ? names[names.length - 1] + ' = ' + names[0] : names[0];
      return [say(right ? mark(right) + s + ', the same amount' : notRight(ctx, s))]; }
  }
  return null;
}

/* ---- one whole cut as a shape (figure · cut-shape: a grid, strips cut at given places, an own outline with its cuts; not a row of shapes) ----
   verdict (AI proposed, KIT.128, 5 Dec 2026; CBG04P1C05M02-A14's claim step on G4 Q647's 2 x 2 cake, which stopped the act's main preset):
   the coloured parts marked right inside them (move:judge; the whole marked beside its edge where those parts carry words or numbers), and
   what the steps found written in the label slot under the picture, ✓ right: 1/4 (a cut shape's frame closes in on the shape, so a note on it would stand on its edge); parts of different sizes have no fraction to
   name them, and the verdict is written alone */
function aiShape(m, p, P, S, ctx) {
  /* light (Spotlight · the parts compared) on a cut shape (AI proposed, KIT.128, 6 Dec 2026; CBG04P1C05M07-A03 way g3, G4 Q37: D and C lit
     as the step about them opens): the parts `on` names (their names, places from 0 or groups; else the first part and the next) kept lit,
     every other part resting (move:rest on the parts), as on one whole */
  if (m.do === 'light') { var n0 = P.n || 0, list = F.partsNamed(p, P, m.on) || (n0 > 1 ? [0, 1] : [0]), key = list.join(',');
    if (S.rested === key) return [];
    var out = S.rested ? [{ component: 'model', move: 'move:unrest', part: 'cell' }] : []; S.rested = key;
    return out.concat([{ component: 'model', move: 'move:rest', part: 'cell', index: list }]); }
  if (m.do !== 'verdict') return null;
  var right, n = P.n || 0, jr = (S.took && S.took.length ? S.took.slice() : S.shaded.length ? S.shaded.slice() : F.takenParts(p)).filter(function (i) { return !n || i < n; });
  var A = root.CC08AI, f = P.shares && A && A.shareOf && jr.length ? A.shareOf(P.shares, jr) : null;
  right = !refuted(ctx, m.on, f);
  // a part that carries words already (its name, part_words; the count's numbers) takes no ✓ inside it, where it would stand three deep on
  // a small part: the whole is marked right instead, its ✓ beside its edge, clear of every part (STEP.30, SEE.17)
  var worded = (Array.isArray(p.part_words) && jr.some(function (i) { return p.part_words[i]; })) || S.numbered || S.allNumbered;
  var marks = !right ? [] : worded ? [{ component: 'model', move: 'move:judge', part: 'edge', args: { state: 'correct', at: 'beside' } }] : judgeOn('cell', jr);
  return marks.concat([say(!right ? notRight(ctx, f) : f ? mark(right) + f : '✓ right')]);
}

/* the share a step takes, and its own count (AI proposed, KIT.128, 6 Dec 2026), on one whole (a circle, a bar, a cut shape):
   - take on a group remembers that share (S.took), so the closing verdict judges the share the steps took, never every part given coloured
     (NEW-G4-795.7-R6: gud and butter both given coloured, the verdict wrote 8/8 where the child had found 2/8);
   - count on a group, once the whole's parts already carry numbers (number, or the child's own tap count), counted only by pointing: the
     share kept the whole's number, or the tap order (4, or 2 or 3), and "counted: 1" never showed (BOOK-Q-43974-p87s1-marigold,
     p85s8-5, CBSE-Q-771624). It now counts the share itself: the whole's numbers give way and the share's parts are numbered 1 .. k
     (cc08-ai shareCount: replacing, never stacked, so no number stands on another) */
function shareMoves(m, ctx, self, out) {
  if ((m.do !== 'take' && m.do !== 'count') || !m.on) return;
  var p = Object.assign({}, self.defaults, ctx.params), P = self.plan(p); if (P.kind !== 'whole' && !(P.kind === 'shape' && !P.row)) return;
  var S = stateOf(ctx), list = partsOn(p, m.on, P.n || 0); if (!list || !list.length) return;
  if (m.do === 'take') { S.took = list.slice(); return; }
  // CBFDW08.js (v20, #1135) answers a count after number with its own unnumber, then countBadge: played as a step's after-right moves the
  // unnumber, an `after` act, ran last and took the new count away too (BOOK-Q-43974-p85s8-5: no number at all). shareCount does both, in turn
  var theirs = out.some(function (a) { return a && a.ai === 'unnumber'; }) && out.some(function (a) { return a && a.move === 'move:countBadge'; });
  if (theirs) { for (var k = out.length - 1; k >= 0; k--) if (out[k] && (out[k].ai === 'unnumber' || out[k].move === 'move:countBadge')) out.splice(k, 1); }
  if (theirs || ((S.numbered || S.allNumbered) && !out.some(function (a) { return a && a.move === 'move:countBadge'; }))) out.push({ ai: 'shareCount', parts: list, when: 'after' });
}
/* a step whose key is a count the child makes by colouring any parts (CBFDW08.js tapCount: its own moves are not played over the child's,
   play: false): what a right count plays was nothing, so the parts the child coloured stood lit but unnumbered while the reason said
   "counted: 2" (CBSE-Q-753661, BOOK-Q-43974-p85s1-2-4p-name, p80s4-think). Where the step counts, the child's own parts are now numbered
   1 .. k as the count is right (cc08-ai shareMark as the step opens, shareCount on the parts coloured since) */
var onModel0 = def.onModel;
def.onModel = function (s, ctx) {
  var om = onModel0.apply(this, arguments);
  if (om && om.play === false && !(om.afterRight && om.afterRight.length) && om.expect && om.expect.interaction === 'interaction:fraction.shade'
      && (s.play || []).some(function (x) { return x && (x.do === 'count' || x.do === 'take'); })) {
    var counts = (s.play || []).some(function (x) { return x && x.do === 'count'; });
    om.do = [{ ai: 'shareMark', when: 'before' }].concat(om.do || []);
    /* the share the step takes is every take's parts together, in order (NEW-G4-795.3-R1, 13 Dec 2026: four takes, g1 to g4, one piece
       each; only the first take's piece was the share, so the child's four pieces were never followed and step 4 lit, counted and wrote
       4/6 on pieces 1 to 4 where the child had tapped 3 to 6) */
    var pp = Object.assign({}, this.defaults, ctx.params), n = this.plan(pp).n || 0, from = [], tk = (s.play || []).filter(function (x) { return x && x.do === 'take' && x.on; });
    tk.forEach(function (x) { (partsOn(pp, x.on, n) || []).forEach(function (i) { if (from.indexOf(i) < 0) from.push(i); }); });
    // the first take's parts too (as before): shareCount follows whichever has as many parts as the child coloured
    om.afterRight = [{ ai: 'shareCount', parts: 'new', from: from, first: tk.length ? partsOn(pp, tk[0].on, n) || [] : [], count: counts, when: 'after' }];
  }
  return om;
};

def.act0 = function (m, ctx) {
  var mine = MINE.indexOf(m.do) >= 0, p = Object.assign({}, this.defaults, ctx.params), P, S, r = null;
  if (mine || m.do === 'join' || m.do === 'count') {
    P = this.plan(p);
    if (P.kind === 'wholes') { S = chartOf(ctx, P.W); if (mine || m.do === 'join') r = aiWholes(m, p, P, S, ctx); }
    else if (P.kind === 'sheet') { S = stateOf(ctx); if (mine) r = aiSheet(m, p, P, S, ctx); }
    else if (P.kind !== 'shape') { S = stateOf(ctx); if (mine || (m.do === 'count' && S.together && !m.on)) r = aiWhole(m, p, P, S, ctx); }
    else if (!P.row) { S = stateOf(ctx); if (mine) r = aiShape(m, p, P, S, ctx); }
    if (r) return r;
    if (mine && m.do === 'light' && P.kind === 'shape' && P.row) return act00.call(this, m, ctx);   // a row of shapes: only the shapes named lit (CBFDW08.js rowAct)
    if (mine) throw root.WidgetCCConvert.NotYet('move ' + m.do + ' on ' + P.comp.component.replace('variant:', ''));
  }
  var out = act00.call(this, m, ctx);
  shareMoves(m, ctx, this, out);
  // a frame round a sheet's coloured parts (light) leaves before the sheet is folded
  var sh = ctx.cc08 && ctx.cc08[/^see/.test(ctx.where || '') ? 'see' : 'steps'];
  if (sh && sh.framed && (out || []).some(function (a) { return a && /sheet\.(fold|unfold)$/.test(a.interaction || ''); })) { sh.framed = false; out = [{ ai: 'unframe', when: 'before' }].concat(out); }
  // the pieces lit on wholes side by side (light) rest as parts: when the widget lifts the rest of its rows, the parts are lifted too
  var cs = ctx.cc08ws && ctx.cc08ws[/^see/.test(ctx.where || '') ? 'see' : 'steps'];
  if (cs && cs.lit && (out || []).some(function (a) { return a && a.move === 'move:unrest' && a.part === 'row'; })) { cs.lit = false; out = out.concat([{ component: 'model', move: 'move:unrest', part: 'cell' }]); }
  return out;
};
def.__aiMoves = MINE.concat(['join on wholes side by side', 'count after together']);
})(typeof window !== 'undefined' ? window : globalThis);
