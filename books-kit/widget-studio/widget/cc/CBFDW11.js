/* CBFDW11 · Multiplier pair (G5 M03, objective 802): two names of one amount, and the number that multiplies both the top and the bottom.
   Content Canvas's multiplier-pair · pair (block B1). What the question does not print stands as "?" until the step that finds it.
     pair     { from: [2, 5], to: [4, 10], find: 'top' | 'bottom' | 'both' }   `find`: the number of `to` the child works out
     second   a second pair under the same rule, drawn beside the first (two chains that meet at one bottom number)
     against  a printed fraction the found name is held against, in words ([6, 9]: "3/9 is not 6/9")
   Moves: times on 'bottom' or 'top' writes the multiplier on that arrow and the number it makes; `on` may name the second pair
   ('second top'), or 'both bottoms'. judge shows the pair as equal, and says how it stands to `against` or to the second pair. */
(function (root) {
'use strict';
var CC = root.WidgetCC, B = CC.blocks, NotYet = B.NotYet;
var F = {
  pairs: function (p) { return [p.pair].concat(p.second ? [p.second] : []).map(function (x) {
    if (!x) throw NotYet('the question gives no pair'); var a = B.pair(x.from, 'pair.from'), b = B.pair(x.to, 'pair.to'), m = b[1] / a[1];
    if (!Number.isInteger(m) || a[0] * m !== b[0]) throw NotYet('no one whole number takes ' + B.frac(a) + ' to ' + B.frac(b));
    return { from: a, to: b, m: m, find: x.find || 'top' }; }); },
  opening: function (x) { return { leftNum: x.from[0], leftDen: x.from[1], rightNum: x.find === 'bottom' ? x.to[0] : -1, rightDen: x.find === 'top' ? x.to[1] : -1, topMult: -1, botMult: -1, verdict: 'none' }; }
};
B.register('CBFDW11', {
  name: 'Multiplier pair', proves: 'The same number multiplies the top and the bottom, and the fraction stays the same amount.',
  uses: ['variant:multiplier-pair.pair'], model: undefined, verb: undefined,
  verbs: { times: 'times' }, fns: F,
  need: function (p) { var x = F.pairs(p)[0], o = F.opening(x); return { idea: 'idea:find-multiplier', numbers: { leftNum: o.leftNum, leftDen: o.leftDen, rightNum: o.rightNum, rightDen: o.rightDen, topMult: -1, botMult: -1 } }; },
  layout: function (p) { return p.second ? 'layout:S02' : 'layout:S01'; },
  compose: function (p) { var r = this.routed(p), two = !!p.second;
    return F.pairs(p).map(function (x, i) { return { id: i ? 'second' : 'model', slot: two ? 'model-' + (i + 1) : 'model', component: r.offer, values: Object.assign({}, r.values, F.opening(x)) }; }); },
  moves: [
    { k: 'open', l: 'Show the pair as the question prints it', t: 'the pair', n: 'nothing', lv: 'the printed numbers, ? for the rest' },
    { k: 'times', l: 'Write the multiplier on an arrow, and the number it makes', t: 'the top or the bottom', n: 'a pair with that number not found yet', lv: 'the multiplier on the arrow and the new number' },
    { k: 'judge', l: 'Say the two are one amount, or not', t: 'the pair', n: 'both multipliers written', lv: 'the pair equal; the words say how it stands to the other fraction' }
  ],
  play: function (m, p) {
    var P = F.pairs(p), on = String(m.on || 'bottom'), id = function (i) { return i ? 'second' : 'model'; };
    if (m.do === 'times') {
      var which = /^both/.test(on) ? P.map(function (_, i) { return i; }) : [/^second/.test(on) ? 1 : 0], top = /top/.test(on);
      if (which.some(function (i) { return !P[i]; })) throw NotYet('the question gives no second pair');
      return which.map(function (i) { var x = P[i];
        return B.show(id(i), top ? { topMult: x.m, rightNum: x.to[0] } : { botMult: x.m, rightDen: x.to[1] }, top ? ['mult', 'numerator'] : ['mult', 'denominator']); });
    }
    if (m.do === 'judge') {
      var out = P.map(function (x, i) { return B.show(id(i), { verdict: 'equal' }, 'sign'); }), a = P[0], t = p.against || (P[1] && P[1].to);
      var line = B.frac(a.from) + ' = ' + B.frac(a.to);
      if (t) line = P[1] ? B.frac(a.to) + (t[0] === a.to[0] ? ' and ' : ' is not ') + B.frac(t) + (t[0] === a.to[0] ? ' are the same' : '') : line + (t[0] === a.to[0] && t[1] === a.to[1] ? '' : ', not ' + B.frac(t));
      return out.concat([B.say(line)]);
    }
    throw NotYet('move ' + m.do);
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
