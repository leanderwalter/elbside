// Werkzeug der Kapitel 4 bis 8: große Szenen, die story.js nicht kennt (Bootsjagd, Treppe, Fernrohr, Luftspur, Anschleichen, Umzug, Lichterketten, Abspann).
// const w = werk(s);   Alles, was hierüber angelegt wird, räumt s auf (s.merke). Jede Szene ist ein s.pending, bricht also sauber ab und lässt sich überspringen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { t } from '../core/i18n.js';
import { mat } from '../gfx/materials.js';
import { eck } from './story-orte.js';

const SCHRIFT = `'Avenir Next Condensed','Arial Narrow','Roboto Condensed',Impact,sans-serif`;
export const TINTE = '#14110f', PERGAMENT = '#f3ead6', SIEGEL = '#b5392b', MESSING = '#d9a441', FLUSS = '#0f2f2e';
/** Feste Orte der Kapitel 4 bis 8 (Weltmeter). eck = Startplatz vor Käthes Eck; der Stand selbst kommt aus w.eck() */
export const ORTE = {
  eck: { x: 20, z: 8.4, heading: 0 }, markt: { x: 0, z: 4 }, schlossplatz: { x: -352, z: -16 }, tuer: { x: -387.2, z: -12.8, heading: 1.343 }, turm: { x: -407.9, z: -10.9, boden: 6.9, plattform: 57.9 },
  wiese: { x: 60, z: 530, heading: Math.PI / 2 }, nest: { x: -264, z: 1038 }, schlosswiese: { x: -474, z: 34 },
};
/** kleine Erinnerungen über Kapitelgrenzen hinweg: merk(ctx, 'schwan', true) schreibt, merk(ctx, 'schwan') liest */
export function merk(ctx, k, v) { const m = ctx.save.get('storyMerk', {}); if (v === undefined) return m[k]; ctx.save.set('storyMerk', { ...m, [k]: v }); return v; }
const klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const dreh = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const RICHTUNG = ['Norden', 'Nordosten', 'Osten', 'Südosten', 'Süden', 'Südwesten', 'Westen', 'Nordwesten'];
/** Himmelsrichtung zu einer Blickrichtung (0 = Norden, positiv = Westen) */
export const himmel = (h) => RICHTUNG[Math.round(((-h * 180 / Math.PI) % 360 + 360) % 360 / 45) % 8];

// ------------------------------------------------------------------ Linie mit Metern
/** Glatte Linie durch [[x, z, y?], …]. at(d) -> {x, y, z, h, steig}; naechster(x, z, ab, fenster) -> {d, quer} */
export class Pfad {
  constructor(punkte) {
    const k = new THREE.CatmullRomCurve3(punkte.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z)), false, 'centripetal');
    this.laenge = k.getLength(); this.n = Math.max(8, Math.ceil(this.laenge / 3)); this.p = k.getSpacedPoints(this.n);
  }
  at(d, aus = {}) {
    const u = klemm(d / this.laenge) * this.n, i = Math.min(this.n - 1, u | 0), f = u - i, a = this.p[i], b = this.p[i + 1];
    aus.x = a.x + (b.x - a.x) * f; aus.y = a.y + (b.y - a.y) * f; aus.z = a.z + (b.z - a.z) * f;
    const c = this.p[Math.max(0, i - 2)], e = this.p[Math.min(this.n, i + 3)]; aus.h = Math.atan2(c.x - e.x, c.z - e.z); aus.steig = Math.atan2(e.y - c.y, Math.hypot(e.x - c.x, e.z - c.z)); return aus;
  }
  naechster(x, z, ab = 0, fenster = 1e9) {
    let b = 1e18, k = 0; const m = this.laenge / this.n, i0 = Math.max(0, Math.floor((ab - 40) / m)), i1 = Math.min(this.n, Math.ceil((ab + fenster) / m));
    for (let i = i0; i <= i1; i++) { const q = this.p[i], d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < b) { b = d; k = i; } }
    return { d: k * m, quer: Math.sqrt(b) };
  }
}

// ------------------------------------------------------------------ Kleine Modelle
const stoff = new Map();
/** geteiltes Material nach Farbe; o: weitere Eigenschaften */
export function farbe(c, o) {
  const k = c + JSON.stringify(o ?? 0); if (!stoff.has(k)) stoff.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: .85, ...o })); return stoff.get(k);
}
/** mehrere [Geometrie, Farbe] zu einem Netz mit Punktfarben */
export function netz(teile, o = {}) {
  const l = teile.map(([g, c]) => { const q = (g.index ? g.toNonIndexed() : g); for (const n of Object.keys(q.attributes)) if (!['position', 'normal'].includes(n)) q.deleteAttribute(n); const f = new THREE.Color(c), a = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = f.r; a[i + 1] = f.g; a[i + 2] = f.b; } q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q; });
  const m = new THREE.Mesh(mergeGeometries(l), farbe('#ffffff', { vertexColors: true, ...o })); m.castShadow = true; m.receiveShadow = true; return m;
}
const kasten = (b, h, d, x = 0, y = 0, z = 0, ry = 0, rx = 0) => new THREE.BoxGeometry(b, h, d).rotateX(rx).rotateY(ry).translate(x, y, z);
const walze = (r0, r1, h, x = 0, y = 0, z = 0, n = 12) => new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z);

/** Aktenkoffer; offen = Deckel auf, voller Parkscheine */
export function koffer(offen = false) {
  const T = [[kasten(.62, .12, .42, 0, .06, 0), '#3a2a20'], [kasten(.66, .03, .46, 0, .12, 0), '#241a14'], [kasten(.16, .04, .05, 0, .07, .24), MESSING]];
  if (offen) { T.push([kasten(.62, .42, .05, 0, .33, -.24, 0, -.25), '#3a2a20']); for (let i = 0; i < 26; i++) T.push([kasten(.09, .004, .14, (i * 37 % 50 - 25) / 100, .14 + i % 5 * .008, (i * 53 % 30 - 15) / 100, i * 1.7), i % 7 ? '#f6f1e2' : '#e8dcb8']); }
  else T.push([kasten(.62, .1, .42, 0, .17, 0), '#3a2a20']);
  return netz(T);
}
/** schwimmende Aktenkiste */
export function aktenkiste() {
  const T = [[kasten(1.5, .5, 1.1, 0, .12, 0), '#b99463'], [kasten(1.56, .08, 1.16, 0, .34, 0), '#8f6c42'], [kasten(.5, .02, .3, .2, .39, .1, .4), '#f6f1e2'], [kasten(.5, .02, .3, -.3, .4, -.15, -.3), '#f6f1e2'], [kasten(.3, .16, .02, 0, .16, .56), SIEGEL]];
  return netz(T);
}
/** treibender Baumstamm (Länge l) */
export function stamm(l = 5) {
  const T = [[new THREE.CylinderGeometry(.32, .4, l, 9).rotateZ(Math.PI / 2), '#4b3a2b'], [new THREE.CylinderGeometry(.09, .14, 1.4, 6).rotateX(.7).translate(l * .2, .5, .3), '#574534'], [new THREE.CylinderGeometry(.06, .1, 1.1, 6).rotateX(-.9).translate(-l * .25, .4, -.3), '#574534']];
  return netz(T);
}
/** Zettel als Fundstück */
export function zettel(c = '#f6f1e2') {
  const g = new THREE.Group(), m = netz([[kasten(.3, .01, .42, 0, 0, 0), c], [kasten(.22, .012, .03, 0, .002, -.12), '#6a6256'], [kasten(.22, .012, .03, 0, .002, -.04), '#6a6256'], [kasten(.14, .012, .03, -.04, .002, .04), '#6a6256']]); m.rotation.x = .9; m.position.y = .35; g.add(m); return g;
}
let wurstBild = null;
/** Bratwurstpapier mit Fettfleck und Senf, für Martins Schnabel */
export function wurstpapier() {
  if (!wurstBild) { const c = document.createElement('canvas'); c.width = 128; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#fbf8ef'; g.fillRect(0, 0, 128, 96); g.fillStyle = '#c33a2c'; for (let i = 0; i < 128; i += 16) g.fillRect(i, 0, 7, 12); for (let i = 0; i < 128; i += 16) g.fillRect(i, 84, 7, 12); g.fillStyle = 'rgba(176,132,62,.45)'; g.beginPath(); g.ellipse(56, 50, 34, 19, .2, 0, 7); g.fill(); g.strokeStyle = '#d99a1c'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(32, 54); g.quadraticCurveTo(48, 36, 60, 52); g.quadraticCurveTo(72, 66, 90, 46); g.stroke(); wurstBild = new THREE.CanvasTexture(c); wurstBild.colorSpace = THREE.SRGBColorSpace; }
  const g = new THREE.PlaneGeometry(.24, .18, 6, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 26) * .02 + Math.abs(p.getX(i)) * .25); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: wurstBild, side: THREE.DoubleSide, roughness: .8 })); m.castShadow = true; m.name = 'wurstpapier'; return m;
}
/** Sturmlaterne; mit echtem Licht: w.laterne(stärke) */
export function laterne() {
  const g = new THREE.Group(); g.add(netz([[walze(.09, .11, .05, 0, .03), '#2c2a28'], [walze(.03, .09, .07, 0, .32), '#2c2a28'], [new THREE.TorusGeometry(.09, .008, 6, 16).translate(0, .42, 0), '#2c2a28']]));
  const l = new THREE.Mesh(walze(.07, .08, .24, 0, .17), farbe('#ffd890', { emissive: '#ffb347', emissiveIntensity: 2.4, roughness: .4 })); g.add(l); return g;
}
/** Sandsack-Haufen */
export function saecke(n = 14, breit = 4) {
  const T = []; for (let i = 0, r = 0, k = 0; i < n; i++) { const b = Math.max(1, Math.round(breit) - r); T.push([new THREE.SphereGeometry(.34, 8, 6).scale(1.25, .5, .8).rotateY((i * 37 % 10 - 5) / 18).translate((k - (b - 1) / 2) * .78, .17 + r * .29, (i * 29 % 10 - 5) / 60), i % 3 ? '#b9a47a' : '#a8926a']); if (++k >= b) { k = 0; r++; } } return netz(T);
}
/** Das Nest: Schilf und ein halbes Archiv */
export function nest() {
  const g = new THREE.Group(), T = [];
  for (let i = 0; i < 90; i++) { const a = i * 2.4, r = 1.05 + (i * 31 % 40) / 100; T.push([new THREE.CylinderGeometry(.018, .03, 1.5, 5).rotateZ(1.35 + (i * 17 % 20) / 60).rotateY(-a + 1.2).translate(Math.cos(a) * r, .12 + (i % 9) * .045, Math.sin(a) * r), i % 4 ? '#a08a52' : '#7d6c3c']); }
  for (let i = 0; i < 70; i++) { const a = i * 1.9, r = .25 + (i * 23 % 120) / 100; T.push([kasten(.2 + i % 3 * .06, .008, .28, Math.cos(a) * r, .26 + (i * 13 % 26) / 100, Math.sin(a) * r, i * 1.3, (i % 5 - 2) / 6), ['#f6f1e2', '#e9dfc6', '#dfe6ea', '#f3d9c4', '#f6f1e2'][i % 5]]); }
  T.push([new THREE.SphereGeometry(1, 16, 8, 0, 6.3, 0, 1.5).scale(1.05, .3, 1.05).translate(0, .02, 0), '#8b7845']); g.add(netz(T, { side: THREE.DoubleSide }));
  for (let i = 0; i < 3; i++) { const k = netz([[new THREE.SphereGeometry(.14, 10, 8).scale(1, .85, 1.25), '#a9a69c'], [new THREE.SphereGeometry(.075, 8, 6).translate(0, .15, -.13), '#b7b4aa'], [new THREE.ConeGeometry(.026, .085, 7).rotateX(-1.57).translate(0, .14, -.235), '#3a3633'], [new THREE.SphereGeometry(.0135, 8, 6).translate(-.043, .172, -.186), '#14110f'], [new THREE.SphereGeometry(.0135, 8, 6).translate(.043, .172, -.186), '#14110f'], [new THREE.SphereGeometry(.07, 8, 6).scale(.45, .7, 1.25).translate(-.125, .02, .03), '#8f8c83'], [new THREE.SphereGeometry(.07, 8, 6).scale(.45, .7, 1.25).translate(.125, .02, .03), '#8f8c83'], [new THREE.ConeGeometry(.05, .11, 6).rotateX(1.9).translate(0, .04, .19), '#8f8c83']]); const a = i * 2.1 + .5; k.position.set(Math.cos(a) * .42, .5, Math.sin(a) * .42); k.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)) + (i - 1) * .3; k.name = 'kueken'; g.add(k); }
  return g;
}

// ------------------------------------------------------------------ Werkbank
/** Aufräumen, Warten, Abbrechen laufen über s (merke, tick, pending). */
export function werk(s) {
  const { ctx } = s, funk = []; let redet = false;
  const w = { s, ctx, THREE };
  /** f(dt) in jedem Bild, überlebt einzelne Fehler; gibt die Abmeldung zurück */
  w.takt = (f) => { let n = 0; const aus = s.tick((dt) => { try { f(dt); } catch (e) { if (++n < 3) console.error('[kapitel]', e); if (n > 90) aus(); } }); return aus; };
  w.frei = (f) => s.merke(f);
  /** Käthes Eck, wie in Kapitel 1. Die Szenen sind für Käthes Platz mit Blick 1.2 geschrieben, hier werden sie auf den echten Stand gedreht: o(dx, dz, h) -> {x, z, heading}, l(…) -> [x, z, h], p(dx, hoch, dz) -> Kamerapunkt */
  w.eck = () => { if (w.E) return w.E; const e = eck(s), k = e.p(2.4, -2.1), d = e.heading - 1.2, c = Math.cos(d), i = Math.sin(d), o = (x, z, h) => ({ x: k.x + x * c + z * i, z: k.z - x * i + z * c, ...(h == null ? {} : { heading: dreh(h + d) }) }); return w.E = { x: k.x, z: k.z, heading: e.heading, o, l: (x, z, h = 0) => { const q = o(x, z, h); return [q.x, q.z, q.heading]; }, p: (x, y, z) => { const q = o(x, z); return s.p(q.x, y, q.z); } }; };
  w.hud = (z) => ctx.ui.hud('kapitel', z);
  s.merke(() => ctx.ui.hud('kapitel', null)); s.merke(() => ctx.audio.music?.(null));
  w.marke = (id, m) => ctx.ui.marker('kap:' + id, m);
  for (const m of ['gegner', 'martin', 'platz']) s.merke(() => ctx.ui.marker('kap:' + m, null));
  w.ton = (n, o) => ctx.audio.play(n, o);
  w.musik = (n) => ctx.audio.music?.(n);
  w.ort = () => ctx.player.vehicle?.pos ?? ctx.player.pos;
  w.weit = (x, z) => { const p = w.ort(); return Math.hypot(p.x - x, p.z - z); };
  w.wasser = (x, z) => ctx.world.waterLevel(x, z) ?? Math.max(1.3, ctx.world.height(x, z) + .1);
  /** Object3D hinstellen, bis zum Ende oder bis o.userData.weg() */
  w.stell = (o, x, z, h = 0, y) => { if (x != null) o.position.set(x, y ?? s.y(x, z), z); o.rotation.y = h; ctx.scene.add(o); o.userData.weg = s.merke(() => o.removeFromParent()); return o; };
  /** HTML über dem Bild */
  w.html = (html, css = '') => { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;pointer-events:none;' + css; d.innerHTML = html; ctx.uiRoot.append(d); d.weg = s.merke(() => d.remove()); return d; };

  /** Zwischenrufe über Funk oder Telefon: blockieren nichts und fallen niemandem ins Wort */
  w.funk = (wer, text, o) => { funk.push([wer, text, o, s.zeit]); };
  w.stille = () => { funk.length = 0; };
  /** warten, bis alle Zwischenrufe gesagt sind (vor dem nächsten Gespräch, wenn sie zusammengehören) */
  w.ausgeredet = (sek = 9) => s.until(() => !redet && !funk.length && !(s.spricht > 0), { timeout: sek });
  let ruhig = 0; w.takt((dt) => { ruhig = s.spricht > 0 || s.redet > 0 ? 0 : ruhig + dt; while (funk.length && s.zeit - funk[0][3] > 20) funk.shift(); /* zu alt, passt nicht mehr */ if (redet || !funk.length || ruhig < .25 || ctx.ui.isOpen?.() || ctx.minigames?.active) return; const [wer, text, o] = funk.shift(); redet = true; const aus = () => { redet = false; }; s.say(wer, text, o).then(aus, aus); });
  /** Rufe nach Entfernung zum Ziel: [[600, 'rike', 'Text'], …]; gibt die Abmeldung zurück */
  w.rufe = (ziel, liste) => { const l = [...liste].sort((a, b) => b[0] - a[0]); return w.takt(() => { const d = w.weit(ziel.x, ziel.z); let r = null; while (l.length && d < l[0][0]) r = l.shift(); if (r) w.funk(r[1], r[2]); }); };
  /** Zeilen ohne Klick hintereinander: [['kaethe', 'Text'], …] */
  w.rede = async (zeilen) => { for (const [wer, text, o] of zeilen) await s.say(wer, text, o); };
  /** Auswahl, bis die richtige Antwort kommt: [{ text, antwort: [...], richtig }]. Falsche fallen weg, also keine Sackgasse. */
  w.knobeln = async (wer, frage, wahl, nochmal = frage) => { let rest = [...wahl]; for (let n = 0; rest.length > 1; n++) { const i = await s.talk(wer, n ? [nochmal].flat() : [frage].flat(), { options: rest }), c = rest[i] ?? rest[0]; if (c.richtig) return n; rest = rest.filter((x) => x !== c); } await s.talk(wer, [nochmal].flat(), { options: rest }); return wahl.length - 1; };
  /** Figur hinstellen und sicher sichtbar machen (s.npc lässt Weggeschickte unsichtbar) */
  w.npc = (id, o) => { const f = s.npc(id, { sichtbar: true, ...o }); f.object3d.rotation.set(0, f.heading, 0); return f; };
  /** sorgt dafür, dass der Spieler zu Beginn eines Schrittes in der Nähe ist */
  w.hin = async (x, z, h = 0, { max = 120, y, zufuss = false } = {}) => { if (w.weit(x, z) <= max && !(zufuss && ctx.player.vehicle)) return; await s.teleport(x, z, h, { y }); };

  /** Stellplatz, an dem F wirklich einsteigt: rückt von Startstellen der Minispiele ab (die hören auf dieselbe Taste) */
  w.abseits = (o, frei = 7) => { const L = (ctx.minigames?.list ?? []).filter((m) => m.place), eng = (x, z) => L.some((m) => Math.hypot(m.place.x - x, m.place.z - z) < frei); if (!eng(o.x, o.z)) return o; for (let r = 2; r < 26; r += 1.5) for (let i = 0; i < 16; i++) { const x = o.x + Math.cos(i * .3927) * r, z = o.z + Math.sin(i * .3927) * r; if (eng(x, z)) continue; const f = s.frei(x, z, 1.3, .1); if (Math.hypot(f.x - x, f.z - z) < .1 && !ctx.world.collideCircle(x, z, 1.3, s.y(x, z)).hit) return { ...o, x, z }; } return o; };
  /** Fahrzeug einer Szene (null, wenn der Fuhrpark es nicht kennt) */
  w.wagen = (typ, x, z, h = 0, o = {}) => { let v = null; try { v = ctx.vehicles.spawn?.(typ, x, z, h, { temp: true, ...o }) ?? null; } catch (e) { console.warn('[kapitel]', typ, e.message); } if (v) v.wegdamit = s.merke(() => { if (ctx.player.vehicle === v) ctx.player.exit(true); ctx.vehicles.remove(v); }); return v; };
  /** Sitzplatz neben dem Fahrer (oder dx, dz von dort): für figur.mitfahren(v, w.sitz(v)) */
  w.sitz = (v, dx, dz = 0) => { const q = v?.seat ?? { x: -.4, y: .5, z: 0 }; return { x: dx ?? -q.x, y: q.y - (['idle', 'stand'].includes(v?.pose) ? 0 : .44), z: q.z + dz }; };
  /** Fahrzeug weich auf einen Punkt der Linie ziehen (Mitspieler, die nie im Schilf landen) */
  w.fuehren = (v, q, tempo, dt) => { if (!v) return; const p = v.pos, k = Math.min(1, dt * 5); p.x += (q.x - p.x) * k; p.z += (q.z - p.z) * k; if (q.y) p.y += (q.y - p.y) * k; v.heading += dreh(q.h - v.heading) * k; try { v.speed = tempo; } catch { /* nur lesbar */ } v.vel?.set(-Math.sin(v.heading) * tempo, v.vel.y, -Math.cos(v.heading) * tempo); if (v.controls) Object.assign(v.controls, { throttle: .7, steer: 0, brake: 0 }); v.object3d.position.copy(p); v.object3d.rotation.y = v.heading; };
  /** Fahrzeug hart versetzen */
  w.setze = (v, q) => { if (v.place) { v.place(q.x, q.z, q.h ?? v.heading, v.kind === 'boat' ? undefined : q.y); return; } v.pos.set(q.x, q.y ?? v.pos.y, q.z); v.heading = q.h ?? v.heading; v.vel?.set(0, 0, 0); try { v.speed = 0; } catch { /* nur lesbar */ } v.object3d.position.copy(v.pos); v.object3d.rotation.y = v.heading; };
  /** Spieler soll in diesem Fahrzeug sitzen; verliert er es, holt ihn nach einer Weile jemand zurück. platz() -> {x,y,z,h} */
  w.anBord = (v, platz, spruch, danach) => { let raus = 0, dabei = false; return w.takt((dt) => { const p = ctx.player; if (!v || p.vehicle === v || dabei) { raus = 0; return; } raus += dt; if (raus < 6) return; dabei = true; (async () => { await s.fade(true); p.exit?.(true); w.setze(v, platz()); p.enter(v); danach?.(v); if (spruch?.length) w.funk(...spruch[Math.random() * spruch.length | 0]); await s.fade(false); })().catch(() => {}).finally(() => { dabei = false; raus = 0; }); }); };

  /** Abschleppdienst für Autos einer Szene: versinkt der Wagen oder bleibt er weit zurück, steht er nach ein paar Sekunden wieder auf der letzten guten Straße, mit dir darin. Wer umsteigt, wird in Ruhe gelassen. */
  w.abschlepp = (v, spruch = []) => { if (!v) return () => {}; let gut = { x: v.pos.x, z: v.pos.z, h: v.heading }, uhr = 0, not = 0, dabei = false, n = 0; return w.takt((dt) => {
    if (dabei) return; const p = ctx.player, drin = p.vehicle === v, nass = v.sinking > 1.5 || v._sunk; if ((uhr += dt) > 1) { uhr = 0; if (drin && !nass && !v.airborne && ctx.world.waterDepth(v.pos.x, v.pos.z) < .1) { const r = ctx.world.roads.nearest(v.pos.x, v.pos.z, 9, (e) => e.c <= 7); if (r) gut = { x: r.x, z: r.z, h: Math.abs(dreh(r.heading - v.heading)) < 1.57 ? r.heading : r.heading + Math.PI }; } }
    if (p.vehicle && !drin || p.locked || ctx.minigames?.active) { not = 0; return; } not = nass || !drin && w.weit(v.pos.x, v.pos.z) > 90 ? not + dt : 0; if (not < 4.5) return; dabei = true;
    (async () => { await s.fade(true); p.exit?.(true); v.repair?.(); v._sunk = false; await ctx.world.loadAround?.(gut.x, gut.z, 300); w.setze(v, gut); p.enter(v); const l = spruch[n++ % (spruch.length || 1)]; if (l) w.funk(...l); await s.fade(false); })().catch(() => {}).finally(() => { dabei = false; not = 0; }); }); };

  /** Ausgesteckter Weg durch die Wiesen: Stangen links und rechts der Linie, 'fahne' (rote Wimpel) oder 'fackel' (Feuer, nachts zu sehen). punkte [[x, z], …] */
  w.trail = (punkte, { art = 'fahne', alle = 34, breit = 4.6 } = {}) => {
    const P = new Pfad(punkte), q = {}, T = [], F = [], feuer = art === 'fackel'; for (let d = 6, i = 0; d < P.laenge; d += alle, i++) for (const e of feuer ? [i % 2 ? 1 : -1] : [-1, 1]) { P.at(d, q); const x = q.x + Math.cos(q.h) * breit * e, z = q.z - Math.sin(q.h) * breit * e; if (ctx.world.waterDepth(x, z) > .1) continue; const y = ctx.world.height(x, z); T.push([walze(.03, .04, 1.9, x, y + .9, z, 6), '#6a4f34']); if (feuer) { T.push([walze(.1, .06, .22, x, y + 1.9, z, 8), '#2c2a28']); F.push([x, y + 2.14, z]); } else T.push([new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1.85, 0, .62, 1.66, 0, 0, 1.45, 0], 3)).setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)).rotateY(q.h + (i * 37 % 7) * .12).translate(x, y, z), SIEGEL]); }
    if (!T.length) return () => {}; const g = new THREE.Group(); g.add(netz(T, { side: THREE.DoubleSide })); let aus = null; const L = []; if (F.length) { const im = new THREE.InstancedMesh(new THREE.ConeGeometry(.13, .52, 8).translate(0, .16, 0), new THREE.MeshBasicMaterial({ color: '#ffb04a', toneMapped: false }), F.length), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), qu = new THREE.Quaternion(), e3 = new THREE.Euler(), sk = new THREE.Vector3(); im.frustumCulled = false; g.add(im); for (const p of F) L.push(w.glut({ x: p[0], y: p[1] + .5, z: p[2], i: 52, d: 26, c: '#ff9d42' }));
      aus = w.takt(() => { const t = ctx.time.now; F.forEach((p, i) => { const k = 1 + .22 * Math.sin(t * 11 + i * 2.1) + .12 * Math.sin(t * 23 + i); m4.compose(v.set(...p), qu.setFromEuler(e3.set(Math.sin(t * 5 + i) * .16, 0, .2 + Math.cos(t * 7 + i) * .14)), sk.set(1, k, 1)); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; L.forEach((l, i) => { l.i = 52 + 14 * Math.sin(t * 13 + i * 3); }); }); }
    ctx.scene.add(g); return s.merke(() => { aus?.(); for (const l of L) l.weg(); g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose?.(); }); }); };

  // --- Echtes Licht. Beliebig viele Lichtstellen teilen sich die drei, vier Punktlichter der Straßenlaternen: Die Zahl der Lichter bleibt gleich, sonst übersetzt sich beim Start jedes Material der Stadt neu.
  const stellen = new Set(), leih = [], wp = new THREE.Vector3(); let lichtUhr = 0, warte = [];
  const ausleihen = () => { const P = ctx.furniture?.licht, n = Math.min(stellen.size, 4), muss = [...stellen].filter((v) => v.muss).length;
    while (leih.length < n) { let l = P?.echt?.pop(), eigen = false; if (l) { const u = P.u?.uEcht?.value?.[P.echt.length]; if (u) u.z = 0; } else if (leih.length < muss || !P && ctx.quality > 0 && !leih.length) { l = new THREE.PointLight('#ffb765', 0, 20, 1.6); ctx.scene.add(l); eigen = true; } else break; leih.push({ l, eigen, v: null, k: 0, geht: false, alt: { d: l.distance, e: l.decay, c: l.color.clone() } }); l.intensity = 0; }
    while (leih.length > n) { const { l, eigen, alt } = leih.pop(); l.intensity = 0; if (eigen) { l.removeFromParent(); l.dispose(); continue; } l.distance = alt.d; l.decay = alt.e; l.color.copy(alt.c); l.position.set(0, -200, 0); l.userData = { an: null, k: 0 }; P?.echt?.push(l); } };
  /** Lichtstelle { x, y, z } oder { an: Object3D, h } mit i (Stärke), d (Reichweite), e (Abfall), c (Farbe), muss (auch bei niedriger Qualität). i, x, y, z darf man laufend ändern; weg() löscht sie */
  w.glut = (o) => { const v = { x: 0, y: 0, z: 0, h: 0, i: 20, d: 22, e: 1.6, c: '#ffb765', ...o }; v.setze = (x, y, z) => { v.x = x; v.y = y; v.z = z; }; stellen.add(v); ausleihen(); v.weg = s.merke(() => { stellen.delete(v); warte = warte.filter((q) => q !== v); for (const q of leih) if (q.v === v) { q.v = null; q.k = 0; } ausleihen(); }); return v; };
  /** Uhrzeit hinter der Blende: die Marktstände bauen sofort auf oder ab statt über sieben Sekunden im Bild */
  w.uhr = async (h) => { await s.hour(h); try { ctx.furniture?._markttag?.(9, ctx.sky?.night ?? 0); } catch { /* baut dann langsam */ } };
  w.laterne = (i = 18) => { const g = laterne(); w.glut({ an: g, h: .5, i }); return g; };
  w.takt((dt) => { if (!leih.length) return; const c = ctx.camera.position; for (const v of stellen) if (v.an) { v.an.getWorldPosition(wp); v.setze(wp.x, wp.y + v.h, wp.z); }
    if ((lichtUhr -= dt) < 0) { lichtUhr = .2; const nah = new Set([...stellen].filter((v) => v.i > .05).map((v) => [((v.x - c.x) ** 2 + (v.y - c.y) ** 2 + (v.z - c.z) ** 2) / (v.d * v.d), v]).sort((a, b) => a[0] - b[0]).slice(0, leih.length).map((e) => e[1])); for (const q of leih) if (q.v) q.geht = !nah.delete(q.v); warte = [...nah]; }
    for (const q of leih) { if (q.geht || !q.v) { q.k = Math.max(0, q.k - dt * 5); if (q.k === 0) { q.geht = false; q.v = warte.shift() ?? null; if (q.v) { q.l.color.set(q.v.c); q.l.distance = q.v.d; q.l.decay = q.v.e; } } } else q.k = Math.min(1, q.k + dt * 5); if (q.v) q.l.position.set(q.v.x, q.v.y, q.v.z); q.l.intensity = q.v ? q.v.i * q.k : 0; } });

  // --- Papier in der Luft
  const N = 90, pap = new THREE.InstancedMesh(new THREE.PlaneGeometry(.2, .28), new THREE.MeshStandardMaterial({ color: '#f6f1e2', side: THREE.DoubleSide, roughness: .9 }), N), teil = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), EU = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1), S0 = new THREE.Vector3(0, 0, 0);
  pap.frustumCulled = false; pap.count = 0; ctx.scene.add(pap); s.merke(() => { pap.removeFromParent(); pap.geometry.dispose(); pap.material.dispose(); });
  w.takt((dt) => { if (!teil.length) { pap.count = 0; return; } const wi = ctx.sky.wind ?? { x: 0, z: 0 }; for (let i = teil.length - 1; i >= 0; i--) { const p = teil[i]; p.t += dt; if (p.t > p.l) { teil.splice(i, 1); continue; } p.vy -= 2.2 * dt; p.vy = Math.max(p.vy, -.9); p.vx += (wi.x * .5 - p.vx * .6) * dt; p.vz += (wi.z * .5 - p.vz * .6) * dt; p.x += (p.vx + Math.sin(p.t * 3 + p.a) * .5) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.cos(p.t * 2.6 + p.a) * .5) * dt; } pap.count = teil.length; teil.forEach((p, i) => { EU.set(p.a + p.t * 2.3, p.a * 2 + p.t, p.t * 1.7); M.compose(V.set(p.x, p.y, p.z), Q.setFromEuler(EU), p.l - p.t < .4 ? S0 : S1); pap.setMatrixAt(i, M); }); pap.instanceMatrix.needsUpdate = true; });
  /** Zettelwolke */
  w.papier = (x, y, z, n = 24, kraft = 3) => { for (let i = 0; i < n && teil.length < N; i++) { const a = Math.random() * 6.3, k = kraft * (.3 + Math.random()); teil.push({ x, y, z, vx: Math.cos(a) * k, vz: Math.sin(a) * k, vy: 1.5 + Math.random() * kraft, a: Math.random() * 6, t: 0, l: 3 + Math.random() * 3 }); } };

  // --- Zuschauer
  /** Menschenmenge im Ring oder auf Punkten: {x, z, r, n, blick:{x,z}, outfits, punkte:[[x,z,h]]} -> {jubel(sek), anim(a), leute, weg()} */
  w.menge = ({ x, z, r = 7, r0 = 4, n = 14, von = 0, bis = Math.PI * 2, blick, outfits = ['alltag', 'tourist', 'magd', 'bauer', 'oma', 'opa', 'student', 'kellner'], punkte, seed = 100 }) => {
    n = Math.min(punkte?.length ?? n, [12, 20, 34][ctx.quality]); const L = [];
    for (let i = 0; i < n; i++) { let X, Z, H; if (punkte) [X, Z, H] = punkte[i]; else { const a = von + (bis - von) * (i + .5 + Math.sin(i * 9.1) * .3) / n, R = r0 + (r - r0) * ((i * 47 % 31) / 31); X = x + Math.cos(a) * R; Z = z + Math.sin(a) * R; } const c = s.frei(X, Z, .35); X = c.x; Z = c.z; H ??= Math.atan2(X - (blick?.x ?? x), Z - (blick?.z ?? z)); const p = ctx.people.make({ seed: seed + i * 7, outfit: outfits[i % outfits.length], female: i % 2 === 1 }); w.stell(p.object3d, X, Z, H); p.play(['idle', 'talk', 'lean', 'idle', 'clap'][i % 5]); L.push({ p, X, Z, H, ph: i * .37 }); }
    let bis2 = 0, grund = null, zeit = 0; const jub = ['cheer', 'clap', 'wave', 'cheer', 'dance']; const aus = w.takt((dt) => { zeit += dt; const c = ctx.camera.position; for (const [i, m] of L.entries()) { const d = (m.X - c.x) ** 2 + (m.Z - c.z) ** 2; m.p.object3d.visible = d < 48400 && (d > 2.6 || c.y > 3.4 + m.p.object3d.position.y); if (d < 48400 && (d < 3600 || (ctx.time.frame + i) % 3 === 0)) m.p.update(d < 3600 ? dt : dt * 3); } if (bis2 && zeit > bis2) { bis2 = 0; for (const [i, m] of L.entries()) m.p.play(grund ?? ['idle', 'talk', 'idle', 'lean'][i % 4]); } });
    const o = { leute: L, jubel(sek = 4, laut = true) { bis2 = zeit + sek; for (const [i, m] of L.entries()) m.p.play(jub[i % 5]); if (laut) w.ton('cheer', { pos: { x: x ?? L[0]?.X, y: 2, z: z ?? L[0]?.Z }, vol: .8 }); }, anim(a) { grund = a; bis2 = 0; for (const m of L) m.p.play(a); }, weg() { aus(); for (const m of L) { m.p.object3d.removeFromParent(); m.p.dispose?.(); } L.length = 0; } }; s.merke(() => o.weg()); return o;
  };

  /** Hintergrundmenge aus wenigen Zeichenaufrufen: plaetze [[x, z, heading]], anim Name oder Liste ('publikum' hört auf jubel) -> { jubel(0..1), weg() } */
  w.masse = (plaetze, { seed = 500, anim = 'publikum', outfits, variants = 6 } = {}) => { let c = null; const n = Math.min(plaetze.length, [60, 140, 260][ctx.quality]); try { c = ctx.people.crowd?.(n, { outfits, variants, shadow: ctx.quality > 1 }) ?? null; if (c) { for (let i = 0; i < n; i++) { const [x, z, h] = plaetze[Math.floor(i * plaetze.length / n)]; c.set(i, { x, y: s.y(x, z), z, heading: h, anim: Array.isArray(anim) ? anim[i % anim.length] : anim, seed: seed + i * 3, scale: .94 + i * 7 % 13 / 100 }); } if (c.object3d && !c.object3d.parent) ctx.scene.add(c.object3d); } } catch (e) { console.warn('[kapitel] Menge', e.message); } const weg = s.merke(() => { try { c?.dispose?.(); } catch { /* schon weg */ } c?.object3d?.removeFromParent(); }); return { jubel: (k) => c?.excite?.(k), weg }; };
  /** wartet, bis das Fahrzeug f(v, hoehe) erfüllt; nach sek Sekunden geht es trotzdem weiter (false) */
  w.flug = (v, f, { sek = 60, hilf } = {}) => s.pending((ok) => { let n = 0; return w.takt((dt) => { n += dt; const p = v.pos; if (f(v, p.y - ctx.world.height(p.x, p.z))) ok(true); else if (n > sek) ok(false); }); }, (ok) => { hilf?.(); ok(true); });

  /** Minispiel mit Netz und doppeltem Boden: fehlt es, geht die Geschichte weiter; nach drei Niederlagen auch */
  w.spiel = async (id, { medal = 1, ohne, trost } = {}) => {
    if (!ctx.minigames?.byId?.[id]) { console.warn('[kapitel] Minispiel fehlt:', id); if (ohne) await w.rede(ohne); return { medal: 1, fehlt: true }; }
    for (let i = 0; ; i++) { const r = await s.game(id, { medal: 0, again: false }) ?? { failed: true }; const m = typeof r === 'number' ? r : r.medal ?? 0; if (m >= medal && !r.failed) return r; if (r.quit || i >= 2) { if (trost?.durch) await w.rede([trost.durch]); return { ...r, medal: m }; } const n = trost?.nochmal?.[i % trost.nochmal.length]; if (n) await s.say(n[0], n[1]); await s.wait(.4); }
  };

  // ---------------------------------------------------------------- Bootsjagd
  /** Verfolgung auf einer Linie. o: { pfad, boot, start, vorsprung, gegnerTyp, fahrer, gegnerName, tempo, rufe:[[anteil, wer, text]], wurf:{ab, bis, alle}, treib:[[d, quer]], kisteText, holzText, zurueck, abschleppen: [wer, text] | [[wer, text], …] } -> { naehe 0..1, treffer, gegner } */
  w.jagd = (o) => {
    const P = o.pfad, q = {}, boot = o.boot, st = { u: (o.start ?? 0) + (o.vorsprung ?? 60), v: 0, ich: o.start ?? 0, naehe: 0, treffer: 0, fern: 0, zeit: 0, aus: false };
    const g = w.wagen(o.gegnerTyp ?? 'motorboot', P.at(st.u, q).x, q.z, q.h, { driver: 'npc', color: o.farbe ?? '#b5392b' }), ruf = [...(o.rufe ?? [])], kisten = [], holz = [], vorlage = aktenkiste(); st.gegner = g;
    if (g) { g.driver = 'npc'; const f = s.npc(o.fahrer ?? 'tetzlaff', { x: q.x, z: q.z, y: 1, genau: true }); f.mitfahren(g, w.sitz(g, g.seat?.x)); st.fahrer = f; }
    for (const [d, quer] of o.treib ?? []) { const m = stamm(4 + Math.abs(quer) % 3); P.at(d, q); w.stell(m, q.x + Math.cos(q.h) * quer, q.z - Math.sin(q.h) * quer, q.h + quer, w.wasser(q.x, q.z)); holz.push(m); }
    let naechste = o.wurf ? P.laenge * o.wurf.ab : 1e9, tipp = 0, gezogen = 0; const am = (d) => { const x = P.at(Math.max(0, d), {}); x.y = w.wasser(x.x, x.z) + .3; return x; };
    const treffen = (m, i, l) => { st.treffer++; boot.vel?.multiplyScalar(.3); try { boot.speed *= .3; } catch { /* nur lesbar */ } ctx.cam.shake?.(.7); w.ton('wood', { pos: m.position }); w.ton('splash', { pos: m.position }); if (l === kisten) { w.papier(m.position.x, m.position.y + .6, m.position.z, 26, 4); m.userData.weg(); l.splice(i, 1); } const T = l === kisten ? o.kisteText : o.holzText; if (T) ctx.ui.toast(T[(st.treffer - 1) % T.length]); };
    return s.pending((ok) => { const bord = w.anBord(boot, () => am(Math.min(st.ich, st.u - 40)), o.zurueck), lauf = w.takt((dt) => {
      st.zeit += dt; const p = w.ort(), n = P.naechster(p.x, p.z, st.ich, 220); if (n.d > st.ich) st.ich = n.d; const L = st.u - n.d, D = g ? Math.hypot(p.x - g.pos.x, p.z - g.pos.z) : L;
      const ziel = (o.tempo ?? 15) * (L < 32 ? 1.2 : L > 260 ? .35 : L > 150 ? .62 : L > 90 ? .85 : 1); st.v += (ziel - st.v) * Math.min(1, dt * .9); st.u = Math.min(P.laenge, st.u + st.v * dt); P.at(st.u, q); const wob = Math.sin(st.zeit * .7) * (o.schlingern ?? 5) * klemm(1.2 - st.u / P.laenge); q.x += Math.cos(q.h) * wob; q.z -= Math.sin(q.h) * wob; q.y = 0; if (g) w.fuehren(g, q, st.v, dt);
      if (L < 110) st.naehe = klemm(st.naehe + dt / 55); while (ruf.length && st.u / P.laenge > ruf[0][0]) { const [, wer, text] = ruf.shift(); w.funk(wer, text); }
      if (st.u > naechste && st.u < P.laenge * (o.wurf?.bis ?? 1)) { naechste = st.u + (o.wurf.alle ?? 130) * (.75 + Math.random() * .5); const m = vorlage.clone(); w.stell(m, q.x, q.z, q.h, w.wasser(q.x, q.z)); kisten.push(m); w.papier(q.x, m.position.y + 1.2, q.z, 9, 3); w.ton('splash', { pos: m.position, vol: .6 }); if (!tipp++) ctx.ui.toast('Er wirft Akten ab. Drumherum fahren, nicht lesen.'); }
      const wt = ctx.time.now; for (const l of [kisten, holz]) for (let i = l.length - 1; i >= 0; i--) { const m = l[i], dx = m.position.x - p.x, dz = m.position.z - p.z; m.position.y = w.wasser(m.position.x, m.position.z) + Math.sin(wt * 1.6 + i) * .07 - (l === holz ? .1 : 0); m.rotation.z = Math.sin(wt * 1.2 + i * 2) * .06; if ((m.userData.ruhe ?? 0) < wt && dx * dx + dz * dz < (l === holz ? 7.5 : 6.2)) { m.userData.ruhe = wt + 2.5; treffen(m, i, l); } }
      if (L > (o.verlust ?? 380) && !st.aus) { st.fern += dt; if (st.fern > 9) { st.fern = 0; st.aus = true; (async () => { await s.fade(true); w.setze(boot, am(st.u - 90)); st.ich = Math.max(0, st.u - 90); await s.fade(false); const A = o.abschleppen; /* eine Zeile oder mehrere, dann der Reihe nach */ if (A) w.funk(...(Array.isArray(A[0]) ? A[gezogen++ % A.length] : A)); })().catch(() => {}).finally(() => { st.aus = false; }); } } else st.fern = 0;
      if (ctx.time.frame % 6 === 0) { w.hud([{ label: 'Abstand', value: Math.max(0, Math.round(D)) + ' m' }, { label: 'Dranbleiben', value: balken(st.naehe) }]); w.marke('gegner', { x: g?.pos.x ?? q.x, y: (g?.pos.y ?? 1) + 3.2, z: g?.pos.z ?? q.z, label: o.gegnerName ?? 'Tetzlaff', color: SIEGEL }); }
      if (st.u >= P.laenge && P.laenge - n.d < (o.nah ?? 45)) ok(st);
    }); return [bord, lauf, () => { w.hud(null); w.marke('gegner', null); }]; }, (ok) => { w.setze(boot, am(P.laenge - 30)); if (g) w.setze(g, am(P.laenge)); st.naehe = Math.max(st.naehe, .5); ok(st); });
  };

  /** Aufsteller mit Text (Schrift vom Requisit, Holz dazu passend schräg) */
  w.aufsteller = (text) => { const m = s.prop('tafel', { text }).children.at(-1), g = new THREE.Group(); g.add(netz([[new THREE.BoxGeometry(.68, 1.02, .03).rotateX(.16).translate(0, .56, -.1), '#8a5a2e'], [new THREE.BoxGeometry(.68, 1.02, .03).rotateX(-.16).translate(0, .56, .1), '#8a5a2e']])); g.add(m); return g; };

  // ---------------------------------------------------------------- Wendeltreppe
  /** Eigenes Treppenhaus im Turm: Stufen, Mauer mit Fenstern, Glockenseil, begehbare Körper. Solange es steht, sind die Körper des Turms selbst aus.
   * o: { x, z, y0, y1, von (Winkel der Tür), huelle (id des Wahrzeichens), rufe:[[anteil, wer, text]], fenster:[anteil], bei(anteil), text } -> fertig, wenn man oben ist. weg() räumt ab. */
  w.treppe = (o) => {
    const { x, z, y0, y1 } = o, H = y1 - y0, HUB = 6, R0 = 1.45, R1 = 5.5, RUND = Math.PI * 2, stufe = .17, n = Math.round(H / stufe), je = HUB / stufe, th0 = o.von ?? 0, W = ctx.world, g = new THREE.Group(), weg = [], yAn = (th) => y0 + (th - th0) / RUND * HUB, thMax = th0 + H / HUB * RUND, fenster = o.fenster ?? [.16, .34, .52, .7, .88];
    const stein = mat('sandstone', { color: '#b9a988', dry: true, side: THREE.DoubleSide }), tritt = mat('sandstone', { color: '#c9bb9c', dry: true });
    // Stufen
    const sw = new THREE.Shape(), da = RUND / je * 1.06; for (let i = 0; i <= 3; i++) { const a = da * i / 3; sw[i ? 'lineTo' : 'moveTo'](Math.cos(a) * R1, Math.sin(a) * R1); } for (let i = 3; i >= 0; i--) { const a = da * i / 3; sw.lineTo(Math.cos(a) * R0, Math.sin(a) * R0); }
    const eine = new THREE.ExtrudeGeometry(sw, { depth: .3, bevelEnabled: false }).rotateX(Math.PI / 2), l1 = []; eine.deleteAttribute('uv'); for (let i = 0; i < n; i++) { const a = th0 + i / je * RUND; l1.push(eine.clone().rotateY(-a).translate(x, yAn(a) + stufe, z)); } const sg = mergeGeometries(l1), sm = new THREE.Mesh(sg, tritt); sm.receiveShadow = true; g.add(sm);
    // Mauer, Feld für Feld, mit Fensterlöchern
    const P = [], N = [], RW = R1 + .12, FELD = 28, feld = (a0, a1, u0, u1) => { const k = [[a0, u0], [a1, u0], [a1, u1], [a0, u0], [a1, u1], [a0, u1]]; for (const [a, y] of k) { P.push(x + Math.cos(a) * RW, y, z + Math.sin(a) * RW); N.push(-Math.cos(a), 0, -Math.sin(a)); } }, loch = fenster.map((u) => { const a = th0 + (thMax - th0) * u; return { a, y: yAn(a) + 1.15 }; });
    const lagen = []; for (let y = y0 - 1; y < y1 + 1.2; y += 1.5) lagen.push(y); for (const y of lagen) for (let i = 0; i < FELD; i++) { const a0 = i / FELD * RUND, a1 = (i + 1) / FELD * RUND, am = (a0 + a1) / 2, hier = loch.find((l) => Math.abs(dreh(am - l.a)) < .2 && y + 1.5 > l.y && y < l.y + 2.3); if (!hier) { feld(a0, a1, y, y + 1.5); continue; } if (y < l0(hier)) feld(a0, a1, y, l0(hier)); if (y + 1.5 > l0(hier) + 2.3) feld(a0, a1, l0(hier) + 2.3, y + 1.5); } function l0(l) { return l.y; }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); const mauer = new THREE.Mesh(wg, stein); mauer.receiveShadow = mauer.castShadow = true; g.add(mauer);
    // Laibungen, Seil, Geländer, Lampen
    const T = []; for (const l of loch) for (const [b, h, dx, dy] of [[.16, 2.5, -1.2, 1.15], [.16, 2.5, 1.2, 1.15], [2.56, .18, 0, -.05], [2.56, .2, 0, 2.36]]) { const e = kasten(b, h, .7, dx, dy, 0).rotateY(-l.a + Math.PI / 2).translate(x + Math.cos(l.a) * (RW + .2), l.y, z + Math.sin(l.a) * (RW + .2)); T.push([e, '#6f5d44']); }
    T.push([walze(.035, .035, H + 3, x, y0 + H / 2, z, 6), '#c9b184']); for (let i = 0; i < H / HUB * 14; i++) { const a = th0 + i / 14 * RUND; T.push([walze(.025, .025, 1.05, x + Math.cos(a) * (R0 + .06), yAn(a) + .6, z + Math.sin(a) * (R0 + .06), 5), '#2c2a28']); } g.add(netz(T));
    const licht = [0, 1].map(() => w.glut({ i: 26, d: 15, e: 1.5, c: '#ffd9a0', muss: true })), tag = w.glut({ i: 18, d: 13, e: 1.4, c: '#dfeeff', muss: true });
    ctx.scene.add(g);
    // Körper
    const aus = []; for (const k of W.near(x, z, 9)) if (!k.ghost && k.kind !== 'person') { k.ghost = true; const b = k.walkable; k.walkable = false; aus.push([k, b]); } weg.push(() => { for (const [k, b] of aus) { k.ghost = false; k.walkable = b; } });
    const koerper = (k) => { const e = W.addCollider(k); weg.push(() => W.removeCollider(e)); }; koerper({ type: 'circle', x, z, r: R0, y0: y0 - 2, y1: y1 + 2, kind: 'treppe' }); for (let i = 0; i < 20; i++) { const a = i / 20 * RUND; koerper({ type: 'box', x: x + Math.cos(a) * (R1 + .35), z: z + Math.sin(a) * (R1 + .35), w: .6, d: RUND * R1 / 20 + .3, rot: -a, y0: y0 - 2, y1: y1 + 2, kind: 'treppe' }); }
    const teil = RUND / 12; for (let a = th0; a < thMax - .01; a += teil) { const mitte = a + teil / 2, top = (X, Z) => yAn(klemm(mitte + dreh(Math.atan2(Z - z, X - x) - mitte), th0, thMax)), ecke = (r, b) => [x + Math.cos(b) * r, z + Math.sin(b) * r]; koerper({ type: 'poly', pts: [...ecke(R0 - .2, a), ...ecke(R1 + .3, a), ...ecke(R1 + .45, mitte), ...ecke(R1 + .3, a + teil), ...ecke(R0 - .2, a + teil)], y0: yAn(a) - .45, y1: yAn(a + teil), top, walkable: true, kind: 'treppe' }); }
    // Das Wahrzeichen drumherum (Dach und Giebel ragen in den Turm) ist unsichtbar, solange man drin ist
    const huelle = () => { const e = o.huelle && ctx.landmarks?.byId?.[o.huelle]; return e?.object3d ? e : null; }, zeig = (an) => { const e = huelle(); if (e) { e.object3d.visible = an; if (an) e.state = -1; else if (e.far) e.far.visible = false; } }; weg.push(() => zeig(true));
    const raus = s.merke(() => { for (const e of weg.splice(0)) e(); for (const l of [...licht, tag]) l.weg(); g.removeFromParent(); sg.dispose(); wg.dispose(); });
    const p = ctx.player, start = th0 + .25; p.exit?.(true); p.teleport(x + Math.cos(start) * 3.5, z + Math.sin(start) * 3.5, Math.PI - start, yAn(start) + .05);
    const stand = { th: start, anteil: 0, weg: raus, wo: (u, r = 3.5) => { const a = th0 + (thMax - th0) * u; return { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: yAn(a), heading: Math.PI - a, a }; } }, ruf = [...(o.rufe ?? [])], K = new THREE.Vector3(), L = new THREE.Vector3(), k2 = new THREE.Vector3(), l2 = new THREE.Vector3(); let frisch = true;
    ctx.cam.override((cam, dt) => { const a = stand.th - .62, b = stand.th + .3, py = p.pos.y; k2.set(x + Math.cos(a) * 2.75, py + 1.75, z + Math.sin(a) * 2.75); l2.set(x + Math.cos(b) * 3.7, py + 1.35, z + Math.sin(b) * 3.7); if (frisch) { K.copy(k2); L.copy(l2); frisch = false; } const e = 1 - Math.exp(-dt * 7); K.lerp(k2, e); L.lerp(l2, e); cam.position.copy(K); cam.lookAt(L); if (Math.abs(cam.fov - 68) > .1) { cam.fov = 68; cam.updateProjectionMatrix(); } });
    s.objective(o.text ?? 'Steig den Turm hinauf.');
    return s.pending((ok) => { const takt = w.takt((dt) => { zeig(false);
      const a = Math.atan2(p.pos.z - z, p.pos.x - x), r = Math.hypot(p.pos.x - x, p.pos.z - z), ungefaehr = th0 + (p.pos.y - y0) / HUB * RUND; stand.th = ungefaehr + dreh(a - ungefaehr); if (ctx.cam) ctx.cam.yaw = Math.PI - stand.th; stand.anteil = klemm((stand.th - th0) / (thMax - th0)); const h = yAn(klemm(stand.th, th0, thMax)); if (p.pos.y < h - .7 || p.pos.y > h + 3 || r > R1 + .4) { const e = klemm(stand.th, th0 + .2, thMax); p.teleport(x + Math.cos(e) * 3.5, z + Math.sin(e) * 3.5, Math.PI - e, yAn(e) + .05); }
      licht[0].setze(x + Math.cos(stand.th + .5) * 4.9, h + 2.7, z + Math.sin(stand.th + .5) * 4.9); licht[1].setze(x + Math.cos(stand.th + 2.4) * 4.9, h + 4.2, z + Math.sin(stand.th + 2.4) * 4.9); let b = loch[0]; for (const l of loch) if (Math.abs(l.y - p.pos.y - 1) < Math.abs(b.y - p.pos.y - 1)) b = l; tag.setze(x + Math.cos(b.a) * 4.8, b.y + 1.1, z + Math.sin(b.a) * 4.8);
      while (ruf.length && stand.anteil > ruf[0][0]) { const [, wer, text] = ruf.shift(); w.funk(wer, text); } o.bei?.(stand.anteil, stand); if (ctx.time.frame % 6 === 0) w.hud([{ label: 'Stufe', value: Math.min(n - 3, Math.round(stand.anteil * n)) + ' von knapp 300' }]); if (stand.anteil > .985) ok(stand);
    }); return [takt, () => { w.hud(null); if (!s.tot) { ctx.cam.override(null); ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix(); } }]; }, (ok) => { const e = stand.wo(.99); p.teleport(e.x, e.z, e.heading, e.y); ok(stand); });
  };

  // ---------------------------------------------------------------- Fernrohr
  /** o: { von:{x,y,z}, radius (Auge rückt so weit in Blickrichtung vor, z. B. vor die Turmfenster), blick, stufen:[{ auftrag, ziele:[{ x,y,z, name, r, text:[[wer, text]], treffer }] }] }. Eine Stufe ist fertig, wenn ein Ziel mit treffer gefunden ist; die anderen haben nur eine Meinung. */
  w.fernrohr = async (o) => {
    const pl = ctx.player, R = o.radius ?? 0, aug = new THREE.Vector3(), z = { yaw: o.blick ?? 0, pitch: -.12, fov: 16, vy: 0, vp: 0, halt: 0, was: null }, d = new THREE.Vector3(), v = new THREE.Vector3(); pl.lock('fernrohr'); pl.setVisible?.(false);
    const el = w.html(`<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" style="position:absolute;inset:0;width:100%;height:100%"><defs><mask id="kfr"><rect x="-800" y="-450" width="3200" height="1800" fill="#fff"/><circle cx="800" cy="450" r="372" fill="#000"/></mask><radialGradient id="kfg"><stop offset=".84" stop-color="#14110f" stop-opacity="0"/><stop offset="1" stop-color="#14110f" stop-opacity=".8"/></radialGradient></defs><rect x="-800" y="-450" width="3200" height="1800" fill="#14110f" mask="url(#kfr)"/><circle cx="800" cy="450" r="374" fill="url(#kfg)"/><circle cx="800" cy="450" r="379" fill="none" stroke="#d9a441" stroke-width="7"/><circle cx="800" cy="450" r="391" fill="none" stroke="#6b4d1c" stroke-width="3"/><g stroke="#14110f" stroke-opacity=".5" stroke-width="1.6" fill="none"><path d="M800 90V380M800 520V810M440 450H730M870 450H1160"/><circle cx="800" cy="450" r="26"/></g><circle data-ring cx="800" cy="450" r="26" fill="none" stroke="#b5392b" stroke-width="6" stroke-dasharray="164" stroke-dashoffset="164" transform="rotate(-90 800 450)"/></svg>
      <div style="position:absolute;top:2.6vh;left:3vw;max-width:min(30vw,520px);color:#f3ead6;font:800 clamp(16px,2.7vh,38px)/1.12 ${SCHRIFT};letter-spacing:.02em"><div data-auftrag></div><div data-nah style="color:#d9a441;margin-top:.35em;letter-spacing:.08em;text-transform:uppercase;font-size:.72em"></div></div>
      <div style="position:absolute;bottom:calc(var(--ui,16px)*3.6) /* über dem Zahnrad */;left:3vw;max-width:24vw;color:#f3ead6;opacity:.8;font:500 clamp(12px,1.7vh,22px)/1.35 'Avenir Next','Helvetica Neue',Arial,sans-serif" data-tasten></div>`), ring = el.querySelector('[data-ring]'), auf = el.querySelector('[data-auftrag]'), nah = el.querySelector('[data-nah]'), tas = el.querySelector('[data-tasten]');
    w.ton('clank', { vol: .4 }); ctx.input.lock?.(); ctx.ui.hide?.('fernrohr'); const hudAn = s.merke(() => ctx.ui.show?.('fernrohr'));
    const auge = () => aug.set(o.von.x - Math.sin(z.yaw) * R, o.von.y, o.von.z - Math.cos(z.yaw) * R), zu = (p) => { z.yaw = Math.atan2(o.von.x - p.x, o.von.z - p.z); auge(); v.set(p.x, p.y, p.z).sub(aug).normalize(); z.pitch = Math.asin(v.y); }; auge();
    ctx.cam.override((c) => { c.position.copy(auge()); c.rotation.set(z.pitch + Math.sin(ctx.time.now * 1.1) * .0009, z.yaw + Math.cos(ctx.time.now * .8) * .0011, 0, 'YXZ'); if (Math.abs(c.fov - z.fov) > .01) { c.fov = z.fov; c.updateProjectionMatrix(); } });
    try { for (const st of o.stufen) { const offen = new Set(st.ziele); auf.textContent = t(st.auftrag); z.halt = 0; st.vorher?.();
      const fund = await s.pending((ok) => w.takt((dt) => {
        const I = ctx.input, g = z.fov / 60, sens = .0038 * g * (ctx.settings.sens ?? 1); z.vy += (-I.axis('x') * 1.15 * g - z.vy) * Math.min(1, dt * 7); z.vp += (I.axis('y') * .9 * g - z.vp) * Math.min(1, dt * 7); z.yaw += z.vy * dt - I.look.x * sens; z.pitch = klemm(z.pitch + z.vp * dt - I.look.y * sens, -1.25, .5); z.fov = klemm(z.fov + I.wheel * 1.4 + ((I.down('downw') ? 1 : 0) - (I.down('up') ? 1 : 0)) * dt * 14, 3.5, 26);
        auge(); d.set(-Math.sin(z.yaw) * Math.cos(z.pitch), Math.sin(z.pitch), -Math.cos(z.yaw) * Math.cos(z.pitch)); let best = null, hier = null; for (const q of offen) { const p = q.wo?.() ?? q; v.set(p.x, p.y, p.z).sub(aug).normalize(); q.a = Math.acos(klemm(v.dot(d), -1, 1)) * 57.3; if (q.treffer && (!best || q.a < best.a)) best = q; if (q.a < Math.min(q.r ?? 1.3, z.fov * .11) && (!hier || q.a < hier.a)) hier = q; }
        if (hier) { if (z.was !== hier) z.halt = 0; z.was = hier; z.halt += dt; } else z.halt = Math.max(0, z.halt - dt * 2); ring.setAttribute('stroke-dashoffset', 164 * (1 - klemm(z.halt / .8)));
        if (ctx.time.frame % 8 === 0) { const a = best?.a ?? 99; nah.textContent = himmel(z.yaw) + ' · ' + (a < 3 ? 'heiß' : a < 9 ? 'warm' : a < 25 ? 'lauwarm' : a < 60 ? 'kühl' : 'eiskalt'); tas.textContent = I.lastDevice === 'gamepad' ? I.klein ? `Schwenken: Steuerkreuz. Zoomen: ${I.padName?.(5) ?? 'R'} und ${I.padName?.(4) ?? 'L'}.` : 'Schwenken: Sticks. Zoomen: RB und LB.' : 'Schwenken: Maus oder WASD. Zoomen: Mausrad oder R und C.'; }
        if (hier && z.halt > .8) { z.halt = 0; offen.delete(hier); w.ton(hier.treffer ? 'success' : 'pop', { vol: .6 }); if (hier.treffer) ok(hier); else for (const [a, b] of hier.text ?? []) w.funk(a, b); }
      }), (ok) => { const q = st.ziele.find((x) => x.treffer); zu(q.wo?.() ?? q); ok(q); });
      w.stille(); nah.textContent = t(fund.name ?? ''); ring.setAttribute('stroke-dashoffset', 0); await w.rede(fund.text ?? []); fund.danach && await fund.danach(z, zu);
    } } finally { el.weg(); hudAn(); if (!s.tot) { ctx.cam.override(null); ctx.camera.fov = ctx.settings.fov; ctx.camera.updateProjectionMatrix(); } pl.setVisible?.(true); pl.unlock('fernrohr'); }
  };

  // ---------------------------------------------------------------- Luftspur
  /** dem Schwan hinterherfliegen. o: { pfad, tempo, rufe:[[anteil, wer, text]], federn: n, vorsprung } -> { federn, von, martin } */
  w.luftspur = (o) => {
    const P = o.pfad, a0 = P.at(0, {}), m = s.swan({ x: a0.x, z: a0.z, y: a0.y, heading: a0.h, mode: 'fliegen', paper: true, scale: 2.6 }), q = {}, z = { u: o.vorsprung ?? 120, v: o.tempo ?? 26, ich: 0, federn: 0, kreis: 0, martin: m }, ruf = [...(o.rufe ?? [])], F = [], n = z.von = o.federn ?? 14, fg = new THREE.Shape();
    fg.moveTo(0, -1); fg.quadraticCurveTo(.5, 0, .12, 1); fg.quadraticCurveTo(-.45, .2, 0, -1); const geo = new THREE.ShapeGeometry(fg, 8), mat = new THREE.MeshBasicMaterial({ color: '#fff7e0', side: THREE.DoubleSide, fog: false }), rg = new THREE.TorusGeometry(8, .22, 6, 40), rm = new THREE.MeshBasicMaterial({ color: MESSING, transparent: true, opacity: .75, fog: false });
    for (let i = 0; i < n; i++) { const e = P.at(P.laenge * (i + 1.4) / (n + 1.6), {}), k = new THREE.Group(), a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(rg, rm); a.scale.setScalar(2.4); k.add(a, b); w.stell(k, e.x, e.z, e.h, e.y); F.push(k); }
    return s.pending((ok) => { const aus = w.takt((dt) => {
      const p = w.ort(), e = P.naechster(p.x, p.z, Math.max(0, z.ich - 60), 500); if (e.d > z.ich) z.ich = e.d; const L = z.u - z.ich, v = Math.max(16, Math.abs(ctx.player.vehicle?.speed ?? 20)), soll = L > 420 ? 6 : L > 220 ? v * .7 : L < 70 ? v * 1.25 : v; z.v += (klemm(soll, 5, 60) - z.v) * Math.min(1, dt * 1.4); z.u = Math.min(P.laenge, z.u + z.v * dt); P.at(z.u, q); z.kreis += ((L > 420 ? 1 : 0) - z.kreis) * Math.min(1, dt); const a = ctx.time.now * .7;
      m.mode = 'fliegen'; m.pos.set(q.x + Math.cos(a) * 26 * z.kreis, q.y + Math.sin(ctx.time.now * 1.1) * 1.5, q.z + Math.sin(a) * 26 * z.kreis); m.heading = z.kreis > .5 ? -a : q.h; m.zu = null;
      while (ruf.length && z.u / P.laenge > ruf[0][0]) { const [, wer, text] = ruf.shift(); w.funk(wer, text); }
      for (let i = F.length - 1; i >= 0; i--) { const k = F[i]; k.children[0].rotation.y += dt * 2; const c = (k.position.x - p.x) ** 2 + (k.position.y - p.y) ** 2 + (k.position.z - p.z) ** 2; if (c < 170) { k.userData.weg(); F.splice(i, 1); z.federn++; w.ton('chime', { rate: 1 + z.federn * .04 }); } }
      if (ctx.time.frame % 6 === 0) { w.hud([{ label: 'Bis Martin', value: Math.max(0, Math.round(Math.hypot(p.x - m.pos.x, p.z - m.pos.z))) + ' m' }, { label: 'Federn', value: `${z.federn} / ${n}` }]); w.marke('martin', { x: m.pos.x, y: m.pos.y + 4, z: m.pos.z, label: 'Martin', color: PERGAMENT }); }
      if (z.u >= P.laenge && (P.laenge - z.ich < 260 || (z.warte = (z.warte ?? 0) + dt) > 25)) ok(z);
    }); return [aus, () => { w.hud(null); w.marke('martin', null); for (const k of F) k.userData.weg(); m.object3d.scale.setScalar(1); geo.dispose(); mat.dispose(); rg.dispose(); rm.dispose(); }]; }, (ok) => { z.federn = n; ok(z); });
  };

  // ---------------------------------------------------------------- Anschleichen
  /** Ochs am Berg mit Schwan. o: { martin, x, z, r, rufe:[[wer, text]] }. Bewegen nur, wenn er wegschaut; wer erwischt wird, wird zurückgescheucht, mehr nicht. Nach fünfmal wird er müde. */
  w.anschleichen = (o) => {
    const m = o.martin, z = { art: 'weg', t: 2.5, nerv: 0, n: 0, scheu: 0, oft: 0 }, vor = new THREE.Vector3().copy(ctx.player.pos), zeig = { weg: 'guckt weg', horcht: 'horcht …', schaut: 'SCHAUT' }, hin = () => m.dreh(ctx.player.pos), weg = () => { const p = ctx.player.pos, a = Math.atan2(p.x - o.x, p.z - o.z) + (z.n % 2 ? 1 : -1) * (.9 + Math.random() * .7), d = -1; m.haltung = 'ruhig'; m.dreh({ x: m.x + Math.sin(a) * 9 * d, z: m.z + Math.cos(a) * 9 * d }); }; weg();
    return s.pending((ok) => { const aus = w.takt((dt) => {
      const p = ctx.player.pos, d = Math.hypot(p.x - o.x, p.z - o.z), v = Math.hypot(p.x - vor.x, p.z - vor.z) / Math.max(dt, .001); vor.copy(p); z.t -= dt; z.scheu = Math.max(0, z.scheu - dt);
      if (z.t <= 0) { if (z.art === 'weg') { z.art = 'horcht'; z.t = .8; m.haltung = 'stolz'; w.ton('quack', { pos: m.pos, rate: .8, vol: .5 }); } else if (z.art === 'horcht') { z.art = 'schaut'; z.t = 1.2 + Math.random() * 1.1; hin(); } else { z.art = 'weg'; z.n++; z.t = 1.9 + Math.random() * 1.6 + z.oft * .5; weg(); } }
      if (z.art === 'schaut' && v > .5 && d < 26 && !z.scheu) z.nerv += dt * (v > 4 ? 2.6 : 1.5); else z.nerv = Math.max(0, z.nerv - dt * .12);
      if (z.nerv >= 1) { z.nerv = 0; z.oft++; z.scheu = 1.6; z.t = 1.2; hin(); m.rufe(); w.ton('spray', { pos: m.pos, rate: .7 }); ctx.cam.shake?.(.5); const a = Math.atan2(p.x - o.x, p.z - o.z), X = p.x + Math.sin(a) * 6, Z = p.z + Math.cos(a) * 6; if (ctx.world.waterDepth(X, Z) < .4) { if (ctx.player.launch) ctx.player.launch(Math.sin(a) * 5, 2.4, Math.cos(a) * 5); else ctx.player.teleport(X, Z, ctx.player.heading); } const l = o.rufe ?? []; if (l.length) w.funk(...l[(z.oft - 1) % l.length]); }
      if (ctx.time.frame % 5 === 0) w.hud([{ label: 'Martin', value: z.oft > 4 ? 'gähnt' : zeig[z.art] }, { label: 'Geduld', value: balken(1 - z.nerv) }]);
      if (d < (o.r ?? 2.4) || z.oft > 7) ok(z);
    }); return [aus, () => { w.hud(null); m.haltung = 'stolz'; hin(); }]; }, (ok) => { const a = Math.atan2(ctx.player.pos.x - o.x, ctx.player.pos.z - o.z); ctx.player.teleport(o.x + Math.sin(a) * 2, o.z + Math.cos(a) * 2, a); ok(z); });
  };

  // ---------------------------------------------------------------- Lichterketten
  /** Lampions zwischen Masten: ketten = [[x1,z1,y1, x2,z2,y2], …]. -> { an(0..1) } */
  w.lichter = (ketten, { schritt = 1.5, durchhang = 1.1, farben = ['#ffcf70', '#ffb347', '#ff8f5a', '#ffe2a0'], lampen = 4 } = {}) => {
    const L = [], draht = []; for (const [x1, z1, y1, x2, z2, y2] of ketten) { const l = Math.hypot(x2 - x1, z2 - z1), k = Math.max(2, Math.round(l / schritt)); let vor = null; for (let i = 0; i <= k; i++) { const u = i / k, p = [x1 + (x2 - x1) * u, y1 + (y2 - y1) * u - Math.sin(u * Math.PI) * durchhang, z1 + (z2 - z1) * u]; if (vor) draht.push(...vor, ...p); vor = p; if (i && i < k) L.push(p); } }
    const n = L.length, g = new THREE.Group(), im = new THREE.InstancedMesh(new THREE.SphereGeometry(.15, 10, 8).scale(1, 1.2, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }), n), c = new THREE.Color(), m4 = new THREE.Matrix4(), lg = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(draht, 3)), lm = new THREE.LineBasicMaterial({ color: '#2a2622' }); L.forEach((p, i) => { m4.makeTranslation(p[0], p[1] - .2, p[2]); im.setMatrixAt(i, m4); }); im.frustumCulled = false; g.add(im, new THREE.LineSegments(lg, lm));
    const pl = []; for (let i = 0; i < lampen; i++) { const p = L[Math.floor((i + .5) / lampen * n)]; if (!p) break; pl.push(w.glut({ x: p[0], y: p[1] - .8, z: p[2], i: 0, d: 34, e: 1.5 })); }
    const o = { hell: 0, punkte: L, an(h) { o.hell = h; L.forEach((p, i) => im.setColorAt(i, c.set(farben[i % farben.length]).multiplyScalar(.16 + (Array.isArray(h) ? h[i] ?? 0 : h) * 1.5))); im.instanceColor.needsUpdate = true; for (const q of pl) q.i = (Array.isArray(h) ? 1 : h) * 60; } }; o.an(0); ctx.scene.add(g); o.weg = s.merke(() => { for (const q of pl) q.weg(); g.removeFromParent(); im.geometry.dispose(); im.material.dispose(); im.dispose(); lg.dispose(); lm.dispose(); }); return o;
  };

  // ---------------------------------------------------------------- Abspann
  /** rollender Abspann links im Bild, das Spiel läuft weiter. zeilen: [['h', 'Titel'], ['k', 'Rubrik'], ['p', 'Text'], ['luecke']]; dauer in s. Leertaste: schneller. */
  w.abspann = async (zeilen, dauer = 95) => {
    ctx.ui.hide?.('abspann'); const hudAn = s.merke(() => ctx.ui.show?.('abspann'));
    const el = w.html(`<div style="position:absolute;inset:0;background:linear-gradient(90deg,#14110fd0 0,#14110f90 26%,#14110f00 54%)"></div><div data-r style="position:absolute;left:clamp(20px,6vw,180px);top:0;width:min(46vw,900px);min-width:min(420px,84vw);text-wrap:balance;color:#f3ead6;font:500 clamp(15px,2.4vh,42px)/1.42 'Avenir Next','Helvetica Neue',Arial,sans-serif;will-change:transform">${zeilen.map(([a, b]) => a === 'h' ? `<h2 style="margin:0 0 .25em;font:900 clamp(38px,9vh,150px)/.9 ${SCHRIFT};letter-spacing:-.012em;text-transform:uppercase;color:${PERGAMENT};text-shadow:.035em .028em 0 ${SIEGEL}">${t(b)}</h2>` : a === 'k' ? `<h3 style="margin:2.4em 0 .25em;font:800 clamp(12px,1.8vh,30px)/1.2 ${SCHRIFT};letter-spacing:.2em;text-transform:uppercase;color:${MESSING}">${t(b)}</h3>` : a === 'luecke' ? '<div style="height:12vh"></div>' : `<p style="margin:0 0 .2em">${t(b)}</p>`).join('')}</div>`), r = el.querySelector('[data-r]'); let y = innerHeight, v = 0;
    try { await s.pending((ok) => w.takt((dt) => { const k = ctx.input.down('jump') || ctx.input.down('enter') ? 5 : 1; v += ((r.offsetHeight + innerHeight * .7) / dauer * k - v) * Math.min(1, dt * 3); y -= v * dt; r.style.transform = `translate3d(0,${y.toFixed(1)}px,0)`; if (y < -r.offsetHeight + innerHeight * .3) ok(); }), (ok) => ok()); } finally { hudAn(); el.style.transition = 'opacity 1.2s'; el.style.opacity = 0; setTimeout(() => el.weg(), 1300); }
  };
  return w;
}
export const balken = (v, n = 8) => '▰'.repeat(Math.round(klemm(v) * n)) + '▱'.repeat(n - Math.round(klemm(v) * n));
