/* Turning a G4 question written on today's widgets (VM-1, VM-2, VM-5 calls in site/wx/questions.json) into a question on a CC widget
   (widget-cc.js). Only for moving the existing questions across: new questions are written on the CC widget directly.
   A question comes in as a native call (C.fromNative: cc-call.schema.json, the calls in site/wx/questions.cc-calls.json); C.fromToday,
   through WidgetV2 (v2map.js), is kept only for tools/cc_migrate_calls.mjs, which made those calls. The steps become Content Canvas
   steps: today's task and answer input become `by` and `expect.answer`, today's move becomes the step's verb, and each widget's own
   `act(move, ctx)` gives the Content Canvas acts that play it (an interaction, a move or a sound), or throws "not yet: …" when Content
   Canvas has nothing that plays it smoothly. The words (asks, lines) are the question's own. */
(function (root) {
'use strict';
var ANSWER = { choose: 'answer:choose', choose_many: 'answer:choose-many', multi: 'answer:choose-many', truefalse: 'answer:choose', numpad: 'answer:number',
  number: 'answer:number', fraction_pad: 'answer:fraction', fraction: 'answer:fraction', tap_model: 'answer:on-model', tap_parts: 'answer:on-model',
  match: 'answer:match', order: 'answer:order', sort: 'answer:sort' };
var STAGE = { comprehend: 'stage:comprehend', connect: 'stage:connect', compute: 'stage:compute', conjecture: 'stage:conjecture', convince: 'stage:convince' };
/* The grade, band and chapter a question plays in, read from its method id (never hardcoded; 14 Dec 2026, G5 build). The method
   carries them: CBG04P1C05M02 -> grade 4, chapter CBG04P1C05; CBG05P1C02M06 -> grade 5, chapter CBG05P1C02. Band follows grade
   by Content Canvas's own ranges (routes.json bands: 1-2 early, 3-5 middle, 6-8 upper, 9-10 senior), so G4 and G5 are both
   band:middle. A question with no readable method keeps the chapter's home grade 4 (its band middle), matching what the widgets
   hardcoded before, so G4 plays byte-identical. The widgets read these from their params (build injects them); their own
   `|| 4` / `|| 'band:middle'` fallbacks still hold for a direct call that skips the build. */
var BANDS = [[2, 'band:early'], [5, 'band:middle'], [8, 'band:upper'], [10, 'band:senior']];
function bandOf(grade) { for (var i = 0; i < BANDS.length; i++) if (grade <= BANDS[i][0]) return BANDS[i][1]; return 'band:senior'; }
function schoolOf(method) {
  var g = /^CBG(\d+)/.exec(method || ''), c = /^(CBG\d+P\d+C\d+)/.exec(method || '');
  var grade = g ? +g[1] : 4;   // no readable method: the chapter's home grade (4), as before
  return { grade: grade, band: bandOf(grade), chapter: c ? c[1] : null };
}
function NotYet(msg) { var e = new Error('not yet: ' + msg); e.notYet = true; return e; }
function acts(def, list, ctx, at) {
  var out = [];
  (list || []).forEach(function (m, i) {
    ctx.moves = list; ctx.at = i; ctx.where = at;   // the move list it is in, for a widget whose act depends on what follows (a fold opened later or not)
    try { out = out.concat(def.act(m, ctx) || []); }
    catch (e) { ctx.gaps.push({ at: at + '[' + i + ']', move: m.do, says: e.message }); }
  });
  return out;
}
/* a step's trace from the widget's own moves it plays (def.moves[k].delivers, .cc): "<method/act step> · <Content Canvas usage>" */
function traceOf(def, list) {
  var seen = [], d = [], u = [];
  (list || []).forEach(function (m) { var mv = (def.moves || []).find(function (x) { return x.k === m.do; });
    if (mv && seen.indexOf(mv.k) < 0 && (mv.delivers || mv.cc)) { seen.push(mv.k); if (mv.delivers) d.push(mv.delivers); if (mv.cc) u.push(mv.cc); } });
  return d.length || u.length ? { delivers: d.join('; '), usage: u.join('; ') } : null;
}
/* what the widget builds before a step's or a card's own moves: the givens, built on screen from the whole (def.before, optional) */
function before(def, ctx, at) {
  if (!def.before) return [];
  ctx.where = at; ctx.moves = []; ctx.at = 0;
  try { return def.before(ctx) || []; } catch (e) { ctx.gaps.push({ at: at, move: 'before', says: e.message }); return []; }
}
/* the board question from a call's parts: def the widget; q the record (its item, words and tags); wcall the call as the widget reads it
   (ctx.call: its steps and See it done cards as moves { do, on }, its option pictures as { inputs }); inputs the parameters (grouped
   or flat: the widgets flatten them); S the steps, each { n, stage (a Content Canvas stage), ask, accepts (a Content Canvas answer kind,
   or null when the child only watches), opens, play, after_wrong }; played the method and act it plays { method, act } */
function build(def, q, wcall, inputs, S, see_it_done, played) {
    var call = wcall;
    var ctx = { call: call, item: q.item || {}, params: def.params ? def.paramsFrom(inputs || {}, call, q.item || {}) : {}, gaps: [], component: 'model' };
    var it = q.item || {};
    ctx.act = played.act; ctx.method = played.method;   // the method and act it plays, for def.trace
    // grade, band and chapter come from the question's method, never hardcoded (schoolOf); the widgets read them off params
    var school = schoolOf(played.method); ctx.params.grade = school.grade; ctx.params.band = school.band; ctx.params.chapter = school.chapter;
    // def.printed(ctx) -> { values, seed } | null: the question's printed picture as the state its component opens in, every form (a still, as
    // printed); null where the question prints none, and the givens are built from the whole (def.before)
    if (def.printed) { try { ctx.printed = def.printed(ctx) || null; } catch (e) { ctx.gaps.push({ at: 'printed', move: 'printed', says: e.message }); } }
    var steps = (S || []).map(function (s, i) {
      var learner = !!s.accepts;
      var st = { id: 's' + (s.n || i + 1), by: learner ? 'by:learner' : 'by:app', line: s.ask || '' };
      var tr = traceOf(def, (s.opens || []).concat(s.play || [])) || (def.traceStill ? def.traceStill(st) : null); if (tr) st.trace = tr;   // def.traceStill: a step with no move of its own
      if (BOARD_STAGES.indexOf(s.stage) >= 0) st.stage = s.stage;
      var verb = ((s.play || [])[0] || (s.opens || [])[0] || {}).do; if (verb) st.verb = 'verb:' + ((def.verbs || {})[verb] || verb);   // def.verbs: a package move Content Canvas's vocabulary names otherwise
      ctx.step = { learner: learner, answer: s.accepts || null, index: i, input: ((ctx.item.steps || [])[i] || {}).input || null, ask: s.ask || '' };   // the step the moves are in (a widget routes the child's act)
      var d = before(def, ctx, 'steps[' + i + ']').concat(acts(def, s.opens, ctx, 'steps[' + i + '].opens'));
      // def.opened(step, ctx, d) (optional): the opening acts d with what the widget draws as a step opens added (the figure worked on in focus;
      // every part numbered before a fraction is typed, KIT.92)
      if (def.opened) { try { d = def.opened(s, ctx, d) || d; } catch (e) { ctx.gaps.push({ at: 'steps[' + i + ']', move: 'opened', says: e.message }); } }
      var play = acts(def, s.play, ctx, 'steps[' + i + '].play');
      if (learner) {
        st.expect = { answer: s.accepts };
        if (st.expect.answer === 'answer:on-model') { st.expect.component = ctx.component; if (play.length) st.expect.play = JSON.parse(JSON.stringify(play[0])); }   // a copy: afterRight.do keeps its own (a trace lifted off one stays on the other)
        // def.onModel(step, ctx) -> { do, expect }: what takes the tap on the model in this step, and how it is judged (Content Canvas's own interaction and predicates)
        var om = null; if (st.expect.answer === 'answer:on-model' && def.onModel) { try { om = def.onModel(s, ctx); if (om) { d = (om.do || []).concat(d); Object.assign(st.expect, om.expect || {}); } } catch (e) { ctx.gaps.push({ at: 'steps[' + i + '].expect', move: 'on-model', says: e.message }); } }
        // a gesture step whose component never hears the tap (effect none) needs no part armed by an update: an update redraws the component,
        // which moved and resized NEW-G4-791.3-S7's round sheet under its creases at the tap step (AI proposed, KIT.128)
        if (st.expect.answer === 'answer:on-model' && def.tapReady && !(st.expect.gesture && st.expect.effect === 'none')) { var tr = def.tapReady(ctx); if (tr) d = [tr].concat(d); }   // the component takes the child's taps (a quiet update)
        // the pieces the child taps take the shading: a step whose acts are one interaction on named parts is judged by the part tapped
        // and waits until every one is done (Content Canvas expect.right / expect.until); nothing is replayed over the child's taps. A step the
        // widget's onModel already judges (a gesture, or its own right) keeps the widget's rule
        var onParts = st.expect.answer === 'answer:on-model' && !st.expect.gesture && !st.expect.right && !(om && om.play === false) && play.length && play.every(function (a) { return a.interaction && a.interaction === play[0].interaction && a.args && a.args.part != null; });
        if (onParts) { var accept = play.map(function (a) { return a.args.part; });
          st.expect.right = { all: [{ 'in': ['args.part', { lit: accept }] }, { '!=': ['args.on', { lit: 'off' }] }] };
          st.expect.until = { every: [{ lit: accept }, { includes: ['values.shaded', '$'] }] }; play = []; }
        if (om && om.play === false) play = [];   // a widget's onModel that judges the child's own choice of parts: the act's parts are not played over them
        if (d.length) st.do = d;
        if (play.length) st.afterRight = { do: play };
        if (om && om.afterRight && om.afterRight.length) st.afterRight = { do: om.afterRight };   // def.onModel's afterRight (optional): what a right answer on the model plays, in place of the step's moves (e.g. the learner's own picks laid)
        st.afterWrong = {};
        if (om && om.afterWrong && om.afterWrong.length) st.afterWrong.do = om.afterWrong;   // what a wrong tap takes back (a widget's onModel: a gesture step's own response undone)
        if (om && om.afterWrongLine) st.afterWrong.line = String(om.afterWrongLine);   // and what is said as it does (CBFDW12's free filling: the record's miss), where the tap names no part the record's slips could key
        rung2(st);
        disarm(st);
        clearMarks(st);
        afterKind(st);
      } else { d = d.concat(play); if (d.length) st.do = d; }
      if (def.trace) { var tr = def.trace(s, st, ctx); if (tr) st.trace = tr; }
      if (def.traceStep) { var ts = def.traceStep(st, (ctx.item.steps || [])[i] || {}, ctx); if (ts) st.trace = ts; }   // what the step delivers and the Content Canvas usage chosen (the page shows it)   // def.trace (optional): the method or act step this step delivers · the Content Canvas usage chosen for it
      return st;
    });
    var see = (see_it_done || []).map(function (l, i) { ctx.step = null;
      var a = rightPath(before(def, ctx, 'see_it_done[' + i + ']').concat(acts(def, l, ctx, 'see_it_done[' + i + ']')), ctx); var st = { id: 'c' + (i + 1), by: 'by:app' }; if (a.length) st.do = a; var tr = traceOf(def, l) || (def.traceStill ? def.traceStill(st) : null); if (def.trace) tr = def.trace({ play: l, see: true }, st, ctx) || tr; if (def.traceStep) tr = def.traceStep(st, (((ctx.item.see || {}).cards) || [])[i] || {}, ctx) || tr; if (tr) st.trace = tr; return st; });
    var out = { question: { widget_id: def.id, params: ctx.params, band: school.band, forms: { steps: steps, see: see }, opening: ctx.printed ? { model: ctx.printed.values } : null,
      text: def.noResult ? [] : [{ slot: 'label', text: '', id: 'result' }],   // def.noResult: its layout has no place for a result line (layout:P05, CBFDW12)
      tags: { item: q.id, name: q.name, method: it.method || null, act: it.act || q.preset || null, checkpoint: q.checkpoint, objective: q.objective } },
      gaps: ctx.gaps };
    /* def.formsOpening(ctx) -> { form: { component id: values } } | null: a form that opens on other values than the rest (laid over the
       printed picture): See it done's shape shows only the lines its right path takes (SEE.41; KIT.128, gap 7) */
    if (def.formsOpening) { try { var fo = def.formsOpening(ctx); if (fo) { var base = out.question.opening || {}; out.question.forms_opening = {};
      Object.keys(fo).forEach(function (f) { var o = JSON.parse(JSON.stringify(base)); Object.keys(fo[f]).forEach(function (id) { o[id] = Object.assign({}, o[id] || {}, fo[f][id]); }); out.question.forms_opening[f] = o; }); } }
      catch (e) { ctx.gaps.push({ at: 'forms_opening', move: 'open', says: e.message }); } }
    return out;
}
/* a pick the step arms is switched off as the step ends (AI proposed, KIT.128, 4 Dec 2026): a quiet update that makes the wholes or the
   pieces pick buttons (pickRows, pickParts) stayed on after the step, so a tap on the picture during a following step that asks for a
   choice answered it (NEW-G4-794.3-R5 step 3, after two whole-pick steps). The update comes first in what a right answer plays, and
   rides on the shown answer (expect.play) when the child is shown it after two wrong tries: an update redraws the component, so it
   goes before the step's own moves, never after them, and nothing they draw is lost */
var PICKS = ['pickRows', 'pickParts'];
function disarm(st) {
  var on = {}, comp = null;
  (st.do || []).forEach(function (a) { if (a && a.update && a.component) PICKS.forEach(function (k) { if (a.update[k] === true) { on[k] = false; comp = a.component; } }); });
  if (!comp) return;
  var off = { component: comp, update: on, trace: 'the pick the step armed is switched off as it ends (a quiet value)' };
  st.afterRight = st.afterRight || {}; st.afterRight.do = [off].concat(st.afterRight.do || []);
  var pl = st.expect && st.expect.play;
  if (pl && pl.component === comp && !pl.update && !pl.ai) pl.update = JSON.parse(JSON.stringify(on));
}
/* a tap step judged where each tap lands (a gesture whose respond marks the part, move:judge): a wrong part's mark stays until the next tap
   (9 Dec 2026; it was taken away once its reply was said), and every mark leaves before what a right answer plays (AI proposed, KIT.128; G4 Q864: the wrong tap's red stayed on
   the circle, and the marks stood over the shading the right answer played, so the 8-part circle looked plain) */
function clearMarks(st) {
  var ex = st.expect || {}; if (!ex.gesture || !(ex.respond || []).some(function (a) { return a && a.move === 'move:judge'; })) return;
  var c = ex.component || 'model', part = ex.part || 'cell';
  // a wrong part's mark is no longer taken away once its reply is said: it stays until the child's next tap, where Content Canvas's tap step
  // takes it off (KIT.64 v2, one verdict paint, 9 Dec 2026)
  st.afterRight = st.afterRight || {}; st.afterRight.do = [{ component: c, move: 'move:unjudge', part: part }].concat(st.afterRight.do || []);
}
/* rung 2, the tutor's move after two wrong tries (Content Canvas c58c19e, 4 Dec 2026: "a learner step always ends"): validate refuses a
   step that can be answered wrong (a right) with no demonstrate, play or, on a gesture, index. A step on the model judged by its right
   whose own moves gave no play (the moves are the widget's layer's, e.g. CBFDW08's keepLines, fold, joinLine, rowFold: cc08-ai.js plays
   them as the step ends, however it ends) gets the tutor's move from what a right answer plays: demonstrate, its do afterRight's own
   Content Canvas acts (no layer act: the layer takes those out of do and afterRight only), with no line (no words of the question's are
   made up). A gesture step's tutor's move is the widget's (CBFDW10.js onModel: play) */
function isLayer(a) { return !!a && typeof a === 'object' && (typeof a.ai === 'string' || a.ai8b !== undefined); }
function rung2(st, choose, ids) {
  var ex = st.expect || {};
  if ((choose ? ex.answer !== 'answer:choose' && ex.answer !== 'answer:choose-many' : ex.right === undefined) || ex.gesture !== undefined || ex.demonstrate !== undefined || ex.play !== undefined) return;
  ex.demonstrate = { do: ((st.afterRight || {}).do || []).filter(function (a) { return !isLayer(a) && (!ids || !a.component || ids.indexOf(a.component) >= 0); }).map(function (a) { return JSON.parse(JSON.stringify(a)); }) };
}
/* what a wrong answer plays besides its line, named by Content Canvas's after-wrong (02bb24d, 7 Dec 2026): after-wrong:moves plays
   afterWrong.do, after-wrong:reply is the line alone, and validate refuses reply or stays with a do of its own. A wrong answer plays what
   it played before Content Canvas read after (it played afterWrong.do whatever after said): moves where there is a do, else reply. The
   call's after_wrong (stays, reply, moves) is not read: stays would now replay afterRight's moves, which no wrong answer played */
function afterKind(st) {
  var aw = st.afterWrong; if (!aw) return;
  aw.after = (aw.do || []).length ? 'after-wrong:moves' : 'after-wrong:reply';
}
/* See it done plays only the right path (SEE.41): a widget's own wrong mark (a `judge` that marks one other part wrong) and the wrong lines
   it offers to choose from (`keep`) are left off a card, so a card shows only what the call's moves give, and none of the widget's mistakes */
function rightPath(list, ctx) {
  var ans = answerWholes(ctx);
  return (list || []).map(function (a) { return a && ans && FOLDS_ON_WHOLES[a.ai] ? foldOnAnswer(a, ans) : a; }).filter(function (a) { return a !== null; }).filter(function (a) { return !(a && a.move === 'move:judge' && a.args && a.args.state === 'wrong'); })
    .map(function (a) { return a && a.ai === 'offer' && Array.isArray(a.lines) ? Object.assign({}, a, { lines: a.lines.filter(function (o) { return o.right; }) }) : a; });
}
/* the wholes of a row that the record's right options name (B237, SEE.41: "a fold or try ... onto a row or whole that is not the answer" is
   left off a card): the call's whole_words whose name begins a right option ("B (3/4)" names whole 1 of A, B, C); null where the record
   names none of them (nothing is left off) */
function answerWholes(ctx) {
  var ww = ((ctx || {}).params || {}).whole_words || (((ctx || {}).call || {}).params || {}).whole_words, it = (ctx || {}).item || {}; if (!ww || typeof ww !== 'object') return null;
  var rs = []; (Array.isArray(it.respond) ? it.respond : it.respond ? [it.respond] : []).forEach(function (r) {
    (r && r.options || []).forEach(function (o) { var t = Array.isArray(o) ? o[0] : o && o.text, ok = Array.isArray(o) ? !!o[1] : !!(o && o.right); if (ok && t != null) rs.push(String(t)); }); });
  var out = Object.keys(ww).filter(function (k) { var n = String(ww[k]); return rs.some(function (t) { return t === n || t.indexOf(n + ' ') === 0 || t.indexOf(n + '(') === 0; }); }).map(Number);
  return out.length ? out : null;
}
/* a fold on wholes of a row on See it done: only the answer's wholes fold (rowFold's shapes, its covers kept in step; flipRows' and
   foldRows' rows); none of them left: the act is dropped. A shape of a row whose fold covers exactly (rowFold's cover true) folds too,
   answer or not: its fold shows no mistake, only the check the question asks for. A "pick the one that is NOT" question (ruling 16;
   NEW-G4-789.4-Z03-1) folds the shapes cut into two equal halves first, then the answer, and its cards said "The circle folds" over a
   still row (AI proposed, KIT.128, 14 Dec 2026). A fold whose part sticks out on a whole that is not the answer is still left off (G4 Q859) */
var FOLDS_ON_WHOLES = { rowFold: 1, flipRows: 1, foldRows: 1 };
function foldOnAnswer(a, ans) {
  var list = a.ai === 'rowFold' ? a.shapes : a.rows, at = function (x) { return a.ai === 'flipRows' ? +(x || {}).row : +x; };
  var covers = function (j) { return a.ai === 'rowFold' && Array.isArray(a.cover) && a.cover[j] === true; };
  var keep = (list || []).map(function (x, j) { return [x, j]; }).filter(function (x) { return ans.indexOf(at(x[0])) >= 0 || covers(x[1]); });
  if (!keep.length) return null; if (keep.length === (list || []).length) return a;
  var o = Object.assign({}, a), mine = keep.map(function (x) { return x[0]; });
  if (a.ai === 'rowFold') { o.shapes = mine; if (Array.isArray(a.cover)) o.cover = keep.map(function (x) { return a.cover[x[1]]; }); } else o.rows = mine;
  return o;
}
var BOARD_STAGES = Object.keys(STAGE).map(function (k) { return STAGE[k]; });   // the stages a board step takes today (a native call may name more)
/* a step move in a native call ({ verb: "verb:cut", on }) as the move the widget plays ({ do: "cut", on }): the widget's own move names
   are its manifest's verbs without "verb:" */
function moveOf(m) { var o = { do: String(m.verb).replace(/^verb:/, '') }; Object.keys(m).forEach(function (k) { if (k !== 'verb') o[k] = m[k]; }); return o; }
function movesOf(l) { return (l || []).map(moveOf); }
var C = {
  NotYet: NotYet, ANSWER: ANSWER, STAGE: STAGE, moveOf: moveOf, rightPath: rightPath,
  /* a step answered by choosing among the board's pictures (choosable components, On your own's option pictures) is judged by its right
     (wx/cc-picture.js names the right pictures): its tutor's move, as rung2 above, of acts on the components the form draws (ids: an
     act on the question's model is left out where only the pictures stand; WidgetCC.boards, for a form drawn on choosable pictures) */
  rung2Choose: function (st, ids) { if (st && st.by === 'by:learner') rung2(st, true, ids); },
  /* a native call (site/widget-studio/widget/cc/cc-call.schema.json; the migrated calls in site/wx/questions.cc-calls.json) on its widget:
     the call is the question's picture and play; q, the record, gives the words and keys each step judges by (item) and the tags */
  fromNative: function (def, nc, q) {
    if (!nc || nc.widget !== def.id) throw NotYet('the call is on ' + (nc && nc.widget) + ', not ' + def.id);
    var steps = (nc.steps || []).map(function (s) { return { n: s.n, stage: s.stage, ask: s.ask, accepts: s.accepts || null, opens: movesOf(s.opens), play: movesOf(s.play), unplayed: movesOf(s.unplayed), after_wrong: s.after_wrong }; });
    var see = (nc.see_it_done || []).map(movesOf);
    if (def.seeOrder) see = def.seeOrder(see, nc.params || {}, q.item || {});   // the widget's own order for See it done (B008)
    /* each step keeps its answer kind (accepts), so a widget reading the call can tell a step the child answers on the picture (CBFDW09's
       deal, cc09-ai-moves.js) from one the child only watches, in every form, the Moves tab's too, where the call has no record */
    var wcall = { steps: steps.map(function (s) { return { n: s.n, accepts: s.accepts, opens: s.opens, play: s.play, unplayed: s.unplayed }; }), see_it_done: see };
    if (Array.isArray(nc.options)) wcall.options = nc.options.map(function (o) { if (!o || !o.params) return o; var x = { where: o.where, inputs: { maths: o.params } }; if (o.rest) x.rest = movesOf(o.rest); return x; });
    var out = build(def, q, wcall, { maths: nc.params || {} }, steps, see, { method: nc.method, act: nc.act });
    out.call = wcall;   // the call as the widget read it (its checks, agree(), read it again)
    return out;
  },
  /* a call on today's drawings (VM-1, VM-2, VM-5), through WidgetV2 (v2map.js): used only by tools/cc_migrate_calls.mjs, which turns each
     into a native call once and proves the boards are the same; the build never loads v2map.js */
  fromToday: function (def, q) {
    var V2 = root.WidgetV2, call = q.call, n = V2 && V2.fromToday(call);
    if (!n) throw NotYet('no CC widget for this call');
    var words = q.steps_words || [], it = q.item || {}, act0 = (it.act || [])[0] || {};
    var steps = (call.steps || []).map(function (s, i) {
      var w = words[i] || {}, input = w.input || s.task, learner = s.task && s.task !== 'watch' || (input && input !== 'watch' && input !== 'none');
      return { n: s.n, stage: STAGE[s.stage], ask: s.ask || w.ask || '', accepts: learner ? (ANSWER[input] || 'answer:choose') : null, opens: s.opens, play: s.play, after_wrong: s.after_wrong };
    });
    return build(def, q, call, n.inputs || {}, steps, call.see_it_done || [], { method: act0.method || (it.method || [])[0] || (it.example_for || [])[0], act: act0.id });
  }
};
root.WidgetCCConvert = C;
if (typeof module === 'object' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
