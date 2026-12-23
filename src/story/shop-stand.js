// Gelesenes aus dem Spielstand ist fremd: alt, halb oder kaputt. Diese drei machen daraus etwas, womit man rechnen kann.
export const obj = (x) => x && typeof x === 'object' && !Array.isArray(x) ? x : {};
export const liste = (x) => Array.isArray(x) ? x : [];
export const zahl = (x, sonst = 0) => typeof x === 'number' && Number.isFinite(x) ? x : sonst;
/** nur die Einträge eines Objekts, die brauchbare Zahlen sind */
export const zahlen = (x, erlaubt = () => true) => Object.fromEntries(Object.entries(obj(x)).filter(([k, v]) => typeof v === 'number' && Number.isFinite(v) && erlaubt(k)));
