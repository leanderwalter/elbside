// Nimmt Rückmeldungen aus dem Spiel an (src/ui/rueckmeldung.js) und legt je Zettel ein GitHub-Issue an. Läuft bei Vercel als Funktion unter /api/rueckmeldung, tools/netz.mjs kopiert sie dorthin.
// Braucht zwei Umgebungsvariablen im Vercel-Projekt: RUECK_REPO (besitzer/name) und RUECK_TOKEN (fein eingestellter GitHub-Schlüssel, nur dieses Repo, nur „Issues: Read and write“).
// Fehlen sie, antwortet sie mit 503, und das Spiel hebt den Zettel auf. Adressen werden nur im Arbeitsspeicher gezählt, nie gespeichert.
const ARTEN = { idee: 'Idee', fehler: 'Fehler', sonst: 'Sonstiges' }, LANG = 1500, GROSS = 8000;
const FELDER = { wo: 'Wo', ort: 'Ort', stelle: 'Stelle', fahrzeug: 'Fahrzeug', davor: 'Davor', anlass: 'Anlass', edition: 'Edition', minuten: 'Spielzeit (min)', geraet: 'Bedienung', grafik: 'Grafik', bilder: 'Bilder/s', fenster: 'Fenster', browser: 'Browser', fassung: 'Fassung' };
const FRIST = 600e3, JE = 5, ALLE = 60; let wer = new Map(), alle = [], gesehen = new Set(); const laufend = new Set();
const antwort = (status, was) => Response.json({ was }, { status, headers: { 'cache-control': 'no-store' } });
const zeile = (s, n) => [...String(s ?? '').replace(/[\p{Cc}\p{Cf}\u2028\u2029`]+/gu, ' ').trim().toWellFormed()].slice(0, n).join(''); // nach Zeichen, damit kein Emoji zerbricht

/** zu viel auf einmal? Zählt je Adresse und insgesamt, so gut es ohne Datenbank geht (jede Instanz für sich) */
function zuViel(ip, jetzt) {
  alle = alle.filter((x) => jetzt - x < FRIST); if (!alle.length) { wer = new Map(); if (gesehen.size > 500) gesehen = new Set(); } const l = (wer.get(ip) ?? []).filter((x) => jetzt - x < FRIST);
  if (l.length >= JE || alle.length >= ALLE) return true; l.push(jetzt); alle.push(jetzt); wer.set(ip, l); return false;
}
/** Issue aus einem Zettel. Alles Fremde steht in einem Codeblock: keine Links, Bilder, Erwähnungen oder Verweise */
export function issue(d) {
  const text = d.text.replace(/\r\n?/g, '\n').replace(/(?![\n\t])[\p{Cc}\p{Cf}]/gu, '').toWellFormed().trim(), zaun = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map((m) => m[0].length + 1))), U = d.umstand && typeof d.umstand === 'object' ? d.umstand : {};
  const dabei = Object.entries(FELDER).map(([k, n]) => [n, zeile(U[k], k === 'browser' ? 220 : 90)]).filter(([, v]) => v).map(([n, v]) => `${n}: ${v}`), name = zeile(d.name, 40), kopf = zeile(text, 70).replace(/[@#]/g, '');
  return { title: `[${ARTEN[d.art]}] ${kopf}${text.length > 70 ? ' …' : ''}`, body: `Aus dem Spiel, ungeprüfter Text von außen.\n\n${zaun}text\n${text}\n${zaun}\n\n\`\`\`text\n${[...name ? [`Name: ${name}`] : [], ...dabei, `Zettel: ${zeile(d.id, 60)}`].join('\n')}\n\`\`\`\n`, labels: ['rueckmeldung', d.art] };
}
export async function POST(req) {
  const herkunft = req.headers.get('origin'), hier = req.headers.get('x-forwarded-host') ?? req.headers.get('host'); let von = null; try { von = new URL(herkunft).host; } catch { /* fehlt */ } if (!von || von !== hier) return antwort(403, 'fremd');
  const roh = await req.text(); if (roh.length > GROSS) return antwort(413, 'zu lang'); let d; try { d = JSON.parse(roh); } catch { return antwort(400, 'unlesbar'); }
  if (!d || typeof d !== 'object' || !Object.hasOwn(ARTEN, d.art) || typeof d.text !== 'string' || d.text.trim().length < 3 || d.text.length > LANG) return antwort(400, 'unvollständig');
  if (d.falle) return antwort(200, 'danke'); // Feld, das kein Mensch sieht: ein Automat
  const { RUECK_REPO: repo, RUECK_TOKEN: token } = process.env; if (!repo || !token) return antwort(503, 'nicht eingerichtet');
  const id = zeile(d.id, 60); if (id && gesehen.has(id)) return antwort(200, 'danke'); if (id && laufend.has(id)) return antwort(429, 'läuft schon'); if (zuViel(req.headers.get('x-real-ip') ?? '?', Date.now())) return antwort(429, 'zu viel');
  const ab = (i) => fetch(`https://api.github.com/repos/${repo}/issues`, { method: 'POST', headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28', 'user-agent': 'elbside-rueckmeldung', 'content-type': 'application/json' }, body: JSON.stringify(i), signal: AbortSignal.timeout(9000) });
  laufend.add(id); try { const i = issue(d); let r = await ab(i); if (r.status === 422) { const { labels, ...ohne } = i; r = await ab(ohne); if (r.status === 422) return antwort(400, 'nicht angenommen'); /* wird nie gehen: nicht aufheben */ } if (!r.ok) { console.error('[rueckmeldung] GitHub', r.status); return antwort(502, 'später'); } } catch (e) { console.error('[rueckmeldung]', e.name); return antwort(502, 'später'); } finally { laufend.delete(id); }
  if (id) gesehen.add(id); return antwort(200, 'danke');
}
