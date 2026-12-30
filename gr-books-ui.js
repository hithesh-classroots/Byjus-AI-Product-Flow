/* Guided Retry (beta): the books questions (gr-books.js) in our own panels.
   Nothing here changes how a panel looks: the question's words go where our words go, its picture into our picture box
   (#qsFigBox), its picture options into our picture tiles, and taps on the picture answer the tap questions. The
   first-time cue is the books' own hand (content-canvas: .cc-hint), shown the first time each kind of answer comes up. */
(function () {
  'use strict';
  var HAND = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="bk-hint-ring" cx="18" cy="3" r="7"/>' +
    '<path class="bk-hint-hand bk-hint-finger" d="M14 26V6a4 4 0 0 1 8 0v20Z"/>' +
    '<path class="bk-hint-hand" d="M14 30.5V22h8v-1.5a3.5 3.5 0 0 1 7 0v1a3.25 3.25 0 0 1 6.5 0v1.5a2.9 2.9 0 0 1 5.8 0V33c0 7.7-5.6 13-13 13h-5.3c-4.4 0-7.6-2.2-9.7-5.6L4.9 31.6a3.1 3.1 0 0 1 5-3.6Z"/>' +
    '<path class="bk-hint-hand" fill="none" d="M22 22v4M29 21.5v3.5M35.5 23v3"/></svg>';
  var CSS = '' +
    '.bk-fig{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;}' +
    '.bk-fig svg{width:100%;height:100%;display:block;overflow:visible;}' +
    '.bk-fig [data-cc-part="label"],.bk-fig [data-cc-part="score"],.bk-fig [data-cc-part="row-label"],.bk-fig text{pointer-events:none;}' +
        '#qsFigCard.bk-bare{background:transparent!important;border-color:transparent!important;box-shadow:none!important;}' +
    '[data-kb-field].bk-frac-on{background:transparent!important;border-color:transparent!important;box-shadow:none!important;outline:none!important;}' +
    /* the fraction answer is as wide as its two boxes, with the keyboard and mic right beside them (not 150 px off, at the end of a hidden field) */
    'div:has(> [data-kb-field].bk-frac-on){width:auto!important;}' +
    '[data-kb-field].bk-frac-on{flex:none!important;}' +
    '[data-kb-field].bk-frac-on > div:first-child{display:flex!important;align-items:center;gap:16px;}' +
    '[data-kb-field].bk-frac-on > div:first-child > div:has(> [aria-label="On-screen keyboard"]){display:none!important;}' +   /* Content Canvas 15: fraction boxes take the number pad, not the keyboard bar */
    '[data-kb-field].bk-frac-on .bk-frac{order:-1;width:auto!important;flex:none!important;}' +
    /* the board's card is invisible (bare): no padding round it either, so the picture keeps its full width beside the answers */
    '#qsFigCard.bk-bare{padding:0!important;overflow:visible!important;max-width:none!important;}' +   /* the card is the size of its picture: never held to On your own's column once it moves into Step by step */   /* the box gives back the frame's empty margin (negative margins): nothing drawn is clipped */
    /* Content Canvas 15 · Fraction boxes: a top box, a bar, a bottom box (58 x 56, 12 px corners); the box being filled takes the attention ring;
       the empty one waits dashed; then the hint and the Canvas numpad (44 px keys, the neutral face with a 1 px edge border and a 3 px edge,
       on a white panel with the numpad lift; remove a violet x; the up and down keys share the last row, wider). Judged: each box on its own,
       right green with a tick, wrong red with a cross (it shakes once); every key flat and grey */
    '.bk-frac .bk-bx{position:relative;width:58px;height:56px;}' +
    '.bk-frac input{width:58px!important;height:56px!important;border-radius:var(--cc-r-row,12px)!important;border:1px dashed var(--cc-line2,#ced4da)!important;background:var(--cc-surface,#fff)!important;font-size:var(--cc-body-size,24px)!important;font-weight:800!important;color:var(--cc-ink,#212529)!important;box-shadow:none!important;caret-color:transparent;cursor:pointer;}' +
    '.bk-frac input.bk-has{border-style:solid!important;}' +
    '.bk-frac input.bk-sel{border:2px solid var(--cc-base,#5f3dc4)!important;outline:var(--cc-ring,3px) solid var(--cc-attn,#f0c419);outline-offset:4px;}' +
    '.bk-frac input.bk-ok{border:1px solid var(--cc-correct-mark)!important;background:var(--cc-correct-tint)!important;color:var(--cc-correct-ink)!important;outline:none;}' +
    '.bk-frac input.bk-no{border:1px solid var(--cc-wrong-mark)!important;background:var(--cc-wrong-tint)!important;color:var(--cc-wrong-ink)!important;outline:none;}' +
    '.bk-frac .bk-bx.no{animation:cc15Shake .32s ease-in-out 1;}' +
    '.bk-frac .bk-mk{position:absolute;top:-12px;right:-12px;width:26px;height:26px;border-radius:50%;display:none;place-items:center;font:800 15px/1 Roboto,sans-serif;color:#fff;z-index:2;}' +
    '.bk-frac .bk-bx.ok .bk-mk{display:grid;background:var(--cc-correct-mark);}.bk-frac .bk-bx.no .bk-mk{display:grid;background:var(--cc-wrong-mark);}' +
    '.bk-frac .bk-fhint{margin-top:14px;font-size:var(--cc-label,16px);font-weight:600;color:var(--cc-muted,#626975);white-space:nowrap;}' +
    '.bk-frac .bk-pad{margin-top:14px;display:grid;grid-template-columns:repeat(5,44px);gap:8px;padding:8px;border-radius:20px;background:var(--cc-surface,#fff);box-shadow:0 14px 30px -12px rgba(70,46,146,.34),0 3px 8px -3px rgba(70,46,146,.16);}' +
    '.bk-frac .bk-pad button{height:44px;border:none;border-radius:var(--cc-r-row,12px);background:var(--cc-neutral-face);box-shadow:inset 0 0 0 1px var(--cc-neutral-edge),0 3px 0 var(--cc-neutral-edge);font:800 var(--cc-body-size,24px)/1 Roboto,sans-serif;color:var(--cc-ink);cursor:pointer;padding:0;}' +
    '.bk-frac .bk-pad button:active{transform:translateY(3px);box-shadow:inset 0 0 0 1px var(--cc-neutral-edge);}' +
    '.bk-frac .bk-pad button{display:grid;place-items:center;}.bk-frac .bk-pad button .ti{font-size:24px;}.bk-frac .bk-pad button.nav{grid-column:span 2;}.bk-frac .bk-pad button.del{color:var(--cc-base);}' +
    '.bk-frac .bk-pad.off{box-shadow:none;background:var(--cc-surface2,#f1f3f5);}.bk-frac .bk-pad.off button{background:var(--cc-surface2);box-shadow:inset 0 0 0 1px var(--cc-line);color:var(--cc-faint);cursor:default;transform:none;}' +
        '#qsFigBox.bk-big:not(.bk-on){width:800px!important;transition:width .3s ease;}' +
    '.bk-fig *,.bk-tile *{visibility:inherit!important;}' +   /* the copied pictures carry visibility:visible; let our page hide them */
    '.bk-tile svg{width:100%;height:100%;display:block;}' +
    '.bk-part{cursor:pointer;transition:fill .18s ease,fill-opacity .18s ease;}' +
    '.bk-part:hover{filter:brightness(1.06);}' +
    '.bk-part:focus:not(:focus-visible),.bk-part *:focus:not(:focus-visible){outline:none;}' +
    '.bk-frac{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px;padding:12px 0;}' +
    '.bk-frac input{width:76px;height:48px;box-sizing:border-box;border-radius:12px;border:2px solid #d0bfff;background:#fff;text-align:center;font:inherit;font-size:24px;font-weight:700;color:#212529;outline:none;}' +
    '.bk-frac input:focus{border-color:#7048e8;box-shadow:0 0 0 4px rgba(112,72,232,.15);}' +
    '.bk-frac > i{display:block;width:58px;height:3px;border-radius:2px;background:var(--cc-ink,#212529);}' +
    '[data-theme=dark] .bk-frac input{background:#1f1b2e;color:#f1f3f5;border-color:#5f3dc4;}' +
    '[data-theme=dark] .bk-frac input.bk-ok{background:rgba(64,192,87,.16)!important;}[data-theme=dark] .bk-frac input.bk-no{background:rgba(250,82,82,.16)!important;}' +
    '[data-theme=dark] .bk-frac > i{background:#ced4da;}' +
    /* the books' first-time cue: a hand that presses, with a ring (content-canvas .cc-hint, 1.6s loop) */
    '.bk-hint{position:fixed;width:56px;height:56px;translate:-37.5% -6.25%;pointer-events:none;z-index:9000;transition:left .5s cubic-bezier(.4,0,.2,1),top .5s cubic-bezier(.4,0,.2,1);animation:bkHintIn .3s ease both;}' +
    '.bk-hint svg{width:100%;height:100%;overflow:visible;}' +
    '.bk-hint-hand{fill:#fff;stroke:#212529;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round;}' +
    '.bk-hint-finger{animation:bkHintPress 1.6s ease-in-out infinite;}' +
    '.bk-hint-ring{fill:none;stroke:#7048e8;stroke-width:1.6;opacity:0;transform-box:fill-box;transform-origin:center;animation:bkHintRing 1.6s ease-out infinite;}' +
    '@keyframes bkHintPress{0%,30%,75%,100%{transform:translateY(0)}45%,60%{transform:translateY(4px)}}' +
    '@keyframes bkHintRing{0%,42%{opacity:0;transform:scale(.4)}50%{opacity:.9}85%,100%{opacity:0;transform:scale(1.5)}}' +
    '@keyframes bkHintIn{from{opacity:0}to{opacity:1}}' +
    '@media (prefers-reduced-motion:reduce){.bk-hint-finger,.bk-hint-ring{animation:none}}';

  var PICK = '#b197fc', OK = '#8ce99a', BAD = '#ffa8a8';

  /* the dark page shows the books pictures as the books draw them in dark mode */
  var DARK = /Dark/.test(decodeURIComponent(location.pathname)) && (function () { try { return localStorage.getItem('byjusTheme') === 'dark'; } catch (e) { return false; } })();

  function prep(list) {
    return list.map(function (b) {
      var q = Object.assign({}, b);
      if (DARK) { q.svg = b.svgDark || b.svg; q.optSvg = b.optSvgDark || b.optSvg; q.stepSvg = b.stepSvgDark || b.stepSvg; }
      if (q.type === 'tap') q.type = 'bktap';
      if (q.svg) q.fig = { bk: true };   /* our page lays out its picture box for any question with a drawing */
      q.vhSteps = (b.vhSteps || []).map(function (s) {
        var t = Object.assign({}, s);
        if (t.input === 'multi') { t.input = 'choice'; t.multi = true; }
        return t;
      });
      return q;
    });
  }

  /* a tappable part's names: its key, its number, and the first word of its label ("Leaf", "Part 1 ...") */
  function keysOf(el) {
    var k = [], l = el.getAttribute('aria-label') || '';
    ['data-k', 'data-i', 'data-id', 'data-name', 'data-cc-name'].forEach(function (a) { var v = el.getAttribute(a); if (v != null) k.push(String(v)); });
    if (l) { k.push(l); k.push(l.split(/[ ,]/)[0]); }
    /* a piece in row r of a fraction chart also answers to "r:0" (one piece of that row), to the row's name ("Ira")
       and, for a row that is not a card, to its fraction ("1/5") */
    var r = el.getAttribute('data-r');
    if (r != null) {
      k.push(r + ':0');
      var row = rowsOf(el)[+r];
      if (row) { if (row.label) k.push(String(row.label)); if (row.d && !/card/.test(row.label || '')) k.push('1/' + row.d); }
    }
    return k;
  }
  function rowsOf(el) {
    var svg = el.ownerSVGElement || el, root = svg.querySelector('[aria-label^="fraction;"]') || svg;
    if (root._bkRows) return root._bkRows;
    var m = /rows: (\[.*?\]);/.exec(root.getAttribute('aria-label') || ''), rows = [];
    try { rows = m ? JSON.parse(m[1]) : []; } catch (e) { rows = []; }
    root._bkRows = rows; return rows;
  }
  /* the parts to tap: the books' tap targets; in a picture the books draw without them (Step by step boards),
     its tagged pieces: the cells, or else whole rows */
  function partsOf(svg) {
    if (!svg) return [];
    var A = function (q) { return Array.prototype.slice.call(svg.querySelectorAll(q)); };
    var t = A('[data-cc-target],[role=button]');
    if (t.length) return t;
    t = A('[data-cc-part="cell"]');
    return t.length ? t : A('[data-cc-part="row"],[data-cc-part="uncut"]');
  }
  /* the answer: a count of parts ("colour one child's share"), or the parts named */
  function cutOf(cuts, picks) {
    if (!cuts || picks.length !== 2) return null;
    var a = picks.slice().sort(function (x, y) { return x - y; }).join(',');
    for (var k in cuts) if (cuts[k].join(',') === a) return k;
    return 'other';
  }
  function judge(accept, picks, parts, cuts) {
    if (cuts) return cutOf(cuts, picks) === String((accept || [])[0]);
    if (typeof accept === 'number') return picks.length === accept;
    var acc = (accept || []).map(String);
    if (!acc.length) return picks.length > 0;
    var got = picks.map(function (i) { return parts[i]; }).filter(Boolean);
    if (got.length !== acc.length) return false;
    return acc.every(function (a) { return got.some(function (el) { return keysOf(el).indexOf(a) >= 0; }); });
  }
  function slipFor(slips, picks, parts, cuts) {
    if (!slips) return '';
    if (cuts) { var c = cutOf(cuts, picks); return (c && slips[c]) || ''; }
    if (slips[String(picks.length)]) return slips[String(picks.length)];
    for (var i = 0; i < picks.length; i++) {
      var el = parts[picks[i]]; if (!el) continue;
      var ks = keysOf(el); for (var j = 0; j < ks.length; j++) if (slips[ks[j]]) return slips[ks[j]];
    }
    return '';
  }

  function replyFor(q, st) {
    var why = '';
    if (q.type === 'single' && st.qsPick != null) why = (q.reply || {})[String(st.qsPick)] || '';
    if (q.type === 'multi') (st.qsPicks || []).some(function (i) { why = (q.reply || {})[String(i)] || ''; return !!why; });
    if (q.type === 'numeric') why = (q.slips || {})[String(st.qsVal || '').replace(/\s+/g, '')] || '';
    if (q.type === 'bktap') why = slipFor(q.slips, st.qsPicks || [], partsOf(figSvg()), q.cuts);
    return why;
  }

  function css() {
    if (document.getElementById('bkCss')) return;
    var s = document.createElement('style'); s.id = 'bkCss'; s.textContent = CSS; document.head.appendChild(s);
  }

  function boot() {
    var T = window.__TR;
    if (!T || !T.state || !window.GR_BOOKS) return setTimeout(boot, 150);
    if (T.__bk) return; T.__bk = true; css();
    /* a page may name the questions it uses, in its order (window.GR_PICK, ids); the rest stay out */
    var pk = window.GR_PICK, src = pk ? pk.map(function (id) { return window.GR_BOOKS.find(function (q) { return q.id === id; }); }).filter(Boolean) : window.GR_BOOKS;
    T._qsAll = prep(src); T._qsBd = !!window.PracticeBoards; T._vhCache = new Map();
    T._bkStep = [];   /* the parts tapped in the current Step by step step */
    wrap(T);
    try { T.forceUpdate(); } catch (e) {}
  }

  function wrap(T) {
    var q0 = function () { try { return T._qsQ(); } catch (e) { return null; } };
    var v0 = function () { try { return T._vh(); } catch (e) { return {}; } };
    var stepOf = function () { var v = v0(), H = T._vhH && T._vhH(); return (v.open && v.mode === 'steps' && H) ? H.steps[v.step || 0] : null; };

    var answered = T._qsAnswered.bind(T);
    T._qsAnswered = function () { var q = q0(); if (q && q.type === 'bktap') return (T.state.qsPicks || []).length > 0; return answered(); };
    var right = T._qsRight.bind(T);
    T._qsRight = function () { var q = q0(); if (q && q.type === 'bktap') return judge(q.accept, T.state.qsPicks || [], partsOf(figSvg()), q.cuts); return right(); };
    var submit = T._qsSubmit.bind(T);
    T._qsSubmit = function () { var q = q0(); T._bkSlip = null;
      if (q && q.bk && T._qsAnswered() && !T._qsRight()) { var t = replyFor(q, T.state); if (t) T._bkSlip = { q: q.id, t: t }; }
      return submit(); };
    var pick = T._qsPick.bind(T);
    T._qsPick = function (i) { var q = q0(); if (q && q.type === 'bktap') { if (T.state.qsSubmitted) return; var c = (T.state.qsPicks || []).slice(), at = c.indexOf(i); if (at >= 0) c.splice(at, 1); else c.push(i); T.setState({ qsPicks: c }); return; } return pick(i); };

    /* Step by step: tap steps and pick-every steps are judged here; a wrong answer gets the books' own reply */
    var check = T._vhCheck.bind(T);
    T._vhCheck = function () {
      var v = v0(), H = T._vhH(), S = H && H.steps[v.step || 0];
      if (S && v.mode === 'steps' && !v.locked && (S.input === 'tap' || S.multi)) {
        var ok, msg = '';
        if (S.input === 'tap') {
          if (!T._bkStep.length) { T._vhSet({ coach: S.cue || 'Tap the picture first.', tone: 'info' }); return; }
          ok = judge(S.accept, T._bkStep, partsOf(figSvg()), S.cuts); if (!ok) msg = slipFor(S.slips, T._bkStep, partsOf(figSvg()), S.cuts);
        } else {
          var P = (v.picks || []).slice().sort().join(','), A = (S.ans || []).slice().sort().join(',');
          if (!(v.picks || []).length) { T._vhSet({ coach: 'Pick at least one.', tone: 'warn' }); return; }
          ok = P === A;
          if (!ok) { for (var i = 0; i < (v.picks || []).length; i++) { var r = (S.reply || {})[String(v.picks[i])]; if (r) { msg = r; break; } } }
        }
        withHint(S, msg, function () { T._vhGo(v, H, ok); });
        if (ok) T._bkStep = [];
        return;
      }
      if (S && v.mode === 'steps' && !v.locked) {
        var m = '';
        if (S.input === 'choice' && v.pick != null && v.pick !== S.ans) m = (S.reply || {})[String(v.pick)] || '';
        if (S.input === 'num' && v.num) m = (S.slips || {})[String(parseFloat(v.num))] || '';
        if (m) return withHint(S, m, function () { check(); });
      }
      return check();
    };
    function withHint(S, msg, fn) { var save = S.hint; if (msg) S.hint = msg; try { fn(); } finally { S.hint = save; } }

    var rv = T.renderVals.bind(T);
    T.renderVals = function () {
      /* a picture the books show only in Step by step joins our picture box when Step by step or See it done opens */
      var q1 = q0();
      if (q1 && q1.bk && q1.stepSvg) {
        var vv = v0(), helpOn = !!(vv.open && (vv.mode === 'steps' || vv.mode === 'auto'));
        if (helpOn) { q1.svg = q1.stepSvg; q1.fig = { bk: true }; } else { q1.svg = null; delete q1.fig; }
      }
      var o = rv(), q = q0(), st = T.state;
      if (!q || !q.bk) return o;
      var done = !!st.qsSubmitted, ok = done && T._qsRight();
      if (done && !ok) { var why = replyFor(q, st); if (why) o.qsWhy = why; }
      /* a tap-on-the-picture question has nothing beside its picture: the picture takes the middle, bigger */
      if (soloPic(T, q)) Object.assign(o, { qsGridCols: 'minmax(0,1fr) 0px', qsGridGap: '0px', qsFigOrd: '-1', qsFigMargin: 'auto', qsColShift: '0px' });
      /* first wrong try: our hint line says the books' reply to that exact mistake, when the books have one */
      if (!done && o.qsFbWhy && T._bkSlip && T._bkSlip.q === q.id) o.qsFbWhy = T._bkSlip.t;
      /* Step by step: a tap step's Check is ready once a part is tapped; a pick-every step's options toggle */
      var S = stepOf();
      if (S && S.input === 'tap' && T._bkStep.length && !(v0().locked)) Object.assign(o, { qsMainSubOff: false, qsMainSubState: 'emphasis', qsMainSubSh: '' });
      if (S && S.multi && o.vhChoices) {
        var v = v0(), picks = v.picks || [];
        o.vhChoices = (S.opts || []).map(function (c, k) { var on = picks.indexOf(c.i) >= 0;
          return Object.assign({}, o.vhChoices[k] || {}, { t: c.t, idx: c.i, n: String(k + 1), bg: on ? '#f3f0ff' : '#ffffff', bd: on ? '2px solid #7048e8' : '1px solid #dee2e6', ink: on ? '#5f3dc4' : '#212529', kb: on ? '#7048e8' : '#f1f3f5', kbInk: on ? '#ffffff' : '#495057',
            go: function () { var p = (v0().picks || []).slice(), at = p.indexOf(c.i); if (at >= 0) p.splice(at, 1); else p.push(c.i); T._vhSet({ picks: p, pick: p.length ? -1 : null }); } }); });
      }
      return o;
    };

    var fig = T._qsFigure.bind(T);
    T._qsFigure = function (q) { if (q && q.fig && q.fig.bk) return { polys: [], lines: [], texts: [] }; return fig.apply(null, arguments); };

    var did = T.componentDidUpdate ? T.componentDidUpdate.bind(T) : function () {};
    T.componentDidUpdate = function () { did.apply(null, arguments); try { paint(T); } catch (e) { if (window.console) console.warn('books ui', e); } };
    var go = T._qsGoNow ? T._qsGoNow.bind(T) : null;
    if (go) T._qsGoNow = function (i) { T._bkStep = []; T._bkSlip = null; return go(i); };
  }

  function soloPic(T, q) {
    var v = T._vh ? T._vh() : {};
    return !!(q && q.bk && q.type === 'bktap' && q.svg && !v.open);
  }

  function figSvg() { var h = document.querySelector('#qsFigBox .bk-fig'); return h && h.querySelector('svg'); }

  function paint(T) {
    var q = T._qsQ && T._qsQ(), st = T.state;
    var box = document.getElementById('qsFigBox');
    if (box && !window.GRBoard) {   /* with the books' board on (gr-books-board.js) the picture box is the board's */
      var h = box.querySelector('.bk-fig'), own = box.querySelector(':scope > svg');
      if (q && q.bk && q.svg) {
        if (!h || h.getAttribute('data-q') !== q.id) {
          if (h) h.remove();
          h = document.createElement('div'); h.className = 'bk-fig'; h.setAttribute('data-q', q.id); h.innerHTML = q.svg; box.appendChild(h);
          partsOf(h.querySelector('svg')).forEach(function (el, i) {
            el.classList.add('bk-part'); el.setAttribute('data-bk-fill', el.style.fill || '');
            el.addEventListener('click', function (e) { e.stopPropagation(); tapPart(T, i); });
          });
        }
        if (own) own.style.display = 'none';
        var mk = t.querySelector('.cc-option-mark'); if (mk && mk !== t.lastElementChild) t.appendChild(mk);   /* the badge stays over the picture */
        box.classList.toggle('bk-big', soloPic(T, q));
        var card = document.getElementById('qsFigCard'); if (card) card.classList.add('bk-bare');   /* the books picture stands on the page, no card behind it */
        shade(T, q, h.querySelector('svg'));
      } else {
        if (h) h.remove();
        box.classList.remove('bk-big');
        var card0 = document.getElementById('qsFigCard'); if (card0) card0.classList.remove('bk-bare');
        if (own) own.style.display = '';
      }
    }
    if (q && q.bk && q.imgOpts && q.optSvg) {
      var tiles = Array.prototype.slice.call(document.querySelectorAll('#qsDesign .cc15-tile'));   /* Content Canvas 15 image options (4:3 option boxes) */
      tiles.forEach(function (t, i) {
        var own = t.querySelector(':scope > svg'), k = t.querySelector('.bk-tile');
        if (!q.optSvg[i]) return;
        if (!k || k.getAttribute('data-q') !== q.id) { if (k) k.remove(); k = document.createElement('div'); k.className = 'bk-tile'; k.setAttribute('data-q', q.id); k.style.cssText = 'width:100%;height:100%;'; k.innerHTML = q.optSvg[i]; t.appendChild(k); }
        if (own) own.style.display = 'none';
      });
    }
    fracBoxes(T, q);
    cue(T, q);
  }

  function tapPart(T, i) {
    var v = T._vh ? T._vh() : {}, H = T._vhH && T._vhH(), S = (v.open && v.mode === 'steps' && H) ? H.steps[v.step || 0] : null;
    if (S) {   /* in Step by step the picture answers the tap step, and nothing else */
      if (S.input !== 'tap' || v.locked) return;
      var c = T._bkStep.slice(), at = c.indexOf(i);
      if (S.cuts) { if (at >= 0) c.splice(at, 1); else { c.push(i); if (c.length > 2) c = [i]; } }
      else if (typeof S.accept === 'number' || (S.accept || []).length > 1) { if (at >= 0) c.splice(at, 1); else c.push(i); } else c = at >= 0 ? [] : [i];
      T._bkStep = c; T.forceUpdate(); return;
    }
    if (T.state.qsSubmitted) return;
    var q = T._qsQ();
    if (q.type !== 'bktap') return;
    var cur = (T.state.qsPicks || []).slice(), a = cur.indexOf(i);
    if (q.cuts) { if (a >= 0) cur.splice(a, 1); else { cur.push(i); if (cur.length > 2) cur = [i]; } }
    else if (typeof q.accept !== 'number' && (q.accept || []).length === 1 && q.tap === 'tap_picture') cur = a >= 0 ? [] : [i];
    else if (a >= 0) cur.splice(a, 1); else cur.push(i);
    T.setState({ qsPicks: cur });
  }

  function shade(T, q, svg) {
    if (!svg) return;
    var v = T._vh ? T._vh() : {}, inSteps = v.open && v.mode === 'steps';
    var picks = inSteps ? T._bkStep : (q.type === 'bktap' ? (T.state.qsPicks || []) : []);
    var done = !inSteps && !!T.state.qsSubmitted, ok = done && T._qsRight();
    var cutLine = svg.querySelector('.bk-cut'), cutsOn = inSteps ? !!((T._vhH().steps[v.step || 0] || {}).cuts) : !!q.cuts;
    if (cutsOn && picks.length === 2) {
      var P = partsOf(svg), b1 = P[picks[0]] && P[picks[0]].getBBox(), b2 = P[picks[1]] && P[picks[1]].getBBox();
      if (b1 && b2) {
        if (!cutLine) { cutLine = document.createElementNS('http://www.w3.org/2000/svg', 'line'); cutLine.setAttribute('class', 'bk-cut'); cutLine.style.cssText = 'pointer-events:none;stroke-linecap:round;stroke-width:3;stroke-dasharray:7 6;'; svg.appendChild(cutLine); }
        cutLine.setAttribute('x1', b1.x + b1.width / 2); cutLine.setAttribute('y1', b1.y + b1.height / 2);
        cutLine.setAttribute('x2', b2.x + b2.width / 2); cutLine.setAttribute('y2', b2.y + b2.height / 2);
        cutLine.style.stroke = done ? (ok ? '#2b8a3e' : '#e03131') : '#7048e8';
      }
    } else if (cutLine) cutLine.remove();
    partsOf(svg).forEach(function (el, i) {
      var on = picks.indexOf(i) >= 0, base = el.getAttribute('data-bk-fill') || '';
      var tap = inSteps ? ((T._vhH().steps[v.step || 0] || {}).input === 'tap') : q.type === 'bktap';
      el.style.cursor = tap && !done ? 'pointer' : 'default';
      var bg = el.classList.contains('bk-opt') && el.querySelector('.bk-opt-bg');
      if (bg) { bg.style.stroke = on ? (done ? (ok ? OK : BAD) : '#7048e8') : 'transparent'; bg.style.fill = on ? 'rgba(112,72,232,.08)' : 'transparent'; return; }
      el.style.fill = on ? (done ? (ok ? OK : BAD) : PICK) : base;
      el.style.fillOpacity = on ? '0.9' : '';
    });
  }

  /* fraction boxes: the books' fraction answers are written top over bottom, in two boxes, in our answer field */
  function fracBoxes(T, q) {
    var f = document.querySelector('[data-kb-field="1"]');
    if (!f) return;
    var row = f.firstElementChild, inp = f.querySelector('input'), w = f.querySelector('.bk-frac');
    if (!(q && q.bk && q.frac)) { f.classList.remove('bk-frac-on'); if (w) { w.remove(); if (inp) inp.style.display = ''; if (row) row.style.height = ''; } return; }
    f.classList.add('bk-frac-on');   /* only the two boxes show: no answer field around them */
    if (!w) {
      w = document.createElement('div'); w.className = 'bk-frac';
      w.innerHTML = '<span class="bk-bx"><input inputmode="none" aria-label="Top number" maxlength="3"><b class="bk-mk"></b></span><i></i><span class="bk-bx"><input inputmode="none" aria-label="Bottom number" maxlength="3"><b class="bk-mk"></b></span>' +
        '<div class="bk-fhint" role="status">Tap a box, then tap the numbers.</div>' +
        '<div class="bk-pad" role="group" aria-label="Number keys">' + ['1','2','3','4','5','6','7','8','9','0'].map(function (k) { return '<button type="button" data-k="' + k + '">' + k + '</button>'; }).join('') +
        '<button type="button" class="nav" data-k="up" aria-label="Top box"><span class="ti ti-arrow-up" aria-hidden="true"></span></button><button type="button" class="nav" data-k="down" aria-label="Bottom box"><span class="ti ti-arrow-down" aria-hidden="true"></span></button><button type="button" class="del" data-k="del" aria-label="Delete"><span class="ti ti-backspace" aria-hidden="true"></span></button></div>';
      row.appendChild(w); if (inp) inp.style.display = 'none'; row.style.height = 'auto';
      var ins = w.querySelectorAll('input'); w._cur = 0;
      var put = function () { var a = ins[0].value.replace(/\D/g, ''), b = ins[1].value.replace(/\D/g, ''); ins[0].value = a; ins[1].value = b; w._last = [a, b]; T.setState({ qsVal: (a || b) ? a + '/' + b : '' }); };
      /* after a miss (Books, 26 Nov): a tap or a key opens the answer again where it is; the answer stays, the first key in a box replaces what it holds */
      var fresh = function () { w._miss = false; if (!w._judged) return; w._judged = null; var bad = ins[1].classList.contains('bk-no') && !ins[0].classList.contains('bk-no') ? 1 : 0; w._cur = bad; w._rep = { 0: true, 1: true }; put(); ins.forEach(function (x) { x.classList.remove('bk-ok', 'bk-no'); var bx = x.parentElement; bx.classList.remove('ok', 'no'); bx.querySelector('.bk-mk').textContent = ''; }); };
      var pick = function (k) { if (T.state.qsSubmitted) return; fresh(); w._cur = k; paint(); };
      ins.forEach(function (x, k) { x.addEventListener('focus', function () { pick(k); }); x.addEventListener('click', function () { pick(k); }); });
      ins.forEach(function (x) { x.addEventListener('beforeinput', fresh); });
      ins[0].addEventListener('input', put); ins[1].addEventListener('input', put);
      ins[0].addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === 'ArrowDown') { e.preventDefault(); pick(1); ins[1].focus(); } });
      ins[1].addEventListener('keydown', function (e) { if (e.key === 'ArrowUp') { e.preventDefault(); pick(0); ins[0].focus(); } if (e.key === 'Enter') { e.preventDefault(); try { T._qsSubmit(); } catch (x) {} } });
      w.querySelector('.bk-pad').addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b || T.state.qsSubmitted) return; fresh(); var k = b.getAttribute('data-k'), x = ins[w._cur];
        if (k === 'up') return pick(0); if (k === 'down') return pick(1);
        if (k === 'del') { x.value = x.value.slice(0, -1); if (w._rep) w._rep[w._cur] = false; } else if (w._rep && w._rep[w._cur]) { x.value = k; w._rep[w._cur] = false; } else if (x.value.length < 3) x.value += k;
        put(); paint(); });
      w._paint = paint;
    }
    function paint() {
      var ins3 = w.querySelectorAll('input'), ro = !!T.state.qsSubmitted || !!w._judged || !!w._miss;
      ins3.forEach(function (x, k) { x.classList.toggle('bk-sel', !ro && w._cur === k); x.classList.toggle('bk-has', !!x.value); });
      w.querySelector('.bk-pad').classList.toggle('off', ro); w.querySelector('.bk-fhint').style.display = ro ? 'none' : '';
    }
    var val = String(T.state.qsVal || ''), parts = val.split('/'), ins2 = w.querySelectorAll('input');
    if (w.getAttribute('data-q') !== q.id) { w.setAttribute('data-q', q.id); ins2[0].value = parts[0] || ''; ins2[1].value = parts[1] || ''; w._cur = 0; w._judged = null; w._miss = false; w._rep = null; w._tries = ((T.state.qsTries || {})[T.state.qsIdx || 0]) || 1; }
    var tries = ((T.state.qsTries || {})[T.state.qsIdx || 0]) || 1; if (w._tries != null && tries > w._tries) w._miss = true; w._tries = tries;
    if (T.state.qsSubmitted && !T._qsRight()) w._miss = true;
    if (!T.state.qsSubmitted && w._miss && !val && w._last && (w._last[0] || w._last[1])) { w._miss = false; w._judged = true; ins2[0].value = w._last[0]; ins2[1].value = w._last[1]; }   /* a miss with a try left: the marks stay until the next key */
    if (!val && !w._judged && (ins2[0].value || ins2[1].value)) { ins2[0].value = ''; ins2[1].value = ''; w._cur = 0; }   /* a fresh try starts empty */
    var ro = !!T.state.qsSubmitted || !!w._judged || !!w._miss, ok = !!T.state.qsSubmitted && T._qsRight(); if (w._judged && !w._jv) w._jv = true;
    /* each box is judged on its own against the answer's first form (Books: a right box keeps its number, green with a tick) */
    var A0 = q.accept || q.ans || '', acc = String(Array.isArray(A0) ? A0[0] : A0).split('/'), boxOk = [ok || ins2[0].value === acc[0], ok || ins2[1].value === acc[1]];
    ins2.forEach(function (x, k) { x.readOnly = !!T.state.qsSubmitted; var good = ro && boxOk[k]; x.classList.toggle('bk-ok', good); x.classList.toggle('bk-no', ro && !good);
      var bx = x.parentElement; bx.classList.toggle('ok', good); bx.classList.toggle('no', ro && !good); bx.querySelector('.bk-mk').textContent = ro ? (good ? '\u2713' : '\u2715') : ''; });
    paint();
  }

  /* First-time cue: the first time each kind of answer comes up, the books' hand shows where to answer */
  function cue(T, q) {
    if (window.GRBoard) return stopCue();   /* the board's page plays the books' own cue */
    var st = T.state; if (!q || !q.bk || st.qsSubmitted || st.qsBreak || st.qsDone) return stopCue();
    var v = T._vh ? T._vh() : {};
    var kind = null, target = null, many = null;
    if (v.open && v.mode === 'steps') {
      var S = (T._vhH().steps[v.step || 0]) || {};
      if (S.input === 'tap') { kind = 'step-tap'; target = figSvg(); many = partsOf(target); }
      else return stopCue();
    } else if (q.type === 'bktap') { kind = q.cuts ? 'cut' : 'tap'; target = figSvg(); many = partsOf(target); }
    else if (q.imgOpts) { kind = 'pictures'; many = Array.prototype.slice.call(document.querySelectorAll('.bk-tile')).map(function (k) { return k.parentElement; }); target = many[0]; }
    else if (q.frac) { kind = 'fraction'; target = document.querySelector('.bk-frac input'); }
    else if (q.type === 'numeric') { kind = 'number'; target = document.querySelector('[data-kb-field="1"] input'); }
    else if (q.type === 'single' || q.type === 'multi' || q.type === 'explain') { kind = 'choose'; many = Array.prototype.slice.call(document.querySelectorAll('.def-opt')); target = many[0]; }
    if (!kind || !target) return stopCue();
    var seen = {}; try { seen = JSON.parse(localStorage.getItem('grBkCues') || '{}'); } catch (e) {}
    if (seen[kind]) return stopCue();
    if (cue.on && cue.on.kind === kind && cue.on.q === q.id) return;
    stopCue();
    setTimeout(function () {
      var r = target.getBoundingClientRect(); if (!r.width) return;
      var hint = document.createElement('div'); hint.className = 'bk-hint'; hint.innerHTML = HAND;
      /* the hand visits every part (spread out when there are many), so it never points at the answer alone */
      var list = [target], k = 0;
      if (many && many.length > 1) { list = many.length <= 6 ? many.slice() : [0, 1, 2, 3].map(function (j) { return many[Math.round(j * (many.length - 1) / 3)]; }); }
      var place = function (el) { var b = el.getBoundingClientRect(); hint.style.left = (b.left + b.width / 2) + 'px'; hint.style.top = (b.top + b.height / 2) + 'px'; };
      place(list[0]); document.body.appendChild(hint);
      var timer = setInterval(function () { k = (k + 1) % list.length; place(list[k]); }, 1600);
      var stop = function () { clearInterval(timer); hint.remove(); document.removeEventListener('pointerdown', stopAndSave, true); document.removeEventListener('keydown', stopAndSave, true); cue.on = null; };
      var stopAndSave = function () { seen[kind] = 1; try { localStorage.setItem('grBkCues', JSON.stringify(seen)); } catch (e) {} stop(); };
      document.addEventListener('pointerdown', stopAndSave, true); document.addEventListener('keydown', stopAndSave, true);
      cue.on = { kind: kind, q: q.id, stop: stop };
    }, 900);
    cue.on = { kind: kind, q: q.id, stop: function () {} };
  }
  function stopCue() { if (cue.on && cue.on.stop) cue.on.stop(); cue.on = null; }

  window.GRBooks = { reset: function () { try { localStorage.removeItem('grBkCues'); } catch (e) {} }, keys: keysOf, parts: function () { return partsOf(figSvg()); } };
  boot();
})();
