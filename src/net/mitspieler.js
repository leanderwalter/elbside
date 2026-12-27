// Ein Mitspieler: nimmt seine Zustandspakete an, spielt sie mit kleinem Puffer weich ab und zeigt ihn als Figur (Jacke und Mütze in seiner Farbe) oder am Steuer eines richtigen Fahrzeugs, dazu Namensschild und Marke.
// Uhr: aus Ankunft und Absendezeit wird der kleinste Abstand der letzten Sekunden gemerkt (das schnellste Paket lügt am wenigsten), gezeigt wird die Zeit davor, 120 bis 260 ms je nach Schwankung der Leitung. Fehlt Nachschub, rechnet die Figur bis zu 0,4 s
// mit ihrem Tempo weiter, bleibt dann stehen und verschwindet nach 2,5 s. Kommt sie wieder, gleitet sie ohne Ruck auf die richtige Bahn; Teleports (Zähler im Paket) springen.
// Fahrzeuge sind echte Fahrzeuge des Fuhrparks, stehen aber in vehicles.gaeste statt in vehicles.list. Damit kennt sie niemand: kein Klauen, kein Beschuss, kein Verkehr, kein Speichern. Nur mit dem eigenen Wagen stoßen sie zusammen (vehicles._gastPaare, collidePair).
// Zusammenstoß: Jeder Rechner bestimmt nur über seinen eigenen Wagen und gibt ihm seinen Anteil am Stoß. Damit beide denselben Stoß sehen, darf der andere hier nicht zu alt sein: Sind beide im Fahrzeug und nah beieinander, zeigt #vorne ihn nicht mehr 120 ms später,
// sondern aus dem neuesten Paket auf jetzt hochgerechnet. Was er selbst abbekommt, zeigt #angestossen sofort und lässt es ausklingen, sobald seine echte Bahn da ist. Dazu geht der Stoß als Nachricht hinüber: Hat es drüben nicht oder zu schwach gekracht, holt stossRein das nach.
import * as THREE from 'three';
import { lies, leer, POSEN, F } from './paket.js';
import { Drift } from '../vehicles/drift.js';
import { Chute } from '../player/chute.js';
import { ARTEN, FOLGE } from '../player/waffen-arten.js';
import { pistole as haltung } from '../life/people-anim.js';

const N = 32, WEITER = 400, WEG = 2500, SITZ = .36, NAH = 60, klemm = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), zu = (dt, k) => 1 - Math.exp(-k * dt);
const E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), A = new THREE.Vector3(), B = new THREE.Vector3(), O = new THREE.Vector3(), HOCH = new THREE.Vector3(0, 1, 0), NULL = new THREE.Vector3(), roh = leer();
/** Farben der drei Plätze: Schild, Marke, Jacke, Mütze. Vergeben werden sie vom Gastgeber, so sieht jeder dieselben */
export const FARBEN = [{ c: '#c8372b', name: 'Rot' }, { c: '#2a68c4', name: 'Blau' }, { c: '#dfa21b', name: 'Gelb' }];
const LEUTE = [{ seed: 11, hair: 'fade', hairColor: '#4a2f1c', skin: '#e0ac86' }, { seed: 23, hair: 'fade', hairColor: '#1d1713', skin: '#c98f68' }, { seed: 37, hair: 'fade', hairColor: '#a9773f', skin: '#e6b794' }];
const STUMM = { emit() {}, on: () => () => {}, once: () => () => {}, off() {} }, KEINE_KAMERA = { shake() {} };
/** Spielkontext für alles, was einem Mitspieler gehört: gleiche Welt, aber seine Ereignisse gehen hier niemanden an und wackeln nicht an unserer Kamera */
const gastCtx = (ctx) => ctx._gastCtx ??= Object.create(ctx, { bus: { value: STUMM }, cam: { value: KEINE_KAMERA } });

let pistole = null;
function waffe() { if (!pistole) { const m = new THREE.MeshStandardMaterial({ color: '#23262a', roughness: .45, metalness: .6 }), l = new THREE.BoxGeometry(.03, .042, .19).translate(0, .045, -.09), g = new THREE.BoxGeometry(.028, .11, .044).translate(0, -.02, .005), p = [], n = [], ix = []; for (const q of [l, g]) { const o = p.length / 3; p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); for (const i of q.index.array) ix.push(i + o); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); G.setIndex(ix); pistole = { G, m }; } return new THREE.Mesh(pistole.G, pistole.m); }
const eintrag = () => Object.assign(leer(), { q: new THREE.Quaternion(), schnitt: false });

export class Mitspieler {
  constructor(ctx, id, name, platz) {
    this.ctx = ctx; this.gast = gastCtx(ctx); this.id = id; this.name = name; this.platz = platz; this.tut = null; this.beschr = null; this.ring = Array.from({ length: N }, eintrag); this.n = 0; this.kopf = -1; this.uhr = 0; this.uhrDa = false; this.min = [Infinity, Infinity]; this.minT = 0; this.zitter = 0; this.empfang = -1e9;
    this.laufzeit = 15; this.umlauf = []; this.vor = 0; this.vT0 = -1; this.vp = new THREE.Vector3(); this.vv = new THREE.Vector3(); this.vf = new THREE.Vector3(); this.vq = new THREE.Quaternion(); this.sv = new THREE.Vector3(); this.sp = new THREE.Vector3(); this.sT = 0; this.raus = null; this.erlitten = { x: 0, z: 0, t: 0 }; this.S = eintrag(); this.pos = new THREE.Vector3(); this.vel = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.fehler = new THREE.Vector3(); this.weiter = false; this.heading = 0; this.da = false; this.sicht = false; this.fig = null; this.halt = ''; this.gang = -1; this.v = null; this.vNr = -1; this.vT = 0; this.schirm = null; this.taumel = 0; this.wink = 0; this.seit = 0; this.stat = { pakete: 0, schlecht: 0, sprung: 0 };
  }
  get farbe() { return FARBEN[this.platz].c; }

  // ---------------------------------------------------------------- Annahme
  nimm(d) {
    if (!lies(d, roh)) { this.stat.schlecht++; return false; } const j = performance.now(), ab = j - roh.t, v = this.kopf >= 0 ? this.ring[this.kopf] : null; this.empfang = j;
    if (v && (roh.t <= v.t || roh.t - v.t > 60000)) { if (Math.abs(roh.t - v.t) < 3000) return false; this.#leeren(); } // überholt; oder drüben neu gestartet
    if (j - this.minT > 4000) { this.min[1] = this.min[0]; this.min[0] = ab; this.minT = j; } else if (ab < this.min[0]) this.min[0] = ab; this.zitter = Math.max(ab - Math.min(this.min[0], this.min[1]), this.zitter * .985);
    const p = this.n ? this.ring[this.kopf] : null; this.kopf = (this.kopf + 1) % N; const e = this.ring[this.kopf]; this.n = Math.min(N, this.n + 1); for (const k in roh) if (k !== 'e') e[k] = roh[k]; for (let i = 0; i < 8; i++) e.e[i] = roh.e[i]; e.q.setFromEuler(E.set(roh.n, roh.h, roh.r));
    const T = p ? (e.t - p.t) / 1000 : 0; e.schnitt = !p || e.sprung !== p.sprung || e.art !== p.art || e.art === 1 && e.fz !== p.fz || Math.hypot(e.x - p.x, e.y - p.y, e.z - p.z) > 12 + 1.6 * T * Math.max(Math.hypot(p.vx, p.vy, p.vz), Math.hypot(e.vx, e.vy, e.vz)); e.wr = e.schnitt || !(T > .005 && T < .3) ? 0 : klemm(wrap(e.h - p.h) / T, -5, 5);
    if (p && (this.sv.x || this.sv.z)) { const l = this.sv.x ** 2 + this.sv.z ** 2; if (l > .01 && !e.schnitt) this.sv.multiplyScalar(1 - klemm(((e.vx - p.vx) * this.sv.x + (e.vz - p.vz) * this.sv.z) / l, 0, 1)); } /* der Stoß ist in seiner echten Bahn angekommen */ this.stat.pakete++; return true;
  }
  #leeren() { this.n = 0; this.kopf = -1; this.uhrDa = false; this.min[0] = this.min[1] = Infinity; this.minT = 0; this.zitter = 0; }
  get verzug() { return klemm(105 + this.zitter, 120, 260); }

  // ---------------------------------------------------------------- Abspielen
  /** Uhr stellen und Lage für diesen Augenblick bestimmen: this.pos, q, vel, S (übrige Werte) */
  #lage(real) {
    const j = performance.now(), ziel = j - Math.min(this.min[0], this.min[1]) - this.verzug; if (!this.uhrDa || Math.abs(ziel - this.uhr) > 400) { this.uhr = ziel; this.uhrDa = true; } else { this.uhr += real * 1000; const f = ziel - this.uhr; this.uhr += klemm(f * Math.min(1, real * 2), -real * 60, real * 60); } // höchstens 6 % schneller oder langsamer, das sieht niemand
    const R = this.ring, k0 = this.kopf; let b = R[k0], a = null, t = this.uhr; for (let i = 1; i < this.n && b.t > t; i++) { const q = R[(k0 - i + N) % N]; if (q.t <= t) { a = q; break; } b = q; }
    const S = this.S, P = O, V = this.vel; let sprung = false; if (t >= b.t) { // nichts Neueres da: ein Stück weiterrechnen
      const s = Math.min(t - b.t, WEITER) / 1000; P.set(b.x + b.vx * s, b.y + b.vy * s, b.z + b.vz * s); V.set(b.vx, b.vy, b.vz); if (t - b.t > WEITER) V.set(0, 0, 0); this.q.copy(b.q); this.#werte(b, b, 0); sprung = this.letzt !== b && b.schnitt && this.letzt !== undefined; this.letzt = b; this.weiter = true;
    } else if (!a) { P.set(b.x, b.y, b.z); V.set(0, 0, 0); this.q.copy(b.q); this.#werte(b, b, 0); sprung = true; this.letzt = b; }
    else if (b.schnitt) { P.set(a.x, a.y, a.z); V.set(0, 0, 0); this.q.copy(a.q); this.#werte(a, a, 0); sprung = this.letzt !== a && a.schnitt; this.letzt = a; }
    else { // kubisch nach Hermite: Lage und Tempo stimmen an beiden Enden; passt das gemeldete Tempo nicht zum Weg (angestoßen, Zeitlupe), zählt der Weg
      const T = (b.t - a.t) / 1000, u = (t - a.t) / 1000 / T, dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz) * .4 + .12, ok = Math.hypot(a.vx * T - dx, a.vy * T - dy, a.vz * T - dz) < l && Math.hypot(b.vx * T - dx, b.vy * T - dy, b.vz * T - dz) < l;
      if (ok) { const u2 = u * u, u3 = u2 * u, h1 = u3 - 2 * u2 + u, h2 = -2 * u3 + 3 * u2, h3 = u3 - u2, d1 = 3 * u2 - 4 * u + 1, d2 = 6 * u - 6 * u2, d3 = 3 * u2 - 2 * u; P.set(a.x + h1 * T * a.vx + h2 * dx + h3 * T * b.vx, a.y + h1 * T * a.vy + h2 * dy + h3 * T * b.vy, a.z + h1 * T * a.vz + h2 * dz + h3 * T * b.vz); V.set(d1 * a.vx + d2 * dx / T + d3 * b.vx, d1 * a.vy + d2 * dy / T + d3 * b.vy, d1 * a.vz + d2 * dz / T + d3 * b.vz); }
      else { P.set(a.x + dx * u, a.y + dy * u, a.z + dz * u); V.set(dx, dy, dz).multiplyScalar(1 / T); }
      this.q.slerpQuaternions(a.q, b.q, u); this.#werte(a, b, u); if (this.weiter) { this.weiter = false; if (this.da) { this.fehler.copy(this.pos).addScaledVector(V, real).sub(P); if (this.fehler.lengthSq() > 64) this.fehler.set(0, 0, 0); } } sprung = this.letzt !== a && a.schnitt; this.letzt = a;
    }
    if (sprung) { this.fehler.set(0, 0, 0); this.stat.sprung++; } else this.fehler.multiplyScalar(Math.exp(-7 * real)); this.pos.copy(P).add(this.fehler); this.#vorne(ziel + this.verzug + this.laufzeit, real, sprung, !(b.schnitt && t < R[k0].t)); this.#nachstoss(real, sprung); this.#abstand(real); E.setFromQuaternion(this.q, 'YXZ'); S.h = this.heading = E.y; S.n = E.x; S.r = E.z; return sprung;
  }
  /** Coup zu zweit: Beide beginnen auf demselben Fleck und stoßen dort nicht zusammen. Solange er hier drinsteckt, wird er ein Stück daneben gezeigt */
  #abstand(real) {
    const P = this.ctx.player, v = P?.vehicle, p = v?.pos ?? P?.pos; let z = 0; if (this.ctx.coup && this.coup && p) { const nah = v?.kind === 'heli' || this.v?.kind === 'heli' ? 13 : v || this.S.art === 1 ? (v?.dims?.w ?? .8) / 2 + (this.v?.dims?.w ?? .8) / 2 + .7 : .95, d = Math.hypot(p.x - this.pos.x, p.y - this.pos.y, p.z - this.pos.z); z = nah * klemm(2 - d / nah, 0, 1) * (this.platz > (this.ctx.zusammen.platz ?? 0) ? 1 : -1); }
    this.quer = (this.quer ?? 0) + (z - (this.quer ?? 0)) * zu(real, 3); if (Math.abs(this.quer) < .01) return; const h = v?.heading ?? P.heading; this.pos.x += Math.cos(h) * this.quer; this.pos.z -= Math.sin(h) * this.quer;
  }
  /** nah am eigenen Wagen: seine Lage jetzt statt vorhin, aus dem neuesten Paket mit Tempo und Drehung hochgerechnet; this.vor blendet weich zwischen beidem */
  #vorne(jetzt, real, sprung, ok) {
    const pv = this.ctx.player?.vehicle, b = this.ring[this.kopf], nah = !!pv?.core && pv.driver === 'player' && b.art === 1 && Math.hypot(this.pos.x - pv.pos.x, this.pos.z - pv.pos.z) < 60 + 1.5 * Math.hypot(this.vel.x - pv.vel.x, this.vel.z - pv.vel.z); this.nah = nah; this.vor = sprung ? +nah : klemm(this.vor + (nah ? 1.4 : -1.4) * real, 0, 1); if (!this.vor || !ok) { this.vT0 = -1; return; }
    const roh = (jetzt - b.t) / 1000, s = klemm(roh, 0, WEITER / 1000), w = b.wr * Math.min(s, .2), c = Math.cos(w), n = Math.sin(w), c2 = Math.cos(w / 2), n2 = Math.sin(w / 2); A.set(b.x + (b.vx * c2 + b.vz * n2) * s, b.y + b.vy * s, b.z + (b.vz * c2 - b.vx * n2) * s); Q.setFromAxisAngle(HOCH, w).multiply(b.q);
    if (this.vT0 < 0 || sprung) { this.vf.set(0, 0, 0); this.vq.copy(Q); } else { if (this.vT0 !== b.t) { this.vf.copy(this.vp).addScaledVector(this.vv, real).sub(A); if (this.vf.lengthSq() > 64) this.vf.set(0, 0, 0); } this.vf.multiplyScalar(Math.exp(-12 * real)); this.vq.slerp(Q, zu(real, 25)); } this.vT0 = b.t;
    this.vp.copy(A).add(this.vf); if (roh > WEITER / 1000) this.vv.set(0, 0, 0); else this.vv.set(b.vx * c + b.vz * n, b.vy, b.vz * c - b.vx * n); const k = this.vor * this.vor * (3 - 2 * this.vor); this.pos.lerp(this.vp, k); this.vel.lerp(this.vv, k); this.q.slerp(this.vq, k);
  }
  /** angestoßen: sofort zeigen, was drüben erst gleich passiert, dann in die echte Bahn zurückgleiten */
  #nachstoss(real, sprung) {
    if (sprung) { this.sT = 0; this.sv.set(0, 0, 0); this.sp.set(0, 0, 0); return; } const V = this.sv, P = this.sp; if (V.x || V.z) { P.addScaledVector(V, real); if (this.sT < .3) V.multiplyScalar(Math.exp(-14 * real)); if (V.lengthSq() < 1e-4) V.set(0, 0, 0); } if (this.sT > 0) this.sT -= real; if (this.sT < .3) P.multiplyScalar(Math.exp(-6 * real)); this.pos.add(P); this.vel.add(V);
  }
  /** aus collidePair: der eigene Wagen hat seinem diesen Impuls gegeben (N·s), mb = 1/Masse oder 0 (steht fest), rx/rz = Stelle neben seinem Schwerpunkt */
  #angestossen(ix, iz, mb, rx, rz) {
    const j = performance.now(), L = this.erlitten; if (j - L.t > 500) L.x = L.z = 0; L.x -= ix; L.z -= iz; L.t = j; if (!mb) return; this.sv.x += ix * mb; this.sv.z += iz * mb; if (this.sv.lengthSq() > 900) this.sv.setLength(30); if (Math.hypot(ix, iz) * mb > .8) this.sT = .42; /* nur ein echter Schlag wird gehalten; drücken beide mit Vollgas gegeneinander, liefe er sonst immer weiter weg */ const r = this.raus ??= { x: 0, z: 0, rx, rz, mb, ab: j + 60 }; r.x += ix; r.z += iz;
  }
  /** Echo da: Die halbe Umlaufzeit ist der Weg einer Nachricht; das schnellste der letzten acht zählt, wie bei der Uhr */
  echo(ms) { if (!(ms >= 0 && ms < 1500)) return; const U = this.umlauf; U.push(ms); if (U.length > 8) U.shift(); this.laufzeit = Math.min(150, Math.min(...U) / 2); }
  /** fertig gesammelter Stoß für die Leitung, sonst null; leichtes Anlehnen bleibt hier */
  stossRaus() { const r = this.raus; if (!r || performance.now() < r.ab) return null; this.raus = null; return Math.hypot(r.x, r.z) * r.mb < 1 || !this.beschr ? null : { k: 'stoss', nr: this.beschr.nr, x: Math.round(r.x), z: Math.round(r.z), rx: +r.rx.toFixed(2), rz: +r.rz.toFixed(2) }; }
  /** Er meldet, dass er uns gerammt hat. Was wir davon nicht schon selbst gespürt haben, kommt jetzt dazu */
  stossRein(d, nr) {
    const v = this.ctx.player?.vehicle, z = [d.x, d.z, d.rx, d.rz]; if (!z.every(Number.isFinite) || d.nr !== nr || !v?.core || v.driver !== 'player' || v.kinematic || v.solid === false || this.ctx.paused || !this.v || this.v.drin !== false || Math.hypot(this.pos.x - v.pos.x, this.pos.z - v.pos.z) > v.rad + this.v.rad + 8) return;
    const l = Math.hypot(d.x, d.z); if (l < 1) return; const nx = d.x / l, nz = d.z / l, L = this.erlitten, hatte = performance.now() - L.t < 500 ? L.x * nx + L.z * nz : 0, J = Math.min(l, v.mass * 30) - Math.max(0, hatte); if (J < l * .3 || J < v.mass * .8) return; this.stat.nachgeholt = (this.stat.nachgeholt ?? 0) + 1;
    const x = v.p.x + klemm(d.rx, -v.rad, v.rad), z2 = v.p.z + klemm(d.rz, -v.rad, v.rad); v.wake(); v.impulse(nx * J, 0, nz * J, x, v.p.y - v.com.y * .25, z2); v.bumped = .35; v._crash(J / v.mass, x, v.p.y, z2, null, this.v); const r = this.raus; this.#angestossen(-nx * J, -nz * J, 1 / this.v.mass, 0, 0); this.raus = r; /* er hat dabei Schwung verloren: gleich so zeigen, sonst rammt er uns hier ein zweites Mal */
  }
  /** Was er in der Hand hat: das echte Modell (Geometrie und Material gehören player/waffe-bild.js, hier nur Kopien der Netze), sonst der graue Klotz. Grobes und alles im Anschlag hält er mit beiden Händen vor sich */
  #ruest(p, id) {
    if (this.hand) p.hold?.(null, 'right'); this.hand = null; this.handId = id; const Z = this.zeigt ??= { z: 1, hoch: 0, yaw: 0, pitch: 0, steh: 0, rueck: 0, laden: null, vor: 0, nah: 0, tief: 0, fahrt: false, ph: 0, lauf: 0 }; if (p.body) p.body.zusatz = null; if (!id) return;
    const B = this.ctx.waffe?.bild; let g = null; try { g = B?._modell && (B.modelle[id] ??= B._modell(id))?.gun?.clone(); } catch (e) { console.warn('[mitspieler] Waffe', id, e); } if (g) { g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.traverse((o) => { o.visible = true; if (o.isMesh) o.castShadow = false; }); this.ctx.programme?.vorrat?.(g); }
    this.hand = g || waffe(); p.hold?.(this.hand, 'right'); const T = ARTEN[id].stuetz ?? [0, 0]; Z.vor = T[0]; Z.nah = T[1]; Z.tief = T[2] ?? 0; Z.hoch = 0; if (p.body) p.body.zusatz = (R) => haltung(R, Z);
  }
  #werte(a, b, u) { const S = this.S; S.art = a.art; S.wa = a.wa; S.wz = u > .5 ? b.wz : a.wz; S.wn = misch(a.wn, b.wn, u); S.f = u > .5 ? b.f : a.f; S.fz = a.fz; S.pose = u > .5 ? b.pose : a.pose; S.lenk = misch(a.lenk, b.lenk, u); S.gas = misch(a.gas, b.gas, u); S.dreh = misch(a.dreh, b.dreh, u); for (let i = 0; i < 8; i++) S.e[i] = misch(a.e[i], b.e[i], u); }

  /** je Bild, nach den Bewegungen und vor der Kamera; dt immer die echte Zeit: Die anderen laufen weiter, auch wenn hier Pause ist */
  bild(real) {
    const j = performance.now(), alt = j - this.empfang; if (!this.n || alt > WEG) { if (this.da) this.#verstecken(); this.da = false; return; } const dt = Math.min(.05, real), sprung = this.#lage(real), S = this.S, C = this.ctx.camera.position; this.da = true; this.dist = Math.hypot(this.pos.x - C.x, this.pos.y - C.y, this.pos.z - C.z); { const w = this.sicht; this.sicht = !(S.f & F.weg); if (this.sicht && !w) this.seit = j; }
    if (!this.sicht) { this.#verstecken(); return; } this.wink -= real; if (S.art === 1) this.#fahren(dt, sprung); else this.#laufen(dt, sprung);
  }
  #verstecken() { if (this.fig) this.fig.object3d.visible = false; if (this.v) this.#wagenWeg(); this.#schirmZu(); }

  // ---------------------------------------------------------------- Figur
  #figur() {
    if (this.fig) return this.fig; const c = this.farbe, p = this.fig = this.ctx.people.make({ ...LEUTE[this.platz], figur: 'held', outfit: 'held', female: false, age: 29, height: 1.84, color: c, glasses: null, hat: { k: 'muetze', c, c2: '#f1e8d4', pom: '#f1e8d4' }, fern: true }); p.object3d.name = 'mitspieler'; p.object3d.rotation.order = 'YXZ'; this.ctx.scene.add(p.object3d); this.ctx.programme?.ding?.(p.object3d, null, true); this.halt = ''; this.gang = -1; this.hand = null; return p;
  }
  #haltung(n, o) { if (this.halt === n) return; this.halt = n; this.gang = -1; this.fig.play(n, o); }
  /** Farbe gewechselt (Gastgeber hat neu verteilt) */
  umfaerben(platz) { if (platz === this.platz) return; this.platz = platz; const v = this.v; if (v) this.#wagenWeg(); this.#figurWeg(); }
  #figurWeg() { const p = this.fig; if (!p) return; this.fig = null; p.object3d.removeFromParent(); p.dispose?.(); }
  #laufen(dt, sprung) {
    const S = this.S, p = this.#figur(), o = p.object3d, pose = POSEN[S.pose], v = this.v; if (v) { if (v.driver) this.#aussteigen(v); const d = Math.hypot(v.pos.x - this.pos.x, v.pos.z - this.pos.z); if (sprung && d > 60 || d > 250 || !v.steht) this.#wagenWeg(); else this.#stehen(v, dt); }
    if (o.parent !== this.ctx.scene) this.ctx.scene.add(o); o.visible = this.dist < 700; o.scale.setScalar(1); if (this.wink > 0 && pose !== 'geht') this.wink = 0;
    if (pose === 'geht') { const w = klemm(S.e[0], 0, 1) * 12; if (this.halt !== 'geht') { this.halt = 'geht'; this.gang = -1; p.play('idle'); } if (this.gang < 0 || Math.abs(w - this.gang) > .04 || w < .1 && this.gang) { this.gang = w < .1 ? 0 : w; p.setSpeed(this.gang); } } else this.#haltung(pose === 'taumel' ? 'fall' : pose);
    if (pose === 'taumel') { this.taumel += wrap(S.e[1] * Math.PI - this.taumel) * zu(dt, 18); const a = this.taumel, h = .22 + .68 * (1 - Math.abs(Math.sin(a)) * (S.f & F.boden ? 1 : .4)); o.quaternion.setFromEuler(E.set(a, S.h, 0)); A.set(0, .9, 0).applyQuaternion(o.quaternion); o.position.set(this.pos.x - A.x, this.pos.y + h - A.y, this.pos.z - A.z); }
    else { this.taumel = 0; const f = pose === 'skydive', c = pose === 'chute', rx = f ? -S.n : c ? -S.n * .5 : S.n, rz = f ? S.r : c ? S.r * 1.1 : S.r; o.quaternion.setFromEuler(E.set(rx, S.h, rz)); o.position.copy(this.pos); if (f || c) { A.set(0, .95, 0).applyQuaternion(o.quaternion); o.position.sub(A); o.position.y += .95; } else if (pose === 'sit') this.ctx.weihnachtsmarkt?.rad?.gast(this, o); /* fährt im Riesenrad mit */ }
    if (pose === 'chute') this.#schirmAuf(dt); else this.#schirmZu(); const w = (S.f & F.waffe) && pose === 'geht' ? FOLGE[S.wa - 1] ?? 'pistole' : null; if (w !== (this.hand ? this.handId : null)) this.#ruest(p, w); if (this.hand) { this.hand.visible = this.dist < 90; const Z = this.zeigt; Z.hoch += ((S.wz || ARTEN[w].art === 'krass' && this.gang < 4 ? 1 : 0) - Z.hoch) * zu(dt, 10); Z.pitch += ((S.wz ? S.wn : -.25) - Z.pitch) * zu(dt, 12); } if (p.ctl && pose === 'chute') { p.ctl.steer = S.lenk; p.ctl.flare = S.gas; } if (o.visible) p.update(dt);
  }
  #schirmAuf(dt) { const pl = this.pl ??= { pos: new THREE.Vector3(), vel: this.vel, heading: 0, mode: 'foot', anim() {}, prompt() {}, person: null }, c = this.schirm ??= new Chute(this.gast, pl); pl.pos.copy(this.pos); pl.heading = this.S.h; if (pl.mode !== 'chute') { c.deploy(true); c.above = 99; } c.open = klemm(this.S.e[2], .01, 1); c.tilt = this.S.n; c.bank = this.S.r; c.late(dt); }
  #schirmZu() { const c = this.schirm; if (!c || this.pl.mode === 'foot') return; this.pl.mode = 'foot'; c.reset(); }
  /** hebt die Hand */
  winkt() { if (!this.fig || !this.sicht) return; const p = this.fig; if (this.S.art === 0 && POSEN[this.S.pose] === 'geht') { p.play('wave', { once: true }); this.gang = -1; this.wink = 2; } this.huhu = performance.now() + 2200; }

  // ---------------------------------------------------------------- Fahrzeug
  #wagenWeg() { const v = this.v; if (!v) return; this.#aussteigen(v); this.v = null; this.vNr = -1; this.ctx.vehicles.remove(v); }
  /** Die Figur kommt heraus, der Wagen bleibt als Kulisse stehen */
  #aussteigen(v) { const p = this.fig; v.person = null; if (v.boat) { if (v.rider) v.rider = null; } else if (v.setFahrer) v.setFahrer(null); v.driver = null; v.brennt = 0; if ('alt' in v) v.alt = null; v.siren = false; const c = v.controls; c.throttle = c.steer = c.brake = 0; c.horn = false; c.handbrake = 1; if (p) { this.ctx.scene.add(p.object3d); p.object3d.visible = false; } this.halt = ''; this.ctx.vehicles._silence(v); }
  #einsteigen(v) { const p = this.#figur(); this.halt = ''; if (this.hand) this.#ruest(p, null); this.#schirmZu(); p.object3d.visible = true; p.object3d.rotation.set(0, 0, 0); p.object3d.scale.setScalar(1); if (v.boat && v.dims.l < 12) v.setRider(p); /* auf den großen Schiffen wirft das Boot fremde Figuren wieder hinaus, da stellen wir sie selbst hin */ else if (v.setFahrer) { v.setFahrer(p, false); v.alt = 'npc'; } else { v.person = p; const h = v.pose ?? v.def.pose ?? 'drive'; if (v.kind === 'plane' && h === 'drive') { this.#haltung('row', { seat: .2 }); (p.ctl ??= {}).phase = 4.79; p.object3d.scale.setScalar(v.type === 'gleiter' ? .66 : .9); /* Beine lang und etwas kleiner: Die Rümpfe sind eng, sonst hängen die Füße unten heraus */ } else { this.#haltung(h); if (v.kind === 'car' && h === 'drive' && v.dims.h < 1.46) p.object3d.scale.setScalar(v.dims.h < 1.3 ? .85 : .92); /* flache Wagen: sonst schaut die Bommel durchs Dach */ } } v.driver = 'npc'; }
  #fahren(dt, sprung) {
    const S = this.S, D = this.beschr; let v = this.v; if (v && (this.vNr !== S.fz || v.removed)) { this.#wagenWeg(); v = null; }
    if (!v) { if (!D || D.nr !== S.fz || (this.vT -= dt) > 0) { if (this.fig) this.fig.object3d.visible = false; return; } this.vT = .5; v = this.ctx.vehicles.spawn(D.typ, this.pos.x, this.pos.z, S.h, { y: this.pos.y, gast: this.gast, temp: true, color: D.farbe ?? undefined, seed: 3 + this.platz, zubehoer: D.teile, tuning: {} }); if (!v) return; v.kinematic = true; v.takeable = v.enterable = false; v.drin = true; v.anstoss = (...a) => this.#angestossen(...a); if (v.setFahrer) { v.rutsch ??= 0; v.lose ??= 0; } /* setzt sonst erst die Fahrphysik, die hier nie läuft */ this.v = v; this.vNr = D.nr; }
    if (!v.driver) this.#einsteigen(v); const c = v.controls, f = S.f, boden = !!(f & F.boden); v.steht = boden; c.steer = S.lenk; c.throttle = S.gas; c.brake = f & F.bremse ? 1 : 0; c.handbrake = f & F.handbremse ? 1 : 0; c.horn = !!(f & F.hupe); v.braking = !!c.brake; const li = !!(f & F.links), re = !!(f & F.rechts); v.blink = li && re ? 2 : li ? -1 : re ? 1 : 0;
    if (v.lichtModus) v.lichtModus = f & F.licht ? 'an' : 'aus'; else v.lightMode = f & F.licht ? 'on' : 'off'; v.siren = !!(f & F.sirene) && !!v.def.siren; v.brennt = f & F.brennt ? 1 : 0; v.fest = !!(f & F.pause); if (sprung) v.drin = true; this.schnitt = sprung; /* gesprungen: keine Reifenspur quer durch die Stadt */ this.#stelle(v, dt, boden); this.schnitt = false;
    const p = this.fig, o = p.object3d; if (v.boat ? v.dims.l >= 12 : !v.setFahrer) { // Auto, Flieger, Schiff: auf den Sitz (Zweirad, Pferd und Boot setzen ihre Figur selbst)
      o.visible = this.dist < 90 && v.object3d.visible; if (o.visible) { if (o.parent !== this.ctx.scene) this.ctx.scene.add(o); o.quaternion.copy(v.object3d.quaternion); if (v.seat) A.copy(v.seat); else A.set(0, 0, 0); if (this.halt === 'drive') A.y -= SITZ; else if (this.halt === 'row') A.y += (v.type === 'gleiter' ? .22 : .4) - .2 * o.scale.y; o.position.copy(A.applyQuaternion(o.quaternion)).add(v.object3d.position); if (v.seatHeading) o.quaternion.multiply(Q.setFromAxisAngle(HOCH, v.seatHeading)); if (p.ctl) p.ctl.steer = misch(p.ctl.steer ?? 0, S.lenk, zu(dt, 9)); p.update(dt); } }
    this.#ton(v, dt);
  }
  /** abgestellt: steht einfach da */
  #stehen(v, dt) { const { pos, vel, S } = this, L = this.S0 ??= leer(); L.h = v.heading; L.n = v.pitch; L.r = v.roll; L.f = F.boden; L.e[3] = v.boat ? 1 : 0; this.S = L; this.pos = v.pos; this.vel = NULL; this.#stelle(v, dt, true); this.S = S; this.pos = pos; this.vel = vel; }
  /** Lage von außen setzen, wie Vehicle.kin, aber mit bekanntem Tempo und eigenen Zusatzwerten */
  #stelle(v, dt, boden) {
    const S = this.S, e = S.e, u = v._pub, o = v.object3d, V = this.vel, C = this.ctx.camera.position; v.pos.copy(this.pos); v.vel.copy(V); v.heading = S.h; v.pitch = S.n; v.roll = S.r; v._set(this.pos.x, this.pos.y, this.pos.z, S.h, S.n, S.r); if (u) { u.x = v.pos.x; u.y = v.pos.y; u.z = v.pos.z; u.h = S.h; } o.position.copy(v.pos); o.quaternion.copy(v.q); const d = v.dist = v.camDist = o.position.distanceTo(C); v.age += dt; if ('tt' in v) v.tt += dt;
    v.speed = -(V.x * v.B.x + V.y * v.B.y + V.z * v.B.z); v.wheelsOnGround = boden ? v.wheels?.length || 2 : 0; v.load = Math.abs(S.gas);
    const dir = Math.round(e[0] * 4), st = Math.round(e[1] * 4), art = Math.round(e[2] * 4); if (v.wheeled || v.setFahrer && v.kind === 'moto') { if (dir || art) { const m = v.mk ??= new Drift(v); m.dir = Math.sign(dir); m.stufe = klemm(st, 0, 3); m.art = klemm(art, 0, 3); m.turbo = art ? .5 : 0; m.luft = boden ? 0 : 1; } else if (v.mk) { v.mk.dir = 0; v.mk.turbo = 0; } }
    if (v.setFahrer) { v._kl = S.r; if (v.type === 'schwalbe') v.lR = v.lF = boden ? 1 : 0; v.surface = 'asphalt'; v.visual(dt); if (v.type === 'pferd' && !dt) v._rahmen?.(); }
    else if (v.boat) this.#boot(v, dt, d);
    else if (v.wheeled) {
      v.steerAngle += (S.lenk * v.P.steer * (1 - Math.min(.6, Math.abs(v.speed) * .02)) - v.steerAngle) * zu(dt, 10); v.steerIn = S.lenk; v.rpm = S.dreh; const quer = v.mk?.dir ? .5 : 0; o.updateMatrixWorld(); for (const w of v.wheels) { w.omega = v.speed / w.r; w.angle = w.steer ? v.steerAngle * w.steer : 0; w.c = 0; w.on = boden && !this.schnitt; w.lock = false; w.slip = w.front ? 0 : Math.max(quer, e[3]); w.surf = 'asphalt'; A.set(w.x ?? 0, 0, w.z ?? 0).applyMatrix4(o.matrixWorld); w.px = A.x; w.pz = A.z; w.gy = A.y; } v.visual?.(dt); if (d < 260 && dt) this.ctx.vehicles._wheels(v, dt);
    } else if (v.model?.u) { v.rpm = S.dreh; v.rH = e[0]; v.rS = e[1]; v.rQ = e[2]; v.kl = klemm(e[3], 0, 1); if ('flamme' in v) v.flamme = Math.max(0, e[4]); if ('nb' in v) { v.nb = Math.max(0, e[4]); v.fw = klemm(e[5], 0, 1); v.schirm = klemm(e[6], 0, 1); } v.agl = Math.max(0, e[7]) * 60; v.va = V.length(); v.liegt = S.f & F.liegt ? 1 : 0; v.airborne = !boden && !v.liegt; v.rauch = !!(S.f & F.rauch); v.landT = 0; v.visual(dt); }
    else { v.rpm = S.dreh; v.visual?.(dt); }
  }
  #boot(v, dt, d) {
    const S = this.S, e = S.e, X = this.ctx.boats, big = v.dims.l > 12, m = v.model, nah = d < (big ? 320 : 85), n = (this.ctx.sky.night ?? 0) > .35; v.far = d; if (m.near.visible !== nah) { m.near.visible = nah; m.far.visible = !nah; } m.object3d.visible = d < (big ? 4200 : 900); if (m.lights && m.lights.visible !== n) m.lights.visible = n;
    if ((v._wz = (v._wz ?? 0) - dt) <= 0) { v._wz = .5; const l = this.ctx.world.waterLevel(v.pos.x, v.pos.z); if (l != null) v.lvl = v.level = l; } v.thr = e[0]; v.steerS = e[1]; v.uf = e[2] * 30; v.wet = Math.max(0, e[3]); v.aft = Math.max(0, e[4]); v.gleitet = Math.max(0, e[5]); v.bo = e[7] > .5 ? 1.5 : 1; v.speed = v.uf; v.cur.x = v.cur.z = 0; if (/ruder|paddel/.test(v.T.K.drive)) v._stroke(dt); v.visual(dt); if (dt && X) { X._wake(v, dt, d); }
  }
  /** Hupe und Martinshorn (den Motor macht der Fuhrpark, Zweiräder und Boote haben eigene Hupen) */
  #ton(v, dt) {
    const a = this.ctx.audio, h = v.controls.horn; void dt; if (v.boat) { if (v.type === 'tretboot') { if (h && !v._h) a.play('quack', { pos: v.pos, vol: .9, rate: .7 }); v._h = h; } else this.ctx.boats?._horn?.(v); return; } if (v.setFahrer || v.model?.u) return; const e = h && !v.def.siren && this.dist < 200; if (e && !v._hn) v._hn = a.play(v.def.horn ?? 'horn', { pos: v.pos, vol: .7, loop: true, rate: v.def.hornRate ?? 1 }); else if (!e && v._hn) { v._hn.stop?.(); v._hn = null; } v._hn?.setPos?.(v.pos);
    if (v.siren && !v._sr) v._sr = a.play('siren', { pos: v.pos, vol: .6, loop: true }); else if (!v.siren && v._sr) { v._sr.stop?.(); v._sr = null; } v._sr?.setPos?.(v.pos);
  }

  // ---------------------------------------------------------------- Schild und Marke
  /** nach der Kamera: Name über dem Kopf, solange er nah und im Bild ist, sonst die Marke mit Entfernung (am Rand, Minikarte, Stadtplan) */
  schild(W, H, still) {
    const { ctx } = this, ui = ctx.ui, id = 'freund:' + this.id; if (!this.da) { if (this.m) { ui.marker(id, null); this.m = null; } if (this.e && !this.e.hidden) this.e.hidden = true; return; }
    const v = this.S.art === 1 ? this.v : null, y = this.pos.y + (v ? (v.dims?.h ?? 1.5) + .75 : 2.2) , C = ctx.camera; A.set(this.pos.x, y, this.pos.z); const d = A.distanceTo(C.position); B.copy(A).project(C); const drin = B.z < 1 && Math.abs(B.x) < .96 && Math.abs(B.y) < .94, zeig = drin && d < NAH && !still;
    const m = this.m ??= ui.marker(id, { x: 0, y: 0, z: 0, label: this.name, color: this.farbe, icon: 'person' }); if (m.farbe !== this.farbe || m.label !== this.name) this.m = ui.marker(id, { x: 0, y: 0, z: 0, label: this.name, color: this.farbe, icon: 'person' }); this.m.x = this.pos.x; this.m.y = y; this.m.z = this.pos.z; this.m.max = drin && d < NAH ? .01 : 0;
    let e = this.e; if (!zeig) { if (e && !e.hidden) e.hidden = true; return; } if (!e) { e = this.e = document.createElement('div'); e.className = 'zs-name'; e.append(document.createElement('b'), document.createElement('i')); ui.e.marken.append(e); this.eN = this.eF = this.eT = null; }
    if (this.eN !== this.name) e.firstChild.textContent = this.eN = this.name; if (this.eF !== this.farbe) e.style.setProperty('--f', this.eF = this.farbe); const t = this.huhu > performance.now() ? 'Huhu!' : this.zeile ?? ''; if (this.eT !== t) e.lastChild.textContent = this.eT = t; if (e.hidden) e.hidden = false; const k = klemm(1.08 - d * .0085, .62, 1); e.style.transform = `translate(${(B.x * W / 2 + W / 2).toFixed(1)}px,${(H / 2 - B.y * H / 2).toFixed(1)}px) translate(-50%,-100%) scale(${k.toFixed(2)})`; const op = d > NAH - 12 ? ((NAH - d) / 12).toFixed(2) : '1'; if (this.eO !== op) e.style.opacity = this.eO = op;
  }
  dispose() { this.#verstecken(); this.#figurWeg(); if (this.schirm?.mesh) { this.schirm.mesh.removeFromParent(); this.schirm.mark?.removeFromParent(); this.schirm.mesh.traverse((q) => q.geometry?.dispose()); this.schirm = null; } this.ctx.ui.marker('freund:' + this.id, null); this.e?.remove(); this.e = null; }
}
