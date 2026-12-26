// Schnellkurs: sechs Handgriffe auf einem Schild oben in der Mitte, immer nur einer. Aufsteigen, Gas, Bremsen, Absteigen, Auto klauen, Schwalbe rufen.
// Er hält nichts an und sperrt nichts: Er sieht nur zu und hakt ab, auch in anderer Reihenfolge. Fängt der Spieler etwas anderes an (Mission, Spiel, Kapitel, Bus, Zug), verschwindet er still.
// schnellkurs(ctx) -> { frame(real), ende(art), laeuft, taste }. taste = Aktion des Schritts, der gerade dasteht ('use', 'fwd', …), beim Laufen die Liste der vier Richtungen, sonst null. Gerufen von menu.js beim Losfahren und über menu.kurs(); gemerkt unter 'schnellkurs'.
import { t } from '../core/i18n.js';
import { seiten } from './anleitung.js';

const SCHRITTE = ['auf', 'gas', 'bremsen', 'ab', 'klauen', 'rufen'], LOB = { auf: 'Du sitzt.', gas: 'Läuft.', bremsen: 'Steht.', ab: 'Unten.', klauen: 'Deins.', rufen: 'Sie kommt.' };
const GEDULD = 25, HAKEN = 1.1, SCHLUSS = 6, RUNDE = 6; // Sekunden bis zum deutlicheren Satz, für den Haken, fürs letzte Wort, Fahrzeit im geklauten Auto, bevor es ans Aussteigen geht
const weg = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), m = (d) => `${d < 20 ? Math.max(1, Math.round(d)) : Math.round(d / 10) * 10} m`, zweirad = (v) => v?.kind === 'moto' || v?.kind === 'bike', auto = (v) => v?.kind === 'car' || v?.kind === 'truck';
const LAUF = ['fwd', 'left', 'back', 'right'], STICK = '<i class="hi-s hoch"><b>▴</b><u></u><b>▾</b></i>', HAKENBILD = '<svg class="ks-h" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13L10 19L21 5"/></svg>';

export function schnellkurs(ctx) {
  const { ui, bus, save, map, input, missionen: Auftraege } = ctx, da = new Set(), los = []; let aus = false, uhr = 0, haken = 0, lob = '', schluss = 0, gasT = 0, bremsT = 0, nutzt = 9, takt = 0, stelle = '', best = 1e9, ziel = null, suche = 0, faden = null, html = '', akt = null, zeit = 0, fuhr = 0, fest = 0;
  const e = document.createElement('div'); e.className = 'em-kurs weg'; e.innerHTML = `<div class="ks" role="status"><div class="ks-o"><div class="ks-t"></div>${HAKENBILD}<div class="ks-w"><b></b><p></p></div></div><div class="ks-f"><span class="ks-p">${SCHRITTE.map(() => '<i></i>').join('')}</span><button type="button" tabindex="-1"></button></div></div>`; document.body.append(e);
  const q = (s) => e.querySelector(s), E = { t: q('.ks-t'), b: q('b'), p: q('p'), punkte: [...e.querySelectorAll('.ks-p i')], x: q('button') }, H = document.documentElement.classList; H.add('kurs-an');
  E.x.addEventListener('pointerdown', (v) => v.preventDefault()); E.x.addEventListener('click', () => { E.x.blur(); ende('weg'); });
  // Der neue Auftrag meldet sich sonst mitten hinein, und fremde Marken lenken ab: beides ist nach dem Kurs wieder dran
  const zurueck = !!Auftraege && !Auftraege.gerufen; if (zurueck) Auftraege.gerufen = true; const nur = (id) => /^(kurs:|klau\d|schwalbe$|karte:ziel|freund:)/.test(id); if (!ui.nurMarken) ui.nurMarken = nur;

  const imBild = (p) => { const c = ctx.camera, k = new ctx.THREE.Vector3(p.x, p.y + 1.5, p.z).project(c); return k.z < 1 && Math.abs(k.x) < .92 && Math.abs(k.y) < .92; };
  const wegweiser = (v) => { if (!v) { ziel = null; ui.marker('kurs:auto', null); if (faden && map?.ziele?.auftrag === faden) map.clearRoute(); faden = null; return; }
    const P = ctx.player; if (!P.vehicle && weg(v.pos, P.pos) < 28 && (ui.markers?.has('klau0') || ui.markers?.has('klau1')) && imBild(v.pos)) ui.marker('kurs:auto', null); /* da zeigt automarke.js schon Auto und Taste; am Bildrand zeigt nur unsere Marke hin */ else ui.marker('kurs:auto', { x: v.pos.x, y: v.pos.y + (v.dims?.h ?? 1.5) + .35, z: v.pos.z, label: 'Nimm das hier', icon: 'auto', color: '#b5392b' }); if (map?.setRoute && (!map.ziele?.auftrag || map.ziele.auftrag === faden) && (!faden || weg(faden, v.pos) > 18)) { map.setRoute(v.pos.x, v.pos.z, { label: 'Auto' }); faden = map.ziele?.auftrag ?? null; } };
  function ende(art = 'still') {
    if (aus) return; aus = true; for (const f of los) f(); wegweiser(null); if (ui.nurMarken === nur) ui.nurMarken = null; if (zurueck && !Auftraege.lauf) { Auftraege.gerufen = false; Auftraege.seit = null; }
    if (art !== 'still' || da.size > 2) save.set('schnellkurs', 1); H.remove('kurs-an', 'kurs-f'); e.classList.add('weg'); setTimeout(() => e.remove(), 400); // wer gleich etwas anderes anfängt, bekommt ihn beim nächsten Losfahren noch einmal
  }
  const fertig = (id) => { if (aus || da.has(id)) return; da.add(id); haken = HAKEN; lob = LOB[id]; uhr = 0; e.classList.add('ok'); ctx.audio?.play?.('chime', { vol: .4 }); takt = 0; };
  for (const n of ['story:start', 'minigame:start', 'job:start', 'bus:board', 'train:board', 'taxi:start', 'save:reset']) los.push(bus.on(n, () => ende()));
  los.push(bus.on('player:enter', ({ v }) => { if (ctx.menu?.open || !v || ctx.rennen?.lauf) return; if (zweirad(v) || auto(v)) fertig('auf'); if (auto(v)) fertig('klauen'); }));
  los.push(bus.on('player:exit', () => { if (!ctx.menu?.open && (nutzt < 7 || input.down('use'))) fertig('ab'); })); // nach F bremst das Fahrzeug erst: der Druck darf ein paar Sekunden her sein

  /** nächstes Auto zum Nehmen. Eins, das steht, ist leichter zu finden als eins, das wegfährt */
  const naechstes = (p) => {
    let s = null; for (const v of ctx.vehicles?.list ?? []) { if (!auto(v) || v.driver || v.disposed || !(ctx.vehicles.nehmbar?.(v) ?? (!v.removed && !v.sinking && v.enterable !== false)) || Math.abs(v.pos.y - p.y) > 9) continue; const d = weg(v.pos, p); if (!s || d < s.d) s = { v, d }; }
    const n = ctx.vehicles?.naechstesAuto?.(p.x, p.z) ?? null; return s && (!n || s.d < n.d + 50) ? s : n;
  };
  const suchen = (p, dt) => {
    if ((suche -= dt) > 0) return; suche = .25; const n = naechstes(p); if (!n) return wegweiser(null); const alt = ziel, bleibt = alt && !alt.removed && !alt.disposed && !alt.driver && weg(alt.pos, p) < n.d * 1.3 + 6; wegweiser(ziel = bleibt ? alt : n.v);
  };

  /** was jetzt auf dem Schild steht: k = Aktionen | 'lauf', dazu Überschrift, Satz und der deutlichere Satz */
  const lage = (id) => {
    const P = ctx.player, v = P.vehicle, p = v?.pos ?? P.pos, F = !!input.finger, pad = !F && input.lastDevice === 'gamepad', L = (a) => t(input.label(a)), S = ctx.schwalbe?.mine, an = v ? null : P.angebot?.() /* null, wenn auf der Taste gerade ein Spiel oder Laden liegt */, nah = an && an.art !== 'besetzt' ? an.v : P.entering?.v ?? null;
    if (id === 'rufen') return v && auto(v) && fuhr < RUNDE ? fest > 1.6 ? { k: ['back'], b: 'Rückwärts', p: 'Da steht was im Weg. Erst zurück, dann lenken.', klar: `Halt ${L('back')} fest und lenk dabei mit ${L('left')} oder ${L('right')}.` } : { k: ['fwd'], b: 'Losfahren', p: 'Gedrückt halten. Fahr ruhig eine Runde.', klar: `Halt ${L('fwd')} fest, dann rollt es los. Raus kommst du mit ${L('use')}.` } : v ? { k: ['use'], b: zweirad(v) ? 'Absteigen' : 'Aussteigen', p: P.bremstAb ? 'Bremst schon. Gleich stehst du.' : 'Zu Fuß pfeifst du dann die Schwalbe her.', klar: `Erst ${L('use')}. Sobald du stehst, geht das Pfeifen.` } : { k: ['schwalbe'], b: 'Schwalbe rufen', p: 'Pfeif sie her. Sie kommt, egal wo du bist.', klar: `Ein Druck auf ${L('schwalbe')} genügt. Du brauchst keinen Weg zurück.` };
    if (id === 'klauen') {
      const d = ziel ? weg(ziel.pos, p) : null, A = !v && (an && /klauen|winken/.test(an.art) && auto(an.v) ? an : auto(nah) ? { v: nah } : null);
      if (v) return d != null && d < 14 ? { k: ['use'], b: 'Absteigen', p: P.bremstAb ? 'Bremst schon. Gleich stehst du.' : 'Da ist ein Auto. Steig ab und geh hin.', klar: `Drück ${L('use')}, dann geh zu Fuß ans Auto.` } : { k: ['fwd'], b: 'Zum nächsten Auto', p: d == null ? 'Fahr los, bis du eins siehst.' : `Fahr zum roten Zeichen. Noch ${m(d)}.`, klar: 'Der rote Faden auf der Karte führt hin. Jedes andere Auto geht auch.', d };
      if (A) return { k: ['use'], b: 'Auto klauen', p: A.art === 'winken' ? 'Drück, dann hält es an.' : A.v.driver ? 'Drück. Wer drinsitzt, steigt aus.' : 'Drück. Jetzt ist es deins.', klar: `Du stehst richtig. Drück jetzt ${L('use')}.` };
      return { k: 'lauf', b: 'Zum Auto laufen', p: d == null ? 'Such dir auf der Straße eins aus.' : d > 60 && S && weg(S.pos, p) < 40 ? `Geh oder fahr zum roten Zeichen. Noch ${m(d)}.` : `Geh zum roten Zeichen. Noch ${m(d)}.`, klar: `Jedes Auto geht, auch ein fahrendes. Stell dich daneben und ${F ? 'tipp auf den gelben Knopf' : `drück ${L('use')}`}.`, d };
    }
    if (!v) { const d = S && !S.removed ? weg(S.pos, p) : null;
      if (nah) return { k: ['use'], b: zweirad(nah) ? 'Aufsteigen' : 'Einsteigen', p: 'Einmal drücken, schon sitzt du drauf.', klar: `Du stehst richtig. Drück jetzt ${L('use')}.` };
      if (d != null && d < 45) return { k: 'lauf', b: 'Zur Schwalbe', p: `Geh hin. Noch ${m(d)}, dann steigst du auf.`, klar: 'Das gelbe Zeichen mit dem Moped zeigt, wo sie steht.', d };
      return { k: ['schwalbe'], b: 'Schwalbe rufen', p: 'Pfeif sie her. Sie kommt, egal wo du bist.', klar: `Ein Druck auf ${L('schwalbe')} genügt.` }; }
    if (id === 'gas') return { k: ['fwd'], b: 'Gas geben', p: `Gedrückt halten. Lenken ${F ? seiten('mit dem Kreis links') : pad ? input.klein ? 'mit dem Steuerkreuz' : 'mit dem linken Stick' : `mit ${L('left')} und ${L('right')}`}.`, klar: `Nicht nur tippen. Halt ${L('fwd')} fest, dann rollst du los.` };
    if (id === 'bremsen') return { k: ['back'], b: 'Bremsen', p: 'Gedrückt halten, bis du stehst.', klar: `Fahr ein Stück, dann halt ${L('back')} fest.` };
    return { k: ['use'], b: zweirad(v) ? 'Absteigen' : 'Aussteigen', p: P.bremstAb ? 'Bremst schon. Gleich stehst du.' : F ? 'Einmal tippen. Gebremst wird von allein.' : `${pad ? 'Derselbe Knopf' : 'Dieselbe Taste'} wie beim ${zweirad(v) ? 'Aufsteigen' : 'Einsteigen'}. Gebremst wird von allein.`, klar: `Ein Druck auf ${L('use')} genügt. Das geht überall.` };
  };
  /** Tastenkappen des Geräts, das gerade benutzt wird; am Bildschirm der Knopf, wie er dort aussieht */
  const kappen = (k) => {
    const F = !!input.finger, name = (a) => t(input.label(a)); if (k === 'lauf') return F ? STICK : input.lastDevice === 'gamepad' ? ui.taste(input.klein ? 'Steuerkreuz' : 'Stick') : `<span class="ks-kreuz">${LAUF.map((a) => ui.taste(name(a))).join('')}</span>`;
    return k.map((a) => { if (!F) return ui.taste(name(a)); const s = name(a).replace(/[„“]/g, '').replace(/^(Ab|Aus|Rück|Vorder)(?=\p{Ll}{3})/u, '$1&shy;'); return a === 'use' && !ctx.player.vehicle ? `<i class="hi-g">${s}</i>` : `<i class="hi-k ${a === 'fwd' ? 'rot' : ''}">${s}</i>`; }).join('');
  };
  const male = (id, dt) => {
    const F = !!input.finger, z = id ? lage(id) : { k: null, b: 'Das war’s schon.', p: `Mehr steht hinter dem Zahnrad ${F ? 'oben rechts' : 'unten links'}. Gute Fahrt!` }; akt = z.k === 'lauf' ? LAUF : z.k?.[0] ?? null; H.toggle('kurs-f', akt === 'use' && haken <= 0); /* golden ist immer nur die Taste, die jetzt dran ist (tastenleiste.css): Will das Schild F, steht F nur dort; will es etwas anderes, tritt das große F unten zurück */ if (stelle !== z.b + z.k) { stelle = z.b + z.k; uhr = 0; best = 1e9; } if (z.d != null && z.d < best - 8) { best = z.d; uhr = 0; }
    const klar = uhr > GEDULD, h = haken > 0 ? E.t.innerHTML : z.k ? kappen(z.k) : '', T = haken > 0 ? [lob, ''] : [z.b, klar ? z.klar : z.p]; e.classList.toggle('klar', klar && haken <= 0); e.classList.toggle('ruhig', !!ctx.player.bremstAb); /* noch ein Druck wäre jetzt ein Sprung */ e.classList.toggle('ok', haken > 0 || !id); if (html !== h) { html = h; E.t.innerHTML = h; } if (E.b.textContent !== T[0]) E.b.textContent = T[0]; if (E.p.textContent !== T[1]) E.p.textContent = T[1];
    SCHRITTE.forEach((s, i) => { E.punkte[i].className = da.has(s) ? 'da' : s === id ? 'jetzt' : ''; }); const x = id ? `${F ? '' : `<kbd>${t(input.label('skip'))}</kbd>`}Kurs überspringen` : ''; if (E.x.s !== x) { E.x.s = x; E.x.innerHTML = x; E.x.hidden = !x; }
  };

  if (ctx.player?.vehicle) { da.add('auf'); if (auto(ctx.player.vehicle)) da.add('klauen'); }
  return { ende, get laeuft() { return !aus; }, get ziel() { return ziel; }, get taste() { return aus || haken > 0 ? null : akt; }, get schritt() { return SCHRITTE.find((s) => !da.has(s)) ?? null; }, frame(real) {
    if (aus) return false; const { player: P } = ctx; if (ctx.missionen?.lauf || ctx.rennen?.lauf || ctx.max?.m || ctx.jobs?.active || ctx.story?.active || ctx.minigames?.active) { ende(); return false; }
    const v = P?.vehicle, zu = !ctx.playing || ctx.paused || ctx.menu?.open || ui.isOpen?.() || map?.isOpen || ui.imFilm?.() || ui._weg?.size > 0 || P?.locked || ['boat', 'plane', 'heli'].includes(v?.kind) || ['fall', 'chute', 'swim'].includes(P?.mode); e.classList.toggle('weg', !!zu); if (zu || !P) { H.remove('kurs-f'); return true; }
    nutzt = input.down('use') ? 0 : nutzt + real; uhr += real; zeit += real; const id = SCHRITTE.find((s) => !da.has(s)) ?? null;
    if (id && zeit > .4 && input.pressed('skip')) { input.eat('skip'); ende('weg'); return false; }
    if (v) { const V = Math.hypot(v.vel?.x ?? 0, v.vel?.z ?? 0), g = input.axis('throttle'); gasT = g > .3 && V > 1.5 ? gasT + real : 0; if (auto(v) && V > 1.5) fuhr += real; fest = g > .3 && V < .6 ? Math.min(3, fest + real) : fest > 1.6 ? (V > 1.2 ? fest - real * 2 : fest) : 0; /* hängt an einem Blumenkübel oder einer Bude, bis es wieder rollt */ bremsT = g < -.3 && (V > 1 || bremsT) ? bremsT + real : 0; if (gasT > .5) fertig('gas'); if (bremsT > .3) fertig('bremsen'); } else if (input.pressed('schwalbe')) fertig('rufen');
    if (haken > 0 && (haken -= real) <= 0) { uhr = 0; takt = 0; } if (haken <= 0) { if (id === 'klauen') suchen(v?.pos ?? P.pos, real); else if (ziel) wegweiser(null); }
    if ((takt -= real) <= 0) { takt = .1; male(id, real); } if (!id && haken <= 0 && (schluss += real) > SCHLUSS) { ende('fertig'); return false; } return true;
  } };
}
