"""Gewässer water.json aus OSM-Umrissen und DGM1-Wasserständen. Siehe docs/DATEN.md.

Aufruf (aus tools/geo): python water.py   (danach terrain.py, das die Betten eintieft)
Nebenprodukte in cache/gelaende/: osm_wasser.json (Auszug), elbe_delta.npy (Anpassung des Geländes an den einen Elbspiegel),
betten.json (genaue Umrisse, Spiegel und Tiefen für terrain.py).
"""
import json, re, sys
import numpy as np
from rasterio.features import rasterize, shapes
from rasterio.transform import Affine
from scipy.ndimage import binary_opening, distance_transform_edt, gaussian_filter1d, label, map_coordinates, median_filter
from scipy.spatial import cKDTree
from shapely import STRtree, make_valid, to_wkt
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box, shape
from shapely.ops import linemerge, polygonize, unary_union
from geo import *
from terrain import HIER, M, NX, NZ, SCHRITT, lokal

WELT = box(X0, Z0, X1, Z1)
AUSZUG = HIER / "osm_wasser.json"
UFER = 3.0        # m, um die der Wasserspiegel unter die Boeschung reicht (Uferlinie = Schnitt mit dem Gelaende)
GRENZE_DELTA = 260.0  # m vom Ufer, bis dahin laeuft die Anpassung an den Elbspiegel aus


# ---------------------------------------------------------------- OSM-Auszug
def auszug():
    """Wasserflaechen, Wasserlaeufe, Strassen und Gleise in lokalen Metern; einmal gefiltert, dann gecacht."""
    if AUSZUG.exists() and AUSZUG.stat().st_mtime > (CACHE / "osm.json").stat().st_mtime:
        return json.loads(AUSZUG.read_text())
    el = json.loads((CACHE / "osm.json").read_bytes())["elements"]

    def pts(g):
        g = [p for p in g or [] if p]
        if not g:
            return []
        x, z = to_local(np.array([p["lat"] for p in g]), np.array([p["lon"] for p in g]))
        return np.round(np.stack([x, z], 1), 2).tolist()

    def wasser(t):
        return (t.get("natural") == "water" or t.get("waterway") in ("riverbank", "dock", "boatyard")
                or t.get("landuse") in ("reservoir", "basin") or "water" in t and t.get("natural") != "wetland")
    fl, li, we = [], [], []
    for e in el:
        t = e.get("tags") or {}
        if e["type"] == "way":
            g = e.get("geometry")
            if t.get("waterway") in ("river", "stream", "canal", "ditch", "drain"):
                li.append(dict(id=e["id"], t=t, p=pts(g)))
            if wasser(t) and g and len(g) > 3 and g[0] == g[-1]:
                fl.append(dict(id=e["id"], t=t, a=[pts(g)], i=[]))
            if ("highway" in t or "railway" in t) and g and len(g) > 1:
                we.append(dict(id=e["id"], h=t.get("highway"), r=t.get("railway"), br=t.get("bridge", "no") != "no",
                               tu=t.get("tunnel", "no") != "no", la=t.get("layer"), w=t.get("width"), ln=t.get("lanes"),
                               fl=t.get("area") == "yes", p=pts(g)))
        elif e["type"] == "relation" and t.get("type") == "multipolygon" and wasser(t):
            a = [pts(m.get("geometry")) for m in e["members"] if m["type"] == "way" and m.get("role") != "inner"]
            i = [pts(m.get("geometry")) for m in e["members"] if m["type"] == "way" and m.get("role") == "inner"]
            fl.append(dict(id=-e["id"], t=t, a=a, i=i))
    d = dict(flaechen=fl, laeufe=li, wege=we)
    AUSZUG.write_text(json.dumps(d))
    return d


def flaeche(f):
    """Umriss (mit Inseln) aus Ringen oder Ringstuecken."""
    def zu(ls):
        ls = [l for l in ls if len(l) > 1]
        ganz = [Polygon(l) for l in ls if len(l) > 3 and l[0] == l[-1]]
        rest = [LineString(l) for l in ls if not (len(l) > 3 and l[0] == l[-1])]
        if rest:
            ganz += list(polygonize(unary_union(rest)))
        return unary_union([make_valid(g) for g in ganz]) if ganz else Polygon()
    g = zu(f["a"])
    if f["i"]:
        g = g.difference(zu(f["i"]))
    return nur_flaechen(g.intersection(WELT))


def nur_flaechen(g):
    ps = [p for p in getattr(g, "geoms", [g]) if p.geom_type in ("Polygon", "MultiPolygon") and not p.is_empty]
    ps = [q for p in ps for q in getattr(p, "geoms", [p]) if q.area > 1]
    return MultiPolygon(ps)


# ---------------------------------------------------------------- Raster-Helfer
def raster(poly, r, rand=8):
    """Maske eines Umrisses; Pixelmitten liegen auf ganzzahligen Vielfachen von r ab Weltecke. -> maske, i0, j0"""
    a, b, c, d = poly.bounds
    i0 = max(0, int((a - X0 - rand) // r)); j0 = max(0, int((b - Z0 - rand) // r))
    i1 = min((X1 - X0) // r, int((c - X0 + rand) // r) + 1); j1 = min((Z1 - Z0) // r, int((d - Z0 + rand) // r) + 1)
    tr = Affine(r, 0, X0 + (i0 - 0.5) * r, 0, r, Z0 + (j0 - 0.5) * r)
    m = rasterize([(poly, 1)], out_shape=(j1 - j0 + 1, i1 - i0 + 1), transform=tr, dtype="uint8").astype(bool)
    return m, i0, j0, tr


def hoehen(L, i0, j0, n, m, r):
    """DGM (m, y) an den Pixelmitten von raster(): Mittel der 2 x 2 angrenzenden 1-m-Werte."""
    def nimm(dz, dx):
        jj = M + (j0 + np.arange(n)) * r + dz; ii = M + (i0 + np.arange(m)) * r + dx
        return np.asarray(L[jj[0]:jj[-1] + 1:r, ii[0]:ii[-1] + 1:r], np.float32)
    return (nimm(-1, -1) + nimm(-1, 0) + nimm(0, -1) + nimm(0, 0)) / 400 - Y0


def am_punkt(gitter4, x, z):
    """Bilinear aus einem 4-m-Knotengitter."""
    return map_coordinates(gitter4, [(np.asarray(z) - Z0) / SCHRITT, (np.asarray(x) - X0) / SCHRITT], order=1, mode="nearest")


def dgm_min(L, x, z, r=1):
    """Tiefster DGM-Wert im Umkreis r (m)."""
    i = np.clip(np.floor(np.asarray(x) - X0 + M).astype(int), r, L.shape[1] - 1 - r)
    j = np.clip(np.floor(np.asarray(z) - Z0 + M).astype(int), r, L.shape[0] - 1 - r)
    k = np.arange(-r, r + 1)
    v = np.stack([L[j + a, i + b] for a in k for b in k]).astype(np.float32)
    return v.min(0) / 100 - Y0


# ---------------------------------------------------------------- Elbe
def elbe_linie(d):
    """Mittellinie flussabwaerts (von Ost nach West), alle 25 m, leicht geglaettet."""
    ls = [LineString(l["p"]) for l in d["laeufe"] if l["t"].get("name") == "Elbe" and l["t"]["waterway"] == "river" and len(l["p"]) > 1]
    g = unary_union(ls)
    g = linemerge(g) if g.geom_type != "LineString" else g
    teile = [t for t in getattr(g.intersection(WELT), "geoms", [g.intersection(WELT)]) if t.geom_type == "LineString"]
    g = linemerge(teile) if len(teile) > 1 else teile[0]
    if g.geom_type != "LineString":
        g = max(g.geoms, key=lambda q: q.length)
    n = int(g.length // 25)
    p = np.array([g.interpolate(k / n, normalized=True).coords[0] for k in range(n + 1)])
    if p[0, 0] < p[-1, 0]:
        p = p[::-1]
    e = p[[0, -1]].copy()
    p = gaussian_filter1d(p, 3, axis=0, mode="nearest"); p[[0, -1]] = e
    return p


def elbe_spiegel(L, p):
    """Wasserstand laengs der Mittellinie (y), flussabwaerts nie steigend und geglaettet."""
    k = np.arange(-20, 21, 4)
    roh = np.array([np.median([dgm_min(L, x + k, np.full(len(k), z + q), 0) for q in k]) for x, z in p])
    s = median_filter(roh, 15, mode="nearest")
    # monoton (Mittel aus laufendem Minimum und Maximum), dann glatt
    s = 0.5 * (np.minimum.accumulate(s) + np.maximum.accumulate(s[::-1])[::-1])
    return roh, gaussian_filter1d(s, 12, mode="nearest")


def elbe_delta(gruppe, p, s, y):
    """Verschiebung (m) auf dem 4-m-Gitter, die das Ufergelaende auf den einen Elbspiegel y bringt."""
    m, *_ = raster(gruppe, SCHRITT, 99999)
    assert m.shape == (NZ, NX)
    ab = distance_transform_edt(~m).astype(np.float32) * SCHRITT
    j, i = np.nonzero(ab < GRENZE_DELTA)
    _, k = cKDTree(p).query(np.stack([X0 + i * SCHRITT, Z0 + j * SCHRITT], 1).astype(np.float32), k=8)
    t = np.clip((GRENZE_DELTA - ab[j, i]) / (GRENZE_DELTA - 12), 0, 1)
    aus = np.zeros((NZ, NX), np.float32)
    aus[j, i] = (y - s[k].mean(1)) * t * t * (3 - 2 * t)
    return aus


def elbe_wasser(L, delta, gruppe, y):
    """Genaue Wasserflaeche: OSM-Umriss, aber Buhnen und trockene Ufer aus dem DGM ausgespart, nasse Streifen daneben dazu."""
    r = 2
    m, i0, j0, tr = raster(gruppe.buffer(20), r)
    h = hoehen(L, i0, j0, *m.shape, r)
    jj, ii = np.meshgrid(np.arange(m.shape[0]), np.arange(m.shape[1]), indexing="ij")
    h += am_punkt(delta, X0 + (i0 + ii) * r, Z0 + (j0 + jj) * r).astype(np.float32)
    nass = binary_opening(m & (h < y + 0.18), np.ones((3, 3)))
    lb, n = label(nass)
    kern, *_ = raster(gruppe, r)
    kern2 = np.zeros_like(nass); a, b, c, _ = raster(gruppe, r)
    kern2[c - j0:c - j0 + a.shape[0], b - i0:b - i0 + a.shape[1]] = a
    gr = np.bincount(lb.ravel()); drin = np.bincount(lb.ravel(), kern2.ravel())
    gut = (gr * r * r > 400) & (drin > 0.4 * gr); gut[0] = False
    nass = gut[lb]
    # kleine Loecher (< 40 m2) zu
    lb, n = label(~nass); gr = np.bincount(lb.ravel()); klein = gr * r * r < 40; klein[0] = False
    nass |= klein[lb]
    g = unary_union([shape(s) for s, v in shapes(nass.astype("uint8"), mask=nass, transform=tr) if v])
    g = g.buffer(1.5).buffer(-3).buffer(1.5).simplify(0.9)
    return nur_flaechen(make_valid(g).intersection(WELT))


# ---------------------------------------------------------------- stehende Gewaesser
def see_spiegel(L, delta, g):
    """Wasserstand: haeufigster DGM-Wert der (eingeebneten) Flaeche, sonst unteres Zehntel; nie ueber dem Ufer."""
    r = 1 if g.area < 2e5 else 2
    m, i0, j0, _ = raster(g, r, 12)
    h = hoehen(L, i0, j0, *m.shape, r)
    c = g.representative_point(); dl = float(am_punkt(delta, [c.x], [c.y])[0])
    inn = h[m] if m.any() else h.ravel()
    v, n = np.unique(np.round(inn, 2), return_counts=True)
    eben = n.max() / n.sum()
    y = float(v[n.argmax()]) if eben > 0.3 else float(np.percentile(inn, 12)) + 0.05
    ab = distance_transform_edt(~m) * r
    ring = h[(ab > 2) & (ab <= 5)]
    if len(ring) > 5:
        y = min(y, float(np.percentile(ring, 15)))
    return y + dl, eben


# ---------------------------------------------------------------- Baeche und Graeben
STR_BREITE = dict(motorway=12, trunk=11, primary=9, secondary=8, tertiary=7, residential=6, unclassified=6, living_street=6, service=4.5,
                  pedestrian=6, track=3.5, footway=2.5, path=2, cycleway=3, steps=2.5)


def weg_breite(w):
    try:
        return float(str(w["w"]).replace("m", "").replace(",", "."))
    except ValueError:
        pass
    if w["r"]:
        return 5.0
    return max(STR_BREITE.get((w["h"] or "").replace("_link", ""), 4), 3.2 * float(w["ln"]) if str(w["ln"]).isdigit() else 0)


def bach_breite(t):
    try:
        return min(12.0, max(1.0, float(str(t["width"]).replace("m", "").replace(",", "."))))
    except (KeyError, ValueError):
        return dict(river=8.0, canal=5.0, stream=2.6).get(t["waterway"], 1.6)


def baeche(L, delta, d, seen):
    """Wasserlaeufe als duenne Baender in waagerechten Stufen (Spiegel je Stueck konstant)."""
    wege = [(LineString(w["p"]), weg_breite(w)) for w in d["wege"]
            if not w["br"] and not w["tu"] and w["h"] not in ("proposed", "construction", "corridor", "platform") and w["r"] not in ("abandoned", "razed", "platform", "proposed")]
    baum = STRtree([w[0] for w in wege])
    nass = unary_union([s for s in seen])
    # gleichnamige Stuecke verbinden, damit das Gefaelle durchlaeuft
    grp = {}
    for l in d["laeufe"]:
        t = l["t"]
        if t.get("name") == "Elbe" or len(l["p"]) < 2 or t.get("tunnel", "no") != "no" or t.get("covered") == "yes" or t.get("location") == "underground":
            continue
        grp.setdefault((t.get("name", ""), t["waterway"], bach_breite(t)), []).append(LineString(l["p"]))
    aus, stat = [], {}
    for (name, art, br), ls in sorted(grp.items()):
        g = linemerge(ls) if len(ls) > 1 else ls[0]
        for l in getattr(g, "geoms", [g]):
            l = l.intersection(WELT)
            for q in getattr(l, "geoms", [l]):
                if q.geom_type != "LineString" or q.length < (15 if name else 60):
                    continue
                n = max(2, int(q.length // 4)); w = np.linspace(0, q.length, n + 1)
                P = np.array([q.interpolate(v).coords[0] for v in w])
                h = dgm_min(L, P[:, 0], P[:, 1], 2) + am_punkt(delta, P[:, 0], P[:, 1])
                h = median_filter(h, min(9, n | 1), mode="nearest")
                if h[-1] > h[0] + 0.3 and h[n * 3 // 4:].mean() > h[:n // 4 + 1].mean() + 0.3:   # falsch herum gezeichnet
                    P, h = P[::-1], h[::-1]
                h = np.minimum.accumulate(h) + 0.08
                if n > 8:
                    P[1:-1] = gaussian_filter1d(P, 0.8, axis=0, mode="nearest")[1:-1]
                q = LineString(P)
                # Luecken: Wasserflaechen und Wege ohne Bruecke (Durchlass)
                zu = [wege[k][0].intersection(q).buffer(wege[k][1] / 2 + 1.2) for k in baum.query(q, predicate="intersects")]
                frei = np.ones(len(P), bool)
                pp = [Point(a) for a in P]
                if zu:
                    zu = unary_union(zu); frei &= np.array([not zu.covers(a) for a in pp])
                if nass.intersects(q):
                    frei &= np.array([not nass.covers(a) for a in pp])
                # Normalen fuer das Band
                T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-6)
                N = np.stack([-T[:, 1], T[:, 0]], 1); hb = max(br / 2, 1.5) + 0.9
                a = 0
                while a < len(P) - 1:
                    if not frei[a]:
                        a += 1; continue
                    b = a + 1
                    while b < len(P) - 1 and frei[b] and h[a] - h[b] < 0.3 and b - a < 40:
                        b += 1
                    if b - a >= 1 and (b - a > 1 or frei[b]):
                        y = float((h[a] + h[b]) / 2)
                        mitte = LineString(P[a:b + 1])
                        s = np.arange(a, b + 1)
                        # Stuetzpunkte ausduennen
                        nimm = [a] + [k for k in s[1:-1] if (k - a) % 3 == 0] + [b]
                        band = Polygon(np.concatenate([P[nimm] + N[nimm] * hb, (P[nimm] - N[nimm] * hb)[::-1]]))
                        if not band.is_valid:
                            band = max(nur_flaechen(make_valid(band)).geoms, key=lambda q: q.area)
                        aus.append(dict(n=name, k="stream", y=y, g=band, achse=mitte, art=art, t=0.3))
                        e = stat.setdefault(name or art, [0, 0.0]); e[0] += 1; e[1] += mitte.length
                    a = b
    return aus, stat


# ---------------------------------------------------------------- Ausgabe
def ring(c):
    """Flache Koordinatenliste, gegen den Uhrzeigersinn von oben (Norden oben), ohne doppelten Endpunkt."""
    c = np.round(np.asarray(c.coords)[:-1], 1) + 0.0
    f = np.sum(c[:, 0] * np.roll(c[:, 1], -1) - np.roll(c[:, 0], -1) * c[:, 1])
    if f > 0:
        c = c[::-1]
    return [round(float(v), 1) for v in c.ravel()]


def flussbreite(g, p):
    T = np.gradient(p, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True); N = np.stack([-T[:, 1], T[:, 0]], 1)
    aus = []
    for q, n in zip(p, N):
        s = LineString([q - n * 260, q + n * 260]).intersection(g)
        ts = [t for t in getattr(s, "geoms", [s]) if t.length > 0]
        aus.append(min((t for t in ts), key=lambda t: t.distance(Point(q))).length if ts else np.nan)
    aus = np.array(aus); ok = np.isfinite(aus)
    aus = np.interp(np.arange(len(aus)), np.nonzero(ok)[0], aus[ok])
    return gaussian_filter1d(median_filter(aus, 9, mode="nearest"), 2, mode="nearest")


def main():
    d = auszug(); L = lokal()
    fl = []
    for f in d["flaechen"]:
        t = f["t"]
        if t.get("landuse") == "basin" and t.get("natural") != "water" and "water" not in t or t.get("covered") == "yes" or t.get("water") == "wastewater" and False:
            continue
        if t.get("intermittent") == "yes" or t.get("location") == "underground":
            continue
        g = flaeche(f)
        if g.area >= 40:
            fl.append((g, t))
    print("Wasserflaechen OSM:", len(fl), "Laeufe:", len(d["laeufe"]))
    linie = elbe_linie(d); ll = LineString(linie)
    # Elbgruppe: von der Mittellinie aus alles, was zusammenhaengt (Haefen, Altarme mit Anschluss)
    ist = [g.intersection(ll).length > 100 for g, _ in fl]
    kern = unary_union([g for (g, _), i in zip(fl, ist) if i])
    roh, sp = elbe_spiegel(L, linie)
    elbe_y = round(float(np.median(sp)), 2)
    print(f"Elbe: {ll.length:.0f} m Mittellinie, Spiegel {sp[0]:.2f} -> {sp[-1]:.2f}, Median {elbe_y}")
    wechsel = True
    while wechsel:
        wechsel = False
        for k, (g, t) in enumerate(fl):
            if not ist[k] and g.distance(kern) < 1.0:
                y, eben = see_spiegel(L, np.zeros((NZ, NX), np.float32), g)
                c = g.representative_point(); lokal_y = sp[np.argmin(np.hypot(*(linie - [c.x, c.y]).T))]
                print("  grenzt an die Elbe:", t.get("name"), t.get("water"), f"{g.area:.0f} m2, y {y:.2f} gegen {lokal_y:.2f}")
                if abs(y - lokal_y) < 0.6:
                    ist[k] = True; kern = kern.union(g); wechsel = True
    delta = elbe_delta(kern, linie, sp, elbe_y)
    np.save(HIER / "elbe_delta.npy", delta)
    np.save(HIER / "elbe_spiegel.npy", np.column_stack([linie, roh, sp]))
    wasser = elbe_wasser(L, delta, kern, elbe_y)
    print(f"Elbflaeche OSM {kern.area / 1e4:.1f} ha, mit DGM-Ufer {wasser.area / 1e4:.1f} ha, Teile {len(wasser.geoms)}")
    k_ = [dict(n="Elbe", k="river", y=elbe_y, g=p, t=4.0, st=0.11) for p in wasser.geoms]

    # uebrige Flaechen; ueberlappende (doppelt erfasste) nur einmal
    rest = sorted([(g, t) for (g, t), i in zip(fl, ist) if not i], key=lambda q: -q[0].area)
    belegt = [wasser.buffer(UFER)]
    for g, t in rest:
        u = unary_union([b for b in belegt if b.intersects(g)])
        g = nur_flaechen(g.difference(u)) if not u.is_empty else g
        for p in g.geoms:
            if p.area < 40:
                continue
            y, eben = see_spiegel(L, delta, p)
            fluss = t.get("water") in ("river", "stream", "canal", "ditch") or t.get("waterway") == "riverbank"
            k_.append(dict(n=t.get("name", ""), k="stream" if fluss else "lake" if p.area > 8000 else "pond", y=y, g=p,
                           t=1.0 if fluss else 1.5 if p.area < 30000 else 2.5, st=0.3, eben=eben))
            belegt.append(p)
    st, stat = baeche(L, delta, d, [q["g"] for q in k_])
    for n, (a, b) in sorted(stat.items(), key=lambda q: -q[1][1]):
        print(f"  Lauf {n}: {a} Stuecke, {b:.0f} m")

    # Spiegelflaechen: um UFER verbreitert, ohne gegenseitige Ueberdeckung (sonst flimmert es)
    bodies, betten, fertig = [], [], []
    for q in k_ + st:
        betten.append(dict(n=q["n"], k=q["k"], y=round(q["y"], 3), t=q["t"], st=q.get("st", 0.3), g=to_wkt(q["g"], 1),
                           achse=to_wkt(q["achse"], 1) if "achse" in q else None))
    baum_ = []
    for q in k_:
        g = q["g"].buffer(UFER, join_style=1, quad_segs=2).intersection(WELT)
        nah = [b for b in baum_ if b.intersects(g)]
        if nah:
            g = g.difference(unary_union(nah).buffer(0.05))
        g = nur_flaechen(g.simplify(0.4 if q["k"] != "river" else 0.6))
        baum_.append(g)
        for p in g.geoms:
            if p.area > 20:
                bodies.append(dict(n=q["n"], k=q["k"], y=round(q["y"], 2), o=ring(p.exterior), h=[ring(i) for i in p.interiors if Polygon(i).area > 6]))
    seen = STRtree(baum_)
    for q in st:
        g = q["g"]
        nah = [baum_[k] for k in seen.query(g, predicate="intersects")]
        g = nur_flaechen(g.difference(unary_union(nah)).intersection(WELT)) if nah else nur_flaechen(g.intersection(WELT))
        for p in g.geoms:
            if p.area > 4:
                bodies.append(dict(n=q["n"], k="stream", y=round(q["y"], 2), o=ring(p.exterior), h=[]))
    breite = flussbreite(wasser, linie)
    aus = dict(bodies=bodies, river=dict(line=[round(float(v), 1) for v in linie.ravel()], width=[round(float(v), 1) for v in breite]))
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / "water.json").write_text(json.dumps(aus, separators=(",", ":"), ensure_ascii=False))
    (HIER / "betten.json").write_text(json.dumps(dict(elbeY=elbe_y, betten=betten)))
    z = {}
    for b in bodies:
        z[b["k"]] = z.get(b["k"], 0) + 1
    print("Koerper:", z, f"{(OUT / 'water.json').stat().st_size / 1e3:.0f} kB; Elbbreite {breite.min():.0f}-{breite.max():.0f} m")
    for b in sorted(k_, key=lambda q: -q["g"].area)[:60]:
        c = b["g"].representative_point()
        print(f"  {b['k']:6} {b['n'][:28]:28} y {b['y']:6.2f} eben {b.get('eben', 1):.2f} {b['g'].area:9.0f} m2  ({c.x:.0f},{c.y:.0f})")


if __name__ == "__main__":
    main()
