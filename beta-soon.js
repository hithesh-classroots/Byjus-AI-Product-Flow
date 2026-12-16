/* Byjus.AI beta: the "goes live at launch" sheet.

   Features that exist in the full product but not in the beta (goals, Ask Vyom
   chat, doubt solving, homework help, practice from search, the Daily Quest,
   free help, stars and orbs) stay visible, so the beta looks like the product.
   Tapping one opens this sheet instead of the feature.

   Call window.byjusSoon('goals'), or mark any element data-beta-soon="goals".
   Follows the page's theme (data-theme on <html>). */
(function () {
  if (window.byjusSoon) return;

  var F = {
    goals:    { icon: 'target',          tint: '#f08c00', name: 'Goals with Vyom',       line: 'Set a goal, pick a finish date, and Vyom plans each day for you.' },
    ask:      { icon: 'message-chatbot', tint: '#7048e8', name: 'Ask Vyom anything',     line: 'Chat with Vyom about any question, any time, and get it explained step by step.' },
    doubt:    { icon: 'help-hexagon',    tint: '#7048e8', name: 'Doubt solving',         line: 'Type or snap a doubt and Vyom breaks it down with you.' },
    homework: { icon: 'notebook',        tint: '#1c7ed6', name: 'Homework help',         line: 'Snap a homework question and solve it together, one step at a time.' },
    practice: { icon: 'search',          tint: '#0ca678', name: 'Practice from search',  line: 'Search any topic and get a practice set made for it.' },
    school:   { icon: 'school',          tint: '#f76707', name: 'Class sync',            line: 'Tell Vyom what is happening in class and your lessons follow along.' },
    quest:    { icon: 'bolt',            tint: '#1c7ed6', name: 'Daily Quest',           line: 'A few quick questions every day to keep your streak going.' },
    help:     { icon: 'lifebuoy',        tint: '#7048e8', name: 'Free help',             line: 'Your free doubts, homework help and practice for the week.' },
    rewards:  { icon: 'star-filled',     tint: '#f59f00', name: 'Stars and orbs',        line: 'Earn stars and orbs as you learn, and spend them on rewards.' },
    profile:  { icon: 'user-circle',     tint: '#1c7ed6', name: 'This part of Profile',  line: 'Study groups, rewards and more come with the full product.' }
  };

  function dark() { return document.documentElement.getAttribute('data-theme') === 'dark' || window.byjusTheme === 'dark'; }

  var css = [
    '@keyframes bsIn{from{opacity:0}to{opacity:1}}',
    '@keyframes bsUp{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}',
    '@keyframes bsGlow{0%,100%{transform:scale(1);opacity:.55}50%{transform:scale(1.12);opacity:.9}}',
    '.bs-wrap{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;animation:bsIn .2s ease both;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}',
    '.bs-back{position:absolute;inset:0;backdrop-filter:blur(6px) saturate(1.1);-webkit-backdrop-filter:blur(6px) saturate(1.1);}',
    '.bs-card{position:relative;width:min(380px,100%);border-radius:22px;padding:30px 26px 22px;text-align:center;animation:bsUp .32s cubic-bezier(.2,.8,.3,1) both;overflow:hidden;}',
    '.bs-ic{position:relative;width:64px;height:64px;margin:0 auto 16px;border-radius:18px;display:grid;place-items:center;font-size:30px;}',
    '.bs-ic:before{content:"";position:absolute;inset:-10px;border-radius:24px;animation:bsGlow 2.6s ease-in-out infinite;z-index:-1;}',
    '.bs-pill{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 11px;border-radius:999px;font-size:12px;font-weight:700;letter-spacing:.02em;margin-bottom:12px;}',
    '.bs-t{font-size:21px;font-weight:800;letter-spacing:-.01em;line-height:1.25;margin:0 0 8px;}',
    '.bs-p{font-size:15px;font-weight:500;line-height:1.5;margin:0 0 6px;}',
    '.bs-n{font-size:13.5px;font-weight:600;line-height:1.5;margin:10px 0 20px;padding:10px 12px;border-radius:12px;}',
    '.bs-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:46px;border:0;border-radius:13px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;transition:filter .15s ease,transform .15s ease;}',
    '.bs-btn:hover{filter:brightness(1.06);transform:translateY(-1px);}',
    '.bs-x{position:absolute;top:12px;right:12px;width:34px;height:34px;border:0;border-radius:10px;display:grid;place-items:center;cursor:pointer;font-size:18px;background:transparent;}',
    '@media (prefers-reduced-motion:reduce){.bs-wrap,.bs-card,.bs-ic:before{animation:none !important;}}'
  ].join('');

  var open = null;
  function close() {
    if (!open) return;
    var w = open; open = null;
    w.style.transition = 'opacity .16s ease'; w.style.opacity = '0';
    setTimeout(function () { w.remove(); }, 170);
    document.removeEventListener('keydown', onKey, true);
  }
  function onKey(e) { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); close(); } }

  window.byjusSoon = function (key) {
    var f = F[key] || F.ask;
    if (open) close();
    if (!document.getElementById('bs-css')) { var st = document.createElement('style'); st.id = 'bs-css'; st.textContent = css; document.head.appendChild(st); }
    var D = dark();
    var C = D
      ? { back: 'rgba(10,8,20,.62)', card: '#262038', line: '#3d3459', ink: '#ece8f7', dim: '#b9b3d1', note: 'rgba(205,199,222,.07)', pillBg: 'rgba(77,163,240,.16)', pill: '#74c0fc', btn: '#4da3f0', btnInk: '#1a1526', x: '#918aac', shadow: '0 30px 70px -20px rgba(0,0,0,.8)' }
      : { back: 'rgba(33,26,74,.34)', card: '#ffffff', line: 'rgba(112,72,232,.14)', ink: '#211a4a', dim: '#5c5f8a', note: '#f8f7fd', pillBg: '#e7f5ff', pill: '#1864ab', btn: 'linear-gradient(180deg,#4dabf7,#1c7ed6)', btnInk: '#ffffff', x: '#868e96', shadow: '0 30px 70px -24px rgba(33,26,74,.45)' };
    var w = document.createElement('div');
    w.className = 'bs-wrap'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'bs-title');
    w.innerHTML =
      '<div class="bs-back" style="background:' + C.back + '"></div>' +
      '<div class="bs-card" style="background:' + C.card + ';border:1px solid ' + C.line + ';box-shadow:' + C.shadow + ';color:' + C.ink + '">' +
        '<div aria-hidden="true" style="position:absolute;left:50%;top:-120px;width:300px;height:220px;transform:translateX(-50%);border-radius:50%;background:radial-gradient(closest-side,' + f.tint + (D ? '33' : '22') + ',transparent);pointer-events:none"></div>' +
        '<button class="bs-x" aria-label="Close" style="color:' + C.x + '"><i class="ti ti-x"></i></button>' +
        '<div class="bs-ic" style="background:' + f.tint + (D ? '26' : '17') + ';color:' + f.tint + '"><i class="ti ti-' + f.icon + '"></i>' +
          '<span aria-hidden="true" style="position:absolute;inset:-10px;border-radius:24px;background:' + f.tint + (D ? '14' : '0d') + ';z-index:-1"></span></div>' +
        '<div class="bs-pill" style="background:' + C.pillBg + ';color:' + C.pill + '"><i class="ti ti-rocket" style="font-size:14px"></i>Coming at launch</div>' +
        '<h2 id="bs-title" class="bs-t">' + f.name + ' goes live at launch</h2>' +
        '<p class="bs-p" style="color:' + C.dim + '">' + f.line + '</p>' +
        '<div class="bs-n" style="background:' + C.note + ';color:' + C.dim + '">You are using the Byjus.AI beta. Lessons and practice for every chapter are ready now.</div>' +
        '<button class="bs-btn bs-ok" style="background:' + C.btn + ';color:' + C.btnInk + '">Got it</button>' +
      '</div>';
    document.body.appendChild(w);
    open = w;
    w.querySelector('.bs-back').addEventListener('click', close);
    w.querySelector('.bs-x').addEventListener('click', close);
    var ok = w.querySelector('.bs-ok'); ok.addEventListener('click', close);
    document.addEventListener('keydown', onKey, true);
    setTimeout(function () { try { ok.focus({ preventScroll: true }); } catch (e) {} }, 30);
  };

  /* Anything marked data-beta-soon opens the sheet, ahead of any handler the page already has. */
  window.addEventListener('click', function (e) {
    var t = e.target && e.target.closest && e.target.closest('[data-beta-soon]');
    if (!t) return;
    e.preventDefault(); e.stopPropagation();
    window.byjusSoon(t.getAttribute('data-beta-soon'));
  }, true);
})();
