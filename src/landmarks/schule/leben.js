// Leben im Haus: Wer ist wann wo, es gongt, jemand sagt etwas durch, man kann sich setzen, in den Baum klettern, Taschenrechner suchen und die Katze streicheln. Der Schulbetrieb hängt nur an der Uhr des Spiels.
//   raeume.js ruft leben(ctx, b, schule) einmal, sobald die Räume ringsum stehen, danach update(dt) je Bild.
//   leben-plan.js Stundenplan · leben-wege.js Wege · leben-schar.js Schülerschar (eine Menge) · leben-rollen.js Hausmeister, Lehrkräfte, Katze, Krippenspiel · leben-baum.js Klettern und Rutschen · leben-dinge.js Stühle und Taschenrechner · leben-texte.js alle Sätze
// Auf- und abgebaut wird mit der Nähe: drinnen alles, draußen ist nichts zu sehen, ab 26 m (schule.nah) ist alles weg. Während Missionen, Minispielen und Filmen ruht das Haus, damit niemand durchs Bild läuft.
import { Y } from './plan.js';
import { phase, ferien } from './leben-plan.js';
import { Schar } from './leben-schar.js';
import { Rollen } from './leben-rollen.js';
import { Baumweg } from './leben-baum.js';
import { Stuhl, Rechner } from './leben-dinge.js';
import * as T from './leben-texte.js';

const wahl = (a) => a[Math.random() * a.length | 0];

class Leben {
  constructor(ctx, b, S) {
    this.ctx = ctx; this.b = b; this.S = S; this.schar = null; this.rollen = null; this.bau = null; this.takt = 0; this.f = null; this.h = null; this.e = -1; this.durch = 40 + Math.random() * 40; this.letzte = -1; this.fern = 0; this.zwang = null; /* für Prüfläufe: Ferien an oder aus */
    const darf = () => !this.ruhe() && !this.rutsche?.besetzt; this.rutsche = new Baumweg(ctx, b, S, darf); this.stuhl = new Stuhl(ctx, b, S, darf); this.rechner = new Rechner(ctx, b, S, darf); this.ziel = null;
    const L = this; ctx.interact.add({ get x() { return L.ziel?.X ?? 1e9; }, get z() { return L.ziel?.Z ?? 1e9; }, get y() { return L.ziel?.y ?? 0; }, r: 1.8, key: 'talk', label: () => ({ de: L.ziel?.art === 'katze' ? T.KATZE.tu : 'Ansprechen' }), enabled: () => darf() && !!L.ziel && !ctx.player.seat, action: () => L.rollen?.rede(L.ziel) });
    ctx.bus.on('player:teleport', () => { const p = ctx.player.pos; if (Math.hypot(p.x - b.x, p.z - b.z) > 70) this.abbau(); }); ctx.bus.on('schule:abgesessen', () => { this.f = null; });
  }
  /** Andere haben gerade die Bühne */
  ruhe() { const c = this.ctx; return !!(c.missionen?.lauf || c.story?.active || c.minigames?.active || c.ui.imFilm?.()); }
  aufbau() { const { ctx, b, S } = this; this.schar = new Schar(ctx, b, S); this.rollen = new Rollen(ctx, b, S, this.schar); this.rollen.rechner = () => this.rechner.zahl; this.bau = this.schar.bauen(); this.f = null; this.takt = 0; }
  abbau() { if (!this.schar) return; this.rollen.weg(); this.schar.weg(); this.schar = this.rollen = this.bau = null; this.ziel = null; this.f = null; this.e = -1; }

  update(dt) {
    const { ctx, b, S } = this, P = ctx.player, p = P?.pos; if (!p) return; const [px, pz] = b.l(p.x, p.z); this.rutsche.update(dt); if (!S.nah) { if (this.schar && (this.fern += dt) > 1.5) this.abbau(); return; } this.fern = 0; const ruhe = this.ruhe(); this.rechner.update(dt, px, p.y, pz, !ruhe); this.stuhl.update(dt, px, p.y, pz);
    if (ruhe) { this.abbau(); return; } if (!this.schar) { if (!S.drinnen) return; this.aufbau(); } if (this.bau) { if (this.bau.next().done) this.bau = null; return; }
    const oben = this.rutsche.besetzt; /* auf dem Ast bleibt die Klasse, wie sie ist */ if (S.drinnen && (this.takt -= dt) < 0) { this.takt = .3; this.planen(px, p.y, pz); } this.schar.c.object3d.visible = S.haus.gruppe.visible; this.schar.update(dt, px, p.y, pz); this.rollen.update(dt, px, p.y, pz);
    if ((this.zt = (this.zt ?? 0) - dt) < 0) { this.zt = .12; const n = S.drinnen && !oben && P.mode === 'foot' ? this.rollen.naechster(px, p.y, pz) : null; if (n) { const [X, Z] = b.w(n.x, n.z); n.X = X; n.Z = Z; n.y = p.y; } this.ziel = n; } if (S.drinnen) this.durchsage(dt);
  }
  planen(px, py, pz) {
    const { ctx, S } = this, h = ctx.sky?.hour ?? 12, fer = this.zwang ?? ferien(ctx), f = fer ? { art: h >= 8 && h < 22 ? 'ferien' : 'leer', nr: -1, bis: 24 } : phase(h), sprung = this.h != null && Math.abs(h - this.h) > .06; this.h = h; this.rollen.ferien = fer;
    let e = S.etage; if (S.raum?.typ === 'treppe' || e < 0) { e = this.e; for (let i = 0; i < 7; i++) if (Math.abs(py - Y[i]) < 1.2) e = i; } this.e = e; // auf der Treppe wechselt die Etage erst hinter dem Halbpodest
    if (!this.f || sprung) { this.schar.leere(); this.schar.f = f; this.f = f; } else if (this.f.art !== f.art || this.f.nr !== f.nr) { this.f = f; this.schar.wechsel(f); if (!fer && T.GONG[f.art] && h < 16.9) this.gong(f); }
    this.schar.planen(px, py, pz, e); this.rollen.planen(f, fer, e, px, py, pz);
  }
  gong(f) { const { ctx } = this; ctx.audio?.play?.('gong', { vol: .55, rate: 1.5 }); setTimeout(() => ctx.audio?.play?.('gong', { vol: .5, rate: 1.19 }), 620); ctx.bus.emit('schule:gong', { art: f.art }); const s = wahl(T.GONG[f.art]); if (s && !ctx.ui._sub) ctx.ui.toast({ de: s }); this.durch = Math.max(this.durch, 14); }
  durchsage(dt) { const { ctx } = this; if ((this.durch -= dt) > 0) return; const f = this.f?.art, l = f === 'ag' ? T.DURCHSAGE.ag.concat(T.DURCHSAGE.tag.slice(0, 5)) : f === 'abend' ? this.h > 20.5 ? T.DURCHSAGE.abend : null : f === 'unterricht' || f === 'pause' || f === 'mittag' ? T.DURCHSAGE.tag : null; if (!l) { this.durch = 30; return; } if (ctx.ui._sub || ctx.ui.isOpen?.() || ctx.player.locked || this.rutsche.besetzt) { this.durch = 6; return; } let i = Math.random() * l.length | 0; if (i === this.letzte) i = (i + 1) % l.length; this.letzte = i; this.durch = 75 + Math.random() * 70; ctx.audio?.play?.('chime', { vol: .5 }); setTimeout(() => { if (!this.ruhe() && this.S.drinnen) ctx.ui.subtitle({ de: 'Durchsage' }, { de: l[i] }, 5200, { voice: false }); }, 900); }
}
/** Aufruf aus raeume.js; ctx.schule.leben ist für Prüfläufe und andere Teile */
export function leben(ctx, b, S) { return S.leben = new Leben(ctx, b, S); }
