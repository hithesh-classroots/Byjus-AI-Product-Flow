/* Answer types, figure and arrange family: hotspot (single and multi) · label · sort · order (drag to reorder).
   Loaded after answer-types.js. Each is a parameterized component ported from the Practice Room quiz template (the qsIsIx and
   qsIsOrder blocks): same states, colours, transitions and the one-try-then-reveal flow of the engine.

   The question's drawing is passed as spec.fig and is the thing the student taps, so for these four types it is drawn by this file
   and not by the engine's side panel (the mount() wrapper below moves spec.fig to spec.draw before the engine sees it).
   The drawing is a 320 x 200 canvas. fig = { pts, lines, texts, stroke } for a polygon drawn here, or { src } / { svg } for a picture
   under the tap targets; every x,y below is in that 320 x 200 space.

     hotspot  fig, segs:[ 'top'|'right'|'bottom'|'left'|'height'|'e0'.. | {x1,y1,x2,y2,dash?,label?} ], ans (index; array with multi:true)
     label    fig, chips:[ 'a' | {id?,t?,pts?,src?,svg?} ], spots:[{x,y,w?,h?,ans}]
     sort     items:[{pts|src|svg|text, b}], buckets:[names]   drag an item into a box (or tap it, then tap the box); judged only at Submit
     order    items (in the right order; each text or {text?,src?,svg?}), start (the shuffled order shown first, indexes into items) */
(function () {
'use strict';
const AT = window.AnswerTypes;
if (!AT || !AT._register) throw new Error('types-figure.js must load after answer-types.js');

const { h, cls, norm, cleanSvg } = AT._util;   // the engine's helpers, shared
const V = 'var(--at-v-base)', VB = 'var(--at-v-fill)', VB2 = 'var(--at-v-soft)', G = 'var(--at-g-base)', GB = 'var(--at-g-fill)', GI = 'var(--at-g-text)', R = 'var(--at-r-base)', RB = 'var(--at-r-fill)', RI = 'var(--at-r-text)', N = 'var(--at-line2)';
const W = 320, H = 200;
const TRAP = '100,40 220,40 280,160 40,160';
const ORD = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];
const pxl = (x, y) => ({ l: (x / W * 100).toFixed(2) + '%', t: (y / H * 100).toFixed(2) + '%' });
const parsePts = (p) => (typeof p === 'string' ? p.trim().split(/\s+/).map((s) => s.split(',').map(Number)) : p || []);
const ptsStr = (p) => parsePts(p).map((q) => q.join(',')).join(' ');
/* make an element keyboard-operable like a button */
function act(el, fn) {
  el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0');
  el.addEventListener('click', fn);
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } });
  return el;
}
/* a picture (img or svg string) or a drawn polygon, at px size */
function face(it, px) {
  if (it.src) return { el: h('img', { class: 'at-ixpic', src: it.src, alt: it.alt || '', style: 'width:' + px + 'px;height:' + px + 'px' }), paint() {} };
  if (it.svg) return { el: h('span', { class: 'at-ixpic', html: cleanSvg(it.svg), style: 'width:' + px + 'px;height:' + px + 'px' }), paint() {} };
  if (it.pts) {
    const poly = h('polygon', { points: it.pts, fill: VB, stroke: V, 'stroke-width': 5, 'stroke-linejoin': 'round' });
    return { el: h('svg', { viewBox: '0 0 100 100', width: px, height: px }, poly), paint(stroke) { poly.setAttribute('stroke', stroke || V); } };
  }
  return null;
}

/* ---------- the 320 x 200 drawing: polygon / picture under the tap targets, lines, texts ---------- */
function resolveSeg(fig, k) {
  if (k && typeof k === 'object') return k;
  const P = parsePts(fig.pts), n = P.length;
  if (k === 'height' && n >= 4) return { x1: P[0][0], y1: P[0][1], x2: P[0][0], y2: P[3][1], dash: '8 7', name: 'height' };
  const e = /^e(\d+)$/.exec(k);
  if (e) { const a = P[+e[1]], b = P[(+e[1] + 1) % n]; if (a && b) return { x1: a[0], y1: a[1], x2: b[0], y2: b[1], name: k }; }
  const at = { top: [0, 1], right: [1, 2], bottom: [3, 2], left: [3, 0] }[k];
  if (at && n >= 4) return { x1: P[at[0]][0], y1: P[at[0]][1], x2: P[at[1]][0], y2: P[at[1]][1], name: k };
  return { x1: 0, y1: 0, x2: 0, y2: 0, name: String(k), bad: true };
}
function figOf(spec) {
  const f = Object.assign({}, spec.draw || {});
  if (!f.pts && !f.src && !f.svg) { f.pts = TRAP; f.defaulted = !f.lines; }
  return f;
}
function drawing(spec, stroke) {
  const f = figOf(spec);
  const box = h('div', { class: 'at-ixfig' });
  if (f.src) box.appendChild(h('img', { class: 'at-ixbg', src: f.src, alt: f.alt || '' }));
  else if (f.svg) box.appendChild(h('div', { class: 'at-ixbg', html: cleanSvg(f.svg) }));
  const svg = h('svg', { viewBox: '0 0 ' + W + ' ' + H }), board = AT.board(svg); box.appendChild(board);   // the drawing's practice board: CC paints what is tapped on it
  if (f.pts) svg.appendChild(h('polygon', { points: ptsStr(f.pts), fill: 'var(--at-surface)', stroke: f.stroke || stroke, 'stroke-width': 3, 'stroke-linejoin': 'round', style: 'transition:all var(--cc-restate) ease;' }));
  (f.lines || []).forEach((l) => svg.appendChild(h('line', { x1: l.x1, y1: l.y1, x2: l.x2, y2: l.y2, stroke: l.stroke || 'var(--at-faint)', 'stroke-width': l.sw || 3, 'stroke-dasharray': l.dash || 'none', 'stroke-linecap': 'round' })));
  const over = h('div', { class: 'at-ixover' }); box.appendChild(over);
  (f.texts || []).forEach((t) => { const p = pxl(t.x, t.y); over.appendChild(h('div', { class: 'at-ixtxt', text: t.t, style: 'left:' + p.l + ';top:' + p.t + ';font-size:' + (t.fs || 14) + 'px;color:' + (t.c || 'var(--at-body)') })); });
  return { box, svg, board, over, fig: f, defaulted: !!f.defaulted };
}

/* ---------- hotspot: tap a part of the drawing (one, or several with multi:true) ----------
   Hithesh, 20 Nov (late, answer-types-cleanup.md 2.5): Tap on the figure covers the basic taps on a picture. A target in segs is
     a line   {x1,y1,x2,y2,dash?,label?} or a named side ('top', 'height', 'e0' …): dashed violet over a faint violet band
     a point  {x,y,label?}: a 7px dot in a 14px violet ring, tapped in a 44px circle
     a shape  {pts:'x,y …'} | {rect:[x,y,w,h]} | {circle:[cx,cy,r]}, label?: a surface, or an object drawn on the figure,
              tinted with a dashed violet edge
   Its looks are DL-verdict's (1.1.1), drawn on the thing itself: picked, right (green), wrong (red, a cross, one shake), shown
   (as right, dashed). A second tap unpicks and the reward plays backwards. Hover (a mouse) and pressed darken it (1.1.2). */
const SVGNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, a) { const e = document.createElementNS(SVGNS, tag); Object.keys(a || {}).forEach((k) => { if (a[k] != null) e.setAttribute(k, a[k]); }); return e; }
const tkind = (s) => (s.pts || s.rect || s.circle ? 'shape' : s.x != null && s.x1 == null ? 'point' : 'line');
const PX = 400 / W;   // the 320 x 200 drawing is shown 400 x 250 px
function shapeOf(s, a) {
  if (s.rect) return svgEl('rect', Object.assign({ x: s.rect[0], y: s.rect[1], width: s.rect[2], height: s.rect[3], rx: s.rect[4] || 0 }, a));
  if (s.circle) return svgEl('circle', Object.assign({ cx: s.circle[0], cy: s.circle[1], r: s.circle[2] }, a));
  return svgEl('polygon', Object.assign({ points: ptsStr(s.pts) }, a));
}
function boxOf(s) {
  if (s.rect) return [s.rect[0], s.rect[1], s.rect[0] + s.rect[2], s.rect[1] + s.rect[3]];
  if (s.circle) return [s.circle[0] - s.circle[2], s.circle[1] - s.circle[2], s.circle[0] + s.circle[2], s.circle[1] + s.circle[2]];
  const P = parsePts(s.pts), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]);
  return [Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)];
}
function crossAt(x, y, r) {   /* Join the dots' drawn line, when it is wrong: its cross (the line is a mark the child draws, not a target; no CC term yet) */
  const g = svgEl('g', { class: 'at-ixx', transform: 'translate(' + x + ' ' + y + ')' }), q = +(r * 0.36).toFixed(2); g.style.display = 'none';
  g.innerHTML = '<circle r="' + r + '" fill="var(--at-r-base)" stroke="var(--at-surface)" stroke-width="2"/><path d="M' + -q + ' ' + -q + ' L' + q + ' ' + q + ' M' + q + ' ' + -q + ' L' + -q + ' ' + q + '" stroke="var(--at-on-base)" stroke-width="2.4" stroke-linecap="round"/>';
  return g;
}
const SETTLED = { correct: 1, wrong: 1, revealed: 1, disabled: 1 };
function snapBack(g) { g.classList.add('at-snap'); setTimeout(() => g.classList.remove('at-snap'), 40); }   // Try again: back to rest at once, no reward played backwards
/* ---------- a line, a point or a shape on the picture: drawn here, painted by Content Canvas (migration Phase 3) ----------
   Each is a CC target on the picture's practice board (Tap on the figure, Join the dots, and a visual model's scene through
   AnswerTypes.pictureTargets): a line (data-cc-target=line: its band .cc-target-band, its line .cc-target-line, the colour's run
   .cc-target-run), a point (its ring .cc-target-ring and dot .cc-target-dot) or a shape (a zone, its face .cc-face), with its 44 px tap
   area inside it, so CC's hover and press are its own. CC paints every state, shakes a wrong one and draws its cross (judge, D6). */
const FIG_STATE = { rest: 'default', picked: 'selected', ok: 'correct', bad: 'wrong', show: 'revealed', plain: 'disabled' };
function figTarget(svg, s, i, onTap) {   // one line, point or shape to tap, drawn into svg: its parts and its 44 px tap area
  const kind = tkind(s), g = svgEl('g', { class: 'at-ixt k-' + kind, 'data-st': 'rest', 'data-cc-target': kind === 'shape' ? 'zone' : kind, 'data-state': 'default' }), name = s.label || s.name || (kind === 'point' ? 'Point ' : kind === 'shape' ? 'Shape ' : 'Part ') + (i + 1);
    if (s.key != null) g.setAttribute('data-key', s.key);
  let base, face, hit;
  if (kind === 'line') {
    const dd = 'M' + s.x1 + ' ' + s.y1 + ' L' + s.x2 + ' ' + s.y2;
    g.appendChild(svgEl('path', { class: 'at-ixband cc-target-band', d: dd }));
    base = face = svgEl('line', { class: 'cc-target-line', x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2 }); g.appendChild(base);
    g.appendChild(svgEl('path', { class: 'at-ixrun cc-target-run', d: dd, pathLength: 100 }));   // picked: the colour runs along it, end to end
    hit = svgEl('line', { class: 'at-ixhit', x1: s.x1, y1: s.y1, x2: s.x2, y2: s.y2, stroke: 'transparent', 'stroke-width': 35, 'stroke-linecap': 'round' });   // a 44px tap band
  } else if (kind === 'point') {
    face = svgEl('circle', { class: 'at-ixring cc-target-ring', cx: s.x, cy: s.y, r: 5.6 }); g.appendChild(face); g.appendChild(svgEl('circle', { class: 'at-ixdot cc-target-dot', cx: s.x, cy: s.y, r: 2.8 }));
    base = face;
    hit = svgEl('circle', { class: 'at-ixhit', cx: s.x, cy: s.y, r: 17.6, fill: 'transparent' });   // a 44px tap circle
  } else {
    base = face = shapeOf(s, { class: 'at-ixshape cc-face' }); g.appendChild(base);
    hit = shapeOf(s, { class: 'at-ixhit', fill: 'transparent' });
  }
  g.appendChild(hit); svg.appendChild(g);
  hit.setAttribute('aria-label', name); act(hit, onTap);
  return { s, kind, g, base, face, hit, st: 'rest' };
}
function figPaint(t, st, done, on) {   // its state, painted by CC: rest, picked, right (ok), wrong (bad, with CC's cross), shown, plain (after Check, not picked)
  if (st === 'rest' && SETTLED[t.g.dataset.state]) snapBack(t.g);
  t.st = st; t.g.setAttribute('data-st', st);
  AT._cc.ccPaint(t.g, FIG_STATE[st] || 'default');
  t.hit.style.cursor = done ? 'default' : 'pointer'; t.hit.setAttribute('aria-pressed', String(on));
}

AT._fig = { figTarget, figPaint };   // shared with AnswerTypes.pictureTargets (types-tap.js)

function hotspotDef() {
  const key = (a) => (a || []).slice().sort().join(',');
  return {
    family: 'figure',
    answered: (s, S) => (s.multi ? S.picks.length > 0 : S.pick != null),
    right: (s, S) => (s.multi ? key(S.picks) === key(s.ans) : S.pick === s.ans),
    response: (s, S) => (s.multi ? S.picks.slice() : S.pick),
    build(ctx) {
      const { spec, S } = ctx, multi = !!spec.multi;
      const d = drawing(spec, 'var(--at-line2)'), segs = (spec.segs || []).map((k) => resolveSeg(d.fig, k));
      const picked = (i) => (multi ? S.picks.indexOf(i) >= 0 : S.pick === i);
      const isAns = (i) => (multi ? (spec.ans || []).indexOf(i) >= 0 : spec.ans === i);
      const tap = (i) => { if (S.submitted) return; if (multi) { const at = S.picks.indexOf(i); if (at >= 0) S.picks.splice(at, 1); else S.picks.push(i); } else S.pick = S.pick === i ? null : i; ctx.refresh(); };   // a second tap unpicks
      const T = segs.map((s, i) => figTarget(d.svg, s, i, () => tap(i)));   // only a target's tap area takes a tap (types-figure.css), so no target's drawing takes another's
      const wrap = h('div', { class: 'at-ix' }, d.box); ctx.col.appendChild(wrap);
      d.board.classList.add('at-pic');   // a picture to tap: the engine plays CC's first-time cue on it
      return { why: null, update() {
        const done = S.submitted, rv = ctx.reveal();
        T.forEach((t, i) => {
          const on = picked(i), ans = isAns(i);
          const st = !done ? (on ? 'picked' : 'rest') : on ? (ans ? 'ok' : 'bad') : ans && rv && !S.correct ? 'show' : 'plain';
          figPaint(t, st, done, on);
        });
      } };
    },
  };
}

/* ---------- Join the dots (hotspot.join, AT-F01.1; Hithesh, 20 Nov late: it stays, as Tap on the figure's way of tapping points) ----------
     { type:'hotspot.join', q, fig:{pts…}, dots:[{id,x,y,label?}], pairs:[[a,b],…] (any one pair is right) | lines:n + sets:[[[a,b],[c,d]],…]
       (several cuts, any order), slips?:{'a|b': reply} (the two ids in order), badText?, cue? }
   Its moments (answer-types.json): ringed dots on the outline; tap one (it pops and waits, pulsing), tap another (the line draws
   between them); judged when the line is drawn (several cuts: once all are drawn), so it has no Submit; right: the line and its dots
   green; wrong: red, a cross, they shake once together; Try again: the lines clear. A second tap on the waiting dot unpicks it. */
const jkey = (a, b) => [String(a), String(b)].sort((p, q) => p.localeCompare(q, undefined, { numeric: true })).join('|');
const jneed = (s) => Math.max(1, +s.lines || 1);
const jsets = (s) => (s.sets || (s.pairs || []).map((p) => [p])).map((T) => T.map((p) => jkey(p[0], p[1])));
const jdots = (s) => (s.dots || []).map((p, i) => ({ id: String(p.id != null ? p.id : 'd' + (i + 1)), x: +p.x, y: +p.y, label: p.label }));
function joinDef() {
  return {
    family: 'figure',
    answered: (s, S) => S.picks.length >= jneed(s),
    right: (s, S) => jsets(s).some((T) => T.length === S.picks.length && T.every((k) => S.picks.indexOf(k) >= 0)),
    response: (s, S) => S.picks.slice(),
    onRetry(ctx) { ctx.S.sel = null; clearTimeout(ctx.timers.join); },
    destroy(ctx) { clearTimeout(ctx.timers.join); },
    build(ctx) {
      const { spec, S } = ctx, d = drawing(spec, 'var(--at-body)'), need = jneed(spec), SETS = jsets(spec), dots = jdots(spec), at = {};
      dots.forEach((p) => { at[p.id] = p; });
      ctx.root.classList.add('at-autojudge');   // judged the moment the line is drawn: no Submit to press
      const gL = svgEl('g', { class: 'at-jlines' }); d.svg.appendChild(gL);
      let dir = null, judged = false;
      const tapDot = (id) => {
        if (S.submitted || S.picks.length >= need) return;
        if (S.sel == null) S.sel = id;
        else if (S.sel === id) S.sel = null;   // a second tap unpicks it
        else {
          const k = jkey(S.sel, id); dir = [S.sel, id]; S.sel = null; if (S.picks.indexOf(k) < 0) S.picks.push(k);
          if (S.picks.length >= need) { clearTimeout(ctx.timers.join); ctx.timers.join = setTimeout(() => { if (!S.submitted) ctx.submit(); }, reduced() ? 0 : 480); }   // judged once drawn
        }
        ctx.refresh();
      };
      /* each dot is a CC point target (CC paints it; a wrong one shakes with its line, CC's own shake). The dot that waits for its second
         pulses (no CC term yet: types-figure.css). The line the child draws is a mark, not a target: it is drawn here (no CC term yet) */
      const D = dots.map((p) => {
        const g = svgEl('g', { class: 'at-ixt k-point', 'data-st': 'rest', 'data-cc-target': 'point', 'data-state': 'default' });
        g.appendChild(svgEl('circle', { class: 'at-ixring cc-target-ring', cx: p.x, cy: p.y, r: 5.6 })); g.appendChild(svgEl('circle', { class: 'at-ixdot cc-target-dot', cx: p.x, cy: p.y, r: 2.8 }));
        const hit = svgEl('circle', { class: 'at-ixhit', cx: p.x, cy: p.y, r: 17.6, fill: 'transparent', 'aria-label': p.label || 'Dot ' + p.id });
        g.appendChild(hit); d.svg.appendChild(g);
        act(hit, () => tapDot(p.id));
        return { p, g, ring: g.firstChild, hit };
      });
      const L = {};   // a drawn line by its key ('show:<key>' for the right cut shown)
      const drawLine = (k, shown) => {
        const ab = dir && jkey(dir[0], dir[1]) === k ? dir : k.split('|'), p = at[ab[0]], q = at[ab[1]];
        const g = svgEl('g', { class: 'at-jl', 'data-st': shown ? 'show' : 'picked' });
        const path = svgEl('path', { class: 'at-jline' + (shown ? ' show' : ''), d: 'M' + p.x + ' ' + p.y + ' L' + q.x + ' ' + q.y, pathLength: shown ? null : 100 });
        const mark = crossAt((p.x + q.x) / 2, (p.y + q.y) / 2, 10);
        g.appendChild(path); g.appendChild(mark); gL.appendChild(g);
        if (!shown) { void path.getBoundingClientRect(); path.classList.add('drawn'); }   // the line draws from the first dot to the second
        return { g, path, mark, ends: ab };
      };
      const shook = new Set();
      ctx.col.appendChild(h('div', { class: 'at-ix' }, [d.box, spec.cue ? h('div', { class: 'at-jcue', text: spec.cue }) : null]));
      d.board.classList.add('at-pic');   // a picture to tap: the engine plays CC's first-time cue on it
      return { why: null, update() {
        const done = S.submitted, rv = ctx.reveal(), lone = done && !S.correct && S.picks.every((k) => SETS.some((T) => T.indexOf(k) >= 0));
        const want = done && rv && !S.correct ? (SETS[0] || []) : [];
        Object.keys(L).forEach((k) => { const sh = k.indexOf('show:') === 0, kk = sh ? k.slice(5) : k;
          if (sh ? want.indexOf(kk) >= 0 : S.picks.indexOf(kk) >= 0) return;
          const x = L[k]; delete L[k];
          if (judged || sh) x.g.remove(); else { x.path.classList.remove('drawn'); setTimeout(() => x.g.remove(), 460); } });   // Try again clears at once
        if (!done) { judged = false; shook.clear(); } else judged = true;
        S.picks.forEach((k) => { if (!L[k]) L[k] = drawLine(k, false); });
        want.forEach((k) => { if (S.picks.indexOf(k) < 0 && !L['show:' + k]) L['show:' + k] = drawLine(k, true); });
        const dotSt = {};
        Object.keys(L).forEach((k) => {
          const x = L[k], st = k.indexOf('show:') === 0 ? 'show' : !done ? 'picked' : S.correct ? 'ok' : 'bad';
          x.g.setAttribute('data-st', st); x.mark.style.display = st === 'bad' && (lone || !SETS.some((T) => T.indexOf(k) >= 0)) ? '' : 'none';
          x.ends.forEach((e) => { if (!dotSt[e] || st === 'bad') dotSt[e] = st; });
          if (st === 'bad' && !shook.has(k)) { shook.add(k); shake(x.g); }   // the drawn line shakes once with its dots (theirs is CC's, a wrong target's)
        });
        D.forEach((x) => {
          const st = S.sel === x.p.id ? 'wait' : dotSt[x.p.id] || (done ? 'plain' : 'rest');
          if (st === 'rest' && SETTLED[x.g.dataset.state]) snapBack(x.g);
          x.g.setAttribute('data-st', st); window.ContentCanvas.targetState(x.g, st === 'wait' ? 'selected' : FIG_STATE[st] || 'default');   // CC paints the dot; no cross on a dot (the line carries it)
          x.hit.style.cursor = done ? 'default' : 'pointer'; x.hit.setAttribute('aria-pressed', String(st === 'wait' || st === 'picked'));
        });
      } };
    },
  };
}

/* ---------- label: pick a chip, then tap the spot on the drawing it names ---------- */
const chipId = (c) => (typeof c === 'string' ? c : c.id != null ? c.id : c.t);
const chipTxt = (c) => (typeof c === 'string' ? c : c.t || '');
function mkChip(c, onTap) {
  const f = typeof c === 'string' ? null : face(c, 34);
  const b = h('button', { type: 'button', class: 'at-ixchip' }, [f && f.el, chipTxt(c) ? h('span', { class: 'at-ixct', text: chipTxt(c) }) : null]);
  b.addEventListener('click', onTap);
  return b;
}
function labelDef() {
  return {
    family: 'figure',
    answered: (s, S) => Object.keys(S.links).length === s.spots.length,
    right: (s, S) => s.spots.every((sp, k) => S.links[k] === sp.ans),
    response: (s, S) => Object.assign({}, S.links),
    onRetry(ctx) { ctx.S.sel = null; },
    build(ctx) {
      const { spec, S } = ctx, L = S.links;
      const d = drawing(spec, 'var(--at-faint)');
      if (d.defaulted) d.svg.appendChild(h('line', { x1: 100, y1: 40, x2: 100, y2: 160, stroke: 'var(--at-faint)', 'stroke-width': 3, 'stroke-dasharray': '8 7', 'stroke-linecap': 'round' }));   // the template's dashed height
      const tapSpot = (k) => { if (S.submitted) return;
        if (S.sel == null) { if (L[k] != null) { delete L[k]; ctx.refresh(); } return; }
        Object.keys(L).forEach((x) => { if (L[x] === S.sel) delete L[x]; }); L[k] = S.sel; S.sel = null; ctx.refresh(); };
      const spots = spec.spots.map((s, k) => {
        const w = s.w || 36, hh = s.h || 30;
        const rect = h('rect', { x: s.x, y: s.y, width: w, height: hh, rx: 8, 'stroke-width': 2 });
        const g = h('g', { class: 'at-ixspot', 'aria-label': 'Spot ' + (k + 1) }, rect); act(g, () => tapSpot(k)); d.svg.appendChild(g);
        const p = pxl(s.x + w / 2, s.y + hh / 2), t = h('div', { class: 'at-ixtxt big', style: 'left:' + p.l + ';top:' + p.t + ';' }); d.over.appendChild(t);
        return { rect, g, t };
      });
      const chips = spec.chips.map((c) => { const id = chipId(c); const b = mkChip(c, () => { if (S.submitted) return; S.sel = S.sel === id ? null : id; ctx.refresh(); }); return { id, b }; });
      ctx.col.appendChild(h('div', { class: 'at-ix' }, [d.box, h('div', { class: 'at-ixchips' }, chips.map((c) => c.b))]));
      return { why: null, update() {
        const done = S.submitted, used = Object.keys(L).map((k) => L[k]);
        spec.spots.forEach((s, k) => {
          const v = L[k], e = spots[k]; let stroke = v != null ? V : 'var(--at-faint)', fill = v != null ? VB : 'var(--at-surface)', ink = v != null ? 'var(--at-v-edge)' : 'var(--at-faint)';
          if (done) { const ok = v === s.ans; stroke = ok ? G : R; fill = ok ? GB : RB; ink = ok ? GI : RI; }
          e.rect.setAttribute('stroke', stroke); e.rect.setAttribute('fill', fill); e.rect.setAttribute('stroke-dasharray', v != null || done ? 'none' : '5 4');
          e.g.style.cursor = done ? 'default' : 'pointer';
          const ci = v != null ? chips.findIndex((x) => x.id === v) : -1;
          e.t.textContent = v == null ? '?' : (ci >= 0 && chipTxt(spec.chips[ci])) || String(v); e.t.style.color = ink;
        });
        chips.forEach((c) => { const sel = S.sel === c.id, u = used.indexOf(c.id) >= 0;
          c.b.className = 'at-ixchip' + (sel ? ' sel' : '') + (u && !sel ? ' used' : ''); c.b.style.cursor = done ? 'default' : 'pointer'; c.b.setAttribute('aria-pressed', String(sel)); });
      } };
    },
  };
}

/* ---------- drag and drop kit (pointer events): lift and tilt while held, target lights, snap on drop, return on a miss ----------
   Motion is transform and opacity only, with --cc-enter and an ease; with reduced motion nothing moves between places. A press
   that never travels 6px is a tap (the click runs); a drag swallows the click that follows it. */
const reduced = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
const EASE = 'cubic-bezier(.2,.8,.3,1)';
function dropAt(targets, x, y) {   // the smallest target under the pointer
  let best = null, area = Infinity;
  targets.forEach((t) => { const r = t.el.getBoundingClientRect(); if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width * r.height < area) { best = t; area = r.width * r.height; } });
  return best;
}
function glide(el, from, done) {   // el is already in its new place: slide it there from the rect it came from
  const b = el.getBoundingClientRect(), sc = el.offsetWidth ? (b.width / el.offsetWidth) || 1 : 1, dx = (from.left - b.left) / sc, dy = (from.top - b.top) / sc;
  if (reduced() || (Math.abs(dx) < 1 && Math.abs(dy) < 1)) { if (done) done(); return; }
  el.style.transition = 'none'; el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; void el.offsetWidth;
  el.style.transition = 'transform var(--cc-enter) ' + EASE; el.style.transform = '';
  let tm = 0;
  const fin = (ev) => { if (ev && (ev.target !== el || ev.propertyName !== 'transform')) return; el.removeEventListener('transitionend', fin); clearTimeout(tm); el.style.transition = ''; if (done) done(); };
  tm = setTimeout(fin, 460); el.addEventListener('transitionend', fin);
}
function flip(fx, list) {   // list: [{ key, els }]; call before the DOM changes, then call the result after it
  const shown = (x) => x.els.find((e) => e.getClientRects().length), before = new Map();
  list.forEach((x) => { const e = shown(x); if (e) before.set(x.key, e.getBoundingClientRect()); });
  if (fx.carry) { before.set(fx.carry.key, fx.carry.rect); fx.carry = null; }
  return () => {
    if (reduced()) return;
    const moves = [];
    list.forEach((x) => { const e = shown(x), a = before.get(x.key); if (e && a) moves.push([e, a]); });
    moves.forEach((m) => glide(m[0], m[1]));
  };
}
function shake(el) {   // one at-shake (answer-types.css), gone at animationend; never looped
  el.classList.remove('at-shake'); void el.offsetWidth; el.classList.add('at-shake');
  let tm = 0;
  const off = (ev) => { if (ev && ev.target !== el) return; el.classList.remove('at-shake'); el.removeEventListener('animationend', off); clearTimeout(tm); };
  if (reduced() || getComputedStyle(el).animationName === 'none') { off(); return; }
  el.addEventListener('animationend', off); tm = setTimeout(off, 1500);
}
function dragBind(fx, el, key, o) {   // o: { can(), targets() -> [{el,id}], drop(key, id) }
  el.addEventListener('pointerdown', (e) => {
    if (!o.can() || !e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    if (fx.rm) fx.rm();
    const id = e.pointerId, x0 = e.clientX, y0 = e.clientY, sc = el.offsetWidth ? (el.getBoundingClientRect().width / el.offsetWidth) || 1 : 1;
    let on = false, over = null;
    try { el.setPointerCapture(id); } catch (x) { /* a synthetic or ended pointer: the window listeners still follow it */ }
    const light = (t) => { if (t === over) return; if (over) over.el.classList.remove('over'); over = t; if (t) t.el.classList.add('over'); };
    const move = (ev) => {
      if (ev.pointerId !== id) return;
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!on) { if (Math.hypot(dx, dy) < 6) return; on = true; el.style.transition = 'none'; el.classList.add('at-lift'); }
      el.style.transform = 'translate(' + dx / sc + 'px,' + dy / sc + 'px) rotate(3deg) scale(1.05)';
      light(dropAt(o.targets(), ev.clientX, ev.clientY));
    };
    const end = (ev) => {
      if (ev.pointerId !== id) return;
      fx.rm();
      if (!on) return;
      const t = ev.type === 'pointerup' ? dropAt(o.targets(), ev.clientX, ev.clientY) : null, from = el.getBoundingClientRect();
      light(null);
      const stop = (c) => { c.stopImmediatePropagation(); c.preventDefault(); };
      el.addEventListener('click', stop, true); setTimeout(() => el.removeEventListener('click', stop, true), 80);
      el.style.transform = ''; el.style.transition = '';
      if (t) { el.classList.remove('at-lift'); fx.carry = { key, rect: from }; o.drop(key, t.id); }
      else glide(el, from, () => el.classList.remove('at-lift'));   // dropped on nothing: back to where it came from, unmarked
    };
    fx.rm = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); fx.rm = null; };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end);
  });
}

/* ---------- sort: drag each item into the box it belongs in; nothing is judged until Submit ---------- */
function sortDef() {
  return {
    family: 'arrange',
    answered: (s, S) => Object.keys(S.links).length === s.items.length,
    right: (s, S) => s.items.every((it, k) => S.links[k] === it.b),
    response: (s, S) => Object.assign({}, S.links),
    onSubmit(ctx, ok) {   // the wrong ones shake once; on the last try they then glide into the right boxes
      const fx = ctx.fx; fx.shake = true; clearTimeout(ctx.timers.srt);
      if (!ok && ctx.reveal()) { fx.hold = true; ctx.timers.srt = setTimeout(() => { fx.hold = false; ctx.refresh(); }, 1000); }
    },
    onRetry(ctx) { clearTimeout(ctx.timers.srt); ctx.fx.hold = false; ctx.S.sel = null; },   // placements stay
    destroy(ctx) { clearTimeout(ctx.timers.srt); if (ctx.fx && ctx.fx.rm) ctx.fx.rm(); },
    build(ctx) {
      const { spec, S } = ctx, L = S.links, fx = ctx.fx = { hold: false, shake: false, carry: null, rm: null, focus: null };
      const nameOf = (k) => { const it = spec.items[k]; return it.alt || it.text || it.t || 'Item ' + (k + 1); };
      const live = h('div', { class: 'at-ixlive', role: 'status', 'aria-live': 'polite' });
      const say = (m) => { live.textContent = m; };
      const place = (k, b, viaKey) => {
        if (S.submitted) return false;
        if (b === 'tray') { delete L[k]; say(nameOf(k) + ' returned to the tray'); } else { L[k] = b; say(nameOf(k) + ' placed in ' + spec.buckets[b]); }
        S.sel = null; fx.focus = viaKey ? k : null; ctx.refresh(); return true;
      };
      const selItem = (k) => { if (S.submitted) return; S.sel = S.sel === k ? null : k; if (S.sel != null) say('Selected ' + nameOf(k) + '. Choose a destination'); ctx.refresh(); };
      const tapBucket = (b, e) => { if (S.submitted || S.sel == null) return; place(S.sel, b, e && e.type === 'keydown'); };
      const itemFace = (it, px) => face(it, px) || { el: h('span', { class: 'at-ixct', text: it.text || it.t || '' }), paint() {} };
      const drag = { can: () => !S.submitted, targets: () => buckets.map((bk, b) => ({ el: bk.el, id: b })).concat([{ el: tray, id: 'tray' }]), drop: (k, id) => place(k, id, false) };
      const items = spec.items.map((it, k) => {
        const f1 = itemFace(it, 34), chip = h('button', { type: 'button', class: 'at-ixchip', 'aria-pressed': 'false', 'aria-label': nameOf(k) }, f1.el); chip.addEventListener('click', () => selItem(k));
        const f2 = itemFace(it, 38), mark = h('span', { class: 'at-ixmk', 'aria-hidden': 'true' }), tile = h('span', { class: 'at-ixtile', role: 'button', tabindex: '0', 'aria-pressed': 'false', 'aria-label': nameOf(k) }, [f2.el, mark]);
        tile.addEventListener('click', (e) => { e.stopPropagation(); selItem(k); });
        tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); selItem(k); } });
        dragBind(fx, chip, k, drag); dragBind(fx, tile, k, drag);
        return { it, chip, tile, f2, mark };
      });
      const tray = h('div', { class: 'at-ixchips at-ixtray', role: 'group', 'aria-label': 'Items to sort' }, items.map((x) => x.chip));
      act(tray, (e) => { if (S.sel != null && L[S.sel] != null) place(S.sel, 'tray', e && e.type === 'keydown'); });
      const buckets = spec.buckets.map((name, b) => { const box = h('div', { class: 'at-ixitems' }), el = h('div', { class: 'at-ixbucket', 'aria-label': name }, [h('span', { class: 'at-ixbname', text: name }), box]); act(el, (e) => tapBucket(b, e)); return { el, box }; });
      /* 4 boxes (11 Nov) sit in one row at 520px and wrap to 2 by 2 in a narrower host, such as the player's answer column */
      const grid = h('div', { class: 'at-ixbuckets', style: 'grid-template-columns:repeat(' + (buckets.length > 3 ? 'auto-fit,minmax(118px,1fr)' : buckets.length + ',minmax(0,1fr)') + ')' }, buckets.map((b) => b.el));
      const wrap = h('div', { class: 'at-ix' }, [tray, grid, live]);
      wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape' && S.sel != null && !S.submitted) { S.sel = null; say('Selection cancelled'); ctx.refresh(); } });
      ctx.col.appendChild(wrap);
      return { why: null, update() {
        const done = S.submitted, rv = ctx.reveal(), settled = done && rv && !fx.hold, eff = (k) => (settled ? spec.items[k].b : L[k]);
        const play = flip(fx, items.map((x, k) => ({ key: k, els: [x.chip, x.tile] })));
        const any = S.sel != null && !done, back = any && L[S.sel] != null;
        items.forEach((x, k) => { const pl = eff(k) != null, sel = S.sel === k && !done;
          x.chip.style.display = pl ? 'none' : ''; cls(x.chip, { sel }); x.chip.setAttribute('aria-pressed', String(sel)); x.chip.style.cursor = done ? 'default' : 'grab'; });
        cls(tray, { on: back }); tray.setAttribute('tabindex', back ? '0' : '-1'); tray.setAttribute('role', back ? 'button' : 'group');
        buckets.forEach((bk, b) => {
          cls(bk.el, { on: any }); bk.el.style.cursor = any ? 'pointer' : 'default';
          const want = items.filter((x, k) => eff(k) === b), have = Array.prototype.slice.call(bk.box.children);
          if (want.length !== have.length || want.some((x, i) => x.tile !== have[i])) { bk.box.innerHTML = ''; want.forEach((x) => bk.box.appendChild(x.tile)); }
          want.forEach((x) => { const k = items.indexOf(x), sel = S.sel === k && !done, ok = x.it.b === b;
            let stroke = V, state = '', mk = '';
            if (done) { state = ok ? (settled && L[k] !== b ? 'show' : 'ok') : 'bad'; mk = state === 'bad' ? '✕' : ''; stroke = state === 'bad' ? R : G; }
            cls(x.tile, { sel, ok: state === 'ok', show: state === 'show', bad: state === 'bad' }); x.mark.textContent = mk;
            x.tile.setAttribute('aria-pressed', String(sel)); x.tile.style.cursor = done ? 'default' : 'grab'; x.f2.paint(stroke);
            x.tile.setAttribute('aria-label', nameOf(k) + ', in ' + spec.buckets[b] + (done ? (state === 'bad' ? ', wrong' : ', correct') : '')); });
        });
        play();
        if (fx.shake && done) { fx.shake = false; items.forEach((x, k) => { if (L[k] !== x.it.b) shake(x.tile); }); }
        if (fx.focus != null) { const k = fx.focus; fx.focus = null; (eff(k) != null ? items[k].tile : items[k].chip).focus(); }
      } };
    },
  };
}

/* ---------- order: drag the rows into the right order ---------- */
const STEP = 62, ROWH = 56;
const ICON = { none: '',
  grip: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
function orderDef() {
  const startOf = (s) => (s.start && s.start.length === s.items.length ? s.start : s.items.map((_, i) => i).reverse());
  const cur = (s, S) => (S.picks.length === s.items.length ? S.picks : startOf(s));
  return {
    family: 'arrange',
    answered: (s, S) => S.picks.length === s.items.length && S.picks.some((id, p) => id !== startOf(s)[p]),   // Hithesh, 20 Nov: Check turns on after one move
    right: (s, S) => cur(s, S).every((id, p) => id === p),
    response: (s, S) => cur(s, S).slice(),
    onSubmit(ctx, ok) {   // a wrong order stays visible and marked for 700ms, then the rows glide to the right places one after another
      const fx = ctx.fx; fx.last = cur(ctx.spec, ctx.S).slice(); clearTimeout(ctx.timers.ord);
      if (!ok && ctx.reveal()) { fx.hold = true; ctx.timers.ord = setTimeout(() => { fx.hold = false; ctx.refresh(); }, 700); }
    },
    onRetry(ctx) { clearTimeout(ctx.timers.ord); ctx.fx.hold = false; ctx.fx.sel = null; ctx.S.picks = []; },   // Hithesh, 20 Nov: Try again starts the try again, from the starting order (KIT.64)
    destroy(ctx) { clearTimeout(ctx.timers.ord); if (ctx.fx && ctx.fx.rm) ctx.fx.rm(); },
    build(ctx) {
      const { spec, S } = ctx, n = spec.items.length, fx = ctx.fx = { hold: false, drag: null, last: null, rm: null, sel: null };   // sel: a row tapped, waiting for the place it goes to
      const o = () => cur(spec, S);
      const slots = spec.items.map((_, p) => h('span', { class: 'at-ixslot', style: 'transform:translateY(' + p * STEP + 'px)' }, h('span', { class: 'at-ixn', text: String(p + 1) })));
      const ghost = h('div', { class: 'at-ixghost' });
      const move = (p, to) => { if (S.submitted || to < 0 || to >= n) return; const a = o().slice(), [it] = a.splice(p, 1); a.splice(to, 0, it); S.picks = a; ctx.refresh(); };
      const rows = spec.items.map((it, id) => {
        const f = typeof it === 'string' ? null : face(it, 36);
        const label = h('span', { class: 'at-ixrl' }, [f && f.el, h('span', { class: 'at-ixrt', text: typeof it === 'string' ? it : it.text || '' })]);
        const mark = h('span', { class: 'at-ixmark' }), icon = h('span', { class: 'at-ixicon' });
        const el = h('div', { class: 'at-ixrow', role: 'listitem', tabindex: '0' }, [label, mark, icon]);
        el.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); const p = o().indexOf(id); move(p, p + (e.key === 'ArrowUp' ? -1 : 1)); } });
        el.addEventListener('pointerdown', (e) => {
          if (S.submitted || (e.pointerType === 'mouse' && e.button !== 0)) return;
          e.preventDefault(); if (fx.rm) fx.rm();
          const pos = o().indexOf(id), y0 = e.clientY, sc = el.offsetHeight ? (el.getBoundingClientRect().height / el.offsetHeight) || 1 : 1;
          S.picks = o().slice(); fx.drag = { from: pos, dy: 0 }; ctx.refresh();
          const mv = (ev) => { if (!fx.drag) return; fx.drag = { from: pos, dy: Math.max(-pos * STEP, Math.min((n - 1 - pos) * STEP, (ev.clientY - y0) / sc)) }; ctx.refresh(); };
          const up = (ev) => { fx.rm(); const d = fx.drag; fx.drag = null; if (!d) { ctx.refresh(); return; }
            /* a tap, not a drag (B122, 10 Dec 2026): the row is picked up, and the row tapped next gives it its place */
            if (ev.type === 'pointerup' && Math.abs(d.dy) < 6) { const sel = fx.sel; fx.sel = null;
              if (sel == null) fx.sel = id; else if (sel !== id) { move(S.picks.indexOf(sel), S.picks.indexOf(id)); return; }
              ctx.refresh(); return; }
            fx.sel = null;
            const to = Math.max(0, Math.min(n - 1, pos + Math.round(d.dy / STEP))), a = o().slice(), [x] = a.splice(pos, 1); a.splice(to, 0, x); S.picks = a; ctx.refresh(); };
          fx.rm = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); fx.rm = null; };
          window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
        });
        return { el, mark, icon, ik: '' };
      });
      const hgt = (n * STEP - 6) + 'px';
      const nums = h('div', { class: 'at-ixnums', style: 'height:' + hgt }, slots);
      const list = h('div', { class: 'at-ixlist', role: 'list', style: 'height:' + hgt }, [ghost].concat(rows.map((r) => r.el)));
      ctx.col.appendChild(h('div', { class: 'at-ix' }, h('div', { class: 'at-ixord' }, [nums, list])));
      return { why: null, update() {
        const done = S.submitted, rv = ctx.reveal(), order = o(), d = fx.drag;
        const to = d ? Math.max(0, Math.min(n - 1, d.from + Math.round(d.dy / STEP))) : -1, fixed = done && rv && !fx.hold;
        ghost.style.display = d ? '' : 'none'; ghost.style.transform = 'translateY(' + Math.max(0, to) * STEP + 'px)';
        slots.forEach((s, p) => { const b = s.firstChild, on = d && p === to; b.style.background = on ? V : 'var(--at-surface2)'; b.style.color = on ? 'var(--at-on-base)' : 'var(--at-muted)'; });
        let wrongN = 0;
        rows.forEach((r, id) => {
          const p = order.indexOf(id), drag = d && d.from === p; let slot = p;
          if (d && !drag) { if (d.from < to && p > d.from && p <= to) slot = p - 1; else if (d.from > to && p >= to && p < d.from) slot = p + 1; }
          const was = id === p; let border = N, bg = 'var(--at-surface)', mark = '', markInk = 'transparent', ik = 'grip', iconInk = 'var(--at-faint)', delay = '0s';
          if (drag || (!done && fx.sel === id)) { border = V; bg = VB; iconInk = V; }
          if (done) { ik = was ? 'none' : 'cross';
            if (was) { border = G; bg = GB; iconInk = 'var(--at-g-base)'; } else { border = R; bg = RB; iconInk = 'var(--at-r-base)'; if (rv) { mark = 'You had it ' + ORD[p]; markInk = RI; } }
            if (fixed) { slot = id; if (!was) delay = (0.12 * wrongN++) + 's'; } }
          const y = drag ? d.from * STEP + d.dy : slot * STEP, s = r.el.style;
          s.borderColor = border; s.background = bg; s.cursor = done ? 'default' : (drag ? 'grabbing' : 'grab'); s.zIndex = drag ? 3 : 1; s.opacity = (d && !drag) ? .85 : 1;
          s.transform = 'translateY(' + y + 'px)' + (drag ? ' scale(1.03) rotate(1.5deg)' : ''); s.boxShadow = drag ? '0 18px 32px -14px color-mix(in srgb,var(--at-v-edge) 50%,transparent)' : 'none';
          s.transition = drag ? 'box-shadow .15s ease,border-color .15s ease,background .15s ease' : 'transform .26s cubic-bezier(.2,.8,.3,1),border-color .2s ease,background .2s ease,opacity .2s ease,box-shadow .2s ease'; s.transitionDelay = delay;
          r.mark.textContent = mark; r.mark.style.color = markInk; r.icon.style.color = iconInk; if (r.ik !== ik) { r.ik = ik; r.icon.innerHTML = ik === 'cross' ? '<span class="at-xbadge">✕</span>' : ICON[ik]; }
          r.el.classList.toggle('bad', done && !was && !fixed); r.el.classList.toggle('ok', done && was); r.el.classList.toggle('show', !!(fixed && !was)); if (fixed && !was) { s.borderColor = G; s.borderStyle = 'dashed'; s.background = GB; } else s.borderStyle = '';
          r.el.setAttribute('aria-label', (typeof spec.items[id] === 'string' ? spec.items[id] : spec.items[id].text || 'item') + ', position ' + (p + 1) + ' of ' + n);
        });
      } };
    },
  };
}

/* ---------- registry ---------- */
/* Hithesh, 20 Nov (answer-types-cleanup.md 1.1.3): sizes and limits on the picture, so no agent writes a 100-dot picture. validate() warns. */
AT.limits.onPicture = { tap: 44, gap: 8, point: 7, ring: 14, pointMax: 12, part: 28, line: 60, gapPart: 60, objMin: 40, objMax: 120, things: 24, points: 12, parts: 12,
  note: 'In the 16:9 frame (1280 by 720px): the tap area of anything is at least 44 by 44px (KIT.66), invisible, and may reach past the drawing; two tap areas are 8px apart and never overlap (draw bigger instead). A point is a 7px dot (12px at most) in a 14px ring; a part is 28px on its shorter side; a line is 60px long (its tap band 44px wide); a missing part (a gap) 60 by 60px; an object in a set (a pot, a counter) 40 to 120px. One picture has 2 to 24 tappable things: 12 points at most, 12 parts of one whole at most. A set of more than 24 is never tapped one by one: ask the count, or group it. A set is laid out in even rows: plain rows in On your own, its equal groups only in Step by step. A running count ("2 tapped") shows only when the question is not asking for the count.' };
AT.limits.tapFigure = { w: 400, h: 250, ratio: '8:5', viewBox: '320 x 200', hit: 35, note: 'Measured: the drawing is 400 by 250px (8:5, a 320 by 200 canvas that scales down on narrow screens). Every x and y (segs, spots, texts, lines) is in that 320 by 200 space. A tappable line gets an invisible 35-unit tap band (44px, KIT.66) and a point a 35-unit tap circle, so keep tappable things at least 42 units (52px) apart (Hithesh, 20 Nov, 1.1.3). A picture (src or svg) fills the same 8:5 box and is contained: give it 8:5, at least 800 by 500px for sharp screens, and place segs and spots over it.' };
AT.limits.chip = { chars: 50, withDrawing: 36, height: 48, note: 'Measured: chips sit in a row that wraps in 520px, 48px high. About 50 characters fit on one line; longer text wraps to a second line and the chip grows (about 5 characters per 25px). A chip carrying a drawing adds 34px of width. A tray of 6 shape chips fills one row.' };
AT.limits.spot = { chars: 4, w: 36, h: 30, note: 'Measured: a spot is 36 by 30 units (45 by 37px). 1 to 3 characters of 16px bold sit comfortably (a 26px-wide "abc"), 4 just fit (35px) and 5 touch the edge. Longer labels need w (and h) on the spot, in the 320 by 200 space.' };
AT.limits.sortBucket = { items: 8, buckets: 3, bucketsShort: 4, shortChip: 12, tile: 54, trayChip: 70, bucketW: 254, bucketH: 150, trayW: 520, trayH: 64, note: 'Measured: the items are dragged from a tray (520px wide, 64px high even when empty, so it stays a drop target) into the boxes. Two buckets are 254px wide and at least 150px tall in the 520px row; a placed tile is 54 by 52px for a drawing (a text tile grows to fit, "Equilateral" is about 122px), 3 per row inside a two-bucket box, and the box grows taller after that. Use 2 buckets, 3 at most (about 165px wide each, 2 tiles per row); up to 8 items. Widened 11 Nov (Hithesh, G4 Q173, six cards sorted into four kinds): 4 buckets (121px each in the 520px row, one tile per row; in a host under about 500px they wrap to 2 by 2) when every item is text of 12 characters or fewer, a letter or a short word; a drawing or a longer text keeps to 3. The tick or cross mark sits 9px outside the tile corner, so leave a few px of room around tiles.' };
AT.limits.orderRow = { chars: 65, oneLine: 35, withMark: 24, items: 6, step: 62, row: 56, note: 'Measured: a row is 358px by 56px with a 62px step. One line holds about 35 characters and two about 65; a third line is cut off with an ellipsis. After a wrong answer the "You had it 2nd" tag takes 90px, so one line then holds about 24 characters. Two to six rows read best (the place numbers go 1st to 8th).' };

const Q = AT.limits.question, L = AT.limits;
const LIMS = { hotspot: { question: Q, tapFigure: L.tapFigure, onPicture: L.onPicture }, label: { question: Q, tapFigure: L.tapFigure, chip: L.chip, spot: L.spot }, sort: { question: Q, sortBucket: L.sortBucket, chip: L.chip }, order: { question: Q, orderRow: L.orderRow } };
const MINE = ['hotspot', 'hotspot.join', 'label', 'sort', 'order'];
const TRI = '50,18 88,80 12,80', SQ = '22,22 78,22 78,78 22,78', KI = '50,12 80,50 50,88 20,50', TR = '30,26 70,26 90,74 10,74', SL = '20,26 64,26 90,74 10,74', PA = '30,26 90,26 70,74 10,74';
AT._register('hotspot', hotspotDef(), { label: 'Tap on the figure', limits: LIMS.hotspot, family: 'figure', needs: ['q', 'segs[]', 'ans (index; array with multi:true)'], optional: ['fig{pts,lines,texts,src,svg}', 'multi', 'why', 'ok', 'no', 'hints'],
  example: { type: 'hotspot', q: 'Tap the height of this trapezoid.', segs: ['top', 'bottom', 'height', 'left'], ans: 2, ok: 'Yes — the height goes straight across, at a right angle to both bases.', no: 'The height is the dashed line: straight across, at a right angle to the bases.' },
  examples: { multi: { type: 'hotspot', multi: true, q: 'Tap both sides that are parallel.', segs: ['top', 'right', 'bottom', 'left'], ans: [0, 2], ok: 'Right — the top and bottom never meet.', no: 'The top and bottom are the parallel sides. The slanted ones lean in.' },
    /* Hithesh, 20 Nov (late): Cut it with scissors' questions are asked here, tapping the line to cut along (G4 Q17 draws three candidate cuts, only one through the middle) */
    cut: { type: 'hotspot', q: 'Tap the line to cut along so the rectangle is cut into halves.', fig: { pts: '60,40 260,40 260,160 60,160' }, segs: [{ x1: 110, y1: 40, x2: 110, y2: 160, label: 'Cut near the left' }, { x1: 160, y1: 40, x2: 160, y2: 160, label: 'Cut in the middle' }, { x1: 215, y1: 40, x2: 215, y2: 160, label: 'Cut near the right' }], ans: 1, ok: 'Yes: the middle cut leaves two parts of the same size.', no: 'Halves are two parts of the same size: the cut runs through the middle.' },
    point: { type: 'hotspot', q: 'Tap the corner where the two equal sides meet.', fig: { pts: '160,30 260,170 60,170' }, segs: [{ x: 160, y: 30, label: 'Top corner' }, { x: 260, y: 170, label: 'Right corner' }, { x: 60, y: 170, label: 'Left corner' }], ans: 0, ok: 'Yes: the two equal sides meet at the top.', no: 'The two equal sides are the slanted ones: follow them up to where they meet.' },
    shape: { type: 'hotspot', q: 'Tap the shape that has 4 equal sides.', fig: { svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"></svg>' }, segs: [{ rect: [24, 56, 80, 80], label: 'Square' }, { rect: [124, 66, 96, 60], label: 'Rectangle' }, { pts: '240,136 296,136 268,72', label: 'Triangle' }], ans: 0, ok: 'Yes: a square has 4 equal sides.', no: 'Count the sides, then compare their lengths.' } } });
/* Join the dots: G4 789.3 (BOOK-Q-43974-p79s1-2-f3, the page's rhombus with six dots on its outline; its two corner-to-corner cuts halve it) */
AT._register('hotspot.join', joinDef(), { label: 'Join the dots', limits: { question: Q, tapFigure: L.tapFigure, onPicture: L.onPicture }, family: 'figure', needs: ['q', 'dots[{id,x,y}] (on the outline, 52px apart)', 'pairs[[a,b]] (any one is right), or lines + sets'], optional: ['fig{pts,lines,texts,src,svg}', 'slips{"a|b":reply}', 'badText', 'cue', 'why', 'ok', 'no', 'hints'],
  example: { type: 'hotspot.join', q: 'Divide this shape into halves. Tap the two dots the cut runs between.', fig: { pts: '114.1,54.6 236.3,24 205.7,146.2 83.5,176.8' },
    dots: [{ id: 'd1', x: 114.1, y: 54.6 }, { id: 'd2', x: 175.2, y: 39.3 }, { id: 'd3', x: 236.3, y: 24 }, { id: 'd4', x: 221, y: 85.1 }, { id: 'd5', x: 205.7, y: 146.2 }, { id: 'd6', x: 83.5, y: 176.8 }],
    pairs: [['d1', 'd5'], ['d3', 'd6']],
    slips: { 'd1|d4': 'That cut leaves a small part at the top: the part below is about 3 times as big.', 'd2|d4': 'That cut takes off only the top corner: the rest is about 7 times as big.', 'd2|d5': 'That cut leaves a small part on the right: the other part is about 3 times as big.', 'd2|d6': 'That cut leaves a small part on the left: the other part is about 3 times as big.', 'd4|d6': 'That cut leaves a small part at the bottom: the other part is about 3 times as big.' },
    badText: 'That line runs along the edge of the shape, so it cuts nothing off. Join two dots across the shape.',
    hints: ['Picture folding the shape along a line between two dots: which line makes one part land exactly on the other?'], ok: 'Yes: corner to corner, the two parts fold exactly onto each other.' } });
AT._register('label', labelDef(), { label: 'Label the figure', limits: LIMS.label, family: 'figure', needs: ['q', 'chips[]', 'spots[{x,y,ans}]'], optional: ['fig{pts,lines,texts,src,svg}', 'why', 'ok', 'no', 'hints'],
  example: { type: 'label', q: 'Tap a label, then tap where it goes.', chips: ['a', 'b', 'h'], spots: [{ x: 142, y: 4, ans: 'a' }, { x: 142, y: 166, ans: 'b' }, { x: 108, y: 85, ans: 'h' }], ok: 'Spot on: a on top, b at the bottom, h for the height.', no: 'a is the top, b is the bottom, and h is the dashed height.' } });
AT._register('sort', sortDef(), { label: 'Sort into groups', limits: LIMS.sort, family: 'arrange', needs: ['q', 'items[{pts|src|svg|text, b}]', 'buckets[]'], optional: ['why', 'ok', 'no', 'hints'],
  example: { type: 'sort', q: 'Drag each shape into the box it belongs in.', buckets: ['Trapezoid', 'Not a trapezoid'], items: [{ pts: TR, b: 0 }, { pts: SQ, b: 1 }, { pts: KI, b: 1 }, { pts: SL, b: 0 }, { pts: TRI, b: 1 }, { pts: PA, b: 1 }], ok: 'All sorted! A trapezoid has exactly one pair of parallel sides.', no: 'A trapezoid has exactly one pair of parallel sides — a parallelogram has two.' } });
AT._register('order', orderDef(), { label: 'Put in order', limits: LIMS.order, family: 'arrange', needs: ['q', 'items[] (in the right order)', 'start[] (shuffled indexes)'], optional: ['why', 'hints'],
  example: { type: 'order', q: 'Put the steps for finding the area of a trapezoid in order.', items: ['Measure the parallel sides a and b', 'Add them: a + b', 'Multiply by the height h', 'Halve the result'], start: [2, 0, 3, 1], why: { ok: '½ × (a + b) × h', no: 'Measure, add, multiply by h, then halve.' } } });

/* ---------- checks, and the mount wrapper (spec.fig is the interactive drawing for these types) ---------- */
const len = (x) => String(x == null ? '' : x).length;
function spread(pts, what) {   /* two tap circles (44px) 8px apart at least, so a tap never lands on two things (1.1.3) */
  const OP = AT.limits.onPicture, most = (OP.tap + OP.gap) / PX, out = [];
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const dd = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y); if (dd < most) out.push(what + ' ' + (pts[i].id || i + 1) + ' and ' + (pts[j].id || j + 1) + ' are ' + Math.round(dd * PX) + 'px apart; their ' + OP.tap + 'px tap circles need ' + OP.gap + 'px between them (' + (OP.tap + OP.gap) + 'px)'); }
  return out.length > 3 ? out.slice(0, 3).concat(['and ' + (out.length - 3) + ' more pairs too close']) : out;
}
function validate(spec) {
  const w = [], t = spec.type;
  if (len(spec.q) > AT.limits.question.chars) w.push('question is ' + len(spec.q) + ' characters; keep it to ' + AT.limits.question.chars + ' or fewer');
  if (t === 'hotspot') {
    const segs = spec.segs || [], f = spec.fig || {}, named = segs.filter((k) => typeof k === 'string');
    if (segs.length < 2) w.push('hotspot needs at least 2 segs');
    if (named.length && (f.src || f.svg) && !f.pts) w.push('named segs need fig.pts; with a picture give each seg as {x1,y1,x2,y2}');
    if (spec.multi ? !Array.isArray(spec.ans) || spec.ans.some((i) => i < 0 || i >= segs.length) : (spec.ans == null || spec.ans < 0 || spec.ans >= segs.length)) w.push('ans points outside segs');
    /* 1.1.3 (Hithesh, 20 Nov): no more than 24 things to tap (12 points); a line 60px long, a shape 28px on its short side, tap areas 8px apart */
    const OP = AT.limits.onPicture, rs = segs.map((k) => resolveSeg(figOf({ draw: f }), k)), pts = rs.filter((s) => tkind(s) === 'point');
    if (rs.length > OP.things) w.push(rs.length + ' things to tap; at most ' + OP.things + ' in one picture (a bigger set is asked as a count, or grouped)');
    if (pts.length > OP.points) w.push(pts.length + ' points to tap; at most ' + OP.points);
    rs.forEach((s, i) => { const k = tkind(s);
      if (k === 'line' && !s.bad && Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * PX < OP.line) w.push('line ' + (i + 1) + ' is ' + Math.round(Math.hypot(s.x2 - s.x1, s.y2 - s.y1) * PX) + 'px long; at least ' + OP.line + 'px');
      if (k === 'shape') { const b = boxOf(s), lo = Math.min(b[2] - b[0], b[3] - b[1]) * PX; if (lo < OP.part) w.push('shape ' + (i + 1) + ' is ' + Math.round(lo) + 'px on its short side; at least ' + OP.part + 'px'); } });
    w.push.apply(w, spread(pts, 'points'));
  }
  if (t === 'hotspot.join') {
    const OP = AT.limits.onPicture, ds = jdots(spec), ids = ds.map((p) => p.id), sets = jsets(spec), n = jneed(spec);
    if (ds.length < 3) w.push('Join the dots needs at least 3 dots');
    if (ds.length > OP.points) w.push(ds.length + ' dots; at most ' + OP.points + ' points in one picture (1.1.3)');
    ds.forEach((p) => { if (!(p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H)) w.push('dot ' + p.id + ' lies outside the 320 by 200 drawing'); });
    w.push.apply(w, spread(ds, 'dots'));
    if (!sets.length) w.push('give pairs (one cut) or lines and sets (several cuts)');
    sets.forEach((T) => { if (T.length !== n) w.push('a right set has ' + T.length + ' cuts; lines is ' + n); T.forEach((k) => k.split('|').forEach((id) => { if (ids.indexOf(id) < 0) w.push('a pair names dot "' + id + '", which is not on the picture'); })); });
    Object.keys(spec.slips || {}).forEach((k) => { const ab = k.split('|'); if (ab.length !== 2 || ids.indexOf(ab[0]) < 0 || ids.indexOf(ab[1]) < 0 || jkey(ab[0], ab[1]) !== k) w.push('slips key "' + k + '" must be two dot ids in order, as "d1|d4"'); });
  }
  if (t === 'label') {
    const ids = (spec.chips || []).map(chipId), sp = spec.spots || [];
    if (!sp.length) w.push('label needs spots');
    sp.forEach((s, k) => { if (ids.indexOf(s.ans) < 0) w.push('spot ' + (k + 1) + ' answer "' + s.ans + '" is not one of the chips'); if (len(s.ans) > AT.limits.spot.chars && !s.w) w.push('spot ' + (k + 1) + ' label is over ' + AT.limits.spot.chars + ' characters; give it w'); });
    ids.forEach((id) => { if (sp.filter((s) => s.ans === id).length > 1) w.push('chip "' + id + '" is the answer of two spots'); });
    (spec.chips || []).forEach((c, i) => { if (len(chipTxt(c)) > AT.limits.chip.chars) w.push('chip ' + (i + 1) + ' is over ' + AT.limits.chip.chars + ' characters'); });
  }
  if (t === 'sort') {
    const it = spec.items || [], b = spec.buckets || [];
    const SB = AT.limits.sortBucket, short = it.every((x) => !(x.pts || x.src || x.svg) && String(x.text || x.t || '').length <= SB.shortChip);   // 4 buckets only for short text chips (11 Nov)
    if (b.length < 2 || b.length > (short ? SB.bucketsShort : SB.buckets)) w.push(b.length + ' buckets; use 2 or ' + SB.buckets + (short ? ', or ' + SB.bucketsShort + ' for chips of ' + SB.shortChip + ' characters or fewer' : ' (' + SB.bucketsShort + ' only when every item is text of ' + SB.shortChip + ' characters or fewer)'));
    if (it.length > AT.limits.sortBucket.items) w.push(it.length + ' items; at most ' + AT.limits.sortBucket.items);
    it.forEach((x, i) => { if (!(x.pts || x.src || x.svg || x.text || x.t)) w.push('item ' + (i + 1) + ' needs pts, src, svg or text'); if (!(x.b >= 0 && x.b < b.length)) w.push('item ' + (i + 1) + ' has b outside the buckets'); });
    b.forEach((_, j) => { if (!it.some((x) => x.b === j)) w.push('bucket ' + (j + 1) + ' gets no item'); });
  }
  if (t === 'order') {
    const it = spec.items || [], st = spec.start;
    if (it.length < 2 || it.length > AT.limits.orderRow.items) w.push(it.length + ' items; use 2 to ' + AT.limits.orderRow.items);
    it.forEach((x, i) => { const s = typeof x === 'string' ? x : x.text; if (len(s) > AT.limits.orderRow.chars) w.push('item ' + (i + 1) + ' is ' + len(s) + ' characters; over ' + AT.limits.orderRow.chars + ' is cut off'); });
    if (!st || st.length !== it.length || st.slice().sort((a, b) => a - b).some((v, i) => v !== i)) w.push('start must be a permutation of 0..' + (it.length - 1));
    else if (st.every((v, i) => v === i)) w.push('start is already the right order');
  }
  return w;
}
const origMount = AT.mount, origValidate = AT.validate;
AT.mount = function (host, spec, options) {
  if (MINE.indexOf(spec.type) < 0) return origMount.call(AT, host, spec, options);
  if (!options || options.warn !== false) { const w = validate(spec); if (w.length && window.console) console.warn('AnswerTypes ' + spec.type + ': ' + w.join('; ')); }
  const s = Object.assign({}, spec);
  if (s.fig) { s.draw = s.fig; delete s.fig; }
  if (!s.why && (s.ok || s.no)) s.why = { ok: s.ok, no: s.no };
  if (s.type === 'hotspot.join' && typeof s.reply !== 'function') s.reply = (resp, ok) => { if (ok) return (s.why && s.why.ok) || ''; const sl = s.slips || {}, k = (resp || []).find((x) => sl[x]); return (k && sl[k]) || s.badText || (s.why && s.why.no) || 'Look again: are the two parts the same size?'; };
  return origMount.call(AT, host, s, Object.assign({}, options, { warn: false }));
};
AT.validate = (spec) => (MINE.indexOf(spec.type) >= 0 ? validate(spec) : origValidate(spec));
})();
