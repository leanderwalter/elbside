// Die „F-17“ vom Düsenhof: Flugwerte und alles, was nur sie kann. Fliegt mit demselben Fluglehrer wie die anderen Flugzeuge (aircraft.js), darüber hinaus:
// Nachbrenner (Gas ganz durchdrücken und halten), Fahrwerk von allein, Landehilfe (Aktion horn), Bremsschirm, Wirbelschleppen an den Flügelspitzen, frühes Umkehren am Kartenrand.
// v.nb Nachbrenner 0..1, v.fw Fahrwerk 0..1 (1 = draußen), v.anflug Landehilfe | null, v.schirm Bremsschirm 0..1. Bild: jet-modell.js, Platz: world/planum.js und landmarks/fliegerhorst.js
import * as THREE from 'three';
import { HORST, punkt, lage } from '../world/planum.js';
import { DUESE } from './jet-modell.js';
import { X0, X1, Z0, Z1 } from '../core/geo.js';

const PI = Math.PI, TAU = PI * 2, G = 9.81, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, glatt = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, wrap = (a) => a - TAU * Math.round(a / TAU), zieh = (a, b, d) => a + clamp(b - a, -d, d), wahl = (l) => l[Math.random() * l.length | 0], T = (x) => typeof x === 'string' ? x : x?.de ?? '';
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

/** Felder wie in aircraft.js TYPEN; dazu cp kleinster Kosinus in der Kurve, vr Abhebetempo, vmax Tempogrenze, schub eigener Triebwerksschub, luftbremse, lenk Bugradlenkung bei Tempo, gmax Grenze des Auftriebs in g, tief steilster Sinkflug, flink/straff wie schnell die Nase dem Knüppel folgt, wende Drehung über den Auftrieb hinaus */
export const F17 = {
  kind: 'plane', name: { de: 'F-17' }, dims: { l: 16.2, w: 3, h: 2.9 }, span: 10.4, seat: [0, 1.62, -4.2], mass: 9500, com: [1.9, .35], Vs: 46, vc: 150, Tm: 9, Pw: 1, kd: 2.6e-4, ki: 11, phi: 1.15, p: 3.6, kp: 4.4, n: [-5, 11], gmax: 10, gam: .85, tief: .7, flink: 2.4, straff: 3.4, wende: (v, V, phi, pin) => wende(v, V, phi, pin),
  wh: [[0, -4.15, 0, 1, 0], [-1.28, 1.62, 1, 0, 0], [1.28, 1.62, 1, 0, 0]], f: 1.5, sound: 'jet', cam: [23, 3.9, .13], nase: [0, 1.8, -8.8], heck: [0, 1.5, 7.3], kiel: [0, 4.5, 5.6], bauch: 1.15, fluegel: [5.1, 2.05, 2.2], hood: [2.2, 5.5],
  cp: .13, decke: true, vr: 54, vmax: 232, luftbremse: 2.6, lenk: 9, schub: (v, V, thr, h) => v.triebwerk(V, thr, h), hilfe: (ctx) => hilfe(ctx),
  sprueche: [{ de: 'Du bist heil. Die F-17 ist jetzt ein Bausatz. Am Düsenhof steht schon die nächste.' }, { de: 'Schleudersitz: funktioniert. Rest: weniger. Neue Maschine steht bereit.' }, { de: 'Der Düsenhof bucht das unter „Bodenkontakt“. Neue F-17 steht am Platz.' }],
};
const LOS = [{ de: 'Von null auf Coswig in elf Sekunden.' }, { de: 'Anschnallen. Der Rest geht schnell.' }, { de: 'Der Düsenhof wünscht guten Flug. Er hört dich sowieso.' }], NB = [{ de: 'Nachbrenner! Die Spritrechnung geht ans Rathaus.' }, { de: 'Nachbrenner! In Coswig fallen gerade Tassen um.' }];
/** Zusätzliche Drehung um die Senkrechte in rad/s (+ links). Ein echter Jet braucht bei dem Tempo einen Kilometer für den Bogen, die Karte ist zehn breit: Die Kurve folgt deshalb der Seitenlage, etwa 40 Grad je Sekunde.
 *  Ziehen und Bremsen machen sie enger. Q/E dreht flach, zum Zielen. Die Landehilfe fliegt ohne, sie ist auf die weiten Bögen abgestimmt */
function wende(v, V, phi, pin) {
  if (v.anflug) return 0; const c = v.controls, natur = G * Math.tan(clamp(phi, -1.3, 1.3)) / Math.max(V, 30), soll = Math.sin(phi) * lerp(.82, .66, glatt(90, 220, V)) * glatt(44, 80, V) * (1 + .25 * Math.max(0, pin) + (c.brake ? .3 : 0)) * (v.lenkH != null ? 1 : .35 + .65 * Math.abs(c.steer)); // losgelassen hört die Drehung gleich auf
  return (Math.abs(soll) > Math.abs(natur) ? soll - natur : 0) - c.yaw * .24 * glatt(44, 80, V);
}
/** Taste -> Knüppel: läuft weich an, geht schnell zurück. Antippen korrigiert, Halten legt voll in die Kurve */
const knueppel = (ist, soll, dt) => zieh(ist, soll, dt * (soll && ist * soll >= 0 ? 3.2 : 9)), weich = (x) => x * (.45 + .55 * Math.abs(x));
/** Steuerung in einem Satz, mit den Namen, die am Gerät stehen */
function hilfe({ input: I }) {
  const l = (a) => T(I.label(a)), kl = I.klein && I.lastDevice === 'gamepad', kurve = I.lastDevice === 'touch' || I.finger ? 'Stick' : [...new Set([l('left'), l('right')])].join('/');
  return { de: `${l('fwd')} halten: schneller, ganz durch heißt Nachbrenner. Ab 200 km/h ${l('jump')}: abheben. ${l('sprint')}: tiefer. ${kl || !kurve ? 'Steuerkreuz' : kurve}: Kurve, mit ${l('back')} enger.${kl || !kurve || kurve === 'Stick' ? '' : ` ${l('yawL')}/${l('yawR')}: fein lenken.`} Loslassen: Sie fliegt geradeaus. ${/Landehilfe/.test(l('horn')) ? `${l('horn')} bringt dich heim.` : `${l('horn')}: Landehilfe, die bringt dich heim.`}` };
}

/** Nachbrennerflammen: beide Düsen in einem additiven Netz, Stoßwellen als helle Knoten */
let flammeG; function flammen() {
  if (flammeG) return flammeG; const P = [], K = [], I = [], n = 14, m = 26, L = 8.4;
  for (const s of [-1, 1]) for (const [q, st] of [[1, .5], [.5, .9]]) { const o = P.length / 3; for (let i = 0; i <= m; i++) { const t = i / m, r = DUESE.r * .92 * q * (1 + .16 * Math.sin(t * 2.6)) * (1 - t ** 2.2), k = .55 + .75 * Math.max(0, Math.cos(t * TAU * 4.2)) ** 3 * (1 - t), a = st * (1 - t) ** 1.5 * k, w = glatt(0, .16, t); for (let j = 0; j < n; j++) { const f = j / n * TAU; P.push(s * DUESE.x + Math.cos(f) * r, DUESE.y + Math.sin(f) * r, DUESE.z - .25 + t * L); K.push(lerp(.62, 1, w) * a, lerp(.7, .46, w) * a, lerp(1, .16, w) * a); } } for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = o + i * n + j, b = o + i * n + (j + 1) % n; I.push(a, a + n, b, b, a + n, b + n); } }
  const g = flammeG = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); return g;
}
/** Bremsschirm: Kreuzkappe mit Leinen, Ursprung am Heck */
let schirmG; function schirm() {
  if (schirmG) return schirmG; const P = [], K = [], I = [], n = 16, r = 2.5, ro = new THREE.Color('#c8402f'), we = new THREE.Color('#f3ead6'); const p = (x, y, z, c) => { P.push(x, y, z); K.push(c.r, c.g, c.b); return P.length / 3 - 1; };
  for (let j = 0; j < n; j++) { const c = j % 4 < 2 ? ro : we, a = j / n * TAU, b = (j + 1) / n * TAU, R = []; for (const [t, z] of [[.12, 12.3], [.55, 12], [.88, 11.2], [1, 10.1]]) R.push([p(Math.cos(a) * r * t, Math.sin(a) * r * t, z, c), p(Math.cos(b) * r * t, Math.sin(b) * r * t, z, c)]); for (let i = 0; i < 3; i++) I.push(R[i][0], R[i][1], R[i + 1][0], R[i][1], R[i + 1][1], R[i + 1][0]); if (j % 2 === 0) { const x = Math.cos(a), y = Math.sin(a), e = p(x * r, y * r, 10.1, we), f = p(x * r + y * .05, y * r - x * .05, 10.1, we), h = p(0, 0, .2, we); I.push(e, f, h); } }
  const g = schirmG = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Wirbelschleppen: zwei Bänder hinter den Flügelspitzen, ein Zeichenaufruf, zur Kamera gedreht */
const N = 44; class Wirbel {
  constructor(ctx) {
    this.ctx = ctx; this.p = [0, 1].map(() => new Float32Array(N * 4)); this.n = 0; this.t = 0; const g = this.g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 18), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 24), 4).setUsage(THREE.DynamicDrawUsage)); for (const s of [0, 1]) for (let i = 0; i < N - 1; i++) for (const k of [0, 1]) { const a = (s * N + i) * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(I);
    const m = this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 4; m.visible = false; m.name = 'wirbel'; m.userData.noShadow = true; ctx.scene.add(m);
  }
  /** l, r Flügelspitzen (Welt), k Stärke 0..1. Je Stelle drei Punkte: Rand, Kern, Rand, damit das Band weich ausläuft */
  update(dt, l, r, k) {
    if (k > .02) this.an = 1.8; else if ((this.an = (this.an ?? 0) - dt) <= 0) { this.m.visible = false; this.n = 0; return; } const neu = (this.t += dt) > .036 || !this.n; if (neu) this.t = 0; const C = this.ctx.camera.position, P = this.g.attributes.position.array, K = this.g.attributes.color.array, hell = 1 - (this.ctx.sky?.night ?? 0) * .45;
    for (const s of [0, 1]) { const p = this.p[s], e = s ? r : l; if (neu) { p.copyWithin(4, 0, N * 4 - 4); if (!this.n) for (let i = 1; i < N; i++) p.set([e.x, e.y, e.z, 0], i * 4); } p[0] = e.x; p[1] = e.y; p[2] = e.z; p[3] = k;
      for (let i = 0; i < N; i++) { const q = i * 4, v = Math.max(0, i - 1) * 4, w = Math.min(N - 1, i + 1) * 4; _a.set(p[v] - p[w], p[v + 1] - p[w + 1], p[v + 2] - p[w + 2]); _b.set(C.x - p[q], C.y - p[q + 1], C.z - p[q + 2]); const nah = _b.length(); _c.crossVectors(_a, _b); const u = i / (N - 1), b = (.05 + u * .32) / (_c.length() || 1), o = (s * N + i) * 9, f = (s * N + i) * 12, a = p[q + 3] * (1 - u) ** 1.2 * .8 * Math.min(1, i / 2 + .3) * glatt(4, 17, nah); for (const j of [0, 1, 2]) { const z = (j - 1) * b; P[o + j * 3] = p[q] + _c.x * z; P[o + j * 3 + 1] = p[q + 1] + _c.y * z; P[o + j * 3 + 2] = p[q + 2] + _c.z * z; const y = f + j * 4; K[y] = K[y + 1] = hell; K[y + 2] = hell * 1.02; K[y + 3] = j === 1 ? a : 0; } } }
    this.n++; this.m.visible = true; this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
  }
  weg() { this.n = 0; this.an = 0; this.m.visible = false; }
  dispose() { this.m.removeFromParent(); this.g.dispose(); this.m.material.dispose(); }
}

/** Klasse erst bauen, wenn Flieger da ist: aircraft.js lädt diese Datei, nicht umgekehrt */
export const jetKlasse = (Flieger) => class Jet extends Flieger {
  constructor(ctx, type, def, o) {
    super(ctx, type, def, o); const mat = (q) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...q }); this.nb = 0; this.nbSoll = 0; this.fw = this.fwSoll = 1; this.anflug = null; this.schirm = 0; this.schirmAn = false; this.lastG = 1;
    const f = this.feuer = new THREE.Mesh(flammen(), mat({ blending: THREE.AdditiveBlending, fog: false, color: new THREE.Color(1.7, 1.55, 1.5) })); f.visible = false; f.renderOrder = 5; f.userData.noShadow = true; this.model.root.add(f); this.fallschirm = new THREE.Mesh(schirm(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 })); this.fallschirm.position.set(0, 2.2, 7.2); this.fallschirm.visible = false; this.model.root.add(this.fallschirm); this.wirbel = new Wirbel(ctx);
  }
  place(x, z, h, y) { const r = super.place(x, z, h, y); this.anflug = this.anflug && this.airborne ? { d: -1, end: false, t: 0, seite: 0, n: 0 } : null; /* am Kartenrand umgesetzt: Die Landehilfe macht weiter */ this.schirmAn = false; this.schirm = 0; this.nb = this.nbSoll = 0; this.fw = this.fwSoll = this.airborne ? 0 : 1; this.wirbel?.weg(); if (this.airborne) this.controls.throttle = .66; return r; }
  /** Schub in m/s²: trocken bis 8,9, der Nachbrenner legt noch einmal gut die Hälfte drauf */
  triebwerk(V, thr, h) { this.nb = zieh(this.nb, this.nbSoll && this.driver && !this.wrack ? 1 : 0, h * (this.nbSoll ? 2.6 : 4)); return (thr * 8.9 + this.nb * 5.1) * clamp(this.rpm * 1.5 - .1, 0, 1); }
  /** Auf der Bahn des Düsenhofs? */
  aufBahn(rand = 0) { const p = lage(this.pos.x, this.pos.z); return Math.abs(p.a) < HORST.length / 2 + 40 + rand && Math.abs(p.s) < HORST.width / 2 + 6 + rand; }

  input(I, dt, free = true) {
    super.input(I, dt, free); const c = this.controls; if (!free) { this.nbSoll = this.kx = this.ky = 0; return; } const g = I.axis('throttle'), sx = c.steer, sy = c.pitch;
    if (this.airborne) { this.kx = knueppel(this.kx ?? 0, sx, dt); this.ky = knueppel(this.ky ?? 0, sy, dt); c.steer = weich(this.kx); c.pitch = weich(this.ky); if (this.agl > 60 && !this.anflug) { c.throttle = Math.max(c.throttle, .36); if (this.vel.length() < 84) c.brake = 0; } } else this.kx = this.ky = 0; // oben bremst sie nur bis 300 km/h und fällt nicht vom Himmel
    if (g > .6 && c.throttle > .985) { if (!this.nbSoll) { this.nbSoll = 1; this.ctx.audio.play('whoosh', { pos: this.pos, vol: .8, rate: .55 }); if (!this.nbT) { this.nbT = 1; this.ctx.ui.toast(wahl(NB), { icon: 'flugzeug' }); } } } else { this.nbSoll = 0; if (g < .1 && c.throttle > .86) c.throttle = zieh(c.throttle, .86, dt * .5); }
    if (this.taste(I, 'horn')) this.landehilfe(!this.anflug);
    if (this.anflug && this.anflug.t > .8 && (Math.abs(sx) > .3 || Math.abs(sy) > .3 || g > .5)) this.landehilfe(false, true);
    if (!this.airborne && !this.anflug && !c.steer && this.speed > 9) { const p = lage(this.pos.x, this.pos.z), d = Math.cos(this.heading - HORST.heading) > 0 ? 1 : -1, w = wrap(this.heading - HORST.heading - (d < 0 ? PI : 0)); if (this.aufBahn() && Math.abs(w) < .45) c.steer = clamp((w + clamp(-p.s * d * .02, -.12, .12) * 1) * 2.2, -.8, .8); } // hält beim Rollen die Mittellinie
  }

  // --- Landehilfe: fliegt zum Anflugpunkt, richtet sich aus, setzt auf, bremst ---
  landehilfe(an, selbst) {
    const { ui, audio } = this.ctx; if (!an) { if (!this.anflug) return; this.anflug = null; this.controls.pitch = 0; if (this.driver === 'player') ui.toast({ de: selbst ? 'Landehilfe aus. Du hast wieder das Steuer.' : 'Landehilfe aus.' }, { icon: 'flugzeug' }); return; }
    if (!this.airborne) { ui.toast({ de: 'Landehilfe geht nur in der Luft. Hier unten ist die Landung schon fertig.' }, { icon: 'flugzeug' }); return; }
    // von Westen her ist Platz für jeden Bogen; von Osten nur, wer dort schon auf Kurs liegt, denn da endet die Karte früher
    const p = lage(this.pos.x, this.pos.z), k = Math.abs(wrap(this.heading - HORST.heading)); this.anflug = { d: p.a < -900 && k < .7 && Math.abs(p.s) < (-390 - p.a) * .3 && this.agl < (-390 - p.a) * .13 + 20 ? 1 : -1, end: false, t: 0, seite: 0, n: 0 }; audio.play('click', { vol: .5 }); if (this.driver === 'player') ui.toast({ de: `Landehilfe an. Finger weg, sie bringt dich zum Düsenhof. Eingreifen geht jederzeit.` }, { icon: 'flugzeug', ms: 5000 });
  }
  /** so weit vor der Bahnmitte beginnt der Endanflug */
  #vorlauf({ d, n }) { return d > 0 ? 1300 : 1800 + Math.min(n, 5) * 500; } // jede weitere Runde holt weiter aus, sonst kreist sie ewig
  #anflug(dt) {
    const A = this.anflug, c = this.controls, { d } = A; A.t += dt; const p = lage(this.pos.x, this.pos.z), u = p.a * d, v = p.s * d, H = HORST.heading + (d < 0 ? PI : 0), V = Math.max(20, this.vel.length()), hoehe = this.pos.y - HORST.y, zeil = -HORST.length / 2 + 45; c.yaw = c.roll = 0; this.nbSoll = 0;
    if (!this.airborne && this.wheelsOnGround) { // unten: Mittellinie halten, Schirm raus, stehen bleiben
      c.pitch = 0; c.throttle = 0; c.brake = 1; const w = wrap(this.heading - H); c.steer = clamp((w - clamp(v * .02, -.12, .12)) * 2.2, -1, 1); if (V <= 20 && this.vel.length() < 2) { this.anflug = null; c.brake = 0; if (this.driver === 'player') this.ctx.ui.toast({ de: `Steht. Raus geht es mit ${T(this.ctx.input.label('use'))}, oder gleich noch mal hoch.` }, { icon: 'haken' }); } return;
    }
    const zu = (a, s) => { const q = punkt(a * d, s * d); return Math.atan2(-(q.x - this.pos.x), -(q.z - this.pos.z)); }, rest = zeil - u, kurs = wrap(this.heading - H), W = -this.#vorlauf(A), hoch = hoehe - Math.min(180, Math.max(0, rest) * .07); let ziel, h, tempo; /* hoch: so viel über dem Gleitweg */
    if (!A.end && rest > 720 && rest < 2400 && Math.abs(kurs) < .7 && Math.abs(v) < rest * .3 && hoch < rest * .07) A.end = true; if (A.end && (rest > 60 && rest < 700 && (Math.abs(v) > 45 || Math.abs(kurs) > .5 || hoch > 25 + rest * .09) || rest < -250 && hoehe > 5)) { A.end = false; A.seite = 0; A.d = -1; } /* passt nicht: noch eine Runde */
    if (A.end) { ziel = zu(u + clamp(rest * .5, 160, 700), 0); h = rest > 0 ? Math.min(180, rest * .07) : 0; tempo = rest > 1100 ? 82 : 63; }
    else { const X = W - Math.max(0, Math.abs(v) - 650) * .45; if (!A.seite && u > (d > 0 ? -850 : -1350)) { A.seite = v < 0 ? -1 : 1; A.n++; } if (A.seite && u < X) A.seite = 0; ziel = A.seite ? zu(X - 200, A.seite * 650) : H + clamp(Math.atan(v / 620) * 1.25, -1.45, 1.45); /* Gegenanflug neben der Bahn, danach schräg auf die Mittellinie zu */ h = 180; tempo = d > 0 && u < W + 700 ? 92 : clamp(92 + (Math.abs(W - u) - 700) * .06, 92, 150); }
    c.steer = clamp(wrap(this.heading - ziel) * (A.end ? 1.9 : 1.8), A.end && rest < 500 ? -.5 : -1, A.end && rest < 500 ? .5 : 1); if (A.end && hoehe < 12) c.steer = clamp(c.steer, -.12, .12);
    const flach = A.end && hoehe < 4 && rest < 200; c.throttle = flach ? 0 : clamp(.32 + (tempo - V) * .05, 0, .86); c.brake = !flach && V > tempo + 6 ? 1 : 0; const gz = clamp((h - hoehe) / (V * (A.end ? 2.2 : 4)), A.end ? -.16 : -.36, .22); c.pitch = flach ? 0 : clamp(gz > 0 ? gz / this.def.gam : gz / this.def.tief, -1, 1);
  }

  prepare(dt) {
    super.prepare(dt); if (!dt || this.wrack) return; const V = this.vel.length(), pl = this.driver === 'player'; if (this.anflug) this.#anflug(dt); this.#rand(pl, V);
    // Fahrwerk
    if (!this.airborne || this.agl < 5) this.fwSoll = 1; else if (this.anflug) this.fwSoll = this.anflug.end && lage(this.pos.x, this.pos.z).a * this.anflug.d < 0 ? 1 : 0; else if (V > 100 || this.agl > 190) this.fwSoll = 0; else if (V < 92 && this.agl < 160 && this.flug > 9) this.fwSoll = 1;
    if (this.fw !== this.fwSoll) { if (this.fw === 0 || this.fw === 1) this.ctx.audio.play('clank', { pos: this.pos, vol: pl ? .35 : .2, rate: .7 }); this.fw = zieh(this.fw, this.fwSoll, dt / 1.3); }
    // Bremsschirm: von selbst, wer nach der Landung vom Gas ist
    if (!this.airborne && this.wheelsOnGround > 1 && this.landete > 0 && V > 24 && this.controls.throttle < .12 && pl && !this.schirmAn) { this.schirmAn = true; this.landete = 0; this.ctx.audio.play('whoosh', { pos: this.pos, vol: .7, rate: .8 }); } if (this.airborne) this.landete = this.flug > 4 ? 6 : 0; else this.landete = Math.max(0, (this.landete ?? 0) - dt); if (this.schirmAn && (V < 9 || this.airborne && this.agl > 2 || this.controls.throttle > .3)) this.schirmAn = false; this.schirm = zieh(this.schirm, this.schirmAn ? 1 : 0, dt * (this.schirmAn ? 2.2 : 3));
  }
  /** Kartenrand: rechtzeitig umkehren. Wer selbst lenkt, behält das Steuer, bis es knapp wird */
  #rand(pl, V) {
    this.lenkH = null; const { x, z } = this.p, { x: vx, z: vz } = this.vel; if (!this.airborne || this.anflug?.end) return; const R = V * 2.9; let k = 0; for (const [d, aus] of [[x - X0, -vx], [X1 - x, vx], [z - Z0, -vz], [Z1 - z, vz]]) if (aus > 4) k = Math.max(k, clamp(1 - (d - 200) / (R * (.25 + .75 * aus / V)) + .25, 0, 1)); if (!k) return; this.lenkH = Math.atan2(x, z); this.lenkK = pl && Math.abs(this.controls.steer) > .3 ? k * lerp(.2, 1, glatt(.45, .85, k)) : k; if (pl && k > .3 && !(this._gr > this.ctx.time.now)) { this._gr = this.ctx.time.now + 25; this.ctx.ui.toast(wahl([{ de: 'Hier endet die Karte. Die F-17 kehrt von selbst um.' }, { de: 'Dahinter ist noch nichts gebaut. Umkehren, bitte.' }]), { icon: 'warnung' }); }
  }
  forces(h) { const vx = this.vel.x, vy = this.vel.y, vz = this.vel.z; super.forces(h); if (this.schirm > .3 && this.wheelsOnGround) { const V = this.vel.length(), k = Math.min(1, this.schirm * (1.6 + V * .055) * h / Math.max(V, 1)); this.vel.x -= this.vel.x * k; this.vel.z -= this.vel.z * k; } const g = Math.hypot(this.vel.x - vx, this.vel.y - vy, this.vel.z - vz) / h / G; this.lastG = lerp(this.lastG, Math.min(12, g), Math.min(1, h * 6)); }
  absturz(...a) { this.anflug = null; this.nbSoll = 0; this.nb = 0; this.schirmAn = false; return super.absturz(...a); }

  visual(dt) {
    super.visual(dt); if (!dt) return; const { ctx, model: M } = this, pl = this.driver === 'player', d = this.camD, t = this.age, n = ctx.sky?.night ?? 0, L = M.u.uL.value; M.u.uC.value[4] = (1 - this.fw) * 1.55; if (M.fahr) M.fahr.visible = this.fw > .02; if (this.fw < .5) L.x = 0; // Landescheinwerfer sitzt am Bugfahrwerk
    L.w = this.driver ? Math.max(.12 + n * 1.2, this.nb * 5) * (.4 + .6 * this.rpm) : 0; const nb = this.nb, f = this.feuer; f.visible = nb > .02 && d < 2600 && !this.wrack; if (f.visible) { const z = (.55 + .45 * nb) * (.93 + .07 * Math.sin(t * 91) * Math.sin(t * 57)); f.scale.set(1, 1, z); f.position.z = DUESE.z * (1 - z); f.material.opacity = Math.min(1, nb * 1.2) * (.8 + n * .2); }
    const s = this.fallschirm; s.visible = this.schirm > .02; if (s.visible) { const k = this.schirm; s.scale.set(.15 + .85 * k * k + Math.sin(t * 17) * .02, .15 + .85 * k * k + Math.sin(t * 13) * .02, .3 + .7 * k); s.rotation.set(.03 + Math.sin(t * 3.1) * .03, Math.sin(t * 2.3) * .05, 0); }
    const V = this.vel.length(), w = this.airborne && !this.wrack && d < 1500 ? clamp((this.lastG - 2) / 2.8, 0, 1) * glatt(70, 110, V) : 0; if (w > .02 || this.wirbel.m.visible) this.wirbel.update(dt, this.local(-5.25, 2.05, 3.2, _l), this.local(5.25, 2.05, 3.2, _r), w);
    this.load = Math.max(this.load * .72, this.nb); if (pl && ctx.cam) { const b = Math.max(nb * .27, this.airborne ? glatt(150, 230, V) * .2 * (1 - glatt(30, 220, this.agl)) : 0, w * .09) * (ctx.cam.wackeln?.() ?? 1); if (b > ctx.cam.trauma) ctx.cam.trauma = b; }
    if (pl && this.airborne && !this.war) { this.war = true; ctx.ui.toast(wahl(LOS), { icon: 'flugzeug' }); } if (!this.driver) this.war = false;
  }
  /** Zeilen neben dem Tacho */
  zeilen(st) { const c = this.controls, finger = !!this.ctx.touch?.on, L = [{ label: { de: 'Gas' }, value: this.nb > .3 ? 'Nachbrenner' : Math.round(c.throttle * 100) + ' %' }]; if (!finger || !this.anflug) L.push(st); /* am Handy ist oben nur für zwei Felder Platz */ if (this.anflug) L.push({ label: { de: 'Landehilfe' }, value: this.anflug.end ? 'setzt an' : 'fliegt heim' }); else if (this.airborne && this.flug > 6 && !finger) L.push({ label: { de: 'Landehilfe' }, value: T(this.ctx.input.label('horn')) }); return L; }
  dispose() { this.wirbel.dispose(); this.feuer.material.dispose(); this.fallschirm.material.dispose(); super.dispose(); }
};
const _l = new THREE.Vector3(), _r = new THREE.Vector3();
