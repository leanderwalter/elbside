// Anzeigen und Töne für das Minispiel "hafenkran": Kranmonitor (Ladeplan + Blick von oben), Zurufe im Bild, Zustandsbalken, Tastenleiste, eigene Klänge.
const Q = devicePixelRatio > 1.4 ? 1.5 : 1; // auf feinen Schirmen malt der Monitor feiner, sonst ist die Schrift weich
const CSS = `
.hk{font:500 var(--ui,14px)/1.35 var(--schrift-text,system-ui,"Segoe UI",sans-serif);color:var(--papier,#f6efdc)}
.hk-mon{position:absolute;right:1.2em;bottom:1.1em;width:16.4em;box-sizing:border-box;padding:.6em .6em .45em;border-radius:.5em;background:var(--korn,none),linear-gradient(180deg,rgb(24 62 58/.96),rgb(12 38 37/.96));box-shadow:0 .4em 1.4em rgb(5 15 15/.45),inset 0 0 0 .08em rgb(243 234 214/.24)}
.hk-mon canvas{display:block;width:100%;aspect-ratio:436/584;border-radius:.3em;background:#0b1715}
.hk-mon small{display:flex;justify-content:space-between;font-size:.8em;font-weight:650;letter-spacing:.05em;opacity:.8;margin-top:.45em}
.hk-zust{position:absolute;right:1.2em;bottom:26.6em;width:16.4em;box-sizing:border-box;padding:.55em .85em .65em;border-radius:.5em;background:var(--korn,none),linear-gradient(180deg,rgb(24 62 58/.96),rgb(12 38 37/.96));box-shadow:inset 0 0 0 .08em rgb(243 234 214/.24);font-weight:700;transition:opacity .25s,transform .25s;opacity:0;transform:translateY(.6em)}
.hk-zust.an{opacity:1;transform:none}.hk-zust i{display:block;height:.5em;border-radius:.3em;background:#ffffff26;margin-top:.45em;overflow:hidden}.hk-zust b{display:block;height:100%;border-radius:.3em;background:#8fd18a;transition:width .12s}
.hk-ruf{position:absolute;left:0;top:0;text-align:center;font-family:var(--schrift-plakat,inherit);font-weight:800;text-shadow:0 .06em .3em #000b,0 0 .08em #000;will-change:transform;white-space:nowrap;font-size:2.1em;line-height:1.08}
.hk-ruf span{display:block;animation:hkr 1.7s cubic-bezier(.2,1.4,.4,1) both}.hk-ruf em{display:block;font-style:normal;font-size:.6em;font-weight:700;opacity:.95}
.hk-boe{position:absolute;left:50%;top:calc(var(--rand,18px) + 4.6em);transform:translateX(-50%);font:800 1.25em var(--schrift-plakat,inherit);letter-spacing:.05em;padding:.2em .8em;border-radius:.4em;background:rgb(24 62 58/.92);opacity:0;transition:opacity .2s}.hk-boe.an{opacity:1}
.hk-titel{position:absolute;left:50%;top:calc(var(--rand,18px) + 7.2em);transform:translate(-50%,-.6em);text-align:center;font:800 1.7em/1.1 var(--schrift-plakat,inherit);letter-spacing:.03em;text-transform:uppercase;padding:.3em .9em .35em;border-radius:.3em;background:rgb(24 62 58/.92);opacity:0;transition:opacity .25s,transform .25s;white-space:nowrap}.hk-titel.an{opacity:1;transform:translate(-50%,0)}.hk-titel em{display:block;font:500 .52em/1.3 var(--schrift-text,inherit);letter-spacing:0;text-transform:none}
.els-karte,.els-ort{display:none!important}.em-finger .hk-mon small{display:none}
.hk-rand{position:absolute;inset:0;box-shadow:inset 0 0 9em #b5392b;opacity:0;transition:opacity .15s}
@keyframes hkr{0%{transform:scale(.3) translateY(.5em);opacity:0}16%{transform:scale(1.18);opacity:1}28%{transform:scale(1)}72%{opacity:1}100%{transform:translateY(-1.5em);opacity:0}}
@media (max-width:900px){.hk-mon,.hk-zust{width:12em}.hk-zust{bottom:20em}}@media (orientation:portrait){.em-finger .hk-mon{bottom:calc(var(--et-unten,12em) + 5.6em)}.em-finger .hk-zust{bottom:calc(var(--et-unten,12em) + 20em)}}`;

export class Pult {
  constructor(g) {
    this.g = g; const d = this.el = g.html(`<style>${CSS}</style><div class="hk"><div class="hk-rand"></div><div class="hk-boe"></div><div class="hk-titel"></div><div class="hk-zust"><span></span><i><b></b></i></div><div class="hk-mon"><canvas width="${436 * Q}" height="${584 * Q}"></canvas><small><span>KRAN 2 VON OBEN</span><span class="hk-fuss"></span></small></div></div>`);
    const q = (s) => d.querySelector(s); this.rand = q('.hk-rand'); this.boe = q('.hk-boe'); this.ti = q('.hk-titel'); this.fu = q('.hk-fuss'); this.zust = q('.hk-zust'); this.zt = q('.hk-zust span'); this.zb = q('.hk-zust b'); this.box = q('.hk'); this.mon = q('.hk-mon'); this.c = q('canvas').getContext('2d'); this.rufe = []; this.spur = []; this.v = new g.THREE.Vector3(); this.takt = 0; d.style.display = 'none';
  }
  zeigen(v) { this.el.style.display = v ? '' : 'none'; }
  fuss(text) { if (this.ft !== text) this.fu.textContent = this.ft = text; }
  zustand(text, wert, farbe) { this.zust.classList.toggle('an', !!text); if (!text) return; if (this.zt.textContent !== text) this.zt.textContent = text; this.zb.style.width = Math.round(Math.max(0, Math.min(1, wert)) * 100) + '%'; this.zb.style.background = farbe; }
  /** Ansage oben, ohne die Last zu verdecken */
  titel(text, unter, ms = 3200) { this.ti.innerHTML = `${text}<em>${unter}</em>`; this.ti.classList.add('an'); setTimeout(() => this.ti.classList.remove('an'), ms); }
  wind(text) { this.boe.classList.toggle('an', !!text); if (text) this.boe.textContent = text; }
  /** Zuruf an einer Stelle im Hafen (Weltpunkt) */
  ruf(text, unter, p, farbe = '#fff4d2', gross = 1) { const e = document.createElement('div'); e.className = 'hk-ruf'; e.innerHTML = `<span style="color:${farbe};font-size:${gross}em">${text}${unter ? `<em>${unter}</em>` : ''}</span>`; this.box.append(e); this.rufe.push({ e, p: p.clone(), t: 0 }); if (this.rufe.length > 7) this.rufe.shift().e.remove(); }
  /** jedes Bild: Zurufe an ihre Weltpunkte heften */
  bild(dt, cam) { const w = this.el.clientWidth || innerWidth, h = this.el.clientHeight || innerHeight; this.rufe = this.rufe.filter((r) => { r.t += dt; if (r.t > 1.7) { r.e.remove(); return false; } const v = this.v.copy(r.p).project(cam), hinten = v.z > 1, x = hinten ? .5 : Math.max(.16, Math.min(.84, v.x * .5 + .5)), y = hinten ? .35 : Math.max(.16, Math.min(.72, .5 - v.y * .5)); r.e.style.transform = `translate(${(x * w).toFixed(1)}px,${(y * h).toFixed(1)}px) translate(-50%,-50%)`; return true; }); }

  /** m: { plan:[{z,l,voll,frei,luther}], name, vor(x,z)->[rechts,oben], last:{x,z,w,d}|null, haken:{x,z}, lot:{x,z}, ziele:[{x,z,w,d,hell,farbe,text}], hoehe, grund, hmax, zielH, farbe, wind:{x,z}, quer } */
  monitor(m) {
    const c = this.c, W = 436, H = 584; c.setTransform(Q, 0, 0, Q, 0, 0); c.fillStyle = '#0d1a17'; c.fillRect(0, 0, W, H); const G = '#7fe0b0', D = '#2c5a49';
    // Ladeplan
    c.fillStyle = '#12251f'; c.fillRect(0, 0, W, 152); c.textBaseline = 'alphabetic'; c.fillStyle = G; c.font = '700 22px ui-monospace,Menlo,monospace'; c.textAlign = 'left'; c.fillText('PLAN', 14, 30); c.textAlign = 'right'; c.fillText(m.name.toUpperCase(), W - 14, 30);
    for (const s of m.plan) { const w = 62, h = 27, x = W / 2 + s.z * 72 - w / 2, y = 114 - s.l * 30; if (s.voll) { c.fillStyle = s.farbe; c.fillRect(x, y, w, h); } else { c.strokeStyle = s.frei ? '#ffd86b' : D; c.lineWidth = s.frei ? 3 : 2; c.setLineDash(s.frei ? [] : [6, 5]); c.strokeRect(x + 1, y + 1, w - 2, h - 2); c.setLineDash([]); } if (s.luther) { c.fillStyle = s.voll ? '#fff' : s.frei ? '#ffd86b' : D; c.font = '700 20px ui-monospace,Menlo,monospace'; c.textAlign = 'center'; c.fillText('L', x + w / 2, y + 21); } }
    c.fillStyle = D; c.fillRect(20, 144, W - 40, 3);
    // Blick von oben, Mitte = Lot der Laufkatze
    const cx = 196, cy = 374, k = 25, pt = (x, z) => { const [a, b] = m.vor(x, z); return [cx + a * k, cy - b * k]; }; c.save(); c.beginPath(); c.rect(8, 158, 372, 418); c.clip();
    c.strokeStyle = '#1b3a2f'; c.lineWidth = 2; for (const r of [2, 4, 6]) { c.beginPath(); c.arc(cx, cy, r * k, 0, 7); c.stroke(); }
    const eck = (o) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => pt(o.x + a * o.w / 2, o.z + b * o.d / 2)), weg = (o) => { c.beginPath(); for (const [i, p] of eck(o).entries()) i ? c.lineTo(...p) : c.moveTo(...p); c.closePath(); };
    for (const z of m.ziele) { weg(z); const f = z.farbe ?? '#ffd86b'; c.fillStyle = f + (z.hell ? '2e' : '12'); c.fill(); c.strokeStyle = z.farbe || z.hell ? f : '#8a7a45'; c.lineWidth = z.hell ? 4 : 2; c.stroke(); if (z.text) { c.fillStyle = f; c.font = '700 22px ui-monospace,Menlo,monospace'; c.textAlign = 'center'; c.fillText(z.text, pt(z.x, z.z)[0], pt(z.x, z.z)[1] + 8); } }
    const ziel = m.ziele.find((z) => z.hell); if (ziel) { const [x, y] = pt(ziel.x, ziel.z), dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy); if (l > 165) { const a = Math.atan2(dy, dx); c.save(); c.translate(cx + Math.cos(a) * 150, cy + Math.sin(a) * 150); c.rotate(a); c.fillStyle = '#ffd86b'; c.beginPath(); c.moveTo(26, 0); c.lineTo(-10, -17); c.lineTo(-2, 0); c.lineTo(-10, 17); c.fill(); c.restore(); } }
    this.spur.push([m.haken.x, m.haken.z]); if (this.spur.length > 44) this.spur.shift(); c.lineWidth = 3; for (let i = 1; i < this.spur.length; i++) { c.strokeStyle = `rgba(127,224,176,${i / 44 * .5})`; c.beginPath(); c.moveTo(...pt(...this.spur[i - 1])); c.lineTo(...pt(...this.spur[i])); c.stroke(); }
    weg(m.last ?? { x: m.haken.x, z: m.haken.z, w: 5.7, d: 2.4 }); c.lineWidth = 4; c.strokeStyle = m.farbe; if (m.last) { c.fillStyle = m.farbe + '40'; c.fill(); } c.stroke(); const [hx, hy] = pt(m.haken.x, m.haken.z); c.fillStyle = m.farbe; c.beginPath(); c.arc(hx, hy, 6, 0, 7); c.fill();
    c.strokeStyle = G; c.lineWidth = 3; c.beginPath(); c.moveTo(cx - 15, cy); c.lineTo(cx + 15, cy); c.moveTo(cx, cy - 15); c.lineTo(cx, cy + 15); c.stroke();
    const wl = Math.hypot(m.wind.x, m.wind.z); if (wl > .12) { const [a, b] = m.vor(m.lot.x + m.wind.x, m.lot.z + m.wind.z), t = Math.atan2(-b, a), L = 22 + Math.min(2.4, wl) * 26; c.save(); c.translate(62, 214); c.rotate(t); c.strokeStyle = c.fillStyle = wl > 1 ? '#ff9a5c' : '#9cc9e0'; c.lineWidth = 6; c.beginPath(); c.moveTo(-L / 2, 0); c.lineTo(L / 2 - 8, 0); c.stroke(); c.beginPath(); c.moveTo(L / 2 + 6, 0); c.lineTo(L / 2 - 12, -12); c.lineTo(L / 2 - 12, 12); c.fill(); c.restore(); } c.restore();
    // Höhenleiste
    const y0 = 566, hh = 396, Y = (v) => y0 - Math.max(0, Math.min(1, (v - m.hmin) / (m.hmax - m.hmin))) * hh; c.fillStyle = '#12251f'; c.fillRect(388, 160, 40, 414); c.fillStyle = '#35594b'; c.fillRect(388, Y(m.grund), 40, 574 - Y(m.grund)); if (m.zielH != null) { c.fillStyle = '#ffd86b'; c.fillRect(384, Y(m.zielH) - 2, 48, 4); } c.fillStyle = m.farbe; c.beginPath(); c.moveTo(388, Y(m.hoehe)); c.lineTo(428, Y(m.hoehe)); c.lineTo(428, Y(m.hoehe) - 22); c.lineTo(388, Y(m.hoehe) - 22); c.fill();
  }
}

/** eigene Klänge beim Audiosystem anmelden (register darf fehlen) */
export function toene(audio) {
  const reg = (n, f) => { try { audio.register?.(n, f); } catch (e) { console.warn('[hafenkran] Ton', n, e); } };
  const huell = (ac, out, v, a, d) => { const g = ac.createGain(), t = ac.currentTime; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(out); return g; };
  const rausch = (ac, s) => { const b = ac.createBuffer(1, ac.sampleRate * s | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const q = ac.createBufferSource(); q.buffer = b; return q; };
  const ton = (ac, out, art, f, T, det = 0) => { const o = ac.createOscillator(); o.type = art; o.frequency.value = f; o.detune.value = det; o.connect(out); o.start(); o.stop(ac.currentTime + T); return o; };
  reg('hk-piep', (ac, out, o = {}) => { const g = huell(ac, out, .16, .004, .07); ton(ac, g, 'sine', 880 * (o.rate ?? 1), .1); });
  reg('hk-klavier', (ac, out, o = {}) => { const n = [110, 138.6, 155.6, 207.7, 220, 311.1, 466.2]; for (const f of n) { const g = huell(ac, out, .13, .004, 1.1 + Math.random()); for (const [k, art] of [[1, 'triangle'], [2, 'sine'], [3.01, 'sine']]) ton(ac, g, art, f * k * (o.rate ?? 1), 2.2, (Math.random() - .5) * 26); } });
  reg('hk-akkord', (ac, out) => { for (const [i, f] of [261.6, 329.6, 392, 523.3].entries()) setTimeout(() => { const g = huell(ac, out, .14, .004, 1.5); for (const k of [1, 2, 3]) ton(ac, g, k > 1 ? 'sine' : 'triangle', f * k, 1.7); }, i * 70); });
  reg('hk-fauch', (ac, out) => { const g = huell(ac, out, .5, .05, .55), f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8; f.connect(g); const r = rausch(ac, .7); r.connect(f); r.start(); });
  reg('hk-klack', (ac, out) => { for (const [i, d] of [0, .075].entries()) setTimeout(() => { const g = huell(ac, out, .5, .002, .16 + i * .1); for (const f of [170, 412, 689, 1130]) ton(ac, g, 'square', f * (1 + i * .13), .3).detune.value = (Math.random() - .5) * 40; const h = huell(ac, out, .5, .001, .05), r = rausch(ac, .08); r.connect(h); r.start(); }, d * 1000); });
  reg('hk-winde', (ac, out) => { const g = ac.createGain(), f = ac.createBiquadFilter(); g.gain.value = .3; f.type = 'lowpass'; f.frequency.value = 620; f.connect(g); g.connect(out); const a = ac.createOscillator(), b = ac.createOscillator(), l = ac.createOscillator(), lg = ac.createGain(); a.type = 'sawtooth'; a.frequency.value = 64; b.type = 'square'; b.frequency.value = 96.6; l.frequency.value = 11; lg.gain.value = 5; l.connect(lg); lg.connect(a.frequency); for (const q of [a, b]) q.connect(f); for (const q of [a, b, l]) q.start(); return { stop() { for (const q of [a, b, l]) try { q.stop(); } catch { /* schon aus */ } g.disconnect(); }, setRate(r) { a.frequency.value = 64 * r; b.frequency.value = 96.6 * r; } }; });
}
