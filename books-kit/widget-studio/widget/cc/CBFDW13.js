/* CBFDW13 · Pieces along a number line (G5 M07, objective 852): unit pieces stepped from 0 along a line of wholes.
   Content Canvas's unit-walk · line (block B4).
     piece    the bottom number of the piece (4: each is 1/4)
     wholes   how far the line runs (1 to 5)
     look     plain, paratha or ant: what each piece is in the story
     unit     the measure written at the wholes (cm), when there is one
   Moves: lay on n lays n pieces from 0; judge on w marks the whole the pieces reach. A step answered on the picture taps where the n-th
   piece ends: the n-th mark after 0 on the line. */
(function (root) {
'use strict';
var CC = root.WidgetCC, B = CC.blocks, NotYet = B.NotYet;
function den(p) { var d = +(Array.isArray(p.piece) ? p.piece[1] : p.piece); if (!(d >= 2)) throw NotYet('the question gives no piece'); return d; }
var F = {
  /* how many pieces a step lays: its own lay, else the first one after it */
  laid: function (s) { var l = (s.play || []).filter(function (x) { return x.do === 'lay'; })[0]; return l ? +l.on || 1 : null; }
};
B.register('CBFDW13', {
  name: 'Pieces along a number line', proves: 'n pieces of 1/d laid from 0 end at n/d, which is a whole number each time d pieces are laid.',
  uses: ['variant:unit-walk.line'], verbs: {}, fns: F,
  need: function (p) { return { idea: 'idea:lay-unit-on-line', numbers: { unitDen: den(p), copies: 0, max: +p.wholes || 2 } }; },
  layout: function () { return 'layout:S03'; },
  compose: function (p) { var r = this.routed(p);
    return [{ id: 'model', slot: 'model', component: r.offer, values: Object.assign({}, r.values, { unitDen: den(p), copies: +p.laid || 0, max: +p.wholes || 2, look: p.look || 'plain', unit: p.unit || '' }) }]; },
  moves: [
    { k: 'open', l: 'Show the line, cut into the pieces', t: 'the line', n: 'nothing', lv: 'the line from 0, each whole cut into the pieces' },
    { k: 'lay', l: 'Lay pieces from 0', t: 'the line', n: 'how many', lv: 'that many pieces end to end from 0' },
    { k: 'judge', l: 'Mark the whole the pieces reach', t: 'a whole on the line', n: 'the pieces laid', lv: 'the whole number marked' }
  ],
  play: function (m, p) {
    if (m.do === 'lay') return [B.show('model', { copies: +m.on || 1 }, 'piece')];
    if (m.do === 'judge') return [B.show('model', { reached: +m.on }, ['reached', 'reached-label'])];
    throw NotYet('move ' + m.do);
  },
  onModel: function (s) { var n = F.laid(s); return n == null ? null : B.tapOne('model', 'tick', n); }
});
})(typeof window !== 'undefined' ? window : globalThis);
