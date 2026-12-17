/* CBFDW12 · One whole from pieces (G5 M01, objective 801): unit pieces of more than one size laid end to end until they fill one whole.
   Content Canvas's fill-whole · drop (block B2), with its own tray (tray: true, Content Canvas d960f07e): one piece of each size the
   child may use under the whole, and a take-back button that takes the last piece back. The tray stands in every form.
     sizes    the sizes the steps use, as bottom numbers, biggest piece first ([6, 12])
     stages   the pieces lying in the whole after each step of the filling, as bottom numbers: [[6,6,6,6,6,6], [6,6,6,6,6], [6,6,6,6,6,12,12]]
     allow    the sizes On your own's tray offers (optional; the sizes when not given): [2, 3, 4, 6, 12] where the child chooses
     use      the sizes every filling On your own takes must use (optional): [6, 12] for "use both sizes"
     count    how many pieces the whole must hold (optional): 7 for "exactly seven pieces"
     mixed    true where the filling must use two or more sizes (optional)
   Moves: lay on k shows stage k of the filling (1 the first); judge shows how the pieces stand to the whole (short, one whole, too far), which
   the picture keeps back until then. A step answered on the picture is free filling: the tray opens on the step's stage before, and the child
   lays pieces of any size the tray offers and takes the last one back, until the pieces reach the step's stage of the filling exactly (one
   whole, or less on a step that fills only part of it) with every size that stage uses (and its count, on a swap). On your own is free
   filling from the empty whole, judged by the question's own rule (use, count, mixed). Any filling that ends there is right, in any order:
   short keeps the step waiting, past the end or a size missing is wrong and the last piece comes back out. */
(function (root) {
'use strict';
var CC = root.WidgetCC, B = CC.blocks, NotYet = B.NotYet;
var round = function (x) { return Math.round(x * 1e9) / 1e9; };   // as Content Canvas's {wholes} rounds
var W = { wholes: 'values.pieces' }, N = { len: 'values.pieces' };
var F = {
  stages: function (p) { if (!Array.isArray(p.stages) || !p.stages.length) throw NotYet('the question gives no filling (stages)'); return p.stages.map(function (s) { return s.map(Number); }); },
  sizes: function (p) { return (p.sizes || []).map(Number); },
  allow: function (p) { var a = (p.allow || p.sizes || []).map(Number); if (!a.length || a.length > 6) throw NotYet('the tray holds 1 to 6 sizes (allow)'); return a; },
  wholes: function (s) { return round(s.reduce(function (t, d) { return t + 1 / d; }, 0)); },
  distinct: function (s) { return s.filter(function (d, i) { return s.indexOf(d) === i; }); },
  /* the filling a step asks for: its stage before (from), the stage it reaches (to), the sizes the tray offers, and what the end must hold */
  fill: function (p, s, own) {
    var S = F.stages(p);
    if (own) { var last = S[S.length - 1], use = (p.use || []).map(Number);
      return { from: [], to: last, upTo: 1, allow: F.allow(p), use: use, count: p.count != null ? +p.count : null, mixed: !!p.mixed }; }
    var lay = (s.play || []).filter(function (x) { return x.do === 'lay'; })[0]; if (!lay) return null;
    var k = +lay.on || 1, to = S[k - 1], from = S[k - 2] || []; if (!to) throw NotYet('the question gives no stage ' + lay.on + ' of the filling');
    var upTo = F.wholes(to), swap = F.wholes(from) === upTo;   // a swap keeps the whole as full as it was: what it reaches is its count
    var count = upTo === 1 && p.count != null ? +p.count : swap ? to.length : null;
    return { from: from, to: to, upTo: upTo, allow: F.sizes(p), use: F.distinct(to), count: count, mixed: false };
  },
  /* the rule a filling is judged by: right while it does not pass the end (nor holds too many), and at the end only with every size it must use */
  rule: function (f) {
    var atEnd = f.use.map(function (d) { return { includes: ['values.pieces', d] }; });
    if (f.count != null) atEnd.push({ '==': [N, f.count] });
    if (f.mixed) atEnd.push({ some: ['values.pieces', { '!=': ['$', 'values.pieces.0'] }] });
    var right = [{ '<=': [W, f.upTo] }]; if (f.count != null) right.push({ '<=': [N, f.count] });
    right.push({ 'if': [{ '==': [W, f.upTo] }, { all: atEnd }, true] });
    return { right: { all: right }, until: { all: [{ '==': [W, f.upTo] }].concat(atEnd) } };
  }
};
B.register('CBFDW12', {
  name: 'One whole from pieces', proves: 'Pieces of different sizes make one whole exactly when they leave no gap and do not pass the end.',
  uses: ['variant:fill-whole.drop'], verbs: {}, fns: F,
  need: function (p) { return { idea: 'idea:make-one-whole', numbers: { pieces: [], allow: F.sizes(p), need: -1 } }; },
  layout: function () { return 'layout:S01'; }, noResult: true,
  compose: function (p) { var r = this.routed(p);
    return [{ id: 'model', slot: 'model', component: r.offer, values: Object.assign({}, r.values, { pieces: [], allow: F.sizes(p), label: true, tray: true }), hiddenParts: [{ part: 'verdict' }] }]; },
  moves: [
    { k: 'open', l: 'Show the empty whole', t: 'the whole', n: 'nothing', lv: 'the whole empty' },
    { k: 'lay', l: 'Lay pieces in the whole, or take one back', t: 'the whole', n: 'a stage of the filling', lv: 'the pieces of that stage, end to end from the left' },
    { k: 'judge', l: 'Show whether the pieces make one whole', t: 'the end of the whole', n: 'pieces laid', lv: 'not full yet, one whole or too far' }
  ],
  play: function (m, p) {
    if (m.do === 'lay') { var k = +m.on || 1, S = F.stages(p), now = S[k - 1]; if (!now) throw NotYet('the question gives no stage ' + m.on + ' of the filling');
      var was = S[k - 2] || [], same = 0; while (same < now.length && same < was.length && now[same] === was[same]) same++;
      var fresh = []; for (var i = same; i < now.length; i++) fresh.push(i);
      /* the pieces that stay never move: only the new ones come in; when one is taken back, the gap it leaves does */
      var a = fresh.length ? B.show('model', { pieces: now }, 'piece') : B.show('model', { pieces: now }, 'gap'); if (fresh.length) a.index = fresh; return [a]; }
    if (m.do === 'judge') return [{ component: 'model', move: 'move:fadeIn', part: 'verdict' }];
    throw NotYet('move ' + m.do);
  },
  /* free filling: the step opens on its stage before, the drawing's own verdict (not full yet, one whole, too far) is what the child is
     told after each tap (respond: [], so no tray piece is ticked or crossed), a wrong tap's piece comes back out, and the child's own
     filling stays in the whole as the step ends. The tray is drawn from the start in every form (the whole stands higher with it, so
     opening it later would move the whole); it takes taps only in a step that waits on them */
  onModel: function (s, ctx) {
    var p = ctx.params, own = !!(ctx.item && ctx.item.on_your_own), f = F.fill(p, s, own); if (!f) return null;
    var R = F.rule(f), miss = ((ctx.step || {}).input || {}).miss;
    var same = f.allow.join() === F.sizes(p).join();   // the tray the whole was drawn with (compose): a step that offers other sizes brings them in
    return { play: false,
      do: [B.show('model', same ? { pieces: f.from } : { pieces: f.from, allow: f.allow }, same ? 'verdict' : ['choice', 'take-back', 'verdict'])],
      afterRight: [{ component: 'model', move: 'move:fadeIn', part: 'verdict' }],   // the verdict the child reached ("one whole") settles the board before the next question
      afterWrong: [{ component: 'model', interaction: 'interaction:fill-whole.take', args: { i: -1 } }], afterWrongLine: miss || null,
      expect: { component: 'model', gesture: 'tap', part: ['choice', 'take-back'], respond: [], right: R.right, until: R.until, play: undefined,
        demonstrate: { do: [{ component: 'model', update: { pieces: f.to } }] } } };
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
