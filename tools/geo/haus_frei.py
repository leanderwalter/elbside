"""Nach fahrbahn_frei.py und wege_frei.py: Straßen (Klassen 0 bis 6) sind auch in der vollen gezeichneten Breite w frei von Hauswänden, und Stichwege, Höfe, offene Dächer und Stege passen zur Umgebung.
Aufruf: tools/geo/.venv/bin/python tools/geo/haus_frei.py [--nur einzeln,schuppen,achsen,breite,ende,hoefe,daecher,loecher,stege] [--probe] [--aus ORDNER]
Ein zweiter Lauf ändert nichts mehr. Kontrolle: fahrbahn_pruefen.py --breit

1. einzeln   Torbogen Am Tore: Achse in die Mitte der Öffnung, Fahrbahn schmaler als das Tor.
2. schuppen  Garagen und Schuppen rücken bis 2 m von der Fahrbahn weg, sonst entfallen sie (Feld x, bis 40 m²).
3. achsen    Fahrbahnen weichen Hauswänden bis 1,2 m seitlich aus, wenn gegenüber Platz ist. Stichwege enden vor der Wand.
4. breite    Was dann noch hineinragt, macht die Fahrbahn schmaler (mindestens 3 m); an der Wand gibt es dort keinen Gehweg.
5. ende      Sackgassen, die weniger als 12 m vor einem anderen Weg enden, bekommen ein Verbindungsstück (Klasse 7).
6. hoefe     Geschlossene Blockhöfe mit mindestens zwei Häusern mit Adresse bekommen eine Tordurchfahrt (3 m, Feld u).
7. daecher   Offene Dächer liegen überall mindestens 2,6 m über dem Boden.
8. loecher   Einzelne Rasterpunkte, die mehr als 0,9 m unter allen acht Nachbarn liegen, werden aufgefüllt.
9. stege     Einzelne Stege reichen bis aufs Ufer.
Kanten behalten ihre Nummer; geteilte Kanten behalten den vorderen Teil, der Rest hängt hinten an."""
import argparse, heapq, json, math, os, shutil, sys, time
import numpy as np, shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrbahn_frei as FF, fahrbahn_pruefen as FP

TOR = {3596: (3.2, None, (-3471.9, -341.7)), 3597: (3.2, (-3471.9, -341.7), (-3478.8, -345.3)), 3598: (3.2, (-3478.8, -345.3), None)}      # Torbogen Am Tore: Breite, Anfang, Ende
MIN_W, WEG = 3.0, 1.2
rund = lambda P: [round(float(v), 1) for a in P for v in a]
linie = lambda e: LineString(np.reshape(e["p"], (-1, 2)))


def grundriss(b, ox, oz, p=None): return max((q for q in shapely.get_parts(shapely.make_valid(Polygon(FP.ring(p or b["p"], ox, oz, .1)))) if q.geom_type == "Polygon"), key=lambda q: q.area, default=Polygon())


def waende(H):
    """[(Fläche, Hausnummer)] aller Grundrisse, bei Durchfahrten nur die Körper daneben"""
    L = [(grundriss(b, ox, oz, p), i) for i, (b, ox, oz, _) in H.items() if not b.get("x") for p in (b["u"]["c"] if b.get("u") else [b["p"]]) if len(p) > 5]; return [w for w in L if not w[0].is_empty]


BAUM = lambda ein: STRtree(shapely.points(np.fromfile(f"{ein}/trees.bin", "<i2").reshape(-1, 4)[:, :2] / 5.)) if os.path.exists(f"{ein}/trees.bin") else STRtree([])      # Lage aller Bäume (Meter * 5)


class Netz:
    def __init__(self, R): self.R, self.E, self.N = R, R["edges"], R["nodes"]; self.an = FF.knoten(R)
    def knoten(self, x, z): self.N += [round(float(x), 1), round(float(z), 1)]; return len(self.N) // 2 - 1
    def neu(self, a, b, P, **o): e = dict(a=a, b=b, p=rund(P), w=2.6, c=7, n=-1, ln=1, ow=0, v=10, s=3, br=0, sw=0) | o; e = {k: v for k, v in e.items() if not (k == "br" and not v)}; self.E.append(e); i = len(self.E) - 1; self.an.setdefault(a, []).append((i, 0)); self.an.setdefault(b, []).append((i, 1)); return i
    def teile(self, i, s):
        """Kante i bei s Metern teilen, liefert den Knoten dort"""
        e = self.E[i]; k = FP.Kante(i, e)
        if s < 1.5: return e["a"]
        if s > k.L - 1.5: return e["b"]
        q = k.lage(np.array([s]))[0][0]; m = self.knoten(*q); q = self.N[2 * m:]; vor, nach = [*k.P[k.s < s - .15], q], [q, *k.P[k.s > s + .15]]; b = e["b"]
        neu = {**e, "a": m, "p": rund(nach)}; e["b"], e["p"] = m, rund(vor); self.E.append(neu); j = len(self.E) - 1
        self.an[b] = [(j, 1) if v == (i, 1) else v for v in self.an[b]]; self.an[m] = [(i, 1), (j, 0)]; return m


def einzeln(R, info):
    E, N, an = R["edges"], R["nodes"], FF.knoten(R)
    for i, (w, a, b) in TOR.items():
        E[i]["w"] = w
        for kn, q in ((E[i]["a"], a), (E[i]["b"], b)):
            if q is None: continue
            N[2 * kn:2 * kn + 2] = q
            for o, ende in an[kn]: E[o]["p"][-2 if ende else 0:None if ende else 2] = q
    info("Torbogen Am Tore: Achse mittig, 3,2 m breit")


def schuppen(R, G, H, info):
    """Garagen und Schuppen von der Fahrbahn rücken"""
    F = [f for f in FP.raender(R, G, [(p, None, 99, i) for p, i in waende(H)], 8) if f["c"] <= 6 or f["axe"] > .2]; nr = sorted({f["text"] for f in F}); K = [(LineString(k.P), (k.e["w"] / 2 + .2) if k.c <= 6 else min(k.e["w"] / 2, 1.1) + .15 if k.c <= 8 else .8) for k in (FP.Kante(i, e) for i, e in enumerate(R["edges"])) if k.c <= 9 and not k.br]; T = STRtree([l for l, _ in K]); W = waende(H); TW = STRtree([p for p, _ in W]); n = weg = 0
    for i in nr:
        b, ox, oz, _ = H[i]; P = grundriss(b, ox, oz)
        if b.get("u") or not (b["k"] == 7 or P.area <= 40 and not b.get("s") and not b.get("n")): continue
        nah = [(K[j][0], K[j][1]) for j in T.query(P.buffer(10))]; andere = [W[j][0] for j in TW.query(P.buffer(2.5)) if W[j][1] != i]
        frei = lambda q: all(l.distance(q) >= r - .02 for l, r in nah); eng = lambda q: sum(q.intersection(o).area for o in andere); v0 = eng(P) + .12; best = None
        for r in np.arange(.2, 2.01, .2):
            for a in range(24):
                d = (r * math.cos(a * math.pi / 12), r * math.sin(a * math.pi / 12)); q = shapely.affinity.translate(P, *d)
                if frei(q) and eng(q) <= v0: best = d; break
            if best: break
        if best:
            dx, dz = (int(round(v * 10)) for v in best); s = lambda p: [v + (dz if j % 2 else dx) for j, v in enumerate(p)]; b["p"] = s(b["p"])
            if b.get("q"): b["q"] = [s(q) for q in b["q"]]
            if b.get("f"): b["f"] = [[f[0], *[v + (dx, 0, dz)[j % 3] for j, v in enumerate(f[1:])]] for f in b["f"]]
            n += 1; info(f"  Schuppen {i} ({P.centroid.x:.0f},{P.centroid.y:.0f}) {P.area:.0f} m² um {math.hypot(*best):.1f} m versetzt")
        elif P.area <= 40: b["x"] = 1; weg += 1; info(f"  Schuppen {i} ({P.centroid.x:.0f},{P.centroid.y:.0f}) {P.area:.0f} m² entfällt")
    info(f"Schuppen: {len(nr)} Häuser geprüft, {n} versetzt, {weg} entfallen")


def achsen(R, G, H, info):
    E, N, an = R["edges"], R["nodes"], FF.knoten(R); W = waende(H); PW = [p for p, _ in W]; TW = STRtree(PW); HH = [(p, None, 99, i) for p, i in W]; n = kurz = 0
    def maengel(e):
        B = linie(e).buffer(e["w"] / 2, cap_style="flat", join_style="mitre", mitre_limit=2); return sum(B.intersection(PW[j]).area for j in TW.query(B, predicate="intersects"))
    for f in sorted((f for f in FP.raender(R, G, HH, 6) if f["tief"] > .12), key=lambda f: -f["tief"]):
        e = E[f["i"]]; k = FP.Kante(f["i"], e); vor = maengel(e)
        if vor < .05 or e["c"] == 5: continue
        for ende, kn in ((1, e["b"]), (0, e["a"])):                      # Stichweg: vor der Wand aufhören
            if len(an[kn]) != 1 or (k.L - f["s"] if ende else f["s"]) > 5 or k.L < 9: continue
            for t in np.arange(.25, 6.1, .25):
                s = k.L - t if ende else t; q = k.lage(np.array([s]))[0][0]; P = [*k.P[k.s < s - .2], q] if ende else [q, *k.P[k.s > s + .2]]
                if maengel({**e, "p": rund(P)}) < .03: e["p"] = rund(P); N[2 * kn:2 * kn + 2] = rund([q]); kurz += 1; info(f"  Stichweg {f['i']} c{e['c']} ({q[0]:.0f},{q[1]:.0f}) um {t:.1f} m gekürzt"); break
        k = FP.Kante(f["i"], e); vor = maengel(e)
        if vor < .05: continue
        w = PW[f["haus"]]; t = k.tritte(1.0); q, nn = k.lage(t); d = shapely.distance(shapely.points(q), w); m = np.flatnonzero(d < e["w"] / 2 + .3)
        if not len(m): continue
        j = int(d.argmin()); c = np.array(shapely.ops.nearest_points(w, Point(q[j]))[0].coords[0]); g = -1 if (c - q[j]) @ nn[j] > 0 else 1
        quer = lambda j: min((LineString([q[j] + nn[j] * g * .05, q[j] + nn[j] * g * 14]).intersection(PW[o]).distance(Point(q[j])) for o in TW.query(LineString([q[j], q[j] + nn[j] * g * 14]), predicate="intersects") if o != f["haus"]), default=14)
        platz = min(quer(int(a)) for a in m) - e["w"] / 2 - .3; will = min(WEG, platz, e["w"] / 2 + .3 - float(d.min()))
        if will < .1: continue
        a, b = t[m[0]] - 1, t[m[-1]] + 1; rampe = 12.; h = np.clip(np.minimum((t - a + rampe) / rampe, (b + rampe - t) / rampe), 0, 1); h = h * h * (3 - 2 * h); rand = np.clip(np.minimum(t if len(an[e["a"]]) > 1 else 99., k.L - t if len(an[e["b"]]) > 1 else 99.) / 7, 0, 1); h *= rand * rand * (3 - 2 * rand); Q = q + nn * (g * will * h)[:, None]
        P = shapely.simplify(LineString(Q), .06).coords; alt = e["p"]; e["p"] = rund(P)
        if maengel(e) > vor - .03: e["p"] = alt; continue
        for kn, p in ((e["a"], e["p"][:2]), (e["b"], e["p"][-2:])):
            if len(an[kn]) == 1: N[2 * kn:2 * kn + 2] = p
            else: e["p"][-2 if kn == e["b"] else 0:None if kn == e["b"] else 2] = N[2 * kn:2 * kn + 2]
        n += 1; info(f"  Achse {f['i']} c{e['c']} ({f['x']:.0f},{f['z']:.0f}) weicht {will:.2f} m aus")
    info(f"Achsen: {n} verlegt, {kurz} Stichwege gekürzt")


def breite(R, G, H, info):
    E = R["edges"]; HH = [(p, None, 99, i) for p, i in waende(H)]; eng, seite = {}, {}
    for f in FP.raender(R, G, HH, 6):
        e = E[f["i"]]
        if f["tief"] < .06: continue
        d = e["w"] / 2 - f["tief"]; eng[f["i"]] = min(eng.get(f["i"], 99), 2 * d if e["c"] == 5 else 2 * (d - .3)); k = FP.Kante(f["i"], e); q, nn = k.lage(np.array([f["s"]])); c = np.array(shapely.ops.nearest_points(HH[f["haus"]][0], Point(q[0]))[0].coords[0]); seite.setdefault(f["i"], set()).add(1 if (c - q[0]) @ nn[0] > 0 else 2)
    n = geh = 0
    for i, w in sorted(eng.items()):
        e = E[i]; alt = e["w"]; w = max(min(MIN_W, alt), math.floor(w * 10) / 10)
        if w < alt - .04: e["w"] = round(w, 1); n += 1
        sw = e["sw"] & ~sum(seite[i]) if e["sw"] and e["c"] <= 4 else e["sw"]
        if sw != e["sw"]: geh += 1
        info(f"  Kante {i} c{e['c']} w {alt} -> {e['w']}{f', Gehweg {e['sw']} -> {sw}' if sw != e['sw'] else ''}"); e["sw"] = sw
    info(f"Breite: {n} Kanten schmaler, {geh} ohne Gehweg an der Wand")


def ende(R, G, H, RL, W, TT, info):
    """Sackgassen dicht vor einem anderen Weg verbinden"""
    net = Netz(R); E = R["edges"]; PW = [p for p, _ in waende(H)]; TW = STRtree(PW); L = [linie(e) for e in E]; TL = STRtree(L); GL = [LineString(np.reshape(l["p"], (-1, 3))[:, [0, 2]]) for l in RL["lines"] if len(l["p"]) > 5]; TG = STRtree(GL); B = [shapely.make_valid(Polygon(FP.ring(b["o"]))) for b in W["bodies"] if len(b["o"]) > 5]; TB = STRtree(B); neu = []
    LL = [l.length for l in L]
    def umweg(kn, grenze=90):
        """Wegstrecken im Netz ab kn, bis grenze m"""
        d, S = {}, [(0., kn)]
        while S:
            s, k = heapq.heappop(S)
            if k in d or s > grenze: continue
            d[k] = s
            for i, _ in net.an[k]: E[i]["c"] <= 9 and heapq.heappush(S, (s + LL[i], E[i]["b"] if E[i]["a"] == k else E[i]["a"]))
        return lambda j, s: min(d.get(E[j]["a"], 999) + s, d.get(E[j]["b"], 999) + LL[j] - s)
    for kn, l in list(net.an.items()):
        l = [v for v in l if E[v[0]]["c"] <= 9]
        if len(l) != 1 or not 3 <= E[l[0][0]]["c"] <= 6 or E[l[0][0]].get("br") or E[l[0][0]].get("tu"): continue
        i, v = l[0]; p = Point(R["nodes"][2 * kn:2 * kn + 2]); k = FP.Kante(i, E[i])
        if k.L < (35 if E[i]["c"] == 6 else 12) or not (-5100 < p.x < 5100 and -4080 < p.y < 3570): continue
        best = None; weit = umweg(kn); r = np.array([p.x, p.y]) - k.lage(np.array([k.L - 3 if v else 3.]))[0][0]
        for j in TL.query(p.buffer(12)):
            e = E[j]
            if j == i or not 3 <= e["c"] <= 9 or e.get("br") or e.get("tu"): continue
            s = L[j].project(p); q = L[j].interpolate(s); d = p.distance(q)
            if d > 12 or d < .5 or best and d >= best[0] or weit(j, s) < 80 or (q.x - p.x) * r[0] + (q.y - p.y) * r[1] < -.2 * d * np.hypot(*r): continue        # nur wo es wirklich einen Umweg spart und nicht zurückführt
            z = LineString([p, q]); y0, y1 = float(G(p.x, p.y)), float(G(q.x, q.y))
            if abs(y1 - y0) > .18 * d + .1 or len(TW.query(z.buffer(1.5), predicate="intersects")) or len(TG.query(z.buffer(1), predicate="intersects")) or len(TB.query(z, predicate="intersects")) or len(TT.query(z.buffer(1.4), predicate="intersects")): continue
            best = (d, int(j), float(s))
        if best: neu.append((kn, i, *best))
    fertig = set(); n = 0
    for kn, i, d, j, s in sorted(neu, key=lambda v: v[2]):
        if kn in fertig: continue
        p = Point(R["nodes"][2 * kn:2 * kn + 2]); teile = [j] + [x for x in range(len(L), len(E)) if linie(E[x]).distance(p) < d + .3]; x = min(teile, key=lambda x: linie(E[x]).distance(p)); m = net.teile(x, linie(E[x]).project(p)); fertig |= {kn, m}
        net.neu(kn, m, [R["nodes"][2 * kn:2 * kn + 2], R["nodes"][2 * m:2 * m + 2]], w=2.6 if E[i]["c"] < 6 else 2.4, s=E[i]["s"] if E[i]["s"] else 2); n += 1; info(f"  Lücke {i} c{E[i]['c']} bei ({p.x:.0f},{p.y:.0f}) mit Kante {x} c{E[x]['c']} verbunden, {d:.1f} m")
    info(f"Enden: {n} Verbindungen, jetzt {len(E)} Kanten")


def hoefe(R, G, H, TT, info):
    """Blockhöfe ohne Zugang: kürzeste Durchfahrt durch ein Haus zur nächsten Straße"""
    net = Netz(R); E = R["edges"]; W = [w for w in ((grundriss(b, ox, oz), i) for i, (b, ox, oz, _) in H.items() if not b.get("x") or b["k"] != 7) if not w[0].is_empty]; P = [p for p, _ in W]; T = STRtree(P); offen = unary_union([grundriss(H[i][0], H[i][1], H[i][2], r) for _, i in W if H[i][0].get("u") for r in H[i][0]["u"]["r"]]); U = unary_union([p.buffer(.38, join_style="mitre", quad_segs=1) for p in P]).difference(offen.buffer(.2)); LS = [linie(e) for e in E]; TS = STRtree(LS); n = 0
    for C in shapely.get_parts(U):
        for r in C.interiors:
            hof = Polygon(r)
            if hof.area < 60: continue
            hb = hof.buffer(.6); innen = []                            # Häuser mit Adresse, deren freie Wände alle in den Hof zeigen
            for j in T.query(hb, predicate="intersects"):
                p, i = W[j]
                if not H[i][0].get("s") or p.boundary.intersection(hb).length < 2: continue
                if p.boundary.difference(hb).difference(unary_union([P[o].buffer(.45) for o in T.query(p.buffer(.4), predicate="intersects") if o != j])).length < 1: innen.append(i)
            wege = [j for j in TS.query(hof, predicate="intersects") if E[j]["c"] <= 9]
            if len(innen) < 2 or any(E[j].get("tu") for j in wege): continue
            best = None; ziel = hof.buffer(-1.6)
            if ziel.is_empty: continue
            for j in T.query(hof.buffer(1), predicate="intersects"):
                p, i = W[j]; b, ox, oz, _ = H[i]
                if b.get("x") or b.get("u") or b["k"] in (6, 7) or b["h"] - b["g"] < 42: continue
                R_ = np.array(p.exterior.coords)
                for a, c in zip(R_, R_[1:]):
                    l = np.hypot(*(c - a))
                    if l < 4.4: continue
                    nn = np.array([-(c - a)[1], (c - a)[0]]) / l; nn = nn if p.covers(Point((a + c) / 2 + nn * .2)) else -nn
                    for u in np.arange(2.2, l - 2.1, 1.0):
                        q = a + (c - a) / l * u; v = q - nn * 1.2
                        if hof.covers(Point(q - nn * .6)) or U.covers(Point(v)): continue
                        for t in np.arange(3, 20, .5):
                            z = q + nn * t
                            if not p.buffer(.05).covers(Point(z)): break
                        else: continue
                        z = q + nn * (t + 1.5)
                        if not hof.covers(Point(z)): continue
                        gang = LineString([v, z]).buffer(1.7, cap_style="flat")
                        if any(o != j and P[o].intersection(gang).area > .05 for o in T.query(gang, predicate="intersects")): continue
                        for s in TS.query(Point(v).buffer(22)):
                            if E[s]["c"] > 5 or E[s].get("br") or E[s].get("tu"): continue
                            m = LS[s].interpolate(LS[s].project(Point(v))); d = m.distance(Point(v))
                            if d > 22 or (np.array([m.x, m.y]) - v) @ nn > -.7 * d or len(T.query(LineString([m, v]).buffer(1.5, cap_style="flat"), predicate="intersects")) or len(TT.query(LineString([m, z]).buffer(2), predicate="intersects")): continue
                            wert = t + d * .6 + abs(u - l / 2) * .1
                            if best is None or wert < best[0]: best = (wert, i, int(s), v, z, t, d)
            c = hof.centroid
            if best is None: info(f"  Hof ({c.x:.0f},{c.y:.0f}) {hof.area:.0f} m², {len(innen)} Häuser: keine Stelle für eine Durchfahrt"); continue
            _, i, s, v, z, t, d = best; st = [s] + [x for x in range(len(LS), len(E)) if E[x]["c"] <= 5 and linie(E[x]).distance(Point(v)) < d + .3]; s = min(st, key=lambda x: linie(E[x]).distance(Point(v))); m = net.teile(s, linie(E[s]).project(Point(v))); ka, kb = net.knoten(*v), net.knoten(*z); N = R["nodes"]; pt = lambda k: N[2 * k:2 * k + 2]
            r_ = (z - v) / np.hypot(*(z - v)); f = next((f for f in np.arange(9, 0, -.5) if hof.buffer(-1).covers(LineString([z, z + r_ * f]))), 0); o = dict(c=6, w=3.0, s=2, v=10)
            net.neu(m, ka, [pt(m), pt(ka)], **o); net.neu(ka, kb, [pt(ka), pt(kb)], **o, tu=1)
            if f > 1: kc = net.knoten(*(z + r_ * f)); net.neu(kb, kc, [pt(kb), pt(kc)], **o)
            n += 1; info(f"  Hof ({c.x:.0f},{c.y:.0f}) {hof.area:.0f} m², {len(innen)} Häuser ({', '.join(H[x][0]['s'] for x in innen[:3])}): Durchfahrt {t:.0f} m durch Haus {i} {H[i][0].get('s', '')} bei ({v[0]:.0f},{v[1]:.0f})")
    info(f"Höfe: {n} Durchfahrten"); return n


def daecher(ix, G, info):
    n = 0
    for d in ix.get("daecher", []):
        P = np.reshape(d["p"], (-1, 2)).astype(float); q = Polygon(P) if len(P) > 2 else None
        if q is None: continue
        x0, z0, x1, z1 = q.bounds; X, Z = np.meshgrid(np.arange(x0, x1 + 1, 2), np.arange(z0, z1 + 1, 2)); m = shapely.contains_xy(q.buffer(.3), X, Z); X, Z = np.concatenate([X[m], P[:, 0]]), np.concatenate([Z[m], P[:, 1]]); soll = float(G(X, Z).max()) + 2.6 + .32
        if d["h"] < soll - .01: info(f"  Dach {d.get('o', '')} ({P[:, 0].mean():.0f},{P[:, 1].mean():.0f}) von {d['h']} auf {soll:.1f}"); d["h"] = math.ceil(soll * 10) / 10; n += 1
    info(f"Dächer: {n} angehoben")


def loecher(G, W, info):
    h = G.h; n = 0
    for _ in range(3):
        N = np.stack([h[1 + a:h.shape[0] - 1 + a, 1 + b:h.shape[1] - 1 + b] for a in (-1, 0, 1) for b in (-1, 0, 1) if a or b]); t = N.min(0) - h[1:-1, 1:-1]; j, i = np.nonzero(t > .9)
        if not len(j): break
        for a, b in zip(j, i): h[a + 1, b + 1] = round(float(np.sort(N[:, a, b])[:4].mean()), 2); n += 1; info(f"  Loch ({FP.X0 + 4 * (b + 1)},{FP.Z0 + 4 * (a + 1)}) {t[a, b] + .0:.2f} m tief aufgefüllt")
    info(f"Löcher: {n}")


def stege(R, G, info):
    """Einzelne Stege (Brückenkanten ohne Anschluss) bis aufs Ufer verlängern und mit dem nächsten Weg verbinden"""
    net = Netz(R); E, N = R["edges"], R["nodes"]; n = 0
    for i in range(len(E)):
        e = E[i]
        if not (e.get("br") and e.get("y")) or not 6 <= e["c"] <= 9 or 712 < e["p"][0] < 790 and 262 < e["p"][1] < 339: continue
        for kn, vorn in ((e["a"], 1), (e["b"], 0)):
            if len(net.an[kn]) != 1: continue
            P = np.reshape(e["p"], (-1, 2)).astype(float); y0 = e["y"][0 if vorn else -1]; p, q = (P[0], P[1]) if vorn else (P[-1], P[-2]); r = (p - q) / (np.hypot(*(p - q)) + 1e-9)
            if y0 - float(G(*p)) < .12: continue
            D = next((D for D in np.arange(.5, 9.1, .5) if abs(float(G(*(p + r * D))) - y0) < .1 + .1 * D), None)
            if D is None: info(f"  Steg {i} bei ({p[0]:.0f},{p[1]:.0f}): kein Ufer in 9 m"); continue
            z = p + r * D; y = round(float(G(*z)), 2)
            if vorn: e["p"] = rund([z]) + e["p"]; e["y"] = [y] + e["y"]
            else: e["p"] = e["p"] + rund([z]); e["y"] = e["y"] + [y]
            N[2 * kn:2 * kn + 2] = rund([z]); n += 1; info(f"  Steg {i} c{e['c']} bei ({p[0]:.0f},{p[1]:.0f}) um {D:.1f} m verlängert")
    info(f"Stege: {n} Enden"); return n


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--nur", default="einzeln,schuppen,achsen,breite,ende,hoefe,daecher,loecher,stege"); ap.add_argument("--probe", action="store_true"); ap.add_argument("--ein", default=FP.STANDARD); ap.add_argument("--aus"); a = ap.parse_args(); nur = a.nur.split(","); aus = a.aus or a.ein; t0 = time.time(); info = lambda *t: print(*t, flush=True)
    lade = lambda n: json.load(open(f"{a.ein}/{n}.json")); zeit = {f: os.stat(f"{a.ein}/{f}").st_mtime_ns for f in ("roads.json", "terrain.bin", "buildings/index.json")}; R, RL, W, ix = lade("roads"), lade("rail"), lade("water"), lade("buildings/index"); G = FP.Gelaende(f"{a.ein}/terrain.bin"); H, D = FF.haeuser_laden(a.ein); alt = {f: json.dumps(d) for f, d in D.items()}; rv, gv, iv = json.dumps(R), G.h.copy(), json.dumps(ix)
    if "einzeln" in nur: einzeln(R, info)
    if "schuppen" in nur: schuppen(R, G, H, info)
    if "achsen" in nur: achsen(R, G, H, info); info(f"[{time.time() - t0:.0f} s]")
    if "breite" in nur: breite(R, G, H, info)
    if "stege" in nur: stege(R, G, info)
    if "ende" in nur: ende(R, G, H, RL, W, BAUM(a.ein), info); info(f"[{time.time() - t0:.0f} s]")
    if "hoefe" in nur and hoefe(R, G, H, BAUM(a.ein), info): FF.durchfahrten(R, G, H, lambda *t: None)
    if "daecher" in nur: daecher(ix, G, info)
    if "loecher" in nur: loecher(G, W, info)
    if a.probe: info(f"Probe, nichts geschrieben, {time.time() - t0:.0f} s"); return
    fremd = [f for f, z in zeit.items() if os.stat(f"{a.ein}/{f}").st_mtime_ns != z]
    if fremd: info("ABBRUCH, inzwischen von jemand anderem geändert:", *fremd); sys.exit(5)
    os.makedirs(f"{aus}/buildings", exist_ok=True); js = lambda o, f: (open(f + ".tmp", "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":"))), os.replace(f + ".tmp", f)); n = 0
    if json.dumps(R) != rv or aus != a.ein: js(R, f"{aus}/roads.json")
    if (G.h != gv).any() or aus != a.ein: np.round(G.h * 100).astype("<i2").tofile(f"{aus}/terrain.bin.tmp"); os.replace(f"{aus}/terrain.bin.tmp", f"{aus}/terrain.bin")
    if json.dumps(ix) != iv or aus != a.ein: js(ix, f"{aus}/buildings/index.json")
    for f, d in D.items():
        if json.dumps(d) != alt[f] or aus != a.ein: js(d, f"{aus}/buildings/{os.path.basename(f)}"); n += 1
    info(f"geschrieben: {n} Hauskacheln, {time.time() - t0:.0f} s")


if __name__ == "__main__": main()
