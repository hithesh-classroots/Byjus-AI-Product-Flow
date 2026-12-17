/* Byjus.AI beta: first-time tours.

   The first time a student lands on Home, Chapter Journey, a lesson or
   practice, Spark shows them around: a short welcome, then a spotlight that
   glides from one part of the screen to the next, with one line on each.
   It is modelled on the onboarding in current AI products: a guide character
   instead of a bare tooltip, few steps, plain sentences that fade in word by
   word, a spotlight that moves instead of jumping, and always a way out
   (Skip, Esc, or "I'll explore myself").

   "First time" is remembered per page in localStorage (betaFirst.home,
   betaFirst.journey, betaFirst.lesson, betaFirst.practice). Unset means first
   time; finishing or skipping a tour stores '0'. The prototype viewer's left
   panel sets these, and a page that is open picks the change up at once.

   window.byjusTour.start() replays the tour for the current page. */
(function () {
  if (window.byjusTour) return;

  var file = '';
  try { file = decodeURIComponent(location.pathname.split('/').pop() || ''); } catch (e) {}
  var KEY = /^Home - Beta/.test(file) ? 'home'
          : /^Chapter Journey - Beta/.test(file) ? 'journey'
          : /^Teaching Room - Beta/.test(file) ? 'lesson'
          : /^Practice Room - Guided Retry Beta/.test(file) ? 'practice' : null;
  if (!KEY) return;
  var LS = 'betaFirst.' + KEY;

  /* ---------- finding things on the page ---------- */
  function visible(el) {
    if (!el) return false; var r = el.getBoundingClientRect(); if (r.width <= 2 || r.height <= 2) return false;
    var cs = getComputedStyle(el); return cs.visibility !== 'hidden' && +cs.opacity > 0.05;
  }
  function sel(css) { return function () { var a = document.querySelectorAll(css); for (var i = 0; i < a.length; i++) if (visible(a[i])) return [a[i]]; return []; }; }
  function all() { var fs = [].slice.call(arguments); return function () { var out = []; fs.forEach(function (f) { out = out.concat(f()); }); return out; }; }
  /* the element whose own text is exactly (or contains) t, optionally climbing to a parent at least minW wide */
  function text(t, opt) {
    opt = opt || {};
    return function () {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, hit = null;
      while ((n = w.nextNode())) {
        var s = n.textContent.trim();
        if (!s) continue;
        if (opt.exact ? s === t : s.indexOf(t) >= 0) { if (visible(n.parentElement) && !n.parentElement.closest('.bt-root')) { hit = n.parentElement; break; } }
      }
      if (!hit) return [];
      if (opt.closest) { var c = hit.closest(opt.closest); if (c) hit = c; }
      for (var i = 0; i < (opt.up || 0) && hit.parentElement; i++) hit = hit.parentElement;
      if (opt.minW) { while (hit.parentElement && hit.getBoundingClientRect().width < opt.minW && hit.parentElement !== document.body) hit = hit.parentElement; }
      return [hit];
    };
  }
  /* of several matches, the one nearest the middle of the screen */
  function central(css) {
    return function () {
      /* prefer one already on screen; otherwise the nearest one, which the tour scrolls to */
      var best = null, bd = 1e9, cx = innerWidth / 2, cy = innerHeight / 2;
      [].forEach.call(document.querySelectorAll(css), function (el) {
        var r = el.getBoundingClientRect(); if (r.width < 3) return;
        var off = (r.right < 80 || r.left > innerWidth - 20 || r.bottom < 0 || r.top > innerHeight) ? 1e5 : 0;
        var d = off + Math.hypot(r.left + r.width / 2 - cx, r.top + r.height / 2 - cy); if (d < bd) { bd = d; best = el; }
      });
      return best ? [best] : [];
    };
  }
  /* the first finder that finds something */
  function first() { var fs = [].slice.call(arguments); return function () { for (var i = 0; i < fs.length; i++) { var r = fs[i](); if (r.length) return r; } return []; }; }
  /* a Home card, found by its kind label ("Learn", "Practice"): climb to the tile around it */
  function card(kind) {
    var label = text(kind, { exact: true });
    return function () {
      var el = label()[0]; if (!el) return [];
      while (el.parentElement && el.parentElement !== document.body) { var r = el.getBoundingClientRect(); if (r.width >= 260 && r.height >= 120) break; el = el.parentElement; }
      return [el];
    };
  }
  /* the big Vyom on Home */
  function heroVyom() {
    var best = null, bw = 40;
    [].forEach.call(document.querySelectorAll('vyom-rive'), function (v) { var w = v.getBoundingClientRect().width; if (w > bw && visible(v)) { bw = w; best = v; } });
    return best ? [best] : [];
  }
  function inside(parentFind, css) { return function () { var p = parentFind()[0]; var el = p && p.querySelector(css); return el && visible(el) ? [el] : []; }; }

  /* ---------- the tours ---------- */
  var TOURS = {
    home: {
      delay: 1400,
      steps: [
        { welcome: true, t: 'Hi Aarav! I’m Spark', b: 'Let me show you around your Home!' },
        { at: sel('[data-tour="chapter-progress"]'), pad: 12, t: 'Your chapters', b: 'See how many you’ve finished.' },
        { at: first(sel('[data-pop-slot^="Learn"]'), card('Learn')), t: 'Your next lesson', b: 'Tap to start learning.' },
        { at: first(sel('[data-pop-slot^="Practice"]'), card('Practice')), t: 'Practice time', b: 'Quick questions. Help if you get stuck.' },
        { at: heroVyom, pad: 18, round: true, t: 'Meet Vyom, your teacher', b: 'Tap Vyom to see all your chapters.' },
        { at: function () { var i = document.querySelector('input[placeholder^="Ask Vyom"]'); if (!i) return []; var b = i; while (b.parentElement && b.getBoundingClientRect().width < 520) b = b.parentElement; return [b]; }, t: 'Ask Vyom anything', b: 'Coming soon!' },
        { at: all(sel('[title="Goals"]'), sel('[title="Chapters"]')), t: 'Quick shortcuts', b: 'Jump to your chapters from here.' },
        { at: sel('[data-tour="theme"]'), pad: 10, t: 'Day or night?', b: 'Pick the look you like.', cta: 'Let’s learn!' }
      ]
    },
    journey: {
      delay: 1600,
      steps: [
        { welcome: true, t: 'Your chapter map', b: 'Let me show you around this map!' },
        { at: text('chapters done', { up: 2 }), pad: 12, t: 'Your progress', b: 'It fills up as you finish chapters.' },
        { at: central('.cj-node-card.cj-isl-ongoing'), t: 'Chapters you started', b: 'See how much you’ve done.' },
        { at: inside(central('.cj-node-card.cj-isl-ongoing'), '.cj-isl-play'), pad: 10, t: 'Tap play', b: 'Jump right back in.' },
        { at: central('.cj-node-card.cj-isl-done'), t: 'Win stars', b: 'Finish a chapter to earn them.' },
        { at: sel('[data-tour="rail-home"]'), pad: 8, t: 'Go Home', b: 'Your next lesson waits there.' },
        { at: all(sel('.cj-themebtn'), sel('.cj-profilebtn')), pad: 10, t: 'Colours and you', b: 'Change the look or see your profile.', cta: 'Let’s explore!' }
      ]
    },
    lesson: {
      delay: 1800,
      steps: [
        { welcome: true, t: 'Lesson time!', b: 'Let me show you around your lesson!' },
        { at: text('Area =', { minW: 520 }), pad: 14, t: 'The board', b: 'Each step shows up here.' },
        { at: function () { var c = [].filter.call(document.querySelectorAll('canvas[aria-label="Vyom"]'), visible).sort(function (a, b) { return b.getBoundingClientRect().top - a.getBoundingClientRect().top; })[0]; return c ? [c] : []; }, pad: 4, round: true, t: 'Vyom, your teacher', b: 'Vyom explains it out loud.' },
        { at: all(sel('[title="Message"]'), sel('[title="Speak"]')), pad: 8, t: 'Stuck? Ask!', b: 'Type or talk to Vyom any time.' },
        { at: all(sel('[title="Previous"]'), sel('[title="Next"]')), pad: 8, t: 'Back and next', b: 'Use the arrows to move.' },
        { at: all(sel('#xpWidget'), sel('#orbWidget')), pad: 6, t: 'Collect rewards', b: 'Earn stars and orbs as you learn.' },
        { at: all(sel('[title="Home"]'), sel('[title="Close lesson"]')), pad: 6, t: 'Need a break?', b: 'Leave any time. We save your place.', cta: 'Let’s start!' }
      ]
    },
    practice: {
      delay: 1600,
      steps: [
        { welcome: true, t: 'Practice time!', b: 'Let me show you around before you start!' },
        { at: text('Add the fractions', { minW: 300 }), pad: 14, t: 'The question', b: 'Read it here.' },
        { at: function () { var i = document.querySelector('input[placeholder="Enter the answer"]'); if (!i || !visible(i)) return []; var b = i; while (b.parentElement && b.getBoundingClientRect().height < 40 && b.parentElement.getBoundingClientRect().width < 700) b = b.parentElement; return [b]; }, pad: 8, t: 'Your answer', b: 'Type it, or say it out loud.' },
        { at: sel('[aria-label="Calculator"]'), pad: 8, round: true, t: 'Calculator', b: 'Use it when you need it.' },
        { at: text('Submit', { exact: true, closest: '[role="button"],button' }), pad: 8, t: 'Check it', b: 'Not quite? You’ll get a hint.' },
        { at: text('Take help from Vyom', { closest: '[role="button"],button,[onclick]' }), pad: 8, t: 'Need help?', b: 'Vyom gives you a clue.', cta: 'Let’s go!' }
      ]
    }
  };

  /* ---------- look ---------- */
  function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark' || window.byjusTheme === 'dark'; }
  function theme() {
    return isDark()
      ? { dim: 'rgba(8,6,18,.66)', card: '#262038', line: '#3d3459', ink: '#ece8f7', body: '#b9b3d1', mute: '#918aac', acc: '#4da3f0', accInk: '#1a1526', ring: '#74c0fc', spark: '#fcc419', soft: 'rgba(77,163,240,.14)', track: 'rgba(205,199,222,.16)', shadow: '0 28px 70px -18px rgba(0,0,0,.85)' }
      : { dim: 'rgba(28,20,66,.52)', card: '#ffffff', line: 'rgba(112,72,232,.14)', ink: '#211a4a', body: '#4f4a6e', mute: '#8a85a6', acc: '#1c7ed6', accInk: '#ffffff', ring: '#74c0fc', spark: '#e67700', soft: '#e7f5ff', track: 'rgba(33,26,74,.10)', shadow: '0 28px 70px -22px rgba(33,26,74,.5)' };
  }
  var CSS = [
    '.bt-root{position:fixed;inset:0;z-index:2147482000;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}',
    '.bt-catch{position:absolute;inset:0;}',
    /* the page behind the tour is blurred as well as darkened; the spotlit part stays sharp through a hole that moves with the spotlight */
    '.bt-blur{position:fixed;inset:0;pointer-events:none;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);transition:clip-path .55s cubic-bezier(.22,1,.36,1);}',
    '.bt-spot{position:fixed;pointer-events:none;border-radius:16px;transition:left .55s cubic-bezier(.22,1,.36,1),top .55s cubic-bezier(.22,1,.36,1),width .55s cubic-bezier(.22,1,.36,1),height .55s cubic-bezier(.22,1,.36,1),border-radius .55s ease,opacity .3s ease;}',
    '.bt-ring{position:fixed;pointer-events:none;border-radius:18px;transition:left .55s cubic-bezier(.22,1,.36,1),top .55s cubic-bezier(.22,1,.36,1),width .55s cubic-bezier(.22,1,.36,1),height .55s cubic-bezier(.22,1,.36,1),border-radius .55s ease,opacity .3s ease;animation:btPulse 2.2s ease-in-out infinite;}',
    '@keyframes btPulse{0%,100%{box-shadow:0 0 0 0 var(--bt-glow)}50%{box-shadow:0 0 0 7px var(--bt-glow0)}}',
    '@keyframes btIn{from{opacity:0;transform:translateY(8px) scale(.98)}to{opacity:1;transform:none}}',
    '@keyframes btWord{from{opacity:0;filter:blur(3px)}to{opacity:1;filter:none}}',
    '@keyframes btFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}',
    '@keyframes btWiggle{0%,100%{transform:rotate(0)}20%{transform:rotate(-6deg)}40%{transform:rotate(5deg)}60%{transform:rotate(-2deg)}80%{transform:rotate(0)}}',
    '@keyframes btHalo{0%,100%{opacity:.55;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}',
    '.bt-card{position:fixed;width:300px;max-width:calc(100vw - 24px);border-radius:22px;padding:16px 20px 18px;box-sizing:border-box;animation:btIn .38s cubic-bezier(.2,.8,.3,1) both;transition:left .45s cubic-bezier(.22,1,.36,1),top .45s cubic-bezier(.22,1,.36,1);}',
    '.bt-card.bt-w{width:340px;padding:28px 28px 20px;text-align:center;border-radius:28px;}',
    '.bt-head{display:flex;align-items:center;gap:8px;height:32px;margin-bottom:12px;}',
    '.bt-av{width:46px;height:46px;flex:none;object-fit:contain;margin:0 0 0 -6px;filter:drop-shadow(0 8px 12px rgba(253,126,20,.32));animation:btFloat 2.8s ease-in-out infinite;}',
    '.bt-who{font-size:14px;font-weight:800;}',
    '.bt-n{font-size:12px;font-weight:700;margin-left:auto;font-variant-numeric:tabular-nums;}',
    '.bt-x{border:0;background:transparent;font:inherit;font-size:13px;font-weight:700;cursor:pointer;padding:6px 8px;border-radius:8px;margin-right:-8px;}',
    '.bt-t{margin:0 0 6px;font-size:18px;font-weight:800;letter-spacing:-.01em;line-height:1.3;text-wrap:balance;}',
    '.bt-w .bt-t{font-size:24px;margin-bottom:8px;}',
    '.bt-b{margin:0;font-size:15px;font-weight:600;line-height:1.5;text-wrap:balance;}',
    '.bt-w .bt-b{font-size:16px;}',
    '.bt-b span{display:inline-block;white-space:pre;animation:btWord .32s ease both;}',
    '.bt-foot{display:flex;align-items:center;gap:6px;margin-top:16px;}',
    '.bt-bar{flex:1;display:flex;gap:4px;margin-right:8px;}',
    '.bt-bar i{flex:1;height:4px;border-radius:2px;transition:background .3s ease;}',
    '.bt-btn{height:40px;padding:0 18px;border:0;border-radius:999px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:filter .15s ease,transform .15s ease;}',
    '.bt-btn:hover{filter:brightness(1.07);transform:translateY(-1px);}',
    '.bt-ghost{background:transparent;}',
    '.bt-wbtns{display:flex;flex-direction:column;gap:4px;margin-top:24px;}',
    '.bt-wbtns .bt-btn{height:48px;justify-content:center;font-size:16px;}'
    ,'.bt-wbtns .bt-ghost{height:40px;}',
    '.bt-wav{position:relative;width:60px;height:60px;margin:0 auto 16px;animation:btFloat 2.8s ease-in-out infinite;}',
    '.bt-wav img{position:relative;width:60px;height:60px;object-fit:contain;filter:drop-shadow(0 10px 13px rgba(253,126,20,.3));}',
    '.bt-wav:before{content:"";position:absolute;inset:-14px;border-radius:50%;background:radial-gradient(closest-side,var(--bt-halo),transparent);animation:btHalo 2.6s ease-in-out infinite;}',
    '.bt-eye{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 11px;border-radius:999px;font-size:12px;font-weight:700;margin-bottom:12px;}',
    '.bt-caret{position:absolute;width:14px;height:14px;transform:rotate(45deg);}',
    '.bt-kbd{font-size:11.5px;font-weight:600;margin-top:12px;}',
    '@media (prefers-reduced-motion:reduce){.bt-spot,.bt-ring,.bt-card,.bt-blur{transition:none !important;}.bt-ring,.bt-wav,.bt-wav:before,.bt-wav img,.bt-av,.bt-card,.bt-b span{animation:none !important;}}'
  ].join('');

  /* ---------- the running tour ---------- */
  var run = null;

  function words(s, base) {
    return s.split(/(\s+)/).map(function (w, i) {
      if (/^\s+$/.test(w)) return w;
      return '<span style="animation-delay:' + (base + i * 14) + 'ms">' + w.replace(/</g, '&lt;') + '</span>';
    }).join('');
  }

  function rectOf(els, pad) {
    var L = 1e9, T = 1e9, R = -1e9, B = -1e9;
    els.forEach(function (el) { var r = el.getBoundingClientRect(); L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom); });
    if (L > R) return null;
    return { left: L - pad, top: T - pad, width: R - L + pad * 2, height: B - T + pad * 2 };
  }

  function start(force) {
    if (run) return;
    var tour = TOURS[KEY]; if (!tour) return;
    if (!document.getElementById('bt-css')) { var st = document.createElement('style'); st.id = 'bt-css'; st.textContent = CSS; document.head.appendChild(st); }
    var C = theme();
    var root = document.createElement('div'); root.className = 'bt-root'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Tour of this page');
    root.style.setProperty('--bt-glow', 'rgba(116,192,252,.55)'); root.style.setProperty('--bt-glow0', 'rgba(116,192,252,0)'); root.style.setProperty('--bt-halo', isDark() ? 'rgba(252,196,25,.34)' : 'rgba(252,196,25,.42)');
    root.innerHTML = '<div class="bt-catch"></div><div class="bt-blur"></div><div class="bt-spot"></div><div class="bt-ring"></div>';
    document.body.appendChild(root);
    run = { root: root, i: -1, steps: tour.steps, C: C, spot: root.querySelector('.bt-spot'), blur: root.querySelector('.bt-blur'), ring: root.querySelector('.bt-ring'), card: null };
    run.spot.style.boxShadow = '0 0 0 200vmax ' + C.dim;
    run.ring.style.border = '2px solid ' + C.ring;
    centerSpot();
    document.addEventListener('keydown', onKey, true);
    addEventListener('resize', relayout); addEventListener('scroll', relayout, true);
    /* pages animate (toolbars slide in, cards settle): keep the spotlight on its target */
    run.tick = setInterval(relayout, 200);
    go(0, 1);
  }

  /* the blur layer covers the screen except a rounded hole where the spotlight is */
  function hole(x, y, w, h, rad) {
    if (!run || !run.blur) return;
    var W = innerWidth, H = innerHeight, r = Math.max(0, Math.min(rad, w / 2, h / 2)), R = x + w, B = y + h, f = function (n) { return Math.round(n * 10) / 10; };
    run.blur.style.clipPath = "path(evenodd, 'M0 0H" + W + "V" + H + "H0Z" +
      "M" + f(x + r) + " " + f(y) + "H" + f(R - r) + "A" + f(r) + " " + f(r) + " 0 0 1 " + f(R) + " " + f(y + r) + "V" + f(B - r) +
      "A" + f(r) + " " + f(r) + " 0 0 1 " + f(R - r) + " " + f(B) + "H" + f(x + r) + "A" + f(r) + " " + f(r) + " 0 0 1 " + f(x) + " " + f(B - r) +
      "V" + f(y + r) + "A" + f(r) + " " + f(r) + " 0 0 1 " + f(x + r) + " " + f(y) + "Z')";
  }

  function centerSpot() {
    hole(innerWidth / 2, innerHeight / 2, 0, 0, 0);
    var s = run.spot.style, r = run.ring.style;
    s.left = innerWidth / 2 + 'px'; s.top = innerHeight / 2 + 'px'; s.width = '0px'; s.height = '0px'; s.borderRadius = '50%';
    r.left = innerWidth / 2 + 'px'; r.top = innerHeight / 2 + 'px'; r.width = '0px'; r.height = '0px'; r.opacity = '0';
  }

  function stop(seen) {
    if (!run) return;
    var root = run.root; clearInterval(run.tick); run = null;
    document.removeEventListener('keydown', onKey, true);
    removeEventListener('resize', relayout); removeEventListener('scroll', relayout, true);
    root.style.transition = 'opacity .22s ease'; root.style.opacity = '0';
    setTimeout(function () { root.remove(); }, 230);
    if (seen) { try { localStorage.setItem(LS, '0'); } catch (e) {} }
  }

  function onKey(e) {
    if (!run) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stop(true); }
    else if (e.key === 'ArrowRight' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); back(); }
  }
  function next() { if (!run) return; if (run.i >= run.steps.length - 1) stop(true); else go(run.i + 1, 1); }
  function back() { if (!run || run.i <= 0) return; go(run.i - 1, -1); }

  /* go to step i; a step whose target is not on screen is passed over in the direction of travel */
  function go(i, dir) {
    if (!run) return;
    var st = run.steps[i];
    if (!st) { stop(true); return; }
    if (!st.welcome) {
      var els = st.at();
      if (!els.length) { if (i + dir >= 0 && i + dir < run.steps.length) return go(i + dir, dir); if (dir > 0) stop(true); return; }
      var r0 = els[0].getBoundingClientRect();
      if (r0.top < 0 || r0.bottom > innerHeight || r0.left < 0 || r0.right > innerWidth) {
        try { els[0].scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); } catch (e) {}
        run.i = i; run.els = els; drawCard(); setTimeout(relayout, 420); return;
      }
      run.els = els;
    } else run.els = null;
    run.i = i;
    drawCard();
  }

  function relayout() { if (run) requestAnimationFrame(placeAll); }

  function drawCard() {
    var st = run.steps[run.i], C = run.C, n = run.steps.length;
    if (run.card) { var old = run.card; old.style.transition = 'opacity .16s ease'; old.style.opacity = '0'; setTimeout(function () { old.remove(); }, 170); }
    var card = document.createElement('div'); card.className = 'bt-card' + (st.welcome ? ' bt-w' : '');
    card.style.background = C.card; card.style.border = '1px solid ' + C.line; card.style.boxShadow = C.shadow; card.style.color = C.ink;
    var last = run.i === n - 1;
    if (st.welcome) {
      card.innerHTML =
        '<div class="bt-wav"><img src="spark-mascot-sm.png" alt="Spark"></div>' +
        '<h2 class="bt-t">' + st.t + '</h2>' +
        '<p class="bt-b" style="color:' + C.body + '">' + words(st.b, 120) + '</p>' +
        '<div class="bt-wbtns">' +
          '<button class="bt-btn bt-go" style="background:' + C.acc + ';color:' + C.accInk + '">Show me! <i class="ti ti-arrow-right" style="font-size:18px"></i></button>' +
          '<button class="bt-btn bt-ghost bt-skip" style="color:' + C.mute + '">Skip</button>' +
        '</div>';
    } else {
      var bar = ''; for (var k = 1; k < n; k++) bar += '<i style="background:' + (k <= run.i ? C.acc : C.track) + '"></i>';
      card.innerHTML =
        '<div class="bt-caret"></div>' +
        '<div class="bt-head"><img class="bt-av" src="spark-mascot-sm.png" alt=""><span class="bt-who" style="color:' + C.spark + '">Spark</span>' +
          '<span class="bt-n"></span>' +
          '<button class="bt-x bt-skip" style="color:' + C.mute + '">Skip</button></div>' +
        '<h3 class="bt-t">' + st.t + '</h3>' +
        '<p class="bt-b" style="color:' + C.body + '">' + words(st.b, 60) + '</p>' +
        '<div class="bt-foot"><div class="bt-bar">' + bar + '</div>' +
          (run.i > 1 ? '<button class="bt-btn bt-ghost bt-back" style="color:' + C.body + '">Back</button>' : '') +
          '<button class="bt-btn bt-go" style="background:' + C.acc + ';color:' + C.accInk + '">' + (last ? (st.cta || 'Done') : 'Next') + ' <i class="ti ti-' + (last ? 'check' : 'arrow-right') + '" style="font-size:16px"></i></button>' +
        '</div>';
    }
    run.root.appendChild(card); run.card = card;
    card.querySelector('.bt-go').addEventListener('click', next);
    card.querySelector('.bt-skip').addEventListener('click', function () { stop(true); });
    var b = card.querySelector('.bt-back'); if (b) b.addEventListener('click', back);
    placeAll();
    setTimeout(function () { try { card.querySelector('.bt-go').focus({ preventScroll: true }); } catch (e) {} }, 40);
  }

  function placeAll() {
    if (!run || !run.card) return;
    var st = run.steps[run.i], card = run.card, C = run.C;
    if (st.welcome || !run.els) {
      centerSpot();
      card.style.left = Math.max(12, (innerWidth - card.offsetWidth) / 2) + 'px';
      card.style.top = Math.max(12, (innerHeight - card.offsetHeight) / 2) + 'px';
      return;
    }
    var r = rectOf(run.els, st.pad == null ? 8 : st.pad); if (!r) return;
    var rad = st.round ? Math.min(r.width, r.height) / 2 : 16;
    var s = run.spot.style, g = run.ring.style;
    s.left = r.left + 'px'; s.top = r.top + 'px'; s.width = r.width + 'px'; s.height = r.height + 'px'; s.borderRadius = rad + 'px';
    hole(r.left, r.top, r.width, r.height, rad);
    g.left = r.left - 3 + 'px'; g.top = r.top - 3 + 'px'; g.width = r.width + 6 + 'px'; g.height = r.height + 6 + 'px'; g.borderRadius = rad + 3 + 'px'; g.opacity = '1';
    /* the card goes where there is room: below, above, right, then left of the spotlight */
    var cw = card.offsetWidth, ch = card.offsetHeight, gap = 18, m = 12, x, y, side;
    if (r.top + r.height + gap + ch <= innerHeight - m) { side = 'bottom'; y = r.top + r.height + gap; x = r.left + r.width / 2 - cw / 2; }
    else if (r.top - gap - ch >= m) { side = 'top'; y = r.top - gap - ch; x = r.left + r.width / 2 - cw / 2; }
    else if (r.left + r.width + gap + cw <= innerWidth - m) { side = 'right'; x = r.left + r.width + gap; y = r.top + r.height / 2 - ch / 2; }
    else if (r.left - gap - cw >= m) { side = 'left'; x = r.left - gap - cw; y = r.top + r.height / 2 - ch / 2; }
    /* a target that fills the screen: the card sits inside it, near its bottom edge */
    else { side = 'inside'; x = r.left + r.width / 2 - cw / 2; y = Math.min(r.top + r.height, innerHeight) - ch - 24; }
    x = Math.max(m, Math.min(x, innerWidth - cw - m)); y = Math.max(m, Math.min(y, innerHeight - ch - m));
    card.style.left = x + 'px'; card.style.top = y + 'px';
    var c = card.querySelector('.bt-caret');
    if (c) {
      c.style.background = C.card; c.style.border = '1px solid ' + C.line;
      var cx = Math.max(18, Math.min(r.left + r.width / 2 - x - 7, cw - 32)), cy = Math.max(18, Math.min(r.top + r.height / 2 - y - 7, ch - 32));
      c.style.left = c.style.top = c.style.right = c.style.bottom = '';
      c.style.borderRight = c.style.borderBottom = c.style.borderLeft = c.style.borderTop = '1px solid ' + C.line;
      if (side === 'bottom') { c.style.top = '-8px'; c.style.left = cx + 'px'; c.style.borderRight = c.style.borderBottom = '0'; }
      else if (side === 'top') { c.style.bottom = '-8px'; c.style.left = cx + 'px'; c.style.borderLeft = c.style.borderTop = '0'; }
      else if (side === 'right') { c.style.left = '-8px'; c.style.top = cy + 'px'; c.style.borderTop = c.style.borderRight = '0'; }
      else if (side === 'left') { c.style.right = '-8px'; c.style.top = cy + 'px'; c.style.borderLeft = c.style.borderBottom = '0'; }
      c.style.display = side === 'inside' ? 'none' : '';
    }
  }

  function isFirst() { try { return localStorage.getItem(LS) !== '0'; } catch (e) { return false; } }

  /* first visit: wait for the page to settle, and for the first spotlight target to exist */
  function boot() {
    if (!isFirst()) return;
    var tour = TOURS[KEY], tries = 0;
    var firstAt = tour.steps.filter(function (s) { return !s.welcome; })[0];
    (function wait() {
      if (run || !isFirst()) return;
      if ((firstAt && firstAt.at().length) || ++tries > 40) start();
      else setTimeout(wait, 250);
    })();
  }
  function ready(fn) { if (document.readyState === 'complete') setTimeout(fn, TOURS[KEY].delay); else addEventListener('load', function () { setTimeout(fn, TOURS[KEY].delay); }); }
  ready(boot);

  /* the viewer's "first time on this page" switches */
  addEventListener('storage', function (e) {
    if (e.key !== LS && e.key !== null) return;
    if (isFirst()) { if (!run) start(); } else stop(false);
  });

  window.byjusTour = { start: function () { try { localStorage.removeItem(LS); } catch (e) {} start(); }, stop: function () { stop(true); }, key: KEY };
})();
