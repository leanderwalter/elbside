// Luftpost: Ballonfahrt über Wittenberg. Nur Brenner und Ventil, gelenkt wird mit der Höhe, denn in jedem Stockwerk weht der Wind woandershin.
// Rechnen in lib/ballon-fahrt.js, Strecke in lib/ballon-strecke.js, Ballon in lib/ballon-modell.js, Kulisse, Luft und Anzeige in den übrigen lib/ballon-*.js.
import * as F from '../lib/ballon-fahrt.js';
import { START, WIESE, ZIELE, TUERME, MASTEN, LEITUNG, STROM, POST, EIL, kahn as kahnOrt } from '../lib/ballon-strecke.js';
import { ballonBauen, fallSack, matt } from '../lib/ballon-modell.js';
import * as K from '../lib/ballon-kulisse.js';
import * as L from '../lib/ballon-luft.js';
import { hud as anzeige } from '../lib/ballon-hud.js';

const DAUER = 215, SAECKE = 8, PUNKTE = [500, 300, 150], KETTE = 6.5, EILZEIT = 17, klemm = (v, a, b) => v < a ? a : v > b ? b : v, wrap = (d) => ((d % 360) + 540) % 360 - 180, zufall = (l) => l[Math.random() * l.length | 0];
const SPRUCH = {
  schwan: ['Martin hat Post. Er liest nur die Kleinanzeigen.', 'Zustellung an Schwan. Unterschrift: Flosse.'],
  markt: ['Genau vor die Bratwurst. So geht Zustellung.', 'Marktplatz bedient. Der Käsestand hat geklatscht.'],
  stadion: ['Drin! Der Schiri will trotzdem den Ballon sehen.', 'Anstoßkreis getroffen. Ablösesumme: ein Leberwurstbrot.'],
  kahn: ['Fracht an Bord. Zoll spar ich mir, ich hab Feierabend.', 'Der Kahn hat Post. Die Else hupt sonst nie.'],
  daneben: ['Knapp daneben. Kriegt er halt eine Karte: Wir haben Sie nicht angetroffen.', 'Beim Nachbarn abgegeben. Ohne Klingeln.', 'Das war kein Briefkasten.', 'Im Beet. Auch eine Adresse.'],
  kirche: ['Das war die Kirche. Die stand da schon.', 'Jetzt hat es geläutet. Das warst du.'], haus: ['Dachziegel. Zahlt die Versicherung. Deine.', 'Frau Schröder winkt. Mit der Faust.'],
  strom: ['Die halbe Altstadt hat jetzt Kerzenlicht. Eigentlich ganz romantisch.', 'Umspannwerk an Ballon: Aua.'], martin: ['Der Schwan hat uns angefaucht. Zu Recht.'],
  gas: ['Die Nadel zittert. Ich auch.'], sonne: ['Die Sonne geht. Wir sollten auch.'], hoch: ['Von hier oben sieht man erst, wo überall falsch geparkt wird.'], alle: ['Zustellquote hundert Prozent. Das glaubt uns bei der Post keiner.'], wasser: ['Nasse Socken. Wir sind ein Ballon, kein U-Boot.'], hopser: ['Hoppla. Das war ein Maulwurf. Jetzt nicht mehr.'],
  eil: ['Eilig zugestellt. In diesem Land. Dass ich das noch erlebe.', 'Eilpost, pünktlich. Das kommt ins Museum.'], eilweg: ['Zu spät. Dann eben per Brieftaube.', 'Der Empfänger ist reingegangen. Tatort fängt an.'], heim: ['Wenn wir jetzt nicht zur Wiese fahren, wird das eine Nachtwanderung.'], zwischen: ['Hier ist Halteverbot. Ich muss es wissen, ich hab es aufgestellt.'],
};
const TITEL = ['Getauft auf den Namen: Gemeine Bodenwelle. Üben wir noch mal.', 'Getauft auf den Namen: Lüftchen von der Elbwiese. Prost!', 'Getauft auf den Namen: Hochwohlgeboren Aufwind zu Wittenberg. Prost!', 'Getauft auf den Namen: Durchlaucht Luftikus von und zu Streuselkuchen. Prost!'];

export default {
  id: 'ballon', cat: 'luft',
  name: { de: 'Luftpost bei Sonnenuntergang' },
  desc: { de: 'Ein Ballon hat kein Lenkrad, nur vier Stockwerke Wind. Der Stern am Windturm zeigt die Höhe, die zum Ziel trägt. Postsäcke abwerfen, Postballons sammeln und vor der Nacht auf dem weißen Kreuz landen. Bolle fährt mit, als Ballast.' },
  how: [{ keys: 'Leertaste / W', de: 'Brenner: steigen' }, { keys: 'S / Shift', de: 'Ventil: sinken' }, { keys: 'F / Klick', de: 'Postsack abwerfen' }, { keys: 'A / D', de: 'umsehen' }, { keys: 'E', de: 'anderes Ziel' }, { keys: 'C', de: 'Blick über den Korbrand' }],
  place: { x: START.x + 9, z: START.z + 4, heading: 1.2 }, radius: 4,
  score: { unit: { de: 'Punkte' }, better: 'high', medals: [550, 1400, 2100] },
  hour: 20.45, weather: 'clear',

  async load(g) {
    const { ctx, world, THREE } = g, s = g.s; await world.loadAround?.(-60, 60, 640);
    const boden = (x, z) => world.height(x, z), wasser = (x, z) => { const h = boden(x, z), w = world.waterLevel(x, z); return w != null && w > h ? w : h; };
    s.weg = []; const nimm = (o) => { s.weg.push(o); g.add(o.mesh ?? o.object3d ?? o.gruppe); return o; };
    s.b = F.huelle({ x: START.x, z: START.z, y: boden(START.x, START.z) + .06, last: SAECKE, gas: 100, heiss: .46 });
    s.ballon = nimm(ballonBauen()); s.ballon.gruppe.position.set(s.b.x, s.b.y, s.b.z); s.ballon.saecke(SAECKE);

    // Besatzung: du selbst und Bolle
    s.bolle = g.person({ outfit: 'polizei', seed: 66, age: 58, fat: .8 }); s.ballon.korb.add(s.bolle.object3d); s.bolle.object3d.position.set(.62, .1, .28); s.bolle.object3d.rotation.y = -.6; s.leute = [s.bolle];
    const mann = (o, x, z, h, a) => { const p = g.person(o); p.object3d.position.set(x, boden(x, z), z); p.object3d.rotation.y = h; p.play(a); s.leute.push(p); return p; };
    mann({ outfit: 'warnweste', seed: 7 }, START.x + 5.5, START.z - 2.4, .6, 'wave'); mann({ outfit: 'arbeiter', seed: 19, female: true }, START.x - 5.6, START.z + 3.4, -1.9, 'wave');

    // Ziele
    s.ziele = ZIELE.map((z) => { const q = { ...z, punkte: 0, offen: true, y: boden(z.x, z.z) }; q.oben = q.hoch ? q.y + q.hoch : q.y; return q; }); s.z = Object.fromEntries(s.ziele.map((q) => [q.id, q]));
    const { schwan, markt, stadion, kahn } = s.z, FZ = { schwan: '#ff5a3c', markt: '#ff4d3a', stadion: '#ff5a3c', kahn: '#ff5a3c' };
    for (const q of s.ziele) { const flach = q.hoch || q.faehrt; q.ring = nimm(K.zielRing(q.r, flach ? null : (x, z) => world.ground(q.x + x, q.z + z, q.y + 1.2, .5).y - q.y + .16, FZ[q.id])); if (q.faehrt) q.ring.u.voll.value = .3; q.ring.mesh.position.set(q.x, q.oben + (q.hoch ? -.2 : 0), q.z); q.licht = nimm(K.saeule(q.r[1] * .6, q.hoch ? 34 : 58, '#ffb45a')); q.licht.mesh.position.set(q.x, q.oben, q.z); }
    s.schlot = nimm(K.schlot(schwan.hoch)); s.schlot.object3d.position.set(schwan.x, schwan.y, schwan.z); s.martin = s.schlot.martin;
    s.kahnBau = nimm(K.kahn()); s.wasserY = world.waterLevel(200, 1021) ?? .94; kahn.y = s.wasserY + 3.2; kahn.oben = kahn.y; s.k = {}; s.kapitaen = g.person({ outfit: 'kapitaen', seed: 12, age: 60, beard: 'voll' }); s.kahnBau.object3d.add(s.kapitaen.object3d); s.kapitaen.object3d.position.set(0, 4.95, 27); s.leute.push(s.kapitaen);
    const kreis = (q, n, r0, r1) => { const l = []; for (let i = 0; i < n * 3 && l.length < n; i++) { const a = g.rnd(0, 6.28), r = g.rnd(r0, r1), x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, u = world.ground(x, z, q.y + 1.5, .5), c = world.collideCircle(x, z, .5, u.y, 1.8, .4); if (!c.hit && Math.abs(u.y - q.y) < 2 && !world.buildingAt?.(x, z)) l.push([x, u.y, z]); } return l; };
    markt.volk = nimm(K.menge(kreis(markt, 64, 8, 36), 5)); stadion.volk = nimm(K.menge([...kreis(stadion, 20, 9, 30), ...kreis(stadion, 26, 38, 46)], 9)); s.volk = nimm(K.menge(kreis({ ...WIESE, y: boden(WIESE.x, WIESE.z) }, 16, WIESE.r[1] + 3, WIESE.r[1] + 12), 21));

    // Eilpost: ein Ring samt Leuten, der unterwegs auf einem freien Fleck auftaucht
    s.eilRing = nimm(K.zielRing([4.5, 9, 16], null, '#ffb52e')); s.eilLicht = nimm(K.saeule(5.5, 64, '#ffd23a')); s.eilVolk = nimm(K.menge(Array.from({ length: 12 }, (_, i) => [Math.cos(i * 2.4) * (4 + i * .55), 0, Math.sin(i * 2.4) * (4 + i * .55)]), 31)); s.eil = null; s.eilZahl = 0; this.eilZeigen(g, false);

    // Hindernisse und Landewiese
    s.leitung = nimm(K.leitung(MASTEN, boden, LEITUNG)); s.wiese = nimm(K.landeplatz(WIESE, boden)); nimm(K.startplatz(START.x, START.z, boden)); s.kreuzY = boden(WIESE.x, WIESE.z); s.wieseRing = nimm(K.zielRing(WIESE.r, (x, z) => boden(WIESE.x + x, WIESE.z + z) - s.kreuzY + .14, '#f4e6c4')); s.wieseRing.mesh.position.set(WIESE.x, s.kreuzY, WIESE.z); s.wieseRing.u.voll.value = .2; s.kreuzLicht = nimm(K.saeule(WIESE.r[0] * .8, 50, '#fff0c8')); s.kreuzLicht.mesh.position.set(WIESE.x, s.kreuzY, WIESE.z);
    const T = s.wiese.tafel; s.kaethe = mann({ outfit: 'oma', seed: 11, female: true, age: 78 }, T.x - .2, T.z - 1, Math.PI, 'wave'); mann({ outfit: 'alltag', seed: 22 }, T.x + 1.6, T.z - .9, Math.PI - .4, 'wave');
    g.collider?.({ type: 'circle', x: schwan.x, z: schwan.z, r: 2.1, y0: schwan.y - 2, y1: schwan.oben - 1, kind: 'schlot' });

    // Luft
    s.baender = nimm(L.baender([100, 150, 190][ctx.quality])); s.rauch = nimm(L.rauch([{ x: WIESE.x + 34, y: s.kreuzY + 1, z: WIESE.z + 26 }, { x: -168, y: 27, z: -70 }, { x: 214, y: 26, z: 70 }], [44, 60, 76][ctx.quality])); s.luftballons = nimm(L.luftballons([{ x: markt.x + 9, y: markt.y, z: markt.z + 6 }, { x: START.x + 6, y: s.b.y, z: START.z - 6 }, { x: stadion.x, y: stadion.y, z: stadion.z + 34 }, { x: WIESE.x - 14, y: s.kreuzY, z: WIESE.z - 10 }]));
    s.kraniche = nimm(L.kraniche()); s.kollegen = nimm(L.kollegen([{ x: -520, y: 74, z: -140, farbe: '#e8643c' }, { x: 420, y: 118, z: 420, farbe: '#4f9fd0' }, { x: -260, y: 150, z: 180, farbe: '#f0c040' }, { x: 330, y: 60, z: -330, farbe: '#6fae5c' }, { x: 40, y: 142, z: 720, farbe: '#d0709a' }, { x: -640, y: 108, z: 620, farbe: '#f2ead8' }])); s.post = nimm(L.postballons(POST)); s.fx = nimm(L.schnipsel());

    // Säcke in der Luft, Fadenkreuz, Lot, Vorschau
    s.sackGeo = fallSack(); s.sackMat = matt({ side: THREE.DoubleSide, emissive: '#3a2410', emissiveIntensity: .6 }); s.sackMat.onBeforeCompile = (q) => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .3;'); };
    s.saecke = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(s.sackGeo, s.sackMat); m.visible = false; m.frustumCulled = false; g.add(m); return { m, an: false, p: null, dreh: 0 }; });
    const strich = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .95, depthTest: false, depthWrite: false, side: THREE.DoubleSide, fog: false }), kreuz = new THREE.Group(), rg = (a, b, n = 40, t0 = 0, t1 = 6.2832) => new THREE.RingGeometry(a, b, n, 1, t0, t1).rotateX(-Math.PI / 2); kreuz.add(new THREE.Mesh(rg(.82, 1), strich), new THREE.Mesh(rg(0, .13, 12), strich)); for (let i = 0; i < 4; i++) kreuz.add(new THREE.Mesh(new THREE.PlaneGeometry(.12, .5).rotateX(-Math.PI / 2).translate(0, 0, -1.12).rotateY(i * Math.PI / 2), strich)); kreuz.traverse((m) => { m.renderOrder = 12; }); s.visier = g.add(kreuz); s.visierMat = strich;
    const fleckM = new THREE.MeshBasicMaterial({ color: '#0b1512', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }); s.schatten = g.add(new THREE.Mesh(rg(0, 1, 32), fleckM)); s.schatten.renderOrder = 2; const lotM = new THREE.LineBasicMaterial({ color: '#fff4dc', transparent: true, opacity: .4, depthWrite: false }); s.lot = g.add(new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), lotM)); s.lot.frustumCulled = false;
    const spurM = new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false, fog: false }); s.spur = g.add(new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), spurM, 26)); s.spur.frustumCulled = false; s.spur.renderOrder = 8; s.punkte = []; s.farbe = new THREE.Color(); for (let i = 0; i < 26; i++) s.spur.setColorAt(i, s.farbe.set('#fff'));
    s.eigen = [s.sackGeo, s.sackMat, strich, fleckM, lotM, spurM]; s.M = new THREE.Matrix4(); s.v = new THREE.Vector3(); s.v2 = new THREE.Vector3(); s.v3 = new THREE.Vector3();

    // Boden für den Korb, Aufschlagebene für die Säcke
    s.boden = (x, z, y = 1e9) => { let h = Math.max(world.ground(x, z, y, 3).y, wasser(x, z)); if (s.aufKahn(x, z, 1)) h = Math.max(h, s.wasserY + 3.3); return h; };
    s.aufKahn = (x, z, rand = 0) => { const k = s.k; if (k.x == null) return false; const dx = x - k.x, dz = z - k.z, vx = -Math.sin(k.kurs), vz = -Math.cos(k.kurs), a = dx * vx + dz * vz, q = -dx * vz + dz * vx; return Math.abs(a) < 31 + rand && Math.abs(q) < 5.2 + rand; };
    s.ebene = (x, z) => { const q = schwan; if (Math.hypot(x - q.x, z - q.z) < q.r[2]) return q.oben; return s.boden(x, z); };

    // Bild vor dem Start: der Ballon im Abendlicht
    s.kam = { kurs: 165, pos: new THREE.Vector3(), blick: new THREE.Vector3(), dreh: 0, ruhe: 9, nah: 0, korb: 0 }; s.an = 0; s.t = 0; s.phase = 'warten'; s.wind = F.SCHICHTEN.map(() => ({}));
    if (ctx.player) { ctx.player.mode = 'free'; s.ich = ctx.player.person; s.ich?.play?.('idle'); } this.kahnSetzen(g, 0); this.zeichnen(g, 1 / 60); ctx.cam.override((c, dt) => this.kamera(g, c, dt), { blend: 0 });
    // solange die Startkarte offen ist, soll sich die Luft schon bewegen
    let vorhin = performance.now(); s.warte = (j) => { if (g.running || s.zu) return; const dt = Math.min(.05, Math.max(0, j - vorhin) / 1000); vorhin = j; this.luft(g, dt); this.zeichnen(g, dt); requestAnimationFrame(s.warte); }; requestAnimationFrame(s.warte);
  },

  start(g) {
    const s = g.s, { ctx } = g; s.hud = anzeige(g, [...s.ziele, { id: 'landung', name: 'Landung' }]); s.phase = 'boden'; s.aktiv = s.ziele[0]; s.kette = 0; s.ketteT = 0; s.schaden = 0; s.schutz = 0; s.luftzeit = 0; s.ruhe = 0; s.gesagt = new Set(); s.redeT = 0; s.zeitlupe = 0; s.treffer = 0; s.cd = 0; s.gestiegen = false; s.stern = {}; s.sternT = 0; s.postT = s.t + 9; s.postNr = 0; s.bahn = []; s.eilPause = 0;
    g.score(0); g.timer(DAUER, () => this.nacht(g)); s.feuer = g.loop('burner', { vol: 0 }); s.zisch = g.loop('spray', { vol: 0 }); s.windTon = g.loop('wind', { vol: .12 }); ctx.audio.music('river');
    s.bolle.play('wave', { once: true }); this.sag(g, 'start', 'Nur damit das klar ist: Ich bin dienstlich hier. Als Ballast.', .8); s.hud.tipp('<kbd>Leertaste</kbd> halten: <b>Brenner an!</b>', 60);
  },

  // --- Reden ---
  sag(g, id, text, warte = 0) { const s = g.s; if (s.gesagt?.has(id)) return; s.gesagt?.add(id); s.rede = { text: Array.isArray(text) ? zufall(text) : text, t: warte }; },
  reden(g, dt) { const s = g.s; s.redeT -= dt; if (s.rede && (s.rede.t -= dt) <= 0 && s.redeT <= 0) { const { text } = s.rede; s.rede = null; s.redeT = 3.4; g.ctx.ui.subtitle('Bolle', text, 3600); s.bolle.speak?.(2.4); s.bolle.play?.('talk', { once: true }); } },

  // --- Ablauf ---
  update(g, dt) {
    const s = g.s, { ctx, input } = g, b = s.b, H = s.hud, real = ctx.time.real; s.t += dt;
    if (s.zeitlupe > 0) { s.zeitlupe -= real; ctx.time.scale = s.zeitlupe > 0 ? .38 : 1; }
    // Tasten
    const mitspielen = s.phase === 'boden' || s.phase === 'fahrt', brennt = mitspielen && (input.down('jump') || input.down('fwd') || input.axis('y') > .45), ventil = mitspielen && (input.down('back') || input.down('sprint') || input.axis('y') < -.45);
    if (mitspielen) { if (input.pressed('use') || input.pressed('fire')) this.werfen(g); if (input.pressed('talk')) this.wechseln(g); if (input.pressed('horn')) { g.sound('horn', { vol: .5 }); s.martin.freu(1.2); } if (input.pressed('camera')) { s.kam.korbAn = !s.kam.korbAn; g.sound('click'); } }
    s.cd -= dt; s.schutz -= dt; this.fahren(g, dt, brennt, ventil); this.kahnSetzen(g, s.t); this.fallen(g, dt); if (mitspielen) { this.einsammeln(g, dt); this.anstossen(g); this.vorschauen(g); this.eilpost(g, dt); this.hinweise(g); }
    this.luft(g, dt); this.toene(g); this.reden(g, dt); this.zeichnen(g, dt); this.schilder(g);
    const i = F.schichtVon(b.y), kurs = s.kam.kurs + s.kam.dreh; for (let k = 0; k < 4; k++) F.wind(F.Y0 + (F.SCHICHTEN[k].a + F.SCHICHTEN[k].b) / 2, b.z, s.wind[k]); F.wind(b.y, b.z, s.wind[i]); b.rel = b.heiss - F.schweben(b);
    H.tick(Math.min(real, .05), b, kurs, s.wind, mitspielen && s.gestiegen ? s.stern.y : null, s.geistY ?? b.y, i, s.eil?.sy); if (s.ketteT > 0 && (s.ketteT -= dt) <= 0) s.kette = 0; H.kette(s.kette, s.ketteT / KETTE);
    const knapp = g.left != null && g.left < 12 ? .35 + .3 * Math.sin(s.t * 6) : 0; H.gefahr(mitspielen ? Math.max(knapp, s.warnung ?? 0) : 0);
    if (g.left != null && g.left < 26 && !s.eilig && mitspielen) { s.eilig = true; ctx.audio.music('tense'); this.sag(g, 'sonne', SPRUCH.sonne); H.tipp(Math.hypot(b.x - WIESE.x, b.z - WIESE.z) < 420 ? 'Noch 25 Sekunden Licht. <b>Runter auf die Wiese!</b>' : 'Noch 25 Sekunden Licht. <b>Raus mit den Säcken</b>, jeder Treffer zählt!', 5); }
    if (s.phase === 'ende' && (s.ende -= real) <= 0) this.abrechnen(g);
  },

  fahren(g, dt, brennt, ventil) {
    const s = g.s, b = s.b, vx = b.vx, vz = b.vz; if (s.phase === 'warten') return;
    if (s.phase === 'ende') { brennt = false; ventil = true; }
    if (s.leck > 0) { b.heiss -= .006 * dt; }
    F.schritt(b, dt, brennt, ventil); s.an += ((b.brennt ? 1 : 0) - s.an) * Math.min(1, dt * 12);
    const y = s.boden(b.x, b.z, b.y), amBoden = b.y <= y + .02;
    if (b.y < y) { const v = b.vy; b.y = y; if (s.phase === 'boden') b.vy = Math.max(0, b.vy); else { if (v < -1.2 && !s.amBoden) this.aufsetzen(g, -v); b.vy = v < -2.4 ? -v * .32 : 0; } }
    if (amBoden) { if (s.phase === 'boden' && !s.gestiegen) { b.vx = b.vz = 0; b.x = START.x; b.z = START.z; } else { const deck = s.aufKahn(b.x, b.z), r = Math.exp(-dt * (s.landeP != null ? 40 : deck ? 14 : 4)), kx = deck ? -1.35 : 0; // an Deck greift gleich jemand nach dem Seil
      b.vx = kx + (b.vx - kx) * r; b.vz *= r; } }
    s.amBoden = amBoden; const h = b.y - g.world.height(b.x, b.z); if (h > 1.5) s.gestiegen = true; if (s.phase === 'boden' && h > 5) { s.phase = 'fahrt'; s.schutz = 9; g.sound('cheer', { vol: .5 }); s.hud.tipp('Jede Höhe hat ihren eigenen Wind. <b>Der Turm rechts</b> zeigt, wohin er dich schiebt.', 6); this.sag(g, 'fliegen', 'Und es heißt Ballon FAHREN. Wer fliegen sagt, zahlt eine Runde.', 4); }
    if (s.phase === 'fahrt') { s.luftzeit += dt; if (b.y < y + .3 && Math.abs(b.vy) < .8 && b.heiss < F.schweben(b) + .02) { s.ruhe += dt; const endgueltig = b.gas <= 0 || b.z > 400 || g.left < 12 || s.nachspiel; if (!endgueltig && s.ruhe > .25) this.einmal(g, 'zwischen', 'Zwischenlandung! <kbd>Leertaste</kbd> <b>Brenner an</b>, sonst ist hier Endstation.', 4); if (!endgueltig && s.ruhe > .5) this.sag(g, 'zwischen', SPRUCH.zwischen); if (s.ruhe > (s.aufKahn(b.x, b.z) ? .35 : endgueltig ? .8 : 5)) this.gelandet(g); } else s.ruhe = Math.max(0, s.ruhe - dt); } // kurze Brennerstöße beim Aufsetzen zählen nicht als Abheben
    s.ax = (b.vx - vx) / Math.max(dt, .001); s.az = (b.vz - vz) / Math.max(dt, .001);
  },
  aufsetzen(g, v) { const s = g.s, b = s.b; s.stoss = v; g.sound(v > 3 ? 'thud' : 'jump', { vol: Math.min(1, .3 + v * .12) }); s.fx.wirf('staub', b.x, b.y + .3, b.z, 10 + v * 3, 2 + v * .5); s.ballon.stoss(v * 1.1); if (v > 3) g.ctx.cam.shake(Math.min(.7, v * .09)); s.letzterStoss = v; if (v > 2.5 && g.world.waterLevel(b.x, b.z) == null && Math.hypot(b.x - WIESE.x, b.z - WIESE.z) > WIESE.r[2]) this.sag(g, 'hopser', SPRUCH.hopser); },

  // --- Abwurf ---
  werfen(g) {
    const s = g.s, b = s.b; if (s.cd > 0 || s.phase !== 'fahrt') return; if (b.last <= 0) { g.sound('error'); s.hud.tipp('Keine Säcke mehr. Bolle weigert sich.', 2.5); s.cd = .5; return; }
    const q = s.saecke.find((x) => !x.an); if (!q) return; s.cd = .45; b.last--; s.ballon.saecke(b.last); s.ballon.stoss(.8); b.vy += .5; q.an = true; q.p = F.sack(b); q.py = q.p.y; q.m.visible = true; q.dreh = 0; q.best = null; g.sound('whoosh', { vol: .55, rate: .8 }); s.ich?.play?.('throw', { once: true });
  },
  fallen(g, dt) {
    const s = g.s; for (const q of s.saecke) { if (!q.an) continue; const p = q.p, y0 = p.y; F.sackSchritt(p, dt); q.dreh += dt * 5; q.m.position.set(p.x, p.y, p.z); q.m.rotation.set(klemm(-p.vz * .025, -.7, .7), q.dreh, klemm(p.vx * .025, -.7, .7)); const w = Math.min(1, p.t * 3); q.m.scale.setScalar(.4 + .6 * w);
      const z = s.z.schwan; if (y0 >= z.oben && p.y < z.oben && Math.hypot(p.x - z.x, p.z - z.z) < z.r[2]) { this.wertung(g, q, z, z.oben); continue; }
      const e = s.eil; if (e && y0 > e.y && p.y <= e.y + .3 && Math.hypot(p.x - e.x, p.z - e.z) < e.r[2]) { this.eilDa(g, q, e); continue; }
      const k = s.z.kahn; if (s.aufKahn(p.x, p.z) && p.y <= s.wasserY + 3.4 || p.y <= s.wasserY && g.world.waterLevel(p.x, p.z) != null && Math.hypot(p.x - k.x, p.z - k.z) < 60) { const deck = s.aufKahn(p.x, p.z); this.wertung(g, q, k, deck ? s.wasserY + 3.4 : s.wasserY, deck); continue; }
      if (p.y < 74) { const y = s.boden(p.x, p.z); if (p.y <= y) { let n = null, m = 1e9; for (const t of s.ziele) if (!t.hoch) { const d = Math.hypot(p.x - t.x, p.z - t.z); if (d < m) { m = d; n = t; } } this.wertung(g, q, n, y); } } if (p.t > 14) { q.an = false; q.m.visible = false; } }
  },
  /** Sack ist unten: Ring bestimmen, feiern oder trösten */
  wertung(g, q, z, y, deck) {
    const s = g.s, p = q.p, H = s.hud, d = z ? Math.hypot(p.x - z.x, p.z - z.z) : 1e9; q.an = false; q.m.visible = false; let i = z ? d <= z.r[0] ? 0 : d <= z.r[1] ? 1 : d <= z.r[2] ? 2 : -1 : -1; if (z?.id === 'kahn' && i >= 0) i = deck ? Math.min(i, 1) : 2; const nass = !deck && g.world.waterLevel(p.x, p.z) != null && p.y < 5 && !z?.hoch, ort = { x: p.x, y, z: p.z };
    s.fx.wirf('briefe', p.x, y + 1, p.z, i >= 0 ? 34 : 14, i === 0 ? 11 : 7); g.sound(nass ? 'splash' : 'thud', { pos: ort, vol: .8 });
    if (i < 0) { H.zahl(p.x, y + 3, p.z, nass ? 'Platsch' : 'Daneben', z && d < 90 ? `${Math.round(d - z.r[2])} m zu weit` : '', .75, '#ffb9a8'); g.sound('ooh', { vol: .35 }); s.daneben = (s.daneben ?? 0) + 1; this.sag(g, 'daneben' + s.daneben, SPRUCH.daneben, .3); return; }
    const alt = z.punkte, neu = PUNKTE[i]; z.ring.u.blitz.value = 1; g.sound(i === 0 ? 'levelup' : 'success', { vol: .8, rate: 1 + (2 - i) * .05 }); g.sound('cheer', { pos: ort, vol: 1 }); z.volk?.jubel(3.5); if (i === 0) { s.zeitlupe = .7; s.fx.wirf('konfetti', p.x, y + 1.5, p.z, 50, 12); g.ctx.cam.shake(.25); }
    if (neu > alt) { g.score(neu - alt); z.punkte = neu; H.zahl(p.x, y + 4, p.z, `+${neu - alt}`, ['Volltreffer!', 'Sauber zugestellt', 'Zählt noch'][i], [1.5, 1.15, .95][i], ['#ffe08a', '#fff', '#e8ddc4'][i]); } else H.zahl(p.x, y + 4, p.z, 'Schon da', 'besser wäre besser', .8, '#e8ddc4');
    H.liste(z.id, 'ok', z.punkte); if (z.offen) { z.offen = false; s.treffer++; this.sag(g, z.id, SPRUCH[z.id], .5); if (z.id === 'schwan') { s.martin.freu(4); g.sound('honk', { pos: ort }); } if (z.id === 'kahn') { g.sound('horn_ship', { pos: ort, vol: .9 }); s.kapitaen.play('wave', { once: false }); } if (z.id === 'stadion') g.sound('whistle', { pos: ort }); if (s.treffer === s.ziele.length) { g.score(250); H.zahl(s.b.x, s.b.y + 3, s.b.z, '+250', 'Zustellquote 100 %', 1.3, '#bfe08a'); this.sag(g, 'alle', SPRUCH.alle, 3.6); } if (s.aktiv === z) this.naechstes(g); }
  },
  naechstes(g) { const s = g.s, b = s.b, l = s.ziele.filter((z) => z.offen && !z.vorbei); this.neuerKurs(g); s.aktiv = b.last > 0 && l.length ? l.reduce((a, z) => Math.hypot(z.x - b.x, z.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? z : a) : null; g.sound('tick'); if (!s.aktiv && s.phase === 'fahrt') s.hud.tipp('Post ist raus. <b>Lande auf dem weißen Kreuz</b> in der Elbwiese!', 6); },
  /** neues Ziel, neuer Stern: die Postballons vom alten Weg ziehen ab */
  neuerKurs(g) { const s = g.s, b = s.b; s.stern.y = null; s.sternT = 0; for (const q of s.post.l) if (Math.hypot(q.x - b.x, q.z - b.z) > 30) q.da = false; s.postT = s.t + 5.5; },
  wechseln(g) { const s = g.s, l = [...s.ziele.filter((z) => z.offen && s.b.last > 0), null], i = l.indexOf(s.aktiv); s.aktiv = l[(i + 1) % l.length]; if (s.aktiv) { s.aktiv.vorbei = false; s.aktiv.min = null; s.aktiv.seit = 0; } this.neuerKurs(g); g.sound('click'); s.vonHand = s.t; },

  // --- Einsammeln und Anstoßen ---
  einsammeln(g) {
    const s = g.s, b = s.b; for (const q of s.post.l) { if (!q.da) continue; const dx = q.x - b.x, dz = q.z - b.z, dy = q.y + 2 - b.y, r = dy > 4 ? 12.5 : 8; if (dy < -7 || dy > 27 || dx * dx + dz * dz > r * r) continue; q.da = false;
      if (q.gas) { b.gas = Math.min(100, b.gas + 22); s.hud.zahl(q.x, q.y, q.z, '+22 % Gas', 'Pfandflasche', 1, '#ffb27a'); g.sound('clank', { vol: .6 }); g.sound('collect', { vol: .7 }); s.fx.wirf('konfetti', q.x, q.y, q.z, 14, 5); continue; }
      s.kette = s.ketteT > 0 ? s.kette + 1 : 1; s.ketteT = KETTE; const n = Math.min(40, 10 + s.kette * 5); g.score(n); s.hud.zahl(q.x, q.y + 2, q.z, `+${n}`, s.kette > 2 ? `Kette ×${s.kette}` : '', .8 + Math.min(.5, s.kette * .05), '#ffe08a'); g.sound('collect', { vol: .6, rate: 1 + Math.min(12, s.kette) * .055 }); g.sound('pop', { vol: .5 }); s.fx.wirf('briefe', q.x, q.y + 2, q.z, 16, 6); s.gesammelt = (s.gesammelt ?? 0) + 1; }
  },
  treffer(g, art, nx, nz, text, abzug) {
    const s = g.s, b = s.b; if (s.schutz > 0) return; s.schutz = 2.2; s.schaden++; g.score(-Math.min(abzug, g.points ?? 0)); s.hud.zahl(b.x, b.y + 2, b.z, `−${abzug}`, text, 1.1, '#ff9d8c'); g.ctx.cam.shake(.75); s.ballon.stoss(6); b.vx += nx * 9; b.vz += nz * 9; s.kette = 0; s.ketteT = 0; this.sag(g, art + (s.gesagt.has(art) ? s.schaden : ''), SPRUCH[art], .4); s.ich?.play?.('stumble', { once: true });
    if (s.schaden === 3) s.hud.tipp('Drei Flicken auf der Hülle. <b>Ab jetzt zieht es.</b>', 4); if (s.schaden >= 3) s.leck = 1;
  },
  anstossen(g) {
    const s = g.s, b = s.b; s.warnung = 0;
    for (const t of TUERME) { if (b.y > t.y + 1) continue; const dx = b.x - t.x, dz = b.z - t.z, d = Math.hypot(dx, dz) || 1, R = t.r + (t.y > b.y + 8 ? 8.6 : 2); if (d < R) { b.x = t.x + dx / d * R; b.z = t.z + dz / d * R; if (s.schutz <= 0) g.sound('churchbell', { vol: 1 }); this.treffer(g, 'kirche', dx / d, dz / d, 'Kirchturm', 100); } else if (d < R + 60 && (b.vx * dx + b.vz * dz) / d < -3) s.warnung = Math.max(s.warnung, .75 * (1 - (d - R) / 60)); }
    const c = g.world.collideCircle(b.x, b.z, 1.7, b.y, 1.2, 2.6); if (c.hit) { b.x = c.x; b.z = c.z; const martin = c.collider?.kind === 'schlot'; const v = b.vx * c.nx + b.vz * c.nz; if (v < 0) { b.vx -= v * 1.4 * c.nx; b.vz -= v * 1.4 * c.nz; } if (s.schutz <= 0 && v < -2) { g.sound(martin ? 'hiss' : 'crash', { vol: .7 }); if (martin) s.martin.freu(3); this.treffer(g, martin ? 'martin' : 'haus', c.nx * .4, c.nz * .4, martin ? 'Schwan verärgert' : 'Hauswand', 50); b.vy = Math.max(b.vy, 2.5); } }
    if (b.y < LEITUNG.oben + 3.4) for (let i = 1; i < MASTEN.length; i++) { const p = MASTEN[i - 1], q = MASTEN[i], ex = q.x - p.x, ez = q.z - p.z, l = Math.hypot(ex, ez), u = ((b.x - p.x) * ex + (b.z - p.z) * ez) / l / l; if (u < -.03 || u > 1.03) continue; const n = ((b.x - p.x) * ez - (b.z - p.z) * ex) / l, vn = (b.vx * ez - b.vz * ex) / l, nah = Math.abs(n); if (nah < 6.5 && s.schutz <= 0) { g.sound('zap', { vol: 1 }); g.sound('boom', { vol: .4 }); s.hud.blitzen(.85); s.leitung.funken(); s.fx.wirf('funken', b.x, b.y + 3, b.z, 60, 16); this.treffer(g, 'strom', 0, 0, 'Stromausfall', 100); b.vy = Math.max(b.vy, 5.5); b.heiss = Math.max(b.heiss, F.schweben(b) + .13); } else if (nah < 85 && n * vn < 0) { s.warnung = Math.max(s.warnung, .8 * (1 - nah / 85)); if (nah < 80) this.einmal(g, 'leitung', 'Hochspannung voraus! <b>Über 32 m</b> bleiben.', 3.5); } }
  },
  einmal(g, id, text, sek) { const s = g.s; if (s.gesagt.has('t:' + id)) return; s.gesagt.add('t:' + id); s.hud.tipp(text, sek); },

  // --- Vorschau, Zielhilfe, Hinweise ---
  vorschauen(g) {
    const s = g.s, b = s.b, z = s.aktiv; F.vorschau(b, 26, .5, (x, z) => g.world.height(x, z), s.punkte); s.geistY = Math.max(b.gas > 0 ? 0 : b.y - 12, F.schwebehoehe(b)); s.fall ??= {};
    if (g.ctx.time.frame & 1 || s.fall.x == null) { if (z) F.aufschlag(b, (x, z) => s.ebene(x, z), s.fall); else F.landung(b, (x, z) => g.world.height(x, z), s.fall); } // ohne Ziel zeigt das Fadenkreuz, wo ihr aufsetzt
    const D = (z ?? WIESE), v = z?.faehrt ? -1.35 : 0, dx = s.fall.x - D.x - v * (s.fall.t ?? 0), dz = s.fall.z - D.z, d = s.zd = Math.hypot(dx, dz);
    // Stern: welche Höhe trägt zum Ziel? Kurz davor steht er still, dann zählt nur noch der Wurf
    if (s.phase === 'fahrt' && (s.sternT -= 1) < 0) { s.sternT = 9; const neu = s.stern.y == null; if (neu || d > 34) F.stern(b, z ? { x: z.x, z: z.z, oben: z.oben, vx: v } : WIESE, !z, s.stern.y, TUERME, STROM, s.stern); if (s.eil) { const q = F.stern(b, { x: s.eil.x, z: s.eil.z, oben: s.eil.y }, false, s.eil.sy, TUERME, STROM, s.eil.st ??= {}); s.eil.sy = q.d < 40 ? q.y : null; } this.aufhaengen(g, d); }
    if (!z || s.phase !== 'fahrt') return; if (b.last <= 0 && !s.saecke.some((q) => q.an)) return this.naechstes(g); z.min = Math.min(z.min ?? 1e9, d); z.seit = (z.seit ?? 0) + g.ctx.time.dt;
    if (s.t - (s.vonHand ?? -99) < 12) return;
    // vorbei ist vorbei: das nächste Ziel nehmen, statt im Kreis zu fahren
    if ((d > z.min + 45 && z.min < 110 || !z.faehrt && z.seit > 46 && d > 90) && dx * b.vx + dz * b.vz > 0 && !s.saecke.some((q) => q.an)) { z.vorbei = true; if (z.offen) s.hud.liste(z.id, 'nix'); this.naechstes(g); return; }
    // Reicht das Licht noch für dieses Ziel und den Weg zur Wiese? Sonst heim (mit E darf man anderer Meinung sein)
    if (g.left != null && s.stern.t != null && !s.heim && g.left < Math.min(s.stern.t, 30) + Math.hypot(z.x - WIESE.x, z.z - WIESE.z) / 23 + 27) { s.heim = true; if (Math.hypot(b.x - WIESE.x, b.z - WIESE.z) / 23 + 16 > g.left) return; s.aktiv = null; this.neuerKurs(g); g.sound('tick'); this.sag(g, 'heim', SPRUCH.heim); s.hud.tipp('Das Licht reicht gerade noch für die <b>Landung</b>. Trotzdem erst liefern? <kbd>E</kbd>', 5); }
  },
  /** Postballons steigen ein Stück voraus auf dem Weg zum Stern auf, abwechselnd zu hoch und zu tief: wer die Kette will, muss sich strecken */
  aufhaengen(g, d) {
    const s = g.s, b = s.b; if (s.postT > s.t + 10.5 || s.stern.y == null || !s.aktiv && b.y < 70) return; F.bahn(b, s.stern.y, 19, s.bahn);
    while (s.postT < s.t + 10.5) { const t = Math.max(6, s.postT - s.t), i = Math.min(18, Math.round(t / .6)), p = s.bahn[i], n = s.postNr++; s.postT = s.t + t + 3.9; if (s.aktiv && Math.hypot(p[0] - s.aktiv.x, p[2] - s.aktiv.z) < 45) continue;
      const gas = b.gas < 40 ? n % 3 === 1 : n % 9 === 7, q = s.post.l.find((o) => !!o.gas === gas && (!o.da && o.g <= 0 || Math.hypot(o.x - b.x, o.z - b.z) > 150 && (o.x - b.x) * b.vx + (o.z - b.z) * b.vz < 0)); if (!q) continue;
      const k = [-10, 0, 17, 7][n % 4] + g.rnd(-4, 4), sp = Math.hypot(b.vx, b.vz) || 1, w = g.rnd(-5, 5); q.x = p[0] - b.vz / sp * w; q.z = p[2] + b.vx / sp * w; q.y = Math.max(g.world.ground(q.x, q.z).y + 12, p[1] + 10 + k); q.da = true; q.g = 1; q.auf = 0; }
  },
  // --- Eilpost: zweimal je Fahrt taucht ein Empfänger auf, der nicht auf dem Weg liegt. Der rote Brief am Turm zeigt seine Höhe. ---
  eilZeigen(g, an) { const s = g.s, e = s.eil; s.eilRing.mesh.visible = s.eilLicht.mesh.visible = s.eilVolk.mesh.visible = an; if (!an) return; s.eilRing.mesh.position.set(e.x, e.y + .35, e.z); s.eilLicht.mesh.position.set(e.x, e.y, e.z); s.eilVolk.mesh.position.set(e.x, e.y, e.z); s.eilRing.u.blitz.value = 1; },
  eilpost(g, dt) {
    const s = g.s, b = s.b, W = g.world, e = s.eil; s.eilRing.u.t.value += dt; s.eilLicht.u.t.value += dt; s.eilRing.u.blitz.value *= Math.exp(-dt * 2.2); if (s.eilRing.mesh.visible) s.eilVolk.tick(dt); if (s.eilRest > 0 && (s.eilRest -= dt) <= 0) this.eilZeigen(g, false);
    if (e) { const r = Math.ceil(e.t); e.t -= dt; if (e.t < 5 && Math.ceil(e.t) !== r) g.sound('count', { vol: .4 }); if (e.t <= 0 && !s.saecke.some((q) => q.an)) { s.eil = null; s.eilRest = .01; s.hud.zahl(e.x, e.y + 8, e.z, 'Zu spät', '', .9, '#ffb9a8'); this.sag(g, 'eilweg' + s.eilZahl, SPRUCH.eilweg); g.sound('ooh', { vol: .3 }); } return; }
    if (s.phase !== 'fahrt' || s.eilZahl >= 2 || !s.aktiv || b.last < 1 || s.heim || g.left < 45 || s.luftzeit < (s.eilZahl ? 82 : 30) || (s.eilPause -= dt) > 0 || s.zd < 90) return; s.eilPause = .4;
    const v = Math.hypot(b.vx, b.vz); if (v < 6) return; const T = s.eilZahl ? 9 : 10.5; for (let n = 0; n < 10; n++) { const q = (n % 2 ? 1 : -1) * (14 + Math.random() * 32), a = v * T - 20 + Math.random() * 45, x = b.x + b.vx / v * a - b.vz / v * q, z = b.z + b.vz / v * a + b.vx / v * q, y = W.height(x, z); if (y > b.y - 25 || W.waterLevel(x, z) != null && W.waterLevel(x, z) > y - .2 || W.buildingAt?.(x, z) || W.collideCircle(x, z, 6.5, y, 6, .5).hit || Math.abs(W.height(x + 7, z) - y) + Math.abs(W.height(x, z + 7) - y) > 1.6 || s.ziele.some((o) => Math.hypot(o.x - x, o.z - z) < 70) || Math.hypot(WIESE.x - x, WIESE.z - z) < 90 || Math.abs(z - STROM.z) < 40) continue;
      const [text, name] = EIL[(s.eilWahl = (s.eilWahl ?? Math.random() * EIL.length | 0) + 1) % EIL.length]; s.eil = { x, y, z, r: [4.5, 9, 16], t: EILZEIT, name, sy: null }; s.eilZahl++; s.eilRest = 0; this.eilZeigen(g, true); g.sound('whistle', { vol: .5, rate: 1.2 }); g.sound('chime', { vol: .6 }); s.gesagt.delete('eil'); s.rede = null; s.redeT = 0; this.sag(g, 'eil', text); this.einmal(g, 'eil', 'Eilpost! Der <b>rote Brief</b> am Turm zeigt die Höhe dorthin. Umweg oder nicht?', 5); return; }
  },
  eilDa(g, q, e) {
    const s = g.s, p = q.p, d = Math.hypot(p.x - e.x, p.z - e.z), i = d <= e.r[0] ? 0 : d <= e.r[1] ? 1 : 2, n = [400, 250, 150][i] + Math.max(0, Math.ceil(e.t)) * 5; q.an = false; q.m.visible = false; s.eil = null; s.eilRest = 5; s.eilTreffer = (s.eilTreffer ?? 0) + 1; g.score(n); s.eilRing.u.blitz.value = 1.4; s.eilVolk.jubel?.(4.5);
    s.fx.wirf('briefe', p.x, e.y + 1, p.z, 34, 10); s.fx.wirf('konfetti', p.x, e.y + 1.5, p.z, 40, 12); g.sound('levelup', { vol: .8, rate: 1.12 }); g.sound('cheer', { pos: { x: e.x, y: e.y, z: e.z }, vol: 1 }); s.hud.zahl(p.x, e.y + 5, p.z, `+${n}`, i ? 'Eilpost!' : 'Eilpost, Volltreffer!', 1.5, '#ffd23a'); if (i === 0) s.zeitlupe = .5; this.sag(g, 'eilda' + s.eilZahl, SPRUCH.eil, .5);
  },
  hinweise(g) {
    const s = g.s, b = s.b, z = s.aktiv; if (s.phase !== 'fahrt') return; const d = s.zd ?? 1e9;
    if (z && s.luftzeit > 5) this.einmal(g, 'stern', 'Bring die <b>weiße Linie</b> auf den <b>Stern</b>: Diese Höhe trägt zum Ziel. <kbd>Leertaste</kbd> hoch, <kbd>Shift</kbd> runter.', 9); if (z && d < z.r[2] * 2.2 && b.last === SAECKE) this.einmal(g, 'wurf', 'Fadenkreuz im Ring? <kbd>F</kbd> <b>Postsack raus!</b>', 5);
    if (b.gas < 25) this.sag(g, 'gas', SPRUCH.gas); if (b.y > F.Y0 + 138) this.sag(g, 'hoch', SPRUCH.hoch); if (b.gas <= 0) this.einmal(g, 'leer', 'Gas alle. Ab jetzt geht es nur noch nach unten.', 4);
    if (!z && Math.hypot(b.x - WIESE.x, b.z - WIESE.z) < 520) this.einmal(g, 'landung', 'Das Fadenkreuz zeigt jetzt, wo ihr <b>aufsetzt</b>. Liegt es auf der Wiese: <kbd>Shift</kbd> und runter.', 7); if (!z && d < WIESE.r[1] && b.y > s.kreuzY + 30) this.einmal(g, 'jetzt', '<kbd>Shift</kbd> halten: <b>Jetzt sinken!</b> Kurz vorm Boden bremsen.', 5);
  },
  schilder(g) {
    const s = g.s, b = s.b, H = s.hud, spielt = s.phase === 'boden' || s.phase === 'fahrt', weit = (x, z) => `${Math.round(Math.hypot(x - b.x, z - b.z) / 5) * 5} m`;
    for (const z of [s.aktiv, ...s.ziele.filter((q) => q !== s.aktiv)]) { if (!z) continue; const an = z === s.aktiv; if (z.offen) H.liste(z.id, an ? 'jetzt' : z.vorbei && !an ? 'nix' : '', an ? weit(z.x, z.z) : ''); H.schild(z.id, z.x, z.oben + (z.hoch ? 9 : 13), z.z, spielt && (z.offen && !z.vorbei || an) ? z.name : null, weit(z.x, z.z), an ? '' : 'neben'); z.licht.u.an.value += ((z.offen ? an ? 1 : .35 : 0) - z.licht.u.an.value) * .08; z.ring.u.an.value += ((z.offen ? 1 : .25) - z.ring.u.an.value) * .08; z.licht.mesh.visible = z.licht.u.an.value > .01; }
    { const e = s.eil; H.schild('eil', e?.x ?? 0, (e?.y ?? 0) + 11, e?.z ?? 0, spielt && e ? `Eilpost: ${e.name}` : null, e ? `noch ${Math.max(0, Math.ceil(e.t))} s` : '', 'eil'); }
    H.schild('wiese', WIESE.x, s.kreuzY + 12, WIESE.z, spielt && (!s.aktiv || Math.hypot(b.x - WIESE.x, b.z - WIESE.z) < 420) ? 'Landekreuz' : null, weit(WIESE.x, WIESE.z), s.aktiv ? 'neben' : ''); if (spielt) H.liste('landung', s.aktiv ? '' : 'jetzt', s.aktiv ? '' : weit(WIESE.x, WIESE.z));
  },

  // --- Ende ---
  nacht(g) {
    const s = g.s, b = s.b; if (s.phase !== 'fahrt' && s.phase !== 'boden') return;
    if (s.phase === 'fahrt' && !s.nachspiel && b.y - s.boden(b.x, b.z) < 42) { s.nachspiel = true; g.timer(10, () => this.nacht(g)); g.ctx.ui.banner({ de: 'Letztes Licht!' }, { de: 'Zehn Sekunden. Runter jetzt!' }, { ms: 1500 }); g.sound('go', { vol: .5 }); return; } // wer schon fast unten ist, darf fertig landen
    if (s.phase === 'boden') { s.phase = 'ende'; s.ende = .5; s.text = 'Sonne weg, Ballon noch da. Das nennt man Zelten.'; return; } s.hud.tipp('Sonne weg. Bolle übernimmt und sucht im Dunkeln eine Wiese.', 4); g.ctx.ui.banner({ de: 'Sonne weg!' }, { de: 'Nachtlandung, ohne Punkte' }, { ms: 1800 }); g.sound('owl'); s.phase = 'ende'; s.ende = 2.6; s.text = 'Zu spät gelandet: keine Punkte für die Landung. Dafür kennt ihr jetzt alle Sterne.'; },
  gelandet(g) {
    const s = g.s, b = s.b, H = s.hud; if (s.phase === 'ende') return; const d = Math.hypot(b.x - WIESE.x, b.z - WIESE.z), wl = g.world.waterLevel(b.x, b.z), v = s.letzterStoss ?? 1; let p = 0, t = ''; g.sound('thud', { vol: .4 }); const rest = s.nachspiel ? 0 : g.left ?? 0; g.left = null; g.hud('time', null);
    if (s.aufKahn(b.x, b.z)) { p = 700; t = 'Auf dem Kahn gelandet! Der Kapitän kassiert Liegegebühr.'; } else if (wl != null && b.y <= wl + .3) { t = SPRUCH.wasser[0]; g.sound('splash'); s.fx.wirf('konfetti', b.x, b.y, b.z, 20, 5); }
    else if (d <= WIESE.r[2]) { const i = d <= WIESE.r[0] ? 0 : d <= WIESE.r[1] ? 1 : 2; p = [500, 350, 200][i]; t = ['Mitten aufs Kreuz.', 'Saubere Landung.', 'Auf der Wiese. Reicht.'][i]; if (v < 2.4) { p += 100; t += ' Butterweich!'; } else if (v > 4.6) t += ' Bolles Stulle hat es nicht geschafft.'; p += Math.min(30, Math.round(rest)) * 5 + Math.round(b.gas) * 2; t += `${s.nachspiel ? ' Im allerletzten Licht' : ` Restlicht ${Math.round(rest)} s`}, Gas ${Math.round(b.gas)} %.`; s.wieseRing.u.blitz.value = 1; }
    else if (g.world.ground(b.x, b.z, b.y + 1, .5).kind === 'building') { p = 120; t = 'Dachlandung. Der Hausmeister sucht schon das Formular dafür.'; } else if (d < 100) { p = 120; t = `${Math.round(d - WIESE.r[2])} m neben der Wiese. Die Kuchentafel zieht um, zu euch.`; } else { p = b.z > 400 ? 80 : 40; t = b.z > 400 ? 'Irgendwo in der Wiese. Die Kuchentafel läuft euch entgegen.' : 'Notlandung mitten in der Stadt. Bolle schreibt dir einen Strafzettel.'; }
    if (p) { g.score(p); H.zahl(b.x, b.y + 5, b.z, `+${p}`, 'Landung', 1.6, '#ffe08a'); } H.liste('landung', 'ok', p); s.text = t; s.phase = 'ende'; s.ende = 3.4; s.landeP = p; g.sound(p >= 350 ? 'fanfare' : p ? 'success' : 'ooh', { vol: .7 }); if (p) { g.sound('cheer', { vol: .9 }); g.sound('cork', { vol: .7 }); s.volk.jubel(6); s.fx.wirf('konfetti', b.x, b.y + 3, b.z, 70, 10); } if (p >= 350) s.zeitlupe = .5; s.bolle.play('cheer'); s.ich?.play?.('cheer'); for (const q of s.leute) if (q !== s.bolle) q.play('cheer'); H.tippWeg(); g.ctx.audio.music(null);
  },
  abrechnen(g) { const s = g.s, p = g.points ?? 0; g.ctx.time.scale = 1; s.phase = 'aus'; if (p <= 0) return g.fail({ de: 'Einmal hoch, einmal runter, nichts zugestellt. Streng genommen war das ein Hüpfer.' }); const m = this.score.medals.filter((v) => p >= v).length; g.finish(p, { text: { de: `${s.text} ${TITEL[m]}` } }); },

  // --- Bild und Ton ---
  kahnSetzen(g, t) { const s = g.s, k = kahnOrt(t, s.k), z = s.z.kahn, o = s.kahnBau.object3d; o.position.set(k.x, s.wasserY + Math.sin(t * .7) * .06, k.z); o.rotation.set(Math.sin(t * .5) * .004, k.kurs, Math.sin(t * .63) * .008); z.x = k.x; z.z = k.z; z.ring.mesh.position.set(k.x, z.oben + 1.35, k.z); z.licht.mesh.position.set(k.x, z.oben, k.z); },
  luft(g, dt) {
    const s = g.s, b = s.b, w = F.wind(12, WIESE.z, s.bodenwind ??= {}); s.baender.tick(dt, b.x, b.y, b.z, g.world.height(b.x, b.z)); s.rauch.tick(dt); s.luftballons.tick(dt); s.kraniche.tick(dt, b.x, b.z); s.kollegen.tick(dt, b.x, b.z); s.post.tick(dt); s.fx.tick(dt); s.leitung.tick(dt); s.wiese.tick(dt, w.x, w.z); s.martin.tick(dt); s.martin.blick.y = Math.hypot(b.x - s.z.schwan.x, b.z - s.z.schwan.z) < 90 ? Math.atan2(-(b.x - s.z.schwan.x), -(b.z - s.z.schwan.z)) : .6;
    for (const z of s.ziele) { z.ring.u.t.value += dt; z.ring.u.blitz.value *= Math.exp(-dt * 2.2); z.licht.u.t.value += dt; z.volk?.tick(dt); } s.volk.tick(dt); s.kreuzLicht.u.t.value += dt; s.wieseRing.u.t.value += dt; s.wieseRing.u.blitz.value *= Math.exp(-dt * 2); s.wieseRing.u.an.value = s.kreuzLicht.u.an.value = s.aktiv === undefined || s.aktiv ? .35 : 1;
    for (const p of s.leute) p.update(dt);
  },
  toene(g) { const s = g.s, b = s.b, v = (h, x) => h?.setVolume?.(x); v(s.feuer, s.an * .85); v(s.zisch, b.ventil ? .3 : 0); v(s.windTon, .06 + Math.min(.2, Math.abs(b.vy) * .03)); if (b.brennt && !s.brannte) g.sound('whoosh', { vol: .35, rate: .7 }); s.brannte = b.brennt; },
  zeichnen(g, dt) {
    const s = g.s, b = s.b, { ctx } = g, B = s.ballon; B.gruppe.position.set(b.x, b.y, b.z); B.tick(dt, s.ax ?? 0, s.az ?? 0, s.an, ctx.sky?.night ?? .5); if (s.kam) { let w = -s.kam.kurs - B.huelle.rotation.y * 180 / Math.PI; w = ((w % 180) + 270) % 180 - 90; B.huelle.rotation.y += w * Math.PI / 180 * Math.min(1, dt * .35); } // die Hülle dreht sich träge mit, damit man die Schrift lesen kann
    if (s.phase === 'ende' && s.landeP != null) B.huelle.rotation.z += (.04 - B.huelle.rotation.z) * dt;
    const P = ctx.player; if (P) { s.v.set(-.55, .1, -.2); B.korb.updateWorldMatrix(true, false); B.korb.localToWorld(s.v); P.pos.copy(s.v); const h = -(s.kam?.kurs ?? 0) * Math.PI / 180; P.heading = h; if (P.object3d) { P.object3d.position.copy(s.v); P.object3d.rotation.set(0, h, 0); } if (!g.running) P.person?.update?.(dt); }
    const an = s.phase === 'fahrt', bo = an ? s.boden(b.x, b.z) : b.y; s.schatten.visible = s.lot.visible = an && b.y - bo > 3; if (s.schatten.visible) { s.schatten.position.set(b.x, bo + .25, b.z); s.schatten.scale.setScalar(5 + (b.y - bo) * .03); const p = s.lot.geometry.attributes.position; p.setXYZ(0, b.x, b.y, b.z); p.setXYZ(1, b.x, bo, b.z); p.needsUpdate = true; }
    s.visier.visible = an && (b.last > 0 || !s.aktiv) && s.fall?.x != null && b.y - bo > 6; if (s.visier.visible) { const f = s.fall, d = ctx.camera.position.distanceTo(s.v.set(f.x, f.y, f.z)), e = s.eil && Math.hypot(f.x - s.eil.x, f.z - s.eil.z) < s.eil.r[2] ? s.eil : null, z = e ?? s.aktiv ?? WIESE, r = Math.hypot(f.x - z.x, f.z - z.z), treff = r < z.r[2]; s.visier.position.set(f.x, f.y + .4, f.z); s.visier.scale.setScalar(Math.max(2.2, d * .03) * (treff ? 1.12 + .1 * Math.sin(s.t * 14) : 1)); s.visier.rotation.y += dt * (treff ? 3 : .4); s.visierMat.color.set(!treff ? '#ffffff' : r < z.r[0] ? '#ffd23a' : r < z.r[1] ? '#a8f07a' : '#ffffff'); if (treff && r < z.r[0] && !s.imKern) g.sound('tick', { vol: .6 }); s.imKern = treff && r < z.r[0]; }
    s.spur.visible = an && s.kam.korb < .3; if (an && s.punkte.length) { for (let i = 0; i < 26; i++) { const p = s.punkte[i], k = 1 - i / 28, z = p[1] <= g.world.height(p[0], p[2]) + .1 && i ? .6 : 1; s.M.makeScale(k * .75 * z, k * .75 * z, k * .75 * z).setPosition(p[0], p[1] + .6, p[2]); s.spur.setMatrixAt(i, s.M); s.spur.setColorAt(i, L.schichtFarbe(p[1] + 6, s.farbe)); } s.spur.instanceMatrix.needsUpdate = s.spur.instanceColor.needsUpdate = true; }
  },
  kamera(g, c, dt) {
    const s = g.s, b = s.b, k = s.kam, { input } = g, real = Math.min(.05, g.ctx.time.real), z = s.aktiv, spielt = s.phase === 'boden' || s.phase === 'fahrt';
    // Blickrichtung: zum Ziel, von Hand verdrehbar
    if (g.running) { const lx = (input.gamepad ? input.look.x : 0) * .16 + input.axis('x') * 85 * real; if (Math.abs(lx) > .01) { k.dreh = wrap(k.dreh + lx); k.ruhe = 0; } else k.ruhe += real; if (k.ruhe > 1.6) k.dreh *= Math.exp(-real * 2.2); }
    const tx = z ? z.x : WIESE.x, tz = z ? z.z : WIESE.z, dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz); if (s.phase === 'warten') k.kurs = 150 + Math.sin(performance.now() * .00012) * 26; else if (d > 14 && spielt) k.kurs += wrap(Math.atan2(dx, -dz) * 180 / Math.PI - k.kurs) * (1 - Math.exp(-real * (d > 40 ? 1.5 : .5))); else if (s.phase === 'ende') k.kurs += real * 16;
    const nah = spielt && s.phase === 'fahrt' ? F.glatt(z ? 195 : 200, z ? 95 : 60, d) : 0; k.nah += (nah - k.nah) * (1 - Math.exp(-real * 1.6)); k.korb += ((k.korbAn && spielt ? 1 : 0) - k.korb) * (1 - Math.exp(-real * 6));
    const a = (k.kurs + k.dreh) * Math.PI / 180, fx = Math.sin(a), fz = -Math.cos(a), n = k.nah, warten = s.phase === 'warten' || s.phase === 'ende', hoehe = b.y - g.world.height(b.x, b.z), R = warten ? 34 : 50 - 15 * n, neig = warten ? .06 : F.glatt(4, 40, hoehe) * .1 + .1; // n: nah am Ziel rutscht die Kamera unter die Hülle, damit der Ballon das Ziel nicht verdeckt
    const P = s.v.set(b.x - fx * R * Math.cos(neig), b.y + (warten ? 5 : (9 + Math.sin(neig) * R) * (1 - n) + n * 1.5) + (warten ? Math.sin(neig) * R : 0), b.z - fz * R * Math.cos(neig)), boden = g.world.ground(P.x, P.z, P.y + 6, 6).y; P.y = Math.max(P.y, boden + 3.2); const Z = s.v2.set(b.x + fx * (4 + n * 26), b.y + (warten ? 11 : 7) - n * (8 + 20 * F.glatt(2, 34, hoehe)), b.z + fz * (4 + n * 26));
    if (k.korb > .001) { const f = s.fall, q = k.korb; P.lerp(s.v3.set(b.x + fx * 1.75, b.y + 1.75, b.z + fz * 1.75), q); Z.lerp(s.v3.set(f ? b.x + (f.x - b.x) * .75 + fx * 6 : b.x + fx * 20, f ? f.y : b.y - 20, f ? b.z + (f.z - b.z) * .75 + fz * 6 : b.z + fz * 20), q); }
    if (!k.da) { k.pos.copy(P); k.blick.copy(Z); k.da = true; } const e = 1 - Math.exp(-real * 9); k.pos.lerp(P, e); k.blick.lerp(Z, e); if (k.pos.distanceToSquared(P) > 2500) k.pos.copy(P); c.position.copy(k.pos); c.lookAt(k.blick); const fov = 58 + k.korb * 8; if (Math.abs(c.fov - fov) > .05) { c.fov = fov; c.updateProjectionMatrix(); }
  },

  stop(g) { const s = g.s, { ctx } = g; s.zu = true; ctx.time.scale = 1; ctx.audio.music(null); if (ctx.player?.mode === 'free') ctx.player.mode = 'foot'; s.ich?.play?.('idle'); for (const o of s.weg ?? []) o.weg?.(); for (const o of s.eigen ?? []) o.dispose(); s.spur?.dispose(); },
};
