// Sportwagen „Reformator 1517“: steht in der Garage (src/landmarks/garage.js) und nur dort, weder im Verkehr noch am Straßenrand noch im Laden (deren Listen nennen ihre Typen einzeln).
// Fahrgefühl: Allrad, sehr viel Haftung und Abtrieb, bei hohem Tempo wird der Lenkausschlag kleiner, damit ein Tastendruck kein Schlenker wird. Der Heckflügel fährt ab 90 km/h aus und stellt sich beim Bremsen quer.
// Wände: Bei 400 km/h legt er in einem Rechenschritt fast einen Meter zurück. _walls prüft deshalb alle 20 cm Weg, dünne Mauern und Zäune halten ihn so sicher auf wie ein Haus.
import { WheelVehicle } from './physics.js';
import { Shell, interior, clamp, lerp } from './car-models.js';

const PETROL = '#08a59c', KARBON = ['#14161a', { rough: .42, metal: .15 }], MATT = ['#101114', { rough: .85 }], ORANGE = '#f0641e', LAMP = '#f2f5f5', AMB = '#e88b1e', RED = '#d0231c', SCHRITT = .2;

export class Reformator extends WheelVehicle {
  forces(h) {
    const c = this.controls, s = c.steer, g = c.throttle, v = Math.abs(this.speed); c.steer = s * lerp(1, .42, clamp((v - 28) / 70, 0, 1)); if (this.sanft) c.throttle = g * .32 * clamp(1.6 - v / 4.6, 0, 1); /* in der Einfahrt, setzt garage.js */ super.forces(h); c.steer = s; c.throttle = g;
    if (this.wheelsOnGround > 1) { const d = Math.min(7, v * v * .0011) * h; this.vel.x -= this.U.x * d; this.vel.y -= this.U.y * d; this.vel.z -= this.U.z * d; } // Abtrieb
  }
  _walls(h) {
    const { p, p0, vel } = this, n = Math.min(12, Math.ceil(Math.hypot(p.x - p0.x, p.z - p0.z) / SCHRITT)); if (n < 2) return super._walls(h);
    let dx = (p.x - p0.x) / n, dz = (p.z - p0.z) / n; p.x = p0.x; p.z = p0.z;
    for (let i = 0; i < n; i++) { const x = p.x += dx, z = p.z += dz; super._walls(h); if (p.x !== x || p.z !== z) { dx = vel.x * h / n; dz = vel.z * h / n; } } // nach einer Berührung mit dem neuen Tempo weiter
  }
}

/** Wulst über einem Rad: Fläche von der Haube (x innen) bis zur Außenkante, in der Mitte um hoch angehoben. lack: eigene Farbe (vehicles/amg.js) */
export function wulst(k, B, zc, lang, innen, hoch, lack) {
  const S = B.S, nz = k.lod ? 4 : 12, nx = k.lod ? 2 : 6, g = []; for (let i = 0; i <= nz; i++) {
    const t = i / nz * 2 - 1, z = zc + t * lang, X = B.hw(z) - .045, r = []; for (let j = 0; j <= nx; j++) { const u = j / nx, x = lerp(innen, X, u), b = Math.cos(t * Math.PI / 2) ** 1.3 * Math.sin(Math.PI * Math.min(1, .06 + u ** 1.5 * .9)); r.push([x, B.top(z) - .012 + S.crown * Math.max(0, 1 - (x / X) ** 2) + hoch * b - (u > .98 ? .02 : 0), z]); } g.push(r); }
  if (lack) k.set(...lack); else k.paint(); for (const s of [1, -1]) for (let i = 1; i <= nz; i++) for (let j = 1; j <= nx; j++) k.q(...[g[i - 1][j - 1], g[i][j - 1], g[i][j], g[i - 1][j]].map((p) => [p[0] * s, p[1], p[2]]), [0, 1, 0]);
}

const DEF = {
  name: { de: 'Sportwagen „Reformator 1517“' }, kind: 'car', low: .16, dims: { l: 4.64, w: 2.02, h: 1.14 }, mass: 1240, com: [.34, .06], seat: [-.36, .2, .15], wheelAt: [-.36, .58, -.31], sound: 'hyper', hornRate: 1.25, colors: [PETROL], wheel: 'gold', schneefrei: true, fragile: .4, bumpy: .55, camRange: 6.9,
  wheels: [[-.82, -1.4], [.82, -1.4], [-.83, 1.36], [.83, 1.36]].map(([x, z]) => ({ x, z, r: z < 0 ? .345 : .36, w: z < 0 ? .27 : .34 })),
  phys: { acc: 15.6, pow: 640, vmax: 412, brk: 17.5, mu: 1.95, muR: 1.05, steer: .56, steerRate: 5.2, freq: 2.5, damp: .55, travel: .1, rollInf: .3, pitchInf: .8, arb: .6, stab: 4.6, yawDamp: 1.7, drive: 'a', gears: 7, shift: .05, peak: .11, slide: .84, counter: .72, hb: .42, vrev: 45, coast: .9 },
  build(k) {
    const S = { l: 4.64, w: 2.02, h: 1.14, sill: .12, rf: .5, rr: .22, bow: .22, bowR: .05, tf: .15, tfl: 2.4, tr: .03, r: .06, crown: -.035, prof: [[-2.32, .44], [-2.12, .53], [-1.8, .66], [-1.4, .755], [-1.05, .77], [.3, .8], [.9, .87], [1.36, .9], [1.9, .9], [2.32, .86]],
      side: [[.12, .1], [.2, .03], [.34, .06], [.5, .035], [.62, 0], [.74, .02], [.9, .09]], nose: [[.12, .0], [.18, 0], [.3, .05], [.44, .16], [.62, .3]], tail: [[.12, .2], [.32, .07], [.6, 0], [.9, .03]], axles: [{ z: -1.4, r: .345, ra: .4 }, { z: 1.36, r: .36, ra: .425 }],
      cab: { A: -1.02, B: .02, C: .42, D: 1.42, wr: .5, win: [[.1, .7]], e: .16, bow: .2, dh: .06, pillar: '#14161a' }, tint: (z, y) => y < .19 ? KARBON : null };
    const h = S.l / 2, B = new Shell(k, S); B.body().cabin(); B.doors([-.78, .42], [], .24); B.mirrors(-.6, .9, '#14161a', .85); interior(k, S, { floor: .03, rows: [[.1, 2, .5]], dash: [-.55, .66], color: ['#a2551f', { rough: .8 }] }); k.set(...KARBON).box(1.3, .07, .2, 0, .745, -1.0, { b: .02 });
    wulst(k, B, -1.42, .62, .42, .062); wulst(k, B, 1.36, .8, .5, .085);
    // Bug: Splitter, Lufteinlässe, schmale Augen
    k.set(...KARBON); B.band('f', 0, 1.2, .085, .118, .1); if (!k.lod) for (const u of [.98, 1.1]) { const p = B.pt(B.col('f', u), .3); for (const s of [1, -1]) k.box(.13, .014, .16, (p[0] + .02) * s, .3 + (u > 1 ? .09 : 0), p[2], { b: .004, rz: .14 * s, rx: -.22 }); }
    k.set(...MATT); B.band('f', 0, .34, .2, .33, .008); B.band('f', .46, .86, .17, .31, .01); B.light(1, 'f', .44, .94, .44, .475, LAMP, { size: 1.15 }); B.light(3, 'f', .6, .94, .405, .42, AMB, { size: .45, frame: 0 });
    // Doppelstreifen über die Haube, „95“ auf den Türen
    if (!k.lod) { const y = (x, z) => B.top(z) + S.crown * (1 - (x / (B.hw(z) - .06)) ** 2) + .006; k.set(ORANGE, { rough: .3 }); for (const s of [1, -1]) for (let z = -2.05; z < -1.12; z += .15) { const a = .1 * s, b = .24 * s, e = Math.min(-1.1, z + .15); k.q([a, y(a, z), z], [b, y(b, z), z], [b, y(b, e), e], [a, y(a, e), e], [0, 1, 0]); } const p = B.pt(B.col('z', -.2), .5, .012); for (const s of [1, -1]) k.sign('start', (p[0] + .036) * s, .57, -.2, .29, .29, s * Math.PI / 2); k.set(...MATT); for (const s of [1, -1]) for (let i = 0; i < 3; i++) k.box(.24, .012, .075, .47 * s, B.top(-1.74 + i * .1) + .004, -1.74 + i * .1, { b: 0, rx: -.42 }); }
    // Flanken: Einlass vor dem Hinterrad mit Lackfinne, Schweller
    k.set(...MATT); B.band('z', .46, .9, .3, .72, .006); k.paint(); B.band('z', .2, .92, .47, .53, .04); k.set(ORANGE, { rough: .35 }); B.band('z', -.94, .86, .19, .215, .012); k.set(...KARBON); for (const s of [1, -1]) k.box(.16, .03, 1.86, .9 * s, .11, -.02, { b: .008 });
    // Dach und Motorhaube
    k.set(...KARBON).box(.36, .1, .62, 0, 1.13, .36, { b: .035, tz: .8 }); k.set('#050506', { rough: 1 }).box(.28, .055, .02, 0, 1.14, .045, { b: .01 }); k.set(...KARBON).box(.022, .24, 1.05, 0, 1.0, 1.42, { b: .006, tz: .55, dz: -.16 }); if (!k.lod) for (let i = 0; i < 5; i++) for (const s of [1, -1]) k.box(.34, .018, .1, .24 * s, .915 - i * .004, 1.5 + i * .13, { b: .004, rx: -.32 });
    // Heck: offenes Gitter, durchgehendes Leuchtband, Diffusor, vier Rohre
    k.set(...MATT); B.band('r', 0, .8, .34, .66, .01); B.light(2, 'r', .02, .93, .735, .77, RED, { size: 1.2 }); B.light(3, 'r', .66, .93, .685, .71, AMB, { size: .55 }); k.set(...KARBON).box(1.6, .05, .46, 0, .23, 2.06, { b: .008, rx: -.36 }); if (!k.lod) for (const x of [-.62, -.31, 0, .31, .62]) k.box(.016, .12, .36, x, .21, 2.09, { b: .004 });
    for (const [x, y] of [[.1, .5], [-.1, .5], [.1, .4], [-.1, .4]]) { k.set('#8f7a5c', { rough: .25, metal: .9 }).cyl(.05, .054, .14, 'z', x, y, h, 12); k.set('#070708', { rough: 1 }).cyl(.038, .038, .01, 'z', x, y, h + .07, 10); } k.sign('plate', .52, .52, h + .022, .46, .1, 0); k.sign('plate', 0, .26, -h - .035, .4, .085, Math.PI);
    k.set(...KARBON); for (const s of [1, -1]) k.box(.03, .16, .2, .5 * s, .93, 2.04, { b: .006, dz: .05 }); if (k.lod) k.box(1.86, .03, .34, 0, 1.06, 2.12);
  },
  parts: [{ pos: [0, 1.03, 2.1],
    build(k) { k.set(...KARBON).box(1.88, .034, .36, 0, .02, .02, { b: .012, tz: .8 }); for (const s of [1, -1]) { k.set(PETROL, { rough: .3 }).box(.022, .2, .42, .95 * s, .0, .02, { b: .006 }); k.set(...KARBON).box(.026, .2, .1, .5 * s, -.08, 0, { b: .006 }); } k.set(ORANGE, { rough: .35 }).box(1.86, .012, .03, 0, .042, .19, { b: .003 }); },
    move(m, v, dt) { const s = Math.abs(v.speed), b = s > 22 && (v.controls.brake > .3 || v.controls.throttle < -.2), a = Math.min(1, dt * 7), hoch = s > 25 ? .09 : 0; m.position.y += (1.03 + hoch + (b ? .05 : 0) - m.position.y) * Math.min(1, dt * 3); m.rotation.x += ((b ? -.85 : s > 25 ? -.12 : 0) - m.rotation.x) * a; } }],
  create(ctx, o) { return new Reformator(ctx, 'reformator', DEF, o); },
};
export { DEF as REFORMATOR };
export default function register(ctx, vehicles) { vehicles.register('reformator', DEF); }
