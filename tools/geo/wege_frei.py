"""Letzter Schritt nach fahrbahn_frei.py: macht auch Feld-, Rad- und Fußwege (Klassen 7 bis 9) fahrbar und ebnet schiefe Fahrbahnen ein.
Grundlage ist die Prüfung im echten Spielzustand mit allen festen Körpern (Wahrzeichen, Pfeiler, Bänke), nicht nur die Geodaten:
  node tools/schwalbe-netz.mjs --teil netz,wege      schreibt .shots/schwalbe-netz/netz.json (Funde) und wege.json (Umwege)
  tools/geo/.venv/bin/python tools/geo/wege_frei.py [--nur wege,ufer,gelaende] [--probe]
Danach noch einmal prüfen; zwei Runden genügen in der Regel. --probe rechnet nur und schreibt nichts.

1. wege      Achsen, die durch einen Körper oder über eine Kante laufen, bekommen die gefundene Linie daneben.
2. ufer      Stichwege, die in Elbe oder Teich enden, hören an der Wasserkante auf (0,1 m tief, wie eine Slipanlage).
3. gelaende  Stufen, Löcher, Steilstellen, Querneigung und Bachquerungen: Fahrbahnprofil wie in fahrbahn_frei.gelaende. Über Bächen liegt der Weg als Durchlass knapp über dem Wasserspiegel."""
import argparse, json, math, os, re, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrbahn_frei as FF, fahrbahn_pruefen as FP
NETZ = os.path.join(FP.STANDARD, "..", "..", ".shots", "schwalbe-netz")
WEIT, HOECHST = {7505, 7506, 9530}, 6.0                       # Hafenkai: der Weg führt über die Rampe und die Kaimauer; sonst weicht keine Achse weiter aus
BUNKER = lambda x, z: 712 < x < 790 and 262 < z < 339          # Bunkerberg: Stege baut landmarks/lib-osten-bunker.js


def wege(R, U, info):
    """Umwege aus wege.json eintragen"""
    E, N, an, n = R["edges"], R["nodes"], FF.knoten(R), 0
    for k, (x, z) in U["knoten"].items():
        k = int(k); N[2 * k:2 * k + 2] = [x, z]
        for i, ende in an[k]: E[i]["p"][-2 if ende else 0:None if ende else 2] = [x, z]
    for i, q in U["kanten"].items():
        e, p = E[int(i)], q["p"]
        if e.get("br"): continue
        if q["ab"] > HOECHST and int(i) not in WEIT: info(f"  Umweg {i} c{e['c']} wäre {q['ab']} m weit, nicht übernommen"); continue
        p[:2] = N[2 * e["a"]:2 * e["a"] + 2]; p[-2:] = N[2 * e["b"]:2 * e["b"] + 2]; e["p"] = p; n += 1
    info(f"Umwege: {n} Kanten, {len(U['knoten'])} Knoten")


def wasser(W):
    import shapely
    B = [b for b in W["bodies"] if len(b["o"]) > 5]; P = [shapely.make_valid(shapely.Polygon(FP.ring(b["o"]), [FP.ring(h) for h in b.get("h") or [] if len(h) > 5])) for b in B]; T = shapely.STRtree(P); Y = np.array([b["y"] for b in B])
    def spiegel(q):
        a, b = T.query(shapely.points(q), predicate="within"); y = np.full(len(q), -99.); np.maximum.at(y, a, Y[b]); return y
    return spiegel


def ufer(R, G, spiegel, funde, info):
    """Stichwege enden an der Wasserkante"""
    E, N, an = R["edges"], R["nodes"], FF.knoten(R)
    for i in sorted({f["kante"] for f in funde if f["art"] == "wasser"}):
        e = E[i]
        for kn, ende in ((e["a"], 0), (e["b"], 1)):
            if e.get("br") or any(E[o]["c"] <= 9 for o, _ in an[kn] if o != i): continue
            k = FP.Kante(i, e); d = np.arange(0, k.L - 3, .25)
            if len(d) < 4: continue
            q = k.lage(k.L - d if ende else d)[0]; tief = spiegel(q) - G(*q.T)
            if tief[0] < .2: continue
            j = int(np.argmax(tief < .1)); s = k.L - d[j] if ende else d[j]
            if tief[j] >= .1: info(f"  Ufer {i}: ganz im Wasser, bleibt"); continue
            p = [round(float(v), 1) for v in q[j]]; P = [*k.P[k.s < s - .3], p] if ende else [p, *k.P[k.s > s + .3]]; e["p"] = [round(float(v), 1) for a in P for v in a]; N[2 * kn:2 * kn + 2] = p; info(f"  Ufer: Kante {i} c{e['c']} endet {d[j]:.1f} m früher bei ({p[0]:.0f}, {p[1]:.0f})")


def stellen(R, G, funde, spiegel, info):
    """Orte fürs Gelände [(x, z, r)] und Mindesthöhen der Fahrbahn über Bächen {(Kante, s): y}"""
    E, O, soll = R["edges"], [], []; K = lambda i: FP.Kante(i, E[i])
    for f in funde:
        if BUNKER(f["x"], f["z"]) or f["art"] not in ("stufe", "loch", "steil", "schief", "wasser"): continue
        k = K(f["kante"])
        if k.br: continue
        s = float(k.s[-1] * np.clip(f["s"] / max(k.L, .1), 0, 1)); t = k.tritte(.5); d = np.hypot(*(k.lage(t)[0] - [f["x"], f["z"]]).T); s = float(t[d.argmin()]) if d.min() < 12 else s; t = np.clip(np.arange(s - 4, s + 4.1, .5), 0, k.L); y = G(*k.lage(t)[0].T)
        if f["art"] in ("stufe", "loch", "steil") and np.abs(y[2:] - y[:-2]).max() < .22 and np.abs(y[4:-4] - (y[:-8] + y[8:]) / 2).max() < .22: continue      # Kante eines Körpers, nicht im Gelände
        L = float(m[1]) if (m := re.search(r"([\d.]+) m lang", f.get("was", ""))) else 0
        if f["art"] == "wasser":
            t = np.arange(max(0, s - 30), min(k.L, s + 30), .5); q = k.lage(t)[0]; w = spiegel(q); nass = np.flatnonzero(w - G(*q.T) > -.1)
            if not len(nass): continue
            for a in t[nass][::12]: p = k.lage(np.array([a]))[0][0]; O.append((*p, 14))
            soll += [(*q[j], w[j] + .16) for j in nass]; continue
        for a in np.unique(np.clip(np.arange(s - L / 2, s + L / 2 + .1, 7) if L > 9 else [s], 0, k.L)): p = k.lage(np.array([a]))[0][0]; O.append((*p, 24 if k.e.get("tu") and k.c > 6 else 13))     # Unterführung: die Rampen brauchen Platz
    aus = []
    for o in O:                                                          # fast gleiche Orte zusammenlegen
        if not any(math.hypot(o[0] - a[0], o[1] - a[1]) < 2.5 for a in aus): aus.append(tuple(map(float, o)))
    return aus, soll


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--nur", default="wege,ufer,gelaende"); ap.add_argument("--probe", action="store_true"); ap.add_argument("--netz", default=NETZ); ap.add_argument("--ein", default=FP.STANDARD); a = ap.parse_args(); nur = a.nur.split(","); t0 = time.time(); info = lambda *t: print(*t, flush=True)
    lade = lambda f: json.load(open(f)); R, RL, W = (lade(f"{a.ein}/{n}.json") for n in ("roads", "rail", "water")); G = FP.Gelaende(f"{a.ein}/terrain.bin"); F = lade(f"{a.netz}/netz.json")["funde"]; spiegel = wasser(W); vor = G.h.copy()
    if "wege" in nur: wege(R, lade(f"{a.netz}/wege.json"), info)
    if "ufer" in nur: ufer(R, G, spiegel, F, info)
    if "gelaende" in nur:
        tot = {k for k, l in FF.knoten(R).items() if len(l) == 1}; O, soll = stellen(R, G, [f for f in F if f["art"] != "wasser" or not ({R["edges"][f["kante"]]["a"], R["edges"][f["kante"]]["b"]} & tot and f["kante"] != 6650)], spiegel, info); info("Gelände:", len(O), "Stellen,", len(soll), "Proben über Wasser")
        if O: FF.gelaende(R, G, RL, FF.rohhoehe(), O, info, soll)
        for x, z, y in FF.SCHWELLE: j, i = int((z - FP.Z0) / 4), int((x - FP.X0) / 4); G.h[j, i] = max(G.h[j, i], y)
        info(FF.unter_decks(R, G))
    d = np.abs(G.h - vor); info(f"{int((d > .005).sum())} Geländeknoten geändert, höchstens {d.max():.2f} m, {time.time() - t0:.0f} s")
    if a.probe: return
    t = f"{a.ein}/roads.json"; open(t + ".tmp", "w").write(json.dumps(R, ensure_ascii=False, separators=(",", ":"))); os.replace(t + ".tmp", t)
    t = f"{a.ein}/terrain.bin"; np.round(G.h * 100).astype("<i2").tofile(t + ".tmp"); os.replace(t + ".tmp", t)


if __name__ == "__main__": main()
