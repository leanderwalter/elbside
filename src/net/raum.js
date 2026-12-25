// Der gemeinsame Raum: wer darf mitspielen, wer bekommt welche Farbe, wer gibt Uhrzeit und Wetter vor. Kennt nur die Leitung (transport.js), nichts vom Spiel.
// Einer ist Wirt: wer das Spiel geöffnet hat, danach der jeweils Dienstälteste. Nur er führt die Liste, darum ist auch bei gleichzeitigem Beitritt klar, wer der Vierte ist. Er schickt sie alle zwei Sekunden herum.
// Lädt der Wirt neu (wieder), schaut er erst nach, ob die anderen schon einen neuen haben, und stellt sich dann hinten an; ist nach sechs Sekunden niemand da, macht er wieder auf.
// War jemand eben noch dabei (Absturz, Funkloch), hält oft noch sein eigener Geist den dritten Platz besetzt, bis die Leitung als tot gilt: Dann fragt er 25 Sekunden lang weiter, statt beim ersten „voll“ aufzugeben (wiederda, geduld).
// Finden sich Leute ohne Wirt (er hat neu geladen, ein alter Link), wird es nach vier Sekunden der mit der kleinsten Kennung. Treffen sich zwei Wirte, bleibt der mit den meisten Leuten, bei Gleichstand der mit der kleineren Kennung.
//   new Raum({ code, wirt, wiederda, wer: () => ({ n, ed }), zeit: () => ({ h, w, r }), lokal, verzug, an }).los()
//   an.liste(), an.post(id, d) (nur von Leuten auf der Liste), an.name(id), an.phase(p), an.netz(art)
//   phase: 'laedt' | 'sucht' | 'drin' | 'voll' | 'alt' | 'fehler' | 'zu'
import { FASSUNG, name, kennung, ganz, komma } from './paket.js';
import { verbinde } from './transport.js';

export const PLAETZE = 3; const WETTER = /^[a-z]{3,12}$/, wahl = (v) => v === 'weihnachten' ? v : 'sommer';

export class Raum {
  constructor(o) { this.o = o; this.code = o.code; this.binWirt = !!o.wirt; this.wirt = null; this.ich = null; this.liste = []; this.ep = 0; this.nr = 0; this.da = new Map(); this.phase = 'laedt'; this.seit = performance.now(); this.pech = null; this.zeit = null; this.platzVon = new Map(); this.letzteListe = 0; }
  async los() {
    const { o } = this, an = { da: (id) => this.#da(id), weg: (id) => this.#weg(id), post: (id, d) => this.#post(id, d), pech: (art) => { this.pech = art; o.an.netz(art); } }; let L; try { L = await verbinde({ code: this.code, lokal: o.lokal, verzug: o.verzug, an }); } catch (e) { if (this.zu) return; this.fehler = e.art ?? 'netz'; if (!e.art) console.warn('[zusammen] Verbindung', e); this.#phase('fehler'); return; }
    if (this.zu) { L.weg(); return; } this.L = L; this.ich = L.ich; this.takt = setInterval(() => this.#takt(), 1000); if (this.binWirt && !o.wieder) this.#werdeWirt(); else this.#phase('sucht'); this.start = performance.now(); if (o.wiederda) this.geduld = this.start + 25000; for (const id of this.da.keys()) this.#hallo(id);
  }
  get gast() { return this.phase === 'drin' && this.wirt !== this.ich; }
  hat(id) { return this.liste.some((q) => q.id === id); }
  get andere() { const l = this._an ??= []; l.length = 0; if (this.phase === 'drin') for (const q of this.liste) if (q.id !== this.ich && this.da.has(q.id)) l.push(q.id); return l; }
  person(id) { return this.da.get(id); }
  /** an alle Mitspieler (oder nur an einen) */
  sende(d, id) { if (this.phase !== 'drin' || !this.L) return; const l = id ? this.andere.filter((q) => q === id) : this.andere; if (l.length) this.L.sende(d, l); }
  /** Name oder Edition hat sich geändert */
  melde() { for (const id of this.da.keys()) this.#hallo(id, 'ich'); }
  async weg() { if (this.zu) return; this.zu = true; clearInterval(this.takt); if (this.L) { if (this.da.size) this.L.sende({ k: 'weg' }, [...this.da.keys()]); await new Promise((r) => setTimeout(r, 60)); await this.L.weg(); } this.phase = 'zu'; }

  // ---------------------------------------------------------------- Kommen und Gehen
  #phase(p) { if (this.phase === p) return; this.phase = p; this.o.an.phase(p); }
  #hallo(id, k = 'hallo') { const w = this.o.wer(); this.L?.sende({ k, v: FASSUNG, n: w.n, ed: w.ed, w: this.wirt, p: this.meiner ?? null }, [id]); }
  #da(id) { this.da.set(id, { name: null, ed: null, w: null, seit: performance.now(), wirt: null }); this.pech = null; if (this.L) { this.#hallo(id); if (this.wirt === this.ich) this.#rufe([id]); } }
  #weg(id) { if (!this.da.delete(id)) return; this.#raus(id); }
  #raus(id) {
    if (this.phase !== 'drin' || !this.hat(id)) { if (this.wirt === id) this.wirt = null; return; } this.liste = this.liste.filter((q) => q.id !== id); if (this.wirt === id) { this.wirt = this.liste[0]?.id ?? this.ich; this.letzteListe = performance.now(); if (this.wirt === this.ich) this.zeit = null; } if (this.wirt === this.ich) { this.ep++; this.#rufe(); } this.o.an.liste();
  }
  #werdeWirt() { this.wirt = this.ich; this.zeit = null; this.ep++; this.liste = [{ id: this.ich, platz: this.meiner = this.#frei(this.o.wer().n, this.meiner) }]; this.#phase('drin'); this.#rufe(); this.o.an.liste(); }
  /** kleinste freie Farbe; wer schon einmal da war, bekommt möglichst seine alte */
  #frei(n, p) { const b = new Set(this.liste.map((q) => q.platz)), a = p ?? this.platzVon.get(n); if (a != null && !b.has(a)) return a; for (let i = 0; i < PLAETZE; i++) if (!b.has(i)) return i; return 0; }
  /** Wirt: Liste herumschicken, an alle, die verbunden sind (auch an andere Wirte) */
  #rufe(l = [...this.da.keys()]) { this.letzteListe = performance.now(); if (l.length) this.L?.sende({ k: 'liste', e: this.ep, l: this.liste.map((q) => [q.id, q.platz]), ed: this.o.wer().ed, ...this.o.zeit() }, l); }
  #takt() {
    const j = performance.now(); if (this.zu || this.phase === 'voll' || this.phase === 'alt') return; for (const [id, q] of this.da) if (q.name == null && j - q.seit > 900) this.L.sende({ k: 'wer' }, [id]); /* sein Hallo kam nicht an, etwa weil unsere Seite der Leitung noch nicht fertig war: nachfragen, sonst bliebe er für immer unsichtbar */ if (this.wirt === this.ich) { if (j - this.letzteListe > 1900) this.#rufe(); return; }
    if (this.wirt && j - this.letzteListe > 7000) { this.wirt = null; this.ohne = j; } if (!this.da.size) { this.ohne = null; if (this.binWirt && this.phase === 'sucht' && j - this.start > 6000) this.#werdeWirt(); return; } if (!this.wirt || !this.hat(this.ich)) for (const id of this.da.keys()) this.#hallo(id);
    if (this.wirt) return; this.ohne ??= j; if (j - this.ohne < 4000) return; for (const [id, q] of this.da) if (q.name != null && !q.w && id < this.ich) return; for (const q of this.da.values()) if (q.w && this.da.has(q.w)) return; /* da gibt es schon einen */ this.#werdeWirt();
  }

  // ---------------------------------------------------------------- Post
  #post(id, d) {
    const P = this.da.get(id); if (!P || this.zu || !d || typeof d !== 'object') return; if (d instanceof Uint8Array) { if (this.phase === 'drin' && this.hat(id) && this.hat(this.ich)) this.o.an.post(id, d); return; }
    switch (d.k) {
      case 'hallo': case 'ich': { if (d.k === 'hallo' && d.v !== FASSUNG) { this.L.sende({ k: 'alt' }, [id]); if (this.wirt !== this.ich || this.liste.length < 2) this.#phase('alt'); return; } const n = name(d.n), neu = n !== P.name || wahl(d.ed) !== P.ed; P.name = n; P.ed = wahl(d.ed); P.w = kennung(d.w) ? d.w : null; P.p = ganz(d.p, 0, PLAETZE - 1) ? d.p : null; if (d.k === 'hallo' && this.wirt === this.ich) this.#bitte(id, P); if (neu) this.o.an.name(id); return; }
      case 'wer': return this.#hallo(id, 'ich');
      case 'liste': return this.#gelesen(id, d);
      case 'voll': if ((id === this.wirt || !this.wirt) && performance.now() > (this.geduld ?? 0)) this.#phase('voll'); return;
      case 'alt': if (this.phase === 'sucht') this.#phase('alt'); return;
      case 'weg': this.da.delete(id); return this.#raus(id);
      default: if (this.phase === 'drin' && this.hat(id) && this.hat(this.ich)) this.o.an.post(id, d);
    }
  }
  /** Wirt: jemand möchte mitspielen */
  #bitte(id, P) { if (!this.hat(id)) { if (this.liste.length >= PLAETZE) return this.L.sende({ k: 'voll' }, [id]); const platz = this.#frei(P.name, P.p); this.liste = [...this.liste, { id, platz }]; this.platzVon.set(P.name, platz); this.ep++; this.#rufe(); this.o.an.liste(); } else this.#rufe([id]); }
  #gelesen(id, d) {
    if (!Array.isArray(d.l) || !d.l.length || d.l.length > PLAETZE || !ganz(d.e, 0, 1e6)) return; const l = [], p = new Set(); for (const q of d.l) { if (!Array.isArray(q) || !kennung(q[0]) || !ganz(q[1], 0, PLAETZE - 1) || p.has(q[1]) || l.some((o) => o.id === q[0])) return; p.add(q[1]); l.push({ id: q[0], platz: q[1] }); } if (!l.some((q) => q.id === id)) return; // ein Wirt steht selbst auf seiner Liste
    if (this.wirt && this.wirt !== id) { const wir = this.liste.length, die = l.length, alt = this.wirt; if (this.da.has(alt) || alt === this.ich) { if (die < wir || die === wir && alt < id) return; } this.wirt = null; this.liste = []; } // zwei Wirte: der mit mehr Leuten bleibt, sonst der mit der kleineren Kennung. Nur diese zwei Zahlen zählen, damit beide Seiten gleich entscheiden
    const neuW = this.wirt !== id; this.wirt = id; this.ohne = null; this.letzteListe = performance.now(); this.zeit = { h: komma(d.h, 0, 24) ? d.h : null, w: typeof d.w === 'string' && WETTER.test(d.w) ? d.w : null, r: d.r === 1, ed: wahl(d.ed), t: performance.now() };
    if (!l.some((q) => q.id === this.ich)) { if (this.phase === 'drin') { this.liste = []; this.geduld = performance.now() + 25000; this.#phase('sucht'); this.o.an.liste(); } if (neuW) this.#hallo(id); return; }
    const gleich = !neuW && l.length === this.liste.length && l.every((q, i) => q.id === this.liste[i].id && q.platz === this.liste[i].platz); this.liste = l; this.meiner = l.find((q) => q.id === this.ich).platz; /* bleibt gemerkt, damit die Farbe auch bei einem neuen Wirt dieselbe ist */ for (const q of l) { const P = q.id === this.ich ? this.o.wer().n : this.da.get(q.id)?.name; if (P) this.platzVon.set(P, q.platz); } this.#phase('drin'); if (!gleich) this.o.an.liste();
  }
}
