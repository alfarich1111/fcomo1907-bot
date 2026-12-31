"""Build src/assets.json: fonts (base64), extruded-text glyphs, crests and player cut-outs.

Usage: python prepare_assets.py <node_modules folder>
"""
import base64, io, json, sys, urllib.request
from pathlib import Path
from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from PIL import Image

NM = Path(sys.argv[1]) / "@fontsource/sofia-sans-extra-condensed/files"
ROOT = Path(__file__).resolve().parent.parent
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


def load(sub, weight):
    """The font draws Bulgarian letter shapes by default; bake the Russian ones (locl RUS) into the cmap."""
    f = TTFont(NM / f"sofia-sans-extra-condensed-{sub}-{weight}-normal.woff2")
    if sub == "cyrillic":
        gsub, ru = f["GSUB"].table, {}
        for r in gsub.FeatureList.FeatureRecord:
            if r.FeatureTag == "locl":
                for i in r.Feature.LookupListIndex:
                    for st in gsub.LookupList.Lookup[i].SubTable:
                        ru.update(getattr(getattr(st, "ExtSubTable", st), "mapping", {}))
        for t in f["cmap"].tables:
            t.cmap = {k: ru.get(v, v) for k, v in t.cmap.items()}
    return f


def woff2(f):
    b = io.BytesIO(); f.flavor = "woff2"; f.save(b); return b.getvalue()


fonts = [load(s, 900) for s in ("latin", "cyrillic")]
chars = "0123456789/?,.-—:«» АБВГДЕЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯабвгдежзийклмнопрстуфхцчшщъыьэюя"
glyphs = {}
for ch in chars:
    f = next((f for f in fonts if ord(ch) in f.getBestCmap()), None)
    if not f:
        print("no glyph", repr(ch)); continue
    name, gs = f.getBestCmap()[ord(ch)], f.getGlyphSet()
    pen = P(gs); gs[name].draw(pen)
    glyphs[ch] = {"ha": gs[name].width, "o": " ".join(str(round(v)) if not isinstance(v, str) else v for v in pen.o)}
h = fonts[0]
face = {"glyphs": glyphs, "familyName": "Sofia Sans Extra Condensed", "ascender": h["hhea"].ascent, "descender": h["hhea"].descent,
        "underlinePosition": -100, "underlineThickness": 50, "resolution": h["head"].unitsPerEm,
        "boundingBox": {"xMin": 0, "yMin": -200, "xMax": 1000, "yMax": 1000}}


def crest(team):
    req = urllib.request.Request(f"https://a.espncdn.com/i/teamlogos/soccer/500/{team}.png", headers={"User-Agent": "Mozilla/5.0"})
    im = Image.open(io.BytesIO(urllib.request.urlopen(req, timeout=30).read())).convert("RGBA")
    im.thumbnail((320, 320))
    b = io.BytesIO(); im.save(b, "WEBP", quality=90)
    return "data:image/webp;base64," + b64(b.getvalue())


def card(name):
    im = Image.open(ROOT / f"assets/como/cards/{name}.webp").convert("RGBA")
    im.thumbnail((560, 800))
    b = io.BytesIO(); im.save(b, "WEBP", quality=88)
    return "data:image/webp;base64," + b64(b.getvalue())


teams = {t["team"]["displayName"]: t["team"]["id"] for t in json.load(urllib.request.urlopen(urllib.request.Request(
    "https://site.api.espn.com/apis/site/v2/sports/soccer/uefa.champions/teams?limit=80", headers={"User-Agent": "Mozilla/5.0"}), timeout=30))["sports"][0]["leagues"][0]["teams"]}
ids = {}
for key, name in {"como": "Como", "leipzig": "RB Leipzig", "feyenoord": "Feyenoord Rotterdam", "manutd": "Manchester United",
                  "lens": "Lens", "aek": "AEK Athens", "betis": "Real Betis"}.items():
    ids[key] = teams.get(name) or {"Como": "2572"}.get(name)
print(ids)
out = {"face": face,
       "fonts": [{"weight": w, "range": r, "src": b64(woff2(load(s, w)))}
                 for w in (600, 900) for s, r in (("latin", "U+0000-00FF,U+2010-2044,U+20AC"), ("cyrillic", "U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"))],
       "crests": {k: crest(v) for k, v in ids.items()},
       "cards": {k: card(k) for k in ("douvikas", "paz", "baturina", "da_cunha")}}
p = ROOT / "stadium3d/src/assets.json"
p.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("bytes", p.stat().st_size, "glyphs", len(glyphs))
