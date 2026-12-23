// Winterausrüstung der eigenen Schwalbe und ihres Fahrers: Lichterkette, Filzgeweih und Päckchen (von Haus aus dran), rote Pudelmütze oder Weihnachtsmütze. Ab- und anbauen in der Telefon-App „Schwalbe“.
// Gilt nur in der Winteredition. Im Sommer hängt alles im Schuppen, die Wahl bleibt gespeichert (save 'weihnacht.schwalbe').
//   new SchwalbenSchmuck(ctx): anlegen(), stand {an, muetze}, html() (Abschnitt für die App), klick(dataset) -> bool, frame(real), dispose()
const TEILE = [
  { id: 'lichterkette', name: 'Lichterkette', text: 'Hängt an der 6-Volt-Anlage. Uwe weiß von nichts.' }, { id: 'geweih', name: 'Geweih und rote Nase', text: 'Filz. Sie hört jetzt auf Rudolf, aber nur im Dezember.' }, { id: 'geschenke', name: 'Päckchen', text: 'Drei Stück auf dem Träger. Zwei sind für Käthe, eins klappert.' },
];
const MUETZEN = [['bommel', 'Pudelmütze'], ['zipfel', 'Weihnachtsmütze'], ['keine', 'Ohne']], HUT = { bommel: { k: 'muetze', c: '#b3202a', c2: '#f2ece0', pom: '#f2ece0', advent: 1 }, zipfel: { k: 'zipfel', c: '#b81d24', advent: 1 } };
let KETTE = null;

export class SchwalbenSchmuck {
  constructor(ctx) {
    this.ctx = ctx; const s = ctx.save.get('weihnacht.schwalbe', null) ?? {}; this.stand = { an: { lichterkette: true, geweih: true, geschenke: true, ...(s.an && typeof s.an === 'object' ? s.an : {}) }, muetze: HUT[s.muetze] || s.muetze === 'keine' ? s.muetze : 'bommel' };
    this.t = 0; this._war = this.winter; this.weg = [ctx.bus.on('schwalbe:mein', () => this.anlegen()), ctx.bus.on('save:reset', () => { this.stand = { an: { lichterkette: true, geweih: true, geschenke: true }, muetze: 'bommel' }; this.anlegen(); this.huete(); })]; import('../vehicles/schwalbe-modell.js').then((m) => { KETTE = m.KETTE; }).catch(() => {}); klaenge(ctx.audio);
  }
  get winter() { return !!this.ctx.edition?.winter; }
  /** Teile, die gerade dran sind, für vehicles.spawn('schwalbe', …, { zubehoer }) */
  teile() { const w = this.winter, o = {}; for (const t of TEILE) o[t.id] = w && !!this.stand.an[t.id]; return o; }
  anlegen() { this.ctx.schwalbe?.mine?.setZubehoer?.(this.teile()); }
  /** Mütze auf- oder absetzen. Die Wahl gehört zur Edition, nicht zur Kleidung: im gespeicherten Aussehen bleibt sie draußen */
  huete() {
    const p = this.ctx.player; if (!p?.restyle || !p.look) return; const soll = this.winter ? HUT[this.stand.muetze] ?? (p.look.hat?.advent || !p.look.hat ? false : p.look.hat) : p.look.hat?.advent || p.look.hat === false ? undefined : p.look.hat; const neu = JSON.stringify(soll ?? null) !== JSON.stringify(p.look.hat ?? null); if (neu || this._war !== this.winter) p.restyle({ hat: soll }, false); this._war = this.winter;
  }
  _merke() { this.ctx.save.set('weihnacht.schwalbe', this.stand); }
  html() {
    if (!this.winter) return ''; const s = this.stand; return `<h4>Winterschmuck</h4>${TEILE.map((t) => `<div class="teil"><span><b>${t.name}</b><small>${t.text}</small></span><span class="schalter"><button data-advent="${t.id}" data-w="1" class="${s.an[t.id] ? 'an' : ''}">Dran</button><button data-advent="${t.id}" data-w="0" class="${s.an[t.id] ? '' : 'an'}">Ab</button></span></div>`).join('')}
<div class="teil"><span><b>Kopf warm halten</b><small>Käthe besteht darauf. Welche, ist ihr egal.</small></span><span class="schalter">${MUETZEN.map(([id, n]) => `<button data-advent="muetze" data-w="${id}" class="${s.muetze === id ? 'an' : ''}">${n}</button>`).join('')}</span></div>`;
  }
  klick({ advent, w }) { if (!advent) return false; if (advent === 'muetze') { if (this.stand.muetze !== w) { this.stand.muetze = w; this.huete(); } } else { this.stand.an[advent] = w === '1'; this.anlegen(); } this._merke(); return true; }
  frame(real) { if (KETTE && this.winter) { this.t = (this.t + real) % 1e4; KETTE.value.set(1.5 + (this.ctx.sky?.night ?? 0) * 2.6, this.t); } }
  dispose() { for (const f of this.weg) f?.(); }
}
/** Schnee: Plumps in den Haufen, Gleiten der Kufen */
function klaenge(audio) {
  if (!audio?.register) return; const rausch = (ac, d) => { const b = ac.createBuffer(1, ac.sampleRate * d | 0, ac.sampleRate), x = b.getChannelData(0); let l = 0; for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; l = l * .6 + w * .4; x[i] = l * 1.6; } const s = ac.createBufferSource(); s.buffer = b; return s; };
  audio.register('schnee:plumps', (ac, out, o = {}) => { const n = ac.currentTime, s = rausch(ac, .5), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(2600 * (o.rate ?? 1), n); f.frequency.exponentialRampToValueAtTime(320, n + .3); g.gain.setValueAtTime(0, n); g.gain.linearRampToValueAtTime(.9, n + .012); g.gain.exponentialRampToValueAtTime(.001, n + .42); s.connect(f).connect(g).connect(out); s.start(); return { dur: .5, stop() { try { s.stop(); } catch { /* aus */ } } }; });
  audio.register('schnee:gleiten', (ac, out) => { const s = rausch(ac, 1.7), f = ac.createBiquadFilter(), g = ac.createGain(); s.loop = true; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .5; g.gain.value = .7; s.connect(f).connect(g).connect(out); s.start(); return { stop() { try { s.stop(); } catch { /* aus */ } } }; });
}
