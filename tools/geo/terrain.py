"""Geländeraster terrain.bin aus DGM1 (LVermGeo ST, WCS). Siehe docs/DATEN.md.

Aufruf (aus tools/geo):
  python terrain.py --laden      nur DGM1-Kacheln holen (1 m, cache/gelaende/dgm1/{E_km}_{N_km}.tif, EPSG:25832, Int16 cm NHN)
  python terrain.py              alles: laden (falls noetig), Raster rechnen, water.json einbetten, terrain.bin + meta.json schreiben
  python terrain.py --pruefen    fertige Dateien kontrollieren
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


def wege_eben(h, L):
    """Schmale Einschnitte und Daemme (Unterfuehrungen, Rampen, Deichkronen) gehen im 4-m-Raster halb verloren:
    Knoten dicht an einer Wegachse bekommen dort die DGM-Hoehe der Achse, wenn sie mehr als 0,35 m abweichen."""
    from scipy.spatial import cKDTree
    from shapely.geometry import LineString
    from water import auszug, weg_breite
    P, R = [], []
    for w in auszug()["wege"]:
        if w["br"] or w["tu"] or w["fl"] or len(w["p"]) < 2 or w["h"] in ("steps", "proposed", "construction", "corridor") or w["r"] in ("abandoned", "razed", "proposed", "platform"):
            continue
        l = LineString(w["p"]); n = max(1, int(l.length // 2))
        P.append(np.array([l.interpolate(k / n, normalized=True).coords[0] for k in range(n + 1)]))
        R.append(np.full(n + 1, np.clip(weg_breite(w) / 2, 2.9, 5.0), np.float32))
    P, R = np.concatenate(P), np.concatenate(R)
    d = (P[:, 0] > X0) & (P[:, 0] < X1) & (P[:, 1] > Z0) & (P[:, 1] < Z1); P, R = P[d], R[d]
    i, j = np.floor(P[:, 0] - X0 + M).astype(int), np.floor(P[:, 1] - Z0 + M).astype(int)
    v = np.mean([L[j + a, i + b] for a in (-1, 0, 1) for b in (-1, 0, 1)], axis=0) / 100 - Y0
    # nur Knoten im Umfeld der Achsen anfassen
    nah = np.zeros(h.shape, bool); gi, gj = np.round((P[:, 0] - X0) / 4).astype(int), np.round((P[:, 1] - Z0) / 4).astype(int)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            nah[np.clip(gj + a, 0, NZ - 1), np.clip(gi + b, 0, NX - 1)] = True
    J, I = np.nonzero(nah)
    ab, k = cKDTree(P).query(np.stack([X0 + 4.0 * I, Z0 + 4.0 * J], 1), distance_upper_bound=5.0)
    ok = np.isfinite(ab); J, I, ab, k = J[ok], I[ok], ab[ok], k[ok]
    ok = (ab <= R[k]) & (np.abs(h[J, I] - v[k]) > 0.35)
    h[J[ok], I[ok]] = v[k][ok]
    return int(ok.sum())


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


def betten(h):
    """Gewaesserbetten eintiefen, danach die Ufer knapp ueber den Spiegel heben. Gibt Nassmaske und Elbspiegel zurueck."""
    from scipy.ndimage import distance_transform_edt, grey_closing
    from rasterio.features import rasterize
    from rasterio.transform import Affine
    from shapely import from_wkt
    from shapely.geometry import LineString, Point
    from water import auszug, raster, weg_breite
    B = json.loads((HIER / "betten.json").read_text())
    nass = np.zeros(h.shape, bool); ufer = []
    # --- Flaechen: Tiefe waechst mit dem Abstand vom Ufer
    for q in (q for q in B["betten"] if "g" in q):
        y = q["y"]; g = from_wkt(q["g"]); a, b, c, d = g.bounds; r = 1 if (c - a) * (d - b) < 4e6 else 2
        m, i0, j0, _ = raster(g, r, 16)
        f = SCHRITT // r
        oi, oj = -i0 % f, -j0 % f            # erstes Pixel, das auf einem Gelaendeknoten liegt
        S = (slice(oj, None, f), slice(oi, None, f))
        di, da = distance_transform_edt(np.pad(m, 1, mode="edge"))[1:-1, 1:-1][S] * r, distance_transform_edt(~m)[S] * r
        J, I = (j0 + oj) // f, (i0 + oi) // f
        F = (slice(J, J + di.shape[0]), slice(I, I + di.shape[1]))
        drin = di > 0
        if not drin.any():                   # kleiner Teich zwischen den Knoten: naechsten Knoten nehmen
            c = g.representative_point()
            drin[int(np.clip(round((c.y - Z0) / 4) - J, 0, drin.shape[0] - 1)), int(np.clip(round((c.x - X0) / 4) - I, 0, drin.shape[1] - 1))] = True
        h[F][drin] = (y - np.minimum(q["t"], 0.3 + di * q["st"]))[drin]
        nass[F] |= drin
        ufer.append((F, (~drin) & (da <= 7), y + 0.12 + 0.04 * np.minimum(da, 7)))
    n = 0
    for F, m, w in ufer:
        m = m & ~nass[F] & (h[F] < w)
        h[F][m] = w[m].astype(np.float32); n += int(m.sum())
    # --- Baeche: Querprofil aus dem Abstand zur Achse, damit die Rinne auch schraeg zum Raster gleich breit bleibt
    dm = np.full(h.shape, 99, np.float32); ys = np.zeros_like(dm); hw = np.zeros_like(dm)
    for q in (q for q in B["betten"] if "achse" in q):
        A = np.array(q["achse"]); x0, z0 = A.min(0) - 8; x1, z1 = A.max(0) + 8
        i0, i1 = max(0, int((x0 - X0) // 4)), min(NX, int((x1 - X0) // 4) + 2)
        j0, j1 = max(0, int((z0 - Z0) // 4)), min(NZ, int((z1 - Z0) // 4) + 2)
        gx, gz = np.meshgrid(X0 + 4.0 * np.arange(i0, i1), Z0 + 4.0 * np.arange(j0, j1))
        a, v = A[:-1], np.diff(A, axis=0); l = np.maximum((v ** 2).sum(1), 1e-6)
        t = np.clip(((gx[..., None] - a[:, 0]) * v[:, 0] + (gz[..., None] - a[:, 1]) * v[:, 1]) / l, 0, 1)
        d = np.hypot(gx[..., None] - a[:, 0] - t * v[:, 0], gz[..., None] - a[:, 1] - t * v[:, 1]).min(-1)
        F = (slice(j0, j1), slice(i0, i1)); w = d < dm[F]
        dm[F][w] = d[w]; ys[F][w] = q["y"]; hw[F][w] = q["hw"]
    # Wege ohne Bruecke bleiben stehen (Durchlass), ausser der Bach laeuft genau dort
    tr = Affine(4, 0, X0 - 2, 0, 4, Z0 - 2)
    weg = [LineString(w["p"]).buffer(max(weg_breite(w) / 2 + 0.8, 2.0)) for w in auszug()["wege"]
           if not w["br"] and not w["tu"] and len(w["p"]) > 1 and w["r"] not in ("abandoned", "razed", "proposed")]
    weg = rasterize(weg, out_shape=h.shape, transform=tr, dtype="uint8") > 0
    durch = rasterize([Point(x, z).buffer(r + 0.8) for x, z, r in B["durchlass"]], out_shape=h.shape, transform=tr, dtype="uint8") > 0
    frei = ~nass & ~durch & ~(weg & (dm > hw * 0.8))
    zu = grey_closing(h, size=(3, 3))
    rinne = frei & (dm < hw); rand = frei & (dm >= hw) & (dm < 7)
    h[rinne] = (ys - np.clip(0.15 + (hw - dm) * 0.25, 0.15, 0.6))[rinne]
    h[rand] = np.maximum(np.minimum(np.maximum(zu, h), ys + 0.1 + (dm - hw) * 0.7), ys + 0.1)[rand]
    print("Bettknoten Flaechen:", int(nass.sum()), "Baeche:", int(rinne.sum()), "angehobene Uferknoten:", n)
    return nass | rinne, B["elbeY"]


def main():
    import datetime, os, subprocess
    L = lokal()
    if not (HIER / "betten.json").exists():
        subprocess.check_call([sys.executable, "water.py"])
    # 4-m-Knoten = Gaussmittel (Sigma 1,6 m) der 1-m-Werte: glatt genug gegen Saegezaehne an schraegen Graeben, scharf genug fuer Deiche
    from scipy.ndimage import gaussian_filter1d
    h = np.empty((NZ, NX), np.float32); S = 1.6; R = 6
    for j in range(0, NZ, 128):
        n = min(128, NZ - j); a = M + 4 * j - R
        b = np.asarray(L[a:a + 4 * n + 2 * R], np.float32)
        b = gaussian_filter1d(b, S, axis=0, truncate=3.2)
        b = (b[R - 1::4][:n] + b[R::4][:n]) / 2          # Knoten liegt zwischen zwei Pixelmitten
        b = gaussian_filter1d(b, S, axis=1, truncate=3.2)
        h[j:j + n] = (b[:, M - 1:M - 1 + 4 * NX:4] + b[:, M:M + 4 * NX:4]) / 200 - Y0
    from scipy.ndimage import map_coordinates
    knoten = lambda g, x, z: map_coordinates(g, [(z - Z0) / 4, (x - X0) / 4], order=1, mode="nearest")
    print("Knoten auf Wegachsen gesetzt:", wege_eben(h, L))
    print("Daemme unter Bruecken entfernt:", daemme(h, knoten))
    h += np.load(HIER / "elbe_delta.npy")
    nass, elbe_y = betten(h)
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


def pruefen():
    """Kontrolle der fertigen Dateien: Groesse, Spitzen, Lage von Spiegeln und Ufern."""
    from scipy.ndimage import map_coordinates, median_filter
    from shapely.geometry import LineString
    h = np.fromfile(OUT / "terrain.bin", "<i2").reshape(NZ, NX) / 100
    hol = lambda x, z: map_coordinates(h, [(np.asarray(z) - Z0) / 4, (np.asarray(x) - X0) / 4], order=1, mode="nearest")
    for n, x, z in (("Schlosskirche", -407, -11), ("Marktplatz", 0, 0), ("Elbmitte", 0, 1010), ("Piesteritz", -3900, -300), ("NO-Ecke", 5000, -4000)):
        print(f"  {n:14} y {hol([x], [z])[0]:7.2f}  = {hol([x], [z])[0] + Y0:.2f} m NHN")
    d = np.abs(h - median_filter(h, 5)); print("  Abweichung vom 5x5-Median: >2 m", int((d > 2).sum()), " >4 m", int((d > 4).sum()), " max", round(float(d.max()), 2))
    W = json.loads((OUT / "water.json").read_text()); z = {}
    for b in W["bodies"]:
        o = np.array(b["o"]).reshape(-1, 2); o = np.vstack([o, o[:1]]); l = LineString(o)
        p = np.array([l.interpolate(v).coords[0] for v in np.arange(0, l.length, 4)])
        innen = np.all(np.abs(p - [(X0 + X1) / 2, (Z0 + Z1) / 2]) < [(X1 - X0) / 2 - 1, (Z1 - Z0) / 2 - 1], axis=1)
        luft = b["y"] - hol(p[:, 0], p[:, 1])
        e = z.setdefault(b["k"], [0, 0, 0, 0, []]); e[0] += 1; e[1] += int(innen.sum()); e[2] += int((luft[innen] > 0.1).sum()); e[3] += int((luft[innen] > 0.5).sum())
        if b["k"] != "stream" and (luft[innen] > 0.5).sum() > 2:
            q = p[innen][luft[innen] > 0.5]; e[4].append((b["n"], b["y"], len(q), round(float(luft[innen].max()), 1), *q[0].round().tolist()))
    for k, e in z.items():
        print(f"  {k}: {e[0]} Koerper, Randpunkte {e[1]}, schwebend >0,1 m {e[2]}, >0,5 m {e[3]}", *e[4][:12], sep="\n      ")


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--laden", action="store_true"); ap.add_argument("--pruefen", action="store_true")
    a = ap.parse_args()
    laden() if a.laden else pruefen() if a.pruefen else main()
