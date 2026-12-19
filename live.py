"""Live match commentary for @FComo1907 (data: ESPN public API, posting: owner's account via tg.py).

Usage (run with .venv\\Scripts\\python.exe):
  live.py <espn_event_id> [--league ita.1] [--dry]

Waits until ~70 min before kickoff, posts Como's starting XI, then every goal, Como substitution,
card, half time and full time in the channel's chat style. After the final whistle it renders and
posts the result poster (poster.py) and exits. --dry replays a finished match: prints every message
and renders the poster to work/ without posting anything.
State lives in work/live_<id>.json, so a restarted run never posts the same event twice.
"""
import argparse
import asyncio
import datetime as dt
import json
import os
import re
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

import poster
import tg

HERE = Path(__file__).resolve().parent
WORK = HERE / "work"
DATA = HERE / "data"
COMO_ID = "2572"
MSK = dt.timezone(dt.timedelta(hours=3))
API = "https://site.api.espn.com/apis/site/v2/sports/soccer/{league}/summary?event={event}"
SCHEDULE = "https://site.api.espn.com/apis/site/v2/sports/soccer/all/teams/2572/schedule"
STANDINGS = "https://site.api.espn.com/apis/v2/sports/soccer/{league}/standings"
LEAGUE_RU = {"ita.1": "Серия А", "uefa.champions": "Лига чемпионов", "ita.coppa_italia": "Кубок Италии"}
WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"]

# Premium emoji the channel's admins use in their own live posts (Como 3:0 Juventus, 30 Nov 2026).
E = {
    "goal": "5226789390356874988", "assist": "5228736900327576469", "out": "5210952531676504517",
    "in": "5427009714745517609", "yellow": "5458519746607588765", "red": "5456596481727278619",
    "flash": "5456140674028019486", "live": "5411225014148014586", "eyes": "5424885441100782420",
    "bullet": "5220069935497097998", "stats": "6035245056011541866",
}
FALLBACK = {"goal": "⚽️", "assist": "🎯", "out": "❌", "in": "✅", "yellow": "🟨", "red": "🟥", "flash": "⚡️",
            "live": "🔴", "eyes": "👀", "bullet": "🔹", "stats": "📊"}

TEAMS = {k: v for k, v in json.loads((DATA / "teams_ru.json").read_text(encoding="utf-8")).items() if k[0] != "_"}
NAMES = {k: v for k, v in json.loads((DATA / "names_ru.json").read_text(encoding="utf-8")).items() if k[0] != "_"}


def em(key):
    if not E[key]:
        return FALLBACK[key]
    return f'<tg-emoji emoji-id="{E[key]}">{FALLBACK[key]}</tg-emoji>'


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    return json.loads(urllib.request.urlopen(req, timeout=30).read())


# ---------- names ----------

_TR = [("sch", "ш"), ("shch", "щ"), ("sh", "ш"), ("ch", "ч"), ("zh", "ж"), ("kh", "х"), ("ts", "ц"), ("yu", "ю"),
       ("ya", "я"), ("yo", "ё"), ("gn", "нь"), ("gli", "льи"), ("ll", "лл"), ("ou", "у"), ("ph", "ф"), ("th", "т"),
       ("w", "в"), ("x", "кс"), ("q", "к"), ("j", "дж"), ("c", "к"), ("y", "и"), ("a", "а"), ("b", "б"), ("d", "д"),
       ("e", "е"), ("f", "ф"), ("g", "г"), ("h", "х"), ("i", "и"), ("k", "к"), ("l", "л"), ("m", "м"), ("n", "н"),
       ("o", "о"), ("p", "п"), ("r", "р"), ("s", "с"), ("t", "т"), ("u", "у"), ("v", "в"), ("z", "з")]


def translit(word):
    w = unicodedata.normalize("NFKD", word).encode("ascii", "ignore").decode().lower()
    out, i = "", 0
    while i < len(w):
        for lat, cyr in _TR:
            if w.startswith(lat, i):
                out += cyr
                i += len(lat)
                break
        else:
            out += w[i]
            i += 1
    return out[:1].upper() + out[1:]


def name_ru(display, full=False):
    if not display:
        return ""
    if display in NAMES:
        return NAMES[display][0 if full else 1]
    parts = [translit(p) for p in re.split(r"[\s]+", display) if p]
    return " ".join(parts) if full else parts[-1]


def team_ru(team_id, display=""):
    return TEAMS.get(str(team_id), {"name": translit(display) if display else "?", "with": display, "vs": f"«{display}»"})


def plural(n, one, few, many):
    n = abs(n)
    if n % 10 == 1 and n % 100 != 11:
        return one
    if 2 <= n % 10 <= 4 and not 12 <= n % 100 <= 14:
        return few
    return many


def minute(ev):
    v = (ev.get("clock") or {}).get("displayValue", "")
    return v.replace("'+", "+").replace("'", "") + "’" if v else ""


# ---------- match model ----------

class Match:
    def __init__(self, event_id, league):
        self.id, self.league = str(event_id), league
        self.state_path = WORK / f"live_{self.id}.json"
        self.state = json.loads(self.state_path.read_text(encoding="utf-8")) if self.state_path.exists() else {
            "posted": [], "lineup": False, "result": False, "trailed": False, "goals": []}
        self.data = {}

    def save(self):
        WORK.mkdir(exist_ok=True)
        self.state_path.write_text(json.dumps(self.state, ensure_ascii=False, indent=1), encoding="utf-8")

    def refresh(self):
        self.data = get_json(API.format(league=self.league, event=self.id))
        comp = self.data["header"]["competitions"][0]
        self.status = comp["status"]["type"]
        self.clock, self.period = comp["status"].get("displayClock", ""), comp["status"].get("period", 0)
        self.kickoff = dt.datetime.fromisoformat(comp["date"].replace("Z", "+00:00"))
        sides = {c["homeAway"]: c for c in comp["competitors"]}
        self.home, self.away = sides["home"], sides["away"]
        self.como_home = str(self.home["team"]["id"]) == COMO_ID
        self.opp = self.away if self.como_home else self.home
        self.score = [int(self.home.get("score") or 0), int(self.away.get("score") or 0)]

    def logo(self, side, left):
        t = side["team"]
        info = team_ru(t["id"], t.get("displayName", ""))
        # The owner: only logos in the score line, never the club's name.
        if info.get("emoji"):
            fb = "🇮🇹" if str(t["id"]) == COMO_ID else info.get("fallback", "⚽️")
            return f'<tg-emoji emoji-id="{info["emoji"]}">{fb}</tg-emoji>'
        return info.get("fallback", "⚽️")

    def footer(self, score=None):
        # Running score from the goals posted so far, so replays and lagging feeds stay consistent.
        h, a = score or self.state.get("score") or self.score
        # The admins' style: only the crests and the score.
        return f"{self.logo(self.home, True)} {h}:{a} {self.logo(self.away, False)}"

    def score_from_text(self, text):
        hn, an = re.escape(self.home["team"]["displayName"]), re.escape(self.away["team"]["displayName"])
        m = re.search(rf"{hn} (\d+), {an} (\d+)", text or "")
        return [int(m.group(1)), int(m.group(2))] if m else None


# ---------- messages ----------

CREST = '<tg-emoji emoji-id="5229073990835804268">🇮🇹</tg-emoji>'


def plain_quotes(s):
    return s.replace("«", '"').replace("»", '"')


def lineup_msg(m):
    """The starting XI as the owner's card (sample: "STARTING XI" grid), text if the card can't be drawn."""
    for r in m.data.get("rosters") or []:
        if str(r["team"]["id"]) != COMO_ID:
            continue
        starters = [p for p in r.get("roster", []) if p.get("starter")]
        if len(starters) < 11:
            return None
        names = ", ".join(name_ru(p["athlete"]["displayName"]) for p in starters)
        formation = f" ({r['formation']})" if r.get("formation") else ""
        local = m.kickoff.astimezone(MSK).strftime("%H:%M")
        opp = team_ru(m.opp["team"]["id"], m.opp["team"]["displayName"])
        try:
            import comocards
            venue = ((m.data.get("gameInfo") or {}).get("venue") or {}).get("fullName", "")
            png = comocards.lineup([(p["athlete"]["displayName"], name_ru(p["athlete"]["displayName"])) for p in starters],
                                   local, venue, m.home["team"]["id"], m.away["team"]["id"], WORK / f"xi_{m.id}.png")
            zap = '<tg-emoji emoji-id="5456140674028019486">⚡️</tg-emoji>'
            return f"<b>{zap} СТАРТОВЫЙ СОСТАВ</b> {zap}\n\n{CREST} @FComo1907", png
        except Exception as e:
            print("lineup card failed:", e, flush=True)
        return f"<b>Стартовый состав «Комо»{formation}</b>\n\n{names}"
    return None


def event_msgs(m, events):
    """Turn new ESPN key events into channel messages (Como subs at the same minute are grouped)."""
    msgs, subs = [], {}
    for ev in events:
        typ = (ev.get("type") or {}).get("type", "")
        team_id = str((ev.get("team") or {}).get("id", ""))
        como = team_id == COMO_ID
        people = [p["athlete"]["displayName"] for p in ev.get("participants") or [] if p.get("athlete")]
        mn = minute(ev)
        if typ == "kickoff":
            m.state["score"] = [0, 0]
            msgs.append(f"<b>Матч начался!</b>\n\n{m.footer()}")
        elif "goal" in typ or typ == "penalty---scored":
            prev = m.state.get("score") or [0, 0]
            sc = m.score_from_text(ev.get("text")) or m.score
            m.state["score"] = sc
            own = "own" in typ
            scorer = name_ru(people[0]) if people else ""
            assist = name_ru(people[1], full=True) if len(people) > 1 and not own else ""
            # Whose goal it is comes from the score change (ESPN's team on own goals is ambiguous).
            if sc[0] != prev[0] or sc[1] != prev[1]:
                como_scored = (sc[0] > prev[0]) == m.como_home
            else:
                como_scored = como != own if team_id else False
            pen = " с пенальти" if "penalty" in typ else ""
            full = name_ru(people[0], full=True) if people else ""
            if como_scored:
                # Like the admins: a shout first, then the minute line with the score.
                n = m.state.setdefault("tally", {}).get(full, 0) + 1
                if not own:
                    m.state["tally"][full] = n
                shout = ("ГООООЛ! АВТОГОЛ!" if own else f"ГООООООЛ! {full.upper()}!" if n == 1 else
                         f"ГОООЛ! ДУБЛЬ! {full.upper()}!" if n == 2 else f"ХЕТ-ТРИК! {full.upper()}!!!")
                if pen and not own:
                    shout += "\n\nС пенальти!"
                msgs.append(f"<b>{shout}</b>")
                # The admins' line: "64’ | ⚽️ Дувикас" and "🎯 Пас" for the assist.
                body = f"<b>{mn} | {em('goal')} {'Автогол' if own else scorer}</b>"
                if assist:
                    body += f"\n{em('assist')} {name_ru(people[1])}"
            else:
                body = f"<b>{mn} | Пропускаем…</b>\n\n" + (f"Автогол — {full}" if own else f"Гол{pen} — {full}")
            ch, ca = (sc[0], sc[1]) if m.como_home else (sc[1], sc[0])
            if ch < ca:
                m.state["trailed"] = True
            poster_name = name_ru(people[0], full=como and not own) if people else ""
            m.state["goals"].append({"min": mn, "who": (f"Автогол ({scorer})" if own else poster_name + (" (пен.)" if pen else "")),
                                     "como": como_scored})
            msgs.append(f"{body}\n\n{m.footer(sc)}")
        elif typ == "substitution" and como and len(people) >= 2:
            subs.setdefault(mn, []).append((name_ru(people[0], full=True), name_ru(people[1], full=True), people[0], people[1]))
        elif typ == "yellow-card" and como and people:
            msgs.append(f"<b>{mn} | {em('yellow')} {name_ru(people[0])}</b>\n\n{m.footer()}")
        elif typ in ("red-card", "yellow-red-card") and people:
            who = name_ru(people[0], full=True)
            team = "у нас" if como else "у соперника"
            msgs.append(f"<b>{mn} | {em('red')} Удаление {team}!</b>\n\n{who}\n\n{m.footer()}")
        elif typ == "penalty---missed" and people:
            who = name_ru(people[0], full=True)
            msgs.append(f"<b>{mn} | {'Не забиваем' if como else 'Соперник не забивает'} пенальти!</b>\n\n{who}\n\n{m.footer()}")
        elif typ == "halftime":
            msgs.append(f"<b>Перерыв!</b>\n\n{m.footer()}")
        elif typ == "start-2nd-half":
            msgs.append(f"<b>Второй тайм начался.</b>\n\n{m.footer()}")
    for mn, pairs in subs.items():
        when = " в перерыве" if mn.startswith("45") or mn.startswith("46") else f" ({mn})"
        # The owner's ВЫШЕЛ / УШЁЛ card as a sticker with no text, one per substitution;
        # plain text if a portrait is missing.
        cards = [sub_card(m, en_in, en_out, ru_in, ru_out) for ru_in, ru_out, en_in, en_out in pairs]
        if all(cards):
            msgs += [("", card) for card in cards]
            continue
        n = len(pairs)
        title = ("Замена" if n == 1 else f"{['', '', 'Две', 'Три', 'Четыре', 'Пять'][min(n, 5)]} замены") + when
        outs = "\n".join(f"{em('out')} {p[1]}" for p in pairs)
        ins = "\n".join(f"{em('in')} {p[0]}" for p in pairs)
        msgs.append(f"<b>{title}:</b>\n\n{outs}\n\n{ins}\n\n{m.footer()}")
    return msgs


def prepare_subs(m):
    """Right after the lineup: render the sticker halves of every Como player in the squad (starters and bench),
    so that a substitution sticker goes out at once during the match (the owner's request)."""
    import subcard
    squad = [p["athlete"]["displayName"] for r in m.data.get("rosters") or [] if str(r["team"]["id"]) == COMO_ID
             for p in r.get("roster", []) if p.get("athlete")]
    t = time.time()
    n = subcard.prepare([(en, name_ru(en, full=True)) for en in squad], WORK / f"subs_{m.id}")
    print(f"substitution stickers ready: {n} players in {int(time.time() - t)} s", flush=True)


def sub_card(m, player_in, player_out, name_in, name_out):
    try:
        import subcard
        out = WORK / f"sub_{m.id}_{subcard.slug(player_in)}.webp"
        # Prepared before kickoff: just paste the two halves; render from scratch only if one is missing.
        return (subcard.compose(player_in, player_out, out, WORK / f"subs_{m.id}")
                or subcard.render(player_in, player_out, out, name_in, name_out))
    except Exception as e:
        print("sub card failed:", e, flush=True)
        return None


# ---------- result poster ----------

def recent_form(event_id):
    sched = get_json(SCHEDULE)
    res = []
    for ev in sorted(sched.get("events", []), key=lambda e: e["date"]):
        comp = ev["competitions"][0]
        if not comp["status"]["type"].get("completed"):
            continue
        if ev.get("league", {}).get("slug", "").startswith("club.friendly"):
            continue
        cs = {str(c["team"]["id"]): c for c in comp["competitors"]}
        como = cs.get(COMO_ID)
        if not como:
            continue
        opp = next(c for k, c in cs.items() if k != COMO_ID)
        a, b = int(como["score"]["value"] if isinstance(como["score"], dict) else como["score"]), \
            int(opp["score"]["value"] if isinstance(opp["score"], dict) else opp["score"])
        res.append("W" if a > b else "D" if a == b else "L")
    return res


def series_text(res):
    if not res:
        return "—"
    last, n = res[-1], 0
    for r in reversed(res):
        if r != last:
            break
        n += 1
    if last == "W" and n >= 2:
        return f"{n} {plural(n, 'победа', 'победы', 'побед')} подряд"
    unbeaten = 0
    for r in reversed(res):
        if r == "L":
            break
        unbeaten += 1
    if unbeaten >= 2:
        return f"{unbeaten} {plural(unbeaten, 'матч', 'матча', 'матчей')} без поражений"
    if last == "L" and n >= 2:
        return f"{n} {plural(n, 'поражение', 'поражения', 'поражений')} подряд"
    return {"W": "Победа", "D": "Ничья", "L": "Поражение"}[last] + " в последнем"


def table_text(league):
    if league != "ita.1":
        return "—"
    st = get_json(STANDINGS.format(league=league))
    for e in st["children"][0]["standings"]["entries"]:
        if str(e["team"]["id"]) == COMO_ID:
            stats = {s["name"]: s.get("value") for s in e["stats"]}
            pts = int(stats.get("points") or 0)
            return f"{int(stats.get('rank') or 0)}-е, {pts} {plural(pts, 'очко', 'очка', 'очков')}"
    return "—"


def league_round(league):
    """Serie A round = games Como has played (the finished match included)."""
    if league != "ita.1":
        return None
    try:
        st = get_json(STANDINGS.format(league=league))
        for e in st["children"][0]["standings"]["entries"]:
            if str(e["team"]["id"]) == COMO_ID:
                return int({s["name"]: s.get("value") for s in e["stats"]}.get("gamesPlayed") or 0) or None
    except Exception:
        return None


def kicker(m, done, meta=None):
    # ESPN has no round number; the match-day task stores e.g. "Серия А · 10 тур" in match_<id>.json.
    base = (meta or {}).get("kicker")
    if not base:
        week = m.data.get("header", {}).get("week") or league_round(m.league)
        base = " · ".join(p for p in [LEAGUE_RU.get(m.league, ""), f"{week} тур" if week else ""] if p)
    return " · ".join(p for p in (["Матч окончен"] if done else []) + [base] if p)


def remote_meta(event_id):
    """In the cloud the match-day task publishes match_<id>.json on the repo's data branch."""
    tpl = os.environ.get("FCOMO_META_URL")  # e.g. https://raw.githubusercontent.com/<user>/<repo>/<branch>/data/matches/{id}.json
    if not tpl:
        return {}
    try:
        return get_json(tpl.format(id=event_id))
    except Exception as e:
        print("no remote match meta:", e, flush=True)
        return {}


def default_como_img():
    """Fallback poster image when the match-day task left no player cutout (e.g. in the cloud)."""
    for p in sorted((HERE / "players").glob("*.png")):
        return str(p)
    return f"https://a.espncdn.com/i/teamlogos/soccer/500/{COMO_ID}.png"


def result_post(m, dry, wait=True):
    """The owner's result card (sample: Lens 1 - 9 Como): a photo on the left, the score panel on the right.
    Posted ~2 minutes before the end (wait=False: no time to look for a fresh photo) and corrected if the score moves."""
    import comocards

    WORK.mkdir(exist_ok=True)
    meta_path = WORK / f"match_{m.id}.json"   # written by the match-day task
    meta = json.loads(meta_path.read_text(encoding="utf-8-sig")) if meta_path.exists() else remote_meta(m.id)
    photo, deadline = "", time.time() + (120 if wait and not dry else 0)
    while True:
        photo = match_photo(m)
        if photo or time.time() > deadline:
            break
        time.sleep(30)
    img = meta.get("result_photo") or meta.get("como_img") or ""
    photo = photo or (img if img.startswith("http") else "") or str(HERE / "assets" / "como_team.jpg")
    print("result photo:", photo, flush=True)
    png = comocards.final(f"{m.score[0]}:{m.score[1]}", m.home["team"]["id"], m.away["team"]["id"], m.league, photo,
                          WORK / f"result_{m.id}_{m.score[0]}{m.score[1]}.png",
                          photo_pos=meta.get("result_photo_pos") or "center 25%")

    # The @ZZoneRM-style result caption (data/como_style_zzone.md, type 6).
    home = team_ru(m.home["team"]["id"], m.home["team"]["displayName"])["name"]
    away = team_ru(m.away["team"]["id"], m.away["team"]["displayName"])["name"]
    h = a = 0
    goals = []
    for g in m.state["goals"]:
        if g["como"] == m.como_home:
            h += 1
        else:
            a += 1
        goals.append(f"{h}:{a} <em>—</em> {g['who']} ({g['min'].rstrip('’')})")
    caption = (f"{CREST}<em>{kicker(m, False, meta).replace(' · ', '. ')}</em>\n\n"
               f"<b>«{home}» 🆚 «{away}»</b> <b>{m.score[0]}:{m.score[1]}</b>")
    if goals:
        caption += f"\n\n{em('goal')}<b>Голы</b>: " + ", ".join(goals)
    return caption + f"\n\n<b>Лучший/Худший?</b>\n\n{CREST} @FComo1907", png


def mvp_post(m):
    """MVP card for the Como player with the most goals (3 points) and assists (2) in this match; None if no one."""
    import comocards

    score, ga = {}, {}
    for ev in m.data.get("keyEvents") or []:
        typ = (ev.get("type") or {}).get("type", "")
        if ("goal" not in typ and typ != "penalty---scored") or "own" in typ:
            continue
        if str((ev.get("team") or {}).get("id", "")) != COMO_ID:
            continue
        people = [p["athlete"]["displayName"] for p in ev.get("participants") or [] if p.get("athlete")]
        for i, (name, pts) in enumerate(zip(people, (3, 2))):
            score[name] = score.get(name, 0) + pts
            ga.setdefault(name, [0, 0])[i] += 1
    if not score:
        return None
    best = max(score, key=score.get)
    name = name_ru(best, full=True)
    png = comocards.mvp(best, name, m.home["team"]["id"], m.away["team"]["id"], WORK / f"mvp_{m.id}.png")
    if not png:
        return None
    # The admins' MVP post (14 Dec 2026): "⚽️ ТАСОС ДУВИКАС - ЛУЧШИЙ ИГРОК МАТЧА", his numbers, "👏 Браво!".
    g, a = ga[best]
    ball = '<tg-emoji emoji-id="5228780769123538897">⚽️</tg-emoji>'
    clap = '<tg-emoji emoji-id="5471921242866981303">👏</tg-emoji>'
    return (f"{ball} <b>{name.upper()} - ЛУЧШИЙ ИГРОК МАТЧА</b>\n\n{name_ru(best)} набрал {g}+{a}.\n\n"
            f"{clap} <b>Браво!</b>\n\n{CREST} @FComo1907", png)


def late_minute(m):
    """The clock minute in the second half (88 for "88'", 90 for "90'+3'"), else 0."""
    if m.period != 2:
        return 0
    digits = re.match(r"\d+", m.clock or "")
    return int(digits.group()) if digits else 0


STATS = [("Владение", "possessionPct"), ("Удары", "totalShots"), ("В створ", "shotsOnTarget"),
         ("Угловые", "wonCorners"), ("Точные передачи", "accuratePasses"), ("Сейвы", "saves"), ("Фолы", "foulsCommitted")]


def stats_msg(m):
    """Match statistics after the final whistle (home team first, like the score line)."""
    teams = {str(t["team"]["id"]): {s["name"]: s.get("displayValue", "") for s in t.get("statistics", [])}
             for t in (m.data.get("boxscore") or {}).get("teams", [])}
    h, a = teams.get(str(m.home["team"]["id"])), teams.get(str(m.away["team"]["id"]))
    if not h or not a:
        return None
    lines = []
    for label, key in STATS:
        if h.get(key) and a.get(key):
            hv, av = (f"{round(float(h[key]))}%", f"{round(float(a[key]))}%") if key == "possessionPct" else (h[key], a[key])
            lines.append(f"{label}: {hv} — {av}")
    if len(lines) < 3:
        return None
    return f"<b>{em('stats')} Статистика матча</b>\n\n" + "\n".join(lines) + f"\n\n{m.footer()}"


def match_photo(m):
    """ESPN's recap photo of THIS match, only if the caption names a Como player and no opponent player."""
    try:
        ours, theirs = set(), set()
        for r in m.data.get("rosters") or []:
            names = {(p.get("athlete") or {}).get("lastName", "") for p in r.get("roster", [])} - {""}
            (ours if str(r.get("team", {}).get("id")) == COMO_ID else theirs).update(names)
        summary = get_json(API.format(league=m.league, event=m.id))
        for im in (summary.get("article") or {}).get("images", []):
            cap = im.get("caption") or ""
            if ((im.get("width") or 0) >= 1000 and im.get("url", "").startswith("https://a.espncdn.com/photo/")
                    and any(n in cap for n in ours) and not any(n in cap for n in theirs)):
                return im["url"]
    except Exception as e:
        print("espn photo:", e, flush=True)
    return ""


# ---------- runner ----------

POSTERS_FILE = HERE / "data" / "posters_only.txt"


def posters_only(event_id):
    """Matches the owner comments themselves: we post only the graphics (XI, sub stickers, result, MVP)."""
    if not POSTERS_FILE.exists():
        return False
    return event_id in {ln.split("#")[0].strip() for ln in POSTERS_FILE.read_text(encoding="utf-8").splitlines()}


async def run(event_id, league, dry):
    m = Match(event_id, league)
    sent = 0
    posters = posters_only(str(event_id))
    if posters:
        print("posters only: the owner writes the goals and the rest", flush=True)

    async def send(text, photo=None):
        nonlocal sent
        sent += 1
        if dry:
            print(f"--- message {sent}{' [photo ' + str(photo) + ']' if photo else ''}\n{text}\n")
            return {}
        return await tg.send(text, photo)

    async def post_result(final):
        # The owner: post the result ~2 minutes before the end (it rarely changes), fix it if a late goal comes.
        if m.state.get("result") and m.state.get("result_score") == m.score:
            return
        caption, png = result_post(m, dry, wait=final)
        if m.state.get("result_msg") and not dry:
            await tg.edit(m.state["result_msg"], caption, png)
        else:
            res = await send(caption, png)
            m.state["result_msg"] = (res or {}).get("message_id")
        m.state["result"], m.state["result_score"] = True, list(m.score)
        m.save()

    m.refresh()
    meta = {}
    if not dry:
        # The cloud match-day routine can ship extra Russian names / team forms with the match meta.
        meta = remote_meta(m.id)
        NAMES.update(meta.get("names") or {})
        TEAMS.update(meta.get("teams") or {})
    fresh = not m.state["posted"] and not m.state["lineup"]
    if not dry and fresh and m.status.get("state") == "post":
        # A late duplicate run (e.g. a queued cloud job) must not repost the whole match.
        print("match already finished and nothing recorded here; not posting", flush=True)
        return
    if not dry and fresh and m.status.get("state") == "in":
        # Restarted mid-match without state: skip what already happened, continue from now.
        m.state["posted"] = [str(ev.get("id")) for ev in m.data.get("keyEvents") or []]
        m.state["lineup"] = True
        m.state["score"] = m.score
        m.save()
        print(f"resumed mid-match, skipped {len(m.state['posted'])} earlier events", flush=True)
    if not dry:
        wait = (m.kickoff - dt.datetime.now(dt.timezone.utc)).total_seconds() - 70 * 60
        if wait > 0:
            print(f"kickoff {m.kickoff:%Y-%m-%d %H:%M}Z, sleeping {int(wait // 60)} min", flush=True)
            time.sleep(wait)
    while True:
        try:
            m.refresh()
        except Exception as e:  # network hiccup: try again shortly
            print("refresh failed:", e, flush=True)
            time.sleep(30)
            continue
        if not m.state["lineup"] and meta.get("lineup_posted") and m.data.get("rosters"):
            m.state["lineup"] = True  # an admin already posted the XI by hand: go on with the subs and events
            m.save()
        if not m.state["lineup"]:
            msg = lineup_msg(m)
            if msg:
                await send(*msg) if isinstance(msg, tuple) else await send(msg)
                m.state["lineup"] = True
                m.save()
        if not m.state.get("subs_ready") and m.state["lineup"] and m.data.get("rosters"):
            try:
                prepare_subs(m)
            except Exception as e:
                print("preparing substitution stickers failed:", e, flush=True)
            m.state["subs_ready"] = True
            m.save()
        new = [ev for ev in m.data.get("keyEvents") or [] if str(ev.get("id")) not in m.state["posted"]]
        if new:
            for msg in event_msgs(m, new):
                if posters and not (isinstance(msg, tuple) and msg[1]):
                    continue  # still run event_msgs: it tracks the score and scorers for the result card
                await send(*msg) if isinstance(msg, tuple) else await send(msg)
            m.state["posted"] += [str(ev.get("id")) for ev in new]
            m.save()
        done = m.status.get("completed") or m.status.get("state") == "post"
        # A cup tie level at 88' may go to extra time, so its result waits for the final whistle.
        cup_draw = m.league == "ita.coppa_italia" and m.score[0] == m.score[1]
        if not done and not m.state["result"] and late_minute(m) >= 88 and not cup_draw:
            await post_result(final=False)
        if done:
            await post_result(final=True)
            if not m.state.get("mvp"):
                try:
                    mvp = mvp_post(m)
                except Exception as e:
                    print("mvp card failed:", e, flush=True)
                    mvp = None
                if mvp:
                    await send(*mvp)
                m.state["mvp"] = True
                m.save()
            if not m.state.get("stats"):
                msg = None if posters else stats_msg(m)
                if msg:
                    await send(msg)
                m.state["stats"] = True
                m.save()
            print(f"done, {sent} messages", flush=True)
            return
        if dry:
            print("match not finished yet; --dry only replays finished matches")
            return
        # As fast as ESPN allows (the summary endpoint is cached for only 1 s): the owner wants every event at once.
        time.sleep(3 if m.status.get("state") == "in" else 20)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    p = argparse.ArgumentParser()
    p.add_argument("event")
    p.add_argument("--league", default="ita.1")
    p.add_argument("--dry", action="store_true")
    a = p.parse_args()
    if a.dry:
        # Dry runs keep their own state so they never mark a real match as posted.
        global WORK
        WORK = HERE / "work" / "dry"
        WORK.mkdir(parents=True, exist_ok=True)
        (WORK / f"live_{a.event}.json").unlink(missing_ok=True)
    asyncio.run(run(a.event, a.league, a.dry))


if __name__ == "__main__":
    main()
