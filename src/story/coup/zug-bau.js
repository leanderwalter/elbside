// Der Güterzug nach Berlin, gemeinsam für die Szenen „strasse“ und „zug“.
//   ZUG                              Wagenliste, Nummer = Wagen (0 Lok, 1 Schwan und Krause, 10 hier kommt man an, 11 Schluss)
//   zugHolen(K, { s, speed, neu })   K.da.zug, falls er fährt, sonst ein neuer bei s (Zugspitze, Meter auf Gleis 1) mit speed m/s. neu: true wirft den alten vorher weg.
//                                    Der Schwan (K.schwan()) steht auf Wagen 1 und fährt je Bild mit, bis zug.loese() ihn freigibt.
// Dazu am Zug: zug.vmax (Tempo; der Zug fährt sofort so schnell, also weich ändern)   zug.loese() -> Schwan   zug.oben(i, z, x) -> Weltpunkt auf dem Dach von Wagen i   zug.ort(i, lokal, v) -> Weltpunkt
//   zug.hinten(i) -> Zug             hängt Wagen i und alles dahinter ab. Der hintere Teil ist ein eigener Zug, vmax bestimmt sein Tempo. Wer darauf steht, fährt dort weiter mit.
import * as THREE from 'three';
export const ZUG = ['glok', 'tragA', 'tragB', 'silo', 'kessel', 'tragA', 'tragB', 'silo', 'tragA', 'kessel', 'tragB', 'tragA'];
/** Platz des Schwans auf Wagen 1 (Wagenmaß): vorderster Container */
export const SCHWAN_PLATZ = new THREE.Vector3(0, 3.79, -6.1);
const V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

/** Palette und Spanngurte, Ursprung wie der Schwan */
function verzurrt() {
  const g = new THREE.Group(), holz = new THREE.MeshStandardMaterial({ color: '#9a7446', roughness: .95 }), gurt = new THREE.MeshStandardMaterial({ color: '#d2622a', roughness: .8 }), teile = []; g.name = 'schwan-palette';
  const box = (b, h, t, x, y, z, m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, t), m); k.position.set(x, y, z); k.castShadow = true; g.add(k); teile.push(k); return k; };
  box(2.1, .05, 2.9, 0, .115, 0, holz); for (const x of [-.85, 0, .85]) box(.16, .09, 2.9, x, .045, 0, holz);
  for (const [x, z] of [[-1.05, -1.3], [1.05, -1.3], [-1.05, 1.4], [1.05, 1.4]]) { const a = new THREE.Vector3(x, .02, z), b = new THREE.Vector3(x * .3, 1.12, z * .16), l = a.distanceTo(b), k = box(.07, l, .015, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, gurt); k.quaternion.setFromUnitVectors(Y, b.sub(a).normalize()); k.userData.gurt = true; }
  return { g, weg: () => { g.removeFromParent(); for (const k of teile) k.geometry.dispose(); holz.dispose(); gurt.dispose(); } };
}

export function zugHolen(K, { s = 1000, speed = 17, neu = false } = {}) {
  if (neu) { K.weg('zug'); K.weg('schwan'); } if (K.da.zug && !K.da.zug.disposed) return K.da.zug;
  const { trains } = K.ctx, zug = trains.spawn({ kind: 'gueter', line: 1, s, speed, cars: ZUG, seed: 77, ziel: { name: 'Berlin', nr: 8 } }); if (!zug) throw new Error('kein Gleis');
  const sw = K.schwan(), pal = verzurrt(); K.wurzel.add(pal.g); let fest = true, t = 0; const teile = [];
  /** Strecke voraus frei halten: der Fahrplan kennt diesen Zug nicht */
  const frei = () => { for (const a of [...trains.list]) if (a !== zug && !a.temp && a.line === zug.line && a.u > zug.uEnde - 60 && a.uEnde < zug.u + 1500) trains.entferne(a); };
  const setze = () => { const c = zug.cars[1], q = c.object3d.quaternion; pal.g.position.copy(c.toWorld(V.copy(SCHWAN_PLATZ))); pal.g.quaternion.copy(q); if (!fest) return; V.copy(SCHWAN_PLATZ); V.y += .14; sw.pos.copy(c.toWorld(V)); sw.o3.quaternion.copy(q); };
  const ab = K.s.tick((dt) => { if (zug.disposed) return; setze(); if ((t -= dt) <= 0) { t = 1; frei(); } });
  zug.ort = (i, lokal, v = new THREE.Vector3()) => zug.cars[i].toWorld(v.copy(lokal)); zug.oben = (i, z = 0, x = 0) => zug.ort(i, V.set(x, zug.cars[i].aufDach.top(x, z) ?? zug.cars[i].roofY, z));
  zug.loese = () => { fest = false; for (const k of pal.g.children) if (k.userData.gurt) k.visible = false; return sw; };
  zug.hinten = (i) => {
    const vorn = zug.cars[i - 1], rest = trains.spawn({ kind: 'gueter', line: 1, s: zug.s - vorn.ab - vorn.length / 2, speed: zug.v, cars: ['tragA'], seed: 77 }); for (const c of rest.cars) c.object3d.removeFromParent();
    rest.cars = zug.cars.splice(i); let l = 0; rest.cars.forEach((c, n) => { c.zug = c.train = rest; c.index = n; c.ab = l + c.length / 2; l += c.length; }); rest.length = l; zug.length = zug.cars.reduce((a, c) => a + c.length, 0); rest.lage(0);
    const an = trains.fahrt.an; if (an && rest.cars.includes(an.car)) an.zug = rest; teile.push(rest); return rest;
  };
  setze(); frei(); K.ding('zug', zug, () => { ab(); pal.weg(); for (const r of teile) trains.entferne(r); trains.entferne(zug); }); return zug;
}
