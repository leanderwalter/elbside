// Zeichen über dem nächsten Auto, das man nehmen darf: zu Fuß ab 27 m Auto und Taste, unter 9 m dazu „Auto klauen“. Immer nur eins, gezeichnet als Marke (ui.marker), also auch auf der Minikarte.
// Nicht im Fahrzeug, im Film, in Minispielen, Kapiteln, Aufträgen und Schichten. Gerufen von vehicles.js (update); welches Auto: vehicles.naechstesAuto().
const WEIT = 27, NAH = 9, ROT = '#b5392b', { hypot, abs } = Math;
const STIL = `.els-marke.klau .info{display:none}.els-marke.klau .kern{animation:klau-wippt 1.7s ease-in-out infinite}@keyframes klau-wippt{50%{transform:translateY(-.32em)}}
.els-marke .klau-an{position:absolute;left:50%;bottom:3.2em;transform:translateX(-50%);display:flex;align-items:center;gap:.5em;white-space:nowrap;font:700 1.02em/1.1 var(--schrift-plakat);letter-spacing:.02em}.els-marke .klau-an .taste{font-size:1.05em}
.els-marke .klau-an.lang{padding:.38em .7em .38em .45em;background:rgb(15 38 37/.88)}.els-marke .klau-an.lang.stumm{padding-left:.7em}
@media(prefers-reduced-motion:reduce){.els-marke.klau .kern{animation:none}}`;

export class Automarke {
  constructor(ctx, fleet) { this.ctx = ctx; this.fleet = fleet; this.v = this.id = null; this.t = this.nr = 0; }
  /** darf man hier und jetzt ein Auto nehmen? */
  darf() { const { player: P, playing, ui, minigames, story, missionen, jobs } = this.ctx; return !!playing && P?.mode === 'foot' && !P.vehicle && !P.entering && !P.locked && !minigames?.active && !story?.active && !missionen?.lauf && !jobs?.active && !ui?.imFilm?.() && !ui?.isOpen?.(); }
  /** das eigene Auto hat schon eine Marke, die macht solange Platz */
  weg() { const { ui } = this.ctx, { id, v } = this; if (!id) return; this.v = this.id = null; const n = ui.markers?.get(id); n?.e?.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }); setTimeout(() => ui.marker(id, null), 190); if (v === this.fleet.own && this.ctx.player.vehicle !== v) this.fleet.zeigEigenes(); }
  update(dt) {
    if ((this.t -= dt) > 0) return; this.t = .15; const { player: P, ui, input, t } = this.ctx, F = this.fleet; if (!ui?.marker || !P?.pos) return;
    let v = null, d = 0; const an = P.near ?? P.rollt, greif = an && (an.kind === 'car' || an.kind === 'truck') ? an : null; if (this.darf()) { const q = greif ? null : F.naechstesAuto(P.pos.x, P.pos.z, WEIT); if (greif) v = greif; /* genau das, was F jetzt nimmt oder anhält */ else if (q && abs(q.v.pos.y - P.pos.y) < 4) { v = q.v; d = q.d; } const a = this.v; if (a && a !== v && !greif && F.nehmbar(a)) { const e = hypot(a.pos.x - P.pos.x, a.pos.z - P.pos.z); if (e < WEIT + 2 && (!v || e < d + 2.5)) { v = a; d = e; } } } // nicht zwischen zwei Autos hin und her springen
    if (v !== this.v) { this.weg(); if (!v) return; this.v = v; this.id = 'klau' + (this.nr ^= 1); if (v === F.own) ui.marker('auto', null); const n = this.n = ui.marker(this.id, { object3d: v.object3d, dy: (v.dims?.h ?? 1.5) + .45, label: v === F.own ? { de: 'Dein Auto' } : P._verb?.(v) ?? { de: 'Auto klauen' } /* dieselben Worte wie unten an der Taste */, icon: 'auto', color: ROT, edge: false, minor: true, max: WEIT + 4 }); this.s = null; if (!n?.e) return; if (!document.getElementById('automarke-stil')) { const s = document.createElement('style'); s.id = 'automarke-stil'; s.textContent = STIL; document.head.append(s); } n.e.classList.add('klau'); this.an = n.e.querySelector('.klau-an') ?? document.createElement('div'); this.an.className = 'klau-an'; n.e.querySelector('.kern').append(this.an); n.e.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' }); }
    if (!v || !this.n?.e) return; const lang = d < NAH, finger = !!this.ctx.touch?.on, k = finger || an && an !== v ? '' /* F tut gerade etwas anderes, z. B. auf die Schwalbe steigen */ : t(input.label('use')), s = k + lang + input.lastDevice; if (s === this.s) return; this.s = s; this.an.className = `klau-an${lang ? ' lang' : ''}${k ? '' : ' stumm'}`; this.an.innerHTML = k ? ui.taste(k) : ''; if (lang) { const b = document.createElement('span'); b.textContent = t(this.n.label); this.an.append(b); } // am Finger steht das Einsteigen auf dem Knopf
  }
}
