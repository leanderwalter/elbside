// Orte der Kapitel 1 bis 3. Käthes Eck kommt vom Marktplatz-Wahrzeichen (spots.kaethe); fehlt es, stellt die Geschichte einen eigenen Imbisswagen hin.
const dreh = (o, lx, lz) => ({ x: o.x + lx * Math.cos(o.heading) + lz * Math.sin(o.heading), z: o.z - lx * Math.sin(o.heading) + lz * Math.cos(o.heading) });
/** Käthes Eck: {x, z, heading, p(rechts, hinten) -> Weltpunkt}. Kundschaft steht bei hinten < 0. */
export function eck(s) {
  const m = s.ctx.landmarks?.byId?.markt, k = (m?.spots ?? m?.result?.spots ?? m?.spec?.spots)?.kaethe, o = k && Number.isFinite(k.x) ? { x: k.x, z: k.z, heading: k.heading ?? 0, echt: true } : { x: 21, z: 1.5, heading: Math.PI, echt: false }; o.p = (a, b) => dreh(o, a, b);
  if (!o.echt && !s.imbiss) { s.imbiss = s.spawn(s.prop('imbiss'), { x: o.x, z: o.z, heading: o.heading }); s.collider({ type: 'box', x: o.x, z: o.z, w: 3.7, d: 2.1, rot: o.heading, y0: s.y(o.x, o.z) - 1, y1: s.y(o.x, o.z) + 2.6, kind: 'imbiss' }); s.merke(() => { s.imbiss = null; }); } return o;
}
/** Cranach-Hof, Schlossstraße 1: Torbogen vorn, Hof dahinter */
export const HOF = { aussen: { x: -79, z: 17.4, heading: Math.PI }, innen: { x: -83.5, z: 38.5, heading: Math.PI }, mitte: { x: -88, z: 55 }, tisch: { x: -90.5, z: 57.5 }, jona: { x: -86.5, z: 47 }, wand: [[43, 1], [50, 2], [57, 3], [64, 4], [71, 5]] };
/** rand > 0 weitet die Grenze: so zählt „draußen“ erst, wenn man es wirklich ist, nicht schon beim Streifen der Hofmauer */
export const imHof = (p, rand = 0) => p.z > 26 - rand && p.z < 86 + rand && p.x < -70 - Math.max(0, p.z - 33) * .2 + rand && p.x > (p.z > 65 ? -107 : p.z > 45 ? -89.5 - (p.z - 45) * .3 : -89.5) - rand;
/** Wege durchs Tor, solange das Kapitel läuft. Ist der Durchgang des Wahrzeichens begehbar, stört das nicht. */
export function tor(s) {
  if (s.torDa) return; s.torDa = true; const { ctx } = s, durch = async (ziel) => { const p = ctx.player; p.lock('story-tor'); ctx.audio.play('door', { vol: .7 }); await ctx.ui.fade(true, 260); const mit = [...s.figuren.values()].filter((f) => f.folgt); p.teleport(ziel.x, ziel.z, ziel.heading); if (ctx.cam) ctx.cam.yaw = ziel.heading; for (const f of mit) { const q = s.frei(ziel.x + 1.4, ziel.z + 1.2, .4); f.pos.set(q.x, s.y(q.x, q.z), q.z); f.krumen.length = 0; } await ctx.ui.fade(false, 260); p.unlock('story-tor'); };
  s.merke(ctx.interact.add({ ...HOF.aussen, r: 3.2, prio: 3, label: 'Durchs Tor in den Cranach-Hof', enabled: () => !imHof(ctx.player.pos), action: () => durch(HOF.innen) })); s.merke(ctx.interact.add({ x: HOF.innen.x + .6, z: HOF.innen.z - 2.4, r: 3, prio: 2, label: 'Durchs Tor auf die Schlossstraße', enabled: () => imHof(ctx.player.pos), action: () => durch({ ...HOF.aussen, heading: 0 }) })); // Steht die Hofmauer zwischen Spieler und Ziel, zeigt die Marke aufs Tor
  s.umweg = (z) => imHof(s.pos) && !imHof(z, 2.5) ? { x: HOF.innen.x + .6, z: HOF.innen.z - 2.4 } : !imHof(s.pos, 2.5) && imHof(z) ? { x: HOF.aussen.x, z: HOF.aussen.z } : null; s.merke(() => { s.torDa = false; s.umweg = null; });
}
/** in den Hof gehen: Marke am Tor, bis man drin ist */
export function inDenHof(s, text, o = {}) { tor(s); const h = s.goto({ ...HOF.aussen, r: .1, fest: true, label: 'Cranach-Hof', text, ...o }); return s.bisOder(() => imHof(s.pos), h, () => s.player.teleport(HOF.innen.x, HOF.innen.z, HOF.innen.heading)); }
/** aus dem Hof heraus: Marke am Tor innen, bis man draußen ist */
export function ausDemHof(s, text) { tor(s); if (!imHof(s.pos, 2.5)) return Promise.resolve(); const h = s.goto({ x: HOF.innen.x + .6, z: HOF.innen.z - 2.4, r: .1, fest: true, label: 'Hinaus', text }); return s.bisOder(() => !imHof(s.pos, 2.5), h, () => s.player.teleport(HOF.aussen.x, HOF.aussen.z, 0)); }
