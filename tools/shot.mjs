// Bild aus dem laufenden Spiel. Braucht den Entwicklungsserver (npm run dev, Port 5180). Höchstens drei Browser gleichzeitig (Sperrdateien).
//   node tools/shot.mjs --at 0,20,0 --cam "x,y,z,tx,ty,tz" --hour 14 --weather rain --game angeln --games angeln --only terrain,buildings --skip peds --keys "w:1500,Space:100" --eval "E.player.pos.x" --wait 2500 --shots 3 --every 1000 --size 1280x720 --out .shots/name.png --page index.html
import { chromium } from 'playwright-core';
import { openSync, closeSync, unlinkSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { setPriority } from 'node:os';
try { setPriority(2); } catch { /* egal */ } // Rechner bleibt bedienbar; der Browser erbt das
const o = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { if (process.argv[i].includes('=')) { const [a, ...b] = process.argv[i].slice(2).split('='); o[a] = b.join('='); continue; } const k = process.argv[i].slice(2); o[k] = process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? '1' : process.argv[++i]; }
const SLOTS = +(process.env.SHOT_SLOTS ?? 3), sleep = (ms) => new Promise((r) => setTimeout(r, ms)); mkdirSync('.shots', { recursive: true });
const own = process.env.SHOT_LOCK; // eigene Spur, z. B. SHOT_LOCK=schwalbe
const [w, h] = (o.size ?? '1280x720').split('x').map(Number), VP = { viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: !!o.touch };
let lock; const t0 = Date.now(); for (; !lock;) { for (let i = 0; i < (own ? 1 : SLOTS) && !lock; i++) { const f = own ? `.shots/lock-${own}` : `.shots/lock${i}`; try { closeSync(openSync(f, 'wx')); writeFileSync(f, String(process.pid)); lock = f; } catch { try { if (Date.now() - statSync(f).mtimeMs > 400e3) unlinkSync(f); } catch { /* weg */ } } } if (!lock) { if (Date.now() - t0 > 540e3) { console.log('Warteschlange zu lang'); process.exit(2); } await sleep(1200 + Math.random() * 900); } }
const free = () => { try { unlinkSync(lock); } catch { /* weg */ } }; process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1)); 
// eigenes Profil je Spur: Shader- und Programmspeicher bleiben erhalten, das spart beim nächsten Start den Großteil der Zeit
const b = await chromium.launchPersistentContext(resolve('.shots/profil-' + lock.replace(/.*lock-?/, '')), { ...VP, channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
setTimeout(() => { console.log('Zeit abgelaufen (90 s)'); process.exit(3); }, 90e3).unref();
const p = b.pages()[0] ?? await b.newPage(), err = new Map();
const note = (s) => err.set(s, (err.get(s) ?? 0) + 1); p.on('pageerror', (e) => note('FEHLER ' + (e.stack ?? e.message).slice(0, 500))); p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) || o.log) note(m.type() + ' ' + m.text().slice(0, 500)); });
const q = new URLSearchParams({ auto: 1, test: 1, q: o.q ?? 'medium' }); if (o.menu) { q.delete('auto'); q.delete('test'); } if (o.cards) q.delete('test'); if (o.at) { const [x, z, a] = o.at.split(',').map(Number); q.set('x', x); q.set('z', z); q.set('h', a || 0); } for (const k of ['hour', 'weather', 'game', 'games', 'only', 'skip', 'lang']) if (o[k]) q.set(k, o[k]);
await p.addInitScript(() => { try { if (!sessionStorage.getItem('t')) { localStorage.clear(); sessionStorage.setItem('t', '1'); } } catch { /* egal */ } });
await p.goto(`http://localhost:${o.port ?? 5180}/${o.page ?? ''}?${o.query ?? q}`, { waitUntil: 'domcontentloaded' });
if (!o.page) await p.waitForFunction(() => window.E?.booted, null, { timeout: 60e3 }).catch(() => note('nicht gestartet'));
if (o.cam) await p.evaluate((c) => { const [x, y, z, a, b, d] = c.split(',').map(Number); E.cam.override((k) => { k.position.set(x, y, z); k.lookAt(a, b, d); }); }, o.cam);
await sleep(+(o.wait ?? 2500)); if (o.eval0) console.log('eval0:', JSON.stringify(await p.evaluate(o.eval0)));
for (const k of (o.keys ?? '').split(',').filter(Boolean)) { const [c, ms] = k.split(':'); if (c === 'wait') { await sleep(+ms); continue; } await p.keyboard.down(c); await sleep(+(ms ?? 60)); await p.keyboard.up(c); await sleep(60); }
if (o.click) { const [x, y] = o.click.split(',').map(Number); await p.mouse.click(x, y); await sleep(400); }
if (o.eval) console.log('eval:', JSON.stringify(await p.evaluate(o.eval).catch((e) => 'Fehler: ' + e.message)));
const out = o.out ?? '.shots/shot.png'; mkdirSync(dirname(out), { recursive: true });
for (let i = 0; i < +(o.shots ?? 1); i++) { if (i) await sleep(+(o.every ?? 1000)); const f = +(o.shots ?? 1) > 1 ? out.replace(/\.png$/, `-${i}.png`) : out; await p.screenshot({ path: f }); console.log(f); }
if (!o.page) console.log(JSON.stringify(await p.evaluate(async () => { const n = E.time.frame, t = performance.now(); await new Promise((r) => setTimeout(r, 1200)); return { fps: Math.round((E.time.frame - n) / (performance.now() - t) * 1000), calls: E.renderer.info.render.calls, tris: E.renderer.info.render.triangles, tex: E.renderer.info.memory.textures, geo: E.renderer.info.memory.geometries, failed: E.failed, pos: E.player?.pos && [E.player.pos.x, E.player.pos.y, E.player.pos.z].map((v) => +v.toFixed(1)), mg: E.minigames?.active?.spec.id }; }).catch((e) => e.message)));
for (const [s, n] of err) console.log(`${n}× ${s}`); await b.close(); process.exit(0);
