"""Bäume aus DOM1 minus DGM1 (nDSM) plus OSM -> public/data/trees.bin, trees.json. Siehe docs/DATEN.md.

Aufruf:  python trees.py fetch     nur Rohdaten laden (DOM1 1 m, DGM1 2 m, je km²-Kachel)
         python trees.py detect    Kandidaten je km²-Kachel suchen (Zwischenspeicher); detect:750_5752,... nur einzelne
         python trees.py build     Auswahl, Arten, Ausgabe
         python trees.py           alles nacheinander
"""
import io, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, requests
from geo import *

MY = CACHE / "natur"
RAW = MY / "raw"
WCS = "https://geodatenportal.sachsen-anhalt.de/"
AX = "http://www.opengis.net/def/crs/EPSG/0/25832"
NODATA = -32768


# ---------------------------------------------------------------- Rohdaten
def km_tiles():
    """Alle km²-Kacheln (UTM32, linke untere Ecke), die die Welt berühren."""
    gx, gz = np.meshgrid(np.arange(X0 - 40, X1 + 41, 100), np.arange(Z0 - 40, Z1 + 41, 100))
    E, N = local_to_utm32(gx.ravel(), gz.ravel())
    return sorted({(int(e // 1000) * 1000, int(n // 1000) * 1000) for e, n in zip(E, N)})


def wcs(srv, cov, e, n, px):
    url = (f"{WCS}{srv}?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID={cov}"
           f"&SUBSET=x,{AX}({e},{e + 1000})&SUBSET=y,{AX}({n},{n + 1000})"
           f"&FORMAT=image/tiff&SCALESIZE=x({px}),y({px})")
    for versuch in range(5):
        try:
            b = requests.get(url, headers={"User-Agent": "geo-build/1.0"}, timeout=120).content
            i = b.find(b"II*\0")
            if i < 0:
                raise ValueError(b[:200])
            with rasterio.open(io.BytesIO(b[i:b.rfind(b"\r\n--wcs")])) as d:
                a = d.read(1)
            assert a.shape == (px, px)
            return np.where((a < -50) | (a > 300), NODATA, np.round(a * 100)).astype("i2")
        except Exception as ex:
            print("  Fehler", e, n, srv, str(ex)[:160], flush=True)
            time.sleep(3 * (versuch + 1))
    raise RuntimeError(f"{srv} {e} {n} nicht ladbar")


def fetch_one(t):
    f = RAW / f"{t[0] // 1000}_{t[1] // 1000}.npz"
    if f.exists():
        return
    dom = wcs("ows_WCS_ST_DOM1", "Coverage1", *t, 1000)
    dgm = wcs("ows_WCS_ST_DGM1", "ST_DGM1", *t, 500)
    tmp = f.with_name(f.stem + ".tmp.npz")
    np.savez_compressed(tmp, dom=dom, dgm=dgm)      # cm als Int16, verlustarm und klein
    tmp.rename(f)
    print("ok", f.name, int((dom == NODATA).sum()), flush=True)


def fetch():
    RAW.mkdir(parents=True, exist_ok=True)
    ts = km_tiles()
    ts.sort(key=lambda t: np.hypot(t[0] + 500 - 750839, t[1] + 500 - 5752456))   # Mitte zuerst
    print(len(ts), "Kacheln")
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(fetch_one, ts))
    print("fetch fertig", flush=True)



# ---------------------------------------------------------------- OSM (kompakt, UTM32)
SCHLUESSEL = ("building", "highway", "railway", "natural", "landuse", "leisure", "water", "waterway", "power",
              "man_made", "barrier", "amenity", "shop", "tourism", "historic", "bridge", "area:highway",
              "emergency", "office", "craft", "healthcare", "playground", "aeroway", "place", "public_transport")


def _ringe(teile):
    """Offene Wegstücke einer Relation zu geschlossenen Ringen verbinden."""
    teile = [list(map(tuple, t)) for t in teile if len(t) > 1]
    ringe = []
    while teile:
        r = teile.pop()
        while r[0] != r[-1]:
            for k, t in enumerate(teile):
                if t[0] == r[-1]: r += t[1:]
                elif t[-1] == r[-1]: r += t[::-1][1:]
                elif t[-1] == r[0]: r = t[:-1] + r
                elif t[0] == r[0]: r = t[::-1][:-1] + r
                else: continue
                teile.pop(k); break
            else:
                break
        if len(r) > 3:
            ringe.append(r)
    return ringe


def osm():
    """{'n': [(id, tags, E, N)], 'w': [(id, tags, Nx2)], 'r': [(id, tags, [aussen], [innen])]} in UTM32, gepickelt."""
    import json, pickle, time as t
    from pyproj import Transformer
    f, q = MY / "osm_klein.pkl", CACHE / "osm.json"
    while not q.exists():
        print("warte auf osm.json", flush=True); t.sleep(15)
    if f.exists() and f.stat().st_mtime > q.stat().st_mtime:
        return pickle.loads(f.read_bytes())
    tr = Transformer.from_crs("EPSG:4326", "EPSG:25832", always_xy=True)
    utm = lambda g: np.column_stack(tr.transform([p["lon"] for p in g], [p["lat"] for p in g]))
    o = {"n": [], "w": [], "r": []}
    el = json.loads(q.read_text())["elements"]
    while el:
        e = el.pop(); tg = e.get("tags") or {}
        if not any(k in tg for k in SCHLUESSEL):
            continue
        if e["type"] == "node":
            o["n"].append((e["id"], tg, *tr.transform(e["lon"], e["lat"])))
        elif e["type"] == "way" and e.get("geometry"):
            g = [p for p in e["geometry"] if p]
            if len(g) > 1: o["w"].append((e["id"], tg, utm(g)))
        elif e["type"] == "relation" and tg.get("type") in ("multipolygon", "boundary", "building", "site"):
            if tg.get("type") != "multipolygon": continue
            a, i = [], []
            for m in e.get("members", []):
                g = [p for p in (m.get("geometry") or []) if p]
                if m["type"] == "way" and len(g) > 1:
                    (i if m.get("role") == "inner" else a).append(utm(g).round(2))
            o["r"].append((e["id"], tg, [np.array(r) for r in _ringe(a)], [np.array(r) for r in _ringe(i)]))
    f.write_bytes(pickle.dumps(o, 4))
    print("OSM kompakt:", {k: len(v) for k, v in o.items()}, flush=True)
    return o


def flaechen(o, passt):
    """Alle Flächen (Wege + Multipolygone), deren Tags passen: [(tags, shapely)]."""
    import shapely
    from shapely.geometry import Polygon
    from shapely.ops import unary_union
    aus = []
    for _, tg, p in o["w"]:
        if len(p) > 3 and np.allclose(p[0], p[-1]) and passt(tg):
            aus.append((tg, Polygon(p)))
    for _, tg, a, i in o["r"]:
        if a and passt(tg):
            g = unary_union([Polygon(r).buffer(0) for r in a])
            if i: g = g.difference(unary_union([Polygon(r).buffer(0) for r in i]))
            aus.append((tg, g))
    return [(t, g if g.is_valid else shapely.make_valid(g)) for t, g in aus if not g.is_empty]


# Fahrbahnbreiten für die Sperrmaske, falls OSM keine Breite kennt
BREITE = {"motorway": 11, "trunk": 9, "primary": 8.5, "secondary": 7.5, "tertiary": 7, "unclassified": 6, "residential": 6,
          "living_street": 5.5, "pedestrian": 5, "service": 3.6, "track": 3, "cycleway": 2.6, "footway": 2, "path": 1.6, "steps": 2.2}


def wegbreite(tg):
    h = tg["highway"].replace("_link", "")
    try:
        return min(20.0, max(1.0, float(tg["width"].replace(",", ".").replace("m", ""))))
    except (KeyError, ValueError):
        pass
    try:
        if h in ("motorway", "trunk", "primary", "secondary", "tertiary"): return max(BREITE[h], 3.3 * int(tg["lanes"]))
    except (KeyError, ValueError):
        pass
    return BREITE.get(h, 0)


# ---------------------------------------------------------------- Raster je km²-Kachel
RAND = 24            # m Überlappung zu den Nachbarkacheln


def lod2_grundrisse():
    """Grundflächen aller LoD2-Gebäude (Nachbarskript buildings_lod2.py), falls dort schon gelesen."""
    import pickle
    q = sorted((CACHE / "gebaeude/lod2").glob("*.pkl"))
    f = MY / "lod2_grund.pkl"
    if not q: return []
    marke = [(p.name, p.stat().st_size) for p in q]
    if f.exists():
        d = pickle.loads(f.read_bytes())
        if d[0] == marke: return d[1]
    aus = []
    for p in q:
        for b in pickle.loads(p.read_bytes()):
            for teil in [b] + b["parts"]:
                boden = [r for typ, r, _ in teil["faces"] if typ == 2] or [r for typ, r, _ in teil["faces"] if typ == 1]
                aus += [np.array(r)[:, :2] for r in boden if len(r) > 2]
    f.write_bytes(pickle.dumps((marke, aus), 4))
    print("LoD2-Grundflächen:", len(aus), "aus", len(q), "Kacheln", flush=True)
    return aus


class Sperren:
    """Vektorflächen, auf denen kein Baum stehen darf, als Raster je Kachel."""
    def __init__(self, o):
        import shapely
        from shapely.geometry import LineString, Polygon
        geb = [g for _, g in flaechen(o, lambda t: "building" in t or t.get("man_made") in ("storage_tank", "silo", "gasometer", "chimney", "tower", "wastewater_plant") and "landuse" not in t)]
        geb += [p for p in (Polygon(r) for r in lod2_grundrisse()) if p.is_valid and p.area > 2]
        wasser = [g for _, g in flaechen(o, lambda t: t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock") or t.get("leisure") == "swimming_pool" or t.get("landuse") in ("basin", "reservoir"))]
        platz = [g for _, g in flaechen(o, lambda t: "area:highway" in t)]
        strasse, gleis, bruecke, strom = [], [], [], []
        for _, t, p in o["w"]:
            ln = LineString(p)
            if "highway" in t and t.get("area") != "yes":
                if t.get("tunnel") in ("yes", "building_passage"): continue
                w = wegbreite(t)
                if not w: continue
                if t.get("bridge", "no") != "no": bruecke.append(ln.buffer(w / 2 + 2.5, cap_style=2))
                else: strasse.append(ln.buffer(w / 2 + .7))
            elif t.get("railway") in ("rail", "light_rail", "siding", "tram", "narrow_gauge", "construction"):
                (bruecke if t.get("bridge", "no") != "no" else gleis).append(ln.buffer(4.5 if t.get("bridge", "no") != "no" else 2.6))
            elif t.get("waterway") in ("river", "canal", "stream", "ditch", "drain"):
                wasser.append(ln.buffer({"river": 3, "canal": 2.5, "stream": 1.2}.get(t["waterway"], .8)))
            elif t.get("power") in ("line", "minor_line"):
                strom.append(ln.buffer(9 if t["power"] == "line" else 3))
        bruecke += [g.buffer(1) for _, g in flaechen(o, lambda t: t.get("man_made") == "bridge")]
        strom += [Point2(e, n, 9) for _, t, e, n in o["n"] if t.get("power") == "tower"]
        self.lagen = {k: (shapely.STRtree(v), np.array(v, object)) for k, v in
                      dict(geb=[g.buffer(1.0) for g in geb], wasser=wasser, weg=strasse + platz, gleis=gleis, bruecke=bruecke, strom=strom).items() if v}

    def raster(self, name, e, n, px, r=1.0):
        """Maske px*px ab Oberkante links (e, n) mit r m je Pixel."""
        from rasterio import features, transform
        from shapely.geometry import box
        aus = np.zeros((px, px), "u1")
        if name in self.lagen:
            baum, g = self.lagen[name]
            i = baum.query(box(e, n - px * r, e + px * r, n))
            if len(i): features.rasterize(((x, 1) for x in g[i] if not x.is_empty), out=aus, transform=transform.from_origin(e, n, r, r))
        return aus.astype(bool)


def Point2(e, n, r):
    from shapely.geometry import Point
    return Point(e, n).buffer(r)


_roh = {}
def roh(e, n):
    """(dom 1 m, dgm 2 m) in m als float32, fehlende Kachel = NaN. Kleiner Zwischenspeicher."""
    k = (e // 1000, n // 1000)
    if k not in _roh:
        if len(_roh) > 14: _roh.pop(next(iter(_roh)))
        f = RAW / f"{k[0]}_{k[1]}.npz"
        if f.exists():
            d = np.load(f)
            _roh[k] = tuple(np.where(d[x] == NODATA, np.nan, d[x] / np.float32(100)).astype("f4") for x in ("dom", "dgm"))
        else:
            _roh[k] = (None, None)
    return _roh[k]


def mosaik(e, n, was):
    """Ausschnitt [e-RAND, e+1000+RAND] aus dem 3x3-Umfeld, Nord oben."""
    r = 1 if was == 0 else 2; m = 1000 // r; q = RAND // r
    a = np.full((m + 2 * q, m + 2 * q), np.nan, "f4")
    for j in (-1, 0, 1):
        for i in (-1, 0, 1):
            t = roh(e + 1000 * i, n + 1000 * j)[was]
            if t is None: continue
            zx, zy = q + i * m, q - j * m
            x0, x1, y0, y1 = max(0, zx), min(a.shape[1], zx + m), max(0, zy), min(a.shape[0], zy + m)
            a[y0:y1, x0:x1] = t[y0 - zy:y1 - zy, x0 - zx:x1 - zx]
    return a


_dop = {}
def dop(e, n, px):
    """RGB 1 m (Cache des Luftbild-Skripts) als float32 oder None; Oberkante links (e, n)."""
    from PIL import Image
    aus = np.full((px, px, 3), np.nan, "f4"); treffer = False
    for ke in range((e // 2000) * 2000, e + px, 2000):
        for kn in range(((n - px) // 2000) * 2000, n, 2000):
            k = (ke, kn)
            if k not in _dop:
                if len(_dop) > 5: _dop.pop(next(iter(_dop)))
                f = CACHE / f"luftbild/dop_1_{ke}_{kn}.jpg"
                _dop[k] = np.asarray(Image.open(f).convert("RGB")) if f.exists() else None
            t = _dop[k]
            if t is None or t.shape[0] != 2000: continue
            zx, zy = ke - e, n - (kn + 2000)
            x0, x1, y0, y1 = max(0, zx), min(px, zx + 2000), max(0, zy), min(px, zy + 2000)
            if x1 > x0 and y1 > y0:
                aus[y0:y1, x0:x1] = t[y0 - zy:y1 - zy, x0 - zx:x1 - zx]; treffer = True
    return aus if treffer else None


def rauheit(h, k=5):
    """Reststreuung zur besten Ebene im k x k-Fenster: Dächer nahe 0, Kronen deutlich darüber."""
    from scipy.ndimage import uniform_filter, correlate1d
    s = np.arange(k) - k // 2; m = uniform_filter(h, k)
    v = uniform_filter(h * h, k) - m * m
    sx = correlate1d(uniform_filter(h, (k, 1)), s / k, axis=1); sy = correlate1d(uniform_filter(h, (1, k)), s / k, axis=0)
    vs = (s ** 2).mean()
    return np.sqrt(np.maximum(0, v - (sx ** 2 + sy ** 2) / vs))


def kronenradius(h):
    """Mindestabstand zweier Kronen (halbe Kronenbreite, Laubbaum nach Popescu/Wynne), m."""
    return np.clip((3.1 + 0.009 * h * h) / 2, 1.5, 4.6)


KAND = MY / "kand"


def detect_one(t, sp):
    from scipy.ndimage import gaussian_filter, grey_opening, map_coordinates, maximum_filter, distance_transform_edt
    from scipy.spatial import cKDTree
    e, n = t; px = 1000 + 2 * RAND; oe, on = e - RAND, n + 1000 + RAND        # Oberkante links
    dom, dgm2 = mosaik(e, n, 0), mosaik(e, n, 1)
    leer = ~np.isfinite(dom)
    dgm2 = np.where(np.isfinite(dgm2), dgm2, np.nanmedian(dgm2))
    c = (np.arange(px) + .5) / 2 - .5
    dgm = map_coordinates(dgm2, np.meshgrid(c, c, indexing="ij"), order=1, mode="nearest").astype("f4")
    h = np.where(leer, 0, dom - dgm); h = np.clip(h, 0, 45)
    offen = grey_opening(h, 3); h = np.where(h - offen > 5, offen, h)           # Leitungen, Masten, Antennen
    M = {k: sp.raster(k, oe, on, px) for k in ("geb", "wasser", "weg", "gleis", "bruecke", "strom")}
    h[M["strom"] & (h > 14)] = 0
    ru = rauheit(h)
    rgb = dop(oe, on, px)
    if rgb is None:
        gruen = np.full_like(h, .06); hell = np.full_like(h, 90)
    else:
        rgb = np.nan_to_num(np.stack([gaussian_filter(rgb[..., i], 1.6) for i in range(3)], -1), nan=90)
        su = rgb.sum(-1) + 1; gruen = (2 * rgb[..., 1] - rgb[..., 0] - rgb[..., 2]) / su; hell = su / 3
    # Gipfel: geglättet, größer als alle Nachbarn (Gebäude zählen mit, damit Traufkanten keine Gipfel sind)
    g1 = gaussian_filter(h, .9); g = np.where(h > 9, .5 * g1 + .5 * gaussian_filter(h, 1.6), g1)
    gipfel = (g >= maximum_filter(g, 3)) & (h > 1.2) & ~M["geb"] & ~M["bruecke"]
    # grün, oder rau und nicht hell (graue und dürre Kronen; Denkmäler, Zelte und Lkw sind hell), oder sehr dunkel (Blutbuche, Blutahorn)
    veg = np.where(h < 3.5, gruen > .035, (gruen > .03) | ((ru > .45) & (gruen > -.005) & (h > 5) & (hell < 125)) | ((ru > .9) & (gruen > -.025) & (h > 8) & (hell < 125))
                   | ((ru > .15) & (gruen > -.035) & (h > 6) & (hell < 80)))
    iy, ix = np.nonzero(gipfel & veg)
    H = maximum_filter(h, 3)[iy, ix]; G = g[iy, ix]
    ord_ = np.argsort(-G); iy, ix, H, G = iy[ord_], ix[ord_], H[ord_], G[ord_]
    P = np.column_stack([ix, iy]).astype(float)
    # von hoch nach niedrig: zu nahe Gipfel und Gipfel ohne echte Senke dazwischen gehören zur selben Krone
    baum = cKDTree(P); R = kronenradius(H); lebt = np.ones(len(P), bool)
    nah = baum.query_ball_point(P, np.minimum(9, 2.1 * R))
    for a in range(len(P)):
        if not lebt[a]: continue
        for b in nah[a]:
            if b <= a or not lebt[b]: continue
            d = np.hypot(*(P[a] - P[b]))
            if d < R[a]: lebt[b] = False; continue
            k = np.linspace(0, 1, 7)[1:-1]
            lx = np.rint(P[a, 0] + (P[b, 0] - P[a, 0]) * k).astype(int); ly = np.rint(P[a, 1] + (P[b, 1] - P[a, 1]) * k).astype(int)
            if g[ly, lx].min() > G[b] - max(.35, .03 * H[b]): lebt[b] = False
    P, H, iy, ix = P[lebt], H[lebt], iy[lebt], ix[lebt]
    if not len(P): return np.zeros((0, 9), "f4")
    # Kronenfläche: jedes Vegetationspixel zum nächsten Gipfel, wenn es mindestens halb so hoch ist
    vy, vx = np.nonzero((h > 1.2) & ~M["geb"])
    d, wer = cKDTree(P).query(np.column_stack([vx, vy]), distance_upper_bound=9)
    ok = np.isfinite(d); ok[ok] = h[vy[ok], vx[ok]] > .5 * H[wer[ok]]
    kr = np.sqrt(np.bincount(wer[ok], minlength=len(P)) / np.pi)
    # Stamm aus gesperrten Flächen schieben, wenn die Krone nur darüber hängt
    zu = M["geb"] | M["wasser"] | M["weg"] | M["gleis"] | M["bruecke"]
    dist, (qy, qx) = distance_transform_edt(zu, return_indices=True)
    ds = dist[iy, ix]; darf = (ds == 0) | ((H > 4.5) & (ds <= np.minimum(4.5, 1 + .7 * kr)))
    x = np.where(ds > 0, qx[iy, ix], ix) + .5; y = np.where(ds > 0, qy[iy, ix], iy) + .5
    E, N = oe + x, on - y
    inn = darf & (E >= e) & (E < e + 1000) & (N >= n) & (N < n + 1000)
    X, Z = utm32_to_local(E[inn], N[inn])
    i, j = iy[inn], ix[inn]
    return np.column_stack([X, Z, H[inn], kr[inn], gruen[i, j], ru[i, j], hell[i, j], ds[inn], dgm[i, j]]).astype("f4")


_sp = None
def _arbeit(t):
    f = KAND / f"{t[0] // 1000}_{t[1] // 1000}.npy"
    t0 = time.time(); a = detect_one(t, _sp); np.save(f, a)
    print(f.stem, len(a), int((a[:, 2] >= 3.5).sum()), f"{time.time() - t0:.1f}s", flush=True)


def detect(nur=None):
    """Alle Kacheln neu suchen, deren Rohdaten da sind. Zwei Prozesse (fork, teilen sich die Vektordaten)."""
    import multiprocessing as mp
    global _sp
    KAND.mkdir(exist_ok=True)
    _sp = Sperren(osm())
    ts = [t for t in km_tiles() if (RAW / f"{t[0] // 1000}_{t[1] // 1000}.npz").exists() and (nur is None or t in nur)]
    with mp.get_context("fork").Pool(2) as p:
        p.map(_arbeit, ts, chunksize=4)
    print("detect fertig", len(ts), flush=True)


# ---------------------------------------------------------------- Auswahl und Arten
MAX_BAUM, MAX_BUSCH = 118_000, 22_000        # zusammen höchstens 140 000
RR = 4                                        # m je Pixel der Nutzungsraster (Weltlage)
RW, RH = (X1 - X0) // RR, (Z1 - Z0) // RR
RUND, HOCH, NADEL, PAPPEL, WEIDE, BUSCH, OBST = range(7)
NADELBAUM = ("pinus", "picea", "abies", "larix", "taxus", "thuja", "pseudotsuga", "juniperus", "kiefer", "fichte", "tanne", "lärche", "eibe", "douglasie")


def lokal(g):
    """Shapely-Geometrie UTM32 -> Weltkoordinaten (x, z)."""
    import shapely
    return shapely.transform(g, lambda a: np.column_stack(utm32_to_local(a[:, 0], a[:, 1])))


def nutzung(o):
    """Wahrheitsraster in Weltlage je Nutzungsart."""
    from rasterio import features
    from affine import Affine
    tr = Affine(RR, 0, X0, 0, RR, Z0)
    def ras(geo):
        geo = [lokal(g) for g in geo]
        return features.rasterize(((g, 1) for g in geo if not g.is_empty), out_shape=(RH, RW), transform=tr, all_touched=False, dtype="u1").astype(bool) if geo else np.zeros((RH, RW), bool)
    F = lambda p: ras([g for _, g in flaechen(o, p)])
    lu = lambda *v: (lambda t: t.get("landuse") in v)
    wald = lambda t: t.get("landuse") == "forest" or t.get("natural") == "wood"
    from shapely.geometry import LineString
    str_ = [LineString(p).buffer(4) for _, t, p in o["w"] if t.get("highway", "").replace("_link", "") in
            ("trunk", "primary", "secondary", "tertiary", "unclassified", "residential", "living_street", "pedestrian") and t.get("tunnel", "no") == "no"]
    weg = [LineString(p).buffer(3) for _, t, p in o["w"] if t.get("highway") in ("footway", "path", "cycleway", "track", "service", "steps")]
    bahn = [LineString(p).buffer(6) for _, t, p in o["w"] if t.get("railway") in ("rail", "siding", "light_rail")]
    N = dict(wald=F(wald), nadel=F(lambda t: wald(t) and t.get("leaf_type") == "needleleaved"), laub=F(lambda t: wald(t) and t.get("leaf_type") == "broadleaved"),
             acker=F(lu("farmland")), wiese=F(lambda t: t.get("landuse") in ("meadow", "grass") or t.get("natural") in ("grassland", "heath")),
             obst=F(lu("orchard", "vineyard")), garten=F(lambda t: t.get("landuse") == "allotments"),
             wohnen=F(lu("residential")), gewerbe=F(lambda t: t.get("landuse") in ("industrial", "railway", "construction", "quarry", "landfill", "port", "depot") or t.get("power") in ("plant", "substation")),
             park=F(lambda t: t.get("leisure") in ("park", "garden", "playground") or t.get("landuse") in ("cemetery", "recreation_ground", "village_green") or t.get("amenity") == "grave_yard"),
             nass=F(lambda t: t.get("natural") in ("wetland", "scrub")),
             wasser=F(lambda t: t.get("natural") == "water" or t.get("waterway") == "riverbank"),
             elbe=F(lambda t: (t.get("natural") == "water" or t.get("waterway") == "riverbank") and (t.get("water") == "river" or t.get("name") == "Elbe" or t.get("waterway") == "riverbank")),
             strasse=ras(str_), weg=ras(weg), bahn=ras(bahn))
    return N


def abstand(m):
    from scipy.ndimage import distance_transform_edt
    return (distance_transform_edt(~m) * RR).astype("f4") if m.any() else np.full(m.shape, 1e5, "f4")


def art_aus_tags(t):
    """Artcode aus OSM-Tags eines Einzelbaums, sonst -1."""
    s = " ".join(t.get(k, "") for k in ("genus", "species", "taxon", "genus:de", "species:de", "taxon:de")).lower()
    if any(w in s for w in ("populus", "pappel")): return PAPPEL
    if any(w in s for w in ("salix", "weide")): return WEIDE
    if any(w in s for w in ("malus", "prunus", "pyrus", "apfel", "birne", "kirsch", "pflaume")): return OBST
    if t.get("leaf_type") == "needleleaved" or any(w in s for w in NADELBAUM): return NADEL
    if any(w in s for w in ("betula", "birke", "fraxinus", "esche", "robinia", "ulmus", "alnus", "erle")): return HOCH
    if any(w in s for w in ("tilia", "linde", "acer", "ahorn", "quercus", "eiche", "aesculus", "kastanie", "platan", "fagus", "buche")): return RUND
    return -1


def osm_baeume(o):
    """Einzelbäume und Baumreihen aus OSM: x, z, Höhe (0 = unbekannt), Art (-1 = unbekannt)."""
    L = []
    for _, t, e, n in o["n"]:
        if t.get("natural") == "tree":
            try: h = float(t.get("height", "0").replace("m", "").replace(",", "."))
            except ValueError: h = 0
            L.append((*utm32_to_local(e, n), h, art_aus_tags(t)))
    for _, t, p in o["w"]:
        if t.get("natural") == "tree_row":
            x, z = utm32_to_local(p[:, 0], p[:, 1]); d = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
            for s in np.arange(1, d[-1], 9): L.append((np.interp(s, d, x), np.interp(s, d, z), 0, art_aus_tags(t)))
    return np.array(L, float).reshape(-1, 4)


def ausduennen(P, rang, abst):
    """Gierige Auswahl nach Rang mit Mindestabstand abst je Punkt (Blaurauschen). Gibt Maske zurück."""
    from scipy.spatial import cKDTree
    lebt = np.ones(len(P), bool); baum = cKDTree(P)
    for a0 in range(0, len(P), 20000):
        idx = rang[a0:a0 + 20000]
        nah = baum.query_ball_point(P[idx], abst[idx])
        for a, n in zip(idx, nah):
            if lebt[a] and len(n) > 1:
                lebt[n] = False; lebt[a] = True
    return lebt


def sperrgeometrie():
    """Fertige Spieldaten (roads/rail/water/buildings.json), soweit vorhanden, als Suchbäume: [(Name, STRtree)]."""
    import json, shapely
    from shapely.geometry import LineString, Polygon
    paare = lambda p: np.array(p, float).reshape(-1, 2)
    L = []
    f = OUT / "roads.json"
    if f.exists():
        L.append(("Straßen", [LineString(paare(e["p"])).buffer(e["w"] / 2 + .3) for e in json.loads(f.read_text())["edges"] if not e.get("tu") and len(e["p"]) > 3]))
    f = OUT / "rail.json"
    if f.exists():
        d = json.loads(f.read_text())
        L.append(("Gleise", [LineString(np.array(l["p"], float).reshape(-1, 3)[:, [0, 2]]).buffer(2.3) for l in d["lines"] if len(l["p"]) > 5]
                  + [Polygon(paare(p["p"])) for p in d.get("platforms", []) if len(p["p"]) > 5]))
    f = OUT / "water.json"
    if f.exists():
        L.append(("Wasser", [Polygon(paare(b["o"]), [paare(h) for h in b.get("h", []) if len(h) > 5]).buffer(0)
                             for b in json.loads(f.read_text())["bodies"] if len(b["o"]) > 5]))
    geb = []
    for f in (OUT / "buildings").glob("*_*.json"):
        tx, tz = map(int, f.stem.split("_"))
        for b in json.loads(f.read_text())["b"]:
            p = paare(b["p"]) / 10 + (X0 + tx * TILE, Z0 + tz * TILE)
            if len(p) > 2: geb.append(Polygon(p).buffer(.4))
    L.append(("Gebäude", geb))
    return [(k, shapely.STRtree(v)) for k, v in L if v]


def gesperrt(sg, x, z, laut=False):
    """True = Stamm steht auf Straße, Gleis, Wasser oder im Gebäude."""
    import shapely
    pt = shapely.points(x, z); aus = np.zeros(len(x), bool)
    for name, baum in sg:
        i, _ = baum.query(pt, predicate="intersects"); aus[i] = True
        if laut: print(f"  Kollision {name}: {len(np.unique(i))}", flush=True)
    return aus


def build():
    import json
    from scipy.ndimage import binary_erosion
    from scipy.spatial import cKDTree
    rng = np.random.default_rng(1517)
    o = osm()
    K = np.concatenate([np.load(f) for f in sorted(KAND.glob("*.npy"))]).astype("f8")
    K = K[(K[:, 0] > X0 + 1) & (K[:, 0] < X1 - 1) & (K[:, 1] > Z0 + 1) & (K[:, 1] < Z1 - 1)]
    print("Kandidaten:", len(K), "davon Bäume", int((K[:, 2] >= 3.5).sum()), flush=True)
    N = nutzung(o)
    def bei(m, x, z): return m[np.clip(((z - Z0) / RR).astype(int), 0, RH - 1), np.clip(((x - X0) / RR).astype(int), 0, RW - 1)]
    x, z, h, kr, gr, ru, hell = K[:, :7].T
    n = {k: bei(m, x, z) for k, m in N.items()}
    d_str, d_weg, d_elbe, d_was, d_rand = (bei(a, x, z) for a in (abstand(N["strasse"]), abstand(N["weg"]), abstand(N["elbe"]), abstand(N["wasser"]), abstand(~N["wald"])))
    # Fehlgriffe: Technik in Gewerbe/Bahn, Feldfrüchte, Lkw, Container
    weg = (n["gewerbe"] | n["bahn"]) & (gr < .035)
    weg |= n["acker"] & ((h < 3.2) | ((h < 5) & (kr < 1.4)))
    weg |= (h < 4.5) & (gr < .045) & ~n["wald"]
    weg |= n["wasser"] & (h < 3)
    weg |= (gr < .03) & (hell > 125)                        # hell und nicht grün: Denkmal, Zelt, Lkw
    print("  verworfen:", int(weg.sum()), flush=True)
    # OSM-Bäume: Art an den nächsten erkannten Baum, fehlende ergänzen
    B = osm_baeume(o); art = np.full(len(K), -1)
    B = B[(B[:, 0] > X0 + 1) & (B[:, 0] < X1 - 1) & (B[:, 1] > Z0 + 1) & (B[:, 1] < Z1 - 1)]
    gut = np.nonzero(~weg & (h >= 2.5))[0]
    neu = np.zeros((0, 4))
    if len(B):
        d, i = cKDTree(K[gut, :2]).query(B[:, :2]); t = d < 4.5
        q = t & (B[:, 3] >= 0); art[gut[i[q]]] = B[q, 3]
        fest = np.zeros(len(K), bool); fest[gut[i[t]]] = True
        neu = B[~t]; neu[:, 2] = np.where(neu[:, 2] > 2, neu[:, 2], rng.uniform(5, 8, len(neu)))
        print(f"  OSM-Bäume {len(B)}, davon erkannt {int(t.sum())}, ergänzt {len(neu)}", flush=True)
    else:
        fest = np.zeros(len(K), bool)
    # --- Arten
    zufall = rng.random(len(K)); schlank = kr / np.maximum(h, 1)
    siedl = n["wohnen"] | n["garten"] | n["park"]
    aue = ((d_elbe < 900) | n["nass"]) & (K[:, 8] < 68.8) & ~siedl & ~((np.abs(x) < 1500) & (z < 300))   # Elbaue: tief, elbnah, nicht Altstadt
    silber = (gr < .062) & (h > 5)                          # graugrüne Kronen: Silberweide in der Aue, Kiefer/Fichte sonst
    a = np.where((schlank < .16) | (zufall < .28), HOCH, RUND)
    a = np.where(~siedl & n["wald"] & (h > 16) & (zufall < .6), HOCH, a)
    gross = h >= 3.5; gm = np.full(len(K), .2)              # Farbe des Bestands: Mittel der 10 nächsten Bäume
    gm[gross] = gr[gross][cKDTree(K[gross, :2]).query(K[gross, :2], k=10)[1]].mean(1)
    kiefer = n["wald"] & ~n["laub"] & ~aue & (.6 * gm + .4 * gr + .012 * (zufall - .5) < .152)
    a = np.where(n["nadel"] | kiefer | (~aue & ~n["wald"] & silber & (hell < 95) & (schlank < .24) & (zufall < .7)), NADEL, a)
    a = np.where(aue & (silber | (d_was < 30) & (h < 15) & (zufall < .55)), WEIDE, a)
    a = np.where(aue & (h > 23) & ~silber & (zufall < np.where(n["wald"], .22, .6)) | (h > 18) & (schlank < .11) & ~n["wald"] & ~n["park"] & (a != NADEL), PAPPEL, a)
    a = np.where((h < 6.5) & (h >= 2.6) & (n["obst"] | n["garten"] & (zufall < .8) | n["wohnen"] & (d_str > 14) & (zufall < .45)), OBST, a)
    a = np.where((h < 3.5) & (a != OBST), BUSCH, a)
    a = np.where(art >= 0, art, a)
    # --- Auswahl
    mitte = np.hypot(np.maximum(0, np.abs(x - 250) - 700), z)            # Altstadt ist West-Ost gestreckt
    P = K[:, :2]
    ib = np.nonzero(~weg & (a != BUSCH))[0]; iu = np.nonzero(~weg & (a == BUSCH))[0]
    nb = cKDTree(P[ib]).query_ball_point(P[ib], 14, return_length=True, workers=2)
    immer = fest[ib] | (mitte[ib] < 1100) | (d_str[ib] < 24) | (d_elbe[ib] < 160) | (n["park"] | n["garten"] | n["obst"])[ib] | ((nb < 7) & ~n["wald"][ib]) | (n["wohnen"] & ~n["wald"])[ib]
    print(f"  Bäume {len(ib)}, immer behalten {int(immer.sum())}", flush=True)
    rest_i = ib[~immer]; platz = MAX_BAUM - len(neu) - int(immer.sum())
    # Waldinneres: Mindestabstand wächst mit Entfernung zu Rand, Weg und Stadt
    f = 1 + .5 * np.clip(d_rand[rest_i] / 60, 0, 1) + .5 * np.clip((mitte[rest_i] - 1500) / 2500, 0, 1) + .3 * np.clip(d_weg[rest_i] / 60, 0, 1)
    rang = np.argsort(-(h[rest_i] + 6 * rng.random(len(rest_i))))
    if platz >= len(rest_i): wahl = np.ones(len(rest_i), bool)
    else:
        lo, hi = 1.0, 14.0
        for _ in range(8):
            m = (lo + hi) / 2; wahl = ausduennen(P[rest_i], rang, m * f)
            lo, hi = (m, hi) if wahl.sum() > platz else (lo, m)
        wahl = ausduennen(P[rest_i], rang, hi * f)
        print(f"  Waldabstand {hi:.2f} m x Faktor, behalten {int(wahl.sum())} von {len(rest_i)}", flush=True)
    bi = np.r_[ib[immer], rest_i[wahl]]
    # Büsche: nach Wert (Stadt, Straße, Weg, Elbe) mit etwas Zufall
    wert = 2.2 * np.exp(-mitte[iu] / 1300) + np.exp(-d_str[iu] / 25) + .7 * np.exp(-d_weg[iu] / 15) + .6 * np.exp(-d_elbe[iu] / 120) + .4 * n["park"][iu] - .5 * n["wald"][iu] - .4 * n["wiese"][iu] + .9 * rng.random(len(iu))
    bu = iu[np.argsort(-wert)[:min(MAX_BUSCH, 140_000 - len(bi) - len(neu))]]
    w = np.r_[bi, bu]
    X = np.r_[x[w], neu[:, 0]]; Zz = np.r_[z[w], neu[:, 1]]; H = np.r_[h[w], neu[:, 2]]
    A = np.r_[a[w], np.where(neu[:, 3] >= 0, neu[:, 3], RUND)].astype(int)
    sg = sperrgeometrie(); zu = gesperrt(sg, X, Zz, True)
    if zu.any():          # erst zur Seite schieben (Straßenbäume), dann weglassen
        jj = np.nonzero(zu)[0]; frei = np.zeros(len(jj), bool); nx, nz = X[jj].copy(), Zz[jj].copy()
        for r in (1.2, 2.4, 3.6):
            for w_ in np.arange(8) * np.pi / 4:
                o_ = np.nonzero(~frei)[0]
                if not len(o_): break
                tx, tz = X[jj[o_]] + r * np.cos(w_), Zz[jj[o_]] + r * np.sin(w_)
                g = ~gesperrt(sg, tx, tz)
                nx[o_[g]], nz[o_[g]] = tx[g], tz[g]; frei[o_[g]] = True
        X[jj], Zz[jj] = nx, nz; halt = np.ones(len(X), bool); halt[jj[~frei]] = False
        print(f"  verschoben {int(frei.sum())}, entfallen {int((~frei).sum())}", flush=True)
        X, Zz, H, A = X[halt], Zz[halt], H[halt], A[halt]
    # --- Ausgabe, nach Kacheln sortiert (Kachel aus den gerundeten Werten, damit sie zu den Daten passt)
    X = np.rint(np.clip(X, X0 + .6, X1 - .6) * 5) / 5; Zz = np.rint(np.clip(Zz, Z0 + .6, Z1 - .6) * 5) / 5
    paar = cKDTree(np.column_stack([X, Zz])).query_pairs(1.2, output_type="ndarray")     # durch Verschieben zusammengerückt: der höhere bleibt
    halt = np.ones(len(X), bool); halt[np.where(H[paar[:, 0]] < H[paar[:, 1]], paar[:, 0], paar[:, 1])] = False
    X, Zz, H, A = X[halt], Zz[halt], H[halt], A[halt]
    T = ((Zz - Z0) // TILE).astype(int) * NTX + ((X - X0) // TILE).astype(int)
    od = np.lexsort((X, Zz // 32, T)); X, Zz, H, A, T = X[od], Zz[od], H[od], A[od], T[od]
    D = np.column_stack([np.rint(X * 5), np.rint(Zz * 5), np.rint(np.clip(H, 1, 40) * 10), A]).astype("<i2")
    OUT.mkdir(parents=True, exist_ok=True)
    D.tofile(OUT / "trees.bin")
    st = np.searchsorted(T, np.arange(NTX * NTZ + 1)).tolist()
    (OUT / "trees.json").write_text(json.dumps({"count": len(D), "tiles": st}, separators=(",", ":")))
    print("trees.bin:", len(D), "Bäume,", (OUT / "trees.bin").stat().st_size, "Byte; Arten:",
          dict(zip(("rund", "hoch", "nadel", "pappel", "weide", "busch", "obst"), np.bincount(A, minlength=7).tolist())), flush=True)


if __name__ == "__main__":
    for w in sys.argv[1:] or ["fetch", "detect", "build"]:
        w, _, nur = w.partition(":")            # detect:750_5752,751_5752 = nur diese Kacheln
        globals()[w](*([[tuple(int(v) * 1000 for v in k.split("_")) for k in nur.split(",")]] if nur else []))
