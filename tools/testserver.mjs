// Entwicklungsserver nur für die Dauer der Tests: ein Testbrowser holt ihn sich über browser-sperre.cjs, wenn auf 5180 keiner läuft.
// Endet von allein, sobald zwei Minuten lang kein Test mehr einen Browserplatz hält, spätestens nach zwei Stunden (der nächste Test holt sich dann einen neuen).
import { createServer } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)), shots = root + '.shots/', start = Date.now(); let zuletzt = start;
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const inArbeit = () => readdirSync(shots).some((n) => { if (!n.startsWith('browser-')) return false; try { const p = +readFileSync(shots + n, 'utf8'); return p > 0 && lebt(p); } catch { return false; } });
const s = await createServer({ root, server: { port: 5180, strictPort: true } }); await s.listen(); console.log(new Date().toISOString(), 'an', process.pid);
setInterval(async () => { const jetzt = Date.now(), an = inArbeit(); if (an) zuletzt = jetzt; if (jetzt - zuletzt > 120e3 || !an && jetzt - start > 6900e3 || jetzt - start > 7200e3) { console.log(new Date().toISOString(), 'aus'); await s.close(); process.exit(0); } }, 5000);
