// Messanzeige: Bilder/s, Bildzeit, Rechenzeit von Prozessor und Grafik, Zeichenaufrufe, Dreiecke, Texturen. An und aus mit F3 (Mac: fn + F3), in den Einstellungen unter Bild oder mit ?werte.
// Zählt das ganze Bild mit Schatten und Nachbearbeitung (renderer.info wird je Bild einmal geleert, gfx/post.js). Schreibt zweimal je Sekunde, damit die Anzeige selbst nichts kostet.
const z = (n, s = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: s, maximumFractionDigits: s });
export default {
  id: 'messwerte', an: false, l: [], c: 0, n: 0, t: 0,
  init(ctx) {
    this.ctx = ctx; if (ctx.query.has('werte')) this.zeig(true); else if (ctx.settings.messwerte) this.zeig(true);
    addEventListener('keydown', (e) => { if (e.code !== 'F3' || e.repeat) return; e.preventDefault(); ctx.settings.set('messwerte', !this.an); }); ctx.bus.on('settings', ({ k, v }) => { if (k === 'messwerte') this.zeig(!!v); });
  },
  zeig(an) {
    this.an = an; if (an && !this.e) { this.e = document.createElement('pre'); this.e.id = 'messwerte'; this.e.setAttribute('aria-hidden', 'true'); this.e.style.cssText = 'position:fixed;left:50%;top:max(6px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9999;margin:0;padding:6px 10px;border-radius:6px;background:rgb(12 26 26 / .86);color:#f3ead6;font:600 12px/1.45 ui-monospace,Menlo,Consolas,monospace;pointer-events:none;white-space:pre'; document.body.append(this.e); }
    if (this.e) this.e.hidden = !an; this.l.length = this.c = this.n = this.t = 0;
  },
  frame(real) {
    if (!this.an) return; const { ctx } = this; this.l.push(real * 1000); this.c += ctx.time.cpu ?? 0; this.n++; if ((this.t += real) < .5) return;
    const l = this.l.sort((a, b) => a - b), i = ctx.renderer.info, P = ctx.sky?.post, r = ctx.renderer.domElement; // Stand des vorigen Bildes, das ist vollständig
    this.e.textContent = `${z(this.n / this.t)} Bilder/s   Bild ${z(l[l.length >> 1], 1)} ms, 95 %: ${z(l[Math.min(l.length - 1, Math.floor(l.length * .95))], 1)} ms\nProzessor ${z(this.c / this.n, 1)} ms   Grafik ${P?.gpu ? z(P.gpu, 1) + ' ms' : 'unbekannt'}   ${['Niedrig', 'Mittel', 'Hoch'][ctx.quality]}\nZeichenaufrufe ${z(i.render.calls)}   Dreiecke ${z(i.render.triangles / 1e6, 2)} Mio.\nTexturen ${z(i.memory.textures)}   Geometrien ${z(i.memory.geometries)}   Programme ${z(i.programs?.length ?? 0)}\nSzene ${ctx.quality && P?.b ? `${P.b} × ${P.h}` : `${r.width} × ${r.height}`}   Leinwand ${r.width} × ${r.height}`;
    this.l.length = this.c = this.n = this.t = 0;
  },
};
