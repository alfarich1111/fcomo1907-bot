"""Build src/assets.json: fonts (base64), extruded-text glyphs, crests and player cut-outs.

Usage: python prepare_assets.py <node_modules folder> <folder with c_<player>.png and crest26.png from chelseafc.com>
"""
import base64, io, json, sys, urllib.request
from pathlib import Path
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from PIL import Image

NM, PIC = Path(sys.argv[1]) / "@fontsource/sofia-sans-extra-condensed/files", Path(sys.argv[2])
b64 = lambda b: base64.b64encode(b).decode()


class P(BasePen):
    """Glyph outline -> three.js typeface commands (o = 'm x y l x y q x y cx cy b ...')."""

    def __init__(self, gs):
        super().__init__(gs)
        self.o = []

    def _moveTo(self, p): self.o += ["m", *p]
    def _lineTo(self, p): self.o += ["l", *p]
    def _curveToOne(self, a, b, c): self.o += ["b", *c, *a, *b]
    def _qCurveToOne(self, a, b): self.o += ["q", *b, *a]
    def _closePath(self): self.o += ["z"]


load = lambda w: TTFont(NM / f"sofia-sans-extra-condensed-latin-{w}-normal.woff2")
f, glyphs = load(900), {}
for ch in "0123456789/?!,.-—:% ‘’ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz":
    name, gs = f.getBestCmap().get(ord(ch)), f.getGlyphSet()
    if not name:
        print("no glyph", repr(ch)); continue
    pen = P(gs); gs[name].draw(pen)
    glyphs[ch] = {"ha": gs[name].width, "o": " ".join(str(round(v)) if not isinstance(v, str) else v for v in pen.o)}
face = {"glyphs": glyphs, "familyName": "Sofia Sans Extra Condensed", "ascender": f["hhea"].ascent, "descender": f["hhea"].descent,
        "underlinePosition": -100, "underlineThickness": 50, "resolution": f["head"].unitsPerEm,
        "boundingBox": {"xMin": 0, "yMin": -200, "xMax": 1000, "yMax": 1000}}


def webp(im, box, q=88):
    im = im.convert("RGBA"); im = im.crop(im.getbbox()); im.thumbnail(box)
    b = io.BytesIO(); im.save(b, "WEBP", quality=q)
    return "data:image/webp;base64," + b64(b.getvalue())


def crest(team):
    req = urllib.request.Request(f"https://a.espncdn.com/i/teamlogos/soccer/500/{team}.png", headers={"User-Agent": "Mozilla/5.0"})
    return webp(Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())), (320, 320), 90)


crests = {"chelsea": webp(Image.open(PIC / "crest26.png"), (640, 640), 92)}
for k, i in {"napoli": 114, "villa": 362, "portvale": None, "leeds": 357, "manutd": 360, "liverpool": 364}.items():
    if i is None:                                                       # looked up by name in the FA Cup list
        d = json.load(urllib.request.urlopen(urllib.request.Request("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.fa/teams?limit=800", headers={"User-Agent": "Mozilla/5.0"}), timeout=30))
        i = next(t["team"]["id"] for t in d["sports"][0]["leagues"][0]["teams"] if t["team"]["displayName"] == "Port Vale")
    crests[k] = crest(i)
# half-length portraits: the pictures of the club end at the thighs, the columns carry them from the waist up
cards = {}
for k, n in {"pedro": "joao-pedro", "palmer": "cole-palmer", "rogers": "morgan-rogers", "neto": "pedro-neto"}.items():
    im = Image.open(PIC / f"c_{n}.png").convert("RGBA"); x0, y0, x1, y1 = im.getbbox()
    cards[k] = webp(im.crop((x0, y0, x1, min(y1, y0 + round((x1 - x0) * 1.42)))), (620, 880))
out = {"face": face, "fonts": [{"weight": w, "range": "U+0000-00FF,U+0131,U+2010-2044,U+20AC", "src": b64((NM / f"sofia-sans-extra-condensed-latin-{w}-normal.woff2").read_bytes())} for w in (600, 900)], "crests": crests, "cards": cards}
p = Path("src/assets.json")
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("bytes", p.stat().st_size, "glyphs", len(glyphs), {k: len(v) for k, v in {**crests, **cards}.items()})
