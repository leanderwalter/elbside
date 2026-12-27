// Himmel, Tageszeit, Wetter, Licht. Wittenberg Mitte Juni: Sonnenaufgang 4:50, Untergang 21:30, höchster Stand 13:10 Uhr.
// In der Winter-Edition (core/edition.js) ist es der 23. Dezember: Aufgang 8:10, höchster Stand 12:08 (keine 15°), Untergang 15:55, dunkel ab 17:00. Schnee liegt immer, Regen und Gewitter gibt es nicht (sie werden zu Schneefall).
//   tagstunde(h): rechnet eine Sommerstunde auf die gleiche Tageszeit im Winter um (Minispiele wollen Licht, nicht 20 Uhr)
// ctx.sky: hour, setHour(h), speed (1 = eine Spielstunde in 2,5 Minuten, 0 = Zeit steht), weather, setWeather(w, sek?), 'auto' gibt das Wetter wieder frei,
//   innen (Räume und Dächer, siehe gfx/innen.js, auch als ctx.innen), sunDir (echte Sonne), lightDir (Sonne oder Mond, wirft Schatten), sunColor (Farbe mal Stärke), night 0..1, wind {x, z} m/s, wet, snow, rain, fog 0..1, flash(), uniforms (für eigene Shader, siehe gfx/welt.js), sun, hemi.
// Ereignisse: sky:hour {hour}, sky:weather {weather}, sky:lightning {x, z, dist}.
import * as THREE from 'three';
import { W, U } from '../gfx/welt.js';
import { innen } from '../gfx/innen.js';
import { bakeDetail } from '../gfx/materials.js';
import { Nachbearbeitung } from '../gfx/post.js';
import { Sicht, Schattenspeicher } from '../gfx/sicht.js';
import { Wolken, H } from './himmel-wolken.js';
import { Niederschlag } from './himmel-wetter.js';
import { edition } from '../core/edition.js';

const R = Math.PI / 180, SB = Math.sin(51.8664 * R), CB = Math.cos(51.8664 * R), LIEGT = .92;
const sonne = () => edition.winter ? { mittag: 12 + 8 / 60, dek: -23.4 * R, mond: 21 * R } : { mittag: 13 + 10 / 60, dek: 23.3 * R, mond: 6 * R }; // im Winter steht der Vollmond hoch
const mix = (a, b, t) => a + (b - a) * t, klemm = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, glatt = (a, b, x) => { x = klemm((x - a) / (b - a)); return x * x * (3 - 2 * x); };
/** Richtung zum Gestirn mit Deklination dek (rad) bei Stundenwinkel t (rad) */
function richtung(dek, t, out) { const sd = Math.sin(dek), cd = Math.cos(dek), ct = Math.cos(t); return out.set(-cd * Math.sin(t), SB * sd + CB * cd * ct, -(CB * sd - SB * cd * ct)); }

// Farbstützen nach Sonnenhöhe in Grad: Zenit, Mitte, Horizont, Gegenlicht (Farbe, Stärke), Sonnenlicht, Wolkenlicht, Himmelslicht, Bodenlicht
const F = [
  [-16, ['#121a30', .30], ['#1f2a42', .38], ['#36435c', .44], ['#42526f', .5], ['#ffffff', 0], ['#93a3c8', .11], ['#93a4cf', .5], ['#565d6c', .32]],
  [-10, ['#14213f', .38], ['#27375a', .48], ['#46536f', .58], ['#686b86', .74], ['#ffffff', 0], ['#93a3c8', .13], ['#93a6d4', .58], ['#575f70', .36]],
  [-5, ['#1b3164', .55], ['#3c507f', .66], ['#7f7a94', .85], ['#e08a5e', 1.05], ['#ff6a30', 0], ['#c9707a', .5], ['#8ea0d8', .9], ['#655f6e', .46]],
  [-1.5, ['#2b4d86', .72], ['#66789e', .85], ['#c39a92', 1.0], ['#ff9c58', 1.55], ['#ff7438', .1], ['#ff8a62', 1.15], ['#a3b1dc', 1.2], ['#80726f', .62]],
  [2, ['#35609d', .86], ['#7f93b4', .98], ['#e0b697', 1.12], ['#ffb163', 1.9], ['#ff8748', 1.5], ['#ffae78', 1.9], ['#aebcdf', 1.42], ['#94826f', .8]],
  [7, ['#3a70b4', .98], ['#86a6cb', 1.08], ['#e6cdb0', 1.2], ['#ffcf8f', 1.8], ['#ffad6c', 3.2], ['#ffd2a2', 2.5], ['#b4c8e8', 1.5], ['#a3937a', .95]],
  [16, ['#3c79c4', 1.08], ['#86b0d9', 1.16], ['#d8d9d2', 1.25], ['#fff0cf', 1.65], ['#ffd2a0', 4.5], ['#ffeccf', 2.9], ['#bcd3f0', 1.55], ['#ab9f84', .98]],
  [35, ['#3676c8', 1.12], ['#7cafe0', 1.2], ['#c6dae6', 1.28], ['#f1f0e2', 1.55], ['#ffe9c9', 5.0], ['#fff8ea', 3.2], ['#bfd8f5', 1.55], ['#aea78c', 1.08]],
  [62, ['#2f6ec2', 1.12], ['#73aae0', 1.2], ['#bfd8e8', 1.3], ['#e6eeea', 1.5], ['#fff2dc', 5.1], ['#ffffff', 3.3], ['#c2dbf7', 1.6], ['#b1ac92', 1.12]],
].map(([e, ...f]) => [e, ...f.map(([c, s]) => new THREE.Color(c).multiplyScalar(s))]);
const NAMEN = ['zen', 'mitte', 'rand', 'gegen', 'sonne', 'wolke', 'himmel', 'boden'];

// Wetterlagen: Bedeckung, Dichte, Schleier, Dicke der Wolken (m), Dunst (log), Sonne, Himmelslicht, Grau, Dunkelheit der Wolken, Regen, Schnee, Wind, Bodennebel, Wolkenschatten
const WETTER = {
  clear: { cov: .37, dens: 1, cir: .42, dick: 1000, dunst: 1, sonne: 1, amb: 1, grau: 0, dunkel: 0, regen: 0, schnee: 0, wind: 2.6, boden: 0, ws: .55 },
  cloudy: { cov: .66, dens: 1.1, cir: .5, dick: 1500, dunst: 1.25, sonne: .72, amb: 1.04, grau: .3, dunkel: .12, regen: 0, schnee: 0, wind: 4.6, boden: 0, ws: .72 },
  rain: { cov: 1.02, dens: .9, cir: 0, dick: 1700, dunst: 3.4, sonne: .16, amb: 1.0, grau: .86, dunkel: .36, regen: .75, schnee: 0, wind: 6, boden: .12, ws: 0 },
  storm: { cov: 1.12, dens: 1.5, cir: 0, dick: 2600, dunst: 4.2, sonne: .07, amb: .62, grau: .93, dunkel: .68, regen: 1, schnee: 0, wind: 13, boden: 0, ws: 0 },
  fog: { cov: .8, dens: .6, cir: 0, dick: 900, dunst: 42, sonne: .28, amb: 1.0, grau: .72, dunkel: .08, regen: 0, schnee: 0, wind: .8, boden: 1, ws: 0 },
  snow: { cov: 1.0, dens: .7, cir: 0, dick: 1400, dunst: 7, sonne: .16, amb: 1.12, grau: .85, dunkel: .04, regen: 0, schnee: .8, wind: 2.2, boden: 0, ws: 0 },
};
/** Winter-Edition: frostklar, bewölkt, leichter Schneefall, Nebel */
const WINTER = {
  clear: { ...WETTER.clear, cov: .3, dens: .8, cir: .6, dunst: 1.5, amb: 1.06, wind: 1.4, ws: .4 },
  cloudy: { ...WETTER.cloudy, cov: .74, dunst: 2, sonne: .6, amb: 1.1, wind: 2.4 },
  snow: { ...WETTER.snow, cov: .92, dunst: 3.6, sonne: .3, amb: 1.12, grau: .55, schnee: .34, wind: 1.1 },
  fog: { ...WETTER.fog, dunst: 22, boden: .8 },
};
const lage = (w) => edition.winter && WINTER[w] || WETTER[w], imWinter = (w) => edition.winter ? { rain: 'snow', storm: 'snow' }[w] ?? w : w;
/** zufälliges Wetter: von -> [[nach, Gewicht], ...] */
const WECHSEL = { clear: [['cloudy', 5], ['clear', 4]], cloudy: [['clear', 6], ['rain', 3], ['cloudy', 2], ['storm', .5]], rain: [['cloudy', 6], ['clear', 2], ['storm', 1]], storm: [['rain', 4], ['cloudy', 3]], fog: [['clear', 5], ['cloudy', 2]], snow: [['cloudy', 1]] };
const WECHSEL_W = { clear: [['clear', 4], ['snow', 4], ['cloudy', 2]], cloudy: [['snow', 5], ['clear', 4]], snow: [['clear', 4], ['cloudy', 3], ['snow', 2]], fog: [['clear', 5], ['cloudy', 2]] };

const c1 = new THREE.Color(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), vx = new THREE.Vector3(), vy = new THREE.Vector3(), OBEN = new THREE.Vector3(0, 1, 0);

export default {
  id: 'sky', hour: 14, speed: 1, weather: 'clear', night: 0, wet: 0, snow: 0, rain: 0, fog: 0, wind: { x: 2, z: -1 }, uniforms: U, innen,

  init(ctx) {
    this.ctx = ctx; ctx.innen = innen; innen.verbinde(ctx); const { renderer, scene, quality: q } = ctx; renderer.toneMapping = THREE.CustomToneMapping; this.q = q;
    this.sunDir = U.sunDir.value; this.lightDir = U.lightDir.value; this.moonDir = new THREE.Vector3(0, 1, 0); this.sunColor = U.sunColor.value; this.fogColor = U.horizonColor.value;
    this.k = {}; for (const n of NAMEN) this.k[n] = new THREE.Color(); this.w = { ...lage('clear') }; this.ziel = 'clear'; this.snow = edition.winter ? LIEGT : 0; this.tempo = 1; this.frei = 0; this.naechstes = 240 + Math.random() * 200; this.richt = 1.1; this.boe = 0; this.blitz = 0; this.blitzIn = 5; this.donner = [];
    const t = ctx.query.has('test'), s = t ? null : ctx.save.get('sky', null); this.hour = s?.hour ?? (t ? edition.winter ? 16.5 : 14 : edition.winter ? 16.5 : 9.6);
    bakeDetail(renderer, q ? 512 : 256);
    scene.fog = new THREE.Fog('#c6dae6', 600, 9000); scene.background = null; renderer.setClearColor('#c6dae6', 1);
    this.hemi = new THREE.HemisphereLight('#bfd8f5', '#aea78c', 1); scene.add(this.hemi);
    new Sicht(ctx); ctx.sicht.neu = () => { this.altNah = null; }; this.speicher = new Schattenspeicher(ctx, this); // ctx.sicht: Verdeckung durch Häuser, fester Teil der Schatten
    this._schatten(q);
    this.wolken = new Wolken(renderer, scene, q); this.regen = new Niederschlag(ctx, q); this.post = new Nachbearbeitung(ctx, this); ctx.render = (real) => this.post.render(real);
    ctx.bus.on('settings', ({ k }) => { if (k === 'quality') { this._schatten(ctx.quality); this.post.neu(); } });
    ctx.bus.on('player:teleport', () => { this.fernIn = 0; this.altNah = null; });
    ctx.bus.on('edition', () => { this.hStand = null; this.snow = edition.winter ? LIEGT : 0; this._wechsel(edition.winter ? imWinter(this.weather) : this.weather === 'snow' ? 'cloudy' : this.weather, 0); this.setHour(this.hour); });
    this._stand(true); this._licht(0); this._wolken(); this.wolken.update(0, 0, 0); this.std = Math.floor(this.hour);
  },

  // --- Bedienung ---
  setHour(h) { const alt = this.hour; this.hour = ((h % 24) + 24) % 24; this.std = Math.floor(this.hour); const d = Math.abs(this.hour - alt); if (this.wolken) { this._stand(true); this._licht(0); if (Math.min(d, 24 - d) > .2) { this._wolken(); this.wolken.sofort(); } this.fernIn = 0; } },
  /** Sommerstunde -> gleiche Tageszeit im Winter: 5 bis 21.5 Uhr wird 8.4 bis 16.2 Uhr, die Nacht bleibt */
  tagstunde(h) { return edition.winter && h >= 5 && h <= 21.5 ? 8.4 + (h - 5) / 16.5 * 7.8 : h; },
  /** w: clear | cloudy | rain | fog | storm | snow | auto; sek = Dauer des Übergangs (0 = sofort). Bleibt mindestens zehn Minuten, danach wechselt es wieder von selbst. */
  setWeather(w, sek) {
    if (w === 'auto') { this.frei = 0; return; } if (!WETTER[w]) return; w = imWinter(w); if (w === 'snow' && !edition.winter && this.ctx?.query.get('weather') !== 'snow') w = 'cloudy'; /* ein im Winter gemerktes Wetter schneit den Sommer nicht ein (nur ?weather=snow darf das) */ this.frei = 600; this._wechsel(w, sek ?? (this.ctx?.time.now < 4 ? 0 : 7));
  },
  /** Blitz mit Donner, optional an einem Ort */
  flash(x, z) {
    if (edition.winter) return; const { ctx } = this, k = ctx.camera.position, a = Math.random() * 6.283, d = 500 + Math.random() * 1900; x ??= k.x + Math.cos(a) * d; z ??= k.z + Math.sin(a) * d; const dist = Math.hypot(x - k.x, z - k.z);
    this.regen.zuck(x, ctx.world?.height?.(x, z) ?? 0, z, 950, k); this.blitz = 1; this.donner.push({ t: Math.min(5, dist / 343), x, z, dist }); ctx.bus.emit('sky:lightning', { x, z, dist });
  },
  _wechsel(w, sek) {
    const neu = this.weather !== w; this.weather = w; this.von = { ...this.w }; this.nach = lage(w); this.ueber = 0; this.dauer = Math.max(sek, .001);
    if (sek <= 0) { Object.assign(this.w, this.nach); this.nach = null; this.wet = this.w.regen > 0 ? 1 : 0; this.snow = this.w.schnee > 0 ? 1 : edition.winter ? LIEGT : 0; if (this.wolken) { this._stand(true); this._licht(0); this._wolken(); this.wolken.sofort(); } }
    if (neu) this.ctx?.bus.emit('sky:weather', { weather: w });
  },

  // --- Ablauf ---
  update(dt, ctx) {
    this.hour = (this.hour + dt / 150 * this.speed * (edition.winter && this.speed === 1 && this.hour > 15.8 && this.hour < 20 ? .5 * (ctx.weihnachtsmarkt?.zeitlupe ?? 1) : 1)) % 24; /* der Winterabend darf doppelt so lange dauern, auf dem offenen Weihnachtsmarkt noch länger */ const std = Math.floor(this.hour); if (std !== this.std) { this.std = std; ctx.bus.emit('sky:hour', { hour: std }); }
    if (!ctx.query.has('test')) { if (this.frei > 0) this.frei -= dt; else if (!ctx.minigames?.active && (this.naechstes -= dt) < 0) this._zufall(); if ((this.merk = (this.merk ?? 0) + dt) > 20) { this.merk = 0; ctx.save.set('sky', { hour: +this.hour.toFixed(2) }); } }
    U.time.value += dt;
    if (this.nach) { this.ueber = Math.min(1, this.ueber + dt / this.dauer); const t = this.ueber * this.ueber * (3 - 2 * this.ueber); for (const k in this.nach) this.w[k] = k === 'dunst' ? Math.exp(mix(Math.log(this.von[k]), Math.log(this.nach[k]), t)) : mix(this.von[k], this.nach[k], t); if (this.ueber >= 1) this.nach = null; }
    const w = this.w; this.wet += klemm(glatt(.02, .4, w.regen) - this.wet, -dt / 70, dt / 14); this.snow += klemm(Math.max(edition.winter ? LIEGT : 0, glatt(.02, .4, w.schnee)) - this.snow, -dt / 40, dt / 30); this.rain = w.regen; this.fog = klemm(Math.log(w.dunst) / Math.log(42));
    this.richt += dt * .004 * Math.sin(U.time.value * .013); this.boe = .5 + .5 * Math.sin(U.time.value * .37) * Math.sin(U.time.value * .11 + 2); const v = w.wind * (.75 + .5 * this.boe); this.wind.x = Math.cos(this.richt) * v; this.wind.z = -Math.sin(this.richt) * v * .7;
    if (this.weather === 'storm' && w.regen > .8 && (this.blitzIn -= dt) < 0) { this.blitzIn = 4 + Math.random() * 11; this.flash(); }
    for (let i = this.donner.length - 1; i >= 0; i--) { const d = this.donner[i]; if ((d.t -= dt) < 0) { this.donner.splice(i, 1); ctx.audio?.play?.('thunder', { vol: klemm(1.15 - d.dist / 3000, .25, 1), rate: mix(1.1, .75, klemm(d.dist / 2500)) }); if (d.dist < 700) ctx.cam?.shake?.(.25); } }
  },
  _zufall() {
    const h = this.hour, W2 = edition.winter ? WECHSEL_W : WECHSEL, l = W2[this.weather] ?? W2.clear; let s = 0, w = 'clear'; for (const [, g] of l) s += g; s *= Math.random(); for (const [n, g] of l) if ((s -= g) <= 0) { w = n; break; }
    if ((edition.winter ? h > 6.5 && h < 9 : h > 3.5 && h < 6) && Math.random() < .3) w = 'fog'; this.naechstes = (w === 'storm' || w === 'fog' ? 150 : w === 'rain' ? 200 : 300) * (.7 + Math.random() * .8); this._wechsel(w, 45);
  },
  /** nach allen Bewegungen: Licht, Schatten, Wolken, Regen */
  late(dt, ctx) {
    innen.update(ctx.time.real ?? .016); if (ctx.time.frame % 40 === 7) this._dichte(ctx); H.hStadt.value += ((this.stadt ?? 0) - H.hStadt.value) * Math.min(1, (ctx.time.real ?? 0) * 1.5); this._stand(false); this._licht(ctx.time.real ?? .016);
    this._wolken(); this.wolken.update(dt, this.wind.x * 1.6 + 4, this.wind.z * 1.6);
    this.regen.update(ctx.time.real ?? .016, dt, this.w.regen, this.w.schnee, this.wind.x, this.wind.z, this.hemi.color);
  },

  /** wie dicht bebaut ist es hier? Hebt die gespiegelte Häuserkante an. */
  _dichte(ctx) { const p = ctx.camera.position, w = ctx.world; if (!w?.near) return; let n = 0; for (const c of w.near(p.x, p.z, 45)) if (c.kind === 'building') n++; const y = p.y - w.height(p.x, p.z); this.stadt = klemm(n / 14) * klemm(1 - (y - 8) / 25); },
  _wolken() { const w = this.w; this.wolken.set(w.cov, w.dens, w.cir, w.dick, this.lichtEcht); },
  /** direkt vor dem Zeichnen (Kamera steht jetzt fest) */
  vorBild(ctx) {
    const c = ctx.camera, h = c.position.y - (ctx.world?.height?.(c.position.x, c.position.z) ?? 0), n = ctx.cam?.mode === 'first' ? .1 : h > 220 ? 2.5 : h > 90 ? 1.2 : h > 30 ? .5 : .2; // nahe Ebene so weit weg wie möglich, sonst flimmern ferne Flächen
    if (c.near !== n) { c.near = n; c.updateProjectionMatrix(); } c.updateMatrixWorld(); ctx.sicht.bild(c); if (!ctx.sicht.blind) this._folgen(ctx); // ohne Fenster im Bild sieht niemand einen Schatten
  },

  // --- Sonnenstand (in kleinen Schritten, damit Schattenkanten nicht flimmern) ---
  _stand(sofort) {
    if (!sofort && Math.abs(this.hour - (this.hStand ?? -9)) < .009) return; this.hStand = this.hour; const so = sonne(), t = (this.hour - so.mittag) * 15 * R;
    richtung(so.dek, t, this.sunDir); richtung(so.mond, t + 188 * R, this.moonDir); this.el = Math.asin(this.sunDir.y) / R + .6; const mond = this.el < -2.6; this.mond = mond;
    this.lichtEcht = (this.lichtEcht ?? new THREE.Vector3()).copy(this.el < -7 ? this.moonDir : this.sunDir); if (this.lichtEcht.y < .02) { this.lichtEcht.y = .02; this.lichtEcht.normalize(); }
    this.lightDir.copy(mond ? this.moonDir : this.sunDir); const min = mond ? .3 : .055; if (this.lightDir.y < min) { const l = Math.hypot(this.lightDir.x, this.lightDir.z), s = Math.sqrt(1 - min * min) / l; this.lightDir.set(this.lightDir.x * s, min, this.lightDir.z * s); }
    this.night = 1 - glatt(-7, 1.5, this.el);
  },
  /** Farben mischen, Licht und geteilte Uniforms setzen */
  _licht(real) {
    const { k, w, el } = this; let i = 0; while (i < F.length - 2 && el > F[i + 1][0]) i++; const a = F[i], b = F[i + 1], t = klemm((el - a[0]) / (b[0] - a[0])); NAMEN.forEach((n, j) => k[n].lerpColors(a[j + 1], b[j + 1], t));
    const g = w.grau, dk = 1 - w.dunkel, hell = lum(k.rand) * .55 + lum(k.mitte) * .45; this.blitz = klemm(this.blitz - Math.max(0, real) * 3.2); /* nur flash() darf ihn heben: eine Bildzeit unter 0 hat hier einmal die ganze Spiegelkarte verstrahlt */ const bl = this.blitz > 0 ? this.blitz * this.blitz * (Math.sin(this.blitz * 40) > -.4 ? 1 : .3) : 0;
    for (const n of ['zen', 'mitte', 'rand', 'gegen']) { const f = n === 'zen' ? .74 : n === 'mitte' ? .86 : 1; c1.setRGB(hell * .97 * f, hell * 1.0 * f, hell * 1.06 * f); if (n === 'gegen') c1.lerp(k.gegen, .28); k[n].lerp(c1, g).multiplyScalar(mix(1, dk, g) * (n === 'rand' || n === 'gegen' ? 1 : mix(1, .92, g))); }
    const ha = lum(k.himmel); c1.setRGB(ha * .96, ha, ha * 1.07); k.himmel.lerp(c1, g * .85).multiplyScalar(w.amb); const hb = lum(k.boden); c1.setRGB(hb, hb, hb * 1.02); k.boden.lerp(c1, g * .6).multiplyScalar(mix(w.amb, w.amb * .8, g)); if (this.snow > .01) k.boden.lerp(c1.setRGB(ha * .9, ha * .95, ha), this.snow * .6);
    // Sonne oder Mond
    const m = this.mond ? glatt(-3.2, -8, el) * glatt(-.05, .25, this.moonDir.y) * .82 : 0; if (this.mond) this.sunColor.setRGB(.68 * m, .8 * m, 1.02 * m); else this.sunColor.copy(k.sonne); this.sunColor.multiplyScalar(w.sonne);
    this.hemi.color.copy(k.himmel).multiplyScalar(1 + bl * 5); this.hemi.groundColor.copy(k.boden).multiplyScalar(1 + bl * 2.5); // Blitz nur hier und in der Kuppel, nicht in den Farben (sonst landet er in der Spiegelkarte)
    this.sun.color.copy(this.sunColor); this.sun.intensity = 1;
    // Kuppel
    H.hZen.value.copy(k.zen); H.hMitte.value.copy(k.mitte); H.hSonne.value.copy(k.gegen).multiplyScalar(glatt(-9, 0, el) * (1 - g * .92)); H.hSonnenR.value.copy(this.sunDir); H.hMondR.value.copy(this.moonDir); H.hBoden.value.copy(k.boden).multiplyScalar(.2).add(c1.copy(this.sunColor).multiplyScalar(this.lightDir.y * .06));
    H.hWolkeL.value.copy(k.wolke).lerp(c1.setRGB(hell * 1.5, hell * 1.55, hell * 1.62), g * .7).multiplyScalar(mix(1, .62, g) * dk); H.hWolkeA.value.copy(k.himmel).multiplyScalar(.36).lerp(c1.copy(k.mitte), .45).multiplyScalar(mix(1.05, .86, g) * mix(1, dk, .7));
    H.hA.value.set(glatt(-6, -12, el) * (1 - g), glatt(-1.2, .3, el) * (1 - g), glatt(2, -7, el) * (1 - g) * glatt(-.02, .1, this.moonDir.y), bl * 60); H.hDreh.value = this.hour * 15 * R;
    // geteiltes Feld: Nebel, Nässe, Wolkenschatten
    const L = this.lightDir, wi = edition.winter ? 1 : 0, mo = this.hour - wi * 3.4, morgen = glatt(3.4, 5.2, mo) * (1 - glatt(7, 9.6, mo)) * (1 - g), abend = glatt(21 - wi * 4.5, 23 - wi * 4.5, this.hour) + (1 - glatt(2.5, 4, mo)), bod = Math.max(morgen * .0065, klemm(abend) * .0035 * (1 - g), w.boden * .01);
    W.set([L.x, L.y, L.z, 1, k.rand.r, k.rand.g, k.rand.b, 1.5e-4 * w.dunst * (1 + .5 * morgen), k.gegen.r, k.gegen.g, k.gegen.b, mix(5, 2.2, g)]); const nb = lum(k.rand) * 1.02; c1.setRGB(nb, nb * 1.0, nb * 1.03).lerp(k.gegen, .3).multiplyScalar(this.night > .5 ? .8 : 1); W.set([c1.r, c1.g, c1.b, bod, 1.2, .32, wi * LIEGT, lum(this.sunColor)], 12); U.winter.value = wi;
    W[20] = this.wet; W[21] = this.snow; W[22] = w.regen; W[23] = U.time.value % 3600; W[24] = w.ws * glatt(3, 14, el); W[25] = this.wolken?.off.x ?? 0; W[26] = this.wolken?.off.y ?? 0; W[27] = klemm(w.cov); W[28] = this.night; W[29] = bl; W[30] = this.wind.x; W[31] = this.wind.z;
    const { fog } = this.ctx.scene; if (fog) { fog.color.copy(k.rand); fog.near = 500 / w.dunst; fog.far = 9500 / w.dunst; } this.ctx.renderer.setClearColor(k.rand, 1);
    U.night.value = this.night; U.wet.value = this.wet; U.snow.value = this.snow; U.rain.value = w.regen; U.wind.value.set(this.wind.x, this.wind.z); U.skyColor.value.copy(k.zen); U.horizonColor.value.copy(k.rand);
    const auge = 1 + innen.an * ((innen.zuletzt?.hell ?? 1.25) - 1) * mix(1, .45, this.night); // im Raum gewöhnt sich das Auge
    this.ctx.renderer.toneMappingExposure = mix(1.02, 1.32, this.night) * mix(1, 1.06, g) * auge;
  },

  // --- Schatten ---
  _schatten(q) {
    const { scene } = this.ctx; this.q = q; this.speicher.neu(); for (const l of [this.sun, this.fern]) if (l) { scene.remove(l, l.target); l.shadow.map?.dispose(); l.dispose(); }
    const licht = (n, i) => { const l = new THREE.DirectionalLight('#fff', i); l.castShadow = true; l.shadow.mapSize.set(n, n); l.matrixAutoUpdate = l.target.matrixAutoUpdate = true; scene.add(l, l.target); return l; };
    this.nah = [70, 100, 120][q]; this.weit = [0, 620, 820][q]; this.sun = licht([1024, 2048, 4096][q], 1); this.fern = licht([256, 1536, 2048][q], 0); this.fern.shadow.autoUpdate = false; if (!q) this.fern.shadow.intensity = 0; this.fernIn = 0; this.altNah = null; this.stufe = 1;
  },
  /** Schattenkarte um Mittelpunkt (x,y,z), auf ganze Schattenpixel gerundet */
  _karte(l, x, y, z, halb, tiefe) {
    const s = l.shadow, c = s.camera, t = halb * 2 / s.mapSize.x, L = this.lightDir; vx.crossVectors(OBEN, L).normalize(); vy.crossVectors(L, vx); v2.set(x, y, z); const a = v2.dot(vx), b = v2.dot(vy); v2.addScaledVector(vx, Math.round(a / t) * t - a).addScaledVector(vy, Math.round(b / t) * t - b);
    if (c.right !== halb || c.far !== tiefe * 2) { c.left = c.bottom = -halb; c.right = c.top = halb; c.near = 1; c.far = tiefe * 2; c.updateProjectionMatrix(); s.bias = -(.03 + t * .55) / (tiefe * 2); s.normalBias = t * .9; }
    l.target.position.copy(v2); l.position.copy(v2).addScaledVector(L, tiefe); l.target.updateMatrixWorld(); l.updateMatrixWorld();
  },
  _folgen(ctx) {
    const k = ctx.camera.position, d = v1.set(0, 0, -1).applyQuaternion(ctx.camera.quaternion), wl = ctx.world, frame = ctx.time.frame; const boden = wl?.height?.(k.x, k.z) ?? 0, hoch = Math.max(0, k.y - boden);
    // von weit oben größerer, gröberer Bereich
    const soll = hoch > 420 ? 5 : hoch > 220 ? 3.4 : hoch > 110 ? 2.2 : hoch > 50 ? 1.5 : 1; if (soll > this.stufe || hoch < [0, 0, 40, 90, 185, 360][Math.ceil(soll)] || soll < this.stufe && frame % 60 === 0) this.stufe = soll;
    const e = this.nah * this.stufe, f = Math.hypot(d.x, d.z) || 1, vor = Math.min(e * .68, d.y < -.15 ? hoch * f / Math.max(-d.y, .15) : 1e9), x = k.x + d.x / f * vor, z = k.z + d.z / f * vor, y = Math.max(wl?.height?.(x, z) ?? 0, Math.min(k.y, boden + 30));
    let fern = false; if (this.weit) { const n = this.weit * (hoch > 220 ? 2 : hoch > 90 ? 1.4 : 1), vw = n * .55, X = k.x + d.x / f * vw, Z = k.z + d.z / f * vw; this.fernIn -= ctx.time.real; const p = this.fernP ??= new THREE.Vector4(1e9), g = this.fernL ??= new THREE.Vector3(); if (this.fernIn <= 0 || this.fernIn < 3.4 && (Math.hypot(X - p.x, Z - p.z) > n * .16 || p.w !== n || g.angleTo(this.lightDir) > .012)) { p.set(X, 0, Z, n); p.z = Z; g.copy(this.lightDir); this._karte(this.fern, X, boden, Z, n, 1600); this.fern.shadow.needsUpdate = fern = true; this.fernIn = 4; } }
    // nahe Karte: rückt in Schritten weiter, dann wird das Feste neu gezeichnet (nicht im selben Bild wie die ferne Karte); Bewegtes kommt in jedem Bild dazu, auf niedriger Güte in jedem zweiten
    const s = this.sun.shadow, M = this.nahM ??= { x: 1e9, y: 0, z: 0, e: 0, t: 0, L: new THREE.Vector3() }; s.autoUpdate = false; M.t -= ctx.time.real ?? 0;
    if (!this.altNah || !fern && (this.speicher.aus || M.t <= 0 || M.t < 1.2 && ctx.programme?.wartend > 0 || Math.abs(x - M.x) + Math.abs(z - M.z) > e * .1 || Math.abs(y - M.y) > 4 || e !== M.e || M.L.distanceToSquared(this.lightDir) > 1e-9)) { this._karte(this.sun, x, y, z, e, 700); M.x = x; M.y = y; M.z = z; M.e = e; M.t = 1.5; M.L.copy(this.lightDir); this.altNah = this.speicher.noetig = true; }
    if (this.q && !ctx.sicht.tor || frame % 2 === 0 || this.speicher.noetig) s.needsUpdate = true; // auch wer aus dem Fenster schaut, bekommt jedes zweite
  },
};
const lum = (c) => c.r * .2126 + c.g * .7152 + c.b * .0722;
