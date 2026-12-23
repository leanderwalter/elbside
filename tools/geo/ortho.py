"""Luftbild (DOP20, LVermGeo ST, dl-de/by-2-0) holen, entzerren und farblich aufbereiten.

Aufruf:  python ortho.py [roh] [zentrum] [farbe]     (ohne Angabe: alles)
  roh      cache/dop_2m.png       2 m/px, unveraenderte Farben (fuer Dachfarben usw.)
  zentrum  cache/dop_center.png   0,5 m/px, unveraendert
  farbe    public/data/ortho.webp, ortho_center.webp
Rohkacheln liegen unter cache/luftbild/ und werden nur einmal geladen.
"""
import io, sys, time
from concurrent.futures import ThreadPoolExecutor
import numpy as np, requests
from PIL import Image
from scipy.ndimage import binary_erosion, gaussian_filter, map_coordinates, uniform_filter
from geo import *

Image.MAX_IMAGE_PIXELS = None
WMS = "https://www.geodatenportal.sachsen-anhalt.de/wss/service/ST_LVermGeo_DOP_WMS_OpenData/guest"
RAW = CACHE / "luftbild"
RAW.mkdir(parents=True, exist_ok=True)
CX0, CX1, CZ0, CZ1 = -1024, 1024, -768, 768          # Ausschnitt ortho_center


def kachel(e, n, size, res):
    """Eine WMS-Kachel (Suedwestecke e,n; Kantenlaenge size m; res m/px) als Pfad, mit Cache."""
    f = RAW / f"dop_{res:g}_{e}_{n}.jpg"
    if f.exists():
        return f
    px = round(size / res)
    p = dict(SERVICE="WMS", VERSION="1.3.0", REQUEST="GetMap", LAYERS="lsa_lvermgeo_dop20_2", STYLES="",
             CRS="EPSG:25832", BBOX=f"{e},{n},{e+size},{n+size}", WIDTH=px, HEIGHT=px, FORMAT="image/jpeg")
    for versuch in range(5):
        try:
            r = requests.get(WMS, params=p, timeout=90, headers={"User-Agent": "Mozilla/5.0"})
            if r.ok and r.headers.get("content-type", "").startswith("image/jpeg"):
                Image.open(io.BytesIO(r.content)).load()
                t = f.with_suffix(".tmp"); t.write_bytes(r.content); t.rename(f)
                return f
            print("Fehler", r.status_code, r.content[:120], flush=True)
        except Exception as ex:
            print("Fehler", ex, flush=True)
        time.sleep(3 * (versuch + 1))
    raise RuntimeError(f"Kachel {f.name} nicht ladbar")


def gitter(x0, x1, z0, z1, size, rand=8):
    """UTM-Kacheln, die ein lokales Rechteck ueberdecken."""
    xs = np.array([x0, x1, x0, x1, x0, x1, 0, 0]); zs = np.array([z0, z0, z1, z1, 0, 0, z0, z1])
    E, N = local_to_utm32(xs, zs)
    e0, e1 = int((E.min() - rand) // size), int((E.max() + rand) // size)
    n0, n1 = int((N.min() - rand) // size), int((N.max() + rand) // size)
    return [(e * size, n * size) for n in range(n0, n1 + 1) for e in range(e0, e1 + 1)]


def schneidet(e, n, size, x0, x1, z0, z1, rand=8):
    """Liegt die gedrehte Kachel wirklich im Rechteck?"""
    t = np.linspace(0, size, 9)
    E, N = np.meshgrid(e + t, n + t)
    x, z = utm32_to_local(E.ravel(), N.ravel())
    return ((x > x0 - rand) & (x < x1 + rand) & (z > z0 - rand) & (z < z1 + rand)).any()


def entzerren(x0, x1, z0, z1, res, size, src, sub, name, block=512):
    """UTM-Kacheln auf das lokale Raster umrechnen, sub x sub Stuetzpunkte je Pixel gemittelt."""
    ks = [k for k in gitter(x0, x1, z0, z1, size) if schneidet(*k, size, x0, x1, z0, z1)]
    print(name, len(ks), "Kacheln", flush=True)
    with ThreadPoolExecutor(3) as ex:
        list(ex.map(lambda k: kachel(*k, size, src), ks))
    print("geladen", flush=True)
    W, H = round((x1 - x0) / res), round((z1 - z0) / res)
    out = np.zeros((H, W, 3), np.uint8)
    cache = {}
    vorhanden = set(ks)

    def lade(k):
        if k not in cache:
            while len(cache) >= 6:
                cache.pop(next(iter(cache)))
            cache[k] = np.asarray(Image.open(kachel(*k, size, src)).convert("RGB"))
        return cache[k]

    off = (np.arange(sub) + .5) / sub
    for bz in range(0, H, block):
        for bx in range(0, W, block):
            h, w = min(block, H - bz), min(block, W - bx)
            px = (bx + (np.arange(w)[:, None] + off).ravel()) * res + x0
            pz = (bz + (np.arange(h)[:, None] + off).ravel()) * res + z0
            # Projektion auf 9x9 Stuetzpunkten, dazwischen bilinear (Fehler < 1 mm)
            gx, gz = np.linspace(px[0], px[-1], 9), np.linspace(pz[0], pz[-1], 9)
            GE, GN = local_to_utm32(*np.meshgrid(gx, gz))
            iz, ix = np.meshgrid(np.linspace(0, 8, len(pz)), np.linspace(0, 8, len(px)), indexing="ij")
            E = map_coordinates(GE, [iz, ix], order=1); N = map_coordinates(GN, [iz, ix], order=1)
            acc = np.zeros(E.shape + (3,), np.float32)
            ke, kn = np.floor(E / size).astype(int), np.floor(N / size).astype(int)
            for a, b in {(int(a), int(b)) for a, b in zip(ke.ravel(), kn.ravel())}:
                m = (ke == a) & (kn == b)
                k = (a * size, b * size)
                if k not in vorhanden:
                    continue
                im = lade(k)
                c = (E[m] - k[0]) / src - .5; r = (k[1] + size - N[m]) / src - .5
                for ch in range(3):
                    acc[m, ch] = map_coordinates(im[:, :, ch], [r, c], output=np.float32, order=1, mode="nearest")
            acc = acc.reshape(h, sub, w, sub, 3).mean((1, 3))
            out[bz:bz + h, bx:bx + w] = np.clip(acc + .5, 0, 255)
        print(f"  Zeile {bz + h}/{H}", flush=True)
    t = CACHE / (name + ".tmp")
    Image.fromarray(out).save(t, "PNG", compress_level=3)
    t.rename(CACHE / name)
    print("fertig", CACHE / name, out.shape, out.mean((0, 1)).round(1), flush=True)


def roh():
    entzerren(X0, X1, Z0, Z1, 2, 2000, 1, 2, "dop_2m.png")


def zentrum():
    entzerren(CX0, CX1, CZ0, CZ1, .5, 1000, .25, 2, "dop_center.png")


def gefuehrt(L, r, eps):
    """Kantenerhaltende Glaettung (Guided Filter mit sich selbst)."""
    m = uniform_filter(L, r); v = uniform_filter(L * L, r) - m * m
    a = v / (v + eps); b = m - a * m
    return uniform_filter(a, r) * L + uniform_filter(b, r)


def aufbereiten(rgb, res):
    """Schatten anheben und entblauen, leicht entsaettigen, aufhellen. uint8 -> uint8."""
    f = rgb.astype(np.float32) / 255
    L = f @ np.float32([.3, .59, .11])
    basis = np.clip(gefuehrt(L, max(3, int(14 / res) | 1), .004), .02, 1)
    # dunkle Flaechen kraeftig, helle kaum anheben; Feinzeichnung bleibt erhalten
    ziel = .045 + .955 * basis ** .80
    ziel = np.where(ziel > .70, .70 + (ziel - .70) * .55, ziel)
    # Schatten auf versiegelten Flaechen sind blaustichig, Baumkronen nicht anfassen
    gruen = np.clip((f[..., 1] - np.maximum(f[..., 0], f[..., 2])) / basis * 9, 0, 1)
    s = uniform_filter(np.clip((.36 - basis) / .12, 0, 1) * (1 - gruen), 3)
    ziel += s * np.maximum(.42 - ziel, 0) * .75
    f *= (ziel / basis)[..., None]
    f *= 1 + s[..., None] * np.float32([.07, .0, -.12])
    f *= np.float32([1.025, 1.0, .965])                    # insgesamt etwas waermer
    L = (f @ np.float32([.3, .59, .11]))[..., None]
    f = L + (f - L) * .96
    return (np.clip(f, 0, 1) * 255 + .5).astype(np.uint8)


def _raster(geoms, x0, z0, res, w, h):
    from rasterio.features import rasterize
    from rasterio.transform import Affine
    geoms = [(g, 1) for g in geoms if not g.is_empty]
    if not geoms: return np.zeros((h, w), bool)
    return rasterize(geoms, (h, w), transform=Affine(res, 0, x0, 0, res, z0), dtype="uint8").astype(bool)


def bodenfarbe(f, gut, ziel, res):
    """Ersatzfarbe fuer die Pixel 'ziel' aus benachbartem Boden 'gut': gewichtete Mittel ueber wachsende Weiten (grobe Stufen verkleinert)."""
    h, w = gut.shape
    gf = np.dstack([f * gut[..., None], gut]).astype(np.float32)
    aus, offen, k = np.zeros((h, w, 3), np.float32), ziel.copy(), 1
    for sigma in (2.5, 6, 16, 50):
        while sigma / (res * k) > 4 and min(gf.shape[:2]) > 64:          # halbieren, bis der Filter klein ist
            gf = gf[:gf.shape[0] // 2 * 2, :gf.shape[1] // 2 * 2]
            gf = (gf[::2, ::2] + gf[1::2, ::2] + gf[::2, 1::2] + gf[1::2, 1::2]) / 4
            k *= 2
        q = np.dstack([gaussian_filter(gf[..., c], sigma / (res * k), truncate=2.5) for c in range(4)])
        iz, ix = np.nonzero(offen)
        if len(iz) == 0: break
        p = np.stack([map_coordinates(q[..., c], [(iz + .5) / k - .5, (ix + .5) / k - .5], order=1, mode="nearest") for c in range(4)], -1)
        ok = p[:, 3] > .05
        aus[iz[ok], ix[ok]] = p[ok, :3] / p[ok, 3:]
        offen[iz[ok], ix[ok]] = False
    aus[offen] = np.median(f[gut][::97], 0) if gut.any() else 128
    return aus


def saeubern(rgb, x0, z0, res):
    """Dachraender neben den Gebaeuden, Bruecken und Marktstaende durch Bodenfarbe ersetzen (Dachmitte bleibt fuer die Fernsicht)."""
    if not (CACHE / "osm.json").exists():
        print("ohne osm.json: keine Saeuberung"); return rgb
    from ground import osm_formen, ist_flaeche, bruecken_flaechen
    h, w = rgb.shape[:2]
    rahmen = (x0 - 20, z0 - 20, x0 + w * res + 20, z0 + h * res + 20)
    drin = lambda g: g.bounds[0] < rahmen[2] and g.bounds[2] > rahmen[0] and g.bounds[1] < rahmen[3] and g.bounds[3] > rahmen[1]
    formen = [(t, g) for t, g in osm_formen() if drin(g)]
    ras = lambda gs: _raster(gs, x0, z0, res, w, h)
    haus = [g for t, g in formen if "building" in t and ist_flaeche(g)]
    aussen = ras([g.buffer(max(1.3, .8 * res)) for g in haus])
    kern = binary_erosion(ras(haus), iterations=max(1, round(1 / res)))       # als Raster: Brandmauern zwischen Haeusern bleiben Dach
    bruecke = ras(bruecken_flaechen(formen, 10)) & ~aussen                      # samt Schlagschatten
    bruecke_weit = ras(bruecken_flaechen(formen, 18))
    markt = ras([g for t, g in formen if t.get("name") in ("Marktplatz", "Markt") and "building" not in t and ist_flaeche(g) and g.area < 12000]) & ~aussen
    f = rgb.astype(np.float32)
    hell = f @ np.float32([.3, .59, .11]) > 76
    rng = np.random.default_rng(7)
    korn = gaussian_filter(rng.standard_normal((h, w), np.float32), .7) * 9
    ziel = (aussen & ~kern) | bruecke
    ersatz = bodenfarbe(f, ~aussen & ~bruecke_weit & hell, ziel, res)
    f[ziel] = ersatz[ziel] + korn[ziel][:, None]
    if markt.any():                                   # Wochenmarkt weg, Pflasterfarbe wie der Kirchplatz
        platz = gaussian_filter(rng.standard_normal((h, w), np.float32), 5 / res) * (5 / res) * 7
        f[markt] = np.float32([166, 160, 148]) + (platz + korn)[markt][:, None]
    print("Saum+Bruecken", ziel.sum(), "px, Markt", markt.sum(), "px", flush=True)
    return np.clip(f, 0, 255).astype(np.uint8)


def webp(rgb, ziel, maxmb):
    """Als WebP speichern, Qualitaet so hoch wie die Groessengrenze erlaubt."""
    im = Image.fromarray(rgb)
    for q in (93, 91, 88, 84, 80, 76, 72, 68, 64, 60, 55, 50, 45, 40, 35, 30, 25):
        b = io.BytesIO(); im.save(b, "WEBP", quality=q, method=4)
        if b.tell() <= maxmb * 1e6:
            break
    t = OUT / (ziel + ".tmp"); t.write_bytes(b.getvalue()); t.rename(OUT / ziel)
    print(ziel, "q", q, round(b.tell() / 1e6, 2), "MB", flush=True)


def farbe():
    OUT.mkdir(parents=True, exist_ok=True)
    for quelle, ziel, res, mb, x0, z0 in (("dop_2m.png", "ortho.webp", 2, 6, X0, Z0), ("dop_center.png", "ortho_center.webp", .5, 5, CX0, CZ0)):
        a = np.asarray(Image.open(CACHE / quelle).convert("RGB"))
        webp(saeubern(aufbereiten(a, res), x0, z0, res), ziel, mb)


if __name__ == "__main__":
    was = sys.argv[1:] or ["roh", "zentrum", "farbe"]
    for w in was:
        globals()[w]()
