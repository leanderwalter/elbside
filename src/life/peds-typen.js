// Wer läuft hier herum? Arten von Passanten mit Kleidung, Tempo, Mitbringseln und Häufigkeit nach Ort, Uhrzeit und Wetter.
// art = Schlüssel für die Sprüche in dialoge.js. dinge: Wahrscheinlichkeit je Mitbringsel. g = Grundgewicht, ort/zeit = Faktoren (Voreinstellung 1, "sonst" = alle übrigen Orte).
export const TYPEN = {
  alltag: { art: 'alltag', outfit: ['alltag'], tempo: [1.15, 1.5], alter: [20, 62], g: 10, dinge: { tuete: .28, handy: .12 } },
  tourist: { art: 'tourist', outfit: ['tourist'], tempo: [.85, 1.15], alter: [24, 72], g: 3.4, ort: { schlosskirche: 4.5, markt: 2.6, schlossstrasse: 2, collegienstrasse: 1.8, lutherhaus: 3.4, bahnhof: 1.6, schwanenteich: 1, sonst: .12 }, zeit: { nacht: .1, frueh: .3 }, dinge: { kamera: .6 } },
  oma: { art: 'oma', outfit: ['oma'], weiblich: true, tempo: [.68, .9], alter: [66, 86], g: 2.2, zeit: { nacht: .03, abend: .5 }, dinge: { handtasche: .55, tuete: .35 } },
  opa: { art: 'opa', outfit: ['opa'], weiblich: false, tempo: [.68, .95], alter: [66, 86], g: 2.2, zeit: { nacht: .08, abend: .6 }, dinge: { tuete: .3 } },
  kind: { art: 'kind', outfit: ['kind'], tempo: [1.3, 1.9], alter: [7, 11], g: .9, zeit: { nacht: 0, abend: .4 }, ort: { schwanenteich: 2, siedlung: 1.6 }, dinge: {} },
  student: { art: 'student', outfit: ['student'], tempo: [1.3, 1.65], alter: [19, 28], g: 2.4, ort: { collegienstrasse: 1.8, land: .2 }, zeit: { nacht: 2.6, frueh: .3 }, dinge: { handy: .3, buch: .25 } },
  anzug: { art: 'anzug', outfit: ['anzug'], tempo: [1.45, 1.75], alter: [28, 60], g: .9, ort: { bahnhof: 3, land: 0, wall: .4, elbe: .2 }, zeit: { nacht: .2 }, dinge: { koffer: .3, handy: .4 } },
  arbeiter: { art: 'arbeiter', outfit: ['arbeiter', 'warnweste'], tempo: [1.1, 1.35], alter: [22, 62], g: .8, zeit: { nacht: .2, abend: .3, frueh: 2.2 }, dinge: {} },
  sport: { art: 'sport', outfit: ['sport'], tempo: [2.5, 3], alter: [20, 58], g: .7, ort: { wall: 4.5, elbe: 3.5, schwanenteich: 3, markt: .3, collegienstrasse: .3, schlosskirche: .3 }, zeit: { frueh: 2.4, nacht: .3 }, dinge: {}, allein: true },
  hund: { art: 'hund', outfit: ['alltag', 'opa', 'alltag', 'oma'], tempo: [1, 1.3], alter: [30, 76], g: 1.1, ort: { wall: 3.6, schwanenteich: 2.5, siedlung: 2, elbe: 2, garten: 1.6, land: 2 }, zeit: { nacht: 2, frueh: 1.8 }, dinge: { hund: 1 }, allein: true },
  kinderwagen: { art: 'kinderwagen', outfit: ['alltag'], tempo: [.95, 1.2], alter: [25, 41], g: .7, ort: { wall: 2, schwanenteich: 2, land: .2 }, zeit: { nacht: .05, abend: .4 }, dinge: { kinderwagen: 1 }, allein: true },
  rad: { art: 'rad', outfit: ['alltag', 'student', 'sport'], tempo: [3.4, 4.8], alter: [18, 66], g: 1, ort: { elbe: 5, land: 4, siedlung: 1.6, markt: .35, schlosskirche: .4 }, zeit: { nacht: .6 }, dinge: { rad: 1 }, allein: true },
  lieferung: { art: 'lieferung', outfit: ['warnweste', 'alltag'], farbe: '#d08a1e', tempo: [1.6, 1.9], alter: [20, 50], g: .5, ort: { land: .1, wall: .2, elbe: 0 }, zeit: { nacht: .1 }, dinge: { paket: 1 }, allein: true },
  moench: { art: 'moench', outfit: ['moench'], weiblich: false, tempo: [.95, 1.15], alter: [30, 62], g: .14, ort: { schlosskirche: 3, markt: 2, lutherhaus: 2, sonst: 0 }, zeit: { nacht: .5, frueh: .2 }, dinge: { buch: .4 }, allein: true },
  reisende: { art: 'alltag', outfit: ['alltag', 'tourist', 'student'], tempo: [1.3, 1.6], alter: [19, 68], g: .25, ort: { bahnhof: 26, markt: 1, sonst: .6 }, zeit: { nacht: .5 }, dinge: { koffer: 1 } },
  schaffner: { art: 'arbeiter', outfit: ['schaffner'], tempo: [1.1, 1.35], alter: [26, 62], g: .4, ort: { bahnhof: 2.4, sonst: 0 }, dinge: {} },
  regen: { art: 'alltag', outfit: ['regen'], tempo: [1.35, 1.65], alter: [18, 70], g: 0, dinge: {} },
  // nur in der Winteredition
  gluehwein: { winter: true, art: 'gluehwein', outfit: ['alltag', 'alltag', 'student', 'anzug'], tempo: [.7, 1], alter: [20, 68], g: 3, ort: { markt: 4, schlosskirche: .8, collegienstrasse: .8, schlossstrasse: .8, sonst: 0 }, zeit: { frueh: 0, abend: 1.6, nacht: .4 }, dinge: { becher: 1 } },
  geschenke: { winter: true, art: 'geschenke', outfit: ['alltag', 'alltag', 'anzug'], tempo: [1.3, 1.6], alter: [22, 64], g: 1, ort: { markt: 1.6, collegienstrasse: 2.4, schlossstrasse: 2.4, land: 0, elbe: 0, wall: .3, sonst: .5 }, zeit: { frueh: .2, nacht: .1 }, dinge: { paket: 1, geschenk: 1 }, allein: true },
  baum: { winter: true, art: 'baum', outfit: ['alltag', 'alltag', 'opa'], weiblich: false, tempo: [.95, 1.2], alter: [28, 66], g: .6, ort: { markt: 1.2, siedlung: 1.6, land: .3 }, zeit: { frueh: .2, nacht: 0 }, dinge: { baum: 1 }, allein: true },
  schlitten: { winter: true, art: 'schlitten', outfit: ['alltag'], tempo: [1.05, 1.35], alter: [27, 46], g: 1.1, ort: { wall: 3.2, schwanenteich: 4, siedlung: 1.8, elbe: 1.4, markt: .35, land: .5 }, zeit: { frueh: .3, nacht: 0 }, dinge: { schlitten: 1 }, allein: true },
};
/** Winter: wer dann seltener oder öfter unterwegs ist */
const WINTERLICH = { rad: .1, sport: .5, tourist: 1.2, kind: 1.7, kinderwagen: .6, regen: 0 };
/** nur auf Bestellung (Gruppen, Bewohner, Ereignisse) */
export const EXTRA = { guide: { art: 'guide', outfit: ['anzug'], tempo: [.9, 1], alter: [34, 58], dinge: {} } };
const faktor = (t, k, w) => t?.[w] ?? (k === 'ort' ? t?.sonst : null) ?? 1;

/** gewichtete Wahl; lage { ort, zeit, wetter } */
export function waehle(lage, rnd) {
  const nass = lage.wetter === 'rain' || lage.wetter === 'storm', L = []; let sum = 0;
  const winter = lage.edition === 'winter'; for (const [id, t] of Object.entries(TYPEN)) { if (t.winter && !winter) continue; let g = t.g * faktor(t.ort, 'ort', lage.ort) * faktor(t.zeit, 'zeit', lage.zeit) * (winter ? WINTERLICH[id] ?? 1 : 1); if (nass) g = id === 'regen' ? 7 : ['rad', 'sport', 'kinderwagen', 'kind'].includes(id) ? g * .3 : g; if (lage.wetter === 'snow' && !winter && id === 'rad') g *= .15; if (g > 0) { L.push([id, g]); sum += g; } }
  let r = rnd() * sum; for (const [id, g] of L) if ((r -= g) <= 0) return id; return 'alltag';
}
export const tuetenfarbe = ['#f2efe6', '#d9b98a', '#c8372d', '#3f7d4d', '#e7e2d3', '#2f5f9a', '#e8c04a'], kofferfarbe = ['#24262b', '#8c2f39', '#2f5f7a', '#5b6066', '#c9702d', '#d8d4c8'], taschenfarbe = ['#6b3f2a', '#23262b', '#8c2f39', '#b59a6a'], radfarbe = ['#b8372d', '#2f6f8a', '#24262b', '#3f7d4d', '#d9d5c6', '#d9a13a'], wagenfarbe = ['#5a7f9a', '#8a4f5e', '#4f5a48', '#c9a35a'], buchfarbe = ['#8c2f39', '#2f5f7a', '#3f7d4d'], becherfarbe = ['#a8262a', '#a8262a', '#23456e', '#2f6a45'], geschenkfarbe = ['#b3262c', '#2f6a45', '#d9a83a', '#355d92', '#e9e2d0', '#7a3f6e'];
