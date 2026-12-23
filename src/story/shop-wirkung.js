// Wirkungen aus dem Laden: laufen auf Spielzeit ab und stehen als Balken unten im Bild. Dazu der zusätzliche Schub getunter Fahrzeuge.
// new Wirkung(ctx, laden): an(art, dauer, wert), hat(art) -> Wert|0, rest(art), nimm(art) (verbraucht), update(dt)
const { sqrt, random, sin, cos, hypot, max } = Math;
const SCHILD = { tempo: ['Schnelle Füße', 'schuh', '#d9a441'], sprung: ['Sprungkraft', 'stern', '#d9a441'], schutz: ['Ein Rempler frei', 'keks', '#f3ead6'], lohn: ['Mehr Lohn', 'muenze', '#d9a441'], trinkgeld: ['Mehr Trinkgeld', 'muenze', '#7fb09a'], kuckuck: ['Kuckuck', 'ton', '#f3ead6'], schub: ['Super Plus Plus', 'auto', '#b5392b'], lupe: ['Lesebrille', 'brief', '#d9a441'] }, IC = { keks: 'herz' };
export class Wirkung {
  constructor(ctx, laden) { this.ctx = ctx; this.laden = laden; this.l = new Map(); this.kuck = 3; ctx.bus.on('player:jump', () => { this.hopp = 2; }); }
  an(art, dauer, wert = 1, extra) { this.l.set(art, { t: dauer, dauer, wert, ...extra }); this.zeig(art); }
  hat(art) { return this.l.get(art)?.wert ?? 0; } rest(art) { return this.l.get(art)?.t ?? 0; }
  nimm(art) { if (!this.l.has(art)) return false; this.aus(art); return true; }
  aus(art) { this.l.delete(art); this.ctx.ui.stat?.('laden:' + art, null); }
  zeig(art) { const w = this.l.get(art), s = SCHILD[art]; if (w && s) this.ctx.ui.stat?.('laden:' + art, { label: { de: s[0] }, icon: IC[s[1]] ?? s[1], value: Math.ceil(w.t / w.dauer * 40) / 40, color: s[2] }); }
  update(dt) {
    const { player: p, world, audio } = this.ctx; if (this.ctx.minigames?.active) { if (this.l.size && !this.stumm) { this.stumm = true; for (const a of this.l.keys()) this.ctx.ui.stat?.('laden:' + a, null); } return; } this.stumm = false;
    for (const [art, w] of this.l) { w.t -= dt; if (w.t <= 0) { this.aus(art); if (art === 'tempo') this.ctx.ui.toast({ de: 'Das Lutherbrötchen ist durch. Du bist wieder so schnell wie alle.' }, { icon: 'schuh' }); } else if ((w.z = (w.z ?? 0) - dt) <= 0) { w.z = .5; this.zeig(art); } }
    const t = this.l.get('tempo'), v = p?.vel; if (t && p.mode === 'foot' && !p.locked && v) { const s = hypot(v.x, v.z); if (s > 1) { const k = (t.wert - 1) * dt, x = p.pos.x + v.x * k, z = p.pos.z + v.z * k, c = world.collideCircle(x, z, .34, p.pos.y, 1.75, .5), g = world.ground(c.x, c.z, p.pos.y + .3, .5); if (Math.abs(g.y - p.pos.y) < .6) { const dx = c.x - p.pos.x, dz = c.z - p.pos.z; p.pos.x = c.x; p.pos.z = c.z; if (p.object3d) { p.object3d.position.x += dx; p.object3d.position.z += dz; } } p.person?.setSpeed?.(s * t.wert); } }
    if (this.hopp > 0) { this.hopp--; const w = this.l.get('sprung'); if (w && v && v.y > 2.5) { v.y = max(v.y, 5.75 * sqrt(w.wert)); this.hopp = 0; audio?.play?.('boing', { vol: .3 }); } }
    if (this.l.has('kuckuck') && (this.kuck -= dt) <= 0) { this.kuck = 5 + random() * 5; const a = random() * 6.283; audio?.play?.('kuckuck', { pos: { x: p.pos.x + cos(a) * 14, y: p.pos.y + 6, z: p.pos.z + sin(a) * 14 }, vol: .8 }); }
    const fz = p?.vehicle; if (fz && !this.ctx.traffic?.riding && fz.vel) { const s = this.l.get('schub'), n = (fz.stufe ?? 0) * .85 + (s && s.v === fz ? s.wert : 0); if (n > 0 && (fz.controls?.throttle ?? 0) > .1 && fz.kind !== 'plane' && fz.kind !== 'heli') { const am = fz.kind === 'boat' ? fz.water !== 0 : (fz.wheelsOnGround ?? 1) > 0, u = hypot(fz.vel.x, fz.vel.z), grenze = (fz.def?.phys?.vmax ?? 90) / 3.6 * (1.05 + .07 * (fz.stufe ?? 0) + (s ? .12 : 0)); if (am && u < grenze) { fz.vel.x -= sin(fz.heading) * n * dt; fz.vel.z -= cos(fz.heading) * n * dt; } } }
  }
}
