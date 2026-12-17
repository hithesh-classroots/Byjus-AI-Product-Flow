/* CBFDW09 · the AI-proposed moves (KIT.128, 4 Dec 2026; Admin: "Don't raise on the content canvas for now. Just build and add it as AI
   proposed in the appropriate files"). State: ai_proposed, for Design to keep, change or move into Content Canvas. Books' own layer beside
   Design's widget: CBFDW09.js is not changed; nothing of Content Canvas is copied or changed.

   Moves the act presets and the widget's needs asked for that CBFDW09 did not play (CBFDW09.json `needs`, state "built, ai_proposed"):
     count_groups  Count · the groups, 1, 2, 3 … (5 Dec 2026; the need "the groups are numbered 1, 2, 3 …"): each group numbered in turn
                 just before its ring (Content Canvas's note, role label), then "<n> equal groups" over the collection (its note, verdict).
     count_all   Count · every group's things, up to the total: the groups make all the things (M08-A14 step 4, M08-A15 step 5, the
                 check "put the groups back: do they make all the things?"). Every thing is brought back to strength (Content Canvas's
                 unrest), the groups are counted one after another where they stand, the count running on from group to group (Content
                 Canvas's own countBadge, numerals inside the things, `start` carried on), and the total written over the collection
                 ("4 groups of 4 = 16", Content Canvas's note, role verdict). The numbers are the question's own (how_many, fraction).
                 6 Dec 2026 (G4 Q514, Q827, Q828): the groups are the ones the question's picture makes (CBFDW09's groupsMade: the
                 blocks ringed, the rows, the deal), counted group after group, never row by row; the groups taken first, keeping the
                 numbers their count gave them (1 to 4), the next group running on (5 to 8, then 9 to 12), so each group's last number is
                 the count so far; the words over the box (its top edge clear), else over the things. On a row of pictures, the picture
                 its letter names. Groups past Content Canvas's range, and a row drawn by cc09-ai.js, are counted by that layer.
     count       (6 Dec 2026, G4 Q826: after the top row was taken, 1 to 4 were written under it, on the second row) a count of things
                 that stand in more than one row is numbered on the things themselves (countBadge side inside, as count_all numbers
                 them): below a thing is the next row's thing.

   How it plays: CBFDW09's act(m, ctx) is wrapped (WidgetCC.widget('CBFDW09')): count_all gives a step Content Canvas's own unrest, then an
   act { ai: 'cc09.countAll', when: 'after', … }. ContentCanvasBoard.validate and .render are wrapped as cc08-ai.js wraps them: the cc09
   acts are taken out of the spec Content Canvas sees, and the player plays a step's 'before' acts, Content Canvas's step, then its
   'after' acts. The piece reads which things stand in which group from the board itself (each thing in the group ring it stands in) and
   calls Content Canvas's own countBadge and note on them: it draws nothing of its own. Load it after CBFDW09.js, cc08-ai.js and cc09-ai.js (the larger groups). */
(function (root) {
'use strict';
var CC = root.WidgetCC, def = CC && CC.widget && CC.widget('CBFDW09'), B = root.ContentCanvasBoard;
if (!def || !B || def.__cc09aiMoves) return;
def.__cc09aiMoves = true;
var NotYet = root.WidgetCCConvert.NotYet, PRE = 'cc09.';

/* ---- the child's things tapped, judged against the step's key (AI proposed, KIT.128, 5 Dec 2026) ----
   A take by tapping things is right on any one group on screen (the take's rule: "things taken keep within one group"). Where the step's
   key names one of those groups itself (G4: "Tap the hats of the first group", key 0,3,6,9,12), a tap on another group's thing was taken
   by the board as right while the page replied with the step's miss, and the board ended the step on the wrong group. The same fault as
   CBFDW10's pieces (cc10-ai.js): the board now judges each tap against the key, so a thing outside it is wrong at once and let go, and the
   step ends on the key's group. A key that is a count, or that names things that are not one group of the rule, keeps the rule. */
var onModel0 = def.onModel;
def.onModel = function (s, ctx) {
  var out = onModel0.apply(this, arguments), ex = out && out.expect;
  if (!ex || ex.gesture !== 'tap' || ex.part !== 'thing' || !ex.until || !Array.isArray((ex.until.some || [])[0] && ex.until.some[0].lit)) return out;
  var acc = ((ctx.step || {}).input || {}).accept;
  if (!Array.isArray(acc) || !acc.length || !acc.every(function (k) { return /^\d+$/.test(String(k)); })) return out;
  var want = acc.map(Number).sort(function (a, b) { return a - b; }), key = want.join(',');
  var groups = ex.until.some[0].lit.filter(function (g) { return Array.isArray(g); });
  if (!groups.some(function (g) { return g.slice().sort(function (a, b) { return a - b; }).join(',') === key; })) return out;   // the key is not one group of the rule
  var lit = { lit: [want] };
  ex.right = { some: [lit, { within: [ex.right && JSON.stringify(ex.right).indexOf('"picked"') >= 0 ? 'picked' : 'values.shaded', '$'] }] };
  ex.until = { some: [lit, { same: [JSON.stringify(ex.until).indexOf('"picked"') >= 0 ? 'picked' : 'values.shaded', '$'] }] };
  return out;
};

/* ---- the move ---- */
var act0 = def.act;
/* the Moves tab's options for a row of sets (drafts.json group_row, count_all_row; 6 Dec 2026) are the moves group and count_all, so a
   call that names them plays the same */
var SAME = { group_row: 'group', count_all_row: 'count_all' };
def.act = function (m, ctx) {
  var p = (ctx && ctx.params) || {};
  if (m && SAME[m.do]) m = Object.assign({}, m, { do: SAME[m.do] });
  switch (m.do) {
    case 'count_all': {
      // groups past Content Canvas's range, or a row of pictures it cannot draw: the AI layer counts its own figure (cc09-ai.js countAll)
      if (def.aiLayer && def.aiLayer(p)) return act0.call(this, m, ctx);
      var G = def.groupsMade(p, m.on), g = G.g, n = G.n;
      if (!(g >= 1) || !(n >= 1)) throw NotYet('the question gives no fraction and number of things');
      var per = n % g ? null : n / g;
      return [{ component: G.cid, move: 'move:unrest', part: 'thing' },
              { ai: PRE + 'countAll', when: 'after', total: n, groups: g, per: per, made: G.groups, taken: G.taken, component: G.cid }];
    }
    case 'count_groups': {   // Count · the groups, 1, 2, 3 … (CBFDW09.json needs: "the groups are numbered 1, 2, 3 …"; 5 Dec 2026)
      if (p.collections === 'a row of pictures') throw NotYet('count_groups on a row of pictures');
      return [{ component: 'model', move: 'move:unrest', part: 'thing' }, { ai: PRE + 'countGroups', when: 'after' }];
    }
  }
  var out = act0.call(this, m, ctx);
  /* the child's own take on things tapped one by one (taps: any; AI proposed, KIT.128, 15 Dec 2026; Admin, G4 Q13: "a label for each of
     the cookies in the group … 1, 2, 3, and 4 needed to be labeled on step 2"): such a step is judged by the things shaded, not as a gesture,
     so Content Canvas never fills {picked} and the count of the child's group drew on nothing, or was left out with the rest of the reply
     (CBFDW09.js, G4 Q11). After the right answer the things the child shaded are counted 1 to k where they stand (countPicked) */
  var st = (ctx && ctx.step) || {};
  if (m.do === 'take' && st.learner && st.answer === 'answer:on-model' && p.taps === 'any' && !(def.aiLayer && def.aiLayer(p))) {
    out = (out || []).filter(function (a) { return !(a && a.index === '{picked}'); });
    out.push({ ai: PRE + 'countPicked', when: 'after' });
  }
  if (m.do === 'count' && stacked(p, m.on)) (out || []).forEach(function (a) { if (a && a.move === 'move:countBadge' && a.args && a.args.side === 'auto') a.args.side = 'inside'; });
  return out;
};
/* the things stand in more than one row (a grid, or rows), so a numeral under one would sit on the next row's thing */
function stacked(p, on) {
  var q = p;
  if (p.collections === 'a row of pictures' && Array.isArray(p.pictures)) { var pic = p.pictures.filter(function (x, i) { return String(x.letter != null ? x.letter : 'ABCD'[i]) === String(on); })[0]; q = Object.assign({}, p, pic || {}); }
  if (q.arrangement === 'grid') return (+q.grid_rows || 0) > 1;
  if (q.arrangement === 'rows') return Array.isArray(q.row_lengths) && q.row_lengths.length > 1;
  return false;
}

/* ---- the board: the cc09 acts out of the spec Content Canvas sees, played around each step ---- */
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf(PRE) === 0; };
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {};
  (clean.steps || []).forEach(function (s) {
    [['do', s.do], ['afterRight', (s.afterRight || {}).do]].forEach(function (l) {
      if (!l[1]) return; var keep = [];
      l[1].forEach(function (a) { if (mine(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[a.when === 'before' && l[0] === 'do' ? 'before' : 'after'].push(a); } else keep.push(a); });
      if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; } else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
    });
    var ex = s.expect || {};
    if (mine(ex.play)) { (ai[s.id] = ai[s.id] || { before: [], after: [] }).after.push(ex.play); var cc = ((s.afterRight || {}).do || [])[0]; if (cc) ex.play = JSON.parse(JSON.stringify(cc)); else delete ex.play; }
  });
  return { spec: clean, ai: ai };
}
var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
var validate0 = B.validate, render0 = B.render;
W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
  if (!p || p.ok === false) return p;
  var play0 = p.play;
  p.play = function (id, o) {
    var a = sp.ai[id] || { before: [], after: [] };
    return run(el, a.before).then(function () { return play0.call(p, id, o); }).then(function (x) { return run(el, a.after).then(function () { return x; }); });
  };
  return p;
};
root.ContentCanvasBoard = W;
function run(el, acts) { return (acts || []).reduce(function (pr, a) { return pr.then(function () { var f = PIECES[a.ai.slice(PRE.length)]; return f ? f(el, a) : null; }); }, Promise.resolve()); }

/* ---- the piece ---- */
var C = function () { return root.ContentCanvas; };
function mid(e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r }; }
var PIECES = {
  /* the things the child shaded (aria-pressed), numbered 1 to k where they stand, top row first, left to right: Content Canvas's own
     countBadge, kept for the rest of the question (G4 Q13, 15 Dec 2026) */
  countPicked: function (el) {
    var on = [].slice.call(el.querySelectorAll('[data-cc-part="thing"][aria-pressed="true"]'));
    if (!on.length || !C()) return null;
    // once: the step's right answer and its shown answer (expect.play) both carry this act
    var svg = on[0].ownerSVGElement; if (svg && svg.getAttribute('data-cc09-picked') === on.map(function (t) { return t.getAttribute('data-i'); }).join(',')) return null;
    if (svg) svg.setAttribute('data-cc09-picked', on.map(function (t) { return t.getAttribute('data-i'); }).join(','));
    on.sort(function (x, y) { var p = mid(x), q = mid(y); return Math.abs(p.y - q.y) > 6 ? p.y - q.y : p.x - q.x; });
    return C().countBadge(on, { start: 1, side: 'inside', keep: true, pace: 'quick' });
  },
  /* the groups on the board numbered 1, 2, 3 … in turn, top row first, left to right, each number written just before its group's ring
     (Content Canvas's note, role label, which places itself by the ring's drawn box), then how many equal groups there are over the
     collection (its note, role verdict) */
  countGroups: function (el) {
    // the rings drawn round the groups: a dealt board's group rings, or a ringed board's way rings (its group rects stay hidden)
    var rings = [].slice.call(el.querySelectorAll('[data-cc-part="group"],[data-cc-part="way-ring"]')).filter(function (g) { var r = g.getBoundingClientRect(); return r.width && r.height; });
    if (rings.length < 2 || !C()) return null;
    rings.sort(function (x, y) { var p = mid(x), q = mid(y); return Math.abs(p.y - q.y) > 8 ? p.y - q.y : p.x - q.x; });
    var things = [].slice.call(el.querySelectorAll('[data-cc-part="thing"]'));
    return rings.reduce(function (pr, g, k) {
      return pr.then(function () { return C().note([g], { text: String(k + 1), role: 'label', place: 'before' }); });
    }, Promise.resolve()).then(function () {
      return things.length ? C().note(things, { text: rings.length + ' equal groups', role: 'verdict', place: 'over' }) : null;
    });
  },
  /* every group's things counted where they stand, the count running on from group to group, then the total over the collection */
  countAll: function (el, a) {
    var scope = a.component && a.component !== 'model' ? el.querySelector('[data-instance="' + a.component + '"]') || el : el;
    var things = [].slice.call(scope.querySelectorAll('[data-cc-part="thing"]')); if (!things.length || !C()) return null;
    var svg = things[0].ownerSVGElement, groups = null, start = 1;
    /* the groups the question's picture makes (groupsMade), by Content Canvas's thing numbers: the groups taken first, then the rest */
    var byI = {}; things.forEach(function (t) { byI[t.getAttribute('data-i')] = t; });
    var made = Array.isArray(a.made) ? a.made.map(function (l) { return l.map(function (i) { return byI[String(i)]; }).filter(Boolean); }) : [];
    if (made.length >= 2 && made.reduce(function (s, x) { return s + x.length; }, 0) === things.length) {
      var taken = (a.taken || []).filter(function (g) { return g < made.length; }), order = taken.concat(made.map(function (_, g) { return g; }).filter(function (g) { return taken.indexOf(g) < 0; }));
      groups = order.map(function (g) { return made[g]; });
      // the count the take gave the groups taken stays (the same numbers, 1 to 4): the count runs on from it
      var kept = [].concat.apply([], taken.map(function (g) { return made[g]; })), nums = [].slice.call(svg.querySelectorAll('.cc-count-num'));
      if (kept.length && nums.length === kept.length) { start = kept.length + 1; groups = groups.slice(taken.length); }
    }
    [].slice.call(svg.querySelectorAll((start === 1 ? '.cc-count-num,' : '') + '.cc-count-box,[data-cc-part="note"][data-role="verdict"]')).forEach(function (n) { n.remove(); });
    var rings = groups ? [] : [].slice.call(el.querySelectorAll('[data-cc-part="group"]')).map(function (g) { return { el: g, r: g.getBoundingClientRect(), things: [] }; });
    if (!groups && rings.length >= 2) {
      things.forEach(function (t) { var m = mid(t), g = rings.filter(function (q) { return m.x >= q.r.left && m.x <= q.r.right && m.y >= q.r.top && m.y <= q.r.bottom; })[0]; if (g) g.things.push(t); });
      groups = rings.filter(function (q) { return q.things.length; }).sort(function (x, y) { return Math.abs(x.r.top - y.r.top) > 8 ? x.r.top - y.r.top : x.r.left - y.r.left; }).map(function (q) { return q.things; });
    }
    if (!groups || groups.reduce(function (s, x) { return s + x.length; }, 0) !== things.length - (start - 1)) {   // no rings round the groups: the question's equal groups in order
      var per = a.per || Math.ceil(things.length / (a.groups || 1)); groups = [];
      for (var i = 0; i < things.length; i += per) groups.push(things.slice(i, i + per));
    }
    var order = function (l) { return l.slice().sort(function (x, y) { var p = mid(x), q = mid(y); return Math.abs(p.y - q.y) > 6 ? p.y - q.y : p.x - q.x; }); };
    var all = start > 1 ? made.length : groups.length;   // the groups counted, the taken ones kept included
    /* each group's last number keeps Content Canvas's count box as the count so far (6 Dec 2026: the same as the larger groups, cc09-ai.js):
       the box countBadge takes off its last unit is put back where it was. The groups taken, counted already, get theirs by a count of their
       last thing alone whose numeral gives way to the one already there (countBadge's label) */
    var keepBox = function (go) { var last = null, take = function (rs) { rs.forEach(function (r) { [].forEach.call(r.removedNodes, function (n) { if (n.classList && n.classList.contains('cc-count-box')) last = [n, r.target]; }); }); };
      var mo = typeof MutationObserver === 'function' ? new MutationObserver(take) : null; if (mo) mo.observe(svg, { childList: true, subtree: true });
      return go().then(function (x) { if (mo) { take(mo.takeRecords()); mo.disconnect(); } if (last) last[1].appendChild(last[0]); return x; }); };
    var keptGroups = start > 1 ? taken.map(function (g) { return made[g]; }) : [];
    var numOn = function (t) { var b = t.getBoundingClientRect(); return [].slice.call(svg.querySelectorAll('.cc-count-num')).filter(function (n) { var r = n.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom; })[0]; };
    var at = 1;
    return keptGroups.reduce(function (pr, l) { return pr.then(function () { var o = order(l), t = o[o.length - 1], n = numOn(t); at += l.length;
      return n ? keepBox(function () { return C().countBadge([t], { start: at - 1, side: 'inside', keep: true, pace: 'quick', label: n }); }) : null; }); }, Promise.resolve())
      .then(function () { return groups.reduce(function (pr, l) { return pr.then(function () { var s = start; start += l.length;
        return keepBox(function () { return C().countBadge(order(l), { start: s, side: 'inside', keep: true, pace: 'quick' }); }); }); }, Promise.resolve()); })
      .then(function () {
        var say = a.per ? all + ' groups of ' + a.per + ' = ' + a.total : String(a.total);
        // over the box the things are printed in, clear of its top edge (G4 Q514); else over the things
        var box = scope.querySelector('[data-cc-part="container"]');
        return C().note(box && box.ownerSVGElement === svg ? [box] : things, { text: say, role: 'verdict', place: 'over' });
      });
  }
};
root.CC09AIMoves = { pieces: Object.keys(PIECES), split: split };
})(typeof window !== 'undefined' ? window : globalThis);

/* ---- Deal · by the child: the loose things dealt into the equal groups, one tap a thing (AI proposed, KIT.128, 6 Dec 2026) ----
   CBG04P1C05M08-A02 way g3 (v11), the key action "Deal the {things} into {groups} equal groups": a step the child answers on the picture
   (accepts answer:on-model) whose play is `group`, on a collection whose equal groups are dealt (no way of ringing, no dots, no printed
   holders), is the child's deal. Each tap on a loose thing sends THAT thing to the next of the groups in turn (group j mod n: Content
   Canvas's deal order), gliding there with Content Canvas's own dealOne (its arc, --cc-deal, its tock); the groups' outlines stay away
   while things are dealt, and come in (Content Canvas's fadeIn) once the last thing lands; then "<n> equal groups" is written over the
   collection (Content Canvas's note, role verdict), until the picture next changes. The loose things wait below the groups' places
   (cc09d.room: Content Canvas deals into the band the things stand in), so a thing dealt never lands on a loose one; the thing that
   glides is the one Content Canvas deals next, set where the thing tapped stood (they change places, alike as they are drawn), so the
   deal order and the groups later steps count and take stay Content Canvas's own. A tap on a thing already dealt deals nothing: the thing stays where it
   is, and the page that plays the step gives a short reply (the record's slips.again, else one line; wx/cc-player.js), as CBFDW08's count
   by the child does. The step settles itself on the last thing dealt: no Check.
   The record's input: `type: tap_model` (AT-F06), `accept`: the number of things (15), `groups`: the number of equal groups (5, the
   fraction's bottom; checked), `slips.again`, `miss`, `cue`. The app's `group` on such a question (See it done, the Moves tab, the shown
   answer) is Content Canvas's share, its outlines after the deal, and the same words written.
   How it plays: the step's board is a gesture step on the things, done once Content Canvas has dealt every thing (values.dealt); its do opens with { ai: 'cc09d.deal' }, which takes the tap on the model's host before the board and the thing's own button
   hear it, and raises the board's act dealOne { part } on the thing, so the board itself plays it (and waits for it) before the next tap.
   The model's handle takes dealOne { part } and plays Content Canvas's dealOne (with no room laid out, the deal order, values.order, is
   set so the thing tapped is dealt next). Nothing of Content Canvas is copied or changed. */
(function (root) {
'use strict';
var CC = root.WidgetCC, def = CC && CC.widget && CC.widget('CBFDW09'), B = root.ContentCanvasBoard;
if (!def || !B || def.__cc09deal) return;
def.__cc09deal = true;
var NotYet = root.WidgetCCConvert.NotYet, PRE = 'cc09d.';
function range(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
/* a deal step: answered on the picture, its play the group alone (a take after a group is the child's take: CBFDW09's own) */
function verbOf(m) { var v = !m ? '' : m.do || String(m.verb || '').replace(/^verb:/, ''); return v === 'deal' ? 'group' : v; }   // a move as the widget plays it ({do}) or as the call writes it ({verb}); deal is group dealt
function isDeal(s) { var pl = ((s && s.play) || []).map(verbOf); return !!s && s.accepts === 'answer:on-model' && pl[0] === 'group' && pl.indexOf('take') < 0 && pl.indexOf('count') < 0; }
/* the call deals by the child: a step of it is the deal (the app's group then writes the same words) */
function dealCall(ctx) {   // the call as the widget reads it keeps no answer kind: each step's is its record's input (item.steps[i].input)
  var A = root.WidgetCCConvert.ANSWER || {}, its = (((ctx || {}).item || {}).steps) || [];
  return ((((ctx || {}).call || {}).steps) || []).some(function (s, i) { var t = ((its[i] || {}).input || {}).type;
    return isDeal(Object.assign({}, s, { accepts: s.accepts || (t ? A[t] : null) })); }); }
/* the app's group on this question is Content Canvas's deal (share) alone: its groups are dealt, not ringed, joined or printed */
function shareOnly(acts) { return acts.length > 0 && acts.every(function (a) { return a && a.interaction === 'interaction:counting.share'; }); }
function sizesOf(p) {
  var f = Array.isArray(p.fraction) ? p.fraction.map(Number) : null, n = +p.how_many;
  if (!f || !(f[1] >= 1) || !(n >= 1)) throw NotYet('deal: the question gives no fraction and number of things');
  return { n: n, g: f[1], per: Math.floor(n / f[1]) };
}
function noteOf(g) { return { ai: PRE + 'say', when: 'after', text: g + ' equal groups' }; }

var onModel0 = def.onModel;
def.onModel = function (s, ctx) {
  var p = (ctx && ctx.params) || {};
  if (!isDeal(Object.assign({}, s, { accepts: (ctx.step || {}).answer || s.accepts }))) return onModel0.apply(this, arguments);
  var app = act0.call(def, { do: 'group' }, Object.assign({}, ctx, { step: null }));
  if (!shareOnly(app)) return onModel0.apply(this, arguments);   // groups ringed, joined or printed: not dealt, the widget's own step
  if (p.collections === 'a row of pictures') throw NotYet('deal on a row of pictures');
  if (def.aiLayer && def.aiLayer(p)) throw NotYet('deal by the child past Content Canvas’s range (cc09-ai.js draws the larger groups and deals them itself)');
  var z = sizesOf(p), full = z.g * z.per, inp = (ctx.step || {}).input || {};
  if (inp.groups != null && +inp.groups !== z.g) throw NotYet('deal: the step says ' + inp.groups + ' groups, the fraction ' + z.g);
  if (typeof inp.accept === 'number' && inp.accept !== full) throw NotYet('deal: the step’s accept is ' + inp.accept + ', the things dealt ' + full);
  return { do: [{ ai: PRE + 'deal', when: 'before', n: full, groups: z.g }],
    expect: { gesture: 'tap', component: 'model', part: 'thing', index: undefined, targets: undefined, interaction: undefined, right: undefined,
      until: { '==': ['values.dealt', { lit: true }] }, respond: [], play: app[0] },
    play: false, afterRight: [noteOf(z.g)], afterWrong: [] };
};
/* every step and card of a call with a deal opens with room made for it (cc09d.room): the loose things stand below the places of the
   groups, so a thing dealt never lands on a loose one (Content Canvas deals into the band the things stand in) */
var before0 = def.before;
def.before = function (ctx) {
  var o = before0 ? before0.apply(this, arguments) || [] : [], p = (ctx && ctx.params) || {};
  if (!dealCall(ctx) || p.collections === 'a row of pictures' || (p.container && p.container !== 'none') || p.printed_label || (def.aiLayer && def.aiLayer(p))) return o;
  return [{ ai: PRE + 'room', when: 'before' }].concat(o);
};
var act0 = def.act;
def.act = function (m, ctx) {
  switch (m.do) {   // Group · dealt by the child (the Moves tab's option, an act preset's): the group move, its step the child's deal
    case 'deal': m = Object.assign({}, m, { do: 'group' }); break;
  }
  var out = act0.call(this, m, ctx);
  if (m.do !== 'group' || (ctx && ctx.step && ctx.step.learner) || !dealCall(ctx) || !shareOnly(out || [])) return out;
  return out.concat([noteOf(sizesOf((ctx && ctx.params) || {}).g)]);
};

/* ---- the board: the cc09d acts out of the spec Content Canvas sees (a step's do: before its step, or after it when `when` is after;
   its afterRight: after it); the model's handle takes dealOne on the thing tapped ---- */
var mine = function (a) { return a && typeof a === 'object' && typeof a.ai === 'string' && a.ai.indexOf(PRE) === 0; };
function split(spec) {
  var clean = JSON.parse(JSON.stringify(spec || {})), ai = {};
  (clean.steps || []).forEach(function (s) {
    [['do', s.do], ['afterRight', (s.afterRight || {}).do]].forEach(function (l) {
      if (!l[1]) return; var keep = [];
      l[1].forEach(function (a) { if (mine(a)) { var k = ai[s.id] = ai[s.id] || { before: [], after: [] }; k[l[0] === 'do' && a.when !== 'after' ? 'before' : 'after'].push(a); } else keep.push(a); });
      if (l[0] === 'do') { if (keep.length) s.do = keep; else delete s.do; } else { if (keep.length) s.afterRight.do = keep; else delete s.afterRight.do; }
    });
  });
  return { spec: clean, ai: ai };
}
var W = {}; Object.keys(B).forEach(function (k) { W[k] = B[k]; });
var validate0 = B.validate, render0 = B.render;
W.validate = function (spec, cat) { return validate0.call(B, split(spec).spec, cat); };
W.render = function (el, spec, cat, opts) {
  var sp = split(spec), p = render0.call(B, el, sp.spec, cat, opts);
  if (!p || p.ok === false) return p;
  var all = [].concat.apply([], Object.keys(sp.ai).map(function (k) { return sp.ai[k].before.concat(sp.ai[k].after); }));
  if (((spec || {}).source || {}).widget === 'CBFDW09' || all.length) dealHandle(p);
  if (all.some(function (x) { return x.ai === PRE + 'room'; })) room(p);
  var play0 = p.play;
  p.play = function (id, o) {
    var a = sp.ai[id] || { before: [], after: [] };
    a.before.forEach(function (x) { if (x.ai === PRE + 'deal') listen(p, x); });
    return play0.call(p, id, o).then(function (r) { unlisten(p);
      return a.after.reduce(function (pr, x) { return pr.then(function () { if (x.ai === PRE + 'say') return say(p, x); }); }, Promise.resolve()).then(function () { return r; });
    }, function (e) { unlisten(p); throw e; });
  };
  return p;
};
root.ContentCanvasBoard = W;
/* "<n> equal groups" written over the collection once the deal is done (Content Canvas's note, role verdict); it stays while the next
   step asks, and leaves as the picture next changes (the next act on the collection: the take's light, a tap's shade), so the take's own
   words (1/5, 3 of 15) are written where it stood */
function say(p, a) {
  var host = hostOf(p), C = root.ContentCanvas; if (!host || !C || !C.note) return null;
  var things = [].slice.call(host.querySelectorAll('[data-cc-part="thing"]')); if (!things.length) return null;
  var was = [].slice.call(host.querySelectorAll('[data-cc-part="note"]'));
  return Promise.resolve(C.note(things, { text: a.text, role: 'verdict', place: 'over' })).then(function () {
    [].slice.call(host.querySelectorAll('[data-cc-part="note"]')).forEach(function (n) { if (was.indexOf(n) < 0) n.setAttribute('data-cc09-say', ''); }); host.__cc09said = true; });
}
function unsay(p) { var host = hostOf(p); if (!host || !host.__cc09said) return; host.__cc09said = false; [].slice.call(host.querySelectorAll('[data-cc09-say]')).forEach(function (n) { n.remove(); }); }

var CSS = '[data-cc09-dealing] [data-cc-part="group"]{visibility:hidden}';
function style() { if (document.getElementById('cc09-deal-css')) return; var s = document.createElement('style'); s.id = 'cc09-deal-css'; s.textContent = CSS; document.head.appendChild(s); }
function hostOf(p) { return ((p.handles || {}).__host || {}).model || null; }
/* dealOne { part }: that thing is the next Content Canvas deals (its deal order, values.order), then Content Canvas's dealOne plays; the
   groups' outlines wait unseen until the last thing lands, then fade in */
function dealHandle(p) {
  var h = (p.handles || {}).model; if (!h || typeof h.interact !== 'function' || h.__cc09deal) return;
  var i0 = h.interact; h.__cc09deal = true;
  h.interact = function (name, args) {
    unsay(p);   // the deal's words leave as the picture next changes
    if (name !== 'dealOne' || !args || args.part == null) return i0.apply(h, arguments);
    var host = hostOf(p), D = host && host.__cc09deal, c = h.getConfig(), v = c.values || {};
    var full = (+v.groups) * (+v.perGroup), n = full + (+v.left || 0), hd = +v.handed || 0, t = +args.part;
    var order = Array.isArray(v.order) && v.order.length === n ? v.order.slice() : range(n), at = order.indexOf(t);
    if (v.dealt || at < hd) { if (D) D.busy = false; return Promise.resolve(); }   // dealt already: nothing moves
    if (at !== hd) {
      /* the thing Content Canvas deals next stands where the thing tapped stands (the two change places, alike as they are drawn), so the
         deal order, the groups it makes and what later steps count and take stay Content Canvas's own; with no room laid out, the
         thing tapped is made the next in the deal order instead */
      var Rm = host && host.__cc09room, nx = order[hd];
      if (Rm && Rm.pos && Rm.pos[t] && Rm.pos[nx]) { var tmp = Rm.pos[t]; Rm.pos[t] = Rm.pos[nx]; Rm.pos[nx] = tmp; if (Rm.apply) Rm.apply(true); }
      else { order.splice(at, 1); order.splice(hd, 0, t); h.update({ values: { order: order } }); }
    }
    if (host) { style(); host.setAttribute('data-cc09-dealing', ''); }
    return Promise.resolve(i0.call(h, 'dealOne', {})).then(function (r) {
      if (!(h.getConfig().values || {}).dealt || !host) return r;
      var rings = [].slice.call(host.querySelectorAll('[data-cc-part="group"]'));
      host.removeAttribute('data-cc09-dealing');
      var C = root.ContentCanvas; return Promise.resolve(C && rings.length ? C.fadeIn(rings) : null).then(function () { return r; });
    }).then(function (r) { if (D) D.busy = false; if (host) host.dispatchEvent(new CustomEvent('cc09:landed', { bubbles: true })); return r; }, function (e) { if (D) D.busy = false; throw e; });
  };
}
/* the child's taps on the things while the deal step waits: a loose thing raises the board's act dealOne { part } (the board plays it and
   waits for it); a thing already dealt raises cc09:deal { again } for the page's reply. The tap is the deal's alone: the thing's own button
   (a shade) never hears it */
function listen(p, a) {
  unlisten(p);
  var host = hostOf(p); if (!host) return;
  var D = host.__cc09deal = { count: 0, n: +a.n || 0, busy: false, skip: null }, h = (p.handles || {}).model;
  /* a thing is dealt when Content Canvas has dealt it: its place in the deal order is before values.handed (or all are dealt) */
  var dealt = function (i) { var v = h ? h.getConfig().values || {} : {}, n = (+v.groups) * (+v.perGroup) + (+v.left || 0);
    if (v.dealt) return true; var o = Array.isArray(v.order) && v.order.length === n ? v.order : range(n), k = o.indexOf(i); return k >= 0 && k < (+v.handed || 0); };
  var tell = function (t, again) { t.dispatchEvent(new CustomEvent('cc09:deal', { bubbles: true, detail: { part: +t.getAttribute('data-i'), again: again, dealt: D.count, of: D.n } })); };
  var hit = function (e) {
    if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    var t = e.target && e.target.closest && e.target.closest('[data-cc-part="thing"]');
    if (!t || !host.contains(t) || !t.hasAttribute('data-cc-tap')) return;   // only a thing the board waits on
    e.stopPropagation();
    if (e.type === 'click' && D.skip === t) { D.skip = null; return; }   // the board's own click after a key on the thing
    if (e.type === 'keydown') D.skip = t;
    var i = +t.getAttribute('data-i');
    if (D.busy) return;   // a thing still gliding: the next tap waits for it
    if (dealt(i)) { tell(t, true); return; }
    D.count++; D.busy = true;
    t.dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { interaction: 'dealOne', args: { part: i } } }));
    tell(t, false);
  };
  host.addEventListener('click', hit, true); host.addEventListener('keydown', hit, true);
  D.off = function () { host.removeEventListener('click', hit, true); host.removeEventListener('keydown', hit, true); };
}
/* the room for the deal: Content Canvas puts each place of the deal in the band the things stand in. The loose things (those not yet
   dealt, by its deal order and values.handed) wait below the groups' places: loose things in as few rows as the width takes, printed
   rows as printed, lower; the figure is made that much taller, with a line's room above the groups for the words written over them (its viewBox, from the first frame and through every redraw, so the picture keeps its size throughout); a
   thing dealt glides from where it stands to its place (Content Canvas's arc, from its drawn place). Each redraw is followed at once
   (a MutationObserver, before the frame is painted) */
function room(p) {
  var host = hostOf(p), h = (p.handles || {}).model; if (!host || !h || host.__cc09room) return;
  var R = host.__cc09room = { pos: null, vb: null, busy: false };
  var xy = function (e) { var m = /translate\(\s*([-\d.]+)[\s,]+([-\d.]+)/.exec(e.getAttribute('transform') || ''); return m ? [+m[1], +m[2]] : null; };
  var apply = R.apply = function (again) {
    if (R.busy) return; R.busy = true;
    try {
      var svg = host.querySelector('svg'), v = h.getConfig().values || {}; if (!svg || v.arrange !== 'columns') return;
      var n = (+v.groups) * (+v.perGroup) + (+v.left || 0), order = Array.isArray(v.order) && v.order.length === n ? v.order : range(n);
      var out = v.dealt ? [] : order.slice(Math.min(+v.handed || 0, (+v.groups) * (+v.perGroup)));
      var things = [].slice.call(host.querySelectorAll('[data-cc-part="thing"]'));
      var rings = [].slice.call(host.querySelectorAll('[data-cc-part="group"]'));
      var vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      if (R.pos == null) {   // once, from the first drawing: where each loose thing waits, below the groups' places
        if (!rings.length || vb.length !== 4) return;
        var bot = Math.max.apply(0, rings.map(function (r) { return +r.getAttribute('y') + +r.getAttribute('height'); }));
        var at = {}; things.forEach(function (t) { var q = xy(t); if (q) at[t.getAttribute('data-i')] = q; });
        var ys = Object.keys(at).map(function (k) { return at[k][1]; }); if (!ys.length) return;
        var half = Math.max.apply(0, things.map(function (t) { try { return t.getBBox().height / 2; } catch (e) { return 22; } }).concat([12]));
        var wide = Math.max.apply(0, things.map(function (t) { try { return t.getBBox().width; } catch (e) { return 44; } }).concat([24]));
        R.pos = {};
        if (v.start === 'scatter') {   // loose things: in as few rows as the width takes (a thing and a gap each), a little out of line
          var K = Math.max(1, Math.min(n, Math.floor((vb[2] - 24) / (wide + 10)))), rowsN = Math.ceil(n / K), per = Math.ceil(n / rowsN), pitch = Math.min(84, (vb[2] - 24) / per), seed = 5;
          var jig = function () { seed = (seed * 16807) % 2147483647; return (seed / 2147483647 - 0.5) * 8; };
          for (var i = 0; i < n; i++) { var r = Math.floor(i / per), inRow = Math.min(per, n - r * per), x0 = vb[0] + vb[2] / 2 - (inRow - 1) * pitch / 2;
            R.pos[i] = [x0 + (i % per) * pitch + jig(), bot + 18 + half + r * (2 * half + 14) + jig()]; }
        } else {   // printed rows: as printed, lower by the groups' band
          var dy = Math.max(0, bot + 18 + half - Math.min.apply(0, ys));
          Object.keys(at).forEach(function (k) { R.pos[k] = [at[k][0], at[k][1] + dy]; });
        }
        var low = Math.max.apply(0, Object.keys(R.pos).map(function (k) { return R.pos[k][1]; }));
        /* room above the groups too, as much as a line of words takes: a note Content Canvas writes over the groups (3 of 15) stands
           there, not under them over the fraction written below */
        var lift = 34; R.vb = [vb[0], vb[1] - lift, vb[2], Math.max(vb[3], low + half + 14 - vb[1]) + lift];
      }
      if (R.vb && svg.getAttribute('viewBox') !== R.vb.join(' ')) svg.setAttribute('viewBox', R.vb.join(' '));
      things.forEach(function (t) { var i = +t.getAttribute('data-i'), q = R.pos[i];
        if (out.indexOf(i) < 0 || (t.hasAttribute('data-cc09-room') && !again) || !q) return;
        t.setAttribute('transform', 'translate(' + q[0].toFixed(2) + ' ' + q[1].toFixed(2) + ')'); t.setAttribute('data-cc09-room', ''); });
    } finally { R.busy = false; }
  };
  apply();
  var mo = new MutationObserver(function () { apply(); });
  mo.observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox'] });
  var destroy0 = p.destroy; p.destroy = function () { try { mo.disconnect(); } catch (e) { } return destroy0 ? destroy0.apply(p, arguments) : undefined; };
}
function unlisten(p) { var host = hostOf(p), D = host && host.__cc09deal; if (D && D.off) { D.off(); D.off = null; } }
root.CC09AIDeal = { isDeal: isDeal, split: split };
})(typeof window !== 'undefined' ? window : globalThis);
