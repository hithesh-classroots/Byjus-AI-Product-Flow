/* The G4 widgets of Practice V2 on Content Canvas boards (3 Dec 2026). A widget is a Content Canvas composition: the package's parameters
   (site/widget-studio/widget/v2/g4-widgets.json, Admin, 2 Dec 2026) turned into the components of one board (type, variant, values), and a
   question is that board played: its steps are Content Canvas steps (board.schema.json: by, stage, verb, line, do, expect, afterRight,
   afterWrong), every act an interaction, a move, a state or a sound of Content Canvas. Only the method, the act and the question's tags come
   from Books (the board's `source`); the components, their values, the moves, the sounds, the layout and the sequence are Content Canvas's.
   ContentCanvasBoard (content-canvas/…/runtime/board.js) validates and plays it.

   Nothing jumps (user, 3 Dec 2026: "the practice player should smoothly morph and glide from one visual to another, nothing abrupt, nothing
   jumping"). So:
     - a question is ONE composition: every form (on your own, the hint, step by step, see it done) is a board on the same components, the
       same layout, mounted once; a form differs only in its steps;
     - a visual change is reached by an interaction or a move (they glide, fade, morph); an `update` redraws a part in place, so it may set
       only quiet values (what takes a tap, whether counts show), never what a part looks like; `hide` is never used;
     - what Content Canvas cannot yet reach smoothly is a request to Content Canvas (WidgetCC.check says so), never a redraw.

   A question (the widget's own call):
     { widget_id: 'CBFDW08', params: { …the package's parameters… }, band?: 'band:middle',
       forms: { own: [steps], hint: [steps], steps: [steps], see: [steps] },  text?: [{ slot, text, id }],
       tags: { method, act, checkpoint, item, … } }   // from Books, carried into each board's `source`

   A native call (cc-call.schema.json beside this file: the widget, its parameters in the package's names, the steps with Content Canvas's
   stages, verbs and answer kinds, See it done, the method and act) is turned into that question by WidgetCC.fromCall(call, record):
   the record gives the words and keys each step judges by and the tags. Nothing here reads a call on today's drawings.

   WidgetCC.fromCall(call, rec) -> { question, gaps }   (WidgetCCConvert.fromNative on the call's widget)
   WidgetCC.register(id, def)   def: { id, name, package, params: { name: { values|type, cc: what it sets } }, layout(params),
                                       compose(params) -> [{ id, slot, component, values }], cascade(params) -> [problem] }
   WidgetCC.boards(q)           -> { own: spec, steps: spec, … } one Content Canvas board spec per form
   WidgetCC.check(q, cat)       -> [{ form, path, code, message, fix }]  the widget's cascade, Content Canvas's own validation of every
                                   board, and the smoothness rules above
*/
(function (root) {
'use strict';
/* a question's opening (q.opening, or q.forms_opening[form]): its components' values as the printed picture stands, by component id, laid over
   the composition's own (the widget's printed state: a still, so nothing is built on screen before the child reads it) */
function opened(comps, op) { if (op) comps.forEach(function (c) { if (op[c.id]) Object.assign(c.values = c.values || {}, JSON.parse(JSON.stringify(op[c.id]))); }); return comps; }
var REG = {}, FORMS = { own: 'form:own', hint: 'form:own', steps: 'form:steps', see: 'form:see' };
/* values an `update` may set without changing what a part looks like: whether it takes a tap, whether counts or the legend show */
var QUIET = ['shadeable', 'pickable', 'pickParts', 'pickRows', 'dealable', 'count', 'legend', 'labels'];
var BRING_IN = ['move:fadeIn', 'move:appear', 'move:bringIn'];
function W() { return root.ContentCanvasBoard; }
function version() { var C = root.ContentCanvas; return (C && C.VERSION) || '2.5.0'; }

/* Content Canvas's router picks a widget's components (user, 3 Dec 2026: never by hand). The host gives it its catalogue
   (ContentCanvasRouter.catalogue, with routes.json); a refusal is the Content Canvas ask, never a hand-picked substitute. */
var ROUTES = null;
function refused(msg) { var e = new Error('not yet: cc: ' + msg); e.notYet = true; return e; }
var api = {
  QUIET: QUIET,
  useRouter: function (cat) { ROUTES = cat; },
  route: function (need) {
    var R = root.ContentCanvasRouter; if (!R || !ROUTES) throw refused('Content Canvas’s router is not loaded here (router.js with routes.json)');
    return R.route(need, ROUTES);
  },
  /* the move that realises a verb on a component, as Content Canvas's vocabulary says it in data (ContentCanvasRouter.moveFor, 717b109) */
  moveFor: function (verb, offer) {
    var R = root.ContentCanvasRouter; if (!R || !R.moveFor || !ROUTES) throw refused('Content Canvas\u2019s router has no moveFor here (router.js 717b109 or later)');
    return R.moveFor(verb, offer, ROUTES);
  },
  /* the router's choice for a need, or "not yet: cc: the router refuses …" naming its rule and its ask */
  routed: function (need) {
    var r = api.route(need); if (r.choice) return r.choice;
    var f = r.refusal || {}, out = (r.refused || []).map(function (x) { return x.offer.replace('variant:', '') + ': ' + x.reason; });
    throw refused('the router refuses ' + (need.visual || need.idea || need.model) + (f.rule ? ' by ' + f.rule : '') + (f.ask ? ' (' + f.ask + ')' : '') + ': ' + (f.reason || '') + (out.length ? ' [' + out.join('; ') + ']' : ''));
  },
  /* the router's board for a need (ContentCanvasRouter.toBoard: its layout, components and their values, as Content Canvas writes them) */
  board: function (need) {
    api.routed(need);   // a refusal throws, as routed does
    return root.ContentCanvasRouter.toBoard(api.route(need));
  },
  /* the samples Content Canvas's vocabulary gives a component's value (param:<type>.<key>), or [] where it gives none: a widget takes a
     record's thing only when Content Canvas already has it (KIT.127), and keeps no list of its own */
  samples: function (type, key) {
    var t = ROUTES && ROUTES.terms && ROUTES.terms.get('param:' + type + '.' + key);
    return (t && t.params && t.params.samples) || [];
  },
  register: function (id, def) { def.id = id; REG[id] = def; return def; },
  fromCall: function (call, rec) {
    var d = REG[(call || {}).widget]; if (!d) throw new Error('no widget ' + (call || {}).widget);
    if (!root.WidgetCCConvert) throw new Error('convert-common.js is not loaded');
    return root.WidgetCCConvert.fromNative(d, call, rec || {});
  },
  widget: function (id) { return REG[id] || null; },
  list: function () { return Object.keys(REG).sort(); },
  composition: function (q) {
    var d = REG[q.widget_id]; if (!d) throw new Error('no widget ' + q.widget_id);
    return { layout: d.layout(q.params || {}), components: d.compose(q.params || {}) };
  },
  boards: function (q) {
    var d = REG[q.widget_id]; if (!d) throw new Error('no widget ' + q.widget_id);
    var comp0 = api.composition(q), out = {}, tags = q.tags || {};
    /* a widget's AI-proposed layer draws on the board from its own data (def.aiLayer(params) -> the board's `ai`, read by that layer only;
       CBFDW09's groups past Content Canvas's range, cc09-ai.js) */
    var aiFig = d.aiLayer ? d.aiLayer(q.params || {}) : null;
    Object.keys(q.forms || {}).forEach(function (f) {
      /* a widget may draw one form on its own composition (def.formComposition(form, params) -> { layout, components, text } or null):
         On your own whose options are pictures picks from them; every other form keeps the question's composition */
      var fc = d.formComposition ? d.formComposition(f, q.params || {}) : null, comp = fc || comp0;
      out[f] = {
        canvas: q.canvas || version(),
        key: String((tags.item || 'q') + '-' + f).replace(/[^A-Za-z0-9._-]/g, '-'),
        title: d.name + ' · ' + (tags.name || tags.item || ''),
        band: q.band || 'band:middle', kind: 'board-kind:practice', layout: comp.layout, form: FORMS[f] || 'form:steps',
        source: Object.assign({ widget: q.widget_id, form: f }, tags),
        components: opened(JSON.parse(JSON.stringify(comp.components)), (q.forms_opening || {})[f] || q.opening),   // the printed picture: every form opens on it
        text: JSON.parse(JSON.stringify((q.text || []).concat(fc ? fc.text || [] : d.text ? d.text(q.params || {}) : []))),   // a widget's own board text (a picture's letter under it)
        steps: JSON.parse(JSON.stringify(q.forms[f] || []), function (k, v) { return k === 'trace' ? undefined : v; })   // a widget's trace (what a step or act delivers) is Books', not the board's: tools/cc_widgets.mjs keeps it
      };
      if (aiFig) out[f].ai = JSON.parse(JSON.stringify(aiFig));
      /* the post-13-Dec Content Canvas contract (board.js $.claim, applet-design-19): a board that names a component role or a
         moment carries a claim. The router stamps role info:explanation (and focus) on a bare routed model — CBFDW09's
         counting.groups, past Content Canvas's range — but this composition layer never set the board's claim, so once the pin
         carried that check, Content Canvas refused every CBFDW09 board and See it done built 0 cards (G4 Q514, Q827). Give such a
         board its title as the claim, the stand-in board.js itself renders (data-claim = claim || title); a board whose model
         names no role (CBFDW08, CBFDW10 and the goldens) is left exactly as it was. */
      if (!(typeof out[f].claim === 'string' && out[f].claim.trim())
          && (out[f].moment !== undefined || out[f].components.some(function (c) { return c.role !== undefined; })))
        out[f].claim = out[f].title;
      /* a form drawn on choosable pictures: a step that chooses among them is judged by its right, so it gets its tutor's move for rung 2
         (WidgetCCConvert.rung2Choose; Content Canvas c58c19e) */
      if (root.WidgetCCConvert && out[f].components.some(function (c) { return c.choosable; })) { var ids = out[f].components.map(function (c) { return c.id; });
        out[f].steps.forEach(function (st) { root.WidgetCCConvert.rung2Choose(st, ids); }); }
    });
    return out;
  },
  /* the smoothness rules on one board's steps */
  smooth: function (spec) {
    var E = [];
    (spec.steps || []).forEach(function (s, i) {
      var lists = [['do', s.do], ['afterRight.do', (s.afterRight || {}).do], ['afterWrong.do', (s.afterWrong || {}).do]];
      lists.forEach(function (l) { (l[1] || []).forEach(function (a, j) {
        var at = '$.steps[' + i + '].' + l[0] + '[' + j + ']';
        if (a.hide) E.push({ path: at + '.hide', code: 'jump', message: 'hide takes a part away at once', fix: 'Leave it out of the composition, or take it away with move:leave.' });
        /* an update paired with a move that brings the added parts in (move:fadeIn, appear, bringIn) is not a jump: the parts it adds arrive by that move */
        if (a.update && !(a.move && BRING_IN.indexOf(a.move) >= 0)) { var loud = Object.keys(a.update).filter(function (k) { return QUIET.indexOf(k) < 0; });
          if (loud.length) E.push({ path: at + '.update', code: 'jump', message: 'update redraws ' + loud.join(', ') + ' in place: the picture would jump', fix: 'Reach it by an interaction or a move that glides; if Content Canvas has none, ask Content Canvas for one.' }); }
      }); });
    });
    return E;
  },
  check: function (q, cat) {
    var d = REG[q.widget_id], E = [];
    if (!d) return [{ form: '', path: '$.widget_id', code: 'widget', message: 'no widget ' + q.widget_id, fix: 'One of ' + api.list().join(', ') }];
    (d.cascade ? d.cascade(q.params || {}) : []).forEach(function (p) { E.push(Object.assign({ form: '', code: 'cascade' }, p)); });
    var bs; try { bs = api.boards(q); } catch (e) { return E.concat([{ form: '', path: '$', code: 'compose', message: e.message, fix: '' }]); }
    Object.keys(bs).forEach(function (f) {
      (W() ? W().validate(bs[f], cat) : []).forEach(function (e) { E.push(Object.assign({ form: f }, e)); });
      api.smooth(bs[f]).forEach(function (e) { E.push(Object.assign({ form: f }, e)); });
    });
    return E;
  }
};
root.WidgetCC = api;
if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
