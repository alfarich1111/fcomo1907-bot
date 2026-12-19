"""Match-day graphics for @FComo1907 in the owner's style (samples from 14 Dec 2026): starting XI, result, MVP, quote.

  comocards.py lineup spec.json out.png   {"players": [[espn name, russian name], ...], "time": "20:45",
                                           "where": "Сан-Сиро", "home": <ESPN id>, "away": <ESPN id>}
  comocards.py story spec.json out.png    {"players": [[1, "Жан Бютез"], ...], "subs": ["Вигорито", ...], "home": id,
                                           "away": id, "captain": "Лукас Да Кунья", "face": "Nico Paz" | "photo": url}
  comocards.py final spec.json out.png    {"score": "1:9", "home": id, "away": id, "league": "uefa.champions", "photo": url}
  comocards.py mvp spec.json out.png      {"player": espn name, "name": russian name, "home": id, "away": id}
  comocards.py quote spec.json out.png    {"quote": "...", "who": "Сеск Фабрегас", "photo": url, "photo_pos": "70% 20%"}

Player portraits are the club's official ones cut out in assets/como/cards (see subcard.py).
"""
import html
import json
import subprocess
import sys
import tempfile
import urllib.request
from pathlib import Path
from string import Template

import poster
from subcard import card_for, split_name

HERE = Path(__file__).resolve().parent
TPL = HERE / "templates"
LOGO = "https://a.espncdn.com/i/teamlogos/soccer/500/{}.png"
COMO_ID = "2572"


def shot(template, values, out, size="1080,1350"):
    page = Template((TPL / template).read_text(encoding="utf-8")).safe_substitute(values)
    out = Path(out).resolve()
    with tempfile.TemporaryDirectory() as tmp:
        f = Path(tmp) / "card.html"
        f.write_text(page, encoding="utf-8")
        subprocess.run([poster.browser(), "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", f"--window-size={size}",
                        "--force-device-scale-factor=1", "--virtual-time-budget=10000", f"--screenshot={out}", f.as_uri()],
                       check=True, capture_output=True, timeout=180)
    if not out.exists() or out.stat().st_size == 0:
        raise RuntimeError(f"the browser wrote no {out.name}")
    return out


def logo(team_id):
    return poster.uri(LOGO.format(team_id))


def comp_logo(league):
    """The competition's colour logo (for the white result panel)."""
    try:
        req = urllib.request.Request(f"https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/scoreboard",
                                     headers={"User-Agent": "Mozilla/5.0"})
        logos = json.loads(urllib.request.urlopen(req, timeout=30).read())["leagues"][0].get("logos", [])
    except Exception:
        return ""
    for rel in ("default", "dark"):
        for l in logos:
            if rel in l.get("rel", []):
                return l["href"]
    return ""


def lineup(players, time, where, home, away, out):
    cards = []
    for en, ru in players[:11]:
        f = card_for(en)
        img = f'<img src="{f.resolve().as_uri()}">' if f else f'<img class="none" src="{logo(COMO_ID)}">'
        label = html.escape(ru)
        cards.append(f'<div class="card"><div class="bg"></div><div class="ph">{img}</div><div class="pill">{label}</div></div>')
    cards.append(f'<div class="crests"><div class="in"><img src="{logo(home)}"><img src="{logo(away)}"></div></div>')
    tick = "M A T C H D A Y &nbsp;&nbsp;//&nbsp;&nbsp; " * 12
    return shot("xi_como.html", {"cards": "".join(cards), "time": html.escape(time), "where": html.escape(where),
                                 "ticker": tick}, out)


def lineup_story(players, subs, home, away, out, photo=None, photo_pos="30% 30%", script="Стартовый",
                 captain=None, face=None):
    """The club's "Starting XI" story look (owner's sample of 19 Dec 2026), 1080x1920.
    players: [[shirt number, Russian full name], ...] (11, sorted by number); subs: Russian surnames;
    captain: the name to mark (К); photo: a dark moody photo for the background, else `face` (an ESPN name)
    is drawn from the club portraits on the left."""
    rows = []
    for num, name in players[:11]:
        mark = " (К)" if captain and name == captain else ""
        rows.append(f'<div class="row"><div class="num">{html.escape(str(num))}</div>'
                    f'<div class="name">{html.escape(name + mark)}</div></div>')
    longest = max(len(n) + (4 if captain and n == captain else 0) for _, n in players[:11])
    name_fs = min(46, int(800 / (1.08 * max(longest, 1))))
    if photo:
        bg = '<div class="photo"></div>'
    else:
        f = card_for(face) if face else None
        bg = f'<img class="cut" src="{f.resolve().as_uri()}">' if f else ""
    row_h = 74
    r2 = 665 + 11 * row_h + 22
    sub_html = (f'<div class="h">ЗАПАСНЫЕ</div><div class="t">{html.escape(", ".join(subs))}</div>' if subs else "")
    return shot("xi_story_como.html", {
        "bg": bg, "photo": poster.uri(photo) if photo else "", "photo_pos": photo_pos, "rows": "".join(rows), "subs": sub_html,
        "name_fs": f"{name_fs}px", "row_h": f"{row_h}px", "r2_top": f"{r2}px", "subs_top": f"{r2 + 62}px",
        "script": html.escape(script), "script_fs": "150px" if len(script) <= 10 else "120px",
        "home_logo": logo(home), "away_logo": logo(away)}, out, size="1080,1920")


def final(score, home, away, league, photo, out, label="финал", photo_pos="center 25%"):
    h, _, a = str(score).partition(":")
    comp = comp_logo(league)
    return shot("final_como.html", {
        "photo": poster.uri(photo), "photo_pos": photo_pos, "score_h": html.escape(h), "score_a": html.escape(a),
        "home_logo": logo(home), "away_logo": logo(away), "label": html.escape(label),
        "comp": f'<img class="comp" src="{poster.uri(comp)}">' if comp else '<div style="height:158px"></div>'}, out)


def mvp(player, name, home, away, out):
    f = card_for(player)
    if not f:
        return None
    first, last = split_name(name)
    fs = f"{min(64, int(520 / (0.7 * max(len(last), 1))))}px"
    return shot("mvp_como.html", {"photo": f.resolve().as_uri(), "first": html.escape(first), "last": html.escape(last),
                                  "last_fs": fs, "home_logo": logo(home), "away_logo": logo(away)}, out)


def quote(text, who, photo, out, photo_pos="70% 25%"):
    n = len(text)
    fs = 50 if n <= 140 else 44 if n <= 200 else 38 if n <= 280 else 33
    return shot("quote_como.html", {"quote": html.escape(text.strip().strip('"«»“”')), "who": html.escape(who),
                                    "photo": poster.uri(photo), "photo_pos": photo_pos, "q_fs": f"{fs}px",
                                    "q_top": "330px" if n <= 200 else "250px", "crest": logo(COMO_ID)}, out)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    kind, spec, out = sys.argv[1], json.loads(Path(sys.argv[2]).read_text(encoding="utf-8-sig")), sys.argv[3]
    if kind == "lineup":
        print(lineup(spec["players"], spec["time"], spec.get("where", ""), spec["home"], spec["away"], out))
    elif kind == "story":
        print(lineup_story(spec["players"], spec.get("subs", []), spec["home"], spec["away"], out, spec.get("photo"),
                           spec.get("photo_pos", "30% 30%"), spec.get("script", "Стартовый"), spec.get("captain"),
                           spec.get("face")))
    elif kind == "final":
        print(final(spec["score"], spec["home"], spec["away"], spec.get("league", "ita.1"), spec["photo"], out,
                    spec.get("label", "финал"), spec.get("photo_pos", "center 25%")))
    elif kind == "mvp":
        print(mvp(spec["player"], spec["name"], spec["home"], spec["away"], out))
    elif kind == "quote":
        print(quote(spec["quote"], spec["who"], spec["photo"], out, spec.get("photo_pos", "70% 25%")))
