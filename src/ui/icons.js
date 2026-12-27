// Zeichen, Siegel und Schmuckleisten als Inline-SVG im Holzschnitt-Stil. Zwei Farben: currentColor und var(--ritz) für die ausgestochenen Linien.
// icon(name) -> '<svg …>', seal(inhalt, {farbe, size}) Wachssiegel, medal(0..3), ornament(name), vignette(kategorie), feder() Zeigernadel.
const P = (d) => `<path d="${d}"/>`, R = (d, w = 1.5) => `<path d="${d}" class="r" stroke-width="${w}"/>`, S = (d, w = 2) => `<path d="${d}" class="l" stroke-width="${w}"/>`, C = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`, K = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" class="k"/>`;
const f1 = (v) => +v.toFixed(1), pol = (cx, cy, r, a) => [f1(cx + Math.sin(a) * r), f1(cy - Math.cos(a) * r)];
/** Strahlenkranz aus Keilen */
const strahlen = (cx, cy, a, b, n, k = .3, off = 0, unten = 1e9) => { let s = ''; for (let i = 0; i < n; i++) { const w = (i + off) / n * Math.PI * 2, d = Math.PI / n * k * 2; if (cy - Math.cos(w) * b > unten) continue; s += `M${pol(cx, cy, a, w - d / 2)}L${pol(cx, cy, b, w)}L${pol(cx, cy, a, w + d / 2)}Z`; } return s; };
const zahnrad = (cx, cy, a, b, n) => { let s = ''; for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, h = Math.PI / n; s += `${i ? 'L' : 'M'}${pol(cx, cy, a, w - h * .62)}L${pol(cx, cy, b, w - h * .42)}L${pol(cx, cy, b, w + h * .42)}L${pol(cx, cy, a, w + h * .62)}`; } return s + 'Z'; };
const sternD = (cx, cy, a, b, n = 5) => { let s = ''; for (let i = 0; i < n * 2; i++) s += `${i ? 'L' : 'M'}${pol(cx, cy, i % 2 ? b : a, i / n * Math.PI)}`; return s + 'Z'; };
const WOLKE = 'M9 19.500a5.500 5.500 0 0 1-.5-11A7.600 7.600 0 0 1 23 7.600 6 6 0 0 1 23 19.500z';

export const ICONS = {
  karte: P('M3 7.500l8.500-3.500 9.500 3.500 8-3.500v20.500l-8 3.500-9.500-3.500L3 28z') + R('M11.500 5v18.500M21 8.500V27') + R('M6 21c3-6 6 0 9-4.500s6.500 1 10-6', 1.8),
  aufgaben: P('M6 6h20l-1 11 1 12-10-1-10 1 1-11z') + R('M10.500 13h11M10.500 17.500h11M10.500 22h6') + P('M13.500 2h5v2.500l-1.500 1V9h-2V5.500l-1.500-1z') + R('M12.500 6.500h7', 1),
  spiel: P('M16 2.500l12 6.200v14.600L16 29.500 4 23.300V8.700z') + R('M4.500 9.200L16 15l11.500-5.800M16 15v14') + K(16, 8.700, 1.700) + K(9, 16, 1.500) + K(11.500, 23, 1.500) + K(20, 22.500, 1.500) + K(22.500, 18.600, 1.500) + K(24.800, 15, 1.500),
  album: P('M3 6c5-2.500 9.500-1.500 13 1 3.500-2.500 8-3.500 13-1v20c-5-2.500-9.500-1.500-13 1-3.500-2.500-8-3.500-13-1z') + R('M16 7.500V26M6.500 11c2.500-.8 4.500-.6 6.500.4M6.500 15c2.500-.8 4.500-.6 6.500.4M6.500 19c2.500-.8 4.500-.6 6.500.4') + `<path class="k" d="${sternD(22.500, 15, 4.200, 1.800)}"/>`,
  garage: P('M2.500 13L16 4l13.500 9v15.500h-4V16h-19v12.500h-4z') + P('M8.500 23.500l2-5h11l2 5v5H20V27h-8v1.500H8.500z') + K(12, 23.800, 1.200) + K(20, 23.800, 1.200) + R('M11.500 21.500h9', 1),
  foto: P('M3 9h6.500L12 5.500h8L22.500 9H29v17.500H3z') + K(16, 17.500, 6.300) + C(16, 17.500, 4) + K(17.600, 15.900, 1.100) + R('M24.500 12.500h1.500'),
  einstellungen: P(zahnrad(16, 16, 9.500, 14, 9)) + K(16, 16, 5) + C(16, 16, 2),
  muenze: C(16, 16, 13) + `<circle cx="16" cy="16" r="10.300" class="r" stroke-width="1"/>` + R('M20.500 11.800a6 6 0 1 0 0 8.400M9 14.500h8M9 17.500h8', 1.9),
  sonne: C(16, 16, 6) + P(strahlen(16, 16, 8, 14.500, 12)) + R('M13 17.500c1.500 1.800 4.500 1.800 6 0', 1.1) + K(13.800, 14.500, .8) + K(18.200, 14.500, .8),
  mond: P('M20.500 3.500A13 13 0 1 0 28.500 21 11 11 0 0 1 20.500 3.500z') + R('M9 12c-1.500 4-.5 8 2.500 11M13 9.500c-2 5-.5 10 4 13', 1.1) + P(sternD(25.500, 8.500, 3, 1.200)),
  wolke: `<g transform="translate(0 4)">${P(WOLKE)}${R('M8 16h12M11 13h13', 1.1)}</g>`,
  regen: P(WOLKE) + R('M8 16h12', 1.1) + S('M10 22l-2 6M16 22l-2 6M22 22l-2 6', 2.2),
  nebel: P(WOLKE) + S('M4 23h17M24 23h4M4 27.500h5M12 27.500h16', 2.200),
  gewitter: P(WOLKE) + R('M8 16h8', 1.1) + P('M18.500 15l-6 8.500h4L14.500 30l7.500-9.500h-4.500l3-5.500z'),
  schnee: P(WOLKE) + R('M8 16h12', 1.1) + P(sternD(9.500, 25, 3, 1, 6)) + P(sternD(16.500, 27.500, 3, 1, 6)) + P(sternD(23.500, 25, 3, 1, 6)),
  stern: P(sternD(16, 17, 14, 5.800)) + R('M16 6v11M16 17l9-3M16 17l6 8M16 17l-6 8M16 17l-9-3', .9),
  herz: P('M16 28C6 20.500 3 16 3 11.500 3 5 12 3 16 9.500 20 3 29 5 29 11.500 29 16 26 20.500 16 28z') + R('M7.500 11.500c0-2.500 2-3.500 3.500-3.500', 1.500),
  flagge: P('M6 3h2.500v26.500H6z') + P('M9.500 4.500C15 1.500 18 8 27 4.500l-2.500 6 2.500 6c-9 3.500-12-3-17.500 0z') + R('M12 8c4-1.500 7 2.500 11.500 1.500M12 12c4-1.500 7 2.500 11 1.700', 1.100),
  ziel: P('M16 2a14 14 0 1 0 .01 0z') + K(16, 16, 10.500) + C(16, 16, 7.500) + K(16, 16, 4.300) + C(16, 16, 2),
  nadel: P('M16 2C9.500 2 5.500 6.500 5.500 12.500 5.500 20 16 30 16 30s10.500-10 10.500-17.500C26.500 6.500 22.500 2 16 2z') + K(16, 12.500, 4.600),
  weg: S('M8 27c0-7 16-5 16-12S11 13 11 7', 3) + C(8, 27, 3.500) + P('M11 1l4.500 7h-9z'),
  anker: P('M16 2.500a4 4 0 0 0-1.500 7.700V12H9v3h5.500v10.500C10 25 7 22.500 6 19l3 1-5-7-2 8 2.300-.8C6 25.500 10.500 29.500 16 29.500s10-4 11.700-9.300L30 21l-2-8-5 7 3-1c-1 3.500-4 6-8.500 6.500V15H23v-3h-5.500v-1.800A4 4 0 0 0 16 2.500z') + K(16, 6.500, 1.600),
  auto: P('M2.500 21v-5.500L6 14l4-6h12l4 6 3.500 1.500V21a2 2 0 0 1-2 2h-23a2 2 0 0 1-2-2z') + R('M9 13.500l2.500-3.500h3.500v3.500zM17 13.500V10h3.500l2.500 3.500z', 1.300) + C(9, 23, 3.800) + C(23, 23, 3.800) + K(9, 23, 1.700) + K(23, 23, 1.700),
  lkw: P('M2 8h17v14H2zM20.500 12H26l4 5.500V22h-9.500z') + R('M5 11.500h11M5 15h11M23 14.500h2l2 3h-4z', 1.200) + C(8, 23, 3.500) + C(24, 23, 3.500) + K(8, 23, 1.500) + K(24, 23, 1.500),
  fahrrad: `<g class="l" stroke-width="2"><circle cx="7.500" cy="21" r="5.500"/><circle cx="24.500" cy="21" r="5.500"/></g>` + S('M7.500 21l5-9.500h9l3 9.500M12.500 11.500L17 21h-9.500M17 21l4.500-9.500M10.500 9.500h4M20.500 7.500h3.500', 1.900),
  moped: P('M3 13h9l3 5h4l2-8h-3V7.500h5.500L27 19l-2 2h-4c0-3-2-5-5-5H9c-3 0-4-1-6-3z') + C(8, 22.500, 5) + C(25, 22.500, 5) + K(8, 22.500, 2.300) + K(25, 22.500, 2.300),
  boot: P('M3 19h26l-3.500 6h-19z') + P('M15 3v14H6.500C10 13.500 13 9 15 3zM17 6c4 3 6.500 6.500 7.500 11H17z') + S('M2 29c2.500-2 4.500-2 7 0s4.500 2 7 0 4.500-2 7 0 4.500 2 7 0', 1.600) + R('M6 21.500h19', 1),
  flugzeug: P('M29.500 4.500c-1.500-1.800-4-1.500-6 .5l-4.500 4.500L5 5.500 3 8l11 6.500-6 6L4 20l-2 2 5 3 3 5 2-2-.5-4 6-6L24 29l2.500-2-4-14L27 8.500c2-2 3.800-2.500 2.500-4z') + R('M16 16l9-9', 1.200),
  heli: P('M3 5h22v2h-9.800v3H18c6 0 11 4.500 11 9.500 0 2.500-2 4-5 4H14c-3.500 0-5-3-6-6L3 16V11l2 2.500h7.700V7H3z') + R('M20 13v5h7', 1.300) + S('M8 28h19M14 23.500V28M22 23.500V28', 1.800),
  ballon: P('M16 2C9 2 5 7 5 12c0 5.500 5 9 8 11h6c3-2 8-5.500 8-11 0-5-4-10-11-10z') + R('M16 3v19M11.500 4c-3 5-2 13 2.500 18.500M20.500 4c3 5 2 13-2.500 18.500', 1.200) + P('M12.500 25.500h7l-.8 4.500h-5.400z'),
  zug: P('M8 2.500h16c2 0 3.500 1.500 3.500 4V22c0 2-1.500 3.500-3.500 3.500H8c-2 0-3.500-1.500-3.500-3.500V6.500c0-2.500 1.500-4 3.500-4z') + R('M8.500 7h6.500v7H8.500zM17 7h6.500v7H17z', 1.400) + K(10, 20, 1.700) + K(22, 20, 1.700) + S('M10 26l-4 4M22 26l4 4', 2.200),
  pferd: P('M10 29V19L6.500 21 3 17.500 9 9l1-5.500 3.500 3C21 6.500 27 12 27 20v9z') + K(11.500, 11, 1.100) + R('M16 9c3.500 2.500 5.500 6 5.500 11M19 9.500c3 2.500 5 6 5 10.500', 1.200),
  schuh: P('M4 6h8c0 5 4 8 10 9.500 4 1 6.500 2.500 6.500 6V23H4z') + P('M4 24.500h24.500V28H4z') + R('M12.500 12l3-2M15 14.500l3-2.500M18.500 16.200l2.500-2.800', 1.400),
  haus: P('M2 15.500L16 3l14 12.500-2 2-2-1.700V29H6V15.800l-2 1.700z') + `<path class="k" d="M13 20h6v9h-6z"/>` + R('M9 17.500h3.500M19.500 17.500H23', 1.800),
  turm: P('M11 30V14h10v16zM10 13l1-3h10l1 3zM12 9c0-3 2-3.500 2.500-5.500L16 .5l1.500 3C18 5.500 20 6 20 9z') + R('M14 17.500v4M18 17.500v4M13.500 26h5', 1.500) + P('M4 30v-8l3-4 3 4v8zM22 30v-8l3-4 3 4v8z'),
  person: C(16, 9, 6) + P('M4.500 29c0-8 5-12 11.500-12s11.500 4 11.500 12z') + R('M16 20v6', 1.400),
  waffe: `<g transform="translate(-14.200 1.150) scale(.530)"><path d="M31 10h3V8h5v2h42V8h5v2h2v13H63c0 7-3 10-9 10h-5l-3 13H29l5-19c-1-3-3-5-3-8z"/></g>` + C(20.300, 15.200, 1.700) + R('M20 7.500v3.500', 1.100) + R('M22.500 7.500v3.500', 1.100),
  tennis: `<g transform="rotate(38 13 13)"><ellipse cx="13" cy="10" rx="7.800" ry="9.500" class="l" stroke-width="2.600"/><path d="M9 2.500v15M13 1v18M17 2.500v15M6 6h14M5.500 10h15M6 14h14" class="l" stroke-width=".900"/>${P('M11.300 19h3.400v11.500h-3.400z')}</g>` + C(25, 7, 4) + R('M22.500 4.800c1.800 1.200 1.800 3.200.2 4.700M27.600 4.600c-1.800 1.300-1.800 3.300-.1 4.700', .9),
  hammer: P('M4 7l13-5 5 2.500V10l-5 2L4 11z') + `<g transform="rotate(8 14 20)">${P('M12 12.500h4.500L18 30h-5z')}</g>` + R('M8 8l9-2.500', 1.200),
  riesenrad: '<circle cx="16" cy="14" r="9.500" fill="none" stroke="currentColor" stroke-width="2.200"/>' + S('M16 4.500v19M6.500 14h19M9.300 7.300l13.400 13.400M22.700 7.300L9.300 20.700', 1.200) + S('M16 14L9.500 30M16 14l6.500 16', 2.400) + P('M6 28.500h20V31H6z') + C(16, 14, 2.600) + [[16, 3.500], [23.400, 6.600], [26.500, 14], [23.400, 21.400], [8.600, 21.400], [5.500, 14], [8.600, 6.600]].map(([x, y]) => C(x, y, 2.300)).join(''),
  schwan: P('M8.500 4.500C5.500 4.500 4 6 4 8l-3 2 4.500.8c.5 2.700 3 3.700 3 6.200 0 1.500-.8 2.500-.8 4.500 0 4.500 4 7 10.500 7C26 28.500 31 24 31 15.500c-3 1.500-4 0-6 .5-4 1-7.500 4-11.500 3.500C15 14 14.500 4.500 8.500 4.500z') + K(7.700, 7.800, .9) + R('M15 23.500c4 1 9-.5 11.500-4.500M17 20.500c3.500 0 6.500-1.500 8.500-3', 1.200),
  brot: P('M3 15c0-6 6-9 13-9s13 3 13 9c0 3-1.500 4-3 4.500V26H6v-6.500C4.500 19 3 18 3 15z') + R('M10 10l3 4M15 9l3 4M20 9.500l3 4', 1.700),
  brief: P('M2.500 7h27v19h-27z') + R('M3.500 8.500L16 18 28.500 8.500M3.500 25l8.500-8.500M28.500 25L20 16.500', 1.400),
  haken: P('M3 17l4-4 6 5.500L25.500 5 29.500 9 13.500 27z'),
  kreuz: P('M7 3.500l9 8.500 9-8.500L28.500 7 20 16l8.500 9-3.500 3.500-9-8.500-9 8.500L3.500 25l8.500-9-8.500-9z'),
  pfeil: P('M16 2l12 14h-7v14H11V16H4z'), zurueck: P('M2 16L15 4v7h15v10H15v7z'), weiter: P('M30 16L17 4v7H2v10h15v7z'), plus: P('M13 4h6v9h9v6h-9v9h-6v-9H4v-6h9z'), minus: P('M4 13h24v6H4z'), start: P('M7 3.500L27.500 16 7 28.500z') + R('M11 10.500v11', 1.400),
  warnung: P('M16 2.500L31 29H1z') + R('M16 11.500v8', 3) + K(16, 24.300, 1.900), info: C(16, 16, 14) + R('M16 14.500v9', 3.400) + K(16, 9, 2.100), frage: C(16, 16, 14) + R('M11.500 12.500c0-6 9.500-5.500 9 0-.4 3.500-4.500 3.300-4.500 7', 2.900) + K(16, 24, 1.900),
  note: P('M11 5l16-3v18.500a4.500 4 0 1 1-3-3.700V9l-10 2v13.500a4.500 4 0 1 1-3-3.700z'), ton: P('M3 11.500h6L17 5v22l-8-6.500H3z') + S('M20.500 11.500c2.500 2.500 2.500 6.500 0 9M24.500 8c4.500 4.500 4.500 11.500 0 16', 2.200),
  glocke: P('M16 2.500c1.500 0 2 1 2 2.200 5 1.200 6.500 5 6.700 10.300.2 4 1.300 6 3.300 8.500H4c2-2.500 3.100-4.500 3.300-8.500C7.500 9.700 9 5.900 14 4.700c0-1.200.5-2.200 2-2.200z') + C(16, 26.500, 3.300) + R('M8.500 19.500h15M12 9c-1 1.800-1.300 4-1.300 6.500', 1.300),
  blitz: P('M19 1.500L6 18h8l-3 12.500L26 13h-9z'), geschenk: P('M3 9.500h26V15H3zM5 16.500h22v12.500H5z') + P('M16 9C11 9 7.500 7.500 8.500 4.500S15 3.500 16 9c1-5.500 6.500-7.500 7.500-4.500S21 9 16 9z') + R('M16 10v19', 2.400),
  schloss: P('M6 14h20v15H6z') + S('M10 14v-4a6 6 0 0 1 12 0v4', 3) + K(16, 20, 2) + R('M16 20v5', 2), pokal: P('M8 3h16v3h5c0 6-2.500 9.500-6.500 10-1.200 2.200-2.500 3.500-4.500 4v4h5v5H9v-5h5v-4c-2-.5-3.300-1.800-4.500-4C5.500 15.500 3 12 3 6h5z') + R('M12 6.500c0 5 1 8 3 10M5.500 8.500c.5 2.500 1.500 4 3 4.700M26.500 8.500c-.5 2.500-1.500 4-3 4.700', 1.400),
  ball: C(16, 16, 13.500) + `<path class="k" d="M16 10.500l5.200 3.800-2 6.200h-6.400l-2-6.200z"/>` + R('M16 10.500V3M21.200 14.300l7.300-2.300M19.200 20.500l4.500 6M12.800 20.500l-4.500 6M10.800 14.300L3.500 12', 1.500),
  fisch: P('M2 9c3 1.500 5 3.500 6.500 5.500C12 9 17 7.500 21 8.500c5 1 8 4.500 9 7.500-1 3-4 6.500-9 7.500-4 1-9-.5-12.500-6C7 19.500 5 21.500 2 23c1.500-3 1.500-11 0-14z') + K(24.500, 14.500, 1.300) + R('M20 11.500c-1.500 3-1.500 6 0 9M16 12c-1 2.500-1 5.500 0 8M12.500 13.500c-.6 1.700-.6 3.300 0 5', 1.200),
  feder: P('M28 2C15 3 8 11 6.500 21L3 29.500l2 .5 2.500-6C17 23 26 16 28 2z') + R('M7.500 23.500C12 15 18 9 24.500 5.500M12.500 16.500l1-5M16 12.500l1.500-4.500M10.500 20l5.500-1M14 15.500l6-1.500', 1.200),
  bier: P('M6 9h16v20H6z') + P('M5 8.500c-1.500-3 1-5 3.500-4.500C10 1.500 14 1.500 15.500 3.500 19 2 23 4.500 22.500 8.500z') + S('M22 13h3.500c1.500 0 2.500 1 2.500 2.500v5c0 1.500-1 2.500-2.500 2.500H22', 2.600) + R('M10.500 13.500v11M14 13.500v11M17.500 13.500v11', 1.500),
  uhr: C(16, 16, 14) + K(16, 16, 11) + S('M16 8.500V16l5 4', 2.600) + C(16, 16, 1.900), lupe: `<circle cx="13" cy="13" r="8.500" class="l" stroke-width="4"/>` + S('M20 20l8.500 8.500', 5), hand: P('M1.500 11.500h7l2.500-3c1.500-1.800 4-2 5.500-1l2 1.500H29c2.300 0 2.300 3.600 0 3.600h-8.500c2 .2 2 3.400 0 3.500 1.500.5 1.300 3.300-.5 3.300 1 .7.700 3-1 3h-7L8.500 21h-7z') + R('M19 15.800h-4.500M19 19.200h-4M18.500 12.500l-4-1M4.500 12.500v7.500', 1.200),
  ente: P('M10 5c-3 0-4.500 2-4.500 4.500L2 11.500l4 1.500c.5 2-3 4-3 8 0 5 5 7 12 7 8 0 14-3 14-12-3 2.500-6 2-9 1.500-3-.5-5-2-4.500-5C15.800 9 14 5 10 5z') + K(9.500, 9, 1) + R('M12 22c4 1.500 9 1 12-2', 1.300), buch: P('M6 3h18c2 0 2.500 1 2.500 2.500v24H8c-2 0-3.500-1.500-3.500-3.500V5C4.500 4 5 3 6 3z') + R('M8 25h18M9.500 8.500h12M9.500 12.500h8', 1.600),
  krone: P('M3 9l7 6 6-10 6 10 7-6-3 17H6z') + R('M7.500 22.500h17', 1.500) + C(3, 8, 2) + C(16, 4, 2) + C(29, 8, 2), koffer: P('M3 10h26v18H3z') + S('M11 10V5.500h10V10', 2.600) + R('M9 10.500v17M23 10.500v17', 1.600), schere: S('M10 21L25 4M22 21L7 4', 2.600) + `<g class="l" stroke-width="2.600"><circle cx="8" cy="24.500" r="4"/><circle cx="24" cy="24.500" r="4"/></g>`,
  leer: '',
};
const EMOJI = { '🥇': 'pokal', '🥈': 'pokal', '🥉': 'pokal', '🏆': 'pokal', '💰': 'muenze', '💶': 'muenze', '🪙': 'muenze', '📷': 'foto', '📸': 'foto', '🗺️': 'karte', '🗺': 'karte', '🎲': 'spiel', '🎮': 'spiel', '🚗': 'auto', '🚙': 'auto', '🛵': 'moped', '🏍️': 'moped', '🚲': 'fahrrad', '⛵': 'boot', '🚤': 'boot', '🚣': 'boot', '✈️': 'flugzeug', '🛩️': 'flugzeug', '🚁': 'heli', '🎈': 'ballon', '🚂': 'zug', '🚆': 'zug', '⚓': 'anker', '🔔': 'glocke', '⭐': 'stern', '🌟': 'stern', '❤️': 'herz', '🔨': 'hammer', '🦢': 'schwan', '🦆': 'ente', '🍞': 'brot', '🥖': 'brot', '🥐': 'brot', '✉️': 'brief', '📬': 'brief', '✅': 'haken', '✔️': 'haken', '❌': 'kreuz', '⚠️': 'warnung', 'ℹ️': 'info', '❓': 'frage', '🎵': 'note', '⚡': 'blitz', '🎁': 'geschenk', '🔒': 'schloss', '⚽': 'ball', '🐟': 'fisch', '🎣': 'fisch', '🪶': 'feder', '🍺': 'bier', '⏱️': 'uhr', '⏰': 'uhr', '🔍': 'lupe', '📖': 'buch', '📚': 'buch', '👑': 'krone', '🧳': 'koffer', '🏠': 'haus', '⛪': 'turm', '🏁': 'flagge', '🚩': 'flagge', '📍': 'nadel', '👟': 'schuh', '🐴': 'pferd', '🐎': 'pferd', '☀️': 'sonne', '🌧️': 'regen', '⛈️': 'gewitter', '❄️': 'schnee', '📜': 'aufgaben', '⚙️': 'einstellungen',
  collect: 'stern', reward: 'geschenk', enter: 'auto', npc: 'person', coin: 'muenze', money: 'muenze', map: 'karte', camera: 'foto', photo: 'foto', car: 'auto', boat: 'boot', plane: 'flugzeug', bike: 'fahrrad', star: 'stern', heart: 'herz', flag: 'flagge', target: 'ziel', pin: 'nadel', route: 'weg', check: 'haken', ok: 'haken', x: 'kreuz', close: 'kreuz', warn: 'warnung', lock: 'schloss', trophy: 'pokal', medal: 'pokal', bell: 'glocke', gift: 'geschenk', music: 'note', clock: 'uhr', time: 'uhr', book: 'buch', game: 'spiel', dice: 'spiel', job: 'aufgaben', quest: 'aufgaben', story: 'aufgaben', settings: 'einstellungen', swan: 'schwan', duck: 'ente', fish: 'fisch', house: 'haus', church: 'turm', train: 'zug', horse: 'pferd', person_: 'person', talk: 'person', beer: 'bier', bread: 'brot', letter: 'brief', search: 'lupe', play: 'start', kamera: 'foto', geld: 'muenze', job_: 'aufgaben', stadt: 'turm', elbe: 'boot', strasse: 'auto', luft: 'flugzeug', sport: 'ball', geschick: 'hand', schwanenteich: 'schwan', kirche: 'turm' };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Name zu einem Zeichen, auch für Emojis und englische Namen; null, wenn es keins gibt */
export const iconName = (n) => n == null ? null : ICONS[n] != null ? n : EMOJI[n] ?? EMOJI[String(n).replace(/️/g, '')] ?? null;
/** SVG als Zeichenkette. Unbekannte Namen: '<svg' geht durch, sonst als Buchstabe gesetzt. */
export function icon(n, cls = '') {
  if (typeof n === 'string' && n.startsWith('<svg')) return n; const k = iconName(n);
  if (k == null) return n ? `<span class="zeichen ${cls}">${esc(n)}</span>` : '';
  return `<svg class="zeichen ${cls}" viewBox="0 0 32 32" aria-hidden="true">${ICONS[k]}</svg>`;
}

// --- Wachssiegel ---
const WACHS = { rot: ['#d6523f', '#b5392b', '#7d2016'], bronze: ['#d69a66', '#a9683a', '#69391a'], silber: ['#eef0ee', '#b3b8b7', '#6d7474'], gold: ['#f6d587', '#d9a441', '#8f6318'], gruen: ['#2f6b66', '#17423f', '#0a2120'], leer: ['#d9ccb0', '#cbbd9e', '#a89a7b'] };
let nr = 0;
/** Wachssiegel: inhalt = Zeichenname oder ein bis zwei Buchstaben */
export function seal(inhalt = '', { farbe = 'rot', seed = 7, cls = '' } = {}) {
  const [h, m, d] = WACHS[farbe] ?? WACHS.rot, id = 'sg' + nr++, n = 26; let s = seed * 9301 + 7, a = []; const rnd = () => (s = (s * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let i = 0; i < n; i++) a.push(pol(50, 50, 40.500 + rnd() * 6 + (i % 7 === seed % 7 ? 2.500 : 0), i / n * Math.PI * 2));
  let p = ''; for (let i = 0; i < n; i++) { const q = a[i], w = a[(i + 1) % n], c = [f1((q[0] + w[0]) / 2), f1((q[1] + w[1]) / 2)]; p += i ? `Q${q} ${c}` : `M${[f1((a[n - 1][0] + q[0]) / 2), f1((a[n - 1][1] + q[1]) / 2)]}Q${q} ${c}`; }
  const k = iconName(inhalt), bild = k ? `<svg x="28" y="28" width="44" height="44" viewBox="0 0 32 32" style="--ritz:${m}">${ICONS[k]}</svg>` : inhalt ? `<text x="50" y="66" text-anchor="middle" font-size="${String(inhalt).length > 1 ? 36 : 46}">${esc(inhalt)}</text>` : '';
  const bildT = bild.replace(/id="[^"]*"/g, '');
  return `<svg class="siegel siegel-${farbe} ${cls}" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="${id}" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="${h}"/><stop offset=".5" stop-color="${m}"/><stop offset="1" stop-color="${d}"/></radialGradient></defs><path d="${p}Z" fill="${d}" transform="translate(1.500 2.500)" opacity=".55"/><path d="${p}Z" fill="url(#${id})"/><path d="M17 38C22 22 38 13 54 14" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="3" stroke-linecap="round"/><circle cx="50" cy="50" r="30.500" fill="${d}" fill-opacity=".22" stroke="${d}" stroke-opacity=".75" stroke-width="1.800"/><circle cx="50.800" cy="51" r="30.500" fill="none" stroke="${h}" stroke-opacity=".6" stroke-width="1"/><g fill="${h}" color="${h}" opacity=".7" transform="translate(1.300 1.500)">${bildT}</g><g fill="${d}" color="${d}">${bildT}</g></svg>`;
}
const MED = [['leer', ''], ['bronze', 'hammer'], ['silber', 'schwan'], ['gold', 'stern']];
/** Medaille als Siegel: 0 leer, 1 Bronze (Hammer), 2 Silber (Schwan), 3 Gold (Stern) */
export const medal = (m, cls = '') => seal(MED[m | 0]?.[1], { farbe: MED[m | 0]?.[0] ?? 'leer', seed: 3 + (m | 0) * 4, cls: 'medaille ' + cls });

// --- Schmuck ---
const spiegel = (s, w) => s + `<g transform="translate(${w} 0) scale(-1 1)">${s}</g>`;
const blatt = (x, y, r, a) => `<path d="M0 0C${r * .3} ${-r * .55} ${r * .9} ${-r * .5} ${r * 1.300} 0 ${r * .9} ${r * .3} ${r * .3} ${r * .25} 0 0z" transform="translate(${x} ${y}) rotate(${a})"/>`;
const wellen = (y, n, w, h = 3, x0 = 0) => { let s = `M${x0} ${y}`; for (let i = 0; i < n; i++) s += `q${w / 4} ${-h} ${w / 2} 0t${w / 2} 0`; return s; };
const SKYLINE = 'M0 60V48h14v-6l5-5 5 5v6h10V38h4v-9l5-6 5 6v9h5v10h6V34h3l1-16h-1l1-4h2c0-5 3-6 4-9l1-5 1 5c1 3 4 4 4 9h2l1 4h-1l1 16h4l22-9 22 9v14h8v-6l6-6 6 6v6h12V40l9-9 9 9v8h10v-6h16v-5l4-7 4 7v5h4V25h1l1-7c0-3 2-4 3-7 1 3 3 4 3 7l1 7h1v8h6v-8h1l1-7c0-3 2-4 3-7 1 3 3 4 3 7l1 7h1v20l16-7 16 7v3h9V40l3-4 3 4 3-4 3 4 3-4 3 4v8h14v-7l7-7 7 7v7h12v-4h16v-6l6-6 6 6v10h14v-5h18V60H0z';
export const ORNAMENT = {
  ranke: ['0 0 240 24', spiegel(`<path class="l" stroke-width="1.800" d="M116 12C100 12 98 4 88 4S74 20 60 20 44 6 32 6 14 16 4 13"/>` + blatt(92, 4.500, 8, -160) + blatt(80, 10, 9, 60) + blatt(66, 19, 9, -150) + blatt(52, 17, 9, -70) + blatt(38, 7, 8, -170) + blatt(26, 8, 8, 70) + blatt(14, 13, 7, -160) + C(4, 13, 2.200), 240) + `<path d="${sternD(120, 12, 7, 3, 8)}"/>`],
  leiste: ['0 0 240 10', `<path d="M0 4h104v2H0zM136 4h104v2H136z"/><path d="M120 0l5 5-5 5-5-5zM110 2l3 3-3 3-3-3zM130 2l3 3-3 3-3-3z"/><path d="M0 7.500h96v.8H0zM144 7.500h96v.8h-96z"/>`],
  wellen: ['0 0 240 18', `<path class="l" stroke-width="2.200" d="${wellen(5, 10, 24, 6)}"/><path class="l" stroke-width="1.500" d="${wellen(10.500, 10, 24, 6, -8)}h8"/><path class="l" stroke-width="1" d="${wellen(15.500, 10, 24, 6)}"/>`],
  skyline: ['0 0 380 60', `<path d="${SKYLINE}"/><path class="r" stroke-width="1" d="M58 38v5M62 38v5M66 38v5M96 40l-14 6M100 39l-14 7M216 32v5M233 32v5"/>`],
  hand: ['0 0 32 32', ICONS.hand], stern: ['0 0 32 32', `<path d="${sternD(16, 16, 14, 5, 8)}"/>`],
};
export const ornament = (n, cls = '') => { const o = ORNAMENT[n] ?? ORNAMENT.leiste; return `<svg class="schmuck schmuck-${n} ${cls}" viewBox="${o[0]}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${o[1]}</svg>`; };

// --- Bildstreifen über den Minispielkarten (320 × 84), dunkel auf Papier ---
const himmel = (h = 40, n = 7) => { let s = ''; for (let i = 0; i < n; i++) { const y = 4 + i * h / n, a = -56 + (i * 67) % 90, l = 40 + (i * 53) % 90; s += `M${a} ${y}h${l}M${a + l + 60} ${y}h${70 - i * 4}M${a + l + 160} ${y}h${30 + i * 3}M${a + l + 230} ${y}h${36 + i * 5}`; } return `<path class="l" stroke-width=".8" opacity=".55" d="${s}"/>`; };
const wolke = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="k" stroke="currentColor" stroke-width="${1.400 / s}" d="${WOLKE}"/><path class="l" stroke-width="${1 / s}" d="M8 16h14M12 13h11"/></g>`;
const V = {
  stadt: `<path d="${strahlen(250, 62, 20, 90, 28)}" opacity=".9" class="messing"/><circle cx="250" cy="62" r="17" class="rot"/><path d="M-70 84V72h14v-7l6-6 6 6v7h9v-9l5-6 5 6v9h6v12zM346 84V72h6v-8l6-7 6 7v8h8v-5l5-5 5 5v5h10v12z"/><g transform="translate(-30 24)"><path d="${SKYLINE}"/><path class="r" stroke-width="1" d="M58 38v5M62 38v5M66 38v5M216 32v5M233 32v5"/></g>`,
  elbe: himmel(30, 5) + `<path d="M58 52A17 17 0 1 1 82 52z" class="rot"/><path d="${strahlen(70, 40, 20, 40, 22, .3, 0, 52)}" class="messing"/><path class="l" stroke-width="2.400" d="${wellen(56, 20, 24, 6, -72)}"/><path class="l" stroke-width="1.800" d="${wellen(64, 20, 24, 6, -80)}"/><path class="l" stroke-width="1.400" d="${wellen(71, 20, 24, 6, -72)}"/><path class="l" stroke-width="1" d="${wellen(78, 20, 24, 6, -82)}"/><g transform="translate(196 -2) scale(1.850)">${P('M3 24h26l-3.500 6h-19z')}${P('M15 6v15H6.500C10 17 13 12.500 15 6zM17 9c4 3 6.500 7 7.500 12H17z')}</g><g transform="translate(118 30) scale(.95)">${ICONS.schwan}</g>`,
  strasse: himmel(34, 6) + `<circle cx="160" cy="44" r="15" class="rot"/><path d="${strahlen(160, 44, 18, 60, 30)}" class="messing"/><path d="M-70 46h460v38H-70z"/><path class="k" d="M156 48h8l70 36H86z"/><path d="M159 50h2l1.500 8h-5zM157 62h6l2 10h-10zM154 76h12l2 8h-16z"/><path class="r" stroke-width="1" d="M-70 56h190M-70 66h166M-70 76h146M200 56h190M224 66h166M244 76h146"/><g transform="translate(222 22) scale(1.700)">${ICONS.auto}</g><g transform="translate(30 14)"><path d="M12 32h3V20h-3zM0 14a13.500 13 0 1 1 27 0 13.500 10 0 1 1-27 0z"/><path class="r" stroke-width="1" d="M6 10c4 3 9 3 14 0M5 16c5 3 11 3 17 0"/></g>`,
  luft: himmel(70, 9) + `<circle cx="258" cy="34" r="18" class="rot"/><path d="${strahlen(258, 34, 21, 44, 24)}" class="messing"/>` + wolke(-40, 26, 2.200) + wolke(196, 40, 1.900) + wolke(72, 50, 1.300) + wolke(318, 14, 1.500) + `<g transform="translate(126 0) scale(2.100) rotate(8 16 16)">${ICONS.flugzeug}</g>`,
  sport: `<path d="${strahlen(160, 46, 30, 190, 36)}" class="messing" opacity=".8"/><circle cx="160" cy="46" r="34" class="k"/><g transform="translate(130 16) scale(1.880)">${ICONS.ball}</g>` + [0, 1].map((i) => `<g transform="${i ? 'translate(320 0) scale(-1 1)' : ''}"><path class="l" stroke-width="2.200" d="M112 78C84 72 72 48 80 14"/>${[[82, 20, -30], [79, 32, 180], [80, 34, -20], [80, 46, 165], [84, 48, -12], [84, 58, 150], [91, 60, -5], [92, 68, 135]].map(([x, y, a]) => blatt(x, y, 14, a)).join('')}</g>`).join(''),
  geschick: `<path d="${strahlen(232, 42, 12, 120, 30)}" class="messing" opacity=".8"/>` + `<g transform="translate(18 -12) scale(3.300)">${ICONS.hand}</g><g transform="translate(150 8)">${['A', '9', '6'].map((c, i) => `<g transform="translate(${i * 46} ${[8, 0, 12][i]}) rotate(${[-6, 3, 9][i]})"><path d="M0 0h40v54H0z"/><path class="r" stroke-width="1" d="M4 4h32v46H4z"/><text x="20" y="42" text-anchor="middle" font-size="42" class="${i === 1 ? 'krot' : 'k'}">${c}</text></g>`).join('')}</g>`,
};
/** Holzschnitt-Streifen je Kategorie: stadt | elbe | strasse | luft | sport | geschick */
export const vignette = (k) => `<svg class="mg-bild" viewBox="-64 0 448 84" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${V[k] ?? V.stadt}</svg>`;

/** Federkiel als Zeiger, Spitze zeigt nach oben, Drehpunkt bei (0,0) */
export const feder = `<g class="feder"><path d="M-1.100 12L0 -37l1.100 49z" class="feder-kiel"/><path d="M.8 12C5 8 6.500-2 5-14 4.500-19 2.500-23 .7-25z" class="feder-fahne"/><path d="M-.8 12C-3.500 8-5 0-4-11c.4-5 2-9 3.300-12z" class="feder-fahne b"/><path d="M1 6l3.500-3M1 1l4-3.500M1-5l3.800-3.500M1-11l3.200-3.500M-1 4l-2.800-2.500M-1-2l-3-3M-1-8l-2.600-3" class="feder-ritz"/></g>`;
