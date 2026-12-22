"""Geländeraster terrain.bin aus DGM1 (LVermGeo ST, WCS). Siehe docs/DATEN.md.

Aufruf (aus tools/geo):
  python terrain.py --laden      nur DGM1-Kacheln holen (1 m, cache/gelaende/dgm1/{E_km}_{N_km}.tif, EPSG:25832, Int16 cm NHN)
  python terrain.py              alles: laden (falls noetig), Raster rechnen, water.json einbetten, terrain.bin + meta.json schreiben
"""
import argparse, json, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio, requests
from rasterio.io import MemoryFile
from geo import *

HIER = CACHE / "gelaende"
DGM = HIER / "dgm1"
WCS = ("https://geodatenportal.sachsen-anhalt.de/ows_WCS_ST_DGM1?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=ST_DGM1"
       "&SUBSET=x,http://www.opengis.net/def/crs/EPSG/0/25832({0},{1})&SUBSET=y,http://www.opengis.net/def/crs/EPSG/0/25832({2},{3})&FORMAT=image/tiff")
RAND = 40                      # m Rand um die Welt
SCHRITT, NX, NZ = 4, 2561, 1921
NODATA = -32768


def kacheln():
    """km-Kacheln (E, N) in UTM32, die die Welt samt Rand beruehren."""
    r = np.linspace(0, 1, 60)
    xs = np.concatenate([X0 - RAND + r * (X1 - X0 + 2 * RAND)] * 2 + [np.full(60, X0 - RAND), np.full(60, X1 + RAND)])
    zs = np.concatenate([np.full(60, Z0 - RAND), np.full(60, Z1 + RAND)] + [Z0 - RAND + r * (Z1 - Z0 + 2 * RAND)] * 2)
    E, N = local_to_utm32(xs, zs)
    aus = []
    for e in range(int(E.min() // 1000), int(E.max() // 1000) + 1):
        for n in range(int(N.min() // 1000), int(N.max() // 1000) + 1):
            # Kachel nur nehmen, wenn sie die gedrehte Welt wirklich beruehrt
            g = np.linspace(0, 1000, 21); ge, gn = np.meshgrid(e * 1000 + g, n * 1000 + g)
            x, z = utm32_to_local(ge, gn)
            if ((x > X0 - RAND - 50) & (x < X1 + RAND + 50) & (z > Z0 - RAND - 50) & (z < Z1 + RAND + 50)).any():
                aus.append((e, n))
    return aus


def hole(k):
    e, n = k
    ziel = DGM / f"{e}_{n}.tif"
    if ziel.exists():
        return ziel
    for versuch in range(5):
        try:
            r = requests.get(WCS.format(e * 1000, e * 1000 + 1000, n * 1000, n * 1000 + 1000), timeout=90,
                             headers={"User-Agent": "geo-tools/1.0"})
            i = r.content.find(b"II*\x00")
            if r.status_code != 200 or i < 0:
                raise IOError(f"{r.status_code} {r.content[:200]!r}")
            with MemoryFile(r.content[i:]) as m, m.open() as d:
                a, tr = d.read(1), d.transform
            assert a.shape == (1000, 1000), a.shape
            ok = np.isfinite(a) & (a > 20) & (a < 300)
            b = np.where(ok, np.round(np.where(ok, a, 0) * 100), NODATA).astype(np.int16)
            tmp = ziel.with_suffix(".part")
            with rasterio.open(tmp, "w", driver="GTiff", width=1000, height=1000, count=1, dtype="int16", crs="EPSG:25832",
                               transform=tr, nodata=NODATA, compress="deflate", predictor=2, zlevel=6) as d:
                d.write(b, 1)
            tmp.rename(ziel)
            print(e, n, f"min {a[ok].min() if ok.any() else None} max {a[ok].max() if ok.any() else None} luecken {(~ok).sum()}", flush=True)
            return ziel
        except Exception as ex:
            print("Fehler", e, n, versuch, ex, flush=True); time.sleep(3 * (versuch + 1))
    raise SystemExit(f"Kachel {k} nicht geladen")


def laden():
    DGM.mkdir(parents=True, exist_ok=True)
    ks = kacheln()
    with ThreadPoolExecutor(3) as p:
        list(p.map(hole, ks))
    print("Kacheln:", len(ks), flush=True)
    return ks

M = 8                          # m Rand im lokalen 1-m-Raster
LOKAL = HIER / "dgm1_lokal.npy"  # Int16 cm NHN, Pixelmitte x = X0-M+0.5+i, z = Z0-M+0.5+j


def lokal():
    """DGM1 in das lokale System umgerechnet (1 m), gecacht. Zeilen Nord -> Sued."""
    if LOKAL.exists():
        return np.load(LOKAL, mmap_mode="r")
    from scipy.ndimage import map_coordinates
    ks = laden()
    e0, e1 = min(k[0] for k in ks), max(k[0] for k in ks) + 1
    n0, n1 = min(k[1] for k in ks), max(k[1] for k in ks) + 1
    mos = np.full(((n1 - n0) * 1000, (e1 - e0) * 1000), NODATA, np.int16)
    for e, n in ks:
        with rasterio.open(DGM / f"{e}_{n}.tif") as d:
            j = (n1 - 1 - n) * 1000; i = (e - e0) * 1000
            mos[j:j + 1000, i:i + 1000] = d.read(1)
    W, H = X1 - X0 + 2 * M, Z1 - Z0 + 2 * M
    aus = np.zeros((H, W), np.int16)
    for z in range(0, H, 512):
        for x in range(0, W, 1024):
            xs = X0 - M + 0.5 + np.arange(x, min(W, x + 1024)); zs = Z0 - M + 0.5 + np.arange(z, min(H, z + 512))
            gx, gz = np.meshgrid(xs, zs)
            E, N = local_to_utm32(gx, gz)
            co = np.array([n1 * 1000 - N - 0.5, E - e0 * 1000 - 0.5])
            v = map_coordinates(mos, co, order=1, output=np.float32, mode="nearest")
            aus[z:z + len(zs), x:x + len(xs)] = np.round(v)
    assert aus.min() > 4000, "Luecken im DGM1"
    np.save(LOKAL, aus)
    return np.load(LOKAL, mmap_mode="r")


def daemme(h, knoten):
    """Unter Bruecken: hat das DGM dort noch einen Damm, wird laengs des unterfuehrten Weges von Ausfahrt zu Ausfahrt interpoliert."""
    from shapely import STRtree
    from shapely.geometry import LineString
    from water import auszug, weg_breite
    wege = [w for w in auszug()["wege"] if len(w["p"]) > 1 and not w["fl"]]
    br = [(LineString(w["p"]), weg_breite(w), w) for w in wege if w["br"]]
    unten = [(LineString(w["p"]), weg_breite(w), w) for w in wege if not w["br"] and not w["tu"] and w["h"] not in ("steps",) and w["r"] not in ("abandoned", "razed")]
    baum = STRtree([u[0] for u in unten])
    lage = lambda w, sonst: int(w["la"]) if str(w["la"]).lstrip("-").isdigit() else sonst
    aus = 0
    for b, bb, bw in br:
        deck = b.buffer(bb / 2 + 1.0, cap_style=2)
        for k in baum.query(b, predicate="crosses"):
            u, ub, uw = unten[k]
            if lage(uw, 0) >= lage(bw, 1):
                continue
            s = deck.buffer(1.0).intersection(u)
            for t in getattr(s, "geoms", [s]):
                if t.geom_type != "LineString" or t.length < 2 or t.length > 60:
                    continue
                a, e = sorted((u.project(t.interpolate(0)), u.project(t.interpolate(t.length))))
                a, e = max(0, a - 4), min(u.length, e + 4)
                q = np.array([u.interpolate(v).coords[0] for v in np.linspace(a, e, 9)])
                v = knoten(h, q[:, 0], q[:, 1])
                soll = np.linspace(v[0], v[-1], 9)
                if (v - soll).max() < 0.8:
                    continue
                # Knoten im Korridor des unteren Weges auf die Verbindung absenken
                st = LineString(q); kor = st.buffer(ub / 2 + 1.5, cap_style=2); x0, z0, x1, z1 = kor.bounds
                n = 0
                for j in range(max(0, int((z0 - Z0) / 4)), min(NZ, int((z1 - Z0) / 4) + 2)):
                    for i in range(max(0, int((x0 - X0) / 4)), min(NX, int((x1 - X0) / 4) + 2)):
                        from shapely.geometry import Point
                        p = Point(X0 + 4 * i, Z0 + 4 * j)
                        if kor.covers(p):
                            z = v[0] + (v[-1] - v[0]) * st.project(p) / st.length
                            if h[j, i] > z:
                                h[j, i] = z; n += 1
                aus += 1
                print(f"  Damm unter Bruecke {bw['id']} ({bw['h'] or bw['r']}) ueber {uw['id']} ({uw['h'] or uw['r']}): {(v - soll).max():.1f} m, {n} Knoten, bei ({q[4][0]:.0f},{q[4][1]:.0f})")
    return aus


def betten(h, delta):
    """Gewaesserbetten eintiefen, danach die Ufer knapp ueber den Spiegel heben. Gibt die Nassmaske zurueck."""
    from scipy.ndimage import distance_transform_edt
    from shapely import from_wkt
    from water import raster
    B = json.loads((HIER / "betten.json").read_text())
    nass = np.zeros(h.shape, bool); ufer = []
    for q in B["betten"]:
        y = q["y"]
        if q["achse"]:                       # Bach: alle Knoten, die naeher als 2,9 m an der Achse liegen (durchgehende Rinne)
            g = from_wkt(q["achse"]).buffer(max(2.9, from_wkt(q["g"]).area / max(1, from_wkt(q["achse"]).length) / 2 - 0.9))
            r = 1
        else:
            g = from_wkt(q["g"]); a, b, c, d = g.bounds; r = 1 if (c - a) * (d - b) < 4e6 else 2
        m, i0, j0, _ = raster(g, r, 16)
        f = SCHRITT // r
        oi, oj = -i0 % f, -j0 % f            # erstes Pixel, das auf einem Gelaendeknoten liegt
        S = (slice(oj, None, f), slice(oi, None, f))
        di, da = distance_transform_edt(m)[S] * r, distance_transform_edt(~m)[S] * r
        J, I = (j0 + oj) // f, (i0 + oi) // f
        F = (slice(J, J + di.shape[0]), slice(I, I + di.shape[1]))
        H, N = h[F], nass[F]
        drin = di > 0
        if not drin.any():
            c = g.representative_point(); drin[int(np.clip(round((c.y - Z0) / 4) - J, 0, drin.shape[0] - 1)), int(np.clip(round((c.x - X0) / 4) - I, 0, drin.shape[1] - 1))] = True
        bett = y - np.minimum(q["t"], (0.3 if not q["achse"] else q["t"]) + di * q["st"])
        H[drin] = np.where(N[drin], np.minimum(H[drin], bett[drin]), bett[drin]) if q["achse"] else bett[drin]
        N |= drin
        ufer.append((F, (~drin) & (da <= 7), y + 0.12 + 0.04 * np.minimum(da, 7)))
    n = 0
    for F, m, w in ufer:
        m = m & ~nass[F] & (h[F] < w)
        h[F][m] = w[m].astype(np.float32); n += int(m.sum())
    print("Bettknoten:", int(nass.sum()), "angehobene Uferknoten:", n)
    return nass, B["elbeY"]


def main():
    import datetime, os, subprocess
    L = lokal()
    if not (HIER / "betten.json").exists():
        subprocess.check_call([sys.executable, "water.py"])
    # 4-m-Knoten = Mittel der 4 x 4 umliegenden 1-m-Werte
    h = np.empty((NZ, NX), np.float32)
    for j in range(0, NZ, 128):
        n = min(128, NZ - j); a = M - 2 + 4 * j
        h[j:j + n] = np.asarray(L[a:a + 4 * n, M - 2:M - 2 + 4 * NX], np.float32).reshape(n, 4, NX, 4).mean((1, 3)) / 100 - Y0
    from scipy.ndimage import map_coordinates
    knoten = lambda g, x, z: map_coordinates(g, [(z - Z0) / 4, (x - X0) / 4], order=1, mode="nearest")
    print("Daemme unter Bruecken entfernt:", daemme(h, knoten))
    h += np.load(HIER / "elbe_delta.npy")
    nass, elbe_y = betten(h, None)
    assert np.isfinite(h).all() and h.shape == (NZ, NX)
    v = np.round(h * 100).astype("<i2")
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = OUT / "terrain.bin.part"; v.tofile(tmp); os.replace(tmp, OUT / "terrain.bin")
    np.packbits(nass).tofile(HIER / "nass.bits")
    w = json.loads((OUT / "water.json").read_text())
    z = {}
    for b in w["bodies"]:
        z[b["k"]] = z.get(b["k"], 0) + 1
    meta = dict(
        attribution=["Geobasisdaten © GeoBasis-DE / LVermGeo ST, dl-de/by-2-0 (DGM1, DOM1, LoD2, DOP), Daten verändert",
                     "© OpenStreetMap-Mitwirkende, ODbL 1.0"],
        generated=datetime.date.today().isoformat(),
        bounds=dict(x0=X0, x1=X1, z0=Z0, z1=Z1, tile=TILE), origin=dict(lat=LAT0, lon=LON0, y0=Y0),
        terrain=dict(nx=NX, nz=NZ, step=SCHRITT, unit=0.01),
        elbeY=elbe_y, heightRange=[round(float(v.min()) / 100, 2), round(float(v.max()) / 100, 2)],
        counts=dict(water=z, waterBodies=len(w["bodies"]), riverPoints=len(w["river"]["width"])))
    (OUT / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1))
    print("terrain.bin", (OUT / "terrain.bin").stat().st_size, "Hoehen", meta["heightRange"], "elbeY", elbe_y)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--laden", action="store_true")
    laden() if ap.parse_args().laden else main()
