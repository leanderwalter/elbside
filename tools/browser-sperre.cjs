// Gemeinsame Warteschlange für alle Testbrowser auf diesem Rechner: höchstens SLOTS gleichzeitig, dazu eine eigene Spur je SHOT_LOCK.
// Eingehängt in node_modules/playwright-core/index.js (nur während des Baus mit vielen Agenten, nicht Teil des Spiels).
const fs = require('node:fs'), path = require('node:path');
const DIR = path.join(__dirname, '..', '.shots'), SLOTS = +(process.env.BROWSER_SLOTS ?? 4), MAX = 300e3, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
async function platz() {
  fs.mkdirSync(DIR, { recursive: true }); const own = process.env.SHOT_LOCK, names = own ? [`browser-${own}`] : Array.from({ length: SLOTS }, (_, i) => `browser-${i}`);
  for (let k = 0; ; k++) {
    for (const n of names) { const f = path.join(DIR, n); try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return f; } catch { try { if (!lebt(+fs.readFileSync(f, 'utf8'))) fs.unlinkSync(f); } catch { /* gerade frei geworden */ } } }
    if (k === 20) console.error('(wartet auf einen freien Testbrowser, der Rechner ist geteilt)'); await sleep(900 + Math.random() * 900);
  }
}
exports.umhuellen = (chromium) => { for (const m of ['launch', 'launchPersistentContext']) { const alt = chromium[m].bind(chromium); chromium[m] = async (...a) => {
  const f = await platz(), frei = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) fs.unlinkSync(f); } catch { /* weg */ } }; process.once('exit', frei);
  try { const b = await alt(...a), t = setTimeout(() => { console.error('Testbrowser nach 5 min geschlossen, damit andere drankommen. Lauf bitte kürzer machen.'); b.close().catch(() => {}); }, MAX); t.unref(); b.on(m === 'launch' ? 'disconnected' : 'close', () => { clearTimeout(t); frei(); }); return b; } catch (e) { frei(); throw e; }
}; } };
