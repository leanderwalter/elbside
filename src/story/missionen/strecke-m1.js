// Fahrlinie der Mission „Reife Leistung“: Schlosskirche bis Hundertwasserschule. Eine Zahl s (gefahrene Meter ab Start) gilt für alle Teile der Mission.
// Gerechnet und mit echter Schwalbenphysik abgefahren (Protokoll: .shots/mission/r3-route.txt), Punkte [x, z, x, z, …] in Weltmetern.
//
// LINIE.L                      Länge in m
// LINIE.teile.markt            { von, bis } in m: schlossstr markt gasse passage kloster versteck zurueck buerger luther scholl stern linden schiller schule
// LINIE.an(s, seit = 0)        { x, z, h }   Punkt der Linie, seit > 0 = rechts davon (m), h = Blickrichtung (0 = Norden, + = links herum)
// LINIE.suche(x, z, sAlt, f)   { s, seit, d }   Lage neben der Linie, sucht nur sAlt - f … sAlt + f (Vorgabe f = 60); ohne sAlt überall. seit > 0 = rechts, d = Abstand
const TEILE = {
  schlossstr: [-383.2, -21.2, -373.1, -18.4, -363.1, -15, -346.5, -8.9, -338, -6.2, -332.3, -4.7, -326.4, -3.6, -319, -2.4, -308.5, -0.8, -301.1, 0.2, -293.6, 1, -281.6, 1.4, -266.6, 1.2, -245.6, 0, -235.1, -0.3, -220.1, 0, -206.6, 0.7, -173.7, 2.9, -142.3, 5.7, -118.5, 8.2, -94.7, 11.4],
  markt: [-91.6, 11.6, -90, 11.6, -73.5, 14, -66, 14.9, -61.5, 15.3, -58.3, 15.1, -56.8, 14.7, -55.6, 14, -54.8, 12.9, -53.7, 10.3, -52.9, 9.1, -51, 7.1, -48.7, 5.6, -47.4, 5.1, -45.8, 4.8, -38, 4, -27.1, 5.5, -20, 6.1, -9.5, 7.4, -1.6, 7.5, 0, 7.7, 7.4, 10.2, 14.6, 11.7, 22.6, 13.9, 23.8, 13.7, 24.8, 12.9, 26.5, 10.4],
  gasse: [27.5, 7.5, 27.8, 4.5, 27.9, 0, 25.4, -32.5, 24.3, -41.4, 22.4, -50.1, 21.5, -56.4, 21.8, -59.5, 22.9, -62.4, 23.7, -63.6, 24.7, -64.6, 27.1, -66.1, 29.2, -67.8, 30.1, -69, 31.4, -71.6, 31.9, -73.1],
  passage: [32.1, -74.6, 31.1, -117, 29.8, -140, 29.5, -155.7, 26.6, -209.1, 25.5, -225.1, 25.8, -229.4, 26.6, -232.2, 27.2, -233.5, 28, -234.5],
  kloster: [29, -235.1, 31.8, -235.8, 37.5, -236.6, 49.2, -237.5, 54.9, -238.3, 57.7, -239.7, 60.3, -241.3, 61.5, -242.3, 62.5, -243.3, 63.2, -244.6, 63.6, -246, 66.2, -259.5, 67.1, -267, 67.4, -268.5, 67.9, -269.8, 68.7, -271.1, 71.8, -274.6, 74.2, -276.5],
  versteck: [75.6, -276.9, 113, -277, 116, -276.7, 117.4, -276.2, 118.9, -275.6, 124.5, -272.7, 127.1, -271, 138, -260.9, 144, -254.1],
  zurueck: [149, -249, 144, -254.1, 138, -260.9, 127.1, -271, 124.5, -272.7, 120.3, -274.9],
  buerger: [114.7, -277.3, 112.3, -278.4, 111.4, -279.4, 109, -283, 108, -284.2, 95.4, -297, 93.2, -299, 88.4, -302.9, 85.6, -306.2, 84.4, -310, 85.1, -316.6, 86.1, -319.4, 88.5, -324.9, 93.8, -335.7, 109.7, -366.3, 133.5, -413.1, 154.6, -452.9, 161.8, -466, 165.8, -472.4, 169.2, -477.3, 175.9, -485.3],
  luther: [177.3, -487.3, 177.9, -487.7, 178.7, -487.3, 179.6, -486.5, 190.8, -474.4, 204.3, -460.3, 228.6, -435.8, 248.5, -415.4, 277.7, -385.2, 319.1, -341.8, 338.1, -322.6, 356.7, -305.1, 378.8, -284.9, 388.6, -275.6, 391.9, -272.6],
  scholl: [394.4, -271, 397, -269.7, 398.3, -269.4, 399.3, -269.5, 400.1, -270.2, 401.6, -274.2, 411, -302.7, 415.5, -315.4, 418.2, -322.4, 420.6, -327.9, 422.8, -331.8, 424.6, -334.1, 426.8, -336, 430.8, -338, 436.4, -340.2, 446.3, -343.6, 460.6, -348.1, 609.7, -394, 651.4, -406.5, 661.6, -409.2, 668.9, -410.7, 674.8, -411.2, 683.8, -410.7, 685.2, -410.8, 688, -411.5, 689.1, -412.1, 689.9, -413.1, 690.6, -414.6, 691.1, -416.6, 691, -419.2, 690, -423.5],
  stern: [688, -430.1, 687.1, -437.1, 685.5, -468.5, 683.5, -515, 681.9, -546.4, 680.5, -580.9, 677, -648.3, 668.9, -823.6, 667.5, -850.6, 666.5, -865.6, 663, -910.4],
  linden: [656.9, -980.8, 656.7, -984, 656.8, -985.6, 657.5, -990, 659.4, -993.9, 661.2, -996.3, 663.3, -998.3, 664.5, -999.1, 665.8, -999.8, 667.2, -1000.2, 671.5, -1001.1, 674.5, -1001.3],
  schiller: [689.9, -1001.2, 711, -1003.5, 720, -1004.1, 739.5, -1004.8, 767.9, -1005.4, 809.9, -1006.6, 823.4, -1007.3, 829.4, -1007.8, 838.3, -1008.9, 853.1, -1011.7, 858.9, -1013.1, 873.3, -1017.2, 944.7, -1040.3, 947.5, -1041.3],
  schule: [949.9, -1042.9, 951, -1043.8, 954, -1047, 954.9, -1048.2, 956.5, -1051, 957.5, -1054, 957.6, -1055.5, 957, -1060],
};
export class Linie {
  constructor(teile) {
    this.x = []; this.z = []; this.l = []; this.teile = {}; let vor = null;
    for (const [n, p] of Object.entries(teile)) { const von = this.x.length; for (let i = 0; i < p.length; i += 2) { const k = this.x.length; this.x.push(p[i]); this.z.push(p[i + 1]); this.l.push(k ? this.l[k - 1] + Math.hypot(p[i] - this.x[k - 1], p[i + 1] - this.z[k - 1]) : 0); } this.teile[n] = { von: this.l[von], bis: 0 }; if (vor) this.teile[vor].bis = this.l[von]; vor = n; }
    this.L = this.l.at(-1); this.teile[vor].bis = this.L;
  }
  _stueck(s) { const l = this.l; let a = 0, b = l.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (l[m] <= s) a = m; else b = m - 1; } return a; }
  _punkt(s) { s = Math.max(0, Math.min(this.L, s)); const i = this._stueck(s), k = (s - this.l[i]) / (this.l[i + 1] - this.l[i] || 1); return [this.x[i] + (this.x[i + 1] - this.x[i]) * k, this.z[i] + (this.z[i + 1] - this.z[i]) * k]; }
  an(s, seit = 0) { const [x, z] = this._punkt(s), [ax, az] = this._punkt(s - 1.5), [bx, bz] = this._punkt(s + 1.5), h = Math.atan2(-(bx - ax), -(bz - az)); return { x: x + Math.cos(h) * seit, z: z - Math.sin(h) * seit, h }; }
  suche(x, z, sAlt = null, f = 60) {
    const i0 = sAlt == null ? 0 : this._stueck(Math.max(0, sAlt - f)), i1 = sAlt == null ? this.l.length - 2 : this._stueck(Math.min(this.L, sAlt + f)); let b = null;
    for (let i = i0; i <= i1; i++) { const ax = this.x[i], az = this.z[i], ux = this.x[i + 1] - ax, uz = this.z[i + 1] - az, q = ux * ux + uz * uz || 1, k = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / q)), px = x - ax - ux * k, pz = z - az - uz * k, d = Math.hypot(px, pz); if (!b || d < b.d - 1e-6) b = { s: this.l[i] + Math.sqrt(q) * k, d, seit: (px * -uz + pz * ux) >= 0 ? d : -d }; }
    return b;
  }
}
export const LINIE = new Linie(TEILE);
