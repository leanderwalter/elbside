// Motoren: beliebig viele Griffe, aber nur die lautesten bekommen einen echten Klangerzeuger (AudioWorklet, sonst Schleifen mit Tonhöhe).
import { ease } from './graph.js';
import { MOTOREN } from './engine-core.js';
import kern from './engine-core.js?raw';
import worklet from './engine-worklet.js?raw';
const REACH = { car: [6, 170], sport: [8, 270], hyper: [10, 340], v8: [10, 330], trabant: [7, 210], moped: [6, 210], moto: [7, 250], truck: [9, 260], bus: [8, 220], tractor: [9, 300], boat: [8, 260], ship: [22, 700], plane: [20, 1300], heli: [26, 1600], jet: [34, 2600], train: [20, 800], electric: [3.5, 45] };
const ART = { auto: 'car', van: 'car', transporter: 'car', pickup: 'car', kleinwagen: 'car', limousine: 'car', kombi: 'car', taxi: 'car', polizei: 'car', wartburg: 'trabant', sportwagen: 'sport', race: 'sport', trabi: 'trabant', twostroke: 'trabant', simson: 'moped', scooter: 'electric', escooter: 'electric', ebike: 'electric', golfcart: 'electric', lastenrad: 'electric', motorrad: 'moto', motorcycle: 'moto', motorbike: 'moto', bike: 'moto', lkw: 'truck', feuerwehr: 'truck', muellwagen: 'truck', diesel: 'truck', kehrmaschine: 'bus', traktor: 'tractor', motorboot: 'boat', jetski: 'moto', ferry: 'ship', fahrgastschiff: 'ship', schiff: 'ship', airplane: 'plane', propeller: 'plane', sportflugzeug: 'plane', doppeldecker: 'plane', helicopter: 'heli', hubschrauber: 'heli', f17: 'jet', rotor: 'heli', zug: 'train', tram: 'train', draisine: 'train', elektro: 'electric', other: 'car', moto: 'moto' };
const num = (v, d = 0) => Number.isFinite(v) ? v : d;
class Motor {
  constructor(E, art) { this.E = E; this.art = MOTOREN[art] ? art : ART[art] ?? 'car'; this.rpm = 0; this.load = 0; this.vol = 1; this.p = null; this.vr = 0; this.d = 0; this.slot = null; this.seed = ++E.count; this.level = 0; }
  setRpm(v) { this.rpm = Math.max(0, Math.min(1.1, num(v))); return this; }
  setLoad(v) { this.load = Math.max(0, Math.min(1, num(v))); return this; }
  setVolume(v) { this.vol = Math.max(0, num(v)); return this; }
  setRate(v) { return this.setRpm((num(v, 1) - .5) / 1.5); }
  setPos(x, y, z) { if (x == null) { this.p = null; return this; } const p = this.p ??= { x: 0, y: 0, z: 0 }; if (typeof x === 'object') { p.x = x.x; p.y = x.y ?? 0; p.z = x.z; } else { p.x = x; p.y = y ?? 0; p.z = z; } return this; }
  stop() { this.dead = true; this.E.list.delete(this); if (this.slot) this.E.release(this.slot); }
}
export class Engines {
  constructor() { this.list = new Set(); this.slots = []; this.count = 0; this.t = 0; }
  make(art) { const m = new Motor(this, art); this.list.add(m); return m; }
  async attach(ac, g, bank, max) {
    this.ac = ac; this.g = g; this.bank = bank; this.max = max;
    try { if (!ac.audioWorklet) throw 0; const url = URL.createObjectURL(new Blob([kern.replace(/export /g, '') + '\n' + worklet], { type: 'text/javascript' })); await ac.audioWorklet.addModule(url); URL.revokeObjectURL(url); this.worklet = true; } catch (e) { if (e) console.warn('[klang] kein AudioWorklet, Motoren als Schleifen', e); this.worklet = false; }
    this.ready = true;
  }
  #slot() {
    const { ac, g } = this, s = { gain: ac.createGain(), lp: g.LP(18000, g.world), pan: ac.createStereoPanner(), send: ac.createGain(), motor: null, free: 0 }; s.gain.gain.value = 0; s.gain.connect(s.pan); s.pan.connect(s.lp); s.send.gain.value = .12; s.pan.connect(s.send); s.send.connect(g.street.in);
    if (this.worklet) { s.node = new AudioWorkletNode(ac, 'elbside-motor', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1] }); s.node.connect(s.gain); s.rpm = s.node.parameters.get('rpm'); s.load = s.node.parameters.get('load'); s.dop = s.node.parameters.get('dop'); } this.slots.push(s); return s;
  }
  #give(m, s) {
    s.motor = m; m.slot = s; if (s.node) s.node.port.postMessage({ art: m.art, seed: m.seed, rpm: m.rpm });
    else { const e = this.bank.get('m:' + m.art, 'motor', [m.art], true); if (!e) { this.bank.load('m:' + m.art, 'motor', [m.art], true).then((q) => { if (s.motor === m) this.#loop(s, q); }).catch(() => {}); } else this.#loop(s, e); }
  }
  #loop(s, e) { s.src?.stop(); s.src = this.ac.createBufferSource(); s.src.buffer = e.buf; s.src.loop = true; s.src.connect(s.gain); s.src.start(); }
  release(s) { if (s.motor) s.motor.slot = null; s.motor = null; ease(s.gain.gain, 0, this.ac, .035); s.free = this.ac.currentTime + .2; s.off = true; }
  /** je Bild: Rangliste (10/s), Regler, Doppler */
  tick(dt, L, muted) {
    if (!this.ready || !this.list.size && !this.slots.length) return; const { ac } = this;
    for (const m of this.list) { const [ref, max] = REACH[m.art]; let d = 0; if (m.p) d = Math.hypot(m.p.x - L.x, m.p.y - L.y, m.p.z - L.z); if (m.p && dt > 0 && dt < .2 && m.d0 != null) { const v = (d - m.d0) / dt; m.vr += ((Math.abs(v) < 130 ? v : 0) - (m.vr || 0)) * Math.min(1, dt * 7); } m.d0 = d; m.d = d; const x = d / max; m.level = !(x < 1) ? 0 : ref / (ref + Math.max(0, d - ref)) * (1 - x * x) * m.vol; }
    this.t += dt; if (this.t > .1 || dt === 0) { this.t = 0; const A = [...this.list].filter((m) => m.level > .004).sort((a, b) => b.level * (b.slot ? 1.4 : 1) - a.level * (a.slot ? 1.4 : 1)).slice(0, this.max), keep = new Set(A); for (const s of this.slots) if (s.motor && !keep.has(s.motor)) this.release(s); for (const m of A) if (!m.slot) { let s = this.slots.find((q) => !q.motor && q.free < ac.currentTime); if (!s && this.slots.length < this.max) s = this.#slot(); if (s) this.#give(m, s); } }
    for (const s of this.slots) { const m = s.motor; if (!m) { if (s.off && s.free < ac.currentTime) { s.off = false; if (s.node) s.node.port.postMessage({}); else { s.src?.stop(); s.src = null; } } continue; }
      const dop = m.p ? Math.max(.7, Math.min(1.4, 343 / (343 + m.vr))) : 1; if (s.node) { s.rpm.value = m.rpm; s.load.value = m.load; s.dop.value = dop; } else if (s.src) { const M = MOTOREN[m.art], u = M.u0 + (M.u1 - M.u0) * m.rpm; s.src.playbackRate.setTargetAtTime(u / (M.u0 + (M.u1 - M.u0) * .35) * dop, ac.currentTime, .06); }
      ease(s.gain.gain, muted ? 0 : m.level * (s.node ? .5 : .4 + .3 * m.load), ac, .05); const a = L.pan(m.p, m.d); s.pan.pan.setTargetAtTime(a.pan, ac.currentTime, .05); s.lp.frequency.setTargetAtTime(Math.max(420, 17000 * Math.exp(-m.d / (REACH[m.art][1] * .3)) * (a.back ? .62 : 1)), ac.currentTime, .08); }
  }
}
