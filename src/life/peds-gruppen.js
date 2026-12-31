// Gruppen: Reisegruppe mit hochgehaltenem Schirm vor der Thesentür (danach Marsch zum Markt) und Wandertag mit Kindern in Zweierreihe.
import { FUEHRUNG, FOTO, aus } from './dialoge.js';
import { PI } from './peds-netz.js';
const ZIELE = [ // wo der Führer steht, wohin er schaut, Mitte der Gruppe
  { x: -373.4, z: -5.2, h: 0, gx: -375.2, gz: -10.6, blick: [-375.3, -2], dauer: 58, text: 'Hier begann es! Fast genau so! Bitte lächeln!' },
  { x: -264, z: 3.6, h: PI * .1, gx: -262, gz: -1.4, blick: [-265, 14], dauer: 22, text: 'Links wohnte einer der Schildbürger. Rechts parkt einer.' },
  { x: -11, z: 1.5, h: PI * .9, gx: -13.5, gz: 6.6, blick: [-6, -8], dauer: 42, text: 'Das ist Luther. Der andere ist Melanchthon. Bitte nicht wieder verwechseln, der Herr mit dem Hut!' },
];
const KINDER = ['Wann sind wir da?', 'Mir ist langweilig. Nein, jetzt nicht mehr.', 'Der hat mich geschubst!', 'Guck mal, eine Taube!', 'Ich muss mal.', 'Sind wir schon im Mittelalter?', 'Ich hab einen Stein. Willst du ihn sehen?', 'Frau Birnbaum, der isst Kastanien!'];
const LEHRERIN = ['Zweierreihe! Das ist eine Dreierreihe, Kevin-Luca. Das ist ein Haufen.', 'Wer trödelt, hält die Rede beim Elternabend.', 'Nicht den Schwan ärgern. Der Schwan ärgert zurück.', 'Durchzählen! … Warum sind wir einer mehr?'];

export class Gruppen {
  constructor(peds) { this.p = peds; this.tour = null; this.klasse = null; this.pauseT = .3; this.pauseK = 45; }
  update(dt, s) {
    const h = this.p.ctx.sky?.hour ?? 14, tag = h > 9 && h < 18.5, w = this.p.ctx.sky?.weather;
    if (this.tour) this.fuehren(dt, s); else if (tag && w !== 'storm' && (this.pauseT -= dt) < 0) { const Z = ZIELE[0]; const d = Math.hypot(Z.x - s.x, Z.z - s.z); const da = d > 125 || this.vorrat('tourist', [5, 7, 9][this.p.ctx.quality]); if (da && d < 115 && !this.p.gesperrt(Z.x, Z.z) && (d > 12 && this.p.sicht(Z.x, 8, Z.z) || this.p.zeit < this.p.frischBis || d > 75)) this.tourStart(); else if (da) this.pauseT = .5; }
    if (this.klasse) this.wandern(dt, s); else if (h > 8 && h < 15 && w !== 'storm' && (this.pauseK -= dt) < 0) { this.pauseK = 6; this.klasseStart(s); }
  }
  /** genug freie Figuren da? baut sonst eine je Bild nach */
  vorrat(typ, n) { const P = this.p; let k = 0; for (const p of P.pool) if (!p.aktiv && p.typ === typ) k++; if (k >= n) return true; if (!P.gebautJetzt && P.ctx.time.frame % 3 === 0) { P.gebautJetzt = true; P.bauen(typ); } return false; }
  mitglied(typ, x, z, h) { const p = this.p.holen(typ); if (!p || p.typ !== typ && typ === 'kind') return null; p.start(x, z, h); p.gruppe = this; this.p.schirmen(p); this.p.list.push(p); return p; }
  tourStart() {
    const P = this.p, Z = ZIELE[0], g = P.akteur({ typ: 'guide', outfit: 'anzug', x: Z.x, z: Z.z, h: Z.h, seed: 5150, age: 47, female: true, color: '#7a2f45' }); g.name = null; g.hochschirm = true; g.schirm = true; g.schirmfarbe = '#ffb000'; g.gruppe = this; g.stille(); const n = [5, 7, 9][P.ctx.quality], L = [];
    for (let i = 0; i < n; i++) { const a = PI * (.12 + .76 * (i % 5) / 4), r = 1.2 + (i > 4 ? 2.3 : 1), x = Z.gx + Math.cos(a) * r * 1.25, z = Z.gz - Math.sin(a) * r * .75 + 1.6, m = this.mitglied('tourist', x, z, PI); if (m) { m.tempo = 1.2; L.push(m); } } if (L.length < 3) { P.los(g); this.pauseT = 8; for (const m of L) { m.gruppe = null; P.verhalten.zurueck(m); } return; }
    this.tour = { g, L, i: 0, t: 0, w: 3, phase: 'steht' }; this.aufstellen(true);
  }
  aufstellen(sofort) { const T = this.tour, Z = ZIELE[T.i]; T.phase = 'steht'; T.t = 0; T.g.auftrag = { x: Z.x, z: Z.z, v: 1, dann: (p) => { p.hz = Z.h; } }; T.L.forEach((m, i) => { const w = Z.h + PI + (i % 5 - 2) * .36, r = 4.6 + (i > 4 ? 1.35 : 0) + (i % 2) * .3, x = Z.x + Math.sin(w) * r, z = Z.z + Math.cos(w) * r; m.fuehrer = null; m.zustand = 'fremd'; m.fremd = false; m.auftrag = { x, z, v: 1.25, nah: .4, dann: (p) => { p.richte(...Z.blick); p.stehtSeit = 0; } }; if (sofort) { m.pos.x = x; m.pos.z = z; m.richte(...Z.blick); m.h = m.hz; m.auftrag = null; } }); }
  fuehren(dt, s) {
    const T = this.tour, P = this.p, g = T.g; T.t += dt; T.w -= dt; const d = Math.hypot(g.pos.x - s.x, g.pos.z - s.z); T.L = T.L.filter((m) => m.aktiv && m.gruppe === this); if (!g.aktiv || g.figur.flach || d > 165 || T.L.length < 2) return this.tourEnde();
    if (T.phase === 'steht') { const Z = ZIELE[T.i];
      if (T.w < 0) { T.w = 8 + P.rnd() * 5; if (P.nahAmSpieler(g, 26) && g.zustand === 'fremd') { g.sage(T.erst !== T.i ? Z.text : aus(FUEHRUNG), 4.6); T.erst = T.i; } }
      for (const m of T.L) { if (m.zustand !== 'fremd' || m.auftrag) continue; if ((m.stehtSeit = (m.stehtSeit ?? 0) - dt) < 0) { m.stehtSeit = 3 + P.rnd() * 7; const r = P.rnd(); if (r < .45) { m.spiel('photo'); m.blitz = .12; m.richte(...Z.blick); if (P.nahAmSpieler(m, 18)) P.ton('shutter', m, .4); if (r < .06 && P.nahAmSpieler(m, 14)) m.sage(aus(FOTO)); } else { m.stille(); if (r > .72) m.richte(g.pos.x, g.pos.z); else m.richte(...Z.blick); if (r > .93 && !m.schirm) m.spiel('nod', { once: true }); } } }
      if (T.t > Z.dauer) { if (T.i === ZIELE.length - 1) return this.tourEnde(); T.i++; const N = ZIELE[T.i], r = P.ctx.world.roads.route(g.pos.x, g.pos.z, N.x, N.z, 'foot') ?? [{ x: N.x, z: N.z }]; T.weg = r.slice(1).filter((q, i, a) => i === a.length - 1 || Math.hypot(q.x - N.x, q.z - N.z) > 5); T.phase = 'geht'; T.t = 0; if (P.nahAmSpieler(g, 30)) g.sage('Weiter geht’s! Immer dem Schirm nach!', 2.6); T.L.forEach((m, i) => { m.stille(); m.auftrag = null; m.fuehrer = g; m.reihe = { q: (i % 2 ? .55 : -.55) + (P.rnd() - .5) * .5, v: 1.5 + (i >> 1) * 1.15 }; m.zustand = 'geh'; m.steckt = 0; }); } }
    else if (!g.auftrag && g.zustand === 'fremd') { const q = T.weg.shift(); if (!q) this.aufstellen(); else { const langsam = T.L.reduce((a, m) => Math.max(a, Math.hypot(m.pos.x - g.pos.x, m.pos.z - g.pos.z)), 0); g.auftrag = { x: q.x, z: q.z, v: langsam > 9 ? .55 : 1.05, nah: 1.1 }; } if (T.w < 0) { T.w = 14; if (P.nahAmSpieler(g, 20)) g.sage(aus(FUEHRUNG), 4); } }
  }
  tourEnde() { const T = this.tour; this.tour = null; this.pauseT = 90; if (T.g.aktiv) this.p.los(T.g); for (const m of T.L) { m.gruppe = null; m.fuehrer = null; m.auftrag = null; if (m.aktiv && m.zustand !== 'liegt' && m.zustand !== 'flug') this.p.verhalten.zurueck(m); } }

  /** Wandertag: startet außer Sicht auf einem Weg im Grünen oder in der Fußgängerzone und kommt am Spieler vorbei */
  klasseStart(s) {
    const P = this.p, o = P.netz.zone(s.x, s.z); if (!['wall', 'schwanenteich', 'markt', 'schlossstrasse', 'collegienstrasse', 'altstadt', 'lutherhaus'].includes(o) || P.rnd() > .3 || !this.vorrat('kind', 6)) return; const K = P.netz.kanten(s.x, s.z, 80).filter((e) => (e.c === 5 || e.c >= 8 && e.c < 10) && e.len > 12); if (!K.length) return;
    for (let k = 0; k < 6; k++) { const e = K[P.rnd() * K.length | 0], q = P.netz.punkt(e, P.rnd() * e.len, 0, {}), d = Math.hypot(q.x - s.x, q.z - s.z), y = P.ctx.world.height(q.x, q.z); if (d < 32 || d > 80 || P.gesperrt(q.x, q.z) || !P.sicht(q.x, y + 1.2, q.z)) continue;
      const weg = P.ctx.world.roads.route(q.x, q.z, s.x + (s.x - q.x) * 1.4, s.z + (s.z - q.z) * 1.4, 'foot'); if (!weg || weg.length < 3) continue; const g = P.akteur({ typ: 'alltag', outfit: 'alltag', x: q.x, z: q.z, h: q.h, female: true, age: 41, seed: 8181, color: '#d9583b' }); g.gruppe = this; g.name = null; const L = []; for (let i = 0; i < 6; i++) { const m = this.mitglied('kind', q.x + (i % 2 - .5) * .7, q.z + .7 + (i >> 1) * .8, q.h); if (m) { m.fuehrer = g; m.reihe = { q: i % 2 ? .38 : -.38, v: 1.1 + (i >> 1) * .85 }; m.zustand = 'geh'; m.tempo = 1.4; L.push(m); } } this.klasse = { g, L, weg: weg.slice(1), w: 4 }; return; }
  }
  wandern(dt, s) {
    const K = this.klasse, P = this.p, g = K.g; K.w -= dt; K.L = K.L.filter((m) => m.aktiv && m.gruppe === this); const d = Math.hypot(g.pos.x - s.x, g.pos.z - s.z); if (!g.aktiv || g.figur.flach || d > 130 || !K.weg.length && !g.auftrag) { this.klasse = null; this.pauseK = 170; if (g.aktiv) P.los(g); for (const m of K.L) { m.gruppe = null; m.fort = true; m.fuehrer = g.aktiv && !g.figur.flach ? g : null; } return; }
    if (!g.auftrag && g.zustand === 'fremd') { const q = K.weg.shift(); g.auftrag = { x: q.x + .8, z: q.z + .5, v: 1.05, nah: 1.2 }; } if (K.w < 0 && P.nahAmSpieler(g, 22)) { K.w = 5 + P.rnd() * 5; if (P.rnd() < .35 && g.zustand === 'fremd') g.sage(aus(LEHRERIN), 3.4); else if (K.L.length) K.L[P.rnd() * K.L.length | 0].sage(aus(KINDER), 2.6); }
  }
}
