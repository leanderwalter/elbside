// Gaststätte „Zur Schloßmühle“ in der Coswiger Straße, um die Ecke von der Schlosskirche. Drinnen steht Janik am Fass und gibt ein Sterni aus. Gebaut wird in lib-schlossmuehle.js, die Sprüche stehen in lib-schlossmuehle-texte.js.
//   Tür       Hinein und hinaus mit F, dazwischen eine kurze Blende. Der Schankraum steht wirklich im Haus: Solange du drin bist, ist der Körper des Hauses gegen Boden, Wände und Möbel getauscht. Gebaut wird der Raum erst beim ersten Besuch, hinter der Blende.
//   Janik     winkt, sobald du hereinkommst. Drei Sterni gibt er aus, dann ist Schluss, bis eine Weile vergangen ist. Fassbrause geht immer.
//   Ruhe      In Minispielen, Kapiteln und Aufträgen ist die Tür zu und die Marke weg. Fängt eins an, während du drin bist, räumt sich die Kneipe von selbst auf.
// ctx.schlossmuehle = { drin, biere (heute), hinein(), hinaus(), anstossen() }.  Ereignis: schlossmuehle:prost {n, brause}
import * as THREE from 'three';
import { edition } from '../core/edition.js';
import { DECKE, DEINS, F, FASS, front, GAESTE, HAUS, janik, JANIKS, ORT, PLAETZE, RAUM, RENATE as WIRTIN, SCHLUCKE, stube, THEKE, TUER } from './lib-schlossmuehle.js';
import * as T from './lib-schlossmuehle-texte.js';

const C = Math.cos(ORT.rot), S = Math.sin(ORT.rot), NAME = { de: 'Zur Schloßmühle' }, MARKE = 'schlossmuehle', GRUND = 'schlossmuehle', GENUG = 3, VERGISST = 480 /* s nach dem letzten Bier zählt es als neuer Abend */, WANKT = 9, STRASSE = 7.45;
const welt = (x, z) => [ORT.x + x * C + z * S, ORT.z - x * S + z * C], quer = (x, z) => (x - ORT.x) * C - (z - ORT.z) * S, tief = (x, z) => (x - ORT.x) * S + (z - ORT.z) * C, eins = (l) => l[Math.random() * l.length | 0];
const bildweise = () => new Promise((r) => requestAnimationFrame(() => r()));

/** Namensschild über dem Kopf */
function schild(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#b8261f'; g.beginPath(); g.roundRect(6, 6, 244, 68, 18); g.fill(); g.strokeStyle = '#f7efdc'; g.lineWidth = 4; g.beginPath(); g.roundRect(12, 12, 232, 56, 13); g.stroke(); g.fillStyle = '#f7efdc'; g.font = '700 42px "Fraunces", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 42);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(.42, .131, 1); s.renderOrder = 40; s.name = 'schlossmuehle:name'; return s;
}

class Kneipe {
  constructor(ctx, f) { Object.assign(this, { ctx, f, drin: false, geht: false, szene: false, raum: null, leute: null, biere: 0, zuletzt: -1e9, wankt: 0, nr: 0, t: 0, uhr: 0, wart: [], gesprochen: {} }); const s = ctx.save?.get?.('schlossmuehle'); this.st = { runde: 0, winter: 0, ...s && typeof s === 'object' ? s : null }; }
  frei() { const { minigames: M, story: G, missionen: A, jobs: J } = this.ctx; return !M?.active && !G?.active && !A?.lauf && !J?.active; }
  /** im Grundriss des Schankraums? */
  innen(p, r = 0) { const x = quer(p.x, p.z), z = tief(p.x, p.z); return x > RAUM.x0 - r && x < RAUM.x1 + r && z > RAUM.z0 - r && z < RAUM.z1 + r && p.y > F - 1 && p.y < F + 3; }
  warte(sek) { return new Promise((r) => this.wart.push({ t: sek, r })); }

  // --- hinein und hinaus ---
  async hinein() {
    const { ctx } = this, { player: P, ui, audio } = ctx; if (this.geht || this.drin || !this.frei() || P.vehicle) return; this.geht = true; const nr = ++this.nr; P.lock(GRUND); if (ctx.waffe?.an) ctx.waffe.weg?.();
    try {
      const [tx, tz] = welt(TUER, .2); audio?.play?.('door', { pos: { x: tx, y: F + 1, z: tz } }); await ui.fade(true, 300); const seit = performance.now(); if (!this.raum) await this._baue(); if (this.winter !== edition.winter || !this.leute) this._leute(); if (nr !== this.nr || !this.frei()) return; // inzwischen hat etwas anderes angefangen
      this._an(true); P.teleport(...welt(TUER, -2.35), ORT.rot + (ctx.camera.aspect < .95 ? .5 : -.12) /* hochkant soll Janik im Bild sein */, F); ctx.cam.snap?.(); this.biere = ctx.time.now - this.zuletzt > VERGISST ? 0 : this.biere;
      await ctx.programme?.fertig?.(2500); const rest = 260 - (performance.now() - seit); if (rest > 0) await new Promise((r) => setTimeout(r, rest)); this._gruss(true);
    } catch (e) { console.error('[schlossmuehle] hinein', e); this._an(false); P.teleport(...welt(TUER, 2.35), ORT.rot + Math.PI, STRASSE); }
    finally { P.unlock(GRUND); ui.fade(false, 300); this.geht = false; }
  }
  async hinaus() {
    const { ctx } = this, { player: P, ui, audio } = ctx; if (this.geht || !this.drin) return; this.geht = true; this._abbruch(); const nr = ++this.nr; P.lock(GRUND); this.leute?.janik.play('wave', { once: true });
    try { this.leute?.janik.say(eins(this.biere ? T.TSCHUESS : T.TSCHUESS_NUECHTERN), 2); await this.warte(.55); audio?.play?.('door', {}); await ui.fade(true, 300); if (nr === this.nr && this.drin) this._raus(); await new Promise((r) => setTimeout(r, 120)); await ctx.programme?.fertig?.(1500); }
    finally { P.unlock(GRUND); ui.fade(false, 300); this.geht = false; }
  }
  _raus() { this._an(false); const { player: P, cam } = this.ctx; P.teleport(...welt(TUER, 2.35), ORT.rot + Math.PI); cam?.snap?.(); }
  async _baue() { const G = stube(this.ctx); let t = performance.now(), r; for (;;) { r = G.next(); if (r.done) break; if (r.value?.then) await r.value; if (performance.now() - t > 12) { await bildweise(); t = performance.now(); } } const m = this.raum = r.value; m.g.visible = false; this.ctx.scene.add(m.g); this.name = schild('Janik'); this.sterni = [m.machFlasche(0), m.machFlasche(0)]; this.brause = m.machFlasche(1); this.kruege = GAESTE.map(() => m.krug()); }
  /** Hauskörper gegen Raum tauschen und zurück. Alles, was hier verstellt wird, kommt an dieser einen Stelle auch wieder in Ordnung */
  _an(ja) {
    const { ctx, raum: m } = this, { world, scene, renderer, cam, camera, audio } = ctx; if (ja === this.drin || !m) return; this.drin = ja; ctx.nurRaum = ja ? MARKE : null; m.g.visible = ja; m.winter.visible = !!edition.winter;
    if (ja) {
      const h = world.ground(...HAUS, 40); this.haus = h.collider && h.y > F + 3 ? h.collider : null; if (this.haus) world.removeCollider(this.haus); const [x, z] = welt((RAUM.x0 + RAUM.x1) / 2, (RAUM.z0 + RAUM.z1) / 2); this.dach = ctx.innen?.add?.({ x, z, w: RAUM.x1 - RAUM.x0 + .5, d: RAUM.z1 - RAUM.z0 + .5, rot: ORT.rot, y0: F - .6, y1: F + DECKE, hall: .1, dumpf: .92, hell: 1 });
      this.zoom = cam.zoom; cam.zoom = Math.min(cam.zoom ?? 1, .62); this.weit = camera.far; camera.far = 40; camera.updateProjectionMatrix(); this.schatten = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; // draußen ist nichts zu sehen: Die Stadt fällt aus dem Bild und wirft solange keine neuen Schatten
      const L = ctx.systems, i = L.indexOf(this.sys); if (i >= 0 && i < L.length - 1) { L.splice(i, 1); L.push(this.sys); } // nach Kamera und Himmel
      const n = ctx.quality < 1 ? 0 : Math.min(3, ctx.furniture?.licht?.echt?.length ?? 0); this.licht ??= [[FASS[0] - .1, 1.95, FASS[1] + .1, 5.2], [-2.75, 1.8, -3.35, 4.6], [-2, 1.95, THEKE.z1 + .25, 5.2]].map(([X, h, Z, k]) => { const l = new THREE.PointLight('#ffdcb4', k, 7.5, 1.7), [x, z] = welt(X, Z); l.position.set(x, F + h, z); l.name = 'schlossmuehle:lampe'; return l; }); this.licht.forEach((l, i) => { if (i < n) scene.add(l); });
      this.gemurmel = audio?.play?.('crowd', { loop: true, vol: .3 }); this.t = 0; this.uhr = 0; this.gewinkt = 0;
    } else {
      this._abbruch(); if (this.haus) world.addCollider(this.haus); this.haus = null; this.dach?.(); this.dach = null; if (cam.zoom <= .63) cam.zoom = this.zoom ?? 1; camera.far = this.weit; camera.updateProjectionMatrix(); renderer.shadowMap.autoUpdate = this.schatten; renderer.shadowMap.needsUpdate = true; for (const l of this.licht ?? []) l.removeFromParent(); this.gemurmel?.stop?.(.4); this.gemurmel = null; for (const p of this.leute?.alle ?? []) p.say(null);
    }
    m.koerper(ja); this._marke();
  }
  _leute() {
    const { people } = this.ctx, g = this.raum.g; for (const p of this.leute?.alle ?? []) p.dispose(); this.winter = edition.winter; const setz = (look, x, z, h, y = 0) => { const p = people.make({ ...look, lod: false }); p.object3d.position.set(x, F + y, z); p.object3d.rotation.y = h; p.mesh.castShadow = p.mesh.receiveShadow = false; p.mesh.userData.immer = true; g.add(p.object3d); return p; };
    const j = setz(janik(this.winter), ...JANIKS, Math.PI - .1), w = setz(this.winter ? { ...WIRTIN, hat: 'zipfel' } : WIRTIN, ...PLAETZE.wirtin), gaeste = GAESTE.map((q, i) => { const [x, z, h] = q.platz === 'stamm' ? PLAETZE.stamm[q.i] : PLAETZE.tresen, p = setz(q.look, x, z, h); p.play('sit', { seat: q.platz === 'stamm' ? .455 : .78, pose: 0 }); p.durst = 3 + i * 4.3; return p; });
    this.name.position.set(0, 2.02, 0); j.object3d.add(this.name); this.leute = { janik: j, wirtin: w, gaeste, alle: [j, w, ...gaeste] };
  }
  _gruss(rein) { const { janik: j } = this.leute; j.lookAt(this.ctx.player.person ?? null); j.play('wave', { once: false }); j.say(rein && this.biere >= GENUG ? 'Na, wieder nüchtern? Fast.' : eins(T.RUFE), 3); this.gewinkt = 3.2; }

  // --- die Szene ---
  /** Wer mittendrin geht oder woanders landet: alles zurück an seinen Platz */
  _abbruch() { if (!this.szene) return; this.szene = false; this.lauf = (this.lauf ?? 0) + 1; const { player: P, cam, ui } = this.ctx; ui._gespraech?.ende(-1); cam.override(null, { blend: .5 }); P.unlock(GRUND + ':szene'); P.person?.hold?.(null); P.person?.lookAt?.(null); const j = this.leute?.janik; j?.hold(null); j?.play('idle'); for (const w of this.wart) w.r(); this.wart.length = 0; }
  _kamera() {
    const { cam, camera } = this.ctx, hoch = camera.aspect < .95, [px, py, pz, tx, ty, tz] = hoch ? [4.5, 1.75, -3.75, 1.74, 1.02, -4.93] : [4.15, 1.62, -4.05, 1.72, 1.28, -4.98], P = welt(px, pz), Z = welt(tx, tz), NP = welt(3.72, -3.95), NZ = welt(1.78, -4.72); let t = 0, n = 0; this.nah = false; // nah: beim Trinken rückt die Kamera an die Gesichter
    cam.override((c, dt) => { t += dt; const s = Math.sin(t * .22) * .05; n += ((this.nah ? 1 : 0) - n) * (1 - Math.exp(-dt * 3.2)); const m = (a, b) => a + (b - a) * n; c.position.set(m(P[0], NP[0]) + s, F + m(py, 1.66) + Math.sin(t * .31) * .015, m(P[1], NP[1]) + s); c.lookAt(m(Z[0], NZ[0]), F + m(ty, 1.5), m(Z[1], NZ[1])); const f = m(hoch ? 60 : 46, hoch ? 58 : 40); if (Math.abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } }, { blend: .7 });
  }
  async anstossen() {
    const { ctx } = this, { player: P, ui, audio, save } = ctx; if (this.szene || this.geht || !this.drin || P.vehicle) return; this.szene = true; const lauf = this.lauf = (this.lauf ?? 0) + 1, weg = () => this.lauf !== lauf || !this.drin, { janik: j } = this.leute, ich = P.person, wer = janik(this.winter), sagt = (text, options) => { j.play('talk', {}); return ui.dialog({ name: 'Janik', text: (Array.isArray(text) ? text : [text]).map((de) => ({ de })), options: options?.map((de) => ({ de })), portrait: wer, voice: false }); };
    P.lock(GRUND + ':szene'); const [x, z] = welt(...DEINS); P.pos.set(x, F, z); P.heading = ORT.rot + .1; this._kamera(); j.lookAt(ich); ich?.lookAt?.(j); j.say(null);
    try {
      if (this.biere >= GENUG) { const R = T.SCHLUSS[(this.st.schluss = (this.st.schluss ?? -1) + 1) % T.SCHLUSS.length], w = await sagt(R.auf, R.wahl); if (!weg() && w >= 0) await sagt(R.ant[w]); return; }
      const fest = edition.winter && !this.st.winter, n = this.st.runde, i = n < T.RUNDEN.length ? n : (this.alt = (((this.alt ?? n % T.RUNDEN.length) + 1 + Math.random() * (T.RUNDEN.length - 1)) | 0) % T.RUNDEN.length), R = fest ? T.WINTER : T.RUNDEN[i];
      const w = await sagt(R.auf, R.wahl); if (weg() || w < 0) return; if (fest) { this.st.winter = 1; this.st.runde = Math.max(1, n); /* vorgestellt hat er sich damit */ } else this.st.runde = n + 1; save?.set?.('schlossmuehle', this.st); await sagt(R.ant[w]); if (weg()) return;
      // zwei Flaschen auf den Tisch, Kronkorken ab
      const brause = w === R.brause, meine = brause ? this.brause : this.sterni[0]; audio?.play?.('bottle', { vol: .7 }); j.play('idle'); j.hold(this.sterni[1]); ich?.hold?.(meine); await this.warte(.4); if (weg()) return; audio?.play?.('pop', { vol: .8 }); await this.warte(.22); if (weg()) return; audio?.play?.('pop', { vol: .7, rate: 1.1 }); await this.warte(.45); if (weg()) return;
      const [ruf, rest] = [/^Prost!/.test(R.prost) && ctx.settings.subtitles !== false ? 'Prost!' : R.prost, R.prost.replace(/^Prost! /, '')]; j.say(ruf, 3); if (ruf !== R.prost) ui.subtitle?.('Janik', { de: rest }, 3400, { voice: false }); let ton = false; const kling = () => { if (ton || weg()) return; ton = true; audio?.play?.('clink', { vol: 1 }); }; j.play('prost', { once: true, onMark: kling }); ich?.play?.('prost', { once: true }); j.face('froh', 4); ich?.face?.('froh', 4); await this.warte(1.05); kling(); await this.warte(.75); if (weg()) return;
      this.nah = true; j.play('flasche', { once: true, speed: .96 }); ich?.play?.('flasche', { once: true }); let z = 0; for (const [i, s] of SCHLUCKE.entries()) { await this.warte(s - z); if (weg()) return; z = s; audio?.play?.('gulp', { vol: .75 - i * .05, rate: 1 - i * .05 }); } await this.warte(4.5 - z); if (weg()) return; this.nah = false;
      await sagt(R.nach); ctx.bus.emit('schlossmuehle:prost', { n: this.biere + 1, brause }); /* erst jetzt, sonst klebt das Siegel über dem Anstoßen */ if (weg()) return; if (!brause) { this.biere++; this.zuletzt = ctx.time.now; this.wankt = 0; this.voll = Math.min(1, .55 + this.biere * .15); this.gewarnt = false; } ui.toast?.({ de: brause ? eins(T.BRAUSE) : T.DANACH[(this.spruch = (this.spruch ?? -1) + 1) % T.DANACH.length] }, { icon: 'bier', ms: 6000 }); if (this.winter || Math.random() < .5) this._renate(2.2);
    } finally { if (this.lauf === lauf) { this._abbruch(); this.uhr = 0; this.gewinkt = 0; } }
  }
  _renate(in_ = 0) { const L = this.winter && Math.random() < .45 ? T.RENATE_WINTER : T.RENATE; let t = eins(L); if (t === this.renAlt) t = L[(L.indexOf(t) + 1) % L.length]; this.renAlt = t; this.renT = in_; this.renS = t; }

  // --- je Bild ---
  _marke() {
    const { ui, map } = this.ctx, [x, z] = welt(TUER, .3); if (!this.karte && map?.add) this.karte = map.add({ id: MARKE, art: 'laden', x, z, name: NAME, farbe: '#a3352a', rang: 3.4, ab: 0, nameAb: .25, text: { de: 'Kneipe bei der Schlosskirche. Am Fass steht Janik und gibt ein Sterni aus.' }, icon: 'bier', da: () => this.frei() });
    const an = this.frei() && !this.drin; if (an === this.markeAn || !ui?.marker || !ui.markers) return; this.markeAn = an; ui.marker(MARKE, an ? { x, y: STRASSE + 4.35 /* über dem Schild, nicht davor */, z, label: NAME, icon: 'bier', color: '#a3352a', edge: false, minor: true, max: 60 } : null);
  }
  _fassade(d) {
    const { ctx, f } = this, n = ctx.sky?.night ?? 0; if (f.leucht) f.leucht.emissiveIntensity = .34 + n * 1.0; f.schein.visible = n > .05 && d < 120; f.schein.material.opacity = Math.min(1, n * .85);
  }
  /** vor allen anderen: Drinnen wird nicht nach der Schwalbe gepfiffen und nichts gezogen */
  tuer() { const { input, ui } = this.ctx; if (!this.drin) return; if (input.pressed('schwalbe')) { input.eat('schwalbe'); if (!this.szene) ui.toast?.({ de: 'Die Schwalbe wartet draußen. Renate hat gerade gewischt.' }, { icon: 'moped' }); } if (input.pressed('waffe')) input.eat('waffe'), this._stecken(); }
  _stecken() { if (!this.szene) this.ctx.ui.toast?.({ de: 'Renate guckt. Das Ding bleibt stecken.' }, { icon: 'info' }); }
  update(dt) {
    const { ctx } = this, { player: P } = ctx, p = P?.pos; if (!p || !dt) return; const d = Math.hypot(p.x - ORT.x, p.z - ORT.z); if ((this.t -= dt) <= 0) { this.t = .3; this._marke(); if (d < 260) this._fassade(d); }
    if (this.wart.length) this.wart = this.wart.filter((w) => (w.t -= dt) > 0 || (w.r(), false)); if (this.wankt != null) { this.wankt += dt; const v = P.vehicle; if (this.biere && !this.gewarnt && v?.controls && !v.passenger && /moto|car|bus|truck/.test(v.kind) && ctx.time.now - this.zuletzt < 150 && this.frei()) { this.gewarnt = true; ctx.ui.toast?.({ de: eins(T.FAHREN) }, { icon: 'bier', ms: 5200 }); } }
    if (!this.drin) { if (d < 14 && !this.geht && P.mode === 'foot' && !P.locked && this.raum && this.innen(p, -.2) && !ctx.minigames?.active && p.y < F + 1) this._raus(); return; } // ein Spiel hat dich mitten ins Haus zurückgestellt
    if (!this.geht) { if (P.vehicle || !this.innen(p, 1.2) || !['foot'].includes(P.mode)) { this.nr++; this._an(false); return; } /* woanders gelandet */ if (!this.frei()) { this.nr++; const da = P.pos.clone(); this._an(false); if (!P.locked && P.pos.distanceTo(da) < .1 && !ctx.minigames?.active) this._raus(); return; } if (!this.innen(p, .15)) P.teleport(...welt(TUER, -2.35), ORT.rot, F); }
    if (ctx.waffe?.an) { ctx.waffe.weg?.(); this._stecken(); } P.scan = .19; P.near = P.rollt = P.besetzt = null; /* kein Aufsteigen durch die Wand */ if (P.hof) { P.hof.t = 5; P.hof.zu = P.hof.such = null; } const { janik: j, wirtin: w, gaeste, alle } = this.leute; this.uhr += dt; for (const q of alle) q.update(dt); this.name.visible = !j.bubble && !this.szene; const m = this.raum; m.dein.position.set(quer(p.x, p.z), F + .012, tief(p.x, p.z)); m.dein.visible = p.y < F + .3;
    { const n = ctx.sky?.night ?? 0; m.fenster?.color.setScalar(.12 + 1.15 * (1 - n)); if (m.winter.visible) { const s = Math.floor(ctx.time.now * .9) & 1; m.ketten[0].color.setScalar(s ? 1 : .35); m.ketten[1].color.setScalar(s ? .35 : 1); } }
    if (this.gewinkt > 0 && (this.gewinkt -= dt) <= 0 && !this.szene) j.play('idle'); if (!this.szene && !this.geht && this.uhr > 16) { this.uhr = 0; if (!this.biere) this._gruss(false); else this._renate(); }
    if (this.renT != null && (this.renT -= dt) <= 0) { this.renT = null; w.play('talk', { once: true }); w.say(this.renS, 3.6); }
    gaeste.forEach((q, i) => { if ((q.durst -= dt) > 0) return; q.durst = 11 + Math.random() * 9; if (!this.szene && Math.random() < .5) { const s = eins(T.GERAUNE.filter((e) => e[0] === i)); if (s) { q.say(s[1], 3); q.play('talk', { once: true }); } } else if (GAESTE[i].bier) { q.hold(this.kruege[i]); q.play('drink', { once: true, onEnd: () => q.hold(null) }); } });
  }
  /** nach Kamera und Himmel: Lampenlicht statt Tageslicht, und nach dem Sterni ein bisschen Seegang */
  late() {
    const { ctx } = this, { sky, camera: c, cam, scene, renderer } = ctx;
    if (this.drin && sky) { const k = 1 / (renderer.toneMappingExposure || 1), l = ctx.quality < 1 || !this.licht?.[0].parent ? 1.5 : 1; sky.hemi.color.setRGB(1.55, 1.38, 1.16).multiplyScalar(k * l); sky.hemi.groundColor.setRGB(.86, .68, .5).multiplyScalar(k * l); sky.sun.color.setRGB(0, 0, 0); const e = scene.environmentIntensity, q = sky.sunDir, y = q.y; scene.environmentIntensity = .14; q.y = -1; /* keine Sonnenstrahlen durch die Decke */ queueMicrotask(() => { scene.environmentIntensity = e; q.y = y; }); }
    if (this.voll && this.wankt < WANKT) { const t = this.wankt, k = this.voll * (cam.wackeln?.() ?? 1) * Math.min(1, t / 1.2) * Math.min(1, (WANKT - t) / 3); if (k > 0 && !cam.fn && !cam.photo && !ctx.player.vehicle) { c.rotateZ(Math.sin(t * 1.5) * .05 * k); c.rotateX(Math.sin(t * 1.07 + .6) * .014 * k); c.updateMatrixWorld(); } }
  }
}

export default {
  id: 'schlossmuehle', x: ORT.x, z: ORT.z, radius: 8,
  *build(ctx) {
    const f = yield* front(ctx), K = ctx.schlossmuehle = new Kneipe(ctx, f); f.winter.visible = !!edition.winter; ctx.bus.on('edition', () => { f.winter.visible = !!edition.winter; });
    K.sys = { id: 'schlossmuehle', update: (dt) => K.update(dt), late: () => K.late() }; const vor = { id: 'schlossmuehle:tuer', update: () => K.tuer() };
    const warte = () => {
      if (!ctx.interact || !ctx.cam || !ctx.ui?.marker || !ctx.booted && !ctx.player) return setTimeout(warte, 400); ctx.systems.unshift(vor); ctx.systems.push(K.sys); const ding = (x, z, r, o) => { const [X, Z] = welt(x, z); ctx.interact.add({ x: X, y: F, z: Z, r, key: 'use', raum: MARKE, ...o }); }, zufuss = () => !ctx.player.vehicle && !K.geht && !K.szene;
      ding(TUER, .7, 1.4, { prio: 1.5, /* F bleibt an der Tür, auch wenn die Schwalbe direkt davorsteht; zwei Schritte weiter gehört es wieder ihr */ label: { de: 'In die Schloßmühle' }, enabled: () => !K.drin && zufuss() && K.frei() && tief(ctx.player.pos.x, ctx.player.pos.z) > 0, action: () => K.hinein() });
      ding(TUER, RAUM.z1 - .3, 1.45, { label: { de: 'Hinaus auf die Straße' }, enabled: () => K.drin && zufuss(), action: () => K.hinaus() });
      ding(DEINS[0], DEINS[1] + .1, 1.6, { prio: .3, label: () => ({ de: K.biere >= GENUG ? 'Mit Janik reden' : K.biere ? 'Noch ein Sterni mit Janik' : 'Ein Sterni mit Janik' }), enabled: () => K.drin && zufuss() && K.frei(), action: () => K.anstossen() });
      ding(-1.35, THEKE.z1 + .7, 1.3, { label: { de: 'Renate ansprechen' }, enabled: () => K.drin && zufuss() && !(K.renT > 0), action: () => { K._renate(.1); if (ctx.camera.aspect < .95) ctx.ui.subtitle?.('Renate', { de: K.renS }, 3600, { voice: false }); /* hochkant ragt ihre Blase aus dem Bild */ } });
      ding(3.9, -5.65, 1.05, { label: { de: 'Poly-Spiel' }, enabled: () => K.drin && zufuss(), action: () => { ctx.audio?.play?.('click', { vol: .6 }); ctx.ui.toast?.({ de: 'Der Automat will 50 Pfennig. Du hast nur Euro. Highscore bleibt bei Renate.' }, { icon: 'spiel' }); } });
    }; warte();
    const [sx, sz] = welt(TUER, 1.6); (ctx.geraeumt ??= []).push({ x: sx, z: sz }); // kein Schneehaufen vor der Tür
    const weg = {}, raeumen = () => { const { vegetation: P, furniture: M } = ctx, o = [...welt(TUER, 1), 1.5]; if (P?.ground?.masks && !weg.v) { weg.v = true; P.clear(...o); } if (M?.clear && !weg.m) { weg.m = true; M.clear(...o); } }; raeumen(); if (!weg.v || !weg.m) ctx.bus.once('ready', raeumen);
    return { object3d: f.g, lodDist: 200, maxDist: 900 };
  },
};
