"""LoD2-Kacheln (CityGML) des LVermGeo Sachsen-Anhalt holen und in kompakte Pickle-Dateien wandeln.

Quelle: Kostenfreie 3D-Gebaeudemodelle LoD2, dl-de/by-2-0, (c) GeoBasis-DE / LVermGeo ST.
Ablauf je Kachel (2 x 2 km): "prepare" liefert einen Einmal-Link, dahinter liegt eine ZIP mit der GML.
Ergebnis: cache/gebaeude/lod2/<id>.zip und cache/gebaeude/lod2/<id>.pkl
Aufruf: python buildings_lod2.py [fetch] [parse]
"""
import pickle, sys, time, zipfile
import requests
from lxml import etree
from geo import CACHE

DIR = CACHE / "gebaeude/lod2"
BASE = "https://www.lvermgeo.sachsen-anhalt.de/de/mod/4,1965,501/ajax/1/prepare/"
UA = {"User-Agent": "Mozilla/5.0 (compatible; geodata-fetch/1.0)", "X-Requested-With": "XMLHttpRequest"}
# Kachel-Kennung des Kartendownloaders -> untere linke Ecke in km (UTM32); alle, die die Welt schneiden
TILES = {}
for first, n, e0, n0 in [(691728, 7, 744, 5748), (691798, 7, 744, 5750), (691875, 6, 744, 5752),
                         (691950, 6, 744, 5754), (692015, 5, 746, 5756)]:
    for k in range(n):
        TILES[first + k] = (e0 + 2 * k, n0)


def fetch():
    DIR.mkdir(parents=True, exist_ok=True)
    s = requests.Session(); s.headers.update(UA)
    # dichte Mitte zuerst
    order = sorted(TILES, key=lambda i: abs(TILES[i][0] - 750) + abs(TILES[i][1] - 5752))
    for i in order:
        f = DIR / f"{i}.zip"
        if f.exists() and zipfile.is_zipfile(f):
            continue
        for a in range(5):
            try:
                url = s.get(BASE, params={"items": i, "format": "zip"}, timeout=90).text.strip()
                if not url.startswith("https://"):
                    raise RuntimeError("kein Link: " + url[:80])
                tmp = f.with_suffix(".part")
                with s.get(url, timeout=180, stream=True) as r:
                    r.raise_for_status()
                    with open(tmp, "wb") as o:
                        for c in r.iter_content(1 << 20):
                            o.write(c)
                if not zipfile.is_zipfile(tmp):
                    raise RuntimeError("keine ZIP")
                tmp.rename(f)
                print("ok", i, TILES[i], f.stat().st_size, flush=True)
                break
            except Exception as e:
                print("Fehler", i, a, repr(e)[:150], flush=True); time.sleep(5 * (a + 1))
        time.sleep(0.5)


NS = {"b": "http://www.opengis.net/citygml/building/1.0", "g": "http://www.opengis.net/gml",
      "gen": "http://www.opengis.net/citygml/generics/1.0", "x": "urn:oasis:names:tc:ciq:xsdschema:xAL:2.0"}
B, G = "{%s}" % NS["b"], "{%s}" % NS["g"]
KIND = {B + "WallSurface": 0, B + "RoofSurface": 1, B + "GroundSurface": 2, B + "ClosureSurface": 3}


def ring(el):
    t = [float(v) for v in el.find(".//" + G + "posList").text.split()]
    p = [tuple(t[k:k + 3]) for k in range(0, len(t), 3)]
    return p[:-1] if p[0] == p[-1] else p


def part(el):
    """Ein Building ohne Teile oder ein BuildingPart."""
    faces = []
    for bb in el.findall(B + "boundedBy"):
        for srf in bb:
            typ = KIND.get(srf.tag)
            if typ is None:
                continue
            for pg in srf.iter(G + "Polygon"):
                ext = ring(pg.find(G + "exterior"))
                faces.append((typ, ext, [ring(h) for h in pg.findall(G + "interior")]))
    att = {a.get("name"): (a.findtext("gen:value", namespaces=NS) or "") for a in el.findall("gen:stringAttribute", NS)}
    return {"id": el.get(G + "id"), "roof": el.findtext(B + "roofType"),
            "mh": float(el.findtext(B + "measuredHeight") or 0), "att": att, "faces": faces}


def parse(i):
    src, dst = DIR / f"{i}.zip", DIR / f"{i}.pkl"
    if dst.exists() and dst.stat().st_mtime > src.stat().st_mtime:
        return
    out = []
    with zipfile.ZipFile(src) as z:
        for n in z.namelist():
            if not n.lower().endswith((".gml", ".xml")):
                continue
            with z.open(n) as fh:
                for _, el in etree.iterparse(fh, tag=B + "Building", resolve_entities=False, no_network=True, huge_tree=True):
                    d = part(el)
                    d["fn"] = el.findtext(B + "function"); d["name"] = el.findtext(G + "name")
                    d["storeys"] = el.findtext(B + "storeysAboveGround")
                    d["addr"] = [(a.findtext(".//x:ThoroughfareName", namespaces=NS), a.findtext(".//x:ThoroughfareNumber", namespaces=NS))
                                 for a in el.findall(B + "address")]
                    d["parts"] = [part(p) for p in el.findall(B + "consistsOfBuildingPart/" + B + "BuildingPart")]
                    out.append(d)
                    par = el.getparent(); el.clear()
                    if par is not None and par.getparent() is not None:
                        par.getparent().remove(par)
    pickle.dump(out, open(dst, "wb"), protocol=4)
    print("gelesen", i, TILES[i], len(out), "Gebaeude,", sum(len(d["parts"]) for d in out), "Teile", flush=True)


if __name__ == "__main__":
    was = sys.argv[1:] or ["fetch", "parse"]
    if "fetch" in was:
        fetch()
    if "parse" in was:
        for i in TILES:
            if (DIR / f"{i}.zip").exists():
                parse(i)
