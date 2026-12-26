"""Lineup poster for @newcastleuzbekistan: black-and-white match photo, the XI on a pitch in its formation.

Usage: python newcastle_xi.py spec.json out.png        (needs `bash cloud_setup.sh --posters` for rembg)
spec = {"title": "Lineup", "sub": "taxminiy tarkib, 4-2-3-1", "when": "27-dekabr, 01:00", "home": 361, "away": 382 (ESPN ids),
        "rows": [[[20, "Fernandez-Pardo"]], [[11, "Barns"], ...], ..., [[21, "Gornichek"]]]}   attack first, left to right
Names are written the way the channel writes them. The photo is Newcastle's own (Barnes and Joelinton, Brentford 1-4, 19 Dec 2026).
"""
import html
import json
import subprocess
import sys
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

import poster

CACHE = Path(__file__).resolve().parent / "work" / "newcastle"
PHOTO = ("https://contentfulproxy.stadion.io/9ec6988xevcz/4PjaH5ytHk0G1CoVvC6geN/"
         "b3b17b1676e46fb28168c2f33e3be991/Brentford_Newcastle_.jpg")
FONTS = "https://raw.githubusercontent.com/google/fonts/main/ofl/{}/{}%5Bwdth,wght%5D.ttf"


def fetch(url, name):
    f = CACHE / name
    if not f.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        f.write_bytes(urllib.request.urlopen(req, timeout=60).read())
    return f


def photo():
    """The graded black-and-white photo and the players cut out of it (so the title can sit behind their heads)."""
    bw, cut = CACHE / "bw.jpg", CACHE / "cut.png"
    if bw.exists() and cut.exists():
        return bw, cut
    from rembg import new_session, remove

    im = Image.open(fetch(PHOTO, "photo.jpg")).convert("RGB").resize((3000, 2250), Image.LANCZOS)
    mask = remove(im, session=new_session("isnet-general-use"), only_mask=True).convert("L")
    g = np.clip((np.asarray(im) / 255 @ [.42, .40, .18] - .035) / .895, 0, 1) ** 1.08
    g = .45 * g + .55 * g * g * (3 - 2 * g)
    patch = Image.new("L", im.size, 0)          # tone down the bright sleeve sponsor
    ImageDraw.Draw(patch).polygon([(2006, 846), (2322, 772), (2374, 1034), (2030, 1086)], fill=255)
    g *= 1 - np.asarray(patch.filter(ImageFilter.GaussianBlur(7))) / 255 * .66
    g = np.clip(g + np.random.default_rng(1).normal(0, .022, g.shape) * (1 - abs(g - .5)), 0, 1)
    grey = Image.fromarray((g * 255).astype("uint8"))
    grey.convert("RGB").save(bw, quality=94)
    out = grey.convert("RGBA")
    out.putalpha(mask.filter(ImageFilter.GaussianBlur(.8)))
    out.save(cut)
    return bw, cut


TOP, BOT = 655, 1236                            # halfway line and goal line on the canvas


def at(u, v):
    """Pitch point (u: -1..1 across, v: 0 halfway .. 1 goal line) in perspective on the canvas."""
    return 540 + u * (440 + 215 * v), TOP + (BOT - TOP) * v


def line(*pts):
    return "M" + "L".join("%.1f %.1f" % at(u, v) for u, v in pts)


def arc(cv, ru, rv, a, b):
    t = np.linspace(np.radians(a), np.radians(b), 48)
    return line(*[(ru * np.cos(x), cv + rv * np.sin(x)) for x in t])


def pitch():
    n = 11                                       # eleven mown stripes
    bands = "".join(f'<path d="{line((-1 + 2 * i / n, 0), (-1 + 2 * (i + 1) / n, 0), (-1 + 2 * (i + 1) / n, 1), (-1 + 2 * i / n, 1))}Z" '
                    f'fill="#fff" fill-opacity="{.085 if i % 2 == 0 else 0}"/>' for i in range(n))
    lines = [line((-1, 0), (-1, 1), (1, 1), (1, 0), (-1, 0)), arc(0, .31, .21, 0, 180),
             line((-.59, 1), (-.59, .60), (.59, .60), (.59, 1)), line((-.29, 1), (-.29, .80), (.29, .80), (.29, 1)),
             arc(.70, .27, .17, 216, 324)]
    return bands + f'<path d="{"".join(lines)}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="2.4"/>'


SPREAD = {1: [0], 2: [-.36, .36], 3: [-.66, 0, .66], 4: [-.755, -.265, .265, .755], 5: [-.8, -.42, 0, .42, .8]}


def render(s, out):
    bw, cut = photo()
    any_, arc_ = fetch(FONTS.format("anybody", "Anybody"), "anybody.ttf"), fetch(FONTS.format("archivo", "Archivo"), "archivo.ttf")
    crest = lambda t: fetch(f"https://a.espncdn.com/i/teamlogos/soccer/500/{t}.png", f"{t}.png").as_uri()
    e, rows, men = html.escape, s["rows"], ""
    for i, row in enumerate(rows):
        v = .035 + i * (.80 / (len(rows) - 1))
        for u, (no, name) in zip(SPREAD[len(row)], row):
            x, y = at(u, v)
            men += f'<div class="p" style="left:{x:.0f}px;top:{y:.0f}px"><i>{no}</i><b>{e(name)}</b></div>'
    page = f"""<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Any;src:url({any_.as_uri()});font-weight:100 900;font-stretch:50% 150%}}
@font-face{{font-family:Arc;src:url({arc_.as_uri()});font-weight:100 900;font-stretch:62% 125%}}
*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:1080px;height:1350px;overflow:hidden;background:#000;color:#fff}}
.ph{{position:absolute;left:-54px;top:0;width:1350px}}
.fade{{position:absolute;inset:0;background:linear-gradient(180deg,transparent 0 35%,rgba(0,0,0,.5) 44%,rgba(0,0,0,.93) 51.5%,#000 56%),
  radial-gradient(ellipse 340px 270px at 0 700px,rgba(0,0,0,.85),transparent)}}
svg{{position:absolute;inset:0;-webkit-mask:linear-gradient(transparent 640px,#000 760px)}}
h1{{position:absolute;left:334px;top:22px;color:#000;font:900 158px/1 Any;font-variation-settings:'wdth' 92;letter-spacing:-3px}}
h2{{position:absolute;left:342px;top:181px;color:#000;font:700 33px/1 Arc;font-variation-settings:'wdth' 92}}
.p{{position:absolute;width:0;display:flex;flex-direction:column;align-items:center;white-space:nowrap}}
.p i{{font:900 58px/42px Any;font-variation-settings:'wdth' 100}}
.p b{{font:900 40px/30px Any;font-variation-settings:'wdth' 78;letter-spacing:.4px;margin-top:12px;text-transform:uppercase}}
.f{{position:absolute;left:44px;right:44px;bottom:34px;height:52px;display:flex;align-items:center;gap:12px;font:600 27px/1 Arc;
  font-variation-settings:'wdth' 88;white-space:nowrap}}
.f img{{height:52px}} .f span{{margin-left:8px}} .f u{{text-decoration:none;margin-left:auto}}
</style><img class="ph" src="{bw.as_uri()}"><h1>{e(s["title"])}</h1><h2>{e(s["sub"])}</h2><img class="ph" src="{cut.as_uri()}">
<div class="fade"></div><svg width="1080" height="1350">{pitch()}</svg>{men}
<div class="f"><img src="{crest(s["home"])}"><img src="{crest(s["away"])}"><span>{e(s["when"])}</span><u>@newcastleuzbekistan</u></div>"""
    f, out = CACHE / "xi.html", Path(out).resolve()
    f.write_text(page, encoding="utf-8")
    pw = Path("/opt/pw-browsers/chromium")
    subprocess.run([str(pw) if pw.is_file() else poster.browser(), "--headless=new", "--no-sandbox", "--disable-gpu",
                    "--hide-scrollbars", "--window-size=1080,1350", "--force-device-scale-factor=2",
                    "--virtual-time-budget=8000", f"--screenshot={out}", f.as_uri()], check=True, capture_output=True, timeout=120)
    return out


if __name__ == "__main__":
    print(render(json.loads(Path(sys.argv[1]).read_text(encoding="utf-8-sig")), sys.argv[2]))
