#!/usr/bin/env node
// Rechenschlange für viele gleichzeitige Agenten: führt einen Befehl erst aus, wenn ein Rechenplatz frei ist (der Reihe nach). Nur während des Baus nötig, nicht Teil des Spiels.
//   node tools/dran.mjs -- node .shots/x/sim.mjs 1 2 3
// Plätze: 3 im Stromsparmodus, sonst 5 (RECHNER_PLAETZE überschreibt). Wartet höchstens 8 min; danach Ausstieg mit Code 75, dann denselben Befehl noch einmal starten.
import { spawn, execSync } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import { setPriority } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '.shots', 'rechner'), i = process.argv.indexOf('--'), cmd = process.argv.slice(i < 0 ? 2 : i + 1);
if (!cmd.length) { console.error('Aufruf: node tools/dran.mjs -- <Befehl>'); process.exit(2); }
mkdirSync(DIR, { recursive: true }); let sparsam = false; try { sparsam = /lowpowermode\s+1/.test(execSync('pmset -g', { encoding: 'utf8' })); } catch { /* egal */ }
const N = +(process.env.RECHNER_PLAETZE ?? (sparsam ? 3 : 5)), t0 = Date.now(), karte = join(DIR, `karte~${t0}~${process.pid}`), schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const lebt = (p) => { try { process.kill(+p, 0); return true; } catch { return false; } }, weg = (f) => { try { unlinkSync(f); } catch { /* schon weg */ } };
let platz = null; const auf = () => { weg(karte); if (platz) weg(platz); }; process.on('exit', auf); for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => { kind?.kill(s); process.exit(130); });
let kind = null; writeFileSync(karte, '');
for (let k = 0; !platz; k++) {
  const L = readdirSync(DIR); let vor = 0; for (const n of L) if (n.startsWith('karte~')) { const [, t, p] = n.split('~'); if (!lebt(p)) weg(join(DIR, n)); else if (+t < t0 || (+t === t0 && +p < process.pid)) vor++; }
  const frei = []; for (let q = 0; q < N; q++) { const f = join(DIR, 'platz-' + q); let p = null; try { p = readFileSync(f, 'utf8'); } catch { /* frei */ } if (p === null) frei.push(f); else if (p && !lebt(p)) { weg(f); frei.push(f); } }
  if (frei.length > vor) for (const f of frei) { try { writeFileSync(f, String(process.pid), { flag: 'wx' }); platz = f; break; } catch { /* vergeben */ } }
  if (platz) break; if (Date.now() - t0 > 480e3) { console.log('Rechenschlange zu lang. Denselben Befehl noch einmal starten.'); process.exit(75); } if (k === 20) console.error(`(wartet auf einen Rechenplatz, ${vor} davor)`); await schlaf(400 + Math.random() * 300);
}
try { setPriority(15); } catch { /* egal */ } // Hintergrund: wer gerade am Rechner spielt, hat Vorrang
weg(karte); kind = spawn(cmd[0], cmd.slice(1), { stdio: 'inherit' }); kind.on('error', (e) => { console.error(e.message); process.exit(127); }); kind.on('exit', (c, s) => process.exit(s ? 1 : c ?? 0));
