"""LoD2-Gebaeude in Weltkoordinaten bringen, Grundrisse saeubern und einfache Dachmodelle anpassen.

Ergebnis je Kachel: cache/gebaeude/geo/<id>.pkl = Liste von Gebaeuden
  { id, fn (ALKIS-Funktion), name, addr, storeys, parts: [ { poly (shapely, x/Nord), g, h, r, t, a, err, mx, roof, walls, roofs } ] }
Dachmodelle (Konvention fuer den Client, u = Firstachse durch die Mitte des in Richtung a gedrehten Umrechtecks, v = links davon):
  0 flach   y = r
  1 Sattel  y = r - (r-h) * |v|/(W/2)
  2 Walm    y = h + (r-h) * min(1, Abstand zum Rechteckrand / (W/2))
  3 Pult    y = h + (r-h) * (v/W + 1/2)      hohe Seite links der Achse: a=0 -> Norden, a=90 -> Westen
  5 Zelt    y = h + (r-h) * (1 - max(|u|/(L/2), |v|/(W/2)))
Aufruf: python buildings_geo.py
"""
import math, pickle, sys
from multiprocessing import Pool
import numpy as np
import shapely
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import unary_union
from geo import CACHE, X0, X1, Z0, Z1, Y0, _u
import buildings_lod2 as L

DIR = CACHE / "gebaeude/geo"
TYP = {"1000": 0, "2100": 3, "2200": 3, "3100": 1, "3200": 2, "3300": 2, "3400": 4, "3500": 5, "3600": 5, "3700": 6,
       "3800": 1, "3900": 6, "4000": 5}


def loc(p):
    """UTM32-Punktliste -> Nx3 (x, Nord, y)"""
    a = np.asarray(p, float)
    x, n = _u.transform(a[:, 0], a[:, 1])
    return np.column_stack([x, n, a[:, 2] - Y0])


def normal(a):
    """Flaechennormale (Newell), Laenge = 2 * Flaeche"""
    b = np.roll(a, -1, 0)
    return np.array([np.sum((a[:, 1] - b[:, 1]) * (a[:, 2] + b[:, 2])), np.sum((a[:, 2] - b[:, 2]) * (a[:, 0] + b[:, 0])),
                     np.sum((a[:, 0] - b[:, 0]) * (a[:, 1] + b[:, 1]))])


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == "Polygon":
        return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]


def clean(g, tol=0.1):
    """Vereinfachen (10 cm), gueltig machen, Winzloecher und fast gerade Punkte entfernen."""
    out = []
    for p in polys(g):
        p = Polygon(p.exterior, [h for h in p.interiors if Polygon(h).area > 2.0])
        q = p.simplify(tol)
        if not q.is_valid:
            q = q.buffer(0)
        out += [s for s in polys(q) if s.area > 0.5]
    return out


def model(t, a, xy, box):
    """Hoehenanteil 0..1 je Punkt fuer Dachform t in Richtung a (Grad)"""
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    b = np.column_stack([box[:, 0] * c + box[:, 1] * s, -box[:, 0] * s + box[:, 1] * c])
    lo, hi = b.min(0), b.max(0)
    Lh, Wh = np.maximum((hi - lo) / 2, 0.05)
    m = (hi + lo) / 2
    u = xy[:, 0] * c + xy[:, 1] * s - m[0]; v = -xy[:, 0] * s + xy[:, 1] * c - m[1]
    if t == 1: return 1 - np.abs(v) / Wh
    if t == 2: return np.clip(np.minimum(Lh - np.abs(u), Wh - np.abs(v)) / min(Wh, Lh), 0, 1)
    if t == 3: return v / Wh / 2 + 0.5
    if t == 5: return 1 - np.maximum(np.abs(u) / Lh, np.abs(v) / Wh)


def fit(poly, roofs, want):
    """bestes einfaches Dachmodell: t, a, h, r, mittlerer Fehler, groesster Fehler"""
    P, W, N = [], [], []
    for f in roofs:
        n = normal(f); A = abs(n[2]) / 2
        if A < 0.02: continue
        P.append(f); W += [A / (len(f) + 2)] * len(f)
        P.append(f.mean(0)[None]); W.append(2 * A / (len(f) + 2))
        N.append((A, n))
    box = np.asarray(poly.exterior.coords)[:-1, :2]
    mr = poly.minimum_rotated_rectangle
    c = np.asarray(mr.exterior.coords) if mr.geom_type == "Polygon" else np.array([[0, 0], [1, 0], [1, 1]])
    e1, e2 = c[1] - c[0], c[2] - c[1]
    e = e1 if np.hypot(*e1) >= np.hypot(*e2) else e2
    obb = math.degrees(math.atan2(e[1], e[0])) % 180
    if not P:
        return None
    P = np.vstack(P); W = np.array(W); W = W / W.sum(); y = P[:, 2]
    ym = float((W * y).sum()); d = np.abs(y - ym)
    best = (0, obb, ym, ym, math.sqrt(float((W * d * d).sum())), float(d.max()))
    if d.max() < 0.12:
        return best
    ang = {round(obb, 1), round((obb + 90) % 180, 1)}
    N.sort(key=lambda q: -q[0])
    for A, n in N[:4]:
        if np.hypot(n[0], n[1]) > 0.08 * abs(n[2]):
            s = 1 if n[2] > 0 else -1
            ang.add(round((math.degrees(math.atan2(n[1] * s, n[0] * s)) + 90) % 180, 1))
    bs = best[4] + 0.05
    for a in ang:
        for t in (1, 2, 3, 5):
            s = model(t, a, P[:, :2], box)
            sm = float((W * s).sum()); var = float((W * (s - sm) ** 2).sum())
            if var < 1e-6: continue
            k = float((W * (s - sm) * (y - ym)).sum()) / var
            aa = a
            if k < 0:
                if t != 3: continue
                aa, k, s, sm = a + 180, -k, 1 - s, 1 - sm
            h = ym - k * sm; dd = np.abs(h + k * s - y)
            err = math.sqrt(float((W * dd * dd).sum()))
            sc = err + (0 if t == want else 0.02)
            if sc < bs:
                bs, best = sc, (t, aa, h, h + k, err, float(dd.max()))
    return best


def do_part(p):
    f = [(t, loc(e), [loc(h) for h in hs]) for t, e, hs in p["faces"] if len(e) >= 3]
    gr = [Polygon(e[:, :2], [h[:, :2] for h in hs]) for t, e, hs in f if t == 2]
    gr = [q if q.is_valid else q.buffer(0) for q in gr]
    if not gr: return []
    u = unary_union(gr)
    if len(gr) > 1: u = u.buffer(0.02, join_style=2).buffer(-0.02, join_style=2)
    g = min(float(e[:, 2].min()) for t, e, _ in f if t == 2)
    roofs = [e for t, e, _ in f if t == 1]; walls = [e for t, e, _ in f if t == 0]
    if any(hs for t, _, hs in f if t == 1): roofs = None        # kommt praktisch nicht vor
    if not roofs: return []
    out = []
    pl = clean(u)
    for q in pl:
        rf, wl = roofs, walls
        if len(pl) > 1:                                          # Flaechen dem richtigen Stueck zuordnen
            pre = q.buffer(0.3)
            rf = [r for r in roofs if pre.contains(shapely.Point(*r.mean(0)[:2]))]
            wl = [r for r in walls if pre.contains(shapely.Point(*r.mean(0)[:2]))]
        m = fit(q, rf, TYP.get(p["roof"], 9)) if rf else None
        if m is None: continue
        ys = np.concatenate([r[:, 2] for r in rf])
        out.append({"poly": q, "g": g, "t": m[0], "a": m[1], "h": m[2], "r": m[3], "err": m[4], "mx": m[5], "roof": p["roof"],
                    "ymin": float(ys.min()), "ymax": float(ys.max()), "mh": p["mh"],
                    "roofs": [r.astype(np.float32) for r in rf], "walls": [r.astype(np.float32) for r in wl]})
    return out


def merge(parts):
    """Winzteile weglassen, niedrige Podeste weglassen, gleich hohe Flachteile verschmelzen."""
    if not parts: return parts
    big = max(p["poly"].area for p in parts); top = max(p["ymax"] for p in parts)
    keep = [p for p in parts if p["ymax"] - p["g"] >= 1.3 and (p["poly"].area >= 3.5 or p["poly"].area == big or p["ymax"] > top - 0.5)]
    flat = [p for p in keep if p["t"] == 0 and p["mx"] < 0.12]; rest = [p for p in keep if not (p["t"] == 0 and p["mx"] < 0.12)]
    ch = True
    while ch:
        ch = False
        for i in range(len(flat)):
            for j in range(i + 1, len(flat)):
                a, b = flat[i], flat[j]
                if abs(a["r"] - b["r"]) < 0.3 and abs(a["g"] - b["g"]) < 0.6 and a["poly"].distance(b["poly"]) < 0.02:
                    u = unary_union([a["poly"].buffer(0.03, join_style=2), b["poly"].buffer(0.03, join_style=2)]).buffer(-0.03, join_style=2)
                    c = clean(u)
                    if len(c) != 1: continue
                    A, B = a["poly"].area, b["poly"].area; r = (a["r"] * A + b["r"] * B) / (A + B)
                    m = dict(a); m.update(poly=c[0], g=min(a["g"], b["g"]), h=r, r=r, roofs=a["roofs"] + b["roofs"], walls=a["walls"] + b["walls"],
                                          ymin=min(a["ymin"], b["ymin"]), ymax=max(a["ymax"], b["ymax"]), a=a["a"] if A > B else b["a"])
                    flat[i] = m; del flat[j]; ch = True; break
            if ch: break
    return rest + flat


def tile(i):
    out = []
    for d in pickle.load(open(L.DIR / f"{i}.pkl", "rb")):
        ps = []
        for p in d["parts"] or [d]:
            ps += do_part(p)
        if not ps: continue
        u = max(ps, key=lambda p: p["poly"].area)["poly"].centroid
        if not (X0 < u.x < X1 and Z0 < -u.y < Z1): continue
        ps = merge(ps)
        if ps:
            ps.sort(key=lambda p: -p["poly"].area)
            out.append({k: d[k] for k in ("id", "fn", "name", "addr", "storeys")} | {"parts": ps})
    pickle.dump(out, open(DIR / f"{i}.pkl", "wb"), protocol=4)
    return i, len(out), sum(len(d["parts"]) for d in out)


def load():
    """alle Gebaeude der Welt, ohne Doppelte an Kachelgrenzen"""
    seen = set()
    for i in L.TILES:
        f = DIR / f"{i}.pkl"
        if not f.exists(): continue
        for d in pickle.load(open(f, "rb")):
            if d["id"] not in seen:
                seen.add(d["id"]); yield d


if __name__ == "__main__":
    DIR.mkdir(parents=True, exist_ok=True)
    todo = [i for i in L.TILES if (L.DIR / f"{i}.pkl").exists()
            and ("alle" in sys.argv or not (DIR / f"{i}.pkl").exists() or (DIR / f"{i}.pkl").stat().st_mtime < (L.DIR / f"{i}.pkl").stat().st_mtime)]
    with Pool(2) as p:
        for r in p.imap_unordered(tile, todo):
            print("Geometrie", *r, flush=True)
