// Handy und Tablet: eigene Vorgaben, damit das Spiel dort klein lädt und flüssig läuft. Am Rechner ist HANDY false, dann ändert nichts hiervon etwas.
// Ob es ein Handy ist, entscheidet der Lader in index.html (Lader.handy), zum Ausprobieren ?handy=1 oder ?handy=0.
//   vorgaben(gespeichert) -> Einstellungen, die am Handy statt der üblichen gelten
//   Bildmass: Auf „Niedrig“ zeichnet das Spiel direkt auf die Leinwand, gfx/post.js regelt dort nichts. Hier wird die Leinwand gröber, wenn das Handy nicht mitkommt.
//   einrichten(ctx): Vollbild, Bildschirm wach halten, Zoomgesten, Hinweis auf den Home-Bildschirm
export const HANDY = !!globalThis.Lader?.handy;
const PUNKTE = 1.5; // Bildpunkte je Seitenpunkt auf „Niedrig“. Handys haben 2 bis 3,5, mehr als das sieht man in Bewegung kaum

/** Marke handy: Wer vor diesen Vorgaben schon am Handy gespielt hat, bekommt sie einmal. Danach zählt, was in den Einstellungen gewählt wird */
export const vorgaben = (alt = {}) => alt.handy ? {} : { quality: 'low', strom: true, handy: 1 };

export class Bildmass {
  constructor(start = 1) { this.k = Math.min(1, Math.max(.6, +start || 1)); this.fest = false; this.leer(); }
  leer() { this.t = this.n = this.lahm = 0; }
  /** Bildpunkte je Seitenpunkt */
  punkte(d) { return Math.min(d, PUNKTE) * this.k; }
  /** je gezeichnetem Bild: real = Sekunden seit dem letzten, soll = 30 oder 60. true: Das Maß hat sich geändert */
  bild(real, soll) {
    this.t += real; this.n++; if (this.t < 4) return false; const fps = this.n / this.t; this.t = this.n = 0;
    if (this.vor) { const { k, fps: alt } = this.vor; this.vor = null; if (fps < alt * 1.05) { this.k = k; this.fest = true; return true; } } // gröber hat nichts gebracht: Es hängt am Prozessor, dann lieber scharf bleiben
    if (this.fest || this.k <= .6 || fps > soll * .85) { this.lahm = 0; return false; } if (++this.lahm < 2) return false; // ein einzelner Hänger zählt nicht
    this.lahm = 0; this.vor = { k: this.k, fps }; this.k = Math.max(.6, this.k * .85); return true;
  }
}

const allein = () => navigator.standalone === true || !!globalThis.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches;
/** iPhone: Safari kennt dort kein Vollbild, nur den Weg über den Home-Bildschirm. Text für die Einstellungen, null = Vollbild geht ganz normal */
export const ohneVollbild = () => document.documentElement.requestFullscreen ? null : allein() ? 'Läuft schon ohne Browserleiste.' : 'Hier geht Vollbild so: Teilen, dann „Zum Home-Bildschirm“, und Elbside von dort starten. Der Spielstand fängt dort neu an.';

export function einrichten(ctx) {
  const { bus, settings } = ctx; let wach = null, holt = false;
  const halte = async () => { if (wach || holt || document.hidden || !ctx.playing || !navigator.wakeLock) return; holt = true; try { const w = wach = await navigator.wakeLock.request('screen'); w.addEventListener('release', () => { if (wach === w) wach = null; }); } catch { /* Akku fast leer oder verboten */ } holt = false; };
  document.addEventListener('visibilitychange', halte);
  for (const e of ['gesturestart', 'gesturechange']) document.addEventListener(e, (ev) => ev.preventDefault(), { passive: false }); // Safari zoomt sonst die Seite, wenn zwei Daumen gleichzeitig arbeiten
  addEventListener('orientationchange', () => setTimeout(() => dispatchEvent(new Event('resize')), 500)); // iOS meldet die neue Größe manchmal zu früh
  let erst = true; bus.on('play', () => {
    halte(); if (!erst) return; erst = false;
    if (/Android/.test(navigator.userAgent) && settings.vollbild !== false && !allein() && !document.fullscreenElement) document.documentElement.requestFullscreen?.({ navigationUI: 'hide' })?.catch?.(() => {}); // nur Android: Auf dem iPad beendet jedes Wischen nach unten das Vollbild
    if (ohneVollbild() && !allein() && !ctx.save.get('homehinweis')) setTimeout(() => { if (!ctx.playing) return; ctx.save.set('homehinweis', 1); ctx.ui?.toast?.('Mehr Platz ohne Browserleiste: Teilen, dann „Zum Home-Bildschirm“. Am besten gleich, der Spielstand fängt dort neu an.', { ms: 9000 }); }, 12e3);
  });
}
