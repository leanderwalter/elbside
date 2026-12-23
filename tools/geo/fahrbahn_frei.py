"""Nacharbeit nach roads.py, terrain.py, gleise_frei.py und buildings.py: Jede befahrbare Straße wird auch in den Daten wirklich passierbar.
Aufruf: tools/geo/.venv/bin/python tools/geo/fahrbahn_frei.py [--ein ORDNER] [--aus ORDNER]   (Standard: public/data). Ein zweiter Lauf auf dem Ergebnis ändert fast nichts mehr (einzelne Deckenden wachsen noch einmal um 1,5 m).
Kontrolle danach mit fahrbahn_pruefen.py.

1. Brückenenden: Das 4-m-Raster fällt an der Widerlagerkante ab, dort läge das Deck bis 2 m über dem Boden. Der Brückenteil wird deshalb landwärts verlängert,
   bis er stufenlos auf dem Damm aufliegt. Liegt das Deckende unter dem Boden, wird es angehoben.
2. Gelände an Bahnübergängen, in Unterführungen und an Kanten: geglättetes Fahrbahnprofil, ausgeglichen auf den Rasterknoten; nie über Decks oder Gleise.
3. Stichwege, die in einer Hauswand enden, werden gekürzt; Achsen, die eine Hauswand streifen, höchstens 1,6 m versetzt.
4. Mauern und Grundrisszipfel, die dann noch in die Fahrbahn ragen, werden gekürzt.
5. Echte Durchfahrten unter Häusern bekommen eine Öffnung (Feld u).
6. Gelände unter Brückendecks in voller Breite tiefer als die Fahrbahn."""
import argparse, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrbahn_pruefen as FP


# Brückenenden, an denen unten wenig Platz ist: Deck mindestens so weit verlängern (x, z, m). Pratau, B 2 über die Kienbergstraße; Dresdner Ring über den Radweg
MEHR = [(-406.9, 2448.9, 9), (-418.5, 2457.8, 9), (-426.6, 2450.9, 9), (-414.1, 2441.7, 9),
        (937.7, 369.7, 7), (946.8, 378.2, 7), (930.5, 377.4, 7), (939.4, 385.9, 7)]


def knoten(R):
    an = {}
    for i, e in enumerate(R["edges"]):
        for k, v in ((e["a"], 0), (e["b"], 1)): an.setdefault(k, []).append((i, v))
    return an


def bruecken(R, G, nur=9):
    """verlängert Decks landwärts, liefert ein Protokoll [(x, z, Art, Maß)]"""
    E, N, an, log = R["edges"], R["nodes"], knoten(R), []; bruecke = lambda e: bool(e.get("br") and e.get("y"))
    offen = [k for k, l in an.items() if any(bruecke(E[i]) and E[i]["c"] <= nur for i, _ in l)]
    while offen:
        kn = offen.pop(); l = an[kn]; B = [(i, v) for i, v in l if bruecke(E[i])]; L = [(i, v) for i, v in l if not bruecke(E[i])]
        if not L or not B: continue
        if 712 < N[2 * kn] < 790 and 262 < N[2 * kn + 1] < 339: continue        # Bunkerberg: diese Stege ersetzt landmarks/lib-osten-bunker.js
        (bi, bv), (li, lv) = B[0], L[0]; b, e = E[bi], E[li]; p = np.array(N[2 * kn:2 * kn + 2]); y0 = b["y"][-1 if bv else 0]; d = y0 - float(G(*p))
        if len(l) != 2 or e.get("tu"):
            if abs(d) > .1: log.append((*p, "Knoten mit mehreren Straßen, bleibt fürs Gelände", d))
            continue
        kb = FP.Kante(bi, b)
        if d < -.03:                                                    # Deckende steckt im Boden: anheben, auslaufend auf höchstens 12 m
            s = kb.L - kb.s if bv else kb.s; aus = min(12, kb.L)
            if kb.L > 20 and not ((s > 6) & (s < 14)).any():
                t = np.array([kb.L - 12 if bv else 12.]); q, _ = kb.lage(t); j = int(np.searchsorted(kb.s, t[0])); b["p"][2 * j:2 * j] = [round(float(v), 1) for v in q[0]]; b["y"].insert(j, round(float(np.interp(t[0], kb.s, kb.y)), 2)); kb = FP.Kante(bi, b); s = kb.L - kb.s if bv else kb.s
            b["y"] = [round(float(y - d * max(0, 1 - a / aus)), 2) for y, a in zip(kb.y, s)]; log.append((*p, f"Deckende c{b['c']} angehoben", -d)); continue
        if d <= .05: continue
        ke = FP.Kante(li, e); weg = lambda a: ke.lage(np.minimum(np.atleast_1d(a), ke.L) if not lv else ke.L - np.minimum(np.atleast_1d(a), ke.L)); g = lambda a: G(*weg(a)[0].T)
        mind = next((m for x, z, m in MEHR if math.hypot(p[0] - x, p[1] - z) < .5), 0); s1 = min(3, kb.L); sb = (y0 - float(np.interp(kb.L - s1 if bv else s1, kb.s, kb.y))) / max(s1, .5); best = None
        for D in [*np.arange(1.5, min(16, ke.L - 4) + .01, .5), ke.L] if ke.L <= 16 else np.arange(1.5, 16.1, .5):
            yD = float(g(D)[0]); s = (yD - y0) / D; q, n = weg(D); rand = min(float(G(*(q[0] + n[0] * w))) for w in (-e["w"] / 2 - .6, e["w"] / 2 + .6)) - yD
            sg = float(g(D + 2.5)[0] - yD) / 2.5 if D + 2.5 < ke.L else s; a = np.arange(0, D, .5); ragt = float((g(a) - y0 - s * a).max())
            m = max(0, abs(s - sg) - .04) * 12 + max(0, abs(s - sb) - .05) * 8 + max(0, abs(s) - .07) * 10 + max(0, -rand - .2) * 2 + max(0, ragt - .05) * 6 + D * .02 + max(0, mind - D)
            if best is None or m < best[0]: best = (m, D, yD)
        _, D, yD = best; ganz = D >= ke.L - .01; q = np.round(weg(D)[0][0], 1)
        # Punkte der Zufahrt bis D wandern an die Brücke
        s = ke.s if not lv else ke.L - ke.s; P = ke.P if not lv else ke.P[::-1]; s = s if not lv else s[::-1]; neu = [(P[k], float(y0 + (yD - y0) * s[k] / D)) for k in range(1, len(s)) if s[k] < D - .3]
        if ganz and abs(yD - y0) > .1 * D and len(an[e["a"] if lv else e["b"]]) == 2: yD = y0 + (yD - y0) * .03 * D / abs(yD - y0)   # sehr kurzes Stück: an der nächsten Kante weiter
        if ganz: Y = [y0, *[y for _, y in neu], yD]; e["br"] = 1; e["y"] = [round(y, 2) for y in (Y[::-1] if lv else Y)]; offen.append(e["a"] if lv else e["b"]); assert len(e["y"]) * 2 == len(e["p"]), (li, len(e["y"]), len(e["p"]))
        else:
            yD = float(G(*q)); rest = [list(map(float, P[k])) for k in range(1, len(s)) if s[k] > D + .3 or k == len(s) - 1]; zu = [*[(list(map(float, a)), y) for a, y in neu], (list(map(float, q)), yD)]
            f = lambda l: [round(v, 1) for a in l for v in a]
            e["p"] = f([list(q), *rest][::-1] if lv else [list(q), *rest])
            if bv: b["p"] += f([a for a, _ in zu]); b["y"] += [round(y, 2) for _, y in zu]
            else: b["p"] = f([a for a, _ in zu[::-1]]) + b["p"]; b["y"] = [round(y, 2) for _, y in zu[::-1]] + b["y"]
            N[2 * kn], N[2 * kn + 1] = float(q[0]), float(q[1])
        log.append((*p, f"Deck c{b['c']} um {D:.1f} m verlängert{' (ganze Kante)' if ganz else ''}, Gefälle {(yD - y0) / D * 100:.1f} %", d))
    return log


def rohhoehe():
    """DGM1 (1 m) aus dem Zwischenspeicher von terrain.py, bilinear, in Spielhöhen"""
    from geo import CACHE
    L = np.load(CACHE / "gelaende" / "dgm1_lokal.npy", mmap_mode="r")
    def h(x, z):
        u, v = np.asarray(x, float) + 5120 + 7.5, np.asarray(z, float) + 4096 + 7.5; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j
        return ((L[j, i] * (1 - a) + L[j, i + 1] * a) * (1 - b) + (L[j + 1, i] * (1 - a) + L[j + 1, i + 1] * a) * b) / 100 - 64
    return h


def gleiskreuzungen(R, RL, klassen=6):
    """Bahnübergänge auf gleicher Höhe: [(Kante, Bogenlänge, Ort, Schienenhöhe)]"""
    from shapely import STRtree
    from shapely.geometry import LineString, Point
    import shapely
    GL = [np.array(l["p"], float).reshape(-1, 3) for l in RL["lines"] if not l.get("br") and not l.get("tu") and len(l["p"]) > 5]; LG = [LineString(p[:, [0, 2]]) for p in GL]
    K = [FP.Kante(i, e) for i, e in enumerate(R["edges"]) if e["c"] <= klassen and not e.get("br")]; LK = [LineString(k.P) for k in K]; aus = []
    for a, b in zip(*STRtree(LG).query(LK, predicate="intersects")):
        for q in shapely.get_parts(LK[a].intersection(LG[b])):
            if q.geom_type != "Point": continue
            g = GL[b]; s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(g[:, [0, 2]], axis=0).T))]); aus.append((K[a].i, LK[a].project(q), (q.x, q.y), float(np.interp(LG[b].project(Point(q)), s, g[:, 1]))))
    return aus


def gelaende(R, G, RL, roh, orte, info=print, soll=()):
    """2. und 3. Gelände unter den Fahrbahnen rund um die Orte [(x, z, Radius)] neu ausgleichen. Ziel ist je Straße ein glatter Längsschnitt aus dem DGM1,
    der an Decks, Bahnübergängen und am Rand des Flickens festliegt; quer ist die Fahrbahn eben. Alles daneben bleibt so nah wie möglich am alten Gelände.
    soll: [(x, z, y)] Mindesthöhen der Fahrbahn, z. B. über einem Bach."""
    from scipy.sparse import coo_matrix
    from scipy.sparse.linalg import spsolve
    from scipy.sparse.csgraph import connected_components
    from scipy.spatial import cKDTree
    alt = G.h.copy(); NX, NZ, X0, Z0 = FP.NX, FP.NZ, FP.X0, FP.Z0; O = np.array(orte, float); d = np.hypot(O[:, None, 0] - O[None, :, 0], O[:, None, 1] - O[None, :, 1]) < O[:, None, 2] + O[None, :, 2] + 12; n, gr = connected_components(d)
    KR = [FP.Kante(i, e) for i, e in enumerate(R["edges"]) if e["c"] <= 9]; bb = np.array([[*k.P.min(0), *k.P.max(0)] for k in KR]); UE = gleiskreuzungen(R, RL)
    for g in range(n):
        o = O[gr == g]; innen = lambda q, rand=0: (np.hypot(q[:, None, 0] - o[None, :, 0], q[:, None, 1] - o[None, :, 1]) < o[None, :, 2] + rand).any(1)
        x0, z0, x1, z1 = (o[:, 0] - o[:, 2]).min() - 12, (o[:, 1] - o[:, 2]).min() - 12, (o[:, 0] + o[:, 2]).max() + 12, (o[:, 1] + o[:, 2]).max() + 12
        nah = [KR[i] for i in np.flatnonzero((bb[:, 0] < x1) & (bb[:, 2] > x0) & (bb[:, 1] < z1) & (bb[:, 3] > z0))]; W, B = [k for k in nah if not k.br and not (k.e.get("tu") and k.y is not None)], [k for k in nah if k.br]
        # --- Längsschnitte: gemeinsames Netz aus Punkten im Abstand von 1 m
        nr, Q, zeilen, fest, ST = {}, [], [], {}, []
        def pkt(q, key=None):
            if key is not None and key in nr: return nr[key]
            Q.append(q); i = len(Q) - 1
            if key is not None: nr[key] = i
            return i
        for k in W:
            t = k.tritte(1.0); q, nn = k.lage(t); m = innen(q, 10)
            ids = [None] * len(t)
            for j in np.flatnonzero(m): ids[j] = pkt(q[j], ("n", k.e["a"]) if j == 0 else ("n", k.e["b"]) if j == len(t) - 1 else None)
            drin = innen(q)
            for j in range(len(t)):
                if ids[j] is None: continue
                if not drin[j]: fest.setdefault(ids[j], (float(G(*q[j])), 30))
                if 0 < j < len(t) - 1 and ids[j - 1] is not None and ids[j + 1] is not None: zeilen.append((ids[j - 1], ids[j], ids[j + 1]))
            ST.append((k, t, q, nn, ids, drin))
        for k in B:
            for kn, y in ((k.e["a"], k.y[0]), (k.e["b"], k.y[-1])):
                if ("n", kn) in nr: fest[nr["n", kn]] = (float(y), 60)
        for i, s, q, y in UE:
            for k, t, _, _, ids, _ in ST:
                if k.i == i: j = int(np.argmin(np.abs(t - s))); fest.update({ids[a]: (y - .06, 40) for a in (j - 1, j, j + 1) if 0 <= a < len(t) and ids[a] is not None})
        for kn, idx in list(nr.items()):                                  # durchgehende Züge auch über Knoten hinweg glätten
            an = [(ids[1] if k.e["a"] == kn[1] else ids[-2], q[1] - q[0] if k.e["a"] == kn[1] else q[-2] - q[-1]) for k, t, q, _, ids, _ in ST if (k.e["a"] == kn[1] and ids[0] == idx or k.e["b"] == kn[1] and ids[-1] == idx) and len(ids) > 2]
            for a in range(len(an)):
                for b in range(a): c = an[a][1] @ an[b][1] / (np.hypot(*an[a][1]) * np.hypot(*an[b][1]) + 1e-9); c < -.8 and None not in (an[a][0], an[b][0]) and zeilen.append((an[a][0], idx, an[b][0]))
        if not Q: continue
        Q = np.array(Q); N = len(Q); ziel = np.mean([roh(Q[:, 0] + a, Q[:, 1] + b) for a, b in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))], 0); w = np.full(N, .15); I, J, V = [], [], []
        for r, (a, b, c) in enumerate(zeilen): I += [r] * 3; J += [a, b, c]; V += [1, -2, 1]
        S = coo_matrix((V, (I, J)), shape=(max(1, len(zeilen)), N)).tocsr() * 7; wf, zf = np.zeros(N), np.zeros(N)
        for i, (y, a) in fest.items(): wf[i], zf[i] = a, y
        for _ in range(12):                                             # Ausreißer (Durchlässe, Gräben, Dämme im DGM) verlieren Gewicht
            A = S.T @ S + coo_matrix((w + wf, (range(N), range(N))), shape=(N, N)); y = spsolve(A.tocsc(), w * ziel + wf * zf); w = .15 / (1 + ((y - ziel) / .12) ** 2) ** 1.5 + 1e-4
        if len(soll):                                                   # Mindesthöhen: wo der Längsschnitt darunter liegt, wird er angehoben
            so = np.array(soll, float); ab, j = cKDTree(so[:, :2]).query(Q); m = np.flatnonzero(ab < .8)
            for _ in range(6):
                t = m[y[m] < so[j[m], 2] - .01]
                if not len(t): break
                wf[t], zf[t] = 40, so[j[t], 2] + .02; A = S.T @ S + coo_matrix((w + wf, (range(N), range(N))), shape=(N, N)); y = spsolve(A.tocsc(), w * ziel + wf * zf)
        # Wege dicht neben einer Straße können im 4-m-Raster keine eigene Höhe halten: sie gleiten auf Straßenhöhe mit
        kl = np.full(N, 9); hw = np.zeros(N)
        for k, t, q, nn, ids, _ in ST:
            i = [x for x in ids if x is not None]; hw[i] = np.where(k.c < kl[i], k.e["w"] / 2, hw[i]); kl[i] = np.minimum(kl[i], k.c)
            if k.e.get("tu") and k.c > 6: w[i] = 1e-4; ziel[i] = y[i]
        st, wg = np.flatnonzero(kl <= 6), np.flatnonzero(kl > 6)
        dk = [k.lage(k.tritte(2.0))[0] for k in B if k.c <= 6]             # außer in Unterführungen: neben der Rampe der Brücke bleibt der Weg unten
        if dk and len(wg): ab, _ = cKDTree(np.concatenate(dk)).query(Q); ut = [x for _, _, _, _, ids, _ in [s for s in ST if s[0].e.get("tu") and s[0].c > 6] for x in ids if x is not None and ab[x] < 7]; wg = wg[cKDTree(Q[ut]).query(Q[wg])[0] > 14] if len(ut) else wg
        if len(st) and len(wg):
            ab, j = cKDTree(Q[st]).query(Q[wg]); j = st[j]; luft = np.maximum(0, ab - hw[wg] - hw[j]); m = (luft < 5) & (ab > .1); i = wg[m]
            if len(i):
                tief = (o[None, :, 2] - np.hypot(Q[i][:, None, 0] - o[None, :, 0], Q[i][:, None, 1] - o[None, :, 1])).max(1); f = (.3 + 1.5 * np.clip(1 - tief / 18, 0, 1)) * luft[m]; ziel[i] = y[j[m]] + np.clip(ziel[i] - y[j[m]], -f, f); w[i] = .6; wf[st] = 100; zf[st] = y[st]
                A = S.T @ S + coo_matrix((w + wf, (range(N), range(N))), shape=(N, N)); y = spsolve(A.tocsc(), w * ziel + wf * zf)
        # --- Geländeknoten: Fahrbahnproben hart, altes Gelände weich
        i0, i1, j0, j1 = max(0, int((x0 - X0) / 4)), min(NX - 1, int((x1 - X0) / 4) + 1), max(0, int((z0 - Z0) / 4)), min(NZ - 1, int((z1 - Z0) / 4) + 1); gi, gj = np.meshgrid(np.arange(i0, i1 + 1), np.arange(j0, j1 + 1)); kx = np.stack([X0 + 4 * gi.ravel(), Z0 + 4 * gj.ravel()], 1); frei = innen(kx, 2); nn_ = len(kx); br_ = i1 - i0 + 1
        P, Z, WG = [], [], []
        for k, t, q, nn, ids, drin in ST:
            m = np.array([i is not None for i in ids]) & innen(q, 6)
            if not m.any(): continue
            h = np.array([y[i] if i is not None else 0 for i in ids]); hb = k.e["w"] / 2 + (.8 if k.c <= 6 else .3)
            for o_ in np.linspace(-hb, hb, max(3, int(2 * hb / 1.2) + 1)): P.append((q + nn * o_)[m]); Z.append(h[m]); WG.append(np.full(m.sum(), (6 if k.c <= 6 else 2.5) if abs(o_) <= k.e["w"] / 2 else 2))
        P, Z, WG = np.concatenate(P), np.concatenate(Z), np.concatenate(WG)
        def gewichte(P):
            u, v = (P[:, 0] - X0) / 4 - i0, (P[:, 1] - Z0) / 4 - j0; i, j = np.floor(u).astype(int), np.floor(v).astype(int); a, b = u - i, v - j; k = j * br_ + i; o_ = a + b < 1
            return np.stack([np.where(o_, k, k + br_ + 1), k + 1, k + br_], 1), np.stack([np.where(o_, 1 - a - b, a + b - 1), np.where(o_, a, 1 - b), np.where(o_, b, 1 - a)], 1)
        ok = (P[:, 0] > x0 + 4) & (P[:, 0] < x1 - 4) & (P[:, 1] > z0 + 4) & (P[:, 1] < z1 - 4); P, Z, WG = P[ok], Z[ok], WG[ok]
        # Deckproben: Gelände bleibt unter dem Deck
        DP, DY = [], []
        for k in B:
            t = k.tritte(1.0); q, nn = k.lage(t); yy = np.interp(t, k.s, k.y); m = (t > 1.2) & (t < k.L - 1.2)
            for o_ in (-k.e["w"] / 2 - .6, 0, k.e["w"] / 2 + .6): DP.append((q + nn * o_)[m]); DY.append(yy[m] - .15)
        for l in RL["lines"]:                                           # Gleise bleiben frei, am Übergang bis knapp unter die Schiene
            if l.get("br") or l.get("tu"): continue
            a = np.array(l["p"], float).reshape(-1, 3); s = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(a[:, [0, 2]], axis=0).T))])
            if a[:, 0].max() < x0 or a[:, 0].min() > x1 or a[:, 2].max() < z0 or a[:, 2].min() > z1: continue
            t = np.arange(0, s[-1], 1.0); q = np.stack([np.interp(t, s, a[:, 0]), np.interp(t, s, a[:, 2])], 1); m = innen(q, 8)
            if not m.any(): continue
            q, y_ = q[m], np.interp(t[m], s, a[:, 1]); U_ = np.array([u[2] for u in UE]).reshape(-1, 2); nahe = (np.hypot(q[:, None, 0] - U_[None, :, 0], q[:, None, 1] - U_[None, :, 1]) < 12).any(1) if len(U_) else np.zeros(len(q), bool)
            for o_ in (-1.2, 0, 1.2): DP.append(q + np.array([0, o_])); DY.append(y_ - np.where(nahe, .05, .22))
        DP, DY = (np.concatenate(DP), np.concatenate(DY)) if DP and sum(map(len, DP)) else (np.zeros((0, 2)), np.zeros(0)); m = (DP[:, 0] > x0 + 4) & (DP[:, 0] < x1 - 4) & (DP[:, 1] > z0 + 4) & (DP[:, 1] < z1 - 4); DP, DY = DP[m], DY[m]
        h0 = G.h[j0:j1 + 1, i0:i1 + 1].ravel(); h = h0.copy(); f = np.flatnonzero(frei); inv = np.full(nn_, -1); inv[f] = np.arange(len(f)); ab = cKDTree(P).query(kx[f])[0] if len(P) else np.full(len(f), 99.); wd = np.clip(.02 + (ab - 3) * .06, .02, .6)
        kante = []                                                      # leichte Glättung zwischen Nachbarknoten: Änderung verläuft weich
        for a in f:
            for b in (a + 1, a + br_):
                if b < nn_ and (b % br_ or b == a + br_): kante.append((a, b))
        akt, ht = np.zeros(len(DP), bool), h0[f].copy(); hb = np.pad(h0.reshape(-1, br_), 1, mode="edge"); um = np.stack([hb[1 + a:hb.shape[0] - 1 + a, 1 + b:hb.shape[1] - 1 + b].ravel() for a in (-1, 0, 1) for b in (-1, 0, 1)])
        lo, hi = um.min(0)[f], um.max(0)[f]                             # kein Knoten verlässt den Bereich seiner Umgebung: sonst reißt der Ausgleich neben schmalen Wegen Trichter ins Gelände
        if len(P): j = cKDTree(P).query(kx[f], k=min(60, len(P)), distance_upper_bound=6.5)[1].reshape(len(f), -1); zz = np.append(Z, np.nan)[j]; lo, hi = np.fmin(lo, np.fmin.reduce(zz, 1)) - .3, np.fmax(hi, np.fmax.reduce(zz, 1)) + .3
        for _ in range(12):
            PP, ZZ, WW = np.concatenate([P, DP[akt]]), np.concatenate([Z, DY[akt]]), np.concatenate([WG, np.full(akt.sum(), 5.)]); K_, V_ = gewichte(PP); r = np.arange(len(PP)); c = inv[K_]; feste = (np.where(c < 0, V_ * h0[K_], 0)).sum(1); m = c >= 0
            A = coo_matrix(((V_ * WW[:, None])[m], (np.repeat(r[:, None], 3, 1)[m], c[m])), shape=(len(PP), len(f))).tocsr(); rs = (ZZ - feste) * WW; E = np.array(kante); ca, cb = inv[E[:, 0]], inv[E[:, 1]]; r = np.arange(len(E)); wk = .12
            D = coo_matrix((np.concatenate([np.full(len(E), wk), np.full((cb >= 0).sum(), -wk)]), (np.concatenate([r, r[cb >= 0]]), np.concatenate([ca, cb[cb >= 0]]))), shape=(len(E), len(f))).tocsr(); rd = np.where(cb < 0, wk * h0[E[:, 0]], wk * (h0[E[:, 0]] - h0[E[:, 1]]))
            M = A.T @ A + D.T @ D + coo_matrix((wd ** 2, (range(len(f)), range(len(f)))), shape=(len(f),) * 2); h[f] = spsolve(M.tocsc(), A.T @ rs + D.T @ rd + wd ** 2 * ht); v = (h[f] < lo - .02) | (h[f] > hi + .02); wd = np.where(v, 6., wd); ht = np.where(v, np.clip(h[f], lo, hi), ht)
            neu = akt
            if len(DP): K2, V2 = gewichte(DP); neu = akt | ((V2 * h[K2]).sum(1) > DY + .02)
            if (neu == akt).all() and not v.any(): break
            akt = neu
        G.h[j0:j1 + 1, i0:i1 + 1] = np.round(h, 2).reshape(j1 - j0 + 1, -1)
        K_, V_ = gewichte(P); f1 = np.abs((V_ * h[K_]).sum(1) - Z); dh = np.abs(h - h0); info(f"  Gelände ({o[:, 0].mean():.0f},{o[:, 1].mean():.0f}) {len(o)} Stellen, {len(W)} Wege: {(dh > .02).sum()} Knoten, größte Änderung {dh.max():.2f} m, Fahrbahn danach höchstens {f1.max():.2f} m neben dem Soll (95 %: {np.percentile(f1, 95):.2f})")
    return np.abs(G.h - alt)


def achsen(R, funde, waende, info=print, soll=1.5, kuerzen=True):
    """4. Achsen, die zu dicht an Häusern liegen (OSM-Lage gegen Grundriss, meist unter 1 m), weichen aus; Stichwege, die in ein Haus zeigen, enden davor.
    funde: Einträge der Art haus aus der Prüfung, waende: Polygone ohne die echten Durchfahrten"""
    import shapely
    from shapely import STRtree
    from shapely.geometry import LineString, Point
    E, N, an = R["edges"], R["nodes"], knoten(R); T = STRtree(waende); f = lambda P: [round(float(v), 1) for a in P for v in a]; weg = lambda q: shapely.distance(shapely.points(q), None)
    def frei(q):
        """Abstand zur nächsten Wand (negativ = im Haus)"""
        p = Point(q); l = [waende[i] for i in T.query(p.buffer(soll + .5))]; return min((-w.exterior.distance(p) if w.covers(p) else w.distance(p) for w in l), default=9)
    kurz, n = set(), 0
    for i in sorted({q["i"] for q in funde}) if kuerzen else ():        # Stichwege kürzen
        e = E[i]
        for ende, kn in ((1, e["b"]), (0, e["a"])):
            if len(an[kn]) != 1: continue
            k = FP.Kante(i, e); d = np.arange(0, min(9, k.L - 3), .25); a = [frei(k.lage(np.array([k.L - v if ende else v]))[0][0]) for v in d]
            if not len(a) or a[0] > 1.3: continue
            j = next((j for j, v in enumerate(a) if v > soll - .05), None)
            if j is None or d[j] > 3.5 and min(a) > 0: continue
            t = d[j] + .1; s = k.L - t if ende else t; q = k.lage(np.array([s]))[0][0]; P = [*k.P[k.s < s - .2], q] if ende else [q, *k.P[k.s > s + .2]]; e["p"] = f(P); N[2 * kn:2 * kn + 2] = f([q]); n += 1; info(f"  Stichweg {i} bei ({q[0]:.0f},{q[1]:.0f}) um {t:.1f} m gekürzt")
    rest = [q for q in funde if min((frei(p) for p in FP.Kante(q["i"], E[q["i"]]).lage(FP.Kante(q["i"], E[q["i"]]).tritte(1.0))[0] if math.hypot(p[0] - q["x"], p[1] - q["z"]) < q["mass"] / 2 + 4), default=9) < soll - .1]
    bb = np.array([[min(e["p"][::2]), min(e["p"][1::2]), max(e["p"][::2]), max(e["p"][1::2])] for e in E]); weit = 0
    for q in rest:
        r = q["mass"] / 2 + 16; c = np.array([q["x"], q["z"]]); nah = [int(i) for i in np.flatnonzero((bb[:, 0] < c[0] + r) & (bb[:, 2] > c[0] - r) & (bb[:, 1] < c[1] + r) & (bb[:, 3] > c[1] - r)) if LineString(np.reshape(E[i]["p"], (-1, 2))).distance(Point(c)) < r]
        nr, X, fest, nb, zug = {}, [], [], [], []
        def pkt(p, key=None, halt=False):
            if key is not None and key in nr: fest[nr[key]] |= halt; return nr[key]
            X.append(np.array(p, float)); fest.append(halt or np.hypot(*(p - c)) > r - 1); nb.append(set()); key is not None and nr.__setitem__(key, len(X) - 1); return len(X) - 1
        for i in nah:
            e = E[i]; k = FP.Kante(i, e); t = np.unique(np.concatenate([k.s, k.tritte(2.0)])); t = t[np.concatenate([[True], np.diff(t) > .3])]; t[-1] = k.L; P = k.lage(t)[0]; ids = [pkt(p, e["a"] if j == 0 else e["b"] if j == len(t) - 1 else None, bool(e.get("br"))) for j, p in enumerate(P)]
            for a, b in zip(ids, ids[1:]): nb[a].add(b); nb[b].add(a)
            zug.append((i, ids))
        X = np.array(X); fest = np.array(fest); X0 = X.copy(); treib = set()   # nur Kanten mit Fund werden geschoben, die übrigen folgen am Knoten
        for i, ids in zug: E[i]["c"] <= 6 and treib.update(ids)
        W = [waende[i] for i in T.query(Point(c).buffer(r))]; lauf = [j for j in treib if not fest[j] and np.hypot(*(X[j] - c)) < r]
        for runde in range(140):
            for j in lauf:
                p = Point(X[j]); s = np.zeros(2)
                for w in W:
                    d = w.distance(p)
                    if d >= soll: continue
                    m = w.exterior.interpolate(w.exterior.project(p)); v = X[j] - [m.x, m.y]; l = np.hypot(*v)
                    if d == 0: s -= v / (l + 1e-9) * (soll + l) if l > 1e-6 else 0
                    else: s += v / l * (soll - d)
                X[j] += .5 * s
            U = X - X0
            if runde < 125: X = X0 + np.array([u if fest[j] else u * .65 + .345 * np.mean([U[b] for b in nb[j]], 0) for j, u in enumerate(U)])
        U = np.hypot(*(X - X0).T); weit = max(weit, U.max())
        for i, ids in zug:
            if U[ids].max() < .05: continue
            e = E[i]; P = X[ids]; keep = [0]                             # überflüssige Zwischenpunkte wieder weg
            for a in range(1, len(P) - 1):
                b = P[keep[-1]]; v = P[a + 1] - b; m = P[keep[-1] + 1:a + 1] - b; (np.abs(m[:, 0] * v[1] - m[:, 1] * v[0]) / (np.hypot(*v) + 1e-9)).max() > .05 and keep.append(a)
            e["p"] = f(P[[*keep, len(P) - 1]]); bb[i] = [min(e["p"][::2]), min(e["p"][1::2]), max(e["p"][::2]), max(e["p"][1::2])]
        for kn, j in nr.items():
            if U[j] >= .05: N[2 * kn:2 * kn + 2] = f([X[j]])
        eng = min(frei(X[j]) for j in lauf) if lauf else 9; info(f"  Achse {q['i']} ({c[0]:.0f},{c[1]:.0f}) weicht bis {U.max():.2f} m aus, Wandabstand danach {eng:.2f} m")
    return n, len(rest), weit


# Echte Durchfahrten ohne tunnel=building_passage im Netz: ein Punkt im Haus genügt (Torhäuser Fleischerstraße, im Luftbild und als layer=1 in OSM erkennbar)
TORE = [(356.8, -10.1), (367.6, -46.7)]
# Fußdurchgänge in Häusern, die landmarks/piesteritz.js selbst zeichnet (ohne Öffnung), Hausnummern aus buildings/*.json
ZU = {3716, 7317, 7318}
# Dächer ohne Wände: Ort, (Traufe, First) neu aus dem DOM oder None, Dachstärke unter der Traufe, Stützenabstand. Offene Feldscheune (OSM building=roof), Bandbrücke im Stickstoffwerk
FREI = [(-3651.0, 3264.5, (8.0, 12.3), .35, 6.0), (-3923.0, -1330.1, None, 5.0, 16.0)]
KACHEL = lambda f: tuple(map(int, os.path.basename(f)[:-5].split("_")))


def haeuser_laden(ordner):
    """{Nummer: (Datensatz, ox, oz, Datei)} und die Kacheln selbst"""
    import glob
    D = {f: json.load(open(f)) for f in sorted(glob.glob(f"{ordner}/buildings/*_*.json"))}; H = {}
    for f, d in D.items():
        tx, tz = KACHEL(f)
        for b in d["b"]: H[b["i"]] = (b, FP.X0 + tx * FP.TILE, FP.Z0 + tz * FP.TILE, f)
    return H, D


def durchfahrten(R, G, H, info=print):
    """5. Öffnungen durch Häuser (Feld u, siehe docs/DATEN.md) für alle Wege, die als Durchgang erfasst sind. Rückgabe: Nummern der Häuser mit Öffnung"""
    import shapely
    from shapely import STRtree
    from shapely.geometry import LineString, Point, Polygon
    from shapely.ops import unary_union
    for b, *_ in H.values(): b.pop("u", None)
    nr = [i for i, (b, *_) in H.items() if not b.get("x")]; V = dict(zip(nr, [shapely.make_valid(Polygon(FP.ring(H[i][0]["p"], H[i][1], H[i][2], .1))) for i in nr])); V = {i: p if p.geom_type == "Polygon" else max((q for q in shapely.get_parts(p) if q.geom_type == "Polygon"), key=lambda q: q.area) for i, p in V.items()}; T = STRtree([V[i] for i in nr]); weg = {}
    tor = {nr[j] for q in TORE for j in T.query(Point(q), predicate="within")}
    innen = {}                                                          # Knoten, an denen ein Durchgang schon im Haus endet: der nächste Weg führt hinaus
    for e in R["edges"]:
        if e.get("tu") and e["c"] <= 9 and not e.get("y"):
            for k, p in ((e["a"], e["p"][:2]), (e["b"], e["p"][-2:])):
                for j in T.query(Point(p), predicate="within"):
                    if V[nr[j]].exterior.distance(Point(p)) > .3: innen.setdefault(k, set()).add(nr[j])
    for i, e in enumerate(R["edges"]):                                  # Haus -> Mittellinien
        if e["c"] > 9 or e.get("br") or e.get("y"): continue
        P = np.reshape(e["p"], (-1, 2)).astype(float); L = LineString(P); weiter = set() if e.get("tu") else innen.get(e["a"], set()) | innen.get(e["b"], set()); l = [nr[j] for j in T.query(L, predicate="intersects")] if e.get("tu") or tor else []
        if e.get("tu"):
            hb = max(e["w"] / 2 + .3, 1.7) if e["c"] <= 6 else max(e["w"] / 2 + .2, 1.35); l = [h for h in l if L.intersection(V[h]).length > .3] or []
            if not l: continue
            neben = [nr[j] for j in T.query(L.buffer(1.4, cap_style="flat"), predicate="intersects") if nr[j] not in l]      # Nachbarhäuser nur, wenn sie wirklich im Weg stehen
            if neben:                                                   # besser etwas zur Seite rücken als zwei Häuser aufschneiden (die Achse zieht achsen() nach)
                d = P[-1] - P[0]; d = np.array([-d[1], d[0]]) / max(np.hypot(*d), 1e-6)
                for q in sorted(np.arange(-1.6, 1.61, .1), key=abs):
                    M = LineString(P + d * q)
                    if all(M.buffer(1.5, cap_style="flat").intersection(V[h]).area < .05 for h in neben) and all(M.intersection(V[h]).length > .3 for h in l): P, L, neben = P + d * q, M, []; break
            l = l + neben
        else: hb = max(e["w"] / 2 + .2, 1.7) if e["c"] <= 6 else 1.35; l = list({*(h for h in l if h in tor and L.intersection(V[h]).length > 2 and e["c"] <= 6), *(h for h in weiter if L.intersection(V[h]).length > .3)})
        v = lambda a, b: a + (a - b) / (np.hypot(*(a - b)) + 1e-9) * 2.0; K = LineString([v(P[0], P[1]), *P, v(P[-1], P[-2])]).buffer(hb, cap_style="flat", join_style="mitre", mitre_limit=2)
        for h in l: h in ZU or weg.setdefault(h, []).append((i, e["c"], K, L))
    auf = {}
    for h, l in weg.items():
        o = unary_union([K for *_, K, _ in l]).intersection(V[h]); t = [shapely.simplify(q, .06) for q in shapely.get_parts(o) if q.geom_type == "Polygon" and q.area > .8]
        if t: auf[h] = t
    frei = {}
    for x, z, a, stark, ab in FREI:
        for i in nr:
            if V[i].covers(Point(x, z)): frei[i] = (a, stark, ab); auf[i] = [V[i]]
    # gemeinsame Deckenhöhe zusammenhängender Öffnungen
    ids = list(auf); gr = {h: h for h in ids}
    def wurzel(h):
        while gr[h] != h: h = gr[h]
        return h
    U = {h: unary_union(auf[h]) for h in ids}; TU = STRtree([U[h] for h in ids])
    for h in ids:
        if h not in frei:
            for j in TU.query(U[h].buffer(.15), predicate="intersects"): ids[j] not in frei and gr.__setitem__(wurzel(h), wurzel(ids[j]))
    decke = {}
    for w in {wurzel(h) for h in ids}:
        g = [h for h in ids if wurzel(h) == w]; bo = {}; c = min((c for h in g for _, c, *_ in weg.get(h, [])), default=9); will = 4.2 if c == 5 else 3.8 if c <= 6 else 2.7
        for h in g:
            q = [L.interpolate(s) for *_, L in weg.get(h, []) for s in np.arange(0, L.length + .1, 1)]; q = [p for p in q if U[h].distance(p) < 1] or [U[h].centroid]; bo[h] = max(float(G(p.x, p.y)) for p in q)
        grenze = {h: H[h][0]["h"] / 10 - .35 for h in g}; y = min(max(bo.values()) + will, *grenze.values())
        for h in g: decke[h] = y if y - max(bo.values()) > 2.6 else max(min(bo[h] + will, grenze[h]), bo[h] + 2.1)
    alles = {h: V[h] for h in V}
    for h in ids:
        b, ox, oz, _ = H[h]; dm = lambda P: [int(round(v * 10)) for x, z in P for v in (x - ox, z - oz)]; rest, W, P = [], [], []
        if h in frei:
            neu, stark, ab = frei[h]
            if neu: b["h"], b["r"] = round(neu[0] * 10), round(neu[1] * 10)
            decke[h] = b["h"] / 10 - stark; R_ = np.array(V[h].exterior.coords); wege = unary_union([LineString(np.reshape(e["p"], (-1, 2))).buffer(e["w"] / 2 + .6) for e in R["edges"] if e["c"] <= 9 and min(e["p"][::2]) < R_[:, 0].max() and max(e["p"][::2]) > R_[:, 0].min() and min(e["p"][1::2]) < R_[:, 1].max() and max(e["p"][1::2]) > R_[:, 1].min()])
            for p, q in zip(R_, R_[1:]):
                n = np.array([-(q - p)[1], (q - p)[0]]) / np.hypot(*(q - p)); n = n if V[h].covers(Point((p + q) / 2 + n * .3)) else -n; l = np.hypot(*(q - p))
                for s in np.linspace(.5, l - .5, max(2, int(l / ab) + 1)) if l > 3 else []:
                    m = p + (q - p) / l * s + n * .45; po = Point(m).buffer(.22 if stark < 1 else .5, cap_style="square")
                    if not wege.intersects(po) and not any(Polygon(r).distance(Point(m)) < 1 for r in rest): rest.append(np.array(po.exterior.coords)[:-1])
            for r in rest:
                po = Polygon(r)
                for p, q in zip(r, np.roll(r, -1, 0)):
                    n = np.array([-(q - p)[1], (q - p)[0]]); W.append((p, q) if not po.covers(Point((p + q) / 2 + n / np.hypot(*n) * .05)) else (q, p))
            R_ = V[h].exterior.coords; P = list(zip(np.array(R_), np.array(R_[1:])))
        else:
            for q in shapely.get_parts(V[h].difference(U[h].buffer(1e-4))):
                teile = [q]
                if q.geom_type == "Polygon" and q.interiors: x0, z0, x1, z1 = q.bounds; m = Polygon(q.interiors[0]).centroid; teile = [t for s in (shapely.box(x0 - 1, z0 - 1, m.x, z1 + 1), shapely.box(m.x, z0 - 1, x1 + 1, z1 + 1)) for t in shapely.get_parts(q.intersection(s))]
                rest += [np.array(shapely.simplify(t, .04).exterior.coords)[:-1] for t in teile if t.geom_type == "Polygon" and t.area > .06]
            nah = [nr[j] for j in T.query(U[h].buffer(1)) if nr[j] != h]; andere = unary_union([alles[j] for j in nah]) if nah else Polygon(); andere = andere.difference(unary_union([U[j].buffer(.05) for j in nah if j in U])) if any(j in U for j in nah) else andere; offen_neben = unary_union([U[j].buffer(.12) for j in nah if j in U]) if any(j in U for j in nah) else Polygon(); rand = V[h].exterior; achse = [np.array(L.coords) for *_, L in weg[h]]
            for o in auf[h]:
                C = np.array(o.exterior.coords)
                for p, q in zip(C, C[1:]):
                    l = np.hypot(*(q - p)); d = (q - p) / max(l, 1e-6); n = np.array([-d[1], d[0]])
                    if l < .08: continue
                    if not o.buffer(.01).covers(Point((p + q) / 2 + n * .05)): p, q, d, n = q, p, -d, -n                    # Normale zeigt in die Öffnung
                    t = np.linspace(0, l, max(2, int(l / .25) + 1)); m = (t[1:] + t[:-1]) / 2; X = p + d * m[:, None]; am = np.array([rand.distance(Point(x)) < .1 for x in X]); zu = np.array([andere.covers(Point(x - n * .25)) for x in X]); offen = am & ~zu
                    v = min(((LineString(g).distance(Point((p + q) / 2)), k, g) for A in achse for k, g in enumerate(zip(A, A[1:]))), key=lambda v: v[0])[2]; v = v[1] - v[0]
                    if abs(d @ v) > .8 * np.hypot(*v): offen &= np.array([offen_neben.covers(Point(x - n * .1)) for x in X])   # Längsseite des Durchgangs bleibt Wand, auch am Rand des Hauses, außer die Öffnung des Nachbarhauses schließt an
                    for a, e_ in zip(*(lambda s: (s[:-1], s[1:]))(np.concatenate([[0], np.flatnonzero(np.diff(offen.astype(int))) + 1, [len(m)]]))): 
                        (P if offen[a] else W).append((p + d * t[a], p + d * t[e_]))
                        if not offen[a] and am[a:e_].mean() > .5: rest.append(np.array([p + d * t[a], p + d * t[e_], p + d * t[e_] - n * .12, p + d * t[a] - n * .12]))
        rest.sort(key=lambda r: -Polygon(r).area)
        b["u"] = dict(y=int(round(decke[h] * 10)), r=[dm(np.array(o.exterior.coords)[:-1]) for o in auf[h]], c=[dm(r) for r in rest], w=[dm(s) for s in W], p=[dm(s) for s in P])
        if h in frei: b["u"]["f"] = 1
        if b["g"] / 10 > decke[h] - 1: b["g"] = int(round(float(G(*np.array(V[h].exterior.coords).T).min()) * 10))   # Obergeschoss, das nur über dem Durchgang liegt: Wände und Körper reichen bis zum Boden
        info(f"  Haus {h} {b.get('s') or b.get('n') or ''} k{b['k']}: Decke {decke[h]:.1f} ({', '.join(f'K{i} c{c}' for i, c, *_ in weg.get(h, []))}), {len(rest)} Körper, {len(W)} Wände, {len(P)} Öffnungen nach außen {sum(np.hypot(*(q - p)) for p, q in P):.0f} m")
    return set(ids)


def stutzen(R, H, funde, info=print):
    """Reste: Lücken zwischen zwei Schuppen, in denen keine 2,5 m frei bleiben. Der Grundriss gibt nach (höchstens 5 % der Fläche)"""
    import shapely
    from shapely.geometry import LineString, Polygon
    for f in funde:
        if not f["text"].startswith("Haus "): continue
        h = int(f["text"].split()[1]); b, ox, oz, _ = H[h]
        if b.get("u"): continue
        P = shapely.make_valid(Polygon(FP.ring(b["p"], ox, oz, .1))); Q = P.difference(LineString(np.reshape(R["edges"][f["i"]]["p"], (-1, 2))).buffer(1.3)); Q = max(shapely.get_parts(Q), key=lambda q: q.area)
        if Q.area < .95 * P.area: info(f"  Haus {h} bei ({f['x']:.0f},{f['z']:.0f}) bleibt im Weg ({P.area - Q.area:.1f} von {P.area:.0f} m²)"); continue
        r = np.array(shapely.simplify(Q, .08).exterior.coords)[:-1]; r = r if (Polygon(r).exterior.is_ccw == Polygon(FP.ring(b["p"])).exterior.is_ccw) else r[::-1]; b["p"] = [int(round(v * 10)) for x, z in r for v in (x - ox, z - oz)]; b.pop("f", None); info(f"  Haus {h} bei ({f['x']:.0f},{f['z']:.0f}): Grundriss um {P.area - Q.area:.1f} m² gestutzt")


def mauern(R, ix, G):
    """6. Stützmauern enden neben der Fahrbahn statt quer darüber"""
    import shapely
    from shapely.geometry import LineString, Polygon
    from shapely.ops import unary_union
    E = [(LineString(np.reshape(e["p"], (-1, 2))), e["w"] / 2 + .5) for e in R["edges"] if e["c"] <= 9 and not e.get("br")]; T = shapely.STRtree([l for l, _ in E]); aus, n = [], 0
    for q in ix.get("mauern", []):
        if len(q["p"]) < 6: aus.append(q); continue
        P = shapely.make_valid(Polygon(FP.ring(q["p"]))); j = T.query(P, predicate="intersects")
        if not len(j): aus.append(q); continue
        n += 1
        for t in shapely.get_parts(P.difference(unary_union([E[i][0].buffer(E[i][1]) for i in j]))):
            if t.geom_type == "Polygon" and t.area > .15: aus.append({**q, "p": [round(float(v), 1) for p in list(shapely.simplify(t, .05).exterior.coords)[:-1] for v in p]})
    ix["mauern"] = aus; return n


# Zusammenhängende Schadstellen: hier ein großer Flicken statt vieler kleiner (x, z, Radius). Pratau, Unterführung der Kienbergstraße
GROSS = [(-405, 2458, 62)]
# Sohlschwelle: Die Wendel (2,01 m) steht an der Mündung 1,1 m über der Elbe, die Uferkrone war dort zwei Rasterpunkte breit offen und man sah die Wasserkante. Knoten (x, z, Mindesthöhe)
SCHWELLE = [(2004, 344, 2.3), (2004, 348, 2.2), (2008, 344, 2.12), (2008, 348, 2.12)]


def orte(funde):
    """Flicken fürs Gelände aus den Funden der Prüfung"""
    aus, gross = [], set()
    for f in funde:
        if f["art"] not in ("stufe", "steil", "buckel", "quer", "deck", "gleis"): continue
        g = next((i for i, (x, z, r) in enumerate(GROSS) if math.hypot(f["x"] - x, f["z"] - z) < r - 12), None)
        if g is not None: gross.add(g)
        else: aus.append((f["x"], f["z"], 9 if f["art"] == "gleis" else 13))
    return aus + [GROSS[g] for g in gross]


def unter_decks(R, G, luft=.05):
    """6. Das Gelände bleibt in voller Breite unter dem Brückendeck, sonst wächst dort Gras durch die Fahrbahn. Nur so viel wie nötig (kleinste Änderung der drei Knoten je Dreieck). An den Deckenden bleibt der Anschluss in der Achse stufenlos."""
    P, an, E = [], knoten(R), R["edges"]
    for i, e in enumerate(R["edges"]):
        if not (e.get("br") and e.get("y")) or e["c"] > 9: continue
        k = FP.Kante(i, e); t = k.tritte(.5); q, n = k.lage(t); y = np.interp(t, k.s, k.y); h = e["w"] / 2 + (.9 if e["c"] <= 6 else .3)
        P += [np.c_[q + n * a, y - luft, np.ones(len(t))] for a in np.linspace(-h, h, max(5, int(h * 2 / .8) + 1))]
        for kn, m in ((e["a"], 0), (e["b"], -1)):
            if any(not E[o].get("br") for o, _ in an[kn]) and float(G(*q[m])) > y[m] - .2: P.append(np.array([[*q[m], y[m] - .1, -1]]))        # Untergrenze
    P = np.concatenate(P); P = P[~((P[:, 0] > 712) & (P[:, 0] < 790) & (P[:, 1] > 262) & (P[:, 1] < 339))]; vor = G.h.copy()
    P = P[G(P[:, 0], P[:, 1]) - P[:, 2] > -.6]; S = P[:, 3]; u = (P[:, 0] - FP.X0) / 4; v = (P[:, 1] - FP.Z0) / 4; i, j = u.astype(int), v.astype(int); a, b = u - i, v - j; o = a + b < 1
    I = np.where(o, [j, j, j + 1], [j + 1, j + 1, j]) * FP.NX + np.where(o, [i, i + 1, i], [i + 1, i, i + 1]); W = np.where(o, [1 - a - b, a, b], [a + b - 1, 1 - a, 1 - b]); H = G.h.reshape(-1); erst = None
    for runde in range(400):
        zu = np.flatnonzero(((H[I] * W).sum(0) - P[:, 2]) * S > .004); erst = len(zu) if erst is None else erst
        if not len(zu): break
        for p in zu:
            k, w = I[:, p], W[:, p]; d = H[k] @ w - P[p, 2]
            if d * S[p] > 0: H[k] -= w * d / (w @ w)
    G.h = H.reshape(G.h.shape); d = vor - G.h; return f"Gelände unter Decks: {erst} Proben zu hoch, {int((abs(d) > .005).sum())} Knoten geändert, höchstens {d.max():.2f} m gesenkt und {-d.min():.2f} m gehoben, übrig {len(zu)}"


def main():
    import shapely, shutil, tempfile, time
    ap = argparse.ArgumentParser(); ap.add_argument("--ein", default=FP.STANDARD); ap.add_argument("--aus"); a = ap.parse_args(); aus = a.aus or a.ein; t0 = time.time(); info = lambda *t: print(*t, flush=True)
    js = lambda o, f: (lambda t: (open(t, "w").write(json.dumps(o, ensure_ascii=False, separators=(",", ":"))), os.replace(t, f)))(f + ".tmp")
    R = json.load(open(f"{a.ein}/roads.json")); RL = json.load(open(f"{a.ein}/rail.json")); ix = json.load(open(f"{a.ein}/buildings/index.json")); G = FP.Gelaende(f"{a.ein}/terrain.bin"); H, D = haeuser_laden(a.ein); alt = {f: json.dumps(d) for f, d in D.items()}
    os.makedirs(f"{aus}/buildings", exist_ok=True)
    if os.path.abspath(aus) != os.path.abspath(a.ein):
        for f in ("rail.json", "water.json"): shutil.copy(f"{a.ein}/{f}", f"{aus}/{f}")
        for f in D: shutil.copy(f, f"{aus}/buildings/")
    def schreiben():
        js(R, f"{aus}/roads.json"); js(ix, f"{aus}/buildings/index.json"); G.h_cm = np.round(G.h * 100).astype("<i2"); G.h_cm.tofile(f"{aus}/terrain.tmp"); os.replace(f"{aus}/terrain.tmp", f"{aus}/terrain.bin")
        for f, d in D.items():
            if json.dumps(d) != alt[f]: js(d, f"{aus}/buildings/{os.path.basename(f)}")
    info("Durchfahrten"); offen = durchfahrten(R, G, H, info); info("Mauern gekürzt:", mauern(R, ix, G)); schreiben()
    F, _ = FP.pruefen(aus, arten=["haus"]); F = [f for f in F if f["art"] == "haus"]; info("Achsen neben Häusern", len(F))
    waende = [q for i, (b, ox, oz, _) in H.items() if not b.get("x") for p in (b["u"]["c"] if b.get("u") else [b["p"]]) for q in shapely.get_parts(shapely.make_valid(shapely.Polygon(FP.ring(p, ox, oz, .1)))) if q.geom_type == "Polygon"]
    achsen(R, [f for f in F if not f["text"].startswith("Mauer")], waende, info); info("Brückenenden")
    BR = bruecken(R, G)
    for x, z, t, m in sorted(BR, key=lambda v: -abs(v[3])): abs(m) > .1 and info(f"  ({x:.0f},{z:.0f}) {m:.2f} m: {t}")
    schreiben(); F, _ = FP.pruefen(aus, arten=["haus"]); stutzen(R, H, [f for f in F if f["art"] == "haus"], info); schreiben(); F, _ = FP.pruefen(aus, arten=["gelaende"]); O = orte(F) + [(x, z, 13) for x, z, t, _ in BR if "fürs Gelände" in t]; info("Gelände,", len(O), "Stellen"); O and gelaende(R, G, RL, rohhoehe(), O, info)
    for x, z, y in SCHWELLE: j, i = int((z - FP.Z0) / 4), int((x - FP.X0) / 4); G.h[j, i] = max(G.h[j, i], y)
    info(unter_decks(R, G)); schreiben(); info(f"fertig nach {time.time() - t0:.0f} s")


if __name__ == "__main__": main()
