// Steinhüpfen als Physik ohne Grafik (läuft auch in node). Stoßmodell nach Bocquet/Clanet: bester Anstellwinkel um 20°, Mindesttempo, Drall hält die Lage,
// ohne Drall taucht die Nase ein; mit Drall kippt der Stein langsam zur Seite und zieht eine Kurve. Wellen kippen die Wasserfläche: Rampe oder Ende.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, G = 9.81, GRAD = Math.PI / 180, TRUDEL = .17; // s zwischen zwei Hopsern
/** m kg, r m, flach 0..1, tempo Höchsttempo m/s, lenk Kurvenfreude, mal Punktefaktor, passt: Kennungen der Würfe (steine-welt.js), für die Mia ihn empfiehlt */
export const STEINE = [
  { id: 'schiefer', name: 'Der Streber', text: 'Schiefer, flach, ausgewogen. Hat bestimmt Abitur.', m: .1, r: .046, flach: .93, tempo: 19, lenk: 1, mal: 1, passt: ['finale'] },
  { id: 'pizza', name: 'Die Pizza', text: 'Groß und schwer. Langsam, aber Wellen sind ihr egal.', m: .27, r: .075, flach: .9, tempo: 15.4, lenk: .5, mal: 1, stur: .75, passt: ['kahn'] },
  { id: 'teller', name: 'Käthes Teller', text: 'Scherbe von gestern. Federleicht, viele Hopser. Sag ihr nichts.', m: .055, r: .05, flach: 1, tempo: 20, lenk: 1.3, mal: 1, wind: 1, passt: ['ruhig'] },
  { id: 'kiesel', name: 'Der Kurvige', text: 'Hosentaschenkiesel. Lenkt sich wie ein Moped.', m: .065, r: .036, flach: .84, tempo: 19, lenk: 2.3, mal: 1.15, passt: ['enten'] },
  { id: 'ziegel', name: 'Der Altbau', text: 'Ein Stück Dachziegel, denkmalgeschützt. Punkte mal 1,3.', m: .15, r: .052, flach: .7, tempo: 17.5, lenk: .8, mal: 1.3, passt: ['parcours'] },
  { id: 'klops', name: 'Der Klops', text: 'Rund wie ein Königsberger. Hüpft nur unter Protest. Punkte mal 2.', m: .17, r: .042, flach: .32, tempo: 17.5, lenk: .6, mal: 2 },
];
export class Flug {
  /** wasser(x,z,t,out) -> {h, sx, sz} (Höhe über Spiegel, Steigung) ; koerper(flug, dt) prüft Hindernisse und darf eingreifen */
  constructor(st, o, wasser, koerper = null) {
    this.st = st; this.w = wasser; this.k = koerper; this.x = o.x; this.y = o.y; this.z = o.z; this.x0 = o.x; this.z0 = o.z; const v = o.v, c = Math.cos(o.hoch), h = o.h; this.vx = -Math.sin(h) * v * c; this.vz = -Math.cos(h) * v * c; this.vy = Math.sin(o.hoch) * v; this.alpha = o.alpha ?? 19 * GRAD; this.beta = 0; this.drall = clamp(o.drall, 0, 1); this.sinn = o.sinn ?? 1; this.hopser = 0; this.t = 0; this.aus = null; this.ev = []; this.winkel = 0; this.letzt = 0; this.kette = 0; this.O = { h: 0, sx: 0, sz: 0 }; this.v0 = v; this.stelle = []; this.wind = o.wind ?? 0; this.hopp = -9; this.weit = 0; this.takt = 9; this.ketteMax = 0; this.turbo = o.turbo ?? 1; // so stark schiebt eine Hopp-Kette an
  }
  get v() { return Math.hypot(this.vx, this.vz); } /** größte Entfernung vom Werfer */ get weite() { return this.weit; }
  /** Zeit bis zum nächsten Aufsetzen, grob */
  get bis() { const h = this.y - this.O.h - this.st.r * .3, d = this.vy * this.vy + 2 * G * Math.max(0, h); return (this.vy + Math.sqrt(d)) / G; }
  /** Ausrollen: Die Hopser kommen schneller, als man rufen kann. Zurufe zählen dann nicht mehr, auch nicht als Fehler */
  get trudelt() { return this.takt < TRUDEL; }
  /** langsamer als das hält ihn das Wasser nicht mehr */
  get vEnde() { return 2.3 + 2.6 * (1 - this.st.flach); }
  /** Zuruf im Takt: true, wenn der Moment passt */
  ruf() { if (this.aus || this.t - this.hopp < .12 || this.trudelt) return null; const nach = this.t - this.letzt, vor = this.bis, w = .075 + Math.min(.045, vor * .06); this.hopp = this.t; if (this.hopser && nach < w * .8 && this.gerufen !== this.hopser) { this.gerufen = this.hopser; this.#hilf(); return true; } if (vor < w && this.gerufen !== this.hopser + 1) { this.gerufen = this.hopser + 1; this.#hilf(); return true; } this.kette = 0; this.drall = Math.max(0, this.drall - .035); return false; }
  /** jeder Treffer hält Lage und Drall, eine Kette ohne Fehler schiebt zusätzlich an: nur so geht es bis ans andere Ufer */
  #hilf() { this.kette++; this.ketteMax = Math.max(this.ketteMax, this.kette); this.rufe = (this.rufe ?? 0) + 1; const f = Math.max(0, 1 - this.rufe / 18); this.drall = Math.min(1, this.drall + .012 + .033 * f); this.alpha += (19 * GRAD - this.alpha) * .4; this.beta *= .75; const s = 1 + .014 * f + this.turbo * Math.min(.032, .004 * Math.max(0, this.kette - 3)) * clamp((this.v - 6) / 5, 0, 1); this.vx *= s; this.vz *= s; this.leicht = 1 - .4 * f; if (this.t - this.letzt < .1) this.vy *= 1.03; else this.schub = 1.03; }
  step(dt, lehnen = 0) { const n = Math.max(1, Math.ceil(dt / .004)); for (let i = 0; i < n && !this.aus; i++) this.#s(dt / n, lehnen); }
  #s(h, lehnen) {
    const S = this.st; this.t += h; this.winkel += this.drall * 62 * h * this.sinn; const v = this.v, d = Math.exp(-(.00105 / S.m) * v * h * .5); this.vx *= d; this.vz *= d; this.vy -= G * h * (1 - .1 * S.flach * clamp(v / 16, 0, 1) * Math.cos(this.alpha));
    // Kurve: Seitenneigung aus Drall und Mitlehnen
    this.beta += (lehnen * .75 * S.lenk * (.4 + .6 * this.drall)) * h; this.beta = clamp(this.beta, -.62, .62); const q = this.beta * 3.4 * h, ux = this.vx / (v || 1), uz = this.vz / (v || 1); this.vx += -uz * q * Math.min(1, v / 8); this.vz += ux * q * Math.min(1, v / 8); if (S.wind) this.vx += this.wind * h * .5;
    this.x += this.vx * h; this.y += this.vy * h; this.z += this.vz * h; this.weit = Math.max(this.weit, Math.hypot(this.x - this.x0, this.z - this.z0)); if (this.k?.(this, h)) return; const O = this.w(this.x, this.z, this.t, this.O), tief = O.h + S.r * Math.sin(clamp(this.alpha, 0, 1)) * .5; if (this.y <= tief && this.t - this.letzt > .012) this.#kontakt(O, tief);
  }
  #kontakt(O, tief) {
    const S = this.st, stur = 1 - (S.stur ?? 0), sx = O.sx * stur, sz = O.sz * stur, l = Math.hypot(sx, 1, sz), nx = -sx / l, ny = 1 / l, nz = -sz / l; let vn = this.vx * nx + this.vy * ny + this.vz * nz; if (vn >= 0) { if (this.y < tief) this.y = tief; return; }
    const v = this.v, ges = Math.hypot(v, this.vy), steil = Math.asin(clamp(-vn / ges, 0, 1)), a = this.alpha / GRAD, guete = Math.exp(-(((a - 19) / 17) ** 2)), vmin = 2.3 + 2.6 * (1 - S.flach) + 1.5 * (1 - guete); const kipp = Math.abs(this.beta) > .55 || a < 3.5 || a > 46;
    if (v < vmin || steil > (22 + 16 * S.flach) * GRAD * (.55 + .45 * guete) || kipp) { this.aus = steil > .5 ? 'platsch' : kipp ? a < 3.5 ? 'nase' : 'kante' : v < vmin * 1.25 ? 'sanft' : 'platsch'; this.y = O.h; this.ev.push({ k: 'aus', art: this.aus, v }); return; }
    const e = (.645 + .225 * S.flach) * (.72 + .28 * guete) * (this.schub ?? 1) * (.8 + .2 * clamp(v / 9, 0, 1)), mu = .098 + .27 * (1 - S.flach) + .16 * (1 - guete) + .06 * (1 - this.drall), J = -(1 + e) * vn; this.schub = 1; this.vx += J * nx; this.vy += J * ny; this.vz += J * nz; const w = this.v, loss = Math.min(w * .6, (this.leicht ?? 1) * mu * J + .07 + .26 * (1 - S.flach)); this.vx *= 1 - loss / w; this.vz *= 1 - loss / w; this.leicht = 1; this.vy = Math.max(this.vy, .5);
    this.drall = Math.max(0, this.drall - .017 - .05 * (1 - S.flach) - J * .0042); const halt = .1 + this.drall; this.alpha -= .0024 * J / (halt * halt) * (1.4 - .4 * S.flach); this.beta += this.sinn * .0058 * J / halt; this.y = tief + .001; const rampe = Math.hypot(sx, sz) > .1 && -(sx * this.vx + sz * this.vz) < 0; if (!(this.gerufen >= this.hopser) && !this.trudelt) this.kette = 0; this.hopser++; this.stelle.push(this.x, this.z); const seit = this.takt = this.t - this.letzt; this.letzt = this.t; // einen Hopser verschlafen: Kette gerissen this.ev.push({ k: 'hopser', n: this.hopser, J, rampe, x: this.x, z: this.z, v: this.v, seit });
  }
  /** Abprall an einem festen Körper mit Normale (nx,ny,nz), e Rückprall */
  prall(nx, ny, nz, e = .5, reib = .85) { const k = this.vx * nx + this.vy * ny + this.vz * nz; if (k >= 0) return 0; this.vx -= (1 + e) * k * nx; this.vy -= (1 + e) * k * ny; this.vz -= (1 + e) * k * nz; this.vx *= reib; this.vz *= reib; return -k; }
}
