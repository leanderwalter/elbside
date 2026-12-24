// Sprechblasen als scharfe Canvas-Sprites. Ein kleiner Vorrat wird wiederverwendet.
import * as THREE from 'three';
const FONT = 30, PAD = 24, MAXW = 460, LH = 38, K = 1.0, pool = []; const w = new THREE.Vector3();
const round = (g, x, y, a, b, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + a, y, x + a, y + b, r); g.arcTo(x + a, y + b, x, y + b, r); g.arcTo(x, y + b, x, y, r); g.arcTo(x, y, x + a, y, r); g.closePath(); };
export class Bubble {
  static hell = 1; // Ausgleich für die Tonwertkurve der Nachbearbeitung, sonst wird das Weiß grau
  static offen = new Set(); // Blasen, die gerade etwas sagen: wo = Fußpunkt in der Welt, W·f × H·f = Größe in Bildpunkten, seit = zuletzt gezeichnet (ui.js hält die Zielmarken davon frei)
  static get() { return pool.pop() ?? new Bubble(); }
  constructor() { this.cv = document.createElement('canvas'); this.g = this.cv.getContext('2d'); this.mat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false }); this.sprite = new THREE.Sprite(this.mat); this.sprite.center.set(.5, 0); this.sprite.renderOrder = 50; this.sprite.name = 'sprechblase'; }
  set(text, sec) {
    const g = this.g; g.font = `600 ${FONT}px "Helvetica Neue", Arial, sans-serif`; const lines = []; let maxw = Math.min(MAXW, Math.max(200, Math.sqrt(text.length) * 58));
    for (const para of String(text).split('\n')) { let l = ''; for (const word of para.split(' ')) { const n = l ? l + ' ' + word : word; if (l && g.measureText(n).width > maxw) { lines.push(l); l = word; } else l = n; } lines.push(l); }
    let tw = 0; for (const l of lines) tw = Math.max(tw, g.measureText(l).width); const W = Math.ceil(tw + PAD * 2 + 12), H = lines.length * LH + PAD * 1.25 + 12 + 22, c = this.cv; if (this.tex && (c.width !== W || c.height !== H)) { this.tex.dispose(); this.tex = null; } c.width = W; c.height = H;
    g.font = `600 ${FONT}px "Helvetica Neue", Arial, sans-serif`; const bh = H - 28; g.save(); g.shadowColor = 'rgba(20,24,30,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 2; g.fillStyle = '#fdfaf2'; round(g, 6, 5, W - 12, bh, 20); g.fill(); g.restore(); g.fillStyle = '#fdfaf2'; g.beginPath(); g.moveTo(W / 2 - 14, bh + 3); g.lineTo(W / 2 + 14, bh + 3); g.lineTo(W / 2 - 2, H - 4); g.closePath(); g.fill();
    g.fillStyle = '#23272c'; g.textBaseline = 'middle'; g.textAlign = 'center'; lines.forEach((l, i) => g.fillText(l, W / 2, 5 + PAD * .62 + LH * (i + .5)));
    if (!this.tex) { this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = true; this.tex.minFilter = THREE.LinearMipmapLinearFilter; this.tex.anisotropy = 2; } this.tex.needsUpdate = true; this.mat.map = this.tex; this.mat.needsUpdate = true; this.W = W; this.H = H; this.t = 0; this.life = sec; this.sprite.visible = true; this.seit = 0; Bubble.offen.add(this); return this;
  }
  /** Größe auf dem Bildschirm bleibt bis ~14 m lesbar, danach schrumpft sie. -> false, wenn vorbei */
  update(dt, cam, vh, scale) {
    this.t += dt; const { t, life, sprite } = this; if (t > life + .18) return false; const m = sprite.parent; if (m) { w.setFromMatrixPosition(m.matrixWorld); }
    const d = Math.max(1.4, w.distanceTo(cam.position)), px = 2 * Math.tan(cam.fov * Math.PI / 360) / vh, near = Math.min(d, 15), a = t < .2 ? 1 + 2.2 * Math.pow(t / .2 - 1, 3) + 1.2 * Math.pow(t / .2 - 1, 2) : t > life ? 1 - (t - life) / .18 : 1, s = px * near * Math.max(.5, vh / 720) * .52 * K * Math.max(.01, a) / scale; sprite.scale.set(this.W * s, this.H * s, 1); this.mat.color.setScalar(Bubble.hell); this.mat.opacity = Math.min(1, a) * (d > 38 ? Math.max(0, 1 - (d - 38) / 8) : 1); sprite.visible = this.mat.opacity > .02; if (m) { (this.wo ??= new THREE.Vector3()).copy(sprite.position).applyMatrix4(m.matrixWorld); this.f = s * scale / px / d; this.seit = performance.now(); } return true;
  }
  free() { Bubble.offen.delete(this); this.sprite.removeFromParent(); if (pool.length < 24) pool.push(this); else { this.tex?.dispose(); this.mat.dispose(); } }
}
