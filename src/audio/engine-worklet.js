// Wird als Text hinter engine-core.js gehängt und als Blob in den AudioWorklet geladen (siehe engines.js).
registerProcessor('elbside-motor', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 0, automationRate: 'k-rate' }, { name: 'load', defaultValue: 0, automationRate: 'k-rate' }, { name: 'dop', defaultValue: 1, minValue: .5, maxValue: 2, automationRate: 'k-rate' }]; }
  constructor(o) { super(); this.k = new MotorKern(sampleRate, 'car', 1); this.on = false; this.end = false; this.port.onmessage = ({ data: d }) => { if (d.end) this.end = true; else if (d.art) { this.k.set(d.art, d.seed ?? 1); this.k.rpm = d.rpm ?? 0; this.on = true; } else this.on = false; }; }
  process(_, [[o]], p) { if (this.end) return false; if (this.on && o) this.k.run(o, o.length, p.rpm[0], p.load[0], p.dop[0]); return true; }
});
