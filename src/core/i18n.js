// Texte immer als {de, en}. t(x) gibt die Fassung der gewählten Sprache; Zeichenketten gehen unverändert durch.
let lang = 'de';
try { lang = JSON.parse(localStorage.getItem('elbside.settings') ?? '{}').lang ?? localStorage.getItem('elbside.home.lang') ?? 'de'; } catch { /* ohne Speicher */ }
export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'de'; document.documentElement.lang = lang; }
/** t({de:'Hallo {n}', en:'Hello {n}'}, {n: 3}) */
export function t(x, v) {
  let s = x == null ? '' : typeof x === 'string' || typeof x === 'number' ? String(x) : String(x[lang] ?? x.de ?? x.en ?? '');
  if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  return s;
}
