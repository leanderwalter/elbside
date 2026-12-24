// Startseite: gestochener Himmel, Schwan, Bilder aus dem Spiel. Ohne JavaScript bleibt die Seite lesbar und der Knopf geht.
const $ = (s, w = document) => w.querySelector(s), $$ = (s, w = document) => [...w.querySelectorAll(s)];
const ruhig = matchMedia('(prefers-reduced-motion: reduce)'), auftakt = $('.auftakt');

// Adresse des Spiels: data-spiel am <body>, Zusätze wie ?edition=weihnachten stehen in data-spiel-start
for (const a of $$('[data-spiel-start]')) a.href = (document.body.dataset.spiel || '../') + a.dataset.spielStart;

// Himmel: keilförmige Schnitte in Ringen um die Sonne. Nah an der Sonne dicht und hell, oben selten und dunkel.
const himmel = $('.himmel'), sonne = $('.sonne');
function zeichneHimmel() {
  const dpr = Math.min(devicePixelRatio || 1, 2), w = himmel.clientWidth, h = himmel.clientHeight, c = himmel.getContext('2d'); if (!w || !c) return;
  himmel.width = w * dpr; himmel.height = h * dpr; c.scale(dpr, dpr);
  const st = getComputedStyle(sonne), d = parseFloat(st.width), x0 = parseFloat(st.left) + d / 2, y0 = parseFloat(st.top) + d / 2, R = d * .4;
  let a = 1517; const zufall = () => (a = Math.imul(a, 1664525) + 1013904223 >>> 0) / 4294967296, weit = Math.hypot(Math.max(x0, w - x0), y0) + 40, mass = Math.max(.7, h / 475);
  const farbe = [[243, 214, 150], [217, 164, 65], [160, 158, 98], [84, 135, 112], [46, 96, 86], [30, 76, 70]];
  for (let r = R * 1.16, n = 0; r < weit; n++) {
    const t = Math.min(1, (r - R) / (h * 1.25)), lang = (15 + 26 * t) * mass, k = Math.round(2 * Math.PI * r / ((7.5 + 9 * t) * mass)), dick = (4.6 - 2.6 * t) * mass, f = t ** .62 * (farbe.length - 1), i = Math.min(farbe.length - 2, f | 0);
    c.fillStyle = `rgb(${farbe[i].map((v, j) => Math.round(v + (farbe[i + 1][j] - v) * (f - i)))})`; c.beginPath();
    for (let j = 0; j < k; j++) {
      const w1 = (j + (n % 2) / 2 + (zufall() - .5) * .5) / k * 2 * Math.PI, weg = zufall(), rr = r + (zufall() - .5) * lang * .5, l = lang * (.7 + zufall() * .7), q = dick * (.6 + zufall() * .6) / 2; if (weg < t * .42) continue;
      const cx = Math.cos(w1), cy = Math.sin(w1), x = x0 + cx * rr, y = y0 + cy * rr; if (y > h + 20 || y < -40 || x < -40 || x > w + 40) continue;
      c.moveTo(x - cy * q, y + cx * q); c.lineTo(x + cx * l, y + cy * l); c.lineTo(x + cy * q, y - cx * q);
    }
    c.fill(); r += lang * .92;
  }
}
zeichneHimmel(); let breite = innerWidth, hoehe = himmel.clientHeight;
addEventListener('resize', () => { if (innerWidth === breite && himmel.clientHeight === hoehe) return; breite = innerWidth; hoehe = himmel.clientHeight; zeichneHimmel(); });

// Rollen: der Titel geht hinter der Stadt unter, Martin fliegt über den Abschnitt
const titel = $('.titel'), flug = $('.flug'); let wartet = false;
function rollen() {
  wartet = false; if (ruhig.matches) { titel.style.transform = flug.style.transform = ''; return; }
  const y = scrollY, H = innerHeight; if (y < 1300) titel.style.transform = `translateY(${(y * .32).toFixed(1)}px)`;
  const o = flug.parentElement.getBoundingClientRect().top, p = (H * .96 - o) / (H * 1.02); // 0: Abschnitt taucht unten auf, 1: ist oben
  if (p > -.3 && p < 1.4) flug.style.transform = `translate(${(-26 + p * 128).toFixed(2)}vw, ${(Math.sin(p * 7) * 16).toFixed(1)}px) rotate(${(Math.cos(p * 7) * -3).toFixed(2)}deg)`;
}
addEventListener('scroll', () => { if (!wartet) { wartet = true; requestAnimationFrame(rollen); } }, { passive: true }); addEventListener('resize', rollen); ruhig.addEventListener('change', rollen); rollen();

// Bewegung anhalten
const halt = $('.halt'), zeigeHalt = () => { halt.hidden = ruhig.matches; }; zeigeHalt(); ruhig.addEventListener('change', zeigeHalt);
halt.addEventListener('click', () => { const v = auftakt.classList.toggle('steht'); halt.setAttribute('aria-pressed', v); halt.textContent = v ? 'Bild weiterlaufen lassen' : 'Bild anhalten'; });

// Martin anklicken
const spruch = ['„96. Man soll …“ Mehr lässt er dich nicht lesen.', 'Er hat das Blatt fester gepackt.', 'Im Spiel kannst du ihm nachfliegen. Hier nicht.', 'Schwäne beißen. Nur als Hinweis.'], zettel = $('.zettelwurf'); let nr = 0, uhr;
$('.martin').addEventListener('click', () => { zettel.textContent = spruch[nr++ % spruch.length]; zettel.classList.add('da'); clearTimeout(uhr); uhr = setTimeout(() => zettel.classList.remove('da'), 5000); });

// Bilder aus dem Spiel: Was fehlt, fliegt raus
for (const f of $$('[data-bild]')) { const b = $('img', f), weg = () => { f.remove(); if (!$('[data-bild]')) $('#bilder').hidden = true; }; if (b.complete && !b.naturalWidth && b.currentSrc) weg(); else b.addEventListener('error', weg); }

// Gamepad: A startet das Spiel, Steuerkreuz oder linker Stick rollt
addEventListener('gamepadconnected', () => {
  let vorher = true; const lauf = () => {
    const g = [...navigator.getGamepads()].find(Boolean); if (!g) return; const a = g.buttons[0]?.pressed; if (a && !vorher && document.hasFocus()) { $('[data-spiel-start]').click(); return; } vorher = a;
    const y = (g.buttons[13]?.pressed ? 1 : 0) - (g.buttons[12]?.pressed ? 1 : 0) + (Math.abs(g.axes[1] ?? 0) > .2 ? g.axes[1] : 0); if (y) scrollBy({ top: y * 16, behavior: 'instant' }); requestAnimationFrame(lauf);
  }; lauf();
}, { once: true });
