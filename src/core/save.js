// Spielstand in localStorage unter "elbside.<schlüssel>". Funktioniert auch, wenn nichts gespeichert werden darf.
//   get(k, voreinstellung)  Kaputtes oder Unpassendes (null, Liste statt Objekt, Text statt Zahl) zählt als nicht vorhanden; das Original liegt danach unter "elbside.kaputt.<k>".
//   set(k, wert) -> true, wenn es wirklich auf der Platte liegt. Ist der Speicher voll, weichen zuerst die ältesten Fotos. Hilft das nicht: Ereignis 'save:voll' {key} (einmal je Sitzung).
//   taugt() -> 'ok' | 'voll' | 'gesperrt': merkt sich dieser Browser gerade wirklich etwas?
//   FORM prüft einzelne Einträge Feld für Feld: Ein unbrauchbares Feld fällt weg (dann gilt der Anfangswert), ohne die Pflichtfelder zählt der ganze Eintrag als nicht vorhanden.
//   STAND = Fassung des Spielstands. Ändert sich der Aufbau, STAND erhöhen und in UMZUG[alte Fassung] = (save) => {…} umbauen.
export const STAND = 2, STARTGELD = 250, UMZUG = {
  1: (s) => { const m = s.get('money', null); if (typeof m === 'number') s.set('money', m + 200); }, // Startgeld stieg von 50 auf 250 €: wer schon spielt, bekommt den Unterschied einmal dazu
};
const mem = new Map(), VOR = 'elbside.', BILDER = 'fotos', BLEIBT = new Set(['settings', 'home.lang', 'stand.version']);
const art = (v) => v === null ? 'null' : Array.isArray(v) ? 'liste' : typeof v === 'number' && !Number.isFinite(v) ? 'keine Zahl' : typeof v;
const zahl = (a, b) => (v) => typeof v === 'number' && v >= a && v <= b, KARTE = zahl(-6000, 6000), STUNDE = zahl(0, 24), WETTER = new Set(['clear', 'cloudy', 'rain', 'fog', 'storm', 'snow']);
const FORM = {
  stand: { pflicht: ['x', 'z'], x: KARTE, z: KARTE, y: zahl(-60, 1500), h: Number.isFinite, hour: STUNDE, wetter: (v) => WETTER.has(v), v: (v) => v === null || typeof v === 'object' && typeof v.typ === 'string', art: (v) => v === 'story' || v === 'frei' },
  sky: { pflicht: ['hour'], hour: STUNDE },
};
export class Save {
  constructor(bus) {
    this.bus = bus; this.voll = false; let v = 0; try { v = +localStorage.getItem(VOR + 'stand.version') || 0; } catch { return; } // ohne Speicher gibt es nichts umzuziehen
    if (v < STAND) { for (let i = v; i < STAND; i++) try { UMZUG[i]?.(this); } catch (e) { console.error('[spielstand] Umzug von Fassung', i, e); } this.set('stand.version', STAND); }
  }
  get(key, def) {
    if (mem.has(key)) return this.#pass(key, mem.get(key), def); let s = null; try { s = localStorage.getItem(VOR + key); } catch { /* gesperrt */ } if (s == null) return def;
    let v; try { v = JSON.parse(s); } catch { this.#kaputt(key, s); return def; } const w = this.#pass(key, v, def, s); if (w !== def || w === v) mem.set(key, w); return w;
  }
  /** passt der Wert zur Voreinstellung? Sonst gilt sie. */
  #pass(key, v, def, roh) {
    const F = roh != null && FORM[key]; if (F && v !== null) { const o = typeof v === 'object' && !Array.isArray(v), weg = o ? Object.keys(v).filter((k) => k !== 'pflicht' && F[k] && !F[k](v[k])) : []; if (weg.length) { console.warn(`[spielstand] ${key}: unbrauchbar und verworfen:`, weg.join(', ')); for (const k of weg) delete v[k]; } if (!o || F.pflicht.some((k) => v[k] === undefined)) { this.#kaputt(key, roh); return def; } }
    if (def == null || art(v) === art(def)) return v; const zahl = (w) => typeof w === 'boolean' || typeof w === 'number' && Number.isFinite(w); if (zahl(v) && zahl(def)) return v;
    if (typeof def === 'number' && typeof v === 'string' && v.trim() && Number.isFinite(+v)) return +v; if (roh != null && v !== null) this.#kaputt(key, roh); return def;
  }
  #kaputt(key, s) { console.warn(`[spielstand] ${key} ist unlesbar und wird neu angelegt`); try { localStorage.setItem(VOR + 'kaputt.' + key, s); localStorage.removeItem(VOR + key); } catch { /* voll: dann ohne Sicherung */ } }
  taugt() { const k = 'probe'; const r = this.#schreib(k, 1); if (r !== 'ok') return r; try { const da = localStorage.getItem(VOR + k) === '1'; localStorage.removeItem(VOR + k); return da ? 'ok' : 'gesperrt'; } catch { return 'gesperrt'; } }
  #schreib(key, val) { try { localStorage.setItem(VOR + key, JSON.stringify(val)); return 'ok'; } catch (e) { return e?.name === 'QuotaExceededError' || e?.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e?.code === 22 ? 'voll' : 'gesperrt'; } }
  set(key, val) {
    mem.set(key, val); let r = this.#schreib(key, val);
    if (r === 'voll') { // Fortschritt geht vor Bildern: die älteren Fotos weichen, bis es passt
      const bilder = this.get(BILDER, []); let n = bilder.length; while (r === 'voll' && n > 0) { n = n >> 1; if (this.#schreib(BILDER, bilder.slice(0, n)) === 'gesperrt') break; if (key === BILDER) { r = 'ok'; break; } r = this.#schreib(key, val); }
      if (r === 'voll' && !this.voll) { this.voll = true; this.bus?.emit('save:voll', { key }); }
    }
    this.bus?.emit('save:' + key, val); return r === 'ok';
  }
  reset() { for (const k of [...mem.keys()]) if (!BLEIBT.has(k)) mem.delete(k); try { for (const k of Object.keys(localStorage)) if (k.startsWith(VOR) && !BLEIBT.has(k.slice(VOR.length))) localStorage.removeItem(k); } catch { /* egal */ } this.bus?.emit('save:reset'); }
  get money() { return this.get('money', STARTGELD); }
  addMoney(n, why) { n = Number(n); if (!Number.isFinite(n)) { console.error('[spielstand] Betrag ist keine Zahl:', why); return; } this.set('money', Math.max(0, Math.round((this.money + n) * 100) / 100)); this.bus?.emit('money', { delta: n, total: this.money, why }); }
}
