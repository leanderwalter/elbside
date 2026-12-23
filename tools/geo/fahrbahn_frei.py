"""Nacharbeit nach roads.py, terrain.py, gleise_frei.py und buildings.py: Jede befahrbare Straße wird auch in den Daten wirklich passierbar.
Aufruf: tools/geo/.venv/bin/python tools/geo/fahrbahn_frei.py [--ein ORDNER] [--aus ORDNER]   (Standard: public/data). Mehrfaches Aufrufen ändert nichts mehr.
Kontrolle danach mit fahrbahn_pruefen.py.

1. Brückenenden: Das 4-m-Raster fällt an der Widerlagerkante ab, dort läge das Deck bis 2 m über dem Boden. Der Brückenteil wird deshalb landwärts verlängert,
   bis er stufenlos auf dem Damm aufliegt. Liegt das Deckende unter dem Boden, wird es angehoben."""
import argparse, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrbahn_pruefen as FP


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
        s1 = min(3, kb.L); sb = (y0 - float(np.interp(kb.L - s1 if bv else s1, kb.s, kb.y))) / max(s1, .5); best = None
        for D in [*np.arange(1.5, min(16, ke.L - 4) + .01, .5), ke.L] if ke.L <= 16 else np.arange(1.5, 16.1, .5):
            yD = float(g(D)[0]); s = (yD - y0) / D; q, n = weg(D); rand = min(float(G(*(q[0] + n[0] * w))) for w in (-e["w"] / 2 - .6, e["w"] / 2 + .6)) - yD
            sg = float(g(D + 2.5)[0] - yD) / 2.5 if D + 2.5 < ke.L else s; a = np.arange(0, D, .5); ragt = float((g(a) - y0 - s * a).max())
            m = max(0, abs(s - sg) - .04) * 12 + max(0, abs(s - sb) - .05) * 8 + max(0, abs(s) - .07) * 10 + max(0, -rand - .2) * 2 + max(0, ragt - .05) * 6 + D * .02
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
