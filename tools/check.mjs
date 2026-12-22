// Rauchtest aller Minispiele im vollen Spiel: laden, 5 s laufen, Bild, abbrechen, Reste zählen. Läuft in Teilen: node tools/check.mjs --part 1/4 [--games a,b] [--shots]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const o = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2); o[k] = process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] == null ? '1' : process.argv[++i]; }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), [part, of] = (o.part ?? '1/1').split('/').map(Number); mkdirSync('.shots/check', { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } });
let cur = 'start'; const errs = {}, note = (s) => { const m = (errs[cur] ??= {}); m[s] = (m[s] ?? 0) + 1; };
p.on('pageerror', (e) => note((e.stack ?? e.message).slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error') note(m.text().slice(0, 300)); });
await p.goto(`http://localhost:${o.port ?? 5180}/?auto=1&test=1&q=${o.q ?? 'medium'}`); await p.waitForFunction(() => window.E?.booted, null, { timeout: 90e3 });
const all = await p.evaluate(() => E.minigames.list.map((s) => s.id)), list = (o.games ? o.games.split(',') : all).filter((_, i) => i % of === part - 1), rows = [], stat = () => p.evaluate(() => { let c = 0; const s = new Set(); for (const l of E.world.colliders.values()) for (const x of l) s.add(x); c = s.size; return { geo: E.renderer.info.memory.geometries, tex: E.renderer.info.memory.textures, col: c, scene: E.scene.children.length }; });
console.log('Systeme ausgefallen:', await p.evaluate(() => E.failed), 'Ladezeiten:', JSON.stringify(await p.evaluate(() => E.timing)));
for (const id of list) {
  cur = id; const a = await stat(), t0 = Date.now(); await p.evaluate((g) => { window.R = undefined; E.minigames.start(g).then((r) => { window.R = r; }); }, id);
  const ok = await p.waitForFunction(() => E.minigames.active?.running || window.R !== undefined, null, { timeout: 25e3 }).then(() => true, () => false), load = Date.now() - t0;
  await p.keyboard.down('KeyW'); await sleep(2500); await p.keyboard.up('KeyW'); await p.keyboard.press('Space');
  const f = await p.evaluate(async () => { const n = E.time.frame, t = performance.now(); let worst = 0, l = t; await new Promise((r) => { const k = () => { const x = performance.now(); worst = Math.max(worst, x - l); l = x; x - t > 1500 ? r() : requestAnimationFrame(k); }; requestAnimationFrame(k); }); return { fps: Math.round((E.time.frame - n) / (performance.now() - t) * 1000), worst: Math.round(worst), calls: E.renderer.info.render.calls, tris: E.renderer.info.render.triangles }; });
  if (o.shots) await p.screenshot({ path: `.shots/check/${id}.png` });
  await p.evaluate(() => E.minigames.quit()); const ended = await p.waitForFunction(() => !E.minigames.active, null, { timeout: 10e3 }).then(() => true, () => false); await sleep(700); const z = await stat();
  const r = { id, ok, ended, load, ...f, geo: z.geo - a.geo, tex: z.tex - a.tex, col: z.col - a.col, scene: z.scene - a.scene, err: errs[id] ?? null }; rows.push(r); console.log(JSON.stringify(r)); if (!ended) break;
}
writeFileSync(`.shots/check/teil-${part}.json`, JSON.stringify({ rows, errs }, null, 1)); if (errs.start) console.log('Beim Start:', JSON.stringify(errs.start)); await b.close();
