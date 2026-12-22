// Eingaben als Aktionen. down(a) gehalten, pressed(a) in diesem Bild gedrückt, released(a), axis(a) -1..1. Tastatur, Maus, Gamepad, Touch (über virtual()).
export const ACTIONS = {
  fwd: { k: ['KeyW', 'ArrowUp'] }, back: { k: ['KeyS', 'ArrowDown'] }, left: { k: ['KeyA', 'ArrowLeft'] }, right: { k: ['KeyD', 'ArrowRight'] },
  jump: { k: ['Space'], p: 0 }, sprint: { k: ['ShiftLeft', 'ShiftRight'], p: 10 }, walk: { k: ['AltLeft', 'CapsLock'] },
  use: { k: ['KeyF'], p: 3 }, talk: { k: ['KeyE'], p: 2 }, enter: { k: ['Enter'], p: 0 }, cancel: { k: ['Escape'], p: 1 },
  job: { k: ['KeyT'], p: 12 }, map: { k: ['KeyM'], p: 8 }, camera: { k: ['KeyC'], p: 11 }, horn: { k: ['KeyH'], p: 10 }, lights: { k: ['KeyL'], p: 13 }, radio: { k: ['KeyR'], p: 14 },
  handbrake: { k: ['Space'], p: 0 }, up: { k: ['Space', 'KeyR'], p: 5 }, downw: { k: ['ShiftLeft', 'KeyC'], p: 4 }, yawL: { k: ['KeyQ'], p: 4 }, yawR: { k: ['KeyE'], p: 5 },
  schwalbe: { k: ['KeyB'], p: 15 }, fire: { m: 0, k: ['KeyX'], p: 7 }, aim: { m: 2, p: 6 }, phone: { k: ['Tab'], p: 9 }, photo: { k: ['KeyP'] }, pause: { k: ['Escape'], p: 9 },
};
const LABEL = { Space: { de: 'Leertaste', en: 'Space' }, ShiftLeft: 'Shift', ShiftRight: 'Shift', AltLeft: 'Alt', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', CapsLock: 'Caps', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.now = new Set(); this.prev = new Set(); this.hit = new Set(); this.virt = new Map(); this.mouse = { dx: 0, dy: 0, wheel: 0, x: 0, y: 0, buttons: 0 }; this.locked = false; this.gamepad = null; this.lastDevice = 'keyboard'; this.enabled = true; this.typed = [];
    this.bind = structuredClone(ACTIONS);
    addEventListener('keydown', (e) => { if (e.target?.matches?.('input,textarea,select')) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(e.code) && !e.metaKey) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.hit.add(e.code); this.typed.push(e.code); } this.lastDevice = 'keyboard'; });
    addEventListener('keyup', (e) => this.keys.delete(e.code)); addEventListener('blur', () => { this.keys.clear(); this.mouse.buttons = 0; });
    el.addEventListener('mousedown', (e) => { this.mouse.buttons |= 1 << e.button; this.hit.add('M' + e.button); this.lastDevice = 'keyboard'; });
    addEventListener('mouseup', (e) => { this.mouse.buttons &= ~(1 << e.button); }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (this.locked || this.mouse.buttons & 1 && this.dragLook) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    el.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === el; });
    this.dragLook = true;
  }
  lock() { if (!this.locked) try { this.el.requestPointerLock()?.catch?.(() => {}); } catch { /* egal */ } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }
  /** für Touch-Oberfläche und Tests: virtual('fwd', 1) */
  virtual(a, v) { if (v) this.virt.set(a, v); else this.virt.delete(a); }
  update() {
    this.prev = this.now; this.now = new Set(); const g = this.gamepad = [...(navigator.getGamepads?.() ?? [])].find(Boolean) ?? null;
    if (g && (g.buttons.some((b) => b.pressed) || g.axes.some((v) => Math.abs(v) > .4))) this.lastDevice = 'gamepad';
    for (const [a, b] of Object.entries(this.bind)) if (b.k?.some((k) => this.keys.has(k) || this.hit.has(k)) || b.m != null && (this.mouse.buttons >> b.m & 1 || this.hit.has('M' + b.m)) || g?.buttons[b.p]?.pressed || Math.abs(this.virt.get(a) ?? 0) > .5) this.now.add(a);
    this.hit.clear(); this.look = { x: this.mouse.dx, y: this.mouse.dy };
    if (g) { const d = (v) => Math.abs(v) < .14 ? 0 : v; this.look.x += d(g.axes[2] ?? 0) * 16; this.look.y += d(g.axes[3] ?? 0) * 12; }
    this.mouse.dx = this.mouse.dy = 0; this.wheel = this.mouse.wheel; this.mouse.wheel = 0; this.keysTyped = this.typed; this.typed = [];
  }
  down(a) { return this.enabled && this.now.has(a); }
  pressed(a) { return this.enabled && this.now.has(a) && !this.prev.has(a); }
  released(a) { return this.enabled && !this.now.has(a) && this.prev.has(a); }
  /** verbraucht eine Aktion, damit nachfolgende Systeme sie in diesem Bild nicht mehr sehen */
  eat(a) { this.prev.add(a); }
  /** 'x' links/rechts, 'y' vor/zurück (vor = +1), 'throttle' (RT/LT) */
  axis(a) {
    if (!this.enabled) return 0; const g = this.gamepad, d = (v) => Math.abs(v) < .16 ? 0 : v;
    if (a === 'x') return Math.max(-1, Math.min(1, (this.now.has('right') ? 1 : 0) - (this.now.has('left') ? 1 : 0) + d(g?.axes[0] ?? 0) + (this.virt.get('axisX') ?? 0)));
    if (a === 'y') return Math.max(-1, Math.min(1, (this.now.has('fwd') ? 1 : 0) - (this.now.has('back') ? 1 : 0) - d(g?.axes[1] ?? 0) + (this.virt.get('axisY') ?? 0)));
    if (a === 'throttle') return Math.max(-1, Math.min(1, (this.now.has('fwd') ? 1 : 0) - (this.now.has('back') ? 1 : 0) + (g?.buttons[7]?.value ?? 0) - (g?.buttons[6]?.value ?? 0) + (this.virt.get('axisY') ?? 0)));
    return 0;
  }
  /** Beschriftung der Taste für Hinweise, z. B. "F" oder "X" am Gamepad */
  label(a) { const b = this.bind[a]; if (!b) return a; if (this.lastDevice === 'gamepad' && b.p != null) return PAD[b.p]; const c = b.k?.[0]; if (!c) return b.m === 0 ? { de: 'Maus links', en: 'Left click' } : { de: 'Maus rechts', en: 'Right click' }; return LABEL[c] ?? c.replace(/^Key|^Digit/, ''); }
}
