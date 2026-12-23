"""Alle Gebaeude der Welt -> public/data/buildings/{tx}_{tz}.json (Format: docs/DATEN.md) und index.json.

Grundlage ist das amtliche LoD2-Modell (Grundriss, Hoehe, Dachflaechen, Adresse, Nutzung), dazu Namen und Nutzung aus OSM
und Dachfarben aus dem Luftbild (cache/dop_center.png, cache/dop_2m.png).
Reihenfolge: buildings_lod2.py (holen, lesen) -> buildings_geo.py (Geometrie) -> buildings.py -> buildings_landmarks.py
Aufruf: python buildings.py        (fehlende Vorstufen werden gestartet; ohne osm.json/dop entsteht eine einfache Fassung)
"""
import json, math, re, subprocess, sys, zlib
from collections import Counter, defaultdict
import numpy as np
import shapely
from PIL import Image
from shapely.geometry import Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import CACHE, OUT, ROOT, X0, X1, Z0, Z1, TILE, NTX, NTZ, _ll, _ui
import buildings_geo as G
from buildings_landmarks import MARKEN

ZIEL = OUT / "buildings"
MAXMB = 11.8                                    # Grenze fuer die Summe aller Dateien
Image.MAX_IMAGE_PIXELS = None

# ---------------------------------------------------------------- Stadtteile (x, z in Weltmetern)
ALTSTADT = Polygon([(-490, 60), (-470, -40), (-330, -130), (-200, -150), (-140, -330), (70, -345), (190, -190), (330, -60), (520, 40),
                    (660, 160), (700, 260), (600, 340), (420, 330), (180, 260), (-150, 190), (-470, 130)])
WERKSIEDLUNG = Polygon([(-3660, -420), (-3600, -140), (-3330, -140), (-3215, -290), (-3230, -560), (-3420, -560)])
WERK_STRASSEN = {"Krummer Weg", "Kurzer Hagen", "Lange Zeile", "Am Tore", "Karl-Liebknecht-Platz", "Stiller Winkel", "Schillerplatz", "Am Dreieck"}
GRUENDERZEIT = Polygon([(-1000, -900), (1150, -900), (1150, 300), (700, 260), (500, 20), (190, -190), (70, -345), (-140, -330), (-330, -130), (-1000, -60)])

for _p in (ALTSTADT, WERKSIEDLUNG, GRUENDERZEIT): shapely.prepare(_p)

F_ALT = "e9dcc0 e6cfa4 dfc2a0 d9b08c e8d8c8 cfd6c4 c9d3d6 e3c7b5 d8c3a5 f0e6d2 d6cdb8 c7b299 dcb9a9 c3ccb8 e5d5a8 cfa98a efe3c2 e2d2b0".split()
F_GRU = "d9c7a8 cdb894 d8cdb9 c9b9a0 bfae93 dccfae c2a98b d3c0b0 cfc6b4 e0d3b6 9c5a44 a8654c a5644e b07a5a".split()
F_PLA = "d6d4cc cfcdc5 dcd8cc d3d6d4 dad3c4 e2c9a0 d9b7a0 bcc9cf c8d0b8 e0d0b0 d8c4b4".split()
F_WER = "d9b36c d4a85a cf9f62 c98f5a b5674a a95a45 9aa37c a7b08c e0c48a cfa070 d8bc80".split()
F_EFH = "efe9dc e9e1cf f1ead8 e3d8c2 e6dcc9 d9d4c9 ece3c8 dfcdb0 d8c2a6 f2eee6 c9b8a0 e8dccb dcd6cc a66a52".split()
F_IND = "b9bdbf a9aeb1 c6c8c6 9aa3a8 c9c2b4 a0a6a8 bfb8ab".split()
F_GEW = "c9ccce b7bcc0 d0cfc8 a7b2ba c2b8a5 d8d6d0 cbc3b4".split()
F_GAR = "c9c4b8 bdb7aa a89f90 d4cfc4 9f8c78 b8a78f 8d7a66".split()
F_KIR = "cbbfae b98a70 a66a52 d6cbb8".split()
F_OEF = "e2d8c4 d9cbb0 cfc8bc dfd6c8 c7b8a0 b5705a d8c8a8".split()
F_LAD = "e4e2dc d8d5cc cfd2d3 dcd0bc c8ccce".split()
F_TURM = (156, 92, 68)
ZIEGEL, GRAU, KIES, BLECH = (166, 88, 62), (98, 96, 98), (150, 146, 140), (172, 176, 180)


# Bauwerke, die weder im LoD2 noch als Flaeche in OSM stehen: x, z, Breite, Laenge, Hoehe, Tags (Lage und Hoehe aus DOM1)
EXTRA = [(-1563.6, 189.6, 5.2, 6.0, 18.6, {"building": "water_tower", "name": "Wasserturm"})]


def zufall(s, n):
    return zlib.crc32(str(s).encode()) % n


def farbtag(t, key):
    """OSM-Farbangabe als rrggbb oder None"""
    v = (t or {}).get(key, "").lower().strip()
    if re.fullmatch("#[0-9a-f]{6}", v): return v[1:]
    return {"white": "ebe8e0", "yellow": "e3cb8c", "red": "a8604a", "brown": "8f6a50", "grey": "b5b5b2", "gray": "b5b5b2", "beige": "dccfb4", "orange": "d49a66", "green": "a3b08e", "blue": "a3b4c2"}.get(v)


def rgb(h): return tuple(int(h[k:k + 2], 16) for k in (0, 2, 4))
def hexf(c): return "%02x%02x%02x" % tuple(int(min(255, max(0, round(v)))) for v in c)


# ---------------------------------------------------------------- OSM
def osm_laden():
    """Gebaeude aus OSM (Polygon in x/Nord, Tags, Id) und Flaechen mit gewerblicher Nutzung."""
    f = CACHE / "osm.json"
    if not f.exists():
        print("ohne OSM"); return [], [], []
    el = json.load(open(f))["elements"]
    haus, gew, orte = [], [], []

    def ring(g):
        a = np.array([(p["lon"], p["lat"]) for p in g if p]); x, n = _ll.transform(a[:, 0], a[:, 1]); return list(zip(x, n))
    for e in el:
        t = e.get("tags") or {}
        if e["type"] == "node":
            if t.get("name") and any(k in t for k in ("amenity", "tourism", "shop", "historic", "office", "leisure")):
                x, n = _ll.transform(e["lon"], e["lat"]); orte.append((Point(x, n), t))
            continue
        if t.get("man_made") in ("water_tower", "storage_tank", "silo", "chimney", "tower") and not t.get("building") and not t.get("building:part"):
            t = t | {"building": t["man_made"]}
        ist = t.get("building") and t["building"] != "no"
        nutz = t.get("landuse") in ("industrial", "commercial", "railway", "retail")
        if not ist and not nutz: continue
        try:
            if e["type"] == "way":
                g = e.get("geometry") or []
                if len(g) < 4: continue
                p = Polygon(ring(g))
            else:
                from shapely.ops import polygonize
                out = [shapely.LineString(ring(m["geometry"])) for m in e.get("members", []) if m.get("role") != "inner" and len(m.get("geometry") or []) > 1]
                inn = [shapely.LineString(ring(m["geometry"])) for m in e.get("members", []) if m.get("role") == "inner" and len(m.get("geometry") or []) > 1]
                p = unary_union(list(polygonize(unary_union(out)))) if out else None
                if p is None or p.is_empty: continue
                if inn: p = p.difference(unary_union(list(polygonize(unary_union(inn)))))
            if not p.is_valid: p = p.buffer(0)
            if p.is_empty: continue
        except Exception:
            continue
        oid = ("w" if e["type"] == "way" else "r") + str(e["id"])
        if ist: haus.append((p, t, oid))
        else: gew.append((p, t["landuse"]))
    print("OSM:", len(haus), "Gebaeude,", len(gew), "Gewerbeflaechen")
    return haus, gew, orte


# ---------------------------------------------------------------- Luftbild
class Bild:
    def __init__(self):
        self.b = []
        for n, res, ox, oz in (("dop_center.png", 0.5, -1024, -768), ("dop_2m.png", 2.0, X0, Z0)):
            f = CACHE / n
            if f.exists():
                self.b.append((np.asarray(Image.open(f).convert("RGB")), res, ox, oz))
        print("Luftbilder:", len(self.b))

    def farbe(self, poly):
        """typische sonnenseitige Dachfarbe; None, wenn verdeckt oder nicht bestimmbar"""
        x0, y0, x1, y1 = poly.bounds
        for a, res, ox, oz in self.b:
            h, w = a.shape[:2]
            if x0 < ox or -y1 < oz or x1 >= ox + w * res or -y0 >= oz + h * res: continue
            s = max(res, math.sqrt(max(1e-6, (x1 - x0) * (y1 - y0) / 150)))
            gx, gy = np.meshgrid(np.arange(x0 + s / 2, x1, s), np.arange(y0 + s / 2, y1, s))
            q = poly.buffer(-min(1.0, 0.18 * math.sqrt(poly.area)))
            if q.is_empty: q = poly
            gx, gy = gx.ravel(), gy.ravel(); m = shapely.contains_xy(q, gx, gy)
            if m.sum() < 1:
                c = poly.representative_point(); gx, gy = np.array([c.x]), np.array([c.y])
            else:
                gx, gy = gx[m], gy[m]
            c = a[((-gy - oz) / res).astype(int), ((gx - ox) / res).astype(int)].astype(float)
            gruen = (c[:, 1] > c[:, 0] * 1.03) & (c[:, 1] > c[:, 2] * 1.04)
            if gruen.mean() > 0.6: return None
            c = c[~gruen]; l = c.sum(1)
            lo, hi = np.percentile(l, [45, 92])
            c = c[(l >= lo) & (l <= hi)]
            return c.mean(0) if len(c) else None
        return None


class Oberflaeche:
    """DOM1 (1 m) in 1-km-Kacheln; nutzt vorhandene Kacheln des Natur-Skripts, sonst eigener Abruf"""
    def __init__(self): self.k = {}

    def kachel(self, e, n):
        if (e, n) not in self.k:
            f = CACHE / f"natur/raw/{e}_{n}.npz"; a = None
            try:
                if f.exists(): a = np.load(f)["dom"].astype(np.float32) / 100
                else:
                    from buildings_landmarks import dom1_utm
                    a = dom1_utm(e * 1000, n * 1000, e * 1000 + 1000, n * 1000 + 1000, f"km_{e}_{n}")[0]
            except Exception as x:
                print("DOM fehlt", e, n, repr(x)[:80])
            if len(self.k) > 12: self.k.pop(next(iter(self.k)))
            self.k[(e, n)] = a
        return self.k[(e, n)]

    def hoehe(self, poly):
        """mittlere Dachhoehe y ueber dem Grundriss oder None"""
        q = poly.buffer(-0.7)
        if q.is_empty: q = poly
        x0, y0, x1, y1 = q.bounds; s = max(0.7, math.sqrt((x1 - x0) * (y1 - y0) / 200))
        gx, gy = np.meshgrid(np.arange(x0 + s / 3, x1, s), np.arange(y0 + s / 3, y1, s)); gx, gy = gx.ravel(), gy.ravel()
        m = shapely.contains_xy(q, gx, gy)
        if not m.any(): return None
        E, N = _ui.transform(gx[m], gy[m]); e, n = int(np.median(E) // 1000), int(np.median(N) // 1000); a = self.kachel(e, n)
        if a is None: return None
        i, j = (n * 1000 + 1000 - N).astype(int), (E - e * 1000).astype(int); ok = (i >= 0) & (i < a.shape[0]) & (j >= 0) & (j < a.shape[1])
        return float(np.median(a[i[ok], j[ok]])) - 64 if ok.any() else None


def dachfarbe(c, t, k, saat):
    """Luftbildfarbe entblauen, etwas kraeftiger; mit einer typischen Dachfarbe mischen"""
    if c is None:
        c0 = ZIEGEL if t in (1, 2, 4, 5) and k not in (4, 9) and saat % 3 else GRAU if t else KIES
        return tuple(v * (0.92 + (saat % 17) / 100) for v in c0)
    r, g, b = c
    b *= 0.95; r *= 1.02
    l = 0.3 * r + 0.59 * g + 0.11 * b
    if r > 1.14 * b and r - g > 8:                       # Ziegel
        proto = ZIEGEL; mix, saett = 0.45, 1.0; b *= 0.86; g *= 0.97
    elif t in (1, 2, 5) and l < 125: proto = GRAU; mix, saett = 0.25, 0.6
    elif l > 165: proto = BLECH; mix, saett = 0.25, 0.7
    else: proto = KIES if t == 0 else GRAU; mix, saett = 0.25, 0.6
    v = [l + (q - l) * saett for q in (r, g, b)]
    pl = 0.3 * proto[0] + 0.59 * proto[1] + 0.11 * proto[2]
    f = min(1.35, max(0.7, l / pl))
    return tuple(min(222, a * (1 - mix) + p * f * mix) for a, p in zip(v, proto))


# ---------------------------------------------------------------- Einordnung
def art(d, H, area, flach, t, mitte, gewerbe):
    """Art k nach ALKIS-Funktion, OSM-Tags, Groesse und Lage"""
    fn = d["fn"] or ""; c = fn[6:]; b = (t or {}).get("building", "")
    adr = bool(d["s"]); alt = ALTSTADT.contains(mitte)
    if b in ("church", "chapel", "cathedral") or c in ("3041", "3043"): return 6
    if b in ("garage", "garages", "shed", "carport", "hut", "allotment_house") or c == "2463": return 7
    if b in ("water_tower", "storage_tank", "silo", "chimney", "tower") or c in ("2513", "2512"): return 9
    if c == "2740" or b == "greenhouse": return 7 if area < 200 else 4
    if fn.startswith("51") or fn.startswith("53"): return 9
    if b in ("school", "hospital", "public", "civic", "kindergarten", "university", "government", "train_station", "museum", "sports_hall") : return 5
    if (t or {}).get("shop") in ("supermarket", "mall", "doityourself", "furniture", "car", "garden_centre", "wholesale") or b in ("supermarket", "retail") or c in ("2052", "2130", "2010", "2050"): return 8
    if c[:1] == "3":
        return 5 if area > 35 else 7
    if c[:1] == "2":
        if H < 4.3 and area < 90 and not adr: return 7
        if gewerbe == "industrial" or b == "industrial" or c[:2] in ("21", "24", "25", "22"): return 9 if area > 60 else 7
        if alt and adr: return 3
        return 4
    if not adr and (area < 62 or H < 4.2 or (H < 5.5 and area < 130)): return 7
    if gewerbe == "industrial" and not adr: return 9
    if alt: return 3
    if not adr and area > 300 and b not in ("house", "apartments", "residential", "detached", "terrace"): return 4
    if flach and H > 10.5 and area > 110 and not GRUENDERZEIT.contains(mitte): return 2      # im Gruenderzeitviertel nur flache alte Daecher
    if b == "apartments" or H > 11.8 or (H > 10.3 and area > 170): return 1
    return 0


def wandfarbe(d, k, mitte):
    sa = d["id"]; st = d["s"].rsplit(" ", 1)[0] if d["s"] else ""
    if k == 7: p = F_GAR
    elif k == 6: p = F_KIR
    elif k == 9: p = F_IND
    elif k == 4: p = F_GEW
    elif k == 8: p = F_LAD
    elif k == 5: p = F_ALT if ALTSTADT.contains(mitte) else F_OEF
    elif WERKSIEDLUNG.contains(mitte) or st in WERK_STRASSEN:
        p = F_WER; sa = st + str(zufall(d["s"], 3))     # Reihen gleicher Farbe
    elif k == 3: p = F_ALT
    elif k == 2: p = F_PLA; sa = st + str(round(mitte.x / 70)) + str(round(mitte.y / 70))
    elif k == 1: p = F_GRU if GRUENDERZEIT.contains(mitte) else F_GRU[:10] + F_EFH[:6]
    else: p = F_EFH
    c = rgb(p[zufall(sa, len(p))])
    f = 0.97 + zufall(str(d["id"]) + "h", 7) / 100
    return tuple(v * f for v in c)


def geschosse(H, k, t):
    try:
        n = int(float((t or {}).get("building:levels", "")))
        if 0 < n < 20: return n
    except ValueError:
        pass
    return max(1, round(H / {0: 2.95, 1: 3.2, 2: 2.8, 3: 3.3, 4: 4.5, 5: 3.6, 6: 6, 7: 3.0, 8: 4.5, 9: 5}[k] - (0.25 if k in (0, 1, 3) else 0)))


# ---------------------------------------------------------------- Ausgabe
HINWEIS = ("Dachmodell ohne f: u-Achse = Firstrichtung a (Vektor x=cos a, z=-sin a) durch die Mitte des in Richtung a gedrehten Umrechtecks (Länge L, Breite W), v = links davon. "
           "1: y=r-(r-h)*|v|/(W/2); 2: y=h+(r-h)*min(1,Randabstand/(W/2)), First entlang der längeren Seite; 3: y=h+(r-h)*(v/W+0.5), a=0..359, hohe Seite links von a (a=0: Norden, a=90: Westen); "
           "5: y=h+(r-h)*(1-max(|u|/(L/2),|v|/(W/2))). Ohne f haben geneigte Dächer immer genau 4 annähernd rechtwinklige Ecken. "
           "f: Umlauf von außen gegen den Uhrzeigersinn (Vorderseite in three.js), Wände zwischen Gebäudeteilen fehlen absichtlich. "
           "Ein Haus kann aus mehreren Einträgen (Teilen) bestehen; n steht nur am größten Teil, s an allen. mauern: [x,z] in Metern, h = Höhe über Gelände. "
           "masten: Fußpunkt x,y,z, h = Höhe über Boden, k strom|funk|wind. daecher: offene Dächer, h = Oberkante (y), g = Boden (y).")


class Kachel:
    def __init__(self, x, n):
        self.tx = min(NTX - 1, max(0, int((x - X0) // TILE))); self.tz = min(NTZ - 1, max(0, int((-n - Z0) // TILE)))
        self.ox, self.oz = X0 + self.tx * TILE, Z0 + self.tz * TILE

    def xz(self, x, n): return round((x - self.ox) * 10), round((-n - self.oz) * 10)


def ringd(k, coords, ccw):
    """Ring in Dezimetern; nach dem Runden ungueltige Ringe (Selbstberuehrung) werden repariert"""
    r = _ringd(k, coords, ccw)
    if not r: return None
    q = Polygon(list(zip(r[::2], r[1::2])))
    if q.is_valid: return r
    g = G.polys(q.buffer(0.6, join_style=2).buffer(-1.2, join_style=2).buffer(0.6, join_style=2))
    if not g: return False
    r = _ringd(k, [(x / 10 + k.ox, -(z / 10 + k.oz)) for x, z in max(g, key=lambda v: v.area).exterior.coords], ccw)
    return r if r and Polygon(list(zip(r[::2], r[1::2]))).is_valid else False


def _ringd(k, coords, ccw):
    """runden, doppelte und (fast) gerade Punkte entfernen; ccw: Umlauf von oben gesehen, Norden oben"""
    p = []
    for x, n in coords:
        q = k.xz(x, n)
        if not p or p[-1] != q: p.append(q)
    if len(p) > 1 and p[0] == p[-1]: p.pop()
    ch = True
    while ch and len(p) > 3:
        ch = False
        for i in range(len(p)):
            a, b, c = p[i - 1], p[i], p[(i + 1) % len(p)]
            cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])
            if abs(cr) <= 0.8 * math.hypot(c[0] - a[0], c[1] - a[1]):
                del p[i]; ch = True; break
    if len(p) < 3: return None
    A = sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))   # in x/z ist gegen den Uhrzeigersinn negativ
    if A == 0: return None
    if (A < 0) != ccw: p.reverse()
    return [v for q in p for v in q]


def flaechen(k, p, g0, g):
    """echte LoD2-Flaechen in Dezimetern; Wandfuesse auf die neue Bodenhoehe g gezogen"""
    out = []
    for typ, fs in ((0, p["walls"]), (1, p["roofs"])):
        for f in fs:
            v = []
            for x, n, y in f.tolist():
                X, Z = k.xz(x, n); Y = round(10 * (g if typ == 0 and y < g0 + 0.25 else y))
                if not v or v[-1] != (X, Y, Z): v.append((X, Y, Z))
            if len(v) > 1 and v[0] == v[-1]: v.pop()
            if len(set(v)) < 3: continue
            a = np.array(v, float); b = np.roll(a, -1, 0)
            nn = np.cross(a - a[0], b - a[0]).sum(0)
            if np.linalg.norm(nn) / 2 < 12 or (typ == 1 and nn[1] <= 0): continue       # unter 0,12 m2 oder Unterseite
            out.append([typ] + [c for q in v for c in q])
    return out


def rechteckig(ring, a):
    """Viereck, dessen Kanten zur Firstrichtung passen und das sein Umrechteck fast fuellt"""
    if len(ring) != 8: return False
    c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
    q = np.array(ring, float).reshape(-1, 2); q[:, 1] *= -1
    u, v = q[:, 0] * c + q[:, 1] * s, -q[:, 0] * s + q[:, 1] * c
    box = (np.ptp(u)) * (np.ptp(v)); b = np.roll(q, -1, 0)
    A = abs(np.sum(q[:, 0] * b[:, 1] - b[:, 0] * q[:, 1])) / 2
    return box > 0 and A / box > 0.93


def main():
    for skript, da in (("buildings_lod2.py", len(list(G.L.DIR.glob("*.pkl"))) >= len(G.L.TILES)), ("buildings_geo.py", len(list(G.DIR.glob("*.pkl"))) >= len(G.L.TILES))):
        if not da: subprocess.run([sys.executable, skript], check=False)
    haus, gew, orte = osm_laden()
    baum = STRtree([h[0] for h in haus]) if haus else None
    gbaum = STRtree([h[0] for h in gew]) if gew else None
    bild = Bild()
    gel = OUT / "terrain.bin"
    T = np.fromfile(gel, "<i2").reshape(1921, 2561) if gel.exists() and gel.stat().st_size == 2561 * 1921 * 2 else None
    print("Gelaende:", T is not None)

    def boden(ring):
        a = np.asarray(ring); i = np.clip(((-a[:, 1] - Z0) / 4).astype(int), 0, 1919); j = np.clip(((a[:, 0] - X0) / 4).astype(int), 0, 2559)
        fz, fx = (-a[:, 1] - Z0) / 4 - i, (a[:, 0] - X0) / 4 - j
        v = T[i, j] * (1 - fx) * (1 - fz) + T[i, j + 1] * fx * (1 - fz) + T[i + 1, j] * (1 - fx) * fz + T[i + 1, j + 1] * fx * fz
        return float(v.min()) / 100

    kacheln = defaultdict(list); mauern, masten, daecher = [], [], []; dom = Oberflaeche()
    belegt = []; lage = []; nr = 0; st = Counter(); wahl = []; oname = {}
    marke = {i: m for m in MARKEN for i in m["lod2"]}

    def ausgeben(d, t, oid):
        """d: Gebaeude mit parts; schreibt je Teil einen Eintrag"""
        nonlocal nr
        hp = d["parts"][0]; mitte = hp["poly"].centroid; mitte = Point(mitte.x, -mitte.y)      # x/z
        area = sum(p["poly"].area for p in d["parts"]); H = max(p["h"] for p in d["parts"][:3]) - hp["g"]
        gw = None
        if gbaum is not None:
            c = hp["poly"].representative_point()
            for j in gbaum.query(c, predicate="within"): gw = gew[j][1]; break
        k = art(d, H, area, hp["t"] == 0, t, mitte, gw)
        m = marke.get((d["id"] or "")[-5:]) or {}
        glas = (d["fn"] or "").endswith("2740") or (t or {}).get("building") == "greenhouse"
        w = m.get("w") or ("d3dedd" if glas else None) or farbtag(t, "building:colour") or hexf(F_TURM if (t or {}).get("building") == "water_tower" or (d["fn"] or "").endswith("2513") else wandfarbe(d, k, mitte))
        st["k%d" % k] += 1
        for n, p in enumerate(d["parts"]):
            c = p["poly"].centroid; ka = Kachel(c.x, c.y)
            r = ringd(ka, p["poly"].exterior.coords, True)
            if not r:
                nr += r is False; continue                     # Nummern bleiben ueber Neulaeufe hinweg gleich
            g0 = p["g"]; g = g0
            if T is not None:
                b = boden(p["poly"].exterior.coords)
                if b < g0 - 0.05: g = max(b - 0.1, g0 - 4)
            B = {"i": nr, "p": r}
            q = [x for x in (ringd(ka, h.coords, False) for h in p["poly"].interiors) if x]
            if q: B["q"] = q
            tp = p["t"]; h, f1 = p["h"], p["r"]
            genau = tp == 0 or rechteckig(r, p["a"])
            brauch = p["mx"] >= 0.3 or not genau
            if brauch:
                tp = G.TYP.get(p["roof"], p["t"]) if p["roof"] != "9999" else p["t"]
                h = float(np.median([q[:, 2].min() for q in p["roofs"]])) if p["roofs"] else h
                h = min(max(h, p["ymin"]), p["ymax"]); f1 = p["ymax"]
                if tp == 0: h = f1 = p["r"]
            w_a = p["a"]
            if tp == 2:                                          # Walm: First immer entlang der laengeren Seite
                q2 = np.array(r, float).reshape(-1, 2); q2[:, 1] *= -1; ca, sa = math.cos(math.radians(w_a)), math.sin(math.radians(w_a))
                if np.ptp(-q2[:, 0] * sa + q2[:, 1] * ca) > np.ptp(q2[:, 0] * ca + q2[:, 1] * sa): w_a += 90
            h = max(h, g + 1); B.update(g=round(g * 10), h=round(h * 10), r=round(max(h, f1) * 10), t=tp, a=round(w_a) % (360 if tp == 3 else 180), k=k, w=w,
                     d="c9d6d8" if glas else hexf(dachfarbe(bild.farbe(p["poly"]), p["t"], k, zufall(d["id"], 997))), l=geschosse(h - g0, k, t if n == 0 else None))
            if n == 0:
                nm = (m.get("name") if m.get("osm") else None) or (t or {}).get("name") or d.get("name")
                if nm and nm != "LHW": B["n"] = nm
            if d["s"]: B["s"] = d["s"]
            if oid and (n == 0 or m): B["o"] = oid
            if m and m.get("x", 1): B["x"] = 1; st["x"] += 1
            elif brauch:
                fl = flaechen(ka, p, g0, g)
                if fl:
                    # Nutzen: Dachfehler mal Flaeche, in der Altstadt und Werkssiedlung hoeher gewichtet
                    ge = 4 if ALTSTADT.contains(mitte) or WERKSIEDLUNG.contains(mitte) else 1
                    wahl.append((ge * max(0.25, p["mx"]) * p["poly"].area / len(json.dumps(fl, separators=(",", ":"))), B, fl))
            kacheln[(ka.tx, ka.tz)].append(B); belegt.append(p["poly"]); lage.append((p["ymin"], p["ymax"], B, (ka.tx, ka.tz))); nr += 1
            st["t%d" % tp] += 1

    treffer = {}
    alle = list(G.load())
    for d in alle if baum is not None else ():
        U = unary_union([p["poly"] for p in d["parts"]]) if len(d["parts"]) > 1 else d["parts"][0]["poly"]; best = 0; A = U.area
        for j in baum.query(U, predicate="intersects"):
            I = haus[j][0].intersection(U).area
            if I > best and I > 0.3 * min(A, haus[j][0].area): best = I; treffer[d["id"]] = (haus[j][1], haus[j][2])
        if best:
            o = treffer[d["id"]][1]
            if A > oname.get(o, (0,))[0]: oname[o] = (A, d["id"])
    for d in alle:
        fn = d["fn"] or ""
        a = next((x for x in d["addr"] if x[0]), None)
        d["s"] = (a[0] + " " + (a[1] or "")).strip() if a else ""
        p0 = d["parts"][0]
        if fn.startswith("53001") or fn.startswith("53009"): st["bruecke"] += 1; continue                 # Bruecken baut roads/rail
        if fn == "51009_1700":                                                                            # Mauern, Laermschutzwaende
            for p in d["parts"]: mauern.append({"p": [round(v, 1) for x, n in list(p["poly"].exterior.coords)[:-1] for v in (x, -n)], "h": round(p["mh"] if 1 < p["mh"] < 12 else 3.0, 1)})
            continue
        if fn in ("51002_1251", "51002_1260", "51002_1220", "51002_1250", "51001_1008"):                    # Freileitungs- und Funkmasten
            c = p0["poly"].centroid; masten.append({"x": round(c.x, 1), "z": round(-c.y, 1), "y": round(p0["g"], 1), "h": round(p0["mh"], 1), "k": {"51002_1251": "strom", "51002_1220": "wind"}.get(fn, "funk")}); continue
        t, oid = treffer.get(d["id"], (None, None))
        if t: st["mit OSM"] += 1
        if t and t.get("name") and oname[oid][1] != d["id"]: t = {k: v for k, v in t.items() if k != "name"}   # Name nur am groessten Gebaeude je OSM-Objekt
        ausgeben(d, t, oid)
    lod = nr

    # OSM-Gebaeude ohne LoD2-Entsprechung (Neubauten, Kleinbauten)
    b2 = STRtree(belegt)
    neu = []
    for p, t, oid in haus:
        c = p.centroid
        if not (X0 < c.x < X1 and Z0 < -c.y < Z1) or t.get("building") in ("ruins", "bridge", "construction") or p.area < 6: continue
        nah = b2.query(p, predicate="intersects")
        ueb = sum(belegt[j].intersection(p).area for j in nah)
        if ueb > 0.12 * p.area: continue
        rest = p.difference(unary_union([belegt[j] for j in nah]).buffer(0.1)) if len(nah) else p
        for q in G.clean(rest):
            if q.area > max(6, 0.6 * p.area): neu.append((q, t, oid))
    neu.sort(key=lambda q: (int(q[0].centroid.x // 1000), int(q[0].centroid.y // 1000), str(q[2])))
    for x, z, b, l, H, t in EXTRA:
        neu.append((shapely.box(x - b / 2, -z - l / 2, x + b / 2, -z + l / 2), t | {"height": str(H)}, None))
    for q, t, oid in neu:
        b = t.get("building"); yd = dom.hoehe(q)
        g = boden(q.exterior.coords) - 0.1 if T is not None else 8.0
        if b == "roof" or t.get("name") == "Zeltdach":           # offene Daecher (Tankstellen, Busbahnhof) nur in index.json
            if yd is not None and yd - g > 2: daecher.append({"p": [round(v, 1) for x, n in list(q.exterior.coords)[:-1] for v in (x, -n)], "h": round(yd, 1), "g": round(g, 1), "o": oid} | ({"n": t["name"]} if t.get("name") else {}))
            continue
        klein = b in ("garage", "garages", "shed", "carport", "hut", "allotment_house") or q.area < 45
        try: H = float(t.get("height", "").split()[0])
        except (ValueError, IndexError):
            try: H = 3.0 * float(t["building:levels"]) + 0.4
            except (KeyError, ValueError): H = 2.7 if klein else 9.0 if b == "apartments" else 6.5 if b in ("industrial", "warehouse", "commercial", "retail") else 4.6
        if "height" not in t and yd is not None and 1.9 < yd - g < (4.5 if klein and b not in ("water_tower", "tower", "chimney", "silo", "storage_tank") else 60): H = yd - g; st["Hoehe aus DOM1"] += 1
        mr = q.minimum_rotated_rectangle.exterior.coords; e = max(((mr[k + 1][0] - mr[k][0], mr[k + 1][1] - mr[k][1]) for k in range(2)), key=lambda v: math.hypot(*v))
        sattel = b in ("house", "detached", "residential", "semidetached_house") and q.area / q.minimum_rotated_rectangle.area > 0.93
        s = ((t.get("addr:street") or "") + " " + (t.get("addr:housenumber") or "")).strip() if t.get("addr:street") else ""
        ausgeben({"id": oid, "fn": "31001_2000" if b in ("industrial", "warehouse", "commercial") else "31001_1000", "s": s, "name": None,
                  "parts": [{"poly": q, "g": g, "t": 1 if sattel else 0, "a": math.degrees(math.atan2(e[1], e[0])) % 180, "h": g + H, "r": g + H + (2.6 if sattel else 0),
                             "err": 0, "mx": 0, "roof": "1000", "roofs": [], "walls": [], "ymin": g + H, "ymax": g + H}]}, t, oid)
    st["nur OSM"] = nr - lod

    # Teile, die ganz unter dem Dach eines anderen Teils liegen, sind unsichtbar -> weg
    b3 = STRtree(belegt); raus = set()
    for i, j in zip(*b3.query([q.buffer(-0.15) for q in belegt], predicate="intersects")):
        if i == j or j in raus or i in raus: continue
        (lo, hi, B, kk), (lo2, hi2, B2, _) = lage[i], lage[j]
        if (hi < lo2 + 0.05 or (hi <= hi2 + 0.02 and belegt[i].equals_exact(belegt[j], 0.05) and i > j)) and belegt[i].intersection(belegt[j]).area > 0.92 * belegt[i].area:
            raus.add(i)
            for key in "nso":
                if key in B and key not in B2: B2[key] = B[key]
    weg = {lage[i][2]["i"] for i in raus}; st["verdeckt"] = len(weg)
    for kk in {lage[i][3] for i in raus}: kacheln[kk] = [B for B in kacheln[kk] if B["i"] not in weg]
    wahl = [q for q in wahl if q[1]["i"] not in weg]

    # echte Flaechen nach Nutzen je Byte zuteilen, bis die Groessengrenze erreicht ist
    def js(o): return json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    frei = MAXMB * 1e6 - sum(len(js(B).encode()) + 1 for v in kacheln.values() for B in v) - 60000
    wahl.sort(key=lambda q: -q[0]); weg = 0
    for _, B, fl in wahl:
        n = len(js(fl)) + 5
        if n > frei: weg += 1; continue
        frei -= n; B["f"] = fl
    st["mit f"] = len(wahl) - weg; st["f weggelassen"] = weg

    ZIEL.mkdir(parents=True, exist_ok=True)
    alt = {f.name for f in ZIEL.glob("*.json")}; ges = 0; idx = {}
    for tz in range(NTZ):
        for tx in range(NTX):
            v = kacheln.get((tx, tz), []); n = f"{tx}_{tz}.json"
            s = js({"b": v}); tmp = ZIEL / (n + ".tmp"); tmp.write_text(s, encoding="utf-8"); tmp.rename(ZIEL / n)
            ges += len(s.encode()); idx[f"{tx}_{tz}"] = len(v); alt.discard(n)
    (ZIEL / "index.json").write_text(js({
        "count": sum(idx.values()), "tiles": idx, "mauern": mauern, "masten": masten, "daecher": daecher,
        "hinweis": HINWEIS,
        "quelle": "LoD2: (c) GeoBasis-DE / LVermGeo ST, dl-de/by-2-0; Namen: (c) OpenStreetMap-Mitwirkende"}), encoding="utf-8")
    print("Teile", sum(idx.values()), dict(sorted(st.items())), "MB", round(ges / 1e6, 2), "frei", round(frei / 1e6, 2))


if __name__ == "__main__":
    main()
