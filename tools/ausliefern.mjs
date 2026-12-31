// Baut die fertige Webseite nach dist/ und prüft sie. Ein Befehl, danach kann der Ordner auf jeden Webserver.
//   node tools/ausliefern.mjs              bauen, Startseite dazulegen, prüfen, Zusammenfassung
//   node tools/ausliefern.mjs --pruefen    nur den vorhandenen Ordner dist/ prüfen
//   node tools/ausliefern.mjs --zeigen     danach unter http://localhost:5191/elbside/ ansehen (mit --pruefen ohne neuen Bau)
// Weitere: --nach <Ordner> (statt dist), --port <Nummer>
// Zusätzlich zu „vite build": dist/data/*.pak (Gelände und Bäume, stark verkleinert), Ladeplan in dist/index.html (was der Start braucht, mit Größen; gelesen vom Lader dort), dist/home/, dist/lizenzen.txt (LICENSE und die Lizenztexte der Pakete), Häuserkacheln ohne Betriebsnamen und OSM-Nummern.
import { build } from 'vite'; import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'; import { readFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib'; import { spawnSync } from 'node:child_process'; import { createServer } from 'node:http'; import { dirname, extname, join, normalize, relative, resolve, sep } from 'node:path'; import { fileURLToPath } from 'node:url'; import { homedir, userInfo } from 'node:os';

const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), o = {}; for (let i = 2; i < process.argv.length; i++) if (process.argv[i].startsWith('--')) { const k = process.argv[i].slice(2), n = process.argv[i + 1]; o[k] = n && !n.startsWith('--') ? process.argv[++i] : true; }
const DIST = resolve(WURZEL, typeof o.nach === 'string' ? o.nach : 'dist'), PORT = +(o.port ?? 5191), MB = (b) => (b / 1e6).toFixed(1).replace('.', ',') + ' MB', TEXT = new Set(['.html', '.js', '.css', '.json', '.svg', '.txt']);
const dateien = (d) => readdirSync(d, { withFileTypes: true, recursive: true }).filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)), kurz = (f) => relative(DIST, f).split(sep).join('/');
/** Größe auf der Leitung, wie GitHub Pages ausliefert: Texte gzip, alles andere unverändert */
const netz = (f, b = readFileSync(f)) => TEXT.has(extname(f)) ? gzipSync(b, { level: 6 }).length : b.length;

// ---------------------------------------------------------------- Startbilder: halb so feine Luftbilder für das erste Bild
const BILDER = { 'ortho.webp': ['ortho_start.webp', 2560, 1920], 'ortho_center.webp': ['ortho_center_start.webp', 2048, 1536] };
/** public/data/start.json merkt sich, zu welcher Größe des Originals das Startbild gehört. Passt es nicht mehr, wird es neu gerechnet (Pillow in tools/geo/.venv oder python3). */
function startbilder() {
  const D = join(WURZEL, 'public/data'), M = join(D, 'start.json'); let merk = {}; try { merk = JSON.parse(readFileSync(M, 'utf8')); } catch { /* neu */ } let anders = false; const gut = {};
  for (const [von, [zu, w, h]] of Object.entries(BILDER)) {
    if (!existsSync(join(D, von))) continue; const n = statSync(join(D, von)).size; if (merk[von] === n && existsSync(join(D, zu))) { gut[von] = zu; continue; }
    const py = [join(WURZEL, 'tools/geo/.venv/bin/python'), 'python3'].find((p) => spawnSync(p, ['-c', 'import PIL']).status === 0), r = py && spawnSync(py, ['-c', `import sys\nfrom PIL import Image\nImage.MAX_IMAGE_PIXELS=None\na,b,w,h=sys.argv[1:]\nImage.open(a).convert('RGB').resize((int(w),int(h)),Image.LANCZOS).save(b,quality=72,method=5)`, join(D, von), join(D, zu), String(w), String(h)], { stdio: 'inherit' });
    if (r?.status === 0) { merk[von] = n; anders = true; gut[von] = zu; } else console.warn(`! ${zu} fehlt oder ist veraltet, und Python mit Pillow ist nicht da. Der Start lädt dann das große Bild ${von}.`);
  }
  if (anders) writeFileSync(M, JSON.stringify(merk) + '\n'); return gut;
}

// ---------------------------------------------------------------- Packen (Gegenstück: auspacken() in index.html)
const zz = (d) => { d = d << 16 >> 16; return (d << 1 ^ d >> 31) & 65535; };
function packen(b, art, w) {
  const a = new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = a.length, u = Buffer.alloc(n * 2), setz = (k, d) => { const z = zz(d); u[k] = z & 255; u[k + n] = z >> 8; };
  if (art === 'relief') for (let k = 0; k < n; k++) { const i = k % w; setz(k, a[k] - (k < w ? i ? a[k - 1] : 0 : i ? a[k - 1] + a[k - w] - a[k - w - 1] : a[k - w])); }
  else { const m = n / 4; for (let c = 0, k = 0; c < 4; c++) for (let i = 0, v = 0; i < m; i++, k++) { const x = a[i * 4 + c]; setz(k, c < 2 ? x - v : x); v = x; } } return gzipSync(u, { level: 9 });
}
function entpacken(p, art, w) {
  const u = gunzipSync(p), n = u.length >> 1, a = new Int16Array(n), d = (k) => { const z = u[k] | u[k + n] << 8; return z >>> 1 ^ -(z & 1); };
  if (art === 'relief') for (let k = 0; k < n; k++) { const i = k % w; a[k] = d(k) + (k < w ? i ? a[k - 1] : 0 : i ? a[k - 1] + a[k - w] - a[k - w - 1] : a[k - w]); }
  else { const m = n / 4; for (let c = 0, k = 0; c < 4; c++) for (let i = 0, v = 0; i < m; i++, k++) { v = c < 2 ? v + d(k) : d(k); a[i * 4 + c] = v; } } return Buffer.from(a.buffer);
}

// ---------------------------------------------------------------- Bauen
/** Fehler, die nur beim Bauen zu sehen sind: Quelltexte, die währenddessen gespeichert wurden (dann steckt womöglich ein halber Stand drin), und Dateien aus import.meta.glob, die in keinem Programmteil stecken (drin = Pfade aller eingebauten Quelltexte). Ein eigener Teil ist nicht nötig: Was mehrere brauchen, legt der Bau in einen gemeinsamen. */
function bauFehler(man, drin, seit) {
  const S = join(WURZEL, 'src'), alle = dateien(S), pfad = (f) => relative(WURZEL, f).split(sep).join('/'), aus = [];
  const neu = [join(WURZEL, 'index.html'), ...alle].filter((f) => statSync(f).mtimeMs > seit).map(pfad); if (neu.length) aus.push(`Während des Bauens geändert: ${neu.slice(0, 6).join(', ')}${neu.length > 6 ? ` und ${neu.length - 6} weitere` : ''}. Bitte noch einmal bauen.`);
  for (const f of alle.filter((n) => n.endsWith('.js'))) for (const [, a] of readFileSync(f, 'utf8').matchAll(/import\.meta\.glob\(\s*(\[[^\]]*\]|'[^']*')(?!\s*,\s*\{[^}]*eager: true)/g)) { // eager steckt fest im Programmteil, einen eigenen gibt es dann nicht
    const m = [...a.matchAll(/'(!?)\.\/([^']+)'/g)].map(([, n, g]) => [n, new RegExp('^' + g.replace(/[.+]/g, '\\$&').replace(/\*/g, '[^/]*') + '$')]), O = dirname(f), rel = (g) => relative(O, g).split(sep).join('/');
    const soll = alle.filter((g) => m.some(([n, r]) => !n && r.test(rel(g))) && !m.some(([n, r]) => n && r.test(rel(g)))), weg = soll.filter((g) => !man[pfad(g)] && !drin.has(pfad(g))); if (weg.length) aus.push(`${pfad(f)}: ${weg.length} von ${soll.length} Dateien fehlen im Bau (${weg.slice(0, 4).map(rel).join(', ')} …)`);
  } return aus;
}
/** Die MIT- und die Apache-Lizenz verlangen, dass ihr Text mitkommt; der Bau wirft ihn beim Verkleinern weg. */
function lizenzen() {
  const P = JSON.parse(readFileSync(join(WURZEL, 'package.json'), 'utf8')).dependencies ?? {}, teile = Object.keys(P).map((n) => { const d = join(WURZEL, 'node_modules', n), p = JSON.parse(readFileSync(join(d, 'package.json'), 'utf8')), f = readdirSync(d).find((x) => /^licen[cs]e/i.test(x)); if (!f) throw new Error(n + ': kein Lizenztext im Paket'); return `${n} ${p.version} (${p.license})\n\n${readFileSync(join(d, f), 'utf8').trim()}`; });
  writeFileSync(join(DIST, 'lizenzen.txt'), [readFileSync(join(WURZEL, 'LICENSE'), 'utf8').trim(), ...teile].join('\n\n' + '='.repeat(78) + '\n\n') + '\n');
}
/** Häuserkacheln: Name (n) und OSM-Nummer (o) liest das Spiel nicht, unter den Namen sind auch Praxen und Inhaber. Schilder und Karte nehmen poi.json. */
function schlank() { const O = join(DIST, 'data/buildings'); for (const n of readdirSync(O)) if (/^\d+_\d+\.json$/.test(n)) { const d = JSON.parse(readFileSync(join(O, n), 'utf8')); for (const b of d.b ?? []) { delete b.n; delete b.o; } writeFileSync(join(O, n), JSON.stringify(d)); } }
/** Kleine Betriebe, die den vollen Namen einer Person tragen: In der veröffentlichten Fassung steht nur das Gewerbe auf Schild und Karte. */
const OHNE_PERSON = [['Anja Geese', 'Nageldesign'], ['Wolfgang Quarg', 'Autolackierwerkstatt'], ['H. Gnauck', 'Elektrofachhandel & Einbauküchen'], ['Stephen Painter', 'Geigen- und Gitarrenbau'], ['Ralf Wunderlich', 'TV & Video'], ['Samuel Kopsch', 'Autowerkstatt'], ['Matthias Derda', 'Tabakbörse'], ['Olaf Klietsch', 'Apotheke im Ärztehaus an der Christuskirche'], ['Birgit Raffael', 'Bäckerei'], ['Steffen Ahrens', 'Landbäckerei']];
function ohnePerson() { const f = join(DIST, 'data/poi.json'), d = JSON.parse(readFileSync(f, 'utf8')); for (const p of d.poi ?? []) { const q = p.n && OHNE_PERSON.find(([wer]) => p.n.includes(wer)); if (q) p.n = q[1]; } writeFileSync(f, JSON.stringify(d)); }
async function bauen() {
  const bilder = startbilder(), M = join(DIST, '.vite/manifest.json'), seit = Date.now();
  const bau = await build({ root: WURZEL, logLevel: 'warn', build: { outDir: DIST, emptyOutDir: true, manifest: true, chunkSizeWarningLimit: 5000 } });
  // Welche Programmteile lädt der Start? Einstieg -> Systeme -> was Systeme beim Aufbau holen (Spiele, Kapitel, Wahrzeichen, Fahrzeuge). Tiefer Liegendes und die Ausweichteile kommen erst bei Bedarf.
  const man = JSON.parse(readFileSync(M, 'utf8')), drin = new Set([bau].flat().flatMap((b) => b.output ?? []).flatMap((c) => c.moduleIds ?? Object.keys(c.modules ?? {})).map((f) => relative(WURZEL, f.split('?')[0]).split(sep).join('/'))), fehler = bauFehler(man, drin, seit), js = new Set(), tief = new Map(), spaet = new Set(), SPAETER = /rapier|roads-werk\b|map-worker|\/mission-/;
  const geh = (k, t) => { if (SPAETER.test(k) || (tief.get(k) ?? 99) <= t) return; tief.set(k, t); const c = man[k]; if (!c) return; js.add(c.file); for (const i of c.imports ?? []) geh(i, t); if (t < 2) for (const i of c.dynamicImports ?? []) geh(i, t + 1); }; geh('index.html', 0);
  const rest = (k, da = new Set()) => { const c = man[k]; if (!c || da.has(k)) return; da.add(k); for (const f of [...(js.has(c.file) ? [] : [c.file]), ...(SPAETER.test(k) ? c.css ?? [] : [])]) spaet.add(f); for (const i of [...c.imports ?? [], ...c.dynamicImports ?? []]) rest(i, da); }; rest('index.html'); // alles Übrige lädt der Lader nach dem ersten Bild im Hintergrund, das Größte (Rapier) zuletzt
  rmSync(join(DIST, '.vite'), { recursive: true }); lizenzen(); schlank(); ohnePerson();
  // Daten: gepackte Fassungen, Startbilder, die 16 Häuserkacheln rund um den Markt
  const D = (n) => join(DIST, 'data', n), fassung = {}; for (const [von, zu, art, w] of [['terrain.bin', 'terrain.pak', 'relief', 2561], ['trees.bin', 'trees.pak', 'spalten']]) { if (!existsSync(D(von))) continue; const b = readFileSync(D(von)), p = packen(b, art, w); if (!entpacken(p, art, w).equals(b)) throw new Error(zu + ' lässt sich nicht fehlerfrei auspacken'); writeFileSync(D(zu), p); fassung['data/' + von] = ['data/' + zu, art, ...(w ? [w] : [])]; }
  for (const [von, zu] of Object.entries(bilder)) fassung['data/' + von] = ['data/' + zu];
  const start = ['terrain.bin', 'roads.json', 'water.json', 'ground.png', 'poi.json', 'rail.json', 'meta.json', 'buildings/index.json', 'ortho_center.webp', 'ortho.webp', 'trees.bin', 'tueren.bin']; for (let x = 8; x < 12; x++) for (let z = 6; z < 10; z++) start.push(`buildings/${x}_${z}.json`);
  const posten = (f) => { const b = readFileSync(join(DIST, f)); return [f, b.length, netz(f, b)]; }, plan = { fassung, daten: start.map((n) => fassung['data/' + n]?.[0] ?? 'data/' + n).filter((f) => existsSync(join(DIST, f))).map(posten), js: [...js].filter((f) => existsSync(join(DIST, f))).map(posten), spaeter: [...spaet].filter((f) => existsSync(join(DIST, f))).sort((a, b) => statSync(join(DIST, a)).size - statSync(join(DIST, b)).size) };
  const H = join(DIST, 'index.html'), h = readFileSync(H, 'utf8'); if (!h.includes('<!--plan-->')) throw new Error('index.html: Platzhalter <!--plan--> fehlt'); writeFileSync(H, h.replace('<!--plan-->', () => `<link rel="license" href="lizenzen.txt">\n<script type="application/json" id="plan">${JSON.stringify(plan)}</script>`));
  cpSync(join(WURZEL, 'home'), join(DIST, 'home'), { recursive: true, filter: (f) => !/\.DS_Store$/.test(f) });
  const S = join(DIST, 'home/index.html'); writeFileSync(S, readFileSync(S, 'utf8').replace(/^[ \t]*<figure data-bild="([^"]+)".*<\/figure>\n/gm, (z, b) => existsSync(join(DIST, 'home', b)) ? z : '').replace('(Apache 2.0).</p>', '(Apache 2.0). <a href="../lizenzen.txt">Lizenztexte</a></p>')); /* Bilder, die es nicht gibt, gar nicht erst suchen (sonst 404 in der Konsole). Die Lizenztexte gibt es nur im Bau, darum kommt ihr Link erst hier dazu. */ return fehler;
}

// ---------------------------------------------------------------- Prüfen
function pruefen(fehler = []) {
  const F = dateien(DIST), hinweis = [], da = new Set(F.map(kurz)), html = readFileSync(join(DIST, 'index.html'), 'utf8'), plan = JSON.parse(/<script type="application\/json" id="plan">(.*?)<\/script>/s.exec(html)?.[1] ?? 'null');
  if (!plan) fehler.push('Der Ladeplan in index.html fehlt.'); else for (const f of [...plan.daten, ...plan.js].map(([f]) => f).concat(plan.spaeter ?? [])) if (!da.has(f)) fehler.push(`Im Ladeplan, aber nicht da: ${f}`);
  for (const [f, muster] of [['index.html', /(?:src|href)="(?!https?:|data:|#|mailto:)([^"]+)"/g], ['home/index.html', /(?:src|href)="(?!https?:|data:|#|mailto:)([^"#?]+)/g]]) { if (!da.has(f)) { fehler.push(f + ' fehlt'); continue; } for (const [, z] of readFileSync(join(DIST, f), 'utf8').replace(/<!--.*?-->/gs, '').matchAll(muster)) { if (z.startsWith('/')) fehler.push(`${f}: fester Pfad ${z}, läuft nicht im Unterordner`); else { const p = normalize(join(dirname(f), z)).split(sep).join('/'); if (!da.has(p) && !da.has((p === '.' || p === './' ? '' : p.replace(/\/?$/, '/')) + 'index.html')) (f.startsWith('home') && /^home\/img\//.test(p) ? hinweis : fehler).push(`${f}: ${z} gibt es nicht`); } } }
  const quell = F.filter((f) => /assets.*\.js$/.test(f)), namen = new Set(quell.map((f) => f.split(sep).pop())); let worker = 0;
  for (const f of quell) { const s = readFileSync(f, 'utf8'); if (/["'`]\/(data|src|assets|home)\//.test(s)) fehler.push(`${kurz(f)}: fester Pfad ${/["'`]\/(data|src|assets|home)\/[^"'`]*/.exec(s)[0]}`); for (const [, z] of s.matchAll(/(?:\bimport\(|\bfrom|\bimport)\s*["'`]\.\/([\w.-]+\.js)["'`]/g)) if (!namen.has(z)) fehler.push(`${kurz(f)}: ${z} fehlt`); for (const [, z] of s.matchAll(/new Worker\((?:new URL\()+["'`]([^"'`]+)/g)) { worker++; if (!namen.has(z.split('/').pop())) fehler.push(`${kurz(f)}: Worker ${z} fehlt`); } }
  for (const n of ['terrain.bin', 'roads.json', 'water.json', 'ground.png', 'poi.json', 'rail.json', 'meta.json', 'trees.bin', 'ortho.webp', 'ortho_center.webp', 'buildings/index.json']) if (!da.has('data/' + n)) fehler.push(`data/${n} fehlt`); let kacheln = 0, leer = 0; for (let x = 0; x < 20; x++) for (let z = 0; z < 15; z++) if (da.has(`data/buildings/${x}_${z}.json`)) kacheln++; else leer++; if (leer) fehler.push(`${leer} Häuserkacheln fehlen`);
  // jede Datendatei, die irgendwo im Programm beim Namen steht
  for (const f of quell) for (const [, z] of readFileSync(f, 'utf8').matchAll(/["'`]((?:[\w-]+\/)*[\w-]+\.(?:bin|json|webp|png|pak))["'`]/g)) if (!da.has(z) && !da.has('data/' + z)) fehler.push(`${kurz(f)}: ${z} gibt es nicht`);
  // Lizenzen und Quellen; nichts Persönliches; nichts von fremden Rechnern
  const liz = da.has('lizenzen.txt') ? readFileSync(join(DIST, 'lizenzen.txt'), 'utf8') : ''; for (const s of ['three.js authors', 'Apache License', 'LVermGeo ST', 'OpenStreetMap', 'ODbL']) if (!liz.includes(s)) fehler.push(`lizenzen.txt: „${s}“ fehlt`); if (da.has('home/index.html')) for (const s of ['LVermGeo ST', 'OpenStreetMap']) if (!readFileSync(join(DIST, 'home/index.html'), 'utf8').includes(s)) fehler.push(`home/index.html: Quellenangabe „${s}“ fehlt`);
  if (![...da].some((f) => f.startsWith('home/img/'))) hinweis.push('Die Startseite hat noch keine Bilder aus dem Spiel (home/img/), der Abschnitt bleibt ausgeblendet');
  if (!quell.some((f) => { const s = readFileSync(f, 'utf8'); return s.includes('LVermGeo ST') && s.includes('OpenStreetMap-Mitwirkende'); })) fehler.push('Im Spiel fehlen die Quellenangaben.');
  const ich = userInfo().username, privat = (process.env.VERCEL ? ['/vercel/path'] /* dort heißt der Benutzer selbst „vercel“, das steht auch im Zählskript; verraten würde nur der Bauordner etwas */ : [homedir(), ...(/^(runner|root|node|admin|user|build)$/.test(ich) ? [] : [ich])]).map((s) => s.toLowerCase()), LINKS = /^(www\.w3\.org|www\.openstreetmap\.org|opendatacommons\.org|www\.lvermgeo\.sachsen-anhalt\.de|www\.govdata\.de|threejs\.org|rapier\.rs|ruhrside\.com)$/;
  for (const f of F) { const s = readFileSync(f, 'latin1'), klein = s.toLowerCase(), k = kurz(f); if (privat.some((p) => klein.includes(p)) || /\/Users\/\w|[A-Z]:\\Users\\/.test(s)) fehler.push(`${k}: Benutzername oder Pfad von diesem Rechner`); if (k === 'lizenzen.txt' || !TEXT.has(extname(f))) continue;
    const post = /\w@[\w-]+\.(?:de|com|net|org|eu|io)\b/.exec(s); if (post) fehler.push(`${k}: Mailadresse …${s.slice(Math.max(0, post.index - 20), post.index + post[0].length)}`); if (/\b(?:sk-[\w-]{20,}|gh[po]_\w{30,}|AKIA[0-9A-Z]{16}|AIza[\w-]{35})\b|-----BEGIN [A-Z ]*PRIVATE KEY/.test(s)) fehler.push(`${k}: sieht aus wie ein Zugangsschlüssel`);
    const weg = new Set([...s.matchAll(/(?:https?|wss?):\/\/([\w.-]+)/g)].map((m) => m[1]).filter((h) => !LINKS.test(h))); if (weg.size) hinweis.push(`${k}: fremde Adresse ${[...weg].join(', ')}`); if (/<(?:script|img|iframe|source)[^>]+src="(?:https?:)?\/\/|<link[^>]+rel="(?:stylesheet|preload|preconnect|icon)"[^>]+href="(?:https?:)?\/\/|(?:@import|url\()\s*["']?(?:https?:)?\/\//.test(s)) fehler.push(`${k}: lädt etwas von einem fremden Rechner`); }
  let ganz = 0; for (const f of F) { const n = statSync(f).size; ganz += n; if (n > 100e6) fehler.push(`${kurz(f)} hat ${MB(n)}, GitHub nimmt höchstens 100 MB`); } if (ganz > 1e9) fehler.push('Über 1 GB, zu viel für GitHub Pages');
  const sum = (l) => l.reduce((a, [, r, n]) => [a[0] + r, a[1] + n], [0, 0]), start = plan ? sum([...plan.daten, ...plan.js]) : [0, 0], htmlN = netz('x.html', Buffer.from(html)); start[1] += htmlN; if (start[1] > 12e6) hinweis.push(`Der Start braucht ${MB(start[1])}, Ziel sind höchstens 12 MB`);
  const gruppe = (r) => { const l = F.filter((f) => r.test(kurz(f))).map((f) => [0, statSync(f).size, netz(f)]); return [l.length, ...sum(l)]; }, zeile = (n, [a, r, z]) => console.log(`  ${n.padEnd(22)} ${String(a).padStart(4)} Dateien  ${MB(r).padStart(9)}  auf der Leitung ${MB(z).padStart(8)}`);
  console.log(`\nElbside, fertige Fassung in ${relative(process.cwd(), DIST) || '.'}/ (${MB(ganz)})`); zeile('Programm', gruppe(/^assets\//)); zeile('Weltdaten', gruppe(/^data\//)); zeile('Startseite', gruppe(/^home\//));
  if (plan) console.log(`  Bis zum ersten Bild: ${plan.daten.length + plan.js.length + 1} Dateien, ${MB(start[1])} (Programm ${MB(sum(plan.js)[1])}, Daten ${MB(sum(plan.daten)[1])}). Der Rest kommt beim Spielen.`); console.log(`  Geprüft: ${quell.length} Programmteile, ${worker} Worker, ${kacheln} Häuserkacheln, alle Pfade relativ, dazu Lizenztexte, Quellen, fremde Adressen, persönliche Angaben.`);
  for (const s of hinweis) console.log('  Hinweis: ' + s); for (const s of fehler) console.log('  FEHLER: ' + s); console.log(fehler.length ? `\n${fehler.length} Fehler. So nicht ausliefern.` : '\nAlles da. Der Ordner kann so auf einen Webserver.'); return !fehler.length;
}

// ---------------------------------------------------------------- Ansehen: kleiner Server, verhält sich wie GitHub Pages (Unterordner, gzip nur für Texte)
const TYP = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg' };
export function server(ordner = DIST, port = PORT, { basis = '/elbside/', stoerung = () => 0 } = {}) {
  const log = [], t0 = Date.now(), zip = new Map(), s = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'), e = { t: Date.now() - t0, art: q.headers['sec-fetch-dest'], pfad: decodeURIComponent(u.pathname), frage: u.search, roh: 0, netz: 0, status: 200 }; log.push(e); const nein = (c) => { e.status = c; r.writeHead(c, { 'content-type': 'text/html' }).end(String(c)); }, st = stoerung(e.pfad, u.search); if (st) return nein(st);
    if (e.pfad === '/') { r.writeHead(302, { location: basis }).end(); return; } if (!e.pfad.startsWith(basis)) return nein(404); let p = normalize(e.pfad.slice(basis.length)); if (p.startsWith('..')) return nein(404); if (p === '.' || p.endsWith('/')) p += '/index.html'; const f = join(ordner, p), x = extname(f);
    try { const b = await readFile(f), h = { 'content-type': TYP[x] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }; let a = b; if (TEXT.has(x) && /gzip/.test(q.headers['accept-encoding'] ?? '')) { a = zip.get(f) ?? gzipSync(b, { level: 6 }); zip.set(f, a); h['content-encoding'] = 'gzip'; } h['content-length'] = a.length; e.roh = b.length; e.netz = a.length; r.writeHead(200, h).end(a); } catch { nein(404); }
  });
  return new Promise((ok, no) => { s.on('error', no); s.listen(port, () => ok({ log, adresse: `http://localhost:${port}${basis}`, zu: () => new Promise((a) => { s.closeAllConnections(); s.close(a); }) })); });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let vorab = []; if (!o.pruefen) { console.log('Baut …'); vorab = await bauen(); } if (!existsSync(join(DIST, 'index.html'))) { console.log(`In ${DIST} liegt noch nichts. Erst ohne --pruefen starten.`); process.exit(1); } const gut = pruefen(vorab); if (o.zeigen) { const s = await server(); console.log(`\nZum Ansehen: ${s.adresse}   (Strg+C beendet)`); } else process.exitCode = gut ? 0 : 1;
}
