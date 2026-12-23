// Armbrustschießen auf der Schlosswiese: fünf Runden, der Wind wird jedes Mal frecher, am Ende fällt der Holzvogel. Modelle in lib/armbrust-bau.js.
// Idee: Der Bolzen fliegt dahin, wo das Visier steht, plus Wind. Jede Sekunde die Frage: nah und sicher oder weit und teuer, jetzt oder nach der Böe.
// Spannung: Serie erhöht den Wert, ein Fehlschuss löscht sie; Luft reicht nur ein paar Sekunden. Witz: Käthe (78) trifft ohne Brille alles. Gold = Käthe schlagen.
import * as THREE from 'three';
import { Teilchen, Zahlen, Spur, lager, klemm, misch, weich, plopp, wackel } from '../lib/armbrust-werkzeug.js';
import * as M from '../lib/armbrust-bau.js';
import { anmelden } from '../lib/armbrust-ton.js';

const ORT = { x: -488, z: 10, heading: -1.317 }, AUGE = 1.62, TEMPO = 58, G = 9.81, WINDKRAFT = .95, LADEN = 1.05, LUFT = 3.4, YAW = .385, FOV = 50, FOV_ZIEL = 29;
const RUNDEN = [
  { titel: 'Strohscheiben', unter: 'Zum Warmschießen. Die weiten zählen mehr.', bolzen: 5, zeit: 19, wind: 1.2, boe: .5, blatt: 1 },
  { titel: 'Äpfel auf Scheuchen', unter: 'Nur die Äpfel! Die Scheuchen haben Familie.', bolzen: 5, zeit: 19, wind: 2.4, boe: 1, blatt: .85 },
  { titel: 'Schaukelringe', unter: 'Durchs Loch! Am Umkehrpunkt stehen sie kurz still.', bolzen: 6, zeit: 22, wind: 3.6, boe: 1.6, blatt: .6 },
  { titel: 'Holzgänse auf Reisen', unter: 'Vorhalten. Der goldene Martin zählt 60.', bolzen: 7, zeit: 24, wind: 4.8, boe: 2.4, blatt: 0 },
  { titel: 'Der Vogel', unter: 'Alle auf einen. Wer ihn fällt, holt den Königsschuss.', bolzen: 10, zeit: 32, wind: 6, boe: 3.4, blatt: 0 },
];
const GEGNER = [
  { id: 'kaethe', name: 'Käthe', o: { outfit: 'oma', female: true, seed: 11 }, soll: 640, takt: 3.6, p: .6, lob: ['Die Brille? Brauch ich nich.', 'Nu guck, geht doch.', 'Das war der Wind. Meiner.'], aerger: ['Na warte. Nu komm ich.', 'Anfängerglück.'], rock: true },
  { id: 'tetzlaff', name: 'Dr. Tetzlaff', o: { outfit: 'anzug', seed: 44 }, soll: 500, takt: 4.3, p: .4, lob: ['Mit Premium-Abo trifft man eben.', 'Ich vergebe mir.'], aerger: ['Das fechte ich an.', 'Haben Sie dafür eine Lizenz?'] },
  { id: 'bolle', name: 'Bolle', o: { outfit: 'polizei', seed: 66 }, soll: 345, takt: 5.2, p: .3, lob: ['Hoppla. Getroffen.', 'Und jetzt Bratwurst.'], aerger: ['Sauberer Schuss, muss ich sagen.', 'Ich hab grad gekaut.'] },
];
const DANEBEN = ['Treffer! Leider in der Wiese.', 'Das Schloss meldet: nichts gespürt.', 'Der Grashalm hatte keine Chance.', 'Der Wind lässt grüßen.', 'Den Bolzen findet der Rasenmäher.', 'Da hinten steht keiner. Zum Glück.'];
const TEIL = { krone: [20, 'Krone ab!'], zepter: [18, 'Zepter weg!'], apfel: [18, 'Reichsapfel!'], fluegelL: [16, 'Flügel lahm!'], fluegelR: [16, 'Flügel lahm!'], schwanz: [16, 'Schwanz gerupft!'], kopf: [22, 'Kopflos!'], rumpf: [12, 'Volltreffer!'] };
const VOGEL_LEBEN = 11, KOENIG = 60;
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), E1 = new THREE.Euler(0, 0, 0, 'YXZ'), Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), MI = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, -1);
const zufall = (l) => l[Math.random() * l.length | 0];

// --- Treffer: Strecke a->b im Raum des Ziels. Ergebnis {t, x, y, z} oder null -----------------------------------------
const scheibeT = (a, b, R, z0, cx = 0, cy = 0) => { if (!(a.z > z0 && b.z <= z0)) return null; const t = (a.z - z0) / (a.z - b.z), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, r = Math.hypot(x - cx, y - cy); return r <= R ? { t, x, y, z: z0, r } : null; };
const kugelT = (a, b, r, cx, cy, cz) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, fx = a.x - cx, fy = a.y - cy, fz = a.z - cz, q = dx * dx + dy * dy + dz * dz, h = fx * dx + fy * dy + fz * dz, d = h * h - q * (fx * fx + fy * fy + fz * fz - r * r); if (d < 0) return null; const t = (-h - Math.sqrt(d)) / q; return t >= 0 && t <= 1 ? { t, x: a.x + dx * t, y: a.y + dy * t, z: a.z + dz * t } : null; };
const kastenT = (a, b, cx, cy, cz, hx, hy, hz) => { let t0 = 0, t1 = 1; for (const [p, d, c, h] of [[a.x, b.x - a.x, cx, hx], [a.y, b.y - a.y, cy, hy], [a.z, b.z - a.z, cz, hz]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p - c) > h) return null; continue; } let u = (c - h - p) / d, v = (c + h - p) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) return null; } return { t: t0, x: a.x + (b.x - a.x) * t0, y: a.y + (b.y - a.y) * t0, z: a.z + (b.z - a.z) * t0 }; };

class Schuetzenfest {
  constructor(g) {
    this.g = g; this.ctx = g.ctx; this.k = lager(g); this.B = M.bilder(this.k); anmelden(g.ctx);
    Object.assign(this, { yaw: 0, pitch: .02, by: 0, bp: 0, t: Math.random() * 50, luft: 1, puste: 0, laden: 1, zoom: 0, ruck: 0, ruckV: 0, serie: 0, beste: 0, schuesse: 0, treffer: 0, mitten: 0, wind: 0, windZiel: 0, windZ: 0, weite: 20, bolzen: [], truemmer: [], uhr: [], slow: 0, runde: -1, phase: 'vor', pt: 0, blende: 0, herz: 0, spruchT: 0, taste: 0, tastT: 0, platz: 4, gegner: [], leute: [], schwank: { x: 0, y: 0 } });
    const f = this.feld = g.add(new THREE.Group()); this.y0 = g.y(ORT.x, ORT.z); f.position.set(ORT.x, this.y0, ORT.z); f.rotation.y = ORT.heading; f.updateMatrixWorld(true);
    this.platzBauen(); this.zieleBauen(); this.leuteStellen(); this.waffeBauen(); this.anzeigen();
    this.teile = new Teilchen(f, 420, { material: this.k.stoff({ side: THREE.DoubleSide }) }); this.zahlen = new Zahlen(g); this.spuren = [0, 1, 2].map(() => new Spur(f)); for (const s of this.spuren) this.k.merk(s.material); this.spurI = 0;
  }
  // lokale (Schießbahn-)Koordinaten: x rechts, -z zu den Zielen
  welt(x, z) { const c = Math.cos(ORT.heading), s = Math.sin(ORT.heading); return { x: ORT.x + x * c + z * s, z: ORT.z - x * s + z * c }; }
  h(x, z) { const w = this.welt(x, z); return this.g.y(w.x, w.z) - this.y0; }
  stell(o, x, z, r = 0, dy = 0) { o.position.set(x, this.h(x, z) + dy, z); o.rotation.y = r; this.feld.add(o); return o; }
  nach(sek, f) { this.uhr.push([sek, f]); }

  platzBauen() {
    const { k, B, g } = this; this.stell(M.stand(k), 0, 0); this.wehend = [];
    const wand = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 26 - r; i++) { const x = -15 + (i + r * .5) * 1.19, z = -42 - Math.abs(x) * -.05; wand.push([x, this.h(x, z) + .3 + r * .6, z + (Math.random() - .5) * .08, (Math.random() - .5) * .07]); } this.wandH = 2.6; this.feld.add(M.ballen(k, B, wand));
    const deko = []; for (const [x, z, n] of [[9.5, -4.6, 1], [10.5, -5.2, 2], [-6.6, -7.5, 1], [-6.2, -8.6, 2], [12.8, -20, 1], [-13.4, -22, 2]]) for (let i = 0; i < n; i++) deko.push([x, this.h(x, z) + .31 + i * .61, z, Math.random() * 3]); this.feld.add(M.ballen(k, B, deko));
    this.stell(M.bude(k, B, { a: '#b8322a', b: '#f3ead4', text: 'Käthes Eck', waren: 2 }), 15.5, -15, -1.15); this.stell(M.bude(k, B, { a: '#2f5d8c', b: '#f3ead4', text: 'Dünnbier 1517', waren: 1 }), 17.4, -21.5, -1.25); this.stell(M.bude(k, B, { a: '#3f6f4a', b: '#f3ead4', text: 'Preise', fass: false }), -16.4, -19, 1.2);
    for (const [x, z, a, b] of [[-6.4, -5.5, '#b8322a', '#f3ead4'], [6.9, -9, '#2f5d8c', '#e8b53c'], [-7.2, -24, '#3f6f4a', '#f3ead4'], [9.6, -29, '#b8322a', '#e8b53c'], [-12, -39, '#2f5d8c', '#f3ead4'], [12.4, -39.5, '#3f6f4a', '#e8b53c']]) { const f = M.fahne(k, a, b, 4.6); this.stell(f.gruppe, x, z); this.wehend.push(f); }
    const m = (x, z, y) => [x, this.h(x, z) + y, z], w = M.wimpel(k, [[m(-6.4, -5.5, 4.4), m(-16.4, -17.5, 3.2), .7], [m(6.9, -9, 4.4), m(14.6, -14, 3.3), .6], [m(14.6, -16.5, 3.3), m(9.6, -29, 4.4), .7], [m(-16.4, -20, 3.2), m(-7.2, -24, 4.4), .5], [m(-12, -39, 4.4), m(12.4, -39.5, 4.4), 1.5], [[-1.72, 2.7, -1], [1.72, 2.7, -1], .28]]); this.feld.add(w.gruppe); this.wehend.push(w);
    this.feld.add(M.seil(k, [m(8.2, -8.4, 0), m(9.0, -11.5, 0), m(10.1, -14.8, 0), m(11.6, -18.2, 0)])); this.feld.add(M.seil(k, [m(-7.0, -10.4, 0), m(-7.1, -13.6, 0), m(-7.4, -17, 0)]));
    // Rangliste auf Holz
    const T = this.tafelT = k.bild(512, 512, () => {}), t = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, .06), [0, 1, 2, 3, 4, 5].map((i) => i === 4 ? k.stoff({ map: T }) : k.farbig('#5a3c24'))); t.castShadow = true; const tg = new THREE.Group(), tb = new M_Bau(); tb.zyl(.05, .06, 3.1, '#6e4a2a', -.9, 1.55, -.06).zyl(.05, .06, 3.1, '#6e4a2a', .9, 1.55, -.06); tg.add(tb.netz(k.farben)); t.position.y = 1.95; tg.add(t); this.tafel = this.stell(tg, 10.1, -19.5, -.5);
    // Extras: Glocke und Fass
    const gl = this.glocke = M.glocke(k); this.stell(gl.gruppe, 7.4, -35.5); gl.a = gl.v = 0; const f = new M_Bau(); f.zyl(.32, .32, .85, '#94683c', 0, .62, 0, Math.PI / 2, 0, 0, { n: 16 }); for (const z of [-.3, 0, .3]) f.ring(.325, .02, '#6f767c', 0, .62, z); for (const z of [-.3, .3]) f.box(.7, .3, .08, '#6e4a2a', 0, .15, z); f.zyl(.035, .035, .1, '#d5a63a', 0, .45, .46, Math.PI / 2); this.fass = this.stell(f.netz(k.farben), -5.6, -33.5); this.fassLeck = 0;
    const P = M.podest(k); this.podest = P; this.stell(P.gruppe, 6.3, -6.4, .12); P.gruppe.visible = false;
    this.loop = g.loop('crowd', { vol: .16 });
  }

  zieleBauen() {
    const { k, B } = this, R = this.R = RUNDEN.map((r) => ({ ...r, gruppe: new THREE.Group(), ziele: [], hoch: 0 })); for (const r of R) { r.gruppe.visible = false; this.feld.add(r.gruppe); }
    const setz = (r, o, x, z) => { o.position.set(x, this.h(x, z), z); r.gruppe.add(o); return o; };
    // 1 Strohscheiben
    [[-3.6, -14, 1], [1.2, -21, 2], [6.4, -29, 3]].forEach(([x, z, f]) => { const s = M.scheibe(k, B, `×${f}`); setz(R[0], s.gruppe, x, z); s.gruppe.scale.setScalar(1); R[0].ziele.push({ o: s.scheibe, test: (a, b) => scheibeT(a, b, s.r, .086), hit: (h, bo) => { const q = h.r / s.r / 2, w = q < .085 ? 10 : q < .185 ? 8 : q < .28 ? 6 : q < .375 ? 4 : 2; this.stecke(bo, s.scheibe, .1); this.g.sound('ab-stroh', { pos: this.pw(bo) }); this.stroh(bo, 10); this.werte(bo, w * f, w === 10 ? 'Mitte!' : `${w}er` + (f > 1 ? ` ×${f}` : ''), w === 10); } }); });
    // 2 Scheuchen
    [[-4.1, -12.5, 10], [2.6, -16.5, 15], [-1.6, -21.5, 25], [6.2, -27, 35]].forEach(([x, z, w], i) => { const s = M.scheuche(k, i); setz(R[1], s.gruppe, x, z); s.gruppe.rotation.y = -x * .03; const o = { ...s, w, neu: 0, hutT: 0, ph: i * 1.9, vz: 0, k: 0, kv: 0 }; (R[1].scheuchen ??= []).push(o); s.apfel.userData.y = s.apfel.position.y; s.hut.userData.y = s.hut.position.y;
      R[1].ziele.push({ o: s.kipp, zeigt: () => s.apfel.visible, mitte: s.apfel, test: (a, b) => s.apfel.visible ? kugelT(a, b, .175, 0, 2.1, 0) : null, hit: (h, bo) => { this.g.sound('ab-apfel', { pos: this.pw(bo) }); this.apfelPlatzt(bo.p); s.apfel.visible = false; o.neu = 1.1; o.kv += 1.2; this.werte(bo, w, i > 1 ? 'Kernschuss!' : 'Apfel!', i > 1); bo.v.multiplyScalar(.72); return 'weiter'; } });
      R[1].ziele.push({ o: s.kipp, neben: true, test: (a, b) => !o.hutT ? kastenT(a, b, 0, 1.9, 0, .2, .07, .2) : null, hit: (h, bo) => { o.hutT = .01; o.hv = [(bo.v.x + this.wind) * .05, 3.4, -3.5]; o.hp = [0, 1.84, 0]; if (s.apfel.visible) { s.apfel.visible = false; o.neu = 2.6; this.werfe(s.apfel, k, bo); } this.g.sound('whoosh', { vol: .5 }); this.werte(bo, 3, 'Hut ab!'); return 'weiter'; } });
      R[1].ziele.push({ o: s.kipp, neben: true, test: (a, b) => { const p = kastenT(a, b, 0, 1.1, 0, .24, .38, .16), q = kugelT(a, b, .17, 0, 1.69, 0), r = kastenT(a, b, 0, 1.38, 0, .68, .06, .05); return [p, q, r].filter(Boolean).sort((u, v) => u.t - v.t)[0] ?? null; }, hit: (h, bo) => { this.stecke(bo, s.kipp, .12); this.stroh(bo, 14); this.g.sound('ab-stroh', { pos: this.pw(bo) }); o.kv += 2; this.fehl(bo, zufall(['„Au. Stroh.“', '„Ich hab nur Vögel verscheucht!“', '„Der Apfel ist OBEN.“', '„Vati?“'])); } }); });
    // 3 Schaukelringe
    { const r = R[2], z = -19, bh = 3.9, y = this.h(0, z); setz(r, M.balken(k, 12.6, bh), 0, z); r.ringe = [[-4.5, .56, 1.9, 15], [-1.5, .46, 1.7, 20], [1.7, .38, 2.05, 30], [4.7, .31, 1.6, 45]].map(([x, Ri, L, w], i) => { const o = M.strohring(k, Ri, L, i), pend = new THREE.Group(); pend.position.set(x, y + bh, z); pend.add(o); r.gruppe.add(pend); const s = M_schild(k, String(w)); s.position.set(x, bh + .38, .0); s.position.y += y; s.position.z += z; r.gruppe.add(s); return { o, pend, L, Ri, w, th: (i % 2 ? -1 : 1) * .62, om: 0, ph: 0, pv: 0, amp: .62 - i * .04, d: Ri * .27 }; });
      for (const q of r.ringe) r.ziele.push({ o: q.o, mitteY: -q.L, test: (a, b) => { const h = scheibeT(a, b, q.Ri + q.d + .02, 0, 0, -q.L); if (h) h.loch = h.r < q.Ri - q.d * .8; return h; }, hit: (h, bo) => { if (h.loch) { this.g.sound('ab-ring', { pos: this.pw(bo), rate: 1 + (q.w - 15) / 90 }); this.teile.streue({ x: bo.p.x, y: bo.p.y, z: bo.p.z, n: 18, farben: ['#ffe28a', '#fff6da', '#e2392c'], tempo: 2.2, g: 3, groesse: [.03, .03, .006], leben: .8, ort: q.Ri * .6 }); this.werte(bo, q.w, 'Durchgeflutscht!', q.w >= 30); bo.durch = true; return 'weiter'; } this.stecke(bo, q.o, .14); q.pv -= 2.6; q.om += h.x * 1.1; this.stroh(bo, 16); this.g.sound('ab-stroh', { pos: this.pw(bo) }); this.werte(bo, 5, 'Nur Stroh'); } }); }
    // 4 Gänse
    { const r = R[3], neu = (z, y, n, v, w, art, br) => { setz(r, M.kulisse(k, br, y + .62, art), 0, z + .3); const L = br + 1.2; for (let i = 0; i < n; i++) { const o = M.gans(k, i); o.gruppe.position.set(0, this.h(0, z) + y, z); o.gruppe.rotation.y = v < 0 ? Math.PI : 0; r.gruppe.add(o.gruppe); (r.gaense ??= []).push({ ...o, v, L, x: -L / 2 + (i + .3) * L / n, w, um: 0, umZ: 0, y: o.gruppe.position.y, ph: i }); } }; neu(-17, .3, 5, 2.3, 12, 0, 13.4); neu(-24.5, 1.15, 4, -3.4, 20, 1, 16);
      const o = M.gans(k, 0, true); o.gruppe.position.set(0, this.h(0, -24.5) + 2.35, -24.9); r.gruppe.add(o.gruppe); r.gaense.push({ ...o, v: 6.2, L: 18.4, x: -9.2, w: 60, um: 0, umZ: 0, y: o.gruppe.position.y, ph: 9, martin: true, pause: 3 }); const lat = new M_Bau(); lat.box(18, .06, .06, '#6e4a2a', 0, 0, 0); const la = lat.netz(k.farben); la.position.set(0, o.gruppe.position.y - .05, -24.95); r.gruppe.add(la);
      for (const [x, z, h] of [[-7.3, -16.9, 2.5], [7.3, -16.9, 2.5], [-8.8, -24.6, 4.4], [8.8, -24.6, 4.4]]) setz(r, tuermchen(k, h), x, z + .1);
      for (const q of r.gaense) r.ziele.push({ o: q.kipp, q, zeigt: () => !q.umZ && q.gruppe.visible && Math.abs(q.x) < q.L / 2 - 1.1, mitteY: .7, test: (a, b) => { if (q.umZ || !q.gruppe.visible) return null; const p = kastenT(a, b, 0, .6, 0, .46, .19, .04), s = kastenT(a, b, .36, .97, 0, .15, .26, .04); return p && s ? (p.t < s.t ? p : s) : p ?? s; }, hit: (h, bo) => { q.umZ = 1; this.stecke(bo, q.kipp, .1); this.g.sound('ab-holz', { pos: this.pw(bo) }); this.g.sound(q.martin ? 'honk' : 'quack', { pos: this.pw(bo), vol: .7 }); this.splitter(bo.p, 10, ['#f4efe2', '#8d6239', '#d9cdb0']); if (q.martin) { this.teile.streue({ x: bo.p.x, y: bo.p.y, z: bo.p.z, n: 26, farben: ['#fffdf4', '#f7d45a', '#fff'], tempo: 3, g: 1.6, luft: 1.4, wind: 1.6, groesse: [.09, .12, .003], leben: 1.8 }); q.papierweg = true; } this.werte(bo, q.w, q.martin ? 'Martin!' : 'Gans um!', q.martin, q.martin ? 'Das Papier gibt er trotzdem nicht her.' : null); } }); }
    // 5 Vogel (steht von Anfang an da)
    { const r = R[4], z = -27, x = -1.4, H = 7.6, b = new M_Bau(); b.zyl(.07, .13, H, '#8d6239', 0, H / 2, 0, 0, 0, 0, { fuss: .2 }); for (let i = 0; i < 9; i++) b.ring(.115 - i * .004, .018, i % 2 ? '#f0e4c8' : '#b8322a', 0, .7 + i * .8, 0, Math.PI / 2, 0, 0, { n: 12 }); for (let i = 0; i < 3; i++) { const a = i * 2.09; b.stab([Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3], [0, 2.1, 0], .05, '#6e4a2a'); } const mast = b.netz(k.farben); this.stell(mast, x, z);
      const v = M.holzvogel(k); v.gruppe.position.set(x, this.h(x, z) + H - .1, z); this.feld.add(v.gruppe); this.vogel = { ...v, lz: 0, vz: 0, lx: 0, vx: 0, leben: VOGEL_LEBEN, rest: new Set(Object.keys(v.teile)), da: true };
      for (const [id, t] of Object.entries(v.teile)) this.vogelZiele = [...(this.vogelZiele ?? []), { o: t, id, zeigt: () => this.vogel.rest.has(id), test: (a, b) => { if (!this.vogel.rest.has(id)) return null; const q = t.userData.box; return kastenT(a, b, q[0], q[1], 0, q[2], q[3], .1); }, hit: (h, bo) => this.vogelTreffer(id, bo) }]; r.ziele = this.vogelZiele; }
  }

  leuteStellen() {
    const { g } = this, stell = (o, x, z, r) => { const w = this.welt(x, z), p = g.person(o); p.object3d.position.set(w.x, g.y(w.x, w.z), w.z); p.object3d.rotation.y = ORT.heading + r; const e = { p, x, z, r, ruhe: 'idle', t: 0 }; this.leute.push(e); return e; };
    GEGNER.forEach((d, i) => { const x = -7.9 - i * 1.55, e = stell(d.o, x, -14 + i * .5, 0), a = M.handArmbrust(this.k); this.k.merk(a.geometry); a.scale.setScalar(.95); e.p.hold?.(a, 'right'); if (!a.parent) { a.position.set(x + .16, this.h(x, -14) + 1.25, -14.35 + i * .5); this.feld.add(a); } const s = M.scheibe(this.k, this.B, d.name); this.stell(s.gruppe, x - .15, -30.5 - i * .4); this.gegner.push({ ...d, e, x, scheibe: s, punkte: 0, naechst: 2 + i, offen: 0 }); });
    this.herold = stell({ outfit: 'stadtknecht', seed: 5 }, 11.4, -16.2, .95); this.kind = stell({ outfit: 'kind', seed: 8, height: 1.25 }, 9.7, -12.2, 1.0); this.moench = stell({ outfit: 'moench', seed: 9 }, 10.6, -13.6, 1.05); stell({ outfit: 'magd', female: true, seed: 13 }, 9.4, -10.6, 1.1);
    for (const e of this.leute.slice(3)) e.p.lookAt?.(null);
  }

  waffeBauen() { const w = this.waffe = M.armbrust(this.k); this.g.add(w.gruppe); w.gruppe.visible = false; w.dreh = 0; w.lagX = w.lagY = 0; w.spannT = 1; w.zitter = 0; }

  anzeigen() {
    this.dom = this.g.html(`<div data-a="fern" style="position:absolute;inset:0;background:radial-gradient(circle at 50% 50%,#0000 34%,#1a120a 118%);opacity:0"></div>
      <svg data-a="visier" width="240" height="240" viewBox="-120 -120 240 240" style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(calc(var(--ui,16px) / 16px));overflow:visible;filter:drop-shadow(0 1px 1px #000a)">
        <g fill="none" stroke="#fff8e6" stroke-width="2" stroke-linecap="round"><path data-a="kreuz" d="M-26 0H-9M9 0H26M0 9V26M0 -26V-9"/><circle r="38" stroke-opacity=".28"/><circle data-a="luft" r="38" stroke-width="4" stroke-dasharray="239" transform="rotate(-90)" stroke="#8fd3e8"/><circle data-a="lade" r="17" stroke-width="3" stroke-dasharray="107" transform="rotate(-90)" stroke="#f0c33f"/><path d="M-62 -4V4M-86 -3V3M62 -4V4M86 -3V3" stroke-opacity=".5"/></g><circle r="2.2" fill="#e2392c"/><rect x="-60" y="57" width="120" height="51" rx="9" fill="#0f2f2e" fill-opacity=".6"/><g data-a="pfeile" transform="translate(0 74)"></g><text data-a="ms" y="100" text-anchor="middle" fill="#fff8e6" style="font:800 15px var(--schrift-plakat)"></text></svg>
      <svg data-a="blatt" width="24" height="24" viewBox="-13 -13 26 26" style="position:absolute;left:0;top:0;filter:drop-shadow(0 1px 1px #000a)"><path d="M-9 6C-9 -6 2 -10 10 -9C10 2 4 9 -6 8Z" fill="#8fc24a" stroke="#fff8e6" stroke-width="1.6"/><path d="M-9 9L4 -3" stroke="#fff8e6" stroke-width="1.6" fill="none"/></svg>
      <div class="papier" style="position:absolute;left:1.3em;top:1.3em;min-width:12.5em;padding:.7em 1em .75em"><div class="kapital" style="color:var(--siegel,#b5392b);margin-bottom:.25em">Rangliste</div><div data-a="rang"></div></div>
      <div data-a="bolz" class="platte" style="position:absolute;left:50%;bottom:1.4em;transform:translateX(-50%);display:flex;gap:.45em;padding:.45em .8em"></div>
      <div data-a="duell" class="platte" style="position:absolute;left:50%;top:27%;transform:translateX(-50%);opacity:0;transition:opacity .2s;padding:.4em .9em .55em;font:800 1.1em/1.2 var(--schrift-plakat);text-align:center;min-width:9.5em"><span data-a="duellT">Käthe zielt</span><div style="height:.5em;margin-top:.35em;border-radius:.3em;background:#0007;overflow:hidden"><div data-a="duellB" style="height:100%;background:#ff8a5c"></div></div></div>
      <div data-a="hilfe" class="platte" style="position:absolute;left:50%;bottom:5.2em;transform:translateX(-50%);opacity:0;transition:opacity .4s;padding:.5em .95em;font-weight:600;white-space:nowrap"></div>`, 'font:500 var(--ui,16px)/1.35 var(--schrift-text,sans-serif);color:#fff8e6;');
    this.a = Object.fromEntries([...this.dom.querySelectorAll('[data-a]')].map((e) => [e.dataset.a, e])); this.a.pfeile.innerHTML = [0, 1, 2, 3, 4, 5].map(() => '<path fill="none" stroke="#fff8e6" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>').join(''); this.dom.style.opacity = 0; this.dom.style.transition = 'opacity .35s'; this.rangliste(true);
  }

  // --- Ablauf --------------------------------------------------------------------------------------------------------
  start() { const { g, ctx } = this; this.phase = 'blick'; this.pt = 0; ctx.audio.music?.('festival'); ctx.input.lock?.(); g.listen(ctx.canvas, 'mousedown', () => ctx.input.lock?.()); g.listen(window, 'mousemove', (e) => { if (!ctx.input.locked && !(ctx.input.mouse.buttons & 1)) { this.freiX = (this.freiX ?? 0) + e.movementX; this.freiY = (this.freiY ?? 0) + e.movementY; } }); this.dom.style.opacity = 1; this.naechste(); }
  naechste() {
    this.runde++; const r = this.akt = this.R[this.runde]; if (!r) return this.ehrung(); this.phase = 'ansage'; this.pt = 0; this.zeit = r.zeit; this.rest = r.bolzen; this.rundenPunkte = 0; r.gruppe.visible = true; r.hoch = 0; this.bolzenAnzeige(); this.boeT = 0;
    this.g.hud('runde', { de: 'Runde' }, `${this.runde + 1} / 5`); this.g.hud('time', { de: 'Zeit' }, r.zeit); this.g.hud('points', { de: 'Punkte' }, this.g.points ?? 0);
    this.ctx.ui.banner({ de: r.titel }, { de: r.unter }, { ms: 2100 }); this.g.sound('ab-trommel'); this.nach(.18, () => this.g.sound('ab-trommel')); this.nach(.36, () => this.g.sound('ab-trommel', { rate: 1.2 }));
    if (this.runde < 4) for (const z of r.gruppe.children) this.nach(.25, () => this.teile.streue({ x: z.position.x, y: this.h(z.position.x, z.position.z), z: z.position.z, n: 5, farben: ['#8a6f45', '#6f8a45', '#b79a5c'], tempo: 1.8, streu: .8, groesse: [.05, .03, .05] }));
    for (const q of this.gegner) { q.offen = this.runde < 4 ? Math.max(2, Math.round(r.zeit / q.takt)) : 99; q.anteil = q.soll * [.13, .17, .19, .22, 0][this.runde] / q.offen; q.naechst = 1.6 + Math.random() * 1.6; if (this.brille && q.id === 'kaethe' && this.runde < 4) { const du = this.g.points ?? 0; q.anteil = klemm((du + du / this.runde * .92 - q.punkte) / q.offen, q.anteil, q.anteil * 3.6); } } this.eile = false; this.duell = null; this.rundenSchuesse = 0;
    if (this.runde === 0) { const I = this.ctx.input, L = (a) => { const x = I.label(a); return x?.de ?? x; }; this.hilfe(this.ctx.touch?.on ? 'Finger ziehen: zielen · „Luft anhalten“ gedrückt halten · „Schuss“' : I.lastDevice === 'gamepad' ? `Stick: zielen · ${L('aim')}: Luft anhalten · ${L('fire')}: Schuss` : 'Maus: zielen · Rechtsklick oder Shift: Luft anhalten · Linksklick: Schuss'); } if (this.runde === 1) this.hilfe('Das grüne Blatt zeigt, wohin der Wind den Bolzen trägt'); if (this.runde === 3) this.hilfe('Kein Blatt mehr. Schau auf das rote Band und die Fahnen');
  }
  hilfe(t) { this.a.hilfe.textContent = t; this.a.hilfe.style.opacity = 1; this.hilfeT = 5; }
  rundeAus() {
    if (this.phase !== 'feuer') return; this.phase = 'aus'; this.pt = 0; for (const q of this.gegner) if (q.offen < 90) while (q.offen > 0) this.gegnerPunkte(q, q.anteil * (.6 + Math.random() * .8)), q.offen--;
    const ka = this.gegner[0], brille = this.runde > 0 && this.runde < 4 && !this.brille && (this.g.points ?? 0) - ka.punkte > 40; if (brille) { this.brille = this.runde + 1; ka.p = .85; ka.takt = 2.6; ka.lob = ['Ach. DA steht die Scheibe.', 'Mit Brille ist das ja langweilig.', 'Jetz seh ich sogar die Ringe.']; this.spruchT = 5; this.nach(.5, () => this.sagt(ka.e, 'So. Jetz seh ich dich.', 3)); this.g.sound('chime', { vol: .5 }); }
    if (brille) { this.ctx.ui.banner({ de: 'Käthe setzt die Brille auf' }, { de: `${this.rundenPunkte} Punkte für dich. Das konnte sie so nicht stehen lassen.` }, { ms: 2100 }); this.g.sound('gasp', { vol: .5 }); this.rangliste(true); }
    else if (this.runde < 4) { this.ctx.ui.banner({ de: `${this.rundenPunkte} Punkte` }, { de: this.rundenPunkte ? zufall(['Nächste Runde. Der Wind auch.', 'Nachladen, durchatmen.', 'Die Scheuchen klatschen. Innerlich.']) : 'Das Stroh ist unverletzt.' }, { ms: 1300 }); this.g.sound('bell', { vol: .5 }); } else if (this.vogel.da) this.ctx.ui.banner({ de: 'Der Vogel bleibt oben' }, { de: 'Er nimmt den Pokal selbst mit.' }, { ms: 1800 });
  }

  update(dt) {
    const { ctx, g } = this, real = Math.min(.05, ctx.time.real || dt); this.t += dt; this.pt += dt;
    if (this.slow > 0) { this.slow -= real; ctx.time.scale = this.slow > .12 ? .22 : misch(1, .22, Math.max(0, this.slow / .12)); if (this.slow <= 0) ctx.time.scale = 1; }
    this.uhr = this.uhr.filter((u) => (u[0] -= dt) > 0 || (u[1](), false));
    this.windTreiben(dt); this.zielen(dt, real); this.zieleBewegen(dt); this.fliegen(dt); this.gegnerSpielen(dt); this.leuteBewegen(dt); this.anzeigeFrisch(dt);
    if (this.phase === 'ansage' && this.pt > 1.5) { this.phase = 'feuer'; this.pt = 0; }
    if (this.phase === 'feuer') { this.zeit = Math.max(0, this.zeit - dt); if (this.runde === 4 && this.zeit < 10 && (this.trommelT = (this.trommelT ?? 0) - dt) < 0) { this.trommelT = .28 + this.zeit * .04; g.sound('ab-trommel', { vol: .7 }); } g.hud('time', { de: 'Zeit' }, this.zeit.toFixed(this.zeit < 10 ? 1 : 0)); const luft = this.bolzen.some((b) => b.fliegt && b.von == null); if (!luft && (this.zeit <= 0 || !this.rest && !this.duell && (this.leerT = (this.leerT ?? 0) + dt) > .55 || !this.vogel.da)) { this.leerT = 0; if (this.runde === 4 && this.vogel.da && !this.duell && this.rundenSchuesse) { if (!this.eile) { this.eile = true; this.hilfe('Die anderen räumen auf. Bolle legt dir zwei Bolzen für den letzten Treffer hin'); } } else this.rundeAus(); } }
    else if (this.phase === 'aus') { if (this.runde < 4) { this.akt.hoch = Math.max(0, 1 - Math.max(0, this.pt - (this.brille === this.runde + 1 ? 1.5 : .7)) / .5); if (this.pt > (this.brille === this.runde + 1 ? 2.2 : 1.35)) { this.akt.gruppe.visible = false; this.naechste(); } } else if (this.pt > (this.vogel.da ? 1.6 : 2.7)) this.ehrung(); }
    else if (this.phase === 'ehrung' && this.pt > 5.2) { const p = g.points ?? 0, l = this.sortiert(), i = l.findIndex((x) => x.du), q = this.schuesse ? Math.round(this.treffer / this.schuesse * 100) : 0; g.finish(p, { text: { de: `Platz ${i + 1} von 4, Trefferquote ${q} %. ` + [this.brille ? 'Die Krone steht dir! Käthe sagt, die Brille war beschlagen.' : 'Die Krone steht dir! Bitte bis Montag zurück ins Rathaus.', `Vor dir nur ${l[0].name} (${l[0].punkte}). ${l[0].name === 'Käthe' ? this.brille ? 'Sie musste dafür die Brille aufsetzen.' : 'Ohne Brille.' : ''}`, 'Auf dem Treppchen, mit Stroh im Haar.', 'Der vierte Platz bekommt eine Bratwurst. Also eigentlich gewonnen.'][i] } }); }
    this.teile.update(dt, this.wind * .8, 0);
  }

  windTreiben(dt) {
    const r = this.R[Math.max(0, Math.min(4, this.runde))]; this.boeT -= dt; if (this.boeT <= 0) { this.boeT = 1.6 + Math.random() * 2.2; const vor = this.windZiel; this.windRicht = (this.runde > 1 && Math.random() < .35 ? -1 : 1) * (this.windRicht ?? (Math.random() < .5 ? -1 : 1)); this.windZiel = this.windRicht * (r.wind * (.55 + Math.random() * .45) + (Math.random() < .4 ? r.boe : 0)); if (Math.abs(this.windZiel) - Math.abs(vor) > 2.2) this.g.sound('wind', { vol: .25 + this.runde * .06 }); }
    this.wind += (this.windZiel - this.wind) * Math.min(1, dt * 1.5); this.windJetzt = this.wind + wackel(this.t * 1.7) * r.wind * .1; const z = wackel(this.t * .4, 3) * r.wind * .35; for (const w of this.wehend) w.wehe(this.t, this.windJetzt, z);
    if (Math.random() < dt * (.8 + Math.abs(this.wind) * 2.2)) { const l = -Math.sign(this.wind || 1); this.teile.streue({ x: l * (4 + Math.random() * 9), y: .5 + Math.random() * 3, z: -4 - Math.random() * 22, n: 1, farben: ['#8fae4a', '#c9a23f', '#a8772f', '#dcb964'], tempo: .3, g: .5, luft: .1, wind: 2.6, leben: 3.4, groesse: [.09, .004, .06], drall: 5, boden: .03 }); }
  }

  zielen(dt, real) {
    const { input: I, settings } = this.ctx, akt = ['ansage', 'feuer', 'aus'].includes(this.phase), halt = akt && (I.down('aim') || I.down('sprint')) && this.luft > 0 && !this.erschoepft; let fx = 0, fy = 0;
    if (akt) {
      const pad = I.lastDevice === 'gamepad' && I.gamepad, emp = .0021 * (settings.sens ?? 1) * misch(1, .52, this.zoom) * (pad ? .42 : 1), dx = I.look.x + (this.freiX ?? 0), dy = I.look.y + (this.freiY ?? 0); fx = -dx * emp; fy = -dy * emp * (settings.invertY ? -1 : 1);
      const ax = I.axis('x'), ay = I.axis('y'); this.tastT = ax || ay ? Math.min(1, this.tastT + real * 1.6) : 0; const tv = (.07 + this.tastT * .5) * misch(1, .42, this.zoom) * real; fx -= ax * tv; fy += ay * tv;
      this.yaw = klemm(this.yaw + fx, -YAW, YAW); this.pitch = klemm(this.pitch + fy, -.16, .5);
    } this.freiX = this.freiY = 0;
    if (halt) { if (!this.hielt) this.g.sound('ab-atem', { vol: .5 }); this.luft = Math.max(0, this.luft - real / LUFT); if (this.luft <= 0) { this.erschoepft = 1.5; this.g.sound('ab-aus', { vol: .9 }); } } else { if (this.hielt && this.luft > 0) this.g.sound('ab-aus', { vol: .35 }); this.luft = Math.min(1, this.luft + real / 2.1); } this.hielt = halt; if (this.erschoepft) this.erschoepft = Math.max(0, this.erschoepft - real);
    if (halt && this.luft < .45 && (this.herz -= real) < 0) { this.herz = .55 + this.luft * .8; this.g.sound('ab-herz', { vol: 1 - this.luft }); this.puls = 1; } this.puls = Math.max(0, (this.puls ?? 0) - real * 4);
    this.zoom += ((halt ? 1 : 0) - this.zoom) * Math.min(1, real * 9);
    const muede = this.erschoepft ? 2.3 : 1, st = misch(.0074, .0011 + (1 - this.luft) ** 3 * .0042, this.zoom) * muede * (1 + Math.abs(this.wind) * .05), t = this.t * (1 + (muede - 1) * .8); this.schwank.x = wackel(t * 1.05, 1) * st; this.schwank.y = wackel(t * 1.32, 2) * st * .85 + Math.sin(t * 1.9) * st * .35 * (1 - this.zoom) + this.puls * .0013;
    this.ruckV += (-this.ruck * 190 - this.ruckV * 19) * real; this.ruck += this.ruckV * real; this.by = this.yaw + this.schwank.x; this.bp = this.pitch + this.schwank.y + this.ruck * .03;
    this.waffe.lagX += (klemm(fx * 9, -.05, .05) - this.waffe.lagX) * Math.min(1, real * 10); this.waffe.lagY += (klemm(fy * 9, -.05, .05) - this.waffe.lagY) * Math.min(1, real * 10);
    // Entfernung des anvisierten Ziels: der Schaft hebt den Bolzen passend an
    let best = .14, d = null; if (this.akt && this.phase !== 'ehrung') for (const z of this.akt.ziele) { if (z.neben || z.zeigt && !z.zeigt()) continue; this.mitte(z, C); const e = Math.hypot(C.x, C.y - AUGE, C.z), w = Math.hypot(Math.atan2(-C.x, -C.z) - this.yaw, Math.asin((C.y - AUGE) / e) - this.pitch); if (w < best) { best = w; d = e; } } if (d) this.weite += (d - this.weite) * Math.min(1, real * 9);
    // Laden und Schießen
    if (this.laden < 1) { const v = this.laden; this.laden = Math.min(1, this.laden + dt / LADEN * (this.runde === 4 ? 1.15 : 1)); if (v < .25 && this.laden >= .25 && this.rest) this.g.sound('ab-ratsche', { vol: .55 }); if (this.laden >= 1 && !this.rest) this.laden = .999; }
    if (I.pressed('fire') && !this.ctx.touch?.on || I.pressed('jump')) { this.taste = .22; if (this.phase === 'feuer' && this.rest && this.laden < .78) this.g.sound('ab-leer', { vol: .35 }); } else this.taste = Math.max(0, this.taste - real);
    if (this.taste && this.phase === 'feuer' && this.zeit > 0) { if (this.laden >= 1 && this.rest) { this.taste = 0; this.schuss(); } else if (!this.rest && this.taste > .2) this.g.sound('ab-leer'); }
  }
  mitte(z, v) { const o = z.mitte ?? z.o; v.set(0, z.mitteY ?? 0, 0); if (z.id) v.set(o.userData.box[0], o.userData.box[1], 0); o.localToWorld(v); return this.feld.worldToLocal(v); }
  richtung(v) { return v.set(-Math.sin(this.by) * Math.cos(this.bp), Math.sin(this.bp), -Math.cos(this.by) * Math.cos(this.bp)); }
  /** Anvisierter Punkt, Startpunkt, Flugzeit */
  ballistik() { this.richtung(D); A.set(0, AUGE, 0).addScaledVector(D, this.weite); B.set(.05, AUGE - .1, 0).addScaledVector(D, .75); return A.distanceTo(B) / TEMPO; }

  schuss() {
    const t = this.ballistik(), m = M.bolzenNetz(this.k), b = { mesh: m, p: B.clone(), v: A.clone().sub(B).divideScalar(t), fliegt: true, t: 0, spur: this.spuren[this.spurI = (this.spurI + 1) % 3], runde: this.runde }; b.v.y += .5 * G * t; m.position.copy(b.p); this.feld.add(m); this.bolzen.push(b); b.spur.aktiv = false; b.spur.start(); b.spur.punkt(b.p.x, b.p.y, b.p.z);
    this.rest--; this.schuesse++; this.rundenSchuesse++; this.laden = 0; this.waffe.spannT = 0; this.waffe.zitter = 1; this.ruckV += 7; this.luft = Math.max(.02, this.luft - .06); this.g.sound('ab-schuss', { vol: .72 }); this.ctx.cam.shake?.(.1); this.bolzenAnzeige(); this.a.hilfe.style.opacity = 0;
    this.g.input.gamepad?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90, strongMagnitude: .6, weakMagnitude: .3 }).catch?.(() => {});
  }

  fliegen(dt) {
    let da = false; for (const b of this.bolzen) if (b.fliegt) da = true; if (da) this.feld.updateMatrixWorld(true);
    this.feld.worldToLocal(C.copy(this.ctx.camera.position)); const auge = C.clone(); for (const s of this.spuren) s.update(dt, auge, .0016 * this.ctx.camera.fov / 50);
    for (const b of this.bolzen) {
      if (b.zit > 0) { b.zit -= dt; const a = Math.exp(-(.7 - b.zit) * 8) * .07 * Math.sin((.7 - b.zit) * 95); b.mesh.quaternion.copy(b.q0).multiply(Q1.setFromAxisAngle(A.set(1, .4, 0).normalize(), b.zit > 0 ? a : 0)); }
      if (!b.fliegt) continue; if (b.von != null) { this.gegnerBolzen(b, dt); continue; }
      const n = 3; for (let i = 0; i < n && b.fliegt; i++) { const h = dt / n, a = b.p.clone(); b.v.x += WINDKRAFT * this.windJetzt * h * (b.durch ? .3 : 1); b.v.y -= G * h; b.p.addScaledVector(b.v, h); this.pruefe(b, a); }
      b.t += dt; if (b.fliegt) { b.mesh.position.copy(b.p); b.mesh.quaternion.setFromUnitVectors(Z, D.copy(b.v).normalize()); b.spur.punkt(b.p.x, b.p.y, b.p.z); if (b.t > 3.2) { b.fliegt = false; b.mesh.removeFromParent(); b.spur.aktiv = false; if (!b.gezaehlt) this.fehl(b, 'Fundbüro Schloss'); } } else { b.spur.punkt(b.p.x, b.p.y, b.p.z); b.spur.aktiv = false; }
    }
  }
  pruefe(b, a) {
    let best = null, wer = null; const wa = this.feld.localToWorld(A.copy(a)).clone(), wb = this.feld.localToWorld(B.copy(b.p)).clone(), test = (z) => { if (z.o.visible === false || b.schon?.has(z)) return; MI.copy(z.o.matrixWorld).invert(); const h = z.test(A.copy(wa).applyMatrix4(MI), B.copy(wb).applyMatrix4(MI)); if (h && (!best || h.t < best.t)) { best = h; wer = z; } };
    if (this.akt?.hoch > .8 || this.runde === 4) for (const z of this.akt.ziele) test(z); if (this.runde < 4) for (const z of this.vogelZiele) test(z); for (const z of this.extras ??= this.extraZiele()) test(z);
    // Boden, Strohwand, Welt
    const boden = this.h(b.p.x, b.p.z); if (b.p.y < boden + .02) { const t = klemm((a.y - boden) / (a.y - b.p.y || 1), 0, 1); if (!best || t < best.t) { best = { t }; wer = 'boden'; } }
    const d = D.copy(wb).sub(wa), L = d.length(); if (wer !== 'boden' && a.z < -8) { const r = this.g.world.raycast(wa, d.divideScalar(L), L, { noTerrain: true }); if (r && (!best || r.dist / L < best.t)) { best = { t: r.dist / L }; wer = 'welt'; } }
    if (!best) return; b.p.lerpVectors(a, b.p, best.t);
    if (wer === 'boden') { this.haften(b, .13); this.g.sound('thud', { pos: this.pw(b), vol: .5 }); this.teile.streue({ x: b.p.x, y: boden, z: b.p.z, n: 12, farben: ['#7a6248', '#5d8a3c', '#8c7550'], tempo: 2.4, streu: .5, groesse: [.03, .03, .03], boden }); if (!b.gezaehlt) this.fehl(b); return; }
    if (wer === 'welt') { b.fliegt = false; b.mesh.removeFromParent(); this.g.sound('stone', { pos: this.pw(b) }); if (!b.gezaehlt) this.fehl(b, 'Mauer 1, Bolzen 0'); return; }
    (b.schon ??= new Set()).add(wer); if (wer.hit(best, b) !== 'weiter') b.fliegt = false;
  }
  extraZiele() {
    const l = [], wand = new THREE.Object3D(); this.feld.add(wand); wand.updateMatrixWorld(true); l.push({ o: wand, test: (a, b) => { const z = -41.6; if (!(a.z > z && b.z <= z)) return null; const t = (a.z - z) / (a.z - b.z), x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t; return Math.abs(x) < 15.4 && y < this.h(x, z) + 2.45 ? { t } : null; }, hit: (h, b) => { this.haften(b, .16); this.stroh(b, 12); this.g.sound('ab-stroh', { pos: this.pw(b), vol: .7 }); if (!b.gezaehlt) this.fehl(b); } });
    l.push({ o: this.glocke.glocke, test: (a, b) => kugelT(a, b, .21, 0, -.2, 0), hit: (h, b) => { this.glocke.v += 9; this.g.sound('handbell', { pos: this.pw(b) }); this.g.sound('ab-ring', { pos: this.pw(b) }); this.werte(b, 15, 'Klingeling!', false, 'War Absicht, oder?'); b.v.set(b.v.x * .1 + (Math.random() - .5) * 6, 3, 5); return 'weiter'; } });
    l.push({ o: this.fass, test: (a, b) => kastenT(a, b, 0, .62, 0, .3, .3, .43), hit: (h, b) => { this.haften(b, .12); this.g.sound('ab-holz', { pos: this.pw(b) }); if (!this.fassLeck) { this.fassLeck = 6; this.fassAn = b.p.clone(); this.g.sound('pour', { pos: this.pw(b) }); this.werte(b, 10, 'Angestochen!', false, 'Freibier für die Wiese'); this.sagt(this.gegner[2].e, 'Das schöne Bier!', 2.6); } else this.fehl(b, 'Das Fass ist schon leer'); } });
    for (const q of this.gegner) l.push({ o: q.scheibe.scheibe, test: (a, b) => scheibeT(a, b, q.scheibe.r, .086), hit: (h, b) => { this.stecke(b, q.scheibe.scheibe, .1); this.stroh(b, 8); this.g.sound('ab-stroh', { pos: this.pw(b) }); this.gegnerPunkte(q, 8); this.fehl(b, 'Falsche Scheibe!', `${q.name} sagt danke: +8`); this.sagt(q.e, 'Danke, sehr freundlich!', 2.4); } }); return l;
  }
  pw(b) { return this.feld.localToWorld(new THREE.Vector3().copy(b.p)); }
  haften(b, tief) { b.fliegt = false; D.copy(b.v).normalize(); b.mesh.position.copy(b.p).addScaledVector(D, tief); b.mesh.quaternion.setFromUnitVectors(Z, D); b.q0 = b.mesh.quaternion.clone(); b.zit = .7; }
  stecke(b, o, tief) { this.haften(b, tief); b.mesh.updateMatrixWorld(true); o.attach(b.mesh); b.q0 = b.mesh.quaternion.clone(); }
  stroh(b, n) { this.teile.streue({ x: b.p.x, y: b.p.y, z: b.p.z + .1, n, farben: ['#e6c87b', '#dcb964', '#c69d47', '#f0d995'], tempo: 2.6, richtung: [0, .4, .8], streu: .8, groesse: [.012, .1, .012], luft: 1.6, wind: 1.4, leben: 1.1 }); }
  splitter(p, n, f) { this.teile.streue({ x: p.x, y: p.y, z: p.z + .1, n, farben: f ?? ['#8d6239', '#c79b5e', '#6e4a2a'], tempo: 3.4, richtung: [0, .5, .6], streu: .9, groesse: [.02, .11, .02], leben: 1, drall: 16 }); }
  apfelPlatzt(p) { this.teile.streue({ x: p.x, y: p.y, z: p.z, n: 16, farben: ['#d8362a', '#c8231f', '#fff3d0', '#f7e6b0'], tempo: 3.6, richtung: [0, .5, -.3], streu: 1, groesse: [.05, .05, .045], leben: 1.1, drall: 14 }); this.teile.streue({ x: p.x, y: p.y, z: p.z, n: 22, farben: ['#fff7da', '#f3e2a0'], tempo: 2.6, streu: 1, groesse: [.018, .018, .018], leben: .6 }); }
  werfe(o, k, b) { const m = o.clone(); o.getWorldPosition(m.position); this.feld.worldToLocal(m.position); this.feld.add(m); this.truemmer.push({ o: m, v: new THREE.Vector3(b.v.x * .02 + (Math.random() - .5), 2.2, -.6), w: new THREE.Vector3(3, 1, 4), r: .1, t: 0, kurz: true }); }

  // --- Wertung -------------------------------------------------------------------------------------------------------
  werte(b, basis, wort, gross = false, unter = null) {
    if (!b.gezaehlt) { b.gezaehlt = true; this.serie++; this.treffer++; this.beste = Math.max(this.beste, this.serie); } const f = 1 + Math.min(Math.max(0, this.serie - 1), 5) * .1, n = Math.round(basis * f), g = this.g; g.points = (g.points ?? 0) + n; this.rundenPunkte += n; g.hud('points', { de: 'Punkte' }, g.points); g.hud('serie', { de: 'Serie' }, this.serie > 1 ? `${this.serie} (×${f.toFixed(1).replace('.', ',')})` : null);
    this.zahlen.zeig(this.pw(b), `+${n}`, { farbe: gross ? '#ffd34d' : '#fff8e6', px: gross ? 46 : 32, dauer: gross ? 1.5 : 1.1, unter: unter ? `${wort} ${unter}` : wort }); if (gross) { this.mitten++; this.slow = .42; g.sound('cheer', { vol: .45 }); this.ctx.cam.shake?.(.18); this.jubel(1.8); } else if (basis > 8) { this.jubel(.9, 'clap'); if (this.serie > 2) g.sound('applause', { vol: .2 }); } this.a.kreuz.setAttribute('stroke', '#ffd34d'); this.blitz = .25; this.rangliste();
  }
  fehl(b, wort, unter) { b.gezaehlt = true; if (this.serie > 2) this.g.sound('ooh', { vol: .4 }); this.serie = 0; this.g.hud('serie', { de: 'Serie' }, null); this.zahlen.zeig(this.pw(b), wort ?? 'Daneben', { farbe: '#f1d9b8', px: 19, unter, hub: 34 }); if (this.spruchT <= 0 && Math.random() < .55) { this.spruchT = 7; this.sagt(this.herold, zufall(DANEBEN), 2.6); } }
  jubel(sek, anim = 'cheer') { for (const e of this.leute.slice(3)) this.spiele(e, Math.random() < .3 ? 'clap' : anim, sek + Math.random() * .5); }
  duSpiel(a) { const p = this.ctx.player; if (p.anim) p.anim(a); else p.person?.play?.(a); }
  spiele(e, anim, sek) { e.p.play?.(anim); e.t = sek; }
  sagt(e, text, sek) { e.p.say?.(text, sek); }
  sortiert() { return [{ name: 'Du', du: true, punkte: this.g.points ?? 0 }, ...this.gegner.map((q) => ({ name: q.name, punkte: q.punkte, q }))].sort((a, b) => b.punkte - a.punkte || (a.du ? -1 : 1)); }
  rangliste(still) {
    const l = this.sortiert(), p = l.findIndex((x) => x.du) + 1; if (!still && p < this.platz && this.runde > 0) { this.g.sound('notify', { vol: .6 }); const u = l[p]?.q; if (u && this.spruchT <= 0) { this.spruchT = 5; this.sagt(u.e, zufall(u.aerger), 2.4); } } this.platz = p;
    this.a.rang.innerHTML = l.map((x, i) => `<div style="display:flex;justify-content:space-between;gap:1.2em;padding:.16em .5em;margin:0 -.5em;font:${x.du ? 800 : 600} 1.02em/1.35 var(--schrift-plakat);${x.du ? 'background:var(--siegel);color:#fff3e0' : 'color:var(--tinte)'}"><span>${i + 1}. ${x.name}${x.q?.id === 'kaethe' && this.brille ? ' <svg width="26" height="12" viewBox="0 0 26 12" style="vertical-align:-.05em"><g fill="#8fd3e855" stroke="currentColor" stroke-width="2"><circle cx="7" cy="6" r="4.8"/><circle cx="19" cy="6" r="4.8"/></g></svg>' : ''}</span><span style="font-variant-numeric:tabular-nums">${x.punkte}</span></div>`).join('');
    this.tafelT.zeichne((x, W, H) => { x.fillStyle = '#2f3a34'; x.fillRect(0, 0, W, H); x.strokeStyle = '#8d6239'; x.lineWidth = 26; x.strokeRect(0, 0, W, H); x.fillStyle = '#f3ead4'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 58px Georgia, serif'; x.fillText('Schützenfest', W / 2, 84); x.fillRect(80, 124, W - 160, 4); l.forEach((q, i) => { x.fillStyle = q.du ? '#ffd34d' : '#f3ead4'; x.font = '700 50px Georgia, serif'; x.textAlign = 'left'; x.fillText(`${i + 1}. ${q.name}`, 48, 190 + i * 78, 300); x.textAlign = 'right'; x.fillText(q.punkte, W - 48, 190 + i * 78); }); });
  }
  bolzenAnzeige() { const n = this.akt?.bolzen ?? 0; this.a.bolz.innerHTML = Array.from({ length: n }, (_, i) => `<svg width="11" height="34" viewBox="0 0 11 34" style="opacity:${i < this.rest ? 1 : .22}"><path d="M5.5 0L8 7H3Z" fill="#cfd5d9"/><path d="M4.6 7H6.4V24H4.6Z" fill="#d9ad6d"/><path d="M4.6 22L1 27V33L4.6 29ZM6.4 22L10 27V33L6.4 29Z" fill="#e2392c"/></svg>`).join(''); }

  // --- Ziele bewegen -------------------------------------------------------------------------------------------------
  zieleBewegen(dt) {
    const r = this.akt, t = this.t, w = this.windJetzt; if (r && this.phase !== 'aus' && r.hoch < 1) r.hoch = Math.min(1, r.hoch + dt / .55); if (r && this.runde < 4) r.gruppe.position.y = -3.6 * (1 - (this.phase === 'aus' ? weich(r.hoch) : plopp(r.hoch)));
    if (this.runde === 1) for (const s of r.scheuchen) { s.kv += (-s.k * 26 - s.kv * 2.4) * dt; s.k += s.kv * dt; s.kipp.rotation.z = -Math.sin(t * 1.1 + s.ph) * .045 - w * .012; s.kipp.rotation.x = -s.k * .12; if (s.neu > 0 && (s.neu -= dt) <= 0 && !s.hutT) { s.apfel.visible = true; s.fall = 0; } else if (s.neu <= 0 && !s.apfel.visible && !s.hutT) { s.apfel.visible = true; s.fall = 0; } if (s.fall < 1) { s.fall = Math.min(1, s.fall + dt * 3); s.apfel.position.y = s.apfel.userData.y + (1 - plopp(s.fall)) * .5; }
      if (s.hutT) { s.hutT += dt; if (s.hutT < 1.5) { s.hv[1] -= 6 * dt; s.hv[0] += w * dt * .8; for (let i = 0; i < 3; i++) s.hp[i] += s.hv[i] * dt; s.hut.position.set(s.hp[0], Math.max(.05, s.hp[1]), s.hp[2]); s.hut.rotation.set(s.hutT * 4, s.hutT * 9, 0); } else { const k = weich((s.hutT - 1.5) / .5); s.hut.position.lerp(A.set(0, s.hut.userData.y, 0), k); s.hut.rotation.set(0, 0, 0); if (k >= 1) { s.hut.position.set(0, s.hut.userData.y, 0); s.hutT = 0; } } } }
    if (this.runde === 2) for (const q of r.ringe) { const e = .5 * q.om * q.om + G / q.L * (1 - Math.cos(q.th)), soll = G / q.L * (1 - Math.cos(q.amp)); q.om += (-G / q.L * Math.sin(q.th) + w * .03 * Math.cos(q.th)) * dt + q.om * klemm((soll - e) * .25, -.5, .5) * dt; q.th += q.om * dt; q.pv += (-q.ph * G / q.L * 1.6 - q.pv * 1.5) * dt; q.ph += q.pv * dt; q.pend.rotation.set(-q.ph * .35, 0, q.th); }
    if (this.runde === 3) for (const q of r.gaense) { if (q.pause > 0) { q.pause -= dt; q.gruppe.visible = false; if (q.pause <= 0) { q.gruppe.visible = true; this.g.sound('honk', { vol: .8 }); } else continue; } q.x += q.v * dt * (q.martin ? 1 : 1 + Math.min(.35, (this.akt.zeit - this.zeit) * .018)); const h = q.L / 2; if (Math.abs(q.x) > h) { q.x = -Math.sign(q.v) * h; q.umZ = 0; q.um = 0; for (const c of [...q.kipp.children]) if (c !== q.kipp.children[0]) c.removeFromParent(); if (q.martin) { q.v *= -1; q.x = -Math.sign(q.v) * h; q.gruppe.rotation.y = q.v < 0 ? Math.PI : 0; q.pause = 2.6 + Math.random() * 2; } } q.um += (q.umZ - q.um) * Math.min(1, dt * 11); q.gruppe.position.x = q.x; q.gruppe.position.y = q.y + Math.abs(Math.sin(t * (q.martin ? 9 : 5) + q.ph)) * .09; q.kipp.rotation.x = -q.um * 1.5 * (q.v < 0 ? -1 : 1); q.kipp.rotation.z = Math.sin(t * 5 + q.ph) * .05; }
    // Vogel wiegt sich immer
    const v = this.vogel; if (v.da) { v.vz += (-v.lz * 30 - v.vz * 1.5 - w * .22 - wackel(t * 2.3, 5) * Math.abs(w) * .25) * dt; v.lz += v.vz * dt; v.vx += (-v.lx * 34 - v.vx * 1.9) * dt; v.lx += v.vx * dt; v.gruppe.rotation.set(v.lx, 0, v.lz); if (v.leben <= 3) v.gruppe.rotation.z += Math.sin(t * 17) * .015 * (4 - v.leben); }
    const gl = this.glocke; gl.v += (-gl.a * 60 - gl.v * 1.4 + w * .3) * dt; gl.a += gl.v * dt; gl.glocke.rotation.x = gl.a * .12;
    if (this.fassLeck > 0) { this.fassLeck -= dt; const p = this.fassAn, k = Math.min(1, this.fassLeck / 3); this.teile.streue({ x: p.x, y: p.y, z: p.z + .05, n: 2, farben: ['#e8a93a', '#f6d67a', '#fffaf0'], tempo: 2.2 * k + .4, richtung: [0, .25, 1], streu: .1, groesse: [.03, .03, .03], leben: .7, drall: 0 }); }
    for (const d of this.truemmer) { if (d.ruht) { if (d.kurz && (d.t += dt) > 4) { d.o.visible = false; } continue; } d.v.y -= G * dt; d.o.position.addScaledVector(d.v, dt); d.o.rotation.x += d.w.x * dt; d.o.rotation.y += d.w.y * dt; d.o.rotation.z += d.w.z * dt; const y = this.h(d.o.position.x, d.o.position.z) + d.r; if (d.o.position.y < y) { d.o.position.y = y; if (d.v.y < -2.5 && !d.kurz) { this.g.sound('wood', { vol: .7, pos: this.feld.localToWorld(A.copy(d.o.position)).clone() }); this.teile.streue({ x: d.o.position.x, y, z: d.o.position.z, n: 8, farben: ['#7a6248', '#5d8a3c'], tempo: 1.8, groesse: [.03, .03, .03] }); } d.v.y *= -.32; d.v.x *= .6; d.v.z *= .6; d.w.multiplyScalar(.55); if (Math.abs(d.v.y) < .5) { d.ruht = true; } } }
  }

  vogelTreffer(id, b, wer = null) {
    const v = this.vogel, t = v.teile[id], p = b?.p ?? this.feld.worldToLocal(t.getWorldPosition(new THREE.Vector3())); v.vx -= 1.1; v.vz += (p.x - v.gruppe.position.x) * -.5; if (b) this.stecke(b, t, .1); this.g.sound('ab-holz', { pos: this.feld.localToWorld(A.copy(p)).clone() });
    if (this.runde < 4) { this.fehl(b, 'Geduld!', 'Der Vogel ist der Nachtisch.'); return; }
    v.leben--; const [w, wort] = TEIL[id], letzter = v.leben <= 0; this.splitter(p, 16, ['#2e2a2b', '#8d6239', '#e2ac34', '#c79b5e']);
    if (!letzter && id !== 'rumpf') { this.g.sound('ab-knacks', { pos: this.feld.localToWorld(A.copy(p)).clone() }); this.abfallen(id, p); if (id === 'kopf' && v.rest.has('krone')) this.abfallen('krone', p); }
    if (letzter) { this.koenig(b, wer); return; } if (wer) this.gegnerPunkte(wer, w); else this.werte(b, w, wort, w >= 20); if (v.leben === 3) { this.ctx.ui.banner({ de: 'Er wackelt!' }, { de: 'Noch drei Treffer bis zum Königsschuss.' }, { ms: 1400 }); this.g.sound('snare'); this.g.sound('gasp', { vol: .5 }); } else if (v.leben === 1) this.stechen();
  }
  /** Der letzte Treffer gehört dir oder Käthe. Sie zielt sichtbar, danach schießt sie; du hast mindestens zwei Bolzen. */
  stechen() {
    this.eile = false; this.duellZahl = 0; this.duell = { voll: 4.4 }; this.zeit = Math.max(this.zeit, 12); if (this.rest < 2) { this.rest = 2; this.bolzenAnzeige(); } for (const q of this.gegner) { q.naechst = q.id === 'kaethe' ? 4.4 : 99; q.zielt = false; } this.ctx.ui.banner({ de: 'Letzter Treffer!' }, { de: 'Du oder Käthe. Sie zielt schon.' }, { ms: 1300 }); this.g.sound('snare'); this.g.sound('ooh', { vol: .4 }); this.spruchT = 3; this.sagt(this.gegner[0].e, this.brille ? 'Der hat ja ’n Gesicht!' : 'Finger weg, das is meiner.', 2.6);
  }
  abfallen(id, p) { const v = this.vogel, t = v.teile[id]; if (!v.rest.has(id)) return; v.rest.delete(id); this.feld.attach(t); this.truemmer.push({ o: t, v: new THREE.Vector3((t.position.x - v.gruppe.position.x) * 1.6 + this.wind * .2, 1.8 + Math.random(), -1.2 + Math.random() * 2), w: new THREE.Vector3((Math.random() - .5) * 6, (Math.random() - .5) * 4, (Math.random() - .5) * 9), r: .14, t: 0 }); }
  koenig(b, wer) {
    const v = this.vogel; v.da = false; this.duell = null; this.eile = false; this.slow = 1.5; this.schau = 1; this.g.sound('ab-knacks'); this.g.sound('crash', { vol: .5 }); for (const id of [...v.rest]) if (id !== 'rumpf') this.abfallen(id); v.rest.delete('rumpf'); this.feld.attach(v.teile.rumpf); this.truemmer.push({ o: v.teile.rumpf, v: new THREE.Vector3(this.wind * .1, 2.6, .6), w: new THREE.Vector3(1.2, .6, 2.6), r: .3, t: 0 });
    if (wer) { this.gegnerPunkte(wer, KOENIG); this.sagt(wer.e, wer.lob[0], 3); this.ctx.ui.banner({ de: `${wer.name} holt den Vogel!` }, { de: 'Vor deiner Nase. Mit Ansage.' }, { ms: 2200 }); this.g.sound('ooh'); this.koenigVon = wer.name; } else { this.koenigDu = true; this.werte(b, KOENIG, '', true); this.ctx.ui.banner({ de: 'Königsschuss!' }, { de: this.duellZahl > 1 ? 'Käthe hatte schon den Finger am Abzug.' : 'Der Vogel ist gefallen. Das warst du.' }, { ms: 2400 }); this.g.sound('fanfare', { vol: .8 }); this.g.sound('crowd', { vol: .6 }); this.slow = 1.5; }
    this.jubel(4); this.konfetti(120);
  }
  konfetti(n) { for (let i = 0; i < 6; i++) this.teile.streue({ x: -5 + i * 2, y: 2.5, z: -9 - Math.random() * 6, n: n / 6, farben: ['#e2392c', '#e8b53c', '#3f6f4a', '#2f5d8c', '#f3ead4'], tempo: 5.5, richtung: [0, 1, 0], streu: .5, g: 2.4, luft: 1.1, wind: .7, leben: 3.6, groesse: [.07, .1, .004], drall: 9, boden: .02 }); }

  // --- Mitschützen ---------------------------------------------------------------------------------------------------
  gegnerPunkte(q, n) { q.punkte += Math.round(n); this.rangT ??= .3; }
  gegnerSpielen(dt) {
    if (this.rangT != null && (this.rangT -= dt) < 0) { this.rangT = null; this.rangliste(); } if (this.phase !== 'feuer') return;
    for (const q of this.gegner) {
      if (this.duell && q.id !== 'kaethe') continue; if (this.eile && q.naechst > 1.1) q.naechst = .3 + Math.random() * .8;
      if ((q.naechst -= dt) > 0) { if (q.naechst < .8 && !q.zielt) { q.zielt = true; q.e.p.play?.('aim'); } continue; } if (q.offen <= 0) continue; q.zielt = false; q.offen--; q.naechst = q.takt * (.8 + Math.random() * .5) * (this.runde === 4 ? 1.5 : 1); if (this.duell) q.naechst = this.duell.voll = 3.3; q.e.t = .35; const m = M.bolzenNetz(this.k, '#2f5d8c'), b = { mesh: m, von: q, duell: !!this.duell, fliegt: true, t: 0, a: new THREE.Vector3(q.x + .1, this.h(q.x, q.e.z) + 1.42, q.e.z - .7) }; this.feld.add(m); this.bolzen.push(b); this.g.sound('ab-schuss', { vol: .3, pos: q.e.p.object3d.position });
      if (this.runde === 4) { const l = [...this.vogel.rest], tr = this.duell ? !this.rest || Math.random() < .4 + .2 * this.duellZahl++ : this.eile || Math.random() < q.p; b.teil = tr && zufall(l.filter((x) => x !== 'rumpf').length ? l.filter((x) => x !== 'rumpf') : l); if (b.teil) this.mitte(this.vogelZiele.find((z) => z.id === b.teil), b.z = new THREE.Vector3()); else b.z = new THREE.Vector3(this.vogel.gruppe.position.x + (Math.random() - .5) * 5, this.vogel.gruppe.position.y + 2.4, -27).sub(b.a).multiplyScalar(1.7).add(b.a); }
      else { const g = q.anteil * (.5 + Math.random()), r = klemm(.42 - g / q.anteil * .26, .02, .46), w = Math.random() * 7; b.punkte = g; const s = q.scheibe.gruppe.position; b.z = new THREE.Vector3(s.x + Math.cos(w) * r, s.y + 1.35 + Math.sin(w) * r, s.z + .09); } b.T = b.a.distanceTo(b.z) / TEMPO;
    }
  }
  gegnerBolzen(b, dt) {
    b.t += dt; const u = Math.min(1, b.t / b.T); A.lerpVectors(b.a, b.z, u); A.y += Math.sin(u * Math.PI) * .25 * b.T; D.copy(A).sub(b.mesh.position); if (D.lengthSq() > 1e-5) b.mesh.quaternion.setFromUnitVectors(Z, D.normalize()); b.mesh.position.copy(A); if (u < 1) return; b.fliegt = false; const q = b.von; b.p = b.z.clone(); b.v = b.z.clone().sub(b.a);
    if (this.runde === 4 || b.teil !== undefined) { if (b.teil && this.vogel.da && this.vogel.rest.has(b.teil) && this.runde === 4 && b.duell === !!this.duell) { this.feld.updateMatrixWorld(true); this.vogelTreffer(b.teil, b, q); this.zahlen.zeig(this.pw(b), q.name, { farbe: '#a9cdf0', px: 20 }); if (this.spruchT <= 0) { this.spruchT = 5; this.sagt(q.e, zufall(q.lob), 2.4); } } else { b.mesh.removeFromParent(); if (b.duell && this.duell) { this.spruchT = 3; this.sagt(q.e, zufall(['Das war der Wind. Meiner.', 'Nich gucken. Zählt nich.', 'Der hat sich geduckt!']), 2.4); this.g.sound('gasp', { vol: .5 }); } } return; }
    this.haften(b, .1); this.gegnerPunkte(q, b.punkte); this.g.sound('ab-stroh', { vol: .25, pos: this.pw(b) }); if (b.punkte > q.anteil * 1.35) { this.spiele(q.e, 'cheer', 1.2); if (this.spruchT <= 0) { this.spruchT = 6; this.sagt(q.e, zufall(q.lob), 2.4); } }
  }
  leuteBewegen(dt) { this.spruchT -= dt; for (const e of this.leute) { if (e.t > 0 && (e.t -= dt) <= 0) e.p.play?.(e.ruhe); e.p.update?.(dt); } }

  // --- Siegerehrung --------------------------------------------------------------------------------------------------
  ehrung() {
    if (this.phase === 'ehrung') return; this.phase = 'ehrung'; this.pt = 0; this.dom.style.opacity = 0; this.ctx.time.scale = 1; this.slow = 0; this.waffe.gruppe.visible = false; this.podest.gruppe.visible = true; for (const q of this.gegner) q.punkte = Math.round(q.punkte); this.rangliste(true);
    const l = this.sortiert(), pl = this.podest.gruppe.position, r = this.podest.gruppe.rotation.y, xs = [0, -1.05, 1.05, 2.3], hs = [...this.podest.hoehen.map((h) => h + .025), 0]; l.forEach((x, i) => { const X = pl.x + Math.cos(r) * xs[i], Zz = pl.z - Math.sin(r) * xs[i], w = this.welt(X, Zz), y = i < 3 ? this.y0 + pl.y + hs[i] : this.g.y(w.x, w.z); if (x.du) { this.ctx.player.teleport(w.x, w.z, ORT.heading + r + Math.PI, y); this.ctx.player.setVisible?.(true); this.duSpiel(i < 3 ? 'cheer' : 'clap'); } else { const o = x.q.e.p.object3d; o.position.set(w.x, y, w.z); o.rotation.y = ORT.heading + r + Math.PI; x.q.e.t = 0; x.q.e.p.hold?.(null); x.q.e.p.play?.(i === 0 ? 'cheer' : i === 3 ? 'wave' : 'clap'); } if (i === 0) { const b = new M_Bau(); b.zyl(.12, .105, .07, '#e2ac34', 0, 0, 0, 0, 0, 0, { n: 14, offen: true }); for (let j = 0; j < 7; j++) { const a = j / 7 * 6.28; b.zyl(0, .03, .1, '#e2ac34', Math.sin(a) * .112, .08, Math.cos(a) * .112, 0, 0, 0, { n: 5 }); } const kr = b.netz(this.k.stoffKrone ??= this.k.stoff({ vertexColors: true, metalness: .5, roughness: .35, side: THREE.DoubleSide })); kr.userData.y = y - this.y0 + 1.735; kr.position.set(X, kr.userData.y + 1.4, Zz); this.feld.add(kr); this.krone = kr; } });
    this.g.sound(l[0].du ? 'fanfare' : 'applause'); this.g.sound('cheer', { vol: .6 }); this.ctx.ui.banner({ de: l[0].du ? 'Die Krone gehört dir!' : `Platz ${this.platz}` }, { de: l[0].du ? 'Ganz Wittenberg verbeugt sich. Bolle nur halb, wegen der Wurst.' : `${l[0].name} gewinnt mit ${l[0].punkte} Punkten.` }, { ms: 3000 }); for (let i = 0; i < 3; i++) this.nach(i * .8, () => { for (const x of [-1.8, 1.8]) this.teile.streue({ x: pl.x + x, y: .4, z: pl.z - .6, n: 34, farben: ['#e2392c', '#e8b53c', '#3f6f4a', '#2f5d8c', '#f3ead4'], tempo: 6, richtung: [-x * .12, 1, .1], streu: .3, g: 4, luft: .9, wind: .4, leben: 2.8, groesse: [.05, .07, .004], drall: 9 }); }); this.sagt(this.gegner[2].e, 'Gibt’s jetzt Wurst?', 3);
  }

  anzeigeFrisch(dt) {
    if (this.hilfeT > 0 && (this.hilfeT -= dt) <= 0) this.a.hilfe.style.opacity = 0; if (this.blitz > 0 && (this.blitz -= dt) <= 0) this.a.kreuz.setAttribute('stroke', '#fff8e6'); this.a.luft.style.strokeDashoffset = 239 * (1 - this.luft); this.a.luft.setAttribute('stroke', this.erschoepft ? '#e2392c' : this.luft < .4 ? '#f0a23f' : '#8fd3e8'); this.a.luft.style.opacity = this.luft < .995 ? 1 : 0; this.a.lade.style.strokeDashoffset = 107 * (1 - this.laden); this.a.lade.style.opacity = this.laden < 1 && this.rest ? 1 : 0; this.a.fern.style.opacity = this.zoom * .75;
    { const D = this.duell && this.phase === 'feuer', q = this.gegner[0]; this.a.duell.style.opacity = D ? 1 : 0; if (D) { const u = klemm(q.naechst / this.duell.voll, 0, 1); this.a.duellB.style.width = u * 100 + '%'; this.a.duellB.style.background = u < .3 ? '#e2392c' : '#ffb347'; if (u < .45 && (this.klopfT = (this.klopfT ?? 0) - dt) < 0) { this.klopfT = .16 + u * .5; this.g.sound('ab-herz', { vol: .9 }); } } }
    const w = this.windJetzt, n = Math.min(6, Math.round(Math.abs(w) / 1.15)), s = Math.sign(w) || 1; [...this.a.pfeile.children].forEach((p, i) => { const x = s * (i * 11 - (n - 1) * 5.5); p.setAttribute('d', `M${x - s * 3} -6L${x + s * 3} 0L${x - s * 3} 6`); p.style.opacity = i < n ? 1 : 0; p.setAttribute('stroke', n > 4 ? '#ff8a5c' : n > 2 ? '#ffd34d' : '#fff8e6'); }); this.a.ms.textContent = `Wind ${Math.abs(w).toFixed(0)} m/s`;
  }

  // --- Kamera (läuft in late, auch vor dem Start) --------------------------------------------------------------------
  kamera(cam, dt) {
    const real = Math.min(.05, this.ctx.time.real || .016), W = this.waffe; this.kt = (this.kt ?? 0) + real; let fov = FOV;
    if (this.phase === 'vor') { const u = this.kt * .12; A.set(3.6 - Math.sin(u) * 1.1, 2.55, 4.3 - Math.sin(u * .7) * .5); B.set(-1.2, 3.3, -17); this.feld.localToWorld(A); this.feld.localToWorld(B); cam.position.copy(A); cam.lookAt(B); fov = 52; }
    else if (this.phase === 'ehrung') { const u = weich(this.pt / 5), p = this.podest.gruppe.position; A.set(p.x + misch(-2.4, -.4, u), p.y + misch(1.2, 1.75, u), p.z + misch(3.6, 5.4, u)); B.set(p.x + .35, p.y + misch(1.55, 2.0, u), p.z); this.feld.localToWorld(A); this.feld.localToWorld(B); cam.position.copy(A); cam.lookAt(B); fov = 48;  if (this.krone) { this.krone.rotation.y += real; this.krone.position.y = this.krone.userData.y + (1 - plopp((this.pt - .5) / .7)) * 1.4 + Math.sin(this.kt * 2.4) * .012; } }
    else {
      this.blende = Math.min(1, this.blende + real / .75); const u = weich(this.blende); E1.set(this.bp, ORT.heading + this.by, wackel(this.t * .7, 4) * .004 * (1 - this.zoom)); Q1.setFromEuler(E1); A.set(0, AUGE + Math.sin(this.t * 1.9) * .003, 0); this.feld.localToWorld(A);
      if (this.schau && this.phase === 'aus') { this.schau = Math.min(2, this.schau + real * 1.6); const v = this.vogel.teile.rumpf; v.getWorldPosition(B); MI.lookAt(A, B, C.set(0, 1, 0)); Q2.setFromRotationMatrix(MI); this.schauQ ??= Q1.clone(); this.schauQ.slerp(Q2, Math.min(1, real * 7)); Q1.copy(this.schauQ); fov = misch(FOV, 24, weich(this.schau - 1)); } else fov = misch(FOV, FOV_ZIEL, this.zoom);
      if (u < 1) { cam.position.lerp(A, u * u); cam.quaternion.slerp(Q1, u); fov = misch(52, fov, u); } else { cam.position.copy(A); cam.quaternion.copy(Q1); }
      if (u > .35) this.ctx.player.setVisible?.(false); W.gruppe.visible = u > .6 && !(this.schau && this.phase === 'aus');
      // Waffe folgt der Kamera mit etwas Trägheit
      W.zitter = Math.max(0, W.zitter - real * 5); const la = this.laden, ein = la < .2 ? la / .2 : la > .8 ? (1 - la) / .2 : 1, senk = la < 1 && this.rest ? weich(ein) : la < 1 ? weich(la * 4) * .55 : 0; W.spannT = la < .3 ? 0 : la < .78 ? weich((la - .3) / .48) : 1; if (!this.rest && la < 1) W.spannT = 0; W.spann(W.spannT, Math.sin(this.kt * 160) * W.zitter * .02); W.bolzen.visible = la >= .86 && this.rest > 0; W.wehe(this.kt, this.windJetzt ?? 0);
      A.set(misch(.055, .012, this.zoom) - W.lagX * .5, misch(-.155, -.128, this.zoom) - W.lagY * .5 - senk * .1 - (1 - weich((u - .6) / .4)) * .4 + this.schwank.y * 1.2, misch(-.5, -.42, this.zoom) + Math.max(0, -this.ruck) * .1 + Math.max(0, this.ruck) * .16 + senk * .05).applyQuaternion(cam.quaternion); W.gruppe.position.copy(cam.position).add(A); E1.set(senk * -.42 + misch(.055, .035, this.zoom) + W.lagY * .9 + this.ruck * .1, misch(.075, .0, this.zoom) + W.lagX * .9 + senk * .28, senk * .3 - W.lagX * 1.2); W.gruppe.quaternion.copy(cam.quaternion).multiply(Q2.setFromEuler(E1)); W.gruppe.scale.set(1, 1, misch(1, .85, this.zoom));
    }
    if (Math.abs(cam.fov - fov) > .01) { cam.fov = fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(true); this.zahlen?.update(real, cam);
    // Blatt: wohin der Wind trägt
    const bl = this.akt?.blatt && ['ansage', 'feuer'].includes(this.phase) ? this.akt.blatt : 0; this.blattA = (this.blattA ?? 0) + (bl - (this.blattA ?? 0)) * Math.min(1, real * 5); this.a.blatt.style.opacity = this.blattA * (this.blattNah ?? 1); if (this.blattA > .01) { const t = this.ballistik(); this.blattX = (this.blattX ?? 0) + (.5 * WINDKRAFT * (this.windJetzt ?? 0) * t * t - (this.blattX ?? 0)) * Math.min(1, real * 6); A.x += this.blattX; this.feld.localToWorld(A).project(cam); this.blattNah = klemm(Math.hypot(A.x * innerWidth, A.y * innerHeight) / 2 / 22, .4, 1); this.a.blatt.style.transform = `translate(${(A.x * .5 + .5) * innerWidth - 12}px,${(-A.y * .5 + .5) * innerHeight - 12}px) rotate(${Math.sin(this.kt * 5) * 12}deg)`; }
  }
}
import { Bau as M_Bau } from '../lib/armbrust-werkzeug.js';
const M_schild = (k, t) => M.schild(k, t, { w: .86, h: .48, px: 220, grund: '#a3342b' });
function tuermchen(k, h) { const b = new M_Bau(); b.box(1.15, h, .5, '#d9c8a2', 0, h / 2, .1, 0, 0, 0, { fuss: .15 }); b.box(1.25, .12, .6, '#b9a77f', 0, h - .1, .1); b.box(.3, .5, .03, '#3a2c22', 0, h - .7, .36); b.zyl(0, .85, .95, '#a34a35', 0, h + .45, .1, 0, Math.PI / 4, 0, { n: 4 }); b.kugel(.07, '#e2ac34', 0, h + .96, .1); for (let i = 0; i < Math.floor(h / .45); i++) b.box(.2, .1, .02, '#c4b188', (i % 2 ? .28 : -.3), .3 + i * .45, .36); return b.netz(k.farben); }

export default {
  id: 'armbrust', cat: 'geschick', name: { de: 'Armbrustschießen' }, desc: { de: 'Schützenfest auf der Schlosswiese. Fünf Runden, der Wind wird jedes Mal frecher, und Käthe (78) schießt ohne Brille besser als du mit.' },
  touch: [['jump', 'Schuss'], ['sprint', 'Luft anhalten']],
  how: [{ keys: 'Maus', de: 'Zielen (oder WASD, Stick)' }, { keys: 'Rechte Maustaste / Shift', de: 'Luft anhalten: ruhige Hand, aber nur kurz' }, { keys: 'Linke Maustaste / Leertaste', de: 'Schießen' }, { keys: 'Wind', de: 'Gegenhalten! Rotes Band und Fahnen verraten ihn' }],
  place: ORT, radius: 3, score: { unit: { de: 'Punkte' }, better: 'high', medals: [240, 400, 510] }, hour: 17.5, weather: 'clear',
  async load(g) { g.s.fov = g.ctx.camera.fov; g.s.f = new Schuetzenfest(g); g.camera((c, dt) => g.s.f.kamera(c, dt)); },
  start(g) { g.s.f.start(); }, update(g, dt) { g.s.f.update(dt); },
  stop(g) { const { ctx } = g; ctx.time.scale = 1; ctx.audio.music?.(null); ctx.player.setVisible?.(true); if (ctx.player.anim) ctx.player.anim('idle'); else ctx.player.person?.play?.('idle'); ctx.input.unlock?.(); ctx.camera.fov = g.s.fov ?? 60; ctx.camera.updateProjectionMatrix(); g.s.f = null; },
};
