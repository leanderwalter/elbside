"""Gemeinsame Geo-Umrechnung. Siehe docs/DATEN.md."""
from pathlib import Path
from pyproj import Transformer
LAT0, LON0, Y0 = 51.8664, 12.6436, 64.0
X0, X1, Z0, Z1, TILE = -5120, 5120, -4096, 3584, 512
NTX, NTZ = 20, 15
LOCAL = f"+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs"
ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / "tools/geo/cache"
OUT = ROOT / "public/data"
_ll = Transformer.from_crs("EPSG:4326", LOCAL, always_xy=True)
_lli = Transformer.from_crs(LOCAL, "EPSG:4326", always_xy=True)
_u = Transformer.from_crs("EPSG:25832", LOCAL, always_xy=True)
_ui = Transformer.from_crs(LOCAL, "EPSG:25832", always_xy=True)

def to_local(lat, lon):
    x, n = _ll.transform(lon, lat); return x, -n
def to_latlon(x, z):
    lon, lat = _lli.transform(x, -z); return lat, lon
def utm32_to_local(E, N):
    x, n = _u.transform(E, N); return x, -n
def local_to_utm32(x, z):
    return _ui.transform(x, -z)
