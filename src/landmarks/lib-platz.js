// Baukasten für ebene Plätze (landmarks/sportplaetze.js, landmarks/kaufland.js): Gemaltes in Platzkoordinaten, passende Kollisionskörper, kleine Texturen.
import * as THREE from 'three';

export const SCHRIFT = '"Avenir Next Condensed","Arial Narrow",sans-serif';
export const trocken = (m) => { m.defines = { ...m.defines, TROCKEN: '' }; return m; };
export function bild(w, h, f, kachel) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (kachel) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export const zufall = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/** Sammelt Gemaltes: Vierecke und Bänder in der Platzebene, je Fläche eine Farbe für den Sommer und eine für den Winter ([hex, Deckkraft]) */
export class Farbe {
  constructor() { this.p = []; this.s = []; this.w = []; this.C = new THREE.Color(); }
  drei(a, b, c, so, wi) { if ((b[1] - a[1]) * (c[0] - a[0]) < (b[0] - a[0]) * (c[1] - a[1])) [b, c] = [c, b]; /* immer nach oben */ for (const [x, z] of [a, b, c]) this.p.push(x, 0, z); for (const [l, q] of [[this.s, so], [this.w, wi]]) { this.C.set(q[0]); for (let i = 0; i < 3; i++) l.push(this.C.r, this.C.g, this.C.b, q[1]); } }
  vier(a, b, c, d, so, wi) { this.drei(a, b, c, so, wi); this.drei(a, c, d, so, wi); }
  rechteck(b0, l0, b1, l1, so, wi) { this.vier([b0, l0], [b0, l1], [b1, l1], [b1, l0], so, wi); }
  /** Band zwischen zwei gleich langen Punktreihen */
  band(A, B, so, wi) { for (let i = 0; i + 1 < A.length; i++) this.vier(A[i], A[i + 1], B[i + 1], B[i], typeof so === 'function' ? so(i) : so, wi); }
  bogen(b, l, r, a0, a1, d, so, wi) { const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) * r / .8)), k = (q) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [b + Math.cos(a) * q, l + Math.sin(a) * q]; }); this.band(k(r + d / 2), k(r - d / 2), so, wi); }
  netz() { const g = new THREE.BufferGeometry(), n = this.p.length / 3, u = new Float32Array(n * 2), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { u[i * 2] = this.p[i * 3] / 2.4; u[i * 2 + 1] = this.p[i * 3 + 2] / 2.4; N[i * 3 + 1] = 1; } g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); return g; }
}

/** Platz als Bauhelfer: Körper in Weltkoordinaten, y zählt ab Platzhöhe */
export const helfer = (P) => ({ ...P, kreis: (b, l, r, y0, y1, kind = 'post') => { const [x, z] = P.welt(b, l), y = P.y(b, l); return { type: 'circle', x, z, r, y0: y + y0, y1: y + y1, kind }; },
  kasten: (b, l, w, d, y0, y1, o = {}) => { const [x, z] = P.welt(b, l), y = P.y(b, l); return { type: 'box', x, z, w, d, rot: P.h + (o.dreh ?? 0), y0: y + y0, y1: y + y1, kind: o.kind ?? 'solid', walkable: o.walkable }; },
  wand: (a, c, b, l, d, y0, y1, kind = 'solid') => { const q = P.welt((a + b) / 2, (c + l) / 2), y = P.y((a + b) / 2, (c + l) / 2); return { type: 'box', x: q[0], z: q[1], w: Math.hypot(b - a, l - c), d, rot: P.h - Math.atan2(l - c, b - a), y0: y + y0, y1: y + y1, kind }; } });
const KORN = () => bild(256, 256, (g) => { const r = zufall(11); g.fillStyle = '#ececec'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 5200; i++) { const v = r(); g.fillStyle = v < .5 ? `rgba(70,66,60,${.05 + r() * .16})` : `rgba(255,255,255,${.1 + r() * .3})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 2.2, 1 + r() * 2.2); } for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(90,84,74,${r() * .05})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 34, 6 + r() * 16, r() * 3, 0, 7); g.fill(); } }, 1);
/** Körniger Farbauftrag: ein Stoff für alles Gemalte, Deckkraft und Farbe stehen in den Ecken */
let gemalt; export const farbstoff = () => gemalt ??= trocken(new THREE.MeshStandardMaterial({ map: KORN(), vertexColors: true, transparent: true, depthWrite: false, roughness: .96, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
