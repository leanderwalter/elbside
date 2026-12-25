// Die Schwalbe: wichtigstes Fahrzeug des Spiels. Fahrphysik, Fahrer und Sozius, Kickstart, Gänge, Licht, Blinker, Klang, Wölkchen, Stürze, Stilpunkte.
// Angemeldet als 'schwalbe' und (dieselbe Definition) 'moped'; gewinnt unabhängig von der Ladereihenfolge gegen die Fassung aus bikes.js.
//
// v = vehicles.spawn('schwalbe', x, z, heading, {color, tuning, zubehoer: {korb, windschild, fuchsschwanz, fahne}})
//   v.starten(sofort)            Kickstart (0,6 s); sofort = Motor läuft schon („Freie Stadt“). v.motorAn
//   v.pillion(person | null)     Sozius auf- und absteigen lassen (die Figur gehört dem Rufer, v.sozius)
//   v.setTuning(0..3)            Serie 80, dann 88, 97, 110 km/h
//   v.setZubehoer(name, an)      'korb' | 'windschild' | 'fuchsschwanz' | 'fahne' | 'lichterkette' | 'geweih' | 'geschenke'; auch {name: an, …}; v.zubehoer
//   v.setColor(hex | [hex, hex]) Lack (und Zweitfarbe)
//   v.km                         Kilometerstand (setzbar)
//   v.cam                        {dist, height, look, fov, firstPerson: {pos, look}} für die Kamera (lokal, Meter, Bogenmaß, Grad)
//   v.stil                       laufendes Kunststück {art, punkte, wert} | null, für die Anzeige
//   v.lichtModus 'auto'|'an'|'aus' (Taste L), v.blink -1|1|2|0|null (null = von selbst)
//   v.traeger                    Punkt auf dem Gepäckträger (lokal), für Martin den Schwan und Pakete (an v.object3d hängen oder v.gepaeck = true: der Träger klappt hoch)
//   v.auto = true                Spielerfahrzeug wird von außen gesteuert (v.controls), z. B. in Proben und Filmszenen
// Ereignisse: 'schwalbe:stil' {art, punkte, wert, einheit, v}  art: knapp | schraeglage | sprung | drift | hinterrad | fluss
//             'schwalbe:start' {v}, 'schwalbe:sturz' {v, k, art}, 'schwalbe:sattel' {v} (nach dem Sturz wieder oben, in der Stadt erst nach dem Aufsteigen), 'schwalbe:gang' {v, gang}
//             dazu wie alle Zweiräder: 'bike:trick', 'bike:sturz', 'vehicle:horn', 'vehicle:crash'
//
// Fahrphysik: Längs-, Quer- und Gierbewegung am Boden; Schräglage führt, Kurve folgt; Aufbau hochkant als zwei gefederte Massen (vorn, hinten) über
// der Radhülle. Daraus kommen Nicken, Bordstein, Treppe, Sprung und Hinterrad von selbst.
import * as THREE from 'three';
import { Zweirad, TYPEN, wolke, klemm, misch, glatt, dreh, zuf, aus, PI } from './bikes.js';
import { baueSchwalbe, farbeVon, MASSE, FARBEN as LACKE } from './schwalbe-modell.js';
import { G } from './physics.js';
import { Drift } from './drift.js';
import { ANIM } from '../life/people-anim.js';
import { B } from '../life/people-rig.js';

const { sin, cos, abs, max, min, hypot, sign, exp, atan, atan2, asin, sqrt } = Math, V3 = THREE.Vector3, A = new V3(), C = new V3(), Q = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ');
/** weiches Folgen: Anteil, der in dt bei Zeitkonstante tau überbrückt wird */
const zu = (dt, tau) => 1 - exp(-dt / tau);

// ---------------------------------------------------------------- Werte
/** Farben des Spiels: Name -> [Lack, Sitzbank] (aus dem Modell) */
export const FARBEN = Object.fromEntries(LACKE.map((f) => [f.name.de, [f.lack, f.sitz]]));
/** Stufen der Werkstatt: P Leistung je kg, cd Luft, a0 Anzug, v Spitze (m/s) */
export const TUNING = [
  { name: { de: 'Serie' }, P: 32.4, cd: .0026, a0: 3.75, v: 22.22 }, { name: { de: 'Fein eingestellt' }, P: 40.4, cd: .0025, a0: 4.1, v: 24.44 },
  { name: { de: 'Großer Vergaser' }, P: 51, cd: .0024, a0: 4.6, v: 26.94 }, { name: { de: 'Fragt lieber nicht' }, P: 70.4, cd: .0023, a0: 5.4, v: 30.56 },
];
const GAENGE = [.235, .44, .69, 1.03]; // Höchsttempo je Gang, Anteil der Spitze
const DROOP = .045, HUB = .095, HUELLE = [[0, 0], [.09, .0153], [-.09, .0153], [.18, .0677], [-.18, .0677]]; // Ausfedern, Federweg, Radhülle [Abstand, Abzug] für 27 cm Radhalbmesser
const DEF = {
  ...TYPEN.moped, ...MASSE, name: { de: 'Schwalbe' }, mass: 155, com: [.45, 0], cr: .05, R: 1.95, neig: 43, bv: 6.9, mu: 1.1, wob: .5, lw: 10.5, umf: 7.5, fall: 12, stand: .015, farben: Object.values(FARBEN), pose: 'schwalbe', price: 1450,
};
const EYE = [0, 1.48, .54]; // Ich-Ansicht: etwas hinter dem Kopf, damit Lenker, Tacho und Spiegel im Bild sind
const STAUB = { gravel: '#b9ab90', ballast: '#a59d90', grass: '#a59b72', meadow: '#a1986f', field: '#9a7f5c', forest: '#7d6b50', sand: '#dccb9e', park: '#ada386', garden: '#a59b72', pitch: '#a59b72', cobble: '#b0aaa0' };
const SPRUCH = [{ de: 'Nur ein Kratzer. An mir, zum Glück.' }, { de: 'Sie wollte sich kurz hinlegen.' }, { de: 'Käthe darf das nie erfahren.' }, { de: 'Das Blech hält. Und ich so halbwegs.' }, { de: 'Zwei Räder, zwei Beine. Passt.' }, { de: 'Auch Schwalben landen mal unsanft.' }, { de: 'Einmal Asphalt, bitte. Danke.' }];
const NASS = [{ de: 'Eine Schwalbe ist kein Eisvogel.' }, { de: 'Zweitakter, kein Taucher.' }, { de: 'Schwimmen kann sie nicht. Fliegen kaum.' }];

// ---------------------------------------------------------------- Haltung von Fahrer und Sozius
// ctl: len Lenkwinkel (+ links), neig Schräglage (+ links), duck 0..1, fL/fR Fuß am Boden 0..1, kick 0..1 (Verlauf), heb Aufrichten (m), nick Oberkörper vor/zurück, blick (+ links), ruettel
const HQ = new THREE.Quaternion(), HU = new THREE.Quaternion(), HM = new THREE.Matrix4(), HX = new V3(), HY = new V3(), HZ = new V3(), HA = new V3();
/** Hand um den Lenkergriff legen: Handrücken oben, Daumen innen, Finger nach vorn; dreh = Gasgriff. Punkt x, y, z = Mitte des Griffs */
function greif(R, s, x, y, z, len, ra, dreh_, px, py, pz) {
  HY.set(0, .5 - dreh_, .87).normalize(); HZ.set(s, 0, 0); HX.crossVectors(HY, HZ); HQ.setFromAxisAngle(HA.set(0, cos(ra), sin(ra)), len); HX.applyQuaternion(HQ); HY.applyQuaternion(HQ); HZ.applyQuaternion(HQ); // Achsen des Handknochens im Figurenraum
  HA.set(0, 0, 0).addScaledVector(HX, -s * .024).addScaledVector(HY, -.066).addScaledVector(HZ, -.004); R.arm(s, s * (x - HA.x), y - HA.y, z - HA.z, px, py, pz, .8, -1);
  const u = s > 0 ? B.laR : B.laL, h = (s > 0 ? B.haR : B.haL) * 4, q = R.P.q; R._fk(u); HU.fromArray(R.mq, u * 4).invert(); HQ.setFromRotationMatrix(HM.makeBasis(HX, HY, HZ)); HU.multiply(HQ); q[h] = HU.x; q[h + 1] = HU.y; q[h + 2] = HU.z; q[h + 3] = HU.w; R.hand(s, .8);
}
ANIM.schwalbe ??= { loop: 6, seat: .83, f(R, t, c) {
  const o = c.o, k = c.ctl, y = o.seat ?? .83, len = k.len ?? 0, ng = k.neig ?? 0, d = k.duck ?? 0, fL = k.fL ?? 0, fR = k.fR ?? 0, heb = k.heb ?? 0, n = k.nick ?? 0, bl = k.blick ?? 0, r = k.ruettel ?? 0, K = k.kick ?? 0, at = sin(t * 1.7) * .006, tr = sin(K * PI);
  R.hips(-ng * .05 - fL * .035 + fR * .035 + tr * .02, y + .095 - .92 + heb + r * .4 - (fL + fR) * .01 + tr * .05, d * .1 + max(0, n) * .04, -.11 - d * .66 - n * .5, 0, ng * -.1);
  R.rot(B.spine, -.05 - d * .3 - n * .25, bl * .08, -ng * .12); R.rot(B.chest, -.03 - d * .1 - n * .1 + at, bl * .15 + len * .12, -ng * .1); R.rot(B.neck, .03 + d * .4 + n * .25, bl * .3, -ng * .15); R.rot(B.head, .06 + d * .5 + n * .3 - r * 2, bl * .45, -ng * .3);
  const px = o.pegX ?? .19, py = o.pegY ?? .275, pz = o.pegZ ?? -.28, boden = (x) => x * Math.tan(ng); // Boden im geneigten Fahrzeug
  for (const s of [1, -1]) {
    const f = s > 0 ? fR : fL, w = f * f * (3 - 2 * f), hub = sin(f * PI) * .05; let x = px + (.33 - px) * w, Y = py + (max(-.03, s * -boden(.33)) - py) * w + hub, z = pz + (-.02 - pz) * w, p = -.05 - w * .12, a = .12 + .1 * w;
    if (s < 0 && K > 0) { const h = K < .35 ? K / .35 : 1, tritt = glatt(.35, .7, K), weg = glatt(.8, 1, K); x = misch(x, .2, h * (1 - weg)); Y = misch(Y, misch(.46, .14, tritt), h * (1 - weg)); z = misch(z, misch(.02, .1, tritt), h * (1 - weg)); p = misch(p, -.25, h * (1 - weg)); }
    R.foot(s, x, Y, z, p, a, .3 + w * .25 - d * .22);
    const bx = o.barX ?? .32, cl = cos(len), sl = sin(len), ra = o.rake ?? 0, lz = o.lenkZ ?? -.62, dz = (o.barZ ?? -.51) - lz, hx = s * bx * cl + dz * cos(ra) * sl, hz = lz - s * bx * sl * cos(ra) + dz * cl, hy = s * bx * sl * sin(ra); // Griff dreht mit dem Lenker um die schräge Achse
greif(R, s, hx, (o.barY ?? 1.03) + hy, hz, len, ra, s > 0 ? (k.gas ?? 0) * .4 : 0, .85 - d * .3, -.75 - d * .3, .45);
  }
  R.face(.5 + (k.freude ?? 0) * .5, (k.freude ?? 0) * .3 + max(0, -heb) * 2, .1 + (k.freude ?? 0) * .4, 0, d * .35);
} };
// Sozius: Hände locker an den Hüften des Fahrers (fest = 0) bis fest umklammert (1); wink hebt einen Arm
ANIM.sozius ??= { loop: 7, seat: .86, f(R, t, c) {
  const o = c.o, k = c.ctl, y = o.seat ?? .86, f = klemm(k.fest ?? 0, 0, 1), ng = k.neig ?? 0, r = k.ruettel ?? 0, bl = k.blick ?? sin(t * .43) * .5 * (1 - f), w = k.wink ?? 0, z = -(o.vor ?? .34);
  R.hips(-ng * .03, y + .095 - .92 + (k.heb ?? 0) + r * .5, 0, -.05 - f * .2, 0, ng * -.08); R.rot(B.spine, -.05 - f * .12, 0, -ng * .1); R.rot(B.chest, -.02 - f * .08 + sin(t * 1.5) * .008, bl * .2, -ng * .1); R.rot(B.neck, .04 + f * .12, bl * .35, -ng * .1); R.rot(B.head, .05 + f * .1, bl * .5, -ng * .25);
  for (const s of [1, -1]) {
    R.foot(s, o.pegX ?? .2, o.pegY ?? .3, o.pegZ ?? -.24, -.08, .2, .55);
    if (w > .01 && s < 0) { const q = sin(t * 9) * .05; R.arm(s, misch(.17, .36 + q, w), misch(y + .26, y + .92, w), misch(z + .04, -.08, w), .8, -.8, .2, -.6 * w, -1); R.hand(s, .3 * (1 - w)); continue; }
    R.arm(s, misch(.185, .06, f), misch(y + .2, y + .3, f), z + misch(.06, -.15, f), 1, -.5, .5, .3, -1); R.wrist(s, .1, 0, .3 + f * .5); R.hand(s, .45 + f * .3);
  }
  R.face(.6, f * .35, f * .7, 0, 0);
} };

let NR = 0;

export class Schwalbe extends Zweirad {
  constructor(ctx, type, def, o = {}) {
    const f = farbeVon(o.color ?? LACKE[NR++ * 5 % LACKE.length].id); super(ctx, 'moped', def, { ...o, color: [f.lack, f.sitz] }); this.type = 'schwalbe'; this.name = def.name; this.object3d.name = 'fahrzeug:schwalbe';
    this.lichtModus = 'auto'; this.blink = null; this.km = o.km ?? 0; this.auto = !!o.auto; this.traeger = new V3(...def.traeger); this.sozius = null; this.stil = null; this.setTuning(o.tuning ?? 0); this.zubehoer = {}; this.setZubehoer(o.zubehoer ?? {});
    this.cam = { dist: 4.3, height: 1.28, look: .17, fov: 60, firstPerson: { pos: new V3(...EYE), look: new V3(0, 1.02, -1.6), fov: 76 } }; this.eye = this.cam.firstPerson.pos; this.camRange = 4.3; this.camY = 1.28; this.camPitch = .17;
    this.motorAn = false; this.kickT = -1; this.dreh = 0; this.nK = this.object3d.children.length;
  }
  // --- Öffentliche Handgriffe ---
  setTuning(n) { this.tuning = klemm(n | 0, 0, 3); this.T = TUNING[this.tuning]; this.g = GAENGE.map((q) => q * this.T.v); this.vm = this.T.v; return this; }
  /** Name, Hex oder [Lack, Sitzbank] */
  setColor(f) { this.mo.setColor(...(Array.isArray(f) ? f : [f])); this.farbe = [this.mo.farbe.lack, this.mo.farbe.sitz]; this.color = this.farbe[0]; return this; }
  /** ein Teil (name, an) oder mehrere auf einmal ({name: an, …}, baut das Modell nur einmal um) */
  setZubehoer(name, an = true) { const z = Object.assign(this.zubehoer, typeof name === 'string' ? { [name]: !!an } : name); this.mo.setZubehoer(name, an); this.traeger.fromArray(z.geschenke ? this.def.paeckchen : z.korb ? this.def.korb : this.def.traeger); return this; }
  /** Motor an: ohne sofort mit Tritt auf den Kickstarter */
  starten(sofort = false) { if (this.motorAn) return this; if (sofort) { this.motorAn = true; this.kickT = -1; this.ctx.bus.emit('schwalbe:start', { v: this }); } else if (this.kickT < 0) this.kickT = 0; return this; }
  /** Sozius: person bleibt Eigentum des Rufers. null = absteigen. Gibt die Figur zurück */
  pillion(p) {
    const a = this.sozius; if (a === p) return p; if (a) { a.object3d.removeFromParent(); this.ctx.scene.add(a.object3d); const o = a.object3d, w = this.world.ground(this.pos.x + this.R.x * .8, this.pos.z + this.R.z * .8, this.pos.y + .5); o.position.set(this.pos.x + this.R.x * .8, w.y, this.pos.z + this.R.z * .8); o.rotation.set(0, this.heading, 0); a.play('idle'); }
    this.sozius = p ?? null; if (p) { if (!p.object3d.parent) this.ctx.scene.add(p.object3d); this.sozVon = { p: p.object3d.position.clone(), q: p.object3d.quaternion.clone(), t: p.object3d.position.distanceTo(this.pos) < 6 ? 0 : 1 }; p.play('sozius', this._sozO(p.scale || 1)); p.ctl ??= {}; this.s.vR -= .5; this.wake(); } return p ?? a;
  }
  _sozO(g) { const [, y, z] = this.def.sozius, r = this.def.sozRaste; return { seat: y / g, vor: (z - this.def.sz) / g, pegX: r[0] / g, pegY: r[1] / g, pegZ: (r[2] - z) / g }; }

  // --- Zustand ---
  anfang() { Object.assign(this.s, { yF: 0, yR: 0, vF: 0, vR: 0 }); this.gang = 1; this.schalt = 0; this.drift = 0; this.luft = 0; this.hebT = 0; /* 1 = auf dem Hinterrad (nicht „rad“, so heißt in physics.js der Umkreis für Stöße) */ this.zz = 0; this.wand = 0; this.blockT = 0; this.frisch = .3; this.lF = this.lR = G; this.hoehe = this.a_ = this.beta = this.rutsch = this.durch = this.uS = this.kantT = this.poltT = this.wandT = this.gangT = this.puff = 0; this.zug = 1; this.schlupf ??= .015; this.lose ??= 0; super.anfang(); }
  versetzt() { this.s.m = 0; this.liegt = 0; this.sturzT = 0; this._boden0(); }
  _boden0() { const s = this.s, b = this.wb / 2, f = -sin(s.h), g = -cos(s.h), y = s.y; s.yR = this._huelle(s.x - f * b, s.z - g * b, f, g, y, .8); s.yF = this._huelle(s.x + f * b, s.z + g * b, f, g, y, .8); s.vF = s.vR = s.cF = s.cR = 0; this.gF = s.yF; this.gR = s.yR; this.hF = this.hR = 0; s.y = (s.yF + s.yR) / 2; s.nick = asin(klemm((s.yF - s.yR) / this.wb, -.8, .8)); this.hang = s.nick; this.frisch = .3; if (!this.driver && !this.liegt) s.neig = this.def.stand; }
  _schreib() { const s = this.s; this._set(s.x, s.y, s.z, s.h, s.nick, s.neig); this.last.copy(this.p); }
  hub() { return 0; }
  hangHier() { return this.hang ?? 0; }
  /** höchster Punkt unter dem runden Reifen: glättet Bordsteine und Stufen wie ein echtes Rad */
  _huelle(x, z, fx, fz, y, step) { let m = -1e9; for (let i = 0, n = this.camD > 60 && this.driver !== 'player' ? 1 : 5; i < n; i++) { const [d, e] = HUELLE[i], q = this.groundY(x + fx * d, z + fz * d, y, step) - e; if (q > m) m = q; } return m; }

  // --- Fahren, ein Teilschritt ---
  teil(h) {
    const { s, def: D, controls: c, vel, w, T } = this, wer = this.driver, W = this.wb, b = W / 2; (this.vorher ??= new V3()).copy(vel);
    const dy = s.y - (s.yF + s.yR) / 2; if (abs(dy) > 1e-7) { s.yF += dy; s.yR += dy; } if (this.liegt) return this._liegen(h);
    let fx = -sin(s.h), fz = -cos(s.h), rx = -fz, rz = fx, v = vel.x * fx + vel.z * fz, u = vel.x * rx + vel.z * rz; const av = abs(v), tempo = hypot(v, u), unten = s.m !== 2, last = 1 + (this.sozius ? .14 : 0), mu = D.mu * this.haft * (wer || this.path ? 1 : .8);
    // Bremse: auf Nässe und losem Belag ein Viertel bis ein Drittel längerer Weg, dabei wandert das Heck um ein, zwei Grad (wB = Winkel, wB1 = seine Änderung). Gestreuter Schnee der Winteredition: fast wie trocken
    const bg = min(1, this.haft * 1.03), bk = this.schnee ? 1 - (1 - bg) * .35 : this.haft > .9 ? 1 : bg, bv = min(D.bv * bk, mu * G * .94), wA = unten && c.throttle < 0 && v > 1 ? .045 * klemm((1 - bk) * 4, 0, 1) * (this.brT ?? 0) * glatt(4, 9, av) : 0, wB = wA * sin(this.tt * 9), wB1 = wA * 9 * cos(this.tt * 9);
    // Lenken: Eingabe -> Schräglage -> Kurve. Im Schritt lenkt der Lenker direkt.
    const soll = klemm(c.steer, -1, 1), rate = (abs(soll) < abs(s.st) || soll * s.st < 0 ? 9 : 5.6) / (1 + av * .02); s.st += klemm(soll - s.st, -rate * h, rate * h);
    const mk = wer === 'player' ? (this.mk ??= new Drift(this)) : (this.mk?.aus(), null), quer = mk ? mk.teil(h, { hb: c.handbrake && !this.sturzT && this.water < .4, lenk: soll, gas: c.throttle, brems: max(0, -c.throttle), V: tempo, boden: unten, ist: tempo > 1.5 ? atan2(u, max(av, .5)) : 0, q: mu * G * 1.25, vor: v > 1.5 }) : false; // langer Drift mit Schub beim Loslassen (drift.js); langsam bleibt es bei „Heck rum“
    if (mk?.hops) { mk.hops = false; s.vF += .7; s.vR += .7; } const hb = !quer && c.handbrake && av > .3 ? 1 : 0; this.drift += (hb - this.drift) * zu(h, hb ? .07 : .3); const dr = this.drift, nMax = min(D.neig * PI / 180, atan(mu * 1.02)), aL = G * Math.tan(nMax);
    let wT = -s.st * v / sqrt(D.R * D.R + (v * v / aL) ** 2) * (1 + .7 * dr) * (s.m === 1 ? .5 : 1); const beta = tempo > 1.5 ? atan2(u, max(av, .5)) : 0; this.beta = beta;
    const wob = wer ? D.wob * .05 * klemm(av / .4, 0, 1) * klemm(1 - av / 2.6, 0, 1) : 0; let L = unten ? klemm(atan(v * wT / G), -nMax, nMax) : s.neig * .55 - s.st * .16; if (!wer) L = D.stand * klemm(1 - av * .4, 0, 1); else if (av < .35 && c.throttle < .1) L = this.kickT >= 0 ? -.05 : .085; if (dr > .2 && av > 3) L = L * (1 - dr * .25) - klemm(beta, -.7, .7) * .25 * dr;
    if (quer && mk.dir) L = -mk.dir * min(nMax, .5 + .2 * mk.st * mk.dir);
    L += wob * (sin(this.tt * 7.3) + .5 * sin(this.tt * 11.9)); const lw = (wer ? D.lw : 7) / sqrt(last) * (unten ? 1 : .5); s.nv += ((klemm(L, -1, 1) - s.neig) * lw * lw - s.nv * 2 * .8 * lw) * h; s.neig += s.nv * h;
    if (unten) {
      const kv = glatt(2.5, 6.5, av) * (1 - dr * .75), wL = G * Math.tan(klemm(s.neig, -.9, .9)) / max(av, 2) * sign(v || 1); let wz = misch(wT, wL, kv);
      if (this.wandS && this.wandF && abs(soll) > .3 && sign(soll) === this.wandS) { if ((this.gegenT = (this.gegenT ?? 0) + h) > .12) { this.wandS *= -1; this.wand = this.gegenT = 0; } } else this.gegenT = 0; // wer gegenlenkt, bestimmt die Seite
      if (this.wand > 0) { this.wand -= h; const e = this.wandH - s.h, m = min(7, 3.4 + av * .45); wz = misch(wz, klemm(e * 11, -m, m), min(1, this.wand * 6)); if (this.wandF && abs(e) < .06) this.wand = min(this.wand, .06); } // an der Mauer entlang oder vom Hindernis weg
      else if (this.blockT > .3) wz = this.blockS * 2.6; wz += wB1; w.y += (wz - w.y) * zu(h, .045); w.y -= klemm(beta - (this.uS ?? 0) - wB, -.9, .9) * (dr > .3 ? 2.6 : 7) * klemm(av / 4, 0, 1) * h;
      if (quer) { const e = s.h - atan2(-vel.x, -vel.z), ist = atan2(sin(e), cos(e)); w.y += (klemm(mk.om + (mk.beta - ist) * mk.zieh, -4.5, 4.5) - w.y) * (1 - exp(-20 * h)); } // im Drift führt der Drift, nicht die Schräglage
    } else w.y += (-s.st * 1.5 - w.y) * h * 2;
    s.h += w.y * h; fx = -sin(s.h); fz = -cos(s.h); rx = -fz; rz = fx; v = vel.x * fx + vel.z * fz; u = vel.x * rx + vel.z * rz;
    // Boden unter beiden Rädern
    const gR = this._huelle(s.x - fx * b, s.z - fz * b, fx, fz, s.yR, .42) + this._rauh(s.x - fx * b, s.z - fz * b, av), gF = this._huelle(s.x + fx * b, s.z + fz * b, fx, fz, s.yF, .42) + this._rauh(s.x + fx * b, s.z + fz * b, av), roh = atan2(gF - gR, W); this.hang += (klemm(roh, -1.1, 1.1) - this.hang) * zu(h, .05); const hang = this.hang;
    let a = 0; const gas = this.water > .5 || this.sturzT > 0 ? 0 : klemm(c.throttle, -1, 1); this._schalten(h, v, gas); if (unten) {
      const griff = klemm((this.lF + this.lR) / (2 * G) || 1, .25, 1.12), halt = mu * G * misch(1.12, this.schnee ? .25 : .33, dr) * griff * (this.wand > 0 && this.wandF ? .4 : 1) * h, wy = w.y - wB1, last_ = klemm(v * wy / (mu * G * .85), -1, 1), uS = v * last_ * abs(last_) * (this.schlupf + (gas > .7 ? this.schlupf * .5 : 0)) * (1 - dr),
        uw = u - v * wB, zS = uw * uS > 0 ? sign(uS) * min(abs(uw), abs(uS)) * exp(-h * abs(v * wy / uS)) : 0, du = quer ? 0 : klemm(uw - zS, -halt, halt); // Reifen: Seitenkraft wächst mit dem Schräglauf, bis bei uS die Kurve ganz getragen ist. Das Rutschen entsteht nur, weil sich die Nase eindreht; nie wird sie nach außen gedrückt (sonst führe sie beim Einlenken erst zur falschen Seite)
      this.uS = av > 1 ? uS / av : 0; this.rutsch = misch(this.rutsch ?? 0, abs(u) > halt * 1.06 ? 1 : 0, zu(h, .07)); u -= du; if (av > 3 && v > 0) v += abs(du) * min(.45, Math.tan(min(.6, abs(beta))) * .6); // Schwung bleibt beim Ausrichten erhalten
      const boost = c.boost && gas > 0 ? 1 : 0, P = T.P * (1 + .03 * boost) * (this.schwach ?? 1) * (this.health < 20 ? .7 : 1) / last, q = v / this.g[this.gang - 1], hinten = mu * G * .72 * klemm((this.lR ?? G) / G, 0, 1.6);
      if (gas > 0) {
        if (v < -.3) a += D.bv; else if (this.motorAn) { let f = min(T.a0 / last, P / max(1, v)) * gas * (1.04 - .16 * glatt(.86, 1.02, q)) * this.zug * (s.m === 1 ? .82 : 1) * (dr > .3 ? .5 : 1); const vm = this.tempo; if (vm) f *= klemm((vm - v) * 1.6, 0, 1); if (f > hinten) { this.durch = min(1, (this.durch ?? 0) + h * 8); f = hinten * .96; } else this.durch = max(0, (this.durch ?? 0) - h * 5); a += f; } else if (v < 1) a += .9 * gas; // anrollen mit den Füßen
      } else { this.durch = 0; if (gas < 0) { if (v > .3) { this.brT = min(1, (this.brT ?? 0) + h * 9); a -= bv * -gas * this.brT; this.rueckT = .22; } else if ((this.rueckT = (this.rueckT ?? 0) - h) <= 0) a -= 2.6 * klemm((1.35 + v) * 3, 0, 1) * -gas; else v *= 1 - h * 20; } else this.brT = 0; }
      if (c.brake > 0) a -= klemm(v / h, -1, 1) * min(abs(v) / h, bv * c.brake); if (mk?.turbo > 0 && tempo < (this.def.vmax ?? 17) * 1.35) a += mk.schub * .55; if (hb) a -= sign(v) * min(av / h, mu * G * (gas > 0 ? .3 : .46));
      const rol = D.cr + (this.roll_ ?? .12) * .8 + (gas || !wer ? 0 : .32) + (wer ? 0 : 1.6) + this.water * 5; a -= klemm(v / h, -rol, rol); a -= T.cd * (boost ? .8 : 1) * (this.zubehoer?.windschild ? .95 : 1) * v * av;
      let zug = -G * sin(hang) * (s.m ? .6 : 1); if (gas > .3 && v < 3 && hang > .12 && hang < .8) zug = max(zug, .55 - a); a += zug; v += a * h; // steile Stellen: mit den Füßen nachhelfen
      if (!gas && abs(v) < .3 && abs(hang) < .55) { v *= 1 - min(1, h * 12); u *= 1 - min(1, h * 12); if (abs(v) < .02) v = 0; }
      this._geh(v, u, fx, fz, rx, rz); if (quer) { const p = mk.om * h, q = cos(p), r = sin(p), { x, z } = vel; vel.x = x * q + z * r; vel.z = z * q - x * r; }
    } else { const k = exp(-T.cd * .5 * av * h); vel.x *= k; vel.z *= k; }
    this.a_ = misch(this.a_ ?? 0, a, zu(h, .045)); s.x += vel.x * h; s.z += vel.z * h;
    this._federn(h, v, gR, gF);
    // Räder, Lenkerbild (mit Gegenlenken beim Einlegen)
    const zeig = klemm(atan(W * w.y / max(1.3, av)) * 1.05 * sign(v || 1) - s.nv * .045 * klemm(av / 6, 0, 1) + beta * -1.05 * klemm(av / 3, 0, 1) - s.st * .55 * klemm(1 - av / 2.2, 0, 1) + wob * 5 * sin(this.tt * 7.3 + .9), -.66, .66); s.len += (zeig - s.len) * zu(h, .05); this.steerAngle = -s.len;
    s.rR -= (hb && av > 1 && !(gas > 0) ? 0 : v + (this.durch ?? 0) * 6) / D.rR * h; this.vF = this.lF > 0 ? v : (this.vF ?? v) * (1 - h * .4); s.rF -= this.vF / D.rF * h;
    if (gas > .3 && av < .7 && wer) { this.blockT += h * (this.wandT > 0 ? 1 : .3); if (this.blockT > .3 && !this.blockS) this.blockS = this.wandS || this._ausweg(0).S; } else if (av > 1.2 || gas <= 0) { this.blockT = 0; this.blockS = 0; } this.wandT = max(0, (this.wandT ?? 0) - h); if ((this.wandZ = (this.wandZ ?? 0) - h) <= 0) this.wandS = 0;
  }
  /** Unebenheit des Belags in Metern (Wiese, Acker, Schotter lang, Pflaster kurz) */
  _rauh(x, z, av) { const r = this.rau; if (!r || av < .5) return 0; return r * (this.surface === 'cobble' ? .35 : .5) * (sin(x * 2.9 + z * 1.7) + sin(z * 3.7 - x * 2.3)) * klemm(av / 3, 0, 1); }
  /** Aufbau: zwei Massen über Vorder- und Hinterrad */
  _federn(h, v, gR, gF) {
    const { s, def: D, controls: c, vel } = this, W = this.wb, av = abs(v), wer = this.driver, K = 178, Z = 8.4, war = s.m, a = klemm(this.a_, -8, 6);
    if (this.frisch > 0) { this.frisch -= h; if (abs(gR - this.gR) > .3 || abs(gF - this.gF) > .3) { this.gR = gR; this.gF = gF; } }
    const dF = klemm((gF - this.gF) / h, -14, 14), dR = klemm((gR - this.gR) / h, -14, 14); this.gF = gF; this.gR = gR; const qh = zu(h, .055); this.hF += (klemm(dF, -7, 7) - this.hF) * qh; this.hR += (klemm(dR, -7, 7) - this.hR) * qh;
    // Zusatzkräfte: Nicken beim Bremsen und Gasgeben, Last in der Kurve, Hinterrad, Lage in der Luft
    const kurve = -G * (1 / max(.6, cos(s.neig)) - 1) * (s.m === 2 ? 0 : 1); let xF = klemm(a * 1.15, -9.5, 5) + kurve, xR = klemm(-a * .62, -4, 3.2) + kurve; const nick = asin(klemm((s.yF - s.yR) / W, -.98, .98)), pv = (s.vF - s.vR) / W, rel = nick - this.hang; if (this.sozius) xR -= 2.4;
    const zieh = c.pitch && wer && !this.sturzT; if (!c.pitch) this.radSperre = false;
    if (this.hebT || zieh && !this.radSperre && s.m !== 2 && this.lR > 0 && v > .9) {
      if (!this.hebT) { this.hebT = 1; this.radM = 0; this.radT = 0; this.ton('whoosh', { vol: .12, rate: 1.4 }); } this.radT += h; const ziel = c.boost ? 1.45 : .6 + .05 * sin(this.radT * 2.1) + .03 * sin(this.radT * 5.3);
      if (zieh && !(c.throttle < 0) && !c.brake) { const m = (klemm((ziel - rel) * 34, -8, c.boost ? 9 : 15) - pv * 7.5) * W; xF += G * .96 + m; xR -= 4.5 + m * .3; } else xF += G * .45; // loslassen: kommt sanft herunter
      this.radM += this.lF > 0 ? 0 : max(0, v) * h; if (rel > 1.22) { this.hebT = 0; this.radSperre = true; return this.sturz(4, 'ueberschlag'); }
      if (this.radT > .3 && this.lF > 0 || v < .5) { if (this.radM > 6) this._fertig('hinterrad', this.radM * 1.4, this.radM, 'm'); if (this.radM > 1) this.radSperre = !!c.pitch && this.radT > .6; this.hebT = 0; }
    }
    const Gl = this.luft > .12 ? G * .93 : G; if (this.luft > .1) { // Flug: Nase folgt der Bahn, Gas hebt, Bremse senkt sie
      const bahn = atan2((s.vF + s.vR) / 2, max(5, av)) * .6, ein = wer ? klemm(c.throttle, -1, 1) * .16 : 0, m = klemm((klemm(bahn, -.45, .4) + ein - nick) * 20 - pv * 6, -9, 9) * W / 2; xF += m; xR -= m; }
    let stoss = 0, lF = 0, lR = 0; const auf = (hoch) => { if (hoch > stoss) stoss = hoch; };
    { let k = gF - s.yF; if (k > -DROOP) { const q = klemm(dF, -2.4, 2.4) - s.vF; lF = max(0, G + K * k + Z * (q > 0 ? .8 : 1.35) * q); if (this.luft > .05 && q > 0) auf(this.hF - s.vF); } s.vF += (lF - Gl + xF) * h; s.yF += s.vF * h; k = gF - s.yF; if (k > HUB) { const q = this.hF - s.vF; s.yF = gF - HUB; if (q > 0) { s.vF = this.hF + q * .12; auf(q); lF += 20; } } s.cF = max(-DROOP, k > HUB ? HUB : k); }
    { let k = gR - s.yR; if (k > -DROOP) { const q = klemm(dR, -2.4, 2.4) - s.vR; lR = max(0, G + K * k + Z * (q > 0 ? .8 : 1.35) * q); if (this.luft > .05 && q > 0) auf(this.hR - s.vR); } s.vR += (lR - Gl + xR) * h; s.yR += s.vR * h; k = gR - s.yR; if (k > HUB) { const q = this.hR - s.vR; s.yR = gR - HUB; if (q > 0) { s.vR = this.hR + q * .12; auf(q); lR += 20; } } s.cR = max(-DROOP, k > HUB ? HUB : k); }
    if (dF < -3 && gF < s.yF - .07 && av > 3 && c.throttle > 0 && this.kantT <= 0) { s.vF += .55; this.kantT = .4; } this.kantT = (this.kantT ?? 0) - h; // Bordstein hinunter: Nase leicht lupfen
    if ((dF > 6 || dR > 6) && av > 2 && (this.poltT ?? 0) <= 0) { this.poltT = .09; this.ton('bump', { vol: klemm(.1 + av * .02, .1, .45), rate: zuf(.95, 1.1) }); this._ruck(.25 + av * .015, 60); } this.poltT = (this.poltT ?? 0) - h;
    this.lF += (lF - (this.lF ?? 0)) * (lF ? .5 : 1); this.lR += (lR - (this.lR ?? 0)) * (lR ? .5 : 1); if (!Number.isFinite(this.lF + this.lR)) this.lF = this.lR = G;
    s.y = (s.yF + s.yR) / 2; s.nick = asin(klemm((s.yF - s.yR) / W, -.98, .98)); vel.y = (s.vF + s.vR) / 2; s.m = lR > 0 ? lF > 0 ? 0 : 1 : lF > 0 ? 3 : 2; this.wheelsOnGround = (lF > 0) + (lR > 0);
    if (s.m === 2) { if (war !== 2 && this.luft <= 0) this.yAb = s.y; this.luft += h; this.hoehe = max(this.hoehe ?? 0, s.y - (gR + gF) / 2); } else if (this.luft > 0) { const t = this.luft; this.luft = 0; this._gelandet(stoss, t, nick, v); this.hoehe = 0; }
  }
  _gelandet(k, t, nick, v) {
    const T = this.trick; if (this.frisch > 0) return; if (k > 1.6 && t > .12) { this.ton(k > 5 ? 'thud' : 'land', { vol: klemm(k * .08, .08, .7), rate: .85 }); this._staub(min(12, k * 1.8 | 0), .15); this._ruck(klemm(k * .12, .15, 1), 120); if (this.driver === 'player' && k > 3) this.ctx.cam?.shake?.(klemm(k * .03, 0, .3)); }
    const schief = abs(nick - this.hang), quer = abs(this.vel.x * -cos(this.s.h) + this.vel.z * sin(this.s.h)); if (k > this.def.fall || schief > 1.05 && t > .3 || quer > 10) return this.sturz(max(k, 5), 'landung');
    if (t > .42) { const h = max(0, this.hoehe); this._fertig('sprung', t * 45 + h * 12, t, 's', { hoehe: h }); } void T; void v;
  }
  /** Vier Gänge schalten selbst: Zug weg, Kupplung, Zug wieder da */
  _schalten(h, v, gas) {
    const g = this.g, i = this.gang - 1; this.schalt = max(0, this.schalt - h); this.ganz = (this.ganz ?? 0) - h; if (this.s.m !== 2 && this.ganz <= 0) {
      if (i < 3 && v > g[i] * .95 && gas > .1) { this.gang++; this.schalt = .24; this.ganz = .5; this._gang(1); } else if (i > 0 && v < g[i - 1] * (gas > .8 ? .8 : .62)) { this.gang--; this.schalt = gas > .1 ? .12 : 0; this.ganz = .22; this._gang(-1); } }
    this.zug = this.schalt > .09 ? 0 : 1 - this.schalt / .09 * .8; // 0,15 s ohne Zug, dann greift die Kupplung
  }
  _gang(r) { if (this.driver === 'player' || this.camD < 25) { this.ton('shift', { vol: r > 0 ? .8 : .5, rate: r > 0 ? 1 : 1.12 }); if (this.driver === 'player') this.ctx.bus.emit('schwalbe:gang', { v: this, gang: this.gang }); } this.gangT = .22; if (r > 0) this.puff = 2; }
  /** kleinste Drehung, nach der vorn wieder Platz ist, wenn es geradeaus nicht weitergeht: {S: +1 links | -1 rechts, a: Winkel}. seite gibt die Richtung vor, sonst entscheiden Lenker und Platz */
  _ausweg(seite) {
    const { s, world: w } = this, st = this.controls.steer, S0 = seite || (abs(st) > .3 ? -sign(st) : 0), lauf = (a) => { const x = -sin(s.h + a), z = -cos(s.h + a); let m = .4; for (; m < 7; m += .55) if (w.collideCircle(s.x + x * m, s.z + z * m, .4, s.y, 1.2, .36).hit) break; return m; };
    let S = S0 || (this.nr % 2 ? 1 : -1), a = 1.6, weit = 0; for (const q of [.3, .6, .9, 1.2, 1.55, 1.9, 2.4, PI]) { const l = S0 < 0 ? 0 : lauf(q), r = S0 > 0 ? 0 : lauf(-q), m = max(l, r); if (m > weit + .3) { weit = m; a = q; if (abs(l - r) > .3) S = l > r ? 1 : -1; } if (weit > 3.4) break; } return { S, a: min(PI, a + .06) };
  }

  // --- Mauern, Stöße, Stürze ---
  /** Was höchstens 32 cm über dem Boden unter einem der Räder liegt, ist eine Stufe und keine Wand: sonst sperrte auf Treppen und steilen Rampen schon die übernächste Stufe vor der Nase */
  _wall(c, lo, hi) { const s = this.s, g = max(lo, min(this.gF ?? lo, s.yF + .15), min(this.gR ?? lo, s.yR + .15)); if (!c.top && c.y1 < g + .33) return; super._wall(c, g, hi); }
  _hit(c, x, z, nx, nz, pen) {
    const { vel, s } = this, soft = c.onHit ?? c.data?.onHit, vn = vel.x * nx + vel.z * nz; if (vn < -1.2 && typeof soft === 'function') { try { if (soft.call(c.data ?? c, this, -vn, { x, z, nx, nz }) === true) { c.gone = true; const i = this.near.indexOf(c); if (i >= 0) this.near.splice(i, 1); vel.x *= .86; vel.z *= .86; this._crash(-vn * .3, x, this.p.y, z, c, null, true); return; } } catch (e) { console.error('[schwalbe] onHit', e); } }
    if (c.gone) return; if (c.bruch && !this.liegt && vn < -2.5) { const r = c.bruch(this, -vn, x, z); if (r != null) { // knickt ab: sie schlingert stark gebremst weiter; nur mit richtig Tempo gegen etwas Schweres fliegt man ab
      this._umgefahren(c); const d = -vn - r; vel.x += nx * d; vel.z += nz * d; this._crash(d, x, this.p.y, z, c, null); if (d > 14 && this.driver && !(this.schon > 0)) return this.sturz(d, 'aufprall'); s.nv += (Math.random() < .5 ? -1 : 1) * min(1.6, d * .22); s.vF -= min(1, d * .08); return; } }
    const raus = min(pen, this.liegt ? .06 : .4); /* liegend dreht sie sich in Ecken hinein: dann sanft hinausschieben */ this.p.x += nx * raus; this.p.z += nz * raus; if (vn >= -1e-4) return; const hart = -vn, tempo = hypot(vel.x, vel.z), si = hart / (tempo || 1), fx = -sin(s.h), fz = -cos(s.h), vorn = (x - this.p.x) * fx + (z - this.p.z) * fz > -.1;
    this.wandT = .15; const liegt = !!this.liegt, ab = !liegt && this.driver && hart > (si > .8 ? 8.8 : 13.5) && !(this.schon > 0), k = liegt || ab ? 1.26 : 1.06, tx = -nz, tz = nx, vt = vel.x * tx + vel.z * tz, br = klemm(vt, -.22 * hart, .22 * hart);
    vel.x -= vn * nx * k + br * tx; vel.z -= vn * nz * k + br * tz; // zuerst abprallen (auch beim Sturz, sonst schiebt sie weiter in die Wand), dazu Reibung an der Mauer
    if (liegt) { if (hart > 2 && this.crashT <= 0) { this.crashT = .25; this.ton('metal', { vol: klemm(hart * .06, .1, .5) }); } return; } if (ab) { this._crash(hart, x, this.p.y, z, c, null); return this.sturz(hart, 'aufprall'); }
    if (vorn && hart > .05) {
      const gas = this.controls.throttle > .1, eck = this.wandS && this.wandN && this.wandN.x * nx + this.wandN.z * nz < .5; if (this.wandF && this.wand > .05 && !eck) { /* schwenkt schon */ } else if (si < .8 && abs(vt) > 1.2 && !eck) { // streift: an der Mauer entlang, eine Spur von ihr weg
        const r = sign(vt), e = dreh(atan2(-(tx * r + nx * .1), -(tz * r + nz * .1)) - s.h); if (abs(e) < 1.7) { this.wandH = s.h + e; this.wand = .28; this.wandF = false; }
      } else if (gas) { // frontal: einmal eine Seite wählen und dabei bleiben, bis 1,5 s nichts mehr im Weg war. So pendelt sie in Ecken nicht
        const q = this._ausweg(this.wandS); this.wandS = q.S; this.wandH = s.h + q.S * q.a; this.wandF = true; this.wand = .3 + q.a * .3; const m = min(2.8, hart * .4), f = min(1, q.a), gx = -sin(this.wandH), gz = -cos(this.wandH); if (gx * nx + gz * nz > -.3) { vel.x += gx * m * f; vel.z += gz * m * f; } // ein Teil des Schwungs geht in die neue Richtung
      } if (this.wandS) { this.wandZ = 1.5; (this.wandN ??= { x: 0, z: 0 }).x = nx; this.wandN.z = nz; } s.nv += klemm((nx * -fz + nz * fx) * -hart * .12, -1.2, 1.2); }
    if (hart > .4 && abs(vt) > 2) { this.schramm = .12; this.schrammP = { x, y: this.p.y - .1, z, v: abs(vt) }; } this._crash(hart * (si < .55 ? .45 : .8), x, this.p.y, z, c, null); if (hart > 2) s.vF -= min(1, hart * .08);
  }
  onCrash(k) { this._ruck(klemm(k * .12, .2, 1), 160); if (this.bumped === .35 || this._stossVon) { /* Stoß mit Fahrzeug */ } }
  _crash(kraft, x, y, z, collider, other, leicht) { super._crash(kraft, x, y, z, collider, other, leicht); if (other && kraft > this.def.umf && this.driver && !(this.schon > 0)) this.sturz(kraft, 'aufprall'); }
  sturz(k, art) {
    if (this.liegt || this.fest || this.schon > 0) return; const sp = this.driver === 'player'; this.hebT = 0; this.stil = null; this.puff = 3; super.sturz(k, art); if (art === 'aufprall') { const q = this._ausweg(0); this.w.y = q.S * min(q.a, 1.9) * 2.4; } /* dreht sich im Rutschen dahin, wo Platz ist: danach geht es mit Vollgas gleich weiter */ if (sp) this.ctx.bus.emit('schwalbe:sturz', { v: this, k, art }); this._ruck(1, 260);
  }
  _liegen(h) {
    const { s, vel, w } = this, b = this.wb / 2; this.liegt += h; const fx = -sin(s.h), fz = -cos(s.h), gR = this._huelle(s.x - fx * b, s.z - fz * b, fx, fz, s.yR + .1, .42), gF = this._huelle(s.x + fx * b, s.z + fz * b, fx, fz, s.yF + .1, .42), g = (gR + gF) / 2, av = hypot(vel.x, vel.z); let y = s.y;
    if (y > g + .02) { vel.y -= G * h; y += vel.y * h; if (y < g) { y = g; vel.y = vel.y < -3 ? -vel.y * .22 : 0; } } else { y = g; vel.y = 0; const r = min(av, 8 * h) / (av || 1); vel.x -= vel.x * r; vel.z -= vel.z * r; w.y *= exp(-2.4 * h); if (av > 3 && Math.random() < h * 30) this._funken(s.x, y + .1, s.z); }
    s.x += vel.x * h; s.z += vel.z * h; s.h += w.y * h; const n = atan2(gF - gR, this.wb); s.nick += (n - s.nick) * h * 8; s.y = y; s.yR = y - sin(s.nick) * b; s.yF = y + sin(s.nick) * b; s.vF = s.vR = 0; this.gF = gF; this.gR = gR; s.cF *= .95; s.cR *= .95; s.len += (.5 * this.liegS - s.len) * h * 5;
    const z = 1.28 * this.liegS; s.nv += ((z - s.neig) * 70 - s.nv * 8) * h; s.neig += s.nv * h; if (abs(s.neig) > 1.34) { s.neig = 1.34 * sign(s.neig); s.nv *= -.25; } this.wheelsOnGround = 0; s.m = 0; this.lF = this.lR = 0; if (this.driver && !this.sturzT && this.liegt > .9) this.aufrichten();
  }
  aufrichten() { if (!this.liegt) return; const n = this.s.neig; super.aufrichten(); this.s.neig = n; this.frisch = .3; }
  /** Der Spieler fliegt ein Stück und rollt ab. In der Stadt steht er dann neben ihr und muss selbst wieder aufsteigen. In Minispielen und nach einem Bad bleibt er Fahrer und sitzt nach höchstens 1,5 s wieder oben. */
  abwurf(w) {
    if (this.driver !== 'player') return super.abwurf(w); const p = this.ctx.player, o = p.person?.object3d; if (!o) return; this.sturzT = 1e-4; this.exitable = false; Reiter.von(this.ctx); this._sturzSicht(true);
    const fx = -sin(this.s.h), fz = -cos(this.s.h), vor = max(1.6, (this.vel.x * fx + this.vel.z * fz) * 1.04 + 1.2), seit = (this.liegS || 1) * -zuf(.9, 1.7); w.vx = fx * vor - fz * seit; w.vz = fz * vor + fx * seit; w.vy = klemm(w.vy, 2.6, 4.6); // nach vorn und zur Seite weg, nie in die Kamera
    this.wurfP = { x: o.position.x, y: o.position.y + .35, z: o.position.z, vx: w.vx, vy: w.vy * .9, vz: w.vz, a: 0, w: zuf(6, 9), h: atan2(-w.vx, -w.vz) || this.heading, nass: w.nass, lag: 0, ab: null }; p.person.play('fall', { fade: .08 }); this.gesetzt = null; this.ctx.cam?.shake?.(klemm(w.k * .05, .2, .7));
    if (this.sozius) this.sozius.say?.({ de: aus(['Huiii!', 'Halt dich fest! Ach so, zu spät.', 'Ich lauf den Rest.']) }, 1.8);
  }
  /** Sturz in der Ich-Ansicht: harter Schnitt auf die ruhige Verfolgerkamera, danach zurück. Sonst kippte das ganze Bild mit der liegenden Schwalbe zur Seite */
  _sturzSicht(an) { const c = this.ctx.cam; if (!c) return; if (an) { if (c.mode !== 'first' || c.fn || c.photo) return; this.ichAb = true; c.mode = 'third'; c.snap?.(); } else { this.ichAb = false; if (c.mode !== 'third' || c.fn || c.photo) return; c.mode = 'first'; c.snap?.(); c.pitch = .04; } }
  /** nach allen anderen Systemen: Figur während des Sturzes führen */
  sturzBild(dt) {
    const f = this.wurfP, p = this.ctx.player, o = p.person?.object3d; if (!f || !o) { this.sturzT = 0; return; } this.sturzT += dt; const t = this.sturzT, w = this.world;
    if (t < 1.02 || f.nass && t < 1.35) {
      const g = max(w.ground(f.x, f.z, f.y + .3, .4).y, f.nass ? (w.waterLevel(f.x, f.z) ?? -1e9) - 1 : -1e9); f.vy -= G * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.y < g) { f.y = g; if (f.vy < -2.5) { this.ctx.audio.play(f.nass ? 'splash' : 'thud', { pos: o.position, vol: .5 }); if (f.nass) this.ctx.vehicles.fx?.splash?.(f.x, g + 1, f.z, 1.6); else this._staubBei(f.x, g, f.z, 5); } f.vy = f.vy < -3 ? f.vy * -.25 : 0; const r = exp(-4.5 * dt); f.vx *= r; f.vz *= r; f.lag += dt; f.w *= exp(-3 * dt); }
      const c = w.collideCircle(f.x, f.z, .3, f.y, 1, .4); if (c.hit) { f.x = c.x; f.z = c.z; f.vx *= .5; f.vz *= .5; } f.a += f.w * dt; const fertig = f.lag > .25; if (fertig) f.a += -dreh(f.a) * min(1, dt * 11);
      EU.set(f.a, f.h, 0); o.quaternion.setFromEuler(EU); const lieg = abs(sin(f.a)); A.set(0, .9, 0).applyQuaternion(o.quaternion); o.position.set(f.x - A.x, f.y + misch(.9, .28, lieg) - A.y, f.z - A.z); return;
    }
    if (!f.ab && !f.nass && p.abgeworfen && !this.ctx.minigames?.active) { // selbst wieder aufsteigen
      const g = w.ground(f.x, f.z, f.y + .3, .4).y; this.nachSturz = true; p.abgeworfen(f.x, max(g, f.y), f.z, f.h); if (this.sozius) this.aufrichten(); /* wer hinten saß, wartet auf ihr */ p.person.say?.(aus(SPRUCH), 2.4); return;
    }
    if (!f.ab) { // aufspringen
      if (f.nass) { const g = this.good2 ?? this.good; if (g) { this.place(g.x, g.z, g.h, g.y + .3); this.ctx.cam?.snap?.(true); } this.liegt = 0; this.ctx.ui.toast(aus(NASS)); } else if (this.liegt) this.aufrichten();
      f.ab = { p: o.position.clone(), q: o.quaternion.clone() }; if (f.nass) f.ab.p.copy(this.pos); p.person.play('jump', { once: true, fade: .08 }); this.gesetzt = null; this.schon = 1.2; this.motorAn = true;
    }
    const k = klemm((t - (f.nass ? 1.35 : 1.02)) / .36, 0, 1), e = k * k * (3 - 2 * k); A.copy(o.position); Q.copy(o.quaternion); o.position.lerpVectors(f.ab.p, A, e); o.position.y += sin(PI * e) * .45; o.quaternion.slerpQuaternions(f.ab.q, Q, e); if (k > .55 && this.gesetzt !== p.person) this._setzen(p.person);
    if (k >= 1) { this.sturzT = 0; this.wurfP = null; this.exitable = undefined; if (!f.nass && !this.ctx.minigames?.active) p.person.say?.(aus(SPRUCH), 2.4); this.ctx.bus.emit('schwalbe:sattel', { v: this }); }
  }
  _setzen(p) { const h = this.haltung(this.r); p.play(h.anim, h.o); this.gesetzt = p; if (this.driver === 'player' && this.ctx.player.animName != null) this.ctx.player.animName = h.anim; }
  _staubBei(x, y, z, n) { for (let i = 0; i < n; i++) wolke(this.ctx, x + zuf(-.2, .2), y + .05, z + zuf(-.2, .2), zuf(-1, 1), zuf(.3, 1), zuf(-1, 1), this.schnee ? '#eef3fb' : STAUB[this.surface] ?? '#b0a890', .15, zuf(.4, .9), .5); }
  onWater(dt, level) { if (this.water > .85 && this.driver && !this.liegt) this.sturz(4, 'wasser'); super.onWater(dt, level); }
  _kunst(k) { this.ctx.bus.emit('bike:trick', { v: this, ...k }); }

  // --- Ein- und Aussteigen, Eingabe ---
  wechsel(neu, alt) {
    Object.getPrototypeOf(Zweirad.prototype).wechsel.call(this, neu, alt); this.stufe = -1; this.stufen(); if (neu) { this.aufrichten(); this.s.nv = 0; }
    this.sturzT = 0; this.wurfP = null; this.exitable = undefined; if (neu === 'player') { if (this.nachSturz) { this.nachSturz = false; this.ctx.bus.emit('schwalbe:sattel', { v: this }); } this.starten(this.schonAn || !!this.ctx.minigames?.active); Reiter.von(this.ctx); this.fokus = true; } else if (neu) this.motorAn = true; else { this.motorAn = false; this.kickT = -1; this._stumm(); this.stil = null; if (this.fokus) { this.fokus = false; this.ctx.cam?.setFov?.(null); } }
  }
  input(i, dt, frei) { super.input(i, dt, frei); if (this.auto || this._ein !== this.ctx.time.frame) return; if (this.sturzT > 0) { const c = this.controls; c.throttle = c.steer = c.pitch = c.handbrake = c.boost = 0; } if (frei !== false && this._lF !== this.ctx.time.frame && i.pressed?.('lights')) { this._lF = this.ctx.time.frame; const n = this.ctx.sky?.night ?? 0, an = this.lichtModus === 'auto' ? n > .1 : this.lichtModus === 'an'; this.lichtModus = an ? 'aus' : 'an'; this.ctx.audio.play('click', { vol: .4 }); } }
  begin(dt) { super.begin(dt); const w = this.ctx.sky?.weather; this.schlupf = .015 + min(1, this.lose) * .13 + ({ rain: .075, storm: .1, snow: this.ctx.edition?.winter ? .03 : .16 }[w] ?? 0) * (this.surface === 'cobble' ? 1.3 : 1); this.schon = max(0, (this.schon ?? 0) - dt); if (this.ctx.edition?.winter) this._schnee(); else this.schnee = false; if (this.kickT >= 0) this._kick(dt); if (this.driver === 'npc' && !this.motorAn) this.motorAn = true; }
  /** Winteredition, festgefahrener Schnee: Das Heck geht in Kurven freundlich mit, Drifts werden länger. Gebremst und gelenkt wird fast wie im Sommer, unter Dach ganz so */
  _schnee() { if (this.haft !== this._hw) { this.schnee = !(this.ctx.innen?.at?.(this.s.x, this.s.y + .5, this.s.z)); if (this.schnee) this.haft *= .93; this._hw = this.haft; } if (this.schnee) this.schlupf += .05 * (this.surface === 'cobble' ? 1.25 : 1); }
  /** Kickstart: 0,42 s bis der Motor läuft, 0,6 s bis der Fuß wieder steht. Gas kürzt ab. */
  _kick(dt) { const v0 = this.kickT; if (v0 < .42 && this.controls.throttle > .1) dt *= 2.6; this.kickT += dt; if (v0 < .16 && this.kickT >= .16) this.ton('schwalbe:kick', { vol: .7 }); if (v0 < .42 && this.kickT >= .42) { this.motorAn = true; this.puff = 5; this.dreh = .55; this.ctx.bus.emit('schwalbe:start', { v: this }); } if (this.kickT > .6) this.kickT = -1; }

  // --- Bild ---
  _modell() { baueSchwalbe(0, this.farbe, {}).anbauen(this); }
  haltung(r) {
    const D = this.def, sz = D.sz, k = this._hc ??= { fL: 0, fR: 0 }, [bx, by, bz] = D.griff, gr = this.figur()?.scale || 1, q = this._ho ??= {}; if (gr !== this._gr) { this._gr = gr; Object.assign(q, { seat: D.sitz, pegX: D.raste[0], pegY: D.raste[1], pegZ: D.raste[2] - sz, barX: bx, barY: by, barZ: bz - sz, lenkZ: D.lenk[0][2] + (by - D.lenk[0][1]) * Math.tan(D.lenk[1]) - sz }); for (const n in q) q[n] /= gr; q.rake = D.lenk[1]; } // Figuren sind nach Körpergröße skaliert: Maße des Mopeds zurückrechnen
   
    k.len = r.len; k.neig = r.neig; k.kick = this.kickT >= 0 ? klemm(this.kickT / .6, 0, 1) : 0; return { anim: 'schwalbe', o: q, ctl: k };
  }
  /** Körper des Fahrers: folgt dem Fahrzeug mit etwas Trägheit */
  _koerper(dt) {
    const k = this._hc ??= { fL: 0, fR: 0 }, { s, controls: c } = this, v = this.speed, av = abs(v), e = (n, z, t) => { k[n] = (k[n] ?? 0) + (z - (k[n] ?? 0)) * zu(dt, t); }, steht = av < 1.1 && s.m === 0 && !this.liegt;
    e('duck', c.boost && c.throttle > 0 && av > 5 && !this.liegt ? 1 : 0, .13); e('fL', steht && this.kickT < 0 && c.throttle < .6 ? 1 : 0, av > .5 ? .07 : .1); e('fR', this.kickT >= 0 || steht && s.neig < -.03 && c.throttle < .1 ? 1 : 0, .07); e('gas', max(0, c.throttle) * (this.zug ?? 1), .05);
    e('blick', klemm(-s.st * .55 + this.w.y * .12, -.8, .8), .16); e('freude', s.m === 1 || this.luft > .15 || this.drift > .4 && av > 5 ? 1 : 0, .2); const f = this._kf ??= { y: 0, v: 0, n: 0, nv: 0 }, h = min(dt, .04); // Oberkörper als Feder: taucht beim Landen, nickt beim Bremsen
    if (h > 0) for (let i = 0; i < 3; i++) { const q = h / 3, zy = s.m === 2 ? .055 : s.m === 1 ? .01 : 0, ay = klemm((this.vel.y - (this._vy ?? this.vel.y)) / h, -60, 60); f.v += ((zy - f.y) * 170 - f.v * 13 - ay * .55) * q; f.y = klemm(f.y + f.v * q, -.09, .09); const zn = klemm(-this.a_ * .035, -.14, .26) * (s.m === 2 ? 0 : 1) - (s.m === 1 ? .32 : 0); f.nv += ((zn - f.n) * 120 - f.nv * 15) * q; f.n += f.nv * q; } this._vy = this.vel.y;
    k.heb = f.y; k.nick = f.n; const kopf = this.surface === 'cobble' && s.m !== 2 ? klemm(av / 7, 0, 1) : 0; k.ruettel = kopf * .006 * sin(this.tt * 97) + (this.rutsch ?? 0) * .003 * sin(this.tt * 61);
  }
  fahrerBild(dt) {
    this._koerper(dt); const S = this.sozius; if (S) { const o = S.object3d, m = this.object3d, [x, , z] = this.def.sozius, k = S.ctl ??= {}, H = this._hc; o.visible = this.object3d.visible && this.camD < 260; k.neig = this.r.neig; k.heb = (H?.heb ?? 0) * .8; k.ruettel = H?.ruettel ?? 0; const fest = klemm(max(abs(this.r.neig) * 1.6 - .25, abs(this.a_ ?? 0) * .11 - .2, this.s.m === 1 || this.luft > .1 ? 1 : 0, (H?.duck ?? 0), abs(this.speed) * .02), 0, 1); k.fest = (k.fest ?? 0) + (fest - (k.fest ?? 0)) * zu(dt, .15);
      A.set(x, 0, z).applyQuaternion(m.quaternion).add(m.position); const q = this.sozVon; if (q?.t < 1) { q.t = min(1, q.t + dt / .5); const e = q.t * q.t * (3 - 2 * q.t); o.position.lerpVectors(q.p, A, e); o.position.y += sin(PI * e) * .3; o.quaternion.slerpQuaternions(q.q, m.quaternion, e); } else { o.position.copy(A); o.quaternion.copy(m.quaternion); } if (o.visible) S.update?.(dt); }
    if (this.sturzT > 0) return; super.fahrerBild(dt);
  }
  bild(r, dt) {
    const { def: D, controls: c, s } = this, v = this.speed, av = abs(v), sp = this.driver === 'player'; if (this.stufe < 0) this.stufen();
    if (this.kinematic) { r.rR = s.rR -= v / D.rR * dt; r.rF = s.rF -= v / D.rF * dt; s.len = r.len = klemm((this._kl ?? 0) * 2.2 / max(1, av * .35), -.5, .5); r.cF = r.cR = 0; this.gang = 1 + this.g.findIndex((q) => av < q * .95); if (!this.gang) this.gang = 4; this.zug = 1; this.a_ = 0; this.motorAn = !!this.driver; }
    this.schl += ((this.driver ? 1 : 0) - this.schl) * min(1, dt * 7); this.km += av * dt / 1000; const kopf = this.surface === 'cobble' && this.wheelsOnGround ? klemm(av / 8, 0, 1) : 0, leer = this.motorAn ? klemm(1 - av / 6, .15, 1) : 0, zit = leer * .0016 * sin(this.tt * 71) + kopf * .0045 * sin(this.tt * 103);
    this.mo.traegerAuf(misch(this.mo.auf, this.gepaeck || this.object3d.children.length > this.nK ? 1 : 0, min(1, dt * 9))); // hochgeklappt, sobald etwas (oder jemand) darauf sitzt
    this.mo.bild(this, r, dt, zit);
    this._licht(dt, v, av, sp); if (!this.driver) { this._stumm(); return; }
    this._klang(dt, v, av, sp); this._partikel(dt, av); if (sp) { this._stilpunkte(dt, v, av); this._kamera(dt, av); if (kopf && !this.ctx.cam?.fn && this.ctx.cam?.trauma != null) this.ctx.cam.trauma = max(this.ctx.cam.trauma, .24 * kopf); if (kopf > .2 && (this.rT = (this.rT ?? 0) - dt) <= 0) { this.rT = .12; this._ruck(.14 * kopf, 130, true); } }
  }
  _ruck(k, ms, weich) { if (this.driver !== 'player') return; const g = this.ctx.input?.gamepad; g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: weich ? k * .4 : k, weakMagnitude: weich ? k * 1.6 : k * .6 })?.catch?.(() => {}); }
  _kamera(dt, av) {
    const K = this.cam, d = this._hc?.duck ?? 0, C0 = this.ctx.cam, t = klemm(av / 22, 0, 1); K.dist = misch(4.1, 4.7, t) - d * .5; K.height = misch(1.3, 1.22, t) - d * .16; K.look = misch(.19, .15, t) - d * .03; K.fov = 60 + t * 9 + d * 5; K.firstPerson.pos.y = EYE[1] - d * .17 + (this._hc?.heb ?? 0); K.firstPerson.pos.z = EYE[2] - d * .14; K.firstPerson.fov = 76 + d * 5; this.camRange = K.dist; this.camY = K.height; this.camPitch = K.look; this.eye = K.firstPerson.pos;
    // Im Flug steigt sie im Bild: Der Drehpunkt geht nur zum Teil mit, die Kamera bleibt etwas zurück und blickt eine Spur tiefer. So sieht man den Boden unter den Rädern, nach der Landung geht es weich zurück
    const s = this.s, H = s.m === 2 && this.luft > .06 ? klemm(s.y - (this.gR + this.gF) / 2, 0, 3) : 0; this.flugH = misch(this.flugH ?? 0, H, zu(dt, H > (this.flugH ?? 0) ? .1 : .2)); if (this.flugH < .01) this.flugH = 0; this.camRange += min(1, this.flugH * .6); this.camY -= this.flugH * .55; this.camPitch += min(.1, this.flugH * .07);
    const ich = C0?.mode === 'first' && !C0.fn; if (ich !== this._ich) { this._ich = ich; C0?.setFov?.(ich ? K.firstPerson.fov : null); } else if (ich) C0.setFov?.(K.firstPerson.fov);
    if (ich) { const u = this.lack.userData.u.uStrasse?.value, w = this.world; if (u) { if ((this.spT = (this.spT ?? 0) - dt) <= 0) { this.spT = .4; const fx = -sin(s.h), fz = -cos(s.h), S = (q) => [[7, 4], [7, 14], [11, 8], [11, 22], [15, 12]].some(([a, b]) => w.buildingAt?.(s.x - fx * b - fz * q * a, s.z - fz * b + fx * q * a)); this.spL = S(-1) ? 1 : 0; this.spR = S(1) ? 1 : 0; } const k = zu(dt, .35); u.x += (this.spL - u.x) * k; u.y += (this.spR - u.y) * k; u.z = s.h; } } // Rückspiegel: stehen hinten links und rechts Häuser?
  }
  // Licht: vorn, hinten/Bremse, Blinker
  _licht(dt, v, av, sp) {
    const L = this.licht, c = this.controls, n = this.ctx.sky?.night ?? 0, trueb = /rain|storm|fog|snow/.test(this.ctx.sky?.weather ?? ''), an = this.driver && this.motorAn && (this.lichtModus === 'an' || this.lichtModus === 'auto' && (n > .1 || trueb || !sp)) ? 1 : 0, br = this.driver && (c.throttle < 0 && v > .3 || c.brake > .1 || c.handbrake || av < .2 && c.throttle <= 0) ? 1 : 0, fl = this.motorAn ? klemm(.75 + this.dreh * .5, .75, 1.1) : 1; // 6-Volt-Anlage: heller mit Drehzahl
    L.x = an * (1.5 + n * 1.7) * fl; L.y = an * (.8 + n * .5) + br * 2.3; this.lit = !!an; this.bremst = !!br; const b = this._blinker(dt, v, av); this.blT_ = b ? (this.blT_ ?? 0) + dt : 0; const hell = b && this.blT_ * 1.45 % 1 < .52 ? 2.5 : 0; if (sp && b && !!hell !== !!this._bh) this.ctx.audio.play('tick', { vol: hell ? .16 : .1, rate: hell ? 1 : .8 }); this._bh = !!hell; L.z = b < 0 || b === 2 ? hell : 0; L.w = b > 0 ? hell : 0; this._bl = b;
  }
  /** Blinker von selbst: angekündigte Abbiegung (Route, Fahrauftrag), sonst Einlenken an einer Kreuzung. -1 links, 1 rechts */
  _blinker(dt, v, av) {
    if (this.blink != null) return this.blink; if (this.liegt) return 2; if (!this.driver) return 0; this.bS = (this.bS ?? 0) - dt; this.bHalt = (this.bHalt ?? 0) - dt;
    if (this.bS <= 0) {
      this.bS = .15; const pts = this.path && !this.path.done ? this.path.pts.slice(max(0, this.path.i - 1), this.path.i + 14) : this.driver === 'player' ? this.ctx.map?.route?.points : null; let r = 0; if (pts?.length > 1 && av > 1.5) r = abbiegen(pts, this.pos.x, this.pos.z, max(16, av * 3)); this.bWeg = r;
      const st = this.s.st; if (abs(st) > .3 && av < 14 && av > .8 && !this.drift) { this.bLenk = sign(st) === sign(this.bLenk || st) ? (this.bLenk ?? 0) + sign(st) * .15 : sign(st) * .15; if (abs(this.bLenk) > (this._kreuzung() ? .14 : av < 6 ? .55 : 9)) { this.bArt = sign(st); this.bHalt = .75; } } else this.bLenk = 0; if (r) { this.bArt = r; this.bHalt = .5; }
    } return this.bHalt > 0 ? this.bArt : 0;
  }
  _kreuzung() { const R = this.world.roads, q = R?.nearest?.(this.pos.x, this.pos.z, 12, (e) => e.c <= 7); if (!q) return false; const n = q.s < q.edge.len / 2 ? q.edge.a : q.edge.b, d = min(q.s, q.edge.len - q.s); return d < 16 && (R.adj?.[n]?.length ?? 0) > 2; }

  // --- Klang ---
  _loop(n, vol, rate = 1) { const L = this._ls ??= {}, q = L[n]; if (vol > .012) { if (q) { q.g.setVolume?.(vol); q.g.setRate?.(rate); q.g.setPos?.(this.pos); q.t = 0; } else L[n] = { g: this.ctx.audio.play(n, { pos: this.pos, vol, rate, loop: true }) ?? {}, t: 0 }; } else if (q) { q.g.setVolume?.(0); if ((q.t += .016) > .4) { q.g.stop?.(.1); delete L[n]; } } }
  _stumm() { for (const n in this._ls ?? {}) { this._ls[n].g.stop?.(.15); delete this._ls[n]; } this.motorTon?.stop?.(); this.motorTon = null; this.hupTon?.stop?.(.05); this.hupTon = null; this.hupT = 0; }
  _klang(dt, v, av, sp) {
    const c = this.controls, au = this.ctx.audio, gas = max(0, c.throttle), boden = this.s.m !== 2, duck = this._hc?.duck ?? 0; this.gangT = max(0, (this.gangT ?? 0) - dt);
    const g = this.g, q = klemm(av / g[this.gang - 1], 0, 1.05), leer = .07, rutscht = (this.durch ?? 0) * .3, roll = max(q, this.gang === 1 ? gas * .34 : 0); let ziel = !this.motorAn ? 0 : !boden && gas ? 1 : this.schalt > .05 ? this.dreh * .8 : max(leer + gas * .1, .06 + roll * .9 + rutscht); this.dreh += (ziel - this.dreh) * zu(dt, ziel > this.dreh ? .075 : .1); this.rpm = this.dreh; this.gear = this.gang; this.load = this.schalt > .05 ? 0 : gas;
    if (this.motorAn && (sp || this.camD < 70)) { this.motorTon ??= au.engine('moped'); this.motorTon?.setVolume?.(sp ? .8 : .65); this.motorTon?.setRpm?.(klemm(this.dreh + (gas ? 0 : .008 * sin(this.tt * 9)), 0, 1)); this.motorTon?.setLoad?.(klemm(this.load * (this.s.m === 1 ? 1 : .9) + duck * .1, 0, 1)); this.motorTon?.setPos?.(this.pos); } else if (this.motorTon) { this.motorTon.stop?.(); this.motorTon = null; }
    if (this.gasAlt > .6 && gas < .05 && this.dreh > .72 && Math.random() < .5) { this.ton('schwalbe:patsch', { vol: .3, rate: zuf(.9, 1.15) }); this.puff = 2; } this.gasAlt = misch(this.gasAlt ?? 0, gas, zu(dt, .12)); // Fehlzündung beim Gaswegnehmen
    if (sp) { const los = this.lose > .3, kopf = this.surface === 'cobble', l = klemm(av / 16, 0, 1) * (boden ? 1 : 0); this._loop('rollen_kopf', kopf ? l * .75 : 0, .75 + av * .035); this._loop('rollen_kies', los ? l * .7 : 0, .8 + av * .025); this._loop('rollen', !kopf && !los ? l * .4 : 0, .8 + av * .02); this._loop('fahrtwind', klemm((av - 5) / 19, 0, 1) ** 1.6 * (.55 + duck * .4) + (boden ? 0 : .12), .8 + av * .018); const qu = boden && !los ? klemm(max(this.drift > .3 && av > 2.5 ? .35 + abs(this.beta) : 0, this.rutsch * abs(this.beta) * 1.6, (this.durch ?? 0) * .5), 0, .8) : 0; this._loop('skid', qu * .5, .85 + klemm(av / 22, 0, 1) * .3); this.schramm = max(0, (this.schramm ?? 0) - dt); this._loop('scrape', this.schramm > 0 ? klemm(this.schrammP.v * .04, .1, .6) : 0, .9 + av * .015); }
    // Hupe: solange gedrückt, kurzes Antippen klingt aus
    if (c.horn && !this.hupT) { this.hupT = .16; this.hupTon = this.camD > 160 ? null : au.play('horn_moped', { pos: this.pos, vol: .75, loop: true }); this.ctx.bus.emit('vehicle:horn', { v: this, x: this.pos.x, z: this.pos.z, art: 'hupe' }); } else if (this.hupT) { this.hupTon?.setPos?.(this.pos); this.hupT = max(.001, this.hupT - dt); if (!c.horn && this.hupT <= .001) { this.hupTon?.stop?.(.05); this.hupTon = null; this.hupT = 0; } }
  }

  // --- Teilchen: Zweitaktwölkchen, Staub, Reifenrauch, Spuren, Spritzwasser, Funken ---
  _partikel(dt, av) {
    if (this.camD > 70) return; const { s, controls: c, def: D } = this, fx = this.ctx.vehicles.fx, f = -sin(s.h), g = -cos(s.h), b = this.wb / 2, gas = max(0, c.throttle), los = this.lose > .2, boden = this.lR > 0 && !this.liegt, x = s.x - f * b, z = s.z - g * b, y = s.yR - s.cR * 0 + (s.cR ?? 0); if (this.mk?.dir || this.mk?.turbo > 0) { const r = this._rad ??= [[0, 0, 0]], k = this._heck ??= [0, 0, 0]; r[0][0] = x; r[0][1] = y; r[0][2] = z; k[0] = s.x - f * b * 1.5; k[1] = s.y + .3; k[2] = s.z - g * b * 1.5; this.mk.bild(dt, r, k); }
    if (this.motorAn) { this.auT = (this.auT ?? 0) - dt * (1.6 + this.dreh * 9 + gas * 5); while (this.puff > 0 || this.auT <= 0) { const stark = this.puff > 0; if (stark) this.puff--; else this.auT += 1; this.local(D.auspuff[0], D.auspuff[1], D.auspuff[2], A); const t = klemm(av / 16, 0, 1), m = misch(.35, .82, t), n = stark ? 2 : 1; // bei Tempo ein feiner Schleier, im Stand dicke Wolken
        for (let q = 0; q < n; q++) fx?.puff?.({ x: A.x + zuf(-.03, .03), y: A.y, z: A.z + zuf(-.03, .03), vx: this.vel.x * m - f * (.7 + gas) + zuf(-.16, .16), vy: zuf(.12, .45), vz: this.vel.z * m - g * (.7 + gas) + zuf(-.16, .16), color: stark ? '#a0a8b4' : '#adb4bd', s0: .06, s1: zuf(.5, .9) * (stark ? 1.6 : 1) * (1 - t * .3), life: zuf(.8, 1.6) * (stark ? 1.3 : 1) * (1 - t * .4), a: ((stark ? .42 : .3) + gas * .08) * (1 - t * .6), drag: 1.9, g: -.12 }); if (this.puff <= 0 && this.auT > 0) break; } }
    const hb = c.handbrake && av > 2 ? 1 : 0, sp = max(hb * .85, (this.rutsch ?? 0) * klemm(av / 6, 0, 1) * .7, (this.durch ?? 0) * .7); const sn = this.schnee && boden; fx?.skid?.(this, x, y, z, boden ? sn ? max(sp, min(.6, av * .2)) : sp : 0, sn ? .1 : .085, sn ? 2 : los); if ((los || sn) && boden && av > 1.5) fx?.skid?.(this.last, s.x + f * b, s.yF + s.cF, s.z + g * b, sn ? .4 : .25, .06, sn ? 2 : true); else fx?.skid?.(this.last, 0, 0, 0, 0); if (sn && av > 1.6) this._gestoeber(dt, av, sp, x, y, z, f, g);
    if ((this.pT = (this.pT ?? 0) - dt) > 0) return; this.pT = .03; if (boden) { const nass = !this.ctx.edition?.winter && /rain|storm/.test(this.ctx.sky?.weather ?? ''); if (sp > .5 && !los && av > 4 && (!nass || Math.random() < .3)) fx?.smoke?.(x, y + .1, z, this.vel.x, this.vel.z, (.42 + abs(this.beta) * .5) * (nass ? .6 : 1)); const q = (los ? klemm(av / 15, 0, .8) * min(1, this.lose) : this.surface === 'cobble' ? .02 : 0) + (los ? sp : 0); if (Math.random() < q) { this._staub(1, .1 + av * .006); if (sp > .4) this._staub(2, .16); }
      const w = this.ctx.sky?.weather; if ((w === 'rain' || w === 'storm') && av > 4 && Math.random() < av * .05) fx?.puff?.({ x: x - f * .2, y: y + .12, z: z - g * .2, vx: this.vel.x * .4, vy: 1.3, vz: this.vel.z * .4, life: .5, s0: .08, s1: .7, color: '#cfd8dc', a: .16, drag: 2.5, g: 3.5 }); if (this.water > .05 && av > 1.5) wolke(this.ctx, x, y + .1, z, zuf(-1.5, 1.5), zuf(1, 2.6), zuf(-1.5, 1.5), '#dcebee', .06, .5, .8, 9); }
    if (this.schramm > 0 && this.schrammP) { const P = this.schrammP; fx?.sparks?.(P.x, P.y, P.z, 0, 0, 2, min(4, P.v * .35)); }
  }

  /** Schneefahne: hinter dem Hinterrad, im Drift ein Fächer zur Außenseite, bei Tempo auch vorn ein wenig */
  _gestoeber(dt, av, sp, x, y, z, f, g) {
    const fx = this.ctx.vehicles.fx, spieler = this.driver === 'player', quer = klemm(this.beta ?? 0, -1, 1), t = klemm(av / 18, 0, 1); this.snT = (this.snT ?? 0) + dt * (spieler ? 16 + av * 5 + sp * 110 : 5 + av * .8); let n = min(8, this.snT | 0); this.snT -= this.snT | 0;
    while (n-- > 0) { const vorn = av > 9 && Math.random() < .22, k = vorn ? .4 : 1, s = quer * (3.2 + av * .22) * min(1, sp * 1.6 + .25), b = vorn ? this.wb : 0, korn = Math.random() < .62; fx?.puff?.({ x: x + f * b + zuf(-.07, .07), y: y + .05, z: z + g * b + zuf(-.07, .07), vx: this.vel.x * .32 - f * (.8 + av * .1) * k - g * s + zuf(-.6, .6), vy: (.55 + t * 1.5 + sp * 1.3) * zuf(.5, 1.25) * k, vz: this.vel.z * .32 - g * (.8 + av * .1) * k + f * s + zuf(-.6, .6), color: korn ? '#ffffff' : '#e6edf8', s0: korn ? zuf(.014, .036) : .08, s1: korn ? .016 : (zuf(.28, .6) + t * .5 + sp * .3) * k, life: korn ? zuf(.35, .8) : zuf(.35, .75) * (1 + sp * .4), a: korn ? .95 : (.2 + t * .16 + sp * .02) * k, g: korn ? 6 : 2, drag: korn ? .8 : 2.1 }); }
  }
  _staub(n, r) { if (!this.schnee) super._staub(n, r); } // unter Schnee staubt nichts Braunes

  // --- Stilpunkte ---
  /** Kunststück zu Ende: melden */
  _fertig(art, punkte, wert, einheit, mehr = {}) { this.stil = null; if (this.driver !== 'player' || this.liegt) return; const p = Math.round(punkte); if (p < 5) return; this.ctx.bus.emit('schwalbe:stil', { art, punkte: p, wert, einheit, v: this, ...mehr }); this._kunst({ art, weite: wert, zeit: wert, wert }); }
  _stilpunkte(dt, v, av) {
    const s = this.s, S = this._st0 ??= { sch: 0, schP: 0, dr: 0, drP: 0, fl: 0, nah: new Map(), nT: 0 }, roll = abs(s.neig), kontakt = this.wandT > 0; let live = null;
    if (roll > .52 && av > 6.5 && s.m === 0 && this.drift < .2 && !this.liegt) { S.sch += dt; S.schP += dt * (roll - .35) * av * 2.2; if (S.sch > .5) live = { art: 'schraeglage', punkte: S.schP | 0, wert: roll * 180 / PI }; } else if (S.sch) { if (roll < .4 || av < 6 || this.liegt) { if (S.sch > .8) this._fertig('schraeglage', S.schP, S.sch, 's'); S.sch = S.schP = 0; } }
    const be = abs(this.beta ?? 0); if (be > .2 && av > 3.5 && s.m !== 2 && !kontakt) { S.dr += dt; S.drP += dt * be * hypot(this.vel.x, this.vel.z) * 9; S.drP0 = .35; if (S.dr > .3) live = { art: 'drift', punkte: S.drP | 0, wert: be * 180 / PI }; } else if (S.dr && (S.drP0 -= dt) < 0) { if (S.dr > .4) this._fertig('drift', S.drP, S.dr, 's'); S.dr = S.drP = 0; }
    if (this.hebT && this.radM > 3) live = { art: 'hinterrad', punkte: this.radM * 1.4 | 0, wert: this.radM }; if (this.luft > .4) live = { art: 'sprung', punkte: this.luft * 45 + (this.hoehe ?? 0) * 12 | 0, wert: this.luft };
    if (av > 8 && !this.bremst && !kontakt) { S.fl += dt; if (S.fl > 20) { S.fl = 0; this._fertig('fluss', 25, 20, 's'); } } else if (av < 6 || this.bremst || kontakt) S.fl = 0; this.stil = live;
    if (kontakt) S.sperre = .6; S.sperre = (S.sperre ?? 0) - dt; if ((S.nT -= dt) > 0) return; const was = dt - S.nT; S.nT = .04; void was; if (av < 7.5) { S.nah.clear(); return; } // Knapp vorbei: Dinge, die seitlich dicht vorbeiziehen
    const fx = -sin(s.h), fz = -cos(s.h), W = this.dims.w / 2, seh = (key, x, z, r) => { const dx = x - s.x, dz = z - s.z, l = dx * fx + dz * fz, a = S.nah.get(key), gap = abs(dx * -fz + dz * fx) - W - r; if (a != null && a > 0 && l <= 0 && gap < .75 && gap > -.15 && !(S.sperre > 0)) { this._fertig('knapp', (1 - max(0, gap) / .75) * 18 + av * .9, max(0, gap), 'm'); this.ton('whoosh', { vol: .3, rate: 1.1 + av * .02 }); } S.nah.set(key, l); };
    for (const c of this.near) if (c.type === 'circle' && c.r < 1 && c.y1 > s.y + .5 && c.y0 < s.y + 1.2) seh(c, c.x, c.z, c.r); const nahe = (p) => abs(p.x - s.x) + abs(p.z - s.z) < 9 && abs(p.y - s.y) < 2.5; for (const o of this.ctx.vehicles?.list ?? []) if (o !== this && o.pos && nahe(o.pos)) { const k = abs(sin(o.heading - s.h)); seh(o, o.pos.x, o.pos.z, misch(o.dims.w, o.dims.l, k) / 2); } for (const p of this.ctx.peds?.list ?? []) { const q = p.pos ?? p.object3d?.position; if (q && nahe(q)) seh(p, q.x, q.z, .25); } if (S.nah.size > 60) S.nah.clear();
  }
  dispose() { this._stumm(); this.hupTon?.stop?.(); this.mo.dispose(); if (this.sozius) this.pillion(null); super.dispose(); }
}

/** Biegt die Punktliste in den nächsten m Metern ab? -1 links, 1 rechts, 0 nein. Beginnt beim nächstgelegenen Abschnitt; weiter als 30 m daneben zählt nicht */
export function abbiegen(p, x, z, m) {
  let b = 900, k = -1, ax = 0, az = 0; for (let i = 1; i < p.length; i++) { const u = p[i - 1], v = p[i], dx = v.x - u.x, dz = v.z - u.z, t = klemm(((x - u.x) * dx + (z - u.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), qx = u.x + dx * t, qz = u.z + dz * t, d = (qx - x) ** 2 + (qz - z) ** 2; if (d < b) { b = d; k = i; ax = qx; az = qz; } }
  if (k < 0) return 0; let hx = 0, hz = 0, sum = 0, s = 0; for (let i = k; i < p.length && s < m; i++) { const dx = p[i].x - ax, dz = p[i].z - az, l = hypot(dx, dz); if (l < 1) continue; if (hx || hz) { sum += atan2((hx * dz - hz * dx) / l, (hx * dx + hz * dz) / l); if (abs(sum) > .7) return sign(sum); } hx = dx / l; hz = dz / l; ax = p[i].x; az = p[i].z; s += l; } return 0;
}

/** kleines System, das nach allen anderen läuft: führt den Fahrer während eines Sturzes; in der Ich-Ansicht bleiben Horizont ruhig und Unterarme am Lenker */
class Reiter {
  static von(ctx) { if (!ctx._schwalbeReiter) { ctx._schwalbeReiter = new Reiter(ctx); ctx.systems?.push?.(ctx._schwalbeReiter); } return ctx._schwalbeReiter; }
  constructor(ctx) { this.id = 'schwalbe-reiter'; this.ctx = ctx; }
  late(dt) {
    const { player: p, cam, camera: c } = this.ctx, v = p?.vehicle, w = this.ab; if (w && (w !== v || !(w.sturzT > 0))) { this.ab = null; w._sturzSicht(false); if (cam?.mode === 'first') return; } // die Kamera steht in diesem Bild noch draußen: Arme allein erst ab dem nächsten
    if (!(v instanceof Schwalbe)) return; if (v.ichAb) this.ab = v; if (dt && v.sturzT > 0) v.sturzBild(dt);
    if (cam?.mode !== 'first' || cam.fn || cam.photo || v.sturzT > 0) return; const h = v.heading; Q.setFromAxisAngle(A.set(-sin(h), 0, -cos(h)), v.r.neig * .56); c.quaternion.premultiply(Q); // roll > 0 = links: Kopf bleibt aufrechter als das Moped
    if (p.visible && p.person?.bones) { p.object3d.visible = true; if (dt) arme(p.person); }
  }
}
const ARME = new Set([6, 7, 8, 9, 11, 12, 13, 14]);
/** nur Unterarme und Hände zeigen: alle anderen Knochen schrumpfen auf einen Punkt je Seite, schräg unter und hinter dem Auge (der Ärmel läuft dorthin aus) */
function arme(P) {
  const o = P.bones, g = P.scale || 1; for (let i = 0; i < o.length / 16; i++) if (!ARME.has(i)) { const k = i * 16; o.fill(0, k, k + 16); o[k + 12] = (i >= B.uaL && i < 15 ? -.27 : .27) / g; o[k + 13] = .78 / g; o[k + 14] = .12 / g; o[k + 15] = 1; } P.skeleton.boneTexture.needsUpdate = true;
}

// ---------------------------------------------------------------- Eigene Klänge
function klaenge(audio) {
  const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s; };
  const huell = (ac, out, v, t, a = .004, ab = 0) => { const g = ac.createGain(), n = ac.currentTime + ab; g.gain.setValueAtTime(0, ac.currentTime); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(v, n + a); g.gain.exponentialRampToValueAtTime(.0008, n + t); g.connect(out); return g; };
  // Kickstarter: Ratsche beschleunigt, zwei dumpfe Verdichtungen, dann fasst der Motor
  audio.register('schwalbe:kick', (ac, out) => { const alle = []; for (let i = 0; i < 9; i++) { const s = rausch(ac, .02), f = ac.createBiquadFilter(), t = .02 + Math.pow(i / 9, .8) * .2; f.type = 'bandpass'; f.frequency.value = 1900 + i * 90; f.Q.value = 6; s.connect(f).connect(huell(ac, out, .5, .022, .001, t)); s.start(ac.currentTime + t); alle.push(s); } for (const [t, v] of [[.1, .5], [.21, .8], [.27, .9]]) { const o = ac.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(150, ac.currentTime + t); o.frequency.exponentialRampToValueAtTime(55, ac.currentTime + t + .07); o.connect(huell(ac, out, v, .09, .004, t)); o.start(ac.currentTime + t); o.stop(ac.currentTime + t + .1); alle.push(o); } return { dur: .4, stop() { for (const s of alle) try { s.stop(); } catch { /* aus */ } } }; });
  audio.register('schwalbe:patsch', (ac, out, o = {}) => { const s = rausch(ac, .08), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900 * (o.rate ?? 1); s.connect(f).connect(huell(ac, out, 1, .075, .001)); s.start(); return { dur: .1, stop() { try { s.stop(); } catch { /* aus */ } } }; });
}

// ---------------------------------------------------------------- Anmeldung
export default async function register(ctx, vehicles) {
  const def = DEF; def.bau = undefined; def.seat = [0, 0, def.sz]; def.create = (c, o = {}) => new Schwalbe(c ?? ctx, 'schwalbe', def, o); def.type = 'schwalbe'; def.kind = 'moto';
  def.model = (c, o = {}) => baueSchwalbe(o.far ? 1 : 0, o.color ?? def.farben[0], { zubehoer: o.zubehoer }).stufe(o.far ? 2 : 1).object3d; // stehendes Schaustück
  // bikes.js meldet sein 'moped' vielleicht erst nach uns an: beide Namen bleiben auf dieser Definition stehen
  for (const t of ['schwalbe', 'moped']) Object.defineProperty(vehicles.types, t, { get: () => def, set() {}, enumerable: true, configurable: true });
  klaenge(ctx.audio); ctx.schwalbeTyp = { Schwalbe, def, FARBEN, TUNING };
}
