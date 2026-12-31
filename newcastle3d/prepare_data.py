"""Turn OpenStreetMap downloads into src/data.json (metres, stadium frame).

Frame: origin = centre of the pitch at St James' Park, +x = along the pitch towards the Leazes End (north-north-west),
-z = towards the Milburn Stand (west), +z = towards the East Stand; the city centre and the Tyne lie on the -x, +z side. y = 0 is street level.
Usage: python prepare_data.py <folder with b1..b6, o, roads, green, moor, river, bridges, tall .json>
"""
import json, math, sys
from pathlib import Path
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import polygonize, unary_union
from shapely.prepared import prep

SRC = Path(sys.argv[1])
LAT, LON = 54.97556, -1.62167
MX, MY = 111320 * math.cos(math.radians(LAT)), 111250
B = math.radians(-29.855)                                                 # bearing of +x
C, S, CE, CN = math.sin(B), math.cos(B), 4.30, -5.57
FAR = 2600


def loc(p):
    e, n = (p["lon"] - LON) * MX - CE, (p["lat"] - LAT) * MY - CN
    return (e * C + n * S, e * S - n * C)


def flat(pts, d=1):
    return [round(v, d) if d else round(v) for p in pts for v in p]


load = lambda n: json.loads((SRC / f"{n}.json").read_text())["elements"]


def rings(e, role="outer"):
    """Closed outlines of a way or of a relation whose outline is cut into pieces."""
    if e.get("geometry"):
        return [[loc(p) for p in e["geometry"] if p]]
    L = [LineString([loc(p) for p in m["geometry"] if p]) for m in e.get("members", []) if m.get("role") == role and m.get("geometry") and len(m["geometry"]) > 1]
    return [list(p.exterior.coords) for p in polygonize(unary_union(L))] if L else []


def height(t, area, rng, d):
    try:
        return float(str(t.get("height")).split()[0].replace("m", ""))
    except ValueError:
        pass
    try:
        return float(t["building:levels"]) * 3.1 + 1.5
    except (KeyError, ValueError):
        core = d < 620                                                    # Grainger Town: four storeys and more
        return 6 if area < 45 else float(rng.choice([11, 13, 15] if core else [7, 8, 9])) if area < 400 else float(rng.choice([13, 15, 18] if core else [8, 10, 13])) if area < 3000 else 14


# --- the Tyne: the banks from the map, cut to a square
frame = box(-FAR + 5, -FAR + 5, FAR - 5, FAR - 5)
polys = [Polygon(r).buffer(0) for e in load("river") if (e.get("tags") or {}).get("natural") == "water" for r in rings(e) if len(r) > 3]
river = unary_union([p for p in polys if p.area > 60000 or p.distance(Point(-1220, 442)) < 40]).buffer(4).buffer(-4).intersection(frame)
river = max(river.geoms, key=lambda g: g.area) if river.geom_type != "Polygon" else river
river = Polygon(river.exterior).simplify(2.5)
wet = prep(river.buffer(1))
print("river", round(river.area), "m2", [round(v) for v in river.bounds], len(river.exterior.coords), "points", "under the bridge", river.contains(Point(-1220, 442)))

# --- the town
STADIUM, TERRACE = {1698564, 23381655}, 3412683
rng, B_, trees, roads, rails, greens, seen, special = np.random.default_rng(1892), [], [], [], [], [], set(), {}
quay = LineString([(0, 0), (-1230, 500)])
monument = Point(-453, 383)
PARK = {33037759}
NAMED = {36971484: "glasshouse", 145633296: "cathedral", 91964590: "keep", 31870028: "baltic"}
for f in ("b1", "b2", "b3", "b4", "b5", "b6", "bridges"):
    for e in load(f):
        t = e.get("tags") or {}
        if (e["type"], e["id"]) in seen or e["id"] in STADIUM or "building" not in t or t.get("building") == "bridge":
            continue
        seen.add((e["type"], e["id"]))
        for g in rings(e):
            if len(g) < 4:
                continue
            p = Polygon(g).buffer(0)
            p = max(p.geoms, key=lambda q: q.area) if p.geom_type != "Polygon" and not p.is_empty else p
            if p.is_empty:
                continue
            c, a = p.centroid, p.area
            d = math.hypot(c.x, c.y)
            if e["id"] in NAMED:
                special[NAMED[e["id"]]] = flat(list(p.simplify(.6).exterior.coords)[:-1])
                continue
            if a < 34 or (d > 1010 and quay.distance(c) > 430 and Point(-1230, 500).distance(c) > 520) or wet.contains(c) or t["building"] == "roof":
                continue
            if -112 < c.x < 138 and -112 < c.y < 69:                       # the ground itself and what stands inside its walls
                continue
            near = d < 300
            pts = list(p.simplify(.8 if near else 1.6).exterior.coords)[:-1]
            if len(pts) < 3:
                continue
            h = height(t, a, rng, monument.distance(c))
            if e["id"] == TERRACE:                                         # Leazes Terrace: a ring of houses round a yard
                inner = [Polygon(r) for r in rings(e, "inner")]
                special["terrace"] = [flat(pts), flat(list(max(inner, key=lambda q: q.area).simplify(.8).exterior.coords)[:-1])] if inner else [flat(pts), []]
                continue
            B_.append([round(h, 1), int(a < 420 and len(pts) <= 8 and h < 12), flat(pts, 1 if near else 0)])
for e in load("roads"):
    t = e.get("tags") or {}
    g = [loc(p) for p in e.get("geometry") or [] if p]
    if len(g) < 2 or t.get("tunnel") == "yes":
        continue
    line = LineString(g)
    if t.get("highway") in ("motorway", "trunk", "primary", "secondary", "tertiary", "residential", "unclassified", "living_street", "service", "pedestrian"):
        if t.get("service") in ("parking_aisle", "driveway") or (line.distance(Point(0, 0)) > 1050 and line.distance(quay) > 520) or line.intersects(river):
            continue
        w = {"motorway": 15, "trunk": 12, "primary": 11, "secondary": 10, "tertiary": 9, "service": 4, "pedestrian": 9}.get(t["highway"], 7)
        roads.append([w, flat(line.simplify(.8).coords, 0)])
    elif t.get("railway") in ("rail", "light_rail") and not line.intersects(river) and t.get("service") not in ("siding", "yard"):
        rails.append(flat(line.simplify(.6).coords, 0))
for e in load("green") + load("moor"):
    t = e.get("tags") or {}
    if e["type"] == "node":
        if t.get("natural") == "tree":
            trees.append([round(v) for v in loc(e)])
        continue
    if (e["type"], e["id"]) in seen:
        continue
    seen.add((e["type"], e["id"]))
    kind = 1 if t.get("leisure") == "pitch" else 3 if t.get("natural") == "water" else 2 if t.get("natural") in ("wood", "scrub") or t.get("landuse") == "forest" else 4 if t.get("leisure") in ("common", "golf_course") or t.get("landuse") in ("meadow", "farmland") or t.get("natural") in ("grassland", "heath") else 0 if t.get("leisure") in ("park", "garden", "recreation_ground") or t.get("landuse") in ("cemetery", "grass", "recreation_ground", "village_green") else None
    if kind is None:
        continue
    for g in rings(e):
        p = Polygon(g).buffer(0) if len(g) > 3 else Polygon()
        if p.geom_type != "Polygon" or p.is_empty or p.area < {0: 700, 1: 900, 2: 700, 3: 300, 4: 4000}[kind]:
            continue
        p = p.difference(river) if p.intersects(river) else p
        p = max(p.geoms, key=lambda q: q.area) if p.geom_type != "Polygon" and not p.is_empty else p
        c = p.centroid
        if p.is_empty or p.area > 3e6 or (kind == 3 and p.area > 60000) or (abs(c.x) < 126 and abs(c.y) < 100) or math.hypot(c.x, c.y) > 2300:
            continue
        greens.append([kind, flat(list(p.simplify(1.5 if kind != 4 else 4).exterior.coords)[:-1], 0 if kind != 1 else 1), round(p.area)])
order = {4: 0, 0: 1, 2: 2, 1: 3, 3: 4}
greens.sort(key=lambda g: (order[g[0]], -g[2]))
greens = [g[:2] for g in greens]
towers = []
for e in load("tall"):
    t = e.get("tags") or {}
    for g in rings(e):
        p = Polygon(g).buffer(0) if len(g) > 3 else Polygon()
        if p.is_empty or "building" not in t:
            continue
        c = p.centroid
        h = height(t, p.area, rng, 9999)
        if h < 30 or h > 130 or math.hypot(c.x, c.y) < 1010 or quay.distance(c) < 430 or Point(-1230, 500).distance(c) < 520 or wet.contains(c):
            continue
        r = list(p.minimum_rotated_rectangle.exterior.coords)
        a, b = math.dist(r[0], r[1]), math.dist(r[1], r[2])
        towers.append([round(c.x), round(c.y), round(a), round(b), round(math.atan2(r[1][1] - r[0][1], r[1][0] - r[0][0]), 2), round(h)])
towers.sort(key=lambda t: -t[5])
out = {"river": flat(list(river.exterior.coords)[:-1], 0), "buildings": B_, "trees": trees, "roads": roads, "rails": rails, "greens": greens, "towers": towers, "special": special}
Path("src/data.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
print("bytes", Path("src/data.json").stat().st_size, {k: len(v) for k, v in out.items()})
print("special", {k: len(v) for k, v in special.items()}, "towers", towers[:6], "greens", [(g[0], len(g[1]) // 2) for g in greens[:6]])
