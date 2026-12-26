// „Rohr & Riegel“: Rudi Rohrbruchs Schuppen im Hafen Kleinwittenberg. Verkauft Waffen (player/waffen-arten.js) und Munition. Nebenan steht Schwager Manni und nimmt fremde Autos (ganoven-hehler.js).
// ctx.waffenhandel = { hof {x, z, h}, oeffne() -> bool, kaufe(id), fuelle(id), fuelleAlle(), offen, war (schon mal da gewesen), rudi, manni (Peds, nur in der Nähe) }
// Ereignisse: waffenhandel:kauf {id, preis}, waffenhandel:munition {id (oder 'alle'), preis}, waffenhandel:erst {}
// Schuppen und Leute entstehen erst in der Nähe, in kleinen Stücken über das Zeitkonto (core/takt.js), und gehen weit weg wieder.
import * as THREE from 'three';
import { ARTEN, FOLGE } from '../player/waffen-arten.js';
import { umriss } from '../player/waffen-anzeige.js';
import { HOF, RUDI, MANNI, hof, geld } from './ganoven-daten.js';
import { hofBau, hofSchild, hofTafel } from './ganoven-bau.js';
import { ding } from './collectibles-bau.js';
import { Schaufenster } from './shop-schaufenster.js';
import { rollen } from './shop-rollen.js';
import { takt } from '../core/takt.js';
import './jobs-shop.css';
import './ganoven.css';
const { hypot, random, PI } = Math, aus = (l) => l[random() * l.length | 0], esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const TRESEN = hof(0, -3.35), WARE = FOLGE.filter((id) => ARTEN[id].preis), REITER = [['Handlich', WARE.filter((id) => ARTEN[id].art !== 'krass')], ['Hinterzimmer', WARE.filter((id) => ARTEN[id].art === 'krass')]];
const STUECK = { senf: 'Spritzer', tacker: 'Thesen', flammen: 'Stöße', blitz: 'Ladungen', ofenrohr: 'Raketen', sauger: 'Züge', gans: 'Gänse', luftschlag: 'Anrufe' };
/** Geschichte, Mission, Minispiel oder Haus: dann hat der Laden zu */
export const gestoert = (ctx) => !ctx.playing || !!(ctx.minigames?.active || ctx.story?.active || ctx.missionen?.aktiv || ctx.coup || ctx.nurRaum);

export default {
  id: 'waffenhandel', hof: HOF, war: false, offen: false,
  init(ctx) {
    this.ctx = ctx; this.t = 0; this.koerper = []; const lies = () => { this.war = !!ctx.save.get('waffenhandel', null)?.war; }; lies(); ctx.bus.on('save:reset', lies);
    ctx.interact.add({ x: TRESEN.x, z: TRESEN.z, r: 2.7, prio: .06, label: { de: 'Rudis Rohre und Riegel' }, enabled: () => !gestoert(ctx) && !!this.modell, action: () => this.oeffne() });
    ctx.bus.on('ready', () => ctx.map?.add?.({ id: 'waffenhandel', art: 'waffen', x: TRESEN.x, z: TRESEN.z, name: { de: RUDI.laden }, kurz: 'Waffen kaufen', rang: -1, ab: 0, icon: 'waffe', text: { de: 'Rudi Rohrbruch, Rohrleitungen. An- und Verkauf. Der Schuppen hinterm Lagerhaus. Manni nimmt nebenan Autos ohne Papiere.' }, platz: { x: hof(0, -7).x, z: hof(0, -7).z, h: HOF.h + PI } }));
  },

  // --- Hof ---
  *_bau() {
    const { ctx } = this, w = ctx.world, g = new THREE.Group(), it = hofBau(!!ctx.edition?.winter); let r; do { r = it.next(); if (!r.done) yield; } while (!r.done); g.add(ding(r.value)); yield; const karte = hofSchild(); g.add(new THREE.Mesh(hofTafel(), new THREE.MeshStandardMaterial({ map: karte, roughness: .85 })));
    let y = 1e9; for (const [u, v] of [[-4, -2], [4, -2], [-4, 2], [4, 2], [0, 0]]) { const p = hof(u, v); y = Math.min(y, w.height(p.x, p.z)); } g.position.set(HOF.x, y + .02, HOF.z); g.rotation.y = HOF.h; g.name = 'waffenhandel'; g.karte = karte; ctx.scene.add(g); ctx.programme?.vorrat?.(g); this.modell = g;
  },
  _waende() { // Körper stehen vor dem Modell: Niemand soll durch einen halben Schuppen fahren
    const w = this.ctx.world, y = w.height(HOF.x, HOF.z), k = (u, v, W, D, h) => { const p = hof(u, v); this.koerper.push(w.addCollider({ type: 'box', x: p.x, z: p.z, w: W, d: D, rot: HOF.h, y0: y - 1, y1: y + h, kind: 'metal' })); };
    k(0, 2.25, 8.6, .3, 3); k(-4.2, 0, .3, 4.6, 3); k(4.2, 0, .3, 4.6, 3); k(0, -2, 4.4, .8, 1.05); k(-3.2, -2.25, 2.1, .3, 3); k(3.2, -2.25, 2.1, .3, 3); k(-5.4, -2, 1.3, 1, .9); k(-7.2, -.6, 1.3, 1, .62); k(5.5, -2, 1.4, 1.5, .9); k(7.6, -.7, 1.3, 1, .32); k(-6.35, -2.35, 1, .6, .88);
  },
  _abbau() { const w = this.ctx.world; for (const c of this.koerper) w.removeCollider(c); this.koerper.length = 0; this.bau = null; const g = this.modell; if (g) { g.removeFromParent(); for (const m of g.children) { m.geometry.dispose(); if (m.material.map) m.material.dispose(); } g.karte.dispose(); this.modell = null; } this._leute(false); },
  _leute(an) {
    const P = this.ctx.peds; if (!P?.akteur) return; if (!an) { for (const k of ['rudi', 'manni']) if (this[k]) { if (this[k].aktiv) P.entlassen(this[k]); this[k] = null; } return; }
    const wer = (k, o, u, v, dreh = 0) => { if (this[k]?.aktiv) return; const p = hof(u, v), q = this[k] = P.akteur({ x: p.x, z: p.z, h: HOF.h + dreh, ...o }); q.stummAuf = true; };
    wer('rudi', { name: RUDI.name, outfit: 'arbeiter', hat: 'schieber', female: false, age: 58, seed: 5001, anim: 'arms' }, 0, -1.15); wer('manni', { name: MANNI.name, outfit: 'opa', hat: 'cap', female: false, age: 49, seed: 5002, anim: 'read' }, -6.4, -3.25, -.35);
  },

  // --- Theke ---
  kaufe(id) { const { ctx } = this, A = ARTEN[id], S = ctx.waffe.arsenal; if (!A?.preis || S.hat(id) || !ctx.shop.bezahle(A.preis, 'waffe')) return false; S.gib(id); ctx.bus.emit('waffenhandel:kauf', { id, preis: A.preis }); return true; },
  fuelle(id) { const { ctx } = this, A = ARTEN[id], S = ctx.waffe.arsenal; if (!S.hat(id) || !A.schachtel || S.voll(id) || !ctx.shop.bezahle(A.schachtel.preis, 'munition')) return false; S.fuelle(id); ctx.bus.emit('waffenhandel:munition', { id, preis: A.schachtel.preis }); return true; },
  /** Was fehlt zum Vollsein? alles: Preis für alle Taschen, L: [id, …] je Schachtel, soweit das Geld reicht (reihum, damit jede etwas abbekommt), preis: was L kostet */
  _bedarf() {
    const S = this.ctx.waffe.arsenal, q = WARE.filter((id) => S.hat(id) && ARTEN[id].schachtel).map((id) => ({ id, p: ARTEN[id].schachtel.preis, n: Math.ceil((ARTEN[id].hoechstVorrat - S.vorrat(id)) / ARTEN[id].schachtel.n) })).filter((z) => z.n > 0), alles = q.reduce((s, z) => s + z.n * z.p, 0), L = []; let geldDa = this.ctx.save.money, preis = 0;
    for (let los = true; los;) { los = false; for (const z of q) if (z.n > 0 && preis + z.p <= geldDa) { z.n--; preis += z.p; L.push(z.id); los = true; } } return { alles, L, preis };
  },
  fuelleAlle() { const { ctx } = this, B = this._bedarf(); if (!B.L.length || !ctx.shop.bezahle(B.preis, 'munition')) return false; for (const id of B.L) ctx.waffe.arsenal.fuelle(id); ctx.bus.emit('waffenhandel:munition', { id: 'alle', preis: B.preis }); return true; },
  async oeffne() {
    const { ctx } = this; if (this.offen || gestoert(ctx) || !ctx.waffe?.arsenal) return false; this.offen = true; ctx.waffe.weg();
    if (!this.war) { this.war = true; ctx.save.set('waffenhandel', { war: 1 }); ctx.player.lock('waffenhandel'); try { await ctx.ui.dialog({ name: RUDI.name, text: RUDI.erst.map((de) => ({ de })) }); } finally { ctx.player.unlock('waffenhandel'); } ctx.bus.emit('waffenhandel:erst', {}); if (gestoert(ctx)) { this.offen = false; return false; } }
    this._theke(); return true;
  },
  _theke() {
    const { ctx } = this, { ui } = ctx, S = ctx.waffe.arsenal, d = document.createElement('div'); d.className = 'jsh-laden papier wagen gn-laden'; d.style.setProperty('--laden', '#5a4632'); let w = Math.max(0, WARE.findIndex((id) => !S.hat(id) && ARTEN[id].preis <= ctx.save.money)); if (S.an !== 'pistole') w = WARE.indexOf(S.an); let r = +(ARTEN[WARE[w]].art === 'krass');
    d.innerHTML = `<div class="markise"></div><header><div><span class="kapital">Rohrleitungen aller Art, ${esc(HOF.wo.split(',')[0])}</span><h2 class="druck">${esc(RUDI.laden)}</h2></div><b class="kasse druck"></b></header><p class="spruch"><b>Rudi:</b> <span>${esc(aus(RUDI.spruch))}</span></p><div class="innen"></div><footer><button class="knopf leise" data-zu>Ich war nie hier</button></footer>`;
    const innen = d.querySelector('.innen'), sag = (t) => { d.querySelector('.spruch span').textContent = t; }, schau = this.schau ??= new Schaufenster(ctx); let gezeigt = null, ohne = false, liste = -1;
    const mal = (fokus) => {
      const A = ARTEN[WARE[w]], B = this._bedarf(), hat = S.hat(A.id), an = S.an === A.id, arm = (n) => ctx.save.money < n ? 'data-arm' : ''; d.querySelector('.kasse').textContent = geld(ctx.save.money); const n = S.vorrat(A.id) + S.geladen(A.id), oben = liste === r ? innen.querySelector('.regal')?.scrollTop ?? 0 : 0; liste = r;
      innen.innerHTML = `<div class="buehne"><div class="fenster"></div><div class="info"><b class="druck">${esc(A.name)}</b><em>${esc(A.sorte)}</em><p>${esc(A.text)}</p><div class="gn-werte">${Object.entries(A.werte).map(([k, v]) => `<span>${k}<i style="--v:${v}"></i></span>`).join('')}<span class="gn-mag">Magazin <b>${A.magazin}</b></span></div>${hat ? `<button class="knopf rot" data-an ${an ? 'disabled' : ''}>${an ? 'Trägst du' : 'Ausrüsten'}</button><button class="knopf" data-muni ${S.voll(A.id) ? 'disabled' : ''} ${arm(A.schachtel.preis)}>${S.voll(A.id) ? 'Taschen voll' : `${esc(A.schachtel.name)}, ${geld(A.schachtel.preis)}`}</button><small>Dabei: ${n} von ${A.hoechstVorrat + A.magazin}</small>` : `<button class="knopf rot" data-kauf ${arm(A.preis)}>Kaufen, ${geld(A.preis)}</button><small>${A.dabei + A.magazin} ${STUECK[A.id] ?? 'Schuss'} sind dabei</small>`}</div></div><div class="gn-lager"><div class="gn-reiter" role="tablist">${REITER.map(([n, L], i) => `<button data-r="${i}" role="tab" aria-selected="${i === r}" class="${i === r ? 'an' : ''}">${n}<small>${L.filter((id) => S.hat(id)).length} von ${L.length}</small></button>`).join('')}</div><div class="regal">${REITER[r][1].map((id) => { const B = ARTEN[id], i = WARE.indexOf(id); return `<button data-w="${i}" class="${i === w ? 'an' : ''}">${umriss(id)}<b>${esc(B.name)}<small>${esc(B.sorte)}</small></b><i>${S.hat(id) ? S.an === id ? 'in der Tasche' : 'deins' : geld(B.preis)}</i></button>`; }).join('')}</div>${WARE.some((id) => S.hat(id)) ? `<button class="knopf gn-alles" data-alles ${B.alles ? '' : 'disabled'} ${arm(B.L.length ? 0 : 1e9)}>${!B.alles ? 'Alles randvoll' : B.L.length && B.preis < B.alles ? `Auffüllen, soweit’s reicht, ${geld(B.preis)}` : `Alles auffüllen, ${geld(B.alles)}`}</button>` : ''}</div>`;
      innen.querySelector('.fenster').append(schau.canvas); if (gezeigt !== A.id) { gezeigt = A.id; const B = ctx.waffe.bild, g = B?._modell && (B.modelle[A.id] ??= B._modell(A.id))?.gun; if (g) { const k = new THREE.Group(), c = g.clone(); c.visible = true; c.position.set(0, 0, 0); c.rotation.set(0, PI / 2, 0); c.scale.setScalar(1); c.traverse((o) => { o.visible = true; o.frustumCulled = false; }); k.add(c); schau.dreh = -.55; const s = new THREE.Box3().setFromObject(k).getSize(new THREE.Vector3()); schau.zeige({ ding: k }); k.position.y += Math.max(s.y * 1.05, hypot(s.x, s.z) * .34) * .8 - s.y / 2; /* schwebt über dem Teller, groß wie klein in der Mitte des Fensters (Maß wie im Schaufenster) */ } else { schau.leer(); if (schau.grund) schau.g.putImageData(schau.grund, 0, 0); } ohne = !g; }
      if (ohne) innen.querySelector('.fenster').insertAdjacentHTML('beforeend', `<div class="gn-umriss">${umriss(A.id)}</div>`); // Modell fehlt: Umriss auf leerer Bühne
      const R = innen.querySelector('.regal'), hin = () => { const b = R.querySelector('.an'), rand = b?.offsetHeight ?? 0; R.scrollTop = oben; if (b) R.scrollTop = Math.max(Math.min(oben, b.offsetTop - rand * .3), b.offsetTop + rand * 1.9 - R.clientHeight); }; hin(); if (!d.isConnected) requestAnimationFrame(hin); /* Liste bleibt stehen, das Gewählte ist zu sehen */ rollen(R); if (fokus) (d.querySelector(fokus + ':not([disabled])') ?? d.querySelector(`[data-w="${w}"]`))?.focus({ preventScroll: true });
    };
    const blatt = this.blatt = (n, vonRand) => { n = (n + REITER.length) % REITER.length; if (n === r) return; r = n; const L = REITER[r][1]; w = WARE.indexOf(L.find((id) => !S.hat(id) && ARTEN[id].preis <= ctx.save.money) ?? L[0]); if (r) sag(aus(RUDI.hinten)); ui.sound?.('click', .3); mal(vonRand ? `[data-w="${w}"]` : `[data-r="${r}"]`); };
    let zu = null; const ende = () => { if (!zu) return; const f = zu; zu = null; f(); schau.leer(); this.offen = false; }; this.schliesse = ende;
    d.addEventListener('click', (e) => {
      const b = e.target.closest('button'), id = WARE[w]; if (!b) return; if ('zu' in b.dataset) return ende(); if (b.dataset.w != null) { w = +b.dataset.w; ui.sound?.('click', .3); return mal(`[data-w="${w}"]`); } if (b.dataset.r != null) return blatt(+b.dataset.r); if (ctx.shop.doppelt()) return;
      if ('kauf' in b.dataset) { if (this.kaufe(id)) { ctx.shop.fest(); sag(RUDI.dazu[id] ?? aus(RUDI.gekauft)); this.rudi?.spiel?.('nod', { once: true }); ctx.audio?.play?.(ARTEN[id].ladeklang, { vol: .6 }); mal('[data-muni]'); } else sag(aus(RUDI.arm)); }
      else if ('muni' in b.dataset) { if (this.fuelle(id)) { sag(S.voll(id) ? aus(RUDI.voll) : aus(RUDI.munition)); mal('[data-muni]'); } else sag(aus(RUDI.arm)); }
      else if ('alles' in b.dataset) { if (this.fuelleAlle()) { ctx.shop.fest(); sag(aus(RUDI.alles)); mal('[data-alles]'); } else sag(aus(RUDI.arm)); }
      else if ('an' in b.dataset) { S.waehle(id); S.merke(); ctx.audio?.play?.('pistole_raus', { vol: .6 }); sag('Steht dir. Zieh’s aber nicht hier.'); mal('[data-muni]'); }
    });
    mal(); zu = ui.panel(d, { modal: true, eigen: true, onEsc: ende, fokus: d.querySelector('[data-w].an') });
  },

  update(dt, ctx) {
    if (this.bau && takt.darf(ctx, 'waffenhandel', 2)) { const t0 = performance.now(); if (this.bau.next().done) this.bau = null; takt.nimm(ctx, performance.now() - t0); }
    if ((this.t -= dt) > 0) return; this.t = .5; const p = ctx.player?.vehicle?.pos ?? ctx.player?.pos; if (!p) return; const d = hypot(p.x - HOF.x, p.z - HOF.z), film = ctx.coup || ctx.minigames?.active;
    if (d < 190 && !this.koerper.length) { this._raeume(); this._waende(); this.bau = this._bau(); } else if (d > 420 && this.koerper.length) this._abbau(); if (this.modell) this.modell.visible = d < 260;
    if (d < 75 && !film) { if (!this.rudi?.aktiv || !this.manni?.aktiv) this._leute(true); if (d < 6 && !this.gruss) { this.gruss = 1; if (!this.offen) this.rudi?.sage?.(this.war ? aus(['Ach, du wieder. Hast du geputzt?', 'Pssst. Rohre!', 'Heute im Angebot: nichts gesehen.']) : 'Psst! Du da!'); } else if (d > 25) this.gruss = 0; } else if (d > 95 || film) this._leute(false);
    if (this.offen && this.schliesse && gestoert(ctx)) this.schliesse();
  },
  /** Autos, die auf dem Hof parken, stehen im Weg */
  _raeume() { const V = this.ctx.vehicles, mein = this.ctx.player?.vehicle; for (const v of [...V?.list ?? []]) if (v !== mein && !v.driver && !v.mine && !v.owned && !v.garage && v !== V.own && hypot(v.pos.x - HOF.x, v.pos.z - HOF.z) < 5.5) V.remove(v); },
  frame(real) {
    if (!this.offen) return; this.schau?.frame(real); const b = this.ctx.input.gamepad?.buttons, d = (b?.[5]?.pressed ? 1 : 0) - (b?.[4]?.pressed ? 1 : 0); if (d && d !== this.lr) this.blatt?.(d > 0 ? 1 : 0, true); this.lr = d; // L und R blättern zwischen den Reitern
  },
};
