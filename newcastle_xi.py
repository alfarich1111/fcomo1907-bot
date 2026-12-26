"""Lineup poster for @newcastleuzbekistan: the XI as one group under the St James' Park floodlights, names in formation below.

Usage: python newcastle_xi.py spec.json out.png
spec = {"title": "Lineup", "sub": "Taxminiy tarkib", "formation": "4-2-3-1", "when": "27-dekabr, 01:00",
        "home": 361, "away": 382,                            ESPN team ids
        "rows":  [[20], [11, 7, 23], [41, 6], [3, 4, 12, 67], [21]],   shirt numbers, attack first, left to right
        "group": [[3, 4, 21, 12, 67], [11, 41, 6, 23], [7, 20]]}       who stands where in the picture, back to front
Portraits are the Premier League's official ones for this season, the stadium photo is the club's own.
"""
import html
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

import poster

CACHE = Path(__file__).resolve().parent / "work" / "newcastle"
# shirt number: (name as the channel writes it, Premier League photo code)
SQUAD = {21: ("Gornichek", 470551), 67: ("Mayli", 547719), 12: ("Tshau", 465642), 4: ("Botman", 220237), 33: ("Byorn", 78916),
         3: ("Holl", 487838), 37: ("Dedich", 463726), 5: ("Sher", 119471), 6: ("Gonsales", 465694), 41: ("Remzi", 232653),
         14: ("Steur", 636852), 28: ("Uillok", 200089), 23: ("Myorfi", 114243), 7: ("Joelinton", 180974), 11: ("Barns", 201666),
         19: ("Elanga", 449434), 20: ("Fernandez-Pardo", 613221), 9: ("Vissa", 216646), 10: ("Osula", 538207), 17: ("Ture", 611665),
         1: ("Poup", 98747), 8: ("Bamba", 632794)}
EXPOSURE = {20: .80}                             # portraits lit harder than the rest
FACE = "https://resources.premierleague.com/premierleague25/photos/players/500x500/{}.png"
STADIUM = "https://contentfulproxy.stadion.io/9ec6988xevcz/30N81wtPkzVgM9voVMSqtl/77faf810e43a495f7c840625506ecab4/GettyImages-2307877878-2.jpg"
FONTS = "https://raw.githubusercontent.com/google/fonts/main/ofl/{}/{}%5Bwdth,wght%5D.ttf"
S = 2                                            # output pixels per layout pixel
W, H = 1080 * S, 1350 * S
# back, middle, front row: portrait width, y of the top of the heads, spacing, brightness, where the row fades into the dark
TIERS = [(376, 296, 206, .84, 520, 655), (456, 456, 258, .92, 715, 880), (640, 612, 470, 1.0, 805, 962)]
DARK = np.array([.008, .022, .040])


def fetch(url, name):
    f = CACHE / name
    if not f.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        f.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    return f


def blur(a, r):
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(r))) / 255


def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fog(seed, cells):
    n = np.random.default_rng(seed)
    out = 0
    for k, w in ((cells, .55), (cells * 2, .3), (cells * 4, .15)):
        t = Image.fromarray((n.random((k * 5 // 4 + 1, k + 1)) * 255).astype("uint8")).resize((W, H), Image.BICUBIC)
        out = out + np.asarray(t) / 255 * w
    return out


def stadium():
    """St James' Park at night, slightly out of focus, cooled down, with its real floodlights blooming."""
    im = Image.open(fetch(STADIUM, "sjp.jpg")).convert("RGB")
    k = 1.84 * S
    im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
    x = int(432 * k)
    im = im.crop((x, 0, x + W, im.height)).filter(ImageFilter.GaussianBlur(2.2 * S))
    c = np.zeros((H, W, 3))
    a = np.asarray(im) / 255
    top = 60 * S
    n = min(H - top, a.shape[0])
    c[top:top + n] = a[:n]
    c[:top] = a[:1]
    lum = c @ [.3, .59, .11]
    c = lum[..., None] * [.62, .86, 1.12] * .75 + c * .25
    glow = np.stack([blur(np.clip((lum - .45) * 1.8, 0, 1), r * S) for r in (9, 34, 90)], 0)
    c = c * .95 + (glow[0] * .5 + glow[1] * .9 + glow[2] * 1.5)[..., None] * [.72, .9, 1.0]
    y, xx = np.mgrid[0:H, 0:W]
    haze = np.exp(-((xx / W - .5) ** 2 / .16 + (y / H - .30) ** 2 / .045))
    return np.clip(c + (haze * (.12 + .30 * fog(3, 4)))[..., None] * [.20, .42, .62], 0, 1)


def player(no, width, bright):
    """One graded portrait: cool shadows, top light, a cold rim from the floodlights behind."""
    im = Image.open(fetch(FACE.format(SQUAD[no][1]), f"{SQUAD[no][1]}.png")).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox() and (0, im.getchannel("A").getbbox()[1], 500, 500))
    w = width * S
    im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2 * S, 28, 2))
    a = np.asarray(im) / 255
    rgb, al = a[..., :3], a[..., 3]
    h = al.shape[0]
    lum = (rgb @ [.3, .59, .11])[..., None]
    rgb = lum + (rgb - lum) * .84
    rgb = np.clip(rgb, 0, 1) ** 1.42 * EXPOSURE.get(no, 1)
    rgb = rgb * (1 - (1 - lum) * [.20, .08, -.06])
    v = np.linspace(0, 1, h)[:, None, None]
    rgb = rgb * (1.10 - .62 * smooth(v, .38, 1.0)) * bright
    d = max(2, int(w * .011))
    up = al - np.roll(al, d, 0)
    side = np.clip(al - np.roll(al, d, 1), 0, 1) + np.clip(al - np.roll(al, -d, 1), 0, 1)
    rim = blur(np.clip(up, 0, 1) * .9 + side * .55, d * .55) * al * (1 - smooth(v[..., 0], .45, .85))
    rgb = np.clip(rgb + rim[..., None] * np.array([.70, .92, 1.08]) * .95, 0, 1)
    return rgb, al


def group(spec):
    """All eleven on a transparent layer, back row first; every man shades the ones behind him."""
    rgb, al = np.zeros((H, W, 3)), np.zeros((H, W))
    yy = np.arange(H)[:, None] / S
    for t, (row, (width, top, gap, bright, f0, f1)) in enumerate(zip(spec["group"], TIERS)):
        n = len(row)
        order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2))
        for i in order:
            p, a = player(row[i], width, bright)
            u = (i - (n - 1) / 2)
            cx, y0 = (540 + u * gap) * S, (top + abs(u) * (9 if t < 2 else 0)) * S
            x0, y0 = int(cx - p.shape[1] / 2), int(y0)
            xa, xb, yb = max(0, x0), min(W, x0 + p.shape[1]), min(H, y0 + p.shape[0])
            full = np.zeros((H, W))
            full[y0:yb, xa:xb] = a[:yb - y0, xa - x0:xb - x0]
            sh = blur(full, 17 * S) * .78
            rgb *= (1 - sh)[..., None]
            q = full[y0:yb, xa:xb, None]
            rgb[y0:yb, xa:xb] = p[:yb - y0, xa - x0:xb - x0] * q + rgb[y0:yb, xa:xb] * (1 - q)
            al = al + full * (1 - al)
        if t < 2:                                # mist between the rows
            band = smooth(yy, top + 110, top + 250) * (.06 + .24 * fog(11 + t, 5))
            rgb = rgb * (1 - band[..., None]) + (band * al)[..., None] * [.14, .28, .42]
        down = smooth(yy, f0, f1) * np.ones((1, W))   # the row sinks into the dark behind the next one
        rgb = rgb * (1 - down[..., None]) + down[..., None] * DARK
        al = al + down * (1 - al)
    out = np.dstack([np.clip(rgb / np.maximum(al, 1e-3)[..., None], 0, 1), al])   # colours were premultiplied
    return Image.fromarray((out * 255).astype("uint8"), "RGBA")


def render(s, out):
    CACHE.mkdir(parents=True, exist_ok=True)
    g = np.random.default_rng(5)
    bg = stadium()
    Image.fromarray((np.clip(bg, 0, 1) * 255).astype("uint8")).save(CACHE / "bg.jpg", quality=95)
    group(s).save(CACHE / "group.png", compress_level=1)
    Image.fromarray((np.clip(g.normal(.5, .16, (675, 540)), 0, 1) * 255).astype("uint8")).save(CACHE / "grain.png")
    any_, arc_ = fetch(FONTS.format("anybody", "Anybody"), "anybody.ttf"), fetch(FONTS.format("archivo", "Archivo"), "archivo.ttf")
    crest = lambda t: fetch(f"https://a.espncdn.com/i/teamlogos/soccer/500/{t}.png", f"{t}.png").as_uri()
    e, u = html.escape, lambda n: (CACHE / n).as_uri()
    rows = "".join('<div class="r">' + "".join(f"<span><i>{n}</i>{e(SQUAD[n][0])}</span>" for n in r) + "</div>" for r in s["rows"])
    page = f"""<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Any;src:url({any_.as_uri()});font-weight:100 900;font-stretch:50% 150%}}
@font-face{{font-family:Arc;src:url({arc_.as_uri()});font-weight:100 900;font-stretch:62% 125%}}
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:1080px;height:1350px;overflow:hidden;background:#02060a;color:#fff}}
.l{{position:absolute;left:0;top:0;width:1080px;height:1350px}}
h1{{position:absolute;left:0;right:0;top:92px;text-align:center;font:900 366px/.78 Any;font-variation-settings:'wdth' 66;letter-spacing:-4px;
  text-transform:uppercase;white-space:nowrap;color:#fff;text-shadow:0 0 60px rgba(120,205,245,.35)}}
.b{{position:absolute;left:0;right:0;top:962px;text-align:center}}
.r{{display:flex;justify-content:center;gap:34px;font:800 43px/56px Arc;font-variation-settings:'wdth' 78;text-transform:uppercase;white-space:nowrap}}
.r i{{font:600 25px/1 Arc;font-variation-settings:'wdth' 78;color:#7cc9ec;margin-right:9px;vertical-align:.32em}}
.t{{position:absolute;left:46px;right:46px;top:38px;display:flex;justify-content:space-between;font:600 28px/1 Arc;font-variation-settings:'wdth' 88}}
.f{{position:absolute;left:46px;right:46px;bottom:32px;height:50px;display:flex;align-items:center;gap:12px;font:600 27px/1 Arc;
  font-variation-settings:'wdth' 88;white-space:nowrap}}
.f img{{height:50px}} .f span{{margin-left:8px}} .f u{{text-decoration:none;margin-left:auto}}
.g{{background:url({u("grain.png")}) 0 0/540px 675px;mix-blend-mode:overlay;opacity:.20}}
</style><img class="l" src="{u("bg.jpg")}"><h1>{e(s["title"])}</h1><img class="l" src="{u("group.png")}">
<div class="l g"></div><div class="t"><span>{e(s["sub"])}</span><span>{e(s["formation"])}</span></div><div class="b">{rows}</div>
<div class="f"><img src="{crest(s["home"])}"><img src="{crest(s["away"])}"><span>{e(s["when"])}</span><u>@newcastleuzbekistan</u></div>"""
    f, out = CACHE / "xi.html", Path(out).resolve()
    f.write_text(page, encoding="utf-8")
    pw = Path("/opt/pw-browsers/chromium")
    subprocess.run([str(pw) if pw.is_file() else poster.browser(), "--headless=new", "--no-sandbox", "--disable-gpu",
                    "--hide-scrollbars", "--window-size=1080,1350", f"--force-device-scale-factor={S}",
                    "--virtual-time-budget=8000", f"--screenshot={out}", f.as_uri()], check=True, capture_output=True, timeout=120)
    return out


if __name__ == "__main__":
    print(render(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig")), sys.argv[2]))
