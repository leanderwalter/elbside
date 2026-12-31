// Rückmeldung: Idee, Fehler oder sonst was loswerden. Zettel mit Textfeld, zu finden in der Pause unten („Idee oder Fehler?“).
// Dazu eine kleine Frage beim Spielen, die niemanden stört: kein Fenster, keine Pause, zwei Tasten, nach 14 s von selbst weg. Regeln in frageRegeln().
// rueckmeldung(ctx) -> ctx.rueckmeldung = { zeig(anlass), frame(real), offen, fragt }. Gerufen von menu.js.
// Geht als JSON an api/rueckmeldung (api/rueckmeldung.mjs im Hauptordner, legt daraus ein GitHub-Issue an). Kommt es nicht an, liegt es im Spielstand und geht beim nächsten Start noch einmal raus.
// Spielstand 'rueck': { zeit: gespielte Sekunden, ab: ab wie vielen Sekunden wieder gefragt werden darf, tag: frühestens wann (ms), nein: wie oft abgelehnt oder überhört }. Unverschicktes liegt für sich unter elbside.rueck.post, damit zwei offene Tabs es sich nicht gegenseitig überschreiben
import './rueckmeldung.css';
import { t } from '../core/i18n.js';

const ZIEL = 'api/rueckmeldung', LANG = 1500, WARTE = 30, FACH = 'elbside.rueck.post', TAG = 864e5, MIN = 60;
const ERST = 12 * MIN, STILL = 15 * MIN, DAUER = 14, RUHE = 3, FRISCH = 60; // Sekunden: erste Frage; ohne Anlass so viel später; Frage steht; so lange muss es ruhig sein; so lange gilt ein Anlass
const ARTEN = [['idee', 'Idee', 'Was fehlt dir hier noch?'], ['fehler', 'Fehler', 'Was ist passiert, und was hattest du gerade gemacht?'], ['sonst', 'Sonstiges', 'Lob, Ärger, alles dazwischen.']];

/** Darf gefragt werden? s: Spielstand, jetzt: ms, anlass: gerade etwas geschafft */
export const frageRegeln = (s, jetzt, anlass) => s.nein < 2 && s.zeit >= s.ab + (anlass ? 0 : STILL) && jetzt >= s.tag;
/** nach Ablehnen oder Überhören: eine Stunde Spielzeit und drei Tage Ruhe, nach dem zweiten Mal für immer. Nach dem Abschicken: zwei Stunden und zwei Wochen */
export const nachNein = (s, jetzt) => ({ ...s, nein: s.nein + 1, ab: s.zeit + 60 * MIN, tag: jetzt + 3 * TAG });
export const nachJa = (s, jetzt) => ({ ...s, nein: 0, ab: s.zeit + 120 * MIN, tag: jetzt + 14 * TAG });

export function rueckmeldung(ctx) {
  const { ui, save, bus } = ctx, Q = new URLSearchParams(location.search), stumm = (Q.has('test') || Q.has('auto')) && !Q.has('rueck');
  const lies = () => ({ zeit: 0, ab: ERST, tag: 0, nein: 0, ...save.get('rueck', {}) }); let S = lies(), ungesichert = 0;
  const sichere = () => { ungesichert = 0; save.set('rueck', S); };
  const R = { offen: false, fragt: null }; const unterwegs = new Set(); let entwurf = { art: 'idee', text: '', name: '' }, anlass = null, ruhig = 0, gefragt = 0, zuletzt = '', ox = 0, oz = 0;
  bus.on('save:reset', () => { S = lies(); });

  // --- Was mitgeht: wo man war und womit man spielt, nichts zur Person ---
  const wo = () => { const g = ctx.minigames?.active, r = ctx.rennen; return g ? `Minispiel ${g.spec?.id}` : ctx.missionen?.aktiv ? `Mission ${ctx.missionen.aktiv}` : ctx.story?.active ? `Kapitel ${ctx.story.current?.id ?? ''}`.trim() : r?.lauf ? `Rennen ${r.id ?? ''}`.trim() : ctx.jobs?.active ? 'Arbeit' : 'freie Stadt'; };
  const umstand = (grund) => {
    const P = ctx.player, p = P?.vehicle?.pos ?? P?.pos, I = ctx.input;
    return { wo: wo(), ort: [ui._str, ui._name].filter(Boolean).join(', '), stelle: p ? `${Math.round(p.x)}, ${Math.round(p.y)}, ${Math.round(p.z)}` : '', fahrzeug: P?.vehicle?.type ?? 'zu Fuß', davor: zuletzt, anlass: grund ?? 'Pause', edition: ctx.edition?.id ?? '', minuten: Math.round(S.zeit / MIN), geraet: I?.finger ? 'Finger' : I?.lastDevice ?? '', grafik: ctx.settings?.quality ?? '', bilder: Math.round(ctx.sky?.post?.fps ?? 0) || '', fenster: `${innerWidth} × ${innerHeight}`, browser: navigator.userAgent, fassung: document.querySelector('meta[name="fassung"]')?.content ?? 'Entwicklung' };
  };

  // --- Verschicken ---
  /** true: angekommen, null: wird nie angenommen (nicht noch einmal versuchen), false: später noch einmal */
  const schick = async (post) => {
    try { const r = await fetch(ZIEL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(post), signal: AbortSignal.timeout?.(12000) }); return r.ok ? true : r.status === 400 || r.status === 413 ? null : false; } catch { return false; }
  };
  /** das Fach immer frisch lesen; leg gibt zurück, ob es wirklich gespeichert ist */
  const fach = () => { try { const l = JSON.parse(localStorage.getItem(FACH) ?? '[]'); return Array.isArray(l) ? l : []; } catch { return []; } }, leg = (l) => { try { localStorage.setItem(FACH, JSON.stringify(l)); return true; } catch { return false; } }, raus = (id) => leg(fach().filter((x) => x.id !== id));
  const nachreichen = async () => { for (const post of fach()) { if (unterwegs.has(post.id) || !fach().some((x) => x.id === post.id)) continue; if (await schick(post) === false) return; raus(post.id); } };
  if (!stumm && fach().length) setTimeout(nachreichen, 20e3);
  const absenden = async (post) => {
    S = nachJa(S, Date.now()); sichere(); const l = fach(), liegt = l.length < WARTE && leg([...l, post]); unterwegs.add(post.id); // erst sichern: Wer gleich danach das Fenster schließt, verliert nichts
    const da = await schick(post); unterwegs.delete(post.id); if (da !== false) raus(post.id); if (!da && (da === null || !liegt) && !entwurf.text) entwurf = { ...entwurf, art: post.art, text: post.text }; // sonst wäre der Text weg
    ui.toast(da ? 'Angekommen. Danke, das lesen wir wirklich.' : da === null ? 'Das hat die Post nicht angenommen. Dein Text steht noch auf dem Zettel.' : !liegt ? 'Kommt gerade nicht durch. Dein Text steht noch auf dem Zettel, versuch es später noch mal.' : 'Kommt gerade nicht durch. Dein Zettel liegt hier und geht beim nächsten Start noch mal raus.', { icon: da ? 'brief' : 'info', ms: 6000 });
  };

  // --- Der Zettel ---
  R.zeig = (grund) => {
    if (R.offen) return; R.offen = true; const gefragtVon = !!R.fragt; frageWeg(); const U = umstand(grund), pause = ctx.playing && !ctx.paused, seit = performance.now(); if (pause) ctx.pause(true); // die Welt wartet, solange jemand tippt
    const d = document.createElement('div'); d.className = 'rm papier';
    d.innerHTML = `<header><h3 class="druck">Sag’s uns</h3><button class="knopf klein leise" data-zu>Schließen</button></header>
<div class="rm-art" role="group" aria-label="Worum geht es?">${ARTEN.map(([k, n]) => `<button class="knopf klein" data-art="${k}">${n}</button>`).join('')}</div>
<textarea rows="5" maxlength="${LANG}" aria-label="Deine Nachricht"></textarea>
<label>Dein Name, wenn du magst <input type="text" maxlength="40" autocomplete="off"></label>
<p class="rm-klein">Mit dabei: Ort im Spiel, Spielzeit, Grafik, Gerät und Browser. Bitte nichts Privates reinschreiben.</p>
<div class="rm-los"><button class="knopf rot" data-los>Abschicken</button></div>`;
    const $ = (s) => d.querySelector(s), feld = $('textarea'), name = $('input'), los = $('[data-los]'); feld.value = entwurf.text; name.value = entwurf.name;
    const mal = () => { for (const b of d.querySelectorAll('[data-art]')) { const an = b.dataset.art === entwurf.art; b.classList.toggle('leise', !an); b.setAttribute('aria-pressed', an); } feld.placeholder = ARTEN.find(([k]) => k === entwurf.art)[2]; los.disabled = feld.value.trim().length < 3; }; mal();
    const ende = () => { if (!R.offen) return; R.offen = false; if (gefragtVon) { S = { ...nachNein(S, Date.now()), nein: S.nein }; sichere(); } /* aufgemacht ist nicht abgelehnt, aber Ruhe ist trotzdem erst mal */ zu(); if (pause) ctx.pause(false); };
    const ab = () => { const text = feld.value.trim(); if (text.length < 3 || !R.offen) return; const post = { id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`, art: entwurf.art, text, name: name.value.trim(), falle: '', umstand: U }; entwurf = { ...entwurf, text: '' }; ende(); absenden(post); };
    feld.addEventListener('input', () => { entwurf.text = feld.value; mal(); }); name.addEventListener('input', () => { entwurf.name = name.value; });
    feld.addEventListener('keydown', (e) => { if (e.repeat && performance.now() - seit < 700) e.preventDefault(); /* die Taste, die den Zettel geöffnet hat, ist noch unten */ if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ab(); } });
    d.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.art) { entwurf.art = b.dataset.art; mal(); } else if ('zu' in b.dataset) ende(); else if ('los' in b.dataset) ab(); });
    const zu = ui.panel(d, { modal: true, eigen: true, onEsc: ende, fokus: ctx.input.finger || ctx.input.lastDevice === 'gamepad' ? $('[data-art]') : feld }); // am Handy soll nicht gleich die Tastatur aufspringen
  };

  // --- Die kleine Frage ---
  const frageWeg = () => { const f = R.fragt; if (!f) return; R.fragt = null; ui.prompt('rueck:ja', null); ui.prompt('rueck:nein', null); f.e.classList.add('raus'); setTimeout(() => f.e.remove(), 260); };
  const frage = (a) => {
    gefragt++; const e = document.createElement('div'); e.className = 'els-toast platte rm-frage'; e.innerHTML = `${ui.icon?.('brief') ?? ''}<span></span>`; e.lastElementChild.textContent = a?.text ?? 'Kurz gefragt: Was fehlt dir in Elbside, oder was klemmt?';
    ui.e.toasts.append(e); R.fragt = { e, uhr: 0, da: false, anlass: a?.was ?? 'Frage beim Spielen' };
  };
  const tasten = (an) => { ui.prompt('rueck:ja', an ? { de: 'Idee oder Fehler melden' } : null, { key: 'talk' }); ui.prompt('rueck:nein', an ? { de: 'Jetzt nicht' } : null, { key: 'skip' }); };
  const geschafft = (was, text) => { anlass = { was, text, t: 0 }; };
  bus.on('minigame:end', (r) => { zuletzt = `Minispiel ${r.id}`; if (!r.quit && !r.failed) { const n = t(ctx.minigames?.byId?.[r.id]?.name); geschafft(zuletzt, n ? `„${n}“ gespielt. Was können wir besser machen?` : null); } });
  bus.on('job:done', (r) => { zuletzt = `Arbeit ${r.id}`; if (r.lohn > 0) geschafft(zuletzt, 'Feierabend. Was können wir an Elbside besser machen?'); });
  bus.on('story:end', (r) => { zuletzt = `Kapitel ${r.id}`; if (r.done) geschafft(zuletzt, 'Kapitel geschafft. Was können wir besser machen?'); });
  bus.on('mission:ende', (r) => { zuletzt = `Mission ${r.id}`; if (r.geschafft) geschafft(zuletzt, 'Mission geschafft. Was können wir besser machen?'); });

  /** frei in der Stadt, nichts läuft, nichts ist offen, niemand ist hinter einem her */
  const frei = () => {
    const M = ctx.menu, P = ctx.player; return ctx.playing && !ctx.paused && !ctx.nurRaum && !ctx.coup && !ctx.rennen?.lauf && !ctx.minigames?.active && !ctx.story?.active && !ctx.missionen?.aktiv && !ctx.missionen?.lauf && !ctx.jobs?.active && !ctx.max?.m && !ctx.fluege?.f && !ctx.ganoven?.flucht?.phase
      && !ctx.traffic?.police?.active && !ctx.traffic?.riding && !ctx.trains?.riding && !ctx.cam?.photo && !/^(plane|heli)$/.test(P?.vehicle?.kind) /* dort lenken dieselben Tasten */ && !(P?.mode === 'vehicle' && ctx.input.lastDevice === 'gamepad') /* „Jetzt nicht“ läge auf dem Licht */ && !ctx.waffe?.an && !ctx.schanzen?.modus && !ctx.neu?.offen && !M?.open && !M?.busy && !M?.kursLaeuft && !M?.erste && !P?.locked && (P?.mode === 'foot' || P?.mode === 'vehicle') && !ui.isOpen?.() && !ui.imFilm?.() && !ui._sub && !ctx.map?.isOpen;
  };
  R.frame = (real) => {
    if (ctx.playing && !ctx.paused) { S.zeit += real; if ((ungesichert += real) > 30) sichere(); }
    if (anlass && !ctx.paused && (anlass.t += real) > FRISCH) anlass = null; if (stumm || R.offen) return; const f = R.fragt, I = ctx.input;
    if (f) {
      const v = ctx.player?.vehicle?.vel, faehrt = v && Math.hypot(v.x, v.z) > 3; if (!ctx.paused) f.uhr += real; if (faehrt || !frei()) { if (!faehrt && f.uhr > 5 && f.da) { S = nachNein(S, Date.now()); gefragt = 2; } /* kam gleich etwas dazwischen oder fährt man los, zählt es nicht, dann darf es noch genau einmal fragen */ sichere(); ruhig = 0; anlass = null; return frageWeg(); }
      if (f.uhr > DAUER) { gefragt = 2; if (f.da) S = nachNein(S, Date.now()); sichere(); return frageWeg(); }
      if (f.uhr < .8) return; /* wer gerade ohnehin drückt, meint nicht uns */ const besetzt = ui.aufforderungen().some((q) => (q.key === 'talk' || q.key === 'skip') && !q.id.startsWith('rueck:')) || ctx.player?.mode === 'foot' && !!(ctx.interact?.cur?.use || ctx.player.angebot?.()) /* E steigt hier auf oder benutzt etwas (interact.js, _umweg) */; tasten(!besetzt); if (besetzt) return; f.da = true; // auf der Taste liegt gerade etwas Näheres
      if (I.pressed('talk')) { I.eat('talk'); gefragt = 2; R.zeig(f.anlass); } else if (I.pressed('skip')) { I.eat('skip'); gefragt = 2; S = nachNein(S, Date.now()); sichere(); frageWeg(); } return;
    }
    if (gefragt > 1 || !frageRegeln(S, Date.now(), anlass)) return; const p = ctx.player?.vehicle?.pos ?? ctx.player?.pos; if (!p) return;
    const steht = Math.hypot(p.x - ox, p.z - oz) < Math.max(.02, 1.5 * real); ox = p.x; oz = p.z; if (!steht || !frei()) { ruhig = 0; return; } if ((ruhig += real) > (anlass ? RUHE : RUHE * 3)) frage(anlass);
  };
  addEventListener('pagehide', () => { if (S.zeit) sichere(); });
  return ctx.rueckmeldung = R;
}
