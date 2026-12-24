// Story-Modus „Die 96. These". Kapitel liegen in ./kapitel/k1.js … k8.js und werden gegen den Helfer „s" geschrieben (Klasse Szene in story-szene.js).
//
// ctx.story: { active, chapters: [{id, nr, title, teaser, start, done, open, current}], start(id, {neu}) -> Promise, stop(), skip(), progress: {done:[], current, step, next, count, percent}, current }
// Ereignisse: story:start {id}, story:step {id, chapter}, story:end {id, done}, story:reward, story:cinema (bool, Balken an/aus)
//
// KAPITEL  export default { id:'k1', title:{de}, unter?:{de}, teaser:{de} (Vorschau aufs nächste), start:{x,z,heading,hour,weather}, async run(s) { await s.step('bahnhof', async (s, {versuch}) => {…}); } }
//   Jeder fertige Schritt wird gespeichert: wer wo steht, Fahrzeuge, Uhrzeit, Wetter, Spieler. Beim Fortsetzen ist alles wieder da. Variablen über Schritte hinweg in s.data (wird mitgespeichert). Lange Schritte: s.sichern() legt mittendrin einen Zwischenstand an.
//   Immer „await". Bricht der Spieler ab, platzen alle Wartenden; try/finally genügt für eigenes Aufräumen, sonst s.merke(fn).
//
// FIGUREN  s.npc(id, {x,z,heading?,anim?,name?,outfit?,seed?,female?,genau?}) -> Figur (play, say, lookAt, hold, dreh(ziel), folge(an), mitfahren(v), setVisible, pos); steht sie im Haus, rückt sie auf den nächsten freien Fleck (genau:true verhindert das)
//   s.weg(id)  s.move(id, ziel|[punkte], {speed, heading, anim, direkt})  s.follow(id, an)  s.lead(id, ziel|[punkte], {text, speed, zeilen, rufe})  s.swan({x,z,y?,heading,path,speed,mode,paper,loop}) -> Martin (fliege([{x,y,z}],{weg}), laufe, rufe, papier, zeig('stolz'|'zisch'|'fressen'), .fertig)
// SPRECHEN  s.say(id, text)  s.talk(id, ['Text', 'du: Text', ['bolle','Text'], {wer,text,anim,tun}], {options: ['A', {text, antwort}], frage}) -> Nummer|-1  s.frage(text, [optionen])
// AUFGABEN  s.objective(text)  s.approach(id, text, {ruf, label})  s.goto({x,z,r,label,text,vehicle})  s.use({x,z,label,mal,bei})  s.collect([{x,z,label,mesh,text}], text, {reihenfolge, falsch, bei})  s.vehicle(typ, {x,z,heading,label,warten,key}) -> Fahrzeug|null
//   s.game(id, {medal, geschafft, verloren, wer})  s.gates([{x,z}], {zeit, breite})  s.kick({mal, wer, spruch, hilft})  s.chase({wer, type|null, path|from/to, river, speed, dauer, fang, verloren, zeilen, musik: 'race'|false})  s.shadow({wer, to|path, stopps})
//   s.until(fn, {timeout, text, hilf}) -> bool  s.wait(sek)  s.frist(sek, text) -> anhalten()  s.fail(text) (Schritt neu, vorher aufgeräumt; nach drei Anläufen darf man überspringen)
// BILD  s.cut([{pos:[x,y,z], look:[x,y,z], ms, name, text, bis:{pos,look}, hart:false, fov, tun}])  s.p(x, h, z) = [x, Boden + h, z]  s.fade(b)  s.hour(h, {ms})  s.weather(w)  s.teleport(x,z,h)  s.banner  s.toast  s.hud(name, wert)
// DINGE  s.prop('koffer' …, {}) (Liste in story-requisiten.js)  s.spawn(obj, {x,z,heading,hoch})  s.collider(c)  s.marker(id, {x,z,label}|null)  s.sound(n,o)  s.loop(n,o)  s.musik('tense') -> aus()  s.tick(fn)  s.merke(fn)  s.reward({money, vehicle, text})  s.frei(x,z,r)
// WEGE   s.route(a, b, 'foot'|'car') meidet Kanten, die durch feste Häuser führen (story-wege.js, erreichbar als ctx.story.wege). Für Karte und Verkehr: ctx.story.wege.sperren('foot') -> [{kante, x, z, meter}], die Kante selbst trägt dann e.zu = 1 (nur Autos) | 2 (auch zu Fuß)
// SCHWALBE  Bausteine in story-fahrten.js: moped(s) nimmt die eigene Schwalbe, sobald es sie gibt · fahrt(s, {…}) Fahrt mit Ziel, Frist und Sprüchen · weiter(s, v, q) Schnitt und fahrend weiter · antreten Kickstarter · pfeifen Taste B · legt Schräglage messen · topf Suppe · dosen, schild, plane, begleiter
//
// TEST  E.story.probe('k1') spielt das Kapitel von selbst durch (kürzt alles ab) und gibt ein Protokoll. E.story.auto = true macht dasselbe im laufenden Kapitel.
import { Szene, Stopp, schlaf } from './story-szene.js';
import { FIGUREN, stimmen } from './story-figuren.js';
import { Sonntag } from './story-sonntag.js';
import { obj, liste, zahl } from './shop-stand.js';
import { t } from '../core/i18n.js';
const dateien = import.meta.glob('./kapitel/k*.js'), GOLD = '#d9a441';

export default {
  id: 'story', active: false, chapters: [], figuren: FIGUREN, auto: false, szene: null,
  async vorab(ctx) { await ctx.nach('world'); for (const f of Object.values(dateien)) f().catch(() => {}); }, // Quelltexte früh holen, init bekommt sie aus dem Modulspeicher
  async init(ctx) {
    this.ctx = ctx; const L = await Promise.all(Object.entries(dateien).map(async ([p, f]) => { try { return (await f()).default; } catch (e) { console.error('[story] Kapitel', p, e); return null; } })); L.sort((a, b) => (a?.id ?? '') < (b?.id ?? '') ? -1 : 1);
    const S = this; this.chapters = L.filter((k) => k?.id && k.run).map((k, i) => ({ id: k.id, nr: +k.id.slice(1) || i + 1, title: k.title, teaser: k.teaser, start: k.start, kap: k, get done() { return !!S.stand.fertig[k.id]; }, get open() { return i === 0 || S.chapters[i - 1].done || this.done; }, get current() { return S.stand.lauf?.id === k.id; } }));
    this.bereit = false; this.kaethe = new Sonntag(this); ctx.bus.on('ready', () => { stimmen(ctx.audio); }); ctx.bus.on('play', () => { this.bereit = true; if (!this.active) this.marke(); }); ctx.bus.on('save:reset', () => { if (!this.active) this.marke(); });
    addEventListener('unhandledrejection', (e) => { if (e.reason instanceof Stopp) e.preventDefault(); }); // abgebrochene Nebenläufe sind kein Fehler
  },
  /** Spielstand, auch aus einem alten oder halben: Was nicht passt, fehlt. Ohne brauchbares Bild beginnt das Kapitel an seinem Startort, fertige Schritte bleiben fertig */
  get stand() {
    const s = obj(this.ctx.save.get('story', null)), l = obj(s.lauf), b = obj(l.bild), p = obj(b.player); if (!this.byId(l.id)) return { fertig: obj(s.fertig), lauf: null };
    return { fertig: obj(s.fertig), lauf: { ...l, schritte: liste(l.schritte).filter((x) => typeof x === 'string'), data: obj(l.data), belohnung: liste(l.belohnung), zeit: zahl(l.zeit), bild: Number.isFinite(p.x) && Number.isFinite(p.z) ? { ...b, player: { ...p, y: Number.isFinite(p.y) ? p.y : undefined, heading: zahl(p.heading) }, hour: zahl(b.hour, 12), npcs: obj(b.npcs), autos: liste(b.autos).filter((a) => a && typeof a.type === 'string') } : null } };
  },
  speichere() { this.ctx.save.set('story', { fertig: this.st.fertig, lauf: this.st.lauf }); },
  byId(id) { return this.chapters.find((c) => c.id === id); },
  /** nächstes offenes Kapitel (angefangenes zuerst) */
  get next() { const l = this.stand.lauf; return (l && this.byId(l.id)) ?? this.chapters.find((c) => !c.done) ?? null; },
  get progress() { const st = this.stand, n = this.chapters.length, d = Object.keys(st.fertig); return { done: d, current: st.lauf?.id ?? null, step: st.lauf?.schritte?.at(-1) ?? null, next: this.next?.id ?? null, count: n, percent: n ? Math.round(d.length / n * 100) : 0 }; },
  get current() { return this.szene && { id: this.szene.kapitel.id, title: this.szene.kapitel.title, step: this.szene.schritt, objective: this.szene.ziel }; },
  log(x) { this.prot?.push(x); },

  /** beginnt ein Kapitel oder setzt es fort. {neu:true} = von vorn */
  async start(id, o = {}) {
    id ??= this.next?.id; const c = this.byId(id), { ctx } = this; if (!c) return null; if (this.active) await this.stop(); if (ctx.minigames?.active) { ctx.minigames.quit(); for (let i = 0; i < 40 && ctx.minigames.active; i++) await schlaf(50); }
    const st = this.st = structuredClone(this.stand); if (o.neu || st.lauf?.id !== id) st.lauf = { id, schritte: [], bild: null, data: {}, zeit: 0, belohnung: [] }; this.active = true; this.marke(false); if (!ctx.playing) ctx.play(); ctx.jobs?.cancel?.(); const s = this.szene = new Szene(this, c.kap, st.lauf); this.speichere(); let fertig = false, weiter = 'stadt', wie = null, morgen = false;
    ctx.bus.emit('story:start', { id });
    try {
      const neu = !st.lauf.bild; ctx.player.lock?.('story'); const karte = await s.karten.titel(c.kap, c.nr, neu ? 3800 : 2000), S = c.start ?? { x: 0, z: 0 };
      if (neu) { if (ctx.player.mode === 'vehicle') ctx.player.exit?.(true); await ctx.world.loadAround?.(S.x, S.z, 700); const p = s.frei(S.x, S.z, .4); ctx.player.teleport(p.x, p.z, S.heading ?? 0); if (ctx.cam) ctx.cam.yaw = S.heading ?? 0; if (S.hour != null) ctx.sky.setHour?.(S.hour); if (S.weather) ctx.sky.setWeather?.(S.weather); } else await s.stelle(st.lauf.bild);
      await karte.weg(); ctx.player.unlock?.('story'); if (s.stopp) throw s.stopp; await c.kap.run(s); fertig = true;
    } catch (e) { if (e instanceof Stopp) wie = e.art; else { console.error(`[story] ${id}`, e); this.log('FEHLER ' + e.message); ctx.ui.toast('Die Geschichte hat sich verlaufen. Dein Fortschritt ist gespeichert.'); } }
    if (fertig) { const nr = this.chapters.indexOf(c), n = this.chapters[nr + 1]; st.fertig[id] = { zeit: Math.round(s.zeit), am: Date.now() }; st.lauf = null; this.speichere(); ctx.audio.play('fanfare', { vol: .7 }); ctx.bus.emit('story:chapter', { id }); if (!this.auto) weiter = await s.pending((ok) => { ctx.player.lock?.('story'); return s.karten.schluss({ kap: c.kap, nr: c.nr, zeit: s.zeit, bel: s.belohnung, naechstes: n, sonntag: !n && this.progress.percent >= 100 }, ok); }).catch(() => null); if (weiter === 'weiter') this.folgt = n?.id; morgen = !this.auto && !!weiter && !n && this.progress.percent >= 100; }
    s.dispose(); this.szene = null; this.active = false; ctx.player.unlock?.('story'); ctx.bus.emit('story:end', { id, done: fertig, why: wie }); this.log(fertig ? 'Kapitel fertig ' + id : 'Kapitel beendet ' + id);
    const f = this.folgt; this.folgt = null; if (fertig && f) { this.start(f); return true; } if (morgen) { await this.kaethe.morgen(weiter === 'sonntag'); return true; } this.marke(); return fertig;
  },
  /** Kapitel verlassen; der Stand bleibt */
  async stop() { const s = this.szene; if (!s) return; s.brich(new Stopp('ende')); for (let i = 0; i < 60 && this.active; i++) await schlaf(25); if (this.active && this.szene === s) { s.dispose(); this.szene = null; this.active = false; this.marke(); } },
  /** kürzt das ab, worauf gerade gewartet wird (Pausenmenü, Taste N) */
  skip() { const s = this.szene; if (!s) return false; const e = [...s.offen].reverse().find((x) => x.hilf); if (e) { e.hilf(); return true; } return false; },
  /** überspringt den ganzen laufenden Schritt */
  skipStep() { this.szene?.brich(new Stopp('weiter')); },

  /** Marke fürs nächste Kapitel in der freien Stadt; sind alle geschafft, wartet Käthe auf die Sonntagsfahrt */
  marke(an = true) {
    const alle = this.progress.percent >= 100; if (an && alle && this.kaethe.unterwegs) return; this.ohne?.(); this.ohne = null; if (!an || !this.bereit) return; const c = this.next, { ctx } = this; if (!c) { if (alle) this.ohne = this.kaethe.steht(); return; } const l = this.stand.lauf, hier = l?.id === c.id && l.bild?.player, tief = hier ? ctx.world.waterDepth?.(hier.x, hier.z) ?? 0 : 0, wo = hier && !(tief > .6 && hier.y - ctx.world.height(hier.x, hier.z) - tief < 4) ? hier : c.start; /* im Boot aufgehört: beim Schwimmen gibt es kein E, die Marke wartet dann am Anfang des Kapitels (auf der Brücke bleibt sie) */ if (!wo) return; const text = l?.id === c.id && l.schritte.length ? `Weiter: ${t(c.title)}` : `Kapitel ${c.nr}: ${t(c.title)}`;
    ctx.ui.marker('story:next', { x: wo.x, y: ctx.world.height(wo.x, wo.z) + 2.3, z: wo.z, label: text, color: GOLD, icon: 'story' }); const weg = ctx.interact.add({ x: wo.x, z: wo.z, r: 3.5, key: 'talk', prio: 2, label: { de: text }, enabled: () => !this.active && !ctx.minigames?.active, action: () => this.start(c.id) }); this.ohne = () => { weg(); ctx.ui.marker('story:next', null); };
  },
  /** Käthe ansprechen und mit ihr die große Runde fahren */
  sonntag() { return this.kaethe.los(); },
  update(dt) { this.szene?.update(dt); this.kaethe?.update(dt); },

  /** Selbsttest: spielt ein Kapitel im Zeitraffer durch. o: {ab: Schritt, bis: Schritt, sek} -> {ok, schritte, protokoll, fehler} */
  async probe(id = 'k1', o = {}) {
    const fehler = [], alt = console.error; console.error = (...a) => { fehler.push(a.map((x) => x?.stack?.slice(0, 400) ?? String(x)).join(' ')); alt(...a); }; this.prot = []; this.auto = true; this.stand && this.ctx.save.set('story', { fertig: this.stand.fertig, lauf: null }); const t0 = performance.now(), aus = this.ctx.bus.on('story:step', (e) => { this.prot.push(`  @${Math.round((performance.now() - t0) / 100) / 10}s ${e.id} (${Math.round(this.szene.pos.x)}, ${Math.round(this.szene.pos.z)})`); if (o.bis === e.id) this.auto = false; });
    const ok = await Promise.race([this.start(id, { neu: true }), schlaf((o.sek ?? 60) * 1000).then(() => 'Zeit um'), o.bis ? (async () => { while (this.auto) await schlaf(50); return 'angehalten'; })() : new Promise(() => {})]); console.error = alt; aus(); const r = { ok, bei: this.szene?.schritt, wartet: this.szene?.ziel, protokoll: this.prot, fehler: fehler.slice(0, 8) }; if (!o.bis) this.auto = false; return r;
  },
};
