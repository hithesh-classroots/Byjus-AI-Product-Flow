/* Guided Retry (beta): the reward cards at the end of a set, after the lesson, and once at the very end.
   gr-vyom.js decides what to say and which rewards were earned; this file draws and moves it all.
   The cards sit in #grRwTop (above Vyom, who is z 30) and the glow and confetti in #grRwBack (below him), so the one
   docked Vyom really stands behind the cards. Everything is laid out on a 1440 x 810 sheet that is fitted to the room. */
(function () {
  'use strict';
  var CX = 720, on = null, T0 = [], anims = [];
  var calm = function () { return window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; };
  var $ = function (q, r) { return (r || document).querySelector(q); };
  function later(f, ms) { var t = setTimeout(f, ms); T0.push(t); return t; }
  function el(html) { var d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; }

  /* ---- the art ---- */
  function starPath(cx, cy, r, q) { var o = []; for (var i = 0; i < 10; i++) { var a = (i * 36 - 90) * Math.PI / 180, d = i % 2 ? r * (q || .56) : r; o.push((cx + d * Math.cos(a)).toFixed(1) + ' ' + (cy + d * Math.sin(a)).toFixed(1)); } return 'M' + o.join(' L') + 'Z'; }
  function svg(s, body) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 100 100" aria-hidden="true" style="display:block;flex:none;overflow:visible">' + body + '</svg>'; }
  var DEFS = '<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs><linearGradient id="rwS" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe14d"/><stop offset="1" stop-color="#ffb10a"/></linearGradient><radialGradient id="rwO" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff6cf"/><stop offset=".4" stop-color="#ffcf3f"/><stop offset=".8" stop-color="#fb9a1c"/><stop offset="1" stop-color="#e97a08"/></radialGradient></defs></svg>';
  function star(s) { var j = 'stroke-linejoin="round"'; return svg(s, '<path d="' + starPath(50, 55.6, 40) + '" fill="#d97a00" stroke="#d97a00" stroke-width="8" ' + j + '/><path d="' + starPath(50, 52, 40) + '" fill="url(#rwS)" stroke="url(#rwS)" stroke-width="8" ' + j + '/><path d="' + starPath(50, 52, 26.4) + '" fill="#ffe680" opacity=".75" stroke="#ffe680" stroke-width="5" ' + j + '/><ellipse cx="39.6" cy="40" rx="6" ry="3.6" fill="#fff" transform="rotate(-38 39.6 40)"/>'); }
  function orb(s) { return svg(s, '<circle cx="50" cy="50" r="43" fill="url(#rwO)"/><circle cx="50" cy="50" r="40" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="4"/><ellipse cx="36" cy="33" rx="13" ry="8" fill="#fff" opacity=".9" transform="rotate(-32 36 33)"/>'); }
  var MED = { gold: ['#ffd43b', '#f08c00', '#fff3bf'], mint: ['#63e6be', '#0ca678', '#d3f9ec'], violet: ['#b197fc', '#6741d9', '#e9defe'] };
  function medal(s, k) {
    var c = MED[k], t = []; for (var i = 0; i < 32; i++) { var a = (i * 11.25 - 90) * Math.PI / 180, r = i % 2 ? 34 : 30.6; t.push((50 + r * Math.cos(a)).toFixed(1) + ' ' + (38 + r * Math.sin(a)).toFixed(1)); }
    return svg(s, '<path d="M26 52L18 97L35 89L47 99L53 58Z" fill="#ff6b8a"/><path d="M74 52L82 97L65 89L53 99L47 58Z" fill="#f03e6a"/><path d="M' + t.join(' L') + 'Z" fill="' + c[1] + '" stroke="' + c[1] + '" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="38" r="26.500" fill="' + c[0] + '"/><circle cx="50" cy="38" r="21" fill="none" stroke="' + c[2] + '" stroke-width="2.4"/><path d="' + starPath(50, 38, 12.2) + '" fill="#fff" stroke="#fff" stroke-width="3.4" stroke-linejoin="round"/>');
  }
  function tick(s) { return svg(s, '<circle cx="50" cy="55" r="38" fill="#2f9e44"/><circle cx="50" cy="50" r="38" fill="#51cf66"/><path d="M33 51l12 12 23-25" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>'); }
  function hand(s) { return svg(s, '<circle cx="50" cy="55" r="38" fill="#5f3dc4"/><circle cx="50" cy="50" r="38" fill="#845ef7"/><path d="M30 47a20 20 0 0 1 40 0a20 20 0 0 1-28 18l-11 4 3-10a20 20 0 0 1-4-12Z" fill="#fff"/><circle cx="42" cy="47" r="3.200" fill="#845ef7"/><circle cx="50" cy="47" r="3.200" fill="#845ef7"/><circle cx="58" cy="47" r="3.200" fill="#845ef7"/>'); }
  var KIND = {
    star: ['#fff5d6', star], orb: ['#ffeedd', orb], learnt: ['#e6f8ea', tick], help: ['#efe8ff', hand],
    gold: ['#efe8ff', function (s) { return medal(s, 'gold'); }], mint: ['#e3f8ef', function (s) { return medal(s, 'mint'); }], violet: ['#efe8ff', function (s) { return medal(s, 'violet'); }]
  };

  var CSS = '.rw-sheet{position:absolute;left:0;top:0;width:1440px;height:810px;transform-origin:0 0;color:#212529;}' +
    '.rw-sheet *{box-sizing:border-box}' +
    '.rw-head{position:absolute;left:0;right:0;top:78px;text-align:center;}' +
    '.rw-t{margin:0;font-size:46px;line-height:54px;font-weight:700;letter-spacing:-.38px;}' +
    '.rw-s{margin:8px 0 0;font-size:21px;line-height:28px;font-weight:500;color:#625b7b;}' +
    '.rw-rise{opacity:0;transform:translateY(20px);transition:opacity .45s ease,transform .6s cubic-bezier(.2,.8,.2,1);}.rw-rise.in{opacity:1;transform:none;}' +
    '.rw-c{position:absolute;left:0;top:0;transition:transform .62s cubic-bezier(.3,1.32,.5,1),opacity .3s ease;will-change:transform;}' +
    '.rw-tap{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;background:none;font:inherit;color:inherit;cursor:pointer;perspective:1300px;pointer-events:auto;border-radius:28px;-webkit-tap-highlight-color:transparent;}' +
    '.rw-tap[data-open]{cursor:default;}' +
    '.rw-fl{position:absolute;inset:0;display:block;transform-style:preserve-3d;transition:transform .68s cubic-bezier(.35,1.25,.5,1);}.rw-fl.up{transform:rotateY(180deg);}' +
    '.rw-fc{position:absolute;inset:0;display:block;backface-visibility:hidden;-webkit-backface-visibility:hidden;}.rw-ft{transform:rotateY(180deg);}' +
    '.rw-pl{position:absolute;inset:0;border-radius:28px;background:#fff;box-shadow:0 6px 0 #ddd3f5,0 22px 44px rgba(92,50,176,.14);}' +
    '.rw-bk{position:absolute;inset:12px;border-radius:18px;background:radial-gradient(circle at 50% 42%,#9470e6,#6a3fc4);display:grid;place-items:center;overflow:hidden;}' +
    '.rw-bk::after{content:"";position:absolute;top:-20%;bottom:-20%;left:-60%;width:34%;background:linear-gradient(90deg,rgba(255,255,255,0),rgba(255,255,255,.3),rgba(255,255,255,0));transform:rotate(16deg);animation:rwShine 3.4s ease-in-out .4s infinite;}' +
    '@keyframes rwShine{0%,35%{left:-60%}75%,100%{left:130%}}' +
    '.rw-hint{animation:rwHint 1.35s ease-in-out infinite;}@keyframes rwHint{0%,100%{transform:none}50%{transform:translateY(-12px)}}' +
    '.rw-in{position:absolute;inset:0;padding:12px;display:flex;flex-direction:column;}' +
    '.rw-ar{flex:1;min-height:0;border-radius:18px;display:grid;place-items:center;}' +
    '.rw-tx{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;text-align:center;}' +
    '.rw-m{position:absolute;left:0;top:0;width:150px;height:190px;padding:18px 0;border-radius:24px;background:#fff;box-shadow:0 6px 0 #ddd3f5,0 18px 34px rgba(92,50,176,.13);display:flex;flex-direction:column;align-items:center;justify-content:space-between;transition:transform .56s cubic-bezier(.3,1.25,.5,1),opacity .25s ease;}' +
    '.rw-hintt{position:absolute;left:0;right:0;top:640px;text-align:center;font-size:18px;font-weight:700;color:#5c32b0;opacity:0;transition:opacity .3s ease;}.rw-hintt.in{opacity:1;}' +
    '.rw-ft2{position:absolute;left:0;right:0;top:684px;display:flex;align-items:center;justify-content:center;gap:18px;}' +
    '.rw-ft2>*{pointer-events:auto;}' +
    '.rw-alt{border:0;background:none;color:#5c32b0;font:inherit;font-size:17px;font-weight:700;height:48px;padding:0 12px;border-radius:12px;cursor:pointer;}' +
    '.rw-num{position:absolute;right:-14px;top:-14px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;background:#fff;color:#7048e8;font-size:18px;font-weight:800;box-shadow:0 0 0 3px #7048e8;animation:rwPop .4s cubic-bezier(.3,1.5,.5,1);}@keyframes rwPop{from{transform:scale(.3)}}' +
    '.rw-glow{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(177,151,252,.5) 0%,rgba(177,151,252,.27) 42%,rgba(151,117,250,0) 70%);opacity:0;transform:scale(.6);transition:opacity .7s ease,transform .9s cubic-bezier(.2,.8,.2,1);}.rw-glow.in{opacity:1;transform:none;}' +
    '.rw-tap:focus-visible,.rw-alt:focus-visible{outline:4px solid #fcc419;outline-offset:4px;}' +
    '@media (prefers-reduced-motion:reduce){.rw-sheet *{animation:none!important;transition:none!important;}}';

  /* ---- fitting the 1440 x 810 sheet to the room ---- */
  function fit() {
    if (!on) return; var h = on.top, W = h.offsetWidth, H = h.offsetHeight; if (!W || !H) return;
    var k = Math.min(W / 720, H / 720); on.k = k; on.ox = W / 2 - CX * k; on.oy = (H - 720 * k) / 2 - 62 * k;
    [on.sheet, on.back].forEach(function (s) { s.style.transform = 'translate(' + on.ox + 'px,' + on.oy + 'px) scale(' + k + ')'; });
    if (on.vy) stand(on.vy, 0);
  }
  function client(x, y) { var r = on.top.getBoundingClientRect(), z = r.width / on.top.offsetWidth; return { x: r.left + (on.ox + x * on.k) * z, y: r.top + (on.oy + y * on.k) * z, z: z * on.k }; }

  /* ---- Vyom: the dock slot travels; #dockMax inside it does the hops and leans ---- */
  function slot() { return $('#dockSlot'); }
  function body() { return $('#dockMax'); }
  function rive() { var v = $('#dockMax vyom-rive'); return v && v._rive; }
  function sharp(q) { try { var r = rive(); if (r) r.resizeDrawingSurfaceToCanvas(q ? Math.min(6, (window.devicePixelRatio || 1) * 4.5) : undefined); } catch (e) {} }
  function look(d) {   /* -1 left, 0 ahead, 1 right */
    if (on) on.look = d; var r = rive(); if (!r) return;
    try { r.stop(['LookLeft', 'LookRight']); if (d) r.play(d < 0 ? 'LookLeft' : 'LookRight'); else if (!r.playingStateMachineNames || !r.playingStateMachineNames.length) r.play('State Machine 1'); } catch (e) {}
  }
  function home() { var s = slot(), w = s.offsetParent; return { x: w.offsetLeft + s.offsetLeft + s.offsetWidth / 2, y: w.offsetTop + s.offsetTop + s.offsetHeight / 2 }; }
  function at(p) { if (!p) return { x: 0, y: 0, s: 1 }; var h = home(); return { x: on.ox + p.x * on.k - h.x, y: on.oy + p.y * on.k - h.y, s: p.w * on.k / 60 }; }
  function now() { var m = new DOMMatrix(getComputedStyle(slot()).transform); return { x: m.e, y: m.f, s: Math.hypot(m.a, m.b) || 1 }; }
  function tf(x, y, s, r) { return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) scale(' + s.toFixed(4) + ')' + (r ? ' rotate(' + r.toFixed(2) + 'deg)' : ''); }
  function put(a) { var s = slot(); s.style.transition = 'none'; s.style.transform = a.x || a.y || a.s !== 1 ? tf(a.x, a.y, a.s) : ''; }
  function stand(p) { on.vy = p; if (on.mv) { try { on.mv.cancel(); } catch (e) {} on.mv = null; } put(at(p)); }
  /* go to a place along a curve: bow = how far the path swings up, over = how far he goes past it before settling */
  function travel(p, ms, o, then) {
    o = o || {}; var s = slot(); if (!s) return then && then();
    var a = now(), b = at(p); if (on) on.vy = p; if (on && on.mv) { try { on.mv.cancel(); } catch (e) {} }
    if (calm() || !s.animate) { put(b); return then && then(); }
    var F = [], n = 40, bow = o.bow || 0, tilt = o.tilt || 0;
    for (var i = 0; i <= n; i++) {
      var t = i / n, e = o.spring ? 1 - Math.exp(-6.2 * t) * Math.cos(7.4 * t) * (1 - t * t * t) : (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      var arc = 4 * Math.min(1, e) * (1 - Math.min(1, e));
      F.push({ transform: tf(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * e - bow * arc, a.s + (b.s - a.s) * e, tilt * Math.sin(Math.PI * t)) });
    }
    put(b); var m = s.animate(F, { duration: ms, easing: 'linear' }); if (on) on.mv = m;
    m.onfinish = function () { if (on && on.mv === m) on.mv = null; if (then) then(); };
  }
  function act(frames, ms, ease) { var b = body(); if (!b || calm() || !b.animate) return; if (body._a) { try { body._a.cancel(); } catch (e) {} } b.style.transformOrigin = '50% 88%'; body._a = b.animate(frames, { duration: ms, easing: ease || 'ease-in-out' }); return body._a; }
  var TR = function (x, y, r, sx, sy) { return 'translate(' + x + 'px,' + y + 'px) rotate(' + (r || 0) + 'deg) scale(' + (sx || 1) + ',' + (sy || sx || 1) + ')'; };
  function squash() { act([{ transform: TR(0, 0, 0, 1.16, .82) }, { transform: TR(0, -3, 0, .94, 1.08), offset: .35 }, { transform: TR(0, 0, 0, 1.04, .97), offset: .68 }, { transform: 'none' }], 620); }
  function hop(d) { act([{ transform: 'none' }, { transform: TR(0, 1, 0, 1.08, .9), offset: .16 }, { transform: TR(6 * d, -13, 7 * d, .96, 1.06), offset: .46 }, { transform: TR(5 * d, 0, 4 * d, 1.07, .92), offset: .74 }, { transform: TR(4 * d, 0, 3 * d) }], 640); hold(4 * d, 3 * d); }
  function lean(d) { act([{ transform: getComputedStyle(body()).transform === 'none' ? 'none' : getComputedStyle(body()).transform }, { transform: TR(4 * d, 0, 4 * d) }], 420, 'cubic-bezier(.3,1.2,.5,1)'); hold(4 * d, 4 * d); }
  function hold(x, r) { var b = body(); if (b) b.style.transform = x || r ? TR(x, 0, r) : ''; }
  function cheer(big) {
    hold(0, 0); var up = big ? -19 : -9;
    act([{ transform: 'none' }, { transform: TR(0, 2, 0, 1.12, .84), offset: .12 }, { transform: TR(0, up, big ? -9 : 0, .94, 1.08), offset: .3 }, { transform: TR(0, 0, 0, 1.12, .86), offset: .46 }, { transform: TR(0, up * .75, big ? 9 : 0, .95, 1.06), offset: .64 }, { transform: TR(0, 0, 0, 1.07, .92), offset: .8 }, { transform: 'none' }], big ? 1250 : 1000);
  }
  function idle(go) {
    var v = $('#dockMax vyom-rive'); if (idle._a) { try { idle._a.cancel(); } catch (e) {} idle._a = null; }
    if (go && v && v.animate && !calm()) idle._a = v.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-1.7px) rotate(1.6deg)' }, { transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(-1.7px) rotate(-1.6deg)' }, { transform: 'translateY(0) rotate(0)' }], { duration: 4200, iterations: Infinity, easing: 'ease-in-out' });
  }
  /* little stars left along his way */
  function trail(ms) {
    if (calm()) return; for (var i = 1; i <= 7; i++) (function (i) { later(function () {
      if (!on) return; var r = slot().getBoundingClientRect(), e = el('<div style="position:fixed;left:' + (r.left + r.width / 2) + 'px;top:' + (r.top + r.height * .7) + 'px;z-index:29;pointer-events:none;margin:-11px 0 0 -11px">' + star(22) + '</div>');
      document.body.appendChild(e); var dx = (i % 2 ? 1 : -1) * (10 + i * 3);
      e.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1) rotate(30deg)', opacity: 1, offset: .25 }, { transform: 'translate(' + dx + 'px,46px) scale(.3) rotate(120deg)', opacity: 0 }], { duration: 760, easing: 'ease-out' }).onfinish = function () { e.remove(); };
    }, ms * i / 8.5); })(i);
  }

  /* ---- confetti (went well) or slow rising sparkles (a tough one) ---- */
  function party(good) {
    if (calm() || !on) return; var c = document.createElement('canvas'), h = on.bh, W = h.offsetWidth, H = h.offsetHeight, q = Math.min(2, window.devicePixelRatio || 1), k = on.k;
    c.width = W * q; c.height = H * q; c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none'; h.appendChild(c); var g = c.getContext('2d'); g.scale(q, q);
    var col = ['#fab005', '#ff8787', '#51cf66', '#4dabf7', '#845ef7', '#ff922b'], P = [], N = good ? 130 : 34, i, x0 = on.ox + CX * k, y0 = on.oy + 330 * k;
    for (i = 0; i < N; i++) {
      var side = i % 2 ? 1 : -1;
      if (good) { var a = (18 + Math.random() * 62) * Math.PI / 180, v = (520 + Math.random() * 780) * k; P.push({ x: x0 + side * 90 * k, y: y0, vx: side * Math.cos(a) * v, vy: -Math.sin(a) * v, r: Math.random() * 6, w: (Math.random() - .5) * 14, f: i % 3, s: (.8 + Math.random() * .9) * k, c: col[i % col.length] }); }
      else P.push({ x: x0 + side * (270 + Math.random() * 380) * k, y: on.oy + (380 + Math.random() * 380) * k, d: Math.random() * 1.4, s: (5 + Math.random() * 9) * k, c: i % 3 ? '#b197fc' : '#ffd43b' });
    }
    var t0 = performance.now(), last = t0, L = good ? 3.6 : 3.8;
    (function tick(t) {
      var T = (t - t0) / 1000, dt = Math.min(.04, Math.max(0, (t - last) / 1000)); last = t; if (T > L || !c.isConnected) { c.remove(); return; }
      g.clearRect(0, 0, W, H);
      P.forEach(function (p) {
        if (good) {
          p.vx *= Math.pow(.2, dt); p.vy = p.vy * Math.pow(.28, dt) + 620 * k * dt; p.x += (p.vx + Math.sin(T * 4 + p.r) * 26 * k) * dt; p.y += p.vy * dt; p.r += p.w * dt * .6;
          g.save(); g.globalAlpha = Math.min(1, (L - T) / 1); g.translate(p.x, p.y); g.rotate(p.r); g.scale(p.s, p.s * (p.f === 0 ? Math.cos(T * 6 + p.w) : 1)); g.fillStyle = g.strokeStyle = p.c;
          if (p.f === 0) g.fillRect(-4, -8, 8, 16); else if (p.f === 1) { g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); } else { g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, 0); g.quadraticCurveTo(-5, -9, 0, 0); g.quadraticCurveTo(5, 9, 10, 0); g.stroke(); }
          g.restore();
        } else {
          var u = (T - p.d) / 2.2; if (u < 0 || u > 1) return; var z = p.s * Math.sin(Math.PI * u), y = p.y - 90 * k * u; g.globalAlpha = Math.sin(Math.PI * u); g.fillStyle = p.c; g.beginPath(); g.moveTo(p.x, y - z); g.quadraticCurveTo(p.x, y, p.x + z, y); g.quadraticCurveTo(p.x, y, p.x, y + z); g.quadraticCurveTo(p.x, y, p.x - z, y); g.quadraticCurveTo(p.x, y, p.x, y - z); g.fill();
        }
      });
      requestAnimationFrame(tick);
    })(t0);
  }

  /* ---- the cards ---- */
  function geom(n) { return n === 3 ? [[504, 486, 208, 280, -8], [CX, 474, 240, 318, 0], [936, 486, 208, 280, 8]] : [[596, 480, 222, 296, -5], [844, 480, 222, 296, 5]]; }
  function pose(c, x, y, r, s) { c.el.style.transform = 'translate(' + (x - c.w / 2) + 'px,' + (y - c.h / 2) + 'px) rotate(' + r + 'deg) scale(' + (s || 1) + ')'; }
  function makeCard(d, g, i, n) {
    var w = g[2], h = g[3], z = w / 236, num = d.b.charAt(0) === '+', K = KIND[d.k], fs = num ? Math.round(46 * z) : d.b.length < 13 ? (z > .99 ? 27 : 23) : (z > .99 ? 22 : 20);
    var e = el('<div class="rw-c" style="width:' + w + 'px;height:' + h + 'px;z-index:' + (n === 3 && i === 1 ? 3 : 2) + '"><div class="rw-bob" style="position:absolute;inset:0"><button type="button" class="rw-tap"><span class="rw-fl"><span class="rw-fc"><span class="rw-pl"></span><span class="rw-bk">' +
      svg(Math.round(150 * z), '<circle cx="50" cy="50" r="44" fill="none" stroke="#fff" stroke-opacity=".24" stroke-width="2.500" stroke-dasharray="1 9" stroke-linecap="round"/><path d="' + starPath(50, 52, 26) + '" fill="#fff" fill-opacity=".94" stroke="#fff" stroke-opacity=".94" stroke-width="6" stroke-linejoin="round"/>') +
      '</span></span><span class="rw-fc rw-ft"><span class="rw-pl"></span><span class="rw-in"><span class="rw-ar" style="background:' + K[0] + '">' + '<span class="rw-ic">' + K[1](Math.round(124 * z)) + '</span></span><span class="rw-tx" style="height:' + Math.round(104 * z) + 'px"><span class="rw-n" style="font-size:' + fs + 'px;font-weight:800;line-height:1.1"></span><span style="font-size:18px;font-weight:600;color:#625b7b"></span></span></span></span></span></button></div></div>');
    var tx = e.querySelectorAll('.rw-tx>span'); tx[0].textContent = num ? '+0' : d.b; tx[1].textContent = d.s;
    var c = { el: e, w: w, h: h, g: g, d: d, num: num ? parseInt(d.b.slice(1), 10) : 0, n: tx[0], btn: $('.rw-tap', e), fl: $('.rw-fl', e), bob: $('.rw-bob', e), dir: g[0] < CX - 10 ? -1 : g[0] > CX + 10 ? 1 : 0 };
    c.btn.setAttribute('aria-label', 'Open card ' + (i + 1)); pose(c, CX, 1010, 0, .86); return c;
  }
  function countUp(c) { if (!c.num) return; if (calm()) { c.n.textContent = '+' + c.num; return; } for (var k = 1; k <= 14; k++) (function (k) { later(function () { c.n.textContent = '+' + Math.round(c.num * (1 - Math.pow(1 - k / 14, 2))); }, 300 + k * 42); })(k); }
  function flip(c) {
    c.open = true; c.btn.setAttribute('data-open', ''); c.btn.setAttribute('aria-label', c.d.b + ' ' + c.d.s); c.fl.classList.add('up'); countUp(c); if (calm()) return;
    c.bob.animate([{ transform: 'none' }, { transform: 'translateY(-26px) scale(1.06)', offset: .4 }, { transform: 'none' }], { duration: 700, easing: 'cubic-bezier(.3,0,.3,1)' });
    $('.rw-ic', c.el).animate([{ transform: 'scale(.3) rotate(-14deg)' }, { transform: 'scale(1.16) rotate(5deg)', offset: .6 }, { transform: 'none' }], { duration: 620, delay: 260, fill: 'backwards', easing: 'ease-out' });
  }
  function hints() {
    var live = on.phase === 'tap', nx = live && next(); on.cards.forEach(function (c) { c.bob.classList.toggle('rw-hint', c === nx); });
    on.hint.classList.toggle('in', live && !on.cards.some(function (c) { return c.open; }));
    if (nx) { look(nx.dir); lean(nx.dir * .6); }
  }
  function next() { var o = on.cards.length === 3 ? [0, 2, 1] : [0, 1]; for (var i = 0; i < o.length; i++) if (!on.cards[o[i]].open) return on.cards[o[i]]; return null; }
  function wait(ms) { clearTimeout(on.auto); on.auto = later(function () { if (on && on.phase === 'tap') { var c = next(); if (c) open(c); } }, ms); }
  function open(c) {
    if (!on || on.phase !== 'tap' || c.open) return; clearTimeout(on.auto); flip(c); look(c.dir); hop(c.dir);
    if (on.cards.every(function (x) { return x.open; })) { on.phase = 'open'; hints(); later(finish, 980); } else { later(function () { if (on && on.phase === 'tap') hints(); }, 760); wait(1700); }
  }

  /* ---- the rewards fly up to the counters, which count as they land ---- */
  function pay(quick) {
    if (!on || on.paid) return; on.paid = true; var R = window.__TR, g = on.vb.gain, st = R.state;
    var p0 = st.pointsNow != null ? st.pointsNow : (R.props.points != null ? R.props.points : 120), o0 = st.orbsNow != null ? st.orbsNow : (R.props.orbs != null ? R.props.orbs : 6), p1 = p0 + g.s, o1 = o0 + g.o;
    function count(ms) { var t0 = Date.now(); clearInterval(R._rwCu); R._rwCu = setInterval(function () { var t = Math.min(1, (Date.now() - t0) / ms); R.setState({ pointsNow: Math.round(p0 + (p1 - p0) * t), orbsNow: Math.round(o0 + (o1 - o0) * t) }); if (t >= 1) clearInterval(R._rwCu); }, 45); R.setState({ xpPulse: g.s > 0, orbPulse: g.o > 0 }); setTimeout(function () { R.setState({ xpPulse: false, orbPulse: false }); }, 900); }
    if (quick || calm()) { R.setState({ pointsNow: p1, orbsNow: o1 }); return; }
    function send(kind, w, n) {
      var c = on.cards.filter(function (x) { return x.d.k === kind; })[0], t = $(w); if (!c || !t || !n) return; var a = client(c.g[0], c.g[1] - 44), r = t.getBoundingClientRect(), tx = r.left + 22, ty = r.top + r.height / 2, z = 40 * a.z;
      for (var i = 0; i < n; i++) (function (i) {
        var e = el('<div style="position:fixed;left:0;top:0;z-index:9000;pointer-events:none;opacity:0">' + (kind === 'star' ? star(z) : orb(z * .9)) + '</div>'); document.body.appendChild(e);
        var sx = a.x + (Math.random() - .5) * 90 * a.z, sy = a.y + (Math.random() - .5) * 60 * a.z, cx = (sx + tx) / 2 + 60 * a.z, cy = Math.min(sy, ty) - 10 * a.z + (sy - ty) * .28, F = [];
        for (var j = 0; j <= 16; j++) { var u = j / 16, v = u * u * (3 - 2 * u), q = 1 - v; F.push({ transform: 'translate(' + (q * q * sx + 2 * q * v * cx + v * v * tx - z / 2).toFixed(1) + 'px,' + (q * q * sy + 2 * q * v * cy + v * v * ty - z / 2).toFixed(1) + 'px) scale(' + (u < .2 ? .4 + 4 * u : 1.2 - .75 * (u - .2) / .8).toFixed(3) + ') rotate(' + Math.round(200 * u) + 'deg)', opacity: j ? 1 : 0 }); }
        e.animate(F, { duration: 880, delay: i * 85, fill: 'backwards', easing: 'linear' }).onfinish = function () { e.remove(); };
      })(i);
    }
    send('star', '#xpWidget', Math.min(8, Math.max(3, Math.round(g.s / 6)))); send('orb', '#orbWidget', Math.min(4, g.o)); setTimeout(function () { count(620); }, 780);
  }
  function finish() {
    if (!on || on.fin) return; on.fin = true; on.phase = 'open'; look(1); pay();
    later(function () { look(0); cheer(on.vb.good); party(on.vb.good); on.glow.style.transform = 'scale(1.18)'; }, 520);
    later(function () { idle(true); if (on.vb.ready) on.vb.ready(); }, 1500);
  }

  /* ---- the way in ---- */
  function deck(then) {   /* the closed deck rises in front of Vyom, opens into a fan, and he pops up behind it */
    on.cards.forEach(function (c, i) { pose(c, CX, 478, (i - 1) * 2.5, .96); });
    later(function () { travel({ x: CX, y: 408, w: 170 }, 330, {}); }, 60);
    later(function () { on.cards.forEach(function (c, i) { c.el.style.transitionDelay = (i === 1 && on.cards.length === 3 ? 0 : i * 40) + 'ms'; pose(c, c.g[0], c.g[1], c.g[4]); }); }, 470);
    later(function () { travel({ x: CX, y: on.cards.length === 3 ? 262 : 276, w: 204 }, 900, { spring: true }); look(0); }, 640);
    later(function () { on.cards.forEach(function (c) { c.el.style.transitionDelay = ''; }); if (then) then(); }, 1250);
  }
  function dealSets() {   /* the one end screen: each round's card is dealt, then they gather into the total */
    var S = on.vb.sets, n = S.length, gap = Math.min(164, 640 / n); on.phase = 'sets';
    on.minis = S.map(function (s, i) {
      var m = el('<div class="rw-m" style="opacity:0;z-index:' + (4 + i) + '"><span style="font-size:18px;font-weight:700;color:#5c32b0"></span><span style="display:flex;align-items:center;gap:8px;font-size:26px;font-weight:800">' + star(40) + s.s + '</span><span style="display:flex;align-items:center;gap:8px;font-size:20px;font-weight:800;height:26px">' + (s.o ? orb(24) + s.o : '') + '</span></div>');
      m.firstElementChild.textContent = s.t; m.style.transform = 'translate(645px,900px) scale(.8)'; on.sheet.appendChild(m); void m.offsetWidth;
      var o = i - (n - 1) / 2; later(function () { m.style.opacity = 1; m.style.transform = 'translate(' + (645 + o * gap) + 'px,' + (384 + Math.abs(o) * 6) + 'px) rotate(' + o * 4 + 'deg)'; look(o < 0 ? -1 : o > 0 ? 1 : 0); }, 200 * i + 40); return m;
    });
    later(function () { if (on.phase !== 'sets') return; look(0); on.hint.textContent = 'Tap to collect them all'; on.hint.classList.add('in'); on.tapAll.style.display = 'block'; }, 200 * n + 520);
    on.auto = later(gather, 200 * n + 3000);
  }
  function gather() {
    if (!on || on.phase !== 'sets') return; on.phase = 'gather'; clearTimeout(on.auto); on.hint.classList.remove('in'); on.tapAll.style.display = 'none'; cheer(false);
    on.minis.forEach(function (m, i) { later(function () { m.style.transform = 'translate(645px,380px) scale(1.16) rotate(' + (i - 1.5) * 2 + 'deg)'; }, i * 70); });
    later(function () {
      on.cards.forEach(function (c, i) { c.el.style.transition = 'none'; pose(c, CX, 478, 0, .82); c.fl.style.transition = 'none'; c.fl.classList.add('up'); c.open = true; c.btn.setAttribute('data-open', ''); c.btn.setAttribute('aria-label', c.d.b + ' ' + c.d.s); void c.el.offsetWidth; c.el.style.transition = ''; });
      on.minis.forEach(function (m) { m.style.opacity = 0; }); deck(finish); on.cards.forEach(function (c) { later(function () { countUp(c); }, 420); });
    }, 620 + on.minis.length * 70);
  }

  function show(vb, delay) {
    kill(); var top = $('#grRwTop'), bh = $('#grRwBack'); if (!top || !bh || !slot()) return false;
    if (!$('#grRwCss')) { var st = document.createElement('style'); st.id = 'grRwCss'; st.textContent = CSS; document.head.appendChild(st); }
    on = { vb: vb, top: top, bh: bh, phase: 'in' };
    var sh = on.sheet = el('<div class="rw-sheet">' + DEFS + '<div class="rw-head" aria-live="polite"><h2 class="rw-t rw-rise"></h2><p class="rw-s rw-rise"></p></div><button type="button" aria-label="Collect all your cards" style="display:none;position:absolute;z-index:20;left:380px;top:360px;width:680px;height:260px;border:0;background:none;cursor:pointer;pointer-events:auto"></button><div class="rw-hintt">Tap a card</div><div class="rw-ft2 rw-rise"><button type="button" class="cc-button pq-btn" data-cc-kind="control" data-state="emphasis" style="position:relative;min-width:220px;height:60px;font-size:19px;font-weight:700;white-space:nowrap;gap:10px;"><i class="ti ' + vb.main.ic + '" style="font-size:22px"></i><span></span></button></div></div>');
    on.back = el('<div class="rw-sheet"><div class="rw-glow" style="left:470px;top:20px;width:500px;height:500px"></div></div>'); on.glow = on.back.firstElementChild;
    $('.rw-t', sh).textContent = vb.title; $('.rw-s', sh).textContent = vb.sub; on.hint = $('.rw-hintt', sh); on.tapAll = $('button[aria-label^="Collect"]', sh); on.tapAll.onclick = gather;
    var ft = $('.rw-ft2', sh), mb = on.main = $('.cc-button', ft); $('span', mb).textContent = vb.main.label; mb.onclick = function () { if (on && !on.out) vb.press(vb.main); };
    if (vb.alt) { var a = el('<button type="button" class="rw-alt"></button>'); a.textContent = vb.alt.label; a.onclick = function () { if (on && !on.out) vb.press(vb.alt); }; ft.appendChild(a); }
    var G = geom(vb.cards.length); on.cards = vb.cards.map(function (d, i) { var c = makeCard(d, G[i], i, G.length); c.btn.onclick = function () { open(c); }; sh.appendChild(c.el); return c; });
    top.appendChild(sh); bh.appendChild(on.back); window.addEventListener('resize', fit); put({ x: 0, y: 0, s: 1 }); fit();
    var R = window.__TR; R._vyomAway = false;   /* the flight home is this file's job, not _vyomHome's */
    var rise = sh.querySelectorAll('.rw-rise'), up = function (i) { rise[i].classList.add('in'); };
    sharp(true);
    if (calm()) { stand({ x: CX, y: on.cards.length === 3 ? 262 : 276, w: 204 }); [0, 1, 2].forEach(up); on.glow.classList.add('in'); on.cards.forEach(function (c) { pose(c, c.g[0], c.g[1], c.g[4]); flip(c); }); on.phase = 'open'; pay(); if (vb.ready) vb.ready(); return true; }
    var d = delay || 0;
    later(function () { act([{ transform: 'none' }, { transform: TR(0, 2, 0, 1.16, .8), offset: .7 }, { transform: TR(0, 0, 0, .95, 1.08) }], 190); }, d);           /* he crouches in his dock… */
    later(function () { look(1); trail(980); travel({ x: CX, y: vb.sets ? 268 : 350, w: vb.sets ? 204 : 236 }, 980, { bow: 150 * on.k, tilt: 14 }, function () { squash(); }); }, d + 150);
    later(function () { on.glow.classList.add('in'); }, d + 560);   /* …leaps to the middle… */
    later(function () { look(0); up(0); }, d + 940); later(function () { up(1); }, d + 1060);
    later(function () { if (vb.sets) dealSets(); else deck(function () { on.phase = 'tap'; idle(true); hints(); wait(2800); }); }, d + (vb.sets ? 1550 : 1800));     /* …and brings the cards */
    later(function () { up(2); }, d + (vb.sets ? 3050 : 2900));
    return true;
  }

  /* ---- the way out: cards gather and drop, the words fade, Vyom flies home ---- */
  function hide(then) {
    if (!on) return then && then(); var o = on; o.out = true; pay(true); T0.forEach(clearTimeout); T0 = [];
    if (calm()) { kill(); return then && then(); }
    [].forEach.call(o.sheet.querySelectorAll('.rw-rise'), function (e) { e.style.transition = 'opacity .24s ease'; e.style.opacity = 0; }); o.hint.classList.remove('in'); o.glow.classList.remove('in');
    (o.minis || []).forEach(function (m) { m.style.opacity = 0; });
    o.cards.forEach(function (c) { c.bob.classList.remove('rw-hint'); c.el.style.transition = 'transform .3s cubic-bezier(.4,0,.3,1)'; pose(c, CX, 478, 0, .9); });
    setTimeout(function () { o.cards.forEach(function (c) { c.el.style.transition = 'transform .36s cubic-bezier(.6,-.2,.8,.4),opacity .3s ease .1s'; pose(c, CX, 1040, 0, .8); c.el.style.opacity = 0; }); }, 270);
    idle(false); hold(0, 0); look(-1);
    setTimeout(function () {
      if (on !== o) return;
      travel(null, 820, { bow: 90 * o.k, tilt: -12 }, function () { if (on === o) { look(0); squash(); kill(); } });
      if (then) setTimeout(then, 380);   /* the next question comes in while he is on his way */
    }, 330);
  }
  function kill() {
    T0.forEach(clearTimeout); T0 = []; if (!on) return; var o = on;
    if (o.mv) { try { o.mv.cancel(); } catch (e) {} } idle(false); hold(0, 0); look(0); on = null; if (slot()) put({ x: 0, y: 0, s: 1 }); setTimeout(function () { if (!on) sharp(false); }, 700);
    window.removeEventListener('resize', fit); o.sheet.remove(); o.back.remove(); [].forEach.call(o.bh.querySelectorAll('canvas'), function (c) { c.remove(); });
  }
  /* the 3-2-1 on the main button */
  function count(n) {
    if (!on) return; var b = $('.rw-num', on.main); if (b) b.remove(); if (n) on.main.appendChild(el('<span class="rw-num">' + n + '</span>'));
  }
  window.GRRewards = { show: show, hide: hide, kill: kill, count: count, get on() { return !!on && !on.out; }, get phase() { return on && on.phase; } };
})();
