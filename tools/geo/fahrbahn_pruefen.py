"""Schnelle Datenprüfung: Kommt man mit Moped und Auto über jede befahrbare Straße (Klassen 0 bis 6)?
Prüft terrain.bin, roads.json, rail.json, buildings/* und water.json gegeneinander, ohne Spiel und ohne Physik.
Aufruf: tools/geo/.venv/bin/python tools/geo/fahrbahn_pruefen.py [--ordner PFAD] [--json DATEI] [--zeilen 15] [--art haus,stufe] [--um x,z,r]

Abgetastet wird alle 2 m, auf der Achse und 1,2 m links und rechts davon. Arten:
  haus       Hauswand, Mauer oder zu niedriges Dach in der Fahrbahn (Durchfahrten, Feld u, sind offen). Maß: Länge in m
  stufe      Höhensprung über 0,3 m: im Verlauf (auf 0,5 m) oder am Knoten zwischen Brücke und Gelände. Maß: m
  steil      über 25 % auf 2 m. Maß: größte Steigung in %
  buckel     Knick im Längsverlauf: über 0,3 m neben der Sehne von 8 m. Maß: m
  quer       mehr als 25 % Querneigung auf 2,4 m. Maß: %
  deck       Gelände ragt über das Brückendeck (volle Breite). Maß: m
  durchfahrt lichte Höhe unter einer Brücke unter 3 m, auch wenn Gelände hineinragt. Maß: fehlende m
  wasser     Wasserspiegel über der Fahrbahn. Maß: m
  gleis      Bahnübergang: Schiene mehr als 0,15 m über oder unter der Fahrbahn. Maß: m"""
import argparse, glob, json, math, os
import numpy as np, shapely
from shapely.geometry import LineString, Polygon
from shapely.strtree import STRtree

X0, Z0, TILE, NX, NZ = -5120, -4096, 512, 2561, 1921
HALB, AB, FEIN = 1.2, 2.0, .5
GRENZE = dict(stufe=.3, steil=25, buckel=.3, quer=25, deck=.03, durchfahrt=0, wasser=.02, gleis=.15)
EINHEIT = dict(haus="m", stufe="m", steil="%", buckel="m", quer="%", deck="m", durchfahrt="m", wasser="m", gleis="m")
STANDARD = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "public", "data")


class Gelaende:
    """Höhe wie world.height: Dreiecksteilung des 4-m-Rasters, Diagonale von (i+1, j) nach (i, j+1)."""
    def __init__(self, datei): self.h = np.fromfile(datei, "<i2").reshape(NZ, NX).astype(float) / 100
    def __call__(self, x, z):
        u = np.clip((np.asarray(x, float) - X0) / 4, 0, NX - 1.001); v = np.clip((np.asarray(z, float) - Z0) / 4, 0, NZ - 1.001); i, j = u.astype(int), v.astype(int); a, b, h = u - i, v - j, self.h
        p, q, r, s = h[j, i], h[j, i + 1], h[j + 1, i], h[j + 1, i + 1]
        return np.where(a + b < 1, p + (q - p) * a + (r - p) * b, s + (r - s) * (1 - a) + (q - s) * (1 - b))


class Kante:
    """Kante des Netzes mit Bogenlänge, Punkten und Rechtsnormalen."""
    def __init__(self, i, e):
        self.i, self.e, self.c, self.br = i, e, e["c"], bool(e.get("br")); self.P = np.array(e["p"], float).reshape(-1, 2); self.y = np.array(e["y"], float) if e.get("y") else None
        self.s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(self.P, axis=0).T))]); self.L = self.s[-1]
    def lage(self, t):
        s = self.s; k = np.clip(np.searchsorted(s, t, side="right") - 1, 0, len(s) - 2); d = self.P[k + 1] - self.P[k]; l = np.maximum(np.hypot(*d.T), 1e-9)[:, None]
        return self.P[k] + d / l * (t - s[k])[:, None], np.stack([-d[:, 1], d[:, 0]], 1) / l
    def tritte(self, ab): return np.linspace(0, self.L, max(2, int(math.ceil(self.L / ab)) + 1))
    def hoehe(self, G, t, q): return np.interp(t, self.s, self.y) if self.br and self.y is not None else G(*q.T)


def ring(p, ox=0, oz=0, f=1.0): a = np.array(p, float).reshape(-1, 2) * f; return a + [ox, oz]


def haeuser(ordner):
    """Alles, was als Wand in der Fahrbahn stehen kann: [(Polygon, y unten, y oben, Beschreibung)]"""
    out = []
    for f in glob.glob(f"{ordner}/buildings/*_*.json"):
        tx, tz = map(int, os.path.basename(f)[:-5].split("_")); ox, oz = X0 + tx * TILE, Z0 + tz * TILE
        for b in json.load(open(f))["b"]:
            if b.get("x"): continue                                    # ersetzt durch ein Wahrzeichen, das seine Körper selbst baut
            u, o, text, v = b["g"] / 10 - 3, (b["h"] if b["t"] == 0 else (b["h"] + b["r"]) / 2) / 10, f"Haus {b['i']} {b.get('s') or b.get('n') or ''} k{b['k']}", b.get("u")
            for q in v["c"] if v else [b["p"]]: out.append((shapely.make_valid(Polygon(ring(q, ox, oz, .1))), u, o, text))
            for q in v["r"] if v else []: out.append((shapely.make_valid(Polygon(ring(q, ox, oz, .1))), v["y"] / 10, o, text + ", Decke der Durchfahrt"))   # wie in world.js tileBuildings
    ix = json.load(open(f"{ordner}/buildings/index.json"))
    for q in ix.get("mauern", []):
        if q["h"] > .3 and len(q["p"]) > 5: out.append((shapely.make_valid(Polygon(ring(q["p"]))), None, q["h"], "Mauer"))
    for q in ix.get("daecher", []): out.append((shapely.make_valid(Polygon(ring(q["p"]))), q["h"] - .32, q["h"], "Dach " + q.get("n", "")))
    return out


def pruefen(ordner=STANDARD, klassen=6, arten=None):
    """Liefert Funde [{art, mass, x, z, i (Kante), name, c, text}] und die geprüften Kilometer."""
    G = Gelaende(f"{ordner}/terrain.bin"); R = json.load(open(f"{ordner}/roads.json")); RL = json.load(open(f"{ordner}/rail.json")); W = json.load(open(f"{ordner}/water.json"))
    alle = [Kante(i, e) for i, e in enumerate(R["edges"])]; K = [k for k in alle if k.c <= klassen and not (k.e.get("tu") and k.y is not None)]; F = []
    name = lambda k: R["names"][k.e["n"]] if k.e["n"] >= 0 else ""
    def fund(art, mass, p, k, text=""): F.append(dict(art=art, mass=round(float(mass), 2), x=round(float(p[0]), 1), z=round(float(p[1]), 1), i=k.i, name=name(k), c=k.c, text=text))
    def gruppen(m):
        """zusammenhängende Stücke einer Maske"""
        d = np.flatnonzero(np.diff(np.concatenate([[0], m.astype(int), [0]]))); return zip(d[::2], d[1::2])

    # --- Längs- und Querprofil
    X, ofs = [], []
    for k in K:
        t = k.tritte(AB); q, n = k.lage(t); y = k.hoehe(G, t, q); ab = t[1] - t[0]; X.append((k, t, q, n, y))
        st = np.abs(np.diff(y)) / ab * 100
        if ab > .7:
            for a, b in gruppen(st > GRENZE["steil"]): j = a + int(st[a:b].argmax()); fund("steil", st[j], (q[j] + q[j + 1]) / 2, k, f"{(b - a) * ab:.0f} m lang")
        tf = k.tritte(FEIN); qf, _ = k.lage(tf); yf = k.hoehe(G, tf, qf); dy = np.abs(np.diff(yf))
        for a, b in gruppen(dy > GRENZE["stufe"]): j = a + int(dy[a:b].argmax()); fund("stufe", dy[a:b].max(), qf[j], k, "im Verlauf")
        n4 = int(round(4 / (tf[1] - tf[0])))
        if len(yf) > 2 * n4:
            bu = np.abs(yf[n4:-n4] - (yf[:-2 * n4] + yf[2 * n4:]) / 2)
            for a, b in gruppen(bu > GRENZE["buckel"]): j = a + int(bu[a:b].argmax()); fund("buckel", bu[j], qf[j + n4], k)
        if not k.br:
            qn = np.abs(G(*(q + n * HALB).T) - G(*(q - n * HALB).T)) / (2 * HALB) * 100
            for a, b in gruppen(qn > GRENZE["quer"]): j = a + int(qn[a:b].argmax()); fund("quer", qn[j], q[j], k, f"{(b - a) * ab:.0f} m lang")
        else:
            h = k.e["w"] / 2 + .9; u = np.max([G(*(qf + _ * w).T) for w in np.linspace(-h, h, 9)], axis=0) - yf      # volle Breite mit Kappe: sonst wächst Gras durch den Belag
            for a, b in gruppen(u > GRENZE["deck"]): j = a + int(u[a:b].argmax()); fund("deck", u[j], qf[j], k, f"{(b - a) * FEIN:.1f} m lang")

    # --- Knoten zwischen Brücke und Gelände (alles, was dort anschließt)
    an = {}
    for k in K:
        for kn, j in ((k.e["a"], 0), (k.e["b"], -1)): an.setdefault(kn, []).append((k, float(k.y[j]) if k.br else float(G(*k.P[j])), k.P[j]))
    for l in an.values():
        if any(k.br for k, _, _ in l):
            v = [y for _, y, _ in l]
            if max(v) - min(v) > GRENZE["stufe"]: fund("stufe", max(v) - min(v), l[0][2], next(k for k, _, _ in l if k.br), "Brückenende/Gelände" if any(not k.br for k, _, _ in l) else "zwischen zwei Decks")

    # --- Häuser, Mauern, Dächer
    flaechen = not arten or {"haus", "wasser"} & set(arten); H = haeuser(ordner) if flaechen else []
    P = np.concatenate([q + n * w for _, t, q, n, y in X for w in (-HALB, 0, HALB)]); Y = np.concatenate([np.tile(y, 3) for *_, y in X]); I = np.concatenate([np.full(3 * len(x[1]), a) for a, x in enumerate(X)])
    pt = shapely.points(P); T = STRtree(pt); LI, LK_, LK0 = [], [], [LineString(x[0].P) for x in X] if H else []
    for a, (k, t, *_) in enumerate(X if H else []):                    # Linien statt Punkte: auch dünne Wände zwischen zwei Proben zählen
        t = np.unique(np.concatenate([t, k.s])); q, n = k.lage(t)
        for w in (-HALB, 0, HALB): LI.append(LineString(q + n * w)); LK_.append((a, w))
    b, a = STRtree(LI).query([h[0] for h in H], predicate="intersects") if H else ([], []); treffer = {}
    for l, h in zip(a, b):
        x, w = LK_[l]; k = X[x][0]; f_, u, o, _ = H[h]
        for q in shapely.get_parts(LI[l].intersection(f_)):
            if q.length < .05: continue
            m = q.interpolate(.5, normalized=True); s = float(LK0[x].project(m)); y = float(np.interp(s, k.s, k.y)) if k.br else float(G(m.x, m.y)); v, z = (y - 1, y + o) if u is None else (u, o)
            if y + 2.4 <= v or y + .5 >= z: continue
            treffer.setdefault((x, h), []).append((s, q.length, w))
    for (x, h), l in treffer.items(): k = X[x][0]; g = max(l, key=lambda v: v[1]); fund("haus", max(sum(v[1] for v in l if v[2] == w) for w in (-HALB, 0, HALB)), k.lage(np.array([g[0]]))[0][0], k, f"{H[h][3]}{' (Achse)' if any(w == 0 for *_, w in l) else ' (Rand)'}")

    # --- Wasser über der Fahrbahn
    B = [b for b in W["bodies"] if len(b["o"]) > 5] if flaechen else []; b, a = T.query([shapely.make_valid(Polygon(ring(b["o"]), [ring(h) for h in b.get("h") or [] if len(h) > 5])) for b in B], predicate="contains") if B else ([], []); tief = np.array([B[j]["y"] for j in b]) - Y[a] if len(a) else np.zeros(0); nass = {}
    for p, j, v in zip(a, b, tief):
        if v > GRENZE["wasser"] and (I[p] not in nass or v > nass[I[p]][0]): nass[I[p]] = (v, p, j)
    for x, (v, p, j) in nass.items(): fund("wasser", v, P[p], X[x][0], f"{B[j]['k']} {B[j].get('n') or ''}")

    # --- Bahnübergänge und lichte Höhen unter Brücken
    GL = [(np.array(l["p"], float).reshape(-1, 3), l) for l in RL["lines"] if len(l["p"]) > 5]; LG = [LineString(p[:, [0, 2]]) for p, _ in GL]; LK = [LineString(k.P) for k in K]
    def schnitte(A, B):
        i, j = STRtree(B).query(A, predicate="intersects")
        for x, y in zip(i, j):
            for q in shapely.get_parts(A[x].intersection(B[y])):
                if q.geom_type == "Point": yield x, y, np.array([q.x, q.y])
    ue = 0
    for x, g, p in schnitte(LK, LG):
        k = K[x]; Q, l = GL[g]; sg = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(Q[:, [0, 2]], axis=0).T))]); yg = float(np.interp(LG[g].project(shapely.Point(p)), sg, Q[:, 1])); yk = float(np.interp(LK[x].project(shapely.Point(p)), k.s, k.y)) if k.br else float(G(*p))
        if l["br"] and not k.br: licht = yg - .55 - 1.1 - yk; licht < 3 and fund("durchfahrt", 3 - licht, p, k, "unter Bahnbrücke")
        elif k.br: licht = yk - .8 - yg; 0 < yk - yg and licht < 4.5 and fund("durchfahrt", 4.5 - licht, p, k, "Straßenbrücke über Gleis")
        else: ue += 1; abs(yg - yk) > GRENZE["gleis"] and fund("gleis", yg - yk, p, k, f"{l['k']}, Schiene {'über' if yg > yk else 'unter'} der Fahrbahn")
    BR = [k for k in alle if k.br and k.y is not None]; LB = [LineString(k.P) for k in BR]
    for x, j, p in schnitte(LK, LB):
        k, o = K[x], BR[j]
        if k is o or min(np.hypot(*(p - q)) for q in (o.P[0], o.P[-1])) < 1 and {k.e["a"], k.e["b"]} & {o.e["a"], o.e["b"]}: continue
        yo = float(np.interp(LB[j].project(shapely.Point(p)), o.s, o.y)); yk = float(np.interp(LK[x].project(shapely.Point(p)), k.s, k.y)) if k.br else float(G(*p))
        if yo > yk - .5 and yo - .6 - yk < 3 and not (k.br and yo < yk): fund("durchfahrt", 3 - (yo - .6 - yk), p, k, f"unter Brücke {R['names'][o.e['n']] if o.e['n'] >= 0 else ''} c{o.c}")
    return F, dict(kanten=len(K), km=round(sum(k.L for k in K) / 1000, 1), uebergaenge=ue)


def raender(R, G, H, klassen=9):
    """Hauswände in der vollen gezeichneten Breite w, Klassen 0 bis 9. H: haeuser(ordner). Funde [{i, c, haus, tief (m vom Fahrbahnrand nach innen), axe (m Achse im Haus), flaeche, x, z, s, text}]"""
    K = [k for k in (Kante(i, e) for i, e in enumerate(R["edges"])) if k.c <= klassen and not k.br and not (k.e.get("tu") and k.y is not None) and k.L > .3]; P = [LineString(k.P) for k in K]
    B = [p.buffer(max(.4, k.e["w"] / 2), cap_style="flat", join_style="mitre", mitre_limit=2) for k, p in zip(K, P)]; F = []
    for h, x in zip(*STRtree(B).query([q[0] for q in H], predicate="intersects")):
        f_, u, o, text = H[h]; k = K[x]; t = B[x].intersection(f_)
        if t.area < .06: continue
        m = t.centroid; y = float(G(m.x, m.y))
        if u is not None and (y + 2.4 <= u or y + .5 >= o): continue
        axe = P[x].intersection(f_).length; tief = k.e["w"] / 2 - P[x].distance(t); s = P[x].project(m); q = k.lage(np.array([s]))[0][0]
        F.append(dict(i=k.i, c=k.c, haus=int(h), tief=round(float(tief), 2), axe=round(float(axe), 1), flaeche=round(float(t.area), 1), x=round(float(q[0]), 1), z=round(float(q[1]), 1), s=round(float(s), 1), text=text))
    return F


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("--breit", action="store_true", help="zusätzlich volle Breite w gegen Hausgrundrisse, Klassen 0 bis 9"); ap.add_argument("--ordner", default=STANDARD); ap.add_argument("--json"); ap.add_argument("--zeilen", type=int, default=15); ap.add_argument("--art"); ap.add_argument("--um"); a = ap.parse_args()
    F, info = pruefen(a.ordner)
    if a.um: x, z, r = map(float, a.um.split(",")); F = [f for f in F if math.hypot(f["x"] - x, f["z"] - z) < r]
    print(f"Geprüft: {info['kanten']} Kanten der Klassen 0 bis 6, {info['km']} km, {info['uebergaenge']} Gleisquerungen auf gleicher Höhe\n\nArt          Stellen   größter Wert")
    arten = [x for x in EINHEIT if not a.art or x in a.art.split(",")]
    for art in arten: l = [f for f in F if f["art"] == art]; print(f"{art:12} {len(l):6}   {max((abs(f['mass']) for f in l), default=0):.2f} {EINHEIT[art]}")
    for art in arten:
        l = sorted((f for f in F if f["art"] == art), key=lambda f: (f["c"] > 3, -abs(f["mass"])) if art == "haus" else -abs(f["mass"]))
        if l: print(f"\n== {art} ({len(l)})")
        for f in l[:a.zeilen]: print(f"  {f['mass']:7.2f} {EINHEIT[art]:2} ({f['x']:8.1f}, {f['z']:8.1f})  Kante {f['i']:5} c{f['c']} {f['name'][:28]:28} {f['text']}")
    if a.breit:
        V = raender(json.load(open(f"{a.ordner}/roads.json")), Gelaende(f"{a.ordner}/terrain.bin"), haeuser(a.ordner)); print(f"\n== volle Breite: {sum(f['c'] <= 6 for f in V)} Hauswände in Fahrbahnen (davon {sum(f['c'] <= 6 and f['tief'] > .5 for f in V)} tiefer als 0,5 m), {sum(f['c'] == 7 and f['axe'] > .3 for f in V)} Feldwege und {sum(f['c'] > 7 and f['axe'] > .3 for f in V)} Rad- und Fußwege mit der Achse im Haus")
        for f in sorted(V, key=lambda f: (f["c"] > 6, -f["axe"] if f["c"] > 6 else -f["tief"]))[:4 * a.zeilen]: print(f"  tief {f['tief']:5.2f} m, Achse {f['axe']:5.1f} m ({f['x']:8.1f}, {f['z']:8.1f})  Kante {f['i']:5} c{f['c']} {f['text']}")
        F += [dict(art="rand", mass=f["tief"], **{k: f[k] for k in ("x", "z", "i", "c", "axe", "text")}) for f in V]
    if a.json: json.dump(F, open(a.json, "w"), ensure_ascii=False)
