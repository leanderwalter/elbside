// Coup zu zweit oder zu dritt (ctx.missionen.gemeinsam). Jeder spielt die Szenen auf seinem Rechner, geteilt wird, was zusammengehört:
//   mitmachen     Startet jemand im Raum einen Coup, können die anderen jederzeit einsteigen (Taste „Reden“ oder Blatt „Zusammen spielen“), und zwar in der Szene, in der er gerade ist
//   treff(s, i)   Vor Szenen mit treff: true (Bild ist dort schwarz) warten alle aufeinander, höchstens WARTEN Sekunden oder bis jemand „Nicht warten“ drückt
//   teile(K, art, ding, methode)   Fällt ein Gegner bei einem um, fällt derselbe (gleiche Nummer in der Szene) auch bei den anderen
//   voraus(i)     Wer scheitert, während ein anderer schon weiter ist, wird in die nächste Szene mitgezogen statt neu anzufangen
// Nachrichten (net/zusammen.js, k: 'coup'): { w: 's', m, i, l } Stand, jede Sekunde und bei Änderung, m leer = spielt keinen · { w: 't', m, i, a: 'r' | 'j', n } umgefallen
import { t } from '../../core/i18n.js';
const WARTEN = 90, FRISCH = 6000, VORRANG = 25e3 /* so lange geht eine neue Einladung vor „Ansprechen“ und Ähnlichem, danach umgekehrt */, schlaf = (ms) => new Promise((r) => setTimeout(r, ms)), ganz = (v, b) => Number.isInteger(v) && v >= 0 && v <= b, liste = (l) => l.length > 1 ? `${l[0]} und ${l[1]}` : l[0] ?? '';

export class Gemeinsam {
  constructor(M) { this.M = M; this.ctx = M.ctx; this.i = -1; this.K = null; this.spaet = []; this.bT = 0; }
  get Z() { const Z = this.ctx.zusammen; return Z?.an && Z.raum && Z.leute.size ? Z : null; }
  /** Mitspieler, die gerade denselben Coup spielen (ohne m: irgendeinen) */
  partner(m = this.m?.id) { const l = [], j = performance.now(); if (this.Z) for (const [id, p] of this.Z.leute) { const q = p.coup; if (q && j - q.t < FRISCH && (!m || q.m === m)) l.push({ id, p, name: p.name, m: q.m, i: q.i, l: q.l, frisch: j - q.seit < VORRANG }); } return l; }

  // --- Leitung
  post(id, p, d) {
    if (d.w === 's') {
      if (!d.m) { if (p.coup && this.K && p.coup.m === this.m?.id) this.#sag(`${p.name} ist ausgestiegen.`); p.coup = null; return; } const m = typeof d.m === 'string' ? this.M.alle.get(d.m) : null; if (!m?.coup || !ganz(d.i, m.szenen.length - 1) || !Number.isFinite(d.l)) return;
      const neu = !p.coup || p.coup.m !== d.m || performance.now() - p.coup.t > FRISCH; p.coup = { m: d.m, i: d.i, l: Math.min(100, Math.max(0, d.l)), t: performance.now(), seit: neu ? performance.now() : p.coup.seit }; if (neu && this.K && this.m.id === d.m) { this.#sag(`${p.name} macht mit.`); this.#stand(); } else if (neu && !this.m && d.i < m.szenen.length - 1) this.ctx.ui.toast({ de: `${p.name} startet „${t(m.titel)}“. Du kannst mitmachen: hier oder im Menü unter „Zusammen spielen“.` }, { icon: 'person', ms: 7000 });
    } else if (d.w === 't' && this.K && d.m === this.m.id && d.i === this.i && ganz(d.n, 999) && (d.a === 'r' || d.a === 'j')) { if (!this.#faellt(d.a, d.n)) this.spaet.push({ a: d.a, n: d.n, t: performance.now() }); }
  }
  #sag(text) { this.ctx.ui.toast({ de: text }, { icon: 'person', mission: true }); }
  #stand() { const Z = this.Z; if (Z) Z.raum.sende(this.m ? { k: 'coup', w: 's', m: this.m.id, i: this.i, l: Math.round(this.K?.leben ?? 100) } : { k: 'coup', w: 's', m: '' }); }

  // --- Ablauf (coup.js)
  los(m, i) { this.m = m; this.i = i; this.puls = setInterval(() => this.#stand(), 1000); }
  /** Szene i beginnt, auch jeder neue Anlauf */
  szene(K, i) { this.K = K; this.i = i; this.nr = { r: 0, j: 0 }; this.dinge = new Map(); this.spaet.length = 0; this.#stand(); }
  ende() { clearInterval(this.puls); this.puls = 0; this.K = null; this.i = -1; this.dinge?.clear(); this.#zettel(null); this.m = null; this.#stand(); }
  voraus(i = this.i) { return this.partner().filter((q) => q.i > i); }
  async treff(s, i) {
    this.i = i; this.#stand(); const fehlt = () => this.partner().filter((q) => q.i < i), t0 = performance.now(); if (!fehlt().length || s.auto) return; this.egal = false;
    try { for (let l; (l = fehlt()).length && !this.egal && performance.now() - t0 < WARTEN * 1000;) { this.#zettel(`Warte auf ${liste(l.map((q) => q.name))} …`); const { input } = this.ctx; for (let k = 0; k < 5 && !this.egal; k++) { await schlaf(30); if (performance.now() - t0 > 1200 && (input.pressed('jump') || input.pressed('talk'))) this.egal = true; } s.check(); } } finally { this.#zettel(null); }
  }
  #zettel(text) {
    if (!text) { this.el?.remove(); this.el = null; return; } if (!this.el) { const e = this.el = document.createElement('div'); e.className = 'co-warte'; e.append(document.createElement('b'), document.createElement('button')); e.lastChild.className = 'knopf'; e.lastChild.textContent = 'Nicht warten'; e.lastChild.addEventListener('click', () => { this.egal = true; }); document.body.append(e); }
    if (this.el.firstChild.textContent !== text) this.el.firstChild.textContent = text;
  }

  // --- Gegner
  teile(K, a, ding, wie) {
    if (this.K !== K) return; const n = this.nr[a]++, alt = ding[wie].bind(ding), eintrag = { ding, fern: false, um: (...x) => { eintrag.fern = true; alt(...x); } }; this.dinge.set(a + n, eintrag);
    ding[wie] = (...x) => { const war = ding.tot, r = alt(...x); if (!war && ding.tot && !eintrag.fern && this.K === K && this.partner().length) this.Z?.raum.sende({ k: 'coup', w: 't', m: this.m.id, i: this.i, a, n }); return r; };
  }
  #faellt(a, n) { const e = this.dinge.get(a + n); if (!e) return false; const { K } = this, d = e.ding; if (d.tot || d.fort || K.scheitert) return true; if (K.W.kino.film || d.aktiv === false) return false; if (a === 'r') K.lauf.ronnys++; e.um(); return true; }

  // --- Je Bild (missionen.js)
  bild() {
    const j = performance.now(); if (this.spaet.length) this.spaet = this.spaet.filter((q) => j - q.t < 5000 && !this.#faellt(q.a, q.n)); if (j < this.bT) return; this.bT = j + 250; const { K } = this;
    if (K) { const da = new Set(); for (const q of this.partner()) { const k = 'mit:' + q.id; da.add(k); K.anzeige.balken(k, { name: q.i === this.i ? q.name : `${q.name}: ${t(this.m.szenen[q.i].name)}`, wert: q.l / 100, farbe: q.p.farbe ?? '#4a90c2' }); } for (const k of [...K.anzeige.b.keys()]) if (k.startsWith('mit:') && !da.has(k)) K.anzeige.balken(k, null); }
    this.#einladen();
  }
  /** wen könnte ich jetzt begleiten? */
  offen() { return this.m || !this.M.frei() ? null : this.partner(null).find((q) => q.i < this.M.alle.get(q.m).szenen.length - 1) ?? null; }
  #einladen() {
    const { ui, player: P, interact, playing, paused } = this.ctx, q0 = playing && !paused && !P.locked && !ui.isOpen?.() && (P.mode === 'foot' || P.vehicle && Math.abs(P.vehicle.speed ?? 0) < 4) ? this.offen() : null, q = q0 && (q0.frisch || !interact.cur?.talk) ? q0 : null, text = q && `Mit ${q.name} mitmachen: ${t(this.M.alle.get(q.m).titel)}`;
    if (text !== this.text) { this.text = text; ui.prompt('mission:mit', text ? `[${t(this.ctx.input.label('talk'))}] ${text}` : null, { key: 'talk', label: text }); } this.angebot = q;
  }
  taste() { const { input, interact, ui, player } = this.ctx; if (this.angebot && (this.angebot.frisch || !interact.cur?.talk) && !player.locked && !ui.isOpen?.() && input.pressed('talk')) { input.eat('talk'); this.mitmachen(this.angebot.id); } }
  mitmachen(id) { const q = this.partner(null).find((x) => x.id === id); if (!q || !this.M.frei()) return false; const m = this.M.alle.get(q.m); this.M.start(q.m, { halt: m.szenen[Math.min(q.i, m.szenen.length - 2)].id }); return true; }
}
