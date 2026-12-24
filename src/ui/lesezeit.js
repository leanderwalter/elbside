// Wie lange ein gesprochener Satz im Bild bleibt. Die Stimmen sind ab Werk aus: Wer den Text nicht in Ruhe lesen kann, versteht nichts. Der Satz steht sofort ganz da und bleibt, bis ihn auch ein langsamer Leser geschafft hat.
/** ms für einen Text: rund 13 Zeichen je Sekunde und ein Moment zum Hinsehen */
export const lesezeit = (text) => Math.min(11000, Math.max(2200, 1300 + String(text ?? '').length * 74));
/** ms, unter die auch ein knapp getakteter Satz nicht fällt (Fahrt, Schlagabtausch, Minispiel) */
export const lesezeitKnapp = (text) => Math.min(8000, Math.max(1500, 900 + String(text ?? '').length * 54));
