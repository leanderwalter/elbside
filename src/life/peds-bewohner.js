// Die 14 Bewohner mit festem Platz: stehen, sitzen, angeln, fegen, malen – und reden in kleinen Gesprächen mit Auswahl (Texte in dialoge.js).
// Stand je Bewohner in save 'bewohner': { [id]: { male, geld: {…}, samen?, fertig? … } }. Bus: ped:bewohner {id, neu}.
import * as THREE from 'three';
import { BEWOHNER } from './dialoge.js';
import { edition } from '../core/edition.js';
import { TAU, PI } from './peds-netz.js';
const A = new THREE.Vector3(), B = new THREE.Vector3(), UM = 135, ALLE = 20;

/** Platz und Auftreten. ort(w): {x, z, h, y?, sitz?}; spiel: [Bewegung, Sekunden, Angaben?]…; zeit: [von, bis]; zeichne: Mitbringsel je Bild */
const PLATZ = {
  egon: { outfit: 'bauer', female: false, age: 68, hat: 'stroh', seed: 4401, ort: (w, b) => b.amWeg(314, 340, 2.2, 60), spiel: [['hips', 9], ['arms', 7], ['scan', 5], ['angry', 3]], zeit: [6, 21], zeichne: (D, p) => { D.an(p.m, 'gieskanne', .62, 0, -.1, 0, .6, 0, '#5b8f6a'); } },
  lindner: { outfit: 'anzug', female: true, age: 52, color: '#5b6f8f', seed: 4402, dinge: { koffer: 1 }, ort: (w) => { const q = { x: 1232, z: -152 }, y = w.ground(q.x, q.z, 12, 3).y; return { ...q, h: PI * .4, y }; }, spiel: [['arms', 8], ['phone', 6, { call: false }], ['sad', 4], ['scan', 6], ['no', 2]], zeit: [5, 23.5] },
  manne: { outfit: 'regen', female: false, age: 58, hat: 'cap', color: '#4d5f3a', seed: 4403, ort: (w, b) => b.amWasser(405, 925), spiel: [['fish', 30]], zeit: [4.5, 22], zeichne: (D, p, b) => { D.an(p.m, 'klappstuhl', .15, 0, .75); D.an(p.m, 'eimer', -.55, 0, .1, 0, .4, 0, '#d9c24a'); b.angeln(D, p); } },
  fehling: { outfit: 'anzug', female: false, age: 61, hat: 'zylinder', color: '#5a2f3d', seed: 4404, dinge: { buch: 1 }, ort: () => ({ x: -391.5, z: -9.5, h: PI * .72 }), spiel: [['talk', 7], ['point', 4], ['read', 7], ['nod', 2]], zeit: [8, 20] },
  emil: { outfit: 'kind', female: false, age: 9, height: 1.32, color: '#d9583b', seed: 4405, ort: (w, b) => b.amWeg(-152, 189, 1.3, 50), spiel: [['sad', 6], ['scan', 6], ['think', 4], ['shrug', 2]], zeit: [7, 20.5] },
  hanne: { outfit: 'oma', female: true, age: 71, color: '#6f8f7a', seed: 4406, ort: (w, b) => b.frei(199.5, -246.2, .15), spiel: [['scan', 8], ['point', 4], ['think', 5], ['scan', 6]], zeit: [6.5, 20.5] },
  ulf: { outfit: 'stadtknecht', female: false, age: 57, hat: 'gugel', seed: 4407, ort: (w, b) => b.frei(-13, 11, PI * .1), spiel: [['hips', 8], ['scan', 7], ['idle', 6]], zeit: [20.5, 5], zeichne: (D, p) => { p.handLinks.getWorldPosition(A); D.frei('laterne', A.x, A.y - .02, A.z, 0, p.h, Math.sin(p.peds.zeit * 1.7) * .08); } },
  kalle: { outfit: 'warnweste', female: false, age: 49, hat: 'cap', seed: 4408, ort: (w, b) => b.amWeg(-150, 6.5, 2.4, 30), spiel: [['sweep', 16], ['hips', 5], ['sweep', 14], ['think', 5]], zeit: [5.5, 18], zeichne: (D, p, b) => b.fegen(D, p) },
  mandy: { outfit: 'baecker', female: true, age: 27, seed: 4409, ort: (w, b) => b.frei(27.4, 41.6, PI * .95), spiel: [['drink', 6], ['phone', 8, { call: false }], ['arms', 7], ['drink', 5]], zeit: [6, 18.5] },
  horst: { outfit: 'opa', female: false, age: 77, hat: 'schaffner', seed: 4410, ort: (w, b) => b.amWeg(-186, 276, 1.6, 40), spiel: [['scan', 8], ['hips', 7], ['salute', 3], ['think', 6]], zeit: [6, 21] },
  thijs: { outfit: 'sport', female: false, age: 34, hat: 'fahrrad', color: '#ff8a1f', height: 1.96, seed: 4411, ort: (w, b) => b.amWeg(300, 650, 1.8, 120, 8), spiel: [['hips', 7], ['drink', 5], ['scan', 6], ['photo', 5]], zeit: [6, 21.5], zeichne: (D, p) => { D.an(p.m, 'rad', .85, 0, .15, 0, .35, -.09, '#ff7a1a'); D.an(p.m, 'koffer', 1.02, .42, .78, 0, .35, 0, '#2f6f8f', .6); } },
  lale: { outfit: 'student', female: true, age: 29, hat: 'barett', color: '#b8433a', seed: 4412, ort: (w, b) => b.frei(31, -20.5, -PI * .47), spiel: [['think', 6], ['malen', 9], ['think', 4], ['malen', 11], ['hips', 4]], zeit: [8, 19.5], trocken: true, zeichne: (D, p) => { D.an(p.m, 'staffelei', 0, 0, -.72, 0, PI, 0); if (p.anim === 'malen') { p.hand.getWorldPosition(A); D.stab('pedal', A.x, A.y, A.z, Math.sin(p.h), .3, Math.cos(p.h), '#b08a55', .6); } } },
  wenzel: { outfit: 'winter', female: false, age: 63, hat: 'muetze', seed: 4413, ort: (w, b) => b.aufBank(-395, 143), spiel: [['sit', 60, { seat: .45, pose: 2 }]], zeit: [7, 23] },
  gitti: { sommer: true /* im Winter stehen dort die Hütten */, outfit: 'magd', female: true, age: 55, hat: 'kopftuch', color: '#3f7d4d', seed: 4414, ort: (w, b) => b.frei(-37, 9.5, -.12, 1.3), spiel: [['hips', 7], ['wave', 3], ['arms', 7], ['cheer', 2]], zeit: [8, 18], zeichne: (D, p) => D.an(p.m, 'stand', 0, 0, -.95), koerper: (p) => ({ type: 'box', x: p.pos.x - Math.sin(p.h) * .95, z: p.pos.z - Math.cos(p.h) * .95, w: 2.7, d: 1.05, rot: p.h, y0: p.pos.y - .3, y1: p.pos.y + .95, kind: 'stand' }) },
};
import('./people-anim.js').then(({ ANIM, idle }) => { ANIM.malen ??= { up: 1, loop: 4, f(R, t, c) { idle(R, t, c); const a = Math.sin(t * 5.2) * .05, b = Math.sin(t * 1.57) * .09; R.arm(1, .1 + b, 1.22 + a * .8 + Math.sin(t * .8) * .06, -.42, .9, -.8, .3, .3); R.hand(1, .8); R.arm(-1, .16, 1, -.2, .8, -.8, .3, .4); R.hand(-1, .6); R.add(1, 0, b * .5); } }; }).catch(() => {});

export class Bewohner {
  constructor(peds) { this.p = peds; this.liste = BEWOHNER.map((b) => ({ ...b, platz: PLATZ[b.id], ped: null, lage: null, ruft: 3, takt: 0, i: 0 })); this.ball = null; this.daten = null; peds.ctx.bus.on('save:reset', () => { this.ballWeg(); this.daten = null; }); }
  get(id) { return this.liste.find((b) => b.id === id); }

  // --- Spielstand ---
  get buch() { return this.daten ??= this.p.ctx.save.get('bewohner', {}); }
  stand(id) { return { ...(this.buch[id] ?? {}) }; }
  merke(id, o) { const a = this.daten = { ...this.buch }; a[id] = { ...a[id], ...o }; this.p.ctx.save.set('bewohner', a); return a[id]; }
  get getroffen() { const a = this.buch; return this.liste.filter((b) => a[b.id]?.male).length; }

  // --- Plätze suchen ---
  /** neben einem Weg in der Nähe, Blick zum Weg */
  amWeg(x, z, ab, r, art) { const { netz, ctx } = this.p, n = ctx.world.roads.nearest(x, z, r, (e) => netz.dichte(e) > 0 && (art == null || e.c === art)) ?? ctx.world.roads.nearest(x, z, r, (e) => netz.dichte(e) > 0); if (!n) return this.frei(x, z, 0); const T = {}, L = []; for (const s of [1, -1]) for (const v of [0, 3, -3, 7, -7]) { netz.punkt(n.edge, n.s + v, s * (n.edge.w / 2 + ab - .9), T); L.push({ x: T.x, z: T.z, h: T.h + s * PI / 2, k: this.eng(T.x, T.z) + Math.abs(v) * .02 + Math.hypot(T.x - x, T.z - z) * .004 }); } L.sort((a, b) => a.k - b.k); return this.frei(L[0].x, L[0].z, L[0].h); }
  eng(x, z) { const w = this.p.ctx.world, y = w.height(x, z), c = w.collideCircle(x, z, .7, y + .1, 1.6, .4); return (c.hit ? 2 : 0) + (w.waterDepth(x, z) > .02 ? 9 : 0) + Math.abs(w.height(x + .7, z) - y) + Math.abs(w.height(x, z + .7) - y); }
  frei(x, z, h, r = .5) { const w = this.p.ctx.world, c = w.collideCircle(x, z, r, w.height(x, z) + .1, 1.6, .4); return { x: c.x, z: c.z, h }; }
  /** Ufer: von (x,z) aus die nächste Stelle, wo zwei Meter weiter Wasser ist */
  amWasser(x, z) { const w = this.p.ctx.world; for (let r = 0; r < 90; r += 2) for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (w.waterDepth(px, pz) > .02) continue; for (let k = 0; k < 12; k++) { const h = k / 12 * TAU, fx = -Math.sin(h), fz = -Math.cos(h); if (w.waterDepth(px + fx * 1.6, pz + fz * 1.6) > .05 && w.waterDepth(px + fx * 6, pz + fz * 6) > .3 && Math.abs(w.height(px, pz) - (w.waterLevel(px + fx * 2, pz + fz * 2) ?? 0)) < 1.4 && !w.collideCircle(px, pz, .5, w.height(px, pz) + .1, 1.6, .4).hit) return { x: px, z: pz, h }; } } return { x, z, h: PI }; }
  aufBank(x, z) { let b = null, m = 1e9; for (const o of this.p.orte.im(x, z, 60, 'bank')) { const d = (o.x - x) ** 2 + (o.z - z) ** 2; if (d < m) { m = d; b = o; } } return b ? { x: b.bx, z: b.bz, h: b.h, sitz: b } : this.amWeg(x, z, 1.6, 40); }

  // --- jedes Bild ---
  daheim(b) { const h = this.p.ctx.sky?.hour ?? 14, [u, v] = b.platz.zeit; return !(u < v ? h >= u && h < v : h >= u || h < v) || b.platz.trocken && this.p.nass || b.platz.sommer && edition.winter; }
  update(dt, s) {
    const { p: P } = this, { ctx } = P;
    for (const b of this.liste) {
      const L = b.lage ??= b.platz.ort(ctx.world, this), d = Math.hypot(L.x - s.x, L.z - s.z), zu = P.sperren.size > 0 && P.gesperrt(L.x, L.z), weg = zu || this.daheim(b);
      if (!b.ped) { if (!weg && d < UM && !P.gebautJetzt && !P.gesperrt(L.x, L.z) && (d > 22 || P.zeit < P.frischBis + 1 || P.sicht(L.x, (L.y ?? ctx.world.height(L.x, L.z)) + 1, L.z))) this.kommt(b); continue; }
      if (d > UM + 45 || zu && !b.ped.offen || weg && !b.ped.offen && (d > 60 || P.sicht(b.ped.pos.x, b.ped.pos.y + 1, b.ped.pos.z))) { this.geht(b); continue; }
      this.lebt(b, dt, s, d);
    }
    this.ballt(dt, s);
  }
  kommt(b) {
    const L = b.lage, a = b.platz, P = this.p; P.gebautJetzt = true; const p = b.ped = P.akteur({ typ: 'bewohner', art: b.id, name: b.name, outfit: a.outfit, female: a.female, age: a.age, hat: a.hat, color: a.color, height: a.height, seed: a.seed, dinge: a.dinge, haengt: b.id === 'ulf', x: L.x, z: L.z, h: L.h, y: L.y != null ? L.y + .3 : undefined }); p.bewohner = b; p.tempo = 1.1; b.i = 0; b.takt = 0;
    if (L.sitz) this.sitzen(b); if (a.koerper) b.koerper = P.ctx.world.addCollider(a.koerper(p));
  }
  sitzen(b) { const p = b.ped, L = b.lage; if (L.sitz.besetzt && L.sitz.besetzt !== p && L.sitz.besetzt.aktiv) this.p.entlassen(L.sitz.besetzt); L.sitz.besetzt = p; p.sitz = L.sitz; p.pos.x = L.x; p.pos.z = L.z; p.h = p.hz = L.h; p.vx = p.vz = 0; b.takt = 0; }
  geht(b) { const p = b.ped; b.ped = null; this.p.ctx.ui?.marker?.('bewohner:' + b.id, null); if (b.koerper) { this.p.ctx.world.removeCollider(b.koerper); b.koerper = null; } if (b.lage.sitz?.besetzt === p) b.lage.sitz.besetzt = null; if (p.aktiv) this.p.entlassen(p); b.lage = b.platz.ort === PLATZ.lindner.ort ? null : b.lage; }
  lebt(b, dt, s, d) {
    const p = b.ped, L = b.lage, P = this.p, { ctx } = P; if (!p.aktiv) { b.ped = null; return; }
    if (p.zustand === 'fremd' && !p.auftrag && !p.sitz) { // nach einem Schreck wieder an den Platz
      const x = L.x - p.pos.x, z = L.z - p.pos.z, w = Math.hypot(x, z); if (w > .45) { if (p.anim !== p.grundhaltung()) p.stille(); p.auftrag = { x: L.x, z: L.z, v: 1.2, nah: .25, dann: () => { p.hz = L.h; b.takt = 0; if (L.sitz) this.sitzen(b); } }; } else p.hz = p.dreht ?? L.h; }
    if (p.zustand === 'fremd' && !p.auftrag && !p.offen && (b.takt -= dt) <= 0) { const a = b.platz.spiel[b.i++ % b.platz.spiel.length]; b.takt = a[1] * (.8 + P.rnd() * .5); p.spiel(a[0], a[2] ?? {}); }
    // ruft einem etwas zu, bis man sich kennt; danach seltener
    const st = this.buch[b.id], frei = !p.offen && !ctx.ui?.isOpen?.() && p.zustand === 'fremd'; if (d < 11 && (b.ruft -= dt) < 0 && frei && !ctx.player.vehicle) { b.ruft = (st?.male ? 45 : 16) + P.rnd() * 10; p.sage(b.ruf[P.rnd() * b.ruf.length | 0], 3.6); p.blick(P.spielerKopf); p.guck = 3; }
    const zeigen = !st?.male && d < 55 && d > 3 && !ctx.minigames?.active; if (zeigen !== !!b.marke) { b.marke = zeigen; if (!zeigen) ctx.ui?.marker?.('bewohner:' + b.id, null); } if (zeigen) { const m = b.punkt ??= { x: 0, y: 0, z: 0, label: b.name, icon: 'person', color: '#e9b44c', edge: false, max: 60 }; m.x = p.pos.x; m.y = p.pos.y + p.groesse + .55; m.z = p.pos.z; ctx.ui?.marker?.('bewohner:' + b.id, m); }
  }
  /** Mitbringsel, nachdem die Figuren stehen */
  zeichnen() { const D = this.p.dinge; for (const b of this.liste) { const p = b.ped; if (p?.aktiv && b.platz.zeichne && p.o3.visible && (p.zustand === 'fremd' || p.zustand === 'reden')) { const h = p.h; if (b.id === 'gitti' || b.id === 'lale' || b.id === 'thijs' || b.id === 'manne' || b.id === 'egon') this.fest(p, b.lage); b.platz.zeichne(D, p, this, b); p.h = h; } } }
  /** Stand, Staffelei, Stuhl bleiben stehen, auch wenn der Mensch sich umdreht */
  fest(p, L) { p.m.makeRotationY(L.h).setPosition(L.x, p.pos.y, L.z); }
  angeln(D, p) {
    p.hand.getWorldPosition(A); const fx = -Math.sin(p.h), fz = -Math.cos(p.h), z = this.p.zeit, biss = Math.max(0, Math.sin(z * .21) - .93) * 14, n = .62 + Math.sin(z * .7) * .02 - biss * .12 * (1 + Math.sin(z * 31)); D.stab('angel', A.x, A.y - .12, A.z, fx, n, fz); const l = Math.hypot(1, n), tx = A.x + fx / l * 3.4, ty = A.y - .12 + n / l * 3.4, tz = A.z + fz / l * 3.4, px = p.pos.x + fx * 7.5, pz = p.pos.z + fz * 7.5, y = this.p.ctx.world.waterLevel(px, pz) ?? p.pos.y - .5; D.leine(tx, ty, tz, px, y + .03, pz, .15 - biss * .1); D.frei('melonenstueck', px, y + .04 - biss * .05 * Math.abs(Math.sin(z * 17)), pz, PI / 2, z, 0, '#ff5a3c', .3);
  }
  fegen(D, p) { if (p.anim !== 'sweep') { D.an(p.m, 'besen', .34, 0, -.12, .1, .3, .06); return; } p.hand.getWorldPosition(A); p.handLinks.getWorldPosition(B); let dx = B.x - A.x, dy = B.y - A.y, dz = B.z - A.z; const l = Math.hypot(dx, dy, dz) || 1; if (dy > -.05) dy = -.3; const y = p.pos.y + .01, k = (A.y - y) / -dy; D.stab('besen', A.x + dx * Math.min(k, 6), y, A.z + dz * Math.min(k, 6), -dx / l, -dy / l, -dz / l); if (this.p.nahAmSpieler(p, 30) && this.p.rnd() < .06) this.p.staub({ x: A.x + dx * k, y, z: A.z + dz * k }, 1, .5); }

  // --- Gespräch ---
  async gespraech(p) {
    const b = p.bewohner, P = this.p, { ctx } = P, { ui, player, save, audio } = ctx; if (P.offen) return; P.offen = p.offen = true; const vorher = this.stand(b.id); let st = this.merke(b.id, {}), id = b.start(vorher), n = 0, tat = null; ctx.ui.marker?.('bewohner:' + b.id, null); b.marke = false;
    p.stumm(); p.zustand = 'reden'; p.danach = 'fremd'; p.t = 0; p.dauer = 1; ctx.bus.emit('ped:talk', { ped: p }); player.lock?.('peds');
    try {
      while (id && n++ < 12) {
        const k = b.knoten[id]; if (!k) break; if (!p.sitz && b.id !== 'manne') p.spiel(id.startsWith('d') || n % 3 ? 'talk' : 'arms', {}); p.figur.speak?.(Math.min(6, .6 + String(k.text).length * .045));
        const ton = audio?.voice?.({ seed: b.platz.seed, female: b.platz.female, age: b.platz.age }, k.text, { dialog: true, vol: .9 }), i = await ui.dialog({ name: b.name, text: k.text, options: k.wahl ? k.wahl.map((w) => w.t) : ['Bis dann.'], portrait: p.figur, voice: false }), w = k.wahl?.[i]; ton?.stop?.(.08); if (!w) break;
        if (w.geld) { const g = `${id}${i}`; if (!st.geld?.[g]) { st = this.merke(b.id, { geld: { ...st.geld, [g]: 1 } }); save.addMoney(w.geld, b.name); audio?.play?.('coin', { vol: .6 }); } }
        if (w.merke) st = this.merke(b.id, { [w.merke]: true }); if (w.tat) tat = w.tat; if (w.tipp) { const o = P.zielVon(w.tipp); if (o && ctx.map?.setRoute) { ctx.map.setRoute(o.x, o.z, { label: o.label }); ui.toast?.(`Auf der Karte: ${o.label}`, { icon: 'karte' }); audio?.play?.('chime', { vol: .5 }); } }
        id = w.zu;
      }
    } finally { player.unlock?.('peds'); P.offen = p.offen = false; p.t = 9; p.dauer = 0; b.takt = 0; b.ruft = 30; p.blick(null); }
    const neu = !vorher.male; if (neu) { this.merke(b.id, { male: true }); audio?.play?.('notify', { vol: .4 }); const m = this.getroffen; if (m < this.liste.length) ui.toast?.(`${b.name} kennengelernt (${m} von ${this.liste.length})`, { icon: 'person' }); else { save.addMoney(ALLE, 'Alle Bewohner'); ui.toast?.(`Alle ${m} Originale kennengelernt. ${ALLE} € Kaffeekasse!`, { icon: 'stern', ms: 6000 }); audio?.play?.('success', { vol: .7 }); } } ctx.bus.emit('ped:bewohner', { id: b.id, neu });
    if (tat === 'ball') this.ballSuchen(b);
  }

  // --- Emils Ball ---
  ballSuchen(b) {
    const { ctx, rnd } = this.p, w = ctx.world, L = b.lage; ctx.ui.toast?.(this.ball ? 'Günter liegt noch da, wo er liegt.' : 'Finde Günter, den gelben Ball. F schießt ihn zurück zu Emil.', { icon: 'ball' }); if (this.ball) return; let x = L.x + 34, z = L.z + 12;
    for (let i = 0; i < 60; i++) { const a = rnd() * TAU, r = 32 + rnd() * 26, u = L.x + Math.cos(a) * r, v = L.z + Math.sin(a) * r, y = w.height(u, v), g = w.ground(u, v, 1e9, .5); if (g.kind === 'building' || w.waterDepth(u, v) > 0 || w.collideCircle(u, v, 1, y + .1, 1.5, .3).hit || Math.abs(w.height(u + 1.5, v) - y) + Math.abs(w.height(u, v + 1.5) - y) > .35 || ctx.world.roads.nearest(u, v, 5, (e) => e.c < 5)) continue; const q = ctx.world.roads.nearest(u, v, 16, (e) => this.p.netz.dichte(e) > 0); if (!q) continue; x = u; z = v; break; }
    const g = ctx.player.addProp({ x, z, r: .125, bounce: .6, roll: .3, mesh: new THREE.Mesh(this.p.dinge.netz('fussball').geometry, this.gelb ??= new THREE.MeshStandardMaterial({ vertexColors: true, color: '#ffcf33', roughness: .5 })) }); g.mesh.castShadow = true; g.mesh.scale.setScalar(1.14);
    this.ball = { g, b: g.ball, t: 0, start: { x, z }, von: b }; // Treten und Dribbeln macht die Spielfigur (F)
  }
  ballWeg() { const k = this.ball; if (!k) return; k.g.remove(); this.ball = null; this.p.ctx.ui?.marker?.('emil:ball', null); this.p.ctx.ui?.marker?.('emil:ziel', null); }
  ballt(dt, s) {
    const k = this.ball; if (!k) return; const { ctx } = this.p, b = k.b, w = ctx.world, d = Math.hypot(b.x - s.x, b.z - s.z); k.t += dt; if (d > 260) return this.ballWeg();
    if (w.waterDepth(b.x, b.z) > .1) { if ((k.nass = (k.nass ?? 0) + dt) > 2.5) { k.nass = 0; b.x = k.start.x; b.z = k.start.z; b.y = w.height(b.x, b.z) + .3; b.vx = b.vy = b.vz = 0; k.g.sleep = 0; ctx.ui.toast?.('Günter kann nicht schwimmen. Er liegt wieder am Anfang.', { icon: 'ball' }); } } else k.nass = 0;
    const e = k.von.ped, L = k.von.lage, z = Math.hypot(b.x - L.x, b.z - L.z), nah = d < 32 || k.t > 45; ctx.ui.marker?.('emil:ball', nah && d > 2 ? { x: b.x, y: b.y + .7, z: b.z, label: 'Günter', icon: 'ball', color: '#ffd24a' } : null); ctx.ui.marker?.('emil:ziel', d < 9 && z > 5 ? { x: L.x, y: w.height(L.x, L.z) + 2, z: L.z, label: 'Emil', icon: 'person', color: '#e9b44c' } : null);
    if (z < 3.4 && e?.aktiv && !ctx.ui.isOpen?.() && e.zustand === 'fremd') { this.ballWeg(); this.merke('emil', { fertig: true, sucht: false }); e.spiel('cheer', {}); this.get('emil').takt = 4; e.sage('Günter!! Du hast Günter gefunden! Du bist ab jetzt im Verein!', 4.2); ctx.save.addMoney(4, 'Emil'); ctx.audio?.play?.('success', { vol: .6 }); this.p.wirbel('stern', e.pos, 14, null, { h: 1.2 }); ctx.ui.toast?.('Emil schenkt dir sein Eisgeld: 4 €', { icon: 'ball' }); ctx.bus.emit('ereignis:end', { id: 'emil', ok: true }); }
  }
}

