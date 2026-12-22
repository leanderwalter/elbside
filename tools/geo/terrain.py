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


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--laden", action="store_true")
    a = ap.parse_args()
    laden()
