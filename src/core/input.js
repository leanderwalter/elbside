// Eingaben als Aktionen. down(a) gehalten, pressed(a) in diesem Bild gedrückt, released(a), axis(a) -1..1. Tastatur, Maus, Gamepad, Touch (über virtual()).
// k: Tasten (die erste ist umlegbar und steht in Hinweisen), m: Maustaste, p: Knopf am Gamepad. Teilen sich zwei Aktionen einen Knopf, entscheidet ein Zusatz:
//   pf: Knopf, solange man fährt, null = keiner (RT und LT sind dann Gas und Bremse, A ist die Handbremse und blättert keine Texte weiter)
//   kurz / lang: antippen oder halten (View: Karte, View halten: Handy)
export const ACTIONS = {
  fwd: { k: ['KeyW', 'ArrowUp'] }, back: { k: ['KeyS', 'ArrowDown'] }, left: { k: ['KeyA', 'ArrowLeft'] }, right: { k: ['KeyD', 'ArrowRight'] },
  jump: { k: ['Space'], p: 0 }, sprint: { k: ['ShiftLeft', 'ShiftRight'], p: 10 }, walk: { k: ['AltLeft', 'CapsLock'] },
  use: { k: ['KeyF'], p: 3 }, talk: { k: ['KeyE'], p: 2 }, enter: { k: ['Enter'], p: 0, pf: null }, cancel: { k: ['Escape'], p: 1 },
  job: { k: ['KeyT'], p: 12 }, map: { k: ['KeyM'], p: 8, kurz: 1 }, camera: { k: ['KeyC'], p: 11 }, horn: { k: ['KeyH'], p: 1 }, lights: { k: ['KeyL'], p: 13 }, radio: { k: ['KeyR'], p: 14 },
  handbrake: { k: ['Space'], p: 0 }, up: { k: ['Space', 'KeyR'], p: 5 }, downw: { k: ['ShiftLeft', 'KeyC'], p: 4 }, yawL: { k: ['KeyQ'], p: 4 }, yawR: { k: ['KeyE'], p: 5 },
  schwalbe: { k: ['KeyB'], p: 15 }, fire: { m: 0, k: ['KeyX'], p: 7, pf: 2 }, aim: { m: 2, p: 6, pf: null }, phone: { k: ['Tab'], p: 8, lang: 1 }, photo: { k: ['KeyP'] }, skip: { k: ['KeyN'], p: 13 }, /* Abkürzung in der Geschichte, zurück auf die Strecke */ pause: { k: ['Escape'], p: 9 },
};
const NAME = { Space: { de: 'Leertaste', en: 'Space' }, ShiftLeft: 'Shift', ShiftRight: 'Shift rechts', ControlLeft: 'Strg', ControlRight: 'Strg rechts', AltLeft: 'Alt', AltRight: 'AltGr', MetaLeft: 'Cmd', MetaRight: 'Cmd rechts', CapsLock: 'Feststell', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: 'Zurück', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Minus: '-', IntlBackslash: '<' };
/** Knöpfe am Gamepad nach Nummer */
export const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
/** Richtungen am Gamepad [zu Fuß, am Steuer] */
const STICK = { fwd: ['Stick ↑', 'RT'], back: ['Stick ↓', 'LT'], left: ['Stick ←', 'Stick ←'], right: ['Stick →', 'Stick →'] };
/** am Bildschirm, wenn gerade kein Knopf dafür da ist (Angebote stehen unten in der Mitte) */
const FINGER = { fwd: 'Stick ↑', back: 'Stick ↓', left: 'Stick ←', right: 'Stick →', sprint: 'Stick ganz raus', use: 'Knopf unten', talk: 'Knopf unten', phone: 'Handy oben rechts', map: 'Karte antippen' };
const gross = (s) => s === 'ß' ? s : s?.toUpperCase(), LANG = 380; // ms, ab dann gilt ein Knopf als gehalten
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.now = new Set(); this.prev = new Set(); this.hit = new Set(); this.virt = new Map(); this.mouse = { dx: 0, dy: 0, wheel: 0, x: 0, y: 0, buttons: 0 }; this.locked = false; this.gamepad = null; this.lastDevice = 'keyboard'; this.enabled = true; this.typed = [];
    this.stand = 0; this.seit = []; this.kurz = new Set(); this.stumm = new Set(); this.gelernt = {}; this.frei = this.losUm = -1e9;
    /** Bedienung mit dem Finger: {aktion: „Knopf“}, sonst null. Setzt touch.js */ this.finger = null;
    /** sitzt der Spieler am Steuer? setzt ui.js */ this.faehrt = () => false;
    this.bind = structuredClone(ACTIONS);
    const kuerzel = (e) => (e.metaKey && !/^Meta/.test(e.code)) || e.ctrlKey && !/^Control/.test(e.code) && !Object.values(this.bind).some((b) => b.k?.some((k) => /^Control/.test(k))); // Cmd+S und Strg+S gehören dem Browser. Am Mac kommt danach kein keyup: die Taste hinge fest
    addEventListener('keydown', (e) => { if (e.target?.matches?.('input,textarea,select') || kuerzel(e)) return; if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'AltLeft'].includes(e.code) && !e.metaKey) e.preventDefault(); if (!e.repeat) { this.keys.add(e.code); this.hit.add(e.code); this.typed.push(e.code); } if (e.isTrusted && e.key?.length === 1 && !e.altKey && !e.shiftKey && /^(Key|Sem|Quo|Bra|Com|Per|Sla|Min|Equ|Int)/.test(e.code)) { const n = gross(e.key), alt = this.name(e.code); this.gelernt[e.code] = n; if (alt !== n) this.stand++; } this.lastDevice = 'keyboard'; });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (/^Meta/.test(e.code)) this.keys.clear(); /* was währenddessen losgelassen wurde, hat macOS nicht gemeldet */ }); addEventListener('blur', () => { this.keys.clear(); this.mouse.buttons = 0; });
    el.addEventListener('mousedown', (e) => { this.mouse.buttons |= 1 << e.button; this.hit.add('M' + e.button); this.lastDevice = 'keyboard'; });
    addEventListener('mouseup', (e) => { this.mouse.buttons &= ~(1 << e.button); }); el.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; if (this.locked || this.mouse.buttons & 1 && this.dragLook) { this.mouse.dx += e.movementX; this.mouse.dy += e.movementY; } });
    el.addEventListener('wheel', (e) => { this.mouse.wheel += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    document.addEventListener('pointerlockchange', () => {
      const war = this.locked; this.locked = document.pointerLockElement === el; if (!war || this.locked) return; this.losUm = performance.now();
      if (this.losUm - this.frei > 400) { const c = this.bind.pause.k[0]; this.hit.add(c); this.typed.push(c); } // Esc bei gefangener Maus schluckt der Browser. Hat das Programm den Zeiger nicht selbst freigegeben, war es Esc
    });
    navigator.keyboard?.getLayoutMap?.().then((m) => { this.plan = m; this.stand++; }).catch(() => {});
    this.dragLook = true;
  }
  lock() { if (this.finger) return; /* sonst kommen Fingertipps nur noch mit 0,0 an */ if (!this.locked) try { this.el.requestPointerLock()?.catch?.(() => {}); } catch { /* egal */ } }
  unlock() { this.frei = performance.now(); if (document.pointerLockElement) document.exitPointerLock(); }
  /** war die Maus gerade noch gefangen? (dann fängt „Weiter" sie wieder ein) */
  warFest() { return this.locked || performance.now() - this.losUm < 600; }
  /** eigene Belegung eintragen: {aktion: Tastencode}. stand zählt mit, danach zeichnen sich Hinweise neu */
  belege(keys = {}) { for (const [a, { k }] of Object.entries(ACTIONS)) if (k) this.bind[a].k = keys[a] ? [keys[a], ...k.slice(1).filter((c) => c !== keys[a])] : [...k]; this.stand++; }
  /** nach einem Fenster rufen: Knöpfe, die noch gedrückt sind, zählen erst nach dem Loslassen wieder (B schließt die Karte und hupt nicht) */
  frisch() { this.gamepad?.buttons.forEach((b, i) => { if (b.pressed) this.stumm.add(i); }); }
  /** Nummer des Knopfs am Gamepad für eine Aktion, zu Fuß oder am Steuer; null = keiner */
  knopf(a, faehrt = this.faehrt()) { const b = this.bind[a]; return (faehrt && b?.pf !== undefined ? b.pf : b?.p) ?? null; }
  #pad(a, b, g, t) { if (!g) return false; const i = this.knopf(a); if (i == null || this.stumm.has(i)) return false; if (b.kurz) return this.kurz.has(i); return !!g.buttons[i]?.pressed && (!b.lang || t - (this.seit[i] ?? t) >= LANG); }
  /** für Touch-Oberfläche und Tests: virtual('fwd', 1) */
  virtual(a, v) { if (v) this.virt.set(a, v); else this.virt.delete(a); }
  /** dt = echte Bildzeit in s: Der Blick mit dem Stick zählt nach Zeit, nicht nach Bildern (Maße gelten je 1/60 s) */
  update(dt = 1 / 60) {
    this.prev = this.now; this.now = new Set(); const g = this.gamepad = [...(navigator.getGamepads?.() ?? [])].find(Boolean) ?? null;
    if (g && (g.buttons.some((b) => b.pressed) || g.axes.some((v) => Math.abs(v) > .4))) this.lastDevice = 'gamepad';
    const t = performance.now(); this.kurz.clear(); g?.buttons.forEach((b, i) => { if (b.pressed) this.seit[i] ??= t; else { if (this.seit[i] != null && t - this.seit[i] < LANG && !this.stumm.has(i)) this.kurz.add(i); this.seit[i] = null; this.stumm.delete(i); } });
    for (const [a, b] of Object.entries(this.bind)) if (b.k?.some((k) => this.keys.has(k) || this.hit.has(k)) || b.m != null && (this.mouse.buttons >> b.m & 1 || this.hit.has('M' + b.m)) || this.#pad(a, b, g, t) || Math.abs(this.virt.get(a) ?? 0) > .5) this.now.add(a);
    this.hit.clear(); this.look = { x: this.mouse.dx, y: this.mouse.dy };
    if (g) { const d = (v) => Math.abs(v) < .14 ? 0 : v, f = Math.min(.05, dt) * 60; this.look.x += d(g.axes[2] ?? 0) * 16 * f; this.look.y += d(g.axes[3] ?? 0) * 12 * f; }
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
  /** Name einer Taste, wie er auf der Tastatur steht (auf deutschen liegt Z auf KeyY) */
  name(c) { if (c == null) return '–'; const n = this.gelernt[c] ?? gross(this.plan?.get(c)) ?? NAME[c]; if (n) return n; if ((c === 'KeyY' || c === 'KeyZ') && /^de/i.test(navigator.language ?? 'de')) return c === 'KeyY' ? 'Z' : 'Y'; return c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); }
  /** Beschriftung für Hinweise am Gerät, das gerade benutzt wird: "F", "Leertaste", am Gamepad "Y", "View halten", am Bildschirm „Gas“ */
  label(a) {
    const b = this.bind[a]; if (!b) return a; const pad = this.lastDevice === 'gamepad', i = pad ? this.knopf(a) : null; if (i != null) return PAD[i] + (b.lang ? ' halten' : ''); const w = pad ? STICK[a]?.[+!!this.faehrt()] : this.finger && (this.finger[a] ?? FINGER[a]); if (w) return w; if (!b.k?.[0]) return b.m === 0 ? { de: 'Maus links', en: 'Left click' } : { de: 'Maus rechts', en: 'Right click' }; return this.name(b.k[0]);
  }
}
