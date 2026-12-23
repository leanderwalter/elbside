// Autoradio: vier Sender mit eigenen Stücken, im Winter ein fünfter (Adventssender, spielt eine ganze Liste), Moderation als Brabbelstimme mit Untertitel. Wetter und Uhrzeit kommen aus dem Spiel.
import { Musik } from './music.js';
import { ease } from './graph.js';
import { ADVENT } from './weihnacht-radio.js';
const UHR = (h) => { const m = Math.floor(h % 1 * 60 / 5) * 5; return `${Math.floor(h)}:${String(m).padStart(2, '0')} Uhr`; };
const WETTER = { clear: 'Sonne. Wer jetzt noch drin sitzt, ist selber schuld', cloudy: 'Wolken, aber die meinen es nicht so', rain: 'Regen. Die Elbe freut sich', fog: 'Nebel. Die Kirchtürme sind noch da, ehrlich', storm: 'Gewitter. Bitte keine Drachen, keine Leitern, keine Heldentaten', snow: 'Schnee. Autofahren heißt heute Rutschen mit Meinung' };
export const SENDER = [
  { id: 'hammer', name: 'Hammer 95', stück: 'radio_hammer', stimme: 901, sprüche: ['Hammer 95! Der Sender, der hängen bleibt.', 'Hammer 95: Laute, aber laut. Seit fünfhundert Jahren ungefähr.', 'Verkehr: In der Collegienstraße staut sich eine Reisegruppe. Der Regenschirm vorn ist der Chef.', 'Hammer 95! Drei Akkorde und ein Nagel.', 'Gleich bei uns: derselbe Titel noch mal. Nur mit mehr Laute.', 'Suchmeldung: ein Blatt Papier, sehr alt, hört auf „96“. Hinweise bitte an die nächste Tür.', 'Kopfsteinpflaster-Tipp des Tages: Kaffee erst nach der Fahrt.', (c) => `Es ist ${UHR(c.hour)}. Das Wetter: ${WETTER[c.weather] ?? WETTER.clear}.`] },
  { id: 'elbe', name: 'Elbrauschen 96,0', stück: 'radio_elbe', stimme: 902, sprüche: ['Elbrauschen. Immer im Fluss.', 'Der Pegel bei uns: nass. Tendenz: bleibt so.', 'Du hörst Elbrauschen. Atme ein. Atme aus. Grün ist es auch schon länger.', 'Am Schwanenteich meldet ein Schwan Stau. Er ist der Stau.', 'Elbrauschen, wir haben Zeit. Die Fähre auch.', 'Und jetzt vierzig Minuten ohne Refrain.', 'Ein Hörer fragt, ob das schon das Lied ist oder noch die Lüftung. Beides, Jürgen.', (c) => `${UHR(c.hour)} an der Elbe. ${WETTER[c.weather] ?? WETTER.clear}.`] },
  { id: 'zweitakt', name: 'Zweitakt-Welle', stück: 'radio_trabi', stimme: 903, sprüche: ['Zweitakt-Welle! Eins, zwei, und es raucht.', 'Grüße gehen raus an alle, die im dritten Gang losgefahren sind.', 'Polizeihauptmeister Bolle bittet: nicht im Halteverbot frühstücken. Da frühstückt er.', 'Gewinnspiel! Wer zuerst anruft, gewinnt einen Keilriemen. Gebraucht, aber geliebt.', 'Bei Käthes Eck gibt es wieder Bratwurst. Das war keine Werbung, das war ein Notruf.', 'Unser Wunschtitel kommt von Horst. Horst wünscht sich, dass Ruhe ist. Hier ist Polka!', 'Zweitakt-Welle: Wir laufen auch ohne Choke. Meistens.', (c) => `Beim nächsten Knattern ist es ${UHR(c.hour)}. Wetter: ${WETTER[c.weather] ?? WETTER.clear}.`] },
  { id: 'schnabel', name: 'Radio Schnabel', stück: 'radio_schwan', stimme: 904, sprüche: ['Radio Schnabel. Bumm, bumm, quak.', 'Am Mikrofon heute: Martin. Er sagt: Chhhh.', 'Wer Papier im Auto hat: Fenster zu. Sofort.', 'Radio Schnabel, die ganze Nacht. Auch mittags.', 'Der Drop kommt gleich. Bitte ein Brötchen bereithalten.', 'Hörertelefon! Ja, hallo? … Quak? … Finden wir auch.', 'Dieses Lied hat hundertachtundzwanzig Schläge pro Minute und eine Ente.', (c) => `${UHR(c.hour)}. ${WETTER[c.weather] ?? WETTER.clear}. Uns egal, wir sind wasserdicht.`] },
  ADVENT, // nur im Winter, siehe zahl
];
export class Radio {
  constructor(A) { this.A = A; this.an = false; this.i = 0; this.z = 0; this.last = -1; this.letzte = []; }
  get sender() { return this.an ? SENDER[this.i] : null; }
  /** so viele Sender empfängt man gerade */
  get zahl() { return SENDER.length - (this.A.advent?.an ? 0 : 1); }
  /** nächstes Stück; Sender mit einer Liste spielen sie der Reihe nach */
  #stück(S, fade) { const L = S.stück; this.M.onend = Array.isArray(L) ? () => { if (this.an && SENDER[this.i] === S) this.#stück(S, .3); } : null; this.seit = 0; this.M.play(Array.isArray(L) ? L[this.nr = ((this.nr ?? -1) + 1) % L.length] : L, { fade, seed: 1 + Math.floor(this.A.ac.currentTime / 40) }); }
  einschalten(i = this.i) { const { A } = this; this.i = (i % this.zahl + this.zahl) % this.zahl; this.an = true; this.M ??= new Musik(A.ac, A.g, A.bank, A.g.radio); const S = SENDER[this.i]; A.play('static', { vol: .7, ui: true }); this.#stück(S, .5); this.z = 2.2; this.erste = true; ease(A.g.radio.gain, .8, A.ac, .1); return S; }
  aus() { if (!this.an) return; this.an = false; this.M?.play(null, { fade: .35 }); this.h?.stop(.1); }
  sagen(S, text) { const { A } = this, { ui, settings } = A.ctx; const h = this.h = A.voice(S.stimme, text, { radio: true, max: 7.5 }); if (settings?.subtitles !== false && !ui?.isOpen?.()) try { ui?.subtitle?.(S.name, text, Math.max(2600, h.duration * 1000 + 900))?.catch?.(() => {}); } catch { /* ohne Untertitel */ } return h; }
  tick(dt) {
    if (!this.M) return; this.M.tick(); if (!this.an) return; if (Array.isArray(SENDER[this.i].stück) && (this.seit += dt) > 125) this.#stück(SENDER[this.i], 2.5); if ((this.z -= dt) > 0) return; const { A } = this, S = SENDER[this.i]; if (A.now < A.redetBis + 2.5 || A.ctx.ui?.isOpen?.()) { this.z = 3; return; } // Gespräche gehen vor
    let k = 0; if (!this.erste) { do k = Math.random() * S.sprüche.length | 0; while (this.letzte.includes(S.id + k)); } this.letzte.push(S.id + k); if (this.letzte.length > 5) this.letzte.shift(); this.erste = false; const x = S.sprüche[k], t = typeof x === 'function' ? x({ hour: A.ctx.sky?.hour ?? 12, weather: A.ctx.sky?.weather }) : x; this.sagen(S, t); this.z = 26 + Math.random() * 24;
  }
}
