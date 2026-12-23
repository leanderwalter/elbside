#!/usr/bin/env node
// Haustüren der ganzen Stadt nach public/data/tueren.bin: Int16, je Tür x*5, z*5 (0,6 m vor der Wand, Weltmeter), nach x sortiert.
// Dieselbe Rechnung wie im Spiel (src/world/worker-buildings.js), darum nach jeder Änderung an Häusern, Straßen oder buildings-build.js neu laufen lassen:
//   node tools/dran.mjs -- node tools/geo/tueren.mjs
// Genutzt von src/world/furniture-frei.js (Möbel, Hecken, Parkplätze halten Türen frei) und tools/geo/orte_frei.mjs (Bäume, Laternen).
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
const D = new URL('../../public/data/', import.meta.url), W = 2561, H = 1921, json = (p) => JSON.parse(readFileSync(new URL(p, D)));
globalThis.fetch = async (u) => { const p = new URL(u); if (!existsSync(p)) return { ok: false, headers: new Map() }; const b = readFileSync(p); return { ok: true, headers: new Map(), json: async () => JSON.parse(b) }; };
globalThis.onmessage = null; let warte; globalThis.postMessage = (m) => { if (m.t === 'near' || m.t === 'fail') warte?.(m); else if (m.t === 'err') console.log('Haus', m.i, String(m.m).slice(0, 200)); };
await import('../../src/world/worker-buildings.js'); const sende = (d) => globalThis.onmessage({ data: d }), b = readFileSync(new URL('terrain.bin', D)), h = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
sende({ t: 'init', base: D.href, poi: json('poi.json').poi, walls: [], canopies: json('buildings/index.json').daecher ?? [] });
const hoehen = (tx, tz) => { const m = 133, i0 = tx * 128 - 2, j0 = tz * 128 - 2, d = new Int16Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) d[j * m + i] = h[Math.min(H - 1, Math.max(0, j + j0)) * W + Math.min(W - 1, Math.max(0, i + i0))]; return { d, n: m, m, x0: -5120 + i0 * 4, z0: -4096 + j0 * 4 }; };
const T = []; for (let tz = 0; tz < 15; tz++) for (let tx = 0; tx < 20; tx++) { const m = await new Promise((r) => { warte = r; sende({ t: 'near', tx, tz, det: false, H: hoehen(tx, tz) }); }); if (m.t === 'fail') { console.log('Kachel', tx, tz, m.m); process.exit(1); } for (let i = 0; i < m.doors.length; i += 5) T.push([Math.round(m.doors[i + 1] * 5), Math.round(m.doors[i + 3] * 5)]); }
T.sort((a, c) => a[0] - c[0] || a[1] - c[1]); writeFileSync(new URL('tueren.bin', D), Buffer.from(Int16Array.from(T.flat()).buffer)); console.log(T.length, 'Haustüren,', T.length * 4, 'Bytes'); process.exit(0);
