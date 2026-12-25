// Zeichen auf dem Stadtplan: runde Marken für die Leinwand (als Bild zwischengespeichert), Windrose, Pfeil. Kleine Symbole aus icons.js, Wahrzeichen aus map-holz.js.
import { ICONS, iconName } from './icons.js';
import { holz } from './map-holz.js';
const T = '#14110f', P = '#f3ead6', G = '#0f2f2e', R = '#b5392b', M = '#d9a441';
export const MEDAILLE = ['', '#b0703f', '#aeb4b3', '#d9a441'];
/** Aussehen je Art: Fläche, Ring, Zeichenfarbe, Größe (CSS-px bei 1280×720) */
export const ARTEN = {
  wahr: { f: P, r: T, c: T, g: 38 }, spiel: { f: R, r: P, c: P, g: 30 }, waffen: { f: R, r: P, c: P, g: 58, icon: 'waffe', b: 44 }, laden: { f: G, r: M, c: P, g: 25 }, leih: { f: M, r: T, c: T, g: 25 }, halt: { f: '#1d5b45', r: M, c: M, g: 21, icon: 'H' },
  rennen: { f: '#14110f', r: M, c: P, g: 29, icon: 'flagge' }, freund: { f: R, r: P, c: P, g: 34, icon: 'person' }, fund: { f: P, r: R, c: R, g: 21, icon: 'feder' }, ritt: { f: '#2f5d7c', r: P, c: P, g: 24, icon: 'moped' }, auftrag: { f: M, r: T, c: T, g: 28, icon: 'aufgaben' }, flug: { f: '#2f6e8a', r: P, c: P, g: 32, icon: 'heli' }, notiz: { f: P, r: T, c: T, g: 19, icon: 'feder' }, ziel: { f: R, r: P, c: P, g: 34, icon: 'ziel' }, haus: { f: P, r: '#6d5230', c: '#6d5230', g: 16, icon: 'laden' }, auto: { f: P, r: G, c: G, g: 25, icon: 'auto' }, hinweis: { f: G, r: P, c: P, g: 24, icon: 'ziel' },
};
const mittel = (n, c, k) => n === 'H' ? `<path d="M10 7h4v7h4V7h4v18h-4v-7h-4v7h-4z" fill="${c}"/>` : `<g fill="${c}" color="${c}"><style>.r{fill:none;stroke:${k};stroke-linecap:round;stroke-linejoin:round}.l{fill:none;stroke:${c};stroke-linecap:round;stroke-linejoin:round}.k{fill:${k}}</style>${ICONS[iconName(n) ?? 'ziel'] ?? ICONS.ziel}</g>`;
/** Marke als SVG. o: {art, icon, bild (Holzschnitt), medal 0..3, blass, form} */
export function marke(o) {
  const a = ARTEN[o.art] ?? ARTEN.wahr, f = o.farbe ?? a.f, m = o.medal | 0; let s = '';
  if (o.art === 'wahr') { const z = o.blass ? '#5a4c38' : T; s = `<circle cx="32" cy="33.500" r="29" fill="#14110f" opacity=".28"/><circle cx="32" cy="32" r="29" fill="${o.blass ? '#ecdfc2' : P}" stroke="${z}" stroke-width="2.400"${o.blass ? ' stroke-dasharray="4 3.600"' : ''}/>${o.blass ? '' : `<circle cx="32" cy="32" r="25.800" fill="none" stroke="${M}" stroke-width="1.500"/>`}<svg x="11" y="11" width="42" height="42" viewBox="0 0 64 64"${o.blass ? ' opacity=".62" style="filter:grayscale(1)"' : ''}>${holz(o.bild)}</svg>`; }
  else {
    const eckig = o.art === 'auftrag', rund = o.art === 'spiel'; let p = ''; if (rund) { const n = 14; for (let i = 0; i < n; i++) { const w = i / n * 6.28319, q = (i + .5) / n * 6.28319, e = (i + 1) / n * 6.28319, k = (r, x) => `${(32 + Math.sin(x) * r).toFixed(1)} ${(32 - Math.cos(x) * r).toFixed(1)}`; p += (i ? '' : 'M' + k(26.500, w)) + `Q${k(31.500, q)} ${k(26.500, e)}`; } p += 'Z'; }
    const form = eckig ? '<path d="M32 3l29 29-29 29L3 32z"' : rund ? `<path d="${p}"` : '<circle cx="32" cy="32" r="27"';
    s = `<g opacity=".3" transform="translate(0 2.500)">${form} fill="#14110f"/></g>${form} fill="${f}" stroke="${T}" stroke-width="${rund ? 1.6 : 2.4}"/>` + (rund ? `<circle cx="32" cy="32" r="21.500" fill="${m ? MEDAILLE[m] : 'none'}" stroke="${m ? T : P}" stroke-width="${m ? 1.4 : 2.2}"/>` : eckig ? `<path d="M32 9.500L54.500 32 32 54.500 9.500 32z" fill="none" stroke="${a.r}" stroke-width="1.600"/>` : `<circle cx="32" cy="32" r="22.800" fill="none" stroke="${a.r}" stroke-width="2.400"/>`);
    const w = a.b ?? (eckig ? 26 : 31), c = m ? T : o.farbe ? P : a.c; s += `<svg x="${32 - w / 2}" y="${32 - w / 2}" width="${w}" height="${w}" viewBox="0 0 32 32">${mittel(o.icon ?? a.icon ?? 'ziel', c, m ? MEDAILLE[m] : f)}</svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 66" width="64" height="66">${s}</svg>`;
}
const lager = new Map();
/** fertiges Bild in Gerätepixeln oder null, solange es noch lädt; da() wird danach gerufen */
export function bild(o, px, da) {
  const key = [o.art, o.icon, o.bild, o.medal | 0, o.blass ? 1 : 0, o.farbe, px].join('|'), e = lager.get(key); if (e) return e.c; const n = { c: null }; lager.set(key, n); if (lager.size > 400) lager.delete(lager.keys().next().value);
  const i = new Image(); i.onload = () => { const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * 66 / 64); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); n.c = c; da?.(); }; i.onerror = () => console.warn('[karte] Zeichen', key); i.src = 'data:image/svg+xml,' + encodeURIComponent(marke(o).replace(/<svg class="holz[^"]*" xmlns/, '<svg xmlns')); return null;
}
const st = (n, a, b, off = 0) => { let s = ''; for (let i = 0; i < n; i++) { const w = (i + off) / n * 6.28319, h = 3.14159 / n, k = (r, x) => `${(50 + Math.sin(x) * r).toFixed(1)} ${(50 - Math.cos(x) * r).toFixed(1)}`; s += `<path d="M50 50L${k(a, w)}L${k(b, w + h)}z" fill="${T}"/><path d="M50 50L${k(a, w)}L${k(b, w - h)}z" fill="${P}" stroke="${T}" stroke-width="1"/>`; } return s; };
export const ROSE = `<svg viewBox="0 0 100 112" aria-hidden="true"><g transform="translate(0 10)"><circle cx="50" cy="50" r="33" fill="${P}" fill-opacity=".8" stroke="${T}" stroke-width="1.600"/><circle cx="50" cy="50" r="29.500" fill="none" stroke="${T}" stroke-width=".8" stroke-dasharray="1.400 2.460"/>${st(4, 30, 8, .5)}${st(4, 44, 10)}<circle cx="50" cy="50" r="5.500" fill="${R}" stroke="${T}" stroke-width="1.400"/></g><path d="M44.500 11V-1h2.800l5.400 7.600V-1H55.500v12h-2.700L47.300 3.300V11z" fill="${R}" stroke="${P}" stroke-width="2.400" paint-order="stroke"/></svg>`;
export const PFEIL = `<svg viewBox="-20 -20 40 40"><path d="M0-17L12 13 0 6.500-12 13z" fill="${R}" stroke="${P}" stroke-width="5" stroke-linejoin="round" paint-order="stroke"/><path d="M0-17L12 13 0 6.500-12 13z" fill="none" stroke="${T}" stroke-width="1.200" stroke-linejoin="round"/></svg>`;
export const KREUZ = `<svg viewBox="0 0 40 40"><path d="M20 2v12M20 26v12M2 20h12M26 20h12" stroke="${P}" stroke-width="5" stroke-linecap="round"/><path d="M20 2v12M20 26v12M2 20h12M26 20h12" stroke="${R}" stroke-width="2.400" stroke-linecap="round"/><circle cx="20" cy="20" r="1.800" fill="${R}"/></svg>`;
