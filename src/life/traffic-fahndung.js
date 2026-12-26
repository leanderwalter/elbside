// Fahndung Stufe 1 bis 4: gehört Bolle (traffic-police.js, police.f). Stufe 1 ist Bolle allein wie immer; ab Stufe 2 (hart = true) führt diese Datei die Verfolgung:
//   2 zwei Streifen, die abdrängen    3 dazu Rammen und Straßensperren voraus (Wagen quer, Kegel, Nagelband, immer mit Lücke)    4 dazu das SEK aus Dessau (schwarzer Transporter) und der Hubschrauber
// Die Stufe kommt aus der Akte (Punkte je Tat, SCHWELLE). Sie steigt nur im freien Spiel (frei()); in Geschichte, Mission, Schicht, Rennen, Schnellkurs bleibt es bei Stufe 1.
// Sieht den Spieler niemand mehr, blinken die Sterne, die Wagen suchen am letzten bekannten Ort, und die Stufe fällt nach und nach. Gestellt ab Stufe 2: Strafe GELD, aufgewacht wird vor dem Revier.
//   insMenue() Flucht ins Startmenü kostet die Strafe   tat(g) Punkte   verlange(n, grund) mindestens Stufe n (Fluchtwagen, story/ganoven-flucht.js)   sperrt() -> Satz, wenn Teleport gerade nicht geht, sonst null   ergeben() sofort gestellt
// Ereignisse: police:stufe {stufe, alt}. Zusätzlich zu police:start/end/fine aus traffic-police.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wrap, clamp } from './traffic-net.js';
import { FAHNDUNG as T, GROB, aus } from './traffic-texte.js';
import './traffic-fahndung.css';
const { sin, cos, abs, max, min, hypot, atan2, sign, random, PI } = Math;
const SALVE = 1.7;
export const SCHWELLE = [0, 0, 1, 2.5, 4.5], GELD = [0, 120, 250, 500, 900];
const WAGEN = [0, 1, 2, 2, 3], SICHT = [130, 60, 70, 85, 105] /* so weit sehen sie, m */, FRIST = [0, 12, 10, 14, 18], NAECHST = 8; // Verfolger je Stufe; s außer Sicht bis zum ersten Stern, danach je Stern
const HOECHST = [28, 28, 31, 35, 38] /* m/s auf der Fährte */, A_ = { x: 0, z: 0 }, B_ = { x: 0, z: 0 }, C_ = { x: 0, z: 0 };
const LAUF = [4.9, 4.9, 5.4, 6, 6.5], SPURT = [0, 0, 7.6, 8.3, 8.8], M = 128 /* Punkte der Fährte, alle 2,5 m */, KEGEL = 14;
const REVIER = { x: -87.5, z: -358 }; // Juristenstraße 13 A, data/buildings/9_7.json
const STERN = (() => { let s = ''; for (let i = 0; i < 10; i++) { const r = i % 2 ? 4.4 : 10, a = i / 5 * PI; s += `${i ? 'L' : 'M'}${(sin(a) * r).toFixed(1)} ${(-cos(a) * r).toFixed(1)}`; } return `<svg viewBox="-11 -11 22 22" aria-hidden="true"><path d="${s}Z"/></svg>`; })();
const farbe = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), k = new THREE.Color(c); for (let i = 0; i < n; i++) k.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g.index ? g.toNonIndexed() : g; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _d = new THREE.Vector3(), UNTEN = new THREE.Vector3(0, -1, 0);

export class Fahndung {
  constructor(B) {
    this.B = B; this.V = B.v; this.ctx = B.ctx; this.akte = 0; this.stufe = 0; this.hart = this.suche = false; this.E = []; /* Verfolger: { c, rolle, seite, d, sicht, … } */ this.sperren = []; this.reste = []; this.L = { x: 0, y: 0, z: 0 }; // zuletzt gesehen
    this.X = new Float32Array(M); this.Z = new Float32Array(M); this.n = this.bis = 0; this.takt = this.rT = this.fort = this.sinkt = this.still = this.puste = this.rand = 0; this.nahst = 1e9; this.kegel = []; this.schussT = this.wuchtT = 0;
    this.grobId = null; this.grobT = this.salveT = this.luftT = -99; this.salve = 0;
  }
  /** Freies Spiel? Nur dann wird es schlimmer als Bolle allein */
  frei() { const { ctx } = this; return !!ctx.playing && !(ctx.minigames?.active || ctx.story?.active || ctx.missionen?.aktiv || ctx.missionen?.lauf || ctx.coup || ctx.nurRaum || ctx.jobs?.active || ctx.fluege?.f || ctx.max?.m || ctx.rennen?.lauf || ctx.menu?.kursLaeuft || this.V.riding); }
  schule(p) { return !!this.ctx.peds?.schule?.(p.x, p.z); }

  // --- Stufe ---
  tat(g) { if (!this.frei()) return; this.akte = min(9, this.akte + g); if (this.B.active) this.pruefen(); }
  /** Schüsse zählen höchstens einmal je Sekunde: Eine Salve ist eine Tat */
  schuss() { const t = this.ctx.time.now, W = this.ctx.waffe; if (W?.an && W.art?.art !== 'krass') this.grobId = null; else this.grobes(); if (t < this.schussT) return; this.schussT = t + 1; this.tat(.1); }
  grobes() { const W = this.ctx.waffe; if (W?.an && W.art?.art === 'krass') { this.grobId = W.art.id; this.grobT = this.ctx.time.now; } }
  /** Grobe Waffe (waffen-arten.js, art 'krass'), mit der in den letzten 20 s geschossen wurde, sonst null */
  grob() { return this.ctx.time.now - this.grobT < 20 ? this.grobId : null; }
  /** Spruch zur groben Waffe, sonst einer aus L */
  spruch(L, p = 1) { const G = GROB[this.grob()]; return aus(G && random() < p ? G : L); }
  /** jemand liegt. Grobes zählt mehr, aber was auf einmal zehn Leute umlegt, bleibt eine Tat: höchstens SALVE Punkte je 2 s */
  treffer(g) { this.grobes(); if (!this.grob()) return this.tat(g); const t = this.ctx.time.now; if (t > this.salveT) { this.salveT = t + 2; this.salve = 0; } const k = min(g * 1.6, SALVE - this.salve); if (k > 0) { this.salve += k; this.tat(k); } }
  /** Knall mitten unter Leuten zählt auch ohne Treffer. Der Luftschlag ruft gleich das SEK; draußen auf dem Acker stört keiner */
  knallt(e) {
    const id = this.grob(), t = this.ctx.time.now; if (!id || e.auto || !(this.ctx.peds?.list ?? []).some((q) => hypot(q.pos.x - e.x, q.pos.z - e.z) < 120)) return; if (id !== 'luftschlag') return this.treffer(.7); if (t > this.luftT && this.frei()) { this.luftT = t + 20; this.verlange(4, 'waffe'); }
  }
  pruefen() { if (this.B.phase === 'gespraech') return; /* gestellt ist gestellt: Was noch in der Luft ist (Rakete, Luftschlag), macht aus dem Gespräch keine Großfahndung */ const n = this.akte >= SCHWELLE[4] ? 4 : this.akte >= SCHWELLE[3] ? 3 : this.akte >= SCHWELLE[2] ? 2 : 1; if (n > this.stufe) this.setze(n); }
  /** Mindestens Stufe n, auch ohne Zeugen: Fährt noch keiner nach, kommt gleich jemand */
  verlange(n, grund = 'klau') { const B = this.B; if (!this.frei()) return false; this.akte = max(this.akte, SCHWELLE[n]); B.locker = false; B.ruhe = 0; if (B.active) { this.pruefen(); return true; } B.grund = B.rufgrund = grund; B.notruf = 2; B.anruf = 2.5; B.grenze = 430; return true; }
  setze(n) {
    const alt = this.stufe, { ui, bus, audio } = this.ctx; this.stufe = n; if (n > 1) this.hart = true; if (n > alt && n > 1) { this.suche = false; this.fort = min(this.fort, -6); /* erst mal herkommen lassen */ ui.banner?.({ de: `Fahndung Stufe ${n}` }, { de: aus(T.stufe[n]) }, { ms: 2800 }); this.sagt(n > 3 ? 'SEK Dessau (Funk)' : 'Bolle (Megafon)', aus(T.start[n]), 3400); audio.play?.('siren', { vol: .22, rate: 1.12 }); this.sT = 5; this.hT = 4; this.nT = .4; this.B.wort = 8; if (this.B.c) this.B.c.platt || (this.B.locker = false); }
    this.rollen(); this.zeig(n > alt); bus.emit('police:stufe', { stufe: n, alt });
  }
  sagt(wer, text, ms = 3200) { this.ctx.ui.subtitle?.(wer, text, ms); }
  /** Bolle fährt los -> true, wenn es gleich mit Stufe 2 oder mehr anfängt */
  beginn(c) { this.hart = this.suche = false; this.stufe = 0; this.fort = -8; this.still = this.sinkt = 0; this.n = this.bis = 0; this.E.length = 0; this.nimm(c); this.zuletzt(); this.dauer = 0; if (this.frei()) this.pruefen(); if (this.stufe < 1) this.setze(1); return this.stufe > 1; }
  ende(art) {
    for (const U of [...this.E]) this.lass(U.c, U.c !== this.B.c); for (const S of this.sperren) this.abbauen(S); this.sperren.length = 0; const alt = this.stufe; this.stufe = 0; this.hart = this.suche = false; this.best = null; if (this.heli) this.heli.ab = 1; if (art !== 'getroffen') this.akte = 0; this.zweit?.stop?.(); this.zweit = null; this.zeig(); if (alt) this.ctx.bus.emit('police:stufe', { stufe: 0, alt });
  }
  /** Teleport, Schnellreise: nicht mit Blaulicht im Nacken */
  sperrt(fahren = false) { return this.B.active || this.warnt() ? aus(fahren ? T.mitfahren : T.reise) : null; }
  /** Aus der Verfolgung ins Startmenü: kein Schleichweg, die Rechnung kommt unter der Tür durch */
  insMenue() { const { B } = this, { save, ui } = this.ctx; if (!B.active || B.phase === 'gespraech') return; const n = Math.floor(min(save.money ?? 0, this.stufe > 1 ? GELD[this.stufe] : clamp(B.summe, 10, 60))); if (this.frei() && n > 0) { save.addMoney(-n, { de: 'Strafe von Bolle' }); ui.toast?.({ de: `Ins Menü geflohen. Bolle hat die Rechnung unter der Tür durchgeschoben: ${n} €.` }, { icon: 'auto', ms: 6000 }); } B.anruf = 0; B.schluss('abbruch'); }
  /** Angerufen ist schon, gekommen noch keiner: Die Sterne pulsieren. Zählt nur bei Schlimmem, nicht bei Kleinkram */
  warnt() { return !this.B.active && this.B.anruf > 0 && (this.B.notruf ?? 0) > .05 && ['waffe', 'fussgaenger', 'klau'].includes(this.B.rufgrund) && this.frei(); }

  // --- Verfolger ---
  nimm(c) { const U = { c, rolle: 'h', seite: 1, d: 999, sicht: false, rt: 0, klemmt: 0, weich: 0, wt: 0, ti: 0, ramT: 2, ramm: 0, drT: 0, fern: 0 }; c.fe = U; c.fest = c.siren = true; c.stop = c.warn = false; c.hold = null; c.v.showDriver = true; this.E.push(U); this.rollen(); return U; }
  /** Wieder ein gewöhnlicher Wagen; ueber: gehört nicht in den Verkehr und verschwindet, sobald niemand hinsieht */
  lass(c, ueber = true) { const i = this.E.findIndex((U) => U.c === c); if (i >= 0) this.E.splice(i, 1); if (c.fe?.spur) c.v.kinematic = false; c.fe = null; if (c.off || c.v.removed) return; if (ueber) { c.siren = c.jagd = c.stop = c.warn = c.fest = false; c.route = null; c.limit = 0; c.v.showDriver = true; if (c.mode === 'phys') this.V.neuerWeg(c); this.reste.push({ c }); } this.rollen(); }
  /** Ausgefallen (zerschossen, versenkt, ausgebrannt): bleibt liegen, räumt Bolle später weg (leeren) */
  liegt(c) { const i = this.E.findIndex((U) => U.c === c); if (i >= 0) this.E.splice(i, 1); if (c.fe?.spur) c.v.kinematic = false; c.fe = null; if (c.off || c.v.removed) return; c.jagd = false; c.leer = c.fest = c.stop = c.siren = true; c.v.showDriver = false; (this.B.leere ??= []).push(c); this.rollen(); }
  rollen() { let s = -1, h = false; for (const U of this.E) { if (U.c.kind === 'transporter') { U.rolle = 'v'; continue; } if (this.stufe > 2 && !h) { h = true; U.rolle = 'h'; continue; } U.rolle = this.stufe > 1 ? 's' : 'h'; U.seite = s; s = -s; } }
  /** Der erste Wagen fällt aus: Der nächste übernimmt -> true */
  ersatz(c) {
    const B = this.B; let b = null; for (const U of this.E) if (U.c !== c && !U.c.off && (!b || U.d < b.d)) b = U; if (!b) return false; const an = !!B.sirene; B.heulen(false); B.c = b.c; B.phase = 'jagd'; B.fuss = null; B.still = 0; b.c.stop = false; if (an || this.hart) B.heulen(true); return true;
  }
  /** je .25 s: Kandidaten für Nachschub messen, den mit der kürzesten Anfahrt nehmen */
  nachschub(dt, p) {
    if (this.E.length >= WAGEN[this.stufe] || this.suche) { this.best = null; return; } const V = this.V, N = V.net, sek = this.stufe > 3 && !this.E.some((U) => U.c.kind === 'transporter'), q = N.nearest(p.x, p.z, 200); if (!q) return; const L = sek ? [] : V.cars.filter((c) => c.kind === 'polizei' && !c.off && !c.fest && !c.leer && c.mode === 'rail' && hypot(c.F.x - p.x, c.F.z - p.z) < 200), c = L[0] ?? null, S = c ? null : V.stelle(this.vor(p, 45), 190, 6, false, false);
    if (c || S) { const r = N.route(c ? V.letzte(c) : S.d, q.d); if (r) { let w = c ? -60 : 0; for (const d of r) w += N.edge(d).len; if (!this.best || w < this.best.w || hypot(this.best.x - p.x, this.best.z - p.z) > 70) this.best = { w, c, S, x: p.x, z: p.z }; } }
    if ((this.nT -= dt) > 0 || !this.best) return; const b = this.best; this.best = null; if (b.w > 330 + (this.zoeg = (this.zoeg ?? 0) + 25)) return; let k = b.c; if (k) { if (k.off || k.fest || k.v.removed || k.mode !== 'rail') return; } else { const o = b.S; if (!V.sim.free(N.lane(o.d, o.k), o.s, 6) || !V.verdeckt(o.x, this.ctx.world.height(o.x, o.z) + 1.1, o.z, 60)) return; k = V.bauen(sek ? 'transporter' : 'polizei', sek ? { color: '#16181b' } : {}); if (!k) return; V.stellen(k, o.d, o.k, o.s, 9); if (sek) this.schildern(k.v); }
    this.zoeg = 0; this.nT = 2.5; this.nimm(k); if (sek) this.sagt('SEK Dessau (Funk)', aus(T.sek), 3400);
  }
  /** Punkt m Meter voraus: Wer von vorn kommt, muss nicht erst aufholen */
  vor(p, m) { const w = this.ctx.player.vehicle, u = w && hypot(w.vel.x, w.vel.z); return u > 5 ? { x: p.x + w.vel.x / u * m, z: p.z + w.vel.z / u * m } : p; }
  /** Aufschrift und Blaulicht für den Transporter: ein gemeinsamer Aufsatz, der mitfährt */
  schildern(v) {
    if (!this.schild) { const c = document.createElement('canvas'); c.width = 640; c.height = 248; const g = c.getContext('2d'); g.fillStyle = '#16181b'; g.fillRect(0, 0, 640, 248); g.fillStyle = '#eef0ee'; g.textAlign = 'center'; g.font = '900 112px "Arial Narrow", Arial, sans-serif'; g.fillText('SEK DESSAU', 320, 132, 600); g.font = '400 36px Arial, sans-serif'; g.fillText('(noch in Ausbildung)', 320, 198); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const w = 2.5, h = .97, a = [1, -1].map((k) => new THREE.PlaneGeometry(w, h).rotateY(k * PI / 2).translate(k * 1.014, 1.55, .92)); const o = this.schild = new THREE.Group(); o.add(new THREE.Mesh(mergeGeometries(a), new THREE.MeshStandardMaterial({ map: t, roughness: .55 }))); this.blau = new THREE.Mesh(new THREE.BoxGeometry(1.1, .14, .24).translate(0, 2.58, -1.1), new THREE.MeshBasicMaterial({ color: '#2f6bff' })); o.add(this.blau); for (const m of o.children) m.castShadow = false; for (const x of a) x.dispose(); } v.object3d.add(this.schild); this.schildV = v;
  }
  tot(c) { const v = c.v; return c.off || v.removed || v.health <= 0 || v.wrack || v.brennt > 0 || (v.sinking ?? 0) > 2; }

  // --- je Bild ---
  update(dt) {
    const { B } = this; if ((this.rT -= dt) < 0) { this.rT = 1; this.raeumen(); if (!B.active && !(B.anruf > 0)) this.akte = max(0, this.akte - .02); } if (this.heli) this.fliegen(dt); if (this.kegel.length) this.kegeln(dt); if (this.flach) this.schlingern(dt); if (this.schildV) this.blau.material.color.setHex(this.stufe && (this.ctx.time.now * 5 | 0) % 2 ? 0x5f96ff : 0x14264d);
    if ((this.takt -= dt) > 0) return; const z = .25 - this.takt; this.takt = .25; if (B.active) this.schritt(min(z, .5)); else if (this.stufe || this.el && !this.el.hidden || this.warnt()) this.zeig();
  }
  zuletzt() { const P = this.ctx.player, p = P.vehicle?.pos ?? P.pos; this.L.x = p.x; this.L.y = p.y; this.L.z = p.z; }
  /** Fährte des Spielers: danach fahren die, die ihn gerade nicht sehen */
  faehrte(p) { const i = (this.n - 1 + M) % M; if (this.n && hypot(this.X[i] - p.x, this.Z[i] - p.z) < 2.5) return; if (this.n && hypot(this.X[i] - p.x, this.Z[i] - p.z) > 40) this.n = 0; this.X[this.n % M] = p.x; this.Z[this.n % M] = p.z; this.n++; }
  schritt(dt) {
    const { B, ctx } = this, P = ctx.player, w = P.vehicle, p = w?.pos ?? P.pos, sp = hypot(w?.vel.x ?? P.vel.x, w?.vel.z ?? P.vel.z), frei = this.frei(); if (this.hart && !frei) return B.stop(); this.dauer += dt; this.faehrte(p); let seh = false; if (B.phase === 'gespraech') return; const drin = B.haus > 0; /* im Schulhaus sieht ihn von draußen niemand: So wird aus der Jagd die Suche, und die geht aus */
    for (let i = this.E.length - 1; i >= 0; i--) { const U = this.E[i], c = U.c, q = c.v.pos; if (this.tot(c)) { if (this.hart) this.tat(.25); if (c === B.c) { if (!this.ersatz(c)) { this.liegt(c); this.E.length = 0; B.c = null; B.schluss('getroffen'); B.ruhe = 0; B.notruf = 2; B.anruf = 9; B.rufgrund = 'waffe'; return; } } this.liegt(c); continue; } U.d = hypot(q.x - p.x, q.z - p.z); U.sicht = !drin && (U.d < 9 || U.d < (this.hart ? SICHT[this.stufe] : 130) && B.frei(c, p, U.d)); if (U.sicht) seh = true; }
    if (!this.hart) { if (frei && !B.locker && B.phase === 'jagd' && this.E[0]?.sicht && this.E[0].d < 70 && sp > 5) { this.akte += dt / 70; this.pruefen(); } this.zeig(); return; }
    const m = B.mann; if (!drin && m && !m.tot) { const D = hypot(m.x - p.x, m.z - p.z); if (D < 3 || D < 60 && B.sichtlinie(m, p, D)) seh = true; } if (!drin) for (const S of this.sperren) if (S.mann && !S.mann.tot && !S.mann.liegt) { const D = hypot(S.mann.x - p.x, S.mann.z - p.z); if (D < 45 && B.sichtlinie(S.mann, p, D)) seh = true; } if (!drin && this.heli?.sieht) seh = true;
    if (seh) { this.fort = 0; if (this.suche) { this.suche = false; this.sagt('Bolle (Megafon)', aus(T.da), 2600); this.sT = max(this.sT, 4); } this.zuletzt(); this.bis = this.n; if (sp > 4) { this.akte += dt / 200; this.pruefen(); } }
    else if ((this.fort += dt) > 2.5 && !this.suche) { this.suche = true; this.sinkt = 0; this.frist = FRIST[this.stufe]; this.sagt('Bolle (Megafon)', aus(drin ? T.haus : T.weg), 3000); for (const U of this.E) U.rt = 0; }
    if (this.suche && (this.sinkt += dt) > this.frist) { this.sinkt = 0; this.frist = NAECHST; if (this.stufe < 2) { this.zeig(); return B.entkommen(); } const n = this.stufe - 1; this.akte = SCHWELLE[n] ?? 0; this.sagt('Leitstelle', aus(T.sinkt), 2800); this.setze(n); while (this.E.length > WAGEN[n]) { const U = this.E.filter((u) => u.c !== B.c).sort((a, b) => (b.c.kind === 'transporter') - (a.c.kind === 'transporter') || b.d - a.d)[0]; if (!U) break; this.lass(U.c); } }
    for (const U of [...this.E]) this.fuehre(U, dt, p); const H = this.E.find((U) => U.c === B.c), nah = this.E.reduce((a, U) => !a || U.d < a.d ? U : a, null); if (B.phase === 'jagd' && H && nah && nah !== H && nah.d < H.d - 25) { this.ersatz(H.c); }
    this.nachschub(dt, p); this.sperrt_(dt, p, sp, w); if (this.stufe > 3 && !this.heli && !this.schule(p) && (this.hT -= dt) < 0) this.ruftHeli(p); this.zeig();
    if ((this.wT = (this.wT ?? 9) - dt) < 0 && !this.suche && nah && nah.d < 90) { this.wT = 9 + random() * 7; const r = random(); if (this.stufe > 3 && r < .55) this.sagt('SEK Dessau (Funk)', aus(T.sek), 3600); else if (this.heli && r < .75) this.sagt('Libelle (Funk)', aus(T.heli), 3400); else this.sagt('Bolle (Megafon)', this.spruch(w ? T.bolle : T.zuFuss, .6), 3200); }
  }
  /** Einen Wagen führen: weit weg über das Straßennetz, in Sicht mit eigener Lenkung, suchend am letzten bekannten Ort */
  fuehre(U, dt, p) {
    const { V, B } = this, c = U.c, N = V.net; if (c === B.c && B.phase !== 'jagd') return; c.stop = false; if (U.d > 230 || U.d > 125 && !U.sicht && !this.suche) { if ((U.fern += dt) > 3 && (c !== B.c || this.ersatz(c))) return this.lass(c); } else U.fern = 0;
    if (U.spur) return; if (!this.suche && U.d > 26 && this.aufSpur(U, p, dt)) return;
    if (c.mode === 'rail') { if ((U.sicht && U.d < 40 || U.d < 30 && this.fort < 3) && abs(c.v.pos.y - p.y) < 5) { V.loesen(c); c.jagd = true; U.klemmt = 0; U.ti = max(0, this.n - (U.d / 2.5 | 0) - 3); return; } }
    else if (c.jagd) { const spur = U.sicht || !this.suche && U.d < 90 && this.fort < 5; if (spur && U.d < 130 && U.klemmt < 3) return; c.jagd = false; U.klemmt = 0; U.rt = 0; if (V.verdeckt(c.v.pos.x, c.v.pos.y + 1, c.v.pos.z, 30) || U.d > 110) { const q = N.nearest(c.v.pos.x, c.v.pos.z, 90); if (q && V.sim.free(N.lane(q.d, 0), q.s, c.l)) { V.sim.lift(c); V.stellen(c, q.d, 0, min(q.s, N.lane(q.d, 0).len), 8); c.siren = true; } } else V.neuerWeg(c); }
    else if (U.sicht && U.d < 60 && !(c.stun > 0)) { c.jagd = true; U.ti = max(0, this.n - 2); return; }
    if ((U.rt -= dt) > 0) return; U.rt = this.suche ? 4 : 2; const r = this.suche ? 70 : 0, o = this.suche ? this.L : p; V.goto(c, o.x + (random() - .5) * r * 2, o.z + (random() - .5) * r * 2);
  }
  /** Auf die Fährte setzen: wer dicht an ihr ist, gleitet hinüber; wer weit weg und ungesehen ist, taucht ungesehen dahinter wieder auf. So reißt die Jagd nicht an jedem parkenden Laster ab */
  aufSpur(U, p, dt) {
    const c = U.c, v = c.v, n = this.n - 1, a = max(0, this.n - M + 2); if (n - a < 10) return false; let b = -1, m = 8; for (let i = a; i < n - 7; i++) { const d = hypot(this.X[i % M] - v.pos.x, this.Z[i % M] - v.pos.z); if (d < m) { m = d; b = i; } }
    const t = b < 0 ? 0 : min(b + 2, n - 1), h = b < 0 ? 0 : atan2(-(this.X[t % M] - this.X[b % M]), -(this.Z[t % M] - this.Z[b % M])); if (b >= 0 && abs(wrap(h - v.heading)) < 1 && abs(v.pos.y - p.y) < 25) { U.vs = max(4, abs(c.mode === 'rail' ? c.u : v.speed)); U.ox = v.pos.x - this.X[b % M]; U.oz = v.pos.z - this.Z[b % M]; }
    else { if (b < 0 && this.fort > 0) return false; /* wer uns verloren hat, taucht nicht aus dem Nichts wieder auf */ U.weit = U.d > 75 && this.V.verdeckt(v.pos.x, v.pos.y + 1, v.pos.z, 45) ? (U.weit ?? 0) + dt : 0; if (U.weit < 1.6) return false; b = -1; for (let i = n - 24 - (random() * 10 | 0); i > a; i -= 4) { const x = this.X[i % M], z = this.Z[i % M]; if (hypot(x - p.x, z - p.z) > 50 && this.V.verdeckt(x, this.ctx.world.height(x, z) + 1.2, z, 40) && !this.E.some((o) => o !== U && hypot(o.c.v.pos.x - x, o.c.v.pos.z - z) < 9)) { b = i; break; } } if (b < 0) return false; const w = this.ctx.player.vehicle; U.vs = max(8, w ? hypot(w.vel.x, w.vel.z) : 0); U.ox = U.oz = 0; v.pos.x = this.X[b % M]; v.pos.z = this.Z[b % M]; v.pos.y = this.ctx.world.height(v.pos.x, v.pos.z); v.heading = atan2(-(this.X[(b + 1) % M] - v.pos.x), -(this.Z[(b + 1) % M] - v.pos.z)); }
    this.V.loesen(c); v.kinematic = true; U.spur = true; U.ts = b; U.weit = 0; c.jagd = true; c.stun = 0; c.stop = false; return true;
  }
  /** Der Fährte nach, Lage kommt von hier; nah dran übernimmt die freie Lenkung */
  folge(U, dt) {
    const c = U.c, v = c.v, W = this.ctx.world, pl = this.ctx.player, w = pl.vehicle, n = this.n - 1, ende = this.suche ? min(this.bis, n) : n; if (!v.kinematic) { U.spur = false; return; } if (U.ts < this.n - M + 2) U.ts = this.n - M + 2; const rest = (ende - U.ts) * 2.5, zv = w?.vel ?? pl.vel, vs = hypot(zv.x, zv.z);
    if (!this.suche && (U.d < 20 || rest < 14) || this.suche && rest < 5) { U.spur = false; v.kinematic = false; v.vel.set(-sin(v.heading) * U.vs, 0, -cos(v.heading) * U.vs); if (this.suche) { c.jagd = false; U.rt = 0; this.V.neuerWeg(c); } return; }
    const P = (s, o) => { const i = clamp(s, max(0, this.n - M + 1), n - .001), k = i | 0, t = i - k; o.x = this.X[k % M] * (1 - t) + this.X[(k + 1) % M] * t; o.z = this.Z[k % M] * (1 - t) + this.Z[(k + 1) % M] * t; return o; }, A = P(U.ts - .7, A_), B = P(U.ts + .9, B_), C = P(U.ts + 4, C_), h = atan2(A.x - B.x, A.z - B.z), kurve = abs(wrap(atan2(B.x - C.x, B.z - C.z) - h)); let soll = min(HOECHST[this.stufe], this.suche ? 18 : vs + clamp((rest - 18) * .4, 0, 10)); soll = min(soll, max(8, 34 - kurve * 26)); U.vs += clamp(soll - U.vs, -11 * dt, 7.5 * dt); U.ts += U.vs * dt / 2.5; P(U.ts, A);
    const k = Math.exp(-dt); U.ox *= k; U.oz *= k; const x = A.x + U.ox, z = A.z + U.oz, sh = sin(v.heading), ch = cos(v.heading), g = W.ground(x, z, v.pos.y + 1.4, .6).y, r = v.dims.l * .3, vorn = W.ground(x - sh * r, z - ch * r, v.pos.y + 1.6, .4).y, hint = W.ground(x + sh * r, z + ch * r, v.pos.y + 1.6, .4).y; if (W.waterLevel(x, z) != null && W.waterLevel(x, z) > g + .4) { U.spur = false; v.kinematic = false; v.vel.set(0, 0, 0); return; }
    v.pos.set(x, v.pos.y + (g - v.pos.y) * min(1, dt * 14), z); v.heading += wrap(h - v.heading) * min(1, dt * 8); v.pitch = (v.pitch ?? 0) + (clamp(atan2(vorn - hint, r * 2), -.4, .4) - (v.pitch ?? 0)) * min(1, dt * 9); v.roll = (v.roll ?? 0) * (1 - min(1, dt * 6)); v.controls.throttle = .6; v.controls.brake = 0; v.braking = false;
  }
  /** Lenkung in Sichtweite (statt Bolle.jagen): dranbleiben, seitlich abdrängen, ab Stufe 3 rammen, das SEK setzt sich davor. Wer zu Fuß ist, wird nie angefahren */
  lenke(U, dt, tu) {
    const { ctx, B } = this, P = ctx.player, w = P.vehicle, z = w ?? P, p = z.pos, c = U.c, v = c.v, h = v.heading, sh = sin(h), ch = cos(h), zx = z.vel?.x ?? 0, zz = z.vel?.z ?? 0, vs = hypot(zx, zz), d = hypot(p.x - v.pos.x, p.z - v.pos.z); if (c === B.c && B.phase !== 'jagd') { if (U.spur) { U.spur = false; v.kinematic = false; } return tu(0, 1, 0); } if (U.spur) return this.folge(U, dt); if (c.revT > 0) { c.revT -= dt; return tu(-.8, 0, -(U.st || 1)); }
    let tx = p.x + zx * .35, tz = p.z + zz * .35, soll = min(vs + clamp((d - 10) * .5, 0, 10), 35); const a = vs > 2 ? atan2(-zx, -zz) : z.heading ?? 0, fx = -sin(a), fz = -cos(a), rx = -fz, rz = fx, q = v.pos, lang = (q.x - p.x) * fx + (q.z - p.z) * fz, quer = (q.x - p.x) * rx + (q.z - p.z) * rz; U.ramm = max(0, U.ramm - dt);
    if (!U.sicht && d > 12) { let i = max(U.ti, this.n - M + 1); const vor = 7 + v.speed * .45; while (i < this.n - 1 && hypot(this.X[i % M] - q.x, this.Z[i % M] - q.z) < vor) i++; U.ti = i; tx = this.X[i % M]; tz = this.Z[i % M]; soll = min(30, vs + 9); }
    else if (!w) soll = d > 11 ? min(13, (d - 9) * .9) : 0;
    else if (vs < 2.5) soll = d < (U.rolle === 'v' ? 11 : U.rolle === 's' ? 8.5 : 7.5) ? 0 : min(9, (d - 6) * .8);
    else if (U.rolle === 's') { if (abs(quer) > 1.2 && lang > -9) U.seite = sign(quer); U.drT -= dt; if (U.drT < -2.6) U.drT = 1.5; const druck = U.drT > 0 && lang > -4 && !this.schule(p), o = U.seite * (druck ? .7 : 2.9), l = lang < -8 ? 3 : lang + 7 + vs * .3; tx = p.x + fx * l + rx * o; tz = p.z + fz * l + rz * o; soll = lang < -7 ? min(vs + clamp(-lang * .5, 2, 10), 36) : max(0, vs + clamp(-lang * .7 + .6, -5, 5)); }
    else if (U.rolle === 'v') { const l = lang > 5 ? lang + 9 + vs * .3 : 13 + vs * .3, o = lang > 5 ? 0 : (U.seite = abs(quer) > 1 ? sign(quer) : U.seite) * 3; tx = p.x + fx * l + rx * o; tz = p.z + fz * l + rz * o; soll = lang > 6 ? max(3, vs - 3.5) : min(vs + 9, 36); }
    else if (this.stufe > 2 && !this.schule(p) && (U.ramT -= dt) < 0 && d < 24 && vs > 6) { U.ramm = .4; tx = p.x + zx * .18; tz = p.z + zz * .18; soll = min(vs + 8, 38); if (U.ramT < -4) U.ramT = 3; }
    else if (d < 10) soll = max(0, vs - 2.5);
    const dx = tx - q.x, dz = tz - q.z, lr = dx * ch - dz * sh, lf = -dx * sh - dz * ch, w0 = abs(atan2(lr, lf)); if (w0 > .3) soll = min(soll, w0 > 1.4 ? 7 : w0 > .8 ? 11 : 20); let st = lf < 0 ? sign(lr || 1) : clamp(atan2(2 * c.wb * lr, dx * dx + dz * dz) * 2.1, -1, 1); U.st = sign(st || 1);
    if ((U.wt -= dt) < 0) { U.wt = .15; U.weich = 0; const r = 6 + max(0, v.speed) * .55, g = this.blick(v, h, 0, r, d); if (g < r - .1) { U.weich = this.blick(v, h, .5, r, d) > this.blick(v, h, -.5, r, d) ? 1 : -1; U.eng = g < 3 + v.speed * .2; } else U.eng = false; } if (U.weich) { st = clamp(st + U.weich * .8, -1, 1); if (U.eng) soll = min(soll, 9); }
    const e = soll - v.speed; tu(e > 0 ? clamp(e * .35 + .1, 0, 1) : 0, e < -1 ? clamp(-e * .2, 0, 1) : soll < .1 ? 1 : 0, st); if (e > 2 && abs(v.speed) < .5) { if ((c.stuckT += dt) > 1.1) { c.stuckT = 0; c.revT = 1.1; U.klemmt++; } } else c.stuckT = 0;
  }
  /** freie Strecke in Richtung h - a; Wagen zählen nur, wenn sie deutlich vor dem Spieler stehen */
  blick(v, h, a, r, d) { const O = this.V.V, D = this.V.D; O.set(v.pos.x - sin(h) * v.dims.l * .52, v.pos.y + .7, v.pos.z - cos(h) * v.dims.l * .52); D.set(-sin(h - a), 0, -cos(h - a)); const q = this.ctx.world.raycast(O, D, r, { noTerrain: true }); return !q || q.kind === 'vehicle' && q.dist > d - 7 ? r : q.dist; }

  // --- gestellt ---
  /** ab Stufe 2 statt der Prüfung in Bolle.update: Wer steht, wird gestellt; wer zu Fuß ist, bekommt einen Läufer */
  fassen(dt, sp) {
    if (this.B.haus > 0) { this.still = this.rand = 0; return; } const { B } = this, w = this.ctx.player.vehicle; let n = null; for (const U of this.E) if (U.sicht && (!n || U.d < n.d)) n = U; let zuFuss = !!n && n.d < 26 && abs(n.c.v.speed) < 7; if (!w && !this.suche && !zuFuss) { let b = null; for (const U of this.E) if (!b || U.d < b.d) b = U; if (!b || b.d > 160) this.rand = 0; else if (b.d < this.nahst - 2) { this.nahst = b.d; this.rand = 0; } else this.rand += dt; if (this.rand > 4 && b.d < this.nahst + 25) { n = b; zuFuss = true; } /* näher kommt kein Wagen heran: das letzte Stück rennt er */ } else { this.rand = 0; this.nahst = 1e9; } if (!n || this.suche) { this.still = 0; return; } if (!w && zuFuss && !['swim', 'chute', 'fall'].includes(this.ctx.player.mode)) { this.ersatzZu(n.c); B.phase = 'lauf'; B.ht = B.steh = 0; n.c.jagd = false; n.c.stop = true; n.c.hold = null; this.puste = 5; this.rand = 0; this.nahst = 1e9; return; }
    this.still = sp < 1.6 && n.d < 17 ? this.still + dt : 0; if (this.still > 1.1) { this.still = 0; this.ersatzZu(n.c); B.phase = 'halt'; B.ht = 0; n.c.jagd = false; n.c.stop = true; B.heulen(false); }
  }
  ersatzZu(c) { const { B } = this; if (c === B.c) return; B.heulen(false); B.c = c; B.heulen(true); }
  /** Tempo des Läufers: Auf den letzten Metern kann er spurten, aber nicht lange */
  tempo(D, dt) { if (!this.hart) return 4.9; if (D < 15 && this.puste > 0 && !this.muede) { this.puste -= dt; if (this.puste <= 0) { this.muede = true; this.sagt('Bolle', aus(T.puste), 2200); } return SPURT[this.stufe] || 4.9; } this.puste = min(6, this.puste + dt * .7); if (this.puste > 4) this.muede = false; return LAUF[this.stufe]; }
  /** Läufer gibt auf: zurück in den Wagen, die Verfolgung geht weiter */
  zurueck() { const { B } = this, m = B.mann, c = B.c; if (m && !m.tot) { m.fest = false; m.weg = m.t + 2; m.ziel = { x: c.v.pos.x, z: c.v.pos.z }; } B.mann = null; B.fern = 0; if (c.platt) { if (!this.ersatz(c)) return B.entkommen(); this.liegt(c); return; } c.v.showDriver = true; c.stop = c.warn = false; c.jagd = c.mode === 'phys'; B.phase = 'jagd'; B.heulen(true); }
  ergeben() { const { B } = this; if (!B.active || B.phase === 'gespraech') return false; if (!this.hart) { B.gespraech(); return true; } this.festnahme(true); return true; }
  async festnahme(selbst = false) {
    const { B, ctx } = this; if (B.phase === 'gespraech') return; B.phase = 'gespraech'; const { ui, player: P, save, bus, world: W } = ctx, n = max(1, this.stufe), soll = GELD[n], v = P.vehicle, eigen = !!v && (v === ctx.vehicles.own || v === ctx.schwalbe?.mine || v.mine || v.owned), warte = (ms) => new Promise((r) => setTimeout(r, ms)); P.lock?.('bolle'); B.heulen(false); ui.vignette?.('bolle', null); let dunkel = false;
    try {
      B.mann?.p.play?.('point', { once: true }); ctx.audio.play?.('fail', { vol: .5 }); ui.banner?.({ de: selbst ? 'Ergeben' : 'Gestellt' }, { de: `Fahndung Stufe ${n} · ${soll} € Strafe` }, { ms: 2600 }); this.sagt(n > 3 ? 'SEK Dessau' : 'Bolle', selbst ? 'Freiwillig? Das hatten wir noch nie. Schwager, wo ist das Formular?' : aus(T.gestellt), 2600); await warte(2300); await ui.fade?.(true, 450); dunkel = true; if (!B.active) return; /* inzwischen abgebrochen (Spiel, Mission) */ if (P.vehicle) P.exit?.(true);
      const o = this.revier(); await Promise.race([W.loadAround?.(o.x, o.z, 600), warte(6000)]); P.teleport(o.x, o.z, o.h); if (eigen && !v.removed && !v.wrack && !v.sinking && o.v) v.place?.(o.v.x, o.v.z, o.v.h);
      const da = save.money ?? 0, z = min(soll, Math.floor(da)); if (z > 0) save.addMoney(-z, { de: 'Strafe von Bolle' }); const L = this.beschlagnahme(n); bus.emit('police:fine', { n: z, grund: B.grund ?? 'waffe', stufe: n }); B.schluss('strafe', z); await warte(450); await ui.fade?.(false, 500); dunkel = false; this.sagt('Bolle', z < soll ? aus(T.leer) : aus(T.wache), 3600);
      ui.toast?.({ de: `Strafe Stufe ${n}: ${z} €${L ? `. ${L}` : ''}` }, { icon: 'auto', ms: 5200 }); if (v && !eigen && !v.wrack && ['car', 'truck', 'bus', 'moto'].includes(v.kind)) ui.toast?.({ de: 'Der geklaute Wagen bleibt bei Bolle. Er sagt: als Beweismittel. Er fährt ihn zum Bäcker.' }, { icon: 'auto', ms: 5200 });
    } catch (e) { console.error('[fahndung]', e); } finally { P.unlock?.('bolle'); if (dunkel) ui.fade?.(false, 200); if (B.active) B.schluss('strafe'); }
  }
  /** Waffen bleiben. Ab Stufe 3 leert Bolle nur das Magazin der gezogenen großen Waffe */
  beschlagnahme(n) { const W = this.ctx.waffe, A = W?.arsenal, id = A?.an; W?.weg?.(); if (n < 3 || !id || id === 'pistole' || !(A.geladen(id) > 0)) return ''; A.setze(id, 0); if (W.art?.id === id) W.magazin = 0; return 'Das Magazin hat er behalten'; }
  /** Platz vor dem Revier und einer für den eigenen Wagen am Straßenrand */
  revier() {
    const W = this.ctx.world, r = W.roads.nearest(REVIER.x, REVIER.z, 90, (e) => e.c <= 5 && !e.tu && !e.br) ?? { x: REVIER.x, z: REVIER.z, heading: 0, edge: { w: 5 } }, h = atan2(-(REVIER.x - r.x), -(REVIER.z - r.z)), frei = (x, z, b = .5) => !W.buildingAt?.(x, z) && W.waterLevel?.(x, z) == null && !W.collideCircle(x, z, b, W.height(x, z) + .2, 1.6, .4)?.hit; let x = r.x, z = r.z; for (let s = 0; s < 14; s += .5) { const X = r.x - sin(h) * s, Z = r.z - cos(h) * s; if (!frei(X, Z)) { if (s > .6) break; continue; } x = X; z = Z; if (s > (r.edge.w ?? 5) / 2 + 1.1) break; }
    const a = r.heading ?? 0; for (const s of [9, -9, 14, -14, 20, -20]) { const X = r.x - sin(a) * s + cos(a) * 1.5, Z = r.z - cos(a) * s - sin(a) * 1.5; if (frei(X, Z, 1) && !this.ctx.vehicles.list.some((v) => hypot(v.pos.x - X, v.pos.z - Z) < 5)) return { x, z, h, v: { x: X, z: Z, h: a } }; } return { x, z, h, v: null };
  }

  // --- Straßensperren ---
  sperrt_(dt, p, sp, w) {
    for (let i = this.sperren.length - 1; i >= 0; i--) { const S = this.sperren[i]; S.t += dt; const d = hypot(S.x - p.x, S.z - p.z); S.nah = min(S.nah, d); if (S.t > 50 || d > 290 || S.nah < 40 && d > S.nah + 55 || S.t > 14 && d > S.nah + 90) { this.sperren.splice(i, 1); this.abbauen(S); } }
    if (this.stufe < 3 || this.sperren.length || this.suche || !w || !['car', 'truck', 'bus', 'moto', 'bike'].includes(w.kind) || sp < 7 || (this.sT -= dt) > 0) return; this.sT = .5; const o = this.sperrort(p, sp, atan2(-w.vel.x, -w.vel.z)); if (o && this.bauen(o)) this.sT = this.stufe > 3 ? 17 : 22;
  }
  /** Stelle 110 bis 240 m voraus auf der Straße, die er vermutlich nimmt */
  sperrort(p, sp, h) {
    const { V, ctx } = this, N = V.net, W = ctx.world, q = N.nearest(p.x, p.z, 30, h); if (!q) return null; let d = q.d, L = N.lane(d, 0), weit = L.len - N.project(L, p.x, p.z).s; const soll = clamp(sp * 6.5, 110, 180) + random() * 60; for (let i = 0; i < 16 && weit < soll; i++) { const e = N.headEnd(d); let b = -1, m = 9; for (const n of N.next(d)) { const k = abs(wrap(N.headStart(n) - e)); if (k < m) { m = k; b = n; } } if (b < 0) return null; d = b; L = N.lane(d, 0); weit += L.len; }
    if (L.len < 26) return null; const s = clamp(L.len - (weit - soll), 12, L.len - 12), e = N.edge(d); if (e.br || e.tu || e.w < 5.2 || L.gates?.length) return null; const o = N.at(L, s, {}), a = N.angle(L, s), c = W.roads.nearest(o.x, o.z, 12, (k) => k === e); if (!c || hypot(c.x - p.x, c.z - p.z) < 85 || this.schule(c)) return null; const y = N.hoehe?.(c.x, c.z) ?? W.height(c.x, c.z); if (!V.verdeckt(c.x, y + 1.2, c.z, 80) && hypot(c.x - ctx.camera.position.x, c.z - ctx.camera.position.z) < 135) return null; for (const k of V.sperren) if (hypot(k.x - c.x, k.z - c.z) < k.r + 20) return null; return { x: c.x, y, z: c.z, a, w: e.w };
  }
  /** Querstehender Wagen auf der einen Seite, daneben immer eine geprüfte Lücke; auf breiten Straßen liegt dazwischen ein Nagelband */
  bauen(o) {
    const { ctx, V } = this, W = ctx.world, cx = cos(o.a), cz = -sin(o.a), fx = -sin(o.a), fz = -cos(o.a), ort = (r, l) => ({ x: o.x + cx * r + fx * l, z: o.z + cz * r + fz * l }), H = o.w / 2, y = (q) => { const g = W.ground(q.x, q.z, o.y + 1, 1); return abs(g.y - o.y) < 1.5 ? g.y : o.y; }, hart = (q, b) => W.buildingAt?.(q.x, q.z) || W.collideCircle(q.x, q.z, b, y(q) + .25, 1.3, .4)?.hit;
    for (const s of [1, -1]) { // s: Seite des Wagens; lieber rechts, denn dort staut sich, was vor dem Spieler fährt, und links bleibt der Weg frei
      let raus = null; for (const u of [.9, 1.5, .4, 2]) { const m = s * (H + u - 2.35); if (![-1.7, 0, 1.7].some((k) => hart(ort(m + k, 0), .75))) { raus = u; break; } } if (raus == null) continue; const innen = s * (H + raus - 4.75) /* wo der Wagen aufhört */, rand = -s * (H + .5), platz = abs(innen - rand), LUECKE = 3.5; if (platz < LUECKE) continue; const mitte = rand + s * LUECKE / 2, lang = platz - LUECKE; // Lücke am anderen Rand
      if ([-9, -5, -2, 0, 2, 5, 9].some((l) => hart(ort(mitte, l), 1.15)) || ctx.vehicles.list.some((v) => { const x = v.pos.x - o.x, z = v.pos.z - o.z, l = x * fx + z * fz, r = x * cx + z * cz; return abs(l) < 11 && abs(r) < H + 2.5 && !V.carOf(v)?.jagd && (abs(l) < 5 || abs(r - mitte) < 2.6) && (V.carOf(v)?.fe == null) && Math.hypot(v.vel?.x ?? 0, v.vel?.z ?? 0) < 2; })) continue;
      const S = { mitte, x: o.x, y: o.y, z: o.z, a: o.a, t: 0, nah: 1e9, wagen: [], mann: null, band: null, cx, cz, fx, fz }, q = ort(s * (H + raus - 2.35), 0), v = ctx.vehicles.spawn('polizei', q.x, q.z, o.a + PI / 2 + (random() - .5) * .3 + (random() < .5 ? PI : 0), { temp: true, driver: null, y: y(q) }); if (!v) return false; v.temp = true; v.enterable = false; v.blueOn = true; v.sperre = S; S.wagen.push(v); S.los = V.sperre({ x: o.x, z: o.z, r: 26 });
      if (lang > 1.2) { S.band = { a: min(innen, innen - s * lang), b: max(innen, innen - s * lang), l: -6 }; this.bandAn(S, ort, y); } this.kegelAn(S, ort, y, s, innen, lang); const g = ort(s * (H + .9), 5.5); if (!hart(g, .35)) S.mann = V.leute.add({ x: g.x, z: g.z, y: y(g), h: o.a + PI, outfit: 'polizei', wie: { height: 1.8 }, weg: 1e9, fest: true, weicht: true }); this.sperren.push(S); return true;
    } return false;
  }
  /** Nagelband: ein Netz mit fester Länge 1, wird auf die Breite gezogen */
  bandAn(S, ort, y) {
    if (!this.band) { const l = [farbe(new THREE.BoxGeometry(1, .035, .34).translate(0, .018, 0), '#23262a')]; for (let i = 0; i < 26; i++) for (const k of [-.1, .08]) l.push(farbe(new THREE.ConeGeometry(.012, .1, 4).translate((i + .5 + k) / 26 - .5, .08, k), '#c9cfd3')); const g = mergeGeometries(l); for (const x of l) x.dispose(); this.band = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .3 })); this.band.name = 'nagelband'; this.band.receiveShadow = true; }
    const m = (S.band.a + S.band.b) / 2, q = ort(m, S.band.l), a = ort(S.band.a, S.band.l), b = ort(S.band.b, S.band.l), w = S.band.b - S.band.a, B = this.band; B.position.set(q.x, max(y(q), (y(a) + y(b)) / 2) + .03, q.z); B.rotation.set(0, S.a, atan2(y(b) - y(a), w), 'YXZ'); B.scale.set(w, 1, 1); B.updateMatrixWorld(); this.ctx.scene.add(B); S.band.an = true;
  }
  /** Leitkegel, die zur Lücke hin führen: ein Zeichenaufruf für alle */
  kegelAn(S, ort, y, s, innen, lang) {
    if (!this.km) { const l = [farbe(new THREE.BoxGeometry(.38, .04, .38).translate(0, .02, 0), '#2a2c2e'), farbe(new THREE.CylinderGeometry(.115, .155, .17, 10, 1, true).translate(0, .125, 0), '#ef5a1c'), farbe(new THREE.CylinderGeometry(.08, .115, .15, 10, 1, true).translate(0, .285, 0), '#f4f2ea'), farbe(new THREE.CylinderGeometry(.03, .08, .2, 10).translate(0, .46, 0), '#ef5a1c')], g = mergeGeometries(l); for (const x of l) x.dispose(); const m = this.km = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7 }), KEGEL); m.name = 'leitkegel'; m.frustumCulled = false; m.castShadow = true; m.count = 0; }
    this.kegel.length = 0; const n = lang > 1.2 ? 8 : 6, bis = innen - s * lang; for (let i = 0; i < n; i++) { const t = i / (n - 1), r = s * o_(S, innen, s) + (bis + s * .1 - s * o_(S, innen, s)) * t, q = ort(r, -17 + 9 * t); this.kegel.push({ x: q.x, y: y(q), z: q.z, vx: 0, vy: 0, vz: 0, nx: 0, nz: 0, dx: 0, dz: 0, um: false, ruht: true, S }); } this.km.count = this.kegel.length; this.kegel.forEach((k, i) => this.kegelLage(k, i)); this.ctx.scene.add(this.km);
  }
  kegelLage(k, i) { this.km.setMatrixAt(i, _m.compose(_p.set(k.x, k.y, k.z), _q.setFromEuler(_e.set(k.nx, 0, k.nz)), _s)); this.km.instanceMatrix.needsUpdate = true; }
  /** Kegel umfahren und Nagelband prüfen */
  kegeln(dt) {
    const S = this.kegel[0].S, P = this.ctx.player, w = P.vehicle, p = w?.pos ?? P.pos, d = hypot(S.x - p.x, S.z - p.z), V = this.ctx.vehicles; for (let i = 0; i < this.kegel.length; i++) { const k = this.kegel[i]; if (k.ruht && !k.um && w && d < 34 && w.vel.lengthSq() > 2 && V.gap(w, k.x, k.z) < .12) { k.um = true; k.ruht = false; const f = .75 + random() * .35; k.vx = w.vel.x * f + (random() - .5) * 3; k.vz = w.vel.z * f + (random() - .5) * 3; k.vy = 2.2 + random() * 2; k.dx = (random() - .5) * 14; k.dz = (random() - .5) * 14; if ((this.kT ?? 0) < this.ctx.time.now) { this.kT = this.ctx.time.now + .15; this.ctx.audio.play?.('thud', { pos: k, vol: .35, rate: 1.7 }); } } if (k.ruht) continue;
      k.vy -= 9.8 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.nx += k.dx * dt; k.nz += k.dz * dt; const b = this.ctx.world.height(k.x, k.z) + .14; if (k.y < b) { k.y = b; k.vy = abs(k.vy) > 1.4 ? -k.vy * .35 : 0; const q = Math.exp(-dt * 5); k.vx *= q; k.vz *= q; k.dx *= q; k.dz *= q; if (hypot(k.vx, k.vz) < .25 && !k.vy) { k.ruht = true; k.nx = PI / 2; } } this.kegelLage(k, i); }
    const b = S.band; if (!b?.an || b.zu || !w || d > 40 || !['car', 'truck', 'bus'].includes(w.kind)) return; const x = p.x - S.x, z = p.z - S.z, l = x * S.fx + z * S.fz - b.l, r = x * S.cx + z * S.cz; if (abs(l) < w.dims.l / 2 && r > b.a - w.dims.w * .4 && r < b.b + w.dims.w * .4 && w.vel.lengthSq() > 4 && abs(p.y - S.y) < 1.5) { b.zu = true; this.flach = { v: w, t: 14 }; this.ctx.audio.play?.('thud', { pos: p, vol: .9, rate: 1.4 }); this.ctx.audio.play?.('skid', { pos: p, vol: .5, rate: .8 }); this.ctx.ui.toast?.({ de: aus(T.band) }, { icon: 'warnung', ms: 3800 }); this.ctx.cam?.shake?.(.35); }
  }
  /** Platte Reifen: schwammig und höchstens Stadttempo, nach einer Weile ist es wieder gut */
  schlingern(dt) { const F = this.flach, v = F.v; F.t -= dt; if (v.removed || v.wrack || this.ctx.player.vehicle !== v) { this.flach = null; return; } const u = hypot(v.vel.x, v.vel.z); if (u > 11) { const k = 1 - min(.5, (u - 11) * 1.5 * dt / u); v.vel.x *= k; v.vel.z *= k; } if (u > 4 && v.w && v.wheelsOnGround) v.w.y += sin(F.t * 9) * .5 * dt; if (F.t <= 0) { this.flach = null; this.ctx.ui.toast?.({ de: aus(T.gewechselt) }, { icon: 'auto' }); } }
  abbauen(S) { S.los?.(); S.los = null; for (const v of S.wagen) { v.blueOn = false; this.reste.push({ v, S }); } if (S.mann && !S.mann.tot) { S.mann.fest = false; S.mann.weg = S.mann.t + 1; } this.reste.push({ S }); }
  /** Alles Übrige verschwindet, sobald niemand hinsieht */
  raeumen() {
    if (!this.reste.length) return; const p = this.ctx.player?.pos, V = this.V, weg = (x, y, z) => { const d = hypot(x - p.x, z - p.z); return d > 170 || d > 40 && V.verdeckt(x, y + 1, z, 40); }; if (!p) return;
    this.reste = this.reste.filter((r) => { if (r.c) { const c = r.c; if (c.off || c.v.removed) return false; if (c.fest) return !!c.leer; /* fährt schon wieder jemandem nach */ if (!weg(c.v.pos.x, c.v.pos.y, c.v.pos.z)) return true; V.remove(c); return false; } if (r.v) { if (r.v.removed) return false; if (!weg(r.v.pos.x, r.v.pos.y, r.v.pos.z)) return true; this.ctx.vehicles.remove(r.v); return false; }
      if (this.kegel[0]?.S === r.S || this.band?.parent && r.S.band?.an) { if (!weg(r.S.x, r.S.y, r.S.z) && this.kegel[0]?.S === r.S) return true; if (this.kegel[0]?.S === r.S) { this.kegel.length = 0; this.km.count = 0; this.km.removeFromParent(); if (r.S.band) { r.S.band.an = false; this.band.removeFromParent(); } } } return false; });
    if (this.schildV && (this.schildV.removed || !this.schildV.object3d?.parent)) { this.schild.removeFromParent(); this.schildV = null; }
  }

  // --- Hubschrauber (Stufe 4) ---
  ruftHeli(p) {
    const a = random() * 2 * PI, x = p.x + cos(a) * 230, z = p.z + sin(a) * 230, v = this.ctx.vehicles.spawn('hubschrauber', x, z, 0, { temp: true, driver: 'npc', y: this.ctx.world.height(p.x, p.z) + 70 }); this.hT = 45; if (!v) return; v.temp = true; v.kinematic = true; v.solid = false; v.enterable = false; v.driver = 'npc'; v.rpm = 1; this.heli = { v, a, r: 230, t: 0, ab: 0, x: p.x, z: p.z, y: v.pos.y, sieht: false, sT: 0, px: x, pz: z };
    if (!this.strahl) { const k = new THREE.ConeGeometry(1, 1, 22, 1, true).translate(0, -.5, 0), c = new THREE.CircleGeometry(1, 26).rotateX(-PI / 2), m = (o) => new THREE.MeshBasicMaterial({ color: '#fff3cf', transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); this.strahl = new THREE.Mesh(k, m(.07)); this.kreis = new THREE.Mesh(c, m(.2)); this.strahl.frustumCulled = false; this.strahl.renderOrder = this.kreis.renderOrder = 4; }
    this.ctx.scene.add(this.strahl, this.kreis); this.sagt('Libelle (Funk)', aus(T.heli), 3200);
  }
  fliegen(dt) {
    const H = this.heli, v = H.v, { ctx } = this, P = ctx.player, p = P.vehicle?.pos ?? P.pos, W = ctx.world; if (v.removed) return this.heliWeg(); H.t += dt; if (H.t > 42 && !H.ab) { H.ab = 1; if (this.stufe > 3) this.sagt('Libelle (Funk)', aus(T.tanken), 3200); } if (this.stufe < 4 && !H.ab) H.ab = 1;
    const Z = this.suche ? this.L : p; H.r += ((H.ab ? 420 : 24) - H.r) * min(1, dt * (H.ab ? .22 : .55)); H.a += dt * (H.ab ? .05 : .3); if (!H.ab) { const g = this.suche ? 26 : 0, tx = Z.x + sin(H.t * .55) * g, tz = Z.z + cos(H.t * .41) * g, dx = tx - H.x, dz = tz - H.z, l = hypot(dx, dz), s = min(l, (this.suche ? 13 : 7 + l * 1.4) * dt); if (l > .01) { H.x += dx / l * s; H.z += dz / l * s; } }
    const x = H.x + cos(H.a) * H.r, z = H.z + sin(H.a) * H.r, y = W.height(H.x, H.z) + 34 + H.r * .16, vx = (x - H.px) / max(dt, .001), vz = (z - H.pz) / max(dt, .001); H.px = x; H.pz = z; H.y += (y - H.y) * min(1, dt * .8); v.pos.set(x, H.y, z); v.vel.set(vx, 0, vz); const soll = hypot(vx, vz) > 3 ? atan2(-vx, -vz) : v.heading; v.heading = v.heading + wrap(soll - v.heading) * min(1, dt * 1.6); v.pitch = -clamp(hypot(vx, vz) * .008, 0, .2); v.roll = sin(H.t * .9) * .03; v.rpm = 1;
    const b = W.ground(H.x, H.z, H.y, 0)?.y ?? W.height(H.x, H.z), R = 5.5, an = !H.ab && !this.schule(p); this.strahl.visible = this.kreis.visible = an; if (an) { const n = ctx.sky?.night ?? 0; const K = ctx.camera.position, u = clamp((H.y - K.y) / max(1, H.y - b), 0, 1), q = hypot(K.x - x - (H.x - x) * u, K.z - z - (H.z - z) * u) / (R * u + .3); this.strahl.material.opacity = (.035 + n * .06) * (u > 0 ? clamp(q - .9, .06, 1) : 1) /* steckt die Kamera im Kegel, läge er sonst als Nebel über dem ganzen Bild */; this.kreis.material.opacity = .08 + n * .12; this.strahl.position.set(x, H.y - .2, z); _d.set(H.x - x, b - H.y, H.z - z); const l = _d.length(); this.strahl.quaternion.setFromUnitVectors(UNTEN, _d.divideScalar(l)); this.strahl.scale.set(R, l, R); this.kreis.position.set(H.x, b + .15, H.z); this.kreis.scale.setScalar(R); }
    if ((H.sT -= dt) < 0) { H.sT = .3; const D = hypot(H.x - p.x, H.z - p.z); H.sieht = false; if (an && H.r < 90 && D < (this.suche ? 8 : 40)) { const O = this.V.V.set(x, H.y - 1.5, z), Q = this.V.D.set(p.x - x, p.y + 1.2 - H.y + 1.5, p.z - z), l = Q.length(); Q.divideScalar(l); const r = W.raycast(O, Q, l - 1.5, { noTerrain: true }); H.sieht = !r || r.kind === 'vehicle' || r.dist > l - 3; } }
    if (H.ab && H.r > 330) this.heliWeg();
  }
  heliWeg() { const H = this.heli; this.heli = null; this.strahl?.removeFromParent(); this.kreis?.removeFromParent(); if (!H.v.removed) this.ctx.vehicles.remove(H.v); this.hT = 40; }

  // --- Zusammenstöße ---
  /** Der Wagen des Spielers trifft o: Rammt die Polizei, leidet der Wagen; rammt der Spieler sie mit Wucht, zählt das als Tat */
  stoss(o, force) {
    const p = this.ctx.player.vehicle, U = this.V.carOf(o)?.fe; if (!p) return; if (this.hart && U) { if (this.stufe > 2 && (U.ramm > 0 || U.rolle !== 'h') && !this.schule(p.pos) && (this.wuchtT ?? 0) < this.ctx.time.now) { this.wuchtT = this.ctx.time.now + 1.2; if (!p.def?.tough && p.health > 0) p.health = max(0, p.health - (3.5 + min(6, force * 1.2))); this.ctx.cam?.shake?.(.25); } U.ramm = 0; U.ramT = 4.5 + random() * 4; return; }
    if (!this.hart && U && force > 5.5 && (this.wuchtT ?? 0) < this.ctx.time.now) { this.wuchtT = this.ctx.time.now + 4; this.tat(.35); }
  }

  // --- Anzeige ---
  zeig(neu = false) {
    const an = this.B.active ? this.stufe : 0, warn = !an && this.warnt(), n = an || (warn ? max(1, this.akte >= SCHWELLE[4] ? 4 : this.akte >= SCHWELLE[3] ? 3 : this.akte >= SCHWELLE[2] ? 2 : 1) : 0); if (!this.el) { if (!n) return; const t = this.ctx.ui.e?.toasts; if (!t) return; const e = this.el = document.createElement('div'); e.className = 'fd'; e.hidden = true; e.innerHTML = `<div class="fd-reihe platte" role="img">${STERN.repeat(4)}</div><div class="fd-text" hidden><span></span><i></i></div>`; t.before(e); this.sterne = [...e.querySelectorAll('svg')]; this.txt = e.querySelector('.fd-text'); this.sp = e.querySelector('span'); this.reihe = e.firstChild; }
    const s = this.suche && an, text = s ? 'Sie suchen dich' : warn ? 'Jemand telefoniert' : '', sig = `${n}|${s ? 1 : 0}|${text}`; if (s) this.txt.style.setProperty('--rest', clamp(1 - this.sinkt / this.frist, 0, 1).toFixed(2)); if (sig === this.sig && !neu) return; this.sig = sig; this.el.hidden = !n; this.el.classList.toggle('sucht', !!(s || warn)); this.txt.hidden = !text; this.sp.textContent = text; this.txt.lastChild.hidden = !s; this.reihe.setAttribute('aria-label', `Fahndung Stufe ${n} von 4`); this.sterne.forEach((e, i) => { e.classList.toggle('an', i < n); if (neu && i === n - 1) { e.classList.remove('neu'); void e.getBoundingClientRect(); e.classList.add('neu'); } });
  }
}
/** äußerer Rand der Kegelreihe, gemessen von der Straßenmitte zur Wagenseite */
const o_ = (S, innen, s) => max(.5, s * innen + 3.6);
