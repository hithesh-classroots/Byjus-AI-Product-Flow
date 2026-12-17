/* The widget runtime (experiment, 27 Nov 2026). Generic: it knows no widget.

   A widget is a MANIFEST (widget/vmN.json, in four classes) plus an ADAPTER (widget/adapters/vmN.js):
     A · inputs      what a method or question sets   maths · visual · labels · start · taps
     B · behaviour   what happens                      moves · answer types · styles (shared, widget/styles.json)
     C · internals   kept and worked out, never set    parts · state · derived · endings · limits
     D · outputs     what it sends back                events

   A question talks to a widget only through a CALL:
     { widget: 'VM-1', uses: '1', style: 'standard',
       inputs: { maths: {...}, visual: {...}, labels: {...}, start: {...}, taps: {...} },
       steps: [ { n, stage?, ask?, task?, opens: [moves played as the step opens], play: [ { do: 'take', on: 'g1', style? } ],
                  answer_type?: 'AT-T02', after_right?: [moves ADDED after a right answer, never play's own], after_wrong?: 'reply' | 'stays' | [moves],
                  extra?: [moves], style? } ],
                  (the step contract, 28 Nov 2026: what METHOD.26's act table holds per step; see W.STEP below)
       see_it_done: [ [ {do, on} ] ],
       variation?: '<preset id>',                       the preset it is built on (behaviour.variations; Widget.checkVariation)
       // what else the forms play (28 Nov 2026: the call carries it all; nothing is taken from the original question):
       own: { inputs: {...}, steps?: [...] },          On your own's picture, when it is not the steps' picture (same widget)
       own_reply: [ [ {do, on} ] ],                    On your own's reply moves, one list per part, on On your own's picture
       told: [ [ {do, on} ] ],                         a Knowledge or Recall question's told lines' moves, on the steps' picture
       options: [ { where: 'options[2]', inputs: {...}, rest?: [...] } ],   a picture option drawn by the widget, at its place in the words
       playground: { form, do, learn, min?, max?, show?, folds?, pieces? } } the Playground it opens (behaviour.playground lists the forms)

   The adapter is the only code that knows what draws underneath:
     route(call, M)          -> { model, variant?, limits? }  which of today's drawings (family) draws this call
     values(call, route, M)  -> the drawing's own values
     id(move, route, M)      -> the drawing's own move id (a string; '' for a move with nothing to play)
     check(call, M)          -> extra problems the generic check cannot see (optional)

   Widget.check(call)  every input and move inside the widget's lists (plain-words problems), then the drawing's own limits;
                       the same for On your own's picture and each picture option, and the reply moves, told lines and Playground.
                       A field the call, a step, a move, own, an option or a group does not have (W.FIELDS) is refused, never ignored
                       (28 Nov 2026: a field the widget does not read draws nothing, so the maker must hear of it). Every colour,
                       a list's own included, must be a colour (W.hueOf). Where a page can draw, every move the call names must map
                       through the adapter's id() to a move its routed drawing plays (the drawing's script ids or api.knows)
   Widget.checkTaps(call, item) -> Promise: every key a question's tap input names (accept, within) is a thing the picture it is
                       tapped on has (the drawing's api.pickEls or a [data-key]), as the step opens; needs a page that draws
   Widget.notes(call)  what the call asks that the drawing draws another way (a colour outside the kit's hues, green or red): never a refusal
   Widget.hueOf(colour) the kit hue a question's colour is drawn in
   Widget.picture(call, which) the call one picture is drawn from: 'steps' (the call), 'own' (On your own's), or an option's index
   Widget.fit(call, w) does the widget meet what the question needs
   Widget.mount(host, call, opts) -> { playActions, playStep, replayTo, knows, drawnBy, route, values, state } */
(function () {
'use strict';
var W = window.Widget = {}, REG = {};
var GROUPS = ['maths', 'visual', 'labels', 'start', 'taps'];
W.GROUPS = GROUPS;

/* manifests come from widget/manifests.js (built from every widget/vm*.json); adapters register themselves */
W.register = function (id, adapter) { REG[id] = REG[id] || {}; REG[id].adapter = adapter; };
W.manifest = function (id, m) { if (m) { REG[id] = REG[id] || {}; REG[id].man = m; } return (REG[id] || {}).man; };
W.adapter = function (id) { return (REG[id] || {}).adapter; };
W.list = function () { return Object.keys(REG).filter(function (k) { return REG[k].man; }).sort(); };
W.styles = function () { return window.__STYLES; };
(function boot() { var M = window.__WIDGET_MANIFESTS || {}; Object.keys(M).forEach(function (k) { W.manifest(k, M[k]); }); })();

/* a version of a widget changed by Design, used by the swap test: same id, a changed manifest */
var OVERRIDE = {};
W.override = function (id, m) { if (m) OVERRIDE[id] = m; else delete OVERRIDE[id]; };
function man(id) { return OVERRIDE[id] || W.manifest(id); }
W.current = man;

/* ---------- the shapes of things ---------- */
function partCount(m, shape) {
  if (!m) return 0;
  if (shape === 'trigrid') return (m.rows || 3) * (m.rows || 3);
  if (shape === 'diagrid' && m.rows && m.cols) return m.rows * m.cols * 2;
  if (Array.isArray(m.cut_at)) return m.cut_at.length + 1;
  if (Array.isArray(m.cut_angles)) return m.cut_angles.length;
  if (m.rows && m.cols) return m.rows * m.cols;
  if (Array.isArray(m.tiles)) return m.tiles.length;
  return m.denominator || m.parts || 0;
}
W.partCount = partCount;
function fieldOf(M, k) { for (var i = 0; i < GROUPS.length; i++) { var g = M.inputs[GROUPS[i]]; if (g && g.fields && g.fields[k]) return g.fields[k]; } return null; }
function valueOf(call, k) { for (var i = 0; i < GROUPS.length; i++) { var g = (call.inputs || {})[GROUPS[i]]; if (g && g[k] !== undefined) return g[k]; } return undefined; }
W.valueOf = valueOf;
function isSet(v) { return !(v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)); }
function cond(M, call, k, want) {   // want: a list of values, or 'set' / 'unset'
  var v = valueOf(call, k), d = fieldOf(M, k);
  if (want === 'set') return isSet(v); if (want === 'unset') return !isSet(v);
  if (v === undefined && d) v = d.default; return want.indexOf(v) >= 0;
}
function applies(M, f, call, forShow) {   // `when`: applies only when every condition holds; `unless`: not when any holds; `shown_when`: only what a page offers (never a check failure)
  if (forShow && f.shown_when && !Object.keys(f.shown_when).every(function (k) { return cond(M, call, k, f.shown_when[k]); })) return false;
  if (f.when && !Object.keys(f.when).every(function (k) { return cond(M, call, k, f.when[k]); })) return false;
  if (f.unless && Object.keys(f.unless).some(function (k) { return cond(M, call, k, f.unless[k]); })) return false;
  return true;
}
W.applies = applies;

/* ---------- the step contract (28 Nov 2026) ----------
   A preset's sequence step and a call's step say, besides what plays as it opens and when it is answered:
     answer_type   the AT number the step is answered in (a designed one: rulebooks/practice/kit/answer-types.json, state designed);
                   a picture-model one (AT-F…) only if the widget offers it (behaviour.answer_types, the same AT or one of its kinds)
     after_right   ONLY the moves ADDED after a right answer, beyond what the step plays (28 Nov 2026). In a call, `play` is what the
                   step plays (the act table's after_right: every move played once the step is right, its move among them), so the
                   call's after_right holds only moves the act plays after those, and is left out when there are none. An after_right
                   equal to `play` is refused: a player playing both would play the step's moves twice. In a preset's sequence (the
                   act table itself: `move`, no `play`) after_right keeps METHOD.26's reading, every move played once right.
     after_wrong   'reply' (the reply's words only, the picture stays as it was), 'stays' (nothing plays, the child tries again)
                   or the moves played after a wrong answer (e.g. [lay]: the laid piece shows why)
     extra         any extra motion, played after the step's own moves
   Every move is { do, on?, style? }: a move of the widget, in a named style (widget/styles.json), never a timing. A step's own
   `style` is the style of its moves that name none. This is what METHOD.26's act table holds per step (stage, ask, opens, move,
   answer_type, after_right, after_wrong, extra); a preset is that act's design on one widget. */
var AT = ['AT-P01', 'AT-P01.1', 'AT-P01.2', 'AT-P02', 'AT-P02.1', 'AT-T02', 'AT-T08', 'AT-A01', 'AT-A01.1', 'AT-A02',
  'AT-F01', 'AT-F01.1', 'AT-F01.2', 'AT-F03', 'AT-F06'];
W.ANSWER_TYPES = AT;
W.STEP = { lists: ['after_right', 'extra'], words: ['reply', 'stays'] };
/* the fields each thing a call carries may have (28 Nov 2026): Widget.check refuses any other, naming it and these. A field the widget
   does not read draws nothing, so a call that carries one (start.coloured where the drawing ignores it, a step's `move` in a call, a
   move's `opt`) looks done to its maker and is not. The input groups' fields are the manifest's own (inputs.<group>.fields). */
W.FIELDS = {
  call: ['widget', 'widget_id', 'uses', 'style', 'variation', 'inputs', 'steps', 'see_it_done', 'own', 'own_reply', 'told', 'options', 'playground'],
  step: ['n', 'stage', 'how', 'ask', 'task', 'opens', 'play', 'answer_type', 'after_right', 'after_wrong', 'extra', 'style', 'from'],   /* how: the method's act a step carries, as a preset step's (VM-2 1.1, W115); from: 'start', the step opens on the question's own picture (Admin, 3 Dec 2026, G4 Q17) */
  preset_step: ['n', 'stage', 'how', 'ask', 'task', 'opens', 'move', 'answer_type', 'after_right', 'after_wrong', 'extra', 'style'],
  move: ['do', 'on', 'style'],
  own: ['inputs', 'steps', 'answer_type'],   /* answer_type: On your own's answer type, as a step's (VM-2 1.1, W115) */
  option: ['where', 'inputs', 'rest'],
  group: ['parts', 'count', 'colour', 'words'],
  owner: ['id', 'parts']
};
var HINT = { preset: 'a preset is named in `variation`', move: 'a call step plays its moves in `play` (`move` is a preset step\'s)', plays: 'a call step\'s moves are in `play`', opt: 'a move is { do, on?, style? }' };
function extraFields(o, allowed) { return o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).filter(function (k) { return allowed.indexOf(k) < 0; }) : []; }
function unknownSays(what, k, allowed) { return what + ' has no field "' + k + '"' + (HINT[k] ? ': ' + HINT[k] : '') + '. Its fields: ' + allowed.join(', '); }
W.unknownFields = function (o, kind, what, group) {   // [problem] for each field of o that W.FIELDS[kind] does not list
  var allowed = W.FIELDS[kind]; return extraFields(o, allowed).map(function (k) { return { group: group || kind, field: k, says: unknownSays(what, k, allowed) }; });
};
function moveKey(a, style) { a = asMove(a) || {}; return a.do + '|' + (a.on || '') + '|' + (a.style || style || ''); }
function sameMoves(x, y, style) { return x.length === y.length && x.every(function (a, i) { return moveKey(a, style) === moveKey(y[i], style); }); }
function atOffered(M, at) {   // a picture-model AT: the widget lists it, one of its kinds (AT-F01.1 for AT-F01), or what it is a kind of
  var mine = Object.keys((M.behaviour || {}).answer_types || {});
  return mine.some(function (x) { return x === at || x.indexOf(at + '.') === 0 || at.indexOf(x + '.') === 0; });
}
function asMove(a) { return typeof a === 'string' ? { do: a } : a; }
W.checkSteps = function (M, steps, where, preset) {   // the contract of a list of steps (a preset's sequence, or a call's steps, whose opens and play check() reads already): plain-words problems
  var out = [], moves = M.behaviour.moves, styles = (W.styles() || {}).list || {};
  var bad = function (k, msg) { out.push({ group: 'steps', field: k, says: where(k) + ': ' + msg }); };
  var mv = function (s, k, a) {
    a = asMove(a); if (!a || typeof a.do !== 'string') return bad(k, 'a move is { do, on?, style? }');
    if (!moves[a.do]) bad(k, 'the widget has no move "' + a.do + '"');
    extraFields(a, W.FIELDS.move).forEach(function (x) { bad(k, unknownSays('the move "' + a.do + '"', x, W.FIELDS.move)); });
    var st = a.style || s.style; if (st && !styles[st]) bad(k, 'no style "' + st + '" (styles: ' + Object.keys(styles).join(', ') + ')');
  };
  (steps || []).forEach(function (s, i) {
    var at = function (k) { return 'step ' + (s.n != null ? s.n : i + 1) + ', ' + k; };
    var w = function (k, msg) { bad(at(k), msg); };
    var fl = W.FIELDS[preset ? 'preset_step' : 'step'];
    extraFields(s, fl).forEach(function (x) { w(x, unknownSays('a ' + (preset ? 'preset\'s ' : '') + 'step', x, fl)); });
    if (s.style && !styles[s.style]) w('style', 'no style "' + s.style + '"');
    if (s.answer_type != null) {
      if (AT.indexOf(s.answer_type) < 0) w('answer_type', '"' + s.answer_type + '" is not a designed answer type (' + AT.join(', ') + ')');
      else if (/^AT-F/.test(s.answer_type) && !atOffered(M, s.answer_type)) w('answer_type', s.answer_type + ' is answered on the picture, and the widget does not offer it (it offers: ' + (Object.keys(M.behaviour.answer_types || {}).join(', ') || 'none') + ')');
    }
    (preset ? ['opens'] : []).concat(W.STEP.lists).forEach(function (k) { if (s[k] == null) return; if (!Array.isArray(s[k])) return w(k, 'a list of moves'); s[k].forEach(function (a) { mv(s, at(k), a); }); });
    if (s.after_wrong != null) {
      if (Array.isArray(s.after_wrong)) s.after_wrong.forEach(function (a) { mv(s, at('after_wrong'), a); });
      else if (W.STEP.words.indexOf(s.after_wrong) < 0) w('after_wrong', '"reply", "stays" or a list of moves');
    }
    if (s.move != null) mv(s, at('move'), s.move);
    if (!preset && Array.isArray(s.after_right) && s.after_right.length && Array.isArray(s.play) && sameMoves(s.after_right, s.play, s.style))
      w('after_right', 'holds the same moves as play (' + s.play.map(function (a) { a = asMove(a) || {}; return a.do + (a.on ? ':' + a.on : ''); }).join(', ') + '). after_right is only what is added after a right answer: play already plays these moves (a player playing both plays them twice). Leave after_right out, or list only the moves added after play');
  });
  return out;
};

/* ---------- variations: presets (behaviour.variations) ---------- */
/* A variation fixes some inputs, lets the question change a few (only to the values it lists), may offer one choice (`choose`:
   each option sets inputs and the steps), and gives the steps. W.variation(M, id) reads one; W.fromVariation(M, id, pick) makes
   the call's inputs and sequence; W.checkVariation(call, M) refuses what the variation does not allow. */
function vlist(M) { return ((M.behaviour || {}).variations || {}).list || []; }
W.variations = vlist;
W.variation = function (M, id) { return vlist(M).find(function (v) { return v.id === id; }) || null; };
function vmerge(a, b) { Object.keys(b || {}).forEach(function (g) { a[g] = a[g] || {}; Object.keys(b[g]).forEach(function (k) { a[g][k] = JSON.parse(JSON.stringify(b[g][k])); }); }); return a; }
W.fromVariation = function (M, id, pick, keep) {   // keep: the inputs the question already changed (only those the variation lets it change survive)
  var v = W.variation(M, id); if (!v) return null;
  var o = v.choose ? v.choose.options[pick || v.choose.default] : null, inp = vmerge({}, v.start_with);
  if (keep) Object.keys(v.change || {}).forEach(function (k) { var c = v.change[k], x = valueOf({ widget: M.widget, inputs: keep }, k); if (x !== undefined && !(c.values && c.values.indexOf(x) < 0) && !(c.min != null && x < c.min) && !(c.max != null && x > c.max)) { var g = groupOf(M, k); if (g) { inp[g] = inp[g] || {}; inp[g][k] = x; } } });
  vmerge(inp, v.fixed); if (o) vmerge(inp, o.inputs);
  return { inputs: inp, sequence: JSON.parse(JSON.stringify((o && o.sequence) || v.sequence || [])), pick: v.choose ? (pick || v.choose.default) : null };
};
function groupOf(M, k) { for (var g in M.inputs) { var grp = M.inputs[g]; if (grp && grp.fields && grp.fields[k]) return g; } return null; }
W.checkVariation = function (call, M) {
  var v = W.variation(M, call.variation), out = [], bad = function (k, msg) { out.push({ group: 'variation', field: k, says: msg }); };
  if (!v) return [{ group: 'variation', field: 'variation', says: 'the widget has no variation called "' + call.variation + '"' }];
  var I = call.inputs || {}, fixed = {}, chosen = {};
  Object.keys(v.fixed || {}).forEach(function (g) { Object.keys(v.fixed[g]).forEach(function (k) { fixed[k] = v.fixed[g][k]; }); });
  if (v.choose) Object.keys(v.choose.options).forEach(function (op) { var oi = v.choose.options[op].inputs || {}; Object.keys(oi).forEach(function (g) { Object.keys(oi[g]).forEach(function (k) { (chosen[k] = chosen[k] || []).push(JSON.stringify(oi[g][k])); }); }); });
  Object.keys(I).forEach(function (g) { Object.keys(I[g] || {}).forEach(function (k) {
    var x = I[g][k], c = (v.change || {})[k];
    if (k in fixed) { if (JSON.stringify(x) !== JSON.stringify(fixed[k])) bad(k, v.label + ' fixes ' + k + '; the question cannot change it'); return; }
    if (k in chosen) { if (chosen[k].indexOf(JSON.stringify(x)) < 0) bad(k, v.label + ': ' + k + ' comes from its choice of ' + v.choose.label.toLowerCase() + ' (' + Object.keys(v.choose.options).map(function (op) { return v.choose.options[op].label; }).join(', ') + ')' + (v.limits ? '. ' + v.limits : '')); return; }
    var sw = (v.start_with || {})[g] || {}; if (!c && k in sw && JSON.stringify(sw[k]) === JSON.stringify(x)) return;   // a default the preset sets, unchanged
    if (!c) { bad(k, v.label + ' does not let a question set ' + k); return; }
    if (c.values && c.values.indexOf(x) < 0) bad(k, v.label + ': ' + k + ' must be one of ' + c.values.join(', '));
    if ((c.min != null && x < c.min) || (c.max != null && x > c.max)) bad(k, v.label + ': ' + k + ' must be ' + c.min + ' to ' + c.max + (v.limits ? '. ' + v.limits : ''));
  }); });
  Object.keys(fixed).forEach(function (k) { if (valueOf(call, k) === undefined) bad(k, v.label + ' needs ' + k + ' = ' + JSON.stringify(fixed[k])); });
  var seqs = [v.sequence || []]; if (v.choose) Object.keys(v.choose.options).forEach(function (op) { if (v.choose.options[op].sequence) seqs.push(v.choose.options[op].sequence); });
  seqs.forEach(function (sq) { W.checkSteps(M, sq, function (k) { return v.label + ' (the preset), ' + k; }, true).forEach(function (p) { out.push({ group: 'variation', field: p.field, says: p.says }); }); });
  var ats = {}; seqs.forEach(function (sq) { sq.forEach(function (s) { if (s.answer_type) ats[s.answer_type] = 1; }); });
  if (Object.keys(ats).length) (call.steps || []).forEach(function (s) { if (s.answer_type && !ats[s.answer_type]) bad('answer_type', v.label + ': step ' + s.n + ' is answered in ' + s.answer_type + ', which the preset does not use (it uses ' + Object.keys(ats).join(', ') + ')'); });
  return out;
};

/* ---------- the pictures a call carries (28 Nov 2026) ----------
   The steps' picture is the call itself. On your own's (call.own) and each picture option (call.options[i]) are drawn as calls of
   their own on the same widget: their inputs, and the moves played on them (On your own's reply, so a value worked out from a move
   is worked out the same way), never the steps'. */
function movesOf(lists) { var o = []; (lists || []).forEach(function (l) { (Array.isArray(l) ? l : []).forEach(function (a) { o.push(a); }); }); return o; }
W.picture = function (call, which) {
  if (which == null || which === 'steps') return call;
  var base = { widget: call.widget, uses: call.uses, style: call.style };
  if (which === 'own') {
    if (!call.own) return call;
    var replay = movesOf(call.own_reply);
    return Object.assign(base, { inputs: call.own.inputs || {}, steps: call.own.steps || (replay.length ? [{ n: 1, opens: [], play: replay }] : []), see_it_done: [] });
  }
  var o = (call.options || [])[which];
  return o ? Object.assign(base, { inputs: o.inputs || {}, steps: o.rest ? [{ n: 1, opens: [], play: o.rest }] : [], see_it_done: [] }) : null;
};

/* ---------- 1. check: inside the lists? ---------- */
/* ---------- colours: the question's own, drawn in the kit's hues (Admin, 28 Nov 2026: "the widget is used when specifics are not given") ----------
   A group's or a whole's colour may be any colour word or hex the question gives. The widget's list (grape, gold, pink, teal, azure) is only the
   order used when the question gives none. Books' drawings paint the kit's five hues (each a Content Canvas token, light and dark), so a colour
   outside them is drawn in the nearest one, and W.notes says so. Green and red are drawn too (green as teal, red as pink), with a note for
   Design: they may clash with the right / wrong marking, which the drawing still shows. Anything that is not a colour is refused. */
var KIT_HUE = { gold: 95, azure: 220, teal: 190, grape: 320, pink: 350 };
var COLOUR_WORD = { yellow: 'gold', orange: 'gold', amber: 'gold', golden: 'gold', brown: 'gold', olive: 'gold', saffron: 'gold', cream: 'gold',
  purple: 'grape', violet: 'grape', lilac: 'grape', lavender: 'grape', mauve: 'grape', plum: 'grape', indigo: 'azure',
  rose: 'pink', magenta: 'pink', red: 'pink', maroon: 'pink', crimson: 'pink', scarlet: 'pink', coral: 'pink',
  blue: 'azure', navy: 'azure', sky: 'azure', 'sky blue': 'azure', 'light blue': 'azure', 'dark blue': 'azure', 'royal blue': 'azure',
  cyan: 'teal', turquoise: 'teal', aqua: 'teal', green: 'teal', 'light green': 'teal', 'dark green': 'teal', lime: 'teal', mint: 'teal' };
var CLASH = /^(green|light green|dark green|lime|red|maroon|crimson|scarlet)$/;
function hexHue(h) {   // '#rgb' or '#rrggbb' -> [hue 0-360, saturation 0-1]
  var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(h); if (!m) return null; var x = m[1].length === 3 ? m[1].split('').map(function (c) { return c + c; }).join('') : m[1];
  var r = parseInt(x.slice(0, 2), 16) / 255, g = parseInt(x.slice(2, 4), 16) / 255, b = parseInt(x.slice(4, 6), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return [0, 0]; var hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hh * 60 + 360) % 360, d / (1 - Math.abs(mx + mn - 1) || 1)];
}
/* W.hueOf(colour) -> { hue: the kit hue it is drawn in, note?: why it is not the question's own } or null when it is not a colour */
W.hueOf = function (c) {
  if (typeof c !== 'string' || !c.trim()) return null; var w = c.trim().toLowerCase();
  if (KIT_HUE[w] != null) return { hue: w };
  if (COLOUR_WORD[w]) return { hue: COLOUR_WORD[w], note: CLASH.test(w) ? '"' + c + '" may clash with the right / wrong marking (green and red mean right and wrong): drawn as the kit\'s ' + COLOUR_WORD[w] + ', a point for Design' : '"' + c + '" is drawn as the kit\'s ' + COLOUR_WORD[w] + ' (the drawing paints the kit\'s five hues)' };
  var hs = hexHue(w); if (!hs) return null;
  if (hs[1] < 0.15) return { hue: 'azure', note: c + ' is a grey: drawn as the kit\'s azure (the drawing paints the kit\'s five hues)' };
  var near = Object.keys(KIT_HUE).sort(function (a, b) { var da = Math.abs(((hs[0] - KIT_HUE[a]) + 540) % 360 - 180), db = Math.abs(((hs[0] - KIT_HUE[b]) + 540) % 360 - 180); return da - db; })[0];
  var clash = (hs[0] >= 75 && hs[0] <= 165) || hs[0] >= 345 || hs[0] <= 15; if (hs[0] >= 75 && hs[0] <= 165) near = 'teal';
  return { hue: near, note: clash ? c + ' is a green or a red and may clash with the right / wrong marking: drawn as the kit\'s ' + near + ', a point for Design' : c + ' is drawn as the kit\'s ' + near + ' (the drawing paints the kit\'s five hues)' };
};
function colourWords(v, at) {   // every `colour` / `hue` value inside a json input: [where, value]
  var out = []; at = at || '';
  if (Array.isArray(v)) v.forEach(function (x, i) { out = out.concat(colourWords(x, at + '[' + i + ']')); });
  else if (v && typeof v === 'object') Object.keys(v).forEach(function (k) { if ((k === 'colour' || k === 'hue') && v[k] != null) out.push([(at ? at + '.' : '') + k, v[k]]); else out = out.concat(colourWords(v[k], (at ? at + '.' : '') + k)); });
  return out;
}
function colourSites(call, M) {   // every colour the call gives: [group, field, label, colour]
  var out = []; GROUPS.forEach(function (g) { var vals = (call.inputs || {})[g] || {}, spec = ((M.inputs[g] || {}).fields) || {};
    Object.keys(vals).forEach(function (k) { var f = spec[k], v = vals[k]; if (!f) return;
      if (f.type === 'colours') Object.keys(v || {}).forEach(function (id) { out.push([g, k, id + "'s colour", v[id]]); });
      if (f.type === 'groups' && Array.isArray(v)) v.forEach(function (o, gi) { if (o && o.colour != null) out.push([g, k, 'group ' + (gi + 1) + "'s colour", o.colour]); }); }); });
  return out;
}
/* W.notes(call): what the call asks that the drawing draws another way (a colour outside the kit's hues, green or red). Never a refusal:
   Widget.check stays the list of problems; these are for the maker and Design */
W.notes = function (call) {
  var M = man(call.widget); if (!M) return [];
  var pics = [call]; if (call.own) pics.push(W.picture(call, 'own')); (call.options || []).forEach(function (o, i) { pics.push(W.picture(call, i)); });
  var out = [], seen = {}; pics.forEach(function (c) { colourSites(c, M).forEach(function (x) { var h = W.hueOf(x[3]); if (h && h.note && !seen[x[2] + x[3]]) { seen[x[2] + x[3]] = 1; out.push({ group: x[0], field: x[1], says: x[2] + ': ' + h.note }); } }); });
  return out;
};

W.check = function (call) {
  var out = W.unknownFields(call, 'call', 'the call').concat(checkOne(call)), M = man(call.widget);
  /* the widget by its ID (CBFDW01 …, migration 0059), the drawing underneath in `widget` (VM-n); a call written before the IDs names
     none, and qsandbox/form_gen/check_items.py asks it of every new one (WIDGET.2, OWN.18) */
  if (call.widget_id != null && !/^CB[A-Z]{2,6}W\d{2}$/.test(String(call.widget_id))) out.push({ group: 'call', field: 'widget_id', says: 'widget_id: a widget\'s ID like CBFDW01, not "' + call.widget_id + '"' });
  if (!M) return out;
  if (call.own != null) out = out.concat(W.unknownFields(call.own, 'own', 'own (On your own\'s picture)'));
  if (call.options != null && !Array.isArray(call.options)) out.push({ group: 'options', field: 'options', says: 'options: a list of picture options' });
  (Array.isArray(call.options) ? call.options : []).forEach(function (o, i) { out = out.concat(W.unknownFields(o, 'option', 'picture option ' + (i + 1))); });
  var add = function (where) { return function (p) { out.push({ group: p.group, field: p.field, says: where + ': ' + p.says }); }; };
  if (call.own) checkOne(W.picture(call, 'own')).forEach(add('On your own\'s picture'));
  (call.options || []).forEach(function (o, i) { if (!o || typeof o.where !== 'string') out.push({ group: 'options', field: 'where', says: 'picture option ' + (i + 1) + ': where in the words it goes (e.g. options[0])' });
    checkOne(W.picture(call, i)).forEach(add('picture option ' + (i + 1) + ' (' + (o && o.where) + ')')); });
  var moves = M.behaviour.moves;
  [['own_reply', 'On your own\'s reply, part '], ['told', 'told line ']].forEach(function (p) {
    if (call[p[0]] != null && !Array.isArray(call[p[0]])) return out.push({ group: 'behaviour', field: p[0], says: p[0] + ': one list of moves per ' + (p[0] === 'told' ? 'line' : 'part') });
    (call[p[0]] || []).forEach(function (l, i) { if (!Array.isArray(l)) return out.push({ group: 'behaviour', field: p[0], says: p[1] + (i + 1) + ': a list of moves' });
      l.forEach(function (a) { if (!moves[a.do]) out.push({ group: 'behaviour', field: a.do, says: p[1] + (i + 1) + ': the widget has no move "' + a.do + '"' });
        extraFields(a, W.FIELDS.move).forEach(function (x) { out.push({ group: 'behaviour', field: x, says: p[1] + (i + 1) + ': ' + unknownSays('the move "' + a.do + '"', x, W.FIELDS.move) }); }); }); });
  });
  var pg = call.playground;
  if (pg) {
    var P = (M.behaviour.playground || {}).forms || {}, f = P[pg.form];
    if (!f) out.push({ group: 'playground', field: 'form', says: 'the widget offers no Playground "' + pg.form + '" (it offers: ' + (Object.keys(P).join(', ') || 'none') + ')' });
    ['do', 'learn'].forEach(function (k) { if (!String(pg[k] || '').trim()) out.push({ group: 'playground', field: k, says: 'the Playground needs its words: ' + k }); });
    if (f) Object.keys(pg).forEach(function (k) { if (['form', 'do', 'learn'].indexOf(k) < 0 && (f.takes || []).indexOf(k) < 0) out.push({ group: 'playground', field: k, says: 'the ' + pg.form + ' Playground takes no ' + k }); });
    if (f && f.moves) checkCanvas(call, M, pg, f).forEach(function (p) { out.push(p); });
  }
  return out;
};
/* a canvas Playground (Admin, 28 Nov 2026; behaviour.playground.forms.canvas): its moves, each one the form offers in the call's layout,
   in a shape it takes ({do, how?, dots?}); a pick needs the printed lines, a fold or a turn a line move before it */
function checkCanvas(call, M, pg, f) {
  var out = [], bad = function (k, s) { out.push({ group: 'playground', field: k, says: 'the canvas Playground: ' + s }); };
  var lay = valueOf(call, 'layout') || 'wholes', per = f.per_layout || {}, can = per[lay] || (lay === 'one whole' ? null : per['other layouts']) || [];
  if (!Array.isArray(pg.moves) || !pg.moves.length) { bad('moves', 'needs its moves, a list of {do, how?} (it offers: ' + Object.keys(f.moves).join(', ') + ')'); return out; }
  var line = false;
  pg.moves.forEach(function (m, i) {
    var w = 'move ' + (i + 1) + ' ';
    if (!m || typeof m !== 'object' || !f.moves[m.do]) return bad('moves', w + '"' + (m && m.do) + '" is not a canvas move (it offers: ' + Object.keys(f.moves).join(', ') + ')');
    if (can.indexOf(m.do) < 0) bad('moves', w + '"' + m.do + '" is not offered in the ' + lay + ' layout' + (can.length ? ' (it offers: ' + can.join(', ') + ')' : ' (none is)'));
    Object.keys(m).forEach(function (k) { if (['do', 'how', 'dots'].indexOf(k) < 0 || (k !== 'do' && m.do !== 'line')) bad('moves', w + '"' + m.do + '" takes no ' + k); });
    if (m.do === 'line') {
      var hw = f.moves.line.how || {}; if (m.how != null && !hw[m.how]) bad('moves', w + 'a line is drawn by ' + Object.keys(hw).join(' or ') + ', not "' + m.how + '"');
      if (m.how === 'pick' && !(Array.isArray(valueOf(call, 'line_choices')) && valueOf(call, 'line_choices').length)) bad('moves', w + 'a line picked needs the printed lines (maths.line_choices)');
      if (m.dots != null && !(Array.isArray(m.dots) && m.dots.every(function (q) { return Array.isArray(q) && q.length === 2 && q.every(isFinite); }))) bad('moves', w + 'dots: a list of [x, y]');
      line = true;
    } else if (!line) bad('moves', w + '"' + m.do + '" needs a line move before it (the line it is played on)');
  });
  if (valueOf(call, 'shape') !== 'drawn' || !valueOf(call, 'outline')) bad('moves', 'it plays on a drawn shape with its own outline (visual.shape drawn, visual.outline)');
  return out;
}
function checkOne(call) {
  var M = man(call.widget), A = W.adapter(call.widget), out = [];
  if (!M) return [{ group: 'widget', field: 'widget', says: 'no widget called "' + call.widget + '"' }];
  var bad = function (g, k, msg) { out.push({ group: g, field: k, says: msg }); };
  var I = call.inputs || {}, m = I.maths || {}, n = partCount(m, valueOf(call, 'shape')), owners = (m.owners || []).map(function (o) { return o.id; });
  Object.keys(I).forEach(function (g) {
    if (GROUPS.indexOf(g) < 0) return bad(g, g, 'there is no input group called "' + g + '"');
    var spec = (M.inputs[g] || {}).fields || {}, vals = I[g] || {};
    Object.keys(vals).forEach(function (k) {
      var f = spec[k], v = vals[k];
      if (!f) return bad(g, k, 'the widget has no ' + g + ' input called "' + k + '"');
      if (!applies(M, f, call)) return bad(g, k, f.label + ' does not apply here');
      var mx = f.max_when ? (f.max_when[valueOf(call, f.max_by || 'shape')] || f.max) : f.max;
      if (f.type === 'enum' && f.values.indexOf(v) < 0) bad(g, k, f.label + ' must be one of: ' + f.values.join(', ') + ' (got "' + v + '")');
      if (f.type === 'enums' && !(Array.isArray(v) && v.every(function (x) { return f.values.indexOf(x) >= 0; }))) bad(g, k, f.label + ': each must be one of ' + f.values.join(', '));
      if ((f.type === 'int' || f.type === 'number') && !(typeof v === 'number' && (f.min == null || v >= f.min) && (mx == null || v <= mx) && (f.type !== 'int' || v % 1 === 0))) bad(g, k, f.label + ' must be ' + (f.min != null ? f.min : '') + ' to ' + (mx != null ? mx : '') + ' (got ' + JSON.stringify(v) + ')');
      if (f.type === 'bool' && typeof v !== 'boolean') bad(g, k, f.label + ' must be yes or no');
      if (f.type === 'text' && (typeof v !== 'string' || (f.max_letters && v.length > f.max_letters))) bad(g, k, f.label + ': text' + (f.max_letters ? ' of at most ' + f.max_letters + ' letters' : ''));
      if (f.type === 'parts' && n && !(Array.isArray(v) ? v.every(function (x) { return x >= 0 && x < n; }) : v >= 0 && v <= n)) bad(g, k, f.label + ': parts are counted 0 to ' + (n - 1));
      if (f.type === 'parts' && !(Array.isArray(v) ? v.every(function (x) { return typeof x === 'number'; }) : typeof v === 'number')) bad(g, k, f.label + ': parts are numbers counted from 0, or how many, not text');
      if (f.type === 'fraction' && !(Array.isArray(v) && v.length === 2 && v[0] >= 0 && v[1] >= 1)) bad(g, k, f.label + ': a fraction [top, bottom]');
      if (f.type === 'owners') {
        if (!Array.isArray(v) || (f.max && v.length > f.max)) return bad(g, k, 'at most ' + f.max + ' owners');
        var seen = {}; v.forEach(function (o) { extraFields(o, W.FIELDS.owner).forEach(function (x) { bad(g, k, unknownSays('owner "' + o.id + '"', x, W.FIELDS.owner)); });
          if (!/^[a-z][a-z0-9_-]*$/.test(o.id || '') || o.id === 'rest') bad(g, k, 'owner id "' + o.id + '" must be a lower-case word, not "rest"');
          (o.parts || []).forEach(function (p) { if (typeof p !== 'number') bad(g, k, o.id + ' has part ' + JSON.stringify(p) + ': a part is a number counted from 0, not text'); if (n && !(p >= 0 && p < n)) bad(g, k, o.id + ' has part ' + p + ', but parts are counted 0 to ' + (n - 1)); if (seen[p]) bad(g, k, 'part ' + p + ' belongs to two owners'); seen[p] = 1; }); });
      }
      if (f.type === 'colours') Object.keys(v || {}).forEach(function (id) { if (!W.hueOf(v[id])) bad(g, k, id + "'s colour: a colour word or a hex (#rrggbb); with none given the widget uses " + f.values.join(', ')); });   // the question's own colour (28 Nov 2026); W.notes says how it is drawn
      if (f.type === 'groups') {
        if (!Array.isArray(v) || (f.max && v.length > f.max)) return bad(g, k, 'at most ' + f.max + ' groups');
        var seenG = {}; v.forEach(function (o, gi) {
          extraFields(o, W.FIELDS.group).forEach(function (x) { bad(g, k, unknownSays('group ' + (gi + 1), x, W.FIELDS.group)); });
          if (o.colour != null && !W.hueOf(o.colour)) bad(g, k, 'group ' + (gi + 1) + "'s colour: a colour word or a hex (#rrggbb); with none given the widget uses " + (f.colours || []).join(', '));   // the question's own colour (28 Nov 2026); W.notes says how it is drawn
          if (o.words != null && (typeof o.words !== 'string' || o.words.length > 14)) bad(g, k, 'group ' + (gi + 1) + ': words, at most 14 letters (the room a label has on its part in the drawing, MO-10)');
          if (o.count != null) { if (!(o.count % 1 === 0 && o.count >= 1 && (!n || o.count <= n))) bad(g, k, 'group ' + (gi + 1) + ': how many must be 1 to ' + (n || 'the parts')); if (o.parts) bad(g, k, 'group ' + (gi + 1) + ': its parts, or how many (any that many), not both'); return; }
          if (!Array.isArray(o.parts) || !o.parts.length) bad(g, k, 'group ' + (gi + 1) + ' needs its parts, or how many (any that many)');
          (o.parts || []).forEach(function (p) { if (typeof p !== 'number') bad(g, k, 'group ' + (gi + 1) + ' has part ' + JSON.stringify(p) + ': a part is a number counted from 0, not text (30 Nov 2026, Design)'); if (n && !(p >= 0 && p < n)) bad(g, k, 'group ' + (gi + 1) + ' has part ' + p + ', but parts are counted 0 to ' + (n - 1)); if (seenG[p]) bad(g, k, 'part ' + p + ' is in two groups'); seenG[p] = 1; }); });
      }
      if (f.type === 'group-ids') (v || []).forEach(function (id) { var gi = /^g(\d+)$/.exec(id); if (!gi || +gi[1] < 1 || +gi[1] > ((m.groups || []).length)) bad(g, k, '"' + id + '" is not a group (g1 to g' + (m.groups || []).length + ')'); });
      if (f.type === 'owner-ids') (v || []).forEach(function (id) { if (owners.indexOf(id) < 0) bad(g, k, '"' + id + '" is not an owner'); });
      if (f.type === 'json') colourWords(v).forEach(function (c) { if (!W.hueOf(c[1])) bad(g, k, f.label + ': ' + c[0] + ' "' + c[1] + '" is not a colour (a colour word or a hex, #rrggbb)'); });   // a colour inside a list (row_wholes' groups, 28 Nov 2026)
      if (f.type === 'places' && !(Array.isArray(v) && v.every(function (x, i) { return typeof x === 'number' && (i === 0 || x > v[i - 1]); }))) bad(g, k, f.label + ': rising numbers');
    });
  });
  var moves = M.behaviour.moves, styles = W.styles().list;
  if (call.steps != null && !Array.isArray(call.steps)) bad('behaviour', 'steps', 'steps: a list of steps');
  if (call.see_it_done != null && !Array.isArray(call.see_it_done)) bad('behaviour', 'see_it_done', 'see_it_done: one list of moves per card');
  (Array.isArray(call.steps) ? call.steps : []).concat((Array.isArray(call.see_it_done) ? call.see_it_done : []).map(function (c, i) { return { n: 'card ' + (i + 1), play: c, card: true }; })).forEach(function (s) {
    if (!s || typeof s !== 'object') return bad('behaviour', 'steps', 'a step is { n, opens, play, ... }');
    ['opens', 'play'].forEach(function (k) { if (s[k] != null && !Array.isArray(s[k])) bad('behaviour', k, (s.card ? s.n : 'step ' + s.n + ', ' + k) + ': a list of moves'); });
    (Array.isArray(s.opens) ? s.opens : []).concat(Array.isArray(s.play) ? s.play : []).forEach(function (a) {
      if (!a || typeof a !== 'object' || typeof a.do !== 'string') return bad('behaviour', 'move', 'step ' + s.n + ': a move is { do, on?, style? }');
      var mv = moves[a.do]; if (!mv) return bad('behaviour', a.do, 'step ' + s.n + ': the widget has no move "' + a.do + '"');
      if (a.style && !styles[a.style]) bad('behaviour', a.do, 'step ' + s.n + ': no style "' + a.style + '"');
      extraFields(a, W.FIELDS.move).forEach(function (x) { bad('behaviour', x, 'step ' + s.n + ': ' + unknownSays('the move "' + a.do + '"', x, W.FIELDS.move)); });
    });
  });
  if (call.style && !styles[call.style]) bad('behaviour', 'style', 'no style "' + call.style + '"');
  W.checkSteps(M, call.steps || [], function (k) { return k; }).forEach(function (p) { out.push(p); });
  if (A && A.check) A.check(call, M).forEach(function (p) { out.push(p); });
  if (call.variation) W.checkVariation(call, M).forEach(function (p) { out.push(p); });
  if (A && window.VModels) {   // the drawing's own limits, last: anything the lists let through but the drawing cannot draw
    var pre = out.length, r = null, errs = null;
    try { r = A.route(call, M); errs = VModels.validate(r.limits || r.model, A.values(call, r, M)); } catch (e) { if (!pre) bad('drawing', 'route', e.message); r = null; }
    if (r && errs && errs.length && !pre) errs.forEach(function (e) { bad('drawing', r.model, 'the drawing (' + r.model + ') refuses: ' + e); });
    if (r && errs && !errs.length) knownMoves(call, M, A, r).forEach(function (p) { out.push(p); });
  }
  return out;
};
/* every move the picture plays maps, through the adapter's id(), to a move its routed drawing knows (28 Nov 2026): the drawing's own
   list (its Play-all script ids, and api.knows for the ids it plays outside that script), read by mounting it once off screen. A move
   the drawing does not know plays nothing. Runs only where a page can draw (a document and VModels.mount); else it says nothing. */
function picMoves(call) {   // [where, move] for every move this picture plays: its steps (opens, play, after_right, after_wrong, extra), its cards, the told lines
  var o = [], add = function (w, l) { (Array.isArray(l) ? l : []).forEach(function (a) { a = asMove(a); if (a && typeof a.do === 'string') o.push([w, a]); }); };
  (Array.isArray(call.steps) ? call.steps : []).forEach(function (s) { if (!s) return; ['opens', 'play', 'after_right', 'extra'].forEach(function (k) { add('step ' + s.n + ', ' + k, s[k]); }); if (Array.isArray(s.after_wrong)) add('step ' + s.n + ', after_wrong', s.after_wrong); });
  (Array.isArray(call.see_it_done) ? call.see_it_done : []).forEach(function (c, i) { add('card ' + (i + 1), c); });
  (Array.isArray(call.told) ? call.told : []).forEach(function (l, i) { add('told line ' + (i + 1), l); });
  return o;
}
function offHost() { var h = document.createElement('div'); h.className = 'cc-theme'; h.style.cssText = 'position:absolute;left:-9999px;top:0;width:640px;height:420px'; document.body.appendChild(h); return h; }
function mountOff(call, M, A, r) {
  var h = offHost(), spec = { model: r.model, values: A.values(call, r, M), renderer: 'canvas' }; if (r.variant) spec.variant = r.variant;
  return { host: h, api: VModels.mount(h, spec, window.__VM_CAT) };
}
function knownMoves(call, M, A, r) {
  if (typeof document === 'undefined' || !document.body || !VModels.mount) return [];
  var out = [], m = null, list = picMoves(call); if (!list.length) return out;
  try {
    m = mountOff(call, M, A, r); var api = m.api, sid = ((api.model || {}).script || []).map(function (x) { return x.id; });
    var seen = {}; list.forEach(function (x) { var id = A.id(x[1], r, M); if (!id || seen[x[0] + id]) return; seen[x[0] + id] = 1;
      if (sid.indexOf(id) < 0 && !(api.knows && api.knows(id))) out.push({ group: 'drawing', field: x[1].do, says: x[0] + ': the move "' + x[1].do + (x[1].on ? ':' + x[1].on : '') + '" is the drawing\'s "' + id + '", which the drawing (' + r.model + (r.variant ? ' ' + r.variant : '') + ') does not play' });
      /* fault #3 (cut-over, 1 Dec 2026): a move the drawing plays by its kind is also asked whether its target names something there (api.canPlay) */
      else if (sid.indexOf(id) < 0 && api.canPlay && !api.canPlay(id)) out.push({ group: 'drawing', field: x[1].do, says: x[0] + ': the move "' + x[1].do + (x[1].on ? ':' + x[1].on : '') + '" names "' + (x[1].on || '') + '", which the drawing (' + r.model + (r.variant ? ' ' + r.variant : '') + ') has nothing called' }); });
  } catch (e) { out.push({ group: 'drawing', field: 'mount', says: 'the drawing (' + r.model + ') could not be mounted to read its moves: ' + e.message }); }
  if (m && m.host) m.host.remove();
  return out;
}

/* ---------- taps: every key a question's tap input names is a thing its picture can be tapped on (28 Nov 2026) ----------
   W.checkTaps(call, item) -> Promise<[problem]>. item is the question's words (steps[i].input, respond): each tap input (tap_model,
   tap_picture) names keys in `accept` and `within`. A key is checked on the picture the child taps: a step's on the steps' picture as
   that step opens (the earlier steps and its opens played at once), On your own's part k on its picture after the replies of the parts
   before it. The drawing says what a key is
   (api.pickEls), or the drawn thing that carries it ([data-key]). A count (`accept: 2`) names no key. Needs a page that draws. */
function tapKeys(inp) {
  var ks = [], add = function (k) { if (typeof k === 'string') k.split('|').forEach(function (x) { if (x !== '') ks.push(x); }); };
  [].concat(inp.within || []).forEach(add);
  if (inp.accept != null && typeof inp.accept !== 'number') [].concat(inp.accept).forEach(function (a) { [].concat(a).forEach(add); });
  return ks.filter(function (k, i) { return ks.indexOf(k) === i; });
}
function hasKey(host, api, k) {
  if (api.pickEls) { var e = api.pickEls(k); if (e && e.length) return true; }
  return !!host.querySelector('[data-key="' + (window.CSS && CSS.escape ? CSS.escape(k) : k) + '"]');
}
W.checkTaps = function (call, item) {
  var M = man(call.widget), A = W.adapter(call.widget); item = item || {};
  if (!M || !A || typeof document === 'undefined' || !window.VModels || !VModels.mount) return Promise.resolve([]);
  var jobs = [];
  (item.steps || []).forEach(function (s, i) { var inp = s && s.input; if (inp && /^tap_/.test(inp.type || '')) jobs.push({ where: 'step ' + (i + 1), pic: call, upTo: (call.steps || [])[i], inp: inp }); });
  [].concat(item.respond || []).forEach(function (p, i, all) { if (p && /^tap_/.test(p.type || '')) jobs.push({ where: 'On your own' + (all.length > 1 ? ', part ' + (i + 1) : ''), pic: W.picture(call, 'own'), inp: p, replies: movesOf((call.own_reply || []).slice(0, i)) }); });
  var out = [];
  return jobs.reduce(function (pr, j) { return pr.then(function () {
    var ks = tapKeys(j.inp); if (!ks.length) return;
    var host = offHost(), w;
    try { w = W.mount(host, j.pic, { drawnBy: 'canvas' }); } catch (e) { host.remove(); out.push({ group: 'taps', field: j.where, says: j.where + ': the picture could not be drawn to read its taps: ' + e.message }); return; }
    var s = j.upTo, before = s ? (s.n > 1 ? w.replayTo(s.n - 1, 'instant') : Promise.resolve()).then(function () { return w.playActions(Array.isArray(s.opens) ? s.opens : [], 'instant'); })
      : (j.replies && j.replies.length ? w.playActions(j.replies, 'instant') : Promise.resolve());   // On your own's part k: the replies of the parts before it played
    return Promise.race([before, new Promise(function (r) { setTimeout(r, 8000); })]).catch(function () {}).then(function () {
      var miss = ks.filter(function (k) { return !hasKey(host, w.api, k); });
      if (miss.length) out.push({ group: 'taps', field: j.where, says: j.where + ' (' + j.inp.type + '): ' + miss.map(function (k) { return '"' + k + '"'; }).join(', ') + (miss.length > 1 ? ' are' : ' is') + ' not a thing the picture (' + w.route.model + (w.route.variant ? ' ' + w.route.variant : '') + ') can be tapped on' });
      host.remove();
    });
  }); }, Promise.resolve()).then(function () { return out; });
};

/* ---------- 2. fit: does the widget meet the question's needs? ---------- */
var ART = { pizza: 'pizza', cake: 'cake', dhokla: 'dhokla', chocolate: 'chocolate', roti: 'roti', chapati: 'chapati', chikki: 'chikki', barfi: 'barfi', paper: 'paper' };
W.fit = function (call, wants) {
  var M = man(call.widget), rows = [], probs = W.check(call);
  rows.push({ need: 'Every input and move is in the widget\'s lists', ok: !probs.length, says: probs.length ? probs.map(function (p) { return p.says; }).join('; ') : 'yes' });
  var acts = {}; (call.steps || []).forEach(function (s) { (s.play || []).forEach(function (a) { acts[a.do] = 1; }); });
  rows.push({ need: 'Moves it plays', ok: Object.keys(acts).every(function (a) { return !!M.behaviour.moves[a]; }), says: Object.keys(acts).join(', ') || 'none' });
  var F = M.inputs.visual && M.inputs.visual.fields && M.inputs.visual.fields.texture;
  if (wants && F) {
    var drawn = F.drawn || F.values, mat = valueOf(call, 'texture') || 'plain', art = ART[wants], need = 'Draw it as "' + wants + '"';
    if (!art) rows.push({ need: need, ok: false, gap: true, who: 'Design', says: 'The widget has no ' + wants + ' texture; drawn as ' + mat + '. A new texture for the widget (Design), not a change to the question.' });
    else if (art !== mat) rows.push({ need: need, ok: false, gap: true, who: 'question', says: 'The widget takes "' + art + '", but this question sends "' + mat + '". One input to change in the question: visual.texture = ' + art + (drawn.indexOf(art) < 0 ? ' (and Design still has to draw it: today it would draw plain).' : '.') });
    else if (drawn.indexOf(art) < 0) rows.push({ need: need, ok: false, gap: true, who: 'Design', says: 'The question asks for ' + art + ' and the widget takes it, but it draws plain today: Design adds the look once, and this question gets it with no change.' });
    else rows.push({ need: need, ok: true, says: 'yes, drawn as ' + mat });
  }
  return rows;
};

/* ---------- 3. styles, then mount ---------- */
function withStyle(style, fn) {
  var s = W.styles().list[style || 'standard'] || W.styles().list.standard, r = s.rate, prev = VMoves.forcedValue();
  if (r === 0) VMoves.setReduced(true); else { VMoves.setReduced(prev); VMoves.rate(r); }
  var done = function () { VMoves.rate(1); VMoves.setReduced(prev); };
  return Promise.resolve().then(fn).then(function (x) { done(); return x; }, function (e) { done(); throw e; });
}
W.withStyle = withStyle;
/* which drawing: the manifest's drawn_by (a merged widget has one per layout: "one whole", "other layouts"). Content Canvas draws every
   model (3 Dec 2026); a models entry naming one drawing is still read, and 'relay', the old name, is Content Canvas for one release */
function drawnBy(M, model) {
  var d = M.drawn_by || {}, sets = [d, d['one whole'], d['other layouts']].filter(Boolean), m = sets.map(function (x) { return (x.models || {})[model]; }).filter(Boolean)[0];
  return m || d.default || 'canvas';
}
W.mount = function (host, call, opts) {
  opts = opts || {}; var M = man(call.widget), A = W.adapter(call.widget);
  if (!M || !A) throw new Error('no widget ' + call.widget);
  var route = A.route(call, M), values = A.values(call, route, M);
  if (M.tool && route.cuts && values && typeof values === 'object' && !Array.isArray(values)) values.tool = M.tool;   // a version of a widget may fix the cutting tool (Design's call), on a drawing that cuts
  var spec = { model: route.model, values: values, renderer: opts.drawnBy || drawnBy(M, route.model) };
  if (route.variant) spec.variant = route.variant;
  var api = VModels.mount(host, spec, window.__VM_CAT);
  ['w-art-11'].forEach(function (c) { host.classList.toggle(c, M.art_class === c); });   // a version's own looks (widget/art.css)
  if (valueOf(call, 'tappable') === 'none' && api.tapOnly) api.tapOnly(false);   // A5: nothing takes a tap
  var r = host.querySelector('[data-renderer]') || host;
  var ids = function (list) { return (list || []).map(function (a) { return A.id(a, route, M); }).filter(Boolean); };
  return {
    route: route, values: values, api: api, manifest: M,
    drawnBy: (r.getAttribute && r.getAttribute('data-renderer')) || 'canvas',
    knows: function (a) { var id = A.id(a, route, M); return !id || api.knows(id); },
    /* each call is one play (KIT.120), as the player opens one round each step: counts run staggered, a later beat of a kind is shortened */
    playActions: function (list, style) { return withStyle(style || (list && list[0] && list[0].style) || call.style, function () { var V = window.VMoves, on = !!(V && V.play); if (on) V.play({ level: 0 }); var off = function (r) { if (on) V.play(null); return r; }; return Promise.resolve(api.playIds(ids(list))).then(off, function (e) { off(); throw e; }); }); },
    opensOf: function (s) { return Array.isArray(s && s.opens) ? s.opens : []; },
    playStep: function (n, style) { var s = (call.steps || []).find(function (x) { return x.n === n; }), self = this; if (!s) return Promise.resolve(); style = style || s.style; return self.playActions(self.opensOf(s), style).then(function () { return self.playActions(s.play, style); }).then(function () { return self.playActions((s.extra || []).map(asMove), style); }); },
    playAfter: function (n, right, style) {   // the step contract: after a right answer its after_right; after a wrong one its after_wrong moves ('reply' and 'stays' play nothing)
      var s = (call.steps || []).find(function (x) { return x.n === n; }), l = s && (right ? s.after_right : s.after_wrong);
      return Array.isArray(l) && l.length ? this.playActions(l.map(asMove), style || s.style) : Promise.resolve();
    },
    replayTo: function (n, style) { var self = this, lists = (call.steps || []).filter(function (s) { return s.n <= n; }).map(function (s) { return ids(self.opensOf(s).concat(s.play)); }); return withStyle(style || call.style, function () { return api.replaySteps(lists); }); },
    state: function () { return api.state(); }
  };
};
})();
