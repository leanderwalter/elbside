// Start und Hauptschleife. Reihenfolge der Systeme steht in src/systems.js, der Lader (Fortschritt, zweiter Versuch, Meldungen) in index.html.
import * as THREE from 'three';
import { Bus } from './core/bus.js';
import { Input } from './core/input.js';
import { Save } from './core/save.js';
import { t, getLang, setLang } from './core/i18n.js';
import { defaults } from './core/defaults.js';
import { SYSTEMS } from './systems.js';
import { Programme } from './gfx/programme.js';
import { Lichter } from './core/lichter.js';
import { takt } from './core/takt.js';
import { HANDY, vorgaben, Bildmass, einrichten } from './core/handy.js';
import { hoch } from './world/terrain-bild.js';
import { zaehle } from './core/besuche.js';

const nix = () => {}, Lader = window.Lader ?? { schritt: nix, fertig: () => document.getElementById('boot')?.remove(), zeig: nix, meldung: nix, stopp: nix, ohneGrafik: nix, nochmal: nix, fehlt: [], merk: { get: () => null, set: nix } };
const q = new URLSearchParams(location.search), canvas = document.getElementById('game'), warte = (ms) => new Promise((r) => setTimeout(r, ms));
const KNAPP = ['weihnachtsmarkt', 'weihnachtsstadt', 'blut']; // fehlt am Handy, wenn es vorher am Speicher gescheitert ist (Lader.knapp, index.html)
zaehle(); Lader.lebt = true; if (!Lader.aus) start().catch((e) => { console.error('[start]', e); Lader.nochmal(e.message); });

async function start() {
  await import('./ui/menu.js').catch((e) => console.error('[start] Ladebild', e)); // baut beim Laden das große Ladebild, solange es window.E noch nicht gibt
  const bus = new Bus(), save = new Save(bus);
  let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: (q.get('q') ?? { ...save.get('settings', {}), ...HANDY && vorgaben(save.get('settings', {})) }.quality) === 'low' /* nur Niedrig zeichnet die Szene direkt auf die Leinwand; sonst glättet gfx/post.js, und vierfache Punkte in voller Bildschirmauflösung kosten nur Zeit */, powerPreference: 'high-performance', preserveDrawingBuffer: q.has('test') }); } catch (e) { return Lader.ohneGrafik(e.message); }
  renderer.debug.checkShaderErrors = q.has('test'); /* die Fehlersuche fragt den Treiber dreimal je Programm und wartet jedes Mal */ renderer.shadowMap.enabled = !Lader.knapp; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.1;
  const SET = { lang: getLang(), quality: 'medium', volume: .8, music: .5, sens: 1, invertY: false, units: 'kmh', fov: 60, blood: false, minimap: true, subtitles: true, sprechen: false };
  const settings = { ...SET, ...save.get('settings', {}), ...HANDY && vorgaben(save.get('settings', {})), set(k, v) { this[k] = v; const { set, ...rest } = this; save.set('settings', rest); if (k === 'lang') setLang(v); bus.emit('settings', { k, v }); } };
  if (q.get('q')) settings.quality = q.get('q');
  if (!['low', 'medium', 'high'].includes(settings.quality)) settings.quality = 'medium'; // früher gab es noch „Auto“, das war dasselbe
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
  window.E = ctx; const fallback = defaults(ctx); Object.assign(ctx, fallback); ctx.scene.add(ctx.camera); ctx.camera.position.set(0, 60, 120); ctx.programme = new Programme(ctx); ctx.lichter = new Lichter(ctx);

  // ---- Bildgröße: Fenster, Zoom, anderer Bildschirm. Mehrere Meldungen in einem Bild zählen einmal.
  const mass = HANDY ? new Bildmass(save.get('bildmass.handy', 1) / .85 /* beim nächsten Mal eine Stufe feiner versuchen */) : null; if (HANDY) einrichten(ctx);
  let gross = '', messen = false, naechst = 0; // naechst: siehe zuFrueh
  function size() { // Mittel und Hoch: Die Leinwand hat die Auflösung des Bildschirms, höchstens anderthalbfach (mehr sieht man auf Retina kaum, kostet aber bei jedem Bild) und höchstens 6 Mio. Punkte, wie fein die Szene darin gezeichnet wird, regelt gfx/post.js. Niedrig zeichnet direkt darauf, darum dort nur einfach
    messen = false; const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), d = devicePixelRatio || 1, p = ctx.quality ? Math.min(d, 1.5, Math.max(1.25, Math.sqrt(6e6 / w / h))) : (mass ? mass.punkte(d) : Math.min(d, 1)) * (settings.renderScale ?? 1), neu = `${w} ${h} ${p}`; if (neu === gross) return; gross = neu;
    renderer.setPixelRatio(p); renderer.setSize(w, h, false); renderer.bildHoehe = canvas.height; ctx.camera.aspect = w / h; ctx.camera.updateProjectionMatrix(); bus.emit('resize', { w, h });
  }
  const spaeter = () => { messen = true; };
  addEventListener('resize', spaeter); addEventListener('orientationchange', spaeter); bus.on('settings', ({ k }) => { if (k === 'quality' || k === 'renderScale') { size(); naechst = 0; } /* die Leinwand ist jetzt leer, das nächste Bild darf nicht ausfallen */ }); size();
  (function schirm() { const m = matchMedia(`(resolution: ${devicePixelRatio}dppx)`); m.addEventListener?.('change', () => { spaeter(); schirm(); }, { once: true }); })();

  // ---- Grafik verloren (Treiber neu gestartet, Rechner aufgewacht): Vieles liegt nur auf der Grafikkarte. Ort merken, Seite neu laden, dort weiter.
  let weg = false; const jetzt = () => Date.now();
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); if (weg) return; weg = true; const p = ctx.player, v = p?.vehicle; try { ctx.menu?.merke?.(); } catch { /* egal */ }
    const g = ctx.minigames?.active, b = g?.back; // im Minispiel sind Ort, Uhrzeit und Wetter geliehen: gemerkt wird, wohin man danach zurückkäme
    if (ctx.booted && ctx.playing && p?.pos) Lader.merk.set('weiter', JSON.stringify(b ? { x: b.x, y: b.y, z: b.z, h: b.h, hour: g.oldHour ?? ctx.sky?.hour, weather: g.oldWeather ?? ctx.sky?.weather } : { x: p.pos.x, y: p.pos.y, z: p.pos.z, h: v?.heading ?? p.heading, hour: ctx.sky?.hour, weather: ctx.sky?.weather, v: v?.type }));
    const oft = jetzt() - +(Lader.merk.get('grafik') ?? 0) < 90e3; Lader.merk.set('grafik', String(jetzt())); const neu = () => { location.reload(); return false; };
    Lader.meldung(oft ? { titel: 'Die Grafik setzt immer wieder aus', text: 'Meist hilft es, andere Fenster und Tabs zu schließen oder die Grafik in den Einstellungen auf „Niedrig“ zu stellen.', knoepfe: [['Neu laden', neu], ['Mit niedriger Grafik', () => { settings.set('quality', 'low'); return neu(); }]] } : { titel: 'Kurz den Faden verloren', text: 'Die Grafikkarte hat das Bild losgelassen. Die Stadt wird neu gedruckt, gleich geht es an derselben Stelle weiter.', knoepfe: [['Jetzt neu laden', neu]] });
    if (!oft) { const los = () => document.hidden ? document.addEventListener('visibilitychange', los, { once: true }) : neu(); canvas.addEventListener('webglcontextrestored', () => setTimeout(los, 600), { once: true }); setTimeout(los, 6000); }
  });

  // ---- Gamepad fällt mitten im Spiel aus (Akku, Kabel): anhalten und Bescheid sagen. Nur wenn man damit gerade gespielt hat
  addEventListener('gamepaddisconnected', () => { if (ctx.input.lastDevice !== 'gamepad') return; ctx.input.lastDevice = 'keyboard'; if (!ctx.booted || !ctx.playing) return; if (!ctx.paused) ctx.menu?.pause?.(); ctx.ui?.toast?.({ de: 'Gamepad ist weg. Weiter mit der Tastatur oder neu verbinden.' }, { icon: 'warnung', ms: 7000 }); });

  let bildFehler = 0;
  // ---- Systeme: Quelltexte alle zugleich holen, dann der Reihe nach aufbauen. Fällt eins aus, läuft der Rest mit der Notfall-Fassung weiter.
  const only = q.get('only')?.split(','), skip = [...q.get('skip')?.split(',') ?? [], ...Lader.knapp ? KNAPP : []], timing = ctx.timing = {}, failed = ctx.failed = [];
  const dran = SYSTEMS.filter((s) => !(only && !s.core && !only.includes(s.id) || skip.includes(s.id))), ganz = dran.reduce((a, s) => a + (s.last ?? 1), 0);
  const hole = async (s) => { try { return await s.load(); } catch (e) { if (!/fetch|import|load/i.test(e.message) || e instanceof SyntaxError) throw e; await warte(500); console.warn(`[system] ${s.id}, zweiter Versuch:`, e.message); const c = /preload CSS for (\S+)/.exec(e.message)?.[1], u = /https?:\S+/.exec(e.message)?.[0]; if (c) document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: c + '?neu=1' })); return u && !c && s.id !== 'menu' ? import(/* @vite-ignore */ u + (u.includes('?') ? '&' : '?') + 'neu=1').catch(() => s.load()) : s.load(); } };
  // Die Anzeige steht nie still: In langen Schritten kriecht sie ihrem Ende entgegen, ohne es zu erreichen. Der Aufbau füllt sie bis BAU, das Übersetzen vor dem ersten Bild den Rest; das letzte Türchen geht erst auf, wenn das Menü da ist.
  const BAU = .86; let kriech = null; const uhr = setInterval(() => { if (ctx.booted) return clearInterval(uhr); if (!kriech || Lader.bereit) return; const { von, um, t, sek } = kriech; Lader.bau = von + um * .92 * (1 - Math.exp(-(performance.now() - t) / sek)); Lader.zeig(); }, 120);
  const quellen = new Map(dran.map((s) => { const p = hole(s); p.catch(nix); return [s, p]; })); let getan = 0, lichtDa = false;
  // Vorarbeit: vorab(ctx) läuft, sobald die Quelle da ist, lange vor init. Dort gehören Bilder und Worker hin, auf die init sonst warten müsste. await ctx.nach('world') wartet auf den Aufbau eines anderen Systems.
  const steht = {}; ctx.nach = (id) => { const e = steht[id] ??= {}; return e.p ??= new Promise((r) => { e.da = r; }); };
  for (const s of dran) quellen.get(s).then((m) => m.default.vorab?.(ctx)).catch((e) => console.warn(`[system] ${s.id}, Vorarbeit`, e));
  /** gibt auf, wenn ein Aufbau 60 s lang nichts tut und auch keine Daten mehr kommen; Kernsysteme bekommen Zeit ohne Ende */
  const hoechstens = (p, s) => s.core ? p : new Promise((ok, no) => { const t0 = performance.now(), u = setInterval(() => { if (performance.now() - Math.max(t0, Lader.zuletzt ?? 0) > (q.has('test') ? 120e3 : 60e3)) { clearInterval(u); no(new Error('antwortet nicht')); } }, 1000); Promise.resolve(p).then((r) => { clearInterval(u); ok(r); }, (e) => { clearInterval(u); no(e); }); });
  for (const s of dran) {
    const a = performance.now(), teil = s.last ?? 1; Lader.schritt(getan / ganz * BAU, s.text); kriech = { von: getan / ganz * BAU, um: teil / ganz * BAU, t: a, sek: teil * 700 }; let m = null;
    try { m = (await quellen.get(s)).default; if (m.stub) m = null; else { const d = fallback[s.id] ?? {}; for (const k of Object.keys(d)) if (!(k in m)) m[k] = d[k]; ctx[s.id] = m; await hoechstens(m.init?.(ctx), s); ctx.systems.push(m); } }
    catch (e) { failed.push(s.id); console.error(`[system] ${s.id}`, e); if (fallback[s.id]) ctx[s.id] = fallback[s.id]; else if (m && ctx[s.id] === m) delete ctx[s.id]; }
    ctx.nach(s.id); steht[s.id].da(); getan += teil; timing[s.id] = Math.round(performance.now() - a); Lader.schritt(getan / ganz * BAU); bus.emit('boot', getan / ganz); if (s.id === 'vehicles') lichtDa = true; /* das war das letzte System mit eigenen Lichtern: ab hier stehen die Programme fest */ if (lichtDa) ctx.programme.sichtbar(); if (performance.now() - a > 60) await atem();
  }
  kriech = { von: BAU, um: .94 - BAU, t: performance.now(), sek: 1500 }; ctx.lichter.fest(); ctx.programme.vor(); zeichne(0); ctx.programme.nach(); // leeres erstes Bild: stößt auch die Schattenprogramme an, das Übersetzen läuft neben allem, was jetzt noch kommt
  // Was fürs erste Bild niemand braucht (Boote, Flugzeuge, weit weg vom Markt), kommt danach Stück für Stück. Startet vorher ein Minispiel, wartet es hinter seiner Blende auf ctx.nachgeholt() (alles am Stück stand 330 ms). Mit ?test wie bisher sofort.
  let eilt = null; const rest = [], stueck = () => { try { rest.shift()(); } catch (e) { console.error('[start] später', e); } }; ctx.spaeter = (f) => { if (q.has('test') && !q.has('spaeter')) f(); else rest.push(f); }; ctx.nachgeholt = () => { if (!ctx.booted) while (rest.length) stueck(); return rest.length ? new Promise((r) => { eilt = r; }) : Promise.resolve(); };
  bus.emit('ready'); ctx.programme.vorrat();
  if (q.has('auto') || !ctx.menu?.open) { // Teststart ohne Menü: ?auto&x=&z=&h=&hour=&weather=&game=
    ctx.play(); const f = (k, d) => q.has(k) ? +q.get(k) : d;
    if (q.has('x')) ctx.player?.teleport?.(f('x', 0), f('z', 0), f('h', 0)); if (q.has('hour')) ctx.sky.setHour(f('hour', 14)); if (q.has('weather')) ctx.sky.setWeather(q.get('weather'));
    if (q.has('game')) ctx.minigames?.start?.(q.get('game'));
  }

  // ---- Hauptschleife
  let last = performance.now(), bilder = 0; const patzer = new Map();
  function call(s, fn, dt) {
    const k = s.id + '.' + fn;
    try { s[fn](dt, ctx); const n = patzer.get(k); if (n) patzer.set(k, n - 1); }
    catch (e) { const n = (patzer.get(k) ?? 0) + 2; patzer.set(k, n); if (n < 8) console.error(`[system] ${k}`, e); if (n > 600 && !KERN.has(s.id)) { console.error(`[system] ${k} abgeschaltet`); s[fn] = nix; } }
  }
  const KERN = new Set(SYSTEMS.filter((s) => s.core).map((s) => s.id)); // die braucht man zum Spielen, sie werden nie abgeschaltet
  function zeichne(real) {
    if (ctx.render) try { ctx.render(real); if (bildFehler) bildFehler--; return; } catch (e) { if (++bildFehler < 4) console.error('[bild]', e); if (bildFehler > 30) { console.error('[bild] Nachbearbeitung abgeschaltet'); ctx.render = null; } renderer.setRenderTarget(null); }
    try { renderer.render(ctx.scene, ctx.camera); } catch (e) { if (++bildFehler < 8) console.error('[bild]', e); }
  }
  // Weniger Arbeit, wo man nichts davon sieht: Bildschirme über 60 Hz bekommen 60 Bilder/s (im Mittel genau, dafür die Uhr naechst). Angehalten (Pausenmenü, Handy oder Aushang am Steuer) steht die Welt still, da reichen SPARSAM je Sekunde, solange niemand die Kamera bewegt.
  // Der Browser zeigt so lange das letzte Bild weiter. Menü und Tasten laufen in jedem Bild. Ist der Tab verdeckt, ruft er frame gar nicht auf (und das Menü hält das Spiel an).
  const TAKT = 1000 / 60, HALB = 1000 / 30, SPARSAM = 5; let hz = TAKT, roh = 0, gemalt = 0, gezeichnet = true, blick = 0, flaeche = '';
  function zuFrueh(now) {
    const d = now - roh; roh = now; if (d > 2 && d < 40) hz += (d - hz) * .05; ctx.time.soll = ctx.settings.strom && ctx.booted ? 30 : 60;
    if (ctx.time.soll === 30) { if (now < naechst - hz * .55) return true; naechst = now + HALB; ctx.time.lang = (Math.max(HALB, hz) + hz * .7) / 1000; return false; } // Strom sparen: immer gleich viele Takte des Bildschirms auslassen (jeden zweiten bei 60 Hz, drei von vier bei 120), so bleibt der Abstand gleichmäßig
    if (hz > 12.5) { naechst = 0; ctx.time.lang = .0205; return false; } ctx.time.lang = (TAKT + hz + 2) / 1000; /* ab hier gilt ein Bild als verspätet (gfx/post.js): Bei 90 oder 144 Hz wechseln sich kurze und lange Abstände ab */ if (now < naechst - 1) return true; naechst = Math.max(naechst + TAKT, now); return false;
  }
  function ruht(now) {
    const c = ctx.camera, p = c.position, q = c.quaternion, b = p.x + p.y * 3 + p.z * 7 + q.x * 11 + q.y * 13 + q.z * 17 + q.w * 19 + c.fov, f = gross + ctx.quality, gleich = Math.abs(b - blick) < 1e-4 && f === flaeche; blick = b; flaeche = f;
    if (gleich && ctx.booted && ctx.paused && (ctx.menu?.open || !ctx.zusammen?.leute?.size) /* Mitspieler fahren weiter, auch wenn hier das Handy auf ist */ && now - gemalt < 1000 / SPARSAM) return true; gemalt = now; return false;
  }
  function frame(now) {
    requestAnimationFrame(frame); if (weg) { last = now; return; } if (zuFrueh(now)) return; if (messen) size(); const an = performance.now();
    if (mass) { if (ctx.quality || !ctx.booted || !ctx.playing || ctx.paused || now - los < 10e3 || now - last > 1000) mass.leer(); else if (mass.bild((now - last) / 1000, ctx.time.soll)) { save.set('bildmass.handy', mass.k); size(); } }
    const real = Math.min(.1, Math.max(0, now - last) / 1000); last = now; if (gezeichnet) ctx.programme.anfang(); /* gehört zu vor() und nach() */ ctx.input.update(real);
    const dt = ctx.paused ? 0 : Math.min(.05, real) * ctx.time.scale; ctx.time.dt = dt; ctx.time.now += dt; ctx.time.real = real; ctx.time.frame++;
    for (const s of ctx.systems) { if (dt && s.update) call(s, 'update', dt); if (s.frame) call(s, 'frame', real); }
    for (const s of ctx.systems) if (s.late) call(s, 'late', dt); // Kamera, Himmel: nach allen Bewegungen
    if (gezeichnet = !ruht(now)) { ctx.lichter.bild(); ctx.programme.vor(); zeichne(real); ctx.programme.nach(); } ctx.time.cpu = performance.now() - an; bilder++; erstes ??= now; if (rest.length && ctx.booted) nachholen();
    if (!ctx.booted && tor(now, an)) { ctx.booted = true; timing.bild = Math.round(now - erstes); Lader.fertig(q.has('test')); danach().catch((e) => console.warn('[start] nachladen', e)); warte(1500).then(() => ctx.programme.vorrat()); /* was seitdem dazukam */ }
  }
  // ---- Das Tor: Unter dem Ladebild laufen schon Bilder, bis im Umkreis von NAH m um den Start alles gebaut (nahOffen, startet), übersetzt (gfx/programme.js) und der Stadtplan gemalt ist. Ein System, das dafür noch arbeitet, hält das Tor mit startet = true zu.
  // Wie lange das dauert, hängt am Rechner: warm eine Sekunde, mit leerem Programmspeicher und belegter Grafikkarte 20 bis 30. Geht es voran, wird gewartet, höchstens LAENGSTENS. Steht alles STILL ms lang, geht es so los. Ein Wecker, der stur nach 12 s klingelt, ließ das Rathaus ohne Wände stehen.
  const VORRAT = 1800 /* so lange wartet das Ladebild höchstens auf Grafikprogramme, die erst nach dem Losfahren gebraucht werden */, NAH = 150, STILL = 8e3, LAENGSTENS = 40e3, TROST = ['Farben werden angerührt', 'Fenster werden geputzt', 'Laternen werden angezündet', 'Der Stadtplan trocknet noch', 'Die Schwalbe wird angetreten', 'Gleich geht es los'];
  let ruhig = 0, fertigSeit = null, los = 0, zeichen = '', voran = { t: 0, bild: 0 }, trost = -1; bus.on('play', () => { los = performance.now(); });
  /** fehlt auf der kleinen Karte noch ein Blatt? Dauern die Bilder lang, wird hier weitergemalt, sonst käme sie je Bild nur ein paar Millisekunden dran */
  function karteOffen(an) { const K = ctx.ui?.kacheln; if (!K?.k) return false; for (let n = 0; n < 8 && (K.arbeit || K.q.length) && performance.now() - an < (n ? 30 : 60); n++) K.tick(); return !K.k.size || [...K.k.values()].some((k) => !k.c); }
  function tor(now, an) {
    const P = ctx.programme, zeit = now - erstes, karte = karteOffen(an), offen = [karte && 'karte', ctx.landmarks?.nahOffen?.() && 'landmarks', ...ctx.systems.map((s) => s.startet && s.id)].filter(Boolean); ruhig = performance.now() - an < 40 ? ruhig + 1 : 0;
    const orte = [ctx.camera.position, ctx.player?.pos, save.get('stand')].filter((p) => Number.isFinite(p?.x) && Number.isFinite(p.z)), rund = P.wartend < 6 ? P.umkreis(orte, NAH) : 1; if (P.wartend || rund) offen.push('programme'); /* erst was im Bild ist, dann was hinter der Kamera steht */ for (const n of offen) (timing.tor ??= {})[n] = Math.round(zeit); // wer hielt wie lange auf? (E.timing.tor)
    const jetzt = [offen, P.zahl.eilig + P.zahl.vorrat, P.kenne.size, P.offen.length, P.reihe.length, ctx.landmarks?.voran, ctx.ui?.kacheln?.q?.length, ctx.buildings?.stats?.jobs, ctx.buildings?.sq?.length, ctx.roads?.offen?.size, ctx.weihnachtsstadt?.fertige].join(); if (jetzt !== zeichen) { zeichen = jetzt; voran = { t: now, bild: bilder }; Lader.zuletzt = performance.now(); }
    const n = Math.floor((zeit - 3e3) / 4e3); if (n > trost) { if (trost < 0) kriech = { von: Lader.bau, um: .99 - Lader.bau, t: performance.now(), sek: 15e3 }; trost = n; Lader.text = TROST[n % TROST.length]; }
    if (bilder < 3) return false; if (!offen.length && !(P.rueckstand && zeit < VORRAT)) { fertigSeit ??= now; if (ruhig > 3 || now - fertigSeit > 1500) return true; } // erst wenn vier Bilder nacheinander leicht waren (auf langsamen Rechnern nach 1,5 s trotzdem)
    if (zeit < LAENGSTENS && !(zeit > 12e3 && now - voran.t > STILL && bilder - voran.bild > 5)) return false; timing.unfertig = offen.join(); console.warn('[start] öffnet, obwohl noch etwas fehlt:', timing.unfertig, P.wartend); return true;
  }
  /** Aufgeschobenes: im Menü zügig (was vom Zeitkonto übrig ist), im Spiel ein Stück alle paar Bilder und nur, wenn das Zeitkonto fürs Nachladen es hergibt. In den ersten zehn Sekunden nach dem Losgehen lädt ohnehin viel, da halb so oft */
  function nachholen() {
    if (eilt) { const t = performance.now(); do stueck(); while (rest.length && performance.now() - t < 10); if (!rest.length) { eilt(); eilt = null; } return; }
    if (takt.frei(ctx)) { const ms = takt.zeit(ctx, 'spaeter', 4), t = performance.now(); if (ms) { do stueck(); while (rest.length && performance.now() - t < ms); takt.nimm(ctx, performance.now() - t); } return; }
    if (bilder % ((performance.now() - los < 10e3 ? 10 : 5) >> (ctx.time.soll === 30)) === 0) faellig = true; if (!faellig || !takt.darf(ctx, 'spaeter', 3)) return; faellig = false; /* wer dran ist, fragt in jedem Bild, sonst verliert er seinen Platz in der Schlange und kommt nie dran */ const t = performance.now(); stueck(); takt.nimm(ctx, performance.now() - t);
  }
  let erstes = null, faellig = false; // Zeit des ersten Bildes
  document.addEventListener('visibilitychange', () => { last = performance.now(); }); // zurück im Tab: kein Zeitsprung
  requestAnimationFrame(frame); if (document.hidden) warte(1500).then(() => { if (!bilder) Lader.fertig(); }); // im Hintergrund geladen: es gibt noch keine Bilder

  // ---- Nach dem ersten Bild
  async function danach() {
    const w = JSON.parse(Lader.merk.get('weiter') ?? 'null'); Lader.merk.set('weiter', null);
    const hin = async () => { if (w.hour != null) ctx.sky?.setHour?.(w.hour); if (w.weather) ctx.sky?.setWeather?.(w.weather); await ctx.world.loadAround?.(w.x, w.z, 500); ctx.player.teleport(w.x, w.z, w.h, w.y); if (/schwalbe|moped/.test(w.v ?? '')) { const v = ctx.schwalbe?.hol?.(w.x, w.z, w.h, w.y); if (v) ctx.player.enter(v); } };
    if (w && ctx.menu?.open && ctx.menu.begin) { ctx.menu.modus = 'frei'; await ctx.menu.begin(hin); } else if (w) await hin(); // nach verlorener Grafik an derselben Stelle weiter
    const f = [...new Set(Lader.fehlt)]; if (f.some((n) => /terrain|roads|water\.json/.test(n))) Lader.meldung({ titel: 'Der Stadtplan ist unvollständig', text: 'Ein Teil der Stadt ist unterwegs verloren gegangen, auch beim zweiten Versuch. Neu laden hilft meistens.', klein: f.join(', '), knoepfe: [['Neu laden', () => { location.reload(); return false; }], ['Trotzdem weiter', nix]] });
    else if (f.length) ctx.ui.toast({ de: 'Ein paar Kleinigkeiten sind unterwegs verloren gegangen. Einmal neu laden holt sie zurück.' });
    if (Lader.plan) { await warte(2500); Lader.spaeter?.(); await schaerfen(); }
  }
  // Nachgeladenes kommt nicht an: Meist ist inzwischen eine neue Fassung erschienen, und die alten Dateinamen gibt es nicht mehr.
  let gefragt = -1e9; addEventListener('vite:preloadError', async () => {
    if (!ctx.booted || performance.now() - gefragt < 20e3) return; gefragt = performance.now(); let alt = false;
    try { const ich = document.querySelector('script[type=module][src]')?.getAttribute('src'), r = await fetch(document.baseURI.split(/[?#]/)[0], { cache: 'no-store' }); alt = r.ok && !!ich && !(await r.text()).includes(ich); } catch { return ctx.ui?.toast({ de: 'Das Internet macht gerade Pause. Dieser Teil der Stadt braucht es, versuch es gleich noch mal.' }); }
    document.exitPointerLock?.(); Lader.meldung({ titel: alt ? 'Elbside wurde neu gedruckt' : 'Da fehlt eine Seite', text: alt ? 'Seit du hier bist, ist eine neue Fassung erschienen. Dieser Teil passt nicht mehr zu deiner. Einmal neu laden, dein Spielstand bleibt.' : 'Ein Teil des Spiels ist unterwegs verloren gegangen. Neu laden hilft meistens, dein Spielstand bleibt.', knoepfe: [['Neu laden', () => { location.reload(); return false; }], ['Später', nix]] });
  });
  /** Die gebaute Fassung startet mit halb so feinen Luftbildern (Plan in vite.config.js). Hier kommen die vollen, erst die Altstadt, dann das Umland, in Streifen und nie in den ersten Sekunden nach dem Losfahren. */
  async function schaerfen() {
    const u = ctx.terrain?.u, G = renderer.capabilities.maxTextureSize; if (!u || HANDY && ctx.quality < 2 /* 10 MB, und ohne BC1 käme davon nur die halbe Größe an, also dasselbe wie das Startbild (terrain-bild.js) */) return;
    for (const [n, k, b] of [['data/ortho_center.webp', 'uMitte', 4096], ['data/ortho.webp', 'uOrtho', 5120]]) {
      if (!Lader.plan.fassung[n] || !u[k]?.value || b > G || ctx.quality === 0 && k === 'uOrtho') continue; const r = await fetch(new URL(n, document.baseURI), { priority: 'low' }); if (!r.ok) continue;
      const pack = await r.blob(), jung = () => ctx.playing && performance.now() - los < 9e3; while (weg || document.hidden || jung()) await warte(500);
      const bild = await createImageBitmap(pack, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), alt = u[k].value, neu = await hoch(ctx, bild, alt); bild.close(); if (weg) return; u[k].value = neu; alt.dispose(); await warte(400);
    }
  }
}
/** kurz Luft holen, damit das Ladebild sich bewegt; im Hintergrund-Tab ohne die Bremse von setTimeout */
function atem() { return globalThis.scheduler?.yield ? scheduler.yield() : new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); }); }
