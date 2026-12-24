// „Bolle ist sauer": Polizeihauptmeister Bolle fährt dem Spieler nach, wenn er sich vor seinen Augen danebenbenimmt. Hält man an, gibt es eine Strafe mit Gespräch. Nie Gewalt, nie Rammen.
import { wrap, clamp } from './traffic-net.js';
import * as T from './traffic-texte.js';
const { aus } = T, euro = (n) => n.toFixed(2).replace('.', ',').replace(',00', '');
const STRAFE = { tempo: 20, unfall: 15, rot: 10, fussgaenger: 20, polizei: 25, klau: 30, waffe: 50 };
/** Wer in der Stadt schießt */
const WAFFE = {
  start: ['Pistole weg! Hier wird höchstens mit Konfetti geschossen!', 'Hier spricht Bolle! Wer war das? Ach, du warst das!', 'Stehen bleiben! Ich hab vor Schreck den Kaffee auf der Hose!'],
  lauf: ['Steck das Ding weg, ich hab Kartoffelsalat im Auto!', 'Wegrennen macht es nicht leiser!', 'Das ist Wittenberg und nicht der Wilde Westen!'],
  grund: ['Du ballerst in MEINER Stadt? Hier hat der letzte große Knall 1517 stattgefunden, und der war aus Papier!', 'Eine Pistole. In Wittenberg. Mein Dackel liegt seit zehn Minuten unterm Sofa!', 'Schießen ist hier nur zu Silvester erlaubt. Und selbst da guck ich böse.'],
  post: ['Post von Bolle: {n} Euro. Für den Krach. Und für die Hose.', 'Bolle hat die Hülsen aufgesammelt und gezählt. {n} Euro.'],
};
export class Bolle {
  constructor(v) {
    this.v = v; this.ctx = v.ctx; this.anger = 0; this.active = false; this.c = null; this.grund = null; this.summe = 0; this.ruhe = 0; const B = this.ctx.bus;
    B.on('vehicle:crash', ({ v: a, other: b, force }) => { const p = this.ctx.player?.vehicle; if (!p || v.riding || a !== p && b !== p || force < 2.4) return; const o = a === p ? b : a; if (!o) return; const c = v.carOf(o); this.report(c?.kind === 'polizei' ? 'polizei' : 'unfall', c?.kind === 'polizei' ? 1.1 : clamp(force * .13, .35, .9)); });
    B.on('waffe:schuss', () => this.geschossen(.35)); B.on('waffe:treffer', (e) => { if (e.art === 'ped') this.geschossen(1.1); else if (e.art === 'auto' && v.carOf(e.v)?.kind === 'polizei') this.geschossen(1.3); });
    B.on('ped:hit', (e) => { if (e.player && !v.riding) this.report('fussgaenger', .9); }); B.on('minigame:start', () => { this.anruf = 0; this.stop(); }); B.on('player:teleport', () => { this.anruf = 0; if (this.active && this.phase !== 'gespraech') this.stop(); });
  }
  /** Sieht eine Streife den Spieler? -> Car | null */
  zeuge() { const p = this.ctx.player.pos; let b = null, m = 140; for (const c of this.v.cars) { if (c.kind !== 'polizei' || c.off) continue; const d = Math.hypot(c.F.x - p.x, c.F.z - p.z); if (d < m && (d < 45 || this.frei(c, p, d))) { m = d; b = c; } } return b; }
  frei(c, p, d) { const V = this.v.V.set(c.F.x, c.F.y + 1.4, c.F.z), D = this.v.D.set((p.x - c.F.x) / d, (p.y + 1 - c.F.y - 1.4) / d, (p.z - c.F.z) / d), r = this.ctx.world.raycast(V, D, d - 3, { noTerrain: true }); return !r || r.kind === 'vehicle' || r.dist > d - 5; }
  /** Vergehen melden; zählt nur, wenn Bolle es sieht */
  report(grund, gewicht = .5) { if (this.ruhe > 0 || this.ctx.minigames?.active || this.ctx.story?.active && this.ctx.story.ohnePolizei) return; const z = this.active ? this.c : this.zeuge(); if (!z) return; this.anger = Math.min(1.5, this.anger + gewicht); this.summe += (STRAFE[grund] ?? 25) * (this.summe ? .35 : 1); if (!this.grund || (STRAFE[grund] ?? 0) > (STRAFE[this.grund] ?? 0)) this.grund = grund; if (!this.active) { if (this.anger >= 1) this.start(z); else if (this.anger > .35 && (this.wt ?? 0) < this.ctx.time.now) { this.wt = this.ctx.time.now + 12; this.v.rede(z, 'Na, na! Ich seh dich!', 2.6); this.v.ton(z, .4); } } }
  /** Schüsse hört man weit: Sieht es keine Streife, ruft jemand an, und Bolle kommt nach ein paar Sekunden */
  geschossen(g) { const { minigames, story } = this.ctx; if (this.v.riding || minigames?.active || story?.active) return; this.report('waffe', g); if (this.active) return; this.notruf = Math.min(2, (this.notruf ?? 0) + g); if (this.notruf >= 1 && !(this.anruf > 0)) { this.anruf = 4 + Math.random() * 3; this.rufgrund = 'waffe'; } }
  gerufen(dt) {
    this.notruf = Math.max(0, (this.notruf ?? 0) - dt * .04); if (!(this.anruf > 0)) return; const { minigames, story, player } = this.ctx, V = this.v, N = V.net, p = player.vehicle?.pos ?? player.pos; if ((this.suchT = (this.suchT ?? 0) - dt) <= 0) { this.suchT = .3; this.anfahrt(p); }
    if ((this.anruf -= dt) > 0) return; if (minigames?.active || story?.active || V.riding || !this.notruf) { this.nah = null; return; } this.anruf = .6; if (this.ruhe > 0) return; // noch mal versuchen, bis eine gute Anfahrt gefunden ist
    const B = this.nah, S = B?.S; let c = B?.c; if (!B || B.w > (this.grenze ??= 320)) { this.grenze = (this.grenze ?? 320) + 50; return; } this.nah = null; if (c) { if (c.off || c.fest || c.v.removed || c.mode !== 'rail') return; } else { const d = Math.hypot(S.x - p.x, S.z - p.z); if (d < 60 || d > 230 || !V.sim.free(N.lane(S.d, S.k), S.s, 5) || !V.verdeckt(S.x, this.ctx.world.height(S.x, S.z) + 1.1, S.z, 60)) return; c = V.bauen('polizei'); if (!c) return; V.stellen(c, S.d, S.k, S.s); }
    this.anruf = this.notruf = 0; this.grenze = null; const g = this.grund = this.rufgrund ?? 'waffe'; this.summe += this.summe ? 0 : STRAFE[g]; this.anger = 1.2; this.start(c); this.fern = -4 - B.w / 9; // er fängt weit weg an: erst mal herkommen lassen, sonst gilt schon das als entwischt
  }
  /** Bis er kommt, je Mal eine mögliche Anfahrt messen und die kürzeste merken: Luftlinie täuscht, denn gewendet wird nicht */
  anfahrt(p) {
    const V = this.v, N = V.net, q = N.nearest(p.x, p.z, 300); if (!q) return; if (this.nah && Math.hypot(this.nah.x - p.x, this.nah.z - p.z) > 60) this.nah = null; const L = V.cars.filter((c) => c.kind === 'polizei' && !c.off && !c.fest && c.mode === 'rail' && Math.hypot(c.F.x - p.x, c.F.z - p.z) < 170), c = L.length && Math.random() < .4 ? L[Math.random() * L.length | 0] : null, S = c ? null : V.stelle(p, 200, 5, false, false); if (!c && !S) return;
    const r = N.route(c ? V.letzte(c) : S.d, q.d); if (!r) return; let w = c ? -40 : 0; for (const d of r) w += N.edge(d).len; if (!this.nah || w < this.nah.w) this.nah = { w, c, S, x: p.x, z: p.z };
  }
  /** Der Streifenwagen selbst ist weg: Sieht es keine zweite Streife, ruft jemand an wie bei Schüssen */
  geklaut() { this.ruhe = 0; this.report('klau', 1.2); if (!this.active) { this.notruf = 2; this.anruf = 4; this.rufgrund = 'klau'; } }
  start(c) {
    this.active = true; this.c = c; this.phase = 'jagd'; this.t = this.rt = 0; this.spur = null; this.fern = 0; this.still = 0; c.fest = true; c.siren = true; c.stop = false; c.hold = null; c.v.showDriver = true; const { ui, audio, bus } = this.ctx; const w = this.grund === 'waffe'; this.anruf = this.notruf = 0; ui.banner?.({ de: 'Bolle ist sauer' }, { de: w ? 'Stehen bleiben und Pistole weg' : 'Rechts ranfahren und anhalten' }, { ms: 3000 }); ui.subtitle?.('Bolle', aus(w ? WAFFE.start : T.BOLLE_START), 3600); this.heulen(true); bus.emit('police:start', { grund: this.grund }); this.wort = 9;
  }
  /** Einzige Sirene des Streifenwagens: an in der Verfolgung, aus beim Anhalten (das Blaulicht läuft über c.siren weiter) */
  heulen(an) { if (an === !!this.sirene) return; if (an) this.sirene = this.ctx.audio.play('siren', { pos: this.c.v.pos, vol: .6, loop: true }); else { this.sirene.stop?.(); this.sirene = null; } }
  /** Der Spieler haut beim Anhalten wieder ab */
  weiter(c) { this.phase = 'jagd'; c.stop = c.warn = false; c.jagd = c.mode === 'phys'; this.still = 0; this.summe += 5; this.heulen(true); }
  /** Verfolgung ohne Strafe beenden */
  stop() { if (this.active) this.schluss('abbruch'); this.anger = 0; }
  schluss(art, n = 0) { const c = this.c; this.active = false; this.phase = null; this.c = null; this.anger = 0; this.grund = null; this.summe = 0; this.ruhe = 12; this.heulen(false); this.ctx.ui.vignette?.('bolle', null); this.ctx.ui.marker?.('bolle', null); if (c && !c.off) { c.siren = false; c.jagd = false; c.stop = false; c.fest = false; c.route = null; c.warn = false; c.v.showDriver = true; c.limit = 0; } if (this.mann && !this.mann.tot) { this.mann.fest = false; this.mann.weg = this.mann.t + 3; } this.mann = null; this.ctx.bus.emit('police:end', { art, n }); }
  verloren(c) { if (c === this.c) { this.c = null; if (this.active) this.schluss('abbruch'); } }
  update(dt) {
    if (this.ruhe > 0) this.ruhe -= dt; const { player } = this.ctx; if (!player?.pos) return; if (!this.active) { this.anger = Math.max(0, this.anger - dt * .025); if (this.anger === 0) { this.summe = 0; this.grund = null; } this.gerufen(dt); if (this.active) return; if ((this.pt = (this.pt ?? 0) - dt) <= 0) { this.pt = .2; this.beobachten(); } return; }
    const c = this.c; if (!c || c.off || c.v.removed) return this.schluss('abbruch'); this.t += dt; this.sirene?.setPos?.(c.v.pos); const p = player.vehicle?.pos ?? player.pos, d = Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z), sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); this.ctx.ui.vignette?.('bolle', { color: Math.sin(this.t * 9) > 0 ? '#2f6bff' : '#ff3b2f', strength: this.phase === 'jagd' ? .16 * clamp(1 - (d - 20) / 90, .15, 1) : 0 }); if (this.phase !== 'jagd') return this.kontrolle(dt, d);
    if ((this.pt = (this.pt ?? 0) - dt) <= 0) { this.pt = .2; this.beobachten(); this.ctx.ui.marker?.('bolle', { x: c.v.pos.x, y: c.v.pos.y + 2.4, z: c.v.pos.z, label: { de: 'Bolle' }, icon: 'auto', color: '#3f7bff', minor: true }); }
    if ((this.wort -= dt) < 0 && d < 60) { this.wort = 9 + Math.random() * 5; this.ctx.ui.subtitle?.('Bolle (Megafon)', aus(this.grund === 'waffe' ? WAFFE.lauf : T.BOLLE_LAUF), 3200); }
    // Annäherung: weit weg über das Straßennetz, nah mit eigener Lenkung
    if (c.mode === 'rail') { if (d < 42 && Math.abs(c.v.pos.y - p.y) < 3) { this.v.loesen(c); c.jagd = true; } else if ((this.qt = (this.qt ?? 0) - dt) <= 0 && (this.qt = .5, this.querhin(c, p, d))) { /* ab hier über die Gassen */ } else if ((this.rt = (this.rt ?? 0) - dt) <= 0) { this.rt = 2.2; this.v.goto(c, p.x, p.z); } } else if (d > (this.spur ? 260 : 85) || this.klemmt > 3) { this.klemmt = 0; c.jagd = false; this.spur = null; if (this.v.verdeckt(c.v.pos.x, c.v.pos.y + 1, c.v.pos.z, 30) || d > 110) { const q = this.v.net.nearest(c.v.pos.x, c.v.pos.z, 90); if (q && this.v.sim.free(this.v.net.lane(q.d, 0), q.s, c.l)) { this.v.sim.lift(c); this.v.stellen(c, q.d, 0, Math.min(q.s, this.v.net.lane(q.d, 0).len), 8); this.rt = 0; } } }
    this.still = sp < 1.6 && d < 24 ? this.still + dt : 0; if (this.still > .9) { this.phase = 'halt'; this.ht = 0; c.jagd = false; this.heulen(false); c.stop = true; /* auch in freier Physik, sonst rollt der Wagen ohne Bolle weiter */ return; }
    this.fern = this.spur ? 0 : d > 190 || d > 120 && !this.frei(c, p, d) ? this.fern + dt : Math.max(0, this.fern - dt * .5); if (this.fern > 9 || this.t > 95) this.entkommen();
  }
  /** Tempo, rote Ampel */
  beobachten() {
    const { player, world, roads, time } = this.ctx, v = player.vehicle; if (!v || this.v.riding || !['car', 'truck', 'bus', 'moto', 'bike'].includes(v.kind)) return; const s = Math.abs(v.speed ?? 0), q = world.roads.nearest(v.pos.x, v.pos.z, 14, (e) => e.c <= 6); if (!q) return; if (s > 27.5 && (q.edge.v ?? 50) <= 60) { if (time.now > (this.nt ?? 0)) { this.nt = time.now + 6; this.report('tempo', 1.05); } }
    if (roads?.signal && s > 7) { const vor = Math.abs(wrap(q.heading - v.heading)) < 1.2, n = vor ? q.edge.b : q.edge.a, r = vor ? q.edge.len - q.s : q.s; if (r < 7 && this.rn !== n) { this.rn = n; if (roads.signal(n, q.edge.i) === 'red') this.report('rot', .5); } else if (r > 25) this.rn = null; }
  }
  /** Pistole in der Fußgängerzone: Dorthin führt keine Fahrspur, also fährt er das letzte Stück über die Gassen. true = unterwegs */
  querhin(c, p, d) {
    if (this.grund !== 'waffe' || this.ctx.player.vehicle || d > 190) return false; const q = this.v.net.nearest(p.x, p.z, 300); if (q && q.dist < 34) return false; const R = this.ctx.world.roads, F = c.v.pos, W = R.path(F.x, F.z, p.x, p.z, 'foot'); if (!W || W.some(({ e }) => e.w < 3.4)) return false; const l = R.route(F.x, F.z, p.x, p.z, 'foot'); let n = 0; for (let i = 1; i < l.length; i++) n += Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z); if (n > 320) return false;
    this.spur = l; this.si = 1; this.klemmt = 0; this.v.loesen(c); c.jagd = true; return true;
  }
  entkommen() { const n = Math.round(Math.min(this.summe, 60) * .6), post = this.grund === 'waffe' ? WAFFE.post : T.BOLLE_POST; const { ui, save } = this.ctx; ui.subtitle?.('Bolle', aus(T.BOLLE_AUF), 3600); setTimeout(() => { const m = Math.min(n, save.money ?? 0); save.addMoney(-m, { de: 'Post von Bolle' }); ui.toast?.({ de: aus(post).replace('{n}', euro(n)) }, { icon: 'auto' }); }, 5000); this.schluss('entkommen', n); }
  /** Lenkung in der Nähe: dranbleiben, nie auffahren */
  jagen(c, dt, tu) {
    const { player } = this.ctx, z = player.vehicle ?? player, p = z.pos, v = c.v, h = v.heading, vs = Math.hypot(z.vel?.x ?? 0, z.vel?.z ?? 0), dx = p.x + (z.vel?.x ?? 0) * .35 - v.pos.x, dz = p.z + (z.vel?.z ?? 0) * .35 - v.pos.z, d = Math.hypot(p.x - v.pos.x, p.z - v.pos.z), lr = dx * Math.cos(h) - dz * Math.sin(h), lf = -dx * Math.sin(h) - dz * Math.cos(h); if (this.phase !== 'jagd') { tu(0, 1, 0); return; } if (this.spur) return this.spuren(c, dt, tu, d);
    if (c.revT > 0) { c.revT -= dt; tu(-.8, 0, -Math.sign(lr || 1)); return; } const soll = d < 9 ? Math.max(0, vs - 2) : Math.min(vs + clamp((d - 10) * .5, 0, 9), 31), e = soll - v.speed; let st = lf < 0 ? Math.sign(lr || 1) : clamp(Math.atan2(2 * c.wb * lr, dx * dx + dz * dz) * 2.1, -1, 1); // Wand voraus: ausweichen
    if ((this.wt2 = (this.wt2 ?? 0) - dt) < 0) { this.wt2 = .15; this.weich = 0; const V = this.v.V, D = this.v.D, r = 6 + v.speed * .5, test = (a) => { V.set(v.pos.x, v.pos.y + .7, v.pos.z); D.set(-Math.sin(h - a), 0, -Math.cos(h - a)); const q = this.ctx.world.raycast(V, D, r, { noTerrain: true }); return q && q.kind !== 'vehicle' ? q.dist : r; }, m = test(0); if (m < r - .1) this.weich = test(.5) > test(-.5) ? 1 : -1; } if (this.weich) st = clamp(st + this.weich * .8, -1, 1);
    tu(e > 0 ? clamp(e * .35 + .1, 0, 1) : 0, e < -1 ? clamp(-e * .2, 0, 1) : d < 8 && vs < 1 ? 1 : 0, st); if (e > 2 && Math.abs(v.speed) < .5) { if ((c.stuckT += dt) > 1.1) { c.stuckT = 0; c.revT = 1.1; this.klemmt = (this.klemmt ?? 0) + 1; } } else c.stuckT = 0;
  }
  /** den Gassen nach, Punkt für Punkt */
  spuren(c, dt, tu, d) {
    const L = this.spur, v = c.v, h = v.heading; while (this.si < L.length && Math.hypot(L[this.si].x - v.pos.x, L[this.si].z - v.pos.z) < 6) this.si++; if (this.si >= L.length || d < 20) { this.spur = null; return; } const z = L[this.si], dx = z.x - v.pos.x, dz = z.z - v.pos.z, lr = dx * Math.cos(h) - dz * Math.sin(h), lf = -dx * Math.sin(h) - dz * Math.cos(h);
    if (c.revT > 0) { c.revT -= dt; tu(-.8, 0, -Math.sign(lr || 1)); return; } const w = Math.abs(Math.atan2(lr, lf)), e = (w > .6 ? 4 : clamp(3 + lf * .35, 4, 11)) - v.speed; tu(e > 0 ? clamp(e * .35 + .1, 0, 1) : 0, e < -1 ? clamp(-e * .2, 0, 1) : 0, lf < 0 ? Math.sign(lr || 1) : clamp(Math.atan2(2 * c.wb * lr, dx * dx + dz * dz) * 2.1, -1, 1));
    if (e > 2 && Math.abs(v.speed) < .5) { if ((c.stuckT += dt) > 1.1) { c.stuckT = 0; c.revT = 1.3; this.klemmt = (this.klemmt ?? 0) + 1; } } else c.stuckT = 0;
  }
  /** Bolle steigt aus, kommt herüber, redet */
  kontrolle(dt, d) {
    const c = this.c, v = c.v, { player } = this.ctx; if (this.phase === 'halt') { this.ht += dt; const sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); if (sp > 4) { return this.weiter(c); } if (this.ht > .5 && Math.abs(v.speed) < .4) this.aussteigen(); else if (this.ht > 4) this.aussteigen(); return; }
    if (this.phase === 'kommt') { const p = player.vehicle?.pos ?? player.pos, m = this.mann, sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); if (!m || m.tot) { this.gespraech(); return; } this.ht += dt; if (sp > 5) { this.v.leute.weg(m); this.mann = null; v.showDriver = true; return this.weiter(c); } const r = (player.vehicle?.dims.w ?? .6) / 2 + .9; m.ziel = m.ziel && { x: p.x, z: p.z }; m.nah = r; if (this.ht > 7 || Math.hypot(m.x - p.x, m.z - p.z) < r + .5) { m.ziel = null; m.p.setSpeed?.(0); m.ht = Math.atan2(-(p.x - m.x), -(p.z - m.z)); this.gespraech(); } } void d;
  }
  aussteigen() { const c = this.c, v = c.v, s = Math.sin(v.heading), k = Math.cos(v.heading), a = -(v.dims.w / 2 + .7), p = this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; v.showDriver = false; c.warn = true; this.ctx.audio.play('door', { pos: v.pos, vol: .5 }); this.mann = this.v.leute.add({ x: v.pos.x + k * a, z: v.pos.z - s * a, y: v.pos.y, h: v.heading, outfit: 'polizei', seed: 66, wie: { age: 58, height: 1.78 }, weg: 1e9, fest: true, weicht: true, v: 2, ziel: { x: p.x, z: p.z }, nah: 1.8 }); this.phase = 'kommt'; this.ht = 0; }
  async gespraech() {
    if (this.phase === 'gespraech') return; this.phase = 'gespraech'; const { ui, player, save, bus } = this.ctx, g = this.grund ?? 'tempo', n = Math.round(clamp(this.summe, 10, g === 'waffe' ? 120 : 60)), c = this.c; player.lock?.('bolle'); try {
      const A = aus(T.BOLLE_AUSREDE), i = await ui.dialog?.({ name: 'Bolle', text: `${aus(g === 'waffe' ? WAFFE.grund : T.BOLLE_GRUND[g] ?? T.BOLLE_GRUND.tempo)} Macht ${n} Euro.`, options: [`Zahlen (${n} €)`, A.frage, 'Reumütig gucken'] }); let z = n, w = g === 'waffe' ? 'Quittung ist die Fettspur. Und das Ding bleibt im Holster!' : 'Quittung ist die Fettspur. Gute Fahrt, und langsam!'; if (i === 1) { if (Math.random() < .5) { z = Math.round(n / 2); w = A.gut; } else { z = n + 5; w = A.schlecht + ' Fünf Euro Kreativzuschlag.'; } } else if (i === 2) { z = Math.max(5, Math.round(n * .8)); w = 'Den Blick kenn ich von meinem Dackel. Na gut, ein bisschen weniger.'; }
      if ((save.money ?? 0) < z) { w = 'Mehr hast du nicht? Dann hilfst du nächste Woche beim Revierputz. Sag ich jetzt so.'; z = save.money ?? 0; } save.addMoney(-z, { de: 'Strafe von Bolle' }); this.mann?.p.play?.('point', { once: true }); await ui.subtitle?.('Bolle', w, 3400); bus.emit('police:fine', { n: z, grund: g }); this.schluss('strafe', z);
    } finally { player.unlock?.('bolle'); if (this.active) this.schluss('strafe'); } if (this.mannWeg) this.mannWeg(); void c;
  }
}
