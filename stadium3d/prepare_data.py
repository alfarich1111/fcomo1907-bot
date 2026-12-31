"""Turn OpenStreetMap + elevation downloads into src/data.json (metres, stadium frame).

Frame: origin = centre of the pitch, +x = along the pitch towards Curva Monumento (east),
+z = towards the main stand (south), -z = towards the lake. y = 0 is street level.
Usage: python prepare_data.py <folder with o.json city.json l2.json near.npz far.npz>
"""
import base64, json, math, sys
from pathlib import Path
import numpy as np

SRC = Path(sys.argv[1])
LAT, LON, ROT = 45.81386235, 9.07237085, math.radians(-10.04)
MX, MY = 111320 * math.cos(math.radians(LAT)), 110574
C, S = math.cos(ROT), math.sin(ROT)


def loc(p):
    e, n = (p["lon"] - LON) * MX, (p["lat"] - LAT) * MY
    return (e * C - n * S, -(e * S + n * C))


def simplify(pts, eps):
    if len(pts) < 3:
        return pts
    a, b = np.array(pts[0]), np.array(pts[-1])
    d = b - a
    L = math.hypot(*d)
    P = np.array(pts)
    dist = np.abs(d[0] * (P[:, 1] - a[1]) - d[1] * (P[:, 0] - a[0])) / L if L > 1e-6 else np.hypot(*(P - a).T)
    i = int(dist.argmax())
    if dist[i] > eps:
        return simplify(pts[: i + 1], eps)[:-1] + simplify(pts[i:], eps)
    return [pts[0], pts[-1]]


def r1(pts):
    return [round(v, 1) for p in pts for v in p]


# --- lake polygon -----------------------------------------------------------
ways = {e["id"]: [loc(p) for p in e["geometry"]] for e in json.loads((SRC / "l2.json").read_text())["elements"]}
west = ways[54129279] + ways[54129270][1:] + ways[54129296][1:] + ways[54129336][1:] + ways[54129341][1:]
east = list(ways[54129347]) + ways[54129312][1:] + ways[54129274][1:] + ways[54129303][1:] + ways[695313715][1:]
near_shore = ways[695313715]
ring = simplify(west, 4) + simplify(east, 0.6)
lake = ring


def inside(px, pz, poly):
    x, y = poly[:, 0], poly[:, 1]
    x2, y2 = np.roll(x, -1), np.roll(y, -1)
    c = np.zeros(px.shape, bool)
    for a, b, a2, b2 in zip(x, y, x2, y2):
        if b == b2:
            continue
        c ^= ((b > pz) != (b2 > pz)) & (px < (a2 - a) * (pz - b) / (b2 - b) + a)
    return c


# --- terrain ----------------------------------------------------------------
def sample(name, half, n):
    d = np.load(SRC / f"{name}.npz")
    H, cx, cy, mpp = d["H"], float(d["cx"]), float(d["cy"]), float(d["mpp"])
    g = np.linspace(-half, half, n)
    X, Z = np.meshgrid(g, g)
    n_ = -Z
    e = X * C + n_ * S
    nn = -X * S + n_ * C
    u, v = np.clip(cx + e / mpp, 0, H.shape[1] - 2), np.clip(cy - nn / mpp, 0, H.shape[0] - 2)
    i, j = u.astype(int), v.astype(int)
    fu, fv = u - i, v - j
    h = (H[j, i] * (1 - fu) + H[j, i + 1] * fu) * (1 - fv) + (H[j + 1, i] * (1 - fu) + H[j + 1, i + 1] * fu) * fv
    return X, Z, h


P = np.array(lake)
X, Z, h = sample("near", 2200, 176)
wet = inside(X, Z, P)
h = np.maximum(h - 206, -0.4)
h[wet] = -12
near = h
X, Z, h = sample("far", 13000, 200)
wetf = ((h < 201.5) & (Z < -300) & (np.abs(X) < 9000)) | inside(X, Z, P)
h = np.maximum(h - 206, 5)
h[wetf] = -40
far = h


def pack(a):
    return base64.b64encode(np.round((a + 50) * 20).clip(0, 65535).astype("<u2").tobytes()).decode()


# --- city -------------------------------------------------------------------
city = json.loads((SRC / "city.json").read_text())["elements"]
SKIP = {186395394, 186395395, 186395396, 186395397, 186395398, 287888560, 30626360, 30626355, 56357271, 110021218}
B, trees = [], []
rng = np.random.default_rng(1907)
for e in city:
    t = e.get("tags", {})
    if e["type"] == "node":
        if t.get("natural") == "tree":
            trees.append([round(v, 1) for v in loc(e)])
        continue
    if "building" not in t or e["id"] in SKIP:
        continue
    g = e.get("geometry") or next((m["geometry"] for m in e.get("members", []) if m.get("role") == "outer" and m.get("geometry")), None)
    if not g:
        continue
    pts = [loc(p) for p in g if p]
    if len(pts) < 4:
        continue
    pts = simplify(pts, 0.8)[:-1] if len(pts) > 4 else pts[:-1]
    a = np.array(pts)
    if len(a) < 3:
        continue
    c = a.mean(0)
    dist = math.hypot(*c)
    area = 0.5 * abs(np.dot(a[:, 0], np.roll(a[:, 1], 1)) - np.dot(a[:, 1], np.roll(a[:, 0], 1)))
    if dist > 1000 or area < 45:
        continue
    lv = t.get("building:levels")
    try:
        hgt = float(lv) * 3.2 + 1.2
    except (TypeError, ValueError):
        hgt = (4.5 if area < 90 else float(rng.choice([9, 12, 15, 18], p=[0.3, 0.3, 0.25, 0.15])))
        if c[1] < -60 and abs(c[0]) < 160 and dist < 200:
            hgt = 5
    B.append([round(hgt, 1), int(area < 420 and len(a) <= 8), r1(pts)])

o = json.loads((SRC / "o.json").read_text())["elements"]
named = {}
for e in o:
    if e["id"] in SKIP:
        named[str(e["id"])] = r1([loc(p) for p in e["geometry"]][:-1])
piers = [r1(simplify([loc(p) for p in e["geometry"]], 0.5)) for e in city
         if e.get("tags", {}).get("man_made") == "pier" and e.get("geometry") and math.hypot(*loc(e["geometry"][0])) < 600]
roads = [[{"primary": 11, "secondary": 9, "tertiary": 8}.get(e["tags"]["highway"], 6), r1(simplify([loc(p) for p in e["geometry"]], 0.7))]
         for e in city if e.get("tags", {}).get("highway") and e.get("geometry") and math.hypot(*loc(e["geometry"][0])) < 900]

out = {"lake": r1(lake), "near": {"half": 2200, "n": 176, "h": pack(near)}, "far": {"half": 13000, "n": 200, "h": pack(far)},
       "buildings": B, "trees": trees, "named": named, "piers": piers, "roads": roads}
Path("src/data.json").write_text(json.dumps(out, separators=(",", ":")))
print("bytes", Path("src/data.json").stat().st_size, "buildings", len(B), "trees", len(trees), "piers", len(piers), "roads", len(roads), "lake pts", len(lake))
for k, v in named.items():
    print(k, [tuple(round(x) for x in v[i:i + 2]) for i in range(0, len(v), 2)])
q = np.array(simplify(near_shore, 0.6))
print("shore near stadium", [(round(a), round(b)) for a, b in q if -200 < a < 330 and b > -260][:70])
