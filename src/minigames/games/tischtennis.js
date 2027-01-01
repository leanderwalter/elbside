// Tischtennis an der Betonplatte auf dem Pausenhof des Melanchthon-Gymnasiums (Platte und Korbplatz stehen dort wirklich, OSM). Erst Duell bis 7 gegen vier Gegner, dann Rundlauf.
// Worum geht es: Ring trifft Ball = Schlag. Entscheidung je Sekunde: Topspin (schnell, für beide), Slice (bremst, bleibt flach) oder Schmettern (nur hohe Bälle), dazu links/rechts.
// Spannung: jeder Schlag macht den Ball schneller, im Rundlauf fliegt je Fehler ein Kind raus und wirft seinen Ranzen auf die Laufbahn. Fehler des Spielers: Schmettern bei flachem Ball, zu spät am anderen Ende.
// Witz: Martin, Stadtführer im Luthergewand, spielt in der Mittagspause mit; der Sportlehrer erzählt vom Opa (BSG Chemie Piesteritz, DDR-Meister im Tischtennis 1950). Gold: alle vier geschlagen und den Rundlauf mit Leben übrig gewonnen.
// Regeln und Gegner: lib/tischtennis-kern.js, Ball: -physik.js, Figuren: -figur.js, Kulisse: -bau.js
import { Kern, GEGNER, bahn, LEN, HL, HW, TY } from '../lib/tischtennis-kern.js';
import { bau, effekte } from '../lib/tischtennis-bau.js';
import { Figur, anmelden } from '../lib/tischtennis-figur.js';
const ORT = { x: 406.8, z: -91.4, h: -.556 }, SH = Math.sin(ORT.h), CH = Math.cos(ORT.h), welt = (x, z) => [ORT.x + x * CH + z * SH, ORT.z - x * SH + z * CH];
const { min, max, abs, sin, cos, hypot, sign, PI } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, pick = (l) => l[Math.random() * l.length | 0];

const AUSSEHEN = {
  ole: { outfit: 'kind', seed: 5, age: 10, height: 1.44, female: false, color: '#d98a3d', hat: { k: 'cap', c: '#3f6fa8' }, bag: false }, frieda: { outfit: 'alltag', seed: 31, age: 15, height: 1.63, female: true, hair: 'zopf', color: '#6f9a5b', hat: false },
  notnagel: { outfit: 'sport', seed: 48, age: 56, height: 1.78, female: false, fat: .75, hair: 'kranz', beard: 'schnauz', color: '#3f5f9c', hat: { k: 'band', c: '#e9e4d6' } }, martin: { outfit: 'luther', seed: 1517, height: 1.74 },
  emil: { outfit: 'kind', seed: 12, age: 9, height: 1.38, female: false, color: '#c8483b' }, mia: { outfit: 'kind', seed: 9, age: 10, height: 1.42, female: true, hair: 'zoepfe', color: '#e0b84e' }, kalle: { outfit: 'kind', seed: 77, age: 12, height: 1.55, female: false, fat: .35, color: '#3f7f78' }, jule: { outfit: 'kind', seed: 23, age: 13, height: 1.58, female: true, hair: 'bob', color: '#8d5f8c' },
};
const SPRUCH = {
  da: { ole: ['Fang du an. Hilft dir eh nicht.', 'Du hast Aufschlag. Ich hab Talent.'], frieda: ['Schnittiger als Frieda ist keiner.', 'Achtung, der dreht sich.'], notnagel: ['Mein Opa sagt, er war 1950 DDR-Meister. Mit Chemie Piesteritz!', 'So, Hefte raus. Klassenarbeit.'], martin: ['Meine Führung geht erst um elf weiter.', 'Hier steh ich. Schlag auf.'] },
  hin: { ole: ['Das war der Wind!', 'Die Kelle ist schuld.', 'Ich war noch gar nicht bereit!'], frieda: ['Na gut. Der war schön.', 'Falsch gelesen.', 'Mist, zu hoch.'], notnagel: ['Kreislauf … gleich …', 'Der zählt nur in Geo.', 'Das gibt einen Eintrag!'], martin: ['Das nagel ich an die Tür!', 'Der Talar! Der Talar!', 'Steht so nicht im Stadtplan.'] },
  her: { ole: ['Ha! Fünfte Klasse!', 'Anfängerfehler!'], frieda: ['Schnitt.', 'Den liest keiner.'], notnagel: ['Knie beugen!', 'Opa wäre stolz.'], martin: ['Widerrufen? Ich? Nie.', 'Rückhand kann ich auch auf Latein.'] },
  finte: { ole: ['Häh?', 'Das war doch eben anders!'], frieda: ['Das ist MEIN Trick!', 'Reingelegt. Ich!'], notnagel: ['Falscher Fuß!', 'Wer hat dir das beigebracht? Ich nicht.'], martin: ['Das stand anders im Manuskript.', 'Hui! Moment, andere Seite!'] },
  gelesen: { frieda: ['Den kenn ich auswendig.', 'Schon wieder der?'], notnagel: ['Wiederholung ist die Mutter der Langeweile.', 'Den hatten wir schon.'], martin: ['Den hab ich schon übersetzt.', 'Dreimal derselbe Satz. Streich ich.'] },
  trödel: { ole: ['Schläfst du?', 'Der Ball ist rund. Und weiter?'], frieda: ['Heute noch?'], notnagel: ['Die Pause hat zwanzig Minuten!'], martin: ['Meine Gruppe wartet. Und die hat Hunger.'] },
  raus: ['Mein Schuh war offen!', 'Der war Kante!', 'Ich hab eh Mathe.', 'Unfair! Noch mal!', 'Da, stolper doch!', 'Ich hol mir ’ne Milch.'], martinRaus: 'Das Gewand! Ich verlange ein Konzil.', sieg: ['Da geht ja was!', 'Noch mal! Noch mal!', 'Hausaufgaben für alle. Du nicht.'],
};
const FARBE = { top: '#ff8a3c', slice: '#58b4ff', smash: '#ffd23e' }, NAME = { top: 'Topspin', slice: 'Slice', smash: 'Schmettern' };

const TON = { // eigene Klänge, Rezept im Format von audio/fx.js
  tt_kelle: { v: 4, db: -11, var: .04, render: (k) => { const o = k.buf(.12); k.add(o, k.modes(.12, [[760, 1, .05], [1640, .45, .022], [310, .5, .05]], { detune: .05 })); k.add(o, k.hit(.02, 'bp', 2400, .8, .0004, .008), 0, .8); return o; } },
  tt_platte: { v: 4, db: -12, var: .03, render: (k) => { const o = k.buf(.1); k.add(o, k.modes(.1, [[1420, 1, .035], [3050, .5, .014], [520, .35, .04]], { detune: .04 })); k.add(o, k.hit(.012, 'hp', 3200, .7, .0003, .005), 0, .6); return o; } },
  tt_netz: { v: 2, db: -13, render: (k) => { const o = k.buf(.5); k.add(o, k.modes(.5, [[640, 1, .22], [1170, .7, .3], [2210, .4, .2], [3340, .2, .12]], { detune: .03 })); k.add(o, k.hit(.05, 'bp', 900, .7, .0006, .03), 0, 1); return o; } },
  tt_perfekt: { v: 1, db: -19, render: (k) => { const o = k.buf(.5); k.add(o, k.modes(.5, [[1568, .7, .3], [2349, .6, .34], [3136, .3, .2]])); return o; } },
  tt_schmetter: { v: 2, db: -8, render: (k) => { const o = k.buf(.35); k.add(o, k.modes(.2, [[540, 1, .07], [1180, .6, .03], [180, .9, .12]], { detune: .04 })); k.add(o, k.hit(.12, 'bp', 1500, .6, .0005, .05), 0, 1.4); return o; } },
  tt_boden: { v: 3, db: -21, var: .05, render: (k) => { const o = k.buf(.08); k.add(o, k.modes(.08, [[980, 1, .03], [2100, .3, .012]], { detune: .06 })); return o; } },
};

const CSS = `<style>
.tt{font-family:var(--schrift-text,"Avenir Next","Helvetica Neue",sans-serif);color:#f7f0df}.tt *{box-sizing:border-box}
.tt-tasten{position:absolute;left:50%;bottom:max(18px,2.6vh);transform:translateX(-50%);display:flex;gap:10px}
.tt-t{pointer-events:auto;cursor:pointer;display:flex;align-items:center;gap:9px;padding:7px 14px 7px 8px;border-radius:8px;background:rgb(12 34 33/.8);box-shadow:inset 0 0 0 1.5px rgb(243 234 214/.2),0 3px 10px rgb(0 0 0/.3);font-weight:700;font-size:15px;transition:transform .08s,background .12s,box-shadow .12s;user-select:none;touch-action:none}
.tt-t kbd{font:700 12.5px var(--schrift-text,sans-serif);background:#f3ead6;color:#14110f;border-radius:5px;padding:4px 8px;border-bottom:2.5px solid #b9a98a;min-width:26px;text-align:center}
.tt-t i{width:9px;height:9px;border-radius:9px;background:var(--c)}.tt-t.an{transform:translateY(3px) scale(.97);background:var(--c);color:#14110f}
.tt-t.ruf{background:#d9a441;color:#14110f;box-shadow:0 0 0 3px #ffd23e,0 0 22px #ffd23e;animation:ttp .34s infinite alternate}@keyframes ttp{to{transform:translateY(-5px)}}
.tt-t.wechsel{box-shadow:0 0 0 2.5px var(--c),0 0 18px var(--c)}
.tt-ruf{position:absolute;left:50%;bottom:calc(max(18px,2.6vh) + 58px);transform:translateX(-50%);text-align:center;font-family:var(--schrift-plakat,"Avenir Next Condensed",sans-serif);font-weight:800;line-height:1;text-shadow:0 3px 0 rgb(0 0 0/.35),0 0 18px rgb(0 0 0/.35);white-space:nowrap}
.tt-ruf b{display:block;font-size:clamp(28px,5vh,54px);letter-spacing:.01em}.tt-ruf span{display:block;font:600 16px var(--schrift-text,sans-serif);margin-top:7px;opacity:.95}
.tt-ruf.jetzt b{color:#ffe27a;font-size:clamp(38px,7.4vh,78px)}.tt-ruf.lauf b{color:#ffb27a}
.tt-f{position:absolute;left:0;top:0;font-family:var(--schrift-plakat,"Avenir Next Condensed",sans-serif);font-weight:800;font-size:26px;white-space:nowrap;text-shadow:0 2px 0 rgb(0 0 0/.45),0 0 10px rgb(0 0 0/.4);will-change:transform,opacity}
.tt-blitz{position:absolute;inset:0;background:radial-gradient(ellipse at center,transparent 45%,var(--b,#ffd23e) 140%);opacity:0}
@media (max-width:700px){.tt-t{padding:12px 13px;font-size:14px}.tt-t kbd{display:none}}
.em-finger .tt-ruf{bottom:10px}.em-finger .tt-ruf b{font-size:clamp(22px,6.4vh,34px)}.em-finger .tt-ruf.jetzt b{font-size:clamp(28px,8vh,44px)}.em-finger .tt-ruf span{font-size:13px;margin-top:3px}
</style>`;

export default {
  id: 'tischtennis', cat: 'sport', wette: true, name: { de: 'Große Pause' }, desc: { de: 'Tischtennis an der Betonplatte: erst das Duell bis 7, dann Rundlauf mit der halben Schule. Die Pause ist kurz, der Ranzenweg ist lang.' },
  how: [{ keys: 'Leertaste', de: 'Topspin. Schlag, wenn der Ring den Ball berührt' }, { keys: 'E', de: 'Slice: flach und gemein. Drei gleiche Schläge, dann wechseln: Finte!' }, { keys: 'F', de: 'Schmettern, aber nur bei hohen Bällen (goldener Ring)' }, { keys: 'A / D', de: 'Zielen. Im Rundlauf rechts halten: um die Platte rennen' }, { keys: 'Leertaste', de: 'Im Rundlauf unterwegs: über Ranzen springen' }],
  place: { x: +welt(0, 3.4)[0].toFixed(1), z: +welt(0, 3.4)[1].toFixed(1), heading: ORT.h }, radius: 3, hour: 10, weather: 'clear', countdown: true,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [700, 2850, 3900] },

  async load(g) {
    const { THREE, ctx } = g, S = g.s = {}; let y0 = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const [x, z] = welt(i * 4.2, j * 5.1); y0 = max(y0, g.world.height(x, z)); }
    const T = S.T = new THREE.Group(); T.position.set(ORT.x, y0 + .07, ORT.z); T.rotation.y = ORT.h; g.add(T); T.updateMatrixWorld(true); S.B = bau(g, T); S.fx = effekte(g, T, S.B.weg);
    if (ctx.edition?.winter) { const frei = ctx.innen?.add?.({ x: ORT.x, z: ORT.z, w: S.B.BW + 1.1, d: S.B.BL + 1.1, rot: ORT.h, y0: y0 - .8, y1: y0 + 5, offen: true }); if (typeof frei === 'function') g.off.push(frei); T.add(S.B.haufen()); } // geräumt: weißer Ball auf weißer Platte wäre unfair
    g.collider({ type: 'box', x: ORT.x, z: ORT.z, w: 2 * HW, d: 2 * HL, rot: ORT.h, y0: y0 - 1, y1: y0 + TY, kind: 'platte' }); ctx.player.setVisible?.(false); for (const [n, r] of Object.entries(TON)) ctx.audio.register?.(n, r);
    let G = null; try { const [a, r] = await Promise.all([import('../../life/people-anim.js'), import('../../life/people-rig.js')]); if (ctx.people.ANIMS) G = anmelden(a, r); } catch { /* Notfall-Figuren */ }
    const k = S.k = new Kern({ rnd: () => Math.random() }); S.fig = k.figs.map((f) => new Figur(g, T, f, f === k.me ? { ...(ctx.player.look ?? { seed: 1, outfit: 'alltag' }), bag: false } : AUSSEHEN[f.id], S.B.kelle(f === k.me ? '#c22f2a' : pick(['#c22f2a', '#2a62b8', '#3a8a4a'])), G)); S.nach = new Map(S.fig.map((f) => [f.f, f])); S.du = S.fig[0];
    S.az = 0; S.kp = new THREE.Vector3(0, 2.4, 5); S.kl = new THREE.Vector3(0, .8, -.4); S.v = new THREE.Vector3(); S.v2 = new THREE.Vector3(); S.q = new THREE.Quaternion(); S.fl = []; S.zeit = 0; S.stop = 0; S.slow = 0; S.hinweis = 3; S.hud = {}; S.vor = 0;
    const h = S.html = g.html(`${CSS}<div class="tt"><div class="tt-blitz"></div><div class="tt-ruf"></div><div class="tt-tasten">${['top', 'slice', 'smash'].map((a) => `<div class="tt-t" data-a="${a}" style="--c:${FARBE[a]}"><kbd></kbd><i></i>${NAME[a]}</div>`).join('')}</div></div>`); S.ruf = h.querySelector('.tt-ruf'); S.blitz = h.querySelector('.tt-blitz'); S.tasten = Object.fromEntries([...h.querySelectorAll('.tt-t')].map((e) => [e.dataset.a, e])); S.klick = []; for (const [a, e] of Object.entries(S.tasten)) g.listen(e, 'pointerdown', (ev) => { ev.preventDefault(); S.klick.push(a); }); S.wurzel = h.querySelector('.tt'); h.style.visibility = 'hidden';
    this.beschriften(g); for (const f of S.fig) f.update(0, k, null); g.camera((c, dt) => this.kamera(g, c, dt)); k.ev.length = 0; S.gegner0 = true;
  },
  start(g) { const S = g.s; S.html.style.visibility = ''; g.ctx.audio.music('race'); g.ctx.audio.heat?.(.35); g.sound('bell', { vol: .5, pos: S.T.position }); S.start = true; const k = S.k; this.sag(g, k.opp[0], pick(SPRUCH.da.ole)); this.anzeige(g); },
  stop(g) { const S = g.s; g.ctx.audio.music(null); g.ctx.player.setVisible?.(true); g.ctx.cam.setFov?.(null); for (const f of S.fig ?? []) f.bat?.traverse((o) => o.geometry?.dispose()); for (const x of S.B?.weg ?? []) x.dispose?.(); },

  beschriften(g) { const S = g.s, pad = g.input.lastDevice === 'gamepad' && g.input.stand + 1, N = (i, n) => g.input.padName?.(i) ?? n, L = pad ? { top: N(0, 'A'), slice: N(2, 'X'), smash: N(3, 'Y') } : { top: 'Leertaste', slice: 'E', smash: 'F' }; if (S.pad === pad) return; S.pad = pad; for (const [a, e] of Object.entries(S.tasten)) e.firstElementChild.textContent = L[a]; },
  sag(g, f, s, sec) { if (s) g.s.nach.get(f)?.p.say?.(s, sec ?? 2.4); },

  // --- Bild je Bild ---
  update(g, dt) {
    const S = g.s, k = S.k, I = g.input; S.zeit += dt; this.beschriften(g); const typ = I.keysTyped ?? [], art = S.klick.splice(0); let sprung = false;
    const an = { top: I.pressed('jump') || I.pressed('fire') || typ.includes('KeyJ'), slice: I.pressed('talk') || I.pressed('aim') || typ.includes('KeyK'), smash: I.pressed('use') || typ.includes('KeyL') }; for (const a of ['smash', 'slice', 'top']) if (an[a]) { art.push(a); I.eat(a === 'top' ? 'jump' : a === 'slice' ? 'talk' : 'use'); }
    for (const a of art) { const e = S.tasten[a]; e.classList.add('an'); clearTimeout(e.t0); e.t0 = setTimeout(() => e.classList.remove('an'), 130); }
    if (k.phase === 'rundlauf' && !k.dran && !(k.sub === 'aufschlag' && k.server === k.me && k.me.hier) && art.length) { sprung = art.includes('top'); art.length = 0; }
    let x = I.axis('x'), y = I.axis('y'); const inp = { x, y, art: art.slice(0, 1), jump: sprung, wx: 0, wz: 0 };
    if (k.phase === 'rundlauf') { const a = S.az, c = cos(a), s = sin(a); inp.wx = c * x - s * y; inp.wz = -s * x - c * y; if (abs(x) > .3 && abs(y) < .3) { const m = k.me, o = S.o ??= {}; let b = 0, bd = 99; for (let q = 0; q < LEN; q += .15) { bahn(q, .1, o); const d = hypot(o.x - m.x, o.z - m.z); if (d < bd) { bd = d; b = q; } } bahn(b + sign(x) * .75, clamp(bd - .3, .1, .6), o); const dx = o.x - m.x, dz = o.z - m.z, l = hypot(dx, dz) || 1; inp.wx = dx / l * abs(x); inp.wz = dz / l * abs(x); } }
    let f = 1; if (S.stop > 0) { S.stop -= dt; f = .04; } else if (S.slow > 0) { S.slow -= dt; f = .32; } const d = dt * f; let r = d; while (r > 1e-6) { const h = min(1 / 60, r); k.update(h, inp); inp.art = []; inp.jump = false; r -= h; }
    for (const e of k.ev.splice(0)) this.ereignis(g, e); const rest = k.sub === 'spiel' && k.ball.c && !k.ball.tot ? k.rest : null; for (const q of S.fig) q.update(d, k, q.f === k.ball.to ? rest : null);
    this.zeichen(g, dt, d, rest); this.texte(g, dt); if (k.fertig && !S.aus) { S.aus = true; this.ende(g); }
  },
  ende(g) { const k = g.s.k, n = k.score, d = `Duell ${n[0]}:${n[1]}`; const t = k.win ? k.duell ? `${d}, Rundlauf gewonnen. Herr Notnagel trägt eine Eins ein, in Geo.` : `${d}, dafür den Rundlauf gewonnen. Frieda will Revanche.` : `${d}, im Rundlauf Platz ${k.rang} von 7. ${k.rang <= 3 ? 'Der Schulhof nickt anerkennend.' : 'Die Milch schmeckt trotzdem.'}`; g.finish(k.points, { text: { de: t }, won: k.win }); },

  ereignis(g, e) {
    const S = g.s, k = S.k, F = S.fx, T = S.T, pos = (x, y, z) => { S.v.set(x, y, z); return T.localToWorld(S.v); }, ton = (n, x, y, z, o = {}) => g.sound(n, { pos: pos(x, y, z), ...o }), du = (f) => f === k.me, tp = .9 + k.tempo * .18;
    switch (e.t) {
      case 'wurf': ton('whoosh', e.f.x, 1, e.f.z, { vol: .15, rate: 1.6 }); break;
      case 'schlag': { const sm = e.art === 'smash', c = FARBE[e.art]; F.leer(); ton(sm ? 'tt_schmetter' : 'tt_kelle', e.x, e.y, e.z, { vol: sm ? 1 : .85, rate: sm ? 1 : tp * (e.art === 'slice' ? .86 : 1) }); if (e.art === 'slice') ton('whoosh', e.x, e.y, e.z, { vol: .22, rate: 1.5 }); F.funken(e.x, e.y, e.z, sm ? 22 : 5, [c, '#ffffff'], { v: sm ? 3.4 : 1.4, up: .4, t: sm ? .5 : .3, s: sm ? .026 : .014 }); if (sm) { g.ctx.cam.shake?.(du(e.f) ? .28 : .2); if (du(e.f)) { S.stop = .05; this.blitz(S, '#ffd23e', .5); } } this.zählen(g, e); break; }
      case 'güte': { const p = [e.x, e.y + .22, e.z]; S.hinweis = max(0, S.hinweis - (e.q > 1 ? 1 : 0)); if (e.q === 3) { this.wort(g, e.serie > 1 ? `PERFEKT ×${e.serie}` : 'PERFEKT!', p, '#ffe27a', 30 + min(6, e.serie) * 3); g.sound('tt_perfekt', { vol: .55, rate: 1 + min(12, k.rally) * .03 }); F.funken(e.x, e.y, e.z, 12, ['#fff4c0', '#ffe27a'], { v: 2.2, t: .4, s: .016 }); } else if (e.q === 2) this.wort(g, e.gestreckt ? 'gestreckt' : 'Gut', p, '#cfeec0', 22); else if (e.hast) this.wort(g, 'verhackt', p, '#ffb08a', 26); else this.wort(g, e.d < 0 ? 'zu früh' : 'zu spät', p, e.d < 0 ? '#9fd3ff' : '#ffb08a', 24); if (e.art === 'smash' && !e.hoch) this.wort(g, 'zu flach!', [p[0], p[1] + .16, p[2]], '#ff9a8a', 26); break; }
      case 'tisch': case 'kante': if (e.v < .35) break; ton('tt_platte', e.x, TY, e.z, { vol: min(1, .35 + e.v * .16), rate: tp }); F.welle(e.x, TY + .006, e.z, e.t === 'kante' ? '#ffd23e' : FARBE[k.ball.stroke] ?? '#fff', .1 + min(.18, e.v * .04)); F.funken(e.x, TY + .02, e.z, 3, ['#d8e4da'], { v: .7, up: .7, t: .35, s: .01, b: TY + .01 }); if (e.t === 'kante' && !e.tot) this.wort(g, 'Kantenball!', [e.x, 1.1, e.z], '#ffd23e', 26); break;
      case 'boden': if (e.v > .5) ton('tt_boden', e.x, 0, e.z, { vol: min(.8, e.v * .18) }); break;
      case 'netz': ton('tt_netz', e.x, TY + .1, 0, { vol: .8 }); F.funken(e.x, TY + .12, 0, 8, ['#e8eef0', '#aeb8bc'], { v: 1.3, t: .35, s: .013 }); break;
      case 'netzroller': ton('tt_netz', e.x, TY + .15, 0, { vol: .5, rate: 1.5 }); this.wort(g, 'Netzroller!', [e.x, 1.25, 0], '#ffffff', 26); S.slow = max(S.slow, .3); break;
      case 'luft': { const m = k.me; ton('whoosh', m.x, 1.1, m.z, { vol: .35, rate: 1.25 }); if (e.hektik === 2 || e.hektik > 2 && !e.still) this.wort(g, 'Nicht hacken!', [m.x, 1.75, m.z], '#ffb08a', 28, 1.1); else if (!e.still) this.wort(g, e.früh ? 'viel zu früh' : e.weit ? 'zu weit weg!' : 'daneben', [m.x, 1.75, m.z], '#ffb08a', 24); break; }
      case 'daneben': this.wort(g, 'kommt nicht ran!', [e.f.x, 1.8, e.f.z], '#fff', 22); break;
      case 'droht': S.droht = { f: e.f, t: .8 }; if (k.ball.by === k.me && k.phase !== 'rundlauf') this.wort(g, 'Achtung!', [e.f.x, 2.0, e.f.z], '#ff8a6a', 30); break;
      case 'plus': this.wort(g, `+${e.n}`, [e.x, k.phase === 'ende' ? 1.05 : 1.9, e.z], '#ffe27a', k.phase === 'ende' ? 46 : 34, 1.2); if (e.text) this.wort(g, e.text, [e.x, 1.72, e.z], '#fff', 22, 1.2); break;
      case 'gegner': if (S.start) { const o = e.f; g.ctx.ui.banner({ de: o.name }, { de: o.pr.info }, { ms: 1500 }); this.sag(g, o, pick(SPRUCH.da[o.id])); g.sound('whistle', { vol: .3 }); g.ctx.audio.heat?.(.35 + e.i * .18); } break;
      case 'finte': S.finteN = (S.finteN ?? 0) + 1; this.wort(g, 'FINTE! +40', [e.f.x, 1.95, e.f.z], '#9ff0c0', 34, 1.1); g.sound('sparkle', { vol: .45, rate: 1.2 }); if (Math.random() < .6) this.sag(g, e.f, pick(SPRUCH.finte[e.f.id] ?? SPRUCH.finte.ole), 1.6); break;
      case 'gelesen': if (e.n === 4 || e.n % 3 === 0) { this.wort(g, `${e.f.name} ahnt es schon`, [e.f.x, 1.95, e.f.z], '#ff9a8a', 24, 1.1); if (e.n === 4) this.sag(g, e.f, pick(SPRUCH.gelesen[e.f.id] ?? ['Den kenn ich.']), 1.8); } break;
      case 'vorklingel': g.sound('bell', { vol: .6, pos: T.position }); g.ctx.ui.banner({ de: 'Es klingelt vor!' }, { de: 'Jeder Ballwechsel bringt ab jetzt doppelt Punkte' }, { ms: 1700 }); g.ctx.audio.heat?.(.9); this.stimmung(g, 'clap', 1.6); break;
      case 'trödel': this.sag(g, e.f, pick(SPRUCH.trödel[e.f.id]), 2.2); break;
      case 'punkt': this.punkt(g, e); break;
      case 'leben': this.wort(g, e.n > 0 ? 'Leben weg!' : 'Raus!', [k.me.x, 2, k.me.z], '#ff9a8a', 36, 1.4); this.blitz(S, '#d2452f', .8); g.sound('fail', { vol: .45 }); g.ctx.cam.shake?.(.35); this.stimmung(g, 'idle'); break;
      case 'rest': this.wort(g, 'noch einmal!', [e.f.x, 2, e.f.z], '#fff', 26); this.sag(g, e.f, 'Glück gehabt.'); g.sound('cheer', { vol: .4 }); break;
      case 'raus': { const n = S.nach.get(e.f); this.sag(g, e.f, e.f.id === 'martin' ? SPRUCH.martinRaus : pick(SPRUCH.raus), 2.6); g.sound(e.dein ? 'cheer' : 'laugh', { vol: .55 }); if (e.dein) { S.slow = max(S.slow, .35); this.blitz(S, '#ffd23e', .5); } if (e.bag) { ton('whoosh', e.f.x, 1, e.f.z, { vol: .5, rate: .8 }); } g.ctx.audio.heat?.(min(1, .5 + k.stat.raus * .1)); n.stimmung = 'idle'; break; }
      case 'sprung': ton('jump', k.me.x, 0, k.me.z, { vol: .4 }); break;
      case 'stolper': ton('thud', e.x, 0, e.z, { vol: .7 }); this.wort(g, pick(['Hoppla!', 'Wessen Ranzen?', 'Autsch!']), [k.me.x, 1.9, k.me.z], '#ffb08a', 28); g.ctx.cam.shake?.(.22); F.funken(e.x, .3, e.z, 14, ['#f7f3e2', '#cfe3f2', '#ffd94a'], { v: 2, up: 2, s: .03, t: .8 }); break;
      case 'phase': if (e.name === 'rundlauf') { g.ctx.ui.banner({ de: 'Rundlauf!' }, { de: e.win ? `${e.score[0]}:${e.score[1]} gewonnen. Jetzt alle: schlagen, rechts herum, wieder schlagen` : `${e.score[0]}:${e.score[1]}. Egal! Jetzt alle: schlagen, rechts herum, wieder schlagen` }, { big: true, ms: 3000 }); g.sound('whistle', { vol: .6 }); g.sound(e.win ? 'cheer' : 'crowd', { vol: .5 }); this.sag(g, k.opp[2], 'Rundlauf! Drei Leben, kein Geheule.', 3); g.ctx.audio.heat?.(.5); this.stimmung(g, 'clap', 1.6); }
        else { g.ctx.ui.banner({ de: 'Finale' }, { de: `Du gegen ${e.f.name}. Zwei Treffer, dann gehört dir der Schulhof` }, { big: true, ms: 2300 }); g.ctx.audio.music('tense'); g.ctx.audio.heat?.(1); g.sound('crowd', { vol: .5 }); this.stimmung(g, 'clap', 2); } break;
      case 'sieg': S.slow = .7; g.sound('cheer', { vol: 1 }); g.sound('bell', { vol: .6 }); this.stimmung(g, 'cheer', 9); this.sag(g, k.opp[2], SPRUCH.sieg[2], 3); this.konfetti(g); break;
      case 'ende': S.tasten.top.parentElement.style.display = 'none'; if (e.win) { g.ctx.ui.banner({ de: 'Platte erobert!' }, { de: 'Die Klingel klingelt. Keiner geht rein.' }, { ms: 1700 }); this.konfetti(g); } else { g.ctx.ui.banner({ de: `Platz ${k.rang}` }, { de: 'Raus ist raus. Die Milch ist noch kalt.' }, { ms: 1500 }); } break;
    }
    this.anzeige(g);
  },
  /** Lange Ballwechsel: Der Schulhof zählt mit, immer lauter */
  zählen(g, e) { const S = g.s, n = S.k.rally; if (S.k.phase === 'rundlauf' || n < 6 || n % 2) return; const L = S.fig.filter((f) => f.f.role === 'zuschauer' || f.f.role === 'schiri'), q = L[(n / 2) % (L.length || 1)]?.f ?? e.f; this.wort(g, `${n}!`, [q.x, 2.05, q.z], '#fff4c0', 24 + min(30, n * 1.8), .9); g.sound(n < 10 ? 'applause' : 'cheer', { vol: min(.5, .12 + n * .025), dur: .8 }); if (n === 10) this.stimmung(g, 'cheer', 2); },
  punkt(g, e) {
    const S = g.s, k = S.k, o = k.foe, sc = e.score; if (e.mine) { g.sound('applause', { vol: e.ende ? .9 : .4 }); this.stimmung(g, k.rally > 7 || e.ende ? 'cheer' : 'clap', 1.3); if (k.ball.stroke === 'smash' && k.ball.by === k.me || e.ende) S.slow = max(S.slow, e.ende ? .6 : .3); if (Math.random() < .75 || e.ende) this.sag(g, o, pick(SPRUCH.hin[o.id]), 1.9); } else { this.wort(g, { netz: 'Netz!', aus: 'Aus!', verpasst: 'Verpasst!', ass: 'Ass kassiert!' }[e.grund], [k.me.x, 1.95, k.me.z], '#ff9a8a', 32, 1); g.sound('hit', { vol: .25 }); if (Math.random() < .7) this.sag(g, o, pick(SPRUCH.her[o.id]), 1.9); if (e.ende) g.sound('fail', { vol: .4 }); }
    if (e.matchball) { const m = sc[0] === 6 && sc[1] === 6 ? 'Entscheidung!' : sc[0] === 6 ? 'Matchball für dich!' : 'Matchball gegen dich!'; g.ctx.ui.banner({ de: m }, '', { ms: 1200 }); g.ctx.audio.heat?.(1); }
  },
  stimmung(g, a, sec = 1.2) { const S = g.s; for (const f of S.fig) if (f.f.role !== 'spieler' && f.f.role !== 'rundlauf' && f.f !== S.k.me) f.stimmung = a === 'clap' && Math.random() < .25 ? 'cheer' : a; S.stimT = sec; },
  konfetti(g) { const F = g.s.fx, m = g.s.k.me; for (let i = 0; i < 5; i++) F.funken(m.x + (Math.random() - .5) * 2, 2 + Math.random(), m.z + (Math.random() - .5) * 2, 26, ['#ffd23e', '#ff7a5c', '#58b4ff', '#8fd48a', '#ffffff'], { v: 2.6, up: 2.4, g: 2.4, t: 1.9, s: .034 }); },
  blitz(S, c, a) { S.blitz.style.setProperty('--b', c); S.blitz.animate([{ opacity: a }, { opacity: 0 }], { duration: 420, easing: 'ease-out' }); },

  // --- Texte im Bild ---
  wort(g, s, p, c, gr = 26, sec = .85) { const S = g.s, e = document.createElement('div'); e.className = 'tt-f'; e.textContent = s; e.style.color = c; e.style.fontSize = gr + 'px'; S.wurzel.append(e); S.fl.push({ e, p, t: 0, sec, dy: S.fl.filter((f) => f.t < .1).length * 4 }); if (S.fl.length > 14) S.fl.shift().e.remove(); },
  texte(g, dt) {
    const S = g.s, k = S.k, cam = g.ctx.camera, W = innerWidth, H = innerHeight; for (const f of S.fl) { f.t += dt; const u = f.t / f.sec; if (u >= 1) { f.e.remove(); f.weg = true; continue; } S.v.set(...f.p); S.T.localToWorld(S.v).project(cam); const x = clamp((S.v.x * .5 + .5) * W, 70, W - 70), y = clamp((-S.v.y * .5 + .5) * H - 46 * (1 - (1 - u) ** 3) - f.dy, 60, H - 120), sc = u < .12 ? .5 + u / .12 * .7 : 1.2 - min(.2, (u - .12) * 1.4); f.e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(3)})`; f.e.style.opacity = u > .7 ? (1 - u) / .3 : 1; } S.fl = S.fl.filter((f) => !f.weg);
    if (S.stimT > 0 && (S.stimT -= dt) <= 0) for (const f of S.fig) f.stimmung = 'idle';
    let b = '', s = '', kl = ''; const pad = S.pad, fi = !!g.input.finger, stick = pad || fi, top = pad ? 'A' : 'Leertaste'; const m = k.me;
    if (k.sub === 'aufschlag' && k.server === m && k.toss < 0) { if (k.phase === 'rundlauf' && !m.hier) { b = 'LAUF!'; s = 'Du hast Angabe'; kl = 'lauf'; } else { b = k.phase === 'duell' ? 'Dein Aufschlag' : 'Deine Angabe'; s = fi ? 'Topspin oder Slice · Stick: zielen' : `${top}: Topspin · ${pad ? g.input.padName?.(2) ?? 'X' : 'E'}: Slice · ${pad ? 'Stick' : 'A/D'}: zielen`; } }
    else if (k.phase === 'rundlauf' && k.sub !== 'warten') { const n = k.bisDu(), da = sign(m.z) === m.side && abs(m.z) > HL - .25 && abs(m.x) < 1.75; if (k.dran) { b = da ? 'SCHLAG!' : 'LAUF!'; kl = da ? 'jetzt' : 'lauf'; } else if (!da) { b = n <= 1 ? 'SCHNELL!' : 'Rum da!'; s = stick ? 'Stick nach rechts' : 'D halten'; kl = 'lauf'; if (n > 1) s += ` · du bist in ${n} Schlägen dran`; } else { b = n <= 1 ? 'Gleich du!' : `Noch ${n}`; s = n <= 1 ? '' : 'Durchatmen'; } }
    else if (k.dran && S.hinweis > 0 && k.phase === 'duell') { b = k.ball.c.high > .33 ? 'Hoher Ball!' : 'Warte …'; s = k.ball.c.high > .33 ? `${pad ? 'Y: ' : fi ? '' : 'F: '}Schmettern, wenn der Ring den Ball trifft` : `${top}, wenn der Ring den Ball trifft`; if (k.rest < .14) { b = 'JETZT!'; kl = 'jetzt'; } }
    else if (k.dran && k.ball.stroke === 'slice' && k.ball.s < -60 && !S.sliceTipp) { b = 'Unterschnitt!'; s = 'Mit Slice zurückschieben oder Topspin ganz genau treffen'; if (k.ball.legal && k.rest < .05) S.sliceN = (S.sliceN ?? 0) + 1; if (S.sliceN > 2) S.sliceTipp = true; }
    if (!b && k.dran && k.mono > 2 && k.phase !== 'rundlauf' && (S.finteN ?? 0) < 2) { b = 'Jetzt wechseln!'; s = `Dreimal gleich. Jetzt ${k.art1 === 'top' ? 'ein Slice' : 'ein Topspin'}: Finte!`; }
    const wechsel = k.phase !== 'rundlauf' && k.mono > 2 ? k.art1 === 'top' ? 'slice' : 'top' : ''; if (S.wechsel !== wechsel) { S.wechsel = wechsel; for (const a of ['top', 'slice']) S.tasten[a].classList.toggle('wechsel', a === wechsel); }
    const key = b + '|' + s + '|' + kl; if (S.rufK !== key) { S.rufK = key; S.ruf.className = 'tt-ruf ' + kl; S.ruf.innerHTML = b ? `<b>${b}</b>${s ? `<span>${s}</span>` : ''}` : ''; }
    const hoch = k.dran && k.ball.c.high > .3; if (S.hochAlt !== hoch) { S.hochAlt = hoch; S.tasten.smash.classList.toggle('ruf', hoch); }
  },
  anzeige(g) {
    const S = g.s, k = S.k, set = (n, l, v) => { if (S.hud[n] !== v) { S.hud[n] = v; g.hud(n, { de: l }, v); } }; if (!S.start) return;
    if (k.phase === 'duell') { set('stand', `Du : ${k.foe.name}`, `${k.score[0]} : ${k.score[1]}`); if (S.name !== k.foe.name) { S.name = k.foe.name; S.hud.stand = null; set('stand', `Du : ${k.foe.name}`, `${k.score[0]} : ${k.score[1]}`); } set('rally', 'Ballwechsel', k.rally); } else { set('stand', 'Leben', '♥'.repeat(max(0, k.leben)) + '♡'.repeat(max(0, 3 - k.leben))); if (S.hud.rally !== null) { S.hud.rally = null; g.hud('rally', '', null); } if (k.phase === 'finale') set('drin', k.fin.name, '♥'.repeat(max(0, k.fin.lb))); else set('drin', 'Noch drin', max(1, k.ends[1].length + k.ends[-1].length)); }
    set('p', 'Punkte', k.points); const z = k.phase === 'duell' ? { oben: 'Große Pause', gross: `${k.score[0]} : ${k.score[1]}`, unten: `Du gegen ${k.foe.name}`, klein: k.doppelt ? 'es klingelt: Punkte doppelt' : 'bis 7 · wer verliert, wischt', farbe: k.doppelt ? '#ffe27a' : '#ffffff' } : k.phase === 'rundlauf' ? { oben: 'Rundlauf', gross: `${6 - k.stat.raus} + du`, unten: 'noch drin', klein: 'Schubsen gilt als Unterricht', farbe: '#ffe27a' } : k.phase === 'ende' ? { oben: 'Große Pause', gross: `${k.rang}.`, unten: 'Platz im Rundlauf', klein: k.win ? 'Der Schulhof gehört dir' : 'wischt morgen die Tafel', farbe: k.win ? '#ffe27a' : '#f3ead6' } : { oben: 'FINALE', gross: k.fin ? `${k.leben} : ${max(0, k.fin.lb)}` : '1', unten: k.fin ? `Du gegen ${k.fin.name}` : '', klein: 'Leben', farbe: '#ffb3a8' }; const q = JSON.stringify(z); if (S.taf !== q) { S.taf = q; S.B.schreibe(z); }
  },

  // --- Marken, Ringe, Ranzen ---
  zeichen(g, dt, d, rest) {
    const S = g.s, k = S.k, F = S.fx, b = k.ball, m = k.me, cam = g.ctx.camera; F.update(d, b, k.sub === 'spiel' ? b.stroke : 'hand', k.tempo); const dran = k.dran, c = b.c;
    S.q.copy(S.T.quaternion).invert().multiply(cam.quaternion); const zeig = dran && !k.ready && rest != null && rest > -.2 && rest < 1.1; F.ring.visible = F.ringZ.visible = zeig;
    if (zeig) { const r = .062 + max(0, rest) * .5, ok = abs(rest) < .055, gut = abs(rest) < .12, hoch = c.high > .3, col = ok ? '#8dff9a' : hoch ? '#ffd23e' : gut ? '#d6ffd0' : '#ffffff'; F.ring.position.set(c.x, c.y, c.z); F.ringZ.position.copy(F.ring.position); F.ring.quaternion.copy(S.q); F.ringZ.quaternion.copy(S.q); F.ring.scale.setScalar(r); F.ringZ.scale.setScalar(.06); F.ring.material.color.set(col); F.ringZ.material.color.set(col); F.ring.material.opacity = clamp((1.1 - rest) * 3, 0, 1) * (rest < 0 ? .5 : 1); F.ringZ.material.opacity = ok ? .9 : .4; }
    const l = b.land, mk = k.sub === 'spiel' && l && !b.tot && !b.legal && b.by !== m && (b.to === m || k.phase === 'rundlauf'); F.marke.visible = !!mk; if (mk) { const r = max(0, (l.t - b.t) / k.tempo); F.marke.position.set(l.x, TY + .005, l.z); F.marke.scale.setScalar(.045 + r * .2); F.marke.children[0].material.color.set(FARBE[b.stroke]); F.marke.children[1].material.color.set(FARBE[b.stroke]); F.marke.children[0].material.opacity = b.to === m ? .95 : .4; F.marke.children[1].material.opacity = b.to === m ? .6 : .2; }
    const zz = k.phase !== 'ende' && (dran || k.sub === 'aufschlag' && k.server === m); F.ziel.visible = zz; if (zz) { const tx = m.side * clamp(k.aim.x, -1, 1) * .56, tz = -m.side * (k.aim.y < -.3 ? .75 : 1.05); S.zx = mix(S.zx ?? tx, tx, 1 - Math.exp(-dt * 22)); S.zy = mix(S.zy ?? tz, tz, 1 - Math.exp(-dt * 22)); F.ziel.position.set(S.zx, TY + .007, S.zy); F.ziel.rotation.y += dt * 1.4; }
    const rund = k.phase === 'rundlauf'; F.du.visible = k.phase !== 'ende'; F.du.position.set(m.x, .012, m.z); F.du.material.opacity = rund ? .9 : .35; const ze = rund && !(m.hier && (dran || k.bisDu() > 1)) && k.sub !== 'warten'; F.platz.visible = ze; if (ze) { F.platz.position.set(dran && m.plan ? m.plan.x : 0, .014, m.side * (HL + .56)); F.platz.children[1].position.y = 1.05 + sin(S.zeit * 6) * .1; F.platz.children[1].rotation.y += dt * 3; F.platz.children[0].scale.setScalar(1 + sin(S.zeit * 6) * .07); const w = k.bisDu() <= 1 ? '#ff8a5c' : '#ffe27a'; F.platz.children[0].material.color.set(w); F.platz.children[1].material.color.set(w); }
    k.bags.forEach((q, i) => { const o = S.B.taschen[i], u = q.fly; o.visible = true; if (u < 1) { o.position.set(mix(q.fx, q.x, u), sin(u * PI) * 1.3 + (1 - u) * .6, mix(q.fz, q.z, u)); o.rotation.set(u * 7, u * 5, 0); o.lag = false; } else { if (!o.lag) { o.lag = true; g.sound('thud', { pos: S.T.localToWorld(S.v.set(q.x, 0, q.z)), vol: .6, rate: 1.2 }); F.funken(q.x, .05, q.z, 8, ['#8d8a80', '#b7b2a4'], { v: 1.2, up: .8, t: .5, s: .025 }); } const v = hypot(q.vx, q.vz); o.position.set(q.x, max(0, v * .03), q.z); if (v > .05) o.rotation.y += v * d * 2.4; o.rotation.x = -PI / 2 * .0 - .08; o.rotation.z = 0; } });
  },

  // --- Kamera: hinter dir, im Rundlauf dreht sie mit um die Platte ---
  kamera(g, c, dt) {
    const S = g.s, k = S.k, m = k.me; if (!g.running && !S.start) { S.vor += dt; for (const f of S.fig) f.update(dt, k, null); }
    const rund = k.phase === 'rundlauf', w = Math.atan2(m.x * 1.25, m.z), ziel = rund ? w + (S.quer = mix(S.quer ?? 0, m.hier ? .42 : .12, 1 - Math.exp(-dt * 2.5))) : m.side > 0 ? 0 : PI, df = Math.atan2(sin(ziel - S.az), cos(ziel - S.az)); S.az += df * (1 - Math.exp(-dt * (rund ? 5.5 : 3.2))); const a = S.az, b = k.ball;
    if (k.phase === 'ende' || k.sieger) { // einmal um dich herum, damit man das Gesicht sieht
      const u = S.eh = min(1, (S.eh ?? 0) + dt / 1.15), e = u * u * (3 - 2 * u), q = Math.atan2(m.x, m.z) + e * (PI - .42), r = mix(3, 2.9, e), f = 1 - Math.exp(-dt * (3 + 5 * e)); S.v2.set(m.x + sin(q) * r, mix(2.6, 1.55, e), m.z + cos(q) * r); S.kp.lerp(S.v2, f); S.v2.set(m.x, mix(.9, 1.6, e), m.z); S.kl.lerp(S.v2, f);
      c.position.copy(S.T.localToWorld(S.v.copy(S.kp))); c.lookAt(S.T.localToWorld(S.v2.copy(S.kl))); S.fov = mix(S.fov ?? 46, 44, 1 - Math.exp(-dt * 4)); c.fov = S.fov; c.updateProjectionMatrix(); return;
    }
    const vor = !S.start, fin = k.phase === 'finale', R = vor ? 5.6 : rund ? 5.0 : 4.85, H = vor ? 2.7 : rund ? 3.05 : 3.4, seit = rund ? 0 : (m.x * m.side * .45 + .78), az = vor ? a + .5 * cos(S.vor * .22) : a, px = sin(az) * R + cos(az) * seit, pz = cos(az) * R - sin(az) * seit;
    const nah = b.on && k.sub === 'spiel' ? 1 : 0, lx = rund ? m.x * .18 : m.x * .16 + b.x * .1 * nah + .1 * m.side, lz = rund ? m.z * .12 : -cos(a) * (.55), f = 1 - Math.exp(-dt * (rund ? 9 : 6)); S.kp.x = mix(S.kp.x, px, f); S.kp.y = mix(S.kp.y, H - (fin ? .2 : 0), f * .7); S.kp.z = mix(S.kp.z, pz, f); S.kl.x = mix(S.kl.x, lx, f); S.kl.y = mix(S.kl.y, rund ? .62 : .66, f); S.kl.z = mix(S.kl.z, lz, f);
    c.position.copy(S.T.localToWorld(S.v.copy(S.kp))); c.lookAt(S.T.localToWorld(S.v2.copy(S.kl))); const fov = (rund ? 52 : 46) - (S.slow > 0 ? 4 : 0) + min(3, k.rally * .2) * (rund ? 0 : -1); S.fov = mix(S.fov ?? fov, fov, 1 - Math.exp(-dt * 6)); if (abs(c.fov - S.fov) > .02) { c.fov = S.fov; c.updateProjectionMatrix(); }
  },
};
