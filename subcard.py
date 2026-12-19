"""Substitution sticker for @FComo1907 (the owner's ON / OFF design, in Russian), sent with no text during live commentary.

Usage: subcard.py "<player on>" "<player off>" out.webp ["<Russian name on>" "<Russian name off>"]

Players are matched by surname to the club's official portraits, cut out once into assets/como/cards/<slug>.webp
(`subcard.py cards` builds them all from comofootball.com).
"""
import html
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
from string import Template

from PIL import Image

import poster

HERE = Path(__file__).resolve().parent
CARDS = HERE / "assets" / "como" / "cards"
TPL = HERE / "templates" / "sub_como.html"
PLAYERS_PAGE = "https://comofootball.com/en/players/"


def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z]+", "_", s).strip("_")


def make_cards():
    """Download every first-team portrait from the club site and save a cut-out WebP per player."""
    import urllib.request
    from PIL import Image

    page = urllib.request.urlopen(urllib.request.Request(PLAYERS_PAGE, headers={"User-Agent": "Mozilla/5.0"}),
                                  timeout=120).read().decode("utf-8", "replace")
    urls = sorted(set(re.findall(r"https://[^\"']*player-cards-storage/players/[^\"']*?-([a-z_]+)\.jpg", page)))
    full = dict(re.findall(r"(https://[^\"']*player-cards-storage/players/[^\"']*?-([a-z_]+)\.jpg)", page))
    CARDS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for url, name in {u: n for u, n in full.items()}.items():
            out = CARDS / f"{name}.webp"
            if out.exists():
                continue
            png = Path(tmp) / f"{name}.png"
            poster.cutout(url, png)
            im = Image.open(png)
            im.thumbnail((800, 1100))
            im.save(out, "WEBP", quality=88)
            print("card", out.name, im.size, flush=True)
    return urls


def card_for(name):
    """The cut-out portrait whose file name matches the player's surname (e.g. "Lucas Da Cunha" -> da_cunha)."""
    s = slug(name)
    parts = s.split("_")
    for n in range(len(parts)):
        f = CARDS / f"{'_'.join(parts[n:])}.webp"
        if f.exists():
            return f
    for f in CARDS.glob("*.webp"):
        if f.stem in s:
            return f
    return None


def split_name(name):
    words = name.split()
    if len(words) == 1:
        return "", words[0]
    # Particles stay with the surname: "Da Cunha", "De Paoli".
    for i, w in enumerate(words[1:], 1):
        if w.lower() in ("da", "de", "di", "van", "von", "del", "dos", "да", "де", "ди", "ван", "фон", "дель", "дос"):
            return " ".join(words[:i]), " ".join(words[i:])
    return " ".join(words[:-1]), words[-1]


def last_size(last):
    return f"{min(72, int(430 / (0.68 * max(len(last), 1))))}px"


def shot(player_in, player_off, name_in, name_off, png):
    """Render the full 1080x1350 card to `png`; False if a portrait is missing."""
    cin, coff = card_for(player_in), card_for(player_off)
    if not cin or not coff:
        return False
    (f_in, l_in), (f_off, l_off) = split_name(name_in or player_in), split_name(name_off or player_off)
    s = {"in_photo": cin.resolve().as_uri(), "out_photo": coff.resolve().as_uri(),
         "in_first": html.escape(f_in), "in_last": html.escape(l_in), "in_fs": last_size(l_in),
         "out_first": html.escape(f_off), "out_last": html.escape(l_off), "out_fs": last_size(l_off),
         "last_fs": "72px"}
    page = Template(TPL.read_text(encoding="utf-8")).safe_substitute(s)
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "sub.html"
        f.write_text(page, encoding="utf-8")
        subprocess.run([poster.browser(), "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--window-size=1080,1350",
                        "--force-device-scale-factor=1", "--virtual-time-budget=8000", f"--screenshot={Path(png).resolve()}",
                        f.as_uri()], check=True, capture_output=True, timeout=120)
    return True


def to_sticker(img, out):
    img.convert("RGB").resize((410, 512), Image.LANCZOS).save(out, "WEBP", quality=92)
    return Path(out).resolve()


def render(player_in, player_off, out, name_in=None, name_off=None):
    """Render the card and save it as a Telegram sticker (WebP, 512 px high) at `out`.
    player_in/off are ESPN names (to find the portraits); name_in/off are the Russian names printed on it."""
    with tempfile.TemporaryDirectory() as tmp:
        png = Path(tmp) / "sub.png"
        if not shot(player_in, player_off, name_in, name_off, png):
            return None
        return to_sticker(Image.open(png), out)


def prepare(players, cache):
    """Before the match: render each squad player's two halves once (ВЫШЕЛ side and УШЁЛ side), so that during the
    match any substitution is just two halves pasted together (instant). players = [(ESPN name, Russian name)]."""
    cache = Path(cache)
    cache.mkdir(parents=True, exist_ok=True)
    done = 0
    for en, ru in players:
        s = slug(en)
        if (cache / f"in_{s}.png").exists() and (cache / f"out_{s}.png").exists():
            continue
        png = cache / f"full_{s}.png"
        if not shot(en, en, ru, ru, png):
            continue
        full = Image.open(png)
        full.crop((0, 0, 540, 1350)).save(cache / f"in_{s}.png")
        full.crop((540, 0, 1080, 1350)).save(cache / f"out_{s}.png")
        png.unlink()
        done += 1
    return done


def compose(player_in, player_off, out, cache):
    """The substitution sticker from the prepared halves; None if a half is missing."""
    a, b = Path(cache) / f"in_{slug(player_in)}.png", Path(cache) / f"out_{slug(player_off)}.png"
    if not a.exists() or not b.exists():
        return None
    card = Image.new("RGB", (1080, 1350))
    card.paste(Image.open(a), (0, 0))
    card.paste(Image.open(b), (540, 0))
    return to_sticker(card, out)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1:2] == ["cards"]:
        make_cards()
    else:
        print(render(*sys.argv[1:6]))
