/* The forms on the widget (Admin, 28 Nov 2026), an experiment: On your own, Play (the Playground, its own tab since 29 Nov 2026),
   Step by step and See it done, played by TODAY'S player (practice-bank-player2.js, loaded unchanged) with every picture, every move and the Playground
   coming from the WIDGET CALL.

   The player draws a picture from a question's `figure` / `steps_figure` ({kind: 'vm', model, variant, values}) and plays the
   drawing's own move ids. Here every one of them comes from the call, through the widget's adapter, exactly as Widget.mount
   reaches the drawing (widget-studio/widget/widget.js):
     route  = adapter.route(pic, M)             -> the drawing (model, variant)
     values = adapter.values(pic, route, M)     -> the drawing's values (with the version's cutting tool, as Widget.mount sets it)
     id     = adapter.id(move, route, M)        -> each widget move as the drawing's id
   where pic is one of the call's pictures (Widget.picture): the steps' (the call), On your own's (call.own, where the question
   draws another there) and each picture option's (call.options[i]). From the call:
     the steps' picture and each step's opens and plays     call.inputs, call.steps
     See it done's cards                                    call.see_it_done
     On your own's picture and its reply moves              call.own (else the steps'), call.own_reply (one list per part)
     a Knowledge or Recall question's told lines' moves     call.told
     picture options drawn by a model                       call.options[i] = {where, inputs, rest?}
     the move Hint (HINT.12)                                the call's stamped hint entry (hintOf: call.hint, else call.playground)
     (a canvas Playground, call.playground.form 'canvas', is played by wx/canvas.js in the Play tab; the player has no such form)
   The question's WORDS (stem, step asks, inputs, options' words, hints, replies, See it done cards' words, the Playground's do and
   learn as the call carries them) stay the original question's. Nothing of the original's pictures, moves or Playground is kept
   (28 Nov 2026, the gaps PR: the copies this file used to make from the original are gone); what the call lacks is said in notes.

   A question MADE ON THE WIDGET (28 Nov 2026) has no original: its words are wx_draft.words.item, the shape of a Books item with no
   picture fields (no figure, steps_figure, opens, plays). Its steps draw the call's picture; On your own draws a picture only
   where the call gives it one (call.own; the child's taps on the picture are the player's own business, on the steps' picture).

   WXForms.item(original, call) -> { item, notes }   the item the player plays, and in plain words what the call could not carry
   WXForms.mount(host, original, call, form, opts)    PBPlayer2.mount on that item; returns the player's stop function
   Only the Review Room on widgets (wx/review.js) loads this file. */
(function () {
'use strict';
var clone = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };

/* one of the call's pictures as the drawing draws it */
function drawing(call, which) {
  var W = window.Widget, M = W && (W.current ? W.current(call.widget) : W.manifest(call.widget)), A = W && W.adapter(call.widget);
  if (!M || !A) throw new Error('no widget ' + call.widget);
  var pic = W.picture ? W.picture(call, which) : call;
  var route = A.route(pic, M), values = A.values(pic, route, M);
  if (M.tool && route.cuts && values && typeof values === 'object' && !Array.isArray(values)) values.tool = M.tool;   /* as Widget.mount */
  var id = function (a) { return A.id(a, route, M); };
  var fig = { kind: 'vm', model: route.model, values: values };
  if (route.variant) fig.variant = route.variant;
  return { M: M, A: A, route: route, values: values, id: id, fig: fig };
}
function idsOf(list, D) { return (Array.isArray(list) ? list : []).map(function (a) { return D.id(a); }).filter(Boolean); }

/* a place in the words ('options[2]', 'respond.options[0]', 'respond[1].options[3]', 'steps[1].input.options[0]') */
function at(obj, where) {
  var o = obj; String(where).replace(/\[(\d+)\]|\.?([A-Za-z_]\w*)/g, function (m, i, k) { if (o != null) o = o[i != null ? +i : k]; return ''; });
  return o;
}

function item(orig, call) {
  /* a call on a CC widget (CBFDW08, CBFDW09, CBFDW10; D10, 7 Dec 2026): the picture is Content Canvas's board (wx/cc-picture.js), which
     the player draws in its picture box in every form; the question's words stay the original's, untouched. What Content Canvas cannot
     play yet (the widget's gaps) is said in the notes. The widget throws where it cannot build the question: the room plays the words */
  if (window.WXCCPic && WXCCPic.is(call)) {
    var cq = clone(orig);
    if (WXCCPic.answerPlace) WXCCPic.answerPlace(cq, call);   /* KIT.130: On your own's choices drawn as whole pictures are picture options (cc-picture.js) */
    var built = WXCCPic.build(cq, call);
    delete cq.figure; delete cq.steps_figure; delete cq.playground;
    cq.cc = { call: call, built: built };
    return { item: cq, notes: (built.gaps || []).map(function (g) { return 'Content Canvas cannot play yet: ' + g.at + ' ' + g.says; }), route: null };
  }
  var it = clone(orig), notes = [], D = drawing(call), O = call.own ? drawing(call, 'own') : D;
  /* the pictures: where the question drew one, the widget's (its words, the description, kept) */
  var put = function (k, P) { var o = orig[k]; if (o && o.kind === 'vm') { it[k] = Object.assign(clone(P.fig), o.description ? { description: o.description } : {}); return true; } return false; };
  var own = put('figure', O), steps = put('steps_figure', D), made = !orig.figure && !orig.steps_figure;
  if (made) {   /* made on the widget, or an original with no picture: the steps draw the call's; On your own its own, when the call gives one */
    it.steps_figure = clone(D.fig);
    if (call.own) it.figure = clone(O.fig);
  } else if (call.own && !own) notes.push('the call draws On your own a picture of its own, but the question shows none there');
  /* the steps: what each plays as it opens and once it is answered, from the call's steps (matched by number) */
  var cs = call.steps || [];
  (it.steps || []).forEach(function (s, i) {
    var c = cs.find(function (x) { return x.n === i + 1; }) || cs[i];
    if (!c) { s.opens = []; s.plays = []; notes.push('step ' + (i + 1) + ' has no step in the call: its picture does not move'); return; }
    s.opens = idsOf(c.opens, D); s.plays = idsOf(c.play, D); if (c.from === 'start') s.from = 'start';   /* the step starts on the question's own picture, not on the earlier steps' (Admin, 3 Dec 2026) */
  });
  if (cs.length > (it.steps || []).length) notes.push('the call has ' + cs.length + ' steps, the question ' + (it.steps || []).length);
  /* See it done: each card plays the call's card of the same place */
  var sd = call.see_it_done || [], cards = (it.see && Array.isArray(it.see.cards)) ? it.see.cards : [];
  cards.forEach(function (c, i) { c.plays = idsOf(sd[i] || [], D); });
  if (sd.length !== cards.length) notes.push('See it done: the call has ' + sd.length + ' cards, the question ' + cards.length);
  /* On your own's reply moves (one list per part), on On your own's picture; a told line's, on the steps' picture */
  var parts = Array.isArray(it.respond) ? it.respond : (it.respond ? [it.respond] : []), reply = call.own_reply || [];
  parts.forEach(function (r, i) { if (!r || typeof r !== 'object') return; var l = idsOf(reply[i], O); if (l.length) r.plays = l; else delete r.plays; });
  if (reply.length > parts.length) notes.push('the call has ' + reply.length + ' On your own replies, the question ' + parts.length + ' parts');
  var lines = Array.isArray(it.knowledge_show) ? it.knowledge_show : (Array.isArray(it.recall_show) ? it.recall_show : []), told = call.told || [];
  lines.forEach(function (r, i) { if (!r || typeof r !== 'object') return; var l = idsOf(told[i], D); if (l.length) r.plays = l; else delete r.plays; });
  /* picture options: every option picture the question drew by a model is the call's, at the same place; one the call does not
     carry draws no picture (its words stay) */
  var drawn = {};
  (call.options || []).forEach(function (o, i) {
    var opt = at(it, o.where);
    if (!Array.isArray(opt)) { notes.push('picture option ' + (i + 1) + ': the question has no option at ' + o.where); return; }
    var P = drawing(call, i), was = opt[4] && typeof opt[4] === 'object' ? opt[4] : {}, v = { model: P.route.model, variant: P.route.variant || null, values: clone(P.values) };
    /* the call's option is the whole picture: the player shares the figure's values with an option of the same model, so every
       value of the widget's figures the option does not set is cleared (null), and nothing of the figure leaks into it */
    [it.figure, it.steps_figure].forEach(function (f) { if (f && f.kind === 'vm' && f.model === v.model) Object.keys(f.values || {}).forEach(function (k) { if (!(k in v.values)) v.values[k] = null; }); });
    var rest = idsOf(o.rest, P); if (rest.length) v.at = rest;
    opt[4] = Object.assign({ vm: v }, was.description ? { description: was.description } : {}); drawn[o.where] = 1;
  });
  var strip = function (opts, where) { (opts || []).forEach(function (x, i) { var w = where + '[' + i + ']';
    if (Array.isArray(x) && x[4] && typeof x[4] === 'object' && (x[4].vm || x[4].kind === 'vm') && !drawn[w]) { notes.push(w + ': a picture option the call does not carry: drawn with its words only'); x[4] = x[4].description ? { description: x[4].description } : null; } }); };
  strip(it.options, 'options');
  if (Array.isArray(it.respond)) it.respond.forEach(function (r, j) { if (r) strip(r.options, 'respond[' + j + '].options'); }); else if (it.respond) strip(it.respond.options, 'respond.options');
  (it.steps || []).forEach(function (s, i) { if (s.input) strip(s.input.options, 'steps[' + i + '].input.options'); });
  /* a tap answer written for the question's own drawn dots, given as the picks the widget's drawing makes (G4 W214, 30 Nov 2026): the
     drawing says how (models.js tapAnswer) */
  var joinOnModel = function (inp, fig) { if (window.VModels && VModels.tapAnswer) VModels.tapAnswer(inp, fig); };
  var ownFig = it.figure && it.figure.kind === 'vm' ? it.figure : it.steps_figure, stepsFig = it.steps_figure && it.steps_figure.kind === 'vm' ? it.steps_figure : it.figure;
  parts.forEach(function (r) { joinOnModel(r, ownFig); });
  (it.steps || []).forEach(function (s) { joinOnModel(s && s.input, stepsFig); });
  /* the move Hint: the hint entry stamped into the call from its act's preset (HINT.12), played where the Playground was; or none.
     The words never carry one (load_form_drafts refuses an item's `playground` on a widget). */
  var H = hintOf(call);
  if (H) it.playground = clone(H); else delete it.playground;
  return { item: it, notes: notes, route: D.route };
}

/* the move Hint's form and range, as the call carries it: stamped by script from the act's preset hint entry (HINT.12,
   qsandbox/form_gen/wx_call.py), in `call.hint` where the stamp writes one, else in `call.playground` (the experiment's field, and
   where Widget.check reads a Playground form; until the stamp is settled both are read, call.hint first) */
function hintOf(call) {
  if (!call) return null;
  if (call.hint && typeof call.hint === 'object' && call.hint.form) return call.hint;
  return call.playground && typeof call.playground === 'object' ? call.playground : null;
}

function mount(host, orig, call, form, opts) {
  if (!window.PBPlayer2) throw new Error('the player did not load');
  return window.PBPlayer2.mount(host, item(orig, call).item, form, opts || {});
}

window.WXForms = { item: item, mount: mount, drawing: drawing, hintOf: hintOf };
})();
