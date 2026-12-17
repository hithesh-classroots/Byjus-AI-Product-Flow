// Version-2 practice items (Writing a question: kinds, thinking steps, the three forms), played in the Review Room exactly as the
// rulebooks describe them. Ported from the 3 Nov rule runs (practice-unit scratchpad/frameworks/run10: parts.js,
// player.js). On your own: the question's own input (on-screen keypad, picks, taps, the picture); a first miss gives its one hint.
// Step by step: each thinking step takes the child's input, a wrong answer gets its reply; a pick waits for the child's right tap, any other input is answered after three misses (STEP.24).
// See it done: told, not answered; each step in its own colour, tying its words to the question and the picture (SEE.28).
// Loaded before practice-bank-review.js, which mounts it on every [data-pl2] element of a version-2 item.
window.PBPlayer2 = (function () {
'use strict';
/* the cut's style (moves.js M.cutStyle): practice once cut every line at once with no tool (17 Nov, Hithesh on G4 Q352: the knife travelling each of 11
   lines made the child wait about half a minute); since 21 Nov the step's own count decides, here as on the learning pages (KIT.70) */
if (window.VMoves && VMoves.cutStyle) VMoves.cutStyle('auto');   /* KIT.70 (Hithesh, 21 Nov): the style by the step's count of cuts, as on the learning pages: the tool for two or fewer, together for three or more */
/* ===== helpers ===== */
const $ = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const [k, v] of Object.entries(a)) { if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.setAttribute('style', v); else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v); } for (const k of kids) if (k != null) e.append(k); return e; };
const tex = el => { if (window.renderMathInElement) renderMathInElement(el, { delimiters: [{ left: '$', right: '$', display: false }], throwOnError: false }); return fracs(el); };
/* a fraction written 3/5 in a card, an option or a note is set as a fraction, top over bottom (Vinay, 5 Nov: "the division
   sign is missing"); a mixed number 4 1/2 keeps its whole number beside it. KaTeX's own output and pictures are left alone */
const FRAC = /(\b\d+\s)?(?<![\w/?])(\d+|\?|_{2,})\/(\d+|\?|_{2,})(?!(?!(?:s|th|st|nd|rd)\b)[\w/])/g;   /* a number left to find, ? or a blank __, is a top or a bottom too: 28/?, 1/__, ?/4; and 1/4s, 1/4th (B242) */
const PFRAC = /\(([^()]{1,40})\)\/\(([^()]{1,40})\)/g;   /* (12 × 5)/(7 × 24) and (? × ?)/(? × ?) are stacked too (5 Nov) */
function fracs(el) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement?.closest('.katex,svg,input,textarea,.frac-wrap') || !/[\d?_]\/[\d?_]|\)\/\(/.test(n.data) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const ns = []; while (w.nextNode()) ns.push(w.currentNode);
  ns.forEach(n => { const span = document.createElement('span'); span.innerHTML = esc(n.data).replace(PFRAC, (m, a, b) => `<span class="frac-wrap"><span class="frac"><span>${a}</span><span>${b}</span></span></span>`).replace(FRAC, (m, wh, a, b) =>
    `<span class="frac-wrap">${wh ? `<span class="frac-whole">${wh.trim()}</span>` : ''}<span class="frac"><span>${a}</span><span>${b}</span></span></span>`);
    n.replaceWith(...span.childNodes); });
  return el;
}
const txt = (tag, s, cls) => tex($(tag, cls ? { class: cls } : {}, s));
const esc = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
/* the question's statement on lines of its own (Hithesh, 10 Dec 2026, G4 Q120: "the line breaks while distributing the text need to be
   planned better, not just based on the character count"): the sentences that tell, then the ask on a new line; inside a line a break
   falls between two sentences before it falls inside one (each sentence is a box, .qs). A sentence ends at . ? ! (and its closing
   quote) before a capital, a number or a blank, never at a decimal, an abbreviation or inside $maths$; a new line in the stem stays one */
const ABBR = /(?:^|[\s(“"])(?:Mr|Mrs|Ms|Dr|St|Rs|vs|e\.g|i\.e|approx|[Ff]ig|pg?)\.$/;
const ASK_VERB = /^[“"(]?(?:Pick|Tap|Write|Fill|Match|Colou?r|Shade|Place|Choose|Find|Join|Divide|Make|Cut|Show|Type|Think|Look|Observe|Give|Count|Draw|Put|Use|Tick|Circle|Select|Grow|Drag|Name|Complete|Compare|Identify|Try)\b/;
function sentences(s) {
  const out = []; let a = 0, q = 0, math = false, top = true, bare = '';
  const quote = c => { if (c === '“') q++; else if (c === '”') q = Math.max(0, q - 1); else if (c === '"') q = q ? 0 : 1; else return false; return true; };
  const end = (b, br) => { const t = s.slice(a, b), lead = t.length - t.trimStart().length, x = t.trim();
    if (x) out.push({ a: a + lead, b: a + lead + x.length, br, ask: top && (/\?\s*$/.test(bare) || ASK_VERB.test(x)) });
    else if (br && out.length) out[out.length - 1].br = true;
    a = b; top = !q; bare = ''; };
  for (let i = 0; i < s.length; i++) { const c = s[i];
    if (c === '$') math = !math;
    if (math) continue;
    if (c === '\n') { end(i, true); continue; }
    if (quote(c)) continue;
    if (!q) bare += c;
    if (!/[.?!]/.test(c)) continue;
    while (/[.?!]/.test(s[i + 1] || '')) i++;
    while (/[”"’')\]]/.test(s[i + 1] || '')) quote(s[++i]);
    const rest = s.slice(i + 1);
    if (/^\s+[A-Z0-9“"‘(_$₹[]/.test(rest) && !ABBR.test(s.slice(0, i + 1))) end(i + 1, false);
  }
  end(s.length, false);
  return out;
}
/* set before the maths and the fractions are (tex), while the element's words are the stem's own; a lit phrase that runs over two
   sentences is cut in two, each half keeping its look */
function stemLines(el) {
  const list = sentences(el.textContent), ask = list.findIndex(x => x.ask);
  if (list.length < 2) return el;
  const groups = [[]]; list.forEach((x, i) => { if (i && (i === ask || list[i - 1].br)) groups.push([]); groups[groups.length - 1].push(x); });
  const cut = (n, at, a, b) => { const len = n.textContent.length; if (at + len <= a || at >= b) return null;
    if (n.nodeType === 3) return document.createTextNode(n.data.slice(Math.max(0, a - at), b - at));
    const c = n.cloneNode(false); let p = at; for (const k of n.childNodes) { const x = cut(k, p, a, b); if (x) c.append(x); p += k.textContent.length; } return c; };
  const part = (a, b) => { const f = document.createDocumentFragment(); let p = 0; for (const k of el.childNodes) { const x = cut(k, p, a, b); if (x) f.append(x); p += k.textContent.length; } return f; };
  const kids = []; let from = 0;
  groups.forEach(g => { kids.push(part(from, g[0].a));
    const line = $('span', { class: 'qs-g' }); g.forEach((x, i) => { if (i) line.append(part(g[i - 1].b, x.a)); line.append($('span', { class: 'qs' }, part(x.a, x.b))); });
    kids.push(line); from = g[g.length - 1].b; });
  el.replaceChildren(...kids);
  return el;
}
const setStem = (el, html) => { el.innerHTML = html; stemLines(el); return tex(el); };
/* a mixed number keeps its gap (1 1/9 is not 11/9): it is read as one before the spaces go */
const mixRe = /^\s*(-?\d+)\s+(\d+)\s*\/\s*(\d+)\s*$/;
const norm = s => String(s).replace(mixRe, '$1_$2/$3').toLowerCase().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/[×*]/g, 'x').replace(/₹|rs\.?/g, '').replace(/,(?=\d{3}\b)/g, '').replace(/%$/, '');
function toNum(s) { const mx = String(s).match(mixRe); if (mx) return (mx[1].startsWith('-') ? -1 : 1) * (Math.abs(+mx[1]) + +mx[2] / +mx[3]); s = norm(s).replace(/(cm\^2|cm|m|minutes|min|hours|h)$/, ''); let m; if ((m = s.match(/^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/))) return +m[1] / +m[2]; if (/^-?\d*\.?\d+$/.test(s)) return parseFloat(s); return NaN; }
const mixed = s => (mixRe.test(String(s)) ? toNum(s) : NaN);
/* `exact` (Vinay, 5 Nov): a question that tests equivalent fractions or lowest terms takes only the form asked for; any other takes any equal value */
function matches(v, accept, tol, exact) { const n = norm(v); if (accept.some(a => norm(a) === n)) return true; if (exact) return false; const x = isNaN(mixed(v)) ? toNum(v) : mixed(v); if (isNaN(x)) return false; return accept.some(a => { const y = toNum(a); return !isNaN(y) && Math.abs(x - y) <= (tol ?? 1e-9); }); }
/* rule-accepted answers: begin */
/* Answers accepted by rule, not by key (Admin, 13 Dec 2026, ruling 17; rule ledger row 44: "the key lists the rule the choice must
   meet, not one fixed pair"). A typed answer (fraction boxes or a number) whose input has a `rule` is right when it meets the rule,
   and only then; its `accept` lists examples that meet it (the one filled in, Step by step's and See it done's), never the only
   answers. A rule is judged by value, so every equal fraction is taken (row 41); its tops and bottoms are read in lowest terms
   unless it is `exact`. Every test it names must hold:
     form                    "fraction" (top over bottom) or "whole"
     tops, bottoms           the tops or bottoms allowed (a fraction kit's pieces: tops [1], bottoms [2, 3, 4, 5, 6, 8, 10, 12])
     more_than, less_than, at_least, at_most    a value ("1/2"), or "@A", "@B": what the child gave in that part of the question's
                             answer (a part with no rule gives its key); a part not answered yet bounds only through its own fixed bounds
     say                     {test: reply} for an answer that fails that test (a slip's own reply comes first, the input's miss last)
     right                   the reply to a right answer: {v} the child's, {A} {B} each part's ("Right: {A} is smaller than {B}.")
   qsandbox/answer_rule.py is the same judge for the checks (cc_check.py: the rule's shape, every example meets it, no slip does). */
let RULE_GOT = {}, RULE_PART = new WeakMap();   /* per form: each part's right answer, by letter; each part's rule, to its letter */
const ruleStart = it => { RULE_GOT = {}; RULE_PART = new WeakMap(); try { ownSeq(it).forEach((r, k) => { if (r && r.rule && typeof r.rule === 'object') RULE_PART.set(r.rule, 'ABCDEFGH'[k]); }); } catch (e) { /* no parts */ } };
const ruleRef = x => { const m = String(x).match(/^@([A-H])$/); if (!m) return String(x); if (RULE_GOT[m[1]] != null) return RULE_GOT[m[1]];
  const p = (CUR_Q && CUR_Q.it ? ownSeq(CUR_Q.it) : [])['ABCDEFGH'.indexOf(m[1])];
  return p && !p.rule && p.accept != null && [].concat(p.accept).length ? String([].concat(p.accept)[0]) : null; };
const ruleFrac = v => { const m = norm(v).match(/^(\d+)\/(\d+)$/); if (!m || !+m[2]) return null; const a = +m[1], b = +m[2]; let g = a, h = b; while (h) [g, h] = [h, g % h];
  return { n: a, d: b, ln: g ? a / g : a, ld: g ? b / g : b }; };
const RULE_CMP = { more_than: (a, b) => a > b + 1e-9, less_than: (a, b) => a < b - 1e-9, at_least: (a, b) => a >= b - 1e-9, at_most: (a, b) => a <= b + 1e-9 };
const RULE_FLIP = { more_than: 'less_than', less_than: 'more_than', at_least: 'at_most', at_most: 'at_least' };
/* a part not answered yet still bounds through its own rule's fixed bounds on the same side: B more than @A, A more than 0, so B is more
   than 0 even before A is answered (else B = 0/5 answered first is taken, and no A can then be right). [test, value] pairs */
const ruleVia = (ref, k) => { const m = String(ref).match(/^@([A-H])$/), p = m && CUR_Q && CUR_Q.it ? ownSeq(CUR_Q.it)['ABCDEFGH'.indexOf(m[1])] : null;
  if (!p || !p.rule || typeof p.rule !== 'object') return []; const lo = k === 'more_than' || k === 'at_least', out = [];
  for (const c of lo ? ['more_than', 'at_least'] : ['less_than', 'at_most']) { const b = p.rule[c]; if (b == null || /^@/.test(String(b))) continue;
    const y = isNaN(mixed(b)) ? toNum(b) : mixed(b); if (!isFinite(y)) continue;
    out.push([k === 'at_least' && c === 'at_least' ? 'at_least' : k === 'at_most' && c === 'at_most' ? 'at_most' : lo ? 'more_than' : 'less_than', y]); }
  return out; };
/* the first test the answer fails, or null when it meets the rule */
function ruleFails(rule, v) {
  const x = isNaN(mixed(v)) ? toNum(v) : mixed(v); if (!isFinite(x)) return 'form';   /* 2/0 is no number (as the checks read it) */
  const f = ruleFrac(v);
  if (rule.form === 'fraction' && !f) return 'form';
  if (rule.form === 'whole' && !/^-?\d+$/.test(norm(v))) return 'form';
  if (rule.tops || rule.bottoms) { if (!f) return 'form';
    if (rule.tops && !rule.tops.map(Number).includes(rule.exact ? f.n : f.ln)) return 'tops';
    if (rule.bottoms && !rule.bottoms.map(Number).includes(rule.exact ? f.d : f.ld)) return 'bottoms'; }
  for (const k of Object.keys(RULE_CMP)) { if (rule[k] == null) continue; const r = ruleRef(rule[k]);
    if (r == null) { if (ruleVia(rule[k], k).some(([c, y]) => !RULE_CMP[c](x, y))) return k; continue; }
    const y = isNaN(mixed(r)) ? toNum(r) : mixed(r); if (!isNaN(y) && !RULE_CMP[k](x, y)) return k; }
  /* either order: a part answered already whose rule names this one ("more_than": "@A", B answered first) still holds, so the
     pair is judged the same whichever part the child answers first; it fails as this part's own test the other way round */
  const me = RULE_PART.get(rule), seq = me && CUR_Q && CUR_Q.it ? ownSeq(CUR_Q.it) : [];
  for (let j = 0; j < seq.length; j++) { const o = seq[j], ok = 'ABCDEFGH'[j]; if (!o || !o.rule || ok === me || RULE_GOT[ok] == null) continue;
    const y = isNaN(mixed(RULE_GOT[ok])) ? toNum(RULE_GOT[ok]) : mixed(RULE_GOT[ok]); if (isNaN(y)) continue;
    for (const k of Object.keys(RULE_CMP)) if (String(o.rule[k]) === '@' + me && !RULE_CMP[k](y, x)) return RULE_FLIP[k]; }
  return null;
}
const byRule = (ui, v) => !!(ui && ui.rule) && !ruleFails(ui.rule, v);
const ruleMiss = (ui, v) => { const f = ruleFails(ui.rule, v); return (f && ui.rule.say && ui.rule.say[f]) || null; };
/* the answer filled in for a rule's part: the first example that meets the rule as the other parts now stand, else the smallest
   fraction that does (bottoms and tops as the rule allows, else up to twelfths), else the first example */
const ruleExample = (ui, acc) => { const r = ui.rule; acc = acc || [].concat(ui.accept == null ? [] : ui.accept).map(String);
  const hit = acc.find(a => !ruleFails(r, a)); if (hit != null) return hit;
  if (r.form !== 'whole') for (const d of (r.bottoms || [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).map(Number)) for (const n of (r.tops || Array.from({ length: d }, (_, k) => k + 1)).map(Number)) { if (!ruleFails(r, n + '/' + d)) return n + '/' + d; }
  return acc[0] ?? ''; };
const ruleTook = (ui, v) => { const k = RULE_PART.get(ui.rule); if (k) RULE_GOT[k] = String(v).trim(); };
const ruleRight = (ui, v) => { const r = ui.rule, me = RULE_PART.get(r), mine = String(v).trim();
  const fill = s => String(s).replace(/\{v\}/g, mine).replace(/\{([A-H])\}/g, (m, k) => { const g = k === me ? mine : ruleRef('@' + k); return g == null ? m : g; });
  let t = r.right ? fill(r.right) : 'Right.'; if (/\{[A-Hv]\}/.test(t)) t = 'Right.';   /* a part not answered yet (an earlier part left wrong, this one answered first): never a raw {A}, the line without it */
  NUDGED = /^right\b/i.test(t) ? t : 'Right. ' + t; return NUDGED; };   /* never the example's answer line */
/* rule-accepted answers: end */
/* `also` (Vinay, 5 Nov): another right answer, taken with its own note, e.g. a larger common denominator ("90 works too; the multiplying gets bigger") */
const also = (ui, v) => { const t = also0(ui, v); if (t) NUDGED = /^right\b/i.test(t) ? t : 'Right. ' + t; return t; };   /* a second right answer is answered with its own note, in On your own's closing line too, never with the first answer (#222) */
const also0 = (ui, v) => { if (ui.alsoOf && ui.alsoNote) { const x = +String(v).trim(); if (Number.isInteger(x) && x > ui.alsoOf && x % ui.alsoOf === 0) return ui.alsoNote.replace('{v}', x); }   /* any common multiple, not only the listed ones */
  if (!ui.also) return null; const k = Object.keys(ui.also).find(a => matches(v, [a], undefined, ui.exact)); return k ? ui.also[k] : null; };
/* an exact-form answer typed as an equal fraction in another form */
/* the nudge (Hithesh, 10 Nov: "Accept, then nudge"; KIT.80): an equal fraction in another form is right, and the reply shows the
   form the question gives ("Right: 8/16 is the same as 1/2."); an `exact` question asks for its form and takes only that */
let NUDGED = null;   /* the last right answer's nudge, so the answer line that closes On your own says what the child wrote (M02 review, 23 Nov: 2/3 was answered "Right. 4/6.") */
const nudge = (accept, v, exact) => { NUDGED = nudge0(accept, v, exact); return NUDGED; };
const nudge0 = (accept, v, exact) => {
  /* "an equivalent fraction of 2/3": every right answer is said beside the fraction asked about (B165), listed or not */
  if (accept && accept.asked && /\//.test(String(v)) && matches(v, [accept.asked])) return `Right: ${String(v).trim()} is the same as ${accept.asked}.`;
  if (exact || !accept || !/\//.test(String(v))) return null; const n = norm(v); if ([].concat(accept).some(a => norm(a) === n)) return null;
  const a = [].concat(accept).find(a => /\//.test(String(a)) && matches(v, [a])); return a ? `Right: ${String(v).trim()} is the same as ${a}.` : null; };
let TYPED = null;   /* the child's own right answer, typed (26 Nov, G5 M02: 8/20 on 2/5 replays the strip cut by the child's number, not the stored 6/15) */
const takeTyped = () => { const t = TYPED; TYPED = null; return t; };
const takeNudge = () => { const n = NUDGED; NUDGED = null; return n; };   /* a part's own "Right: 4/12 is the same as 1/3." (QUESTION.22), taken as the part is judged (S01 review) */
/* the outro's answer line (PV-160, Practice V2, 2 Dec 2026): the answer said back in the story's words ("His sister gets 4 marbles."); On your own,
   Step by step and See it done each end on it. A question with no outro (before V2) ends on its answer, as before */
/* the fallback ladder (the thin player, 2 Dec 2026): a question that cannot fully play is never shown as a fault to the child. Each form falls to
   the next level it can play: full -> See it done only (Step by step cannot run) -> the picture with its working (See it done cannot play its
   cards) -> text (the picture cannot be drawn: its description in words). Each fall is logged once as not served: window.__pbNotServed and a
   'pb-not-served' event on the document ({id, form, level, why}), for the sweep and the room, never the child. */
let CUR_Q = { it: null, form: null };
let LADDER = false;   /* the question now mounted plays the ladder (?flow=ladder): the ladder's own changes to the forms apply only then, so a question off the ladder plays as before */   /* the question and form now mounted, for a fall logged where only the picture is known */
const notServed = (it, form, level, why) => { const d = { id: it && it.item_id || null, form, level, why: String(why || '').slice(0, 300) };
  const L = window.__pbNotServed = window.__pbNotServed || []; if (!L.some(x => x.id === d.id && x.form === d.form && x.level === d.level)) { L.push(d); try { document.dispatchEvent(new CustomEvent('pb-not-served', { detail: d })); } catch (e) { /* no events */ } } return d; };
const answerLine = it => { const l = it && it.outro && typeof it.outro === 'object' ? String(it.outro.answer_line || '').trim() : ''; return l || null; };
const soLine = it => answerLine(it) || 'So: ' + String(it.answer).replace(/\s*\|\s*/g, ', ');
/* the one line a first miss gives by itself (B233; there is no Hint button, Hithesh 11 Dec 2026): the reply for what the child gave, else
   the question's hint. A reply that states a fraction answer the question does not itself give is left out for the hint (G4 Q14: "after 2/6
   comes 4/12" while 4/12 is asked) */
const states = (t, a) => new RegExp('(^|[^\\w/])' + a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w/])').test(t);
const hintLine = (it, why) => { const told = ownSeq(it).map(p => String([].concat((p && p.accept) ?? [])[0] ?? '')).filter(a => a.includes('/') && !states(String(it.stem || ''), a));
  return (why && !told.some(a => states(why, a)) ? why : it.hint) || null; };
const rightLine = it => { const n = NUDGED; NUDGED = null; if (n) return n; if (LADDER && it && typeof it.right_reply === 'string' && it.right_reply.trim()) return 'Right. ' + it.right_reply.trim();   /* a right answer explains itself in the story's words (Admin, 3 Dec 2026, G4 Q65) */ const a = (answerLine(it) || String(it.answer).replace(/\s*\|\s*/g, ', ')).trim(); return 'Right. ' + a + (/[.?!]$/.test(a) ? '' : '.'); };   /* an answer already closed by . ? or ! gets no second full stop (Issues #381, G4 Q295) */
const sameForm = (ui, v) => (ui.exact && ui.accept && matches(v, ui.accept) ? 'That is the same amount, but not in the form asked for.' : null);
/* in an `exact` box a slip is matched by its written form only, so a slip for 47/9 does not catch 5 2/9's other forms (5 Nov) */
/* Each box of a fraction is judged on its own (Admin, 24 Nov, M02 live review, G4 Q10: "4 is correct because the number of colored parts
   however, the whole is made up of six parts ... At least we are able to tell the student that one part of your answer is correct"): what
   each number of the answer counts, from the question's own See it done facts (the find card's build: top and bottom, each a fact with its
   number and words, "4 parts are blue", "6 equal parts in all"), used only when those numbers are the answer's; else null */
function boxSayOf(it, acc) {
  const cards = it && it.see && Array.isArray(it.see.cards) ? it.see.cards : [], find = cards.find(c => c && c.find && c.build && c.build.form === 'fraction');
  if (!find) return null; const facts = {}; cards.forEach(c => [].concat(c.fact || [], c.facts || []).forEach(x => { if (x && x.id) facts[x.id] = x; }));
  const t = facts[find.build.top], b = facts[find.build.bottom], a = String([].concat(acc)[0] ?? '').match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/);
  if (!t || !b || !a || String(t.n) !== a[1] || String(b.n) !== a[2] || !t.words || !b.words) return null;
  return { n: String(t.words).trim(), d: String(b.words).trim() };
}
/* the reply to a fraction with some boxes right and some wrong: what is right, then what to look at ("4 is right: 4 parts are blue. How many
   equal parts in all?"); the question's own slip for that value, where it has one, says what to look at instead. null when no box is right */
/* both numbers wrong, with no slip or miss written for it: the two counts asked in the question's own words, never the generic line (24 Nov) */
const bothAsk = ui => (ui.boxSay ? `Look again: ${ui.boxSay.n}, and ${ui.boxSay.d}.` : null);   /* the fact's words led in, never made into a question (#137) */
/* the names of a fraction's numbers in a reply: the question's own (numerator and denominator where its words use them, KNOWS R05), else top
   and bottom number, so one reply never names one number two ways (#134, #213; QUESTION.35) */
const BOX_ND = { n: 'numerator', d: 'denominator', w: 'whole number' }, BOX_TB = { n: 'top number', d: 'bottom number', w: 'whole number' };
const boxNamesOf = it => (/\bnumerator\b|\bdenominator\b/i.test(JSON.stringify([it.stem, it.steps, it.respond, it.hint])) ? BOX_ND : BOX_TB);
function partReply(ui, v, slip) {
  if (!window.AnswerTypes || !AnswerTypes.fillJudge || ui.re) return null; const p = fracParts(String(v), !!ui.mixed);
  /* KIT.121's slip is the one written for this answer: a slip written for another form of the same value (1/2 for 3/6) speaks of that
     form's numbers and could contradict the box said right, so the wrong box is looked at in the question's words instead */
  if (slip && slipExact(String(v), ui.slips) == null) slip = null;
  let r; try { r = AnswerTypes.fillJudge({ type: 'fraction', form: ui.mixed ? 'mixed' : 'fraction', accept: [].concat(ui.accept).map(String), exact: !!ui.exact }, { w: p.w || '', n: p.n || '', d: p.d || '' }); } catch (e) { return null; }
  const bx = r && !r.ok && r.boxes && r.boxes[0]; if (!bx) return null; const keys = Object.keys(bx).filter(k => k !== 'w' || ui.mixed), good = keys.filter(k => bx[k]), bad = keys.filter(k => !bx[k]);
  if (!good.length || !bad.length) return null;
  const S = ui.boxSay, val = { n: p.n, d: p.d, w: p.w }, said = String(slip || '');
  const nm = /\b(numerator|denominator)\b/i.test(said) ? BOX_ND : /\b(top|bottom) number\b/i.test(said) ? BOX_TB : ui.boxNames || BOX_TB;   /* the names the slip beside it uses, else the question's */
  /* On your own says only which box is right, never its value: the value can be a number of the answer the picture has not reached (#269) */
  const right = good.map(k => ui.own ? `The ${nm[k]} is right.` : S && S[k] ? `${val[k]} is right: ${val[k]} ${S[k]}.` : `The ${nm[k]}, ${val[k]}, is right.`).join(' ');
  const look = slip || bad.map(k => S && S[k] ? `Look again: ${S[k]}.` : `Look again at the ${nm[k]}.`).join(' ');
  return `${right} ${look}`;
}
/* a slip for what the child wrote: the entry written exactly as the child wrote it wins; an entry of the same value only where none is written
   so (13 Dec 2026, G4 Q873: 3/6 took the 1/2 entry, keyed earlier, and its reply spoke of another bottom number) */
function slipExact(v, slips) { if (!slips) return null; const n = norm(v); for (const [k, t] of Object.entries(slips)) if (norm(k) === n) return t; return null; }
function slipFor(v, slips, exact) { if (!slips) return null; const x = slipExact(v, slips); if (x != null || exact) return x; for (const [k, t] of Object.entries(slips)) if (!isNaN(toNum(k)) && Math.abs(toNum(k) - toNum(v)) < 1e-9) return t; return null; }
const shuffle = a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
/* the answer a box is filled with when the player shows it solved: the input's first accepted answer, or, for a "give your own
   example" box judged by a pattern (test_case), the first example the question's answer names that the pattern takes, else the
   smallest number or fraction it takes */
function answerFor(ui) {
  const acc = [].concat(ui.accept == null ? [] : ui.accept).flat().map(String).filter(Boolean);
  if (ui.rule) return ruleExample(ui, acc);   /* a rule's part: an answer that meets it now (rule-accepted answers) */
  if (!ui.re) return acc[0] ?? '';
  const re = new RegExp(ui.re), ok = v => re.test(norm(v));
  const named = String(ui.example || '').match(/\d+\s+\d+\/\d+|\d+\/\d+|[A-Za-z]?\d+[A-Za-z]?/g) || [];
  const hit = [...acc, ...named].find(ok); if (hit) return hit;
  for (let d = 1; d <= 40; d++) for (let n = 0; n <= 40; n++) { if (ok(`${n}/${d}`)) return `${n}/${d}`; if (d === 1 && ok(String(n))) return String(n); }
  for (const l of 'abcdefgh') for (let k = 1; k <= 12; k++) if (ok(l + k)) return l + k;
  return acc[0] ?? '';
}
/* a fraction's boxes from an answer: { w, n, d } ("1 1/2", "3/4", "2" as 2 over 1) */
function fracParts(v, mixed) { v = String(v).trim().replace(/[−–]/g, '-'); let m;
  if ((m = v.match(mixRe))) return mixed ? { w: m[1], n: m[2], d: m[3] } : { n: String(+m[1] * +m[3] + +m[2]), d: m[3] };
  if ((m = v.match(/^(-?\d+)\s*\/\s*(\d+)$/))) return { n: m[1], d: m[2] };
  return mixed ? { w: v } : { n: v, d: '1' }; }

const ST = { comp: 'Comprehend', conn: 'Connect', cc: 'Comprehend + Connect', calc: 'Compute', chk: 'Check', goal: 'Goal', do: 'Method', rem: 'Remember', try: 'Try cases', conj: 'Conjecture', conv: 'Convince' };
const SC = k => `var(--s-${k})`;


/* ===== SVG ===== */
const SV = (inner, h = 240) => `<svg viewBox="0 0 360 ${h}" class="vis" role="img">${inner}</svg>`;
const T = (x, y, s, c = '', a = 'middle') => `<text x="${x}" y="${y}" class="${c}" text-anchor="${a}">${s}</text>`;
const Ln = (x1, y1, x2, y2, c = 'ink') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${c}"/>`;
const Rc = (x, y, w, h, c = 'ink', r = 4) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${c}"/>`;
const Pa = (d, c = 'ink') => `<path d="${d}" class="${c}"/>`;
const Arc = (x1, x2, y, h, lab, c = 'now', tc = 'a') => Pa(`M${x1},${y} Q${(x1 + x2) / 2},${y - 2 * h} ${x2},${y}`, c) + T((x1 + x2) / 2, y - h - 6, lab, tc);
const ArcD = (x1, x2, y, h, lab, c = 'okl', tc = 'o') => Pa(`M${x1},${y} Q${(x1 + x2) / 2},${y + 2 * h} ${x2},${y}`, c) + T((x1 + x2) / 2, y + h + 16, lab, tc);
const Ell = (cx, cy, rx, ry, c = 'ink') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" class="${c}"/>`;
const Cir = (cx, cy, r, c = 'now') => `<circle cx="${cx}" cy="${cy}" r="${r}" class="${c}"/>`;
/* at(s): parts that appear at step k, animated in on the step that adds them */
const at = s => (k, c) => s < k ? '' : (s === k ? `<g class="enter">${c}</g>` : c);


/* The wrong shake (KIT.64; Hithesh, 9 Nov: "a behaviour of 'Wrong shake' that needs to happen in all your own interactions
   with the figures when we tap on wrong sections"): every wrong thing the child tapped on a figure (a part, a line, a dot, a piece,
   a point) shakes ONCE, sideways, by the design system's --cc-shake over its --cc-morph, and is marked wrong (data-state="wrong",
   the kit's red). It keeps whatever transform the element already has (an SVG part placed by the scene), and is still under
   reduced motion (the red mark stays). The mark goes at the next try. */
/* Content Canvas's own fade in (ContentCanvas.fadeIn: --cc-enter, --cc-ease-out, and still under reduced motion); without canvas.js the
   element just shows (4 Dec 2026, the clean-up: the player runs no fade of its own) */
const ccFadeIn = e => { if (window.ContentCanvas && ContentCanvas.fadeIn) return ContentCanvas.fadeIn(e); e.style.opacity = ''; e.style.visibility = ''; return Promise.resolve(); };
const ccEase = (el, n = '--cc-ease-move') => getComputedStyle(el).getPropertyValue(n).trim() || 'ease';
const tokPx = (el, n, d) => { const v = parseFloat(getComputedStyle(el).getPropertyValue(n)); return isFinite(v) && v > 0 ? v : d; };
function wrongShake(els) {
  els = [...new Set([].concat(els || []).filter(Boolean))]; if (!els.length) return;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  els.forEach(e => {
    e.setAttribute('data-state', 'wrong'); e.classList.add('pl2-wrong');
    if (still || !e.animate) return;
    const sh = tokPx(e, '--cc-shake', 6), ms = tokPx(e, '--cc-morph', 600);
    let base = 'none';
    if (e instanceof SVGGraphicsElement) { const m = e.transform && e.transform.baseVal.consolidate(); if (m) { const k = m.matrix; base = `matrix(${k.a},${k.b},${k.c},${k.d},${k.e},${k.f})`; } }
    else { const t = getComputedStyle(e).transform; if (t && t !== 'none') base = t; }
    const at = dx => (base === 'none' ? '' : base + ' ') + `translate(${dx}px,0)`;
    (e._shake && e._shake.cancel()); e._shake = e.animate([{ transform: at(0) }, { transform: at(-sh) }, { transform: at(sh) }, { transform: at(-sh / 2) }, { transform: at(0) }], { duration: ms, easing: ccEase(e) });
    e._shake.onfinish = () => { e._shake = null; };
  });
}
/* The kit's resting cue on a drawn figure's targets (types-figure.css, DL-tappable; 23 Nov): a line target is its 26 px tap band
   (unseen, so it never covers the figure's letters) with a dashed violet line and a faint violet band drawn under it; a dot to join
   rests in a violet ring. Each cue sits just before its target and follows it (picked, wrong, gone) by CSS: player2.css .pl2-cue. */
function cueHits(svg, dots) {
  const NS = 'http://www.w3.org/2000/svg';
  svg.querySelectorAll('line[data-hit]').forEach(h => ['pl2-cueband', 'pl2-cue'].forEach(c => { const l = document.createElementNS(NS, 'line');
    ['x1', 'y1', 'x2', 'y2'].forEach(k => l.setAttribute(k, h.getAttribute(k))); l.setAttribute('class', c); l.setAttribute('aria-hidden', 'true'); h.before(l); }));
  if (dots) svg.querySelectorAll('circle[data-hit]').forEach(h => { const r = document.createElementNS(NS, 'circle');
    r.setAttribute('cx', h.getAttribute('cx')); r.setAttribute('cy', h.getAttribute('cy')); r.setAttribute('r', 9); r.setAttribute('class', 'pl2-ring'); r.setAttribute('aria-hidden', 'true'); h.before(r); });
  return svg;
}
function unWrong(root) { (root || document).querySelectorAll('.pl2-wrong').forEach(e => { e.classList.remove('pl2-wrong'); e.removeAttribute('data-state'); }); }

/* ===== widgets (each returns an element; calls ok() or bad(msg)) ===== */
/* Sound (KIT.71; Hithesh, 6 and 11 Nov: "we should be using the audio"): the design system's palette (cc-sfx.js, Content
   Canvas 2.4.0 verbatim) through the Books sound switch. The player sounds only what it judges or what the child does:
   right / right-small / solved for a right answer (one end sound: a single answer `right`; each step of several `right-small`,
   the last `solved`), wrong ("not yet", two level notes) for a miss, a tick for a tap that is not judged at once, hint when the
   hint opens. The model's moves keep their own sounds (moves.js). Silent without cc-sfx.js and under the host's mute. */
const snd = (name, arg) => { if (window.BookSound) BookSound.play(name, arg); };
let JUDGED = 0;   /* a judgement this turn: the tap that caused it does not also tick */
const sounded = (f, name) => (...a) => { JUDGED++; snd(typeof name === 'function' ? name() : name); return f && f(...a); };
/* an answer filled in by the player itself (On your own's form, solved, at the end of See it done) makes no sound: its taps and
   keys are pressed in silence (the host's mute, window.__MAX_MUTED__, which the design system's sounds read on every call) */
let SILENT = 0;
const quietly = f => { const was = window.__MAX_MUTED__; SILENT++; window.__MAX_MUTED__ = true; try { return f(); } finally { SILENT--; window.__MAX_MUTED__ = was; } };
/* the picture planned unseen makes no sound, for as long as its unseen play runs (Admin, 3 Dec 2026: noise as a question loads) */
const HUSH = { n: 0, was: false }; const hushOn = () => { if (!HUSH.n++) { HUSH.was = !!window.__MAX_MUTED__; window.__MAX_MUTED__ = true; } }; const hushOff = () => { if (HUSH.n > 0 && !--HUSH.n) window.__MAX_MUTED__ = HUSH.was; };
/* a wrong typed part is opened again with its answer kept, so the child changes only the box that was wrong (Hithesh, 26 Nov 2026,
   G4 Q10); a part that cannot (a pick, a sort, tiles) is unlocked by its Try again as before */
/* F9 (front-end issue log, Hithesh 9 Dec 2026; verdict_states wrong, KIT.64: the mark stays until the child's next try): a wrong part is
   unlocked at once after a miss so the child can answer again, and the unlock cleared its pick, so a wrong option went plain 150 ms after
   the miss (G4 Q8: only the part's "(a) ×" chip said it). The options judged wrong keep the wrong look after the unlock, until the child's
   next tap draws the part again */
const holdWrong = p => { const els = p && p.w && p.w.querySelectorAll ? [].slice.call(p.w.querySelectorAll('.at [data-state="wrong"]')) : [];
  /* Content Canvas's judge paints it as a practice card (its ring in the wrong hue and the × on a red disc); its next tap in the part takes
     the mark off before the tap is taken */
  const CJ = window.ContentCanvas, put = () => els.forEach(e => { if (!e.isConnected || e.dataset.state === 'selected' || e.dataset.state === 'wrong') return;
    if (e.ccOption && e.ccOption.setState) { try { e.ccOption.setState('wrong'); } catch (x) { e.dataset.state = 'wrong'; } }   // an option box draws its own ✕
    else try { CJ.judge(e, 'wrong', { sound: false }); } catch (x) { e.dataset.state = 'wrong'; }
    e.classList.add('bad'); });
  const off = () => { els.forEach(e => { try { if (e.ccOption && e.ccOption.setState) { if (e.dataset.state === 'wrong') e.ccOption.setState('default'); } else if (e.dataset.ccMark) CJ.unjudge(e); } catch (x) { /* no mark */ } e.classList.remove('bad'); });
    if (p.w) p.w.removeEventListener('pointerdown', off, true); };
  return () => { put(); setTimeout(put, 16); if (p.w) p.w.addEventListener('pointerdown', off, true); }; };
const keptOpen = p => { const at = p && p.w && p.w.querySelector && p.w.querySelector('.at'); return !!at && !at.dispatchEvent(new CustomEvent('at:reopen', { cancelable: true })); };
const tapOn = el => quietly(() => el && (el.click ? el.click() : el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))));
/* ===== one step card (Hithesh, 17 Nov, STEP.24) =====
   A step's input is the same card everywhere: Step by step, looking back on a done step, and See it done. Its options keep one
   order for the question (ORDER), so a card drawn again shows A, B, C where they were. A wrong pick stays on the card, crossed out
   and closed (data-tried), so the child sees what was tried and what is left, until the child taps the right one. */
const ORDER = new Map();
const keepOrder = (key, make) => { if (!ORDER.has(key)) ORDER.set(key, make(key)); return ORDER.get(key).slice(); };
/* one order per question (B073; Hithesh, 20 Nov): the options are shuffled by their own words, so a reload, a second visit or another
   reviewer sees the order the first one saw; a fresh Math.random order on every page load read as a different question */
const shuffleBy = (key, a) => { let h = 2166136261; for (const ch of String(key)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; }
  const rnd = () => { h = (h + 0x6D2B79F5) >>> 0; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return a.map(x => [rnd(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]); };
/* the option a tap landed on, for whoever marks it tried */
const trackTaps = w => { if (!w || !w.addEventListener || w._tracked) return w; w._tracked = true;
  const on = e => { const o = e.target && e.target.closest && e.target.closest('.at-opt, .at-tile, button.opt, .pv > button'); if (o && w.contains(o)) w._last = o; };
  w.addEventListener('pointerdown', on, true); w.addEventListener('click', on, true); return w; };
const markTried = el => { if (!el) return; keepCrosses(el); if (el.dataset.tried != null) return; el.dataset.tried = ''; el.setAttribute('aria-disabled', 'true'); el.setAttribute('tabindex', '-1'); };
/* every tried option keeps its cross (B151): the answer component draws only the latest pick wrong, so a second wrong pick took the
   cross off the first (G4 Q3 step 3) */
const keepCrosses = el => { const box = el.closest && el.closest('.at'); if (!box) return; setTimeout(() => box.querySelectorAll('[data-tried]').forEach(o => {
  if (o !== el && o.ccOption && o.ccOption.setState && o.dataset.state === 'default') try { o.ccOption.setState('wrong'); } catch (x) { /* no mark */ } }), 30); };
/* a pick of one (a choice, a reason, a place-value column): misses cross options out until only the right one is left; any other
   input shows its answer after MISS_SHOW misses and the child puts it in */
const pickOne = ui => !!ui && ['choice', 'why', 'pv'].includes(ui.t);
const MISS_SHOW = 3;
/* after MISS_SHOW misses Step by step takes over (Hithesh, 24 Nov 2026, M08's G4 Q95: "If he is not able to do it, then let the system take
   the control of it and give the right answer"; STEP.24, for Admin): once the picture has settled from the last miss, the step's own
   input is filled with its accepted answer through its own controls (w.solve, as See it done fills it) and it then goes on as a right
   answer does: its move plays, its reason shows, the next step opens. Words: "The answer is …". A pick of one is unchanged: its misses
   cross options out until only the right one is left. */
const takeOver = (w, got, say, fallback) => { if (say && got) say('The answer is ' + String(got).replace(/[.\s]+$/, '') + '.', 'info');
  setTimeout(() => { try { if (w && typeof w.reveal === 'function' && w.reveal()) return; if (w && typeof w.solve === 'function') { if (w.dataset) w.dataset.shown = ''; unlockAt(w); Promise.resolve(w.solve()).catch(() => fallback && fallback()); return; } } catch (e) { /* below */ } if (fallback) fallback(); }, 2100); };   /* after the wrong taps' reset (--cc-hold) */
/* an answer component left locked by its last miss is opened before the player fills it (#280, 26 Nov): a typed answer opens again with
   its answer kept (at:reopen, the first key in a box replacing it), any other by its own Try again; filled while locked, its keys and
   Submit did nothing and the step never went on */
const unlockAt = w => { const at = w && w.querySelector && (w.matches && w.matches('.at') ? w : w.querySelector('.at')); if (!at) return;
  if (!at.dispatchEvent(new CustomEvent('at:reopen', { cancelable: true }))) return;
  const r = at.querySelector('.at-act .at-btn.retry'); if (r && r.style.display !== 'none') tapOn(r); };
function tapSounds(host) {
  if (host.__tapSnd) return; host.__tapSnd = true;
  host.addEventListener('click', e => {
    if (SILENT) return;
    const t = e.target.closest && e.target.closest('button,[role=button],[data-hit],.ph,.opt,.cc-choice,.at-key,summary');
    if (!t || !host.contains(t) || t.disabled || t.closest('.bs-btn')) return;
    if (t.matches('.sc-prev, .sc-dot.done')) return;   /* back through See it done is silent (B224) */
    if (t.tagName === 'SUMMARY') { const d = t.parentElement; setTimeout(() => { if (d && d.open) snd('hint'); }, 0); return; }
    const before = JUDGED; setTimeout(() => { if (JUDGED === before) snd(t.matches('.go') ? 'click' : 'tick'); }, 0);
  }, true);
}
function widget(ui, ok, bad) {
  const fb = $('div', { class: 'fb' }), wrap = $('div');
  const pass = t => { fb.className = 'fb ok'; fb.textContent = t || 'Right.'; ok(); };
  const fail = t => { const m = 'Not quite. ' + (t || ''); fb.className = 'fb bad'; fb.textContent = m; tex(fb); bad(m); };
  const t = ui.t;
  if (t === 'why') { // choose a reason: each wrong one is a misconception
    const box = $('div', { class: 'reasons' });
    keepOrder('w|' + JSON.stringify(ui.opts.map(o => o[0])), k => shuffleBy(k, ui.opts.map((_, i) => i))).map(i => ui.opts[i]).forEach(([s, r, f]) => { const b = txt('button', s, 'opt'); b.dataset.src = s; b.onclick = () => r ? pass(f || 'Yes.') : fail(f); box.append(b); });
    wrap.append(box);
    wrap.solve = () => { const k = ui.opts.findIndex(o => o[1]); if (k >= 0) tapOn(box.children[[...box.children].findIndex(b => b.dataset.src === ui.opts[k][0])]); };
  } else if (t === 'choice') { const row = $('div', { class: 'ctl' }); ui.opts.forEach(([s, r, f, pic]) => { const b = txt('button', s, 'opt' + (pic ? ' picopt' : '')); b.dataset.src = s;
      if (pic) putPic(b, pic, row);   /* a picture option (KIT.108): its picture (markup, or a still of a visual model), then its letter */
      b.onclick = () => { if (r) return pass(f); if (pic) { unWrong(row); wrongShake(b); } fail(f); }; row.append(b); }); wrap.append(row);
    wrap.solve = () => { const k = ui.opts.findIndex(o => o[1]); if (k >= 0) tapOn(row.children[k]); }; }   /* a wrong picture option shakes (KIT.64) */
  else if (t === 'order') { const picked = [], area = $('div', { class: 'picked' }), row = $('div', { class: 'ctl' });
    const draw = () => { area.innerHTML = ''; picked.forEach((p, i) => area.append($('span', {}, `${i + 1}. ${p}`))); tex(area); };
    shuffle(ui.items).forEach(it => { const b = $('button', { class: 'opt' }, it); b.dataset.src = it; b.onclick = () => { if (!picked.includes(it)) { picked.push(it); b.disabled = true; b.style.opacity = .4; draw(); } }; row.append(b); });
    wrap.append($('div', { class: 'order' }, $('div', { class: 'meta' }, 'Tap them in order'), area), row, $('div', { class: 'ctl' },
      $('button', { class: 'go', onclick: () => { if (picked.length < ui.items.length) return fail('Put all of them in order.'); picked.join('|') === ui.items.join('|') ? pass(ui.okText) : fail(ui.badText); } }, 'Check'),
      $('button', { class: 'ghost', onclick: () => { picked.length = 0; draw(); row.querySelectorAll('button').forEach(b => { b.disabled = false; b.style.opacity = 1; }); } }, 'Clear')));
    wrap.solve = () => { ui.items.forEach(x => tapOn([...row.children].find(b => b.dataset.src === x))); tapOn(wrap.querySelector('button.go')); };
  } else if (t === 'pv') { const row = $('div', { class: 'pv' });
    ui.cols.forEach(([h, d], i) => { const b = $('button', {}, $('small', {}, h), $('span', {}, d)); b.onclick = () => i === ui.right ? pass(ui.okText) : fail(ui.slips[i]); row.append(b); }); wrap.append(row); }
  else if (t === 'num') { const inp = $('input', { class: 'in' + (ui.wide ? ' wide' : ''), placeholder: ui.ph || '', onkeydown: e => { if (e.key === 'Enter') chk(); } });
    const chk = () => { const v = inp.value.trim(); if (!v) return; matches(v, ui.accept, ui.tol) ? pass(ui.okText) : fail(slipFor(v, ui.slips)); };
    wrap.append($('div', { class: 'ctl' }, ui.pre ? $('span', {}, ui.pre) : null, inp, ui.post ? $('span', {}, ui.post) : null, $('button', { class: 'go', onclick: chk }, 'Check'))); }
  else if (t === 'hm') { const h = $('input', { class: 'in', style: 'width:64px' }), m = $('input', { class: 'in', style: 'width:70px' });
    wrap.append($('div', { class: 'ctl' }, h, $('span', {}, 'hours'), m, $('span', {}, 'minutes'), $('button', { class: 'go', onclick: () => (+h.value === ui.h && +m.value === ui.m) ? pass() : fail(slipFor(`${+h.value}h${+m.value}`, ui.slips)) }, 'Check'))); }
  else if (t === 'shade') { const cells = $('div', { class: 'cells' }), on = new Set(); for (let i = 0; i < ui.n; i++) { const c = $('span'); c.onclick = () => { unWrong(cells); on.has(i) ? on.delete(i) : on.add(i); c.classList.toggle('on'); }; cells.append(c); }
    wrap.append(cells, $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { unWrong(cells); if (on.size === ui.want) return pass(ui.okText); wrongShake([...cells.children].filter((c, i) => on.has(i))); fail(ui.badText); } }, 'Check')));
    wrap.solve = () => { [...cells.children].slice(0, +ui.want || 0).forEach(c => tapOn(c)); tapOn(wrap.querySelector('button.go')); }; }
  else if (t === 'cards') { const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'], on = new Set(), box = $('div', { class: 'cards' });
    ranks.forEach(r => { const c = $('span', {}, r); c.onclick = () => { on.has(r) ? on.delete(r) : on.add(r); c.classList.toggle('on'); }; box.append(c); });
    wrap.append(box, $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { const w = new Set(ui.want), extra = [...on].filter(r => !w.has(r)), miss = ui.want.filter(r => !on.has(r));
      if (!extra.length && !miss.length) pass(ui.okText); else if (extra.includes('2') || extra.includes('9')) fail('"Greater than 2" leaves out 2 itself; "less than 9" leaves out 9.'); else if (miss.length) fail('Some are missing: every number from 3 up to 8.'); else fail('Only numbers between 2 and 9 count.'); } }, 'Check'))); }
  else if (t === 'venn') { const picks = {};
    ui.items.forEach(([num]) => { const row = $('div', { class: 'ctl' }, $('b', { style: 'min-width:34px;flex:0 1 auto;max-width:100%;font-weight:500' }, num));   /* a word, a fraction in words or a short sentence fits (G4 subtopic 1, 8 Nov: it was 34px, letters only) */ ui.sets.forEach(s => { const b = $('button', { class: 'opt', onclick: () => { picks[num] = s; row.querySelectorAll('.opt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } }, s); b.dataset.set = s; row.append(b); }); row.dataset.item = num; wrap.append(row); });
    wrap.append($('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { const w = ui.items.filter(([n, r]) => picks[n] !== r); w.length ? fail(ui.hints[w[0][0]]) : pass(ui.okText); } }, 'Check')));
    wrap.solve = () => { const rows = [...wrap.querySelectorAll('[data-item]')]; ui.items.forEach(([num, set]) => { const r = rows.find(x => x.dataset.item === String(num)); tapOn(r && [...r.querySelectorAll('.opt')].find(b => b.dataset.set === set)); }); tapOn(wrap.querySelector('button.go')); }; }
  else if (t === 'chips') { const filled = Array(ui.slots).fill(null), sl = [], slots = $('div', { class: 'slots' }, $('span', { style: 'border:0' }, ui.lead || ''));
    for (let i = 0; i < ui.slots; i++) { const s = $('span', {}, ' '); sl.push(s); slots.append(s); if (ui.between?.[i]) slots.append($('b', {}, ui.between[i])); }
    /* a slot takes its tile's width, so the words after it move: they slide there, never jump (KIT.65; B129, 10 Dec 2026) */
    const draw = () => { const set = () => sl.forEach((s, i) => s.textContent = filled[i] ?? ' ');
      if (window.ContentCanvas && ContentCanvas.glide) ContentCanvas.glide([...slots.children], set); else set(); };
    /* a tile goes in by a tap (the next empty slot) or by a drag onto the slot it is let go on (B129) */
    const drag = (c, e) => { if (e.pointerType === 'mouse' && e.button !== 0) return;
      const x0 = e.clientX, y0 = e.clientY, off = () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', off); };
      const up = ev => { off(); if (Math.hypot(ev.clientX - x0, ev.clientY - y0) < 8) return;
        const at = document.elementFromPoint(ev.clientX, ev.clientY), i = sl.indexOf(at && at.closest('.slots span')); if (i >= 0) { filled[i] = c; draw(); } };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', off); };
    const row = $('div', { class: 'ctl' }); ui.chips.forEach(c => row.append($('button', { class: 'opt', 'data-src': c, style: 'touch-action:none', onpointerdown: e => drag(c, e), onclick: () => { const i = filled.indexOf(null); if (i >= 0) { filled[i] = c; draw(); } } }, c)));
    row.append($('button', { class: 'ghost', onclick: () => { filled.fill(null); draw(); } }, 'Clear'));
    wrap.append(slots, row, $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { const got = filled.join('|'); ui.answers.some(a => a.join('|') === got) ? pass(ui.okText) : fail(ui.slips?.[got] || ui.badText); } }, 'Check')));
    wrap.solve = () => { (ui.answers[0] || []).forEach(c => tapOn([...row.children].find(b => b.dataset.src === String(c)))); tapOn(wrap.querySelector('button.go')); }; }
  else if (t === 'tri') { const t1 = ui.first.map(v => $('input', { value: v })), t2 = [0, 1, 2].map(() => $('input', { placeholder: 'side' }));
    const chk = () => { const A = t1.map(i => +i.value), B = t2.map(i => +i.value); if (B.some(x => !(x > 0))) return fail('Give all three sides of triangle 2.');
      const ok3 = s => { const [p, q, r] = [...s].sort((x, y) => x - y); return p + q > r; }; if (!ok3(A) || !ok3(B)) return fail('That cannot be a triangle: the two shorter sides must add to more than the longest.');
      const pa = A.reduce((x, y) => x + y), pb = B.reduce((x, y) => x + y); if (pa !== pb) return fail(`Perimeters ${pa} and ${pb}: make them equal.`);
      if ([...A].sort((x, y) => x - y).join() === [...B].sort((x, y) => x - y).join()) return fail('Same three sides, so they ARE congruent. Change the shape, keep the perimeter.');
      pass(`Both have perimeter ${pa} but different sides: not congruent.`); };
    wrap.append($('div', { class: 'ctl tri' }, $('span', {}, 'Triangle 1'), ...t1), $('div', { class: 'ctl tri' }, $('span', {}, 'Triangle 2'), ...t2), $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: chk }, 'Check'))); }
  else if (t === 'gl') { let pick = null; const row = $('div', { class: 'ctl' });
    ['Gain', 'Loss'].forEach(g => { const b = $('button', { class: 'opt', onclick: () => { pick = g; row.querySelectorAll('.opt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } }, g); row.append(b); });
    const inp = $('input', { class: 'in', style: 'width:70px' }); row.append(inp, $('span', {}, '%'), $('button', { class: 'go', onclick: () => { if (!pick) return fail('Is it a gain or a loss?'); if (pick === 'Loss') return fail('He got back more than everything he spent.'); matches(inp.value, ['10']) ? pass('A 10% gain.') : fail(slipFor(inp.value, ui.slips)); } }, 'Check'));
    wrap.append(row); }
  wrap.append(fb); return wrap;
}


/* ===== v4: inputs for the why steps (tap the picture, tap the question, several numbers, pick several, balance) ===== */
const widget0 = widget;
widget = function (ui, ok, bad, ctx = {}) {
  const fb = $('div', { class: 'fb' }), wrap = $('div');
  const pass = t => { fb.className = 'fb ok'; fb.textContent = t || 'Right.'; tex(fb); ok(); };
  const fail = t => { const m = 'Not quite. ' + (t || ''); fb.className = 'fb bad'; fb.textContent = m; tex(fb); bad(m); };
  const t = ui.t;
  if (t === 'num') {
    const inp = $('input', { class: 'in' + (ui.wide ? ' wide' : ''), placeholder: ui.ph || '', onkeydown: e => { if (e.key === 'Enter') chk(); } });
    const chk = () => { const v = inp.value.trim(); if (!v) return;
      if (ui.rule) { TYPED = v; if (byRule(ui, v)) { ruleTook(ui, v); return pass(ruleRight(ui, v)); } return fail(slipFor(v, ui.slips, true) || ruleMiss(ui, v) || ui.missText || 'Look again, then try once more.'); }   /* a rule's part: the rule alone (rule-accepted answers) */
      const al = also(ui, v); TYPED = v;
      if ((ui.accept && matches(v, ui.accept, ui.tol, ui.exact)) || (ui.re && new RegExp(ui.re).test(norm(v)))) { if (al) NUDGED = al; return pass(al || nudge(ui.accept, v, ui.exact) || ui.okText); }
      if (al) { NUDGED = al; return pass(al); }
      const sr = (ui.slipRe || []).find(([r]) => new RegExp(r).test(norm(v))); fail(sr ? sr[1] : (slipFor(v, ui.slips, ui.exact) || sameForm(ui, v) || ui.missText || 'Look again, then try once more.')); };
    wrap.append($('div', { class: 'ctl' }, ui.pre ? $('span', {}, ui.pre) : null, inp, ui.post ? $('span', {}, ui.post) : null, $('button', { class: 'go', onclick: chk }, 'Check')));
    wrap.solve = () => { inp.value = answerFor(ui); inp.dispatchEvent(new Event('input')); quietly(chk); };
  } else if (t === 'nums') {
    /* KIT.76: a box whose answer is a fraction is drawn as one (top box, bar, bottom box, and a whole box for a mixed number);
       `value` and `click` keep the rest of this widget working on it as on a plain box */
    const fracBox = (acc) => { const sh = [].concat(acc).map(String), mix = sh.some(a => / /.test(a.trim())), f = c => $('input', { class: 'in fbox ' + c });
      const W = mix ? f('whole') : null, N = f('top'), D = f('bot'), el = $('span', { class: 'ctl fwrap', style: 'margin:0' }, ...(W ? [W] : []), $('span', { class: 'fstack' }, N, $('i', { class: 'fbar' }), D));
      return { el, get value() { const w = W?.value || ''; return N.value || D.value ? `${w ? w + ' ' : ''}${N.value}/${D.value}` : w; }, click: () => N.click(),
        set value(v) { const p = fracParts(v, !!W); if (W) W.value = p.w || ''; N.value = p.n || ''; D.value = p.d || ''; } }; };
    const ins = ui.fields.map(([lab, acc]) => [lab, [].concat(acc).some(a => /\//.test(String(a))) ? fracBox(acc) : $('input', { class: 'in', style: 'width:76px' })]);
    wrap.append(...ins.map(([lab, inp]) => $('div', { class: 'ctl' }, $('span', { style: 'min-width:150px' }, lab), inp.el || inp)),
      $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { const k = ui.fields.findIndex(([, acc], i) => !matches(ins[i][1].value || 'x', [].concat(acc))); if (k < 0) pass(ui.fields.map(([, acc], i) => nudge(acc, ins[i][1].value, false)).filter(Boolean).join(' ') || ui.okText); else { const v = ins[k][1].value, f = ui.fields[k]; ins[k][1].click();
        /* OWN.6: each box's slips are by wrong value (its third element), then the box's `miss` reply */
        fail((f[2] && v && slipFor(v, f[2])) || ui.miss?.[k] || (Array.isArray(ui.slips) ? null : ui.slips?.[k]) || `Look again at "${f[0]}".`); } } }, 'Check')));
    wrap.solve = () => { ins.forEach(([, inp], i) => { inp.value = String([].concat(ui.fields[i][1])[0] ?? ''); }); tapOn(wrap.querySelector('button.go')); };
  } else if (t === 'grid') {
    const g = $('div', { class: 'grid2' }, $('div', {}, '×'), $('div', {}, ui.cols[0]), $('div', {}, ui.cols[1])), ins = [];
    ui.rows.forEach((r, i) => { g.append($('div', {}, r)); [0, 1].forEach(j => { const inp = $('input', { placeholder: '?' }); ins.push([inp, ui.cells[i][j]]); g.append(inp); }); });
    wrap.append(g, $('div', { class: 'meta' }, 'Type like 2a^2 or -2ab'), $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { const b = ins.find(([inp, acc]) => !acc.some(a => norm(a) === norm(inp.value))); if (!b) pass(ui.okText || 'Every term times every term.'); else { b[0].focus(); fail('Multiply the row term by the column term, sign included.'); } } }, 'Check')));
  } else if (t === 'multi') {
    const on = new Set(), row = $('div', { class: 'ctl' });
    const btns = new Map();
    /* open point 15 (16 Nov, (4)): the words are shuffled, a new order each time, as pick one's are. The stand-in for tap_words (the
       givens of the question and one decoy, its own ask) is written givens first, so unshuffled the decoy was always last (G4 Q250).
       Lettered or picture options (A, B, C: the shapes' own letters) and plain numbers keep the order they are written in. */
    const keepOrder = ui.items.some(it => ui.pics?.[String(it)]) || ui.items.every(it => /^[A-Z]$/.test(String(it).trim())) || ui.items.every(it => /^-?[\d.,/ ]+$/.test(String(it).trim()));
    (keepOrder ? ui.items : shuffle(ui.items)).forEach(it => { const pic = ui.pics?.[String(it)], b = $('button', { class: 'opt' + (pic ? ' picopt' : ''), style: 'min-width:44px;text-align:center;font-weight:700' }, it); if (pic) putPic(b, pic, row); btns.set(it, b); b.onclick = () => { unWrong(row); on.has(it) ? on.delete(it) : on.add(it); b.classList.toggle('sel'); }; row.append(b); });
    wrap.append(row, $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => { unWrong(row); const extras = [...on].filter(x => !ui.want.includes(x)), extra = extras[0];
      if (extra) { wrongShake(extras.map(x => btns.get(x)).filter(b => b && b.classList.contains('picopt'))); return fail(ui.slips?.[extra]); }   /* the wrong picture options picked shake (KIT.64) */
      if (on.size < ui.want.length) return fail(ui.missText); pass(ui.okText); } }, 'Check')));
    wrap.solve = () => { ui.want.forEach(x => { const b = btns.get(x) || [...btns.entries()].find(([k]) => String(k) === String(x))?.[1]; if (b && !on.has(x)) tapOn(b); }); tapOn(wrap.querySelector('button.go')); };
  } else if (t === 'phrase') { // tap words in the question
    const multi = ui.want.length > 1, on = new Set(); let h = esc(ctx.q.q);
    ui.cands.forEach((c, i) => { h = h.split(esc(c)).join(`<button class="ph" data-i="${i}">${esc(c)}</button>`); });
    const para = $('div', { class: 'phq', html: h });
    const judge = () => { const extra = [...on].find(c => !ui.want.includes(c)); if (extra) return fail(ui.slips?.[extra]); if (on.size < ui.want.length) return fail(ui.missText); pass(ui.okText); };
    para.querySelectorAll('.ph').forEach(b => b.onclick = () => { const c = ui.cands[+b.dataset.i]; if (!multi) { on.clear(); on.add(c); return judge(); } on.has(c) ? on.delete(c) : on.add(c); para.querySelectorAll('.ph').forEach(x => x.classList.toggle('sel', on.has(ui.cands[+x.dataset.i]))); });
    wrap.append($('div', { class: 'meta' }, multi ? 'Tap every one that fits, then Check.' : 'Tap it in the question.'), para);
    if (multi) wrap.append($('div', { class: 'ctl' }, $('button', { class: 'go', onclick: judge }, 'Check')));
  } else if (t === 'tap') { // tap on the picture
    const svg = cueHits(ctx.addHits(ui.hitsHtml)); const multi = !!ui.want, on = new Set();
    const hitEls = id => [...svg.querySelectorAll('[data-hit]')].filter(x => x.dataset.hit === id);
    const judge = () => { if (!multi) return; unWrong(svg); const extras = [...on].filter(x => !ui.want.includes(x)); if (extras.length) { wrongShake(extras.flatMap(hitEls)); return fail(ui.slips?.[extras[0]]); } if (on.size < ui.want.length) return fail(ui.missText); pass(ui.okText); };
    svg.querySelectorAll('[data-hit]').forEach(el => el.addEventListener('click', () => { const id = el.dataset.hit; unWrong(svg);
      if (!multi) { svg.querySelectorAll('[data-hit]').forEach(x => x.classList.toggle('sel', x === el)); if (id === ui.right) return pass(ui.okText); wrongShake(hitEls(id)); return fail(ui.slips?.[id]); }
      on.has(id) ? on.delete(id) : on.add(id); el.classList.toggle('sel'); }));
    wrap.append($('div', { class: 'tapcue' }, 'Tap on the picture' + (multi ? ', then Check' : '')));
    if (multi) wrap.append($('div', { class: 'ctl' }, $('button', { class: 'go', onclick: judge }, 'Check')));
    wrap.solve = () => { (multi ? ui.want : [ui.right]).forEach(id => tapOn(hitEls(id)[0])); if (multi) tapOn(wrap.querySelector('button.go')); };
  } else if (t === 'join') {
    /* Join the dots (Answer types (4a) tap_picture with `join`, 9 Nov): the child draws each cut by tapping the two dots it runs between;
       a line is drawn as soon as its second dot is tapped. With `lines` (default 1) cuts drawn, the set is judged at once:
       right if it is one of the right sets, in any order (`pairs`: any one pair is right, for one cut; `sets`: lists of pairs,
       for two cuts, e.g. quarters). The slips are keyed by a wrong line, its two ids in order: "d1|d4". After a judged try
       the next tap starts again. */
    const svg = cueHits(ctx.addHits(ui.hitsHtml), true), NS = 'http://www.w3.org/2000/svg', need = Math.max(1, +ui.lines || 1);
    const lineG = document.createElementNS(NS, 'g'); lineG.setAttribute('class', 'joinlayer'); svg.insertBefore(lineG, svg.querySelector('.pl2-ring, [data-hit]'));
    const centre = el => { const a = el.dataset.at; if (a) return a.split(',').map(Number); if (el.hasAttribute('cx')) return [+el.getAttribute('cx'), +el.getAttribute('cy')]; const b = el.getBBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
    const key = (a, b) => [a, b].sort((p, q) => String(p).localeCompare(String(q), undefined, { numeric: true })).join('|');
    const sets = (ui.sets || (ui.pairs || []).map(p => [p])).map(S => S.map(p => key(p[0], p[1])));
    let cur = [], drawn = [], judged = false, done = false; const dotIds = new Set([...svg.querySelectorAll('[data-hit]')].map(h => h.dataset.hit));
    const paint = () => svg.querySelectorAll('[data-hit]').forEach(x => x.classList.toggle('sel', cur.includes(x.dataset.hit)));
    const restart = () => { cur = []; drawn = []; judged = false; lineG.innerHTML = ''; fb.className = 'fb'; paint(); };
    svg.querySelectorAll('[data-hit]').forEach(el => el.addEventListener('click', () => {
      if (done) return; if (judged) restart();
      const id = el.dataset.hit; if (cur.includes(id)) return; cur.push(id); paint();
      if (cur.length < 2) return;
      const k2 = key(cur[0], cur[1]); if (drawn.includes(k2)) { cur = []; paint(); return; }   /* the same cut twice is one cut */
      const [p, q] = cur.map(i => centre(svg.querySelector(`[data-hit="${CSS.escape(i)}"]`)));
      const ln = document.createElementNS(NS, 'line'); [['x1', p[0]], ['y1', p[1]], ['x2', q[0]], ['y2', q[1]]].forEach(([k, v]) => ln.setAttribute(k, v)); ln.setAttribute('class', 'joinline'); ln.dataset.k = k2; lineG.append(ln);
      drawn.push(k2); cur = []; paint();
      if (drawn.length < need) return;
      judged = true; const right = sets.some(S => S.length === drawn.length && S.every(k => drawn.includes(k)));
      lineG.querySelectorAll('.joinline').forEach(l => l.classList.add(right ? 'ok' : 'bad'));
      /* once right, the cuts stay and the dots go (9 Nov, G4 796.3 maker): a later part on the same picture (tap the pieces)
         takes its own targets, and a stray tap on a dot can no longer wipe the cuts */
      if (right) { done = true; svg.querySelectorAll('[data-hit]').forEach(h => { if (dotIds.has(h.dataset.hit)) h.remove(); }); return pass(ui.okText); }
      const wrong = drawn.find(k => !sets.some(S => S.includes(k)));
      wrongShake([...lineG.querySelectorAll('.joinline')].filter(l => !sets.some(S => S.includes(l.dataset.k))).concat(wrong ? [] : [...lineG.querySelectorAll('.joinline')]));   /* the wrong cuts shake; a set that is wrong only as a whole shakes all its lines */
      fail((wrong && ui.slips?.[wrong]) || ui.badText || 'Look again: are all the parts the same size?'); }));
    wrap.append($('div', { class: 'tapcue' }, (ui.cue || (need > 1 ? `Draw ${need} cuts: tap the two dots each one joins` : 'Tap the two dots the cut joins'))));   /* `cue`: the question's own words ("Tap where Rohan's ribbon starts and where it ends.") */
    if (need > 1) wrap.append($('div', { class: 'ctl' }, $('button', { class: 'ghost', onclick: restart }, 'Start again')));
    wrap.solve = () => { const S0 = (ui.sets && ui.sets[0]) || (ui.pairs && ui.pairs.length ? [ui.pairs[0]] : []);
      S0.forEach(([a, b]) => [a, b].forEach(id => tapOn(svg.querySelector(`[data-hit="${CSS.escape(String(id))}"]`)))); };
  } else if (t === 'balance') {
    const Fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = (function gg(a, b) { return b ? gg(b, a % b) : Math.abs(a); })(n, d) || 1; return [n / g, d / g]; }, fs = ([n, d]) => d === 1 ? String(n) : `${n}/${d}`;
    let a = Fr(7), b = Fr(-9), c = Fr(16); const eq = $('div', { style: 'font:700 20px ui-monospace,monospace;margin:4px 0' }), log = $('div', { class: 'meta' });
    const show = () => { const bs = b[0] === 0 ? '' : (b[0] < 0 ? ' − ' + fs([-b[0], b[1]]) : ' + ' + fs(b)); eq.textContent = `${(a[0] === 1 && a[1] === 1) ? '' : fs(a)}x${bs} = ${fs(c)}`; };
    const add = k => { b = Fr(b[0] + k * b[1], b[1]); c = Fr(c[0] + k * c[1], c[1]); }, mul = (n, d) => { a = Fr(a[0] * n, a[1] * d); b = Fr(b[0] * n, b[1] * d); c = Fr(c[0] * n, c[1] * d); };
    const act = (l, f) => { f(); log.textContent += (log.textContent ? ' · ' : 'Moves: ') + l; show(); if (a[0] === 1 && a[1] === 1 && b[0] === 0) pass(`x = ${fs(c)}: every move was done to both sides, so they stayed equal.`); };
    show(); wrap.append(eq, $('div', { class: 'ctl' }, ...[['+ 9', () => add(9)], ['− 9', () => add(-9)], ['÷ 7', () => mul(1, 7)], ['× 7', () => mul(7, 1)]].map(([l, f]) => $('button', { class: 'opt', onclick: () => act(l, f) }, l + ' on both sides')),
      $('button', { class: 'ghost', onclick: () => { a = Fr(7); b = Fr(-9); c = Fr(16); log.textContent = ''; show(); fb.className = 'fb'; } }, 'Start again')), log);
  } else return widget0(ui, ok, bad);
  wrap.append(fb); return wrap;
};


/* ===== version-2 items (Writing a question 2.0), played straight from the makers' JSON ===== */
/* the colours a question's data names, as Content Canvas hues (canvas.css [data-hue]: pink 350, gold 95, blue 250, orange 55, violet 295;
   red and green are CC's wrong and correct hues, 25 and 145). A fill takes CC's fill lightness, a line, arrow or word its base;
   a colour the data writes itself (a hex) passes through as the data's own (a records fix, notes 21 P1). Set in style, as an SVG
   attribute does not read var() (4 Dec 2026, the clean-up: no colour literal in the player) */
const CCH = { red: 25, pink: 350, yellow: 95, blue: 250, green: 145, orange: 55, purple: 295 };
const colFill = c => CCH[c] != null ? `oklch(var(--cc-l-fill) var(--cc-c-fill) ${CCH[c]})` : c;
const colInk = c => CCH[c] != null ? `oklch(var(--cc-l-base) var(--cc-c-base) ${CCH[c]})` : c;
const escA = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const actSvg = a => a.do === 'label' ? `<text x="${a.x}" y="${a.y}" font-family="sans-serif" font-size="${a.size || 13}" text-anchor="${a.anchor || 'middle'}" style="fill:${a.color ? colInk(a.color) : 'currentColor'}" font-weight="700">${escA(a.text)}</text>`
  : a.do === 'fill' ? `<path d="${a.d}" style="fill:${colFill(a.color || 'blue')}" fill-opacity="${a.opacity ?? 0.6}" stroke="${a.stroke || 'none'}"${a.stroke ? ' stroke-width="1"' : ''}/>`
  : a.do === 'line' ? `<line x1="${a.x1}" y1="${a.y1}" x2="${a.x2}" y2="${a.y2}" style="stroke:${colInk(a.color || 'red')}" stroke-width="${a.width || 2.5}"${a.dash ? ' stroke-dasharray="6 4"' : ''}/>`
  : a.do === 'arrow' ? arrowSvg(a) : a.do === 'math' ? mathSvg(a) : '';
/* a line of working written on the picture (Vinay, 5 Nov: where there is no model, the picture shows the working move by
   move: "11 × 4 … becomes 44/13 … shown as 3 5/13"). `tex` is plain text with fractions: 44/13, or {11 × 4}/{13} for
   one with an expression on top; (x, y) is the start of the line and the height of the fraction bars. The widths are
   the same estimate the item's author uses to place arrows (MW) */
const MW = (t, sz) => [...String(t)].reduce((w, c) => w + sz * (/\d/.test(c) ? .56 : c === ' ' ? .3 : /[×+−=÷<>]/.test(c) ? .64 : /[()]/.test(c) ? .36 : .56), 0);
window.PBDraw = a => actSvg(a);   /* a question's own picture (question-pictures.js) draws its written working with it */
function mathSvg(a) {
  const sz = +(a.size || 26), fs = sz * .84, y = +a.y, c = a.color ? colInk(a.color) : 'var(--cc-ink)'; let x = +a.x, o = '';
  const t = (tx, xx, yy, f, anc) => `<text x="${xx.toFixed(1)}" y="${yy.toFixed(1)}" font-family="sans-serif" font-size="${f}" text-anchor="${anc}" style="fill:${c}" font-weight="600">${escA(tx)}</text>`;
  const re = /\{([^}]*)\}\/\{([^}]*)\}|(\d+)\/(\d+)/g; let m, at = 0; const s = String(a.tex || '');
  const plain = (tx) => { if (!tx) return; const w = MW(tx, sz);
    /* words are narrower than the width estimate, which left a gap before the next fraction: the run is set to fill
       exactly the estimated width (textLength), so it meets what follows and every arrow placed by the estimate still lands;
       a short unit (cm, kg, m) is left at its own width, as stretching 2–3 letters to the estimate squeezed them together */
    o += t(tx.replace(/ /g, '\u00a0'), x, y + sz * .35, sz, 'start').replace('<text ', /[a-z]{4}/i.test(tx.replace(/[^a-z]/gi, '')) ? `<text textLength="${w.toFixed(1)}" lengthAdjust="spacing" ` : '<text '); x += w; };   /* SVG drops a leading or doubled space; a no-break space keeps it */
  while ((m = re.exec(s))) {
    let pre = s.slice(at, m.index); const mixed = /\d $/.test(pre); if (mixed) pre = pre.slice(0, -1);   /* 3 5/13: the whole number sits against its fraction */
    plain(pre); if (mixed) x += sz * .02; const n = m[1] ?? m[3], d = m[2] ?? m[4], w = Math.max(MW(n, fs), MW(d, fs)) + sz * (mixed ? .36 : .45);   /* a mixed number's bar starts just clear of its whole number (it touched the 7 of 7 2/3) and ends where it did, so the line's width is unchanged */
    o += t(n, x + w / 2, y - sz * .2, fs, 'middle') + `<line x1="${x.toFixed(1)}" y1="${y}" x2="${(x + w).toFixed(1)}" y2="${y}" style="stroke:${c}" stroke-width="3.2" stroke-linecap="round"/>` + t(d, x + w / 2, y + fs * 1.02, fs, 'middle');
    x += w + sz * .12; at = re.lastIndex; }
  plain(s.slice(at)); return `<g>${o}</g>`;
}
/* an arrow from (x1, y1) to (x2, y2), bowed by `bend` (px, + to the left of the way it points): a thing moving on the
   picture, e.g. the 2 of 2/3 going down as the fraction turns over (Vinay, 5 Nov) */
function arrowSvg(a) {
  const x1 = +a.x1, y1 = +a.y1, x2 = +a.x2, y2 = +a.y2, b = +(a.bend || 0), c = colInk(a.color || 'red');
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, l = Math.hypot(x2 - x1, y2 - y1) || 1;
  const cx = mx + b * (y2 - y1) / l, cy = my - b * (x2 - x1) / l, t = Math.atan2(y2 - cy, x2 - cx), h = 11, w = 6;
  const p = (dx, dy) => `${(x2 - h * Math.cos(t) + dx).toFixed(1)},${(y2 - h * Math.sin(t) + dy).toFixed(1)}`;
  return `<path d="M${x1},${y1} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2},${y2}" fill="none" style="stroke:${c}" stroke-width="${a.width || 2.5}" stroke-linecap="round"/>`
    + `<polygon points="${x2},${y2} ${p(w * Math.sin(t), -w * Math.cos(t))} ${p(-w * Math.sin(t), w * Math.cos(t))}" style="fill:${c}"/>`;
}
const PLAN_MS = 4000;   /* the longest the picture waits, hidden, for its frame to be planned (planAll) */
const CC_PLAN_MS = 12000;   /* the same for a CC board (ccGate): its frame is what keeps it still, so it is waited for longer */
/* Q834 (the cut-over's widget gaps: "the middle panel scrolls"): a Playground pane that would scroll its body tightens, first its spacing
   (sx-pg-tight), then its type (sx-pg-tighter), so the controls (Undo, Reset) stay in sight; worked out afresh whenever the pane changes size */
const pgTight = pane => { const b = pane.closest('.sx-body'); if (!b || !pane.isConnected) return; pane.classList.remove('sx-pg-tight', 'sx-pg-tighter');
  const over = () => b.scrollHeight > b.clientHeight + 1; if (!over()) return; pane.classList.add('sx-pg-tight'); if (over()) pane.classList.add('sx-pg-tighter'); };
if (typeof window !== 'undefined' && window.MutationObserver && !window.__pgTightOn) { window.__pgTightOn = true;
  const ro = window.ResizeObserver ? new ResizeObserver(es => es.forEach(e => pgTight(e.target))) : null;
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType !== 1) return; const ps = n.matches('.sx-pg-pane') ? [n] : [...n.querySelectorAll('.sx-pg-pane')];
    ps.forEach(pp => { requestAnimationFrame(() => pgTight(pp)); if (ro) ro.observe(pp); }); }))).observe(document.documentElement, { childList: true, subtree: true }); }
const pgNum = (x, d) => (x != null && isFinite(+x) ? +x : d);
/* A step's first miss shows the move (STEP.24, METHOD.26; Admin, 26 Nov 2026: "The move on the animation only. The answer is not required to
   be shown"): the step's own moves play at once, hushed (models' moves.js writes, numbers, frames and judges nothing), with every move the kit
   marks `tells` left out; a step whose act names its own wrong moves (`after_wrong`, Design's) plays those instead. The method designs are
   read live, once per chapter (GET /api/practice/methods, the Methods page's read); without them every step takes the default. */
const DESIGNS = {};
const chapterOf = it => { const m = /^(CBG\d{2}P\dC\d{2})/.exec(String(([].concat(it.act || [])[0] || {}).method || [].concat(it.method || [])[0] || '')); return m ? m[1] : null; };
const designsFor = ch => !ch ? Promise.resolve({}) : DESIGNS[ch] || (DESIGNS[ch] = fetch('/api/practice/methods?ch=' + encodeURIComponent(ch), { credentials: 'same-origin' })
  .then(r => r.ok ? r.json() : null).then(j => { const o = {}; ((j && j.rows) || []).forEach(r => { if (r.part === 'method_design' && r.body) o[r.ref] = r.body; }); return o; }).catch(() => ({})));
/* the act step a question's step carries out: its acts' steps joined in order, `act_step` counting across them (G4 Q106: S01 A02's 5, then M08 A07's 2nd is 7) */
const actStepOf = (it, s, D) => { const flat = []; [].concat(it.act || []).forEach(a => { const b = D && D[a.method], x = b && b.spec && [].concat(b.spec.acts || []).find(y => y.id === a.id); [].concat((x && x.steps) || []).forEach(st => flat.push(st)); });
  return flat[(+s.act_step || 0) - 1] || null; };
const missMoves = (sc, vf, s, aw) => sc.api.missMoves ? sc.api.missMoves(s.plays, aw) : [];   /* the drawing works them out (models.js missMoves) */
const STAGE = s => ({ comprehend: 'comp', connect: 'conn', comprehendconnect: 'cc', compute: 'calc', check: 'chk', method: 'do', goal: 'goal', trycases: 'try', try: 'try', conjecture: 'conj', convince: 'conv', remember: 'rem', recall: 'rem' })[String(s || '').toLowerCase().replace(/[^a-z]/g, '')] || 'do';
const KN = { knowledge: 'Knowledge', recall: 'Knowledge', procedure: 'Procedure', problem: 'Problem', reasoning: 'Reasoning' };
const lines = it => it.steps?.length ? it.steps : (it.knowledge_show || it.recall_show || []).map(r => ({ ...r, stage: 'remember', reason: r.reason || r.line || r.text || '', picture: r.picture || [], glance: r.glance || r.line || r.reason }));   /* Knowledge lines keep their reason, work, highlight and ties */

/* ===== See it done as cards (5f): the eight checks, as qsandbox/form_gen/check_see.py runs them =====
   seeCheck(it) lists what fails ("check 5: …"), [] when the item's `see` may play. The player plays nothing for a `see` that
   fails (5f: "the player refuses a `see` that fails them and plays nothing else in its place"). */
const SEE_HUES = ['gold', 'azure', 'pink', 'teal', 'grape', 'emphasis'], SEE_FORMS = ['fraction', 'value', 'parts', 'sort', 'picture'];   /* picture (G41): the picture's end state is the answer */
const seeFacts = c => !c || c.find ? [] : [].concat(Array.isArray(c.facts) ? c.facts : c.fact || []).filter(f => f && typeof f === 'object');   /* a card's facts, however written: facts [...], fact {...} or fact [...] */
const seeBuildIds = b => !b || typeof b !== 'object' ? [] : b.form === 'fraction' ? [b.top, b.bottom] : b.form === 'value' ? [b.of]
  : b.form === 'parts' ? (b.parts || []).map(p => p && p.of) : b.form === 'sort' ? (b.groups || []).flatMap(g => (g && g.facts) || []) : b.form === 'picture' ? [].concat(b.of || []) : [];
function seeCheck(it) {
  const out = [], bad = (k, m) => out.push(`check ${k}: ${m}`), see = it && it.see, stem = String((it && it.stem) || '');
  const cards = see && Array.isArray(see.cards) ? see.cards.map(c => (c && typeof c === 'object' ? c : {})) : null;
  if (!cards || !cards.length) return ['check 2: no see.cards'];
  const name = i => `card ${i + 1}`, words = s => String(s || '').split(/\s+/).filter(Boolean), nn = s => String(s ?? '').replace(/\s+/g, '');
  const canon = a => JSON.stringify(a, Object.keys(a).sort());
  /* Practice V2 (a question with an outro; Admin's rules of 2 Dec 2026): See it done opens with the Given card of a word problem (PV-159), which
     names the whole and what is asked and holds no fact, and its find card ends on the answer line (PV-160), said in the story's words. So for a V2
     question the Given card needs no fact or hue, may read the words the next card reads and may ask; and the find card's say is the answer
     line, its length and numbers the story's. A question before V2 is checked as before. */
  const V2 = !!(it && it.outro && typeof it.outro === 'object'), givenAt = V2 && it.intro && it.intro.kind === 'given' && cards.length > 1 && !cards[0].find ? 0 : -1;
  /* 1 */ cards.forEach((c, i) => { if (typeof c.reads !== 'string' || !c.reads.trim()) { if (c.find === true) bad(1, `${name(i)} has no reads`); }   /* a method step that uses nothing from the question lights no words (Admin, 3 Dec 2026) */ else if (!stem.includes(c.reads)) bad(1, `${name(i)} reads "${c.reads}", which is not in the stem`); });
  /* 2 */ if (cards.length < 2) bad(2, `${cards.length} cards (at least 2)`);
  const finds = cards.map((c, i) => (c.find === true ? i : -1)).filter(i => i >= 0);
  if (finds.length !== 1) bad(2, `${finds.length} cards have find (exactly one)`); else if (finds[0] !== cards.length - 1) bad(2, `the find is ${name(finds[0])}, not the last card`);
  const find = cards[cards.length - 1].find === true ? cards[cards.length - 1] : null, b = find && find.build;
  /* 3 */ const owner = {};
  cards.forEach((c, i) => { if (c.find) { if (c.fact || c.facts) bad(3, `${name(i)} is the find and carries a fact`); return; }
    if (c.fact && c.facts) bad(3, `${name(i)} has both fact and facts`);
    const fs = seeFacts(c); if (!fs.length && !c.summary && i !== givenAt) bad(3, `${name(i)} has no fact`);   /* a summary card (E) shows the options together and adds none */
    fs.forEach(f => { if (!f.id || !String(f.n ?? '').trim() || !String(f.words ?? '').trim()) return bad(3, `${name(i)} has a fact without id, n or words`);
      const w = words(f.words).length; if (w < 2 || w > 5) bad(3, `fact ${f.id}: words "${f.words}" are not 2 to 5 words`);
      if (f.id in owner) bad(3, `fact id ${f.id} is used twice`); owner[f.id] = i; }); });
  Object.entries(owner).forEach(([id, i]) => { if (!cards.slice(i + 1).some(c => (c.uses || []).includes(id)) && !seeBuildIds(b).includes(id)) bad(3, `fact ${id} is never used (no later card uses it and build does not)`); });
  /* 4 */ if (find) { if (!b || !SEE_FORMS.includes(b.form)) bad(4, 'the find card\'s build is missing or not fraction, value, parts, sort or picture');
    else { seeBuildIds(b).forEach(id => { if (!(id in owner)) bad(4, `build names ${id}, which is no fact on an earlier card`); });
      if (b.form === 'parts' && !(b.parts || []).length) bad(4, 'build parts is empty'); if (b.form === 'sort' && !(b.groups || []).length) bad(4, 'build sort has no groups'); } }
  cards.forEach((c, i) => (c.uses || []).forEach(id => { if (!(id in owner) || owner[id] >= i) bad(4, `${name(i)} uses ${id}, which is no fact on an earlier card`); }));
  const spans = cards.map((c, i) => (typeof c.reads === 'string' && c.reads && stem.includes(c.reads) ? [stem.indexOf(c.reads), stem.indexOf(c.reads) + c.reads.length, i] : null)).filter(Boolean);
  spans.forEach((x, p) => spans.slice(p + 1).forEach(y => { if (x[2] !== givenAt && y[2] !== givenAt && x[0] < y[1] && y[0] < x[1]) bad(4, `${name(x[2])} and ${name(y[2])} read overlapping words of the stem`); }));
  /* 5 */ const facts = {}; cards.forEach(c => seeFacts(c).forEach(f => { if (f.id) facts[f.id] = f; }));
  const acc = it.accept, hasAcc = Array.isArray(acc) ? acc.some(a => String(a).trim()) : typeof acc === 'string' && !!acc.trim();
  const src = hasAcc ? (Array.isArray(acc) ? acc.map(String).join(' | ') : String(acc)) : String(it.answer ?? '');
  if (b && b.form === 'sort') { const groups = {}; (b.groups || []).forEach(g => { if (g) groups[nn(g.label)] = g; });
    src.split('|').filter(p => p.trim()).forEach(part => { const at = part.indexOf(':'); if (at < 0) return bad(5, `sort answer part "${part.trim()}" has no "label: items"`);
      const lab = part.slice(0, at).trim(), g = groups[nn(lab)]; if (!g) return bad(5, `the answer's group ${lab} is not built`);
      const fs = (g.facts || []).map(id => facts[id]); if (fs.some(f => !f)) return;
      if (fs.some(f => nn(f.n) !== nn(lab))) bad(5, `group ${lab} holds a fact whose n is not ${lab}`);
      const want = part.slice(at + 1).split(';').map(x => x.trim().toLowerCase()).filter(Boolean).sort(), got = fs.map(f => String(f.words).trim().toLowerCase()).sort();
      if (JSON.stringify(want) !== JSON.stringify(got)) bad(5, `group ${lab}: the answer sorts ${want.join('; ')}, the board ${got.join('; ')}`); }); }
  else { const ns = new Set(Object.values(facts).map(f => nn(f.n))), made = new Set();
    if (b && b.form === 'fraction' && facts[b.top] && facts[b.bottom]) made.add(nn(facts[b.top].n) + '/' + nn(facts[b.bottom].n));
    (src.match(/\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g) || []).forEach(t => { t = nn(t); if (!ns.has(t) && !made.has(t)) bad(5, `${t} in the answer is no fact's n and is not built from facts`); }); }
  /* 6 */ const usedH = new Set();   /* SEE.18: the picture's own colour where a part has one, else the next of the list: the order is not checked */
  cards.forEach((c, i) => { if (c.find) { if (c.hue) bad(6, `${name(i)} is the find and has hue ${c.hue} (it is concept)`); return; }
    if (i === givenAt && !c.hue) return;
    if (!SEE_HUES.includes(c.hue)) bad(6, `${name(i)} hue ${c.hue} is not one of ${SEE_HUES.join(', ')}`);
    else if (usedH.has(c.hue)) bad(6, `${name(i)} shares hue ${c.hue} with an earlier card`);
    usedH.add(c.hue); });
  /* 7 */ const steps = [...(it.steps || []), ...(it.kind === 'knowledge' ? it.knowledge_show || [] : [])].filter(s => s && typeof s === 'object');   /* a Knowledge item's moves are its knowledge_show lines' (SEE.39; M02 live review, 24 Nov, G4 Q3) */
  /* the Final answer is a step too (Admin, 24 Nov, M08 garden): where the steps settle some parts (`settled_by_steps`) and the
     child answers the others in Step by step's closing step, the moves of those parts are steps' moves */
  const fin = Array.isArray(it.respond) && steps.length && Array.isArray(it.settled_by_steps) && it.settled_by_steps.length
    ? it.respond.filter((r, j) => r && typeof r === 'object' && !it.settled_by_steps.map(Number).includes(j)).flatMap(r => [].concat(r.plays || [])) : [];
  const moves = new Set([...steps.flatMap(s => [...[].concat(s.plays || []), ...[].concat(s.opens || [])]), ...fin].map(String));
  const acts = new Set(steps.flatMap(s => [...(s.picture || []), ...(s.before || [])].filter(a => a && typeof a === 'object').map(canon)));
  const where = {}, whereA = {}, fig = it.figure, sfig = it.steps_figure, pic = sfig || fig, figShows = !!fig && !!pic && pic.kind === 'vm';   /* the cards' picture (SEE.4), drawn on the question card when the item has a figure */
  cards.forEach((c, i) => { [].concat(c.plays || []).map(String).forEach(m => { const rw = /^([a-z]+):\d+$/.exec(m); if (m !== 'open' && !moves.has(m) && !(rw && moves.has(rw[1]))) bad(7, `${name(i)} plays ${m}, which no step plays`);
      if (m === 'open' && figShows) bad(7, `${name(i)} plays open, but the question card already shows the figure (SEE.4, SEE.10): the card lights it instead`);
      if (m in where) bad(7, `${m} is played on ${name(where[m])} and ${name(i)}`); else where[m] = i; });
    if (c.find && c.build) [].concat(c.plays || []).map(String).filter(m => /^write(:|$)/.test(m)).forEach(m => bad(7, `${name(i)} is the find and plays ${m}: the board builds the answer, so it is not written on the picture too (SEE.14)`));
    (c.picture || []).forEach(a => { const ca = a && typeof a === 'object' ? canon(a) : String(a); if (!acts.has(ca)) bad(7, `${name(i)} draws a picture action no step draws`);
      if (ca in whereA) bad(7, `${name(i)} draws a picture action ${name(whereA[ca])} already draws`); else whereA[ca] = i; }); });
  /* 8 */ cards.forEach((c, i) => { const s = c.say; if (typeof s !== 'string' || !s.trim()) return bad(8, `${name(i)} has no say`);
    const line = V2 && c.find;   /* V2: the find card says the answer line (PV-160) */
    if (!line && words(s).length > 9) bad(8, `${name(i)} say has ${words(s).length} words (at most 9)`);
    if (/\b(why|because)\b/i.test(s) || (s.includes('?') && i !== givenAt)) bad(8, `${name(i)} say has "why", "because" or a question mark`);
    if (c.find && !line && b && typeof b === 'object') { const shown = new Set(), add = v => { v = nn(v); if (v) { shown.add(v); v.split('/').forEach(x => shown.add(x)); } };   /* SEE.21: the last caption gives the answer in words */
      seeBuildIds(b).forEach(id => { if (facts[id]) add(facts[id].n); });
      if (b.form === 'fraction' && facts[b.top] && facts[b.bottom]) shown.add(nn(facts[b.top].n) + '/' + nn(facts[b.bottom].n));
      if (b.form === 'sort') (b.groups || []).forEach(g => { if (g && g.label) add(g.label); });
      const hits = (s.match(/\d+(?:\.\d+)?(?:\s*\/\s*\d+)?/g) || []).map(nn).filter(t => shown.has(t));
      if (hits.length) bad(8, `${name(i)} say shows ${hits.join(', ')}, which the built answer already shows (SEE.21: the answer in words)`); } });
  return out;
}

/* the picture: Step by step and See it done start from steps_figure when there is one, the other forms from figure;
   the actions of every step answered so far are added, and the newest step's draw in */
/* a question's own built-in picture (a number line, a shape cut into equal parts) is drawn by Content Canvas (question-pictures.js,
   QPictures: phase E, 3 Dec 2026); Books draws none of them itself */
/* Dark mode (Vinay, 9 Nov: "it has to be the dark mode"): a question's own picture is drawn in the kit's literal colours
   (white paper, rgb(33,37,41) ink, the oklch ladder of Visual models (4b)). Each literal is mapped to the Content Canvas token it stands
   for, so the picture follows the room's theme like the design team's models do: paper → surface, ink → ink, light lines →
   line, an oklch kit colour → the same hue on the theme's ladder (a fill stays a fill, an edge an edge). An object's own
   colour (a brown roti, a green leaf) is kept; a very dark one is lightened in dark mode only (light-dark()). The original
   attribute stays as the fallback. */
const CCV = { surface: 'var(--p2-paper, var(--cc-surface))', surface2: 'var(--cc-surface2)', ink: 'var(--cc-ink)', body: 'var(--cc-body)', muted: 'var(--cc-muted)', faint: 'var(--cc-faint)', line: 'var(--cc-line)', line2: 'var(--cc-line2)' };
/* the paper a picture is drawn on is the player's own canvas (--p2-paper, 9 Nov): no box shows behind the drawing */
const NEUTRAL = { '#fff': 'surface', '#ffffff': 'surface', white: 'surface', 'rgb(255,255,255)': 'surface', '#fafbff': 'surface', '#fbfbfd': 'surface', '#fffdf7': 'surface',
  '#000': 'ink', '#000000': 'ink', black: 'ink', '#212529': 'ink', 'rgb(33,37,41)': 'ink', '#1d2330': 'ink', '#222': 'ink', '#222222': 'ink', '#333': 'ink', '#333333': 'ink', '#343a40': 'ink', '#3b3f5c': 'ink', '#2b2d42': 'ink',
  '#495057': 'body', '#6d6875': 'muted', '#6c757d': 'muted', '#868e96': 'muted', '#6b7385': 'muted', '#adb5bd': 'faint', '#c9c9d6': 'line2', '#ced4da': 'line2', 'rgb(206,212,218)': 'line2', '#ccc': 'line2', '#cccccc': 'line2',
  '#dee2e6': 'line2', '#ddd': 'line2', '#dddddd': 'line2', '#e9ecef': 'line', '#e4e7ee': 'line', '#f1f3f5': 'surface2', '#f3f5f9': 'surface2', '#f8f9fa': 'surface2' };
const PASTEL = { '#a5d8ff': 250, '#f4a3a8': 15, '#ffe066': 95, '#b2f2bb': 145, '#ffc078': 55, '#d0bfff': 295, '#dbe4ff': 262, '#fff3bf': 95, '#d3f9d8': 145, '#ffd8a8': 55, '#e5dbff': 295, '#fff8e6': 85, '#e3e9ff': 262 };
const lad = (s, h) => `oklch(var(--cc-l-${s}) var(--cc-c-${s}) ${h})`;
const hexRgb = k => { let m = k.match(/^#([0-9a-f]{3})$/); if (m) return [...m[1]].map(c => parseInt(c + c, 16)); m = k.match(/^#([0-9a-f]{6})$/); if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)); m = k.match(/^rgb\((\d+),(\d+),(\d+)\)$/); return m ? [+m[1], +m[2], +m[3]] : null; };
const lum = ([r, g, b]) => [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
function themeColor(c) {
  const k = String(c).trim().toLowerCase().replace(/\s+/g, '');
  if (!k || k === 'none' || k === 'transparent' || k === 'currentcolor' || k.startsWith('var(') || k.startsWith('url(')) return null;
  if (NEUTRAL[k]) return CCV[NEUTRAL[k]];
  if (PASTEL[k] != null) return lad('fill', PASTEL[k]);
  const m = String(c).trim().toLowerCase().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/);
  if (m) { const L = +m[1] / (m[2] ? 100 : 1); return lad(L >= 0.8 ? 'fill' : L >= 0.6 ? 'fill2' : L >= 0.42 ? 'base' : 'edge', +m[4]); }
  const rgb = hexRgb(k);   /* an object's own dark colour (a dark brown outline) would vanish on the dark room: lighten it there only */
  if (rgb && lum(rgb) < 0.06) return `light-dark(${c}, color-mix(in srgb, ${c} 45%, var(--cc-ink)))`   /* the dark room's ink is light */;
  return null;
}
const PIC_CACHE = new Map();
function themePic(html) {
  if (!html || html.indexOf('<svg') < 0) return html;
  if (PIC_CACHE.has(html)) return PIC_CACHE.get(html);
  let out = html;
  try {
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    doc.body.querySelectorAll('svg, svg *').forEach(el => {
      ['fill', 'stroke', 'stop-color', 'color', 'flood-color'].forEach(p => {
        const fromStyle = el.style && el.style.getPropertyValue(p), v = fromStyle || el.getAttribute(p);
        if (!v) return; const t = themeColor(v); if (t) el.style.setProperty(p, t);
      });
    });
    out = doc.body.innerHTML;
  } catch (e) { out = html; }
  if (PIC_CACHE.size > 400) PIC_CACHE.clear();
  PIC_CACHE.set(html, out); return out;
}
/* the room's theme: the nearest data-theme above the player (the site's body), else the system's; the player is a Content
   Canvas root (.cc-theme) so the design team's answer components and models inside it take the same theme */
const CANVAS_W = (() => { try { const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cc-design-width')); return v > 0 ? v : 924; } catch (e) { return 924; } })();   /* read once from the tokens where a page sets them; else Content Canvas 2.1.0's 924 */
function followTheme(host) {
  host.classList.add('cc-theme');
  const sys = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  const anc = () => (host.parentElement && host.parentElement.closest ? host.parentElement.closest('[data-theme]') : null);
  const apply = () => { const a = anc(), v = a && a.getAttribute('data-theme'), t = v === 'dark' || v === 'light' ? v : (sys && sys.matches ? 'dark' : 'light'); if (host.getAttribute('data-theme') !== t) host.setAttribute('data-theme', t); host.style.colorScheme = t; };
  apply();
  if (!host.__themeObs) { const a = anc(); if (a && window.MutationObserver) { host.__themeObs = new MutationObserver(apply); host.__themeObs.observe(a, { attributes: true, attributeFilter: ['data-theme'] }); } else if (sys && sys.addEventListener) { host.__themeObs = true; sys.addEventListener('change', apply); } }
}
/* a picture option's picture: drawn markup, or a built-in scene or model drawn with no actions */
function optFig(f) { return themePic(optFig0(f)); }
function optFig0(f) {
  if (f.svg_markup) return f.svg_markup.replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height|class)="[^"]*"/g, '')} class="fig">`);
  if (window.QPictures?.has(f.kind)) return window.QPictures.safe(f, [], Infinity);   /* a built-in shape, a number line or an older scene, on Content Canvas */
  if (isVmPic(f)) return `<span class="meta">${escA(f.description || 'Visual model ' + ((f.vm || f).model || ''))}</span>`;   /* a model still where no scene can be mounted (putPic mounts it) */
  return `<span class="fb bad">Picture missing: ${escA(f.description || f.kind || 'no drawing')}</span>`;
}
function picture(...a) { return themePic(picture0(...a)); }
/* a label is words when it has two words, or one of four letters or more ("halves", "TO MAKE", "P: through the middle");
   a mark is a letter, a number, a fraction or a short unit ("P", "3", "1/4", "km") */
const isWords = t => { const s = String(t ?? ''); return (s.match(/[a-z]{2,}/gi) || []).length >= 2 || /[a-z]{4,}/i.test(s); };
/* Step by step and See it done draw the question's own picture at the size On your own draws it (Vinay, 9 Nov: "the image
   also needs to get back to the same size as what you have on your own, so that all the animations … are visible more
   cleanly"). A steps picture made wider for notes beside the drawing (580 against 300) is framed to the drawing: the
   drawing's extent, every step's marks included, and the On your own frame where that is wider. Measured once per item. */
const FRAME = new Map();
/* what is drawn in a picture, in its own units: every visible mark, its tap targets and the paper left out (a mark as large as the
   picture's first frame, svg.__vb0); `words` false also leaves out text in words (a drawn picture's notes, which KIT.56 frames out) */
function visBoxOf(svg, words = true) { const inv = svg && svg.getScreenCTM() && svg.getScreenCTM().inverse(); if (!inv) return null; let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const seen = el => { for (let e = el; e && e !== svg; e = e.parentNode) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity === 0) return false; } return true; };
  svg.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text,image,use').forEach(el => { if (/vm-hit|vm-answer/.test(el.getAttribute('class') || '') || el.closest('defs,marker,clipPath,mask') || !seen(el)) return;
    if (!words && el.tagName.toLowerCase() === 'text' && isWords(el.textContent)) return;
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return; const vb0 = svg.__vb0;
    const p = new DOMPoint(r.left, r.top).matrixTransform(inv), q = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
    if (vb0 && q.x - p.x >= vb0[2] * 0.98 && q.y - p.y >= vb0[3] * 0.98) return;   /* the paper */
    x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, q.x); y2 = Math.max(y2, q.y); });
  return isFinite(x1) ? { x: x1, y: y1, width: x2 - x1, height: y2 - y1 } : null; }

function stepsFrame(it) {
  const f = it.steps_figure || it.figure; if (!f || !f.svg_markup) return null;
  const key = (it.item_id || '') + '|' + (it.stem || ''); if (FRAME.has(key)) return FRAME.get(key);
  const vbOf = m => { const x = String(m || '').match(/viewBox="([^"]+)"/); return x ? x[1].trim().split(/[\s,]+/).map(Number) : null; };
  const sv = vbOf(f.svg_markup), fv = it.figure && it.figure.svg_markup && f !== it.figure ? vbOf(it.figure.svg_markup) : null;
  let out = null;
  try {
    const box = document.createElement('div'); box.style.cssText = 'position:fixed;left:-10000px;top:0;width:800px;visibility:hidden';
    box.innerHTML = picture0(it, lines(it).length, true); document.body.append(box);
    const svg = box.querySelector('svg'); svg.setAttribute('width', sv[2]); svg.setAttribute('height', sv[3]);
    const inv = svg.getScreenCTM().inverse(); let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    svg.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text,image').forEach(el => {
      if (el.tagName.toLowerCase() === 'text' && isWords(el.textContent)) return;   /* notes in words beside the drawing */
      const r = el.getBoundingClientRect(); if (!r.width && !r.height) return;
      const p = new DOMPoint(r.left, r.top).matrixTransform(inv), q = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
      if (q.x - p.x > sv[2] * 0.9 && q.y - p.y > sv[3] * 0.9) return;   /* the paper, or a dim over everything */
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, q.x); y2 = Math.max(y2, q.y); });
    box.remove();
    if (isFinite(x1)) {
      const pad = 12; let b = [x1 - pad, y1 - pad, x2 + pad, y2 + pad];
      if (fv) b = [Math.min(b[0], fv[0]), Math.min(b[1], fv[1]), Math.max(b[2], fv[0] + fv[2]), Math.max(b[3], fv[1] + fv[3])];
      b = [Math.max(b[0], sv[0]), Math.max(b[1], sv[1]), Math.min(b[2], sv[0] + sv[2]), Math.min(b[3], sv[1] + sv[3])];
      if (b[2] - b[0] < sv[2] * 0.9) out = [b[0], b[1], b[2] - b[0], b[3] - b[1]].map(v => +v.toFixed(1));   /* only when it is narrower */
    }
  } catch (e) { out = null; }
  FRAME.set(key, out); return out;
}
function picture0(it, upto, forSteps = true, tint = null, opening = false, partial = Infinity) {
  const f = (forSteps && it.steps_figure) || it.figure;
  if (f && f.kind === 'vm') return '<div class="meta" style="padding:30px 12px;text-align:center">Visual model ' + escA(f.model) + '</div>';   /* drawn by vmScene, in mount */
  if (!f) return '<div class="meta" style="padding:30px 12px;text-align:center">The question has no picture.</div>';
  const L = forSteps ? lines(it) : []; const acts = [], fresh = []; let freshFrom = Infinity;
  /* Visual models (4b): a step's `before` actions are drawn when it opens (the cut a child then counts), its `picture` once answered */
  const tag = k => a => tint && !a.keep ? { ...a, color: tint(k) } : a;   /* `keep`: a colour that means something (a shaded part, a cleared one) is not tinted */
  /* the words are the steps' (Vinay, 9 Nov: "whatever text is required needs to be written either step by step, on the
     right-hand side, or in the See it done as well"): on a question's own picture the steps draw marks only (letters,
     numbers, fractions, units, cut lines, arrows, shading, written working); a label in words is left to the step card */
  const keep = a => !(forSteps && f.svg_markup && ((a.do === 'label' && isWords(a.text)) || (a.do === 'math' && isWords(a.tex))));   /* written working stays when it is numbers and signs (11 × 4 = 44); in words it is the step's */
  for (let k = 0; k < Math.min(upto, L.length); k++) { const last = k === upto - 1; if (last) freshFrom = acts.length;
    /* A14 (5 Nov): a `before` action with `focus` (a dim over the other parts, an outline) shows only while its step is open */
    /* one arrow at a time (Vinay, 9 Nov, G4 Q176: "I thought that too many arrows would not be shown"; KIT.69): an
       arrow is the step's own pointer, so it leaves when the next step opens; results (a crease, a fill, a number) stay */
    const now = a => last || a.do !== 'arrow';
    acts.push(...(L[k].before || []).filter(a => !a.focus).filter(keep).filter(now).map(tag(k)), ...(L[k].picture || []).slice(0, last ? partial : Infinity).filter(keep).filter(now).map(tag(k)));
    if (last && partial < Infinity) freshFrom = acts.length - 1; }
  if (opening && L[upto]?.before) { freshFrom = Math.min(freshFrom, acts.length); acts.push(...L[upto].before.filter(keep)); }
  if (window.QPictures?.has(f.kind)) return window.QPictures.safe(f.kind === 'bar' ? { ...f, _fit: L.some(x => [...(x.before || []), ...(x.picture || [])].some(a => a.do === 'fit')) } : f, acts, freshFrom);   /* a built-in shape, a number line or an older scene (bar, area, bar model), on Content Canvas (question-pictures.js); a bar keeps one place in every frame when some step fits a size */
  const base = f.svg_markup || '<svg viewBox="0 0 360 200" xmlns="http://www.w3.org/2000/svg"></svg>';
  const add = acts.map((a, i) => i >= freshFrom ? `<g class="enter">${actSvg(a)}</g>` : actSvg(a)).join('');
  return base.replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height|class)="[^"]*"/g, '')} class="fig">`).replace(/<\/svg>\s*$/, add + '</svg>');
}

/* KIT.75: the keys of the on-screen keypad (nothing is typed on the physical keyboard) */
const DIG = '1234567890'.split('');
function keysOf(inp) {
  if (inp.keys) return inp.keys;
  if (inp.type === 'fraction_pad') return [...DIG, '/', ' '];
  /* KIT.75/KIT.76 (9 Nov): labelled boxes with a fraction box draw it as top, bar, bottom; their keypad shows a point or a
     minus only when some box's answer has one (a G4 child has no decimals or negatives) */
  if (inp.type === 'several' && (inp.fields || []).some(f => [].concat(f[1]).some(a => /\//.test(String(a))))) {
    const acc = (inp.fields || []).flatMap(f => [].concat(f[1]).map(String));
    return [...DIG, ...(acc.some(a => a.includes('.')) ? ['.'] : []), ...(acc.some(a => /^[-−]/.test(a.trim())) ? ['−'] : [])];
  }
  /* a number pad shows a point or a minus only when an accepted answer has one (open point #14, Hithesh 16 Nov: the pad
     showed '.' and '−' on whole-number answers); an input with no accept list keeps both */
  const acc = [].concat(inp.accept == null ? [] : inp.accept).flat().map(String);
  if (['numpad', 'keypad'].includes(inp.type) && acc.length)
    return [...DIG, ...(acc.some(a => a.includes('.')) ? ['.'] : []), ...(acc.some(a => /^[-−]/.test(a.trim())) ? ['−'] : [])];
  return [...DIG, '.', '−'];
}
/* Answer types (4a) → the player's widgets */
/* the player and the answer's own verdict bar say "Not quite" themselves, so a record's reply that opens with it is said without it
   (B256; G4 Q771 read "Not quite. Not quite. Read again: …") */
const NOT_QUITE = /^\s*not quite\b[.,!:;]*\s*/i;
const saidOnce = inp => { if (!inp || typeof inp !== 'object') return inp; const cut = s => typeof s === 'string' ? s.replace(NOT_QUITE, '') || s : s, out = Object.assign({}, inp);
  if (inp.miss != null) out.miss = cut(inp.miss);
  if (inp.slips && typeof inp.slips === 'object' && !Array.isArray(inp.slips)) out.slips = Object.fromEntries(Object.entries(inp.slips).map(([k, v]) => [k, cut(v)]));
  if (Array.isArray(inp.options)) out.options = inp.options.map(o => Array.isArray(o) && o.length > 3 && o[1] !== 1 ? Object.assign(o.slice(), { 3: cut(o[3]) }) : o);
  return out; };
function uiOf(given, it, own) {
  const inp = saidOnce(given);
  if (!inp) return { t: 'num', accept: [it.answer] };
  const t = inp.type, reply = o => o[3] ?? o[2];
  /* KIT.76 (Vinay, 4 Nov): a fraction is built the way it is written: a box on top, a bar, a box below; a whole-number
     box in front whenever the chapter has taught mixed numbers; the unit printed beside it, never keyed */
  if (t === 'fraction_pad') { const acc = inp.accept || [it.answer, ...(it.accept || [])];   /* the whole-number box only when a mixed number is expected (Vinay, 4 Nov) */
    return { t: 'frac', accept: acc, slips: inp.slips, missText: inp.miss || null, mixed: inp.form ? inp.form === 'mixed' : mixRe.test(String(acc[0] ?? '')), unit: inp.unit || it.unit, exact: !!inp.exact, also: inp.also, boxSay: boxSayOf(it, acc), boxNames: boxNamesOf(it), own: !!own, ...(inp.rule && typeof inp.rule === 'object' ? { rule: inp.rule } : {}) }; }
  if (['numpad', 'fraction_pad', 'keypad', 'word'].includes(t)) return { t: 'num', accept: inp.accept || [it.answer, ...(it.accept || [])], slips: inp.slips, keys: keysOf(inp), wide: t === 'keypad', post: inp.unit || null, missText: inp.miss || null, exact: !!inp.exact, also: inp.also, alsoOf: inp.also_multiple_of ? +inp.also_multiple_of : null, alsoNote: inp.also_note || null, ...(inp.rule && typeof inp.rule === 'object' ? { rule: inp.rule } : {}) };
  if (t === 'pick_each') return { t: 'pick', blanks: inp.blanks, slips: inp.slips };
  if (t === 'test_case' && (inp.keys || []).includes('/')) return { t: 'frac', re: inp.pattern, example: inp.example || it.answer, slipRe: Array.isArray(inp.slips) ? inp.slips : Object.entries(inp.slips || {}), mixed: /\s|\\s/.test(inp.pattern || ''), unit: inp.unit };   /* KIT.76: a fraction is built in the boxes, then matched against the pattern */
  if (t === 'test_case') return { t: 'num', keys: keysOf(inp), re: inp.pattern, example: inp.example || it.answer, slipRe: Array.isArray(inp.slips) ? inp.slips : Object.entries(inp.slips || {}) };
  if (t === 'several') return { t: 'nums', fields: inp.fields, slips: inp.slips, miss: inp.miss, keys: keysOf(inp) };
  if (t === 'number_line') return { t: 'line', from: +inp.from, to: +inp.to, d: +inp.divisions || 1, accept: inp.accept || [it.answer], slips: inp.slips };
  if (t === 'choose' || t === 'buttons') { const o = inp.options || it.options; return { t: 'choice', opts: o.map(x => [x[0], x[1], reply(x), x[4] && typeof x[4] === 'object' ? vmOptOf(x[4], it, x[0]) : null]) }; }
  if (t === 'reason') return { t: 'why', opts: inp.options.map(x => [x[0], x[1], reply(x)]) };
  /* KIT.102 (9 Nov): pick every one may draw each choice's picture, as pick one does: an option [label, …, …, …, picture] in
     the input's or the item's `options` gives that label its picture */
  if (t === 'choose_many') { const pics = {}; (inp.options || it.options || []).forEach(x => { if (Array.isArray(x) && x[4] && typeof x[4] === 'object') pics[String(x[0])] = vmOptOf(x[4], it, x[0]); });
    return { t: 'multi', items: inp.items, want: inp.want, slips: inp.slips, missText: inp.missText, pics }; }
  if (t === 'shade') return { t: 'shade', n: inp.n, want: inp.want, badText: inp.badText };
  if (t === 'slide_model') return { t: 'num', accept: [].concat(inp.accept).map(String) };   /* no picture to slide: the number, typed */
  if (t === 'tap_model') return { t: 'tapm', select: inp.select || 'pieces', accept: inp.accept, slips: inp.slips || {}, missText: inp.miss, within: inp.within ? inp.within.map(String) : null };
  if (t === 'tap_picture') return { t: inp.join ? 'join' : 'tap', hitsHtml: (inp.targets || []).map(g => String(g.shape).replace(/^<(\w+)/, `<$1 class="hit" data-hit="${escA(g.id)}"${g.at ? ` data-at="${escA([].concat(g.at).join(','))}"` : ''}`)).join(''), right: inp.right, want: inp.want, pairs: inp.pairs, sets: inp.sets, lines: inp.lines, cue: inp.cue, slips: inp.slips, missText: inp.missText, okText: inp.okText, badText: inp.badText };
  if (t === 'tap_words') return { t: 'phrase', cands: inp.phrases, want: inp.want, slips: inp.slips, missText: inp.missText };
  if (t === 'place_value') return { t: 'pv', cols: inp.cols, right: inp.right, slips: inp.slips || [] };
  if (t === 'order') return { t: 'order', items: inp.items, badText: inp.badText };
  if (t === 'sort') return { t: 'venn', items: inp.items, sets: inp.sets, hints: inp.hints || {} };
  /* Match pairs (KIT.74, 17 Nov): pieces to their wholes, each tile the piece's or the whole's own picture from the item's MO-08 scene, at one
     scale on its grid; items [[left, right], …], right in its order; a right tile may take several left ones */
  if (t === 'match') { const th = (() => { const f = vmFig(it); try { return f && window.VModels && VModels.thumbs ? VModels.thumbs(f) : {};   /* each piece's and whole's own picture, from the drawing that draws them (models.js thumbs) */ } catch (e) { return {}; } })();
    const vals = (vmFig(it) || {}).values || {}, says = {}; [].concat(vals.pieces || (vals.piece ? [vals.piece] : [])).forEach(p => { if (p && p.label != null) says[String(p.label)] = p.says; });
    const left = [...new Set((inp.items || []).map(x => String(x[0])))], right = (inp.right || [...new Set((inp.items || []).map(x => String(x[1])))]).map(String);
    const lt = inp.left_text || {}, rt = inp.right_text || {};
    return { t: 'match', items: inp.items, hints: inp.hints || {}, leftHead: inp.left_head, rightHead: inp.right_head,
      left: left.map(k => ({ key: k, text: lt[k] != null ? lt[k] : k + (says[k] ? ' is ' + says[k][0] + '/' + says[k][1] : ''), svg: inp.pictures === false ? null : th[k] || null })),
      right: right.map(k => ({ key: k, text: rt[k] != null ? rt[k] : k, svg: inp.pictures === false ? null : th[k] || null })) }; }
  if (t === 'table_fill') return { t: 'grid', rows: inp.rows, cols: inp.cols, cells: inp.cells };
  if (t === 'balance') return { t: 'bal2', a: inp.a, b: inp.b, c: inp.c, moves: inp.moves };
  if (t === 'tiles') return { t: 'chips', lead: inp.lead, slots: inp.slots, between: inp.between, chips: inp.tiles, answers: inp.answers, slips: inp.slips, badText: inp.badText };
  if (t === 'build') return { t: 'tri', first: inp.first || [3, 4, 5] };
  if (t === 'gain_loss') { const m = String(it.answer || '').match(/([\d.]+)\s*%?\s*(gain|profit|loss)/i); return { t: 'gl2', direction: inp.direction ? (/loss/i.test(inp.direction) ? 'Loss' : 'Gain') : (m && /loss/i.test(m[2]) ? 'Loss' : 'Gain'), accept: inp.accept || (m ? [m[1]] : []), slips: inp.slips }; }
  return { t: 'num', accept: inp.accept || [it.answer] };
}
const rawSeq = it => { const r = it.respond; if (Array.isArray(r)) return r; const then = r?.then || r?.show_why || r?.evidence || r?.followup || it.respond_why || it.show_why; return then ? [r, ...[].concat(then)] : [r]; };
/* KIT.55 (Hithesh, 18 Nov 2026: "equal pieces in the cake is a part A and pieces with cherries is a part B"): a question whose
   one answer is two or more labelled boxes (`several`) is played as parts, one box a part, each judged on its own with its
   own slips and its own miss; a fraction stays whole in its part (its top and bottom are never split) */
const splitBoxes = x => {
  if (!x || x.type !== 'several' || !Array.isArray(x.fields) || x.fields.length < 2 || !x.fields.every(f => Array.isArray(f) && String(f[0] || '').trim())) return [x];
  return x.fields.map((f, k) => { const acc = [].concat(f[1]).map(String), fr = acc.some(a => /\//.test(a));
    return { type: fr ? 'fraction_pad' : 'numpad', label: String(f[0]).trim(), accept: acc, ...(f[2] && typeof f[2] === 'object' ? { slips: f[2] } : {}),
      ...(Array.isArray(x.miss) ? (x.miss[k] ? { miss: x.miss[k] } : {}) : x.miss ? { miss: x.miss } : {}), from_several: true }; });
};
const ownSeq = it => { const r = rawSeq(it); return r.filter(Boolean).length === 1 ? r.flatMap(splitBoxes) : r; };
/* STEP.52 (Admin, 15 Dec 2026, G4 Q827): Step by step's last step is called Final answer only where the child gives On your own's
   answer in it: a value On your own accepts, in any form (1/4, one-fourth, "1 of the 4 equal pieces", "4 marbles", a figure's
   letter in On your own's sentence), or, shown with no input, says it. A last step that checks the answer or looks back on what the
   steps found ("Put the groups back…", "Tinku said 2/6… What does that tell us?") is called Look back. qsandbox/form_gen/cc_check.py
   (`close_gives_own`) reads it the same way */
const LOOK_BACK = 'Look back';
const closeGivesOwn = it => {
  const steps = (it && it.steps || []).filter(s => s && typeof s === 'object'), last = steps[steps.length - 1]; if (!last) return true;
  const W = { 'half': '1/2', 'one-half': '1/2', 'a half': '1/2', 'quarter': '1/4', 'a quarter': '1/4', 'one-quarter': '1/4', 'one-third': '1/3', 'one-fourth': '1/4', 'one-fifth': '1/5', 'one-sixth': '1/6', 'one-seventh': '1/7', 'one-eighth': '1/8', 'one-ninth': '1/9', 'one-tenth': '1/10', 'one-eleventh': '1/11', 'one-twelfth': '1/12' };
  const norm = s => { let t = String(s).replace(/\s+/g, ' ').trim().toLowerCase().replace(/\.$/, '');
    t = t.replace(/\b(\d+) (?:of the|out of) (\d+)\b[a-z ]*$/, '$1/$2'); t = W[t] || t;
    const m = t.match(/^(\d+(?:\/\d+)?)(?: [a-z ]+)?$/); return m ? m[1] : t; };
  const texts = inp => { if (!inp) return []; const r = (inp.options || []).filter(o => Array.isArray(o) ? o[1] === 1 || o[1] === true : o && o.right).map(o => String(Array.isArray(o) ? o[0] : o.text));
    if (r.length) return r; const a = inp.accept; return [].concat(a == null ? [] : a).map(String).concat(inp.answer != null ? [String(inp.answer)] : []); };
  const toks = t => new Set(String(t).replace(/\b(\d+) (?:of the|out of) (\d+)\b/g, '$1/$2').match(/\d+\/\d+|\d+|\b[A-Z]\b/g) || []);
  const short = x => /^[A-Z]$/.test(x.trim()) ? x.trim() : (/^\d+(\/\d+)?$/.test(norm(x)) ? norm(x) : null);
  const O = rawSeq(it).filter(Boolean).flatMap(texts); if (!O.length) return true;
  const inp = last.input;
  if (!inp) { const say = String(last.ask || ''); return O.every(o => norm(say).includes(norm(o)) || (short(o) && /^(\d+(\/\d+)?|[A-Z])$/.test(o.trim()) && toks(say).has(o.trim()))); }
  const L = texts(inp), on = new Set(O.map(norm));
  if (L.some(x => on.has(norm(x)))) return true;
  const ot = new Set(O.flatMap(o => [...toks(o)]));
  /* a right answer that states every one of On your own's answers: each inside it, a short one (a number, a letter) as its token (G4 Q37) */
  const SH = /^(\d+(\/\d+)?|[A-Z])$/, isShort = o => SH.test(o.trim()) || SH.test(norm(o)),
    states = x => O.every(o => isShort(o) ? toks(x).has(SH.test(o.trim()) ? o.trim() : norm(o)) : norm(x).includes(norm(o)));
  if (O.some(o => !isShort(o)) && L.some(states)) return true;   /* only where On your own answers in a sentence: a count alone is not stated by "6 groups of 3 make 18" */
  return L.some(x => { const k = short(x); return !!k && ot.has(k); }); };

/* KIT.55 (Hithesh, 18 Nov 2026): a question in parts is a list of folding parts (an accordion), one open at a time, so the
   middle never scrolls. Every part's row keeps its letter, its own words on one line and its state (✓ right, ✕ wrong,
   at rest while it waits for an earlier picture part); only the open part shows its answer. A tap on a closed part's row
   opens it and closes the other; a part that comes right opens the next part still open, after a moment. Works on any
   list of `.part` rows (On your own, Step by step's Final answer, See it done's closing frame): the rows keep their own
   state, the fold only reads it. */
function foldParts(list, o = {}) {
  const rows = [...list.children].filter(r => r.classList && r.classList.contains('part'));
  if (rows.length < 2) return null;
  let cur = 0, hold = null;
  const st = i => rows[i].dataset.state || 'open';
  /* KIT.55 v8 (Admin, 14 Dec 2026, G4 Q920: "Questions a and b needs to be collapsed, it should open based on what is getting
     answered"): a part comes on screen only once the part before it is answered: right (done), or, where the host holds parts
     shut until the earlier ones are judged (canOpen, C34), judged by a Check. Until then its row is not drawn at all, not even
     its head, so the child sees (a) alone, then (a) and (b), and so on. Every form that folds parts plays it: On your own, Step
     by step's Final answer, See it done's closing frame */
  const answered = i => i === 0 || rows.slice(0, i).every((r, k) => st(k) === 'done') || (!!o.canOpen && st(i) !== 'wait' && o.canOpen(i));
  const can = i => answered(i) && st(i) !== 'wait' && (!o.canOpen || i === cur || o.canOpen(i));   /* canOpen (C34): a host may hold a part shut until the earlier ones are judged */
  /* each row: its head (letter, words, state) is the toggle; everything under it folds away in one body */
  rows.forEach((r, i) => {
    let head = r.querySelector(':scope > .part-head');
    if (!head) { head = $('div', { class: 'part-head' }); r.prepend(head); }
    const body = $('div', { class: 'part-body' }), inner = $('div', { class: 'part-inner' });
    [...r.childNodes].filter(n => n !== head).forEach(n => inner.append(n)); body.append(inner); r.append(body);
    head.setAttribute('role', 'button'); head.tabIndex = 0;
    head.addEventListener('click', () => go(i, true));
    head.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(i, true); } });
  });
  const was = rows.map((r, i) => st(i));
  /* the open part's body shows what spills past it (a keypad's shadow, an option's ring) once it has opened */
  let settle = null;
  const sync = () => rows.forEach((r, i) => { const on = i === cur, h = r.querySelector(':scope > .part-head');
    const later = !answered(i); if (r.hidden !== later) { r.hidden = later; if (later) r.dataset.later = '1'; else delete r.dataset.later; }   /* KIT.55 v8: not yet on screen */
    if (!on) r.classList.remove('settled'); else if (!r.classList.contains('settled')) { clearTimeout(settle); settle = setTimeout(() => { if (r.classList.contains('on')) r.classList.add('settled'); }, 240); }
    r.classList.toggle('on', on);
    h.setAttribute('aria-expanded', on ? 'true' : 'false'); h.setAttribute('aria-disabled', can(i) ? 'false' : 'true'); });
  function go(i, user) { if (i < 0 || i >= rows.length || !can(i)) return; clearTimeout(hold);
    if (i === cur) return; cur = i; sync(); if (o.onTab) o.onTab(i, !!user); }
  const nextOpen = from => { for (let k = 1; k < rows.length; k++) { const j = (from + k) % rows.length; if (st(j) === 'open') return j; } return -1; };
  list.classList.add('folded');
  if (window.MutationObserver) new MutationObserver(() => {
    const now = rows.map((r, i) => st(i)); sync();
    if (now[cur] === 'done' && was[cur] !== 'done') { const from = cur; clearTimeout(hold);
      hold = setTimeout(() => { const j = nextOpen(from); if (j >= 0 && cur === from) go(j, false); }, o.after == null ? 900 : o.after); }
    now.forEach((v, i) => { was[i] = v; });
  }).observe(list, { subtree: true, attributes: true, attributeFilter: ['data-state'] });
  const first = rows.findIndex((r, i) => st(i) === 'open'); cur = first < 0 ? 0 : first; sync();
  rows[cur].classList.add('settled');
  return { go, sync, get cur() { return cur; } };
}
/* A chain (G4 Q872, Admin, 15 Dec 2026: "3/5 = box by box = box by box = box by box"; item.own_chain): a question that asks
   for several names of one fraction shows its parts as one row, "3/5 = □/□ = □/□ = □/□", not as rows (a), (b), (c). The child
   fills any of the boxes, in any order, and one Check judges every fraction filled: a right one turns green and stays, a wrong
   one turns red with its own reply, an empty one is not marked. Every name must differ from the others ("Write a different
   fraction here"). The parts keep their own inputs and replies; only their layout changes, so there is no folding (KIT.55 is
   for parts that ask different things). One keypad serves the row: the part in hand shows its pad, beside the row where it
   fits and under it in a narrow column, so neither On your own nor Step by step's column scrolls. Parts a step already found
   (Step by step's "The rest") stand in the row filled, green. */
function chainParts(list, rows, o = {}) {
  if (!list || !rows.length) return null;
  list.classList.add('chain');
  const head = o.ask ? $('div', { class: 'chain-head' }, $('span', { class: 'part-ask' }, String(o.ask))) : null;
  const row = $('div', { class: 'chain-row' });
  String(o.first || '').split('=').map(x => x.trim()).filter(Boolean).forEach((f, i) => {   /* a chain may start from more than one given name: 1/3 = 2/6 = □ */
    if (i) row.append($('span', { class: 'chain-eq' }, '='));
    row.append($('span', { class: 'chain-first' }, f)); });
  const all = [...rows].sort((a, b) => a.j - b.j);
  all.forEach(r => { row.append($('span', { class: 'chain-eq', 'aria-hidden': 'true' }, '='));
    if (r.row) { r.row.classList.add('chain-part'); row.append(r.row); }
    else { const [n, d] = String(r.value || '').split('/'); const s = $('span', { class: 'chain-got', 'data-v': 'ok', 'aria-label': String(r.value || '') }, $('span', {}, n || ''), $('i'), $('span', {}, d || '')); r.el = s; row.append(s); } });
  if (head) list.append(head);
  list.append(row);
  tex(list);
  /* each part keeps its own keypad (the fraction boxes redraw it on every tap); the open one is placed beside the row, or under
     it in a narrow column, by the stylesheet. The part in hand is the one last tapped, else the first not yet right */
  const live = all.filter(r => r.row);
  let hand = null;
  const sync = () => {
    if (!hand || hand.row.dataset.state === 'done') hand = live.find(r => r.row.dataset.state !== 'done') || null;
    live.forEach(r => r.row.classList.toggle('hand', r === hand));
  };
  /* a wrong fraction keeps its red look (the parts' letter pills, which carry the ✕ elsewhere, are not drawn in a chain) until the
     child taps it again */
  const take = e => { const el = e.target.closest && e.target.closest('.chain-part'); const r = live.find(x => x.row === el); if (r) { r.row.classList.remove('chain-bad'); hand = r; sync(); } };
  row.addEventListener('pointerdown', take, true); row.addEventListener('focusin', take, true);
  sync();
  /* the fraction a part shows now ("6/10"), from its boxes */
  const valueOf = r => { const b = [...r.row.querySelectorAll('.at-fl-box')].map(x => String(x.value || '').trim()); return b.length === 2 && b[0] && b[1] ? b[0] + '/' + b[1] : ''; };
  const api = {
    sync,
    /* the reply when a part repeats a name the row already has, else null; judged with the boxes (chainDup), so a repeat is an
       ordinary wrong answer: it keeps its digits and its red until the child changes it (fresh check of G4 Q872, 15 Dec) */
    dup(partRow, typed) { const me = live.find(r => r.row === partRow); if (!me) return null; const v = typed != null ? String(typed).replace(/\s+/g, '') : valueOf(me); if (!v) return null;
      const seen = String(o.first || '').split('=').map(x => x.trim()).concat(all.filter(r => r !== me && (r.row ? r.row.dataset.state === 'done' : true)).map(r => (r.row ? valueOf(r) : String(r.value || ''))));
      if (!seen.includes(v)) return null;
      /* no fraction is named: a reply that names an answer is replaced by the item's hint (hintLine), so it could never be read */
      return String(o.first || '').split('=').map(x => x.trim()).includes(v) ? 'That is the fraction you started with. Write a new name for the same amount.' : 'That fraction is already in the chain. Write a different one here.'; },
  };
  list._chain = api;
  return api;
}
/* a chain's fraction boxes ask this before they take an answer as right: the reply when it repeats a name, else null */
const chainDup = (host, v) => { const row = host && host.closest && host.closest('.chain-part'), l = row && row.closest('.parts.chain'); return l && l._chain ? l._chain.dup(row, v) : null; };
/* a chain's replies said together: "Not quite." once (the strip says it), and a sentence two replies share said once */
const sayAll = ms => { const out = []; ms.forEach(m => String(m || '').replace(/^\s*Not quite\.\s*/, '').split(/(?<=[.!?])\s+/).forEach(x => { x = x.trim(); if (x && !out.includes(x)) out.push(x); })); return out.join(' '); };
/* DL.48 (Hithesh, 18 Nov 2026): one keypad, and only while a box is being typed in. A pad (the player's number pad, the
   fraction boxes' pad) stays hidden until the child taps a box it types into; Done, or a tap on another answer, hides it.
   Only that box's own pad opens, so two parts never show two pads. On a phone the open pad rises from the screen's foot. */
function gatePads(root) {
  if (!root || root.dataset.padGate) return; root.dataset.padGate = '1'; root.classList.add('pad-gate');
  const PADS = '.kpad, .at-fl-pad', BOX = 'input';
  const shut = () => root.querySelectorAll(PADS).forEach(p => p.classList.remove('open'));
  const padsOf = x => { for (let n = x.parentElement; n && n !== root.parentElement; n = n.parentElement) { const ps = n.querySelectorAll(PADS); if (ps.length) return [...ps]; } return []; };
  /* Hithesh, 24 Nov 2026 (G4 Q115, M05): on a wide card the fraction boxes' pad opens BESIDE the boxes, not under them, so
     the boxes keep their size: the boxes glide to the left and the pad slides out from behind them on the right; on closing
     they glide back. A FLIP of the boxes (measured before and after) and a slide of the pad, in --cc-morph; none under
     reduced motion. A phone keeps the pad rising from the screen's foot. */
  const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const glide = (ps, change) => {
    const fls = [...new Set(ps.map(p => p.closest('.at-fl')).filter(Boolean))], rowsOf = fl => fl.querySelector(':scope > .at-fl-rows');
    const before = fls.map(fl => { const r = rowsOf(fl); return r ? r.getBoundingClientRect() : null; }).concat(fls.map(fl => !!fl.querySelector(':scope > .at-fl-pad.open')));   // and which pads were open already (they do not slide again)
    change();
    if (still()) return;
    const ms = parseFloat(getComputedStyle(root).getPropertyValue('--cc-morph')) || 320;
    fls.forEach((fl, i) => { const r = rowsOf(fl), b = before[i]; if (!r || !b || !r.animate) return; const a = r.getBoundingClientRect(), dx = b.left - a.left, dy = b.top - a.top;
      if (Math.abs(dx) + Math.abs(dy) > 1) r.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: ms, easing: ccEase(root, '--cc-ease-out') });
      const pad = fl.querySelector(':scope > .at-fl-pad.open'); if (pad && pad.animate && !before[i + fls.length]) pad.animate([{ opacity: 0, transform: 'translateX(-32px)' }, { opacity: 1, transform: 'none' }], { duration: ms, easing: ccEase(root, '--cc-ease-out') }); });
  };
  const open = x => { const ps = padsOf(x); if (ps.length && ps.every(p => p.classList.contains('open'))) return; glide(ps.concat([...root.querySelectorAll(PADS + '.open')]), () => { shut(); ps.forEach(p => p.classList.add('open')); root.classList.toggle('pad-open', ps.length > 0); }); };
  const close = () => glide([...root.querySelectorAll(PADS + '.open')], () => { shut(); root.classList.remove('pad-open'); });
  root.addEventListener('pointerdown', e => { const t = e.target; if (!t || !t.closest) return; if (t.closest(PADS)) return;
    const b = t.closest(BOX); if (b && root.contains(b)) open(b); else if (t.closest('button, .opt, [role=button], svg')) close(); }, true);
  root.addEventListener('focusin', e => { const t = e.target; if (t && t.matches && t.matches(BOX) && e.isTrusted && !t.closest(PADS)) open(t); }, true);
  /* each pad carries a Done key; the fraction boxes' pad redraws its keys, so Done is put back when it goes */
  /* the fraction boxes' pad has no Done (Hithesh, 24 Nov 2026, G4 Q111: "remove the button done ... there is a check button at the bottom"):
     a tap on Check, on another answer or outside puts it away; its slot is free for a mixed number's key */
  const withDone = () => root.querySelectorAll('.kpad').forEach(p => { if (p.querySelector(':scope > .pad-done')) return;
    p.append($('button', { type: 'button', class: (p.classList.contains('at-fl-pad') ? 'at-fl-key' : 'key fn') + ' pad-done', onclick: () => close() }, 'Done')); });   /* Done only puts the pad away: it never checks (Check does) */
  /* the boxes start where the part's words start (Hithesh, 24 Nov 2026: "where T starts ... the fraction box also has to align to"):
     each fraction answer in a part is indented to its part's words, measured, so it holds at any scale of the frame */
  const align = () => root.querySelectorAll('.parts.folded .part .at-fl').forEach(fl => { const ask = fl.closest('.part').querySelector('.part-ask'); if (!ask || !fl.offsetWidth) return;
    const rows = fl.querySelector(':scope > .at-fl-rows') || fl, k = fl.getBoundingClientRect().width / fl.offsetWidth || 1, cur = parseFloat(fl.style.paddingLeft) || 0, want = Math.max(0, cur + (ask.getBoundingClientRect().left - rows.getBoundingClientRect().left) / k);   // the boxes' own left edge, so it settles
    if (Math.abs(want - cur) > 0.5) fl.style.paddingLeft = want.toFixed(1) + 'px'; });
  const tick = () => { withDone(); requestAnimationFrame(align); };
  tick(); if (window.MutationObserver) new MutationObserver(tick).observe(root, { childList: true, subtree: true });
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(align)).observe(root);
}
/* KIT.55: On your own's middle never scrolls. When what it holds is taller than the middle, it is set tighter (less padding),
   then a list of options two to a row (where the card is wide and none wraps), then the kit's picture tiles in one row and smaller (down to 160 px),
   then its option pictures smaller, down to 100 px wide, then the
   whole answer a little smaller (to 85 %), until it fits; looked at again whenever it changes size (a keypad
   opening, a part's tab) */
/* an option whose words run to a second line */
const wraps = pane => [...pane.querySelectorAll('.at-opt .at-lbl')].some(l => { const h = l.offsetHeight; if (!h) return false;
  const was = l.style.whiteSpace; l.style.whiteSpace = 'nowrap'; const one = l.offsetHeight; l.style.whiteSpace = was; return h > one + 2; });
function fitMid(pane) {
  const body = pane && pane.closest('.sx-body'); if (!body) return;
  let busy = false;
  const over = () => body.scrollHeight - body.clientHeight > 1;
  const fit = () => { if (busy || !pane.isConnected) return; busy = true;
    pane.classList.remove('tight', 'cols2', 'tiles1', 'tw', 'pl2-wide'); pane.style.removeProperty('--picopt-w'); pane.style.removeProperty('--pl2-tw'); pane.style.removeProperty('zoom');
    /* picture options lie in one row across the width they have, each as large as fits (B100; Hithesh, 28 Nov, G4 Q171): the largest tile
       width, 300 px down to the kit's 160, at which the row is one line and the middle does not overflow; else the steps below */
    const tiles = [...pane.querySelectorAll('.at-tiles > .at-tile')];
    if (tiles.length > 1) { pane.classList.add('tiles1', 'tw'); let ok = false;
      for (let w = 300; w >= 160 && !ok; w -= 10) { pane.style.setProperty('--pl2-tw', w + 'px'); ok = tiles.every(t => t.offsetTop === tiles[0].offsetTop) && !over(); }
      if (ok) { busy = false; return; } pane.classList.remove('tiles1', 'tw'); pane.style.removeProperty('--pl2-tw'); }
    /* an option that wraps gives the answer the whole width the screen has (fault 8, 9: Hithesh, 10 Dec 2026, G4 Q819: "the entire
       answer panel space itself has the entire width") */
    if (wraps(pane)) pane.classList.add('pl2-wide');
    if (over()) pane.classList.add('tight');
    if (over() && pane.querySelector('.at-opts')) { pane.classList.add('cols2');   /* a long list of options, two to a row where the card is wide */
      if (wraps(pane)) pane.classList.remove('cols2'); }   /* only where none of them wraps (G4 Q819) */
    /* the kit's picture tiles (22 Nov): four in one row where the card is wide (not two by two), then the tiles smaller, down to the
       kit's least, 160 px (answer-types.js LIMITS.pictureTile.minW) */
    if (over() && pane.querySelector('.at-tiles')) pane.classList.add('tiles1');
    if (over() && pane.querySelector('.at-tiles')) { pane.classList.add('tw'); for (let w = 190; w >= 160 && over(); w -= 10) pane.style.setProperty('--pl2-tw', w + 'px'); }
    for (let w = 160; w >= 100 && over() && pane.querySelector('.picopt'); w -= 10) pane.style.setProperty('--picopt-w', w + 'px');
    /* last: the answer set a little smaller as a whole, never below 85 % (its targets stay near 44 px on the frame) */
    for (let z = 0.96; z >= 0.85 && over(); z -= 0.03) pane.style.zoom = z.toFixed(2);
    busy = false; };
  requestAnimationFrame(fit);
  if (window.ResizeObserver) new ResizeObserver(() => requestAnimationFrame(fit)).observe(pane);
}
/* two widgets the pilot did not need in a general form */
const widgetP = widget;
function keypad(w, keys) {
  const fields = [...w.querySelectorAll('input')]; if (!fields.length) return w;
  let at = fields[0];
  fields.forEach(f => { f.readOnly = true; f.inputMode = 'none'; f.addEventListener('click', () => { at = f; fields.forEach(g => g.classList.toggle('kfocus', g === at)); }); });
  at.classList.add('kfocus');
  const put = v => { at.value = v; at.dispatchEvent(new Event('input')); };
  const go = () => w.querySelector('button.go')?.click();
  /* the device keyboard types too, as the on-screen keys do (Hithesh, 16 Nov: "keep the keyboard entry and also the virtual
     keyboard entry both open"): any key the pad has ('-' for its '−'), Backspace and Delete, into the field focused; the
     field stays read-only, so a tablet does not open its own keyboard over the pad */
  const typed = new Set(keys.map(String));
  fields.forEach(f => f.addEventListener('keydown', e => {
    const k = e.key === '-' && typed.has('−') ? '−' : e.key;
    if (typed.has(k) && k !== ' ') { e.preventDefault(); at = f; fields.forEach(g => g.classList.toggle('kfocus', g === at)); put(at.value + k); }
    else if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); at = f; put(at.value.slice(0, -1)); }
  }));
  const pad = $('div', { class: 'kpad' }, ...keys.map(k => $('button', { class: 'key', onclick: () => put(at.value + k) }, k === ' ' ? '␣' : k)),
    $('button', { class: 'key fn', onclick: () => put(at.value.slice(0, -1)) }, '⌫'), $('button', { class: 'key fn clr', onclick: () => put('') }, 'Clear'));
  const go1 = w.querySelector('button.go'); (go1?.parentElement || w).after(pad);
  if (go1 && fields.length === 1) { pad.append(go1); }
  return w;
}
widget = function (ui, ok, bad, ctx = {}) {
  /* PIC.3: the child taps parts of the model itself (pieces of a bar, rows or columns of the area square, parts of
     a bar model); right when the count (or the set) is the accepted one */
  if (ui.t === 'tapm') {
    const fb = $('div', { class: 'fb' }), svg = ctx.addHits(''), on = new Set(), sel = ui.select;
    const key = el => sel === 'rows' ? el.dataset.row : sel === 'cols' ? el.dataset.col : el.dataset.sel;
    /* several tap parts on one picture (5 Nov: a garden's flowers, a dosa's toppings): a part once right keeps its picks
       painted in its own colour, they cannot be tapped again by a later part, and its buttons are retired */
    const taken = ctx.taken || (ctx.taken = new Set()), part = ctx.tapPart = (ctx.tapPart || 0) + 1; let done = false;
    const els = [...svg.querySelectorAll('[data-sel]')].filter(e => (!ui.within || ui.within.includes(key(e))) && !taken.has(key(e)));   /* `within`: only these can be tapped (a bar, the unshaded pieces) */
    const paint = () => els.forEach(e => e.classList.toggle('mpick', on.has(key(e))));
    els.forEach(e => { e.style.cursor = 'pointer'; e.addEventListener('click', () => { if (done) return; unWrong(svg); const k = key(e); on.has(k) ? on.delete(k) : on.add(k); paint(); }); });
    const cnt = $('span', { class: 'meta' }, '');   /* no running count: "5 picked" would answer a how-many step (5 Nov) */
    const go = $('button', { class: 'go', onclick: () => {
      const right = Array.isArray(ui.accept) ? ui.accept.length === on.size && ui.accept.every(a => on.has(String(a))) : on.size === +ui.accept;
      if (right) { fb.className = 'fb ok'; fb.textContent = 'Right.'; done = true; go.disabled = clr.disabled = true;
        els.forEach(e => { e.style.cursor = ''; if (on.has(key(e))) { e.classList.remove('mpick'); e.classList.add('mdone', 'mdone' + ((part - 1) % 4)); } }); on.forEach(k => taken.add(k)); return ok(); }
      unWrong(svg); wrongShake(els.filter(e => on.has(key(e)) && (!Array.isArray(ui.accept) || !ui.accept.map(String).includes(key(e)))));   /* by keys: the wrong ones; by a count: every one tapped */
      const m = 'Not quite. ' + (ui.slips[String(on.size)] || ui.missText || 'Look at the picture again.'); fb.className = 'fb bad'; fb.textContent = m; bad(m); } }, 'Check');
    const clr = $('button', { class: 'ghost', onclick: () => { on.clear(); paint(); } }, 'Clear');
    const out = $('div', {}, $('div', { class: 'meta' }, sel === 'rows' ? 'Tap the rows on the picture.' : sel === 'cols' ? 'Tap the columns on the picture.' : 'Tap the parts on the picture.'), $('div', { class: 'ctl' }, cnt, go, clr), fb);
    out.solve = () => { const want = Array.isArray(ui.accept) ? ui.accept.map(String) : els.map(key).filter((k, i, a) => a.indexOf(k) === i).slice(0, +ui.accept || 0);
      want.forEach(k => { const e = els.find(x => key(x) === k); if (e) tapOn(e); }); tapOn(go); };
    return out;
  }
  if (ui.t === 'frac') {
    const fb = $('div', { class: 'fb' }), box = (cls, lab) => $('input', { class: 'in fbox ' + cls, 'aria-label': lab });
    const W = ui.mixed ? box('whole', 'whole number') : null, N = box('top', 'top number'), D = box('bot', 'bottom number');
    const val = () => { const w = (W?.value || '').replace(/^0+$/, ''), n = N.value, d = D.value; return n || d ? `${w ? w + ' ' : ''}${n}/${d}` : w; };
    const go = $('button', { class: 'go', onclick: () => {
      if ((N.value && !D.value) || (!N.value && D.value)) { fb.className = 'fb bad'; fb.textContent = 'Fill the top and the bottom.'; return; }
      const v = val(); if (!v) { fb.className = 'fb bad'; fb.textContent = 'Tap a box, then tap the numbers.'; return; }
      if (ui.rule) { if (byRule(ui, v)) { ruleTook(ui, v); fb.className = 'fb ok'; fb.textContent = ruleRight(ui, v); return ok(); }   /* a rule's part: the rule alone (rule-accepted answers) */
        const m = 'Not quite. ' + (slipFor(v, ui.slips, true) || ruleMiss(ui, v) || ui.missText || 'Look again at what one part stands for.'); fb.className = 'fb bad'; fb.textContent = m; return bad(m); }
      if ((ui.accept && matches(v, ui.accept, undefined, ui.exact)) || (ui.re && new RegExp(ui.re).test(norm(v)))) { fb.className = 'fb ok'; fb.textContent = nudge(ui.accept, v, ui.exact) || 'Right.'; return ok(); }
      const al = also(ui, v); if (al) { fb.className = 'fb ok'; fb.textContent = al; tex(fb); return ok(); }
      const sr = (ui.slipRe || []).find(([r]) => new RegExp(r).test(norm(v)));
      const pr = sr ? null : partReply(ui, v, slipFor(v, ui.slips, ui.exact)), m = pr || ('Not quite. ' + (sr ? sr[1] : slipFor(v, ui.slips, ui.exact) || sameForm(ui, v) || ui.missText || bothAsk(ui) || 'Look again at what one part stands for.')); fb.className = 'fb bad'; fb.textContent = m; bad(m); } }, 'Check');   /* partly right: which box is right first (24 Nov) */
    const frac = $('span', { class: 'fstack' }, N, $('i', { class: 'fbar' }), D);
    const row = $('div', { class: 'ctl fwrap' }, ...(W ? [W] : []), frac, ...(ui.unit ? [$('span', { class: 'funit' }, ui.unit)] : []));
    const wrap = $('div', {}, row, $('div', { class: 'ctl' }, go), fb);
    keypad(wrap, DIG); [W, N, D].filter(Boolean).forEach(f => f.classList.toggle('kfocus', f === N));
    wrap.solve = () => { const v = answerFor(ui), p = fracParts(v, !!W); if (W) W.value = p.w || ''; N.value = p.n || ''; D.value = p.d || ''; tapOn(go); };
    N.click(); return wrap;
  }
  if (ui.t === 'num' || ui.t === 'nums') return keypad(widgetP(ui, ok, bad, ctx), ui.keys || [...DIG, '.', '−']);
  if (ui.t === 'line') {   /* Answer types (4a) number_line: the child taps the point on the line; it snaps to the nearest mark */
    const fb = $('div', { class: 'fb' }), wrap = $('div'), W = 360, X = v => 20 + (v - ui.from) / (ui.to - ui.from) * 320, y = 60, steps = Math.round((ui.to - ui.from) * ui.d);
    const g2 = (a, b) => b ? g2(b, a % b) : a, frac = k => { const n = Math.round(ui.from * ui.d) + k, d = ui.d; return d === 1 ? String(n) : `${n}/${d}`; }, own = k => { const v = frac(k), n = Math.round(ui.from * ui.d) + k, g = g2(Math.abs(n), ui.d) || 1; return g > 1 ? `${v} = ${ui.d / g === 1 ? n / g : `${n / g}/${ui.d / g}`}` : v; };   /* in the line's own parts first (Vinay, 4 Nov) */
    let ticks = ''; for (let k = 0; k <= steps; k++) { const v = ui.from + k / ui.d, whole = Math.abs(v - Math.round(v)) < 1e-9; ticks += `<line x1="${X(v)}" y1="${y - (whole ? 8 : 5)}" x2="${X(v)}" y2="${y + (whole ? 8 : 5)}" style="stroke:var(--cc-ink)"/>` + (whole ? `<text x="${X(v)}" y="${y + 26}" font-size="12" text-anchor="middle" font-family="sans-serif" style="fill:var(--cc-ink)">${Math.round(v)}</text>` : ''); }
    const svg = $('div', { html: themePic(`<svg viewBox="0 0 ${W} 100" class="fig" style="cursor:pointer"><line x1="20" y1="${y}" x2="340" y2="${y}" style="stroke:var(--cc-ink)" stroke-width="1.6"/>${ticks}<g class="pt"></g></svg>`) });
    let at = null; const sv = svg.querySelector('svg');
    sv.addEventListener('click', e => { const r = sv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W; at = Math.max(0, Math.min(steps, Math.round((x - 20) / 320 * steps)));
      sv.querySelector('.pt').innerHTML = `<circle cx="${X(ui.from + at / ui.d)}" cy="${y}" r="6" style="fill:var(--cc-base)"/><text x="${X(ui.from + at / ui.d)}" y="${y - 14}" font-size="12" font-weight="700" text-anchor="middle" font-family="sans-serif" style="fill:var(--cc-base)">${own(at)}</text>`; });
    wrap.append(svg, $('div', { class: 'meta' }, 'Tap the line to put the point, then Check.'), $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => {
      if (at == null) { fb.className = 'fb bad'; fb.textContent = 'Tap the line first.'; return; }
      const v = frac(at); if (matches(v, ui.accept)) { fb.className = 'fb ok'; fb.textContent = 'Right.'; return ok(); }
      wrongShake(sv.querySelector('.pt circle'));
      const m = 'Not quite. ' + (slipFor(v, ui.slips) || 'Look again at the steps from 0.'); fb.className = 'fb bad'; fb.textContent = m; bad(m); } }, 'Check')), fb);
    return wrap;
  }
  if (ui.t === 'pick') {
    const fb = $('div', { class: 'fb' }), wrap = $('div'), picks = {};
    ui.blanks.forEach(([lab, choices], i) => { const row = $('div', { class: 'ctl' }, $('span', { style: 'min-width:150px' }, lab)); choices.forEach(c => { const b = $('button', { class: 'opt', onclick: () => { picks[i] = c; row.querySelectorAll('.opt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } }, c); row.append(b); }); wrap.append(row); });
    wrap.append($('div', { class: 'ctl' }, $('button', { class: 'go', onclick: () => {
      const k = ui.blanks.findIndex(([, , ans], i) => picks[i] !== ans);
      if (k < 0) { fb.className = 'fb ok'; fb.textContent = 'Right.'; return ok(); }
      const m = 'Not quite. ' + (picks[k] == null ? `Pick one for "${ui.blanks[k][0]}".` : (ui.slips?.[picks[k]] || `Look again at "${ui.blanks[k][0]}".`)); fb.className = 'fb bad'; fb.textContent = m; bad(m); } }, 'Check')), fb);
    return wrap;
  }
  if (ui.t !== 'bal2' && ui.t !== 'gl2') return widgetP(ui, ok, bad, ctx);
  const fb = $('div', { class: 'fb' }), wrap = $('div');
  const pass = t => { fb.className = 'fb ok'; fb.textContent = t || 'Right.'; ok(); };
  const fail = t => { const m = 'Not quite. ' + (t || ''); fb.className = 'fb bad'; fb.textContent = m; bad(m); };
  if (ui.t === 'bal2') {
    const g2 = (a, b) => b ? g2(b, a % b) : Math.abs(a), Fr = (n, d = 1) => { if (d < 0) { n = -n; d = -d; } const g = g2(n, d) || 1; return [n / g, d / g]; }, fs = ([n, d]) => d === 1 ? String(n) : `${n}/${d}`;
    const start = () => [Fr(+ui.a), Fr(+ui.b), Fr(+ui.c)]; let [a, b, c] = start();
    const eq = $('div', { style: 'font:700 20px ui-monospace,monospace;margin:4px 0' }), log = $('div', { class: 'meta' });
    const show = () => { const bs = b[0] === 0 ? '' : (b[0] < 0 ? ' − ' + fs([-b[0], b[1]]) : ' + ' + fs(b)); eq.textContent = `${(a[0] === 1 && a[1] === 1) ? '' : fs(a)}x${bs} = ${fs(c)}`; };
    const doMove = m => { const s = String(m); if (s[0] === '/' || s[0] === '*') { const k = +s.slice(1), [n, d] = s[0] === '/' ? [1, k] : [k, 1]; a = Fr(a[0] * n, a[1] * d); b = Fr(b[0] * n, b[1] * d); c = Fr(c[0] * n, c[1] * d); } else { const k = +s; b = Fr(b[0] + k * b[1], b[1]); c = Fr(c[0] + k * c[1], c[1]); } };
    const label = m => { const s = String(m); return s[0] === '/' ? '÷ ' + s.slice(1) : s[0] === '*' ? '× ' + s.slice(1) : (+s < 0 ? '− ' + (-s) : '+ ' + s); };
    show(); wrap.append(eq, $('div', { class: 'ctl' }, ...(ui.moves || []).map(m => $('button', { class: 'opt', onclick: () => { doMove(m); log.textContent += (log.textContent ? ' · ' : 'Moves: ') + label(m); show(); if (a[0] === 1 && a[1] === 1 && b[0] === 0) pass(`x = ${fs(c)}: every move was done to both sides.`); } }, label(m) + ' on both sides')),
      $('button', { class: 'ghost', onclick: () => { [a, b, c] = start(); log.textContent = ''; show(); fb.className = 'fb'; } }, 'Start again')), log);
  } else {
    let pick = null; const row = $('div', { class: 'ctl' });
    ['Gain', 'Loss'].forEach(g => { const b = $('button', { class: 'opt', onclick: () => { pick = g; row.querySelectorAll('.opt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); } }, g); row.append(b); });
    const inp = $('input', { class: 'in', style: 'width:70px' });
    row.append(inp, $('span', {}, '%'), $('button', { class: 'go', onclick: () => { if (!pick) return fail('Gain or loss?'); if (pick !== ui.direction) return fail(`Compare the selling price with the cost price: it is a ${ui.direction.toLowerCase()}.`); matches(inp.value, ui.accept) ? pass() : fail(slipFor(inp.value, ui.slips)); } }, 'Check'));
    wrap.append(row);
  }
  wrap.append(fb); return ui.t === 'gl2' ? keypad(wrap, [...DIG, '.']) : wrap;
};


function glance(it) {
  const groups = []; lines(it).forEach(s => { const c = STAGE(s.stage), last = groups[groups.length - 1]; if (last && last.c === c) last.g.push(s.glance || ''); else groups.push({ c, g: [s.glance || ''] }); });
  return $('div', { class: 'glance' }, ...groups.map(g => $('div', { class: 'gbox', style: `--c:${SC(g.c)}` }, $('b', {}, ST[g.c]), ...g.g.map(t => txt('div', t)))));
}

/* the Check (Vinay, 4 Nov): a note after the steps that the child may read or skip; it takes no answer */
/* what the question taught (QUESTION.16, STEP.42; Vinay, 11 Nov: "Every question is a learning opportunity … The final
   [answer] should be worded in that form"): one sentence, in the child's words, of the checkpoint's skill, after the answer */
function learnedNote(it) { const t = String(it && it.learned || '').trim(); if (!t) return null;
  return $('div', { class: 'learned', role: 'note' }, $('div', { class: 'learned-h' }, 'What this question taught'), $('div', { class: 'learned-t' }, t)); }
/* a step's words in See it done and Step by step (SEE.27, 11 Nov; Vinay on the mock-up: "This is a lot more cleaner"): the
   step's short line (`say`) is what is said as the picture moves; its full reason sits behind "Why?". A step with no `say` shows
   its reason as before. */
function sayOf(s, html, cls) { const t = String(s && s.say || '').trim(); const box = $('div', { class: cls });
  if (!t) { box.innerHTML = html; return box; }
  box.append($('div', { class: 'sx-say' }, t));
  if (String(s.reason || '').trim()) { const why = $('details', { class: 'sx-why' }, $('summary', {}, 'Why?')); const p = $('div'); p.innerHTML = html; why.append(p); box.append(why); }
  return box; }
function checkNote(ch, open) {
  const d = $('details', { class: 'checknote' }, $('summary', {}, 'Check it makes sense' + (open ? '' : ' (you can skip this)')), txt('div', ch.text || '', 'because'));
  if (ch.work) d.append(txt('div', ch.work, 'work'));
  if (open) d.open = true; return d;
}
/* ===== the shared answer components play the choice inputs (design kit, site/answer-types/) =====
   A tap answers at once, as before; the player keeps its own reply for each option, its two-miss rule (the caller's bad())
   and its maths and fractions (tex runs on every draw). The fraction boxes and the arrange family (order, sort, tiles) follow
   below. Every live answer type plays on its kit component (Hithesh, 22 Nov: "what we have in the 5 moments is the main and
   final look and feel"): Single choice and its picture options and True or false (componentFor), Multiple choice and its picture
   options (multiFor), Number answer's answer bar (numericFor), Shade squares (gridFor), Fraction boxes (fractionFor), Match, Put
   in order (arrangeFor). Taps on the picture are the picture's own: on a visual model the scene takes them (vmTapWidget: that IS
   Tap on the model, and Tap on the figure on a model), and on a drawn figure the targets are laid on the question's own figure
   in the picture zone (the widget's 'tap' and 'join'), since the kit's Tap on the figure and Join the dots draw their own figure
   (a 320 x 200 board) and would draw it a second time beside the picture zone (zones fixed across the forms). What is left on
   the widgets above: the archived types still written (several boxes in a step, pick for each blank, balance, tap the words),
   a row that mixes pictures and words, more than six options, a strip of more than 24 parts, and any page that does not load
   the components. Off for one visit with ?components=0, or for good with localStorage 'pb-answer-components' = '0'. */
const useComponents = () => { try { if (localStorage.getItem('pb-answer-components') === '0') return false; } catch (e) { /* storage blocked */ } return !!window.AnswerTypes && !/[?&]components=0\b/.test(location.search); };
let DEFER_JUDGE = false;   /* set while a DL-parts part is built: its input waits for the question's one Check */
function componentFor(ui, ok, bad, letters) {
  if (!useComponents() || (ui.t !== 'choice' && ui.t !== 'why') || !Array.isArray(ui.opts)) return null;
  if (ui.opts.length < 2 || ui.opts.length > 6) return null;
  if (ui.opts.filter(o => o[1]).length !== 1) return null;                                   // one right option, as single choice
  /* picture options are the kit's picture tiles (Single choice, picture options; Hithesh, 22 Nov: "what we have in the 5 moments is
     the main and final look and feel"): each tile holds the player's own picture (its markup, or the still of its visual model),
     lettered A, B, C as the options are written (their labels are those letters). A row that mixes pictures and words keeps the widget. */
  const pics = ui.opts.some(o => o[3]); if (pics && !ui.opts.every(o => o[3])) return null;
  /* True or false (AT-P01.2): a pick of two whose options are True and False is the kit's True or false, True first */
  const tf = !pics && ui.opts.length === 2 && ui.opts.every(o => /^(true|false)$/i.test(String(o[0]).trim()));
  /* beside lettered shapes (16 Nov, Q465): no letter badge, and options that are those letters keep the letters' order */
  /* options that name the shapes by their own letters ("A (1/3)", "B (3/4)": G4 Q859) are lettered already: no second letter beside
     them, and the letters' order (B073) */
  const own = ui.opts.map(o => (/^([A-Z])(\s*\(.*\))?$/.exec(String(o[0]).trim()) || [])[1]), selfLet = own.every(Boolean) && new Set(own).size === own.length;
  if (selfLet && !letters) letters = new Set(own);
  const byLetter = !!letters && (selfLet || ui.opts.every(o => letters.has(String(o[0]).trim())));
  const order = pics ? ui.opts.map((_, i) => i) : tf ? ui.opts.map((_, i) => i).sort((a, b) => (/^true$/i.test(String(ui.opts[b][0]).trim()) ? 1 : 0) - (/^true$/i.test(String(ui.opts[a][0]).trim()) ? 1 : 0))
    : byLetter ? ui.opts.map((_, i) => i).sort((a, b) => String(ui.opts[a][0]).trim().localeCompare(String(ui.opts[b][0]).trim())) : keepOrder('c|' + JSON.stringify(ui.opts.map(o => o[0])), k => shuffleBy(k, ui.opts.map((_, i) => i)));   // one order for the step, wherever its card is drawn (STEP.24)
  const spec = { type: tf ? 'truefalse' : 'single', q: '', opts: order.map(i => pics ? picOpt(ui.opts[i][3]) : String(ui.opts[i][0])), ans: order.findIndex(i => ui.opts[i][1]),
    reply: (resp, correct) => resp == null ? '' : (ui.opts[order[resp]][2] || (correct ? (ui.t === 'why' ? 'Yes.' : 'Right.') : '')) };   // the player's own defaults
  if (pics) spec.imgOpts = true;
  const host = $('div', { class: 'pl2-at' });
  /* a single choice judges on the tap, except as one part of several (DL-parts), where it waits for the question's one Check */
  AnswerTypes.mount(host, spec, { instant: !DEFER_JUDGE, maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) ok(); else bad('Not quite. ' + spec.reply(r.response, false)); } });
  if (letters) host.classList.add('pl2-at-nolet');
  if (pics) tilePics(host, order.map(i => ui.opts[i][3]), order.map(i => ui.opts[i][0]));
  host.solve = () => { tapOn(host.querySelectorAll('.at-opt, .at-tile')[spec.ans]); atSubmit(host); };
  return host;
}
/* a picture option for the kit's tile: its markup as an svg string (the tile cleans it, KIT.108); a visual model's still is mounted
   into the tile once it is drawn (tilePics), so the tile starts with an empty drawing */
const isSvgPic = p => !isVmPic(p) && /<svg\b/.test(optFig0(p));
const picOpt = p => ({ svg: isSvgPic(p) ? optFig(p) : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"></svg>' });
function tilePics(host, list, labels) {
  const tiles = host.querySelector('.at-tiles'); if (!tiles) return;
  let svgs = 0;
  /* the tile's letter is the kit's badge (A, B, C): a still that writes the option's own letter on its drawing (a row's shape labelled
     A) does not write it a second time */
  if (labels) tiles._beforeFrame = () => [...tiles.querySelectorAll('.at-tile')].forEach((t, i) => { const l = String(labels[i] == null ? '' : labels[i]).trim().replace(/^\((\w)\)$/, '$1');
    if (l) t.querySelectorAll('.pl2-optvm svg text').forEach(x => { if (x.textContent.trim().replace(/^\((\w)\)$/, '$1').toLowerCase() === l.toLowerCase()) x.style.display = 'none'; }); });
  [...tiles.querySelectorAll('.at-tile')].forEach((t, i) => { const p = list[i], box = t.querySelector('.at-tileimg'); if (!p || !box) return;
    if (isSvgPic(p)) { svgs++; return; }
    box.innerHTML = ''; box.classList.add('pl2-tilevm'); putPic(box, p, tiles); });
  if (svgs) frameTiles(tiles);
}
/* the drawings in a row of picture tiles at one scale, framed to what they draw (as frameStills frames the models' stills): a drawing
   made on a wide paper (360 x 240 with the shapes along its top) fills its tile, centred, as the kit's own pictures do */
function frameTiles(row, tries = 0) {
  if (!row.isConnected) { if (tries < 600) requestAnimationFrame(() => frameTiles(row, tries + 1)); return; }
  const svgs = [...row.querySelectorAll('.at-tileimg:not(.pl2-tilevm) > svg')]; if (!svgs.length) return;
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  svgs.forEach(svg => { const v = svg.viewBox && svg.viewBox.baseVal; if (v && v.width) svg.__vb0 = [v.x, v.y, v.width, v.height];   /* its paper is left out */
    const b = visBoxOf(svg); if (!b) return; x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y); x2 = Math.max(x2, b.x + b.width); y2 = Math.max(y2, b.y + b.height); });
  if (!isFinite(x1) || x2 <= x1 || y2 <= y1) return;
  const pad = 6, vb = [x1 - pad, y1 - pad, x2 - x1 + 2 * pad, y2 - y1 + 2 * pad].map(n => +n.toFixed(1)).join(' ');
  svgs.forEach(svg => { svg.setAttribute('viewBox', vb); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet'); });
}
/* Pick every one (AT-P02 Multiple choice; AT-P02.1 with pictures): the kit's option rows, or its picture tiles, then its Submit, judged
   by the player's own replies: the first wrong one picked says its slip, else the miss. Lettered, picture and number options keep
   their written order, as the widget did; words are shuffled once for the question (STEP.24). More than six options keep the widget. */
function multiFor(ui, ok, bad) {
  if (!useComponents() || ui.t !== 'multi' || !Array.isArray(ui.items) || ui.items.length < 2 || ui.items.length > 6 || !Array.isArray(ui.want) || !ui.want.length) return null;
  const items = ui.items, pics = ui.pics || {}, withPic = items.some(x => pics[String(x)]);
  if (withPic && !items.every(x => pics[String(x)])) return null;
  const keep = withPic || items.every(x => /^[A-Z]$/.test(String(x).trim())) || items.every(x => /^-?[\d.,/ ]+$/.test(String(x).trim()));
  const idx = items.map((_, i) => i), order = keep ? idx : keepOrder('m|' + JSON.stringify(items), k => shuffleBy(k, idx));
  const want = new Set(ui.want.map(String)), isWant = i => want.has(String(items[i]));
  const spec = { type: 'multi', q: '', opts: order.map(i => withPic ? picOpt(pics[String(items[i])]) : String(items[i])), ans: order.map((i, k) => (isWant(i) ? k : -1)).filter(k => k >= 0),
    reply: (picks, correct) => { if (correct) return ui.okText || ''; const extra = (picks || []).map(k => items[order[k]]).find(x => !want.has(String(x)));
      return extra != null ? ((ui.slips || {})[extra] || '') : (ui.missText || ''); } };
  if (withPic) spec.imgOpts = true;
  const host = $('div', { class: 'pl2-at' });
  AnswerTypes.mount(host, spec, { maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) ok(); else bad('Not quite. ' + (spec.reply(r.response, false) || '')); } });
  if (withPic) tilePics(host, order.map(i => pics[String(items[i])]), order.map(i => items[i]));
  host.solve = () => { const els = host.querySelectorAll('.at-opt, .at-tile'); spec.ans.forEach(k => tapOn(els[k])); atSubmit(host); };
  return host;
}
/* Number answer (AT-T02): the kit's answer bar, wide and centred, its placeholder, the unit beside the number, its keyboard and mic
   buttons (the keyboard opens on 123; the device keyboard types too), then Submit. Judged by the player's own rules: any equal
   value, `exact` forms, `also`, a pattern for "give your own example", its slips and its miss. */
/* a typed number with its unit after it, as the number alone: the input's unit (singular or plural), or, where the input names none,
   words of the question's own (CUR_Q's stem and steps): "4 marbles" -> "4"; anything else is left as typed (B171) */
function bareOf(v, unit) {
  const m = String(v).trim().match(/^(-?\d+(?:\.\d+)?(?:\s*\/\s*\d+)?|\d+\s+\d+\s*\/\s*\d+)\s*([a-z][a-z' -]*?)\.?$/i); if (!m) return v;
  const w = m[2].trim().toLowerCase(), sing = x => x.replace(/(ss|x|ch|sh)es$/, '$1').replace(/s$/, ''), u = String(unit || '').trim().toLowerCase();
  if (u) return w === u || sing(w) === sing(u) ? m[1] : v;   /* the input names its unit: only that unit is taken off ("4 groups" is not 4 marbles) */
  const it = CUR_Q && CUR_Q.it, words = String([(it && it.stem) || ''].concat(((it && it.steps) || []).map(x => x && x.ask || '')).join(' ')).toLowerCase();
  return w.split(/\s+/).every(x => new RegExp('\\b' + sing(x).replace(/[^a-z']/g, '') + '(es|s)?\\b').test(words)) ? m[1] : v;
}
function numericFor(ui, ok, bad) {
  if (!useComponents() || ui.t !== 'num' || !(window.AnswerTypes && AnswerTypes.has && AnswerTypes.has('numeric')) || !((ui.accept && ui.accept.length) || ui.re)) return null;
  const acc = [].concat(ui.accept || []).flat().map(String).filter(x => x !== 'undefined' && x !== 'null');
  const right0 = v => ui.rule ? byRule(ui, v) : (acc.length && matches(v, acc, ui.tol, ui.exact)) || (ui.re && new RegExp(ui.re).test(norm(v))) || !!also(ui, v);   /* a rule's part: the rule alone (rule-accepted answers) */
  /* a number answer is right with or without its unit (B171, OWN.6; G4 Q620 "4 marbles"): the unit the input names, or one of the
     question's own words after the number (the same thing named: "4 marbles", "6 boys"), is taken off before it is judged */
  const right = v => right0(v) || (v !== bareOf(v, ui.post) && right0(bareOf(v, ui.post)));
  const whole = !ui.re && !ui.wide && acc.length && acc.every(a => /^\d+$/.test(a.trim()));   /* a whole-number answer gets the digits pad only, never the full keyboard (Admin, S01 review, 24 Nov: "keep it constant") */
  const spec = { type: 'numeric', q: '', answer: String(answerFor(ui)), accept: acc.length ? acc : [String(answerFor(ui))], unit: ui.post || undefined, placeholder: ui.ph || undefined, keyboard: whole ? 'digits' : undefined,
    judge: v => right(String(v).trim()),
    reply: (v, correct) => { v = String(v == null ? '' : v).trim();
      if (correct) return ui.rule ? ruleRight(ui, right0(v) ? v : bareOf(v, ui.post)) : nudge(acc, v, ui.exact) || also(ui, v) || ui.okText || '';
      if (ui.rule) return slipFor(v, ui.slips, true) || ruleMiss(ui, v) || ui.missText || 'Look again, then try once more.';
      const sr = (ui.slipRe || []).find(([r]) => new RegExp(r).test(norm(v)));
      return sr ? sr[1] : (slipFor(v, ui.slips, ui.exact) || sameForm(ui, v) || ui.missText || 'Look again, then try once more.'); } };
  const host = $('div', { class: 'pl2-at' });
  AnswerTypes.mount(host, spec, { maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) { spec.reply(r.response, true); const rv = typeof r.response === 'object' && r.response ? (r.response.w ? r.response.w + ' ' : '') + r.response.n + '/' + r.response.d : String(r.response); TYPED = rv; if (ui.rule) ruleTook(ui, bareOf(rv, ui.post)); const al = ui.rule ? null : also(ui, rv); if (al) NUDGED = al; ok(); } else bad('Not quite. ' + spec.reply(r.response, false)); } });
  /* filled in: the answer put in the bar (as a typed answer is), then its Submit */
  host.solve = () => { const inp = host.querySelector('.at-field input'); if (!inp) return; inp.value = answerFor(ui); inp.dispatchEvent(new Event('input')); atSubmit(host); };
  return host;
}
/* Shade squares (AT-F03 grid): the kit's grid, one row of the strip's n parts (two rows past 12), judged by how many are shaded, with the
   input's own reply. A strip whose parts cannot make full rows (an odd count past 12), or past 24 (DL-tappable), keeps the widget. */
function gridFor(ui, ok, bad) {
  if (!useComponents() || ui.t !== 'shade' || !(window.AnswerTypes && AnswerTypes.has && AnswerTypes.has('grid'))) return null;
  const n = +ui.n; if (!(n >= 1) || n > 24 || (n > 12 && n % 2)) return null;
  const spec = { type: 'grid', q: '', cols: n > 12 ? n / 2 : n, rows: n > 12 ? 2 : 1, target: +ui.want || 0, reply: (r, correct) => correct ? (ui.okText || '') : (ui.badText || '') };
  const host = $('div', { class: 'pl2-at pl2-grid', style: '--pl2-cols:' + spec.cols });   /* on the stage the strip is drawn big (PIC.8): player2.css .shade-stage */
  AnswerTypes.mount(host, spec, { maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) ok(); else bad('Not quite. ' + spec.reply(r.response, false)); } });
  host.solve = () => { [...host.querySelectorAll('.at-sl-cell')].slice(0, spec.target).forEach(c => tapOn(c)); atSubmit(host); };
  return host;
}
/* an answer component's own Submit, pressed when the player fills it in (a pick waits for it as one part of several) */
const atSubmit = host => { const b = host.querySelector('.at-act .at-btn:not(.retry):not(.next)'); if (b && b.style.display !== 'none' && !b.disabled) tapOn(b); };
/* Check pressed with nothing picked or matched (#193, #281; STEP.23: every Check answers): what to do, in the strip; not a try */
/* Admin, 26 Nov 2026 ("Always reply"; KIT.76, tap words, never "type"): a pick or a match, "Pick an answer, then Check."; a number or fraction
   box left empty, "Nothing tapped yet. Tap the numbers, then Check." (#262) */
const EMPTY_PICK = 'Pick an answer, then Check.', EMPTY_KEYS = 'Nothing tapped yet. Tap the numbers, then Check.';
const unansweredLine = at => at.querySelector('.at-ixchip') ? 'Put each one in its group, then Check.'
  : at.querySelector('.at-mtile, .at-opt, .at-tile') ? EMPTY_PICK : 'Nothing done yet. Answer, then Check.';
/* the next frames, for a component that draws a part a moment after it is mounted (the fraction boxes' keys) */
const frames = (test, n = 60) => new Promise(res => { const go = k => { if (test() || k <= 0) return res(test()); setTimeout(() => go(k - 1), 16); }; go(n); });   /* a timer, not a frame: it also runs in a pane not painted */
/* Questions pass 2 (WORK.17, 7 Nov): a fraction is built in the design team's Fraction boxes (types-fill.js, #247), judged
   by the player's own rules (equal fractions right unless exact, its slips, also) so the replies stay the question's */
function fractionFor(ui, ok, bad) {
  if (!useComponents() || ui.t !== 'frac' || !ui.accept || ui.re || !(window.AnswerTypes && AnswerTypes.has && AnswerTypes.has('fraction'))) return null;
  const right = v => ui.rule ? byRule(ui, v) : matches(v, ui.accept, undefined, ui.exact) || !!also(ui, v);   /* a rule's part: the rule alone (rule-accepted answers) */
  const spec = { type: 'fraction', q: '', form: ui.mixed ? 'mixed' : 'fraction', accept: ui.accept.map(String), exact: !!ui.exact, unit: ui.unit || undefined, strip: true,   /* a half-filled box is said in the strip on Check, not under the boxes (#181) */
    judge: v => right(String(v)) && !chainDup(host, String(v)),
    reply: (v, correct) => !correct && chainDup(host, String(v)) ? (slipFor(String(v), ui.slips, true) || chainDup(host, String(v))) : ui.rule ? (correct ? ruleRight(ui, String(v)) : slipFor(String(v), ui.slips, true) || ruleMiss(ui, String(v)) || ui.missText || 'Look again at what one part stands for.')   /* a rule's part: no box is "right" against an example (rule-accepted answers) */
      : correct ? (also(ui, String(v)) || nudge(ui.accept, String(v), ui.exact) || '') : (partReply(ui, String(v), slipFor(String(v), ui.slips, ui.exact)) || slipFor(String(v), ui.slips, ui.exact) || sameForm(ui, String(v)) || ui.missText || bothAsk(ui) || 'Look again at what one part stands for.') };   /* the input's own miss before the generic line (M02 review, 23 Nov: 3/6 on the dosa got "what one part stands for"); a fraction partly right says which box is right first (24 Nov) */
  const host = $('div', { class: 'pl2-at' });
  AnswerTypes.mount(host, spec, { maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) { spec.reply(r.response, true); const rv = typeof r.response === 'object' && r.response ? (r.response.w ? r.response.w + ' ' : '') + r.response.n + '/' + r.response.d : String(r.response); TYPED = rv; if (ui.rule) ruleTook(ui, rv); const al = ui.rule ? null : also(ui, rv); if (al) NUDGED = al; ok(); } else { const m = spec.reply(r.response, false); bad(!ui.rule && partReply(ui, String(r.response), null) ? m : 'Not quite. ' + m); } } });   /* a reply that starts with what is right is not "Not quite." (24 Nov) */
  /* filled in: each box picked, then its digits pressed on the component's own keys, then its Submit */
  host.solve = () => frames(() => host.querySelector('.at-fl-key')).then(() => {
    const mixed = spec.form === 'mixed', v = ui.rule ? ruleExample(ui) : ui.accept.map(String).find(a => mixed ? mixRe.test(a) : /\//.test(a) && !mixRe.test(a)) || String(ui.accept[0] ?? ''), p = fracParts(v, mixed);
    [['w', p.w], ['n', p.n], ['d', p.d]].forEach(([k, val]) => { const box = host.querySelector(`.at-fl-box[data-id="0.${k}"]`); if (!box || val == null) return;
      tapOn(box); String(val).split('').forEach(ch => tapOn(host.querySelector(`.at-fl-key[data-k="${CSS.escape(ch === '-' ? '−' : ch)}"]`))); });
    atSubmit(host); });
  return host;
}
/* The arrange family plays on the design team's components (KIT.7; Hithesh, 11 Nov, G4 Q178: "It must have followed Answer
   types → Arrange → Put in order, where we can drag the existing tiles and shuffle their order"): an `order` input is Put in order,
   a `sort` Sort into groups (types-figure.js), a `tiles` Build from tiles (types-build.js), each judged by the question's own
   replies (badText, hints, slips), as the choice inputs and the fraction boxes are above. The player shuffles the rows and never
   shows them already right; a `tiles` sentence frame (lead, between) is drawn by Build from tiles (widened 11 Nov for G4 Q23). An
   input the component's contract cannot take (more sets than the Sort box holds, text longer than a row) is a delta item for the design team (`check_items.py` lists it as KIT; WORK.9) and,
   until the component is widened, plays on the widget above. The limits are the kit's own (AnswerTypes.limits, measured; Sort
   into groups takes 4 sets when every chip is text of 12 characters or fewer, widened 11 Nov for G4 Q173). */
const KIT_FIT = {
  order: ui => { const L = (window.AnswerTypes && AnswerTypes.limits.orderRow) || { items: 6, chars: 65 }; const it = ui.items || [];
    return it.length < 2 ? 'fewer than 2 rows' : it.length > L.items ? `${it.length} rows: Put in order holds ${L.items}` : it.some(x => String(x).length > L.chars) ? `a row over ${L.chars} characters` : null; },
  venn: ui => { const L = (window.AnswerTypes && AnswerTypes.limits.sortBucket) || { items: 8, buckets: 3, bucketsShort: 4, shortChip: 12 }, C = (window.AnswerTypes && AnswerTypes.limits.chip) || { chars: 50 };
    const it = ui.items || [], sets = ui.sets || [], most = it.every(([t]) => String(t).length <= (L.shortChip || 12)) ? (L.bucketsShort || 4) : L.buckets;   // 4 sets for short chips (11 Nov, G4 Q173)
    return sets.length < 2 ? 'fewer than 2 sets' : sets.length > most ? `${sets.length} sets: Sort into groups holds ${most}` : it.length > L.items ? `${it.length} items: Sort into groups holds ${L.items}`
      : it.some(([t]) => String(t).length > C.chars) ? `an item over ${C.chars} characters` : it.some(([, s]) => !sets.includes(s)) ? 'an item whose set is not listed' : null; },
  chips: ui => !(ui.answers || []).length ? 'no answer' : (ui.answers || []).some(a => a.length !== ui.slots) ? 'an answer that does not fill the slots'
    : new Set((ui.chips || []).map(String)).size !== (ui.chips || []).length ? 'two tiles with the same text' : null,
};
const kitFit = ui => (KIT_FIT[ui.t] ? KIT_FIT[ui.t](ui) : null);
function arrangeFor(ui, ok, bad) {
  const has = id => useComponents() && !!(window.AnswerTypes && AnswerTypes.has && AnswerTypes.has(id));
  const id = { order: 'order', venn: 'sort', chips: 'slots', match: 'match' }[ui.t];
  if (!id || !has(id) || kitFit(ui)) return null;
  let spec;
  if (ui.t === 'order') {
    const items = ui.items.map(String); let start = shuffle(items.map((_, i) => i));
    if (start.every((v, i) => v === i)) start = start.slice(1).concat(start.slice(0, 1));   // never already right
    spec = { type: 'order', q: '', items, start, reply: (resp, correct) => correct ? (ui.okText || '') : (ui.badText || '') };
  } else if (ui.t === 'venn') {
    const items = ui.items.map(([t, s]) => ({ text: String(t), b: ui.sets.indexOf(s) })), hints = ui.hints || {};
    spec = { type: 'sort', q: '', items, buckets: ui.sets.map(String),
      reply: (links, correct) => { if (correct) return ui.okText || ''; const k = items.findIndex((x, i) => (links || {})[i] !== x.b); return (k >= 0 && hints[ui.items[k][0]]) || ''; } };   // the first wrong item's hint, as before
  } else if (ui.t === 'match') {
    const R = ui.right.map(x => x.key), ans = ui.left.map(l => R.indexOf(String((ui.items.find(x => String(x[0]) === l.key) || [])[1]))), hints = ui.hints || {};
    spec = { type: 'match', q: '', left: ui.left.map(x => x.svg ? { text: x.text, svg: x.svg } : x.text), right: ui.right.map(x => x.svg ? { text: x.text, svg: x.svg } : x.text), ans,
      many: new Set(ans).size < ans.length, rows: [...ui.left, ...ui.right].some(x => x.svg), leftHead: ui.leftHead || 'PIECE', rightHead: ui.rightHead || 'WHOLE',   /* picture tiles lie in two rows, pieces over wholes (Match pairs v6, G38) */
      reply: (links, correct) => { if (correct) return ui.okText || ''; const k = ans.findIndex((a, i) => (links || {})[i] !== a); return (k >= 0 && hints[ui.left[k].key]) || ''; } };
  } else {
    const tiles = ui.chips.map(String), answers = ui.answers.map(a => a.map(String));
    spec = { type: 'slots', q: '', tiles, answer: answers[0], alt: answers.slice(1), lead: ui.lead || undefined, between: ui.between || undefined,   // the sentence frame (11 Nov)
      reply: (seq, correct) => correct ? (ui.okText || '') : ((ui.slips || {})[(seq || []).join('|')] || ui.badText || '') };
  }
  const host = $('div', { class: 'pl2-at' });
  AnswerTypes.mount(host, spec, { maxTries: 999, triesText: false, warn: false, decorate: tex,
    onAnswer: r => { if (r.correct) ok(); else bad('Not quite. ' + (spec.reply(r.response, false) || '')); } });
  /* the take-over of a match as a step (B164): the component shows the answer over the child's wrong links, and the step goes on as right */
  if (spec.type === 'match') host.reveal = () => { const at = host.querySelector('.at');
    if (!at || at.dispatchEvent(new CustomEvent('at:reveal', { cancelable: true }))) return false;
    setTimeout(ok, 2200); return true; };
  /* filled in through the component's own moves: the rows moved up one place at a time (its arrow keys), each item put in its
     set (a tap on it, then on the set), each tile tapped into the next empty slot; then its Submit */
  host.solve = () => {
    if (spec.type === 'order') { const rows = [...host.querySelectorAll('.at-ixrow')], cur = spec.start.slice();
      for (let p = 0; p < cur.length; p++) for (let at = cur.indexOf(p); at > p; at--) { quietly(() => rows[p].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }))); cur.splice(at, 1); cur.splice(at - 1, 0, p); } }
    else if (spec.type === 'sort') { const chips = [...host.querySelectorAll('.at-ixchip')], bks = [...host.querySelectorAll('.at-ixbucket')]; spec.items.forEach((x, k) => { tapOn(chips[k]); tapOn(bks[x.b]); }); }
    /* the right column's tiles, by column (G4 W119, 28 Nov): Match pairs, many to one wraps its LEFT tiles in .at-mrt too, so `.at-mrt .at-mtile`
       listed the items before the groups and linked item to item */
    else if (spec.type === 'match') { const ls = [...host.querySelectorAll('.at-mgrid > .at-mcol:first-child .at-mtile')], rs = [...host.querySelectorAll('.at-mgrid > .at-mcol:last-child .at-mtile')]; spec.ans.forEach((j, i) => { tapOn(ls[i]); tapOn(rs[j]); }); }
    else { const chips = [...host.querySelectorAll('.at-chip')]; spec.answer.forEach(t => tapOn(chips[spec.tiles.indexOf(t)])); }
    atSubmit(host); };
  return host;
}
const widgetLegacy = widget;
/* a legacy input is set like the rest (KIT.76): a fraction in a sort, order or pick-every button stacks top over bottom, in
   whichever step it appears, not only in On your own (G4 subtopic 1 checker, 8 Nov) */
widget = function (ui, ok, bad, ctx = {}) { return componentFor(ui, ok, bad, ctx.letters) || multiFor(ui, ok, bad) || numericFor(ui, ok, bad) || gridFor(ui, ok, bad) || fractionFor(ui, ok, bad) || arrangeFor(ui, ok, bad) || tex(widgetLegacy(ui, ok, bad, ctx)); };

/* Questions pass 2 (WORK.17; Visual models (4b)): a question drawn on a visual model names it, `figure: {kind: 'vm', model, values,
   variant?}`, and the design team's scene (site/visual-models/models.js) plays it. The learner makes each change (PIC.14): a
   step's `plays` lists the script steps (by id) that play once it is answered, its `opens` those that play when it opens.
   The catalogue is fetched once (model-catalogue.json). */
let VMCAT = null;
/* See it done's frame and layouts (see-layouts.json, 4c): fetched once; null where the page does not have it (the cards then keep the 924 board) */
let SEELAY = null;
const seeLayouts = () => SEELAY || (SEELAY = window.__SEE_LAYOUTS !== undefined ? Promise.resolve(window.__SEE_LAYOUTS)
  : fetch('see-layouts.json').then(r => (r.ok ? r.json() : null)).catch(() => null).then(j => (window.__SEE_LAYOUTS = j && j.frame ? j : null)));
const vmCat = () => VMCAT || (VMCAT = Promise.resolve(window.__VM_CAT || fetch('model-catalogue.json').then(r => r.json())).then(c => (window.__VM_CAT = c)));   /* kit-live.js leaves window.__VM_CAT a promise; the models read it as the catalogue itself (MO-05's soundsFor: a one-shape move, try:P or fold:A, threw), so the resolved catalogue is put back (26 Nov) */
const vmFig = it => [it.steps_figure, it.figure].find(f => f && f.kind === 'vm') || null;
/* a tap on a visual model (Answer types (4a) tap_model / tap_picture on a 'vm' figure): the scene's own parts take the taps (models.js
   records them by part key), and Check judges them by the input's rules: a count or a list of keys, only parts in `within`,
   a slip by the count tapped, else its miss */
const vmStill = vmP => vmP && vmP.then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); });   /* QUESTION.27 */
/* what On your own plays once a tap answer is right (design file "MO-05 answer replay plays the answer only", Hithesh, 12 Nov:
   "only the selected line need to get animated not all of them"): a bare `try` on MO-05 lines tried every line and ended on the
   last one, often a wrong one; it now tries only the lines the child tapped (cut<i> → try:#i). The same rule on MO-08's wholes
   (Hithesh, 12 Nov: "Yes, same rule"): candidates try only the wholes tapped (try:<label>), in their order. MO-08's tray already lays
   only the tapped pieces on a bare try, so it is left as it is. Every other play is unchanged. */
function ownPlays(plays, got, vf, typed) { return window.VModels && VModels.ownPlays ? VModels.ownPlays(plays, got, vf, typed) : [].concat(plays || []); }   /* models.js holds the rule (OWN.1), so the motion audit plays what the player plays */
/* Slide on the picture (KIT.72, Hithesh 17 Nov, G4 Q4: "In the design system, there is a slider. You could have used the slider"): the design system's
   Slider (Content Canvas createSlider, type 2: discrete, notched, the object itself the read-out) under the question's own picture; each value redraws the
   picture (MO-08: k copies laid end to end, numbered), so the child makes the amount and sees it.
   {type: 'slide_model', accept: [v], slips: {v: reply}, miss, label, more?: true (the value counts copies added to those laid at open)} */
function vmSlideWidget(inp, vmP, ok, bad) {
  const fb = $('div', { class: 'fb' }), host = $('div', { class: 'pl2-slide' });
  let sl = null, input = null, binding = null, done = false;
  let off = 0;   /* more: true (G4 Q280): the slider counts the copies added to those already laid ("how many more"), so it starts at 0 */
  const set = v => { if (!sl) return; const k = sl.set(+v + off) - off; if (input && +input.value !== k) { input.value = k; binding && binding.render(); } };
  vmP.then(sc => { sl = sc && sc.api.slider && sc.api.slider(); if (!sl) { fb.className = 'fb bad'; fb.textContent = 'This picture has no slider.'; return; }
    off = inp.more ? sl.start : 0; const lo = sl.min - off < 0 ? 0 : sl.min - off, hi = sl.max - off, st0 = sl.start - off;
    const CC = window.ContentCanvas;
    if (CC && CC.createSlider) { binding = CC.createSlider(host, { label: inp.label || 'Slide to make it', type: 2, value: st0, min: lo, max: hi, step: sl.step || 1, onChange: v => { if (done) return; fb.className = 'fb'; fb.textContent = ''; set(v); } }); input = host.querySelector('input'); }
    else { input = $('input', { type: 'range', min: lo, max: hi, step: sl.step || 1, value: st0, 'aria-label': inp.label || 'Slider' }); input.addEventListener('input', () => { if (!done) set(+input.value); }); host.append(input); }
    set(st0); });
  const go = $('button', { class: 'go', onclick: () => { if (!sl || done) return; const v = +input.value;
    if ([].concat(inp.accept).map(Number).includes(v)) { done = true; input.disabled = true; binding && binding.render(); go.disabled = true; fb.className = 'fb ok'; fb.textContent = 'Right.'; return ok(String(v)); }
    const m = 'Not quite. ' + ((inp.slips || {})[String(v)] || inp.miss || 'Look at the picture again.'); fb.className = 'fb bad'; fb.textContent = m; bad(m); } }, 'Check');
  const el = $('div', {}, host, $('div', { class: 'ctl' }, go), fb);
  el.reveal = () => set([].concat(inp.accept)[0]);
  el.solve = () => vmP.then(() => { set([].concat(inp.accept)[0]); go.click(); });
  return el;
}
/* The kit's object to tap (types-tap.css .at-tp-disc; 23 Nov): an object in a scene (MO-06's pots …) that takes taps through its round
   pad rests on a dashed violet disc sized to the object, drawn just under it; the disc follows the pad by CSS (player2.css .pl2-disc).
   The pad itself (44 px, the touch target) stays unseen. A cut's tab or a dot (no object drawn before its pad) gets none. */
function vmDiscs(box) {
  const NS = 'http://www.w3.org/2000/svg';
  (window.VModels && VModels.discsOn ? VModels.discsOn(box) : []).forEach(({ g, obj }) => {   /* the drawing says which objects take a disc: never the parts of a whole (M08 review, 23 Nov: the discs crossed the next part) */
    if (g.querySelector(':scope>.pl2-disc')) return; let b; try { b = obj.getBBox(); } catch (e) { return; } if (!(b.width > 0)) return;
    const d = document.createElementNS(NS, 'circle'); d.setAttribute('class', 'pl2-disc'); d.setAttribute('aria-hidden', 'true');
    d.setAttribute('cx', (b.x + b.width / 2).toFixed(2)); d.setAttribute('cy', (b.y + b.height / 2).toFixed(2)); d.setAttribute('r', (Math.max(b.width, b.height) / 2 + 6).toFixed(2)); g.insertBefore(d, obj); });
}
/* the On the picture targets on a model's scene (AnswerTypes.pictureTargets, types-tap.js; Hithesh, 24 Nov 2026: "the states of the
   interaction on the visual rendered by the visual model must match exactly with the interaction states and behaviour from the 'On the
   picture' answer type. Including the first time cue"). The kit draws the targets with the components' own code; the model says where they
   are (VModels.tapTargets) and keeps the picks; a tap on the kit's target taps the model's own. One layer per tap step. */
const VM_KIT_LAYER = true;   /* on again 24 Nov (Hithesh: the taps and the first-time cue as approved in the preview). Back on with a clean hand-over:
   the verdict shows on the kit's targets for one beat (--cc-morph), the layer goes, and only then does the model play its move, so the
   model's cut and fold are never covered (before, the layer stayed on for --cc-hold while the model moved under it). */
const vmKit = (sc, opts) => {
  if (!VM_KIT_LAYER) return null;
  if (!sc || !sc.box || !(window.AnswerTypes && AnswerTypes.pictureTargets && window.VModels && VModels.tapTargets)) return null;
  const pic = sc.box.querySelector('svg'); if (!pic) return null;
  if (pic.__pt) pic.__pt.destroy();
  const hitOf = k => sc.box.querySelector(`[role=button][data-key="${CSS.escape(String(k))}"]`);
  return (pic.__pt = AnswerTypes.pictureTargets(pic, () => VModels.tapTargets(pic, k => (sc.api && sc.api.pickEls ? sc.api.pickEls(k) : [])), {
    picked: k => !!(sc.api && sc.api.picks && (sc.api.picks().has(k) || sc.api.picks().has(String(k)))),
    tap: k => { const h = hitOf(k); if (!h) return; const has = () => !!(sc.api && sc.api.picks && (sc.api.picks().has(k) || sc.api.picks().has(String(k)))), was = has();
      if (LADDER && h.getAttribute('data-cc-part') === 'cell') { h.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); dispatchEvent(new PointerEvent('pointerup')); if (has() !== was) return; }
      h.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); },   /* a Content Canvas part that shades on press (a plain take: G4 Q771's apple) is pressed, as its own keyboard path does, and clicked only if the press picked nothing; a click alone never reached it, so the tap flickered and went (Admin, 3 Dec 2026) */   /* the child's own tap: the model's pick and its sound */
    root: sc.box, onRetry: opts && opts.onRetry })); };
function vmTapWidget(inp, vmP, ok, bad, played = null, skip = null) {
  if (inp && inp.type === 'slide_model') return vmSlideWidget(inp, vmP, ok, bad);   /* skip: pieces already coloured by earlier steps or parts, which take no tap (#13) */   /* played: the move ids played so far, so the drawing judges a share it has dealt as whole groups (models.js dealt) */
  const fb = $('div', { class: 'fb' });
  vmP.then(sc => sc && sc.box && !(sc.api && sc.api.discs === false) && vmDiscs(sc.box));   /* the drawing says whether its objects take the tap disc (models.js discs) */   /* a part of one whole (MO-10) is its own target and shows its pick by the ring traced on its outline (KIT.63); the disc is for an object in a scene: on 6 slices of a dosa the discs overlapped each other and hid the slices (M02 review, 23 Nov) */
  /* one right part (a flat accept of one key): a new tap moves the pick (M03 review, 23 Nov: a wrong tap, then the right one, was judged as both) */
  vmP.then(sc => { if (sc && sc.api && sc.api.one) sc.api.one(Array.isArray(inp.accept) && inp.accept.length === 1 && !Array.isArray(inp.accept[0]) && !inp.many); });
  const picks = sc => (sc && sc.api.picks && sc.api.picks()) || new Set();
  /* the drawn things a pick stands for (models.js api.pickEls: a line and its label, a part, a dot, a shape, a piece) */
  const elsOf = (sc, keys) => sc && sc.api.pickEls ? keys.flatMap(k => sc.api.pickEls(k) || []) : [];
  const clear = () => vmP.then(sc => { if (!sc) return; unWrong(document.querySelector('.pl2-vm')); picks(sc).clear(); if (sc.api && sc.api.knows && sc.api.knows('sync')) Promise.resolve(sc.play(['sync'])).catch(() => {}); sc.api.model && document.querySelectorAll('.pl2-vm [data-picked]').forEach(e => e.removeAttribute('data-picked')); document.querySelectorAll('.pl2-vm [aria-pressed="true"]').forEach(e => e.setAttribute('aria-pressed', 'false')); fb.className = 'fb'; fb.textContent = ''; });
  /* judged right once, the input takes no second Check (G4 W225, W217, 28 Nov): a Check pressed again while the right answer's move plays judged it
     right again, so the move played again (On your own's parts waited on each replay in turn), and Step by step's closing step, put right a
     second time, set its Check back over the Finish it had just shown */
  let rightOnce = false;
  let pendingReset = null;   /* EXPERIMENT (the ladder, F1): the reset after a wrong Check, still to come; a tap during the hold cancels it and resets at once, so that tap picks (it was wiped when the reset fired after it) */
  let judged = false;   /* a new try starting clean (the model's records of the last try cleared) is to come: the first attempt wiped the next pick (24 Nov) */
  const check = () => vmP.then(sc => {
    if (rightOnce) return;
    const got = [...picks(sc)].map(String).filter(k => !(skip && skip.has(k))), within = (inp.within || []).map(String);   /* a piece an earlier step took is not this step's (S05 review, 24 Nov): the gate turns it off, and a pick that lands on it anyway is not counted */
    if (!got.length) { fb.className = 'fb bad'; fb.textContent = 'Tap the parts on the picture first.'; if (el.onEmpty) el.onEmpty('Nothing tapped yet. ' + (inp.cue || 'Tap the parts on the picture.')); return; }   /* a Check with nothing tapped says what to tap in the row's strip, and is not a try (KIT.38; M08 review, 24 Nov) */
    /* the drawing judges its own taps (models.js judge): right or wrong, which to mark, and the input's own reply for these taps */
    const J = sc.api.judge(inp, got, played), split = J.split;
    /* `accept` may list alternatives (10 Nov): [[…], […]] is right when the taps are exactly any one of the sets (a join drawn any of the
       right ways); J.acc is then the set nearest the taps, so the wrong shake and the reply speak to it */
    const acc = J.acc, right = J.right;
    unWrong(document.querySelector('.pl2-vm'));
    const pt = sc && sc.box && sc.box.querySelector('svg') && sc.box.querySelector('svg').__pt;
    if (right) { rightOnce = true; fb.className = 'fb ok'; fb.textContent = 'Right.'; if (sc && sc.api.tapOnly) sc.api.tapOnly(false);
      if (!pt) return ok(got);
      pt.judge({ right: got }); pt.lock(true);   /* the verdict for one beat, then the layer goes and the model plays its move, never under the layer */
      return new Promise(r => setTimeout(r, tokPx(sc.box, '--cc-morph', 600))).then(() => { pt.show(false); return ok(got); }); }   /* answered: the picture plays, it takes no more taps; the taps go with it (MO-05 answer replay) */
    /* the wrong shake: the parts tapped that are not right (by a list of keys, or outside `within`); by a count, or a broken share, every part tapped */
    const countOnly = J.countOnly;   /* a count of parts: the parts tapped are not wrong, the count is; they are shaded as tapped, with the count said (Admin, 23 Nov) */
    const wrongKs = J.wrong;
    /* the component's verdict on the kit's targets: as Tap on the figure judges several picks, each right pick green and each wrong one
       red with its cross and one shake; judged by a count, every pick is wrong together (Tap the picture model, KIT.64) */
    if (pt) pt.judge(J.marks);
    else if (!countOnly) wrongShake(elsOf(sc, wrongKs));
    /* every part tapped is right, but not all of them (Admin, 24 Nov, M02 live review, G4 Q10: three of the four blue parts heard "That part is not blue",
       a reply written for part 3 read as "3 taps"): the reply says not all are tapped yet; only a reply written for that very set of taps says more,
       and a single tap named by a bare number is never such a set (G5 Q35, 26 Nov: one tray piece "6" heard the reply for six pieces).
       The picture already shows the tapped parts right and the others as they were. */
    const fewRight = J.few;
    /* el._missDone: when this miss's own try and the reset after it are over, so a first miss's move (STEP.24) plays after them and stays */
    let missDone = () => {}; el._missDone = new Promise(r => { missDone = r; });
    /* a right but short set of lines is called lines, as the question calls them (#273, QUESTION.35) */
    if (fewRight) { const own = J.slip, m = 'Not quite. ' + (own || ('The ' + (J.lines ? 'lines' : 'parts') + ' you tapped are right, but not all of them are tapped yet. ' + (inp.cue || 'Tap every one the step asks for.')));
      missDone(); fb.className = 'fb bad'; fb.textContent = m; tex(fb); bad(m); return; }
    /* a step judged by which parts (accept lists keys) names its slips by part: one part tapped, named by a bare number, reads its own slip, never
       the slip of the part whose number is the count of taps (#182, 26 Nov: on G4 Q60 the Rose part heard part 1's "That part has Mogra") */
    const m = 'Not quite. ' + (split ? (J.slip || 'Those are not one whole group. Tap all of one group, and nothing from the others.')   /* a broken share: the count's own reply where the count is wrong (1 diya, half a group), else what is wrong with the share (M08 review, 23 Nov) */
      : (J.slip || inp.miss || 'Look again at the parts the step asks for.'));   /* a slip by the very parts tapped (9 Nov: a wrong cut, "cut0"), else by how many; a part named by a bare number is never read as a count (M08 review, 23 Nov) */
    fb.className = 'fb bad'; fb.textContent = m; tex(fb); bad(m); judged = true;   /* the next tap starts a new try (below) */
    /* a wrong answer plays no move (OWN.1: "a miss plays no move"; Hithesh, 24 Nov, G4 Q29, Q19: "you can just leave it by showing it is that wrong
       answer warning sign, and then reset the image ... Only for the right answer, you basically cut and fold and show it. In general, across all
       the questions"): the verdict shows (red, its cross, one shake) for --cc-hold, then the picture is reset, nothing picked and no mark left, so
       the child sees the picture is theirs to try again. Why it is wrong is said in words (the strip); Step by step explains. Until 24 Nov a wrong
       MO-05 line was cut and folded (Hithesh, 16 Nov) and kept as a record. */
    const resetAfter = tokPx(sc && sc.box ? sc.box : document.documentElement, '--cc-hold', 1800);
    /* EXPERIMENT (the ladder, F1): the reset takes off only the picks this Check judged; a tap the child made since (while the verdict held, or while
       Step by step tried the wrong whole) stays picked, so the first tap after a miss picks */
    const judgedKs = got.slice(), reset = !LADDER ? () => Promise.resolve(clear()).then(() => { if (pt) pt.rest(); }) : () => vmP.then(sc => { if (!sc) return; const p = picks(sc), fresh = [...p].map(String).filter(k => !judgedKs.includes(k));
      if (!fresh.length) return clear(); unWrong(document.querySelector('.pl2-vm')); if (sc.api.unpick) sc.api.unpick(judgedKs); fb.className = 'fb'; fb.textContent = ''; }).then(() => { if (pt) pt.rest(); });   /* the picks cleared first, then the targets drawn at rest */
    /* Step by step explains (Hithesh, 24 Nov: "in step by step, when I click on the lines in the figure, be it correct or wrong, we will basically
       show the animation related to only that selection"): a wrong set of lines is tried, those lines only (cut together and counted where the
       question asks for n equal parts), then its records go and the picture is the child's again */
    /* and any other pick with a try of its own (MO-08's wholes, a row's shapes; Hithesh, 25 Nov 2026), with the step's own piece (W603): the
       drawing works out the try (models.js tryPicked) */
    const tries = inp._inStep && sc && sc.api && sc.api.tryPicked ? sc.api.tryPicked(got, inp._stepPlays || inp.plays) : [];
    if (tries.length) {
      new Promise(r => setTimeout(r, tokPx(sc.box, '--cc-morph', 600))).then(() => { if (pt) pt.show(false); return Promise.resolve(sc.play(tries)).catch(() => {}); })
        .then(() => new Promise(r => setTimeout(r, resetAfter))).then(() => sc.api.wipes && sc.api.wipes().length ? Promise.resolve(sc.play(sc.api.wipes())).catch(() => {}) : null)
        .then(() => { if (pt) pt.show(true); return reset(); }).then(missDone, missDone);
      return;
    }
    if (!LADDER) { setTimeout(() => Promise.resolve(reset()).then(missDone, missDone), resetAfter); return; }   /* On your own: the sign, then the picture reset, no move (OWN.1) */
    pendingReset = { done: missDone, t: setTimeout(() => { pendingReset = null; Promise.resolve(reset()).then(missDone, missDone); }, resetAfter) };   /* On your own: the sign, then the picture reset, no move (OWN.1); a tap before then resets at once (onRetry) */
  });
  const el = $('div', {}, $('div', { class: 'tapcue' }, (inp.cue || 'Tap the parts on the picture.')), $('div', { class: 'ctl' }, $('button', { class: 'go', onclick: check }, 'Check'), $('button', { class: 'ghost', onclick: () => { clear(); if (vmP) vmP.then(sc => { const t = sc && sc.box && sc.box.querySelector('svg') && sc.box.querySelector('svg').__pt; if (t) t.rest(); return sc && sc.api && sc.api.wipes && sc.api.wipes().length ? sc.play(sc.api.wipes()) : null; }).catch(() => {}); } }, 'Clear')), fb);   /* Clear also wipes the lines tried after a wrong Check (Admin, 23 Nov) */
  /* when the step is shown after two misses, the model plays the right parts, never the child's wrong taps (9 Nov, review
     fixes 1: a wrong line through the middle was cut, folded and captioned "they do not cover") */
  el.reveal = () => vmP.then(sc => { if (!sc || !Array.isArray(inp.accept)) return; const p = picks(sc); p.clear(); (inp.accept.every(Array.isArray) ? inp.accept[0] : inp.accept).forEach(k => p.add(String(k))); });
  /* filled in by the player (On your own solved): the right parts tapped on the scene itself, so they show picked as a child's taps
     do, then Check, which plays the input's moves. A count takes the first parts the gate leaves live (in `within` when it has one);
     a join (d1-d5) taps its two dots. A part the scene does not take by a tap is picked directly. */
  el.solve = () => vmP.then(sc => frames(() => false, 2).then(() => {
    if (!sc) return; const box = sc.box || document, hit = k => box.querySelector(`[role=button][data-key="${CSS.escape(String(k))}"]`);
    let want = Array.isArray(inp.accept) ? (inp.accept.every(Array.isArray) ? inp.accept[0] : inp.accept).map(String) : null;
    if (!want) { const g = window.VModels && VModels.gateOf ? VModels.gateOf(inp) : {}, sk = skip || new Set(), w = (inp.within || []).map(String), dl = sc.api.dealt ? sc.api.dealt(played) : null, groups = dl ? dl.groups : 0;
      const live = [...box.querySelectorAll('[role=button][data-key]')].map(e => e.getAttribute('data-key')).filter((k, i, a) => a.indexOf(k) === i && !sk.has(k) && (!w.length || w.includes(k)) && (!g.test || g.test(k)));
      const pool = w.length ? w.filter(k => !sk.has(k)) : live, N = +inp.accept || 0, byG = {};
      if (groups) pool.forEach(k => (byG[+k % groups] = byG[+k % groups] || []).push(k));   /* a share is whole groups: the parts of one group */
      want = ((groups && Object.values(byG).find(a => a.length >= N)) || pool).slice(0, N); }
    want.forEach(k => { if (hit(k)) tapOn(hit(k)); else if (/^d\d+-d\d+$/.test(k)) k.split('-').forEach(d => tapOn(hit(d))); });
    const p = picks(sc); if (!want.every(k => p.has(k))) { p.clear(); want.forEach(k => p.add(k)); }
    tapOn(el.querySelector('button.go')); }));
  clear();   /* a new tap step starts with nothing picked: taps from an earlier tap step on the same model never carry over (10 Nov, 795.8-R12) */
  /* the kit's targets for this step, laid once the model has gated its targets (below), then the first-time cue, timed from when it shows */
  vmP.then(sc => frames(() => false, 2).then(() => { const pt = vmKit(sc, { onRetry: () => { if (pendingReset) { clearTimeout(pendingReset.t); const d = pendingReset.done; pendingReset = null; d(); } clear(); } });   /* the next try starts from nothing picked, as the component's Try again */   /* the next try starts from nothing picked, as the component's Try again */ if (pt) pt.cue(); }));
  /* one way to answer (QUESTION.27; 12 Nov, G4 Q34): only the targets this step judges take taps, and the other shapes of
     a row rest, so the child sees which shape is being answered and what on it to tap */
  vmP.then(sc => { if (sc && sc.api.tapOnly && window.VModels && VModels.gateOf) { const g = VModels.gateOf(inp), sk = skip && skip.size ? skip : null;
    sc.api.tapOnly(g.test === false ? false : sk ? (k => (g.test == null || g.test(k)) && !sk.has(String(k))) : g.test, g.focus); } });
  return el;   /* `cue` (9 Nov): what to tap, in the question's words ("Tap where to cut.") */
}
function vmScene(host, f) {
  host.innerHTML = '<div class="meta" style="padding:30px 12px;text-align:center">Drawing the visual model…</div>';
  if (!window.VModels) { host.innerHTML = '<div class="meta" style="padding:30px 12px;text-align:center">The visual model ' + escA(f.model) + ' plays where models.js is loaded.</div>'; return Promise.resolve(null); }
  return vmCat().then(cat => {
    const w = host.clientWidth, h = host.clientHeight, area = w > 0 && h > 40 ? +(w / h).toFixed(1) : 0;   /* the box's shape as the drawing is made, for a drawing that lays out to it (MO-05 v24) */
    const box = $('div', { class: 'pl2-vm' }); host.innerHTML = ''; host.append(box);
    const api = VModels.mount(box, { model: f.model, values: f.values || {}, variant: f.variant, area }, cat);   /* the box's shape goes with the picture; the drawing lays out to it */
    /* one way to answer (QUESTION.27, 12 Nov): the picture is a still until a tap input asks for taps (vmTapWidget opens only the
       targets that input judges); an answer given in options or boxes never has a second, tappable picture beside it */
    if (api.tapOnly) api.tapOnly(false);
    const ids = api.order();
    let at = 0;   // the next script step to play
    /* an id may name one shape's move, <id>:<label> (MO-05 row, 9 Nov: fold:A, fold:#0): a step with one plays its ids on the scene as it stands (api.playIds) */
    const one = id => (/^[a-z]+:./.test(id) || (!ids.includes(id) && api.knows && api.knows(id))) && api.playIds;   /* stage 3 (10 Nov): a step the scene plays that its Play-all script leaves out (MO-05 keep, apart) is played the same way */
    const play = list => { list = [].concat(list || []); if (list.some(one)) return api.playIds(list.filter(id => one(id) || ids.includes(id)));
      return list.reduce((ch, id) => ch.then(() => { const k = ids.indexOf(id); if (k < 0) return null; at = k + 1; return api.goTo(k, true); }), Promise.resolve()); };
    return { api, box, play, all: () => api.play(), reset: () => { at = 0; return api.reset(); } };
  }).catch(e => { notServed(CUR_Q.it, CUR_Q.form, 'text', 'the picture could not be drawn: ' + e.message); host.innerHTML = '<div class="fb info pl2-pic-words">' + escA((f && f.description) || 'The picture, in words: see the question.') + '</div>'; return null; });   /* the text level: the picture's own description */
}

/* Picture options drawn by a visual model (W-KIT-1 / W-MO05-8, 10 Nov; KIT.102): an option's picture, options[i][4], is
   either hand-made markup ({svg_markup, description}, as before) or a still of a model at rest:
     [label, right, slip, reply, {vm: {model, variant?, values, at?}, description?}]
   - model, variant, values: as a 'vm' figure's (Visual models (4b)). When the item's figure or steps_figure is a 'vm' figure of the
     same model (and variant), its values are shared: an option's values override only the keys it gives, so a wrong option
     writes only what makes it wrong ({values: {start: [4, 5]}}); model and variant may then be left out. variant: null
     asks for the model's own scene (one shape of a row figure: {variant: null, values: {outline, box, cuts}}), sharing
     nothing with a figure drawn on a variant.
   - at: where the still rests. Left out: the model as it opens. A script step id ('unfold'): the scene once every step up
     to and including that one has played. A list of ids, or one shape's move (['fold:A', 'unfold:A'], 'try:P'): those ids
     played in order from the opening (api.replaySteps).
   Every still is played silently in reduced motion, nothing in it moves or takes a tap or the focus (inert): the option
   itself is the tap target, and shakes when it is wrong (KIT.64). The stills of one question share one frame, the union of
   what they draw, so they are at one scale. An option may keep svg_markup beside vm: it is drawn where models.js is not
   loaded or the values do not draw. */
const isVmPic = p => !!(p && typeof p === 'object' && (p.vm || p.kind === 'vm'));
/* the still an option's picture mounts is worked out by the drawings (models.js optionPicture): an option on a row is one shape, an
   option that brings its own list keeps nothing the figure points at by place (G4 Q465, Q466, Q590, Q753) */
function vmOptOf(pic, it, label) {
  if (!isVmPic(pic) || !window.VModels || !VModels.optionPicture) return pic;
  return { ...pic, vm: VModels.optionPicture(pic, [it && it.figure, it && it.steps_figure], label) };
}
let stillQueue = Promise.resolve();   /* the stills that are settling, one after another (see putPic) */
/* draws a picture option's picture at the top of its button b, in the row of options `row` */
function putPic(b, pic, row) {
  if (!isVmPic(pic) || !window.VModels) { b.insertAdjacentHTML('afterbegin', optFig(pic)); return; }
  const v = pic.vm || vmOptOf(pic, null).vm, box = $('span', { class: 'pl2-vm pl2-optvm', role: 'img', 'aria-label': pic.description || ('Visual model ' + v.model) });
  box.inert = true; b.prepend(box);
  row._vmWait = (row._vmWait || 0) + 1;
  const fallback = e => { if (window.console) console.warn('picture option', v.model, e && e.message); box.remove(); b.insertAdjacentHTML('afterbegin', optFig(pic)); };   /* its svg_markup, else its description */
  vmCat().then(cat => {
    const api = VModels.mount(box, { model: v.model, values: v.values || {}, variant: v.variant }, cat);
    box._api = api; [...box.children].forEach(c => { if (!c.classList.contains('vm-board')) c.remove(); });   /* the still only: no controls, step list or spoken lines inside the option */
    const at = v.at, list = [].concat(at == null ? [] : at), sid = api.order();
    if (!list.length) return null;
    /* one still settles at a time (Hithesh, 18 Nov, G4 Q301 "animated as soon as I load"): goTo and replaySteps switch the
       kit's one shared reduced-motion flag on and back off, so stills settling together let the first to finish turn motion
       back on under the others, and a later option's fold played (Q301 C; Q531, Q540, Q736, Q740) */
    const settle = () => {
      if (list.length === 1 && sid.includes(list[0])) return api.goTo(sid.indexOf(list[0]) + 1, false);   /* the scene just after that step */
      if (!api.replaySteps) throw new Error('this scene cannot rest at ' + list.join(', '));
      return api.replaySteps([list, []]);   /* the ids played silently, then nothing with motion: a still */
    };
    const done = stillQueue.then(settle);
    stillQueue = done.catch(() => {});
    return done;
  }).catch(fallback).then(() => { if (--row._vmWait === 0) frameStills(row); });
}
/* one frame for every still in a row of options: the union of what each draws (its invisible tap targets left out), with a
   small margin, so the options are drawn at one scale; measured once the row is on the page */
function frameStills(row, tries = 0) {
  if (!row.isConnected) { if (tries < 600) requestAnimationFrame(() => frameStills(row, tries + 1)); return; }
  if (row._beforeFrame) row._beforeFrame();
  const svgs = [...row.querySelectorAll('.pl2-optvm svg.vm-svg')]; if (!svgs.length) return;
  /* a scene's words (its caption, "opened out: the creases make equal parts") are not drawn in an option: the words are the
     steps', and a caption would tell the answer; marks stay (a letter, a number, a fraction) */
  svgs.forEach(svg => svg.querySelectorAll('text').forEach(t => { if (isWords(t.textContent)) t.style.display = 'none'; }));
  let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
  const shown = el => { for (let e = el; e && e.tagName.toLowerCase() !== 'svg'; e = e.parentNode) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return false; } return true; };
  svgs.forEach(svg => { const inv = svg.getScreenCTM() && svg.getScreenCTM().inverse(); if (!inv) return;
    svg.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text,image,use').forEach(el => {
      if (/vm-hit|vm-answer/.test(el.getAttribute('class') || '') || !shown(el)) return;
      const r = el.getBoundingClientRect(); if (!r.width && !r.height) return;
      const p = new DOMPoint(r.left, r.top).matrixTransform(inv), q = new DOMPoint(r.right, r.bottom).matrixTransform(inv);
      x1 = Math.min(x1, p.x); y1 = Math.min(y1, p.y); x2 = Math.max(x2, q.x); y2 = Math.max(y2, q.y); }); });
  if (!isFinite(x1)) return;
  const pad = 8, vb = [x1 - pad, y1 - pad, x2 - x1 + 2 * pad, y2 - y1 + 2 * pad].map(n => +n.toFixed(1)).join(' ');
  svgs.forEach(svg => svg.setAttribute('viewBox', vb));
}

/* show it, then ask about it (Hithesh, 16 Nov, G4 Q111 in M5: "in one step there are three boxes, and in the next suddenly six"):
   a step that asks for a number about the picture (how many parts now, the fraction now) sees the fold or the cut that makes
   those parts as the step opens, not after it is answered. The folds and cuts at the head of its moves are played when the step
   opens; what answers it (number, count, take, write) still plays after. A step that asks to choose a move keeps its moves for after. */
const SHOW_FIRST_INPUT = new Set(['numpad', 'fraction_pad', 'keypad', 'several', 'numeric']), MAKES = /^(fold|unfold|cut|kfold|kunfold)(:.+)?$/;
/* a step that asks the child to plan the move ("How many parts will you cut it into?", "How many cuts halve it?", "if you halve again") is answered by
   the move itself: showing it first would give the answer away, so it keeps its moves for after (16 Nov: 26 such steps in G4) */
const PLAN_ASK = /\b(will|must|should|would|could|can)\b|\bhow many (more )?(cuts|folds)\b|\bif (you|we|they|he|she)\b|\bfewest\b|\bgo in each\b|\bneeds? to\b/i;
const showsFirst = s => SHOW_FIRST_INPUT.has(s?.input?.type) && MAKES.test(String([].concat(s.plays || [])[0] || '')) && !PLAN_ASK.test(String(s.ask || ''));
/* a word problem's Given step (PV-159, Practice V2, 2 Dec 2026): the maker writes it as Step by step's first step (PV-170). Where that step names no
   story words to light, the intro's Before the answer does: the words it quotes that are in the stem are lit. Nothing is added or reordered. */
const givenFirst = it => { const I = it && it.intro, G = I && I.kind === 'given' && I.given_step, s0 = it && Array.isArray(it.steps) && it.steps[0]; if (!G || !s0 || (Array.isArray(s0.highlight) && s0.highlight.length)) return it;
  const lit = (String(G.before_answer || '').match(/"([^"]+)"/g) || []).map(q => q.slice(1, -1)).filter(q => String(it.stem || '').includes(q)); if (!lit.length) return it;
  return { ...it, steps: [{ ...s0, highlight: lit }, ...it.steps.slice(1)] }; };
const showFirst = it => { if (!it || !Array.isArray(it.steps) || !it.steps.some(showsFirst)) return it;
  return { ...it, steps: it.steps.map(s => { const pl = [].concat(s.plays || []); if (!showsFirst(s)) return s;
    let k = 0; while (k < pl.length && MAKES.test(String(pl[k]))) k++;
    return { ...s, opens: [...[].concat(s.opens || []), ...pl.slice(0, k)], plays: pl.slice(k) }; }) }; };
/* EXPERIMENT, the ladder's "Now you try" (local only, 1 Dec 2026, G4 W110): a question may carry now_try {stem?, respond: {…}}, the words of its
   one more try (e.g. "Cut it another way", accepting the right answers other than the one See it done showed); merged over the question */
const nowTry = it => it && it.now_try ? { ...it, stem: it.now_try.stem || it.stem, respond: Array.isArray(it.respond) ? it.respond : { ...(it.respond || {}), ...(it.now_try.respond || {}) } } : it;
/* EXPERIMENT (the ladder trials, 1 Dec 2026): a move's promise that never settles (G4 Q530's write:1) never holds the answer back: the
   wait for it ends after `ms` (the fold thread: a right answer showed no Right and kept Check) */
const settled = (p, ms = 6000) => !LADDER ? Promise.resolve(p).catch(() => {}) : Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
/* a question solved in On your own stays solved while it is the one open (B209): the child looks at another form and comes back to the
   answer as it stood, its Next question still there. The solved screen is kept as it was drawn; another question forgets it */
let KEPT = null;
const keptKey = it => [it && (it.item_id || it.source_question_id) || '', it && it.stem, JSON.stringify(it && it.respond || '')].join('|');
function keepOwn(hostEl, key) {
  hostEl.querySelectorAll('input').forEach(x => x.setAttribute('value', x.value));   /* a copy takes attributes, not what was typed */
  const box = hostEl.querySelector(':scope > .p2-fit'); if (box) KEPT = { key, box: box.cloneNode(true) };
}
function keptOwn(hostEl, opts) {
  KEPT.away = false;
  const fitBox = KEPT.box.cloneNode(true), canvas = fitBox.querySelector('.p2-canvas'); hostEl.append(fitBox);
  const fit = () => { if (!canvas.isConnected) return; const cs = getComputedStyle(hostEl), W = hostEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), D = parseFloat(canvas.style.width); if (!(W > 0 && D > 0)) return;
    const FH = canvas.classList.contains('frame') ? parseFloat(canvas.style.height) : 0; let k = Math.min(1.5, W / D);
    if (FH) { const H = /auto|scroll|hidden/.test(cs.overflowY) ? hostEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) : innerHeight - Math.max(0, hostEl.getBoundingClientRect().top) - 14; if (H > 60) k = Math.min(k, H / FH); k = Math.max(0.2, k); }
    canvas.style.transform = `scale(${k})`; canvas.style.setProperty('--p2-k', k.toFixed(3)); canvas.style.left = Math.max(0, (W - D * k) / 2) + 'px'; fitBox.style.height = Math.ceil((FH || canvas.offsetHeight) * k) + 'px'; };
  fitBox.querySelectorAll('.sx-actions button').forEach(b => { if (b.textContent.trim() === 'Next question') b.onclick = () => { KEPT = null; if (opts && opts.onNext) opts.onNext(); }; });
  fit(); addEventListener('resize', fit); if (opts && opts.onForm) opts.onForm('own');
  const off = () => removeEventListener('resize', fit); off.hint = null; return off;
}
function mount(hostEl, it, form, opts) {
  it = givenFirst(showFirst(it));
  /* a question on a CC widget (wx/cc-picture.js; D10, 7 Dec 2026: the thin player retired): its picture is Content Canvas's board, each
     form's own, in this player's picture box. The player asks and judges by the record's keys; a right answer is handed to the board,
     which plays what follows. Everything below that draws or plays a `vm` picture leaves the board alone */
  const CCQ = it && it.cc && it.cc.built && window.WXCCPic ? it.cc : null;
  /* every Play board is in Content Canvas's practice context (context:practice, cc-migration-plan §2a): its boards take the practice values and behaviours */
  const CCP = CCQ ? practiceBoards(CCQ.built) : null;
  /* On your own's picture on a CC question is read from one field only, the question's own_picture (A2; Hithesh, 9 Dec 2026: per question,
     does it need a picture to be understood?), through WXCCPic.ownPicture. `needs: true` with a picture made for the question: that picture
     (its own board). Anything else: no picture in On your own, before or after the answer (the no-picture layout, .sx-nopic), its answers
     judged by the record's keys with nothing played on a board. Never Step by step's or See it done's opening picture. No value set is
     logged as not served (the check, qsandbox/form_gen/own_picture.py, fails it) */
  /* a question with no own_picture value yet (one not labelled: every chapter but G4's widget questions, 9 Dec 2026) keeps the picture it
     had before A2, the call's, so a tap answer always has its picture to tap; the check (own_picture.py) still fails it until it is labelled */
  const OWNP = CCQ && WXCCPic.ownPicture ? WXCCPic.ownPicture(it, CCQ.call) : null, ownBoard = !!(OWNP && ((OWNP.needs === true && OWNP.params) || OWNP.needs === null));
  if (OWNP && !ownBoard && OWNP.needs === true) notServed(it, 'own', 'text', 'On your own needs a picture, and none is made for the question (own_picture.picture)');
  const ccOwnPic = f => !CCQ || f !== 'own' || ownBoard;   /* the form shows a CC board: Step by step and See it done always, On your own only with its own picture */
  CUR_Q = { it, form }; LADDER = !!(opts && opts.flow && opts.flow.ladder); try { document.documentElement.classList.toggle('pl2-ladder', LADDER); } catch (e) { /* no document */ }   /* the page knows the ladder too: the drawings, the answer types and the stylesheet keep the ladder's changes to it (html.pl2-ladder), so the bank plays as before */
  if (opts && opts.flowState && opts.flowState.finalTry) it = nowTry(it);
  ruleStart(it);   /* a rule's parts start unanswered in every form (rule-accepted answers) */
  hostEl.innerHTML = ''; hostEl.classList.add('p2'); followTheme(hostEl);
  const KEY = keptKey(it); if (KEPT && KEPT.key !== KEY) KEPT = null;
  if (KEPT && form !== 'own') KEPT.away = true;
  if (KEPT && form === 'own' && !(opts && opts.flowState)) { if (KEPT.away) return keptOwn(hostEl, opts); KEPT = null; }   /* On your own asked for again with no other form between is a fresh go */
  let ownRight = false;   /* answered right in On your own: kept when the child looks at another form (B209) */
  tapSounds(hostEl);
  /* the end sound: the last step (or the last part of On your own) is the whole question, `solved`; a step before it `right-small`;
     On your own with one answer `right` */
  const endOf = i => () => i + 1 >= L.length ? 'solved' : 'right-small';
  const ownEnd = j => () => { const n = ownSeq(it).length; return n <= 1 ? 'right' : j + 1 >= n ? 'solved' : 'right-small'; };
  /* the three-panel Step by step (Hithesh, 10 Nov, for the user-facing app, first in the Review Room's full screen): the steps
     on the left (done and current only), the step's working and answer in the middle, the visual model on the right */
  let panelsP = (opts && opts.panels) || {};
  /* See it done is the item's own cards (5f) whenever it has `see`: they take the player's whole canvas, with no StepPanels and
     no guided flow around them (seeCards); a `see` that fails the cards' checks (5f, SEE.24) plays nothing and says so. An item without `see`
     keeps today's See it done. A host may ask for the cards (opts.see 'cards', the preview) or for today's (opts.see 'today'). */
  /* 24 Nov (Admin: "both of this has to be shown in the new format only"): one See it done per question on every path. A question
     with `see` plays its cards from the See it done tab AND from the flow (On your own's or Step by step's See it done, toCards);
     a host may still ask for the cards (opts.see 'cards', the preview). A question without `see` has no cards yet (SEE.39: they
     are generated; 1,680 playable drafts on 24 Nov) */
  const LAY = form === 'see' && (it.see || (opts && opts.see === 'cards')) ? 'cards' : null;   /* a Knowledge item plays its cards too (SEE.39, 23 Nov) */
  /* Step by step and See it done take the panels when the host asks (opts.layout 'panels') and the width fits. A Knowledge
     question takes them too (Hithesh, 11 Nov: "All the checkpoints that are tagged 'K' … still follow the older layout"): its
     lines (knowledge_show) are its steps, told in See it done; it has no Step by step (Writing a question). */
  const canPanels = !LAY && !!(opts && opts.layout === 'panels') && lines(it).length > 0 && !!window.StepPanels, fitsWide = canPanels && StepPanels.fits(hostEl.clientWidth || innerWidth, panelsP);
  /* On your own on a phone or a narrow pane runs the guided flow with the panels stacked, picture above the answer (B261, 11 Dec): the
     flat player gave a tap there no reply, no tries and no way on (G4 Q17 at 375 and 768 px). Step by step opened by itself stays flat,
     as it was (B105). */
  const STACK = canPanels && !fitsWide && !!(opts && opts.flow) && form === 'own';
  const wantPanels = fitsWide || STACK;
  /* the guided flow (Hithesh, 11 Nov, the Guided Retry design; KIT.52, KIT.53, KIT.54): one StepPanels mount carries
     the three forms in fixed zones, and a miss moves the child on in place: hint, then Step by step, then See it done.
     A host asks for it with opts.flow ({ tries, escalate, frame }); it needs the panels (a phone keeps the forms apart). */
  const flowP = (opts && opts.flow) || null, guided = !!flowP && wantPanels;
  /* the frame (Hithesh, 11 Nov: "fit all these 3 form and their layout inside a 16:9 canvas frame, and the sizes need to be
     responsive to that frame … every time I need to scroll down or make the browser zoom to be 50%"; KIT.45): the guided
     flow is laid out on one canvas of a fixed size (flow.canvas, [1280, 720]), the question at its top, the panels taking
     what is left, the strip and the buttons at its foot; the whole canvas is scaled to fit the host's width AND height, as a
     slide is, so nothing is ever below the fold. */
  const FR = guided && !STACK && Array.isArray(flowP.canvas) && flowP.canvas[0] > 0 && flowP.canvas[1] > 0 ? flowP.canvas : null;
  if (FR) panelsP = { ...panelsP, designWidth: FR[0], height: 'fill' };
  if (STACK) panelsP = { ...panelsP, designWidth: 420, minWidth: 0, stacked: true };
  const panels = wantPanels && (form !== 'own' || guided);
  const stage = $('div', { class: 'stage' }), right = $('div');
  /* the question heads every form, in the player's own type (Vinay, 9 Nov: "the question is not in the same font as the
     solutions … the question is getting lost"); See it done marks its words in it as the steps use them */
  const qEl = $('div', { class: 'q2' }); setStem(qEl, esc(String(it.stem || '')));
  /* the canvas (Vinay, 9 Nov: "it has to have a canvas which will shrink the overall text and the image in the same ratio as
     what will be displayed on the screen"): the player is laid out at one design width and the whole of it, words, picture,
     steps and buttons, is scaled to the space it has, as a slide is. Wide: the design system's own canvas width (Content
     Canvas --cc-design-width, 924; Vinay, 9 Nov: "go ahead with … 924"), picture beside the steps, type on its scale;
     narrow (a phone): 420 px, picture above the steps. The scale follows the space, up to 1.5 (then it centres). KIT.44. */
  /* in the frame the question sits in a zone of its own, a set height (16 Nov, fixed rows): its box is as tall as its words up
     to the zone, so a short question leaves the panels where a long one does */
  const canvas = $('div', { class: 'p2-canvas cc-board', 'data-context': 'practice' }, FR ? $('div', { class: 'p2-qzone' }, qEl) : qEl, $('div', { class: 'player' }, stage, right)), fitBox = $('div', { class: 'p2-fit' }, canvas);
  hostEl.append(fitBox);
  if (LAY) canvas.classList.add('sx-lay', 'sx-lay-' + LAY);
  /* a question longer than its zone (frame only) is set a size smaller, a pixel at a time down to 15 px, and past
     that it scrolls in its box; it is fitted again whenever its words change (See it done marks them; KaTeX sets them late) */
  const fitQuestion = () => { if (!FR || !qEl.isConnected) return; qEl.style.fontSize = '';
    const f0 = parseFloat(getComputedStyle(qEl).fontSize) || 18; let f = f0;
    while (qEl.scrollHeight > qEl.clientHeight + 1 && f - 1 >= Math.min(15, f0)) { f -= 1; qEl.style.fontSize = f + 'px'; } };   /* never under 15 px (G4 Q741, the bank's longest, fits at 16) */
  if (FR) { let qq = 0; const soon = () => { if (!qq) qq = requestAnimationFrame(() => { qq = 0; fitQuestion(); }); };
    if (window.MutationObserver) new MutationObserver(soon).observe(qEl, { childList: true, subtree: true, characterData: true });
    soon(); [0, 250, 1000].forEach(t => setTimeout(fitQuestion, t));   /* and again as late styles and fonts settle */ if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitQuestion); document.fonts.addEventListener && document.fonts.addEventListener('loadingdone', soon); } }   /* a font that comes late sets the words taller */
  /* the canvas's own scale (fit sets it): a visual model sizes its tap targets and its type in rendered px, so the player's
     --vm-k carries it (16 Nov: at a scale of 0.77 a 44 px target was 34 px on screen) */
  let canvasK = 1, onScale = () => {};
  /* full screen fits the height too (Vinay, 11 Nov: "we should not allow scrolling … the scroll can be eliminated"): the scale is
     also capped so the whole canvas fits between the host's top and the bottom of the screen, with room for the row of actions
     under it. While a question plays the cap only comes down, never back up (the telling grows step by step, and a scale that
     follows it up and down shakes, as on 11 Nov); a new width starts it afresh. */
  let kCap = Infinity, capW = 0, upT = 0, upOk = false;
  const fit = () => { if (!document.body.contains(hostEl)) return; const cs = getComputedStyle(hostEl), W = hostEl.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    if (!(W > 0)) return;
    if (LAY) {   /* See it done's cards (5f): one frame, as large as the host's box both ways, laid out on the design system's own
         board, 924 x 520 (Content Canvas 924 x 519.75), as the approved storyboard is; a phone 520 wide and as tall as its box */
      const SLF = window.__SEE_LAYOUTS && window.__SEE_LAYOUTS.frame, inBox = /auto|scroll|hidden/.test(cs.overflowY);
      const H = inBox ? hostEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) : innerHeight - Math.max(0, hostEl.getBoundingClientRect().top) - 14;
      /* a short, wide box (a 16:9 frame 600 x 338) keeps the whole frame, scaled to fit (B063, 11 Dec): the phone's tall layout stood
         700 high in it and had to be scrolled */
      const nar = W < (SLF ? SLF.narrow_below : 640) && !(H > 60 && W >= 1.5 * H), V2 = !nar && !!SLF && !(opts && String(opts.frame) === '924'),
        D = V2 ? SLF.width : nar ? 520 : 924;
      let kk = W / D; const Hd = V2 ? SLF.height : nar ? Math.round(Math.max(700, Math.min(1400, H > 60 ? H / kk : 800))) : 520;
      if (H > (nar ? 400 : 60)) kk = Math.min(kk, H / Hd);   /* the tall layout too, where the box is a little short for its 700 */
      canvas.classList.toggle('lay-narrow', nar); canvas.classList.toggle('sc-v2', V2); canvas.style.width = D + 'px'; canvas.style.height = Hd + 'px';
      canvas.style.transform = `scale(${kk})`; canvas.style.left = Math.max(0, (W - D * kk) / 2) + 'px'; fitBox.style.height = Math.floor(Hd * kk) + 'px'; return; }
    const narrow = !panels && W < 560, D = FR ? FR[0] : narrow ? 420 : panels ? StepPanels.merge(panelsP).designWidth : CANVAS_W;
    canvas.classList.toggle('narrow', narrow || STACK); canvas.classList.toggle('panels', panels); canvas.style.width = D + 'px';
    let k = Math.min(1.5, W / D);
    if (FR) {   /* the frame: as large as the host's box allows, both ways (a host that scrolls is a box; else the window below it) */
      canvas.classList.add('frame'); canvas.style.height = FR[1] + 'px';
      const box = /auto|scroll|hidden/.test(cs.overflowY), H = box ? hostEl.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) : innerHeight - Math.max(0, hostEl.getBoundingClientRect().top) - 14;
      if (H > 60) k = Math.min(k, H / FR[1]); k = Math.max(0.2, k);
      canvas.style.transform = `scale(${k})`; canvas.style.setProperty('--p2-k', k.toFixed(3)); canvas.style.left = Math.max(0, (W - D * k) / 2) + 'px'; fitBox.style.height = Math.floor(FR[1] * k) + 'px';
      if (Math.abs(k - canvasK) > 0.002) { canvasK = k; onScale(); } return; }
    const fs = !!(hostEl.closest('.rr2-fs') || (document.fullscreenElement && document.fullscreenElement.contains(hostEl)));
    if (fs) { if (W !== capW) { capW = W; kCap = Infinity; }
      const top = hostEl.getBoundingClientRect().top, avail = window.innerHeight - Math.max(0, top) - 14, h = canvas.offsetHeight;
      if (h > 0 && avail > 120) { const cand = avail / h;
        if (cand < kCap || upOk) { kCap = cand; upOk = false; }
        else if (cand > kCap * 1.06) { clearTimeout(upT); upT = setTimeout(() => { upOk = true; fit(); }, 700); } }   /* down at once; up only after 0.7 s still and by more than 6% */
      k = Math.max(0.55, Math.min(k, kCap)); }
    else { kCap = Infinity; capW = 0; }
    canvas.style.transform = `scale(${k})`; canvas.style.setProperty('--p2-k', k.toFixed(3));
    canvas.style.left = Math.max(0, (W - D * k) / 2) + 'px'; fitBox.style.height = Math.ceil(canvas.offsetHeight * k) + 'px';
    if (Math.abs(k - canvasK) > 0.002) { canvasK = k; onScale(); } };
  let ro = null; if (window.ResizeObserver) { ro = new ResizeObserver(() => fit()); ro.observe(hostEl); ro.observe(canvas); }
  addEventListener('resize', fit); fit(); requestAnimationFrame(fit);
  let stop = () => {}; const L = lines(it), n = L.length;
  /* a question on a visual model (figure kind 'vm'): the design team's scene is drawn once and its script steps are played
     as the question's steps ask (vmScene); nothing else draws over it */
  /* On your own shows the question's own `figure`: a vm there plays the scene, but a printed picture stays printed even when
     the steps are drawn on a model (`steps_figure` vm, G4 Q111). Step by step and See it done take the model when either has one. */
  /* the animation control (Vinay, 9 Nov: "when there is an animation happening, I need to have control of the animation
     through a slider, which can come on the picture pane … a slider as well as a play button"): every state the picture has
     been through so far is a frame; the slider shows any of them and Play runs them again from there, each move animated.
     A frame never reaches past what the child has answered. The live picture (with its tap targets) is kept, and shown
     again when the slider comes back to the end. */
  const live = $('div', { class: 'art-live' }), scrubV = $('div', { class: 'art-scrub' }); scrubV.hidden = true;
  const sl = $('input', { type: 'range', min: '0', max: '0', value: '0', step: '1', 'aria-label': 'Frame of the animation' }), playB = $('button', { class: 'go anim-play', type: 'button', 'aria-label': 'Play the animation' }, '▶'), fno = $('span', { class: 'anim-n' });
  const ctl = $('div', { class: 'anim-ctl' }, playB, sl, fno); ctl.hidden = true;
  /* 9 Nov (later): the Play button and slider are off the screen (Vinay: "it is not doing the job that it is supposed to …
     replay is happening at the See it done part towards the end, so the student can, anyway, replay it over there"; Design language (4c)
     DL.15 retired). The frames are still noted, so the control can come back without rework. */
  stage.append(live, scrubV);
  /* the drawing fills its box (Hithesh, 11 Nov: "making the figure small and also making the interaction space very small";
     KIT.56): a picture's frame is cropped to what is drawn, with a margin, and never past its own frame. It only ever
     widens again, as the picture changes (a piece pulled apart, a label added), so nothing a later move draws is cut off;
     a picture drawn afresh starts from its own frame again. */
  const FIT_PAD = 0.1;
  let frameFix = null;   /* See it done's cards hold the picture to one frame from the first card to the last (seeCards, SEE.7) */
  let pgFit = false;   /* G27: a Play that draws something else than the steps' picture (one sheet of a row) is framed to its own drawing, not held to the steps' frame */
  const fitNow = () => { if (CCQ) return; const svg = live.querySelector('svg'); if (!svg || !svg.isConnected) return;
    const vb0 = svg.__vb0 || (svg.__vb0 = String(svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number));
    if (vb0.length !== 4 || vb0.some(v => !isFinite(v))) return;
    const hold = frameFix || holdNow();
    if (hold) { svg.__fit = hold.slice(); if (svg.getAttribute('viewBox') !== hold.join(' ')) svg.setAttribute('viewBox', hold.join(' ')); }
    else {
    const stg = stagedNow(); if (stg && !svg.__stg) { svg.__stg = 1; svg.__fit = null; }   /* a frame held for another form is not carried onto the stage */
    let b; try { b = stg ? visBoxOf(svg) : svg.getBBox(); } catch (e) { return; } if (!b || !(b.width > 0 && b.height > 0)) return;   /* the stage: what is seen, not a hidden mark's room */
    const pad = (stg ? 0.03 : FIT_PAD) * Math.max(b.width, b.height), f = svg.__fit;   /* on the stage the tap circles are already in the box: a thin margin */
    let x = Math.max(vb0[0], b.x - pad), y = Math.max(vb0[1], b.y - pad), x2 = Math.min(vb0[0] + vb0[2], b.x + b.width + pad), y2 = Math.min(vb0[1] + vb0[3], b.y + b.height + pad);
    if (f) { x = Math.min(x, f[0]); y = Math.min(y, f[1]); x2 = Math.max(x2, f[0] + f[2]); y2 = Math.max(y2, f[1] + f[3]); }
    const nf = [x, y, x2 - x, y2 - y];
    if (!f || !nf.every((v, i) => Math.abs(v - f[i]) < 0.5)) { svg.__fit = nf; svg.setAttribute('viewBox', nf.map(v => +v.toFixed(1)).join(' ')); }
    }
    /* a visual model sizes its tap targets (44 CSS px) and its type (never under 12 px) by --vm-k, which it reads as the box's
       width over its board's on screen; the crop, a picture held by its height, and the canvas's own scale change the real
       scale, so the true one is set (the canvas's scale included: 16 Nov) */
    const rb = svg.getBoundingClientRect(), r = { width: svg.clientWidth || rb.width, height: svg.clientHeight || rb.height },   /* its box, not its glide */
      fit = svg.__fit, k = fit && Math.min(r.width / fit[2], r.height / fit[3]) * canvasK;
    let h = svg.parentElement; while (h && h !== live && !h.style.getPropertyValue('--vm-k')) h = h.parentElement;
    if (k > 0 && h && h !== live && Math.abs(parseFloat(h.style.getPropertyValue('--vm-k')) - k) > 0.002) h.style.setProperty('--vm-k', k.toFixed(3)); };
  let fitQ = 0; const fitSoon = () => { if (!fitQ) fitQ = setTimeout(() => { fitQ = 0; fitNow(); }, 30); };   /* a timer, not a frame: it also runs where nothing is painted (a hidden pane) */
  onScale = fitSoon;   /* the canvas's scale changed: --vm-k follows it */
  if (window.MutationObserver) new MutationObserver(fitSoon).observe(live, { subtree: true, childList: true, attributes: true, attributeFilter: ['d', 'transform', 'x', 'y', 'cx', 'cy', 'points', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'r', 'class', 'style'] });
  /* the picture each form draws. On your own draws the question's own picture (`figure`), never the steps' picture: the steps' picture
     may carry the candidates and the answer the steps work through (12 Nov, G4 Q170: On your own showed B to 6, its answer, and not
     Sana's two cuts the question is about; PIC.7). In the guided flow, where the picture keeps its place in every form (KIT.52),
     an item with no own picture draws the steps' picture in On your own as a still (QUESTION.27). */
  /* a shade strip is the whole it is cut from (Kishor, 12 Nov, on G4 Q89: the steps' uncut dhokla beside the strip read as a
     second whole; PIC.8): when every part of On your own is answered on the strip and the item has no own picture, the
     steps' picture is not drawn, and the strip itself takes the stage */
  const shadeOnly = !it.figure && ownSeq(it).every(x => x && x.type === 'shade');
  /* On your own on the stage (KIT.52: its one answer given on the picture) frames only what it shows (Admin, 3 Dec 2026, G4 Q11, ledger 41
     and 55: a frame kept for what only a later move draws left the pots at 40% of the stage). On the ladder it is not held to a plan: it
     is cropped to what is drawn and widens only as a move draws past it (fitNow). Item 5 prototype: Design approves the look. */
  const ownStaged = (() => { const s = ownSeq(it); return shadeOnly || (s.length === 1 && s.every(x => x && ['tap_model', 'tap_picture', 'slide_model'].includes(x.type))); })();
  const stagedNow = () => LADDER && ownStaged && (form === 'own' || ownPic) && !frameFix && !pgFit;
  /* no picture beside picture options (Vinay, 16 Nov, on G4 Q457, five ribbons A to E as the options and the same five on the
     right: "Fix the 2 and the 59 with that player rule"): when On your own is answered in picture options and the item has no
     own picture, the steps' picture is not drawn beside them, so the choices are seen once; the cards take the middle and the
     picture's column closes (.sx-nopic). The steps' picture first comes in Step by step and See it done. An item with its own
     figure keeps it, and one answered on the picture (taps, shade) is as before. */
  const ccPics = !!CCQ && ownSeq(it).some(x => x && (x.options || []).some(o => Array.isArray(o) && o[4] && o[4].cc_pick));   /* KIT.130: a CC question's choices as picture options (WXCCPic.answerPlace) */
  const picOpts = (!CCQ || ccPics) && !it.figure && !ownSeq(it).some(x => x && ['tap_model', 'tap_picture', 'slide_model', 'shade'].includes(x.type))
    && ownSeq(it).some(x => x && ((['choose', 'buttons', 'choose_many'].includes(x.type) && (x.options || it.options || []).some(o => Array.isArray(o) && o[4] && typeof o[4] === 'object' && (isVmPic(o[4]) || !!o[4].svg_markup)))
      || (x.type === 'match' && x.pictures !== false)));   /* and beside a Match pairs of pictures (17 Nov): its tiles are the pictures */
  /* PIC.7 (Hithesh, 18 Nov: "Image is an option … the images that are put is just a placeholder"): On your own draws the steps' picture only
     when its answer is made on that picture (a tap, a slide); a question answered in words or numbers with no picture of its own shows none,
     and the picture's column closes (.sx-nopic). The picture first comes in Step by step. */
  const ownActsOnPic = ownSeq(it).some(x => x && ['tap_model', 'tap_picture', 'slide_model'].includes(x.type));
  const ownVf = it.figure && it.figure.kind === 'vm' ? it.figure : null, vfFor = f => f === 'own' ? (guided ? (ownVf || (it.figure || shadeOnly || picOpts || !ownActsOnPic ? null : vmFig(it))) : ownVf) : vmFig(it);
  /* letters name one set of things on a screen (Vinay, 16 Nov, on G4 Q465: "you have repeated all A, B, C, D … and then you
     have given an option also as A, B, C, D"): beside a picture whose shapes are lettered (a row's wholes or shapes A, B, C …,
     or letters printed on a drawn picture), the word options carry no letter badge (nor a number: these pictures often number
     their parts, 1, 2, 3 …), and options that are the shapes' letters themselves (Q465 step 3, "So which bookmark is made the
     right way?") keep the letters' order, A, B, C, D, unshuffled. Picture options keep their letters, the shapes' own. */
  const lettersOf = f => { if (!f) return null; let set = new Set();
    if (f.kind === 'vm') Object.values(f.values || {}).forEach(l => { if (!Array.isArray(l)) return; const s = new Set(l.filter(x => x && /^[A-Z]$/.test(String(x.label ?? ''))).map(x => String(x.label))); if (s.size > set.size) set = s; });
    else set = new Set([...String(f.svg_markup || '').matchAll(/>\s*([A-Z])\s*<\/text>/g)].map(m => m[1]));
    return set.size >= 2 ? set : null; };
  const lettersBeside = () => lettersOf(form === 'own' ? (vf || it.figure) : (vf || it.steps_figure || it.figure));
  let vf = vfFor(form);
  let vmP = vf ? vmScene(live, vf) : null;   /* let: the guided flow draws the scene afresh when the form changes */
  /* STEP.1 (B226): Step by step opens on the question, as On your own shows it, and Next starts the first step. On your own's choices are
     shown, not answered. Choices drawn in the picture are the picture itself (KIT.130), and a box to type in is no choice (SEE.4); a part
     answered on the picture has its words only */
  const CHOICES = ['choose', 'choose_many', 'multi', 'truefalse', 'buttons', 'match', 'order', 'sort', 'tiles'];
  function openingPane() { const pane = $('div', { class: 'sx-pane active sx-opening' }), list = $('div', { class: 'parts' });
    ownRows(list, false).forEach(p => { const drawn = (p.inp.options || []).some(o => Array.isArray(o) && o[4] && o[4].cc_pick);
      if (!p.pic && !drawn && CHOICES.includes(p.inp.type) && !(CCQ && WXCCPic.wholesPick(CCQ.call, p.inp.options))) try { const inp = CCQ ? ccShape(p.inp, WXCCPic.answerOf(p.inp)) : p.inp;
        p.slot.append(widget(uiOf(inp, it, true), () => {}, () => {}, ownCtx())); } catch (e) { /* its words only */ }
      if (!p.row.querySelector('.part-head') && !p.slot.childNodes.length) p.row.remove(); });
    /* KIT.55 v8 (Admin, 14 Dec 2026, G4 Q920): nothing is answered yet, so only the first part is on screen; the next comes once it is answered */
    [...list.children].filter(r => r.classList && r.classList.contains('part')).slice(1).forEach(r => { r.hidden = true; r.dataset.later = '1'; });
    list.inert = true; if (list.children.length) pane.append(list); tex(pane); return pane; }
  /* the reading screen's words (Admin, 13 Dec 2026, option A): its button said "Next", as the buttons between steps do, so the child took it
     for a step. A line asks the child to read first, and the button, the kit's primary button made wider, says the steps start after it.
     It does what Next did; no 'Step k of n' shows until step 1 */
  const READ_FIRST = { lead: 'Read the question first.', go: 'I\u2019ve read it. Start the steps' };
  const readFirstGo = onclick => [$('div', { class: 'sx-read-first' }, READ_FIRST.lead), $('button', { class: 'go sx-start wide', type: 'button', 'data-sx-start': '1', onclick }, READ_FIRST.go)];
  /* the CC board of the form shown (ccTo draws it afresh in this picture box as the form changes) */
  let ccB = null;
  /* KIT.57 on a CC board (7 Dec 2026): each form's frame, planned unseen (ccPlan, through planAll); See it done holds Step by step's, the
     picture they share */
  const CCF = {}, ccFr = f => CCF[f === 'see' ? 'steps' : f] || null;
  let ccForm = null;
  const ccTo = f => { if (!CCQ) return null; if (ccB) { try { ccB.destroy(); } catch (e) { /* gone */ } } ccB = null; live.hidden = false; scrubV.hidden = true;
    ccForm = f; if (!ccOwnPic(f)) { live.innerHTML = ''; return null; }   /* On your own with no picture of its own: no board (A2) */
    const b = WXCCPic.board(live, CCP, f, { item: it, call: CCQ.call, frame: ccFr(f) });
    if (!b || b.ok === false) { live.innerHTML = ''; notServed(it, f, 'text', 'the CC board could not be drawn: ' + ((b && b.error) || 'no board')); return null; }
    ccB = b; ccGate(b, f === 'see' ? 'steps' : f); return b; };
  /* a step's first miss shows the move (STEP.24; B156, B019): the try plays on a second board standing over the child's own, which is
     left as it is (its step waits on it), and goes again once it has been seen (KIT.64: it resets). A press on the picture, a right
     answer or a change of step takes it away at once */
  let tried = null;
  const ccUntry = () => { if (!tried) return; const t = tried; tried = null; try { t.b.destroy(); } catch (e) { /* gone */ } t.host.remove(); if (t.was) t.was.style.visibility = ''; ['pointerdown', 'keydown'].forEach(n => hostEl.removeEventListener(n, ccUntry, true)); };
  const ccTry = (k, w) => { ccUntry(); const was = live.firstElementChild, built = CCQ && ccB && WXCCPic.tryOf(CCP, k, w && w.ccS && w.ccS.tapped); if (!built || !was) return;
    const host = $('div', { class: 'cc-try', style: 'position:absolute;inset:0;display:flex;flex-direction:column;pointer-events:none;opacity:0' });
    live.style.position = 'relative'; live.append(host);
    const b = WXCCPic.board(host, built, 'steps', { item: it, call: CCQ.call, frame: ccFr('steps') });
    if (!b || b.ok === false) { host.remove(); return; }
    const mine = tried = { host, b, was: null }; let j = 0;
    const upTo = () => tried !== mine || j >= k ? Promise.resolve() : b.land(j++).then(upTo);
    upTo().then(() => { if (tried !== mine) return; mine.was = was; was.style.visibility = 'hidden'; host.style.opacity = '';
      ['pointerdown', 'keydown'].forEach(n => hostEl.addEventListener(n, ccUntry, true));
      return b.card(k).then(() => new Promise(r => setTimeout(r, 1200))).then(() => { if (tried === mine) ccUntry(); }); }); };
  { const w0 = stop; stop = () => { ccUntry(); w0(); }; }
  /* a CC board is seen only once its frame is ready, and never reframed once seen (10 Dec 2026, G4 Q772 on a slow device: the board
     showed whole, then the planned frame arrived and rescaled and shifted it). Until then it is laid out unseen. A plan that never ends
     (a frame is Content Canvas playing every step off screen) still shows the board, whole, after CC_PLAN_MS, and it stays whole; the
     frame, when it comes, is the next board's */
  let ccGate = () => {};
  if (CCQ && !LAY) ccTo(form);
  const judged = f => (...a) => { JUDGED++; return f && f(...a); };   /* a judgement with no sound of its own here: the board sounds it, or the question does (B240) */
  /* one answer on a CC question (On your own's part i, or Step by step's step i): the board's step i plays as the answer opens. An answer
     made on the picture is the board's (its cue and a count's Check; ok once the board has played the step through); a step the board
     tells (no input) is done once it has played; any other answer is the player's own answer type, judged by the record's keys, and a
     right one is handed to the board (o.thenBoard: ok only once the board has played what follows, so On your own's parts go one after
     another). A tap on one of the board's option pictures presses that option here (wx/cc-picture.js pictures) */
  const ccOptEl = (w, text) => { const t = norm(String(text == null ? '' : text)), els = [...w.querySelectorAll('.at-opt, .at-tile, button.opt')];
    const words = e => norm(String((e.querySelector('.at-lbl, .at-opt-text, .at-label, .at-txt') || e).textContent || ''));   /* the option's words (.at-lbl), never its letter */
    const loose = x => String(x).replace(/[\s\/\u2044]+/g, '');   /* a fraction in the words is drawn stacked: its text "34" for 3/4 (G4 Q859, "B (3/4)") */
    return els.find(e => words(e) === t) || els.find(e => norm(e.dataset.src || '') === t) || els.find(e => words(e).replace(/^[a-h]\s+/i, '') === t)
      || els.find(e => loose(words(e)) === loose(t)) || null; };
  /* a CC record's input in the shape the player's answer types read, its words and keys unchanged (the options as the widget reads them,
     WXCCPic.answerOf: [words, right, -, reply]): True or false is a pick of its two options; pick every one is the player's multi (its
     items the options' words, want the right ones, each wrong one's reply its slip) */
  /* "Write an equivalent fraction of 2/3" takes every equal fraction, not only those the record happens to list (G4 Q847, Q872: 22/33 was
     marked wrong): the list holds three or more of one value, the words ask for an equivalent fraction and bound it in no way. The
     written lowest-terms name stays out unless listed: it may be the fraction the question gives */
  const everyEqual = inp => {
    const acc = [].concat(inp.accept == null ? [] : inp.accept).map(String), fr = acc.map(x => x.match(/^\s*(\d+)\s*\/\s*(\d+)\s*$/));
    const words = [it.stem, inp.ask].join(' ');
    if (acc.length < 3 || fr.some(x => !x || !+x[2]) || !/equivalent/i.test(words) || /denominator|numerator|(top|bottom) number|less than|more than|greater|smaller|larger|between|lowest|simplest|\bnext\b/i.test(words)) return inp;   // "the next three" asks for those, not any (G4 Q780)
    const n = +fr[0][1], d = +fr[0][2]; if (!n || fr.some(x => +x[1] * d !== +x[2] * n)) return inp;
    let g = n, h = d; while (h) [g, h] = [h, g % h];
    const all = acc.slice(); for (let k = 2; d / g * k <= 999 && n / g * k <= 999; k++) { const f = n / g * k + '/' + d / g * k; if (!acc.includes(f)) all.push(f); }
    /* the fraction the words ask about, by its value, as they write it (B165) */
    for (const m of words.matchAll(/(\d+)\s*\/\s*(\d+)|\\d?frac\{(\d+)\}\{(\d+)\}/g)) { const x = +(m[1] || m[3]), y = +(m[2] || m[4]); if (y && x * d === y * n) { all.asked = x + '/' + y; break; } }
    return Object.assign({}, inp, { accept: all }); };
  const ccShape = (inp, a) => {
    if (inp && !a.options) inp = everyEqual(inp);
    /* a typed answer whose record names an equal form as a slip (G4 Q530: 2/3, "the name before the fold", where 4/6 is asked) asks for
       its form: it is `exact` (KIT.80), so the slip is answered as the record says, never "Right: 2/3 is the same as 4/6" */
    if (inp && !a.options && inp.slips && typeof inp.slips === 'object' && !inp.exact) { const acc = [].concat(inp.accept == null ? [] : inp.accept).map(String);
      if (Object.keys(inp.slips).some(k => acc.indexOf(k) < 0 && matches(k, acc))) return Object.assign({}, inp, { exact: true }); }
    if (!inp || !a.options) return inp;
    /* an option's picture stays with it (KIT.130: a CC question's choices as picture options, WXCCPic.answerPlace) */
    const picOf = t => { const o = (inp.options || []).find(y => Array.isArray(y) && String(y[0]) === String(t)); return o && o[4] && typeof o[4] === 'object' ? o[4] : null; };
    const opts = a.options.map(x => { const r = [x.text, x.right ? 1 : 0, null, x.reply || null], pc = picOf(x.text); if (pc) r.push(pc); return r; }), out = Object.assign({}, inp, { options: opts });
    if (inp.type === 'truefalse') out.type = 'choose';
    if (inp.type === 'choose_many' || inp.type === 'multi') Object.assign(out, { type: 'choose_many', items: opts.map(x => x[0]), want: opts.filter(x => x[1]).map(x => x[0]),
      slips: Object.assign({}, ...opts.filter(x => !x[1] && x[3]).map(x => ({ [x[0]]: x[3] }))), missText: inp.miss || null });
    return out;
  };
  /* the Explore step's picture and buttons for step s, on a CC question (wx/explore.js); null on any other step */
  const xplore = (s, ready) => { if (!CCQ || !s.explore || !window.WXExplore) return null;
    return WXExplore.open(s.explore, { call: CCQ.call, item: it, stage, live, ready, follow: followTheme,
      cards: [].concat(it.respond || [])[0] && [].concat(it.respond)[0].options }); };
  const ccIn = (i, inp, o) => {
    /* On your own with no picture (A2): the player's own answer type, judged by the record's keys and sounded here; no board takes the
       answer and nothing plays after it */
    if (o && o.own && !ownBoard) { const a = WXCCPic.answerOf(inp);
      return widget(uiOf(ccShape(inp, a), it, true), (o.part ? judged : sounded)(got => o.ok(got, null), ownEnd(i)), (o.part ? judged : sounded)(m => o.bad(m), 'wrong'), o.ctx); }
    const S = ccB && ccB.step(i); if (!S) return $('div', { class: 'fb info' }, '');
    const a = WXCCPic.answerOf(inp); S.a = a;
    if (!inp || !S.learner) { const w = $('div', { class: 'cc-told' }); w.ccS = S; S.told = true; S.end.then(err => o.ok(null, err)); return w; }   /* a step the board tells: it plays, then it is done */
    if (a.answer === 'answer:on-model') { const w = S.tap(a, { ok: (err, shown) => o.ok(null, err, shown), took: o.took ? () => o.took() : null, bad: m => o.bad(m), clear: () => { if (o.clear) o.clear(); }, note: m => { if (o.note) o.note(m); }, info: m => { if (o.info) o.info(m); else if (o.note) o.note(m); }, later: o.later });   /* a good tap takes the last tap's reply off (a count's repeat: "You counted that piece already."), as the thin player did */ w.ccS = S; S.a = a; return w; }
    let last = null;
    const ok = judged(got => { last = 'right'; if (o.thenBoard) S.hand(a, o.part).then(err => o.ok(got, err)); else { if (o.own) S.hand(a, o.part); o.ok(got, null); } }), bad = (o.part ? judged : sounded)(m => { last = 'wrong'; o.bad(m); }, 'wrong');
    const w = widget(uiOf(ccShape(inp, a), it, !!o.own), ok, bad, o.ctx); w.ccS = S; S.a = a;
    /* a picture option shows its letter only (KIT.130, WXCCPic.answerPlace): the k-th tile is the k-th option */
    const tileEl = k => { const ts = w.querySelectorAll('.at-tile'); return ts.length === a.options.length ? ts[k] || null : null; };
    S.listen(a, w, { opt: k => ccOptEl(w, (a.options[k] || {}).text) || tileEl(k), tap: el => { last = null; tapOn(el); }, verdict: () => last,
      picked: el => el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true' || el.getAttribute('aria-selected') === 'true' || /\b(on|sel|selected|picked|is-on)\b/.test(el.className),
      onCheck: fn => { const h = e => { if (e.target.closest && e.target.closest('.at-btn, button.go')) { last = null; fn(); } }; w.addEventListener('click', h, true); return () => w.removeEventListener('click', h, true); } });
    return w; };
  /* the beat budget (KIT.120, 22 Nov): every play of the picture (a step, a card, the feedback) is a play of its own (VMoves.play): the first beat of a kind
     plays in full, later ones shortened. Every play of this question is timed once, in the background, in a hidden frame (VModels.budgetFor); a play over
     its range of beats plays at the level found for it (a target's copies together, the bounce dropped, the way back faded), never merged or sped up.
     A play waits for the timing at most 1.5 s; without it, it plays at level 0. */
  let vmPlan = null;
  const vmPlanP = (vfFor('own') || vfFor('steps') || vf) && window.VModels && VModels.budgetFor ? vmCat().then(c => VModels.budgetFor(it, { cat: c })).then(p => (vmPlan = p), () => null) : null;
  const vmBudget = (key, run) => { if (!key || !window.VMoves || !VMoves.play) return run();
    return Promise.race([vmPlanP || Promise.resolve(), new Promise(r => setTimeout(r, 1500))]).then(() => { const b = vmPlan && vmPlan[key];
      VMoves.play({ level: b ? b.level : 0, countAsked: !!(window.VModels && VModels.countAsked && VModels.countAsked(it, key)) }); const off = () => VMoves.play(null); let p; try { p = Promise.resolve(run()); } catch (e) { off(); throw e; }
      return p.then(r => (off(), r), e => { off(); throw e; }); }); };
  const frameOf = fr => { const svg = fr && live.querySelector('svg'); if (svg) svg.setAttribute('viewBox', fr.join(' ')); };
  /* The picture keeps one frame in every form (KIT.57; Vinay, 18 Nov: "the final images or pictures that are there keep changing
     size, and that feels like it is a glitch"; then "on your own also needs to hold the same frame.. its better that way").
     Before anything shows, the player plays each picture unseen, On your own's through its opening and every part's right answer,
     the steps' through their opening and every step answered, and keeps the frame that holds all of them. Where On your own and the
     steps draw the same picture (one model and variant, or both drawn), the two plans are one frame, so going from one form to the
     other does not rescale the drawing. See it done's cards keep their own frame (frameFix, SEE.7). KIT.56's crop alone widened the
     frame whenever a later move drew past it, so the picture shrank mid-step, and a mark past the picture's own frame was cut off.
     Planned once per picture (HOLDS) and held on every redraw before it is painted (the MutationObserver below). */
  const HOLDS = new Map();
  /* a part's own values for the question's model (`figure_values` on its input): the model drawn with them for that part
     (Admin, 25 Nov 2026, G4 Q106: each case deals the cookies its own way); the same object when the part has none */
  const withPartValues = (v, inp) => { const pv = inp && inp.figure_values; if (!v || v.kind !== 'vm' || !v.values || !pv || typeof pv !== 'object') return v;
    return Object.assign({}, v, { values: Object.assign({}, v.values, pv), __holdOf: v }); };
  const holdKey = (v, own) => (own ? (LADDER && ownStaged ? 'stage|' : 'own|') : 'steps|') + (v ? 'vm|' + JSON.stringify([v.model, v.variant || null, v.values || {}]) : 'drawn') + '|' + (live.clientWidth > 0 && live.clientHeight > 40 ? (live.clientWidth / live.clientHeight).toFixed(1) : 0);   /* and the area's shape: a frame planned for another shape (a row laid out to it, MO-05 v24) is not held */
  const frOf = (v, own) => { const h = HOLDS.get(holdKey(v, own)); return (h && h.fr) || null; };
  /* each form holds its own frame (Hithesh, 24 Nov 2026, G4 Q15: "there's a lot of space on the top, bottom, left, and right ... use that
     space so that the visual does not become this small"): the frame still holds everything that form shows, so the picture never changes
     size within a form (KIT.57), but On your own is no longer drawn small to leave room for what only Step by step shows. The two forms sit
     in panels of different sizes anyway, and the change of form glides the picture between them (KIT.52). */
  const holdNow = () => { if (frameFix || pgFit) return null; const own = form === 'own' || ownPic, hv = vf && vf.__holdOf || vf, fr = frOf(hv, own);
    /* a frame planned while the picture area had another shape (the room lays out after the plan starts: planned at 5.6 wide, shown at 1.8,
       Admin, 3 Dec 2026, G4 Q64: On your own showed the whole drawing's box, room for the gather and all) is planned again for the area as it
       is now, and held once it is ready */
    if (LADDER && !fr && hv) { try { if (!HOLDS.has(holdKey(hv, own))) planHold(hv, own).then(() => fitSoon(), () => {}); } catch (e) { /* asked before the plans exist: the first plan runs anyway */ } }
    return fr; };   /* a case's own picture keeps the question's frame */
  const unite = (u, b) => !b ? u : !u ? b : { x: Math.min(u.x, b.x), y: Math.min(u.y, b.y), width: Math.max(u.x + u.width, b.x + b.width) - Math.min(u.x, b.x), height: Math.max(u.y + u.height, b.y + b.height) - Math.min(u.y, b.y) };
  /* G36 (the SMEs' 790.2 and 790.4 review, 30 Nov 2026: forms opened blank for 3 to 4 s): a question's planned frame is kept, per question and form,
     in memory for the session and in the browser (localStorage, when it can be used), so the plan runs once and every later open shows at once.
     The kept frame is for the same drawing code (the models' script version), the same picture and about the same area width. */
  const FRAMES = window.__pl2Frames || (window.__pl2Frames = new Map());
  const frameKey = key => { const src = ([...document.scripts].find(x => /models\.js(\?|$)/.test(x.src)) || {}).src || '', ver = (/[?&]v=([^&]+)/.exec(src) || [])[1] || '';
    const str = key + '|' + (it.item_id || it.id || '') + '|' + Math.round((live.clientWidth || 440) / 40) + '|' + ver; let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return 'pl2-frame:' + (h >>> 0).toString(36); };
  const planHold = (v, own) => { const key = holdKey(v, own); if (HOLDS.has(key)) return HOLDS.get(key).p;
    const rec = { fr: null }; HOLDS.set(key, rec);
    const fk = frameKey(key); let kept = FRAMES.get(fk); if (!kept) { try { const t = window.localStorage && localStorage.getItem(fk); if (t) kept = JSON.parse(t); } catch (e) { kept = null; } }
    if (Array.isArray(kept) && kept.length === 4 && kept.every(x => typeof x === 'number' && isFinite(x))) { FRAMES.set(fk, kept); rec.fr = kept; rec.p = Promise.resolve(kept); return rec.p; }   /* planned before: shown at once */
    const host = $('div', { class: 'pl2-measure', 'aria-hidden': 'true' });
    host.style.cssText = `position:fixed;left:-20000px;top:0;width:${Math.max(240, live.clientWidth || 440)}px;${live.clientHeight > 40 ? 'height:' + live.clientHeight + 'px;' : ''}opacity:0;pointer-events:none`;   /* the picture area's height too: a drawing that lays out to its box's shape (MO-05 v24) is planned as it will be drawn */
    const within = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]), pause = ms => new Promise(r => setTimeout(r, ms));
    const box = (svg, words) => { if (!svg) return null; svg.__vb0 = String(svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); return visBoxOf(svg, words); };
    const drawnBox = markup => { host.innerHTML = markup; const svg = host.querySelector('svg'); if (!svg) return null;
      const vb = String(svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); if (vb.length === 4) { svg.setAttribute('width', vb[2]); svg.setAttribute('height', vb[3]); }
      return box(svg, false); };
    hushOn();
    rec.p = (async () => { let u = null; document.body.append(host);
      try {
        if (v) { const sc = await vmScene(host, v);
          if (sc) { await within(sc.api.reset(), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true));
            if (own) {   /* On your own: each part's right answer played on the picture, in order, as the child gives it */
              const olists = [];   /* played silently, as a still is reached (replaySteps ending on an empty list), so nothing waits on motion */
              let onBase = true;
              for (const r of ownSeq(it)) { const ids = r && ownPlays(r.plays, r.accept, v); if (!ids || !ids.length) continue;
                const pv = withPartValues(v, r);
                if (pv !== v) {   /* a case with its own values: planned on its own picture, alone (G4 Q106) */
                  const s2 = await vmScene(host, pv); onBase = false;
                  if (s2) { await within(s2.api.reset(), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true));
                    await within(s2.api.replaySteps ? s2.api.replaySteps([ids, []]) : s2.play(ids), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true)); }   /* silently, as the parts on the question's own picture are (26 Nov, G4 Q106: played with motion, each case ran to the 3 s cap and the picture stayed hidden ~12 s) */
                  continue; }
                if (!onBase) { const s3 = await vmScene(host, v); if (s3) Object.assign(sc, s3); onBase = true; }
                [].concat(r.accept ?? []).forEach(k => sc.api.picks && sc.api.picks().add(String(k)));
                olists.push(ids);
                await within(sc.api.replaySteps ? sc.api.replaySteps([...olists, []]) : sc.play(ids), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true)); } }
            else if (sc.api.replaySteps) { const sid = new Set(sc.api.order()), keep = id => /^[a-z]+:./.test(id) || sid.has(id) || !!(sc.api.knows && sc.api.knows(id)), lists = [];
              for (let k = 0; k < L.length; k++) { lists.push([...[].concat(L[k].opens || []), ...[].concat(L[k].plays || [])].filter(keep));
                await within(sc.api.replaySteps([...lists, []]), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true));
                /* and as vmTo may reach it: the script played to the last move so far, which may show what the script writes with it (G4 797.5-R10) */
                const sAll = sc.api.order(), at = Math.max(-1, ...[].concat(...lists).map(id => sAll.indexOf(id)));
                if (at >= 0) { await within(sc.api.goTo(at + 1, false), 3000); await pause(30); u = unite(u, box(host.querySelector('svg'), true)); } } } } }
        else if (own) { if (it.figure) u = drawnBox(picture(it, 0, false)); }
        else if (it.steps_figure || it.figure) for (let s = 0; s <= L.length; s++) u = unite(u, drawnBox(picture(it, s, true, null, false)));
      } catch (e) { u = null; }
      host.remove();
      if (u && u.width > 0 && u.height > 0) { const p = (own && LADDER && ownStaged ? 0.03 : FIT_PAD) * Math.max(u.width, u.height);   /* the stage: everything On your own shows, with a thin margin (its tap circles are in the box) */ rec.fr = [u.x - p, u.y - p, u.width + 2 * p, u.height + 2 * p].map(x => +x.toFixed(1)); }
      if (rec.fr) { FRAMES.set(fk, rec.fr); try { if (window.localStorage) localStorage.setItem(fk, JSON.stringify(rec.fr)); } catch (e) { /* kept for the session only */ } }
      fitSoon(); return rec.fr; })();
    rec.p.then(hushOff, hushOff);
    return rec.p; };
  /* both pictures' plans, the one the form shows first */
  /* a CC board's frames (KIT.57, 7 Dec 2026): the board played unseen through On your own's states, and through Step by step's and See it
     done's together (one frame for the picture they share), each with a tenth round it (WXCCPic.frame); kept as an older picture's
     frame is (G36), for the same Content Canvas picture code */
  let ccPlanP = null;
  const ccPlan = () => ccPlanP || (ccPlanP = (async () => {
    const ver = (/[?&]v=([^&]+)/.exec(([...document.scripts].find(x => /cc-picture\.js(\?|$)/.test(x.src)) || {}).src || '') || [])[1] || '';
    const who = (it.item_id || it.id || it.source_question_id || '') + '|' + JSON.stringify(CCQ.call || {});   /* the question and its call: a CC item may carry no item_id (wx-review's items) */
    const kept = k => { const fk = frameKey('cc:' + k + '|' + ver + '|' + who); let v = FRAMES.get(fk); if (!v) { try { const t = window.localStorage && localStorage.getItem(fk); if (t) v = JSON.parse(t); } catch (e) { v = null; } }
      return { fk, v: Array.isArray(v) && v.length === 4 && v.every(x => typeof x === 'number' && isFinite(x)) ? v : null }; };
    const keep = (fk, v) => { if (!v) return; FRAMES.set(fk, v); try { if (window.localStorage) localStorage.setItem(fk, JSON.stringify(v)); } catch (e) { /* kept for the session only */ } };
    const size = { item: it, call: CCQ.call };   /* planned at the board's own size (WXCCPic.frame) */
    for (const [k, forms] of [['own', ['own']], ['steps', ['steps', 'see']]]) {
      const kk = kept(k); let fr = kk.v;
      if (!fr) { const fs = forms.filter(f => CCP.boards && CCP.boards[f] && ccOwnPic(f)); if (fs.length) { try { fr = await WXCCPic.frame(CCP, fs, size); } catch (e) { fr = null; } keep(kk.fk, fr); } }
      if (fr) CCF[k] = fr;
      ccDone[k](); }
    return [CCF.own || null, CCF.steps || null]; })().finally(() => Object.values(ccDone).forEach(f => f())));
  const ccDone = {}, ccWait = {}, ccPlanned = {};
  ['own', 'steps'].forEach(k => { ccWait[k] = new Promise(r => { ccDone[k] = () => { ccPlanned[k] = true; r(); }; }); });
  ccGate = (b, k) => {
    const show = () => { if (ccB !== b || b.seen) return; b.seen = true; b.stage.style.opacity = ''; b.frame(CCF[k] || null); b.show(); };
    ccPlan().catch(() => null);   /* a kept frame is in CCF at once */
    if (CCF[k] || ccPlanned[k]) return show();
    b.stage.style.opacity = '0'; if (b.unseen) b.unseen();
    Promise.race([ccWait[k], new Promise(r => setTimeout(r, CC_PLAN_MS))]).then(show); };
  if (ccB) ccGate(ccB, ccForm === 'see' ? 'steps' : ccForm);
  const planAll = () => CCQ ? ccPlan() : Promise.all([planHold(vfFor('own'), true), L.length ? planHold(vfFor('steps'), false) : null]);
  /* the words on the picture fit their room (KIT.37, VModels.legible: fitWords, then readable on what is under them) whatever drew it: a
     model's own scene judges itself, but a picture redrawn or replayed into this holder (a step's still, a told step) is judged here, once
     it has settled (25 Nov 2026, M02's G4 Q5 Step by step: "I am 1/4 of my whole" ran over itself) */
  if (!CCQ && window.MutationObserver && window.VModels && VModels.legible) { let lgT = null, own = false;
    const lgMo = new MutationObserver(() => { if (own || lgT) return; lgT = setTimeout(() => { lgT = null; const svg = live.querySelector('svg.vm-svg') || live.querySelector('svg');
      if (!svg) return; own = true; try { VModels.legible(svg); } catch (e) { /* the picture is judged again on its next change */ } lgMo.takeRecords(); own = false; }, 120); });
    lgMo.observe(live, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'transform', 'aria-hidden', 'viewBox'] }); }
  if (!CCQ && window.MutationObserver) new MutationObserver(() => { const fr = holdNow(), svg = fr && live.querySelector('svg'); if (svg && svg.getAttribute('viewBox') !== fr.join(' ')) { svg.setAttribute('viewBox', fr.join(' ')); svg.__fit = fr.slice(); } })
    .observe(live, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox'] });
  /* the picture shows once its frame is planned, in whichever form opens first */
  /* and never later than PLAN_MS: a plan that runs long still shows the picture (26 Nov, G4 Q106: "nothing seems to work", both forms empty) */
  if (CCQ) planAll().catch(() => null);   /* a CC board holds itself unseen until its own frame is ready (ccGate) */
  else { live.style.opacity = '0'; Promise.race([planAll().catch(() => null), new Promise(r => setTimeout(r, PLAN_MS))]).then(() => { live.style.opacity = ''; fitSoon(); }); }
  const hist = [];   /* own picture: the picture() arguments of each state; a visual model: the script index of each state */
  let atEnd = true, playing = null;
  const keyOf = h => vf ? String(h) : JSON.stringify([h[1], h[5] ?? null, !!h[3], !!h[4]]);
  const rank = h => vf ? h : (h[1] * 1000 + Math.min(999, h[5] ?? 999) + (h[4] ? 0.5 : 0));
  const showFrame = i => { const h = hist[i]; if (h == null) return;
    const last = i === hist.length - 1; fno.textContent = `${i + 1} / ${hist.length}`; sl.value = String(i);
    if (vf) { atEnd = last; vmP.then(sc => sc && sc.api.goTo(h, true)); return; }
    atEnd = last; live.hidden = !last; scrubV.hidden = last;
    if (!last) { scrubV.innerHTML = picture(...h); const fr = form !== 'own' && stepsFrame(it), svg = fr && scrubV.querySelector('svg'); if (svg) svg.setAttribute('viewBox', fr.join(' ')); } };
  const note = h => { const k = keyOf(h); let i = hist.findIndex(x => keyOf(x) === k);
    if (i < 0) { i = hist.findIndex(x => rank(x) > rank(h)); if (i < 0) { hist.push(h); i = hist.length - 1; } else hist.splice(i, 0, h); }
    sl.max = String(hist.length - 1); ctl.hidden = hist.length < 2; if (!playing) { sl.value = String(i); fno.textContent = `${i + 1} / ${hist.length}`; atEnd = i === hist.length - 1; live.hidden = false; scrubV.hidden = true; } };
  sl.addEventListener('input', () => { stopPlay(); showFrame(+sl.value); });
  const stopPlay = () => { if (playing) { clearTimeout(playing.t); playing = null; playB.textContent = '▶'; } };
  playB.onclick = () => { if (playing) return stopPlay(); let i = atEnd ? 0 : +sl.value; playing = { t: null }; playB.textContent = '❚❚';
    const tick = () => { if (!playing || !document.body.contains(stage)) return; showFrame(i);
      if (i >= hist.length - 1) { playing = null; playB.textContent = '▶'; return; } i++; playing.t = setTimeout(tick, vf ? 1700 : 900); };
    tick(); };
  const pic = (...a) => { if (vf || CCQ) return; live.innerHTML = picture(...a); frameOf(form !== 'own' && stepsFrame(it)); live.hidden = false; scrubV.hidden = true; note(a); };
  const vmNote = id => vmP && vmP.then(sc => { if (!sc) return; const k = sc.api.order().indexOf(String(id).split(':')[0]); if (k >= 0) note(k); });   /* fold:A is the script step fold, on shape A */
  if (vmP) vmP.then(sc => { if (sc) note(0); });   /* the model as it opens is the first frame */
  const vmPlay = ids => { if (vmP && ids && [].concat(ids).length) { vmP.then(sc => sc && sc.play(ids)); [].concat(ids).forEach(vmNote); } };
  /* the pieces a list of moves colours: each take:<group> of the figure, by its group's keys (#13: a tap step takes no piece an
     earlier step or part coloured; G4 Q713, Q96, Q98 took a later topping over an earlier one, right by count) */
  const takenBy = moves => (vf && window.VModels && VModels.taken ? VModels.taken(vf, moves) : new Set());   /* the drawing knows which of its moves colour which keys */
  /* the pieces a finished part holds: the ones the child tapped for it (any pieces are right as long as the count is: Admin, 24 Nov,
     M08 garden, Marigold on part 2 and Rose on three others left Hibiscus's pieces locked), else its group's own keys */
  const tapsOf = done => { const out = new Set(); done.forEach(q => (q.got ? q.got : [...takenBy([].concat(q.inp.plays || []))]).forEach(k => out.add(String(k)))); return out; };
  /* the pieces earlier steps coloured: a tap step that takes for a group holds the pieces the child tapped for it, never its group's
     drawn keys (S05 review, 24 Nov, G4 Q767: Sanjay's part tapped on piece 3, the next step locked piece 0 and took piece 3 for
     Suresh, right by count; the same fix as tapsOf for a question in parts, M08) */
  const stepGot = {};
  const takenUpTo = i => { const out = new Set(); L.slice(0, i).forEach((x, j) => { const ms = [...[].concat(x.opens || []), ...[].concat(x.plays || [])];
    (stepGot[j] && VModels.takes(ms) ? stepGot[j] : [...takenBy(ms)]).forEach(k => out.add(String(k))); }); return out; };
  const HOLD = 700;   /* how long a step's verdict rests on the picture before the next step opens (ms) */
  let vmAt = null, vmRested = false;
  /* vmTo(st): the picture as it stands once step st is answered (its opens and plays); vmTo(st, true): as step st opens (its
     opens only), at st - 0.5. Step by step plays each step through here, as See it done does (open point #13, Hithesh 16 Nov:
     "Step by step plays only the moves its own step names"): a step's moves played on their own jumped the script, which
     replays every script move before them, so a plain number shaded every share a step early (G4 Q456, Q95, Q454, Q458, the
     dosas Q67-Q74, Q425) */
  /* A move is seen moving once, on the step that plays it (Vinay, 16 Nov, G4 Q420 and Q433: the cut played again at every step
     after it that plays nothing, because one step on went to the last id so far with motion, and goTo rebuilt the scene and
     ran that earlier step's cut again; a look back, and coming back from it, did the same):
     - one step on (st - 1 to st, to st opening, or st opening to st answered): only that step's own moves move, the earlier
       ones rest as they were left; a step on that plays nothing leaves the picture exactly as it is: no reset, no replay.
     - anything else, and rest ('look': a done step looked back on; 'back': coming back to the step being worked): the
       picture as those steps leave it, reached silently (goTo to just after the last step, or replaySteps ending on an
       empty list), so nothing moves and nothing sounds. After a look the next call is never a step on: See it done coming
       back to the step it was telling does not play that step's moves again. */
  /* W603 (Admin, 1 Dec 2026): a step's caption clears when the next step opens. A verdict a step's moves wrote on the picture (a try's "B: Q, three
     go past it", a lay's or a fold's) leaves as the next step opens, before that step's own moves; the picture's state (the copies, a whole's fill)
     stays. Asked of the picture as it stands: a verdict a later move writes is the later step's own. */
  const dropVerdicts = () => vmP ? vmP.then(sc => sc && sc.api.settle ? sc.api.settle('verdicts') : null) : Promise.resolve();   /* the drawing clears what it wrote (models.js settle) */
  /* a step marked from: 'start' (tries that do not build on each other, G4 Q17's folds on T, Q, P) starts on the question's own picture:
     the earlier steps' moves are left out of its picture and of every later step's (Admin, 3 Dec 2026) */
  /* the ladder: a step that builds on the steps before it reopens, after a miss's move, on the picture those steps left, rebuilt silently from
     their moves (every word they wrote included: Admin, 3 Dec 2026, G4 Q11 step 2: the jump back through the drawing's script left the
     "5 equal groups" title empty) */
  const reopenAfter = (sc, i) => { if (!sc.api.replaySteps) return vmTo(i - 1, false, 'back'); const lists = [];
    for (let k = 0; k < i && k < L.length; k++) lists.push(k < sxBase(i - 1) ? [] : [...[].concat(L[k].opens || []), ...((L[k].input && L[k].input.type === 'act' && ['lay', 'try'].includes(L[k].input.do)) ? [] : [].concat(L[k].plays || []))]);
    vmAt = i - 1; return Promise.resolve(sc.api.replaySteps([...lists, []])); };
  const sxBase = st => { let b = 0; for (let k = 0; k <= st && k < L.length; k++) if (L[k] && L[k].from === 'start') b = k; return b; };
  const vmTo = (st, opening, rest) => { const key = opening ? st - 0.5 : st; if (!vmP || key === vmAt) { if (rest === 'back') vmRested = false; return Promise.resolve(); }   /* already there: nothing moves */ const fresh = vmAt == null, was = fresh ? -1 : vmAt; vmAt = key;   /* fresh: a scene just drawn, nothing looked at on it */
    const on = !rest && (fresh || !vmRested) && ((Number.isInteger(was) && key === was + 1) || key === was + 0.5); vmRested = rest === 'look';
    return vmP.then(sc => vmBudget(on && 'step ' + (st + 1), () => { if (!sc) return; const ids = [], lists = [];   /* KIT.120: a step seen moving is a play of its own */
    for (let k = 0; k <= st && k < L.length; k++) { const l = k < sxBase(st) ? [] : [...[].concat(L[k].opens || []), ...(opening && k === st ? [] : (L[k].input && L[k].input.type === 'act' && ['lay', 'try'].includes(L[k].input.do)) ? [] : [].concat(L[k].plays || []))]; ids.push(...l); lists.push(l); }   /* EXPERIMENT (the ladder, F6): a lay or try step's declared moves are See it done's; the child laid the picture, so a later step never replays them (step 5's judge wiped the copies) */
    if (sc.api.stepNo) sc.api.stepNo(st + 1, lists[st] || []);   /* the screen reader's caption: this step, by what its own moves do (Issues #360) */
    ids.forEach(vmNote);
    const fromOpen = !opening && was === st - 0.5, now = fromOpen ? [].concat(L[st].plays || []) : (lists[st] || []), still = !on;   /* answered after it opened: only its plays move */
    if (opening && L[st] && L[st].from === 'start' && st > 0 && sc.api.replaySteps) return sc.api.replaySteps([...lists, []]);   /* a fresh try opens on the question's own picture (Admin, 3 Dec 2026) */
    if (on && !now.length) return;
    /* G24 (W724, 30 Nov 2026): once the step's moves start, the child's pick lets go: strip A kept the pick tint over its own colour while the lay
       played. A step that judges the pick (judge) keeps it, to mark it */
    if (!opening && now.length && !now.some(id => /^judge(:|$)/.test(String(id))) && sc.api.settle) sc.api.settle('picks');
    /* a shape's own move (fold:A) anywhere so far: replay every step's ids from a reset, the last with motion (api.replaySteps) */
    { const sid = new Set(sc.api.order()), extra = id => !sid.has(id) && !!(sc.api.knows && sc.api.knows(id));   /* stage 3 (10 Nov): or a step the scene plays outside its Play-all script (MO-05 keep, apart) */
      /* or a jump would show early what the question plays later (11 Nov, G4 797.4-T4: MO-06 count before take, STEP.32): goTo plays the
         script in its own order, so a script step the steps so far leave out, that a later step plays, would show before it is asked;
         a later take:<group> counts as take (11 Nov, G4 Q427/Q435/Q67: number replayed the plain take and shaded every group a step early) */
      const sAll = sc.api.order(), later = new Set(L.slice(st + 1).flatMap(s => [...[].concat(s.opens || []), ...[].concat(s.plays || [])]).flatMap(id => [id, String(id).split(':')[0]])), done = new Set(ids),
        reach = Math.max(-1, ...ids.map(id => sAll.indexOf(id))), sx = ids.map(id => sAll.indexOf(id)).filter(x => x >= 0),
        early = sAll.slice(0, Math.max(0, reach)).some(id => later.has(id) && !done.has(id)) || sx.some((x, k) => k && x < sx[k - 1]);   /* or played against the script's order */
      if (sc.api.replaySteps && (early || ids.some(id => /^[a-z]+:./.test(id) || extra(id)))) { const kp = id => /^[a-z]+:./.test(id) || sid.has(id) || extra(id), ls = lists.map(l => l.filter(kp));
        if (still) return sc.api.replaySteps([...ls, []]).then(vmGated);
        /* answered after it opened: its opening moves were seen moving as it opened, so the rebuild replays them silently with the
           steps before it and only its own plays move (Admin, 23 Nov, G4 Q106 step 4: the cookies were dealt into 3 groups as the
           step opened and dealt again when the tap was checked, before the count; a move is seen moving once, Vinay 16 Nov) */
        if (fromOpen) return sc.api.replaySteps([...ls.slice(0, st), [].concat(L[st].opens || []).filter(kp), [].concat(L[st].plays || []).filter(kp)]);
        return sc.api.replaySteps(ls); } }
    /* one step on: every move the step plays is seen moving, one after another (review fixes 1, 9 Nov: a step that plays cut,
       fold, unfold showed only the unfold moving, so "one fold and a second fold" was never seen); a jump rests at once */
    const sids = sc.api.order();
    if (on && now.length > 1 && now.every(id => sids.includes(id))) return now.reduce((ch, id) => ch.then(() => sc.api.goTo(sids.indexOf(id), true)), Promise.resolve());
    const last = ids[ids.length - 1], at = last ? sc.api.order().indexOf(last) : -1;
    return at < 0 ? sc.api.reset() : still ? sc.api.goTo(at + 1, false).then(vmGated) : sc.api.goTo(at, true); })); };
  /* after a silent rest the scene may have given its parts back their tab stop (MO-10's cells) after the gate had closed them:
     a part the gate holds closed is never a tab stop (QUESTION.27) */
  const vmGated = r => { if (vmP) vmP.then(sc => sc && sc.api.settle && sc.api.settle('tabs')); return r; };
  /* the picture as it stands once step st is answered, at once and in silence (a step's moves skipped with "Next step") */
  const vmSettle = st => !vmP ? Promise.resolve() : vmP.then(sc => { if (!sc || !sc.api.replaySteps) return; if (sc.api.stepNo) sc.api.stepNo(st + 1, L[st] ? [...[].concat(L[st].opens || []), ...[].concat(L[st].plays || [])] : []); const sid = new Set(sc.api.order()),
      keep = id => /^[a-z]+:./.test(id) || sid.has(id) || !!(sc.api.knows && sc.api.knows(id)), lists = [];
    for (let k = 0; k <= st && k < L.length; k++) lists.push(k < sxBase(st) ? [] : [...[].concat(L[k].opens || []), ...[].concat(L[k].plays || [])].filter(keep));
    vmAt = st; vmRested = false; return sc.api.replaySteps([...lists, []]); });
  /* the shape a step is about (Hithesh, 16 Nov, G4 Q205 "Check rectangle C"): in a row of shapes, a step that plays moves on
     some of them lights those and rests the others, as a tap step does; a step on every shape, or on none, rests none */
  const focusOf = st => { const sh = vf && vf.values && vf.values.shapes; if (!Array.isArray(sh)) return null;
    const known = new Set(sh.map(x => x && x.label).filter(Boolean)), lay = {}, out = new Set();
    (vf.values.lays || []).forEach(l => { if (l && l.id) lay[l.id] = String(l.move || '').split('.')[0]; });
    [...[].concat(st.opens || []), ...[].concat(st.plays || [])].forEach(id => { const m = /^([a-z]+):(.+)$/.exec(String(id)); if (!m) return;
      const x = m[1] === 'lay' ? lay[m[2]] : m[2].split('.')[0]; if (known.has(x)) out.add(x); });
    return out.size && out.size < known.size ? [...out] : null; };
  /* KIT.26 the spotlight (Hithesh, 18 Nov 2026; one reading for every form, 19 Nov): the one lettered figure a step, a part, a told
     step or a See it done card works on, read from its moves
     (cut:A, fold:A, take:A), its input's keys (A.cut0, B, C:3) and what it may tap (within); none, or more than one, or a lay
     of one figure's part onto another, gives the whole picture back. The kit draws it (api.spotlight) only for three or more
     lettered figures. */
  const spotOf = st => { const v = vf && vf.values; if (!st || !v) return null;
    const list = Array.isArray(v.shapes) ? v.shapes : Array.isArray(v.wholes) ? v.wholes : null; if (!list) return null;
    const known = new Set(list.map(x => x && x.label != null ? String(x.label) : null).filter(Boolean)); if (known.size < 3) return null;
    const inp = st.input || st, ids = [...[].concat(st.opens || []), ...[].concat(st.plays || []), ...[].concat(inp.within || []), ...[].concat(inp.accept ?? []).flat()].map(String);
    if (ids.some(id => /^lay(:|$)/.test(id))) return null;
    const out = new Set(), own = Object.fromEntries(list.flatMap(w => (w && w.label != null && Array.isArray(w.groups) ? w.groups : []).map(g => [String(g && g.id), String(w.label)]))); ids.forEach(id => { const m = /^[a-z]+:(.+)$/.exec(id), x = (m ? m[1] : id).split(/[.:]/)[0], y = known.has(x) ? x : own[x]; if (y) out.add(y); });   /* Issues #151: a group's move (write:leftb) is on its whole (B) */
    return out.size === 1 ? [...out] : out.size > 1 ? 'follow' : null; };   /* several figures one after another: each as its move plays (KIT.26) */
  const spot = keys => { if (vmP) vmP.then(sc => { if (sc && sc.api.spotlight) sc.api.spotlight(keys); }).catch(() => {}); };
  /* a part with its own values: once it is answered right, the picture is drawn with them, then its move plays (G4 Q106);
     a part without them plays on the question's own picture, drawn back if a case had changed it */
  let picBase = null;
  const partPic = inp => { const base = picBase || (picBase = (vf && vf.__holdOf) || vf); if (!base) return;
    const want = withPartValues(base, inp); if (want === vf || (want === base && vf === base)) return;
    vf = want; vmP = vmScene(live, want); fitSoon(); };
  /* a part answered on the picture that carries its own values opens on its own picture, drawn fresh with them, once an earlier part has
     been answered on it (#308, G5 Q110: part (a) took 4 of the 12 pieces into the paratha, so part (b)'s 9/8 could not be made); a part
     without values goes on from the picture the part before it left (G4 Q490: the cut, then the shade) */
  const partFresh = (inp, P) => { if (!inp || !inp.figure_values || typeof inp.figure_values !== 'object' || !P.some(q => q.pic && q.state === 'done')) return false;
    const base = picBase || (picBase = (vf && vf.__holdOf) || vf); if (!base) return false;
    vf = withPartValues(base, inp); vmP = vmScene(live, vf); fitSoon(); return true; };
  const spotStep = k => spot(k != null && k >= 0 && k < L.length ? spotOf(L[k]) : null);
  const draw = s => { pic(it, s, true, null, true); };
  /* On your own's form at the end of Step by step and See it done (Vinay, 16 Nov, on G4 Q213: "See it done does not actually
     answer it the way On Your Own asks … the animation that it does should effectively go and fill in the blanks like what On
     Your Own asks … On Your Own, step by step, and See it done all have to be aligned"). See it done ends on On your own's own
     input, built as On your own builds it and filled with the accepted answer through its own controls (tiles in the blank,
     boxes filled, cards in their sets, picks marked, each part filled, the taps played on the model): a still that takes no
     input, above the closing "So: …". Step by step, unless its last step is On your own's own question, closes with one more
     step: On your own's input, its words, its widget and its replies, answered by the child; then its end. A
     question in parts (DL-parts) shows every part at once, as On your own does. A Knowledge question (no steps) is as before. */
  const OWN = it.steps?.length ? ownSeq(it).filter(Boolean) : [];
  /* item.own_chain (chainParts): two or more fraction parts that are names of one fraction, laid out as one row */
  const chainable = seq => !!(it.own_chain && it.own_chain.first) && seq.length > 1 && seq.every(x => x && x.type === 'fraction_pad');
  /* Step by step closes on On your own's input unless its last step IS On your own's question (Vinay, 16 Nov, on this rule): the
     same input type and the same accepted answer; with several parts, every part. A last step in the same type with another
     answer (a pad for one number of the working) still closes on On your own's input. */
  const KIND = { buttons: 'choose', keypad: 'numpad', word: 'numpad' };
  const answerKey = inp => { const t = KIND[inp.type] || inp.type, n1 = v => norm(String([].concat(v ?? '').flat()[0] ?? ''));
    const srt = v => JSON.stringify([].concat(v ?? []).map(x => Array.isArray(x) ? x.map(String) : String(x)).sort());
    if (t === 'choose' || t === 'reason') return srt((inp.options || it.options || []).filter(o => Array.isArray(o) && o[1]).map(o => o[0]));
    if (t === 'choose_many') return srt(inp.want);
    if (t === 'numpad' || t === 'fraction_pad') return n1(inp.accept ?? it.answer);
    if (t === 'several') return JSON.stringify((inp.fields || []).map(f => n1(f[1])));
    if (t === 'tiles') return JSON.stringify(((inp.answers || [])[0] || []).map(String));
    if (t === 'sort') return srt((inp.items || []).map(x => [].concat(x).map(String).join('→')));
    if (t === 'match') return srt((inp.items || []).map(x => [].concat(x).map(String).join('→')));
    if (t === 'order') return JSON.stringify((inp.items || []).map(String));
    if (t === 'slide_model') return JSON.stringify([].concat(inp.accept).map(String));
    if (t === 'tap_model' || t === 'tap_picture') return JSON.stringify([inp.accept ?? null, inp.right ?? null, inp.want ?? null, inp.pairs ?? null, inp.sets ?? null]);
    if (t === 'shade') return JSON.stringify([inp.n, inp.want]);
    if (t === 'test_case') return String(inp.pattern || '');
    return JSON.stringify(inp.accept ?? inp.answer ?? inp.want ?? null); };
  const sameQ = (a, b) => !!a && !!b && (KIND[a.type] || a.type) === (KIND[b.type] || b.type) && answerKey(a) === answerKey(b);
  /* STEP.43: a part a step before the last has already found is listed by its index in `settled_by_steps` and is not asked again;
     the Final answer asks only the parts left (G4 Q8). A question whose every part is settled, or whose last step asks what is
     left, has no Final answer */
  const SETTLED = new Set([].concat(it.settled_by_steps ?? []).map(Number).filter(Number.isInteger));
  const RAW = rawSeq(it).filter(Boolean), LEFT = RAW.map((x, j) => j).filter(j => !SETTLED.has(j));
  const closeStep = !CCQ && OWN.length > 0 && LEFT.length > 0 && !LEFT.every(j => sameQ(RAW[j], it.steps[it.steps.length - 1].input));   /* as written: a `several` played as parts is still the last step's question */
  const ASKED = RAW.length > 1 && SETTLED.size ? new Set(LEFT) : null;   /* the parts the Final answer asks (by On your own's index), or all of them */
  const onPicIn = x => !!x && ['tap_model', 'tap_picture', 'slide_model'].includes(x.type), ownOnPic = OWN.some(onPicIn);
  const PLET = j => chainable(OWN) ? '' : '(' + 'abcdefghij'[j] + ')';
  /* B230 (Hithesh, 11 Dec 2026; OWN.12): where steps in a row ask a question's parts one by one with the same input (G4 Q14: one step
     a fold), Step by step works the first and hands the child the rest together, in one step on On your own's own rows. Parts answered
     on the picture are not handed over: a CC board takes their taps only in the board's own steps. `at` is the hand-over's step, `last`
     the last step it stands for; the steps between are not listed */
  const HAND = (() => { const SL = it.steps || [], RAWP = RAW.length === OWN.length && OWN.length > 1 ? OWN : null;
    if (!CCQ || !RAWP || SETTLED.size || !RAWP.every(x => !onPicIn(x) && x.type === RAWP[0].type)) return null;
    for (let k = 0; k + RAWP.length <= SL.length; k++) if (RAWP.every((p, j) => sameQ(p, SL[k + j].input)))
      return { at: k + 1, last: k + RAWP.length - 1, parts: new Set(RAWP.map((p, j) => j).slice(1)) };
    return null; })();
  const navSteps = () => L.map((s, k) => HAND && k >= HAND.at && k <= HAND.last
    ? { name: 'The rest', title: 'Answer the other parts yourself', skip: k > HAND.at } : { name: navName(s), title: String(s.ask || '').replace(/_{3,}/g, '…') });
  /* the closing step is named "Final answer" (Hithesh, 17 Nov: "the last step is said to be 'On your own' but it should be changed to 'Final answer'") */
  const closeItem = () => { const left = ASKED ? OWN.filter((x, j) => ASKED.has(j)) : OWN;
    return { name: 'Final answer', title: left.length > 1 ? 'Every part of the question' : partWords(OWN)(left[0]) || 'Final answer' }; };
  let closeNav = false;   /* the StepPanels in use lists the closing step (Step by step's, kept by the guided flow's one mount) */
  /* a part answered on the picture works on On your own's picture (its figure, at rest), as On your own does; leaving the closing
     frame (a step looked back on, Watch again) brings back the steps' picture */
  let ownPic = false;
  /* the scene is drawn afresh, never reset in place: a move the last step set going would otherwise land after the reset */
  const toOwnPic = () => { if (CCQ) return; const ov = vfFor('own');
    if (ov) { vf = ov; vmP = vmScene(live, ov); }
    else { vf = null; vmP = null; live.innerHTML = picture(it, 0, false); live.hidden = false; scrubV.hidden = true; }
    ownPic = true; vmAt = null; };
  const toStepsPic = () => { if (CCQ || !ownPic) return; ownPic = false; const sv = vfFor(form);
    vf = sv; vmP = sv ? vmScene(live, sv) : null; if (!sv) live.innerHTML = '';
    vmAt = null; };
  const ownCtx = () => ({ q: { q: it.stem, id: it.item_id }, addHits: h => { const svg = live.querySelector('svg'); svg.insertAdjacentHTML('beforeend', h); return svg; }, letters: lettersOf(vfFor('own') || it.figure) });
  /* one part of On your own's input, as ownForm builds it: a tap on the question's own model plays its moves once right */
  const ownInput = (inp, ok, bad, skip) => (CCQ && !onPicIn(inp)) ? widget(uiOf(ccShape(inp, WXCCPic.answerOf(inp)), it, true), ok, bad, ownCtx()) : (vf && onPicIn(inp))
    ? vmTapWidget(inp, vmP, got => { const ids = ownPlays(inp.plays, got, vf); if (vmP && ids.length) { ids.forEach(vmNote); return vmP.then(sc => sc && vmBudget('feedback ' + (Math.max(0, [].concat(it.respond || []).indexOf(inp)) + 1), () => sc.play(ids))).then(() => ok(got), () => ok(got)); } return ok(got); }, bad, 0, skip)   /* KIT.120: the replay is a play of its own */
    : widget(uiOf(inp, it, true), ok, bad, ownCtx());
  /* the parts' rows: a letter pill and the part's words when there are several (as DL-parts), the words of a single part when it
     has its own (as ownForm shows them) */
  const ownRows = (list, sayOne, only) => { const multi = OWN.length > 1, words = partWords(OWN);
    return OWN.map((inp, j) => [inp, j]).filter(([, j]) => !only || only.has(j)).map(([inp, j]) => { const row = $('div', { class: 'part', 'data-state': 'open' }), head = $('div', { class: 'part-head' }), w0 = words(inp);
      /* a single part answered on the picture says what it asked, with its tick, beside the picture that shows it done */
      const pill = multi ? $('span', { class: 'part-pill' }, PLET(j)) : sayOne && onPicIn(inp) ? $('span', { class: 'part-pill' }) : null; if (pill) head.append(pill);
      if (w0 && (multi || (sayOne && (inp.ask || inp.label || onPicIn(inp))))) head.append($('span', { class: 'part-ask' }, w0));
      if (head.childNodes.length) row.append(head); const slot = $('div', { class: 'part-in' }); row.append(slot); list.append(row); tex(head);
      return { inp, j, row, pill, slot, pic: onPicIn(inp), state: 'open', miss: 0 }; }); };
  /* the pieces earlier parts on the picture took (a later tap part takes no piece of theirs, #13) */
  /* the parts the steps already found (STEP.43, `settled_by_steps`) on the picture: the Final answer shows them coloured and their
     pieces take no tap (Admin, 24 Nov, M08 garden: the steps find the denominator and one share's numerator, the child taps the others) */
  const settledPlays = () => [...SETTLED].filter(j => onPicIn(RAW[j])).sort((a, b) => a - b).flatMap(j => [].concat(RAW[j].plays || []));
  const takenBefore = (P, p) => { const out = takenBy([...SETTLED].filter(j => j < p.j && onPicIn(RAW[j])).flatMap(j => [].concat(RAW[j].plays || []))); tapsOf(P.filter(q => q.pic && q.j < p.j)).forEach(k => out.add(k)); return out; };
  /* fill one part's input with its accepted answer through its own controls (w.solve); resolves true once it shows right */
  const solvePart = (P, p) => new Promise(res => { let fin = false; const end = v => { if (!fin) { fin = true; res(v); } };
    let w; try { w = ownInput(p.inp, () => end(true), () => end(false), p.pic ? takenBefore(P, p) : null); } catch (e) { w = $('div', { class: 'fb bad' }, 'Could not play: ' + e.message); }
    p.slot.replaceChildren(w); p.w = w; w.querySelectorAll && w.querySelectorAll('.cc-theme').forEach(followTheme);
    if (typeof w.solve !== 'function') return end(false);
    setTimeout(() => { try { Promise.resolve(w.solve()).catch(() => end(false)); } catch (e) { end(false); } }, 0);
    setTimeout(() => end(false), 15000); })
    .then(ok => { p.state = ok ? 'done' : 'open'; p.row.dataset.state = p.state; if (p.pill) { if (ok) p.pill.dataset.v = 'ok'; else delete p.pill.dataset.v; } return ok; });
  /* See it done's closing frame: On your own's input, solved. Parts off the picture are filled at once, parts on the picture one
     after another (each plays its moves before the next); then the whole is made inert */
  /* once the closing frame has been seen filled, coming back to it (after a step looked back on) shows it filled at once, in
     silence: nothing moves again (Vinay, 16 Nov, G4 Q420/Q433: a move is seen moving once). Watch again plays it afresh. */
  let ownSeen = false;
  function ownSolved() {
    const calm = ownSeen && !!window.VMoves; if (calm) { VMoves.quiet(true); VMoves.setReduced(true); }
    const el = $('div', { class: 'own-close own-solved' }), list = $('div', { class: 'parts' });
    el.append($('div', { class: 'own-close-h' }, 'Final answer'), list);
    const P = ownRows(list, true);
    if (chainable(OWN)) chainParts(list, P.map(p => ({ j: p.j, row: p.row })), { first: it.own_chain.first });   /* See it done's closing frame: the chain, filled */
    else if (P.length > 1) foldParts(list, { after: 600 });   /* KIT.55: See it done's closing frame folds its parts too; each part opens as it is filled */
    if (ownOnPic) toOwnPic();
    let chain = Promise.resolve(true);
    const all = P.map(p => p.pic ? (chain = chain.then(() => solvePart(P, p))) : solvePart(P, p));
    /* an input that cannot take its own accepted answer (G4 Q261, Q374: a tile the answer uses twice, which Build from tiles places
       once) is never shown half filled: the block goes, and the frame ends on "So: …" as before */
    el.ready = Promise.all(all).then(r => { if (calm) { VMoves.setReduced(null); VMoves.quiet(false); } ownSeen = true; list.inert = true; el.dataset.solved = r.filter(Boolean).length + '/' + r.length; if (!ownOnPic) vmStill(vmP);
      if (!r.every(Boolean)) { el.hidden = true; if (window.console) console.warn('On your own could not be filled in', it.item_id); } return r; });
    return el;
  }
  /* Step by step's closing step: On your own's input, answered by the child, with its own replies. A miss never fills a part
     in (STEP.24): a pick crosses the tried option out, any other part shows its answer after MISS_SHOW misses for the child to put in. Parts on the picture open one after another (QUESTION.27). In the guided
     flow the row's one button checks the step: the part's own Check, or, with several parts, every open part's (DL-parts). */
  function ownStep(pane, hooks, next, toSee, rest) {   /* toSee (EXPERIMENT, the ladder): two misses on this closing step open See it done; rest (B230): the parts handed over mid-way */
    const only = rest ? rest.parts : ASKED, showAt = rest ? rest.showAt : MISS_SHOW, multi = (only ? only.size : OWN.length) > 1, body = $('div', { class: 'own-close' }); pane.append(body);
    let P = [], finished = false, T = null, typedQ = Promise.resolve();
    const relabel = () => { if (!hooks) return; const open = P.filter(p => p.state === 'open' && p.px && (!T || P[T.cur] === p));   /* KIT.55: the open part (T.cur is its row; p.j is On your own's index, which differs once a step has settled a part: M08 garden, 24 Nov) */
      if (!multi) return hooks.checkWith(open[0] ? open[0].px : null);
      hooks.checkWith(open.length ? { click: () => { const typed = open.filter(p => !(p.px.empty && p.px.empty())); if (!typed.length) { open[0].px.click(); return; }   /* only the parts with something typed are pressed; all empty: Check says so once (S01 review) */
        if (CH) heard = [];
        typed.forEach(p => { try { p.px.click(); } catch (e) { /* left as it is */ } });
        setTimeout(() => { tell(); P.filter(p => p.state === 'open' && p.bad && p.px).forEach(p => { const hw = holdWrong(p); if (!(p.px.retry && p.px.retry())) return; p.bad = false; try { if (!keptOpen(p)) p.px.click(); } catch (e) { /* left locked */ } hw(); }); }, 150); }, retry: () => false } : null); };
    const allDone = () => { if (finished || !P.every(p => p.state === 'done')) return; finished = true;
      if (hooks) hooks.say(rightLine(it), 'ok');
      pane.classList.remove('active'); pane.classList.add('done'); body.inert = true; pane.querySelector('.note')?.remove();
      /* as every step ends (16 Nov): the way on is the row's Finish in the guided flow; on its own the end follows after a moment */
      if (hooks && hooks.next) hooks.next(next, rest ? rest.last : true, rest && rest.last && rest.land ? rest.land() : null); else setTimeout(next, 700); };
    let CH = null;   /* item.own_chain: the parts as one row (chainParts) */
    /* a chain's one Check judges every part filled: their replies are gathered and said together, as On your own says them (a wrong
       beside a right is never lost under the right's line; a part put in after its misses says so after them) */
    let heard = null;
    const say = (t, k) => { if (heard) heard.push([t, k]); else hooks.say(t, k); };
    const tell = () => { const h = heard; heard = null; if (!h || !h.length || finished) return;
      const bads = h.filter(x => x[1] === 'bad').map(x => x[0]), other = h.filter(x => x[1] !== 'bad' && x[1] !== 'ok');
      if (bads.length) { const o = other.map(x => x[0]).join(' '); hooks.say(sayAll(bads.slice(0, 3)) + (o ? ' ' + o : ''), other.length ? other[other.length - 1][1] : 'bad'); }
      else if (other.length) other.forEach(x => hooks.say(x[0], x[1])); else hooks.say(h[h.length - 1][0] + ' Now fill the other boxes.', 'ok'); };
    const right = p => { if (p.righted) return; p.righted = true;   /* a part is put right once: again, its relabel would take away the Finish allDone showed (W217) */
      p.state = 'done'; p.row.dataset.state = 'done'; if (p.pill) p.pill.dataset.v = 'ok'; p.row.classList.remove('chain-bad');   /* a part put in after its misses is right, never left red */
      if (hooks && multi && !p.told && P.some(q => q !== p && q.state !== 'done')) say(PLET(p.j) + ' ' + (p.said || 'Right.'), 'ok');   /* a part put right says so, as On your own does: an earlier part's "Not quite" never stays beside its tick (M05 review, 24 Nov) */
      P.filter(q => q.after === p && q.state === 'wait').forEach(build); relabel(); allDone(); };
    const show = p => { p.state = 'shown'; p.told = true; solvePart(P, p).then(() => { p.slot.inert = true; right(p); }); };
    function build(p) {
      p.state = 'open'; p.row.dataset.state = 'open';
      const ok = sounded(got => {
        p.said = takeNudge(); if (p.pic && Array.isArray(got)) p.got = got.map(String);
        if (!p.pic && vmP && [].concat(p.inp.plays || []).length) { const ids = [].concat(p.inp.plays); ids.forEach(vmNote); typedQ = typedQ.then(() => { partPic(p.inp); return vmP; }).then(sc => sc && sc.play(ids)).catch(() => {}); }   /* a typed part replays its move once right, in order, on the steps' picture (OWN.1; M05 review, 24 Nov) */
        right(p); }, () => P.filter(q => q.state !== 'done').length <= 1 ? 'solved' : 'right-small');
      const badSay = m => { p.bad = true; if (CH) p.row.classList.add('chain-bad'); if (p.pill) p.pill.dataset.v = 'bad'; if (hooks) say((multi ? PLET(p.j) + ' ' : '') + (m || 'Not quite.'), 'bad');
        /* STEP.24: a pick crosses the tried option out until the child taps the right one; any other part, after MISS_SHOW misses,
           says its answer and Step by step puts it in (takeOver) */
        p.miss = (p.miss || 0) + 1; if (toSee && p.miss >= 2 && !finished) { finished = true; toSee(); return; } if (pickOne(p.ui)) { markTried(p.w && p.w._last); return; }
        if (p.miss >= showAt && !p.showed && p.state === 'open') { p.showed = true; const got = saidOf(rest ? it.steps[rest.from + p.j].input : p.inp); takeOver(null, got, hooks ? (t, k) => say((multi ? PLET(p.j) + ' ' : '') + t, k) : null, () => { if (p.state === 'open') show(p); }); } };
      const bad = sounded(badSay, 'wrong');
      let w; DEFER_JUDGE = multi && !!hooks;
      const fresh = p.pic && partFresh(p.inp, P);
      try { w = ownInput(p.inp, ok, bad, p.pic && !fresh ? takenBefore(P, p) : null); } catch (e) { w = $('div', { class: 'fb bad' }, 'This input could not be played: ' + e.message); }
      finally { DEFER_JUDGE = false; }
      if (!p.pic) vmStill(vmP);
      if (p.pic && hooks) w.onEmpty = m => hooks.say((multi ? PLET(p.j) + ' ' : '') + m, 'info');
      p.w = trackTaps(w); p.ui = p.pic ? null : (() => { try { return uiOf(p.inp, it); } catch (e) { return null; } })(); p.slot.replaceChildren(w); w.querySelectorAll && w.querySelectorAll('.cc-theme').forEach(followTheme);
      if (hooks) p.px = hooks.proxy(w); relabel(); }
    const fill = () => { body.replaceChildren(); finished = false; const list = $('div', { class: 'parts' }); body.append(list); P = ownRows(list, false, only);
      if (ownOnPic) { toOwnPic(); const pre = settledPlays();
        if (pre.length && vmP) vmP.then(sc => { if (!sc) return; const q = !!window.VMoves; if (q) { VMoves.quiet(true); VMoves.setReduced(true); }
          return Promise.resolve(sc.play(pre)).catch(() => {}).then(() => { if (q) { VMoves.setReduced(null); VMoves.quiet(false); } }); }); }
      P.forEach((p, k) => { if (p.pic) { const prev = P.slice(0, k).reverse().find(q => q.pic); if (prev) { p.after = prev; p.state = 'wait'; p.row.dataset.state = 'wait'; p.slot.append($('div', { class: 'part-wait' }, 'After ' + PLET(prev.j))); } } });
      P.forEach(p => { if (p.state !== 'wait') build(p); });
      /* a chain: the parts a step already found stand in the row filled (B230's worked part, or STEP.43's settled ones) */
      CH = chainable(OWN) ? chainParts(list, P.map(p => ({ j: p.j, row: p.row })).concat(OWN.map((x, j) => j).filter(j => !P.some(p => p.j === j)).map(j => ({ j,
        value: String([].concat((rest ? (it.steps[rest.from + j] || {}).input : RAW[j]) || {}).map(x => [].concat(x.accept ?? x.answer ?? [])[0])[0] ?? '') }))),
        { first: it.own_chain.first, ask: rest ? null : it.own_chain.ask }) : null;
      if (CH && rest) { const t = pane.querySelector('.sx-title'); if (t) t.textContent = 'Now finish the chain yourself.'; }
      T = multi && !CH ? foldParts(list, { onTab: i => { relabel(); spot(P[i] ? spotOf(P[i].inp) : null); } }) : null; relabel();
      spot(T && P[T.cur] ? spotOf(P[T.cur].inp) : null); };   /* KIT.26: the Final answer's open part on its figure */
    fill();
    return { refill: () => { if (!finished) fill(); }, get done() { return finished; } };
  }
  /* no picture at all (a Procedure worked in symbols, Vinay 5 Nov: a visual model only where it helps): the steps take
     the whole width, as On your own does */
  if (!CCQ && !vf && !it.figure && !it.steps_figure && form !== 'own') hostEl.querySelector('.player').classList.add('solo');
  /* Form 3 · See it done, explained: no question is asked and nothing is typed. Each step is told as a statement,
     and one colour ties together what it uses: the words in the question, the parts of the picture, the words in the
     explanation that name them. */
  function seeItDone(spIn, hooks) {
    if (LAY) { if (window.__SEE_LAYOUTS !== undefined) return seeCards();   /* 5f: the item's own `see`, card by card */
      return seeLayouts().then(() => { if (document.body.contains(canvas)) { fit(); seeCards(); } }); }   /* the frame's boxes first (see-layouts.json) */
    const MOVE = 800;   /* each move of a step is held this long at 1× (Vinay, 4 Nov: show the path, not only the end) */
    let moveT = null;
    const HUE = [95, 250, 350, 190, 295, 55].map(h => `oklch(var(--cc-l-base) var(--cc-c-base) ${h})`)   /* Content Canvas's hues gold, blue, pink, teal, violet, orange (canvas.css [data-hue]); no green: it means right only (KIT.40; Vinay, 9 Nov, G4 Q176's green arrows); the 4th step is teal */, hue = k => HUE[k % HUE.length];
    /* a model's moves take their own time (a fold about 1.3 s with its pause): a step's beat lasts until its moves have played,
       so "Done" never shows while folds are still moving (review fixes 1, 9 Nov: up to 5 s early) */
    const VM_MOVE = 1500;
    const beats = [{ k: -1, ph: 'intro', ms: 1600 + it.stem.length * 18 }];
    /* on the panels See it done replays the steps (Hithesh, 11 Nov; SEE.25): each step's ask is read with its box empty,
       then its answer fills the box, then its reason, its picture and its working */
    const asks = s => !!(panels && s.ask && s.input);
    L.forEach((s, k) => { if (asks(s)) beats.push({ k, ph: 'ask', ms: 1500 + String(s.ask).length * 22 }); beats.push({ k, ph: 'look', ms: 2200 + (s.reason || '').length * 32 + Math.max(0, (s.picture || []).length - 1) * MOVE + (vf ? [].concat(s.opens || [], s.plays || []).length * VM_MOVE : 0) }); if (s.work) beats.push({ k, ph: 'work', ms: 1600 + s.work.length * 28 }); });
    beats.push({ k: n, ph: 'end', ms: 0 });
    const total = beats.reduce((a, b) => a + b.ms, 0); let b = 0, playing = true, speed = 1, timer = null;
    const stem = qEl, ol = $('div', { class: 'ex-steps' }), fin = $('div'), fill = $('div', { class: 'wt-fill' }), playBtn = $('button', { class: 'go' }), lbl = $('span');
    const spd = $('select', {}, ...[0.5, 0.75, 1, 1.25, 1.5].map(x => $('option', x === 1 ? { value: x, selected: '' } : { value: x }, x + '×')));
    const first = k => beats.findIndex(x => x.k === k), cur = () => beats[b].k;
    /* one bar under the telling (Vinay, 11 Nov, on the mock-up: "Watch Again with arrows on both sides and Speed … play and pause
       … in between … gives a better UI overall"): back a step, play / pause / watch again, forward a step, then the speed */
    const bar = $('div', { class: 'wt-bar' }, fill), controls = $('div', { class: 'wt-controls one-bar' },
      $('button', { class: 'ghost wt-arrow', 'aria-label': 'Back a step', title: 'Back a step', onclick: () => go(Math.max(0, first(Math.max(-1, cur() - (beats[b].ph === 'look' ? 1 : 0))))) }, '◀'),
      playBtn,
      $('button', { class: 'ghost wt-arrow', 'aria-label': 'Next step', title: 'Next step', onclick: () => go(first(Math.min(n, cur() + 1))) }, '▶'), $('label', {}, 'Speed ', spd), lbl);
    /* on the StepPanels component (KIT.51), as Step by step: the steps in the nav, the step being told in the middle with
       the play bar under it (the component's foot), the picture on the right. A done step can be looked back on: the telling
       pauses and the picture shows that step; coming back carries on from where it was. */
    const onLookSee = k => { playing = false; clearTimeout(timer); clearInterval(moveT); toStepsPic(); vmTo(k, false, 'look'); spotStep(k); pic(it, k + 1, true, hue, false); const svg = live.querySelector('svg'); if (svg) svg.style.setProperty('--c', hue(k)); playBtn.textContent = '▶ Play'; if (hooks) acts(false); };
    if (spIn) { spIn.setMode('see', { pill: 'See it done' }); navCb.onLook = onLookSee; navCb.onBack = () => paint(); }
    const sp = spIn || (panels ? StepPanels.mount((() => { const pl = hostEl.querySelector('.player'); pl.classList.add('sx-host'); right.remove(); return pl; })(),
      { ...panelsP, labels: { pill: 'See it done', ...(panelsP.labels || {}) }, steps: L.map(s => ({ name: navName(s), title: String(s.ask || s.glance || '').replace(/_{3,}/g, '…') })),
        onLook: k => { playing = false; clearTimeout(timer); clearInterval(moveT); toStepsPic(); vmTo(k, false, 'look'); spotStep(k); pic(it, k + 1, true, hue, false); const svg = live.querySelector('svg'); if (svg) svg.style.setProperty('--c', hue(k)); playBtn.textContent = '▶ Play'; },
        onBack: () => paint() }) : null);
    if (sp) { if (!spIn) sp.visual.append(stage); sp.foot.append(bar, controls); }
    else right.append($('div', { class: 'wt' }, ol, fin, bar, controls));
    /* in the guided flow the play button is the screen's primary button (the fixed row), and Skip goes to the end */
    /* the play button stays in the bar in the guided flow too: Pause and Skip are not repeated in the row below (11 Nov) */
    /* the row below holds only what comes after the telling (Try it again …); Watch again is the bar's own button */
    const acts = end => hooks && sp.setActions(end ? hooks.endActions().filter(a => a && !/^watch again$/i.test(a.label)) : []);
    let endSaid = false, filledAt = -1;
    const go = to => { b = Math.max(0, Math.min(beats.length - 1, to)); if (b < beats.length - 1) ownSeen = false; paint(); sched(); };
    playBtn.onclick = () => { if (b >= beats.length - 1) { go(0); playing = true; } else { playing = !playing; sched(); } paint(); }; spd.onchange = () => { speed = +spd.value; sched(); };
    const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /* the words of a step that the question and the picture also show: its highlight phrases, its picture labels */
    const keys = s => [...(s.highlight || []), ...(s.picture || []).filter(a => a.do === 'label' || a.do === 'mark').map(a => String(a.text ?? a.label ?? a.at ?? ''))]
      .map(t => t.trim()).filter(t => t.length > 1 || /\d/.test(t)).sort((x, y) => y.length - x.length);
    const tint = (text, ks, c) => { let h = esc(text); const done = [];
      ks.forEach(t => { const e = esc(t); if (done.some(d => d.includes(e))) return; const re = new RegExp(`(^|[^\\w>])(${reEsc(e)})(?![\\w<])`, 'g');
        if (re.test(h)) { done.push(e); h = h.replace(re, `$1<b class="tie" style="--c:${c}">$2</b>`); } }); return h; };
    function paint() { const be = beats[b], st = be.k, end = be.ph === 'end';
      /* the question: every step so far keeps its colour; the current one is strong */
      let h = esc(it.stem); const seen = new Set();
      for (let k = Math.min(st, n - 1); k >= 0; k--) (L[k].highlight || []).forEach(t => { const e = esc(t); if (seen.has(e) || !h.includes(e)) return; seen.add(e); h = h.split(e).join(`<mark class="${k === st && !end ? 'now' : 'was'}" style="--c:${hue(k)}">${e}</mark>`); });
      setStem(stem, h);
      const asking = be.ph === 'ask';   /* the step is read, its box still empty: the picture waits for the answer (STEP.26) */
      if (!end) toStepsPic();   /* the closing frame may have put On your own's picture on the stage */
      moving = Promise.resolve(end && ownOnPic ? null : vmTo(end ? n - 1 : asking ? st - 1 : st)).catch(() => {});
      spotStep(end ? null : st);   /* KIT.26: the told step's figure in the spotlight; the end shows every figure */
      clearInterval(moveT); const upto = Math.min(st < 0 ? 0 : asking ? st : st + 1, n), many = be.ph === 'look' && st >= 0 && (L[st].picture || []).length > 1;
      let shown = many ? 1 : Infinity; pic(it, upto, true, hue, false, shown);
      if (many) moveT = setInterval(() => { if (!document.body.contains(stage) || ++shown > L[st].picture.length) return clearInterval(moveT); pic(it, upto, true, hue, false, shown); }, MOVE / speed);
      const svg = live.querySelector('svg'); if (svg) svg.style.setProperty('--c', st >= 0 && !end ? hue(st) : 'transparent');
      ol.innerHTML = ''; fin.innerHTML = '';
      const cardOf = (k, now, work) => { const s = L[k], c = hue(k);
        const card = $('div', { class: 'ex' + (now ? ' now' : ''), style: `--c:${c}` }, $('div', { class: 'lab' }, ST[STAGE(s.stage)]));
        if (s.glance) card.append(txt('div', s.glance, 'gl'));
        card.append(sayOf(s, tint(s.reason || '', keys(s), c), 'say'));
        if (s.work && work) { const w = $('div', { class: 'work' }); w.innerHTML = tint(s.work, keys(s), c); card.append(w); }
        tex(card); return card; };
      /* a pane of the panels: one step's card, lettered as it is among the parts */
      const paneOf = (k, card) => $('div', { class: 'sx-pane sx-see', style: `counter-reset:part ${k}` }, card);
      /* a step replayed (SEE.25): its ask, its answer in a box like the input's (empty while the step is read), then its reason
         and working tied in its colour. The box carries data-sx-fill for whoever moves a helper to it (the app's Sparkle). */
      const replayOf = (k, phase) => { const s = L[k], c = hue(k), filled = phase !== 'ask', got = rightOf(s.input) || String(it.answer || '');
        const box = $('span', { class: 'sx-fill', 'data-sx-fill': String(k), 'data-value': got }, got);
        if (filled && phase !== 'look') box.classList.add('filled');
        /* the answer goes in the blank only when the ask has exactly one; an ask with two (a sentence the child picks whole,
           "Write the sentence ___ > ___", 11 Nov) is shown as it is, with the answer below it, so nothing after the first
           blank is lost */
        const ask = String(s.ask), title = $('div', { class: 'sx-title' }), one = (ask.match(/_{3,}/g) || []).length === 1;
        if (one) { const [a, bb] = ask.split(/_{3,}/); title.append(txt('span', a), box, txt('span', bb || '')); }
        const pane = $('div', { class: 'sx-pane sx-see sx-replay' + (filled ? ' done' : ''), style: `--c:${c}` }, $('div', { class: 'lab', style: `--c:${c}` }, ST[STAGE(s.stage)]), one ? title : txt('div', ask, 'sx-title'));
        if (!one) pane.append($('div', { class: 'sx-answer' }, box));
        if (filled) { pane.append(sayOf(s, tint(s.reason || '', keys(s), c), 'because sx-ok'));
          if (s.work && phase !== 'look') { const w = $('div', { class: 'work' }); w.innerHTML = tint(s.work, keys(s), c); pane.append(w); } }
        tex(pane); return pane; };
      /* See it done plays Step by step's own cards (STEP.24, Hithesh, 17 Nov: "every step has to be exactly same as how the step by step
         is, and in that, instead of student clicking on the right answer ... you will tap on the right option"). A step that asks shows
         its input card, every option where Step by step has it; while it is read nothing is picked; when the answer lands the player
         taps the right option through the card's own controls (solve), and the reason follows under it. A done step is the same card,
         solved. A tap on the picture keeps its told card: the picture shows the taps. */
      const seeCard = (k, phase) => { const s = L[k], c = hue(k), tapIn = !!vf && ['tap_model', 'tap_picture', 'slide_model'].includes(s.input?.type);
        if (tapIn) return replayOf(k, phase);
        let w; try { w = widget(uiOf(s.input, it), () => {}, () => {}, { q: { q: it.stem, id: it.item_id }, letters: lettersBeside() }); } catch (e) { return replayOf(k, phase); }
        if (!w || !w.solve) return replayOf(k, phase);
        const inl = ['numpad', 'keypad'].includes(s.input?.type) && String(s.ask).includes('___') ? w.querySelector('input') : null;
        const title = inl ? (() => { const [a, bb] = String(s.ask).split('___'); return $('div', { class: 'sx-title' }, txt('span', a), inl, txt('span', bb)); })() : txt('div', s.ask, 'sx-title');
        const ans = $('div', { class: 'sx-answer' }, w); ans.setAttribute('inert', '');
        const pane = $('div', { class: 'sx-pane sx-see sx-card' + (phase === 'done' ? ' done' : ''), style: `--c:${c}` }, $('div', { class: 'lab', style: `--c:${c}` }, ST[STAGE(s.stage)]), title, ans);
        const why = () => { pane.append(sayOf(s, tint(s.reason || '', keys(s), c), 'because sx-ok')); if (s.work && phase !== 'look') { const wk = $('div', { class: 'work' }); wk.innerHTML = tint(s.work, keys(s), c); pane.append(wk); } tex(pane); };
        const picked = () => w.querySelector('.at-opt.ok, .at-tile.ok, .at-opt[aria-pressed="true"], .at-tile[aria-pressed="true"], button.opt.on, .fb.ok') || ans;
        if (phase === 'done') { Promise.resolve(quietly(() => w.solve())).then(why); }
        else if (phase === 'look') { pane.dataset.landing = ''; setTimeout(() => { if (!pane.isConnected) return; Promise.resolve(w.solve()).then(() => { const o = picked(); o.classList.add('sx-tapped'); delete pane.dataset.landing; pane.classList.add('done'); why(); if (filledAt !== b) { filledAt = b; emitFill(k, o); } }); }, 450); }
        tex(pane); return pane; };
      const doneOf = k => asks(L[k]) ? seeCard(k, 'done') : paneOf(k, cardOf(k, false, true));
      if (sp) {
        for (let k = 0; k < Math.min(st, n); k++) sp.complete(k, doneOf(k));
        if (end) { for (let k = 0; k < n; k++) sp.complete(k, doneOf(k)); const e = endPane(true); if (closeNav) sp.complete(n, e); sp.finish(e); }
        else if (st >= 0 && asks(L[st])) { const pane = seeCard(st, be.ph); sp.show(st, pane);
          /* a told card (a tap on the picture) fills its box as before; a step card taps its own right option (seeCard) */
          const bx = pane.querySelector('.sx-fill'); if (be.ph === 'look' && bx) { requestAnimationFrame(() => bx.classList.add('filled')); if (filledAt !== b) { filledAt = b; emitFill(st, bx); } } }
        else sp.show(st, st < 0 ? $('div', { class: 'sx-pane' }) : paneOf(st, cardOf(st, true, be.ph === 'work')));
      } else {
        L.forEach((s, k) => { if (k > st) return; ol.append(cardOf(k, k === st && !end, k !== st || end || be.ph === 'work')); });
        if (end) { if (OWN.length) fin.append(ownSolved()); fin.append(txt('div', soLine(it), 'final')); const ln = learnedNote(it); if (ln) fin.append(ln); if (it.check) fin.append(checkNote(it.check, true)); }
      }
      fill.style.width = `${beats.slice(0, b).reduce((a, x) => a + x.ms, 0) / total * 100}%`; playBtn.textContent = b >= beats.length - 1 ? '⟲ Watch again' : playing ? '❚❚ Pause' : '▶ Play';
      lbl.textContent = st < 0 ? 'Read the question' : end ? 'Done' : `Step ${st + 1} of ${n}`;
      if (hooks) { acts(end); if (end && !endSaid) { endSaid = true; hooks.end(); } } }
    /* a beat lasts its reading time, and never less than the picture's own moves (10 Nov, stage 3: a lay takes about 3.7 s and
       numbering 8 parts 2.5 s, so a step of several lays was cut short, the next step started mid-move and Watch again showed
       while the model still moved): the next beat waits for the moves the beat set going, at most 15 s more */
    let moving = Promise.resolve(), schedId = 0;
    /* the picture has not changed for ms (a model step that waits for a tap never resolves its promise in See it done) */
    const stillFor = ms => new Promise(res => { let t = setTimeout(done, ms); const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(done, ms); });
      function done() { mo.disconnect(); res(); } mo.observe(stage, { subtree: true, childList: true, attributes: true }); });
    function sched() { clearTimeout(timer); const id = ++schedId; if (!playing || b >= beats.length - 1) return;
      timer = setTimeout(() => { Promise.race([moving, stillFor(1600), new Promise(r => setTimeout(r, 15000))]).then(() => {
        if (id !== schedId || !playing || !document.body.contains(stem)) return; b++; paint(); sched(); }); }, beats[b].ms / speed); }
    stop = () => { clearTimeout(timer); clearInterval(moveT); }; paint(); sched();
  }
  /* ===== See it done as cards (5f, 17 Nov; whenever the item has `see`) =====
     Plays the item's own `see` (5f), never the steps' words. One card at a time fills the player under the question
     (SEE.1); ‹ › on its edges, a swipe, the arrow keys and the dots move between cards, the chip says "n of N" and ↻ plays
     the card again (SEE.2). On arrival a card lights its `reads` in the question (a cc-problem-q pill in its hue), plays its
     moves on the real picture (the visual model's own moves, `plays`, through the scene's replaySteps / playIds; a drawn
     picture's own actions, `picture`, one beat at a time; about 4 s at most, a long move sped up), sends its tokens to the
     picture where its moves place them, raises its fact onto the board, then shows its caption (SEE.5). Earlier facts take
     the design system's complete state and never move (SEE.13); a card's `uses` (and the find card's `build`) light them
     again. The find card flies the facts' numbers from their panels into the built answer and puts the question's own
     answer form, filled, under it (SEE.9, SEE.14). Going back shows a card at rest, in silence; reduced motion shows every
     card at rest. A `see` that fails the cards' checks (5f, SEE.24) (seeCheck) plays nothing: a short note says why. */
  /* ---- what both card players (seeCards, ccCards) build a board with ---- */
  /* every a/b in a fact, a slot or a label of the built answer is typeset top over bottom (QUESTION.37; Issues #258, #311: "7/8 3/4 2/3"
     and a part's "1/2" were drawn flat as a/b); the words round them stay as they are */
  const typeset = (e, s) => { s = String(s); const re = /(\d+)\s*\/\s*(\d+)/g; let at = 0, m;
    while ((m = re.exec(s))) { if (m.index > at) e.append(s.slice(at, m.index)); e.append($('span', { class: 'cc-fraction' }, $('span', {}, m[1]), $('span', {}, m[2]))); at = re.lastIndex; }
    if (at < s.length) e.append(s.slice(at)); return e; };
  const numEl = (n, cls) => typeset($('span', { class: cls }), String(n).trim());
  /* a fact's words fit the column they sit in, not their own box: the words' box grows with its text, and a stacked fraction
     always reaches past its own line, so measuring the words against themselves took every fraction to the floor (G4 Q834) */
  const fitWords = (el, max, min) => { const box = el.closest('.sc-wcol') || el.parentElement; let f = max; el.style.fontSize = f + 'px';
    while (f > min && (box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1 || el.scrollWidth > el.clientWidth + 1)) { f -= 1; el.style.fontSize = f + 'px'; } return f; };
  /* the facts board's slots, sized by the board's box (see-layouts.json `board`, `type`; SEE.7) */
  const fitFacts = (F, board, bh, nFacts, SL) => { const ty = (k, i) => (((SL.type || {})[k] || [])[i] ?? (i ? 18 : 40));
    const two = nFacts > SL.board.two_columns_over; board.classList.toggle('sc-two', two);
    const rowsN = two ? Math.ceil(nFacts / 2) : Math.max(1, nFacts), gapB = SL.board.gap, rowH = Math.min(SL.board.row_max, Math.floor((bh - (rowsN - 1) * gapB) / rowsN));
    board.style.gridAutoRows = rowH + 'px'; board.style.gap = gapB + 'px';
    const vk = two ? 'fact_value_two_columns' : 'fact_value', wk = two ? 'fact_words_two_columns' : 'fact_words';
    Object.values(F).forEach(x => { const frac = !!x.val.querySelector('.cc-fraction'); const vmin = Math.round(ty(vk, 1) * (frac ? 0.5 : 1)); x.val.style.fontSize = Math.round(Math.max(vmin, Math.min(ty(vk, 0), rowH * (frac ? 0.36 : 0.66)))) + 'px';
      /* a fact's value that is words ("corner to corner", G4 W101, SME 1 Dec 2026) was clipped at its box's edge. Where it would take
         more than 60% of the box beside its words, the value sits on its own line with its words whole on the line below, so the
         fact reads as a phrase ("corner to corner / through the middle"); the value shrinks only as far as it must to fit. A number
         fits beside its words at its size and is not touched. */
      x.el.classList.remove('sc-stack');
      const w = x.el.querySelector('.sc-w'), cs = getComputedStyle(x.el), inner = x.el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const fitVal = tall => { let f = parseFloat(x.val.style.fontSize); while (f > vmin && (x.val.scrollWidth > inner || (tall && x.el.scrollHeight > x.el.clientHeight + 1))) { f -= 1; x.val.style.fontSize = f + 'px'; } };
      const stack = !!w && !frac && /[A-Za-z]/.test(x.val.textContent) && x.val.scrollWidth > inner * 0.6;
      if (stack) x.el.classList.add('sc-stack');
      fitVal(false);
      if (w) fitWords(w, Math.min(ty(wk, 0), Math.round(rowH * 0.3)), ty(wk, 1));
      if (stack) fitVal(true); }); };   /* the words' line set, the value gives up what height it must */
  /* the find card's answer, built from the facts (SEE.9, SEE.14) into `ans`: factOf(id) a fact, slot(id, class, words) a number's or
     words' place in it, tintAs(el, id) in that fact's hue; `stage` the picture, for an answer that is the picture */
  const seeBuilt = (ans, build, factOf, slot, tintAs, stage) => { ans.replaceChildren(); const form = build.form, box = $('div', { class: 'sc-built', 'data-role': 'concept', 'data-form': form });
    if (form === 'fraction') box.append($('span', { class: 'cc-fraction cc-figure-value cc-hero sc-big' }, slot(build.top, 'cc-anchor sc-slot'), slot(build.bottom, 'cc-anchor sc-slot')),
      fracs(build.words ? $('span', { class: 'cc-micro sc-fw' }, String(build.words)) : $('span', { class: 'cc-micro sc-fw' }, String(factOf(build.top).words), $('br'), 'out of', $('br'), String(factOf(build.bottom).words))));   /* G4 (W711): the build's own words, where it has them, say the answer; else its facts' words joined */   /* G25: a fraction in the words is a fraction, as on the board */
    else if (form === 'value') { const s = numEl(factOf(build.of).n, 'cc-anchor sc-slot'); s.dataset.from = build.of; tintAs(s, build.of); box.append($('span', { class: 'cc-figure-value cc-hero sc-big' }, s), fracs($('span', { class: 'cc-micro sc-fw' }, String(build.words || factOf(build.of).words)))); }
    else if (form === 'parts' && it.own_chain && it.own_chain.first) { box.classList.add('sc-chain');   /* a chain's closing card is the chain, 3/5 = 6/10 = 12/20 = 24/40 (G4 Q872) */
      String(it.own_chain.first).split('=').map(x => x.trim()).filter(Boolean).forEach((f, i) => { if (i) box.append($('span', { class: 'cc-figure-value sc-chain-eq' }, '=')); box.append(fracs($('span', { class: 'cc-figure-value sc-chain-first' }, f))); });
      (build.parts || []).forEach(p => box.append($('span', { class: 'cc-figure-value sc-chain-eq' }, '='), slot(p.of, 'cc-figure-value cc-anchor sc-slot'))); }
    else if (form === 'parts') (build.parts || []).forEach(p => box.append($('div', { class: 'sc-part' }, typeset($('span', { class: 'cc-label' }), String(p.label || '')), slot(p.of, 'cc-figure-value cc-anchor sc-slot'))));
    else if (form === 'picture') {   /* G41 (p80s1-3: the cuts drawn and the 4 cards are the answer, not a number): the picture as it stands once the card's moves have
         played, copied onto the board, with the build's words (if any) under it; the facts it names (of) light as the others' do */
      const sv = stage.querySelector('svg.vm-svg') || stage.querySelector('svg'), cp = sv && window.VModels && VModels.still ? VModels.still(sv) : null;   /* the drawing's own clean copy: nothing to tap, no move's verdict (models.js still) */
      if (cp) { cp.classList.add('sc-picbuilt'); box.append($('div', { class: 'sc-picans' }, cp)); }
      if (build.words) box.append(fracs($('span', { class: 'cc-micro sc-fw' }, String(build.words)))); }
    else if (form === 'sort') (build.groups || []).forEach(g => { const lab = numEl(g.label, 'cc-figure-value cc-anchor sc-slot sc-glab'); lab.dataset.from = (g.facts || [])[0]; tintAs(lab, lab.dataset.from);
      box.append($('div', { class: 'sc-group' }, lab, $('div', { class: 'sc-items' }, ...(g.facts || []).map(id => slot(id, 'cc-chip sc-item sc-slot', true))))); });
    ans.append(box); return box; };
  /* See it done on a CC widget (wx/cc-picture.js): the frame of 5f (see-layouts.json: the card, the question, the body, the arrows, the
     dots and the replay), with Content Canvas's board in the layout's picture box and each card's words in its caption box. The board
     plays call.see_it_done, one board step per card, as the thin player did; beside it the cards' facts board, from item.see.cards, and
     on the find card the answer built from those facts (B219, B222, B223). SEE's fact checks (SEE.24) are not asked of a CC card. The question card first; › plays the next card and waits until it has played (SEE.6);
     ‹ and the dots show a card at rest (the board drawn afresh, the cards before it landed at once, in silence) */
  /* See it done's question as On your own and Step by step show it (B064, B070, B106): the same size on screen, bold and centred, in its
     band, whole: the frame is laid out at see-layouts' width (1920) where the other forms' frame is flowP.canvas (1280), so the 22 px heading
     is set at 22 x 1920 / 1280 and, if it is still too long for its band, a pixel smaller at a time down to 15 px on that same scale */
  const seeQ = (FR0, qb, cd) => { const r = FR0.width / ((flowP && Array.isArray(flowP.canvas) && flowP.canvas[0] > 0) ? flowP.canvas[0] : 1280);
    Object.assign(qEl.style, { left: (cd[0] + qb[0]) + 'px', top: (cd[1] + qb[1]) + 'px', width: qb[2] + 'px', height: 'auto', maxHeight: qb[3] + 'px' });
    let f = Math.round(22 * r); const min = Math.round(15 * r); qEl.style.fontSize = f + 'px';
    while (f > min && qEl.scrollHeight > qb[3] + 1) { f -= 1; qEl.style.fontSize = f + 'px'; }
    qEl.style.top = (cd[1] + qb[1] + Math.max(0, (qb[3] - qEl.offsetHeight) / 2)) + 'px'; };
  function ccCards() {
    const S = it.see || {}, cards = Array.isArray(S.cards) ? S.cards : [], stemS = String(it.stem || '');
    const pl = canvas.querySelector('.player'); pl.replaceChildren(); pl.className = 'player sc-host';
    qEl.classList.add('cc-problem-statement', 'sc-q'); setStem(qEl, esc(stemS));
    const alive = () => document.body.contains(canvas);
    let B = ccTo('see'); const N = B ? B.steps : 0;
    hostEl.__see = { mode: 'cards', fails: B ? [] : ['the CC board could not be drawn'], n: N, cur: -1, phase: '', cc: true };   /* read by the harnesses only */
    const card = $('div', { class: 'cc-surface sc-card', 'data-neutral': '' });
    const picBox = $('div', { class: 'sc-pic' }, stage), board = $('div', { class: 'sc-board' }), boardBox = $('div', { class: 'sc-boardbox' }, board);
    const col = $('div', { class: 'sc-col' }, boardBox), body = $('div', { class: 'sc-body sc-none' }, picBox, col);
    const chip = $('span', { class: 'cc-chip sc-chip' }), again = $('button', { class: 'cc-button sc-replay', type: 'button', 'aria-label': 'Play this card again', title: 'Play again' }, '↻');
    const cap = $('div', { class: 'sc-cap cc-body', 'aria-live': 'polite' });
    const dotBs = [$('button', { class: 'sc-dot', type: 'button', 'aria-label': 'The question' }), ...Array.from({ length: N }, (_, k) => $('button', { class: 'sc-dot', type: 'button', 'aria-label': `Card ${k + 1} of ${N}` }))], dots = $('div', { class: 'sc-dots' }, ...dotBs);
    const prevB = $('button', { class: 'cc-button sc-nav sc-prev', type: 'button', 'aria-label': 'Previous card' }, '‹'), nextB = $('button', { class: 'cc-button sc-nav sc-next', type: 'button', 'aria-label': 'Next card' }, '›');
    const flyL = $('div', { class: 'sc-fly' }), ans = $('div', { class: 'sc-ans' });
    card.append(body, flyL, chip, again, cap, dots, prevB, nextB); boardBox.append(ans); pl.append(card);
    /* the facts (SEE.5, SEE.7, SEE.11, SEE.13, SEE.16): every fact has its slot from the start and shows from its card on; as its card
       plays, its number flies there from the words it was read from, else from the picture; a fact already read turns grey, no tick.
       The find card builds its answer from them (SEE.9, SEE.14) where every place in it names a fact; else they stay up */
    const FIND = cards.findIndex(c => c && c.find), build = (FIND >= 0 && cards[FIND].build) || {}, buildIds = seeBuildIds(build), F = {};
    const tintK = (el, k) => { if (cards[k].find) el.setAttribute('data-role', 'concept'); else if (cards[k].hue) el.setAttribute('data-hue', cards[k].hue); return el; };
    cards.forEach((c, k) => seeFacts(c).forEach((f, i) => { const id = String(f.id || `${k}.${i}`), val = numEl(f.n, 'cc-figure-value sc-n');
      const el = tintK($('div', { class: 'cc-surface sc-fact sc-wait', 'data-fact': id }, val, $('span', { class: 'sc-wcol' }, fracs($('span', { class: 'cc-label sc-w' }, String(f.words))))), k);
      board.append(el); F[id] = { el, val, k, f }; }));
    const nFacts = Object.keys(F).length, builds = ['fraction', 'value', 'parts'].includes(build.form) && buildIds.length > 0 && buildIds.every(id => F[id]);
    ans.dataset.form = builds ? build.form : ''; if (nFacts > 3) body.classList.add('sc-many'); if (nFacts) body.classList.remove('sc-none');
    if (!B) { cap.textContent = 'This question’s See it done cannot be drawn.'; return; }
    /* the layout: see-layouts.json's `choose`, read as seeCards reads it, for what a CC question can be (its answer parts' types, its options' words) */
    const SL = window.__SEE_LAYOUTS || null, V2 = () => !!SL && canvas.classList.contains('sc-v2');
    const FAM = (() => { if (/^[A-E]$/.test(String(S.layout || ''))) return S.layout; const types = OWN.map(x => x && x.type).filter(Boolean);
      const labels = x => ((x && x.options) || it.options || []).map(o => String(Array.isArray(o) ? o[0] : (o && o.text) || o));
      for (const r of (SL && SL.choose) || []) {
        if (r.all_parts_in && types.length && types.every(t => r.all_parts_in.includes(t))) return r.layout;
        if (r.parts_min && OWN.length >= r.parts_min) return r.layout;
        if (r.any_part_in && types.some(t => r.any_part_in.includes(t))) return r.layout;
        if (r.options_max_chars && OWN.length === 1) { const L0 = labels(OWN[0]); if (L0.length && L0.every(t => t.length <= r.options_max_chars)) return r.layout; }
        if (r.otherwise) return r.layout; }
      return 'C'; })();
    canvas.classList.add('sc-fam-' + FAM); hostEl.__see.fam = FAM;
    const place = (el, r) => { if (!r) { el.style.visibility = 'hidden'; return; } Object.assign(el.style, { position: 'absolute', left: r[0] + 'px', top: r[1] + 'px', width: r[2] + 'px', height: r[3] + 'px', visibility: '' }); };
    const plan = () => { if (!V2()) return; const FR0 = SL.frame, LY = SL.layouts[FAM], cd = FR0.card, qb = FR0.question, bd = FR0.body;
      Object.assign(pl.style, { left: cd[0] + 'px', top: cd[1] + 'px', width: cd[2] + 'px', height: cd[3] + 'px' });
      seeQ(FR0, qb, cd);
      Object.assign(body.style, { left: bd[0] + 'px', top: bd[1] + 'px', width: bd[2] + 'px', height: bd[3] + 'px' });
      [prevB, nextB].forEach(b => Object.assign(b.style, { top: FR0.nav.centre_y + 'px', minWidth: FR0.nav.size + 'px', minHeight: FR0.nav.size + 'px', marginTop: -FR0.nav.size / 2 + 'px' }));
      prevB.style.left = FR0.nav.inset + 'px'; nextB.style.right = FR0.nav.inset + 'px';
      /* an `explore` card's pictures stand side by side with no board beside them: they take the whole width over the caption */
      let pr = LY.boxes.pic, cr = LY.boxes.cap; const br = LY.boxes.board;
      if (window.WXExplore && (cards[Math.max(0, +card.dataset.card || 0)] || {}).explore) { const w = br[0] + br[2] - pr[0]; pr = [pr[0], pr[1], w, cr[1] - pr[1] - 16]; cr = [pr[0], cr[1], w, cr[3]]; }
      /* the last card with its "What this question taught" box takes the board's room over the caption, where the board has nothing on it */
      if (cap.querySelector('.learned') && !board.textContent.trim() && br && cr) cr = [cr[0], br[1], cr[2], cr[1] + cr[3] - br[1]];
      cap.classList.toggle('sc-taught', !!cap.querySelector('.learned'));
      col.append(cap); place(picBox, pr); place(boardBox, br); place(cap, cr);
      if (nFacts) { if (pr[2] > LY.boxes.pic[2]) boardBox.style.visibility = 'hidden'; else fitFacts(F, board, br[3], nFacts, SL); }
      if (chip.parentNode !== dots) { dots.append(chip); dots.prepend(again); }
      const ty = (SL.type || {}).caption || [48, 28]; cap.style.fontSize = ty[0] + 'px'; let f = ty[0]; while (f > ty[1] && cap.scrollHeight > cap.clientHeight + 1) { f -= 1; cap.style.fontSize = f + 'px'; } };
    plan();
    const glow = on => { if (on && cur < N - 1) nextB.setAttribute('data-state', 'attention'); else nextB.removeAttribute('data-state'); };
    const FST = opts && opts.flowState;
    const flowEnd = () => { if (!FST || pl.querySelector('.sc-flow-end')) return;
      const again2 = (f, st) => () => { const c = hostEl.__p2inner; if (c) c(); const o = { ...opts }; if (st) o.flowState = st; else delete o.flowState; if (opts.onForm) opts.onForm(f); hostEl.__p2inner = mount(hostEl, it, f, o); };
      const left = Math.max(0, (FST.tries || 3) - (FST.wrong || 0)), tryAgain = !FST.solved && left > 0;
      const acts = opts.flow && opts.flow.ladder && !FST.solved ? [['Now you try', again2('own', { ...FST, finalTry: true }), 'primary']]
        : [tryAgain ? ['Try it again', again2('own', FST), 'primary'] : opts.onNext ? ['Next question', () => opts.onNext(), 'primary'] : null,
        ['Watch again', again2('see', FST), 'secondary']].filter(Boolean);
      pl.append($('div', { class: 'sc-flow-end' }, $('span', { class: 'cc-body' }, (answerLine(it) ? answerLine(it) + ' ' : '') + (tryAgain || (opts.flow && opts.flow.ladder && !FST.solved) ? 'That is how it is done. Now you try it.' : 'That is how it is done.')),
        ...acts.map(([t, fn, k]) => { const b = $('button', { class: 'cc-button sc-flow-btn', type: 'button', 'data-kind': k }, t); b.addEventListener('click', fn); return b; }))); };
    let cur = -1, gen = 0, at = -1;   /* at: the last card the board has played (NaN: unknown, a play cut short) */
    /* a card with `explore` (wx/explore.js; G4 Q28) shows those pictures in place of the board; the question card shows the first card's, at rest */
    let xc = null; const xdrop = () => { if (xc) { xc.destroy(); xc = null; } };
    /* the question's words each card reads are lit as it starts, the cards before turning used: the same spans and classes as seeCards
       paints below (SEE.10; B221: the CC cards lit no word). Only colour and highlight change, so the question never reflows */
    const spans = cards.map((c, k) => ({ k, r: typeof c.reads === 'string' ? c.reads : '' })).filter(x => x.r && stemS.includes(x.r)).map(x => ({ k: x.k, a: stemS.indexOf(x.r), b: stemS.indexOf(x.r) + x.r.length })).sort((x, y) => x.a - y.a);
    const hueOf = k => (cards[k].find ? 'data-role="concept"' : cards[k].hue ? `data-hue="${escA(cards[k].hue)}"` : '');
    const paintStem = at2 => { if (!spans.length) return; let h = '', i = 0;
      spans.forEach(x => { if (x.a < i) return; h += esc(stemS.slice(i, x.a)); h += `<span class="sc-read${x.k < at2 ? ' cc-anchor sc-used' : x.k === at2 ? ' cc-problem-q' : ''}" ${x.k <= at2 ? hueOf(x.k) : ''}>${esc(stemS.slice(x.a, x.b))}</span>`; i = x.b; });
      setStem(qEl, h + esc(stemS.slice(i))); };
    /* a card's caption in its two halves (SEE.15; B221, B236): the words before the ':' (else the last ',') type in as the move starts,
       the rest, what the card concludes, comes once the picture has moved; with neither, the whole comes after the move. Content Canvas
       types them (typeIn, a word at a time); a card at rest, and reduced motion, show the caption whole */
    const still = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const typed = els => { const C = window.ContentCanvas; return C && C.typeIn && els.length ? C.typeIn(els, { sound: false }) : null; };
    const words = el => { const out = []; [...el.childNodes].forEach(n => { if (n.nodeType !== 3) { out.push(n); return; }
      const f = document.createDocumentFragment(); n.data.split(/(\s+)/).forEach(t => { if (!t) return; if (/^\s+$/.test(t)) { f.append(t); return; } const w = $('span', { class: 'sc-word' }, t); out.push(w); f.append(w); }); n.replaceWith(f); }); return out; };
    let lead = null, tail = null;   /* what the card types as its move starts, and what it still has to show once the move has played */
    const say = (k, play) => { const s = k < 0 ? '' : String((cards[k] || {}).say || '').trim(), c1 = s.indexOf(':'), at = c1 >= 0 ? c1 + 1 : s.lastIndexOf(',') + 1, split = at > 0 && at < s.length;
      lead = tail = null; cap.replaceChildren(); if (!s) return;
      const head = $('span', { class: 'sc-head' }), end = $('span', { class: 'sc-tail' });
      if (split) { head.textContent = s.slice(0, at); end.textContent = s.slice(at).trim(); } else end.textContent = s;
      const w = $('span', { class: 'sc-capin' }); w.append(...(split ? [head, ' ', end] : [end])); cap.append(w); tex(cap);
      /* the last card's words are the final answer (B012, issue log F15, G4 Q11): they sit on Content Canvas's highlight surface (its .cc-hl,
         the look is Content Canvas's); Books only says which words are the answer */
      let fin = null; if (k === N - 1) { fin = $('span', { class: 'sc-final' }); fin.append(...w.childNodes); w.append(fin); }
      if (!play || still()) { if (fin) fin.classList.add('cc-hl'); return; }
      end.style.visibility = 'hidden'; if (fin && !split) fin.style.visibility = 'hidden';
      if (split) { head.style.visibility = 'hidden'; lead = () => { lead = null; head.style.visibility = ''; return typed(words(head)); }; }
      tail = () => { tail = null; end.style.visibility = ''; if (fin) { fin.style.visibility = ''; fin.classList.add('cc-hl'); } return typed(words(end)); }; };
    const inCard = r => { const c = card.getBoundingClientRect(), z = (c.width / card.offsetWidth) || 1; return { x: (r.left - c.left) / z, y: (r.top - c.top) / z, w: r.width / z, h: r.height / z }; };
    /* a number the words give flies out of those words; one read off the picture out of its own number there, else out of the picture */
    /* a value with no number in it (a verdict, "no", "yes") is no number read off the picture (SEE.16 flies numbers only), and a word never
       stands over the picture (SEE.17): it shows in its slot where it lands, never flown from the middle of the picture (13 Dec 2026, G4 Q81:
       "no" was drawn big inside the square's second strip before it left for its slot). -> null: no flight */
    const originOf = (k, f) => { const n = String(f.n).trim(); if (!/\d/.test(n)) return null; const whole = new RegExp('(^|[^0-9/])' + n.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&') + '($|[^0-9/])');
      if (/\d/.test(n) && whole.test(String(cards[k].reads || ''))) { const sp = qEl.querySelector('.sc-read.cc-problem-q'); if (sp) return sp.getBoundingClientRect(); }
      const t = [...stage.querySelectorAll('svg text')].reverse().find(e => e.textContent.trim() === n && e.getBoundingClientRect().width);
      return (t || stage.querySelector('svg') || picBox).getBoundingClientRect(); };
    /* one number's flight from `from` (a screen rect) into its place `to`, which shows when it lands */
    const flight = async (from, to, k) => { if (!from) { to.style.opacity = ''; return; } const a = inCard(from), b = inCard(to.getBoundingClientRect());
      if (a.w > 0 && b.w > 0) { const gh = tintK(to.cloneNode(true), k), x = a.x + a.w / 2 - b.w / 2, y = a.y + a.h / 2 - b.h / 2; gh.classList.add('sc-ghost');
        Object.assign(gh.style, { opacity: '1', left: x + 'px', top: y + 'px', width: b.w + 'px', height: b.h + 'px', fontSize: getComputedStyle(to).fontSize }); flyL.append(gh);
        if (window.ContentCanvas && ContentCanvas.send) await Promise.resolve().then(() => ContentCanvas.send(gh, { by: [b.x - x, b.y - y], sound: false })).catch(() => {}); gh.remove(); }   /* Content Canvas's own move */
      to.style.opacity = ''; };
    /* an answer of many parts (three blanks, G4 Q14) is made smaller until it stands inside the board's box, clear of the caption */
    const answer = () => { const box = seeBuilt(ans, build, id => F[id].f, (id, cls, w) => tintK(typeset($('span', { class: cls, 'data-from': id }), String(w ? F[id].f.words : F[id].f.n).trim()), F[id].k), (el, id) => tintK(el, F[id].k), stage);
      const h = box.offsetHeight, H = ans.clientHeight; if (H && h > H) box.style.zoom = (H / h).toFixed(3); return box; };
    /* the board as card k finds it (shown false: its own fact, or the built answer, still to come) or leaves it */
    const paintFacts = (k, shown) => { flyL.replaceChildren(); ans.replaceChildren(); const made = builds && k === FIND && shown;
      Object.entries(F).forEach(([id, x]) => { x.val.style.opacity = ''; x.el.classList.toggle('sc-wait', !(x.k < k || (x.k === k && shown))); x.el.classList.toggle('sc-gone', made);
        const used = k >= 0 && ((cards[k].uses || []).includes(id) || (k === FIND && buildIds.includes(id)));
        if (x.k < k && !used) x.el.setAttribute('data-state', 'complete'); else x.el.removeAttribute('data-state'); });
      if (made) answer(); };
    const arrive = async (k, mine) => {
      if (builds && k === FIND) { const from = {}; Object.entries(F).forEach(([id, x]) => { from[id] = x.val.getBoundingClientRect(); });
        const slots = [...answer().querySelectorAll('.sc-slot')]; Object.values(F).forEach(x => x.el.classList.add('sc-gone')); if (still()) return;
        slots.forEach(el => { el.style.opacity = '0'; }); await Promise.all(slots.map(el => flight(from[el.dataset.from], el, F[el.dataset.from].k))); return; }
      for (const x of Object.values(F)) { if (x.k !== k) continue; x.el.classList.remove('sc-wait'); if (still()) continue;
        x.val.style.opacity = '0'; await flight(originOf(k, x.f), x.val, k); if (!mine()) return; } };
    const chrome = (k, play) => { card.dataset.card = String(k); paintStem(k); chip.textContent = k < 0 ? 'Question' : `${k + 1} of ${N}`; say(k, play);
      /* then what the question taught, in its box, under the answer (STEP.42; B246: See it done on a CC question showed none) */
      if (k >= 0 && k === N - 1) { const ln = learnedNote(it); if (ln) { tex(ln); cap.append(ln); } }
      /* the caption is sized with the highlight the final answer ends on, so it still fits when that comes */
      const fin = cap.querySelector('.sc-final'), lit0 = fin && fin.classList.contains('cc-hl'); if (fin) fin.classList.add('cc-hl'); plan(); if (fin && !lit0) fin.classList.remove('cc-hl');
      dotBs.forEach((d, i) => { d.className = 'sc-dot' + (i === k + 1 ? ' on' : i < k + 1 ? ' done' : ''); if (i === k + 1) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
      prevB.disabled = k <= -1; };
    /* card k: played on the board as it stands (the card after the one shown), else the board drawn afresh with the cards up to k landed */
    const show = async (k, play) => { const g = ++gen, mine = () => g === gen && alive(); cur = k; Object.assign(hostEl.__see, { cur: k, phase: play ? 'playing' : 'resting' });
      chrome(k, play && k >= 0); paintFacts(k, !(play && k >= 0)); glow(false); nextB.disabled = true;
      const upTo = play ? k - 1 : k;   /* the cards landed before this one plays (or, at rest, with it) */
      let xs = window.WXExplore && (cards[Math.max(0, k)] || {}).explore; xdrop();
      if (xs && xs.cards && k < 0) xs = { cards: true, views: [{ whole: true }] };   /* nothing is marked on the question card */
      else if (xs && xs.views && k < 0) xs = { start: xs.views };   /* nor parted: whole with its lines, as the question draws it */
      let led = null;
      if (xs) { if (lead) led = lead(); xc = WXExplore.open(xs, { call: CCQ.call, item: it, stage, live, follow: followTheme, still: !play,
        cards: [].concat(it.respond || [])[0] && [].concat(it.respond)[0].options }); await xc.done; if (!mine()) return; }
      else { if (at !== upTo) { const was = at; at = NaN; if (!(was <= upTo)) { B = ccTo('see'); if (!B) return; at = -1; } else at = was;
        for (let j = at + 1; j <= upTo; j++) { at = NaN; await B.card(j, true); if (!mine()) return; at = j; } }
      if (play && k >= 0) { at = NaN; if (lead) led = lead(); await B.card(k, false); if (!mine()) return; at = k; } }
      if (lead) led = lead(); await led; if (!mine()) return;
      if (play && k >= 0) { await arrive(k, mine); if (!mine()) return; }   /* the fact comes onto the board, then the caption's second half (SEE.15) */
      if (tail) { await tail(); if (!mine()) return; }   /* Next calls only once the words are in (SEE.6) */
      hostEl.__see.phase = 'rest'; nextB.disabled = cur >= N - 1; glow(true); if (cur >= N - 1) flowEnd(); };
    const to = (k, play) => { if (k < -1 || k >= N) return; show(k, play); };
    prevB.onclick = () => to(cur - 1, false); nextB.onclick = () => to(cur + 1, true); again.onclick = () => { if (cur >= 0) { at = NaN; show(cur, true).catch(() => {}); } };
    dotBs.forEach((d, i) => { d.onclick = () => { if (i - 1 > cur && nextB.disabled) return; if (i - 1 !== cur) to(i - 1, i - 1 > cur); }; });
    const onKey = e => { if (!alive() || e.defaultPrevented) return; if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (!nextB.disabled) to(cur + 1, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); to(cur - 1, false); } };
    document.addEventListener('keydown', onKey);
    { const was = stop; stop = () => { gen++; xdrop(); document.removeEventListener('keydown', onKey); if (ccB) { ccB.destroy(); ccB = null; } was(); }; }
    const mo = new MutationObserver(() => plan()); mo.observe(canvas, { attributes: true, attributeFilter: ['class'] });
    show(-1, false);
  }
  function seeCards() {
    if (CCQ) return ccCards();
    const S = it.see, cards = S && Array.isArray(S.cards) ? S.cards : [], N = cards.length, stemS = String(it.stem || '');
    const P1080 = true;   /* the frame's player behaviour (4c): kept as a name for the lines below */
    const fails = S ? seeCheck(it).filter(m => !(flowP && flowP.ladder && /^check 7:/.test(m))) : ['this question has no see yet (5f)'];   /* EXPERIMENT, the ladder: the steps are the child's actions, so the cards' moves need not be some step's moves (check 7 skipped) */
    const pl = canvas.querySelector('.player'); pl.replaceChildren(); pl.className = 'player sc-host';
    qEl.classList.add('cc-problem-statement', 'sc-q');
    hostEl.__see = { mode: 'cards', fails, n: N, cur: -1, phase: '' };   /* read by the preview's harness only */
    if (fails.length) { setStem(qEl, esc(stemS)); notServed(it, 'see', 'picture', 'its cards do not pass the 5f checks: ' + fails.slice(0, 3).join('; '));
      /* the picture with its working: each step's words and reason, then the answer line, beside the picture at rest */
      const work = (it.steps || []).filter(x => x && x.ask).map(x => $('li', {}, txt('span', x.ask, 'sc-w-ask'), x.reason ? txt('div', x.reason, 'because') : ''));
      pl.append($('div', { class: 'cc-surface sc-card sc-refused sc-working', 'data-neutral': '' }, work.length ? $('ol', { class: 'cc-body' }, ...work) : '', txt('div', soLine(it), 'final')));
      if (vf) vmP = vmScene(pl.appendChild($('div', { class: 'sc-working-pic' })), vf);
      if (window.console) console.warn('See it done (cards) refused', it.item_id, fails); return; }
    const wait = ms => new Promise(r => setTimeout(r, ms)), alive = () => document.body.contains(canvas);
    const rate = r => { if (window.VMoves && VMoves.rate) VMoves.rate(r); };
    const REDUCED = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const cs0 = getComputedStyle(canvas), tokMs = (k, fb) => { const v = parseFloat(cs0.getPropertyValue(k)); return v > 0 ? v : fb; };
    const HOLD = tokMs('--cc-hold', 1800), ENTER = tokMs('--cc-enter', 340), MORPH = tokMs('--cc-morph', 600), BEAT = tokMs('--cc-beat', 450), STAG = tokMs('--cc-stagger', 70), RISE = tokMs('--cc-card-rise', 28);
    const EASE = cs0.getPropertyValue('--cc-ease-move').trim() || 'cubic-bezier(.65,0,.35,1)', EASE_OUT = cs0.getPropertyValue('--cc-ease-out').trim() || 'cubic-bezier(.33,1,.68,1)';
    const tint = (el, k) => { el.removeAttribute('data-hue'); el.removeAttribute('data-role'); if (k == null || !cards[k]) return el; if (cards[k].find) el.setAttribute('data-role', 'concept'); else el.setAttribute('data-hue', cards[k].hue); return el; };
    const hueAttr = k => (cards[k].find ? 'data-role="concept"' : `data-hue="${escA(cards[k].hue)}"`);
    const FIND = N - 1, build = cards[FIND].build || {}, buildIds = seeBuildIds(build);
    const owner = {}; cards.forEach((c, k) => seeFacts(c).forEach(f => { owner[f.id] = k; }));
    const factOf = id => seeFacts(cards[owner[id]]).find(f => f.id === id), nFacts = Object.keys(owner).length;
    const mvOf = k => [].concat(cards[k].plays || []).map(String);
    const anyOpen = cards.some((c, k) => mvOf(k).includes('open')), opened = k => !anyOpen || cards.slice(0, k + 1).some((c, j) => mvOf(j).includes('open'));
    const lit = (id, k) => (cards[k].uses || []).includes(id) || (k === FIND && buildIds.includes(id));
    /* tokens (SEE.12): shown with their fact, then sent to the picture by the first later card that uses that fact */
    const sends = {}; cards.forEach((c, k) => { const f0 = seeFacts(c)[0]; if (!f0 || !Array.isArray(c.tokens) || !c.tokens.length) return;
      const j = cards.findIndex((d, x) => x > k && (d.uses || []).includes(f0.id)); if (j > 0) sends[j] = { k, id: f0.id, tokens: c.tokens.map(String) }; });
    const sentAt = id => { const e = Object.entries(sends).find(([, v]) => v.id === id); return e ? +e[0] : Infinity; };
    /* ---- the frame (SEE.1, SEE.2, SEE.3) ---- */
    const many = nFacts > 3, card = $('div', { class: 'cc-surface sc-card', 'data-neutral': '' });
    const picBox = $('div', { class: 'sc-pic' }, stage), board = $('div', { class: 'sc-board' }), ans = $('div', { class: 'sc-ans', 'data-form': build.form || '' });
    const boardBox = $('div', { class: 'sc-boardbox' }, board, ans);   /* the board's space: a slot for every fact, and the answer over it on the find card */
    const col = $('div', { class: 'sc-col' }, boardBox);   /* wide: the board and, under it, the caption; the picture beside them takes the card's height */
    const body = $('div', { class: 'sc-body' + (many ? ' sc-many' : '') + ` sc-${build.form || 'none'}` }, picBox, col);
    const tokL = $('div', { class: 'sc-tokens', 'aria-hidden': 'true' }), flyL = $('div', { class: 'sc-fly', 'aria-hidden': 'true' });
    const chip = $('span', { class: 'cc-chip sc-chip' }), again = $('button', { class: 'cc-button sc-replay', type: 'button', 'aria-label': 'Play this card again', title: 'Play again' }, '↻');
    const cap = $('div', { class: 'sc-cap cc-body', 'aria-live': 'polite' });
    /* the question card comes first (SEE.4): its own dot, then one per card; dot i is card i - 1 */
    const dotBs = [$('button', { class: 'sc-dot', type: 'button', 'aria-label': 'The question' }), ...cards.map((c, k) => $('button', { class: 'sc-dot', type: 'button', 'aria-label': `Card ${k + 1} of ${N}` }))], dots = $('div', { class: 'sc-dots' }, ...dotBs);
    const prevB = $('button', { class: 'cc-button sc-nav sc-prev', type: 'button', 'aria-label': 'Previous card' }, '‹'), nextB = $('button', { class: 'cc-button sc-nav sc-next', type: 'button', 'aria-label': 'Next card' }, '›');
    const foot = $('div', { class: 'sc-foot', hidden: '' });
    const qstem = $('div', { class: 'cc-statement sc-qstem', hidden: '' });
    /* reached from On your own or Step by step (the flow, opts.flowState): after the last card, the flow's own close, as before
       (Try it again while tries are left, else Next question; Watch again), each mounting the player again in this host */
    const FST = opts && opts.flowState;
    const flowEnd = () => { if (!FST || pl.querySelector('.sc-flow-end')) return;
      const again = (f, st) => () => { const c = hostEl.__p2inner; if (c) c(); const o = { ...opts }; if (st) o.flowState = st; else delete o.flowState; if (opts.onForm) opts.onForm(f); hostEl.__p2inner = mount(hostEl, it, f, o); };
      const left = Math.max(0, (FST.tries || 3) - (FST.wrong || 0)), tryAgain = !FST.solved && left > 0;
      const acts = opts.flow && opts.flow.ladder && !FST.solved ? [['Now you try', again('own', { ...FST, finalTry: true }), 'primary']]   /* EXPERIMENT, the ladder: one more try, no watching again */
        : [tryAgain ? ['Try it again', again('own', FST), 'primary'] : opts.onNext ? ['Next question', () => opts.onNext(), 'primary'] : null,
        ['Watch again', again('see', FST), 'secondary']].filter(Boolean);
      pl.append($('div', { class: 'sc-flow-end' }, $('span', { class: 'cc-body' }, (answerLine(it) ? answerLine(it) + ' ' : '') + (tryAgain || (opts.flow && opts.flow.ladder && !FST.solved) ? 'That is how it is done. Now you try it.' : 'That is how it is done.')),
        ...acts.map(([t, fn, k]) => { const b = $('button', { class: 'cc-button sc-flow-btn', type: 'button', 'data-kind': k }, t); b.addEventListener('click', fn); return b; }))); };   /* the question card's own stem, read in the card (SEE.4) */
    setStem(qstem, esc(stemS)); let qstemOn = false;   /* the question's own form, filled, in a row of its own across the card's foot (SEE.9) */
    picBox.append(tokL); card.append(body, qstem, flyL, foot, chip, again, cap, dots, prevB, nextB); pl.append(card);
    /* the facts, made once; each shown from its card on, in the order found (SEE.13) */
    const F = {};
    cards.forEach((c, k) => seeFacts(c).forEach((f, i) => { const val = numEl(f.n, 'cc-figure-value sc-n');
      const wcol = $('span', { class: 'sc-wcol' }, fracs($('span', { class: 'cc-label sc-w' }, String(f.words)))), el = tint($('div', { class: 'cc-surface sc-fact', 'data-fact': f.id }, val, wcol), k);
      let ppl = null; if (i === 0 && Array.isArray(c.tokens) && c.tokens.length) { ppl = $('span', { class: 'sc-ppl' }, ...c.tokens.map(t => tint($('i', {}, String(t)), k))); wcol.append(ppl); }   /* tokens under the words: the board stays narrow */
      el.classList.add('sc-wait'); board.append(el); F[f.id] = { el, val, k, f, ppl }; }));   /* every fact has its slot from the start (SEE.7); it shows when its card brings it */
    /* ---- the question: each card's words, lit as they are read (SEE.10) ---- */
    const spans = cards.map((c, k) => ({ k, r: typeof c.reads === 'string' ? c.reads : '' })).filter(s => s.r && stemS.includes(s.r)).map(s => ({ k: s.k, a: stemS.indexOf(s.r), b: stemS.indexOf(s.r) + s.r.length })).sort((x, y) => x.a - y.a);
    /* the question keeps one height (SEE.7): every read phrase is a span in every state, and lighting one changes only its colour and
       its highlight (no padding, no weight), so the text never reflows and the card never moves */
    const paintStem = cur => { let h = '', at = 0;
      spans.forEach(s => { h += esc(stemS.slice(at, s.a)); const t = esc(stemS.slice(s.a, s.b));
        h += `<span class="sc-read${s.k < cur ? ' cc-anchor sc-used' : s.k === cur ? ' cc-problem-q' : ''}" ${s.k <= cur ? hueAttr(s.k) : ''}>${t}</span>`; at = s.b; });
      setStem(qEl, h + esc(stemS.slice(at))); };
    /* ---- the picture: the visual model's own moves, or the drawn picture's own actions; never a second renderer ---- */
    /* the picture the cards play on is `steps_figure` where the item has one, else `figure` (SEE.4) */
    const cpic = it.steps_figure || it.figure; if (vf && cpic && cpic.kind !== 'vm') { vf = null; vmP = null; live.innerHTML = ''; }
    const fig = !vf ? cpic : null, drawn = fig && fig.svg_markup ? fig.svg_markup : null;
    if (!vf && !fig) body.classList.add('sc-nopic');
    else if (!vf && !drawn) { live.innerHTML = picture(it, 0, true); live.hidden = false; }   /* a built-in scene with no actions to play */
    const shapeD = drawn ? [...drawn.matchAll(/<path\b[^>]*?\sd="([^"]+)"/g)].map(m => m[1]) : [];
    const markOf = a => { if (a.do !== 'label') return actSvg(a); return actSvg({ ...a, color: '' }).replace(/fill="currentColor"/, 'style="fill:var(--cc-text)"'); };   /* a number the card writes takes its hue */
    const lightSvg = k => [].concat(cards[k].light || []).map(x => (typeof x === 'number' ? shapeD[x] : typeof x === 'string' ? x : null)).filter(Boolean)
      .map(d => `<path d="${escA(d)}" class="sc-light" style="fill:none;stroke:var(--cc-base);stroke-width:var(--cc-emphasis-stroke);stroke-linejoin:round"/>`).join('');
    /* a drawn card's beats: the words' light, its focus actions together, then each other action (SEE.22) */
    const beatsOf = k => { const acts = cards[k].picture || [], B = []; if (lightSvg(k)) B.push({ light: true });
      const foc = acts.filter(a => a.focus); if (foc.length) B.push({ acts: foc }); acts.filter(a => !a.focus).forEach(a => B.push({ acts: [a] })); return B; };
    const drawAt = (k, nb = Infinity) => { if (!drawn) return; let add = '';
      for (let j = 0; j <= k && j < N; j++) {
        if (j < k) { const keep = (cards[j].picture || []).filter(a => !a.focus); if (keep.length) add += `<g ${hueAttr(j)}>${keep.map(markOf).join('')}</g>`; continue; }
        const B = beatsOf(j).slice(0, nb); let g = '';
        B.forEach((be, i) => { const s = be.light ? lightSvg(j) : be.acts.map(markOf).join(''); g += i === B.length - 1 && nb !== Infinity ? `<g class="sc-enter">${s}</g>` : s; });
        if (g) add += `<g ${hueAttr(j)}>${g}</g>`; }
      live.innerHTML = themePic(drawn.replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height|class)="[^"]*"/g, '')} class="fig">`).replace(/<\/svg>\s*$/, add + '</svg>'));
      live.hidden = false; scrubV.hidden = true; };
    const playDrawn = (k, g) => { const B = beatsOf(k); if (!B.length) { drawAt(k); return Promise.resolve(); }
      const step = Math.min(700, 3600 / B.length); let p = Promise.resolve();
      for (let nb = 1; nb <= B.length; nb++) p = p.then(() => { if (g !== gen) return null; drawAt(k, nb); return wait(step); });
      return p.then(() => { if (g === gen) drawAt(k); }); };
    /* what the picture shows, in its own units: measured once, on the picture as the last card leaves it, to fix its frame */
    const visBox = svg => visBoxOf(svg);
    const keepOf = sc => { const sid = new Set(sc.api.order()); return id => id !== 'open' && (/^[a-z]+:./.test(id) || sid.has(id) || !!(sc.api.knows && sc.api.knows(id))); };
    const openIdx = sc => sc.api.order().indexOf('open');
    /* the picture as card k leaves it, reached in silence (k = -1: as the question opens, empty when a card opens it, SEE.10) */
    const spotCard = k => spot(k >= 0 && k < FIND ? spotOf(cards[k]) : null);   /* KIT.26: the card's figure as a step's (spotOf); the finding card shows every figure */
    const vmRestAt = k => !vmP ? Promise.resolve() : (spotCard(k), vmP).then(sc => { if (!sc) return null; if (sc.api.stepNo) sc.api.stepNo(k >= 0 ? k + 1 : null, k >= 0 ? mvOf(k) : []);   /* the screen reader's caption: the card, by what its moves do (Issues #360) */
      if (k < 0 || !opened(k)) return anyOpen && openIdx(sc) >= 0 ? sc.api.goTo(openIdx(sc), false) : sc.api.replaySteps([[]]);
      const keep = keepOf(sc), lists = []; for (let j = 0; j <= k; j++) lists.push(mvOf(j).filter(keep)); return sc.api.replaySteps([...lists, []]); }).then(vmGated).catch(() => {});
    /* one list of card k's moves, seen moving: the first from the picture as the cards before leave it, the rest on as it stands */
    const vmPlayList = (k, list, first) => !vmP ? Promise.resolve() : (spotCard(k), vmP).then(sc => vmBudget('card ' + (k + 1), () => vmPlayList0(sc, k, list, first)));   /* KIT.120: a card's moves are a play of their own */
    const vmPlayList0 = (sc, k, list, first) => { if (!sc) return null; if (first && sc.api.stepNo) sc.api.stepNo(k + 1, mvOf(k)); const keep = keepOf(sc), now = list.filter(keep);
      if (!first) return now.length ? sc.api.playIds(now) : null;
      if (list.includes('open') && openIdx(sc) >= 0) { stage.style.visibility = ''; return sc.api.goTo(openIdx(sc), true).then(() => (now.length ? sc.api.playIds(now) : null)); }
      if (!opened(k)) return sc.api.goTo(Math.max(0, openIdx(sc)), false);
      const lists = []; for (let j = 0; j < k; j++) lists.push(mvOf(j).filter(keep)); return sc.api.replaySteps([...lists, now]); };
    /* about 4 s a card (SEE.5): a long move (fifteen shells dealt one by one) is sped up as it goes */
    const pace = r0 => { rate(r0); const t1 = setTimeout(() => rate(r0 * 2.5), 2000), t2 = setTimeout(() => rate(r0 * 6), 3200); return () => { clearTimeout(t1); clearTimeout(t2); rate(1); }; };
    const settle = (p, ms = 7000) => Promise.race([Promise.resolve(p).catch(() => {}), wait(ms)]);
    /* a repeat card (SD.21): its moves split by the thing they act on (cut:B … write:B, then C …), one run per fact */
    const runsOf = k => { const mv = mvOf(k), fs = seeFacts(cards[k]);
      if (fs.length > 1) { const by = []; mv.forEach(m => { const t = (m.match(/:(.+)$/) || [])[1] || '', last = by[by.length - 1]; if (last && last.t === t) last.m.push(m); else by.push({ t, m: [m] }); });
        if (by.length === fs.length && by.every(b => b.t)) return by.map(b => b.m); }
      return [mv]; };
    /* ---- placing: card px from the screen (the canvas is scaled as a slide is) ---- */
    const kOf = () => { const r = card.getBoundingClientRect(); return (r.width / card.offsetWidth) || 1; };
    const inBox = (el, r) => { const c = el.getBoundingClientRect(), s = kOf(); return { x: (r.left - c.left) / s, y: (r.top - c.top) / s, w: r.width / s, h: r.height / s }; };
    const inCard = r => inBox(card, r), inPic = r => inBox(picBox, r);
    /* ---- the layout, planned once from all the cards (SEE.7): the picture's box, the board's space (a slot per fact, room for the
       answer) and, where the question's own form will show, the foot row; the picture and the board centred together as they are
       at the end. Nothing changes size or place from the first card to the last; only what arrives moves. ---- */
    const GAP = 20, MINW = 160, MINH = 150, FOOT = { wide: 48, narrow: 100 };
    const sortInOwn = build.form === 'sort' && OWN.length > 0 && !ownOnPic;
    /* the answer is shown once (SEE.14): the form shows only what the built answer does not already say; boxes that only hold the
       answer's numbers (a keypad, fraction boxes, labelled boxes) repeat it and are left out, picks marked are kept */
    /* the question's own answer form is part of the question (SEE.4): seen, not tappable, from the question card on, in the foot row;
       the last card marks or fills that same form (SEE.9). A sort's form is too tall for the row and sits in the board's space */
    /* SEE.4, SEE.9 (1.16, Admin 24 Nov on M09: "why is the answer box where they have to enter the number carried through the
       solution? its a mistake"): no box the child types into on any card; choices show, and a picked one is marked */
    const TYPED_IN = ['numpad', 'fraction_pad', 'keypad', 'several', 'numeric', 'blanks', 'fill', 'fraction', 'blank', 'inputs', 'open', 'text'];
    const typedOnly = OWN.length > 0 && OWN.every(x => x && TYPED_IN.includes(x.type));
    const footNeeded = OWN.length > 0 && !ownOnPic && !sortInOwn && !typedOnly;
    const anyTokens = Object.keys(sends).length > 0;
    let frameA = 1.3;
    /* ---- the 1920 x 1080 frame (4c, "See it done's frame"; 5f): every box, text size and timing is read from see-layouts.json, and the
       layout is chosen from the question with that file's `choose` list, as qsandbox/form_gen/see_layout.py chooses it.
       A the answer is made on the picture · B a short answer · C one sentence picked or built · D an answer in parts · E option by option */
    const SL = window.__SEE_LAYOUTS || null, V2 = () => !!SL && canvas.classList.contains('sc-v2');
    const NEW = !!SL;   /* the cards' rules (SEE.5, SEE.6, SEE.13, SEE.15 to SEE.17): wide and on the phone alike; only the boxes are the frame's (V2) */
    const optPics = OWN.some(x => x && (x.options || it.options || []).some(o => Array.isArray(o) && o[4]));
    const labelsOf = x => (x.items || (x.tiles ? [] : (x.options || it.options || []).map(o => Array.isArray(o) ? o[0] : o)) || []).map(String);   /* tiles are not options */
    const chooseLayout = () => { if (/^[A-E]$/.test(String(S.layout || ''))) return S.layout;
      const types = OWN.map(x => x && x.type).filter(Boolean);
      for (const r of (SL && SL.choose) || []) {
        if (r.picture_groups) { const pc = it.steps_figure || it.figure, g = pc && pc.values && pc.values.groups, judged = OWN.map(x => labelsOf(x || {})).filter(l => l.length);
          if (Array.isArray(g) && g.length && g.every(x => x && typeof x === 'object' && x.label) && judged.length && judged[judged.length - 1].length === g.length) return r.layout; continue; }   /* every option of the part judged has its own group */
        if (r.all_parts_in && types.length && types.every(t => r.all_parts_in.includes(t))) return r.layout;
        if (r.parts_min && OWN.length >= r.parts_min) return r.layout;
        if (r.any_part_in && types.some(t => r.any_part_in.includes(t))) return r.layout;
        if (r.picture_options && optPics) return r.layout;
        if (r.tiles_numbers && OWN.length === 1 && Array.isArray((OWN[0] || {}).tiles) && OWN[0].tiles.length && OWN[0].tiles.every(t => /^\s*\d+(\s*\/\s*\d+)?\s*$/.test(String(t)))) return r.layout;
        if (r.options_max_chars && OWN.length === 1) { const L = labelsOf(OWN[0] || {}); if (L.length && L.every(t => t.length <= r.options_max_chars)) return r.layout; }
        if (r.otherwise) return r.layout; }
      return 'C'; };
    const FAM = chooseLayout(); canvas.classList.add('sc-fam-' + FAM); hostEl.__see.fam = FAM;
    /* D whose form is not shown (its parts are boxes the child types into, SEE.4, SEE.9): the find card shows the built answer in the form's
       box instead, so the answer is on the card (Issues #259, G4 Q816; G4 Q109: the last card showed only the picture and the caption) */
    const dBuilt = NEW && FAM === 'D' && !sortInOwn && !footNeeded && !ownOnPic && !!build.form && build.form !== 'sort';
    const LY = SL ? SL.layouts[FAM] : null, FR0 = SL ? SL.frame : null, TY = SL ? SL.type : {}, TM = SL ? SL.timing : {};
    const BX = FR0 ? FR0.body[0] : 0, BY = FR0 ? FR0.body[1] : 0;   /* the body's place in the card */
    const REG = LY ? { pic: LY.boxes.pic, board: LY.boxes.board, cap: LY.boxes.cap, find: LY.find ? { board: LY.find.board, cap: LY.find.cap } : null, form: LY.form } : null;
    const place = (el, r, off) => { if (!r) { el.style.visibility = 'hidden'; return; } const o = off || [0, 0];
      Object.assign(el.style, { position: 'absolute', left: (o[0] + r[0]) + 'px', top: (o[1] + r[1]) + 'px', width: r[2] + 'px', height: r[3] + 'px', visibility: '' }); };
    const fitText = (el, max, min) => { let f = max; el.style.fontSize = f + 'px';
      while (f > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) { f -= 1; el.style.fontSize = f + 'px'; } return f; };
    const ty = (k, i) => ((TY[k] || [])[i] ?? (i ? 18 : 40));
    const planV2 = () => { card.classList.remove('sc-has-foot'); qstemOn = false; qstem.hidden = true;
      col.style.cssText = ''; boardBox.style.cssText = ''; cap.style.cssText = ''; col.append(cap);
      /* the frame's own boxes: the card, the question inside it, the body, the arrows */
      const cd = FR0.card; Object.assign(pl.style, { left: cd[0] + 'px', top: cd[1] + 'px', width: cd[2] + 'px', height: cd[3] + 'px' });
      const qb = FR0.question; Object.assign(qEl.style, { left: (cd[0] + qb[0]) + 'px', top: (cd[1] + qb[1]) + 'px', width: qb[2] + 'px', height: qb[3] + 'px' });
      const bd = FR0.body; Object.assign(body.style, { left: bd[0] + 'px', top: bd[1] + 'px', width: bd[2] + 'px', height: bd[3] + 'px' });
      [prevB, nextB].forEach(b => Object.assign(b.style, { top: FR0.nav.centre_y + 'px', minWidth: FR0.nav.size + 'px', minHeight: FR0.nav.size + 'px', marginTop: -FR0.nav.size / 2 + 'px' }));
      prevB.style.left = FR0.nav.inset + 'px'; nextB.style.right = FR0.nav.inset + 'px';
      place(picBox, REG.pic); place(boardBox, REG.board); place(cap, REG.cap);
      paintStem(-1); fitText(qEl, ty('question', 0), ty('question', 1));   /* the question's band: one size for every card */
      Object.values(F).forEach(x => { x.el.style.minWidth = ''; x.el.style.minHeight = ''; const w = x.el.querySelector('.sc-w'); if (w) { w.style.fontSize = ''; } });
      if (chip.parentNode !== dots) { dots.append(chip); dots.prepend(again); }   /* the counter and replay sit in the dots row */
      fitFacts(F, board, REG.board[3], nFacts, SL);
      if (footNeeded) { mountForm(foot); placeV2(-1); }
      Object.assign(hostEl.__see, { pic: [REG.pic[2], REG.pic[3]], board: REG.board ? [REG.board[2], REG.board[3]] : null }); };
    /* each card puts the boxes where its state wants them: the question card, a playing card, the find */
    let lastSt = null;
    const placeV2 = k => { if (!V2()) return; const st = k < 0 ? 'q' : k === FIND ? 'find' : 'play', fd = st === 'find' && REG.find;
      card.dataset.st = st; place(boardBox, fd ? (REG.find.board || ((dBuilt || sortInOwn) && REG.form ? REG.form.find : null)) : REG.board);   /* D has no board on its find card: a built answer, or a sort built into its own form, takes the form's box (#259, #263) */ place(cap, fd ? REG.find.cap : REG.cap);
      const F0 = REG.form; if (!footNeeded || !F0) { foot.hidden = true; return; }
      /* the question card shows its options big where no picture is drawn yet; where it draws one, the form keeps the box it has on the cards */
      const fr = st === 'q' ? (figShown() ? (F0.play || F0.find) : F0.question) : st === 'find' ? F0.find : F0.play;
      /* the big options take the question card's box (layout C's form.question, over the picture's place): the picture is not on that card, and comes in as card 1 opens (M03 review, 23 Nov: options at the start and at the end, never over the picture, SEE.17) */
      { const offPic = st === 'q' && fr && fr === F0.question; const was = picBox.style.visibility === 'hidden'; const tok = picBox._tok = (picBox._tok || 0) + 1; if (offPic) picBox.style.visibility = 'hidden'; else if (was) { setTimeout(() => { if (tok !== picBox._tok) return; ccFadeIn(picBox); }, 720); } }   /* once the big options have left (700 ms) */
      if (!fr) { const wasQ = lastSt === 'q' && foot.style.visibility !== 'hidden' && foot.childNodes.length; lastSt = st;
        const gone = () => { foot.style.visibility = 'hidden'; foot.style.opacity = ''; foot.replaceChildren(); formEl = null; ownBox = null; delete foot.dataset.shown; };
        if (wasQ && F0.find) { const g1 = gen; card.classList.add('sc-move'); place(foot, F0.find, [BX, BY]); fitOwn(); foot.style.opacity = '0'; setTimeout(() => { if (g1 === gen) gone(); card.classList.remove('sc-move'); }, 700); }   /* the options shrink to where they will come back, and leave */
        else gone(); return; }
      if (lastSt === 'q' && st !== 'q' && foot.childNodes.length) card.classList.add('sc-move'), setTimeout(() => card.classList.remove('sc-move'), 700);   /* B: the big options settle into their strip */
      lastSt = st;
      const fresh = !foot.dataset.shown; place(foot, fr, [BX, BY]); foot.hidden = false; fitOwn(); const g0 = gen, settleMs = TM.form_settle_ms || 400;
      if (fresh) { foot.style.opacity = '0'; foot.dataset.shown = '1'; }   /* a newly drawn form shows once its pictures have settled, at its one size */
      foot.dataset.hold = st === 'find' && fresh ? '1' : '';   /* the find card shows its form once the board has cleared (SEE.17) */
      [settleMs, 1200, 2500].forEach(t => setTimeout(() => { if (g0 !== gen) return; fitOwn(); if (t === settleMs && foot.style.opacity === '0' && !foot.dataset.hold) { ccFadeIn(foot); } }, t)); };
    /* E: each option card shows only that option's rows, filling the box; the summary card all of them */
    let frameAll = null;
    /* words a model types onto the picture as it plays ("one third does not cover one half") stay off it; the caption says them */
    if (P1080 && window.VMoves && !VMoves.__typeIn0) { VMoves.__typeIn0 = VMoves.typeIn; VMoves.typeIn = function (el, text, o) {
      if (canvas.classList.contains('sc-v2') && isWords(text) && el && el.closest && el.closest('.sc-pic')) { el.style.display = 'none'; return Promise.resolve(); }
      return VMoves.__typeIn0.call(this, el, text, o); }; }
    const applyCrop = k => { if (FAM !== 'E' || !vf || !NEW) return; const svg = live.querySelector('svg.vm-svg'); if (!svg || !frameAll) return;
      const c = k >= 0 ? cards[k] : null, rows = c && !c.summary && Array.isArray(c.rows) ? c.rows : null;
      svg.querySelectorAll('text[data-e-hid]').forEach(t => { t.style.display = ''; t.removeAttribute('data-e-hid'); });
      if (!rows) { live.style.clipPath = ''; if (frameFix && frameFix.join(' ') !== frameAll.join(' ')) { frameFix = frameAll.slice(); holdFrame(); } return; }
      /* boxes in the picture's own units, whatever its viewBox is now (so nothing is reset and nothing flashes) */
      const sm = svg.getScreenCTM(); if (!sm) return; const smi = sm.inverse();
      const ub = el => { const em = el.getScreenCTM(); if (!em || !el.getBBox) return null; let b; try { b = el.getBBox(); } catch (e) { return null; } if (!b.width && !b.height) return null;
        const m = smi.multiply(em), P = [[b.x, b.y], [b.x + b.width, b.y + b.height], [b.x + b.width, b.y], [b.x, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
        return { x0: Math.min(...P.map(p => p.x)), y0: Math.min(...P.map(p => p.y)), x1: Math.max(...P.map(p => p.x)), y1: Math.max(...P.map(p => p.y)) }; };
      let R = null; const add = r => { if (!r) return; R = R ? { x0: Math.min(R.x0, r.x0), y0: Math.min(R.y0, r.y0), x1: Math.max(R.x1, r.x1), y1: Math.max(R.y1, r.y1) } : { ...r }; };
      rows.forEach(rw => svg.querySelectorAll(`[data-key^="${rw}:"]`).forEach(e => add(ub(e)))); if (!R) return; const P0 = { ...R };
      const seen = el => { for (let e = el; e && e !== svg; e = e.parentNode) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity < 0.05) return false; } return true; };
      svg.querySelectorAll('text').forEach(t => { const r = ub(t); if (!r || !t.textContent.trim()) return; const cy = (r.y0 + r.y1) / 2;
        const tx = t.textContent.trim(), own = String(((seeFacts(c)[0] || {}).n) || (c.find && build.of && factOf(build.of) && factOf(build.of).n) || ''), numbers = mvOf(k).some(m => /^number/.test(m));
        if (cy < P0.y0 || cy > P0.y1 || (/^[A-Z]$/.test(tx) && tx !== own) || (/^\d+$/.test(tx) && !numbers)) { t.style.display = 'none'; t.setAttribute('data-e-hid', '1'); return; }   /* another row's letter or numbers stay off this option's card */
        if (r.x1 <= P0.x0 + 2 && seen(t)) add(r); });   /* the option's letter, left of its rows */
      const w = R.x1 - R.x0, h = R.y1 - R.y0, px = w * 0.04, py = h * 0.05, want = [R.x0 - px, R.y0 - py, w + 2 * px, h + 2 * py].map(v => +v.toFixed(1));
      if (!frameFix || frameFix.join(' ') !== want.join(' ')) { frameFix = want; holdFrame(); }
      /* the box is taller than the band: everything above and below the band is clipped, on the picture's own box (it outlives a redraw) */
      const W = live.clientWidth, H = live.clientHeight, sc = Math.min(W / want[2], H / want[3]), top = Math.max(0, (H - want[3] * sc) / 2 - 2);
      live.style.clipPath = `inset(${top.toFixed(1)}px 0 ${top.toFixed(1)}px 0)`; };
    const planLayout = () => { if (V2()) return planV2(); const nar = canvas.classList.contains('lay-narrow');
      card.classList.toggle('sc-has-foot', footNeeded);
      if (footNeeded) {   /* the foot row as tall as the form needs at a readable scale, across the card */
        mountForm(foot); const inner = ownBox.firstChild, W = card.clientWidth - (nar ? 36 : 168); inner.style.transform = ''; inner.style.maxWidth = ''; inner.style.width = FORM_W + 'px';
        const nw = FORM_W, nh = inner.offsetHeight, sc = Math.max(0.38, Math.min(nar ? 0.8 : 0.7, W / nw, (nar ? 150 : 90) / nh));
        hostEl.__see.form = { nh, sc };
        card.style.setProperty('--sc-foot-h', Math.max(40, Math.ceil(nh * sc) + 4) + 'px'); fitOwn(); }
      picBox.classList.toggle('sc-room', anyTokens);   /* room round the picture for tokens, from the start */
      if (nar) card.append(cap); else col.append(cap);   /* wide: the caption under the board, so the picture has the card's full height */
      cap.style.height = ''; col.style.width = '';
      /* each fact's slot is as wide as the fact ever is (its done state adds a tick), so a fact never changes size in its slot */
      Object.values(F).forEach(x => { x.el.style.minWidth = ''; const st = x.el.getAttribute('data-state'); x.el.setAttribute('data-state', 'complete'); const w = x.el.getBoundingClientRect().width / kOf() + 1;
        if (st) x.el.setAttribute('data-state', st); else x.el.removeAttribute('data-state'); x.el.style.minWidth = Math.ceil(w) + 'px'; });
      Object.values(F).forEach(x => { x.el.style.minHeight = ''; const sent = x.ppl && x.ppl.classList.contains('sc-sent'); if (sent) x.ppl.classList.remove('sc-sent');
        x.el.style.minHeight = Math.ceil(x.el.getBoundingClientRect().height / kOf()) + 'px'; if (sent) x.ppl.classList.add('sc-sent'); });   /* a slot keeps its height when its tokens go; its words then sit in its middle */
      boardBox.style.width = boardBox.style.height = ''; if (nar) boardBox.style.width = body.clientWidth + 'px';
      board.classList.remove('sc-two'); let bw = board.offsetWidth, bh = board.offsetHeight; const bw0 = bw, bh0 = bh;
      let aw = 0, ah = 0;
      /* p80s1-3 at 664 x 929: a picture build held to 320 px made the narrow card's board taller than the body left the picture, so the picture
         was pushed above the card and the board ran over the caption on every card; on a phone it takes about half the body, less its words */
      if (build.form === 'picture') card.style.setProperty('--sc-picans-h', (nar ? Math.max(80, Math.floor((body.clientHeight - GAP) / 2) - 30) : 320) + 'px');
      if (!sortInOwn && build.form) { const box = buildDom(); box.style.width = 'max-content'; ans.style.position = 'static'; aw = box.offsetWidth; ah = box.offsetHeight; bw = Math.max(bw, aw); bh = Math.max(bh, ah); ans.style.position = ''; ans.replaceChildren(); }
      if (sortInOwn) { if (!nar) { bw = Math.max(bw, Math.min(440, body.clientWidth * 0.58)); bh = Math.max(bh, body.clientHeight * 0.72); } else bh = Math.max(bh, 300); }   /* a sort is built into the question's own form, in the board's space: room for it from the start */
      if (nar) bw = Math.max(bw, body.clientWidth);
      /* wide: the caption's lines are reserved under the board (the longest caption of all the cards), so nothing moves */
      let capH = 0, colW = bw;
      if (nar) { cap.style.height = ''; let ch = 0; cards.forEach((c, k) => { paintCap(k, false); ch = Math.max(ch, cap.offsetHeight); }); cap.replaceChildren(); cap.style.height = Math.ceil(ch) + 'px'; card.style.setProperty('--sc-cap-h', Math.ceil(ch) + 'px'); }   /* a phone keeps the longest caption's lines under the board */
      if (!nar) { colW = Math.max(bw, 300); col.style.width = Math.ceil(colW) + 'px'; cards.forEach((c, k) => { paintCap(k, false); capH = Math.max(capH, cap.offsetHeight); }); cap.replaceChildren(); cap.style.height = Math.ceil(capH) + 'px';
        if (!many && !sortInOwn && bh + capH + 8 > body.clientHeight) {   /* too tall: first a wider column, so each caption takes one line */
          const wide = Math.min(460, body.clientWidth - MINW - GAP); col.style.width = wide + 'px'; let h1 = 0; cards.forEach((c, k) => { paintCap(k, false); h1 = Math.max(h1, cap.offsetHeight); }); cap.replaceChildren();
          if (bh + h1 + 8 <= body.clientHeight) { colW = wide; capH = h1; cap.style.height = Math.ceil(capH) + 'px'; }
          else { col.style.width = Math.ceil(colW) + 'px'; board.classList.add('sc-two'); bw = Math.max(board.offsetWidth, aw); bh = Math.max(board.offsetHeight, ah); colW = Math.max(bw, 300); col.style.width = Math.ceil(colW) + 'px'; } } }   /* else two columns of facts */
      hostEl.__see.planDbg = { bw0, bh0, aw, ah, capH, W: body.clientWidth, H: body.clientHeight };
      boardBox.style.width = Math.ceil(bw) + 'px'; boardBox.style.height = Math.ceil(bh) + 'px';
      if (body.classList.contains('sc-nopic')) return;
      const W = body.clientWidth, H = body.clientHeight, A = frameA; let w, h;
      if (!nar) { w = Math.min(W - colW - GAP, H * A); h = w / A; if (w < MINW) { w = MINW; h = w / A; } if (h > H) { h = H; w = h * A; } }
      else { h = Math.min(H - bh - GAP, W / A); w = h * A; if (h < MINH) { h = MINH; w = h * A; } if (w > W) { w = W; h = w / A; } }   /* a long strip is held to the card's width */
      picBox.style.width = Math.floor(w) + 'px'; picBox.style.height = Math.floor(h) + 'px';
      Object.assign(hostEl.__see, { pic: [Math.floor(w), Math.floor(h)], board: [Math.ceil(bw), Math.ceil(bh)] });
      planQstem(); };
    /* the question card reads the stem in the card (SEE.4): centred where the question has no picture of its own; above the picture
       where it has one and there is room above the picture's box; otherwise the stem stays above the card */
    const figShown = () => !!(it.steps_figure || it.figure) && (vf ? opened(-1) : !!drawn);   /* the question card draws the cards' picture (steps_figure where the item has one, else figure: SEE.4, SEE.10); 24 Nov: an item with only steps_figure slid its answer boxes over the picture (the G5 cards pilot) */
    const planQstem = () => { if (V2()) { qstemOn = false; qstem.hidden = true; return; } qstem.hidden = false; qstem.style.cssText = ''; const c = card.getBoundingClientRect(), s = kOf(), CH = card.offsetHeight;
      if (!figShown()) { qstemOn = true; qstem.classList.remove('sc-qstem-top');
        if (footNeeded) qstem.style.bottom = Math.ceil(CH - (foot.getBoundingClientRect().top - c.top) / s + 12) + 'px';   /* the stem above the form's row, never over it */
        if (sortInOwn) { const p = picBox.getBoundingClientRect(), b = body.getBoundingClientRect(), bb = boardBox.getBoundingClientRect(), nar = canvas.classList.contains('lay-narrow');   /* the form is in the board's space: the stem where the picture will be */
          if (!nar) Object.assign(qstem.style, { left: (b.left - c.left) / s + 'px', right: (c.right - bb.left) / s + 12 + 'px', top: (b.top - c.top) / s + 'px', bottom: (c.bottom - b.bottom) / s + 'px' });
          else Object.assign(qstem.style, { left: (b.left - c.left) / s + 'px', right: (c.right - b.right) / s + 'px', top: (p.top - c.top) / s + 'px', bottom: (c.bottom - Math.min(p.bottom, bb.top)) / s + 'px' }); }
        return; }
      const room = (picBox.getBoundingClientRect().top - c.top) / s - 52; qstem.classList.add('sc-qstem-top'); qstem.style.height = 'auto';
      const need = qstem.offsetHeight; qstemOn = room >= need; if (qstemOn) qstem.style.height = Math.floor(room) + 'px'; else qstem.hidden = true; void CH; };
    /* the picture's frame, fixed: every redraw of the scene is held to it at once (before it is painted) */
    const holdFrame = () => { const svg = live.querySelector('svg'); if (svg && frameFix && svg.getAttribute('viewBox') !== frameFix.join(' ')) { svg.setAttribute('viewBox', frameFix.join(' ')); svg.__fit = frameFix.slice(); } };
    const frameMo = new MutationObserver(holdFrame); frameMo.observe(live, { subtree: true, childList: true, attributes: true, attributeFilter: ['viewBox'] });
    /* where the picture sends n tokens: beside the groups of pieces the card's moves shaded (each eater by their 2 pieces); null
       when the model shows no such groups, and the tokens stay on their fact */
    const spotsFor = n => { const svg = live.querySelector('svg.vm-svg'); if (!svg) return null;
      const parts = [...svg.querySelectorAll('.vm-part[data-key]')]; if (!parts.length) return null;
      const on = parts.filter(p => { const sh = p.parentNode && p.parentNode.querySelector('.vm-shade'); if (!sh) return false; const st = getComputedStyle(sh); return st.display !== 'none' && +st.opacity > 0.5 && st.fill !== 'none'; });
      if (!on.length || on.length % n) return null;
      const box = rs => rs.reduce((a, r) => ({ l: Math.min(a.l, r.left), t: Math.min(a.t, r.top), r: Math.max(a.r, r.right), b: Math.max(a.b, r.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
      const all = box(parts.map(p => p.getBoundingClientRect())), cx = (all.l + all.r) / 2, cy = (all.t + all.b) / 2, R = Math.max(all.r - all.l, all.b - all.t) / 2, s = kOf(), c = picBox.getBoundingClientRect(), per = on.length / n;
      on.sort((a, b) => +a.dataset.key - +b.dataset.key);
      return [...Array(n).keys()].map(i => { const g = on.slice(i * per, i * per + per).map(p => p.getBoundingClientRect());
        const mx = g.reduce((a, r) => a + (r.left + r.right) / 2, 0) / g.length, my = g.reduce((a, r) => a + (r.top + r.bottom) / 2, 0) / g.length;
        let dx = mx - cx, dy = my - cy; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
        const seen = el => { for (let e = el; e && e !== svg; e = e.parentNode) { const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden' || +st.opacity < 0.05) return false; } return true; };
        const ring = Math.max(R, ...[...svg.querySelectorAll('text.vm-n')].filter(seen).map(t => { const b = t.getBoundingClientRect(); return b.width ? Math.hypot((b.left + b.right) / 2 - cx, (b.top + b.bottom) / 2 - cy) + Math.max(b.width, b.height) / 2 : 0; }));
        return { x: (cx - c.left) / s + dx * (ring / s + 18), y: (cy - c.top) / s + dy * (ring / s + 18), dx, dy, per }; }); };   /* just past the model's own ring of numbers */
    const placeTokens = (j, animate) => { tokL.replaceChildren(); const sd = sends[j]; if (!sd) return Promise.resolve(false);
      const src = F[sd.id], sp = spotsFor(sd.tokens.length);
      if (!sp) { if (src.ppl) src.ppl.classList.remove('sc-sent'); return Promise.resolve(false); }   /* the model gives them no place: they stay on the fact */
      const from = src.ppl && !src.ppl.classList.contains('sc-sent') ? [...src.ppl.children].map(e => inPic(e.getBoundingClientRect())) : null;
      if (src.ppl) src.ppl.classList.add('sc-sent');
      sd.tokens.forEach((t, i) => { const s = sp[i], e = tint($('i', { class: 'sc-tok' }, t), sd.k), nb = tint($('b', { class: 'sc-tok-n' }, String(s.per)), j);
        e.style.left = s.x + 'px'; e.style.top = s.y + 'px'; nb.style.left = (s.x + s.dx * 24) + 'px'; nb.style.top = (s.y + s.dy * 24) + 'px'; tokL.append(e, nb);
        if (animate && from && from[i]) { const f = from[i];
          e.animate([{ transform: `translate(-50%,-50%) translate(${f.x + f.w / 2 - s.x}px, ${f.y + f.h / 2 - s.y}px)` }, { transform: 'translate(-50%,-50%)' }], { duration: MORPH, easing: EASE, delay: i * STAG, fill: 'backwards' });
          nb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER, delay: MORPH + i * STAG, fill: 'backwards' }); } });
      return wait(animate ? MORPH + sd.tokens.length * STAG + ENTER : 0).then(() => true); };
    /* ---- the board ---- */
    let composed = false;   /* the last card, re-composed round its answer (SEE.9): the facts have done their work and are gone */
    const paintBoard = (cur, curShown) => Object.values(F).forEach(x => { x.el.classList.toggle('sc-wait', !(x.k < cur || (x.k === cur && curShown))); x.el.classList.toggle('sc-gone', composed); x.el.getAnimations().forEach(a => a.cancel());
      if (x.k < cur && !lit(x.f.id, cur)) x.el.setAttribute('data-state', 'complete'); else x.el.removeAttribute('data-state');
      if (x.ppl) x.ppl.classList.toggle('sc-sent', sentAt(x.f.id) <= cur); });
    /* a fact rises into its own slot (SEE.5, SEE.7): nothing else moves */
    const rise = (els, animate) => { els.forEach((e, i) => { e.classList.remove('sc-wait');
        if (animate) e.animate([{ opacity: 0, transform: `translateY(${RISE}px)` }, { opacity: 1, transform: 'none' }], { duration: Math.max(ENTER, MORPH), easing: EASE_OUT, delay: i * STAG * 2, fill: 'backwards' }); });
      return wait(animate ? Math.max(ENTER, MORPH) + (els.length - 1) * STAG * 2 : 0); };
    /* ---- the chrome and the caption (SEE.2, SEE.21: the part in short, then its fact in the card's hue) ---- */
    const paintChrome = k => { tint(card, k < 0 ? null : k); tint(chip, k < 0 ? null : k); chip.textContent = k < 0 ? 'Question' : `${k + 1} of ${N}`;
      dotBs.forEach((d, i) => { d.className = 'sc-dot' + (i === k + 1 ? ' on' : i < k + 1 ? ' done' : ''); if (i === k + 1) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
      prevB.disabled = k <= -1; nextB.disabled = k >= N - 1; card.dataset.card = String(k); };
    const paintCap = (k, animate) => { const s = String(cards[k].say || '').trim(), c1 = s.indexOf(':'), at = c1 >= 0 ? c1 + 1 : s.lastIndexOf(',') + 1;
      cap.replaceChildren(); if (at > 0 && at < s.length) cap.append(s.slice(0, at) + ' ', tint($('span', { class: 'cc-anchor' }, s.slice(at).trim()), k)); else cap.append(s);
      fracs(cap);   /* Issues #322: a fraction in the caption is set top over bottom, as in the question */
      if (NEW) { const w = $('span', { class: 'sc-capin' }); w.append(...cap.childNodes); cap.append(w); if (V2()) fitText(cap, ty('caption', 0), ty('caption', 1)); }
      if (NEW && animate === 'head') { const t = cap.querySelector('.cc-anchor') || cap.querySelector('.sc-capin'); if (t) t.style.visibility = 'hidden'; }   /* the conclusion waits for the picture (SEE.15); a caption with no split shows whole after it */
      if (animate) cap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER, easing: EASE_OUT }); };
    const showTail = () => { const t = cap.querySelector('.cc-anchor[style*="hidden"]') || cap.querySelector('.sc-capin[style*="hidden"]'); if (!t || t.style.visibility !== 'hidden') return wait(0); t.style.visibility = ''; t.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER, easing: EASE_OUT }); return wait(ENTER); };
    /* a number read off the picture flies out of the part it came from; a number the words give flies out of those words */
    const picOrigin = k => { const svg = live.querySelector('svg'); if (!svg) return picBox.getBoundingClientRect(); const rows = new Set();
      mvOf(k).forEach(m => { const t = (m.match(/:(.+)$/) || [])[1]; if (t) t.split(',').forEach(x => { if (/^\d+$/.test(x)) rows.add(x); }); }); (cards[k].rows || []).forEach(r => rows.add(String(r)));
      let R = null; const add = b => { if (!b || !b.width) return; R = R ? { left: Math.min(R.left, b.left), top: Math.min(R.top, b.top), right: Math.max(R.right, b.right), bottom: Math.max(R.bottom, b.bottom) } : { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; };
      rows.forEach(r => svg.querySelectorAll(`[data-key^="${r}:"]`).forEach(e => add(e.getBoundingClientRect())));
      if (!R) add(svg.getBoundingClientRect()); return R ? { left: R.left, top: R.top, width: R.right - R.left, height: R.bottom - R.top } : null; };
    const originOf = (k, f) => { const n = String(f.n).trim(), words = String(cards[k].reads || ''), esc2 = n.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
      if (n && /\d/.test(n) && new RegExp('(^|[^0-9/])' + esc2 + '($|[^0-9/])').test(words)) { const sp = qEl.querySelector('.sc-read.cc-problem-q'); if (sp) return sp.getBoundingClientRect(); }
      return picOrigin(k); };
    const riseFrom = async (k, list, mine) => { for (const f of list) { const x = F[f.id]; if (!x) continue; const o = originOf(k, f);
        x.el.classList.remove('sc-wait'); x.val.style.opacity = '0'; x.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER, easing: EASE_OUT });
        if (o && o.width) { const a = inCard(o), b = inCard(x.val.getBoundingClientRect()), sx = a.x + a.w / 2 - b.w / 2, sy = a.y + a.h / 2 - b.h / 2, gh = tint(x.val.cloneNode(true), x.k);
          gh.classList.add('sc-ghost'); gh.style.opacity = '1'; Object.assign(gh.style, { left: sx + 'px', top: sy + 'px', width: b.w + 'px', height: b.h + 'px', fontSize: getComputedStyle(x.val).fontSize }); flyL.append(gh);
          const an = gh.animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.45 }, { transform: `translate(${b.x - sx}px, ${b.y - sy}px) scale(1)`, opacity: 1 }], { duration: TM.fly_ms || 1400, easing: EASE, fill: 'both' });
          await an.finished.catch(() => {}); gh.remove(); }
        x.val.style.opacity = ''; if (mine && !mine()) return; await wait(STAG * 2); } };
    /* ---- the find card: the answer built from the board (SEE.14), the question's own form filled under it (SEE.9) ---- */
    const slot = (id, cls, w) => tint(typeset($('span', { class: cls, 'data-from': id, ...(w ? { 'data-w': '1' } : {}) }), String(w ? factOf(id).words : factOf(id).n).trim()), owner[id]);
    const buildDom = () => seeBuilt(ans, build, factOf, slot, (el, id) => tint(el, owner[id]), stage);
    const fly = (fromEl, toEl, delay, k) => { const a = inCard(fromEl.getBoundingClientRect()), b = inCard(toEl.getBoundingClientRect());
      if (!(a.w > 0 && b.w > 0)) { toEl.style.opacity = ''; return Promise.resolve(); }
      const ghost = tint(fromEl.cloneNode(true), k); ghost.classList.add('sc-ghost', 'cc-anchor'); ghost.removeAttribute('data-state');
      Object.assign(ghost.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px', fontSize: getComputedStyle(fromEl).fontSize });
      flyL.append(ghost); const s = Math.max(0.4, Math.min(2.5, b.h / a.h));
      const an = ghost.animate([{ transform: 'none' }, { transform: `translate(${b.x + b.w / 2 - a.x - a.w / 2}px, ${b.y + b.h / 2 - a.y - a.h / 2}px) scale(${s})` }], { duration: MORPH, easing: EASE, delay, fill: 'both' });
      return an.finished.catch(() => {}).then(() => { ghost.remove(); toEl.style.opacity = ''; }); };
    /* the facts lift their numbers into the answer and fade where they stand, while the answer takes the board's space (SEE.9, SEE.14) */
    const fadeFacts = (animate, also) => { const gone = Object.values(F).filter(x => !x.el.classList.contains('sc-wait') && !x.el.classList.contains('sc-gone'));
      gone.forEach(x => { if (animate) x.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORPH, easing: EASE_OUT, fill: 'forwards' }).finished.then(() => { x.el.classList.add('sc-gone'); x.el.getAnimations().forEach(a => a.cancel()); }, () => {}); else x.el.classList.add('sc-gone'); });
      if (also && animate) also.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MORPH, easing: EASE_OUT });
      composed = true; };
    /* M02 live review (Admin, 24 Nov, G4 Q57: "step 3 of 3: the animation itself completely goes off. It has to happen smoothly"): the find card
       cleared the board, left it empty while the picture rested, then faded the answer in from nowhere, against SEE.9 and SEE.14 (each number moves
       from its fact's slot to its place). The facts' numbers now stay where they stand while their words clear (holdNums), then each flies into its
       place in the answer, and the answer's own words come in after (flyHeld). */
    let held = null;
    const holdNums = () => { held = {}; flyL.replaceChildren(); Object.entries(F).forEach(([id, x]) => { if (!x.val || x.el.classList.contains('sc-wait') || x.el.classList.contains('sc-gone')) return;
        const a = inCard(x.val.getBoundingClientRect()); if (!(a.w > 0)) return; const g = tint(x.val.cloneNode(true), x.k); g.classList.add('sc-ghost', 'cc-anchor'); g.removeAttribute('data-state');
        Object.assign(g.style, { left: a.x + 'px', top: a.y + 'px', width: a.w + 'px', height: a.h + 'px', fontSize: getComputedStyle(x.val).fontSize, opacity: '1' }); flyL.append(g); held[id] = { g, a }; });
      if (!Object.keys(held).length) held = null; };
    /* the held numbers the built answer will not use fade at once, with their facts (Issues #237): only the ones that fly stay */
    const dropUnbuilt = b => { if (!held || !b || typeof b !== 'object') return; const use = new Set();
      ['of', 'top', 'bottom'].forEach(f => { if (b[f] != null) use.add(String(b[f])); }); (b.parts || []).forEach(p => { if (p && p.of != null) use.add(String(p.of)); });
      (b.groups || []).forEach(g => [].concat((g && g.facts) || []).forEach(f => use.add(String(f))));
      Object.keys(held).forEach(id => { if (use.has(id)) return; const h = held[id]; delete held[id];
        h.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ENTER, fill: 'forwards' }).finished.catch(() => {}).then(() => h.g.remove()); });
      if (!Object.keys(held).length) held = null; };
    /* 25 Nov 2026 (SME, G4 Q22, Q7, Q53): a find card whose answer is the question's own form (no built answer) left the held numbers
       standing over its options ("2" and "Yes" on the options): with nowhere to fly, they fade where they stand */
    const flyHeld = () => { const box = ans.querySelector('.sc-built'), H = held; held = null;
      if (!box) { Object.values(H || {}).forEach(h => h.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORPH, fill: 'forwards' }).finished.catch(() => {}).then(() => h.g.remove())); return Promise.resolve(false); }
      const slots = [...box.querySelectorAll('[data-from]')].filter(sl => !sl.dataset.w && H[sl.dataset.from]); if (!slots.length) { Object.values(H).forEach(h => h.g.remove()); return Promise.resolve(false); }
      const rest = [...box.querySelectorAll('.sc-fw')], used = new Set(); slots.forEach(sl => { sl.style.opacity = '0'; }); rest.forEach(e => { e.style.opacity = '0'; });
      const flights = slots.map((sl, i) => { const h = H[sl.dataset.from]; used.add(sl.dataset.from); const a = h.a, b = inCard(sl.getBoundingClientRect());
        if (!(b.w > 0)) { h.g.remove(); sl.style.opacity = ''; return Promise.resolve(); } const sc = Math.max(0.4, Math.min(2.5, b.h / a.h));
        return h.g.animate([{ transform: 'none' }, { transform: `translate(${b.x + b.w / 2 - a.x - a.w / 2}px, ${b.y + b.h / 2 - a.y - a.h / 2}px) scale(${sc})` }], { duration: MORPH, easing: EASE, delay: i * BEAT, fill: 'both' })
          .finished.catch(() => {}).then(() => { h.g.remove(); sl.style.opacity = ''; }); });
      Object.entries(H).forEach(([id, h]) => { if (!used.has(id)) h.g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORPH, fill: 'forwards' }).finished.catch(() => {}).then(() => h.g.remove()); });
      return Promise.all(flights).then(() => { rest.forEach(e => { e.style.opacity = ''; e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER }); }); return wait(ENTER); }).then(() => true); };
    const answerAt = animate => { if (NEW && FAM === 'D' && !sortInOwn && !dBuilt) { fadeFacts(animate); return Promise.resolve(); }   /* D: the filled form is the answer */
      const box = buildDom(), slots = [...box.querySelectorAll('[data-from]')];
      if (!animate) { fadeFacts(false); return Promise.resolve(); }
      const rest = [...box.querySelectorAll('.sc-fw')]; slots.forEach(s => { s.style.opacity = '0'; }); rest.forEach(e => { e.style.opacity = '0'; });
      const flights = slots.map((s, i) => { const x = F[s.dataset.from]; return fly(s.dataset.w ? x.el.querySelector('.sc-w') : x.val, s, i * BEAT, x.k); });
      fadeFacts(true);
      return Promise.all(flights).then(() => { rest.forEach(e => { e.style.opacity = ''; e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ENTER }); }); }); };
    let ownBox = null;
    /* the question's own form, filled, drawn at a reduced scale to fit its place: the foot row the layout reserved (SEE.9), or, for a
       sort built into it, the board's space */
    const fitOwn = () => { if (!ownBox || !ownBox.isConnected) return; const nar = canvas.classList.contains('lay-narrow'), inner = ownBox.firstChild, inFoot = ownBox.parentNode === foot;
      const W = inFoot ? card.clientWidth - (nar ? 36 : 168) : boardBox.clientWidth, avail = inFoot ? foot.clientHeight : boardBox.clientHeight;
      let s = inFoot ? (nar ? 0.8 : 0.7) : 0.8;
      inner.style.width = inFoot ? FORM_W + 'px' : ''; inner.style.maxWidth = '';
      if (inFoot && V2()) { const nw = FORM_W; inner.style.transform = ''; const h = inner.offsetHeight, sv = Math.min(1.7, foot.clientWidth / nw, foot.clientHeight / h);
        inner.style.transform = `scale(${sv})`; ownBox.style.width = (Math.ceil(nw * sv) + 2) + 'px'; ownBox.style.height = (Math.ceil(h * sv) + 2) + 'px'; return; }
      if (!inFoot && V2()) s = 1.5;
      if (inFoot) { const nw = FORM_W, h = inner.offsetHeight; s = Math.max(0.38, Math.min(s, W / nw, avail / h)); inner.style.transform = `scale(${s})`; ownBox.style.width = (Math.ceil(nw * s) + 2) + 'px'; ownBox.style.height = (Math.ceil(h * s) + 2) + 'px'; return; }
      for (let t = 0; t < 5; t++) { inner.style.width = (W / s) + 'px'; const h = inner.offsetHeight; if (h * s <= avail || s <= 0.38) break; s = Math.max(0.38, (avail / h) * 0.98); }
      inner.style.transform = `scale(${s})`; ownBox.style.width = W + 'px'; ownBox.style.height = Math.ceil(inner.offsetHeight * s) + 'px'; };
    /* the question's answer form as On your own shows it, unanswered and not tappable (its options, or its empty boxes and their labels) */
    let formEl = null, formSolved = false; const FORM_W = 560;   /* the form laid out at one width, as On your own lays it out in a column, then scaled to the row */
    const mountForm = where => { if (P1080 && window.VMoves && cur < 0) { VMoves.setReduced(true); setTimeout(() => { if (VMoves.forcedValue && VMoves.forcedValue() === true) VMoves.setReduced(null); }, 900); }   /* the options' pictures arrive drawn, no intro */
      const el = $('div', { class: 'own-close own-solved sc-ownform' }), list = $('div', { class: 'parts' }); el.append($('div', { class: 'own-close-h' }, 'Final answer'), list);
      const P = ownRows(list, true);
      P.forEach(p => { let w; try { w = ownInput(p.inp, () => { if (p.onok) p.onok(); }, () => {}, null); } catch (e) { w = $('div', {}); } p.slot.replaceChildren(w); p.w = w; if (w.querySelectorAll) w.querySelectorAll('.cc-theme').forEach(followTheme); });
      el.inert = true; el.__parts = P; formEl = el; formSolved = false;
      ownBox = $('div', { class: 'sc-own' }, $('div', { class: 'sc-own-in' }, el)); where.replaceChildren(ownBox); if (where === foot) foot.hidden = false; tex(el); fitOwn(); };
    /* the last card marks or fills that same form (SEE.9), through its own controls; at rest, in silence */
    const solveForm = animate => { if (!formEl) return Promise.resolve(); const calm = !animate && !!window.VMoves; if (calm) { VMoves.quiet(true); VMoves.setReduced(true); }
      formEl.inert = false; const g = gen; let chain = Promise.resolve();
      (formEl.__parts || []).forEach(p => { chain = chain.then(() => new Promise(res => { if (!p.w || typeof p.w.solve !== 'function') return res(); let d = false; const fin = () => { if (!d) { d = true; p.onok = null; res(); } };
        p.onok = fin; try { Promise.resolve(p.w.solve()).catch(fin); } catch (e) { fin(); } setTimeout(fin, animate ? 4000 : 1500); })); });
      return chain.then(() => { if (formEl) formEl.inert = true; formSolved = true; if (calm) { VMoves.setReduced(null); VMoves.quiet(false); } if (g === gen) { fitOwn(); setTimeout(() => { if (g === gen) fitOwn(); }, 300); } }); };
    /* SEE.18: a picture part keeps the hue of the card whose moves made it, through the find card. The model takes the hue it sits in:
       the picture takes the last card's that moved it, and in a row each whole takes the hue of the card that played its moves */
    const tintPic = k => { if (!vf || k == null || k < 0) return; let j = Math.min(k, FIND); while (j >= 0 && (cards[j].find || !mvOf(j).some(m => m !== 'open'))) j--;
      if (j >= 0) picBox.setAttribute('data-hue', cards[j].hue); else picBox.removeAttribute('data-hue');
      const svg = live.querySelector('svg.vm-svg'), by = {}; if (!svg) return;
      for (let x = 0; x <= Math.min(k, FIND); x++) if (!cards[x].find) mvOf(x).forEach(m => { const t = (m.match(/:(.+)$/) || [])[1]; if (t) by[t] = cards[x].hue; });
      const labs = Object.keys(by); if (!labs.length) return;
      svg.querySelectorAll('text').forEach(t => { const lab = t.textContent.trim(); if (!by[lab]) return; let g = t.parentNode;
        while (g && g !== svg && !(g.querySelector && g.querySelector('.vm-part'))) g = g.parentNode;
        if (!g || g === svg) return; const others = [...g.querySelectorAll('text')].map(e => e.textContent.trim()).filter(x => x !== lab && labs.includes(x) && x.length === 1);
        if (!others.length) g.style.setProperty('--vm-take', `oklch(var(--cc-l-base) var(--cc-c-base) ${hueH(by[lab])})`); }); };   /* the scene reads its taken colour (--vm-take) where it is set, so the whole sets it again in its card's hue (a material's own colour stays the object's) */
    const HH = {}, hueH = name => { if (HH[name] == null) { const t = $('span', { 'data-hue': name, hidden: '' }); card.append(t); HH[name] = getComputedStyle(t).getPropertyValue('--cc-h').trim() || '295'; t.remove(); } return HH[name]; };   /* the design system's own hue number for the name */
    /* labels the scene stacks on one spot (a row's running count, 1 to 7 at one corner) read as ghosted digits: none is shown */
    const cleanPic = () => { const svg = live.querySelector('svg.vm-svg'); if (svg && window.VModels && VModels.notesOff) VModels.notesOff(svg); };   /* the drawing hides its own notes in words and stacked numerals (models.js notesOff; SEE.12, Issues #364, G4 Q57, Q61) */
    /* the find card shows every whole at full strength: the scene rested the others while it played one */
    /* where the answer is made on the picture (taps, a cut, shading: SEE.9), the last card lights it: the design system's attention ring round the picture */
    /* `light` on a visual model: the parts the words point at, by the model's own part keys ("0:0" a piece, 0 a whole bar or shape,
       "A" a labelled shape), outlined in the card's hue while the card is shown; a name the model does not key is passed over */
    const applyLight = k => { const svg = live.querySelector('svg.vm-svg'); if (!svg) return; svg.querySelectorAll('.sc-lit').forEach(e => { e.classList.remove('sc-lit'); e.removeAttribute('data-hue'); });
      if (!vf || k < 0 || !cards[k] || cards[k].find || !Array.isArray(cards[k].light)) return;
      cards[k].light.forEach(x => { const key = String(x), sel = /^\d+$/.test(key) ? `[data-key^="${key}:"],[data-key="${key}"]` : `[data-key="${CSS.escape(key)}"]`;
        svg.querySelectorAll(sel).forEach(e => { e.classList.add('sc-lit'); e.setAttribute('data-hue', cards[k].hue); }); }); };
    const ring = $('div', { class: 'sc-ring', 'data-role': 'concept', hidden: '' }); card.append(ring);
    const lightMade = on => { if (on && ownOnPic) { const r = inCard(picBox.getBoundingClientRect()); Object.assign(ring.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); ring.hidden = false; ring.setAttribute('data-state', 'attention'); }
      else { ring.hidden = true; ring.removeAttribute('data-state'); } };
    const unrestPic = () => { const svg = live.querySelector('svg.vm-svg'); if (!svg || !window.VMoves || !VMoves.unrest) return; const els = [...svg.querySelectorAll('*')].filter(e => e._rested); if (els.length) VMoves.unrest(els); };
    /* a sort is built straight into the question's own form (SEE.9 with SEE.14): the form is shown filled and each fact's number
       flies into the pick of its own story's row; a 924 board has no room for six facts, a sorted copy of them and the form */
    const answerIntoOwn = animate => { ownSeen = true; const o = ownSolved(); ownBox = $('div', { class: 'sc-own sc-own-built' }, $('div', { class: 'sc-own-in' }, o)); ans.replaceChildren(ownBox); fitOwn();
      if (animate) ownBox.style.opacity = '0';
      const g = gen;
      return settle(o.ready, 16000).then(() => { if (g !== gen) return null; fitOwn(); if (!animate) { fadeFacts(false); return null; }
        const rows = [...ownBox.querySelectorAll('[data-item]')], used = new Set();
        const pairs = buildIds.map(id => { const w = String(factOf(id).words).toLowerCase();
          const row = rows.filter(r => !used.has(r) && String(r.dataset.item).toLowerCase().includes(w)).sort((a, b) => a.dataset.item.length - b.dataset.item.length)[0];
          if (row) used.add(row); const btn = row && row.querySelector('.sel,[aria-pressed=true],[data-state=selected]'); return btn ? { id, btn } : null; }).filter(Boolean);
        pairs.forEach(p => { p.btn.style.opacity = '0'; }); ownBox.style.opacity = '';
        const flights = pairs.map((p, i) => fly(F[p.id].val, p.btn, i * STAG * 3, owner[p.id])); fadeFacts(true, ownBox);
        return Promise.all(flights); }); };
    /* the next arrow glows once a card has played (SEE.6): the design system's attention state, two pulses then a quiet ring */
    const glow = on => { if (on && cur < N - 1) nextB.setAttribute('data-state', 'attention'); else nextB.removeAttribute('data-state'); };
    /* ---- a card: played on arrival, or at rest (going back, reduced motion) ---- */
    let cur = -1, gen = 0;
    const show = async (k, play) => {
      const g = ++gen, mine = () => g === gen && alive(), cur0 = cur; cur = k; Object.assign(hostEl.__see, { cur: k, phase: play ? 'playing' : 'resting' });
      if (P1080 && play && window.VMoves && VMoves.forcedValue && VMoves.forcedValue() === true) VMoves.setReduced(null);   /* option pictures left motion switched off (#66 (6)) */
      glow(false); lightMade(false); rate(1); held = null; flyL.replaceChildren(); tokL.replaceChildren(); cap.replaceChildren(); ans.replaceChildren();
      composed = false;
      if (footNeeded && (!formEl || formSolved || !foot.contains(formEl))) mountForm(foot);   /* the form unanswered on every card before the last (a fresh one coming back from it) */
      if (sortInOwn) { formEl = null; if (k < 0) mountForm(ans); }   /* a sort's form shows on the question card in the board's space */
      paintChrome(k); paintStem(k); tintPic(k); placeV2(k); applyCrop(k);
      /* before the card that opens the model, the picture is empty: not even the scene's labels show (SEE.10) */
      if (vf) stage.style.visibility = opened(play && !REDUCED() ? k - 1 : k) ? '' : 'hidden';
      const fromQ = cur0 === -1 && k === 0 && play && !REDUCED();
      if (qstemOn) { if (k < 0) { qstem.hidden = false; qstem.style.opacity = ''; qEl.style.visibility = 'hidden'; }
        else if (fromQ) { qEl.style.visibility = ''; qEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MORPH, easing: EASE_OUT });
          qstem.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORPH * 0.6, easing: EASE_OUT, fill: 'forwards' }).finished.then(() => { if (cur !== -1) { qstem.hidden = true; qstem.getAnimations().forEach(a => a.cancel()); } }, () => {}); }
        else { qstem.hidden = true; qEl.style.visibility = ''; } }
      if (k < 0) {   /* the question card (SEE.4): the stem unlit, the question's own picture where it has one, the empty board; nothing moves or sounds; › glows once there has been time to read */
        paintBoard(-1, true); await (vf ? vmRestAt(-1) : (drawAt(-1), null)); if (!mine()) return;
        hostEl.__see.phase = 'rest'; setTimeout(() => { if (mine()) glow(true); }, REDUCED() ? 0 : HOLD); return; }
      const c = cards[k], fs = seeFacts(c), anim = play && !REDUCED(), sd = sends[k];
      if (NEW && play) nextB.disabled = true;   /* no moving on until the card has played (SEE.6), whatever motion setting it plays under */
      const settled = () => { if (!mine()) return; hostEl.__see.phase = 'rest'; if (NEW) nextB.disabled = cur >= N - 1; glow(true); if (cur >= N - 1) flowEnd(); };
      paintBoard(k, !anim);
      if (!anim) {
        if (foot.dataset.hold) { foot.dataset.hold = ''; foot.style.opacity = ''; }   /* at rest the form shows at once */
        await (vf ? vmRestAt(k) : (drawAt(k), null)); if (!mine()) return;
        if (c.find) { unrestPic(); lightMade(true); if (sortInOwn) await answerIntoOwn(false); else await answerAt(false); if (!mine()) return; }
        paintCap(k, false);
        if (c.find && footNeeded) await solveForm(false);
        if (sd) { await wait(30); if (!mine()) return; await placeTokens(k, false); }
        return settled(); }
      if (sd && F[sd.id].ppl) F[sd.id].ppl.classList.remove('sc-sent');   /* the tokens leave from their fact */
      await wait(fromQ ? MORPH : ENTER); if (!mine()) return;   /* the words light first (from the question card, once its stem has moved up) */
      if (V2() && cur0 === -1 && k === 0 && card.classList.contains('sc-move')) { await wait(750); if (!mine()) return; }   /* the question card's options settle first (SEE.17) */
      /* 26 Nov 2026 (Admin, G4 Q22 again: "the text of 2 of 3 is still persistent and the step 3 of 3 basically overlaps the step 2 of 3"):
         the 25 Nov fix faded the held numbers only after the move, while the question's own form had already come in under them. A find
         card answered in its own form (family D, no built answer) has nowhere to fly them, so they are not held: they clear with their
         facts, before the form comes in (SEE.17: no words over other words, at any moment). */
      /* 26 Nov 2026 (Admin, G4 Q7: "Overlapping of text shouldn't happen"; Issues #237, its recommended option): on a find card with a built
         answer the held numbers stood where their facts were through the caption's head, the read time and the move, while the caption and
         the question's own form came in beside them (Q7: '11' over 'Bigger share:'). Now a held number no slot of the built answer uses
         fades with its fact, at once, and while any number is held to fly, the caption's head and the form wait until it has landed in
         the answer (SEE.17: no words over other words, at any moment). */
      /* 26 Nov 2026 (Issues #263, G4 Q819, Q825): a sort built into the question's own form held the facts' numbers too, and nothing ever
         flew or cleared them, so 4, 3, 1/2 … stood at full size over the match's heads and tiles at rest. A sort's numbers clear with their
         facts, as family D's do, before its form comes in (SEE.9, SEE.17) */
      let late = false;
      const footIn = () => { if (foot.dataset.hold) { foot.dataset.hold = ''; fitOwn(); ccFadeIn(foot); } };
      if (NEW && c.find) { if ((FAM === 'D' && !dBuilt) || sortInOwn) { held = null; flyL.replaceChildren(); } else { holdNums(); dropUnbuilt(c.build); late = !!held && !sortInOwn; } Object.values(F).forEach(x => { if (!x.el.classList.contains('sc-wait')) x.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ENTER, fill: 'forwards' }); }); await wait(ENTER); if (!mine()) return;
        Object.values(F).forEach(x => { if (!x.el.classList.contains('sc-wait')) { x.el.classList.add('sc-gone'); x.el.getAnimations().forEach(a => a.cancel()); } }); composed = true;
        if (late) cap.replaceChildren(); else footIn(); }   /* the board clears before the answer's words come */
      if (NEW && !late) { paintCap(k, 'head'); const cs = String(c.say || ''), hd = cs.indexOf(':') >= 0 ? cs.slice(0, cs.indexOf(':')) : cs, nw = hd.split(/\s+/).length, rd = TM.read_ms || [900, 300, 2600]; await wait(Math.min(rd[2], rd[0] + rd[1] * nw)); if (!mine()) return; }   /* 1 what the question gives, read; 2 the picture; 3 the conclusion */
      if (c.find) {
        const mv = vf ? (() => { const done = NEW ? (rate(TM.move_rate || 0.8), () => rate(1)) : pace(1); return settle(vmPlayList(k, mvOf(k), true), (NEW ? (TM.move_cap_ms || 8000) : 7000) * Math.max(1, new Set(mvOf(k).map(id => (/^[a-z]+:([^.:,]+)$/.exec(String(id)) || [])[1]).filter(Boolean)).size)).then(done, done); })() : (drawAt(k), Promise.resolve());
        await wait(mvOf(k).length ? BEAT : 0); if (!mine()) return;
        unrestPic(); lightMade(true);
        if (NEW) { await mv; if (!mine()) return; if (sortInOwn) await answerIntoOwn(false); else await answerAt(false);
          if (!sortInOwn && held && await flyHeld()) { if (!mine()) return; } else { ans.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MORPH, easing: EASE_OUT }); await wait(MORPH); } if (!mine()) return;
          if (late) { paintCap(k, 'head'); footIn(); await wait(ENTER); if (!mine()) return; }   /* the numbers have landed: the caption's head and the form come in now */
          await showTail(); }   /* the answer fades in where it stands, then its words; nothing crosses them */
        else if (sortInOwn) await answerIntoOwn(true); else await answerAt(true);
        await mv; if (!mine()) return;
        if (!NEW) { paintCap(k, true); await wait(ENTER); if (!mine()) return; }
        if (footNeeded) await solveForm(true); return settled(); }
      /* a card that works several lettered figures one after another (KIT.26 follow: fold:A, fold:B, fold:C, fold:D) gets the move cap once per
         figure, so the last figures are not cut short and jumped to their rest (Admin, 30 Nov 2026, G4 W115: "each of the four needs to play") */
      const figN = l => Math.max(1, new Set([].concat(l || []).map(id => (/^[a-z]+:([^.:,]+)$/.exec(String(id)) || [])[1]).filter(Boolean)).size);
      const runs = runsOf(k), done = vf ? (NEW ? (rate(TM.move_rate || 0.8), () => rate(1)) : pace(runs.length > 1 ? 4 : 1)) : () => {};   /* a repeat card plays its runs quickly, one pace for the whole card (SD.21) */
      for (let i = 0; i < runs.length; i++) {
        if (vf) await settle(vmPlayList(k, runs[i], i === 0), (NEW ? (TM.move_cap_ms || 8000) : 7000) * figN(runs[i]));
        else if (i === 0) await playDrawn(k, g);
        if (!mine()) return done();
        if (runs.length > 1 && fs[i]) { if (NEW) await riseFrom(k, [fs[i]], mine); else await rise([F[fs[i].id].el], true); if (!mine()) return done(); } }
      done();
      if (vf && mvOf(k).length) { await vmRestAt(k); if (!mine()) return; }   /* the moves end on the picture as it rests (a label caught mid-move, a 1/5 half drawn, is drawn whole) */
      if (runs.length === 1) { if (NEW) await riseFrom(k, fs, mine); else await rise(fs.map(f => F[f.id].el), true); if (!mine()) return; }
      if (sd) { await placeTokens(k, true); if (!mine()) return; }
      if (NEW) { await showTail(); if (!mine()) return; } else { paintCap(k, true); await wait(ENTER); } settled(); };
    const to = (k, play) => { if (k < -1 || k >= N) return; show(k, play); };
    prevB.onclick = () => to(cur - 1, false); nextB.onclick = () => to(cur + 1, true); again.onclick = () => show(cur, true);
    dotBs.forEach((d, i) => { d.onclick = () => { if (i - 1 > cur && nextB.disabled) return; if (i - 1 !== cur) to(i - 1, i - 1 > cur); }; });
    const onKey = e => { if (!alive() || e.defaultPrevented) return; if (e.target && e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); if (!nextB.disabled) to(cur + 1, true); } else if (e.key === 'ArrowLeft') { e.preventDefault(); to(cur - 1, false); } };
    document.addEventListener('keydown', onKey);
    let sx = null, sy = 0;
    card.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('button')) return; sx = e.clientX; sy = e.clientY; });
    card.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.5 * Math.abs(dy)) { if (dx < 0) to(cur + 1, true); else to(cur - 1, false); } });
    card.addEventListener('pointercancel', () => { sx = null; });
    /* wide to narrow (or back) plans the layout afresh: shown again at rest */
    let wasNarrow = canvas.classList.contains('lay-narrow');
    const mo = new MutationObserver(() => { const nw = canvas.classList.contains('lay-narrow'); if (nw === wasNarrow) return; wasNarrow = nw; planLayout(); if (cur >= 0) show(cur, false); });
    mo.observe(canvas, { attributes: true, attributeFilter: ['class'] });
    /* whatever the scene draws, the picture stays clean: count labels the model stacks on one spot are not shown, and each part keeps
       its card's hue */
    let pcT = 0; const pcMo = new MutationObserver(() => { clearTimeout(pcT); pcT = setTimeout(() => { if (alive()) { cleanPic(); tintPic(cur); applyLight(cur); applyCrop(cur); } }, 30); });
    pcMo.observe(live, { subtree: true, childList: true });
    let eBusy = false; const eMo = new MutationObserver(() => { if (eBusy || FAM !== 'E' || !NEW || cur < 0) return; eBusy = true; try { applyCrop(cur); } finally { eBusy = false; } });
    if (FAM === 'E') eMo.observe(live, { subtree: true, childList: true });
    stop = () => { gen++; frameFix = null; rate(1); mo.disconnect(); frameMo.disconnect(); pcMo.disconnect(); clearTimeout(pcT); document.removeEventListener('keydown', onKey); };
    /* before card 1: the picture as the last card leaves it, drawn unseen, gives the frame every card keeps; then the layout */
    hushOn();   /* the picture drawn unseen for the cards' frame makes no sound */
    (async () => { const g = gen; paintStem(-1); picBox.style.opacity = '0'; picBox.style.width = '400px'; picBox.style.height = '300px';   /* unseen, but measurable (visibility would hide it from the measure too) */
      let b0 = null;   /* the picture as card 1 opens it: its labels (lines that leave later, with theirs) stay inside the frame too (Admin, 23 Nov: Q and S cut off at the top) */
      if (vf) { const sc = await vmP; if (sc) { await wait(60); const s0 = live.querySelector('svg'); b0 = s0 && visBox(s0); } if (sc && sc.api.replaySteps) { const keep = keepOf(sc); await settle(sc.api.replaySteps([...cards.map((c, j) => mvOf(j).filter(keep)), []]), 4000); } }
      else if (drawn) drawAt(FIND);
      await wait(60); if (g !== gen || !alive()) return; cleanPic();
      const svg = live.querySelector('svg'); let b = svg && visBox(svg);
      if (b && b0 && b0.width > 0 && b0.height > 0) { const x0 = Math.min(b.x, b0.x), y0 = Math.min(b.y, b0.y), x1 = Math.max(b.x + b.width, b0.x + b0.width), y1 = Math.max(b.y + b.height, b0.y + b0.height); b = { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }; }
      if (b && b.width > 0 && b.height > 0) { const pad = 0.03 * Math.max(b.width, b.height); frameFix = [b.x - pad, b.y - pad, b.width + 2 * pad, b.height + 2 * pad].map(v => +v.toFixed(1)); frameA = frameFix[2] / frameFix[3]; frameAll = frameFix.slice(); holdFrame(); }
      planLayout(); await wait(80); if (g !== gen || !alive()) return; planLayout();   /* again once the form's own styles have settled, before anything is seen */
      if (vf) await vmRestAt(-1); else if (drawn) drawAt(-1);
      if (g !== gen || !alive()) return; picBox.style.opacity = ''; show(-1, false); })().finally(hushOff);   /* the question card first; card 1 plays on the first › (SEE.4) */
  }
    /* EXPERIMENT (G4 Q620; Admin, 1 Dec 2026: "when they tap, the animation of 1, 2, 3, 4 can happen"): an act step answered right by the child
       may name moves the widget plays then, on what the child did (after: ['count'] numbers the group the child tapped). Shown after two
       misses, the step's own plays carry them. */
    const afterRight = (s, shownNow) => { const a = [].concat(s.after || []).map(String); if (shownNow || !a.length || !vmP) return null;
      return Promise.resolve(vmP).then(sc => sc && sc.api.playIds ? sc.api.playIds(a) : null); };
    /* EXPERIMENT, guided play (local only, G4 Q771): an 'act' step's cut. The design system's Counter (Content Canvas createCounter: a big
       number between − and + buttons, each 56 px, so it plays on a phone by taps, no drag; Admin, 1 Dec 2026: "every guided-step interaction
       must be mobile-friendly") under its label, below the step's own picture; each tap recuts the whole (MO-10) live. Check judges the count:
       right, the reply only, the picture left as the child cut it and the Counter locked (Admin, 1 Dec 2026: "That layer of motion is only
       required for See it done"); wrong, its slip by the value, else its miss. solve (the step shown, ladder): the Counter set to the answer,
       then Check. {type: 'act', do: 'cut', label, min, max, start, accept, slips: {v: reply}, miss} */
    /* the act the picture offers for a step's do (models.js actOf: what each number or press does on the picture is the drawing's; the player
       shows the control, judges the number against the step's accept and says the step's words). store: this question's memory across its
       act steps (a whole's count as an earlier step left it), kept by the drawing's act */
    const actStore = {}, actFor = d => (window.VModels && VModels.actOf && vf ? VModels.actOf(vf, d) : null);
    const redraw = f => { vmP = vmScene(live, f ? { ...vf, ...f } : vf); vmAt = null; return vmP; };   /* the figure's own fields kept (its description), the act's picture over them */
    const quietOf = sc => (sc && sc.api && sc.api.quiet ? sc.api.quiet() : null);
    /* the Content Canvas Counter under its label: − and + (56 px), a large number; each tap calls onK(k) */
    const counterOf = (lab, MIN, MAX, k0, onK) => { const ctr = $('div', {}); let k = Math.max(MIN, Math.min(MAX, k0)), binding = null;
      const onV = v => { v = Math.round(+v); if (v === k) return; k = v; onK(k); };
      const CC = window.ContentCanvas;
      if (CC && CC.createCounter) binding = CC.createCounter(ctr, { value: k, min: MIN, max: MAX, onChange: onV });
      else { const out = $('output', {}, String(k)), st = d => () => { const v = Math.max(MIN, Math.min(MAX, k + d)); out.textContent = v; onV(v); };
        ctr.append($('button', { type: 'button', 'aria-label': 'Fewer', onclick: st(-1) }, '−'), out, $('button', { type: 'button', 'aria-label': 'More', onclick: st(1) }, '+')); binding = { set: v => { out.textContent = v; } }; }
      ctr.setAttribute('role', 'group'); ctr.setAttribute('aria-label', lab);
      const host = $('div', { class: 'pl2-count', style: 'display:flex;flex-direction:column;align-items:center;gap:8px' }, $('div', { class: 'cc-label' }, lab), ctr);
      return { host, get: () => k, set: v => { k = v; if (binding && binding.set) binding.set(v); }, lock: () => ctr.querySelectorAll('button').forEach(b => { b.disabled = true; }) }; };
    /* number chips ({pick: 'chips'}; ladder 793, Admin, 1 Dec 2026: an action asks at most about 3 taps): one tap sets the number, MIN to MAX, each
       56 px, wrapping; none lit until the child taps one when the act opens below MIN */
    const chipsOf = (lab, MIN, MAX, k0, onK) => { const ctr = $('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center;max-width:400px' }); let k = k0, chips = [];
      const paint = () => chips.forEach(c => { const on = +c.dataset.v === k; c.setAttribute('aria-pressed', String(on)); c.style.outline = on ? 'calc(var(--cc-selected) + 1px) solid var(--cc-focus)' : ''; c.style.background = on ? 'var(--cc-base)' : ''; c.style.color = on ? 'var(--cc-on-base)' : ''; });
      for (let v = MIN; v <= MAX; v++) { const c = $('button', { type: 'button', class: 'cc-button pl2-chip', 'aria-pressed': 'false', style: 'width:48px;min-width:48px;height:48px;padding:0;font-size:20px;font-weight:700;border-radius:12px;flex:0 0 56px', onclick: () => { if (v !== k) { k = v; onK(k); } paint(); } }, String(v)); c.dataset.v = v; ['width', 'min-width', 'height', 'min-height'].forEach(x => c.style.setProperty(x, '56px', 'important')); c.style.setProperty('padding', '0', 'important'); chips.push(c); ctr.append(c); }
      paint(); ctr.setAttribute('role', 'group'); ctr.setAttribute('aria-label', lab);
      const host = $('div', { class: 'pl2-count', style: 'display:flex;flex-direction:column;align-items:center;gap:8px' }, $('div', { class: 'cc-label' }, lab), ctr);
      return { host, get: () => k, set: v => { k = v; paint(); }, lock: () => chips.forEach(b => { b.disabled = true; }) }; };
    /* an act set by a number (do cut, deal, count; {type: 'act', do, label, min, max, start, accept, slips: {v: reply}, miss, pick?, fold?, shows?}).
       live (a cut): each number draws the picture again, Check judges. Not live (a deal): the number only sets, Check draws the picture for it and
       plays its moves, then judges (Vinay, 1 Dec 2026: "play the animation only when the check step effectively happens"); a press after a check
       lays the picture back as the step opened it. With a prep (a fold before a count, Admin, 1 Dec 2026: the fold is an interaction inside the
       step): one button first, its moves played, then the number wakes. A right count plays the step's shows (what was found). Right: the
       reply only, the picture left as the child made it and the control locked (Admin: "That layer of motion is only required for See it
       done"); wrong: its slip by the value, else its miss. solve (the step shown, ladder): the number set to the answer, then Check. */
    const actNumber = (inp, ok, bad, say) => {
      const A = actFor(inp.do), cnt = inp.do === 'count', W = (A && A.words) || {};
      const lab = String(inp.label || (cnt ? 'How many' : 'Equal parts')), MIN = inp.min != null ? +inp.min : cnt ? 0 : 2, MAX = +inp.max || (cnt ? 12 : 9);
      let k0 = +inp.start || MIN; const carried = A && A.start ? A.start(inp, actStore) : null; if (carried) k0 = carried;
      if (inp.pick === 'chips' && +inp.start < MIN && !carried) k0 = +inp.start || 1;
      let done = false, busy = false, shown = false, stale = false, folded = !(inp.fold && A && A.prep);
      const live = !!(A && A.live && A.draw), atK = k => A && A.draw ? A.draw(vf, k, inp, actStore) : null;
      const loose = () => { redraw(vf); shown = false; };
      const playK = k => { const f = atK(k); redraw(f || vf); shown = true;
        return Promise.resolve(vmP).then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); const ids = f && A.plays ? A.plays(k) : []; return ids.length && sc && sc.api.playIds ? sc.api.playIds(ids) : null; }).catch(() => {}); };
      const onK = k => { if (done) return; if (say) say(''); if (live) return redraw(atK(k)); if (!A || !A.draw) return; if (busy) { stale = true; return; } if (shown) loose(); };
      const C = (inp.pick === 'chips' ? chipsOf : counterOf)(lab, MIN, MAX, Math.max(inp.pick === 'chips' ? -Infinity : MIN, Math.min(MAX, k0)), onK);
      if (live) redraw(atK(C.get()));
      const still = sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); return sc; };
      const paint = () => { const off = done || busy || !folded; C.host.querySelectorAll('button').forEach(b => { b.disabled = off; }); go.disabled = off; C.host.style.opacity = folded ? '' : '0.45';
        if (foldB) { foldB.disabled = folded || busy; foldB.style.display = folded ? 'none' : ''; } };
      const doFold = () => { busy = true; paint(); if (say) say(''); redraw(A.prep(vf, inp));
        return Promise.resolve(vmP).then(sc => { still(sc); return sc && sc.api.playIds(A.prepPlays(inp)); }).catch(() => {})
          .then(() => Promise.resolve(vmP).then(still)).then(() => { busy = false; folded = true; paint(); if (inp.fold.ready && say) say(inp.fold.ready, 'info'); }); };
      const foldB = folded ? null : $('button', { type: 'button', class: 'ghost pl2-fold', style: 'min-height:56px;min-width:140px;font-size:20px;font-weight:700;background:var(--cc-base);color:var(--cc-on-base);border-radius:var(--cc-r-control)', onclick: () => { if (!folded && !busy && !done) doFold(); } }, inp.fold.button || W.button || 'Do it');
      const showFound = () => Promise.resolve(vmP).then(sc => sc && inp.shows ? Promise.resolve(sc.api.playIds([].concat(inp.shows))).catch(() => {}) : null);
      const judge = k => { if ([].concat(inp.accept).map(Number).includes(k)) { done = true; C.lock(); paint(); if (A && A.right) A.right(k, inp, actStore);
          return (inp.shows ? showFound() : Promise.resolve()).then(() => ok(String(k))); }   /* the step's card or the strip says why */
        bad('Not quite. ' + ((inp.slips || {})[String(k)] || inp.miss || (cnt ? 'Count again.' : 'Look again.'))); };
      const go = $('button', { class: 'go', onclick: () => { if (done || busy || !folded) return; const k = C.get();
        if (live || !A || !A.draw) return judge(k);
        busy = true; paint(); playK(k).then(() => { busy = false; paint(); judge(k); if (stale && !done) { stale = false; loose(); } }); } }, 'Check');
      const el = $('div', {}, foldB ? $('div', { style: 'display:flex;justify-content:center;margin-bottom:10px' }, foldB) : '', C.host, $('div', { class: 'ctl' }, go));
      paint();
      el.solve = () => (folded ? Promise.resolve() : doFold()).then(() => { C.set(+[].concat(inp.accept)[0]); if (live && A.rows && inp.on != null) redraw(atK(C.get())); busy = false; done = false; paint(); go.click(); });   /* shown: the number set, Check plays it on the picture the child keeps */
      el.keeps = !!(A && A.keeps); el.rows = !!(A && A.rows && inp.on != null);   /* rows: the cut drawn here stays when shown; the whole picture is not drawn again after */
      return el; };
    /* an act made by presses (do fold; {type: 'act', do, button, again, max, accept, slips: {n: reply}, miss}): one big button per press (Admin,
       1 Dec 2026: phone, touch only, no slider), each press the picture's own next move; Start again draws the picture as the act opens it. Check
       judges how many presses were made, and plays nothing. */
    const actPress = (inp, ok, bad, say) => {
      const A = actFor(inp.do), W = (A && A.words) || {}, MAX = +inp.max || (A && A.max) || 3; let n = 0, busy = false, done = false, sc0 = null, pend = false;
      const still = sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); return sc; };
      const open = () => { redraw(A && A.prep ? A.prep(vf, inp) : vf); return Promise.resolve(vmP).then(sc => { sc0 = sc; return still(sc); }); };
      const lab = $('div', { class: 'cc-label', 'aria-live': 'polite' }), paint = () => { lab.textContent = (inp.label || W.label || 'Done') + ': ' + n; pressB.disabled = done || busy || n >= MAX; againB.disabled = done || busy || !n; go.disabled = done; if (!busy && pend) { pend = false; go.click(); } };
      const pressB = $('button', { type: 'button', class: 'ghost pl2-fold', style: 'min-height:56px;min-width:140px;font-size:20px;font-weight:700;background:var(--cc-base);color:var(--cc-on-base);border-radius:var(--cc-r-control)', onclick: () => { if (busy || done || n >= MAX || !sc0 || !A) return; busy = true; n++; if (say) say(''); paint();
        Promise.resolve(sc0.api.playIds(A.press(n))).catch(() => {}).then(() => { still(sc0); busy = false; paint(); }); } }, inp.button || W.button || 'Do it');
      const againB = $('button', { type: 'button', class: 'ghost', style: 'min-height:56px;min-width:120px', onclick: () => { if (busy || done || !n) return; n = 0; busy = true; paint(); open().then(() => { busy = false; paint(); }); } }, inp.again || W.again || 'Start again');
      const go = $('button', { class: 'go', onclick: () => { if (done) return; if (busy) { pend = true; return; }   /* a Check pressed while the picture still moves is judged once it rests */
        if ([].concat(inp.accept).map(Number).includes(n)) { done = true; paint(); return ok(String(n)); }
        bad('Not quite. ' + ((inp.slips || {})[String(n)] || inp.miss || 'Look again.')); } }, 'Check');
      const el = $('div', {}, $('div', { class: 'pl2-count', style: 'display:flex;flex-direction:column;align-items:center;gap:10px' }, lab, $('div', { style: 'display:flex;gap:12px;flex-wrap:wrap;justify-content:center' }, pressB, againB)), $('div', { class: 'ctl' }, go));
      open().then(paint); paint();
      el.solve = () => { const want = +[].concat(inp.accept)[0]; busy = true; paint();
        (n === want || !A ? Promise.resolve() : open().then(sc => { n = 0; let ch = Promise.resolve(); for (let j = 1; j <= want; j++) ch = ch.then(() => { n = j; paint(); return sc.api.playIds(A.press(j)); }); return ch; }))
          .catch(() => {}).then(() => { still(sc0); busy = false; paint(); go.click(); }); };
      return el; };
    const actOf = (inp, ok, bad, say) => { const A = actFor(inp.do); return (A && A.control === 'press' ? actPress : actNumber)(inp, ok, bad, say); };
    /* EXPERIMENT, guided ladder (local only, 1 Dec 2026, G4 W110): an 'act' step whose action is a move the child starts: one big button (its
       label the step's words, input.button) plays the step's own moves (the call's step play: e.g. try a cut, fold it) on the steps' picture, the
       widget writes its own verdict, and the step is done. Nothing to judge, so no miss; the move is the child's, played once, never again after.
       {type: 'act', do: 'move', button} */
    const actMove = (inp, ids, ok) => {
      let done = false;
      const go = $('button', { class: 'go', type: 'button', style: 'min-height:48px;min-width:160px;font-size:18px', onclick: () => { if (done) return; done = true; go.disabled = true;
        Promise.resolve(vmP).then(sc => sc && ids.length ? Promise.race([Promise.resolve(sc.play(ids)).catch(() => {}), new Promise(r => setTimeout(r, +inp.wait || 8000))]) : null).then(() => new Promise(r => setTimeout(r, 400))).then(() => ok('done'));   /* a move whose promise never settles (MO-05 try on a circle) still ends the step */ } }, String(inp.button || 'Do it'));
      const el = $('div', {}, $('div', { class: 'ctl' }, go));
      el.solve = () => go.click();
      return el; };
    /* EXPERIMENT, the ladder (local only, G4 W614, the kite; Admin, 1 Dec 2026: "the thinking should move to the child"): MO-08's quiet lay (models.js
       api.quiet). do 'lay' {on, label, min, max, start, accept, slips, miss, cue}: a Counter (big − and +, the phone rule) sets how many copies of the piece
       lie on whole `on`; each value lays them at once, with no verdict and no colour, and Check judges the count. do 'try' {on: [wholes], cue, slips:
       {whole: reply}, miss, done}: a tap on a whole lays the piece's own number of copies on it, quietly, and they stay; Check judges that every whole in
       `on` is laid. Neither plays a move: the picture is what the child made. solve (two misses): the right count laid, or every whole laid, then Check. */
    const actLay = (inp, ok, bad, say) => {   /* do 'lay' {on, slips: {few, many, turn}, cue, other}: the widget's own lay_copy (a tap on whole `on`, one copy a
      tap), take_back and turn_over (its controls, shown as big buttons); Check asks the widget whether the copies are right (count and facing) */
      const on = String(inp.on), W = ((actFor('lay') || {}).words) || {}, wd = (k, d) => String(inp[k] || W[k] || d || ''), ctl = $('div', { class: 'pl2-count', style: 'display:flex;gap:10px;justify-content:center;flex-wrap:wrap' }); let done = false, api = null, q = null;
      if (vmP) vmP.then(sc => { if (!sc) return; q = quietOf(sc); if (!q) return; q.clear(); api = sc.api; if (api.one) api.one(false); if (sc.api.tapOnly) sc.api.tapOnly(null);
        (q.controls('lay') || []).forEach(c => ctl.append($('button', { type: 'button', class: 'ghost', 'data-move': c.move, style: 'min-height:48px;min-width:120px;font-size:16px',
          onclick: () => { if (done) return; q.press(c.id, on); if (say) say(c.id === 'turn' ? (q.turned() ? wd('turned') : wd('back')) : '', 'info'); } }, c.label)));
        if (api.onTap) api.onTap((key, was, unpick) => { if (done) return; if (unpick) unpick(); key = String(key);
          if (key !== on) { if (say) say(wd('other').replace('{on}', on), 'info'); return; }
          const k = q.layOne(on); if (say) say(wd('laid', '{n} laid.').replace('{n}', k), 'info'); }); });
      const go = $('button', { class: 'go', onclick: () => { if (done || !q) return; const r = q.check(on);
        if (!r.n) { if (say) say(wd('cue'), 'info'); return; }   /* nothing laid yet is not a try */
        if (r.ok) { done = true; go.disabled = true; ctl.querySelectorAll('button').forEach(b => { b.disabled = true; }); if (api && api.onTap) api.onTap(null); return ok(String(r.n)); }
        bad('Not quite. ' + ((inp.slips || {})[r.slip] || inp.miss || 'Look again.')); } }, 'Check');
      const el = $('div', {}, ctl, $('div', { class: 'ctl' }, go));
      el.solve = () => { if (!q) return; q.solve(on); done = false; go.click(); };
      return el; };
    const actTry = (inp, ok, bad, say) => {   /* do 'try' {on: [wholes], auto?, then?, cue, slips: {whole: reply}, miss, done}: a tap on a whole in `on` lays the
      piece's own number of copies on it, sliding in from the piece (the widget's quiet_try, flown); a drag lays them where the child let go. auto (the
      ladder, Admin 1 Dec 2026: "When they click on it, it does the animation, and then the second question"): once every whole in `on` is laid and the
      copies have landed, the step goes on, with no Check. then {ask, type: 'choose', options} (Admin, 1 Dec: "you can technically have a 2A behind the
      scenes, where the 'Does it fit?' question comes in there"): the same step then asks it, in place of its own words, and is done when it is answered
      right; its misses are the step's. Else Check judges that every whole in `on` is laid */
      const want = [].concat(inp.on).map(String), laid = new Set(), W = ((actFor('try') || {}).words) || {}; let done = false, api = null, landing = Promise.resolve(), cw = null;
      const offTap = () => { if (api && api.onTap) api.onTap(null); };
      const finish = () => { if (done) return; done = true; go.disabled = true; offTap(); Promise.resolve(vmP).then(sc => { const q = quietOf(sc); if (q && q.drag) q.drag(null); }); ok(want.join(', ')); };
      const askThen = () => { if (cw || done) return cw; const T = inp.then; offTap(); Promise.resolve(vmP).then(sc => { const q = quietOf(sc); if (q && q.drag) q.drag(null); });
        const pane = el.closest('.sx-pane, .step'), title = pane && pane.querySelector('.sx-title, .ask'); if (title) { title.textContent = T.ask; tex(title); } else el.prepend(txt('div', T.ask, 'sx-title'));
        cw = widget(uiOf(T, it), () => finish(), m => bad(m)); el.append(cw); if (say) say('', 'info'); return cw; };
      const next = () => inp.then ? askThen() : finish();
      const layOn = (q, key, fly) => { if (!q || laid.has(key)) return Promise.resolve(); laid.add(key); return Promise.resolve(q.tryOn(key, fly)); };   /* the widget's quiet_try */
      const took = (q, key, fly) => { if (done || cw) return; key = String(key);
        if (!want.includes(key)) { if (say) say((inp.slips || {})[key] || inp.cue || '', 'info'); return; }   /* a whole not to be laid now: its word, not a miss */
        landing = layOn(q, key, fly); const all = want.every(x => laid.has(x));
        if (all && (inp.auto || inp.then)) { landing.then(() => setTimeout(next, 350)); return; }
        if (say) say(all ? (inp.done || W.done || '') : '', 'info'); };
      if (vmP) vmP.then(sc => { if (!sc) return; const q = quietOf(sc); api = sc.api; if (api.one) api.one(false); if (sc.api.tapOnly) sc.api.tapOnly(null);
        if (api.onTap) api.onTap((key, on, unpick) => { if (unpick) unpick(); took(q, key, true); });
        if (q && q.drag) q.drag(k => took(q, k, false)); });   /* the widget's drag_piece: a drop on a whole is the same as a tap on it, laid where it was let go */
      const go = $('button', { class: 'go', onclick: () => { if (done) return;
        const rest = want.filter(x => !laid.has(x));
        if (!rest.length) return landing.then(finish);
        bad('Not quite. ' + (inp.miss ? inp.miss + ' ' : '') + 'Still to lay: ' + rest.join(', ') + '.'); } }, 'Check');
      const el = $('div', {}, $('div', { class: 'ctl', style: inp.auto || inp.then ? 'display:none' : '' }, go));
      /* shown (two misses): every whole laid, then the question's own answer filled in (its widget's solve), or the step done */
      el.solve = () => vmP.then(sc => { const q = quietOf(sc); return Promise.all(want.map(x => layOn(q, x, true))); }).then(() => new Promise(r => setTimeout(r, 350)))
        .then(() => { if (!inp.then) return finish(); const w2 = askThen(); if (w2 && typeof w2.solve === 'function') return w2.solve(); finish(); });
      return el; };
    /* EXPERIMENT, the move Hint on a phone ("Play with the apple", off the ladder's path; today's Playground needs the wide panels): its
       'parts' form in the stacked layout with the act's own controls. The Counter recuts the whole, a tap colours a part, a line counts
       both; nothing is judged. From the question's playground {form: 'parts', min, max, learn, do} */
    function playFree() {
      const P = it.playground || {}; draw(0);
      if (!vf || P.form !== 'parts') return stepByStep();
      const line = $('div', { class: 'fb info', 'aria-live': 'polite' }), tapBox = $('div', { style: 'display:none' });
      const count = () => Promise.resolve(vmP).then(sc => { const c = sc && sc.api && sc.api.picks ? sc.api.picks().size : 0;
        line.textContent = C.get() + ' equal parts · ' + c + ' coloured'; });
      const taps = () => { tapBox.replaceChildren(vmTapWidget({ type: 'tap_picture', accept: -1, many: true, _inStep: true }, vmP, () => {}, () => {})); count(); };
      const A = actFor('cut'), cutTo = k => redraw(A && A.draw ? A.draw(vf, k, {}, actStore) : vf);
      const C = counterOf('Equal parts', +P.min || 2, +P.max || 9, +P.start || 4, k => { cutTo(k); taps(); });
      cutTo(C.get()); taps();
      live.addEventListener('click', () => setTimeout(count, 60));
      right.append(...[P.do && txt('div', P.do, 'ask'), C.host, line, tapBox].filter(Boolean)); }
  /* EXPERIMENT, the ladder on the phone's stacked layout (?flow=ladder; Admin, 1 Dec 2026: "this becomes a mobile screen"): the forms are
     mounted one after another, as See it done's own Try it again mounts On your own (flowEnd's again), each carrying the ladder's state */
  const ladderTo = (f, st, line, where) => { if (line && where) { const b = $('div', { class: 'fb ' + (f === 'see' ? 'bad' : 'info') }, line); where.append(b); }
    setTimeout(() => { const c = hostEl.__p2inner; hostEl.__p2inner = null; if (c) c(); stop(); stop = () => {}; if (opts.onForm) opts.onForm(f); hostEl.__p2inner = mount(hostEl, it, f, { ...opts, flowState: st }); }, 1400); };
  const ladderOwn = () => { const FS = opts.flowState || {}; let wrong = FS.wrong || 0, ended = false; const finalTry = !!FS.finalTry, hasSteps = !!(it.steps && it.steps.length);
    const line = $('div', { class: 'fb' }), say = (t, tone, hint) => { line.className = 'fb ' + (tone || ''); line.replaceChildren(txt('span', t)); if (hint) line.append($('div', { class: 'hint' }, '💡 ' + hint)); tex(line); };
    const nextB = () => { if (opts.onNext && !right.querySelector('.pl2-next')) right.append($('button', { class: 'go pl2-next', type: 'button', style: 'margin-top:12px', onclick: () => opts.onNext() }, 'Next question')); };   /* the ladder's end on a phone: the way on */
    const play = !(flowP && flowP.ladder) && !finalTry && opts.onPlay ? $('button', { class: 'ghost', type: 'button', style: 'margin-top:12px;min-height:44px', onclick: () => opts.onPlay() }, (flowP && flowP.playLabel) || 'Play with it') : null;
    ownForm(undefined, { check: () => {}, note: m => say(m, 'ok'), refresh: () => {}, rest: () => {}, pic: () => {}, corner: () => {},
      bad: m => { if (ended) return; wrong++;
        if (finalTry) { ended = true; say('Not quite.', 'bad', String(m || '').replace(/^Not quite\.\s*/, '') || null); if (play) play.remove(); nextB(); return; }
        if (wrong === 1) { say('Not quite. Try again.', 'bad', it.hint || String(m || '').replace(/^Not quite\.\s*/, '')); return; }
        if (hasSteps && !FS.stepsSeen) { ended = true; say('Let’s do it together, step by step.', 'info'); ladderTo('steps', { wrong, stepsSeen: true, tries: 3, say: 'Let’s do it together, step by step.' }); return; }
        ended = true; say('Not quite. Here is how it is done.', 'bad'); ladderTo('see', { wrong, stepsSeen: true, tries: 3 }); },
      ok: () => { ended = true; say(rightLine(it), 'ok'); if (play) play.remove(); nextB(); } });
    if (!it.figure && !CCQ) { stage.remove(); hostEl.querySelector('.player').classList.add('solo'); }   /* as On your own with no picture of its own, outside the flow */
    right.append(line); if (play) right.append(play); };
  function stepByStep() {
    let alive = true; { const was = stop; stop = () => { alive = false; was(); }; }   /* a step's delayed opening is dropped once the form changes */
    if (!it.steps?.length) { draw(0); right.append($('div', { class: 'fb info' }, 'Knowledge: told as a fact in See it done; there is no Step by step (QUESTION.8).')); return; }
    const box = $('div', { class: 'steps' }); right.append(box); draw(0);
    const begin = () => { const pane = openingPane(); pane.append(...readFirstGo(() => { pane.remove(); show(0); })); box.append(pane); };   /* STEP.1 */
    if (opts.flowState && opts.flowState.say) right.insertBefore($('div', { class: 'fb info' }, opts.flowState.say), box);   /* EXPERIMENT, the ladder: why the steps opened */
    const show = i => { spotStep(i < n ? i : null);   /* KIT.26 */
      if (i === n && closeStep) {   /* the closing step: On your own's input (16 Nov, G4 Q213) */
        const card = $('div', { class: 'step active own-step' }, $('div', { class: 'lab' }, 'On your own'));
        if (OWN.length === 1) card.append(txt('div', closeItem().title, 'ask'));
        box.append(card); ownStep(card, null, () => { if (alive) show(n + 1); }, flowP && flowP.ladder ? () => ladderTo('see', { wrong: Math.max(2, (opts.flowState || {}).wrong || 0), stepsSeen: true, tries: 3 }, 'Not quite. Here is how it is done.', card) : null); card.append($('div', { class: 'note' }, 'Interaction · On your own’s input, as the question asks it'));
        card.querySelectorAll('.cc-theme').forEach(followTheme); return; }
      if (i >= n) { box.append(txt('div', soLine(it), 'final')); const ln = learnedNote(it); if (ln) box.append(ln); if (it.check) box.append(checkNote(it.check));
        if (flowP && flowP.ladder) { box.append($('div', { class: 'fb ok' }, 'You worked it out, step by step.')); if (opts.onNext) box.append($('button', { class: 'go', type: 'button', style: 'margin-top:12px', onclick: () => opts.onNext() }, 'Next question')); }   /* EXPERIMENT, the ladder ends with success */
        return; }
      const s = it.steps[i]; let miss = 0, cardEl; const c = STAGE(s.stage);
      if (i > 0) dropVerdicts();   /* the step before's words on the picture leave as this step opens (W603) */
      if (vf && ([].concat(s.opens || []).length || s.from === 'start')) vmTo(i, true);   /* the step opens on its own moves, guarded as See it done (#13) */
      const ctx = { q: { q: it.stem, id: it.item_id }, addHits: h => { const svg = live.querySelector('svg'); svg.insertAdjacentHTML('beforeend', h); return svg; }, letters: lettersBeside() };
      const fin2 = () => { if (s.view === 'piece' && vmP) vmP.then(sc => { const q = quietOf(sc); if (q && q.two) q.two(true); });   /* EXPERIMENT, the ladder: the piece view's answer shows 2 of the piece */
        if (hushing) { hushing = false; VMoves.hush(false); } live.classList.remove('vm-plain'); const d = cardEl; d.classList.remove('active'); d.classList.add('done'); [...d.querySelectorAll('button, input')].forEach(x => { x.setAttribute('tabindex', '-1'); }); d.querySelectorAll('.ctl, .reasons, .pl2-at, .sx-answer').forEach(x => x.setAttribute('inert', '')); d.append(txt('div', s.reason || '', 'because')); if (act) { const f = d.querySelector('.pl2-act-say'); if (f) f.remove(); } if (shownNow) { d.querySelectorAll('.at-verdict.ok, .at-fb').forEach(x => x.remove()); [d, typeof w === 'object' && w].forEach(h => h && h.querySelectorAll && h.querySelectorAll('.at-field.ok').forEach(x => x.classList.replace('ok', 'show'))); }   /* a typed answer the player filled in after the misses is shown, not the child's: the typed bar's own shown look (B170) */   /* EXPERIMENT, the ladder: a step shown done after two misses says its reply only, never the input's 'Correct · Right.' */ if (s.work) d.append(txt('div', s.work, 'work'));   /* the card the child answered on stays (STEP.24) */
        const m = (s.picture || []).length; let j = 1;
        if (act && shownNow && s.input.do === 'cut' && !(w && w.rows)) { vmP = vmScene(live, vf); vmAt = null; }   /* EXPERIMENT (guided play): shown, its own moves */
        const next = () => { draw(i + 1); let moving = null; if (CCQ && w && w.ccS && !w.ccS.done) moving = w.ccS.took ? w.ccS.end : w.ccS.hand();   /* CC: the right answer handed to the board, which plays what follows (as stepPanels) */ else if (act && (!shownNow || actQ || (w && w.keeps))) { vmAt = i; moving = actQ ? null : afterRight(s, shownNow); }   /* the ladder's lay and try (792): the picture is what was laid, shown or not; their declared moves are See it done's */ else if (vf) { if ([].concat(s.plays || []).length) moving = vmTo(i); else if ([i - 1, i - 0.5].includes(vmAt == null ? -1 : vmAt)) vmAt = i; }
          /* the next step opens only once this step's moves have played and its verdict has been seen (Hithesh, 16 Nov, G4 Q205: "the
             confirmation animation related to step 2 is happening when I am already in the next step"): as See it done, one
             step at a time; a step that plays nothing moves on at once. A form left meanwhile opens nothing (alive) */
          if (!moving) return show(i + 1);
          Promise.resolve(moving).catch(() => {}).then(() => new Promise(r => setTimeout(r, HOLD))).then(() => { if (alive) show(i + 1); }); };   /* answered: the picture as See it done has it at this step (#13) */
        if (m < 2) return next();
        pic(it, i + 1, true, null, false, j);
        const tm = setInterval(() => { if (++j > m) { clearInterval(tm); return next(); } pic(it, i + 1, true, null, false, j); }, 800); };
      let finned = false; const fin1 = () => { if (finned || !alive) return; finned = true; fin2(false); };
      const played = [...L.slice(0, i + 1).flatMap(x => [].concat(x.opens || [])), ...L.slice(0, i).flatMap(x => [].concat(x.plays || []))];   /* the moves so far, this step's opening with them: the drawing judges a share it has dealt (models.js dealt) */
      /* EXPERIMENT, guided play on the phone's stacked layout (G4 Q771): an act step as in the panels; its reply is said on its card, as the
         step's words; the ladder (?flow=ladder): two misses show it done, two on the last step open See it done */
      const act = !!vf && s.input?.type === 'act', actTap = act && s.input.do === 'tap', actQ = act && ['lay', 'try'].includes(s.input.do), ladder = !!(flowP && flowP.ladder); let shownNow = false;
      const actLine = $('div', { class: 'fb pl2-act-say' }), actSay = (m, tone) => { actLine.className = 'fb pl2-act-say ' + (tone || 'bad'); actLine.textContent = String(m || '').replace(/^Not quite\. /, ''); tex(actLine); };
      const tapIn = !!vf && (['tap_model', 'tap_picture', 'slide_model'].includes(s.input?.type) || actTap), ui = tapIn || act ? null : uiOf(s.input, it), one = pickOne(ui); let showed = false;
      /* PV-179's first-time cue (the dimmed tap zone, once a session, on the ladder) is retired: a step answered by tapping the picture plays
         Content Canvas's practice cue (behaviour:first-cue, D2) through its targets' layer (pt.cue(), AnswerTypes.pictureTargets) */
      /* EXPERIMENT, the ladder: the step's own picture (Admin, 1 Dec 2026: "each of the steps can have their own images"): a step with view 'piece' shows the piece only (MO-08's piece view), any other the whole picture */
      if (vf && vmP) vmP.then(sc => { const q = quietOf(sc); if (q && q.view) q.view(s.view === 'piece' ? 'piece' : 'all'); });
      /* a first miss shows the move (STEP.24), in the stacked layout as in the panels */
      let hushing = false;
      const missPlay = () => { if (!vf || !vmP) return; Promise.all([vmP, designsFor(chapterOf(it)), tapIn && w && w._missDone ? w._missDone : null]).then(([sc, D]) => { if (!sc || !alive || !sc.api.playIds) return;
          const st = actStepOf(it, s, D), ids = missMoves(sc, vf, s, s.after_wrong || (st && st.after_wrong));   /* a step's own after_wrong is the SME's departure (QUESTION.51, WORK.45) and plays in place of its act step's */ if (!ids.length) return;
          const off = () => { if (hushing) { hushing = false; VMoves.hush(false); } };
          hushing = true; VMoves.hush(true); live.classList.add('vm-plain'); setTimeout(off, 9000);
          return Promise.resolve(sc.api.playIds(ids)).catch(() => {}).then(off)
            /* after the miss's move the step opens again on its own opening picture for the retry: nothing the move did stays (Admin, 3 Dec
               2026, G4 Q17: the fold on T unfolded, but the star stayed cut along T). PV-012 shows the move; the retry starts where the step began. On the ladder only (?flow=ladder) */
            .then(() => LADDER && alive ? new Promise(r => setTimeout(r, 1200)) : null)   /* the ladder: the miss's move stays a beat, so the child sees what it points at (G4 Q11 step 2) */
            .then(() => { if (!alive || !LADDER) return; vmAt = null; live.classList.remove('vm-plain');   /* the miss's move wrote no words (vm-plain); the reopened picture writes its own again (G4 Q11 step 2: the title came back empty) */ return ([].concat(s.opens || []).length || s.from === 'start') ? vmTo(i, true, 'back') : i > 0 ? reopenAfter(sc, i) : Promise.resolve(sc.api.reset && sc.api.reset()); })
            /* G44 (789.5-S2 step 2): the miss's moves leave the spotlight on the last sheet they worked (fold:A, fold:D), so the other sheets' taps were
               off the picture until a reload. Once they end, a step answered on the picture gets back the view it opened with, every sheet tappable */
            .then(() => { if (!tapIn || !alive || !sc.api.spotlight) return; const sp0 = spotOf(s.input);   /* a step that follows its moves ('follow') eases back to every sheet first, then follows again for the right answer's moves */
              return sp0 === 'follow' ? Promise.resolve(sc.api.spotlight(null)).then(() => sc.api.spotlight('follow')) : sc.api.spotlight(sp0 || null); }); }); };
      const missed = () => { miss++;
        if (one) markTried(w && w._last);   /* every wrong pick stays crossed out, the one that ends the step too (B218: looked back on, the second looked never picked) */
        if (miss === 1 && CCQ) ccTry(i, w);   /* B156, B019: the first miss shows the try */
        if (act && !(ladder && i === n - 1)) { if (ladder && miss >= 2 && !shownNow && w && w.solve) { shownNow = true; Promise.resolve(w._missDone).then(() => new Promise(r => setTimeout(r, 1200))).then(() => { if (alive) w.solve(); }); } return; }
        if (ladder && miss >= 2 && i < n - 1 && !showed) { showed = shownNow = true; takeOver(w, saidOf(s.input), null); return; }   /* EXPERIMENT, the ladder: any step before the last, missed twice, is shown done (its own input filled, its right reply) */
        if (ladder && miss >= 2 && i === n - 1) { ladderTo('see', { wrong: Math.max(2, (opts.flowState || {}).wrong || 0), stepsSeen: true, tries: 3 }, 'Not quite. Here is how it is done.', cardEl); return; }
        if (miss === 1 && window.VMoves && VMoves.hush) missPlay(); if (one) return; if (miss >= MISS_SHOW && !showed && cardEl) { showed = shownNow = true; const got = saidOf(s.input); takeOver(w, got, null, () => { if (got) { const b = $('div', { class: 'sx-show' }, txt('span', 'The answer', 'sx-k'), txt('span', got)); cardEl.insertBefore(b, cardEl.children[2] || null); tex(b); } }); } };
      let w; const xp = xplore(s, () => { if (!alive || !cardEl) return; cardEl.classList.remove('active'); cardEl.classList.add('done'); cardEl.append(txt('div', s.reason || '', 'because'));
        cardEl.append($('button', { class: 'go', type: 'button', onclick: e => { e.currentTarget.remove(); xp.destroy(); show(i + 1); } }, i + 1 >= n ? 'Finish' : 'Next step')); });
      if (xp) { const was = stop; stop = () => { xp.destroy(); was(); }; }
      if (xp) w = xp.controls && !s.input ? xp.controls : widget(uiOf(ccShape(s.input, WXCCPic.answerOf(s.input)), it, false), sounded(() => { xp.stop(); setTimeout(() => { xp.destroy(); fin2(false); }, 700); }, endOf(i)), sounded(() => missed(), 'wrong'), ctx);
      /* a CC question's step on a phone (G4 Q994, 15 Dec 2026: a right count drew no numbers and the name stayed in its square): the answer is
         handed to the board, which plays the step's moves, as stepPanels does; before, this flat Step by step judged the step off the board and
         the picture never moved */
      else if (CCQ) w = ccIn(i, s.input, { ctx, ok: (g, e, shown) => { if (shown) shownNow = true; setTimeout(fin1, 300); }, took: LADDER ? () => setTimeout(fin1, 300) : null, bad: m => { actSay(m || 'Not quite.'); missed(); }, clear: () => actSay('', 'info'), note: m => actSay(m, 'ok'), info: m => actSay(m, 'info') });
      else try { w = actQ ? (s.input.do === 'lay' ? actLay : actTry)(s.input, sounded(() => setTimeout(() => fin2(false), 700), endOf(i)), sounded(m => { actSay(m); missed(); }, 'wrong'), actSay) : act && s.input.do === 'move' ? actMove(s.input, [].concat(s.plays || []), () => setTimeout(() => fin2(false), 300)) : act && !actTap ? actOf(s.input, sounded(() => setTimeout(() => fin2(false), 700), endOf(i)), sounded(m => { actSay(m); missed(); }, 'wrong'), null)
        : tapIn ? vmTapWidget({ ...s.input, ...(actTap ? { type: 'tap_picture' } : {}), _inStep: true, _stepPlays: [].concat(s.plays || []) }, vmP, sounded(got => { stepGot[i] = (got || []).map(String); s.plays = ownPlays(s.plays, stepGot[i], vf);   /* Step by step plays only the lines the child picked (Hithesh, 24 Nov, G4 Q29) */ setTimeout(() => fin2(false), 700); }, endOf(i)), sounded(m => { if (act) actSay(m); missed(); }, 'wrong'), played, takenUpTo(i)) : widget(ui, sounded(() => setTimeout(() => fin2(false), 700), endOf(i)), sounded(() => missed(), 'wrong'), ctx); } catch (e) { w = $('div', { class: 'fb info' }, ''); notServed(it, 'steps', 'see', 'step ' + (i + 1) + ' cannot be played: ' + e.message); setTimeout(() => { if (!alive) return; if (typeof hooks !== 'undefined' && hooks && hooks.toSee) hooks.toSee(); else ladderTo('see', { wrong: 2, stepsSeen: true, tries: 3 }); }, 0); }   /* the fallback ladder: Step by step cannot run, See it done only */ trackTaps(w); if (actTap) w.onEmpty = () => actSay(s.input.cue, 'info'); if (act) w.querySelectorAll('.fb').forEach(f => { f.style.display = 'none'; });   if (ladder) w.querySelectorAll('.ctl button').forEach(b => { b.style.minHeight = '44px'; b.style.minWidth = '88px'; });   /* a phone's tap (KIT.37: 44 px) */ /* EXPERIMENT: an act step's reply is said once, as the step's own words, never the input's 'Right.' beside it */ if (!tapIn && !actQ) vmStill(vmP);   /* QUESTION.27: an answer given off the picture leaves the picture a still */
      const inl = ['numpad', 'keypad'].includes(s.input?.type) && s.ask.includes('___') ? w.querySelector('input') : null;
      const askEl = inl ? (() => { const [a, bb] = s.ask.split('___'); return $('div', { class: 'ask' }, txt('span', a), inl, txt('span', bb)); })() : txt('div', s.ask, 'ask');
      cardEl = $('div', { class: 'step active', style: `--c:${SC(c)}` }, $('div', { class: 'lab' }, ST[c]), askEl, w, ...(act || CCQ ? [actLine] : []), $('div', { class: 'note' }, 'Interaction · ' + (s.why || '')));
      box.append(cardEl); cardEl.querySelectorAll('.cc-theme').forEach(followTheme);   /* as in stepPanels: the page's theme, now it is on the page */
      /* on a phone the steps stack under one another: the step that opens is brought onto the screen, as little as that takes, so the
         picture stays in view where both fit (B105; G4 Q1) */
      if (i > 0 && canvas.classList.contains('narrow')) { const c2 = cardEl; setTimeout(() => { if (alive && c2.isConnected) c2.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }, 150); }
    };
    begin();
  }
  /* what was right in a step, in words, for the step looked back on: the right options, the accepted answer, the picks */
  const rightOf = inp => { if (!inp) return ''; const o = inp.options || [];
    if (o.length) { const r = o.filter(x => Array.isArray(x) && x[1] === 1).map(x => String(x[0])); if (r.length) return r.join(' · '); }
    const a = inp.accept ?? inp.answer ?? inp.want ?? inp.right; if (a == null) return '';
    const ks = (Array.isArray(a) ? (a.every(Array.isArray) ? a[0] : a) : [a]).map(String);
    /* a tap on a picture is kept as its key (cut1, d2-d5, a row's index): the child never sees a key (11 Nov, G4 Q19; Issues #364, G5 Q88):
       the drawing says its keys in words (models.js sayKeys), or '' where the box gives way to the question's answer in words */
    { const said = window.VModels && VModels.sayKeys ? VModels.sayKeys([it.steps_figure, it.figure], ks) : null; if (said != null) return said; }
    return ks.join(', '); };
  /* what the take-over says of a step's answer. A CC picture's tap keys are places on it (a part's, a row's or a dot's number), never
     said to the child (B182): a row of the fraction chart is named by its fraction (G4 Q249: the 1/8 row), any other place is marked
     on the picture */
  const saidOf = inp => { const ks = [].concat((inp && inp.accept) ?? []).map(String);
    if (!CCQ || !inp || !/^tap_/.test(inp.type || '') || !ks.length || !ks.every(k => /^(cut)?\d+(:\d+)?$/.test(k))) return rightOf(inp);
    const p = (CCQ.call || {}).params || {}, n = p.tappable === 'rows' && ks.length === 1 && Array.isArray(p.chart_rows) ? +p.chart_rows[+ks[0]] : 0;
    return n > 1 ? 'the 1/' + n + ' row' : 'marked on the picture'; };
  /* a step's name in the nav: the author's `nav`, else its question cut short ("Halves: what are the steps?" → "Halves") */
  /* the last step is called Final answer (B249; Hithesh, 17 Nov, DL.39): a CC question has no closing step of its own, so its last step is it,
     where it gives On your own's answer; a last step that checks or looks back is called Look back (STEP.52; Admin, 15 Dec 2026, G4 Q827) */
  /* a step's name, whole (B211: every name is listed from the start, none cut off with "…"): the record's, else the question it asks, its
     last sentence before the "?"; the steps list wraps it (step-panels.js) */
  const navName = s => { const SL = it.steps || []; if (CCQ && !closeStep && SL.length > 1 && s === SL[SL.length - 1]) return closeGivesOwn(it) ? 'Final answer' : LOOK_BACK; if (s.nav) return String(s.nav); let t = String(s.ask || s.glance || '').replace(/_{3,}/g, '…').split('?')[0].trim(); const q = t.split(/(?<=[.!]["”']?)\s+(?=[A-Z])/).filter(x => x.trim()); if (q.length > 1 && q[q.length - 1].trim().length >= 12) t = q[q.length - 1].trim(); const c = t.indexOf(':'); if (c >= 8) t = t.slice(0, c).trim(); return t.replace(/[\s=….]+$/, '') || 'Step'; };
  /* Step by step on the StepPanels component (site/step-panels/; KIT.51): the component lays out the panels and keeps
     the nav, looking back and coming back; the player fills it: each step's pane, the picture in its visual slot, and the
     picture as it stood at a step (onLook / onBack). Its parameters come from the host (mount's opts.panels). */
  function stepPanels(spIn, hooks) {
    let alive = true; { const was = stop; stop = () => { alive = false; was(); }; }   /* a step's delayed opening is dropped once the form changes */
    if (vf) designsFor(chapterOf(it));   /* read once, ahead of a first miss (STEP.24) */
    const pictureAt = (k, rest) => { toStepsPic(); spotStep(Math.min(k, n - 1)); return vf ? vmTo(k, false, rest) : (draw(k + 1), Promise.resolve()); };   /* as it stood when step k was answered, nothing moving */
    let closer = null;   /* the closing step, while it is answered: coming back to it with parts on the picture starts it afresh */
    /* a CC board looked back on (B204): the child's board is not rewound (its step waits on it); a second board, drawn from the start and
       taken to the end of step k, every move landed and silent, stands in its place until the child goes back */
    let looked = null;
    const ccUnlook = () => { if (!looked) return; const l = looked; looked = null; try { l.b.destroy(); } catch (e) { /* gone */ } l.host.remove(); if (l.was) l.was.style.visibility = ''; };
    const ccLook = k => { ccUnlook(); const was = live.firstElementChild; if (!was) return;
      const host = $('div', { class: 'cc-lookback', style: 'position:absolute;inset:0;display:flex;flex-direction:column;pointer-events:none' });
      live.style.position = 'relative'; live.append(host); was.style.visibility = 'hidden';
      const b = WXCCPic.board(host, CCP, 'steps', { item: it, call: CCQ.call, frame: ccFr('steps') });
      if (!b || b.ok === false) { host.remove(); was.style.visibility = ''; return; }
      looked = { host, b, was }; let j = 0; const mine = looked;
      const next1 = () => { if (looked !== mine || j > k) return; return b.land(j++).then(next1); }; next1(); };
    { const w0 = stop; stop = () => { ccUnlook(); w0(); }; }
    /* back to the step being worked: as it stood, nothing moving again; the child's answer then plays the step's own moves */
    /* a finished step looked back on says its reason again (B218, 10 Dec 2026): the strip had moved on and the options stood without it */
  const onLook = k => { if (CCQ && ccB) ccLook(HAND && k === HAND.at ? HAND.last : Math.min(k, n - 1)); else pictureAt(Math.min(k, n - 1), 'look'); const why = (L[k] || {}).reason; if (sp && why) sp.say(why, 'info'); }, onBack = k => { ccUnlook(); if (CCQ && ccB && !(k === n && closer && !closer.done)) return; if (k === n && closer && !closer.done) { if (ownOnPic) closer.refill(); return; }
      if (k >= n) pictureAt(n - 1, 'back'); else { toStepsPic(); if (vf) ([].concat(L[k].opens || []).length || L[k].from === 'start' ? vmTo(k, true, 'back') : vmTo(k - 1, false, 'back')); else draw(k); } };
    let sp = spIn;
    if (sp) { sp.setMode('steps', { pill: 'Step-by-step' }); navCb.onLook = onLook; navCb.onBack = onBack; if (vf) vmP.then(sc => sc && sc.api.reset()); vmAt = null; }
    else { const player = hostEl.querySelector('.player'); player.classList.add('sx-host'); right.remove();
      sp = StepPanels.mount(player, { ...panelsP, steps: [...navSteps(), ...(closeStep ? [closeItem()] : [])], onLook, onBack, decorate: tex });
      closeNav = closeStep; sp.visual.append(stage); }
    let xp = null;   /* an Explore step's picture and buttons (wx/explore.js) */
    { const was = stop; stop = () => { if (xp) { xp.destroy(); xp = null; } was(); }; }
    const show = i => { spotStep(i < n ? i : null);   /* KIT.26 */
      ccUnlook(); if (xp) { xp.destroy(); xp = null; }
      if (i === n && closeStep) {   /* the closing step: On your own's input (16 Nov, G4 Q213) */
        if (hooks) hooks.say('');   /* a clear strip, as every step starts (16 Nov) */
        const pane = $('div', { class: 'sx-pane active own-step' }, $('div', { class: 'lab' }, 'On your own'));
        if (OWN.length === 1) pane.append(txt('div', closeItem().title, 'sx-title'));
        sp.show(n, pane);
        closer = ownStep(pane, hooks, () => { closer = null; sp.complete(n, pane); if (alive) show(n + 1); }, flowP && flowP.ladder && hooks && hooks.toSee ? () => { if (hooks.checkWith) hooks.checkWith(null); hooks.toSee(); } : null);
        pane.append($('div', { class: 'note' }, 'Interaction · On your own’s input, as the question asks it'));
        pane.querySelectorAll('.cc-theme').forEach(followTheme); return; }
      if (i >= n) { sp.finish(endPane(false)); if (hooks) hooks.end(); return; }
      if (HAND && i === HAND.at) {   /* B230: the parts not worked, answered directly; then the board lands the steps they stand for */
        if (hooks) hooks.say('');
        const pane = $('div', { class: 'sx-pane active own-step sx-rest' }, txt('div', 'Now answer the rest yourself.', 'sx-title'));
        sp.show(i, pane);
        /* the board lands the steps the hand-over stands for once, as soon as the child has them right: where the hand-over is the
           last step, the ladder ends there (Next question) and would never land them, so the picture stayed on Fold 1 (G4 Q872) */
        let landed = null; const land = () => landed || (landed = (() => { let p = Promise.resolve(); for (let j = HAND.at; j <= HAND.last; j++) p = p.then(() => ccB && ccB.land(j)); return p; })());
        const on = () => { sp.complete(i, pane); land().then(() => { if (alive) show(HAND.last + 1); }); };
        ownStep(pane, hooks, on, null, { parts: HAND.parts, from: HAND.at - 1, last: HAND.last + 1 >= n, land, showAt: flowP && flowP.ladder ? 2 : MISS_SHOW });
        pane.querySelectorAll('.cc-theme').forEach(followTheme); return; }
      const s = it.steps[i]; let miss = 0; const c = STAGE(s.stage);
      if (i > 0) dropVerdicts();   /* the step before's words on the picture leave too (W603) */
      if (hooks && i > 0) hooks.say('');   /* a new step starts with a clear strip: no reply or reveal from the step before (16 Nov) */
      if (vf && ([].concat(s.opens || []).length || s.from === 'start')) vmTo(i, true);   /* the step opens on its own moves, guarded as See it done (#13) */
      const ctx = { q: { q: it.stem, id: it.item_id }, addHits: h => { const svg = live.querySelector('svg'); svg.insertAdjacentHTML('beforeend', h); return svg; }, letters: lettersBeside() };
      /* how a step ends (Hithesh, 16 Nov, G4 Q205, for every method): it ends on its conclusion. Right: "Right." and why;
         two misses: "The answer: …" and why, the right answer shown and the wrong marks gone (the middle panel gives way to the
         answer and its reason), and the steps list keeps the step's number, not the solved tick. The picture then plays the
         step's moves to explain it, and the next step is never held back by them: "Next step" is there at once, and taking it
         settles the picture at the step's end and opens the next step. Without a host's button row (no hooks) the next step
         opens after the moves, as before. */
      /* the step is answered (STEP.24, Hithesh, 17 Nov): the card the child answered on stays, every option where it was, the pick
         marked right and the tried ones crossed out; the reason is added under it. Looking back shows this same card. A pick is
         always the child's own right tap; any other input, after three misses, was filled in by Step by step (takeOver). */
      const fin2 = () => { if (s.view === 'piece' && vmP) vmP.then(sc => { const q = quietOf(sc); if (q && q.two) q.two(true); });   /* EXPERIMENT, the ladder: the piece view's answer shows 2 of the piece */
        if (hushing) { hushing = false; VMoves.hush(false); }   /* a right answer during the miss's moves: its own moves write as usual */
        live.classList.remove('vm-plain');   /* the miss's moves were plain (no verdict); the step's own right moves are not */
        pane.classList.remove('active'); pane.classList.add('done');
        const ans = pane.querySelector('.sx-answer'); if (ans) ans.setAttribute('inert', ''); if (inl) inl.readOnly = true;
        /* the step's reply is said once, in the strip (Hithesh, 26 Nov 2026: "We do not have to show this in 2 places.. Just show that in the
           feedback strip alone"); the panel keeps the answered card and its working. With no strip (no guided flow) the panel says it. */
        if (s.work) pane.append(txt('div', s.work, 'work')); if (!hooks) pane.append(txt('div', s.reason || '', 'because sx-ok')); sp.complete(i, pane, shownNow); if (shownNow) { pane.querySelectorAll('.at-verdict.ok, .at-fb').forEach(x => x.remove()); pane.querySelectorAll('.at-field.ok').forEach(x => x.classList.replace('ok', 'show')); }   /* a typed answer the player filled in after the misses is shown, not the child's: the typed bar's own shown look (B170) */ tex(pane);
        if (hooks) { const nd = NUDGED; NUDGED = null; hooks.say((nd ? nd + ' ' : act || shownNow || (w && w.ccS && w.ccS.told) ? '' : 'Right. ') + (s.reason || ''), shownNow ? 'info' : 'ok'); }   /* an equal fraction says so first (KIT.80; M02 review, 23 Nov) */
        draw(i + 1); let moving = null;
        if (CCQ && w && w.ccS && !w.ccS.done) moving = w.ccS.took ? w.ccS.end : w.ccS.hand();   /* a tap already taken: its moves play on (B215) */   /* CC: the right answer handed to the board, which plays what follows */
        /* EXPERIMENT (guided play): an act step answered by the child plays nothing, the picture stays as the child left it; shown (ladder, two
           misses), a cut is drawn afresh and the step's own moves play (open, cut) */
        if (act && shownNow && s.input.do === 'cut' && !(w && w.rows)) { vmP = vmScene(live, vf); vmAt = null; }
        if (act && (!shownNow || actQ || (w && w.keeps))) { vmAt = i; moving = actQ ? null : afterRight(s, shownNow); }   /* the ladder's lay and try (792): the picture is what was laid, shown or not; their declared moves are See it done's */
        else if (vf) { if ([].concat(s.plays || []).length) moving = vmTo(i); else if ([i - 1, i - 0.5].includes(vmAt == null ? -1 : vmAt)) vmAt = i; }
        const m = (s.picture || []).length; let j = 1, tm = null, gone = false;
        if (m >= 2) { pic(it, i + 1, true, null, false, j); tm = setInterval(() => { if (++j > m) { clearInterval(tm); tm = null; return; } pic(it, i + 1, true, null, false, j); }, 800); }
        let settled = !moving; if (moving) Promise.resolve(moving).catch(() => {}).then(() => { settled = true; });
        const go = () => { if (gone || !alive) return; gone = true; if (tm) { clearInterval(tm); if (m >= 2) pic(it, i + 1, true, null, false, m); }
          (settled ? Promise.resolve() : CCQ ? Promise.resolve(w && w.ccS && w.ccS.hurry ? w.ccS.hurry() : moving) : vmSettle(i)).catch(() => {}).then(() => { if (alive) show(i + 1); }); };   /* CC: the next step opens once the board has played this one through; pressed while it still plays, its moves land at once (B215) */
        if (hooks && hooks.next) return hooks.next(go, i + 1 >= n && !closeStep, moving ? Promise.resolve(moving).catch(() => {}) : null);   /* the closing step (16 Nov) comes after the last step, so the last step offers Next step, not Finish */
        if (!moving && m < 2) return go();
        Promise.resolve(moving).catch(() => {}).then(() => new Promise(r => setTimeout(r, m >= 2 ? 800 * m : HOLD))).then(go); };
      const played = [...L.slice(0, i + 1).flatMap(x => [].concat(x.opens || [])), ...L.slice(0, i).flatMap(x => [].concat(x.plays || []))];   /* the moves so far, this step's opening with them: the drawing judges a share it has dealt (models.js dealt) */
      /* a miss (STEP.24): a pick crosses the tried option out and stays open until the child taps the right one; any other input,
         after MISS_SHOW misses, shows its answer above the input and the child puts it in */
      /* EXPERIMENT, guided play (local only, G4 Q771): a step of input type 'act' asks the child to DO one thing on the picture: do 'cut' (a Slider
         recuts the whole live, Check judges the count) or do 'tap' (the tap-the-picture input, judged by how many parts are coloured). Its replies
         are its own words, said in the strip as written; a miss plays no move and shows no answer (the answer is the last step's) */
      const ladder = !!(flowP && flowP.ladder);   /* EXPERIMENT: the ladder (?flow=ladder): two misses on an act step show it done; two on the last step open See it done */
      let shownNow = false;
      const act = !!vf && s.input?.type === 'act', actTap = act && s.input.do === 'tap', actQ = act && ['lay', 'try'].includes(s.input.do), actSay = m => act ? String(m || '').replace(/^Not quite\. /, '') : m;
      const tapIn = !!vf && (['tap_model', 'tap_picture', 'slide_model'].includes(s.input?.type) || actTap), ui = tapIn || act ? null : uiOf(s.input, it), one = pickOne(ui); let showed = false;
      /* PV-179's first-time cue (the dimmed tap zone, once a session, on the ladder) is retired: a step answered by tapping the picture plays
         Content Canvas's practice cue (behaviour:first-cue, D2) through its targets' layer (pt.cue(), AnswerTypes.pictureTargets) */
      /* EXPERIMENT, the ladder: the step's own picture (Admin, 1 Dec 2026: "each of the steps can have their own images"): a step with view 'piece' shows the piece only (MO-08's piece view), any other the whole picture */
      if (vf && vmP) vmP.then(sc => { const q = quietOf(sc); if (q && q.view) q.view(s.view === 'piece' ? 'piece' : 'all'); });
      const showAnswer = () => { const got = saidOf(s.input); if (!got || !pane) return; const b = $('div', { class: 'sx-show' }, txt('span', 'The answer', 'sx-k'), txt('span', got), txt('span', tapIn ? 'Now tap it on the picture.' : 'Now you put it in.', 'sx-do'));
        const at = pane.querySelector('.sx-answer'); at.parentNode.insertBefore(b, at); tex(b); if (hooks) hooks.say('The answer is ' + got.replace(/[.\s]+$/, '') + '. Now you put it in.', 'info'); };
      /* the first miss shows the move (STEP.24): the step's moves, hushed, on the picture as it stands; the child then answers again. A right
         answer rebuilds the picture and plays the step's moves in full, as before. */
      let hushing = false;
      const missPlay = () => { if (!vf || !vmP) return; return Promise.all([vmP, designsFor(chapterOf(it)), tapIn && w && w._missDone ? w._missDone : null]).then(([sc, D]) => { if (!sc || !alive || !sc.api.playIds) return;
          const st = actStepOf(it, s, D), ids = missMoves(sc, vf, s, s.after_wrong || (st && st.after_wrong));   /* a step's own after_wrong is the SME's departure (QUESTION.51, WORK.45) and plays in place of its act step's */ if (!ids.length) return;
          const off = () => { if (hushing) { hushing = false; VMoves.hush(false); } };
          hushing = true; VMoves.hush(true); live.classList.add('vm-plain'); setTimeout(off, 9000);   /* never left hushed, whatever the moves do */
          return Promise.resolve(sc.api.playIds(ids)).catch(() => {}).then(off)
            /* after the miss's move the step opens again on its own opening picture for the retry: nothing the move did stays (Admin, 3 Dec
               2026, G4 Q17: the fold on T unfolded, but the star stayed cut along T). PV-012 shows the move; the retry starts where the step began. On the ladder only (?flow=ladder) */
            .then(() => LADDER && alive ? new Promise(r => setTimeout(r, 1200)) : null)   /* the ladder: the miss's move stays a beat, so the child sees what it points at (G4 Q11 step 2) */
            .then(() => { if (!alive || !LADDER) return; vmAt = null; live.classList.remove('vm-plain');   /* the miss's move wrote no words (vm-plain); the reopened picture writes its own again (G4 Q11 step 2: the title came back empty) */ return ([].concat(s.opens || []).length || s.from === 'start') ? vmTo(i, true, 'back') : i > 0 ? reopenAfter(sc, i) : Promise.resolve(sc.api.reset && sc.api.reset()); })
            /* G44 (789.5-S2 step 2): the miss's moves leave the spotlight on the last sheet they worked (fold:A, fold:D), so the other sheets' taps were
               off the picture until a reload. Once they end, a step answered on the picture gets back the view it opened with, every sheet tappable */
            .then(() => { if (!tapIn || !alive || !sc.api.spotlight) return; const sp0 = spotOf(s.input);   /* a step that follows its moves ('follow') eases back to every sheet first, then follows again for the right answer's moves */
              return sp0 === 'follow' ? Promise.resolve(sc.api.spotlight(null)).then(() => sc.api.spotlight('follow')) : sc.api.spotlight(sp0 || null); }); }); };
      const missed = () => { miss++;
        if (one) markTried(w && w._last);   /* every wrong pick stays crossed out, the one that ends the step too (B218: looked back on, the second looked never picked) */
        if (miss === 1 && CCQ) ccTry(i, w);   /* B156, B019: the first miss shows the try */
        if (act && !(ladder && i === n - 1)) { if (ladder && miss >= 2 && !shownNow && w && w.solve) { shownNow = true; if (hooks && hooks.checkWith) hooks.checkWith(null);   /* the step shown: its own move, its reply, then the next step */
            Promise.resolve(w._missDone).then(() => new Promise(r => setTimeout(r, 1200))).then(() => { if (alive) w.solve(); }); } return; }
        if (ladder && miss >= 2 && i < n - 1 && !showed) { showed = shownNow = true; takeOver(w, saidOf(s.input), null); return; }   /* EXPERIMENT, the ladder: shown done, as above */
        if (ladder && miss >= 2 && i === n - 1 && hooks && hooks.toSee) { hooks.toSee(); return; }
        if (miss === 1 && window.VMoves && VMoves.hush) { const mp = missPlay(); if (LADDER && mp && hooks && hooks.busy) hooks.busy(mp); }   /* the ladder: Try again waits until the miss's move has played and the step has opened again (Admin, 3 Dec 2026, G4 Q11) */ if (one) return; if (miss >= MISS_SHOW && !showed) { showed = shownNow = true; takeOver(w, saidOf(s.input), hooks ? hooks.say : null, showAnswer); } };
      /* a tap answer the board has taken ends the step at once (B215, Hithesh 16 Nov: Next works straight away); the board's moves play on */
      let finned = false; const fin1 = () => { if (finned || !alive) return; finned = true; fin2(); };
      /* an Explore step (wx/explore.js): with no input, the child's taps on its buttons are the step, then the way on; with one, its ways
         play by themselves beside the step's own question */
      xp = xplore(s, () => { if (!alive || !pane) return; pane.classList.remove('active'); pane.classList.add('done'); sp.complete(i, pane);
        const go = () => { if (alive) show(i + 1); };
        if (hooks) { hooks.say(s.reason || '', 'ok'); if (hooks.next) return hooks.next(go, i + 1 >= n && !closeStep, null); }
        go(); });
      let w; if (xp) w = xp.controls && !s.input ? xp.controls : widget(uiOf(ccShape(s.input, WXCCPic.answerOf(s.input)), it, false), sounded(() => { xp.stop(); setTimeout(() => fin2(), 700); }, endOf(i)), sounded(m => { if (hooks) hooks.say(m || 'Not quite.', 'bad'); missed(); }, 'wrong'), ctx); else if (CCQ) w = ccIn(i, s.input, { ctx, ok: (g, e, shown) => { if (shown) shownNow = true; setTimeout(fin1, 300); }, took: LADDER ? () => setTimeout(fin1, 300) : null, bad: m => { if (hooks) hooks.say(m || 'Not quite.', 'bad'); missed(); }, clear: () => { if (hooks) hooks.say(''); }, note: m => { if (hooks) hooks.say(m, 'ok'); }, info: m => { if (hooks) hooks.say(m, 'info'); } }); else try { w = actQ ? (s.input.do === 'lay' ? actLay : actTry)(s.input, sounded(() => setTimeout(() => fin2(), 700), endOf(i)), sounded(m => { if (hooks) hooks.say(actSay(m), 'bad'); missed(); }, 'wrong'), hooks && hooks.say) : act && s.input.do === 'move' ? actMove(s.input, [].concat(s.plays || []), () => setTimeout(() => fin2(), 300)) : act && !actTap ? actOf(s.input, sounded(() => setTimeout(() => fin2(), 700), endOf(i)), sounded(m => { if (hooks) hooks.say(actSay(m), 'bad'); missed(); }, 'wrong'), hooks && hooks.say) : tapIn ? vmTapWidget({ ...s.input, ...(actTap ? { type: 'tap_picture' } : {}), _inStep: true, _stepPlays: [].concat(s.plays || []) }, vmP, sounded(got => { stepGot[i] = (got || []).map(String); s.plays = ownPlays(s.plays, stepGot[i], vf);   /* Step by step plays only the lines the child picked (Hithesh, 24 Nov, G4 Q29) */ setTimeout(() => fin2(), 700); }, endOf(i)), sounded(m => { if (hooks) hooks.say(actSay(m) || 'Not quite.', 'bad'); missed(); }, 'wrong'), played, takenUpTo(i)) : widget(ui, sounded(() => setTimeout(() => fin2(), 700), endOf(i)), sounded(m => { if (hooks) hooks.say(m || 'Not quite.', 'bad'); missed(); }, 'wrong'), ctx); } catch (e) { w = $('div', { class: 'fb info' }, ''); notServed(it, 'steps', 'see', 'step ' + (i + 1) + ' cannot be played: ' + e.message); setTimeout(() => { if (!alive) return; if (typeof hooks !== 'undefined' && hooks && hooks.toSee) hooks.toSee(); else ladderTo('see', { wrong: 2, stepsSeen: true, tries: 3 }); }, 0); }   /* the fallback ladder: Step by step cannot run, See it done only */ if (tapIn && hooks) w.onEmpty = m => hooks.say(actTap && s.input.cue ? s.input.cue : m, 'info'); if (act) w.querySelectorAll('.fb').forEach(f => { f.style.display = 'none'; }); trackTaps(w); if (!tapIn && !actQ) { const fx = focusOf(s); if (fx && vmP) vmP.then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false, fx); }); else vmStill(vmP); }   /* QUESTION.27: an answer given off the picture leaves the picture a still */
      const inl = ['numpad', 'keypad'].includes(s.input?.type) && s.ask.includes('___') ? w.querySelector('input') : null;
      const title = inl ? (() => { const [a, bb] = s.ask.split('___'); return $('div', { class: 'sx-title' }, txt('span', a), inl, txt('span', bb)); })() : txt('div', s.ask, 'sx-title');
      const pane = $('div', { class: 'sx-pane active', style: `--c:${SC(c)}` }, $('div', { class: 'lab' }, ST[c]), title, $('div', { class: 'sx-answer' }, w), $('div', { class: 'note' }, 'Interaction · ' + (s.why || '')));
      sp.show(i, pane); tex(title); pane.querySelectorAll('.cc-theme').forEach(followTheme);
      if (xp && !s.input) { if (hooks && hooks.checkWith) hooks.checkWith(null); }
      else if (hooks) { if (actQ && (s.input.auto || s.input.then)) { if (hooks.checkWith) hooks.checkWith(null); } else hooks.check(w); }   /* an answer component built before it was on the page takes the page's theme now; a try that goes on by itself (auto) has no Check */
    };
    /* Try it (STEP.45; Admin, 26 Nov 2026): before step 1, the question's own picture to play with under one goal, the picture's own
       moves in any order by tapping, Undo, Reset and I'm ready. Nothing is asked or marked; I'm ready opens step 1 on the picture as it
       was before the play. Only in Step by step, only on the models the child can move. */
    const tryIt = vf && it.try_it && window.VModels && VModels.tryIt(vf) && String(it.try_it.goal || '').trim() && [].concat(it.try_it.moves || []).length ? it.try_it : null;
    const playG = vf && it.playground && it.playground.form && window.VModels && VModels.playground(vf, it.playground.form) && String(it.playground.learn || '').trim() && String(it.playground.do || '').trim() ? it.playground : null;   /* Step by step's Playground (STEP.45, STEP.47; Admin, 26 Nov 2026): before step 1, where the item has one and its model a playground block */
    /* STEP.1 (B226): the question first, then its button (Admin, 13 Dec 2026: "I’ve read it. Start the steps"); a Playground or a Try it is itself what stands before step 1 */
    const opening = () => { const pane = openingPane(), guidedRow = !!(hooks && hooks.ready);
      /* the guided row: the line is the strip's resting line, over the button; a line the strip holds already (the ladder's why the steps
         opened) stays, with this one after it. Both leave as step 1 opens */
      const lead = guidedRow && sp.feedback ? (() => { if (!sp.feedback.textContent.trim()) { sp.say(READ_FIRST.lead, 'rest'); return null; }
        const t = $('span', { class: 'sx-read-first' }, READ_FIRST.lead); sp.feedback.append(' ', t); return t; })() : null;
      const go = () => { if (!alive) return; if (lead) lead.remove(); else if (guidedRow && sp.feedback && sp.feedback.textContent.trim() === READ_FIRST.lead) sp.say(''); show(0); };
      if (!guidedRow) pane.append(...readFirstGo(go));
      spotStep(null); sp.show(-1, pane);
      if (guidedRow) { if (hooks.checkWith) hooks.checkWith(null); hooks.ready(go, READ_FIRST.go); const nb = sp.actions.querySelector('.sx-act.pri'); if (nb) { nb.setAttribute('data-sx-start', '1'); nb.classList.add('wide'); } } };
    if (playG) playPanel(playG); else if (tryIt) tryPanel(tryIt); else { draw(0); opening(); }
    /* RETIRING: the Play panels and Try it (free play, retired by Admin on 1 Dec 2026). Frozen as they are and deleted whole, never thinned:
       qsandbox/wx/player_lint.py counts their lines apart. Nothing new goes in here. */
    /* The Playground on MO-05. The question's own outline with dots round its edge, the question's lines and labels left off;
       the child taps two dots, the paper is cut there and one part is laid on the other (the model's own try on dots), nothing written
       or marked (.vm-plain); each tried cut stays as a faint line. Undo, Reset, I'm ready (the question's own picture drawn afresh). */
    /* the dots also stand where each printed line meets the edge, and on a curved outline's sharp corners (the SMEs' 789.3-S3 umbrella: no dot at the
       ends of the lines the question asks about, and none on its right corner), so a child can cut along the question's own lines; a dot already
       too near one of these gives way, and the dots are put in order round the edge */
    function withLineEnds(outline, dots, lines, curved) {
      const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path');
      sv.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); pa.setAttribute('d', outline); sv.append(pa); document.body.append(sv);
      let L = 0; try { L = pa.getTotalLength(); } catch (e) { L = 0; } if (!(L > 0)) { sv.remove(); return dots; }
      const N = 360, P = []; for (let i = 0; i < N; i++) { const q = pa.getPointAtLength(L * i / N); P.push([q.x, q.y]); } sv.remove();
      const at = q => { let b = 0, bd = Infinity; P.forEach((r, i) => { const d = Math.hypot(r[0] - q[0], r[1] - q[1]); if (d < bd) { bd = d; b = i; } }); return b; };
      const extra = [];
      lines.forEach(l => { if (!Array.isArray(l) || l.length < 4) return; const [x1, y1, x2, y2] = l.map(Number), dx = x2 - x1, dy = y2 - y1, hits = [];
        for (let i = 0; i < N; i++) { const a = P[i], c = P[(i + 1) % N], ex = c[0] - a[0], ey = c[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
          const t = ((a[0] - x1) * ey - (a[1] - y1) * ex) / den, u = ((a[0] - x1) * dy - (a[1] - y1) * dx) / den; if (u >= 0 && u <= 1) hits.push([t, x1 + t * dx, y1 + t * dy]); }
        if (hits.length < 2) return; hits.sort((p, q) => p[0] - q[0]); extra.push(hits[0].slice(1), hits[hits.length - 1].slice(1)); });
      if (curved) for (let i = 0; i < N; i++) { const a = P[(i - 3 + N) % N], b = P[i], c = P[(i + 3) % N], u = [b[0] - a[0], b[1] - a[1]], w = [c[0] - b[0], c[1] - b[1]];
        const cos = (u[0] * w[0] + u[1] * w[1]) / ((Math.hypot(...u) * Math.hypot(...w)) || 1); if (cos < Math.cos(40 * Math.PI / 180)) extra.push(b); }   /* a turn of over 40 degrees: a corner */
      if (!extra.length) return dots;
      const nn = dots.map((q, i) => Math.min(...dots.filter((_, j) => j !== i).map(r => Math.hypot(r[0] - q[0], r[1] - q[1])))).sort((p, q) => p - q), gap = (nn[Math.floor(nn.length / 2)] || L / 12) * 0.55;
      const out = []; extra.forEach(q => { if (!out.some(r => Math.hypot(r[0] - q[0], r[1] - q[1]) < gap * 0.6)) out.push(q); });
      dots.forEach(q => { if (!out.some(r => Math.hypot(r[0] - q[0], r[1] - q[1]) < gap)) out.push(q); });
      return out.map(q => [+(+q[0]).toFixed(1), +(+q[1]).toFixed(1)]).sort((p, q) => at(p) - at(q)); }
    function curveDots(outline, n) {   /* dots evenly round a curved outline, by length along the path, from where the path starts */
      const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path');
      sv.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); pa.setAttribute('d', outline); sv.append(pa); document.body.append(sv);
      const L = pa.getTotalLength(), out = []; if (n == null) { const bb = pa.getBBox(), sp = Math.max(bb.width, bb.height) / 4; n = Math.max(8, Math.min(16, 2 * Math.round(L / sp / 2))); }   /* G27: about a quarter of the shape's size apart (16 crowded a small umbrella) */
      for (let i = 0; i < n; i++) { const q = pa.getPointAtLength(L * i / n); out.push([+q.x.toFixed(1), +q.y.toFixed(1)]); } sv.remove(); return out; }
    /* The Playground on MO-08: the design system's Slider under the question's own whole; each value lays that many copies end to end,
       short of the whole, filling it or running past it (up to twice the answer); no ends to tap, nothing counted or named (.vm-plain).
       Undo goes back to the value before, Reset to one copy. */
    function slidePanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, n = +v0.copies || (v0.piece || [1, 4])[1];
      const v = { ...v0, ends: null, laid: 1, slide_max: Math.min(12, pgNum(P.max, n + 2)), whole_ref: { caption: v0.whole_name || (v0.whole_ref && v0.whole_ref.caption) || 'the whole', look: (v0.whole_ref && v0.whole_ref.look) || v0.look } };   /* the whole in the piece's own look (a ribbon of ribbons), not a plain bar */ delete v.whole_name;
      const hist = [1]; let gone = false, sl = null, binding = null, input = null;
      live.classList.add('vm-plain', 'vm-pg'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const host = $('div', { class: 'pl2-slide sx-pg-slide' });
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (hist.length > 1) { hist.pop(); put(hist[hist.length - 1], true); } } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { hist.length = 1; put(1, true); } }, 'Reset');
      const paint = () => { undoB.disabled = hist.length < 2; resetB.disabled = hist.length < 2; };
      const put = (k, fromBtn) => { if (!sl) return; k = sl.set(k); if (fromBtn && input && +input.value !== k) { input.value = k; binding && binding.render(); } paint(); };
      vmP = vmScene(live, { ...vf, values: v }); vmAt = null;
      vmP.then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); sl = sc && sc.api.slider && sc.api.slider(); if (!sl) return;
        const CC = window.ContentCanvas, onV = k => { k = +k; if (k !== hist[hist.length - 1]) hist.push(k); put(k); };
        if (CC && CC.createSlider) { binding = CC.createSlider(host, { label: 'Lay the ribbons', type: 2, value: 1, min: sl.min, max: sl.max, step: 1, onChange: onV }); input = host.querySelector('input'); }
        else { input = $('input', { type: 'range', min: sl.min, max: sl.max, step: 1, value: 1 }); input.addEventListener('input', () => onV(input.value)); host.append(input); }
        sl.set(1); paint(); });
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), host),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try lots of amounts. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step \u2192'); else hooks.next(ready, false); }
    }
    /* The Playground on MO-10 (one whole in equal parts, G4 M01, M02): two actions, as the questions have (Admin, 27 Nov 2026: "one is to
       cut, and one is to choose"). The question's own whole, cut and plain (its shading, groups, labels and names left off), always MO-10's
       own drawing so it never moves (decor: [] keeps it off Relay's circle, which sat the whole elsewhere and had no taps). Where it is a circle
       or a bar, a Slider sets how many equal parts it is cut into; a grid or tiled shape keeps its own cuts. A second Slider colours that many
       parts; a tap on a part colours or clears it, and the second Slider follows. No count or name is written (STEP.47). Undo takes back the
       last change, Reset starts again from the question's own cut. */
    function partsPanel(P) {
      toStepsPic && toStepsPic();
      const m5 = vf.model === 'MO-05', v0 = m5 ? { whole: 'bar', parts: 2 } : (vf.values || {}), kind = v0.whole || 'circle', slide = kind === 'circle' || kind === 'bar';   /* an MO-05 rectangle to cut and shade plays as one whole in parts (G4 Q100) */
      const own = slide ? (+v0.parts || 4) : kind === 'grid' ? (+v0.rows || 1) * (+v0.cols || 1) : (v0.tiles || []).length, MIN = Math.max(2, pgNum(P.min, 2)), MAX = Math.min(kind === 'circle' ? 9 : 12, pgNum(P.max, 12));   /* a circle's parts stay tappable to 9 (MO-10's pads) */
      const vals = n => kind === 'grid' ? { whole: 'grid', rows: v0.rows, cols: v0.cols, given: 'cut', material: 'plain', decor: [] }
        : kind === 'tiles' ? { whole: 'tiles', tiles: v0.tiles, box: v0.box, given: 'cut', material: 'plain', decor: [] }
        : { whole: kind, parts: n, given: 'cut', material: 'plain', decor: [] };
      let n = own, picked = [], busy = false, gone = false;
      /* the question's own groups (Admin, 30 Nov 2026, G4 W839): with 2 or 3, a chip for each in its own words and colour; a tap or the
         Coloured slider colours parts in the chosen group's colour, a part in one group only; each group's fraction in its own box. With one
         group or none, as before. A group without a colour takes the kit's hues in turn. */
      const G = Array.isArray(v0.groups) && v0.groups.length >= 2 && v0.groups.length <= 3 ? v0.groups.map((g, i) => ({ name: String((g && g.label) || '').trim() || 'Group ' + (i + 1), hue: (g && g.hue) || ['teal', 'gold', 'grape'][i] })) : null;
      let gp = G ? G.map(() => []) : null, sel = 0;
      const union = () => gp.flat(), ownerOf = k => gp.findIndex(a => a.includes(String(k))), gpCopy = () => (G ? { gp: gp.map(a => a.slice()) } : {});
      const hist = [];
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-parts'); if (G) live.classList.add('vm-pg-groups'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const CC = window.ContentCanvas;
      const mkSlider = (host, label, value, min, max, onV) => { host.innerHTML = '';
        if (CC && CC.createSlider) { const b = CC.createSlider(host, { label, type: 2, value, min, max, step: 1, onChange: onV }); return { b, inp: host.querySelector('input') }; }
        const inp = $('input', { type: 'range', min, max, step: 1, value, 'aria-label': label }); inp.addEventListener('input', () => onV(inp.value)); host.append($('div', { class: 'sx-pg-count' }, label), inp); return { b: null, inp }; };
      const hostN = slide ? $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' }) : null, hostK = $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' });
      let sN = null, sK = null;
      const setLab = (host, t) => { const l = host && host.querySelector('.cc-label, .sx-pg-count'); if (l) l.textContent = t; };
      const setVal = (sl, v) => { if (sl && sl.inp && +sl.inp.value !== v) { sl.inp.value = v; sl.b && sl.b.render && sl.b.render(); } };
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || !hist.length) return; const h = hist.pop(); n = h.n; picked = h.picked; if (G) gp = h.gp; redraw(); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || !hist.length) return; hist.length = 0; n = own; picked = []; if (G) gp = G.map(() => []); redraw(); } }, 'Reset');
      const paint = () => { undoB.disabled = busy || !hist.length; resetB.disabled = busy || !hist.length; live.toggleAttribute('data-pg-busy', busy); };
      const keyEl = k => live.querySelector('.vm-pad[data-key="' + k + '"]') || live.querySelector('[role=button][data-key="' + k + '"]');
      const nowPicked = () => [...live.querySelectorAll('path.vm-part[data-picked]')].map(e => e.getAttribute('data-key')).filter(k => k != null);
      let syncing = false;
      const applyPicks = want => { syncing = true; const have = new Set(nowPicked()); const w = new Set(want.map(String));
        [...new Set([...have, ...w])].forEach(k => { if (have.has(k) !== w.has(k)) { const e = keyEl(k); if (e) e.dispatchEvent(new MouseEvent('click', { bubbles: true }));
          else if (G) { const pa = live.querySelector('path.vm-part[data-key="' + k + '"]'); if (pa) pa.toggleAttribute('data-picked', w.has(k)); } } }); syncing = false; };   /* with groups, a part too small to tap (a grid's cells under 44 px, G4 W839) is coloured by the slider all the same */
      /* the fractions the child makes (Admin, 27 Nov 2026, G4 Q768: "Chosen fraction and left-out part of fraction"): the coloured parts over
         all the equal parts beside the whole, and, where the question asks about the rest, the parts left over all on its other side */
      const shows = Array.isArray(P.show) && P.show.length ? P.show : ['chosen'];
      /* drawn as the design language's fraction (the fraction answer type's boxes: at-fl-frac, at-fl-box, at-fl-bar), the number that just
         changed in its selected look; each sits beside the whole, centred on it, the same distance either side (Admin, 27 Nov 2026) */
      const fxBox = (label, on) => { const nb = $('span', { class: 'at-fl-box sx-pg-fxbox' }), db = $('span', { class: 'at-fl-box sx-pg-fxbox' });
        const nw = $('span', { class: 'at-fl-bx has' }, nb), dw = $('span', { class: 'at-fl-bx has' }, db);
        const el = $('div', { class: 'sx-pg-fxs' + (on ? ' sx-pg-fx-on' : '') }, $('div', { class: 'sx-pg-fxk' }, label), $('span', { class: 'at-fl-frac', role: 'img' }, nw, $('i', { class: 'at-fl-bar', 'aria-hidden': 'true' }), dw));
        return { el, set: (a, b, hi) => { nb.textContent = a; db.textContent = b; nw.classList.toggle('sel', hi === 'n'); dw.classList.toggle('sel', hi === 'd'); el.querySelector('.at-fl-frac').setAttribute('aria-label', label + ': ' + a + ' out of ' + b); } }; };
      const fG = G && shows.includes('chosen') ? G.map(g => fxBox(g.name, true)) : null;   /* a box per group, side by side as one */
      const fC = fG ? null : shows.includes('chosen') ? fxBox('Coloured', true) : null, fL = shows.includes('left') ? fxBox('Left', false) : null;
      /* where each stands: the Coloured box before the whole and the Left box after it; two groups, one either side; three, or two with Left, side by side before it */
      const row = fG && !(fG.length === 2 && !fL) ? $('div', { class: 'sx-pg-fxs sx-pg-fxrow' }, ...fG.map(x => x.el)) : null;
      const pL = fG ? (row ? { el: row } : fG[0]) : fC, pR = fG && !row ? fG[1] : fL;
      const fx = $('div', { class: 'at sx-pg-fx', 'aria-live': 'polite' }, ...[pL, pR].filter(Boolean).map(x => x.el));
      const host0 = live.parentElement; if (host0) { host0.classList.add('sx-pg-fxhost'); host0.append(fx); }
      let last = null;
      const place = () => { if (!host0) return; const fb = fx.getBoundingClientRect(), ps = [...live.querySelectorAll('path.vm-part')].map(e => e.getBoundingClientRect()).filter(r => r.width);
        if (!ps.length || !fb.width) return; const x0 = Math.min(...ps.map(r => r.left)), x1 = Math.max(...ps.map(r => r.right)), y0 = Math.min(...ps.map(r => r.top)), y1 = Math.max(...ps.map(r => r.bottom)), sc = fb.width / (fx.offsetWidth || fb.width) || 1, cy = ((y0 + y1) / 2 - fb.top) / sc, gap = 22 / sc;   /* the stage is scaled: offsets in its own pixels */
        if (x0 - fb.left < (row ? Math.max(90, row.offsetWidth + 30) : 90) * sc || fb.right - x1 < 90 * sc) {   /* a wide whole (a bar): no room beside it, so the fractions stand under it, centred as a pair */
          const mid = ((x0 + x1) / 2 - fb.left) / sc, top = (y1 - fb.top) / sc + gap, both = pL && pR;
          if (pL) { pL.el.style.top = top + 'px'; pL.el.style.left = (both ? mid - gap : mid) + 'px'; pL.el.style.transform = both ? 'translate(-100%, 0)' : 'translate(-50%, 0)'; }
          if (pR) { pR.el.style.top = top + 'px'; pR.el.style.left = (both ? mid + gap : mid) + 'px'; pR.el.style.transform = both ? 'translate(0, 0)' : 'translate(-50%, 0)'; }
          return; }
        if (pL) { pL.el.style.top = cy + 'px'; pL.el.style.left = ((x0 - fb.left) / sc - gap) + 'px'; pL.el.style.transform = 'translate(-100%, -50%)'; }   /* its right edge a gap before the whole */
        if (pR) { pR.el.style.top = cy + 'px'; pR.el.style.left = ((x1 - fb.left) / sc + gap) + 'px'; pR.el.style.transform = 'translate(0, -50%)'; } };   /* its left edge a gap after it */
      const lastG = [];
      const fractions = () => { const k = picked.length, hi = !last ? null : last.n !== n ? 'd' : last.k !== k ? 'n' : null; last = { n, k };
        if (fG) fG.forEach((f, i) => { const kk = gp[i].length, l = lastG[i]; lastG[i] = { n, k: kk }; f.set(kk, n, !l ? null : l.n !== n ? 'd' : l.k !== kk ? 'n' : null); });
        else if (fC) fC.set(k, n, hi); if (fL) fL.set(n - k, n, hi); placeSoon(); };
      const placeSoon = () => { requestAnimationFrame(place); setTimeout(place, 450); setTimeout(place, 1100); };   /* again once the whole has settled (it grows in as it is drawn) */
      window.addEventListener('resize', place);
      const kLab = () => G ? G[sel].name + ': ' + gp[sel].length : 'Coloured: ' + picked.length, kNow = () => G ? gp[sel].length : picked.length;
      const labels = () => { setLab(hostN, 'Equal parts: ' + n); setLab(hostK, kLab()); fractions(); };
      /* a part coloured in its group's colour: the model's own shade under it, in the group's kit hue (as the widget paints a group) */
      const hues = () => { if (G) live.querySelectorAll('path.vm-part[data-key]').forEach(p => { const sh = p.nextElementSibling, o = ownerOf(p.getAttribute('data-key')); if (!sh || !sh.classList.contains('vm-shade')) return;
        if (o >= 0) { sh.setAttribute('data-hue', G[o].hue); sh.classList.add('mo10-tint'); } else { sh.removeAttribute('data-hue'); sh.classList.remove('mo10-tint'); } }); };
      /* the Coloured slider on a group: keeps the group's first parts, adds parts in no group, then takes parts from the other groups */
      const setGroup = k => { const mine = gp[sel].slice(0, k), free = Array.from({ length: n }, (_, i) => String(i)).filter(x => ownerOf(x) < 0);
        while (mine.length < k && free.length) mine.push(free.shift());
        for (let j = 0; mine.length < k && j < gp.length; j++) if (j !== sel) while (mine.length < k && gp[j].length) mine.push(gp[j].pop());
        gp[sel] = mine; picked = union(); };
      const buildK = () => { sK = mkSlider(hostK, kLab(), kNow(), 0, n, k => { k = Math.max(0, Math.min(n, Math.round(+k))); if (busy || k === kNow()) return;
          hist.push({ n, picked: picked.slice(), ...gpCopy() }); if (G) setGroup(k); else picked = Array.from({ length: k }, (_, i) => String(i)); applyPicks(picked); hues(); labels(); paint(); }); };
      const redraw = () => { busy = true; paint(); picked = picked.filter(k => +k < n); if (G) { gp = gp.map(a => a.filter(k => +k < n)); picked = union(); }
        vmP = vmScene(live, { ...vf, model: 'MO-10', variant: undefined, values: vals(n) }); vmAt = null;
        return Promise.resolve(vmP).then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(() => true); applyPicks(picked); hues(); tintChips(); }).catch(() => {})
          .then(() => { busy = false; setVal(sN, n); buildK(); labels(); paint(); placeSoon(); }); };
      /* a tap on a part: the model colours or clears it; the Coloured slider follows */
      live.addEventListener('click', e => { if (gone || busy || syncing || !e.isTrusted) return; const t = e.target.closest('[data-key]'); if (!t) return;
        if (G) { const key = t.getAttribute('data-key'), was = ownerOf(key), before = { n, picked: picked.slice(), ...gpCopy() };   /* a part in another group moves to the chosen one */
          setTimeout(() => { const on = nowPicked().includes(key); if (was === sel) { if (on) return; gp[sel] = gp[sel].filter(x => x !== key); }
            else { if (was < 0 && !on) return; if (was >= 0) { gp[was] = gp[was].filter(x => x !== key); if (!on) { syncing = true; const el = keyEl(key); if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true })); syncing = false; } } gp[sel].push(key); }
            picked = union(); hist.push(before); setVal(sK, gp[sel].length); hues(); labels(); paint(); }, 0); return; }
        const before = picked.slice(); setTimeout(() => { picked = nowPicked(); if (picked.join() !== before.join()) { hist.push({ n, picked: before }); setVal(sK, picked.length); labels(); paint(); } }, 0); });
      if (hostN) sN = mkSlider(hostN, 'Equal parts: ' + n, n, MIN, MAX, k => { k = Math.max(MIN, Math.min(MAX, Math.round(+k))); if (k === n || busy) return; hist.push({ n, picked: picked.slice(), ...gpCopy() }); n = k; picked = []; if (G) gp = G.map(() => []); redraw(); });
      /* the group chips: the chosen one is what a tap or the Coloured slider colours; each in its group's colour, read off the picture */
      const chips = G ? $('div', { class: 'sx-pg-chips', role: 'group', 'aria-label': 'Colour parts in' }, ...G.map((g, i) => $('button', { class: 'sx-pg-chip', type: 'button', 'aria-pressed': String(i === sel), onclick: () => choose(i) }, $('span', { class: 'sx-pg-sw', 'aria-hidden': 'true' }), g.name))) : null;
      const choose = i => { if (i === sel) return; sel = i; [...chips.children].forEach((c, j) => c.setAttribute('aria-pressed', String(j === sel))); if (!busy) { buildK(); labels(); } };
      const tintChips = () => { const sv = G && live.querySelector('svg'); if (!sv) return; G.forEach((g, i) => { const pr = document.createElementNS('http://www.w3.org/2000/svg', 'path'); pr.setAttribute('class', 'vm-shade mo10-tint'); pr.setAttribute('data-hue', g.hue); sv.append(pr);
        const c = getComputedStyle(pr).fill; pr.remove(); if (!c || c === 'none') return; chips.children[i].style.setProperty('--pg-c', c); if (fG) fG[i].el.style.setProperty('--pg-c', c); }); };
      redraw();
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-parts', 'vm-pg-groups'); fx.remove(); window.removeEventListener('resize', place); if (host0) host0.classList.remove('sx-pg-fxhost'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), chips, $('div', { class: hostN ? 'sx-pg-pair' : '' }, ...(hostN ? [hostN, hostK] : [hostK]))),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try lots of ways. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on an MO-08 tray (G4 Q39: do 5 pieces of 1/5 make the whole dhokla?): the whole and the question's own tray (its pieces,
       named), with one more of the kind asked about so the child can go past the whole. The design system's Slider sets how many of that kind
       are in the whole: each step up sends the next one from the tray to sit in its place (the model's own try: it travels, turns into place, is
       counted, and carries its name); a step down takes the last ones out (Admin, 27 Nov 2026, G4 Q39: "each time I slide, one of these 5 pieces
       needs to go and sit there, and slowly it should complete the whole"). No verdict (.vm-plain). Undo goes back one change, Reset empties it. */
    function trayPanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, kinds = (Array.isArray(P.pieces) && P.pieces.length ? P.pieces : [...new Set((v0.tray || []).map(Number))]).map(Number).filter(x => x >= 2).sort((a, b) => a - b);
      const MAX = pgNum(P.max, Math.max(...kinds));   /* Admin, 27 Nov 2026: the slider goes up to the largest bottom number the tray has */
      /* the tray is one piece of each kind the question's tray has, under the whole: the child taps one, and the slider sends copies of that
         same piece out of it (MO-08 source), up to MAX (Admin, 27 Nov: "six of those pieces go from that same 1/4 that is sitting") */
      const v = { whole: v0.whole, material: v0.material, tray: kinds, want: kinds[0], units: false, source: true };   /* on the whole only the counts 1, 2, 3 …: the piece picked is plain in the tray (Admin, 27 Nov) */
      let pick = Math.max(0, kinds.indexOf(+v0.want));
      const hist = [0]; let shown = 0, cur = 0, busy = false, gone = false, sc0 = null, inp = null, bind = null;
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-count'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const host = $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' });
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.pop(); put(hist[hist.length - 1], true); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.length = 1; put(0, true); } }, 'Reset');
      const paint = () => { undoB.disabled = busy || hist.length < 2; resetB.disabled = busy || hist.length < 2; live.toggleAttribute('data-pg-busy', busy); };
      const said = () => 'Pieces in the whole: ' + cur;
      const label = () => { const l = host.querySelector('.cc-label, .sx-pg-count'); if (l) l.textContent = said(); };
      const ring = () => live.querySelectorAll('[data-key]').forEach(e => { if (/^\d+$/.test(e.getAttribute('data-key'))) e.toggleAttribute('data-pg-on', +e.getAttribute('data-key') === pick); });
      const mount = () => { vmP = vmScene(live, { ...vf, values: v }); vmAt = null; return Promise.resolve(vmP).then(sc => { sc0 = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(k => /^\d+$/.test(k)); ring(); return sc; }); };   /* the pieces under the whole take taps: a tap picks the piece */
      const lays = n => Array.from({ length: n }, () => 'try:' + pick);
      const sync = () => { if (busy || !sc0) return; const want = cur; if (want === shown) return; busy = true; paint();
        const go = want > shown
          ? (() => { const VM = window.VMoves, n = want - shown, prev = VM && VM.forcedValue ? VM.forcedValue() : undefined;
              /* the picture keeps up with the drag (Admin, 27 Nov): pieces the slider has already passed land at once, only the newest travels */
              const fast = n < 2 ? Promise.resolve() : !VM ? sc0.api.playIds(lays(n - 1)) : (VM.setReduced(true), sc0.api.playIds(lays(n - 1))).then(() => VM.setReduced(prev), e => { VM.setReduced(prev); throw e; });
              const quick = f => { if (VM && VM.rate) VM.rate(3); return Promise.resolve().then(f).then(r => { if (VM && VM.rate) VM.rate(1); return r; }, e => { if (VM && VM.rate) VM.rate(1); throw e; }); };   /* the newest piece travels at the drag's pace (3x), then the kit's own pace again */
              return fast.then(() => quick(() => sc0.api.playIds(lays(1)))); })()
          : mount().then(sc => sc && want ? sc.api.replaySteps([lays(want), []]) : null);
        go.catch(() => {}).then(() => { shown = want; ring(); busy = false; paint(); sync(); }); };
      const put = (k, fromBtn) => { cur = k; label(); if (fromBtn && inp && +inp.value !== k) { inp.value = k; bind && bind.render && bind.render(); } sync(); paint(); };
      const onV = k => { k = Math.max(0, Math.min(MAX, Math.round(+k))); if (k === cur) return; hist.push(k); put(k); };
      /* a tap on a piece under the whole picks it: the whole empties and the slider starts again from 0 */
      live.addEventListener('click', e => { if (gone || busy) return; const t = e.target.closest('[data-key]'); const k = t && t.getAttribute('data-key'); if (!k || !/^\d+$/.test(k) || +k === pick) return;
        e.stopPropagation(); pick = +k; hist.length = 1; cur = 0; shown = 0; label(); if (inp) { inp.value = 0; bind && bind.render && bind.render(); } busy = true; paint(); mount().then(() => { busy = false; paint(); }); }, true);
      const CC = window.ContentCanvas;
      if (CC && CC.createSlider) { bind = CC.createSlider(host, { label: said(), type: 2, value: 0, min: 0, max: MAX, step: 1, onChange: onV }); inp = host.querySelector('input'); }
      else { inp = $('input', { type: 'range', min: 0, max: MAX, step: 1, value: 0, 'aria-label': said() }); inp.addEventListener('input', () => onV(inp.value)); host.append($('div', { class: 'sx-pg-count' }, said()), inp); }
      label(); busy = true; mount().then(() => { busy = false; paint(); sync(); });
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-count'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), host),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try each piece. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on MO-09 (G4 M05: paper folded into equal parts, some coloured): the question's own paper as it opens (its parts, the
       coloured ones, the creases already made). The design system's Slider, "Folds: n", folds it once more and opens it as it goes forward
       (fold:n), so the new creases show, and unfolds one fold as it goes back: up to 3 more folds, within MO-09's 4 folds and 48 parts.
       Beside the paper, the coloured parts over all the parts, in the fraction answer type's boxes; on each fold both numbers count up in
       step with the new creases and a ×2 shows beside each for a moment (Admin, 30 Nov 2026, G4 W501: "Overall total number of squares versus
       the numbers that are there"; Play overrides STEP.47's no part numbers). No verdict. Reset opens the paper as it was. */
    function foldPanel(P) {
      toStepsPic && toStepsPic();
      const sq = vf.model === 'MO-05', v0 = sq ? { start: [2, 2], sheet: 'square', dir: 'alternate', before: 0 } : (vf.values || {}), before = +v0.before || 0, st = v0.start, dir = v0.dir || 'along';   /* an MO-05 square folded in half and in half again plays as folded paper (G4 Q820, Q822) */
      let K = 0; { let c = +st[1], r = 1; for (let i = 1; i <= before; i++) { if ((dir === 'across') || (dir === 'alternate' && i % 2)) r *= 2; else c *= 2; }
        for (let i = before + 1; i <= 4 && K < Math.min(3, pgNum(P.folds, 3)); i++) { if ((dir === 'across') || (dir === 'alternate' && i % 2)) r *= 2; else c *= 2; if (c * r > 48) break; K++; } }
      const v = { start: st, sheet: v0.sheet, dir: v0.dir, before, named: 0, folds: Math.max(1, K) };
      let n = 0, want = 0, busy = false, gone = false, cur = null;
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-noname'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      /* the counts: the paper's coloured parts over all its parts, as the paper stands (its folds made before open counted) */
      const top = k => +st[0] * Math.pow(2, before + k), bot = k => +st[1] * Math.pow(2, before + k);
      const box = () => { const b = $('span', { class: 'at-fl-box sx-pg-fxbox' }), x = $('span', { class: 'sx-pg-x2', 'aria-hidden': 'true' }, '×2'); return { b, x, w: $('span', { class: 'at-fl-bx has' }, b, x) }; };
      const T = box(), B = box(), frac = $('span', { class: 'at-fl-frac', role: 'img' }, T.w, $('i', { class: 'at-fl-bar', 'aria-hidden': 'true' }), B.w);
      /* two counts (Admin, 30 Nov 2026): the top is the last coloured part's number ("coloured", in the paper's colour), the bottom the last
         part's number ("all parts"). The fraction keeps the paper's fraction and changes once, when the parts are numbered again (never a
         fraction the paper is not). The square is all one paper, nothing coloured apart: its parts alone. */
      const fe = sq ? $('div', { class: 'sx-pg-fxs sx-pg-fx-on sx-pg-fx-parts' }, $('div', { class: 'sx-pg-fxk' }, 'Parts'), frac)
        : $('div', { class: 'sx-pg-fxs sx-pg-fx-on' }, $('div', { class: 'sx-pg-fxk sx-pg-fxk-c' }, $('span', { class: 'sx-pg-sw2', 'aria-hidden': 'true' }), 'coloured'), frac, $('div', { class: 'sx-pg-fxk' }, 'all parts'));
      const fx = $('div', { class: 'at sx-pg-fx', 'aria-live': 'polite' }, fe);
      const host0 = live.parentElement; if (host0) { host0.classList.add('sx-pg-fxhost'); host0.append(fx); }
      let shownT = top(0), shownB = bot(0);
      const setFx = (t, b2) => { shownT = t; shownB = b2; T.b.textContent = t; B.b.textContent = b2; frac.setAttribute('aria-label', sq ? b2 + ' parts' : t + ' coloured out of ' + b2 + ' parts in all'); };
      const lit = on => { T.w.classList.toggle('sel', on); B.w.classList.toggle('sel', on); };
      const x2 = (on, t) => { [T.x, B.x].forEach(e => { if (t) e.textContent = t; e.classList.toggle('on', on); }); };   /* the ×2 (or ÷2 going back) on each box as the fraction changes */
      let badgeT = null;
      const changed = (t, b2, how) => { setFx(t, b2); lit(true); x2(true, how); clearTimeout(badgeT); badgeT = setTimeout(() => { lit(false); x2(false); }, 1400); };
      setFx(shownT, shownB);
      const place = () => { if (!host0) return; const fb = fx.getBoundingClientRect(), ps = [...live.querySelectorAll('.vm-whole')].map(e => e.getBoundingClientRect()).filter(r => r.width);
        if (!ps.length || !fb.width) return; const x0 = Math.min(...ps.map(r => r.left)), x1 = Math.max(...ps.map(r => r.right)), y0 = Math.min(...ps.map(r => r.top)), y1 = Math.max(...ps.map(r => r.bottom)), sc = fb.width / (fx.offsetWidth || fb.width) || 1, gap = 22 / sc;
        if (x0 - fb.left < 90 * sc) { fe.style.top = ((y1 - fb.top) / sc + gap) + 'px'; fe.style.left = (((x0 + x1) / 2 - fb.left) / sc) + 'px'; fe.style.transform = 'translate(-50%, 0)'; return; }   /* a wide paper: under it */
        fe.style.top = (((y0 + y1) / 2 - fb.top) / sc) + 'px'; fe.style.left = ((x0 - fb.left) / sc - gap) + 'px'; fe.style.transform = 'translate(-100%, -50%)'; };
      const placeSoon = () => { requestAnimationFrame(place); setTimeout(place, 450); setTimeout(place, 1100); };
      window.addEventListener('resize', place);
      /* the parts numbered (Admin, 30 Nov 2026: "anything that is colored, you start off with 1, 2, 3 ... and then ... the non-colored ones"):
         a number on each part, the coloured ones first in reading order, then the rest; drawn over the paper, never part of it. Where the
         numbers would crowd (over 32 parts, or parts under 24 px), each run shows its numbers one at a time as it counts and keeps only its last. */
      const NS = 'http://www.w3.org/2000/svg';
      const dims = k => { let c = +st[1], r = 1; for (let i = 1; i <= before + k; i++) { if ((dir === 'across') || (dir === 'alternate' && i % 2)) r *= 2; else c *= 2; } return [c, r]; };
      let numG = null, numRun = 0;
      const unnumber = () => { numRun++; if (numG) numG.remove(); numG = null; };
      const cellsOf = k => { const sv = live.querySelector('svg'), wh = sv && sv.querySelector('.vm-whole'); if (!wh) return null; let bb; try { bb = wh.getBBox(); } catch (e) { return null; } if (!bb.width) return null;
        const [c, r] = dims(k), cc = sq ? c : Math.round(c * (+st[0]) / (+st[1])), cw = bb.width / c, ch = bb.height / r, list = [];
        for (let y = 0; y < r; y++) for (let x = 0; x < cc; x++) list.push({ x: bb.x + (x + .5) * cw, y: bb.y + (y + .5) * ch, on: 1 });
        for (let y = 0; y < r; y++) for (let x = cc; x < c; x++) list.push({ x: bb.x + (x + .5) * cw, y: bb.y + (y + .5) * ch, on: 0 });
        const m = sv.getScreenCTM(), px = m ? Math.min(cw, ch) * Math.hypot(m.a, m.b) : 99;
        const sw = sv.querySelector('.vm-shade'); if (sw && !sq) { const f = getComputedStyle(sw).fill; if (f && f !== 'none') { const w = fe.querySelector('.sx-pg-sw2'); if (w) w.style.background = f; } }   /* the label's swatch in the paper's own colour */
        return { sv, list, fs: Math.max(c * r > 32 || px < 24 ? 10 : 8, Math.min(15, 0.5 * Math.min(cw, ch))), crowd: c * r > 32 || px < 24, nc: cc * r }; };
      const numberParts = (k, counting) => new Promise(done => { unnumber(); const me = numRun, C = cellsOf(k); if (!C) return done();
        numG = document.createElementNS(NS, 'g'); numG.setAttribute('class', 'sx-pg-nums'); numG.setAttribute('aria-hidden', 'true'); C.sv.append(numG);
        const els = C.list.map((p, i) => { const t = document.createElementNS(NS, 'text'); t.setAttribute('x', p.x.toFixed(1)); t.setAttribute('y', p.y.toFixed(1)); t.setAttribute('font-size', C.fs.toFixed(1)); t.setAttribute('class', 'sx-pg-num' + (p.on ? ' on' : '')); t.textContent = i + 1; return t; });
        const keep = i => !C.crowd || i === C.nc - 1 || i === els.length - 1;
        if (!counting) { els.forEach((t, i) => { if (keep(i)) numG.append(t); }); return done(); }
        const gap = Math.max(35, Math.min(110, 1800 / els.length)); let i = 0;
        const tick = () => { if (me !== numRun) return done(); numG.append(els[i]); if (C.crowd && i > 0 && !keep(i - 1)) els[i - 1].remove();
          if (++i < els.length) setTimeout(tick, gap); else done(); };
        tick(); });
      /* a fold: the old numbers leave as the paper folds; once it is open, the parts are numbered again, counting, coloured first; then the
         fraction changes, both numbers together, with ×2 */
      const countFold = (from, playing) => { unnumber(); return Promise.resolve(playing).then(() => numberParts(from + 1, true)).then(() => changed(top(from + 1), bot(from + 1), '×2')); };
      const host = $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' }); let inp = null, bind = null;
      const label = () => { const l = host.querySelector('.cc-label, .sx-pg-count'); if (l) l.textContent = 'Folds: ' + n; };
      const setVal = k => { if (inp && +inp.value !== k) { inp.value = k; bind && bind.render && bind.render(); } };
      const CC = window.ContentCanvas, onV = k => { want = Math.max(0, Math.min(K, Math.round(+k))); step(); };
      if (CC && CC.createSlider) { bind = CC.createSlider(host, { label: 'Folds: 0', type: 2, value: 0, min: 0, max: Math.max(1, K), step: 1, onChange: onV }); inp = host.querySelector('input'); }
      else { inp = $('input', { type: 'range', min: 0, max: Math.max(1, K), step: 1, value: 0, 'aria-label': 'Folds' }); inp.addEventListener('input', () => onV(inp.value)); host.append($('div', { class: 'sx-pg-count' }, 'Folds: 0'), inp); }
      if (!K && inp) inp.disabled = true;
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (!n && !want) return; want = 0; setVal(0); step(); } }, 'Reset');
      const paint = () => { resetB.disabled = busy || !n; live.toggleAttribute('data-pg-busy', busy); label(); };
      const run = f => { busy = true; paint(); return Promise.resolve().then(f).catch(() => {}).then(() => { busy = false; paint(); placeSoon(); step(); }); };
      const mount = () => { vmP = vmScene(live, { ...vf, model: 'MO-09', variant: undefined, values: v }); vmAt = null; return Promise.resolve(vmP).then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(false); return sc; }); };
      const rebuild = how => run(() => mount().then(sc => sc && n ? sc.api.replaySteps([['fold:' + n], []]) : null).then(() => numberParts(n, true)).then(() => changed(top(n), bot(n), how)));
      /* forward one fold at a time, with its count; back straight to where the slider stands */
      function step() { if (busy || gone || !cur) return;
        if (want > n) { const from = n; n++; run(() => countFold(from, cur.api.playIds(['fold:' + n]))); }
        else if (want < n) { const k = n - want; n = want; unnumber(); rebuild('÷' + Math.pow(2, k)); } }   /* back: numbered again the same way, then the fraction changes once, both numbers together */
      run(() => mount().then(() => numberParts(0, false)));
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-noname'); fx.remove(); window.removeEventListener('resize', place); if (host0) host0.classList.remove('sx-pg-fxhost'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), host),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, resetB),
          $('div', { class: 'sx-try-note' }, 'Fold it as often as you like. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint(); placeSoon();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on MO-06 (G4 M08, S01, S06: a collection shared into equal groups): the question's own things (its noun, icon and count),
       loose, as MO-06's first form draws them. The design system's Slider sets how many groups (2 to 6, never more than 8 in a group, the
       question's own count always in range); each change deals them afresh, and what will not share equally waits in a row under the groups,
       "left over" (spare). No count written, nothing taken or judged (.vm-plain). Undo goes back one change, Reset to the question's own. */
    function sharePanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, T = +v0.things, own = +v0.groups;
      const MIN = Math.max(2, Math.ceil(T / 8), pgNum(P.min, 2)), MAX = Math.max(own, Math.min(pgNum(P.max, 6), T));
      const hist = [own]; let gone = false, busy = false, cur = own;
      live.classList.add('vm-plain', 'vm-pg'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const vals = g => ({ things: T, groups: g, take: 1, noun: v0.noun, icon: v0.icon, spare: true });
      const host = $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' }); let inp = null, bind = null;
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.pop(); put(hist[hist.length - 1], true); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.length = 1; put(hist[0], true); } }, 'Reset');
      const paint = () => { undoB.disabled = busy || hist.length < 2; resetB.disabled = busy || hist.length < 2; live.toggleAttribute('data-pg-busy', busy); };
      const said = () => 'Share into ' + cur + ' groups';
      /* how many things in each group, live under the slider (Admin, 30 Nov 2026, G4 Q508: "the number of groups and items inside the
         group"), and what is left over when the share is not equal; the question's own noun, counted. A count, never a verdict. */
      const nounOf = n => { const w = String(v0.noun || 'thing').trim().toLowerCase(); if (n === 1) return w;
        return /[^aeiou]y$/.test(w) ? w.slice(0, -1) + 'ies' : /(s|x|z|ch|sh)$/.test(w) || /[^aeiou]o$/.test(w) ? w + 'es' : w + 's'; };
      const out = $('div', { class: 'sx-pg-readout', 'aria-live': 'polite' });
      const readout = () => { const each = Math.floor(T / cur), left = T - each * cur; out.textContent = each + ' ' + nounOf(each) + ' in each group' + (left ? ', ' + left + ' left over' : ''); };
      const label = () => { const l = host.querySelector('.cc-label, .sx-pg-count'); if (l) l.textContent = said(); readout(); };
      const deal = () => { busy = true; paint(); const g = cur;
        vmP = vmScene(live, { ...vf, values: vals(g) }); vmAt = null;
        return Promise.resolve(vmP).then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); return sc && sc.api.playIds ? sc.api.playIds(['group']) : null; })
          .catch(() => {}).then(() => { busy = false; paint(); if (cur !== g) deal(); }); };
      const put = (g, fromBtn) => { cur = g; label(); if (fromBtn && inp && +inp.value !== g) { inp.value = g; bind && bind.render && bind.render(); } if (!busy) deal(); else paint(); };
      const onV = k => { k = Math.max(MIN, Math.min(MAX, Math.round(+k))); if (k === cur) return; hist.push(k); put(k); };
      const CC = window.ContentCanvas;
      if (CC && CC.createSlider) { bind = CC.createSlider(host, { label: said(), type: 2, value: own, min: MIN, max: MAX, step: 1, onChange: onV }); inp = host.querySelector('input'); }
      else { inp = $('input', { type: 'range', min: MIN, max: MAX, step: 1, value: own, 'aria-label': said() }); inp.addEventListener('input', () => onV(inp.value)); host.append($('div', { class: 'sx-pg-count' }, said()), inp); }
      label(); deal();
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), host, out),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try lots of groups. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on MO-07 rows (G4 M03: the same whole cut into different numbers of equal parts): two of the question's own wholes,
       one above the other, each with one part shaded. A slider for each sets how many equal parts it is cut into (2 to 12); each change
       redraws them and lays one shaded part on the other (the model's own lay), so the child sees which part is bigger as the cuts change. No names or
       verdicts (.vm-plain); the counts are the sliders' own. Undo goes back one change, Reset to the question's own cuts. */
    function rowsPanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, R = Array.isArray(v0.rows) ? v0.rows : [{ f: v0.a }, { f: v0.b }], top = R[0], bot = R.find((q, i) => i > 0 && +q.f[1] !== +top.f[1]) || R[1];
      /* G23 (W724, 30 Nov 2026): the Play keeps On your own's letters (each row's label) and writes each piece's name (1/6, 1/10) as the sliders set it */
      const look = q => ({ hue: q.hue, who: q.who, label: q.label }), MIN = Math.max(2, pgNum(P.min, 2)), MAX = Math.min(12, pgNum(P.max, 12));
      const start = [+top.f[1], +bot.f[1]], hist = [start.slice()]; let gone = false, busy = false, cur = start.slice();
      live.classList.add('vm-plain', 'vm-pg'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const vals = (a, b) => ({ whole: v0.whole, material: v0.material, given: 'shaded', names: true, lay: Object.assign({ stay: true }, v0.lay || {}, { align: 'edge' }),   /* from the same edge: the clearest way to see which is bigger */
        rows: [Object.assign(look(top), { f: [Math.min(+top.f[0] || 1, a), a] }), Object.assign(look(bot), { f: [Math.min(+bot.f[0] || 1, b), b] })] });
      const hosts = [0, 1].map(() => $('div', { class: 'pl2-slide sx-pg-slide sx-pg-rows' })), ins = [], binds = [];
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.pop(); put(hist[hist.length - 1], true); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { if (busy || hist.length < 2) return; hist.length = 1; put(hist[0], true); } }, 'Reset');
      const paint = () => { undoB.disabled = busy || hist.length < 2; resetB.disabled = busy || hist.length < 2; live.toggleAttribute('data-pg-busy', busy); };
      const draw2 = () => { busy = true; paint(); const ab = cur.slice();
        vmP = vmScene(live, { ...vf, variant: 'rows', values: vals(ab[0], ab[1]) });   /* rows by name: a picture with no variant (a pair, G4 Q376) is drawn as rows */ vmAt = null;
        return Promise.resolve(vmP).then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(false); return sc && sc.api.playIds ? sc.api.playIds(['lay']) : null; })
          .catch(() => {}).then(() => { busy = false; paint(); if (cur[0] !== ab[0] || cur[1] !== ab[1]) draw2(); }); };
      const put = (ab, fromBtn) => { cur = ab.slice(); label(); if (fromBtn) ins.forEach((inp, i) => { if (inp && +inp.value !== cur[i]) { inp.value = cur[i]; binds[i] && binds[i].render && binds[i].render(); } }); if (!busy) draw2(); else paint(); };
      const onV = (i, k) => { k = Math.max(MIN, Math.min(MAX, Math.round(+k))); if (k === cur[i]) return; const ab = cur.slice(); ab[i] = k; hist.push(ab); put(ab); };
      const CC = window.ContentCanvas, names = v0.whole === 'circle' ? ['Left', 'Right'] : ['Top', 'Bottom'], said = i => names[i] + ': ' + cur[i] + ' equal parts';
      const label = () => hosts.forEach((h, i) => { const l = h.querySelector('.cc-label, .sx-pg-count'); if (l) l.textContent = said(i); });   /* the count the child sets, shown as the slider's own label */
      hosts.forEach((h, i) => { if (CC && CC.createSlider) { binds[i] = CC.createSlider(h, { label: said(i), type: 2, value: start[i], min: MIN, max: MAX, step: 1, onChange: k => onV(i, k) }); ins[i] = h.querySelector('input'); }
        else { const inp = $('input', { type: 'range', min: MIN, max: MAX, step: 1, value: start[i], 'aria-label': names[i] }); inp.addEventListener('input', () => onV(i, inp.value)); h.append($('div', { class: 'sx-pg-count' }, said(i)), inp); ins[i] = inp; } });
      label(); draw2();
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), $('div', { class: 'sx-pg-pair' }, ...hosts)),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try lots of cuts. Feel sure? Go on to the steps.')));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on the MO-07 wall: the chart as On your own shows it (Admin, 30 Nov 2026, G4 W522: the Play, the Hint, starts where On your
       own is): its rows and names, and the pieces it prints shaded or marked; none of the question's own lays, which are moves. One tap on a piece
       lays that piece into the shaded (else marked) piece, after the ones already there (below). Nothing judged (.vm-plain). */
    function wallPanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, ownF = it.figure && it.figure.kind === 'vm' && it.figure.model === vf.model && it.figure.values ? it.figure.values : null, at = ownF || v0;
      const base = { rows: v0.rows, given: at.shade || at.shaded ? 'shaded' : true, labels: v0.labels !== false, tap: 'pieces' };
      ['shade', 'under'].forEach(k => { if (at[k] != null) base[k] = JSON.parse(JSON.stringify(at[k])); });   /* the pieces On your own shows shaded or marked */
      if (base.under != null && Array.isArray(v0.rows)) base.tap_rows = v0.rows.map((d, r) => r).filter(r => +v0.rows[r] <= 6);   /* a marked piece's row stays tappable: in the Play the child lays pieces on it (the drawing leaves it out for the question's own taps) */
      /* one tap, one piece (Admin, 30 Nov 2026, W522: "the play is not intuitive for a kid to understand… can you make it intuitive?"): the target is
         fixed, the piece On your own shows shaded (else marked). A tap on a piece in any other row lays that piece itself into it (PR 876 review: the
         piece tapped is the one that slides and lights), next to those already there, from its left edge; a piece already laid takes no second tap; a piece from another row starts the target again with that size. The laid pieces carry the Play's count
         badges (1, 2, ...), not the chart's own numerals, and a line says what the lay did, a count, never a verdict. Undo takes back the last piece,
         Reset empties the target. */
      const rows = (v0.rows || []).map(Number), tKey = (() => { const sh = [].concat(at.shade || at.shaded || [])[0], un = at.under; return sh && sh.row != null ? [sh.row, sh.from || 0] : Array.isArray(un) ? [un[0], un[1]] : null; })();
      const hist = [], taps = [], after = []; let busy = false, gone = false, cur = null, lay = null;   /* taps, after: what the child did while a piece slid, played in turn (G22); lay: {row, picks}: the pieces of that row the child tapped, in the order tapped, laid in the target */
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-wall', 'vm-pg-q'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const out = $('div', { class: 'sx-pg-readout', 'aria-live': 'polite' });
      /* Undo and Reset drop the taps still waiting, and wait for the piece sliding in (G22) */
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { taps.length = 0; after.push(() => { if (hist.length) { lay = hist.pop(); return rebuild(false); } }); pump(); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { taps.length = 0; after.length = 0; after.push(() => { if (lay || hist.length) { hist.length = 0; lay = null; return rebuild(false); } }); pump(); } }, 'Reset');
      const paint = () => { undoB.disabled = !hist.length; resetB.disabled = !lay && !taps.length; live.toggleAttribute('data-pg-busy', busy); };
      /* one thing at a time: an Undo or Reset first, then the next tap, each once the piece before has landed (G22: a tap while a piece slid was dropped) */
      const pump = () => { if (busy || gone) return; if (after.length) { const r0 = after.shift()(); if (!r0) pump(); return; }
        while (taps.length) { const [r, c] = taps.shift(); if (lay && lay.row === r && lay.picks.indexOf(c) >= 0) continue;   /* a piece already laid: nothing more */
          const next = lay && lay.row === r ? { row: r, picks: lay.picks.concat(c) } : { row: r, picks: [c] }; hist.push(lay); lay = next; rebuild(true); return; }
        paint(); };
      const laysOf = l => !l || !tKey ? [] : l.picks.map((p, k) => ({ id: 'p' + k, move: [l.row, p, 1], onto: [tKey[0], tKey[1] + k * rows[tKey[0]] / rows[l.row]] }));   /* each tapped piece its own lay, the piece itself (PR 876 review: the one tapped slides and lights), landing after the ones before */
      const mount = l => { const ls = laysOf(l); vmP = vmScene(live, { ...vf, variant: 'wall', values: { ...base, lays: ls, stay_ids: ls.map(x => x.id) } }); vmAt = null;
        return vmP.then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(null); return sc; }); };
      const words = l => { if (!l || !tKey) return ''; const n = l.picks.length, d = rows[l.row], a = n * rows[tKey[0]], who = n + ' piece' + (n === 1 ? '' : 's') + ' of 1/' + d;
        return a === d ? who + (n === 1 ? ' fills' : ' fill') + ' it exactly' : a < d ? who + (n === 1 ? ' leaves' : ' leave') + ' a gap' : who + (n === 1 ? ' goes' : ' go') + ' past it'; };
      /* the count badges on the laid pieces: the target's left edge plus one piece's width each, in the target row */
      const badges = () => { const svg = live.querySelector('svg.vm-svg') || live.querySelector('svg'); if (!svg) return; let g = svg.querySelector('g.pg-marks'); if (g) g.remove(); if (!lay || !tKey) return;
        const te = svg.querySelector('path[data-key="' + tKey[0] + ':' + tKey[1] + '"]'); if (!te) return; const tb = te.getBBox(), w = tb.width * rows[tKey[0]] / rows[lay.row];
        const NS = 'http://www.w3.org/2000/svg', mk = (t, at0, tx) => { const e = document.createElementNS(NS, t); Object.entries(at0).forEach(([k, v]) => e.setAttribute(k, v)); if (tx != null) e.textContent = tx; return e; };
        g = mk('g', { class: 'pg-marks', 'aria-hidden': 'true' }); svg.append(g);
        for (let k = 0; k < lay.picks.length; k++) { const cx = tb.x + k * w + Math.min(15, w / 2), cy = tb.y + 15; g.append(mk('circle', { class: 'pg-badge', cx: cx.toFixed(1), cy: cy.toFixed(1), r: 13 })); g.append(mk('text', { class: 'pg-n', x: cx.toFixed(1), y: (cy + 6).toFixed(1), 'text-anchor': 'middle' }, String(k + 1))); } };
      /* draw the target as it stands: the pieces before the last laid at once; the last slides in when grow, else at once */
      const rebuild = grow => { busy = true; paint(); out.textContent = ''; const svg0 = live.querySelector('svg'), old = svg0 && svg0.querySelector('g.pg-marks'); if (old) old.remove();
        return mount(lay).then(sc => { const ids = laysOf(lay).map(x => 'lay:' + x.id); if (!ids.length || !sc) return; const before = grow ? ids.slice(0, -1) : ids, last = grow ? [ids[ids.length - 1]] : [];
            return sc.api.replaySteps([before, []]).then(() => last.length ? sc.api.playIds(last) : null); })
          .catch(() => {}).then(() => { busy = false; badges(); out.textContent = words(lay); paint(); pump(); }); };
      live.addEventListener('click', e => { if (gone || !cur || !tKey) return; const pd = e.target.closest('[data-key]'); if (!pd) return; const m = /^(\d+):(\d+)$/.exec(pd.getAttribute('data-key') || ''); if (!m) return;
        const r = +m[1], c = +m[2]; if (r === tKey[0]) return;   /* the target's own row: nothing to lay */
        setTimeout(() => { if (cur && cur.api.ctx) cur.api.ctx.picks.clear(); taps.push([r, c]); paint(); pump(); }, 0); }, true);
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-wall', 'vm-pg-q'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), out),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB),
          $('div', { class: 'sx-try-note' }, 'Try lots of pieces. Feel sure? Go on to the steps.')));
      mount(null).then(paint); sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step \u2192'); else hooks.next(ready, false); }
    }
    function edgeDots(outline) { const n = String(outline).match(/-?\d+(\.\d+)?/g).map(Number), xs = [], ys = [];
      let cx = 0, cy = 0; String(outline).replace(/([MLHV])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g, (m, c, a, b) => { if (c === 'H') cx = +a; else if (c === 'V') cy = +a; else { cx = +a; cy = +b; } xs.push(cx); ys.push(cy); return m; });
      const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), out = [];
      /* G27 (the SMEs' 789.5, 790.3 review: dots stacked at a strip's ends, crowded on a sheet's short sides): the dots are as far apart on every
         side, a quarter of the longer side (an eighth on a long strip, over 3 to 1, so they fall on its squares' lines), and a short side takes
         only its corners, or its middle too */
      const w = x1 - x0, h = y1 - y0, lg = Math.max(w, h), sp = lg / (Math.min(w, h) > 0 && lg / Math.min(w, h) > 3 ? 8 : 4), ev = n => n < 1.5 ? 1 : Math.max(2, 2 * Math.round(n / 2)), nx = ev(w / sp), ny = ev(h / sp);
      for (let i = 0; i < nx; i++) out.push([x0 + (x1 - x0) * i / nx, y0]);
      for (let j = 0; j < ny; j++) out.push([x1, y0 + (y1 - y0) * j / ny]);
      for (let i = nx; i > 0; i--) out.push([x0 + (x1 - x0) * i / nx, y1]);
      for (let j = ny; j > 0; j--) out.push([x0, y0 + (y1 - y0) * j / ny]);
      return out.map(q => q.map(z => +z.toFixed(1))); }
    function cornerDots(outline) {   /* a straight-edged outline that is not a rectangle (a house, a star): every corner and the middle of every edge, in order round it */
      const pts = []; let cx = 0, cy = 0;
      String(outline).replace(/([MLHV])\s*(-?[\d.]+)(?:[ ,]+(-?[\d.]+))?/g, (m, c, a, b) => { if (c === 'H') cx = +a; else if (c === 'V') cy = +a; else { cx = +a; cy = +b; } pts.push([cx, cy]); return m; });
      const last = pts[pts.length - 1]; if (pts.length > 1 && last[0] === pts[0][0] && last[1] === pts[0][1]) pts.pop();
      const out = []; pts.forEach((q, i) => { const r = pts[(i + 1) % pts.length]; out.push(q, [(q[0] + r[0]) / 2, (q[1] + r[1]) / 2]); });
      return out.map(q => q.map(z => +z.toFixed(1))); }
    function outlineKind(outline) {   /* 'rect' (four corners, edges upright and level), 'poly' (straight edges, up to 12 corners), else 'curve' (curves, or many short edges) */
      const o = String(outline); if (/[CQAST]/i.test(o.replace(/^M/, ''))) return 'curve';
      const pts = cornerDots(o).filter((_, i) => i % 2 === 0);
      if (pts.length === 4 && pts.every((q, i) => { const r = pts[(i + 1) % 4]; return q[0] === r[0] || q[1] === r[1]; })) return 'rect';
      return pts.length <= 12 ? 'poly' : 'curve'; }
    /* The Playground on MO-08's candidate wholes (W603 review, 30 Nov 2026: the Hint "Lay each strip as many times as its bottom number on each
       band"): the question's own pieces and wholes. The child picks a piece (its letter) and a whole (a tap on it, or its letter); once both are
       picked the drawing's own try plays at once (try:<piece>.<whole>): the piece's copies slide onto that whole, numbered as they land, and stay
       until the next pick. Nothing judged (.vm-plain). Undo takes back the last lay, Reset starts again. */
    function candPanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, P0 = Array.isArray(v0.pieces) ? v0.pieces : v0.piece ? [v0.piece] : [], pcs = P0.map(p => p && p.label != null ? String(p.label) : null).filter(Boolean), wholes = (v0.candidates || []).map(c => String(c.label));
      /* the lay in words (W603 review, 30 Nov 2026: "4 copies of Q fill Y exactly" / "3 copies of R leave a gap on Z"), a count, never a verdict:
         how many copies (the piece's bottom number), and from the drawing's own fill (data-try-verdict) and the two areas, whether they fill
         the whole exactly, leave a gap, or go past it */
      const areaOf = d => { const NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path'); sv.setAttribute('style', 'position:absolute;width:0;height:0;visibility:hidden'); pa.setAttribute('d', d || ''); sv.append(pa); document.body.append(sv);
        let A = 0; try { const L = pa.getTotalLength(), n = 240, q = []; for (let i = 0; i < n; i++) { const t = pa.getPointAtLength(L * i / n); q.push([t.x, t.y]); } q.forEach((u, i) => { const w = q[(i + 1) % n]; A += u[0] * w[1] - w[0] * u[1]; }); A = Math.abs(A) / 2; } catch (e) { A = 0; } sv.remove(); return A; };
      const copiesOf = L => { const p = P0[Math.max(0, pcs.indexOf(L))] || P0[0] || {}; return +((p.says || [])[1]) || 1; };
      const wordsFor = (L, W) => { const all = copiesOf(L), p = P0[Math.max(0, pcs.indexOf(L))] || P0[0] || {}, c = (v0.candidates || [])[wholes.indexOf(W)] || {};
        /* MO-08 v17 (G21): a try that goes past the whole stops at the first copy that does not fit, which stays past its edge: the line counts the copies on the picture */
        const laidN = [...live.querySelectorAll('svg .vm-n')].filter(e => +getComputedStyle(e).opacity > 0.3).length, past = !!live.querySelector('svg .vm-lay[data-over]'), n = past && laidN ? laidN : all;
        const who = n + ' cop' + (n === 1 ? 'y' : 'ies') + (L ? ' of ' + L : ''), verb = n === 1 ? 's' : '';
        if (past) return who + ' go' + (n === 1 ? 'es' : '') + ' past ' + W;
        const vt = [...live.querySelectorAll('[data-try-verdict]')].filter(e => (e.getAttribute('data-try') || '').endsWith('C' + wholes.indexOf(W))).pop(), cover = vt ? vt.getAttribute('data-try-verdict') === 'cover' : null;
        if (cover) return who + ' fill' + verb + ' ' + W + ' exactly';
        const a = n * areaOf(p.outline), A = areaOf(c.outline); if (!A || !a) return who + ' laid on ' + W;
        return a < A * 0.97 ? who + ' leave' + verb + ' a gap on ' + W : a > A * 1.03 ? who + ' go' + (n === 1 ? 'es' : '') + ' past ' + W : who + ' do' + (n === 1 ? 'es' : '') + ' not fit ' + W + ' exactly'; };
      const out = $('div', { class: 'sx-pg-readout', 'aria-live': 'polite' });
      let piece = pcs.length > 1 ? null : (pcs[0] || null), whole = null, busy = false, gone = false, cur = null; const made = [];
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-q'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const idOf = (p, w) => 'try:' + (p && pcs.length > 1 ? p + '.' : '') + w;
      const mount = () => { vmP = vmScene(live, { ...vf, values: { ...v0, stay: true } }); vmAt = null; return Promise.resolve(vmP).then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(k => wholes.indexOf(String(k)) >= 0); return sc; }); };   /* stay (MO-08 v16): the lay stays, numbered, until the next lay, Undo or Reset */
      /* one thing at a time, in the order the child did them (G22: a pick or an Undo while copies slid was dropped): what comes while busy waits its turn */
      const waiting = [], run = f => { if (gone) return; if (busy) { waiting.push(f); paint(); return; } busy = true; paint();
        Promise.resolve().then(f).catch(() => {}).then(() => { busy = false; paint(); if (waiting.length) run(waiting.shift()); }); };
      const rest = () => mount().then(sc => sc && made.length ? sc.api.replaySteps([made.slice(), []]) : null);
      const chip = (txt0, on, f) => $('button', { class: 'sx-try-ctl sx-pg-chip2', type: 'button', 'aria-pressed': String(!!on), onclick: f }, txt0);
      const pieceRow = $('div', { class: 'sx-try-row sx-pg-chips2', role: 'group', 'aria-label': 'Pieces' }), wholeRow = $('div', { class: 'sx-try-row sx-pg-chips2', role: 'group', 'aria-label': 'Wholes' });
      /* the lay starts as soon as a piece and a whole are both picked (Admin, 30 Nov 2026, W603: no Lay it press); a new pick lays again, the last
         lay's copies taken away first (stay, MO-08 v16) */
      /* once a lay starts, the whole is picked afresh (G22): the next whole tapped lays the same piece, and a new piece waits for its whole, rather than laying
         at once on the whole the last lay used */
      const lay = () => { if ((!piece && pcs.length) || !whole) return; const id = idOf(piece, whole), L = piece, W = whole; whole = null; paint(); run(() => { out.textContent = ''; return cur.api.playIds([id]).then(() => { made.push(id); out.textContent = wordsFor(L, W); }); }); };
      /* Undo and Reset drop the lays still waiting (G22) */
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { waiting.length = 0; run(() => { if (!made.length) return; made.pop(); out.textContent = ''; return rest(); }); } }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => { waiting.length = 0; whole = null; if (pcs.length > 1) piece = null; paint(); run(() => { made.length = 0; out.textContent = ''; return rest(); }); } }, 'Reset');
      function paint() {
        pieceRow.replaceChildren(...(pcs.length > 1 ? pcs.map(p => chip(p, p === piece, () => { piece = p; paint(); lay(); })) : []));
        wholeRow.replaceChildren(...wholes.map(w => chip(w, w === whole, () => { whole = w; paint(); lay(); })));
        undoB.disabled = !busy && !made.length; resetB.disabled = !busy && !made.length && !whole;
        live.toggleAttribute('data-pg-busy', busy); }
      live.addEventListener('click', e => { if (gone) return; const t = e.target.closest('[data-key]'); const k = t && String(t.getAttribute('data-key')); if (k && wholes.indexOf(k) >= 0) setTimeout(() => { whole = k; paint(); lay(); }, 0); });
      run(mount);
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-q'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)),
          /* one row for the piece and the whole, one for the moves, so nothing scrolls (W603 review, 30 Nov 2026) */
          $('div', { class: 'sx-pg-pick' }, pcs.length > 1 ? $('span', { class: 'sx-pg-k3' }, 'Piece') : null, pieceRow, $('span', { class: 'sx-pg-k3' }, 'Whole'), wholeRow),
          $('div', { class: 'sx-try-row sx-pg-moves' }, undoB, resetB), out));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* The Playground on a row of cards (MO-05 row, G4 W115; Admin, 30 Nov 2026: "play is not in its standard design"): the question's own
       cards, each with its printed cut. The child picks a card (a tap on it, or its letter) and a move (Fold, or Turn where the call offers
       it); once both are picked the drawing's own move plays at once (fold:<card>): one part laid on the other, folded over the cut or turned
       round about its middle, and the words "Covers completely" / "Does not cover completely" show and dissolve (say 'fade'). Whether it
       covers is the drawing's own measure on the card (halves 'auto'), never the question's answer: a card cut corner to corner does not
       cover folded, and covers turned. Each card keeps its last move's tick or cross. Undo takes back the last move, Reset starts again. */
    function rowPanel(P) {
      toStepsPic && toStepsPic();
      const v0 = vf.values || {}, shapes = v0.shapes || [], labOf = (sh, i) => sh && sh.label != null && String(sh.label) !== '' ? String(sh.label) : '#' + i, labs = shapes.map(labOf), cards = labs.filter((l, i) => shapes[i] && shapes[i].label != null && String(shapes[i].label) !== '');
      const MV = { fold: 'Fold', turn: 'Turn' }, kinds = [...new Set([].concat(P.moves || []).map(m => m && m.do).filter(k => MV[k]))]; if (!kinds.length) kinds.push('fold');
      let card = null, kind = kinds.length === 1 ? kinds[0] : null, busy = false, gone = false, cur = null; const made = [];   /* made: {c: card, k: fold | turn} */
      live.classList.add('vm-pg'); const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');
      const lastOf = () => { const o = {}; made.forEach(m => { o[m.c] = m.k; }); return o; };
      const valuesFor = last => { const v = { ...v0 }; delete v.answer;
        v.shapes = shapes.map((sh, i) => { const s2 = { ...sh }, k = last[labs[i]] || sh.check || 'fold'; delete s2.tap; s2.say = 'fade'; s2.halves = 'auto'; if (k === 'turn') s2.check = 'turn'; else delete s2.check; return s2; });
        return v; };
      const mount = last => { vmP = vmScene(live, { ...vf, values: valuesFor(last) }); vmAt = null;
        return Promise.resolve(vmP).then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(k => cards.includes(String(k))); pickOn(); return sc; }); };
      const pickOn = () => { if (!cur) return; cur.api.ctx.picks.clear(); if (card != null) cur.api.ctx.picks.add(card); Promise.resolve(cur.api.playIds(['sync'])).catch(() => {}); };
      /* the picture as the moves so far leave it: every card's last move landed at once, then (play) the newest one seen moving */
      const lay = play => { const last = lastOf(), m = made[made.length - 1], before = Object.keys(last).filter(c => !play || !m || c !== m.c).map(c => 'fold:' + c);
        return mount(last).then(sc => sc && sc.api.replaySteps([before, []])).then(() => play && m && cur ? cur.api.playIds(['fold:' + m.c]) : null); };
      const run = f => { if (busy || gone) return; busy = true; paint(); Promise.resolve().then(f).catch(() => {}).then(() => { busy = false; paint(); }); };
      const go = () => { if (card == null || !kind || busy) return; const c = card, k = kind; run(() => { made.push({ c, k }); return lay(true); }); };
      const chip = (t, on, f) => $('button', { class: 'sx-try-ctl sx-pg-chip2', type: 'button', 'aria-pressed': String(!!on), onclick: f }, t);
      const cardRow = $('div', { class: 'sx-try-row sx-pg-chips2', role: 'group', 'aria-label': 'Cards' }), moveRow = $('div', { class: 'sx-try-row sx-pg-chips2', role: 'group', 'aria-label': 'Moves' });
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => run(() => { made.pop(); return lay(false); }) }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => run(() => { made.length = 0; card = null; if (kinds.length > 1) kind = null; return lay(false); }) }, 'Reset');
      function paint() {
        cardRow.replaceChildren(...cards.map(c => chip(c, c === card, () => { if (!busy) { card = c; paint(); pickOn(); go(); } })));
        moveRow.replaceChildren(...(kinds.length > 1 ? kinds.map(k => chip(MV[k], k === kind, () => { if (!busy) { kind = k; paint(); go(); } })) : []));
        undoB.disabled = busy || !made.length; resetB.disabled = busy || (!made.length && card == null);
        live.toggleAttribute('data-pg-busy', busy); }
      live.addEventListener('click', e => { if (gone || busy) return; const t = e.target.closest('[data-key]'); const k = t && String(t.getAttribute('data-key')); if (k && cards.includes(k)) setTimeout(() => { card = k; paint(); pickOn(); go(); }, 0); });
      run(() => lay(false));
      const ready = () => { if (gone || !alive) return; gone = true;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-pg'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)),
          /* one row for the cards, one for the moves with Undo and Reset at its end, so nothing scrolls (as W603's Play) */
          $('div', { class: 'sx-pg-pick' }, $('span', { class: 'sx-pg-k3' }, 'Card'), cardRow),
          $('div', { class: 'sx-pg-pick' }, kinds.length > 1 ? $('span', { class: 'sx-pg-k3' }, 'Move') : null, moveRow, $('div', { class: 'sx-try-row sx-pg-moves sx-pg-end' }, undoB, resetB))));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step →'); else hooks.next(ready, false); }
    }
    /* the Play's first-time cue, once the Play is on the page: a slider's thumb dragged, else a piece tapped (on the chart, the first
       piece of its last row: the small pieces the child lays) */
    function playCue(P) { setTimeout(() => { const root = live.closest('.sx') || document, pane = root.querySelector && root.querySelector('.sx-pg-pane'); if (!pane || !pane.isConnected || !live.isConnected) return;   /* the Play still on the page */
      const sl = pane.querySelector('input[type=range]:not(:disabled)'); if (sl) { fingerCue(sl, { slider: true }); return; }
      const ps = [...live.querySelectorAll('[role=button][data-key]')].filter(e => e.getBoundingClientRect().width); if (!ps.length) return;
      const rc = e => (/^(\d+):(\d+)$/.exec(e.getAttribute('data-key')) || [0, 0, 0]).slice(1).map(Number);
      const t = P.form === 'wall' ? ps.slice().sort((a, b) => rc(b)[0] - rc(a)[0] || rc(a)[1] - rc(b)[1])[0] : ps[0];
      fingerCue(t); }, 1400); }
    function playPanel(P) { const out = playPanel0(P); playCue(P); return out; }
    function playPanel0(P) {
      if (P.form === 'row') return rowPanel(P);
      if (P.form === 'parts') return partsPanel(P);
      if (P.form === 'tray') return trayPanel(P);
      if (P.form === 'lay') return Array.isArray((vf.values || {}).candidates) ? candPanel(P) : slidePanel(P);
      if (P.form === 'fold') return foldPanel(P);
      if (P.form === 'share') return sharePanel(P);
      if (P.form === 'rows') return rowsPanel(P);
      if (P.form === 'wall') return wallPanel(P);
      /* G27 (the SMEs' 789.3, 789.5, 790.3, 790.4 review, 30 Nov 2026): the cut Play opens on On your own's picture, as the other Plays do: the
         same outline, its frame, its printed lines (a strip's squares), its lettered lines and material, drawn as they are there; only the dots
         take taps. A row of sheets plays one sheet at a time, the one picked under "Sheet" (each sheet with its own printed cut or lines). */
      const v0 = vf.values || {}, ownF = it.figure && it.figure.kind === 'vm' && it.figure.model === vf.model && it.figure.values ? it.figure.values : null, at = ownF || v0;
      const rowSh = Array.isArray(at.shapes) && at.shapes.length ? at.shapes.filter(sh => sh && sh.outline) : null; let sheet = 0;
      const valsFor = () => { const src = rowSh ? rowSh[sheet] : at, v = { outline: src.outline, box: src.box || (rowSh ? undefined : at.box), one: true, check: 'auto', pg: true };   /* each cut folds where its parts match by folding, else turns where they match by turning (MO-05 check 'auto'); pg: it starts at once (Admin, 28 Nov 2026, G4 Q170, W01) */
        if (rowSh) { const ls = [].concat(src.lines || []).concat(Array.isArray(src.cut) ? [src.cut] : []); if (ls.length) v.marks = ls; }
        else { if (at.marks != null || at.cuts != null) v.marks = [].concat(at.marks || [], Array.isArray(at.cuts) ? at.cuts : []); }   /* the question's lines (printed, and the lines to choose from) drawn as printed lines: the dots cut (lettered lines are not drawn in dots mode) */
        ['material', 'decor'].forEach(k => { if (at[k] != null) v[k] = at[k]; });
        const kind = outlineKind(src.outline); v.dots = kind === 'curve' ? curveDots(src.outline) : kind === 'poly' ? cornerDots(src.outline) : edgeDots(src.outline); v.join = true;
        v.dots = withLineEnds(src.outline, v.dots, v.marks || [], kind === 'curve');
        if (kind !== 'rect') v.answer = [[0, Math.floor(v.dots.length / 2)]];
        else { const ys = v.dots.map(q => q[1]), xs = v.dots.map(q => q[0]), my = (Math.min(...ys) + Math.max(...ys)) / 2, mx = (Math.min(...xs) + Math.max(...xs)) / 2;
          let A = v.dots.findIndex(q => q[0] === Math.min(...xs) && Math.abs(q[1] - my) < 0.2), B = v.dots.findIndex(q => q[0] === Math.max(...xs) && Math.abs(q[1] - my) < 0.2);
          if (A < 0 || B < 0) { A = v.dots.findIndex(q => q[1] === Math.min(...ys) && Math.abs(q[0] - mx) < 0.2); B = v.dots.findIndex(q => q[1] === Math.max(...ys) && Math.abs(q[0] - mx) < 0.2); }   /* a long strip: its dots across the middle, top to bottom */
          v.answer = [[Math.max(0, Math.min(A, B)), Math.max(A, B, 1)]]; }   /* the model asks for a pair; never shown or judged in play (.vm-plain, nothing checked) */
        return v; };
      const hist = []; let busy = false, gone = false, cur = null;
      pgFit = !!rowSh;
      const mount = () => { vmP = vmScene(live, { ...vf, variant: undefined, values: valsFor() }); vmAt = null;
        return vmP.then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(k => /^d\d+$/.test(k)); paint(); return sc; }); };
      live.classList.add('vm-plain', 'vm-pg', 'vm-pg-cut'); toStepsPic && toStepsPic();   /* vm-pg-cut: the verdict shows (moves.css) */
      const sxRoot = live.closest('.sx'); if (sxRoot) sxRoot.classList.add('sx-pg');   /* Admin, 26 Nov: no steps list while the child plays; two columns, the picture and the Playground */
      /* a row of sheets: the sheet the child cuts, picked by its letter; a new sheet starts clean */
      const sheetRow = rowSh && rowSh.length > 1 ? $('div', { class: 'sx-pg-pick' }, $('span', { class: 'sx-pg-k3' }, 'Sheet'), $('div', { class: 'sx-try-row sx-pg-chips2', role: 'group', 'aria-label': 'Sheets' })) : null;
      const paintSheets = () => { if (!sheetRow) return; sheetRow.lastChild.replaceChildren(...rowSh.map((sh, i) => $('button', { class: 'sx-try-ctl sx-pg-chip2', type: 'button', 'aria-pressed': String(i === sheet),
        onclick: () => { if (busy || i === sheet) return; sheet = i; hist.length = 0; paintSheets(); rebuild(); } }, String(sh.label != null ? sh.label : i + 1)))); };
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => undo() }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => resetAll() }, 'Reset');
      const readyB = hooks ? null : $('button', { class: 'go sx-try-ready', type: 'button', onclick: () => ready() }, 'Now solve it step by step \u2192');
      const paint = () => { undoB.disabled = busy || !hist.length; resetB.disabled = busy || !hist.length; live.toggleAttribute('data-pg-busy', busy); };
      const dotsNow = () => cur ? [...cur.api.ctx.picks].filter(k => /^d\d+$/.test(k)).map(k => +k.slice(1)) : [];
      const tryPair = (a, b) => { busy = true; paint(); const id = 'try:d' + Math.min(a, b) + '-d' + Math.max(a, b);
        [a, b].forEach(i => { const pd = live.querySelector('.vm-pad[data-key="d' + i + '"]'); if (pd) pd.dispatchEvent(new MouseEvent('click', { bubbles: true })); });
        hist.push(id); return Promise.resolve(cur.api.playIds([id])).catch(() => { hist.pop(); }).then(() => { busy = false; paint(); }); };
      live.addEventListener('click', e => { if (gone || busy || !cur || !e.target.closest('.vm-pad')) return; setTimeout(() => { const ks = dotsNow(); if (ks.length === 2) tryPair(ks[0], ks[1]); }, 0); });
      const rebuild = () => { busy = true; paint(); return mount().then(sc => sc && hist.length ? sc.api.replaySteps([hist.slice(), []]) : null).then(() => { if (cur && cur.api.tapOnly) cur.api.tapOnly(k => /^d\d+$/.test(k)); busy = false; paint(); }); };
      const undo = () => { if (busy) return; hist.pop(); rebuild(); };
      const resetAll = () => { if (busy) return; hist.length = 0; rebuild(); };
      const ready = () => { if (gone || !alive) return; gone = true; busy = true; pgFit = false;
        vmP = vmScene(live, vf); vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain', 'vm-pg', 'vm-pg-cut'); if (sxRoot) sxRoot.classList.remove('sx-pg'); if (alive) { draw(0); show(0); } }); };
      /* Admin, 26 Nov: three parts. 1 what the play shows (the idea, from the item), 2 what to do (the model's own gesture, from the kit),
         3 the controls; and it says plainly that this is play, to stay in until the child feels sure. */
            const pane = $('div', { class: 'sx-pane active sx-try sx-pg-pane' },
        $('div', { class: 'sx-pg-head' }, $('span', { class: 'sx-pg-tag' }, 'Playground'), $('span', { class: 'sx-pg-free' }, 'Before the steps, play and find out how it works. Nothing here is marked.')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What you will see'), txt('div', String(P.learn), 'sx-title sx-try-goal')),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-pg-k' }, 'What to do'), $('div', { class: 'sx-pg-do' }, String(P.do)), sheetRow),
        $('div', { class: 'sx-pg-part' }, $('div', { class: 'sx-try-row' }, undoB, resetB, ...(readyB ? [readyB] : [])),
          $('div', { class: 'sx-try-note' }, 'Try lots of cuts. Feel sure? Go on to the steps.')));
      paintSheets(); mount(); sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready, 'Now solve it step by step \u2192'); else hooks.next(ready, false); }
    }
    /* G4 Q111 (Issues #250, 26 Nov 2026: "'Fold in half', 'Open it' and 'Number the parts' don't play their animation on the paper"): an MO-09
       paper drawn with its folds already made (before 1 or more, folds 0: the opened paper as the question gives it) has no fold left to play,
       so a Try it that folds it played nothing. With no `start` of its own, its Try it opens on the paper one fold earlier, so the child's
       fold makes the fold the question tells; I'm ready opens step 1 on the question's own picture, as for any `start` (STEP.45). */
    function foldBack(T) { const v = (vf && vf.values) || {}, before = +v.before || 0;
      if (!vf || vf.model !== 'MO-09' || +v.folds > 0 || before < 1 || Array.isArray(v.sheets)) return null;
      const folds = [].concat(T.moves || []).some(m => [].concat(m.taps || []).flat().some(id => /^(fold|unfold)(:1)?$/.test(String(id))));
      return folds ? { before: before - 1, folds: 1, ...(v.named != null ? { named: Math.min(+v.named || 0, before - 1) } : {}) } : null; }
    function tryPanel(T) {
      const moves = [].concat(T.moves || []).slice(0, 4), hist = []; let busy = false, gone = false;
      const start = T.start && typeof T.start === 'object' ? T.start : foldBack(T);
      if (start) { const v = { ...(vf.values || {}), ...start }; Object.keys(v).forEach(k => { if (v[k] === null) delete v[k]; }); vmP = vmScene(live, { ...vf, values: v }); }
      else vmP.then(sc => sc && sc.api.reset());
      vmAt = null; toStepsPic();
      live.classList.add('vm-plain');   /* Admin, 26 Nov 2026: in Try it nothing says right or wrong (no cross, tick, verdict words, judged colour or spoken verdict); only the steps give feedback */
      const used = i => hist.filter(h => h.m === i).length;
      const left = i => { const m = moves[i]; return m.slide ? true : used(i) < [].concat(m.taps || []).length; };
      const open = i => [].concat(moves[i].after || []).every(a => used(+a) > 0);
      const btns = moves.map((m, i) => $('button', { class: 'sx-try-mv', type: 'button', onclick: () => tap(i) }, String(m.label || 'Try')));
      const undoB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => undo() }, 'Undo');
      const resetB = $('button', { class: 'sx-try-ctl', type: 'button', onclick: () => resetAll() }, 'Reset');
      const readyB = hooks ? null : $('button', { class: 'go sx-try-ready', type: 'button', onclick: () => ready() }, 'I\u2019m ready');
      const paint = () => { btns.forEach((b, i) => { const m = moves[i], sl = m.slide ? sliderNow() : null;
          b.disabled = busy || !open(i) || !left(i) || !!(sl && ((+m.slide > 0 && sl.k >= sl.max) || (+m.slide < 0 && sl.k <= sl.min))); });
        undoB.disabled = busy || !hist.length; resetB.disabled = busy || !hist.length; };
      const sliderNow = () => { const svg = live.querySelector('svg'), s = cur && cur.api.slider ? cur.api.slider() : null; if (!s) return null;
        const k = +((svg && svg.getAttribute('data-slide')) || s.start || s.min); return { s, k, min: s.min, max: s.max }; };
      let cur = null; vmP.then(sc => { cur = sc; if (sc && sc.api.tapOnly) sc.api.tapOnly(false); paint(); });
      const run = fn => { if (busy || gone) return; busy = true; paint(); Promise.resolve(vmP).then(sc => { cur = sc; return sc ? fn(sc) : null; }).catch(() => {}).then(() => { busy = false; paint(); }); };
      const tap = i => run(sc => { const m = moves[i];
        if (m.slide) { const sl = sliderNow(); if (!sl) return null; const k = sl.s.set(Math.max(sl.min, Math.min(sl.max, sl.k + (+m.slide > 0 ? 1 : -1)))); hist.push({ m: i, slide: k }); snd('tap'); return null; }
        const ids = [].concat([].concat(m.taps || [])[used(i)] || []); hist.push({ m: i, ids }); return sc.api.playIds(ids); });
      const rebuild = sc => { const lists = hist.filter(h => h.ids).map(h => h.ids), sl = [...hist].reverse().find(h => h.slide != null);
        return Promise.resolve(lists.length ? sc.api.replaySteps([...lists, []]) : sc.api.reset()).then(() => { if (sc.api.tapOnly) sc.api.tapOnly(false); const s = sc.api.slider && sc.api.slider(); if (s && sl) s.set(sl.slide); }); };
      const undo = () => run(sc => { hist.pop(); return rebuild(sc); });
      const resetAll = () => run(sc => { hist.length = 0; return rebuild(sc); });
      const ready = () => { if (gone || !alive) return; gone = true; busy = true;
        vmP = vmScene(live, vf);   /* always drawn afresh: a reset kept the tries' hidden records, and step 2's own try brought their crosses back (G4 Q28, 26 Nov) */
        vmAt = null; Promise.resolve(vmP).catch(() => {}).then(() => { live.classList.remove('vm-plain'); if (alive) { draw(0); show(0); } }); };
      const pane = $('div', { class: 'sx-pane active sx-try' }, $('div', { class: 'lab' }, 'Try it'), txt('div', String(T.goal), 'sx-title sx-try-goal'),
        $('div', { class: 'sx-try-moves', role: 'group', 'aria-label': 'Moves' }, ...btns),
        $('div', { class: 'sx-try-row' }, undoB, resetB, ...(readyB ? [readyB] : [])),
        $('div', { class: 'sx-try-note' }, 'Play with the picture as much as you like. Nothing here is marked. When you are ready, start the steps.'));
      sp.show(-1, pane); tex(pane); paint();
      if (hooks) { hooks.say(''); if (hooks.ready) hooks.ready(ready); else hooks.next(ready, false); }
    }
    /* RETIRING ends */
  }
  /* Form 1 · On your own: the question with its own input; its hint comes by itself with a first miss, never on asking */
  function ownForm(target, hooks) {
    live.classList.remove('vm-plain');   /* a Try it or a miss's plain picture never carries into another form */
    NUDGED = null;   /* a nudge from another form never closes this one */
    if (hooks && vf) { vmP.then(sc => sc && sc.api.reset()); vmAt = null; } else if (!(hooks && picOpts)) pic(it, 0, false);
    const box = $('div'); (target || right).append(box);
    if (!it.figure && !hooks && !ownBoard) { stage.remove(); hostEl.querySelector('.player').classList.add('solo'); }   /* a CC question's picture is its board, not it.figure: on a narrow screen (no panels, no hooks) it stays (B114/B272, 11 Dec; G4 Q17 had nothing to tap) */
    const ctx = { q: { q: it.stem, id: it.item_id }, addHits: h => { const svg = live.querySelector('svg'); svg.insertAdjacentHTML('beforeend', h); return svg; }, letters: lettersBeside() };
    const seq = ownSeq(it);
    if (hooks && hooks.parts && seq.length > 1 && !shadeOnly) return ownParts(box, seq, hooks, ctx);
    /* KIT.55: a question with one answer off the picture (its boxes, its picks) holds it in one card, as each part's row is */
    if (hooks && !shadeOnly && !((vf || it.figure || (CCQ && ownBoard)) && seq.every(x => x && ['tap_model', 'tap_picture', 'slide_model'].includes(x.type)))) box.classList.add('own-card');
    const step = j => { spot(spotOf(seq[j]));   /* KIT.26: each part on its figure, one after another (the phone plays parts in turn), and every figure again at the end */
      let answered = false;   /* once: the board says it has taken the answer, and again when its moves are played */
      const done = () => { if (answered) return; answered = true; if (j + 1 < seq.length) setTimeout(() => step(j + 1), 300); else { spot(null); box.append(txt('div', soLine(it), 'final')); if (hooks) hooks.ok(); } };
      const last = j + 1 >= seq.length;   /* the last part's way on never waits for the picture (B215, Hithesh 16 Nov: "without waiting for the explaining animation") */
      /* a tap on the question's own visual model (Cut it with scissors, 9 Nov: the child taps the cut on MO-05): the scene
         takes the taps, and once right the input's `plays` (the scissors cut, the fold) play before the answer is shown */
      let w; if (CCQ) w = ccIn(j, seq[j], { own: true, thenBoard: !last, ctx, ok: () => done(), took: last ? () => done() : null, bad: m => hooks && hooks.bad(m), clear: () => hooks && hooks.clear && hooks.clear(), note: m => hooks && hooks.note && hooks.note(m), info: m => hooks && (hooks.info || hooks.note) && (hooks.info || hooks.note)(m) }); else try { w = vf && ['tap_model', 'tap_picture', 'slide_model'].includes(seq[j]?.type) ? vmTapWidget(seq[j], vmP, sounded((got) => { const ids = ownPlays(seq[j].plays, got, vf); if (vmP && ids.length) { ids.forEach(vmNote); settled(vmP.then(sc => sc && sc.play(ids))).then(() => done()); } else done(); }, ownEnd(j)), sounded(m => hooks && hooks.bad(m), 'wrong')) : widget(uiOf(seq[j], it, true), sounded(() => { const ids = vf ? ownPlays(seq[j]?.plays, seq[j]?.accept, vf, takeTyped()) : []; if (vmP && ids.length) { ids.forEach(vmNote); settled(vmP.then(sc => sc && sc.play(ids))).then(() => done()); } else done(); }, ownEnd(j)), sounded(m => hooks && hooks.bad(m), 'wrong'), ctx); }   /* OWN.1 (M09 review, 24 Nov): a right answer typed or picked off the picture plays the input's `plays` too (the ribbon laid, the chart's pieces laid); before, only taps and the slider played them */ catch (e) { w = $('div', { class: 'fb bad' }, 'Could not play: ' + e.message); } if ((vf || CCQ) && hooks && hooks.rest && ['tap_model', 'tap_picture', 'slide_model'].includes(seq[j]?.type)) w.onEmpty = m => hooks.rest(m); if (!(vf && ['tap_model', 'tap_picture', 'slide_model'].includes(seq[j]?.type))) vmStill(vmP);   /* QUESTION.27: an answer given off the picture leaves the picture a still */
      /* each part's own instruction (its ask or label) is shown above its input; a follow-up without one says "Show why:" */
      const say = seq[j]?.ask || seq[j]?.label;
      if (say) box.append(txt('div', say, 'ask' + (j > 0 ? ' followup' : ''))); else if (j > 0) box.append($('div', { class: 'meta', style: 'margin-top:12px' }, 'Show why:'));
      /* the strip's resting line on the stage (KIT.53, QUESTION.27): this part's own words, so the child is told which shape and what to tap
         ("Rectangle A: tap the lines to cut along."; then "Now rectangle B: …"), not only the cue that every part shares */
      const cue0 = seq[j]?.cue || '', lc = t => t ? t[0].toLowerCase() + t.slice(1) : t;
      w.dataset.say = seq[j]?.ask || (seq[j]?.label && cue0 ? seq[j].label.replace(/\s*$/, ' ') + lc(cue0) : cue0 || ''); w.dataset.step = String(j);
      if (hooks && shadeOnly) { live.innerHTML = ''; live.append($('div', { class: 'shade-stage' }, w)); } else box.append(w); if (hooks) hooks.check(w); };
    step(0);
  }
  /* each part's words, as On your own shows them (DL-parts): a part's own words, with the walk-through's "Now …" dropped, since
     every part is on screen at once ("Now shade 1/8" → "Shade 1/8") */
  function partWords(seq) {
    /* a part's own letter, "(a) 4/8", is dropped from its words: its pill already says it (#310: the pill read "(a) ✓ (a) 4/8") */
    const own = x => String(x.ask || x.label || x.cue || '').replace(/^\s*\([a-j]\)\s*/i, '').replace(/^\s*now[,:]?\s+/i, '').replace(/\s*=\s*$/, '').trim();
    /* a part with no words of its own takes the question's own question for it: the stem's first "…?" no other part says
       (G4 Q22: "Is it divided into halves correctly?" for (a), while (b) has "How did you get the answer?") */
    /* … and failing a question, its instruction: "Put Farhan's moves in order." (Q318), "Fill in the two boxes." (Q321) */
    const plain = String(it.stem || '').replace(/<[^>]+>/g, ''), taken = new Set(seq.map(own).filter(Boolean));
    const asked = plain.match(/[^.?!]*\?/g) || [], told = (plain.match(/[^.?!]*\./g) || []).map(s => s.trim().replace(/^then[,:]?\s+/i, ''))
      .filter(s => /^(put|fill|tap|pick|choose|sort|write|order|colou?r|shade|draw|match|type|drag|join|mark|find|show|cut|fold|count|name|circle|tick)\b/i.test(s));
    const spare = [...asked, ...told].map(s => s.trim()).filter(s => s && !taken.has(s));
    return x => { const s = own(x) || spare.shift() || ''; return s ? s[0].toUpperCase() + s.slice(1) : s; };
  }
  /* DL-parts (Kishor, 12 Nov, his review R13 and R14; locked on the 16:9 frame by Hithesh, 13 Nov; design file DL-parts):
     a question whose On your own has two or more parts shows them all at once in the middle zone, (a), (b), (c), each with
     its own words and its input, instead of playing them one after another. Parts off the picture are answered in any order.
     The picture is one picture with one part in hand (QUESTION.27): a part answered on the picture waits for the picture part
     before it, shown at rest with "After (a)", and opens when that one is right (G4 Q490: the cut, then the shade). One
     Check in the row judges every open part; each part shows its verdict on its letter pill, and the strip says the first
     wrong part's reply, led by its letter. A part already right keeps its answer. Only in the guided flow (hooks.parts). */
  function ownParts(box, seq, hooks, ctx) {
    const chainOn = chainable(seq);   /* item.own_chain: the parts are one row, with no letters (chainParts) */
    const LET = j => chainOn ? '' : '(' + 'abcdefghij'[j] + ')';
    const isPic = x => (!!vf || (!!CCQ && ownBoard)) && ['tap_model', 'tap_picture', 'slide_model'].includes(x && x.type);
    const P = seq.map((inp, j) => ({ j, inp, pic: isPic(inp), state: 'open', w: null, px: null }));
    P.forEach((p, k) => { if (CCQ && ownBoard ? k > 0 : p.pic) { const prev = CCQ && ownBoard ? P[k - 1] : P.slice(0, k).reverse().find(q => q.pic); if (prev) { p.after = prev; p.state = 'wait'; } } });   /* CC: the board's steps go one after another, so every part waits for the one before it */
    const anyPic = P.some(p => p.pic);
    let batch = null, solvedAll = false;
    const list = $('div', { class: 'parts' }); box.append(list);
    const mark = (p, v) => { if (v) p.pill.dataset.v = v; else delete p.pill.dataset.v; p.row.dataset.state = p.state; };
    /* one verdict, one sound (B240): a part answered on the CC picture is sounded by the board as it judges the tap or the count */
    const boardSounds = p => !!(p && p.pic && CCQ && ownBoard);
    const done = p => { if (solvedAll || !P.every(q => q.state === 'done')) return; solvedAll = true; if (!boardSounds(p)) snd('solved'); hooks.ok(); };
    let handOn = () => {}, typedQ = Promise.resolve();
    const right = p => { if (p.state === 'done') return; p.state = 'done'; mark(p, 'ok');
      P.filter(q => q.after === p && q.state === 'wait').forEach(build); handOn();
      if (P.every(q => q.state === 'done')) return done(p);
      if (batch) batch.ok.push(p.j); else { if (!boardSounds(p)) snd('right-small'); hooks.note(LET(p.j) + ' ' + (p.said || 'Right.')); hooks.refresh(); } };
    const wrong = (p, m) => { mark(p, 'bad'); if (p.row && p.row.classList.contains('chain-part')) p.row.classList.add('chain-bad'); const msg = LET(p.j) + ' ' + String(m || '').replace(/^Not quite\.\s*/, '');
      if (batch) { batch.bad.push(msg); if (!boardSounds(p)) batch.loud = true; } else { if (!boardSounds(p)) snd('wrong'); hooks.bad(msg); } };
    function build(p) {
      p.state = 'open';
      const ok = got => {
        p.said = takeNudge(); if (p.pic && Array.isArray(got)) p.got = got.map(String); const fin = () => right(p);
        if (p.pic) { const ids = ownPlays(p.inp.plays, got, vf); if (vmP && ids.length) { ids.forEach(vmNote); settled(vmP.then(sc => sc && sc.play(ids))).then(fin); return; } }
        else if (vmP && [].concat(p.inp.plays || []).length) { const ids = [].concat(p.inp.plays); ids.forEach(vmNote); typedQ = typedQ.then(() => { partPic(p.inp); return vmP; }).then(sc => sc && sc.play(ids)).catch(() => {}); }   /* a part typed in boxes replays its own move once right, in order (OWN.1; M05 review, 24 Nov, Admin: when 16/48 is typed the picture still showed 2/6) */
        fin(); };
      const bad = m => { wrong(p, m); const aw = [].concat(p.inp.after_wrong || []); if (vmP && aw.length) { aw.forEach(vmNote); vmP.then(sc => sc && sc.play(aw)).catch(() => {}); } };   /* after_wrong (KIT.116): a wrong answer plays the move that shows why (Admin, 23 Nov: the same issues in On your own) */
      let w; DEFER_JUDGE = true;
      const fresh = p.pic && partFresh(p.inp, P);
      const told = m => { p.noted = LET(p.j) + ' ' + m; if (hooks.note) hooks.note(p.noted); };   /* "Right so far. Tap 1 more." (B177): a part's tap is answered as a step's is */
      const lastOne = () => P.every(q => q === p || q.state === 'done');   /* B215: the last part open never waits for the picture */
      try { w = CCQ ? ccIn(p.j, p.inp, { own: true, thenBoard: !lastOne(), part: true, ctx, ok: got => ok(got), took: () => { if (lastOne() && p.state === 'open') ok(); }, bad, note: told, info: m => (hooks.info || told)(LET(p.j) + ' ' + m), later: [].concat(...seq.slice(p.j + 1).map(x => (x && x.accept) || [])).map(String) }) : p.pic ? vmTapWidget(p.inp, vmP, ok, bad, 0, fresh ? null : tapsOf(P.filter(q => q.pic && q.state === 'done'))) : widget(uiOf(p.inp, it, true), ok, bad, ctx); }
      catch (e) { w = $('div', { class: 'fb bad' }, 'Could not play: ' + e.message); }
      finally { DEFER_JUDGE = false; }
      if (p.pic && hooks.note) w.onEmpty = m => (hooks.info || hooks.note)(LET(p.j) + ' ' + m);   /* neutral: never the green right strip (B168) */
      w.dataset.step = String(p.j); w.dataset.say = LET(p.j) + ' ' + (p.inp.cue || p.words || '');
      p.w = w; p.slot.replaceChildren(w); mark(p); p.px = hooks.proxy(w);
      if (p.pic) hooks.pic(w);
      hooks.check(w); hooks.refresh();
    }
    const words = partWords(seq);
    if (paintable(P)) return ownPaint(box, P, hooks, LET, words);
    P.forEach(p => {
      p.pill = $('span', { class: 'part-pill' }, LET(p.j));
      p.slot = $('div', { class: 'part-in' });
      p.row = $('div', { class: 'part' + (isPic(p.inp) ? ' on-pic' : ''), 'data-state': p.state },   /* on-pic: its answer is made on the picture; its row is words only, no arrow (KIT.55; Hithesh, 24 Nov) */
        $('div', { class: 'part-head' }, p.pill, tex($('span', { class: 'part-ask' }, p.words = words(p.inp)))), p.slot);
      if (!chainOn) list.append(p.row);
    });
    const CH = chainOn ? chainParts(list, P.map(p => ({ j: p.j, row: p.row })), { first: it.own_chain.first, ask: it.own_chain.ask }) : null;
    P.forEach(p => { if (p.state === 'wait') p.slot.append($('div', { class: 'part-wait' }, 'After ' + LET(p.after.j))); else build(p); });
    if (!anyPic) vmStill(vmP);   /* QUESTION.27: no part is answered on the picture, so it is a still */
    tex(list);
    /* KIT.55: one part open at a time; the strip's resting line says the open part, and a part on the picture takes the
       picture's Clear back when it is opened */
    /* C34 (Admin, 1 Dec 2026: one part at a time, KIT.55; G4 790.5 p94s1-1-f2-790): a part takes no answer until every part before it has been
       judged by a Check, right or wrong; its row stays shut until then, and opens after */
    const judgedTill = i => P.slice(0, i).every(q => q.state !== 'open' || q.judged);
    const T = CH ? null : foldParts(list, { canOpen: i => judgedTill(i), onTab: (i, user) => { const p = P[i]; if (!p) return; take(p); spot(spotOf(p.inp));   /* KIT.26 */
      if (user) { if (p.pic && p.w && p.state === 'open') hooks.pic(p.w); else if (hooks.rest) hooks.rest(LET(p.j) + ' ' + (p.words || '')); }
      hooks.refresh(); } });
    /* one keypad (open point #14, Hithesh 16 Nov): with two or more number parts, only the part in hand shows its pad, so
       3 or 4 pads never fill the column; a tap or a focus inside a part takes it in hand, and a part that comes right
       hands on to the next open part with a pad */
    const PAD = '.kpad, .at-fl-pad';   /* the player's number pad and the fraction boxes' pad */
    const padded = () => P.filter(p => p.state === 'open' && p.row.querySelector(PAD));
    const take = p => { P.forEach(q => q.row.classList.toggle('hand', q === p)); };
    handOn = () => { list.classList.toggle('one-pad', P.filter(p => p.row.querySelector(PAD)).length > 1);
      const cur = P.find(q => q.row.classList.contains('hand')); if (!cur || cur.state !== 'open') take(padded()[0] || null); };
    if (CH) handOn = () => CH.sync();   /* a chain's pad is the row's one pad, under or beside the row (chainParts) */
    /* an answer component may draw its pad a moment after it is mounted (the fraction boxes do): look again when it lands */
    if (window.MutationObserver) { let t = 0; new MutationObserver(() => { cancelAnimationFrame(t); t = requestAnimationFrame(handOn); }).observe(list, { childList: true, subtree: true }); }
    const pick = e => { const p = P.find(q => q.row === (e.target.closest && e.target.closest('.part'))); if (p && p.state === 'open') take(p); };
    list.addEventListener('pointerdown', pick, true); list.addEventListener('focusin', pick, true);
    handOn();
    /* the row's one Check: every open part with its own Check (or Try again) is pressed in turn; their misses are said once */
    if (T) spot(spotOf(P[T.cur].inp));   /* KIT.26: the open part's figure from the start */
    const open = () => P.filter(p => p.state === 'open' && p.px && (!T || p.j === T.cur));   /* KIT.55: Check judges the open part */
    hooks.parts({
      /* an answer component judges a tick after its Submit, so the results are gathered for a moment and then said once:
         one miss for the question (the first wrong part's reply), or the parts that came right */
      click: () => { if (batch) return;
        /* a part with nothing typed is not pressed. Only when every open part is empty does Check say so (S01 review, 24 Nov); a later part opens only once the earlier ones are judged (C34) */
        const ps = open(), typed = ps.filter(p => !(p.px.empty && p.px.empty())); if (ps.length && !typed.length) { ps[0].px.click(); return; }
        /* a part tapped on the picture has no button of its own: Check says what is still to do, never nothing (G4 Q864) */
        if (!ps.length) { const q = P.find(x => x.state === 'open' && (!T || x.j === T.cur)); if (q && hooks.note) { if (q.noted) hooks.note(q.noted); else (hooks.info || hooks.note)(LET(q.j) + ' ' + (q.inp.cue || 'Tap on the picture.')); } return; }
        batch = { bad: [], ok: [] }; typed.forEach(p => { p.judged = true; try { p.px.click(); } catch (e) { /* a part that cannot be pressed is left as it is */ } });
        setTimeout(() => { const b = batch; batch = null; if (T && T.sync) T.sync();   /* C34: a part judged lets the next one open */
          if (b.bad.length) {
            /* a wrong part unlocks at once for re-answering (open point #14, Hithesh 16 Nov): an answer component that locks
               on a miss (a pick, a sort, tiles) is reset now, so the child changes it and presses Check again; before, a
               typed part and a sort both wrong left the sort locked with no Try again. Its ✕ stays until it is checked again. */
            open().filter(p => p.pill.dataset.v === 'bad').forEach(p => { const hw = holdWrong(p); if (!(p.px.retry && p.px.retry())) return; try { if (!keptOpen(p)) p.px.click(); } catch (e) { /* left locked */ } hw(); });
            if (b.loud) snd('wrong'); hooks.bad(CH ? sayAll(b.bad.slice(0, 3)) : b.bad[0]); return; }   /* a chain has no letters: each fault is said (two at most), else the child cannot tell why a second fraction is red */   /* the miss sets the row itself (or moves on to Step by step) */
          if (solvedAll) return;   /* the question is right: its own buttons stay */
          if (b.ok.length) { if (!b.ok.every(j => boardSounds(P.find(q => q.j === j)))) snd('right-small'); hooks.note(b.ok.map(j => { const q = P.find(x => x.j === j); return LET(j) + ' ' + ((q && q.said) || 'Right.'); }).join(' ') + (CH ? ' Now fill the other boxes.' : '')); }
          hooks.refresh(); }, 150); },
      retry: () => false,   /* wrong parts are unlocked after each miss, so the row's button always checks */
      again: () => open().some(p => p.pill && p.pill.dataset.v === 'bad'),   /* G32 (p94, 790.4-S3): "Check again" only while the open part has missed; the next part, untouched, says Check */
    });
  }
  /* tap_model.paint, "Colour the parts (a) (b) (c)" (Kishor, 12 Nov, his review R13 on G4 Q456; locked on the 16:9 frame by
     Hithesh, 13 Nov; design file tap_model.paint): several shares of one whole already cut, coloured in any order and judged
     together. A question qualifies as it is written today, with no change to its data: two or more parts, each a count of
     pieces (`accept` a number) tapped on the same MO-10 picture, each playing `take:<group>` for a group of the figure (its
     hue). The child picks a part's chip, then taps pieces to colour them that part's colour (a piece tapped again, or taken
     by another part, changes hands); any pieces are right as long as each part has its count, so no part is ever stuck on
     fixed pieces (796.2 H3). One Check; each part's verdict on its pill, the first wrong part's reply in the strip. */
  function paintable(P) { return !CCQ && !!(window.VModels && VModels.paints && VModels.paints(vf, P)); }   /* `paint: false` on a part keeps its folding rows (DL-parts; Admin, 24 Nov, M08 garden) */
  function ownPaint(box, P, hooks, LET, words) {
    const HUE = { gold: 82, yellow: 82, pink: 350, teal: 190, grape: 316, purple: 316, azure: 245, blue: 245, green: 190, orange: 82, red: 350 };
    const groups = vf.values.groups, within = new Set([].concat(...P.map(p => p.inp.within || [])).map(String));
    const S = P.map((p, i) => { const g = groups.find(x => String(x.id) === String(p.inp.plays[0]).slice(5)) || {};
      return { ...p, i, hue: HUE[g.hue] != null ? HUE[g.hue] : [82, 350, 190, 316][i % 4], want: p.inp.accept, keys: new Set(), done: false }; });
    const owner = {}; let cur = null, solved = false;
    const total = within.size || null;
    const pathOf = k => live.querySelector(`path.vm-part[data-key="${k}"]`) || (LADDER ? live.querySelector(`[data-cc-part=cell][data-key="${k}"]`) || (/^\d+$/.test(String(k)) ? live.querySelector(`[data-cc-part=cell][data-i="${k}"]`) : null) : null);   /* a part Content Canvas draws (a garden's bed, a dhokla's share) is coloured too: before, only Books' own parts were found, so a tap counted and nothing showed (Admin, 3 Dec 2026, G4 Q97) */
    /* a coloured piece: its part's hue as a light fill (never right green or wrong red, KIT.40) and the part's letter on it, so
       colour is never the only cue */
    const draw = k => { const pa = pathOf(k); if (!pa) return; const s = owner[k] != null ? S[owner[k]] : null;
      pa.style.fill = s ? `oklch(80% .13 ${s.hue})` : ''; pa.parentNode.querySelector(`.paint-l[data-of="${k}"]`)?.remove();
      if (!s) return; try { const b = pa.getBBox(), t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('class', 'vm-t paint-l'); t.setAttribute('data-of', k); t.setAttribute('aria-hidden', 'true'); t.setAttribute('text-anchor', 'middle');
        t.setAttribute('x', b.x + b.width / 2); t.setAttribute('y', b.y + b.height / 2 + 7); t.textContent = 'abcdefghij'[s.i]; pa.parentNode.append(t); } catch (e) { /* a piece not laid out yet takes its colour only */ } };
    /* the question's own word for a piece (open point #14, Hithesh 16 Nov: never "pieces" where the question says parts,
       boxes, stripes or panels): the noun after "tap" in a part's own words ("tap its parts" → parts), else "pieces" */
    const noun = (() => { const m = S.map(s => /\btap\s+(?:his|her|its|their|the|a|an)?\s*([a-z]+?)s?\b[.!]?\s*$/i.exec(String(s.inp.ask || s.inp.cue || ''))).find(Boolean);
      return m ? m[1].toLowerCase() + 's' : 'pieces'; })();
    const count = s => { s.n.textContent = `${s.keys.size} of ${total || '?'} ${noun}`; };
    const gate = on => vmP && vmP.then(sc => { if (sc && sc.api.tapOnly) sc.api.tapOnly(on ? (k => within.has(String(k))) : false); });
    const choose = s => { if (s.done || solved) return; cur = s; S.forEach(x => { x.row.dataset.state = x.done ? 'done' : x === s ? 'open' : 'rest'; x.chip.setAttribute('aria-pressed', String(x === s)); }); gate(true);
      /* the share in the question's own words ("(a) Kabir, 3/8: tap his pieces."), never the count it asks for (#14) */
      hooks.rest(LET(s.i) + ' ' + (s.full || s.name) + (S.length > 1 ? ' Then pick the next one.' : '')); };
    const take = k => { if (!cur || solved) return; k = String(k); if (!within.has(k)) return;
      const was = owner[k]; if (was != null && S[was].done) return;   /* a part already right keeps its pieces */
      if (was === cur.i) { delete owner[k]; cur.keys.delete(k); } else { if (was != null) { S[was].keys.delete(k); S[was].pill.removeAttribute('data-v'); count(S[was]); } owner[k] = cur.i; cur.keys.add(k); }
      cur.pill.removeAttribute('data-v'); count(cur); draw(k); snd(owner[k] != null ? 'select' : 'deselect'); hooks.refresh(); };
    /* the picture's taps are the paint's: caught before the scene's own pick (which would mark them in the picked colour) */
    const grab = e => { const t = e.target.closest && e.target.closest('[data-key]'); if (!t || !live.contains(t)) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); take(t.getAttribute('data-key')); };
    live.addEventListener('click', grab, true); live.addEventListener('keydown', grab, true);
    /* leaving On your own (Step by step, See it done) hands the picture's taps back to the scene */
    const was = stop; stop = () => { live.removeEventListener('click', grab, true); live.removeEventListener('keydown', grab, true); was(); };
    const list = $('div', { class: 'parts paint' }); box.append(list);
    S.forEach(s => {
      s.full = words(s.inp); s.name = s.full.replace(/:\s*tap\b.*$/i, '').replace(/[.:]\s*$/, '');
      s.pill = $('span', { class: 'part-pill' }, LET(s.i)); s.n = $('span', { class: 'paint-n' });
      s.chip = $('button', { type: 'button', class: 'paint-chip', 'aria-pressed': 'false', onclick: () => choose(s) },
        s.pill, $('span', { class: 'paint-sw', style: `background:oklch(80% .13 ${s.hue})` }), $('span', { class: 'part-ask' }, s.name), s.n);
      s.row = $('div', { class: 'part', 'data-state': 'rest' }, s.chip); list.append(s.row); count(s);
    });
    tex(list); gate(false); choose(S[0]);   /* the first part is picked as the question opens, so a child's first tap on the picture colours it (Admin's M08 review, 23 Nov: tapping the strip did nothing until a part was picked) */
    hooks.corner(() => { if (!cur || cur.done) return; [...cur.keys].forEach(k => { delete owner[k]; draw(k); }); cur.keys.clear(); count(cur); hooks.refresh(); });
    hooks.parts({ retry: () => false, click: () => {
      if (solved) return; const bad = [], shake = [];
      /* one part at a time (Admin, 3 Dec 2026, G4 Q97: "I'm unable to understand how to actually progress"): Check judges the open
         part only; right, it is ticked and the next part opens with its own words; the question is right when the last part is */
      if (LADDER && cur && !cur.done && S.length > 1) { const s = cur, n = s.keys.size;
        if (n === s.want) { s.done = true; s.pill.dataset.v = 'ok'; s.row.dataset.state = 'done'; s.chip.disabled = true; const nx = S.find(x => !x.done);
          if (nx) { snd('right'); choose(nx); hooks.rest(LET(s.i) + ' is right. Now ' + LET(nx.i) + ' ' + (nx.full || nx.name)); return; }
          solved = true; cur = null; gate(false); snd('solved'); hooks.ok(); return; }
        s.pill.dataset.v = 'bad'; shake.push(...[...s.keys].map(pathOf).filter(Boolean));
        const say = (s.inp.slips || {})[String(n)] || (n === 0 ? `${s.name} has no pieces yet. ${s.inp.miss || ''}` : s.inp.miss || '');
        snd('wrong'); if (shake.length) wrongShake(shake); hooks.bad(LET(s.i) + ' ' + say.trim()); return; }
      S.forEach(s => { if (s.done) return; const n = s.keys.size;
        if (n === s.want) { s.done = true; s.pill.dataset.v = 'ok'; s.row.dataset.state = 'done'; s.chip.disabled = true; return; }
        s.pill.dataset.v = 'bad'; shake.push(...[...s.keys].map(pathOf).filter(Boolean));
        const say = (s.inp.slips || {})[String(n)] || (n === 0 ? `${s.name} has no pieces yet. ${s.inp.miss || ''}` : s.inp.miss || '');
        bad.push(LET(s.i) + ' ' + say.trim()); });
      if (bad.length) { snd('wrong'); if (shake.length) wrongShake(shake); hooks.bad(bad[0]); if (cur && cur.done) cur = null; return; }
      solved = true; cur = null; gate(false); snd('solved'); hooks.ok(); } });
  }
  /* the end of Step by step and See it done on the panels: the answer, the working that got there (each step's `work`, one
     line each), and the check note */
  function endPane(see) {
    /* the end, compact (12 Nov: the last frame ran past the panels): an answer of several parts that reads long on one line
       ("A: both middle lines, B: …, E: …") is set one part to a line, its "A:" in bold; a short one ("B, D") stays one line.
       The steps' workings sit in one box under one "Working" label, a line each, not a framed card each. Nothing is left out. */
    const parts = String(it.answer).split(/\s*\|\s*/).filter(Boolean), joined = parts.join(', '), e = $('div', { class: 'sx-pane sx-end' });
    if (see && OWN.length) e.append(ownSolved());   /* See it done ends on On your own's form, solved (16 Nov, G4 Q213) */
    if (parts.length > 1 && joined.length > 48 && !answerLine(it)) {
      const ul = $('ul', { class: 'final-parts' }, ...parts.map(t => { const m = t.match(/^([A-Za-z0-9]{1,3})\s*:\s*(.*)$/), li = $('li');
        if (m) li.append($('b', {}, m[1] + ':'), ' ' + m[2]); else li.append(t); return li; }));
      e.append($('div', { class: 'final final-many' }, $('span', { class: 'final-so' }, 'So:'), ul));
    } else e.append(txt('div', answerLine(it) || 'So: ' + joined, 'final'));
    const ln = learnedNote(it); if (ln) e.append(ln);
    const works = L.map(s => s.work).filter(Boolean); if (works.length) e.append($('div', { class: 'sx-worked' }, $('div', { class: 'sx-worked-h' }, 'Working'), ...works.map(t => txt('div', t, 'work'))));
    if (it.check) e.append(checkNote(it.check, see)); tex(e); return e; }
  /* where a See it done answer lands, for a helper the app animates to it (Hithesh, 11 Nov: Sparkle is the frontend team's;
     the player surfaces the values): the step, its answer, its box, and the box's place in design px on the canvas */
  function emitFill(k, box) { try { const r = box.getBoundingClientRect(), c = canvas.getBoundingClientRect(), sc = (c.width / canvas.offsetWidth) || 1;
    const d = { step: k, nav: navName(L[k]), value: box.dataset.value, el: box, rect: { x: (r.left - c.left) / sc, y: (r.top - c.top) / sc, w: r.width / sc, h: r.height / sc } };
    if (opts && opts.onFill) opts.onFill(d); hostEl.dispatchEvent(new CustomEvent('p2:fill', { detail: d, bubbles: true })); } catch (e) { /* a host without the event still plays */ } }
  let navCb = {};
  /* 24 Nov (Admin): no "See it done" button in On your own or Step by step, "the UI that we will have for the student in the
     frontend because they don't see three tabs"; See it done comes only when the tries run out (and Watch again on its cards).
     the guided flow (KIT.52–KIT.54): the forms change into one another in fixed zones. On your own: a miss says what was
     wrong and how many tries are left, with the hint; the escalate-th miss opens Step by step in place; the last miss opens
     See it done. Step by step's second button is See it done (named so since 16 Nov, Hithesh: it was Watch it solved). Each ends with Try it again while tries are left. */
  function guidedRun() {
    const player = hostEl.querySelector('.player'); player.classList.add('sx-host'); right.remove();
    const sp = StepPanels.mount(player, { ...panelsP, zones: true, frame: flowP.frame || 'card', mode: form,
      steps: [...navSteps(), ...(closeStep ? [closeItem()] : [])],   /* Step by step's closing step (16 Nov) */
      onLook: k => navCb.onLook && navCb.onLook(k), onBack: k => navCb.onBack && navCb.onBack(k), onSay: opts.onSay, decorate: tex });   /* the strip's maths set as everywhere else (#264, QUESTION.37) */
    /* a wide picture (KIT.52 v5, part 4; Design, 8 Dec 2026): a CC widget's board is 16:9 (Content Canvas's viewport, wx/cc-picture.js),
       so held to the layouts' 400 px column it was drawn about 366 × 206. A picture wider than 1.5 to 1 takes a column up to 600 design
       px, the step beside it keeping at least 320; one width in every form (the steps list's width counted in On your own too), so the
       picture never resizes when the form changes. Each board the panels play (On your own, its hint, Step by step) must be wide, as
       WXCCPic.aspect reads it (a figure that sets its own height, taller than that, is not); every other question keeps the layouts' column */
    const KF = window.__FRAME_LAYOUTS, BDS = CCQ && CCQ.built && CCQ.built.boards;
    const ccWide = !!BDS && typeof WXCCPic.aspect === 'function' && ['own', 'hint', 'steps'].every(f => !BDS[f] || WXCCPic.aspect(BDS[f]) > 1.5);
    /* a question whose Step by step offers four or more long options (one over 44 characters) gives the step beside the picture more of the width, taken from
       the steps list and the gaps, never from the picture, so its options neither run to three lines nor scroll (review of 11 Dec 2026; G4 Q819, Q686) */
    const longOpts = L.some(s => ((s.input && s.input.options) || []).length > 3 && s.input.options.some(o => String(Array.isArray(o) ? o[0] : (o && o.text) || o).replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, '$1/$2').replace(/\$/g, '').length > 44));
    sp.visual.parentElement.classList.toggle('sx-longopts', longOpts);
    if (ccWide && KF && KF.columns) sp.visual.parentElement.style.setProperty('--sx-vispx', `min(600px, calc(100% - ${KF.columns.nav + 2 * KF.gap + 320}px))`);
    sp.visual.append(stage); closeNav = closeStep;
    gatePads(player);   /* DL.48: a pad shows only while its box is being typed in */
    const T = flowP.tries || 3, ESC = flowP.escalate || 2, next = opts.onNext ? () => opts.onNext() : null;
    const FS = opts.flowState || {};   /* the flow's state when it comes back from the cards (Try it again) */
    let wrong = FS.wrong || 0, stepsSeen = !!FS.stepsSeen, solved = !!FS.solved, chk = null;
    /* EXPERIMENT, the ladder (?flow=ladder; Admin, 1 Dec 2026): On your own; a first miss says the question's hint; a second opens the guided
       Step by step; two misses on its last step open See it done; after the last card, "Now you try": On your own once more, a plain right
       or wrong. The Playground is off the path: a small button on On your own opens it (opts.onPlay) */
    const LAD = !!flowP.ladder; let finalTry = !!FS.finalTry, ended = false;
    const hasSteps = !!(it.steps && it.steps.length);
    let restLine = null;   /* On your own's resting line on the picture: a new try after a miss shows it again (B154) */
    /* a wrong choice clears when tapped again (B151; Hithesh, 10 Dec 2026: "a wrong choice clears when tapped again"; KIT.64): an option that
       stands marked wrong (On your own's held wrong look, Step by step's tried option, crossed out and closed: STEP.24) takes the tap as a
       clear, not as an answer: its mark and its closing go, the last reply leaves the strip, and the child picks again. The tap is not passed
       on, so it never counts as another miss */
    const OPT_SEL = '.at-opt, .at-tile, button.opt', OPT_EVS = ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click'];
    let clearing = null;
    const wrongOpt = e => { const o = e.target && e.target.closest && e.target.closest(OPT_SEL); return o && player.contains(o) && (o.dataset.state === 'wrong' || o.dataset.tried != null || o.classList.contains('bad')) ? o : null; };
    const clearOpt = o => { try { if (o.ccOption && o.ccOption.setState) o.ccOption.setState('default'); else if (o.dataset.ccMark && window.ContentCanvas) ContentCanvas.unjudge(o); else if (o.dataset.state === 'wrong') o.dataset.state = 'default'; } catch (x) { /* no mark */ }
      o.classList.remove('bad'); delete o.dataset.tried; o.removeAttribute('aria-disabled'); o.removeAttribute('tabindex');
      if (o.closest('.sx-own')) { if (!solved && !ended) sp.say(restLine || '', 'rest'); } else sp.say(''); };
    const optTap = e => { if (e.type === 'pointerdown' || e.type === 'mousedown') { const o = wrongOpt(e); if (o && (e.button || 0) === 0) clearing = { o, at: Date.now() }; }
      if (!clearing) return; if (Date.now() - clearing.at > 1500) { clearing = null; return; }
      if (!clearing.o.contains(e.target)) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.type === 'click') { const o = clearing.o; clearing = null; clearOpt(o); } };
    OPT_EVS.forEach(k => player.addEventListener(k, optTap, true));
    /* a key (Enter, Space) on a wrong option clears it too */
    player.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; const o = wrongOpt(e); if (!o) return; e.preventDefault(); e.stopImmediatePropagation(); clearOpt(o); }, true);
    const left = () => Math.max(0, T - wrong);
    /* the input's own Check moves to the fixed row: a player widget's Check button, or an answer component's Submit (and,
       after a miss, its Try again, which clears the answer for the next try). An input judged on the tap has none. */
    const proxy = w => {
      const at = w.querySelector('.at');
      if (at) { const sub = at.querySelector('.at-act .at-btn:not(.retry):not(.next)'); if (!sub || sub.style.display === 'none') return null;
        if (!at.__reo) { at.__reo = 1; at.addEventListener('at-reopen', () => setTimeout(() => sp.setActions && relabel(), 0)); }   // a typed answer opened again by a tap: the button checks again
        const vis = () => [...at.querySelectorAll('.at-act .at-btn:not(.next)')].find(x => x.style.display !== 'none');
        /* a Check with nothing typed says what to type, and is not a try (S01 review, 24 Nov: silent on every number and fraction box, as taps were before M08) */
        const empty = () => { const ins = [...at.querySelectorAll('input')], bx = [...at.querySelectorAll('.at-fl-box')]; return (ins.length || bx.length) && ins.every(x => !x.value.trim()) && bx.every(x => !x.textContent.trim()); };
        const nothing = () => { const b = vis(); return !!(b && !b.classList.contains('retry') && empty()); };
        /* a fraction filled in part (one box of two, a zero bottom number): its line is said in the strip, where every reply sits, and only there
           (the boxes keep their instruction, spec.strip), and is not a try (#181) */
        const part = () => { const b = vis(); if (!b || b.classList.contains('retry')) return ''; const fl = at.querySelector('.at-fl');
          if (fl && typeof fl.__pending === 'function') { const p = fl.__pending(); return p && p.status !== 'empty' ? p.text : ''; }
          const n = at.querySelector('.at-fl-note'); return n ? n.textContent.trim() : ''; };
        return { empty: nothing, click: () => { const b = vis(); if (nothing()) { sp.say(EMPTY_KEYS, 'info'); return; }
          if (part()) { sp.say(part(), 'info'); return; }
          if (b && !b.classList.contains('retry') && b.disabled) { sp.say(unansweredLine(at), 'info'); return; }   /* its own Submit is off until something is picked or matched: Check says what to do (#193, #281) */
          if (b) b.click(); setTimeout(() => sp.setActions && relabel(), 0); }, retry: () => !!(vis() && vis().classList.contains('retry')) }; }
      const b = [...w.querySelectorAll('button.go')].filter(x => /^Check/.test(x.textContent.trim())).pop(); if (!b) return null;
      b.dataset.proxied = '1'; return { click: () => b.click(), retry: () => false }; };
    let relabel = () => {};
    const ownActs = () => { relabel = ownActs; if (solved || ended) return;   /* a late relabel (an input's own Submit, a tick after) never puts Check back over a solved question's buttons */
      sp.setActions([chk && { label: chk.retry() ? 'Try again' : (chk.again ? chk.again() : wrong && !finalTry) ? 'Check again' : 'Check', kind: 'primary', onClick: () => chk.click() }, !LAD && next && { label: 'Skip', kind: 'secondary', onClick: next }]); };   /* the ladder offers neither Skip nor the Playground on On your own: a miss leads to the hint, Step by step and See it done (Admin, 3 Dec 2026, G4 Q771) */
    const endActs = again => [!solved && left() > 0 ? { label: 'Try it again', kind: 'primary', onClick: () => to('own') } : next && { label: 'Next question', kind: 'primary', onClick: next }, again];
    /* a change of form starts the new one clean: the last form's timers stopped, its play bar gone, the question's words
       unlit, and the picture drawn afresh (a model replayed to its end would otherwise open the next form) */
    /* the change is StepPanels' morph (KIT.52): the picture glides from its old place into its new one while ghosts hold the
       new contents' places. keep: the strip keeps the line that says why the form changed ("Let’s go through it step by
       step") until the new form has something of its own to say. */
    /* the picture column closes beside picture options in On your own (16 Nov), and in any form with no picture at all (open
       point #19, Hithesh 16 Nov: G4 Q248, Q251, Q252, Q253, Q633 showed "The question has no picture." in an empty column);
       a shade strip with no picture of its own still takes the stage */
    /* on the ladder a closed column's picture is off the grid (practice-bank-player2.css, F1), so it has no place to glide from or to:
       the picture shows in its new place as the form opens (AI Agent, 9 Dec 2026, G4 Q153, Q1) */
    const hasPic = f => CCQ ? ccOwnPic(f) : !!vfFor(f) || !!(f === 'own' ? it.figure : (it.steps_figure || it.figure)) || (f === 'own' && shadeOnly);
    const noPic = f => sp.visual.parentElement.classList.toggle('sx-nopic', (f === 'own' && picOpts) || !hasPic(f));
    const drawn = svg => { try { const b = svg.getBBox(), m = svg.getScreenCTM(); if (!m || !(b.width > 0)) throw 0;
        return { left: m.a * b.x + m.e, top: m.d * b.y + m.f, width: m.a * b.width, height: m.d * b.height }; } catch (e) { return svg.getBoundingClientRect(); } };
    /* what glides is the whole stage (the figure and every layer over it: named lines, labels, so a layer that measures itself sees one
       scale), measured by the board's own model drawing: the first svg in its place was a cue's, a layer's or a line's own, and the star
       started 1.6 times too big, its lines left behind (B110, G4 Q17) */
    const figSvg = (el = live) => { const seen = [...el.querySelectorAll('svg.cc-figure')].filter(s => getComputedStyle(s).visibility !== 'hidden');
      return seen.find(s => s.closest('[data-instance="model"]')) || seen[0] || el.querySelector('svg'); };
    const glidePic = () => live.querySelector('.wxcc-stage') || live.querySelector('svg');
    const glideRect = el => { const s = /^svg$/i.test(el.tagName) ? el : figSvg(el); return s ? drawn(s) : el.getBoundingClientRect(); };
    /* See it done is drawn afresh as cards: the picture still glides from where it was into the card's own place (B110) */
    const glideToCard = r0 => window.ContentCanvas?.glideFrom?.(r0, () => { const el = hostEl.querySelector('.sc-pic .wxcc-stage'), s = el && figSvg(el);
      if (!s || !s.getBoundingClientRect().width || getComputedStyle(s).visibility === 'hidden') return null;
      for (let x = s; x && x !== hostEl; x = x.parentElement) if (getComputedStyle(x).opacity === '0') return null;   /* a new board is seen once its frame is ready */
      return { el, box: glideRect(el), unclip: [el.closest('.sc-pic')] }; });
    const toCards = () => { const was = glidePic(), r0 = was && was.isConnected && !matchMedia('(prefers-reduced-motion: reduce)').matches && was.getBoundingClientRect().width ? glideRect(was) : null;
      stop(); stop = () => {}; if (ccB) { ccB.destroy(); ccB = null; } if (ro) ro.disconnect(); removeEventListener('resize', fit); if (opts.onForm) opts.onForm('see');
      hostEl.__p2inner = mount(hostEl, it, 'see', { ...opts, flowState: { wrong, stepsSeen, solved, tries: T } }); if (r0) glideToCard(r0); };
    const to = (f, keep) => f === 'see' && it.see ? toCards() : sp.morph(() => { stop(); stop = () => {}; form = f; if (!keep) sp.say(''); sp.foot.replaceChildren(); sp.visual.querySelector('.sx-corner')?.remove(); sp.visual.querySelector('.sx-slide')?.remove();
      setStem(qEl, esc(String(it.stem || '')));
      vf = vfFor(f); ownPic = false; if (vf) { vmP = vmScene(live, vf); vmAt = null; } else { vmP = null; live.innerHTML = ''; } if (CCQ) ccTo(f);
      noPic(f); if (opts.onForm) opts.onForm(f); run[f](); }, { picture: () => LAD && sp.visual.parentElement.classList.contains('sx-nopic') ? null : glidePic(), rect: glideRect, settle: fitNow, ready: () => planAll().then(() => vmP) });
    const run = {
      own() {
        /* the stage (KIT.52): when every part is answered on the picture, the picture takes the middle; its cue becomes the
           strip's resting line and its Clear sits on the picture's corner */
        /* DL-parts: a question with two or more parts lists them all in the middle; it never takes the centred stage */
        const inParts = ownSeq(it).length > 1 && !shadeOnly;
        const onPic = !inParts && ((ownSeq(it).every(x => x && ['tap_model', 'tap_picture', 'slide_model'].includes(x.type)) && !!(vf || it.figure || (CCQ && ownBoard))) || shadeOnly);
        sp.stage(onPic); sp.setMode('own'); navCb = {}; chk = null; const t = $('div', { class: 'sx-pane sx-own' + (inParts ? ' sx-parts' : '') + (it.own_layout === 'fill' ? ' own-fill' : '') }); sp.own(t);   /* own_layout 'fill' (Admin, 23 Nov, M03 only): the options fill the kit's answer area (OYO.1), centred in it */
        /* a part answered on the picture: its cue is the strip's resting line, its Clear sits on the picture's corner (KIT.53) */
        const picHook = w => {
          const cue = w.querySelector('.tapcue'); if (cue) { cue.dataset.proxied = '1'; restLine = w.dataset.say || cue.textContent.replace(/^[^A-Za-z0-9]+/, ''); if (!wrong || +w.dataset.step > 0) sp.say(restLine, 'rest'); }
          const clr = [...w.querySelectorAll('button')].find(b => b.textContent.trim() === 'Clear');
          sp.visual.querySelector('.sx-corner')?.remove();
          /* the Slider (KIT.72, 17 Nov): on the stage the answer pane is hidden, so the slider goes under the picture, in its canvas (Hithesh: "I can't see it anywhere") */
          const sld = w.querySelector('.pl2-slide'); if (sld) { sp.visual.querySelector('.sx-slide')?.remove(); sld.classList.add('sx-slide'); sp.visual.append(sld); }
          if (clr) { clr.dataset.proxied = '1'; sp.visual.append($('button', { class: 'sx-corner', type: 'button', onclick: () => clr.click() }, 'Clear')); } };
        ownForm(t, { check: w => { if (inParts) return; chk = proxy(w); ownActs();
            if (!onPic) return; picHook(w); },
          parts: inParts && (c => { chk = c; ownActs(); }), proxy: w => { const b = proxy(w); if (b) [...w.querySelectorAll('button.go')].forEach(x => { x.dataset.proxied = '1'; }); return b; },
          pic: picHook, note: m => sp.say(m, 'ok'), info: m => sp.say(m, 'info'), refresh: () => { if (inParts && chk) ownActs(); },
          rest: m => { if (!wrong) sp.say(m, 'rest'); },
          /* a new try on the picture starts clean (B154, F19, 10 Dec 2026; G4 Q203): the last miss's reply leaves at the first tap of the next try */
          clear: () => { if (!wrong || solved || ended || !restLine) return; sp.say(restLine, 'rest'); },
          corner: fn => { sp.visual.querySelector('.sx-corner')?.remove(); sp.visual.append($('button', { class: 'sx-corner', type: 'button', onclick: fn }, 'Clear')); },
          bad: m => { wrong++; const why = String(m || '').replace(/^Not quite\.\s*/, '');
            if (LAD && finalTry) { ended = true; sp.say('Not quite.', 'bad', why || null); sp.setActions([next && { label: 'Next question', kind: 'primary', onClick: next }]); return; }
            if (LAD && wrong === 1) { sp.say('Not quite. Try again.', 'bad', hintLine(it, why)); ownActs(); return; }   /* the hint answers what the child wrote: the reply for that answer first, the general hint only when there is none (Admin, 3 Dec 2026, G4 Q65) */
            if (LAD && wrong >= ESC && hasSteps && !stepsSeen) { sp.say('Let’s do it together, step by step.', 'info'); sp.setActions([]); setTimeout(() => to('steps', true), 1400); return; }
            /* a Knowledge question has no Step by step (Writing a question): its second miss opens See it done */
            if (wrong >= T || (wrong >= ESC && !hasSteps)) { sp.say('Not quite. Here is how it is done.', 'bad'); sp.setActions([]); setTimeout(() => to('see', true), 1400); }
            else if (wrong >= ESC && !stepsSeen) { sp.say('Not quite. Let’s go through it step by step.', 'bad'); sp.setActions([]); setTimeout(() => to('steps', true), 1400); }
            /* the slip's own reply is the hint, on its own line marked 💡 (Hithesh, 26 Nov, #235; 11 Nov: "the hint is not called out as a hint") */
            else { sp.say(`Not quite · ${left()} ${left() === 1 ? 'try' : 'tries'} left`, 'bad', hintLine(it, why)); ownActs(); } },   /* #235 (Hithesh, 26 Nov, option 1): the reply is the hint, on its own line; with no reply the item's hint takes its place */
          ok: () => { solved = true; ownRight = true; sp.say(rightLine(it), 'ok');
            sp.setActions([next && { label: 'Next question', kind: 'primary', onClick: () => { KEPT = null; next(); } }]); } }); fitMid(t); },   /* no See it done button (Admin, 24 Nov): the student never sees the three forms as tabs */
      steps() { stepsSeen = true;
        /* the ladder (Admin, 3 Dec 2026, G4 Q11): after a first miss, Try again waits while the miss's move plays and the step opens again
           on its own picture, so the retry, and the right answer's move, start from the step's opening picture (no grouped pots left on
           Try again, no reset flicker on the right answer) */
        let lockP = null;
        const checkWith = b => { relabel = () => sp.setActions([b && { label: b.retry() ? 'Try again' : 'Check step', kind: 'primary', onClick: () => { if (lockP) return; if (LAD && b.retry()) sp.say('');   /* the ladder: Try again clears the last reply, so the red line is not left over the child's next answer (Admin, 3 Dec 2026, G4 Q11) */ b.click(); }, disabled: !!lockP }]); relabel(); };
        /* a step's miss reads as On your own's does (B179): "Not quite · Try again", a rule, the bulb and the reply */
        const missSay = (t, tone) => { const m = tone === 'bad' && String(t || '').match(/^(\([a-z]\)\s*)?(?:Not quite\.?\s*)?([\s\S]*)$/);
          if (m && m[2]) sp.say('Not quite. Try again.', 'bad', (m[1] || '') + m[2]); else sp.say(t, tone); };
        stepPanels(sp, { say: missSay,
          check: w => checkWith(proxy(w)), checkWith, proxy,
          busy: p => { if (!LAD || !p) return; lockP = p; relabel(); Promise.resolve(p).catch(() => {}).then(() => { if (lockP !== p) return; lockP = null; relabel(); }); },
          toSee: () => { sp.say('Not quite. Here is how it is done.', 'bad'); sp.setActions([]); setTimeout(() => to('see', true), 1400); },   /* the ladder: two misses on the last step */   /* the closing step's parts (16 Nov): one button for every open part */
          /* a step answered (right, or shown after two misses): the way on is there at once, never held back by the picture (16 Nov) */
          next: (go, last, moving) => { relabel = () => {};
            if (!LAD) { sp.setActions([{ label: last ? 'Finish' : 'Next step', kind: 'primary', onClick: go }]); return; }
            /* the ladder (Admin, 3 Dec 2026, G4 Q64): the way on waits for the step's moves, as See it done's › does, then glows; and whatever
               the steps found is said on the last step itself, so the steps end there: no Finish, no screen with the answer alone */
            const ends = () => { solved = true; const over = 'The question is over. Move on to the next question.';   /* said after the step's own words, which stay as they were said */
              if (sp.feedback && sp.feedback.textContent.trim()) sp.feedback.append(' ', $('span', { class: 'sx-over' }, over)); else sp.say(over, 'ok'); sp.setActions([next && { label: 'Next question', kind: 'primary', onClick: next }]); },
              ready = () => { if (last) return ends(); sp.setActions([{ label: 'Next step', kind: 'primary', onClick: go }]); const b = sp.actions.querySelector('.sx-act.pri'); if (b) b.setAttribute('data-state', 'attention'); };
            if (!moving) return ready();
            /* Next step works at once (B215, Hithesh 16 Nov: "without waiting for the explaining animation"); it glows once the moves rest */
            if (last) { const mine = sp.actions; sp.setActions([]); settled(moving).then(() => { if (sp.actions === mine) ready(); }); return; }
            sp.setActions([{ label: 'Next step', kind: 'primary', onClick: go }]); const nb = sp.actions.querySelector('.sx-act.pri');
            settled(moving).then(() => { if (nb && nb.isConnected) nb.setAttribute('data-state', 'attention'); }); },   /* at most the ladder's move cap (settled, 6 s): a step of many moves (G4 Q56 step 1: 18, cut, shade and name on six wholes, 25 s) never holds Next step longer; pressed while its moves still play, the picture rests at the step's end (vmSettle) */
          ready: (go, lab) => { relabel = () => {}; sp.setActions([{ label: lab || 'I\u2019m ready', kind: 'primary', onClick: go }]); },   /* the Playground names where the button goes (Admin, 26 Nov: "I'm ready is not indicative") */   /* Try it (STEP.45): the way into step 1, at any time */
          end: () => { if (LAD) { solved = true; sp.say('You worked it out, step by step.', 'ok'); sp.setActions([next && { label: 'Next question', kind: 'primary', onClick: next }]); return; }   /* EXPERIMENT, the ladder: the last step right ends it with success; See it done only after two misses on it */
            sp.say(!solved && left() > 0 ? 'You worked it out, step by step. Now try it on your own.' : 'You worked it out, step by step.', 'ok');
            sp.setActions(endActs()); } }); },
      see() { seeItDone(sp, { end: () => sp.say((answerLine(it) ? answerLine(it) + ' ' : '') + (!solved && left() > 0 ? 'That is how it is done. Now you try it.' : 'That is how it is done.'), 'ok'),
        endActions: () => LAD && !solved ? [{ label: 'Now you try', kind: 'primary', onClick: () => { finalTry = true; if (it.now_try) Object.assign(it, nowTry(it)); to('own'); } }] : endActs({ label: 'Watch again', kind: 'secondary', onClick: () => to('see') }) }); },
    };
    noPic(run[form] ? form : 'own'); run[form] ? run[form]() : run.own();
  }
  if (guided) guidedRun();
  else if (form === 'own') (flowP && flowP.ladder ? ladderOwn() : ownForm()); else if (form === 'steps') (panels ? stepPanels : opts.playFree ? playFree : stepByStep)(); else seeItDone();   /* See it done reads `panels` itself */
  hostEl.querySelectorAll('.qtext,.ask,.because,.work,.opt,.final').forEach(tex);
  const off = () => { if (ownRight && form === 'own') keepOwn(hostEl, KEY); const inner = hostEl.__p2inner; hostEl.__p2inner = null; if (inner && inner !== off) inner(); stop(); if (ccB) { try { ccB.destroy(); } catch (e) { /* gone */ } ccB = null; } if (ro) ro.disconnect(); removeEventListener('resize', fit); };
  return off;
}
/* The Play's first-time cue (Admin, 30 Nov 2026, G4 W522: the child is shown what to do with the design language's finger, not left to
   read it): the design system's own tap hint (ContentCanvas.tapHint, unchanged) on what to act on. A hint needs a target on a mounted
   board, and no Play is one, so a small board the size of the window, scaled as the design system scales its boards, holds a stand-in
   laid exactly over the target; the hand presses there. On a slider it presses the thumb and glides along the track, a drag. It plays
   once, when the Play opens, and goes at the child's first touch, key or scroll, or when the target leaves the page or moves.
   fingerCue(target, { slider, scope }) -> stop() */
function fingerCue(target, o = {}) {
  const CC = window.ContentCanvas; if (!target || !CC || typeof CC.tapHint !== 'function' || !target.isConnected) return () => {};
  const r = target.getBoundingClientRect(); if (!r.width || !r.height) return () => {};
  let at = [r.left + r.width / 2, r.top + r.height / 2], dx = 0;
  if (o.slider && target.type === 'range') { const mn = +target.min || 0, mx = +target.max || 100, f = mx > mn ? (+target.value - mn) / (mx - mn) : 0; at = [r.left + 12 + f * (r.width - 24), r.top + r.height / 2]; dx = (f < 0.6 ? 1 : -1) * Math.min(90, r.width * 0.3); }
  const k = (window.innerWidth || 924) / 924, board = document.createElement('div'), proxy = document.createElement('div');
  board.className = 'cc-board cc-theme pl2-cue-board'; board.dataset.context = 'practice'; board.setAttribute('aria-hidden', 'true');   /* a Play board: the hand at the practice --cc-hint-size (D2) */
  board.style.cssText = 'position:fixed;left:0;top:0;width:924px;height:' + ((window.innerHeight || 600) / k) + 'px;transform:scale(' + k + ');transform-origin:0 0;pointer-events:none;z-index:60;padding:0;background:transparent';
  proxy.style.cssText = 'position:absolute;left:' + ((at[0] - 1) / k) + 'px;top:' + ((at[1] - 1) / k) + 'px;width:' + (2 / k) + 'px;height:' + (2 / k) + 'px';
  board.append(proxy); document.body.append(board);
  let h = null; try { h = CC.tapHint(proxy); } catch (e) { board.remove(); return () => {}; }
  const hand = board.querySelector('.cc-hint'); let glide = null, watch = null, gone = false;
  if (hand && dx) { const x0 = parseFloat(hand.style.left) || 0, away = dx / k; let out = false; hand.style.transition = 'left 700ms ease-in-out'; glide = setInterval(() => { out = !out; hand.style.left = (x0 + (out ? away : 0)) + 'px'; }, 1600); }
  const scope = o.scope || document, evs = ['pointerdown', 'keydown', 'wheel', 'input'];
  const stop = () => { if (gone) return; gone = true; clearInterval(glide); clearInterval(watch); try { h && h.stop && h.stop(); } catch (e) {} board.remove(); evs.forEach(ev => scope.removeEventListener(ev, stop, true)); window.removeEventListener('scroll', stop); };
  evs.forEach(ev => scope.addEventListener(ev, stop, true)); window.addEventListener('scroll', stop);   /* the page scrolling (not a panel settling its own box) */
  watch = setInterval(() => { const q = target.isConnected && target.getBoundingClientRect(); if (!q || Math.abs(q.left - r.left) > 4 || Math.abs(q.top - r.top) > 4) stop(); }, 400);   /* the target gone, or moved (a resize, a panel refitting): the hand would point at nothing */
  return stop;
}
/* practiceBoards(built): a CC call's boards, each in the practice context (context:practice); the call itself is left as it is */
function practiceBoards(built) {
  if (!built || !built.boards) return built;
  const boards = {}; Object.keys(built.boards).forEach(k => { const b = built.boards[k]; boards[k] = b && typeof b === 'object' ? Object.assign({}, b, { context: 'context:practice' }) : b; });
  return Object.assign({}, built, { boards });
}
return { mount, glance, seeCheck, vmOptOf, fingerCue, notServed, closeGivesOwn };   /* fingerCue: the Play's first-time cue (wx/canvas.js uses it too); vmOptOf: a picture option's still, as the agents' renderer (qsandbox/form_gen/render.mjs) draws it */
})();
