/* Guided Retry (beta): Vyom in the centre at the end of a set, and again after the lesson.
   No score anywhere: what went well, what to learn, and one big button.
   End of a set: the lesson starts by itself after 10 seconds (a 3-2-1 count shows from 5 seconds),
   unless the child taps anything first. After the lesson: try the same set again, or go on to the next one. */
(function () {
  'use strict';
  var GOOD = { bg: '#ebfbee', ink: '#2b8a3e', ic: 'ti-circle-check' }, LEARN = { bg: '#f3f0ff', ink: '#5f3dc4', ic: 'ti-bulb' };
  var dark = /Dark/.test(decodeURIComponent(location.pathname)) && (function () { try { return localStorage.getItem('byjusTheme') === 'dark'; } catch (e) { return false; } })();
  if (dark) { GOOD = { bg: 'rgba(64,192,87,.16)', ink: '#8ce99a', ic: 'ti-circle-check' }; LEARN = { bg: 'rgba(163,133,250,.18)', ink: '#c5b3ff', ic: 'ti-bulb' }; }

  function boot() {
    var T = window.__TR;
    if (!T || !T.state || typeof T._qsEndSet !== 'function') return setTimeout(boot, 150);
    if (T.__vy) return; T.__vy = true;
    T._vyRedo = {};   /* set number -> how many were right before the redo */

    function name() { return T.props.studentName || 'Aarav'; }
    function rangeOf(n) { return T._qsSets()[n]; }
    function tally(n) {
      var r = rangeOf(n), mk = T.state.qsMarks || [], Q = T.QSET, k = 0, good = {}, learn = {};
      for (var i = r[0]; i <= r[1]; i++) {
        var ok = mk[i] && mk[i].correct, t = (Q[i] && Q[i].topic) || 'This chapter';
        if (ok) k++; if (ok) good[t] = (good[t] || 0) + 1; else learn[t] = 1;
      }
      Object.keys(learn).forEach(function (t) { delete good[t]; });
      return { k: k, n: r[1] - r[0] + 1, good: Object.keys(good), learn: Object.keys(learn) };
    }
    function chips(t) {
      var c = [];
      t.good.slice(0, 2).forEach(function (x, j) { c.push(Object.assign({ key: 'g' + j, t: x }, GOOD)); });
      t.learn.slice(0, 2).forEach(function (x, j) { c.push(Object.assign({ key: 'l' + j, t: x }, LEARN)); });
      return c;
    }

    /* ---- the countdown: from 5 s a 3-2-1 shows, at 10 s the main button goes by itself ---- */
    function stopCount() {
      clearTimeout(T._vyT1); clearInterval(T._vyT2); clearTimeout(T._vyT3);
      document.removeEventListener('pointerdown', T._vyStopper, true); document.removeEventListener('keydown', T._vyStopper, true);
      if (T.state.vyCount) T.setState({ vyCount: 0 });
    }
    function startCount(go) {
      stopCount();
      T._vyT1 = setTimeout(function () {
        var c = 3; T.setState({ vyCount: c });
        T._vyT2 = setInterval(function () { c--; if (c >= 1) T.setState({ vyCount: c }); }, 5000 / 3);
        T._vyT3 = setTimeout(function () { stopCount(); go(); }, 5000);
      }, 5000);
      /* any tap or key press by the child stops the count (the buttons still do what they say) */
      T._vyStopper = function () { stopCount(); };
      setTimeout(function () { document.addEventListener('pointerdown', T._vyStopper, true); document.addEventListener('keydown', T._vyStopper, true); }, 400);
    }

    /* Vyom flies from his dock to the centre slot. The stage is drawn scaled, so screen distances are turned back
       into the page's own pixels before moving him. */
    T._vyomToSlot = function () {
      try {
        var el = document.querySelector('#dockSlot'), dst = document.querySelector('#brVyomSlot');
        if (!el || !dst) return;
        el.style.transition = 'none'; el.style.transform = ''; void el.offsetWidth;
        var a = el.getBoundingClientRect(), c = dst.getBoundingClientRect(), k = a.width / (el.offsetWidth || a.width);
        var sc = c.width / a.width, dx = ((c.left + c.width / 2) - (a.left + a.width / 2)) / k, dy = ((c.top + c.height / 2) - (a.top + a.height / 2)) / k;
        el.style.zIndex = '60'; void el.offsetWidth;
        el.style.transition = 'transform .9s cubic-bezier(.34,1.2,.5,1)';
        el.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ')';
        T._vyomAway = true;
      } catch (e) {}
    };

    /* while Vyom is in the centre, his "Take help" pill at the dock has no one beside it: fade it out */
    function pill(on) {
      ['#dockPill', '#chatScroll'].forEach(function (q) {
        var el = document.querySelector(q); if (!el) return;
        el.style.transition = 'opacity .3s ease'; el.style.opacity = on ? '' : '0'; el.style.pointerEvents = on ? '' : 'none';
      });
    }

    function show(vb) {
      /* 30 Dec: the last question fades where it stands (it was cut in one frame), then the screen comes in */
      var D = document.getElementById('qsDesign'), kids = D ? [].slice.call(D.children) : [], fades = [];
      kids.forEach(function (k) { try { fades.push(k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' })); } catch (e) {} });
      setTimeout(function () {
        T.setState({ qsBreak: true, vyBr: vb, vyCount: 0, calcOpen: false, qsKb: false, qsRevisit: false, qsQueue: [] }, function () {
          fades.forEach(function (f) { try { f.cancel(); } catch (e) {} });
          pill(false);
          setTimeout(function () { try { T._vyomToSlot(); } catch (e) {} }, 320);
        });
      }, kids.length ? 300 : 0);
      if (vb.say) T._beat('max', function () { T._speak(vb.say, 'max'); }, 700);
    }
    function hide(then) {
      stopCount();
      try { T._vyomHome(); } catch (e) {}
      setTimeout(function () { pill(true); T.setState({ vyBr: null }, then); }, 420);
    }

    /* ---- end of a set ---- */
    T._qsEndSet = function () {
      var S = T._qsSets(), n = T.state.qsSet || 0;
      if (n >= S.length - 1) { T._qsFinish(); return; }
      var t = tally(n), all = t.k === t.n, most = t.k / t.n >= 0.7, redo = T._vyRedo[n], nm = name();
      var vb = { mode: 'set', n: n, chips: chips(t) };
      if (redo != null) {   /* second time through, after the lesson */
        delete T._vyRedo[n];
        var better = t.k > redo;
        vb.title = all ? 'You got them all this time!' : better ? 'Look at that! Much better.' : 'Good try, ' + nm + '!';
        vb.sub = better || all ? 'The lesson helped. On to set ' + (n + 2) + '!' : 'These take practice. Set ' + (n + 2) + ' will help too.';
        vb.main = { label: 'Go to set ' + (n + 2), ic: 'ti-arrow-right', go: function () { hide(function () { T._qsStartSet(n + 1); }); } };
        vb.alt = null; vb.auto = true;
      } else if (all) {
        vb.title = 'Wow, ' + nm + '! You got them all!';
        vb.sub = 'Set ' + (n + 1) + ' was easy for you. Ready for set ' + (n + 2) + '?';
        vb.main = { label: 'Go to set ' + (n + 2), ic: 'ti-arrow-right', go: function () { hide(function () { T._qsStartSet(n + 1); }); } };
        vb.alt = null; vb.auto = true;
      } else {
        vb.title = most ? 'Great work, ' + nm + '!' : 'You worked hard, ' + nm + '!';
        vb.sub = most ? 'One thing was a little tricky. A short lesson will make it easy.' : 'Some were tricky. Let’s learn them together. It’s short!';
        vb.main = { label: 'Learn it now', ic: 'ti-player-play-filled', go: function () { learn(n); } };
        vb.alt = { label: 'Skip, go to set ' + (n + 2), go: function () { hide(function () { T._qsStartSet(n + 1); }); } };
        vb.auto = true;
      }
      vb.say = vb.title + ' ' + vb.sub;
      show(vb);
      if (vb.auto) startCount(function () { if (T.state.vyBr === vb) vb.main.go(); });
    };

    function learn(n) {
      stopCount();
      try { T._vyomHome(); } catch (e) {}
      setTimeout(function () {
        pill(true);
        T.setState({ vyBr: null });
        T._lessonStart(n);
        T._retryBy = {};   /* the whole set comes back after the lesson, so no single questions are carried over */
      }, 450);
    }

    /* ---- back from the lesson ---- */
    T._lessonEnd = function () {
      var L = T._lesson; if (!L) return; T._lesson = null;
      var n = L.set - 1;
      T._qsResumeMs = L.ms;
      var vb = { mode: 'after', n: n, chips: [] };
      vb.title = 'Good job learning that!';
      vb.sub = 'Now let’s see how it helps. Try the set ' + (n + 1) + ' questions again?';
      vb.main = { label: 'Try set ' + (n + 1) + ' again', ic: 'ti-refresh', go: function () { redo(n); } };
      vb.alt = { label: 'Take me to set ' + (n + 2) + ' instead', go: function () { hide(function () { T._qsStartSet(n + 1); }); } };
      vb.say = vb.title + ' ' + vb.sub;
      /* 30 Dec: the way back from the lesson happens behind one soft veil. Before, practice opened on set 1's first question, then the
         saved answers came back, then the old break screen showed empty for half a second, and only then this screen. Now the room is
         switched and this screen set in the same moment, under the veil, and the veil lifts onto it */
      veil(true, function () {
        T.go(T.IDX.qset);
        T.setState(Object.assign({}, L.snap, { qsBreak: true, pops: [], vyBr: vb, vyCount: 0, calcOpen: false, qsKb: false, qsRevisit: false, qsQueue: [] }), function () {
          pill(false);
          setTimeout(function () { veil(false); setTimeout(function () { try { T._vyomToSlot(); } catch (e) {} }, 160); }, 360);
          T._beat('max', function () { T._speak(vb.say, 'max'); }, 900);
          startCount(function () { if (T.state.vyBr === vb) vb.main.go(); });   /* 5 s with no answer: the set comes again by itself */
        });
      });
    };
    /* a veil in the page's own colour over the whole room, faded in and out */
    function veil(on, then) {
      var v = document.getElementById('grVeil');
      if (!v) { v = document.createElement('div'); v.id = 'grVeil';
        v.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none;opacity:0;transition:opacity .22s ease;background:' + (dark ? '#14121c' : 'linear-gradient(180deg,#f1edfd,#faf8f4)') + ';';
        document.body.appendChild(v); }
      v.style.pointerEvents = on ? 'auto' : 'none'; void v.offsetWidth;
      v.style.transition = on ? 'opacity .22s ease' : 'opacity .34s ease'; v.style.opacity = on ? '1' : '0';
      if (then) setTimeout(then, on ? 240 : 360);
    }
    function redo(n) {
      var r = rangeOf(n), t = tally(n), mk = (T.state.qsMarks || []).slice(), sv = Object.assign({}, T.state.qsSaved || {});
      T._vyRedo[n] = t.k;
      for (var i = r[0]; i <= r[1]; i++) { mk[i] = null; delete sv[i]; }
      var sk = (T.state.qsSkipped || []).filter(function (x) { return x < r[0] || x > r[1]; });
      hide(function () { T.setState({ qsMarks: mk, qsSaved: sv, qsSkipped: sk }, function () { T._qsStartSet(n); }); });
    }

    /* ---- the screen's values; the old scored break stays hidden on these pages ---- */
    var rv = T.renderVals.bind(T);
    T.renderVals = function () {
      var o = rv(), vb = T.state.vyBr, on = !!vb && T.state.step === T.IDX.qset && !T.state.qsDone;
      o.vyBrOn = on;
      if (!on) return o;
      o.qsShowBreak = false;
      o.vyBrCel = vb.mode === 'set';   /* the end of a set: the sparks too */
      o.vyBrTitle = vb.title; o.vyBrSub = vb.sub; o.vyBrChips = vb.chips || [];
      o.vyBrMainLabel = vb.main.label; o.vyBrMainIc = vb.main.ic; o.vyBrMain = function () { stopCount(); vb.main.go(); };
      o.vyBrHasAlt = !!vb.alt; o.vyBrAltLabel = vb.alt ? vb.alt.label : ''; o.vyBrAlt = function () { stopCount(); if (vb.alt) vb.alt.go(); };
      o.vyBrCountOn = !!T.state.vyCount; o.vyBrCount = String(T.state.vyCount || '');
      return o;
    };
    try { T.forceUpdate(); } catch (e) {}
  }
  boot();
})();
