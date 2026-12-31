// Eingaben als Aktionen. down(a) gehalten, pressed(a) in diesem Bild gedrückt, released(a), axis(a) -1..1. Tastatur, Maus, Gamepad, Touch (über virtual()).
// Ein kleiner Controller ohne Sticks (8BitDo Zero 2) wird in klein-pad.js in ein gedachtes Standard-Gamepad übersetzt, je nach Lage anders. gamepad, axis() und die Knopfnummern p gelten dadurch auch für ihn; klein sagt, dass gerade so einer benutzt wird.
// k: Tasten (die erste ist umlegbar und steht in Hinweisen), m: Maustaste, p: Knopf am Gamepad. Teilen sich zwei Aktionen einen Knopf, entscheidet ein Zusatz:
//   pf: Knopf, solange man fährt, null = keiner (RT und LT sind dann Gas und Bremse, A ist die Handbremse und blättert keine Texte weiter)
//   kurz / lang: antippen oder halten (View: Karte, View halten: Handy)
import { KleinPad, aufschrift, bekannt, grund, gross as istGross, lageVon, lese, rohliste, tatAufschrift, zeichen, NAMEN } from './klein-pad.js';
export const ACTIONS = {
  fwd: { k: ['KeyW', 'ArrowUp'] }, back: { k: ['KeyS', 'ArrowDown'] }, left: { k: ['KeyA', 'ArrowLeft'] }, right: { k: ['KeyD', 'ArrowRight'] },
  jump: { k: ['Space'], p: 0 }, sprint: { k: ['ShiftLeft', 'ShiftRight'], p: 10 }, walk: { k: ['AltLeft', 'CapsLock'] },
  use: { k: ['KeyF'], p: 3 }, talk: { k: ['KeyE'], p: 2 }, enter: { k: ['Enter'], p: 0, pf: null }, cancel: { k: ['Escape'], p: 1 },
  job: { k: ['KeyT'], p: 12 }, map: { k: ['KeyM'], p: 8, kurz: 1 }, camera: { k: ['KeyC'], p: 11 }, horn: { k: ['KeyH'], p: 1 }, lights: { k: ['KeyL'], p: 13 }, radio: { k: ['KeyR'], p: 14 }, winken: { k: ['KeyJ'], p: 14 },
  handbrake: { k: ['Space'], p: 0 }, up: { k: ['Space', 'KeyR'], p: 5 }, downw: { k: ['ShiftLeft', 'KeyC'], p: 4 }, yawL: { k: ['KeyQ'], p: 4 }, yawR: { k: ['KeyE'], p: 5 },
  schwalbe: { k: ['KeyB'], p: 15 }, fire: { m: 0, k: ['KeyX'], p: 7, pf: 2 }, aim: { m: 2, p: 6, pf: null }, zielen: { k: ['KeyQ'], pf: null } /* mit der Waffe zu Fuß: zielen ohne Maustaste, tippen rastet ein (player/zielen.js) */, waffe: { k: ['KeyG'], pf: 5, kurz: 1 } /* RB nur im Sattel und nur angetippt (gehalten macht es in der Luft den Salto); zu Fuß zieht LT */, zoomNah: { p: 12, pf: null }, zoomFern: { p: 13, pf: null } /* Zielfernrohr, nur am Gamepad: sonst dreht das Mausrad */, schanze: { k: ['KeyK'], p: 4, pf: null }, waffenwahl: { k: ['KeyV'], p: 14 }, phone: { k: ['Tab'], p: 8, lang: 1 }, photo: { k: ['KeyP'] }, skip: { k: ['KeyN'], p: 13 }, /* Abkürzung in der Geschichte, zurück auf die Strecke */ pause: { k: ['Escape'], p: 9 },
};
const NAME = { Space: { de: 'Leertaste', en: 'Space' }, ShiftLeft: 'Shift', ShiftRight: 'Shift rechts', ControlLeft: 'Strg', ControlRight: 'Strg rechts', AltLeft: 'Alt', AltRight: 'AltGr', MetaLeft: 'Cmd', MetaRight: 'Cmd rechts', CapsLock: 'Feststell', Enter: 'Enter', Escape: 'Esc', Tab: 'Tab', Backspace: 'Zurück', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Comma: ',', Period: '.', Minus: '-', IntlBackslash: '<' };
/** Knöpfe am Gamepad nach Nummer */
export const PAD = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3', '↑', '↓', '←', '→'];
/** Richtungen am Gamepad [zu Fuß, am Steuer] */
const STICK = { fwd: ['Stick ↑', 'RT'], back: ['Stick ↓', 'LT'], left: ['Stick ←', 'Stick ←'], right: ['Stick →', 'Stick →'] };
/** am Bildschirm, wenn gerade kein Knopf dafür da ist (Angebote stehen unten in der Mitte) */
const FINGER = { fwd: 'Stick ↑', back: 'Stick ↓', left: 'Stick ←', right: 'Stick →', sprint: 'Stick ganz raus', use: 'Knopf unten', talk: 'Knopf unten', phone: 'Handy oben rechts', map: 'Karte antippen', job: 'Handy, „Arbeit“', radio: 'Radio oben rechts', lights: 'Licht oben rechts', camera: 'Kamera oben rechts' };
const gross = (s) => s === 'ß' ? s : s?.toUpperCase(), LANG = 380, LANGK = 550; // ms, ab dann gilt ein Knopf als gehalten (am kleinen Controller später: Select + Steuerkreuz braucht Zeit)
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.now = new Set(); this.prev = new Set(); this.hit = new Set(); this.virt = new Map(); this.mouse = { dx: 0, dy: 0, wheel: 0, x: 0, y: 0, buttons: 0 }; this.locked = false; this.gamepad = null; this.lastDevice = 'keyboard'; this.enabled = true; this.typed = [];
    /** Selbstbremsen vor dem Absteigen (player.js): -1 oder 1 steht an Stelle von Gas und Bremse, 0 = aus */ this.bremse = 0;
    this.stand = 0; this.seit = []; this.kurz = new Set(); this.stumm = new Set(); this.gelernt = {}; this.frei = this.losUm = -1e9;
    /** Bedienung mit dem Finger: {aktion: „Knopf“}, sonst null. Setzt touch.js */ this.finger = null;
    /** kleiner Controller: Übersetzer, Zuhörer, laufendes Anlernen */ this.kp = new KleinPad(); this.padFn = new Set(); this.lern = null; this.padId = null; this.padKlein = false; this.padBel = null; this.padZeichen = '';
    /** Spiel, aus dem die Lage gelesen wird, und Speicher der Einstellungen: setzt interact.js */ this.ctx = null;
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
      const war = this.locked; this.locked = document.pointerLockElement === el; if (!war || this.locked) { if (!war) this.selbst = false; return; } this.losUm = performance.now();
      if (!this.selbst && this.losUm - this.frei > 400) { const c = this.bind.pause.k[0]; this.hit.add(c); this.typed.push(c); } this.selbst = false; // Esc bei gefangener Maus schluckt der Browser. Hat das Programm den Zeiger nicht selbst freigegeben (selbst: Die Meldung kann bei einem langen Bild viel später kommen), war es Esc
    });
    navigator.keyboard?.getLayoutMap?.().then((m) => { this.plan = m; this.stand++; }).catch(() => {});
    this.dragLook = true;
  }
  lock() { if (this.finger) return; /* sonst kommen Fingertipps nur noch mit 0,0 an */ if (!this.locked) try { this.el.requestPointerLock()?.catch?.(() => {}); } catch { /* egal */ } }
  unlock() { this.frei = performance.now(); if (document.pointerLockElement) { this.selbst = true; document.exitPointerLock(); } }
  /** war die Maus gerade noch gefangen? (dann fängt „Weiter" sie wieder ein) */
  warFest() { return this.locked || performance.now() - this.losUm < 600; }
  /** eigene Belegung eintragen: {aktion: Tastencode}. stand zählt mit, danach zeichnen sich Hinweise neu */
  belege(keys = {}) { for (const [a, { k }] of Object.entries(ACTIONS)) if (k) this.bind[a].k = keys[a] ? [keys[a], ...k.slice(1).filter((c) => c !== keys[a])] : [...k]; if (!keys.zielen && Object.entries(keys).some(([a, c]) => c === 'KeyQ' && !/^(yaw[LR]|up|downw|handbrake|horn|lights|radio)$/.test(a))) this.bind.zielen.k = []; /* Q ist schon vergeben: Maus rechts zielt trotzdem */ this.stand++; }
  /** nach einem Fenster rufen: Knöpfe, die noch gedrückt sind, zählen erst nach dem Loslassen wieder (B schließt die Karte und hupt nicht) */
  frisch() { this.gamepad?.buttons.forEach((b, i) => { if (b.pressed) this.stumm.add(i); }); }
  // --- Kleiner Controller (klein-pad.js) ---
  /** wird gerade ein Controller ohne Sticks benutzt? */
  get klein() { return !!this.gamepad?.klein && this.lastDevice === 'gamepad'; }
  /** fn({ art: 'da' | 'weg', klein, id, sicher }); 'da' kommt noch einmal, wenn sich ein Gerät als großes herausstellt (klein: false). sicher = false: Welcher Knopf A heißt, hat noch niemand bestätigt. -> abmelden() */
  onPad(fn) { this.padFn.add(fn); if (this.padId) fn(this.#padInfo('da')); return () => this.padFn.delete(fn); }
  #padInfo(art) { const id = this.padId; return { art, klein: this.padKlein, id, sicher: !this.padKlein || bekannt(id) || !!this.#merk(id)?.ok }; }
  #ruf(art) { const e = this.#padInfo(art); this.stand++; for (const f of [...this.padFn]) try { f(e); } catch (x) { console.error('[pad]', x); } }
  #merk(id, neu) { const S = (this.ctx ?? globalThis.E)?.settings, a = S?.kleinpads ?? (this.kleinpads ??= {}); if (neu === undefined) return a[id]; const n = { ...a }; if (neu) n[id] = { ...n[id], ...neu }; else delete n[id]; if (S?.set) S.set('kleinpads', n); else this.kleinpads = n; this.padBel = null; this.stand++; }
  /** Anlernen und Umlegen. Roheingaben sind Texte wie 'k3', gespeichert je id in settings.kleinpads */
  kleinpad = {
    /** wartet auf den nächsten frisch gedrückten Knopf oder die nächste Richtung -> Roheingabe, null nach abbruch(). Solange tut der Controller im Spiel nichts */
    lerne: () => new Promise((ok) => { this.lern?.ok(null); this.lern = { ok, alt: null, ruhe: null }; }), abbruch: () => { const l = this.lern; this.lern = null; this.kp.leer(true); l?.ok(null); },
    /** Belegung merken: { A: roh, … }, was fehlt, bleibt. Gilt damit als bestätigt, setze(id, {}) heißt „stimmt so“ */
    setze: (id, m = {}) => { const b = this.kleinpad.belegung(id); for (const n of NAMEN) if (m[n]?.length) b[n] = [m[n]].flat(); this.#merk(id, { b, ok: true, klein: true }); this.kp.leer(true); },
    tausche: (id) => { const { A, B, X, Y } = this.kleinpad.belegung(id); this.kleinpad.setze(id, { A: B, B: A, X: Y, Y: X }); }, vergiss: (id) => this.#merk(id, null),
    belegung: (id) => { const p = this.pads().find((q) => q.id === id) ?? { id }; return structuredClone({ ...grund(p), ...this.#merk(id)?.b }); }, alsKlein: (id, ja = true) => { this.#merk(id, { klein: !!ja }); this.kp.leer(true); },
  };
  pads() { return [...(navigator.getGamepads?.() ?? [])].filter((p) => p && p.connected !== false); }
  /** das benutzte Gamepad in Standard-Anordnung: große unverändert, kleine übersetzt */
  #lies(t, dt) {
    const l = this.pads(); if (l.length > 1) { const a = l.find((p) => p.buttons.some((b) => b.pressed)); if (a) this.padNr = a.index; } const p = l.find((q) => q.index === this.padNr) ?? l[0] ?? null; this.tat = null;
    if ((p?.id ?? null) !== this.padId) { if (this.padId) { this.#ruf('weg'); this.kp.leer(); } this.padId = p?.id ?? null; this.padBel = null; if (p) { this.padKlein = this.#istKlein(p); this.#ruf('da'); } } if (!p) { this.padKlein = false; return null; }
    const k = this.#istKlein(p); if (k !== this.padKlein) { this.padKlein = k; this.kp.leer(true); this.#ruf('da'); }
    if (this.lern) { const L = this.lern, ruhe = L.ruhe ??= [...p.axes], jetzt = rohliste(p, ruhe), neu = L.alt && jetzt.find((r) => !L.alt.includes(r)); L.alt = jetzt; if (jetzt.length) this.lastDevice = 'gamepad'; const r = this.#gedacht(p, this.kp.bild(new Set(), { lage: 'menue' }, t, dt)); if (neu) { this.lern = null; this.kp.leer(true); /* erst nach bild(): Der angelernte Knopf ist noch unten und soll nichts auslösen */ L.ok(neu); } return r; }
    if (!k) { if (this.kp.leise) { if (p.buttons.some((b) => b.pressed)) return { id: p.id, mapping: p.mapping, connected: true, axes: p.axes.map(() => 0), buttons: p.buttons.map(() => ({ pressed: false, touched: false, value: 0 })) }; this.kp.leer(); } return p; }
    const roh = lese(p, this.padBel ??= { ...grund(p), ...this.#merk(p.id)?.b }), L = this.lage(), z = zeichen(L), r = this.kp.bild(roh, L, t, dt); if (roh.size && this.lastDevice !== 'gamepad') { this.lastDevice = 'gamepad'; this.stand++; } if (z !== this.padZeichen) { this.padZeichen = z; this.stand++; } this.tat = r.tat; for (const i of r.still) this.stumm.add(i); return this.#gedacht(p, r);
  }
  #gedacht(p, r) { return { id: p.id, index: p.index, klein: true, mapping: 'standard', connected: true, timestamp: p.timestamp, buttons: r.buttons, axes: r.axes }; }
  #istKlein(p) { const m = this.#merk(p.id); if (m?.klein != null) return m.klein; if (bekannt(p.id)) return true; if (!istGross(p)) return true; this.#merk(p.id, { klein: false }); return false; }
  /** Lage für den kleinen Controller: { lage, spiel?, w? } */
  lage() { const c = this.ctx ?? globalThis.E; try { return c ? lageVon(c) : { lage: 'menue' }; } catch (e) { if (!this.lagePech) { this.lagePech = true; console.error('[pad] Lage', e); } return { lage: 'menue' }; } }
  /** Aufschrift des Standardknopfs i: am großen Gamepad PAD[i], am kleinen der Knopf, der ihn in dieser Lage auslöst ('A', 'Select + ↑', 'Steuerkreuz ←'), null = keiner. lage: 'menue' … oder { lage, spiel } */
  padName(i, lage) { if (!this.gamepad?.klein) return PAD[i] ?? null; return aufschrift(i, !lage ? this.lage() : typeof lage === 'string' ? { lage } : lage); }
  /** womit man lenkt und läuft */
  stickName() { return this.gamepad?.klein ? 'Steuerkreuz' : 'Stick links'; }
  /** Nummer des Knopfs am Gamepad für eine Aktion, zu Fuß oder am Steuer; null = keiner */
  knopf(a, faehrt = this.faehrt()) { const b = this.bind[a]; return (faehrt && b?.pf !== undefined ? b.pf : b?.p) ?? null; }
  /** gibt es für diese Aktion am benutzten Gerät gerade einen Knopf? Am Gamepad fehlen manche (im Sattel zielt keiner), dann nennt label() die Taste */
  hat(a) { if (this.lastDevice !== 'gamepad') return true; const i = this.knopf(a); if (!this.klein) return i != null || !!STICK[a]; const L = this.lage(); return (tatAufschrift(a, L) ?? (i == null ? null : aufschrift(i, L))) != null; }
  #pad(a, b, g, t) { if (!g) return false; const i = this.knopf(a); if (i == null || this.stumm.has(i)) return false; if (b.kurz) return this.kurz.has(i); return !!g.buttons[i]?.pressed && (!b.lang || t - (this.seit[i] ?? t) >= (g.klein ? LANGK : LANG)); }
  /** für Touch-Oberfläche und Tests: virtual('fwd', 1) */
  virtual(a, v) { if (v) this.virt.set(a, v); else this.virt.delete(a); }
  /** dt = echte Bildzeit in s: Der Blick mit dem Stick zählt nach Zeit, nicht nach Bildern (Maße gelten je 1/60 s) */
  update(dt = 1 / 60) {
    this.prev = this.now; this.now = new Set(); const t = performance.now(), g = this.gamepad = this.#lies(t, dt);
    if (g && !g.klein && (g.buttons.some((b) => b.pressed) || g.axes.some((v) => Math.abs(v) > .4))) this.lastDevice = 'gamepad';
    this.kurz.clear(); g?.buttons.forEach((b, i) => { if (b.pressed) this.seit[i] ??= t; else { if (this.seit[i] != null && t - this.seit[i] < (g.klein ? LANGK : LANG) && !this.stumm.has(i)) this.kurz.add(i); this.seit[i] = null; this.stumm.delete(i); } });
    for (const [a, b] of Object.entries(this.bind)) if (b.k?.some((k) => this.keys.has(k) || this.hit.has(k)) || b.m != null && (this.mouse.buttons >> b.m & 1 || this.hit.has('M' + b.m)) || this.#pad(a, b, g, t) || this.tat?.has(a) || Math.abs(this.virt.get(a) ?? 0) > .5) this.now.add(a);
    if (this.klein) { // ein Knopf, eine Sache. Select + ↓: Steht unten eine Abkürzung, bleibt das Licht, wie es ist. A blättert beim Gehen Käthes Text weiter und hüpft dabei nicht. Das gilt, bis der Knopf losgelassen ist: Der Druck selbst beendet ja oft Kurs oder Text
      const weg = this.padWeg ??= new Set(); for (const x of weg) if (!this.now.delete(x)) weg.delete(x);
      const licht = this.now.has('skip') && this.now.has('lights'), huepf = this.now.has('jump') && this.now.has('enter'), w = (licht || huepf) && this.lage().w; if (licht && w?.ueber) { this.now.delete('lights'); weg.add('lights'); } if (huepf && w?.redet && this.ctx?.player?.mode === 'foot') { this.now.delete('jump'); weg.add('jump'); }
    }
    this.hit.clear(); this.look = { x: this.mouse.dx, y: this.mouse.dy };
    if (g) { const d = (v) => Math.abs(v) < .14 ? 0 : v, f = Math.min(.05, dt) * 60; this.look.x += d(g.axes[2] ?? 0) * 16 * f; this.look.y += d(g.axes[3] ?? 0) * 12 * f; }
    this.mouse.dx = this.mouse.dy = 0; this.wheel = this.mouse.wheel; this.mouse.wheel = 0; this.keysTyped = this.typed; this.typed = [];
  }
  down(a) { return this.enabled && this.now.has(a); }
  pressed(a) { return this.enabled && this.now.has(a) && !this.prev.has(a); }
  released(a) { return this.enabled && !this.now.has(a) && this.prev.has(a); }
  /** verbraucht eine Aktion, damit nachfolgende Systeme sie in diesem Bild nicht mehr sehen */
  eat(a) { this.prev.add(a); }
  /** als wäre a in diesem Bild frisch gedrückt (Enter und E zählen je nach Lage als F, siehe interact.js) */
  druecke(a) { this.now.add(a); this.prev.delete(a); }
  /** 'x' links/rechts, 'y' vor/zurück (vor = +1), 'throttle' (RT/LT). roh: was wirklich gedrückt ist, auch beim Selbstbremsen */
  axis(a, roh) {
    if (!this.enabled) return 0; if (this.bremse && !roh && a !== 'x') return this.bremse; const g = this.gamepad, d = (v) => Math.abs(v) < .16 ? 0 : v;
    if (a === 'x') return Math.max(-1, Math.min(1, (this.now.has('right') ? 1 : 0) - (this.now.has('left') ? 1 : 0) + d(g?.axes[0] ?? 0) + (this.virt.get('axisX') ?? 0)));
    if (a === 'y') return Math.max(-1, Math.min(1, (this.now.has('fwd') ? 1 : 0) - (this.now.has('back') ? 1 : 0) - d(g?.axes[1] ?? 0) + (this.virt.get('axisY') ?? 0)));
    if (a === 'throttle') return Math.max(-1, Math.min(1, (this.now.has('fwd') ? 1 : 0) - (this.now.has('back') ? 1 : 0) + (g?.buttons[7]?.value ?? 0) - (g?.buttons[6]?.value ?? 0) + (this.virt.get('axisY') ?? 0)));
    return 0;
  }
  /** Name einer Taste, wie er auf der Tastatur steht (auf deutschen liegt Z auf KeyY) */
  name(c) { if (c == null) return '–'; const n = this.gelernt[c] ?? gross(this.plan?.get(c)) ?? NAME[c]; if (n) return n; if ((c === 'KeyY' || c === 'KeyZ') && /^de/i.test(navigator.language ?? 'de')) return c === 'KeyY' ? 'Z' : 'Y'; return c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num '); }
  /** Maustaste einer Aktion in Worten, solange mit Tastatur und Maus gespielt wird, sonst null (label() nennt zuerst die Taste) */
  maus(a) { const m = this.bind[a]?.m; return m == null || this.finger || this.lastDevice === 'gamepad' ? null : m ? { de: 'Maus rechts', en: 'Right click' } : { de: 'Maus links', en: 'Left click' }; }
  /** Beschriftung für Hinweise am Gerät, das gerade benutzt wird: "F", "Leertaste", am Gamepad "Y", "View halten", am Bildschirm „Gas“ */
  label(a) {
    const b = this.bind[a]; if (!b) return a; const pad = this.lastDevice === 'gamepad', i = pad ? this.knopf(a) : null; if (this.klein) { const L = this.lage(), n = tatAufschrift(a, L) ?? (i == null ? null : aufschrift(i, L)); if (n) return n + (b.lang ? ' halten' : ''); } else if (i != null) return PAD[i] + (b.lang ? ' halten' : ''); const w = pad ? STICK[a]?.[+!!this.faehrt()] : this.finger && (this.finger[a] ?? FINGER[a]); if (w) return w; if (!b.k?.[0]) return b.m === 0 ? { de: 'Maus links', en: 'Left click' } : { de: 'Maus rechts', en: 'Right click' }; return this.name(b.k[0]);
  }
}
