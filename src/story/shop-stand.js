// Gelesenes aus dem Spielstand ist fremd: alt, halb oder kaputt. Diese drei machen daraus etwas, womit man rechnen kann.
export const obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
export const liste = (x) => Array.isArray(x) ? x : [];
export const zahl = (x, sonst = 0) => typeof x === 'number' && Number.isFinite(x) ? x : sonst;
/** Voreinstellung def, überschrieben mit dem, was in roh von derselben Art ist. Eine null in def nimmt nur Zahlen an */
export const passend = (def, roh) => { const o = { ...def }, art = (v) => Array.isArray(v) ? 'liste' : typeof v; for (const [k, v] of Object.entries(obj(roh))) if (!(k in def)) o[k] = v; else if (v !== null && (def[k] === null ? 'number' : art(def[k])) === art(v) && !(typeof v === 'number' && !Number.isFinite(v))) o[k] = v; return o; };
/** nur die Einträge eines Objekts, die brauchbare Zahlen sind */
export const zahlen = (x, erlaubt = () => true) => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => typeof v === 'number' && Number.isFinite(v) && erlaubt(k)));
