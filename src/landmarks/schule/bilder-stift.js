// Zeichenwerkzeug der Bildtafel (bilder.js): Schriften, Linien, Flächen, Hundertwasser-Bänder und -Spiralen auf Canvas 2D. Alles in Bildpunkten des jeweiligen Feldes, Ursprung oben links.
export { zufall } from '../lib-hundert.js';

export const PI2 = Math.PI * 2;
/** Schriften (Lucida Grande für Tiefzahlen und Pfeile, sonst sucht der Browser lange): kreide/stift Handschrift, druck serifenlos, eng schmal, buch Serifen, code Festbreite, plakat fett */
export const F = {
  kreide: '"Chalkboard SE","Segoe Print","Comic Sans MS","Comic Neue","Lucida Grande",Arial,cursive', druck: '"Helvetica Neue",Arial,"Lucida Grande",sans-serif', eng: '"Arial Narrow","Helvetica Neue",Arial,sans-serif',
  buch: 'Georgia,"Times New Roman","Lucida Grande",Arial,serif', code: 'Menlo,Consolas,"DejaVu Sans Mono",monospace', plakat: '"Arial Black","Avenir Next Heavy","Helvetica Neue",Arial,sans-serif',
};
/** Schriften einzeln wecken: das erste Laden kostet je Schnitt einige ms und soll nicht mitten in ein Bild fallen */
export function* schriften(g) { g.fillText('A', -99, -99); yield; for (const f of Object.values(F)) for (const d of [400, 700]) for (const t of ['Äg', '₁', '→', '♫']) { g.font = `${d} 12px ${f}`; g.measureText(t); g.fillText(t, -99, -99); if (t !== '♫') yield; } }
/** Grund des Feldes, mit etwas Überstand gegen Farbsäume in den Verkleinerungsstufen */
export const grund = (g, w, h, c) => { g.fillStyle = c; g.fillRect(-4, -4, w + 8, h + 8); };
/** Text: Grundlinie y, Größe s, Farbe c; o: f Schrift, a 'l'|'m'|'r', m größte Breite (schrumpft), d Stärke, r Drehung. Gibt die Breite zurück */
export function T(g, t, x, y, s, c = '#111', o = {}) {
  const f = F[o.f ?? 'druck'], d = o.d ?? 400; g.font = `${d} ${s}px ${f}`; let b = g.measureText(t).width; if (o.m && b > o.m) { s *= o.m / b; b = o.m; g.font = `${d} ${s.toFixed(2)}px ${f}`; }
  g.textAlign = o.a === 'm' ? 'center' : o.a === 'r' ? 'right' : 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = c;
  if (o.r) { g.save(); g.translate(x, y); g.rotate(o.r); g.fillText(t, 0, 0); g.restore(); } else g.fillText(t, x, y); return b;
}
/** mehrere Zeilen, zh = Zeilenhöhe */
export const Z = (g, zeilen, x, y, zh, s, c, o) => zeilen.forEach((t, i) => t && T(g, t, x, y + i * zh, s, c, o));
/** Linie durch flache Punkte [x,y,…]; zu = schließen, fuell = Füllfarbe */
export function L(g, p, c, b = 1, zu, fuell) { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); if (zu) g.closePath(); if (fuell) { g.fillStyle = fuell; g.fill(); } if (c) { g.strokeStyle = c; g.lineWidth = b; g.lineJoin = g.lineCap = 'round'; g.stroke(); } }
/** SVG-Pfad füllen und/oder nachziehen */
export function P(g, d, fuell, c, b = 1) { const p = new Path2D(d); if (fuell) { g.fillStyle = fuell; g.fill(p); } if (c) { g.strokeStyle = c; g.lineWidth = b; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } }
/** Kreis oder Ellipse (ry), gedreht um r */
export function K(g, x, y, rx, fuell, c, b = 1, ry = rx, r = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), r, 0, PI2); if (fuell) { g.fillStyle = fuell; g.fill(); } if (c) { g.strokeStyle = c; g.lineWidth = b; g.stroke(); } }
/** Rechteck, r = Eckradius */
export function R(g, x, y, w, h, fuell, c, b = 1, r = 0) { g.beginPath(); if (r) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); if (fuell) { g.fillStyle = fuell; g.fill(); } if (c) { g.strokeStyle = c; g.lineWidth = b; g.stroke(); } }
/** Pfeil von A nach B mit Spitze s */
export function pfeil(g, x0, y0, x1, y1, c, b = 1.5, s = 5) { const a = Math.atan2(y1 - y0, x1 - x0); L(g, [x0, y0, x1, y1], c, b); L(g, [x1 - Math.cos(a - .45) * s, y1 - Math.sin(a - .45) * s, x1, y1, x1 - Math.cos(a + .45) * s, y1 - Math.sin(a + .45) * s], c, b); }
/** Teilbild verschoben, vergrößert, gedreht zeichnen */
export function teil(g, x, y, s, r, f) { g.save(); g.translate(x, y); if (r) g.rotate(r); if (typeof s === 'number') g.scale(s, s); else g.scale(...s); f(g); g.restore(); }

/** wellige Farbbänder von y0 bis y1, dunkle Fuge dazwischen; amp Ausschlag, o.fuge Farbe */
export function baender(g, w, y0, y1, farben, r, amp = 5, o = {}) {
  const n = farben.length, d = (y1 - y0) / n, ph = r() * 6; const linie = (i, y) => { const p = [], a = i ? amp * (.6 + r() * .6) : 0, f = 1.4 + r() * 1.2, q = ph + i * .8 + r(); for (let x = -4; x <= w + 4; x += 6) p.push(x, y + Math.sin(x / w * f * 3.1 + q) * a); return p; };
  for (let i = 0; i < n; i++) { const p = linie(i, y0 + i * d); g.fillStyle = farben[i]; g.beginPath(); g.moveTo(-4, h_(y1)); for (let j = 0; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.lineTo(w + 4, h_(y1)); g.fill(); if (o.fuge !== null && i) L(g, p, o.fuge ?? '#1c1a22', o.b ?? 1.6); }
}
const h_ = (y) => y + 14;
/** eigenwillige Spirale: Ringe in wechselnden Farben, darüber die durchlaufende Linie. ey staucht */
export function spirale(g, x, y, R0, farben, r, o = {}) {
  const n = o.n ?? 6, ey = o.ey ?? 1, q = r() * 6, eck = o.eck ?? .08, form = (t) => 1 + Math.sin(t * 3 + q) * eck + Math.sin(t * 2 - q) * eck * .7;
  for (let i = n; i > 0; i--) { const R1 = R0 * i / n; g.beginPath(); for (let k = 0; k <= 26; k++) { const t = k / 26 * PI2, f = R1 * form(t); g.lineTo(x + Math.cos(t) * f, y + Math.sin(t) * f * ey); } g.fillStyle = farben[i % farben.length]; g.fill(); }
  if (o.linie !== null) { const p = [], m = n * 20; for (let k = 0; k <= m; k++) { const t = k / 20 * PI2, f = R0 * k / m * form(t); p.push(x + Math.cos(t) * f, y + Math.sin(t) * f * ey); } L(g, p, o.linie ?? '#1c1a22', o.b ?? 1.8); }
}
/** Zwiebelhaube: Fuß in (x, y), Breite b, Höhe h, Streifen in zwei Farben, goldene Kugel */
export function zwiebel(g, x, y, b, h, c1, c2, gold = '#e8b93a') {
  const a = b / 2, d = `M${x - a * .62} ${y}C${x - a * 1.5} ${y - h * .3} ${x - a * .7} ${y - h * .62} ${x} ${y - h}C${x + a * .7} ${y - h * .62} ${x + a * 1.5} ${y - h * .3} ${x + a * .62} ${y}Z`, p = new Path2D(d);
  g.save(); g.clip(p); g.fillStyle = c1; g.fillRect(x - b, y - h, b * 2, h); g.fillStyle = c2; for (let i = -2; i <= 2; i += 2) { g.beginPath(); g.ellipse(x, y - h * .3, Math.abs(i + .001) * a * .28 + a * .13, h, 0, 0, PI2); if (i) { g.ellipse(x, y - h * .3, Math.abs(i) * a * .28 - a * .13, h, 0, 0, PI2, true); } g.fill('evenodd'); } g.restore();
  g.strokeStyle = '#1c1a22'; g.lineWidth = 1.6; g.stroke(p); L(g, [x, y - h, x, y - h - b * .22], '#1c1a22', 1.6); K(g, x, y - h - b * .26, b * .11, gold, '#1c1a22', 1.2);
}
/** Kugelbaum in Hundertwasser-Manier: Stamm und bunte Ringkrone */
export function baum(g, x, y, h, R0, farben, r, stamm = '#5a3a26') { L(g, [x, y, x + (r() - .5) * 3, y - h], '#1c1a22', R0 * .3 + 2); L(g, [x, y, x, y - h], stamm, R0 * .3); spirale(g, x, y - h - R0 * .5, R0, farben, r, { n: 4, b: 1.2 }); }
/** Fenster mit runden Ecken und farbigem Rand */
export function fenster(g, x, y, w, h, rand, glas = '#1f2a3a', bogen) { const r = bogen ? w / 2 : w * .25; g.beginPath(); g.roundRect(x - 2.5, y - 2.5, w + 5, h + 5, [r + 2, r + 2, 3, 3]); g.fillStyle = rand; g.fill(); g.strokeStyle = '#1c1a22'; g.lineWidth = 1; g.stroke(); g.beginPath(); g.roundRect(x, y, w, h, [r, r, 1, 1]); g.fillStyle = glas; g.fill(); L(g, [x + w / 2, y, x + w / 2, y + h, x + w / 2, y + h * .5, x, y + h * .5, x + w, y + h * .5], rand, 1); }
/** Reißzwecken in den oberen Ecken */
export const zwecken = (g, w, c = '#c23a2e') => { for (const x of [6, w - 6]) { K(g, x + .8, 6.8, 2.6, 'rgba(0,0,0,.3)'); K(g, x, 6, 2.5, c); K(g, x - .7, 5.2, .8, 'rgba(255,255,255,.7)'); } };
