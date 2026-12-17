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
  function log() { var a = [].slice.call(arguments); (window.__bkLog = window.__bkLog || []).push(Math.round(performance.now()) + ' ' + a.join(' ')); }
  var CSS = '.bk-board{position:absolute;inset:0;display:flex;flex-direction:column;}' +
    '.bk-board .wxcc-stage{flex:1;min-height:0;}' +
    '.bk-park{position:fixed;left:-9999px;top:0;width:600px;visibility:hidden;}' +
    /* the books draw a board at Content Canvas's 16:9 and give a wide board a wide column (WXCCPic.aspect, KIT.52) */
    '#qsFigBox.bk-on{aspect-ratio:var(--bk-ar,16/9)!important;width:var(--bk-w,560px)!important;max-width:none!important;}' +
    '#qsFigBox.bk-big{--bk-w:960px;}';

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

  function drop() {
    untry();
    if (!BR) return;
    log('drop', BR.key);
    try { BR.b.destroy(); } catch (e) {}
    if (BR.host && BR.host.parentNode) BR.host.remove();
    if (BR.park && BR.park.parentNode) BR.park.remove();
    if (BR.cue) BR.cue();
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
    if (BR && BR.key === key && BR.host.isConnected && box.contains(BR.host)) { var o0 = box.querySelector(':scope > svg'); if (o0) o0.style.display = 'none'; bare(true); follow(T); return; }
    drop();
    var host = document.createElement('div'); host.className = 'bk-board'; followTheme(host); box.appendChild(host);
    var own = box.querySelector(':scope > svg'); if (own) own.style.display = 'none';
    bare(true);
    var b = WXCCPic.board(host, pb(built(it)), f, { item: it, call: it.cc.call });
    if (!b || b.ok === false) { host.remove(); if (window.console) console.warn('books board', b && b.error); return; }
    var park = document.createElement('div'); park.className = 'bk-park'; document.body.appendChild(park);
    log('mount', key);
    BR = { key: key, q: q.id, form: f, host: host, park: park, b: b, it: it, S: {}, a: {}, si: -1, ci: -1, handed: {}, fin: {}, miss: {}, ready: {}, going: false, chain: Promise.resolve() };
    try { if (b.show) b.show(); } catch (e) {}
    if (f === 'own') openOwn(T);
    follow(T);
  }
  function bare(on) { var c = document.getElementById('qsFigCard'); if (c) c.classList.toggle('bk-bare', !!on); }

  /* keep the board on the step or card shown here */
  function follow(T) {
    if (!BR) return;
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

  /* ---- Step by step: each step opens on the board as it opens here */
  function openStep(T, k) {
    var mine = BR, it = BR.it;
    for (var j = BR.si + 1; j < k; j++) { try { BR.b.land(j); } catch (e) {} }   /* a step skipped here lands at once on the board */
    var st = (it.steps || [])[k] || {}, inp = st.input, S = BR.b.step(k), a = inp ? WXCCPic.answerOf(inp) : null;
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
    var b = WXCCPic.board(host, tb, 'steps', { item: BR.it, call: BR.it.cc.call });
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
      mine.chain = mine.chain.then(function () { if (BR === mine) return mine.b.card(j); }).catch(function () {});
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
      }
      return check();
    };

    var rv = T.renderVals.bind(T);
    T.renderVals = function () {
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
