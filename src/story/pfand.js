// Pfand: Dosen, Beutel und Kästen am Straßenrand, immer nur ein paar in der Nähe. Hinlaufen steckt ein, Bäcker, Kiosk, Imbiss und Tankstelle zahlen aus (Taste „reden“ vor der Tür).
// ctx.pfand = { n, wert (Euro in der Tasche), platz, weg() (Weg zur nächsten Annahme) }. Spielstand 'pfand': {n, wert}. Ereignis: pfand:abgabe {n, geld}
import * as THREE from 'three';
import { ding, fuege, kiste, rohr, scheinMat } from './collectibles-bau.js';
import { ARTEN, LAEDEN } from './shop-orte.js';
import { obj, zahl } from './shop-stand.js';
import { PFAND } from './jobs-lohn.js';
import { gestoert } from './waffenhandel.js';
import { takt } from '../core/takt.js';
const { hypot, random, PI, sin, cos, min, round } = Math, rund = (x) => round(x * 100) / 100, M = new THREE.Matrix4();
const NAH = 6, WEG = 110, ANNAHME = LAEDEN.filter((l) => ['baecker', 'kiosk', 'imbiss', 'tanke'].includes(l.art));
const flasche = (x, z, f = '#4a2f17') => [rohr(.034, .034, .15, f, x, .075, z), rohr(.014, .032, .06, f, x, .18, z), rohr(.014, .014, .05, f, x, .23, z), rohr(.035, .035, .06, '#e8dcb4', x, .08, z)], dose = (x, z, f) => [rohr(.033, .033, .115, f, x, .0575, z), rohr(.028, .033, .01, '#c9ccce', x, .12, z)];
const SORTEN = [
  { name: 'Zwei Dosen', wert: PFAND.dosen, bau: () => [...dose(-.06, 0, '#b5392b'), ...dose(.05, .04, '#2f6b60')] },
  { name: 'Ein Beutel Flaschen', wert: PFAND.beutel, bau: () => [rohr(.15, .11, .17, '#e6dcc4', 0, .085, 0), rohr(.153, .15, .02, '#b5392b', 0, .16, 0), ...flasche(-.07, .03), ...flasche(.01, -.06, '#2f5a3a'), ...flasche(.07, .04)] },
  { name: 'Ein voller Kasten', wert: PFAND.kasten, bau: () => [kiste(.4, .2, .3, '#b5392b', 0, .1, 0), kiste(.405, .06, .305, '#f3ead6', 0, .1, 0), ...[-.13, -.04, .05, .14].flatMap((x) => [-.09, 0, .09].flatMap((z) => flasche(x, z)))] },
];

export default {
  id: 'pfand', platz: PFAND.platz,
  init(ctx) {
    this.ctx = ctx; this.da = []; this.pause = 2; this.netze = SORTEN.map(() => null); this.grp = new THREE.Group(); this.grp.name = 'pfand'; ctx.scene.add(this.grp);
    this.schein = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), scheinMat(), NAH); this.schein.frustumCulled = false; this.schein.count = 0; this.schein.renderOrder = 5; this.grp.add(this.schein);
    this.lade(); ctx.bus.on('save:reset', () => this.lade());
    for (const l of ANNAHME) ctx.interact.add({ x: l.x, z: l.z, r: 3, key: 'talk', label: () => ({ de: `Pfand abgeben: ${ctx.ui.geld(this.wert)}` }), enabled: () => this.n > 0, action: () => this.abgeben(l) });
  },
  lade() { const s = obj(this.ctx.save.get('pfand', {})); this.n = min(PFAND.platz, zahl(s.n)); this.wert = this.n ? zahl(s.wert) : 0; },
  merke() { this.ctx.save.set('pfand', { n: this.n, wert: this.wert }); },
  annahme() { const p = this.ctx.player.pos; return ANNAHME.map((l) => ({ l, d: hypot(l.x - p.x, l.z - p.z) })).sort((a, b) => a.d - b.d)[0]; },
  weg() { const { l } = this.annahme(), name = `${ARTEN[l.art].kurz}, ${l.wo}`; this.ctx.map?.setRoute?.(l.x, l.z, { label: { de: name }, eigen: true }); this.ctx.ui.toast({ de: `Pfandannahme: ${name}.` }, { icon: 'weg' }); },

  einstecken(o) {
    const { ui, audio, save } = this.ctx, S = SORTEN[o.sorte]; if (this.n >= PFAND.platz) { if (!this.gemeckert) { this.gemeckert = true; ui.toast({ de: 'Die Tasche ist voll. Erst abgeben, dann weiterbücken.' }, { icon: 'muenze' }); } return; }
    this.entferne(o); this.n++; this.wert = rund(this.wert + S.wert); this.merke(); audio?.play?.('glass', { pos: o, vol: .35 });
    if (!save.get('pfand.kennt')) { save.set('pfand.kennt', 1); ui.toast({ de: `${S.name}, ${ui.geld(S.wert)} Pfand. Bäcker, Kiosk, Imbiss und Tankstelle nehmen so was zurück.` }, { icon: 'muenze', ms: 7000 }); }
    else if (this.n < PFAND.platz) ui.toast({ de: `${S.name}: ${ui.geld(S.wert)}. Tasche ${this.n} von ${PFAND.platz}.` }, { icon: 'muenze', ms: 2200 });
    else { const { l, d } = this.annahme(); ui.toast({ de: `Tasche voll, ${ui.geld(this.wert)}. Nächste Annahme: ${ARTEN[l.art].kurz}, ${l.wo}, ${round(d / 10) * 10} m.` }, { icon: 'muenze', ms: 7000 }); }
  },
  abgeben(l) {
    const { ui, audio, save, bus } = this.ctx, n = this.n, voll = n >= PFAND.platz, geld = rund(this.wert + (voll ? PFAND.voll : 0)); if (!n) return; this.n = this.wert = 0; this.gemeckert = false; this.merke(); save.addMoney(geld, 'pfand'); audio?.play?.('cash', { vol: .5 });
    ui.toast({ de: `${ARTEN[l.art].wer} zählt nach: ${ui.geld(geld)}${voll ? `, davon ${ui.geld(PFAND.voll)} für die volle Tasche` : ''}.` }, { icon: 'muenze', ms: 4200 }); bus.emit('pfand:abgabe', { n, geld });
  },

  entferne(o) { o.netz.removeFromParent(); this.da.splice(this.da.indexOf(o), 1); },
  /** freie Stelle neben einer Straße oder einem Weg, 22 bis 60 m entfernt */
  stelle(p) {
    const { world } = this.ctx, a = random() * 2 * PI, d = 22 + random() * 38, q = world.roads.nearest(p.x + sin(a) * d, p.z + cos(a) * d, 30, (e) => !e.br && !e.tu); if (!q) return null; const o = (q.edge.w / 2 + .6) * (random() < .5 ? 1 : -1), x = q.x + cos(q.heading) * o, z = q.z - sin(q.heading) * o;
    if (hypot(x - p.x, z - p.z) < 16 || this.da.some((k) => hypot(k.x - x, k.z - z) < 12) || world.waterLevel(x, z) != null || world.buildingAt(x, z)) return null; const h = world.height(x, z); return world.collideCircle(x, z, .35, h, 1, .2).hit ? null : { x, z, y: world.ground(x, z, h + .5).y };
  },
  lege(p) {
    let o = null; for (let k = 0; k < 6 && !o; k++) o = this.stelle(p); if (!o || !takt.darf(this.ctx, 'pfand', 2)) return false; const t0 = performance.now(); const w = random(), i = w < .45 ? 0 : w < .85 ? 1 : 2;
    const netz = ding(this.netze[i] ??= fuege(SORTEN[i].bau())); netz.position.set(o.x, o.y, o.z); netz.rotation.y = random() * 6; this.grp.add(netz); this.da.push({ ...o, sorte: i, netz }); takt.nimm(this.ctx, performance.now() - t0); return true;
  },
  /** nicht, während etwas anderes die Bühne hat */
  frei() { return !gestoert(this.ctx) && !this.ctx.rennen?.lauf; },
  update(dt) {
    const { player, sky } = this.ctx, v = player.vehicle, p = v?.pos ?? player.pos, tempo = v ? hypot(v.vel.x, v.vel.z) : 0; if (!(this.grp.visible = this.frei())) return;
    const nahDran = !v || (v.kind === 'bike' || v.kind === 'moto') && tempo < 6; for (const o of [...this.da]) { const d = hypot(o.x - p.x, o.z - p.z); if (d > WEG) this.entferne(o); else if (nahDran && d < 1.5 && Math.abs(o.y - p.y) < 1.6) this.einstecken(o); }
    if ((this.pause -= dt) <= 0) this.pause = this.da.length < NAH && tempo < 9 && this.lege(p) ? PFAND.pause : .5;
    const S = this.schein; S.count = this.da.length; this.da.forEach((o, i) => S.setMatrixAt(i, M.makeScale(.9, .9, .9).setPosition(o.x, o.y + .2, o.z))); S.instanceMatrix.needsUpdate = true; S.material.uniforms.zeit.value += dt; S.material.uniforms.nacht.value = sky?.night ?? 0;
  },
};
