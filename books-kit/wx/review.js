/* The Review Room on widgets (Admin, 28 Nov 2026); since the widget cutover (30 Nov 2026) the Practice questions page's Review Room.
   A chapter's widget questions (wx_draft), each played
   in its FORMS (On your own, Hint, Step by step, See it done) as today's Review Room plays them, with every
   picture coming from the widget call (wx/player.js: today's player, unchanged, fed the call's drawing through the widget's
   adapter; the words are the original question's), or read as THE QUESTION (Admin, 4 Dec 2026: a debugging view laid out by form,
   each part with what it is now, what sets it and its name to give Claude Code; it replaced the storyboard). Nothing here changes a live question.
   Under each question an SME writes a CORRECTION (Admin, 28 Nov 2026: "enable corrections to happen in the review room on
   widgets for the SMEs"), saved through POST /api/wx/correction, and sees the corrections already sent on it, newest first. No
   pass, fail or verdict is shown anywhere (Admin, 28 Nov 2026: "I don't want any front end to say pass or fail.. not helpful"). The look is the Review Room's (practice-bank-review.*); the code is new.
   Data: loadQuestions(), the one place that fetches: wx_draft (with the original question) through /api/wx/questions, or the
   read the page already made (mount's `data`); the built copy where it cannot be read.
   It owns no page: WXReview.mount(el, {chapter, question, data, need, onQuestion, onCount}) draws it into `el` (the Practice
   questions page's Review Room tab, practice-bank.js, which keeps the open question in its own address); wx-review.html, off the
   nav, mounts it on #wx-root, on the chapter in its address (#ch=…), and keeps the open question as #q=…. */
(function () {
'use strict';
var root = null, OPTS = {};

/* ---------------------------------------------------------------- data: the ONE fetch
   The questions are rows of the experiment's own table, wx_draft (migration 0058), read through /api/wx/questions. Where the
   database cannot be read (a dev preview has none), the copy built with the site (wx/questions.json) is shown, and the page says so. */
var SOURCE = 'database';
var CHAPTER = null;   /* the chapter code, from mount's `chapter` (never assumed) */
/* A chapter in one place (Admin, 3 Dec 2026: G4 fractions): the room lists only the chapter's own questions (GET /api/practice/questions),
   approved first, then those in review, then the rest as they are made; the old questions are never listed. They are played as the
   ladder (the player's flow.ladder), and their states are the plain words Approved, In review, Draft. */
var ONE_PLACE = ['CBG04P1C05'];
var onePlace = function () { return ONE_PLACE.indexOf(String(CHAPTER || '')) >= 0; };
var ONE_STATES = { approved: 'Approved', 'in review': 'In review', draft: 'Draft' };
var REV = [];   /* wx_review rows of the chapter (the /api/wx/questions read): the corrections are the ones with a note */
/* A question's state on its newest version: 'SME passed' ONLY when the newest wx_review row on that revision is a pass (the
   SME's `sme.py wx-pass`, from their own Claude; the page has no pass button); else 'SME modified' for an SME's own version
   (sme.py wx-*); else 'AI proposed'. A correction after the pass, or a new version, ends it (the pass was on the old one).
   words.state_at_conversion (the live bank's state when converted) is history: shown as a muted note, never a state and never
   counted (Admin, 29 Nov 2026: "clear all the prior approvals.. so the SME can start afresh, on this chapter"). */
function stateOf(q) {
  if (q.one_place) {   /* approved once Admin passed the newest version, as what is served says (bk_served): a correction sent after it
                          is a note for the next version, not a step back; else in review once touched */
    var pass = false, any = false;
    REV.forEach(function (r) { if (r.item_id !== q.id) return; any = true; if (r.verdict === 'pass' && Number(r.revision) === Number(q.revision)) pass = true; });
    if (pass) return 'Approved';
    return any || (q.one_state && q.one_state !== 'draft') ? 'In review' : 'Draft';
  }
  var top = null, from = q.same_as != null && Number(q.same_as) <= Number(q.revision) ? Number(q.same_as) : Number(q.revision);
  REV.forEach(function (r) {   /* a revision that only embedded its words (words.same_as) is the same version: decisions on it still stand */
    if (r.item_id !== q.id || q.revision == null || Number(r.revision) < from || Number(r.revision) > Number(q.revision)) return;
    if (!top || (Number(r.review_id) || 0) > (Number(top.review_id) || 0)) top = r;
  });
  if (top && top.verdict === 'pass') return 'SME passed';
  return /^SME /.test(q.made_by || '') ? 'SME modified' : 'AI proposed';
}
function fromRow(r) {
  var w = r.words || {};
  var q = { id: r.item_id, name: w.name || r.item_id, made_by: r.made_by, same_as: w.same_as, state_at_conversion: w.state_at_conversion, objective: r.objective_ref,
    checkpoint: r.checkpoint_ref, revision: r.revision, stem: w.stem, kind: w.kind, widget: r.widget, preset: r.preset,
    call: r.call, steps_words: w.steps || [], source_item_id: r.source_item_id, source_revision: r.source_revision,
    /* the words: words.item, always (a question made on the widget, with no picture fields, the picture being the call; a converted
       question keeps source_item_id / source_revision as provenance only) */
    item: w.item || null, made_on_widget: !r.source_item_id };
  if (r.book) q.book = r.book;   /* the book's own question (bk_v2_stub): its words as printed, its page */
  q.stub = r.stub || r.stub_id || null;   /* its stub: a way lists its questions, and names its golden question, by stub */
  q.release = r.release || null;   /* the widget release this version is pinned to (wx_question_release), else none: the live one */
  if (r.state && ONE_STATES[r.state]) { q.one_place = true; q.one_state = r.state; q.number = r.number; q.approved = r.approved || null; }
  q.state = stateOf(q);
  return q;
}
/* Card only (Admin, 12 Dec 2026): a stub with its question card and no question made yet (the read's card_only). It is listed under its
   checkpoint, after the made questions, and opens on The question tab alone: the book's question and figure, Part 1 (its card), and
   Part 2 as one line saying it is not made yet. No forms (nothing to play), no corrections (no version to send them on); it is never
   counted as a question in the room. */
function fromCardOnly(r) {
  var b = r.book || {}, src = b.page && b.kind !== 'created' ? 'Textbook p.' + b.page : 'made new for this checkpoint';
  return { id: r.stub_id, name: r.stub_id + ' · ' + src, stub: r.stub_id, objective: r.objective_ref, checkpoint: r.checkpoint_ref,
    book: (b.words != null || b.page != null) ? b : null, stem: b.words || '', card_only: true, state: 'Card only',
    widget: null, preset: null, call: null, item: null, revision: null, release: null, made_on_widget: false };
}
var made = function (q) { return !q.card_only; };
function builtCopy() {
  SOURCE = 'copy';
  return fetch('wx/questions.json', { cache: 'no-store' }).then(function (r) {
    if (!r.ok) throw new Error('the questions did not load (' + r.status + ')');
    return r.json();
  }).then(function (d) {   /* the copy's state is the live bank's at conversion: history only, as from the database */
    if (!Array.isArray(d) && d.chapter && CHAPTER && d.chapter !== CHAPTER) return [];   /* a copy of another chapter: nothing to show */
    if (!CHAPTER && d && d.chapter) CHAPTER = d.chapter;
    var L = Array.isArray(d) ? d : (d.questions || []);
    L.forEach(function (q) { if (q.source_item_id && q.state_at_conversion == null) q.state_at_conversion = q.state; q.state = stateOf(q); });
    return d;
  });
}
function loadQuestions() {
  /* the page's own read when it made one (the Practice questions page reads once, for Coverage, Issues and this room) */
  var got = OPTS.data ? Promise.resolve(OPTS.data) : !CHAPTER ? Promise.reject(new Error('no chapter'))
    : fetch((onePlace() ? '/api/practice/questions' : '/api/wx/questions') + '?ch=' + encodeURIComponent(CHAPTER), { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error(String(r.status));
      return r.json();
    });
  return got.then(function (d) {
    if (!d.ready || !d.rows || !d.rows.length) return builtCopy();
    REV = Array.isArray(d.reviews) ? d.reviews : [];
    return d.rows.map(fromRow).concat((Array.isArray(d.card_only) ? d.card_only : []).map(fromCardOnly));
  }).catch(function () { return builtCopy(); });
}

/* ---------------------------------------------------------------- small helpers */
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var fr = function (s) { try { return window.VModels && VModels.fracify ? VModels.fracify(esc(s)) : esc(s); } catch (e) { return esc(s); } };
var store = {
  get: function (k, d) { try { var v = localStorage.getItem('wx.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('wx.' + k, JSON.stringify(v)); } catch (e) { /* private window: keep going */ } }
};
var passed = function (q) { return q.state === 'SME passed' || q.state === 'Approved'; };
var NEED = {};   /* BANK.5's minimum per checkpoint (wx/needs.json). Admin, 28 Nov 2026: three numbers, passed · in the room / needed */
var needOf = function (cp) { return NEED[cp] || 0; };
var ct3 = function (p, n, need, done) { return '<span class="ct' + (need ? (done ? ' full' : ' short') : '') + '" title="' + p + ' passed · ' + n + ' in the room' + (need ? ' · ' + need + ' needed' : '') + '"><i>' + p + '</i> · ' + n + (need ? '/' + need : '') + '</span>'; };
var NOCP = 'no checkpoint';
var cpOf = function (q) { return q.checkpoint || NOCP; };
var cpNum = function (c) { return String(c).split(/[^0-9]+/).filter(Boolean).map(Number); };
var cmpCp = function (a, b) { var x = cpNum(a), y = cpNum(b); for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return String(a).localeCompare(String(b)); };
var W = function () { return window.Widget; };
var man = function (id) { try { return W().manifest(id) || null; } catch (e) { return null; } };
var STATE_OPTS_BANK = ['All', 'AI proposed', 'SME modified', 'SME passed'], STATE_OPTS_ONE = ['All', 'Approved', 'In review', 'Draft'];
var stateOpts = function () { return onePlace() ? STATE_OPTS_ONE : STATE_OPTS_BANK; };
var PRESET_OPTS = [['all', 'All presets'], ['yes', 'Has a preset'], ['no', 'No preset yet']];

/* a preset is named by its act's ID ("CBG05P1C02M03 A05", WIDGET.2), and lives with its act in the method design (Admin, 30 Nov
   2026); a G4 question made before the cutover names one of its widget's own presets (behaviour.variations), by that preset's id */
var ACT_PRESET = /^CB[A-Z0-9]+\s+A\d{2}$/;
function presetLabel(q) {
  if (!q.preset) return null;
  var M = man(q.widget), v = null;
  try { v = M && W().variation(M, q.preset); } catch (e) { v = null; }
  if (v) return v.label;
  return ACT_PRESET.test(String(q.preset)) ? q.preset + ' (its act\'s preset, in the method design)' : q.preset + ' (not a preset of ' + q.widget + ')';
}
function moveLabel(M, a, call) {
  a = mvNorm(a) || {};
  var cv = (QV.ccv || {})[(call || {}).widget], cn = cv && cv[a.do];
  if (cn) return { text: cn + (a.on != null ? ' · ' + a.on : ''), known: true };
  var mv = M && M.behaviour && M.behaviour.moves && M.behaviour.moves[a.do];
  var on = a.on;
  if (on) {
    var g = /^g(\d+)$/.exec(on), groups = ((call.inputs || {}).maths || {}).groups || [];
    if (g && groups[+g[1] - 1] && groups[+g[1] - 1].words) on = groups[+g[1] - 1].words;
  }
  return { text: (mv ? mv.label : a.do) + (on ? ' · ' + on : ''), known: !!mv };
}
function fmtVal(v, f) {
  var t = f && f.type;
  if (t === 'fraction' && Array.isArray(v) && v.length === 2) return v[0] + '/' + v[1];
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (t === 'groups' && Array.isArray(v)) return v.map(function (g, i) { return (g.words || 'group ' + (i + 1)) + ': ' + (g.parts ? 'pieces ' + g.parts.map(function (x) { return x + 1; }).join(', ') : (g.count != null ? g.count + ' parts' : '')) + (g.colour ? ' (' + g.colour + ')' : ''); }).join('; ');
  if (t === 'owners' && Array.isArray(v)) return v.map(function (o) { return (o.label || o.id) + ': parts ' + (o.parts || []).join(', '); }).join('; ');
  if (Array.isArray(v) && v.every(function (x) { return x == null || typeof x !== 'object'; })) return v.join(', ');
  if (Array.isArray(v) && v.every(function (x) { return Array.isArray(x) && x.length === 2 && typeof x[0] === 'number'; }) && t === 'fractions') return v.map(function (x) { return x[0] + '/' + x[1]; }).join(', ');
  if (v && typeof v === 'object') { var s = JSON.stringify(v); return s.length > 140 ? s.slice(0, 137) + '…' : s; }
  return String(v);
}

/* ---------------------------------------------------------------- state */
var Q = [], S = {
  state: store.get('state', 'All'), preset: store.get('preset', 'all'), find: '',
  act: '', way: '', golden: false,   /* the act, the way and golden only: from the address (the Methods page's way cards link here filtered) */
  tree: store.get('tree', true), open: store.get('open', {}), cp: null, id: null,
  view: store.get('view', 'forms'), f: 'own', fs: false
};

/* the Act / Way / Golden only filters (Admin, 6 Dec 2026: he reviews each way's golden question played in all four forms here). A
   question's act is the one it was made on (item.act, short "M07-A03"); its ways are those of the act's newest version that list its
   stub (or name it in item.way); a way's golden question is that way's `golden` (a stub id), picked by the audit session. */
function actShort(q) { var a = ((q.item || {}).act || [])[0] || {}; return a.method && a.id ? String(a.method).replace(/^.*?(M\d+)$/, '$1') + '-' + a.id : ''; }
function actFull(q) { var a = ((q.item || {}).act || [])[0] || {}; return a.method && a.id ? a.method + '-' + a.id : ''; }
function waysOfAct(full) { var A = QV.acts[full]; return (A && A.body && Array.isArray(A.body.ways)) ? A.body.ways : []; }
var wayKey = function (w) { return String((w && w.id) || '').split('-').pop(); };
function waysOf(q) {
  var mine = [q.stub, q.id].filter(Boolean), iw = (q.item || {}).way;
  return waysOfAct(actFull(q)).filter(function (w) { return (iw && (w.id === iw || wayKey(w) === iw)) || (w.questions || []).some(function (x) { return mine.indexOf(x) >= 0; }); });
}
function isGolden(q, way) {
  var mine = [q.stub, q.id].filter(Boolean);
  return waysOfAct(actFull(q)).some(function (w) { return w.golden && mine.indexOf(w.golden) >= 0 && (!way || wayKey(w) === way); });
}
/* a word of the Find box: a question number (Q53, q53, 53) matches that number exactly, so Q5 is not also Q53 and Q530
   (Admin, 14 Dec 2026); a bare number matches the number in the name or as a whole number in the words; other words, anywhere */
function findWord(w, nm, hay) {
  var m = /^q?(\d+)$/.exec(w);
  if (!m) return hay.indexOf(w) >= 0;
  if (new RegExp('\\bq' + m[1] + '\\b').test(nm)) return true;
  return w.charAt(0) !== 'q' && new RegExp('(^|[^\\d./])' + m[1] + '($|[^\\d/])').test(hay.slice(nm.length));
}
function shown() {
  var words = S.find.toLowerCase().split(/\s+/).filter(Boolean);
  return Q.filter(function (q) {
    if (S.act && actShort(q) !== S.act) return false;
    if (S.way && !waysOf(q).some(function (w) { return wayKey(w) === S.way; })) return false;
    if (S.golden && !isGolden(q, S.way)) return false;
    if (S.state !== 'All' && q.state !== S.state) return false;
    if (S.preset !== 'all' && q.card_only) return false;
    if (S.preset === 'yes' && !q.preset) return false;
    if (S.preset === 'no' && q.preset) return false;
    if (words.length) { var nm = (q.name || '').toLowerCase(), hay = (nm + ' ' + q.stem).toLowerCase(); if (!words.every(function (w) { return findWord(w, nm, hay); })) return false; }
    return true;
  });
}
function tree(list) {
  var los = {};
  list.forEach(function (q) { var lo = los[q.objective] = los[q.objective] || {}; (lo[cpOf(q)] = lo[cpOf(q)] || []).push(q); });
  return Object.keys(los).sort().map(function (lo) {
    return { lo: lo, cps: Object.keys(los[lo]).sort(cmpCp).map(function (c) { return { cp: c, qs: los[lo][c] }; }) };
  });
}

/* ---------------------------------------------------------------- the frame */
function frame() {
  var styles = (W() && W().styles && W().styles().list) || { standard: { label: 'Standard' } };
  root.innerHTML =
    (SOURCE === 'copy' ? '<p class="wx-note"><b>The database could not be read:</b> showing the copy built with the site, where corrections cannot be sent.</p>' : '')
    + '<div class="wx-bar">'
    + '<button class="wx-tgl" id="wx-tgl" type="button" title="Show or hide the list" aria-expanded="' + (S.tree ? 'true' : 'false') + '">&#9776;</button>'
    + '<select class="wx-sel" id="wx-state" aria-label="State">' + stateOpts().map(function (o) { return '<option' + (o === S.state ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'
    + '<select class="wx-sel" id="wx-preset" aria-label="Preset">' + PRESET_OPTS.map(function (o) { return '<option value="' + o[0] + '"' + (o[0] === S.preset ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('') + '</select>'
    + '<span class="wx-filt" id="wx-filt"></span>'
    + '<input class="wx-find" id="wx-find" type="search" placeholder="Find: a name or words of the question" aria-label="Find a question">'
    + '<span class="wx-sum" id="wx-sum"></span></div>'
    + '<div class="wx' + (S.tree ? '' : ' wx-shut') + '" id="wx-cols"><nav class="wx-tree" id="wx-tree" aria-label="Objectives and checkpoints"></nav><section class="wx-main" id="wx-main"></section></div>';
  var $ = function (id) { return document.getElementById(id); };
  $('wx-tgl').onclick = function () { S.tree = !S.tree; store.set('tree', S.tree); this.setAttribute('aria-expanded', S.tree ? 'true' : 'false'); $('wx-cols').classList.toggle('wx-shut', !S.tree); };
  $('wx-state').onchange = function () { S.state = this.value; store.set('state', S.state); refresh(); };
  $('wx-preset').onchange = function () { S.preset = this.value; store.set('preset', S.preset); refresh(); };
  $('wx-find').oninput = function () { S.find = this.value; refresh(); };
  filtBar();
  void styles;
}

function actSel() {
  var acts = {}; Q.forEach(function (q) { var a = actShort(q); if (a) acts[a] = actFull(q); });
  if (S.act && !acts[S.act]) acts[S.act] = '';
  var full = acts[S.act] || '', W = S.act ? waysOfAct(full) : [], ws = W.map(wayKey);
  if (S.way && ws.indexOf(S.way) < 0) ws.push(S.way);
  return '<select class="wx-sel" id="wx-act" aria-label="Act"><option value="">All acts</option>' + Object.keys(acts).sort().map(function (a) {
      var A = QV.acts[acts[a]]; return '<option value="' + esc(a) + '"' + (a === S.act ? ' selected' : '') + '>' + esc(a) + (A && A.name ? ' ' + esc(A.name) : '') + '</option>'; }).join('') + '</select>'
    + '<select class="wx-sel" id="wx-way" aria-label="Way"' + (S.act ? '' : ' disabled title="Pick an act first"') + '><option value="">All ways</option>' + ws.map(function (g) {
      var w = W.find(function (x) { return wayKey(x) === g; }); return '<option value="' + esc(g) + '"' + (g === S.way ? ' selected' : '') + '>Way ' + esc(g) + (w && w.name ? ' · ' + esc(w.name) : '') + '</option>'; }).join('') + '</select>'
    + '<label class="wx-chk"><input type="checkbox" id="wx-gold"' + (S.golden ? ' checked' : '') + '> Golden only</label>';
}
/* the filters' part of the bar, drawn again when the act changes (its ways) or the acts are read (their names) */
function filtBar() {
  var box = document.getElementById('wx-filt'); if (!box) return;
  box.innerHTML = actSel();
  document.getElementById('wx-act').onchange = function () { S.act = this.value; S.way = ''; filtered(); };
  document.getElementById('wx-way').onchange = function () { S.way = this.value; filtered(); };
  document.getElementById('wx-gold').onchange = function () { S.golden = this.checked; filtered(); };
}
/* a filter changed: the filters redrawn, the list again, and the page's address told */
function filtered() {
  filtBar(); refresh();
  if (OPTS.onFilter) try { OPTS.onFilter({ act: S.act, way: S.way, golden: S.golden }); } catch (e) { /* the page's own business */ }
}
function refresh() {
  var list = shown(), T = tree(list), mlist = list.filter(made), nco = list.length - mlist.length;
  var sum = document.getElementById('wx-sum'), np = mlist.filter(passed).length;
  var cps = {}; mlist.forEach(function (q) { var c = cpOf(q); cps[c] = (cps[c] || 0) + 1; });
  var needCps = Object.keys(NEED), full = needCps.filter(function (c) { return (cps[c] || 0) >= NEED[c]; }).length, needAll = needCps.reduce(function (t, c) { return t + NEED[c]; }, 0);
  sum.innerHTML = '<span><b>' + np + '</b> passed · <b>' + mlist.length + '</b> in the room' + (nco ? ' · ' + nco + ' card only' : '') + (needAll ? ' / <b>' + needAll + '</b> needed · ' + full + ' of ' + needCps.length + ' checkpoints at their minimum' : '') + '</span><span class="wx-meter"><i style="width:' + (needCps.length ? Math.round(100 * full / needCps.length) : 0) + '%"></i></span>';
  // keep the question on screen if it is still shown, else the first of its checkpoint, else the first shown
  var cur = list.find(function (q) { return q.id === S.id; });
  if (!cur) cur = list.find(function (q) { return cpOf(q) === S.cp; }) || list[0] || null;
  S.id = cur ? cur.id : null; S.cp = cur ? cpOf(cur) : null;
  var tr = document.getElementById('wx-tree');
  tr.innerHTML = T.length ? T.map(function (lo) {
    var all = [].concat.apply([], lo.cps.map(function (c) { return c.qs; })), isOpen = S.open[lo.lo] != null ? S.open[lo.lo] : lo.cps.some(function (c) { return c.cp === S.cp; });
    return '<details data-lo="' + esc(lo.lo) + '"' + (isOpen ? ' open' : '') + '><summary><b>' + esc(lo.lo.replace(/^L-NM-/, '')) + '</b>' + (function () { var pre = lo.lo.replace(/^L-NM-/, '') + '.', own = all.filter(function (q) { return made(q) && String(cpOf(q)).indexOf(pre) === 0; }), nd = Object.keys(NEED).filter(function (c) { return c.indexOf(pre) === 0; }), need = nd.reduce(function (t, c) { return t + NEED[c]; }, 0), done = nd.length && nd.every(function (c) { return lo.cps.some(function (x) { return x.cp === c && x.qs.filter(made).length >= NEED[c]; }); }); return ct3(own.filter(passed).length, own.length, need, done); })() + '</summary>'
      + lo.cps.map(function (c) { return '<button class="wx-cp" type="button" data-cp="' + esc(c.cp) + '"' + (c.cp === S.cp ? ' aria-current="true"' : '') + '><b>' + esc(c.cp) + '</b>' + (function () { var m = c.qs.filter(made); return ct3(m.filter(passed).length, m.length, needOf(c.cp), m.length >= needOf(c.cp)); })() + '</button>'; }).join('')
      + '</details>';
  }).join('') : '<p class="wx-empty">No question matches.</p>';
  tr.querySelectorAll('details').forEach(function (d) { d.addEventListener('toggle', function () { S.open[d.dataset.lo] = d.open; store.set('open', S.open); }); });
  tr.querySelectorAll('.wx-cp').forEach(function (b) { b.onclick = function () { var q = list.find(function (x) { return cpOf(x) === b.dataset.cp; }); if (q) pick(q.id); }; });
  show(list);
}

function pick(id) {
  var q = Q.find(function (x) { return x.id === id; }); if (!q) return;
  S.id = id; S.cp = cpOf(q);
  told(q);
  if (otherRelease(q)) { try { location.reload(); return; } catch (e) { /* play it on what is loaded */ } }
  refresh();
}
/* A question plays on the widget release its version is pinned to, else on the live one (docs/widget-releases.md; site/wx-release.js
   loads the page's scripts from it). When the release this page loaded is not that one, the page loads again, the question in its
   address (told), and the loader reads its pin. A page playing the site's own files (no release read) never reloads. */
function otherRelease(q) {
  var R = window.WXR && window.WXR.release;
  if (!R || R.source !== 'release' || q.card_only) return false;
  return q.release ? R.release_id !== q.release : !!R.pinned;
}
/* the open question goes to the page that mounted the room (its own address), else to this page's address as #q=… */
function told(q) {
  if (OPTS.onQuestion) { try { OPTS.onQuestion(q.id, q); } catch (e) { /* the page's own business */ } return; }
  try { history.replaceState(null, '', '#q=' + encodeURIComponent(q.id)); } catch (e) { /* ignore */ }
}
/* a question by its id, or by its name as a reviewer says it ("G4 Q186", "Q186", "186") */
function findQ(key) {
  if (key == null || key === '') return null;
  var k = String(key), byId = Q.find(function (x) { return x.id === k; }); if (byId) return byId;
  var K = k.trim().toUpperCase(), byName = Q.find(function (x) { var n = qno(x).toUpperCase(); return n === K || n.slice(-K.length - 1) === ' ' + K; });
  if (byName) return byName;
  var m = /^(?:G\d+\s*)?Q?\s*(\d+)$/i.exec(K); if (!m) return null;
  return Q.find(function (x) { var n = /\bQ(\d+)\b/.exec(qno(x)); return n && n[1] === m[1]; }) || null;
}
var visible = function () { return !!root && root.isConnected && root.offsetParent !== null; };

/* ---------------------------------------------------------------- one question
   Two views (Admin, 4 Dec 2026): FORMS, the player as the child meets the question, and THE QUESTION, a debugging page laid out by
   form, where the reviewer finds each part that did not play as it should, what it is now, what sets it, and its name to give
   Claude Code. The question view has no correction buttons: corrections are made by talking to Claude Code. */
var VIEWS = [['forms', 'Forms', 'Play the forms, each picture from the widget call'],
  ['question', 'The question', 'How each part of the question came together, form by form: what it is now, what sets it, and its name to give Claude Code']];
function show(list) {
  var main = document.getElementById('wx-main');
  var q = list.find(function (x) { return x.id === S.id; });
  document.querySelectorAll('#wx-tree .wx-cp').forEach(function (b) { b.setAttribute('aria-current', b.dataset.cp === S.cp ? 'true' : 'false'); });
  if (!q) { stopPlay(); main.innerHTML = '<p class="wx-empty">No question matches these filters.</p>'; return; }
  if (!VIEWS.some(function (v) { return v[0] === S.view; })) S.view = 'forms';   /* a view remembered from before (the storyboard) opens the forms */
  var co = !!q.card_only, view = co ? 'question' : S.view;   /* card only: The question tab alone, the view remembered kept for the rest */
  var cpq = list.filter(function (x) { return cpOf(x) === cpOf(q); }), i = cpq.indexOf(q);
  var pl = presetLabel(q);
  var stTag = passed(q) ? 'yes' : 'no';
  main.innerHTML =
    '<div class="wx-strip"><div class="wx-sq">' + cpq.map(function (x, k) { return '<button type="button" data-id="' + esc(x.id) + '" class="' + (passed(x) ? 'yes' : '') + '" title="' + esc(x.name + ' · ' + x.state) + '"' + (x === q ? ' aria-current="true"' : '') + '>' + (k + 1) + '</button>'; }).join('') + '</div>'
    + '<button class="wx-arw" type="button" id="wx-prev" aria-label="Previous question"' + (i <= 0 ? ' disabled' : '') + '>&#8249;</button><button class="wx-arw" type="button" id="wx-next" aria-label="Next question"' + (i >= cpq.length - 1 ? ' disabled' : '') + '>&#8250;</button>'
    + '<div class="wx-qh"><b title="' + esc(q.name) + '">' + esc(q.name) + '</b><span class="wx-tag ' + stTag + '">' + esc(q.state) + '</span>'
    + (co ? '' : (q.state_at_conversion && q.state_at_conversion !== 'AI proposed' ? '<span class="wx-was" title="The live bank\'s state when this question was converted; it does not count here">' + esc(String(q.state_at_conversion).replace(/^SME /, '').toLowerCase()) + ' in the live bank</span>' : '')
    + '<span class="wx-tag wx-wtag' + (pl ? '' : ' no') + '" title="' + esc(q.widget + ' · ' + (pl || 'no preset yet')) + '">' + esc(q.widget) + ' · ' + esc(pl || 'no preset yet') + '</span>')
    + '<span class="wx-of">' + (i + 1) + ' of ' + cpq.length + '</span>'
    + (co ? '' : '<button type="button" class="wx-tool wx-corb" id="wx-corb" title="Write a correction on this question, and read the ones already sent">Corrections' + (notesOf(q).length ? ' · ' + notesOf(q).length : '') + '</button>')
    + '<span class="wx-views" role="group" aria-label="View">' + VIEWS.filter(function (v) { return !co || v[0] === 'question'; }).map(function (v) { return '<button type="button" class="wx-tool" data-view="' + v[0] + '" aria-pressed="' + (view === v[0]) + '" title="' + esc(v[2]) + '">' + esc(v[1]) + '</button>'; }).join('') + '</span></div></div>'
    + (view === 'question' ? '<div class="wx-qv" id="wx-qv">' + qView(q) + '</div>' : stage(q, cpq, i))
    + (co ? '' : '<section class="wx-cor" id="wx-cor" aria-label="Corrections"></section>');
  if (!co) corPanel(q);
  if (!co) document.getElementById('wx-corb').onclick = function () { var c = document.getElementById('wx-cor'); if (!c) return; c.scrollIntoView({ behavior: 'smooth', block: 'start' }); var t = document.getElementById('wx-cor-text'); if (t && !t.disabled) setTimeout(function () { t.focus({ preventScroll: true }); }, 350); };
  main.querySelectorAll('.wx-sq button').forEach(function (b) { b.onclick = function () { pick(b.dataset.id); }; });
  document.getElementById('wx-prev').onclick = function () { if (cpq[i - 1]) pick(cpq[i - 1].id); };
  document.getElementById('wx-next').onclick = function () { if (cpq[i + 1]) pick(cpq[i + 1].id); };
  main.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { if (S.view === b.dataset.view) return; S.view = b.dataset.view; store.set('view', S.view); stopPlay(); show(list); }; });
  if (view === 'question') {
    stopPlay();
    /* the kit's digest and the chapter's acts arrive once; the view is drawn again when they do */
    var redraw = function () { var box = document.getElementById('wx-qv'); if (box && (co || S.view === 'question') && S.id === q.id) box.innerHTML = qView(q); };
    if (!QV.ready) qvLoad().then(redraw);
    if (!cardOf(q)) cardLoad(q).then(redraw);   /* Part 1 and the book's figure: drawn again when the card arrives */
    var qvb = document.getElementById('wx-qv');
    if (qvb) qvb.onclick = function (e) { var t = e.target.closest && e.target.closest('[data-qv-fold]'); if (!t) return; var o = t.dataset.qvFold === '1'; qvb.querySelectorAll('details').forEach(function (x) { x.open = o; }); };
  } else wireStage(q, cpq, i);
}

/* ---------------------------------------------------------------- the question view
   Everything is worked out from what the room already reads (the question's words and call, Q), the widget's manifest, the kit
   (wx/kit-q.json: the answer types' numbers by input, from kit/answer-types.json describe.inputs; the layouts' names and when each is
   picked, from kit/design-language.json; See it done's choose list, from see-layouts.json, built with the site) and the chapter's
   methods and acts (GET /api/v2/methods). A framework and its phases are shown only where the question's act carries one; none is
   ever made up. Owners: This question (set in this question), The act (set by the act: a method change), Kit rule (picked by a kit
   rule), The widget (a value only today's widget takes: a widget need for Design). */
var QV = { ready: false, kit: null, see: null, acts: {}, methods: {}, reviews: [], p: null, ccx: {}, ccv: {} };
var CC_WIDGETS = ['CBFDW08', 'CBFDW09', 'CBFDW10', 'CBFDW11', 'CBFDW12', 'CBFDW13', 'CBFDW14'];
/* a move as the room reads it ({do, on}): a CC call writes {verb: 'verb:cut', on} */
function mvNorm(a) { return a && !a.do && a.verb ? Object.assign({}, a, { do: String(a.verb).replace(/^verb:/, '') }) : a; }
function qvLoad() {
  if (QV.p) return QV.p;
  var kit = fetch('wx/kit-q.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (k) { QV.kit = k || { at: {}, atn: {}, dl: {} }; QV.see = (k && k.see) || null; });
  var see = Promise.resolve(window.__SEE_LAYOUTS).then(function (s) { if (s && s.choose) QV.seeLive = s; }, function () {});
  var acts = !CHAPTER || SOURCE !== 'database' ? Promise.resolve() : fetch('/api/v2/methods?ch=' + encodeURIComponent(CHAPTER), { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      ((j && j.rows) || []).forEach(function (r) { if (r.kind === 'act') QV.acts[r.id] = r; else if (r.kind === 'method') QV.methods[r.id] = r; });
      QV.reviews = (j && j.reviews) || [];
    }).catch(function () { /* no acts: the view names the act by its ID */ });
  /* a question on a CC widget (CBFDW08/09/10: a Content Canvas call) names its settings by key (call.params) and its moves by verb: each
     widget's derives file says which section each setting is in (exposes: maths, look, words; start is how the picture opens (WIDGET.20), shown as "How it opens", never a
     setting, FRAME.12), and its manifest names each verb */
  var ccw = Promise.all(CC_WIDGETS.map(function (w) {
    var J = function (u) { return fetch(u, { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    return Promise.all([J('widget-studio/widget/cc/' + w + '.derives.json'), J('widget-studio/widget/cc/' + w + '.json')]).then(function (g) {
      var x = QV.ccx[w] = {}, v = QV.ccv[w] = {};
      ((g[0] || {}).exposes || []).forEach(function (e) { if (e && e.key) x[e.key] = e; });
      ((g[1] || {}).verbs || []).forEach(function (e) { if (e && e.verb) v[String(e.verb).replace(/^verb:/, '')] = e.name || e.verb; });
    });
  }));
  QV.p = Promise.all([kit, see, acts, ccw]).then(function () { QV.ready = true; });
  return QV.p;
}
var ONPIC = ['tap_model', 'tap_picture', 'tap', 'act', 'shade', 'slide_model', 'number_line', 'place_value'];
var HOW = { choose: 'Pick one (MCQ)', choose_many: 'Pick all that apply (MCQ)', multi: 'Pick all that apply (MCQ)', numpad: 'Type a number', number: 'Type a number',
  fraction_pad: 'Fill the fraction boxes', fraction: 'Fill the fraction boxes', keypad: 'Type on the keypad', tiles: 'Build from tiles', order: 'Put in order',
  sort: 'Sort into groups', match: 'Match pairs', reason: 'Answer and reason', truefalse: 'True or false', yesno: 'Yes or no' };
function modeOf(raw) {
  if (ONPIC.indexOf(raw) >= 0) return { how: 'Interact on the picture', where: 'pic', kind: raw === 'act' ? 'the move on the picture is the answer' : 'taps and moves on the picture' };
  if (!raw) return { how: 'Nothing to answer', where: 'none', kind: 'the child watches this step' };
  return { how: HOW[raw] || raw, where: 'step', kind: 'in the step panel, beside the picture' };
}
/* the answer type: the call's own number where it names one, else the kit's entry for the input */
function atOf(raw, num) {
  var K = QV.kit || {}, n = num && /^AT-/.test(num) ? num : ((K.at || {})[raw] || [])[0] || '';
  var name = n ? (K.atn || {})[n] || ((K.at || {})[raw] || [])[1] || '' : raw === 'act' ? 'A move on the picture' : '';
  return { n: n, name: name || raw || 'no answer' };
}
var atChip = function (a) { return '<span class="atc">' + (a.n ? '<b>' + esc(a.n) + '</b> ' : '') + esc(a.name) + '</span>'; };
/* one answer, as the data has it: options (text, right, slip, reply), else accept and its slips */
function answerOf(p) {
  p = p || {};
  var o = { raw: p.type || '', ask: p.ask || p.cue || p.label || '', miss: p.miss || '', options: [], right: [], wrong: [], count: false, unit: p.unit || '', num: p.answer_type || '' };
  if (Array.isArray(p.options) && p.options.length) {
    p.options.forEach(function (x) { var t = Array.isArray(x) ? x[0] : (x && (x.text || x.label)) || x; o.options.push(String(t)); if (Array.isArray(x) ? x[1] : x && x.right) o.right.push(String(t)); else o.wrong.push([String(t), Array.isArray(x) ? (x[3] || '') : (x && x.reply) || '']); });
  } else {
    var acc = p.accept;
    o.count = acc != null && acc !== '' && !Array.isArray(acc);
    o.right = (Array.isArray(acc) ? acc : acc != null && acc !== '' ? [acc] : []).map(String);
    Object.keys(p.slips || {}).forEach(function (k) { o.wrong.push([k, p.slips[k]]); });
  }
  return o;
}
var isTap = function (raw) { return /^tap/.test(raw || ''); };
/* a tap answer as the data says it: a count ("taps 5 parts"), else the parts by number, counting from 1 */
function rightTxt(a) {
  if (!a.right.length) return '<span class="qv-muted">no right answer in the data</span>';
  if (a.raw === 'act') return '<span class="qv-right">the move ends at ' + a.right.map(esc).join(' or ') + '</span>';
  if (isTap(a.raw)) return a.count ? '<span class="qv-right">taps ' + esc(a.right[0]) + ' part' + (String(a.right[0]) === '1' ? '' : 's') + '</span>'
    : '<span class="qv-right">taps part' + (a.right.length > 1 ? 's ' : ' ') + a.right.map(function (k) { return esc(isNaN(+k) ? k : String(+k + 1)); }).join(', ') + '</span> <span class="qv-muted">(counting from 1)</span>';
  return '<span class="qv-right">' + a.right.map(fr).join(' or ') + (a.unit ? ' ' + esc(a.unit) : '') + '</span>';
}
function replies(a) {
  var h = a.options.length ? '<p><b>Choices:</b> ' + a.options.map(function (o) { return a.right.indexOf(o) >= 0 ? '<span class="qv-right">' + fr(o) + '</span>' : fr(o); }).join(' · ') + '</p>' : '';
  if (a.wrong.length) h += '<table class="qv-wrong"><thead><tr><td>If the child answers</td><td>the child is told</td></tr></thead><tbody>' + a.wrong.map(function (w) { return '<tr><td>' + fr(w[0]) + '</td><td>' + fr(w[1]) + '</td></tr>'; }).join('') + '</tbody></table>';
  if (a.miss) h += '<p><b>Any other wrong answer:</b> ' + fr(a.miss) + '</p>';
  return h || '<span class="qv-muted">no replies in the data</span>';
}
/* the layout sketches (boxes): the kit's layouts (design-language.json DL-layout-*) and See it done's A–E */
/* each box of a sketch on a 160 × 80 grid, as plain boxes (Books draws no SVG of its own: tools/cc_clean_check.py) */
var pc = function (v, of) { return Math.round(1000 * v / of) / 10 + '%'; };
function sk(x, y, w, h, c, t) { return '<i class="' + c + '" style="left:' + pc(x, 160) + ';top:' + pc(y, 80) + ';width:' + pc(w, 160) + ';height:' + pc(h, 80) + '">' + (t || '') + '</i>'; }
function wire(id) {
  var q = sk(4, 4, 152, 12, 'wq', 'question');
  var W = { 'DL-layout-own-nopic': q + sk(4, 20, 152, 56, 'wa', 'answer'),
    'DL-layout-own-stage': q + sk(4, 20, 152, 56, 'wp', 'answer on the picture'),
    'DL-layout-own-fill': q + sk(10, 24, 66, 22, 'wa', 'option') + sk(84, 24, 66, 22, 'wa', 'option') + sk(10, 50, 66, 22, 'wa', 'option') + sk(84, 50, 66, 22, 'wa', 'option'),
    'DL-layout-own-beside': q + sk(4, 20, 50, 56, 'wp', 'picture') + sk(58, 20, 98, 56, 'wa', 'answer'),
    'DL-layout-own-parts-nopic': q + sk(4, 20, 152, 17, 'wa', 'Part A') + sk(4, 40, 152, 17, 'wa2', 'Part B') + sk(4, 60, 152, 16, 'wa2', '…'),
    'DL-layout-own-parts': q + sk(4, 20, 50, 56, 'wp', 'picture') + sk(58, 20, 98, 17, 'wa', 'Part A') + sk(58, 40, 98, 17, 'wa2', 'Part B') + sk(58, 60, 98, 16, 'wa2', '…'),
    'DL-layout-steps-panels': sk(4, 4, 34, 72, 'wn', 'steps') + sk(42, 4, 56, 72, 'wp', 'picture') + sk(102, 4, 54, 72, 'wa', 'the step'),
    'DL-layout-steps-nopic': sk(4, 4, 40, 72, 'wn', 'steps') + sk(48, 4, 108, 72, 'wa', 'the step'),
    'DL-layout-see-panels': sk(4, 4, 34, 60, 'wn', 'steps') + sk(42, 4, 56, 60, 'wp', 'picture') + sk(102, 4, 54, 60, 'wa', 'told') + sk(4, 67, 152, 9, 'wq', 'play bar'),
    A: sk(4, 4, 152, 12, 'wq', 'card') + sk(4, 20, 152, 56, 'wp', 'the answer made on the picture'),
    B: sk(4, 4, 152, 12, 'wq', 'card') + sk(4, 20, 96, 56, 'wp', 'picture') + sk(104, 20, 52, 56, 'wa', 'short answer'),
    C: sk(4, 4, 152, 12, 'wq', 'card') + sk(4, 20, 152, 34, 'wp', 'picture') + sk(4, 58, 152, 18, 'wa', 'one sentence'),
    D: sk(4, 4, 152, 12, 'wq', 'card') + sk(4, 20, 72, 56, 'wp', 'picture') + sk(80, 20, 76, 17, 'wa', 'part A') + sk(80, 40, 76, 17, 'wa2', 'part B') + sk(80, 60, 76, 16, 'wa2', '…'),
    E: sk(4, 4, 152, 12, 'wq', 'card') + sk(4, 20, 48, 56, 'wp', 'A') + sk(56, 20, 48, 56, 'wp', 'B') + sk(108, 20, 48, 56, 'wp', 'C') };
  return '<span class="qv-wire" role="img" aria-label="layout sketch">' + (W[id] || '') + '</span>';
}
function stepWire(m, pic) {
  var body = pic ? sk(4, 4, 30, 72, 'wn', 'steps') + sk(38, 4, 60, 72, m.where === 'pic' ? 'wa' : 'wp', m.where === 'pic' ? 'answer here' : 'picture') + sk(102, 4, 54, 72, m.where === 'step' ? 'wa' : 'wq', m.where === 'step' ? 'answer here' : 'the ask')
    : sk(4, 4, 40, 72, 'wn', 'steps') + sk(48, 4, 108, 72, m.where === 'none' ? 'wq' : 'wa', m.where === 'none' ? 'the step' : 'answer here');
  return '<span class="qv-wire sm" role="img" aria-label="where the child answers">' + body + '</span>';
}
/* the layouts, picked by the kit's rules: On your own by DL-layout-own-* (OYO.1–4), Step by step panels or none, See it done by the choose list */
var dlName = function (id) { var d = ((QV.kit || {}).dl || {})[id]; return d ? d.name : id; };
var dlWhy = function (id) { var d = ((QV.kit || {}).dl || {})[id]; return d ? d.picked_when : ''; };
function ownLayout(it, parts, call) {
  /* a CC widget question's picture is its own_picture, the one field the player reads (A2, Hithesh 9 Dec 2026; WXCCPic.ownPicture): never
     its call's, which is Step by step's */
  var cc = window.WXCCPic && WXCCPic.is && WXCCPic.is(call), op = cc && WXCCPic.ownPicture ? WXCCPic.ownPicture(it) : null;
  var pic = op ? !!(op.needs === true && op.params) : !!it.figure || !!(call && call.inputs && Object.keys(call.inputs).length);
  if (parts.length >= 2) return pic ? 'DL-layout-own-parts' : 'DL-layout-own-parts-nopic';
  if (parts[0] && ONPIC.indexOf(parts[0].raw) >= 0) return 'DL-layout-own-stage';
  if (pic) return 'DL-layout-own-beside';
  if (it.own_layout === 'fill') return 'DL-layout-own-fill';
  return 'DL-layout-own-nopic';
}
function seeLayout(it, parts) {
  var cards = ((it.see || {}).cards) || [];
  if (!cards.length) return ['DL-layout-see-panels', dlName('DL-layout-see-panels'), 'no See it done cards: told in the panels'];
  var SL = QV.seeLive || QV.see || {}, raws = parts.map(function (p) { return p.raw; }), opts = [].concat.apply([], parts.map(function (p) { return p.options; }));
  var name = function (l) { return ((SL.layouts || {})[l] || {}).name || l; };
  var C = SL.choose || [];
  for (var k = 0; k < C.length; k++) {
    var c = C[k], hit = false;
    if (c.picture_groups || c.picture_options || c.tiles_numbers) hit = false;   /* read from the picture: not in the question's words */
    else if (c.all_parts_in) hit = raws.length > 0 && raws.every(function (r) { return c.all_parts_in.indexOf(r) >= 0; });
    else if (c.parts_min) hit = raws.length >= c.parts_min;
    else if (c.any_part_in) hit = raws.some(function (r) { return c.any_part_in.indexOf(r) >= 0; });
    else if (c.options_max_chars) hit = opts.length > 0 && opts.every(function (o) { return String(o).length <= c.options_max_chars; });
    else if (c.otherwise) hit = true;
    if (hit) return [c.layout, name(c.layout), c.when];
  }
  return ['C', name('C'), 'otherwise: one sentence picked or built'];
}
var OWNER = { q: ['This question', 'Set in this question: a fix changes this question only.'], act: ['The act', 'Set by the act: a fix changes every question on the act, a method change.'],
  kit: ['Kit rule', 'Picked by a kit rule: a fix changes every question the rule picks.'], w: ['The widget', 'Only today\'s widget takes it: a widget need for Design.'] };
var owner = function (k, extra) { return '<span class="qv-own o-' + k + '" title="' + esc(OWNER[k][1]) + '">' + esc(OWNER[k][0]) + (extra ? ' · ' + esc(extra) : '') + '</span>'; };
/* one part: its name, what it is now, its owner, and its name to say to Claude Code */
function prt(ref, name, now, k, tag, extra, more) {
  return '<div class="qv-pt"><span class="qv-pn">' + esc(name) + '</span><span class="qv-pv">' + now + '</span><span class="qv-pb">' + owner(k, extra) + '</span>'
    + '<span class="qv-ref" title="Say this to Claude Code">' + esc(ref + ' · ' + tag) + '</span>' + (more ? '<div class="qv-pm">' + more + '</div>' : '') + '</div>';
}
var formHead = function (n, name, note) { return '<summary class="qv-fh">' + (n ? '<span class="qv-fn">' + n + '</span>' : '') + '<b>' + esc(name) + '</b>' + (note ? '<small>' + note + '</small>' : '') + '</summary>'; };
var layNow = function (l) { return '<span class="qv-lay">' + wire(l[0]) + '<span>' + esc(l[1]) + (l[2] ? '<small>picked because: ' + esc(l[2]) + '</small>' : '') + '</span></span>'; };
/* the picture's values, by the widget's three settings sections; anything else the question sends is a move, or a widget need */
var SECTIONS = { maths: 'Maths', visual: 'Look', labels: 'Words on the picture' };
var CC_SECTIONS = { maths: 'Maths', look: 'Look', words: 'Words on the picture', start: 'How it opens' };   // start: how the picture opens (WIDGET.20), never a fault
function valuesOf(q) {
  var c = q.call || {};
  if (c.params && CC_WIDGETS.indexOf(c.widget) >= 0) {   /* a CC call: each setting's section from the widget's derives file (WIDGET.20) */
    var X = QV.ccx[c.widget] || {};
    return Object.keys(c.params).map(function (k) { var e = X[k], sec = e ? CC_SECTIONS[e.group] || null : null;
      return { sec: sec, group: e ? e.group : '', key: k, f: e ? { label: e.label } : null, v: c.params[k], need: !sec }; });
  }
  var M = man(q.widget), I = c.inputs || {}, out = [];
  Object.keys(I).forEach(function (g) {
    Object.keys(I[g] || {}).forEach(function (k) {
      var f = M && M.inputs && M.inputs[g] && M.inputs[g].fields ? M.inputs[g].fields[k] : null;
      out.push({ sec: SECTIONS[g] || null, group: g, key: k, f: f, v: I[g][k], need: !SECTIONS[g] || !f });
    });
  });
  return out;
}
function valsHtml(V) {
  var order = ['Maths', 'Look', 'Words on the picture', 'How it opens'], h = '';
  order.forEach(function (s) {
    var L = V.filter(function (v) { return v.sec === s; }); if (!L.length) return;
    h += '<div class="qv-sv"><span class="qv-svc">' + esc(s) + '</span>' + L.map(valChip).join('') + '</div>';
  });
  var rest = V.filter(function (v) { return !v.sec; });
  if (rest.length) h += '<div class="qv-sv"><span class="qv-svc">Not a setting: only today\'s widget takes these</span>' + rest.map(valChip).join('') + '</div>';
  return h || '<span class="qv-muted">the question sets no values</span>';
}
function valChip(v) {
  var t = fmtVal(v.v, v.f); if (t.length > 80) t = t.slice(0, 79) + '…';
  return '<span class="qv-svp' + (v.need ? ' gap' : '') + '" title="' + esc((v.f && v.f.label ? v.f.label : v.group + '.' + v.key) + (v.need ? ': not a setting of the widget, only today\'s widget takes it' : '')) + '">' + esc(v.key) + ': <code>' + esc(t) + '</code></span>';
}
function movesOf(q, list) { var M = man(q.widget); return (list || []).map(function (a) { return moveLabel(M, a, q.call || {}).text; }); }
function movesHtml(before, after) {
  var h = (before.length ? '<div class="qv-mb">before the answer: ' + before.map(esc).join(' → ') + '</div>' : '') + (after.length ? '<div class="qv-ma">after the answer: ' + after.map(esc).join(' → ') + '</div>' : '');
  return h || '<span class="qv-muted">nothing moves</span>';
}
/* the act the question was made on, and its framework where the act carries one (never made up) */
function actOf(q) {
  var a = ((q.item || {}).act || [])[0] || {}, id = a.method && a.id ? a.method + '-' + a.id : null;
  var A = id ? QV.acts[id] : null, Mt = a.method ? QV.methods[a.method] : null;
  /* a retired act names where its questions go (body.questions_go_to: one act, or each question's act where it was split, FRAME.8):
     the framework shown is the one the question moves to, named as such, until the question is made again on that act */
  var go = A && A.state === 'retired' && A.body ? A.body.questions_go_to : null, to = go && typeof go === 'object' ? go[q.id] : go, T = null;
  if (to && a.method) { var mm = /^(M\d+)\s+(A\d+)$/.exec(String(to)), tid = mm ? a.method.replace(/M\d+$/, mm[1]) + '-' + mm[2] : a.method + '-' + to; if (QV.acts[tid]) T = { id: tid, act: tid.split('-').pop(), A: QV.acts[tid] }; }
  var fw = (T ? T.A : A) && (T ? T.A : A).body && (T ? T.A : A).body.framework, F = null;
  if (fw && typeof fw === 'object' && fw.id) F = { id: fw.id, name: fw.name || '', line: fw.line || '', phases: Array.isArray(fw.phases) ? fw.phases : [], steps: Array.isArray(fw.step_phases) ? fw.step_phases : [] };
  else if (typeof fw === 'string' && /^FW-\d+$/.test(fw)) F = { id: fw, name: '', line: '', phases: [], steps: [] };
  var label = (Mt && Mt.name ? Mt.name : a.method || 'no method in the data') + ' · ' + (a.id ? a.id + (A && A.name ? ' ' + A.name : '') : 'no act in the data');
  /* on the Methods page an act is its place among its method's live acts (methods-v2.js: &act=n); a retired act opens the method's acts */
  var live = Object.keys(QV.acts).filter(function (k) { return a.method && k.indexOf(a.method + '-') === 0 && QV.acts[k].state !== 'retired'; }).sort(), at = live.indexOf(id);
  var href = a.method && CHAPTER ? 'methods.html#ch=' + encodeURIComponent(CHAPTER) + '&m=' + encodeURIComponent(a.method) + (at >= 0 ? '&act=' + (at + 1) : '&tab=acts') : null;
  var ok = A ? QV.reviews.some(function (r) { return r.about === 'act' && r.ref === id && r.verdict === 'approved' && Number(r.version) === Number(A.version); }) : false;
  var b = (A && A.body) || {};
  return { label: label, short: a.id ? String(a.method || '').replace(/^CB[A-Z0-9]*?(M\d+)$/, '$1') + ' ' + a.id : 'the act', fw: F, id: id, act: a.id || '', method: Mt && Mt.name ? Mt.name : a.method || '',
    name: A && A.name ? A.name : '', retired: !!(A && A.state === 'retired'), known: !!A, approved: ok, href: href,
    msteps: Array.isArray(b.steps) ? b.steps : [], skipped: Array.isArray(b.skipped) ? b.skipped : [],
    moves_to: T ? { act: T.act, name: T.A.name || '', approved: QV.reviews.some(function (r) { return r.about === 'act' && r.ref === T.id && r.verdict === 'approved' && Number(r.version) === Number(T.A.version); }) } : null };
}
var phaseOf = function (F, i) { if (!F) return null; var p = F.steps[i]; if (p == null) return null; if (typeof p === 'string') { var hit = F.phases.find(function (x) { return (x.id || x[0]) === p; }); return hit ? [hit.kind || hit[0], hit.name || hit[1] || p] : ['mid', p]; } return [p.kind || 'mid', p.name || '']; };
var phCls = function (k) { return k === 'set' ? 'sl-set' : k === 'end' ? 'sl-end' : 'sl-mid'; };
function srcLine(q) {
  var it = q.item || {}, rest = String(q.name || '').split(' · ').slice(1).join(' · ');
  var src = it.source_book || (q.book && q.book.page && q.book.kind !== 'created' ? 'Textbook p.' + q.book.page : '') || rest;
  return src || (it.source ? it.source : 'no source in the data');
}
/* the question box of The question view: the book's words and its own figure (bk_figure, through /api/fig), as the child's book prints them */
function bookBox(q, C, cap) {
  var bw = q.book && q.book.words ? String(q.book.words) : '', figs = (C && C.figures) || [];
  return '<div class="qv-tools"><button type="button" class="wx-tool" data-qv-fold="1">Open all</button><button type="button" class="wx-tool" data-qv-fold="0">Close all</button></div>'
    + '<figure class="qv-book cc-theme" data-theme="light"><blockquote>' + (bw ? esc(bw).replace(/\n/g, '<br>') : '<i>No book question: made new for this checkpoint.</i>') + '</blockquote>'
    + figs.map(function (f) { return '<img class="qv-bfig" src="' + esc(f.url) + '" alt="' + esc('The book\'s figure' + (f.description ? ': ' + f.description : '')) + '" loading="lazy">'
      + '<div class="qv-bfc">The book\'s figure' + (f.page != null ? ' · page ' + esc(f.page) : '') + '</div>'; }).join('')
    + '<figcaption>' + esc(cap) + '</figcaption></figure>';
}
/* a card-only stub (fromCardOnly): the question box, Part 1, and Part 2 as one line */
function qCardOnly(q) {
  var C = cardOf(q);
  return bookBox(q, C, srcLine(q) + ' · no question made yet') + part1Html(q, C)
    + '<div class="qv-part qv-p2"><div class="qv-pline"><span class="qv-pno">2</span><span class="qv-ptl">The call to the player</span>'
    + '<span class="qv-pch">' + chip('mute', 'not made yet') + '</span>'
    + '<span class="qv-muted">No question has been made from this stub yet, so there is no call to the player and nothing to play.</span></div></div>';
}
function qView(q) {
  if (q.card_only) return qCardOnly(q);
  var it = q.item || {}, call = q.call || {}, ref = qno(q), A = actOf(q);
  if (!q.item) return '<p class="wx-err">' + esc(ref) + ' carries no words (words.item), so it cannot be laid out.</p>';
  var C = cardOf(q);
  var h = bookBox(q, C, srcLine(q) + ' · made on ' + A.label);
  if (!QV.ready) h += '<p class="qv-muted">Reading the kit and the chapter\'s acts…</p>';
  /* 1 · On your own */
  var resp = it.respond, parts = (Array.isArray(resp) ? resp : resp ? [resp] : []).map(function (p) { var a = answerOf(p); if (!a.right.length && !a.options.length && it.accept != null) a.right = [].concat(it.accept).map(String); return a; });
  var OL = ownLayout(it, parts, call), ol = [OL, dlName(OL), dlWhy(OL)];
  var hows = parts.map(function (p) { return modeOf(p.raw).how; }).filter(function (x, k, L) { return L.indexOf(x) === k; });
  var V = valuesOf(q), gaps = V.filter(function (v) { return v.need; });
  var o = '<details class="qv-frm" open>' + formHead('', 'On your own', esc(ol[1]) + ' · answered by ' + esc(hows.join(' + ') || 'nothing') + (parts.length > 1 ? ' (' + parts.length + ' parts)' : '')) + '<div class="qv-fb">';
  o += prt(ref, 'Layout', layNow(ol), 'kit', 'On your own · layout');
  o += prt(ref, 'Question words', '<span class="qv-qtext">' + fr(it.stem || q.stem || '') + '</span>', 'q', 'On your own · question words');
  o += prt(ref, 'Picture', (it.figure && it.figure.description ? fr(it.figure.description) : esc(q.widget || 'no widget')) + '<details><summary>values set on ' + esc(q.widget || 'the widget') + '</summary>' + valsHtml(V) + '</details>', 'q', 'On your own · picture values', 'widget call',
    gaps.length ? '<span class="qv-gp">' + gaps.map(function (v) { return esc(v.key); }).join(', ') + ': only today\'s widget takes ' + (gaps.length > 1 ? 'these' : 'this') + '</span> ' + owner('w') + ' <span class="qv-ref">' + esc(ref + ' · Widget · ' + gaps.map(function (v) { return v.key; }).join(', ')) + '</span>' : '');
  parts.forEach(function (p, k) {
    var nm = parts.length > 1 ? 'Answer, part ' + String.fromCharCode(65 + k) : 'Answer', lo = nm.toLowerCase();
    o += prt(ref, nm + ' type', atChip(atOf(p.raw, p.num)) + (p.ask ? ' <span class="qv-muted">' + fr(p.ask) + '</span>' : ''), 'act', 'On your own · ' + lo + ' type', A.short);
    o += prt(ref, nm, rightTxt(p), 'q', 'On your own · ' + lo);
    o += prt(ref, 'Replies to wrong answers', '<details><summary>' + p.wrong.length + ' repl' + (p.wrong.length === 1 ? 'y' : 'ies') + (p.miss ? ' and one for any other' : '') + '</summary>' + replies(p) + '</details>', 'q', 'On your own · replies to wrong answers');
  });
  if (!parts.length) o += prt(ref, 'Answer', '<span class="qv-muted">no answer in the data</span>', 'q', 'On your own · answer');
  var after = [].concat.apply([], (call.own_reply || []).map(function (g) { return movesOf(q, Array.isArray(g) ? g : [g]); }));
  if (after.length) o += prt(ref, 'After the answer', movesHtml([], after), 'act', 'On your own · moves after the answer', A.short + ' preset');
  if (String(it.hint || '').trim()) o += prt(ref, 'Hint', fr(it.hint), 'q', 'Hint');
  o += '</div></details>';
  /* 2 · Step by step */
  var steps = it.steps || [], cs = call.steps || [], F = A.fw, SA = [];
  var stl = call.inputs || call.params || it.figure || it.steps_figure ? 'DL-layout-steps-panels' : 'DL-layout-steps-nopic', pic = stl === 'DL-layout-steps-panels';
  var st = '<details class="qv-frm">' + formHead('', 'Step by step', (F ? '<span class="qv-fw">' + esc(F.id + (F.name ? ' ' + F.name : '')) + '</span> · ' : '') + steps.length + ' step' + (steps.length === 1 ? '' : 's') + ' · ' + esc(dlName(stl)) + ' · set by ' + esc(A.label)) + '<div class="qv-fb">';
  if (F) st += prt(ref, 'Framework', '<span class="qv-fw">' + esc(F.id + (F.name ? ' ' + F.name : '')) + '</span>' + (F.line ? ' <span class="qv-muted">' + esc(F.line) + '</span>' : '')
    + (F.phases.length ? '<div class="qv-phs">' + F.phases.map(function (x) { var k = x.kind || x[0], n = x.name || x[1] || x.id; return '<span class="' + phCls(k) + '">' + esc(n) + '</span>'; }).join('<span class="qv-muted"> → </span>') + '</div>' : ''), 'act', 'Step by step · framework', A.short);
  st += prt(ref, 'Layout', layNow([stl, dlName(stl), dlWhy(stl)]), 'kit', 'Step by step · layout');
  if (!steps.length) st += '<p class="qv-muted">No steps in the data' + (isKnow(q) ? ': a knowledge question has no Step by step.' : '.') + '</p>';
  else st += '<p class="qv-muted qv-small">Each step, as the child meets it. Open a step for its parts.</p>';
  steps.forEach(function (s, k) {
    var n = k + 1, t = 'Step by step · step ' + n, c = cs.find(function (x) { return Number(x.n) === n; }) || {};
    var a = answerOf(Object.assign({}, s.input || {}, { answer_type: c.answer_type })), m = modeOf(a.raw), at = atOf(a.raw, a.num), ph = phaseOf(F, k);
    SA.push({ n: n, a: a, at: at, m: m });
    st += '<details class="qv-stp"><summary class="qv-sth"><span class="qv-sn">' + n + '</span>' + stepWire(m, pic)
      + '<span class="qv-sline">' + (ph ? '<span class="qv-slot ' + phCls(ph[0]) + '">' + esc(ph[1]) + '</span>' : '') + '<b>' + esc(s.nav || 'Step ' + n) + '</b><span class="qv-sask">' + fr(s.ask || c.ask || '') + '</span></span>'
      + '<span class="qv-shw"><span class="qv-how h-' + m.where + '">' + esc(m.how) + '</span><small>' + esc(m.kind) + '</small>' + (at.n ? '<small>' + esc(at.n + ' ' + at.name) + '</small>' : '') + '</span></summary>';
    var lit = s.highlight || [];
    st += prt(ref, 'Words', fr(s.ask || c.ask || '') + (lit.length ? '<br><span class="qv-muted">lights in the question: ' + lit.map(function (w) { return '<span class="qv-lit">' + esc(w) + '</span>'; }).join(' ') + '</span>' : ''), 'q', t + ' · words');
    st += prt(ref, 'How the child answers', esc(m.how) + ' <span class="qv-muted">(' + esc(m.kind) + ')</span> ' + (a.raw ? atChip(at) : ''), 'act', t + ' · answer type', A.short);
    if (a.raw) {
      st += prt(ref, 'Right answer', rightTxt(a) + (a.options.length ? '<br><span class="qv-muted">choices: ' + a.options.map(fr).join(' · ') + '</span>' : ''), 'q', t + ' · right answer');
      st += prt(ref, 'Replies', '<details><summary>' + a.wrong.length + ' repl' + (a.wrong.length === 1 ? 'y' : 'ies') + ' to wrong answers' + (a.miss ? ' and one for any other' : '') + '</summary>' + replies(a) + '</details>', 'q', t + ' · replies');
    }
    st += prt(ref, 'The picture', movesHtml(movesOf(q, c.opens), movesOf(q, c.play)) + (s.reason ? '<div class="qv-muted">then the child sees: ' + fr(s.reason) + '</div>' : ''), 'act', t + ' · picture moves', A.short + ' preset');
    st += '</details>';
  });
  st += '</div></details>';
  /* 3 · See it done */
  var cards = ((it.see || {}).cards) || [], sl = seeLayout(it, parts);
  var se = '<details class="qv-frm">' + formHead('', 'See it done', esc((sl[0].length === 1 ? sl[0] + ' ' : '') + sl[1]) + ' · ' + cards.length + ' card' + (cards.length === 1 ? '' : 's')) + '<div class="qv-fb">';
  se += prt(ref, 'Layout', layNow(sl), 'kit', 'See it done · layout');
  se += prt(ref, 'Cards', cards.length ? '<ol class="qv-cards">' + cards.map(function (c) { return '<li>' + (c.fact ? '<b>' + fr(c.fact.n) + '</b> ' + fr(c.fact.words || '') + ': ' : '') + fr(c.say || '') + '</li>'; }).join('') + '</ol>' : '<span class="qv-muted">no cards: told step by step in the panels</span>', 'q', 'See it done · cards');
  se += '</div></details>';
  return h + part1Html(q, C) + part2Html(q, C, { A: A, parts: parts, ol: ol, V: V, steps: SA, cards: cards, forms: o + st + se });
}

/* ---------------------------------------------------------------- how this question was made
   Admin, 4 Dec 2026: "Once a question comes in, how does it pull from the answer types? How does it pull from the widgets? How does
   it pull from the methods and acts? How does it actually create its own set of asks from a question?" One strip of five boxes, read
   left to right, each from this question's live data (the book's question; the method and act; the widget and what the question
   sends it; the answer types and layouts; what the question adds itself), then one line per form saying how they combine. A piece not
   yet approved shows "AI proposed": an act with no approval of its current version, an answer type the AI Agent drafted or changed
   that Design has not passed, a Content Canvas move marked ai_proposed. Same owner colours as the rows below. */
var uniq = function (L) { return L.filter(function (x, k) { return L.indexOf(x) === k; }); };
var aiTag = '<span class="qv-ai" title="Not approved yet: proposed by the AI Agent">AI proposed</span>';
var atProposed = function (n) { var e = ((QV.kit || {}).ats || {})[n]; return !!e && e.by === 'AI Agent' && e.state !== 'designed'; };
var atLink = function (at) { return at.n ? '<a href="design-answers.html#' + encodeURIComponent(at.n) + '" target="_blank" rel="noopener"><b>' + esc(at.n) + '</b> ' + esc(at.name) + '</a>' + (atProposed(at.n) ? ' ' + aiTag : '') : esc(at.name); };
/* ---------------------------------------------------------------- Part 1 and Part 2 (Admin, 11 Dec 2026)
   The question tab in two parts. Part 1, Understanding the question: the stub's question card (bk_question_card, migration 0089;
   rulebook 2, BANK.25 to BANK.32), written before any method or act, read through GET /api/practice/card. Part 2, The call to the
   player: what this version sends the player (widget_given: the call and the player row), each part with what sets it and its name
   for Claude Code, and checked against Part 1 where both say the same thing. Every part folds (Building a page: framed, collapsible
   parts). Givens are numbered 1, 2 … as badges, never G1 (G is a grade). */
QV.cards = {};
var cardKey = function (q) { return q.stub || q.id; };
var cardOf = function (q) { return QV.cards[cardKey(q)] || null; };
function cardLoad(q) {
  var k = cardKey(q);
  if (!k || SOURCE !== 'database') return Promise.resolve(null);
  if (QV.cards[k]) return Promise.resolve(QV.cards[k]);
  return fetch('/api/practice/card?stub=' + encodeURIComponent(k), { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
    .then(function (j) { QV.cards[k] = j || { card: null, figures: [], card_ready: false }; return QV.cards[k]; });
}
/* a given's number as a badge: "G3" (frame v1) and "3" are given 3; "G4 Q64" is a question's name and is left alone */
var gBadge = function (n) { return '<span class="qv-gv">' + esc(n) + '</span>'; };
var cardTxt = function (t) { return fr(String(t == null ? '' : t)).replace(/\bG(\d{1,2})\b(?!\s*Q\d)/g, function (m, n) { return gBadge(n); }); };
var chip = function (k, t, title) { return '<span class="qv-chip c-' + k + '"' + (title ? ' title="' + esc(title) + '"' : '') + '>' + esc(t) + '</span>'; };
function sub(title, sum, ref, body, open) {
  return '<details class="qv-sub"' + (open ? ' open' : '') + '><summary><b>' + esc(title) + '</b>' + (sum ? '<span class="qv-ss">' + sum + '</span>' : '')
    + (ref ? '<span class="qv-sref">' + esc(ref) + '</span>' : '') + '</summary><div class="qv-sb">' + body + '</div></details>';
}
var tbl = function (head, rows) { return '<table class="qv-tb"><thead><tr>' + head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') + '</tr></thead><tbody>'
  + rows.map(function (r) { return '<tr>' + r.map(function (x) { return '<td>' + x + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>'; };
var cardMd = function (md) { return md ? '<pre class="qv-md">' + esc(md) + '</pre>' : '<span class="qv-muted">not written</span>'; };
var isOpen = function (t) { return /^\s*open\b/i.test(String(t || '')); };
function part1Html(q, C) {
  var head = function (chips, sum) { return '<summary><span class="qv-pno">1</span><span class="qv-ptl" title="What the question asks, what it gives, and what the child must find out">Understanding the question</span>'
    + '<span class="qv-pch">' + chips + '</span>' + (sum ? '<span class="qv-psum">' + sum + '</span>' : '') + '</summary>'; };
  if (!C) return '<details class="qv-part qv-p1" open>' + head('', '') + '<div class="qv-pbody"><p class="qv-muted">Reading the question card…</p></div></details>';
  if (!C.card) return '<details class="qv-part qv-p1" open>' + head(chip('mute', 'no card'), '') + '<div class="qv-pbody"><p class="qv-muted">No question card yet for this question.</p></div></details>';
  var c = C.card, b = c.body || {}, P = b.parts || {}, a = b.answer || {}, flags = b.flags || [], pic = b.picture || {};
  var chips = chip('ok', 'card v' + c.version + ' · frame ' + c.frame) + (flags.length ? chip('warn', flags.length + ' flag' + (flags.length === 1 ? '' : 's')) : chip('ok', 'no flags'));
  var sum = [b.given ? b.given.length + ' givens' : '', b.hidden ? 'hidden: ' + esc(b.hidden) : '', a.value ? 'answer ' + fr(a.value) : '', pic.on_your_own ? 'On your own: ' + esc(String(pic.on_your_own).split(/[ —(:]/)[0]) : ''].filter(Boolean).join(' · ');
  var h = '<div class="qv-ans"><div><span class="qv-lab">Asked</span>' + cardTxt(b.asked || '') + '</div><span class="qv-arr" aria-hidden="true">→</span>'
    + '<div><span class="qv-lab">Answer</span><b class="qv-big' + (isOpen(a.value) ? ' qv-open' : '') + '">' + cardTxt(a.value || 'OPEN') + '</b>'
    + (a.built_from ? ' <span class="qv-muted">' + cardTxt(a.built_from) + '</span>' : '') + (a.book ? ' <span class="qv-muted">· ' + cardTxt(a.book) + '</span>' : '') + '</div></div>';
  /* what it gives */
  var G = b.given || [];
  h += sub('What it gives', G.length + ' given' + (G.length === 1 ? '' : 's'), '1B · given', G.length
    ? tbl(['#', 'The piece', 'Where', 'What it tells the child'], G.map(function (g) { return [gBadge(g.n), cardTxt(g.piece), cardTxt(g.where || ''), '<b>' + cardTxt(g.tells || g.kind || '') + '</b>']; }))
    : cardMd(P['1B']), true);
  /* what the child must find out */
  var F = b.find_out || [];
  var fo = F.length ? tbl(['Not stated', 'How, from the givens'], F.map(function (x) { return [cardTxt(x.piece), cardTxt(x.how)]; })) : '';
  if (b.hidden) fo += '<p class="qv-hid"><b>Hidden:</b> ' + cardTxt(b.hidden) + '</p>';
  if ((b.notice || []).length || (b.leave_out || []).length) fo += '<p class="qv-tip">' + ((b.notice || []).length ? '<b>Notice:</b> ' + b.notice.map(cardTxt).join(' ') + ' ' : '') + ((b.leave_out || []).length ? '<b>Leave out:</b> ' + b.leave_out.map(cardTxt).join(' ') : '') + '</p>';
  h += sub('What the child must find out', b.hidden ? 'hidden: ' + esc(b.hidden) : '', '1B · find out', fo || cardMd(P['1B']), true);
  /* slips */
  var SL = b.slips || [];
  h += sub('Where children slip', SL.map(function (x) { return fr(x.wrong); }).join(' · '), '1B · slips', SL.length ? tbl(['Wrong answer', 'Why'], SL.map(function (x) { return ['<b>' + cardTxt(x.wrong) + '</b>', cardTxt(x.why)]; })) : cardMd(P['1B']));
  /* the picture */
  var D = pic.draws || [];
  var pb = '<dl class="qv-kv"><dt>In the question</dt><dd>' + cardTxt(pic.in_question || '–') + '</dd><dt>On your own</dt><dd>' + cardTxt(pic.on_your_own || '–') + '</dd>'
    + (pic.must_not_show ? '<dt>Must not show</dt><dd class="qv-warn">' + cardTxt(pic.must_not_show) + '</dd>' : '') + '</dl>'
    + (D.length ? tbl(['Step by step draws', 'Value', ''], D.map(function (d) { return [esc(d.setting), cardTxt(d.value) + (d.from ? ' <span class="qv-muted">· ' + cardTxt(d.from) + '</span>' : ''), d.set ? chip(d.set === 'given' ? 'ok' : 'warn', d.set) : '']; })) : '');
  var ng = D.filter(function (d) { return d.set === 'given'; }).length, nc = D.filter(function (d) { return d.set === 'chosen'; }).length;
  h += sub('The picture', esc(String(pic.in_question || '').split(/[(;]/)[0]) + (D.length ? ' · ' + ng + ' given, ' + nc + ' chosen' : ''), '1C', pic.in_question || D.length ? pb : cardMd(P['1C']));
  /* checks and flags, and the keys for the agent that picks the act */
  var K = b.keys || [];
  var cf = (b.checks || []).length ? '<ul class="qv-ul">' + b.checks.map(function (x) { return '<li>' + cardTxt(x) + '</li>'; }).join('') + '</ul>' : '';
  cf += flags.length ? '<div class="qv-lab">Flags</div><ul class="qv-ul qv-warn">' + flags.map(function (x) { return '<li>' + cardTxt(x) + '</li>'; }).join('') + '</ul>' : '<p class="qv-muted">No flags.</p>';
  if (K.length) cf += '<div class="qv-lab">Keys, for the agent that picks the act</div>' + tbl(['Key', 'Value', 'From'], K.map(function (k) { return [esc(k.key), cardTxt(k.value), cardTxt(k.from || '')]; }));
  h += sub('Checks and flags', (flags.length ? flags.length + ' flag' + (flags.length === 1 ? '' : 's') : 'no flags') + (K.length ? ' · ' + K.length + ' keys' : ''), '1D · 1E', cf);
  /* the database, linked not copied (BANK.26) */
  var L = b.links || [];
  if (L.length) h += '<p class="qv-src">From the database: ' + L.map(function (l) { return '<span><b>' + esc(l.what) + '</b> ' + cardTxt(String(l.text).length > 90 ? String(l.text).slice(0, 89) + '…' : l.text) + '</span>'; }).join(' · ') + '<span class="qv-sref">1A</span></p>';
  return '<details class="qv-part qv-p1" open>' + head(chips, sum) + '<div class="qv-pbody">' + h + '</div></details>';
}
/* the answer check (Part 2 against Part 1) compares only what both say as a plain number or fraction: "1/5", "one-fifth", "a quarter",
   "1/5 (one-fifth)" are all 1/5; an option letter, a sentence, a drawing or a list is compared by eye, never marked as differing */
var NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
var DENW = { half: 2, halves: 2, third: 3, thirds: 3, quarter: 4, quarters: 4, fourth: 4, fourths: 4, fifth: 5, fifths: 5, sixth: 6, sixths: 6,
  seventh: 7, sevenths: 7, eighth: 8, eighths: 8, ninth: 9, ninths: 9, tenth: 10, tenths: 10, twelfth: 12, twelfths: 12 };
function plainAns(t) {
  var x = String(t == null ? '' : t).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[.,;:!]+$/,'').trim();
  var m = x.match(/^(-?\d+)\s*\/\s*(\d+)$/) || x.match(/^(-?\d+)$/);
  if (m) return m[2] ? m[1] + '/' + m[2] : m[1];
  m = x.match(/^(?:an?\s+|one[\s-]+)?(half|quarter|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|twelfth)$/);
  if (m) return '1/' + DENW[m[1]];
  m = x.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[\s-]+(halves|thirds|quarters|fourths|fifths|sixths|sevenths|eighths|ninths|tenths|twelfths|half|third|quarter|fourth|fifth|sixth|seventh|eighth|ninth|tenth|twelfth)$/);
  if (m) return NUMW[m[1]] + '/' + DENW[m[2]];
  return null;
}
function checksAgainst(C, d) {
  var out = [], b = C && C.card ? C.card.body || {} : null;
  if (!b) return out;
  var ca = (b.answer || {}).value, own = d.parts[0];
  if (ca && own && own.right.length) {
    var cp = plainAns(String(ca).split(/\s+or\s+|\s+·\s+/)[0]), rp = own.right.map(plainAns);
    if (isOpen(ca)) out.push(['mute', 'answer: Part 1 is OPEN']);
    else if (cp == null || rp.some(function (x) { return x == null; })) out.push(['mute', 'answer: compare by eye']);
    else out.push(rp.indexOf(cp) >= 0 ? ['ok', 'answer ' + own.right[0] + ' as Part 1'] : ['warn', 'answer ' + own.right.join(' or ') + ', Part 1 says ' + cp]);
  }
  var need = /^\s*needed\b/i.test(String((b.picture || {}).on_your_own || '')), nopic = /nopic$/.test(d.ol[0]);
  if (need) out.push(nopic ? ['warn', 'On your own shows no picture; Part 1 says it is needed'] : ['ok', 'On your own shows the picture Part 1 needs']);
  return out;
}
function part2Html(q, C, d) {
  var A = d.A, call = q.call || {}, it = q.item || {}, wid = call.widget_id || q.widget || '', M = man(q.widget);
  var wname = ((QV.kit || {}).widgets || {})[wid] || (M && M.name) || '';
  var ck = checksAgainst(C, d), bad = ck.filter(function (x) { return x[0] === 'warn'; }).length;
  var chips = (q.revision != null ? chip('mute', 'version ' + q.revision + (q.made_by ? ' · ' + q.made_by : '')) : '')
    + (A.known && !A.approved && !A.retired ? chip('pur', 'act AI proposed') : '')
    + (!C || !C.card ? chip('mute', 'no card to check against') : bad ? chip('warn', bad + (bad === 1 ? ' differs' : ' differ') + ' from Part 1') : ck.length ? chip('ok', 'agrees with Part 1') : '');
  var own = d.parts[0];
  var sum = esc(A.label) + ' · ' + esc(wid) + ' · ' + d.steps.length + ' step' + (d.steps.length === 1 ? '' : 's') + ' · ' + d.cards.length + ' card' + (d.cards.length === 1 ? '' : 's');
  var h = '<div class="qv-ans"><div><span class="qv-lab">Method · act · way</span>' + (A.href ? '<a href="' + A.href + '" target="_blank" rel="noopener">' + esc(A.label) + '</a>' : esc(A.label))
    + (A.known && !A.approved && !A.retired ? ' ' + aiTag : '') + (it.way ? ' <span class="qv-mono">' + esc(it.way) + '</span>' : '') + '</div><span class="qv-arr" aria-hidden="true">→</span>'
    + '<div><span class="qv-lab">Widget</span>' + (wid ? '<a href="widget-studio/widget.html?id=' + encodeURIComponent(wid) + '" target="_blank" rel="noopener"><b>' + esc(wid) + '</b> ' + esc(wname) + '</a>' : '<span class="qv-muted">no widget</span>') + '</div>'
    + '<span class="qv-arr" aria-hidden="true">→</span><div><span class="qv-lab">Answer</span>' + (own ? '<b class="qv-big">' + rightTxt(own) + '</b>' : '<span class="qv-muted">none in the data</span>') + '</div></div>';
  if (ck.length) h += '<div class="qv-checks"><span class="qv-lab">Checked against Part 1</span>' + ck.map(function (x) { return chip(x[0], x[1]); }).join('') + '</div>';
  var need = d.V.filter(function (v) { return v.need; }).length;
  h += sub('How the picture loads', d.V.length + ' value' + (d.V.length === 1 ? '' : 's') + (need ? ' · ' + need + ' not a setting of the widget' : ''), qno(q) + ' · widget values', valsHtml(d.V), true);
  h += d.forms;
  var mw = it.mistakes_wired || {}, mk = Object.keys(mw);
  var oe = '<dl class="qv-kv">'
    + '<dt>Opening</dt><dd>' + (it.intro && it.intro.kind && it.intro.kind !== 'none' ? esc(it.intro.kind) + (it.intro.given_step && it.intro.given_step.asks ? ': ' + it.intro.given_step.asks.map(function (x) { return fr(x.ask) + (x.answer ? ' → ' + fr(x.answer) : ''); }).join('; ') : '') : '<span class="qv-muted">none</span>') + '</dd>'
    + '<dt>Ending</dt><dd>' + (it.outro ? esc(it.outro.ending || '') + (it.outro.answer_line ? ' · “' + fr(it.outro.answer_line) + '”' : '') : '<span class="qv-muted">none</span>') + '</dd>'
    + '<dt>Mistakes wired</dt><dd>' + (mk.length ? mk.map(function (k) { return esc(k) + ' <span class="qv-muted">(' + esc((mw[k] || {}).kg_state || '') + ')</span>'; }).join(', ') : '<span class="qv-muted">none</span>') + '</dd>'
    + (it.checkpoint || it.level ? '<dt>Checkpoint · level</dt><dd>' + esc([it.checkpoint, it.level].filter(Boolean).join(' · ')) + '</dd>' : '') + '</dl>';
  h += sub('Opening, ending and mistakes', (it.intro && it.intro.kind ? 'opens: ' + esc(it.intro.kind) : 'no opening') + ' · ' + mk.length + ' mistake' + (mk.length === 1 ? '' : 's') + ' wired', qno(q) + ' · intro · outro · mistakes', oe);
  return '<details class="qv-part qv-p2" open><summary><span class="qv-pno">2</span><span class="qv-ptl" title="What is sent to the player: method, act, widget and its values, and each form\'s asks, answer types and replies">The call to the player</span>'
    + '<span class="qv-pch">' + chips + '</span><span class="qv-psum">' + sum + '</span></summary><div class="qv-pbody">' + h + '</div></details>';
}

/* ---------------------------------------------------------------- corrections
   One box per question: the SME writes which form (Step by step step 2, See it done card 3, Hint, On your own), what is
   wrong and the change wanted, and sends it. Under it, every correction already sent on the question (who, when, which version,
   the words), newest first, so SMEs see each other's notes. Stored as wx_review rows (verdict 'back' with the note, as the table
   allows); the page never shows a verdict. The reviewer is the signed-in address the server reads from the Access token. */
var NOTE_MAX = 1000;
var drafts = {};   /* unsent words per question, so moving between questions or filtering does not lose them */
function notesOf(q) {
  return REV.filter(function (r) { return r.item_id === q.id && r.note && String(r.note).trim(); })
    .sort(function (a, b) { return (Number(b.review_id) || 0) - (Number(a.review_id) || 0) || String(b.at).localeCompare(String(a.at)); });
}
function when(at) {
  var d = new Date(at); if (isNaN(d)) return esc(at || '');
  try { return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return d.toISOString().slice(0, 16).replace('T', ' '); }
}
function who(addr) { var a = String(addr || ''); return a.split('@')[0] || a; }
function corList(q) {
  var L = notesOf(q);
  if (!L.length) return '<p class="wx-cor-none">No corrections on this question yet.</p>';
  return '<ol class="wx-cor-list">' + L.map(function (r) {
    var older = q.revision != null && Number(r.revision) !== Number(q.revision);
    return '<li><div class="wx-cor-m"><b title="' + esc(r.reviewer) + '">' + esc(who(r.reviewer)) + '</b><span>' + when(r.at) + '</span><span' + (older ? ' class="old" title="Sent on an earlier version of this question"' : '') + '>version ' + esc(r.revision) + (older ? ' (earlier)' : '') + '</span></div>'
      + '<p>' + esc(r.note) + '</p></li>';
  }).join('') + '</ol>';
}
function corPanel(q) {
  var box = document.getElementById('wx-cor'); if (!box) return;
  var can = SOURCE === 'database' && q.revision != null;
  var draft = drafts[q.id] != null ? drafts[q.id] : store.get('draft.' + q.id, '');
  var n = notesOf(q).length;
  box.innerHTML = (q.one_place ? '<div class="wx-apr" id="wx-apr"></div>' : '') + '<h3>Correction</h3>'
    + '<p class="wx-cor-help">Say which form (Step by step step 2, See it done card 3, Hint, On your own), what is wrong, and the change you want. Every SME sees it below.</p>'
    + '<textarea id="wx-cor-text" rows="3" maxlength="' + NOTE_MAX + '" placeholder="Step by step, step 2: …"' + (can ? '' : ' disabled') + ' aria-label="Correction on ' + esc(qno(q)) + '">' + esc(draft) + '</textarea>'
    + '<div class="wx-cor-row"><span class="wx-cor-left" id="wx-cor-left"></span><span class="wx-cor-msg" id="wx-cor-msg" role="status" aria-live="polite">' + (can ? '' : 'Corrections cannot be sent from the copy built with the site.') + '</span>'
    + '<button type="button" class="wx-cor-send" id="wx-cor-send" disabled>Send</button></div>'
    + '<h4>' + (n ? 'Sent on this question · ' + n : 'Sent on this question') + '</h4><div id="wx-cor-sent">' + corList(q) + '</div>';
  if (q.one_place) aprPanel(q, can);
  var t = document.getElementById('wx-cor-text'), b = document.getElementById('wx-cor-send'), left = document.getElementById('wx-cor-left'), msg = document.getElementById('wx-cor-msg');
  var sync = function () { var v = t.value.trim(); left.textContent = t.value.length + ' / ' + NOTE_MAX; b.disabled = !can || !v || t.value.length > NOTE_MAX; };
  sync();
  t.oninput = function () { drafts[q.id] = t.value; store.set('draft.' + q.id, t.value); msg.textContent = ''; msg.className = 'wx-cor-msg'; sync(); };
  t.onkeydown = function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && !b.disabled) { e.preventDefault(); b.click(); } };
  b.onclick = function () {
    var note = t.value.trim(); if (!note || !can) return;
    b.disabled = true; t.disabled = true; msg.className = 'wx-cor-msg'; msg.textContent = 'Sending…';
    fetch('/api/wx/correction', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chapter: CHAPTER, item_id: q.id, revision: q.revision, note: note }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok || !d.ok) throw new Error(d.error || ('the correction was not saved (' + r.status + ')')); return d; }); })
      .then(function (d) {
        REV.push({ review_id: Date.now(), item_id: q.id, revision: d.revision != null ? d.revision : q.revision, verdict: 'back', note: note, reviewer: d.reviewer, at: d.at || new Date().toISOString() });
        q.state = stateOf(q);   /* a correction after a pass ends it; the counters follow on the next refresh */
        var tg = document.querySelector('.wx-qh .wx-tag'); if (tg && S.id === q.id) { tg.textContent = q.state; tg.className = 'wx-tag ' + (passed(q) ? 'yes' : 'no'); }
        drafts[q.id] = ''; store.set('draft.' + q.id, '');
        if (S.id !== q.id) return;   /* moved on while it was sending: it is saved, and shows when the question is opened */
        corPanel(q);
        var m2 = document.getElementById('wx-cor-msg'); if (m2) { m2.className = 'wx-cor-msg ok'; m2.textContent = 'Sent. It is saved and every SME sees it below.'; }
        var cb = document.getElementById('wx-corb'); if (cb) cb.textContent = 'Corrections · ' + notesOf(q).length;
      })
      .catch(function (e) {
        if (S.id !== q.id) return;
        t.disabled = false; sync(); msg.className = 'wx-cor-msg bad'; msg.textContent = 'Not sent: ' + e.message + '. Your words are kept here.';
      });
  };
}

/* ---------------------------------------------------------------- approve (a chapter in one place)
   Admin's Approve does the whole replacement (Admin, 3 Dec 2026: "I need one place from where all replacements will happen"): the
   pass on this version, the stub switching to this question, and the old question's deletion, in one transaction on the server
   (POST /api/practice/approve, with the list it showed). Before it, the room says what will be deleted (GET /api/practice/replace),
   and Approve is pressed twice: once to show that list, once to confirm it. A question approved while its old question is still
   served shows Replace now, the same call. Only Admin sees the buttons; everyone sees an approval once it is made. */
function aprPanel(q, can) {
  var box = document.getElementById('wx-apr'); if (!box) return;
  var mine = function () { return S.id === q.id && document.getElementById('wx-apr') === box; };
  var p = REV.filter(function (r) { return r.item_id === q.id && r.verdict === 'pass' && Number(r.revision) === Number(q.revision); }).slice(-1)[0];
  var done = passed(q) ? '<p class="wx-apr-done">Approved' + (p ? ' by ' + esc(p.reviewer || 'Admin') + (p.at ? ', ' + when(p.at) : '') : '') + ' · version ' + esc(q.revision) + '. Children are served this question.</p>' : '';
  box.innerHTML = done;
  if (!can) return;
  fetch('/api/practice/replace?ch=' + encodeURIComponent(CHAPTER) + '&q=' + encodeURIComponent(q.id), { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { if (!r.ok) throw new Error(d.error || String(r.status)); return d; }); })
    .then(function (d) {
      if (!mine()) return;
      var plan = d.plan || {}, gone = plan.replaces || [], items = typeof plan.items === 'string' ? plan.items : '';
      if (!d.can_approve) return;
      if (plan.newest != null && Number(plan.newest) !== Number(q.revision)) { box.innerHTML = done + '<p class="wx-apr-msg bad">This question has a newer version (' + esc(plan.newest) + '): reload the page.</p>'; return; }
      var approved = !!plan.approved;
      if (approved && !gone.length) return;   /* approved, and nothing old is left to replace */
      if (!approved && plan.has_call === false) { box.innerHTML = '<p class="wx-apr-msg bad">This version holds no call to play, so it cannot be approved.</p>'; return; }
      var olds = gone.map(function (g) { return '<b>' + esc(String(g.name || g.item).split(' · ')[0]) + '</b>\'s old version (' + esc(g.revisions) + ' saved version' + (Number(g.revisions) === 1 ? '' : 's') + ')'; }).join(', ');
      var what = approved
        ? 'Its old question is still served: ' + olds + '. Replace now deletes it (a copy of every version is kept) and children are served this question.'
        : gone.length ? 'Approving it replaces ' + olds + ': it will be deleted (a copy of every version is kept), and children are served this question.'
          : 'Approving it serves it to children. It replaces no old question.';
      var label = approved ? 'Replace now' : 'Approve version ' + esc(q.revision);
      box.innerHTML = done + (approved ? '' : '<h3>Approve</h3>') + '<p class="wx-apr-what">' + what + '</p>'
        + '<div class="wx-cor-row"><span class="wx-cor-msg" id="wx-apr-msg" role="status" aria-live="polite"></span>'
        + '<button type="button" class="wx-cor-send" id="wx-apr-go">' + label + '</button></div>';
      var go = document.getElementById('wx-apr-go'), msg = document.getElementById('wx-apr-msg'), armed = false;
      go.onclick = function () {
        if (!armed) { armed = true; go.textContent = gone.length ? (approved ? 'Yes: delete the old version' : 'Yes: approve and delete the old version') : 'Yes: approve'; msg.className = 'wx-cor-msg'; msg.textContent = 'Press again to confirm. Deleting is permanent; a copy is kept.'; return; }
        go.disabled = true; msg.textContent = approved ? 'Replacing…' : 'Approving…';
        fetch('/api/practice/approve', { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chapter: CHAPTER, question: q.id, version: q.revision, items: items }) })
          .then(function (r) { return r.json().catch(function () { return { unknown: true }; }).then(function (x) { if (!r.ok || !x.ok) { var e = new Error(x.error || ('it was not approved (' + r.status + ')')); e.unknown = !!x.unknown || r.status >= 500 && r.status !== 503; throw e; } return x; }); },
                function () { var e = new Error('the page lost the answer'); e.unknown = true; throw e; })
          .then(function (x) {
            if (!approved) REV.push({ review_id: null, item_id: q.id, revision: q.revision, verdict: 'pass', note: null, reviewer: 'Admin', at: x.at || new Date().toISOString() });
            q.state = stateOf(q);
            var tg = document.querySelector('.wx-qh .wx-tag'); if (tg && S.id === q.id) { tg.textContent = q.state; tg.className = 'wx-tag ' + (passed(q) ? 'yes' : 'no'); }
            if (!mine()) return;
            aprPanel(q, can);
            var n = ((x.deleted || {}).items || []).length;
            box.insertAdjacentHTML('beforeend', '<p class="wx-cor-msg ok">' + (n ? 'The old version is deleted; a copy of every version is kept. ' : '') + 'Every other question serves as before.</p>');
          })
          .catch(function (e) {
            if (!mine()) return;
            go.disabled = false; armed = false; go.textContent = label; msg.className = 'wx-cor-msg bad';
            msg.textContent = e.unknown ? 'The result is not known (' + e.message + '): reload the page and check this question before pressing again.'
              : 'Not done: ' + e.message + '. Nothing was changed.';
          });
      };
    })
    .catch(function (e) { if (mine()) box.innerHTML = done + '<p class="wx-apr-msg bad">What approving it replaces could not be read (' + esc(e.message) + ').</p>'; });
}

/* ---------------------------------------------------------------- the forms
   Played as today's Review Room plays them (practice-bank-review.js play(): the guided flow, the panels on the page and in full
   screen, the tabs following the form the player is in), by today's player, with the picture from the widget call (wx/player.js).
   There is no Hint tab and no Hint button (B207 dropped; Hithesh, 11 Dec 2026): the player gives the hint by itself with a first miss. */
var FORMS = [['own', 'On your own'], ['steps', 'Step by step'], ['see', 'See it done']];
var PANELS_PAGE = { layout: 'panels', panels: { designWidth: 1000, minWidth: 560, columns: { nav: 180 }, gap: 20 } };
var PANELS_FS = { layout: 'panels', panels: { minWidth: 560 } };   /* as on the page: full screen measured while it opens (a narrow pane) must not fall back to the flat layout (Admin, 3 Dec 2026, G4 Q8) */
var FLOW = { tries: 3, escalate: 2, frame: 'card', canvas: [1280, 720] };
var qno = function (q) { return String(q.name || '').split(' · ')[0]; };
var isKnow = function (q) { return !!q.item && ['knowledge', 'recall'].indexOf(q.item.kind) >= 0; };
var LADDER_URL = /[?&]flow=ladder\b/.test(location.search);   /* ?flow=ladder plays the forms as one ladder (the player's flow.ladder); a chapter in one place always does */
var ladder = function () { return LADDER_URL || onePlace(); };
var formsOf = function (q) { return FORMS.filter(function (f) { return f[0] !== 'steps' || !isKnow(q); }); };
function toForm(f) { S.f = f; document.querySelectorAll('#wx-stage2 [data-f]').forEach(function (x) { x.setAttribute('aria-selected', String(x.dataset.f === f)); }); play(); }
var stop = function () {};
function stopPlay() { try { stop(); } catch (e) { /* stopped */ } stop = function () {}; }
var stageEl = function () { return document.getElementById('wx-stage2'); };
var fsOn = function () { var st = stageEl(); return !!st && (document.fullscreenElement === st || document.webkitFullscreenElement === st || st.classList.contains('wx-fs')); };

function stage(q, cpq, i) {
  if (!formsOf(q).some(function (f) { return f[0] === S.f; })) S.f = 'own';
  var snd = window.BookSound ? '<button type="button" class="wx-fsb wx-snd" data-snd="1" aria-pressed="' + BookSound.on() + '" title="Sound: the design system’s sounds for taps, right and not-yet answers and the model’s moves">' + (BookSound.on() ? '🔊' : '🔇') + '</button>' : '';
  return '<p class="wx-fnote" id="wx-fnote" hidden></p>'
    + '<div class="wx-stage2' + (S.fs ? ' wx-fs' : '') + '" id="wx-stage2">' + stageInner(q, cpq, i, snd) + '</div>';
}
function stageInner(q, cpq, i, snd) {
  if (snd == null) snd = window.BookSound ? '<button type="button" class="wx-fsb wx-snd" data-snd="1" aria-pressed="' + BookSound.on() + '" title="Sound: the design system’s sounds for taps, right and not-yet answers and the model’s moves">' + (BookSound.on() ? '🔊' : '🔇') + '</button>' : '';
  return '<div class="wx-forms" role="tablist" aria-label="Forms">' + formsOf(q).map(function (f, k) { return '<button type="button" role="tab" data-f="' + f[0] + '" aria-selected="' + (f[0] === S.f) + '">' + (k + 1) + ' · ' + f[1] + '</button>'; }).join('')
    + '<span class="wx-fsnav"><button type="button" data-go="-1" aria-label="Previous question in this checkpoint">‹</button><b>' + esc(qno(q)) + '</b> · ' + (i + 1) + ' of ' + cpq.length + ' in ' + esc(q.checkpoint || 'this checkpoint') + '<button type="button" data-go="1" aria-label="Next question in this checkpoint">›</button></span>'
    + snd
    + '<button type="button" class="wx-fsb" data-fs="1" title="Full screen: the forms and the question fill the screen (Esc to leave)"><span class="on" aria-label="Full screen">⛶</span><span class="off">✕ Exit full screen</span></button></div>'
    + '<div class="wx-play" id="wx-play"></div>';
}
var CUR = { q: null, cpq: [], i: 0 };
function wireStage(q, cpq, i) {
  CUR = { q: q, cpq: cpq, i: i };
  var st = stageEl(); if (!st) return;
  st.onclick = function (e) {
    var b = e.target.closest('button'); if (!b || !st.contains(b)) return;
    if (b.dataset.f) toForm(b.dataset.f);
    else if (b.dataset.fs) fsToggle();
    else if (b.dataset.snd && window.BookSound) { var v = BookSound.set(!BookSound.on()); b.setAttribute('aria-pressed', String(v)); b.textContent = v ? '🔊' : '🔇'; if (v) BookSound.play('toggle-on'); }
    else if (b.dataset.go) go(+b.dataset.go);
  };
  fitStage(); play();
}
function toSteps(q) { toForm(formsOf(q).some(function (f) { return f[0] === 'steps'; }) ? 'steps' : 'own'); }
function play() {
  stopPlay();
  var host = document.getElementById('wx-play'), q = CUR.q; if (!host || !q) return;
  var note = document.getElementById('wx-fnote');
  if (!q.item) { host.innerHTML = '<p class="wx-err">' + esc(qno(q)) + ' carries no words (words.item), so its forms cannot be played.</p>'; return; }
  var built;
  try { built = WXForms.item(q.item, q.call); }
  catch (e) {   /* the fallback ladder's text level (the thin player, 2 Dec 2026): the call cannot be drawn, so the question's words play with no picture, logged as not served */
    if (window.PBPlayer2 && PBPlayer2.notServed) PBPlayer2.notServed(q.item, S.f, 'text', 'the widget could not draw it: ' + e.message);
    built = { item: Object.assign({}, q.item, { figure: null, steps_figure: null }), notes: ['the widget could not draw it (' + e.message + '): played as words'] }; }
  if (note) { note.hidden = !built.notes.length; note.innerHTML = built.notes.length ? '<b>What the widget call does not carry:</b> ' + built.notes.map(esc).join('; ') + '.' : ''; }
  var form = S.f;
  var o = Object.assign({}, fsOn() ? PANELS_FS : PANELS_PAGE, { flow: ladder() ? Object.assign({}, FLOW, { ladder: true }) : FLOW, onNext: function () { go(1); },
    onForm: function (f) { S.f = f; document.querySelectorAll('#wx-stage2 [data-f]').forEach(function (x) { x.setAttribute('aria-selected', String(x.dataset.f === f)); }); } });
  /* the Playground is the move Hint's (HINT.11): Step by step, and the flow's way into it from On your own, start at step 1 */
  delete built.item.playground;
  try {
    var s = window.PBPlayer2.mount(host, built.item, form, o);
    stop = typeof s === 'function' ? s : function () {};
  } catch (e) { host.innerHTML = '<p class="wx-err">The player could not open ' + esc(qno(q)) + ': ' + esc(e.message) + '</p>'; return; }
  var q2 = host.querySelector('.p2-canvas .q2'); if (q2) q2.dataset.qno = qno(q);   /* "Question: G4 Q17", as today's room */
}
/* the next or previous question in the checkpoint; in full screen the stage stays on the page (taking it out ends full screen) */
function go(d) {
  var L = CUR.cpq, n = L[Math.min(L.length - 1, Math.max(0, CUR.i + d))]; if (!n || n === CUR.q) return;
  if (!fsOn()) { pick(n.id); return; }
  S.id = n.id; S.cp = cpOf(n);
  told(n);
  var i = L.indexOf(n); stageEl().innerHTML = stageInner(n, L, i); wireStage(n, L, i);
}
function fsToggle() {
  var st = stageEl(); if (!st) return;
  if (fsOn()) { S.fs = false; st.classList.remove('wx-fs'); if (document.fullscreenElement || document.webkitFullscreenElement) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else refresh(); return; }
  var req = st.requestFullscreen || st.webkitRequestFullscreen;
  var fallback = function () { S.fs = true; st.classList.add('wx-fs'); play(); };
  var late = function () { setTimeout(function () { if (!document.fullscreenElement && !document.webkitFullscreenElement && stageEl() === st && !S.fs) fallback(); }, 500); };
  try { var r = req ? req.call(st) : null; if (!req) fallback(); else { if (r && r.catch) r.catch(fallback); late(); } } catch (e) { fallback(); }
}
function fsChanged() { if (!root || S.view !== 'forms') return; if (!document.fullscreenElement && !document.webkitFullscreenElement && !S.fs) refresh(); else if (fsOn()) play(); }
document.addEventListener('fullscreenchange', fsChanged); document.addEventListener('webkitfullscreenchange', fsChanged);
addEventListener('keydown', function (e) { if (root && e.key === 'Escape' && S.fs) { e.preventDefault(); e.stopImmediatePropagation(); fsToggle(); } }, true);
document.addEventListener('keydown', function (e) {
  if (!visible() || S.view !== 'forms' || !CUR.q || /INPUT|SELECT|TEXTAREA/.test((document.activeElement || {}).tagName || '')) return;
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); return; }
  var f = /^[1-9]$/.test(e.key) && formsOf(CUR.q)[+e.key - 1];   /* the keys follow the tabs' numbers */
  if (f) toForm(f[0]);
});
/* the stage fills the window below its top, as today's room does, so the forms are played without scrolling the page */
function fitStage() { var st = stageEl(); if (!st || fsOn() || !visible()) return; var top = st.getBoundingClientRect().top + scrollY; st.style.height = Math.max(560, innerHeight - top - 14) + 'px'; }
addEventListener('resize', fitStage);

/* ---------------------------------------------------------------- mount
   WXReview.mount(el, opts) draws the room into el, once:
     chapter      the chapter code (the questions read, and where a correction is sent)
     question     the question to open: its id or its name ("G4 Q186")
     data         the /api/wx/questions read the page already made, or a promise of it (rejected: the built copy)
     need         each checkpoint's minimum, {ref: n} (the Practice questions page passes Coverage's); else wx/needs.json
     onQuestion   (id, q) on every question opened; without it the open question is this page's #q=…
     onCount      (passed, total) once the questions are read */
var WANT = null, READY = false;
function apply() {
  if (!READY || !WANT) return;
  var w = WANT; WANT = null;
  if (w.id != null) { var q = findQ(w.id); if (q) { if (w.form) { S.view = 'forms'; S.f = w.form; } if (shown().indexOf(q) < 0) { S.state = 'All'; S.preset = 'all'; S.find = ''; S.act = ''; S.way = ''; S.golden = false; frame(); } pick(q.id); return; } }
  if (w.cp != null) {
    var ref = String(w.cp), on = function (x) { return String(cpOf(x)) === ref; };
    var lo = ref.split('.')[0] + '.', q2 = Q.find(on) || Q.find(function (x) { return String(cpOf(x)).indexOf(lo) === 0; });
    if (q2) { if (shown().indexOf(q2) < 0) { S.state = 'All'; S.preset = 'all'; S.find = ''; S.act = ''; S.way = ''; S.golden = false; frame(); } pick(q2.id); }
  }
}
/* The acts' presets kept in the method design (WIDGET.10: optional; where one exists it is named by its act, WIDGET.2), read live from
   GET /api/practice/methods and put into each widget's manifest as a variation, in memory, so Widget.check and the player know a
   call named by its act's ID. The shape follows qsandbox/practice_content.py preset_variation. A failed read leaves the manifests'
   own starting presets only. */
var MOVE = function (m) { if (m && typeof m === 'object') { var o = { do: m.do }; if (m.on) o.on = m.on; if (m.style) o.style = m.style; return o; }
  var s = String(m); if (/^MO-\d+:/.test(s)) s = s.slice(s.indexOf(':') + 1); var i = s.indexOf(':'); return i < 0 ? { do: s } : { do: s.slice(0, i), on: s.slice(i + 1) }; };
function presetSequence(p, act) {
  if (Array.isArray(p.sequence)) return p.sequence;
  return ((act && act.steps) || []).map(function (st, j) {
    var s = { n: j + 1 };
    ['stage', 'how', 'ask', 'task', 'opens', 'move', 'answer_type', 'after_right', 'after_wrong', 'extra', 'style'].forEach(function (k) {
      var v = st[k]; if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
      if (k === 'opens' || k === 'after_right' || k === 'extra') v = [].concat(v).map(MOVE);
      else if (k === 'move') v = MOVE(Array.isArray(v) ? v[0] : v);
      else if (k === 'after_wrong' && Array.isArray(v)) v = v.map(MOVE);
      else if (k === 'how') v = String(v);
      s[k] = v;
    });
    return s;
  });
}
function loadActPresets(ch) {
  if (!ch || !W()) return Promise.resolve(0);
  return fetch('/api/practice/methods?ch=' + encodeURIComponent(ch), { credentials: 'same-origin', cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var n = 0;
      ((j && j.rows) || []).forEach(function (r) {
        if (r.part !== 'method_design' || !r.body) return;
        var method = r.body.method || r.ref;
        (((r.body.spec || {}).acts) || []).forEach(function (act) {
          var p = act && act.preset; if (!p || typeof p !== 'object' || !p.widget) return;
          var M = W().manifest(p.widget); if (!M) return;
          var id = method + ' ' + act.id, fixed = JSON.parse(JSON.stringify(p.fixed || {}));
          if (p.layout && !((fixed.visual || {}).layout)) { fixed.visual = fixed.visual || {}; fixed.visual.layout = p.layout; }
          var v = { id: id, label: p.label || id + "'s preset", fixed: fixed, change: p.change || {}, start_with: p.start_with || {}, sequence: presetSequence(p, act) };
          if (p.choose) v.choose = p.choose;
          M.behaviour = M.behaviour || {}; M.behaviour.variations = M.behaviour.variations || {};
          M.behaviour.variations.list = (M.behaviour.variations.list || []).filter(function (x) { return x.id !== id; }).concat([v]);
          n++;
        });
      });
      return n;
    }).catch(function () { return 0; });
}
function mount(el, opts) {
  if (root) return api;
  root = el; OPTS = opts || {}; CHAPTER = OPTS.chapter || null;
  if (!W()) { root.innerHTML = '<p class="wx-err">The widget runtime did not load.</p>'; return api; }
  if (!root.firstChild) root.innerHTML = '<p class="wx-load">Loading the questions…</p>';
  if (OPTS.question) WANT = { id: OPTS.question };
  if (OPTS.filter) { S.act = OPTS.filter.act || ''; S.way = OPTS.filter.way || ''; S.golden = !!OPTS.filter.golden; }
  /* the drawings' catalogue, resolved once (kit-live.js leaves a promise, as the player reads it), before any picture is mounted */
  var cat = Promise.resolve(window.__VM_CAT || fetch('model-catalogue.json').then(function (r) { return r.json(); })).then(function (c) { window.__VM_CAT = c; }, function () { /* the player says so */ });
  var need = OPTS.need ? Promise.resolve(OPTS.need).then(function (n) { NEED = n || {}; })
    : fetch('wx/needs.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
      .then(function (n) { NEED = (n && (!CHAPTER || !n.chapter || n.chapter === CHAPTER) && n.need) || {}; });
  /* the acts are read before the list is drawn when a way or golden filter needs their ways */
  var qs = loadQuestions().then(function (d) { return (S.way || S.golden) ? qvLoad().then(function () { return d; }, function () { return d; }) : d; });
  Promise.all([qs, cat, need, loadActPresets(CHAPTER)]).then(function (got) { return got[0]; }).then(function (data) {
    Q = Array.isArray(data) ? data : (data.questions || []);
    if (!QV.ready) qvLoad().then(function () { filtBar(); if (S.act || S.way || S.golden) refresh(); });
    var q = WANT && WANT.id != null ? findQ(WANT.id) : null; if (q) { S.id = q.id; S.cp = cpOf(q); WANT = null; }
    READY = true;
    frame(); refresh(); apply();
    if (OPTS.onCount) try { OPTS.onCount(Q.filter(passed).length, Q.length); } catch (e) { /* the page's own business */ }
  }).catch(function (e) { root.innerHTML = '<p class="wx-err">' + esc(e.message) + '</p>'; });
  return api;
}
var api = {
  /* the tab came into view: the stage is sized to the window again */
  shown: function () { fitStage(); },
  /* open a question (its id or name), or a checkpoint's first question (its ref, "797.6"); kept until the questions are read */
  open: function (key, form) { WANT = { id: key, form: form }; apply(); },
  openCp: function (ref) { WANT = { cp: ref }; apply(); },
  /* set the Act / Way / Golden only filters (the page's address changed) */
  filter: function (f) { f = f || {}; S.act = f.act || ''; S.way = f.way || ''; S.golden = !!f.golden; if (READY) filtered(); },
  current: function () { return S.id; }
};

/* for a reviewer's console: how many of the questions mount and pass the check (the report counts) */
window.WXReview = {
  mount: mount,
  questions: function () { return Q; },
  /* open one question in the forms view on a form: own, play, steps, see (the forms sweep, qsandbox/form_gen/wx_forms_sweep.mjs, drives the page from here) */
  open: function (id, form) {
    var q = Q.find(function (x) { return x.id === id; }); if (!q) return false;
    S.view = 'forms'; S.f = form || 'own'; S.state = 'All'; S.preset = 'all'; S.find = '';
    if (shown().indexOf(q) < 0) { S.act = ''; S.way = ''; S.golden = false; filtBar(); }   /* the filters stay while the question is among them */
    pick(id); return true;
  },
  stop: function () { stopPlay(); },
  sweep: function () {
    var host = document.createElement('div'); host.className = 'cc-theme'; host.style.cssText = 'position:absolute;left:-9999px;width:640px'; document.body.appendChild(host);
    var out = { total: Q.length, mount_ok: 0, check_ok: 0, mount_fail: [], check_fail: [] };
    Q.forEach(function (q) {
      try { host.innerHTML = ''; W().mount(host, q.call); out.mount_ok++; } catch (e) { out.mount_fail.push(q.name + ': ' + e.message); }
      var p; try { p = W().check(q.call); } catch (e) { p = [{ says: e.message }]; }
      if (!p.length) out.check_ok++; else out.check_fail.push(q.name + ': ' + p.map(function (x) { return x.says; }).join('; '));
    });
    host.remove(); return out;
  }
};
/* wx-review.html (off the nav): mounts itself on #wx-root, on the chapter in its address, else the remembered one (nav.js),
   else the built copy's; the open question in its address as #q=… */
function auto() {
  var el = document.getElementById('wx-root'); if (!el || root) return;
  var h = new URLSearchParams(location.hash.slice(1)), ch = h.get('ch') || (window.booksChapter ? window.booksChapter() : '') || el.dataset.chapter || null;
  mount(el, { chapter: ch && /^[A-Z0-9]{6,20}$/.test(ch) ? ch : null, question: h.get('q') });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto); else auto();
})();
