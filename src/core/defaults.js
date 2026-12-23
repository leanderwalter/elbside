// Notfall-Fassungen aller Dienste. Jedes System darf fehlen oder kaputt sein, der Rest läuft weiter. Wer ein System baut, ersetzt die Fassung über ctx[id].
import { t } from './i18n.js';
const no = () => {}, handle = () => ({ stop: no, setVolume: no, setRate: no, setRpm: no, setLoad: no, setPos: no });
export function defaults(ctx) {
  const { THREE } = ctx, box = (el, css) => { el.style.cssText = css; ctx.uiRoot.append(el); return el; };
  let toastEl, promptEl, objEl;
  return {
    ui: {
      toast(s) { toastEl ??= box(document.createElement('div'), 'position:absolute;top:20px;left:50%;transform:translateX(-50%);background:#000a;padding:8px 14px;border-radius:6px'); toastEl.textContent = t(s); clearTimeout(toastEl.t); toastEl.style.opacity = 1; toastEl.t = setTimeout(() => { toastEl.style.opacity = 0; }, 3000); },
      prompt(id, s) { promptEl ??= box(document.createElement('div'), 'position:absolute;bottom:90px;left:50%;transform:translateX(-50%);background:#000a;padding:8px 14px;border-radius:6px'); promptEl.textContent = t(s); promptEl.style.display = s ? '' : 'none'; },
      objective(s) { objEl ??= box(document.createElement('div'), 'position:absolute;top:20px;right:20px;background:#000a;padding:8px 14px;border-radius:6px;max-width:320px'); objEl.textContent = t(s); objEl.style.display = s ? '' : 'none'; },
      banner(a, b) { this.toast(t(a) + (b ? ' – ' + t(b) : '')); }, subtitle(n, s) { this.toast((n ? t(n) + ': ' : '') + t(s)); return Promise.resolve(); }, dialog({ name, text, options }) { this.subtitle(name, text); return Promise.resolve(options?.length ? 0 : -1); },
      marker: no, stat: no, progress: no, fade: () => Promise.resolve(), panel(el) { el.style.pointerEvents = 'auto'; ctx.uiRoot.append(el); return () => el.remove(); }, confirm: () => Promise.resolve(true), hud: no, isOpen: () => false,
    },
    audio: { play: handle, engine: handle, voice: handle, music: no, register: no, ambient: no, setVolume: no, resume: no },
    sky: { hour: 14, weather: 'clear', sunDir: new THREE.Vector3(.4, .8, .3).normalize(), night: 0, setHour(h) { this.hour = h; }, setWeather(w) { this.weather = w; }, flash: no },
    map: { setRoute: no, clearRoute: no, open: no, close: no, isOpen: false },
    people: { make(o = {}) { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.CapsuleGeometry(.28, 1.2, 4, 12), new THREE.MeshStandardMaterial({ color: o.color ?? 0x3f6fa8 })); m.position.y = .9; m.castShadow = true; g.add(m); return { object3d: g, play: no, setSpeed: no, lookAt: no, hold: no, say: no, update: no, dispose() { g.removeFromParent(); } }; } },
    vehicles: { list: [], types: {}, register: no, spawn: () => null, remove: no, nearest: () => null, model: () => null },
    traffic: { setDensity: no }, peds: { setDensity: no }, trains: { list: [] }, story: { active: false }, shop: {}, collectibles: {}, achievements: { unlock: no },
    cam: { override: no, shake: no, setFov: no, snap: no, mode: 'third' },
  };
}
