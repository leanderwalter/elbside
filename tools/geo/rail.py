"""Gleisnetz: OSM-Gleise -> public/data/rail.json (Format: docs/DATEN.md), Höhen aus DGM1 + 0,4 m.
Lage und Höhe aller Gleise werden in einem gemeinsamen Ausgleich geglättet, damit Weichen zusammenpassen und
die durchgehenden Strecken (main) genau auf den gezeichneten Gleisen liegen.  Aufruf: python rail.py (nutzt roads.py)"""
import heapq, json, math, time
from collections import defaultdict
import numpy as np, shapely
from scipy.sparse import coo_matrix, diags
from scipy.sparse.linalg import splu
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree
from geo import *
import roads as R
from roads import bogen, laengen, auf, gelaende, oberflaeche

H, GL_LAGE, GL_HOEHE = 5.0, 12.0, 45.0      # Punktabstand, Glättungslängen in m
SOK = .4                                    # Schienenoberkante über Gelände

def gleise(d):
    W = []
    for w in d["ways"]:
        t = w["t"]; k = t.get("railway")
        if k not in ("rail", "disused") or k == "disused" and t.get("building"): continue
        P = np.array(w["xy"])
        if P[:, 0].max() < X0 or P[:, 0].min() > X1 or P[:, 1].max() < Z0 or P[:, 1].min() > Z1 or len(P) < 2: continue
        art = "main" if t.get("usage") in ("main", "branch") and not t.get("service") and k == "rail" else "industrial" if t.get("usage") == "industrial" else "siding"
        br, tu = int(t.get("bridge", "no") != "no"), int(t.get("tunnel", "no") != "no")
        W.append(dict(ids=list(w["n"]), P=P, art=art, n=t.get("name", ""), ref=t.get("ref", ""), e=int(t.get("electrified") in ("contact_line", "yes")), sv=t.get("service", ""),
                      br=br, tu=0, halle=int(t.get("tunnel") == "building_passage"), lay=0, c={"main": 0, "siding": 1, "industrial": 2}[art], pd=t.get("railway:preferred_direction", "")))
    return W

def ausgleich(E, X, rand):
    """Alle Gleise im Abstand H abtasten und Lage + Höhe gemeinsam glätten. Setzt e['Q'] (x, y, z) und e['br']."""
    num = {k: i for i, k in enumerate(X)}; pos = [X[k] for k in X]; idx = []; frei = np.zeros(len(pos), bool).tolist(); b0 = []
    for e in E:
        s = bogen(e["P"]); n = max(2 if e["a"] == e["b"] else 1, int(round(s[-1] / H))); q = auf(e["P"], np.linspace(0, s[-1], n + 1))[0]
        ii = [num[e["a"]]] + list(range(len(pos), len(pos) + n - 1)) + [num[e["b"]]]
        pos += list(q[1:-1]); idx.append(np.array(ii)); b0 += [(i, e["br"]) for i in ii]
    N = len(pos); D = np.array(pos); auf_br = np.zeros(N, bool)
    for i, b in b0: auf_br[i] |= bool(b)
    # Krümmungszeilen: innerhalb der Kanten und an Knoten über jede glatte Fortsetzung
    z = [(q[i - 1], q[i], q[i + 1]) for q in idx for i in range(1, len(q) - 1)]
    an = defaultdict(list)
    for q in idx: an[q[0]].append(q[1]); an[q[-1]].append(q[-2])
    for k, l in an.items():
        for x in range(len(l)):
            for y in range(x + 1, len(l)):
                u, v = D[l[x]] - D[k], D[l[y]] - D[k]
                if u @ v < -.97 * math.hypot(*u) * math.hypot(*v): z.append((l[x], k, l[y]))
    z = np.array(z); h1, h2 = np.hypot(*(D[z[:, 1]] - D[z[:, 0]]).T), np.hypot(*(D[z[:, 2]] - D[z[:, 1]]).T); h1, h2 = np.maximum(h1, .5), np.maximum(h2, .5)
    r = np.arange(len(z)); K = coo_matrix((np.concatenate([2 / h1 / (h1 + h2), -2 / h1 / h2, 2 / h2 / (h1 + h2)]), (np.tile(r, 3), z.T.ravel())), (len(z), N)).tocsr(); KK = K.T @ K
    w = np.ones(N)
    for k, i in num.items():
        if k in rand: w[i] = 1e4
    lu = splu((diags(w) + GL_LAGE ** 4 * KK).tocsc()); L = np.stack([lu.solve(w * D[:, 0]), lu.solve(w * D[:, 1])], 1)
    print("Gleislage: größte Verschiebung %.2f m, 99%% unter %.2f m" % (np.hypot(*(L - D).T).max(), np.percentile(np.hypot(*(L - D).T), 99)))
    # Höhe: Gelände, auf Brücken Oberflächenmodell nur wo es nahe an der Verbindung liegt
    g = gelaende(L[:, 0], L[:, 1]) + SOK; w = np.where(auf_br, 0, 1.); w += 1e-7
    for _ in range(12):
        y = splu((diags(w) + GL_HOEHE ** 4 * KK).tocsc()).solve(w * g); a = np.abs(g - y); w = np.where(auf_br, 0, 1 / np.maximum(1, a / .12) ** 2) + 1e-7
    b = np.flatnonzero(auf_br); o = np.min([oberflaeche(L[b, 0] + dx, L[b, 1] + dz) for dx, dz in ((0, 0), (.7, 0), (-.7, 0), (0, .7), (0, -.7))], axis=0) + .2
    nah = np.abs(o - y[b]) < 1.2; w[b[nah]] = .2; g[b[nah]] = o[nah]; print("Brückenpunkte", len(b), "mit DOM", int(nah.sum()), "Abweichung Median %.2f" % np.median((o - y[b])[nah]))
    for _ in range(8):
        y = splu((diags(w) + GL_HOEHE ** 4 * KK).tocsc()).solve(w * g); a = np.abs(g - y); w = np.where(auf_br & (w < 1e-6), 1e-7, np.where(auf_br, .2, 1) / np.maximum(1, a / .12) ** 2 + 1e-7)
    boden = gelaende(L[:, 0], L[:, 1])
    for e, q in zip(E, idx): e["Q"] = np.stack([L[q, 0], y[q], L[q, 1]], 1); e["g"] = boden[q]
    for k, i in num.items(): X[k] = L[i]
    # Brückenflag dorthin verlängern, wo das Gelände neben dem Widerlager fehlt
    for e in E:
        m = np.full(len(e["Q"]), bool(e["br"])); e["bm"] = m
    kn = defaultdict(bool)
    for e in E:
        for k in ("a", "b"): kn[e[k]] |= bool(e["br"])
    for e in E:
        if e["br"]: continue
        d = e["Q"][:, 1] - e["g"]
        for k, rng in (("a", range(len(d))), ("b", range(len(d) - 1, -1, -1))):
            if kn[e[k]]:
                for i in list(rng)[:8]:
                    if d[i] < 1.2: break
                    e["bm"][i] = True
    return E

def linien(E):
    """Züge bilden, an Wechseln von Brücke, Fahrdraht und Art trennen, ausdünnen."""
    out = []
    for z in R.zuege(E, math.radians(14)):
        st = None
        def zu():
            if st and len(st["Q"]) > 1:
                Q = np.array(st["Q"]); keep = duenn(Q, .03)
                if bogen(Q[:, [0, 2]])[-1] > 2: out.append(dict(p=Q[keep], n=st["key"][3], e=st["key"][1], br=int(st["key"][0]), k=st["key"][2], halle=st["key"][4]))
        for i, vor in z:
            e = E[i]; Q, m = (e["Q"], e["bm"]) if vor else (e["Q"][::-1], e["bm"][::-1])
            for j in range(len(Q) - 1):
                key = (bool(m[j] and m[j + 1]), e["e"], e["art"], e["n"], e["halle"])
                if st is None or key != st["key"]: zu(); st = dict(key=key, Q=[Q[j]])
                st["Q"].append(Q[j + 1])
        zu(); st = None
    return out

def duenn(Q, tol):
    """Douglas-Peucker räumlich."""
    keep = np.zeros(len(Q), bool); keep[[0, -1]] = True; st = [(0, len(Q) - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2: continue
        d = Q[j] - Q[i]; q = Q[i + 1:j] - Q[i]; u = np.clip(q @ d / max(d @ d, 1e-9), 0, 1)[:, None]; a = np.linalg.norm(q - u * d, axis=1); k = int(a.argmax())
        if a[k] > tol: keep[i + 1 + k] = True; st += [(i, i + 1 + k), (i + 1 + k, j)]
    return keep

def weg(E, start, ziel, kosten):
    """Kürzester Gleisweg ohne Spitzkehren von Knoten start zu Knoten ziel; liefert [(Kante, vorwärts)]."""
    an = defaultdict(list)
    for i, e in enumerate(E):
        for vor in (True, False):
            Q = e["Q"][:, [0, 2]] if vor else e["Q"][::-1][:, [0, 2]]
            ein = Q[min(2, len(Q) - 1)] - Q[0]; aus = Q[-1] - Q[-min(3, len(Q))]
            an[e["a"] if vor else e["b"]].append((i, vor, ein / math.hypot(*ein), aus / math.hypot(*aus), e["b"] if vor else e["a"], bogen(Q)[-1]))
    q = [(0, 0, start, None, None)]; best = {}; n = 0
    while q:
        c, _, k, r, pfad = heapq.heappop(q); key = (k, pfad[0][:2] if pfad else None)
        if key in best: continue
        best[key] = c
        if k == ziel and pfad:
            l = []
            while pfad: l.append(pfad[0]); pfad = pfad[1]
            return c, l[::-1]
        for i, vor, ein, aus, k2, L in an[k]:
            if r is not None and r @ ein < .94: continue
            n += 1; heapq.heappush(q, (c + L * kosten(E[i]), n, k2, aus, ((i, vor), pfad)))
    return None

def strecke(E, pf, ab=8.0):
    """Gleisweg als gleichmäßig abgetastete Linie."""
    Q = np.vstack([(E[i]["Q"] if v else E[i]["Q"][::-1])[(1 if n else 0):] for n, (i, v) in enumerate(pf)]); s = bogen(Q[:, [0, 2]]); m = np.concatenate([[True], np.diff(s) > 1e-6]); Q, s = Q[m], s[m]
    t = np.linspace(0, s[-1], int(s[-1] / ab) + 1); return np.stack([np.interp(t, s, Q[:, k]) for k in range(3)], 1)

def netz(d):
    W = gleise(d); E, X, rand = R.kanten_bauen(W, set()); print(len(W), "Gleiswege,", len(E), "Kanten")
    R.glaetten(E, .02); return ausgleich(E, X, rand), X, rand

# (Name, Startknoten, Zielknoten): Startpunkte am Kartenrand, Rechtsfahrbetrieb. Lage wird am Rand gesucht.
STRECKEN = [("Berlin - Halle/Leipzig", "6132", (X1, -1523), (-1540, Z1)), ("Halle/Leipzig - Berlin", "6132", (-1533, Z1), (X1, -1518)),
            ("Dessau - Falkenberg", "6207", (X0, -949), (X1, 206)), ("Falkenberg - Dessau", "6207", (X1, 201), (X0, -954))]

def bahnhoefe(d):
    B = []
    for n in d["nodes"]:
        t = n["t"]
        if t.get("railway") in ("station", "halt") and abs(n["xy"][0]) < X1 and Z0 < n["xy"][1] < Z1: B.append((t.get("name", ""), np.array(n["xy"])))
    return B

def bahnsteige(d, E, B):
    """Bahnsteigflächen, Kante 1,68 m neben der Gleismitte. y = Schienenoberkante am Bahnsteig, Oberkante also y + h."""
    G = [LineString(e["Q"][:, [0, 2]]) for e in E]; T = STRtree(G); frei = shapely.union_all([g.buffer(1.68, cap_style="flat") for g in G]); out = []
    roh = []
    for w in d["ways"]:
        if w["t"].get("railway") != "platform": continue
        P = np.array(w["xy"]); roh.append((Polygon(P) if len(P) > 3 and (P[0] == P[-1]).all() else LineString(P).buffer(2.0, cap_style="flat", join_style="mitre"), w["t"]))
    for r in d["rels"]:
        if r["t"].get("railway") == "platform":
            l = shapely.polygonize([shapely.union_all([LineString(q) for q in r["aussen"] if len(q) > 1])]); roh += [(p, r["t"]) for p in shapely.get_parts(l)]
    for p, t in roh:
        for q in shapely.get_parts(p.buffer(0).difference(frei)):
            if q.area < 40: continue
            q = q.simplify(.08); i = int(T.nearest(q)); e = E[i]
            j = np.hypot(e["Q"][:, 0] - q.centroid.x, e["Q"][:, 2] - q.centroid.y).argmin(); c = shapely.get_coordinates(q.exterior)[:-1]
            bf = min(B, key=lambda b: math.hypot(*(b[1] - [q.centroid.x, q.centroid.y])))[0] if B else ""
            out.append(dict(p=np.round(c, 2).ravel().tolist(), h=.55, y=round(float(e["Q"][j, 1]), 2), n=bf, ref=t.get("ref") or t.get("local_ref", "")))
    return out

def main(d=None):
    t0 = time.time(); d = d or R.osm(); E, X, rand = netz(d); L = linien(E); B = bahnhoefe(d); P = bahnsteige(d, E, B); M, info = [], []
    kosten = lambda e: (1 if e["art"] == "main" else 1.6 if e["art"] == "siding" else 4) * (3 if e["sv"] == "crossover" else 1)
    for n, ref, a, b in STRECKEN:
        r = [k for e in E for k in (e["a"], e["b"]) if k in rand and e["ref"] == ref]
        s, z = (min(r, key=lambda k: math.hypot(*(X[k] - np.array(p)))) for p in (a, b)); w = weg(E, s, z, kosten)
        if not w: print("KEIN WEG", n); continue
        Q = strecke(E, w[1]); M.append(Q); ln = LineString(Q[:, [0, 2]]); hal = {}
        for p in P:
            c = Polygon(np.array(p["p"]).reshape(-1, 2)); dd = c.distance(ln)
            if dd < 3 and (p["n"] not in hal or dd < hal[p["n"]][1]): hal[p["n"]] = (round(ln.project(c.centroid), 1), dd)
        info.append(dict(n=n, l=round(ln.length, 1), stops=[dict(n=k, s=v[0]) for k, v in sorted(hal.items(), key=lambda a: a[1][0])]))
        st = np.abs(np.diff(Q[:, 1])) / laengen(Q[:, [0, 2]]); kr = R.drehwinkel(Q[:, [0, 2]]) / 8
        print("main", info[-1], "Steigung max %.1f Promille, kleinster Radius %.0f m, Höhe %.1f..%.1f" % (st.max() * 1000, 1 / kr.max(), Q[:, 1].min(), Q[:, 1].max()), "Abschnitte außerhalb der Hauptgleise", sum(E[i]["art"] != "main" for i, _ in w[1]))
    f = lambda Q: np.round(Q, 2).ravel().tolist()
    o = dict(lines=[dict(p=f(l["p"]), n=l["n"], e=l["e"], br=l["br"], k=l["k"], **({"halle": 1} if l["halle"] else {})) for l in L], platforms=P, main=[f(Q) for Q in M], mainInfo=info)
    OUT.mkdir(parents=True, exist_ok=True); z = OUT / "rail.tmp"; z.write_text(json.dumps(o, ensure_ascii=False, separators=(",", ":"))); z.rename(OUT / "rail.json")
    print("rail.json", (OUT / "rail.json").stat().st_size, "Bytes,", len(L), "Linien, %.1f km," % sum(bogen(l["p"][:, [0, 2]])[-1] / 1000 for l in L), len(P), "Bahnsteige, Bahnhöfe", [(n, p.round().tolist()) for n, p in B], "%.0f s" % (time.time() - t0))
    return E, L, M, P

if __name__ == "__main__": main()
