"""Letzter Schritt nach fahrbahn_frei.py: macht auch Feld-, Rad- und Fußwege (Klassen 7 bis 9) fahrbar und ebnet schiefe Fahrbahnen ein.
Grundlage ist die Prüfung im echten Spielzustand mit allen festen Körpern (Wahrzeichen, Pfeiler, Bänke), nicht nur die Geodaten:
  node tools/schwalbe-netz.mjs --teil netz,wege      schreibt .shots/schwalbe-netz/netz.json (Funde) und wege.json (Umwege)
  tools/geo/.venv/bin/python tools/geo/wege_frei.py [--nur wege,engen,stege,ufer,haeuser,wellen,nass,bett,gelaende] [--probe]
Danach noch einmal prüfen; zwei Runden genügen in der Regel. --probe rechnet nur und schreibt nichts.

1. wege      Achsen, die durch einen Körper oder über eine Kante laufen, bekommen die gefundene Linie daneben.
   engen     nur auf Wunsch (--nur engen,gelaende): Straßen rücken vom Haus ab. Dasselbe gründlicher macht haus_frei.py.
2. stege     Bunkerberg: Deckhöhen wie im Wahrzeichen.
   ufer      Stichwege, die in Elbe oder Teich enden, hören an der Wasserkante auf (0,1 m tief, wie eine Slipanlage).
3. haeuser   Torfahrten, die in OSM fehlen, bekommen eine Öffnung; die vorhandenen folgen den neuen Achsen. Stützmauern bleiben auch an Fußwegen offen.
4. gelaende  Stufen, Löcher, Steilstellen, Querneigung und Bachquerungen: Fahrbahnprofil wie in fahrbahn_frei.gelaende. Dazu Wellen in den Fahrspuren (wellen), die man beim Fahren als Hüpfen spürt, auch auf Feld- und Radwegen (nur das: --nur wellen,nass,bett, zweimal), danach nass (nichts liegt unter einem Wasserspiegel) und bett (Gräben und Bäche daneben bleiben offen). Über Bächen liegt der Weg als Durchlass knapp über dem Wasserspiegel."""
import argparse, json, math, os, re, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fahrbahn_frei as FF, fahrbahn_pruefen as FP
NETZ = os.path.join(FP.STANDARD, "..", "..", ".shots", "schwalbe-netz")
WEIT, HOECHST = {7505, 7506, 9530}, 6.0                       # Hafenkai: der Weg führt über die Rampe und die Kaimauer; sonst weicht keine Achse weiter aus
# Von Hand: der Feldweg unter der Elbbrücke führt westlich an zwei Pfeilern vorbei statt durch sie hindurch; am Hafen geht es über die Rampe auf den Kai (landmarks/hafen.js) und am Kran vorbei
HAND = {7505: [-2002.3, 360, -2007.5, 360, -2012.2, 362], 7506: [-2012.2, 362, -2034, 372.1, -2040, 373, -2070, 373.2, -2079, 371.6, -2086, 370.1, -2106, 369.9, -2118, 370.2, -2131.7, 370.8, -2159.8, 368.3, -2163.9, 367.6, -2168.1, 366.3, -2179.9, 353.3],
        8769: [17.2, 38, 18.05, 36.4, 18.3, 34.5, 18.7, 30.5],                       # Markt 6: neben dem Fass vor der Tordurchfahrt vorbei
        9530: [-2012.2, 362, -2016, 361.2, -2020.5, 361.6, -2024.6, 362.5], 6548: [583.4, 725.1, 577, 735, 572.3, 744, 571.2, 752, 567.5, 778, 565, 790, 564.4, 798, 566.6, 805.5, 570.8, 811.6]}
# Fußwege durch Torfahrten und Verbindungsbauten, in OSM ohne tunnel=building_passage: Mittelstraße 16, Kreuzstraße 37, Lerchenbergstraße 104, Berliner Straße
TORFAHRT = [9953, 9343, 9808, 8721]
NICHT = {9232, 9233}                                       # Pumpwerk An der Elbe: flaches Dach am Deich, 0,4 m Stufe, bleibt wie es ist
BUNKER = lambda x, z: 712 < x < 790 and 262 < z < 339          # Bunkerberg: Stege baut landmarks/lib-osten-bunker.js
# Deckhöhen dort: im Höhenmodell standen Baumkronen (bis 23,3). Hauptsteg, unterer Steg, Kreuzdach und Südsteg, kurzer Steg wie im Wahrzeichen
STEGE = {**dict.fromkeys((8567, 9416, 8569, 8570), 14.56), **dict.fromkeys((8681, 8682), 9.12), 9417: 9.0, 8571: 10.68, **dict.fromkeys((8572, 8573, 8679, 8680, 9202, 9203, 9218, 9219, 10046, 10047), 11.55)}


def wege(R, U, info):
    """Umwege aus wege.json eintragen"""
    E, N, an, n = R["edges"], R["nodes"], FF.knoten(R), 0
    for k, (x, z) in U["knoten"].items():
        k = int(k); N[2 * k:2 * k + 2] = [x, z]
        for i, ende in an[k]: E[i]["p"][-2 if ende else 0:None if ende else 2] = [x, z]
    for i, q in {**U["kanten"], **{str(i): dict(p=list(p), ab=0, c=E[i]["c"]) for i, p in HAND.items()}}.items():
        e, p = E[int(i)], q["p"]
        if e.get("br") or int(i) in NICHT: continue
        if q["ab"] > HOECHST and int(i) not in WEIT: info(f"  Umweg {i} c{e['c']} wäre {q['ab']} m weit, nicht übernommen"); continue
        if max(math.hypot(p[j] - N[2 * k], p[j + 1] - N[2 * k + 1]) for j, k in ((0, e["a"]), (-2, e["b"]))) > 14: info(f"  Umweg {i}: Kante inzwischen geteilt (haus_frei.py), nicht übernommen"); continue
        p[:2] = N[2 * e["a"]:2 * e["a"] + 2]; p[-2:] = N[2 * e["b"]:2 * e["b"] + 2]; e["p"] = p; n += 1
    info(f"Umwege: {n} Kanten, {len(U['knoten'])} Knoten")


def haeuser(R, G, ein, info):
    """Torfahrten als Durchfahrt eintragen, alle Öffnungen an die neuen Achsen anpassen, Stützmauern auch an Fußwegen öffnen. Liefert {Datei: Inhalt}"""
    H, D = FF.haeuser_laden(ein); alt = {f: json.dumps(d) for f, d in D.items()}; f = f"{ein}/buildings/index.json"; ix = json.load(open(f)); vor = json.dumps(ix)
    for i in TORFAHRT: R["edges"][i]["tu"] = 1
    offen = FF.durchfahrten(R, G, H, lambda *t: None); info(f"Durchfahrten in {len(offen)} Häusern, Mauern gekürzt: {FF.mauern(R, ix, G)}"); aus = {n: d for n, d in D.items() if json.dumps(d) != alt[n]}
    if json.dumps(ix) != vor: aus[f] = ix
    info(f"{len(aus)} Dateien unter buildings/ geändert"); return aus


def engen(R, G, funde, ein, info):
    """Straßen, bei denen ein Haus in die rechte Fahrspur ragt: Achse vom Haus weg, bis die halbe Breite frei ist (höchstens so weit, wie die andere Seite erlaubt). Liefert die Orte fürs Gelände"""
    import shapely
    H, _ = FF.haeuser_laden(ein); W = [q for b, ox, oz, _ in H.values() if not b.get("x") for p in (b["u"]["c"] if b.get("u") else [b["p"]]) for q in shapely.get_parts(shapely.make_valid(shapely.Polygon(FP.ring(p, ox, oz, .1)))) if q.geom_type == "Polygon"]; E = R["edges"]; an = FF.knoten(R); O = []
    for f in funde:
        e = E[f["kante"]]
        if f["art"] not in ("ragt", "mitte") or f["mass"] < .5 or e["c"] not in (0, 1, 2, 3, 4, 6) or e.get("tu") or e.get("br") or not f["was"].startswith("Haus") or -3620 < f["x"] < -3400 and -380 < f["z"] < -210: continue   # Werkssiedlung: enge Tore sind echt
        k = FP.Kante(f["kante"], e)
        if any(len(an[n]) == 1 and abs(f["s"] - s) < 14 for n, s in ((e["a"], 0), (e["b"], k.L))): continue        # Einfahrt vor der eigenen Tür
        FF.achsen(R, [dict(i=f["kante"], x=f["x"], z=f["z"], mass=2.0, text=f["was"])], W, info, soll=float(np.clip(e["w"] / 2 + .1, 1.5, 2.7)), kuerzen=False); O.append((f["x"], f["z"], 20))
    return O


def stege(R, info):
    """Fußgängerbrücken am Bunkerberg: richtige Deckhöhen. Haupt- und unterer Steg kreuzen sich 5,4 m übereinander und dürfen keinen Knoten teilen"""
    E, N = R["edges"], R["nodes"]
    for i, y in STEGE.items():
        if E[i].get("br"): E[i]["y"] = [y] * (len(E[i]["p"]) // 2)
    if len(E[6199].get("y") or []) == 5: E[6199]["y"] = [3.0, 3.05, 3.0, 2.91, 2.68]      # Feldsteg bei (3353, 2737): ein Ende hing 1,2 m über der Wiese
    if E[8681]["b"] == E[8569]["b"]: k = E[8681]["b"]; E[8681]["b"] = E[8682]["a"] = len(N) // 2; N += N[2 * k:2 * k + 2]
    info(f"Bunkerberg: {len(STEGE)} Stege auf der Höhe des Wahrzeichens")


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
        if k.br or f["kante"] in NICHT | WEIT or f["art"] == "stufe" and not f["wer"].startswith("public/data/terrain"): continue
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


def wellen(R, G, info, klassen=6, ab=.09, von=0):
    """Orte, an denen man in der Fahrspur auf- und abschaukelt: mehr als ab (9 cm) neben der Sehne von 7 m, in Straßenmitte und in beiden Spuren. Kommt vom 4-m-Raster an Dammkanten"""
    O, m = [], 0
    for i, e in enumerate(R["edges"]):
        k = FP.Kante(i, e)
        if not von <= e["c"] <= klassen or k.br or e.get("tu") or k.L < 9: continue
        t = np.arange(0, k.L, .5); q, n = k.lage(t); v = min(e["w"] / 4, 1.7); d = np.zeros(max(len(t) - 14, 0))
        for s in (-v, 0, v): y = G(*(q + n * s).T); d = np.maximum(d, np.abs(y[7:-7] - (y[:-14] + y[14:]) / 2))
        j = np.flatnonzero(d > ab) + 7; m += len(j) / 2; letzt = -99
        for a in j:
            if t[a] - letzt >= 7: O.append((*map(float, q[a]), 13)); letzt = t[a]
    info(f"Wellen in der Fahrspur (Klassen {von} bis {klassen}, ab {ab * 100:.0f} cm): {m:.0f} m, {len(O)} Stellen"); return O


def deiche(R, G, info, breit=5.):
    """Netz fürs Glätten: Wege auf Dammkronen (im Mittel mindestens 60 cm höher als das Land 12 m links und rechts) gelten als 5 m breit. Man fährt dort selten genau auf der Achse, und daneben kippte das 4-m-Raster schon ab"""
    E = [dict(e) for e in R["edges"]]; n = 0; m = 0.
    for i, e in enumerate(E):
        if e["c"] not in (7, 8) or e.get("br") or e.get("tu") or e["w"] >= breit: continue
        k = FP.Kante(i, e); q, nn = k.lage(k.tritte(6.)); y = G(*q.T)
        if min(np.median(y - G(*(q + nn * s).T)) for s in (-12, 12)) > .6: e["w"] = breit; n += 1; m += k.L
    info(f"Dammkronen: {n} Wege, {m / 1000:.1f} km"); return {**R, "edges": E}


def nass(R, G, spiegel, info, klassen=8):
    """Durchgehende Straßen und Feldwege, die nach dem Glätten unter einem Wasserspiegel liegen: Orte und Mindesthöhen fürs Gelände. Stichwege ans Ufer bleiben nass"""
    O, soll, an = [], [], FF.knoten(R)
    for i, e in enumerate(R["edges"]):
        if e["c"] > klassen or i in WEIT or e.get("br") or e.get("tu"): continue
        k = FP.Kante(i, e); t = k.tritte(1.0); q, n = k.lage(t); Q = np.concatenate([q + n * o for o in (0, -1.2, 1.2)]); w = spiegel(Q).reshape(3, -1); y = G(*Q.T).reshape(3, -1); d = (w - y).max(0); w, y = w.max(0), G(*q.T); j = np.flatnonzero(d > .02)
        if not len(j) or len(an[e["a"]]) < 2 and d[0] > .02 or len(an[e["b"]]) < 2 and d[-1] > .02: continue
        O += [(*map(float, q[a]), 14) for a in j[::8]]; soll += [(*q[a], w[a] + .16) for a in np.flatnonzero(d > -.1)]; info(f"  Nass: Kante {i} c{e['c']} {R['names'][e['n']] if e.get('n', -1) >= 0 else ''} ({q[j[0]][0]:.0f}, {q[j[0]][1]:.0f}) {d[j].max():.2f} m unter Wasser")
    return O, soll


def bachbett(R, G, alt, spiegel, info, luft=2.4):
    """Straßengräben und Bäche neben der Fahrbahn behalten ihr Bett: Knoten im Gewässer, die das Glätten über den Wasserspiegel gehoben hat, gehen wieder 12 cm darunter, soweit die Fahrspuren davon keine Wellen bekommen"""
    import shapely
    j, i = np.nonzero((G.h > alt + .02)); q = np.stack([FP.X0 + 4. * i, FP.Z0 + 4. * j], 1); w = spiegel(q); m = (w > -50) & (alt[j, i] < w - .02) & (G.h[j, i] > w - .1); j, i, q, w = j[m], i[m], q[m], w[m]
    KR = [FP.Kante(n, e) for n, e in enumerate(R["edges"]) if e["c"] <= 8 and not e.get("br")]; T = shapely.STRtree([shapely.LineString(k.P) for k in KR]); a, b = T.query(shapely.points(q), predicate="dwithin", distance=14); d = np.full(len(q), 99.); np.minimum.at(d, a, shapely.distance(shapely.points(q[a]), T.geometries[b]) - np.array([KR[x].e["w"] / 2 for x in b])); m = d > luft; j, i, q, w = j[m], i[m], q[m], w[m]; vor = G.h[j, i].copy(); leise = lambda *t: None
    def stoer(): return np.array([o[:2] for o in wellen(R, G, leise, 8)] or [(1e9, 1e9)])
    s0 = stoer(); G.h[j, i] = w - .12; zu = np.zeros(len(q), bool)
    for _ in range(4):
        s1 = stoer(); neu = s1[np.array([np.hypot(*(s0 - s).T).min() > 5 for s in s1])]
        if not len(neu): break
        x = ~zu & (np.hypot(q[:, None, 0] - neu[None, :, 0], q[:, None, 1] - neu[None, :, 1]).min(1) < 14); zu |= x; G.h[j[x], i[x]] = vor[x]
        if not x.any(): break
    info(f"Bachbett: {len(m)} Knoten über dem Wasserspiegel, {int((~zu).sum())} wieder abgesenkt")


# Orte, an denen etwas auf fester Höhe steht (Wahrzeichen, Spielorte): (x, z, r). Die Altstadt samt Schloss, Stadion und Luthergarten als Ganzes
FEST = [(x, z, 90) for x in range(-600, 1240, 120) for z in range(-250, 480, 120)] + [(-2165, 366, 150), (950, -1117, 60), (-3668, -1000, 50), (900, -428, 66), (411, 425, 30), (579, -883, 52), (543, -672, 44), (-3482, -1575, 60), (1178, 29, 60), (1230, -160, 200), (2989, -1018, 24), (-1564, 190, 44), (-3400, -245, 200), (-3420, -410, 235), (-4120, -1000, 410), (-3930, -1340, 340), (-4480, -1560, 340)]


def schonen(R, RL, G, alt, ein, spiegel, info, straßen=6):
    """Das Glätten der Feld- und Radwege darf nichts anfassen, was auf fester Höhe steht oder schon gut war: Wo sich unter Hauswänden, Gleisen, Deckenden oder Wahrzeichen etwas bewegt hat oder eine Straße (Klassen 0 bis straßen) oder deutlich auch ein anderer Weg welliger wurde, gilt dort das alte Gelände, 8 bis 28 m daneben geht es weich über. Bäche und Gräben, die mehr als 5,7 m neben der Achse liegen, behalten ihr Bett"""
    import shapely; from scipy import ndimage
    A = FP.Gelaende.__new__(FP.Gelaende); A.h = alt; halt = np.zeros(alt.shape, bool); zahl = {}
    def dicht(p, ab=2.): p = np.asarray(p, float); l = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(p, axis=0).T))]); t = np.arange(0, l[-1] + ab, ab); return np.stack([np.interp(t, l, p[:, 0]), np.interp(t, l, p[:, 1])], 1)
    def fest(q, ab, was):
        q = q[np.abs(G(*q.T) - A(*q.T)) > ab]; zahl[was] = zahl.get(was, 0) + len(q); i, j = np.round((q[:, 0] - FP.X0) / 4).astype(int), np.round((q[:, 1] - FP.Z0) / 4).astype(int); m = (i >= 0) & (j >= 0) & (i < FP.NX) & (j < FP.NZ); halt[j[m], i[m]] = True
    def weich(): w = np.clip((ndimage.distance_transform_edt(~halt) * 4 - 8) / 20, 0, 1); return w * w * (3 - 2 * w)
    for b, ox, oz, _ in FF.haeuser_laden(ein)[0].values(): p = FP.ring(b["p"], ox, oz, .1); fest(dicht(np.vstack([p, p[:1]])), .06, "Haus")
    for l in RL["lines"]:
        if not l.get("br") and not l.get("tu"): p = np.array(l["p"], float).reshape(-1, 3)[:, [0, 2]]; fest(dicht(p), .02, "Gleis")
    for i, e in enumerate(R["edges"]):
        k = FP.Kante(i, e)
        if k.br: fest(np.array([k.P[0], k.P[-1]]), .03, "Deck")
    j, i = np.nonzero(np.abs(G.h - alt) > .005); q = np.stack([FP.X0 + 4. * i, FP.Z0 + 4. * j], 1)
    for x, z, r in FEST: m = np.hypot(*(q - [x, z]).T) < r; halt[j[m], i[m]] = True; zahl["Ort"] = zahl.get("Ort", 0) + int(m.sum())
    KS = [k for i, e in enumerate(R["edges"]) if e["c"] <= 9 and not e.get("tu") and not (k := FP.Kante(i, e)).br and k.L > 8]; neu = G.h.copy()
    def welle(H, q): y = H(*q.T); return np.abs(y[7:-7] - (y[:-14] + y[14:]) / 2)
    for _ in range(5):
        w = weich(); G.h[:] = alt + (neu - alt) * w; n0 = int(halt.sum())
        for k in KS:
            q, n = k.lage(np.arange(0, k.L, .5)); v = min(k.e["w"] / 4, 1.7); mehr, ab, was = (.02, .07, "Straße") if k.c <= straßen else (.05, .1, "Weg")
            if k.c > straßen and welle(G, q).mean() < .8 * welle(A, q).mean(): continue        # im Ganzen deutlich ruhiger: einzelne Stellen zählen dann nicht
            for o in (-v, 0, v): p = q + n * o; b = welle(G, p); m = b > np.maximum(welle(A, p) + mehr, ab); m.any() and fest(np.concatenate([p[7:-7][m], p[:-14][m], p[14:][m]]), .005, was)
        if int(halt.sum()) == n0: break
    G.h[:] = alt + (neu - alt) * weich(); j, i = np.nonzero(G.h > alt + .02); q = np.stack([FP.X0 + 4. * i, FP.Z0 + 4. * j], 1); w = spiegel(q); m = (w > -50) & (alt[j, i] < w - .02) & (G.h[j, i] > w - .1); j, i, q = j[m], i[m], q[m]
    T = shapely.STRtree([shapely.LineString(e["p"] if isinstance(e["p"][0], list) else np.reshape(e["p"], (-1, 2))) for e in R["edges"] if e["c"] <= 9]); m = np.ones(len(q), bool); m[T.query(shapely.points(q), predicate="dwithin", distance=5.7)[0]] = False; G.h[j[m], i[m]] = alt[j[m], i[m]]; zahl["Bach"] = f"{int(m.sum())} von {len(m)}"; info(f"Geschont: {zahl}, danach {int((np.abs(G.h - alt) > .005).sum())} Knoten anders")


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--nur", default="wege,stege,ufer,haeuser,wellen,nass,bett,gelaende"); ap.add_argument("--probe", action="store_true"); ap.add_argument("--feld", type=float, default=.04, help="Wellen auf Feld- und Radwegen (Klassen 7 und 8) ab so vielen Metern neben der Sehne: auf Deichkronen hebt die Schwalbe sonst bei 50 km/h ständig ab"); ap.add_argument("--netz", default=NETZ); ap.add_argument("--ein", default=FP.STANDARD); ap.add_argument("--funde", help="weitere netz.json früherer Runden, mit Komma"); ap.add_argument("--gelaende", help="terrain.bin, von dem das Gelände ausgeht (sonst das aktuelle)"); ap.add_argument("--vorher", help="terrain.bin vor dem Glätten, für bett (sonst der Stand zu Beginn)"); a = ap.parse_args(); nur = a.nur.split(","); t0 = time.time(); info = lambda *t: print(*t, flush=True)
    stand = lambda: [os.stat(f"{a.ein}/{f}").st_mtime_ns for f in ("roads.json", "terrain.bin", "buildings/index.json")]; erst = stand()
    lade = lambda f: json.load(open(f)); R, RL, W = (lade(f"{a.ein}/{n}.json") for n in ("roads", "rail", "water")); G = FP.Gelaende(a.gelaende or f"{a.ein}/terrain.bin"); F = [q for n in [f"{a.netz}/netz.json", *(a.funde or "").split(",")] if n for q in lade(n)["funde"]]; spiegel = wasser(W); vor = G.h.copy()
    if "wege" in nur: wege(R, lade(f"{a.netz}/wege.json"), info)
    eng = engen(R, G, F, a.ein, info) if "engen" in nur else []
    if "stege" in nur: stege(R, info)
    if "ufer" in nur: ufer(R, G, spiegel, F, info)
    B = haeuser(R, G, a.ein, info) if "haeuser" in nur else {}
    if {"gelaende", "nass", "bett"} & set(nur):
        tot = {k for k, l in FF.knoten(R).items() if len(l) == 1}; O, soll = ([], []) if "gelaende" not in nur else stellen(R, G, [f for f in F if f["art"] != "wasser" or not ({R["edges"][f["kante"]]["a"], R["edges"][f["kante"]]["b"]} & tot and f["kante"] != 6650)], spiegel, info); RB = deiche(R, G, info) if "wellen" in nur else R; O += eng + (wellen(R, G, info) + wellen(RB, G, info, 8, a.feld, 7) if "wellen" in nur else []); O = [o for o in O if FP.X0 + 16 + o[2] < o[0] < -FP.X0 - 16 - o[2] and FP.Z0 + 16 + o[2] < o[1] < FP.Z0 + 4 * (FP.NZ - 1) - 16 - o[2]]; info("Gelände:", len(O), "Stellen,", len(soll), "Proben über Wasser")
        if O: FF.gelaende(RB, G, RL, FF.rohhoehe(), O, info, soll)
        if "nass" in nur and (N := nass(R, G, spiegel, info))[0]: FF.gelaende(R, G, RL, FF.rohhoehe(), N[0], info, N[1])
        if "bett" in nur: bachbett(R, G, FP.Gelaende(a.vorher).h if a.vorher else vor, spiegel, info)
        if "wellen" in nur: schonen(R, RL, G, vor, a.ein, spiegel, info)
        for x, z, y in FF.SCHWELLE: j, i = int((z - FP.Z0) / 4), int((x - FP.X0) / 4); G.h[j, i] = max(G.h[j, i], y)
        info(FF.unter_decks(R, G)); wellen(R, G, info); wellen(R, G, info, 8, a.feld, 7)
    d = np.abs(G.h - vor); info(f"{int((d > .005).sum())} Geländeknoten geändert, höchstens {d.max():.2f} m, {time.time() - t0:.0f} s")
    if a.probe: return
    if stand() != erst: info("Die Daten hat inzwischen jemand geändert (haus_frei.py läuft auch): noch einmal von vorn"); return main()
    for f, d in B.items(): open(f + ".tmp", "w").write(json.dumps(d, ensure_ascii=False, separators=(",", ":"))); os.replace(f + ".tmp", f)
    t = f"{a.ein}/roads.json"; open(t + ".tmp", "w").write(json.dumps(R, ensure_ascii=False, separators=(",", ":"))); os.replace(t + ".tmp", t)
    t = f"{a.ein}/terrain.bin"; np.round(G.h * 100).astype("<i2").tofile(t + ".tmp"); os.replace(t + ".tmp", t)


if __name__ == "__main__": main()
