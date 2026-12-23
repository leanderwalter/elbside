// Die Schwalbe in der Geschichte: Plane, erstes Antreten im Sattel, Pfeifen, Topf auf dem Gepäckträger, Mitfahrer, Martin als Begleitflug, Fahrt gegen die Uhr.
//
// plane(s, {x, z, heading, text}) -> { ziehen() -> Promise, o, weg() }      Plane über der Maschine; ziehen() reißt sie herunter und lässt sie als Haufen liegen
// moped(s, {x, z, heading, warten, …}) -> Fahrzeug                         die Schwalbe des Spielers (Schlüssel 'simson', bleibt über Kapitel erhalten)
// await antreten(s, v, {wer, spruch, mal})                                  erst aufsteigen, dann im Sattel treten: hustet, hustet, läuft
// await pfeifen(s, {text})                                                  warten, bis der Spieler B drückt und sie neben ihm steht
// topf(s, v, {name, leer}) -> { rest() 0..100, aus(), weg() }               was hinten draufsteht, schwappt beim harten Bremsen und bei Stürzen; leer = Schritt neu
// begleiter(s, route, {von, meter, zeilen}) -> Abmeldung                    Martin fliegt ein Stück neben dem Fahrer her
// await fahrt(s, {x, z, r, sek, text, verloren, zeilen, mit}) -> Restzeit   Fahrt zu einem Ziel gegen die Uhr, auf der Schwalbe; mit = Kennung des Mitfahrers
// legt(s, v) -> { links, rechts } (größte Schräglage in Grad)
import * as THREE from 'three';
import { t } from '../core/i18n.js';
import { Weg } from './story-jagd.js';
const { sin, cos, abs, max, min, hypot } = Math, klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, glatt = (x) => (x = klemm(x)) * x * (3 - 2 * x), still = () => {};

// ------------------------------------------------------------------ Plane
const U = 24, L = 34, BREIT = 2.5, LANG = 3.7;
/** Umriss der verhüllten Maschine: Höhe und halbe Breite, z von vorn (-) nach hinten (+) */
const HOEHE = [[-1.05, .42], [-.78, .74], [-.5, 1.06], [-.32, 1.02], [-.05, .82], [.25, .86], [.62, .85], [.86, .72], [1.0, .4]], HALB = [[-1.05, .1], [-.7, .14], [-.48, .4], [-.3, .3], [0, .2], [.6, .2], [1.0, .12]];
const kurve = (k, x) => { if (x <= k[0][0]) return k[0][1]; for (let i = 1; i < k.length; i++) if (x < k[i][0]) { const u = glatt((x - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * u; } return k.at(-1)[1]; };
export function plane(s, o) {
  const g = new THREE.PlaneGeometry(BREIT, LANG, U, L).rotateX(-Math.PI / 2), p = g.attributes.position, n = p.count, A = new Float32Array(n * 3), B = new Float32Array(n * 3), lag = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const u = p.getX(i), l = p.getZ(i), vorn = -1.08, hint = 1.02, z0 = klemm(l, vorn, hint), uebL = abs(l - z0), top = kurve(HOEHE, z0), hb = kurve(HALB, z0), uebU = max(0, abs(u) - hb), falten = sin(l * 7.5 + u * 1.3) * .5 + sin(l * 13 + 1) * .3;
    const f = min(top - .02, uebU * .95 + uebL * .9), kn = klemm(f / .6), rest = max(0, uebU * .95 + uebL * .9 - top);
    A[i * 3] = Math.sign(u) * (min(abs(u), hb) + min(uebU, .9) * .14 + rest * .8) + falten * .045 * kn; A[i * 3 + 1] = max(.012 + .01 * abs(sin(i)), top - f); A[i * 3 + 2] = z0 + Math.sign(l - z0) * (min(uebL, .9) * .16 + rest * .5) + cos(u * 11) * .035 * kn;
    const a = i * 2.399, r = Math.sqrt((i % 97) / 97) * .62; B[i * 3] = 2.15 + cos(a) * r + u * .12; B[i * 3 + 1] = .03 + abs(sin(i * 1.7)) * .2 * (1 - r) + (1 - r) * .1; B[i * 3 + 2] = .7 + sin(a) * r + l * .08; lag[i] = (.5 - l / LANG) * .45 + (.5 - u / BREIT) * .2;
  }
  const setze = (k) => { for (let i = 0; i < n; i++) { const e = glatt(k * 1.65 - lag[i]), b = sin(e * Math.PI); p.setXYZ(i, A[i * 3] + (B[i * 3] - A[i * 3]) * e + sin(i * .7 + k * 14) * .05 * b, A[i * 3 + 1] + (B[i * 3 + 1] - A[i * 3 + 1]) * e + b * .85, A[i * 3 + 2] + (B[i * 3 + 2] - A[i * 3 + 2]) * e + cos(i * .3 + k * 11) * .06 * b); } p.needsUpdate = true; g.computeVertexNormals(); }; setze(0);
  const grp = new THREE.Group(), stoff = new THREE.MeshStandardMaterial({ color: '#7d7f58', roughness: .94, side: THREE.DoubleSide }), tuch = new THREE.Mesh(g, stoff); tuch.castShadow = tuch.receiveShadow = true; tuch.frustumCulled = false; grp.add(tuch);
  const zettel = schild(o.text ?? ['NICHT ANFASSEN.', 'Außer du bist', 'der Besuch.']); zettel.position.set(-.27, .6, .3); zettel.rotation.set(0, -Math.PI / 2, 0); zettel.rotateX(-.2); grp.add(zettel);
  s.spawn(grp, { x: o.x, z: o.z, heading: o.heading ?? 0 }); const koerper = s.collider({ type: 'circle', x: o.x, z: o.z, r: .8, y0: s.y(o.x, o.z) - .3, y1: s.y(o.x, o.z) + 1.1, kind: 'plane' });
  return { o: grp, koerper, weg: () => { koerper(); grp.removeFromParent(); }, ziehen(sek = 1.5) { let k = 0; koerper(); zettel.visible = false; s.sound('cloth', { pos: grp.position, vol: .9 }); return s.pending((ok) => s.tick((dt) => { k = min(1, k + dt / sek); setze(k); if (k >= 1) ok(); }), (ok) => { setze(1); ok(); }); } };
}
/** kleiner Pappzettel mit Handschrift */
export function schild(zeilen, b = .34, h = .24) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / b); const g = c.getContext('2d'); g.fillStyle = '#efe4c4'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#1d2a4a'; g.textAlign = 'center'; const zh = c.height / (zeilen.length + .7); zeilen.forEach((q, i) => { let n = zh * .82; do { g.font = `${i ? 500 : 700} ${n}px 'Bradley Hand','Segoe Script','Comic Sans MS',cursive`; n -= 2; } while (g.measureText(q).width > c.width * .92 && n > 14); g.fillText(q, c.width / 2, zh * (i + 1.05)); });
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(b, h), new THREE.MeshStandardMaterial({ map: x, roughness: .9, side: THREE.DoubleSide })); m.name = 'schild'; return m;
}

// ------------------------------------------------------------------ Fahrzeug
/** die eigene Schwalbe herstellen oder herholen. Fährt der Spieler sie gerade, bleibt sie unter ihm */
export const moped = (s, o = {}) => s.vehicle('moped', { key: 'simson', label: 'Schwalbe', behalten: true, warten: false, ...o });
/** gehört dem Spieler (Kapitel 1 nach der Übergabe, auch nach dem Fortsetzen): sonst käme sie auf B nicht */
export function gehoertDir(s) { const v = s.fahrzeuge.get('simson')?.v ?? null; try { s.ctx.schwalbe?.give?.({ v, still: true }); } catch (e) { console.error('[story] Schwalbe', e); } return v; }

/** Aufsteigen und selbst antreten. Beim Aufsteigen springt sie sonst von allein an, das übernimmt hier die Übung. */
export async function antreten(s, v, o = {}) {
  if (!v) return 0; const eigen = v.starten; let an = false; v.starten = function () { return this; }; const los = s.merke(() => { if (an) return; an = true; if (eigen === Object.getPrototypeOf(v).starten) delete v.starten; else v.starten = eigen; });
  await moped(s, { warten: true, text: o.auf ?? 'Steig auf (F). Helm ist gedacht.' }); if (o.vor) await o.vor(); s.objective(o.text ?? 'Tritt sie an. Triff das grüne Feld.'); let hust = 0; const raus = s.tick(() => { if (!an && v.kickT > .37) { v.kickT = -1; hust = .5; s.ctx.vehicles?.fx?.puff?.({ x: v.pos.x + sin(v.heading) * .8, y: v.pos.y + .3, z: v.pos.z + cos(v.heading) * .8, vx: 0, vy: .5, vz: 0, life: 1.1, s0: .15, s1: .8, color: '#aab2ba', a: .35, drag: 1.4 }); } });
  const fehl = await s.kick({ mal: o.mal ?? 3, titel: 'Antreten', wer: o.wer ?? 'kaethe', spruch: o.spruch, bei: (n, gut) => { if (gut && !an) v.kickT = 0; } }); void hust; raus(); los(); v.kickT = -1; if (s.player.vehicle === v || s.auto) v.starten?.(); s.ctx.cam.shake?.(.3); return fehl;
}
/** größte Schräglage nach links und rechts seit dem Aufruf, in Grad */
export function legt(s, v) { const r = { links: 0, rechts: 0 }; r.aus = s.tick(() => { const n = (v?.r?.neig ?? v?.s?.neig ?? 0) * 57.3; if (n > r.links) r.links = n; if (-n > r.rechts) r.rechts = -n; }); return r; }

/** wartet auf B: sie kommt angerollt */
export async function pfeifen(s, o = {}) {
  const { ctx } = s, S = ctx.schwalbe, taste = () => t(ctx.input.label('schwalbe')); if (!S?.call) return; s.objective(o.text ?? `Pfeif nach ihr: ${taste()}.`); let da = false, uhr = 0, ruf = 0; const off = ctx.bus.on('schwalbe:da', () => { da = true; });
  await s.pending((ok) => { const a = s.tick((dt) => { uhr += dt; const v = S.mine, nah = v && !v.removed && s.weit(v) < 9; if (S.auftritt) ruf = 1; ctx.ui.prompt('story', ruf || s.player.vehicle ? null : `[${taste()}] Nach der Schwalbe pfeifen`, { key: 'schwalbe', label: 'Pfeifen' }); if (da && nah || s.player.vehicle && s.player.vehicle === v) ok(); if (!ruf && uhr > 14) { uhr = 0; s.toast(o.hilfe ?? `Zwei Finger an den Mund und ${taste()} drücken.`); } }); return [a, () => ctx.ui.prompt('story', null)]; }, (ok) => { const p = s.frei(s.pos.x + 2.4, s.pos.z + 1, 1, 8); try { S.hol?.(p.x, p.z, s.player.heading ?? 0); } catch (e) { console.error('[story] Schwalbe', e); } ok(); }).finally(() => off?.());
}

/** Topf auf dem Gepäckträger. Reinlegen schadet nicht, Vollbremsen schon. */
export function topf(s, v, o = {}) {
  const g = new THREE.Group(), blech = new THREE.MeshStandardMaterial({ color: '#c9402f', roughness: .35, metalness: .1 }), hell = new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: .4 }), dunkel = new THREE.MeshStandardMaterial({ color: '#23201e', roughness: .6 }), N = (geo, m, y = 0) => { const q = new THREE.Mesh(geo, m); q.position.y = y; q.castShadow = true; g.add(q); return q; };
  N(new THREE.CylinderGeometry(.17, .155, .24, 22), blech, .13); N(new THREE.TorusGeometry(.17, .012, 8, 24).rotateX(Math.PI / 2), hell, .25); for (const e of [-1, 1]) { const h = N(new THREE.TorusGeometry(.045, .012, 6, 12), dunkel, .19); h.position.x = e * .2; } const deckel = new THREE.Group(); deckel.position.y = .258; { const d = new THREE.Mesh(new THREE.SphereGeometry(.172, 22, 8, 0, 6.3, 0, 1.2).scale(1, .3, 1).translate(0, -.02, 0), blech), k = new THREE.Mesh(new THREE.SphereGeometry(.025, 10, 8), dunkel); k.position.y = .05; d.castShadow = true; deckel.add(d, k); } g.add(deckel);
  let rest = 100, alt = v?.speed ?? 0, a = 0, uhr = 0, klapp = 0, hin = false, mal = 0, sperre = 0; const name = o.name ?? 'Suppe'; if (v?.traeger && v.object3d) { g.position.copy(v.traeger); v.gepaeck = true; v.object3d.add(g); } const zeig = () => s.hud(name, `${'▰'.repeat(Math.ceil(rest / 12.5))}${'▱'.repeat(8 - Math.ceil(rest / 12.5))}`); zeig();
  const verlust = (n, laut) => { if (hin || n <= 0) return; rest = max(0, rest - n); klapp = 1; if (laut && sperre <= 0) { sperre = 2.4; s.sound('splash', { pos: v.pos, vol: .35, rate: 1.4 }); const l = o.rufe ?? []; if (l.length) s.say(...l[mal++ % l.length]).catch(still); } if (rest <= 0) { hin = true; s.fail(o.leer ?? 'Der Topf ist leer. Die Straße ist satt.'); } };
  const an = [s.tick((dt) => { if (!v || v.removed || dt <= 0) return; sperre -= dt; const w = v.speed ?? 0, roh = klemm((w - alt) / dt, -40, 40); alt = w; a += (roh - a) * min(1, dt * 9); const z = abs(a); if (s.player.vehicle === v && z > 4.6) verlust((z - 4.6) * dt * 5.2, z > 6.2); klapp = max(0, klapp - dt * 2); deckel.rotation.z = sin(s.zeit * 38) * .05 * klemm(abs(w) / 14) + sin(s.zeit * 24) * .28 * klapp; deckel.position.y = .258 + .03 * klapp * abs(sin(s.zeit * 20)); if ((uhr += dt) > .25) { uhr = 0; zeig(); } }), s.ctx.bus.on('schwalbe:sturz', (e) => { if (e?.v === v) verlust(55, true); })];
  const aus = s.merke(() => { hin = true; for (const f of an) f?.(); s.hud(name, null); g.removeFromParent(); if (v) v.gepaeck = false; g.traverse((q) => q.geometry?.dispose()); }); return { rest: () => rest, aus, o: g };
}

/** Martin fliegt neben dem Fahrer her. route: [{x,z}], von: {x,z} (dort geht es los), meter: so lange */
export function begleiter(s, route, o = {}) {
  const W = new Weg(route), d0 = W.nah(o.von.x, o.von.z), lang = o.meter ?? 170; let d = d0, u = 0, an = false, zu = false, zeit = 0; const Z = [...(o.zeilen ?? [])]; const off = s.tick((dt) => {
    if (zu) return; const p = s.pos, v = abs(s.player.vehicle?.speed ?? 0); if (!an) { if (hypot(p.x - o.von.x, p.z - o.von.z) > (o.r ?? 26)) return; an = true; d = W.nah(p.x, p.z, max(0, d0 - 40), d0 + 60); u = d - 16; s.swan({ x: p.x, z: p.z, y: s.y(p.x, p.z) + 5, mode: 'fliegen', paper: true }); s.martin.rufe(); }
    zeit += dt; const m = s.martin; if (!m) return; d = W.nah(p.x, p.z, d, d + 30); const soll = d + 3.6 + sin(zeit * .8) * 1.4; u += klemm(soll - u, -14 * dt, (v + 7) * dt); const q = W.at(u), seite = o.seite ?? 2.3, k = klemm(zeit / 1.6), x = q.x + cos(q.heading) * -seite, z = q.z - sin(q.heading) * -seite; m.mode = 'fliegen'; m.zu = null; m.pos.set(m.pos.x + (x - m.pos.x) * min(1, dt * 6), s.y(x, z) + 2.1 + (1 - k) * 4 + sin(zeit * 2.2) * .22, m.pos.z + (z - m.pos.z) * min(1, dt * 6)); m.heading = q.heading;
    if (Z.length && zeit > 1.2 + (o.zeilen.length - Z.length) * 4.2) { const l = Z.shift(); s.say(l[0], l[1]).catch(still); } if (d - d0 > lang || u > W.len - 6 || zeit > 26 || v < 1 && zeit > 9) { zu = true; const fx = -sin(q.heading), fz = -cos(q.heading), y = m.pos.y; m.fliege([{ x: m.x + fx * 26, y: y + 7, z: m.z + fz * 26 }, { x: m.x + fx * 90, y: y + 34, z: m.z + fz * 90 }], { weg: true, speed: 17 }); off(); } }); return off;
}

/** Fahrt gegen die Uhr auf der Schwalbe. -> Restsekunden */
export async function fahrt(s, o) {
  const v = s.fahrzeuge.get('simson')?.v ?? s.ctx.schwalbe?.mine ?? null, f = o.mit && s.figuren.get(o.mit); if (f && v) { f.mitfahren(v); } if (o.auf !== false && s.player.vehicle !== v) await moped(s, { warten: true, text: o.auf ?? 'Auf die Schwalbe (F).' }); let rest = o.sek ?? 0; const uhr = o.sek ? s.frist(o.sek, o.verloren ?? 'Zu spät.') : null, takt = o.sek ? s.tick((dt) => { if (!s.player.locked) rest -= dt; }) : null; if (o.zeilen) s.unterwegs(o.zeilen); let mahn = false; const knapp = o.knapp ? s.tick(() => { if (!mahn && rest < 14) { mahn = true; s.say(...o.knapp).catch(still); } }) : null;
  await s.goto({ x: o.x, z: o.z, r: o.r ?? 8, label: o.label ?? 'Ziel', text: o.text, vehicle: 'schwalbe', fest: true, erinnerung: o.erinnerung }); uhr?.(); takt?.(); knapp?.(); return max(0, rest);
}
