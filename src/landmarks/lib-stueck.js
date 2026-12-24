// Bauen in Stücken: Ein Wahrzeichen baut als Generator (*build), jedes yield ist eine Stelle, an der das Bild weiterlaufen darf. Der Lader (index.js) fragt an jeder dieser Stellen
// nach der verbrauchten Zeit. yield <Versprechen> wartet auf Daten und liefert sie. Methoden und Funktionen mit S am Ende sind dieselben in Stücken: yield* b.fertigS(name).
/** Generator in einem Zug zu Ende führen (für Aufrufer, die nicht warten) */
export function amStueck(it) { let r; do r = it.next(); while (!r.done); return r.value; }
