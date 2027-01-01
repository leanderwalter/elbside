// Bedienung mit den Fingern: Stick links, Umsehen rechts, Knöpfe nach Lage. Erscheint erst, wenn wirklich jemand tippt (oder mit ?touch), verschwindet bei Tastatur und Gamepad.
// ctx.touch: { on, show(bool), layout() }. Alles läuft über input.virtual(aktion, wert) und input.mouse, andere Systeme merken nichts davon.
// Minispiele: Knöpfe, Stick und was ein Finger auf dem Bild tut, stehen in touch-spiele.js; ein Feld touch im Spiel ([['jump', 'Hüpfen'], ['KeyJ', 'J'], …]) ersetzt die Knöpfe. Ein Spiel, das dort fehlt, bekommt sie aus spec.how geraten.
// Finger auf dem Bild: 'maus' = linke Maustaste (mousedown/mousemove/mouseup werden nachgebildet), 'zeig' = nur zeigen, 'blick' = umsehen. Zeigerereignisse kommen immer auch von selbst an. Tastencodes (KeyJ, Digit1) lösen echte Tastenereignisse aus.
import './menu.css';
import { t } from '../core/i18n.js';
import { SPIELE, knoepfe } from './touch-spiele.js';
import { LICHT, RADIO, ZAHNRAD } from './hilfe.js';

const Q = new URLSearchParams(location.search), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
// Plätze der runden Knöpfe: rechts, unten, Durchmesser
const PLATZ = [[20, 24, 92], [124, 18, 74], [110, 104, 70], [22, 130, 74], [210, 22, 66], [104, 186, 62], [26, 216, 62], [194, 98, 62]], LINKS = [[20, 24, 92], [124, 18, 74]], HUPE = [286, 26, 62]; // LINKS: für den linken Daumen, vom linken Rand. HUPE: im Sattel unten neben dem Tacho, oben liegen die Meldungen darüber
const HOCH = [[16, 24, 92], [116, 20, 76], [112, 104, 70], [18, 126, 74], [102, 182, 66], [20, 208, 66], [104, 256, 62], [22, 282, 62]], HOCHLINKS = [[16, 24, 92], [111, 18, 74]]; // hochkant: zwei Spalten ganz rechts. Links stehen der Stick, darüber der Tacho und die Angebote (menu.css, ui.css)
const GROESSE = { klein: .85, normal: 1, gross: 1.12 }, GROSS_HOCH = 1.08; // Einstellungen, Finger: Maß für Stick und runde Knöpfe. Hochkant ist neben dem Stick kaum Luft
const DOPPEL = { jump: ['jump', 'handbrake'], hoch: ['up', 'jump'], runter: ['downw', 'sprint'], gas: ['fwd'], rueck: ['back'] }; // ein Knopf, mehrere Aktionen
const FAHR = [['gas', 'Gas'], ['rueck', 'Bremse'], ['use', 'Aus-steigen'], ['jump', 'Drift'], ['horn', 'Hupe']], SCHWER = FAHR.map((k) => k[0] === 'jump' ? ['jump', 'Hand-bremse'] : k); // Laster und Busse driften nicht
const LAGE = {
  foot: [['jump', 'Hüpfen'], ['fire', 'Treten']], swim: [['jump', 'Raus']], free: [], fall: [['jump', 'Schirm']], chute: [['jump', 'Sanft'], ['use', 'Abwerfen']],
  car: FAHR, truck: SCHWER, bus: SCHWER, moto: [['gas', 'Gas'], ['rueck', 'Bremse'], ['use', 'Ab-steigen'], ['jump', 'Drift'], ['sprint', 'Klein machen'], ['horn', 'Hupe'], ['yawL', 'Vorder-rad']], bike: [['gas', 'Treten'], ['rueck', 'Bremse'], ['use', 'Ab-steigen'], ['sprint', 'Spurt'], ['horn', 'Klingel']], other: [['gas', 'Los'], ['rueck', 'Brr'], ['use', 'Ab-steigen'], ['jump', 'Sprung'], ['sprint', 'Galopp']],
  boat: [['gas', 'Kraft'], ['rueck', 'Rück-wärts'], ['use', 'Aus-steigen'], ['sprint', 'Mehr'], ['horn', 'Tuten']], plane: [['hoch', 'Hoch'], ['runter', 'Runter'], ['gas', 'Gas'], ['rueck', 'Drosseln'], ['use', 'Aus-steigen']], heli: [['hoch', 'Hoch'], ['runter', 'Runter'], ['yawL', 'Links'], ['yawR', 'Rechts'], ['use', 'Aus-steigen'], ['fire', 'Haken']],
};
const TASTE = [[/leertaste/i, 'jump'], [/shift|umschalt/i, 'sprint'], [/(^|[\s/·,])F($|[\s/·,])/, 'use'], [/(^|[\s/·,])E($|[\s/·,])/, 'talk'], [/(^|[\s/·,])Q($|[\s/·,])/, 'yawL'], [/(^|[\s/·,])X($|[\s/·,])/, 'fire'], [/(^|[\s/·,])C($|[\s/·,])/, 'camera'], [/(^|[\s/·,])H($|[\s/·,])/, 'horn'], [/(^|[\s/·,])R($|[\s/·,])/, 'radio'], [/enter/i, 'enter']];
const weich = (s) => s.replace(/-(?=\p{Ll})/gu, '\u00ad'); // Bindestrich = erlaubter Umbruch
const CODE = /^(Key|Digit|Arrow|Space|Enter)/;
const KURZ = { jump: 'Los', sprint: 'Tempo', use: 'F', talk: 'E', yawL: 'Q', fire: 'X', camera: 'Blick', horn: 'Hupe', radio: 'R', enter: 'OK' };
const wort = (s) => { const w = s.replace(/[„“"].*/, '').split(/[\s,:.;(=]+/).filter((x) => x && !/^(halten|und|dann|am|an|in|der|die|das|im|den|auf|bei|genau|zum|zur|mit|von|um|statt|beim|voller?|volle|geht|lädt|hoher|kurz|nur|mal|noch|es|sie|du|dich)$/i.test(x))[0] ?? ''; return w.length > 11 ? w.slice(0, 10) + '.' : w ? w[0].toUpperCase() + w.slice(1) : ''; };

export default {
  id: 'touch', on: false,
  init(ctx) {
    this.ctx = ctx; this.finger = new Map(); this.aus = []; const { canvas } = ctx, r = this.root = document.createElement('div'); r.id = 'elb-touch'; r.hidden = true;
    r.innerHTML = '<div class="et-stick"><i></i></div><button class="et-karte" data-t="karte" aria-label="Karte"></button><div class="et-oben"><button data-t="pause" aria-label="Pause"><svg viewBox="0 0 24 24"><path d="M6 4H10V20H6ZM14 4H18V20H14Z"/></svg></button><button data-t="hilfe" aria-label="Hilfe und Einstellungen">' + ZAHNRAD + '</button><button data-t="handy" aria-label="Handy"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M7 2H17Q18.5 2 18.5 3.5V20.5Q18.5 22 17 22H7Q5.5 22 5.5 20.5V3.5Q5.5 2 7 2ZM7.5 4.5V18H16.5V4.5ZM12 19A1 1 0 1 0 12.1 19Z"/></svg></button><button data-t="camera" aria-label="Kamera"><svg viewBox="0 0 24 24"><path fill-rule="evenodd" d="M3 7H7L9 4H15L17 7H21V19H3ZM12 9A4 4 0 1 0 12.1 9Z"/></svg></button><button data-t="radio" aria-label="Radio" hidden>' + RADIO + '</button><button data-t="lights" aria-label="Licht" hidden>' + LICHT + '</button></div><div class="et-ruf"></div><div class="et-kn"></div>';
    document.body.append(r); this.stickEl = r.querySelector('.et-stick'); this.kn = r.querySelector('.et-kn'); this.ruf = r.querySelector('.et-ruf'); this.ecke = r.querySelector('.et-oben'); this.radioEl = r.querySelector('[data-t=radio]'); this.lichtEl = r.querySelector('[data-t=lights]');
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.on) this.show(true); }, true); addEventListener('keydown', (e) => { if (e.isTrusted && this.on && !['Unidentified', ''].includes(e.code) && !e.target?.matches?.('input,textarea')) this.show(false); });
    canvas.addEventListener('touchstart', (e) => { if (this.on) e.preventDefault(); }, { passive: false }); canvas.addEventListener('pointerdown', (e) => this._ab(e)); addEventListener('pointermove', (e) => this._zieh(e)); addEventListener('pointerup', (e) => this._auf(e)); addEventListener('pointercancel', (e) => this._auf(e)); addEventListener('blur', () => this._alles());
    r.addEventListener('pointerdown', (e) => this._knopf(e)); r.addEventListener('contextmenu', (e) => e.preventDefault()); r.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    addEventListener('resize', () => this.layout()); this.layout(); if (Q.has('touch') || matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0) this.show(true);
  },
  show(v) { this.on = !!v; if (v && this.ctx.input.lastDevice === 'gamepad') this.ctx.input.lastDevice = 'keyboard'; document.documentElement.classList.toggle('em-finger', this.on); this._links(); this.ctx.canvas.style.touchAction = this.on ? 'none' : ''; if (!v) { this._alles(); this.root.hidden = true; for (const n of ['--et-oben', '--et-unten', '--et-mitte']) document.documentElement.style.removeProperty(n); this.oben = this.unten = this.mitte = null; } this.ctx.input.finger = v ? {} : null; this.sig = null; },
  /** Knopfgröße und Seiten gelten sofort, auch mitten in den Einstellungen */
  _links() { const S = this.ctx.settings; this.li = !!S.linkshaender && !(this.ohneStick && this.root.classList.contains('spiel')); /* Spiele ohne Stick (Skat, Torwand) behalten ihre Seite: links liegen dort Karten und Tafeln */ document.documentElement.classList.toggle('em-links', this.on && this.li); this.k = this.hoch ? Math.min(GROSS_HOCH, GROESSE[S.fingerGroesse] ?? 1) : GROESSE[S.fingerGroesse] ?? 1; this.zk = this.z * this.k; document.documentElement.style.setProperty('--et-k', this.k); this._ecken(); },
  /** Was Notch und Home-Balken wegnehmen (ui.css, --si-*), in Bildpunkten */
  _ecken() { const S = getComputedStyle(document.documentElement), n = (k) => parseFloat(S.getPropertyValue('--si-' + k)) || 0; this.si = { l: n('l'), r: n('r'), t: n('t'), b: n('b') }; },
  layout() { const w = innerWidth, h = innerHeight; this.z = clamp(Math.min(w, h) / 390, .82, 1.7); this.hoch = h > w; this._links(); this.sig = null; this.massT = 0; this.weg?.forEach((_, e) => { e.style.translate = e.style.zoom = ''; }); this.weg?.clear(); document.documentElement.style.setProperty('--et-z', this.z.toFixed(3)); if (this.on && h > w && !this.quer) { this.quer = true; this.ctx.bus.once('play', () => setTimeout(() => this.on && innerHeight > innerWidth && this.ctx.ui?.toast?.('Quer halten hilft. Dann passt mehr Stadt drauf.'), 4000)); } },
  /** Wie weit reichen die Anzeigen oben und die Knöpfe unten ins Bild? --et-oben und --et-unten halten Untertitel, Hinweise und Schlagzeilen davon frei (quer zählt unten nur, was in der Mitte steht) */
  _masse() {
    const jetzt = performance.now(); if (jetzt < (this.massT ?? 0)) return; this.massT = jetzt + 180; this._ecken(); const H = this.ctx.ui?.e; if (!H) return; const S = document.documentElement.style, kasten = (e) => e?.checkVisibility?.({ visibilityProperty: true }) ? e.getBoundingClientRect() : null; let o = 0, u = 0;
    for (const e of [H.karte, ...this.hoch ? [H.strasse.parentElement] : [], H.ziel, H.mitte, H.geld.parentElement]) { const r = kasten(e); if (r?.height) o = Math.max(o, r.bottom); } for (const e of [H.tacho, ...this.ruf.children, ...this.hoch ? [...this.kn.children] : []]) { const r = kasten(e); if (r?.height) u = Math.max(u, innerHeight - r.top); } if (this.hoch && !this.ohneStick) u = Math.max(u, 160 * this.zk + this.si.b);
    o = Math.round(o / 2) * 2; u = Math.round(u / 2) * 2; const s = document.querySelector('.st-z.an .n')?.getBoundingClientRect(), satz = s?.height ? Math.round(innerHeight - s.top) : 0; if (satz && satz !== this.satz) S.setProperty('--et-satz', (this.satz = satz) + 'px'); if (o !== this.oben) S.setProperty('--et-oben', (this.oben = o) + 'px'); if (u !== this.unten) S.setProperty('--et-unten', (this.unten = u) + 'px');
    if (this.hoch && this.ctx.minigames?.active) this._raeumen(kasten(H.tacho)); else this.weg?.clear();
  },
  /** Hochkant im Spiel: Viele Spiele stellen eigene Leisten unten hin, genau unter die Daumen. Was dort Stick, Knopf oder Tacho trifft, rückt darüber (nur, was am unteren Rand festgemacht ist; das Spiel merkt nichts) */
  _raeumen(tacho) {
    const z = this.zk, [mx, my] = this._mitte(), da = [...this.kn.children].map((e) => e.getBoundingClientRect()); if (tacho?.height) da.push(tacho); if (!this.ohneStick) da.push({ left: mx - 66 * z, right: mx + 66 * z, top: my - 66 * z }); if (!da.length) return; const weg = this.weg ??= new Map();
    const geh = (e, tief) => {
      const r = e.getBoundingClientRect(), v = weg.get(e) ?? 0, unten = r.bottom + v, am = r.height && r.height < innerHeight * .4 && unten > innerHeight * .6 ? e.computedStyleMap?.().get('bottom') : null, fest = am && typeof am.value !== 'string'; /* 'auto' ist ein Wort */ if (!fest) { if (tief < 4) for (const k of e.children) geh(k, tief + 1); return; }
      if (!weg.has(e) && r.width > innerWidth - 8 && r.width < innerWidth * 1.6) { weg.set(e, 0); e.style.zoom = ((innerWidth - 12) / r.width).toFixed(3); return; } // zu breit: kleiner, der Rest beim nächsten Mal
      let o = innerHeight; for (const k of da) if (k.left < r.right - 2 && k.right > r.left + 2 && k.top < unten - 2) o = Math.min(o, k.top); const n = o < innerHeight ? Math.round(unten - o + 6) : 0; if (n !== v) { weg.set(e, n); e.style.translate = n ? `0 ${-n}px` : ''; }
    };
    for (const e of this.ctx.uiRoot.children) if (!e.matches('.els,.karte,#elb-menu,style')) geh(e, 0);
  },
  /** Ruhelage des Sticks in Bildpunkten */
  _mitte() { const { zk, si } = this; return [this.li ? innerWidth - si.r - 96 * zk : si.l + 96 * zk, innerHeight - si.b - 96 * zk]; },

  // --- Finger auf dem Bild ---
  _ab(e) {
    if (e.pointerType !== 'touch' || !this.on || this.root.hidden) return; this.ctx.audio?.resume?.(); const x = e.clientX, y = e.clientY, K = this._kursKnopf(x, y); if (K) return this._druck(e.pointerId, ...K); const [mx, my] = this._mitte(), stick = !this.ohneStick && ![...this.finger.values()].some((f) => f.art === 'stick') && (this.bild !== 'blick' ? Math.hypot(x - mx, y - my) < 92 * this.zk : (this.li ? innerWidth - x : x) < innerWidth * .42 && y > innerHeight * .3), rand = 66 * this.zk;
    if (stick) { this.finger.set(e.pointerId, { art: 'stick', x: this.bild !== 'blick' ? mx : clamp(x, this.si.l + rand, innerWidth - this.si.r - rand), y: this.bild !== 'blick' ? my : clamp(y, 0, innerHeight - this.si.b - rand) }); this._stick(e); return; }
    if (this.bild === 'blick') { this.finger.set(e.pointerId, { art: 'blick', x, y }); return; } this.finger.set(e.pointerId, { art: this.bild }); this.mx = x; this.my = y; this._maus('mousemove', e); if (this.bild === 'maus') this._maus('mousedown', e);
  },
  _zieh(e) { const f = this.finger.get(e.pointerId); if (!f) return; if (f.art === 'stick') this._stick(e); else if (f.art === 'maus' || f.art === 'zeig') this._maus('mousemove', e); else if (f.art === 'blick' || f.zieht && (f.weit ||= Math.hypot(e.clientX - f.x, e.clientY - f.y) > 9 && ((f.x = e.clientX), (f.y = e.clientY), true))) { const m = this.ctx.input.mouse; m.dx += (e.clientX - f.x) * 1.7; m.dy += (e.clientY - f.y) * 1.5; f.x = e.clientX; f.y = e.clientY; } },
  _auf(e) { const f = this.finger.get(e.pointerId); if (!f) return; this.finger.delete(e.pointerId); clearTimeout(f.uhr); if (f.art === 'radio') { if (!f.aus) this._einmal('radio'); f.el.classList.remove('an'); return; } if (f.art === 'stick') this._stickAus(); else if (f.art === 'maus') this._maus('mouseup', e); else if (f.art === 'knopf') { f.el.classList.remove('an'); this._hoch(f); for (const a of f.akt) this.aus.push([a, this.ctx.time.frame + 2]); } },
  /** alle gedrückten Knöpfe loslassen */
  _los() { for (const [id, f] of [...this.finger]) if (f.art === 'knopf') { this.finger.delete(id); f.el.classList.remove('an'); this._hoch(f); for (const a of f.akt) this.ctx.input.virtual(a, 0); } },
  _alles() { this._los(); for (const f of this.finger.values()) { clearTimeout(f.uhr); f.el?.classList.remove('an'); } this.finger.clear(); this._stickAus(); },
  _hoch(f) { if (f.code) dispatchEvent(new KeyboardEvent('keyup', { code: f.code, key: f.code.replace(/^(Key|Digit)/, '').toLowerCase(), bubbles: true })); },
  /** Mausereignis nachbilden */
  _maus(art, e) { const ziel = art === 'mousedown' ? this.ctx.canvas : window, x = e.clientX, y = e.clientY, m = this.ctx.input.mouse, a = this.mx ?? x, b = this.my ?? y, zeig = this.bild === 'zeig'; this.mx = x; this.my = y; if (zeig) { m.dx += x - a; m.dy += y - b; } // ohne gedrückte Taste zählt input.js den Weg nicht
    ziel.dispatchEvent(new MouseEvent(art, { clientX: x, clientY: y, button: 0, buttons: art === 'mouseup' || zeig ? 0 : 1, movementX: art === 'mousemove' ? x - a : 0, movementY: art === 'mousemove' ? y - b : 0, bubbles: true, cancelable: true, view: window })); m.x = x; m.y = y; },
  _stick(e) {
    const f = this.finger.get(e.pointerId), R = 52 * this.zk; let dx = e.clientX - f.x, dy = e.clientY - f.y; const d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / R), I = this.ctx.input; dx = dx / d * k; dy = dy / d * k; this.weit = d > R * 1.35; const tot = k < .14, x = tot ? 0 : dx, y = tot ? 0 : -dy, art = this.stickArt;
    const s = this.stickEl.style; s.setProperty('--x', `${dx * 52}px`); s.setProperty('--y', `${dy * 52}px`); s.left = `${(f.x - this.si.l) / this.zk}px`; s.top = `${(f.y - this.si.t) / this.zk}px`; this.stickEl.classList.add('an'); this.stickEl.classList.toggle('weit', this.weit && art === 'fuss');
    I.virtual('axisX', x); I.virtual('axisY', art === 'lenk' ? 0 : y); if (this.stickZahl) { I.virtual('right', x > .5 ? 1 : 0); I.virtual('left', x < -.5 ? 1 : 0); if (art !== 'lenk') { I.virtual('fwd', y > .5 ? 1 : 0); I.virtual('back', y < -.5 ? 1 : 0); } }
    if (art === 'fuss') { I.virtual('walk', !tot && k < .55 ? 1 : 0); I.virtual('sprint', this.weit ? 1 : 0); }
  },
  _stickAus() { const I = this.ctx.input; for (const a of ['axisX', 'axisY', ...this.stickZahl ? ['left', 'right', 'fwd', 'back'] : [], ...this.stickArt === 'fuss' ? ['walk', 'sprint'] : []]) I.virtual(a, 0); const s = this.stickEl.style; s.left = s.top = ''; s.setProperty('--x', '0px'); s.setProperty('--y', '0px'); this.stickEl.classList.remove('an', 'weit'); },

  // --- Knöpfe ---
  _knopf(e) {
    const b = e.target.closest('[data-t]'); if (!b) return; e.preventDefault(); this.ctx.audio?.resume?.(); const a = b.dataset.t, { ctx } = this; navigator.vibrate?.(8);
    if (a === 'pause') { ctx.menu?.pause?.(); return; } if (a === 'hilfe') { ctx.menu?.hilfe?.(); return; } if (a === 'karte') { ctx.map?.open?.(); return; } if (a === 'handy') { ctx.ui?.phone?.open?.(); return; }
    if (a === 'radio') { b.classList.add('an'); const f = { art: 'radio', el: b }; f.uhr = setTimeout(() => { f.aus = true; b.classList.remove('an'); if (ctx.audio?.radio?.().on) ctx.audio.radio(false); }, 480); this.finger.set(e.pointerId, f); return; } if (a === 'lights') { this._einmal(a); return; } // Radio: tippen nächster Sender, halten aus
    this._druck(e.pointerId, a, b, e);
  },
  /** ein kurzer Druck, ohne dass ein Finger drauf bleibt */
  _einmal(a) { this.ctx.input.virtual(a, 1); this.aus.push([a, this.ctx.time.frame + 2]); if (a !== 'radio' || this.ctx.save?.get?.('radioTipp')) return; this.ctx.save?.set?.('radioTipp', 1); setTimeout(() => this.ctx.ui?.toast?.('Noch mal tippen: nächster Sender. Gedrückt halten: aus.'), 900); },
  /** Wer auf das Schild vom Schnellkurs tippt, meint den Knopf, der darauf abgebildet ist */
  _kursKnopf(x, y) { const a = this.ctx.menu?.kursTaste, el = typeof a === 'string' && (a !== 'use' || this.ctx.player?.angebot?.()) /* liegt gerade ein Spiel auf dem Knopf, fängt es davon nicht an */ ? document.querySelector('.em-kurs:not(.weg) .ks-t') : null, r = el?.getBoundingClientRect(); if (!r || x < r.left - 10 || x > r.right + 10 || y < r.top - 10 || y > r.bottom + 10) return null; navigator.vibrate?.(8); return [a, el]; },
  _druck(id, a, b, e) {
    const { ctx } = this; if (a === 'use') { const n = performance.now(), alt = this.useT ?? 0; this.useT = n; if (ctx.player?.bremstAb && (n - alt < 700 || ctx.menu?.kursLaeuft)) return; } // „Absteigen“ hastig doppelt getippt ist kein Absprung, im Schnellkurs nie
    const akt = CODE.test(a) ? [] : DOPPEL[a] ?? [a], code = akt.length ? null : a; if (code) dispatchEvent(new KeyboardEvent('keydown', { code, key: code.replace(/^(Key|Digit)/, '').toLowerCase(), bubbles: true })); b.classList.add('an'); this.aus = this.aus.filter(([x]) => !akt.includes(x)); for (const x of akt) ctx.input.virtual(x, 1); this.finger.set(id, { art: 'knopf', akt, code, el: b, x: e?.clientX, y: e?.clientY, zieht: !!e && a === 'fire' && this.bild === 'blick' && !this.ctx.minigames?.active }); // „Schuss“: derselbe Daumen dreht beim Ziehen den Blick
  },
  /** welche Knöpfe jetzt sinnvoll sind */
  _wahl() {
    const { player: p, minigames } = this.ctx, g = minigames?.active, v = p?.vehicle, art = v ? v.type === 'ballon' ? 'heli' : LAGE[v.kind] ? v.kind : 'car' : LAGE[p?.mode] ? p.mode : 'foot'; if (g) return this._wahlSpiel(g.spec, v && art);
    const M = this.ctx.weihnachtsmarkt?.rad?.tasten ?? this.ctx.weihnachtsmarkt?.spiel?.tasten; if (M) return { l: M, bild: 'blick', stick: false, film: true }; // Karussell, Riesenrad und Mitsingen auf dem Weihnachtsmarkt bringen ihre Knöpfe selbst mit
    if (this.ctx.traffic?.riding?.art === 'max') return { l: [], bild: 'blick', stick: false }; // Beifahrer bei Rocco (story/max.js): umsehen und überspringen, Gas gibt er
    const k = document.documentElement.classList; if (!k.contains('ma-an')) { // Filmszenen und Gespräche der Kapitel: kein Stick im Bild, nur Weiter und, wo es geht, Überspringen. Missionen regeln das selbst (mission-anzeige.css)
      const film = this.ctx.ui?.imFilm?.(), szene = this.ctx.story?.szene; if (szene && document.querySelector('.st-kick')) return { l: [['jump', 'Treten']], bild: 'blick', stick: false, film: true };
      if (film || szene && p?.locked) return { l: [['jump', 'Weiter'], ...film && (!k.contains('st-kino') || k.contains('st-esc')) ? [['cancel', 'Über-springen', 'links']] : []], bild: 'blick', stick: false, film: true };
    }
    const S = this.ctx.schwalbe, ruf = art === 'foot' && S?.besitzt && !this.ctx.nurRaum && (this.ctx.menu?.kursTaste === 'schwalbe' || !(S.mine && !S.mine.removed && Math.hypot(S.mine.pos.x - p.pos.x, S.mine.pos.z - p.pos.z) < 9)); // zu Fuß immer dabei: der Pfiff nach der Schwalbe. Verlangt ihn der Schnellkurs, auch wenn sie daneben steht
    const KN = this.ctx.coup?.knoepfe; if (KN && (!p?.locked || this.ctx.coup.knoepfeFest)) return { l: KN, bild: 'blick', stick: v ? art === 'heli' ? 'voll' : 'lenk' : 'fuss' }; // Szene eines Coups bringt ihre Knöpfe selbst mit (story/coup)
    const SZ = this.ctx.schanzen?.knoepfe; if (SZ) return { l: SZ, bild: 'blick', stick: v ? 'lenk' : 'fuss' }; // Baumodus für Schanzen (story/schanzen.js)
    const W = this.ctx.waffe; if (W?.an && (art === 'foot' || art === 'moto')) return { l: art === 'moto' ? [...LAGE.moto.slice(0, 3), ['fire', 'Schuss'], ['waffe', 'Weg-stecken'], ...W.arsenal?.mehrere && !W._nurPistole() ? [['waffenwahl', 'Wech-seln']] : []] : [['fire', 'Schuss'], ['jump', 'Hüpfen'], ['waffe', 'Weg-stecken'], ...W.arsenal?.mehrere && !W._nurPistole() ? [['waffenwahl', 'Wech-seln']] : [], ['aim', W.art?.zoom ? 'Fern-rohr' : 'Zielen']], bild: 'blick', stick: v ? 'lenk' : 'fuss' }; // Pistole in der Hand (player/waffe.js)
    const wi = this.ctx.edition?.winter && !this.ctx.nurRaum, runter = (l) => p?.bremstAb && !this.ctx.menu?.kursLaeuft ? l.map((k) => k[0] === 'use' ? ['use', 'Ab-springen'] : k) : l, fuss = wi && !p?.props?.target?.(p.pos.x, p.pos.y, p.pos.z, -Math.sin(p.heading), -Math.cos(p.heading), 1.6) ? [LAGE.foot[0], ['fire', 'Werfen']] : LAGE.foot, zwei = wi && (art === 'moto' || art === 'bike') ? [...LAGE[art].filter(([a]) => a !== 'yawL'), ['fire', 'Werfen']] : LAGE[art]; // im Winter: Schneebälle
    return { l: v?.type === 'ballon' ? [['hoch', 'Brenner'], ['runter', 'Ventil'], ['use', 'Aus-steigen']] : v?.type === 'f17' ? [...LAGE.plane, ['horn', 'Lande-hilfe', 'oben']] : art === 'foot' ? [...fuss, ...W?.darf?.() ? [['waffe', W.arsenal?.an !== 'pistole' && !W._nurPistole?.() ? 'Waffe' : 'Pis-tole']] : [], ...ruf ? [['schwalbe', 'Pfeifen']] : [], ...this.ctx.schanzen?.knopf ? [['schanze', 'Schan-ze']] : []] : runter(zwei), bild: 'blick', stick: v ? art === 'heli' ? 'voll' : 'lenk' : 'fuss' };
  },
  _wahlSpiel(spec, art) {
    const D = SPIELE[spec.id], k = knoepfe(spec); let l = k?.map((x) => [...x]), bild = D?.bild ?? 'blick', stick = D?.stick ?? 'voll';
    if (!k) { // unbekanntes Spiel: aus der Anleitung raten
      const how = spec.how ?? [], alle = how.map((h) => t(h.keys)).join(' '); l = []; if (/maus|klick|antippen|ziehen|wischen/i.test(alle)) bild = 'maus'; if (!/wasd|w ?a ?s ?d|\bw\b|\ba\b|\bd\b|stick|pfeil|[←→↑↓]/i.test(alle)) stick = false;
      for (const h of how) { const s = t(h.keys), tr = TASTE.filter(([re]) => re.test(s)); for (const [, a] of tr) if (!l.some((x) => x[0] === a)) l.push([a, tr.length > 1 ? KURZ[a] : wort(t(h)) || KURZ[a]]); for (const m of s.matchAll(/(?<![\wäöü])([BG-PRTUVYZ])(?![\wäöü])/g)) if (!TASTE.some(([re]) => re.test(m[1]))) l.push(['Key' + m[1], wort(t(h)) || m[1]]); }
    }
    if (art) { if (!l.some(([a]) => /^(gas|fwd|hoch|up)$/.test(a))) l.unshift(...LAGE[art].filter(([a]) => /^(gas|rueck|hoch|runter)$/.test(a))); if (stick === 'voll' && art !== 'heli') stick = 'lenk'; }
    return { l, bild, stick, zahl: D ? !!D.zahl : true };
  },
  frame() {
    const { ctx } = this, I = ctx.input; if (this.aus.length) this.aus = this.aus.filter(([a, n]) => { if (ctx.time.frame < n) return true; if (![...this.finger.values()].some((f) => f.akt?.includes(a))) I.virtual(a, 0); return false; }); if (!this.on) return; if (I.lastDevice === 'gamepad') return this.show(false);
    const zu = !ctx.playing || ctx.menu?.open || ctx.map?.isOpen || ctx.ui?.isOpen?.() || !!document.querySelector('.mg-card'); if (zu !== this.root.hidden) { this.root.hidden = zu; if (zu) this._alles(); } if (zu) return; this._masse();
    const V = ctx.player?.vehicle, ra = !!V && !!ctx.audio?._hatRadio?.(), la = !!V && ['car', 'truck', 'bus', 'moto', 'bike'].includes(V.kind); if (ra === this.radioEl.hidden) this.radioEl.hidden = !ra; if (la === this.lichtEl.hidden) this.lichtEl.hidden = !la; const spielt = ra && !!ctx.audio.funk?.an; if (spielt !== this.radioAn) this.radioEl.classList.toggle('ein', this.radioAn = spielt); if (la && this.lichtAn !== !!V.lit) this.lichtEl.classList.toggle('ein', this.lichtAn = !!V.lit);
    const w = this._wahl(), g = ctx.minigames?.active, an = g || w.film ? null : ctx.player?.angebot?.(), rufe = g || w.film ? [] : [...new Map((ctx.ui?.aufforderungen?.() ?? []).map((h) => [h.key ?? h.id, h.id === 'player:use' && an ? { ...h, text: t(an.text) } : h])).values()].slice(0, 3); if (!g && !w.film && ctx.player?.bremstAb && !ctx.menu?.kursLaeuft) rufe.unshift({ text: 'Bremst …' }); const sig = JSON.stringify([w, rufe, !!g]), sitzt = !!ctx.player?.vehicle; if (sitzt !== this.sitzt) { this.sitzt = sitzt; if (!g) this._los(); } /* auf- oder abgestiegen: Wer den Daumen noch auf „Gas“ hat, läuft sonst von allein weiter */ const haelt = [...this.finger.values()].filter((f) => f.art === 'knopf'); if (sig === this.sig) return;
    if (haelt.length) { // Was gerade gedrückt ist, bleibt stehen. Worte und Angebote gehen trotzdem mit: Wer Gas hält, sieht sonst nie „Abspringen“ oder „Mitnehmen“
      if (sig === this.sigH) return; this.sigH = sig; this.sig = null; const k = [...this.kn.children]; if (k.length === w.l.length && w.l.every(([a], i) => k[i].dataset.t === a)) { w.l.forEach(([, s], i) => { if (k[i].textContent !== weich(s)) k[i].textContent = weich(s); }); this._namen(w, rufe); } if (!haelt.some((f) => this.ruf.contains(f.el))) this._angebote(rufe); return;
    } this.sigH = null; if (this.stickArt !== w.stick || this.stickZahl !== !!w.zahl) this._stickAus();
    this.sig = sig; this.bild = w.bild; this.ohneStick = !w.stick; this.stickArt = w.stick; this.stickZahl = !!w.zahl; this.stickEl.hidden = !w.stick; this.root.classList.toggle('spiel', !!g); this.root.classList.toggle('film', !!w.film); this.ruf.classList.toggle('steuer', !!ctx.player?.vehicle); document.documentElement.classList.toggle('em-spiel', !!g); this._links();
    this._namen(w, rufe);
    let r = 0, li = 0; const hupt = !g && !this.hoch && this.k > 1 && w.l[5]?.[0] === 'horn', mitte = Math.round((hupt ? 95 : 59) * this.zk) * (this.li ? -1 : 1); if (mitte !== this.mitte) document.documentElement.style.setProperty('--et-mitte', (this.mitte = mitte) + 'px'); /* genau zwischen Stick und Knöpfen: Tacho, Angebote, Untertitel */ this.kn.innerHTML = w.l.map(([a, s, seite]) => { const l = seite === 'links', [x, y, d] = l ? (this.hoch ? HOCHLINKS : LINKS)[li++] : this.hoch ? HOCH[r++] ?? HOCH[7] : !g && r === 5 && a === 'horn' && seite !== 'oben' ? (r++, HUPE) : !g && !this.hoch && this.li && r === 5 ? (r++, PLATZ[7]) /* links hängt darüber die Karte */ : PLATZ[!g && r === 6 ? (r++, 7) : r++] ?? PLATZ[7]; return `<button data-t="${a}" style="${l !== this.li ? 'left' : 'right'}:${x}px;bottom:${y}px;width:${d}px;height:${d}px" class="${!l && r === 1 ? 'gross' : ''}">${weich(s)}</button>`; }).join(''); this._angebote(rufe);
  },
  /** wie die Knöpfe gerade heißen, für Hinweise und den Schnellkurs */
  _namen(w, rufe) { this.ctx.input.finger = Object.fromEntries([...rufe.filter((h) => h.key).map((h) => [[h.key], h.text]), ...w.l.map(([a, s]) => [DOPPEL[a] ?? [a], s])].flatMap(([A, s]) => A.map((a) => [a, `„${s.replace(/-(?=\p{Ll})/gu, '')}“`]))); },
  _angebote(rufe) { this.ruf.innerHTML = rufe.map((h) => h.key ? `<button data-t="${h.key}"></button>` : '<b></b>').join(''); [...this.ruf.children].forEach((b, i) => { b.textContent = rufe[i].text; }); },
};
