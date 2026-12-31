"""Turn OpenStreetMap downloads into src/data.json (metres, stadium frame).

Frame: origin = centre of the pitch at Stamford Bridge, +x = along the pitch towards the Matthew Harding Stand,
-z = towards the West Stand, +z = towards the East Stand; the Thames is on the -x, +z side. y = 0 is street level.
Usage: python prepare_data.py <folder with city.json o.json thames.json>
"""
import json, math, sys
from pathlib import Path
import numpy as np
from shapely.geometry import LineString, Polygon, box
from shapely.ops import polygonize, unary_union

SRC = Path(sys.argv[1])
LAT, LON = 51.48163, -0.19105
MX, MY = 111320 * math.cos(math.radians(LAT)), 111250
A = math.atan2(82.4, -59.5)
C, S, CE, CN = math.cos(A), math.sin(A), 6.5, 10.6
FAR = 2600


def loc(p):
    e, n = (p["lon"] - LON) * MX - CE, (p["lat"] - LAT) * MY - CN
    return (e * C + n * S, e * S - n * C)


def flat(pts, d=1):
    return [round(v, d) if d else round(v) for p in pts for v in p]


load = lambda n: json.loads((SRC / n).read_text())["elements"]
geom = lambda e: [loc(p) for p in (e.get("geometry") or []) if p]

# --- the Thames: chain the banks into one polygon, cut to a square
river = next(e for e in load("thames.json") if e["type"] == "relation" and (e.get("tags") or {}).get("water") == "river")
lines = [LineString([loc(p) for p in m["geometry"]]) for m in river["members"] if m.get("role") != "inner" and m.get("geometry") and len(m["geometry"]) > 1]
frame = box(-FAR, -FAR, FAR, FAR)
cut = unary_union([l.intersection(frame) for l in lines] + [frame.exterior])
inside = Polygon(max(polygonize(unary_union(lines)), key=lambda p: p.area).exterior) if list(polygonize(unary_union(lines))) else None
parts = [p for p in polygonize(cut)]
probe = [(-900, 560), (-900, 700), (-1500, -300)]                       # points in the middle of the river
from shapely.geometry import Point
water = unary_union([p for p in parts if any(p.contains(Point(q)) for q in probe)]).intersection(box(-FAR + 5, -FAR + 5, FAR - 5, FAR - 5)).simplify(2.5)
water = max(water.geoms, key=lambda g: g.area) if water.geom_type != "Polygon" else water
print("river", round(water.area), "m2", len(water.exterior.coords), "points", [water.contains(Point(q)) for q in probe])

# --- the town
SKIP = {1312905892, 1312905893, 1312905894, 1312905895, 5986169, 715157655}
TALL = {124553662: 27, 128651338: 38, 715157652: 9}                      # the two hotels and the museum have no height on the map
rng, B, trees, roads, rails, greens = np.random.default_rng(1905), [], [], [], [], []
seen = set()
for e in load("city.json") + load("o.json"):
    t = e.get("tags") or {}
    if (e["type"], e["id"]) in seen:
        continue
    seen.add((e["type"], e["id"]))
    if e["type"] == "node":
        if t.get("natural") == "tree":
            trees.append([round(v) for v in loc(e)])
        continue
    if "building" in t:
        if e["id"] in SKIP or "building:part" in t:
            continue
        g = geom(e) or next(([loc(p) for p in m["geometry"]] for m in e.get("members", []) if m.get("role") == "outer" and m.get("geometry")), None)
        if not g or len(g) < 4:
            continue
        p = Polygon(g).buffer(0)
        if p.is_empty:
            continue
        p = max(p.geoms, key=lambda q: q.area) if p.geom_type != "Polygon" else p
        c, a = p.centroid, p.area
        d = math.hypot(c.x, c.y)
        if a < 34 or d > 1000 or water.contains(c):
            continue
        p = p.simplify(.8 if d < 300 else 1.6)
        pts = list(p.exterior.coords)[:-1]
        if len(pts) < 3:
            continue
        try:
            h = float(str(t.get("height")).split()[0])
        except ValueError:
            try:
                h = float(t["building:levels"]) * 3.1 + 1.5
            except (KeyError, ValueError):
                h = TALL.get(e["id"]) or (6 if a < 60 else float(rng.choice([8.5, 10.5, 12.5, 15], p=[.3, .35, .25, .1])))
        h = 31 if h == 85 else h                                         # Lots Road power station: the map gives the height of its chimneys
        B.append([round(h, 1), int(a < 420 and len(pts) <= 8 and h < 15), flat(pts, 1 if d < 300 else 0)])
    elif t.get("highway") and e.get("geometry"):
        g = geom(e)
        if math.hypot(*g[0]) > 1000 or t["highway"] in ("footway", "steps", "path", "cycleway", "corridor", "elevator", "platform"):
            continue
        w = {"trunk": 12, "primary": 11, "secondary": 10, "tertiary": 9, "service": 4}.get(t["highway"], 7)
        roads.append([w, flat(LineString(g).simplify(.8).coords, 0)] if len(g) > 1 else [w, []])
    elif t.get("railway") in ("rail", "subway") and e.get("geometry") and t.get("tunnel") != "yes" and len(e["geometry"]) > 1:
        rails.append(flat(LineString(geom(e)).simplify(.6).coords, 0))
    elif (t.get("landuse") == "cemetery" or t.get("leisure") in ("park", "garden", "pitch", "recreation_ground")) and e.get("geometry") and len(e["geometry"]) > 3:
        p = Polygon(geom(e)).buffer(0)
        if p.area > 600 and p.geom_type == "Polygon" and math.hypot(p.centroid.x, p.centroid.y) > 130:
            greens.append([int(t.get("landuse") == "cemetery"), flat(list(p.simplify(1.5).exterior.coords)[:-1], 0)])
bridges = []
for e in load("thames.json"):
    t = e.get("tags") or {}
    if t.get("bridge") == "yes" and e.get("geometry") and t.get("highway") in ("trunk", "primary"):
        g = geom(e)
        if LineString(g).intersects(water) and LineString(g).length > 120:
            bridges.append([t.get("name", ""), flat(LineString(g).simplify(2).coords, 0)])
roads = [r for r in roads if r[1]]
# landmarks of the skyline: name -> place in the stadium frame
MARK = {"battersea": (51.48190, -0.14455), "lots": (51.47790, -0.18050), "eye": (51.50330, -0.11960), "ben": (51.50073, -0.12463), "shard": (51.50450, -0.08650), "bt": (51.52150, -0.13890),
        "gherkin": (51.51446, -0.08031), "walkie": (51.51135, -0.08355), "bishopsgate": (51.51460, -0.08290), "cheese": (51.51380, -0.08220), "canary": (51.50495, -0.01950), "vauxhall": (51.48500, -0.12700), "nineelms": (51.48350, -0.12950)}
mark = {k: [round(v) for v in loc({"lat": a, "lon": b})] for k, (a, b) in MARK.items()}
out = {"river": flat(list(water.exterior.coords)[:-1], 0), "buildings": B, "trees": trees, "roads": roads, "rails": rails, "greens": greens, "bridges": bridges, "mark": mark}
Path("src/data.json").write_text(json.dumps(out, separators=(",", ":"), ensure_ascii=False))
print("bytes", Path("src/data.json").stat().st_size, {k: len(v) for k, v in out.items()})
print("tallest", sorted(((b[0], b[2][:2]) for b in B), reverse=True)[:14], "bridges", bridges)
