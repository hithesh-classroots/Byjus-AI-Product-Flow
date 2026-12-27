/* Guided Retry, Mock C: one move between forms (On your own, Step by step, See it done).
   Before the page changes, every piece is measured where it stands. Once the new form is drawn (before it is painted):
   - a piece on both sides glides from its old place to its new one (the bottom buttons, the question);
   - the red strip grows into the step's card (pink to white) when Step by step opens from it;
   - a new piece arrives once: the step list from the left, the answers from the right, On your own's answers rising in;
   - a piece that goes fades where it stood (a copy of it, as the page has already removed it).
   The picture is left to the books board, which glides it from its old place on its own. */
(function () {
  var EASE = 'cubic-bezier(.65,0,.25,1)', OUT = 'cubic-bezier(.2,.8,.2,1)', MOVE = 700;
  function reduced() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function seen(e) { for (var n = e; n && n.nodeType === 1; n = n.parentElement) { var c = getComputedStyle(n); if (c.display === 'none' || c.visibility === 'hidden' || +c.opacity < 0.05) return false; } var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }
  function scale() { var z = document.getElementById('qsDesign'); return z && z.offsetWidth ? (z.getBoundingClientRect().width / z.offsetWidth) || 1 : 1; }
  function btn(slot) { var s = document.querySelector('[data-gr="' + slot + '"]'); if (!s) return null; var b = [].filter.call(s.querySelectorAll('button'), seen)[0]; return b || null; }
  function form() { if (document.getElementById('seeCard')) return 'see'; if (document.getElementById('vhBox')) return 'steps'; return 'own'; }
  var PIECES = {
    pri: function () { return btn('pri'); },
    sec: function () { return btn('sec'); },
    strip: function () { return document.getElementById('qsFbBox'); },
    card: function () { return document.querySelector('.gr-card'); },
    rail: function () { return document.querySelector('#vhBox .vh-fade'); },
    side: function () { var s = document.querySelector('.gr-in2'); return s && s.querySelector('button, input, [data-vhbox], #bkXpCtl > *') ? s : null; },
    pic: function () { return document.getElementById('qsFigCard'); },
    seeCol: function () { var c = document.getElementById('seeCard'); return c ? c.querySelector('.see-chips, .see-say') && c : null; }
  };
  function snap() {
    var S = { form: form(), sc: scale(), p: {} };
    for (var k in PIECES) { var e = PIECES[k](); if (!e || !seen(e)) continue;
      var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      S.p[k] = { el: e, r: { left: r.left, top: r.top, width: r.width, height: r.height }, text: e.textContent.replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, clone: k === 'seeCol' ? null : e.cloneNode(true) }; }
    var v = window.__TR && window.__TR._vh ? window.__TR._vh() : {}; S.draw = drawing(); S.step = v.step; S.sub = !!(window.__TR && window.__TR.state.qsSubmitted);
    return S;
  }
  /* a copy of a piece that has gone, where it stood, scaled as the page is */
  function ghost(P, sc) {
    var w = document.createElement('div'), r = P.r;
    w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + (r.width / sc) + 'px;height:' + (r.height / sc) + 'px;transform-origin:0 0;transform:scale(' + sc + ');pointer-events:none;z-index:60;';
    var c = P.clone; c.removeAttribute('id'); [].forEach.call(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    c.style.position = 'absolute'; c.style.inset = '0'; c.style.margin = '0'; c.style.width = '100%'; c.style.height = '100%'; c.style.animation = 'none';
    [].forEach.call(c.querySelectorAll('*'), function (x) { x.style.animation = 'none'; });
    w.appendChild(c); document.body.appendChild(w); return w;
  }
  function leave(P, sc, dx) {
    if (!P || !P.clone) return; var g = ghost(P, sc);
    var a = g.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: (dx || 0) + 'px 0' }], { duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
    a.onfinish = function () { g.remove(); }; setTimeout(function () { g.remove(); }, 900);
  }
  function arrive(e, from, delay, dur) { if (!e) return; e.animate([from, { opacity: 1, translate: '0 0', scale: '1' }], { delay: delay || 0, duration: dur || 560, easing: OUT, fill: 'backwards' }); }
  /* a piece that stays: from where it was to where it is (translate only: its size is its own) */
  function glide(e, r0, sc, dur) {
    if (!e || !r0) return; var r = e.getBoundingClientRect(), dx = (r0.left + r0.width / 2) - (r.left + r.width / 2), dy = (r0.top + r0.height / 2) - (r.top + r.height / 2);
    if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
    e.animate([{ translate: (dx / sc) + 'px ' + (dy / sc) + 'px' }, { translate: '0 0' }], { duration: dur || MOVE, easing: EASE });
  }
  /* the strip becomes the card: the card starts at the strip's place and size, pink, and grows into its own */
  function grow(card, S, sc) {
    var r = card.getBoundingClientRect(), s = S.r, kx = s.width / r.width, ky = s.height / r.height;
    var tx = (s.left - r.left) / sc, ty = (s.top - r.top) / sc, bg = getComputedStyle(card).backgroundColor;
    card.style.transformOrigin = '0 0';
    var a = card.animate([{ transform: 'translate(' + tx + 'px,' + ty + 'px) scale(' + kx + ',' + ky + ')', backgroundColor: S.bg, boxShadow: 'none', borderRadius: '12px' },
                          { transform: 'none', backgroundColor: bg, borderRadius: '18px' }], { duration: MOVE + 60, easing: EASE });
    a.onfinish = a.oncancel = function () { card.style.transformOrigin = ''; };
    [].forEach.call(card.children, function (c) { c.animate([{ opacity: 0 }, { opacity: 1 }], { delay: MOVE - 220, duration: 320, easing: 'ease-out', fill: 'backwards' }); });
  }
  function ownAnswers() {
    var q = '#qsBody [data-kb-field], #qsBody .def-opt, #qsBody .bk-frac, #qsBody .pq-pad';
    return [].filter.call(document.querySelectorAll(q), seen);
  }
  function play(S) {
    var sc = scale(), to = form(), from = S.form, N = {};
    for (var k in PIECES) { var e = PIECES[k](); N[k] = e && seen(e) ? e : null; }
    var P = S.p;
    /* the bottom buttons: the same slot glides if it moved; a new label fades in over the old one */
    ['pri', 'sec'].forEach(function (k) {
      var o = P[k], n = N[k];
      if (o && n) { glide(n, o.r, sc, 420); if (o.text !== n.textContent.replace(/\s+/g, ' ').trim()) { leave(o, sc, 0); arrive(n, { opacity: 0 }, 60, 300); } }
      else if (o && !n) leave(o, sc, 0);
      else if (!o && n) arrive(n, { opacity: 0, translate: '0 8px' }, 200, 360);
    });
    /* the red strip says something new: it takes its new width smoothly and its words fade in */
    if (P.strip && N.strip && P.strip.text !== N.strip.textContent.replace(/\s+/g, ' ').trim()) {
      var r1 = N.strip.getBoundingClientRect();
      if (Math.abs(r1.width - P.strip.r.width) > 2) N.strip.animate([{ width: (P.strip.r.width / sc) + 'px' }, { width: (r1.width / sc) + 'px' }], { duration: 420, easing: EASE });
      [].forEach.call(N.strip.children, function (c) { c.animate([{ opacity: 0 }, { opacity: 1 }], { delay: 120, duration: 300, easing: 'ease-out', fill: 'backwards' }); });
    }
    if (from === to) {   /* a step changed inside Step by step, or the strip changed: only what goes and what comes */
      if (P.side && !N.side) leave(P.side, sc, 24);
      if (P.strip && !N.strip) leave(P.strip, sc, 0);
      if (N.strip && !P.strip) arrive(N.strip, { opacity: 0, translate: '0 10px' }, 0, 380);
      return;
    }
    /* what goes */
    if (P.rail && !N.rail) leave(P.rail, sc, -40);
    if (P.side && !N.side) leave(P.side, sc, 32);
    if (P.card && !N.card) leave(P.card, sc, 0);
    /* what comes */
    if (N.card && !P.card) { if (P.strip && from === 'own') grow(N.card, P.strip, sc); else arrive(N.card, { opacity: 0, scale: '.97' }, 120, 520); }
    if (N.rail && !P.rail) arrive(N.rail, { opacity: 0, translate: '-40px 0' }, 160, 620);
    if (N.side && !P.side) arrive(N.side, { opacity: 0, translate: '48px 0' }, 300, 600);
    if (to === 'own') ownAnswers().forEach(function (e, i) { arrive(e, { opacity: 0, translate: '0 14px' }, 260 + i * 50, 520); });
  }
  /* the picture's guard: for a while after a change, the drawing on screen is watched each frame, before it is painted.
     If it lands somewhere new in one frame (the page settling its layout over a few frames, or moving it aside for the answers)
     and nothing is gliding it already, it is glided there from where it was: it never jumps. */
  function drawing() { var best = null, ba = 0;
    [].forEach.call(document.querySelectorAll('#qsFigBox svg.cc-figure'), function (s) { var r = s.getBoundingClientRect(), a = r.width * r.height; if (a > ba && seen(s)) { best = s; ba = a; } });
    if (!best) return null; var r = best.getBoundingClientRect(); return { el: best, r: { left: r.left, top: r.top, width: r.width, height: r.height } }; }
  /* something already moves the drawing: an animation on the drawing itself or on a box it sits in (the board's own glide) */
  function gliding(fig, svg) { var chain = []; for (var e = svg; e; e = e.parentElement) { chain.push(e); if (e === fig) break; }
    return chain.some(function (el) { return el.getAnimations().some(function (a) { if (a.playState !== 'running') return false;
      try { var k = a.effect.getKeyframes()[0] || {}; return 'transform' in k || 'translate' in k || 'scale' in k; } catch (e) { return false; } }); }); }
  var GUARD = 0, MO = null;
  function guard(ms, start) {
    var until = performance.now() + (ms || 1000), prev = start || drawing(), id = ++GUARD;
    /* checked when the page changes (before that change is painted) and each frame */
    var check = function () {
      if (id !== GUARD) return; var fig = document.getElementById('qsFigCard'), box = document.getElementById('qsFigBox'), d = drawing();
      /* a new board that glides in on its own (it leaves a ghost where the old one stood, or is moving already) is left to do so */
      var own = d && prev && d.el !== prev.el && (document.querySelector('body > .bk-ghost') || gliding(fig, d.el));
      if (fig && box && d && prev && !own) {
        var sc = scale(), a = prev.r, b = d.r, dx = (a.left + a.width / 2) - (b.left + b.width / 2), dy = (a.top + a.height / 2) - (b.top + b.height / 2), k = b.width ? a.width / b.width : 1;
        if (Math.abs(dx) / sc > 100 || Math.abs(dy) / sc > 100 || Math.abs(k - 1) > 0.25) {
          var B = box.getBoundingClientRect(), ox = (b.left + b.width / 2 - B.left) / sc, oy = (b.top + b.height / 2 - B.top) / sc;
          box.getAnimations().forEach(function (x) { if (x.id === 'grGuard') { try { x.commitStyles(); } catch (e) {} x.cancel(); } });
          var t0 = (box.style.translate || '0px 0px').split(' ').map(parseFloat); box.style.translate = ''; box.style.scale = '';
          box.style.transformOrigin = ox + 'px ' + oy + 'px';
          var an = box.animate([{ translate: ((t0[0] || 0) + dx / sc) + 'px ' + ((t0[1] || 0) + dy / sc) + 'px', scale: String(k) }, { translate: '0px 0px', scale: '1' }], { duration: 600, easing: EASE });
          an.id = 'grGuard'; an.onfinish = function () { box.style.transformOrigin = ''; };
          d = drawing() || d;
        }
      }
      prev = d || prev;
    };
    var tick = function () { if (id !== GUARD) return; check(); if (performance.now() < until) requestAnimationFrame(tick); else if (MO) { MO.disconnect(); MO = null; } };
    if (MO) MO.disconnect();
    if (window.MutationObserver) { MO = new MutationObserver(check); MO.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'class'] }); }
    /* sizes settle after layout, before paint: a resize is seen then too */
    if (window.ResizeObserver) { var ro = new ResizeObserver(check), f0 = document.getElementById('qsFigCard'), g0 = document.getElementById('qsFigBox');
      if (f0) ro.observe(f0); if (g0) ro.observe(g0); if (prev && prev.el) ro.observe(prev.el); setTimeout(function () { ro.disconnect(); }, ms || 1000); }
    requestAnimationFrame(tick);
  }
  function attach(T) {
    if (T.__grMorph) return; T.__grMorph = true;
    var set = T.setState, pend = null;
    T.setState = function (p, cb) {
      if (!pend && !reduced() && document.getElementById('qsDesign')) {
        var hit = typeof p === 'function' || (p && ('vh' in p || 'see' in p || 'qsSubmitted' in p || 'qsHintFor' in p));
        if (hit) { var S = snap(), tries = 0; pend = S;
          var check = function () {
            var f = form(), v = T._vh ? T._vh() : {}, changed = f !== S.form || (f === 'steps' && v.step !== S.step) || !!T.state.qsSubmitted !== S.sub;
            if (changed) { pend = null; try { play(S); } catch (e) { if (window.console) console.warn('gr-morph', e); } guard(1100, S.draw); return; }
            if (++tries < 3) requestAnimationFrame(check); else pend = null; };
          requestAnimationFrame(check); } }
      return set.call(this, p, cb);
    };
  }
  (function boot() { var T = window.__TR; if (!T || !T.setState) return setTimeout(boot, 120); attach(T); })();
  window.GRMorph = { snap: snap, play: play, form: form };
})();
