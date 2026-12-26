// Was zwischen den Rechnern hin und her geht: Raumcode, Zustandspaket (52 Byte) und die Prüfung von allem, was hereinkommt. Rein rechnend, ohne Spiel und Netz (läuft auch unter node).
// Alles von draußen gilt als kaputt, bis es hier durch ist: feste Länge, endliche Zahlen, auf der Karte, bekannte Kürzel. Was nicht passt, wird null und still verworfen.
import { X0, X1, Z0, Z1 } from '../world/world.js';

export const FASSUNG = 1, LAENGE = 52;
/** Haltungen zu Fuß, Reihenfolge = Nummer im Paket: nur hinten anfügen */
export const POSEN = ['geht', 'jump', 'fall', 'swim', 'skydive', 'chute', 'sit', 'climb', 'dead', 'stumble', 'taumel'];
/** Schalter im Paket */
export const F = { pause: 1, weg: 2, licht: 4, bremse: 8, hupe: 16, sirene: 32, boden: 64, links: 128, rechts: 256, waffe: 512, handbremse: 1024, liegt: 2048, rauch: 4096, auto: 8192, brennt: 16384 };
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), RAND = 900;

// ---------------------------------------------------------------- Raumcode: 6 Zeichen, nichts Verwechselbares (kein 0/O, 1/I/L, 2/Z, 5/S, 8/B, U/V)
export const ZEICHEN = 'ACDEFGHJKMNPQRTVWXY34679';
export function neuerCode() { const n = ZEICHEN.length, grenze = 256 - 256 % n, b = new Uint8Array(24); let s = ''; while (s.length < 6) { crypto.getRandomValues(b); for (const v of b) if (v < grenze && s.length < 6) s += ZEICHEN[v % n]; } return s; }
/** aus Getipptem oder einem ganzen Einladungslink: nur gültige Zeichen, höchstens 6 */
export function codeAus(t) { t = String(t ?? '').slice(0, 400); const m = /[?&]raum=([^&#\s]+)/i.exec(t); return (m ? m[1] : t).toUpperCase().split('').filter((c) => ZEICHEN.includes(c)).join('').slice(0, 6); }
export const istCode = (c) => typeof c === 'string' && c.length === 6 && [...c].every((z) => ZEICHEN.includes(z));

// ---------------------------------------------------------------- Zustand
const B = new ArrayBuffer(LAENGE), D = new DataView(B), RAUS = new Uint8Array(B);
/** z: {art 0 zu Fuß | 1 Fahrzeug, f Schalter, t (ms), x, y, z, h, n (Nicken), r (Rollen), vx, vy, vz, sprung, pose, fz, lenk, gas, dreh, e: 8 Zahlen −1..1, wa Waffe in der Hand (Platz in FOLGE + 1, 0 = keine oder unbekannt), wz 1 = im Anschlag, wn deren Neigung (rad)}. wa, wz und wn liegen, wo ältere Fassungen Nullen schreiben und nichts lesen. Der zurückgegebene Puffer gilt bis zum nächsten Aufruf */
export function packe(z) {
  D.setUint8(0, 0xe0 | FASSUNG); D.setUint8(1, z.art); D.setUint16(2, z.f, true); D.setUint32(4, z.t >>> 0, true); D.setFloat32(8, z.x, true); D.setFloat32(12, z.y, true); D.setFloat32(16, z.z, true);
  D.setInt16(20, Math.round(wrap(z.h) / Math.PI * 32767), true); D.setInt16(22, Math.round(wrap(z.n) / Math.PI * 32767), true); D.setInt16(24, Math.round(wrap(z.r) / Math.PI * 32767), true);
  D.setInt16(26, klemm(z.vx, -500, 500) * 64, true); D.setInt16(28, klemm(z.vy, -500, 500) * 64, true); D.setInt16(30, klemm(z.vz, -500, 500) * 64, true);
  D.setUint8(32, z.sprung & 255); D.setUint8(33, z.pose); D.setUint8(34, z.fz & 255); D.setInt8(35, Math.round(klemm(z.lenk, -1, 1) * 127)); D.setInt8(36, Math.round(klemm(z.gas, -1, 1) * 127)); D.setUint8(37, Math.round(klemm(z.dreh, 0, 1) * 255)); D.setUint16(38, 0);
  for (let i = 0; i < 8; i++) D.setInt8(40 + i, Math.round(klemm(z.e[i] || 0, -1, 1) * 127)); D.setUint8(48, z.wa & 255); D.setUint8(49, z.wz ? 1 : 0); D.setInt8(50, Math.round(klemm(z.wn || 0, -1.27, 1.27) * 100)); D.setUint8(51, 0); return RAUS;
}
/** liest in o hinein; false = kaputt oder nicht von dieser Karte */
export function lies(d, o) {
  let b; if (d instanceof Uint8Array) b = d; else if (d instanceof ArrayBuffer) b = new Uint8Array(d); else if (ArrayBuffer.isView(d)) b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength); else return false; if (b.byteLength !== LAENGE || b[0] !== (0xe0 | FASSUNG) || b[1] > 1 || b[33] >= POSEN.length) return false;
  const v = new DataView(b.buffer, b.byteOffset, LAENGE), x = v.getFloat32(8, true), y = v.getFloat32(12, true), z = v.getFloat32(16, true); if (!(x > X0 - RAND && x < X1 + RAND && z > Z0 - RAND && z < Z1 + RAND && y > -80 && y < 4000)) return false; // NaN fällt hier auch durch
  o.art = b[1]; o.f = v.getUint16(2, true); o.t = v.getUint32(4, true); o.x = x; o.y = y; o.z = z; o.h = v.getInt16(20, true) / 32767 * Math.PI; o.n = v.getInt16(22, true) / 32767 * Math.PI; o.r = v.getInt16(24, true) / 32767 * Math.PI; o.vx = v.getInt16(26, true) / 64; o.vy = v.getInt16(28, true) / 64; o.vz = v.getInt16(30, true) / 64;
  o.sprung = b[32]; o.pose = b[33]; o.fz = b[34]; o.lenk = klemm(v.getInt8(35) / 127, -1, 1); o.gas = klemm(v.getInt8(36) / 127, -1, 1); o.dreh = b[37] / 255; for (let i = 0; i < 8; i++) o.e[i] = klemm(v.getInt8(40 + i) / 127, -1, 1); o.wa = b[48]; o.wz = b[49] & 1; o.wn = v.getInt8(50) / 100; return true;
}
export const leer = () => ({ art: 0, f: 0, t: 0, x: 0, y: 0, z: 0, h: 0, n: 0, r: 0, vx: 0, vy: 0, vz: 0, sprung: 0, pose: 0, fz: 0, lenk: 0, gas: 0, dreh: 0, e: [0, 0, 0, 0, 0, 0, 0, 0], wa: 0, wz: 0, wn: 0 });

// ---------------------------------------------------------------- Kleinkram in Textform
/** Spielername: sichtbare Zeichen, höchstens 14. Angezeigt wird er nur über textContent */
export function name(t, ersatz = 'Jemand') { if (typeof t !== 'string') return ersatz; const s = [...t.slice(0, 80).normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}\p{Bidi_Control}<>&"`]/gu, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim(); return s || ersatz; }
export const kennung = (s) => typeof s === 'string' && s.length > 0 && s.length <= 40 && /^[\w-]+$/.test(s);
const FARBE = /^#[0-9a-f]{6}$/i, zahl = (v, a, b) => typeof v === 'number' && v >= a && v <= b;
export const ganz = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
export const komma = zahl;
/** Farbe: '#rrggbb', bis zu drei davon, oder ein kurzes Farbkürzel aus dem Bestand (die Fahrzeugklasse kennt es oder nimmt ihre Hausfarbe) */
export const farbe = (c) => typeof c === 'string' ? (FARBE.test(c) ? c.toLowerCase() : null) : Array.isArray(c) && c.length > 0 && c.length <= 3 && c.every((q) => typeof q === 'string' && FARBE.test(q)) ? c.map((q) => q.toLowerCase()) : null;
const TEILE = ['korb', 'windschild', 'fuchsschwanz', 'fahne', 'kennzeichen', 'lichterkette', 'geweih', 'geschenke'];
/** Beschreibung eines Fahrzeugs {nr, typ, farbe, teile}; typen = vehicles.types. null = gibt es nicht */
export function fahrzeug(d, typen) { if (!d || !ganz(d.nr, 0, 255) || typeof d.typ !== 'string' || !Object.hasOwn(typen, d.typ)) return null; const teile = {}; for (const k of TEILE) if (d.teile?.[k] === 1) teile[k] = true; const f = d.typ === 'tretboot' && d.farbe === '#f6f4ee!' ? d.farbe : farbe(d.farbe); /* der Schwan mit Krone */ return { nr: d.nr, typ: d.typ, farbe: f, teile }; }
export const teileVon = (z) => { const o = {}; for (const k of TEILE) if (z?.[k] === true) o[k] = 1; return o; };
