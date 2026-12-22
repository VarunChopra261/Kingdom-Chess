"""Draws the Kingdom Chess logo and everything made from it: python3 tools/make-logo.py
Writes assets/logo/*.svg, src/logo.svg, src/icon.svg, build/icon.png, the PNGs in assets/, and the Android icons and launch screen logo.
The horned knight is one character holding both new pieces: the Unicorn's horn and a mane shaped like the Dragon's wing.
Needs: pip install skia-pathops fonttools brotli pillow playwright, and Chromium for Playwright."""
import glob, io, os, pathops
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path
from fontTools.ttLib import TTFont
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
VIOLET, GOLD, CREAM, INK, AMBER, WHITE, BLACK = '#4B2FC4', '#FFC93C', '#FFF8E7', '#1D1747', '#E9A800', '#FFFFFF', '#000000'

# ---- shapes: outlines only, so the files need no fonts, strokes or masks ----
def path(d):
    p = pathops.Path(); parse_path(d, p.getPen(glyphSet=None)); return p
def union(*ps):
    b = pathops.OpBuilder(fix_winding=True, keep_starting_points=False)
    for p in ps: p = pathops.Path(p); p.convertConicsToQuads(); b.add(p, pathops.PathOp.UNION)
    return b.resolve()
def cut(a, *bs):
    for b in bs: a = pathops.op(a, b, pathops.PathOp.DIFFERENCE)
    return a
def grow(p, r):  # bigger by r, with rounded corners
    q = pathops.Path(p); q.stroke(2 * r, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4); return union(p, q)
def move(p, k=1, dx=0, dy=0):
    q = pathops.Path(); p.draw(TransformPen(q.getPen(glyphSet=None), (k, 0, 0, k, dx, dy))); return q
def rect(x, y, w, h, r): return grow(path(f'M{x+r} {y+r}H{x+w-r}V{y+h-r}H{x+r}Z'), r)
def disc(x, y, r): return path(f'M{x-r} {y}A{r} {r} 0 1 1 {x+r} {y}A{r} {r} 0 1 1 {x-r} {y}Z')
def data(p):
    p = pathops.Path(p); p.convertConicsToQuads(); pen = SVGPathPen(None, lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')); p.draw(pen); return pen.getCommands()

HEAD = path('M82 202C76 174 82 156 92 140C74 118 80 76 118 56L122 30L148 56C170 70 190 92 210 120C222 138 212 162 192 164C178 166 168 158 156 157C162 172 186 178 188 202Z')
HORN = path('M160 60L236 12L188 88Z')  # points along an exact 45 degree diagonal
def knight(small=False):
    """[(shape, role)]. small=True is a simpler drawing for 32 px and under: wider gaps, a bigger eye, no groove in the horn."""
    gap = 12 if small else 9
    mane = path('M120 46C98 44 74 38 48 20C54 56 44 80 16 102C44 112 56 146 44 190C64 180 78 182 92 186L110 140Z' if small else
                'M120 50C98 46 76 42 54 24C58 48 52 62 24 74C44 88 48 106 24 128C48 134 56 152 48 184C64 178 78 182 92 186L110 140Z')
    mane = cut(grow(mane, 4), grow(HEAD, 4 + gap), path('M0 206H256V256H0Z'), path('M108 16H140V60H108Z'))
    head = cut(grow(HEAD, 4), disc(150, 100, 14 if small else 9.5), grow(HORN, 3 + gap))
    horn = grow(HORN, 6 if small else 4)
    if not small: horn = cut(horn, path('M176.4 24L224 71.6L217.6 78L170 30.4Z'))
    return [(union(mane, rect(48, 214 if small else 216, 168, 34 if small else 30, 12)), 'mane'), (head, 'head'), (horn, 'mane')]

FONT = TTFont(ROOT + 'vendor/fonts/fredoka-latin-700-normal.woff2')
def word(text, x, y, size):
    """The name in Fredoka Bold, with a cut-gem dot on the i."""
    glyphs, cmap, s, out = FONT.getGlyphSet(), FONT.getBestCmap(), size / FONT['head'].unitsPerEm, []
    for ch in text:
        name = cmap[0x131 if ch == 'i' else ord(ch)]; p = pathops.Path(); rec = DecomposingRecordingPen(glyphs); glyphs[name].draw(rec)
        rec.replay(TransformPen(p.getPen(glyphSet=None), (s, 0, 0, -s, x, y))); out.append(p)
        if ch == 'i':
            cx, cy, k = (p.bounds[0] + p.bounds[2]) / 2, y - .665 * size, .1 * size
            out.append(grow(path(f'M{cx} {cy-k}L{cx+k} {cy}L{cx} {cy+k}L{cx-k} {cy}Z'), .012 * size))
        x += glyphs[name].width * s + (.035 * size if ch == 'K' else 0)
    return union(*out)

# ---- drawings ----
def svg(parts, w, h, under=''):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img"><title>Kingdom Chess</title>{under}'
            + ''.join(f'<path fill="{c}" fill-rule="evenodd" d="{data(p)}"/>' for p, c in parts) + '</svg>\n')
def paint(parts, head, mane): return [(p, head if role == 'head' else mane) for p, role in parts]
def fit(parts, size, box, small=False):  # the knight's bounds centred in a square
    b = union(*[p for p, _ in parts]).bounds; k = size * box / max(b[2] - b[0], b[3] - b[1])
    return [(move(p, k, size / 2 - k * (b[0] + b[2]) / 2, size / 2 - k * (b[1] + b[3]) / 2), c) for p, c in parts]
def horizontal(head, mane, name): return svg(paint(knight(), head, mane) + [(word('Kingdom', 286, 122, 128), name), (word('Chess', 286, 236, 128), name)], 796, 256)
def stacked(head, mane, name, bg=None):
    parts = [(move(p, 1.25, 150, 0), c) for p, c in paint(knight(), head, mane)]
    for t, y in (('Kingdom', 440), ('Chess', 562)):
        p = word(t, 0, y, 140); b = p.bounds; parts.append((move(p, 1, 310 - (b[0] + b[2]) / 2), name))
    return parts if bg is None else svg(parts, 620, 580)
def tile(radius, small=False, box=.7, size=256, margin=0):
    r = size - 2 * margin
    plate = f'<rect x="{margin}" y="{margin}" width="{r}" height="{r}" rx="{radius * r}" fill="{VIOLET}"/>'
    return svg(fit(paint(knight(small), CREAM, GOLD), size, box * r / size), size, size, plate)
def splash(w, h, bg):
    parts = stacked(CREAM, GOLD, CREAM); k = min(w, h) * .5 / 580
    return svg([(move(p, k, w / 2 - 310 * k, h / 2 - 290 * k), c) for p, c in parts], w, h, f'<rect width="{w}" height="{h}" fill="{bg}"/>')

def save(name, text):
    os.makedirs(os.path.dirname(ROOT + name), exist_ok=True); open(ROOT + name, 'w').write(text)

L = 'assets/logo/'
save(L + 'logo.svg', horizontal(VIOLET, AMBER, INK)); save(L + 'logo-on-dark.svg', horizontal(CREAM, GOLD, CREAM))
save(L + 'logo-stacked.svg', stacked(VIOLET, AMBER, INK, True)); save(L + 'logo-stacked-on-dark.svg', stacked(CREAM, GOLD, CREAM, True))
for n, c in (('black', BLACK), ('white', WHITE)): save(L + f'logo-{n}.svg', horizontal(c, c, c)); save(L + f'symbol-{n}.svg', svg(paint(knight(), c, c), 256, 256))
save(L + 'symbol.svg', svg(paint(knight(), VIOLET, AMBER), 256, 256)); save(L + 'symbol-on-dark.svg', svg(paint(knight(), CREAM, GOLD), 256, 256))
save(L + 'icon.svg', tile(.23)); save(L + 'icon-small.svg', tile(.2, True, .8))
save('src/icon.svg', tile(.2, True, .8)); save('src/logo.svg', horizontal(VIOLET, AMBER, INK)); save('src/logo-dark.svg', horizontal(CREAM, GOLD, CREAM))

# Android's adaptive icon, as vectors. The canvas is 108 units and launchers only promise to show the middle 66.
RES = 'android/app/src/main/res/'
def vector(head, mane):
    return ('<?xml version="1.0" encoding="utf-8"?>\n<!-- Made by tools/make-logo.py -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n'
            '    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n'
            + ''.join(f'    <path android:fillColor="{c}" android:fillType="evenOdd" android:pathData="{data2(p)}"/>\n' for p, c in fit(paint(knight(), head, mane), 108, .46)) + '</vector>\n')
def data2(p):
    p = pathops.Path(p); p.convertConicsToQuads(); pen = SVGPathPen(None, lambda v: f'{v:.2f}'.rstrip('0').rstrip('.')); p.draw(pen); return pen.getCommands()
save(RES + 'drawable-v26/ic_launcher_foreground.xml', vector(CREAM, GOLD)); save(RES + 'drawable-v26/ic_launcher_monochrome.xml', vector(WHITE, WHITE))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM')); page = browser.new_page()
    def png(name, text, w, h):
        page.set_viewport_size({'width': w, 'height': h}); page.set_content(f'<style>*{{margin:0}}svg{{display:block;width:{w}px;height:{h}px}}</style>' + text)
        shot = page.screenshot(omit_background=True); os.makedirs(os.path.dirname(ROOT + name), exist_ok=True); Image.open(io.BytesIO(shot)).save(ROOT + name, optimize=True)
    # desktop: a rounded tile with the clear margin that Mac and Windows icons have
    png('build/icon.png', tile(.225, size=1024, margin=60), 1024, 1024)
    png('assets/icon-only.png', tile(0, size=1024, box=.66), 1024, 1024)
    for n, w, h, s in (('logo', 1592, 512, 'logo.svg'), ('logo-on-dark', 1592, 512, 'logo-on-dark.svg'), ('icon', 1024, 1024, 'icon.svg')): png(L + n + '.png', open(ROOT + L + s).read(), w, h)
    png('assets/splash.png', splash(2732, 2732, VIOLET), 2732, 2732); png('assets/splash-dark.png', splash(2732, 2732, INK), 2732, 2732)
    for f in sorted(glob.glob(ROOT + RES + '*/*.png')):
        name = f[len(ROOT):]; w, h = Image.open(f).size
        if f.endswith('ic_launcher.png'): png(name, tile(.2, w <= 48, .76, margin=8), w, h)
        elif f.endswith('ic_launcher_round.png'): png(name, tile(.5, w <= 48, .62, margin=8), w, h)
    # the launch screen centres this logo on a plain colour (drawable/splash.xml), so tall phones can't stretch it
    for d, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)): png(RES + f'drawable-{d}/splash_logo.png', stacked(CREAM, GOLD, CREAM, True), int(248 * k), int(232 * k))
    browser.close()
print('Logo, icons and splash screens written.')
