#!/usr/bin/env python3
"""Build Home (beta) from the main Home, in light and dark.

Home is drawn by app-cosmos.js. Both beta copies start from it (the main dark
Home, app-cosmos-dark.js, is an older design; darken.py turns the light script
dark and borrows the dark Home's own colours where it can). The beta copies are
made by applying a fixed list of edits to fresh copies, so the main Home is never touched and the beta can be rebuilt after the
main Home changes.

Run from the repo root:  python3 tools/beta-home/build.py

What the beta Home changes:
- every link stays inside the beta (Chapter Journey, Teaching Room, Guided
  Retry, Profile beta pages; beta-theme.js sends each to the right theme)
- the free-help counter is gone from the header; features that go live at
  launch (suggestions, Daily Quest, Goals, attach, mic, send) look disabled; every Ask Vyom suggestion
  carries a "Locked" tag
- goals, Ask Vyom chat, doubt / homework / practice-from-search chips,
  Daily Quest, free help, stars and orbs stay visible but open the
  "goes live at launch" sheet (beta-soon.js) instead of working
- the goal strip at the top becomes chapter progress, the same widget Chapter
  Journey (beta) shows beside its logo (4 of 15 chapters done)
- no goal is set: Home shows one Lesson card and one Practice card
- the daily popup on landing shows the Learn or the Practice card (a tweak),
  never the Daily Quest or a goal, and waits while the first-time tour runs;
  the Daily Quest tile stays as a launch feature, and the old goal-setup FTUE
  from the end of the first lesson is off (the beta tours replace it)
- a light/dark switch sits in the header, as on the other beta pages
"""
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from darken import darken

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

TR = 'Teaching Room - Beta.dc.html'
CJ = 'Chapter Journey - Beta.dc.html'
GR = 'Practice Room - Guided Retry Beta.dc.html'
PF = 'Profile - Beta.dc.html'

HELPERS = r"""
/* ---------- beta ---------- */
/* Features that go live at launch open beta-soon.js's sheet instead of working. */
function betaSoon(k){ try{ window.byjusSoon && window.byjusSoon(k); }catch(e){} }
/* How a feature that goes live at launch looks in the beta: greyed out, like a disabled control. */
const BETA_OFF='grayscale(1) opacity(.5)';
/* The daily popup waits on a first visit: the first-time tour of Home (beta-tour.js) runs instead. */
function betaLandingPopup(){ try{ return localStorage.getItem('betaFirst.home')==='0'; }catch(e){ return true; } }
const BETA_DARK = (()=>{ try{ return document.documentElement.getAttribute('data-theme')==='dark' || window.byjusTheme==='dark'; }catch(e){ return false; } })();
/* Same fifteen chapters, same numbers, as Chapter Journey (beta). */
const BETA_CHAPTERS=[
  ['Real Numbers',24,24],['Polynomials',18,18],['Pair of Linear Equations',56,31],['Quadratic Equations',40,0],
  ['Arithmetic Progressions',28,0],['Coordinate Geometry',34,10],['Triangles',52,52],['Circles',44,9],
  ['Constructions',16,0],['Introduction to Trigonometry',60,0],['Applications of Trigonometry',30,0],
  ['Areas Related to Circles',26,0],['Surface Areas & Volumes',48,0],['Statistics',36,36],['Probability',22,0],
].map(([t,n,d])=>({t,n,d,p:Math.round(d/n*100),st:d>=n?'done':(d>0?'now':'new')}));
"""

CHAPTER_PROGRESS = r"""
/* Chapter progress, in the slot the goal strip uses on the main Home. It is the same widget
   Chapter Journey (beta) carries beside its logo: same count, same 228px bar, same colours, and the same place on screen (100px from
   the left, 24px from the top). */
function ChapterProgress(){
  const D=BETA_DARK;
  const C=D?{ink:'#4da3f0',num:'#4da3f0',track:'rgba(163,133,250,.10)',fill:'#4da3f0'}
           :{ink:'#211a4a',num:'#364fc7',track:'rgba(33,26,74,.13)',fill:'#364fc7'};
  const done=BETA_CHAPTERS.filter(c=>c.st==='done').length, total=BETA_CHAPTERS.length;
  const pct=Math.round(done/total*100);
  return html`<${Box} data-tour="chapter-progress" sx=${{position:'relative',top:'-3px',ml:'16px',flex:'none',display:{xs:'none',md:'block'},minWidth:0}}>
    <div style=${{width:228,height:26,display:'flex',alignItems:'flex-end',justifyContent:'flex-start',gap:9}}>
      <div style=${{fontSize:14,fontWeight:700,color:C.ink,lineHeight:1.4,textAlign:'left',whiteSpace:'nowrap',fontFamily:SYS}}><span style=${{fontWeight:800,color:C.num,fontSize:18}}>${done}</span> of ${total} chapters done</div>
    </div>
    <div style=${{width:228,height:5,marginTop:7,borderRadius:999,background:C.track,overflow:'hidden'}}><div style=${{height:'100%',width:pct+'%',background:C.fill,borderRadius:999,transition:'width .7s cubic-bezier(.2,.8,.3,1)'}}/></div>
  <//>`;
}
/* The light/dark switch the other beta pages carry in their header. */
function BetaThemeSwitch(){
  const D=BETA_DARK;
  return html`<div data-tour="theme" role="switch" aria-checked=${D?'true':'false'} title=${D?'Switch to light':'Switch to dark'}
    onClick=${()=>{ try{ window.byjusToggleTheme && window.byjusToggleTheme(); }catch(e){} }}
    style=${{flex:'none',alignSelf:'center',position:'relative',width:50,height:28,borderRadius:999,cursor:'pointer',background:D?'#3d3459':'#e9e2fe',boxShadow:D?'inset 0 0 0 1px rgba(205,199,222,.14)':'inset 0 0 0 1px rgba(112,72,232,.18)',transition:'background .2s ease'}}>
    <span style=${{position:'absolute',top:3,left:D?25:3,width:22,height:22,borderRadius:'50%',display:'grid',placeItems:'center',background:D?'#1a1526':'#ffffff',color:D?'#ffd43b':'#f08c00',boxShadow:'0 2px 6px rgba(0,0,0,.18)',transition:'left .22s cubic-bezier(.2,.8,.3,1)'}}>
      <i class=${'ti ti-'+(D?'moon-stars':'sun')} style=${{fontSize:13}}></i></span>
  </div>`;
}
"""

def edits():
    E = [
        # helpers after the imports
        ("const html = htm.bind(R.createElement);\n", "const html = htm.bind(R.createElement);\n" + HELPERS, 1),
        # links stay inside the beta
        (re.compile(r"const TEACHING_ROOM_URL='[^']*';"), f"const TEACHING_ROOM_URL='{TR}';", 1),
        (re.compile(r"const CHAPTER_JOURNEY_URL='[^']*';"), f"const CHAPTER_JOURNEY_URL='{CJ}';", 1),
        (re.compile(r"const PRACTICE_URL='[^']*';"), f"const PRACTICE_URL='{GR}';", 1),
        (re.compile(r"function openGoals\(\)\{ try\{ window\.location\.href=encodeURI\([^)]*\); \}catch\(e\)\{\} \}"), "function openGoals(){ betaSoon('goals'); }", 1),
        ("'Practice Room.dc.html'", f"'{GR}'", None),
        ("'Profile.dc.html", f"'{PF}", None),
        # the daily popup on landing is the Learn or the Practice card, never the Daily Quest or a goal;
        # it waits while the first-time tour is still to run
        ("const [pop,setPop]=useState(true)", "const [pop,setPop]=useState(()=>!!src&&betaLandingPopup())", 1),
        ("const play=()=>{", "const play=()=>{ if(!src){ betaSoon('quest'); return; }", 1),
        (": {icon:src.icon,eyebrow:'Pick up where you left off',title:src.sub,long:src.from+'. '+(src.p||0)+'% done.',cta:'Continue',c:src.c,tc:src.tc,bg:src.bg,btn:src.c};",
         ": src.kind==='Practice' ? {icon:src.icon,eyebrow:\"Today's practice\",title:'Area of a trapezoid',long:'Five quick questions on what you learnt. Vyom helps if you get stuck.',cta:'Start practice',c:src.c,tc:src.tc,bg:src.bg,btn:src.c}\n"
         "    : {icon:src.icon,eyebrow:\"Today's lesson\",title:src.sub,long:'Vyom teaches it with you on the board, one step at a time.',cta:'Start lesson',c:src.c,tc:src.tc,bg:src.bg,btn:src.c};", 1),
        ('role="dialog" aria-label="Daily Quest"', 'role="dialog" aria-label=${P.eyebrow}', 1),
        # the Daily Quest tile itself stays, and is a launch feature
        ("const slot=html`<${HoverTile} domRef=${slotRef} onClick=${open} ", "const slot=html`<${HoverTile} domRef=${slotRef} onClick=${src?()=>betaSoon('quest'):open} ", 1),
        ("onClick=${(e)=>{ e.stopPropagation(); play(); }}", "onClick=${(e)=>{ e.stopPropagation(); betaSoon('quest'); }}", 1),
        ("src=${(()=>{ const p=tw.popup||'Daily Quest'; if(p==='Daily Quest') return null; if(p==='Learn'||p==='Practice'){ return homeTiles.find(t=>t.kind===p&&!t.wide)||homeTiles[0]; } return homeTiles[0]; })()}",
         "src=${(()=>{ const p=tw.popup==='Practice'?'Practice':'Learn'; return homeTiles.find(t=>t.kind===p)||homeTiles[0]; })()}", 1),
        # the goal-setup questionnaire from the end of the first lesson is off
        ("const on=localStorage.getItem('ftueStage')==='setup';", "const on=false;", 1),
        # Ask Vyom: sending and every suggestion chip are launch features
        ("const submit=()=>{ const t=text.trim(); if(!t) return; setText('');", "const submit=()=>{ const t=text.trim(); setText(''); betaSoon('ask'); return;", 1),
        ("chip(l,ic,l,()=>{ ", "chip(l,ic,l,()=>{ betaSoon(kind||'goals'); return; ", 1),
        # free help, stars and orbs
        # no free-help counter in the beta header, and no divider left behind it
        (re.compile(r'[ \t]*<div data-quota="1" title="Your free help"[^\n]*\n[ \t]*<span aria-hidden="true"[^\n]*\n([ \t]*<div data-wallet="1" title="Experience points")'), r'\1', 1),
        # features that go live at launch look disabled (greyed, no hover lift, a not-allowed cursor);
        # tapping one still explains it with the "goes live at launch" sheet
        ("cursor:'pointer',whiteSpace:'nowrap',transition:'background .15s ease',animation:sugOpen?",
         "cursor:'not-allowed',filter:BETA_OFF,whiteSpace:'nowrap',transition:'background .15s ease',animation:sugOpen?", 1),
        # More is locked too: it explains Ask Vyom instead of opening the rest of the list
        ("needMore?chip('more','dots','More',()=>setMoreSug(true),", "needMore?chip('more','dots','More',()=>betaSoon('ask'),", 1),
        ("onClick=${src?()=>betaSoon('quest'):open} sx=${{position:'relative',overflow:'hidden',minWidth:0,p:'20px 22px',cursor:'pointer',",
         "onClick=${src?()=>betaSoon('quest'):open} sx=${{position:'relative',overflow:'hidden',minWidth:0,p:'20px 22px',cursor:'not-allowed',filter:BETA_OFF,transform:'none',", 1),
        ("boxShadow:`0 8px 16px -8px ${BLUE}`}}>${Q.cta}<${Icon} n=\"player-play-filled\" size=${14}/><//>",
         "boxShadow:'none'}}><${Icon} n=\"lock\" size=${15}/>Locked<//>", 1),
        (re.compile(r"(\['target',openGoals,'Goals'\][^\n]*?)\}\}\}><\$\{Icon\} n=\$\{n\} size=\$\{24\}/>"),
         r"\1},...(t==='Goals'?{filter:BETA_OFF,cursor:'not-allowed','&:hover':{}}:{})}}><${Icon} n=${n} size=${24}/>", 1),
        ("        ${iconBtn('paperclip')}\n        <input value=${text}",
         "        <span title=\"Goes live at launch\" style=${{display:'inline-flex',filter:BETA_OFF,cursor:'not-allowed'}}>${iconBtn('paperclip')}</span>\n        <input value=${text}", 1),
        ("cursor:'pointer',color:DIM,transition:'.15s','&:hover':{background:G0,color:BLUE}}}><${Icon} n=\"microphone\" size=${19}/>",
         "cursor:'not-allowed',color:DIM,filter:BETA_OFF,transition:'.15s'}}><${Icon} n=\"microphone\" size=${19}/>", 1),
        ("<${RippleHover} onClick=${submit} radius=\"999px\" sx=${{width:{xs:44,md:40},height:{xs:44,md:40},borderRadius:isPhone()?'50%':'11px',placeItems:'center',cursor:'pointer',",
         "<${RippleHover} onClick=${submit} radius=\"999px\" sx=${{width:{xs:44,md:40},height:{xs:44,md:40},borderRadius:isPhone()?'50%':'11px',placeItems:'center',cursor:'not-allowed',filter:BETA_OFF,", None),
        # every Ask Vyom suggestion carries the same "Locked" tag, not how many are free
        ("const qBadge=(kind)=>{ if(!readTweaks().quota) return ''; const W=window.ByjusWallet, q=W&&W.status(kind); if(!q) return '';", "const qBadge=(kind)=>{ const q={tone:'locked'};", 1),
        ("q.tone==='locked'?'Learn '+q.mins+' min':'Recharge'", "q.tone==='locked'?'Locked':'Recharge'", 1),
        ("q.tone==='locked'?'Next one is free after '+q.mins+' more min of study'", "q.tone==='locked'?'Goes live at launch'", 1),
        ("data-buy=${(q.unlimited||q.tone==='ok')?undefined:kind}", "data-buy=${undefined}", 1),
        ("${label}${kind?qBadge(kind):''}<//>`;", "${label}${label!=='More'?qBadge(kind):''}<//>`;", 1),
        ('<div data-wallet="1" title="Experience points" style=${{', '<div data-beta-soon="rewards" title="Experience points" style=${{cursor:\'pointer\',', None),
        ('<div data-wallet="1" title="Energy orbs" style=${{', '<div data-beta-soon="rewards" title="Energy orbs" style=${{cursor:\'pointer\',', None),
        # a warmer landing line
        ("Hi Aarav! 👋", "Welcome back, Aarav! 👋", None),
        ("Pick up where you left off — or ask me anything below.", "Your next lesson and practice are ready. Pick up right where you left off.", None),
        # chapter progress instead of the goal strip; the theme switch in the header
        ("function RotatingGoals(){", CHAPTER_PROGRESS + "function RotatingGoals(){", 1),
        ("<${RotatingGoals}/>\n    <${Box} sx=${{flex:1}}/>\n", "<${ChapterProgress}/>\n    <${Box} sx=${{flex:1}}/>\n    <${BetaThemeSwitch}/>\n", 1),
        ("<${RotatingGoals}/>", "<${ChapterProgress}/>", 1),
        # the cards say what the beta's lesson and practice actually are
        ("t:'Learn · From your goal',sub:'Adding unlike denominators',p:55", "t:'Learn · Area of a trapezoid',sub:'Area of a trapezoid',p:40", 1),
        ("from:'From Integers chapter',fromIcon:'map-2',t:'Practice · From Integers chapter',sub:'Multiplication & division',p:30",
         "from:'From Area of a trapezoid',fromIcon:'map-2',t:'Practice · Area of a trapezoid',sub:'Trapezoids: 5 quick questions',p:0", 1),
    ]
    E += [
        # no goal is set in the beta: one Lesson card and one Practice card
        ("const list = tw.goal==='set' ? [next] : [goalT,{...L,from:'From Fractions chapter',fromIcon:'map-2'},P];",
         "const list = [{...L,from:'Next lesson',fromIcon:'player-play'},P];", 1),
        ("const startFlow=(kind,data,keep)=>{ clearT();", "const startFlow=(kind,data,keep)=>{ betaSoon(kind==='school'?'school':'goals'); return; clearT();", 1),
    ]
    return E

def apply(text, dst):
    s = text
    for old, new, want in edits():
        if isinstance(old, re.Pattern):
            n = len(old.findall(s)); s = old.sub(new, s)
        else:
            n = s.count(old); s = s.replace(old, new)
        label = old.pattern if isinstance(old, re.Pattern) else old
        if (want is not None and n != want) or n == 0:
            sys.exit(f'{dst}: expected {want or "1+"} of {label[:70]!r}, found {n}')
    open(os.path.join(ROOT, dst), 'w', encoding='utf-8').write(s)

# The dark shell is the light one with the dark canvas: the light Home's CSS variables and the
# few colours its stylesheet sets itself.
DARK_CSS = """<style>
  :root{--cv-top:#262038;--cv-mid:#1a1526;--cv-bot:#1a1526;--cv-base:#1a1526;--cv-dot:rgba(163,133,250,.10);--cv-dot-strong:rgba(163,133,250,.16);--cv-blob-v:rgba(163,133,250,.06);--cv-blob-w:rgba(232,165,63,.04);}
  #byjus-host{background-color:#1a1526 !important;}
  #byjus-host input::placeholder{color:#918aac !important;}
  .ringx-line{background:linear-gradient(135deg,#4da3f0 0%,#3d3459 52%,#a385fa 100%) !important;}
</style>
"""

def page(src, dst, script_src, script_dst, dark=False):
    s = open(os.path.join(ROOT, src), encoding='utf-8').read()
    s = s.replace('<script src="./support.js"></script>',
                  '<script src="./beta-theme.js"></script>\n<script src="./support.js"></script>', 1)
    s, n = re.subn(re.escape('./' + script_src) + r'\?v=\d+', './' + script_dst + '?v=1', s)
    assert n == 1, (dst, 'script tag')
    if dark:
        s = s.replace('</helmet>', DARK_CSS + '</helmet>', 1)
    s = s.replace('&quot;options&quot;:[&quot;Daily Quest&quot;,&quot;Goal card&quot;,&quot;Learn&quot;,&quot;Practice&quot;],&quot;default&quot;:&quot;Daily Quest&quot;,&quot;tsType&quot;:&quot;\'Daily Quest\'|\'Goal card\'|\'Learn\'|\'Practice\'&quot;',
                  '&quot;options&quot;:[&quot;Learn&quot;,&quot;Practice&quot;],&quot;default&quot;:&quot;Learn&quot;,&quot;tsType&quot;:&quot;\'Learn\'|\'Practice\'&quot;', 1)
    s = s.replace("popup:this.props.landingPopup??'Daily Quest'", "popup:this.props.landingPopup??'Learn'", 1)
    s = s.replace('</helmet>', '<script src="./beta-soon.js"></script>\n<script src="./beta-tour.js"></script>\n</helmet>', 1)
    open(os.path.join(ROOT, dst), 'w', encoding='utf-8').write(s)

def read(f): return open(os.path.join(ROOT, f), encoding='utf-8').read()

apply(read('app-cosmos.js'), 'app-cosmos-beta.js')
apply(darken(read('app-cosmos.js'), read('app-cosmos-dark.js')), 'app-cosmos-beta-dark.js')
page('Home Page.dc.html', 'Home - Beta.dc.html', 'app-cosmos.js', 'app-cosmos-beta.js')
page('Home Page.dc.html', 'Home - Beta Dark.dc.html', 'app-cosmos.js', 'app-cosmos-beta-dark.js', dark=True)
print('built Home - Beta.dc.html, Home - Beta Dark.dc.html')
