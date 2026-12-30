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
    words: function () { return document.querySelector('.gr-card .gr-in'); },
    chips: function () { return document.querySelector('#seeCard .see-chips'); },
    rail: function () { return document.querySelector('#vhBox .vh-fade'); },
    side: function () { var s = document.querySelector('.gr-in2'); return s && s.querySelector('button, input, [data-vhbox], #bkXpCtl > *') ? s : null; },
    pic: function () { return document.getElementById('qsFigCard'); },
    seeCol: function () { var c = document.getElementById('seeCard'); return c ? c.querySelector('.see-chips, .see-say') && c : null; }
  };
  /* the step list's rows; the current one is the row with the white tile */
  function rows() { return [].slice.call(document.querySelectorAll('#vhBox .vh-fade button[data-row]')); }   /* sub-steps sit inside their part's enclosure (30 Dec) */
  function isCur(b) { if (b.hasAttribute('data-cur')) return b.getAttribute('data-cur') === '1'; var c = (b.style.background || b.style.backgroundColor || '').replace(/\s/g, '').toLowerCase(); return c === '#ffffff' || c === '#fff' || c === 'rgb(255,255,255)' || c === 'white'; }
  /* T.2 / T.3 (layout rules): inside Step by step only what changes moves */
  function stepMove(S, sc, tries) {
    var P = S.p, R1 = rows(), oldI = -1, newI = -1;
    S.rows.forEach(function (o, i) { if (o.cur) oldI = i; });
    R1.forEach(function (b, i) { if (isCur(b)) newI = i; });
    if (!tries) {
      /* the form's label and border flash belong to a change of form, not of step */
      [].forEach.call(document.querySelectorAll('.gr-lab, .gr-fx'), function (e) { e.getAnimations().forEach(function (a) { try { a.finish(); } catch (x) {} }); });
      words(P, sc);
    }
    /* the step list draws its new current row a frame or two after the step changes: wait for it */
    if (oldI >= 0 && newI === oldI && (tries || 0) < 8) { requestAnimationFrame(function () { stepMove(S, sc, (tries || 0) + 1); }); return; }
    var nb = newI >= 0 ? R1[newI] : null;
    var crossing = nb && oldI >= 0 && oldI !== newI && S.rows[oldI] && S.rows[oldI].par && S.rows[oldI].par !== nb.parentElement;
    if (crossing) {
      /* 30 Dec: the step moves out of (or into) a part's box as the box folds or opens: the rows below are moving, so no tile
         flies (it landed where the row had been, then jumped). The new step's card rises into place as the fold settles */
      var cs0 = getComputedStyle(nb), bg0 = nb.style.background || cs0.backgroundColor, bc0 = nb.style.borderColor || cs0.borderTopColor;
      nb.animate([{ backgroundColor: 'rgba(255,255,255,0)', borderColor: 'transparent', transform: 'translateY(6px)' }, { backgroundColor: bg0, borderColor: bc0, transform: 'none' }], { delay: 220, duration: 380, easing: OUT, fill: 'backwards' });
      /* the step left lets its card go in place (it dropped in one frame) */
      var ob0 = R1[oldI]; if (ob0 && S.rows[oldI].bg) { var c1 = getComputedStyle(ob0); ob0.animate([{ backgroundColor: S.rows[oldI].bg, borderColor: S.rows[oldI].bc }, { backgroundColor: c1.backgroundColor, borderColor: c1.borderTopColor }], { duration: 260, easing: 'ease-out' }); }
      var ic0 = R1[oldI] && R1[oldI].querySelector('.ti-check');
      if (ic0) ic0.animate([{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: 120, duration: 320, easing: OUT, fill: 'backwards' });
    } else if (nb && oldI >= 0 && oldI !== newI && S.rows[oldI]) {
      /* T.3: the white tile glides down to the next row on its own, with nothing on it (600 ms) */
      var o = S.rows[oldI].r, r = nb.getBoundingClientRect(), cs = getComputedStyle(nb), rail = nb.parentElement, L = rail.getBoundingClientRect();
      /* the tile goes behind the rows (inside the list, under every row's words and dot), in the list's own px */
      var u = function (x) { return x / sc; };
      if (getComputedStyle(rail).position === 'static') rail.style.position = 'relative';
      var t = document.createElement('div'); t.setAttribute('aria-hidden', 'true'); t.className = 'gr-tile';
      t.style.cssText = 'position:absolute;left:' + u(o.left - L.left) + 'px;top:' + u(o.top - L.top) + 'px;width:' + u(o.width) + 'px;height:' + u(o.height) + 'px;border-radius:12px;box-sizing:border-box;background:' + (nb.style.background || cs.backgroundColor) + ';border:' + (nb.style.border || 'none') + ';box-shadow:' + cs.boxShadow + ';pointer-events:none;z-index:0;';
      rail.insertBefore(t, rail.firstChild);
      [].forEach.call(R1, function (b) { if (getComputedStyle(b).zIndex === 'auto') b.style.zIndex = '1'; });
      /* the tile follows the row as it lands (30 Dec): a row that moves while the tile flies (a part's box opening above it) is met where it is */
      var x0 = u(o.left - L.left), y0 = u(o.top - L.top), t0 = performance.now(), ez = function (k) { return 1 - Math.pow(1 - k, 3); };
      (function fly() { if (!t.isConnected) return; var k = Math.min(1, (performance.now() - t0) / 600), e = ez(k), L2 = rail.getBoundingClientRect(), r2 = nb.getBoundingClientRect();
        var x1 = u(r2.left - L2.left), y1 = u(r2.top - L2.top);
        t.style.left = (x0 + (x1 - x0) * e) + 'px'; t.style.top = (y0 + (y1 - y0) * e) + 'px'; t.style.width = (u(o.width) + (u(r2.width) - u(o.width)) * e) + 'px'; t.style.height = (u(o.height) + (u(r2.height) - u(o.height)) * e) + 'px';
        if (k < 1) requestAnimationFrame(fly); else t.remove(); })();
      setTimeout(function () { t.remove(); }, 1200);
      nb.animate([{ backgroundColor: 'rgba(255,255,255,0)', borderColor: 'transparent', boxShadow: 'none' }, { backgroundColor: 'rgba(255,255,255,0)', borderColor: 'transparent', boxShadow: 'none', offset: .99 }, { backgroundColor: nb.style.background || cs.backgroundColor, borderColor: nb.style.borderColor || cs.borderTopColor }], { duration: 600 });
      /* once it lands, the step's number turns purple */
      var d1 = nb.querySelector('span'); if (d1 && S.rows[newI] && S.rows[newI].dot) d1.animate([{ backgroundColor: S.rows[newI].dot, color: '#868e96' }, { backgroundColor: getComputedStyle(d1).backgroundColor, color: getComputedStyle(d1).color }], { delay: 600, duration: 260, easing: 'ease-out', fill: 'backwards' });
      /* the finished step's number gives way to a tick, drawn on its dot */
      var ob = R1[oldI], ic = ob && ob.querySelector('.ti-check');
      if (ic) ic.animate([{ transform: 'scale(.2) rotate(-40deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { delay: 200, duration: 320, easing: OUT, fill: 'backwards' });
    } else if (nb && oldI < 0) {
      /* T.2: step 1 becomes current: its white tile settles in behind the row (520 ms) */
      nb.animate([{ backgroundColor: 'rgba(255,255,255,0)', boxShadow: 'none', transform: 'scale(.96)' }, { backgroundColor: 'rgb(255,255,255)', boxShadow: getComputedStyle(nb).boxShadow, transform: 'none' }], { duration: 520, easing: OUT });
    }
  }
  /* T.5 (layout rules): See it done, card to card. The part being read lights up in the question; the card's number
     lifts out of those words and flies into its new tile (700 ms, the morph curve). Nothing else of the form replays. */
  function seeMove(S, sc, tries) {
    if (!tries) [].forEach.call(document.querySelectorAll('.gr-lab, .gr-fx'), function (e) { e.getAnimations().forEach(function (a) { try { a.finish(); } catch (x) {} }); });
    var hero = document.querySelector('#seeCard .see-hero');
    var ch = document.querySelector('#seeCard .see-chips');
    if (hero && S.p.chips && (!ch || !seen(ch))) { heroIn(S.p.chips, hero, sc); return; }
    var chip = document.querySelector('.see-chip-new'), num = chip && chip.querySelector('span'), q = document.getElementById('qsQText');
    var hl = q ? [].filter.call(q.querySelectorAll('span[style]'), function (e) { var b = e.style.background || e.style.backgroundColor; return b && b !== 'transparent' && !/rgba\(\d+, \d+, \d+, 0\)/.test(b) && e.textContent.trim(); }) : [];
    if ((!num || !hl.length) && (tries || 0) < 10) { requestAnimationFrame(function () { seeMove(S, sc, (tries || 0) + 1); }); return; }
    if (!num || !hl.length) return;
    var a = hl[0].getBoundingClientRect(), b = num.getBoundingClientRect(), cs = getComputedStyle(num);
    var fl = document.createElement('div'); fl.setAttribute('aria-hidden', 'true'); fl.textContent = num.textContent;
    fl.style.cssText = 'position:fixed;left:' + (a.left + Math.min(a.width, 60) / 2 - b.width / 2) + 'px;top:' + (a.top + a.height / 2 - b.height / 2) + 'px;width:' + b.width + 'px;height:' + b.height + 'px;display:grid;place-items:center;pointer-events:none;z-index:62;font-family:' + cs.fontFamily + ';font-weight:' + cs.fontWeight + ';font-size:' + cs.fontSize + ';color:' + cs.color + ';line-height:1;transform-origin:50% 50%;';
    document.body.appendChild(fl);
    var dx = b.left - parseFloat(fl.style.left), dy = b.top - parseFloat(fl.style.top);
    var m = fl.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 0 }, { transform: 'translate(0,-' + (14 * sc) + 'px) scale(1.15)', opacity: 1, offset: .2 }, { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(1)', opacity: 1 }], { duration: 700, easing: EASE, fill: 'forwards' });
    m.onfinish = m.oncancel = function () { fl.remove(); }; setTimeout(function () { fl.remove(); }, 1200);
    num.animate([{ opacity: 0 }, { opacity: 0, offset: .99 }, { opacity: 1 }], { duration: 700 });
  }
  /* T.6: the last card builds the answer. The tiles fade where they stand, one after another (260 ms, 60 apart);
     the answer arrives in their space and settles at hero size (600 ms); then Mock C's border flash plays once round it. */
  function heroIn(P, hero, sc) {
    var g = ghost(P, sc), kids = g.firstChild ? [].slice.call(g.firstChild.children) : [];
    kids.forEach(function (k, i) { k.animate([{ opacity: 1 }, { opacity: 0 }], { delay: i * 60, duration: 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }); });
    var out = kids.length * 60 + 260; setTimeout(function () { g.remove(); }, out + 100);
    var r = hero.getBoundingClientRect(), dy = (P.r.top - r.top) / sc;
    hero.animate([{ opacity: 0, transform: 'translateY(' + Math.max(0, dy) + 'px) scale(.86)' }, { opacity: 1, transform: 'none' }], { delay: out - 120, duration: 600, easing: OUT, fill: 'backwards' });
    if (getComputedStyle(hero).position === 'static') hero.style.position = 'relative';
    hero.style.overflow = 'hidden';
    hero.animate([{ boxShadow: 'inset 0 0 0 3px rgba(121,80,242,.55), 0 0 0 0 rgba(121,80,242,.35)' }, { boxShadow: 'inset 0 0 0 1px rgba(121,80,242,.12), 0 0 0 36px rgba(121,80,242,0)', offset: .7 }, { boxShadow: getComputedStyle(hero).boxShadow }], { delay: out + 480, duration: 1200, easing: 'ease-out', fill: 'backwards' });
    var sw = document.createElement('div'); sw.setAttribute('aria-hidden', 'true');
    sw.style.cssText = 'position:absolute;inset:0;pointer-events:none;background:linear-gradient(100deg,transparent 35%,rgba(255,255,255,.75) 50%,transparent 65%);transform:translateX(-110%);';
    hero.appendChild(sw);
    var a = sw.animate([{ transform: 'translateX(-110%)' }, { transform: 'translateX(110%)' }], { delay: out + 480, duration: 1000, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = a.oncancel = function () { sw.remove(); };
  }
  /* the instruction card's words change (review, 28 Dec): the old words fade 100 to 0 where they stand over WORDS ms; halfway through,
     the new ones start, rising 10 px as they fade 0 to 100 over the same WORDS ms. The half overlap ties the two lines together.
     The card itself stays still; nothing moves sideways and nothing blurs. */
  var WORDS = 360;
  function words(P, sc) {
    var nw = document.querySelector('.gr-card .gr-in');
    if (!P.words || !nw || P.words.text === nw.textContent.replace(/\s+/g, ' ').trim()) return;
    if (P.words.clone) { var g = ghost(P.words, sc); g.style.zIndex = '61';
      var a = g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: WORDS, easing: 'ease', fill: 'forwards' });
      a.onfinish = function () { g.remove(); }; setTimeout(function () { g.remove(); }, 600); }
    nw.getAnimations().forEach(function (x) { try { x.cancel(); } catch (e) {} });
    nw.style.animation = 'none';
    nw.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { delay: WORDS / 2, duration: WORDS, easing: 'ease', fill: 'backwards' });
  }
  function snap() {
    var S = { form: form(), sc: scale(), p: {} };
    for (var k in PIECES) { var e = PIECES[k](); if (!e || !seen(e)) continue;
      var r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      S.p[k] = { el: e, r: { left: r.left, top: r.top, width: r.width, height: r.height }, text: e.textContent.replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, clone: k === 'seeCol' ? null : cloneSeen(e), type: TYPE.reduce(function (o, n) { o[n] = cs.getPropertyValue(n); return o; }, {}) }; }
    var v = window.__TR && window.__TR._vh ? window.__TR._vh() : {}; S.draw = drawing(); S.step = v.step; S.mode = v.mode; S.start0 = !!v.start0; var sv = (window.__TR && window.__TR.state.see) || {}; S.seeI = sv.intro ? -1 : (sv.i || 0); S.sub = !!(window.__TR && window.__TR.state.qsSubmitted);
    S.rows = rows().map(function (b) { var r = b.getBoundingClientRect(), d = b.querySelector('span'); return { r: { left: r.left, top: r.top, width: r.width, height: r.height }, cur: isCur(b), par: b.parentElement, bg: getComputedStyle(b).backgroundColor, bc: getComputedStyle(b).borderTopColor, dot: d ? getComputedStyle(d).backgroundColor : '' }; });
    return S;
  }
  /* what a piece takes from the card around it: a ghost hangs on <body>, so it is given these as they were, else it lays its words out afresh (left-aligned, broken into other lines) */
  var TYPE = ['text-align', 'font-family', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'word-spacing', 'color', 'text-wrap', 'white-space', 'text-transform', 'hyphens', 'overflow-wrap', 'word-break', 'direction'];
  /* a copy of a piece that has gone, where it stood, scaled as the page is */
  /* a copy as it is seen: a part already faded by an animation (Try it now fades the panel's pieces before it closes) stays faded in the
     copy (30 Dec: the copy showed them whole again, so the panel came back for a moment, then faded a second time) */
  function cloneSeen(e) { var c = e.cloneNode(true), a = [e].concat([].slice.call(e.querySelectorAll('*'))), b = [c].concat([].slice.call(c.querySelectorAll('*')));
    for (var i = 0; i < a.length && i < b.length; i++) { var o = +getComputedStyle(a[i]).opacity; if (o < 0.99) b[i].style.opacity = String(o); }
    var k = 1; for (var p = e.parentElement; p && p !== document.body; p = p.parentElement) k *= +getComputedStyle(p).opacity;   /* a fade on a parent counts too */
    if (k < 0.99) c.style.opacity = String(k * (+b[0].style.opacity || 1));
    return c; }
  function ghost(P, sc) {
    var w = document.createElement('div'), r = P.r;
    w.setAttribute('aria-hidden', 'true');
    w.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + (r.width / sc) + 'px;height:' + (r.height / sc) + 'px;transform-origin:0 0;transform:scale(' + sc + ');pointer-events:none;z-index:60;';
    var c = P.clone; c.removeAttribute('id'); [].forEach.call(c.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    if (P.type) for (var n in P.type) if (P.type[n]) c.style.setProperty(n, P.type[n]);
    c.style.position = 'absolute'; c.style.inset = '0'; c.style.margin = '0'; c.style.width = '100%'; c.style.height = '100%'; c.style.animation = 'none';
    [].forEach.call(c.querySelectorAll('*'), function (x) { x.style.animation = 'none'; });
    /* the page's styles are all written inside #qsDesign (#qsDesign .cc15-pad …): the copy keeps that scope, else a leaving keypad
       loses its key sizes and squashes into a strip of grey squares (29 Dec). The real #qsDesign comes first, so getElementById still finds it */
    var D = document.getElementById('qsDesign'); if (D) { var sk = document.createElement('div'); sk.id = 'qsDesign'; sk.className = D.className;
      sk.style.cssText = 'position:absolute;inset:0;'; var th = D.closest('[data-theme]'); if (th) sk.setAttribute('data-theme', th.getAttribute('data-theme'));
      var cs = getComputedStyle(D); for (var i = 0; i < cs.length; i++) { var n = cs[i]; if (n.indexOf('--') === 0) sk.style.setProperty(n, cs.getPropertyValue(n)); }
      sk.appendChild(c); w.appendChild(sk); } else w.appendChild(c);
    document.body.appendChild(w); return w;
  }
  function leave(P, sc, dx, dur) {
    if (!P || !P.clone) return; var g = ghost(P, sc);
    var a = g.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: (dx || 0) + 'px 0' }], { duration: dur || 260, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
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
    /* the answers may still be fading in with their row: only what is laid out counts */
    return [].filter.call(document.querySelectorAll(q), function (e) { var r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; });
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
      if (P.side && !N.side) leave(P.side, sc, 0, 180);   /* a step's answers go at once, in place: nothing of them lingers into the next step */
      if (P.strip && !N.strip) leave(P.strip, sc, 0);
      if (N.strip && !P.strip) arrive(N.strip, { opacity: 0, translate: '0 10px' }, 0, 380);
      if (to === 'steps') stepMove(S, sc);
      if (to === 'see') seeMove(S, sc);
      return;
    }
    /* what goes */
    if (P.rail && !N.rail) leave(P.rail, sc, -40);
    if (P.side && !N.side) leave(P.side, sc, 32);
    if (P.card && !N.card) leave(P.card, sc, 0);
    /* what comes */
    if (N.card && !P.card) { if (P.strip && from === 'own') grow(N.card, P.strip, sc); else arrive(N.card, { opacity: 0, scale: '.97' }, 120, 520); }
    /* T.1: the step list slides up into its column, its rows 40 ms apart */
    if (N.rail && !P.rail) rows().forEach(function (b, i) { arrive(b, { opacity: 0, translate: '0 18px' }, 160 + i * 40, 600); });
    if (N.side && !P.side) arrive(N.side, { opacity: 0, translate: '0 8px' }, 300, 420);
    if (to === 'own') ownAnswers().forEach(function (e, i) { arrive(e, { opacity: 0, translate: '0 14px' }, 260 + i * 50, 520); });
    /* T.7: back on your own, Mock C's border flash round row 2: a fresh start */
    if (to === 'own' && from !== 'own') { var body = document.getElementById('qsBody'), dz = document.getElementById('qsDesign');
      if (body && dz) { var B = body.getBoundingClientRect(), Z = dz.getBoundingClientRect(), fx = document.createElement('div');
        fx.className = 'gr-fx'; fx.setAttribute('aria-hidden', 'true');
        fx.style.cssText = 'position:absolute;inset:auto;left:' + ((B.left - Z.left) / sc) + 'px;top:' + ((B.top - Z.top) / sc) + 'px;width:' + (B.width / sc) + 'px;height:' + (B.height / sc) + 'px;z-index:3;animation-delay:.3s;';
        if (getComputedStyle(dz).position === 'static') dz.style.position = 'relative';
        dz.appendChild(fx); setTimeout(function () { fx.remove(); }, 1700); } }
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
  function guard(ms, start, sf, card0) {
    var until = performance.now() + (ms || 1000), prev = start || drawing(), id = ++GUARD, cardAt = function () { var c = document.getElementById('qsFigCard'); if (!c) return null; var r = c.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; },
      /* the card as it stood before the change (30 Dec): measured here, it had already moved, so a step that moves the picture aside (the
         paratha: alone in step 1, beside its answers in step 2) was taken for one that stayed, and the picture cut across */
      pc = card0 ? [card0.left, card0.top, card0.width, card0.height] : cardAt();
    /* checked when the page changes (before that change is painted) and each frame */
    var check = function () {
      if (id !== GUARD) return; var fig = document.getElementById('qsFigCard'), box = document.getElementById('qsFigBox'), d = drawing();
      /* a new board that glides in on its own (it leaves a ghost where the old one stood, or is moving already) is left to do so */
      var own = d && prev && d.el !== prev.el && (document.querySelector('body > .bk-ghost') || gliding(fig, d.el));
      if (window.__TR && window.__TR.__bkGliding && window.__TR.__bkGliding()) own = true;   /* the board glides in on its own (30 Dec: two moves at once) */
      /* the picture's card stayed where it was (a step change inside a form): the board redrew its own drawing, which is not a jump (28 Dec: three zooms on one step change) */
      var cn = cardAt(), still = pc && cn && Math.abs(pc[0] - cn[0]) < 2 && Math.abs(pc[1] - cn[1]) < 2 && Math.abs(pc[2] - cn[2]) < 2 && Math.abs(pc[3] - cn[3]) < 2; pc = cn || pc;
      if (still && sf && form() === sf) own = true;   /* only inside one form: a change of form is a move the guard makes (29 Dec: Q16's bar stayed big over the step list) */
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
            var f = form(), v = T._vh ? T._vh() : {}, sv = T.state.see || {}, changed = f !== S.form || (f === 'steps' && (v.step !== S.step || !!v.start0 !== S.start0)) || (f === 'see' && (sv.intro ? -1 : (sv.i || 0)) !== S.seeI) || !!T.state.qsSubmitted !== S.sub;
            if (f === 'see' && !sv.on) changed = false;   /* See it done is closing: wait for the page to leave it */
            /* 30 Dec: Step by step finishing (Finish): the panel changes, not the step, and the picture moves to the middle. Only the guard
               runs (it glides the picture there); nothing else of the step's change is played */
            if (!changed && f === 'steps' && S.form === 'steps' && v.mode !== S.mode && v.mode === 'done') { pend = null; guard(1100, S.draw, S.form, S.p.pic && S.p.pic.r); return; }
            if (changed) { pend = null; try { play(S); } catch (e) { if (window.console) console.warn('gr-morph', e); } guard(1100, S.draw, S.form, S.p.pic && S.p.pic.r); return; }
            if (++tries < (f === 'see' && !sv.on ? 20 : 3)) requestAnimationFrame(check); else pend = null; };
          requestAnimationFrame(check); } }
      return set.call(this, p, cb);
    };
  }
  (function boot() { var T = window.__TR; if (!T || !T.setState) return setTimeout(boot, 120); attach(T); })();
  window.GRMorph = { snap: snap, play: play, form: form };
})();
