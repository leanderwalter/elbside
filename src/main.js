// Start und Hauptschleife. Reihenfolge der Systeme steht in src/systems.js.
import * as THREE from 'three';
import { Bus } from './core/bus.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { t, getLang, setLang } from './core/i18n.js';
import { defaults } from './core/defaults.js';
import { SYSTEMS } from './systems.js';

const q = new URLSearchParams(location.search), canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('test') });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.1;
const bus = new Bus(), save = new Save(bus);
const SET = { lang: getLang(), quality: 'auto', volume: .8, music: .5, sens: 1, invertY: false, units: 'kmh', fov: 60, blood: false, minimap: true, subtitles: true };
const settings = { ...SET, ...save.get('settings', {}), set(k, v) { this[k] = v; const { set, ...rest } = this; save.set('settings', rest); if (k === 'lang') setLang(v); bus.emit('settings', { k, v }); } };
if (q.get('q')) settings.quality = q.get('q');
setLang(settings.lang);
const ctx = {
  THREE, renderer, canvas, uiRoot: document.getElementById('ui'), scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(settings.fov, 1, .1, 14000),
  bus, save, settings, input: new Input(canvas), t, query: q, time: { now: 0, dt: 0, frame: 0, scale: 1 }, paused: false, playing: false, systems: [],
  /** Güte: 0 niedrig, 1 mittel, 2 hoch */
  get quality() { return { low: 0, medium: 1, high: 2 }[settings.quality] ?? 1; },
  /** eigener Zeichenaufruf (Nachbearbeitung); setzt das sky-System */
  render: null,
};
/** Spiel beginnt (Menü zu) */
ctx.play = () => { ctx.playing = true; ctx.paused = false; bus.emit('play'); };
ctx.pause = (v = true) => { ctx.paused = v; bus.emit('pause', v); };
window.E = ctx; const fallback = defaults(ctx); Object.assign(ctx, fallback); ctx.scene.add(ctx.camera); ctx.camera.position.set(0, 60, 120);
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 2][ctx.quality]) * (settings.renderScale ?? 1)); renderer.setSize(w, h, false); ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); bus.emit('resize', { w, h }); }
addEventListener('resize', size); bus.on('settings', ({ k }) => { if (k === 'quality' || k === 'renderScale') size(); }); size();

const only = q.get('only')?.split(','), skip = q.get('skip')?.split(',') ?? [], boot = document.querySelector('#boot b');
const timing = ctx.timing = {}; let failed = ctx.failed = [];
for (const [i, s] of SYSTEMS.entries()) {
  if (only && !s.core && !only.includes(s.id) || skip.includes(s.id)) continue;
  const a = performance.now();
  try { const m = (await s.load()).default; if (m.stub) continue; const d = fallback[s.id] ?? {}; for (const k of Object.keys(d)) if (!(k in m)) m[k] = d[k]; ctx[s.id] = m; await m.init?.(ctx); ctx.systems.push(m); }
  catch (e) { failed.push(s.id); console.error(`[system] ${s.id}`, e); if (fallback[s.id]) ctx[s.id] = fallback[s.id]; }
  timing[s.id] = Math.round(performance.now() - a); if (boot) boot.textContent = `Elbside … ${Math.round((i + 1) / SYSTEMS.length * 100)} %`; bus.emit('boot', (i + 1) / SYSTEMS.length);
}
document.getElementById('boot').style.opacity = 0; setTimeout(() => document.getElementById('boot')?.remove(), 700);
bus.emit('ready');
if (q.has('auto') || !ctx.menu?.open) { // Teststart ohne Menü: ?auto&x=&z=&h=&hour=&weather=&game=
  ctx.play(); const f = (k, d) => q.has(k) ? +q.get(k) : d;
  if (q.has('x')) ctx.player?.teleport?.(f('x', 0), f('z', 0), f('h', 0)); if (q.has('hour')) ctx.sky.setHour(f('hour', 14)); if (q.has('weather')) ctx.sky.setWeather(q.get('weather'));
  if (q.has('game')) ctx.minigames?.start?.(q.get('game'));
}
let last = performance.now(), warned = new Map();
function call(s, fn, dt) { try { s[fn](dt, ctx); } catch (e) { const n = (warned.get(s.id) ?? 0) + 1; warned.set(s.id, n); if (n < 4) console.error(`[system] ${s.id}.${fn}`, e); if (n === 300) { console.error(`[system] ${s.id} abgeschaltet`); s[fn] = () => {}; } } }
function frame(now) {
  requestAnimationFrame(frame); const real = Math.min(.1, Math.max(0, now - last) / 1000); last = now; ctx.input.update();
  const dt = ctx.paused ? 0 : Math.min(.05, real) * ctx.time.scale; ctx.time.dt = dt; ctx.time.now += dt; ctx.time.real = real; ctx.time.frame++;
  for (const s of ctx.systems) { if (dt && s.update) call(s, 'update', dt); if (s.frame) call(s, 'frame', real); }
  for (const s of ctx.systems) if (s.late) call(s, 'late', dt); // Kamera, Himmel: nach allen Bewegungen
  if (ctx.render) ctx.render(real); else renderer.render(ctx.scene, ctx.camera);
  ctx.booted = true;
}
requestAnimationFrame(frame);
