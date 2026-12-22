"""Ortsverzeichnis docs/recherche/orte.json: nützliche Punkte mit exakten Weltkoordinaten (x, z), Höhe y und Fahrtrichtung.
Quellen: roads.json, rail.json, OSM-Auszug (roads.osm), DGM1/DOM1.  Aufruf: python orte.py"""
import json, math
from concurrent.futures import ThreadPoolExecutor
import numpy as np, shapely
from scipy.ndimage import distance_transform_edt, uniform_filter
from shapely.geometry import LineString, Point, Polygon
from shapely.strtree import STRtree
from geo import *
import roads as R

def hindernisse():
    """Raster 4 m im UTM-Block: True = frei und eben (Oberfläche höchstens 0,6 m über Gelände, Neigung unter 3 %)."""
    n = R.NN * 500; a = np.full((n, R.NE * 500), 99., "f4"); g = R.dgm_alles()[::2, ::2] / 100
    def eine(k):
        j, i = k; a[j * 500:j * 500 + 500, i * 500:i * 500 + 500] = R.wcs("DOM1", "Coverage1", R.E0 + 2000 * i, R.N1 - 2000 * (j + 1), 2000, 500) / 100
    with ThreadPoolExecutor(3) as p: list(p.map(eine, [(j, i) for j in (2, 3, 4) for i in range(R.NE)]))
    gy, gx = np.gradient(uniform_filter(g, 5), 4.0); return (a - g < .6) & (np.hypot(gx, gy) < .03), g


# ---------------------------------------------------------------- Straßennetz
class Netz:
    def __init__(self):
        d = json.loads((OUT / "roads.json").read_text()); self.namen = d["names"]; self.N = np.array(d["nodes"]).reshape(-1, 2); self.E = d["edges"]
        for e in self.E: e["P"] = np.array(e["p"], float).reshape(-1, 2); e["name"] = self.namen[e["n"]] if e["n"] >= 0 else ""
        self.fahr = [e for e in self.E if e["c"] <= 6 and not e.get("tu")]; self.T = STRtree([LineString(e["P"]) for e in self.fahr])
        self.alle = STRtree([LineString(e["P"]) for e in self.E])
    def auf_strasse(self, x, z, maxc=6, name=None, weit=150):
        """Nächster Punkt auf einer befahrbaren Straße: (x, z, Kurs, Kante, Abstand). In Einbahnstraßen zeigt der Kurs in Fahrtrichtung."""
        p = Point(x, z); best = None
        for i in self.T.query(p, predicate="dwithin", distance=weit):
            e = self.fahr[i]
            if e["c"] > maxc or name and e["name"] != name: continue
            a = self.T.geometries[i].distance(p) + e["c"] * .5
            if best is None or a < best[0]: best = (a, i)
        if not best: return None
        g, e = self.T.geometries[best[1]], self.fahr[best[1]]; s = min(max(g.project(p), min(4, g.length / 2)), g.length - min(4, g.length / 2))
        q = g.interpolate(s); a, b = g.interpolate(max(0, s - 2)), g.interpolate(min(g.length, s + 2)); return q.x, q.y, kurs(b.x - a.x, b.y - a.y), e, g.distance(p)
    def kreuzung(self, *namen):
        """Knoten, an dem sich alle genannten Straßen treffen (Schwerpunkt, wenn es mehrere nahe gibt)."""
        m = None
        for n in namen:
            k = {q for e in self.E if e["name"] == n and e["c"] <= 6 for q in (e["a"], e["b"])}; m = k if m is None else m & k
        if not m: return None
        P = self.N[sorted(m)]; c = P[np.hypot(*(P - np.median(P, axis=0)).T).argmin()]; return float(c[0]), float(c[1])
    def zuege(self, maxc=7):
        E = [dict(P=e["P"], a=e["a"], b=e["b"], c=e["c"], n=e["name"]) for e in self.E if e["c"] <= maxc and not e.get("tu")]; out = []
        for z in R.zuege(E, math.radians(20)):
            P = np.vstack([(E[i]["P"] if v else E[i]["P"][::-1])[(1 if k else 0):] for k, (i, v) in enumerate(z)]); L = {}
            for i, _ in z: L[E[i]["n"]] = L.get(E[i]["n"], 0) + R.laengen(E[i]["P"]).sum()
            out.append((P, max(L, key=L.get), min(E[i]["c"] for i, _ in z)))
        return out

def kurs(dx, dz): return round(math.degrees(math.atan2(dx, -dz)) % 360, 1)

def geraden(N, tol=2.5, n=12):
    """Längste gerade Abschnitte (seitliche Abweichung unter tol)."""
    out = []
    for P, name, c in N.zuege(7):
        s = R.bogen(P); j = 1; i = 0
        while i < len(P) - 1:
            j = max(j, i + 1)
            while j + 1 < len(P):
                Q = P[i:j + 2]; d = Q[-1] - Q[0]; l = math.hypot(*d)
                if np.abs(d[0] * (Q[:, 1] - Q[0, 1]) - d[1] * (Q[:, 0] - Q[0, 0])).max() / max(l, 1) > tol: break
                j += 1
            out.append((float(s[j] - s[i]), P[i], P[j], name, c)); i += 1
    out.sort(key=lambda a: -a[0]); erg = []
    for l in out:                                                      # überlappende Abschnitte überspringen
        g = LineString([l[1], l[2]])
        if all(g.intersection(LineString([q[1], q[2]]).buffer(12)).length < .3 * g.length for q in erg): erg.append(l)
        if len(erg) == n: break
    return erg

def steilen(N, fenster=60, n=10):
    out = []
    for P, name, c in N.zuege(4):
        L = R.bogen(P)[-1]
        if L < fenster or c > 4: continue
        t = np.arange(0, L, 5.0); q = R.auf(P, t)[0]; y = R.gelaende(*q.T); k = int(fenster / 5)
        if len(y) <= k: continue
        st = (y[k:] - y[:-k]) / fenster
        for i in np.argsort(-np.abs(st))[:3]:
            v = np.abs(np.diff(y[i:i + k + 1])).max() / 5
            if v < .25: out.append((abs(float(st[i])), q[i] if st[i] > 0 else q[i + k], q[i + k] if st[i] > 0 else q[i], name, c)); break
    out.sort(key=lambda a: -a[0]); erg = []
    for o in out:
        if all(math.hypot(*(o[1] - e[1])) > 150 for e in erg): erg.append(o)
        if len(erg) == n: break
    return erg

def landebahnen(N, gewaesser, n=5):
    """Lange, ebene, hindernisfreie Streifen (40 m breit) auf Grünland im Umkreis der Elbe."""
    from rasterio.features import rasterize
    from affine import Affine
    from scipy.ndimage import binary_erosion, rotate
    g = 8.0; W, H = int((X1 - X0) / g), int((Z1 - Z0) / g); f, _ = hindernisse(); f = binary_erosion(f, np.ones((2, 2)))
    X, Z = np.meshgrid(X0 + g * (np.arange(W) + .5), Z0 + g * (np.arange(H) + .5)); E, Nn = local_to_utm32(X, Z)
    frei = f[np.clip(((R.N1 - Nn) / 4).astype(int), 0, f.shape[0] - 1), np.clip(((E - R.E0) / 4).astype(int), 0, f.shape[1] - 1)]
    rast = lambda G: rasterize([(q, 1) for q in G if not q.is_empty], (H, W), transform=Affine(g, 0, X0, 0, g, Z0), all_touched=True).astype(bool) if G else np.zeros((H, W), bool)
    wiese = rast([shapely.make_valid(Polygon(a[3], a[4])).buffer(3) for a in R.nutzung() if a[0] == "Landwirtschaft" and a[1].startswith("Grün")])
    rail = json.loads((OUT / "rail.json").read_text())["lines"]
    sperr = rast([w.buffer(6) for w in gewaesser] + [LineString(e["P"]).buffer(7 if e["c"] <= 6 else 4) for e in N.E] + [LineString(np.array(l["p"]).reshape(-1, 3)[:, [0, 2]]).buffer(15) for l in rail])
    nah = distance_transform_edt(~rast([w for w in gewaesser if w.area > 5e5])) * g < 1500; m = frei & wiese & ~sperr & nah
    kand = []; c = np.array([(H - 1) / 2, (W - 1) / 2])
    for w in range(0, 180, 5):
        r = rotate(m.astype("u1"), w, order=0, reshape=True) > 0; q = binary_erosion(r, np.ones((5, 1))); a = math.radians(w); cr = np.array([(r.shape[0] - 1) / 2, (r.shape[1] - 1) / 2]); M = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
        d = np.diff(np.pad(q, ((0, 0), (1, 1))).astype("i1"), axis=1); j0, i0 = np.nonzero(d == 1); j1, i1 = np.nonzero(d == -1); L = (i1 - i0) * g
        for k in np.argsort(-L)[:12]:
            A, B = (np.array([[j0[k], i0[k]], [j1[k], i1[k] - 1]]) - cr) @ M.T + c; kand.append((float(L[k]), np.array([X0 + g * (A[1] + .5), Z0 + g * (A[0] + .5)]), np.array([X0 + g * (B[1] + .5), Z0 + g * (B[0] + .5)])))
    kand.sort(key=lambda k: -k[0]); erg = []
    for k in kand:
        l = LineString(k[1:3])
        if all(l.distance(LineString(e[1:3])) > 250 for e in erg): erg.append(k)
        if len(erg) == n: break
    return erg

if __name__ == "__main__":
    f, g = hindernisse(); print(f.shape, f[1000:].mean())
