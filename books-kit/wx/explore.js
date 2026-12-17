/* The Explore step (Design, 10 Dec 2026; G4 Q28, Q171): the child taps a button and watches. Nothing is asked, marked or counted
   against the child; a button tap is the input. A step of a CC question carries it as `explore` beside its words:

     explore: {
       start:   [view, ...]                     what the picture shows as the step opens (side by side): whole, with its line, nothing parted
       buttons: [{ label, views: [view, ...],   each tap plays these views at once
                   card: 'A', mark: "Jaya's way", tone: 'had' | 'new' | 'no', say: 'one line under the button' }]
       random:  { label: 'Randomize' }          one button, each tap one more way of halving not yet shown
       auto:    true                            ways of halving play by themselves (beside the step's own question)
       cards:   true                            On your own's option pictures stand over the picture; a button's card lights
     }
     view: { whole: true } (the whole, no cut yet), or { way: 'level' | 'upright', at: 0..1 } or { through: [x1, y1, x2, y2] } (fractions of the whole's box), with
           check: 'fold' (folded over the cut) or 'turn' (one part turned half round onto the other) or none (the cut only)

   A card of See it done tells the same story (G4 Q28, 11 Dec 2026): a see card with `explore` shows its pictures in place of the
   card's board, with no buttons: { views: [view, ...] } (side by side, played at once), { series: [view, ...] } (one more appears
   beside the others each time) or { auto: true, had: [view, ...] }. With `cards` and `marks` the option pictures stand over them, and
   `card`, `tone`, `mark` light and mark one once its views have played (G4 Q171: A to D, one a card). `o.still` (a card stood at, not played) shows the cuts at rest.

   A step with `explore` and no `input` is done once every button has been tapped (`random`: once). This file decides which cuts
   are shown (halvings: every straight cut through the middle of a rectangle) and where the buttons stand; every picture and every
   move is Content Canvas's, played by the widget's own board (WXCCPic.build and .board), one board a view. */
(function (root) {
'use strict';

/* ---- the maths: ways of halving a rectangle ---- */
function R(v) { return Math.round(v * 1000) / 1000; }
function midline(way) { return { way: way, at: 0.5 }; }
/* a straight cut through the middle, from the top edge (t along it) or from the left edge: the two parts are the same shape, one
   the other turned half round, whatever t is */
function across(t) { return { through: [R(t), 0, R(1 - t), 1] }; }
function along(t) { return { through: [0, R(t), 1, R(1 - t)] }; }
function ways() {
  var out = [midline('level'), midline('upright'), across(0), across(1)];   // the two middle lines, the two corner to corner
  [0.12, 0.2, 0.28, 0.36, 0.64, 0.72, 0.8, 0.88].forEach(function (t) { out.push(across(t)); });
  [0.15, 0.3, 0.7, 0.85].forEach(function (t) { out.push(along(t)); });
  return out;
}
function keyOf(l) { return l.way ? l.way + l.at : l.through.join(' '); }
function checkOf(l) { return l.way && l.at === 0.5 ? 'fold' : 'turn'; }
/* a dealer of ways: each call one not yet dealt (not one of `had`), in no set order; when all are dealt they come round again,
   never the same way twice running */
function dealer(had, random) {
  var rnd = random || Math.random, seen = (had || []).map(keyOf), last = seen[seen.length - 1];
  return function () {
    var left = ways().filter(function (l) { return seen.indexOf(keyOf(l)) < 0; });
    if (!left.length) { seen = []; left = ways().filter(function (l) { return keyOf(l) !== last; }); }
    var l = left[Math.floor(rnd() * left.length) % left.length]; last = keyOf(l); seen.push(last);
    return Object.assign({ check: checkOf(l) }, l);
  };
}

/* ---- one view: a mini call on the question's own widget, its moves played by Content Canvas ---- */
function lineOf(v) { return v.through ? { through: v.through } : { way: v.way, at: v.at }; }
function movesOf(v) {
  if (v.whole || v.drawn) return [];
  var play = [{ verb: 'verb:keep' }, { verb: 'verb:kcut', on: 'A' }];
  if (v.check === 'fold') play.push({ verb: 'verb:fold', on: 'A' });
  if (v.check === 'turn') play.push({ verb: 'verb:layturn', on: '0', onto: '1', turn: 180 });
  return play;
}
function miniCall(call, v) {
  var line = v.whole ? midline('upright') : v;   // the whole before any cut: Content Canvas's cut line is not shown (CSS)
  var p = call.params || {};
  var out = { widget: call.widget, act: call.act, method: call.method,
    params: { shape: p.shape || 'rectangle', texture: p.texture || 'plain', opens_as: 'whole', denominator: 2, line_letters: false,
      fold_lines: [Object.assign({ name: 'A' }, lineOf(line))] },
    steps: [{ n: 1, ask: '', stage: 'stage:connect', opens: [{ verb: 'verb:open' }], play: movesOf(v), accepts: null }], see_it_done: [] };
  return out;
}

var CSS = '.wx-xp{position:absolute;inset:0;display:flex;flex-direction:column;gap:6px;min-height:0}' +
  '.wx-xp-host{position:relative}' +
  '.wx-xp-cards{display:flex;gap:8px;justify-content:center;flex:0 0 auto}' +
  '.wx-xp-card{width:22%;max-width:120px;border:2px solid var(--cc-line);border-radius:10px;padding:4px;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:16px;line-height:1.2}' +
  '.wx-xp-card svg{width:100%;height:48px;display:block}' +
  '.wx-xp-card .wx-xp-mark{min-height:20px;font-size:16px;font-weight:600;text-align:center}' +
  '.wx-xp-card[data-on]{border-color:var(--cc-focus);border-width:3px;padding:3px}' +
  '.wx-xp-card[data-tone="had"]{background:color-mix(in srgb,var(--cc-focus) 22%,transparent)}' +
  '.wx-xp-card[data-tone="new"]{background:color-mix(in srgb,var(--cc-correct-mark) 24%,transparent);border-color:var(--cc-correct-mark)}' +
  '.wx-xp-card[data-tone="no"]{background:color-mix(in srgb,var(--cc-wrong-mark) 20%,transparent);border-color:var(--cc-wrong-mark)}' +
  '.wx-xp-views{flex:1 1 0;display:flex;gap:8px;min-height:0}' +
  '.wx-xp-view{flex:1 1 0;min-width:0;position:relative}' +
  '.wx-xp-view>.wx-xp-board{position:absolute;inset:0}' +
  '.wx-xp-view[data-whole] [data-cc-part="score"],.wx-xp-view[data-whole] [data-cc-part="target"]{display:none}' +
  '.wx-xp-view[data-whole] [data-cc-part="cell"]{stroke:none}' +
  '.wx-xp-view[data-drawn] [data-cc-part="score"],.wx-xp-view[data-drawn] [data-cc-part="target"]{display:none}' +   /* the two cells' own edges are the line, plain as the question draws it */
  '.wx-xp-ctl{display:flex;flex-direction:column;gap:10px}' +
  '.wx-xp-ctl button.wx-xbtn{min-height:48px;margin:0;width:100%}' +
  '.wx-xp-ctl button.wx-xbtn[data-done]{opacity:.8}' +
  '.wx-xp-say{font-size:17px;line-height:1.35}';
function style() {
  if (document.getElementById('wx-xp-css')) return;
  var s = document.createElement('style'); s.id = 'wx-xp-css'; s.textContent = CSS; document.head.appendChild(s);
}
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

/* open(spec, o): o = { call, item, stage (the picture's box), live (the board it covers), cards (respond's options), ready(),
   follow(el), delay, still } -> { controls (the buttons, or null), done (a see card's pictures have played), stop(), destroy(),
   failed } */
function open(spec, o) {
  style();
  var boards = [], timers = [], gone = false, gen = 0, xp = el('div', 'wx-xp'), views = el('div', 'wx-xp-views'), cardEls = {};
  var api = { controls: null, failed: null, stop: stop, destroy: destroy, ways: [] };
  function later(f, ms) { var t = setTimeout(function () { if (!gone) f(); }, ms); timers.push(t); return t; }
  function clearBoards() { boards.splice(0).forEach(function (b) { try { b.destroy(); } catch (e) { /* gone */ } }); views.innerHTML = ''; }
  /* ways playing by themselves are silent (a cut's sound every second or two would sit under the question); the child's own tap or key
     brings the sound back before its answer is marked */
  var was = null;
  function quiet() { var C = root.ContentCanvas; if (was || !C || !C.host) return; var h = C.host(); if (h) { was = { sounds: h.sounds }; C.host({ sounds: [] }); } }
  function loud() { if (!was) return; root.ContentCanvas.host({ sounds: was.sounds }); was = null; }
  var heard = ['pointerdown', 'keydown'];
  if (spec.auto) heard.forEach(function (e) { document.addEventListener(e, loud, true); });
  function stop() { gen++; timers.splice(0).forEach(clearTimeout); loud(); }
  function destroy() { if (gone) return; stop(); gone = true; heard.forEach(function (e) { document.removeEventListener(e, loud, true); }); clearBoards(); xp.remove(); if (o.live) o.live.style.visibility = ''; if (o.stage) o.stage.classList.remove('wx-xp-host'); }

  function place(v) {
    var cell = el('div', 'wx-xp-view'); if (v.whole) cell.dataset.whole = ''; if (v.drawn) cell.dataset.drawn = ''; cell.appendChild(el('div', 'wx-xp-board')); views.appendChild(cell);
    return cell;
  }
  /* draw one view in its cell and play its moves; resolves when its board has played */
  function fill(cell, v, quick) {
    var host = cell.firstChild, call = miniCall(o.call, quick ? Object.assign({}, v, { check: null }) : v);
    try {
      var built = root.WXCCPic.build({ stem: o.item.stem, steps: [{ ask: '' }] }, call);
      var b = root.WXCCPic.board(host, built, 'steps', { item: { stem: o.item.stem, steps: [{ ask: '' }] }, call: call });
      if (!b || b.ok === false) throw new Error((b && b.error) || 'no board');
      boards.push(b); if (o.follow) o.follow(host);
      var S = b.step(0); if (!v.whole) api.ways.push(keyOf(v));   // what has been shown, in order
      return Promise.resolve(S && S.end).then(function (err) { if (err) api.failed = String(err); });
    } catch (e) { api.failed = e.message; return Promise.resolve(); }
  }
  /* show the views side by side and play each one's moves; resolves when every board has played */
  function show(list, quick) {
    clearBoards();
    var cells = list.map(place);
    return Promise.all(list.map(function (v, i) { return fill(cells[i], v, quick); }));
  }
  /* the views one after another, each staying beside the ones before; every place is kept from the start, so none moves */
  function series(list) {
    clearBoards();
    var cells = list.map(place), my = gen;
    cells.forEach(function (c) { c.style.visibility = 'hidden'; });
    return list.reduce(function (before, v, i) {
      return before.then(function () {
        if (gone || my !== gen) return null;
        cells[i].style.visibility = '';
        return fill(cells[i], v).then(function () { return new Promise(function (r) { later(r, o.delay || 600); }); });
      });
    }, Promise.resolve());
  }

  if (o.live) o.live.style.visibility = 'hidden';
  o.stage.classList.add('wx-xp-host'); o.stage.appendChild(xp);
  if (spec.cards && o.cards && o.cards.length) {
    var row = el('div', 'wx-xp-cards'), marks = spec.marks || {};
    o.cards.forEach(function (c, i) {
      var pic = Array.isArray(c) && c[4] && c[4].svg_markup; if (!pic) return;
      var name = 'ABCDEFGH'[i], card = el('div', 'wx-xp-card'), svg = el('div'), mark = el('div', 'wx-xp-mark');
      svg.style.width = '100%'; svg.innerHTML = pic; card.appendChild(el('b', null, name)); card.appendChild(svg); card.appendChild(mark);
      card.dataset.card = name; row.appendChild(card); cardEls[name] = card;
      if (marks[name]) { card.dataset.tone = marks[name].tone; mark.textContent = marks[name].mark; }
    });
    xp.appendChild(row);
  }
  xp.appendChild(views);

  var buttons = spec.buttons || (spec.random ? [{ label: spec.random.label || 'Randomize', random: true }] : []);
  var deal = dealer((spec.had || spec.start || []).filter(function (v) { return !v.whole; }).map(lineOf)), tapped = {}, told = false;
  var pending = null;   /* the mark of the tap still playing: a second tap puts it on at once */
  function tap(k, b, btn, say) {
    if (pending) pending();
    stop(); var my = gen;
    var list = b.random ? [deal()] : b.views;
    Object.keys(cardEls).forEach(function (n) { delete cardEls[n].dataset.on; });
    var card = b.card && cardEls[b.card]; if (card) card.dataset.on = '';
    if (say) say.textContent = '';
    var finish = pending = function () {
      pending = null; if (gone) return;
      if (card) { card.dataset.tone = b.tone || 'had'; card.querySelector('.wx-xp-mark').textContent = b.mark || ''; }
      if (say) say.textContent = b.say || '';
      if (!b.random) btn.dataset.done = ''; tapped[k] = 1;
      if (!told && Object.keys(tapped).length >= buttons.length) { told = true; if (o.ready) o.ready(); }
    };
    show(list).then(function () { if (my === gen && pending === finish) finish(); });
  }
  if (buttons.length) {
    var ctl = el('div', 'wx-xp-ctl');
    buttons.forEach(function (b, k) {
      var btn = el('button', 'go wx-xbtn', b.label), say = b.say ? el('div', 'wx-xp-say') : null; btn.type = 'button';
      btn.addEventListener('click', function () { tap(k, b, btn, say); });
      ctl.appendChild(btn); if (say) ctl.appendChild(say);
    });
    api.controls = ctl;
  }

  var played = function () {};
  api.done = new Promise(function (r) { played = r; });
  var cuts = function (list) { return list.map(function (v) { var x = Object.assign({}, v); delete x.check; return x; }); };
  if (spec.auto) {
    /* one way after another, each cut as it shows, until the step's question is answered (See it done: until the card is left) */
    var turn = function () { var my = gen; quiet(); show([deal()], true).then(function () { loud(); played(); if (!gone && my === gen) later(turn, o.delay || 900); }); };
    later(turn, 0);
  } else if (spec.views || spec.series) later(function () {
    var list = spec.views || spec.series, card = spec.card && cardEls[spec.card];
    if (card) card.dataset.on = '';
    (o.still ? show(cuts(list)) : spec.series ? series(list) : show(list)).then(function () {
      if (card) { card.dataset.tone = spec.tone || 'had'; card.querySelector('.wx-xp-mark').textContent = spec.mark || ''; }
      played();
    });
  }, 0);
  /* as the step opens the paper is whole with its line, as the question draws it: it parts only on a tap (G4 Q28, 11 Dec 2026) */
  else if (spec.start && spec.start.length) later(function () { show(spec.start.map(function (v) { return Object.assign({}, v, { check: null, drawn: true }); })).then(played); }, 0);
  return api;
}

var api = { open: open, ways: ways, dealer: dealer, miniCall: miniCall, keyOf: keyOf };
root.WXExplore = api;
if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
