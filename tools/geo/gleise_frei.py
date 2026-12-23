"""Nacharbeit nach terrain.py und rail.py, damit kein ebenerdiges Gleis im Boden steckt. Aufruf: python tools/geo/gleise_frei.py
1. Echte Buckel (über 0,9 m, Messfehler im DGM unter Brücken) werden bis 5 m neben dem Gleis abgetragen, Widerlager (über 3 m) bleiben stehen.
2. Kleine Abweichungen (Gelände wurde an den Elbpegel angepasst) gleicht das Gleis aus: Schienenoberkante mindestens 0,3 m über Gelände.
An Bahnübergängen (Straßen der Klassen 0 bis 6) gilt das nicht: Dort hebt fahrbahn_frei.py das Gelände bis 6 cm unter die Schiene, solche Punkte lässt dieses Programm in Ruhe."""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fahrbahn_frei import gleiskreuzungen

D = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'data')
T = np.fromfile(f'{D}/terrain.bin', '<i2').reshape(1921, 2561).astype(int)
R = json.load(open(f'{D}/rail.json'))
UE = np.array([q for _, _, q, _ in gleiskreuzungen(json.load(open(f'{D}/roads.json')), R)]).reshape(-1, 2)


def h(x, z):
    u, v = min(max((x + 5120) / 4, 0), 2559.999), min(max((z + 4096) / 4, 0), 1919.999)
    i, j = int(u), int(v)
    a, b = u - i, v - j
    return ((T[j, i] * (1 - a) + T[j, i + 1] * a) * (1 - b) + (T[j + 1, i] * (1 - a) + T[j + 1, i + 1] * a) * b) / 100


def punkte():
    for l in R['lines']:
        if l.get('br') or l.get('halle') or l.get('tu'):
            continue
        p = np.array(l['p'], float).reshape(-1, 3)
        for q, r in zip(p[:-1], p[1:]):
            for t in np.linspace(0, 1, max(2, int(np.hypot(*(r - q)[[0, 2]]) / 2) + 1)):
                yield q + (r - q) * t


neu, buckel = T.copy(), [q for q in punkte() if .9 < h(q[0], q[2]) - q[1] < 3]
for bx, _, bz in buckel[::4]:  # rund um jeden Buckel alle Gleispunkte im Umkreis von 25 m freilegen
    for x, y, z in (q for q in punkte() if abs(q[0] - bx) < 25 and abs(q[2] - bz) < 25 and h(q[0], q[2]) > q[1] - .2):
        for j in range(int((z + 4096) / 4) - 1, int((z + 4096) / 4) + 3):
            for i in range(int((x + 5120) / 4) - 1, int((x + 5120) / 4) + 3):
                if np.hypot(i * 4 - 5120 - x, j * 4 - 4096 - z) <= 5 and T[j, i] / 100 - y < 3:
                    neu[j, i] = min(neu[j, i], round((y - .4) * 100))
d = T - neu
print('Gelände: Knoten abgetragen', (d > 0).sum(), 'höchstens', d.max() / 100, 'm')
T = neu
n, m = 0, 0
for l in R['lines']:
    if l.get('br') or l.get('halle') or l.get('tu'):
        continue
    for k in range(0, len(l['p']), 3):
        x, y, z = l['p'][k:k + 3]
        s = h(x, z) + .3 - y
        if len(UE) and np.hypot(UE[:, 0] - x, UE[:, 1] - z).min() < 14:
            continue
        if 0 < s < 1.3:
            l['p'][k + 1] = round(y + s, 2)
            n, m = n + 1, max(m, s)
print('Gleise: Punkte angehoben', n, 'höchstens', round(m, 2), 'm')
r = [h(q[0], q[2]) - q[1] for q in punkte()]
print('danach: Gleispunkte unter Gelände', sum(v > 0 for v in r), 'von', len(r), 'größter Wert', round(max(r), 2))
T.astype('<i2').tofile(f'{D}/terrain.bin')
json.dump(R, open(f'{D}/rail.json', 'w'), ensure_ascii=False, separators=(',', ':'))
