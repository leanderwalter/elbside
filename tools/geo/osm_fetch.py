"""OSM-Ausschnitt aus dem Geofabrik-Auszug Sachsen-Anhalt nach cache/osm.json, im Format von Overpass "out body geom" (Knoten mit Tags, alle Wege und Relationen mit Geometrie)."""
import json, sys, requests, osmium
from geo import CACHE
URL = "https://download.geofabrik.de/europe/germany/sachsen-anhalt-latest.osm.pbf"
S, W, N, E = 51.830, 12.560, 51.908, 12.724
CACHE.mkdir(exist_ok=True); PBF, OUT = CACHE / "sachsen-anhalt.osm.pbf", CACHE / "osm.json"
if not PBF.exists():
    tmp = PBF.with_suffix(".tmp")
    with requests.get(URL, stream=True, timeout=60, headers={"User-Agent": "city-game-builder/0.1"}) as r, open(tmp, "wb") as f:
        r.raise_for_status()
        for c in r.iter_content(1 << 20): f.write(c)
    tmp.rename(PBF)
ins = lambda la, lo: S <= la <= N and W <= lo <= E
# 1. Knoten im Ausschnitt, 2. Wege mit einem Knoten darin und Relationen mit einem Mitglied darin, 3. fehlende Knoten nachladen
near, tags, ways, rels, extra = {}, [], {}, {}, set()
for o in osmium.FileProcessor(str(PBF)):
    if o.is_node():
        la, lo = o.location.lat, o.location.lon
        if ins(la, lo):
            near[o.id] = (la, lo)
            if len(o.tags): tags.append({"type": "node", "id": o.id, "lat": la, "lon": lo, "tags": dict(o.tags)})
    elif o.is_way():
        ref = [n.ref for n in o.nodes]
        if any(r in near for r in ref): ways[o.id] = {"type": "way", "id": o.id, "nodes": ref, "tags": dict(o.tags)}
    else:
        m = [{"type": {"n": "node", "w": "way", "r": "relation"}[x.type], "ref": x.ref, "role": x.role} for x in o.members]
        t = dict(o.tags)
        if any(x["type"] == "way" and x["ref"] in ways or x["type"] == "node" and x["ref"] in near for x in m) and t.get("type") in ("multipolygon", "route", "building", "waterway", "bridge", "site", "public_transport"):
            rels[o.id] = {"type": "relation", "id": o.id, "members": m, "tags": t}
            if t["type"] in ("multipolygon", "waterway", "bridge", "building"): extra |= {x["ref"] for x in m if x["type"] == "way" and x["ref"] not in ways}
print("erste Runde", len(near), len(ways), len(rels), len(extra), flush=True)
if extra:
    for o in osmium.FileProcessor(str(PBF), osmium.osm.WAY):
        if o.id in extra: ways[o.id] = {"type": "way", "id": o.id, "nodes": [n.ref for n in o.nodes], "tags": dict(o.tags), "outside": True}
need = {n for w in ways.values() for n in w["nodes"]} - near.keys()
if need:
    for o in osmium.FileProcessor(str(PBF), osmium.osm.NODE):
        if o.id in need: near[o.id] = (o.location.lat, o.location.lon)
for w in ways.values(): w["geometry"] = [{"lat": near[n][0], "lon": near[n][1]} for n in w["nodes"] if n in near]
for r in rels.values():
    for m in r["members"]:
        if m["type"] == "way" and m["ref"] in ways: m["geometry"] = ways[m["ref"]]["geometry"]
el = tags + [w for w in ways.values() if not w.pop("outside", False)] + list(rels.values())
t = OUT.with_suffix(".tmp"); t.write_text(json.dumps({"elements": el})); t.rename(OUT)
print("fertig", len(el), OUT.stat().st_size, flush=True)
