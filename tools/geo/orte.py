"""Ortsverzeichnis docs/recherche/orte.json: nützliche Punkte mit exakten Weltkoordinaten (x, z), Höhe y und Fahrtrichtung.
Quellen: roads.json, rail.json, OSM-Auszug (roads.osm), DGM1/DOM1.  Aufruf: python orte.py"""
import json, math
from concurrent.futures import ThreadPoolExecutor
import numpy as np, shapely
from scipy.ndimage import binary_dilation, uniform_filter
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

if __name__ == "__main__":
    f, g = hindernisse(); print(f.shape, f[1000:].mean())
