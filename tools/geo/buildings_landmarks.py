"""Grundrisse der Wahrzeichen -> docs/recherche/wahrzeichen-grundrisse.json (Weltmeter, fuer die Modellbauer).

Je Wahrzeichen: Gesamtgrundriss, Boden-, Trauf- und Firsthoehe, Tuerme und alle LoD2-Teile mit ihren echten Dach- und Wandflaechen.
MARKEN: lod2 = letzte 5 Zeichen der LoD2-Kennung, x = 1: wird im Client durch ein handgebautes Modell ersetzt.
Aufruf: python buildings_landmarks.py   (nach buildings_geo.py)
"""
import json, re
import numpy as np
import requests
from geo import CACHE, ROOT, OUT, X0, Z0, local_to_utm32

MARKEN = [
    dict(id="schlosskirche", name="Schlosskirche", x=1, lod2=["31YBb"], osm="Schlosskirche",
         tuerme=[dict(name="Nordwestturm mit Haube und Inschriftband", h=88)], info="Rundturm 88 m ueber Gelaende (allgemein genannte Hoehe); Thesentuer an der Nordseite; Portalseite zum Schlossplatz."),
    dict(id="schloss", name="Schloss Wittenberg", x=1, lod2=["62Un1", "62Un2", "05E3y"], osm="Schloss",
         info="West- und Suedfluegel, flaches Dach seit dem Umbau; Suedwestturm rund mit Aussichtsebene."),
    dict(id="stadtkirche", name="Stadtkirche St. Marien", x=1, lod2=["31YF4"], osm="Stadtkirche", info="Zwei Westtuerme mit achteckigen Aufsaetzen und Bruecke; Hallenschiff im Westen, niedrigerer Chor im Osten."),
    dict(id="fronleichnamskapelle", name="Fronleichnamskapelle", x=1, lod2=["31YF8"], osm="Fronleichnamskapelle", info="Kleine Backsteinkapelle suedoestlich der Stadtkirche, Dachreiter."),
    dict(id="rathaus", name="Altes Rathaus", x=1, lod2=["31YF2"], osm="Rathaus", info="Markt 26; je vier Zwerchhaeuser an Nord- und Suedseite, Prunkportal mit Altan in der Mitte der Suedseite."),
    dict(id="lutherhaus", name="Lutherhaus", x=1, lod2=["31YIX"], osm="Lutherhaus", info="Suedfluegel des Augusteum-Hofs, Collegienstraße 54; Treppenturm zum Hof (Norden)."),
    dict(id="augusteum", name="Augusteum", x=1, lod2=["31YH6"], osm="Augusteum", info="Strassenfluegel mit Durchfahrt und Westfluegel, Collegienstraße 54."),
    dict(id="melanchthonhaus", name="Melanchthonhaus", x=1, lod2=["31YAh"], osm="Melanchthonhaus", info="Collegienstraße 60, Renaissancegiebel mit Rundbogen-Staffeln zur Strasse; der graue Neubau Nr. 61 steht westlich (eigener Eintrag)."),
    dict(id="melanchthonhaus_neubau", name="Melanchthonhaus Erweiterungsbau", x=0, lod2=["31YJS"], info="Collegienstraße 61, fensterarmer grauer Ziegelbau von 2013."),
    dict(id="leucorea", name="Leucorea (Fridericianum)", x=1, lod2=["31YLQ", "6eLR1"], osm="Leucorea", info="Collegienstraße 62 (Strassenfluegel) und 62 b (Hoffluegel)."),
    dict(id="cranachhof_markt4", name="Cranachhof Markt 4", x=1, lod2=["31YAH"], osm="Cranach", info="Vorderhaus am Markt mit Seitenfluegeln im Hof."),
    dict(id="cranachhof_schlossstrasse1", name="Cranachhaus Schlossstraße 1", x=1, lod2=["31YIW", "31YHa"], osm="Cranach", info="Groesster Buergerhof der Stadt, Vierfluegelanlage bis zur Suedseite."),
    dict(id="hundertwasserschule", name="Luther-Melanchthon-Gymnasium (Hundertwasserschule)", x=1, lod2=["2Yfdn"], osm="Luther-Melanchthon-Gymnasium", info="Schillerstraße 22 a; umgebauter H-foermiger DDR-Typenbau mit Kuppeln und Baeumen auf dem Dach."),
    dict(id="hauptbahnhof", name="Lutherstadt Wittenberg Hauptbahnhof", x=1, lod2=["82AVZ"], osm="Hauptbahnhof", info="Empfangsgebaeude (Gruener Bahnhof, 2016), Am Hauptbahnhof 5. Das weisse Membrandach des Busbahnhofs liegt nordwestlich bei etwa x=1213, z=-175 (kein Gebaeude im Kataster)."),
    dict(id="asisi_panorama", name="Asisi Panorama LUTHER 1517", x=1, lod2=["6VOYq", "6VOYr"], osm="Panorama", info="Lutherstraße 42; weisse Rotunde, Durchmesser rund 30 m, mit flachem Eingangsriegel an der Nordostseite."),
    dict(id="arsenal", name="Das Arsenal", x=0, lod2=["31YJV", "31YJW"], osm="Arsenal", info="Einkaufszentrum zwischen Arsenalplatz und Jüdenstraße, Glasdach ueber der Mittelachse, dunkelrotes Metalldach."),
    dict(id="parkhaus_arsenal", name="Parkhaus Arsenal", x=0, lod2=["31YJU"], info="Mauerstraße 17, mit Bruecke zum Arsenal."),
    dict(id="zeughaus", name="Zeughaus (Städtische Sammlungen)", x=0, lod2=["31YF1"], osm="Zeughaus", info="Juristenstraße 16 a am Arsenalplatz."),
    dict(id="stadthaus", name="Stadthaus am Arsenalplatz", x=0, lod2=["6719D"], osm="Stadthaus", info="Mauerstraße 18, Vierfluegelhof am Arsenalplatz."),
    dict(id="klosterkirche", name="Ehemalige Klosterkirche (Historische Stadtinformation)", x=0, lod2=["31YBU", "31YBV"], osm="Kloster"),
    dict(id="exerzierhalle", name="Exerzierhalle", x=0, lod2=["31YEH"], osm="Exerzierhalle", info="Lutherstraße 57, noerdlich des Arsenalplatzes."),
    dict(id="stadthalle", name="Stadthalle", x=0, lod2=["2YhB9", "2YhC5"], osm="Stadthalle", info="An der Stadthalle 1."),
    dict(id="clack_theater", name="Clack Theater", x=0, lod2=["31YAK"], osm="Clack", info="Markt 1."),
    dict(id="phoenix_theater", name="Phönix Theaterwelt", x=0, lod2=["71G3Q"], osm="Phönix", info="Thomas-Müntzer-Straße 13 / Wichernstraße 11 a."),
    dict(id="futurea", name="Futurea Science Center", x=0, lod2=["31YyT"], osm="Futurea", info="Markt 25."),
    dict(id="brauhaus", name="Brauhaus Wittenberg im Beyerhof", x=0, lod2=["31YAF", "31Yvv"], osm="Brauhaus", info="Markt 6 mit Hoffluegel."),
    dict(id="schlossstrasse_14_15", name="Schlossstraße 14/15 (Vorschloss, Jugendherberge)", x=0, lod2=["31YAP", "31YJi", "31YJj"], osm="Jugendherberge", info="Schliesst den Schlosshof nach Osten und Norden ab."),
    dict(id="schlossplatz_1e", name="Schlossplatz 1 E", x=0, lod2=["6NwWS"], info="Langer Neubau an der Suedseite des Schlosshofs."),
    dict(id="schlossplatz_1d", name="Schlossplatz 1 D", x=0, lod2=["31YEK"]),
    dict(id="schlossplatz_1abc", name="Schlossplatz 1 A bis C", x=0, lod2=["31YIz", "31YIA", "31YIB"]),
    dict(id="schlossplatz_2", name="Schlossplatz 2", x=0, lod2=["31YB7"], info="Gegenueber der Schlosskirche."),
    dict(id="schlossplatz_3", name="Schlossplatz 3 und 3 A", x=0, lod2=["31YB8", "31YB9"]),
    dict(id="schlossplatz_4", name="Schlossplatz 4", x=0, lod2=["31YBa"]),
    dict(id="piesteritz_kaufhaus", name="Werkssiedlung Piesteritz: Karl-Liebknecht-Platz 19 mit Torbauten", x=0, lod2=["31R84", "31QQW", "31QQK"], info="Walmdachbau am Nordende des Platzes, dahinter das Halbrund Am Tore; Durchfahrten beiderseits."),
    dict(id="piesteritz_tor_west", name="Werkssiedlung Piesteritz: Torbau Dessauer Straße 166", x=0, lod2=["31QQF", "31QQH"], info="Westlicher Kopfbau der Einfahrt von der Dessauer Straße."),
    dict(id="piesteritz_tor_ost", name="Werkssiedlung Piesteritz: Torbau Dessauer Straße 167", x=0, lod2=["31R6m"], info="Oestlicher Kopfbau der Einfahrt."),
    dict(id="piesteritz_vereinshaus", name="Werkssiedlung Piesteritz: Lange Zeile, ehem. Vereinshaus", x=0, lod2=["31R2v"]),
    dict(id="piesteritz_kirche", name="Werkssiedlung Piesteritz: Kirche an der Langen Zeile", x=0, lod2=["31QZd"], osm="Gnadenkirche"),
    dict(id="piesteritz_schule", name="Lucas-Cranach-Gymnasium (Piesteritz)", x=0, lod2=["31R8D"], osm="Lucas-Cranach-Gymnasium", info="Pestalozzistraße 1, Zeltdachturm in der Achse der Strasse An der Stiege."),
    dict(id="christuskirche", name="Christuskirche Kleinwittenberg", x=0, w="9e5f4a", lod2=["2XJnK"], osm="Christuskirche"),
    dict(id="neues_rathaus", name="Neues Rathaus (Lutherstraße 56)", x=0, lod2=["31YGw"], osm="Rathaus"),
    dict(id="skw_schornstein", name="SKW Piesteritz: hoher Schornstein", x=0, lod2=["05E2e"], info="Hoehe laut Kataster 120 m."),
    dict(id="skw_schornstein_2", name="SKW Piesteritz: Schornstein 69 m", x=0, lod2=["05E2m"]),
    dict(id="skw_lager_1", name="SKW Piesteritz: Lagerhalle Ost", x=0, lod2=["2WB2w", "2WB2J", "2WB2G"]),
    dict(id="skw_lager_2", name="SKW Piesteritz: Lagerhallen Nordost", x=0, lod2=["2WB1y", "2WB1z"]),
    dict(id="skw_kesselhaus", name="SKW Piesteritz: Kraftwerks-/Anlagenblock", x=0, lod2=["2WzT3", "2WzVA"]),
    dict(id="skw_tuerme", name="SKW Piesteritz: hohe Anlagentuerme", x=0, lod2=["2WB2H", "2WzTi", "2WzTN"]),
    dict(id="skw_tanks", name="SKW Piesteritz: Grosstanks", x=0, lod2=["0c3H1", "0c3H2", "0c3H3", "0c3H4", "0c3H0", "0gMns", "0cb7z", "0c3GU", "0c3GP", "0c3GQ", "0c3GZ"], info="Runde Behaelter, je Teil ein Kreisgrundriss."),
    dict(id="agrochemie_halle", name="Agro-Chemie-Park Piesteritz: Grosshalle Dessauer Straße 126 B", x=0, lod2=["6YlLl"]),
    dict(id="wasserturm_hbf", name="Wasserturm am Hauptbahnhof", x=0, lod2=["2Yoxu"], osm="Wasserturm"),
    dict(id="wasserturm_bw", name="Wasserturm Bahnbetriebswerk", x=0, lod2=["2XnSj"], osm="Wasserturm", info="OSM nennt 34 m Hoehe."),
    dict(id="wasserturm_dessauer", name="Wasserturm Dessauer Straße 10/11 (ehem. Sägewerk)", x=0, lod2=[], punkt=[-1563.6, 189.6], masse=[5.2, 6.0, 16.0], info="Baudenkmal; Lage und Hoehe (Oberkante y=26,3) aus DOM1, nicht im LoD2."),
    dict(id="bunkerberg", name="Bunkerberg", x=0, lod2=[], punkt=[767, 296], info="Aussichtshuegel in den Wallanlagen (kein Gebaeude), Aussichtspunkt nach OSM."),
]


def dom1(xm0, zm0, xm1, zm1, key):
    """Oberflaechenmodell DOM1 (NHN) fuer ein Rechteck in Weltmetern: Raster, E links, N oben, Schrittweite"""
    P = np.array([local_to_utm32(x, z) for x, z in ((xm0, zm0), (xm1, zm0), (xm1, zm1), (xm0, zm1))])
    return dom1_utm(*np.floor(P.min(0)), *np.ceil(P.max(0)), key)


def dom1_utm(e0, n0, e1, n1, key):
    f = CACHE / f"gebaeude/dom1/{key}.tif"
    if not f.exists():
        f.parent.mkdir(parents=True, exist_ok=True)
        q = ("https://geodatenportal.sachsen-anhalt.de/ows_WCS_ST_DOM1?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Coverage1"
             f"&SUBSET=x,http://www.opengis.net/def/crs/EPSG/0/25832({e0:.0f},{e1:.0f})&SUBSET=y,http://www.opengis.net/def/crs/EPSG/0/25832({n0:.0f},{n1:.0f})"
             f"&FORMAT=image/tiff&SCALESIZE=x({e1 - e0:.0f}),y({n1 - n0:.0f})")
        r = requests.get(q, timeout=60, headers={"User-Agent": "Mozilla/5.0 (compatible; geodata-fetch/1.0)"}).content
        i = min([k for k in (r.find(b"II*\0"), r.find(b"MM\0*")) if k >= 0], default=-1)
        if i < 0: return None
        j = r.rfind(b"\r\n--wcs"); f.write_bytes(r[i:j if j > i else None])
    import rasterio
    with rasterio.open(f) as d: a = d.read(1)
    return a, e0, n1, (e1 - e0) / a.shape[1]


def r2(v): return round(float(v), 2)
def flach(c): return [r2(v) for x, n in c for v in (x, -n)]


def ringe(g):
    from shapely.geometry.polygon import orient
    return [flach(list(orient(p, 1.0).exterior.coords)[:-1]) for p in (g.geoms if hasattr(g, "geoms") else [g]) if p.geom_type == "Polygon"]


def main():
    import buildings_geo as G
    from shapely.ops import unary_union
    import shapely
    ids = {i for m in MARKEN for i in m["lod2"]}
    D = {d["id"][-5:]: d for d in G.load() if d["id"][-5:] in ids}
    osm = {}
    try:
        import buildings
        haus, gew, orte = buildings.osm_laden(); osm = dict(haus=haus, orte=orte)
    except Exception as e:
        print("OSM:", e)
    aus = []
    for m in MARKEN:
        ds = [D[i] for i in m["lod2"] if i in D]; fehlt = [i for i in m["lod2"] if i not in D]
        if fehlt: print(m["id"], "LoD2 fehlt:", fehlt)
        E = {"id": m["id"], "name": m["name"], "x": m["x"]}
        if m.get("info"): E["info"] = m["info"]
        teile = [(d, p) for d in ds for p in d["parts"]]
        if m.get("punkt"):
            x, z = m["punkt"]; E["mitte"] = [x, z]; T = np.fromfile(OUT / "terrain.bin", "<i2").reshape(1921, 2561)
            i, j = int(round((z - Z0) / 4)), int(round((x - X0) / 4)); w = T[i - 12:i + 13, j - 12:j + 13]
            E["gelaendeY"] = r2(T[i, j] / 100); E["gelaendeUmgebungMinY"] = r2(w.min() / 100); E["gelaendeUmgebungMaxY"] = r2(w.max() / 100)
            if m.get("masse"): b, l, h = m["masse"]; E.update(grundriss=[[x - b / 2, z + l / 2, x + b / 2, z + l / 2, x + b / 2, z - l / 2, x - b / 2, z - l / 2]], hoehe=h)
            aus.append(E); continue
        if teile:
            U = unary_union([p["poly"].buffer(0.02, join_style=2) for _, p in teile]).buffer(-0.02, join_style=2).simplify(0.05)
        else:
            tr = [(p, t, o) for p, t, o in osm.get("haus", []) if m.get("osm") and re.search(m["osm"], t.get("name", ""), re.I)]
            pk = [(p, t) for p, t in osm.get("orte", []) if m.get("osm") and re.search(m["osm"], t.get("name", ""), re.I)]
            if not tr:
                E["fehlt"] = "nicht im LoD2 benannt" + ("; OSM-Punkt: " + ", ".join(f"{t['name']} x={p.x:.0f} z={-p.y:.0f}" for p, t in pk[:4]) if pk else ""); aus.append(E); print(m["id"], E["fehlt"]); continue
            U = unary_union([q[0] for q in tr]); E["osm"] = [q[2] for q in tr]
        if osm.get("haus") and "osm" not in E:
            o = [(q.intersection(U).area, t, i) for q, t, i in osm["haus"] if q.intersects(U)]
            E["osm"] = [i for a, t, i in sorted(o, key=lambda q: -q[0]) if a > 15][:6]
            nm = [t["name"] for a, t, i in o if a > 15 and t.get("name")]
            if nm: E["osmName"] = nm
        c = U.centroid; E["mitte"] = [r2(c.x), r2(-c.y)]; E["grundriss"] = ringe(U)
        ha = U.minimum_rotated_rectangle.exterior.coords
        k = max(range(2), key=lambda k: np.hypot(ha[k + 1][0] - ha[k][0], ha[k + 1][1] - ha[k][1]))
        E["richtung"] = r2(np.degrees(np.arctan2(ha[k + 1][1] - ha[k][1], ha[k + 1][0] - ha[k][0])) % 180)
        s = sorted(np.hypot(ha[k + 1][0] - ha[k][0], ha[k + 1][1] - ha[k][1]) for k in range(2)); E["laenge"], E["breite"] = r2(s[1]), r2(s[0])
        if teile:
            hp = max((p for _, p in teile), key=lambda p: p["poly"].area)
            E["lod2"] = [d["id"] for d in ds]; E["adresse"] = sorted({" ".join(filter(None, a)) for d in ds for a in d["addr"] if a[0]})
            E["bodenY"] = r2(min(p["g"] for _, p in teile)); E["traufeY"] = r2(np.median([q[:, 2].min() for q in hp["roofs"]])); E["firstY"] = r2(hp["ymax"]); E["hoechsterPunktY"] = r2(max(p["ymax"] for _, p in teile))
            tm = [p for _, p in teile if p["ymax"] > hp["ymax"] + 3]
            if tm: E["tuermeLoD2"] = [{"mitte": [r2(p["poly"].centroid.x), r2(-p["poly"].centroid.y)], "spitzeY": r2(p["ymax"]), "hoeheUeberBoden": r2(p["ymax"] - E["bodenY"]), "traufeY": r2(np.median([q[:, 2].min() for q in p["roofs"]])), "grundriss": ringe(p["poly"])} for p in sorted(tm, key=lambda p: -p["ymax"])]
        if m.get("tuerme"): E["tuermeBekannt"] = m["tuerme"]
        try:
            b = U.bounds; a, e0, n1, s = dom1(b[0] - 3, -b[3] - 3, b[2] + 3, -b[1] + 3, m["id"])
            from geo import utm32_to_local
            ii = np.dstack(np.meshgrid(np.arange(a.shape[1]), np.arange(a.shape[0]))).reshape(-1, 2)
            x, z = utm32_to_local(e0 + (ii[:, 0] + .5) * s, n1 - (ii[:, 1] + .5) * s)
            im = shapely.contains_xy(U.buffer(0.5), x, -z); v = np.where(im, a.reshape(-1), -1e9); j = int(v.argmax())
            E["dom1Max"] = {"y": r2(v[j] - 64), "x": r2(x[j]), "z": r2(z[j])}
        except Exception as e:
            print(m["id"], "DOM1:", repr(e)[:100])
        E["teile"] = [{"lod2": d["id"][-5:], "grundriss": ringe(p["poly"])[0], "loecher": [flach(list(h.coords)[:-1]) for h in p["poly"].interiors], "bodenY": r2(p["g"]), "dachUntenY": r2(p["ymin"]), "dachObenY": r2(p["ymax"]),
                       "dachform": p["roof"], "t": p["t"], "a": r2(p["a"]), "h": r2(p["h"]), "r": r2(p["r"]), "abweichung": r2(p["mx"]),
                       "dach": [[r2(v) for x, n, y in f.tolist() for v in (x, y, -n)] for f in p["roofs"]],
                       "wand": [[r2(v) for x, n, y in f.tolist() for v in (x, y, -n)] for f in p["walls"]]} for d, p in teile]
        aus.append(E)
        print(f"{m['id']:28s} x{m['x']} Teile {len(teile):3d}  Boden {E.get('bodenY')} First {E.get('firstY')} max {E.get('hoechsterPunktY')} DOM1 {E.get('dom1Max')} {E.get('osmName', '')}")
    kopf = {"_lies_mich": "Koordinaten in Weltmetern: x Ost, y Hoehe (NHN minus 64), z Sued. grundriss: [x,z, x,z, ...] gegen den Uhrzeigersinn von oben (Norden oben), je zusammenhaengendem Stueck eine Liste. "
            "richtung/a: Grad, 0 = Ost-West, 90 = Nord-Sued. dach/wand: [x,y,z, ...] echte LoD2-Flaechen, von aussen gesehen gegen den Uhrzeigersinn. t/h/r: einfaches Dachmodell, abweichung = groesster Fehler in m. "
            "dachform: 1000 flach, 2100 Pult, 3100 Sattel, 3200 Walm, 3300 Krueppelwalm, 3500 Zelt, 3700 Kuppel, 4000 Turm, 5000 Mischform. dom1Max: hoechster Punkt des Oberflaechenmodells (1-m-Raster) im Grundriss, bei spitzen Tuermen etwas zu niedrig, kann Baeume enthalten.",
            "quelle": "LoD2/DOM1: (c) GeoBasis-DE / LVermGeo ST, dl-de/by-2-0; OSM: (c) OpenStreetMap-Mitwirkende"}
    z = ROOT / "docs/recherche/wahrzeichen-grundrisse.json"; z.parent.mkdir(parents=True, exist_ok=True)
    z.write_text("{\n" + ",\n".join(f'"{k}": {json.dumps(v, ensure_ascii=False)}' for k, v in kopf.items()) + ',\n"wahrzeichen": [\n' + ",\n".join(json.dumps(e, ensure_ascii=False, separators=(",", ":")) for e in aus) + "\n]}\n", encoding="utf-8")
    print(len(aus), "Wahrzeichen", z.stat().st_size, "Bytes")


if __name__ == "__main__":
    main()
