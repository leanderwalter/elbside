"""Ortsverzeichnis docs/recherche/orte.json: nützliche Punkte mit exakten Weltkoordinaten (x, z), Höhe y und Fahrtrichtung.
Quellen: roads.json, rail.json, OSM-Auszug (roads.osm), DGM1/DOM1.  Aufruf: python orte.py"""
import json, math
from concurrent.futures import ThreadPoolExecutor
import numpy as np, shapely, shapely.ops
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
        self.feld = [e for e in self.E if e["c"] <= 7 and not e.get("tu")]; self.TF = STRtree([LineString(e["P"]) for e in self.feld])
    def auf_strasse(self, x, z, maxc=6, name=None, weit=150):
        """Nächster Punkt auf einer befahrbaren Straße: (x, z, Kurs, Kante, Abstand). In Einbahnstraßen zeigt der Kurs in Fahrtrichtung."""
        p = Point(x, z); best = None; T, K = (self.TF, self.feld) if maxc > 6 else (self.T, self.fahr)
        for i in T.query(p, predicate="dwithin", distance=weit):
            e = K[i]
            if e["c"] > maxc or name and e["name"] != name: continue
            a = T.geometries[i].distance(p) + e["c"] * .5
            if best is None or a < best[0]: best = (a, i)
        if not best: return None
        g, e = T.geometries[best[1]], K[best[1]]; s = min(max(g.project(p), min(4, g.length / 2)), g.length - min(4, g.length / 2))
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
    wiese = rast([p.buffer(3) for p in R.flaechen(R.osm(), lambda t: t.get("landuse") in ("meadow", "grass") or t.get("natural") == "grassland")])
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

# ---------------------------------------------------------------- Handverlesene Orte: Kennung, Name, Art, OSM-Merkmal (Schlüssel=Anfang des Werts), ungefähre Lage
LISTE = """
markt|Marktplatz|platz|place=square|-9,-15
kirchplatz|Kirchplatz|platz|name=Kirchplatz|89,-11
holzmarkt|Holzmarkt (Brunnen)|platz|name=Holzmarktbrunnen|149,31
schlosswiese|Schlosswiese|platz|name=Schlosswiese|-480,19
platz-der-jugend|Platz der Jugend|platz|name=Platz der Jugend|-859,-86
denkmalplatz-reinsdorf|Denkmalplatz Reinsdorf|platz|name=Denkmalplatz|-2649,-2998
werkssiedlung-platz|Platz in der Werkssiedlung Piesteritz|platz|place=square|-3347,-473
schlosskirche|Schlosskirche mit Thesentür|wahrzeichen|name=Thesentür|-377,-2
schlossturm|Turm der Schlosskirche (Aussicht)|aussicht|tourism=viewpoint|-407,-11
schloss|Schloss Wittenberg|wahrzeichen|name=Schloss Wittenberg|-416,58
stadtkirche|Stadtkirche St. Marien|wahrzeichen|name=Stadtkirche St. Marien|87,-18
lutherhaus|Lutherhaus|wahrzeichen|name=Lutherhaus|614,263
augusteum|Augusteum|wahrzeichen|name=Augusteum|622,214
melanchthonhaus|Melanchthonhaus|wahrzeichen|name=Melanchthonhaus|504,187
leucorea|Leucorea|wahrzeichen|name=Leucorea|465,207
altes-rathaus|Altes Rathaus|wahrzeichen|name=Altes Rathaus|-1,-34
neues-rathaus|Neues Rathaus|oeffentlich|name=Neues Rathaus|62,-532
lutherdenkmal|Lutherdenkmal|wahrzeichen|name=Lutherdenkmal|-6,-8
melanchthondenkmal|Melanchthondenkmal|wahrzeichen|name=Melanchthondenkmal|-29,-8
marktbrunnen|Marktbrunnen|wahrzeichen|name=Marktbrunnen|-35,-26
cranachhof|Cranachhof Markt|wahrzeichen|name=Cranachhof|-8,40
zeughaus|Museum im Zeughaus|wahrzeichen|name=Städtische Sammlungen|-52,-162
arsenal|Arsenal (Einkaufszentrum)|laden|name=Arsenal|34,-166
exerzierhalle|Exerzierhalle|wahrzeichen|name=Exerzierhalle|33,-415
hundertwasserschule|Hundertwasserschule|schule|name=Hundertwasserschule|951,-1097
alter-bahnhof|Alter Bahnhof (Empfangsgebäude von 1841)|wahrzeichen|name="Alter Bahnhof"|-1168,-271
ringlokschuppen|Ringlokschuppen am Bahnbetriebswerk|wahrzeichen|name=Ringlokschuppen|2984,-926
wasserturm-bw|Wasserturm Bahnbetriebswerk|wahrzeichen|name=Wasserturm Bahnbetriebswerk|2986,-1017
wasserturm-hbf|Wasserturm am Hauptbahnhof|wahrzeichen|name=Wasserturm|1182,31
wasserturm-saegewerk|Wasserturm am alten Sägewerk|wahrzeichen|name=Wasserturm|-1566,193
trafoturm-trajuhn|Trafoturm Trajuhn|wahrzeichen|name=Trafoturm|2306,-3138
christuskirche|Christuskirche Kleinwittenberg|kirche|name=Christuskirche|-2315,-23
kirche-reinsdorf|Kirche Reinsdorf|kirche|name=Kirche Reinsdorf|-2691,-3096
kirche-piesteritz|Glaubenskirche Piesteritz|kirche|name="Glaubenskirche"|-3110,-849
kirche-unbefleckte|Kirche Unbefleckte Empfängnis|kirche|name=Unbefleckte Empfängnis|105,-249
phoenix-theater|Phönix-Theater|kultur|name=Phönix-Theater|549,-650
central-kino|Central-Theater (Kino)|kultur|name=Central-Theater|672,-401
stadthalle|Stadthalle|kultur|name=Stadthalle|577,-893
clack-theater|Clack Theater|kultur|name=Clack Theater|-53,38
stadtbibliothek|Stadtbibliothek|oeffentlich|name=Stadtbibliothek|-167,21
amtsgericht|Amtsgericht|oeffentlich|name=Amtsgericht|-591,-98
tourist-info|Tourist-Information|oeffentlich|name=Tourist-Information|-392,-44
bunkerberg|Bunkerberg|aussicht|name=Bunkerberg|767,296
aussicht-schwanenteich|Aussicht am Schwanenteich|aussicht|name=Schwanenteich|191,-246
aussicht-kleinwittenberg|Elbblick Kleinwittenberg|aussicht|tourism=viewpoint|-2206,356
aussicht-elbe-west|Elbblick an den Viking-Anlegern|aussicht|name=Elbe|-2352,366
aussicht-hafen|Elbblick Gewerbepark|aussicht|tourism=viewpoint|-1945,321
aussicht-hafen-ost|Elbblick am Hafen|aussicht|tourism=viewpoint|-1619,251
wsg-hafen|Wassersportgemeinschaft Wittenberg 1962|anleger|name=Wassersportgemeinschaft|1117,503
wsg-slip|Slipanlage der Wassersportgemeinschaft|anleger|leisure=slipway|1065,569
ruderclub|Ruderclub Wittenberg|anleger|name=Ruder Club|1632,368
marine-club|Marine-Sportclub Wittenberg|anleger|name=Marine-Sportclub|1760,353
marina-camp|Marina-Camp Elbe (Sportboothafen)|anleger|leisure=marina|-256,1067
camping-elbe|Marina-Camp Elbe (Zeltplatz)|sport|tourism=camp_site|72,1257
hafen-kleinwittenberg|Hafen Kleinwittenberg, Schiffsanleger|anleger|name=Schiffsanleger|-1745,305
anleger-kleinwittenberg|Schiffsanlegestelle Kleinwittenberg|anleger|amenity=ferry_terminal|-2023,374
anleger-viking-ost|Viking-Anleger Ost|anleger|name=Viking|-2321,383
anleger-viking-west|Viking-Anleger West|anleger|name=Viking|-2397,395
anleger-wsp|Anleger der Wasserschutzpolizei|anleger|name=Wasserschutzpolizei|-2193,370
hafen-anleger-1|Schiffsanleger Hafen West|anleger|name=Schiffsanleger|-1422,263
hafen-anleger-2|Schiffsanleger Hafen Mitte|anleger|name=Schiffsanleger|-1344,268
hafen-anleger-3|Schiffsanleger Hafen Ost|anleger|name=Schiffsanleger|-1275,269
hafen-umschlag|Hafen (Umschlag)|industrie|name=Hafen|-900,226
pegel|Pegel Wittenberg|anleger|name=Elbe - Pegelpunkt|180,1104
strand-elbe|Sandstrand an der Elbe|natur|natural=beach|-244,884
buhne|Buhne an den Elbwiesen|natur|name=Buhne|-2942,673
schwanenteich|Schwanenteich|natur|name=Schwanenteich|184,-305
mummelsee|Mummelsee im Stadtwald|natur|name=Mummelsee|-2115,-2835
grosse-lache|Große Lache|natur|name=Große Lache|1240,1910
durchstrich|Durchstrich (Altarm)|natur|name=Durchstrich|-2475,2037
bleesener-see|Bleeserner See|natur|name=Bleeseerner See|-3229,2013
stadtwald|Natur- und Erlebniszentrum Stadtwald|natur|name=Natur- und Erlebniszentrum|-1874,-1890
luthergarten|Luthergarten|park|name=Luthergarten|-251,177
wallanlagen-west|Park am Schloss|park|leisure=park|-405,95
wallanlagen-nord|Wallanlagen am Schwanenteich|park|leisure=park|-253,-234
wallanlagen-ost|Wallanlagen Ost|park|leisure=park|359,-154
trajuhnscher-park|Park am Trajuhnschen Bach|park|name=Park am Trajuhnschen Bach|1039,-955
gartenschau-2028|Baufeld Landesgartenschau 2028|park|name=Landesgartenschau|1116,402
tierpark|Tierpark mit Aquarium|freizeit|name=Tierpark und|-187,-304
alaris|Alaris Schmetterlingspark|freizeit|name=Alaris|-2764,-1213
skatehalle|Skatehalle|freizeit|name=Skatehalle|1154,-728
skatepark|Skateplatz an den Wallanlagen|freizeit|sport=skateboard|367,158
stadion-lambert|Arthur-Lambert-Stadion|sport|name=Arthur-Lambert-Stadion|121,230
stadion-volkspark|Stadion am Volkspark|sport|name=Stadion am Volkspark|-3346,-1554
sportplatz-pratau|Sportplatz Pratau|sport|leisure=sports_centre|-145,2383
sportplatz-dessauer|Sportplatz an der Dessauer Straße|sport|leisure=pitch|-991,-109
sportplatz-reinsdorf|Sportplatz Reinsdorf|sport|leisure=pitch|-2943,-2808
schulsportplatz|Schulsportplatz am Trajuhnschen Bach|sport|name=Schulsportplatz|938,-943
reitplatz-trajuhn|Reitplatz Trajuhn|sport|sport=equestrian|2034,-2951
beachvolleyball|Beachvolleyball am Stadion|sport|sport=beachvolleyball|124,302
tennis-volkspark|Tennisplatz am Volkspark|sport|sport=tennis|-3409,-1468
schiessstand|Schießstand Piesteritz|sport|sport=shooting|-2993,-1725
sportzentrum-elbhafen|Sportzentrum Elbhafen|sport|name=Sportzentrum Elbhafen|-1975,317
bowling|Bowlingbahn|freizeit|leisure=bowling_alley|0,0
freibad-piesteritz|Sport- und Freizeitbad Piesteritz|bad|name=Sport- und Freizeitbad|-3504,-1590
schwimmhalle-piesteritz|Schwimmhalle Piesteritz|bad|name=Schwimmhalle Piesteritz|-3124,-776
strandbad-reinsdorf|Strandbad Reinsdorf|bad|name=Strandbad|-2223,-3608
spielplatz-west|Spielplatz Kleinwittenberg|spielplatz|leisure=playground|-2101,-220
spielplatz-tierpark|Spielplatz am Tierpark|spielplatz|leisure=playground|-161,-278
spielplatz-luthergarten|Spielplatz am Luthergarten|spielplatz|leisure=playground|-142,180
spielplatz-wall-ost|Spielplatz Wallanlagen Ost|spielplatz|leisure=playground|301,-160
spielplatz-friedrichstadt|Spielplatz Friedrichstadt|spielplatz|leisure=playground|1122,-1300
spielplatz-lindenfeld|Spielplatz Lindenfeld|spielplatz|leisure=playground|439,-605
spielplatz-apollensdorf|Spielplatz Apollensdorf Nord|spielplatz|leisure=playground|-5005,-2743
garten-stadtgraben|Gartenanlage Am Stadtgraben|garten|name=Gartenanlage Am Stadtgraben|368,324
garten-specke|Gartenanlage an der Specke|garten|landuse=allotments|2061,-833
garten-kastanienallee|Kleingartenanlage Kastanienallee Pratau|garten|name=Kleingartenanlage "Kastanienallee"|848,2591
garten-flora|Kleingartenanlage Flora|garten|name=Kleingartenanlage Flora|-1222,-200
garten-fortschritt|Gartenanlage Fortschritt|garten|name=Gartenanlage Fortschritt|2363,178
garten-teuchel|Kleingärten Teuchel|garten|landuse=allotments|808,-2037
garten-rothemark|Kleingärten an der Rothemark|garten|landuse=allotments|-2274,-1380
kaufland|Kaufland|laden|name=Kaufland|1490,-1501
carat-park|CARAT-Park|laden|name=CARAT-Park|453,-1640
rewe-arsenal|REWE im Arsenal|laden|name=REWE|34,-218
edeka-piesteritz|Edeka Piesteritz|laden|name=Edeka|-3107,-628
lidl-dessauer|Lidl Dessauer Straße|laden|name=Lidl|-1129,19
aldi-dessauer|Aldi Dessauer Straße|laden|name=Aldi|-955,125
aldi-nord|Aldi Gewerbegebiet Nord|laden|name=Aldi|1442,-2519
netto-west|Netto Wittenberg West|laden|name=Netto|-2103,100
penny-trift|Penny Triftstraße|laden|name=PENNY|1753,-970
norma|Norma|laden|name=Norma|-748,-773
toom|toom Baumarkt|laden|name=toom|1566,-2591
obi|OBI|laden|name=OBI|-1719,156
wikana|Wikana Keksfabrik (Werksverkauf)|laden|name=Wikana Werksverkauf|-1298,141
mcdonalds|McDonald's Berliner Chaussee|laden|name=McDonald|1490,-2660
aral-dessauer|Aral Dessauer Straße|tankstelle|amenity=fuel|-1511,69
total-west|Total Wittenberg West|tankstelle|amenity=fuel|-1967,110
aral-nord|Aral Sternstraße|tankstelle|amenity=fuel|614,-1463
total-nord|Total Berliner Chaussee|tankstelle|amenity=fuel|1509,-2691
hem-ost|HEM Dresdener Straße|tankstelle|amenity=fuel|2138,-247
esso-ost|Esso Dresdener Straße|tankstelle|amenity=fuel|3102,201
hbf|Lutherstadt Wittenberg Hauptbahnhof|bahnhof|railway=station|1272,-125
busbahnhof|Busbahnhof am Hauptbahnhof|bahnhof|amenity=bus_station|1255,-242
bf-altstadt|Haltepunkt Wittenberg Altstadt|bahnhof|railway=halt|-185,285
bf-piesteritz|Haltepunkt Piesteritz|bahnhof|railway=halt|-3234,-611
bf-labetz|Haltepunkt Labetz|bahnhof|railway=halt|3476,-572
bf-pratau|Bahnhof Pratau|bahnhof|railway=station|-588,2623
feuerwache|Hauptamtliche Wache der Feuerwehr|notdienst|amenity=fire_station|-3708,-1036
feuerwehr-west|Feuerwehr Wittenberg West|notdienst|amenity=fire_station|-2020,-264
feuerwehr-teuchel|Feuerwehr Teuchel|notdienst|amenity=fire_station|346,-2537
feuerwehr-reinsdorf|Feuerwehr Reinsdorf|notdienst|amenity=fire_station|-2760,-2813
feuerwehr-pratau|Feuerwehr Pratau|notdienst|amenity=fire_station|-319,2519
polizei|Polizeirevier|notdienst|amenity=police|-111,-372
wasserschutzpolizei|Wasserschutzpolizei|notdienst|amenity=police|-1107,136
rettungswache|Rettungswache der Johanniter|notdienst|emergency=ambulance_station|-209,-473
thw|THW Ortsverband|notdienst|name=THW|2928,37
krankenhaus|Krankenhaus Paul Gerhardt Stift|klinik|amenity=hospital|820,-397
helipad-krankenhaus|Hubschrauberlandeplatz am Krankenhaus|landeplatz|aeroway=helipad|925,-465
helipad-schwanenteich|Hubschrauberlandeplatz am Schwanenteich|landeplatz|aeroway=helipad|27,-374
helipad-apollensdorf|Hubschrauberlandeplatz Apollensdorf|landeplatz|aeroway=helipad|-4602,-2662
klinik-bosse|Klinik Bosse|klinik|name=Klinik Bosse|-817,-436
gymnasium|Luther-Melanchthon-Gymnasium (Haus Melanchthon)|schule|name=Luther-Melanchthon-Gymnasium (Haus Mel|456,-152
sekundarschule|Sekundarschule Rosa Luxemburg|schule|name=Sekundarschule Rosa|235,-363
gesamtschule|Evangelische Gesamtschule|schule|name=Evangelische Gesamtschule|1149,-671
grundschule-engels|Grundschule Friedrich Engels Piesteritz|schule|name=Grundschule Friedrich Engels|-3265,-269
grundschule-diesterweg|Grundschule Diesterweg|schule|name=Grundschule Diesterweg|526,-415
grundschule-heine|Grundschule Heinrich Heine Reinsdorf|schule|name=Grundschule Heinrich Heine|-2417,-3629
bbw|Berufsbildungswerk Wittenberg|schule|name=BBW|-3669,-338
friedhof|Friedhof Wittenberg|friedhof|name=Friedhof Wittenberg|1552,78
friedhof-west|Friedhof Kleinwittenberg|friedhof|name=Friedhof Kleinwittenberg|-2321,-248
skw|SKW Stickstoffwerke Piesteritz|industrie|name=SKW Stickstoffwerke|-4161,-1090
heizwerk-west|Heizkraftwerk West (Schornsteine)|industrie|man_made=chimney|-2065,-278
gewerbe-nord|Gewerbegebiet Nord|industrie|name=Gewerbegebiet Nord|1547,-2584
feldbinder|Feldbinder Spezialfahrzeuge|industrie|name=Feldbinder|-1884,-3671
drehscheibe|Drehscheibe am Ringlokschuppen|industrie|railway=turntable|2984,-926
tierheim|Tierheim|oeffentlich|name=Tierheim|-1464,-2700
parkplatz-hbf|P+R am Hauptbahnhof|parkplatz|amenity=parking|1417,-118
parkplatz-krankenhaus|Parkplatz am Krankenhaus|parkplatz|amenity=parking|978,-258
parkplatz-carat|Parkplatz CARAT-Park|parkplatz|amenity=parking|485,-1688
parkplatz-kaufland|Parkplatz Kaufland|parkplatz|amenity=parking|1499,-1457
parkplatz-stadthalle|Parkplatz Stadthalle|parkplatz|amenity=parking|621,-900
parkplatz-rathaus|Parkplatz Neues Rathaus|parkplatz|amenity=parking|75,-481
parkplatz-puschkin|Parkplatz Puschkinstraße|parkplatz|amenity=parking|-738,-393
parkplatz-elbe|Parkplatz der Wassersportgemeinschaft|parkplatz|name=Wassersportgemeinschaft Wittenberg|1076,463
parkplatz-strandbad|Parkplatz am Strandbad Reinsdorf|parkplatz|amenity=parking|-2032,-3780
parkplatz-stadtwald|Parkplatz Stadtwald|parkplatz|name=Natur-und Erlebniszentrum|-1807,-1951
parkplatz-werk|Werksparkplatz Piesteritz|parkplatz|amenity=parking|-3633,-1212
parkplatz-obi|Parkplatz OBI|parkplatz|amenity=parking|-1883,115
"""
ORTSTEILE = "Labetz Teuchel Trajuhn Piesteritz Reinsdorf Friedrichstadt Kleinwittenberg Stadtrandsiedlung Lerchenbergsiedlung Pratau Kienberge Euper Wiesigk Boos Dobien".split()
KREUZUNGEN = [("Berliner Straße", "Lutherstraße"), ("Berliner Straße", "Sternstraße"), ("Berliner Straße", "Puschkinstraße"), ("Berliner Straße", "Schillerstraße"), ("Berliner Straße", "Juristenstraße"),
              ("Dessauer Straße", "Hafenbrücke"), ("B 2", "Dresdner Ring"), ("Dresdner Ring", "Potsdamer Ring"), ("Potsdamer Ring", "Triftstraße"), ("Friedrichstraße", "Triftstraße"), ("Friedrichstraße", "Lutherstraße"),
              ("Dresdener Straße", "Zahnaer Straße"), ("Annendorfer Straße", "Berliner Chaussee"), ("Friedrichstraße", "Straße der Befreiung"), ("Dessauer Straße", "Heuweg"), ("Hans-Lufft-Straße", "Puschkinstraße"),
              ("Alte Wittenberger Straße", "Bahnhofstraße"), ("Rote Landstraße", "Rothemarkstraße"), ("B 2", "Kienbergstraße")]
KREISEL = {"Bunkerberg": (813, 274), "Annendorfer Straße": (1071, -1611), "Belziger Chaussee": (-801, -1368), "Berliner Chaussee Nord": (1148, -2243), "Am Hauptbahnhof": (1012, -439), "Sternstraße": (687, -415),
           "Lindenfeld": (654, -1003), "Dresdener Straße": (2262, 281), "Lerchenberg": (1555, -1977), "Kienbergstraße": (-542, 2333)}
# Brücken: Kennung, Name, zwei Punkte kurz vor den Brückenköpfen (werden auf die Straße gezogen), Zahl der Meter bis zum Überbau egal
BRUECKEN = [("elbbruecke-sued-fahrt", "Elbbrücke B 2, Fahrbahn nach Süden", (590, 660), (498, 1215)), ("elbbruecke-nord-fahrt", "Elbbrücke B 2, Fahrbahn nach Norden", (510, 1215), (602, 660)),
            ("flutbruecke-2", "Flutbrücke II, Fahrbahn nach Süden", (330, 1780), (155, 2000)), ("flutbruecke-1", "Flutbrücke I, Fahrbahn nach Süden", (-60, 2172), (-200, 2280)), ("hafenbruecke", "Hafenbrücke", (-690, 30), (-705, 200)),
            ("bahnhofsbruecke", "Bahnhofsbrücke", (1020, 25), (1265, 60)), ("triftbruecke", "Bahnbrücke Triftstraße", (1795, -815), (1735, -935)), ("potsdamer-ring-bruecke", "Bahnbrücken Potsdamer Ring", (2350, -1000), (2380, -1230))]
STRASSEN = ["Collegienstraße", "Schlossstraße", "Coswiger Straße", "Jüdenstraße", "Mittelstraße", "Elbstraße", "Dessauer Straße", "Dresdener Straße", "Lutherstraße", "Berliner Chaussee", "Am Hauptbahnhof", "Wallstraße", "Am Hafen", "Am Stadthafen", "Elbblick", "Brückenkopf"]

def kennung(n):
    for a, b in ((" ", "-"), ("ß", "ss"), ("ä", "ae"), ("ö", "oe"), ("ü", "ue")): n = n.lower().replace(a, b)
    return n

def osm_objekte(d):
    out = []
    for o in d["nodes"] + d["ways"]:
        P = np.array(o["xy"], float).reshape(-1, 2); out.append((o["t"], Polygon(P) if len(P) > 3 and (P[0] == P[-1]).all() else Point(P[0]) if len(P) == 1 else LineString(P)))
    for r in d["rels"]:
        p = shapely.get_parts(shapely.polygonize([shapely.union_all([LineString(q) for q in r["aussen"] if len(q) > 1])])) if r["aussen"] else []
        if len(p): out.append((r["t"], max(p, key=lambda q: q.area)))
    return out

def finden(O, merkmal, nahe, weit=130):
    k, v = merkmal.split("=", 1); best = None; q = Point(nahe)
    for t, g in O:
        if t.get(k, "").startswith(v):
            c = g.centroid; a = c.distance(q) if g.geom_type != "Polygon" or not g.contains(q) else c.distance(q) * .5
            if a < weit and (best is None or a < best[0]): best = (a, c if g.geom_type != "LineString" else g.interpolate(.5, normalized=True), g.area)
    return best

def main():
    d = R.osm(); N = Netz(); O = osm_objekte(d); W = json.loads((OUT / "water.json").read_text())["bodies"]; orte = []; r1 = lambda v: round(float(v), 1)
    gew = [shapely.make_valid(Polygon(np.array(b["o"]).reshape(-1, 2), [np.array(h).reshape(-1, 2) for h in b.get("h", [])])) for b in W]; fluss = max(zip(gew, W), key=lambda a: a[0].area); tief = fluss[0].buffer(-12)
    def neu(id, name, k, x, z, kurs_=None, zufahrt=True, **mehr):
        assert X0 <= x <= X1 and Z0 <= z <= Z1, id; e = dict(id=id, name=name, k=k, x=r1(x), z=r1(z), y=round(float(R.gelaende(x, z)[0]), 2))
        if kurs_ is not None: e["kurs"] = kurs_; e["r"] = round(-math.radians(kurs_), 3)
        if zufahrt:
            s = N.auf_strasse(x, z) or N.auf_strasse(x, z, 7, weit=600)
            if s: e["zufahrt"] = dict(x=r1(s[0]), z=r1(s[1]), kurs=s[2], strasse=s[3]["name"], c=s[3]["c"], abstand=round(s[4]))
        e.update(mehr); orte.append(e); return e
    for zeile in LISTE.strip().splitlines():
        id, name, k, m, p = zeile.split("|"); p = tuple(map(float, p.split(","))); f = finden(O, m, p, 9000 if p == (0, 0) else 400 if m.startswith("name=") else 130)
        if not f: print("nicht gefunden:", id, m); continue
        mehr = dict(flaeche=round(f[2])) if f[2] > 300 else {}
        if k == "anleger":                                             # Startpunkt für Boote: 12 m vom Ufer
            q = shapely.ops.nearest_points(tief, f[1])[0]; mehr["wasser"] = dict(x=r1(q.x), z=r1(q.y), y=fluss[1]["y"], abstand=round(q.distance(f[1])))
        neu(id, name, k, f[1].x, f[1].y, **mehr)
    for n in ORTSTEILE:
        f = next((g for t, g in O if t.get("name") == n and t.get("place") in ("suburb", "village", "hamlet")), None)
        if f is not None and abs(f.x) < X1 and Z0 < f.y < Z1: neu("ortsteil-" + n.lower(), n, "ortsteil", f.x, f.y)
        else: print("Ortsteil außerhalb:", n)
    for a in KREUZUNGEN:
        p = N.kreuzung(*a)
        if p: neu("kreuzung-" + "-".join(kennung(q.replace("straße", "str").replace("Straße", "str").replace(" ", "")) for q in a), " / ".join(a), "kreuzung", *p, zufahrt=False)
        else: print("keine Kreuzung", a)
    for n, p in KREISEL.items(): neu("kreisel-" + kennung(n), "Kreisverkehr " + n, "kreisel", *p)
    for id, name, a, b in BRUECKEN:
        for p, q, ende in ((a, b, "a"), (b, a, "b")):
            s = N.auf_strasse(*p, maxc=3, weit=60)
            if not s: print("Brückenkopf fehlt", id, ende); continue
            k = s[2] if abs((s[2] - kurs(q[0] - p[0], q[1] - p[1]) + 180) % 360 - 180) < 90 or s[3]["ow"] else round((s[2] + 180) % 360, 1); neu(f"{id}-{ende}", f"{name}, Kopf {ende.upper()}", "brueckenkopf", s[0], s[1], k, False, strasse=s[3]["name"])
    for l in json.loads((OUT / "rail.json").read_text())["lines"]:
        if l["br"] and l["n"] == "Berlin–Halle":
            Q = np.array(l["p"]).reshape(-1, 3)
            if R.bogen(Q[:, [0, 2]])[-1] > 400 and not any(o["id"].startswith("bahnbruecke-elbe") for o in orte):
                for p, e in ((Q[0], "a"), (Q[-1], "b")): neu("bahnbruecke-elbe-" + e, "Eisenbahnbrücke über die Elbe, Kopf " + e.upper(), "brueckenkopf", p[0], p[2], None, False, deck=round(float(p[1]), 2))
    for n in STRASSEN:
        E = [e for e in N.E if e["name"] == n and e["c"] <= 6]
        if not E: print("Straße fehlt", n); continue
        e = max(E, key=lambda e: R.laengen(e["P"]).sum()); q, r = R.auf(e["P"], R.bogen(e["P"])[-1] / 2); neu("strasse-" + kennung(n), n, "strasse", *q[0], kurs(r[0, 1], -r[0, 0]), False, breite=e["w"], c=e["c"])
    for i, (L, a, b, n, c) in enumerate(geraden(N, n=8), 1):
        u = (b - a) / math.hypot(*(b - a))
        for p, v, e in ((a, u, "a"), (b, -u, "b")): q = p + v * 25; neu(f"gerade-{i}-{e}", f"Lange Gerade {n or 'ohne Namen'} ({round(L)} m), Ende {e.upper()}", "gerade", *q, kurs(*v), False, laenge=round(L), strasse=n, c=c)
    for i, (st, a, b, n, c) in enumerate(steilen(N, n=6), 1): neu(f"steigung-{i}", f"Steigung {n or 'ohne Namen'} ({st * 100:.1f} % auf 60 m)", "steigung", *a, kurs(*(b - a)), False, prozent=round(st * 100, 1), oben=dict(x=r1(b[0]), z=r1(b[1])), strasse=n)
    for i, (L, a, b) in enumerate(landebahnen(N, gew), 1):
        y = R.gelaende(*np.stack([a, b], 1)); neu(f"landebahn-{i}", f"Elbwiese {i}, freie Bahn {round(L)} x 40 m", "landebahn", *a, kurs(*(b - a)), True, laenge=round(L), breite=40, ende=dict(x=r1(b[0]), z=r1(b[1]), y=round(float(y[1]), 2)))
    assert len({o["id"] for o in orte}) == len(orte), "Kennung doppelt"
    info = dict(koordinaten="x Ost, z Süd, y = NHN - 64 m (Gelände)", kurs="Grad im Uhrzeigersinn, 0 = Norden, 90 = Osten", r="rotation.y für ein Objekt, das unverdreht nach -z schaut (= -kurs in rad)",
                zufahrt="nächster Punkt auf einer befahrbaren Straße (Klasse c bis 6, abseits davon Feldweg c = 7), Kurs in Einbahnstraßen in Fahrtrichtung", wasser="Startpunkt für Boote, mindestens 12 m vom Ufer der Elbe", quelle="OpenStreetMap (ODbL), DGM1/DOM1 GeoBasis-DE / LVermGeo ST")
    z = ROOT / "docs/recherche/orte.json"; z.write_text("{\n \"info\": " + json.dumps(info, ensure_ascii=False) + ",\n \"orte\": [\n  " + ",\n  ".join(json.dumps(o, ensure_ascii=False) for o in orte) + "\n ]\n}\n")
    from collections import Counter
    print(len(orte), "Orte", dict(Counter(o["k"] for o in orte)))
    for o in orte:
        if o.get("wasser", {}).get("abstand", 0) > 60 or o["k"] in ("gerade", "steigung", "landebahn", "brueckenkopf"): print("  ", {k: v for k, v in o.items() if k not in ("r", "k", "y")})

if __name__ == "__main__": main()
