"""Turn OpenStreetMap downloads into src/data.json (metres, stadium frame).

Frame: origin = centre of the pitch at the Etihad Stadium, +x = along the pitch towards the Pep Guardiola Stand (north),
-z = towards the Colin Bell Stand (west, the city centre lies behind it), +z = towards the East Stand. y = 0 is street level.
Usage: python prepare_data.py <folder with b1..b4, o, roads, green, tall .json>
"""
import json, math, sys
from pathlib import Path
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import linemerge, unary_union

SRC = Path(sys.argv[1])
LAT, LON = 53.48309, -2.20028
MX, MY = 111320 * math.cos(math.radians(LAT)), 111250
B = math.radians(-10.1)                                                   # bearing of +x
C, S, CE, CN = math.sin(B), math.cos(B), -8.19, 8.60


def loc(p):
    e, n = (p["lon"] - LON) * MX - CE, (p["lat"] - LAT) * MY - CN
    return (e * C + n * S, e * S - n * C)


def flat(pts, d=1):
    return [round(v, d) if d else round(v) for p in pts for v in p]


load = lambda n: json.loads((SRC / f"{n}.json").read_text())["elements"]


def geom(e):
    g = e.get("geometry") or next((m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and m.get("geometry")), [])
    return [loc(p) for p in g if p]


def height(t, area, rng):
    try:
        return float(str(t.get("height")).split()[0].replace("m", ""))
    except ValueError:
        pass
    try:
        return float(t["building:levels"]) * 3.1 + 1.5
    except (KeyError, ValueError):
        return 6 if area < 45 else float(rng.choice([7, 8, 9])) if area < 400 else float(rng.choice([8, 10, 13])) if area < 3000 else 11


# --- the Ashton Canal and the River Medlock: lines with a width
water, seen = [], set()
frame = box(-2300, -2300, 2300, 2300)
for kind, w in (("canal", 11), ("river", 7)):
    L = [LineString(geom(e)) for e in load("green") if (e.get("tags") or {}).get("waterway") == kind and (e.get("tags") or {}).get("tunnel") not in ("yes", "culvert") and len(e.get("geometry", [])) > 1]
    m = linemerge(unary_union([l.intersection(frame) for l in L]))
    for g in getattr(m, "geoms", [m]):
        if g.length > 60:
            water.append([w, flat(list(g.simplify(1.2).coords))])

# --- the town
STANDS = {193811663, 193811664, 193811665, 193811666, 1833787}
SPECIAL = {1216848400: "coop", 167790342: "velodrome"}
ACADEMY = box(-385, 360, -205, 560)
rng, B_, trees, roads, rails, greens, special = np.random.default_rng(1894), [], [], [], [], [], {}
for f in ("b1", "b2", "b3", "b4"):
    for e in load(f):
        t = e.get("tags") or {}
        if (e["type"], e["id"]) in seen or e["id"] in STANDS:
            continue
        seen.add((e["type"], e["id"]))
        g = geom(e)
        if len(g) < 4:
            continue
        p = Polygon(g).buffer(0)
        if p.is_empty:
            continue
        p = max(p.geoms, key=lambda q: q.area) if p.geom_type != "Polygon" else p
        c, a = p.centroid, p.area
        d = math.hypot(c.x, c.y)
        if e["id"] in SPECIAL:
            special[SPECIAL[e["id"]]] = flat(list(p.simplify(.8).exterior.coords)[:-1])
            continue
        if a < 34 or d > 1130 or ACADEMY.contains(c) or (abs(c.x) < 126 and abs(c.y) < 120):
            continue
        pts = list(p.simplify(.8 if d < 300 else 1.5).exterior.coords)[:-1]
        if len(pts) < 3:
            continue
        h = height(t, a, rng)
        B_.append([round(h, 1), int(a < 420 and len(pts) <= 8 and h < 12), flat(pts, 1 if d < 300 else 0)])
bridge = None
for e in load("roads"):
    t = e.get("tags") or {}
    g = geom(e)
    if len(g) < 2:
        continue
    if t.get("highway") in ("footway", "cycleway", "path") and t.get("bridge") == "yes" and LineString(g).length > 150:
        bridge = g if bridge is None or LineString(g).length > LineString(bridge).length else bridge
    if t.get("highway") in ("motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "service", "pedestrian"):
        if t.get("service") in ("parking_aisle", "driveway") or min(math.hypot(*q) for q in g) > 1150 or ACADEMY.contains(LineString(g)):
            continue
        w = {"trunk": 12, "primary": 11, "secondary": 10, "tertiary": 9, "service": 4, "pedestrian": 8}.get(t["highway"], 7)
        roads.append([w, flat(LineString(g).simplify(.8).coords, 0)])
    elif t.get("railway") in ("rail", "light_rail", "tram") and t.get("tunnel") != "yes":
        rails.append(flat(LineString(g).simplify(.6).coords, 0))
for e in load("green"):
    t = e.get("tags") or {}
    if e["type"] == "node":
        if t.get("natural") == "tree":
            trees.append([round(v) for v in loc(e)])
        continue
    kind = 1 if t.get("leisure") == "pitch" else 2 if t.get("natural") in ("wood", "scrub") or t.get("landuse") == "forest" else 0 if t.get("leisure") in ("park", "garden", "recreation_ground") or t.get("landuse") in ("cemetery", "grass", "recreation_ground") else None
    g = geom(e)
    if kind is None or len(g) < 4:
        continue
    p = Polygon(g).buffer(0)
    if p.geom_type != "Polygon" or p.area < (500 if kind != 1 else 900):
        continue
    c = p.centroid
    if math.hypot(c.x, c.y) < 128 or math.hypot(c.x, c.y) > 1900 or ACADEMY.contains(c):
        continue
    greens.append([kind, flat(list(p.simplify(1.5).exterior.coords)[:-1], 0 if kind != 1 else 1)])
greens.sort(key=lambda g: {0: 0, 2: 1, 1: 2}[g[0]])

# --- the towers of the city centre: place, size and height
towers = []
for e in load("tall"):
    t, g = e.get("tags") or {}, geom(e)
    if len(g) < 4 or "building" not in t:
        continue
    p = Polygon(g).buffer(0)
    h = height(t, p.area, rng)
    if h < 34 or p.is_empty or math.hypot(p.centroid.x, p.centroid.y) < 1130:
        continue
    r = list(p.minimum_rotated_rectangle.exterior.coords)
    a, b = math.dist(r[0], r[1]), math.dist(r[1], r[2])
    towers.append([round(p.centroid.x), round(p.centroid.y), round(a), round(b), round(math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]), 2), round(h), {"Beetham Tower": "beetham", "City Tower": "city", "Co-operative Insurance Tower": "cis"}.get(t.get("name"), "")])
towers.sort(key=lambda t: -t[5])
print("footbridge", [tuple(round(v) for v in q) for q in bridge or []])
out = {"water": water, "buildings": B_, "trees": trees, "roads": roads, "rails": rails, "greens": greens, "towers": towers, "special": special, "bridge": flat(bridge or [], 0)}
Path("src/data.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
print("bytes", Path("src/data.json").stat().st_size, {k: len(v) for k, v in out.items()})
print("towers", towers[:8], "special", {k: v[:12] for k, v in special.items()})
