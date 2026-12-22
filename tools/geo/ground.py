"""Bodenklassen ground.png (2 m/px, 5120 x 3840, siehe docs/DATEN.md) aus OSM-Flaechen und Luftbild.

Aufruf:  python ground.py            (braucht cache/osm.json und cache/dop_2m.png; terrain.bin wird genutzt, wenn vorhanden)
Reihenfolge: OSM-Flaechen (gross zuerst) -> Verfeinerung gruen/versiegelt aus dem Luftbild -> Plaetze und Altstadtpflaster
-> Gleisschotter -> Gewaesser und Sandbuhnen. Normale Strassen werden nicht eingetragen (eigene Meshes).
"""
import json, pickle, sys
import numpy as np
from PIL import Image
from rasterio.features import rasterize
from rasterio.transform import Affine
from scipy import ndimage as ndi
from shapely.geometry import LineString, Polygon, MultiPolygon
from shapely.ops import polygonize, unary_union
from shapely.validation import make_valid
from geo import *

Image.MAX_IMAGE_PIXELS = None
WIESE, ACKER, WALD, SIEDLUNG, GEWERBE, SAND, PFLASTER, ASPHALT, WASSER, SPORT, PARK, KOPFSTEIN, SCHOTTER, AUE = range(14)
RES, W, H = 2, 5120, 3840
TF = Affine(RES, 0, X0, 0, RES, Z0)
HIER = CACHE / "luftbild"
KOPF = {"sett", "cobblestone", "unhewn_cobblestone", "cobblestone:flattened", "pebblestone"}
PLATTEN = {"paving_stones", "paving_stones:lanes", "concrete:plates", "bricks", "brick", "wood"}
LOSE = {"gravel", "fine_gravel", "compacted", "dirt", "earth", "ground", "unpaved", "grass_paver"}

# Altstadt innerhalb des Wallrings, lokale Meter
ALTSTADT = Polygon([(-470, -50), (-440, 85), (-300, 95), (-190, 130), (60, 160), (190, 215), (330, 225), (500, 260), (640, 310),
                    (760, 330), (800, 190), (690, 90), (560, 20), (430, -45), (330, -85), (240, -190), (120, -290), (60, -330),
                    (-100, -300), (-190, -230), (-300, -120), (-360, -50)])


# ---------------------------------------------------------------- OSM
def _punkt(d):
    return (d["lat"], d["lon"]) if len(d) == 2 and "lat" in d else d


def osm_formen():
    """Alle benoetigten OSM-Formen in lokalen Metern: Liste (tags, shapely-Geometrie). Mit Zwischenspeicher."""
    quelle, f = CACHE / "osm.json", HIER / "osm_formen.pkl"
    if f.exists() and f.stat().st_mtime > quelle.stat().st_mtime:
        return pickle.loads(f.read_bytes())
    schluessel = ("landuse", "natural", "leisure", "amenity", "highway", "railway", "waterway", "water", "place", "building", "building:part",
                  "man_made", "power", "tourism", "area:highway", "surface", "public_transport", "historic", "sport")
    aus = []

    def ring(g):
        a = np.array([p for p in g if p], float).reshape(-1, 2)
        x, z = to_local(a[:, 0], a[:, 1])
        return np.column_stack([x, z])

    def nah(a):
        return len(a) > 1 and a[:, 0].max() > X0 - 50 and a[:, 0].min() < X1 + 50 and a[:, 1].max() > Z0 - 50 and a[:, 1].min() < Z1 + 50

    for e in json.loads(quelle.read_text(), object_hook=_punkt)["elements"]:
        t = e.get("tags") or {}
        if not any(k in t for k in schluessel):
            continue
        if e["type"] == "way" and e.get("geometry"):
            a = ring(e["geometry"])
            if not nah(a):
                continue
            zu = len(a) > 3 and np.allclose(a[0], a[-1])
            linie = ("highway" in t or "railway" in t or "waterway" in t) and t.get("area") != "yes" and \
                    not ({"landuse", "natural", "leisure", "amenity", "building"} & set(t)) and t.get("waterway") != "riverbank" \
                    and t.get("railway") != "platform"
            aus.append((t, Polygon(a) if zu and not linie else LineString(a)))
        elif e["type"] == "relation" and t.get("type") in ("multipolygon", None) and "boundary" not in t:
            ls = {"outer": [], "inner": []}
            for m in e.get("members", []):
                if m["type"] == "way" and m.get("geometry"):
                    a = ring(m["geometry"])
                    if len(a) > 1:
                        ls["inner" if m.get("role") == "inner" else "outer"].append(LineString(a))
            au = unary_union([make_valid(p) for p in polygonize(unary_union(ls["outer"]))]) if ls["outer"] else None
            if au is None or au.is_empty:
                continue
            if ls["inner"]:
                au = au.difference(unary_union([make_valid(p) for p in polygonize(unary_union(ls["inner"]))]))
            if nah(np.array(au.bounds).reshape(2, 2)):
                aus.append((t, au))
    aus = [(t, g if g.is_valid else make_valid(g)) for t, g in aus]
    f.write_bytes(pickle.dumps(aus))
    return aus


def maske(geoms, beruehrt=False):
    geoms = [g for g in geoms if g is not None and not g.is_empty]
    if not geoms:
        return np.zeros((H, W), bool)
    return rasterize(((g, 1) for g in geoms), (H, W), transform=TF, all_touched=beruehrt, dtype="uint8").astype(bool)


def ist_flaeche(g):
    return isinstance(g, (Polygon, MultiPolygon)) or (g.geom_type == "GeometryCollection" and g.area > 0)


def belag(t, sonst):
    s = t.get("surface", "")
    if s in KOPF: return KOPFSTEIN
    if s in PLATTEN: return PFLASTER
    if s in LOSE: return GEWERBE
    if s in ("asphalt", "concrete", "tartan", "acrylic", "chipseal"): return ASPHALT
    if s in ("grass", "artificial_turf"): return WIESE
    if s == "sand": return SAND
    return sonst


def flaechenklasse(t):
    """Bodenklasse einer OSM-Flaeche oder None. Gewaesser, Gleise und Gebaeude kommen gesondert."""
    if "building" in t or "building:part" in t: return None
    lu, na, le, am, hw = (t.get(k, "") for k in ("landuse", "natural", "leisure", "amenity", "highway"))
    if hw or t.get("area:highway"):
        return belag(t, PFLASTER if hw in ("pedestrian", "footway", "living_street", "platform", "steps", "cycleway") else ASPHALT)
    if t.get("railway") == "platform" or t.get("public_transport") == "platform": return PFLASTER
    if am == "parking": return belag(t, ASPHALT)
    if am in ("fuel", "bus_station", "car_wash"): return ASPHALT
    if am == "marketplace" or t.get("place") == "square": return belag(t, PFLASTER)
    if am == "grave_yard" or lu == "cemetery": return PARK
    if le == "pitch":
        s = t.get("surface", ""); sp = t.get("sport", "")
        if s in ("sand",) or "beach" in sp: return SAND
        if s in ("clay", "fine_gravel", "gravel", "dirt", "compacted", "cinder"): return SAND
        if s in ("asphalt", "concrete", "tartan", "acrylic", "paving_stones", "rubber"): return ASPHALT
        if not s and any(k in sp for k in ("tennis", "basketball", "skateboard", "multi", "streetball")): return ASPHALT
        return SPORT
    if le == "track": return ASPHALT if t.get("surface") not in ("grass", "dirt", "ground") else SPORT
    if le == "playground": return SAND if t.get("surface") == "sand" else PARK
    if le in ("park", "garden"): return PARK if not (le == "garden" and t.get("garden:type") == "residential") else SIEDLUNG
    if le in ("sports_centre", "stadium"): return SIEDLUNG
    if le in ("dog_park", "common", "recreation_ground", "golf_course"): return WIESE
    if le == "schoolyard": return PFLASTER
    if na in ("sand", "beach", "shoal"): return SAND
    if na == "wetland" : return AUE
    if na in ("wood", "scrub"): return WALD
    if na in ("grassland", "heath", "meadow"): return WIESE
    if na in ("bare_rock", "scree"): return GEWERBE
    if na in ("shrubbery", "tree_group"): return PARK
    if lu in ("residential", "allotments", "farmyard", "religious", "education", "military", "institutional", "civic_admin", "healthcare"): return SIEDLUNG
    if lu in ("commercial", "retail", "industrial", "port", "depot", "construction", "brownfield", "landfill", "quarry"): return GEWERBE
    if lu == "garages": return ASPHALT
    if lu in ("farmland", "plant_nursery", "vineyard", "greenhouse_horticulture"): return ACKER
    if lu in ("meadow", "grass", "village_green", "recreation_ground", "greenfield", "orchard", "animal_keeping"): return WIESE
    if lu == "forest": return WALD
    if lu == "flowerbed": return PARK
    if am in ("school", "kindergarten", "college", "university", "hospital", "clinic", "nursing_home", "social_facility", "community_centre"): return SIEDLUNG
    if t.get("man_made") in ("wastewater_plant", "water_works", "works") or t.get("power") in ("substation", "plant"): return GEWERBE
    if t.get("tourism") in ("camp_site", "caravan_site"): return WIESE
    if t.get("tourism") == "zoo": return PARK
    if le == "water_park": return SIEDLUNG
    if am == "bicycle_parking": return PFLASTER
    return None


# ---------------------------------------------------------------- Luftbild
def lab(rgb):
    c = rgb.astype(np.float32) / 255
    c = np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)
    M = np.float32([[.4124, .3576, .1805], [.2126, .7152, .0722], [.0193, .1192, .9505]])
    f = np.cbrt(np.maximum(c @ M.T / np.float32([.9505, 1, 1.089]), .001))
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1).astype(np.float32)


def luftbild_merkmale():
    """L, Gruenwert v (ueber 1,8 = bewachsen, darunter grau/versiegelt), b"""
    a = np.asarray(Image.open(CACHE / "dop_2m.png").convert("RGB"))
    L = np.empty((H, W), np.float32); v = L.copy(); b = L.copy()
    for i in range(0, H, 480):
        q = lab(a[i:i + 480])
        L[i:i + 480], b[i:i + 480] = q[..., 0], q[..., 2]
        v[i:i + 480] = -q[..., 1] + .35 * (q[..., 2] - 4)
    return L, v, b


def mittel_ohne(w, gueltig, sigma):
    """Gaussmittel nur ueber gueltige Pixel (Daecher, Strassen, Schatten bleiben aussen vor)."""
    g = gueltig.astype(np.float32)
    n = ndi.gaussian_filter(g, sigma)
    return ndi.gaussian_filter(np.where(gueltig, w, 0).astype(np.float32), sigma) / np.maximum(n, 1e-3), n


def grosse(m, minpx):
    """Nur zusammenhaengende Flaechen ab minpx Pixeln."""
    l, n = ndi.label(m)
    if n == 0: return m
    k = np.bincount(l.ravel()) >= minpx; k[0] = False
    return k[l]


BREITE = {"primary": 10, "secondary": 8, "tertiary": 7.5, "residential": 7, "unclassified": 6, "living_street": 6, "pedestrian": 8,
          "service": 4.5, "track": 3.5, "footway": 2.5, "path": 2, "cycleway": 2.5}


def breite(t):
    """Fahrbahnbreite in m aus Tags oder Klasse."""
    try: return max(3., float(t["lanes"]) * 3.6 + (2 if t.get("oneway") == "yes" else 0))
    except (KeyError, ValueError): return BREITE.get(t["highway"].removesuffix("_link"), 3)


def bruecken_flaechen(formen, rand):
    """Grundriss der Strassen- und Bahnbruecken samt Rand (m)."""
    aus = []
    for t, f in formen:
        if t.get("man_made") == "bridge" and ist_flaeche(f):
            if f.area > 150: aus.append(f.buffer(rand))
        elif f.geom_type != "LineString" or t.get("bridge", "no") == "no" or f.length < 15: continue      # keine Trittplatten ueber Rinnen
        elif t.get("highway"): aus.append(f.buffer(breite(t) / 2 + rand))
        elif t.get("railway") == "rail": aus.append(f.buffer(3 + rand))
    return aus


def main():
    formen = osm_formen()
    print(len(formen), "OSM-Formen", flush=True)
    L, v, b = luftbild_merkmale()

    # Grundklassen: grosse Flaechen zuerst, Details oben drauf
    fl = [(g.area, k, g) for t, g in formen if ist_flaeche(g) and (k := flaechenklasse(t)) is not None]
    fl.sort(key=lambda q: -q[0])
    g = rasterize(((q[2], q[1]) for q in fl), (H, W), transform=TF, fill=255, dtype="uint8")
    unbekannt = g == 255
    g[unbekannt] = WIESE
    print("ohne OSM-Flaeche: %.1f %%" % (unbekannt.mean() * 100), flush=True)

    haus = maske([f for t, f in formen if "building" in t and ist_flaeche(f)], True)
    haus = ndi.binary_dilation(haus)
    strassen = [(t, f) for t, f in formen if "highway" in t and f.geom_type == "LineString"]
    fahr = [(t, f) for t, f in strassen if t["highway"].removesuffix("_link") in BREITE and t["highway"] not in ("path", "footway", "track")]
    strasse = maske([f.buffer(breite(t) / 2 + 1) for t, f in fahr])
    # Bruecken und Trassen: dort zaehlt das Luftbild nicht, die Klasse kommt aus der Umgebung
    bruecke = maske(bruecken_flaechen(formen, 3))
    trasse = bruecke | maske([f.buffer(breite(t) / 2 + 5) for t, f in fahr] + [f.buffer(8) for t, f in formen if t.get("railway") == "rail"])

    # Aue: tief liegendes, mit der Elbe verbundenes Gelaende
    fluss = [f for t, f in formen if ist_flaeche(f) and (t.get("natural") == "water" and t.get("water") in ("river", "oxbow") or t.get("waterway") == "riverbank"
             or (t.get("natural") == "water" and "Elbe" in t.get("name", "")))]
    elbe = maske(fluss)
    aue, hoehe = np.zeros((H, W), bool), None
    tb = OUT / "terrain.bin"
    if tb.exists():
        h = np.fromfile(tb, "<i2").reshape(1921, 2561) / 100
        hoehe = ndi.zoom(h[:-1, :-1].astype(np.float32), 2, order=1, grid_mode=True, mode="nearest")
        # Uferlinie und Vorlandhoehe je Spalte (der Spiegel faellt von Ost nach West)
        def laengs(m, q):
            w = np.array([np.percentile(hoehe[m[:, j], j], q) if m[:, j].any() else np.nan for j in range(W)])
            ok = np.isfinite(w)
            return ndi.gaussian_filter1d(np.interp(np.arange(W), np.flatnonzero(ok), w[ok]), 150)[None].astype(np.float32)
        weit = ndi.binary_dilation(elbe, iterations=12)
        spalten = laengs(weit & ~ndi.binary_dilation(elbe, iterations=6), 50)
        ufer = laengs(ndi.binary_dilation(elbe, iterations=2) & ~elbe, 30)
        # Aue = vom Fluss aus erreichbar, ohne Deiche und Bahndaemme zu ueberschreiten
        damm = maske([f.buffer(4) for t, f in formen if t.get("man_made") in ("dyke", "embankment")], True)
        tief = ((hoehe < spalten + 2.5) & ~damm) | elbe
        lb, _ = ndi.label(ndi.binary_opening(tief, iterations=3) | elbe)
        nr = np.unique(lb[elbe]); aue = np.isin(lb, nr[nr > 0])
        aue = ndi.binary_closing(aue, iterations=5)
        loch = ndi.binary_fill_holes(aue) & ~aue
        aue |= loch & ~grosse(loch, 20000)
        print("Aue: %.1f %%, Vorland y %.1f bis %.1f, Ufer y %.1f bis %.1f" % (aue.mean() * 100, spalten.min(), spalten.max(), ufer.min(), ufer.max()), flush=True)

    # Verfeinerung aus dem Luftbild
    schatten = (L < 33) & (v < 9)
    baum = (L < 34) & (v > 6)
    gueltig = ~haus & ~strasse & ~schatten & ~baum
    vm, dichte = mittel_ohne(np.clip(v, -4, 8), gueltig, 1.6)
    vg, _ = mittel_ohne(np.clip(v, -4, 8), gueltig, 6)          # grob, fuer Luecken
    vm = np.where(dichte > .15, vm, vg)
    Lm, _ = mittel_ohne(L, gueltig, 1.6)
    grau, wuchs = vm < 1.6, vm > 2.2
    baumdichte = ndi.uniform_filter(baum.astype(np.float32), 9)

    altstadt = maske([ALTSTADT])
    bebaut = unbekannt & (ndi.uniform_filter(haus.astype(np.float32), 31) > .09)
    g[ndi.binary_opening(ndi.binary_closing(bebaut, iterations=4) & unbekannt, iterations=2)] = SIEDLUNG
    unbekannt &= g != SIEDLUNG
    s = g == SIEDLUNG
    hof = grosse(ndi.binary_opening(s & grau), 15)
    gross = grosse(ndi.binary_opening(s & grau & ~altstadt, iterations=3), 250)
    gross = ndi.binary_dilation(gross, iterations=2) & hof
    g[hof] = PFLASTER
    g[gross & (Lm < 70)] = ASPHALT
    w = g == GEWERBE
    g[grosse(ndi.binary_opening(w & (wuchs | (baumdichte > .5))), 25)] = WIESE
    g[grosse(ndi.binary_opening(w & grau & (Lm < 71) & (b < 6)), 40)] = ASPHALT
    # Flaechen ohne OSM-Angabe: versiegelt, Gehoelz oder Wiese
    u = unbekannt
    bm, _ = mittel_ohne(b, gueltig, 3)
    genutzt = ndi.distance_transform_edt(~(haus | strasse)) < 25
    g[grosse(ndi.binary_opening(u & grau & (bm < 6.5) & genutzt & ~trasse), 60)] = GEWERBE
    g[altstadt & unbekannt & (g == GEWERBE)] = PFLASTER
    gehoelz = grosse(ndi.binary_closing(baumdichte > .55, iterations=2), 60)
    g[(u | (g == WIESE)) & gehoelz] = WALD
    g[(g == WALD) & (baumdichte < .08) & ndi.binary_opening(wuchs & (L > 42), iterations=3)] = WIESE   # Lichtungen
    if hoehe is not None:
        g[aue & (g == WALD)] = AUE
        nass = aue & (hoehe < spalten - 1.1)
        g[(g == WIESE) & grosse(ndi.binary_opening(nass, iterations=2), 60)] = AUE

    # Plaetze und Pflasterstrassen
    alt = ALTSTADT.buffer(5)
    kopf, platte, fahrbahn = [], [], []
    for t, f in strassen:
        hw = t["highway"]
        if hw not in BREITE or t.get("tunnel") == "yes": continue
        bel, innen = t.get("surface", ""), f.intersects(alt)
        br = BREITE[hw]
        fahrbahn.append(f.buffer(br / 2 + .5))
        if innen and hw in ("pedestrian", "living_street", "residential", "unclassified", "tertiary"):
            if bel in KOPF or (bel not in PLATTEN and bel != "asphalt"): kopf.append(f.buffer(br / 2 + 3))
            elif bel in PLATTEN: platte.append(f.buffer(br / 2 + 3))
        elif bel in KOPF: kopf.append(f.buffer(br / 2 + .5))
        elif bel in PLATTEN and hw == "pedestrian": platte.append(f.buffer(br / 2 + 1))
    kern = maske([f for t, f in formen if "building" in t and ist_flaeche(f)])
    bis_haus = ~kern & (maske(fahrbahn) | (vm < 2.2))                      # neben der Fahrbahn nur, wo es nicht gruen ist
    g[maske(platte) & bis_haus] = PFLASTER
    g[maske(kopf) & bis_haus] = KOPFSTEIN
    PLAETZE = ("Marktplatz", "Markt", "Kirchplatz", "Schlossplatz", "Schloßplatz", "Arsenalplatz", "Holzmarkt", "Schlosshof")
    for t, f in formen:
        if ist_flaeche(f) and "building" not in t and f.area < 20000 and (t.get("name") in PLAETZE or t.get("place") == "square" or t.get("highway") == "pedestrian"):
            k = belag(t, PFLASTER)
            m = maske([f]) & ~kern
            if k not in (PFLASTER, KOPFSTEIN): k = PFLASTER
            g[m & ~(gehoelz & ~altstadt)] = k
            print("  Platz:", t.get("name"), t.get("surface"), round(f.area), "m2 ->", k)

    # Gleise: Schotterband je Gleis, Luecken zwischen Nachbargleisen zu
    gl = [f for t, f in formen if t.get("railway") in ("rail", "light_rail", "narrow_gauge", "construction") and f.geom_type == "LineString"
          and t.get("bridge") in (None, "no") and t.get("tunnel") in (None, "no")]
    band = maske([f.buffer(2.7) for f in gl])
    zu = ndi.binary_closing(np.pad(band, 4), iterations=3)[4:-4, 4:-4] & ((vm < 2.2) | band)
    bahn = maske([f for t, f in formen if t.get("landuse") == "railway" and ist_flaeche(f)])
    zu |= grosse(ndi.binary_opening(bahn & grau), 40)
    steig = maske([f for t, f in formen if (t.get("railway") == "platform" or t.get("public_transport") == "platform") and ist_flaeche(f)])
    g[zu & ~kern & ~steig] = SCHOTTER

    # Sand an den Buhnen: hell, warmgrau, nah am Elbwasser
    wasser_fl = [f for t, f in formen if ist_flaeche(f) and (t.get("natural") == "water" or t.get("waterway") == "riverbank" or t.get("landuse") in ("basin", "reservoir"))
                 and t.get("water") not in ("pool",) and t.get("intermittent") != "yes"]
    bach = [f.buffer({"river": 5, "canal": 2, "stream": 1.3}[t["waterway"]]) for t, f in formen if t.get("waterway") in ("river", "canal", "stream")
            and f.geom_type == "LineString" and t.get("tunnel") in (None, "no") and not f.intersects(alt)]     # Altstadtbaeche: feine Rinnen, zeichnet das Wasser
    wasser = maske(wasser_fl) | maske(bach, False)
    g[wasser] = WASSER
    if hoehe is not None:
        nah = ndi.distance_transform_edt(~elbe) < 15
        hell = (L > 47) & (v < 3.2) & ~bruecke & ~kern & ~strasse
        g[grosse(nah & hell & (hoehe < ufer + .9), 8)] = SAND

    # Unter Haeusern und Bruecken die Klasse der Umgebung (Haeuser verdecken sie, vermeidet falsche Raender)
    def aus_umgebung(ziel, sperre):
        ix = ndi.distance_transform_edt(ziel | sperre, return_distances=False, return_indices=True)
        g[ziel] = g[ix[0], ix[1]][ziel]
    fest = (g == WASSER) | (g == SCHOTTER)
    aus_umgebung(bruecke & ~wasser, fest | haus | strasse)
    aus_umgebung(ndi.binary_dilation(kern) & ~fest, fest)
    aus_umgebung(kern & fest, fest)

    t = OUT / "ground.png.tmp"
    Image.fromarray(g, "L").save(t, "PNG", optimize=True); t.rename(OUT / "ground.png")
    n = np.bincount(g.ravel(), minlength=14)
    namen = "Wiese Acker Wald Siedlung Gewerbe Sand Pflaster Asphalt Wasser Sport Park Kopfstein Schotter Aue".split()
    print("ground.png", (OUT / "ground.png").stat().st_size, " ".join(f"{a}:{c / n.sum() * 100:.2f}%" for a, c in zip(namen, n)))


if __name__ == "__main__":
    main()
