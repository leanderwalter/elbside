// Treffpunkte der Rennstrecken: Zeichen auf dem Stadtplan, Schild am Straßenrand mit dem Rekord, und das Treffen vor dem Rennen. Wird in rennen.js eingemischt (this = ctx.rennen).
// this.treff = { id, da (selbst dort), seit } solange man unterwegs zum Treffpunkt ist; this.phase ist dann noch null, man fährt also ganz normal durch die Stadt.
import * as THREE from 'three';
import { STRECKEN, NAMEN } from './rennen-strecken.js';
import { zeit } from './rennen-rekorde.js';
const { hypot, sin, cos, round } = Math, DA = 32, HIER = 13, SICHT = 170, weit = (m) => m > 950 ? (m / 1000).toFixed(1).replace('.', ',') + ' km' : round(m / 10) * 10 + ' m';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const TREFF = {
  treff: null,
  _orte() { for (const id of NAMEN) { const D = STRECKEN[id], [x, z, h] = D.treff; this.ctx.map?.add?.({ id: 'rennen:' + id, art: 'rennen', x, z, name: { de: D.name }, was: `Rennen, ${D.art}`, text: { de: `${D.text} Treffpunkt: ${D.wo}.` }, platz: { x: x + cos(h) * 5, z: z - sin(h) * 5, h }, knoepfe: [{ id: 'los', text: 'Rennen ansetzen', fn: () => { this.ctx.map.close?.(); setTimeout(() => this.ruf(id), 250); } }] }); } },
  _weite(id) { const p = this.ctx.map?.wo ?? this.ctx.player.pos, [x, z] = STRECKEN[id].treff; return hypot(p.x - x, p.z - z); },
  _treffAn(id) {
    const { ctx } = this, D = STRECKEN[id], [x, z] = D.treff; this.treff = { id, da: false, seit: performance.now() }; this.sendT = 0; this.andere.clear(); if (ctx.menu?.open) ctx.menu.resume(); ctx.map?.close?.();
    ctx.ui.marker('rennen:treff', { x, z, label: { de: 'Treffpunkt' }, icon: 'flagge', color: '#c8372b' }); ctx.map?.setRoute?.(x, z, { label: { de: `Treffpunkt ${D.name}` } }); this._anzeige(true); if (this._weite(id) > DA) ctx.ui.toast({ de: `Treffpunkt: ${D.wo}. Fahr hin, dann geht’s los.` }, { icon: 'flagge' }); return true;
  },
  _treffWeg() { if (!this.treff) return; const { ui, map } = this.ctx; this.treff = null; ui.marker('rennen:treff', null); map?.clearRoute?.(); this._anzeigeWeg(); ui.prompt('rennen:treff', null); ui.prompt('rennen:hin', null); },
  _treffen(real, j) {
    const { ctx, treff: T } = this, { ui, input: I } = ctx, Z = this.raum, D = STRECKEN[T.id], d = this._weite(T.id), da = T.da = d < DA; if (!this.chef && (!Z || !Z.leute.has(this.von) || j - (T.ruf ?? T.seit) > 12000)) { ui.toast({ de: 'Das Treffen fällt aus.' }, { icon: 'flagge' }); return this.aus(true); }
    if ((this.sendT -= real) <= 0) { this.sendT = 1; if (Z) { if (this.chef) this._sende({ w: 'ruf', s: T.id, a: 0 }); this._sende({ w: 'da', b: false, d: round(d) }); } }
    const L = Z ? [...Z.leute].map(([id, m]) => ({ id, name: m.name, platz: m.platz, q: this.andere.get(id) })) : [], fehlt = L.filter((q) => !q.q || !q.q.nein && !(q.q.d < DA)), frei = this.frei() && !ctx.paused && !ui.isOpen?.();
    ui.prompt('rennen:hin', !da && frei && d > 150 ? { de: 'Sofort zum Treffpunkt' } : null, { key: 'skip' }); if (!da && frei && d > 150 && I.pressed('skip')) { I.eat('skip'); const [x, z, h] = D.treff; ctx.map?.sofort?.({ x: x + cos(h) * 5, z: z - sin(h) * 5, h, name: { de: D.wo } }); return; }
    const kann = this.chef && da && frei && fehlt.length > 0; ui.prompt('rennen:treff', kann && !this.ruft ? { de: 'Jetzt starten, alle an den Start' } : null, { key: 'talk' }); if (kann && !this.ruft && I.pressed('talk')) { I.eat('talk'); return void this._auf(T.id); }
    if (this.chef && da && frei && !fehlt.length) { T.los ??= j; if (j - T.los > (Z ? 1200 : 500)) return void this._auf(T.id); } else T.los = null;
    this._zeile(da ? fehlt.length ? 'Du bist da' : 'Alle da' : `Noch ${weit(d)}`, `${D.name} · ${D.wo}`, L.map((q) => `<i style="--f:${this.FARBE[q.platz] ?? this.FARBE[0]}">${esc(q.name)}<em>${!q.q ? 'noch keine Antwort' : q.q.nein ?? (q.q.d < DA ? 'ist da' : Number.isFinite(q.q.d) ? weit(q.q.d) : 'kommt')}</em></i>`).join(''));
  },
  /** Steht man ohne Verabredung an einem Treffpunkt: Rennen anbieten. Dazu das Schild */
  _hier(real) {
    const { ctx } = this, { ui, input: I, player: P } = ctx; if ((this.hT = (this.hT ?? 0) - real) <= 0) { this.hT = .3; let b = null, m = 1e9; for (const id of NAMEN) { const d = this._weite(id); if (d < m) { m = d; b = id; } } this.hier = !this.treff && !this.phase && !this.ruft && m < HIER && this.frei() && hypot(P.vehicle?.vel?.x ?? 0, P.vehicle?.vel?.z ?? 0) < 9 ? b : null; this._schild(m < SICHT ? b : m > SICHT + 40 ? null : this.schild?.id ?? null); }
    const an = this.hier && !this.phase && !this.treff && !this.ruft && !ctx.paused && !ui.isOpen?.(); if (an || this.hierAn) ui.prompt('rennen:hier', an ? { de: `Rennen fahren: ${STRECKEN[this.hier].name}` } : null, { key: 'talk' }); this.hierAn = !!an; if (an && I.pressed('talk')) { I.eat('talk'); const id = this.hier; this.hier = null; this.ruf(id); }
  },
  _schild(id) {
    const s = id ? this.rek.spitze(id) : null, text = s ? `Rekord ${zeit(s.t)}${s.n ? `, ${s.n}` : ', du'}` : 'Noch kein Rekord', alt = this.schild; if (alt?.id === id && alt.text === text || !alt && !id) return; if (alt) { alt.g.removeFromParent(); alt.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); alt.tex.dispose(); this.schild = null; } if (!id) return;
    const { ctx } = this, D = STRECKEN[id], [x0, z0, h] = D.treff, x = x0 + cos(h) * 6.6, z = z0 - sin(h) * 6.6, c = document.createElement('canvas'); c.width = 512; c.height = 288; const k = c.getContext('2d'), zeile = (t, y, px, f, art = '800') => { do k.font = `${art} ${px}px "Alegreya Sans", system-ui, sans-serif`; while (k.measureText(t).width > 470 && (px -= 3) > 14); k.fillStyle = f; k.fillText(t, 256, y); };
    k.fillStyle = '#f3ead6'; k.fillRect(0, 0, 512, 288); for (let i = 0; i < 32; i++) for (let y = 0; y < 2; y++) { k.fillStyle = i + y & 1 ? '#14110f' : '#f3ead6'; k.fillRect(i * 16, y * 16, 16, 16); k.fillRect(i * 16, 256 + y * 16, 16, 16); } k.textAlign = 'center'; k.textBaseline = 'middle'; zeile('TREFFPUNKT RENNEN', 66, 34, '#b5392b'); zeile(D.name, 138, 76, '#14110f'); zeile(text, 214, 38, '#14110f', '600');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const g = new THREE.Group(), pf = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: .9 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.63, .08).translate(0, 2.15, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }))); for (const q of [-1.2, 1.2]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.9, 6).translate(q, 1.45, -.09), pf));
    g.name = 'rennen-schild'; g.position.set(x, ctx.world.height(x, z), z); g.rotation.y = h; ctx.scene.add(g); this.schild = { id, text, g, tex };
  },
};
