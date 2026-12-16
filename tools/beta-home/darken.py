"""Turn the light Home script (app-cosmos.js) into a dark one.

The main dark Home (app-cosmos-dark.js) is a hand-made copy of an older light Home: it has a
streak and "Today's challenge" where the light Home now has stars, orbs and the Daily Quest.
So the beta's dark Home is made from the light script instead, in two passes:

1. Borrow. Every light line that also exists in app-cosmos-dark.js with only its colours
   changed takes the dark line as it is, so everything the dark Home already themed by hand
   keeps exactly those colours.
2. Map. Every colour left in a light-only line is turned dark by what it paints: a text
   colour gets lighter, a white or pale surface becomes the dark card colour (tinted with its
   hue), a pale border becomes the dark line colour, a shadow gets deeper. Buttons and other
   saturated fills keep their colour.

OVERRIDES then fixes the few spots where the rule reads the colour wrongly.
"""
import colorsys, difflib, re

COL = re.compile(r"#[0-9a-fA-F]{8}\b|#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)")
PROP = re.compile(r"([A-Za-z-]+)\s*[:=]\s*(?:['\"`]|[^,;{}]*?\?)?[^,;{}]*$")

SURF = (0x26, 0x20, 0x38)   # dark card
DEEP = (0x1a, 0x15, 0x26)   # dark canvas
LINE = '#3d3459'
INK, DIM = '#cdc7de', '#918aac'

FG = {'color', 'fill', 'stroke', 'stop-color', 'caretColor', 'tc', 'textColor'}
BG = {'background', 'backgroundColor', 'backgroundImage', 'bg', 'rootSx', 'roomBg'}
LN = {'border', 'borderColor', 'borderTop', 'borderBottom', 'borderLeft', 'borderRight', 'outline', 'borderTopColor'}
SH = {'boxShadow', 'textShadow', 'filter', 'shadow'}


def parse(c):
    c = c.strip()
    if c.startswith('#'):
        h = c[1:]
        if len(h) == 3: h = ''.join(x * 2 for x in h)
        a = int(h[6:8], 16) / 255 if len(h) == 8 else 1.0
        return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)), a
    n = [float(x) for x in re.findall(r"[\d.]+", c)]
    return (int(n[0]), int(n[1]), int(n[2])), (n[3] if len(n) > 3 else 1.0)


def hx(rgb):
    return '#%02x%02x%02x' % tuple(max(0, min(255, round(v))) for v in rgb)


def hls(rgb):
    return colorsys.rgb_to_hls(*(v / 255 for v in rgb))


def from_hls(h, l, s):
    return tuple(v * 255 for v in colorsys.hls_to_rgb(h, l, s))


def lum(rgb):
    f = lambda v: (v / 255) / 12.92 if v / 255 <= .03928 else ((v / 255 + .055) / 1.055) ** 2.4
    r, g, b = (f(v) for v in rgb)
    return .2126 * r + .7152 * g + .0722 * b


def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def dark_for(c, kind):
    rgb, a = parse(c)
    h, l, s = hls(rgb)
    if kind == 'fg':
        if l > .9: return c                               # white text sits on a coloured fill
        if s < .18: return INK if l < .3 else DIM         # grey text
        if lum(rgb) >= .25: return c                      # already bright enough on the dark card
        while lum(rgb) < .3 and l < .95:                  # coloured text: lift it, keeping its hue
            l += .02; rgb = from_hls(h, l, min(s, .85))
        return hx(rgb)
    if kind == 'bg':
        if a < 1 and rgb[0] > 240 and rgb[1] > 240 and rgb[2] > 240:
            return c if a < .5 else 'rgba(255,255,255,%s)' % round(a * .08, 3)   # white glaze
        if l > .82:                                       # pale surface: dark card, tinted with its hue
            tint = hx(mix(SURF, from_hls(h, .62, min(s, .8)), .13 if s > .15 else .05))
            return tint if a >= 1 else 'rgba(%d,%d,%d,%s)' % (*parse(tint)[0], a)
        return c                                          # buttons and other real fills
    if kind == 'line':
        if l > .78: return LINE if a >= 1 else 'rgba(205,199,222,%s)' % round(min(a, .3), 3)
        return c
    if kind == 'shadow':
        if l > .9 and a < 1: return 'rgba(255,255,255,%s)' % round(a * .06, 3)
        if l < .45 and s < .7: return 'rgba(0,0,0,%s)' % round(min(a * 1.7, .6), 3)
        return c
    if l > .9: return dark_for(c, 'bg')
    return c


NAME = re.compile(r"(?:^|[{,\s(])([A-Za-z-]+)\s*[:=](?!=)")


def kind_of(prefix):
    # the last property name in front of the colour; a ternary's branch (on?A:'#fff') is not one
    names = NAME.findall(prefix)
    p = names[-1] if names else ''
    if p in FG: return 'fg'
    if p in BG or p.startswith('background'): return 'bg'
    if p in LN or p.startswith('border'): return 'line'
    if p in SH: return 'shadow'
    if p in ('c', 'btn', 'GR'): return 'keep'
    return 'other'


def map_line(line):
    out, last = [], 0
    for m in COL.finditer(line):
        k = kind_of(line[max(0, m.start() - 160):m.start()])
        out.append(line[last:m.start()])
        out.append(m.group(0) if k == 'keep' else dark_for(m.group(0), k))
        last = m.end()
    out.append(line[last:])
    return ''.join(out)


def skeleton(s):
    return COL.sub('§', s)


def darken(light, dark):
    L, D = light.split('\n'), dark.split('\n')
    out = list(L)
    done = set()
    sm = difflib.SequenceMatcher(None, L, D, autojunk=False)
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == 'equal':
            done.update(range(i1, i2))
        elif tag == 'replace':
            pool = {}
            for j in range(j1, j2): pool.setdefault(skeleton(D[j]), []).append(D[j])
            for i in range(i1, i2):
                k = skeleton(L[i])
                if pool.get(k):
                    out[i] = pool[k].pop(0); done.add(i)
    for i, ln in enumerate(L):
        if i not in done and COL.search(ln) and not ln.lstrip().startswith(('/*', '*', '//')):
            out[i] = map_line(ln)
    s = '\n'.join(out)
    # the dark palette names two surfaces the light one does not
    if 'const DEEP=' not in s:
        s = s.replace("const BORDER=G3, CARD=", "const DEEP='#1a1526', SURF='#262038';\nconst BORDER=G3, CARD=", 1)
    for old, new in OVERRIDES:
        if old not in s: raise SystemExit('darken: override not found: %r' % old[:80])
        s = s.replace(old, new)
    return s


# Spots the rule reads wrongly, as (text after mapping, what it should be).
OVERRIDES = [
    # the avatar in the rail sits on the dark Chapter Journey's avatar fill, not the light lavender
    ("background:'#e9e2fe',cursor:'pointer',transition:'box-shadow .15s ease'", "background:'#261f37',cursor:'pointer',transition:'box-shadow .15s ease'"),
]
