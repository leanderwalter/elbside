// Gemeinsame Warteschlange für alle Testbrowser auf diesem Rechner: höchstens SLOTS gleichzeitig, der Reihe nach, dazu eine eigene Spur je SHOT_LOCK.
// Eingehängt in node_modules/playwright-core/index.js (nur während des Baus mit vielen Agenten, nicht Teil des Spiels). shot.mjs ruft platz() selbst auf.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const DIR = path.join(__dirname, '..', '.shots'), WARTE = path.join(DIR, 'warte'), SLOTS = +(process.env.BROWSER_SLOTS ?? 3), MAX = 300e3, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } }, weg = (f) => { try { fs.unlinkSync(f); } catch { /* schon weg */ } };
const nimm = (f) => { try { fs.writeFileSync(f, String(process.pid), { flag: 'wx' }); return true; } catch { return false; } };
const belegt = (f) => { let s; try { s = fs.readFileSync(f, 'utf8'); } catch { return false; } if (s && !lebt(+s)) { weg(f); return false; } return true; };
const speicher = () => { try { return +require('node:child_process').execFileSync('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_level']); } catch { return 0; } };
let meiner = null; // ein Prozess hält höchstens einen Platz über platz()
// wartet auf einen Platz; hoechstens = Millisekunden, danach null. Wer mit demselben Befehl wiederkommt, behält seinen Rang.
async function platz({ hoechstens = Infinity } = {}) {
  if (process.env.SHOT_LOCK !== 'lead') try { require('node:os').setPriority(14); } catch { /* egal */ } // Hintergrund: wer gerade am Rechner spielt, hat Vorrang; der Browser erbt das
  fs.mkdirSync(WARTE, { recursive: true }); const spur = process.env.SHOT_LOCK, pool = /^lead2?$/.test(spur ?? ''), coup = pool && /\.shots\/coup\//.test(process.argv[1] ?? ''), own = coup ? 'coup' : pool ? 'pool' : spur, t0 = Date.now(), names = (coup ? ['browser-lead3'] /* Mission: nur ein Platz, die anderen Stücke gehen vor */ : pool ? ['browser-lead', 'browser-lead2', 'browser-lead3'] /* lead und lead2 teilen sich drei Plätze; mit fünf wartet alles auf die Grafikkarte, ein Lauf dauerte dann 9 bis 15 statt 1 bis 3 Minuten */ : own ? [`browser-${own}`] : Array.from({ length: SLOTS }, (_, i) => `browser-${i}`)).map((n) => path.join(DIR, n));
  const bon = path.join(WARTE, 'bon-' + crypto.createHash('md5').update(process.argv.slice(1).join('\0')).digest('hex').slice(0, 12)); let rang = t0;
  try { const alt = +fs.readFileSync(bon, 'utf8'); if (t0 - alt < 45 * 60e3) rang = alt; weg(bon); } catch { /* erster Versuch */ }
  const karte = path.join(WARTE, `${own ?? 'alle'}~${rang}~${process.pid}`), pre = (own ?? 'alle') + '~'; fs.writeFileSync(karte, ''); const raus = () => weg(karte); process.once('exit', raus);
  for (let k = 0; ; k++) {
    const frei = names.filter((f) => !belegt(f) && (!f.endsWith('lead5') || speicher() > 40)), vor = fs.readdirSync(WARTE).filter((n) => n.startsWith(pre)).map((n) => n.split('~')).filter(([, r, pid]) => (+r < rang || (+r === rang && +pid < process.pid)) && (lebt(+pid) || weg(path.join(WARTE, `${pre}${r}~${pid}`)))).length;
    if (frei.length > vor) for (const f of frei) if (nimm(f)) { raus(); process.once('exit', () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) weg(f); } catch { /* weg */ } }); return f; }
    if (Date.now() - t0 > hoechstens) { fs.writeFileSync(bon, String(rang)); raus(); return null; }
    if (k === 15) console.error(`(wartet auf einen freien Testbrowser, ${vor} davor)`); await sleep(900 + Math.random() * 600);
  }
}
// Läuft auf 5180 kein Entwicklungsserver, holt sich der Test einen, der von allein wieder endet (testserver.mjs)
const antwortet = () => fetch('http://localhost:5180/', { signal: AbortSignal.timeout(20e3) }).then((r) => r.ok, (e) => e.name === 'TimeoutError'); // langsam ist nicht aus
async function server() { if (await antwortet()) return; const log = fs.openSync(path.join(DIR, 'testserver.log'), 'a'); require('node:child_process').spawn(process.execPath, [path.join(__dirname, 'testserver.mjs')], { detached: true, stdio: ['ignore', log, log] }).unref(); for (let i = 0; i < 60; i++) { await sleep(1000); if (await antwortet()) return; } console.error('(kein Entwicklungsserver auf 5180, siehe .shots/testserver.log)'); }
exports.platz = async (o) => { meiner = await platz(o); if (meiner) await server(); return meiner; };
exports.umhuellen = (chromium) => { for (const m of ['launch', 'launchPersistentContext']) { const alt = chromium[m].bind(chromium); chromium[m] = async (...a) => {
  if (meiner) return alt(...a);
  const f = await platz(); await server(); const frei = () => { try { if (fs.readFileSync(f, 'utf8') === String(process.pid)) weg(f); } catch { /* weg */ } };
  try { const b = await alt(...a), t = setTimeout(() => { console.error('Testbrowser nach 5 min geschlossen, damit andere drankommen. Lauf bitte kürzer machen.'); b.close().catch(() => {}); }, MAX); t.unref(); b.on(m === 'launch' ? 'disconnected' : 'close', () => { clearTimeout(t); frei(); }); return b; } catch (e) { frei(); throw e; }
}; } };
