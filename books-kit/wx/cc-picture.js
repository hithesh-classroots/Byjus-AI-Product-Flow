/* The CC picture (7 Dec 2026, D10: the thin player retired): a question on a CC widget (a Content Canvas call on CBFDW08, CBFDW09 or
   CBFDW10, site/widget-studio/widget/cc/cc-call.schema.json) plays in today's player (practice-bank-player2.js), in the Design Kit's
   layouts, with Content Canvas's board as its picture, beside the player's `vm` picture. This file is that picture: what wx/cc-player.js
   (the thin player, deleted) did on the board, moved here as it was; the words, the asking and the judging are the player's own.

   Nothing of Content Canvas is copied: the board is the widget's own build (widget/cc/CBFDW0n.js through WidgetCC.fromCall and
   WidgetCC.boards), drawn and played by Content Canvas's runtime (content-canvas/board.js), with the router's catalogue from
   wx/cc-data.js (written by site/build.py from the submodule) and each widget's derives. The question's WORDS and KEYS stay the
   record's (item); the player judges an answer by them and this file hands a right one to the board, which then plays what follows.

   The forms, from the call:
     On your own    the question's own picture, and only it (item.own_picture, ownPicture below; Hithesh, 9 Dec 2026, A2): `needs: false`
                    shows none, before or after the answer; `needs: true` draws its `picture.params` on the call's widget, never the
                    call's own params (the picture Step by step opens on). Each part of the record's respond is one learner step, its
                    reply moves call.own_reply[i] only where that part is answered by a tap on the picture (ownMoves)
     Step by step   call.steps (each step's opens and play)
     See it done    call.see_it_done, one board step per card

   WXCCPic.is(call)                       a call on a CC widget
   WXCCPic.build(item, call)              the boards of every form (throws where the widget cannot build the question)
   WXCCPic.ownPicture(item, call)         On your own's picture: { needs: true|false|null, params } (null: no value set)
   WXCCPic.answerOf(input)                the record's answer for one step or part, as the board's step takes it
   WXCCPic.board(host, built, form, o)    one form's board in host (the player's picture box) -> the board's controller:
     .step(i)               plays the form's step i; -> S { wait (the board waits on the child, or the step ended), end (-> err|null),
                            listen(a, el, ui) for an answer the player judges, tap(a, cb) for an answer made on the picture, hand() }
     .card(k, fast)         See it done's card k (fast: landed at once, silent)
     .destroy()
   The tap route (the hit layer over Content Canvas's parts, the picked / right / wrong marks, option pictures to options) is the thin
   player's, unchanged: see the notes in place. */
(function (root) {
'use strict';
var CC_WIDGETS = ['CBFDW08', 'CBFDW09', 'CBFDW10', 'CBFDW11', 'CBFDW12', 'CBFDW13', 'CBFDW14'];
var ANSWER = { choose: 'answer:choose', truefalse: 'answer:choose', choose_many: 'answer:choose-many', multi: 'answer:choose-many', numpad: 'answer:number',
  number: 'answer:number', act: 'answer:number', fraction_pad: 'answer:fraction', fraction: 'answer:fraction', tap_model: 'answer:on-model',
  tap_picture: 'answer:on-model', tap_parts: 'answer:on-model' };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var clone = function (x) { return x == null ? x : JSON.parse(JSON.stringify(x)); };
function sfx(n) { try { root.ContentCanvas.sfx.play(n); } catch (e) { /* no sound */ } }

/* the catalogues, once: Content Canvas's (for the board) and the router's (for the widget's composition) */
var CAT = null;
function ready() {
  if (CAT) return CAT;
  var D = root.WXCC_DATA, B = root.ContentCanvasBoard, R = root.ContentCanvasRouter;
  if (!D || !B || !R || !root.WidgetCC) throw new Error('Content Canvas is not loaded here (wx/cc-data.js, content-canvas/board.js, router.js, widget/cc/widget-cc.js)');
  CAT = B.catalogue({ components: D.components, limits: D.limits, vocabulary: D.vocabulary });
  root.WidgetCC.useRouter(R.catalogue({ components: D.components, limits: D.limits, routes: D.routes, vocabulary: D.vocabulary, plan: D.plan, boards: D.boards, C: root.ContentCanvas }));
  /* each widget's derives file, as the move player hands it in: CBFDW09 reads WidgetDerives.CBFDW09, the others def.derives */
  root.WidgetDerives = root.WidgetDerives || {};
  Object.keys(D.derives || {}).forEach(function (w) { root.WidgetDerives[w] = D.derives[w]; var def = root.WidgetCC.widget(w); if (def) def.derives = D.derives[w]; });
  return CAT;
}

/* the record's answer for one step or part, read the same way whichever field holds it */
function partsOf(item) { var r = item.respond; return Array.isArray(r) ? r : r ? [r] : []; }
function answerOf(inp) {
  inp = inp || {}; var t = inp.type || 'choose', a = { type: t, answer: ANSWER[t] || 'answer:choose', slips: inp.slips || {}, miss: inp.miss || '', cue: inp.cue || inp.ask || '', label: inp.label || '', unit: inp.unit || '' };
  if (inp.options) a.options = inp.options.map(function (o) { return Array.isArray(o) ? { text: o[0], right: !!o[1], reply: o[3] || '' } : { text: o.text, right: !!o.right, reply: o.reply || '' }; });
  if (typeof inp.accept === 'number') { a.count = inp.accept; a.accept = [String(inp.accept)]; } else a.accept = (inp.accept || []).map(String);
  /* options none marked right whose accept names some by their words: those are the right ones (the record's accept), for the buttons and
     the board's pictures alike */
  if (a.options && !a.options.some(function (o) { return o.right; }) && a.accept.length) a.options.forEach(function (o) { o.right = a.accept.indexOf(String(o.text)) >= 0; });
  return a;
}

/* option pictures: pictures on the board that answer a step whose answer is options (On your own's choosable pictures, S04/S05; CBFDW08's
   row of shapes). Each picture is the option that names it: the option's words are its name ("Picture A" for the picture named "Picture
   A"), or carry its letter alone ("A (1/3)", "Cut A" for "A"), or its name as a word (a whole named "Star"). Where names settle nothing,
   choosable pictures go by place, as the widget lays them (option i, picture i); a row's shapes never do. -> [option index per picture], or
   null (AI proposed, KIT.128, 5 Dec 2026: a wrong picture tapped on the board was taken as right, its step having no rule for which
   picture is right) */
function letterOf(s) { s = String(s == null ? '' : s).replace(/^A (?=[a-z])/, ''); var t = s.split(/[\s(),.:;'’]+/).filter(function (x) { return /^[A-H]$/.test(x); }); return t.length && t.every(function (x) { return x === t[0]; }) ? t[0] : null; }
function optionOf(name, opts) {
  var n = String(name || '').trim(), lo = n.toLowerCase(), one = function (f) { var k = []; opts.forEach(function (o, i) { if (f(String(o.text || '').trim())) k.push(i); }); return k.length === 1 ? k[0] : -1; };
  if (!n) return -1;
  var i = one(function (t) { return t.toLowerCase() === lo; }); if (i >= 0) return i;
  var L = letterOf(n); if (L) { i = one(function (t) { return letterOf(t) === L; }); if (i >= 0) return i; }
  if (n.length > 1) { var re = new RegExp('(^|[^A-Za-z])' + n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)', 'i'); i = one(function (t) { return re.test(t); }); }
  return i;
}
function picMap(names, opts, byPlace) {
  if (!opts || !opts.length || !names.length) return null;
  var m = names.map(function (n) { return optionOf(n, opts); });
  if (m.every(function (i) { return i >= 0; }) && m.every(function (i, k) { return m.indexOf(i) === k; })) return m;
  return byPlace && names.length === opts.length ? names.map(function (_, k) { return k; }) : null;
}

/* KIT.130, where the answer goes (Hithesh, 8 Dec 2026: "So you already have all the four figures that you have to tap on in the pictures
   ... why do we need to show them all as option buttons on the right side?"; "the answers images have to be taking the answer type ... single
   answer or select all that apply ... the variant of picture as image options"). The whole pictures a question draws to choose between are,
   On your own, the kit's picture options themselves (single.picture where one is right, multi.picture where more are), and the picture
   column closes (PIC.7); in Step by step and See it done the child taps them on the picture, where they are drawn and their moves play.
   The pictures to choose between, read from what the question already has (no field of its own):
     a row of shapes, CBFDW08's params.row (G4 Q1, Q153): each shape as Content Canvas draws it in the row (figure · cut-shape);
     a board's choosable pictures (S04/S05, `choosable`: G4 Q383, Q505, Q858): each its own component, drawn alone at rest.
   On your own's inputs only (item.respond): one that taps the pictures (tap_model naming them) becomes options, one per picture, in their
   order; one whose options name the pictures (picMap: "Picture A", "A", a shape's name) keeps its words, each option given its picture; an
   option naming no picture ("None of the above") is drawn as its words. Each option picture is marked cc_pick, so the player draws On your
   own as picture options (practice-bank-player2.js picOpts). In place on item; -> how many inputs it turned */
function offscreen() { var box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:-10000px;top:0;width:240px;height:240px;visibility:hidden';
  (document.querySelector('.cc-theme') || document.body).appendChild(box); return box; }
function svgOf(box, frame) { var g = box.querySelector('svg'); if (!g) return null;
  /* no frame of its own: cropped to what it draws, a tenth round it, so each picture sits in the middle of its option at one scale */
  if (!frame) try { var bb = g.getBBox(); if (bb && bb.width > 0 && bb.height > 0) frame = padded([bb.x, bb.y, bb.width, bb.height]).join(' '); } catch (e) { /* as drawn */ }
  if (frame) g.setAttribute('viewBox', frame); g.removeAttribute('width'); g.removeAttribute('height'); g.removeAttribute('style'); return g.outerHTML; }
function wordsPic(text, like) {   /* an option that names no picture, drawn as its words so the tile is never a bare letter (KIT.102's trap); on
   the other options' frame (`like`, a picture's svg), since the player frames a row of tiles together at one scale (frameTiles) */
  var t = String(text).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  var m = /viewBox="([-\d.\s]+)"/.exec((like && like.svg_markup) || ''), v = m ? m[1].trim().split(/\s+/).map(Number) : [0, 0, 240, 240];
  var fs = +(Math.min(v[2] / 9, v[3] / 4)).toFixed(1);
  return { svg_markup: '<svg viewBox="' + v.join(' ') + '" xmlns="http://www.w3.org/2000/svg"><text x="' + +(v[0] + v[2] / 2).toFixed(1) + '" y="' + +(v[1] + v[3] / 2 + fs / 3).toFixed(1)
    + '" text-anchor="middle" font-size="' + fs + '" font-weight="600" fill="currentColor">' + t + '</text></svg>', description: String(text), cc_pick: true };
}
function choices(item, call) {
  var p = call && call.params, C = root.ContentCanvas; if (!p || !C || !C.createComponent) return null;
  var AI = root.CC08AI;
  var rowOf = function (kind, row) { return { kind: kind, names: row.map(function (x) { return x.name; }), draw: function (k) { var x = row[k], box = offscreen();
      try { C.createComponent(box, { type: 'figure', variant: 'cut-shape', values: x.values }); var m = svgOf(box, x.frame); return m ? { svg_markup: m, description: x.name, cc_pick: true } : null; }
      catch (e) { return null; } finally { box.remove(); } } }; };
  if (Array.isArray(p.row) && AI && typeof AI.row === 'function') {
    var row = null; try { row = AI.row(p); } catch (e) { return null; }
    return rowOf('row', row);
  }
  /* named cuts on one shape (CBFDW08's fold_lines, each with its name: G4 Q171's cuts A to D on Jaya's sheet): each cut is its own picture,
     the shape with that one cut, drawn as a row's shape is (figure · cut-shape) */
  var fl = p.fold_lines; if (typeof fl === 'string') try { fl = JSON.parse(fl); } catch (e) { fl = null; }
  if (Array.isArray(fl) && fl.length >= 2 && fl.length <= 6 && fl.every(function (l) { return l && l.name; }) && p.shape && AI && typeof AI.row === 'function') {
    var cuts = null, ww = {};
    fl.forEach(function (l, i) { ww[i] = String(l.name); });
    try { cuts = AI.row({ row: fl.map(function (l) { var x = Object.assign({}, l); delete x.name; return { outline: p.shape, lines: [x] }; }), whole_words: ww }); } catch (e) { cuts = null; }
    if (cuts) return rowOf('lines', cuts);
  }
  var B = null; try { B = build(JSON.parse(JSON.stringify(item)), call).boards.own; } catch (e) { return null; }
  var ch = ((B && B.components) || []).filter(function (c) { return c.choosable; });
  /* only a board whose pictures are all choices: a scene beside them stays the question's picture (KIT.130, the third row) */
  if (!ch.length || ch.length !== (B.components || []).length) return null;
  return { kind: 'choosable', names: ch.map(function (c) { return typeof c.choosable === 'string' ? c.choosable : c.id; }), draw: function (k) {
    var c = ch[k], tv = String(c.component || '').replace(/^variant:/, '').split('.'), box = offscreen();
    try { C.createComponent(box, { type: tv[0], variant: tv[1], values: c.values || {} }); var m = svgOf(box, null);
      return m ? { svg_markup: m, description: (typeof c.choosable === 'string' ? c.choosable : c.id), cc_pick: true } : null; }
    catch (e) { return null; } finally { box.remove(); } } };
}
/* options that are sets of the pictures by their letters ("A and B", "A, B and C", one right: G4 Q862) are asked as pick every one
   (multi.picture), the right set's pictures right. A wrong picture's reply is what every wrong set holding it says (its sentences in
   common: "Figure A has 3 dark parts out of 4 equal parts: 3/4, more than half. Leave out A."); a right one left out has the miss.
   -> the input, its options one per picture (their pictures still to give), or null */
function setPicks(inp, names) {
  if (!inp || !Array.isArray(inp.options) || ['choose', 'buttons', 'choose_many', 'multi'].indexOf(inp.type) < 0) return null;
  var L = names.map(letterOf); if (L.some(function (x) { return !x; })) return null;
  var setOf = function (t) { t = String(t == null ? '' : t).trim(); if (!/^(?:(?:pictures?|figures?|shapes?|cuts?)\s+)?[A-H](?:\s*(?:,|and|&)\s*[A-H])+$/i.test(t)) return null;
    var xs = t.replace(/^(?:pictures?|figures?|shapes?|cuts?)\s+/i, '').split(/\s*(?:,|and|&)\s*/).map(function (x) { return x.trim().toUpperCase(); });
    return xs.every(function (x) { return L.indexOf(x) >= 0; }) ? xs : null; };
  var opts = inp.options.filter(Array.isArray); if (opts.length !== inp.options.length || opts.length < 2) return null;
  var S = opts.map(function (o) { return setOf(o[0]); }); if (S.some(function (x) { return !x; })) return null;
  var right = opts.filter(function (o) { return o[1]; }); if (right.length !== 1) return null;
  var R = S[opts.indexOf(right[0])], sentences = function (t) { return String(t || '').match(/[^.!?]+[.!?]+/g) || (t ? [String(t)] : []); };
  var reply = function (x) {
    var rs = opts.filter(function (o, i) { return !o[1] && S[i].indexOf(x) >= 0 && o[3]; }).map(function (o) { return sentences(o[3]).map(function (y) { return y.trim(); }); });
    if (!rs.length) return null;
    var common = rs[0].filter(function (y) { return rs.every(function (r) { return r.indexOf(y) >= 0; }); });
    return (common.length ? common : rs[0].filter(function (y) { return new RegExp('\\b' + x + '\\b').test(y); })).join(' ') || null; };
  var out = { type: R.length > 1 ? 'choose_many' : 'choose', options: names.map(function (n, k) { var right1 = R.indexOf(L[k]) >= 0; return [n, right1 ? 1 : 0, null, right1 ? null : reply(L[k])]; }) };
  ['miss', 'ask', 'label', 'why'].forEach(function (f) { if (inp[f] != null) out[f] = inp[f]; });
  return out;
}
/* options that only name the picture's wholes by their letters ("A (1/3)", "Shape B": G4 Q859's three bars lettered A, B, C) are no
   second set of answers: the child taps the whole itself (B069; KIT.130: no option is a letter pointing at a picture). -> for each whole,
   in the picture's order, its option's place, or null */
function wholesPick(call, options) {
  var p = call && call.params, w = p && p.whole_words; if (!w || p.wholes !== 'side by side' || !options) return null;
  var names = Object.keys(w).sort(function (a, b) { return a - b; }).map(function (k) { return String(w[k]); });
  if (names.length < 2 || options.length !== names.length || !names.every(function (n) { return /^[A-H]$/.test(n); })) return null;
  var m = names.map(function (n) { var re = new RegExp('^\\s*(?:(?:shape|figure|picture|bar|strip)\\s+)?' + n + '(?:\\s*\\([^)]*\\))?\\s*$', 'i');
    for (var i = 0; i < options.length; i++) { var o = options[i], t = Array.isArray(o) ? o[0] : o && o.text != null ? o.text : o; if (re.test(String(t))) return i; } return -1; });
  return m.every(function (i) { return i >= 0; }) ? m : null;
}
function answerPlace(item, call) {
  if (!item || !item.respond) return 0;
  var ch = choices(item, call); if (!ch || !ch.names.length) return 0;
  var names = ch.names, drawn = {}, done = 0, pic = function (k) { if (!(k in drawn)) drawn[k] = ch.draw(k); return drawn[k]; };
  var conv = function (inp) {
    if (!inp || typeof inp !== 'object') return inp;
    if (inp.type === 'tap_model' && Array.isArray(inp.accept) && inp.accept.length && inp.accept.every(function (a) { return names.indexOf(String(a)) >= 0; })) {
      var acc = inp.accept.map(String), sl = inp.slips && typeof inp.slips === 'object' ? inp.slips : {};
      var ps = names.map(function (_, k) { return pic(k); }); if (ps.some(function (x) { return !x; })) return inp;
      var out = { type: acc.length > 1 ? 'choose_many' : 'choose', options: names.map(function (n, k) { return [n, acc.indexOf(n) >= 0 ? 1 : 0, null, sl[n] || null, ps[k]]; }) };
      ['miss', 'ask', 'label', 'why'].forEach(function (f) { if (inp[f] != null) out[f] = inp[f]; });
      done++; return out; }
    var sets = setPicks(inp, names); if (sets) { sets.options.forEach(function (o, k) { o[4] = pic(k); }); if (sets.options.some(function (o) { return !o[4]; })) return inp; done++; return sets; }
    if ((inp.type === 'choose' || inp.type === 'choose_many' || inp.type === 'multi') && Array.isArray(inp.options) && inp.options.length >= names.length) {
      var m = picMap(names, inp.options.map(function (o) { return { text: Array.isArray(o) ? o[0] : o }; }), false);   /* by name only, never by place: "A and B" is no picture */
      if (!m) return inp;
      var ps2 = names.map(function (_, k) { return pic(k); }); if (ps2.some(function (x) { return !x; })) return inp;
      inp.options.forEach(function (o, i) { if (!Array.isArray(o)) return; while (o.length < 4) o.push(null); var k = m.indexOf(i); o[4] = k >= 0 ? ps2[k] : wordsPic(o[0], ps2[0]); });
      done++; }
    return inp; };
  if (Array.isArray(item.respond)) item.respond = item.respond.map(conv); else item.respond = conv(item.respond);
  return done;
}

/* On your own's picture, read from the question's one field (A2, Hithesh 9 Dec 2026: per question, does the question need a picture to
   be understood?): item.own_picture = { needs: true | false, why, picture: { params } }. `needs` true with the picture made for the
   question (its own `params` on the call's widget) draws it; anything else draws none. No value (needs neither true nor false) draws
   none too: the check (qsandbox/form_gen/own_picture.py) fails it. Never the call's own params, the picture Step by step and See it done
   open on. -> { needs: true|false|null, params: the picture's params or null } */
function ownPicture(item, call) {
  var o = item && item.own_picture, needs = o && typeof o === 'object' && typeof o.needs === 'boolean' ? o.needs : null;
  var pic = needs && o.picture && typeof o.picture === 'object' && o.picture.params && typeof o.picture.params === 'object' ? o.picture.params : null;
  /* no value on the question: its label in Books' file (qsandbox/form_gen/own_picture_values, carried in WXCC_DATA.own_picture; Hithesh,
     9 Dec 2026), by the question's id, else by its stem; a yes there is the question's own values, the call's params */
  if (needs === null && item) {
    var D = root.WXCC_DATA || {}, id = item.item_id || item.id || item.source_question_id || '';
    var L = (D.own_picture || {})[id] || (D.own_picture_by_stem || {})[String(item.stem || '').slice(0, 140)];
    /* a no was labelled on one wording: a question still stored with other words ("Here is the dhokla") keeps its picture (11 Dec 2026) */
    if (L && typeof L.needs === 'boolean' && !(L.needs === false && L.stem && item.stem && String(item.stem).slice(0, 140) !== L.stem)) {
      needs = L.needs;
      pic = needs && call && call.params && typeof call.params === 'object' ? call.params : null;
    }
  }
  return { needs: needs, params: pic };
}

/* No movement in On your own unless the answer is tapped on the picture (Design, 10 Dec 2026, replacing B027): a part answered off the
   picture (options, a number, a fraction, true or false) plays none of its call.own_reply, part by part, never by the question. Where a
   later part IS answered on the picture, what the earlier parts' moves build (G4 Q871: the square cut into its 10 parts) is what that
   part is tapped on, so those moves are made as that part opens. A part's moves left unplayed are still named (`unplayed`): the widget
   chooses its picture by what the record's moves do (a square the record cuts stays the bar, BOOK-Q-35666-ex61b-3), and not playing one
   must not change which picture is drawn. -> [{ opens, play, unplayed }] for each part */
var TELLS = /^(verb:)?(number|count|tapcount|write)$/;
function ownMoves(parts, reply) {
  var onPic = parts.map(function (p) { return ANSWER[p.type] === 'answer:on-model'; }), held = [];
  return parts.map(function (p, i) {
    var moves = (reply || [])[i] || [];
    /* a number or a written fraction among the held moves would answer what is asked as the part opens (11 Dec 2026): never made then */
    if (onPic[i]) { var opens = held.filter(function (m) { return !TELLS.test(m.verb || m.do || ''); }), left = held.filter(function (m) { return opens.indexOf(m) < 0; }); held = []; return { opens: opens, play: moves, unplayed: left }; }
    if (onPic.indexOf(true, i + 1) >= 0) held = held.concat(moves);
    return { opens: [], play: [], unplayed: moves };
  });
}

/* the boards of every form, from the call and the record */
function build(item, call) {
  ready();
  /* a card's hue follows the hue its group is drawn in, where the widget draws a group in another hue than the record names (CBFDW08
     seeHue: gold corn on a gold pizza drawn teal; AI proposed, KIT.128, 13 Dec 2026) */
  var wd = root.WidgetCC.widget && root.WidgetCC.widget(call.widget);
  if (wd && wd.seeHue && item.see && Array.isArray(item.see.cards)) item.see.cards.forEach(function (c) { if (c && c.hue) c.hue = wd.seeHue(call.params || {}, c.hue); });
  var rec = { id: item.source_question_id || '', name: item.name || '', item: item, checkpoint: item.checkpoint || '' };
  var main = root.WidgetCC.fromCall(call, rec), q = main.question, gaps = (main.gaps || []).slice();
  var parts = partsOf(item);
  var ownSteps = ownMoves(parts, call.own_reply).map(function (m, i) { var p = parts[i]; return { n: i + 1, stage: 'stage:compute', ask: p.ask || item.stem || '', accepts: ANSWER[p.type] || 'answer:choose', opens: m.opens, play: m.play, unplayed: m.unplayed }; });
  /* On your own's steps are the respond parts: the widget reads each one's key as its step's input (a count of parts on CBFDW08 is judged
     on Check, as in Step by step), never the record's Step by step input at the same place */
  var ownRec = Object.assign({}, rec, { item: Object.assign({}, item, { on_your_own: true, steps: parts.map(function (p) { return { ask: p.ask || '', input: p }; }) }) });
  /* the call's first See card goes with it, unplayed (On your own takes only the steps' boards): a widget reads from it what the picture
     opens with in every form (CBFDW08: a row of cut copies given at the opening; KIT.128) */
  /* On your own's board is its own picture's (ownPicture: its params on the call's widget). A question with none still builds the board on
     the call's values, unseen: its option pictures are drawn from it (answerPlace) and its answers handed to it are judged by the record's
     keys; the player never shows it (practice-bank-player2.js, ownBoard) */
  var OP = ownPicture(item, call), ownCall = OP.params ? Object.assign({}, call, { params: OP.params }) : call;
  var own = root.WidgetCC.fromCall(Object.assign({}, ownCall, { steps: ownSteps, see_it_done: (call.see_it_done || []).slice(0, 1) }), ownRec);
  (own.gaps || []).forEach(function (g) { if (!/^see/.test(g.at || '')) gaps.push({ at: 'own_reply ' + g.at, move: g.move, says: g.says }); });
  q.forms.own = own.question.forms.steps.map(function (s) { s.id = s.id.replace(/^s/, 'o'); return s; });
  q.forms.hint = [];
  var boards = root.WidgetCC.boards(q);
  /* On your own's board on its own picture's params (WidgetCC.boards composes every form from the question's params, the call's) */
  if (OP.params) boards.own = root.WidgetCC.boards(Object.assign({}, q, { params: own.question.params || OP.params, forms: { own: q.forms.own } })).own;
  /* a step answered by options on a board of choosable pictures: the step's right names the right pictures (the record's options marked
     right, else its accept), so the board itself never takes a wrong picture as right; the page judges each tap as the option's button
     (mount: ask), and hands the board a right answer on the right picture */
  var pics = {};
  ['own', 'steps'].forEach(function (f) { var b = boards[f]; if (!b || !b.steps) return; pics[f] = {};
    var ch = (b.components || []).filter(function (c) { return c.choosable; }); if (!ch.length) return;
    b.steps.forEach(function (st, i) {
      var ex = st.expect || {}; if (st.by !== 'by:learner' || (ex.answer !== 'answer:choose' && ex.answer !== 'answer:choose-many')) return;
      var a = answerOf(f === 'own' ? parts[i] : ((item.steps || [])[i] || {}).input); if (!a.options) return;
      var m = picMap(ch.map(function (c) { return typeof c.choosable === 'string' ? c.choosable : c.id; }), a.options, true);
      var ids = ch.map(function (c) { return c.id; }), right = m ? ids.filter(function (_, k) { return a.options[m[k]].right; }) : [];
      pics[f][st.id] = { ids: ids, opt: m, right: right };
      st.expect = Object.assign({}, ex, { right: { 'in': ['component', { lit: right }] } });   // none right: no picture is
    }); });
  /* On your own answered by option pictures (the pictures the only components on its board): the call's own_reply replay has no
     picture to play on, so it is left out there rather than refused ("No component model on the board") */
  ['own', 'hint'].forEach(function (f) { var b = boards[f]; if (!b || !b.steps) return; var ids = (b.components || []).map(function (c) { return c.id; });
    var on = function (a) { return !a || !a.component || ids.indexOf(a.component) >= 0; };
    b.steps.forEach(function (st) { ['afterRight', 'afterWrong'].forEach(function (k) { if (st[k] && Array.isArray(st[k].do)) st[k].do = st[k].do.filter(on); }); }); });
  /* an answer lands before the next question is asked (Content Canvas's ask-settled, 14 Dec 2026: its board is not drawn otherwise): a
     step whose right answer plays no move is settled by its reply, the step's own found line. Only a step with no reply yet is given one */
  ['own', 'steps'].forEach(function (f) { var b = boards[f], S = (b && b.steps) || []; S.forEach(function (st, i) { var nx = S[i + 1];
    if (!nx || nx.by !== 'by:learner' || st.by !== 'by:learner' || st.afterRight || (st.expect || {}).respondRight) return;
    var it = f === 'steps' ? (item.steps || [])[i] || {} : {}; st.afterRight = { line: String(it.reason || 'Right.') }; }); });
  return { q: q, boards: boards, gaps: gaps, parts: parts, pics: pics, own: OP };
}

/* a miss's try (STEP.24, KIT.64; B156, B019, 11 Dec 2026): step k's own physical moves and nothing else, so nothing is written, numbered,
   framed or judged as they play. A step answered on the picture tries only the part tapped: its fold or lay is made on that part, never
   on the right one; with no such move, or no part known, there is no try. A step answered off the picture (a pick, a number) has no try
   (Admin's correction, 14 Dec 2026, G4 Q118, Q343, Q507, Q835): its moves are the right answer's (the lay that fits, the deal into the
   right number of groups), so playing them after a wrong answer, even taken back, showed the answer under "Not quite"; its act's
   after_wrong (the reply, its line alone) is what it plays. -> the board to play it on (steps 0 to k-1 as they are, step k the try), or null */
var TRY = /^(fold|unfold|rowFold|rowUnfold|foldPartial|layHadShape|layTurn|flipRows|flipPart|interaction:(fraction\.(layOn|cut|slice|copyRow)|sheet\.(fold|unfold)|figure\.(layCopies|layPiece)|counting\.share))$/;
function tryOf(built, k, tapped) {
  var spec = built && built.boards && built.boards.steps, st = spec && spec.steps && spec.steps[k]; if (!st) return null;
  var ex = st.expect || {}, moves = clone(((st.afterRight || {}).do || []).filter(function (m) { return TRY.test(m.ai || m.interaction || ''); }));
  if (!(ex.answer === 'answer:on-model' || ex.gesture) || tapped == null || ex.picks === 'add') return null;
  var named = false;
  moves = moves.filter(function (m) {
    if (m.ai === 'unfold') return true;
    if (m.ai === 'fold') { m.line = +tapped; m.cover = false; named = true; return true; }
    if (m.args && m.args.onto != null) { m.args.onto = +tapped; delete m.args.at; named = true; return true; }
    return false;
  });
  if (!named) return null;
  if (!moves.length) return null;
  var steps = spec.steps.slice(0, k).concat([{ id: st.id, by: 'by:app', do: (st.do || []).filter(function (m) { return !/^(untap|tap)/.test(m.ai || ''); }).concat(moves) }]);
  return Object.assign({}, built, { boards: { steps: Object.assign({}, spec, { steps: steps }) } });
}

/* the page's theme on Content Canvas's tokens, as today's player takes it (practice-bank-player2.js): the nearest data-theme above the
   player, else the system's; followed while the form is open, so the words and the board stay readable in dark and in light */
function themeOf(host) {
  var a = host.parentElement && host.parentElement.closest('[data-theme]'), v = a && a.getAttribute('data-theme');
  return v === 'dark' || v === 'light' ? v : (root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
/* KIT.43 (9 Dec 2026, Hithesh: "fix the light/dark mismatch on the cards"): a board drawn while its picture box is off the page (a See
   it done card built before it is shown) found no data-theme above it and took the system's, light on a dark site, and only a change of
   the body's theme put it right. Now it takes the page's again once the box is on the page, follows a data-theme set on any element
   above it (the player's host takes one, practice-bank-player2.js followTheme), and the system's while the page names none */
function followTheme(host) {
  var apply = function () { var t = themeOf(host); host.querySelectorAll('.cc-theme').forEach(function (x) { if (x.getAttribute('data-theme') !== t) x.setAttribute('data-theme', t); }); };
  apply();
  if (typeof MutationObserver !== 'function' || !root.document || !root.document.documentElement) return function () {};
  var mo = new MutationObserver(apply); mo.observe(root.document.documentElement, { attributes: true, attributeFilter: ['data-theme'], subtree: true });
  var sys = root.matchMedia ? root.matchMedia('(prefers-color-scheme: dark)') : null; if (sys && sys.addEventListener) sys.addEventListener('change', apply);
  var on = null, n = 0, wait = function () { on = null; if (host.isConnected) { apply(); return; } if (++n < 1240) on = setTimeout(wait, n < 40 ? 50 : 500); };   /* a card may wait to be shown: two seconds closely, then each half second, ten minutes in all */
  if (!host.isConnected) on = setTimeout(wait, 0);
  return function () { mo.disconnect(); if (sys && sys.removeEventListener) sys.removeEventListener('change', apply); if (on) clearTimeout(on); };
}

/* a tap on a part lands on the part the finger is over (AI proposed, KIT.128, 13 Dec 2026; G4 Q82's thin triangles, BOOK-Q-43974-p94s1-1-f4):
   a part's edge is drawn as a stroke half outside it, so towards a thin part's narrow end the neighbours' edges, drawn later, cover it and
   took the tap, judged as the neighbour's. On a tap step (the parts armed, data-cc-tap) a tap is given to the armed part whose own shape
   holds the point; on an edge, where none holds it, to the part that holds most of a ring of points 6 px round it (the thinner on a tie).
   A tap inside a part is never moved, so a neighbour takes no tap from it; only a real tap is looked at (isTrusted). -> nothing; the stage keeps the listener as long as it stands */
function forgivingTaps(stageEl) {
  var KINDS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'], OWN = '__wxForgiven';
  var holds = function (c, x, y) { try { var M = c.getScreenCTM(); if (!M) return false; var q = new DOMPoint(x, y).matrixTransform(M.inverse()); return c.isPointInFill(q); } catch (e) { return false; } };
  var area = function (c) { try { var b = c.getBBox(); return b.width * b.height; } catch (e) { return Infinity; } };
  // a number line's marks (AI proposed, 14 Dec 2026; G5's CBFDW13): a mark is a hairline, and the line itself is drawn over its middle, so a
  // finger on it landed on nothing. A tap within 22 px of the marks' middle, above or below, goes to the nearest armed mark, if it is no
  // further than half the gap to the next (22 px at most)
  var nearTick = function (svg, x, y) {
    var at = [].slice.call(svg.querySelectorAll('[data-cc-part="tick"][data-cc-tap]')).map(function (c) { var r = c.getBoundingClientRect(); return { c: c, x: r.left + r.width / 2, y: r.top + r.height / 2 }; })
      .filter(function (m) { return Math.abs(m.y - y) <= 22; }).sort(function (p, q) { return Math.abs(p.x - x) - Math.abs(q.x - x); });
    if (!at.length) return null;
    var gap = Math.min.apply(null, at.slice(1).map(function (m) { return Math.abs(m.x - at[0].x); }).concat(44));
    return Math.abs(at[0].x - x) <= gap / 2 ? at[0].c : null; };
  var onTap = function (e) {
    if (e[OWN] || !e.isTrusted || !(e.clientX || e.clientY)) return;   // a finger's tap only: an event sent to a part itself (a test's, a key's) is that part's
    var g = e.target; if (!g || !g.closest || !stageEl.contains(g)) return;
    var t = g.closest('[data-cc-part="cell"][data-cc-tap]'), x = e.clientX, y = e.clientY; if (t && holds(t, x, y)) return;
    // what the finger is over is a part, or the drawing round the parts (the outline's edge, a name, a tint); never another target (a line,
    // a dot, a picture to pick: their own taps)
    if (!t && (g.namespaceURI !== 'http://www.w3.org/2000/svg' || g.closest('[data-cc-tap], [role="button"], [data-cc-target]'))) return;
    var svg = t ? t.ownerSVGElement : g.ownerSVGElement || (g.tagName.toLowerCase() === 'svg' ? g : null);
    var cells = svg ? [].slice.call(svg.querySelectorAll('[data-cc-part="cell"][data-cc-tap]')) : [], to = svg && !cells.length ? nearTick(svg, x, y) : null; if (!cells.length && !to) return;
    if (!to) to = cells.filter(function (c) { return holds(c, x, y); })[0];
    if (!to) { var best = 0; cells.forEach(function (c) { var n = 0; for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4; if (holds(c, x + 6 * Math.cos(a), y + 6 * Math.sin(a))) n++; }
      if (n > best || (n === best && n && to && area(c) < area(to))) { best = n; to = c; } }); }
    if (!to || to === t) return;
    e.stopImmediatePropagation(); e.preventDefault();
    var init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: e.button, buttons: e.buttons, pointerId: e.pointerId, pointerType: e.pointerType, isPrimary: e.isPrimary };
    var ev = /^pointer/.test(e.type) && typeof PointerEvent === 'function' ? new PointerEvent(e.type, init) : new MouseEvent(e.type, init); ev[OWN] = true; to.dispatchEvent(ev); };
  KINDS.forEach(function (k) { stageEl.addEventListener(k, onTap, true); });
}

/* ---- one form's board in the player's picture box */
function board(host, built, form, o) {
  o = o || {};
  var B, call = o.call || {}, f = form === 'see' ? 'see' : form === 'steps' ? 'steps' : 'own', spec = built && built.boards && built.boards[f];
  if (!spec) return { ok: false, error: 'This question has no ' + f + ' form.' };
  host.innerHTML = '<div class="wxcc-stage"></div>';
  var stageEl = host.firstChild, unfollow = followTheme(host); forgivingTaps(stageEl);
  try { B = ready(); } catch (e) { return { ok: false, error: e.message }; }
  spec = clone(spec); spec.key = String(spec.key || 'q') + '-' + Date.now();
  /* On your own never acts out the right answer after a wrong one (B027; Hithesh, 24 Nov 2026: a wrong answer shows its mark and plays nothing;
     G4 Q17: the second wrong line folded the star on P, the right line, and marked it right). The board's rung 2, the tutor's move after
     two wrong tries, is not On your own's: the player decides what a second miss does (Step by step, See it done, or another try). Its
     tutor's move is left empty, so the board shows nothing (its validate still finds a rung 2) */
  if (f === 'own') (spec.steps || []).forEach(function (st) { if (st && st.by === 'by:learner' && st.expect) { st.expect.demonstrate = { do: [] }; delete st.expect.play; } });
  var layer = document.createElement('div'); layer.className = 'cc-theme'; layer.setAttribute('data-theme', themeOf(host)); stageEl.appendChild(layer);
  /* the board (16:9, Content Canvas's viewport) whole inside the player's picture box: as wide as the box, or as the box's height
     allows; a picture drawn wider for its taps (fitTaps, .wide) is not held to it */
  /* the player draws its canvas scaled (practice-bank-player2.js fit: transform scale(k) on .p2-canvas), so a size on screen is k times
     its size in the page: K() is that k, read off the stage. The box is fitted, and the board scaled, by the page's sizes, never the
     screen's (Content Canvas fits its board to its viewport's size on screen, canvas.js fit, which inside the scaled canvas draws it
     k times too small, and holds that scale while k changes, its viewport's own size the same) */
  var K = function () { var w = stageEl.offsetWidth; return w ? (stageEl.getBoundingClientRect().width / w) || 1 : 1; };
  /* KIT.57 (7 Dec 2026): the board held to its frame (o.frame, or frame(fr) once the player has planned it, WXCCPic.frame): what the form
     draws in all its states, with a tenth round it, fills the picture box as an older question's picture does; the board's viewport then
     takes the whole box (.framed), and refit scales and places the board so the frame sits in its middle. With no frame, the whole board
     (16:9) as before */
  var FR = o.frame && o.frame.length === 4 ? o.frame.slice() : null;
  if (FR) stageEl.classList.add('framed');
  var boxFit = function () { if (FR || stageEl.classList.contains('wide')) return; var h = stageEl.clientHeight; if (!(h > 0)) return;
    var w = Math.max(120, Math.floor((h - 12) * 16 / 9) + 12); if (layer.style.maxWidth !== w + 'px') layer.style.maxWidth = w + 'px'; };
  var boxRo = typeof ResizeObserver === 'function' ? new ResizeObserver(boxFit) : null; if (boxRo) boxRo.observe(stageEl); boxFit();
  var unfollow0 = unfollow; unfollow = function () { if (boxRo) boxRo.disconnect(); unfollow0(); };
  if (f === 'own') layer.setAttribute('data-wx-own', ''); else layer.removeAttribute('data-wx-own');   // On your own: the child's one answer, no try to keep (cc08-ai tried)
  var P = root.ContentCanvasBoard.render(layer, spec, B);
  /* Content Canvas's board scaled by its viewport's size in the page (see K above): after Content Canvas's own fit (a frame later, on
     its viewport's resize) and whenever the player's scale changes (its canvas's style) */
  var vpEl = layer.querySelector('.cc-viewport'), bdEl = vpEl && vpEl.querySelector(':scope > .cc-board'), rfT = 0, mineT = null, mineS = 0;
  /* room kept under the board for cc08-ai's equation, written under the card in its own layer beside the board and as tall as its text,
     whatever the board's scale: the board is fitted to the box less that room, so the equation is never cut off at the bottom (B023,
     10 Dec 2026: G4 Q853 See it done, the lower denominators and the divide-by-2 marks cut off). As the frame (grow), the room is taken
     as the equation first shows and kept to the end of the form, never given back */
  /* A planned frame holds the equation already (measure()), at the plan's scale of 1: a held board drawn at 1 or larger has its room, and
     one drawn smaller takes only what the equation, which does not scale, is short of (B046, 11 Dec 2026: the whole room taken a second
     time shrank G4 Q847's and Q867's sheet as the equation showed); a board with no frame, the whole of it, as before */
  var eqRoom = function (s) { var h = 0; [].forEach.call(layer.querySelectorAll('.cc08-ai-eq:not(.cc08-ai-rownote)'), function (e) {
    if (typeof e.checkVisibility !== 'function' || e.checkVisibility({ checkVisibilityCSS: true })) h = Math.max(h, s > 0 ? Math.ceil((e.offsetHeight + 12) * (1 - Math.min(1, s))) : e.offsetHeight + 12); }); return h; }, room = 0;
  var refit = function () { rfT = 0; if (!bdEl || !bdEl.isConnected) return; var W = vpEl.clientWidth, s, t;
    room = Math.max(room, eqRoom(FR ? Math.min(W / FR[2], vpEl.clientHeight / FR[3]) : 0)); var H = Math.max(1, vpEl.clientHeight - room);
    if (FR) { s = Math.min(W / FR[2], H / FR[3]); t = 'translate(' + ((W - FR[2] * s) / 2 - FR[0] * s).toFixed(2) + 'px, ' + ((H - FR[3] * s) / 2 - FR[1] * s).toFixed(2) + 'px) scale(' + s + ')'; }
    else { s = Math.min(W / BW, H / BH); t = 'scale(' + s + ')'; }
    if (!(s > 0) || (bdEl.style.transform === mineT && t === mineS)) return;   /* already ours, at this size */
    bdEl.style.transform = t; mineT = bdEl.style.transform; mineS = t; };
  /* refit at once, before the page paints (a ResizeObserver's or MutationObserver's callback runs before it), and again 50 ms on, after
     Content Canvas's own fit, a frame after its viewport's resize. Only a timer, a loaded page painted the board a frame or more at the
     scale of the box it had left (KIT.57, 8 Dec 2026; G4 Q868, Q867, Q86 Step by step: the sheet 250 px past the box's right edge as the
     taps' zoom ended) */
  var reQ = function () { refit(); if (rfT) clearTimeout(rfT); rfT = setTimeout(refit, 50); };
  var vpRo = vpEl && typeof ResizeObserver === 'function' ? new ResizeObserver(reQ) : null; if (vpRo) vpRo.observe(vpEl);
  var kMo = typeof MutationObserver === 'function' ? new MutationObserver(reQ) : null;
  if (kMo) for (var an = stageEl.parentElement; an && an !== document.body; an = an.parentElement) kMo.observe(an, { attributes: true, attributeFilter: ['style', 'class'] });
  if (bdEl && typeof MutationObserver === 'function') { kMo = kMo || new MutationObserver(reQ); kMo.observe(bdEl, { attributes: true, attributeFilter: ['style'] }); }
  refit();
  var unfollowFit = unfollow; unfollow = function () { if (vpRo) vpRo.disconnect(); if (kMo) kMo.disconnect(); if (rfT) clearTimeout(rfT); unfollowFit(); };
  if (P.ok === false) { unfollow(); return { ok: false, error: 'Content Canvas refused the board: ' + P.errors.map(function (e) { return e.path + ' ' + e.message; }).join('; ') }; }
  /* the frame widens only as a move draws past it (KIT.57, as fitNow widens an older picture): the board's drawing measured as it changes;
     a part drawn outside the held frame widens it to take that part in, with its tenth; it never narrows within the form */
  /* cc09-ai's own figure (an svg over the whole layer, the board under it unseen: G4 Q828) is no part of the board's frame: it takes the
     whole box, and is framed as an older svg picture is (fitNow): its viewBox cropped to what it draws, with a tenth, never past its own
     viewBox, and widened only as a move draws past it */
  var figFit = function () { var fig = (layer.hasAttribute('data-cc09ai') || layer.hasAttribute('data-cc09row')) && layer.querySelector(':scope > svg.cc09-ai-fig'); if (!fig) return false;
    if (!stageEl.classList.contains('framed')) { stageEl.classList.add('framed'); layer.style.maxWidth = ''; }
    if (fig.style.height !== '100%') { fig.style.width = '100%'; fig.style.height = '100%'; }   /* a row of sets (row9) is drawn as tall as its width asks: here, the box's */
    var vb0 = fig.__vb0 || (fig.__vb0 = String(fig.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number)); if (vb0.length !== 4 || vb0.some(function (v) { return !isFinite(v); })) return true;
    var m = measureSvg(fig), b = m && frameOf(m), f = fig.__fit; if (!b) return true;
    var x = Math.max(vb0[0], b[0]), y = Math.max(vb0[1], b[1]), x2 = Math.min(vb0[0] + vb0[2], b[0] + b[2]), y2 = Math.min(vb0[1] + vb0[3], b[1] + b[3]);
    if (f) { var d = unite(m.ink, m.ring); if (d && d[0] >= f[0] - 0.5 && d[1] >= f[1] - 0.5 && d[0] + d[2] <= f[0] + f[2] + 0.5 && d[1] + d[3] <= f[1] + f[3] + 0.5) return true;
      x = Math.min(x, f[0]); y = Math.min(y, f[1]); x2 = Math.max(x2, f[0] + f[2]); y2 = Math.max(y2, f[1] + f[3]); }
    fig.__fit = [x, y, x2 - x, y2 - y]; fig.setAttribute('viewBox', fig.__fit.map(function (v) { return +v.toFixed(1); }).join(' ')); return true; };
  /* a move on its way is not measured: a fold's flap swings past the frame for a moment, and the widening it left shrank the sheet at each
     fold (B046; G4 Q847, Q853). Measured as it lands; a move that never ends (a loop) is not waited for, nor any past 4 s */
  var moving = function () { try { return layer.getAnimations({ subtree: true }).some(function (x) { return x.playState === 'running' && x.effect && isFinite(x.effect.getComputedTiming().endTime); }); } catch (e) { return false; } }, waited = 0;
  var grT = 0, grow = function () { grT = 0; if (!alive || !P.board || !P.board.isConnected) return; if (moving() && ++waited < 33) { grT = setTimeout(grow, 120); return; } waited = 0; if (layer.querySelector('.cc08-ai-eq')) refit(); if (figFit() || !FR) return; var m = measure(P.board), b = m && unite(m.ink, m.ring); if (!b) return;
    if (b[0] >= FR[0] - 0.5 && b[1] >= FR[1] - 0.5 && b[0] + b[2] <= FR[0] + FR[2] + 0.5 && b[1] + b[3] <= FR[1] + FR[3] + 0.5) return;
    FR = unite(FR, frameOf(m, BOARD)).map(function (v) { return +v.toFixed(1); }); refit(); };
  var grMo = typeof MutationObserver === 'function' ? new MutationObserver(function () { if (!grT) grT = setTimeout(grow, 120); }) : null;
  if (grMo) grMo.observe(layer, { subtree: true, childList: true, attributes: true, attributeFilter: ['d', 'transform', 'x', 'y', 'cx', 'cy', 'points', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'r', 'hidden', 'style', 'class', 'viewBox'] });
  var unfollowGrow = unfollow; unfollow = function () { if (grMo) grMo.disconnect(); if (grT) clearTimeout(grT); unfollowGrow(); };
  /* the planned frame handed in once the player has it (the board drawn before the plan ended shows whole until then) */
  var setFrame = function (fr) { if (!fr || fr.length !== 4 || !(fr[2] > 0 && fr[3] > 0)) return; FR = fr.slice(); stageEl.classList.add('framed'); layer.style.maxWidth = ''; refit(); grow();
    /* widened for taps before the frame came: widened from the small, unframed parts, the framed board then stood past the stage (G4 Q869,
       once its frame no longer held the words at the foot). Fitted again from the framed board */
    if (layer.style.width && FITTED) { if (P.board) P.board.removeAttribute('data-wx-ready'); fitTaps(SETTLED); } };
  var alive = true, shown = false, READY = false, QUEUED = null, WAIT = null, SEEN = null, seeIt = function () {};
  var dispatch = function (x) { READY = false; P.board.dispatchEvent(new CustomEvent('cc:act', { bubbles: true, detail: { interaction: x[0], args: x[1] || {}, page: true } })); };
  var hand = function (i, args) { var x = [i, args]; if (READY) dispatch(x); else QUEUED = x; };
  /* the board waits on the child (data-wx-ready on the board while it does: a play that taps, e.g. qsandbox cc_check, taps then) */
  /* every part the child taps is at least 44 px across (the hit target the kit asks for), and the whole picture stays in view (AI proposed,
     KIT.128, 4 Dec 2026: a zoom clipped the model, CBFDW10's end dots and other wholes off screen, G4 Q249, Q3, Q58). Only while the
     board waits on a tap:
       - parts far enough apart (an end dot, a whole): each gets a 44 px target of its own over it (a transparent button that passes the
         tap to the part), and the picture is not zoomed;
       - parts closer together (a strip of many parts): the picture is drawn wider, at most until it fills the stage, so nothing scrolls
         out of view (a part may stay under 44 px where 44 px would not fit the stage);
     as the step ends (or a step waits on anything else) the picture comes back to its own size and the targets leave */
  var hits = [];
  var unfit = function () {
    hits.forEach(function (h) { h.remove(); }); hits = [];
    if (layer.style.width) { layer.style.width = ''; layer.style.height = ''; stageEl.classList.remove('wide'); stageEl.scrollLeft = 0; stageEl.scrollTop = 0; refit(); }   /* the board at the box's size before it paints */
  };
  var fitTaps = function (fin) {
    var end = typeof fin === 'function' ? fin : function () {}, armed;
    unfit(); FITTED = true;
    try { armed = [].slice.call(P.board.querySelectorAll('[data-cc-tap]')).filter(function (e) { var r = e.getBoundingClientRect(); return r.width || r.height; });
      /* a fraction chart's pieces are buttons the board waits on, not armed ones (no data-cc-tap): the same 44 px asked of them (B132; G4 Q686's
         twelfths) */
      if (!armed.length) armed = [].slice.call(P.board.querySelectorAll('[data-cc-part="cell"][data-r][role="button"]')).filter(function (e) { var r = e.getBoundingClientRect(); return (r.width || r.height) && !e.closest('.cc08-ai-layer, [data-cc-zoom]'); }); }
    catch (e) { armed = []; }
    var out = fit1(armed); if (out !== 'settling') end();
    return out;
  };
  var fit1 = function (armed) {
    if (!armed.length) return;
    var rect = function (e) { return e.getBoundingClientRect(); }, mid = function (r) { return [r.left + r.width / 2, r.top + r.height / 2]; };
    var least = Math.min.apply(0, armed.map(function (e) { var r = rect(e); return Math.min(r.width, r.height); }));
    if (!(least < 44)) return;
    var cs = armed.map(function (e) { return mid(rect(e)); }), gap = Infinity;
    cs.forEach(function (a, i) { cs.forEach(function (b, k) { if (k > i) gap = Math.min(gap, Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))); }); });
    /* far apart: a target of its own over each small part, 44 px or, where parts stand closer, the gap between them (each finger then
       lands on the nearest part's target). The targets follow their parts: Content Canvas may draw the picture at its size a little
       later, so they are placed again every 25 ms until the picture has held still 100 ms (AI proposed, KIT.128, 6 Dec 2026;
       BOOK-Q-35666-hots102-2 at 7/8/9 eighths: the targets stood 55 px apart, 109 to 134 px right of dots 43 px apart, and a tap on a
       dot was not taken) */
    var spread = function () { var c2 = armed.map(function (e) { return mid(rect(e)); }), g = Infinity;
      c2.forEach(function (a, i) { c2.forEach(function (b, k) { if (k > i) g = Math.min(g, Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]))); }); }); return g; };
    var targets = function () {
      var S = stageEl.getBoundingClientRect(), k = K(), g = spread(), side = Math.min(44, isFinite(g) ? g : 44), sig = [];
      hits.forEach(function (t) { var r = rect(t.__part), c = mid(r), w = Math.max(side, r.width) / k, h = Math.max(side, r.height) / k;
        Object.assign(t.style, { left: ((c[0] - S.left) / k + stageEl.scrollLeft - w / 2) + 'px', top: ((c[1] - S.top) / k + stageEl.scrollTop - h / 2) + 'px', width: w + 'px', height: h + 'px' });
        sig.push(Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(w)); });
      return sig.join(' '); };
    if (gap >= 44 || (gap >= 30 && least <= gap / 2)) {   // far apart, or small parts (dots) nearly so: targets of their own
      armed.forEach(function (e) { var r = rect(e); if (Math.min(r.width, r.height) >= 44) return;
        var t = document.createElement('div'); t.className = 'wxcc-hit'; t.setAttribute('aria-hidden', 'true'); t.__part = e;
        var pass = function (ev) { ev.preventDefault(); ev.stopPropagation(); var b = e.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 };
          ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'].forEach(function (k) { e.dispatchEvent(new MouseEvent(k, o)); }); };
        t.addEventListener('click', pass); stageEl.appendChild(t); hits.push(t); });
      if (!hits.length) return;
      var wasT = targets(), nT = 0, stillT = 0, saidT = false, mine = hits.slice();
      (function track() { if (hits[0] !== mine[0]) return; var now = targets(); if (now !== wasT) { wasT = now; stillT = 0; } else if (++stillT >= 4 && !saidT) { saidT = true; SETTLED(); }
        if (++nT < 60) setTimeout(track, 25); else if (!saidT) { saidT = true; SETTLED(); } })();
      return 'settling';
    }
    // close together: drawn larger, the model (what Content Canvas drew, not an overlay) never larger than the stage, and the stage brought
    // round to it. A widget that shows its own zoomed band of tap targets (CBFDW08's narrow strips, cc08-ai) is not zoomed again
    if (layer.querySelector('[data-cc-zoom]')) return;
    /* the places a move will fill count too: a group Content Canvas has not shown yet (hidden: no box of its own, CBFDW09's groups before
       the child's deal) is measured from its drawing's place, so the things dealt land inside the stage, and the stage never has to
       be brought round under the child's taps (G4 Q11, M08-A02 g3 step 2: the pots dealt landed above the stage's top) */
    var unshown = function () { return [].slice.call(P.board.querySelectorAll('[data-cc-part="group"][hidden]')).map(function (g) {
      var s = g.ownerSVGElement, M = s && s.getScreenCTM && s.getScreenCTM(); if (!M) return null;
      var x = +g.getAttribute('x'), y = +g.getAttribute('y'), w = +g.getAttribute('width'), h = +g.getAttribute('height'); if (!(w > 0 && h > 0)) return null;
      var pt = function (a, b) { var q = s.createSVGPoint(); q.x = a; q.y = b; return q.matrixTransform(M); }, p0 = pt(x, y), p1 = pt(x + w, y + h);
      return { left: Math.min(p0.x, p1.x), right: Math.max(p0.x, p1.x), top: Math.min(p0.y, p1.y), bottom: Math.max(p0.y, p1.y), width: Math.abs(p1.x - p0.x), height: Math.abs(p1.y - p0.y) }; }).filter(Boolean); };
    var box = function () { var rs = [].slice.call(P.board.querySelectorAll('[data-cc-part]')).filter(function (e) { return !e.closest('.cc08-ai-layer, [data-cc-zoom]'); }).map(rect).filter(function (r) { return r.width || r.height; }).concat(unshown());
      return { l: Math.min.apply(0, rs.map(function (r) { return r.left; })), r: Math.max.apply(0, rs.map(function (r) { return r.right; })),
        t: Math.min.apply(0, rs.map(function (r) { return r.top; })), b: Math.max.apply(0, rs.map(function (r) { return r.bottom; })) }; };
    var m = box(), k0 = K(), z = Math.min(46 / least, (stageEl.clientWidth - 16) / Math.max(1, (m.r - m.l) / k0), (stageEl.clientHeight - 16) / Math.max(1, (m.b - m.t) / k0));
    if (!(z > 1.05)) return;
    /* taller too: a board held by the box's height grew none as it widened (B132; G4 Q868's sheet stayed 212 px wide, its parts 23) */
    var grow = function (by) { var h = layer.offsetHeight; layer.style.width = Math.floor(layer.offsetWidth * by) + 'px'; layer.style.height = Math.floor(h * by) + 'px'; };
    grow(z); stageEl.classList.add('wide');
    var centre = function () { if (!stageEl.classList.contains('wide')) return; var S2 = stageEl.getBoundingClientRect(), m2 = box(), k2 = K();
      stageEl.scrollLeft += ((m2.l + m2.r) / 2 - (S2.left + S2.width / 2)) / k2; stageEl.scrollTop += ((m2.t + m2.b) / 2 - (S2.top + S2.height / 2)) / k2; };
    // Content Canvas may draw the model at its new size a little later (a cut sheet's grid, G4 Q868, Q869: about 40 ms), so the stage is
    // brought round again whenever the model's size changes, looked at every 25 ms for 1.5 s; centred only at once, from the old size,
    // the wider sheet's end stood past the stage, under the words, and its last parts could not be seen or tapped
    var size = function () { var b = box(); return Math.round(b.r - b.l) + ',' + Math.round(b.b - b.t); }, was = size(), n = 0;
    centre();
    /* the board is said to wait (data-wx-ready) only once the picture has held its size 100 ms, so nothing moves under a tap from then
       on (AI proposed, KIT.128, 6 Dec 2026; CBSE-Q-1104393 step 2: a tap given as the board waited landed while the pizzas still grew,
       and missed) */
    /* and the whole picture inside the stage, with a margin (AI proposed, KIT.128, 6 Dec 2026; G4 Q868, G4-35657-0172: the widened card
       stood 20 px above the stage's top, its 9 parts cut; CBSE-Q-623695 step 3: the top row of the opened sheet an 8 px sliver). Content
       Canvas draws the model at its new width with its own height, which can be more than the stage holds; the stage cannot scroll above
       its top, so the picture is drawn narrower until it fits, then brought round again */
    var still = 0, said = false, shrunk = 0, fits = function () { var S3 = stageEl.getBoundingClientRect(), m3 = box(), hh = m3.b - m3.t, ww = m3.r - m3.l;
      return hh <= S3.height - 16 && ww <= S3.width - 16 ? 1 : Math.min((S3.height - 16) / Math.max(1, hh), (S3.width - 16) / Math.max(1, ww)); };
    (function settle() { if (++n > 80 || !stageEl.classList.contains('wide')) { if (!said) { said = true; SETTLED(); } return; }
      var now = size(); if (now !== was) { was = now; still = 0; centre(); }
      else if (++still >= 4 && !said) { var k = fits();
        if (k < 1 && shrunk < 3) { shrunk++; still = 0; grow(k); }
        else { centre(); said = true; SETTLED(); } }
      setTimeout(settle, 25); })();
    return 'settling';
  };
  /* a tap given while the board still answers a wrong tap is taken, never lost (AI proposed, KIT.128; G4 Q218 step 2: a wrong tap on part
     2, then at once the right one on part 0, was dropped, and the child had to tap again). After a wrong tap the board holds its verdict
     (the ✗ held ~450 ms, then what a wrong tap plays) and hears no tap until it waits again. A tap on the picture in that time is kept
     (the last one), held back from the board, and given to it as the board waits again, judged then like any tap. A right answer ends
     the step and lets a kept tap go; if the board does not wait again within 3 s, the kept tap is given then.
     A right tap on a step that wants several parts (a gesture that adds, G4 Q58 step 2: "Tap each coloured triangle", 6 of 18) is held
     the same way (AI proposed, KIT.128, 14 Dec 2026): the board marks the part (its respond, the mark held ~450 ms) and hears no tap until
     the mark has played, so a second triangle tapped within about half a second was lit and numbered by the page but never taken, and
     the step never ended. After such a right tap the taps are kept for the respond's hold and given in turn; every tap kept is given, in
     the order tapped, not only the last */
  var HOLD = false, HOLDNEXT = false, HELD = [], holdT = 0;
  var TAPS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
  var tapOf = function (el) { return el && el.closest && el.closest('[data-cc-tap],[data-cc-part],[data-cc-option],[data-cc-choosable]'); };
  var GIVING = false;   // a tap the page gives the board (a kept tap, the take-over's): the child made it once already, so it is no repeat
  var give = function (el) { if (!el || !el.isConnected) return; var b = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 };
    GIVING = true; try { TAPS.forEach(function (k) { el.dispatchEvent(new MouseEvent(k, o)); }); } finally { GIVING = false; } };
  /* the record's right answer tapped on the board (the take-over above): the parts its keys name (the key's last number is the part's
     place, as the bridge keys a tap: pre + part), else, for a count, the parts of the first set the step's until names (whole groups), else
     the first parts not yet on, until the count is on; a count by the child (tapCount) taps every part not yet counted; a deal taps every
     loose thing. One tap after another, as the board takes them. -> how many taps were made */
  var rightTaps = function (stepSpec, a, isDone, base) {
    var ex = (stepSpec || {}).expect || {}, did = (stepSpec || {}).do || [], sl = function (t) { return new Promise(function (r) { setTimeout(r, t); }); };
    var isAi = function (n) { return did.some(function (x) { return x && x.ai === n; }); };
    var on = function () { return [].slice.call(P.board.querySelectorAll('[data-cc-part][aria-pressed]')).filter(function (e) { return !e.closest('.cc08-ai-layer, [data-cc-zoom]'); }); };
    /* the board's rule for the step (expect.right): the whole (args.row) or the part (args.part) it is right on, wherever in the rule it sits */
    var rin = (function f(x) { if (!x || typeof x !== 'object') return null;
      if (Array.isArray(x.in) && /^args\.(row|part)$/.test(x.in[0]) && x.in[1] && Array.isArray(x.in[1].lit)) return x.in;
      for (var k in x) { var v = x[k], l = Array.isArray(v) ? v : [v]; for (var j = 0; j < l.length; j++) { var r = f(l[j]); if (r) return r; } } return null; })(ex.right);
    var list = [], rlit = rin ? rin[1].lit : null, every = did.some(function (x) { return x && x.all && /Arm$/.test(String(x.ai || '')); });   /* every one armed is to be tapped (rowArm all) */
    var ue = ex.until && Array.isArray(ex.until.every) && ex.until.every[0] && Array.isArray(ex.until.every[0].lit) ? ex.until.every[0].lit : null;
    if (ue && rlit) { rlit = ex.until.every[1] && ex.until.every[1].overlaps ? ue.map(function (l) { return l[0]; }) : ue; every = true; }   /* the step ends once every one the until names is picked (pickRow until every): each in turn; one piece of each whole (chartTap): its first */
    var req = ex.right && Array.isArray(ex.right['==']) && ex.right['=='][0] === 'index' ? [ex.right['=='][1]]   /* right on one place: {"==": ["index", n]} */
      : ex.right && Array.isArray(ex.right.in) && ex.right.in[0] === 'index' && ex.right.in[1] && Array.isArray(ex.right.in[1].lit) ? ex.right.in[1].lit.slice(0, ex.picks === 'add' ? undefined : 1) : null;   /* or on any of these, every one when the picks add up */
    var many = ex.until && Array.isArray(ex.until['>=']) && ex.until['>='][0] && ex.until['>='][0].len === 'picked' && ex.until['>='][1] ? +ex.until['>='][1].lit : 0;   /* so many picked */
    /* what the child can tap: the board's armed parts, or a widget's own tap layer over it (cc08-ai's lines and parts, role=button) */
    var tappable = [].slice.call(layer.querySelectorAll('[data-cc-part][role="button"], [data-cc-part][aria-pressed], [data-cc-tap]'));
    var byI = function (i, kind) { var at = tappable.filter(function (e) { return e.isConnected && String(e.dataset.i) === String(i) && (!kind || e.getAttribute('data-cc-part') === kind); });
      return at.filter(function (e) { return e.closest('.cc08-ai-tap'); })[0] || at[0] || P.board.querySelector('[data-cc-part' + (kind ? '="' + kind + '"' : '') + '][data-i="' + i + '"]'); };
    base = (base || []).map(String);
    if (isAi('cc09d.deal')) list = function () { return [].slice.call(P.board.querySelectorAll('[data-cc-part="thing"][data-cc09-room]')).slice(0, 1); };
    else if (isAi('tapCount')) list = function () { var cs = [].slice.call(P.board.querySelectorAll('[data-cc-part="cell"]')).filter(function (e) { return !e.closest('.cc08-ai-layer, .cc08-ai-tapparts, [data-cc-zoom]'); });
      return cs.filter(function (e) { return !P.board.querySelector('text[data-cc08-count="' + e.dataset.i + '"]'); }).slice(0, 1); };
    else if (isAi('tapDots') && rlit) list = (function () {   /* a line found by joining two dots (cc08-ai tapDots): the two dots that end it, one after the other; every line it wants when it wants all */
      var td = did.filter(function (x) { return x && x.ai === 'tapDots'; })[0] || {}, ls = td.all && Array.isArray(td.want) ? td.want : rlit.slice(0, 1);
      var ds = [].slice.call(layer.querySelectorAll('[data-cc-part="dot"][data-lines]'));
      var out = [].concat.apply([], ls.map(function (N) { N = String(N); return ds.filter(function (e) { return e.getAttribute('data-lines').split(' ').indexOf(N) >= 0; }).slice(0, 2); }));
      var held = ds.filter(function (e) { return e.getAttribute('aria-pressed') === 'true'; })[0];   /* a dot the child left held: the line starts from it, else it is let go first */
      if (held) { var at = out.slice(0, 2).indexOf(held); if (at >= 0) out.splice(at, 1); else out.unshift(held); }
      return out; })();
    else if (rlit && rin[0] === 'args.row') list = (function () {   /* each whole looked up as it is tapped: a pick redraws the board's row hits, and the next waits for the board to wait again */
      var rs = rlit.slice(0, every ? rlit.length : 1), k = 0;
      var f = function () { while (k < rs.length) { var r = rs[k++], e = layer.querySelector('[data-cc-part="row-hit"][data-r="' + r + '"]') || layer.querySelector('[data-cc-part][role="button"][data-r="' + r + '"]') || layer.querySelector('[data-cc-part][data-r="' + r + '"]'); if (e) return [e]; } return []; };
      f.ready = true; return f; })();
    else if (rlit && rin[0] === 'args.part') list = (function () {   /* any k parts (until: k shaded, or one of the sets of k): the first k of the rule's list */
      var u = ex.until || {}, k = u['>='] && u['>='][0] && u['>='][0].len === 'values.shaded' ? +u['>='][1].lit - base.length : u.some && u.some[1] && u.some[1].within ? u.some[0].lit[0].length : 0;
      return (k > 0 ? rlit.slice(0, k) : rlit.slice(0, every ? rlit.length : 1)).map(function (i) { return byI(i); }).filter(Boolean); })();
    else if (ex.gesture && req) list = (function () { var k = 0;   /* each place looked up as it is tapped, once the board waits again */
      var f = function () { while (k < req.length) { var i = req[k++], e = byI(i, ex.part) || layer.querySelectorAll('[data-cc-part="' + (ex.part || 'cell') + '"]')[i]; if (e && e.isConnected && e.getAttribute('aria-pressed') !== 'true') return [e]; } return []; };
      f.ready = true; return f; })();
    else if (ex.gesture && many > 0) list = (function () { var seen = {};   /* tap the step's parts in turn, each once, until the board has its count */
      var pool = tappable.filter(function (x) { return !ex.part || x.getAttribute('data-cc-part') === ex.part; });
      if (!pool.length) pool = [].slice.call(P.board.querySelectorAll('[data-cc-part="' + (ex.part || 'cell') + '"]')).filter(function (x) { return !x.closest('.cc08-ai-layer, [data-cc-zoom]'); });
      return function () { var e = pool.filter(function (x) { return (!ex.part || x.getAttribute('data-cc-part') === ex.part) && !seen[x.dataset.i] && x.isConnected; })[0]; if (e) seen[e.dataset.i] = 1; return e ? [e] : []; }; })();
    else if (ex.gesture && Array.isArray(ex.index) && ex.index.length) list = ex.index.map(function (i, k) { return byI(i, ex.part) || layer.querySelectorAll('[data-cc-part="' + (ex.part || 'cell') + '"]')[i]; })
      .filter(function (e) { return e && e.getAttribute('aria-pressed') !== 'true'; });
    else if (a.count != null) {
      var sets = (function f2(x) { if (!x || typeof x !== 'object') return null;
        if (Array.isArray(x.some) && x.some[0] && Array.isArray(x.some[0].lit) && Array.isArray(x.some[0].lit[0])) return x.some[0].lit;
        for (var k in x) { var v = x[k], l = Array.isArray(v) ? v : [v]; for (var j = 0; j < l.length; j++) { var r = f2(l[j]); if (r) return r; } } return null; })(ex.until);
      var all = on();
      /* the child's own picks: the parts on now that were not on as the step first waited (the question's givens stay) */
      var mine = all.filter(function (e) { return e.getAttribute('aria-pressed') === 'true' && base.indexOf(String(e.dataset.i)) < 0; });
      /* where any one of several sets is right (a share: any group), the one the child picked most of, so their picks stay and only
         what is missing is added; the first where none was picked (B187, 10 Dec 2026: three of the middle group were cleared and the
         first group painted) */
      var near = function (s) { var l = s.map(String); return mine.filter(function (e) { return l.indexOf(String(e.dataset.i)) >= 0; }).length; };
      var want = sets && sets.length ? sets.reduce(function (b, s) { return near(s) > near(b) ? s : b; }, sets[0]).map(String) : null;
      var pick = want ? all.filter(function (e) { return want.indexOf(String(e.dataset.i)) >= 0; }) : all;
      var need = a.count - mine.length;
      var off = want ? mine.filter(function (e) { return want.indexOf(String(e.dataset.i)) < 0; }) : need < 0 ? mine.slice(need) : [];   /* a wrong pick let go first */
      list = off.concat(pick.filter(function (e) { return e.getAttribute('aria-pressed') !== 'true' && base.indexOf(String(e.dataset.i)) < 0; }).slice(0, Math.max(0, want ? pick.length : need)));
    } else {
      list = (a.accept || []).map(function (k) { var w = String(k).match(/^(\d+):(\d+)$/);
        if (w) return layer.querySelector('[data-cc-part="cell"][data-r="' + w[1] + '"][data-p="' + w[2] + '"]');
        var m = String(k).match(/(\d+)$/), i = m ? m[1] : null; return i == null ? null : byI(i); }).filter(Boolean);
    }
    var n = 0, next = typeof list === 'function' ? list : function () { var e = list.shift(); return e ? [e] : []; };
    var ready = function () { if (!list.ready || !n) return Promise.resolve(); var t0 = Date.now();
      return (function w() { return P.board.hasAttribute('data-wx-ready') || Date.now() - t0 > 3000 ? Promise.resolve() : sl(100).then(w); })(); };
    return (function go() { if (!alive || isDone() || n > 40) return Promise.resolve(n);
      return ready().then(function () { if (!alive || isDone()) return n; var e = next()[0]; if (!e) return n;
        give(e); n++; return sl(isAi('cc09d.deal') ? 900 : 380).then(go); }); })();
  };
  /* the first tap kept is given; the rest wait for the hold that tap starts (a part judged again), or are given in turn where it starts none */
  var endHold = function (take) { clearTimeout(holdT); var el = take ? HELD.shift() : null; HOLD = false; HOLDNEXT = false; if (!take) HELD = [];
    if (el) setTimeout(function () { give(el); setTimeout(function () { if (HELD.length && !HOLD && !HOLDNEXT) endHold(true); }, 60); }, 0); };
  var startHold = function (ms) { HOLD = true; clearTimeout(holdT); holdT = setTimeout(function () { endHold(true); }, ms > 0 ? ms : 3000); };
  var holdAfter = function (ms) { HOLDNEXT = ms > 0 ? ms : true; };   // a tap heard as it lands (pointerdown): the hold starts once its own click is through; a wrong tap's ends as the board waits again, a right tap's after ms
  TAPS.forEach(function (k) { P.board.addEventListener(k, function (e) {
    var t = tapOf(e.target); if (!t || !P.board.contains(t)) return;
    if (HOLD) { e.stopImmediatePropagation(); e.preventDefault(); if (k === 'click' && HELD.indexOf(t) < 0) HELD.push(t); return; }
    if (k === 'click' && HOLDNEXT) { var hm = HOLDNEXT; HOLDNEXT = false; setTimeout(function () { startHold(hm); }, 0); }
  }, true); });
  /* taps kept until the child submits (30 Dec 2026, Hithesh: "Let me click on random stuff. Once I click Submit, then reveal"). While KEEP
     is on, a tap on the picture is not heard by the board: the part only takes the picked look (two dots, a line drawn between them in the
     picked colour), and a tap on a picked part lets it go. keep(false) lets them all go; giveKept() hands them to the board, in the order
     tapped, which then judges them and plays its own right or wrong, sound and all. onKeep(n) tells the page how many are kept */
  var KEEP = false, KEPT = [], onKeep = null, PRE = null, KSEL = '[data-cc-tap],[data-cc-part],[data-cc-option],[data-cc-choosable],[data-cc-target]';
  var keptOf = function (t) { if (!t || !t.closest) return null; var h = t.closest('.wxcc-hit'); if (h && h.__part) t = h.__part; var x = t.closest(KSEL); return x && stageEl.contains(x) ? x : null; };
  var lookOf = function (x) { return x.closest('[data-cc-target]') || x.querySelector('[data-cc-target]') || x; };
  var small = function (x) { if (/^dot\b/i.test(lookOf(x).getAttribute('aria-label') || '')) return true; var r = x.getBoundingClientRect(); return r.width < 44 && r.height < 44; };   /* a dot (its hit ring is wider than it looks) */
  var looks = function () {
    if (PRE && PRE.parentNode) PRE.parentNode.removeChild(PRE); PRE = null;
    [].forEach.call(stageEl.querySelectorAll('[data-wx-kept]'), function (e) { e.removeAttribute('data-wx-kept'); var w = e.getAttribute('data-wx-was'); e.removeAttribute('data-wx-was');
      try { root.ContentCanvas.targetState(e, w || 'default'); } catch (x) { e.setAttribute('data-state', w || 'default'); } });
    KEPT.forEach(function (x) { var e = lookOf(x); e.setAttribute('data-wx-was', e.getAttribute('data-state') || 'default'); e.setAttribute('data-wx-kept', '');
      try { root.ContentCanvas.targetState(e, 'selected'); } catch (y) { e.setAttribute('data-state', 'selected'); } });
    if (KEPT.length === 2 && KEPT.every(small)) { var A = lookOf(KEPT[0]), B = lookOf(KEPT[1]), svg = A.ownerSVGElement;
      if (svg && svg === B.ownerSVGElement) try {
        var mid = function (e) { var bb = e.getBBox(); return new DOMPoint(bb.x + bb.width / 2, bb.y + bb.height / 2).matrixTransform(e.getScreenCTM()).matrixTransform(svg.getScreenCTM().inverse()); };
        var p = mid(A), q = mid(B), top = A; while (top.parentNode && top.parentNode !== svg) top = top.parentNode;
        PRE = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        PRE.setAttribute('x1', p.x); PRE.setAttribute('y1', p.y); PRE.setAttribute('x2', q.x); PRE.setAttribute('y2', q.y);
        PRE.setAttribute('class', 'wxcc-kept-line'); PRE.setAttribute('pointer-events', 'none');
        PRE.style.cssText = 'stroke:oklch(0.55 0.2 295);stroke-width:4;stroke-linecap:round;';
        svg.insertBefore(PRE, top.parentNode === svg ? top : null);
      } catch (z) { PRE = null; try { console.warn("kept line", z && z.message); } catch (w) {} } }
    if (KEPT.length) stageEl.setAttribute('data-wx-keeping', ''); else stageEl.removeAttribute('data-wx-keeping');   /* a new try: the last try's wrong marks step back (the page's CSS) */
    if (onKeep) try { onKeep(KEPT.length); } catch (e) { /* the page's */ } };
  var onKeepTap = function (e) {
    if (!KEEP || GIVING || e[KEEP_OWN]) return; var x = keptOf(e.target); if (!x) return;
    e.stopImmediatePropagation(); e.preventDefault(); if (e.type !== 'click') return;
    if (!KEPT.length) unwrong();   /* a new try: the last one's wrong marks go */
    var at = KEPT.indexOf(x); if (at >= 0) KEPT.splice(at, 1); else { if (KEPT.length >= 2 && small(x) && KEPT.every(small)) KEPT = []; KEPT.push(x); }
    looks(); };
  var KEEP_OWN = '__wxGiven';
  TAPS.forEach(function (k) { stageEl.addEventListener(k, onKeepTap, true); });
  var keep = function (on, cb) { KEEP = !!on; if (cb !== undefined) onKeep = cb; if (!KEEP) { KEPT = []; looks(); } };
  /* a kept part is found again as it is given: the board redraws its parts as it takes a tap (the second dot kept was no longer on the page) */
  var sigOf = function (x) { return [x.tagName, x.getAttribute('aria-label'), x.getAttribute('data-cc-target'), x.getAttribute('data-i'), x.getAttribute('data-r'), x.getAttribute('data-cc-part')].join('|'); };
  var again = function (el, sig) { if (el.isConnected) return el; return [].filter.call(stageEl.querySelectorAll(KSEL), function (x) { return sigOf(x) === sig; })[0] || null; };
  /* 30 Dec: Submit hands the kept taps over. While the board takes them (it redraws after each), a still copy of the picks stays on top,
     so the child's line and dots never vanish before the answer shows; each tap goes as soon as the board waits again (it was 420 ms) */
  var giveKept = function () { var list = KEPT.map(function (x) { return [x, sigOf(x)]; }), cover = null;
    try { var op = stageEl.offsetParent; if (op && list.length) { cover = stageEl.cloneNode(true); cover.setAttribute('aria-hidden', 'true'); cover.removeAttribute('id');
      [].forEach.call(cover.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
      cover.style.cssText += ';position:absolute;margin:0;left:' + stageEl.offsetLeft + 'px;top:' + stageEl.offsetTop + 'px;width:' + stageEl.offsetWidth + 'px;height:' + stageEl.offsetHeight + 'px;pointer-events:none;z-index:50;transform:none;animation:none;';
      op.appendChild(cover); } } catch (e) { cover = null; }
    KEPT = []; looks(); KEEP = false;
    var ready = function () { return new Promise(function (r) { var t0 = Date.now(); (function w() { if (READY || Date.now() - t0 > 600) r(); else setTimeout(w, 20); })(); }); };
    var lift = function () { if (!cover) return; var c = cover; cover = null; requestAnimationFrame(function () { try { c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished.then(function () { c.remove(); }, function () { c.remove(); }); } catch (e) { c.remove(); } setTimeout(function () { c.remove(); }, 600); }); };
    setTimeout(lift, 2000);
    return list.reduce(function (pr, it, i) { return pr.then(function () { return (i ? ready() : Promise.resolve()).then(function () { give(again(it[0], it[1])); }); }); }, Promise.resolve())
      .then(function () { lift(); return list.length; }); };
  var WAITERS = [];   // the page's own lookups as the board waits on the child (pictures: a row drawn by the step's opening moves)
  /* the stage holds still while a step waits on a tap (AI proposed, KIT.128, 6 Dec 2026; CBSE-Q-1104393 step 2): the picture is fitted
     once, as the step first waits, and stays so through its wrong tries. A wrong try's wait again took the fit off and fitted it anew
     (the pizzas shrank back, the stage scrolled home, then grew again, or stayed small), so a tap meanwhile landed on a moving part and
     could miss. The fit comes off as the step ends */
  var FITTED = false, SETTLED = function () {}, fitSeq = 0;
  var onWait = function (w) { if (w) WAITERS.slice().forEach(function (fn) { fn(); });
    if (P.board) {
      if (!w) { fitSeq++; FITTED = false; SETTLED = function () {}; setTimeout(unfit, 0); P.board.removeAttribute('data-wx-ready'); }
      else if (w.again && FITTED) P.board.setAttribute('data-wx-ready', '');
      else { var seq = ++fitSeq; P.board.removeAttribute('data-wx-ready');
        var ready = function () { if (seq === fitSeq && READY) P.board.setAttribute('data-wx-ready', ''); };
        SETTLED = ready; setTimeout(function () { if (seq === fitSeq) fitTaps(ready); }, 0); }
    }
    if (HOLD || HOLDNEXT) endHold(!!w);
    if (!w) { READY = false; return; } READY = true; if (QUEUED) { var x = QUEUED; QUEUED = null; setTimeout(function () { dispatch(x); }, 0); } };
  /* a tap on a part the board has armed: the board judges it and plays what follows, so it no longer waits on the child until it says
     so again (a wrong tap's afterWrong ends by waiting again); a play that taps waits for that before its next tap */
  P.board.addEventListener('pointerdown', function (e) { var t = e.target && e.target.closest && e.target.closest('[data-cc-tap]'); if (t && P.board.contains(t)) P.board.removeAttribute('data-wx-ready'); }, true);
  /* a step's verdict marks leave as the next step opens (AI proposed, KIT.128): the board marks a component it judges with its state's
     badge ("✓ Correct", "× Wrong") and never takes it off, and a wrong part's ✗ may still stand; neither belongs to the new step (G4 Q203:
     step 4's "Correct" stood through step 5). Only a judged state goes back to default; a right part's ✓ mark stays, as Content Canvas
     keeps it until the stage changes */
  /* a part the child got right goes back to what was built on it as the next step opens (B081, B097; behaviours list, 10 Dec 2026): the
     right verdict's green stood on every part through the later steps and hid the colours the steps had laid (G4 Q454 step 4 asked about
     "the blue stripes you took" with all 8 stripes green; Q533's chocolate). Its shading and its named colour stay: Content Canvas's unjudge
     takes off only the verdict */
  function unjudgeRight(board) { try { [].forEach.call(board.querySelectorAll(['correct', 'revealed'].map(function (v) { return 'svg [data-cc-part="cell"][data-state="' + v + '"], svg [data-cc-part="tint"][data-state="' + v + '"]'; }).join(', ')), function (e) { root.ContentCanvas.unjudge(e); }); } catch (e) { /* no marks */ } }   /* revealed too: a part the board showed as the answer (B170) hid the built colours as a right one did (B097, 11 Dec) */
  /* the finished picture: right shows green a beat, then, where it holds two colour groups or more, they come back, so what was built can
     still be told apart (B097; G4 Q97: the whole strip stood green, Mogra and Hibiscus alike) */
  function groupsBack() { if (!alive || !P.board.isConnected) return; var es = [].slice.call(P.board.querySelectorAll('svg [data-cc-part="cell"][data-hue]')), hues = {};
    es.forEach(function (e) { hues[e.getAttribute('data-hue')] = 1; }); if (Object.keys(hues).length < 2) return;
    RIGHTS = {}; unjudgeRight(P.board); es.forEach(function (e) { if (e.getAttribute('data-state') !== 'default') try { root.ContentCanvas.targetState(e, 'default'); } catch (x) { e.setAttribute('data-state', 'default'); } }); }
  var unmark = function () {
    RIGHTS = {};   // F10: the right parts kept their hue through the step's end; the next step opens on the plain picture
    try { root.ContentCanvas.unjudge(P.board, { only: 'wrong' }); } catch (e) { /* no marks */ }
    unjudgeRight(P.board);
    /* a fold's verdict on its line (CBFDW08's named lines, cc08-ai: red and dashed when the sides do not cover, green when they do) leaves
       too, so the next step opens on the plain lines and never shows the earlier tries, nor which line was right (AI proposed, KIT.128,
       6 Dec 2026; BOOK-Q-43974-p79s1-2-f4: line T stood red through step 2, T and Q through step 3, P green as step 4 asked which line
       cuts the star in halves). The line and its letter stay */
    [].forEach.call(layer.querySelectorAll('.cc08-ai-named[data-verdict], .cc08-ai-named[data-state="correct"], .cc08-ai-named[data-state="wrong"], .cc08-ai-name[data-verdict]'), function (n) { n.removeAttribute('data-verdict');
      /* a line is Content Canvas's target · line (D9): its verdict (Content Canvas's judge, its x with it) is taken off, and its state goes back,
         live (default) or standing (muted) */
      if (n.hasAttribute('data-cc-target')) try { root.ContentCanvas.unjudge(n); root.ContentCanvas.targetState(n, n.hasAttribute('data-live') ? 'default' : 'muted'); } catch (e) { /* no state */ } });
    /* a part laid on a way already had (CBFDW08 layhad) keeps its place and loses its verdict: its red or green and its mark left with the
       step that asked (B197; G4 Q203: the red part and its cross stood through the last step and the finished screen) */
    /* one that did not cover leaves the picture with its verdict: its bare outline stayed over the drawn ways to the finished screen
       (B003; G4 Q171). One that covers stays */
    [].forEach.call(layer.querySelectorAll('.cc08-ai-laid[data-verdict]'), function (n) { if (n.getAttribute('data-verdict') === 'wrong') n.style.visibility = 'hidden'; n.removeAttribute('data-verdict'); try { root.ContentCanvas.unjudge(n); } catch (e) { /* no mark */ } n.removeAttribute('data-state'); });
    /* the dots a judged line lit (cc08-ai paintDots: Books' one verdict path, 9 Dec 2026) go back with it */
    [].forEach.call(layer.querySelectorAll('[data-cc-part="dot"][data-cc08-dot]'), function (n) { n.removeAttribute('data-cc08-dot'); n.removeAttribute('data-cc-target'); n.removeAttribute('data-state'); });
    /* a picture answer's ring (the board's judge on a choosable picture: data-cc-judged on its host) leaves too (AI proposed, KIT.128),
       once it has stood RINGED ms after its step ended: the thin player opened On your own's next part 350 ms after the last one ended,
       and the ring stood that while; PBPlayer2 opens it at once, so the ring went 4 ms after it was set and the child never saw the
       right picture ringed (D10, G6: test_a_pictures_ring_leaves_as_the_next_step_opens). Only the rings standing now are taken off */
    var hs = P.handles && P.handles.__host || {}, rung = Object.keys(hs).filter(function (k) { var e = hs[k]; return e && e.dataset && e.dataset.ccJudged; });
    var judged = function (k) { var h = P.handles[k]; if (k.indexOf('__') === 0 || !h || typeof h.getConfig !== 'function') return false;
      try { var st = h.getConfig().state; return st === 'correct' || st === 'wrong'; } catch (e) { return false; } };   // not a component
    var reset = function (k) { try { P.handles[k].setState('default'); } catch (e) { /* gone */ } };
    var later = Object.keys(P.handles || {}).filter(judged), now = later.filter(function (k) { return rung.indexOf(k) < 0; }); now.forEach(reset);
    later = later.filter(function (k) { return rung.indexOf(k) >= 0; });
    var off = function () { if (!alive) return; rung.forEach(function (k) { var e = hs[k]; if (e && e.dataset) delete e.dataset.ccJudged; }); later.forEach(reset); };
    var left = RINGED - (Date.now() - ENDED); if (rung.length && left > 0) setTimeout(off, left); else off();
  };
  var RINGED = 350, ENDED = 0;   // the ring's time after its step ended; when the last step ended
  /* what a step drew stays (AI proposed, KIT.128, 6 Dec 2026). A step the child answers on the picture first makes its parts tappable,
     a quiet update that Content Canvas plays by drawing the component again; the numbers a count had written on the parts (countBadge's
     numerals, 1 to n) were drawn beside the parts, not in the component's values, so they went with the old drawing, and Step by step lost
     them as the tap step armed, where On your own and See it done keep them (BOOK-Q-43974-p87s1-marigold step 3, p85s8-5 step 2,
     p84s4-bubble step 4). When a drawing is replaced by one with the same parts (the same names and places, perhaps drawn larger: p85s8-5's
     dhokla grows for the tap), each number is put back on its own part, where it stood against that part. A move that takes numbers away
     (a count that gives way, a recut that makes other parts) still does: only numbers lost with a whole drawing come back, and only onto
     the same parts */
  /* a count's number is a numeral (text, at its x and y) or, on a small thing, Content Canvas's tag on the thing's corner (g.cc-count-tag:
     a disc and its numeral, placed by the disc's centre; F2, Hithesh 9 Dec 2026, MO-06 v18). numAt reads where a number stands, as a
     numeral's x and baseline; numTo puts it there */
  var NUM = '.cc-count-num';
  var discOf = function (n) { return n.tagName === 'text' ? null : n.querySelector('.cc-count-tag-disc'); };
  var numAt = function (n) { var c = discOf(n); return c ? { x: +c.getAttribute('cx'), y: +c.getAttribute('cy') + 6 } : { x: +n.getAttribute('x'), y: +n.getAttribute('y') }; };
  var numTo = function (n, x, y) { var c = discOf(n); if (!c) { n.setAttribute('x', x); n.setAttribute('y', y); return; }
    var dx = x - +c.getAttribute('cx'), dy = y - 6 - +c.getAttribute('cy');
    [].forEach.call(n.children, function (e) { var a = e === c ? ['cx', 'cy'] : ['x', 'y']; if (e.hasAttribute(a[0])) e.setAttribute(a[0], +e.getAttribute(a[0]) + dx); if (e.hasAttribute(a[1])) e.setAttribute(a[1], +e.getAttribute(a[1]) + dy); }); };
  var artefact = function (n) { return n.nodeType !== 1 || n.matches('.cc-count-num, .cc-count-box, .cc-mark-glyph, [data-cc-mark-for]'); };
  var pathOf = function (from, to) { var p = []; for (var n = to; n && n !== from; n = n.parentNode) { var sib = [].filter.call(n.parentNode ? n.parentNode.children : [], function (s) { return !artefact(s) && s.tagName === n.tagName; }); p.unshift([n.tagName, sib.indexOf(n)]); } return p; };
  var follow2 = function (from, p) { var n = from; for (var k = 0; k < p.length && n; k++) { var sib = [].filter.call(n.children, function (s) { return !artefact(s) && s.tagName === p[k][0]; }); n = sib[p[k][1]] || null; } return n; };
  var units = function (p) { return [].filter.call(p.children, function (e) { return e.hasAttribute('data-cc-part') && e.getAttribute('data-i') != null && e.tagName !== 'text' && typeof e.getBBox === 'function'; }); };
  var keyOfUnit = function (e) { return e.getAttribute('data-cc-part') + '#' + e.getAttribute('data-i'); };
  var partsKey = function (p) { return units(p).map(keyOfUnit).join('|'); };
  /* as a number is drawn: the part it numbers (the part it stands in, else the nearest), and where it stands against that part's box: a
     share of the box inside it, a distance from the box's edge outside it (a number under a bed stays the same distance under it) */
  var axis = function (v, lo, len) { return v < lo ? ['before', lo - v] : v > lo + len ? ['after', v - lo - len] : ['in', len ? (v - lo) / len : 0.5]; };
  var at = function (r, lo, len) { return r[0] === 'before' ? lo - r[1] : r[0] === 'after' ? lo + len + r[1] : lo + r[1] * len; };
  var noteNum = function (n) {
    if (n.__wxAt || !n.parentNode) return; var p = numAt(n), x = p.x, y = p.y, tf = n.getAttribute('transform') || '', best = null;
    units(n.parentNode).forEach(function (u) { if ((u.getAttribute('transform') || '') !== tf) return; var b; try { b = u.getBBox(); } catch (e) { return; } if (!b.width && !b.height) return;
      var inb = x >= b.x && x <= b.x + b.width && y - 6 >= b.y && y - 6 <= b.y + b.height, d = Math.hypot(x - (b.x + b.width / 2), y - (b.y + b.height / 2));
      if (!best || (inb && !best.inb) || (inb === best.inb && d < best.d)) best = { u: u, b: b, inb: inb, d: d }; });
    if (best) n.__wxAt = { key: keyOfUnit(best.u), rx: axis(x, best.b.x, best.b.width), ry: axis(y, best.b.y, best.b.height), w: best.b.width, h: best.b.height };
  };
  var keepNums = function (recs) {
    recs.forEach(function (r) {
      [].forEach.call(r.addedNodes, function (n) { if (n.nodeType === 1 && n.isConnected) (n.matches(NUM) ? [n] : [].slice.call(n.querySelectorAll ? n.querySelectorAll(NUM) : [])).forEach(noteNum); });
      [].forEach.call(r.removedNodes, function (old) {
        if (old.nodeType !== 1 || old.isConnected || old.matches(NUM)) return; var nums = [].filter.call(old.querySelectorAll(NUM), function (n) { return n.__wxAt; }); if (!nums.length) return;
        var neu = [].filter.call(r.addedNodes, function (a) { return a.nodeType === 1 && a.tagName === old.tagName && a.className === old.className && a.isConnected; })[0]; if (!neu) return;
        var by = new Map(); nums.forEach(function (n) { var p = n.parentNode; if (!by.has(p)) by.set(p, []); by.get(p).push(n); });
        by.forEach(function (list, p0) {
          var p1 = p0 === old ? neu : follow2(neu, pathOf(old, p0)); if (!p1 || p1.tagName !== p0.tagName || p1.querySelector(':scope > ' + NUM)) return;
          if (partsKey(p0) !== partsKey(p1) || !units(p1).length) return;   // other parts (a recut, a part more or less): the numbers are not theirs
          var byKey = {}; units(p1).forEach(function (u) { byKey[keyOfUnit(u)] = u; });
          list.forEach(function (n) { var w = n.__wxAt, u = byKey[w.key]; if (!u) return; var b; try { b = u.getBBox(); } catch (e) { return; }
            var c = n.cloneNode(true), k = Math.min(b.width / (w.w || b.width || 1), b.height / (w.h || b.height || 1)) || 1;
            numTo(c, at(w.rx, b.x, b.width), at(w.ry, b.y, b.height));
            if (u.getAttribute('transform')) c.setAttribute('transform', u.getAttribute('transform')); else c.removeAttribute('transform');
            var fs = parseFloat(c.style.fontSize); if (fs && Math.abs(k - 1) > 0.01) c.style.fontSize = Math.max(12, Math.min(24, fs * k)) + 'px';
            c.style.opacity = ''; c.removeAttribute('data-rest'); c.__wxAt = Object.assign({}, w, { w: b.width, h: b.height }); p1.appendChild(c); });   // noted at once: a redraw may follow before the observer hears of it
        });
      });
    });
  };
  /* a wrong tap marks the part tapped, never the whole (AI proposed, KIT.128, 6 Dec 2026; BOOK-Q-43974-p87s1-marigold step 3: a tap on a
     rose bed drew every bed red under "× Wrong", the marigold bed too, as if it were wrong as well). Content Canvas's board judges a tap on
     the picture by giving the component its state, which reds every part; where the tap was on a part, the component is given its own
     state back and the part tapped is marked wrong instead (Content Canvas's judge on that part, its × in the part). Each tap takes the
     earlier tap's wrong mark away, so a right tap never stands under a stale "× Wrong" (p85s8-5, CBSE-Q-1182204, p84s4-bubble), and as
     before the next step clears what is left (unmark) */
  var lastTap = null, OVER = '.cc08-ai-layer, .cc08-ai-tapparts, [data-cc-zoom]';
  /* the part tapped, by its name and place (the board may draw the component again as it judges, so the element itself does not last) */
  var partOfTap = function (t) {
    /* a line or a dot is its own part: its drawn strokes carry no place of their own, and its place is not a cell's (G4 Q17: a tap on
       line T marked cell 2 of the star) */
    var tg = t && t.closest && t.closest('[data-cc-part="target"], [data-cc-part="dot"]'), el = tg || (t && t.closest && t.closest('[data-cc-part]')); if (!el || !stageEl.contains(el)) return null;
    var part = el.getAttribute('data-cc-part'), i = el.getAttribute('data-i'), r0 = el.getAttribute('data-r');
    if (tg) return i == null ? { none: true } : { part: part, i: i, r: r0 };
    if (part === 'row-hit') return { part: part, row: [].indexOf.call(P.board.querySelectorAll('[data-cc-part="row-hit"]'), el), at: 0 };   // a whole tapped (wholes side by side): that whole
    if (part === 'row' && r0 != null && el.namespaceURI === 'http://www.w3.org/2000/svg') return { part: part, i: null, r: r0 };   // a whole of wholes side by side, drawn as a row (pickRow: G4 Q16), by its place
    if (i == null) return null;
    if (el.closest(OVER) || part === 'tap') part = null;   // an overlay's target (cc08-ai tapParts): the model's own part of that place
    else if (el.namespaceURI !== 'http://www.w3.org/2000/svg') return null;
    return { part: part, i: i, r: r0 }; };
  /* a part is found by its place, and on wholes side by side by its whole too (data-r: BOOK-Q-43974-p86s1-3, a tap on the strip of 8
     marked the strip of 6) */
  var findPart = function (host, lt) { if (lt.part === 'row-hit') return host.querySelectorAll('[data-cc-part="row-hit"]')[lt.row] || null;
    if (lt.part === 'row') return [].filter.call(host.querySelectorAll('[data-cc-part="row"][data-r="' + lt.r + '"]'), function (x) { return !x.closest(OVER); })[0] || null;
    var w = lt.r != null ? '[data-r="' + lt.r + '"]' : '';
    return [].filter.call(host.querySelectorAll(lt.part ? '[data-cc-part="' + lt.part + '"][data-i="' + lt.i + '"]' + w : '[data-cc-part="cell"][data-i="' + lt.i + '"]' + w + ', [data-cc-part="part"][data-i="' + lt.i + '"]' + w),
    function (x) { return !x.closest(OVER) && x.namespaceURI === 'http://www.w3.org/2000/svg'; })[0] || null; };
  var unwrong = function () {
    Object.keys(P.handles || {}).forEach(function (k) { var h = P.handles[k]; if (k.indexOf('__') === 0 || !h || typeof h.getConfig !== 'function') return;
      try { if (h.getConfig().state === 'wrong') h.setState('default'); } catch (e) { /* not a component */ } });
    try { [].forEach.call(P.board.querySelectorAll('[data-cc-mark][data-state="wrong"]'), function (e) { root.ContentCanvas.unjudge(e); }); } catch (e) { /* no marks */ }
  };
  // CBFDW08's boards only (the other widgets keep the board's own verdicts), and never a row of shapes, which its options judge (pictures)
  var cc08 = function () { return layer.classList.contains('cc08-ai'); };
  var onTapDown = function (e) { if (HOLD || !cc08()) return; var t = tapOf(e.target); if (!t || !P.board.contains(t) || t.closest('.cc08-row')) return; unwrong(); var pt = partOfTap(e.target); lastTap = pt ? Object.assign(pt, { at: Date.now() }) : null; };
  /* Books' one verdict path (9 Dec 2026; verdict_states right and wrong, KIT.27, KIT.64): the board paints the verdict on the part an act names
     (Content Canvas's board.js: the act's detail.target, kept out of its args, on a practice board). A component's own pick (a tap on a part of its drawing) is raised by the
     component, which does not say which part was tapped: the part pressed (lastTap) is named on the act here, found again by its name and
     place when the board judges it (a redraw may have replaced the element). An act that names its part already (cc08-ai's lines and rows)
     is left as it is */
  var namePart = function (e) {
    var d = e.detail, lt = lastTap; if (!d || d.page || !lt || Date.now() - lt.at > 2500 || !cc08()) return; if (d.target) return;
    var host = e.target && e.target.closest ? e.target : null; if (!host || !P.board.contains(host)) return;
    d.target = function () { var el = findPart(host, lt); return el && el !== host ? [el] : []; };
  };
  P.board.addEventListener('cc:act', namePart, true);
  /* was: the board judged the whole component and its state was moved onto the part tapped here (a Learn mark, 450 ms); on a practice board
     the board now paints the part itself (namePart above), and never judges the picture whole */
  var wrongToPart = function (recs) {
    var lt = lastTap; if (!lt || Date.now() - lt.at > 2500 || !cc08() || P.board.closest('[data-context="practice"]')) return;
    var figs = [];
    recs.forEach(function (r) {
      var judged = function (x) { var v = x.getAttribute('data-state'); return (v === 'wrong' || (v === 'correct' && lt.part === 'row-hit')) && !x.hasAttribute('data-cc-mark'); };   // a whole picked right is marked as that whole too
      if (r.type === 'attributes') { if (judged(r.target)) figs.push(r.target); return; }
      [].forEach.call(r.addedNodes, function (n) { if (n.nodeType !== 1 || !n.isConnected) return; [n].concat([].slice.call(n.querySelectorAll('[data-state="wrong"], [data-state="correct"]'))).forEach(function (x) { if (judged(x)) figs.push(x); }); });
    });
    figs.forEach(function (fig) {
      if (!fig.isConnected || lastTap !== lt) return; var own = findPart(fig, lt); if (!own || own === fig) return;
      var hs = P.handles.__host || {}, k = Object.keys(P.handles || {}).filter(function (id) { return id.indexOf('__') !== 0 && hs[id] && hs[id].contains(fig); })[0], h = k && P.handles[k];
      if (!h) return; lastTap = null;
      try { var v = h.getConfig().state; if (v !== 'wrong' && v !== 'correct') return; h.setState('default'); var el = findPart(hs[k], lt);
        if (el) root.ContentCanvas.judge(el, v, { sound: false, hold: 450, at: lt.part === 'row-hit' ? 'beside' : 'inside' }); } catch (x) { /* left as the board drew it */ }
    });
  };
  /* a mark stands clear of the words and numbers on the picture (AI proposed, KIT.128, 6 Dec 2026; BOOK-Q-35666-ex61a-2-2 step 2: the ✓ on
     a tapped quarter was drawn on the quarter's count number; STEP.30, SEE.17: no text overlaps other text). A mark that meets a text on
     the picture is moved inside its own part to the place farthest from that text where it meets none, else beside the part */
  var meets = function (a, b) { return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5; };
  var texts = function (g) { return [].filter.call(layer.querySelectorAll('svg text'), function (t) { if (t === g || !(t.textContent || '').trim()) return false; var r = t.getBoundingClientRect(); if (!r.width || !r.height) return false;
    var cs = getComputedStyle(t); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.05 && !t.closest('[hidden]'); }).map(function (t) { return t.getBoundingClientRect(); }); };
  var clearMark = function (g) {
    if (!g.isConnected) return; var id = g.getAttribute('data-cc-mark-for'), el = id && g.parentNode && g.parentNode.querySelector(':scope > [data-cc-mark="' + id + '"]');
    var others = texts(g); if (!others.some(function (o) { return meets(g.getBoundingClientRect(), o); })) return;
    if (!el || typeof el.getBBox !== 'function') return;
    var b = el.getBBox(), x0 = g.getAttribute('x'), y0 = g.getAttribute('y'), best = null, put = function (x, y) { g.setAttribute('x', x); g.setAttribute('y', y); return g.getBoundingClientRect(); };
    var inFill = function (x, y) { try { return typeof el.isPointInFill !== 'function' || el.isPointInFill(new DOMPoint(x, y)); } catch (e) { return true; } };
    for (var a = 1; a < 8; a++) for (var c = 1; c < 8; c++) {
      var x = b.x + b.width * a / 8, y = b.y + b.height * c / 8 + 8; if (!inFill(x, y - 8)) continue;
      var r = put(x, y); if (others.some(function (o) { return meets(r, o); })) continue;
      var cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2, d = Math.min.apply(0, others.map(function (o) { return Math.hypot(Math.max(o.left - cx, 0, cx - o.right), Math.max(o.top - cy, 0, cy - o.bottom)); }));
      if (!best || d > best.d) best = { x: x, y: y, d: d };
    }
    if (!best) { var bx = b.x + b.width + 16, by = b.y + b.height / 2 + 8, rb = put(bx, by); if (!others.some(function (o) { return meets(rb, o); })) best = { x: bx, y: by }; }
    if (best) put(best.x, best.y); else put(x0, y0);
  };
  var markRaf = 0, clearMarks = function () { markRaf = 0; [].forEach.call(P.board.querySelectorAll('.cc-mark-glyph'), clearMark); };
  /* a step that asks for several parts, each tapped in turn (a gesture that adds, its key a list): each right tap numbers its part, 1, 2,
     3 … in the order tapped, as the child counts them, and a part tapped again keeps its number (AI proposed, KIT.128, 6 Dec 2026;
     G4-35657-0002 step 2, the 6 shaded strips: a right tap showed only a tick, and "counted: 6" stood under no count). RUN is the step's,
     set by ask */
  var RUN = null;
  var runCount = function (recs) {
    if (!RUN || !cc08()) return;
    /* a cell of a bar or grid, or a part of a folded paper (B146; G4 Q868, Q869 "Tap each coloured part") */
    recs.forEach(function (r) { var c = r.target; if (r.type !== 'attributes' || c.getAttribute('data-state') !== 'correct' || !/^(cell|part)$/.test(c.getAttribute('data-cc-part')) || c.closest(OVER)) return;
      var i = c.getAttribute('data-i'); if (i == null || RUN.done[i] || RUN.parts.indexOf(+i) < 0) return; RUN.done[i] = ++RUN.n;
      if (RUN.said) { RUN.said = 0; WAIT && WAIT.tell('', ''); }
      try { var par = c.parentNode, was = [].slice.call(par.querySelectorAll(':scope > ' + NUM)), tick = c.dataset.ccMark && par.querySelector(':scope > [data-cc-mark-for="' + c.dataset.ccMark + '"]');
        if (tick) tick.remove();   // the number is the part's mark (its green stays): a tick beside it would stand on it
        // a number already standing in the part (the whole counted inside its parts, BOOK-Q-35666-ex61a-2-2) gives way to the child's own
        /* never the child's own number on another part: two triangles of one cut cell share its box (G4 Q58: tapping the second half took
           the first half's 1 away, so 2, 4, 6 stood for six taps) */
        var cb = c.getBBox(); [].slice.call(par.querySelectorAll(':scope > ' + NUM)).forEach(function (t) { if (t.hasAttribute('data-wx-run')) return; var tb = t.getBBox(), x = tb.x + tb.width / 2, y = tb.y + tb.height / 2;
          if ((t.getAttribute('transform') || '') === (c.getAttribute('transform') || '') && x >= cb.x && x <= cb.x + cb.width && y >= cb.y && y <= cb.y + cb.height) t.remove(); });
        was = [].slice.call(par.querySelectorAll(':scope > ' + NUM));
        root.ContentCanvas.countBadge([c], { side: 'inside', start: RUN.n, box: false, beat: 0 });
        [].slice.call(par.querySelectorAll(':scope > ' + NUM)).filter(function (t) { return was.indexOf(t) < 0; }).forEach(function (t) { t.setAttribute('data-wx-run', i); }); } catch (e) { /* no count */ } });
  };
  /* the numbers an earlier step's taps wrote leave as the next step opens, where the parts are numbered under them already: one number a
     part, never a stray 1 and 2 left on the bar (B243, B260; G4 Q533 step 3) */
  var dropRunNums = function () {
    [].forEach.call(P.board.querySelectorAll('svg'), function (svg) { var mine = svg.querySelectorAll('[data-wx-run]'); if (!mine.length) return;
      var under = [].some.call(svg.querySelectorAll(NUM), function (n) { return n.tagName === 'text' && !n.classList.contains('cc-count-num-in') && !n.hasAttribute('data-wx-run') && !n.hasAttribute('data-cc-gave-way'); });
      if (under) [].forEach.call(mine, function (n) { n.remove(); }); });
  };
  /* a whole tapped to try a piece on it, where the try does not fill it, loses the tap's right mark: a green whole beside "2 copies laid
     on it" read as the whole the copies fill (G4 Q5 step 2) */
  var triedNoFit = function () {
    [].forEach.call(layer.querySelectorAll('[data-cc-part="fill-verdict"][data-verdict]:not([data-verdict="fills"])'), function (v) {
      var w = v.getAttribute('data-i');
      [].forEach.call(v.ownerSVGElement.querySelectorAll('[data-cc-part="cell"][data-i="' + w + '"][data-state="correct"]'), function (c) {
        Object.keys(RIGHTS).forEach(function (k) { if (RIGHTS[k].part === 'cell' && String(RIGHTS[k].i) === w) delete RIGHTS[k]; });
        try { root.ContentCanvas.unjudge(c); } catch (e) { /* no mark */ } c.removeAttribute('data-state'); }); });
  };
  /* a wrong join of two dots is crossed once, on the dot: the cross of a dot's unseen hit area stood in empty space beside it (G4 Q21, Q203) */
  var oneCross = function () {
    var xs = [].map.call(layer.querySelectorAll('.cc-target-x[data-cc-mark-for]'), function (x) {
      var el = x.parentNode.querySelector('[data-cc-mark="' + x.getAttribute('data-cc-mark-for') + '"]'); return { x: x, hit: !!el && el.getAttribute('data-cc-part') === 'dot-hit' }; });
    if (xs.some(function (m) { return !m.hit; })) xs.forEach(function (m) { if (m.hit) m.x.remove(); });
  };
  /* a tried line that is wrong shows the parts it makes, numbered, so the child sees how many and compares their size (B173; G4 Q17, Q21).
     The shape's outline (its edge; else the cell it cuts deepest) is split along the line, sampled; a line along the edge makes no two parts and
     numbers none */
  var halvesOf = function (g) {
    var h = g.querySelector('.cc-target-line'), m = h && h.getScreenCTM && h.getScreenCTM(); if (!m) return null;
    var at = function (x, y, M) { return new DOMPoint(x, y).matrixTransform(M); };
    var a = at(+h.getAttribute('x1'), +h.getAttribute('y1'), m), b = at(+h.getAttribute('x2'), +h.getAttribute('y2'), m), best = null;
    var side = function (p) { return (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x); };
    var clip = function (poly, s) { var out = []; poly.forEach(function (p, i) { var q = poly[(i + 1) % poly.length], u = s * side(p), v = s * side(q);
      if (u >= 0) out.push(p); if (u * v < 0) { var t = u / (u - v); out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }); } }); return out; };
    var mid = function (poly) { var A = 0, x = 0, y = 0; poly.forEach(function (p, i) { var q = poly[(i + 1) % poly.length], k = p.x * q.y - q.x * p.y; A += k; x += (p.x + q.x) * k; y += (p.y + q.y) * k; });
      return A ? { area: Math.abs(A / 2), x: x / (3 * A), y: y / (3 * A) } : { area: 0 }; };
    var outlines = P.board.querySelectorAll('path[data-cc-part="edge"]'); if (!outlines.length) outlines = P.board.querySelectorAll('path[data-cc-part="cell"]');
    [].forEach.call(outlines, function (c) {
      if (c.closest(OVER) || !c.getTotalLength) return; var len = c.getTotalLength(), cm = c.getScreenCTM(), poly = []; if (!len || !cm) return;
      for (var i = 0; i < 240; i++) { var p = c.getPointAtLength(len * i / 240); poly.push(at(p.x, p.y, cm)); }
      var one = mid(clip(poly, 1)), two = mid(clip(poly, -1)), f = Math.min(one.area, two.area) / ((one.area + two.area) || 1);
      if (!best || f > best.f) best = { f: f, cell: c, mids: [one, two] }; });
    return best && best.f > 0.02 ? best : null;
  };
  var halved = null, halves = function () {
    if (f === 'see') return;
    var g = layer.querySelector('[data-cc-target="line"][data-state="wrong"]');   // a join's line stands in the layer over the board
    if (g === halved) return; halved = g;
    [].forEach.call(P.board.querySelectorAll('[data-wx-halves]'), function (n) { n.remove(); });
    /* only for the child's own try, and only while this line is the one cut: beside a line already kept, two parts would be a wrong count */
    var H = g && WAIT && !layer.querySelector('[data-cc-target="line"][data-state="correct"]') && halvesOf(g); if (!H) return;
    try { var par = H.cell.parentNode, inv = H.cell.getScreenCTM().inverse();
      var z = 44 * Math.hypot(inv.a, inv.b);   // a 44 px spot in the drawing's units, so the number stands plainly in its part
      var lines = [].map.call(layer.querySelectorAll('[data-cc-target="line"] .cc-target-line'), function (l) { var M = l.getScreenCTM(); return M && [new DOMPoint(+l.getAttribute('x1'), +l.getAttribute('y1')).matrixTransform(M), new DOMPoint(+l.getAttribute('x2'), +l.getAttribute('y2')).matrixTransform(M)]; }).filter(Boolean);
      H.mids.forEach(function (m) { lines.forEach(function (l) { var dx = l[1].x - l[0].x, dy = l[1].y - l[0].y, n = Math.hypot(dx, dy) || 1, d = (dx * (m.y - l[0].y) - dy * (m.x - l[0].x)) / n;
        if (Math.abs(d) < 18) { var push = (d < 0 ? -1 : 1) * (18 - Math.abs(d)); m.x += -dy / n * push; m.y += dx / n * push; } }); });
      H.mids.sort(function (p, q) { return Math.abs(p.x - q.x) > 8 ? p.x - q.x : p.y - q.y; }).forEach(function (m, k) {
        var p = new DOMPoint(m.x, m.y).matrixTransform(inv), spot = root.ContentCanvas.svgNode('rect', { x: p.x - z / 2, y: p.y - z / 2, width: z, height: z, fill: 'none', 'pointer-events': 'none', 'data-wx-halves': '' });
        if (H.cell.getAttribute('transform')) spot.setAttribute('transform', H.cell.getAttribute('transform'));
        par.appendChild(spot); var was = [].slice.call(par.querySelectorAll(':scope > ' + NUM));
        root.ContentCanvas.countBadge([spot], { side: 'inside', start: k + 1, box: false, beat: 0 });
        [].slice.call(par.querySelectorAll(':scope > ' + NUM)).filter(function (t) { return was.indexOf(t) < 0; }).forEach(function (t) { t.setAttribute('data-wx-halves', ''); }); });
    } catch (e) { /* no numbers */ }
  };
  var watch = new MutationObserver(function (recs) {
    keepNums(recs); wrongToPart(recs); runCount(recs); triedNoFit(); oneCross(); halves();
    if (!markRaf && recs.some(function (r) { return [].some.call(r.addedNodes, function (n) { return n.nodeType === 1 && (n.matches('.cc-mark-glyph, ' + NUM) || n.querySelector && n.querySelector('.cc-mark-glyph')); }); })) markRaf = setTimeout(clearMarks, 16);   // once the mark is laid out
  });
  watch.observe(P.board, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
  var watchLines = new MutationObserver(halves); watchLines.observe(layer, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
  P.board.addEventListener('pointerdown', onTapDown, true);
  /* a part already numbered is not counted again: one line says so (B146). The tap lands on the part, on its 44 px target or on its number */
  P.board.addEventListener('click', function (e) { if (!RUN || !WAIT || GIVING) return; var t = e.target && (e.target.__part || e.target); if (!t || !t.closest) return;
    var n = t.closest('[data-wx-run]'), c = t.closest('[data-cc-part="cell"], [data-cc-part="part"]'), i = n ? n.getAttribute('data-wx-run') : c && c.getAttribute('data-i');
    if (i == null || !RUN.done[i]) return; RUN.said = 1; sfx('wrong'); WAIT.tell('wrong', 'You counted that one already. Tap one with no number.'); }, true);
  var unfollow1 = unfollow; unfollow = function () { watch.disconnect(); watchLines.disconnect(); if (markRaf) clearTimeout(markRaf); unfollow1(); };
  /* an answer handed while the board is busy waits for its wait (QUEUED); one left from the step before is not this step's answer: it is
     dropped as a step starts (AI proposed, KIT.128, 5 Dec 2026; G4 Q620: step 2's count, handed as its board ended the step by itself,
     reached step 3's wait and ended step 3 as correct with no answer) */
  var settle = function (o) { QUEUED = null; RIGHTS = {}; RIGHT_AS = 'correct'; if (o && o.mode === 'applet') unmark(); },   /* the last step's marks leave */
    start = function (id, o) { return P.play(id, o).then(function () { return null; }, function (e) { return e; }); },
    run = function (id, o) { settle(o); return start(id, o); };
  /* taps on the picture for an on-model answer: a step the board judges itself (its expect.right, until or gesture) only gets the
     record's reply for a wrong part; otherwise the page counts the parts the child shades and hands the board a right answer */
  /* F10: the board draws the component again (a right answer's result, the step's end, a quiet update) and the right parts went back to the
     plain shade (G4 Q533 step 2): the parts a tap was judged right on (RIGHTS, the step's; unmark clears it as the next step opens) take
     the right hue again, found by their name and place */
  var RIGHTS = {}, keepRaf = 0, keepRight = function () { keepRaf = 0; Object.keys(RIGHTS).forEach(function (k) { var t = RIGHTS[k], el = null;
      try { el = findPart(P.board, t) || (t.alt ? findPart(P.board, t.alt) || findPart(P.board, { part: null, i: t.alt.i, r: null }) : null); } catch (e) { /* gone */ }
      var as = t.shown ? 'revealed' : RIGHT_AS;
      if (el && el.getAttribute('data-state') !== as) try { showAs(el, as); } catch (e) { /* not markable */ } }); };
  /* a part's right look: the child's own (correct) or an answer shown to them (revealed). A revealed look is a target's state, so a part
     not yet marked is marked first (Content Canvas's judge makes it a target) */
  var showAs = function (el, as) { var C = root.ContentCanvas; if (as !== 'revealed' || !el.hasAttribute('data-cc-target')) C.judge(el, 'correct', { sound: false, at: 'inside' }); if (as === 'revealed') C.targetState(el, 'revealed'); };
  /* a step's answer shown to the child (the player's takeOver, or the board's after the misses) keeps Content Canvas's revealed state
     through redraws, never the right one (B170) */
  var RIGHT_AS = 'correct';
  var keeper = new MutationObserver(function () { if (!keepRaf && Object.keys(RIGHTS).length) keepRaf = setTimeout(keepRight, 30); });
  keeper.observe(P.board, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
  var unfollow2 = unfollow; unfollow = function () { keeper.disconnect(); if (keepRaf) clearTimeout(keepRaf); unfollow2(); };
  function bridge(stepSpec, a, finish) {
    var ex = (stepSpec || {}).expect || {}, ids = ex.component ? [ex.component] : Object.keys(P.handles);
    /* F9, F10 (front-end issue log, Hithesh 9 Dec 2026; verdict_states right and wrong, KIT.27, KIT.64): a tap on the picture shows its
       verdict on the part tapped, whoever judges it, the page or the board. A wrong part turns the wrong hue and carries Content Canvas's ×
       until the child's next tap; a right part turns the right hue and keeps it, through the board drawing the picture again as the answer
       completes (it went back to the plain shade: G4 Q533), until the next step opens. Content Canvas's judge paints both (practice) */
    var CCJ = root.ContentCanvas, look = {}, lt = null, seen = {}, wrongs = {}, rights = RIGHTS = {}, lkey = function (t) { return [t.part, t.i, t.r, t.row].join('|'); };
    /* On your own: the board's second wrong answer ends its step with the tutor's move, and the widget's layer then plays the step's own
       moves as for a right answer (G4 Q17: the second wrong line folded the star on P and marked P right). A wrong answer never acts out
       the right one there (B027; Hithesh, 24 Nov 2026): as the board judges its second wrong answer, the step's layer moves are let go */
    var boardWrongs = 0, judgedWrong = function () { if (f !== 'own' || ++boardWrongs < 2) return; var A = P.aiActs && stepSpec && P.aiActs[stepSpec.id]; if (A && A.after) A.after.length = 0; };
    var partAt = function (t) { try { if (!t) return null; var el = findPart(P.board, t); if (el || !t.alt) return el;
        return findPart(P.board, t.alt) || findPart(P.board, { part: null, i: t.alt.i, r: null }); } catch (e) { return null; } };
    var paint = function (t, v) { if (!t || !CCJ || !CCJ.judge) return; setTimeout(function () { var el = partAt(t); if (!el || el.getAttribute('data-state') === v) return;
      try { if (v === 'revealed') showAs(el, v); else CCJ.judge(el, v, { sound: false, at: 'inside' }); } catch (e) { /* not a part Content Canvas marks */ } }, 80); };
    var right = function (t, on) { if (!t) return; var k = lkey(t); if (on === false) { delete rights[k]; var el = partAt(t); if (el) try { CCJ.unjudge(el); } catch (e) { /* no mark */ } return; }
      /* a right tap the player made for the child (WAIT.shown: its take-over) takes the revealed look from the first (B170) */
      if (WAIT && WAIT.shown && WAIT.shown()) t.shown = 1; rights[k] = t; paint(t, t.shown ? 'revealed' : 'correct'); };
    /* a tap on the part that stands marked wrong only lets it go (the child's retry, KIT.64): it is not heard as another answer */
    var eat = false;
    /* the parts the child taps (never the question's own coloured parts, on as the step first waited): given holds those */
    var PRESSED = '[data-cc-part="thing"][aria-pressed="true"], [data-cc-part="cell"][aria-pressed="true"]', given = null;
    look.down = function (e) { if (given === null) given = [].slice.call(P.board.querySelectorAll(PRESSED)).map(function (x) { return x.getAttribute('data-i') + '|' + x.getAttribute('data-r'); });
      /* a small part's 44 px target (fitTaps' .wxcc-hit) stands for its part */
      var tg = e.target && e.target.__part ? e.target.__part : e.target;
      lt = partOfTap(tg); var w = tg && tg.closest && tg.closest('[data-cc-part][data-state="wrong"]');
      /* a join dot's tap (data-lines) starts the next join: never swallowed. A dot that is itself the answer clears like any wrong choice
         (B151; G4 Q3 step 1: the crossed dot stayed when tapped again) */
      eat = !!w && !(/^dot/.test(w.getAttribute('data-cc-part')) && w.hasAttribute('data-lines'));
      try { if (CCJ && CCJ.unjudge) CCJ.unjudge(stageEl, { only: 'wrong' }); } catch (x) { /* no marks */ }
      if (eat) e.stopPropagation(); };
    look.up = function (e) { if (!eat) return; e.stopPropagation(); if (e.type === 'click') eat = false; };
    stageEl.addEventListener('pointerdown', look.down, true);   // the stage: the lines' layer stands over the board
    stageEl.addEventListener('pointerup', look.up, true);
    stageEl.addEventListener('click', look.up, true);
    var pre = (function () { var m = a.accept[0] && a.accept[0].match(/^([a-z]+)\d+$/i); return m ? m[1] : ''; })();
    var keyOf = function (part) { return pre + String(part); };
    var tapped = {};   // the parts the child has on, where the component keeps no shading of its own
    var touched = false;   // the child has tapped a part in this step: Check pressed before that says what to do and uses no try
    var NONE = 'Nothing tapped yet. Tap on the picture, then Check.';
    var nothing = function () { var m = (a.slips && a.slips['0']) || NONE; if (WAIT && WAIT.info) WAIT.info(m); };
    /* how many parts the child has on: the parts the board shows pressed (each tappable part carries aria-pressed), else the
       component's shaded list, else the taps this page saw */
    /* a count the board takes as gesture taps (CBFDW08 shapeCount: any k parts of a shape drawn cut, its until k picked; AI proposed,
       KIT.128, 13 Dec 2026): the board settles the step itself on the k-th right tap, so the count is the right taps this page saw (gest,
       below), never the shading (the parts given shaded are no part of it) */
    var ex0 = (stepSpec || {}).expect || {}, gu = ex0.until && ex0.until['>='], gc = !!(ex0.gesture && a.count != null && Array.isArray(ex0.index) && Array.isArray(gu) && gu[0] && gu[0].len === 'picked'), gpicked = {};   // (a count by the child, tapcount, and a sheet's markParts name no index)
    var count = function () {
      if (gc) return Object.keys(gpicked).length;
      var pressed = P.board.querySelectorAll('[data-cc-part][aria-pressed]');
      if (pressed.length) return P.board.querySelectorAll('[data-cc-part][aria-pressed="true"]').length;
      var h = P.handles[ids[0]], sh = h && (h.getConfig().values || {}).shaded;
      return Array.isArray(sh) ? sh.length : Object.keys(tapped).filter(function (k) { return tapped[k]; }).length; };
    /* a count by the child (CBFDW08 tapcount: the step's own cc08-ai tapCount): each tap writes the next number on the part, and the board
       settles the step itself once every part is counted. A part tapped again gets the record's reply for it (slips.again), and is not
       counted again; Check pressed before every part is counted gets the record's reply for that count (slips["3"]), else its miss
       (AI proposed, KIT.128, 5 Dec 2026; G4 Q647 step 1) */
    var tc = ((stepSpec || {}).do || []).some(function (x) { return x && x.ai === 'tapCount'; }), counted = 0;
    /* a deal by the child (CBFDW09: the step's own cc09d.deal, cc09-ai-moves.js): each tap sends a loose thing to the next group and the
       board settles the step itself on the last one, so there is no Check; a thing tapped again is not dealt again, and gets the record's
       reply for it (slips.again), else one line (AI proposed, KIT.128, 6 Dec 2026; CBG04P1C05M08-A02 way g3) */
    var dl = ((stepSpec || {}).do || []).some(function (x) { return x && x.ai === 'cc09d.deal'; });
    var onDeal = function (e) { var d = e.detail || {};
      if (d.again) { sfx('wrong'); WAIT && WAIT.tell('wrong', a.slips.again || 'That one is in a group already. Tap a loose one.'); } else { WAIT && WAIT.tell('', ''); hits.forEach(function (h) { h.remove(); }); hits = []; } };   // the 44 px targets leave while a thing glides (the picture keeps its size)
    var onCount = function (e) { var d = e.detail || {}; counted = d.counted || counted;
      if (d.again) { sfx('wrong'); WAIT && WAIT.tell('wrong', a.slips.again || 'You counted that piece already. Tap a piece with no number.'); }
      else WAIT && WAIT.tell('', ''); };
    var listen = function (e) {
      var d = e.detail || {}; if (d.page || tc || dl) return; var args = d.args || {}, part = args.part != null ? args.part : args.row != null ? args.row : args.line;
      if (part != null) touched = true;
      /* one piece of each whole the key names (CBFDW08 chartTap: its until wants a coloured piece in each): a tap on a piece already
         coloured is a tap on the wrong thing too, answered like one, and the piece stays coloured */
      var u = ex.until || {}, oneEach = !!(u.every && u.every[1] && u.every[1].overlaps);
      if (part != null) tapped[part] = args.on === 'off' && !oneEach ? false : args.on === 'toggle' ? !tapped[part] : true;
      if (part == null || args.on === 'off' && !oneEach) return;
      var key = keyOf(part);
      /* a tap on a named line (cc08-ai pickLine: its act names the line it raised) answers by the line's letter where the record's key
         names lines by letter (G4 Q820 step 1, key "P"; BOOK-Q-43974-p78s11-2): the line's place alone ("0") was taken as off the key, so
         a right line was said "Not quite" while it folded (AI proposed, KIT.128, 15 Dec 2026) */
      if (args.part != null && typeof d.target === 'function') { var tl = [].concat(d.target() || [])[0], fl = ((call.params || call.inputs || {}).fold_lines || [])[args.part];
        if (tl && tl.classList && tl.classList.contains('cc08-ai-named') && fl && fl.name != null && a.accept.indexOf(String(fl.name)) >= 0) key = String(fl.name); }
      /* a whole tapped (pickRow: args.row, no part) is right when a key names a piece of it ("w:p"), and its slip may be keyed either way */
      var whole = args.part == null && args.row != null;
      /* a whole the question names (CBFDW08 whole_words, e.g. G4 Q1's "Star"): its key and its slip may be the name */
      var ww = ((call.params || call.inputs || {}).whole_words) || {};
      /* a part the board paints itself (detail.target: a line, a join) is never guessed at by its place */
      var tp = lt && lt.none ? null : lt || (d.target != null ? null : whole ? (P.board.querySelector('[data-cc-part="row"][data-r="' + args.row + '"]') ? { part: 'row', i: null, r: String(args.row) } : { part: 'row-hit', row: args.row })
        : { part: null, i: String(part), r: args.row != null && args.part != null ? String(args.row) : null });
      /* a whole tapped (pickRow) is drawn again without its hit as the board plays its result: its right look goes on the piece the
         step's play shades in it (G4 Q8 step 2: the piece of the dhokla shared by 6) */
      var pa = ex.play && ex.play.args; if (tp && whole && pa && pa.part != null) tp = Object.assign({}, tp, { alt: { part: null, i: String(pa.part), r: String(args.row) } });
      seen[part] = tp;   // F10: the part, as tapped, for the step's right end (rightAll)
      /* on those steps the board's rule judges the piece, and the record's key and slips, which name wholes, are read by the piece's whole */
      var wr = whole ? args.row : oneEach && tp && tp.r != null ? tp.r : null, ofRow = function (k) { return String(k).split(':')[0] === String(wr); };
      var nm = wr != null && ww[wr] != null ? String(ww[wr]) : null;
      /* a step the board judges by its rule (expect.right): the same rule says here whether the tap is right, so the part takes its look
         (F9, F10); the board's own paint, where it gives one, is the same */
      var PR = root.ContentCanvasPredicates, hv = P.handles[ids[0]], ok = null;
      if (ex.right && PR) try { ok = PR.test(ex.right, { args: args, values: hv && hv.getConfig ? hv.getConfig().values : {} }) === true; } catch (x) { ok = null; }
      if (ok === true) { delete wrongs[part]; right(tp, true); } else if (ok === false) { wrongs[part] = 1; paint(tp, 'wrong'); }
      /* "any k equal parts" (CBFDW08 anyParts: its until counts the shading, or takes any set of k): there the board's rule outranks
         the record's key; everywhere else a part off the key is wrong, whatever the board would take (G4 Q833: "the first group") */
      var anyK = !!(u['>='] && u['>='][0] && u['>='][0].len === 'values.shaded') || !!(u.some && u.some[1] && u.some[1].within) || oneEach;
      if (!(ok === true && anyK) && a.count == null && a.accept.length && a.accept.indexOf(key) < 0 && !(whole && a.accept.some(ofRow)) && !(nm && a.accept.indexOf(nm) >= 0)) { sfx('wrong');
        var sk = nm && a.slips[nm] != null ? nm : wr != null && a.slips[key] == null ? Object.keys(a.slips).filter(ofRow)[0] : key;
        /* two dots joined that are no line of the record's own: what the join does is said, not "tap two dots on the edge" to a child who
           did (B173; G4 Q21) */
        var sw = typeof d.target === 'function' ? [].concat(d.target() || [])[0] : null, said = a.slips[sk] || null;
        if (!said && sw && sw.ccDots) { var hv2 = halvesOf(sw); said = !hv2 ? 'That line runs along the edge, so it does not cut the shape into parts.' : hv2.f < 0.45 ? 'The two parts that line makes are not the same size.' : null; }
        WAIT && WAIT.tell('wrong', said || a.miss || 'Not that one.'); wrongs[part] = 1; paint(tp, 'wrong');   // F9: the part tapped is marked wrong
        /* On your own's second wrong answer is not the board's to hear (B027; Hithesh, 24 Nov 2026: a wrong answer shows its mark and plays
           nothing): its rung 2 would end the step and act out the right answer (G4 Q17: the second wrong line folded the star on P and
           marked P right). The player has the miss and decides what follows; the part picked takes Content Canvas's wrong mark here */
        if (f === 'own' && ok !== true) { if (boardWrongs >= 1) { e.stopPropagation(); var tw = typeof d.target === 'function' ? d.target() : null;
          [].concat(tw || []).forEach(function (n) { try { root.ContentCanvas.judge(n, 'wrong', { sound: false }); } catch (x) { /* no mark */ } }); } judgedWrong(); } }
      else { WAIT && WAIT.tell('', ''); if (a.count == null && a.accept.length) right(tp, tapped[part] !== false);   // F10: a right part takes the right hue
        /* some of the right parts tapped, not all: the child hears that those are right and how many are left (B177, 10 Dec 2026; G4
           Q864 step 2: one part of two tapped, and nothing was said) */
        if (a.count == null && a.accept.length > 1 && tapped[part] !== false && WAIT && WAIT.note) setTimeout(function () { var n = Math.max(count(), Object.keys(tapped).filter(function (k) { return tapped[k] && !wrongs[k]; }).length), left = a.accept.length - n;
          if (n > 0 && left > 0) WAIT.note('Right so far. Tap ' + (left === 1 ? '1 more.' : left + ' more.')); }, 150); }
      if (ex.right || ex.until || ex.gesture) return;   // the board judges it
      if (a.count != null) return;   // a count is judged when the child presses Check
      if (count() >= (a.accept.length || 1)) finish();
    };
    /* a count the board does not judge per tap (no gesture, no right: a widget's any-taps option, e.g. CBFDW09 taps: 'any'): the page
       takes each tap itself, so the child can have any number on and the board's step waits for Check; a right Check hands the board
       its answer as a change, which the step hears wherever its component sits */
    var mine = a.count != null && !ex.gesture && !ex.right, queue = Promise.resolve(), base = null;
    var shadedNow = function () { var h = P.handles[ids[0]], sh = h && (h.getConfig().values || {}).shaded; return Array.isArray(sh) ? sh.slice() : null; };
    var own = function (e) {
      var d = e.detail || {}; if (d.page || !d.interaction) return;
      var id = ids.filter(function (k) { var hs = P.handles.__host || {}; return hs[k] && hs[k].contains(e.target); })[0] || ids[0], h = P.handles[id];
      if (!h || !P.board.contains(e.target) || e.target === P.board) return;
      /* the parts coloured when the child first taps are the question's givens (CBFDW08: G4 Q65's parts already shaded): they are not the
         child's count, so a tap on one is let go and the count is of the parts coloured since */
      if (base === null) base = shadedNow() || [];
      e.stopPropagation(); if ((d.args || {}).part != null && base.indexOf(d.args.part) >= 0) return;
      queue = queue.then(function () { return h.interact(d.interaction, d.args || {}); }).catch(function () {});   // one tap after another, as the board takes them
      /* the thing shows its new state at once (the component's redraw, after its animation, then says the same) */
      var args = d.args || {}, el = args.part != null && P.board.querySelector('[data-cc-part]:not([data-cc-part="tap"])[data-i="' + args.part + '"][aria-pressed]');   // a CBFDW08 tap target (cc08-ai tapParts) keeps its own state
      if (el) el.setAttribute('aria-pressed', String(args.on === 'toggle' ? el.getAttribute('aria-pressed') !== 'true' : args.on !== 'off'));
    };
    if (mine) finish = function () { queue.then(function () { P.board.dispatchEvent(new CustomEvent('cc:change', { bubbles: true, detail: { interaction: 'choose', args: {}, page: true } })); }); };
    var btn = WAIT && WAIT.el && WAIT.el.querySelector('[data-count]'), done = false;
    /* a wrong NUMBER of things or parts picked: each picked one takes Content Canvas's wrong look and shake, as a wrong line or card does
       (G4 Q11, Q833: pots stayed purple and only the strip turned red; B189, G4 Q97: no cross on any part); the child's next tap puts
       them back to picked */
    var wrongPicks = function () {
      var els = [].slice.call(P.board.querySelectorAll(PRESSED)).filter(function (x) { return !x.closest('.cc08-ai-layer, [data-cc-zoom]') && (given || []).indexOf(x.getAttribute('data-i') + '|' + x.getAttribute('data-r')) < 0; }); if (!els.length) return;
      els.forEach(function (el) { try { root.ContentCanvas.judge(el, 'wrong', { sound: false }); } catch (e) { /* no mark */ } });
      /* heard on the page: the stage swallows the tap that only lets a wrong mark go (KIT.64), so the board never hears it */
      var back = function (e) { if (!stageEl.contains(e.target)) return; document.removeEventListener('pointerdown', back, true); document.removeEventListener('keydown', back, true);
        setTimeout(function () { els.forEach(function (el) { try { root.ContentCanvas.unjudge(el); } catch (e) { /* redrawn */ } if (el.isConnected && el.getAttribute('aria-pressed') === 'true') el.setAttribute('data-state', 'selected'); }); }, 30); };
      document.addEventListener('pointerdown', back, true); document.addEventListener('keydown', back, true); };
    var judge = function () {
      if (done) return;
      if (!touched && !count()) { nothing(); return; }   // a tap that names no part (a part of an opened fold) still shows as on
      /* a count the page takes is judged on the component's own shaded list, the values the board's step reads */
      var sh = mine && shadedNow(), n = Array.isArray(sh) ? sh.filter(function (i) { return (base || []).indexOf(i) < 0; }).length : count();
      /* a whole not yet cut through (CBFDW08 in rounds: values.whole with the cuts so far) is counted in its pieces, as the child sees
         them: a piece counts once every part of it is coloured, and not when it was coloured as the step opened (cc08-ai piecesOf) */
      var hv = Array.isArray(sh) && P.handles[ids[0]] && (P.handles[ids[0]].getConfig().values || {}), AI = root.CC08AI;
      if (hv && hv.whole && AI && AI.piecesOf) { var circ = !!P.board.querySelector('path[data-cc-part="cell"]'), inb = function (i) { return (base || []).indexOf(i) >= 0; };
        n = AI.piecesOf(hv, circ).filter(function (pc) { return pc.every(function (i) { return sh.indexOf(i) >= 0; }) && !pc.every(inb); }).length; }
      /* a count the board also judges by which things are on (its until: whole groups, CBFDW09 taps any) is right only when that holds
         too; a right count of things from different groups gets its own reply (the record's slips.group, else one line) */
      var held = function () { var h = P.handles[ids[0]], PR = root.ContentCanvasPredicates; if (!mine || !ex.until || !h || !PR) return true;
        return PR.test(ex.until, { values: h.getConfig().values, get groups() { try { return root.ContentCanvas.groupsOf(h.getConfig()).groups; } catch (e) { return undefined; } } }) === true; };
      if (n === a.count && held()) { done = true; btn.disabled = true; WAIT && WAIT.tell('right', '');
        /* F10: the parts the child has on take the right hue as the count is right, and keep it as the board draws its result */
        /* never the parts on as the step first waited (given, base): an earlier step's share (G4 Q768: Ram's 3 slices as the 5 left for
           Amrit are counted) keeps its own look, so the two shares are not one green (AI proposed, KIT.128, 15 Dec 2026) */
        var was = function (el) { return (given || []).indexOf(el.getAttribute('data-i') + '|' + el.getAttribute('data-r')) >= 0 || (base || []).map(String).indexOf(String(el.getAttribute('data-i'))) >= 0; };
        [].forEach.call(P.board.querySelectorAll('[data-cc-part][aria-pressed="true"]'), function (el) { if (was(el)) return; var t = partOfTap(el); if (t) right(t, true); });
        var sh2 = mine && shadedNow(); if (Array.isArray(sh2)) sh2.filter(function (i) { return (base || []).indexOf(i) < 0; }).forEach(function (i) { right({ part: null, i: String(i), r: null }, true); });
        finish(); }
      else if (n === a.count) { sfx('wrong'); wrongPicks(); WAIT && WAIT.tell('wrong', a.slips.group || 'Those are not all from one group. Tap the things of one whole group.'); }
      /* fewer than the count, with no line of the record's own for that count: what is tapped is right, and nothing is marked wrong (B177;
         G4 Q11, Q833: two pots of three turned red). In Step by step it is still a try, so a child who stays short is shown the answer after
         the misses (B187). The line gives no number, which would be the answer */
      else if (n > 0 && n < a.count && a.slips[String(n)] == null && WAIT && WAIT.note) { var so = 'Right so far. Not all are tapped yet.'; if (f === 'steps') WAIT.tell('wrong', so); else WAIT.note(so); }
      else { sfx('wrong'); wrongPicks(); WAIT && WAIT.tell('wrong', a.slips[String(n)] || a.miss || 'Not quite. Count the parts you tapped.'); }
    };
    var idle = function () { var AI = root.CC08AI; return AI && AI.idle ? AI.idle(P.board) : Promise.resolve(); };   // CBFDW08's tap targets: a piece's parts are taken one after another
    var check = function () { idle().then(function () { if (mine) queue.then(judge); else judge(); }); };   // the taps still being taken land first
    if (gc) check = function () { var n = count(); if (done || n >= (a.count || 0)) return; if (!n) { nothing(); return; } WAIT && WAIT.tell('wrong', a.slips[String(n)] || 'Right so far. Not all are tapped yet.'); };
    if (tc) check = function () { if (done || counted >= (a.count || 0)) return; if (!counted) { nothing(); return; } sfx('wrong'); WAIT && WAIT.tell('wrong', a.slips[String(counted)] || a.miss || 'A piece has no number yet. Tap every piece once.'); };
    /* a gesture step (expect.gesture, e.g. CBFDW10's tap on a row): the board raises an event only for a part it takes, so a tap on
       another part got no reply (G4 Q119 step 1: rows 0 and 2). The page hears the tap on the step's own part itself, its index the
       element's place among the parts of that name, and gives the record's slip for that index, else its miss; a tap on a part the
       key accepts is left to the board, which judges it as before */
    /* the right places: the step's index (one or a list), or a right that names them (CBFDW10's end dot: right index == n; pieces under
       a marked piece, or wholes named: right index in [..]) */
    var rq = ex.right && ex.right['=='], ri = ex.right && ex.right['in'];
    var at = ex.index !== undefined ? [].concat(ex.index) : Array.isArray(rq) && rq[0] === 'index' && typeof rq[1] === 'number' ? [rq[1]]
      : Array.isArray(ri) && ri[0] === 'index' && ri[1] && Array.isArray(ri[1].lit) ? ri[1].lit.slice() : null;
    /* a tapped part's keys in the record: its place (as before); a named part the step aims at (CBFDW10's wholes tried, A B C) is keyed
       by its name or by its place among those parts, 0 first (G4: "B", or "1" for the second whole) */
    var named = (function () { var h = P.handles[ids[0]], v = h && (h.getConfig().values || {}).names; return ex.targets && Array.isArray(v) && ex.targets.some(function (t) { return v[t]; }) ? v : null; })();
    /* a part the question names (CBFDW08 part_words on its parts, the component's names: G4 Q37's A, B, C, D): its key and its slip may be
       the name (AI proposed, KIT.128, 6 Dec 2026) */
    var pnames = (function () { var h = P.handles[ids[0]], v = h && (h.getConfig().values || {}).names; return Array.isArray(v) && v.some(function (x) { return x; }) ? v : null; })();
    var keysAt = function (i, el) { var rp = el && el.dataset && el.dataset.r != null && el.dataset.p != null ? [el.dataset.r + ':' + el.dataset.p] : [];   // a piece of a whole of the chart: its "whole:piece" key too (G4 Q55's slip "1:0")
      return !named ? rp.concat([keyOf(i), String(i)], pnames && pnames[i] ? [String(pnames[i])] : []) : ex.targets.indexOf(i) < 0 ? [] : [String(named[i] || ''), String(ex.targets.indexOf(i))].filter(Boolean); };
    /* where the board's rule names no places (a whole judged by its fit), the record's keys say which taps are right */
    var keyed = !at && a.count == null && a.accept.length ? function (i) { return keysAt(i).some(function (k) { return a.accept.indexOf(k) >= 0; }); } : null;
    /* a right tap on a step that wants more parts after it (picks add or toggle, until): the board plays its respond on the part (a judge
       held ~450 ms) before it hears the next tap, so the taps meanwhile are held that long, and a little more (holdAfter, above) */
    var rHold = ex.gesture && ex.until && (ex.picks === 'add' || ex.picks === 'toggle') ? [].concat(ex.respond || [], ex.respondRight || []).reduce(function (m, x) {
      var h = x && x.args && typeof x.args.hold === 'number' ? x.args.hold : x && x.move === 'move:judge' ? 450 : 0; return Math.max(m, h); }, 0) : 0;
    var gest = ex.gesture && ex.part && (at || keyed) ? function (e) {
      var sel = '[data-cc-part="' + String(ex.part).replace(/"/g, '') + '"]', el = e.target && e.target.closest && e.target.closest(sel), i;
      /* a target of the zoomed band over a narrow strip (cc08-ai tapParts, relayed to the board's part): the part of its place, so a wrong
         strip gets its reply there too (AI proposed, KIT.128, 6 Dec 2026; G4-35657-0002 step 2) */
      var zt = !el && ex.part === 'cell' && e.target && e.target.closest && e.target.closest('[data-cc-zoom] [data-cc-part="tap"], .cc08-ai-tapparts [data-cc-part="tap"]');
      if (zt && layer.contains(zt)) { el = [].filter.call(P.board.querySelectorAll(sel), function (c) { return c.getAttribute('data-i') === zt.getAttribute('data-i') && !c.closest(OVER); })[0]; if (!el) return; }
      else if (!el || !P.board.contains(el)) return;
      i = Array.prototype.indexOf.call([].filter.call(P.board.querySelectorAll(sel), function (c) { return !c.closest(OVER); }), el); if (i < 0) return;
      /* a part outside the step's targets takes no tap, as the board has it (G4 Q39's empty dhokla, 11 Dec 2026: the board let the tap
         pass and the page still answered it as wrong) */
      if (ex.targets && ex.targets.indexOf(i) < 0) return;
      var gt = { part: el.getAttribute('data-cc-part'), i: el.getAttribute('data-i'), r: el.getAttribute('data-r') };
      if (at ? at.indexOf(i) >= 0 : keyed(i)) { if (gc) gpicked[i] = 1; WAIT && WAIT.tell('', ''); right(gt, true); if (rHold && (P.board.hasAttribute('data-wx-ready') || READY)) holdAfter(rHold + 250); return; }   // the right part: an earlier slip leaves, the board judges it; F10: it keeps its hue
      var sk = keysAt(i, el).filter(function (k) { return a.slips[k]; })[0];
      sfx('wrong'); WAIT && WAIT.tell('wrong', (sk && a.slips[sk]) || a.miss || 'Not that one.'); paint(gt, 'wrong'); judgedWrong();   // F9
      if (P.board.hasAttribute('data-wx-ready') || READY) holdAfter();   // the board answers this wrong tap: a tap meanwhile waits for it
    } : null;
    if (dl && btn) { btn.remove(); btn = null; }
    if (btn) btn.addEventListener('click', check);
    if (tc) P.board.addEventListener('cc08:count', onCount);
    /* each thing dealt is drawn again where it lands: the 44 px targets over the things are laid again, over where they now stand (a
       picture drawn wider for its taps keeps that size through the deal: measured again, the groups' places would narrow it) */
    var onLand = function () { if (!stageEl.classList.contains('wide')) setTimeout(fitTaps, 0); };
    if (dl) { P.board.addEventListener('cc09:deal', onDeal); P.board.addEventListener('cc09:landed', onLand); }
    if (mine) P.board.addEventListener('cc:act', own, true);
    if (gest) layer.addEventListener('pointerdown', gest, true);   // the layer: the zoomed band stands over the board, outside it
    /* an end dot the step waits on (gesture on "dot"): Content Canvas draws each dot with a larger hit circle of its own over it ("dot-hit",
       r 22), so a real finger lands on the hit, not the dot; the hit raises only the dot's own pick, which the step's tap on the dot never
       hears, and the gesture's slip above looks for the dot. The thin player's page targets passed such a tap on to the dot; in the player's
       picture box the dots stand closer, the picture is drawn wider instead and no targets are laid. The tap on a hit is given to its dot,
       as those targets gave it (BOOK-Q-35666-hots102-2 step 1, dots at 7, 8 and 9 eighths: a real tap got no reply, and dot 8 was not taken) */
    var dotHit = ex.gesture && ex.part === 'dot' ? function (e) {
      var h = e.target && e.target.closest && e.target.closest('[data-cc-part="dot-hit"]'); if (!h || !P.board.contains(h)) return;
      e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault(); if (e.type !== 'click') return;
      var d = [].filter.call(P.board.querySelectorAll('[data-cc-part="dot"]'), function (c) { return c.getAttribute('data-i') === h.getAttribute('data-i') && !c.closest(OVER); })[0];
      if (d) give(d);
    } : null;
    if (dotHit) TAPS.forEach(function (k) { layer.addEventListener(k, dotHit, true); });
    P.board.addEventListener('cc:act', listen, true); P.board.addEventListener('cc:change', listen, true);
    /* F10: a step the board judges by its rule (until, right: G4 Q8 step 2, "tap one piece of the dhokla shared by 6") paints no right
       look; as the step ends right, the parts the child has on take the right hue */
    var offAll = function () { stageEl.removeEventListener('pointerdown', look.down, true); stageEl.removeEventListener('pointerup', look.up, true); stageEl.removeEventListener('click', look.up, true); if (dl) { P.board.removeEventListener('cc09:deal', onDeal); P.board.removeEventListener('cc09:landed', onLand); } if (tc) P.board.removeEventListener('cc08:count', onCount); if (btn) btn.removeEventListener('click', check); if (mine) P.board.removeEventListener('cc:act', own, true); if (gest) layer.removeEventListener('pointerdown', gest, true); if (dotHit) TAPS.forEach(function (k) { layer.removeEventListener(k, dotHit, true); }); P.board.removeEventListener('cc:act', listen, true); P.board.removeEventListener('cc:change', listen, true); };
    offAll.rightAll = function () { Object.keys(seen).forEach(function (k) { if (tapped[k] !== false && seen[k] && !wrongs[k]) right(seen[k], true); }); };
    return offAll;
  }
  /* the option pictures on the board while a step answered by options waits (build: pics; CBFDW08's row of shapes, by their names): a tap
     on a picture is its option's button pressed, so the board's pictures and the buttons judge alike (AI proposed, KIT.128, 5 Dec 2026).
     A wrong picture gets its option's reply (else the step's miss) and the wrong mark, and the step waits on; one of "pick every one that
     fits" is picked (or let go) until Check, which wants every right picture and no wrong one. The board hears only a right answer, on a
     right picture: it rings it and plays what follows. -> { hand(args): args with the right picture, off() }
     The buttons are the player's own answer's (ui: opt(i) its option i's element, tap(el) presses it, verdict() the player's last
     judgement, 'right' or 'wrong', picked(el) an option of "pick every one" picked) */
  function pictures(stepSpec, a, el, ui) {
    var none = { none: true, hand: function (x) { return x; }, off: function () {} };
    if (!a.options || !stepSpec || !ui) return none;
    var pk = (built.pics[f] || {})[stepSpec.id], hs = P.handles.__host || {}, list = [], row = null, many = a.answer === 'answer:choose-many';
    if (pk) pk.ids.forEach(function (id, k) { if (hs[id]) list.push({ el: hs[id], id: id, i: pk.opt ? pk.opt[k] : -1 }); });
    /* a row of shapes (cc08-ai): each shape's tap target, named by the shape's name. The row is drawn by the step's own opening moves, so
       it is looked for again as the board waits on the child */
    var wholes = !many && wholesPick(o.call, a.options);
    var findRow = function () {
      if (wholes) { if (row) return; var ws = [].slice.call(P.board.querySelectorAll('[data-cc-part="row"][data-r]')); if (ws.length !== wholes.length) return;
        row = ws[0].ownerSVGElement; ws.forEach(function (g) { var k = +g.getAttribute('data-r'); list.push({ el: g, cell: g, i: wholes[k] }); g.style.cursor = 'pointer';
          g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', 'Shape ' + o.call.params.whole_words[k]); });
        P.board.addEventListener('click', onTap, true); P.board.addEventListener('keydown', onTap, true); return; }
      if (pk || row) return; var r = P.board.querySelector('.cc08-row'), hits = r ? [].slice.call(r.querySelectorAll('[data-cc-part="row-hit"]')) : [];
      var m = hits.length && picMap(hits.map(function (h) { return h.getAttribute('aria-label') || ''; }), a.options, false); if (!m) return;
      row = r; hits.forEach(function (h, k) { list.push({ el: h, cell: h.closest('.cc08-row-cell'), i: m[k] }); });
      row.setAttribute('data-armed', ''); row.setAttribute('data-wx-pick', '');
      P.board.addEventListener('click', onTap, true); P.board.addEventListener('keydown', onTap, true);
    };
    if (wholes && el) { el.classList.add('wxcc-onpic'); var cue = document.createElement('div'); cue.className = 'tapcue'; cue.textContent = 'Tap the shape on the picture.'; el.appendChild(cue); }
    if (!wholes && !pk && !P.board.querySelector('[data-cc-row]') && !(stepSpec.do || []).some(function (x) { return x && x.ai === 'row'; })) return none;
    var rightPic = (pk && pk.right[0]) || null, from = null;
    var btn = function (i) { return ui.opt(i); };
    /* the board's verdict on a picture: on a choosable picture its ring, on a row's shape its cell, as Content Canvas paints a card (judge, on
       a practice board: Books' one verdict path, 9 Dec 2026). A wrong one stays until the child's next try (KIT.64), when the next pick lands */
    var mark = function (k, v) {
      list.forEach(function (x) { if (x.el.dataset.ccJudged === 'wrong') delete x.el.dataset.ccJudged; if (x.cell && x.cell.getAttribute('data-verdict') === 'wrong') { x.cell.removeAttribute('data-verdict'); try { root.ContentCanvas.unjudge(x.cell); } catch (e) { /* no mark */ } } });
      if (!v) return; if (k.cell) { k.cell.setAttribute('data-verdict', v); try { root.ContentCanvas.judge(k.cell, v, { sound: false }); } catch (e) { /* no mark */ } } else k.el.dataset.ccJudged = v;
    };
    var sync = function () { list.forEach(function (x) { var b = x.i >= 0 && btn(x.i), on = !!b && ui.picked(b);
      if (on) x.el.setAttribute('data-wx-picked', ''); else x.el.removeAttribute('data-wx-picked'); if (x.cell) x.el.setAttribute('aria-pressed', String(on)); }); };
    var take = function (k) {
      var b = k.i >= 0 && btn(k.i);
      if (!b) { sfx('wrong'); WAIT && WAIT.tell('wrong', a.miss || 'Tap your answer below.'); mark(k, 'wrong'); return; }   // a picture no option names: never right
      if (b.disabled || b.getAttribute('aria-disabled') === 'true') return;
      from = k.id || null; ui.tap(b);
      if (many) { from = null; setTimeout(sync, 0); return; }
      /* the player judges a pick at once (its kit component), or a moment later: the picture takes the verdict when it is given */
      var v = ui.verdict(); if (v) { from = null; if (v === 'wrong') mark(k, 'wrong'); else if (k.cell) mark(k, 'correct'); return; }
      setTimeout(function () { var v2 = ui.verdict(); from = null; if (v2 === 'wrong') mark(k, 'wrong'); else if (v2 === 'right' && k.cell) mark(k, 'correct'); }, 60);
    };
    var at = function (t) { return list.filter(function (x) { return x.el === t || x.el.contains(t); })[0]; };
    /* a choosable picture raises cc:act choose; a row's shape is tapped (click, or Enter or Space on its target): either is taken here,
       before the board or the row hears it */
    var onAct = function (e) { var d = e.detail || {}; if (d.page) return; var k = at(e.target); if (!k) return; e.stopImmediatePropagation(); e.stopPropagation(); take(k); };
    var onTap = function (e) { var k = at(e.target); if (!k || !k.cell) return; if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.stopImmediatePropagation(); e.stopPropagation(); e.preventDefault(); take(k); };
    var onCheck = function () { if (!many) return; setTimeout(function () {   // pick every one: Check judged by the player
      var v = ui.verdict(); if (v === 'right') list.forEach(function (x) { if (x.i >= 0 && a.options[x.i].right) { if (x.cell) { x.cell.setAttribute('data-verdict', 'correct'); try { root.ContentCanvas.judge(x.cell, 'correct', { sound: false }); } catch (e) { /* no mark */ } } } });
      else if (v === 'wrong') { var bad = list.filter(function (x) { return x.el.hasAttribute('data-wx-picked') && !(x.i >= 0 && a.options[x.i].right); })[0]; if (bad) mark(bad, 'wrong'); }   // a wrong picture picked: its wrong mark
    }, 60); };
    P.board.addEventListener('cc:act', onAct, true);
    findRow(); if (!pk) WAITERS.push(findRow);
    var onEl = function () { setTimeout(sync, 0); };
    if (many) el.addEventListener('click', onEl);
    var offCheck = ui.onCheck ? ui.onCheck(onCheck) : function () {};
    return {
      /* the board hears a right answer on the picture tapped, else on a right picture (its step's right names the right pictures) */
      hand: function (x) { var id = from || rightPic; return id ? Object.assign({}, x, { component: id }) : x; },
      off: function () { var w = WAITERS.indexOf(findRow); if (w >= 0) WAITERS.splice(w, 1); P.board.removeEventListener('cc:act', onAct, true); if (row) { P.board.removeEventListener('click', onTap, true); P.board.removeEventListener('keydown', onTap, true); row.removeAttribute('data-armed'); row.removeAttribute('data-wx-pick'); }
        if (many) el.removeEventListener('click', onEl); offCheck(); list.forEach(function (x) { x.el.removeAttribute('data-wx-picked'); }); }
    };
  }

  /* ---- the player's side: one step at a time */
  var CUR = null;
  /* the record's right answer as the board's step takes it (as the thin player's answer box handed it): options -> choose; a number or a
     fraction -> enter with the record's first accepted answer */
  var answerArgs = function (a) {
    if (a.options || a.answer === 'answer:choose' || a.answer === 'answer:choose-many') return ['choose', {}];
    var acc = a.accept || [], v = String(acc[0] == null ? '' : acc[0]).trim(), m = v.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
    if (a.answer === 'answer:fraction' && m) { var w = m[1] ? +m[1] : 0, t = +m[2], b = +m[3], x = { value: v, top: t, bottom: b, number: b ? w + t / b : null }; if (m[1]) x.whole = w; return ['enter', x]; }
    return ['enter', { value: v, number: Number(v) }];
  };
  /* DL-tappable (Hithesh, 20 and 24 Nov 2026; moved to Content Canvas 7 Dec: kit/moved-to-content-canvas.json, rows `DL-tappable · first
     cue` and `DL-tappable · rest, reward, where`): every picture a child answers by tapping shows its targets at rest, picked as tapped,
     and the first-time cue, every time the question opens. Content Canvas does all three for a step it arms itself (board.js tapStep, a
     gesture step). A step whose taps the component's own parts take (no gesture: CBFDW09's things, CBFDW08's cells and end dots,
     CBFDW10's wholes) was lit whole instead, Content Canvas's attention ring round the figure (the gold box, in view since KIT.57's
     frame kept it, c2106dad, 7 Dec), with no target and no cue (Hithesh, 8 Dec 2026, G4 Q11). Such a step's parts are armed here as
     Content Canvas's targets, as tapStep arms them: each its kind (data-cc-target), a thing's disc and a point's ring (canvas.js
     type:target), picked as selected (targetState), Content Canvas's practice firstCue on them; the figure stays at rest. -> off() */
  var KIND = { dot: 'point', 'dot-hit': 'point', vertex: 'point', point: 'point', 'handle-dot': 'point', line: 'line', side: 'line', edge: 'line', arm: 'line', segment: 'line',
    thing: 'thing', counter: 'thing', item: 'thing', bead: 'thing' };
  var VERDICT = { correct: 1, wrong: 1, revealed: 1 };
  function armTaps(st) {
    var C = root.ContentCanvas, ex = (st && st.expect) || {}, none = function () {};
    if (!C || !P.board || !P.board.closest('[data-context="practice"]') || typeof C.firstCue !== 'function') return none;
    var hs = P.handles.__host || {}, host = (ex.component && hs[ex.component]) || P.board, NSV = 'http://www.w3.org/2000/svg';
    var find = function () { var all = [].slice.call(host.querySelectorAll('[data-cc-part][role="button"], [data-cc-part][aria-pressed], [data-cc-tap]')).filter(function (e) {
        if (e.closest('[data-cc-hidden-part]')) return false; var r = e.getBoundingClientRect(); return r.width > 0 || r.height > 0; });
      return all.filter(function (e) { return !all.some(function (o) { return o !== e && o.contains(e); }); }); };
    /* where the parts are: the component, else the board, else the stage, where a widget's own tap layer stands beside the board (cc08-ai's
       taps and lines, Books' until Phase 4 moves them into Content Canvas) */
    var where = function () { var ps = find(); [P.board, stageEl].forEach(function (h) { if (!ps.length && host !== h) { var h0 = host; host = h; ps = find(); if (!ps.length) host = h0; } }); return ps; };
    var theirs = function (ps) { return ps.some(function (e) { return e.hasAttribute('data-cc-tap') && !e.hasAttribute('data-cc-target-set'); }); };   // Content Canvas armed it (and cues it) itself: tapStep
    /* a part an earlier step already coloured keeps its colour while this step waits, never the paint of a part just picked (B097,
       11 Dec: Mogra's parts turned purple as Hibiscus was asked) */
    var BUILT = null, at = function (e) { return (e.getAttribute('data-r') || '') + ':' + e.getAttribute('data-i'); };
    var mark = function (e) { if (VERDICT[e.getAttribute('data-state')]) return; try { C.targetState(e, e.getAttribute('aria-pressed') === 'true' && !(BUILT && BUILT[at(e)]) ? 'selected' : 'default'); } catch (x) { /* not a target */ } };
    var one = function (e) {
      if (e.hasAttribute('data-cc-target-set')) return;
      if (e.hasAttribute('data-cc-target')) { e.setAttribute('data-cc-target-set', 'own'); return; }   // already Content Canvas's target (a target layer's): it keeps its look, and takes the cue
      var k = KIND[e.getAttribute('data-cc-part')] || 'zone', g = e.namespaceURI === NSV && e.tagName.toLowerCase() === 'g';
      e.setAttribute('data-cc-target', k); e.setAttribute('data-cc-target-set', ''); e.setAttribute('data-cc-over', 'drawing');
      var hit = g ? e.querySelector(':scope > circle[data-cc-part="hit"], :scope > circle') : null, cx = hit ? +hit.getAttribute('cx') || 0 : 0, cy = hit ? +hit.getAttribute('cy') || 0 : 0;
      if (g && k === 'thing' && !e.querySelector(':scope > .cc-target-disc')) {
        var b = null; try { b = e.getBBox(); } catch (x) { /* not drawn */ }
        var r = hit ? +hit.getAttribute('r') : b ? Math.max(b.width, b.height) / 2 + 4 : 24; if (!hit && b) { cx = b.x + b.width / 2; cy = b.y + b.height / 2; }
        e.insertBefore(C.svgNode('circle', { class: 'cc-face cc-target-disc', 'data-wx-armed': '', cx: cx, cy: cy, r: Math.max(20, Math.min(60, r || 24)) }), e.firstChild); }
      if (g && k === 'point' && !e.querySelector(':scope > .cc-target-ring')) e.appendChild(C.svgNode('circle', { class: 'cc-target-ring', 'data-wx-armed': '', cx: cx, cy: cy, r: 7, fill: 'none' }));
      mark(e); };
    /* the figure at rest while its parts are the targets (Content Canvas lights it as the step waits, before this runs); a component
       redraws its drawing on a state, so the parts are armed again after any redraw, and the cue starts again on the new parts */
    var rest = function (el) { try { C.setState(el, 'default', { sound: false }); } catch (x) { el.setAttribute('data-state', 'default'); } };
    var cue = null, cued = [], touched = false, gone = false;
    /* the parts may come a frame after the step waits (cc08-ai draws its tap layer then): nothing is done until they are there */
    var arm = function () { if (gone) return; var ps = where(); if (!ps.length) return; if (theirs(ps)) { off(); return; }
      [].forEach.call(P.board.querySelectorAll('[data-state="attention"]'), rest);
      if (!BUILT) { BUILT = {}; ps.forEach(function (e) { if (e.getAttribute('aria-pressed') === 'true' && e.hasAttribute('data-hue')) BUILT[at(e)] = 1; }); }
      ps.forEach(one);
      if (!touched && ps.length && !cued.some(function (e) { return e.isConnected; })) { try { if (cue && cue.stop) cue.stop(); } catch (x) { /* gone */ } cued = ps; cue = null;
        /* on a drawn board (the picture's own): Content Canvas's cue. The player's canvas and a model's host are practice boards only in name
           (.p2-canvas, .vm: no stage of their own), so a part standing on them (cc08-ai's tap layer) keeps the player's cue */
        if (ps.every(function (e) { return e.closest('.cc-board:not(.p2-canvas, .vm)'); })) { try { cue = C.firstCue(ps); } catch (x) { cue = null; } }
        else if (root.PBPlayer2 && typeof PBPlayer2.fingerCue === 'function') {
          /* a thin part (a line, 0 px across) is pointed at through a stand-in at its middle, as the player's cue needs a box */
          var t0 = ps[0], r0 = t0.getBoundingClientRect(), sub = null;
          if (!(r0.width && r0.height)) { sub = document.createElement('div'); sub.setAttribute('aria-hidden', 'true'); sub.style.cssText = 'position:fixed;pointer-events:none;width:2px;height:2px;left:' + (r0.left + r0.width / 2 - 1) + 'px;top:' + (r0.top + r0.height / 2 - 1) + 'px'; document.body.appendChild(sub); t0 = sub; }
          var fs = PBPlayer2.fingerCue(t0); cue = { stop: function () { fs(); if (sub) sub.remove(); } }; } } };   // off the board: Content Canvas's tap hint through the player (fingerCue), once
    var due = false, soon = function () { if (due) return; due = true; Promise.resolve().then(function () { due = false; arm(); }); };   // once per batch of changes, before the page paints
    var mo = new MutationObserver(function (rs) { rs.forEach(function (m) { var t = m.target;
      if (m.type === 'childList') soon();
      else if (m.attributeName === 'aria-pressed' && t.hasAttribute('data-cc-target-set')) mark(t);
      else if (m.attributeName === 'data-state' && t.getAttribute('data-state') === 'attention') soon(); }); });
    var touch = function () { touched = true; };
    stageEl.addEventListener('pointerdown', touch, true);
    var off = function () { gone = true; mo.disconnect(); stageEl.removeEventListener('pointerdown', touch, true);
      try { if (cue && cue.stop) cue.stop(); } catch (x) { /* gone */ }
      [].forEach.call(stageEl.querySelectorAll('[data-wx-armed]'), function (n) { n.remove(); });
      [].forEach.call(stageEl.querySelectorAll('[data-cc-target-set]'), function (e) { if (e.getAttribute('data-cc-target-set') !== 'own') { e.removeAttribute('data-cc-target'); e.removeAttribute('data-cc-over'); } e.removeAttribute('data-cc-target-set'); }); };
    mo.observe(stageEl, { childList: true, attributes: true, subtree: true, attributeFilter: ['aria-pressed', 'data-state'] }); arm();
    return off;
  }
  function step(i) {
    var st = spec.steps && spec.steps[i]; if (!st || !alive) return null;
    var S = { i: i, spec: st, learner: st.by === 'by:learner', waited: false, done: false, offs: [] }, res;
    S.wait = new Promise(function (r) { res = r; });
    var ex0 = st.expect || {};
    /* never On your own, where the numbers would be a running count of the answer (B162; G4 Q533) */
    RUN = f !== 'own' && ex0.gesture && ex0.picks === 'add' && Array.isArray(ex0.index) && ex0.index.length > 1 ? { n: 0, done: {}, parts: ex0.index.map(Number) } : null;
    dropRunNums();
    CUR = S;
    /* S.took: the board has taken the answer it waited on (its wait ends: onWait(null)) and plays what follows; S.onTook is told then (B215) */
    /* a step that opens by cutting waits while the board is held unseen for its frame, or the cut is made unseen and the whole shows
       already cut (G4 Q819 step 1, "Woody cuts the first plank into 3", 11 Dec 2026). Only the board's play waits: the step's marks are
       settled now, as for any step, and every other step starts at once */
    var held = !!SEEN && (st.do || []).some(function (x) { return x && /\.cut$/.test(x.interaction || ''); });
    var go, GO = new Promise(function (r) { go = r; }), started = false;
    /* a step whose board carries the verdict itself (a gesture with respond: [], CBFDW12's free filling: the drawing says not full yet, one
       whole or too far) says its afterWrong line as the child's reply, and that reply is the miss the player counts (16 Dec 2026). Only
       such a step: no other board's afterWrong line is said here */
    var carried = !!(ex0.gesture && Array.isArray(ex0.respond) && !ex0.respond.length && (st.afterWrong || {}).line);
    var play = function () { if (!alive) return new Promise(function () {});   /* torn down before it showed: its step never ends, never a right answer */
      var r = (held ? start : run)(st.id, { mode: 'applet', hold: f === 'own' ? 200 : 300, onLine: carried ? function (line, s2, kind) { if (kind === 'wrong' && WAIT && WAIT.tell) WAIT.tell('wrong', line); } : undefined, onWait: function (w) { onWait(w); if (w && !S.waited) { S.waited = true; res(true); }
      if (!w && S.waited && !S.took) { S.took = true; if (S.onTook) try { S.onTook(); } catch (e) { /* the page's */ } } } }); started = true; go(); return r; };
    if (held) settle({ mode: 'applet' });
    S.end = (held ? SEEN.then(play) : play())
      .then(function (err) { S.done = true; S.err = err; ENDED = Date.now(); res(false); if (!err && i === spec.steps.length - 1) setTimeout(groupsBack, 1600); S.offs.forEach(function (fn) { try { fn(); } catch (e) { /* gone */ } }); S.offs = []; if (CUR === S) { RUN = null; WAIT = null; } return err; });
    /* an answer the player judges (options, a number, a fraction): a tap on the picture meanwhile is not an answer, and the board, whose
       step names no right for it, would take it as right and end the step (AI proposed, KIT.128, 5 Dec 2026; G4 Q869 step 4). The option
       pictures are taken before this (pictures). -> S */
    S.listen = function (a, el, ui) {
      WAIT = { el: el, tell: function (k, m) { if (ui && ui.tell) ui.tell(k, m); } };
      var pic = pictures(st, a, el, ui);
      /* no picture is the answer here, so nothing on the picture takes a tap: no part offers one, by its pointer or its press (B130,
         10 Dec 2026: the pots and sheets of a typed or picked step showed the hand pointer and did nothing) */
      if (pic.none) { stageEl.setAttribute('data-wx-still', ''); S.offs.push(function () { stageEl.removeAttribute('data-wx-still'); }); }
      var stray = function (e) { var d = e.detail || {}; if (!d.page) e.stopPropagation(); };
      P.board.addEventListener('cc:act', stray, true); P.board.addEventListener('cc:change', stray, true);
      S.pic = pic;
      S.offs.push(function () { pic.off(); P.board.removeEventListener('cc:act', stray, true); P.board.removeEventListener('cc:change', stray, true); });
      return S;
    };
    /* the player's right answer handed to the board, which plays what follows; -> the step's end */
    /* the child pressed Next while the step's moves still play (B215): they land at once, so the step ends with its picture at the end it
       was moving to (B214). Content Canvas is held to reduced motion and its timing tokens to 0 ms until the step has ended */
    S.hurry = function () {
      if (S.done || S.hurried) return S.end; S.hurried = true;
      var C = root.ContentCanvas, was = C && C.host ? C.host() : null, els = [layer, P.board];
      if (C && C.host) C.host({ reducedMotion: true, sounds: [] });
      els.forEach(function (e) { STILL.forEach(function (n) { e.style.setProperty(n, '0ms'); }); });
      /* what is already moving is finished, and so is what a wait still running starts next */
      var land = function () { (P.board.getAnimations ? P.board.getAnimations({ subtree: true }) : []).forEach(function (x) { try { if (x.effect.getComputedTiming().iterations !== Infinity) x.finish(); } catch (e) { /* endless: left */ } }); };
      land(); var t = setInterval(land, 50);
      var done = function () { clearInterval(t); els.forEach(function (e) { STILL.forEach(function (n) { e.style.removeProperty(n); }); }); if (C && C.host && was) C.host({ reducedMotion: was.reducedMotion, sounds: was.sounds }); };
      S.end.then(done, done); setTimeout(done, 8000);
      return S.end;
    };
    /* quiet: the question sounds this verdict itself (B240), so the board takes the answer as already sounded (args.judged) */
    S.hand = function (a, quiet) { if (S.done) return S.end; var x = answerArgs(a || S.a || {}), give = function () { var g = S.pic ? S.pic.hand(x[1]) : x[1]; hand(x[0], quiet ? Object.assign({}, g, { judged: true }) : g); };
      if (started) give(); else GO.then(give);   /* answered before the board showed and its step began: kept for it, never dropped */
      return S.end; };
    /* an answer made on the picture: the cue, a count's Check, and the board's verdicts (cb.bad for a wrong tap's reply); cb.ok once the
       board has played the step through -> the answer's element */
    S.tap = function (a, cb) {
      /* a tap on a whole that only a later part asks about is not this part's answer: it is let go with a word, never marked wrong (G4
         Q864: (b)'s circle tapped during (a) took a try, and a second such tap opened Step by step) */
      var whole = function (k) { return /^\d+:\d+$/.test(k) ? k.split(':')[0] : null; };
      var notYet = [].concat(cb.later || []).map(whole).filter(function (r) { return r != null && !a.accept.some(function (k) { return whole(k) === r; }); });
      if (notYet.length && a.accept.length && a.accept.every(whole)) {
        var wait = function (e) {
          if (S.done || !stageEl.isConnected) { ['pointerdown', 'pointerup', 'click', 'keydown'].forEach(function (n) { document.removeEventListener(n, wait, true); }); return; }
          var t = stageEl.contains(e.target) && e.target.closest && e.target.closest('[data-cc-part][data-r]');
          if (!t || notYet.indexOf(t.getAttribute('data-r')) < 0 || (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ')) return;
          e.stopPropagation(); e.preventDefault(); if (e.type !== 'pointerup' && e.type !== 'click') { var say = cb.info || cb.note; if (say) say('That one is for the next part. Do this part first.'); } };   // neutral: never the green right strip (B168)
        ['pointerdown', 'pointerup', 'click', 'keydown'].forEach(function (n) { document.addEventListener(n, wait, true); });
      }
      var el = document.createElement('div'); el.className = 'wxcc-tap';
      el.innerHTML = '<div class="tapcue">' + esc(a.cue || 'Tap on the picture.') + '</div>' + (a.count != null ? '<div class="ctl"><button type="button" class="go" data-count>Check</button></div>' : '');
      var said = 0, missed = false, shown = false;
      /* the parts already right when the child last missed: a part right after that, on a step the board then ends, was shown to the
         child, not picked (B170) */
      var CR = '[data-cc-target][data-state="correct"]', rightAtMiss = [];   // read over the whole layer: the lines' own layer stands beside the board (G4 Q21)
      WAIT = { el: el, note: function (m) { if (cb.note) cb.note(m); }, info: function (m) { if (cb.info) cb.info(m); else if (cb.note) cb.note(m); }, shown: function () { return shown; }, tell: function (k, m) { if (shown) { if (k !== 'wrong') { if (cb.clear) cb.clear(); } return; }
        if (k === 'wrong' && m) { missed = true; rightAtMiss = [].slice.call(layer.querySelectorAll(CR)); var t = Date.now(); if (t - said < 250) return; said = t; if (cb.bad) cb.bad(m); } else { missed = false; if (cb.clear) cb.clear(); } } };
      /* a new try starts clean (B154, F19, 10 Dec 2026; G4 Q203: "Not quite" stood through the next join, even beside a right line): the
         first press on a part that takes a tap after a miss takes the miss's reply off, before the board hears the tap (a wrong tap then
         says its own reply again) */
      var fresh = function (e) { if (S.done || e.button > 0) return; var t = e.target && e.target.closest && e.target.closest('[data-cc-tap], [data-cc-part][role="button"], [data-cc-part][aria-pressed], [role="button"], [data-cc-target][data-live]');
        if (!t || !layer.contains(t)) return; var n = t.closest('[data-i]'); S.tapped = n ? n.getAttribute('data-i') : null;   /* the part tapped, for its try (tryOf) */
        if (!missed) return; missed = false; if (cb.clear) cb.clear(); };
      root.addEventListener('pointerdown', fresh, true); S.offs.push(function () { root.removeEventListener('pointerdown', fresh, true); });
      /* a join of several lines (cc08-ai tapDots, all): each right line is kept and the board hears the step only once the last is joined,
         so a right first line said nothing and the child did not know another was needed (B160, F19, 10 Dec 2026; G4 Q203). Each line
         kept says so, and how many are left; its end dots keep their paint, the others stay to tap */
      var td = ((st || {}).do || []).filter(function (x) { return x && x.ai === 'tapDots' && x.all && Array.isArray(x.want) && x.want.length > 1; })[0];
      if (td && cb.note && root.MutationObserver) {
        var kept = 0, want = td.want.map(String), mo = new MutationObserver(function () {
          if (S.done) return; var n = [].filter.call(layer.querySelectorAll('.cc08-ai-named[data-verdict="correct"]'), function (g) { return want.indexOf(String(g.getAttribute('data-i'))) >= 0; }).length;
          if (n > kept && n < want.length) { var left = want.length - n; missed = false; cb.note('Right. ' + (left === 1 ? 'One more line: tap the 2 dots it joins.' : left + ' more lines: tap the 2 dots each one joins.')); }
          kept = n; });
        mo.observe(layer, { subtree: true, attributes: true, attributeFilter: ['data-verdict'] }); S.offs.push(function () { mo.disconnect(); });
      }
      /* the shown answer looks shown as it lands, not only as the step ends: a line the board folds for several seconds stood solid green,
         as if the child had tapped it (B170; G4 Q17 step 4) */
      if (root.MutationObserver) { var early = new MutationObserver(function () { if (!(shown || (missed && !rightAtMiss.length))) return;
          [].forEach.call(layer.querySelectorAll(CR), function (n) { if (rightAtMiss.indexOf(n) < 0) try { root.ContentCanvas.targetState(n, 'revealed'); } catch (x) { /* no state */ } }); });
        early.observe(layer, { subtree: true, attributes: true, attributeFilter: ['data-state'] }); S.offs.push(function () { early.disconnect(); }); }
      var off = bridge(st, a, function () { hand('choose', {}); });
      if (cb.took) S.onTook = function () { if (!S.done && alive) cb.took(); };   // the answer taken: the page may go on while the board plays (B215)
      S.offs.push(function () { off(); var ck = el.querySelector('[data-count]'); if (ck) ck.remove(); });
      /* a board torn down (the form changed: two misses open Step by step) ends its step too: that is not a right answer */
      /* On your own's step ended by the board's rung 2 (two wrong tries, its tutor's move left empty above) is no right answer: the player
         has heard both misses and decides what follows (B027) */
      /* a step the board ended after the child's miss (rung 2, Step by step: the board showed the answer) was shown, not answered: the
         player is told so, and never calls it right (B149, B126; G4 Q21, Q203: a second wrong join said "Right.") */
      S.end.then(function (err) { if (!alive) return; if (f === 'own' && !err && missed) return; if (!err && off.rightAll && !missed) off.rightAll();
        /* an answer shown to the child takes Content Canvas's revealed state, never the right one the child's own answer takes (B170,
           10 Dec 2026; G4 Q3 step 1: the dot the board showed after the misses was solid green, as if tapped) */
        if (!err && (missed || shown)) RIGHT_AS = 'revealed'; if (!err && (missed || shown)) [].slice.call(layer.querySelectorAll(CR)).forEach(function (n) { if (rightAtMiss.indexOf(n) < 0) try { root.ContentCanvas.targetState(n, 'revealed'); } catch (x) { /* no state */ } });
        if (cb.ok) cb.ok(err, !err && (missed || shown)); });
      /* shown done (the player's take-over, PBPlayer2: two misses in Step by step): the record's right taps are made on the board as the
         child would make them (rightTaps), then a count is checked; the step ends as the board settles it, or after 8 s at most, so the
         player never waits on a board that cannot be shown the answer */
      S.wait.then(function () { S.base = [].slice.call(P.board.querySelectorAll('[data-cc-part][aria-pressed="true"]')).map(function (e) { return String(e.dataset.i); }); });
      S.wait.then(function (waiting) { if (waiting && !S.done) S.offs.push(armTaps(st)); });   /* DL-tappable: the parts it waits on are targets, cued (armTaps) */
      el.solve = function () {
        if (S.done) return S.end;
        shown = true; rightAtMiss = [].slice.call(layer.querySelectorAll(CR));   // the player shows the answer (takeOver): its taps are not the child's (B170)
        var ck = function () { var b = el.querySelector('[data-count]'); if (b && b.isConnected) b.click(); };
        /* the step is being shown: the child's own taps on its picture are not heard (they marked a cross on a step already answered) */
        var mute = function (e) { if (!e.isTrusted) return; e.stopPropagation(); e.preventDefault(); }, KINDS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
        KINDS.forEach(function (k) { stageEl.addEventListener(k, mute, true); }); S.offs.push(function () { KINDS.forEach(function (k) { stageEl.removeEventListener(k, mute, true); }); });
        return rightTaps(st, a, function () { return S.done; }, S.base).then(function (made) { if (!made && !S.done) hand('choose', {}); else ck(); })
          .then(function () { return Promise.race([S.end, new Promise(function (r) { setTimeout(r, 8000); })]); });
      };
      return el;
    };
    return S;
  }
  /* See it done's card k; fast: the earlier cards landed at once and silent, so a card is reached from the start (going back) */
  function card(k, fast) {
    var st = spec.steps && spec.steps[k]; if (!st || !alive) return Promise.resolve(null);
    if (!fast) return run(st.id, { mode: 'video', onLine: o.onLine });
    var C = root.ContentCanvas, was = C && C.host ? C.host() : null;
    if (C && C.host) C.host({ reducedMotion: true, sounds: [] });
    return run(st.id, { mode: 'video', speak: function () { return Promise.resolve(); } }).then(function (err) { if (C && C.host && was) C.host({ reducedMotion: was.reducedMotion, sounds: was.sounds }); return err; });
  }
  /* step k landed at once and silent, the widgets' own moves with it (a fold ran 6 s): a board looked back on (B204) */
  var land = function (k) {
    var els = [layer, P.board]; els.forEach(function (e) { STILL.forEach(function (n) { e.style.setProperty(n, '0ms'); }); });
    var done = function () { els.forEach(function (e) { STILL.forEach(function (n) { e.style.removeProperty(n); }); }); };
    return Promise.race([Promise.resolve(card(k, true)), new Promise(function (r) { setTimeout(r, 3000); })]).then(done, done);
  };
  var destroy = function () { alive = false; seeIt(); watch.disconnect(); if (markRaf) clearTimeout(markRaf); unfollow(); unfit(); try { P.destroy(); } catch (e) { /* gone */ } };
  return { ok: true, P: P, spec: spec, gaps: built.gaps, steps: (spec.steps || []).length, layer: layer, stage: stageEl, step: step, card: card, land: land, destroy: destroy, unmark: unmark, keep: keep, giveKept: giveKept, kept: function () { return KEPT.length; },
    frame: function (fr) { if (fr && !shown) setFrame(fr); else grow(); return FR ? FR.slice() : null; }   /* no frame: measured again, as it shows (a board drawn while hidden measures nothing) */,
    /* the child sees the board from here: it keeps the frame it has (or none) for as long as it stands; a frame planned later is the
       next board's (practice-bank-player2.js ccGate) */
    unseen: function () { if (!shown) SEEN = new Promise(function (r) { seeIt = function () { SEEN = null; setTimeout(r, 250); }; }); },   /* a beat after it shows, so the first move is seen */
    show: function () { shown = true; seeIt(); }, drawn: function () { return drawnBox(P.board); } };
}

/* ---- KIT.57 on a CC board: the frame of what a form draws (7 Dec 2026). An older picture is played unseen through each form's states and
   its frame is the union of what is drawn, with a tenth round it (practice-bank-player2.js planHold); a CC board is the same. The form's
   board is drawn off screen and each of its steps played as See it done plays it (video: a learner step plays its right answer and what
   follows; landed at once and silent), the drawing measured at the start and after every step. Units are the board's (924 x 519.75),
   whatever the board's size on screen. -> Promise of [x, y, w, h], or null where nothing could be measured */
var BW = 924, BH = 519.75, PAINTS = /^(path|rect|circle|ellipse|line|polyline|polygon|text|image|use)$/i;
/* a part is seen when nothing from it up to the board hides it (visibility, display, content-visibility, an opacity of 0). The player's own
   hiding of its picture box while the frame is planned (practice-bank-player2.js: the picture at opacity 0 until planAll ends, up to PLAN_MS)
   is outside the board and not the drawing's: a board laid out under it is measured as it will show, so a frame planned too tight is widened
   (grow) before the picture shows, not after (KIT.57 v6, 8 Dec 2026; G4 Q171 On your own: the whole and its join_dots dots stood past the
   board's edge, hidden, for up to 4 s, until the picture showed and the frame grew) */
var seenEl = function (e, bd, memo) {
  if (typeof e.checkVisibility !== 'function') return true;
  if (!bd) return e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  if (!e.checkVisibility({ checkVisibilityCSS: true })) return false;
  var stop = bd.parentElement, clear = function (n) { if (!n || n === stop) return true; if (memo && memo.has(n)) return memo.get(n);
    var v = +getComputedStyle(n).opacity > 0 && clear(n.parentElement); if (memo) memo.set(n, v); return v; };
  return clear(e);
};
var inkOf = function (c, op) { return !!c && c !== 'none' && c !== 'transparent' && !/rgba\([^)]*,\s*0(\.0+)?\)$/.test(c) && !(+op <= 0.05); };
/* what is drawn on the board, in its units: every painted shape and word, and every box drawn with a fill or a border (a card, a chip, a
   number box); never a part drawn unpainted (a hit circle), a hidden part, a widget's tap aids over the board (cc08-ai's layer, its
   zoomed band), or the room a slot keeps around its drawing */
function measure(bd) {
  if (!bd || !bd.isConnected) return null;
  var B = bd.getBoundingClientRect(); if (!(B.width > 0 && B.height > 0)) return null;
  var kx = B.width / BW, ky = B.height / BH;
  var map = function (r) { return [(r.left - B.left) / kx, (r.top - B.top) / ky, (r.right - B.left) / kx, (r.bottom - B.top) / ky]; }, m = walk(bd, map);
  /* a fraction CBFDW08's layer writes under the figure (cc08-ai-eq, in the layer beside the board) is the drawing too: the frame holds it
     (B206: G4 Q58's written 6/18 stood below the frame, its 18 cut off) */
  /* and the layer's row of lettered pictures under the shape (cc08-ai-pictures, a picture and its letter in one group): left out, the stage's
     frame cut them (G4 Q171: the cuts A to D showed half, or not at all) */
  var host = bd.closest('.cc08-ai'), extra = host ? [].slice.call(host.querySelectorAll(':scope > .cc08-ai-layer .cc08-ai-eq')) : [];
  [].forEach.call(host ? host.querySelectorAll(':scope > .cc08b-layer .cc08b-pic-cc') : [], function (f) { extra.push(f.parentNode); });
  extra.forEach(function (e) {
    var r = e.getBoundingClientRect(); if (!(r.width > 0.5 && r.height > 0.5) || !(+getComputedStyle(e).opacity > 0.05)) return; var q = map(r), v = [q[0], q[1], q[2] - q[0], q[3] - q[1]];
    m = m || { ink: null, ring: null }; m.ink = unite(m.ink, v); });
  return m;
}
/* the same, inside one svg, in its own units (its viewBox's): cc09-ai's own figure, drawn over the board in its place (G4 Q828) */
function measureSvg(svg) {
  var M = svg && svg.isConnected && svg.getScreenCTM && svg.getScreenCTM(); if (!M) return null; var I = M.inverse(), pt = svg.createSVGPoint();
  return walk(svg, function (r) { var xs = [], ys = []; [[r.left, r.top], [r.right, r.top], [r.left, r.bottom], [r.right, r.bottom]].forEach(function (c) { pt.x = c[0]; pt.y = c[1]; var q = pt.matrixTransform(I); xs.push(q.x); ys.push(q.y); });
    return [Math.min.apply(0, xs), Math.min.apply(0, ys), Math.max.apply(0, xs), Math.max.apply(0, ys)]; });
}
function walk(bd, map) {
  var u = null, ring = null, rg = document.createRange(), seenMemo = typeof Map === 'function' ? new Map() : null;
  var at = function (r, v) { if (!(r.width > 0.5 || r.height > 0.5)) return v; var q = map(r);
    return v ? [Math.min(v[0], q[0]), Math.min(v[1], q[1]), Math.max(v[2], q[2]), Math.max(v[3], q[3])] : q; };
  var add = function (r) { u = at(r, u); };
  [].forEach.call(bd.querySelectorAll('*'), function (e) {
    if (e.closest('.cc08-ai-layer, [data-cc-zoom], defs, marker, clipPath, mask, pattern, symbol')) return;
    /* an outline drawn round a part (the figure lit while the board waits on an answer on it, its attention state: an outline round the
       figure's whole box; a picture picked) is kept in the frame, never cut; it is an edge itself, so it takes no margin of its own */
    var oc = getComputedStyle(e), ow = oc.outlineStyle !== 'none' ? parseFloat(oc.outlineWidth) || 0 : 0;
    if (ow > 0 && inkOf(oc.outlineColor) && seenEl(e, bd, seenMemo)) { var orc = e.getBoundingClientRect(), d = ow + Math.max(0, parseFloat(oc.outlineOffset) || 0) + 2;
      ring = at({ left: orc.left - d, top: orc.top - d, right: orc.right + d, bottom: orc.bottom + d, width: orc.width + 2 * d, height: orc.height + 2 * d }, ring); }
    if (e instanceof SVGElement) {
      if (!PAINTS.test(e.tagName)) return;
      var t = e.tagName.toLowerCase();
      if (t === 'text') { if (!String(e.textContent || '').trim()) return; }
      else if (t !== 'image' && t !== 'use') { var cs = getComputedStyle(e); if (!inkOf(cs.fill, cs.fillOpacity) && !(inkOf(cs.stroke, cs.strokeOpacity) && parseFloat(cs.strokeWidth) > 0)) return; }
      if (!seenEl(e, bd, seenMemo)) return; add(e.getBoundingClientRect()); return;
    }
    if (!seenEl(e, bd, seenMemo)) return;
    if (/^(IMG|CANVAS|INPUT|BUTTON|VIDEO|TEXTAREA|SELECT)$/.test(e.tagName)) { add(e.getBoundingClientRect()); return; }
    var c = getComputedStyle(e);
    if (inkOf(c.backgroundColor) || (parseFloat(c.borderTopWidth) + parseFloat(c.borderBottomWidth) + parseFloat(c.borderLeftWidth) + parseFloat(c.borderRightWidth) > 0 && inkOf(c.borderTopColor)) || (c.boxShadow && c.boxShadow !== 'none')) add(e.getBoundingClientRect());
    [].forEach.call(e.childNodes, function (n) { if (n.nodeType === 3 && n.nodeValue.trim()) { rg.selectNodeContents(n); add(rg.getBoundingClientRect()); } });
  });
  var box = function (v) { return v ? [v[0], v[1], v[2] - v[0], v[3] - v[1]] : null; };
  return u || ring ? { ink: box(u), ring: box(ring) } : null;
}
/* a frame with KIT.57's margin: a tenth of its longer side on every side (FIT_PAD, practice-bank-player2.js) */
function padded(b) { var p = 0.1 * Math.max(b[2], b[3]); return [b[0] - p, b[1] - p, b[2] + 2 * p, b[3] + 2 * p].map(function (v) { return +v.toFixed(1); }); }
function unite(a, b) { if (!a) return b; if (!b) return a; var x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]); return [x, y, Math.max(a[0] + a[2], b[0] + b[2]) - x, Math.max(a[1] + a[3], b[1] + b[3]) - y]; }
/* everything drawn (WXCCPic.drawn), and the frame it asks for: the drawing with its tenth, and any outline as it is */
function drawnBox(bd) { var m = measure(bd); return m ? unite(m.ink, m.ring) : null; }
/* lim: the picture's own frame (the board, 924 x 519.75): the tenth never takes the frame past it (KIT.56, as fitNow holds an older picture
   to its own viewBox), so a drawing that spans the board is never drawn smaller than the whole board was; what is drawn past the board
   stays in */
function frameOf(m, lim) { if (!m) return null; var p = m.ink && padded(m.ink);
  if (p && lim) { var x = Math.max(lim[0], p[0]), y = Math.max(lim[1], p[1]), x2 = Math.min(lim[0] + lim[2], p[0] + p[2]), y2 = Math.min(lim[1] + lim[3], p[1] + p[3]); p = unite([x, y, x2 - x, y2 - y], m.ink); }
  return unite(p, m.ring); }
var BOARD = [0, 0, 924, 519.75];
var STILL = ['--cc-anticipate-time', '--cc-arc-sweep', '--cc-bar-gap', '--cc-beat', '--cc-beat-quick', '--cc-breathe', '--cc-deal', '--cc-deal-gap', '--cc-draw', '--cc-enter', '--cc-fast',
  '--cc-gather', '--cc-hint-loop', '--cc-hold', '--cc-knife', '--cc-label-gap', '--cc-line-gap', '--cc-morph', '--cc-net', '--cc-press', '--cc-pulse', '--cc-restate', '--cc-ring-gap', '--cc-settle',
  '--cc-stagger', '--cc-step', '--cc-swell', '--cc-trail', '--cc-tremble', '--cc-type-gap', '--cc-unit-step', '--cc-wheel', '--cc-wiggle'];   /* Content Canvas's timing tokens */
var PLANNING = Promise.resolve();   /* one plan at a time: each holds Content Canvas's host (reduced motion, no sound) while it plays */
function frame(built, forms, o) {
  o = o || {}; forms = [].concat(forms);
  var job = PLANNING.then(function () { return planForms(built, forms, o); });
  PLANNING = job.catch(function () {}); return job;
}
function planForms(built, forms, o) {
  var C = root.ContentCanvas, was = C && C.host ? C.host() : null, wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var within = function (p, ms) { return Promise.race([Promise.resolve(p).catch(function () {}), wait(ms)]); };
  if (C && C.host) C.host({ reducedMotion: true, sounds: [] });
  var u = null, ring = null, i = 0;
  /* one circle stands in the middle of its panel in every step (review of 11 Dec 2026; G4 Q218 stood 28 px left): the frame is widened
     evenly round the circle as it opens, whatever a later step writes beside it */
  var cp = (o.call || {}).params || {}, round = cp.shape === 'circle' && (!cp.wholes || cp.wholes === 'one') && !cp.row, mid = null;
  var next = function () { if (i >= forms.length) return Promise.resolve();
    var f = forms[i++], host = document.createElement('div');
    host.setAttribute('aria-hidden', 'true'); host.className = 'wxcc-measure';
    /* off screen, never transparent (what is measured is what a transparent part hides: checkVisibility), and the board at its own size
       (scale 1, a 6 px margin round it as in the box): drawn small, Content Canvas holds its words to their least size and lays the
       picture out otherwise (a plan in a 440 x 73 box, the room not yet laid out, framed G4 Q17 a fifth too tall) */
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:' + (BW + 12) + 'px;height:' + (BH + 12) + 'px;pointer-events:none;contain:layout';
    document.body.appendChild(host);
    var b = board(host, built, f, { item: o.item, call: o.call }), drop = function () { try { if (b && b.destroy) b.destroy(); } catch (e) { /* gone */ } host.remove(); };
    if (!b || b.ok === false) { drop(); return next(); }
    /* the widgets' own moves (cc08-ai's fold, cc09's count) time themselves from Content Canvas's timing tokens, whatever the host's reduced
       motion: on this board alone each is 0 ms, so each move lands at once (a fold ran 6 s and more) */
    STILL.forEach(function (n) { b.layer.style.setProperty(n, '0ms'); b.P.board.style.setProperty(n, '0ms'); });
    var look = function () { var m = measure(b.P.board); if (m) { u = unite(u, m.ink); ring = unite(ring, m.ring); }
      if (round && mid === null) { var B = b.P.board.getBoundingClientRect(), x0 = Infinity, x1 = -Infinity;
        [].forEach.call(b.P.board.querySelectorAll('[data-cc-part="cell"], [data-cc-part="piece"]'), function (e) { var r = e.getBoundingClientRect(); if (r.width > 0.5) { x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right); } });
        if (x1 > x0 && B.width > 0) mid = ((x0 + x1) / 2 - B.left) / (B.width / BW); } };
    /* a learner step the child answers on a component (not by a tap on its parts) lights that component as it waits (board.js play:
       its attention state); played as a video it never waits, so it is lit here, looked at, and put back */
    var lit = function (st) { var ex = st.expect || {}; if (st.by !== 'by:learner' || ex.gesture || ['answer:on-model', 'answer:number', 'answer:fraction'].indexOf(ex.answer) < 0) return;
      var h = ex.component && b.P.handles[ex.component]; if (!h || typeof h.setState !== 'function') return;
      try { h.setState('attention'); look(); h.setState('default'); } catch (e) { /* not lit */ } };
    var k = 0, steps = (b.spec.steps || []);
    var one = function () { if (k >= steps.length) return Promise.resolve();
      var st = steps[k++];
      return within(b.P.play(st.id, { mode: 'video', speak: function () { return Promise.resolve(); }, hold: 0 }), o.stepMs || 3000).then(function () { return wait(30); }).then(function () { look(); lit(st); }).then(one); };
    return wait(60).then(look).then(one).then(drop, drop).then(next);
  };
  var undo = function () { if (C && C.host && was) C.host({ reducedMotion: was.reducedMotion, sounds: was.sounds }); };
  return next().then(function () { undo(); var fr = frameOf({ ink: u, ring: ring }, BOARD);
    if (fr && mid !== null) { var half = Math.max(mid - fr[0], fr[0] + fr[2] - mid); fr = [mid - half, fr[1], 2 * half, fr[3]]; }
    return fr && fr[2] > 0 && fr[3] > 0 ? fr.map(function (v) { return +v.toFixed(1); }) : null; }, function (e) { undo(); throw e; });
}

/* a board's picture, width to height (KIT.52 v5, part 4: the host widens its picture's column for a wide one): Content Canvas's
   viewport, 16:9, or, for a figure that sets its own height (CBFDW09's row of sets, `cc09-row`, drawn at its vw × vh, cc09-ai.js),
   that figure's own frame */
function aspect(spec) {
  var f = spec && spec.ai;
  return f && f.kind === 'cc09-row' && f.vw > 0 && f.vh > 0 ? f.vw / f.vh : 16 / 9;
}

root.WXCCPic = {
  is: function (call) { return !!call && CC_WIDGETS.indexOf(call.widget) >= 0 && !!call.params; },
  build: build, ownPicture: ownPicture, tryOf: tryOf, wholesPick: wholesPick, answerPlace: answerPlace, answerOf: answerOf, board: board, aspect: aspect, frame: frame, drawn: drawnBox
};
})(typeof window !== 'undefined' ? window : globalThis);
