"""Straßennetz: OSM-Highways -> public/data/roads.json (Format: docs/DATEN.md).
Enthält auch die Höhenabfrage (DGM1 in 2 m, DOM1 in 1 m), die rail.py mitbenutzt.
Aufruf: python roads.py            Netz bauen
        python roads.py pruefe     fertige Dateien prüfen
        python roads.py dgm        nur DGM-Kacheln laden (rund 1 Minute, danach aus dem Cache)"""
import json, math, sys, time
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from rasterio.io import MemoryFile
from geo import *

NC = CACHE / "netze"
NC.mkdir(parents=True, exist_ok=True)

# ---------------------------------------------------------------- Höhen
E0, N1, NE, NN = 745000, 5758000, 6, 5          # DGM-Block: 6 x 5 Kacheln zu 2 km, 2 m Raster, Nord oben
WCS = ("https://geodatenportal.sachsen-anhalt.de/ows_WCS_ST_{d}?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID={c}"
       "&SUBSET=x,http://www.opengis.net/def/crs/EPSG/0/25832({e0},{e1})&SUBSET=y,http://www.opengis.net/def/crs/EPSG/0/25832({n0},{n1})"
       "&FORMAT=image/tiff&SCALESIZE=x({px}),y({px})")

def wcs(dienst, cov, e0, n0, m, px):
    """Quadrat m x m ab (e0, n0) als int16 in cm; -32768 = kein Wert."""
    f = NC / f"{dienst}_{e0}_{n0}_{m}_{px}.npz"
    if f.exists(): return np.load(f)["a"]
    for k in range(6):
        try:
            r = requests.get(WCS.format(d=dienst, c=cov, e0=e0, e1=e0 + m, n0=n0, n1=n0 + m, px=px),
                             headers={"User-Agent": "geo-tools/1.0"}, timeout=90)
            c = r.content; i = min(x for x in (c.find(b"II*\0"), c.find(b"MM\0*")) if x >= 0)
            with MemoryFile(c[i:]) as mf, mf.open() as d: a = d.read(1).astype("f4")
            a = np.where((a < -50) | (a > 400) | ~np.isfinite(a), -327.68, a)
            a = np.round(a * 100).astype("i2")
            np.savez_compressed(f, a=a); return a
        except Exception as ex: print("WCS", dienst, e0, n0, str(ex)[:90], flush=True); time.sleep(3 + 4 * k)
    raise SystemExit("WCS nicht erreichbar")

_dgm = None
def dgm_alles():
    global _dgm
    if _dgm is None:
        a = np.zeros((NN * 1000, NE * 1000), "i2")
        def eine(k):
            j, i = divmod(k, NE)
            a[j * 1000:j * 1000 + 1000, i * 1000:i * 1000 + 1000] = wcs("DGM1", "ST_DGM1", E0 + 2000 * i, N1 - 2000 * (j + 1), 2000, 1000)
        with ThreadPoolExecutor(3) as p: list(p.map(eine, range(NE * NN)))
        _dgm = a
    return _dgm

def _bilinear(a, u, v):
    u = np.clip(u, 0, a.shape[1] - 1.001); v = np.clip(v, 0, a.shape[0] - 1.001)
    i = u.astype(int); j = v.astype(int); fu = u - i; fv = v - j
    f = lambda y, x: a[y, x].astype("f4") / 100
    return (f(j, i) * (1 - fu) + f(j, i + 1) * fu) * (1 - fv) + (f(j + 1, i) * (1 - fu) + f(j + 1, i + 1) * fu) * fv

def gelaende(x, z):
    """Geländehöhe y (Welt, NHN minus 64) aus DGM1, bilinear."""
    E, N = local_to_utm32(np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)))
    return _bilinear(dgm_alles(), (E - E0) / 2 - .5, (N1 - N) / 2 - .5) - Y0

_dom = {}
def oberflaeche(x, z):
    """Oberfläche y aus DOM1 (nächster Wert); lädt nur die berührten 250-m-Blöcke."""
    E, N = local_to_utm32(np.atleast_1d(np.asarray(x, float)), np.atleast_1d(np.asarray(z, float)))
    ei, ni = np.floor(E).astype(int), np.floor(N).astype(int); out = np.empty(len(E))
    for key in set(zip(ei // 250, ni // 250)):
        if key not in _dom: _dom[key] = wcs("DOM1", "Coverage1", int(key[0]) * 250, int(key[1]) * 250, 250, 250)
        m = (ei // 250 == key[0]) & (ni // 250 == key[1])
        out[m] = _dom[key][249 - ni[m] % 250, ei[m] % 250] / 100
    return out - Y0

if __name__ == "__main__" and sys.argv[1:] == ["dgm"]:
    a = dgm_alles(); print("DGM", a.shape, a.min() / 100, a.max() / 100); sys.exit()

# ---------------------------------------------------------------- OSM-Auszug
WICHTIG = ("highway", "railway", "public_transport", "building", "landuse", "leisure", "amenity", "natural", "waterway", "man_made", "shop",
           "tourism", "historic", "place", "emergency", "bridge", "bridge:support", "seamark:type", "sport", "aeroway", "barrier", "office", "healthcare")
def osm():
    """Kleiner Auszug aus cache/osm.json: {ways:[{id,t,n,xy}], nodes:[{id,t,xy}], rels:[{id,t,aussen,innen}]} in Weltkoordinaten."""
    f = NC / "osm_netze.json"; quelle = CACHE / "osm.json"
    if f.exists() and f.stat().st_mtime > quelle.stat().st_mtime: return json.loads(f.read_text())
    els = json.loads(quelle.read_text())["elements"]
    def xy(g):
        x, z = to_local(np.array([q["lat"] for q in g]), np.array([q["lon"] for q in g]))
        return np.round(np.stack([x, z], 1), 3).tolist()
    d = {"ways": [], "nodes": [], "rels": []}
    for e in els:
        t = e.get("tags") or {}
        if not any(k in t for k in WICHTIG): continue
        if e["type"] == "node": d["nodes"].append({"id": e["id"], "t": t, "xy": xy([e])[0]})
        elif e["type"] == "way" and e.get("geometry"):
            d["ways"].append({"id": e["id"], "t": t, "n": e["nodes"], "xy": xy(e["geometry"])})
        elif e["type"] == "relation" and t.get("type") == "multipolygon":
            teile = {"outer": [], "inner": []}
            for m in e.get("members", []):
                if m.get("geometry") and m.get("role") in teile: teile[m["role"]].append(xy([g for g in m["geometry"] if g]))
            if sum(map(len, teile["outer"])) < 4000: d["rels"].append({"id": e["id"], "t": t, "aussen": teile["outer"], "innen": teile["inner"]})
    f.write_text(json.dumps(d, ensure_ascii=False)); return d

# ---------------------------------------------------------------- Attribute
KL = dict(motorway=0, trunk=0, primary=0, secondary=1, tertiary=2, residential=3, unclassified=3, road=3, living_street=4, pedestrian=5,
          service=6, track=7, cycleway=8, footway=9, path=9, bridleway=9, steps=10)
STD_B = {0: 7.5, 1: 7.0, 2: 6.5, 3: 5.5, 4: 5.0, 5: 5.0, 6: 4.0, 7: 3.0, 8: 2.5, 9: 2.0, 10: 2.0}
STD_V = {0: 50, 1: 50, 2: 50, 3: 30, 4: 7, 5: 7, 6: 20, 7: 25, 8: 20, 9: 6, 10: 4}
BELAG = {**dict.fromkeys("asphalt concrete paved concrete:lanes concrete:plates chipseal metal wood tartan acrylic rubber".split(), 0),
         **dict.fromkeys("cobblestone sett unhewn_cobblestone cobblestone:flattened stone bricks".split(), 1),
         **dict.fromkeys("paving_stones paving_stones:30 paving_stones:20 grass_paver brick tiles".split(), 2),
         **dict.fromkeys("compacted gravel fine_gravel pebblestone ground dirt earth grass sand unpaved mud woodchips clay rock salt dirt/sand".split(), 3)}

def zahl(s):
    try: return float(str(s).split(";")[0].replace(",", ".").replace("m", "").strip())
    except ValueError: return None

def attribute(t):
    """OSM-Tags -> dict mit c, w, n, ln, ow (1, 0, -1), v, s, br, tu, sw (None = offen), lay; None = keine Straße."""
    h = t.get("highway", ""); c = KL.get(h.replace("_link", ""))
    if c is None or t.get("area") == "yes" or t.get("indoor") == "yes" or t.get("access") == "no" and c > 7: return None
    if h == "path" and (t.get("bicycle") == "designated" or t.get("segregated")): c = 8
    if h == "footway" and t.get("bicycle") == "designated": c = 8
    pier = t.get("man_made") == "pier"
    if pier: c = 9                                                     # Stege sind keine Fahrstraßen, sondern kleine Brücken
    ow = 1 if t.get("oneway") in ("yes", "1", "true") or t.get("junction") in ("roundabout", "circular") or h.startswith("motorway") else -1 if t.get("oneway") in ("-1", "reverse") else 0
    if c > 7: ow = 0
    ln = zahl(t.get("lanes", "")) or (1 if ow or c >= 6 else 2)
    ln = int(max(1, min(6, ln)))
    b, sv = zahl(t.get("width", t.get("est_width", ""))), t.get("service", "")
    fest = bool(b and .8 <= b <= 25)
    if not fest:
        b = STD_B[c]
        if c <= 2: b = max(ln * 3.25 + .5, 4.5) if ln != 2 or ow else STD_B[c]
        elif c == 3 and ow: b = 4.5
        elif c == 3 and ln > 2: b = ln * 3
        elif c == 6: b = {"driveway": 3.0, "parking_aisle": 5.5, "alley": 3.5}.get(sv, 4.0)
        elif c == 7: b = {"grade1": 3.2, "grade2": 3.0}.get(t.get("tracktype"), 2.6)
        elif c == 9 and h == "path": b = 1.4
    m = t.get("maxspeed", ""); v = STD_V[c]
    if m.replace(".", "").isdigit(): v = int(float(m))
    elif m in ("DE:urban",): v = 50
    elif m in ("DE:rural",): v = 100
    elif m == "none": v = 130
    elif m in ("walk", "DE:living_street"): v = 7
    elif c <= 3 and t.get("source:maxspeed", t.get("maxspeed:type", "")) == "DE:rural": v = 100
    s = BELAG.get(t.get("surface", "").split(";")[0])
    if s is None: s = 3 if c == 7 and t.get("tracktype") != "grade1" or h == "path" else 2 if c in (5, 9) else 0
    sw = None; g = t.get("sidewalk"); re, li = t.get("sidewalk:right"), t.get("sidewalk:left"); beide = t.get("sidewalk:both")
    if g in ("both", "yes"): sw = 3
    elif g == "right": sw = 1
    elif g == "left": sw = 2
    elif g in ("no", "none", "separate"): sw = 0
    if beide: sw = 3 if beide == "yes" else 0
    elif re or li: sw = (1 if re == "yes" else 0) + (2 if li == "yes" else 0)
    br = int(pier or t.get("bridge", "no") not in ("no", "boardwalk")); tu = int(t.get("tunnel", "no") not in ("no",) or t.get("covered") == "yes" and c <= 9)
    lay = int(zahl(t.get("layer", "")) or (1 if br else -1 if tu else 0))
    if not br and not tu: lay = 0
    return dict(c=c, w=round(b, 1), wf=fest, n=t.get("name") or (t.get("ref", "").split(";")[0] if c <= 2 else "") or "", ln=ln, ow=ow, v=v, s=s, br=br, tu=tu,
                gp=int(t.get("tunnel") == "building_passage" or t.get("covered") == "yes"), sw=sw, lay=lay)

GLEICH = ("c", "w", "wf", "n", "ln", "v", "s", "br", "tu", "gp", "lay")   # müssen beim Zusammenfassen übereinstimmen

def drehen(e):
    e["P"] = e["P"][::-1]; e["a"], e["b"] = e["b"], e["a"]; e["ow"] = -e["ow"]
    if e["sw"] in (1, 2): e["sw"] = 3 - e["sw"]
    return e

# ---------------------------------------------------------------- Geometrie
def laengen(P): return np.hypot(*np.diff(P, axis=0).T)
def bogen(P): return np.concatenate([[0], np.cumsum(laengen(P))])

def dp(P, tol):
    """Douglas-Peucker, iterativ; liefert Maske der bleibenden Punkte."""
    keep = np.zeros(len(P), bool); keep[[0, -1]] = True; st = [(0, len(P) - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2: continue
        d = P[j] - P[i]; q = P[i + 1:j] - P[i]; L = math.hypot(*d[:2])
        a = np.hypot(q[:, 0], q[:, 1]) if L < 1e-6 else np.abs(d[0] * q[:, 1] - d[1] * q[:, 0]) / L
        if L >= 1e-6:   # hinter den Enden zählt der Punktabstand
            u = (q[:, :2] @ d[:2]) / L; a = np.where(u < 0, np.hypot(q[:, 0], q[:, 1]), np.where(u > L, np.hypot(*(P[i + 1:j, :2] - P[j, :2]).T), a))
        k = int(a.argmax())
        if a[k] > tol: keep[i + 1 + k] = True; st += [(i, i + 1 + k), (i + 1 + k, j)]
    return keep

def drehwinkel(P):
    d = np.diff(P, axis=0); w = np.arctan2(d[:, 1], d[:, 0]); k = np.diff(w)
    return np.abs((k + np.pi) % (2 * np.pi) - np.pi)

def glatt(P, fest, r=5.0, h=8.0, schritt=2.5, scharf=math.radians(40)):
    """Kurve durch die Stützpunkte: scharfe Ecken ausrunden (Tangente bis r), sonst Hermite-Kurve mit sehnengewichteten Tangenten.
    fest = Knoten, die exakt bleiben. Liefert Punkte und die Lage der festen Punkte."""
    k = np.concatenate([[0], drehwinkel(P), [0]]); L = laengen(P)
    Q, F, S = [P[0]], [True], [True]                                  # Punkt, fest, Knick (Tangente bricht)
    for i in range(1, len(P) - 1):
        if k[i] > scharf and not fest[i]:
            t = min(.42 * L[i - 1], .42 * L[i], r); u = (P[i - 1] - P[i]) / L[i - 1]; v = (P[i + 1] - P[i]) / L[i]
            A, B = P[i] + u * t, P[i] + v * t
            for q in np.linspace(0, 1, 6): Q.append((1 - q) ** 2 * A + 2 * q * (1 - q) * P[i] + q * q * B); F.append(False); S.append(False)
        else: Q.append(P[i]); F.append(bool(fest[i])); S.append(k[i] > scharf)
    Q.append(P[-1]); F.append(True); S.append(True)
    R, G, K = [Q[0]], [F[0]], [S[0]]
    for i in range(1, len(Q)):                                         # Hilfspunkte: lange Geraden bleiben gerade
        l = math.hypot(*(Q[i] - Q[i - 1]))
        if l > 3 * h:
            for q in (h / l, 1 - h / l): R.append(Q[i - 1] + (Q[i] - Q[i - 1]) * q); G.append(False); K.append(False)
        R.append(Q[i]); G.append(F[i]); K.append(S[i])
    R = np.array(R); l = np.maximum(laengen(R), 1e-6); d = np.diff(R, axis=0) / l[:, None]
    ti = d.copy(); to = d.copy()                                       # Tangente am Anfang / Ende jedes Stücks
    for i in range(1, len(R) - 1):
        if K[i]: continue
        m = (d[i - 1] * l[i] + d[i] * l[i - 1]) / (l[i - 1] + l[i]); m /= max(math.hypot(*m), 1e-6)
        to[i - 1] = m; ti[i] = m
    out, pos = [R[0]], [0]
    for i in range(len(l)):
        ab = max(np.abs(ti[i] - d[i]).max(), np.abs(to[i] - d[i]).max())
        n = max(1, int(math.ceil(l[i] / schritt))) if ab > .01 else 1
        for q in np.arange(1, n) / n:
            q2, q3 = q * q, q ** 3
            out.append((2 * q3 - 3 * q2 + 1) * R[i] + (q3 - 2 * q2 + q) * l[i] * ti[i] + (3 * q2 - 2 * q3) * R[i + 1] + (q3 - q2) * l[i] * to[i])
        out.append(R[i + 1])
        if G[i + 1]: pos.append(len(out) - 1)
    return np.array(out), pos

# ---------------------------------------------------------------- Graph
import shapely
from shapely.geometry import LineString, Polygon, box
from shapely.strtree import STRtree
from scipy.spatial import cKDTree
WELT = box(X0, Z0, X1, Z1)
_neu = [0]
def neue_id(): _neu[0] -= 1; return _neu[0]

def kreuzungen_ergaenzen(W):
    """Gleiche Ebene, Linien kreuzen oder enden aufeinander ohne gemeinsamen Knoten: Knoten einfügen."""
    G = [LineString(w["P"]) for w in W]; T = STRtree(G); ein = defaultdict(list); n = 0
    nutz = defaultdict(int)
    for w in W:
        for q in set(w["ids"]): nutz[q] += 1
    A, B = T.query(G, predicate="intersects")
    for i, j in zip(A, B):
        if i >= j or W[i]["lay"] != W[j]["lay"] or W[i]["br"] != W[j]["br"] or W[i]["tu"] != W[j]["tu"]: continue
        p = shapely.get_coordinates(G[i].intersection(G[j])); gem = [W[i]["P"][k] for k, q in enumerate(W[i]["ids"]) if q in set(W[j]["ids"])]
        for q in p:
            if gem and min(math.hypot(*(q - g)) for g in gem) < .6: continue
            u = neue_id(); ein[i].append((G[i].project(shapely.Point(q)), u, q)); ein[j].append((G[j].project(shapely.Point(q)), u, q)); n += 1
    for i, w in enumerate(W):                                          # lose Enden dicht neben einer anderen Linie
        for k in (0, -1):
            if nutz[w["ids"][k]] > 1: continue
            q = shapely.Point(w["P"][k])
            for j in T.query(q, predicate="dwithin", distance=.6):
                if j == i or W[j]["lay"] != w["lay"] or W[j]["tu"] != w["tu"]: continue
                s = G[j].project(q); s0 = bogen(W[j]["P"])
                if np.abs(s0 - s).min() < .5: continue                 # erledigt das Zusammenlegen naher Knoten
                ein[j].append((s, w["ids"][k], w["P"][k])); n += 1; break
    for i, l in ein.items():
        w = W[i]; s0 = bogen(w["P"]); alle = [(s, q, tuple(p)) for s, q, p in zip(s0, w["ids"], w["P"])] + [(s, q, tuple(p)) for s, q, p in l]
        alle.sort(key=lambda a: a[0]); w["ids"] = [a[1] for a in alle]; w["P"] = np.array([a[2] for a in alle])
    return n, set(q for l in ein.values() for _, q, _ in l)

def kanten_bauen(W, extra):
    """Wege an jeder Kreuzung teilen und am Weltrand abschneiden."""
    nutz = defaultdict(int)
    for w in W:
        for q in w["ids"]: nutz[q] += 1
    E, X, rand = [], {}, set()
    for w in W:
        ids, P = w["ids"], w["P"]; at = {k: v for k, v in w.items() if k not in ("ids", "P")}
        br = [0] + [k for k in range(1, len(ids) - 1) if nutz[ids[k]] > 1 or ids[k] in extra] + [len(ids) - 1]
        for i, j in zip(br, br[1:]):
            Q = P[i:j + 1]
            inn = (np.abs(Q[:, 0]) <= X1) & (Q[:, 1] >= Z0) & (Q[:, 1] <= Z1)
            if inn.all(): E.append(dict(at, a=ids[i], b=ids[j], P=Q)); X[ids[i]] = Q[0]; X[ids[j]] = Q[-1]; continue
            if len(Q) < 2: continue
            g = LineString(Q).intersection(WELT)
            for t in shapely.get_parts(g):
                if t.geom_type != "LineString" or t.length < 1: continue
                R = np.array(t.coords); en = []
                for r, o, k in ((R[0], Q[0], ids[i]), (R[-1], Q[-1], ids[j])):
                    if math.hypot(*(r - o)) < 1e-6: en.append(k)
                    else: k = neue_id(); en.append(k); rand.add(k)
                    X[en[-1]] = r
                E.append(dict(at, a=en[0], b=en[1], P=R))
    return E, X, rand

def knoten_verschmelzen(E, X, tol=.5):
    """Knoten näher als tol zusammenlegen (nur passende Ebenen)."""
    eb = defaultdict(set)
    for e in E: eb[e["a"]].add(e["lay"]); eb[e["b"]].add(e["lay"])
    ids = list(X); T = cKDTree(np.array([X[i] for i in ids])); vater = {i: i for i in ids}
    def f(i):
        while vater[i] != i: vater[i] = vater[vater[i]]; i = vater[i]
        return i
    n = 0
    for i, j in T.query_pairs(tol):
        a, b = f(ids[i]), f(ids[j])
        if a != b and eb[ids[i]] & eb[ids[j]]: vater[b] = a; n += 1
    for e in E:
        for k, i in (("a", 0), ("b", -1)):
            r = f(e[k])
            if r != e[k]: e[k] = r; e["P"] = e["P"].copy(); e["P"][i] = X[r]
    return n

def saeubern(E, rand, stub=3.0):
    """Nullkanten, doppelte Kanten und lose Stummel unter 3 m entfernen."""
    weg = 0
    for _ in range(3):
        gr = defaultdict(int); seen = {}; N = []
        for e in E: gr[e["a"]] += 1; gr[e["b"]] += 1
        for e in E:
            L = laengen(e["P"]).sum(); key = (min(e["a"], e["b"]), max(e["a"], e["b"]), round(L, 1), e["lay"])
            if e["a"] == e["b"] and L < 3 or key in seen or L < stub and (gr[e["a"]] == 1 and e["a"] not in rand or gr[e["b"]] == 1 and e["b"] not in rand): weg += 1; continue
            seen[key] = 1; N.append(e)
        if len(N) == len(E): break
        E = N
    return E, weg

def ketten(E):
    """Gleichartige Kanten an Knoten vom Grad 2 zu einer Kante zusammenfassen."""
    an = defaultdict(list)
    for i, e in enumerate(E): an[e["a"]].append(i); an[e["b"]].append(i)
    tot = set()
    for k, l in an.items():
        if len(l) != 2 or l[0] == l[1]: continue
        i, j = l; e, f = E[i], E[j]
        if any(e[q] != f[q] for q in GLEICH): continue
        if e["b"] != k: drehen(e)
        if f["a"] != k: drehen(f)
        if e["b"] != k or f["a"] != k or e["a"] == f["b"] and False or e["ow"] != f["ow"] or e["sw"] != f["sw"]: continue
        e["P"] = np.vstack([e["P"], f["P"][1:]]); e["b"] = f["b"]; tot.add(j)
        an[f["b"]] = [i if q == j else q for q in an[f["b"]]]
    for e in E:
        if e["ow"] < 0: drehen(e)
    return [e for i, e in enumerate(E) if i not in tot]

def zuege(E, maxw=math.radians(40)):
    """Kanten zu durchlaufenden Zügen verbinden (geradeste Fortsetzung). Liefert Listen von (Kante, vorwärts)."""
    en = defaultdict(list)
    for i, e in enumerate(E):
        P = e["P"]; s = bogen(P)
        for k, ende in ((e["a"], 0), (e["b"], 1)):
            q = min(6, s[-1]); t = q if ende == 0 else s[-1] - q
            r = np.array([np.interp(t, s, P[:, 0]), np.interp(t, s, P[:, 1])]) - P[-1 if ende else 0]
            en[k].append((i, ende, math.atan2(r[1], r[0])))
    paar = {}
    for k, l in en.items():
        c = []
        for x in range(len(l)):
            for y in range(x + 1, len(l)):
                if l[x][:1] == l[y][:1] and len(l) > 2: continue
                w = abs((l[x][2] - l[y][2]) % (2 * math.pi) - math.pi)
                if w < maxw:
                    a, b = E[l[x][0]], E[l[y][0]]
                    c.append((w + .12 * abs(a["c"] - b["c"]) + (.25 if a["n"] != b["n"] else 0), x, y))
        frei = set(range(len(l)))
        for _, x, y in sorted(c):
            if x in frei and y in frei: frei -= {x, y}; paar[l[x][:2]] = l[y][:2]; paar[l[y][:2]] = l[x][:2]
    off, Z = set(range(len(E))), []
    def lauf(i, raus):
        z = []
        while i in off:
            off.discard(i); z.append((i, raus == 1)); nx = paar.get((i, raus))
            if nx is None: break
            i, raus = nx[0], 1 - nx[1]
        return z
    starts = [(i, 1 - en_) for i in range(len(E)) for en_ in (0, 1) if (i, en_) not in paar]
    for i, r in starts:
        if i in off: Z.append(lauf(i, r))
    while off: Z.append(lauf(next(iter(off)), 1))
    return Z

def glaetten(E, tol=.15):
    for z in zuege(E):
        Ps = [E[i]["P"] if vor else E[i]["P"][::-1] for i, vor in z]
        kn = [E[i]["a"] if vor else E[i]["b"] for i, vor in z]; e_ = E[z[-1][0]]; kn.append(e_["b"] if z[-1][1] else e_["a"])
        P, fest = [Ps[0][0]], [True]
        for Q in Ps:
            for k, q in enumerate(Q[1:]):
                last = k == len(Q) - 2
                if math.hypot(*(q - P[-1])) < 1e-3 and not last: continue
                if math.hypot(*(q - P[-1])) < 1e-3: q = q + 1e-3
                P.append(q); fest.append(last)
        P = np.array(P); c = min(E[i]["c"] for i, _ in z); r = 6.0 if c <= 3 else 4.0 if c <= 7 else 1.5
        ring = kn[0] == kn[-1] and len(P) > 4                         # geschlossener Zug: überlappend glätten
        v = 3 if ring else 0
        if ring: P = np.vstack([P[-1 - v:-1], P, P[1:1 + v]]); fest = [False] * v + fest + [False] * v
        Q, pos = glatt(P, fest, r)
        if ring: pos = pos[1:-1]
        assert len(pos) == len(z) + 1, (len(pos), len(z))
        for (i, vor), p, q in zip(z, pos, pos[1:]):
            T = Q[p:q + 1]; T = T[dp(T, tol)]
            E[i]["P"] = T if vor else T[::-1]

# ---------------------------------------------------------------- Umfeld: Gebäude, Ortslage, Gehwege
def flaechen(d, test):
    """Polygone aller Wege und Multipolygone, deren Tags test erfüllen."""
    out = []
    for w in d["ways"]:
        if len(w["xy"]) > 3 and w["xy"][0] == w["xy"][-1] and test(w["t"]): out.append(Polygon(w["xy"]))
    for r in d["rels"]:
        if test(r["t"]):
            l = [LineString(q) for q in r["aussen"] if len(q) > 1]
            out += list(shapely.get_parts(shapely.polygonize([shapely.union_all(l)]))) if l else []
    return [p if p.is_valid else p.buffer(0) for p in out if p.area > 1]

ALKIS = "https://www.geodatenportal.sachsen-anhalt.de/wss/service/ST_LVermGeo_ALKIS_WFS_OpenData/guest"
def nutzung():
    """Tatsächliche Nutzung aus ALKIS (dl-de/by-2-0): [[nutzart, bez, name, [[x, z], ...], [Löcher]], ...] in Weltkoordinaten."""
    f = NC / "nutzung.json"
    if f.exists(): return json.loads(f.read_text())
    from lxml import etree
    lok = lambda e: etree.QName(e).localname if isinstance(e.tag, str) else ""
    def kachel(k):
        e0, n0 = E0 + 1000 * (k % (2 * NE)), N1 - 1000 * (k // (2 * NE) + 1)
        for v in range(5):
            try:
                r = requests.get(ALKIS, params=dict(SERVICE="WFS", VERSION="2.0.0", REQUEST="GetFeature", TYPENAMES="ave:Nutzung", SRSNAME="urn:ogc:def:crs:EPSG::25832",
                    BBOX=f"{e0},{n0},{e0 + 1000},{n0 + 1000},urn:ogc:def:crs:EPSG::25832"), headers={"User-Agent": "geo-tools/1.0"}, timeout=90); r.raise_for_status(); x = etree.fromstring(r.content); break
            except Exception as ex: print("ALKIS", e0, n0, str(ex)[:80], flush=True); time.sleep(3 + 3 * v)
        else: raise SystemExit("ALKIS nicht erreichbar")
        out = {}
        for m in (q for q in x.iter() if lok(q) == "Nutzung"):
            t = {lok(q): q.text for q in m.iter() if lok(q) in ("oid", "nutzart", "bez", "name")}
            for i, p in enumerate(q for q in m.iter() if lok(q) == "Polygon"):
                ringe = []
                for q in p.iter():
                    if lok(q) == "posList": c = np.array(q.text.split(), float).reshape(-1, 2); X, Z = utm32_to_local(c[:, 0], c[:, 1]); ringe.append(np.round(np.stack([X, Z], 1), 2).tolist())
                if ringe: out[t.get("oid"), i] = [t.get("nutzart", ""), t.get("bez") or "", t.get("name") or "", ringe[0], ringe[1:]]
        return out
    alle = {}
    with ThreadPoolExecutor(3) as p:
        for o in p.map(kachel, range(4 * NE * NN)): alle.update(o)
    f.write_text(json.dumps(list(alle.values()), ensure_ascii=False)); return list(alle.values())

def strassenraum(E, weit=22.0):
    """Setzt e['li'], e['re'] = Abstand der Straßenachse zum Rand des Straßenflurstücks (Median) aus ALKIS; fehlt, wo die Achse nicht darin liegt."""
    F = [Polygon(a[3], a[4]) for a in nutzung() if a[0] in ("Straßenverkehr", "Platz", "Weg") and len(a[3]) > 3]; T = STRtree([shapely.make_valid(p) for p in F]); G = T.geometries
    A, B, K = [], [], []
    for i, e in enumerate(E):
        if e["c"] > 7 or e["br"] or e["tu"]: continue
        L = bogen(e["P"])[-1]; q, r, _ = stuetz(e["P"], 7.0, min(9.0, L * .4)); A.append(q - r * weit); B.append(q + r * weit); K += [i] * len(q)
    A, B, K = np.vstack(A), np.vstack(B), np.array(K); S = shapely.linestrings(np.stack([A, B], 1)); i, j = T.query(S, predicate="intersects"); iv = defaultdict(list)
    for k, g in zip(i, shapely.intersection(S[i], G[j])):
        for t in shapely.get_parts(g):
            c = shapely.get_coordinates(t)
            if len(c) > 1: u = np.hypot(*(c[[0, -1]] - A[k]).T) - weit; iv[k].append((u.min(), u.max()))
    M = defaultdict(list)
    for k in range(len(K)):
        lo = hi = 0; l = sorted(iv.get(k, [])); da = any(a <= .3 and b >= -.3 for a, b in l)
        for _ in range(2):
            for a, b in l:
                if a <= hi + .3 and b > hi: hi = b
            for a, b in reversed(l):
                if b >= lo - .3 and a < lo: lo = a
        M[K[k]].append((-lo, hi) if da else (np.nan, np.nan))
    for i, v in M.items():
        v = np.array(v); g = np.isfinite(v[:, 0])
        if g.mean() > .5: E[i]["li"], E[i]["re"] = np.median(v[g], axis=0)

def fahrbahn(e, orts):
    """Fahrbahnbreite aus dem Straßenraum: Gehwege und Seitenstreifen abziehen, auf übliche Maße begrenzen."""
    if "li" not in e or e["wf"]: return
    g = e["li"] + e["re"]; c = e["c"]; sym = 2 * min(e["li"], e["re"])
    if c == 5: e["w"] = round(float(np.clip(min(g - .6, sym + 2), 3.0, 10)), 1); return
    if c in (6, 7):
        if g > 1.5: e["w"] = round(float(np.clip(g - .3, 2.4, e["w"])), 1)
        return
    lo, hi = {0: (6.5, 9.0), 1: (6.0, 8.5), 2: (5.5, 8.0), 3: (3.5, 8.0), 4: (3.0, 7.0)}[c]
    if e["ow"]: lo, hi = 3.5, hi - (1.5 if c <= 2 else 1)
    if e["ln"] >= 3: lo = max(lo, e["ln"] * 3.0); hi = max(hi, e["ln"] * 3.4)
    if e["ln"] == 2 and e["ow"]: lo, hi = 6.0, 8.0
    weg = 2 * float(np.clip(.2 * g, 1.2, 2.5)) if orts and c <= 3 else .8 if c == 4 else 2 * float(np.clip(.15 * g, .5, 3))
    std = max({0: 7.5, 1: 7.0, 2: 6.5, 3: 6.3 if orts else 5.0, 4: 5.5}[c], lo) if not e["ow"] else max(lo, hi - 1)
    if not orts and c <= 3 and e["ln"] < 3: hi = std                  # außerorts besteht der Rest aus Bankett und Graben
    hi -= min(1, max(0, g - weg - hi) / 4) * max(0, hi - std)          # sehr breites Flurstück: Grünstreifen, Regelbreite annehmen
    e["w"] = round(float(np.clip(min(g - weg, sym + 1.5), min(lo, max(3, g - .5)), hi)), 1)

def stuetz(P, ab=4.0, rand=3.0):
    """Punkte alle ab Meter mit Normalen (nach rechts, z zeigt nach Süden)."""
    s = bogen(P); L = s[-1]; n = max(1, int(L // ab)); t = np.linspace(min(rand, L / 2), max(L - rand, L / 2), n)
    i = np.clip(np.searchsorted(s, t, side="right") - 1, 0, len(P) - 2); d = P[i + 1] - P[i]; l = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)
    q = P[i] + d * ((t - s[i]) / l)[:, None]; d = d / l[:, None]
    return q, np.stack([-d[:, 1], d[:, 0]], 1), d                      # x Ost, z Süd: rechts von (dx,dz) ist (-dz,dx)

def umfeld(E, d):
    H = flaechen(d, lambda t: t.get("building", "no") not in ("no", "roof") and t.get("location") != "underground"); TH = STRtree(H)
    O = flaechen(d, lambda t: t.get("landuse") in ("residential", "commercial", "retail", "industrial", "institutional", "education")); TO = STRtree(O)
    wege = [e for e in E if e["c"] in (8, 9) and not e["tu"]]; TW = STRtree([LineString(e["P"]) for e in wege]); WG = TW.geometries
    st = defaultdict(int); strassenraum(E)
    for e in E:
        q, r, u = stuetz(e["P"]); pq = shapely.points(q)
        orts = len(np.unique(TO.query(pq, predicate="within")[0])) / len(q) > .4; e["ort"] = int(orts)
        if e["tu"] or e["br"] and e["c"] > 3: e["sw"] = 0 if e["sw"] is None or e["tu"] else e["sw"]; continue
        fahrbahn(e, orts)
        if e["c"] <= 7:                                                # Breite an die Häuserflucht anpassen
            f = np.full(len(q), 99.); iq, _ = TH.query_nearest(pq, max_distance=12, all_matches=False), None
            f[iq[0]] = shapely.distance(pq[iq[0]], TH.geometries[iq[1]])
            eng = np.percentile(f, 10); mitte = np.median(f)
            if e["c"] == 5 and not e["wf"] and "li" not in e: e["w"] = round(float(np.clip(1.5 * mitte, 3.5, 8)), 1)
            if e["w"] > 2 * eng - .4 and eng > .6: e["w"] = round(float(max(2.4, 2 * eng - .4)), 1); st["schmaler"] += 1
        if e["sw"] is None:
            e["sw"] = 0
            if e["c"] <= 3 and orts and not e["br"]:
                for seite, bit in ((1, 1), (-1, 2)):
                    a = q + r * seite * (e["w"] / 2 + 1.0); frei = 1 - len(np.unique(TH.query(shapely.points(a), predicate="within")[0])) / len(q)
                    b = q + r * seite * (e["w"] / 2 + 2.5); i, j = TW.query(shapely.points(b), predicate="dwithin", distance=4.0); par = set()
                    for x, y in zip(i, j):
                        P = wege[y]["P"]; m = P[-1] - P[0]; g = WG[y]; s = g.project(pq[x]); g0, g1 = g.interpolate(max(0, s - 2)), g.interpolate(min(g.length, s + 2))
                        v = np.array([g1.x - g0.x, g1.y - g0.y]); l = math.hypot(*v)
                        if l > .5 and abs(v @ u[x]) / l > .9: par.add(int(x))
                    platz = "li" not in e or e["re" if bit == 1 else "li"] - e["w"] / 2 > .8   # im Straßenflurstück ist Raum für einen Gehweg
                    if frei > .85 and platz and len(par) / len(q) < .5: e["sw"] += bit
            elif e["br"] and e["c"] <= 2: e["sw"] = 3
    for c in range(8): b = [(e["w"], bogen(e["P"])[-1], "li" in e) for e in E if e["c"] == c and not e["br"]]; print("  Breite c%d Median %.1f, 10/90 %%: %s, ALKIS %.0f %%" % (c, np.median([q[0] for q in b]), np.percentile([q[0] for q in b], [10, 90]).round(1), 100 * np.mean([q[2] for q in b])))
    print("Umfeld:", len(H), "Gebäude,", dict(st))
    return TH

# ---------------------------------------------------------------- Brücken und Tunnel
def auf(P, t):
    """Punkte und Rechts-Normalen bei Bogenlänge t."""
    s = bogen(P); t = np.clip(np.atleast_1d(t), 0, s[-1]); i = np.clip(np.searchsorted(s, t, side="right") - 1, 0, len(P) - 2)
    d = P[i + 1] - P[i]; l = np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-6)[:, None]; d = d / l
    return P[i] + d * (t - s[i])[:, None], np.stack([-d[:, 1], d[:, 0]], 1)

def deck_dom(P, t, w):
    """Untere Hülle des Oberflächenmodells quer zur Fahrbahn (Autos, Geländer, Bögen fallen heraus)."""
    q, r = auf(P, t); o = np.linspace(-1, 1, 5) * max(.3, w / 2 - .7)
    a = np.stack([oberflaeche(*(q + r * k).T) for k in o]); return np.percentile(a, 30, axis=0)

def teilen(E, X, i, s, vorn):
    """Kante i bei Abstand s vom Anfang (vorn) bzw. Ende teilen; das nahe Stück wird neue Kante. Liefert (Index neu, Knoten)."""
    e = E[i]; P = e["P"]; b = bogen(P); t = s if vorn else b[-1] - s; q, _ = auf(P, t); k = neue_id(); X[k] = q[0]; m = b < t - .05; n = b > t + .05
    A, B = np.vstack([P[m], q]), np.vstack([q, P[n]]); neu = dict(e)
    if vorn: neu.update(P=A, b=k); e.update(P=B, a=k)
    else: neu.update(P=B, a=k); e.update(P=A, b=k)
    E.append(neu); return len(E) - 1, k

def bruecken(E, X):
    """Brückenenden bis zum tragenden Gelände verlängern, dann Deckhöhen y je Punkt."""
    an = defaultdict(list)
    for i, e in enumerate(E): an[e["a"]].append(i); an[e["b"]].append(i)
    n0 = len(E); verl = 0; ber = []
    for i in range(n0):
        if not E[i]["br"]: continue
        for ende in ("a", "b"):
            k = E[i][ende]; nb = [j for j in an[k] if j != i]
            if any(E[j]["br"] for j in nb): continue
            P = E[i]["P"] if ende == "a" else E[i]["P"][::-1]; r = P[0] - auf(P, min(6, bogen(P)[-1]))[0][0]; best = None
            for j in nb:
                e = E[j]
                if e["a"] == e["b"]: continue
                Q = e["P"] if e["a"] == k else e["P"][::-1]; v = auf(Q, min(6, bogen(Q)[-1]))[0][0] - Q[0]
                w = math.acos(np.clip(v @ r / (math.hypot(*v) * math.hypot(*r) + 1e-9), -1, 1))
                if w < math.radians(40) and (best is None or w < best[0]): best = (w, j, Q)
            if not best: continue
            _, j, Q = best; L = bogen(Q)[-1]; t = np.arange(0, min(L, 34), 1.0)
            if len(t) < 4: continue
            g, o = gelaende(*auf(Q, t)[0].T), deck_dom(Q, t, E[j]["w"]); ok = np.abs(o - g) < .35
            if not ok.any(): ok = np.abs(np.gradient(g)) < .12           # Bäume darüber: Geländekante suchen
            z = next((x for x in range(len(t)) if ok[x:x + 4].all()), None)
            if z is None or z == 0: continue
            if t[z] > L - 3: ber.append((i, ende, "Zufahrt zu kurz")); continue
            m, kn = teilen(E, X, j, float(t[z]), E[j]["a"] == k); E[m].update(br=1, lay=E[i]["lay"], sw=E[i]["sw"], tu=0); verl += 1
            an[k] = [m if q == j else q for q in an[k]]; an[kn] = [m, j]
    # Knotenhöhen: Landknoten = Gelände, reine Brückenknoten = Oberflächenmodell bzw. Verlauf der Kette
    Y = {}
    def innen(k): return all(E[j]["br"] for j in an[k]) and len(an[k]) > 1
    for i, e in enumerate(E):
        for k in ("a", "b"):
            if e["br"] and e[k] not in Y and not innen(e[k]):
                Y[e[k]] = float(gelaende(*X[e[k]])[0])
                if len(an[e[k]]) == 1 and k in "ab": Y[e[k]] = float(max(Y[e[k]], np.percentile(deck_dom(e["P"], [0 if k == "a" else 1e9], e["w"]), 30)))   # freies Ende: Steg
    offen = {i for i, e in enumerate(E) if e["br"]}
    for e in (E[i] for i in offen):                                    # genug Stützpunkte für einen runden Verlauf
        s = bogen(e["P"]); L = s[-1]
        if L > 12: t = np.unique(np.concatenate([s, np.linspace(0, L, int(L // 6) + 1)])); t = t[np.concatenate([[True], np.diff(t) > .4])]; t[-1] = L; e["P"] = auf(e["P"], t)[0]
    for i in list(offen):
        for k in (E[i]["a"], E[i]["b"]):
            if k not in Y and len(an[k]) > 2:                          # Verzweigung auf der Brücke
                p = X[k]; a = oberflaeche(p[0] + np.array([0, .8, -.8, 0, 0]), p[1] + np.array([0, 0, 0, .8, -.8])); Y[k] = float(np.percentile(a, 30))
    while offen:
        i = next((j for j in offen if E[j]["a"] in Y or E[j]["b"] in Y), None)
        if i is None: i = next(iter(offen)); Y[E[i]["a"]] = float(gelaende(*X[E[i]["a"]])[0])
        k = E[i]["a"] if E[i]["a"] in Y else E[i]["b"]; k0 = k; kette = []
        while True:
            offen.discard(i); vor = E[i]["a"] == k; kette.append((i, vor)); k = E[i]["b"] if vor else E[i]["a"]
            if k in Y: break
            nx = [j for j in an[k] if j in offen]
            if not nx: Y[k] = float(gelaende(*X[k])[0]); break
            i = nx[0]
        P = np.vstack([E[j]["P"] if v else E[j]["P"][::-1] for j, v in kette]); s = bogen(P); L = max(s[-1], .1); w = E[kette[0][0]]["w"]
        lin = lambda t: Y[k0] + (Y[k] - Y[k0]) * t / L
        q = lambda t: np.zeros_like(t); anteil = 0
        if L > 8:
            t = np.arange(1, L - .5, 1.0); d = deck_dom(P, t, w) - lin(t); g = (d > -1.5) & (d < .7 + .02 * L); anteil = g.mean()
            if anteil > .35 and g.sum() > 5:
                u = 2 * t / L - 1; ba = lambda u, n: np.stack([(1 - u * u) * u ** m for m in range(n)], 1); n = 1 if L < 40 else 3 if L < 150 else 5
                G = np.ones(len(t)) * g
                for _ in range(25):                                    # robuste Ausgleichung, Ausreißer nach oben (Autos) zählen weniger
                    c = np.linalg.lstsq(ba(u, n) * G[:, None], d * G, rcond=None)[0]; r = d - ba(u, n) @ c
                    G = g / np.sqrt(np.maximum(np.abs(r), .03) * np.where(r > 0, 3, 1))
                q = lambda t, c=c, n=n: ba(2 * t / L - 1, n) @ c
        y = lin(s) + q(s); g = gelaende(*P.T); o = 0
        if L <= 40: y = np.maximum(y, lin(s) - .3)
        y = np.maximum(y, g)
        for j, v in kette:
            m = len(E[j]["P"]); yy = y[o:o + m]; o += m; E[j]["y"] = yy if v else yy[::-1]
            for kk, p in ((E[j]["a"], 0), (E[j]["b"], -1)): Y.setdefault(kk, float(E[j]["y"][p]))
        ber.append((L, w, E[kette[0][0]]["n"], E[kette[0][0]]["c"], P[0].round(), round(Y[k0], 1), round(Y[k], 1), round(float(y.max()), 1), round(float(np.max(y - g)), 1), round(float(np.min(y - g)), 1), round(float(anteil), 2)))
    # Tunnel: nur wo das Gelände wirklich darüber liegt, gibt es eine Sohlhöhe
    for e in E:
        if not e["tu"]: continue
        P = e["P"]; s = bogen(P); g0, g1 = gelaende(*P[[0, -1]].T); t = np.linspace(0, s[-1], max(3, int(s[-1] // 2)))
        if (gelaende(*auf(P, t)[0].T) - (g0 + (g1 - g0) * t / s[-1])).max() > 1.0: e["y"] = g0 + (g1 - g0) * s / s[-1]
    print("Brücken: Enden verlängert", verl)
    return ber

# ---------------------------------------------------------------- Ablauf
def netz(d):
    W = []
    for w in d["ways"]:
        if "highway" not in w["t"]: continue
        a = attribute(w["t"])
        if not a: continue
        P = np.array(w["xy"]); ids = list(w["n"]); m = np.concatenate([[True], np.hypot(*np.diff(P, axis=0).T) > 1e-3])
        if P[:, 0].max() < X0 or P[:, 0].min() > X1 or P[:, 1].max() < Z0 or P[:, 1].min() > Z1: continue
        if m.sum() < 2: continue
        W.append(dict(a, ids=[q for q, k in zip(ids, m) if k], P=P[m]))
    n, extra = kreuzungen_ergaenzen(W); E, X, rand = kanten_bauen(W, extra)
    print(len(W), "Wege,", n, "Kreuzungen ergänzt,", len(E), "Kanten")
    v = knoten_verschmelzen(E, X); E, weg = saeubern(E, rand); E = ketten(E); E, weg2 = saeubern(E, rand); print("verschmolzen", v, "entfernt", weg + weg2, "nach Zusammenfassen", len(E))
    glaetten(E); return E, X, rand

def schreiben(E, X):
    namen, ni, kn, ki, out = [], {}, [], {}, []
    f = lambda a: [int(v) if v == int(v) else v for v in np.round(np.asarray(a, float), 1).ravel().tolist()]
    def knoten(k):
        if k not in ki: ki[k] = len(ki); kn.extend(f(X[k]))
        return ki[k]
    E.sort(key=lambda e: (e["c"], e["n"]))
    for e in E:
        P = np.clip(e["P"], [X0, Z0], [X1, Z1]).copy(); P[0], P[-1] = X[e["a"]], X[e["b"]]
        if e["n"] and e["n"] not in ni: ni[e["n"]] = len(namen); namen.append(e["n"])
        o = dict(a=knoten(e["a"]), b=knoten(e["b"]), p=f(P), w=e["w"], c=e["c"], n=ni.get(e["n"], -1), ln=e["ln"], ow=int(e["ow"] > 0), v=e["v"], s=e["s"])
        if e["br"]: o["br"] = 1
        if e["tu"]: o["tu"] = 1
        if "y" in e: o["y"] = np.round(e["y"], 2).tolist()
        o["sw"] = e["sw"] or 0; out.append(o)
    OUT.mkdir(parents=True, exist_ok=True); z = OUT / "roads.tmp"
    z.write_text(json.dumps(dict(names=namen, nodes=kn, edges=out), ensure_ascii=False, separators=(",", ":"))); z.rename(OUT / "roads.json")
    print("roads.json", (OUT / "roads.json").stat().st_size, "Bytes,", len(out), "Kanten,", len(kn) // 2, "Knoten,", len(namen), "Namen,", sum(len(o["p"]) for o in out) // 2, "Punkte")

def main(d=None):
    t = time.time(); d = d or osm(); E, X, rand = netz(d); ber = bruecken(E, X); umfeld(E, d); schreiben(E, X)
    for b in sorted([b for b in ber if len(b) > 3], key=lambda b: -b[0])[:60]: print("  Brücke L=%.0f w=%.1f %s c%d %s Enden %s/%s max %s über Grund %s min %s DOM %s" % b)
    for b in ber:
        if len(b) == 3: print("  ", b)
    print("fertig in %.0f s" % (time.time() - t))

def pruefen():
    """Fertige Dateien prüfen: Verweise, Zusammenhang, Knicke an Brückenenden, Durchfahrtshöhen."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    R = json.loads((OUT / "roads.json").read_text()); N = np.array(R["nodes"]).reshape(-1, 2); E = R["edges"]
    for i, e in enumerate(E):
        e["P"] = np.array(e["p"], float).reshape(-1, 2); assert (e["P"][0] == N[e["a"]]).all() and (e["P"][-1] == N[e["b"]]).all() and len(e["P"]) > 1, i
        assert "y" not in e or len(e["y"]) == len(e["P"]), i
        assert not e.get("br") or "y" in e, i
    L = np.array([laengen(e["P"]).sum() for e in E]); c = np.array([e["c"] for e in E])
    for name, m in (("alle", c < 11), ("befahrbar (c<=6)", c <= 6)):
        I = np.flatnonzero(m); n, l = connected_components(coo_matrix((np.ones(len(I)), ([E[i]["a"] for i in I], [E[i]["b"] for i in I])), (len(N), len(N))), False)
        g = np.zeros(n); np.add.at(g, l[[E[i]["a"] for i in I]], L[I]); print(name, "%.1f km," % (g.sum() / 1000), (g > 0).sum(), "Teilnetze, größtes %.1f %%" % (100 * g.max() / g.sum()))
    print("km je Klasse", {int(k): round(float(L[c == k].sum()) / 1000, 1) for k in np.unique(c)}, "kürzeste Kante %.2f" % L.min(), "Kanten < 1 m", int((L < 1).sum()))
    w = np.concatenate([drehwinkel(e["P"]) for e in E if e["c"] <= 3 and len(e["P"]) > 2]); print("Knicke c<=3: 99%% unter %.0f Grad, über 30 Grad: %d" % (np.degrees(np.percentile(w, 99)), (w > math.radians(30)).sum()))
    d = cKDTree(N).query_pairs(.5); print("Knotenpaare unter 0,5 m:", len(d)); grad = np.bincount([e[k] for e in E for k in "ab"])
    kb = defaultdict(list)
    for e in E:
        for k, p in (("a", 0), ("b", -1)): kb[e[k]].append(e["y"][p] if e.get("br") else None)
    st = [(round(abs(next(v for v in l if v is not None) - float(gelaende(*N[k])[0])), 2), N[k].tolist()) for k, l in kb.items() if None in l and any(v is not None for v in l)]
    print("Stufe Brückenende/Gelände max", sorted(st, reverse=True)[:3]); print("Sprung zwischen Brückenkanten max %.2f" % max(max(v) - min(v) for l in kb.values() for v in [[x for x in l if x is not None]] if len(v) > 1))
    # lichte Höhen: Brücken über Straßen und Gleisen
    linien = [("Straße %s c%d" % (R["names"][e["n"]] if e["n"] >= 0 else "", e["c"]), e["P"], e.get("y")) for e in E if e["c"] <= 8 and (not e.get("tu") or "y" in e)]
    if (OUT / "rail.json").exists():
        for l in json.loads((OUT / "rail.json").read_text())["lines"]: q = np.array(l["p"]).reshape(-1, 3); linien.append(("Gleis " + l["n"], q[:, [0, 2]], q[:, 1].tolist()))
    G = [LineString(p) for _, p, _ in linien]; T = STRtree(G); h = lambda i, q: np.interp(G[i].project(q), bogen(linien[i][1]), linien[i][2]) if linien[i][2] else float(gelaende(q.x, q.y)[0]); eng = []; alle = []
    A, B = T.query(G, predicate="crosses")
    for i, j in zip(A, B):
        if i < j:
            for q in shapely.get_parts(G[i].intersection(G[j])):
                if q.geom_type == "Point":
                    a, b = h(i, q), h(j, q); alle.append(abs(a - b))
                    if .6 < abs(a - b) < 4.6: eng.append((round(abs(a - b), 1), linien[i][0], linien[j][0], round(q.x), round(q.y)))
    alle = np.array(alle); print("Kreuzungen ohne Knoten:", len(alle), "höhengleich (Bahnübergang, unter 0,6 m)", int((alle <= .6).sum()), "mit Durchfahrt ab 4,6 m", int((alle >= 4.6).sum()))
    print("Kreuzungen mit lichter Höhe unter 4,6 m:"); [print("  ", e) for e in sorted(eng)]

if __name__ == "__main__": pruefen() if sys.argv[1:] == ["pruefe"] else main()
