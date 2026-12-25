// Startplätze der Rennstrecken: Zeichen auf dem Stadtplan, Schild am Straßenrand mit dem Rekord, und das Angebot, wenn man davor steht. Wird in rennen.js eingemischt (this = ctx.rennen).
import * as THREE from 'three';
import { STRECKEN, NAMEN } from './rennen-strecken.js';
import { zeit } from './rennen-rekorde.js';
const { hypot, sin, cos } = Math, HIER = 13, SICHT = 170;

export const TREFF = {
  _orte() { for (const id of NAMEN) { const D = STRECKEN[id], [x, z, h] = D.treff; this.ctx.map?.add?.({ id: 'rennen:' + id, art: 'rennen', x, z, name: { de: D.name }, was: `Rennen, ${D.art}`, text: { de: `${D.text} Start: ${D.wo}.` }, platz: { x: x + cos(h) * 5, z: z - sin(h) * 5, h }, knoepfe: [{ id: 'los', text: 'Rennen starten', fn: () => { this.ctx.map.close?.(); setTimeout(() => this.ruf(id), 250); } }] }); } },
  _weite(id) { const p = this.ctx.map?.wo ?? this.ctx.player.pos, [x, z] = STRECKEN[id].treff; return hypot(p.x - x, p.z - z); },
  /** Steht man an einem Startplatz: Rennen anbieten. Dazu das Schild */
  _hier(real) {
    const { ctx } = this, { ui, input: I, player: P } = ctx; if ((this.hT = (this.hT ?? 0) - real) <= 0) { this.hT = .3; let b = null, m = 1e9; for (const id of NAMEN) { const d = this._weite(id); if (d < m) { m = d; b = id; } } this.hier = !this.phase && !this.ruft && m < HIER && this.frei() && hypot(P.vehicle?.vel?.x ?? 0, P.vehicle?.vel?.z ?? 0) < 9 ? b : null; this._schild(m < SICHT ? b : m > SICHT + 40 ? null : this.schild?.id ?? null); }
    const an = this.hier && !this.phase && !this.ruft && !ctx.paused && !ui.isOpen?.(); if (an || this.hierAn) ui.prompt('rennen:hier', an ? { de: `Rennen fahren: ${STRECKEN[this.hier].name}` } : null, { key: 'talk' }); this.hierAn = !!an; if (an && I.pressed('talk')) { I.eat('talk'); const id = this.hier; this.hier = null; this.ruf(id); }
  },
  _schild(id) {
    const s = id ? this.rek.spitze(id) : null, text = s ? `Rekord ${zeit(s.t)}${s.n ? `, ${s.n}` : ', du'}` : 'Noch kein Rekord', alt = this.schild; if (alt?.id === id && alt.text === text || !alt && !id) return; if (alt) { alt.g.removeFromParent(); alt.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); alt.tex.dispose(); this.schild = null; } if (!id) return;
    const { ctx } = this, D = STRECKEN[id], [x0, z0, h] = D.treff, x = x0 + cos(h) * 6.6, z = z0 - sin(h) * 6.6, c = document.createElement('canvas'); c.width = 512; c.height = 288; const k = c.getContext('2d'), zeile = (t, y, px, f, art = '800') => { do k.font = `${art} ${px}px "Alegreya Sans", system-ui, sans-serif`; while (k.measureText(t).width > 470 && (px -= 3) > 14); k.fillStyle = f; k.fillText(t, 256, y); };
    k.fillStyle = '#f3ead6'; k.fillRect(0, 0, 512, 288); for (let i = 0; i < 32; i++) for (let y = 0; y < 2; y++) { k.fillStyle = i + y & 1 ? '#14110f' : '#f3ead6'; k.fillRect(i * 16, y * 16, 16, 16); k.fillRect(i * 16, 256 + y * 16, 16, 16); } k.textAlign = 'center'; k.textBaseline = 'middle'; zeile('RENNSTRECKE', 66, 34, '#b5392b'); zeile(D.name, 138, 76, '#14110f'); zeile(text, 214, 38, '#14110f', '600');
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; const g = new THREE.Group(), pf = new THREE.MeshStandardMaterial({ color: '#5a4632', roughness: .9 }); g.add(new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.63, .08).translate(0, 2.15, 0), new THREE.MeshStandardMaterial({ map: tex, roughness: .8 }))); for (const q of [-1.2, 1.2]) g.add(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.9, 6).translate(q, 1.45, -.09), pf));
    g.name = 'rennen-schild'; g.position.set(x, ctx.world.height(x, z), z); g.rotation.y = h; ctx.scene.add(g); this.schild = { id, text, g, tex };
  },
};
