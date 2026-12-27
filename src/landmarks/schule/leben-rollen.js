// Leute mit einer Rolle (people.make, höchstens sieben gleichzeitig), die Schulkatze und die Krippenspielprobe in den Ferien. Dazu alle Gespräche.
import * as THREE from 'three';
import { takt } from '../../core/takt.js';
import { Y } from './plan.js';
import { lehrkraft } from './leben-plan.js';
import { ACHSE, punkt, laengs, quer, hatFlur, vorTuer, hinterTuer, zimmertueren } from './leben-wege.js';
import * as T from './leben-texte.js';

const { sin, cos, atan2, hypot, random, min, PI } = Math, wahl = (a) => a[random() * a.length | 0], saat = (id) => { let a = 5; for (const c of id) a = a * 31 + c.charCodeAt(0) | 0; return (a >>> 0) % 9000; }, HOECHST = 7;
/** der Reihe nach, damit sich niemand sofort wiederholt */
const reihum = new Map(), naechster = (l) => { const i = reihum.get(l) ?? (random() * l.length | 0); reihum.set(l, (i + 1) % l.length); return l[i]; };
const AUS = { lehrer: (s) => ({ seed: 4000 + s, outfit: s % 3 ? 'alltag' : 'anzug', age: 32 + s % 29, female: s % 2 === 0, glasses: s % 3 !== 1, hat: false }), hausmeister: () => ({ seed: 6103, outfit: 'arbeiter', age: 58, female: false, hat: 'cap', beard: 'schnauz', fat: .35 }), sekretariat: () => ({ seed: 6220, outfit: 'alltag', color: '#8a3f5c', age: 54, female: true, hair: 'dutt', glasses: true, hat: false }), putz: () => ({ seed: 6311, outfit: 'arbeiter', color: '#3f7f78', age: 47, female: true, hair: 'zopf', hat: false }), aufsicht: () => ({ seed: 6417, outfit: 'alltag', color: '#6b6a52', age: 44, female: false, beard: 'voll', glasses: true, hat: false }), regie: () => ({ seed: 6502, outfit: 'alltag', color: '#b8433a', age: 39, female: true, hair: 'locken', glasses: true, hat: false }) };
let BESEN = null; const besen = () => { if (!BESEN) { const a = new THREE.CylinderGeometry(.014, .014, 1.35, 6).translate(0, .1, 0), m = new THREE.MeshStandardMaterial({ color: '#b08a55', roughness: .8 }), g = new THREE.Group(), k = new THREE.Mesh(new THREE.BoxGeometry(.4, .13, .06).translate(0, -.62, 0), new THREE.MeshStandardMaterial({ color: '#b5462f', roughness: .9 })); g.add(new THREE.Mesh(a, m), k); BESEN = g; } return BESEN; };

export class Rollen {
  constructor(ctx, b, S, schar) { this.ctx = ctx; this.b = b; this.S = S; this.schar = schar; this.l = new Map(); this.wo = new THREE.Vector3(); this.probe = null; this.katze = null; this.flurzahl = 0; }
  // ---------------------------------------------------------------- wer soll da sein
  soll(f, ferien, e, px, pz) {
    const { S } = this, L = [], raum = (id) => { const z = S.zelle(id); return z?.an && z.R.etage === e ? z : null; }, t = pz > 14.6 ? 'S' : pz < -14.8 ? 'N' : 'M', trakt = hatFlur(t, e) ? t : null; if (e < 0) return L;
    if (!ferien) { const U = [...this.schar.raeume.values()].filter((u) => lehrkraft(u.R, f)).slice(0, 2); for (const u of U) { const o = this.pult(u.R); if (o) L.push({ key: 'lehrer:' + u.R.id, art: 'lehrer', z: u.z, R: u.R, ...o }); } }
    const tag = f.art !== 'abend' && f.art !== 'leer', hm = raum('M0W1'); if (hm && (tag || ferien)) { const o = this.pult(hm.R, true); if (o) L.push({ key: 'hausmeister', art: 'hausmeister', z: hm, R: hm.R, ...o }); } else if (trakt && (ferien && f.art !== 'leer' || f.art === 'abend' || tag && e === 1)) L.push({ key: 'hausmeister', art: 'hausmeister', trakt, streife: 1.05 });
    const sk = raum('S2B'); if (sk && !ferien && tag) { const o = this.pult(sk.R, true); if (o) L.push({ key: 'sekretariat', art: 'sekretariat', z: sk, R: sk.R, ...o }); }
    if (!ferien && f.art === 'abend' && trakt) L.push({ key: 'putz', art: 'putz', trakt, streife: .5 }); if (!ferien && (f.art === 'pause' || f.art === 'mittag') && trakt) L.push({ key: 'aufsicht', art: 'aufsicht', trakt, streife: .7 });
    if (ferien && f.art !== 'leer' && raum('M1W2')) { const p = this.buehne(S.zelle('M1W2').R); L.push({ key: 'regie', art: 'regie', z: S.zelle('M1W2'), R: S.zelle('M1W2').R, x: p.x + .9, y: p.y0, z_: p.vor, h: 0 }); }
    return L.slice(0, HOECHST);
  }
  /** Standplatz der Lehrkraft: vor der Tafel, sonst neben dem Pult, sonst sitzend, sonst eine freie Stelle vorn */
  pult(R, sitzt) {
    const P = this.S.plaetze.filter((p) => p.raum === R.id && p.art !== 'schueler' && p.wer == null && p !== this.meiner), s = P.find((p) => p.art === 'lehrer' && p.seat == null), n = P.find((p) => p.art === 'steh'), q = P.find((p) => p.art === 'lehrer' && p.seat != null) ?? P.find((p) => p.seat != null), o = sitzt ? q ?? n ?? s : s ?? n ?? q; if (o) return { x: o.x, y: o.y + (o.seat != null ? o.seat - .45 : 0), z_: o.z, h: o.h ?? 0, sitzt: o.seat != null, frei: null };
    const F = this.schar.felder.get(R.id), v = R.vorn, X = (R.x0 + R.x1) / 2, Z = (R.z0 + R.z1) / 2, [x, z] = v === 'x0' ? [R.x0 + 1, Z] : v === 'x1' ? [R.x1 - 1, Z] : v === 'z0' ? [X, R.z0 + 1] : [X, R.z1 - 1], w = F?.frei(x, z, 2.5) ?? [x, z]; return { x: w[0], y: R.y, z_: w[1], h: atan2(-(X - w[0]), -(Z - w[1])), sitzt: false };
  }
  planen(f, ferien, e, px, py, pz) {
    const L = this.soll(f, ferien, e, px, pz), da = new Set(L.map((o) => o.key)); this.e = e; this.lage = f;
    for (const [k, r] of [...this.l]) { const o = L.find((q) => q.key === k), falsch = !o || (o.trakt ?? null) !== (r.o.trakt ?? null) || (o.R ?? null) !== (r.o.R ?? null); if ((falsch || r.e !== e) && (r.e !== e || !this.sicht(r) || hypot(r.x - px, r.z - pz) > 16 || !da.has(k) && r.o.R && !r.o.z.sicht)) this.fort(r); }
    this.fehlt = L.find((o) => !this.l.has(o.key)) ?? null;
    this.probePlanen(f, ferien, e);
  }
  auf(o, px, pz) {
    const p = this.ctx.people.make({ ...AUS[o.art](o.R ? saat(o.R.id) : 1), winter: false, fern: true }), r = { o, p, e: this.e, art: o.art, x: o.x, y: o.y ?? Y[this.e], z: o.z_, h: o.h ?? 0, t: random() * 2, v: 0, i: 0, rede: 0 };
    if (o.trakt) { const A = ACHSE[o.trakt], m = laengs(A, px, pz); let s = m + (m > (A.von + A.bis) / 2 ? -9 : 9); s = Math.max(A.von + .5, min(A.bis - .5, s)); [r.x, r.z] = punkt(A, s, A.q - A.g * .2); r.A = A; r.ziel = wahl([A.von + 1, A.bis - 1]); } if (o.sitzt) p.play('sit'); if (o.art === 'putz') p.hold(besen(), 'right');
    p.object3d.traverse((m) => { m.castShadow = false; m.userData.noShadow = true; }); this.ctx.scene.add(p.object3d); this.l.set(o.key, r); this.stelle(r); p.update(.01); return r;
  }
  fort(r) { r.p.dispose(); this.l.delete(r.o.key); }
  stelle(r) { const [X, Z] = this.b.w(r.x, r.z), g = r.p.object3d; g.position.set(X, r.y, Z); g.rotation.y = this.b.a(r.h); }
  sicht(r) { return r.o.R ? r.o.z.sicht : !!this.S.haus.gruppen.get(r.o.trakt + r.e)?.visible; }
  weg() { this.fehlt = null; for (const r of [...this.l.values()]) this.fort(r); this.katze?.k.dispose(); this.katze = null; this.probe?.c?.dispose(); if (this.probe?.krippe) this.krippeWeg(); this.probe = null; }

  // ---------------------------------------------------------------- je Bild
  update(dt, px, py, pz) {
    if (this.fehlt && takt.darf(this.ctx, 'schule-rolle', 6)) { const t = performance.now(), o = this.fehlt; this.fehlt = null; this.auf(o, px, pz); takt.nimm(this.ctx, performance.now() - t); } // in jedem Bild fragen, sonst kommt man nie dran; je Runde höchstens einer
    for (const r of this.l.values()) { const an = this.sicht(r), k = this.ctx.camera.position, g = r.p.object3d.position; r.p.object3d.visible = an && (hypot(k.x - g.x, k.z - g.z) > .6 || Math.abs(k.y - g.y - 1) > 1.3); /* nicht mit der Kamera im Kopf */ if (!an) continue; const d = hypot(r.x - px, r.z - pz); r.rede -= dt; if (r.rede > 0 || d < 1.5) { if (r.v) { r.v = 0; r.p.setSpeed(0); } if (!r.o.sitzt) this.dreh(r, atan2(-(px - r.x), -(pz - r.z)), dt * 5); r.p.lookAt(this.ctx.player.pos); r.sah = true; } else { if (r.sah) { r.p.lookAt(null); r.sah = false; } if (r.A) this.streife(r, dt); else this.spiel(r, dt); } this.stelle(r); r.p.update(dt); }
    this.katzeTick(dt, px, py, pz); if (this.probe?.krippe) this.probe.krippe.visible = !!this.S.zelle('M1W2')?.sicht; if (this.probe?.c) this.probe.c.object3d.visible = !!this.S.zelle('M1W2')?.sicht;
  }
  dreh(r, h, k) { r.h += atan2(sin(h - r.h), cos(h - r.h)) * min(1, k); }
  spiel(r, dt) { if (r.o.sitzt) { if ((r.t -= dt) < 0) { r.t = 6 + random() * 6; r.p.play(wahl(r.art === 'sekretariat' ? ['phone', 'read', 'think', 'read'] : ['sit', 'think', 'read'])); } return; } if ((r.t -= dt) < 0) { r.t = 3 + random() * 5; r.p.play(wahl(r.art === 'lehrer' ? ['talk', 'talk', 'point', 'think', 'arms'] : r.art === 'regie' ? ['point', 'talk', 'hips', 'clap', 'think'] : ['work', 'think', 'hips', 'work'])); r.hz = r.o.h + (r.art === 'lehrer' ? (random() - .5) * 1.1 : 0); } this.dreh(r, r.hz ?? r.o.h, dt * 3); }
  streife(r, dt) { const A = r.A; if ((r.t -= dt) > 0) { if (r.v) { r.v = 0; r.p.setSpeed(0); } if (r.tu) { r.p.play(r.tu); r.tu = null; } return; } const s = laengs(A, r.x, r.z), d = r.ziel - s; if (Math.abs(d) < .3) { r.ziel = A.von + 1 + random() * (A.bis - A.von - 2); this.pause(r); return; } if (!r.v) { r.p.play('idle'); r.v = r.o.streife; r.p.setSpeed(r.v); r.bis = 1.5 + random() * (r.art === 'putz' ? 1.5 : 7); } if ((r.bis -= dt) < 0) { this.pause(r); return; } const v = Math.sign(d), q = A.q - A.g * (v > 0 ? .02 : .3), k = quer(A, r.x, r.z), n = punkt(A, s + v * r.v * dt, k + (q - k) * min(1, dt)); this.dreh(r, atan2(-(n[0] - r.x), -(n[1] - r.z)), dt * 5);[r.x, r.z] = n; }
  pause(r) { r.t = r.art === 'putz' ? 5 + random() * 5 : 2 + random() * 5; r.tu = r.art === 'putz' ? 'sweep' : wahl(r.art === 'aufsicht' ? ['drink', 'arms', 'idle', 'think'] : ['hips', 'think', 'lean', 'work', 'idle'].filter((a) => a !== 'lean')); }

  // ---------------------------------------------------------------- Gespräche
  /** nächste Rolle, Katze oder Schüler in Reichweite: { x, z, y, art, … } */
  naechster(px, py, pz) {
    let n = null, w = 1.75; for (const r of this.l.values()) if (this.sicht(r) && Math.abs(r.y - py) < 1.2) { const d = hypot(r.x - px, r.z - pz); if (d < w) { w = d; n = { art: 'rolle', r, x: r.x, z: r.z }; } }
    const K = this.katze; if (K && K.an && Math.abs(K.y - py) < 1) { const d = hypot(K.x - px, K.z - pz) + .2; if (d < min(w, 1.5)) { w = d; n = { art: 'katze', x: K.x, z: K.z }; } } if (n) return n;
    const a = this.schar.naechster(px, py, pz, 1.35); if (a) return { art: 'schueler', a, x: a.x, z: a.z }; const P = this.probe; if (P?.c?.object3d.visible) for (const q of P.leute) if (hypot(q.x - px, q.z - pz) < 1.5 && Math.abs(q.y - py) < 1.2) return { art: 'probe', x: q.x, z: q.z }; return null;
  }
  async rede(n) {
    const { ctx } = this, sag = (wer, s, ms = 4200) => ctx.ui.subtitle({ de: wer }, { de: s }, ms, { voice: false });
    if (n.art === 'katze') return this.streicheln(); if (n.art === 'probe') return sag('Hirte', naechster(T.PROBE.spiel));
    if (n.art === 'schueler') { const a = n.a, p = ctx.player.pos, [x, z] = this.b.l(p.x, p.z); if (!a.sitzt && !a.pfad) { a.h = atan2(-(x - a.x), -(z - a.z)); a.anim = 'talk'; this.schar.zeig(a); } const f = this.lage?.art, R = a.raum?.R; return sag(a.jung ? 'Schulkind' : 'Oberstufe', naechster(R?.typ === 'mensa' ? T.SCHUELER.mensa : f === 'unterricht' && R ? T.SCHUELER.unterricht : f === 'ag' ? T.SCHUELER.ag : T.SCHUELER.pause)); }
    const r = n.r, dauer = 4600; r.rede = 4.6; if (!r.o.sitzt) r.p.play('talk', { once: true }); else r.p.speak?.(3);
    if (r.art === 'hausmeister') { const k = this.rechner?.() ?? 0; this.wechsel_ = (this.wechsel_ ?? 0) + 1; return sag('Hausmeister', this.wechsel_ % 2 || k >= 10 && !(this.wechsel_ % 4) ? k >= 10 ? T.HAUSMEISTER.fertig : T.HAUSMEISTER.rechner(k) : naechster(this.ferien ? T.HAUSMEISTER.ferien : this.lage?.art === 'abend' ? T.HAUSMEISTER.abend : T.HAUSMEISTER.tag), dauer + 800); }
    if (r.art === 'sekretariat') return sag('Sekretariat', naechster(T.SEKRETARIAT), dauer); if (r.art === 'putz') return sag('Reinigung', naechster(T.PUTZ), dauer); if (r.art === 'regie') return sag('Theaterlehrerin', naechster(T.PROBE.leitung), dauer); if (r.art === 'aufsicht') return sag('Pausenaufsicht', naechster(T.LEHRER_FREI), dauer);
    if (r.o.R?.tag === 'mathe') return this.mathe(r); return sag('Lehrkraft', naechster(T.LEHRER), dauer);
  }
  /** drei Aufgaben im Kopf, jedes Mal andere */
  async mathe(r) {
    const { ui } = this.ctx, M = T.MATHE, z = (a, b) => a + (random() * (b - a + 1) | 0), wer = { de: 'Mathelehrkraft' }, D = (text, options) => ui.dialog({ name: wer, text: { de: text }, options: options.map((de) => ({ de })), voice: false }); if (this.pruft) return; this.pruft = true; r.rede = 999;
    try {
      if (await D(M.frage, [M.ja, this.ctx.edition?.winter ? M.winter : M.nein]) !== 0) { ui.subtitle(wer, { de: M.weg }, 3000, { voice: false }); return; } let gut = 0;
      for (let i = 0; i < 3; i++) { let a, b, f, e; if (i === 0) { a = z(6, 9); b = z(12, 19); f = `${a} mal ${b}?`; e = a * b; } else if (i === 1) { a = z(2, 9) * 40; b = wahl([15, 25, 75]); f = `${b} Prozent von ${a}?`; e = a * b / 100; } else { a = z(12, 19); b = z(21, 79); f = `${a} zum Quadrat minus ${b}?`; e = a * a - b; }
        const L = new Set([e]); for (const d of [10, -10, i ? 5 : a, -7, 20, 3].sort(() => random() - .5)) if (L.size < 3 && e + d > 0) L.add(e + d); const l = [...L].sort((p, q) => p - q), k = await D(f, l.map((v) => String(v).replace('.', ','))); if (k < 0) return; const ok = l[k] === e; if (ok) gut++; this.ctx.audio?.play?.(ok ? 'collect' : 'error', { vol: .5 }); r.p.face(ok ? 'froh' : 'skeptisch', 2); if (i < 2) await D(ok ? M.richtig[i] : `${M.falsch[i]} Es sind ${String(e).replace('.', ',')}.`, []); }
      if (gut === 3) r.p.play('clap', { once: true }); this.ctx.bus.emit('schule:mathe', { gut }); await D(M.ende[gut], []);
    } finally { this.pruft = false; r.rede = 1; }
  }

  // ---------------------------------------------------------------- Katze
  katzeTick(dt, px, py, pz) {
    const { S, ctx } = this, e = this.e; let K = this.katze; if (e == null || e < 0) { if (K) K.k.object3d.visible = K.an = false; return; } const t = pz > 14.6 ? 'S' : pz < -14.8 ? 'N' : 'M'; if (!hatFlur(t, e)) { if (K) K.k.object3d.visible = K.an = false; return; }
    if (!K) { if (!takt.darf(ctx, 'schule-katze', 4)) return; const k = ctx.animals.make('katze', { auto: false, seed: 4, name: T.KATZE.name }); k.object3d.visible = false; ctx.scene.add(k.object3d); K = this.katze = { k, x: 0, y: 0, z: 0, h: 0, e: -9, t: 0, n: 0, pfad: null }; }
    const g = K.k.object3d, A = ACHSE[t], auf = () => S.haus.gruppen.get(K.trakt + K.e)?.visible;
    if (K.e !== e || K.trakt !== t && (!auf() || hypot(K.x - px, K.z - pz) > 14)) { // neue Etage: sie kommt zu irgendeiner Tür heraus, als wäre sie schon immer hier
      const L = zimmertueren(S, t, e).filter((q) => hypot(q.x - px, q.z - pz) > 3).sort((p, q) => hypot(p.x - px, p.z - pz) - hypot(q.x - px, q.z - pz)); K.e = e; K.trakt = t; K.y = Y[e]; const q = L[min(L.length - 1, random() * 3 | 0)]; if (q) { [K.x, K.z] = hinterTuer(q, .55); K.h = atan2(-q.n[0], -q.n[1]); K.pfad = [[...vorTuer(q, .9), q]]; } else { [K.x, K.z] = punkt(A, (A.von + A.bis) / 2, A.q); K.pfad = null; } K.t = .5; K.tu = 'idle'; K.k.play('idle'); this.setzeK(K); }
    K.an = !!auf(); g.visible = K.an; if (!K.an) return;
    if (K.t > 0) { K.t -= dt; if (K.t <= 0 && !K.pfad) { const s = laengs(A, K.x, K.z), z = Math.max(A.von + .6, min(A.bis - .6, s + (random() < .5 ? -1 : 1) * (2 + random() * 8))); K.pfad = [punkt(A, z, A.q + A.g * (.1 + random() * .5))]; K.v = random() < .2 ? 1.7 : .62; } }
    else if (K.pfad?.length) { const [x, z, q] = K.pfad[0], dx = x - K.x, dz = z - K.z, d = hypot(dx, dz); if (K.tu !== 'idle') { K.tu = 'idle'; K.k.play('idle'); } if (q) { const [X, Z] = this.b.w(q.x, q.z); S.tueren.anstossen(X, K.y + .1, Z, 1.1); if (q.offen < .3 && !K.durch) { this.setzeK(K); K.k.update(dt); return; } K.durch = true; }
      const [X, Z] = this.b.w(K.x + dx / (d || 1) * .4, K.z + dz / (d || 1) * .4), s = (K.v ?? .62) * dt; if (d < s + .03 || !q && ctx.world.collideCircle(X, Z, .1, K.y + .02, .3, .1).hit) { K.pfad.shift(); K.durch = false; if (!K.pfad.length) { K.pfad = null; K.t = 5 + random() * 12; K.tu = wahl(['sitzen', 'putzen', 'sitzen', 'liegen', 'schlafen']); K.k.play(K.tu); if (K.tu === 'schlafen') K.t += 12; } } else { K.x += dx / d * s; K.z += dz / d * s; const w = atan2(-dx, -dz); K.h += atan2(sin(w - K.h), cos(w - K.h)) * min(1, dt * 7); } } else K.t = .1;
    this.setzeK(K); K.k.update(dt);
  }
  setzeK(K) { const [X, Z] = this.b.w(K.x, K.z); K.k.object3d.position.set(X, K.y, Z); K.k.object3d.rotation.y = this.b.a(K.h); }
  streicheln() { const K = this.katze, { ctx } = this; if (!K) return; const p = ctx.player, g = K.k.object3d.position; p.heading = atan2(-(g.x - p.pos.x), -(g.z - p.pos.z)); p.anim('work', { once: true }); K.pfad = null; K.t = 7; K.tu = 'froh'; K.k.play('froh', { once: true, dauer: 3 }); ctx.animals.heart(this.wo.set(g.x, g.y + .4, g.z), 4); ctx.audio?.play?.('meow', { pos: g, vol: .7 }); const st = { ...ctx.save.get('tiere.gestreichelt', {}) }; st.katze = (st.katze ?? 0) + 1; ctx.save.set('tiere.gestreichelt', st); ctx.bus.emit('animal:pet', { kind: 'katze', name: T.KATZE.name, n: ++K.n, total: Object.values(st).reduce((a, c) => a + c, 0) }); ctx.ui.toast({ de: naechster(T.KATZE.satt) }); }

  // ---------------------------------------------------------------- Krippenspielprobe in der Aula (Ferien)
  /** Bühnenmitte: an der Stirnwand, Höhe kommt aus den Körpern der Einrichtung */
  buehne(R) { const x = (R.x0 + R.x1) / 2, { b, ctx } = this, h = (X, Z) => { const w = b.w(X, Z), y = ctx.world.ground(w[0], w[1], R.y + 1.3, .2).y; return y > R.y - .1 && y < R.y + 1.35 ? y : R.y; }; let z = R.z0 + 1.9; const y = h(x, z); let vor = z + 1.6; while (vor < R.z1 - 1.5 && h(x, vor) > R.y + .15) vor += .3; return { x, z, y, y0: R.y, vor: vor + .8 }; }
  probePlanen(f, ferien, e) {
    const z = this.S.zelle('M1W2'), soll = ferien && f.art !== 'leer' && e === 1 && z?.an; if (!soll) { if (this.probe && !z?.sicht) { this.probe.c?.dispose(); this.krippeWeg(); this.probe = null; } return; } if (this.probe) return;
    const { ctx, b } = this, P = this.probe = { c: null, leute: [], n: 0 }, B = this.buehne(z.R); P.B = B; const c = ctx.people.crowd(10, { outfits: ['bauer', 'magd', 'moench'], variants: 3, shadow: false, seed: 77, fern: 15, ruhig: true, look: (k) => ({ winter: false, age: 11 + k, beard: false }) }), it = c.bauen();
    const weiter = () => { if (c.gone || this.probe !== P) return; if (!takt.darf(ctx, 'schule-probe', 5)) { requestAnimationFrame(weiter); return; } const r = it.next(); if (!r.done) { requestAnimationFrame(weiter); return; }
      for (let i = 0; i < 8; i++) { const w = -1.25 + i / 7 * 2.5, x = B.x + sin(w) * 2.1, zz = B.z + .5 - cos(w) * 1.3, [X, Z] = b.w(x, zz), y = ctx.world.ground(X, Z, B.y + .4, .3).y; if (Math.abs(y - B.y) > .4 || ctx.world.collideCircle(X, Z, .18, y + .03, 1.2, .1).hit) continue; const h = i === 2 || i === 5 ? PI : atan2(-(B.x - x), -(B.z + 1.4 - zz)); P.leute.push({ x, y, z: zz }); c.set(i, { x: X, y, z: Z, heading: b.a(h), anim: ['idle', 'sing', 'point', 'sing', 'idle', 'talk', 'sing', 'arms'][i], seed: i * 7 + 3, scale: .92 }); } P.c = c; this.krippeHin(P, B); }; weiter();
  }
  krippeHin(P, B) { const g = P.krippe = new THREE.Group(), H = new THREE.MeshStandardMaterial({ color: '#7d5735', roughness: .9 }), S = new THREE.MeshStandardMaterial({ color: '#dcb75e', roughness: 1 }), T1 = new THREE.MeshStandardMaterial({ color: '#f3ede0', roughness: 1 }), m = (geo, mat, x, y, z, rz = 0) => { const q = new THREE.Mesh(geo, mat); q.position.set(x, y, z); q.rotation.z = rz; q.userData.noShadow = true; g.add(q); }; P.mat = [H, S, T1]; m(new THREE.BoxGeometry(.05, .34, .46), H, -.38, .5, 0, .35); m(new THREE.BoxGeometry(.05, .34, .46), H, .38, .5, 0, -.35); m(new THREE.BoxGeometry(.7, .05, .46), H, 0, .36, 0); for (const s of [-1, 1]) { m(new THREE.BoxGeometry(.05, .5, .05), H, s * .2, .2, .18, s * .5); m(new THREE.BoxGeometry(.05, .5, .05), H, s * .2, .2, -.18, s * .5); } m(new THREE.SphereGeometry(.34, 10, 6).scale(1, .38, .62), S, 0, .52, 0); m(new THREE.CapsuleGeometry(.075, .2, 3, 8).rotateZ(PI / 2), T1, 0, .68, 0); const [X, Z] = this.b.w(B.x, B.z + .75); g.position.set(X, B.y, Z); g.rotation.y = this.b.rot; g.scale.setScalar(.82); this.ctx.scene.add(g); }
  krippeWeg() { const P = this.probe; if (!P?.krippe) return; P.krippe.removeFromParent(); P.krippe.traverse((m) => m.geometry?.dispose()); for (const m of P.mat) m.dispose(); P.krippe = null; }
}
