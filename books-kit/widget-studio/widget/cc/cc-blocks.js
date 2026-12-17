/* What CBFDW11 to CBFDW14 share (14 Dec 2026, the G5 fractions build; AI proposed, for Design to keep or change). Each of the four
   draws one Content Canvas block that holds a whole picture in its values (multiplier pair, one whole from pieces, pieces along a line,
   compare through a reference) and has no interaction of its own. A move is therefore an update of the block's values together with
   move:fadeIn on the parts that update adds, which Content Canvas and WidgetCC.smooth take as no jump. Nothing is drawn here.

   WidgetCC.blocks.show(component, values, part, args) -> the act: the values set, the parts named brought in
   WidgetCC.blocks.say(text)                            -> the line under the picture
   WidgetCC.blocks.register(id, def)                    -> WidgetCC.register, with what the four do alike filled in */
(function (root) {
'use strict';
var CC = root.WidgetCC, NotYet = root.WidgetCCConvert.NotYet;
function flat(inp) { var o = {}; Object.keys(inp || {}).forEach(function (g) { Object.assign(o, inp[g] || {}); }); return o; }
var api = {
  NotYet: NotYet,
  show: function (component, values, part, args) { var a = { component: component, update: values, move: 'move:fadeIn', part: part }; if (args) a.args = args; return a; },
  say: function (text) { return { slot: 'label', text: String(text) }; },
  frac: function (f) { return f[0] + '/' + f[1]; },
  pair: function (f, name) { if (!Array.isArray(f) || f.length !== 2 || !(+f[1] > 0)) throw NotYet(name + ' is a fraction, [top, bottom]'); return [+f[0], +f[1]]; },
  /* a tap on one part of the block: right on the place given; the part is judged where it is tapped, and the second miss is shown on it */
  tapOne: function (component, part, index) {
    var judge = { component: component, move: 'move:judge', part: part, index: '{index}', args: { state: '{verdict}', at: 'beside' } };
    return { do: [], afterWrong: [], expect: { component: component, gesture: 'tap', part: part, effect: 'none', picks: 'one', right: { '==': ['index', index] }, respond: [judge],
      play: { component: component, move: 'move:judge', part: part, index: index, args: { state: 'correct', at: 'beside' } } } };
  },
  register: function (id, def) {
    var play = def.play;
    return CC.register(id, Object.assign({
      package: def.name, replaces: [], params: true, fixed: {}, ccAsks: [], controls: [], maps: {}, defaults: {},
      paramsFrom: function (inp) { return flat(inp); },
      /* the router gives the block (its idea, and the question's numbers); a refusal is Content Canvas's */
      routed: function (p) { return CC.routed(Object.assign({ grade: p.grade || 5, band: p.band || 'band:middle', by: 'by:app', form: 'form:steps', verb: def.verb, model: def.model }, def.need(p))); },
      layout: function () { return 'layout:S01'; },
      act: function (m, ctx) { if (m.do === 'open') return []; return play.call(this, m, Object.assign({}, this.defaults, ctx.params), ctx); }
    }, def, { name: 'CC · ' + def.name, need: def.need }));
  }
};
CC.blocks = api;
})(typeof window !== 'undefined' ? window : globalThis);
