// Netzwerkstatt: hält alle Bauer und liefert fertige Puffer. Läuft im Worker (roads-worker.js); ohne Worker direkt im Hauptfaden.
import { Bauer, Gelaende, Flaeche, Bau, Tafel, X0, Z0, TILE, NTX, NTZ } from './roads-bau.js';
import { Gleise, uebergaenge, hub, bahnsteigWege } from './roads-schiene.js';
import { Bruecken } from './roads-bruecke.js';
import { ampeln } from './roads-ampel.js';
import { Schilder, atlas, fahrbahnbilder, imHaus } from './roads-schild.js';
import { Dekor, Lampen } from './roads-dekor.js';
import { bauen as beläge, halb } from './roads-tex.js';
import { unterirdisch, ebneStege } from './roads-net.js';
import { ordnen } from '../gfx/stuecke.js';
/** Dreiecke eines Netzes nach Feldern ordnen, damit nur Sichtbares gezeichnet wird; lagen: Malschichten, deren Folge bleiben muss */
const stuecke = (d, feld, lagen) => { if (d) d.st = ordnen(d.p, 3, d.ix, feld, lagen); return d; };

export class Werk {
  constructor({ roads, rail, hoehen, klassen, klein = false }) {
    this.klein = klein;
    const g = this.g = new Gleise(rail ?? { lines: [] }); roads = bahnsteigWege(ebneStege(roads, new Gelaende(hoehen)), g); const b = this.b = new Bauer(roads, hoehen, klassen); this.ueb = uebergaenge(b.net, g); b.hub = b.net.hub = (i, s, y) => hub(b.net, i, s, y);
    this.am = ampeln(b.net); b.ampelKnoten = this.am.knoten; this.br = new Bruecken(b, g); this.at = atlas(b.net.names); this.sch = new Schilder(b, this.at, this.am, g); this.de = new Dekor(b, this.am, this.sch, this.at); this.de.gl = g; g.sperre = (x, z) => this.sch.belag(x, z) || imHaus(x, z); this.de.schranken(this.ueb);
  }
  texturen() { return this.klein ? halb(beläge()) : beläge(); }
  bilder() { return { atlas: this.at.bild, fahrbahn: fahrbahnbilder() }; }
  /** Dinge, die immer da sind: Ampellampen, große Brücken, Übergangsdaten */
  global() { const L = new Lampen(); this.de.ampeln(-1, null, L); for (let t = 0; t < NTX * NTZ; t++) if (this.b.kach[t].e.size) this._schrankenLampen(t); const nr = new Map(this.am.anlagen.map((A, i) => [A, i])), schalt = [...this.am.an].map(([k, [A, g]]) => { const [n, i] = k.split(':').map(Number); return [n * 65536 + i, nr.get(A), g]; }), bruecken = this.br.grosse(); for (const a of this.br.a) if (!a.gross) this.br.bauen(a, new Bau(64));
    return { lampen: L.fertig(), bruecken, koerper: this.br.koerper, schalt, anlagen: this.am.anlagen.map((A) => ({ x: A.x, z: A.z, Z: A.Z, versatz: A.versatz, gruppen: A.gruppen })), huebe: this.b.net.huebe && Object.fromEntries(Object.entries(this.b.net.huebe).map(([k, l]) => [k, l.map((u) => ({ s: u.s, p: u.p, pt: u.pt }))])), schranken: this.de.ueb.map((o) => ({ x: o.x, z: o.z, i: o.i, schranke: o.schranke, baeume: o.baeume, lampen: o.lampen })) }; }
  _schrankenLampen(t) { this.de.schrankenBau(t, new Bau(16), new Tafel()); }
  /** Fernbild aller Straßen und Gleise in 2048-m-Stücken */
  fern() {
    const b = this.b, K = new Map(), zu = (x, z) => { const k = Math.floor((x - X0) / 2048) * 16 + Math.floor((z - Z0) / 2048); let m = K.get(k); if (!m) K.set(k, m = new Flaeche(8192)); return m; }, E = b.net.edges.map((e, i) => i).filter((i) => { const e = b.net.edges[i]; return e.c <= 7 && !unterirdisch(e) && (e.c < 6 || b.net.frame(i).len > 25); }).sort((p, q) => b.net.edges[q].c - b.net.edges[p].c);
    for (const i of E) { const e = b.net.edges[i], m = e.p.length >> 2 << 1; if (b.net.frame(i).len > 500) { for (let k = 2; k < e.p.length; k += 2) zu(e.p[k], e.p[k + 1]); } b.band(zu(e.p[m], e.p[m + 1]), i, -1, 26); } this.g.fern(b, zu); return [...K].map(([k, m]) => stuecke(m.fertig(X0 + (k >> 4) * 2048 + 1024, Z0 + (k & 15) * 2048 + 1024), 256)).filter(Boolean);
  }
  kachel(T) {
    this.de.kreise.length = this.g.kreise.length = 0;
    const b = this.b, net = b.net, k = b.kach[T], M = new Flaeche(), H = new Flaeche(), S = new Bau(), Ta = new Tafel(), schw = [], draht = [], rang = (c) => c === 10 ? 11 : c; if (!k) return null;
    const E = [...k.e].sort((p, q) => rang(net.edges[q].c) - rang(net.edges[p].c) || net.edges[p].w - net.edges[q].w), kn = k.n.map((n) => net.node(n)), stufe = (n) => Math.max(...n.ecken.map((c) => Math.max(c.A.c, c.B.c)), ...n.fuss.map((a) => a.c), 0);
    const eck = kn.filter((n) => n.ecken.length || n.fuss.length > 1).map((n) => [stufe(n), n]).sort((p, q) => q[0] - p[0]); let j = 0;
    const lagen = []; let wo = ''; const lage = (n) => { if (n !== wo) { wo = n; lagen.push(M.k); } }; // je Straßenklasse eine Malschicht, dazwischen die Ecken, zuletzt die Zeichen
    for (const i of E) { const c = net.edges[i].c; while (j < eck.length && eck[j][0] > c) { lage('e' + eck[j][0]); b.ecken(M, eck[j++][1]); } lage('b' + c); if (!b.aufPlatz(i)) b.band(M, i, T); } while (j < eck.length) { lage('e' + eck[j][0]); b.ecken(M, eck[j++][1]); }
    lage('m'); this.de.malen(M, T); for (const i of k.e) b.gehwege(H, i, T); for (const n of kn) if (n.geh.length) b.gehecken(H, n);
    this.g.kachel(T, b, H, S, schw, draht); this.g.bahnsteige(T, b, H, S, Ta, this.at, (p) => this.de.bahnsteig(S, Ta, p)); this.br.kleine(T, S); this.de.ampeln(T, S, null); this.de.schrankenBau(T, S, Ta); this.sch.kachel(T, S, Ta);
    const ox = X0 + (T % NTX) * TILE + 256, oz = Z0 + (T / NTX | 0) * TILE + 256, d = draht.length ? Float32Array.from(draht) : null; if (d) for (let i = 0; i < d.length; i += 3) { d[i] -= ox; d[i + 2] -= oz; }
    return { T, ox, oz, flach: stuecke(M.fertig(ox, oz), 128, lagen), hoch: stuecke(H.fertig(ox, oz), 64), bau: stuecke(S.fertig(ox, oz), 64), tafel: Ta.fertig(ox, oz), draht: d, schwellen: schw.length ? Float32Array.from(schw) : null, kreise: Float32Array.from([...this.de.kreise.splice(0), ...this.g.kreise.splice(0)]) };
  }
}
/** übertragbare Puffer einsammeln */
export function puffer(o, l = new Set()) { if (!o || typeof o !== 'object') return l; if (ArrayBuffer.isView(o)) l.add(o.buffer); else if (typeof ImageBitmap !== 'undefined' && o instanceof ImageBitmap) l.add(o); else for (const k in o) puffer(o[k], l); return l; }
