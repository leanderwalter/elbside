// Kino der Mission „Reife Leistung“ (docs/MISSION.md, Abschnitt 11 C): Filme, Fahrblicke, Zeitlupe, Übergabe an den Spieler ohne Sprung.
//
// const C = kino(s, { linie, fahrt })
//   C.film                                        null | Name des laufenden Films (auch, solange ein Schlussbild auf den nächsten Film wartet)
//   C.zeige(name, { zeilen, sag, wer, ding })     -> Promise<'fertig' | 'uebersprungen'>   name: auftakt wende1 wende2 ankunft frage mauer abfahrt
//        zeilen: [{ bei, wer, text, art?, tun? }]; Leertaste, E oder Tippen = nächste Zeile (macht die Anzeige) oder nächste Einstellung, Esc = ganzer Film
//        auftakt endet im Rollen: Beide sitzen, der Motor läuft, die Kamera schwenkt hinter das Fahrzeug, wer steuert, übernimmt mitten in der Bewegung
//        wende1, frage und mauer lassen ihr letztes Bild stehen, bis der nächste Film oder aus() kommt; abfahrt fährt weiter, bis das Zeugnis zugeht
//   C.senk(k)                                     schiebt das Bild um k der Bildhöhe nach oben, damit unten Platz für die Antworten ist; 0 = wieder normal
//   C.blick(name, { ziel, sek, beginn, warte })   -> Promise<bool>   zurueck passage seite polonaise verfolgt sprung kuppeln lauer (im Stand: die beiden vorn, der Verfolger hinten; Gas beendet ihn); false = ausgelassen (Kurve, Fahrersicht, zu oft, Bewegung reduziert)
//   C.zeitlupe(faktor, sek, { fov })              -> Promise   Bildwinkel geht auf, der Ton wird dumpf, danach genau 1
//   C.aus()                                       zurück zur Spielkamera; schwenkt sie gerade schon hinter den Spieler, darf sie ankommen
//   C.weg()
// Ereignis: mission:film { name, was: 'anfang' | 'bild' | 'ende', bild?, ausgang? }
// Bauweise: Eine Kameraführung (fuehre) zeigt, was lage(t, dt) in P (Ort), L (Blickpunkt), fov und roll schreibt. Jede Einstellung ist eine kleine Funktion, die lage setzt.
import { ANIM } from '../life/people-anim.js';
import { B } from '../life/people-rig.js';
import { bau } from './story-requisiten.js';
const { sin, cos, abs, min, max, hypot, atan2, atan, tan, exp, PI } = Math, still = () => {};
const klemm = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, glatt = (x) => (x = klemm(x)) * x * (3 - 2 * x), sanft = (x) => (x = klemm(x)) * x * x * (x * (6 * x - 15) + 10), dreh = (a) => atan2(sin(a), cos(a)), misch = (a, b, k) => a + (b - a) * k, zu = (dt, k) => 1 - exp(-dt * k);
const BOOT = [273.8, -266.7]; // Gedenkboot am Schwanenteich: kommt nie ins Bild
const SCHULE = { tuer: [953.8, -1081], kaethe: [955, -1078.9], du: [956.6, -1074.4], bolle: [958.7, -1073.6], kranz: [960.3, -1072.4], sani: [[957.9, -1071.4], [961.6, -1074.2]], hausmeister: [951.7, -1080] };

// ------------------------------------------------------------------ Haltungen, die es noch nicht gab
ANIM.klopft ??= { up: 1, loop: 1.7, f(R, t, c) { ANIM.idle.f(R, t, c); const q = t % 1.7, k = q < .75 ? max(0, sin(q / .25 * PI * 2)) : 0; R.rot(B.chest, -.03, .14); R.rot(B.head, .06, -.2); R.arm(1, .12, 1.5, -.3 - k * .09, .9, -.8, .2, .3); R.wrist(1, .15 + k * .25); R.hand(1, .95); R.face(.4, 0, .4); } };
ANIM.japst ??= { up: 1, loop: 1.3, f(R, t, c) { ANIM.idle.f(R, t, c); const a = sin(t / 1.3 * PI * 2); R.hips(0, -.07 + a * .008, .06, -.35); R.rot(B.spine, -.32); R.rot(B.chest, -.3 + a * .05); R.rot(B.neck, .3); R.rot(B.head, .38 + a * .04); for (const s of [1, -1]) { R.foot(s, .16, 0, s * .03, 0, .25); R.arm(s, .17, .62, -.2, 1, -.1, .5, .1, -1); R.wrist(s, .2); R.hand(s, .4); } R.face(-.1, .35 + a * .25, .4, 0, .25); } };
ANIM.pulsuhr ??= { up: 1, loop: 5, f(R, t, c) { ANIM.idle.f(R, t, c); R.arm(-1, .03, 1.3, -.27, .9, -.7, .1, 1.1); R.wrist(-1, 0, 0, -.1); R.hand(-1, .6); R.arm(1, .02, 1.12, -.2, .9, -.6, .2, .4); R.hand(1, .3); R.add(B.neck, -.16); R.add(B.head, -.2, .12); R.P.f[9] = .3; R.face(-.2, .25 + sin(t * 5) * .12, .7); } };
ANIM.hebtauf ??= { up: 1, loop: 2.4, f(R, t, c) { ANIM.idle.f(R, t, c); const u = .5 - .5 * cos(klemm(t % 2.4 / 2) * PI * 2); R.hips(0, -.34 * u, .12 * u, -.7 * u); R.rot(B.spine, -.45 * u); R.rot(B.head, -.1); R.foot(1, .13, 0, .05, 0, .3); R.foot(-1, .13, 0, -.08, 0, .3); R.arm(1, .16, misch(.95, .28, u), misch(-.1, -.42, u), .9, -.4, .4, .2, -1); R.hand(1, .7); } };

const CSS = `.mk-tiefe{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:0;transition:opacity .25s;--x:50%;--y:45%;--r:34vh;--b:4px;-webkit-backdrop-filter:blur(var(--b));backdrop-filter:blur(var(--b));-webkit-mask-image:radial-gradient(ellipse calc(var(--r)*1.25) var(--r) at var(--x) var(--y),#0000 62%,#000 135%);mask-image:radial-gradient(ellipse calc(var(--r)*1.25) var(--r) at var(--x) var(--y),#0000 62%,#000 135%)}
.mk-tiefe.oben{-webkit-mask-image:linear-gradient(#000 0,#000 calc(var(--y) - 6%),#0000 calc(var(--y) + 7%));mask-image:linear-gradient(#000 0,#000 calc(var(--y) - 6%),#0000 calc(var(--y) + 7%))}.mk-tiefe.an{opacity:1}body:has(.mk-tiefe.an) #elb-touch.film{z-index:30}`; // sonst verschwimmen auf dem Handy auch „Weiter“ und „Überspringen“

export function kino(s, { linie, fahrt } = {}) {
  const { ctx, T } = s, { cam, player, input, world, time, audio, camera, bus, vehicles } = ctx, V = () => new T.Vector3();
  const P = V(), L = V(), kA = V(), kB = V(), o3 = V(), d3 = V(), h3 = V(), k3 = V(), vA = V(), vB = V(), M4 = new T.Matrix4(), buehne = new T.Group(); buehne.name = 'mission-kino'; s.wurzel.add(buehne);
  let lage = null, zeit = 0, uhr = 0, fov = 50, fovPlus = 0, roll = 0, hand = 0, scharf = null, F = null, gleit = null, lupe = null, letzterBlick = -99, senk = 0, senkt = 0, tot = false, tp = null, sperre = false;
  const C = { bereit: null, film: null };

  // ------------------------------------------------------------------ Einstellungen: Bewegung reduziert?
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  const ruhig = () => ctx.settings.wackeln === false || !!media?.matches;
  const ton = (n, o) => { if (s.auto) return null; try { return audio.play(n, o); } catch { return null; } }, musik = (n) => { try { audio.music?.(n); } catch { /* stumm */ } };

  // ------------------------------------------------------------------ Tiefenschärfe: Randbereich weichzeichnen, was wichtig ist, bleibt scharf
  if (!document.getElementById('mk-css')) { const e = document.createElement('style'); e.id = 'mk-css'; e.textContent = CSS; document.head.append(e); }
  const tiefe = document.createElement('div'); tiefe.className = 'mk-tiefe'; tiefe.setAttribute('aria-hidden', 'true'); (ctx.uiRoot ?? document.body).prepend(tiefe);
  const schaerfe = (o) => { scharf = ctx.quality > 0 ? o : null; tiefe.classList.toggle('an', !!scharf); if (!scharf) return; tiefe.classList.toggle('oben', !!scharf.oben); tiefe.style.setProperty('--b', (scharf.weich ?? 3.5) + 'px'); tiefe.style.setProperty('--r', (scharf.r ?? 34) + 'vh'); if (scharf.oben) tiefe.style.setProperty('--y', scharf.oben + '%'); };

  // ------------------------------------------------------------------ Kameraführung
  /** Setzt jemand Käthe im Film noch einmal hinten auf, rutscht sie sonst eine halbe Sekunde lang von der Seite herein */
  const sitztFest = () => { const v = player.vehicle, q = v?.sozVon, o = v?.sozius?.object3d; if (!o || !(q?.t < 1) || !v.def?.sozius) return; q.t = 1; const [x, , z] = v.def.sozius, m = v.object3d; o.position.set(x, 0, z).applyQuaternion(m.quaternion).add(m.position); o.quaternion.copy(m.quaternion); };
  const fuehre = (c, dt) => {
    if (F || gleit) sitztFest();
    const real = dt > 0 ? min(.05, time.real || dt) : 0; zeit += real; uhr += real; try { lage?.(zeit, real); } catch (e) { console.error('[kino] Einstellung', e); lage = null; }
    const u = world.height(P.x, P.z) + .16; if (P.y < u) P.y = u; c.position.copy(P); o3.copy(L); c.up.set(0, 1, 0);
    if (hand && !ruhig()) { const d = P.distanceTo(L) * .0045 * hand; o3.x += (sin(uhr * .83) + .5 * sin(uhr * 1.9 + 1)) * d; o3.y += (sin(uhr * 1.07 + 2) + .4 * sin(uhr * 2.3)) * d; c.position.y += sin(uhr * .7) * .006 * hand; } // ruhige Hand, kein Stativ
    c.lookAt(o3); if (roll) c.rotateZ(roll); if (senkt !== senk) senkt = abs(senkt - senk) < .002 ? senk : misch(senkt, senk, zu(real, 7)); if (senkt) c.rotateX(-senkt * c.fov * PI / 180);
    const f = gleit ? fov + fovPlus : 2 * atan(tan((fov + fovPlus) * PI / 360) * klemm(1.45 / c.aspect, 1, 1.75)) * 180 / PI; if (abs(c.fov - f) > .01) { c.fov = f; c.updateProjectionMatrix(); } // Hochformat: weiter aufmachen, damit zwei Leute ins Bild passen
    if (scharf?.auf) { h3.copy(scharf.auf()).project(c); tiefe.style.setProperty('--x', ((h3.x * .5 + .5) * 100).toFixed(1) + '%'); tiefe.style.setProperty('--y', ((.5 - h3.y * .5) * 100).toFixed(1) + '%'); }
  };
  const fuehrt = () => cam.fn === fuehre, nimm = (blend = 0) => { if (!fuehrt()) cam.override(fuehre, { blend }); };
  /** neues Bild: harter Schnitt */
  const schnitt = (fn, grad = 40, o = {}) => { lage = fn; zeit = 0; fov = grad; roll = 0; hand = o.hand ?? 1; schaerfe(o.scharf ?? null); fn(0, 0); };
  /** Fahrt von p, l nach p2, l2 in sek; Punkte [x, y, z] (Welt) */
  const fahre = (p, l, p2 = p, l2 = l, sek = 6, art = (x) => x) => (t) => { const k = art(klemm(t / sek)); P.set(misch(p[0], p2[0], k), misch(p[1], p2[1], k), misch(p[2], p2[2], k)); L.set(misch(l[0], l2[0], k), misch(l[1], l2[1], k), misch(l[2], l2[2], k)); };
  C.senk = (k = 0) => { senk = k; };
  const G = (x, h, z) => [x, s.y(x, z) + h, z];

  // ------------------------------------------------------------------ Figuren
  let O = {}; // Angaben des laufenden Films
  const figur = (id) => O.wer?.[id] ?? s.figuren.get(id) ?? null, mensch = (id) => id === 'du' ? player.person : figur(id)?.person ?? null, ding = (n) => O.ding?.[n] ?? null;
  const koerper = (id) => id === 'du' ? player.object3d : figur(id)?.object3d ?? null, da = (id) => { const k = koerper(id); return !!k && k.visible !== false && (id === 'du' || !figur(id)?.aus); };
  /** Mitte des Gesichts in der Welt, aus der wirklichen Haltung */
  const kopf = (id, v = V()) => { const q = mensch(id), k = koerper(id); if (!k) return v.copy(player.pos).setY(player.pos.y + 1.55); if (!q?.bones || !q.in) return k.getWorldPosition(v).setY(v.y + 1.5); q.in.updateWorldMatrix(true, false); v.set(0, 1.6, -.06).applyMatrix4(M4.fromArray(q.bones, 64)).applyMatrix4(q.in.matrixWorld); return Number.isFinite(v.x) && v.distanceToSquared(k.getWorldPosition(k3)) < 9 ? v : v.copy(k3).setY(k3.y + 1.5); };
  /** Blickrichtung des Körpers */
  const richtung = (id) => { const k = koerper(id); if (!k) return player.heading; k.updateWorldMatrix(true, false); const e = k.matrixWorld.elements; return atan2(e[8], e[10]); };
  const setzHin = (id, x, z, h, anim) => { if (id === 'du') { if (player.vehicle) player.exit?.(true); player.pos.set(x, s.y(x, z), z); player.last?.copy?.(player.pos); player.heading = h; player.object3d.position.copy(player.pos); player.object3d.rotation.set(0, h, 0); player.stand?.(); player.person?.play?.(anim ?? 'idle'); return; } const f = figur(id); if (!f?.stelle) return; f.stelle({ x, z, heading: h, anim: anim ?? 'idle', genau: true }); aufrecht(f); f.fest = undefined; f.ruhig = true; };
  /** Wer aus einem Auto gestiegen ist, behält manchmal dessen Kipplage (Drehung über x und z): zurück auf die Beine */
  const aufrecht = (f) => { const o = f?.object3d; if (o && !f.sitz && (abs(o.rotation.x) > .01 || abs(o.rotation.z) > .01)) o.rotation.set(0, f.heading ?? 0, 0); };
  const schau = (id, ziel) => { const q = mensch(id); q?.lookAt?.(ziel ? typeof ziel === 'string' ? mensch(ziel) ?? null : ziel : null); };
  const wendet = (id, x, z) => { if (id === 'du') { const p = player.pos, h = atan2(-(x - p.x), -(z - p.z)); player.heading = h; player.object3d.rotation.y = h; } else figur(id)?.dreh?.({ x, z }); };
  const spiel = (id, a, o) => { const q = mensch(id); if (q && !sitzt(id)) { const f = figur(id); if (f && !o?.once) f.anim = a; q.play?.(a, o); } }, sitzt = (id) => id === 'du' ? !!player.vehicle : !!figur(id)?.sitz;
  /** Mund und Geste zur Zeile */
  const geste = (z) => { const q = mensch(z.wer), n = klemm(1 + z.text.length * .05, 1.3, 6.5); if (!q || !da(z.wer)) return; q.speak?.(n * .82); if (z.anim) spiel(z.wer, z.anim, { once: true }); else if (!sitzt(z.wer) && z.wer !== 'uhr' && !z.ruhig && (z.wer === 'du' || !figur(z.wer)?.weg)) q.play?.('talk', { once: true }); };

  // ------------------------------------------------------------------ Einstellungen nach dem Lehrbuch
  /** freie Sicht vom Gesicht zur Kamera: Anteil der Strecke */
  const sicht = (von, x, y, z) => { d3.set(x - von.x, y - von.y, z - von.z); const l = d3.length() || 1, h = cam.cast(h3.copy(von), d3.divideScalar(l), l + .25); return h == null ? 1 : h / (l + .25); };
  /** zeigt der Blick von (x, z) nach (lx, lz) am Gedenkboot vorbei? */
  const schicklich = (x, z, lx, lz, grad) => { const bx = BOOT[0] - x, bz = BOOT[1] - z; if (hypot(bx, bz) > 330) return true; return abs(dreh(atan2(bx, bz) - atan2(lx - x, lz - z))) > (grad * camera.aspect * .5 + 9) * PI / 180; };
  /** steht jemand anderes mit dem Kopf vor dem Gesicht z (Kamera bei x, y, z)? 0 = frei, 1 = genau davor */
  const verdeckt = (id, ziel, x, y, z) => { let m = 0; for (const w of ['du', 'kaethe', 'bolle', 'kranz', 'hausmeister']) { if (w === id || !da(w)) continue; const k = kopf(w, vA), ax = ziel.x - x, ay = ziel.y - y, az = ziel.z - z, l = ax * ax + ay * ay + az * az || 1, u = ((k.x - x) * ax + (k.y - y) * ay + (k.z - z) * az) / l; if (u <= .05 || u >= .97) continue; const d = hypot(k.x - x - ax * u, (k.y - y - ay * u) * .6, k.z - z - az * u); m = max(m, klemm((.34 - d) / .2)); } return m; };
  /** wie weit stehen zwei Gesichter im Bild nebeneinander? In Metern */
  const nebeneinander = (a, b, x, z) => { kopf(a, vA); kopf(b, vB); const mx = (vA.x + vB.x) / 2 - x, mz = (vA.z + vB.z) / 2 - z, l = hypot(mx, mz) || 1; return abs((vA.x - vB.x) * -mz + (vA.z - vB.z) * mx) / l; };
  const grad = (hoehe, weit) => 2 * atan(hoehe / 1.56 / weit) * 180 / PI; // sichtbar sind zwischen den Balken 78 % der Bildhöhe
  const TIEF = .11; // so viel vom sichtbaren Bild liegt der Blickpunkt unter dem Gesicht: Unten steht die Sprechzeile
  /** Über die Schulter von b auf a. hoehe = Bildhöhe in Metern beim Gesicht */
  const schulter = (a, b, o = {}) => {
    kopf(a, kA); kopf(b, kB); const d = hypot(kA.x - kB.x, kA.z - kB.z) || 1, ux = (kA.x - kB.x) / d, uz = (kA.z - kB.z) / d; let best = null;
    for (const q of [o.seite ?? 1, -(o.seite ?? 1)]) for (const [r, w] of [[.72, .5], [.35, .56], [-.3, .5]]) { const x = kB.x - ux * r - uz * w * q, z = kB.z - uz * r + ux * w * q, y = max(kB.y, kA.y - .25) + (o.hoch ?? .05), k = sicht(kA, x, y, z); if (!best || k > best.k + .05) best = { x, y, z, k, q }; if (k >= 1) break; if (best.k >= 1) break; }
    const w = hypot(kA.x - best.x, kA.y - best.y, kA.z - best.z), g = grad(o.hoehe ?? .95, w), px = best.x, py = best.y, pz = best.z, q = best.q, v = o.schub ?? .1;
    schnitt((t, dt) => { kopf(a, kA); const k = klemm(t / 5) * v; P.set(px + (kA.x - px) * k, py + (kA.y - py) * k, pz + (kA.z - pz) * k); o3.set(kA.x + uz * .13 * q, kA.y - (o.hoehe ?? .95) * TIEF, kA.z - ux * .13 * q); if (t) L.lerp(o3, zu(dt, 6)); else L.copy(o3); }, g, { hand: 1, scharf: { auf: () => kopf(a, h3), r: 30, weich: 2.6 } });
  };
  /** Nahaufnahme: az = Winkel zur Blickrichtung (0 = von vorn), abst in m, hoehe = Bildhöhe in m */
  const nah = (id, o = {}) => {
    kopf(id, kA); const h = richtung(id), a = o.abst ?? 1.5; let best = null;
    for (const az of [o.az ?? .5, -(o.az ?? .5), .15, .9, -.9, 1.15, -1.15, 1.4, -1.4]) { const r = h + az, x = kA.x - sin(r) * a, z = kA.z - cos(r) * a, y = kA.y + (o.hoch ?? .02), k = sicht(kA, x, y, z) - (schicklich(x, z, kA.x, kA.z, 30) ? 0 : .6) - verdeckt(id, kA, x, y, z) * .7; if (!best || k > best.k + .05) best = { x, y, z, k, az }; if (k >= 1) break; }
    if (abs(best.az) > .8 && sitzt(id) && !o.weg) schau(id, V().set(best.x - sin(h) * 1.1, best.y, best.z - cos(h) * 1.1)); // von der Seite: den Kopf halb zur Kamera drehen
    const px = best.x, py = best.y, pz = best.z, g = grad(o.hoehe ?? .7, a), v = o.schub ?? .14, qx = (o.quer ?? .06) * (best.az >= 0 ? 1 : -1), rx = -cos(h + best.az), rz = sin(h + best.az); // rx, rz: rechts im Bild
    schnitt((t, dt) => { kopf(id, kA); const k = klemm(t / (o.sek ?? 5)) * v; P.set(px + (kA.x - px) * k, py + (kA.y - py) * k, pz + (kA.z - pz) * k); o3.set(kA.x + rx * qx, kA.y - (o.tief ?? (o.hoehe ?? .7) * TIEF), kA.z + rz * qx); if (t) L.lerp(o3, zu(dt, 5)); else L.copy(o3); }, g, { hand: .8, scharf: o.scharf === false ? null : { auf: () => kopf(id, h3), r: 36, weich: 3 } });
  };
  /** Bild um eine Mitte (Fahrzeug, Gruppe): sucht in der Reihenfolge der Winkel den ersten mit freier Sicht. h = Bezugsrichtung */
  const rund = (mitte, h, az, o = {}) => {
    const a = o.abst ?? 4, g = o.fov ?? grad(o.hoehe ?? 2, a); let best = null;
    for (const w of az) { const r = h + w, x = mitte.x - sin(r) * a, z = mitte.z - cos(r) * a, y = max(mitte.y + (o.hoch ?? 0), world.height(x, z) + .35), frei = sicht(mitte, x, y, z), k = frei - (schicklich(x, z, mitte.x, mitte.z, g) ? 0 : .8) - (o.zwei ? klemm((.32 - nebeneinander('du', 'kaethe', x, z)) * 3) : 0); if (!best || k > best.k + .03) best = { x, y, z, k, w, frei }; if (k >= 1) break; }
    if (best.frei < 1) { const k = max(.35, best.frei * .9); best.x = misch(mitte.x, best.x, k); best.y = misch(mitte.y, best.y, k); best.z = misch(mitte.z, best.z, k); } return { ...best, fov: g };
  };
  const mitteVon = (...ids) => { const v = V(); let n = 0; for (const id of ids) if (koerper(id)) { v.add(kopf(id, kB)); n++; } return n ? v.divideScalar(n) : v.copy(player.pos).setY(player.pos.y + 1.4); };

  // ------------------------------------------------------------------ Requisiten des Kinos (nur Großaufnahmen und Slapstick)
  const trocken = (m) => { m.defines = { ...m.defines, BEWEGT: '' }; return m; }; let kram = null; // im Winter bleibt auf Zetteln und Kram kein Schnee liegen (gfx/welt.js)
  const baue = (teile) => { const m = bau(T, teile); m.material = kram ??= trocken(m.material.clone()); return m; };
  const reste = new Set(), leg = (o) => { buehne.add(o); reste.add(o); return o; }, raeumeBuehne = () => { for (const o of reste) { o.removeFromParent(); } reste.clear(); wurf.length = 0; };
  const HAND = '"Bradley Hand","Segoe Script","Comic Sans MS",cursive', DRUCK = '"Avenir Next Condensed","Arial Narrow",Impact,sans-serif', TEXT = '"Avenir Next","Helvetica Neue",Arial,sans-serif';
  const blatt = (b, h, mal, o = {}) => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / b); mal(c.getContext('2d'), c.width, c.height); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8; const g = new T.PlaneGeometry(b, h, 14, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / b, w = p.getY(i) / h; p.setZ(i, (o.knick ?? .012) * (abs(w) < .02 ? 0 : abs(w) * .9) + sin(u * 5 + 1) * (o.welle ?? .003) + (o.ecke ?? 0) * max(0, u + w - .55) ** 2); } g.computeVertexNormals();
    const m = new T.Mesh(g, trocken(new T.MeshStandardMaterial({ map: x, roughness: .94, side: T.DoubleSide, alphaTest: .5 }))); m.castShadow = m.receiveShadow = true; return m;
  };
  const einmal = (n, f) => vorrat[n] ??= f(), vorrat = {}, einladung = () => einmal('einladung', () => blatt(.21, .297, (g, w, h) => {
    g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, h); g.fillStyle = '#0003'; g.fillRect(0, h * .5 - 1, w, 2); g.textAlign = 'center'; const farben = ['#4a5fb0', '#e8ae35', '#c43c34', '#3f7f4c']; for (let i = 0; i < 26; i++) { g.fillStyle = farben[i % 4]; g.beginPath(); g.ellipse(w * .08 + i * w * .034, h * .055 + sin(i * .8) * 9, 17, 24 + (i % 3) * 5, .3 * sin(i), 0, 7); g.fill(); }
    g.fillStyle = '#1b1d2c'; g.font = `800 62px ${DRUCK}`; g.fillText('HUNDERTWASSERSCHULE', w / 2, h * .135); g.font = `500 34px ${TEXT}`; g.fillText('Schillerstraße, Lutherstadt Wittenberg', w / 2, h * .165);
    g.font = `800 104px ${DRUCK}`; g.fillText('Einladung', w / 2, h * .255); g.font = `600 48px ${TEXT}`; g.fillText('zur mündlichen Abiturprüfung', w / 2, h * .295); g.textAlign = 'left'; const z = (y, a, b, k = '600 46px ' + TEXT) => { g.fillStyle = '#6b665c'; g.font = `500 36px ${TEXT}`; g.fillText(a, w * .1, h * y); g.fillStyle = '#1b1d2c'; g.font = k; g.fillText(b, w * .36, h * y); g.fillStyle = '#0002'; g.fillRect(w * .1, h * y + 18, w * .8, 2); };
    z(.38, 'Prüfling', 'Käthe Bornemann, 78', `500 60px ${HAND}`); z(.44, 'Thema', 'Reformation'); z(.5, 'Wo', 'Südeingang der Schule'); g.fillStyle = '#6b665c'; g.font = `500 36px ${TEXT}`; g.fillText('Beginn', w * .1, h * .56); g.fillStyle = '#1b1d2c'; g.font = `800 84px ${DRUCK}`; g.fillText('10:10 Uhr', w * .62, h * .566); g.fillStyle = '#0002'; g.fillRect(w * .1, h * .56 + 18, w * .8, 2); z(.62, 'Mitzubringen', 'Personalausweis!'); g.strokeStyle = '#b5392b'; g.lineWidth = 6; g.beginPath(); g.ellipse(w * .565, h * .612, 250, 44, -.02, 0, 7); g.stroke();
    g.fillStyle = '#1b1d2c'; g.font = `500 34px ${TEXT}`; ['Bitte finden Sie sich pünktlich ein.', 'Zu früh ist auch pünktlich.'].forEach((q, i) => g.fillText(q, w * .1, h * (.7 + i * .03))); g.font = `500 58px ${HAND}`; g.fillText('Viel Glück! Ihre Prüfer', w * .42, h * .84); g.strokeStyle = '#b5392b'; g.lineWidth = 9; g.beginPath(); g.arc(w * .23, h * .85, 92, 0, 7); g.stroke(); g.fillStyle = '#b5392b'; g.font = `800 40px ${DRUCK}`; g.textAlign = 'center'; g.fillText('SCHULE', w * .23, h * .858);
  }));
  const spickzettel = () => einmal('spickzettel', () => blatt(.148, .19, (g, w, h) => {
    g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6f93b844'; g.lineWidth = 3; for (let i = 1; i < 26; i++) { g.beginPath(); g.moveTo(0, i * h / 26); g.lineTo(w, i * h / 26); g.moveTo(i * w / 20, 0); g.lineTo(i * w / 20, h); g.stroke(); } g.fillStyle = '#c9a26b30'; g.beginPath(); g.ellipse(w * .78, h * .86, 130, 105, .4, 0, 7); g.fill();
    g.fillStyle = '#1d2a5a'; g.font = `600 102px ${HAND}`; g.save(); g.rotate(-.025); g.fillText('1. Rechts abbiegen.', w * .07, h * .25); g.fillText('2. Reingehen.', w * .07, h * .45); g.restore(); g.fillRect(w * .07, h * .53, w * .62, 7); g.font = `500 96px ${HAND}`; g.save(); g.rotate(-.02); g.fillText('Mehr ist es nicht.', w * .1, h * .68); g.restore();
    g.strokeStyle = '#0002'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * .5, 0); g.lineTo(w * .49, h); g.moveTo(0, h * .5); g.lineTo(w, h * .505); g.stroke(); g.fillStyle = '#f4ecd6'; g.clearRect(w * .86, 0, w * .14, h * .07); // Ecke fehlt: Martin
  }, { welle: .006, knick: .02, ecke: .05 }));
  /** Käthes Hand hält das Blatt am rechten Rand, der Daumen liegt auf der Uhrzeit */
  const daumen = () => {
    const haut = mensch('kaethe')?.look?.skin ?? '#e9c7a5', stoff = mensch('kaethe')?.look?.top?.c ?? '#e3cfca', glied = (x0, y0, x1, y1, r, z, f = .8) => { const l = hypot(x1 - x0, y1 - y0); return new T.CapsuleGeometry(r, l, 8, 18).scale(1, 1, f).rotateZ(atan2(y1 - y0, x1 - x0) - PI / 2).translate((x0 + x1) / 2, (y0 + y1) / 2, z); };
    return baue([[glied(.128, -.044, .09, -.026, .0135, .012), haut], [glied(.09, -.026, .056, -.019, .0118, .012), haut], [new T.SphereGeometry(.0085, 16, 10).scale(1.25, .92, .3).rotateZ(-.2).translate(.052, -.0185, .0212), '#f6ddcc'], [new T.SphereGeometry(.036, 20, 14).scale(1, 1.3, .62).rotateZ(.5).translate(.143, -.062, -.002), haut], [glied(.15, -.075, .185, -.15, .023, -.004), haut], [glied(.18, -.14, .25, -.3, .036, -.006, .9), stoff], [new T.TorusGeometry(.036, .006, 8, 22).scale(1, 1, 1).rotateX(PI / 2).rotateZ(.42).translate(.18, -.138, -.006), '#f6f2e9']]);
  };
  const KRAM = {
    brille: () => baue([[new T.TorusGeometry(.028, .004, 6, 20).translate(-.034, 0, 0), '#3a3330'], [new T.TorusGeometry(.028, .004, 6, 20).translate(.034, 0, 0), '#3a3330'], [new T.BoxGeometry(.014, .005, .005), '#3a3330'], [new T.BoxGeometry(.005, .005, .11).translate(.063, 0, .05), '#3a3330'], [new T.BoxGeometry(.005, .005, .11).translate(-.063, 0, .05), '#3a3330']]),
    bonbon: (f) => baue([[new T.SphereGeometry(.02, 12, 9), f], [new T.ConeGeometry(.016, .024, 8).rotateZ(PI / 2).translate(.027, 0, 0), '#f6f2e9'], [new T.ConeGeometry(.016, .024, 8).rotateZ(-PI / 2).translate(-.027, 0, 0), '#f6f2e9']]),
    zange: () => baue([[new T.BoxGeometry(.016, .16, .014).rotateZ(.16).translate(.022, -.06, 0), '#b5392b'], [new T.BoxGeometry(.016, .16, .014).rotateZ(-.16).translate(-.022, -.06, 0), '#b5392b'], [new T.BoxGeometry(.03, .07, .016).translate(0, .045, 0), '#8d9296'], [new T.CylinderGeometry(.012, .012, .02, 10).rotateX(PI / 2), '#5d6266']]),
    tasche: () => baue([[new T.BoxGeometry(.3, .2, .13).translate(0, .1, 0), '#5a2f2a'], [new T.BoxGeometry(.31, .05, .14).translate(0, .19, 0), '#6d3b33'], [new T.TorusGeometry(.085, .009, 7, 18, PI).translate(0, .21, 0), '#3d1f1b'], [new T.SphereGeometry(.014, 10, 8).translate(0, .19, .076), '#d9a441']]),
    karte: () => baue([[new T.BoxGeometry(.13, .083, .004), '#dfe7e4'], [new T.BoxGeometry(.034, .046, .0052).translate(-.038, -.004, 0), '#7a9a8e'], [new T.BoxGeometry(.055, .006, .0052).translate(.02, .014, 0), '#51595f'], [new T.BoxGeometry(.055, .006, .0052).translate(.02, -.003, 0), '#51595f']]),
  };
  const wurf = [], wirf = (o, von, vx, vy, vz) => { leg(o); o.position.copy(von); wurf.push({ o, v: V().set(vx, vy, vz), d: V().set(4 + Math.random() * 5, 3, 5 - Math.random() * 9), n: 0 }); };
  s.tick((dt) => { for (const w of wurf) { if (w.n > 2) continue; w.v.y -= 9.81 * dt; w.o.position.addScaledVector(w.v, dt); w.o.rotation.x += w.d.x * dt; w.o.rotation.y += w.d.y * dt; w.o.rotation.z += w.d.z * dt; const y = s.y(w.o.position.x, w.o.position.z) + .02; if (w.o.position.y < y) { w.o.position.y = y; w.n++; w.v.multiplyScalar(.42); w.v.y = abs(w.v.y) * (w.n > 2 ? 0 : .8); w.d.multiplyScalar(.5); if (w.n === 1) ton('clank', { pos: w.o.position, vol: .25 }); } } });

  // ------------------------------------------------------------------ Bogen um den Spieler: Fahrblicke und Rückkehr zur Spielkamera auf einer Kreisbahn, nie durch ihn hindurch
  const bezug = () => { const v = player.vehicle, t = cam.target(); return { x: t.x, y: t.y, z: t.z, h: v?.heading ?? player.heading }; };
  /** jetzige Kamera als { az, neig, dist, vor, quer, auf, fov, roll } um den Spieler; az 0 = genau hinter ihm */
  const zerlege = (c = camera, weit) => { const b = bezug(), x = c.position.x - b.x, y = c.position.y - b.y, z = c.position.z - b.z, d = hypot(x, y, z) || .01; c.getWorldDirection(d3); const l = weit ?? max(1, d), qx = c.position.x + d3.x * l - b.x, qy = c.position.y + d3.y * l - b.y, qz = c.position.z + d3.z * l - b.z, fx = -sin(b.h), fz = -cos(b.h); return { az: dreh(atan2(x, z) - b.h), neig: Math.asin(klemm(y / d, -1, 1)), dist: d, vor: qx * fx + qz * fz, quer: -qx * fz + qz * fx, auf: qy, fov: c.fov, roll: 0 }; };
  const spielbild = () => { const v = player.vehicle, f = (ctx.settings.fov ?? 60) + (v ? klemm((abs(v.speed ?? 0) - 7) * .42, 0, 15) : 0); return { az: 0, neig: v ? cam.basePitch(v) : .2, dist: cam.wish(), vor: 0, quer: 0, auf: 0, fov: f, roll: 0 }; };
  const stelleBogen = (q, dt) => {
    const b = bezug(), a = b.h + q.az, cn = cos(q.neig), fx = -sin(b.h), fz = -cos(b.h); d3.set(sin(a) * cn, sin(q.neig), cos(a) * cn); o3.set(b.x, b.y, b.z); const w = cam.cast(o3, d3, q.dist + .3), frei = w == null ? q.dist : max(.9, min(q.dist, w - .3)); gleit.eng = gleit.eng == null ? frei : frei < gleit.eng ? frei : misch(gleit.eng, frei, zu(dt, 4)); const l = min(q.dist, gleit.eng);
    P.set(b.x + d3.x * l, b.y + d3.y * l, b.z + d3.z * l); if (q.decke) P.y = min(P.y, s.y(P.x, P.z) + q.decke); L.set(b.x + fx * q.vor - fz * q.quer, b.y + q.auf, b.z + fz * q.vor + fx * q.quer); fov = q.fov; roll = q.roll;
  };
  const mischBogen = (a, b, k) => { const q = {}; for (const n of ['neig', 'dist', 'vor', 'quer', 'auf', 'fov', 'roll']) q[n] = misch(a[n] ?? 0, b[n] ?? 0, k); q.az = a.az + dreh(b.az - a.az) * k; if (abs(abs(dreh(b.az - a.az)) - PI) < .02) q.az = a.az + PI * k; q.decke = b.decke ?? a.decke; return q; };
  /** Kamera gehört wieder dem Spiel, genau hinter dem Spieler */
  const zurueckgeben = (blend = .2) => { gleit = null; senk = senkt = 0; lage = null; schaerfe(null); if (!fuehrt()) return; const v = player.vehicle; cam.yaw = v?.heading ?? player.heading; cam.pitch = v ? cam.basePitch(v) : .2; cam.quiet = 9; cam.override(null, { blend }); };
  /** Bogen zurück hinter den Spieler; er darf dabei schon steuern */
  const heim = (sek = 1) => {
    const b = bezug(), d = hypot(camera.position.x - b.x, camera.position.y - b.y, camera.position.z - b.z); if (cam.mode === 'first' || ruhig() || d > 26 || !fuehrt()) return zurueckgeben(0);
    const von = zerlege(), g = gleit = { art: 'heim', eng: null, x: b.x, z: b.z }; let fertig = false; schaerfe(null); hand = 0; zeit = 0; cam.yaw = b.h; cam.pitch = spielbild().neig; cam.quiet = 9;
    lage = (t, dt) => { if (gleit !== g) return; const q = bezug(); if (hypot(q.x - g.x, q.z - g.z) > 5) return void queueMicrotask(() => gleit === g && zurueckgeben(0)); g.x = q.x; g.z = q.z; const k = sanft(t / sek); stelleBogen(mischBogen(von, spielbild(), k), dt); if (t >= sek && !fertig) { fertig = true; queueMicrotask(() => gleit === g && zurueckgeben(.15)); } };
  };

  // Das Ende eines Schritts (Szene.step) nimmt jedem die Kamera weg, auch mitten im Rückweg: im nächsten Bild an derselben Stelle weiterschwenken
  s.tick(() => { if (gleit?.art !== 'heim' || fuehrt()) return; if (cam.fn) { gleit = null; lage = null; } else cam.override(fuehre, { blend: 0 }); });

  // ------------------------------------------------------------------ Fahrblicke
  const BLICK = {
    zurueck: ({ ziel }) => { const p = ziel?.v?.pos ?? ziel?.pos ?? ziel, b = bezug(), a = p ? klemm(dreh(atan2(p.x - b.x, p.z - b.z) - b.h), -.7, .7) : 0; return { az: a + PI - .36, neig: .06, dist: p ? 4.3 : 3.4, vor: -1.6, quer: 0, auf: -.05, fov: p ? 40 : 52, sek: 1.5 }; }, // gegenüber dem Verfolger: Er steht im Bild immer neben den beiden, auch in der Kurve
    lauer: ({ ziel: p }) => { const b = bezug(), a = p ? dreh(atan2(p.x - b.x, p.z - b.z) - b.h) : 0; return { az: a + PI - .3, neig: .15, dist: 6.6, vor: -3 * cos(a), quer: 3 * sin(a), auf: .05, fov: 27, sek: 4 }; }, // gegenüber der Stelle, an der er sucht, egal wie herum man angehalten hat
    passage: () => ({ az: .1, neig: -.05, dist: 2.7, vor: 3, quer: 0, auf: -.05, fov: 80, sek: 1.9, decke: 3.3 }),
    seite: ({ ziel }) => { const p = ziel?.pos ?? ziel, b = bezug(); let r = fahrt?.art === 'auto' ? -1 : 1; if (p) r = (p.x - b.x) * cos(b.h) - (p.z - b.z) * sin(b.h) > 0 ? -1 : 1; return { az: r * .6, neig: .13, dist: 4.3, vor: 2.2, quer: -r * .9, auf: -.15, fov: 58, sek: 1.9 }; }, // von der freien Seite, aber über der Fahrbahn: am Rand stehen Bäume und Hecken, über den Spieler auf den Wagen
    polonaise: () => ({ az: PI + .42, neig: .36, dist: 10.5, vor: -12, quer: 0, auf: -2.1, fov: 48, sek: 2.2 }), // von vorn oben die ganze Reihe: ihr zwei, Bolle, Rettungswagen, Kranz
    verfolgt: () => ({ az: PI + .34, neig: .1, dist: 6.4, vor: -5, quer: 0, auf: -.1, fov: 48, sek: 1.7 }), // von vorn: Wer keinen Wagen mehr hat, rennt. Beide Male links, über der Fahrbahn: Rechts am Rand stehen Bäume
    sprung: () => { const m = s.martin?.pos, b = bezug(); let r = -1; if (m) r = (m.x - b.x) * cos(b.h) - (m.z - b.z) * sin(b.h) > 0 ? -1 : 1; return { az: r * .84, neig: -.14, dist: 4.7, vor: 1, quer: 0, auf: .15, fov: 60, sek: 1.6 }; },
    kuppeln: ({ ziel }) => { const z = ziel?.pos ?? ziel ?? { x: 950, y: 28, z: -1110 }, b = bezug(), w = klemm(dreh(atan2(-(z.x - b.x), -(z.z - b.z)) - b.h), -.75, .75), d = hypot(z.x - b.x, z.z - b.z); return { az: w, neig: -.06, dist: 4.4, vor: cos(w) * 30, quer: -sin(w) * 30, auf: klemm(((z.y ?? 28) - b.y) / d * 30 * .55, 1, 9), fov: 50, sek: 1.9 }; },
  };
  /** Ist die Linie auf den nächsten m Metern gerade genug? */
  const gerade = (m) => { if (!linie || !fahrt) return true; const h = linie.an(fahrt.s).h; for (let d = 5; d <= m; d += 5) if (abs(dreh(linie.an(fahrt.s + d).h - h)) > .24) return false; return abs(fahrt.seit ?? 0) < 9; };
  /** fährt niemand vor ihm her? Sonst sieht er beim Blick nach hinten den Vordermann nicht bremsen */
  const freieFahrt = (v, m) => { const fx = -sin(v.heading), fz = -cos(v.heading); for (const w of vehicles.list) { if (w === v || !w.pos || w.kinematic && abs(w.speed ?? 0) > max(3, abs(v.speed ?? 0) * .8)) continue; const dx = w.pos.x - v.pos.x, dz = w.pos.z - v.pos.z, a = dx * fx + dz * fz, zu = max(0, sin(w.heading ?? 0) * fx + cos(w.heading ?? 0) * fz) * abs(w.speed ?? 0); if (a > 0 && a < m + zu * 2.4 && abs(dx * fz - dz * fx) < (zu > 2 ? 3.4 : 2.2)) return false; /* Gegenverkehr ist doppelt so schnell da */ } return true; };
  /** Steht der Verfolger gerade wirklich hinter ihnen und nicht noch hinter der Hausecke? Sonst zeigt der Blick zurück nur Hecke */
  const dahinter = (v, ziel) => { const p = ziel?.v?.pos; if (!p) return true; const dx = p.x - v.pos.x, dz = p.z - v.pos.z; return hypot(dx, dz) < 45 && abs(dreh(atan2(dx, dz) - v.heading)) < .55 && sicht(vA.set(v.pos.x, v.pos.y + 1.6, v.pos.z), p.x, p.y + 1.6, p.z) > .8; };
  C.blick = (name, o = {}) => {
    const bild = BLICK[name], v0 = player.vehicle, sprung = name === 'sprung', lauer = name === 'lauer'; if (tot || s.auto || C.film || lupe && !sprung || gleit || ruhig() || !bild || !v0 || cam.mode === 'first' && !sprung || cam.fn && !fuehrt() || !sprung && !lauer && uhrzeit() - letzterBlick < 12) return Promise.resolve(false);
    return s.pending((ok) => {
      let t = 0, warte = 0, g = null, von = null, soll = null, sek = 0, lenkt = 0, x = 0, z = 0, zurueck = 0, ab = null; const HIN = sprung ? .28 : lauer ? .9 : .4, HER = .6, stopp = () => { if (g && !zurueck) { zurueck = max(t, .001); ab = zerlege(); } };
      const beginne = () => { soll = bild(o); sek = min(lauer ? 6 : 2, o.sek ?? soll.sek); von = zerlege(); g = gleit = { art: 'blick', eng: null }; if (!sprung) letzterBlick = uhrzeit(); try { o.beginn?.(); } catch (e) { console.error('[kino] beginn', e); } hand = 0; schaerfe(null); lage = (_, dt) => { if (gleit !== g) return; t += dt; let q; if (zurueck) { const k = sanft((t - zurueck) / HER); q = mischBogen(ab, spielbild(), k); if (k >= 1) return void queueMicrotask(() => { if (gleit === g) zurueckgeben(.12); ok(true); }); } else { q = mischBogen(von, soll, sanft(t / HIN)); if (t > HIN) { q.az += (t - HIN) * .05 * (soll.az < 0 ? -1 : 1); if (t > HIN + sek) stopp(); } } stelleBogen(q, dt); }; zeit = 0; nimm(0); };
      const los = s.tick((dt) => {
        const v = player.vehicle; if (gleit && gleit !== g || C.film || !v || v !== v0) { if (gleit === g) zurueckgeben(0); return ok(false); }
        if (!g) { warte += dt; if (sprung || lauer || gerade(8 + abs(v.speed ?? 0) * ((o.sek ?? 2) + .7)) && abs(v.speed ?? 0) > 3 && freieFahrt(v, 10 + abs(v.speed ?? 0) * 2.4) && (name !== 'zurueck' || dahinter(v, o.ziel)) && abs(zerlege().az) < .8) beginne(); else if (warte > (o.warte ?? 2)) ok(false); x = v.pos.x; z = v.pos.z; return; }
        if (hypot(v.pos.x - x, v.pos.z - z) > 6) { zurueckgeben(0); return ok(false); } x = v.pos.x; z = v.pos.z; // versetzt
        lenkt = abs(v.controls?.steer ?? 0) > .75 && !sprung ? lenkt + dt : 0; if (lenkt > .6 || v.sturzT > 0 || v.liegt || (lauer ? (v.controls?.throttle ?? 0) > .2 || o.bis?.() : (v.controls?.brake ?? 0) > .6 && abs(v.speed) < 2)) stopp(); // er braucht die Straße
      });
      return [los, bus.on('vehicle:crash', (e) => { if (e.v === v0 && (e.force ?? 9) > 2) stopp(); }), () => { if (g && gleit === g) zurueckgeben(0); }];
    }, (ok) => ok(false));
  };
  /** hätte ein Blick jetzt Platz? (gerade Strecke, niemand davor, der letzte lange genug her) */
  C.platz = (sek = 1.8) => { const v = player.vehicle; return !!v && !C.film && !gleit && uhrzeit() - letzterBlick > 12 && abs(v.speed ?? 0) > 3 && gerade(8 + abs(v.speed) * (sek + .7)) && freieFahrt(v, 10 + abs(v.speed) * 2.4); };
  const uhrzeit = () => performance.now() / 1000;

  // ------------------------------------------------------------------ Zeitlupe
  /** Tiefpass über alles, k 0..1 */
  const dumpf = (k) => { const g = audio.g, ac = audio.ac; if (!g?.gate || !ac) return; if (!tp && k > 0) try { tp = ac.createBiquadFilter(); tp.type = 'lowpass'; tp.Q.value = .7; tp.frequency.value = 18000; g.gate.disconnect(g.master); g.gate.connect(tp); tp.connect(g.master); } catch { tp = null; try { g.gate.connect(g.master); } catch { /* bleibt */ } } tp?.frequency.setTargetAtTime(18000 * .03 ** k, ac.currentTime, .05); };
  const klar = () => { const g = audio.g, a = tp; tp = null; if (!a || !g) return; try { g.gate.disconnect(a); a.disconnect(); g.gate.connect(g.master); } catch { /* bleibt */ } };
  C.zeitlupe = (faktor = .35, sek = 1.6, o = {}) => {
    lupe?.(); if (tot || s.auto) return Promise.resolve(); if (ruhig()) faktor = max(faktor, .6); const weit = ruhig() ? 0 : (o.fov ?? (ctx.settings.fov ?? 60) + 14) - (ctx.settings.fov ?? 60), R = .15; let t = 0;
    return s.pending((ok) => {
      const mein = lupe = () => ok(); ton('whoosh', { vol: .55, rate: .45 }); try { audio.duck?.(sek, .45); } catch { /* stumm */ }
      const ab = s.tick(() => { t += min(.05, time.real || .016); const k = glatt(min(t / R, (sek - t) / R)); time.scale = 1 + (faktor - 1) * k; dumpf(k); if (fuehrt()) fovPlus = weit * .6 * k; else cam.setFov?.((ctx.settings.fov ?? 60) + 4 + weit * k); if (t >= sek) ok(); });
      return [ab, () => { if (lupe === mein) lupe = null; time.scale = 1; fovPlus = 0; cam.setFov?.(null); klar(); if (t >= sek * .5) ton('whoosh', { vol: .35, rate: .9 }); }];
    }, (ok) => ok());
  };

  // ------------------------------------------------------------------ Fahren im Film: echte Physik, gelenkt auf der Linie
  let lenker = null;
  /** v folgt der Linie ab von; richtung -1 = zurück nach Westen; seit = rechts der Fahrtrichtung */
  const lenke = (v, o) => { lenker = { v, s: o.von, r: o.richtung ?? 1, seit: o.seit ?? 0, tempo: o.tempo ?? 9, gas: false, st: 0, bis: o.bis ?? 1e9 }; v.auto = true; v.wach = true; if (v.controls) Object.assign(v.controls, { throttle: 0, brake: 1, steer: 0, handbrake: 0, boost: 0, pitch: 0, horn: false }); return lenker; };
  const losgelassen = () => { const w = lenker; lenker = null; if (w?.v && !w.v.removed) { w.v.auto = false; if (w.v.controls) Object.assign(w.v.controls, { throttle: 0, brake: 0, steer: 0 }); } };
  s.tick((dt) => {
    const w = lenker; if (!w || !linie) return; const { v } = w, c = v.controls; if (v.removed || !c) return losgelassen(); if (!player.locked && w.frei) return losgelassen(); if (!w.gas) { c.throttle = 0; c.brake = 1; c.steer = 0; return; }
    const q = linie.suche(v.pos.x, v.pos.z, w.s, 40); w.s = q.s; const u = abs(v.speed ?? 0), z = linie.an(w.s + w.r * (3.4 + u * .5), w.seit * w.r), e = dreh(atan2(-(z.x - v.pos.x), -(z.z - v.pos.z)) - v.heading), ziel = klemm(-e * klemm(3.4 - u * .06, 2, 3.4) - (w.e != null ? dreh(e - w.e) / max(dt, .001) * .09 : 0), -1, 1); w.e = e; w.st += (ziel - w.st) * min(1, dt * 16);
    const halt = w.r > 0 ? w.s >= w.bis : w.s <= w.bis, f = (halt ? 0 : w.tempo) - u; c.steer = w.st; c.throttle = f > -.2 ? klemm(.4 + f * .5) : 0; c.brake = halt || f < -1.5 ? .6 : 0;
  });
  const wagen = () => s.W?.wagen?.v ?? player.vehicle ?? ctx.schwalbe?.mine ?? null;
  const versetze = (v, x, z, h) => { const y = s.y(x, z) + .3; if (v.place) v.place(x, z, h, y); else { v.pos.set(x, y, z); v.heading = h; v.vel?.set?.(0, 0, 0); } };
  /** Fahrer und Käthe sitzen auf; der Motor schläft noch */
  const auf = (v) => { if (!v) return false; if (player.vehicle === v && figur('kaethe')?.sitz?.v === v) { /* sitzen schon */ } else if (s.W?.wagen?.auf) s.W.wagen.auf(v, false); else { if (player.vehicle !== v) player.enter(v); const k = figur('kaethe'), t = v.seat; if (k && !k.sitz) k.mitfahren?.(v, v.pillion || v.kind === 'moto' || v.kind === 'bike' ? undefined : { x: -(t?.x || -.36), y: t?.y ?? .5, z: t?.z ?? 0 }); } if ('kickT' in v) { v.kickT = -1; v.motorAn = false; ruht = v; } return true; };
  let ruht = null; s.tick(() => { if (ruht) { ruht.kickT = -1; ruht.motorAn = false; } }); // Aufsteigen tritt sonst von selbst an; getreten wird erst, wenn die Kamera am Vorderrad liegt

  // ------------------------------------------------------------------ Die Filme. an(o) stellt das Bild her und gibt { zeile(z, i), tick(dt), aus() } zurück
  const kommt = (id, x, z, v, dann) => { const f = figur(id); if (!f?.gehe) return; f.setVisible?.(true); f.gehe([{ x, z }], v, () => { f.anim = 'idle'; dann?.(f); }); };
  /** Punkt vor der Thesentür: u entlang der Kirchenwand (33,7 = Türmitte), v zur Tür hin (2,2 = Türblatt) */
  const KW = atan2(10.57, 45.67), TOR = (u, v) => [-407.89 + u * cos(KW) - v * sin(KW), -10.78 + u * sin(KW) + v * cos(KW)], ZUR = atan2(sin(KW), -cos(KW)), tor = (u, h, v) => { const [x, z] = TOR(u, v); return G(x, h, z); };
  const START = { q: () => linie ? linie.an(.2) : { x: -383.2, z: -21.2, h: -1.84 } };
  const FILME = {
    auftakt: {
      folge: ['turm', 'tuer', 'einladung', 'gespraech', 'bolle', 'start'], musik: 'aus',
      vor() { const b = figur('bolle'); O.bank = b && { x: b.x, z: b.z, h: b.heading }; const [x, z] = TOR(33.65, 1.35), [a, c] = TOR(34.75, -.15); setzHin('kaethe', x, z, ZUR, 'klopft'); setzHin('du', a, c, ZUR + .75, 'arms'); schau('du', 'kaethe'); },
      turm: { ms: 4900, an() {
        const a = [-384, s.y(-384, -52) + 62, -52], b = tor(30.9, 1.75, -6.6), sp = [-407.9, s.y(-398, -20) + 58, -10.9], ka = tor(33.8, 1.5, .8); ton('churchbell', { vol: .7 }); ton('wind', { vol: .5 }); let w = false, k = false;
        if (ruhig()) { schnitt(fahre(tor(28.5, 2.2, -10), tor(33.6, 2.6, 1), tor(29.8, 1.9, -8.2), ka, 5, glatt), 46); return {}; }
        schnitt((t) => { const e = sanft((t - .95) / 3.2), dr = t * .35, bg = sin(e * PI); P.set(misch(a[0] + dr, b[0], e) - bg * 3, misch(a[1] - t * .5, b[1], e ** .82), misch(a[2] + dr, b[2], e)); const l = sanft((t - 1.1) / 2.85); L.set(misch(sp[0], ka[0], l), misch(sp[1], ka[1], l), misch(sp[2], ka[2], l)); fov = 50 + bg * 20 - e * 6; roll = -bg * .16; if (!w && t > 1.3) { w = true; ton('whoosh', { vol: .8, rate: .6 }); } if (!k && t > 3.95) { k = true; cam.shake?.(.12); } }, 50, { hand: .5 }); return { tick: klopfen };
      } },
      tuer: { ms: 2600, an() {
        schnitt(fahre(tor(31.7, 1.55, -4.3), tor(34, 1.42, .9), tor(32, 1.52, -3.6), tor(34, 1.42, .9), 6, glatt), 40);
        return { tick: klopfen, zeile(z) { if (z.wer !== 'du') return; const [x, y] = TOR(33.55, .6); setzHin('kaethe', x, y, ZUR, 'idle'); wendet('kaethe', player.pos.x, player.pos.z); schau('kaethe', 'du'); schulter('du', 'kaethe', { hoehe: 1 }); } };
      } },
      einladung: { ms: 3000, an() {
        const f = figur('kaethe'), b = figur('bolle'), [kx, kz] = TOR(33.4, -1.7), [dx, dz] = TOR(33.9, -3.3), [bx, bz] = TOR(47.5, -4.4), h = atan2(-(bx - kx), -(bz - kz)); setzHin('kaethe', kx, kz, h, 'read'); if (f) f.fest = h; setzHin('du', dx, dz, atan2(-(kx - dx), -(kz - dz)), 'idle'); schau('kaethe', null); schau('du', 'kaethe'); O.links = mensch('kaethe')?.held?.left; if (O.links) O.links.visible = false;
        if (b) { setzHin('bolle', bx, bz, h + PI - .9, 'hebtauf'); schau('bolle', null); const k = KRAM.karte(); k.position.set(bx - sin(h + PI - .9) * .42, s.y(bx, bz) + .02, bz - cos(h + PI - .9) * .42); k.rotation.set(-PI / 2, 0, .4); leg(k); O.kaertchen = k; }
        // Ihr eigener Blick: links das Blatt, der Daumen genau auf der Uhrzeit, rechts hinten unscharf Bolle
        const blattH = leg(new T.Group()), pa = einladung(), dm = daumen(), [cx, cz] = TOR(34.8, -3.9), hv = h + .2, fx = -sin(hv), fz = -cos(hv), rx = -fz, rz = fx, cy = s.y(cx, cz) + 1.5, k0 = koerper('kaethe'); blattH.add(pa); blattH.add(dm); if (k0) f.setVisible(false);
        schnitt((t) => { const k = glatt(t / 6), w = misch(.66, .58, k), q = -.105, hoch = .052 + sin(uhr * 1.3) * .003; blattH.position.set(cx + fx * w + rx * q, cy + hoch, cz + fz * w + rz * q); blattH.rotation.set(0, hv, 0, 'YXZ'); blattH.rotateX(-.16); blattH.rotateZ(.03 + sin(uhr * .9) * .008); P.set(cx, cy, cz); L.set(cx + fx * 3, cy - .04, cz + fz * 3); }, 36, { hand: .35, scharf: { auf: () => h3.copy(blattH.position), r: 37, weich: 3 } });
        return { zeile(z, i) { if (i) f?.setVisible(true); if (z.wer === 'du') { blattH.visible = false; spiel('kaethe', 'idle'); if (O.links) O.links.visible = true; if (f) f.fest = undefined; wendet('kaethe', dx, dz); schulter('du', 'kaethe', { hoehe: 1 }); } else if (i > 1) { blattH.visible = false; schau('kaethe', 'du'); nah('kaethe', { az: .55, hoehe: .72, abst: 1.35 }); mensch('kaethe')?.face?.('staunen', 3); } }, aus() { f?.setVisible(true); blattH.removeFromParent(); if (O.links) O.links.visible = true; if (f) f.fest = undefined; spiel('kaethe', 'idle'); } };
      } },
      gespraech: { ms: 1500, an() {
        const f = figur('kaethe'); if (f) wendet('kaethe', player.pos.x, player.pos.z); if (f) wendet('du', f.x, f.z); schau('kaethe', 'du'); schau('du', 'kaethe'); let n = 0; schulter('du', 'kaethe', { hoehe: .92 });
        return { zeile(z) { if (z.wer === 'du') schulter('du', 'kaethe', { hoehe: .9 }); else if (n++) { nah('kaethe', { az: .35, hoehe: .62, abst: 1.4 }); mensch('kaethe')?.face?.('staunen', 4); } else { schulter('kaethe', 'du', { hoehe: .85, schub: .16 }); mensch('kaethe')?.face?.('froh', 4); } } };
      } },
      bolle: { ms: 2600, an() {
        const b = figur('bolle'); if (!b) { schnitt(fahre(G(-372, 1.4, -19), G(-330, 1.6, -9), G(-371, 1.4, -18.6), G(-330, 1.6, -9), 4), 24); return {}; } O.kaertchen?.removeFromParent(); const k0 = figur('kaethe') ?? { x: -375, z: -5 }, w0 = TOR(51, -5.5), w1 = TOR(44.5, -4.6); setzHin('bolle', w0[0], w0[1], PI / 2, 'idle'); const k = KRAM.karte(); O.ausweis = leg(k); mensch('bolle').hold?.(k, 'right');
        b.gehe([{ x: w1[0], z: w1[1] }], 2.4, () => { b.anim = 'wave'; mensch('bolle')?.play('wave'); }); mensch('bolle').play?.('wave', { hand: 'left' }); schau('bolle', 'kaethe'); schau('kaethe', null); void k0; const a = tor(33.6, 1.45, -3.9); let t0 = 0;
        schnitt((t, dt) => { t0 += dt; P.set(a[0], a[1], a[2]); kopf('bolle', kA); const w = misch(2.5, 1.7, glatt(t / 4)); o3.set(kA.x, kA.y - w * .17, kA.z); if (t) L.lerp(o3, zu(dt, 5)); else L.copy(o3); fov = grad(w, max(3, P.distanceTo(kA))); }, 14, { hand: 1.3, scharf: { auf: () => kopf('bolle', h3), r: 40, weich: 2.4 } });
        return { zeile(z) { if (z.wer !== 'uhr') return; b.weg && b.halt(); spiel('bolle', 'pulsuhr'); schau('bolle', null); nah('bolle', { az: .42, hoehe: 1.0, abst: 1.9 }); mensch('bolle')?.face?.('muede', 4); O.vorweg?.('start'); auf(wagen()); }, aus() { spiel('bolle', 'idle'); } };
      } },
      start: { ms: 1200, an() {
        const v = wagen(), q = START.q(); if (!v || !v.pos) { schulter('kaethe', 'du'); return {}; } versetze(v, q.x, q.z, q.h); O.vorweg?.('start'); auf(v); const w = lenke(v, { von: .2, tempo: 8.5 }); O.faehrt = true;
        const fx = -sin(q.h), fz = -cos(q.h), rx = -fz, rz = fx, y = s.y(q.x, q.z); mensch('kaethe').ctl ??= {}; mensch('kaethe').ctl.blick = -.9; schau('du', null);
        // erst die beiden, dann tief am Vorderrad: Tritt, Rauch, los
        schnitt(fahre([q.x + fx * 1.35 - rx * 2.05, y + 1.45, q.z + fz * 1.35 - rz * 2.05], [q.x - fx * .3, y + 1.38, q.z - fz * .3], [q.x + fx * 1.2 - rx * 1.8, y + 1.44, q.z + fz * 1.2 - rz * 1.8], [q.x - fx * .28, y + 1.4, q.z - fz * .28], 5), 40, { scharf: { auf: () => kopf('kaethe', h3), r: 42, weich: 2.4 } });
        const tief = () => schnitt((t, dt) => { const b = v.pos, k = glatt((t - .9) / .8); P.set(q.x + fx * 2 + rx * (1 + k * .5), y + .34 + k * .3, q.z + fz * 2 + rz * (1 + k * .5)); o3.set(misch(q.x + fx * .35, b.x, k), misch(y + .93, b.y + .95, k), misch(q.z + fz * .35, b.z, k)); if (t) L.lerp(o3, zu(dt, 9)); else L.copy(o3); }, 58, { hand: .6 }); // so weit, dass auch die Köpfe unter dem Balken bleiben
        return { async nach(bis) { mensch('kaethe').ctl.blick = undefined; tief(); await bis((t) => t > .3); ruht = null; v.starten?.(); ton('whoosh', { vol: .2, rate: .7 }); await bis((t) => t > .95); w.gas = true; w.frei = true; await bis((t) => t > 3.4 || abs(v.speed ?? 0) > 4.8); } };
      } },
      ende(fertig) {
        const b = figur('bolle'), v = wagen(); raeumeBuehne(); mensch('bolle')?.hold?.(null, 'right'); for (const id of ['kaethe', 'bolle', 'du']) schau(id, null); if (b && O.bank) setzHin('bolle', O.bank.x, O.bank.z, O.bank.h, 'idle'); if (b) b.ruhig = false;
        if (!fertig && v?.pos) { const q = START.q(); if (!lenker) versetze(v, q.x, q.z, q.h); auf(v); ruht = null; v.starten?.(true); const n = 5; if (hypot(v.vel?.x ?? 0, v.vel?.z ?? 0) < n) { v.vel?.set?.(-sin(v.heading) * n, 0, -cos(v.heading) * n); try { v.speed = n; } catch { /* nur lesbar */ } } const w = lenker ?? lenke(v, { von: .2, tempo: 8 }); w.gas = w.frei = true; }
        O.rollt = true;
      },
      heim: 1.15,
    },

    wende1: { schlussbild: true, /* auch wer vorspringt, sieht Käthe an, wenn sie die Frage stellt */
      folge: ['still', 'kaethe'], musik: 'melancholy', haelt: 120,
      still: { ms: 2600, an() {
        const m = mitteVon('du', 'kaethe'), h = richtung('du'), q = rund(m.setY(m.y - .25), h, [.65, -.65, .95, -.95, .35, -.35, 1.3, -1.3, 2.4, -2.4, PI], { abst: 5.2, hoch: -.15, hoehe: 2.5 }), nx = misch(q.x, m.x, .16), nz = misch(q.z, m.z, .16); ton('clank', { vol: .12, rate: .8 }); schau('kaethe', null); schau('du', null);
        schnitt(fahre([q.x, q.y, q.z], [m.x, m.y, m.z], [nx, q.y + .04, nz], [m.x, m.y + .08, m.z], 7, glatt), q.fov, { hand: .5 }); return { zeile(z) { if (z.wer === 'du') { schau('du', 'kaethe'); nah('du', { az: .6, hoehe: .62, abst: 1.5 }); mensch('du')?.face?.('staunen', 2.5); } } };
      } },
      kaethe: { ms: 2000, an() {
        schau('kaethe', null); let n = 0; const zwei = () => { const m = mitteVon('du', 'kaethe'), q = rund(m, richtung('du'), [.75, -.75, .95, -.95, 1.2, -1.2, .5, -.5], { abst: 2.5, hoch: .02, hoehe: 1.02, zwei: true }); schnitt(fahre([q.x, q.y, q.z], [m.x, m.y - .06, m.z], [misch(q.x, m.x, .08), q.y, misch(q.z, m.z, .08)], [m.x, m.y - .05, m.z], 5), q.fov, { hand: .8, scharf: { auf: () => kopf('kaethe', h3), r: 30, weich: 2.6 } }); };
        nah('kaethe', { az: .75, hoehe: .72, abst: 1.55, sek: 8, schub: .2 });
        return { zeile(z) { if (z.wer === 'du') { schau('du', 'kaethe'); zwei(); } else { n++; if (n === 1) return; nah('kaethe', { az: n === 2 ? .75 : .5, hoehe: n === 2 ? .64 : .52, abst: 1.5, sek: 7, schub: n === 2 ? .12 : .22 }); mensch('kaethe')?.face?.(n === 2 ? 'muede' : 'traurig', 6); } } };
      } },
      ende() { schau('du', null); schau('kaethe', null); },
    },

    wende2: {
      folge: ['kaethe', 'zettel', 'martin', 'telefon', 'tasche', 'groschen'], musik: 'melancholy',
      kaethe: { ms: 400, nurMitText: true, an() { schau('kaethe', 'du'); schau('du', 'kaethe'); nah('kaethe', { az: .5, hoehe: .6, abst: 1.5, sek: 6, schub: .16 }); mensch('kaethe')?.face?.('froh', 5); return { aus() { schau('kaethe', null); schau('du', null); } }; } },
      zettel: { ms: 1800, an() {
        const k = kopf('kaethe', V()), h = richtung('du'), q = rund(k.clone().setY(k.y - .16), h, [1.0, -1.0, 1.35, -1.35, .6, -.6], { abst: 2.1, hoch: .1, hoehe: 1.05 }); O.seite = q; mensch('kaethe')?.face?.('froh', 4);
        const zt = O.eigen = ding('spickzettel'); if (zt) { mensch('kaethe')?.hold?.(zt, 'right'); O.hielt = true; } const ctl = mensch('kaethe'); if (ctl) (ctl.ctl ??= {}).wink = .55; ton('paper', { vol: .5 });
        schnitt(fahre([q.x, q.y, q.z], [k.x, k.y - .12, k.z], [misch(q.x, k.x, .1), q.y, misch(q.z, k.z, .1)], [k.x, k.y - .1, k.z], 5), q.fov, { scharf: { auf: () => kopf('kaethe', h3), r: 40, weich: 2.2 } }); return {};
      } },
      martin: { ms: 2600, an() {
        const M = () => figur('martin')?.pos ?? (s.martin && !s.martin.aus ? s.martin.pos : null), m = mitteVon('du', 'kaethe'), h = richtung('du'), w0 = (s.W?.kulisse?.klauOrt?.().seit ?? 1) > 0 ? -1 : 1, q = rund(m, h, [.95, .7, 1.25, 1.6, .45, 2.2, -.8, -1.1].map((a) => a * w0), { abst: 3.4, hoch: -.35, hoehe: 2.3 }); /* von der Seite, auf der Martin landet: sonst steht das Beinschild vor ihm */ ton('hiss', { vol: .7 }); mensch('kaethe')?.face?.('wuetend', 3); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 1; const c = V(); c.copy(m); let weg = 0;
        const folgt = (nurOben) => { return (t, dt) => { P.set(q.x, max(q.y, 0), q.z); const p = M(); if (p && p.distanceTo(P) < 70 && schicklich(P.x, P.z, p.x, p.z, fov)) { const n = p.distanceTo(P), k = klemm(1 - (n - 6) / 26, .35, 1); o3.set(misch(m.x, p.x, k), misch(m.y, p.y + .5, k * .8), misch(m.z, p.z, k)); } else o3.set(m.x, m.y + (nurOben ? .5 : 0), m.z); if (t) c.lerp(o3, zu(dt, t < .4 ? 14 : 5)); else c.copy(m); L.copy(c); fov = misch(fov, p && p.distanceTo(P) > 9 ? 36 : 44, zu(dt, 2)); }; };
        schnitt(folgt(false), 44, { hand: 1.6 });
        return { tick(dt) { const p = M(); if (p) { schau('kaethe', p); schau('du', p); } weg += dt; }, async zeile(z, i, bis) { if (z.wer === 'du') { await bis((t) => t > 3.1); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 0; const g = rund(m, h, [.8, -.8, 1, -1, .6, -.6, 1.3, -1.3], { abst: 2.6, hoch: -.12, hoehe: 1.15, zwei: true }); schnitt(fahre([g.x, g.y, g.z], [m.x, m.y + .02, m.z], [misch(g.x, m.x, .07), g.y, misch(g.z, m.z, .07)], [m.x, m.y + .02, m.z], 5), g.fov); } }, aus() { schau('kaethe', null); schau('du', null); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 0; if (O.hielt) { mensch('kaethe')?.hold?.(null, 'right'); O.hielt = false; } } };
      } },
      telefon: { ms: 1600, an() {
        ton('phone', { vol: .5 }); const m = mitteVon('du', 'kaethe'), g = rund(m, richtung('du'), [-.7, .7, -.95, .95, -1.2, 1.2], { abst: 2.4, hoch: .05, hoehe: 1, zwei: true }); schau('kaethe', 'du'); schnitt(fahre([g.x, g.y, g.z], [m.x, m.y - .05, m.z], [misch(g.x, m.x, .16), g.y, misch(g.z, m.z, .16)], [m.x, m.y - .03, m.z], 6, glatt), g.fov, { scharf: { auf: () => kopf('du', h3), r: 36, weich: 2.4 } }); return { aus() { schau('kaethe', null); } };
      } },
      tasche: { ms: 1800, an() {
        const v = player.vehicle, h = richtung('du'), k = kopf('kaethe', V()), fx = -sin(h), fz = -cos(h), rx = -fz, rz = fx; let r = 1; const mund = V(), seite = rund(k.clone().setY(k.y - .3), h, [1.25, -1.25, .9, -.9, 1.6, -1.6], { abst: 2.5, hoch: .02, hoehe: 1.3 }); r = seite.w > 0 ? -1 : 1; mund.set(k.x + rx * r * .28 + fx * .05, k.y - .52, k.z + rz * r * .28 + fz * .05);
        const ta = ding('handtasche'), bag = ta && !ta.parent ? ta : ta?.parent && ta.visible ? null : leg(KRAM.tasche()); if (bag) { if (bag === ta) leg(bag); bag.position.set(mund.x, mund.y - .2, mund.z); bag.rotation.set(0, h + PI / 2, 0); O.tasche = bag; } void v;
        const bild = (ho = 1.4, sch = .06) => { const q = seite; schnitt(fahre([q.x, q.y, q.z], [k.x + rx * r * .1, k.y - .42, k.z + rz * r * .1], [misch(q.x, k.x, sch), q.y, misch(q.z, k.z, sch)], [k.x + rx * r * .1, k.y - .4, k.z + rz * r * .1], 6), grad(ho, 2.5), { hand: .9 }); }; bild(); let n = 0, t = 0, dran = [], w = null;
        const zieh = () => { const x = () => (Math.random() - .5) * .5, a = 1.3; return [() => wirf(KRAM.brille(), mund, rx * r * a + fx * .5 + x(), 3.7, rz * r * a + fz * .5 + x()), () => { for (const f of ['#c43c34', '#e8ae35', '#3f7f78', '#8d5f8c', '#d98a3d']) wirf(KRAM.bonbon(f), mund, rx * r * 1.1 + x() * 2.4, 3.2 + Math.random(), rz * r * 1.1 + x() * 2.4); }, () => wirf(KRAM.zange(), mund, rx * r * 1.5 - fx * .4 + x(), 4, rz * r * 1.5 - fz * .4 + x())]; };
        return { tick(dt) { t += dt; while (dran.length && t > dran[0][0]) { ton('whoosh', { vol: .18, rate: 1.7 }); dran.shift()[1](); } }, zeile(z) {
          if (z.wer === 'du') { schau('du', 'kaethe'); mensch('du')?.face?.('skeptisch', 3); nah('du', { az: .55, hoehe: .66, abst: 1.5 }); return; } n++; if (n === 1) { const D = klemm(1 + z.text.length * .05, 1.3, 6.5), f = zieh(); t = 0; dran = f.map((q, i) => [D * (.3 + i * .17), q]); return; }
          if (n === 2) { w = ding('bratwurst'); if (w) { mensch('kaethe')?.hold?.(w, 'right'); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = .5; } else w = null; bild(1.1, .1); mensch('kaethe')?.face?.('froh', 3); } else { if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 0; nah('kaethe', { az: .5, hoehe: .56, abst: 1.45, schub: .2 }); mensch('kaethe')?.face?.('traurig', 4); }
        }, aus() { if (w) mensch('kaethe')?.hold?.(null, 'right'); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 0; O.tasche?.removeFromParent(); schau('du', null); } };
      } },
      groschen: { ms: 1800, an() {
        // der Groschen fällt: Kamera fährt heran, der Bildwinkel geht auf
        const h = richtung('du'), k = kopf('du', V()), q = rund(k, h, [.28, -.28, .5, -.5, .8, -.8], { abst: 3.4, hoch: 0, hoehe: 1 }); mensch('du')?.face?.('staunen', 6); schau('du', null);
        if (ruhig()) nah('du', { az: .3, hoehe: .7 }); else schnitt((t) => { kopf('du', kA); const e = sanft((t - .5) / 1.5), a = misch(3.4, .92, e), x = (q.x - k.x) / 3.4, z = (q.z - k.z) / 3.4; P.set(kA.x + x * a, kA.y + .01, kA.z + z * a); L.set(kA.x, kA.y - .03, kA.z); fov = grad(misch(.86, .66, e), a); }, 14, { hand: .4 }); let g = false;
        return { tick() { if (!g && zeit > 1.75) { g = true; ton('drum', { vol: .9 }); cam.shake?.(.2); } }, zeile(z) { if (z.wer !== 'kaethe') return; musik('festival'); const m = mitteVon('du', 'kaethe'), w = rund(m, h, [.75, -.75, .95, -.95, .55, -.55, 1.2, -1.2], { abst: 2.9, hoch: -.35, hoehe: 1.45, zwei: true }); mensch('kaethe')?.face?.('froh', 5); if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 1; schnitt((t) => { const e = klemm(t / 4) * .16; P.set(misch(w.x, m.x, e), w.y, misch(w.z, m.z, e)); L.set(m.x, m.y - .08, m.z); roll = .05; }, w.fov, { hand: 2 }); }, aus() { if (mensch('kaethe')?.ctl) mensch('kaethe').ctl.wink = 0; } };
      } },
      ende() { raeumeBuehne(); for (const id of ['du', 'kaethe']) { schau(id, null); mensch(id)?.face?.(null); } const c = mensch('kaethe')?.ctl; if (c) c.wink = 0; for (const n of ['spickzettel', 'bratwurst']) { const w = ding(n); if (w?.parent && mensch('kaethe')?.hand && [mensch('kaethe').hand('right'), mensch('kaethe').hand('left')].includes(w.parent)) mensch('kaethe').hold(null, w.parent === mensch('kaethe').hand('right') ? 'right' : 'left'); } },
      heim: 1.1,
    },

    ankunft: {
      folge: ['tuer', 'alle', 'kaethe', 'alle'], musik: 'aus',
      vor() { const S = SCHULE, v = player.vehicle; if (v) { player.exit?.(true); } const k = figur('kaethe'); setzHin('du', S.du[0] + 1.3, S.du[1] + 5.6, .35); if (k) { setzHin('kaethe', S.du[0] - .2, S.du[1] + 4.4, .2); } setzHin('hausmeister', S.hausmeister[0], S.hausmeister[1], -2.2); for (const id of verfolger()) figur(id)?.setVisible?.(false); },
      tuer: { ms: 2600, an() {
        const S = SCHULE; ton('schoolbell', { vol: .6 }); ton('skid', { vol: .25 }); kommt('kaethe', S.kaethe[0], S.kaethe[1], 3.7, (f) => { f.dreh({ x: S.hausmeister[0], z: S.hausmeister[1] }); mensch('kaethe')?.play?.('wave', { once: true }); }); O.duGeht = [...S.du]; const a = G(958.4, 1.35, -1072.6); let auf_ = false;
        schnitt((t, dt) => { const e = glatt(t / 5); P.set(misch(a[0], a[0] - .8, e), a[1], misch(a[2], a[2] - 1.6, e)); kopf('kaethe', kA); o3.set(misch(S.tuer[0], kA.x, .55), misch(s.y(953.8, -1079) + 1.7, kA.y, .5), misch(S.tuer[1] - 1, kA.z, .55)); if (t) L.lerp(o3, zu(dt, 5)); else L.copy(o3); }, 46, { hand: 1.5 });
        return { tick() { if (!auf_ && zeit > 1.5) { auf_ = true; ton('door', { pos: { x: 953.8, y: 11, z: -1083 }, vol: .8 }); spiel('hausmeister', 'idle'); schau('hausmeister', 'kaethe'); } }, zeile(z) { if (z.wer === 'hausmeister') { figur('kaethe')?.halt?.(); setzHin('kaethe', S.kaethe[0], S.kaethe[1], atan2(-(S.hausmeister[0] - S.kaethe[0]), -(S.hausmeister[1] - S.kaethe[1]))); /* sonst läuft sie dem Hausmeister ins Bild */ wendet('hausmeister', ...SCHULE.kaethe); schau('kaethe', 'hausmeister'); schulter('hausmeister', 'kaethe', { hoehe: 1.05 }); } } };
      } },
      alle: { ms: 2200, an() {
        const S = SCHULE; if (!O.versammelt) { O.versammelt = true; setzHin('du', S.du[0], S.du[1], atan2(-(S.kaethe[0] - S.du[0]), -(S.kaethe[1] - S.du[1]))); setzHin('kaethe', S.kaethe[0], S.kaethe[1], .6); mensch('kaethe')?.play?.('idle'); let i = 0; for (const id of verfolger()) { const [x, z] = S[id] ?? S.sani[i++ % 2]; setzHin(id, x + 2.5, z + 6.5 + i, .3); kommt(id, x, z, id === 'kranz' ? 3.6 : 2.9, () => { spiel(id, id === 'kranz' ? 'salute' : 'japst'); if (id === 'kranz') setTimeout(() => !tot && spiel(id, 'idle'), 900); }); } wendet('kaethe', ...S.du); }
        const p = G(952.7, 1.62, -1079.7), l = G(958.2, 1.0, -1072.6); schau('du', 'kaethe'); mensch('du')?.face?.('staunen', 5); schnitt(fahre(p, l, G(953.1, 1.6, -1079), G(958.1, 1.05, -1072.6), 5, glatt), 47, { hand: 1.1 });
        const steht = () => { let i = 0; for (const id of verfolger()) { const [x, z] = S[id] ?? S.sani[i++ % 2], f = figur(id); if (!f?.weg) continue; f.halt(); setzHin(id, x, z, .4, id === 'kranz' ? 'idle' : 'japst'); } };
        return { async zeile(z, i, bis) { if (!O.gesehen) { O.gesehen = true; await bis((t) => t > 1.5); } if (z.wer === 'bolle') { steht(); nah('bolle', { az: .3, hoehe: .85, abst: 1.7, hoch: -.12 }); } else if (z.wer === 'uhr') { steht(); spiel('bolle', 'pulsuhr'); for (const id of ['kranz', ...verfolger().filter((q) => q !== 'bolle' && q !== 'kranz')]) spiel(id, 'clap'); spiel('du', 'laugh', { once: true }); nah('bolle', { az: .5, hoehe: 1.15, abst: 2.2, tief: .2, scharf: false }); } else if (z.wer === 'du') nah('du', { az: .45, hoehe: .85, abst: 1.6 }); } };
      } },
      kaethe: { ms: 1600, an() { wendet('kaethe', ...SCHULE.du); schau('kaethe', 'du'); mensch('kaethe')?.face?.('froh', 6); let n = 0; schulter('kaethe', 'du', { hoehe: 1 }); return { zeile() { if (n++) { nah('kaethe', { az: .4, hoehe: .6, abst: 1.5, sek: 6, schub: .18 }); mensch('kaethe')?.face?.('froh', 5); } } }; } },
      ende() {
        const S = SCHULE; setzHin('du', S.du[0], S.du[1], atan2(-(S.kaethe[0] - S.du[0]), -(S.kaethe[1] - S.du[1]))); setzHin('kaethe', S.kaethe[0], S.kaethe[1], atan2(-(S.du[0] - S.kaethe[0]), -(S.du[1] - S.kaethe[1]))); setzHin('hausmeister', S.hausmeister[0], S.hausmeister[1], -2.2); let i = 0; for (const id of verfolger()) { const [x, z] = S[id] ?? S.sani[i++ % 2]; setzHin(id, x, z, .5, id === 'kranz' ? 'idle' : 'japst'); }
        for (const id of ['du', 'kaethe', 'hausmeister', ...verfolger()]) { schau(id, null); const f = figur(id); if (f) f.ruhig = false; } mensch('du')?.play?.('idle');
      },
      heim: 1,
    },

    frage: { schlussbild: true, // „Und wenn ich gleich wieder rauskomme?“: über seine Schulter auf sie, sonst steht er vor ihr
      folge: ['kaethe'], haelt: 120,
      kaethe: { ms: 200, an() { wendet('du', koerper('kaethe').position.x, koerper('kaethe').position.z); schau('kaethe', 'du'); schau('du', 'kaethe'); mensch('kaethe')?.face?.('muede', 8); schulter('kaethe', 'du', { hoehe: .95, schub: .16 }); return {}; } },
      ende() { schau('kaethe', null); schau('du', null); },
    },

    mauer: {
      folge: ['reihe', 'heraus', 'fenster', 'zettel'], musik: 'melancholy', haelt: 9,
      vor() { O.sitzen = [...verfolger(), 'du'].filter((id) => koerper(id)); figur('kaethe')?.setVisible?.(false); },
      reihe: { ms: 5200, an() {
        // Zeitraffer: Schatten wandern, die Uhr tickt, keiner sitzt still
        const h0 = ctx.sky.hour ?? 9.17, m = V(); let n = 0, w = 0, tick = 0; for (const id of O.sitzen) m.add(koerper(id).getWorldPosition(kB)); m.divideScalar(max(1, O.sitzen.length)); if (!O.sitzen.length || hypot(m.x - 972, m.z + 1066) > 9) m.set(972, s.y(972, -1066), -1066); O.bankM = m;
        const h = O.sitzen.length ? richtung(O.sitzen[0]) : PI, fx = -sin(h), fz = -cos(h); O.bankH = h; const a = 6.6, y = s.y(m.x, m.z); schnitt(fahre([m.x + fx * a + fz * .5, y + 1.15, m.z + fz * a - fx * .5], [m.x, y + 1.3, m.z], [m.x + fx * (a - 1.6), y + 1.05, m.z + fz * (a - 1.6)], [m.x, y + 1.0, m.z], 7, glatt), 40, { hand: .25 });
        return { tick(dt) { n += dt; if (n < 4.2) { ctx.sky.setHour?.(h0 + dreh24(11 - h0) * glatt(n / 4)); if ((tick -= dt) < 0) { tick = .5; ton('clock', { vol: .5, rate: 1.3 }); } if ((w -= dt) < 0) { w = .42; const id = O.sitzen[Math.random() * O.sitzen.length | 0], p = mensch(id); schau(id, Math.random() < .5 ? O.sitzen[Math.random() * O.sitzen.length | 0] : null); if (p) p.cur && p.cur.d?.seat != null && p.play('sit', { ...p.cur.o, pose: Math.random() * 3 | 0 }); } } else if (!O.mittag) { O.mittag = true; ctx.sky.setHour?.(11); } },
          async zeile(z, i, bis) { if (!O.gesehen) { O.gesehen = true; await bis((t) => t > 4.5); } O.mittag = true; n = 9; ctx.sky.setHour?.(11); const id = z.wer; if (!da(id)) return; schau('kranz', 'bolle'); schau('bolle', id === 'bolle' ? null : 'kranz'); nah(id, { az: id === 'bolle' ? .35 : -.35, hoehe: 1.05, abst: 2.2, hoch: -.05, tief: .14 }); if (id === 'bolle') { const wu = ding('bratwurst'); if (wu) { mensch('bolle')?.hold?.(wu, 'right'); O.wurst = true; } mensch('bolle')?.play?.('eat'); } } };
      } },
      heraus: { ms: 1800, an() {
        const S = SCHULE, f = figur('kaethe'); if (O.wurst) { mensch('bolle')?.play?.('sit'); } setzHin('du', S.du[0] + .4, S.du[1] - .4, .4); setzHin('kaethe', S.tuer[0] + .5, S.tuer[1] + .3, PI + .5); f?.setVisible?.(true); ton('door', { pos: { x: 953.8, y: 11, z: -1083 }, vol: .7 }); kommt('kaethe', S.kaethe[0] + .2, S.kaethe[1] + 1.1, 1.15, () => { wendet('kaethe', S.du[0] + .4, S.du[1] - .4); }); wendet('du', S.kaethe[0], S.kaethe[1]); schau('du', 'kaethe'); schau('kaethe', 'du'); mensch('kaethe')?.face?.('froh', 5);
        const a = G(959.2, 1.3, -1074.6); schnitt((t, dt) => { P.set(a[0] - t * .06, a[1], a[2] - t * .06); kopf('kaethe', kA); o3.set(kA.x + .4, kA.y - .25, kA.z + .3); if (t) L.lerp(o3, zu(dt, 4)); else L.copy(o3); }, 40, { hand: .8 }); let n = 0;
        return { zeile(z) { if (f?.weg && n) f.halt(); if (z.wer === 'du') { n++; schulter('du', 'kaethe', { hoehe: .9 }); } else if (++n > 1) { if (n === 3) { nah('kaethe', { az: .35, hoehe: .58, abst: 1.5, schub: .18, sek: 6 }); } else { schulter('kaethe', 'du', { hoehe: .9 }); mensch('kaethe')?.face?.('froh', 5); } } } };
      } },
      fenster: { ms: 1800, an() {
        const M = figur('martin')?.pos ?? (s.martin && !s.martin.aus ? s.martin.pos : null), z0 = M ? V().copy(M).setY(M.y + .85) : V().set(966.8, 19.7, -1087.4), S = SCHULE; figur('kaethe')?.halt?.(); setzHin('du', 958.7, -1076.4, atan2(-(z0.x - 958.7), -(z0.z + 1076.4))); setzHin('kaethe', 957.8, -1077, atan2(-(z0.x - 957.8), -(z0.z + 1077))); for (const id of ['du', 'kaethe', ...verfolger()]) schau(id, z0);
        const von = V().set(z0.x - 2.6, z0.y - 1.6, z0.z + 10.5), tele = (k = 1) => schnitt((t) => { const e = glatt(t / 6); P.set(misch(von.x, z0.x - .5, e * .25), von.y, misch(von.z, z0.z, e * .16)); L.set(z0.x + .15, z0.y - .22 * k - .12, z0.z); fov = grad(misch(2.9, 2.1, e) * k, P.distanceTo(L)); }, 14, { hand: .7 }); tele();
        const beide = () => { const m = mitteVon('du', 'kaethe'), q = rund(m, atan2(-(z0.x - m.x), -(z0.z - m.z)), [.15, -.15, .4, -.4, .7, -.7], { abst: 3, hoch: -.25, hoehe: 1.3, zwei: true }); schnitt(fahre([q.x, q.y, q.z], [m.x, m.y - .05, m.z], [misch(q.x, m.x, .08), q.y, misch(q.z, m.z, .08)], [m.x, m.y - .05, m.z], 5), q.fov); }; void S; let n = 0;
        return { zeile(z) { if (z.wer === 'du') { schau('du', 'kaethe'); beide(); } else if (z.wer === 'kaethe') { n++; if (n === 1) tele(.74); else { schau('kaethe', null); schau('du', 'kaethe'); nah('kaethe', { az: .3, hoehe: .6, abst: 1.5 }); mensch('kaethe')?.face?.('froh', 4); } } } };
      } },
      zettel: { ms: 4600, an() {
        const D = ding('spickzettel'), x = 966, z = -1079.9, h = 0, y = s.y(x, z); setzHin('du', x + .03, z + .34, h, 'idle'); if (D) { D.visible = false; O.versteckt = D; } const b = leg(spickzettel()), hin = V().set(x, y + .02, z), r = h + .12; ton('paper', { vol: .5 }); O.mittag = true;
        const gr = new T.Group(); leg(gr); gr.add(b); const lieg = (t) => { const e = klemm(t / .95), f = 1 - e; gr.position.set(hin.x + sin(e * 7) * f * .26, hin.y + f * f * .9 + f * .12, hin.z + cos(e * 6) * f * .14); gr.rotation.set(0, r, 0); b.rotation.set(-PI / 2 + sin(e * 8) * f * .7, 0, sin(e * 6) * f * .8); }; lieg(0); let auf_ = false;
        schnitt((t) => { lieg(t); if (!auf_ && t > .9) { auf_ = true; ton('card', { vol: .4 }); } const e = glatt((t - .5) / 3.6), a = misch(.86, .4, e), w = misch(.07, 0, e); P.set(x + sin(r) * a * .3, y + a, z + cos(r) * a * .3); L.set(x + sin(r) * w, y, z + cos(r) * w); fov = 37; }, 36, { hand: .5, scharf: { r: 44, weich: 3 } }); return { stumm: true };
      } },
      ende() {
        O.mittag = true; ctx.sky.setHour?.(11); raeumeBuehne(); if (O.versteckt) O.versteckt.visible = true; if (O.wurst) mensch('bolle')?.hold?.(null, 'right'); const S = SCHULE, f = figur('kaethe'); if (f) { f.setVisible?.(true); if (!f.sitz) setzHin('kaethe', S.kaethe[0] + .2, S.kaethe[1] + 1.1, PI + .6); } if (!player.vehicle) setzHin('du', S.du[0] + .4, S.du[1] - .4, .4); for (const id of ['du', 'kaethe', ...verfolger()]) { schau(id, null); const q = figur(id); if (q) q.ruhig = false; }
      },
    },

    abfahrt: {
      folge: ['sattel', 'weg'], haelt: 150, setzt: true,
      vor() { const v = wagen(); if (!v?.pos || !linie) return; const q = linie.an(linie.teile?.schiller?.bis - 9 || 2650, -1.6); versetze(v, q.x, q.z, q.h + PI); auf(v); ruht = null; v.starten?.(true); lenke(v, { von: linie.teile?.schiller?.bis - 9 || 2650, richtung: -1, seit: 1.6, tempo: 9, bis: 2415 }); for (const id of ['du', 'kaethe']) schau(id, null); },
      sattel: { ms: 1800, an() {
        const m = mitteVon('du', 'kaethe'), h = richtung('du'), zwei = (az, ho) => { const q = rund(m, h, az, { abst: 2.9, hoch: -.12, hoehe: ho, zwei: true }); schnitt(fahre([q.x, q.y, q.z], [m.x, m.y - .1, m.z], [misch(q.x, m.x, .1), q.y, misch(q.z, m.z, .1)], [m.x, m.y - .08, m.z], 6), q.fov, { hand: .8, scharf: { auf: () => mitteVon('du', 'kaethe'), r: 40, weich: 2.2 } }); }; zwei([.75, -.75, 1, -1, .5, -.5], 1.35);
        return { zeile(z) { if (z.wer === 'kaethe') { nah('kaethe', { az: .6, hoehe: .62, abst: 1.5 }); mensch('kaethe')?.face?.('froh', 5); } else if (/hundert/.test(z.text)) { schau('du', 'kaethe'); zwei([-.7, .7, -1, 1], 1.1); mensch('du')?.face?.('staunen', 3); } }, aus() { schau('du', null); } };
      } },
      weg: { ms: 3000, an() {
        const v = wagen(), b = v?.pos ?? player.pos, h = v?.heading ?? player.heading, fx = -sin(h), fz = -cos(h), x0 = b.x - fx * 5.5 - fz * 1.4, z0 = b.z - fz * 5.5 + fx * 1.4, y0 = s.y(x0, z0); if (lenker) { lenker.gas = true; } ton('horn', { vol: .2 }); const c = V();
        schnitt((t, dt) => { const e = sanft((t - 1.2) / 15); P.set(x0 - fx * e * 9, y0 + 1.5 + e * 24, z0 - fz * e * 9); o3.set(b.x + fx * misch(2, 40, e), b.y + misch(.9, 2, e), b.z + fz * misch(2, 40, e)); if (t) c.lerp(o3, zu(dt, 3)); else c.copy(o3); L.copy(c); fov = misch(44, 50, e); }, 44, { hand: .5 }); return {};
      } },
      ende(fertig) { for (const id of ['du', 'kaethe']) schau(id, null); if (!fertig && lenker && !lenker.gas && !s.auto) { this.weg.an(); nimm(0); } }, // übersprungen: Das Zeugnis liegt trotzdem über der Abfahrt
    },
  };
  let klopfT = 0, klopfN = -1; const klopfen = (dt) => { klopfT += dt; const p = klopfT % 1.7, n = p < .72 ? (klopfT / 1.7 | 0) * 3 + min(2, p / .25 | 0) : klopfN; if (n !== klopfN) { klopfN = n; const [x, z] = TOR(33.7, 2); ton('knock', { pos: { x, y: 8.6, z }, vol: .7 }); } };
  const dreh24 = (d) => (d % 24 + 24) % 24, verfolger = () => ['bolle', 'kranz', ...Object.keys(O.wer ?? {}).filter((k) => /^(sani|rettung)/.test(k))].filter((id) => figur(id));

  // ------------------------------------------------------------------ Ablauf eines Films
  const melde = (o) => { try { bus.emit('mission:film', o); } catch { /* egal */ } };
  /** Bühne frei fürs Spiel: Balken, Sperre, Kamera. sek: Rückweg im Bogen, 0 = Schnitt */
  const beende = (sek) => {
    const f = F; F = null; C.film = null; if (!f) return; f.aus = true; f.wecke(); raeumeBuehne(); schaerfe(null); fovPlus = 0; if (!s.tot) { s.karten.balken(false); } if (sperre) { sperre = false; player.unlock?.('mission-film'); } tippWeg();
    ruht = null; if (sek && !s.tot) heim(sek); else zurueckgeben(0); if (lenker && !lenker.frei) losgelassen();
  };
  let getippt = false; const tippt = (e) => { if (F && e.pointerType === 'touch') getippt = true; }; addEventListener('pointerdown', tippt); const tippWeg = () => { getippt = false; };
  const weiterGedrueckt = () => { const t = getippt; getippt = false; return t || ['jump', 'talk', 'enter', 'fire'].some((a) => input.pressed(a)); };

  C.zeige = (name, o = {}) => {
    const def = FILME[name]; if (!def || tot) return Promise.resolve('fertig'); const war = F; if (war) { war.aus = true; war.wecke(); F = null; } lupe?.(); gleit = null; O = { ...o, wer: o.wer ?? {}, ding: o.ding ?? {} };
    const zeilen = o.zeilen ?? [], plan = def.folge.map((n) => ({ n, z: [] })); let i = 0; for (const z of zeilen) { let k = i; while (k < plan.length && plan[k].n !== z.bei) k++; if (k < plan.length) i = k; plan[i].z.push(z); }
    /** Griffe, die eigentlich zu einer Zeile gehören (Aufsitzen), schon vor dem Schnitt erledigen, damit im Bild niemand rutscht */
    O.vorweg = (bei) => { for (const z of zeilen) if (z.bei === bei && z.tun && !z.getan) { z.getan = true; try { z.tun(s); } catch (e) { console.error('[kino] tun', e); } } };
    const f = F = { name, aus: false, warten: [], wecke() { for (const w of this.warten.splice(0)) w.ok(); }, weiter: false, zeile: false, griff: null, takt: 0 };
    return s.pending((ok) => {
      C.film = name; if (!sperre) { sperre = true; player.lock?.('mission-film'); } if (!player.vehicle) player.vel?.set?.(0, 0, 0); s.karten.balken(true, 1, true); melde({ name, was: 'anfang' }); if (def.musik && !s.auto) musik(def.musik);
      const bis = (fn) => new Promise((r) => { if (f.aus) return r(); f.warten.push({ fn, ok: r }); }), sag = async (z) => { if (z.wer == null || !z.text) return; f.zeile = true; geste(z); try { await (o.sag ? o.sag({ rang: 1, ...z }) : s.say(z.wer, z.text)); } finally { f.zeile = false; } };
      const uhr_ = s.tick((dt) => {
        if (F !== f) return; f.takt++; if (f.haelt) return void f.griff?.tick?.(dt); f.seit = (f.seit ?? 0) + dt; if (!f.skip && (input.pressed('pause') || f.seit > .8 && input.pressed('cancel') /* kleiner Controller: B ist auch die Bremse, wer am Ziel tippend bremst, will den Film sehen */)) { input.eat('pause'); input.eat('cancel'); f.skip = true; void ueberspringe(); return; }
        try { f.griff?.tick?.(dt); } catch (e) { console.error('[kino]', name, e); f.griff.tick = null; } if (O.duGeht) duLaeuft(dt); if (!f.zeile && zeit > .3 && weiterGedrueckt()) { for (const a of ['jump', 'talk', 'enter', 'fire']) input.eat(a); f.weiter = true; } else getippt = false;
        for (const w of [...f.warten]) if (w.fn(zeit)) { f.warten.splice(f.warten.indexOf(w), 1); w.ok(); }
      });
      const schluss = (ausgang) => { f.zu = true; melde({ name, was: 'ende', ausgang }); if (F !== f) return ok(ausgang); if (def.haelt && !s.auto) { f.griff = ausgang === 'fertig' ? f.griff : null; f.haelt = true; wache(f, def.haelt); } else beende(ausgang === 'fertig' && def.heim && !s.auto ? def.heim : 0); ok(ausgang); };
      const ueberspringe = async () => { if (f.vorbei) return; f.vorbei = true; const dunkel = !s.auto && !s.tot; if (dunkel) { f.blende = true; await Promise.race([ctx.ui.fade?.(true, 170) ?? 0, new Promise((r) => setTimeout(r, 260))]); } if (F !== f || s.tot) return; f.aus = true; f.wecke(); try { f.griff?.aus?.(); def.ende?.(false); } catch (e) { console.error('[kino] Endstand', name, e); } if (def.schlussbild && dunkel) try { f.griff = def[plan.at(-1).n].an(O) ?? {}; nimm(0); } catch (e) { console.error('[kino] Schlussbild', name, e); } O.duGeht = null; for (const z of zeilen) if (z.tun && !z.getan) { z.getan = true; try { z.tun(s); } catch (e) { console.error('[kino] tun', e); } } schluss('uebersprungen'); if (dunkel) { f.blende = false; void ctx.ui.fade?.(false, 200); } };
      f.ueberspringe = ueberspringe; if (s.auto) { queueMicrotask(() => { if (F === f && !f.vorbei) { try { def.vor?.(); } catch (e) { console.error('[kino]', e); } void ueberspringe(); } }); return [uhr_]; }
      const spiele = async () => {
        for (const q of s.figuren.values()) aufrecht(q); try { def.vor?.(); } catch (e) { console.error('[kino] vor', name, e); } if (def.setzt) { const n0 = f.takt; await bis(() => f.takt > n0 + 3); if (f.aus || f.vorbei) return; } // versetzte Fahrer sitzen erst nach ein paar Bildern richtig
        for (const e of plan) {
          if (f.aus || f.vorbei) return; const E = def[e.n]; if (E.nurMitText && !e.z.length) continue; f.weiter = false; melde({ name, was: 'bild', bild: e.n }); let t0 = uhr; try { f.griff = E.an(O) ?? {}; } catch (x) { console.error('[kino]', name, e.n, x); f.griff = {}; if (!lage) schnitt(fahre([P.x, P.y, P.z], [L.x, L.y, L.z]), 45); } nimm(0); f.bild = e.n; const g = f.griff; t0 = uhr;
          let j = 0; for (const z of e.z) { try { const w = g.zeile?.(z, j++, bis); if (w?.then) await w; if (f.aus || f.vorbei) return; } catch (x) { console.error('[kino] Zeile', name, e.n, x); } const schon = z.getan; if (z.tun) z.getan = true; if (!g.stumm) await sag(schon ? { ...z, tun: undefined } : z).catch(still); else if (z.tun && !schon) z.tun(s); if (f.aus || f.vorbei) return; f.weiter = false; }
          if (!e.z.length || g.stumm) f.weiter = false; const ms = (E.ms ?? 1500) / 1000; await bis(() => uhr - t0 >= ms || f.weiter); if (f.aus || f.vorbei) return; if (g.nach) { await g.nach((fn) => bis((t) => fn(t) || f.weiter)); if (f.aus || f.vorbei) return; } if (e !== plan.at(-1) || !def.haelt) g.aus?.();
        }
        f.vorbei = true; O.duGeht = null; try { def.haelt || def.ende?.(true); } catch (e) { console.error('[kino] Ende', name, e); } f.beiEnde = def.haelt ? () => { try { f.griff?.aus?.(); def.ende?.(true); } catch (e) { console.error('[kino] Ende', name, e); } } : null; schluss('fertig');
      };
      void spiele(); return [() => { if (f.haelt) { f.uhr = uhr_; return; } uhr_(); if (f.zu) return; f.vorbei = true; if (f.blende) void ctx.ui.fade?.(false, 200); if (F === f) beende(0); }];
    }, () => f.ueberspringe?.());
  };
  /** Schlussbild halten: bis zum nächsten Film, bis das Zeugnis zugeht oder die Zeit um ist */
  const wache = (f, sek) => { let t = 0, zu_ = 0, offen = false; const w = s.tick((dt) => { t += dt; if (F !== f) return w(); if (ctx.ui.isOpen?.()) { offen = true; zu_ = 0; t = min(t, sek - 5); } else if (f.name === 'abfahrt' && (offen && (zu_ += dt) > 1 || t > 25)) { w(); f.beiEnde?.(); f.uhr?.(); return beende(0); } if (t > sek) { w(); f.beiEnde?.(); f.uhr?.(); beende(0); } }); };
  /** Der Spieler läuft im Film ein paar Schritte (er ist gesperrt, also von Hand) */
  const duLaeuft = (dt) => { const [x, z] = O.duGeht, p = player.pos, dx = x - p.x, dz = z - p.z, d = hypot(dx, dz), v = 3.4; if (d < .12) { O.duGeht = null; player.person?.setSpeed?.(0); return; } const l = min(d, v * dt); p.x += dx / d * l; p.z += dz / d * l; p.y = s.y(p.x, p.z); player.last?.copy?.(p); player.heading = atan2(-dx, -dz); player.object3d.position.copy(p); player.object3d.rotation.y = player.heading; if (player.person && abs((player.person.v ?? 0) - v) > .1) player.person.setSpeed?.(v); };

  // ------------------------------------------------------------------ Schluss
  C.aus = () => { const f = F; lupe?.(); if (f) { f.vorbei = true; if (f.haelt) { f.beiEnde?.(); f.uhr?.(); } beende(0); } if (gleit?.art === 'heim' && !tot) return; if (gleit || fuehrt()) zurueckgeben(0); losgelassen(); }; // der Rückweg hinter den Spieler läuft zu Ende, er ist ja schon unterwegs
  const versetzt = bus.on('player:teleport', () => { if (gleit && !C.film) zurueckgeben(0); });
  C.weg = () => { if (tot) return; tot = true; C.aus(); versetzt?.(); removeEventListener('pointerdown', tippt); klar(); time.scale = 1; fovPlus = 0; cam.setFov?.(null); raeumeBuehne(); kram?.dispose(); for (const m of Object.values(vorrat)) { m.removeFromParent(); m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); } buehne.removeFromParent(); tiefe.remove(); if (sperre) { sperre = false; player.unlock?.('mission-film'); } };
  /** nur für Proben: Zustand von innen */
  C._ = { P, L, FILME, zerlege, spielbild, get gleit() { return gleit; }, get lenker() { return lenker; } };
  s.merke(() => C.weg()); C.bereit = (async () => { // Blätter und Kram vorab malen und übersetzen, sonst fehlen sie im ersten Bild ihrer Einstellung
    await new Promise((r) => setTimeout(r)); if (tot) return C; const g = new T.Group(); g.add(einladung(), KRAM.tasche()); await new Promise((r) => setTimeout(r)); g.add(spickzettel()); try { ctx.programme?.vorrat?.(g); for (const n in vorrat) ctx.renderer.initTexture?.(vorrat[n].material.map); } catch { /* dann eben beim ersten Bild */ } return C;
  })(); return C;
}
