// Münzfernrohr: Kamera fährt an die Okulare, runder Ausschnitt, umschauen mit Maus/WASD/Stick, Umschalt zoomt, F oder Esc geht zurück. Bekannte Orte werden angeschrieben, wenn sie in der Mitte stehen.
const { sin, cos, atan2, hypot, abs, min, max, PI } = Math, wrap = (a) => a - 2 * PI * Math.round(a / (2 * PI)), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// [Name, x, z, Höhe über Gelände (grob), Satz]
const ZIELE = [
  ['Schlosskirche', -400, 0, 60, '88 Meter Turm. Von hier sieht er aus wie ein gut gespitzter Bleistift.'], ['Stadtkirche', 58, -19, 40, 'Zwei Türme, eine Brücke dazwischen. Oben wohnte früher einer. Der hatte es nie weit zur Aussicht.'], ['Lutherhaus', 617, 240, 14, 'Unten Museum, früher Großfamilie, Untermieter und Brauerei. In einem Haus.'], ['Stickstoffwerk', -4228, -1228, 60, 'Da wird aus Luft Dünger gemacht. Klingt gelogen, ist aber Chemie.'], ['Elbbrücke', 545, 935, 9, 'Zehn Autos drüben, zehn Autos hüben. Die Brücke macht keine Pause.'],
  ['Hundertwasserschule', 951, -1097, 14, 'Bäume im Fenster, Kringel an der Wand. Und trotzdem Mathe.'], ['Ringlokschuppen', 2987, -926, 8, 'Hier parkten Loks im Kreis. Heute parken hier Leute, die Loks mögen.'], ['Hauptbahnhof', 1230, -120, 8, 'Der grünste Bahnhof weit und breit. Der Zug kommt trotzdem auf Schienen.'], ['Hafen', -1660, 270, 6, 'Da liegen Schiffe und warten. Das können sie gut.'], ['Christuskirche', -2312, -24, 28, 'Ein Turm, der nie laut geworden ist. Außer sonntags.'], ['Schornsteine vom Heizwerk', -2064, -278, 40, 'Wenn die rauchen, ist im Bad warmes Wasser.'], ['Bunkerberg', 767, 296, 10, 'Ein Berg, laut Schild. Das Schild hat Humor.'],
];
export class Fernrohr {
  constructor(ctx, sys) { this.ctx = ctx; this.sys = sys; this.o = null; }
  get offen() { return !!this.o; }
  auf(o) {
    const { player, cam, ui, audio } = this.ctx; if (this.o) return; this.o = o; this.t = 0; this.zoom = 1; this.fov = 40; this.yaw = o.h ?? 0; this.pitch = -.01; this.schau(o); this.z = null; this.gelesen = new Set(); player.lock?.('fernrohr'); audio?.play?.('coin', { vol: .5 }); player.teleport ? 0 : 0;
    const d = this.d = document.createElement('div'); d.className = 'jsh-rohr'; d.innerHTML = `<i></i><div class="kopf"><b class="druck"></b><span></span></div><div class="ziel"></div><div class="tasten"></div>`; d.querySelector('b').textContent = o.name.de; d.querySelector('span').textContent = o.text.de; const l = (a) => this.ctx.t(this.ctx.input.label(a)); d.querySelector('.tasten').textContent = `Umschauen  ·  ${l('sprint')} näher ran  ·  ${l('use')} zurück`; (ui.root ?? document.body).append(d);
    const v = player.object3d; this.sicht = v ? v.visible : true; cam?.override?.((c, dt) => this.kamera(c, dt), { blend: .25 }); setTimeout(() => { this.sys.melde(o); }, 900);
  }
  /** o.sicht: was von hier frei zu sehen ist (vorab mit Häusern und Baumkronen geprüft). Das Rohr zeigt anfangs auf das nächste freie Ziel in Blickrichtung, sonst entlang o.h. */
  schau(o) {
    const w = this.ctx.world; this.frei = ZIELE.filter((z) => o.sicht?.includes(z[0])); let best = .5; const h0 = this.yaw; this.pitch = .015;
    for (const z of this.frei) { const dx = z[1] - o.x, dz = z[2] - o.z, h = atan2(-dx, -dz), a = abs(wrap(h - h0)); if (a < best) { best = a; this.yaw = h; this.pitch = clamp(Math.atan((w.height(z[1], z[2]) + z[3] * .7 - o.y - 1.62) / hypot(dx, dz)), -.3, .4); } }
  }
  zu() { if (!this.o) return; this.o = null; this.d.classList.add('weg'); const d = this.d; setTimeout(() => d.remove(), 250); const { player, cam } = this.ctx; if (player.object3d) player.object3d.visible = this.sicht; cam?.override?.(null, { blend: .3 }); player.unlock?.('fernrohr'); }
  kamera(c) { const o = this.o; if (!o) return; const g = this.sys.gross.get(o.id), h = this.yaw; c.position.set(o.x - sin(h) * .2, o.y + 1.62, o.z - cos(h) * .2); c.rotation.set(this.pitch, h, 0, 'YXZ'); if (c.fov !== this.fov) { c.fov = this.fov; c.updateProjectionMatrix(); } if (g?.kopf) g.kopf.rotation.y = wrap(h - (o.h ?? 0)); }
  update() { const o = this.o; if (!o) return; const { input, player } = this.ctx; if (this.t > .4 && (input.pressed('use') || input.pressed('cancel') || input.pressed('jump'))) { for (const a of ['use', 'cancel', 'pause', 'jump']) input.eat(a); this.zu(); return; } if (player.vehicle || player.mode && player.mode !== 'foot') this.zu(); }
  frame(real) {
    const o = this.o; if (!o || this.ctx.paused) return; this.t += real; const { input, settings } = this.ctx, k = this.fov / 40, lx = input.look?.x ?? 0, ly = input.look?.y ?? 0; if (this.t > .15 && this.ctx.player.object3d) this.ctx.player.object3d.visible = false;
    this.yaw = wrap(this.yaw - lx * .0016 * k * (settings?.sens ?? 1) - input.axis('x') * real * .55 * k); this.pitch = clamp(this.pitch - ly * .0016 * k + input.axis('y') * real * .35 * k, -.45, .5); const soll = input.down('sprint') ? 7.5 : 19; this.fov += (soll - this.fov) * min(1, real * 3.2);
    let b = null, m = this.fov * .0026 + .012; for (const z of this.frei) { const dx = z[1] - o.x, dz = z[2] - o.z, d = hypot(dx, dz); const a = abs(wrap(atan2(-dx, -dz) - this.yaw)), y = this.ctx.world.height(z[1], z[2]) + z[3] * .6, p = abs(Math.atan2(y - o.y - 1.6, d) - this.pitch); if (a < m && p < .16) { m = a; b = z; } }
    if (b !== this.z) { this.z = b; const e = this.d.querySelector('.ziel'); e.textContent = ''; if (b) { const n = document.createElement('b'), s = document.createElement('span'), d = hypot(b[1] - o.x, b[2] - o.z); n.textContent = `${b[0]}, ${d > 950 ? (d / 1000).toFixed(1).replace('.', ',') + ' km' : Math.round(d / 10) * 10 + ' m'}`; s.textContent = b[4]; e.append(n, s); if (!this.gelesen.has(b)) { this.gelesen.add(b); this.ctx.audio?.play?.('tick', { vol: .4 }); } } } void max;
  }
}
