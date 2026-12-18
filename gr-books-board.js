/* Guided Retry (beta): the books' own board in our picture box.
   The picture, its taps, its marks and its moves are the books' (books-kit/: their drawing kit, copied unchanged). This file
   only does what the books player (practice-bank-player2.js, ccIn / ccTo) does between its answer panels and the board:
     - each form draws its own board: On your own 'own', Step by step 'steps', See it done 'see' (WXCCPic.board);
     - a step opens on the board as it opens here (board.step(k));
     - an answer made on the picture is the board's: it shows the taps, judges them and plays what follows (S.tap);
     - any other answer is judged in our panels, and a right one is handed to the board, which plays its moves (S.hand);
     - a step the board tells (no input) plays, then the step is done (S.end);
     - See it done plays the board's cards one by one (board.card(k));
     - the first-time cue is the books' hand (PBPlayer2.fingerCue).
   Our panels, words and buttons stay ours. */
(function () {
  'use strict';
  var ITEMS = null, BR = null, GEN = 0;
  window.GRBoard = { on: true };   /* from the start: the picture box is the board's, so our copied drawing (gr-books-ui.js paint) is never drawn under it */
  function log() { var a = [].slice.call(arguments); (window.__bkLog = window.__bkLog || []).push(Math.round(performance.now()) + ' ' + a.join(' ')); }
  var CSS = '.bk-board{position:absolute;inset:0;display:flex;flex-direction:column;}' +
    '.bk-board .wxcc-stage{flex:1;min-height:0;}' +
    '.bk-ghost{pointer-events:none;z-index:1;}.bk-ghost *{animation:none!important;transition:none!important;}' +
    '.bk-park{position:fixed;left:-9999px;top:0;width:600px;visibility:hidden;}' +
    /* the books draw a board at Content Canvas's 16:9 and give a wide board a wide column (WXCCPic.aspect, KIT.52) */
    '#qsFigBox.bk-on{aspect-ratio:var(--bk-ar,16/9)!important;width:var(--bk-w,560px)!important;max-width:none!important;}' +
    '#qsFigBox.bk-big{--bk-w:960px;}' +
    /* the books' Explore buttons (wx/explore.js) in our step panel, as our own buttons at the page's standard size */
    '.bk-board.wx-xp-host{position:absolute;}' +   /* explore.js makes its stage relative; ours fills the picture box */
    '#bkXpCtl:empty{display:none;}#bkXpCtl{align-self:stretch;}' +
    '#bkXpCtl .wx-xp-ctl{display:flex;flex-direction:column;gap:12px;}' +
    '#bkXpCtl button.wx-xbtn{width:100%;min-height:64px;margin:0;font-size:20px;font-weight:700;}' +
    '#bkXpCtl button.wx-xbtn[data-done]{opacity:.85;}' +
    '#bkXpCtl .wx-xp-say{font-size:20px;line-height:1.4;}';

  /* the page's theme: the dark page shows the boards as the books draw them in dark mode (as gr-books-ui.js reads it) */
  var DARK = /Dark/.test(decodeURIComponent(location.pathname)) && (function () { try { return localStorage.getItem('byjusTheme') === 'dark'; } catch (e) { return false; } })();
  /* the books' followTheme(host): a board takes its theme from the page; our pages carry it in their name, not a [data-theme] */
  function followTheme(host) { var t = DARK ? 'dark' : 'light'; host.classList.add('cc-theme'); host.setAttribute('data-theme', t); host.style.colorScheme = t; }

  function pb(b) {   /* practiceBoards: every board in Content Canvas's practice context, as the books player sets it */
    var boards = {}; Object.keys(b.boards || {}).forEach(function (k) { var v = b.boards[k]; boards[k] = v && typeof v === 'object' ? Object.assign({}, v, { context: 'context:practice' }) : v; });
    return Object.assign({}, b, { boards: boards });
  }
  function itemOf(q) { return q && ITEMS && ITEMS[q.id] ? ITEMS[q.id].item : null; }
  function built(it) { return it && it.cc && it.cc.built; }
  function ownParts(it) { var b = built(it); return (b && b.boards && b.boards.own && b.boards.own.steps) || []; }
  function ownOnModel(it) { var s = ownParts(it)[0]; return !!(s && s.expect && s.expect.answer === 'answer:on-model'); }
  /* On your own shows a picture where the question needs one (own_picture.needs, the books' A2) or is answered on it */
  function ownPic(it) { return !!it && ((it.own_picture && it.own_picture.needs === true) || ownOnModel(it)); }
  function respond(it) { return [].concat(it.respond || []); }

  function formOf(T) {
    if (T._seeOn && T._seeOn()) return 'see';   /* See it done: our cards are the books' cards (item.see.cards) */
    var v = T._vh ? T._vh() : {};
    if (!v.open) return 'own';
    if (v.mode === 'steps' || (v.mode === 'done' && v.solved)) return 'steps';
    if (v.mode === 'auto' || (v.mode === 'done' && !v.solved)) return 'see';
    return 'own';
  }

  /* KIT.57 on a CC board, as the books' player (ccPlan, ccGate): each form's frame is planned unseen (WXCCPic.frame); See it done holds
     Step by step's, the picture they share. A board is seen only once its frame is ready, and never reframed once seen; a frame is kept
     (localStorage) so a board seen again shows at once */
  var PLANS = {}, PLAN_MS = 12000, PLANNING = Promise.resolve();
  function hashOf(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
  function goodFr(v) { return Array.isArray(v) && v.length === 4 && v.every(function (x) { return typeof x === 'number' && isFinite(x); }); }
  function plan(id, it) {
    if (PLANS[id]) return PLANS[id];
    var bt = pb(built(it)), size = { item: it, call: it.cc.call }, P = PLANS[id] = { fr: {}, done: {}, wait: {} }, res = {};
    var who = hashOf(JSON.stringify(bt.boards || {}) + JSON.stringify(it.cc.call || {}));
    var fk = function (k) { return 'grBkFrame|' + k + '|' + id + '|' + who; };
    [['own', ['own']], ['steps', ['steps', 'see']]].forEach(function (j) {
      var k = j[0], v = null;
      P.wait[k] = new Promise(function (r) { res[k] = function () { P.done[k] = true; r(); }; });
      try { v = JSON.parse(localStorage.getItem(fk(k)) || 'null'); } catch (e) { v = null; }
      if (goodFr(v)) { P.fr[k] = v; res[k](); return; }   /* a kept frame is there at once */
      var fs = j[1].filter(function (f) { return bt.boards && bt.boards[f] && (f !== 'own' || ownPic(it)); });
      if (!fs.length) { res[k](); return; }
      PLANNING = PLANNING.then(function () { return WXCCPic.frame(bt, fs, size); }).then(function (fr) {
        if (goodFr(fr)) { P.fr[k] = fr; try { localStorage.setItem(fk(k), JSON.stringify(fr)); } catch (e) { /* kept for the session only */ } } }, function () {})
        .then(function () { res[k](); });
    });
    return P;
  }
  function gate(b, P, k) {
    var mine = BR;
    var show = function () { if (BR !== mine || b.seen) return; b.seen = true; b.stage.style.opacity = '';
      try { b.frame(P.fr[k] || null); } catch (e) {} try { b.show(); } catch (e) {} };
    if (P.fr[k] || P.done[k]) return show();
    b.stage.style.opacity = '0'; try { if (b.unseen) b.unseen(); } catch (e) {}
    Promise.race([P.wait[k], new Promise(function (r) { setTimeout(r, PLAN_MS); })]).then(show);
  }
  /* the books' glide (practice-bank-player2.js glidePic, glideRect; ContentCanvas.glideFrom): what glides is the whole stage, measured by
     the board's own model drawing, from where it stood to where it now is, whenever a form changes or our picture box moves */
  function drawnOf(svg) { try { var b = svg.getBBox(), m = svg.getScreenCTM(); if (!m || !(b.width > 0)) throw 0;
      return { left: m.a * b.x + m.e, top: m.d * b.y + m.f, width: m.a * b.width, height: m.d * b.height }; } catch (e) { return svg.getBoundingClientRect(); } }
  function figOf(el) { var seen = [].filter.call(el.querySelectorAll('svg.cc-figure'), function (s) { return getComputedStyle(s).visibility !== 'hidden'; });
    return seen.filter(function (s) { return s.closest('[data-instance="model"]'); })[0] || seen[0] || el.querySelector('svg'); }
  /* the whole drawing: a board drawn as several figures (G4 Q2's five shapes, each its own svg) is measured as one, or a glide from one
     shape scaled the whole board from a leaf's size */
  function rectOf(el) {
    var seen = [].filter.call(el.querySelectorAll('svg.cc-figure'), function (s) { return getComputedStyle(s).visibility !== 'hidden' && s.getBoundingClientRect().width > 0; });
    if (!seen.length) { var s0 = figOf(el); return s0 ? drawnOf(s0) : el.getBoundingClientRect(); }
    var u = null; seen.forEach(function (s) { var r = drawnOf(s); if (!(r.width > 0)) return;
      if (!u) u = { left: r.left, top: r.top, right: r.left + r.width, bottom: r.top + r.height };
      else { u.left = Math.min(u.left, r.left); u.top = Math.min(u.top, r.top); u.right = Math.max(u.right, r.left + r.width); u.bottom = Math.max(u.bottom, r.top + r.height); } });
    return u ? { left: u.left, top: u.top, width: u.right - u.left, height: u.bottom - u.top } : el.getBoundingClientRect();
  }
  var PRE = null;
  function before() {   /* where the picture stands as the page is about to change */
    PRE = null; if (!BR || !BR.b || !BR.b.seen) return;
    var st = BR.b.stage; if (!st || !st.isConnected || !st.getBoundingClientRect().width) return;
    var r = rectOf(st), h = BR.host.getBoundingClientRect(), sr = st.getBoundingClientRect(); if (r && r.width > 0) PRE = { q: BR.q, key: BR.key, fk: BR.form === 'see' ? 'steps' : BR.form, s: { left: sr.left, top: sr.top, width: sr.width, height: sr.height }, r: { left: r.left, top: r.top, width: r.width, height: r.height }, h: { left: h.left, top: h.top, width: h.width, height: h.height } };
  }
  function glideIn(pre) {
    var C = window.ContentCanvas; if (!pre || !BR || BR.q !== pre.q || !C || !C.glideFrom) return;
    var mine = BR, st = BR.b.stage, card = document.getElementById('qsFigCard'), box = document.getElementById('qsFigBox');
    if (pre.key === BR.key) {   /* the same board: it glides only when our box takes a new size (its moves are our page's own, already smooth) */
      var bs = box.offsetWidth + 'x' + box.offsetHeight; if (bs === BR.bs) return; BR.bs = bs;
      return glideNow(st, pre.r, [box, card, mine.host]);
    }
    var host = mine.host; host.style.opacity = '0';   /* a new board is never seen at rest before it glides */
    var unhide = function () { if (host) host.style.opacity = ''; if (mine.ghost) { mine.ghost.remove(); mine.ghost = null; } };
    /* Step by step and See it done share one frame (the books' ccFr): the board glides as a whole, from the old one's place to its own.
       Between forms framed apart, what is drawn glides (the books' glideRect) */
    var whole = pre.fk === (mine.form === 'see' ? 'steps' : mine.form);
    C.glideFrom(whole ? pre.s : pre.r, function () {   /* asked each frame: a new board glides once it is seen (its frame is ready) */
      if (BR !== mine) { unhide(); return null; }
      if (!mine.b.seen || !st.isConnected || getComputedStyle(st).opacity === '0') return null;
      var s = figOf(st); if (!s || !s.getBoundingClientRect().width) return null;
      unhide(); return { el: st, box: whole ? st.getBoundingClientRect() : rectOf(st), unclip: [box, card, host].filter(Boolean) };
    }).then(unhide, unhide);
  }

  /* the same move as ContentCanvas.glideFrom, made at once (no frame at rest between): a glide still running is taken over from where it is */
  function glideNow(el, from, unclip) {
    var C = window.ContentCanvas, K = C && C._kit; if (!K || (C.reduced && C.reduced()) || !from || !from.width || !el.animate) return;
    if (el.getAnimations) el.getAnimations().forEach(function (a) { try { if (/transform/.test(JSON.stringify(a.effect.getKeyframes()))) a.cancel(); } catch (e) {} });
    var bx = rectOf(el); if (!bx || !bx.width) return;
    var E = el.getBoundingClientRect(), ks = el.offsetWidth ? E.width / el.offsetWidth : 1, k = from.width / bx.width,
      dx = (from.left + from.width / 2 - E.left - k * (bx.left + bx.width / 2 - E.left)) / ks, dy = (from.top + from.height / 2 - E.top - k * (bx.top + bx.height / 2 - E.top)) / ks;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(k - 1) < 0.01) return;
    var open = [el].concat((unclip || []).filter(Boolean)); open.forEach(function (e) { e.style.overflow = 'visible'; }); el.style.transformOrigin = '0 0';
    var a = el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: K.token(el, '--cc-morph'), easing: K.ease(el, '--cc-ease-move') });
    var end = function () { if (el.getAnimations && el.getAnimations().some(function (b) { return b !== a && b.playState === 'running'; })) return; open.forEach(function (e) { e.style.overflow = ''; }); el.style.transformOrigin = ''; };
    a.finished.then(end, end);
  }

  function drop() {
    untry();
    if (!BR) return;
    log('drop', BR.key);
    try { BR.b.destroy(); } catch (e) {}
    if (BR.host && BR.host.parentNode) BR.host.remove();
    if (BR.park && BR.park.parentNode) BR.park.remove();
    if (BR.cue) BR.cue();
    if (BR.ghost) BR.ghost.remove();
    xpDrop(BR);
    BR = null;
  }

  /* the board of the form shown, drawn afresh in our picture box as the question or the form changes (ccTo) */
  function sync(T) {
    var q = T._qsQ && T._qsQ(), box = document.getElementById('qsFigBox');
    if (!q || !q.bk || !box || !ITEMS || !window.WXCCPic) { drop(); if (box) box.classList.remove('bk-big', 'bk-on'); return; }
    var it = itemOf(q), f = formOf(T);
    if (!it || !built(it) || (f === 'own' && !ownPic(it))) { drop(); bare(false); box.classList.remove('bk-big', 'bk-on'); return; }
    var key = q.id + '|' + f + '|' + GEN + (f === 'see' ? '|' + ((T.state.see || {}).n || 0) : '');   /* a replay starts a fresh board */
    var big = f === 'own' && q.type === 'bktap';
    box.classList.toggle('bk-big', big); box.classList.add('bk-on');
    var bd = built(it).boards[f], ar = bd ? WXCCPic.aspect(bd) : 16 / 9;
    box.style.setProperty('--bk-ar', String(ar));
    box.style.setProperty('--bk-w', big ? '960px' : f === 'own' ? '560px' : '720px');
    fitSlot(T);
    var pre = PRE; PRE = null;
    if (BR && BR.key === key && BR.host.isConnected && box.contains(BR.host)) { var o0 = box.querySelector(':scope > svg'); if (o0) o0.style.display = 'none'; bare(true); glideIn(pre); follow(T); return; }
    /* the old picture stays on screen, still, until the new one starts its glide: no frame without a picture between forms */
    var ghost = null;
    if (pre && BR && BR.q === q.id && BR.host && BR.host.isConnected) { ghost = BR.host.cloneNode(true); ghost.classList.add('bk-ghost'); ghost.setAttribute('aria-hidden', 'true'); }
    drop();
    var host = document.createElement('div'); host.className = 'bk-board'; followTheme(host); box.appendChild(host);
    if (ghost) {   /* where the old one stood on screen, whatever size our box takes now */
      var B = box.getBoundingClientRect(), ks = box.offsetWidth ? B.width / box.offsetWidth : 1;
      ghost.style.cssText += ';inset:auto;left:' + (pre.h.left - B.left) / ks + 'px;top:' + (pre.h.top - B.top) / ks + 'px;width:' + pre.h.width / ks + 'px;height:' + pre.h.height / ks + 'px;';
      box.appendChild(ghost); setTimeout(function () { ghost.remove(); }, 1500); }
    var own = box.querySelector(':scope > svg'); if (own) own.style.display = 'none';
    bare(true);
    var P = plan(q.id, it), fk = f === 'see' ? 'steps' : f;
    var b = WXCCPic.board(host, pb(built(it)), f, { item: it, call: it.cc.call, frame: P.fr[fk] || null });
    if (!b || b.ok === false) { host.remove(); if (window.console) console.warn('books board', b && b.error); return; }
    var park = document.createElement('div'); park.className = 'bk-park'; document.body.appendChild(park);
    log('mount', key);
    BR = { key: key, q: q.id, form: f, host: host, park: park, b: b, it: it, S: {}, a: {}, si: -1, ci: -1, handed: {}, fin: {}, miss: {}, ready: {}, going: false, chain: Promise.resolve() };
    BR.bs = box.offsetWidth + 'x' + box.offsetHeight; BR.ghost = ghost;
    gate(b, P, fk);
    glideIn(pre);
    if (f === 'own') openOwn(T);
    follow(T);
  }
  /* our panel's picture slot is as big as the picture card (the page sizes it from the card as it was, and corrects it a beat later):
     the card takes a new size with the form here, so the slot takes it in the same frame, or the panel and the card jump */
  function fitSlot(T) {
    var c = document.getElementById('qsFigCard'), sl = document.getElementById('vhFigSlot'); if (!c || !sl) return;
    var w = c.offsetWidth, h = c.offsetHeight;   /* the page's own units (its scale left out), as it measures the card */
    if (w > 150 && h > 100 && (Math.abs(w - (parseFloat(sl.style.width) || 0)) > 0.5 || Math.abs(h - (parseFloat(sl.style.height) || 0)) > 0.5)) {
      sl.style.width = w + 'px'; sl.style.height = h + 'px'; T._figSize = { w: Math.round(w), h: Math.round(h) }; }
  }
  function bare(on) { var c = document.getElementById('qsFigCard'); if (c) c.classList.toggle('bk-bare', !!on);
    if (on) [].forEach.call(document.querySelectorAll('#qsFigBox .bk-fig'), function (e) { e.remove(); }); }   /* a copied drawing made before this script ran: never under the board */

  /* keep the board on the step or card shown here */
  function follow(T) {
    if (!BR) return;
    xpPlace();
    var v = T._vh ? T._vh() : {};
    if (BR.form === 'steps') { var k = v.step || 0; if (v.mode === 'done' && v.solved) return;
      if (k < BR.si && !v.review && v.mode === 'steps') { GEN++; drop(); return sync(T); }   /* Step by step begun again: a fresh board, as the books' ccTo */
      if (k > BR.si) openStep(T, k); }
    if (BR.form === 'see') {
      var c = (T.state.see || {}).i || 0;
      if (c < BR.ci) { GEN++; drop(); return sync(T); }   /* back a card: a fresh board, landed to it */
      if (c > BR.ci) seeTo(c);
    }
  }

  /* ---- On your own: the board's part 0 opens with the question (ccIn, o.own) */
  function openOwn(T) {
    var it = BR.it, inp = respond(it)[0], S = BR.b.step(0), a = inp ? WXCCPic.answerOf(inp) : null, mine = BR;
    BR.S[0] = S; BR.a[0] = a; BR.si = 0;
    if (!S || !a) return;
    var v0 = (T._bkVs || {})[T._qsQ().id];
    if (T.state.qsSubmitted) {   /* an answered question: the board shows the answer made, and takes no taps */
      if (v0 && v0.ok) { try { BR.b.land(0); } catch (e) {} }
      return;
    }
    if (a.answer === 'answer:on-model') {
      var w = S.tap(a, {
        ok: function () { if (BR === mine) ownVerdict(T, true, ''); },
        bad: function (m) { if (BR === mine) ownVerdict(T, false, m || ''); },
        took: function () { if (BR === mine) { T._bkTook = true; T.forceUpdate(); } },
        clear: function () {}, note: function () {}, info: function () {}
      });
      parkW(T, w);
    }
  }
  function ownVerdict(T, ok, m) {
    var q = T._qsQ();
    (T._bkVs = T._bkVs || {})[q.id] = { ok: ok, m: m };
    T._bkSlip = !ok && m ? { q: q.id, t: m } : null;
    T.setState({ qsPicks: [0] }, function () {
      try { T._qsSubmit(); } catch (e) {}
      /* a first miss is only a try: our page shows its hint and waits for a new answer, made again on the board */
      if (!ok && !T.state.qsSubmitted && T._bkVs) delete T._bkVs[q.id];
    });
  }
  /* a right answer made in our panels is handed to the board, part after part, and the board plays what follows */
  function handOwn() {
    if (!BR || BR.form !== 'own') return;
    var n = Math.max(1, ownParts(BR.it).length), mine = BR, p = Promise.resolve();
    for (var i = 0; i < n; i++) (function (i) {
      p = p.then(function () {
        if (BR !== mine) return;
        var inp = respond(mine.it)[i], a = inp ? WXCCPic.answerOf(inp) : null;
        var S = mine.S[i] || (mine.S[i] = mine.b.step(i));
        if (S && a && S.learner && a.answer !== 'answer:on-model') return S.hand(a, i);
      });
    })(i);
    return p.catch(function () {});
  }

  /* ---- the books' Explore (wx/explore.js; G4 Q28): a step or a See it done card with `explore` shows those pictures in place of
     the board (practice-bank-player2.js xplore and show): the board stays under them, hidden, and comes back when they go */
  function xpDrop(R) { if (!R || !R.xp) return; try { R.xp.destroy(); } catch (e) {} if (R.xpCtl && R.xpCtl.parentNode) R.xpCtl.remove(); R.xp = R.xpCtl = null; }
  function xpOpen(spec, o) {
    if (!window.WXExplore || !BR || !BR.b || !BR.b.stage) return null;
    xpDrop(BR);
    var it = BR.it;
    var xp = WXExplore.open(spec, Object.assign({ call: it.cc.call, item: it, stage: BR.host, live: BR.b.stage, follow: followTheme,
      cards: respond(it)[0] && respond(it)[0].options }, o || {}));
    BR.xp = xp;
    if (xp && xp.controls) {   /* its buttons in our step panel, under the step's words, in our own button's look */
      [].forEach.call(xp.controls.querySelectorAll('button'), function (b) { b.classList.add('cc-button', 'pq-btn'); b.setAttribute('data-cc-kind', 'control'); b.setAttribute('data-state', 'emphasis'); });
      BR.xpCtl = xp.controls;
    }
    xpPlace();
    return xp;
  }
  /* our panel's slot for them is redrawn with the step: they go back into it after every update */
  function xpPlace() {
    if (!BR || !BR.xpCtl) return;
    var slot = document.getElementById('bkXpCtl');
    if (slot && BR.xpCtl.parentNode !== slot) slot.appendChild(BR.xpCtl);
  }

  /* ---- Step by step: each step opens on the board as it opens here */
  function openStep(T, k) {
    var mine = BR, it = BR.it;
    for (var j = BR.si + 1; j < k; j++) { try { BR.b.land(j); } catch (e) {} }   /* a step skipped here lands at once on the board */
    xpDrop(BR);
    var st = (it.steps || [])[k] || {}, inp = st.input;
    if (st.explore && window.WXExplore) {   /* the books' xplore(s, ready): with no input, the child's taps on its buttons are the step, then the way on */
      BR.si = k; BR.w = null; T._bkTook = false; BR.xs = BR.xs || {}; BR.xs[k] = !inp;
      xpOpen(st.explore, { ready: function () {
        if (BR !== mine || BR.si !== k || inp) return;
        BR.ready[k] = true;
        T._vhSet({ coach: st.reason || 'That’s it.', tone: 'ok', locked: true });
      } });
      log('open explore', k);
      return;
    }
    var S = BR.b.step(k), a = inp ? WXCCPic.answerOf(inp) : null;
    log('open step', k, a && a.answer, S && S.learner);
    BR.S[k] = S; BR.a[k] = a; BR.si = k; BR.w = null; T._bkTook = false;
    if (!S) return;
    S.a = a;   /* as ccIn: the board's hand() plays this step's answer */
    if (!inp || !S.learner) {   /* a step the board tells: it plays, then it is done (ccIn: S.end.then(o.ok)), and Next step shows */
      S.told = true;
      S.end.then(function () { if (BR === mine && BR.si === k && T._vh().mode === 'steps') advance(T, k); });
      return;
    }
    if (a && a.answer === 'answer:on-model') {
      var w = S.tap(a, {
        ok: function () { log('ok', k); if (BR === mine && BR.si === k) advance(T, k); },
        bad: function (m) { log('bad', k, m); if (BR === mine && BR.si === k) miss(T, k, m); },
        took: function () { if (BR === mine) { T._bkTook = true; T.forceUpdate(); } },
        /* the board's words go in our hint line, as the books' runner says them in its strip (hooks.say) */
        clear: function () { if (BR === mine && BR.si === k) T._vhSet({ coach: '', tone: 'info' }); },
        note: function (m) { if (BR === mine && BR.si === k) T._vhSet({ coach: m || '', tone: 'ok' }); },
        info: function (m) { if (BR === mine && BR.si === k) T._vhSet({ coach: m || '', tone: 'info' }); }
      });
      parkW(T, w);
    }
  }
  /* the books' widget for a tap: off screen (its words and verdicts come to our panels); its Check turning on or off shows on ours */
  function parkW(T, w) {
    var mine = BR; BR.w = w; if (!w) return;
    BR.park.appendChild(w);
    if (window.MutationObserver) new MutationObserver(function () { if (BR === mine) try { T.forceUpdate(); } catch (e) {} })
      .observe(w, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] });
  }
  function curStep(T) { var v = T._vh(), H = T._vhH(); return { v: v, H: H, S: H && H.steps[v.step || 0] }; }
  function advance(T, k) { var c = curStep(T); if ((c.v.step || 0) !== k || !c.S) return; T._vhGo(c.v, c.H, true); }
  function miss(T, k, m) {
    var c = curStep(T); if ((c.v.step || 0) !== k || !c.S) return;
    var save = c.S.hint; if (m) c.S.hint = m;
    try { T._vhGo(c.v, c.H, false); } finally { c.S.hint = save; }
  }

  /* the books' step runner (practice-bank-player2.js, next; hooks.next): a right answer hands the step to the board, which plays
     what follows (S.took ? S.end : S.hand()). The way on, 'Next step' ('Finish' on the last), shows at once and is the child's
     to press; pressed while the moves still play, they land at once (S.hurry, B215) and the next step opens */
  function stepRight(T, k) {
    var mine = BR, S = BR.S[k];
    untry();
    setTimeout(function () {   /* ok: setTimeout(fin1, 300) */
      if (BR !== mine) return;
      var moving = null;
      try { if (S && !S.done) moving = S.took ? S.end : S.hand(); } catch (e) { moving = null; }
      log('right', k, moving ? 'moves' : 'still');
      BR.ready[k] = true;   /* hooks.next: 'Next step' (or Finish) shows at once, never held back by the picture */
      if (BR.goAfter === k) { BR.goAfter = null; return goNext(T, k); }
      T.forceUpdate();
    }, 300);
  }
  /* Next step pressed (the books' go): moves still playing land at once (S.hurry, B215), then the next step opens */
  function goNext(T, k) {
    var mine = BR, S = BR.S[k];
    if (BR.going) return; BR.going = true;
    var p = null; try { if (S && !S.done && S.hurry) p = S.hurry(); } catch (e) { p = null; }
    if (p) p = Promise.race([p, new Promise(function (r) { setTimeout(r, 8000); })]);   /* as the board's own waits: never longer than 8 s */
    Promise.resolve(p).catch(function () {}).then(function () {
      if (BR !== mine) return; BR.going = false;
      var v = T._vh(), H = T._vhH(); if ((v.step || 0) !== k || v.mode !== 'steps') return;
      var last = k >= H.steps.length - 1, nx = H.steps[k + 1];
      if (last) return T.__bkGo(v, H, true);   /* our page ends Step by step its own way */
      var ans = Object.assign({}, v.answers || {}); ans[k] = { num: v.num, den: v.den, pick: v.pick };
      T._vhSet({ answers: ans, maxStep: Math.max(v.maxStep || 0, k + 1), step: k + 1, num: '', den: nx.den ? String(nx.den) : '', box: 'num', pick: null, wrong: 0, coach: '', tone: 'info', vis: nx.vis, locked: false });
    });
  }

  /* the books' first miss on a step (ccTry, B156): a second board, landed to this step, takes the child's place and plays
     this step's card; it goes after 1.2 s, or at the child's first touch or key */
  var TRY = null;
  function untry() {
    if (!TRY) return; var t = TRY; TRY = null;
    try { t.b.destroy(); } catch (e) {}
    if (t.host.parentNode) t.host.remove();
    if (t.was) t.was.style.visibility = '';
    ['pointerdown', 'keydown'].forEach(function (n) { document.removeEventListener(n, untry, true); });
  }
  function tryStep(k) {
    untry();
    var S = BR.S[k], live = BR.host, was = live.firstElementChild;
    var tb = WXCCPic.tryOf(pb(built(BR.it)), k, S && S.tapped);
    if (!tb || !was) return;
    var host = document.createElement('div'); host.className = 'cc-try';
    host.style.cssText = 'position:absolute;inset:0;display:flex;flex-direction:column;pointer-events:none;opacity:0';
    live.appendChild(host);
    var b = WXCCPic.board(host, tb, 'steps', { item: BR.it, call: BR.it.cc.call, frame: (PLANS[BR.q] && PLANS[BR.q].fr.steps) || null });
    if (!b || b.ok === false) { host.remove(); return; }
    var mine = TRY = { host: host, b: b, was: null }, j = 0;
    log('try', k);
    var upTo = function () { return TRY !== mine || j >= k ? Promise.resolve() : b.land(j++).then(upTo); };
    upTo().then(function () {
      if (TRY !== mine) return;
      mine.was = was; was.style.visibility = 'hidden'; host.style.opacity = '';
      ['pointerdown', 'keydown'].forEach(function (n) { document.addEventListener(n, untry, true); });
      return b.card(k).then(function () { return new Promise(function (r) { setTimeout(r, 1200); }); }).then(function () { if (TRY === mine) untry(); });
    }).catch(function () {});
  }

  /* ---- See it done: the board's cards, one after another */
  function seeTo(c) {
    var mine = BR, n = ((built(BR.it).boards.see || {}).steps || []).length, from = BR.ci + 1;
    /* a fresh board opened at card c (back a card) lands the cards before it at once, then plays c */
    if (from === 0 && c > 0) for (var j0 = 0; j0 < Math.min(c, n); j0++) (function (j) { mine.chain = mine.chain.then(function () { if (BR === mine) return mine.b.land(j); }).catch(function () {}); })(j0);
    for (var j = from === 0 && c > 0 ? c : from; j <= c; j++) (function (j) {
      if (j >= n) return;   /* a card with no move of its own (the answer said in words) leaves the picture as it is */
      var xs = ((BR.it.see || {}).cards || [])[j];
      xs = xs && xs.explore;
      mine.chain = mine.chain.then(function () {
        if (BR !== mine) return;
        if (xs && window.WXExplore) {   /* the books' show(k): those pictures in place of the board, played; the board lands the card underneath */
          try { mine.b.land(j); } catch (e) {}
          var xc = xpOpen(xs, { still: false });
          return xc && xc.done;
        }
        xpDrop(mine);
        return mine.b.card(j);
      }).catch(function () {});
    })(j);
    BR.ci = c;
  }

  /* ---- the books' first-time cue, the first time each kind of answer comes up */
  function cueTarget(T) {
    var q = T._qsQ(), v = T._vh ? T._vh() : {}, st = T.state;
    if (!q || !q.bk || st.qsSubmitted || st.qsBreak || st.qsDone) return null;
    /* an answer made on the picture: the board plays Content Canvas's own practice cue (behaviour:first-cue) */
    var onPic = BR && ((BR.form === 'own' && ownOnModel(BR.it)) || (BR.form === 'steps' && BR.a[BR.si] && BR.a[BR.si].answer === 'answer:on-model'));
    if (onPic) return null;
    if (v.open) return null;
    if (q.frac) return { kind: 'fraction', el: document.querySelector('.bk-frac input') };
    if (q.type === 'numeric') return { kind: 'number', el: document.querySelector('[data-kb-field="1"] input') };
    if (q.type === 'single' || q.type === 'multi' || q.type === 'explain') return { kind: 'choose', el: document.querySelector('.def-opt') };
    return null;
  }
  var cueOn = null;
  function cue(T) {
    if (!window.PBPlayer2 || !PBPlayer2.fingerCue) return;
    var c = cueTarget(T);
    if (!c || !c.el) { if (cueOn) { cueOn.stop(); cueOn = null; } return; }
    var seen = {}; try { seen = JSON.parse(localStorage.getItem('grBkCues') || '{}'); } catch (e) {}
    if (seen[c.kind]) return;
    if (cueOn && cueOn.kind === c.kind && cueOn.el === c.el) return;
    if (cueOn) cueOn.stop();
    var mine = cueOn = { kind: c.kind, el: c.el, stop: function () {} };
    setTimeout(function () {
      if (cueOn !== mine || !c.el.isConnected) return;
      var s = PBPlayer2.fingerCue(c.el);
      mine.stop = function () { try { s(); } catch (e) {} };
      var save = function () { seen[c.kind] = 1; try { localStorage.setItem('grBkCues', JSON.stringify(seen)); } catch (e) {} document.removeEventListener('pointerdown', save, true); document.removeEventListener('keydown', save, true); };
      document.addEventListener('pointerdown', save, true); document.addEventListener('keydown', save, true);
    }, 1400);
  }

  function boot() {
    var T = window.__TR;
    if (!T || !T.__bk || !ITEMS || !window.WXCCPic || !window.ContentCanvasBoard || !window.ContentCanvasRouter || !window.WXCC_DATA || !window.WidgetCC) return setTimeout(boot, 150);
    if (T.__bkBoard) return; T.__bkBoard = true;
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    window.GRBoard = { on: true };
    /* the pictures are the board's now: no copied drawings; a question answered on the picture is a tap question */
    (T._qsAll || []).forEach(function (q) {
      var it = itemOf(q); if (!it) return;
      q.svg = q.stepSvg = null;   /* option pictures stay: they are the books' own (respond.options svg_markup) */
      if (ownOnModel(it)) { q.type = 'bktap'; delete q.imgOpts; }
    });

    var q0 = function () { try { return T._qsQ(); } catch (e) { return null; } };
    var answered = T._qsAnswered.bind(T), right = T._qsRight.bind(T), submit = T._qsSubmit.bind(T);
    var V = function (q) { return q && (T._bkVs || {})[q.id]; };
    T._qsAnswered = function () { var q = q0(); if (q && q.type === 'bktap' && itemOf(q)) return !!V(q); return answered(); };
    T._qsRight = function () { var q = q0(); if (q && q.type === 'bktap' && itemOf(q)) return !!(V(q) && V(q).ok); return right(); };
    T._qsSubmit = function () {
      var q = q0(), slip = T._bkSlip, r = submit();
      if (q && q.type === 'bktap' && itemOf(q)) T._bkSlip = slip;   /* the board's own words for the miss stay on our hint line */
      if (q && itemOf(q) && q.type !== 'bktap' && T.state.qsSubmitted && T._qsRight()) handOwn();
      return r;
    };
    /* another try, another question: a fresh board */
    ['_qsRetry', '_qsGoNow'].forEach(function (n) { if (!T[n]) return; var f = T[n].bind(T); T[n] = function () {
      GEN++; T._bkSlip = null; T._bkTook = false;
      if (n === '_qsRetry') { var q = q0(); if (q && T._bkVs) delete T._bkVs[q.id]; }   /* another try starts clean; another question keeps its answer */
      return f.apply(null, arguments); }; });

    /* Step by step: a tap step is the board's; any other step's right answer plays the board's moves before we move on */
    var go = T._vhGo.bind(T); T.__bkGo = go;
    T.__bkReady = function (k) { return !!(BR && BR.form === 'steps' && BR.ready[k]); };   /* for checks: Next step is up */
    T._vhGo = function (v, H, ok) {
      var k = v.step || 0, S0 = H.steps[k];
      if (ok && BR && BR.xp && BR.si === k && BR.form === 'steps') try { BR.xp.stop(); } catch (e) {}   /* the books: a right answer stops the ways playing beside it (xp.stop) */
      if (BR && BR.form === 'steps' && BR.S[k] && v.mode === 'steps') {
        if (ok) {
          if (BR.fin[k]) return; BR.fin[k] = true;
          T._vhSet({ coach: (S0 && S0.ok) || 'That’s it.', tone: 'ok', locked: true });
          return stepRight(T, k);
        }
        BR.miss[k] = (BR.miss[k] || 0) + 1;
        if (BR.miss[k] === 1) tryStep(k);   /* the first miss shows the try */
      }
      return go(v, H, ok);
    };
    var check = T._vhCheck.bind(T);
    T._vhCheck = function () {
      var c = curStep(T);
      if (BR && BR.form === 'steps' && c.S && c.v.mode === 'steps' && BR.ready[c.v.step || 0]) return goNext(T, c.v.step || 0);
      if (BR && BR.form === 'steps' && c.S && c.v.mode === 'steps' && BR.S[c.v.step || 0] && BR.S[c.v.step || 0].told) {   /* pressed while it plays */
        var tk = c.v.step || 0; BR.goAfter = tk; try { BR.S[tk].hurry(); } catch (e) {} return;
      }
      if (BR && BR.form === 'steps' && c.S && !c.v.locked) {
        var k = c.v.step || 0, a = BR.a[k];
        if (a && a.answer === 'answer:on-model') {   /* the board judges taps; a count's Check is the board's own */
          var btn = BR.w && BR.w.querySelector('button:not([disabled])');
          if (btn) btn.click(); else T._vhSet({ coach: 'Tap on the picture.', tone: 'info' });
          return;
        }
        if (BR.S[k] && !BR.S[k].learner) return;   /* a told step moves on once the board has played it */
        if (BR.xs && BR.xs[k]) return T._vhSet({ coach: 'Tap the button beside the picture.', tone: 'info' });   /* an Explore step: its button is the answer */
      }
      return check();
    };

    var rv = T.renderVals.bind(T);
    T.renderVals = function () {
      try { before(); } catch (e) { PRE = null; }
      var q = q0(), it = itemOf(q), f = formOf(T);
      if (q && it) { if (f !== 'own' || ownPic(it)) q.fig = { bk: true }; else delete q.fig; }
      var o = rv();
      if (q && it && f === 'own' && q.type === 'bktap') {   /* answered on the picture, nothing beside it: the picture takes the middle */
        Object.assign(o, { qsGridCols: 'minmax(0,1fr) 0px', qsGridGap: '0px', qsFigOrd: '-1', qsFigMargin: 'auto', qsColShift: '0px' });
      }
      if (q && it && T._bkSlip && T._bkSlip.q === q.id && o.qsFbWhy) o.qsFbWhy = T._bkSlip.t;
      var vv = T._vh ? T._vh() : {}, kk = vv.step || 0, HH = T._vhH && T._vhH();
      /* a count tapped on the picture is checked by the board's own Check (the books' widget, kept off screen here): our
         Check step stands for it, and is live whenever that one is */
      var wb = BR && BR.form === 'steps' && BR.si === kk && BR.w && BR.w.querySelector('button:not([disabled])');
      if (q && it && wb && vv.mode === 'steps' && !vv.locked && !vv.review && o.vhAct && !BR.ready[kk]) {
        o.vhAct = Object.assign({}, o.vhAct, { pOn: true });
        if (o.vhWide) Object.assign(o, { qsMainSubOff: false, qsMainSubState: 'emphasis', qsMainSubSh: '' });
      }
      if (q && it && BR && BR.form === 'steps' && vv.mode === 'steps' && !vv.review && HH && o.vhAct && (BR.ready[kk] || (BR.S[kk] && BR.S[kk].told))) {
        var lastK = kk >= HH.steps.length - 1;
        var nextFn = function () { T._vhCheck(); }, nextL = lastK ? 'Finish' : 'Next step';
        o.vhAct = Object.assign({}, o.vhAct, { primary: nextFn, pLabel: nextL, pOn: true });
        if (o.vhWide) Object.assign(o, { qsSubmit: nextFn, qsSubmitLabel: nextL, qsMainSubOff: false, qsMainSubState: 'emphasis', qsMainSubSh: '' });   /* the bar's button, as renderVals sets it from vhAct */
      }
      if (q && it && BR && BR.form === 'steps' && vv.mode === 'steps' && !vv.review && o.vhAct && BR.xs && BR.xs[kk] && !BR.ready[kk]) {
        o.vhAct = Object.assign({}, o.vhAct, { pOn: false });
        if (o.vhWide) Object.assign(o, { qsMainSubOff: true, qsMainSubState: 'disabled', qsMainSubSh: 'none' });
      }
      var vq = q && (T._bkVs || {})[q.id];
      if (q && it && T.state.qsSubmitted && vq && !vq.ok && vq.m) o.qsWhy = vq.m;
      return o;
    };
    var did = T.componentDidUpdate ? T.componentDidUpdate.bind(T) : function () {};
    T.componentDidUpdate = function () { did.apply(null, arguments); try { sync(T); cue(T); } catch (e) { if (window.console) console.warn('books board', e); } };
    try { T.forceUpdate(); } catch (e) {}
  }

  /* The one change to the books' data. Eight questions (G4 793.4 to 794.1, 795.6, 795.7: the fraction charts and circles) colour
     a row or piece "gold", which the books' own Content Canvas refuses (canvas.js: "A row takes a hue of the kit: teal, pink,
     orange, grape or azure"); the books site then draws no board for them at all, in any form, and their tap steps have no
     answer. Here gold is the kit's orange, and those boards draw. */
  var HUE_KEY = /^(hue|hues|colour|colours|color|colors|tint|tints)$/;
  function kitHue(v) { return v === 'gold' ? 'orange' : v; }
  function kitHues(o) {
    if (Array.isArray(o)) return o.map(kitHues);
    if (!o || typeof o !== 'object') return o;
    var r = {}; Object.keys(o).forEach(function (k) { var v = o[k]; r[k] = HUE_KEY.test(k) ? (Array.isArray(v) ? v.map(kitHue) : kitHue(v)) : kitHues(v); });
    return r;
  }

  fetch('books-kit/books-items.json').then(function (r) { return r.json(); }).then(function (j) {
    Object.keys(j).forEach(function (id) { var it = j[id].item; if (it && it.cc && it.cc.built) it.cc.built = kitHues(it.cc.built); });
    ITEMS = j; boot(); })
    .catch(function (e) { if (window.console) console.warn('books items', e); });
})();
