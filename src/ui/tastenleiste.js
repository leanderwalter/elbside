// Tastenleiste unten in der Bildmitte: Wer nie eine Anleitung liest, sieht in jeder Lage, was er jetzt drücken kann. Aussehen in tastenleiste.css.
// Zwei Zeilen: oben groß, was F gerade tut (als Angebot „leiste“ in ui.prompt, neben allem anderen, was angeboten wird), darunter klein die übrigen Tasten.
// Was F tut, sagt player.angebot(). Zu Fuß zeigt es schon player.prompt('use'); steht irgendein Angebot auf F im Bild, kommt hier keins dazu.
// Die kleinen verblassen, wenn man sie in dieser Lage kennt (jede dreimal gedrückt und 40 s gefahren), und kommen wieder, sobald man 6 s steht. Die große bleibt.
// Aus: settings.tastenhilfe === false, mit dem Finger (dort stehen Knöpfe), im Film, im Minispiel, in Menü, Karte, Gespräch und Fotomodus.
// menu.kursTaste = Aktion oder Liste davon: Die zeigt gerade der Schnellkurs, hier fehlt sie dann. Aktionen heißen wie in input.js.
import './tastenleiste.css';
import { t } from '../core/i18n.js';

const TAKT = 8, OFT = 3, FAHRT = 40, STEHT = 6; // jedes wievielte Bild; so oft gedrückt gilt eine Taste als bekannt; Sekunden unterwegs; Sekunden im Stand
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const GAS = [['fwd'], 'Gas'], BREMSE = [['back'], 'Bremse'], LENKEN = [['left', 'right'], 'Lenken'], HOCH = [['jump'], 'Hoch'], RUNTER = [['sprint'], 'Runter'], KURVE = [['left', 'right'], 'Kurve'];
const AUTO = (v) => [GAS, BREMSE, LENKEN, ...v.kind === 'car' && !v.def?.freeroll ? [[['handbrake'], 'Drift']] : [], [['horn'], v.def?.siren ? 'Sirene' : 'Hupe'], ...v.def?.radio === false ? [] : [[['radio'], 'Radio']]];
const RUDER = { ruder: 'Rudern', paddel: 'Paddeln', tret: 'Treten', stake: 'Staken' };
/** [[Aktionen, Text], …] je Fahrzeugart */
const KLEIN = {
  moto: (v) => [GAS, BREMSE, LENKEN, [['handbrake'], v.type === 'schwalbe' ? 'Drift' : 'Enge Kurve'], [['sprint'], 'Schneller']],
  bike: (v) => [[['fwd'], 'Treten'], BREMSE, LENKEN, [['handbrake'], v.def?.huepf ? 'Hüpfen' : 'Enge Kurve'], [['sprint'], 'Schneller']],
  car: AUTO, truck: AUTO, bus: AUTO,
  boat: (v) => { const r = RUDER[(v.K ?? v.def?.K)?.drive]; return [[['fwd'], r ?? 'Gas'], [['back'], r ? 'Zurück' : 'Rückwärts'], LENKEN, [['sprint'], 'Schneller']]; },
  plane: (v) => v.def?.segel ? [HOCH, RUNTER, KURVE] : [[['fwd'], 'Mehr Gas'], [['back'], 'Weniger'], KURVE, HOCH, RUNTER, ...v.type === 'f17' ? [[['horn'], 'Landehilfe']] : []],
  heli: (v) => v.type === 'ballon' ? [[['jump'], 'Brenner'], [['sprint'], 'Ventil']] : [HOCH, RUNTER, [['fwd'], 'Vor'], [['back'], 'Zurück'], LENKEN],
  other: (v) => v.type === 'draisine' ? [[['fwd', 'back'], 'Abwechselnd pumpen'], [['handbrake'], 'Wenden']] : v.type === 'pferd' ? [[['fwd'], 'Los'], [['back'], 'Brr'], LENKEN, [['jump'], 'Sprung'], [['sprint'], 'Galopp']] : [GAS, BREMSE, LENKEN],
};
const GEHEN = ['fwd', 'left', 'back', 'right'];

export class Tastenleiste {
  constructor(ctx, ui, el) { Object.assign(this, { ctx, ui, el, n: 0, dt: 0, steht: 0, kennt: {}, sig: '', bremst: false, gross: null, stuerzT: -1e9 }); ctx.bus?.on?.('player:teleport', () => { this.stuerzT = performance.now(); }); /* im Rennen: gerade zurück auf die Strecke gestellt */ }
  frame(real) {
    this.dt += real; if (++this.n % TAKT) return; const dt = this.dt; this.dt = 0;
    if (!this._darf()) { this._f(null); this._zeile([]); return; } const { player: p } = this.ctx, v = p.vehicle; this._f(this._was(p, v)); this._zeile(this._knapp(this._klein(p, v))); this._kennt(p, v, dt);
  }
  /** im Rennen nur das Nötige: Wer dort sitzt, weiß, wo das Gas ist, und zwei Zeilen lagen über dem Ortsschild. Mit anderen gilt der Neustart für alle, das steht dabei */
  _knapp(L) { const R = this.ctx.rennen; if (!R?.lauf) return L; return L.filter((q) => q !== GAS && q !== BREMSE && q !== LENKEN && !['horn', 'radio', 'back'].includes(q[0][0])).map((q) => R.zuMehreren && q[0].includes('skip') ? [q[0], q[1].replace(/halten: Neustart$/, 'lange: Neustart für alle')] : q); }
  /** Steuert der Spieler gerade selbst, und liegt nichts darüber? */
  _darf() {
    const { ctx, ui } = this, { player: p } = ctx; return ctx.settings.tastenhilfe !== false && !!ctx.playing && !ctx.paused && !!p && !p.locked && ['foot', 'swim', 'vehicle'].includes(p.mode) && !ctx.touch?.on && !ctx.minigames?.active && !ctx.menu?.open && !ctx.map?.isOpen && !ctx.cam?.photo && !ctx.traffic?.riding && !ui.isOpen() && !ui.imFilm() && !document.documentElement.classList.contains('st-kino');
  }
  /** was F gerade tut: Text oder null */
  _was(p, v) {
    if (this._imKurs('use') || this.ui.aufforderungen().some((h) => h.key === 'use' && h.id !== 'leiste')) return null; const a = p.angebot?.(); if (a !== undefined) return a?.text ?? null;
    return v && p.free && v.exitable !== false ? { de: v.kind === 'moto' || v.kind === 'bike' || v.type === 'pferd' ? 'Absteigen' : 'Aussteigen' } : null;
  }
  _imKurs(a) { const m = this.ctx.menu; return !!m?.kursLaeuft && [m.kursTaste].flat().includes(a); }
  _f(text) {
    const s = text ? t(text) : null, b = !!s && !!this.ctx.player.bremstAb; if (b !== this.bremst) this.ui.prompt('leiste:bremst', (this.bremst = b) ? { de: 'Bremst. Gleich stehst du.' } : null); if (s !== this.gross) this.ui.prompt('leiste', (this.gross = s) && text, { key: 'use', label: text });
  }
  /** Taste für die Pistole (player/waffe.js). Zu Fuß gibt es am großen Gamepad keine: Dort zieht das Zielen sie, und sie steckt von allein weg */
  _pistole() { return this.ctx.input.hat('waffe') ? 'waffe' : null; }
  /** Rennen am kleinen Controller: Neustart steht nur da, wenn man ihn brauchen könnte, in den ersten Sekunden, nach einem Abflug und solange man danebensteht. Dafür fehlt das Radio */
  _neustart(R) { const j = performance.now(); return R.phase === 'fahrt' && (j - R.start < 12e3 || j - this.stuerzT < 8e3 || R.neben > 1.5 || R.fest > 1); }
  _klein(p, v) {
    const C = this.ctx.coup?.leiste; if (C) return C; /* Szene eines Coups nennt ihre Tasten selbst (story/coup) */ const SZ = this.ctx.schanzen?.leiste; if (SZ) return SZ; /* im Baumodus stehen sie im Baufeld (story/schanzen.js) */ const W = this.ctx.waffe, P = this._pistole(); if (W?.rad?.offen) return []; /* das Rad sagt selbst, wie es geht */ if (W?.an && W.darf()) return [[['fire'], 'Schießen'], [v || this.ctx.input.lastDevice === 'gamepad' ? ['aim'] : ['aim', 'zielen'], (W.art?.zoom ? 'Fernrohr' : 'Zielen')], ...W.rohr && this.ctx.input.lastDevice === 'gamepad' ? [[this.ctx.input.klein ? ['zoomNah'] : ['zoomNah', 'zoomFern'], 'Zoom']] : [], ...v || this.ctx.input.finger ? [] : [[['back'], '2×: Umdrehen']], ...W.arsenal?.mehrere && !W._nurPistole() ? [[['waffenwahl'], 'Waffenrad']] : [], ...P ? [[[P], 'Wegstecken']] : []];
    if (v) { const L = (KLEIN[v.kind] ?? KLEIN.car)(v), R = this.ctx.rennen, kl = this.ctx.input.klein; if (R?.lauf) { const neu = kl && this._neustart(R); return [...kl ? L.filter((z) => z[1] !== 'Radio' && !(neu && z[1] === 'Hupe') /* sonst zwei Zeilen */) : L, ...!kl ? [[['skip'], 'Zurück, halten: Neustart']] : neu ? [[['skip'], 'halten: Neustart']] : [], [['use'], 'Halten: Rennen verlassen']]; } return v.kind === 'moto' && P && W?.darf?.() ? [...L, [[P], 'Pistole']] : L; } if (p.mode === 'swim') return [[GEHEN, 'Schwimmen'], [['sprint'], 'Schneller']];
    const S = this.ctx.schwalbe, m = S?.mine, ruf = S?.besitzt && !this.ctx.nurRaum && !this.ctx.missionen?.aktiv && !(m && !m.removed && Math.hypot(m.pos.x - p.pos.x, m.pos.z - p.pos.z) < 9); return [[GEHEN, 'Laufen'], [['sprint'], 'Rennen'], ...ruf ? [[['schwalbe'], 'Schwalbe rufen']] : [], ...W?.darf?.() ? [[[P ?? 'aim'], 'Pistole']] : [], ...this.ctx.settings.minimap === false ? [[['map'], 'Karte & Teleport']] : []]; // sonst steht M am Rand der kleinen Karte (ui.js, Minikarte)
  }
  /** kleine Zeile; was oben schon groß steht (Missionen, Kapitel, Spiele nennen ihre Tasten selbst), fehlt unten */
  _zeile(L) {
    const { input } = this.ctx; this.alle = L.filter(([A]) => A.some((a) => input.hat(a))); const da = this.ui.aufforderungen(), z = []; for (const [B, text] of L) { const A = B.filter((a) => input.hat(a)); if (!A.length) continue; /* hat am Controller keinen Knopf */ let k = [...new Set(A.flatMap((a) => [a === 'fire' && this.ctx.waffe?.an ? input.maus(a) : null, input.label(a)]).filter(Boolean).map((x) => String(t(x))))]; const st = k.length > 1 && ['Stick', 'Steuerkreuz'].find((w) => k.every((x) => x.startsWith(w))); if (st) k = [st + (k.length === 2 && st !== 'Stick' && A.includes('left') ? ' ←→' : '')]; if (!A.some((a) => this._imKurs(a)) && !da.some((h) => A.length < 3 && A.includes(h.key) || h.taste === k.join(' '))) z.push([k, text]); }
    const sig = z.length ? input.lastDevice + JSON.stringify(z) : ''; if (sig === this.sig) return; this.sig = sig; this.el.hidden = !z.length; if (z.length) this.el.innerHTML = z.map(([k, text]) => `<span>${k.map((x) => this.ui.taste(x)).join('')}${esc(text)}</span>`).join('');
  }
  _kennt(p, v, dt) {
    const { input } = this.ctx, M = this.kennt[v ? v.kind : p.mode] ??= { n: {}, an: {}, t: 0 }, sp = Math.hypot(p.vel.x, p.vel.z); for (const [A] of this.alle) for (const a of A) { const d = input.down(a); if (d && !M.an[a]) M.n[a] = (M.n[a] ?? 0) + 1; M.an[a] = d; }
    this.steht = sp < .6 ? this.steht + dt : 0; if (sp > 1.5) M.t += dt; const oft = ([A]) => A.reduce((s, a) => s + (M.n[a] ?? 0), 0) >= OFT, kann = M.t > FAHRT && this.alle.every(oft) || M.t > FAHRT * 5 && oft(this.alle[0]), b = kann && this.steht < STEHT && !(input.klein && this.ctx.rennen?.lauf && this._neustart(this.ctx.rennen)); if (b !== this.blass) this.el.classList.toggle('blass', this.blass = b);
  }
}
