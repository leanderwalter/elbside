// Dünne Schicht zwischen Spiel und Leitung. verbinde({ code, lokal, verzug, an }) -> { ich, sende(d, ids), stand(), weg() }
//   an.da(id), an.weg(id)      jemand ist direkt verbunden bzw. nicht mehr
//   an.post(id, d)             d: Uint8Array (Zustandspaket) oder Objekt (alles andere)
//   an.pech(art)               'strengesNetz' keine Direktverbindung möglich, 'vermittlung' kein Vermittler erreichbar
// Echt: trystero (WebRTC von Browser zu Browser, die Vermittlung läuft verschlüsselt über öffentliche Nostr-Relays). Die Bibliothek wird erst beim Beitreten geladen, vorher gibt es keine Verbindung.
// Der Raumcode verlässt den Rechner nie: Raumname und Passwort werden daraus mit viel Rechenarbeit abgeleitet, sonst könnte man die 190 Millionen Codes am Raumnamen einfach durchprobieren.
// Test (?test=1&netz=lokal): BroadcastChannel zwischen Seiten desselben Browsers, wahlweise mit Verzögerung (?verzug=80, Millisekunden, dazu bis zur Hälfte Schwankung).
// Vermittler: sechs aus der Liste der Bibliothek, die am 25.12.2026 geantwortet haben. Einer reicht. Alle müssen dieselben nehmen; wer die Liste ändert, lässt darum mindestens zwei alte stehen.
const RELAIS = ['nostr.sathoarder.com', 'nostr.data.haus', 'relay.guggero.org', 'relay.mostro.network', 'relay.primal.net', 'relay.nostr.net'].map((h) => 'wss://' + h);
const APP = 'stadt-an-der-elbe-1';
const GROSS = 2048, JE_SEKUNDE = 60; // größte Nachricht in Byte, höchstens so viele je Absender und Sekunde

/** Bremse je Absender: true = durchlassen */
function bremse() { const m = new Map(); return { ok(id) { const t = performance.now(); let q = m.get(id); if (!q) m.set(id, q = { t, n: 0 }); if (t - q.t > 1000) { q.t = t; q.n = 0; } return ++q.n <= JE_SEKUNDE; }, weg(id) { m.delete(id); } }; }

async function schluessel(code) {
  const S = crypto.subtle; if (!S) throw Object.assign(new Error('nur über https'), { art: 'unsicher' }); const T = new TextEncoder(), k = await S.importKey('raw', T.encode(code), 'PBKDF2', false, ['deriveBits']), b = new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: T.encode('elbside/zusammen/1'), iterations: 600000 }, k, 384)), hex = (q) => [...q].map((v) => v.toString(16).padStart(2, '0')).join('');
  return { raum: hex(b.subarray(0, 16)), wort: hex(b.subarray(16, 48)) };
}

async function echt({ code, an }) {
  const [{ raum, wort }, T] = await Promise.all([schluessel(code), import('trystero')]); if (typeof RTCPeerConnection === 'undefined') throw Object.assign(new Error('kein WebRTC'), { art: 'alt' });
  try { await T.clearUserIdentity(APP); } catch { /* geht auch ohne */ } // jedes Mal eine frische Kennung: Mit der alten verheddern sich beim Wiederkommen auf derselben Seite späte Vermittlungspost und neuer Verbindungsaufbau, das kostete bis zu einer Minute
  const R = T.joinRoom({ appId: APP, password: wort, identity: 'none', maxReceiveBytes: 16384, relayConfig: { urls: RELAIS, warnOnRelayFailure: false } }, raum), B = bremse(), da = new Set(); let zu = false;
  const ich = (await R.getSelf()).peerId, S = R.makeAction('s'), Z = R.makeAction('z'), klein = (max) => ({ byteLength, peerId }) => byteLength <= max && B.ok(peerId); S.onReceive(klein(GROSS)); Z.onReceive(klein(128));
  S.onMessage((d, { peerId }) => { if (!zu && da.has(peerId) && d && typeof d === 'object' && !ArrayBuffer.isView(d) && !(d instanceof ArrayBuffer)) an.post(peerId, d); }); Z.onMessage((d, { peerId }) => { if (zu || !da.has(peerId)) return; if (d instanceof ArrayBuffer) d = new Uint8Array(d); if (d instanceof Uint8Array) an.post(peerId, d); });
  R.onPeerJoin(({ peerId }) => { if (zu) return; da.add(peerId); an.da(peerId); }); R.onPeerLeave(({ peerId }) => { if (!da.delete(peerId) || zu) return; B.weg(peerId); an.weg(peerId); });
  R.onError((e) => { if (zu) return; if (e.code === 'peer-connect-failed' || e.code === 'handshake-failed') an.pech('strengesNetz'); else if (e.code === 'relay-failed') an.pech('vermittlung'); }); R.ready?.catch?.(() => {}); const tschuess = () => { R.leave().catch(() => {}); }; addEventListener('pagehide', tschuess); // Safari am iPhone kennt kein beforeunload, die anderen sähen sonst lange einen Geist
  return { ich, sende(d, ids) { const l = ids.filter((i) => da.has(i)); if (!l.length || zu) return; (d instanceof Uint8Array ? Z.send(d.slice(), { target: l }) : S.send(d, { target: l })).catch(() => {}); }, stand: () => ({ da: da.size, relais: Object.values(T.getRelaySockets()).filter((w) => w.readyState === 1).length }), async weg() { if (zu) return; zu = true; removeEventListener('pagehide', tschuess); try { await R.leave(); } catch { /* schon zu */ } } };
}

async function lokal({ code, an, verzug = 0 }) {
  const ich = [...crypto.getRandomValues(new Uint8Array(10))].map((v) => v.toString(36)).join('').slice(0, 16), K = new BroadcastChannel('elbside-' + code), B = bremse(), da = new Map(), reihe = []; let zu = false, letzte = 0;
  const ruf = (d) => { if (!zu) K.postMessage({ von: ich, ...d }); }, neu = (id) => { const frisch = !da.has(id); da.set(id, performance.now()); if (frisch) an.da(id); }, fort = (id) => { if (da.delete(id)) { B.weg(id); an.weg(id); } };
  const rein = (m) => { if (zu || !m || typeof m.von !== 'string' || m.von === ich || m.zu && !m.zu.includes(ich)) return; if (m.art === 'weg') return fort(m.von); if (m.art === 'da') { ruf({ art: 'hier', zu: [m.von] }); return neu(m.von); } if (m.art === 'hier') return neu(m.von); if (!da.has(m.von) || !B.ok(m.von)) return; const gr = m.d instanceof Uint8Array ? m.d.byteLength : JSON.stringify(m.d ?? 0).length; if (gr <= GROSS) an.post(m.von, m.d); };
  K.onmessage = ({ data }) => { if (!verzug) return rein(data); const j = performance.now(), wann = letzte = Math.max(letzte, j + verzug * (1 + Math.random() * .5)); reihe.push(data); setTimeout(() => rein(reihe.shift()), wann - j); }; // wie im echten Kanal bleibt die Reihenfolge erhalten
  const puls = setInterval(() => { ruf({ art: 'hier' }); const j = performance.now(); for (const [id, t] of da) if (j - t > 9000) fort(id); }, 2000), tschuess = () => ruf({ art: 'weg' }); addEventListener('pagehide', tschuess); ruf({ art: 'da' });
  return { ich, sende(d, ids) { if (ids.length) ruf({ zu: ids, d: d instanceof Uint8Array ? d.slice() : d }); }, stand: () => ({ da: da.size, relais: 1 }), async weg() { if (zu) return; tschuess(); zu = true; clearInterval(puls); removeEventListener('pagehide', tschuess); K.close(); } };
}

export const verbinde = (o) => o.lokal ? lokal(o) : echt(o);
