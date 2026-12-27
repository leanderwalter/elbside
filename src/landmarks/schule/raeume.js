// Das Innere der Hundertwasserschule im Betrieb: Welche Etage ist zu sehen, welche Räume sind eingerichtet, wo ist die Figur gerade. Von draußen kostet das alles keinen einzigen Zeichenaufruf.
//   const I = yield* innenleben(ctx, b, haus, g); I.update(dt)
//   Einrichtung: raum-*.js mit export const typen = { *klasse(b, R, H) { … } } (LIES.md). Geladen und gebaut wird erst, wenn die Figur am Haus ist, je Bild höchstens BUDGET ms, das Nächste zuerst. steht() wartet hinter einer Blende darauf (Karte, „Zum Eingang“).
//   Ein Raum ist zu sehen, wenn Kamera oder Figur darin sind, seine Tür nicht ganz zu ist oder er keine hat; seine Körper und Aktionen gelten nur in der Nähe. Ein Fehler in einem Modul leert nur diesen Raum.
//   ctx.schule = { plan, haus, tueren, raeume, plaetze, nah, drinnen, etage, raum, raumBei(x, y, z), zelle(id) }; Ereignis 'schule:drin' { etage, raum } bei jedem Raumwechsel, draußen { etage: -1, raum: null }
import { zufall } from '../lib-hundert.js';
import { takt } from '../../core/takt.js';
import * as plan from './plan.js';
import { InnenBau, lichtwerte, LICHT, stoff, zuerst } from './stoffe.js';

const { Y, ETAGE, RAUM, FLUR, TREPPE } = plan, BUDGET = 2, EILE = 25, // ms je Bild: unterwegs und hinter einer Blende
  MODULE = import.meta.glob('./raum-*.js'), DAZU = import.meta.glob(['./bilder.js', './leben.js', './bigband.js']), klemm = (v, a, b) => Math.max(a, Math.min(b, v));
const drinPoly = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };

/** Ein Raum oder Flur im Betrieb */
class Zelle {
  constructor(L, R, s) { this.L = L; this.R = R; this.id = R.id; this.s = s; this.k = s.k ?? s.trakt + Math.min(s.etage, 6); this.gruppe = null; this.kol = []; this.taten = []; this.lauf = null; this.stand = 'leer'; this.an = false; this.sicht = false; }
  /** Abstand der Figur zum Raum, Etagen zählen dreifach */
  weit(x, y, z) { const b = this.s.K.box, dy = y < this.s.y - .5 ? this.s.y - y : y > this.s.y + this.s.h ? y - this.s.y - this.s.h : 0; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])) + dy * 3; }
  *baue(typ) {
    const { ctx, b, H } = this.L, B = new InnenBau(ctx, b, this.s.K, 1 + [...this.id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7)); B.bild = (...a) => this.L.bilder?.bild(B, ...a); this.B = B; let r = null; this.stand = 'baut';
    const w = typ(B, this.R, H); r = w?.next ? yield* w : w; const g = yield* B.fertigS('raum-' + this.id); g.visible = false; g.traverse((m) => { if (m.isMesh) { m.castShadow = m.receiveShadow = false; zuerst(m); Object.assign(m.userData, { noShadow: true, far: false }); m.geometry.boundingSphere ?? m.geometry.computeBoundingSphere(); m.geometry.boundingBox ?? m.geometry.computeBoundingBox(); } }); yield;
    this.L.haus.gruppe.add(g); g.updateMatrixWorld(true); this.gruppe = g; this.kol = B.kol; this.taten = B.taten; this.lauf = r?.update ? r : null; this.B = null; this.stand = 'da'; ctx.programme?.vorrat?.(g); g.traverse((m) => { if (m.isMesh) this.L.kalt.push(m); });
  }
  schalte(an) { if (an === this.an) return; this.an = an; const { ctx } = this.L; if (an) { for (const c of this.kol) ctx.world.addCollider(c); this.ab = this.taten.map((t) => ctx.interact?.add?.(t)); } else { for (const c of this.kol) ctx.world.removeCollider(c); for (const f of this.ab ?? []) f?.(); this.ab = null; try { this.lauf?.weg?.(); } catch (e) { this.pech(e); } } }
  pech(e) { console.warn('[schule] Raum ' + this.id + ' (' + this.R.typ + '):', e); this.lauf = null; }
}

export function* innenleben(ctx, b, haus, g) { const L = new Innenleben(ctx, b, haus); g.add(haus.gruppe); L.fassade = g.children.filter((m) => m !== haus.gruppe); if (ctx.sicht) ctx.sicht.haus = L; yield; return L; }

class Innenleben {
  constructor(ctx, b, haus) {
    this.ctx = ctx; this.b = b; this.haus = haus; this.tueren = haus.tore; this.typen = null; this.plaetze = []; this.schlange = null; this.job = null; this.leben = null; this.an = false; this.hier = null; this.kalt = []; haus.gruppe.traverse((m) => { if (m.isMesh) this.kalt.push(m); }); haus.gruppe.visible = false; haus.gruppe.matrixAutoUpdate = false;
    { const E = [[-29, -32.6], [31, -32.6], [31, 32.6], [-29, 32.6]].map(([x, z]) => b.w(x, z)), X = E.map((e) => e[0]), Z = E.map((e) => e[1]); this.kasten = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; }
    // Orte zum Nachschlagen, je Raum, Flur und Treppenhaus einer
    this.orte = [...haus.spaces, haus.byId.get('N5T2'), haus.byId.get('S6A')].filter(Boolean).map((s) => ({ s, R: s.R ?? s.F ?? { id: s.id, typ: 'turm', name: s.id === 'ST2o' ? 'Kuppel' : s.id === 'NT1o' ? 'Treppenturm' : s.id === 'NT2o' ? 'Turmstube' : 'Flur', trakt: s.trakt, etage: s.etage, y: s.y, h: s.h, x0: s.K.box[0], z0: s.K.box[1], x1: s.K.box[2], z1: s.K.box[3], fenster: [], tueren: [] }, pts: s.pts, y0: s.y - .3, y1: s.y + (s.decke ? 5.2 : s.h) + .25, box: s.K.box }));
    this.stiegen = haus.treppen.map((t) => { const z0 = Math.min(t.zA, t.zE), z1 = Math.max(t.zA, t.zE); return { t, id: t.id, box: [t.x0 - .15, z0, t.x1 + .15, z1], weit: t.eingang ? [-3.7, z0, 5.4, z1] : [t.x0 - .15, z0, t.x1 + .15, z1], y0: Y[t.von] - .3, y1: t.stube ? Y[t.bis] + .4 : t.oben, R: { ...t, id: t.id, typ: 'treppe', name: 'Treppenhaus', y: Y[t.von], h: 60, fenster: [], tueren: [] } }; });
    const zellen = [...haus.raeume.map((R) => new Zelle(this, R, haus.byId.get(R.id))), ...FLUR.map((F) => { const s = haus.spaces.find((q) => q.F === F); return s && new Zelle(this, Object.assign(F, { typ: F.trakt === 'V' ? 'verbinder' : 'flur', name: F.trakt === 'V' ? 'Verbinder' : 'Flur', E: ETAGE[Math.min(F.etage, 5)], K: s.K, fenster: [], tueren: [] }), s); }), ...this.stiegen.map((q) => new Zelle(this, Object.assign(q.R, { E: ETAGE[q.t.von] }), { k: q.id, trakt: q.t.trakt, etage: q.t.von, y: Y[q.t.von], h: q.y1 - Y[q.t.von], K: haus.licht?.[q.id] ?? { box: q.box, y: Y[q.t.von], h: 60, fenster: [], lampen: [], grund: [.5, .5] } }))].filter(Boolean);
    this.raeume = zellen; const nachId = new Map(zellen.map((z) => [z.id, z]));
    this.H = { ctx, ETAGE, zufall, licht: LICHT, tueren: this.tueren, haus, platz: (o) => { const [X, Z] = b.w(o.x, o.z), p = { ...o, X, Z, heading: b.a(o.h ?? 0), frei: true }; this.plaetze.push(p); return p; } };
    const L = this; this.schule = ctx.schule = { plan, haus, tueren: this.tueren, raeume: zellen, plaetze: this.plaetze, nah: false, drinnen: false, etage: -1, raum: null, zelle: (id) => nachId.get(id) ?? null, raumBei: (X, y, Z) => L.ortBei(...b.l(X, Z), y)?.R ?? null, steht: (max) => L.steht(max) };
  }
  /** Ort an einer Stelle des Hausystems */
  ortBei(x, z, y) {
    if (x < -29 || x > 31 || z < -32 || z > 32 || y < 10.8 || y > 37) return null;
    for (const o of this.orte) if (y > o.y0 && y < o.y1 && x >= o.box[0] - .2 && x <= o.box[2] + .2 && z >= o.box[1] - .2 && z <= o.box[3] + .2 && (o.pts.length === 4 || drinPoly(o.pts, x, z))) return o; // die .2 sind die halbe Wand: wer in der Tür steht, ist auch drin
    for (const q of this.stiegen) if (y > q.y0 && y < q.y1 && x > q.box[0] && x < q.box[2] && z > q.box[1] - .1 && z < q.box[3] + .1) return q; return null;
  }

  // ---------------------------------------------------------------- was ist zu sehen
  /** Gruppen, die man von (x, y, z) aus sehen kann */
  _blick(x, y, z, M) {
    const st = this.stiegen.find((q) => x > q.weit[0] && x < q.weit[2] && z > q.weit[1] && z < q.weit[3] && y > q.y0 && y < q.y1 + 1), trakt = st?.t.trakt ?? (z > 14.6 ? 'S' : z < -14.8 ? 'N' : 'M'), da = (k) => M.add(k); let e = 6; while (e > 0 && y < Y[e] - .1) e--;
    if (st) { da(st.id); for (let i = 0; i < 7; i++) if (Math.abs(Y[i] + 1.3 - y) < 3.5) { da(trakt + i); if (trakt !== 'M' && Math.abs(x) < 6 && i < 4) { da('M' + i); if (Math.abs(Y[i] + 1.3 - y) < 1.9) da((trakt === 'S' ? 'N' : 'S') + i); /* am Ende des langen Flurs steht noch eine Wand */ } } if (trakt !== 'M') for (const t of this.stiegen) if (t.t.trakt === trakt) da(t.id); return; }
    da(trakt + e); for (const q of this.stiegen) if (q.t.trakt === trakt) da(q.id); if (e < 4) { if (trakt === 'M') { if (x > -.8 && x < 2.5) { da('S' + e); da('N' + e); da('ST2'); da('NT2'); } } else if (x > -7.5 && x < 6.5) { da('M' + e); da((trakt === 'S' ? 'N' : 'S') + e); da('MS'); da('MN'); da(trakt === 'S' ? 'NT2' : 'ST2'); } }
    if (e === 4 && trakt !== 'M' && Math.abs(x - .85) < 9) da(trakt + 5); // durchs offene Treppenloch in die Kuppel und die Turmstube
    if (e >= 5) { da(trakt + 5); da(trakt + (e > 5 ? 6 : 5)); }
  }
  _sicht(cx, cy, cz, px, py, pz) {
    const M = new Set(), kam = this.ortBei(cx, cz, cy), fig = this.ortBei(px, pz, py + .2); this.fig = fig;
    const zu = (o) => o.s?.art === 'raum' && !this.tueren.auf(o.R), blick = (o, x, y, z) => { if (zu(o)) M.add(o.s.trakt + Math.min(o.s.etage, 6)); else this._blick(x, y, z, M); }; // im geschlossenen Zimmer braucht es weder Treppen noch die anderen Trakte
    if (kam) blick(kam, cx, cy, cz); if (fig && fig !== kam) blick(fig, px, py + 1.5, pz);
    if (!kam || !fig) for (const t of this.tueren.liste) if (t.aussen && t.offen > 0 && (cx - t.x) ** 2 + (cz - t.z) ** 2 < 900) this._blick(t.x - t.n[0] * .9, Math.max(t.y, Y[t.etage ?? 0] ?? t.y) + 1.4, t.z - t.n[1] * .9, M); // durch eine offene Haustür schaut man hinein
    if (cy > 34.7 && Math.hypot(cx + 20, cz - 27) < 40) M.add('ST1'); // die Luke auf dem Westturm steht immer offen
    let n = 0; for (const [k, g] of this.haus.gruppen) { const v = M.has(k); if (v) n++; g.visible = v; } for (const z of this.raeume) { const v = !!z.gruppe && M.has(z.k) && (z.s.R == null || z.R.offen || kam?.s === z.s || fig?.s === z.s || this.tueren.auf(z.R)); if (z.gruppe && z.gruppe.visible !== v) z.gruppe.visible = v; z.sicht = v; } this.haus.gruppe.visible = n > 0; this.an = n > 0;
  }

  /** Für gfx/sicht.js: durch welche Fenster und Türen sieht man von der Kamera p (Welt) aus die Stadt? [x0, z0, x1, z1, y0, y1] in Weltkoordinaten, null = draußen oder überall offen. Im geschlossenen Zimmer zählen nur dessen eigene Fenster, sonst alle Flure und offenen Zimmer, die zu sehen sind */
  tore(p) {
    if (!this.an) return null; const { b, haus, tueren } = this, [x, z] = b.l(p.x, p.z), o = this.ortBei(x, z, p.y); if (!o || o.R.typ === 'loggia' || o.id === 'ST1' && p.y > 32.5 || p.y > 29.8 && /T2/.test(o.s?.id ?? o.id)) return null; /* unterm Dach und auf der Kuppel lieber alles */ const zu = o.s?.art === 'raum' && !tueren.auf(o.R), M = new Set(); let k = o.s?.id ?? o.id;
    if (!zu) { this._blick(x, p.y, z, M); if (M.has('S6')) return null; k += '|' + [...M].join() + '|'; for (const t of tueren.liste) if (t.offen > .01) k += t.id; } if (k === this.torK) return this.torL;
    const L = []; for (const s of haus.spaces) if (s === o.s || !zu && M.has(s.trakt + Math.min(s.etage, 6)) && (s.art !== 'raum' || !s.R || s.R.offen || tueren.auf(s.R))) L.push(...s.tor); for (const q of this.stiegen) if (q === o || M.has(q.id)) L.push(...haus.tor?.[q.id] ?? []);
    this.torK = k; this.stand = (this.stand ?? 0) + 1; return this.torL = L.map(([a, c, d, e, u, v]) => [...b.w(a, c), ...b.w(d, e), u, v]);
  }

  // ---------------------------------------------------------------- einrichten
  async _laden() {
    this.typen = new Map(); const lade = async (o) => { try { return await o[1](); } catch (e) { console.warn('[schule] ' + o[0], e); return null; } };
    const [m, [bilder], [leben], [band]] = await Promise.all([Promise.all(Object.entries(MODULE).map(lade)), Promise.all(Object.entries(DAZU).filter(([k]) => k.endsWith('bilder.js')).map(lade)), Promise.all(Object.entries(DAZU).filter(([k]) => k.endsWith('leben.js')).map(lade)), Promise.all(Object.entries(DAZU).filter(([k]) => k.endsWith('bigband.js')).map(lade))]); try { this.band = band?.probe?.(this.ctx, this.b, this.schule) ?? null; } catch (e) { console.warn('[schule] Big Band:', e); }
    for (const q of m) for (const [k, f] of Object.entries(q?.typen ?? {})) this.typen.set(k, f); if (bilder?.textur) { this.bilder = bilder; stoff('tafel').map = bilder.textur(); } const vor = []; if (bilder?.zeichnen) vor.push({ name: 'Bildtafel', it: bilder.zeichnen(this.ctx) }); this.nachher = leben?.leben ?? null; this.schlange = { vor, offen: this.raeume.filter((z) => this.typen.has(z.R.typ)) };
  }
  /** Versprechen: alles rings um die Figur ist eingerichtet (höchstens max ms). Solange jemand wartet, ist die Blende zu, und es wird in großen Stücken gebaut. Nicht am Haus: sofort */
  steht(max = 5000) {
    const p = this.ctx.player.pos, [x, z] = this.b.l(p.x, p.z), t0 = performance.now(); if (Math.hypot(Math.max(-29 - x, 0, x - 31), Math.max(-32 - z, 0, z - 32)) > 30) return Promise.resolve(); this.eile = (this.eile ?? 0) + 1;
    return new Promise((da) => { const f = () => { const S = this.schlange; if (S && !S.vor.length && !this.job && !S.offen.some((c) => c.weit(x, p.y, z) < 20) || performance.now() - t0 > max) { this.eile--; da(); } else setTimeout(f, 30); }; f(); });
  }
  /** Netze einzeln auf die Grafikkarte schicken (ein Bildpunkt, gfx/programme.js), solange man noch davor steht: Eine ganze Etage auf einmal hielt beim ersten Blick durch die Tür das Bild an */
  _waermen() {
    const { ctx, kalt } = this, P = ctx.programme; if (!kalt.length || !P?._probe || !P.kann) return; const m = kalt[0], M = m.material; if (!ctx.renderer.properties.get(M).programs?.size) { kalt.push(kalt.shift()); return; } /* noch nicht übersetzt: hinten anstellen */
    let kb = 0; for (const a of Object.values(m.geometry.attributes)) kb += (a.array?.byteLength ?? 0) / 1000; kb += (m.geometry.index?.array.byteLength ?? 0) / 1000; if (!takt.darf(ctx, 'schule-karte', 1, kb)) return; kalt.shift(); P._probe({ o: m, m: M, lose: true }); takt.nimm(ctx, .5, kb);
  }
  _bauen(x, y, z) {
    const S = this.schlange, t0 = performance.now(); if (!S) return; const eng = this.schule.drinnen && S.offen.some((c) => c.weit(x, y, z) < 4), ms = this.eile ? EILE : Math.max(takt.zeit(this.ctx, 'schule', BUDGET), eng ? 3 * BUDGET : this.schule.drinnen ? .5 : 0); if (!ms) return; // drinnen geht es auf jeden Fall weiter, und fehlt etwas gleich nebenan, geht das vor
    do {
      if (!this.job) { // das Nächste zuerst; was mehr als zwei Etagen oder 45 m weg ist, wartet
        if (S.vor.length) this.job = S.vor.shift(); else { let best = null, w = 45; for (const c of S.offen) { const d = c.weit(x, y, z); if (d < w) { w = d; best = c; } } if (!best) { if (this.nachher && !S.offen.some((c) => c.weit(x, y, z) < 12)) { const f = this.nachher; this.nachher = null; try { const it = f(this.ctx, this.b, this.schule); this.job = { name: 'Leben', it: it?.next ? it : null, fertig: (v) => { this.leben = v ?? null; } }; if (!it?.next) { this.job = null; this.leben = it ?? null; } } catch (e) { console.warn('[schule] Leben:', e); } } return; } S.offen.splice(S.offen.indexOf(best), 1); this.job = { zelle: best, it: best.baue(this.typen.get(best.R.typ)) }; }
      }
      if (!this.job) return; try { const r = this.job.it.next(); if (r.done) { this.job.fertig?.(r.value); this.job = null; } } catch (e) { if (this.job.zelle) { this.job.zelle.stand = 'kaputt'; this.job.zelle.B = null; this.job.zelle.pech(e); } else console.warn('[schule] ' + this.job.name + ':', e); this.job = null; }
    } while (performance.now() - t0 < ms);
    takt.nimm(this.ctx, performance.now() - t0);
  }

  update(dt) {
    const { ctx, b, schule: S } = this, P = ctx.player, p = P?.pos, c = ctx.camera?.position; if (!p || !c) return; const [px, pz] = b.l(p.x, p.z), [cx, cz] = b.l(c.x, c.z), weit = Math.hypot(Math.max(-29 - px, 0, px - 31), Math.max(-32 - pz, 0, pz - 32)); S.nah = weit < 26;
    if (this.band) try { this.band.update(dt); } catch (e) { console.warn('[schule] Big Band:', e); this.band = null; }
    if (weit > 60 && Math.hypot(cx, cz) > 90) { if (this.an) { for (const g of this.haus.gruppen.values()) g.visible = false; this.haus.gruppe.visible = false; this.an = false; } if (S.drinnen) this._wechsel(null); for (const z of this.raeume) z.schalte(false); return; }
    lichtwerte(ctx); const fuss = P.mode !== 'drive' && !P.vehicle, v = P.vel ? Math.hypot(P.vel.x, P.vel.z) : 0; this.tueren.update(dt, px, p.y, pz, (P.heading ?? 0) - b.rot, v, fuss); this._sicht(cx, c.y, cz, px, p.y, pz); this._wechsel(this.fig);
    LICHT.sFuss.value.set(p.x, p.y, p.z, S.drinnen && fuss ? .5 : 0); const rast = Math.abs(P.vehicle?.speed ?? 0) > 6; // wer nur vorbeifährt, baut erst am Haus; zu Fuß geht es schon ab 60 m los, damit das Foyer steht, bevor jemand hineinrennt
    if (S.nah || !rast) { if (!this.typen) this._laden().catch((e) => console.warn('[schule]', e)); this._waermen(); this._bauen(px, p.y, pz); }
    for (const z of this.raeume) { if (!z.gruppe) continue; const d = z.weit(px, p.y, pz); z.schalte(d < (z.an ? 7 : 5.5)); if (z.lauf?.update && z.an && z.sicht) try { z.lauf.update(dt, d); } catch (e) { z.pech(e); } }
    if (this.leben?.update) try { this.leben.update(dt); } catch (e) { console.warn('[schule] Leben:', e); this.leben = null; }
  }
  _wechsel(o) { if (o === this.hier) return; this.hier = o; const S = this.schule; S.drinnen = !!o; S.raum = o?.R ?? null; S.etage = o ? o.s ? Math.min(o.s.etage, 6) : klemm(plan.etage(this.ctx.player.pos.y + .3), 0, 6) : -1; this.ctx.bus?.emit?.('schule:drin', { etage: S.etage, raum: S.raum }); }
}
