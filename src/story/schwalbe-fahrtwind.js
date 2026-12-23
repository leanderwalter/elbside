// Fahrtwind: Stilpunkte ohne Pause beim Schwalbefahren. Die Kunststücke meldet das Fahrzeug (Ereignis 'schwalbe:stil', v.stil), hier werden sie zur Kette.
// Kette: jedes Kunststück zählt Punkte × Faktor und zieht die Uhr wieder auf. Läuft sie ab, wird gutgeschrieben (kleine Münzen). Sturz: Kette gerissen.
//
// new Fahrtwind(sys): kette {roh, mal, rest 0..1, n, art} | null, rekorde {kette, sprung, hinterrad, schraeglage, drift, knapp, tempo, fluss}, update(dt), weg()
// Ereignis: 'schwalbe:kette' {punkte, mal, n, euro, rekord}
const { min, max, abs, round, floor } = Math;
export const ART = { knapp: { de: 'Haaresbreite' }, schraeglage: { de: 'Schräglage' }, sprung: { de: 'Sprung' }, drift: { de: 'Drift' }, hinterrad: { de: 'Hinterrad' }, fluss: { de: 'Freie Fahrt' }, geduckt: { de: 'Geduckt' }, treppe: { de: 'Treppe' } };
const DAUER = 5.2, ZEHN = (n) => new Intl.NumberFormat('de-DE').format(round(n)), komma = (n, k = 1) => n.toFixed(k).replace('.', ',');
/** Messwert lesbar: Einheit m, s; laufend auch Grad */
export const wert = (art, w, einheit) => w == null ? '' : art === 'knapp' ? `${max(1, round(w * 100))} cm` : einheit === 'm' ? `${round(w)} m` : einheit === '°' ? `${round(w)}°` : einheit === 's' ? `${komma(w)} s` : '';
const LIVE = { schraeglage: '°', drift: '°', hinterrad: 'm', sprung: 's' };

const CSS = `
.sws-wind { position: absolute; right: -.3em; bottom: -.4em; width: 15.2em; height: 15.2em; pointer-events: none; opacity: 0; transition: opacity .3s; font-family: var(--schrift-plakat); color: var(--papier); }
.sws-wind.an { opacity: 1; } .sws-wind svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; filter: drop-shadow(0 .08em .12em rgb(5 15 15 / .55)); }
.sws-wind path { fill: none; stroke-linecap: round; } .sws-wind .spur { stroke: var(--papier); stroke-opacity: .3; stroke-width: 1.6; } .sws-wind .rest { stroke: var(--messing-2, #f0c36a); stroke-width: 3.4; }
.sws-wind.knapp .rest { stroke: #ff8f78; }
.sws-wind .text { position: absolute; right: 14.7em; bottom: 2em; text-align: right; white-space: nowrap; text-shadow: 0 .05em .1em rgb(5 15 15 / .9), 0 0 .55em rgb(5 15 15 / .65); }
.sws-wind .art { display: block; font: 700 1.02em/1.15 var(--schrift-plakat); letter-spacing: .03em; min-height: 1.15em; } .sws-wind .art b { font-weight: 800; color: var(--messing-2, #f0c36a); margin-left: .3em; font-variant-numeric: tabular-nums; }
.sws-wind .zahl { display: inline-block; font: 800 2.55em/1 var(--schrift-plakat); letter-spacing: -.005em; font-variant-numeric: tabular-nums; }
.sws-wind .mal { display: inline-grid; place-items: center; min-width: 1.75em; height: 1.75em; margin-left: .38em; padding: 0 .2em; border-radius: 50%; background: var(--siegel); color: #fff3dc; font: 800 1.2em/1 var(--schrift-plakat); text-shadow: none; transform: rotate(-7deg); vertical-align: .28em; box-shadow: 0 .1em .25em rgb(5 15 15 / .5), inset 0 0 0 .09em rgb(255 240 215 / .45); font-variant-numeric: tabular-nums; }
.sws-wind .mal[hidden] { display: none; } .sws-wind.bank .zahl { color: var(--messing-2, #f0c36a); } .sws-wind.riss .zahl { color: #ffb3a4; text-decoration: line-through; text-decoration-thickness: .08em; } .sws-wind.riss .spur { stroke-dasharray: 9 7; }
.els.beruehrt .sws-wind { right: 1em; bottom: auto; top: 5.2em; width: auto; height: auto; } .els.beruehrt .sws-wind svg { display: none; } .els.beruehrt .sws-wind .text { position: static; }
@media (prefers-reduced-motion: reduce) { .sws-wind { transition: none; } }`;

// Bogen außen um den Tacho: von links unten über links nach oben
const R = 67.5, P = (g) => { const a = g * Math.PI / 180; return `${(76 + Math.cos(a) * R).toFixed(2)} ${(76 + Math.sin(a) * R).toFixed(2)}`; }, BOGEN = `M${P(152)}A${R} ${R} 0 0 1 ${P(318)}`, LANG = R * 166 * Math.PI / 180;

export class Fahrtwind {
  constructor(sys) {
    this.sys = sys; const { bus } = this.ctx = sys.ctx; this.kette = null; this.duckT = 0; this.trT = 0; this.trW = 0; this.uhr = 0; this.zeigt = 0; this.tempo = 0; this.meldT = 0;
    this.ab = [bus.on('schwalbe:stil', (e) => { if (e.v?.driver === 'player') this.stueck(e.art, e.punkte, e.wert, e.einheit, e); }), bus.on('schwalbe:sturz', () => this.riss()), bus.on('player:exit', () => this.kasse()), bus.on('minigame:start', () => this.weg())];
  }
  get rekorde() { return this.sys.st.rek; }
  get an() { return !!this.sys.faehrt && !this.ctx.minigames?.active; }

  /** ein Kunststück ist fertig */
  stueck(art, punkte, w, einheit) {
    if (!this.an) return; const K = this.kette ??= { roh: 0, mal: 1, rest: 1, n: 0, arten: new Set(), letzte: '', art: '' };
    K.n++; K.roh += punkte; const neu = !K.arten.has(art); K.arten.add(art); const alt = floor(K.mal); K.mal = min(9, K.mal + (K.n === 1 ? 0 : neu ? 1 : art !== K.letzte ? .5 : .2)); K.letzte = art; K.rest = 1; K.art = art; K.wert = wert(art, w, einheit); K.neu = .9;
    if (floor(K.mal) > alt) { this.stoss = 1; this.ctx.audio?.play?.('pop', { vol: .22, rate: .9 + K.mal * .09 }); }
    this.rekord(art, w);
  }
  /** Bestwerte der einzelnen Kunststücke; knapp: kleiner ist besser */
  rekord(art, w) { if (!Number.isFinite(w)) return; const r = this.rekorde, a = r[art]; if (art === 'knapp' ? !(a <= w) : !(a >= w)) { r[art] = +w.toFixed(2); this.sys.merken(); if (a && this.meldT <= 0 && (art === 'sprung' || art === 'hinterrad') && w > a * 1.05) { this.meldT = 25; this.ctx.ui.toast({ de: `Neue Bestmarke, ${ART[art].de}: ${wert(art, w, LIVE[art])}` }, { icon: 'stern' }); } } }
  riss() { const K = this.kette; if (!K) return; this.kette = null; if (K.roh * K.mal > 150) { this._zeige('riss', { de: 'Kette gerissen' }, K.roh * K.mal, null, 1.6); this.ctx.audio?.play?.('metal', { vol: .3, rate: .7 }); } }
  /** Kette ist zu Ende: gutschreiben */
  kasse() {
    const K = this.kette; if (!K) return; this.kette = null; const p = round(K.roh * floor(K.mal)), r = this.rekorde, alt = r.kette ?? 0, best = p > alt; if (p < 60) return;
    let euro = this.ctx.minigames?.active || this.ctx.story?.active ? 0 : p < 260 ? 0 : min(15, round((p / 260) ** .68)); if (best) { r.kette = p; if (alt > 400) euro += 3; } r.summe = (r.summe ?? 0) + p; this.sys.merken();
    if (euro) this.ctx.save.addMoney(euro, 'fahrtwind'); this._zeige('bank', best && alt > 400 ? { de: 'Neue Bestkette' } : { de: 'Fahrtwind' }, p, euro ? `+${euro} €` : '', best && alt > 400 ? 3 : 2.1);
    if (best && alt > 400) this.ctx.audio?.play?.('chime', { vol: .5 }); this.ctx.bus.emit('schwalbe:kette', { punkte: p, mal: floor(K.mal), n: K.n, euro, rekord: best });
  }
  weg() { this.kette = null; this.zeigt = 0; this.el?.classList.remove('an'); }

  update(dt) {
    this.meldT -= dt; const v = this.sys.faehrt; if (!this.an) { if (this.kette) this.kasse(); this._bild(dt, null); return; }
    const av = abs(v.speed ?? 0), S = v.stil, K = this.kette;
    if (av > this.tempo && v.wheelsOnGround) { this.tempo = av; if (av * 3.6 > (this.rekorde.tempo ?? 0) + 1) { this.rekorde.tempo = round(av * 3.6); } }
    // Geduckt: ein paar Sekunden flach über dem Lenker bei hohem Tempo
    if (v.controls?.boost && av > 18.5 && v.wheelsOnGround && !v.bremst) { if ((this.duckT += dt) > 4) { this.duckT = 0; this.stueck('geduckt', 18, 4, 's'); } } else this.duckT = max(0, this.duckT - dt * 2);
    // Treppe hinunter
    if ((this.uhr -= dt) < 0) { this.uhr = .12; const e = av > 3.5 && this.ctx.world.roads?.nearest(v.pos.x, v.pos.z, 4, (q) => q.c === 10); if (e && e.dist < e.edge.w / 2 + .3) { this.trW += av * .12; this.trT = .5; } } if (this.trT > 0 && (this.trT -= dt) <= 0) { if (this.trW > 2.5) this.stueck('treppe', 20 + this.trW * 4, this.trW, 'm'); this.trW = 0; }
    if (K) { const halt = !!S || (v.luft ?? 0) > .2; if (!halt) K.rest -= dt / DAUER * (av < 3 ? 2.2 : v.bremst ? 1.35 : av > 13.5 ? .7 : 1) * (1 + K.mal * .05); if (K.neu > 0) K.neu -= dt; if (K.rest <= 0) this.kasse(); }
    this._bild(dt, S && S.punkte > 6 ? S : null);
  }

  // ---------------------------------------------------------------- Anzeige
  _bau() {
    const H = this.ctx.ui?.e?.hud; if (!H) return null; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s); const d = this.el = document.createElement('div'); d.className = 'sws-wind'; d.setAttribute('aria-hidden', 'true');
    d.innerHTML = `<svg viewBox="0 0 152 152"><path class="spur" d="${BOGEN}"/><path class="rest" d="${BOGEN}" stroke-dasharray="${LANG.toFixed(1)} 999"/></svg><div class="text"><span class="art"><span></span><b></b></span><span class="zahl">0</span><span class="mal" hidden>×2</span></div>`; H.append(d);
    this.q = { rest: d.querySelector('.rest'), art: d.querySelector('.art span'), wert: d.querySelector('.art b'), zahl: d.querySelector('.zahl'), mal: d.querySelector('.mal') }; return d;
  }
  _set(e, s) { if (e._s !== s) { e._s = s; e.textContent = s; } }
  _zeige(kl, text, zahl, w, sek) { if (!this.el && !this._bau()) return; const d = this.el; this.zeigt = sek; d.classList.remove('bank', 'riss', 'knapp'); d.classList.add('an', kl); this._set(this.q.art, this.ctx.t(text)); this._set(this.q.wert, w ?? ''); this._set(this.q.zahl, ZEHN(zahl)); this.q.mal.hidden = true; this._rest(kl === 'bank' ? 1 : 0); if (kl === 'bank') this.q.zahl.animate?.([{ transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
  _rest(k) { const s = (LANG * max(0, k)).toFixed(1); if (this._r !== s) { this._r = s; this.q.rest.setAttribute('stroke-dasharray', `${s} 999`); this.q.rest.style.opacity = k > .01 ? 1 : 0; } }
  _bild(dt, S) {
    const K = this.kette, d = this.el ?? (K || S ? this._bau() : null); if (!d) return; if (this.zeigt > 0 && !K && !(S && S.punkte > 25)) { this.zeigt -= dt; if (this.zeigt <= 0) d.classList.remove('an'); return; }
    if (!K && !S) { if (d.classList.contains('an')) d.classList.remove('an'); return; } this.zeigt = 0; d.classList.add('an'); d.classList.remove('bank', 'riss'); const q = this.q, mal = K ? floor(K.mal) : 1, ziel = ((K?.roh ?? 0) + (S?.punkte ?? 0)) * mal;
    this.ist = K?.n || S ? (this.ist ?? 0) + (ziel - (this.ist ?? 0)) * min(1, dt * 11) : 0; if (abs(ziel - this.ist) < 1) this.ist = ziel; if (this.ist > ziel * 1.5 + 40) this.ist = ziel;
    if (S && !(K?.neu > 0)) { this._set(q.art, ART[S.art] ? this.ctx.t(ART[S.art]) : ''); this._set(q.wert, wert(S.art, S.wert, LIVE[S.art])); } else if (K) { this._set(q.art, K.art ? this.ctx.t(ART[K.art]) : ''); this._set(q.wert, K.wert ?? ''); }
    this._set(q.zahl, ZEHN(this.ist)); q.mal.hidden = mal < 2; this._set(q.mal, '×' + mal); if (this.stoss) { this.stoss = 0; q.mal.animate?.([{ transform: 'rotate(-18deg) scale(1.7)' }, { transform: 'rotate(-7deg)' }], { duration: 280, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); }
    this._rest(K ? S ? 1 : K.rest : .0); d.classList.toggle('knapp', !!K && !S && K.rest < .28);
  }
}
