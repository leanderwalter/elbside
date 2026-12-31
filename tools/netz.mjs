// Fassung für das Netz (Vercel): baut in einen eigenen Ordner neben dem Projekt, legt Vorschaubild, Vorschautexte und Kopfzeilen dazu.
//   node tools/netz.mjs                 bauen nach ../elbside-netz
//   dann: cd ../elbside-netz && vercel deploy --prod --yes --project elbside
// Suchmaschinen bleiben draußen (noindex): Hin kommt, wer den Link hat.
import { spawnSync } from 'node:child_process'; import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'; import { dirname, join, resolve } from 'node:path'; import { fileURLToPath } from 'node:url';
const WURZEL = resolve(dirname(fileURLToPath(import.meta.url)), '..'), ZIEL = resolve(WURZEL, '../elbside-netz'), BAU = join(WURZEL, 'dist'), ADRESSE = process.env.ADRESSE ?? 'https://elbside.vercel.app';
if (!process.argv.includes('--ohnebau')) { const r = spawnSync(process.execPath, [join(WURZEL, 'tools/ausliefern.mjs')], { cwd: WURZEL, stdio: 'inherit' }); if (r.status) process.exit(r.status); }
mkdirSync(ZIEL, { recursive: true }); for (const n of readdirSync(ZIEL)) if (n !== '.vercel') rmSync(join(ZIEL, n), { recursive: true }); // die Verknüpfung mit dem Vercel-Projekt bleibt
cpSync(BAU, ZIEL, { recursive: true }); cpSync(join(WURZEL, 'tools/netz-api'), join(ZIEL, 'api'), { recursive: true }); /* nimmt Rückmeldungen aus dem Spiel an */ if (existsSync(join(WURZEL, 'home/img/vorschau.jpg'))) cpSync(join(WURZEL, 'home/img/vorschau.jpg'), join(ZIEL, 'vorschau.jpg'));
const H = join(ZIEL, 'index.html'), T = 'Elbside: Wittenberg als offene Spielwelt', D = 'Mit der Schwalbe durch die Lutherstadt. Direkt im Browser, ohne Installation.';
const git = (...a) => spawnSync('git', a, { cwd: WURZEL, encoding: 'utf8' }).stdout?.trim() ?? '', FASSUNG = `${git('rev-parse', '--short', 'HEAD')}${git('status', '--porcelain') ? '+' : ''} ${new Date().toISOString().slice(0, 10)}`.trim(); // steht in jeder Rückmeldung
const kopf = `<meta name="fassung" content="${FASSUNG}">\n<meta name="robots" content="noindex">\n<meta property="og:type" content="website">\n<meta property="og:locale" content="de_DE">\n<meta property="og:url" content="${ADRESSE}/">\n<meta property="og:title" content="${T}">\n<meta property="og:description" content="${D}">\n<meta property="og:image" content="${ADRESSE}/vorschau.jpg">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n`;
const h = readFileSync(H, 'utf8'); if (!h.includes('<meta name="theme-color"')) throw new Error('index.html: Stelle für die Vorschau fehlt'); writeFileSync(H, h.replace('<meta name="theme-color"', () => kopf + '<meta name="theme-color"'));
writeFileSync(join(ZIEL, 'vercel.json'), JSON.stringify({ $schema: 'https://openapi.vercel.sh/vercel.json', framework: null, buildCommand: null, installCommand: null, outputDirectory: '.', headers: [
  { source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }, { key: 'X-Content-Type-Options', value: 'nosniff' }] },
  { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
] }, null, 2) + '\n');
console.log('Bereit zum Hochladen:', ZIEL);
