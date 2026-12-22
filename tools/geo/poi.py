"""Orte und Kleinobjekte aus OSM -> public/data/poi.json. Siehe docs/DATEN.md.

Aufruf: python poi.py       (nach roads.py, buildings*.py und trees.py erneut laufen lassen: nutzt deren Ergebnis, wenn vorhanden)

r = Blickrichtung wie im Client: 0 = Norden (-z), positiv nach links, also atan2(-dx, -dz) = Object3D.rotation.y eines nach -z schauenden Modells.
Läden, Lokale usw. in einem Gebäude stehen 0,15 m vor der straßenseitigen Fassade und schauen zur Straße.
Zusatzfelder (optional): t = OSM-Unterart (z. B. "supermarket", "restaurant"), s = [Länge, Breite] in m bei Plätzen (r = Längsachse).
"""
import json, math, re
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from scipy.spatial import cKDTree
from geo import *
from trees import osm, flaechen, lokal, wegbreite, sperrgeometrie, lod2_grundrisse

LAMPE_ABST, LAMPE_MAX = 28, 9000
IM_HAUS = {"shop", "food", "pub", "hotel", "museum", "pharmacy", "bakery", "atm"}
MUSEEN = {"Lutherhaus", "Melanchthonhaus", "Augusteum", "Wittenberg360"}        # in OSM nur als Sehenswürdigkeit eingetragen
EGAL_NAME = {"fuel": 60, "church": 40, "hotel": 15, "museum": 15}                 # innerhalb dieser Entfernung dasselbe, auch bei anderem Namen
KLASSE = {"trunk": 0, "primary": 0, "secondary": 1, "tertiary": 2, "unclassified": 3, "residential": 3, "living_street": 4,
          "pedestrian": 5, "service": 6, "track": 7, "cycleway": 8, "footway": 9, "path": 9, "steps": 10}


def art(t):
    """OSM-Tags -> [(k, Unterart)]"""
    a, s, to, le, hi = (t.get(k, "") for k in ("amenity", "shop", "tourism", "leisure", "historic"))
    L = []
    if s and s not in ("vacant", "no", "yes;vacant"): L.append(("bakery" if s in ("bakery", "pastry") else "shop", s))
    if a == "pharmacy": L.append(("pharmacy", a))
    if a in ("restaurant", "fast_food", "cafe", "ice_cream", "food_court", "biergarten"): L.append(("food", a))
    if a in ("pub", "bar", "nightclub"): L.append(("pub", a))
    if a == "bank":
        L.append(("shop", a))
        if t.get("atm") == "yes": L.append(("atm", a))
    if a == "atm": L.append(("atm", a))
    if to in ("hotel", "hostel", "guest_house", "motel", "apartment"): L.append(("hotel", to))
    sehen = to == "attraction"; na = t.get("name", "")
    if to in ("museum", "gallery") or a == "planetarium" or (sehen and na in MUSEEN): L.append(("museum", to or a))
    if a == "place_of_worship" or (t.get("building") in ("church", "chapel", "cathedral") and "Schloss " not in na): L.append(("church", t.get("religion", "") or "church"))
    if a in ("school", "kindergarten", "university", "college", "music_school", "driving_school"): L.append(("school", a))
    if t.get("highway") == "bus_stop" or (t.get("public_transport") == "platform" and t.get("bus") == "yes"): L.append(("bus_stop", "bus"))
    if a == "bench": L.append(("bench", ""))
    if t.get("highway") == "street_lamp": L.append(("lamp", ""))
    if le == "playground": L.append(("playground", ""))
    sp = t.get("sport", "")
    if le == "pitch":
        L.append(("pitch_basketball" if "basketball" in sp or sp == "streetball" else "table_tennis" if "table_tennis" in sp else "pitch_tennis" if "tennis" in sp else "pitch", sp))
    if a == "parking" and t.get("access") not in ("private", "no") and t.get("parking") not in ("lane", "street_side", "underground"): L.append(("parking", t.get("parking", "")))
    if a == "fuel": L.append(("fuel", t.get("brand", "")))
    if a in ("waste_basket", "waste_disposal"): L.append(("bin", ""))
    if a == "fountain": L.append(("fountain", ""))
    if hi in ("monument", "memorial", "wayside_cross", "wayside_shrine", "boundary_stone", "milestone") or to == "artwork" or (sehen and na and na not in MUSEEN):
        L.append(("monument", hi if hi not in ("", "yes") else to))
    if to == "information": L.append(("info", t.get("information", "")))
    if t.get("man_made") == "pier": L.append(("pier", ""))
    if le == "slipway": L.append(("slipway", ""))
    if to == "viewpoint": L.append(("viewpoint", ""))
    if a == "post_box": L.append(("postbox", t.get("operator", "")))
    if t.get("emergency") == "fire_hydrant": L.append(("hydrant", t.get("fire_hydrant:type", "")))
    if t.get("landuse") == "allotments": L.append(("allotment", ""))
    return L


def blick(dx, dz): return math.atan2(-dx, -dz)


def himmelsrichtung(v):
    """OSM direction (Grad oder N/NE/...) -> rad oder None"""
    T = {n: i * 22.5 for i, n in enumerate("N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW".split())}
    try: g = T[v.upper()] if v.upper() in T else float(v)
    except (ValueError, AttributeError): return None
    return blick(math.sin(math.radians(g)), -math.cos(math.radians(g)))


class Strassen:
    """Kanten aus roads.json, sonst aus OSM: Linie, Breite, Klasse, Name."""
    def __init__(self, o):
        f = OUT / "roads.json"; self.l = []
        if f.exists():
            d = json.loads(f.read_text())
            for e in d["edges"]:
                p = np.array(e["p"], float).reshape(-1, 2)
                if len(p) > 1 and not e.get("tu"): self.l.append((p, e["w"], e["c"], d["names"][e["n"]] if e["n"] >= 0 else "", bool(e.get("br"))))
        else:
            for _, t, p in o["w"]:
                k = KLASSE.get(t.get("highway", "").replace("_link", ""))
                if k is None or t.get("tunnel", "no") != "no" or t.get("area") == "yes": continue
                self.l.append((np.column_stack(utm32_to_local(p[:, 0], p[:, 1])), wegbreite(t), k, t.get("name", ""), t.get("bridge", "no") != "no"))
        self.ln = np.array([LineString(x[0]) for x in self.l], object); self.k = np.array([x[2] for x in self.l]); self.w = np.array([x[1] for x in self.l], float)
        self.fahr = np.nonzero(self.k <= 6)[0]; self.alle = np.arange(len(self.l))
        self.b_fahr, self.b_alle = shapely.STRtree(self.ln[self.fahr]), shapely.STRtree(self.ln)
        print("Straßen:", len(self.l), "aus", f.name if f.exists() else "OSM", flush=True)

    def nah(self, x, z, name="", r=70, alle=False):
        """Beste Straße: (Index, Abstand, Punkt darauf). Gleicher Straßenname wird bevorzugt, Zufahrten benachteiligt."""
        q = Point(x, z); idx, baum = (self.alle, self.b_alle) if alle else (self.fahr, self.b_fahr); best = None
        for i in idx[baum.query(q.buffer(r))]:
            d = q.distance(self.ln[i])
            if d > r: continue
            c = d + (0 if alle else (12 if self.k[i] == 6 else 0)) - (35 if name and self.l[i][3] == name else 0)
            if best is None or c < best[0]: best = (c, i, d)
        if not best: return None
        s = self.ln[best[1]].interpolate(self.ln[best[1]].project(q))
        return best[1], best[2], (s.x, s.y)


class Haeuser:
    """Grundrisse mit Nummer: aus public/data/buildings, sonst OSM (Nummer None)."""
    def __init__(self, o):
        self.g, self.i = [], []
        for f in (OUT / "buildings").glob("*_*.json"):
            tx, tz = map(int, f.stem.split("_"))
            for b in json.loads(f.read_text())["b"]:
                p = np.array(b["p"], float).reshape(-1, 2) / 10 + (X0 + tx * TILE, Z0 + tz * TILE)
                if len(p) > 2 and (g := Polygon(p)).is_valid: self.g.append(g); self.i.append(b["i"])
        self.echt = bool(self.g)
        if not self.g:
            self.g = [lokal(q) for _, g in flaechen(o, lambda t: "building" in t) for q in getattr(g, "geoms", [g]) if q.geom_type == "Polygon"]; self.i = [None] * len(self.g)
        self.g = np.array(self.g, object); self.t = shapely.STRtree(self.g)
        print("Häuser:", len(self.g), "aus", "buildings/" if self.echt else "OSM", flush=True)

    def bei(self, x, z, r):
        """Haus, das den Punkt enthält oder höchstens r m entfernt ist."""
        i, d = self.t.query_nearest(Point(x, z), max_distance=r, return_distance=True)
        if not len(i): return None
        return min(i, key=lambda k: self.g[k].area)


def fassade(g, x, z, ziel, linie):
    """Punkt 0,15 m vor der straßenseitigen Wand nahe (x, z) und Blickrichtung: (x, z, r) oder None."""
    p = np.array(shapely.geometry.polygon.orient(g).exterior.coords); best = None
    for a, b in zip(p[:-1], p[1:]):
        L = np.hypot(*(b - a))
        if L < 1.6: continue
        u = (b - a) / L; n = np.array([u[1], -u[0]])              # Normale nach außen (Ring gegen den Uhrzeigersinn in x,z)
        s = np.clip((np.array([x, z]) - a) @ u, min(.8, L / 2), L - min(.8, L / 2)); c = a + u * s
        q = linie.interpolate(linie.project(Point(c))); v = np.array([q.x, q.y]) - c; d = np.hypot(*v) or 1e-6
        k = .6 * np.hypot(*(c - (x, z))) + d + 30 * (1 - (v @ n) / d)
        if best is None or k < best[0]: best = (k, c + n * .15, n, (v @ n) / d)
    if not best or best[3] < .2: return None
    return float(best[1][0]), float(best[1][1]), blick(*best[2])


def achse(g):
    """Längsachse und Maße einer Fläche: (r, [Länge, Breite])."""
    p = np.array(g.minimum_rotated_rectangle.exterior.coords)[:3]
    a, b = p[1] - p[0], p[2] - p[1]
    if np.hypot(*a) < np.hypot(*b): a, b = b, a
    return blick(*a), [round(float(np.hypot(*a)), 1), round(float(np.hypot(*b)), 1)]


def lampen(S, H, o, vorhanden):
    """Laternen alle 28 m wechselseitig an Straßen der Klassen 0..5 in bebautem Gebiet, wo OSM keine hat."""
    mitten = np.array([g.centroid.coords[0] for g in H.g if g.area > 30])
    dunkel = [lokal(LineString(p)).buffer(4) for _, t, p in o["w"] if "highway" in t and t.get("lit") == "no"]
    hell = [lokal(LineString(p)).buffer(4) for _, t, p in o["w"] if "highway" in t and t.get("lit") == "yes"]
    in_ = lambda geo, x, z: bool(geo) and bool(len(geo.query(Point(x, z), predicate="intersects")))
    dunkel, hell = (shapely.STRtree(v) if v else None for v in (dunkel, hell))
    haus = cKDTree(mitten); sperre = sperrgeometrie()
    sperre = [(n, t) for n, t in sperre if n != "Straßen"]
    # die eigene Straße zählt bis zum Fahrbahnrand, querende ebenso
    fahrbahn = shapely.STRtree([self_.buffer(w / 2 + .15) for self_, w, k in zip(S.ln, S.w, S.k) if k <= 6])
    baeume = None
    if (OUT / "trees.bin").exists():
        b = np.fromfile(OUT / "trees.bin", "<i2").reshape(-1, 4); baeume = cKDTree(b[b[:, 3] != 5][:, :2] / 5)
    raster = {}
    def frei(x, z, r=17):
        kx, kz = int(x // r), int(z // r)
        return all((x - a) ** 2 + (z - b) ** 2 >= r * r for i in (-1, 0, 1) for j in (-1, 0, 1) for a, b in raster.get((kx + i, kz + j), ()))
    def merke(x, z, r=17): raster.setdefault((int(x // r), int(z // r)), []).append((x, z))
    for x, z in vorhanden: merke(x, z)
    kand = []
    for nr, (p, w, k, name, br) in enumerate(S.l):
        if k > 5 or br: continue
        ln = S.ln[nr]; L = ln.length
        if L < 12: continue
        m = max(1, round(L / LAMPE_ABST))
        for i in range(m):
            s = (i + .5) * L / m; seite = 1 if (i + nr) % 2 else -1
            for ds, sg in ((0, 1), (0, -1), (3, 1), (-3, 1), (3, -1), (-3, -1)):
                if not 1 < s + ds < L - 1: continue
                a, b = ln.interpolate(s + ds - .5), ln.interpolate(s + ds + .5); u = np.array([b.x - a.x, b.y - a.y]); u /= np.hypot(*u) or 1
                v = np.array([-u[1], u[0]]) * seite * sg; x, z = (a.x + b.x) / 2 + v[0] * (w / 2 + .55), (a.y + b.y) / 2 + v[1] * (w / 2 + .55)
                if not (X0 + 2 < x < X1 - 2 and Z0 + 2 < z < Z1 - 2): continue
                if in_(fahrbahn, x, z) or any(in_(t, x, z) for _, t in sperre): continue
                if baeume is not None and baeume.query((x, z))[0] < .9: continue
                nah = haus.query((x, z))[0]
                if in_(dunkel, x, z) or not (nah < 45 or in_(hell, x, z)): break
                kand.append((k * 250 + math.hypot(x, z), x, z, blick(-v[0], -v[1]))); break
    kand.sort(); aus = []
    for _, x, z, r in kand:
        if len(aus) + len(vorhanden) >= LAMPE_MAX: break
        if frei(x, z): merke(x, z); aus.append({"k": "lamp", "n": "", "x": x, "z": z, "r": r})
    print("Laternen:", len(vorhanden), "aus OSM,", len(aus), "ergänzt von", len(kand), "Kandidaten", flush=True)
    return aus


def main():
    o = osm(); S, H = Strassen(o), Haeuser(o); P = []
    roh = [(t, Point(*utm32_to_local(e, n)), None) for _, t, e, n in o["n"] if art(t)]
    roh += [(t, g.representative_point(), g) for t, g in ((t, lokal(g)) for t, g in flaechen(o, lambda t: bool(art(t))))]
    linien = [(t, lokal(LineString(p))) for _, t, p in o["w"] if t.get("man_made") == "pier" or t.get("leisure") == "slipway"]
    roh += [(t, l.interpolate(.5, normalized=True), l) for t, l in linien if not (l.is_ring and t.get("man_made") == "pier")]
    for t, p, g in roh:
        for k, unter in art(t):
            x, z = p.x, p.y
            if not (X0 < x < X1 and Z0 < z < Z1): continue
            q = {"k": k, "n": t.get("name") or t.get("brand") or (t.get("operator", "") if k in ("atm", "shop", "fuel") else "") or "", "x": x, "z": z}
            if k == "bus_stop": q["n"] = re.sub(r"^(Lutherstadt )?Wittenberg( \(Lutherstadt\)| Lutherstadt)?[, ]+(?=\S)", "", q["n"])
            if unter: q["t"] = unter
            q["_f"] = g is not None; q["_str"] = t.get("addr:street", ""); q["_r"] = himmelsrichtung(t.get("direction"))
            if g is not None and k.split("_")[0] in ("pitch", "table", "playground", "parking") and g.area > 1: q["r"], q["s"] = achse(g)
            if g is not None and g.geom_type == "LineString": q["r"] = blick(*(np.array(g.coords[-1]) - g.coords[0]))
            P.append(q)
    # Doppelte (Knoten und Fläche, zwei Haltestellenobjekte) zusammenfassen; Knoten geht vor
    P.sort(key=lambda q: q["_f"]); fertig, je = [], {}
    for q in P:
        r = {"bus_stop": 12, "bench": 1, "bin": 1, "hydrant": 2, "lamp": 3, "parking": 5}.get(q["k"], 60)
        ab = lambda a: math.hypot(a["x"] - q["x"], a["z"] - q["z"])
        nah = [a for a in je.get(q["k"], []) if (a["n"] == q["n"] and ab(a) < (r if q["n"] or r < 60 else 4)) or ab(a) < EGAL_NAME.get(q["k"], 0)]
        if nah:
            nah[0]["n"] = nah[0]["n"] or q["n"]
            if "s" in q: nah[0].setdefault("s", q["s"])
            continue
        je.setdefault(q["k"], []).append(q); fertig.append(q)
    P = fertig
    for q in P:
        k = q["k"]; x, z = q["x"], q["z"]
        if k in IM_HAUS or k in ("church", "school"):
            h = H.bei(x, z, 4 if k in IM_HAUS else 1); s = S.nah(x, z, q["_str"])
            if s: q["r"] = blick(s[2][0] - x, s[2][1] - z)
            if h is not None:
                if H.i[h] is not None: q["b"] = H.i[h]
                if s and k in IM_HAUS and (f := fassade(H.g[h], x, z, s[2], S.ln[s[0]])): q["x"], q["z"], q["r"] = f
        elif k in ("bus_stop", "bench", "bin", "lamp", "info", "postbox", "hydrant", "monument", "fountain", "fuel", "viewpoint", "table_tennis") and "r" not in q:
            s = S.nah(x, z, r=40, alle=k not in ("bus_stop", "fuel", "lamp"))
            if s:
                i, d, (sx, sz) = s; rand = S.w[i] / 2 + (.9 if k == "bus_stop" else .5)
                if d < rand and k not in ("monument", "fountain", "hydrant") and S.k[i] != 5:      # steht auf der Fahrbahn: an den Rand setzen
                    v = np.array([x - sx, z - sz]) if d > .3 else None
                    if v is None:
                        a, b = S.ln[i].interpolate(max(0, S.ln[i].project(Point(sx, sz)) - 1)), S.ln[i].interpolate(S.ln[i].project(Point(sx, sz)) + 1)
                        v = np.array([-(b.y - a.y), b.x - a.x])
                    v = v / (np.hypot(*v) or 1); q["x"], q["z"] = x, z = sx + v[0] * rand, sz + v[1] * rand
                q["r"] = blick(sx - x, sz - z)
            if q["_r"] is not None: q["r"] = q["_r"]
    # mehrere Läden am selben Fassadenpunkt auseinanderziehen
    belegt = []
    for q in P:
        if q["k"] not in IM_HAUS or "r" not in q: continue
        u = np.array([math.cos(q["r"]), -math.sin(q["r"])]); p0 = np.array([q["x"], q["z"]])
        for s in (0, 3, -3, 6, -6, 9, -9):
            p = p0 + u * s
            if all(np.hypot(*(p - b)) > 2.4 for b in belegt) and (s == 0 or (h := H.bei(*p, .4)) is not None and h == H.bei(*p0, .4)): break
        else: p = p0
        q["x"], q["z"] = map(float, p); belegt.append(p)
    P += lampen(S, H, o, [(q["x"], q["z"]) for q in P if q["k"] == "lamp"])
    P.sort(key=lambda q: (q["k"], q["x"]))
    aus = [{a: (round(v, 2) if a in "xzr" else v) for a, v in q.items() if not a.startswith("_")} for q in P]
    (OUT / "poi.json").write_text(json.dumps({"poi": aus}, ensure_ascii=False, separators=(",", ":")))
    zahl = {}
    for q in aus: zahl[q["k"]] = zahl.get(q["k"], 0) + 1
    print("poi.json:", len(aus), (OUT / "poi.json").stat().st_size, "Byte;", zahl, "; mit Gebäude:", sum("b" in q for q in aus), flush=True)


if __name__ == "__main__":
    main()
