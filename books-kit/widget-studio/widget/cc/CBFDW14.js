/* CBFDW14 · Compare through 1 or 1/2 (G5 M09, objective 866): two fractions compared by setting each against one whole, or half of one,
   written in its own pieces (7/8 against 8/8; 3/9 against 4½/9). Content Canvas's reference-compare · pair (block B3).
     left, right   the two fractions
     reference     one or half
   Moves: whole on 'left' or 'right' brings in the reference written in that fraction's pieces; compare on 'left' or 'right' writes the sign
   between them; count writes how many wholes each makes (both past 1); join puts the two references together as one, and says the whole
   comparison in one line. */
(function (root) {
'use strict';
var CC = root.WidgetCC, B = CC.blocks, NotYet = B.NotYet, SAY = { lt: '<', gt: '>', eq: '=' };
function sign(a, b) { return a < b ? 'lt' : a > b ? 'gt' : 'eq'; }
var F = {
  half: function (p) { return p.reference === 'half'; },
  /* the reference in a fraction's own pieces: 8/8 for eighths, or half of them (4½/9) */
  ref: function (p, f) { return F.half(p) ? [f[1] / 2, f[1]] : [f[1], f[1]]; },
  /* the signs as the block reads them, left to right: fraction · reference on the left, reference · fraction on the right */
  left: function (p) { var f = B.pair(p.left, 'left'); return sign(f[0], F.ref(p, f)[0]); },
  right: function (p) { var f = B.pair(p.right, 'right'); return sign(F.ref(p, f)[0], f[0]); },
  says: function (p) { var a = B.frac(p.left), b = B.frac(p.right), l = F.left(p), r = F.right(p), ref = F.half(p) ? '1/2' : '1', all = sign(p.left[0] * p.right[1], p.right[0] * p.left[1]);
    /* the two signs chain only when they point one way; both past 1 is settled by the wholes, so it is said plainly */
    return l === r || l === 'eq' || r === 'eq' ? a + ' ' + SAY[l] + ' ' + ref + ' ' + SAY[r] + ' ' + b : a + ' ' + SAY[all] + ' ' + b; }
};
B.register('CBFDW14', {
  name: 'Compare through 1 or 1/2', proves: 'Of two fractions, the one past the mark (1, or 1/2) is the greater.',
  uses: ['variant:reference-compare.pair'], verbs: {}, fns: F,
  need: function (p) { return { idea: 'idea:compare-through-reference', numbers: { left: p.left, right: p.right, reference: F.half(p) ? 'half' : 'one' } }; },
  compose: function (p) { var r = this.routed(p);
    return [{ id: 'model', slot: 'model', component: r.offer, values: Object.assign({}, r.values, { left: B.pair(p.left, 'left'), right: B.pair(p.right, 'right'), reference: F.half(p) ? 'half' : 'one' }) }]; },
  moves: [
    { k: 'open', l: 'Show the two fractions', t: 'the two fractions', n: 'nothing', lv: 'the two fractions, the places between them empty' },
    { k: 'whole', l: 'Write the whole (or half) in a fraction’s own pieces', t: 'one side', n: 'the fraction', lv: 'the reference beside it, the other side dimmed' },
    { k: 'compare', l: 'Write the sign', t: 'one side', n: 'its reference', lv: 'less, equal or more' },
    { k: 'count', l: 'Say how many wholes each makes', t: 'the line under them', n: 'fractions that make whole numbers', lv: 'the wholes in words' },
    { k: 'join', l: 'Join the two references', t: 'the middle', n: 'both references and signs', lv: 'the two as one, and the comparison in one line' }
  ],
  play: function (m, p) {
    var side = m.on === 'right' ? 'right' : 'left', f = p[side];
    if (m.do === 'whole') { var v = { focus: side }; v[side + 'Slot'] = F.ref(p, f); return [B.show('model', v, 'ref-' + side)]; }
    if (m.do === 'compare') { var w = {}; w[side + 'Sign'] = F[side](p); return [B.show('model', w, (side === 'left' ? 'orange' : 'teal') + '-sign')]; }
    if (m.do === 'count') { var c = [p.left, p.right].map(function (x) { var n = x[0] / x[1]; if (!Number.isInteger(n)) throw NotYet(B.frac(x) + ' is not a number of wholes'); return B.frac(x) + ' is ' + n + (n === 1 ? ' whole' : ' wholes'); });
      return [B.show('model', { focus: 'none', caption: c.join(', ') }, 'caption')]; }
    if (m.do === 'join') return [B.show('model', { focus: 'none', merged: true, caption: F.says(p) }, ['merge', 'caption'])];
    throw NotYet('move ' + m.do);
  }
});
})(typeof window !== 'undefined' ? window : globalThis);
