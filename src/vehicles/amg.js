// „A.M.G.“ (Aus Muttis Garage): bullige Sportlimousine, steht in der fremden Garage in der Gustav-Adolf-Straße (src/landmarks/amg.js) und nur dort, weder im Verkehr noch am Straßenrand noch im Laden.
// Fahrgefühl: Heckantrieb mit viel Drehmoment. Vollgas in der Kurve oder Handbremse, und das Heck kommt, bleibt aber fangbar. Schneller als alles außer dem Reformator. Eigenes Design, kein Markenzeichen.
// Wände: von Reformator geerbt (_walls prüft alle 20 cm Weg), sonst ginge er bei 300 km/h durch dünne Mauern.
import { WheelVehicle } from './physics.js';
import { Shell, interior, clamp, lerp } from './car-models.js';
import { Reformator, wulst } from './reformator.js';

const KARBON = ['#0c0d0f', { rough: .72, metal: 0 }], MATT = ['#0e0f11', { rough: .9 }], DUNKEL = ['#4a4f54', { rough: .3, metal: .8 }], ROHR = ['#a9afb3', { rough: .22, metal: .95 }], LAMP = '#f2f5f5', AMB = '#e88b1e', RED = '#c9211b';
/** Mattlack: nimmt die Wagenfarbe an, spiegelt aber kaum */
const LACK = ['#ffffff', { paint: 1, rough: .6, metal: .1 }], fahren = WheelVehicle.prototype.forces;

export class Amg extends Reformator {
  forces(h) {
    const c = this.controls, s = c.steer, g = c.throttle, v = Math.abs(this.speed); c.steer = s * lerp(1, .46, clamp((v - 26) / 58, 0, 1)); if (this.sanft) c.throttle = g * .42 * clamp(1.6 - v / 4.6, 0, 1); /* in der Einfahrt, setzt landmarks/amg.js */ fahren.call(this, h); c.steer = s; c.throttle = g;
    if (this.wheelsOnGround > 1) { const d = Math.min(4.5, v * v * .0008) * h; this.vel.x -= this.U.x * d; this.vel.y -= this.U.y * d; this.vel.z -= this.U.z * d; } // Abtrieb
  }
}

const DEF = {
  name: { de: '„A.M.G.“ (Aus Muttis Garage)' }, kind: 'car', low: .07, dims: { l: 4.86, w: 2.02, h: 1.38 }, mass: 1690, com: [.42, .26], seat: [-.39, .42, 0], wheelAt: [-.39, .82, -.5], sound: 'v8', hornRate: .82, colors: ['#4b4a49', '#201f1f'], wheel: 'sport', schneefrei: true, fragile: .5, bumpy: .7, camRange: 7.1,
  wheels: [[-.81, -1.47], [.81, -1.47], [-.82, 1.46], [.82, 1.46]].map(([x, z]) => ({ x, z, r: z < 0 ? .355 : .365, w: z < 0 ? .27 : .32 })),
  phys: { acc: 13.2, pow: 330, vmax: 302, brk: 14.2, mu: 1.62, muR: .95, steer: .56, steerRate: 5, freq: 2.15, damp: .5, travel: .12, rollInf: .42, pitchInf: 1, arb: .55, stab: 2.3, yawDamp: .9, drive: 'r', gears: 7, shift: .07, peak: .125, slide: .76, counter: .7, hb: .38, coast: .8, vrev: 40 },
  build(k) {
    const S = { l: 4.86, w: 1.96, h: 1.38, sill: .14, rf: .4, rr: .3, bow: .13, bowR: .05, tf: .07, tr: .06, tfl: 1.1, r: .06, crown: .028, prof: [[-2.43, .72], [-2.32, .8], [-1.9, .87], [-1.02, .945], [.9, .985], [1.55, 1.03], [2.1, 1.045], [2.43, 1.0]],
      side: [[.14, .09], [.24, .02], [.4, .045], [.56, .03], [.7, 0], [.79, .012], [.86, .04], [1.05, .09]], nose: [[.14, .04], [.24, 0], [.5, .005], [.68, .025], [.84, .12]], tail: [[.14, .12], [.34, .03], [.62, 0], [.8, .01], [1.0, .05]], axles: [{ z: -1.47, r: .355, ra: .415 }, { z: 1.46, r: .365, ra: .425 }],
      cab: { A: -.98, B: -.16, C: .98, D: 1.84, wr: .58, win: [[.065, .43], [.465, .87]], e: .12, bow: .11, dh: .07, roof: '#0d0e10', pillar: '#101114' }, tint: (z, y) => y < .23 ? KARBON : LACK, tintTop: () => LACK };
    const h = S.l / 2, B = new Shell(k, S), T = (x, z) => B.top(z) + S.crown * (1 - (x / (B.hw(z) - .06)) ** 2); B.body().cabin(); B.doors([-.84, .16, 1.06], [[-.02, .845, KARBON], [.9, .86, KARBON]], .26); B.mirrors(-.7, 1.02, '#101114', .95);
    interior(k, S, { rows: [[.05, 2, .5], [.92, 2, .48]], dash: [-.68, .84], color: ['#7c2420', { rough: .75 }] });
    wulst(k, B, -1.47, .64, .56, .05, LACK); wulst(k, B, 1.46, .74, .62, .06, LACK); // breite Backen
    // Haube: zwei Rippen und Luftauslässe
    if (!k.lod) for (const s of [1, -1]) { k.set(...LACK); for (let i = 0; i < 6; i++) { const z = -2.1 + i * .18, e = z + .18, a = .26 + i * .012, y = (x, q) => T(x, q) + .001, n = i === 0 ? 0 : .024, m = i === 5 ? .006 : .024; k.q([a * s, y(a, z) + n, z], [(a + .07) * s, y(a + .07, z) + n, z], [(a + .082) * s, y(a + .08, e) + m, e], [(a + .012) * s, y(a + .01, e) + m, e], [0, 1, 0]); k.q([a * s, y(a, z) + n, z], [(a + .012) * s, y(a + .01, e) + m, e], [(a - .028) * s, y(a, e) - .002, e], [(a - .04) * s, y(a, z) - .002, z], [-s, .6, 0]); k.q([(a + .07) * s, y(a + .07, z) + n, z], [(a + .082) * s, y(a + .08, e) + m, e], [(a + .13) * s, y(a + .1, e) - .002, e], [(a + .12) * s, y(a + .1, z) - .002, z], [s, .6, 0]); }
      k.set(...MATT); for (let i = 0; i < 3; i++) k.box(.17, .014, .055, .54 * s, T(.54, -1.62 + i * .085) + .003, -1.62 + i * .085, { b: 0, rx: -.3 }); }
    // Gesicht: großer Kühler mit senkrechten Lamellen, schmale Augen, breite Einlässe, Splitter
    k.set(...KARBON); B.band('f', 0, .5, .33, .71, .02); k.set(...MATT); B.band('f', 0, .455, .36, .68, .026); k.set(...ROHR); if (k.lod) B.band('f', 0, .44, .5, .53, .03); else for (let i = 0; i < 8; i++) { const u = .028 + i * .056; B.band('f', u - .0085, u + .0085, .368, .672, .042); }
    B.light(1, 'f', .58, 1.0, .635, .7, LAMP, { size: 1.2 }); B.light(3, 'f', .62, 1.0, .6, .618, AMB, { size: .5, frame: 0 }); k.set(...MATT); B.band('f', .56, .98, .19, .4, .01); B.band('f', 0, .46, .17, .29, .01); k.set(...KARBON); if (!k.lod) for (const y of [.25, .325]) B.band('f', .57, .97, y, y + .014, .03); B.band('f', 0, 1.12, .115, .15, .07); k.sign('plate', 0, .235, -h - .045, .5, .1, Math.PI);
    // Flanke: Auslass hinter dem Vorderrad, Schweller
    k.set(...MATT); B.band('z', -.98, -.86, .5, .72, .006); k.set(...DUNKEL); if (!k.lod) for (const y of [.55, .61, .67]) B.band('z', -.985, -.8, y, y + .012, .016); k.set(...KARBON); for (const s of [1, -1]) k.box(.13, .035, 2.0, .93 * s, .135, -.01, { b: .01 });
    // Heck: Bürzel, durchgehendes Leuchtband, Diffusor, vier Endrohre
    k.set(...LACK).box(1.4, .03, .11, 0, 1.024, 2.365, { b: .012, rx: .2 }); B.light(2, 'r', .02, .99, .79, .84, RED, { size: 1.15 }); B.light(3, 'r', .68, .99, .745, .772, AMB, { size: .55 }); k.set('#eef0ec', { rough: .2, lamp: 5 }); B.band('r', .5, .62, .748, .77, .012); k.set(...KARBON); B.band('r', 0, 1.02, .16, .4, .016); k.set(...MATT); B.band('r', .42, .96, .19, .34, .022); k.set(...KARBON); if (!k.lod) for (const x of [-.24, -.08, .08, .24]) k.box(.016, .13, .2, x, .245, 2.4, { b: .004 });
    for (const s of [1, -1]) for (const x of [.55, .71]) { k.set(...ROHR).cyl(.062, .066, .17, 'z', x * s, .265, h - .045, 14); k.set('#060607', { rough: 1 }).cyl(.05, .05, .012, 'z', x * s, .265, h + .041, 12); } k.sign('plate', 0, .56, h + .038, .52, .11, 0);
    // Hutablage: Klorolle unter Häkelhaube. Der Wagen gehört schließlich Mutti
    if (!k.lod) { k.set('#1a1b1e', { rough: .95 }).box(1.1, .02, .4, 0, 1.0, 1.5, { b: 0 }); k.set('#d98aa0', { rough: 1 }).cyl(.062, .058, .1, 'y', .3, 1.06, 1.46, 12).cyl(.05, .015, .04, 'y', .3, 1.13, 1.46, 12); k.set('#f4ecdf', { rough: 1 }).cyl(.075, .068, .025, 'y', .3, 1.02, 1.46, 12).cyl(.018, .018, .03, 'y', .3, 1.155, 1.46, 8); }
  },
  create(ctx, o) { return new Amg(ctx, 'amg', DEF, o); },
};
export { DEF as AMG };
export default function register(ctx, vehicles) { vehicles.register('amg', DEF); }
