// Ablauf eines Coups: GTA-artige Mission aus einzelnen Szenen mit eigenen Fortbewegungsmitteln (docs/MISSION-2.md). Wird von missionen.js aufgerufen, wenn das Drehbuch „coup“ heißt.
// DREHBUCH  export default { id, coup: true, titel, unter, kurz, ruf(entfernung), marke: {x, z}, zurueck: {x, z, h}, lohn: [erstes Mal, danach], szenen: [{ id, name, lade: () => import(…) }], abrechnung(lauf, K) → { punkte 0..100, zeilen: [{ name, wert, soll, ok }] } }
// SZENE     export default { async spiel(K, s) {} }     läuft in s.step: Beim Scheitern beginnt genau diese Szene neu. Sie muss aus dem Stand anfangen können (K.da leer) und übernimmt nahtlos, was in K.da liegt.
import { Szene, Stopp } from '../story-szene.js';
import { zahl, obj } from '../shop-stand.js';
import { PRAEMIE } from '../jobs-lohn.js';
import { t } from '../../core/i18n.js';
import { Werk } from './werk.js';
const still = () => {}, schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
export const medaille = (p) => p >= 85 ? 'gold' : p >= 60 ? 'silber' : 'bronze';

export async function spieleCoup(S, m, halt, runde) {
  const { ctx } = S, { player, menu, ui, bus } = ctx, story = ctx.story ?? {}, alt = { ohnePolizei: story.ohnePolizei, vorrang: story.vorrang, gespielt: menu?.gespielt, skip: Object.hasOwn(story, 'skip') ? story.skip : null };
  let W = null, s = null; const sys = { ctx, get faehrt() { return false; }, get auto() { return S.sprung; }, speichere: still, log: (x) => S.log(x), get wege() { return story.wege; }, set wege(w) { story.wege = w; } }, n = Math.max(0, m.szenen.findIndex((x) => x.id === halt)); let zeugnis = null, neu = null, fertig = false;
  if (menu && !n && !runde.mal) menu.merke?.(); if (menu) menu.gespielt = false; story.active = true; story.ohnePolizei = true; story.vorrang = true; story.marke?.(false);
  s = new Szene(sys, { id: m.id, title: m.titel, dritter: 'Dritter Anlauf. Rocco sagt: Überspringen ist keine Schande, es weiß ja keiner.' }, { schritte: m.szenen.slice(0, n).map((x) => x.id), data: {}, belohnung: [], zeit: 0 }); story.szene = s; S.lauf = { id: m.id, s, m }; S.aktiv = m.id; S.marke(); player.lock('mission'); bus.emit('mission:start', { id: m.id });
  W = s.W = { ctx, s, m, runde, coup: true, unterwegs: true, kino: { film: false }, anzeige: { sag: async ({ wer, text }) => { K.sag(wer === 'kaethe' ? 'max' : wer, text); } } }; let K = null;
  story.skip = () => { if (s.tot || s.stopp || K?.scheitert) return true; runde.geblaettert = true; s.brich(new Stopp('weiter')); return true; };
  const G = S.gemeinsam; G.los(m, n); try {
    await s.fade(true, 250); if (player.vehicle) player.exit?.(true); K = W.K = ctx.coup = new Werk(s, W); K.gemeinsam = G; S.freiesBild(s, W); S.knoepfe(s, W); s.weather('clear'); player.unlock('mission');
    for (let i = n; i < m.szenen.length; i++) { const z = m.szenen[i], mod = await z.lade(); s.check(); if (z.treff && i > n) await G.treff(s, i); S.merkeHalt?.(m, z.id); bus.emit('mission:halt', { id: m.id, halt: z.id, s: i }); await s.step(z.id, async (_, { versuch }) => { K.neu(versuch); G.szene(K, i); W.unterwegs = true; try { return await mod.default.spiel(K, s); } finally { W.kino.film = false; } }); }
    s.check(); zeugnis = werte(S, m, K, runde); fertig = true; W.unterwegs = false; player.lock('mission'); if (S.sprung) zeugnis.wahl = 'stadt'; else zeugnis.wahl = await K.anzeige.ende(zeugnis); if (zeugnis.wahl === 'nochmal') neu = 'ganz';
  } catch (e) { if (!(e instanceof Stopp)) { console.error(`[coup] ${m.id}`, e); S.log('FEHLER ' + e.message); ui.toast('Der Coup ist geplatzt. Am Markt geht es wieder los.', { mission: true }); } }
  G.ende(); const los = !fertig && !neu; if (los) await Promise.race([ui.fade(true, 200), schlaf(600)]);
  try { s.dispose(); } catch (e) { console.error('[coup] aufräumen', e); } try { K?.dispose(); } catch (e) { console.error('[coup] aufräumen', e); } if (ctx.coup === K) ctx.coup = null; if (alt.skip) story.skip = alt.skip; else delete story.skip;
  if (story.szene === s) { story.szene = null; story.active = false; story.ohnePolizei = alt.ohnePolizei; story.vorrang = alt.vorrang; } ctx.time.scale = 1; ctx.audio.music?.(null); for (const k of ['mission', 'story']) player.unlock(k); ui.objective(null); ui.prompt('mission', null); player.setVisible?.(true); player.chuteAllowed = true; player.canExit = null; ctx.input.enabled = true;
  if (los) { if (player.vehicle) player.exit?.(true); const q = m.zurueck ?? m.marke; await ctx.world.loadAround?.(q.x, q.z, 300); player.teleport(q.x, q.z, q.h ?? 0); ui.fade(false, 300); }
  if (menu) menu.gespielt = alt.gespielt; S.lauf = null; S.aktiv = null; if (!neu) story.marke?.(); S.marke(); bus.emit('mission:ende', { id: m.id, geschafft: fertig, zeugnis }); S.log(fertig ? 'Mission fertig' : 'Mission beendet'); return { zeugnis, neu };
}
/** Abrechnung, Bestwert, Lohn. Wer Szenen überspringt, bekommt Bronze und das kleine Geld */
function werte(S, m, K, runde) {
  const { save } = S.ctx, st = S.stand, a = obj(st[m.id]), b = obj(a.beste), r = m.abrechnung(K.lauf, K), gb = !!runde.geblaettert, punkte = gb ? Math.min(59, r.punkte) : r.punkte, med = medaille(punkte), erst = !zahl(a.mal) || !!a.offen, besser = !gb && punkte > (zahl(b.punkte) || -1), praemie = gb ? 0 : r.zeilen.filter((z) => z.ok).length * PRAEMIE.ziel, geld = (gb ? 25 : erst ? m.lohn[0] : m.lohn[1] + (besser ? 50 : 0)) + praemie;
  save.set('missionen', { ...st, [m.id]: { mal: zahl(a.mal) + 1, offen: gb && erst, halt: null, beste: besser ? { punkte, medaille: med, zeit: Math.round(K.lauf.zeit) } : a.beste ?? null } }); save.addMoney(geld, t(m.titel)); return { id: m.id, titel: m.titel, punkte, medaille: med, zeit: K.lauf.zeit, neu: besser && !erst, geld, praemie, zeilen: r.zeilen, geblaettert: gb };
}
