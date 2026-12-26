// Fahndung Stufe 2 bis 4 (mehr Wagen, Sperren, SEK) führt traffic-fahndung.js (this.f); hier steht Stufe 1 und alles, was beide brauchen.
// „Bolle ist sauer": Polizeihauptmeister Bolle fährt dem Spieler nach, wenn er sich vor seinen Augen danebenbenimmt. Hält man an, gibt es eine Strafe mit Gespräch. Bolle selbst rammt (in Stufe 1) und schießt nie.
// Man kann ihn mit der Pistole umlegen (traffic-leute.js faellt): Die Verfolgung ist aus, sein Wagen bleibt mit Blaulicht stehen, nach einer Weile kommt die nächste Streife. Drei Treffer in den Wagen: Der bleibt liegen, und er kommt zu Fuß.
import { wrap, clamp } from './traffic-net.js';
import * as T from './traffic-texte.js';
import { Wege } from '../story/story-wege.js';
import { Fahndung } from './traffic-fahndung.js';
const { aus } = T;
const STRAFE = { tempo: 20, unfall: 15, rot: 10, fussgaenger: 20, polizei: 25, klau: 30, einbruch: 20, waffe: 50 };
/** Wer in der Stadt schießt */
const WAFFE = {
  start: ['Pistole weg! Hier wird höchstens mit Konfetti geschossen!', 'Hier spricht Bolle! Wer war das? Ach, du warst das!', 'Stehen bleiben! Ich hab vor Schreck den Kaffee auf der Hose!'],
  lauf: ['Steck das Ding weg, ich hab Kartoffelsalat im Auto!', 'Wegrennen macht es nicht leiser!', 'Das ist Wittenberg und nicht der Wilde Westen!'],
  grund: ['Du ballerst in MEINER Stadt? Hier hat der letzte große Knall 1517 stattgefunden, und der war aus Papier!', 'Eine Pistole. In Wittenberg. Mein Dackel liegt seit zehn Minuten unterm Sofa!', 'Schießen ist hier nur zu Silvester erlaubt. Und selbst da guck ich böse.'],
  liegt: ['Der Polizist liegt. Verstärkung ist schon unterwegs.', 'Bolle liegt flach. Lange hast du nicht, die Nächsten kommen gleich.', 'Umgekippt. Jetzt hat die Wache wirklich schlechte Laune.'],
  platt: ['Mein Auto! Na warte, dann eben zu Fuß!', 'Der Wagen ist hin. Ich komm rüber!'],
};
export class Bolle {
  constructor(v) {
    this.v = v; this.ctx = v.ctx; this.anger = 0; this.active = false; this.c = null; this.grund = null; this.summe = 0; this.ruhe = 0; this.f = new Fahndung(this); const B = this.ctx.bus;
    B.on('vehicle:crash', ({ v: a, other: b, force }) => { const p = this.ctx.player?.vehicle; if (!p || v.riding || a !== p && b !== p || b?.gast /* Rempler unter Freunden */ || force < 2.4) return; const o = a === p ? b : a; if (!o) return; this.f.stoss(o, force); const c = v.carOf(o); this.report(c?.kind === 'polizei' ? 'polizei' : 'unfall', c?.kind === 'polizei' ? 1.1 : clamp(force * .13, .35, .9)); });
    B.on('waffe:schuss', () => { this.f.schuss(); this.geschossen(this.ctx.waffe?.art?.laerm < 15 ? .07 : .35); /* den Sauger hört man kaum */ }); B.on('waffe:knall', (e) => this.f.knallt(e)); B.on('waffe:treffer', (e) => { if (e.art === 'polizist') { this.f.treffer(1.3); this.umgefallen(e.ped); } else if (e.art === 'ped') { this.f.treffer(.8); this.geschossen(1.1); } else if (e.art === 'auto' && (v.carOf(e.v)?.kind === 'polizei' || v.carOf(e.v)?.fe)) { this.f.schuss(); this.geschossen(1.3); this.platt(v.carOf(e.v)); } });
    B.on('ped:hit', (e) => { if (e.player && !v.riding) e.tot ? (this.f.tat(.6), this.geschossen(1.1, 'fussgaenger')) /* liegt: wie bei Schüssen */ : this.report('fussgaenger', .9); }); B.on('minigame:start', () => { this.anruf = 0; this.stop(); }); B.on('player:teleport', ({ x, z } = {}) => { if (this.phase === 'gespraech') return; const L = this.f.L; if (this.f.hart && Math.hypot(x - L.x, z - L.z) < 90) return; /* nur eine Tür: Die draußen warten */ this.anruf = 0; if (this.active) this.stop(); });
  }
  /** Sieht eine Streife den Spieler? -> Car | null */
  zeuge() { const p = this.ctx.player.pos; let b = null, m = 140; for (const c of this.v.cars) { if (c.kind !== 'polizei' || c.off || c.leer) continue; const d = Math.hypot(c.F.x - p.x, c.F.z - p.z); if (d < m && (d < 45 || this.frei(c, p, d))) { m = d; b = c; } } return b; }
  frei(c, p, d) { const V = this.v.V.set(c.F.x, c.F.y + 1.4, c.F.z), D = this.v.D.set((p.x - c.F.x) / d, (p.y + 1 - c.F.y - 1.4) / d, (p.z - c.F.z) / d), r = this.ctx.world.raycast(V, D, d - 3, { noTerrain: true }); return !r || r.kind === 'vehicle' || r.dist > d - 5; }
  /** Vergehen melden; zählt nur, wenn Bolle es sieht */
  report(grund, gewicht = .5) { if (this.ruhe > 0 || this.ctx.minigames?.active || this.ctx.story?.active && this.ctx.story.ohnePolizei) return; const z = this.active ? this.c : this.zeuge(); if (!z) return; this.anger = Math.min(1.5, this.anger + gewicht); this.summe += (STRAFE[grund] ?? 25) * (this.summe ? .35 : 1); if (!this.grund || (STRAFE[grund] ?? 0) > (STRAFE[this.grund] ?? 0)) this.grund = grund; if (!this.active) { if (this.anger >= 1) this.start(z); else if (this.anger > .35 && (this.wt ?? 0) < this.ctx.time.now) { this.wt = this.ctx.time.now + 12; this.v.rede(z, 'Na, na! Ich seh dich!', 2.6); this.v.ton(z, .4); } } }
  /** Schüsse hört man weit: Sieht es keine Streife, ruft jemand an, und Bolle kommt nach ein paar Sekunden */
  geschossen(g, grund = 'waffe') { const { minigames, story } = this.ctx; if (this.v.riding || minigames?.active || story?.active) return; this.report(grund, g); if (this.active) return; this.notruf = Math.min(2, (this.notruf ?? 0) + g); if (this.notruf >= 1 && !(this.anruf > 0)) { this.anruf = 4 + Math.random() * 3; this.rufgrund = grund; } }
  gerufen(dt) {
    this.notruf = Math.max(0, (this.notruf ?? 0) - dt * .04); if (!(this.anruf > 0)) return; const { minigames, story, player } = this.ctx, V = this.v, N = V.net, p = player.vehicle?.pos ?? player.pos; if ((this.suchT = (this.suchT ?? 0) - dt) <= 0) { this.suchT = .3; this.anfahrt(p); }
    if ((this.anruf -= dt) > 0) return; if (minigames?.active || story?.active || V.riding || !this.notruf) { this.nah = null; return; } this.anruf = .6; if (this.ruhe > 0) return; // noch mal versuchen, bis eine gute Anfahrt gefunden ist
    const B = this.nah, S = B?.S; let c = B?.c; if (!B || B.w > (this.grenze ??= 320)) { this.grenze = (this.grenze ?? 320) + 50; return; } this.nah = null; if (c) { if (c.off || c.fest || c.v.removed || c.mode !== 'rail') return; } else { const d = Math.hypot(S.x - p.x, S.z - p.z); if (d < 60 || d > 230 || !V.sim.free(N.lane(S.d, S.k), S.s, 5) || !V.verdeckt(S.x, this.ctx.world.height(S.x, S.z) + 1.1, S.z, 60)) return; c = V.bauen('polizei'); if (!c) return; V.stellen(c, S.d, S.k, S.s); }
    this.anruf = this.notruf = 0; this.grenze = null; const g = this.grund = this.rufgrund ?? 'waffe'; this.summe += this.summe ? 0 : STRAFE[g]; this.anger = 1.2; this.start(c); this.fern = this.f.fort = -4 - B.w / 9; // er fängt weit weg an: erst mal herkommen lassen, sonst gilt schon das als entwischt
  }
  /** Bis er kommt, je Mal eine mögliche Anfahrt messen und die kürzeste merken: Luftlinie täuscht, denn gewendet wird nicht */
  anfahrt(p) {
    const V = this.v, N = V.net, q = N.nearest(p.x, p.z, 300); if (!q) return; if (this.nah && Math.hypot(this.nah.x - p.x, this.nah.z - p.z) > 60) this.nah = null; const L = V.cars.filter((c) => c.kind === 'polizei' && !c.off && !c.fest && c.mode === 'rail' && Math.hypot(c.F.x - p.x, c.F.z - p.z) < 170), c = L.length && Math.random() < .4 ? L[Math.random() * L.length | 0] : null, S = c ? null : V.stelle(p, 200, 5, false, false); if (!c && !S) return;
    const r = N.route(c ? V.letzte(c) : S.d, q.d); if (!r) return; let w = c ? -40 : 0; for (const d of r) w += N.edge(d).len; if (!this.nah || w < this.nah.w) this.nah = { w, c, S, x: p.x, z: p.z };
  }
  /** Der Streifenwagen selbst ist weg: Sieht es keine zweite Streife, ruft jemand an wie bei Schüssen */
  geklaut() { this.ruhe = 0; this.f.tat(.5); this.report('klau', 1.2); if (!this.active) { this.notruf = 2; this.anruf = 4; this.rufgrund = 'klau'; } }
  /** Ein Polizist liegt: Verfolgung aus, der Wagen bleibt stehen, Verstärkung braucht eine Weile */
  umgefallen(f) {
    const c = this.c, seiner = f === this.mann; if (seiner && this.f.hart && this.f.ersatz(c)) { this.mann = null; this.f.liegt(c); this.ctx.ui.toast?.({ de: 'Einer liegt. Der Nächste hat schon das Lenkrad in der Hand.' }, { icon: 'auto' }); return; } if (seiner) { this.mann = null; this.schluss('getroffen'); if (c && !c.off) { c.leer = c.fest = c.stop = c.siren = true; c.v.showDriver = false; (this.leere ??= []).push(c); } }
    if (this.active) return; const { ui, minigames, story } = this.ctx; if (minigames?.active || story?.active) return; this.ruhe = 0; this.notruf = 2; this.anruf = 14 + Math.random() * 6; this.rufgrund = 'waffe'; this.grund = null; this.summe = 80; this.anger = 1; ui.toast?.({ de: aus(WAFFE.liegt) }, { icon: 'auto', ms: 4500 });
  }
  /** Löcher im Streifenwagen: Nach dem dritten fährt er nicht mehr weiter */
  platt(c) { if (!c || c.leer || c.platt || (c.loch = (c.loch ?? 0) + 1) < 3 || !this.active || c !== this.c && !c.fe) return; if (this.f.hart && (c !== this.c || this.phase === 'jagd') && (c !== this.c || this.f.ersatz(c))) { c.platt = true; this.f.tat(.4); this.f.liegt(c); return; } if (c !== this.c || this.phase !== 'jagd') return; c.platt = true; this.phase = 'lauf'; this.ht = this.steh = 0; c.jagd = false; c.stop = true; c.hold = null; this.ctx.ui.subtitle?.('Bolle', aus(WAFFE.platt), 3200); }
  /** Verlassene Streifenwagen fahren erst wieder, wenn es niemand sieht */
  leeren() { const p = this.ctx.player.pos; this.leere = this.leere.filter((c) => { if (c.off || c.v.removed) return false; if (Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z) < 130 || !this.v.verdeckt(c.v.pos.x, c.v.pos.y + 1, c.v.pos.z, 90)) return true; c.leer = c.platt = c.fest = c.stop = c.siren = c.warn = false; c.loch = 0; c.v.showDriver = true; return false; }); }
  /** Jemand hat etwas Kleines gemeldet (Garage aufgebrochen): Bolle kommt nach sek Sekunden vorbei, gibt aber früher auf als sonst. true = er hat es gehört */
  gemeldet(grund, sek = 7) { const { minigames, story } = this.ctx; if (this.active || this.anruf > 0 || this.v.riding || minigames?.active || story?.active) return false; this.ruhe = 0; this.report(grund, .5); if (!this.active) { this.notruf = 2; this.anruf = sek; this.rufgrund = grund; } this.locker = true; return true; }
  start(c) {
    this.active = true; this.locker &&= this.grund === 'einbruch'; /* kam etwas Schlimmeres dazu, gilt die Nachsicht nicht */ this.c = c; this.phase = 'jagd'; this.t = this.rt = 0; this.fuss = null; this.fern = 0; this.still = 0; c.fest = true; c.siren = true; c.stop = false; c.hold = null; c.v.showDriver = true; const { ui, audio, bus } = this.ctx; const w = this.grund === 'waffe'; this.anruf = this.notruf = 0; const viele = this.f.beginn(c); if (!viele) ui.banner?.({ de: 'Bolle ist sauer' }, { de: w ? `Stehen bleiben und ${this.f.grob() ? 'das Ding' : 'Pistole'} weg` : 'Rechts ranfahren und anhalten' }, { ms: 3000 }); if (!viele) ui.subtitle?.('Bolle', w ? this.f.spruch(WAFFE.start) : aus(this.grund === 'einbruch' ? T.BOLLE_EINBRUCH : T.BOLLE_START), 3600); this.heulen(true); bus.emit('police:start', { grund: this.grund }); this.wort = 9;
  }
  /** Einzige Sirene des Streifenwagens: an in der Verfolgung, aus beim Anhalten (das Blaulicht läuft über c.siren weiter) */
  heulen(an) { if (an === !!this.sirene) return; if (an) this.sirene = this.ctx.audio.play('siren', { pos: this.c.v.pos, vol: .6, loop: true }); else { this.sirene.stop?.(); this.sirene = null; } }
  /** Der Spieler haut beim Anhalten wieder ab */
  weiter(c) { if (c.platt) return this.f.hart ? this.f.zurueck() : this.entkommen(); this.phase = 'jagd'; this.fuss = null; c.stop = c.warn = false; c.jagd = c.mode === 'phys'; this.still = 0; this.summe += 5; this.heulen(true); this.f.tat(this.f.hart ? .1 : this.locker ? 0 : .35); }
  /** Verfolgung ohne Strafe beenden */
  stop() { if (this.active) this.schluss('abbruch'); this.anger = 0; }
  schluss(art, n = 0) { const c = this.c, stufe = this.f.stufe; this.f.ende(art); this.active = false; this.phase = null; this.c = null; this.anger = 0; this.grund = null; this.summe = 0; this.locker = false; this.ruhe = 12; this.heulen(false); this.ctx.ui.vignette?.('bolle', null); this.ctx.ui.marker?.('bolle', null); if (c && !c.off) { c.siren = false; c.jagd = false; c.stop = false; c.fest = false; c.route = null; c.warn = false; c.v.showDriver = true; c.limit = 0; } if (this.mann && !this.mann.tot) { this.mann.fest = false; this.mann.weg = this.mann.t + 3; } this.mann = null; this.ctx.bus.emit('police:end', { art, n, stufe }); }
  verloren(c) { if (c === this.c) { if (this.active && this.f.hart && this.phase !== 'gespraech' && this.f.ersatz(c)) { this.f.lass(c, false); if (this.mann && !this.mann.tot) { this.mann.fest = false; this.mann.weg = this.mann.t + 3; } this.mann = null; return; } this.c = null; if (this.active) this.schluss('abbruch'); } else if (c.fe) this.f.lass(c, false); }
  update(dt) {
    if (this.ruhe > 0) this.ruhe -= dt; const { player } = this.ctx; if (!player?.pos) return; this.haus = this.active && !player.vehicle && this.ctx.innen?.stock?.(player.pos.x, player.pos.y + 1, player.pos.z) ? (this.haus || 0) + dt : 0; this.f.update(dt); if (this.leere?.length && (this.lt = (this.lt ?? 0) - dt) <= 0) { this.lt = 1; this.leeren(); } if (!this.active) { this.anger = Math.max(0, this.anger - dt * .025); if (this.anger === 0) { this.summe = 0; this.grund = null; } this.gerufen(dt); if (this.active) return; if ((this.pt = (this.pt ?? 0) - dt) <= 0) { this.pt = .2; this.beobachten(); } return; }
    const c = this.c; if (!c || c.off || c.v.removed) return this.schluss('abbruch'); this.t += dt; this.sirene?.setPos?.(c.v.pos); const p = player.vehicle?.pos ?? player.pos, d = Math.hypot(c.v.pos.x - p.x, c.v.pos.z - p.z), sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); this.ctx.ui.vignette?.('bolle', { color: Math.sin(this.t * 9) > 0 ? '#2f6bff' : '#ff3b2f', strength: this.phase === 'jagd' ? .16 * clamp(1 - (d - 20) / 90, .15, 1) : 0 }); if (this.haus > 0) { if (this.phase !== 'gespraech' && this.draussen(dt, c, player.pos)) return; } else if (this.wartet) this.heraus(); if (this.phase !== 'jagd') return this.kontrolle(dt, d);
    if ((this.pt = (this.pt ?? 0) - dt) <= 0) { this.pt = .2; this.beobachten(); this.ctx.ui.marker?.('bolle', { x: c.v.pos.x, y: c.v.pos.y + 2.4, z: c.v.pos.z, label: { de: c.kind === 'transporter' ? 'SEK' : 'Bolle' }, icon: 'auto', color: '#3f7bff', minor: true }); }
    if (this.f.hart) return this.f.fassen(dt, sp);
    if ((this.wort -= dt) < 0 && d < 60) { this.wort = 9 + Math.random() * 5; this.ctx.ui.subtitle?.('Bolle (Megafon)', this.grund === 'waffe' ? this.f.spruch(WAFFE.lauf, .6) : aus(T.BOLLE_LAUF), 3200); }
    // Annäherung: weit weg über das Straßennetz, nah mit eigener Lenkung
    if (c.mode === 'rail') { if (d < 42 && Math.abs(c.v.pos.y - p.y) < 3) { this.v.loesen(c); c.jagd = true; } else if ((this.qt = (this.qt ?? 0) - dt) <= 0 && (this.qt = .5, this.absitzen(c, p, d, sp))) return; /* ab hier zu Fuß */ else if ((this.rt = (this.rt ?? 0) - dt) <= 0) { this.rt = 2.2; this.v.goto(c, p.x, p.z); } } else if (d > 85 || this.klemmt > 3) { this.klemmt = 0; c.jagd = false; if (this.v.verdeckt(c.v.pos.x, c.v.pos.y + 1, c.v.pos.z, 30) || d > 110) { const q = this.v.net.nearest(c.v.pos.x, c.v.pos.z, 90); if (q && this.v.sim.free(this.v.net.lane(q.d, 0), q.s, c.l)) { this.v.sim.lift(c); this.v.stellen(c, q.d, 0, Math.min(q.s, this.v.net.lane(q.d, 0).len), 8); this.rt = 0; } } }
    this.still = sp < 1.6 && d < 24 && !this.haus ? this.still + dt : 0; if (this.still > .9) { this.phase = 'halt'; this.ht = 0; c.jagd = false; this.heulen(false); c.stop = true; /* auch in freier Physik, sonst rollt der Wagen ohne Bolle weiter */ return; }
    this.fern = d > 190 || d > 120 && !this.frei(c, p, d) ? this.fern + dt : Math.max(0, this.fern - dt * .5); if (this.fern > (this.locker ? 5 : 9) || this.t > (this.locker ? 60 : 95)) this.entkommen();
  }
  /** Er kommt wieder heraus: Der Läufer rennt weiter, von da, wo er gewartet hat */
  heraus() { this.wartet = false; const m = this.mann; if (!m || m.tot || !this.active || this.phase === 'jagd' || this.phase === 'gespraech') return; this.phase = 'lauf'; m.nah = .2; this.takt = this.stau = this.durch = this.fern = this.ht = 0; this.rest = this.naechst = 1e9; this.wort = 1.5; this.mx = m.x; this.mz = m.z; this.gi = 1; this.gasse = this.fussweg(m, this.ctx.player.pos); }
  /** Der Spieler ist im Schulhaus: hinein geht niemand. Wer schon rennt, stellt sich vor die Tür; Kleinkram gibt Bolle nach einer Weile auf, die Fahndung sucht und lässt Stern um Stern nach. -> true: dieses Bild ist erledigt */
  draussen(dt, c, p) {
    const F = this.f, m = this.mann; if (this.phase === 'jagd') { if (F.hart || this.haus < 14) return false; this.ctx.ui.subtitle?.('Bolle', aus(T.FAHNDUNG.haus), 3600); this.schluss('entkommen'); return true; }
    if (!m) { if (F.hart) F.zurueck(); else this.weiter(c); return true; } if (m.tot) return false;
    const q = this.ctx.world.vorTuer(p.x, p.z, m), D = q ? Math.hypot(m.x - q.x, m.z - q.z) : 0; m.t0 = 0; if (!this.wartet) { this.wartet = true; m.ziel = q && D > 2.2 && D < 60 ? { x: q.x, z: q.z } : null; m.nah = 1.2; m.v = 3.4; m.weicht = true; if (!m.ziel) m.p.setSpeed?.(0); this.ctx.ui.subtitle?.('Bolle', aus(T.FAHNDUNG.haus), 3600); }
    if (!m.ziel && q) m.ht = Math.atan2(-(p.x - m.x), -(p.z - m.z)); if (this.haus > 16) { this.wartet = false; if (F.hart) F.zurueck(); else this.schluss('entkommen'); } return true;
  }
  /** Tempo, rote Ampel */
  beobachten() {
    const { player, world, roads, time } = this.ctx, v = player.vehicle; if (!v || this.v.riding || !['car', 'truck', 'bus', 'moto', 'bike'].includes(v.kind)) return; const s = Math.abs(v.speed ?? 0), q = world.roads.nearest(v.pos.x, v.pos.z, 14, (e) => e.c <= 6); if (!q) return; if (s > 27.5 && (q.edge.v ?? 50) <= 60) { if (time.now > (this.nt ?? 0)) { this.nt = time.now + 6; this.report('tempo', 1.05); } }
    if (roads?.signal && s > 7) { const vor = Math.abs(wrap(q.heading - v.heading)) < 1.2, n = vor ? q.edge.b : q.edge.a, r = vor ? q.edge.len - q.s : q.s; if (r < 7 && this.rn !== n) { this.rn = n; if (roads.signal(n, q.edge.i) === 'red') this.report('rot', .5); } else if (r > 25) this.rn = null; }
  }
  /** Weg zu Fuß, n = Länge. Meidet Durchgänge, die in Wahrheit zugebaut sind (wie in der Geschichte, dazu dünne Mauern wie das aufgemalte Tor am Beyerhof) */
  fussweg(a, p) {
    const W = this.wege ??= new Wege(this.ctx); let l; for (let k = 0; k < 6; k++) { l = W.route(a, p, 'foot') ?? [{ x: a.x, z: a.z }, { x: p.x, z: p.z }]; const m = this.mauer(l), q = m && this.ctx.world.roads.nearest(m.x, m.z, 12, (e) => (e.c > 0 || e.sw) && !W.zu(e)); if (!q) break; W.gut.foot.set(q.edge.i, 9); q.edge.zuBei ??= [m.x, m.z]; }
    l.n = 0; for (let i = 1; i < l.length; i++) l.n += Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z); return l;
  }
  /** Stelle, an der etwas Festes quer über den ganzen Weg steht, oder null */
  mauer(l) {
    const w = this.ctx.world, V = this.v.V, D = this.v.D; for (let i = 2; i < l.length - 1; i++) { const a = l[i - 1], b = l[i], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), y = w.height(a.x, a.z) + 1.3; if (d < .3) continue; let m = null;
      for (const s of [0, 1.1, -1.1]) { V.set(a.x - dz / d * s, y, a.z + dx / d * s); D.set(dx / d, (w.height(b.x, b.z) + 1.3 - y) / d, dz / d); const r = w.raycast(V, D, d, { noTerrain: true }); if (!r || r.dist > d || ['vehicle', 'person', 'tisch'].includes(r.kind)) { m = null; break; } m ??= { x: a.x + dx / d * r.dist, z: a.z + dz / d * r.dist }; } if (m) return m; } return null;
  }
  /** Fußgängerzone, zu der keine Fahrspur führt: Er fährt so nah heran, wie es geht, hält am Rand und rennt das letzte Stück. Zu Fuß passt er auch durch schmale Gassen. sp = Tempo des Spielers. true = er hält */
  absitzen(c, p, d, sp) {
    this.steh = Math.abs(c.v.speed) < .4 ? (this.steh ?? 0) + .5 : 0; const los = () => { this.phase = 'lauf'; this.ht = this.steh = 0; c.stop = true; c.hold = null; return true; }; if (this.steh > 5 && d < 130 && sp < 2) return los(); /* steckt im Stau: auch dann zu Fuß, selbst zu einem Wagen */ if (this.ctx.player.vehicle || d > 260) return false; const q = this.v.net.nearest(p.x, p.z, 300); if (q && q.dist < 34) return false; const { n } = this.fussweg(c.v.pos, p), b = this.fuss ?? 1e9; this.fuss = Math.min(b, n);
    if (n > 900 || n > 120 && n < b + 5 && this.t < 16) return false; /* kommt er noch näher heran, fährt er weiter */ return los();
  }
  /** Bolle rennt zum Spieler: den Fußwegen nach, das letzte Stück geradewegs */
  laufen(dt) {
    const { player, ui } = this.ctx, F = this.f, c = this.c, w = player.vehicle, p = F.suche ? F.L : w?.pos ?? player.pos, u = w?.vel ?? player.vel, sp = Math.hypot(u.x, u.z); this.ht += dt; let m = this.mann;
    if (!m) { if (Math.abs(c.v.speed) > .4 && this.ht < 4) return; this.heulen(false); this.aussteigen(); this.phase = 'lauf'; if (!(m = this.mann)) return this.entkommen(); m.nah = .2; this.takt = this.stau = this.durch = this.fern = 0; this.rest = this.naechst = 1e9; this.wort = 1.5; this.mx = m.x; this.mz = m.z; this.gi = 1; this.abkuerzen(m, this.gasse = this.fussweg(m, p)); }
    const D = Math.hypot(m.x - p.x, m.z - p.z), halt = () => { m.ziel = null; m.p.setSpeed?.(0); }; if (m.tot) return this.schluss('abbruch'); if (w && sp > 5) { halt(); m.fest = false; m.weg = m.t + 3; this.mann = null; c.v.showDriver = true; this.t = this.fern = 0; return this.weiter(c); }
    m.v = F.tempo(D, dt); if (F.suche) { if (D < 3) halt(); } else if (D < (w?.dims.w ?? .6) / 2 + 1.5 && (sp < 4.6 || F.hart && !w)) { halt(); m.ht = Math.atan2(-(p.x - m.x), -(p.z - m.z)); this.gespraech(); return; }
    this.naechst = Math.min(this.naechst, D); this.fern = D > this.naechst + 40 ? this.fern + dt : 0; if (this.fern > 5 || this.ht > 85) { halt(); return F.hart ? F.zurueck() : this.entkommen(); } if (this.durch > 0 && (this.durch -= dt) <= 0) m.weicht = true;
    if ((this.wort -= dt) < 0 && D < 45) { this.wort = 9 + Math.random() * 5; ui.subtitle?.('Bolle', this.grund === 'waffe' ? this.f.spruch(WAFFE.lauf, .6) : aus(T.BOLLE_LAUF), 3200); }
    if ((this.takt -= dt) <= 0) {
      this.takt = .25; ui.marker?.('bolle', { x: m.x, y: m.y + 2.2, z: m.z, label: { de: 'Bolle' }, icon: 'person', color: '#3f7bff', minor: true }); let g = this.gasse; const e = g[g.length - 1]; if (Math.hypot(e.x - p.x, e.z - p.z) > 9) { g = this.gasse = this.fussweg(m, p); this.gi = 1; }
      this.direkt = D < 32 && this.sichtlinie(m, p, D); let n = this.direkt ? D : Math.hypot(g[this.gi].x - m.x, g[this.gi].z - m.z); if (!this.direkt) for (let i = this.gi + 1; i < g.length; i++) n += Math.hypot(g[i].x - g[i - 1].x, g[i].z - g[i - 1].z);
      if (n < this.rest - .5 || n > this.rest + 12 || sp > 2 && Math.hypot(m.x - this.mx, m.z - this.mz) > .6) { this.rest = n; this.stau = 0; } else if ((this.stau += .25) > 2.5) this.befreien(m, g, p); this.mx = m.x; this.mz = m.z;
    }
    const g = this.gasse; while (this.gi < g.length - 1 && Math.hypot(g[this.gi].x - m.x, g[this.gi].z - m.z) < 1.6) this.gi++; const z = this.direkt || this.gi >= g.length - 1 ? p : g[this.gi]; if (!F.suche || D > 3) m.ziel = { x: z.x, z: z.z }; m.t0 = 0; m.ut = Math.min(m.ut ?? 0, .07); // im Lauf öfter nach vorn schauen
  }
  sichtlinie(m, p, d) { const V = this.v.V.set(m.x, m.y + .9, m.z), D = this.v.D.set((p.x - m.x) / d, (p.y - m.y) / d, (p.z - m.z) / d), r = this.ctx.world.raycast(V, D, d, { noTerrain: true }); return !r || r.dist > d - .8; }
  /** an eine freie Stelle des Wegs setzen, wenn weder hier noch dort jemand hinsieht */
  setzen(m, x, z) { const W = this.ctx.world, y = W.ground(x, z, W.height(x, z) + .6, .6).y; if (W.waterLevel(x, z) != null || W.collideCircle(x, z, .35, y + .1, 1.5, .5).hit || !this.v.verdeckt(m.x, m.y + 1, m.z, 12) || !this.v.verdeckt(x, y + 1, z, 25)) return false; m.x = x; m.z = z; m.y = m.yt = y; this.rest = 1e9; this.stau = 0; return true; }
  /** Was niemand sieht, muss er nicht laufen: entlang des Wegs so weit vor, dass noch gut 55 m bleiben */
  abkuerzen(m, g) { let n = 0; for (let i = g.length - 1; i > 0; i--) { const a = g[i], b = g[i - 1], l = Math.hypot(a.x - b.x, a.z - b.z); for (let s = 0; s < l; s += 4) if (n + s > 55 && n + s < g.n - 6 && this.setzen(m, a.x + (b.x - a.x) * s / l, a.z + (b.z - a.z) * s / l)) { this.gi = i; return; } n += l; } }
  /** Er kommt nicht weiter: neuer Weg, dann ungesehen ein Stück vor, zuletzt geradewegs durch die Enge */
  befreien(m, g, p) {
    if (this.stau < 3) { this.gasse = this.fussweg(m, p); this.gi = 1; m.seite = 0; return; } const z = this.direkt ? p : g[this.gi], l = Math.hypot(z.x - m.x, z.z - m.z) || 1; for (const s of [6, 10, 15, 3]) { const k = Math.min(1, s / l); if (this.setzen(m, m.x + (z.x - m.x) * k, m.z + (z.z - m.z) * k)) return; }
    if (this.stau > 5) { m.weicht = false; m.um = 0; this.durch = 1.5; this.stau = 0; this.rest = 1e9; }
  }
  entkommen() { const { ui } = this.ctx, hart = this.f.hart; ui.subtitle?.('Bolle', aus(hart ? T.FAHNDUNG.entkommen : T.BOLLE_AUF), 3600); setTimeout(() => ui.toast?.({ de: aus(T.FAHNDUNG.post) }, { icon: 'auto' }), 5000); this.schluss('entkommen'); }
  /** Lenkung in der Nähe: dranbleiben, nie auffahren */
  jagen(c, dt, tu) {
    if (this.f.hart) { if (c.fe) this.f.lenke(c.fe, dt, tu); return; }
    const { player } = this.ctx, z = player.vehicle ?? player, p = z.pos, v = c.v, h = v.heading, vs = Math.hypot(z.vel?.x ?? 0, z.vel?.z ?? 0), dx = p.x + (z.vel?.x ?? 0) * .35 - v.pos.x, dz = p.z + (z.vel?.z ?? 0) * .35 - v.pos.z, d = Math.hypot(p.x - v.pos.x, p.z - v.pos.z), lr = dx * Math.cos(h) - dz * Math.sin(h), lf = -dx * Math.sin(h) - dz * Math.cos(h); if (this.phase !== 'jagd') { tu(0, 1, 0); return; }
    if (c.revT > 0) { c.revT -= dt; tu(-.8, 0, -Math.sign(lr || 1)); return; } const soll = d < 9 ? Math.max(0, vs - 2) : Math.min(vs + clamp((d - 10) * .5, 0, 9), 31), e = soll - v.speed; let st = lf < 0 ? Math.sign(lr || 1) : clamp(Math.atan2(2 * c.wb * lr, dx * dx + dz * dz) * 2.1, -1, 1); // Wand voraus: ausweichen
    if ((this.wt2 = (this.wt2 ?? 0) - dt) < 0) { this.wt2 = .15; this.weich = 0; const V = this.v.V, D = this.v.D, r = 6 + v.speed * .5, test = (a) => { V.set(v.pos.x, v.pos.y + .7, v.pos.z); D.set(-Math.sin(h - a), 0, -Math.cos(h - a)); const q = this.ctx.world.raycast(V, D, r, { noTerrain: true }); return q && q.kind !== 'vehicle' ? q.dist : r; }, m = test(0); if (m < r - .1) this.weich = test(.5) > test(-.5) ? 1 : -1; } if (this.weich) st = clamp(st + this.weich * .8, -1, 1);
    tu(e > 0 ? clamp(e * .35 + .1, 0, 1) : 0, e < -1 ? clamp(-e * .2, 0, 1) : d < 8 && vs < 1 ? 1 : 0, st); if (e > 2 && Math.abs(v.speed) < .5) { if ((c.stuckT += dt) > 1.1) { c.stuckT = 0; c.revT = 1.1; this.klemmt = (this.klemmt ?? 0) + 1; } } else c.stuckT = 0;
  }
  /** Bolle steigt aus, kommt herüber, redet */
  kontrolle(dt, d) {
    const c = this.c, v = c.v, { player } = this.ctx; if (this.phase === 'halt') { this.ht += dt; const sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); if (sp > 4) { return this.weiter(c); } if (this.ht > .5 && Math.abs(v.speed) < .4) this.aussteigen(); else if (this.ht > 4) this.aussteigen(); return; }
    if (this.phase === 'lauf') return this.laufen(dt); if (this.phase === 'kommt') { const p = player.vehicle?.pos ?? player.pos, m = this.mann, sp = Math.hypot(player.vehicle?.vel.x ?? player.vel.x, player.vehicle?.vel.z ?? player.vel.z); if (!m || m.tot) { this.gespraech(); return; } this.ht += dt; if (sp > 5) { this.v.leute.weg(m); this.mann = null; v.showDriver = true; return this.weiter(c); } const r = (player.vehicle?.dims.w ?? .6) / 2 + .9; m.ziel = m.ziel && { x: p.x, z: p.z }; m.nah = r; if (this.ht > 7 || Math.hypot(m.x - p.x, m.z - p.z) < r + .5) { m.ziel = null; m.p.setSpeed?.(0); m.ht = Math.atan2(-(p.x - m.x), -(p.z - m.z)); this.gespraech(); } } void d;
  }
  aussteigen() { const c = this.c, v = c.v, s = Math.sin(v.heading), k = Math.cos(v.heading), a = -(v.dims.w / 2 + .7), p = this.ctx.player.vehicle?.pos ?? this.ctx.player.pos; v.showDriver = false; c.warn = true; this.ctx.audio.play('door', { pos: v.pos, vol: .5 }); this.mann = this.v.leute.add({ x: v.pos.x + k * a, z: v.pos.z - s * a, y: v.pos.y, h: v.heading, outfit: 'polizei', seed: 66, wie: { age: 58, height: 1.78 }, weg: 1e9, fest: true, weicht: true, v: 2, ziel: { x: p.x, z: p.z }, nah: 1.8 }); this.phase = 'kommt'; this.ht = 0; }
  async gespraech() {
    if (this.phase === 'gespraech') return; if (this.f.stufe > 1) return this.f.festnahme(); this.phase = 'gespraech'; const { ui, player, save, bus } = this.ctx, g = this.grund ?? 'tempo', n = Math.round(clamp(this.summe, 10, g === 'waffe' ? 120 : 60)), c = this.c; player.lock?.('bolle'); try {
      const A = aus(T.BOLLE_AUSREDE), i = await ui.dialog?.({ name: 'Bolle', text: `${aus(g === 'waffe' ? T.GROB[this.f.grobId] ?? WAFFE.grund : T.BOLLE_GRUND[g] ?? T.BOLLE_GRUND.tempo)} Macht ${n} Euro.`, options: [`Zahlen (${n} €)`, A.frage, 'Reumütig gucken'] }); let z = n, w = g === 'waffe' ? 'Quittung ist die Fettspur. Und das Ding bleibt im Holster!' : 'Quittung ist die Fettspur. Gute Fahrt, und langsam!'; if (i === 1) { if (Math.random() < .5) { z = Math.round(n / 2); w = A.gut; } else { z = n + 5; w = A.schlecht + ' Fünf Euro Kreativzuschlag.'; } } else if (i === 2) { z = Math.max(5, Math.round(n * .8)); w = 'Den Blick kenn ich von meinem Dackel. Na gut, ein bisschen weniger.'; }
      if ((save.money ?? 0) < z) { w = 'Mehr hast du nicht? Dann hilfst du nächste Woche beim Revierputz. Sag ich jetzt so.'; z = save.money ?? 0; } save.addMoney(-z, { de: 'Strafe von Bolle' }); this.mann?.p.play?.('point', { once: true }); await ui.subtitle?.('Bolle', w, 3400); bus.emit('police:fine', { n: z, grund: g }); this.schluss('strafe', z);
    } finally { player.unlock?.('bolle'); if (this.active) this.schluss('strafe'); } if (this.mannWeg) this.mannWeg(); void c;
  }
}
