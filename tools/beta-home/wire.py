#!/usr/bin/env python3
"""Wire the beta pages into one journey around Home (beta).

Safe to run more than once: every edit checks whether it is already there.
Run from the repo root after build.py:  python3 tools/beta-home/wire.py

  Onboarding (beta)  ->  first lesson (Teaching Room beta)  ->  Home (beta)
  Home  ->  Chapter Journey, the Lesson card, the Practice card, Profile
  every beta logo goes Home; leaving a lesson or practice returns to Chapter Journey

- Onboarding (beta) is a copy of Onboarding whose last step opens the beta
  lesson and marks it as the student's first lesson.
- At the end of that first lesson, the old "Set up my goals / Not now" card
  becomes "Go to Home / See my chapters" (goals are not in the beta).
- Chapter Journey (beta)'s older first-time walkthrough is switched off; the
  beta tours (beta-tour.js) replace it on every beta page.
- Profile (beta)'s home link goes to Home (beta).
- Every beta page loads beta-soon.js and beta-tour.js.
"""
import os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def P(n): return os.path.join(ROOT, n)
def rd(n): return open(P(n), encoding='utf-8').read()
def wr(n, s): open(P(n), 'w', encoding='utf-8').write(s)

def sub1(s, old, new, name, done_marker=None):
    """Replace exactly one occurrence, unless the edit is already in."""
    if done_marker and done_marker in s: return s
    n = len(old.findall(s)) if isinstance(old, re.Pattern) else s.count(old)
    if n != 1: sys.exit(f'{name}: expected 1 match of {getattr(old, "pattern", old)[:70]!r}, found {n}')
    return old.sub(new, s, count=1) if isinstance(old, re.Pattern) else s.replace(old, new, 1)

SCRIPTS = '<script src="./beta-soon.js"></script>\n<script src="./beta-tour.js"></script>\n</helmet>'
def scripts(s, name):
    return sub1(s, '</helmet>', SCRIPTS, name, done_marker='src="./beta-tour.js"')

# ---- Onboarding (beta) ----
s = rd('Onboarding.dc.html')
s = sub1(s, "localStorage.removeItem('ftueStage');", "localStorage.removeItem('ftueStage');\n      localStorage.setItem('betaFirstLesson', '1');", 'Onboarding - Beta')
s = sub1(s, "window.location.href = encodeURI('Teaching Room.dc.html');", "window.location.href = encodeURI('Teaching Room - Beta.dc.html');", 'Onboarding - Beta')
wr('Onboarding - Beta.dc.html', s)

# ---- Teaching Room (beta), light and dark: the first lesson ends on Home ----
for name in ['Teaching Room - Beta.dc.html', 'Teaching Room - Beta Dark.dc.html']:
    s = rd(name)
    s = sub1(s, "_ftueActive(){ try{ return localStorage.getItem('chapterJourneyFtueCompleted')!=='true'; }catch(e){ return false; } }",
             "_ftueActive(){ try{ return localStorage.getItem('betaFirstLesson')==='1'; }catch(e){ return false; } }", name,
             done_marker="getItem('betaFirstLesson')")
    s = sub1(s, re.compile(r"ftueGoals:\(\)=>\{.*?\},\n"),
             "ftueGoals:()=>{ this._post('byjus-room-complete'); try{ localStorage.removeItem('betaFirstLesson'); }catch(e){} try{ window.location.href=encodeURI('Home - Beta.dc.html'); }catch(e){} },\n", name,
             done_marker="encodeURI('Home - Beta.dc.html'); }catch(e){} },")
    s = sub1(s, re.compile(r"ftueSkip:\(\)=>\{.*?\},\n"),
             "ftueSkip:()=>{ this._post('byjus-room-complete'); try{ localStorage.removeItem('betaFirstLesson'); }catch(e){} try{ window.location.href=encodeURI('Chapter Journey - Beta.dc.html'); }catch(e){} },\n", name,
             done_marker="ftueSkip:()=>{ this._post('byjus-room-complete'); try{ localStorage.removeItem('betaFirstLesson')")
    s = sub1(s, 'I can make your next lessons easier to follow.', 'First lesson done. Your Home is ready.', name, done_marker='Your Home is ready.')
    s = sub1(s, '>Set up my goals</div', '>Go to Home</div', name, done_marker='>Go to Home</div')
    s = sub1(s, '>Not now</div', '>See my chapters</div', name, done_marker='>See my chapters</div')
    wr(name, scripts(s, name))

# ---- Chapter Journey (beta): the older first-time walkthrough is off ----
for name in ['Chapter Journey - Beta.dc.html', 'Chapter Journey - Beta Dark.dc.html']:
    s = rd(name)
    s = sub1(s, '_ftueBoot() {\n', '_ftueBoot() {\n    return; /* beta: the first-time tours in beta-tour.js replace this walkthrough */\n', name,
             done_marker='beta: the first-time tours in beta-tour.js')
    wr(name, scripts(s, name))

# ---- Guided Retry (beta) ----
for name in ['Practice Room - Guided Retry Beta.dc.html', 'Practice Room - Guided Retry Beta Dark.dc.html']:
    wr(name, scripts(rd(name), name))

# ---- Profile (beta): home is Home ----
for name in ['Profile - Beta.dc.html', 'Profile - Beta Dark.dc.html']:
    s = rd(name)
    s = sub1(s, re.compile(r"(goHome: \(\) => .*?)\('Chapter Journey - Beta(?: Dark)?\.dc\.html'\)"), r"\1('Home - Beta.dc.html')", name,
             done_marker="('Home - Beta.dc.html')")
    # the goal bar beside the logo becomes chapter progress, as on Chapter Journey (beta):
    # goals go live at launch, and every beta page shows the same widget in this spot
    dark = 'Dark' in name
    ink, num, track, fill = ('#4da3f0', '#4da3f0', 'rgba(163,133,250,.10)', '#4da3f0') if dark else ('#211a4a', '#364fc7', 'rgba(33,26,74,.13)', '#364fc7')
    cp = ('<div style="position:relative;top:0;margin-left:-8px;min-width:0;" data-tour="chapter-progress">\n'
          '      <div style="width:228px;height:26px;display:flex;align-items:flex-end;justify-content:flex-start;gap:9px;">\n'
          f'        <div style="font-size:14px;font-weight:700;color:{ink};line-height:1.4;text-align:left;white-space:nowrap;"><span style="font-weight:800;color:{num};font-size:18px;">{{{{ islandsDone }}}}</span> of {{{{ islandsTotal }}}} chapters done</div>\n'
          '      </div>\n'
          f'      <div style="width:228px;height:5px;margin-top:7px;border-radius:999px;background:{track};overflow:hidden;"><div style="height:100%;width:{{{{ islandsPct }}}}%;background:{fill};border-radius:999px;transition:width .7s cubic-bezier(.2,.8,.3,1);"></div></div>\n'
          '    </div>\n\n    <div style="flex:1;"></div>')
    s = sub1(s, re.compile(r'<div style="position:relative;top:-2px;min-width:0;">\s*<div class="pf-goalw .*?\n    <div style="flex:1;"></div>', re.S), lambda m: cp, name,
             done_marker='data-tour="chapter-progress"')
    s = sub1(s, 'islandsDone: CHAPTERS.filter(c => c[3] >= c[2]).length, islandsTotal: CHAPTERS.length,',
             'islandsDone: CHAPTERS.filter(c => c[3] >= c[2]).length, islandsTotal: CHAPTERS.length, islandsPct: Math.round(CHAPTERS.filter(c => c[3] >= c[2]).length / CHAPTERS.length * 100),', name,
             done_marker='islandsPct:')
    wr(name, scripts(s, name))

# ---- Lesson and practice: the logo goes Home; the close button still returns to Chapter Journey ----
for name in ['Teaching Room - Beta.dc.html', 'Teaching Room - Beta Dark.dc.html',
             'Practice Room - Guided Retry Beta.dc.html', 'Practice Room - Guided Retry Beta Dark.dc.html']:
    s = rd(name)
    s = sub1(s, 'onClick="{{ onClose }}" title="Home"', 'onClick="{{ goHomeBeta }}" title="Home"', name, done_marker='{{ goHomeBeta }}')
    s = sub1(s, "onClose:()=>{ this._post('byjus-room-exit');",
             "goHomeBeta:()=>{ this._post('byjus-room-exit'); try{ window.location.href=encodeURI('Home - Beta.dc.html'); }catch(e){} },\n      onClose:()=>{ this._post('byjus-room-exit');", name,
             done_marker='goHomeBeta:()=>')
    wr(name, s)

print('wired the beta journey')
