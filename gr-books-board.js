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
    '#qsFigBox.bk-big{}' +
    '#qsFigBox.bk-wait > svg{visibility:hidden;}' +   /* a books question: the page\'s own stand-in drawing never shows; the board takes its place */
    '#qsFigBox > .bk-board.bk-settle{opacity:0;}#qsFigBox > .bk-board{transition:opacity .3s ease;}' +
    '#qsFigBox.bk-on{pointer-events:none;}#qsFigBox.bk-on > .bk-board{pointer-events:auto;}' +   /* the box is wider than what it keeps (see clipHost): only its board, cut to that, takes a tap */
    /* the books' stylesheet hovers a button by its variant: one without (ours carry only data-state=emphasis) gets the secondary's light tint,
       so our main buttons went lilac under white words. An emphasis button is the primary: hover 0.06 lighter, pressed 0.12 (content-canvas.css) */
    '.cc-theme .cc-button.cc-button.cc-button[data-state=emphasis]:not([data-variant]):not(.cc-choice):not(:disabled):not([aria-disabled=true]):hover{background:oklch(from var(--cc-base) calc(l + .06) c h);color:var(--cc-on-base);}' +
    '.cc-theme .cc-button.cc-button.cc-button[data-state=emphasis]:not([data-variant]):not(.cc-choice):not(:disabled):not([aria-disabled=true]):active{background:oklch(from var(--cc-base) calc(l + .12) c h);color:var(--cc-on-base);}' +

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
  /* the page asks whether a step shows the books' Explore buttons beside the picture (Mock C keeps a column for them) */
  window.GRBoard.dbg = function () { var P = BR && PLANS[BR.q]; var d = null; try { d = WXCCPic.drawn(BR.b.P.board); } catch (e) {} return { q: BR && BR.q, form: BR && BR.form, fr: P && P.fr, drawn: d }; };   /* for checks */
  window.GRBoard.hasXp = function (qid, k) { var it = ITEMS && ITEMS[qid] ? ITEMS[qid].item : null, s = it && (it.steps || [])[k]; return !!(s && s.explore); };
  function built(it) { return it && it.cc && it.cc.built; }
  function ownParts(it) { var b = built(it); return (b && b.boards && b.boards.own && b.boards.own.steps) || []; }
  function ownOnModel(it) { var s = ownParts(it)[0]; return !!(s && s.expect && s.expect.answer === 'answer:on-model'); }
  /* On your own shows a picture where the question needs one (own_picture.needs, the books' A2) or is answered on it */
  function ownPic(it) { return !!it && ((it.own_picture && it.own_picture.needs === true) || ownOnModel(it)); }
  function respond(it) { return [].concat(it.respond || []); }

  function formOf(T) {
    if (T._seeOn && T._seeOn()) return 'see';   /* See it done: our cards are the books' cards (item.see.cards) */
    var v = T._vh ? T._vh() : {};
    /* the panel is on screen only while it is open and wide, and for its own question (the page's test): closed back to On your own, or on
       another question, the picture is On your own's, at its size */
    if (!v.open || !v.wide || (v.qIdx != null && v.qIdx !== (T.state.qsIdx || 0))) return 'own';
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
    var fk = function (k) { return 'grBkFrame2|' + k + '|' + id + '|' + who;   /* 2: each form its own frame (23 Dec) */ };
    [['own', ['own']], ['steps', ['steps']], ['see', ['see']]].forEach(function (j) {   /* each form its own frame: See it done's labels beside the drawing made Step by step's frame twice its drawing's width (review, 23 Dec) */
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
      try { b.frame(P.fr[k] || null); } catch (e) {} try { b.show(); } catch (e) {}
      try { hug(window.__TR, true); } catch (e) {} mine.hugged = true; };
    if (P.fr[k] || P.done[k]) return show();
    b.stage.style.opacity = '0'; try { if (b.unseen) b.unseen(); } catch (e) {}
    Promise.race([P.wait[k], new Promise(function (r) { setTimeout(r, PLAN_MS); })]).then(show);
  }
  /* the books' glide (practice-bank-player2.js glidePic, glideRect; ContentCanvas.glideFrom): what glides is the whole stage, measured by
     the board's own model drawing, from where it stood to where it now is, whenever a form changes or our picture box moves */
  /* what is drawn, measured by its shapes alone: words beside it (a See it done card's labels, a count) are left out, or the same
     drawing measures bigger in one form than another and the glide starts at the wrong size */
  function drawnOf(svg) {
    try { var S = svg.getBoundingClientRect(), u = null;
      [].forEach.call(svg.querySelectorAll('path,circle,ellipse,rect,polygon,polyline,line,image'), function (e) {
        if (e.closest('text,defs,clipPath,mask,pattern,marker,symbol')) return;
        var r = e.getBoundingClientRect(); if (!(r.width > 0 || r.height > 0)) return;
        if (r.width >= S.width * 0.95 && r.height >= S.height * 0.95) return;   /* a backdrop the size of the whole board */
        var cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
        var clear = function (c, o) { return !c || c === 'none' || /rgba\([^)]*,\s*0\)$/.test(c) || c === 'transparent' || +o === 0; };
        if (e.tagName !== 'image' && clear(cs.fill, cs.fillOpacity) && (clear(cs.stroke, cs.strokeOpacity) || parseFloat(cs.strokeWidth) === 0)) return;   /* a hit area, not drawn */
        for (var p = e; p && p !== svg; p = p.parentElement) if (+getComputedStyle(p).opacity < 0.05) return;   /* a part not shown yet */
        if (!u) u = { l: r.left, t: r.top, r: r.right, b: r.bottom };
        else { u.l = Math.min(u.l, r.left); u.t = Math.min(u.t, r.top); u.r = Math.max(u.r, r.right); u.b = Math.max(u.b, r.bottom); } });
      if (u && u.r - u.l > 0) return { left: u.l, top: u.t, width: u.r - u.l, height: u.b - u.t }; } catch (e) {}
    try { var b = svg.getBBox(), m = svg.getScreenCTM(); if (!m || !(b.width > 0)) throw 0;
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
    var r = rectOf(st), h = BR.host.getBoundingClientRect(), sr = st.getBoundingClientRect(); if (r && r.width > 0) PRE = { q: BR.q, key: BR.key, fk: BR.form, s: { left: sr.left, top: sr.top, width: sr.width, height: sr.height }, r: { left: r.left, top: r.top, width: r.width, height: r.height }, h: { left: h.left, top: h.top, width: h.width, height: h.height } };
  }
  function glideIn(pre) {
    var C = window.ContentCanvas; if (!pre || !BR || BR.q !== pre.q || !C || !C.glideFrom) { if (BR && BR.host && BR.host.style.opacity === '0' && !BR.gliding) BR.host.style.opacity = ''; return; }
    var mine = BR, st = BR.b.stage, card = document.getElementById('qsFigCard'), box = document.getElementById('qsFigBox');
    if (pre.key === BR.key) {   /* the same board: it glides only when our box takes a new size (its moves are our page's own, already smooth) */
      var bs = box.offsetWidth + 'x' + box.offsetHeight; if (bs === BR.bs) return; BR.bs = bs;
      return glideNow(st, pre.r, [box, card, mine.host]);
    }
    var host = mine.host; host.style.opacity = '0';   /* a new board is never seen at rest before it glides */
    mine.gliding = (mine.gliding || 0) + 1; clipHost();
    /* it takes over from the old picture at full strength, in one frame (30 Dec: its opacity transition faded it up from nothing, so the
       circle dipped as the old copy went) */
    var unhide = function () { if (host) { host.style.transition = 'none'; host.style.opacity = ''; void host.offsetWidth; requestAnimationFrame(function () { host.style.transition = ''; }); } if (mine.ghost) { mine.ghost.remove(); mine.ghost = null; } };
    var unglide = function () { unhide(); if (mine.gliding) { mine.gliding--; if (BR === mine) clipHost(); } };
    /* Step by step and See it done share one frame (the books' ccFr): the board glides as a whole, from the old one's place to its own.
       Between forms framed apart, what is drawn glides (the books' glideRect) */
    var whole = pre.fk === mine.form;
    var ready = function () { return BR === mine && mine.b.seen && mine.hugged && st.isConnected && getComputedStyle(st).opacity !== '0' && (function () { var s = figOf(st); return !!(s && s.getBoundingClientRect().width); })(); };
    var glide = function () {
      C.glideFrom(whole ? pre.s : pre.r, function () {   /* asked each frame: a new board glides once it is seen (its frame is ready) */
        if (BR !== mine) { unhide(); return null; }
        if (!ready()) return null;
        unhide(); return { el: st, box: whole ? st.getBoundingClientRect() : rectOf(st), unclip: [box, card, host].filter(Boolean) };
      }).then(unglide, unglide);
    };
    if (whole) return glide();
    /* Between forms, only a picture both forms share glides (layout rules, "No shared picture", Hithesh 28 Dec): when the new form draws
       something else (G4 Q2: a row of five shapes in On your own, a leaf in Step by step), moving one into the other has nothing to follow.
       The old picture fades where it stood and the new one fades in at its own place: nothing moves. */
    var t0 = performance.now();
    var wait = function () {
      if (BR !== mine) { unhide(); return unglide(); }
      if (!ready()) { if (performance.now() - t0 < 4000) return requestAnimationFrame(wait); log('unready', mine.key); return unglide(); }
      var rr = rectOf(st), why = (pre.r.width / pre.r.height).toFixed(2) + '>' + (rr.width / (rr.height || 1)).toFixed(2);
      if (same(pre, st)) { log('glide', mine.key + ' ' + why); return glide(); }
      log('dissolve', mine.key + ' ' + why); dissolve(mine, host);
      setTimeout(function () { if (mine.gliding) { mine.gliding--; if (BR === mine) clipHost(); } }, 520);
    };
    requestAnimationFrame(wait);
  }
  /* the same picture in both forms: a drawing of about the same shape (its width to height within a third). How many figures a board
     draws is no guide: the paratha's own board draws its dots as figures of their own */
  function same(pre, st) {
    var r = rectOf(st); if (!r || !r.width || !r.height || !pre.r.width || !pre.r.height) return true;
    var q = (r.width / r.height) / (pre.r.width / pre.r.height); return q < 1.33 && q > 0.75;
  }
  /* the dissolve: the old picture fades out where it stood (260 ms), the new one fades in where it stays (360 ms, from 120 ms) */
  function dissolve(mine, host) {
    var g = mine.ghost; mine.ghost = null;
    if (g) { try { g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).finished.then(function () { g.remove(); }, function () { g.remove(); }); } catch (e) { g.remove(); } }
    host.style.opacity = '';
    try { host.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 120, duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); } catch (e) {}
  }

  /* the same move as ContentCanvas.glideFrom, made at once (no frame at rest between): a glide still running is taken over from where it is */
  function glideNow(el, from, unclip, own) {
    /* own (the refit): the board says it is still while it plays its answer, but the fit is our page's move: only the child's own
       reduced-motion setting stops it */
    var C = window.ContentCanvas, K = C && C._kit, red = own ? !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) : (C && C.reduced && C.reduced());
    if (!K || red || !from || !from.width || !el.animate) return;
    if (el.getAnimations) el.getAnimations().forEach(function (a) { try { if (/transform/.test(JSON.stringify(a.effect.getKeyframes()))) a.cancel(); } catch (e) {} });
    var bx = rectOf(el); if (!bx || !bx.width) return;
    var E = el.getBoundingClientRect(), ks = el.offsetWidth ? E.width / el.offsetWidth : 1, k = from.width / bx.width,
      dx = (from.left + from.width / 2 - E.left - k * (bx.left + bx.width / 2 - E.left)) / ks, dy = (from.top + from.height / 2 - E.top - k * (bx.top + bx.height / 2 - E.top)) / ks;
    if (Math.abs(dx) < 2 && Math.abs(dy) < 2 && Math.abs(k - 1) < 0.01) return;
    var open = [el].concat((unclip || []).filter(Boolean)); open.forEach(function (e) { e.style.overflow = 'visible'; }); el.style.transformOrigin = '0 0';
    if (BR) { BR.gliding = (BR.gliding || 0) + 1; clipHost(); }
    var a = el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + k + ')' }, { transform: 'none' }], { duration: K.token(el, '--cc-morph'), easing: K.ease(el, '--cc-ease-move') });
    var mineG = BR, end = function () { if (mineG && mineG.gliding) mineG.gliding--; if (BR === mineG) clipHost();
      if (el.getAnimations && el.getAnimations().some(function (b) { return b !== a && b.playState === 'running'; })) return; open.forEach(function (e) { e.style.overflow = ''; }); el.style.transformOrigin = ''; };
    a.finished.then(end, end);
  }

  /* 30 Dec: inside one step (or one See it done card) the board fits itself again when what it draws grows (the paratha's 1/2 put under
     it): it shrank or moved in one frame. Such a fit now glides from where the picture was (the board's own glide). A change of step,
     card or form is left to the moves made for those; a card that moved (Finish) is the page's guard's */
  function refit(mine) {
    var prev = null, pc = null, pk = null, since = 0;   /* since: when this step (or card) began; its own first fits belong to its change */
    var keyOf = function () { var T = window.__TR, v = T && T._vh ? T._vh() : {}, sv = (T && T.state && T.state.see) || {}; return [v.mode, v.step, !!v.start0, sv.on ? 1 : 0, sv.intro ? -1 : (sv.i || 0)].join('|'); };
    var check = function () {
      if (BR !== mine || !mine.host.isConnected || mine.form === 'own') return;
      var st = mine.b && mine.b.stage; if (!st || !st.isConnected) return;
      var anim = st.getAnimations && st.getAnimations().some(function (a) { return a.playState === 'running'; });
      /* a move of the box or the card around it (the page's guard, a step's glide) is someone else's: nothing is measured meanwhile */
      if (!anim) for (var e = mine.host; e && e.id !== 'qsDesign'; e = e.parentElement) { if (e.getAnimations && e.getAnimations().some(function (a) { return a.playState === 'running'; })) { anim = true; break; } }
      if (anim) { prev = null; }
      var card = document.getElementById('qsFigCard'), box = document.getElementById('qsFigBox'), c = card && card.getBoundingClientRect(), r = rectOf(st), k = keyOf();
      if (k !== pk) since = performance.now();
      if (anim || mine.gliding || !r || !r.width) { pc = c; pk = k; return; }
      if (prev && pc && c && k === pk && mine.b.seen && performance.now() - since > 700) {
        var still = Math.abs(c.left - pc.left) < 2 && Math.abs(c.top - pc.top) < 2;
        var moved = Math.abs(r.left - prev.left) > 1.5 || Math.abs(r.top - prev.top) > 1.5 || Math.abs(r.width - prev.width) > 1.5 || Math.abs(r.height - prev.height) > 1.5;
        if (still && moved) { var from = prev; prev = null; pc = c; pk = k; log('refit', mine.key); glideNow(st, from, [box, card, mine.host], true); return; }
      }
      prev = { left: r.left, top: r.top, width: r.width, height: r.height }; pc = c; pk = k;
    };
    var tick = function () { if (BR !== mine) return; try { check(); } catch (e) {} requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    /* a fit is met before it is painted: the drawing's own size changes are seen after layout */
    if (window.ResizeObserver) { var ro = new ResizeObserver(function () { try { check(); } catch (e) {} }), mo = null;
      var watch = function () { if (BR !== mine) { ro.disconnect(); if (mo) mo.disconnect(); return; } [].forEach.call(mine.host.querySelectorAll('svg.cc-figure'), function (s) { ro.observe(s); }); ro.observe(mine.host); };
      watch(); if (window.MutationObserver) { mo = new MutationObserver(watch); mo.observe(mine.host, { childList: true, subtree: true }); } }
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
    clearInterval(BR.hugT);
    xpDrop(BR);
    BR = null;
  }

  /* the board of the form shown, drawn afresh in our picture box as the question or the form changes (ccTo) */
  function sync(T) {
    var q = T._qsQ && T._qsQ(), box = document.getElementById('qsFigBox');
    if (!q || !q.bk || !box || !ITEMS || !window.WXCCPic) { drop(); if (box) box.classList.remove('bk-big', 'bk-on');
      if (box && q && q.bk && (!ITEMS || !window.WXCCPic) && !box._bkWaited) { box.classList.add('bk-wait'); box._bkWaited = true; setTimeout(function () { box.classList.remove('bk-wait'); }, 3000); }
      return; }
    var it = itemOf(q), f = formOf(T);
    if (!it || !built(it) || (f === 'own' && !ownPic(it))) { drop(); bare(false); box.classList.remove('bk-big', 'bk-on');
      /* the books are still loading: hold the space empty (up to 3 s, then the stand-in shows, so a question is never left without one) */
      if (it && !built(it) && !box.classList.contains('bk-wait') && !box._bkWaited) { box.classList.add('bk-wait'); box._bkWaited = true; setTimeout(function () { box.classList.remove('bk-wait'); }, 3000); }
      return; }
    box.classList.remove('bk-wait');
    var key = q.id + '|' + f + '|' + GEN + (f === 'see' ? '|' + ((T.state.see || {}).n || 0) : '');   /* a replay starts a fresh board */
    var big = f === 'own' && q.type === 'bktap';
    box.classList.toggle('bk-big', big); box.classList.add('bk-on');
    var bd = built(it).boards[f], ar = bd ? WXCCPic.aspect(bd) : 16 / 9;
    var P = plan(q.id, it);
    box.style.setProperty('--bk-ar', String(ar));
    /* one picture area per form, the same for every question: the board sits in it at its own shape, as big as fits */
    box.style.setProperty('--bk-w', (big ? 960 : f === 'own' ? (STEPW || 720) : f === 'steps' ? stepW(ar) : (STEPW || stepW(ar))) + 'px');
    sizeBox(box, P, f, q, it);
    fitSlot(T);
    var pre = PRE; PRE = null;
    if (BR && BR.key === key && BR.host.isConnected && box.contains(BR.host)) { var o0 = box.querySelector(':scope > svg'); if (o0) o0.style.display = 'none'; bare(true); glideIn(pre); follow(T); return; }
    /* the old picture stays on screen, still, until the new one starts its glide: no frame without a picture between forms */
    var ghost = null;
    if (pre && BR && BR.q === q.id && BR.host && BR.host.isConnected) { ghost = BR.host.cloneNode(true); ghost.classList.add('bk-ghost'); ghost.setAttribute('aria-hidden', 'true'); }
    drop();
    var host = document.createElement('div'); host.className = 'bk-board' + (pre || ghost ? '' : ' bk-settle'); followTheme(host);
    /* 30 Dec: a board that will glide in starts unseen. It was hidden only after it was added, so its opacity transition showed it, small at
       its new place, for a frame beside the old one (the paratha's circle flashed small going into Step by step) */
    if (ghost) host.style.opacity = '0';   /* only a board of the same question glides in (it has a ghost); a new question's board shows as before */
    box.appendChild(host);
    if (!pre && !ghost) setTimeout(function () { host.classList.remove('bk-settle'); }, 450);   /* the first sight measures and sizes it (hug, quiet): it shows once it has its size */
    if (ghost) {   /* pinned where the old one stood on screen, whatever our box and card do meanwhile (they take their new places at once) */
      var B = box.getBoundingClientRect(), ks = box.offsetWidth ? B.width / box.offsetWidth : 1;
      ghost.style.cssText += ';position:fixed;inset:auto;margin:0;left:' + pre.h.left + 'px;top:' + pre.h.top + 'px;width:' + pre.h.width / ks + 'px;height:' + pre.h.height / ks + 'px;transform-origin:0 0;transform:scale(' + ks + ');z-index:5;';
      document.body.appendChild(ghost); setTimeout(function () { ghost.remove(); }, 1500); }
    var own = box.querySelector(':scope > svg'); if (own) own.style.display = 'none';
    bare(true);
    var fk = f;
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
    [900, 2000, 4000].forEach(function (ms) { setTimeout(function () { if (BR && BR.key === key) try { checkBare(T); } catch (e) {} }, ms); });
    BR.hugT = setInterval(function () { try { hug(T); } catch (e) {} }, 350);
    refit(BR);
  }
  /* our panel's picture slot is as big as the picture card (the page sizes it from the card as it was, and corrects it a beat later):
     the card takes a new size with the form here, so the slot takes it in the same frame, or the panel and the card jump */
  function fitSlot(T) {
    var c = document.getElementById('qsFigCard'), sl = document.getElementById('vhFigSlot'); if (!c || !sl) return;
    var w = c.offsetWidth, h = c.offsetHeight;   /* the page's own units (its scale left out), as it measures the card */
    if (w > 150 && h > 100 && (Math.abs(w - (parseFloat(sl.style.width) || 0)) > 0.5 || Math.abs(h - (parseFloat(sl.style.height) || 0)) > 0.5)) {
      sl.style.width = w + 'px'; sl.style.height = h + 'px'; T._figSize = { w: Math.round(w), h: Math.round(h) }; }
  }
  /* Mock C: in Step by step the picture sits under the step's card, beside the answers (58% of the room) or alone and bigger (84%),
     and never taller than the room left under the card. The card around the board adds 40 each way. */
  /* Step by step and See it done: one area for every step, the size it has beside the answers (the answers keep 480 px, a long choice
     on one line), under a card of the tallest size; a step without answers shows the picture at the same size, centred */
  function stepW(ar) {
    var bx = document.getElementById('vhBox'); if (!bx || !bx.offsetWidth) return STEPW || 720;
    var col = bx.offsetWidth * 0.8 - 32, h = bx.offsetHeight - 32 - 92 - 16;   /* SBS.2: the work area under the 92 tall card, 40 / 60 */
    var aw = Math.round((col - 16) * 0.4), ah = h;
    return (STEPW = Math.max(240, Math.round(Math.min(aw, ah * ar))));
  }
  /* the picture's room, in every form (review of 23 Dec: "a lot of wasted space"; the survey of all questions found the drawing filling 9-52%
     of a fixed 720 x 405 box in Step by step and See it done, 15-65% in On your own, and the answers 77-366 px from it). The rules:
     - the box takes the drawing's own shape (the kit's planned frame for the form), never a fixed 16:9 slot;
     - the drawing is as big as the room: as tall as the room under the question (On your own) or under the step's card (Step by step,
       See it done), as wide as the room left beside the answers (480, 64 apart), up to a cap;
     - the kit's frame keeps a tenth of the drawing round it (KIT.57); that margin is empty, so the box gives it back (a negative margin):
       the 64 between picture and answers is measured from the drawing, not from empty frame.
     Step by step's size holds for every step of the question (a step without answers shows the picture at the same size, centred), and
     See it done keeps it. The frame is planned once and kept, so the box is set before the board draws. */
  var CAP = { own: [880, 520], steps: [880, 560] }, SZ = {};
  /* the frame's empty margin on each side: the kit pads the drawing (every step's, together) by a tenth of its longer side, so a padded side
     is empty by exactly that, whatever step is shown; a side where the frame meets the board's edge, or an outline drawn as it is (a ring),
     is not padded. Which sides are not is seen once the board draws (bare: the drawing reaches that edge) and kept */
  var BARE = {}, CBT = 0;
  try { BARE = JSON.parse(localStorage.getItem('grBkBare') || '{}'); } catch (e) { BARE = {}; }
  function frPad(fr, key, ink) {
    /* the kit pads the drawing (every step's, played to its end) by a tenth of its longer side: what is drawn now is part of it, so a
       tenth of it is a margin the frame surely has. A frame much wider than its drawing (a label or a ring at one side) has less than a
       twelfth of the frame at the other sides (On your own's paratha: 37 of an assumed 65, cut off at the foot). Before anything is
       drawn nothing is assumed */
    var m = ink && ink[2] > 0 && ink[3] > 0 ? Math.min(Math.max(fr[2], fr[3]) / 12, 0.095 * Math.max(ink[2], ink[3])) : 0, e = 0.6, b = BARE[key] || '';
    return { l: fr[0] <= e || b.indexOf('l') >= 0 ? 0 : m, t: fr[1] <= e || b.indexOf('t') >= 0 ? 0 : m,
      r: fr[0] + fr[2] >= 924 - e || b.indexOf('r') >= 0 ? 0 : m, b: fr[1] + fr[3] >= 519.75 - e || b.indexOf('b') >= 0 ? 0 : m };
  }
  /* the board as drawn, in its own units: a side that reaches within half a margin of the frame's edge is not padded */
  function checkBare(T) {
    if (!BR || !BR.b || !BR.b.P || !BR.b.P.board || !window.WXCCPic || !WXCCPic.drawn) return;
    var fk = BR.form, P = PLANS[BR.q], fr = P && P.fr[fk]; if (!fr) return;
    var d = null; try { d = WXCCPic.drawn(BR.b.P.board); } catch (e) { d = null; } if (!d || !(d[2] > 0)) return;
    var key = BR.q + '|' + fk, m = Math.max(fr[2], fr[3]) / 12, was = BARE[key] || '', now = was;
    if (d[0] - fr[0] < m / 2 && now.indexOf('l') < 0) now += 'l';
    if (d[1] - fr[1] < m / 2 && now.indexOf('t') < 0) now += 't';
    if (fr[0] + fr[2] - (d[0] + d[2]) < m / 2 && now.indexOf('r') < 0) now += 'r';
    if (fr[1] + fr[3] - (d[1] + d[3]) < m / 2 && now.indexOf('b') < 0) now += 'b';
    if (now === was) return;
    BARE[key] = now; try { localStorage.setItem('grBkBare', JSON.stringify(BARE)); } catch (e) {}
    log('bare', key, now);
    delete SZ[key]; var q = T._qsQ && T._qsQ(), box = document.getElementById('qsFigBox');
    if (q && box && q.id === BR.q) { sizeBox(box, P, BR.form, q, BR.it); fitSlot(T); }
  }
  function room(f, ans) {
    if (f === 'own') {
      var qb = document.getElementById('qsBody'); if (!qb || !qb.clientHeight) return null;
      /* layout rules (OYO.1, OYO.2): row 2 less its 16 px padding; beside an answer the picture takes the left 40% (480 of 1280), alone it takes
         the whole row (the figure scaled up to fit, strokes and dots unchanged) */
      var cs = getComputedStyle(qb), W = qb.clientWidth, w = ans ? Math.round(W * 0.4) - 32 : W - 32, h = qb.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
      return [w, h];
    }
    if (f === 'see' && window.__TR && window.__TR._seePic) return [window.__TR._seePic().W, 542];   /* 31 Dec: the picture's column is the right 60% between the arrows, the full height of row 2 */
    if (f === 'see') return [544 - 32, 478 - 32];   /* SID.1: the picture's half of the card, 544 x 478, less 16 round it */
    var bx = document.getElementById('vhBox'); if (!bx || !bx.offsetHeight) return null;
    /* layout rules (SBS.2): the step list takes 20%, the step column 80% with 16 px padding; under the 92 tall card and a 16 px gap the work area
       splits 40 / 60, 16 apart: the picture takes the 40 */
    var col = bx.offsetWidth * 0.8 - 32; return [Math.round((col - 16) * 0.4), bx.offsetHeight - 32 - 92 - 16];
  }
  /* "Grow when it's needed" (review, 23 Dec): the kit's frame holds every step played to its end, the drawings a right answer adds
     (a fold, "1/2" beside a part, a count badge) included, so a round drawing sat in a frame twice its width and the answers stood
     150-250 px off. The scale stays the frame's (whatever is added later fits, and nothing is ever scaled down), but the box's sides
     hug what is drawn now (WXCCPic.drawn, labels included): the answers stand 64 from the drawing. When a step draws more, the sides
     give it room and the drawing and the answers glide there. They never close in again within the form (nothing jumps back and forth).
     What a question's form has drawn is kept, so a form seen again opens at its known size */
  var LASTS = {}, HUG = {};
  try { HUG = JSON.parse(localStorage.getItem('grBkHug4') || '{}'); } catch (e) { HUG = {}; }
  function hugM(S, fr, u) {
    var pad = S.pad || 10, l = Math.max(0, (u[0] - pad) - fr[0]), r = Math.max(0, fr[0] + fr[2] - (u[0] + u[2] + pad)), b = Math.max(0, fr[1] + fr[3] - (u[1] + u[3] + pad)),
      t = S.s > 1.05 * (S.s0 || S.s) ? Math.max(0, (u[1] - 24 / S.s) - fr[1]) : 0;   /* a picture drawn larger than its frame allows keeps 24 px above its top word (under the step's card), not the frame's empty top */
    return (-Math.floor(t * S.s)) + 'px ' + (-Math.floor(r * S.s)) + 'px ' + (-Math.floor(b * S.s)) + 'px ' + (-Math.floor(l * S.s)) + 'px';
  }
  /* what is drawn, in board units: the kit's measure (shapes and ring) and every word shown on the board (a dot's letter, "1/2", a count),
     which the kit's measure leaves out (the paratha's D, under its dot, was cut off) */
  function inkNow(fr) {
    var d = null; try { d = WXCCPic.drawn(BR.b.P.board); } catch (e) { d = null; } if (!d || !(d[2] > 0)) return null;
    var box = document.getElementById('qsFigBox'), B = box && box.getBoundingClientRect(); if (!B || !(B.width > 0)) return d;
    var kx = fr[2] / B.width, ky = fr[3] / B.height, u = [d[0], d[1], d[0] + d[2], d[1] + d[3]];
    [].forEach.call(BR.host.querySelectorAll('text, *'), function (e) {
      if (e.tagName !== 'text' && (e.children.length || !(e.textContent || '').trim() || e.closest('svg'))) return;
      if (e.closest('defs,clipPath,mask,pattern,marker,symbol,.bk-xp')) return;
      var r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return;
      for (var p = e; p && p !== BR.host; p = p.parentElement) { var cs = getComputedStyle(p); if (+cs.opacity < 0.05 || cs.visibility === 'hidden' || cs.display === 'none') return; }
      var x0 = fr[0] + (r.left - B.left) * kx, y0 = fr[1] + (r.top - B.top) * ky, x1 = fr[0] + (r.right - B.left) * kx, y1 = fr[1] + (r.bottom - B.top) * ky;
      if (x1 < fr[0] - 40 || y1 < fr[1] - 40 || x0 > fr[0] + fr[2] + 40 || y0 > fr[1] + fr[3] + 40) return;   /* a word parked off the board */
      u[0] = Math.min(u[0], x0); u[1] = Math.min(u[1], y0); u[2] = Math.max(u[2], x1); u[3] = Math.max(u[3], y1); });
    return [u[0], u[1], u[2] - u[0], u[3] - u[1]];
  }
  /* the board's empty frame, given back as negative margins, lies over the answers beside it; the kit takes taps on one layer the
     size of the whole board, so the board is cut to what the box keeps (23 Dec: the choices beside the paratha could not be tapped).
     A glide lifts the cut while it runs (the drawing comes from elsewhere) */
  function clipHost() {
    var box = document.getElementById('qsFigBox'), h = BR && BR.host; if (!box || !h || !h.isConnected) return;
    if (BR.gliding) { h.style.clipPath = 'none'; return; }
    var cs = box.style, px = function (v) { return Math.max(0, -(parseFloat(v) || 0)); };
    /* Step by step and See it done: the words a step adds (a part's "1/2" under the picture, a tick by a dot) show whole: the cut stands up
       to 80 px out from the box; the answers are further away than that, so they are still tapped, not the board */
    var o = BR.form === 'own' ? 0 : 80, cut = function (v) { return Math.max(0, px(v) - o); };
    h.style.clipPath = 'inset(0px ' + cut(cs.marginRight) + 'px ' + cut(cs.marginBottom) + 'px ' + cut(cs.marginLeft) + 'px)';
  }
  function hug(T, quiet) {
    if (!BR || !BR.b || !BR.b.seen || !BR.b.P || !BR.b.P.board || !window.WXCCPic || !WXCCPic.drawn) return;
    var fk = BR.form, P = PLANS[BR.q], fr = P && P.fr[fk], key = BR.q + '|' + fk, S = LASTS[key]; if (!fr || !S || !S.s) return;
    var d = inkNow(fr); if (!d) return;
    if (seeFit(BR.q, fk)) { BR.ink = d; return; }   /* its size is already set for all it draws */
    if (!quiet && fk !== 'own' && HUG[key]) return;   /* layout rules (T.3): the picture holds still from step to step */
    /* On your own opens on the same picture each time: its first sight adds to what was kept (the paratha's letters come after its ring) */
    var o = BR.ink || (quiet && fk !== 'own' ? null : HUG[key]), known = !!HUG[key], u = o ? [Math.min(o[0], d[0]), Math.min(o[1], d[1]), 0, 0] : [d[0], d[1], 0, 0];
    u[2] = (o ? Math.max(o[0] + o[2], d[0] + d[2]) : d[0] + d[2]) - u[0]; u[3] = (o ? Math.max(o[1] + o[3], d[1] + d[3]) : d[1] + d[3]) - u[1];
    var same = function (a, c) { return a && c && [0, 1, 2, 3].every(function (i) { return Math.abs(a[i] - c[i]) < 2; }); };
    if (o && u[0] > o[0] - 1 && u[1] > o[1] - 1 && u[0] + u[2] < o[0] + o[2] + 1 && u[1] + u[3] < o[1] + o[3] + 1) { BR.ink = o; BR.cand = null; return; }
    /* a growth is taken once two looks agree: a fold or a glide caught halfway never widens the box */
    if (!quiet && !same(BR.cand, u)) { BR.cand = u; return; }
    /* only what the form opens with is kept: a visit starts small again, and grows as its steps draw (a kept growth made q30's first
       step open with the room its last step's labels took) */
    BR.cand = null; BR.ink = u;
    /* On your own draws the same picture every time it opens: a growth seen after first sight (the paratha's letters A to F fade in after its
       ring, so first sight kept the ring alone and every visit then slid the picture 30 px as the letters came) is kept too, so the next
       visit opens at the right size and place, with nothing to move (review, 28 Dec) */
    if (quiet || fk === 'own') { HUG[key] = u; try { localStorage.setItem('grBkHug4', JSON.stringify(HUG)); } catch (e) {} }
    var box = document.getElementById('qsFigBox'); if (!box) return;
    if (quiet && !known) {   /* first sight of this drawing, before anyone sees it: its size comes from what is drawn */
      var q = T && T._qsQ && T._qsQ(); delete SZ[key];
      if (q && q.id === BR.q) { sizeBox(box, P, fk, q, BR.it); fitSlot(T); try { T.forceUpdate(); } catch (e) {} }
      return; }
    var m = hugM(S, fr, u); if (box.style.margin === m) return;
    log('hug', key, m);
    var st = BR.b.stage, card = document.getElementById('qsFigCard'), from = !quiet && st && st.getBoundingClientRect().width ? rectOf(st) : null;
    var side = quiet ? [] : [].slice.call(document.querySelectorAll('.gr-in2, #qsBody > div:first-child')).filter(function (e) { return e.offsetWidth; }),
      was = side.map(function (e) { return e.getBoundingClientRect(); });
    box.style.margin = m; clipHost(); fitSlot(T); try { T.forceUpdate(); } catch (e) {}
    if (quiet) return;
    var mine = BR;
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      if (BR !== mine) return;
      glideNow(st, from, [box, card, mine.host]);
      var C = window.ContentCanvas, K = C && C._kit, ms = K ? K.token(st, '--cc-morph') : 450, ease = K ? K.ease(st, '--cc-ease-move') : 'cubic-bezier(.45,0,.25,1)';
      if (C && C.reduced && C.reduced()) return;
      side.forEach(function (e, i) { var r = e.getBoundingClientRect(), dx = was[i].left - r.left, dy = was[i].top - r.top, ks = e.offsetWidth ? r.width / e.offsetWidth : 1;
        if (Math.abs(dx) < 2 && Math.abs(dy) < 2) return;
        try { e.animate([{ transform: 'translate(' + dx / ks + 'px,' + dy / ks + 'px)' }, { transform: 'none' }], { duration: ms, easing: ease }); } catch (x) {} });
    }); });
  }
  /* See it done (31 Dec): all a question's picture draws from its first card to its last (words too), in the board's own units, measured
     with GRBoard.ink(). The picture is sized once so that all of it fits its column (the 60% between the arrows) and never grows into
     the next arrow. A question not listed here is sized from what it draws first, as before */
  var SEEFIT = {
    'NEW-G4-789.3-Z02-2': [268.5, 29.6, 368, 447.7], 'BOOK-Q-43974-p79s1-1': [84, 28, 740.7, 412.7],
    'NEW-G4-795.6-R10': [253.8, 23.3, 416.4, 411.8], 'NEW-G4-795.5-R1': [175.8, 100.3, 572.4, 333.7],
    'NEW-G4-793.4-Z17-9': [361.7, 30.5, 200.6, 501.8], 'NEW-G4-793.8-Z41-3': [94, 75.5, 704.3, 456.8],
    'NEW-G4-797.3-R5': [207.2, 39.8, 506.3, 393.4], 'CBSE-Q-1203478': [378.1, 28.9, 156.2, 472.4] };
  function seeFit(id, f) { return f === 'see' && window.__TR && window.__TR._seePic ? SEEFIT[id] : null; }
  window.GRBoard.ink = function () { var fr = BR && PLANS[BR.q] && PLANS[BR.q].fr[BR.form]; return fr ? { ink: inkNow(fr), fr: fr } : null; };
  function sizeBox(box, P, f, q, it) {
    var fk = f, key = q.id + '|' + fk;
    var ans = f === 'own' ? !(q.type === 'bktap' || ownOnModel(it)) : true;
    var set = function () {
      var fr = P.fr[fk]; if (!fr || !(fr[2] > 0 && fr[3] > 0)) return false;
      var ft = seeFit(q.id, f);
      if (ft) { var Rf = room('see'), sf = Math.min((Rf[0] - 16) / ft[2], (Rf[1] - 16) / ft[3]);
        LASTS[key] = { pad: 0, W: Math.round(fr[2] * sf), H: Math.round(fr[3] * sf), s: sf, s0: sf, m: '' };
        box.style.setProperty('--bk-w', LASTS[key].W + 'px'); box.style.setProperty('--bk-ar', String(LASTS[key].W / LASTS[key].H));
        box.style.margin = [ft[1] - fr[1], fr[0] + fr[2] - ft[0] - ft[2], fr[1] + fr[3] - ft[1] - ft[3], ft[0] - fr[0]].map(function (v) { return -Math.round(v * sf) + 'px'; }).join(' ');
        clipHost(); return true; }
      var S = (f !== 'own' && SZ[key]) || null;
      if (!S) { var R = room(f, ans); if (!R) return false;
        var ink = (BR && BR.q === q.id && BR.form === f && BR.ink) || HUG[key], p = frPad(fr, key, ink), iw = fr[2] - p.l - p.r, ih = fr[3] - p.b, s = Math.min(R[0] / iw, R[1] / ih);
        /* Step by step and See it done (review, 25 Dec: the paratha drawn a third of the room): the kit's frame holds everything every step
           may ever draw, words parked off the board included, so the ring took a third of it. The scale comes from what is drawn when the
           form opens, with an eighth of its longer side round it for what the steps add; the box then grows its sides as they draw more */
        /* See it done (SID.1): the picture has a fixed half of the card; its later cards grow inside it, so it keeps a quarter round what card 1 draws */
        /* On your own (OYO.2): the box is cut to what is drawn, 10 round it (hugM): what is drawn, so cut, never stands wider or taller than its column */
        if (f === 'own' && ink && ink[2] > 0 && ink[3] > 0) s = Math.min(s, R[0] / Math.min(fr[2], ink[2] + 20), R[1] / Math.min(fr[3], ink[3] + 20));
        if (f !== 'own' && ink && ink[2] > 0 && ink[3] > 0) { var mg = Math.max(ink[2], ink[3]) / 6; s = Math.max(s, Math.min(R[0] / (ink[2] + 2 * mg), R[1] / (ink[3] + 2 * mg))); }
        /* the top keeps the frame's margin: a label at the top (A) never slides under the question or the step's card */
        S = { pad: (f !== 'own' && ink && ink[2] > 0) ? Math.max(ink[2], ink[3]) / 6 : 10, W: Math.round(fr[2] * s), H: Math.round(fr[3] * s), s: s, s0: Math.min(R[0] / iw, R[1] / ih), mb: -Math.floor(p.b * s) + 'px', m: [0, p.r * s, p.b * s, p.l * s].map(function (v) { return -Math.floor(v) + 'px'; }).join(' ') };
        if (fk !== 'own') SZ[key] = S; }
      LASTS[key] = S;
      var u = BR && BR.q === q.id && BR.form === f && BR.ink;
      box.style.setProperty('--bk-w', S.W + 'px'); box.style.setProperty('--bk-ar', String(S.W / S.H)); box.style.margin = u ? hugM(S, fr, u) : (HUG[key] ? hugM(S, fr, HUG[key]) : S.m); clipHost();
      if (fk === 'steps') STEPW = S.W;
      return true; };
    box.style.margin = ''; box.classList.toggle('bk-see', f === 'see' && !!(window.__TR && window.__TR._seePic)); box.classList.toggle('bk-steps', f === 'steps');   /* the page's own rules for Step by step's board (its row of shapes) */
    if (!set()) P.wait[fk].then(function () { if (box.isConnected && BR && BR.form === f) { set(); fitSlot(window.__TR); } });
  }
  /* On your own: one area, 800 x 450, whether the answers stand beside it or are made on the picture */
  function ownW(ar) {
    var qb = document.getElementById('qsBody'), h = 450;
    if (qb && qb.clientHeight) { var cs = getComputedStyle(qb); h = Math.min(450, qb.clientHeight - (parseFloat(cs.paddingBottom) || 0) - (parseFloat(cs.paddingTop) || 0) - 32 - 16); }   /* never taller than the room (the card adds 16 each way) */
    return Math.max(240, Math.round(Math.min(800, h * ar)));
  }
  var STEPW = 0;   /* See it done keeps Step by step's picture size: they share one frame */
  function bare(on) { var c = document.getElementById('qsFigCard'); if (c) c.classList.toggle('bk-bare', !!on);
    if (on) [].forEach.call(document.querySelectorAll('#qsFigBox .bk-fig'), function (e) { e.remove(); }); }   /* a copied drawing made before this script ran: never under the board */

  /* keep the board on the step or card shown here */
  function follow(T) {
    if (!BR) return;
    xpPlace();
    var v = T._vh ? T._vh() : {};
    if (BR.form === 'steps') { var k = v.step || 0; if (v.mode === 'done' && v.solved) return;
      if (v.start0) return;   /* SBS.0: the start screen only reads; step 1 opens the board for taps */
      if (k < BR.si && !v.review && v.mode === 'steps') { GEN++; drop(); return sync(T); }   /* Step by step begun again: a fresh board, as the books' ccTo */
      if (k > BR.si) openStep(T, k); }
    if (BR.form === 'see') {
      var sv = T.state.see || {}, c = sv.intro ? -1 : (sv.i || 0);   /* SID: the intro card shows the picture bare; card 0 plays its move once the child moves on */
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
      /* the child's taps are kept until Submit (30 Dec): the board hears them, judges and plays its right or wrong only then */
      keepOwn(T, mine);
    }
  }
  function keepOwn(T, mine) { var b = mine && mine.b; if (!b || !b.keep) return; T._bkKept = 0;
    b.keep(true, function (n) { if (BR !== mine) return; T._bkKept = n; T.setState({ qsPicks: n ? [0] : [] }); }); }
  /* until Submit, the board's verdict colours are held at the picked look (the page's #qsFigBox.bk-await rule) */
  function await_(on) { var b = document.getElementById('qsFigBox'); if (b) b.classList.toggle('bk-await', !!on); }
  function ownVerdict(T, ok, m) {
    var q = T._qsQ();
    (T._bkVs = T._bkVs || {})[q.id] = { ok: ok, m: m };
    T._bkSlip = !ok && m ? { q: q.id, t: m } : null;
    /* the answer made on the board waits for Submit (30 Dec, Hithesh: the child submits, never the board) */
    T.setState({ qsPicks: [0] });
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
    if (BR.form === 'see') { xpFit(); setTimeout(xpFit, 60); setTimeout(xpFit, 400); }
    return xp;
  }
  /* See it done (SID.1): the card's pictures stand side by side in the picture's half of the card only, never under its words.
     The box is cut wider than that half (its frame holds what every card may draw), so the pictures' row is held to the half. */
  function xpFit() {
    if (!BR || BR.form !== 'see') return;
    var box = document.getElementById('qsFigBox'), x = box && box.querySelector('.wx-xp'), card = document.getElementById('seeCard');
    if (!x || !card) return;
    if (document.getElementById('seeCol')) { x.style.right = 'auto'; x.style.width = box.offsetWidth + 'px'; return; }   /* the words have their own column now */
    var words = card.querySelector('.see-chips, .see-hero, .see-w'), col = words; while (col && col.parentElement !== card && col.parentElement) col = col.parentElement;
    var B = box.getBoundingClientRect(), k = box.offsetWidth ? B.width / box.offsetWidth : 1, edge = col ? col.getBoundingClientRect().left - 16 * k : B.right;
    var w = Math.min(box.offsetWidth, Math.max(120, (edge - B.left) / k));
    x.style.right = 'auto'; x.style.width = w + 'px';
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
    /* T.5: the step's line comes first, then the picture shows it */
    if (c >= 0 && window.__TR && window.__TR._seeShown) mine.chain = mine.chain.then(function () { return new Promise(function (r) { setTimeout(r, 500); }); });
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
    /* the step's line and its outcome (31 Dec): once the picture has shown card c, the page may say what came of it */
    var T = window.__TR; if (c >= 0 && T && T._seeShown) mine.chain = mine.chain.then(function () { return new Promise(function (r) { setTimeout(r, c >= n ? 900 : 150); }); }).then(function () { if (BR === mine && BR.ci === c) T._seeShown(c); });
  }

  /* ---- the books' first-time cue, the first time each kind of answer comes up */
  function cueTarget(T) {
    var q = T._qsQ(), v = T._vh ? T._vh() : {}, st = T.state;
    if (!q || !q.bk || st.qsSubmitted || st.qsBreak || st.qsDone) return null;
    /* an answer made on the picture: the board plays Content Canvas's own practice cue (behaviour:first-cue) */
    var onPic = BR && ((BR.form === 'own' && ownOnModel(BR.it)) || (BR.form === 'steps' && BR.a[BR.si] && BR.a[BR.si].answer === 'answer:on-model'));
    if (onPic) return null;
    if (v.open) return null;
    /* the cue is for what is tapped: a picture's parts and the options. A box to type in (a fraction, a number) gets none (review, 23 Dec) */
    if (q.frac || q.type === 'numeric') return null;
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
      var opts = [].slice.call(document.querySelectorAll('.def-opt')).filter(shownPart);
      var s = opts.length > 1 ? tour(opts) : (PBPlayer2.fingerCue.orig || PBPlayer2.fingerCue)(c.el);   /* the options: the same ripple, on 2 or 3 of them */
      mine.stop = function () { try { s(); } catch (e) {} };
      var save = function () { seen[c.kind] = 1; try { localStorage.setItem('grBkCues', JSON.stringify(seen)); } catch (e) {} document.removeEventListener('pointerdown', save, true); document.removeEventListener('keydown', save, true); };
      document.addEventListener('pointerdown', save, true); document.addEventListener('keydown', save, true);
    }, 1400);
  }

  /* ---- the first-time cue on a picture: when the picture has several parts to tap, the ripple goes to 2 or 3 of them, picked at random each
     time (right and wrong alike, so it never points at the answer), one after another, instead of resting on the first part (dot A, the leaf).
     The kit is left as it is: its two cues are wrapped here. The Play's cue (PBPlayer2.fingerCue, on a dot or a line to tap) and the practice
     board's cue (ContentCanvas.firstCue, on a step answered on the picture). The first touch or key anywhere stops it, as the kit's does. */
  var TAPS = '[role=button][data-key],[data-cc-target]';
  function partsBeside(t) {
    var host = t.closest('svg.cc-figure') || t.closest('.cc-board') || t.closest('svg') || t.parentElement, best = null;
    for (var h = t.parentElement; h && h !== document.body; h = h.parentElement) {
      var all = [].slice.call(h.querySelectorAll(TAPS)).filter(shownPart);
      if (all.length > 1) { best = all; break; }
      if (h === host) break;
    }
    return best || [t];
  }
  function shownPart(e) {
    if (e.hasAttribute('data-cc-hidden-part') || e.closest('[aria-hidden=true]')) return false;
    var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0;
  }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  /* the parts the open step names ("Tap the heart", "Tap each slice marked R"): its accepted parts, by name or number. A step that asks a
     question ("Which piece is shaded? Tap it.") names nothing: there the part is the answer, and the tour stays random */
  function namedParts(all) {
    var T = window.__TR, v = T && T._vh ? T._vh() : null; if (!v || !v.open || !v.wide) return [];
    var H = T._vhH && T._vhH(), S = H && H.steps && H.steps[v.step]; if (!S || !S.accept || !S.accept.length) return [];
    if (/\?/.test(String(S.ask || ''))) return [];
    var ok = S.accept.map(function (x) { return String(x).trim().toLowerCase(); });
    return all.filter(function (e) {
      var l = String(e.getAttribute('aria-label') || '').trim().toLowerCase(), i = e.getAttribute('data-i');
      return (l && ok.indexOf(l) >= 0) || (i != null && ok.indexOf(String(i)) >= 0);
    });
  }
  function pickSome(all) {
    var n = all.length < 3 ? all.length : (Math.random() < 0.5 ? 2 : 3), named = namedParts(all), a = shuffle(all.slice()).slice(0, n);
    if (named.length && !a.some(function (e) { return named.indexOf(e) >= 0; })) a[Math.floor(Math.random() * a.length)] = named[Math.floor(Math.random() * named.length)];
    return a;
  }
  /* the cue itself (23 Dec, review: the hops were uneven, a ripple cut off mid-way and the next started from nothing, and the kit's hand,
     drawn on a board scaled to the window, made a ring of 125 px with an 8 px stroke at 1920). One cue for the whole tour: a small dot
     that glides from part to part, and at each part exactly two ripples, each played to its end. Every beat is the same length, so
     nothing speeds up, slows down or stops half-way. It plays the stops twice, then fades; the first touch, key or wheel ends it. */
  var BEAT = 1100, GAP = 150, GLIDE = 650, ROUNDS = 2;
  function pageScale() { var b = document.getElementById('qsBody'); return b && b.offsetWidth ? b.getBoundingClientRect().width / b.offsetWidth : 1; }
  function spot(t) {   /* where on a part the cue sits: an option's letter, a part's middle */
    var a = t.classList && t.classList.contains('def-opt') && t.querySelector('.pq-let'), r = (a || t).getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  }
  var CUR = null;   /* one cue at a time: the kit asks twice as a board settles, and a cue from the last question must not linger */
  function tour(all) {
    if (CUR && !CUR.gone() && all.length === CUR.all.length && all.every(function (e) { return CUR.all.indexOf(e) >= 0; })) return CUR.stop;
    if (CUR) CUR.stop();
    var gone = false, evs = ['pointerdown', 'keydown', 'wheel'], anims = [], tms = [];
    var stops = pickSome(all), k = pageScale(), still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var D = 64 * k, dot = 10 * k, el = document.createElement('div');
    el.className = 'gr-cue'; el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:9000;opacity:0;';
    el.innerHTML = '<i class="gr-cue-ring"></i><i class="gr-cue-dot"></i>';
    var ring = el.firstChild, dt = el.lastChild;
    ring.style.cssText = 'position:absolute;left:' + (-D / 2) + 'px;top:' + (-D / 2) + 'px;width:' + D + 'px;height:' + D + 'px;box-sizing:border-box;border-radius:50%;border:' + Math.max(1.5, 2 * k).toFixed(1) + 'px solid #7950f2;opacity:0;';
    dt.style.cssText = 'position:absolute;left:' + (-dot / 2) + 'px;top:' + (-dot / 2) + 'px;width:' + dot + 'px;height:' + dot + 'px;border-radius:50%;background:#7950f2;box-shadow:0 0 0 ' + (3 * k).toFixed(1) + 'px rgba(255,255,255,.85);';
    document.body.appendChild(el);
    var later = function (ms, f) { tms.push(setTimeout(function () { if (!gone) f(); }, ms)); };
    var play = function (node, kf, o) { if (gone) return null; var a = node.animate(kf, o); anims.push(a); return a; };
    var at = function (p) { return 'translate(' + p[0].toFixed(1) + 'px,' + p[1].toFixed(1) + 'px)'; };
    var stop = function () {
      if (gone) return; gone = true; tms.forEach(clearTimeout); clearInterval(watch);
      evs.forEach(function (ev) { document.removeEventListener(ev, stop, true); });
      anims.forEach(function (a) { try { a.cancel(); } catch (e) {} });
      el.animate([{ opacity: +getComputedStyle(el).opacity || 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).onfinish = function () { el.remove(); };
    };
    evs.forEach(function (ev) { document.addEventListener(ev, stop, true); });
    var watch = setInterval(function () { if (stops.some(function (e) { return !e.isConnected; })) stop(); }, 250);   /* its parts gone: a new question or form */
    CUR = { all: all.slice(), stop: stop, gone: function () { return gone; } };
    var here = null, n = 0, total = stops.length * ROUNDS;
    var ripple = function () { play(ring, [{ transform: 'scale(.35)', opacity: 0.85 }, { transform: 'scale(1)', opacity: 0 }], { duration: BEAT, easing: 'cubic-bezier(.25,.6,.35,1)' }); };
    var visit = function () {
      if (gone) return;
      if (n >= total) return stop();
      var t = stops[n % stops.length]; if (!t.isConnected) return stop();
      var p = spot(t), first = here === null;
      var arrive = function () {
        here = p; el.style.transform = at(p);
        if (!still) { ripple(); later(BEAT + GAP, ripple); }
        n++; later(2 * BEAT + GAP, visit);
      };
      if (first) { el.style.transform = at(p); play(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, fill: 'forwards' }); arrive(); }
      else if (still) { el.style.transform = at(p); arrive(); }
      else { var a = play(el, [{ transform: at(here) }, { transform: at(p) }], { duration: GLIDE, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' }); later(GLIDE, arrive); }
    };
    visit();
    return stop;
  }
  function cueTour() {
    var P = window.PBPlayer2, C = window.ContentCanvas;
    if (P && P.fingerCue && !P.fingerCue.grTour) {
      var finger = P.fingerCue;
      P.fingerCue = function (target, o) {
        if (!target || (o && o.slider) || !target.matches || !target.matches(TAPS)) return finger.apply(this, arguments);
        var all = partsBeside(target);
        if (all.length < 2) return finger.apply(this, arguments);
        return tour(all);
      };
      P.fingerCue.grTour = true; P.fingerCue.orig = finger;
    }
    if (C && C.firstCue && !C.firstCue.grTour && P && P.fingerCue) {
      /* ContentCanvas is frozen: the page gets a copy of it with this firstCue (the kit's callers read window.ContentCanvas when they cue) */
      var first = C.firstCue, N = {};
      Object.getOwnPropertyNames(C).forEach(function (k) { if (k !== 'firstCue') Object.defineProperty(N, k, Object.getOwnPropertyDescriptor(C, k)); });
      var wrapped = function (target, o) {
        var ts = target && target.nodeType ? [target] : [].slice.call(target || []), b = ts[0] && ts[0].closest && ts[0].closest('.cc-board');
        if (!b || b.getAttribute('data-context') !== 'practice') return first.apply(this, arguments);
        var all = (ts.length === 1 && !ts[0].hasAttribute('data-cc-target') ? [].slice.call(ts[0].querySelectorAll('[data-cc-target]')) : ts).filter(shownPart);
        if (all.length < 2) return first.apply(this, arguments);
        var end, done = new Promise(function (x) { end = x; });
        /* the kit's cue starts a beat after the board settles (--cc-cue-first); so does this one */
        var s = null;
        var wait = setTimeout(function () { s = tour(all); }, 500);
        return { stop: function () { clearTimeout(wait); if (s) s(); end(); }, done: done };
      };
      wrapped.grTour = true;
      Object.defineProperty(N, 'firstCue', { value: wrapped, enumerable: true });
      window.ContentCanvas = N;
    }
  }

  function boot() {
    var T = window.__TR;
    if (!T || !T.__bk || !ITEMS || !window.WXCCPic || !window.ContentCanvasBoard || !window.ContentCanvasRouter || !window.WXCC_DATA || !window.WidgetCC) return setTimeout(boot, 150);
    if (T.__bkBoard) return; T.__bkBoard = true;
    var s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s);
    try { cueTour(); } catch (e) {}
    window.GRBoard.on = true;   /* kept, not replaced: hasXp lives on it */
    /* the pictures are the board's now: no copied drawings; a question answered on the picture is a tap question */
    (T._qsAll || []).forEach(function (q) {
      var it = itemOf(q); if (!it) return;
      q.svg = q.stepSvg = null;   /* option pictures stay: they are the books' own (respond.options svg_markup) */
      if (ownOnModel(it)) { q.type = 'bktap'; delete q.imgOpts; }
    });

    var q0 = function () { try { return T._qsQ(); } catch (e) { return null; } };
    var answered = T._qsAnswered.bind(T), right = T._qsRight.bind(T), submit = T._qsSubmit.bind(T);
    var V = function (q) { return q && (T._bkVs || {})[q.id]; };
    T._qsAnswered = function () { var q = q0(); if (q && q.type === 'bktap' && itemOf(q)) return !!V(q) || T._bkKept > 0; return answered(); };
    T._qsRight = function () { var q = q0(); if (q && q.type === 'bktap' && itemOf(q)) return !!(V(q) && V(q).ok); return right(); };
    T._qsSubmit = function () {
      var q = q0();
      /* Submit gives the kept taps to the board, waits for its verdict (its right or wrong plays now, sound and all), then submits */
      if (q && q.type === 'bktap' && itemOf(q) && BR && BR.form === 'own' && BR.b && BR.b.giveKept && T._bkKept > 0 && !V(q)) {
        if (T._bkGiving) return; T._bkGiving = true; var mine = BR, t0 = Date.now();
        BR.b.giveKept().then(function () { (function wait() {
          if (BR !== mine) { T._bkGiving = false; return; }
          if (!V(q) && Date.now() - t0 < 4000) return setTimeout(wait, 60);
          if (!V(q)) (T._bkVs = T._bkVs || {})[q.id] = { ok: false, m: '' };   /* the board said nothing: not the whole answer yet */
          T._bkGiving = false; T._bkKept = 0; T._qsSubmit();
          setTimeout(function () { if (BR === mine && !T.state.qsSubmitted) keepOwn(T, mine); }, 80);   /* a miss: the next try's taps are kept again */
          /* the page clears a missed answer's picks after 1.25 s (its discard); taps kept by then still count, so Submit stays on */
          setTimeout(function () { if (BR === mine && !T.state.qsSubmitted && T._bkKept > 0 && !(T.state.qsPicks || []).length) T.setState({ qsPicks: [0] }); }, 1350);
        })(); });
        return;
      }
      var slip = T._bkSlip; await_(false); var r = submit();
      if (q && q.type === 'bktap' && itemOf(q)) { T._bkSlip = slip;   /* the board's own words for the miss stay on our hint line */
        /* a first miss is only a try: our page shows its hint and waits for a new answer, made again on the board, then Submit again */
        T.setState({}, function () { var v = V(q); if (v && !v.ok && !T.state.qsSubmitted && T._bkVs) delete T._bkVs[q.id]; }); }
      if (q && itemOf(q) && q.type !== 'bktap' && T.state.qsSubmitted && T._qsRight()) handOwn();
      return r;
    };
    /* another try, another question: a fresh board */
    ['_qsRetry', '_qsGoNow'].forEach(function (n) { if (!T[n]) return; var f = T[n].bind(T); T[n] = function () {
      GEN++; T._bkSlip = null; T._bkTook = false; await_(false);
      if (n === '_qsRetry') { var q = q0(); if (q && T._bkVs) delete T._bkVs[q.id]; }   /* another try starts clean; another question keeps its answer */
      return f.apply(null, arguments); }; });

    /* Step by step: a tap step is the board's; any other step's right answer plays the board's moves before we move on */
    var go = T._vhGo.bind(T); T.__bkGo = go;
    T.__bkGliding = function () { return !!(BR && BR.gliding > 0); };   /* the board's own glide runs: the page's guard leaves it alone */
    T.__bkSeen = function () { return !!(BR && BR.b && BR.b.seen && BR.hugged && BR.host && !BR.host.classList.contains('bk-settle') && getComputedStyle(BR.host).opacity === '1'); };   /* the board shows at its size (the page's fade-in waits on it) */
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
      if (vv.start0 && vv.mode === 'steps') return o;   /* SBS.0: the start has one button, Let's go step by step; no step is on yet */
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
    T.componentDidUpdate = function () { did.apply(null, arguments); try { try { cueTour(); } catch (e) {} sync(T); cue(T); var nw = Date.now(); if (nw - (CBT || 0) > 700) { CBT = nw; setTimeout(function () { try { checkBare(T); } catch (e) {} }, 800); } } catch (e) { if (window.console) console.warn('books board', e); } };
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
