// Die Schülerschar: eine einzige Menge (people.crowd), deren Plätze reihum an Räume und Flure rund um die Figur vergeben werden. Wer nicht zu sehen ist, wird nicht gezeichnet.
//   Räume   höchstens RAEUME nächste mit eingetragenen Körpern: sitzen, zum Gong aufstehen, über das Fließfeld zur Tür, hinaus; nach der Pause zurück
//   Flure   alle der Etage auf einmal, damit beim Laufen niemand aufploppt: Grüppchen an den Fenstern, dazu Leute, die von einer Zimmertür zur nächsten gehen
import { takt } from '../../core/takt.js';
import { Y } from './plan.js';
import { quote, stufe, FLURLEUTE } from './leben-plan.js';
import { KLEID, FARBEN, schueler } from './leben-kleider.js';
import { Platz } from './leben-platz.js';
import { ACHSE, laengs, flurId, hatFlur, vorTuer, hinterTuer, flurweg, wegLaenge, feld, gruppenorte, zimmertueren } from './leben-wege.js';

const N = 72, RAEUME = 3, { sin, cos, atan2, hypot, random, min } = Math, wahl = (a) => a[random() * a.length | 0], hash = (a, b) => { const s = sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5; return s - Math.floor(s); };
/** acht Fassungen: 0..3 Unterstufe, 4..7 größere (leben-kleider.js). Drinnen ohne Mantel und Mütze, auch im Winter */
const SAAT = KLEID.map((_, v) => { const l = []; for (let s = 1; l.length < 24; s++) if (Math.floor(hash(s, 1) * 8) === v) l.push(s); return l; }), GROSS = { 5: 1.42, 6: 1.48, 7: 1.55, 8: 1.61, 9: 1.66, 10: 1.7, 11: 1.74, 12: 1.75 };

export class Schar {
  constructor(ctx, b, S) { this.ctx = ctx; this.b = b; this.S = S; this.a = new Array(N).fill(null); this.raeume = new Map(); this.flure = new Map(); this.e = -1; this.f = { art: 'leer', nr: -1 }; this.fertig = false; this.jobs = []; this.felder = new Map(); this.nachschub = 0; this.platz = new Platz(ctx, b); this.kam = this.platz.k; }
  *bauen() {
    const c = this.c = this.ctx.people.crowd(N, { outfits: KLEID, variants: 8, shadow: false, seed: 9100, fern: 15, ruhig: true, blende: true, farben: FARBEN, look: (k) => schueler(k, !!this.ctx.edition?.winter) }); c.object3d.userData.noShadow = true;
    const it = c.bauen(); for (;;) { while (!takt.darf(this.ctx, 'schule-leute', 5)) yield; const t = performance.now(), r = it.next(); takt.nimm(this.ctx, performance.now() - t); if (r.done) break; yield; }
    this.fertig = true;
  }
  weg() { this.leere(); this.c?.dispose(); this.c = null; this.fertig = false; }
  leere() { for (let i = 0; i < N; i++) if (this.a[i]) this.frei(this.a[i]); this.raeume.clear(); this.flure.clear(); this.e = -1; }

  // ---------------------------------------------------------------- einzelne Leute
  neu(st, ort) {
    const i = this.a.indexOf(null); if (i < 0) return null; const jung = st ? st < 8 : random() < .5, v = jung ? random() * 4 | 0 : 4 + (random() * 4 | 0), seed = wahl(SAAT[v]), g = (GROSS[st || (jung ? 5 + (random() * 3 | 0) : 8 + (random() * 5 | 0))] ?? 1.7) + (random() - .5) * .12, V = this.c.v[v];
    const a = this.a[i] = { i, seed, jung, sc: g / (V.h * 1.755 * (V.kid ? 1 : .96 + hash(seed, 6) * .08)), hf: g / 1.755, x: 0, y: 0, z: 0, h: 0, anim: 'idle', pfad: null, k: 0, v: 1.3, warte: 0, halt: 0, dann: null, platz: null, ort, raum: null, da: false, gruppe: null, blick: 0, ox: 0, oz: 0, sicht: 1 }; return a;
  }
  frei(a) { if (this.a[a.i] !== a) return; this.a[a.i] = null; this.c?.hide(a.i); if (a.platz?.wer === a) { a.platz.wer = null; a.platz.frei = true; } a.raum?.leute.delete(a); a.flur?.leute.delete(a); if (a.gruppe) a.gruppe.n--; a.tot = true; }
  zeig(a, neu) { if (!a.da && !neu) return; const [X, Z] = this.b.w(a.x + a.ox, a.z + a.oz), d = { x: X, y: a.y, z: Z, heading: this.b.a(a.h), anim: a.tritt > 0 ? 'walk' : a.anim, sicht: a.sicht }; if (neu) { d.seed = a.seed; d.scale = a.sc; } this.c.set(a.i, d); }
  geh(a, pfad, dann, o = {}) { a.pfad = pfad; a.k = 0; a.dann = dann ?? null; a.warte = o.warte ?? 0; a.v = o.v ?? 1.2 + random() * .3; a.lauf = o.lauf ? 'run' : 'walk'; if (!a.warte) this.los(a); }
  los(a) { a.anim = a.lauf; a.tritt = 0; if (a.platz && a.sitzt) { a.sitzt = false; a.platz.wer = null; a.platz.frei = true; a.platz = null; a.y = Y[this.e]; } if (a.gruppe) { a.gruppe.n--; a.gruppe = null; } }
  setz(a, p) { a.pfad = null; a.platz = p; p.wer = a; p.frei = false; a.sitzt = p.seat != null; a.x = p.x; a.z = p.z; if (a.sitzt) a.ox = a.oz = 0; a.h = p.h ?? 0; a.y = p.y + (a.sitzt ? p.seat - .45 * a.hf : 0); a.anim = a.sitzt ? 'sit' : 'idle'; this.zeig(a); }

  // ---------------------------------------------------------------- Räume
  plaetze(R) { return this.S.plaetze.filter((p) => p.raum === R.id && p.art !== 'lehrer' && p.seat != null && (R.typ !== 'klasse' || p.art === 'schueler')); }
  raumDazu(z) {
    const R = z.R, U = { z, R, leute: new Set(), plaetze: this.plaetze(R), feld: this.felder.get(R.id) ?? null, st: stufe(R) }; U.soll = Math.round(min(24, U.plaetze.length) * quote(R, this.f)); this.raeume.set(R.id, U); const P = U.plaetze.filter((p) => p.frei !== false).sort((p, q) => hash(p.x * 3 + p.z, 4) - hash(q.x * 3 + q.z, 4));
    for (const p of P.slice(0, U.soll)) { const a = this.neu(U.st, U); if (!a) break; a.raum = U; U.leute.add(a); this.setz(a, p); } if (!U.feld && U.plaetze.length) this.jobs.push({ U, it: feld(this.ctx, this.b, R) });
  }
  raumWeg(U) { for (const a of [...U.leute]) this.frei(a); this.raeume.delete(U.R.id); }
  tuer(U) { return this.S.tueren.liste.find((t) => t.R === U.R && !t.aussen); }

  // ---------------------------------------------------------------- Flure
  flurDazu(t) { const F = { t, id: flurId(t, this.e), leute: new Set(), orte: gruppenorte(this.ctx, this.b, this.S, t, this.e), gruppen: [], tueren: zimmertueren(this.S, t, this.e), an: !!this.S.zelle(flurId(t, this.e))?.an }; this.flure.set(t, F); this.flurFuellen(F); }
  flurSoll(F) { return Math.round((FLURLEUTE[this.f.art] ?? 0) * (F.t === 'M' ? .8 : 1)); }
  gruppe(F) { const G = F.gruppen.find((g) => g.n > 0 && g.n < min(g.soll, g.o.orte.length)); if (G) return G; const frei = F.orte.filter((o) => !F.gruppen.some((g) => g.n > 0 && Math.abs(g.o.s - o.s) < 3.2)); if (!frei.length) return null; F.gruppen = F.gruppen.filter((g) => g.n > 0); const g = { o: wahl(frei), n: 0, soll: 2 + (random() * 1.7 | 0), wer: [] }; F.gruppen.push(g); return g; }
  stell(a, F, sofort) { // in ein Grüppchen
    const g = this.gruppe(F); if (!g) return false; const k = g.o.orte.findIndex((_, i) => !g.wer[i] || g.wer[i].tot || g.wer[i].gruppe !== g); if (k < 0) return false; const [x, z, h] = g.o.orte[k], da = () => { a.x = x; a.z = z; a.h = h; a.pfad = null; a.anim = wahl(['talk', 'talk', 'idle', 'laugh', 'arms']); this.zeig(a); };
    if (sofort) { g.n++; g.wer[k] = a; a.gruppe = g; da(); } else { this.geh(a, flurweg(F.t, a.x, a.z, x, z, random()), da); g.n++; g.wer[k] = a; a.gruppe = g; } return true;
  }
  aufFlur(F) { const a = this.neu(0, F); if (!a) return null; a.flur = F; F.leute.add(a); a.y = Y[this.e]; return a; }
  flurFuellen(F) { const n = this.flurSoll(F); for (let i = 0; i < n; i++) { const a = this.aufFlur(F); if (!a) return; if (i < n * .65 && this.stell(a, F, true)) continue; const A = ACHSE[F.t], s = A.von + 1 + random() * (A.bis - A.von - 2); [a.x, a.z] = A.a === 'x' ? [s, A.q] : [A.q, s]; if (!this.hinaus(a, F)) this.frei(a); } }
  /** zu einer Tür hinein und fort; ab: [x, z] nur Türen, zu denen man nicht an dieser Stelle vorbei muss */
  hinaus(a, F, o = {}) { let T = F.tueren.filter((t) => !this.raeume.has(t.R.id)); if (o.ab) { const A = ACHSE[F.t], s = laengs(A, a.x, a.z), v = Math.sign(s - laengs(A, ...o.ab)) || 1; T = T.filter((t) => (laengs(A, t.x, t.z) - s) * v > .6); } if (!T.length) return false; let t = wahl(T); if (o.nah) for (const q of T) if (hypot(q.x - a.x, q.z - a.z) < hypot(t.x - a.x, t.z - a.z)) t = q; const [vx, vz] = vorTuer(t), [hx, hz] = hinterTuer(t); this.geh(a, [...flurweg(F.t, a.x, a.z, vx, vz, random()), [hx, hz, t]], () => this.frei(a), o); return true; }
  /** hinter einer Tür hervor, möglichst nicht vor der Nase der Figur */
  herein(F, px, pz) { const T = F.tueren.filter((t) => !this.raeume.has(t.R.id) && hypot(t.x - px, t.z - pz) > 2.6); if (!T.length) return null; const a = this.aufFlur(F); if (!a) return null; const t = wahl(T);[a.x, a.z] = hinterTuer(t); a.h = atan2(-t.n[0], -t.n[1]); a.start = [...vorTuer(t), t]; return a; }

  // ---------------------------------------------------------------- Gong
  /** weicher Wechsel: alle, die gerade zu sehen sind, laufen selbst dorthin, wo sie jetzt hingehören */
  wechsel(f) {
    this.f = f; const lehrzeit = f.art === 'unterricht';
    for (const U of this.raeume.values()) {
      U.soll = Math.round(min(24, U.plaetze.length) * quote(U.R, f)); const da = [...U.leute].filter((a) => a.sitzt); let zuviel = da.length - U.soll; if (zuviel <= 0 || !U.feld) continue; const F = this.flure.get(U.R.trakt), t = this.tuer(U); if (!F || !t) continue;
      const L = da.map((a) => [a, U.feld.weg(a.x, a.z)]).filter((q) => q[1]).map(([a, w]) => [a, w, wegLaenge(a.x, a.z, w)]).sort((p, q) => p[2] - q[2]); let i = 0;
      for (const [a, w] of L) { if (zuviel-- <= 0) break; a.anim = i % 3 ? 'sit' : 'sitclap'; this.zeig(a); this.geh(a, [...w, [...hinterTuer(t, .6)], [...vorTuer(t, .8), t, F]], () => this.imFlur(a, F), { warte: .5 + i++ * .45 + random() * .4 }); }
    }
    if (lehrzeit) for (const F of this.flure.values()) for (const a of [...F.leute]) if (!a.pfad || a.gruppe) { const U = [...this.raeume.values()].find((q) => q.R.trakt === F.t && this.fehlt(q) > 0 && q.feld); if (U && this.zuPlatz(a, U, random() * 2.5)) continue; if (!this.hinaus(a, F, { nah: true, warte: random() * 3 })) this.frei(a); }
  }
  imFlur(a, F) { if (F.leute.size <= this.flurSoll(F) && random() < .75 && this.stell(a, F)) return; if (!this.hinaus(a, F)) this.frei(a); }
  fehlt(U) { return U.soll - U.leute.size; }
  zuPlatz(a, U, warte = 0) {
    const p = wahl(U.plaetze.filter((q) => q.frei !== false && !q.wer)), t = this.tuer(U), F = a.flur; if (!p || !t || !U.feld) return false; const w = U.feld.weg(p.x, p.z); if (!w) return false; p.wer = a; p.frei = false; a.platz = p; const [vx, vz] = vorTuer(t, .8), st = a.start; a.start = null; const x = st?.[0] ?? a.x, z = st?.[1] ?? a.z;
    U.leute.add(a); a.raum = U; this.geh(a, [...(st ? [st] : []), ...flurweg(F.t, x, z, vx, vz, random()), [...hinterTuer(t, .6), t, U], ...w.reverse()], () => { if (p.wer === a) this.setz(a, p); else this.frei(a); }, { warte }); return true;
  }

  // ---------------------------------------------------------------- Takt
  /** etwa dreimal je Sekunde: Räume und Flure rund um die Figur abgleichen */
  planen(px, py, pz, e) {
    if (!this.fertig) return; const { S } = this; if (e !== this.e) { this.leere(); this.e = e; } if (e < 0) return;
    const nah = S.raeume.filter((z) => z.an && z.R.etage === e && (z.s.art === 'raum' || z.R.typ === 'loggia')).map((z) => [z, z.weit(px, py, pz) - (z.R === S.raum ? 9 : 0) - (this.raeume.has(z.id) ? .8 : 0)]).sort((p, q) => p[1] - q[1]).slice(0, RAEUME).map((q) => q[0]);
    for (const U of [...this.raeume.values()]) if (!nah.includes(U.z) && (!U.z.sicht || !U.z.an)) this.raumWeg(U); for (const z of nah) if (!this.raeume.has(z.id) && this.raeume.size < RAEUME + 1) this.raumDazu(z);
    for (const t of ['S', 'N', 'M']) if (hatFlur(t, e)) { const F = this.flure.get(t); if (!F) this.flurDazu(t); else { const an = !!S.zelle(F.id)?.an; if (an && !F.an) { F.orte = gruppenorte(this.ctx, this.b, S, t, e); for (const a of [...F.leute]) if (a.gruppe && !a.pfad && !F.orte.some((o) => Math.abs(o.s - a.gruppe.o.s) < .1)) this.frei(a); } F.an = an; } }
    // Nachschub: fehlende Leute kommen zu einer Tür herein, einer nach dem anderen
    if ((this.nachschub -= .3) < 0) { this.nachschub = this.f.art === 'unterricht' ? .35 : .9; let tat = false; for (const U of this.raeume.values()) { if (this.fehlt(U) <= 0 || !U.feld) continue; const F = this.flure.get(U.R.trakt), a = F && this.herein(F, px, pz); if (a) { if (!this.zuPlatz(a, U)) this.frei(a); tat = true; break; } }
      if (!tat) for (const F of this.flure.values()) if (F.leute.size < this.flurSoll(F) && random() < (this.f.art === 'unterricht' ? .03 : .5)) { const a = this.herein(F, px, pz); if (a) { const st = a.start; a.start = null; const los = () => { if (this.f.art !== 'unterricht' && random() < .5 && this.stell(a, F)) return; if (!this.hinaus(a, F, this.f.art === 'unterricht' ? { lauf: true, v: 3 } : {})) this.frei(a); }; this.geh(a, [st], los); } break; } }
    for (const a of this.a) if (a && !a.pfad && a.gruppe && random() < .03) { a.anim = wahl(['talk', 'talk', 'idle', 'laugh', 'arms', 'clap']); this.zeig(a); }
  }
  sichtbar(a) { const [cx, cy, cz] = this.kam; if (cy > a.y && cy < a.y + a.hf * 1.755 + .2 && hypot(cx - a.x, cz - a.z) < (a.da ? .42 : .5)) return false; /* steckt die Kamera in jemandem, sieht man lieber die Klasse als seinen Kopf von innen */ if (a.ort.z) return a.ort.z.sicht; return !!this.S.haus.gruppen.get(a.ort.t + this.e)?.visible; }
  update(dt, px, py, pz) {
    if (!this.fertig) return; if (this.jobs.length) { const j = this.jobs[0]; if (this.raeume.get(j.U.R.id) !== j.U || !j.U.z.an) this.jobs.shift(); else { const r = j.it.next(); if (r.done) { this.jobs.shift(); j.U.feld = r.value; if (r.value) this.felder.set(j.U.R.id, r.value); } } }
    const { S, platz: P } = this; P.vor(dt, px, py, pz); for (const a of this.a) {
      if (!a) continue; const da = this.sichtbar(a); if (da !== a.da) { a.da = da; if (da) this.zeig(a, true); else this.c.hide(a.i); } this.blende(a, dt); if (!a.sitzt && (!a.pfad || a.warte > 0)) this.beiseite(a, dt); if (!a.pfad) continue; if (a.warte > 0) { if ((a.warte -= dt) <= 0) { this.los(a); this.zeig(a); } continue; }
      const q = a.pfad[a.k]; if (!q) { const d = a.dann; a.pfad = null; a.dann = null; a.anim = 'idle'; d?.(); if (!a.tot) this.zeig(a); continue; } const dx = q[0] - a.x, dz = q[1] - a.z, d = hypot(dx, dz), sx = px - a.x - a.ox, sz = pz - a.z - a.oz, sd = hypot(sx, sz), t = q[2], tuer = t && d < 1.4, geht = a.anim === a.lauf ? a.v : 0;
      if (tuer) { const k = min(1, dt * 5); a.ox -= a.ox * k; a.oz -= a.oz * k; } else P.weiche(a, dt, dx / (d || 1) * geht, dz / (d || 1) * geht); // in der Tür geht es nur hintereinander
      if ((a.eng || tuer) && sd < .85 && Math.abs(py - a.y) < 1.5 && (sx * dx + sz * dz) / (sd * d || 1) > .35 && a.halt < (tuer ? 5 : 2.2)) { a.halt += dt; if (a.anim !== 'idle') { a.anim = 'idle'; this.zeig(a); } continue; } if (a.eng && a.halt >= 2.2 && a.flur && !a.platz && sd < .85) { a.halt = 0; if (this.hinaus(a, a.flur, { ab: [px, pz] })) continue; a.halt = 2.2; } /* kein Vorbeikommen: umkehren */ if (a.halt >= (tuer ? 5 : 2.2) && sd < .85) { a.geist = true; if (a.da && a.sicht > .05) { if (a.anim !== 'idle') { a.anim = 'idle'; this.zeig(a); } continue; } } else if (sd > .7) a.geist = false; /* letzter Ausweg: erst verblassen, dann vorbei */ if (a.anim === 'idle') a.anim = a.lauf; if (sd > 1.1) a.halt = 0; // höflich warten, aber nicht ewig
      if (t && d < 1.75) { S.tueren.anstossen(...this.welt(t.x, a.y + .1, t.z), 1.2); if (t.offen < .45 && hypot(t.x - a.x, t.z - a.z) < .95 && (t.x - a.x) * dx + (t.z - a.z) * dz > 0) { if (a.anim !== 'idle') { a.anim = 'idle'; this.zeig(a); } continue; } } const s = a.v * dt; if (d <= s + .02) { a.x = q[0]; a.z = q[1]; if (q[3]) { const U = q[3]; if (U.z) { a.ort = U; a.flur?.leute.delete(a); a.flur = null; } else { a.ort = U; a.raum?.leute.delete(a); a.raum = null; a.flur = U; U.leute.add(a); } } a.k++; } else { a.x += dx / d * s; a.z += dz / d * s; }
      if (d > .02) { const w = atan2(-dx, -dz); a.h += atan2(sin(w - a.h), cos(w - a.h)) * min(1, dt * 8); } if (a.da) this.zeig(a);
    }
  }
  /** wer im Weg steht, macht einen Schritt zur Seite und kommt danach zurück */
  beiseite(a, dt) { const v = this.platz.weiche(a, dt); if (v > .3) { if (!(a.tritt > 0) || a.da) { a.tritt = .22; this.zeig(a); } } else if (a.tritt > 0) { a.tritt -= dt; this.zeig(a); } }
  /** wer die Sicht auf die Figur verstellt, verblasst */
  blende(a, dt) { const war = a.weg, soll = a.da && (a.geist && a.pfad || this.platz.verdeckt(a, (a.sitzt ? .75 : 1) * a.hf * 1.755, war)); a.weg = !!soll; const z = soll ? 0 : 1; if (a.sicht === z) return; a.sicht = soll ? Math.max(0, a.sicht - dt * 9) : min(1, a.sicht + dt * 5); if (a.da) this.zeig(a); }
  welt(x, y, z) { const [X, Z] = this.b.w(x, z); return [X, y, Z]; }
  /** wer steht oder sitzt am nächsten vor der Figur? */
  naechster(px, py, pz, r) { let n = null, w = r; for (const a of this.a) { if (!a?.da || a.pfad && !a.warte) continue; const d = hypot(a.x + a.ox - px, a.z + a.oz - pz); if (d < w && Math.abs(a.y - py) < 1) { w = d; n = a; } } return n; }
  /** Zahl der Leute, für Prüfläufe */
  get stand() { const l = this.a.filter(Boolean); return { alle: l.length, zu_sehen: l.filter((a) => a.da).length, sitzen: l.filter((a) => a.sitzt).length, unterwegs: l.filter((a) => a.pfad).length, raeume: [...this.raeume.keys()], flure: [...this.flure.values()].map((F) => F.id + ':' + F.leute.size) }; }
}
