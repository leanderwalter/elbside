// Alles, was eine Mission auf den Bildschirm druckt und spricht: Titel, Auftrag, Uhr, „Bolles Puls“, Gutschriften, Staffelbalken, Lernkarten, Halt, Sprechzeile, Wiederholung, Zeugnis.
// Vorgabe: docs/MISSION.md, Abschnitt 11 E. Aussehen in mission-anzeige.css (Klassen „ma-“, Farben und Schriften aus ui.css).
//
// const M = anzeige(s, { rollen })       s = Szene aus story-szene.js; rollen = { kranz: { name, ton, tempo, … }, … } ergänzt FIGUREN. Räumt sich mit der Szene selbst weg.
// M.titel({ titel, unter, ms })          Titelwort knallt ins laufende Bild -> Promise (nach ms)
// M.auftrag(text | null, { neben })      Zielzeile oben links, neben = kleine zweite Zeile. Setzt jemand ui.objective, hat das Vorrang
// M.zwischen(text | null, { neben })     drängt sich vor den Auftrag („Hol Käthe ab.“), null = der alte steht wieder da
// M.uhr(sek | null, { ziel = 600, ende = 780 })   Sekunden seit 9:00:00; je Bild erlaubt. In der letzten Minute vor ende zählt sie sichtbar herunter
// M.puls({ puls, stufe, art, ziel } | null)   Armbanduhr mit Herzkurve; je Bild erlaubt
// M.stueck(wort, punkte)                 Gutschrift neben der Pulsuhr; dasselbe Wort kurz hintereinander zählt zusammen
// M.griff({ anteil, spalt, gut, daneben? } | null, { text })   Balken für den Staffellauf; je Bild erlaubt. Ohne text steht dort, was zu tun ist („Näher ran!“)
// M.karten([{ nr, jahr, da }])           fünf Lernkarten, da = gesammelt
// M.halt(name)                           „Halt: Klosterstraße“, 2 s
// M.sag(zeile) -> Promise<bool>          { wer, text, rang = 2, art = 'da', ms, pos, tun, gilt, sofort, kette, pause }   true = gesprochen (mit Kette: die ganze Kette ist durch), false = verworfen
//    Der ganze Satz steht sofort da und bleibt mindestens bis zum Lesen (lesezeit.js); ms verlängert nur. In der Fahrt lässt Rang 2 und 3 Luft (STILL, NEBEN), Rang 1 kommt immer. geduld = Sekunden, die eine Zeile höchstens wartet.
//    sofort = drängt sich vor und lässt den Rest der laufenden Kette weg; der Satz, der gerade steht, bleibt noch, bis er zu lesen war. Ein neues sofort ersetzt ein wartendes.
//    pause = Sekunden Stille vor dieser Zeile. In Filmen (Kinobalken an) gilt ohne Angabe Rang 1, Leertaste, E oder Tippen blättert weiter; endet der Film, enden seine Zeilen.
// M.schweig(an) · M.redet · M.leer()     M.schweig gilt nicht für Filmzeilen; leer() bricht alles Gesprochene ab und vergisst, was wartet
// M.wahl(texte, { frage, wer }) -> Nr    Antworten als flacher Streifen über dem unteren Balken, damit das Gesicht frei bleibt
// M.nochmal({ grund, halt, mal, ohneUhr }) -> 'halt' | 'vorn' | 'ohneUhr' | 'stadt'      halt = Name oder Kennung des letzten Halts, ohneUhr = „Ohne Uhr fahren“ steht zuerst (sonst ab mal = 2)
// M.zeugnis(z) -> 'nochmal' | 'stadt'    z = Zeugnis aus missionen.js
import './mission-anzeige.css';
import { t } from '../core/i18n.js';
import { FIGUREN, figur } from '../story/story-figuren.js';
import { icon, seal } from './icons.js';
import { PRAEMIE } from '../story/jobs-lohn.js';
import { lesezeit, lesezeitKnapp } from './lesezeit.js';
import { Bubble } from '../life/people-bubble.js';

const el = (html) => { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const klemm = (v, a, b) => v < a ? a : v > b ? b : v, still = () => {}, zwei = (n) => String(n).padStart(2, '0');
const zeit = (sek) => { const n = Math.max(0, Math.floor(sek)); return `${9 + Math.floor(n / 3600)}:${zwei(Math.floor(n / 60) % 60)}:${zwei(n % 60)}`; };
/** zieht einen Kasten auf die Breite seines umbrochenen Textes zusammen */
const schmal = (e) => { e.style.width = ''; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect().width, c = getComputedStyle(e); if (b) e.style.width = ((b + 1.5 + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight)) / parseFloat(c.fontSize)).toFixed(2) + 'em'; };
/** ms, nach denen auch ein drängender Satz den laufenden ablösen darf: höchstens 16 Zeichen je Sekunde */
const gelesen = (text) => Math.max(900, text.length * 63);
const wenigBewegung = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Besetzung und Bilder ---------------------------------------------------------------------------------------
const ROLLEN = {
  kranz: { name: 'Kranz', outfit: 'polizei', female: true, seed: 77, age: 26, height: 1.7, ton: 1.24, tempo: 1.2 }, kalle: { name: 'Kalle', outfit: 'arbeiter', seed: 88, ton: .62, tempo: .7 },
  hausmeister: { name: 'Hausmeister', outfit: 'arbeiter', seed: 58, age: 61, ton: .8, tempo: .85 }, gast: { name: 'Stadtgast', outfit: 'tourist', seed: 140 },
  uhr: { name: 'Bolles Uhr', seed: 5, ton: 1.6, tempo: 1.4 }, durchsage: { name: 'Durchsage', seed: 9, ton: 1.35, tempo: .9 },
};
// Kopfbedeckungen über dem Kopf aus story-karten.js (viewBox 0 0 100 114)
const HUT = {
  kranz: '<path d="M25 33h50l-3-13q-22-13-44 0z" fill="#24406b"/><path d="M23 33h54l-5 7H28z" fill="#14110f"/><circle cx="50" cy="23" r="4" fill="#d9a441"/>',
  kalle: '<path d="M22 35c0-20 14-27 28-27s28 7 28 27z" fill="#d9a441"/><path d="M44 8h12v20H44z" fill="#f3ead6"/><path d="M16 35h68l-3 7H19z" fill="#14110f"/>',
  hausmeister: '<path d="M24 32c2-14 14-19 28-18s24 6 25 17z" fill="#4c4238"/><path d="M22 31c14-5 38-5 58 1l-6 7c-14-5-34-5-49-1z" fill="#14110f"/>',
  gast: '<path d="M30 30c0-13 8-18 20-18s20 5 20 18z" fill="#f3ead6"/><path d="M14 33q36-13 72 0-36 9-72 0z" fill="#e7dabd"/><path d="M30 27h40v4H30z" fill="#b5392b" stroke="none"/>',
};
const RAHMEN = (inhalt, grund = '#d9a441') => `<svg viewBox="0 0 100 114" stroke="#14110f" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"><path d="M0 0h100v114H0z" fill="${grund}" stroke="none"/>${inhalt}</svg>`;
const BILD = {
  uhr: RAHMEN('<path d="M34 0h32l5 30H29zM34 114h32l5-30H29z" fill="#4c4238"/><path d="M41 6h18M40 14h20M41 108h18M40 100h20" stroke="#f3ead6" stroke-width="2" fill="none"/><path d="M22 28h56q6 0 6 6v46q0 6-6 6H22q-6 0-6-6V34q0-6 6-6z" fill="#14110f"/><path d="M27 36h46v42H27z" fill="#0f2f2e" stroke="#d9a441"/><path d="M84 50h7v14h-7z" fill="#d9a441"/><path d="M29 60h10l4-7 6 17 7-28 5 18h12" fill="none" stroke="#f3ead6" stroke-width="4"/>'),
  durchsage: RAHMEN('<path d="M20 44h18l30-22v70L38 70H20z" fill="#f3ead6"/><path d="M20 44h18v26H20z" fill="#b5392b"/><path d="M76 42q10 15 0 30M84 32q18 25 0 50" fill="none" stroke-width="5"/><path d="M26 70h12l5 26H31z" fill="#14110f"/><path d="M50 40v34M58 34v46" fill="none" stroke-width="2"/>', '#cfbf9b'),
};
// woher die Stimme kommt, wenn sie nicht daneben steht
const WEG = {
  megafon: ['Megafon', '<svg viewBox="0 0 32 32"><path d="M3 12h7L24 4v24l-14-8H3z"/><path d="M6 20h6l2 9H9zM27 11q4 5 0 10l-2-2V13z"/></svg>'],
  funk: ['Funk', '<svg viewBox="0 0 32 32"><path d="M19 10V1h3v9h2v21H8V10z"/><path class="r" stroke-width="2" d="M12 14h8M12 18h8M12 25h3M18 25h2"/></svg>'],
  telefon: ['Telefon', '<svg viewBox="0 0 32 32"><path d="M9 1h14q2 0 2 2v26q0 2-2 2H9q-2 0-2-2V3q0-2 2-2z"/><path class="k" d="M10 5h12v18H10z"/><circle class="k" cx="16" cy="27" r="1.600"/></svg>'],
  durchsage: null, uhr: null,
};
const HALTE = { start: 'Schlossplatz', kloster: 'Klosterstraße', wende: 'Mauerstraße', stern: 'Sternstraße', linden: 'Lindenfeld' };

// --- Pulsuhr ----------------------------------------------------------------------------------------------------
const WORT = ['sitzt', 'läuft', 'fährt', 'Blaulicht', 'schwitzt', 'braucht Hilfe'];
const SCHLAG = 'h13l3-3 3 3h4l2 4 5-19 5 24 4-9h5q5-8 9 0h7', TAKT = 60; // ein Herzschlag, 60 Einheiten breit
const EKG = `<svg viewBox="0 0 ${TAKT * 5} 32" preserveAspectRatio="none" aria-hidden="true"><path d="M0 21${SCHLAG.repeat(5)}"/></svg>`;
const ARMBAND = `<svg class="ma-band" viewBox="0 0 220 84" aria-hidden="true"><path d="M2 20l58-6v56L2 64l5-22z" class="leder"/><path d="M218 20l-58-6v56l58-6-5-22z" class="leder"/><path d="M8 24l50-5M9 60l50 5M212 24l-50-5M211 60l-50 5" class="naht"/><path d="M165 33h7q3 0 3 3v12q0 3-3 3h-7z" class="krone"/><path d="M62 2h96q9 0 9 9v62q0 9-9 9H62q-9 0-9-9V11q0-9 9-9z" class="fassung"/><path d="M65 9h90q5 0 5 5v56q0 5-5 5H65q-5 0-5-5V14q0-5 5-5z" class="glas"/></svg>`;
const KERBE = '<svg viewBox="0 0 12 22" aria-hidden="true"><path d="M1 1h10L7.500 13 6 21 4.500 13z"/></svg>';
const HAND = '<svg viewBox="0 0 60 32" aria-hidden="true"><path class="aermel" d="M0 5h19v22H0z"/><path class="knopfe" d="M14 5v22"/><path class="haut" d="M19 8h12c5-6 11-7 13-5 1.500 2-1.500 4-4 6h14c5 0 5 5 0 5 3.500.5 3.500 5 0 5 2 1 1.500 4.500-2 4.500.5 2-1 3.500-4 3.500H31c-4 0-7-1-12-2z"/><path class="linie" d="M42 14h11M42 19h11M42 23.500h8"/></svg>';

// --- Zeugnis ----------------------------------------------------------------------------------------------------
const FACH = { betragen: 'Betragen', fleiss: 'Fleiß', ordnung: 'Ordnung', mitarbeit: 'Mitarbeit' };
const SATZ = {
  betragen: ['Alle stehen noch.', 'Alle stehen wieder.', 'Die Stadt hat uns gesehen. Aus der Nähe.'], ordnung: ['Der Dutt sitzt.', 'Der Dutt saß.', 'Welcher Dutt?'],
  mitarbeit: ['Weiß jetzt mehr als der Schwan.', 'Hat zugehört, zwischendurch.', 'Hat gelenkt. Ist auch was.'],
};
const ZAHL = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
/** Vorsprung vor der wirklichen Prüfung um 10:10 in Worten */
function vorsprung(uhr) { const m = Math.max(0, Math.round((4200 - uhr) / 60)), n = m - 60; return m < 60 ? `${m} Minuten` : 'eine Stunde' + (n ? ` und ${ZAHL[n] ?? n} ${n === 1 ? 'Minute' : 'Minuten'}` : ''); }
function satz(fach, note, z) {
  if (fach === 'fleiss' && z.geblaettert) return 'Hat vorgeblättert. Kenn ich.'; if (fach !== 'fleiss') return SATZ[fach][note <= 1 ? 0 : note <= 3 ? 1 : 2]; const v = vorsprung(z.uhr ?? 600);
  return z.frei || note === 4 ? 'Fleiß ist auch, wenn man ankommt.' : note >= 5 ? `Zu spät, aber ${v} zu früh.` : `${v[0].toUpperCase()}${v.slice(1)} zu früh.`;
}
const komma = (n) => String(Math.round(n * 100) / 100).replace('.', ',');

export function anzeige(s, { rollen = {} } = {}) {
  const { ctx } = s, { ui, audio, input } = ctx, hud = ui.root.querySelector('.els-hud'), rechtsAlt = hud.querySelector('.els-rechts'), html = document.documentElement;
  const ton = (n, vol = .6, o) => { if (!s.auto) try { return audio.play(n, { vol, ...o }); } catch { /* stumm */ } };
  // Drei Teile: links und rechts hängen im HUD (und verschwinden mit ihm), Rede und Schlagzeilen liegen darüber, damit sie auch im Film stehen
  const links = el('<div class="ma-links"><div class="ma-auftrag papier" hidden role="status"><b></b><span class="neben" hidden></span></div><div class="ma-karten" hidden></div></div>');
  const rechts = el(`<div class="ma-rechts"><div class="ma-uhr platte ziffern" hidden>${icon('uhr')}<b></b><span class="ma-soll"><i class="kapital">Prüfung</i><em></em></span></div>
    <div class="ma-puls" hidden><div class="ma-stuecke"></div><div class="ma-watch">${ARMBAND}<span class="ma-gravur l">Bolles</span><span class="ma-gravur r">Puls</span><div class="ma-glas"><div class="ma-ekg">${EKG}</div><i class="ma-herz">${icon('herz')}</i><b class="ziffern"></b></div></div>
    <div class="ma-holz platte"><span class="ma-kerben">${KERBE.repeat(5)}</span><b></b><span class="ma-soll"></span></div></div></div>`);
  const lage = el(`<div class="ma"><div class="ma-griff" hidden><b></b><small>Bleib neben Bolle, 30 bis 60 km/h</small><div class="bahn"><i class="zone"></i><span class="hand du">${HAND}</span><span class="hand er">${HAND}</span></div><div class="fuell"><i></i></div></div>
    <div class="ma-halt" hidden>${icon('flagge')}<span></span></div>
    <div class="ma-rede" aria-live="polite"><div class="ma-kopf"></div><div class="ma-wort"><div class="ma-name"><span></span><i></i></div><div class="ma-text"></div></div></div></div>`);
  links.querySelector('.ma-auftrag').prepend(el(seal('moped')));
  hud.append(links); rechtsAlt.insertBefore(rechts, rechtsAlt.querySelector('.els-toasts')); ui.root.insertBefore(lage, ui.e?.blende ?? null); html.classList.add('ma-an');
  const $ = (w, q) => w.querySelector(q), A = $(links, '.ma-auftrag'), U = $(rechts, '.ma-uhr'), P = $(rechts, '.ma-puls'), G = $(lage, '.ma-griff'), R = $(lage, '.ma-rede'), H = $(lage, '.ma-halt'), KA = $(links, '.ma-karten');
  const e = { ab: $(A, 'b'), an: $(A, '.neben'), ub: $(U, 'b'), ue: $(U, 'em'), ui: $(U, '.ma-soll i'), pz: $(P, '.ma-glas b'), pe: $(P, '.ma-ekg svg'), ph: $(P, '.ma-herz'), pw: $(P, '.ma-holz b'), ps: $(P, '.ma-holz .ma-soll'), pk: [...P.querySelectorAll('.ma-kerben svg')], st: $(P, '.ma-stuecke'), gt: $(G, 'b'), ger: $(G, '.er'), gf: $(G, '.fuell i'), kopf: $(R, '.ma-kopf'), name: $(R, '.ma-name span'), weg: $(R, '.ma-name i'), text: $(R, '.ma-text') };
  const uhren = new Set(); let tot = false, letzt = performance.now(), jetzt = 0; // jetzt = echte Sekunden, steht in der Pause
  /** nach sek echter Spielzeit (steht in der Pause) */
  const nach = (sek, f) => { const u = { t: jetzt + sek, f }; uhren.add(u); return () => uhren.delete(u); };

  // --- Sprechzeile: Warteschlange nach Rang ---
  const GEDULD = [1e9, 1e9, 6, 2], STILL = [0, 0, 1.4, 3], NEBEN = [0, 0, 4.5, 9]; // Sekunden: so lange wartet eine Zeile, so lange ist es vor ihr still, so lange ist die letzte Nebensache her. Neben den wichtigen Sätzen also höchstens einer alle 7 bis 8 s
  const Q = []; let L = null, K = null, zuletzt = -99, nebenbei = -99, luft = 0, ruhe = false, warFilm = false, tipp = false, leer = 0; // L = laufende Zeile, K = laufende Kette
  const rollt = () => Math.abs(ctx.player.vehicle?.speed ?? 0) > 1, dran = (q) => q.film || s.auto || q.rang < 2 || q.sofort || jetzt - zuletzt >= STILL[q.rang] && jetzt - nebenbei >= NEBEN[q.rang];
  const film = () => !!s.karten?.kino, flach = (z) => [z, ...(z.kette ?? []).flatMap(flach)], gilt = (z) => { try { return z.gilt ? !!z.gilt() : true; } catch (x) { console.error('[mission] gilt', x); return false; } };
  const rolle = (id) => ({ ...(FIGUREN[id] ?? ROLLEN[id] ?? figur(id)), ...rollen[id] });
  const kopf = (id, d) => { if (BILD[id]) return BILD[id]; const b = s.karten.portrait(id, d); return HUT[id] ? b.replace('</svg>', HUT[id] + '</svg>') : b; };
  const ortVon = (z) => { const q = z.pos?.position ?? z.pos?.pos ?? z.pos; if (q) return q; if (z.wer === 'du' || z.wer === 'kaethe' || z.art && z.art !== 'da') return; const f = s.figuren?.get(z.wer); return f && !f.sitz && s.weit(f) < 45 ? f.pos : undefined; };
  /** Finger: Rede oben unter dem Auftrag (unten sitzen Stick, Tacho und Knöpfe), damit Straße und Fahrzeug frei bleiben */
  function platz() { if (film() || !ui.root.classList.contains('beruehrt')) { R.style.top = ''; return; } const o = [links, G].map((x) => x.getBoundingClientRect()).filter((q) => q.height), em = parseFloat(getComputedStyle(R).fontSize); R.style.top = Math.round(Math.max(em, ...o.map((q) => q.bottom)) + em * .95) + 'px'; }
  function beginne(z, rang, k) {
    const text = t(z.text), d = rolle(z.wer), art = z.art ?? (z.wer === 'uhr' ? 'uhr' : z.wer === 'durchsage' ? 'durchsage' : d.telefon ? 'telefon' : 'da'), fern = art !== 'da' && art !== 'uhr', ms = s.auto ? 60 : Math.max(z.ms ?? 0, k.film ? lesezeitKnapp(text) * 1.1 : rollt() ? lesezeitKnapp(text) : lesezeit(text)); if (!text.trim()) { try { z.tun?.(s); } catch (x) { console.error('[mission] tun', x); } return; } /* nie ein leerer Kasten */ if (s.sys.faehrt) s.sys.log?.(`  » ${z.wer}${art === 'da' ? '' : ' (' + art + ')'}: ${text}`);
    L = { z, k, ms, t: 0, rang, film: k.film, ton: null, brauch: Math.min(ms, gelesen(text)) }; leer = 0; s.karten.letzte = text; html.classList.add('ma-redet');
    R.dataset.art = art; R.classList.toggle('nurkopf', ctx.settings.subtitles === false && !!ctx.settings.sprechen && rang > 1); R.classList.toggle('kino', film());
    const bild = z.wer + '|' + art; if (R.bild !== bild) { R.bild = bild; e.kopf.innerHTML = kopf(z.wer, d); e.name.textContent = t(d.name); const w = WEG[art]; e.weg.innerHTML = w ? w[1] + `<span>${w[0]}</span>` : ''; e.weg.hidden = !w; if (R.classList.contains('an') && !wenigBewegung()) { const x = film() || !ui.root.classList.contains('beruehrt') ? '-50%' : '0'; /* am Finger sitzt die Rede links, nicht in der Mitte */ R.animate([{ transform: `translate(${x}, .35em)` }, { transform: `translate(${x}, 0)` }], { duration: 160, easing: 'ease-out' }); } }
    let i = 0; e.text.replaceChildren(...text.split(/(\s+)/).filter(Boolean).map((w) => { if (!w.trim()) return document.createTextNode(' '); const o = document.createElement('span'); o.textContent = w; o.className = /^krrk/i.test(w) ? 'w matt' : 'w'; o.style.setProperty('--k', i++ % 5 - 2); return o; })); // der ganze Satz auf einmal, die Wörter einzeln nur für das wackelnde Megafon
    if (art === 'megafon' && /krrk/i.test(text)) ton('static', .5); R.classList.add('an'); platz(); schmal(e.text); Bubble.tabu = $(R, '.ma-wort').getBoundingClientRect(); /* Passanten reden nicht unter dem Kasten weiter */
    if (!s.auto) L.ton = ton('blabla', .5, { pos: ortVon(z), silben: Math.round(text.length / 3.4), ton: d.ton, tempo: d.tempo, seed: d.seed, telefon: fern, frage: text.endsWith('?') });
    try { z.tun?.(s); } catch (x) { console.error('[mission] tun', x); }
  }
  function beende(kurz) { try { if (kurz) L.ton?.stop?.(); } catch { /* egal */ } luft = s.auto ? 0 : kurz ? .06 : L.film ? .16 : .25; zuletzt = jetzt; if (L.rang > 1) nebenbei = jetzt; L = null; leer = .32; }
  /** nächstes Glied der laufenden Kette oder der ranghöchste Wartende */
  function naechste() {
    if (K) {
      while (K.i < K.glieder.length) {
        const z = K.glieder[K.i], rang = z.rang ?? K.rang, stumm = ruhe && !K.film; if (rang > 1 && (stumm || Q.some((q) => q.rang === 1 && gilt(q.glieder[0])))) { K.i++; continue; }
        if (stumm) return; if (z.pause && !K.gewartet) { K.gewartet = true; luft = z.pause; return; } if (!gilt(z)) break; K.gewartet = false; K.i++; beginne(z, rang, K); return;
      }
      const k = K; K = null; k.ok(k.gesagt); if (L || K) return;
    }
    for (let r = 1; r < 4; r++) for (let i = 0; i < Q.length; i++) { const q = Q[i]; if (q.rang !== r || ruhe && !q.film || !dran(q)) continue; Q.splice(i--, 1); if (!gilt(q.glieder[0])) { q.ok(false); continue; } K = q; q.gesagt = true; naechste(); return; }
  }
  function reden(real) {
    const F = film(); if (warFilm && !F) { for (const q of [...Q]) if (q.film) { Q.splice(Q.indexOf(q), 1); q.ok(false); } if (K?.film) { const k = K; K = null; if (L) beende(true); k.ok(true); } } warFilm = F; // mit dem Film enden seine Zeilen
    if (L) {
      L.t += real * 1000;
      let weiter = false; if (F && L.t > 260 && !ui.isOpen?.()) { weiter = tipp || ['jump', 'talk', 'use', 'enter', 'fire'].some((a) => input.pressed(a)); if (weiter) for (const a of ['jump', 'talk', 'use', 'enter', 'fire']) input.eat(a); } tipp = false;
      if (weiter || L.t >= L.ms || ui._gespraech) beende(weiter || !!ui._gespraech);
    } else { luft -= real; tipp = false; if (leer > 0 && (leer -= real) <= 0) { Bubble.tabu = null; R.classList.remove('an'); html.classList.remove('ma-redet'); } }
    for (let i = 0; i < Q.length; i++) { const q = Q[i]; if ((q.alter += real) > q.geduld) { Q.splice(i--, 1); q.ok(false); } }
    if (!L && luft <= 0 && (K || Q.length) && !ui._gespraech) naechste();
  }

  // --- jedes Bild: Pulsuhr, Fristen, Rede ---
  let p = null, phase = 0; const wunsch = { x: 0 };
  s.tick((dt) => {
    const n = performance.now(), real = s.sys.faehrt ? dt : klemm((n - letzt) / 1000, 0, .1); /* Probefahrt im Zeitraffer: gesprochen wird im Takt der Fahrt */ letzt = n; jetzt += real; for (const u of [...uhren]) if (jetzt >= u.t) { uhren.delete(u); u.f(); }
    const fremd = !!ui.aufgabe; if (fremd !== links.fremd) { links.fremd = fremd; links.classList.toggle('fremd', fremd); } const weg = ui._weg?.size > (ui._weg?.has('story') ? 1 : 0); if (weg !== lage.weg) { lage.weg = weg; lage.classList.toggle('weg', !!weg); }
    if (p && !P.hidden) { phase = (phase + real * p.puls / 60) % 1; const x = -(phase * 20).toFixed(2); if (x !== wunsch.x) { wunsch.x = x; e.pe.style.transform = `translateX(${x}%)`; } const k = phase < .12 ? 1.28 : phase < .24 ? 1.1 : 1; if (k !== wunsch.k) { wunsch.k = k; e.ph.style.transform = `scale(${k})`; } }
    reden(real);
  });
  const abPause = ctx.bus.on('pause', (v) => lage.classList.toggle('pause', !!v)), finger = (x) => { if (x.pointerType === 'touch') tipp = true; }; addEventListener('pointerdown', finger, { passive: true, capture: true });

  // --- Fenster (Wiederholung, Zeugnis) ---
  /** öffnet ein Fenster und wartet auf einen Knopf mit data-v; klick(v) darf ihn mit false abfangen */
  function fenster(node, { vorgabe, raus, klick = () => true, auf = still, cls }) {
    return s.pending((ok) => {
      const zu = ui.panel(node, { modal: true, eigen: true, cls, fokus: node.querySelector('[data-v]'), onEsc: () => raus(ok) }); passe(node); const neu = () => passe(node); addEventListener('resize', neu); const ab = auf(node, ok);
      node.addEventListener('click', (x) => { const b = x.target.closest('[data-v]'); if (klick(b?.dataset.v, x) && b) ok(b.dataset.v); }); return () => { removeEventListener('resize', neu); ab?.(); zu(); };
    }, (ok) => ok(vorgabe));
  }
  /** verkleinert die Schrift, bis das Fenster ins Bild passt; darunter lässt es sich schieben */
  function passe(n) { n.style.fontSize = ''; for (let i = 0, f = 1; i < 5; i++) { const k = Math.min((innerHeight * .985 - 6) / n.offsetHeight, (innerWidth - 8) / n.scrollWidth); if (k >= 1) break; f = Math.max(.74, f * k - .005); n.style.fontSize = f.toFixed(3) + 'em'; if (f === .74) break; } }

  let auftragText = '', wunsch0 = [null, {}], dazwischen = false, kartenSig = '', ausKarten = null, ausHalt = null;
  const M = {
    bereit: Promise.resolve(), get redet() { return L ? L.z.wer : null; },
    titel({ titel, unter, ms = 2600 } = {}) {
      const w = t(titel).trim().split(/\s+/), breit = Math.max(...w.map((x) => x.length), 4); let i = 0; const d = el(`<div class="ma-titel" role="img" aria-label="${esc(w.join(' '))}" style="--n:${breit}">${w.map((x, z) => `<div class="z" style="--z:${z}">${[...x].map((b) => `<span style="--i:${i}; --d:${[-1.6, .9, -.5, 1.4, -1, .6][i++ % 6]}deg">${esc(b)}</span>`).join('')}</div>`).join('')}${unter ? `<p><span>${esc(t(unter))}</span></p>` : ''}</div>`);
      const p = s.pending((ok) => { lage.append(d); w.forEach((_, z) => nach(z * .16, () => ton('press', .8 - z * .1))); const ab = nach(ms / 1000, ok); return () => { ab(); d.classList.add('raus'); setTimeout(() => d.remove(), 320); }; }, (ok) => ok()); return p;
    },
    auftrag(text, o = {}) { wunsch0 = [text, o]; if (!dazwischen) this._zeig(text, o); },
    zwischen(text, o = {}) { if (text) { dazwischen = true; this._zeig(text, o); } else if (dazwischen) { dazwischen = false; this._zeig(...wunsch0); } },
    _zeig(text, { neben } = {}) {
      text = text == null ? '' : t(text); const n = t(neben), sig = text + '|' + n; if (sig === auftragText) return; const war = auftragText.split('|')[0]; auftragText = sig; A.a?.cancel(); A.a = null;
      if (!text) { A.a = A.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateX(-2em)' }], 200); A.a.onfinish = () => { A.a = null; if (auftragText === '|') A.hidden = true; }; return; }
      const neu = A.hidden; A.hidden = false; e.ab.textContent = text; schmal(e.ab); e.an.textContent = n; e.an.hidden = !n; if (text === war && !neu) return; ton('paper', .35);
      if (!wenigBewegung()) { A.animate(neu ? [{ opacity: 0, transform: 'translateX(-3em)' }, { opacity: 1, transform: 'none' }] : [{ transform: 'scale(1.06) rotate(-1deg)' }, { transform: 'none' }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1.1)' }); $(A, '.siegel').animate([{ transform: 'scale(1.7) rotate(-20deg)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: .7 }, { transform: 'none' }], 380); }
    },
    uhr(sek, { ziel = 600, ende = 780 } = {}) {
      if (sek == null) { if (!U.hidden) { U.hidden = true; U.n = null; } return; } const n = Math.floor(sek); if (n === U.n && ziel === U.ziel) return; const alt = U.n; U.n = n; U.hidden = false; e.ub.textContent = zeit(n);
      const knapp = ende - n; if (knapp <= 60 && knapp >= 0) { e.ui.textContent = 'Käthe zögert'; e.ue.textContent = `noch ${knapp} s`; U.ziel = null; if (knapp <= 10 && knapp !== ende - alt) ton('count', .45); } else if (ziel !== U.ziel) { U.ziel = ziel; e.ui.textContent = 'Prüfung'; e.ue.textContent = zeit(ziel).replace(/:00$/, ''); } U.classList.toggle('zoegert', knapp <= 60); const rest = ziel - n; U.classList.toggle('spaet', rest <= 0); U.classList.toggle('eilig', rest > 0 && rest <= 30); if (alt != null && n === alt + 1 && rest > 0 && rest <= 10) ton('count', .35);
    },
    puls(f) {
      if (!f) { if (p) { p = null; P.hidden = true; e.st.replaceChildren(); } return; } const neu = !p; p ??= {}; p.puls = klemm(f.puls ?? 62, 30, 220); if (neu) { P.hidden = false; p.st = p.n = p.sig = null; }
      const n = Math.round(p.puls), st = klemm(f.stufe ?? 0, 0, 5), rauf = f.art === 'anlocken', runter = f.art === 'abhaengen', sig = f.art + '|' + (f.ziel ?? ''); if (n !== p.n) { p.n = n; e.pz.textContent = n; }
      if (sig !== p.sig) { p.sig = sig; P.dataset.art = f.art ?? ''; e.ps.innerHTML = rauf ? `${icon('pfeil')}${f.ziel ? Math.round(f.ziel) : ''}` : runter ? icon('pfeil', 'ab') : ''; e.ps.setAttribute('aria-label', rauf ? 'Puls muss rauf' : runter ? 'Puls muss runter' : ''); }
      if (st !== p.st) { const alt = p.st; p.st = st; P.dataset.stufe = st; e.pw.textContent = WORT[st]; e.pk.forEach((k, i) => k.classList.toggle('an', i < st)); if (alt != null) { ton(st > alt === rauf ? 'tick' : 'clank', .4); if (!wenigBewegung()) P.querySelector('.ma-watch').animate([{ transform: 'rotate(-3deg) scale(1.1)' }, { transform: 'rotate(2deg) scale(1.03)' }, { transform: 'none' }], 320); } }
    },
    stueck(wort, punkte) {
      wort = t(wort); if (!wort || P.hidden) return; let d = [...e.st.children].find((x) => x.wort === wort && !x.classList.contains('raus')); if (d) { d.n += punkte; d.zu(); } else { d = el(`<div class="ma-stueck"><span>${esc(wort)}</span><b class="ziffern"></b></div>`); d.wort = wort; d.n = punkte; e.st.prepend(d); while (e.st.children.length > 3) { e.st.lastElementChild.zu?.(); e.st.lastElementChild.remove(); } }
      const zahl = d.querySelector('b'); zahl.textContent = (d.n < 0 ? '−' : '+') + Math.abs(Math.round(d.n * 10) / 10).toString().replace('.', ','); if (!wenigBewegung()) zahl.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 200); d.zu = nach(2, () => { d.classList.add('raus'); setTimeout(() => d.remove(), 260); });
    },
    griff(g, { text } = {}) {
      if (!g) { if (!G.hidden) { G.hidden = true; G.g = null; links.classList.remove('griff'); } return; } if (G.hidden) { G.hidden = false; G.q = null; links.classList.add('griff'); if (L) platz(); } const sp = g.spalt ?? 4, kmh = Math.abs(ctx.player.vehicle?.speed ?? 10) * 3.6, w = t(text) || (g.wirft ? 'Er wirft!' : g.daneben === false ? kmh > 61 ? 'Langsamer!' : kmh < 28 ? 'Schneller!' : 'Bolle kommt.' : g.gut ? 'Halten!' : sp > 2.4 ? 'Näher ran!' : sp < 1 ? 'Nicht so dicht!' : 'Tempo: 30 bis 60'); if (w !== G.w) { G.w = w; e.gt.textContent = w; }
      const x = klemm(sp / 4.4, 0, 1), q = Math.round(x * 200) + '|' + Math.round((g.anteil ?? 0) * 100) + g.gut; if (q === G.q) return; G.q = q; e.ger.style.setProperty('--x', x.toFixed(3)); e.gf.style.transform = `scaleX(${klemm(g.anteil ?? 0, 0, 1).toFixed(2)})`; if (G.g !== !!g.gut) { G.g = !!g.gut; G.classList.toggle('gut', G.g); }
    },
    karten(liste) {
      liste = (liste ?? []).map(({ nr, jahr, da }) => ({ nr, jahr, da: !!da })); const sig = JSON.stringify(liste); if (sig === kartenSig) return; const alt = kartenSig ? JSON.parse(kartenSig) : null; kartenSig = sig; KA.hidden = !liste.length;
      KA.setAttribute('aria-label', `Lernkarten: ${liste.filter((k) => k.da).length} von ${liste.length}`); KA.innerHTML = liste.map((k) => `<i class="${k.da ? 'da' : ''}${k.da && alt && !alt.find((a) => a.nr === k.nr)?.da ? ' neu' : ''}">${k.da ? esc(k.jahr) : ''}</i>`).join(''); if (KA.querySelector('.neu')) ton('stamp', .5);
      KA.classList.add('zeig'); ausKarten?.(); ausKarten = nach(6, () => KA.classList.remove('zeig')); // auf dem Handy nur kurz
    },
    halt(name) { const n = t(name?.name ?? HALTE[name] ?? name); if (!n) return; ausHalt?.(); H.querySelector('span').textContent = 'Halt: ' + n; H.hidden = false; H.classList.remove('raus', 'rein'); void H.offsetWidth; H.classList.add('rein'); ton('stamp', .35); ausHalt = nach(2, () => { H.classList.add('raus'); ausHalt = nach(.3, () => { H.hidden = true; }); }); },
    sag(z) {
      const F = film(), q = { glieder: flach(z), i: 0, rang: klemm(z.rang ?? (F ? 1 : 2), 1, 3), alter: 0, film: F, sofort: !!z.sofort, gesagt: false }; q.geduld = z.geduld ?? GEDULD[q.rang]; // kein hilf: Zeilen enden im Selbsttest von allein, und die Abkürzung [N] soll das Ziel treffen, nicht den Satz
      return s.pending((ok, w) => { w.neben = true; q.ok = ok; if (ruhe && !F && q.rang > 1) { ok(false); return; } if (z.sofort) { for (const x of [...Q]) if (x.sofort) { Q.splice(Q.indexOf(x), 1); x.ok(false); } if (K) K.i = K.glieder.length; /* der Rest der Kette entfällt, der laufende Satz bleibt, bis er zu lesen war */ if (L) L.ms = Math.min(L.ms, Math.max(L.t, L.brauch)); else luft = 0; Q.unshift(q); } else Q.push(q); return () => { const i = Q.indexOf(q); if (i >= 0) Q.splice(i, 1); if (K === q) { K = null; if (L) beende(true); } }; });
    },
    leer() { for (const q of Q.splice(0)) q.ok(false); if (K) { const k = K; K = null; if (L) beende(true); k.ok(true); } },
    async wahl(texte, { frage = 'Was sagst du?', wer = 'kaethe' } = {}) {
      html.classList.add('ma-wahl'); try { const p = s.frage('', texte, wer), d = ui._gespraech?.d; if (d && !s.auto) { const g = ui.root.classList.contains('beruehrt'), h = el(`<p class="ma-wtip"><b>${esc(t(frage))}</b><span>${g ? 'antippen' : input.lastDevice === 'gamepad' ? 'Steuerkreuz, dann A' : `1 bis ${texte.length} wählen`}</span></p>`); d.setAttribute('aria-label', t(frage)); d.prepend(h); } return await p; } finally { html.classList.remove('ma-wahl'); }
    },
    schweig(an) { ruhe = !!an; if (ruhe) for (const q of [...Q]) if (q.rang > 1 && !q.film) { const i = Q.indexOf(q); if (i >= 0) Q.splice(i, 1); q.ok(false); } },
    nochmal({ grund, halt, mal = 1, ohneUhr } = {}) {
      const h = t(halt?.name ?? HALTE[halt] ?? halt), k = [['halt', 'Ab letztem Halt', h], ['vorn', 'Von vorn', HALTE.start]], o = ['ohneUhr', 'Ohne Uhr fahren', 'Fleiß: befreit']; k.splice(ohneUhr ?? mal >= 2 ? 0 : 2, 0, o); k.push(['stadt', 'In die Stadt', '']);
      const d = el(`<div class="ma-nochmal papier"><div class="ma-kopf">${kopf('kaethe', rolle('kaethe'))}</div><div class="rede"><h2 class="druck">Noch mal?</h2>${grund ? `<p>${esc(t(grund))}</p>` : ''}</div><div class="wahl">${k.map(([v, a, b], i) => `<button data-v="${v}" class="knopf ${i ? v === 'stadt' ? 'leise' : '' : 'rot'}"><span>${a}</span>${b ? `<small>${esc(b)}</small>` : ''}</button>`).join('')}</div></div>`);
      ton('paper', .6); return fenster(d, { vorgabe: 'halt', raus: () => d.querySelector('[data-v=stadt]').focus() });
    },
    zeugnis(z = {}) {
      const noten = z.noten ?? {}, K5 = [[1, 1517], [2, 1521], [3, 1522], [4, 1525], [5, 1534]], da = new Set(z.karten ?? []), ja = (v, x, y) => `<li class="${v ? 'ja' : ''}">${v ? icon('haken') : '<i class="leer"></i>'}<span>${esc(x)}</span>${y ? `<b class="ziffern">${esc(y)}</b>` : ''}</li>`;
      const d = el(`<div class="ma-zeugnis"><div class="blatt"><header><h2 class="druck">Zeugnis</h2><p>Schlosskirche bis Hundertwasserschule<br><b class="ziffern">${z.geblaettert ? 'Mit Vorblättern' : z.frei || z.uhr == null ? 'Ohne Uhr gefahren' : `Ankunft ${zeit(z.uhr)}`}</b>${z.neu ? '<em>Neuer Bestwert</em>' : ''}</p></header>
        <table><tbody>${Object.entries(FACH).map(([f, n]) => { const frei = f === 'fleiss' && (z.frei || z.geblaettert), w = noten[f]; return `<tr><th>${n}</th><td>${esc(satz(f, w ?? 4, z))}</td><td class="note"><b class="warte ${frei ? 'frei' : ''}">${frei ? 'befreit' : esc(w ?? '–')}</b></td></tr>`; }).join('')}</tbody></table>
        <div class="extra"><ul>${ja(da.size === 5, 'Lernkarten', `${da.size}/5`)}${ja(z.versteck, 'Versteck, unentdeckt')}${ja((z.griffe ?? 0) >= 2, 'Staffel, gegriffen', `${z.griffe ?? 0}/2`)}${ja(z.rampe, 'Über die Rampe')}</ul><div class="ma-karten zeig">${K5.map(([n, j]) => `<i class="${da.has(n) ? 'da' : ''}">${da.has(n) ? j : ''}</i>`).join('')}</div></div>
        <div class="wort"><p>Das Kind fährt zügig und hört auf die Polizei, wenn es muss.</p><small>Gezeichnet K. Bornemann, Mitfahrerin.</small>${z.links ? '<p class="lob"><b class="kapital">Sonderlob</b> Einmal falsch abgebogen. Trotzdem angekommen. Kenn ich.</p>' : ''}</div>
        <div class="summe"><span class="kapital">Gesamt</span><b class="warte ziffern">${z.schnitt == null ? '–' : komma(z.schnitt)}</b></div>
        <div class="ma-stempel warte" aria-label="Reife Leistung, ${esc(z.praedikat ?? 'bestanden')}"><b>Reife Leistung</b><span>${esc(z.praedikat ?? 'bestanden')}</span></div>
        <footer><span class="lohn warte">${z.geld ? `${icon('muenze')}<b class="ziffern">+ ${esc(ui.geld?.(z.geld) ?? z.geld + ' €')}</b>${z.einsen ? `<small>${z.einsen === 1 ? 'eine Eins' : `${z.einsen} Einsen`}: ${z.einsen * PRAEMIE.eins} €</small>` : ''}` : ''}</span><button class="knopf leise" data-v="nochmal">Noch mal</button><button class="knopf rot" data-v="stadt">In die Stadt</button></footer></div>
        ${z.post ? `<button class="ma-post warte" aria-label="Post von Bolle, umdrehen"><span class="v"><small class="kapital">Post von Bolle</small><b>Verwarnung</b><i>Fahren in einem Einkaufszentrum.</i><strong class="ziffern">10 €</strong></span><span class="h"><b>Glückwunsch</b></span></button>` : ''}</div>`);
      const W = [...d.querySelectorAll('.note .warte'), d.querySelector('.summe .warte'), d.querySelector('.ma-stempel'), d.querySelector('.lohn'), d.querySelector('.ma-post')].filter(Boolean); let fertig = false;
      const zeig = (w, laut) => { w.classList.remove('warte'); if (!laut) return; ton(w.matches('.ma-stempel') ? 'press' : w.matches('.lohn') ? z.geld ? 'coin' : 'tick' : w.matches('.ma-post') ? 'paper' : 'stamp', .7); if (w.matches('.ma-stempel') && !wenigBewegung()) d.firstElementChild.animate([{ transform: 'translateY(.35em) rotate(.4deg)' }, { transform: 'none' }], 160); };
      const ende = () => { if (fertig) return; fertig = true; W.forEach((w) => zeig(w)); d.classList.add('fertig'); }, stadt = d.querySelector('[data-v=stadt]');
      return fenster(d, { vorgabe: 'stadt', cls: 'ma-vorhang', raus: (ok) => { if (fertig) ok('stadt'); else ende(); },
        klick: (v, x) => { if (!fertig) { ende(); return false; } const b = x.target.closest('.ma-post'); if (b) { b.classList.toggle('um'); ton('card', .6); } return !!v; },
        auf: () => { setTimeout(() => stadt.focus({ preventScroll: true }), 60); const T = []; let ms = 420; W.forEach((w, i) => { T.push(setTimeout(() => { if (!fertig) { zeig(w, true); if (i === W.length - 1) ende(); } }, ms)); ms += w.matches('.summe b') ? 520 : w.matches('.ma-stempel') ? 620 : 360; }); if (wenigBewegung() || s.auto) ende(); return () => T.forEach(clearTimeout); } });
    },
    weg() {
      if (tot) return; tot = true; Bubble.tabu = null; abPause(); removeEventListener('pointerdown', finger, { capture: true }); try { L?.ton?.stop?.(); } catch { /* egal */ } L = K = null; Q.length = 0; uhren.clear(); links.remove(); rechts.remove(); lage.remove(); html.classList.remove('ma-an', 'ma-redet', 'ma-wahl', 'ma-kniff');
    },
  };
  s.merke(() => M.weg()); return M;
}
