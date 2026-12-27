// Werkzeug der Fachräume (raum-natur.js, raum-technik.js, raum-musik.js): Zimmer mit eigenem Maßsystem, Töne, Ruß, leuchtende Bildschirme und Dinge, die in mehreren Räumen vorkommen.
//   const Z = new Zimmer(b, R, H, vorn = R.vorn): u läuft an der Tafelwand entlang (Schüler schauen hin, links = 0 .. Z.W), v von ihr weg in den Raum (0 .. Z.D), y über dem Fußboden. Winkel: 0 = schaut zur Tafel, PI = schaut in die Klasse, PI/2 = nach links, -PI/2 = nach rechts.
//   Z.m('labortisch', u, v, h, o)   Möbel, meldet seine Plätze · Z.form(fn, o) Eigenbau: X = u, Z = v, liefert { plaetze, teile } (o.beweglich) · Z.bild(name, 'v'|'h'|'l'|'r', stelle, y, w, o) · Z.tu(u, v, text, fn, o)
//   Z.jede(fn(dt, t)) läuft je Bild, solange der Raum an ist · Z.nach(s, fn) später · Z.aus(fn) beim Abschalten · return Z.ende()
import * as THREE from 'three';
import * as moebel from './moebel.js';
import { Form, setze, lage, eck, ellipse, ton, BUNT } from './moebel-form.js';
import { InnenMaterial } from './stoffe.js';
import { textur, uv } from './bilder.js';
export { THREE, moebel, Form, setze, lage, eck, ellipse, ton, BUNT };
export const PI = Math.PI, L = PI / 2, RE = -PI / 2, sin = Math.sin, cos = Math.cos;
const DREH = { z0: 0, z1: PI, x0: L, x1: RE }, EINS = { papier: 'lack', stoff: 'lack', metall: 'lack', keramik: 'lack', fliese: 'lack', gold: 'lack' };
/** Dachhöhe der Halle über dem Fußboden, u ab Fensterwand: vorn flach, dann das Oberlicht und die fallende Holzdecke */
export const dach = (u) => u < 4.8 ? 2.98 : 5.36 - (u - 4.9) * .344;

export class Zimmer {
  constructor(b, R, H, vorn = R.vorn, ersatz = {}) {
    Object.assign(this, { b, R, H, ctx: H.ctx, vorn, S: DREH[vorn], y: R.y }); const w = R.x1 - R.x0, d = R.z1 - R.z0; [this.W, this.D] = vorn[0] === 'z' ? [w, d] : [d, w]; b.ersatz = { ...EINS, ...ersatz }; b.def('schatten', moebel.schattenStoff(), { noShadow: true });
    this.r = H.zufall([...R.id].reduce((a, c) => a * 33 + c.charCodeAt(0) | 0, 5)); this.takte = []; this.spaeter = []; this.weg = []; this.t = 0;
  }
  p(u, v) { const R = this.R; return this.vorn === 'z0' ? [R.x0 + u, R.z0 + v] : this.vorn === 'z1' ? [R.x1 - u, R.z1 - v] : this.vorn === 'x0' ? [R.x0 + v, R.z1 - u] : [R.x1 - v, R.z0 + u]; }
  /** Welt: [X, Y, Z] */
  w(u, y, v) { const [X, Z] = this.b.w(...this.p(u, v)); return [X, this.y + y, Z]; }
  wahl(l) { return l[this.r() * l.length | 0]; }
  _plaetze(a) { a.platz = a.plaetze.map((p) => this.H.platz({ raum: this.R.id, ...p })); return a; }
  m(name, u, v, h = 0, o = {}) { const [x, z] = this.p(u, v), { y = 0, ...q } = o, f = moebel[name]; return this._plaetze(f(this.b, x, this.y + y, z, this.S + h, name === 'uhr' || name === 'notausgang' ? q : { ...q, ...(o.hoehe ? { y: o.hoehe } : {}) })); }
  /** Eigenes Möbel (stueck) oder fertige Form setzen */
  s(f, u, v, h = 0, o = {}) { const [x, z] = this.p(u, v), { y = 0, ...q } = o; return this._plaetze(f instanceof Form ? setze(this.b, f, x, this.y + y, z, this.S + h, q) : f(this.b, x, this.y + y, z, this.S + h, q)); }
  form(fn, o) { const F = new Form({ seed: this.r() * 1e6 | 0 }); fn(F); return this._plaetze(setze(this.b, F, ...((q) => [q[0], this.y, q[1]])(this.p(0, 0)), this.S + PI, o)); }
  bild(name, wand, s, y, w, h, o) { const [u, v, a] = { v: [s, 0, 0], h: [s, this.D, PI], l: [0, s, L], r: [this.W, s, RE] }[wand], [x, z] = this.p(u, v); this.b.bild(name, x, this.y + y, z, this.S + a, w, h, o); }
  tu(u, v, text, fn, o) { const [x, z] = this.p(u, v); return this.b.tu(x, z, this.y, text, fn, { r: 1.15, ...o }); }
  steh(u, v, h = 0, art = 'steh') { const [x, z] = this.p(u, v); return this.H.platz({ raum: this.R.id, art, x, y: this.y, z, h: this.S + h }); }
  /** Fenster in u/v: [{ wand, a0, a1, y0, y1 }], a längs der Wand */
  fenster() { return (this.R.fenster ?? []).map((f) => { const z = f.seite[0] === 'z', A = z ? this.R[f.seite] : null, P = (a) => this.uv(z ? a : this.R[f.seite], z ? A : a), p = P(f.a0), q = P(f.a1), k = Math.abs(p[0] - q[0]) < .01 ? 1 : 0; return { wand: k ? (p[0] < .1 ? 'l' : 'r') : p[1] < .1 ? 'v' : 'h', a0: Math.min(p[k], q[k]), a1: Math.max(p[k], q[k]), y0: f.y0 - this.y, y1: f.y1 - this.y }; }); }
  /** Haus -> [u, v] */
  uv(x, z) { const R = this.R; return this.vorn === 'z0' ? [x - R.x0, z - R.z0] : this.vorn === 'z1' ? [R.x1 - x, R.z1 - z] : this.vorn === 'x0' ? [R.z1 - z, x - R.x0] : [z - R.z0, R.x1 - x]; }
  /** Gestrichener Wellensockel an einer Wand, lässt Türen und Fenster frei. h Höhe, w Wellen (Hub) */
  anstrich(wand, farbe, streifen, h = 1.25, w = .07) {
    const k = wand === 'v' || wand === 'h' ? 0 : 1, l = k ? this.D : this.W, S = { v: 0, l: 0, h: this.D, r: this.W }[wand], zu = this.fenster().filter((f) => f.wand === wand).map((f) => [f.a0 - .12, f.a1 + .12]); for (const t of this.R.tueren) { const p = this.uv(t.x, t.z); if (Math.abs(p[1 - k] - S) < .3) zu.push([p[k] - t.b / 2 - .1, p[k] + t.b / 2 + .1]); }
    zu.sort((a, b) => a[0] - b[0]); const frei = []; let a = 0; for (const [p, q] of [...zu, [l, l]]) { if (p - a > .15) frei.push([a, p]); a = Math.max(a, q); } const f0 = this.r() * 6, Y = (s) => h + w * (sin(s * 1.9 + f0) + .5 * sin(s * 4.3 + f0 * 2)) * .66, d = .007, P = (s, y) => { const q = wand === 'v' ? [s, d] : wand === 'h' ? [s, l === this.W ? this.D - d : 0] : wand === 'l' ? [d, s] : [this.W - d, s], [x, z] = this.p(...q); return [x, this.y + y, z]; }, um = wand === 'v' || wand === 'r';
    for (const [p, q] of frei) { const n = Math.max(1, Math.round((q - p) / .3)); for (let i = 0; i < n; i++) { const s = p + (q - p) * i / n, t = p + (q - p) * (i + 1) / n; for (const [A, B, c] of [[() => .1, Y, farbe], [Y, (v) => Y(v) + .07 + .02 * sin(v * 3.1), streifen]]) { const V4 = [P(s, A(s)), P(t, A(t)), P(t, B(t)), P(s, B(s))]; this.b.quad('lack', ...(um ? V4 : [V4[1], V4[0], V4[3], V4[2]]), c); } } }
  }
  /** Vorhänge an alle Fenster einer Wand; zu: 0 offen .. 1 zu */
  vorhaenge(farbe, o = {}) { for (const f of this.fenster()) { const s = (f.a0 + f.a1) / 2, a = { v: [s, .02, PI], h: [s, this.D - .02, 0], l: [.02, s, RE], r: [this.W - .02, s, L] }[f.wand]; this.m('vorhang', a[0], a[1], a[2], { w: f.a1 - f.a0 + .3, h: Math.min(2.8, f.y1 + .22), unten: Math.max(.75, f.y0 - .15), farbe, ...o }); } }
  jede(fn) { this.takte.push(fn); } nach(s, fn) { this.spaeter.push({ t: this.t + s, fn }); } aus(fn) { this.weg.push(fn); }
  ende() { const Z = this; return { update(dt) { Z.t += dt; if (Z.spaeter.length) for (let i = 0; i < Z.spaeter.length; i++) if (Z.spaeter[i].t <= Z.t) Z.spaeter.splice(i--, 1)[0].fn(); for (const f of Z.takte) f(dt, Z.t); }, weg() { Z.spaeter.length = 0; for (const f of Z.weg) f(); } }; }
  // ------------------------------------------------ was die Räume tun
  ton(name, u, v, o = {}) { const [x, y, z] = this.w(u, 1, v); return this.ctx.audio?.play?.(name, { pos: { x, y, z }, ...o }); }
  /** Noten spielen: [[s, MIDI-Note oder 'kick'|'snare'|'hat'|'tom', Länge, Stärke], …] */
  noten(art, noten, u, v, o = {}) { stimme(this.ctx); return this.ton('fach_noten', u, v, { art, noten, ref: 5, max: 45, vol: .7, ...o }); }
  sagt(wer, text, ms = 3600) { this.ctx.ui?.subtitle?.(wer, { de: Array.isArray(text) ? text[Math.random() * text.length | 0] : text }, ms); }
  toast(text, icon = 'info') { this.ctx.ui?.toast?.({ de: text }, { icon }); }
  wolke(u, y, v, o) { const [X, Y, Q] = this.w(u, y, v); this.ctx.player?.fx?.burst?.(X, Y, Q, o); }
  nah(u, v, r) { const p = this.ctx.player?.pos, [X, , Q] = this.w(u, 0, v); return !!p && Math.hypot(p.x - X, p.z - Q) < r && Math.abs(p.y - this.y) < 2; }
  /** Figur auf einen gemeldeten Platz setzen: über leben-dinge.js, damit er belegt ist und das Aufstehen neben dem Stuhl endet */
  sitz(p) { if (p.frei === false) return; /* da sitzt schon jemand */ const L = this.ctx.schule?.leben?.stuhl; if (L && p.seat != null) { L.p = p; L.ab.x = p.X; L.ab.z = p.Z; L.ab.y = p.y; return L.setzen(); } this.ctx.player?.sit?.({ x: p.X, y: p.y + (p.seat ?? .45) - .45, z: p.Z, heading: p.heading }); }
  /** eigener, färbbarer Stoff für ein bewegliches Teil */
  farbig(g) { let m = null; g.traverse((o) => { if (o.isMesh) o.material = m ??= o.material.clone(); }); return m; }
  /** Teil im Raum verschieben (örtlich zum Teil), Ausgangslage bleibt gemerkt */
  schiebe(g, du = 0, dy = 0, dv = 0) { const p = g.userData.p0 ??= g.position.clone(), a = g.userData.a0 ??= g.rotation.y, C = cos(a), S = sin(a); g.position.set(p.x + du * C + dv * S, p.y + dy, p.z - du * S + dv * C); }
}

// ---------------------------------------------------------------- Ruß
const alt = new WeakMap();
/** Die Figur ist für ein paar Sekunden schwarz im Gesicht (und überall sonst) */
export function russ(ctx, s = 14) { // die Figur trägt ihre Farben in den Eckpunkten, also werden die für eine Weile dunkel
  for (const g of ctx.player?.person?.ent?.g ?? []) { const c = g?.attributes.color; if (!c) continue; let a = alt.get(c); if (!a) alt.set(c, a = { v: c.array.slice(), n: 0 }); a.n++; const mal = (k) => { for (let i = 0; i < c.array.length; i++) c.array[i] = i % c.itemSize < 3 ? a.v[i] * k : a.v[i]; c.needsUpdate = true; }; mal(.36); setTimeout(() => { if (a.n === 1) mal(.65); }, s * 700); setTimeout(() => { if (--a.n <= 0) { mal(1); alt.delete(c); } }, s * 1000); } }

// ---------------------------------------------------------------- Töne
const angemeldet = new WeakSet();
function stimme(ctx) {
  const A = ctx.audio; if (!A?.register || angemeldet.has(A)) return; angemeldet.add(A); let rausch = null, zerr = null;
  A.register('fach_noten', (ac, out, o) => {
    const t0 = (o.t ?? ac.currentTime) + .015, Q = [], hz = (m) => 440 * 2 ** ((m - 69) / 12); let ende = .2; if (!rausch) { rausch = ac.createBuffer(1, ac.sampleRate * .5 | 0, ac.sampleRate); const d = rausch.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; zerr = new Float32Array(257); for (let i = 0; i < 257; i++) zerr[i] = Math.tanh((i / 128 - 1) * 9); }
    const huelle = (t, v, l, an = .004) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + an); g.gain.exponentialRampToValueAtTime(.0008, t + l); return g; }, osz = (typ, f, t, l, ziel, f1) => { const s = ac.createOscillator(); s.type = typ; s.frequency.setValueAtTime(f, t); if (f1) s.frequency.exponentialRampToValueAtTime(f1, t + l * .4); s.connect(ziel); s.start(t); s.stop(t + l + .02); Q.push(s); }, filter = (typ, f, ziel, q = .7) => { const x = ac.createBiquadFilter(); x.type = typ; x.frequency.value = f; x.Q.value = q; x.connect(ziel); return x; };
    const nr = (typ, f, t, l, v) => { const s = ac.createBufferSource(), g = huelle(t, v, l, .001); s.buffer = rausch; s.connect(filter(typ, f, g)); g.connect(out); s.start(t, Math.random() * .1, l); Q.push(s); };
    for (const [ab, m, l = .5, v = 1, art = o.art] of o.noten) {
      const t = t0 + ab; ende = Math.max(ende, ab + l + 1.4);
      if (m === 'kick') { const g = huelle(t, .8 * v, .3, .002); g.connect(out); osz('sine', 140, t, .3, g, 46); } else if (m === 'tom') { const g = huelle(t, .6 * v, .34, .002); g.connect(out); osz('sine', 190, t, .34, g, 95); } else if (m === 'snare') { nr('highpass', 1300, t, .17, .4 * v); const g = huelle(t, .3 * v, .1); g.connect(out); osz('triangle', 210, t, .1, g); } else if (m === 'hat') nr('highpass', 7200, t, .06, .2 * v); else if (m === 'becken') nr('highpass', 4300, t, .48, .26 * v);
      else { const f = hz(m); if (art === 'xylo') { const g = huelle(t, .42 * v, .55, .001), h = huelle(t, .16 * v, .12, .001); g.connect(out); h.connect(out); osz('sine', f, t, .55, g); osz('sine', f * 3.93, t, .12, h); }
        else if (art === 'gitarre') { const L = l + 1.1, g = huelle(t, .34 * v, L, .002), x = filter('lowpass', f * 6 + 500, g, 1); x.frequency.setValueAtTime(f * 7 + 900, t); x.frequency.exponentialRampToValueAtTime(f * 1.6, t + L * .6); g.connect(out); osz('sawtooth', f, t, L, x); osz('triangle', f * 1.002, t, L, x); }
        else if (art === 'egit') { const L = l + .25, g = ac.createGain(), w = ac.createWaveShaper(), x = filter('lowpass', 2600, g, .9); w.curve = zerr; w.connect(x); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12 * v, t + .006); g.gain.setValueAtTime(.12 * v, t + l * .8); g.gain.linearRampToValueAtTime(0, t + L); g.connect(out); for (const q of [1, 1.4983]) osz('sawtooth', f * q, t, L, w); }
        else if (art === 'bass') { const L = l + .3, g = huelle(t, .5 * v, L, .005), x = filter('lowpass', 520, g, 2); g.connect(out); osz('sawtooth', f, t, L, x); osz('sine', f, t, L, g); }
        else { const L = l + 1.2, g = huelle(t, .3 * v, L, .003), h = huelle(t, .1 * v, L * .5, .002); g.connect(out); h.connect(out); osz('triangle', f, t, L, g); osz('sine', f * 2.003, t, L, h); osz('sine', f * 4.01, t, L * .3, h); } }
    }
    return { dur: ende, stop: (z = .05) => { for (const s of Q) try { s.stop(ac.currentTime + z); } catch { /* schon still */ } } };
  }, { ref: 5, max: 45 });
}
/** Melodie aus [Note, Schläge] in Zeiten umrechnen; s = Sekunden je Schlag */
export const weise = (l, s, v = 1) => { let t = 0; return l.map(([m, d]) => { const n = [t * s, m, d * s * .92, v]; t += d; return n; }).filter((n) => n[1]); };
export const LIEDER = { freude: [[64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1], [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, .5], [62, 2]], burg: [[72, 1], [72, 1], [72, 1], [67, 1.5], [69, .5], [71, 1], [72, 1], [71, 1], [69, 1], [67, 2]], jakob: [[60, 1], [62, 1], [64, 1], [60, 1], [60, 1], [62, 1], [64, 1], [60, 1], [64, 1], [65, 1], [67, 2], [64, 1], [65, 1], [67, 2]], elise: [[76, .5], [75, .5], [76, .5], [75, .5], [76, .5], [71, .5], [74, .5], [72, .5], [69, 1.5], [60, .5], [64, .5], [69, .5], [71, 1.5], [64, .5], [68, .5], [71, .5], [72, 2]], enten: [[60, 1], [62, 1], [64, 1], [65, 1], [67, 2], [67, 2], [69, 1], [69, 1], [69, 1], [69, 1], [67, 4]] };

// ---------------------------------------------------------------- Bildschirme
let schirmStoff = null; const SCH = () => { if (!schirmStoff) { schirmStoff = new InnenMaterial(); schirmStoff.name = 'schule-schirm'; schirmStoff.vertexColors = true; schirmStoff.roughness = .5; schirmStoff.sArt = 9; schirmStoff.wA.set(0, 1, 1, 0); schirmStoff.wC.x = 1; schirmStoff.map = textur(); } return schirmStoff; };
/** Alle Bildschirme eines Raums in einem Netz. liste: [{ u, y, v, h (schaut nach, Winkel wie Möbel), w, hoch, kipp }]; zeig(i, name|null) schaltet einen um (null = aus) */
export function schirme(Z, liste, name = 'monitor_code') {
  const n = liste.length, P = [], N = [], U = [], I = [], F = new Float32Array(n * 12); liste.forEach((s, i) => { const [x, z] = Z.p(s.u, s.v), a = Z.S + s.h + PI, C = cos(a), S = sin(a), w = (s.w ?? .515) / 2, h = (s.hoch ?? .295) / 2; for (const [q, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + C * q * w, Z.y + s.y + k * h, z - S * q * w); N.push(S, 0, C); U.push(0, 0); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const A = new THREE.Float32BufferAttribute(U, 2), K = new THREE.BufferAttribute(F, 3); g.setAttribute('uv', A); g.setAttribute('color', K); g.setIndex(I); const m = new THREE.Mesh(g, SCH()); m.name = 'schirme'; Z.b.extra.push(m);
  const zeig = (i, k) => { const u = k ? uv(k) : null, a = A.array, f = k ? .8 : .02; if (u) { a.set([u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]], i * 8); A.needsUpdate = true; } for (let j = 0; j < 12; j++) F[i * 12 + j] = f; K.needsUpdate = true; }; for (let i = 0; i < n; i++) zeig(i, liste[i].bild ?? name); return { n, zeig, netz: m };
}

/** Computertisch samt Einträgen für schirme(): [Tisch, …Schirme] */
export function pcTisch(Z, liste, u, v, h, n, o = {}) { (Z.stuehle ??= []).push(...(Z.m('computertisch', u, v, h, { n, ...o }).platz)); const a = h + PI, C = cos(a), S = sin(a), P = o.platz ?? .85; for (let i = 0; i < n; i++) { const x = -n * P / 2 + (i + .5) * P, z = .147; liste.push({ u: u + x * C + z * S, v: v - x * S + z * C, y: .74 + .2875, h: h + PI }); } }
/** Bild aus dem Atlas an einer eigenen Gruppe, oben aufgehängt (zum Herunterrollen, Drehen); schaut nach h */
export function hangbild(Z, name, u, y, v, h, w, hoch) { const g = new THREE.PlaneGeometry(w, hoch); g.translate(0, -hoch / 2, 0); const q = uv(name), A = g.attributes.uv; for (let i = 0; i < A.count; i++) A.setXY(i, q[0] + A.getX(i) * (q[2] - q[0]), q[1] + A.getY(i) * (q[3] - q[1])); g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(A.count * 3).fill(1), 3)); const m = new THREE.Mesh(g, Z.b.t('tafel').m), [x, z] = Z.p(u, v); m.position.set(x, Z.y + y, z); m.rotation.y = Z.S + h + PI; m.name = 'hangbild'; Z.b.extra.push(m); return m; }

// ---------------------------------------------------------------- Dinge für mehrere Räume
/** Glas mit Inhalt auf (x, y, z): art 0 Schlange, 1 Frosch, 2 Pflanze, 3 Fisch, 4 Qualle, 5 nur Flüssigkeit */
export function glas(F, x, y, z, r, h, art, c = '#b9c98a') {
  F.dreh('glas', x, z, [[r, y], [r, y + h * .86], [r * .8, y + h * .92]], 8, '#dcecd8'); F.dreh('lack', x, z, [[r * .86, y + h * .9], [r * .86, y + h], [0, y + h]], 7, '#2b2b2b'); F.dreh('lack', x, z, [[r * .96, y + .004], [0, y + .006]], 6, ton(c, .8));
  if (art === 5) { F.dreh('lack', x, z, [[r * .95, y + .005], [r * .95, y + h * .62], [0, y + h * .62]], 8, c); return; }
  if (art === 0) F.schlauch('lack', Array.from({ length: 9 }, (_, i) => [x + cos(i * 1.25) * r * .62, y + .03 + h * .075 * i, z + sin(i * 1.25) * r * .62]), (t) => .012 * (1.15 - t * .8), '#7f8a4a', 4); else if (art === 1) { F.kugel('lack', x, y + h * .34, z, r * .52, '#7a8f4f', 6, 1.2); for (const s of [-1, 1]) F.stab('lack', [x + s * r * .3, y + h * .3, z], [x + s * r * .62, y + .03, z + r * .2], .008, '#7a8f4f', 3); }
  else if (art === 2) { for (let i = 0; i < 4; i++) F.stab('lack', [x, y + .02, z], [x + cos(i * 1.6) * r * .6, y + h * (.5 + i * .08), z + sin(i * 1.6) * r * .6], .009, '#6d9a4a', 3, .003); } else if (art === 3) { F.kugel('lack', x, y + h * .42, z, r * .4, '#c9b27a', 6, 2.1); F.prisma('lack', [[x - r * .3, y + h * .1], [x + r * .3, y + h * .1], [x, y + h * .24]], 'z', z - .004, z + .004, '#c9b27a'); }
  else { F.dreh('lack', x, z, [[r * .62, y + h * .5], [r * .5, y + h * .64], [0, y + h * .72]], 7, '#d9b0c4'); for (let i = 0; i < 4; i++) F.stab('lack', [x + cos(i * 1.6) * r * .4, y + h * .5, z + sin(i * 1.6) * r * .4], [x + cos(i * 1.6 + .4) * r * .5, y + h * .14, z + sin(i * 1.6 + .4) * r * .5], .005, '#d9b0c4', 3); }
}
/** Offenes Regal mit Sammlung an der Wand; fuell(F, x, y, z, i, r) stellt ein Ding hin */
export const sammelregal = (w, h, fach, je, fuell, o = {}) => { const F = new Form({ seed: o.seed ?? 3 }), d = o.d ?? .36, c = o.farbe ?? '#b98c55'; for (const s of [-1, 1]) F.box('holz', s * (w / 2 - .015), 0, d / 2, .03, h, d, c); F.box('holz', 0, 0, .01, w, h, .015, ton(c, .7)); let n = 0; for (let j = 0; j <= fach; j++) { const y = .06 + j * (h - .09) / fach; F.box('holz', 0, y, d / 2, w - .06, .025, d - .01, c, { unten: true }); if (j < fach) for (let i = 0; i < je; i++) fuell(F, -w / 2 + (i + .5) * w / je + (F.r() - .5) * .04, y + .025, d * .52, n++, F.r, (h - .09) / fach - .04); } F.klotz(w, d, h, 0, d / 2, { walkable: false }); F.platz(0, d + .55, 0, 'steh'); F.schatten(w, d, 0, d / 2, .5); return F; };
/** Flasche mit Etikett */
export function flasche(F, x, y, z, r, h, c, et = '#f2efe4') { F.dreh('lack', x, z, [[r, y], [r, y + h * .64], [r * .4, y + h * .8], [r * .5, y + h], [0, y + h]], 6, (j) => j > 1 ? '#24282b' : c); F.quad('lack', [x - r * .62, y + h * .16, z + r * .96], [x + r * .62, y + h * .16, z + r * .96], [x + r * .62, y + h * .46, z + r * .96], [x - r * .62, y + h * .46, z + r * .96], et); }
/** Stromausfall im Schulnetz: Serverraum zieht den Stecker, alle Informatikräume werden dunkel */
export const NETZ = { bis: 0, get weg() { return performance.now() < this.bis; } };
