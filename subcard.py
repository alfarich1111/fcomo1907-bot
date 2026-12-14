"""Substitution card for @FComo1907 (the owner's ON / OFF design), posted as a picture during live commentary.

Usage: subcard.py "<player on>" "<player off>" <minute> <home ESPN id> <away ESPN id> out.png

Players are matched by surname to the club's official portraits, cut out once into assets/como/cards/<slug>.webp
(make_cards() builds them all from comofootball.com). Names on the card are the ESPN names in Latin letters.
"""
import html
import re
import subprocess
import sys
import tempfile
import unicodedata
from pathlib import Path
from string import Template

import poster

HERE = Path(__file__).resolve().parent
CARDS = HERE / "assets" / "como" / "cards"
TPL = HERE / "templates" / "sub_como.html"
PLAYERS_PAGE = "https://comofootball.com/en/players/"
LOGO = "https://a.espncdn.com/i/teamlogos/soccer/500/{}.png"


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
        if w.lower() in ("da", "de", "di", "van", "von", "del", "dos"):
            return " ".join(words[:i]), " ".join(words[i:])
    return " ".join(words[:-1]), words[-1]


def last_size(last):
    return f"{min(64, int(330 / (0.62 * max(len(last), 1))))}px"


def render(player_in, player_off, minute, home_id, away_id, out):
    cin, coff = card_for(player_in), card_for(player_off)
    if not cin or not coff:
        return None
    (f_in, l_in), (f_off, l_off) = split_name(player_in), split_name(player_off)
    s = {"in_photo": cin.resolve().as_uri(), "out_photo": coff.resolve().as_uri(),
         "in_first": html.escape(f_in), "in_last": html.escape(l_in), "in_fs": last_size(l_in),
         "out_first": html.escape(f_off), "out_last": html.escape(l_off), "out_fs": last_size(l_off),
         "minute": html.escape(minute.strip("'’ ").replace("'", "") + "’"), "last_fs": "80px",
         "home_logo": poster.uri(LOGO.format(home_id)), "away_logo": poster.uri(LOGO.format(away_id))}
    page = Template(TPL.read_text(encoding="utf-8")).safe_substitute(s)
    out = Path(out).resolve()
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "sub.html"
        f.write_text(page, encoding="utf-8")
        subprocess.run([poster.browser(), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1080,1350",
                        "--force-device-scale-factor=1", "--virtual-time-budget=8000", f"--screenshot={out}", f.as_uri()],
                       check=True, capture_output=True, timeout=120)
    return out


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    if sys.argv[1:2] == ["cards"]:
        make_cards()
    else:
        print(render(*sys.argv[1:7]))
