// Auswege: Manche Höfe und Dachmulden der Altstadt haben kein Tor. Wer vom Dach oder mit dem Fallschirm hineinfällt, käme nie wieder heraus.
// Die Suche tastet sich von der Figur aus vor, mit allem, was sie kann (gehen, klettern, über Mauern steigen, fallen, schwimmen), verteilt auf viele Bilder. Geht es nirgends weiter, bietet F den Weg durchs Treppenhaus an.
//   zu      {n (Zellen), felder} solange die Figur eingeschlossen ist, sonst null
//   frei(x, y, z) -> true/false    dieselbe Prüfung in einem Rutsch (für Tests und für die Wahl der Straße)
const Z = .45, WEIT = 60, MAX = 9000, JE = 40, STUFE = .55, KANTE = 2.5, MAUER = 2.15, DICK = 3, key = (i, j) => (i + 512) * 1024 + j + 512; // m je Feld, m bis „draußen“, Felder, Felder je Bild, Schrittstufe, Klimmzug, übersteigbare Mauer, Mauerdicke in Feldern
const RAUS = [{ de: 'Frau Krüger aus dem Erdgeschoss hat dich durchgelassen. Schuhe abtreten nicht vergessen.' }, { de: 'Ein Herr im Bademantel zeigt stumm auf die Haustür. Mehr Worte braucht es nicht.' }, { de: 'Durch die Waschküche, am Fahrradkeller vorbei, und schon stehst du auf der Straße.' }, { de: '„Sind Sie der Klempner?“ Du sagst einfach Ja und gehst vorne raus.' }];
const NAH = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export class Hof {
  constructor(ctx, player) {
    this.ctx = ctx; this.pl = player; this.zu = null; this.such = null; this.t = 5; this.seit = 0; this.x = this.z = 1e9; this.geht = false;
    const neu = () => { this.zu = this.such = null; this.t = Math.min(this.t, .6); this.x = 1e9; this.seit = 0; }; ctx.bus.on('player:teleport', neu); ctx.bus.on('player:land', (e) => { if (e.chute || e.height > 2) neu(); }); ctx.bus.on('player:enter', () => { neu(); player.prompt('hof', null); }); // im Auto läuft update() nicht, das Schild bliebe sonst beim Fahren stehen
  }

  update(dt) {
    const { interact, minigames, story, input } = this.ctx, P = this.pl, p = P.pos; if (this.geht) return;
    if (!P.free || P.mode !== 'foot' || !P.grounded || P.platform || P.tumble || P.climb || P.seat || minigames?.active) { P.prompt('hof', null); return; }
    if (this.ctx.schule?.drinnen /* auch in den offenen Räumen oben, die keine Innenform haben */ || this.ctx.innen?.stock?.(p.x, p.y + 1, p.z)) { this.zu = this.such = null; this.x = 1e9; P.prompt('hof', null); return; } // in einem begehbaren Haus sind Geschosse und geschlossene Räume kein Gefängnis, und die Suche sieht nur eine Höhe je Feld
    if (this.zu) {
      if (!this.zu.felder.has(key(Math.round((p.x - this.zu.x) / Z), Math.round((p.z - this.zu.z) / Z)))) { if ((this.zu.fort = (this.zu.fort ?? 0) + dt) > 1) { this.zu = null; this.t = .5; this.x = 1e9; } } else this.zu.fort = 0;
      this.seit += dt; const k = !interact?.cur?.use && !P.near ? 'use' : !interact?.cur?.talk ? 'talk' : null, an = this.zu && k && this.seit > (story?.active ? 15 : .5); // die Geschichte sperrt manchmal absichtlich ein: dort erst nach einer Weile
      P.prompt('hof', !an ? null : p.y - this.ctx.world.height(p.x, p.z) > 3 ? { de: 'Durchs Dachfenster nach unten' } : { de: 'Durchs Treppenhaus auf die Straße' }, k ?? 'use'); if (an && input.pressed(k)) { input.eat(k); this.raus(); } return; // ein Aufruf je Bild, sonst baut die Oberfläche das Schild jedes Mal neu auf
    }
    P.prompt('hof', null); if (this.such) { const r = this.weiter(this.such, JE); if (r !== null) { const s = this.such; this.such = null; this.t = 6; if (!r) { this.zu = { felder: s.felder, n: s.n, x: s.x, z: s.z }; this.seit = 0; } } return; }
    if ((this.t -= dt) > 0) return; this.t = 6; if (Math.hypot(p.x - this.x, p.z - this.z) < 14) return; this.x = p.x; this.z = p.z; const e = this.ctx.world.roads?.nearest?.(p.x, p.z, 8, strasse); if (e && e.dist < e.edge.w / 2) return; this.such = this.start(p.x, p.y, p.z); // auf der Straße ist man nie gefangen
  }

  start(x, y, z) { const s = { x, z, n: 0, felder: new Set([key(0, 0)]), eimer: [[{ i: 0, j: 0, y, w: 0 }]], hoch: 0 }; return s; }
  /** je Aufruf n Felder, die äußersten zuerst. -> true (kommt hinaus), false (eingeschlossen), null (sucht noch) */
  weiter(s, n) {
    const { world } = this.ctx; for (; n > 0; n--) {
      while (s.hoch >= 0 && !s.eimer[s.hoch]?.length) s.hoch--; if (s.hoch < 0) return false; if (s.hoch >= WEIT || s.n > MAX) return true; const c = s.eimer[s.hoch].pop(); s.n++;
      for (const [a, b] of NAH) {
        const i = c.i + a, j = c.j + b, k = key(i, j); if (s.felder.has(k)) continue; const x = s.x + i * Z, z = s.z + j * Z, r = this.feld(world, x, z, c); if (r === null) continue; if (r === true) return true;
        s.felder.add(k); const d = Math.hypot(i, j) * Z | 0; (s.eimer[d] ??= []).push({ i, j, ...r }); if (d > s.hoch) s.hoch = d;
      }
    } return null;
  }
  /** kommt man vom Feld c nach (x, z)? -> {y, w (Felder in einer Mauer)}, true (Wasser oder Haustür: Ausweg), null (nein) */
  feld(w, x, z, c) {
    if (w.gruben?.length && w.inGrube(x, z)) for (const q of w.near(x, z, .35)) if (q.kind === 'tuer' && Math.abs(q.y0 - c.y) < 1) return true; // Tür eines begehbaren Hauses, auch auf Dach und Terrasse: Sie geht von selbst auf
    const g = w.ground(x, z, c.y, STUFE).y; if (w.waterDepth(x, z) > 1.1 && g < c.y + STUFE && w.waterLevel(x, z) > g + 1) return true;
    if (g > c.y - .7) { if (!w.collideCircle(x, z, .3, g + .02, 1.78, .5).hit) return { y: g, w: 0 }; } // gehen
    else if (!w.collideCircle(x, z, .3, c.y, 1.78, MAUER).hit && !w.collideCircle(x, z, .3, g + .02, 1.78, .5).hit) return { y: g, w: 0 }; // fallen
    const o = w.ground(x, z, c.y + KANTE, 0).y; if (o > c.y + STUFE && !w.collideCircle(x, z, .22, o + .04, 1.5, .35).hit) return { y: o, w: 0 }; // hochziehen
    return c.w < DICK && !w.collideCircle(x, z, .3, c.y, 1.78, MAUER).hit ? { y: c.y, w: c.w + 1 } : null; // über eine Mauer
  }
  frei(x, y, z) { const s = this.start(x, y, z); let r = null; while (r === null) r = this.weiter(s, 1000); return r; }

  /** nächste Stelle an einer Straße, von der man wirklich wegkommt */
  strasse(x, z) {
    const { world } = this.ctx, P = this.pl, weg = new Set(); for (let k = 0; k < 14; k++) { const q = world.roads?.nearest?.(x, z, 260, (e) => strasse(e) && !weg.has(e)); if (!q) break; weg.add(q.edge); const y = world.height(q.x, q.z), o = P._freeSpot(q.x, q.z, y); if (Math.hypot(o.x - q.x, o.z - q.z) < 12 && this.frei(o.x, world.ground(o.x, o.z, y + .3).y, o.z)) return { x: o.x, z: o.z, h: q.heading }; } return null;
  }
  async raus() {
    const { ui, audio } = this.ctx, P = this.pl, o = this.strasse(P.pos.x, P.pos.z); if (!o) { this.zu = null; return; } this.geht = true; P.prompt('hof', null); P.lock('hof');
    try { audio.play('door', { pos: P.pos, vol: .6 }); await ui.fade(true, 260); P.unlock('hof'); P.teleport(o.x, o.z, o.h); audio.play('door', { pos: P.pos, vol: .5, rate: .9 }); await ui.fade(false, 320); ui.toast(RAUS[Math.random() * RAUS.length | 0]); } finally { P.unlock('hof'); this.geht = false; this.zu = null; this.t = 6; }
  }
}
/** Fahrbahnen und Gassen, keine Trampelpfade, Brücken oder Unterführungen */
function strasse(e) { return e.c > 0 && e.c <= 7 && !e.br && !e.tu; }
