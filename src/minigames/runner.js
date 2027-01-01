// Führt Minispiele aus: Orte in der Welt, Startkarte, Countdown, HUD, Wertung, Medaillen, Aufräumen. Ein Spiel je Datei in games/, Vertrag in docs/ARCHITEKTUR.md.
import { t } from '../core/i18n.js';
import { Ball } from '../core/ball.js';
import { Aufbau } from '../core/aufbau.js';
import { anders, anleitung, geraet, spielText } from '../ui/anleitung.js';
/** Zahl mit Dezimalkomma */
const komma = (v, n) => v.toFixed(n).replace('.', ',');
/** eine Schreibweise für alle Spiele: Tausenderpunkt ab 1.000, dazu „1 Punkt“ statt „1 Punkte“. Gilt auch für Spiele mit eigenem fmt */
const EINZAHL = { Punkte: 'Punkt', Schläge: 'Schlag', Sterne: 'Stern', Flaschen: 'Flasche' };
const glatt = (s) => String(s).replace(/(?<![\d.,])\d{4,}/g, (z) => (+z).toLocaleString('de-DE')).replace(/^1 (\p{L}+)$/u, (g, w) => EINZAHL[w] ? '1 ' + EINZAHL[w] : g);
const files = import.meta.glob('./games/*.js'), MEDAL = ['', '🥉', '🥈', '🥇'];
/** Spiele, die beim Laden selbst etwas fragen (Streckenwahl): Sie bekommen keine Startkarte vor dem Aufbau */
const FRAGT_SELBST = new Set(['ausfahrt']);
/** Spiele mit Gegner (spec.wette: true, Ergebnis meldet won): Auf der Startkarte lässt sich Geld setzen. Sieg bringt den Einsatz noch einmal, Niederlage und Abbruch kosten ihn */
const EINSATZ = [0, 5, 10, 20, 50], setzbar = (ctx, n) => n <= ctx.save.money ? n : 0;
export default {
  id: 'minigames', active: null, list: [], byId: {}, gebaut: new Set(),
  /** Quelltexte holen, während Gelände und Straßen entstehen; init bekommt sie dann aus dem Modulspeicher */
  async vorab(ctx) { await ctx.nach('world'); if (!ctx.query.has('games')) for (const f of Object.values(files)) f().catch(() => {}); },
  async init(ctx) {
    this.ctx = ctx; const one = ctx.query.get('games')?.split(',');
    await Promise.all(Object.entries(files).map(async ([p, f]) => { if (one && !one.some((o) => p.endsWith(`/${o}.js`))) return; try { const d = (await f()).default; for (const s of Array.isArray(d) ? d : [d]) { this.list.push(s); this.byId[s.id] = s; } } catch (e) { console.error('[minispiel]', p, e); } }));
    this.list.sort((a, b) => a.id < b.id ? -1 : 1); addEventListener('pagehide', () => this.active?.einsatzWeg()); ctx.bus.on('save:reset', () => { if (this.active) this.active.einsatz = 0; }); // „Alles löschen“ lädt neu: Der neue Spielstand schuldet keinem was
    for (const s of this.list) if (s.place) ctx.interact.add({ x: s.place.x, z: s.place.z, r: s.radius ?? 3, prio: 1, label: () => ({ de: s.name.de + ' · Mitspielen', en: 'Play ' + s.name.en }), enabled: () => !this.active && !!s.place && !this.vorrang() && (!s.enabled || s.enabled(ctx)), action: () => this.start(s.id) });
  },
  /** Geschichte geht vor: Startplätze bieten sich nicht an, solange ein Kapitel läuft und die Szene hier etwas will. Das heißt: eine goldene Marke der Geschichte steht näher als 40 m,
   *  oder es gibt gerade gar keine (Gespräch, Zwischenbild, Auftrag ohne festen Ort). Unterwegs zum fernen Ziel sind Spiele erlaubt. ctx.story.vorrang = true/false übersteuert das. */
  vorrang() {
    const { story: S, ui, player } = this.ctx; if (!S?.active) return false; if (typeof S.vorrang === 'boolean') return S.vorrang; const p = player.vehicle?.pos ?? player.pos; let fern = false;
    for (const [id, m] of ui.markers ?? []) if (id.startsWith('story:') && id !== 'story:next') { const o = m.object3d?.position ?? m.pos ?? m; if (Math.hypot(o.x - p.x, o.z - p.z) < 40) return true; fern = true; } return !fern;
  },
  best(id) { return this.ctx.save.get('best', {})[id] ?? null; },
  medal(s, v) { if (v == null) return 0; const m = s.score?.medals; if (!m) return 1; const hi = s.score.better !== 'low'; let r = 0; m.forEach((x, i) => { if (hi ? v >= x : v <= x) r = i + 1; }); return r; },
  fmt(s, v) { if (v == null) return '–'; if (s.score?.fmt) return glatt(s.score.fmt(v)); const u = s.score?.unit ?? ''; if (u === 's') { const w = Math.round(v * 10) / 10; return w >= 60 ? `${Math.floor(w / 60)}:${komma(w % 60, 1).padStart(4, '0')}` : komma(w, 1) + ' s'; } return glatt((Number.isInteger(v) ? v : komma(v, 1)) + ' ' + t(u)); },
  /** startet ein Spiel; opt.story: von der Geschichte gerufen (keine Karten), opt.nochmal: gleich noch einmal (ohne Startkarte), opt.heim: {x, z, y?, h} Rückweg des ersten Versuchs, opt.einsatz: vorgewählte Wette in Euro. Gibt Promise<{score, medal, failed}> */
  async start(id, opt = {}) {
    const s = this.byId[id], { ctx } = this; if (!s || this.active) return null; const jagd = !opt.story && !opt.nochmal && ctx.traffic?.police?.f?.sperrt(); if (jagd) { ctx.ui.toast?.({ de: jagd }, { icon: 'auto' }); return null; } const L = this.letzt; if (L?.id === id && performance.now() - L.t < 1500) opt = { nochmal: true, ...opt, einsatz: 0 }; this.letzt = null; /* „Neustart“ im Pausenmenü: abbrechen und gleich wieder starten */ const g = new Game(ctx, s, opt, this); this.active = g; ctx.bus.emit('minigame:start', { id }); ctx.input.unlock();
    const back = { x: ctx.player.pos.x, z: ctx.player.pos.z, y: ctx.player.pos.y, h: ctx.player.heading }; g.back = opt.heim ?? back; let res = null;
    const bau = this.bau = new Aufbau(ctx, s.name, !this.gebaut.has(id)), raus = () => { if (g.result) throw 'quit'; }; g.raus = () => bau.nein(); // hinter der Blende wird gebaut; so lange liegt die Startkarte oder ein Zettel darüber (core/aufbau.js)
    try {
      ctx.player.lock?.('minigame'); await ctx.ui.fade(true, 250); raus();
      const ja = opt.story || opt.nochmal || FRAGT_SELBST.has(id) || ctx.query.has('test') ? null : card(ctx, g, bau).then((ok) => { if (!ok && !bau.ende && !g.result) { g.result = { score: null, failed: true, quit: true }; bau.nein(); } });
      if (!opt.heim && s.place && Math.hypot(back.x - s.place.x, back.z - s.place.z) > 60) { g.back = { x: s.place.x, z: s.place.z, h: s.place.heading ?? 0 }; }
      if (s.place) { ctx.player.teleport(s.place.x, s.place.z, s.place.heading ?? 0); await ctx.world.loadAround(s.place.x, s.place.z, 700); raus(); }
      if (s.hour != null) { g.oldHour = ctx.sky.hour; ctx.sky.setHour(ctx.sky.tagstunde?.(s.hour) ?? s.hour); } if (s.weather) { g.oldWeather = ctx.sky.weather; ctx.sky.setWeather(s.weather); }
      bau.weiter(1); g.gebaut = true; await ctx.nachgeholt?.(); await s.load?.(g); g.loaded = true; raus(); bau.weiter(2);
      await Promise.race([ctx.programme?.fertig(ctx.lichter?.frisch ? 15000 : 5000), bau.aus]); raus(); this.gebaut.add(id); /* Grafikprogramme noch hinter der Blende übersetzen; bringt das Spiel eigene Lichter mit, die core/lichter.js nicht tauschen kann, sind es beim ersten Mal viele */
      bau.voll(); await ctx.ui.fade(false, 250); bau.offen(); await ja; raus();
      if (s.countdown !== false && !ctx.query.has('test')) for (const n of ['3', '2', '1', { de: 'Los!', en: 'Go!' }]) { ctx.ui.banner(n, '', { big: true, ms: 650 }); ctx.audio.play(n === '3' || n === '2' || n === '1' ? 'count' : 'go'); await wait(700); }
      ctx.input.update(); g.running = g.lief = true; s.start?.(g); res = await g.done;
    } catch (e) { if (e !== 'quit') { console.error('[minispiel]', id, e); ctx.ui.toast({ de: 'Das Spiel ist leider gestolpert.', en: 'Sorry, that game tripped over itself.' }); } res = g.result ?? { score: null, failed: true, quit: !g.lief }; } // beim Laden gestolpert: Die Blende ist noch zu, eine Ergebniskarte sähe niemand
    if (res.quit && g.lief) this.letzt = { id, t: performance.now() }; g.running = false; let again = false;
    if (!res.quit) { const m = res.failed ? 0 : this.medal(s, res.score), old = this.best(id), hi = s.score?.better !== 'low', rec = !res.failed && res.score != null && !(hi && res.score <= 0) && (old == null || (hi ? res.score > old : res.score < old)); res.medal = m; res.record = rec;
      if (rec) ctx.save.set('best', { ...ctx.save.get('best', {}), [id]: res.score }); const pay = res.failed ? 0 : [2, 5, 10, 20][m]; if (pay) ctx.save.addMoney(pay, 'minigame'); const gewinn = res.won == null ? 0 : res.won ? g.einsatz : -g.einsatz; if (gewinn) ctx.save.addMoney(gewinn, 'wette'); res.gewinn = gewinn; ctx.bus.emit('minigame:end', { id, ...res });
      ctx.audio.play(res.failed ? 'fail' : m >= 2 ? 'fanfare' : 'success'); if (!opt.story && !ctx.query.has('test')) again = await result(ctx, g, res, pay, old); } else ctx.bus.emit('minigame:end', { id, ...res });
    await ctx.ui.fade(true, 200); if (g.gebaut) try { s.stop?.(g); } catch (e) { console.error(e); } g.dispose(); this.active = null;
    if (g.oldHour != null) ctx.sky.setHour(g.oldHour); if (g.oldWeather) ctx.sky.setWeather(g.oldWeather);
    if (this.letzt) this.letzt.t = performance.now(); if (!opt.stay) ctx.player.teleport(g.back.x, g.back.z, g.back.h, g.back.y); ctx.cam.override(null); bau.weg(); this.bau = null; if (again) return this.start(id, { ...opt, nochmal: true, heim: g.back, einsatz: g.einsatz }); // die Blende bleibt zu, der Rückweg ist der vom ersten Versuch
    ctx.player.unlock?.('minigame'); await ctx.ui.fade(false, 250); return res;
  },
  quit() { this.active?.quit(); },
  update(dt) { const g = this.active; if (!g?.running) return; g.time += dt; try { g.spec.update?.(g, dt); for (const f of g.ticks) f(dt); if (g.left != null && g.running) { g.left = Math.max(0, g.left - dt); g.hud('time', { de: 'Zeit', en: 'Time' }, komma(g.left, g.left < 10 ? 1 : 0)); if (g.left <= 0) { g.left = null; g.onTime?.(); } } } catch (e) { console.error('[minispiel]', g.spec.id, e); if (++g.errors > 5) g.fail({ de: 'Hier klemmt gerade was. Das lag nicht an dir.', en: 'Game error' }); } },
  /** Pause und Abbruch während des Spiels macht das Pausenmenü (ui/menu.js). Hier nur: Startkarte neu beschriften, wenn das Gerät wechselt */
  frame() { if (this.karte && this.karte.geraet !== geraet(this.ctx)) this.karte.neu(); this.riegel?.bild(this.ctx.input.gamepad); this.bau?.bild(); },
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/** Werkzeugkasten eines laufenden Spiels. Alles, was hierüber angelegt wird, verschwindet am Ende von selbst. */
class Game {
  constructor(ctx, spec, opt, runner) { Object.assign(this, { ctx, spec, opt, runner, THREE: ctx.THREE, input: ctx.input, world: ctx.world, time: 0, s: {}, ticks: [], errors: 0, running: false, left: null }); this.einsatz = opt.story ? 0 : setzbar(ctx, opt.einsatz ?? 0); this.root = new ctx.THREE.Group(); this.root.name = 'minispiel:' + spec.id; ctx.scene.add(this.root); this.off = []; this.done = new Promise((r) => { this.resolve = r; }); this.rows = new Map(); let a = 1; for (const c of spec.id) a = a * 31 + c.charCodeAt(0) >>> 0; this.seed = a; }
  /** reproduzierbarer Zufall 0..1 */
  rnd(a = 0, b = 1) { this.seed = this.seed * 1664525 + 1013904223 >>> 0; return a + this.seed / 4294967296 * (b - a); }
  add(o) { this.root.add(o); this.ctx.lichter?.dazu(o); return o; }
  /** Höhe der begehbaren Oberfläche */
  y(x, z) { return this.world.ground(x, z).y; }
  /** Wert oben im Bild: hud('punkte', {de:'Punkte',en:'Points'}, 12); null entfernt */
  hud(key, label, value) { if (value == null) this.rows.delete(key); else this.rows.set(key, { label, value }); this.ctx.ui.hud('minigame', this.rows.size ? [...this.rows.values()] : null); }
  /** Countdown in s; danach onTime (Voreinstellung: finish(points)) */
  timer(sec, onTime) { this.left = sec; this.onTime = onTime ?? (() => this.finish(this.points ?? 0)); }
  /** Punkte zählen (setzt auch das HUD) */
  score(n) { this.points = (this.points ?? 0) + n; this.hud('points', this.spec.score?.label ?? { de: 'Punkte', en: 'Points' }, this.points); return this.points; }
  finish(score, info = {}) { if (!this.running) return; this.running = false; this.result = { score, ...info }; this.resolve(this.result); }
  fail(text) { if (!this.running) return; this.running = false; this.result = { score: null, failed: true, text }; this.resolve(this.result); }
  /** offene Wette (einsatz: von der Startkarte oder aus der Wahl beim Straßenrennen): Wer abbricht, neu startet oder die Seite schließt, verliert sie. Abgerechnet wird sonst in runner.start. In der Wahl und nach gewonnener Zieleinfahrt (s.geschlagen) kostet Gehen nichts */
  einsatzWeg() { const { s, ctx, einsatz: w } = this; if (!w || !this.running || s.phase === 'wahl' || s.geschlagen) return; this.einsatz = 0; ctx.save.addMoney(-w, 'wette'); ctx.ui.toast({ de: `Aufgegeben. Der Einsatz bleibt beim Gegner: −${w} €.` }, { icon: 'muenze' }); }
  quit() { this.einsatzWeg(); this.running = false; this.result = { score: null, failed: true, quit: true }; this.resolve(this.result); this.raus?.(); }
  tick(f) { this.ticks.push(f); return () => { this.ticks = this.ticks.filter((x) => x !== f); }; }
  collider(c) { const k = this.world.addCollider(c); this.off.push(() => this.world.removeCollider(k)); return k; }
  on(ev, f) { this.off.push(this.ctx.bus.on(ev, f)); }
  listen(el, ev, f, o) { el.addEventListener(ev, f, o); this.off.push(() => el.removeEventListener(ev, f, o)); }
  person(o) { const p = this.ctx.people.make(o); this.root.add(p.object3d); this.off.push(() => p.dispose()); return p; }
  /** Fahrzeug aus dem Fuhrpark, siehe ctx.vehicles.spawn */
  vehicle(type, x, z, heading = 0, o = {}) { const v = this.ctx.vehicles.spawn(type, x, z, heading, { ...o, temp: true }); if (v) this.off.push(() => { if (this.ctx.player.vehicle === v) this.ctx.player.exit(true); this.ctx.vehicles.remove(v); }); return v; }
  ball(o) { return new Ball(this.world, o); }
  sound(n, o) { return this.ctx.audio.play(n, o); }
  loop(n, o) { const h = this.ctx.audio.play(n, { ...o, loop: true }); this.off.push(() => h?.stop?.()); return h; }
  /** Kamera selbst führen: camera((cam, dt) => { cam.position.set(..); cam.lookAt(..) }) oder camera({pos:[x,y,z], look:[x,y,z], fov}); null gibt sie zurück */
  camera(f) { if (f && typeof f !== 'function') { const o = f, P = new this.THREE.Vector3(...o.pos), L = new this.THREE.Vector3(...o.look); f = (c, dt) => { c.position.lerp(P, o.snap === false ? 1 - Math.exp(-5 * dt) : 1); c.lookAt(L); if (o.fov && c.fov !== o.fov) { c.fov = o.fov; c.updateProjectionMatrix(); } }; } this.ctx.cam.override(f); }
  /** Spieler frei laufen lassen (Voreinstellung: gesperrt) */
  free(v = true) { if (v) this.ctx.player.unlock('minigame'); else this.ctx.player.lock('minigame'); }
  marker(id, m) { this.ctx.ui.marker('mg:' + id, m); this.marks ??= new Set(); this.marks.add('mg:' + id); }
  toast(x, v) { this.ctx.ui.toast(t(x, v)); }
  /** eigenes HTML über dem Bild; verschwindet am Ende */
  html(html, css = '') { const d = document.createElement('div'); d.style.cssText = 'position:absolute;inset:0;pointer-events:none;' + css; d.innerHTML = html; this.ctx.uiRoot.append(d);
    const fertig = new WeakMap(), um = (n) => { if (n.nodeType === 3) { if (fertig.get(n) === n.data) return; const k = n.parentNode, z = k?.nextElementSibling, s = spielText(this.ctx, this.spec, n.data, k?.nodeName === 'KBD' && (n.data === 'A' && z?.nodeName === 'KBD' && /^(D|(?:Stick|Steuerkreuz) →)$/.test(z.textContent) ? 'links' : true)); if (s !== n.data) { fertig.set(n, s); n.data = s; } } else if (n.nodeName !== 'STYLE') n.childNodes.forEach(um); }; // „Leertaste“ in der Anzeige heißt am Gamepad „A“ und am Bildschirm wie der Knopf
    const o = new MutationObserver((L) => { if (anders(this.ctx)) for (const m of L) if (m.type === 'characterData') um(m.target); else m.addedNodes.forEach(um); }); o.observe(d, { childList: true, characterData: true, subtree: true }); if (anders(this.ctx)) um(d);
    this.off.push(() => { o.disconnect(); d.remove(); }); return d;
  }
  /** Starrkörperwelt (Rapier) für Stapel, Kisten, Dosen: const P = await g.rapier(); P.box({x,y,z,w,h,d,mass,mesh}) ; P.fixed({...}) ; P.ball({...}). Läuft von selbst mit. */
  async rapier(o = {}) {
    const R = await import('@dimforge/rapier3d-compat'); await R.init(); const w = new R.World({ x: 0, y: -(o.g ?? 9.81), z: 0 }), pairs = []; let acc = 0;
    const put = (b, d) => { if (d.rot) b.setRotation(new this.THREE.Quaternion().setFromEuler(new this.THREE.Euler(...d.rot)), true); if (d.mesh) { this.add(d.mesh); pairs.push([b, d.mesh]); } return b; };
    const col = (c, d) => c.setFriction(d.friction ?? .6).setRestitution(d.bounce ?? .1).setDensity(d.density ?? 1), P = {
      R, w, box: (d) => { const b = w.createRigidBody((d.fixed ? R.RigidBodyDesc.fixed() : d.kinematic ? R.RigidBodyDesc.kinematicPositionBased() : R.RigidBodyDesc.dynamic()).setTranslation(d.x, d.y, d.z).setCcdEnabled(!!d.ccd)); w.createCollider(col(R.ColliderDesc.cuboid(d.w / 2, d.h / 2, d.d / 2), d), b); return put(b, d); }, fixed: (d) => P.box({ ...d, fixed: true }),
      ball: (d) => { const b = w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(d.x, d.y, d.z).setCcdEnabled(true)); w.createCollider(col(R.ColliderDesc.ball(d.r), d), b); return put(b, d); }, cylinder: (d) => { const b = w.createRigidBody((d.fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(d.x, d.y, d.z)); w.createCollider(col(R.ColliderDesc.cylinder(d.h / 2, d.r), d), b); return put(b, d); },
      remove: (b) => { const i = pairs.findIndex((p) => p[0] === b); if (i >= 0) { pairs[i][1].removeFromParent(); pairs.splice(i, 1); } w.removeRigidBody(b); },
    };
    this.tick((dt) => { acc = Math.min(.1, acc + dt); while (acc >= 1 / 60) { w.step(); acc -= 1 / 60; } for (const [b, m] of pairs) { m.position.copy(b.translation()); m.quaternion.copy(b.rotation()); } }); this.off.push(() => w.free()); return P;
  }
  dispose() { for (const f of this.off.reverse()) try { f(); } catch (e) { console.error(e); } this.off = []; for (const m of this.marks ?? []) this.ctx.ui.marker(m, null); this.ctx.ui.hud('minigame', null); this.root.traverse((o) => { if (o.geometry && !o.geometry.userData?.shared) o.geometry.dispose(); }); this.root.removeFromParent(); }
}
// Karten vor und nach dem Spiel. Gestaltung in ui/ui.css (Klassen mg-card ...), hier nur Aufbau.
/** Schutz der Ergebniskarte: Wer am Ende noch die Leertaste hämmert, soll sie nicht wegdrücken. Bestätigen per Taste oder Gamepad gilt erst nach SPERRE und wenn RUHE lang nichts losgelassen wurde. Maus und Finger gelten sofort. Der Knopf füllt sich so lange. */
const SPERRE = 1200, RUHE = 500;
class Riegel {
  constructor(d) { this.t = this.los = performance.now(); this.da = false; const b = d.querySelector('[data-v=ok]'), i = this.i = document.createElement('i'); i.style.cssText = 'position:absolute;inset:0;border-radius:inherit;background:rgb(20 10 5/.42);transform-origin:100% 0;pointer-events:none'; b?.append(i); this.hoch = (e) => { if (/^(Enter|NumpadEnter|Space)$/.test(e.code)) this.los = performance.now(); }; addEventListener('keyup', this.hoch, true); }
  get rest() { const n = performance.now(); return Math.max(0, 1 - (n - this.t) / SPERRE, 1 - (n - this.los) / RUHE); }
  bild(pad) { const p = !!pad?.buttons[0]?.pressed; if (this.da && !p) this.los = performance.now(); this.da = p; if (this.i) this.i.style.transform = `scaleX(${this.rest.toFixed(3)})`; }
  weg() { removeEventListener('keyup', this.hoch, true); this.i?.remove(); this.i = null; }
}
/** bau: die Karte liegt über der Blende, dahinter wird noch gebaut. „Los geht’s“ gilt erst, wenn alles steht, wird aber schon angenommen */
function show(ctx, html, ergebnis = false, bau = null, setze = null) {
  return new Promise((res) => {
    const R = ctx.minigames, d = document.createElement('div'); d.className = bau ? 'mg-card bau' : 'mg-card'; d.innerHTML = html + (bau?.fuss() ?? ''); const riegel = ergebnis ? R.riegel = new Riegel(d) : null, close = ctx.ui.panel(d, { modal: true });
    const end = (v) => { if (v === 'ok' && bau && !bau.steht) return bau.merken(() => end('ok')); bau?.karteZu(); removeEventListener('keydown', key); if (riegel) { riegel.weg(); R.riegel = null; } close(); res(v); }, key = (e) => { if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (!e.repeat && !riegel?.rest) end('ok'); } if (e.code === 'Escape') end('no'); if (e.code === 'KeyR' && ergebnis) end('again'); }; addEventListener('keydown', key); bau?.karte(d, end);
    d.addEventListener('click', (e) => { const w = e.target.closest('[data-e]'); if (w) { setze(+w.dataset.e); for (const x of d.querySelectorAll('[data-e]')) x.ariaPressed = x === w; return; } const b = e.target.closest('[data-v]'); if (b && !(e.detail === 0 && riegel?.rest)) end(b.dataset.v); }); setTimeout(() => d.querySelector('[data-v=ok]')?.focus(), 50); // detail 0: Klick kam von Taste oder Gamepad (ui.js)
  });
}
const tasten = (ctx, s) => anleitung(ctx, s).map((h) => `<li><kbd>${h.k}</kbd><span>${h.s}</span></li>`).join('');
async function card(ctx, g, bau) { const { spec: s, runner: R } = g, m = s.score?.medals, b = R.best(s.id), K = R.karte = { geraet: geraet(ctx), neu() { K.geraet = geraet(ctx); const l = document.querySelector('.mg-card .mg-how'); if (l) { l.innerHTML = tasten(ctx, s); ctx.ui.passend?.(l.closest('.mg-card')); } } }; try { return await show(ctx, `<h2>${t(s.name)}</h2><p>${t(s.desc)}</p>${s.how?.length ? `<ul class="mg-how">${tasten(ctx, s)}</ul>` : ''}${m ? `<div class="mg-medals">${m.map((v, i) => `<span>${MEDAL[i + 1]} ${R.fmt(s, v)}</span>`).join('')}</div>` : ''}${b != null ? `<p class="mg-best">${t({ de: 'Dein Rekord', en: 'Your best' })}: <b>${R.fmt(s, b)}</b></p>` : ''}${s.wette ? `<div class="mg-wette"><span>Einsatz</span>${EINSATZ.map((n) => `<button data-e="${n}" aria-pressed="${n === g.einsatz}" ${setzbar(ctx, n) === n ? '' : 'disabled'}>${n ? `${n} €` : 'keiner'}</button>`).join('')}</div>` : ''}<div class="mg-btns"><button data-v="ok">${t({ de: 'Los geht’s', en: 'Let’s go' })}</button><button data-v="no">${t({ de: 'Lieber nicht', en: 'Not now' })}</button></div>`, false, bau, (n) => { g.einsatz = n; }) === 'ok'; } finally { R.karte = null; } }
async function result(ctx, g, r, pay, old) { const { spec: s, runner: R } = g, neu = setzbar(ctx, g.einsatz), um = neu ? ` um ${neu} €` : ''; return await show(ctx, `<h2>${r.failed ? t({ de: 'Daneben!', en: 'So close!' }) : r.won === false && !r.medal ? t({ de: 'Verloren', en: 'Beaten' }) : [t({ de: 'Geschafft', en: 'Done' }), 'Bronze!', t({ de: 'Silber!', en: 'Silver!' }), 'Gold!'][r.medal] + ' ' + MEDAL[r.medal]}</h2>${r.score != null ? `<p class="mg-score">${R.fmt(s, r.score)}</p>` : ''}${r.text ? `<p>${t(r.text)}</p>` : ''}${r.record ? `<p class="mg-best">${t({ de: 'Neuer Rekord', en: 'New record' })}</p>` : old != null ? `<p class="mg-best">${t({ de: 'Rekord', en: 'Best' })}: ${R.fmt(s, old)}</p>` : ''}${pay ? `<p class="mg-pay">+ ${pay} €</p>` : ''}${r.gewinn ? `<p class="mg-best">Wette ${r.gewinn > 0 ? 'gewonnen: +' : 'verloren: −'} ${Math.abs(r.gewinn)} €</p>` : ''}<div class="mg-btns"><button data-v="again">${ctx.input.klein ? `Noch mal${um} (${ctx.input.padName(3, 'menue')})` : t({ de: `Noch mal${um} (R)`, en: 'Again (R)' })}</button><button data-v="ok">${t({ de: 'Weiter', en: 'Continue' })}</button></div>`, true) === 'again'; }
