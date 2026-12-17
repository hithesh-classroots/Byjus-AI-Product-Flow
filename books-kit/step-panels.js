/* StepPanels — the three-panel step layout, a design-kit component (KIT.51; Hithesh, 10 Nov: "I don't want this
   full-screen build to be a baked experience or procedure. I want this to be parameterized / built as a function component").

   It owns the layout and the navigation only: the panels, the list of steps, which steps are done / current / to come, looking
   back at a done step and coming back. What a step says, how it is answered and what the picture shows belong to whoever
   mounts it (the practice player today, the user-facing app next): they come in through slots and callbacks.

     const sp = StepPanels.mount(host, params)

   params (every key optional except steps; the defaults are StepPanels.defaults):
     steps          [{ name, title? }]           one per step; name is shown in the nav, title as its tooltip
     columns        { nav: 210, mid: 1, visual: 1.05 }   nav in px, mid and visual as shares of what is left
     order          ['nav', 'mid', 'visual']     the panels left to right, outside the frame; in the zones (the 16:9 frame) the
                                                  order, the nav and picture widths and the gap are the design language's
                                                  layouts (window.__FRAME_LAYOUTS, frame-layouts.js), never the host's
     gap            26                            px between panels
     designWidth    1280                          the width it is laid out at (its host scales it, as the player's canvas)
     minWidth       900                           below this the host should not use the panels (StepPanels.fits)
     lookBack       true                          a done step can be opened again
     future         'named'                       steps to come: 'named' (every step's name listed from the start, closed:
                                                  Hithesh, 16 Nov, later that day: numbers alone left the list with no
                                                  context, "revealing some of the answers sometimes is a lesser evil";
                                                  design file DL-future-step-names) | 'numbered' (number only) | 'hidden'
     tick           true                          a done step shows a tick instead of its number
     labels         { pill, at, start, back, done, backTo, backToEnd }   texts; {k} and {n} are filled in
     onLook(k)                                    a done step k is opened: set the picture as it stood then
     onBack(k)                                    back to the current step k (k = n when all are done): restore the picture
   the fixed zones (Hithesh, 11 Nov: "The place where the question statement, options, figures, feedback, and CTA buttons are
   shown is always fixed.. and there are some morphing states when we move from on 'your own' to 'step by step' to 'see it
   done'"; KIT.52):
     zones          false                         true: one mount carries all three forms; the picture's column keeps one
                                                  width in every form, a feedback strip and a row of buttons sit under the
                                                  panels at fixed places, and the forms change into one another (setMode)
     mode           'steps'                       the form it opens in: 'own' (no steps list, no head), 'steps', 'see'
     frame          'none'                        'card': in Step by step and See it done the panels sit in one bordered card
                                                  (KIT.50); On your own stays on the canvas
     height         null                          the panels' least height in design px, so the strip and the buttons do not
                                                  move as a form's content changes (zones: 540 when not set); 'fill': the
                                                  panels, the strip and the buttons are fixed rows of the host's height
                                                  (the 16:9 frame), the picture fills its box and every zone keeps its
                                                  content inside it (the steps list, the middle and the strip scroll)
     strip          62                            with height 'fill': the strip's row in design px (two lines of its type)
     actionsH       48                            with height 'fill': the buttons' row in design px
     onSay(text, tone)                            every line the strip shows, for a host that also says it elsewhere (Max)
     decorate(el)                                 sets the maths in the strip's line as the host sets it elsewhere (a fraction top
                                                  over bottom, #264); the strip's text is otherwise plain

   Returns the component's handle:
     visual                                       the element the picture goes in
     foot                                         an element under the middle panel's body, always shown (a host's controls,
                                                  such as See it done's play bar); hidden while empty
     show(k, el)                                  step k is current; el is what the middle panel shows for it; k = -1 is
                                                  before the first step (nothing current yet: labels.start)
     complete(k, el, shown)                       step k is done; el is how it shows when looked back on; shown: it was
                                                  finished by reveal (two misses), so it keeps its number, not the tick
     finish(el)                                   every step is done; el is the end (the answer)
     look(k) / back()                             the same as the nav and the back button
     state()                                      { at, viewing, n, mode }
     destroy()
   and with zones:
     feedback / actions                           the strip's and the buttons' elements
     setMode(m, { pill })                         changes form in place: the steps list opens or closes, the frame comes or
                                                  goes, the picture's column stays put; pill is the head's label
     own(el)                                      On your own's content in the middle (the steps list closed)
     say(text, tone)                              the strip: tone 'bad' | 'ok' | 'info'; '' clears it (its place stays)
     setActions([{ label, kind, onClick, disabled }])   the buttons, primary first ('primary' | 'secondary')
     stage(on)                                    On your own with the answer on the picture: the picture takes the whole
                                                  width, centred; the next form shrinks it into its column (KIT.52)
     say(text, 'rest')                            the strip's resting line, before any answer (the input's cue)
     morph(fn, { picture, rect, settle, ready }) one form into the next: fn draws it; the layout is final at once, the
                                                  picture glides from its old place, ghosts hold the new contents' places,
                                                  then the contents fade in (KIT.52). Reduced motion: the fade only
*/
window.StepPanels = (function () {
  'use strict';
  const defaults = {
    columns: { nav: 210, mid: 1, visual: 1.05 }, order: ['nav', 'mid', 'visual'], gap: 26, designWidth: 1280, minWidth: 900,
    lookBack: true, future: 'named', tick: true, zones: false, mode: 'steps', frame: 'none', height: null,
    labels: { pill: 'Step-by-step', at: 'Step {k} of {n}', start: 'Read the question', back: 'Looking back · done earlier', done: 'Done',
      backTo: 'Back to step {k} ›', backToEnd: 'Back to the answer ›', hint: 'Hint' },
  };
  const merge = p => ({ ...defaults, ...p, columns: { ...defaults.columns, ...(p.columns || {}) }, labels: { ...defaults.labels, ...(p.labels || {}) } });
  /* the picture's glide (--cc-enter on --cc-ease-move), then the contents' fade (--cc-restate, the step one --cc-press after the list):
     Content Canvas's timing tokens, read from the page, never Books' own numbers (4 Dec 2026) */
  const ccMs = (e, n) => { const v = getComputedStyle(e).getPropertyValue('--cc-' + n).trim(); return (parseFloat(v) || 0) * (/[^m]s$/.test(v) ? 1000 : 1); };
  const GLIDE = e => ccMs(e, 'enter'), REVEAL = e => ccMs(e, 'restate') + ccMs(e, 'press');
  const fill = (t, k, n) => String(t).replace(/\{k\}/g, k).replace(/\{n\}/g, n);
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; kids.forEach(c => c != null && e.append(c)); return e; };

  /* the frame's layouts (KIT.52; Hithesh, 24 Nov 2026: "Let's not hard code the panel order … the same layouts has to reflect in
     the methods and also the review board"): in the fixed zones, the panels' order and widths are the design language's
     (DL-layout-own-beside, -own-parts, -steps-panels, -see-panels), read by qsandbox/kit.py frame_layouts() into frame-layouts.js
     (window.__FRAME_LAYOUTS), loaded before this file. A host's own order, columns and gap apply only outside the frame. */
  const kitFrame = () => { const K = typeof window !== 'undefined' && window.__FRAME_LAYOUTS; return K && Array.isArray(K.order) ? K : null; };
  let warned = false;
  function mount(host, params) {
    const p = merge(params || {}), S = p.steps || [], n = S.length, L = p.labels;
    if (p.zones) { const K = kitFrame();
      if (K) { p.order = K.order.slice(); p.columns = { ...p.columns, nav: K.columns.nav, picture: K.columns.picture }; p.gap = K.gap; }
      else if (!warned) { warned = true; console.warn('StepPanels: frame-layouts.js is not loaded, so the panels fall back to the defaults, not the design language\'s layouts'); } }
    const root = el('div', 'sx'), nav = el('nav', 'sx-nav'), mid = el('div', 'sx-mid'), visual = el('div', 'sx-visual');
    nav.setAttribute('aria-label', 'Steps');
    root.style.setProperty('--sx-nav', p.columns.nav + 'px');
    root.style.setProperty('--sx-mid', p.columns.mid + 'fr');
    root.style.setProperty('--sx-visual', p.columns.visual + 'fr');
    root.style.setProperty('--sx-gap', p.gap + 'px');
    const parts = { nav, mid, visual };
    if (p.zones) {
      /* fixed zones: the picture's column is a width in px, worked out once from the shares with the steps list open, so
         it never moves when the list opens or closes; the gaps are columns of their own, so a closed list takes its gap
         with it. The columns glide (--cc-morph) from one form to the next. */
      /* columns.picture (design px, from the kit's layouts) sets it outright; without it, the shares */
      const share = p.columns.visual / (p.columns.mid + p.columns.visual);
      root.style.setProperty('--sx-vispx', (p.columns.picture > 0 ? p.columns.picture : Math.round((p.designWidth - p.columns.nav - 2 * p.gap - 2 * 18) * share)) + 'px');
      root.classList.add('sx-z');
      /* the picture's column is --sx-visw when set (the stage: 100%, KIT.52) and its fixed px width otherwise; the gap beside the
         middle is --sx-gap2 when set (the stage: 0), so on the stage the picture takes the whole width and shrinks into its
         column as the next form opens */
      const col = k => k === 'nav' ? 'var(--sx-navw)' : k === 'visual' ? 'var(--sx-visw,var(--sx-vispx))' : 'minmax(0,1fr)';
      const cols = []; p.order.forEach((k, i) => { if (i) cols.push(p.order[i - 1] === 'nav' || k === 'nav' ? 'var(--sx-gap1)' : 'var(--sx-gap2,var(--sx-gap))'); cols.push(col(k)); });
      root.style.gridTemplateColumns = cols.join(' '); root.style.columnGap = '0';
      p.order.forEach((k, i) => { parts[k].style.gridColumn = String(2 * i + 1); parts[k].style.gridRow = '1'; });
      /* height 'fill': the panels take what their host leaves them (the 16:9 frame, KIT.45). Fixed rows (Hithesh, 16 Nov:
         "the frame should have stayed the same"): the panels, the strip and the buttons are rows of set heights (the strip
         p.strip, the buttons p.actionsH), so the panels' height is the host's height less two constants, the same in every
         form and for every question; nothing is measured from content, and a long hint never squeezes the picture. */
      if (p.height === 'fill') root.classList.add('sx-fillh');   /* the rows are set on the box, below */
      else root.style.setProperty('--sx-minh', (p.height || 540) + 'px');
    } else root.style.gridTemplateColumns = p.order.map(k => k === 'nav' ? 'var(--sx-nav)' : `minmax(0,var(--sx-${k}))`).join(' ');
    p.order.forEach(k => root.append(parts[k]));
    if (p.stacked) root.classList.add('sx-stacked');   /* a phone: one column, picture, then steps (B261) */
    const pill = el('span', 'sx-pill', L.pill), where = el('span', 'sx-where'), backB = el('button', 'sx-back'), body = el('div', 'sx-body'), foot = el('div', 'sx-foot');
    backB.type = 'button'; backB.hidden = true; backB.onclick = () => back();
    /* the head carries no form label and no 'Step k of n' (Hithesh, 16 Nov: "that information is completely useless"): it shows only while a done
       step is looked back on, with the way back */
    const head = el('div', 'sx-head', where, backB); pill.hidden = true; mid.append(head, body, foot);
    const items = S.map((s, k) => { const b = el('button', 'sx-it', el('span', 'sx-n', String(k + 1)), el('span', 'sx-t', String(s.name || 'Step ' + (k + 1))));
      b.type = 'button'; b._name = String(s.name || 'Step ' + (k + 1)); b._title = s.title || ''; b.onclick = () => look(k); nav.append(b); return b; });
    /* the strip and the buttons, under the panels at fixed places (zones) */
    const feedback = el('div', 'sx-feedback'), actions = el('div', 'sx-actions'), box = p.zones ? el('div', 'sx-box', root, feedback, actions) : root;
    feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite');
    const fillH = p.zones && p.height === 'fill';
    if (fillH) { box.classList.add('sx-rows'); box.style.setProperty('--sx-striph', (p.strip || 62) + 'px'); box.style.setProperty('--sx-actsh', (p.actionsH || 48) + 'px'); }
    /* the middle's body scrolls when it holds more than the panels' height (zones, 12 Nov): a chip under it says there is
       more and takes the child down; a new step starts at its top, a step that grows (its working told) keeps its newest
       words in view, and the end and a step looked back on open at their top, so the answer is the first thing seen */
    const more = el('button', 'sx-morecue', 'More below ↓'); more.type = 'button'; more.hidden = true;
    let moreUp = () => {}, shownK = null;
    if (p.zones) {
      mid.insertBefore(more, foot);
      /* (F12, 9 Dec 2026) more is said only while something in the body stands below what shows: a body that overflows by its own space
         under the last card (its padding, a child's margin) says nothing, so the last card is whole and nothing stands on it */
      const hiddenBelow = (down = 0) => { const lim = body.getBoundingClientRect().bottom + 1;    /* content: words, a picture or a control; a wrapper's padding below its last child, or an empty layer over a card (.at-flash), is none */
        return [...body.querySelectorAll('*')].some(n => { if (!n.matches('img,svg,canvas,input,button,select,textarea') && ![...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return false;
          const r = n.getBoundingClientRect(); return (r.width || r.height) && r.top < r.bottom && r.bottom + down - 2 > lim && getComputedStyle(n).visibility !== 'hidden'; }); };
      /* (15 Dec 2026, G4 Q994) the chip's own room (its height, its margin, the middle's gap): a shown chip shortens the body, so a column
         judged against that shorter body would keep its own chip on after it had closed up to fit; each check is made as if it were gone */
      const chipRoom = () => { if (more.hidden) return 0; const c = getComputedStyle(more);
        return more.offsetHeight + (parseFloat(c.marginTop) || 0) + (parseFloat(c.marginBottom) || 0) + (parseFloat(getComputedStyle(mid).rowGap) || 0); };
      moreUp = () => {   /* a column a little too long closes up before it scrolls (B063: each form whole inside its frame) */
        const cr = chipRoom(), k = body.offsetHeight ? body.getBoundingClientRect().height / body.offsetHeight : 1;
        body.classList.remove('sx-fit'); if (body.scrollHeight - body.clientHeight - cr > 4 && !root.classList.contains('sx-stage') && hiddenBelow(body.scrollTop - cr * k)) body.classList.add('sx-fit');   /* by where it stands unscrolled, so scrolling never flips it */
        const m = body.scrollHeight - body.clientHeight - cr - body.scrollTop > 4 && !root.classList.contains('sx-stage') && hiddenBelow(-cr * k); body.classList.toggle('sx-more', m); more.hidden = !m;
        /* only a long body scrolls (B068): one that overflows by its own empty space, with nothing hidden, stands still (G4 Q65, Q248, Q768) */
        body.classList.toggle('sx-still', !m && body.scrollTop === 0); };
      more.onclick = () => body.scrollBy({ top: Math.max(80, body.clientHeight * 0.8), behavior: 'smooth' });
      body.addEventListener('scroll', moreUp, { passive: true });
      if (window.ResizeObserver) { const ro = new ResizeObserver(moreUp); ro.observe(body); new MutationObserver(() => { moreUp(); [...body.children].forEach(c => ro.observe(c)); }).observe(body, { childList: true }); }
    }
    const toTop = () => { body.scrollTop = 0; moreUp(); };
    const follow = () => requestAnimationFrame(() => { const over = body.scrollHeight - body.clientHeight; if (over > 4 && body.scrollTop < over)
      body.scrollTo({ top: over, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); moreUp(); });
    let mode = p.zones ? p.mode : 'steps', staged = false;
    const setMode = (m, o) => { mode = m; root.dataset.mode = m; root.classList.toggle('sx-card', p.frame === 'card' && m !== 'own'); root.classList.toggle('sx-stage', staged && m === 'own'); moreUp();
      if (o && o.pill != null) pill.textContent = o.pill; };
    host.append(box);

    const panes = [], revealed = new Set();
    let at = 0, viewing = null, cur = null, end = null, kept = null;
    const num = k => S.slice(0, k + 1).filter(s => !s.skip).length;   /* a step another listed step stands for (`skip`) is not listed, and not counted */
    const paint = () => {
      items.forEach((b, k) => { const done = k < at, now = viewing == null ? k === at : k === viewing;
        const ahead = k > at && at < n;
        b.hidden = !!(S[k] && S[k].skip) || (p.future === 'hidden' && ahead);
        /* a step not reached yet shows its number only: its name and its tooltip come when the child gets there */
        const veil = p.future === 'numbered' && ahead;
        const tx = b.querySelector('.sx-t'), want = veil ? '' : b._name;   /* Issues #322: a step's name sets its maths as the strip does (decorate: 7/8 top over bottom) */
        if (tx._was !== want) { tx.textContent = want; if (want && p.decorate) p.decorate(tx); tx._was = want; } b.classList.toggle('veiled', veil); b.classList.toggle('long', want.length > 32);   /* a long name is set smaller and wraps whole */
        if (veil || !b._title) b.removeAttribute('title'); else b.title = b._title;
        b.setAttribute('aria-label', veil ? 'Step ' + num(k) : num(k) + '. ' + b._name);
        b.disabled = !(done && p.lookBack) && !(k === at && at < n);
        b.classList.toggle('done', done); b.classList.toggle('now', now); b.setAttribute('aria-current', String(now));
        /* a step finished by reveal (two misses, the answer shown) keeps its number in the note hue, not the tick a solved step gets */
        b.classList.toggle('revealed', done && revealed.has(k));
        b.querySelector('.sx-n').textContent = done && p.tick && !revealed.has(k) ? '✓' : String(num(k)); });
      where.textContent = viewing != null ? L.back : ''; head.hidden = viewing == null;
      where.classList.toggle('back', viewing != null);
      backB.hidden = viewing == null; backB.textContent = at >= n ? L.backToEnd : fill(L.backTo, num(at), n);
      navShow();
    };
    /* the steps list scrolls inside its column when it holds more than the panels' height (zones, 16 Nov: G4 793.5-P2's six
       steps ran 28 px past the panels and the last one was cut off); the step in hand is kept in view. Its own scrollTop is
       moved, never scrollIntoView, which would also scroll the host's frame. */
    function navShow() {
      if (!p.zones || nav.scrollHeight <= nav.clientHeight + 1) return;
      const b = items[viewing != null ? viewing : Math.min(at, n - 1)]; if (!b) return;
      const nr = nav.getBoundingClientRect(), r = b.getBoundingClientRect(), s = (nr.height / nav.offsetHeight) || 1, pad = 8;
      if (r.top < nr.top + pad) nav.scrollTop -= (nr.top + pad - r.top) / s;
      else if (r.bottom > nr.bottom - pad) nav.scrollTop += (r.bottom - nr.bottom + pad) / s;
    }
    const look = k => {
      if (viewing != null && k === at) return back();
      if (!p.lookBack || !(k < at) || !panes[k]) return;
      /* the strip's line is the open step's: kept while an earlier one is looked back on (its own line said by onLook), put back after (B218) */
      if (viewing == null) kept = [feedback.className, [...feedback.childNodes]];
      feedback.className = 'sx-feedback'; feedback.replaceChildren();
      viewing = k; body.replaceChildren(panes[k]); toTop(); paint(); p.onLook && p.onLook(k);
    };
    const back = () => { if (viewing == null) return; viewing = null; if (kept) { feedback.className = kept[0]; feedback.replaceChildren(...kept[1]); kept = null; } body.replaceChildren(at >= n ? end : cur); toTop(); paint(); p.onBack && p.onBack(at); };
    paint(); if (p.zones) setMode(mode);
    /* the strip; hint: a hint said after the line (or alone), called a hint (KIT.53) */
    const say = (t, tone, hint) => { const any = !!(t || hint); feedback.className = 'sx-feedback' + (any ? ' on ' + (tone || 'info') : '');
      /* a miss (tone 'bad') with a hint: the verdict on top, 'Not quite' in bold, and the hint on its own line under a thin rule, marked 💡, never a
         second message run into the first (Hithesh, 26 Nov, #235: "the feedback … itself is the hint … Why to over complicate", option 1) */
      const miss = tone === 'bad' && !!hint, dec = x => p.decorate ? p.decorate(el('span', null, x)) || document.createTextNode(x) : document.createTextNode(x);
      /* a miss with a hint is two columns (Hithesh, 26 Nov, #235): the verdict on the left, 'Not quite · 2 tries left' on one line (Hithesh, 26 Nov); a rule; then the 💡, centred,
         and the hint beside it taking the rest of the width */
      const mt = miss && /^Not quite/.test(t || '') ? String(t).replace(/^Not quite\s*[·.]?\s*/, '') : null;
      if (mt != null) feedback.replaceChildren(el('span', 'sx-miss', el('span', 'sx-miss-v', el('span', null, el('b', null, 'Not quite'), mt ? ' · ' + mt : null)), el('span', 'sx-miss-h', el('span', 'sx-bulb', '💡'), el('span', 'sx-miss-t', dec(hint)))));
      else feedback.replaceChildren(...[t ? dec(t) : null, hint ? el('span', 'sx-hint', el('b', null, L.hint), ' ' + hint) : null].filter(Boolean));
      /* the strip is a fixed row (height 'fill'): two lines at its type; more than that is set a size smaller, and past that
         it scrolls inside the strip. It never grows into the panels. */
      if (fillH) { feedback.classList.remove('tight'); feedback.scrollTop = 0; if (any && feedback.scrollHeight > feedback.clientHeight + 1) feedback.classList.add('tight'); }
      if (any && p.onSay) p.onSay([t, hint && L.hint + ': ' + hint].filter(Boolean).join(' '), tone || 'info'); };
    const setActions = list => actions.replaceChildren(...(list || []).filter(Boolean).map(a => { const b = el('button', a.kind === 'secondary' ? 'sx-act sec' : 'sx-act pri', a.label);
      b.type = 'button'; b.disabled = !!a.disabled; if (a.onClick) b.onclick = a.onClick; return b; }));
    /* one form into the next (KIT.52, Hithesh 11 Nov: "the transition is very clumsy"). The columns no longer glide: the new
       form is laid out at once, at its final widths, with the steps list and the middle hidden, so no words are ever set in
       a column on its way from one width to another. Only the picture moves: it glides from where it was to where it now
       rests. Meanwhile ghosts stand where the new contents are (an outline for each framed thing, a bar for each line of
       words), measured from those very contents, so when the contents fade in nothing moves. A change that moves nothing
       (the picture stays put, the steps list stays as it was) only fades the new contents in.
         fn            draws the new form (setMode, show, …)
         o.picture()   the picture's element, before and after; o.rect(el) where its drawing is on screen
         o.settle()    lays the new picture out at once (the host's fit), so the glide ends where the picture will rest
         o.ready()     a promise for the new picture, when it is drawn a moment after fn */
    let morphEnd = null;
    const ghostsOf = (scope, B, out) => {
      const walk = e => {
        if (out.length > 90 || e.hidden) return;
        const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
        const r = e.getBoundingClientRect(); if (r.width < 3 || r.height < 3) return;
        const bg = cs.backgroundColor, framed = e !== scope && (parseFloat(cs.borderTopWidth) > 0 && parseFloat(cs.borderLeftWidth) > 0 || !!bg && bg !== 'transparent' && !/^rgba\(.*,\s*0\)$/.test(bg));
        if (/^(svg|img|canvas|video)$/i.test(e.tagName) || framed) { out.push({ k: 'box', x: r.left - B.left, y: r.top - B.top, w: r.width, h: r.height, rad: cs.borderTopLeftRadius });
          if (!framed || r.height < 90 || /^(svg|img|canvas|video)$/i.test(e.tagName)) return; }   /* a large frame holds things of its own: they get ghosts too */
        const lines = [];
        for (const c of e.childNodes) if (c.nodeType === 3 && c.textContent.trim()) { const rg = document.createRange(); rg.selectNodeContents(c); lines.push(...[...rg.getClientRects()].filter(q => q.width > 2)); }
        lines.sort((a, b) => a.top - b.top || a.left - b.left).reduce((acc, q) => { const l = acc[acc.length - 1];
          if (l && Math.abs(l.top - q.top) < 4 && q.left - l.right < 14) { l.right = Math.max(l.right, q.right); l.bottom = Math.max(l.bottom, q.bottom); }
          else acc.push({ top: q.top, left: q.left, right: q.right, bottom: q.bottom });
          return acc; }, []).forEach(q => { const h = q.bottom - q.top; out.push({ k: 'line', x: q.left - B.left, y: q.top - B.top + h * 0.22, w: q.right - q.left, h: h * 0.56 }); });
        for (const c of e.children) walk(c);
      };
      walk(scope); return out;
    };
    const morph = (fn, o) => {
      o = o || {};
      if (!p.zones) return fn();
      if (morphEnd) morphEnd();
      const reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
      const pic0 = o.picture && o.picture(), r0 = pic0 && pic0.isConnected && o.rect ? o.rect(pic0) : null;
      const open0 = mode !== 'own';
      root.classList.add('sx-morph');
      fn();
      const go = () => { if (o.settle) o.settle();
      const pic1 = o.picture && o.picture(), r1 = pic1 && pic1.isConnected && o.rect ? o.rect(pic1) : null;
      const moved = !!(r0 && r1 && (Math.abs(r0.left + r0.width / 2 - r1.left - r1.width / 2) > 4 || Math.abs(r0.top + r0.height / 2 - r1.top - r1.height / 2) > 4 || Math.abs(r0.width - r1.width) > 4));
      const big = !reduce && (moved || open0 !== (mode !== 'own'));
      const timers = [], anims = []; let ghosts = null, revealed = false;
      /* what is measured on screen is in screen px; what is set inside the host's scaled canvas is in its own px (16 Nov: at a
         scale of 0.77 the ghosts and the glide landed 23% short). ks is the canvas's scale, read off the box itself. */
      const ks = (box.getBoundingClientRect().width / box.offsetWidth) || 1;
      if (big) {
        const B = box.getBoundingClientRect(), g = [];
        if (mode !== 'own') ghostsOf(nav, B, g);
        if (!root.classList.contains('sx-stage')) ghostsOf(mid, B, g);
        ghosts = el('div', 'sx-ghosts'); ghosts.setAttribute('aria-hidden', 'true');
        g.forEach(q => { const d = el('i', 'sx-gh ' + q.k); Object.assign(d.style, { left: q.x / ks + 'px', top: q.y / ks + 'px', width: q.w / ks + 'px', height: q.h / ks + 'px' });
          if (q.k === 'box' && q.rad) d.style.borderRadius = q.rad; ghosts.append(d); });
        box.append(ghosts);
      }
      if (moved && !reduce && pic1.animate) {
        /* the drawing is the same, so one scale maps where it is onto where it was: with the origin at the element's corner
           E, translate t and scale s take the new centre c1 to the old c0 when t = (c0 − E) − s·(c1 − E) */
        const E = pic1.getBoundingClientRect(), s = r0.width / r1.width;
        const tx = (r0.left + r0.width / 2 - E.left) - s * (r1.left + r1.width / 2 - E.left), ty = (r0.top + r0.height / 2 - E.top) - s * (r1.top + r1.height / 2 - E.top);
        pic1.style.transformOrigin = '0 0'; root.classList.add('sx-gliding');
        anims.push(pic1.animate([{ transform: `translate(${tx / ks}px,${ty / ks}px) scale(${s})` }, { transform: 'none' }], { duration: GLIDE(root), easing: getComputedStyle(root).getPropertyValue('--cc-ease-move').trim() || 'ease' }));
      }
      const unglide = () => { if (pic1) pic1.style.transformOrigin = ''; root.classList.remove('sx-gliding'); };
      const done = () => { morphEnd = null; timers.forEach(clearTimeout); anims.forEach(a => a.cancel()); unglide();
        root.classList.remove('sx-morph', 'sx-reveal'); if (ghosts) ghosts.remove(); };
      morphEnd = done;
      /* the glide ends; the ghosts give way and the contents fade in, the steps list first, the step a beat after it */
      const reveal = () => { if (revealed) return; revealed = true; unglide();
        root.classList.add('sx-reveal'); root.classList.remove('sx-morph'); if (ghosts) ghosts.classList.add('out');
        timers.push(setTimeout(done, REVEAL(root))); };
      timers.push(setTimeout(reveal, big ? GLIDE(root) : 20));
      };
      /* a picture drawn afresh may come a moment later (o.ready); the old one is measured already, the new form waits hidden */
      if (o.ready) { morphEnd = () => root.classList.remove('sx-morph'); Promise.resolve(o.ready()).then(go, go); } else go();
    };
    return {
      visual, foot, feedback, actions, setMode, say, setActions, morph,
      /* the stage (KIT.52): in On your own, when the answer is given on the picture itself, the picture takes the middle */
      stage(on) { staged = !!on; root.classList.toggle('sx-stage', staged && mode === 'own'); moreUp(); },
      own(e) { at = 0; viewing = null; kept = null; panes.length = 0; cur = null; end = null; shownK = null; body.replaceChildren(e); toTop(); paint(); },
      show(k, e) { const same = k === shownK && viewing == null; at = k; cur = e; viewing = null; kept = null; shownK = k; body.replaceChildren(e); same ? follow() : toTop(); paint(); },
      complete(k, e, shown) { panes[k] = e; if (shown) revealed.add(k); else revealed.delete(k); },   /* shown: finished by reveal, not solved */
      finish(e) { const same = shownK === n && viewing == null; at = n; end = e; viewing = null; kept = null; shownK = n; body.replaceChildren(e); if (!same) toTop(); else moreUp(); paint(); },
      look, back,
      state: () => ({ at, viewing, n, mode }),
      destroy() { box.remove(); },
    };
  }
  /* whether the panels fit a width (the host falls back to its own layout below minWidth) */
  const fits = (w, params) => w >= merge(params || {}).minWidth;
  return { mount, fits, defaults, merge };
})();
