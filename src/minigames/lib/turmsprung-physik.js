// Flugmodelle für „Turmsprung“ und „Zielspringen“, ohne Grafik (läuft auch im Test ohne Browser).
// Blickrichtung wie überall: heading 0 = Norden, positiv = links herum, vorwärts = (-sin h, -cos h).
const cl = (v, a, b) => v < a ? a : v > b ? b : v, zu = (k, dt) => 1 - Math.exp(-k * dt), mix = (a, b, t) => a + (b - a) * t;
export { cl, zu, mix };

/** Flügelanzug: Höhe gegen Tempo. f {x,y,z,v,gam,psi,phi,w}; ein {x: +1 rechts, y: +1 Sturz / -1 ziehen}; h = Höhe über Grund, auf = Aufwind m/s */
export function anzugSchritt(f, ein, dt, h = 99, auf = 0) {
  f.phi += (ein.x * 1.05 - f.phi) * zu(7.5, dt);
  if (f.gassenH != null) { f.psi -= f.phi * .62 * dt; let d = f.gassenH - f.psi; d -= Math.PI * 2 * Math.round(d / Math.PI / 2); f.psi += d * zu(Math.abs(ein.x) > .2 ? .7 : 2.6, dt); } // in der Gasse: seitlich gleiten, Nase bleibt der Straße nach
  else f.psi -= f.phi * 1.55 * cl(f.v / 17, .5, 1.1) * dt;
  f.seit = (f.seit ?? 0) + (f.phi * (f.gassenH != null ? 10.5 : 4) - (f.seit ?? 0)) * zu(8, dt);
  let g = ein.y > 0 ? mix(-.13, -1.02, ein.y) : mix(-.13, .5, -ein.y);
  const st = cl((15.5 - f.v) / 6, 0, 1); g = mix(g, -1.12, st * (h < 6 ? .3 : 1)); // zu langsam: Nase fällt
  if (h < 4.2 && g < 0) g *= cl((h - 1.1) / 3.1, 0, 1); // Bodenpolster
  if (h < 2 && ein.y <= .1 && f.v > 12) g = Math.max(g, (2 - h) * .16);
  f.gam += (g - f.gam) * zu(h < 5 && g > f.gam ? 6.5 : 3.4, dt);
  f.v += (-9.81 * Math.sin(f.gam) - 8e-5 * f.v ** 3 * (1 + .8 * Math.max(0, -ein.y) + .3 * Math.abs(f.phi))) * dt; f.v = cl(f.v, 5, 42);
  f.w += (auf - f.w) * zu(auf > f.w ? 5 : f.traeg ?? 1.6, dt);
  const c = Math.cos(f.gam) * f.v; const q = f.seit; f.vx = -Math.sin(f.psi) * c + Math.cos(f.psi) * q; f.vz = -Math.cos(f.psi) * c - Math.sin(f.psi) * q; f.vy = Math.sin(f.gam) * f.v + f.w;
  f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; return f;
}

/** Gleitschirm. s {x,y,z,v,psi,phi,br,zieh}; ein {x, y: +1 schneller / -1 bremsen}; wind {x,z}. Kurzes, spätes Bremsen fängt ab, langes Bremsen lässt durchsacken. */
export function schirmSchritt(s, ein, dt, wind = { x: 0, z: 0 }) {
  const auf = s.auf ?? 1; // Öffnung 0..1
  s.phi += (ein.x * .95 - s.phi) * zu(3.2, dt); s.psi -= s.phi * 1.28 * auf * dt;
  s.br += (Math.max(0, -ein.y) - s.br) * zu(6, dt); s.zieh = s.br > .6 ? (s.zieh ?? 0) + dt : Math.max(0, (s.zieh ?? 0) - dt * 2);
  const fr = Math.max(0, ein.y), sack = cl((s.zieh - 1.7) / .8, 0, 1), kv = s.kv ?? 1, ks = s.ks ?? 1, vt = (8.2 + 3.8 * fr - 5.4 * s.br) * kv;
  s.v += (vt - s.v) * zu(1.9, dt);
  const sink = (3.4 + 3 * fr - .9 * s.br + 3.4 * s.phi * s.phi) * ks - .85 * Math.max(0, s.v - vt) * s.br * (1 - sack) + 3.2 * sack;
  s.sink = (s.sink ?? sink) + (sink - (s.sink ?? sink)) * zu(5, dt);
  s.vx = -Math.sin(s.psi) * s.v * auf + wind.x; s.vz = -Math.cos(s.psi) * s.v * auf + wind.z; s.vy = -s.sink;
  s.x += s.vx * dt; s.z += s.vz * dt; s.y += s.vy * dt; return s;
}

/** Schlossstraße als Linie: s in Metern ab Schlossplatz (x = -342) */
const L = [-342, -4.5, -330.8, -3.1, -307.8, -.8, -291.5, .3, -276.5, 1, -269.1, .9, -265.3, .6, -246.4, -1, -236.9, -1.4, -227.4, -1.5, -205.4, -.3, -184.9, 1, -167.2, 2.3, -148.5, 4.1, -130.4, 5.8, -112.1, 7.9, -79.5, 12.6, -60.9, 15.3, -48, 17.5];
/** Punkt der Straßenmitte bei Weltkoordinate x: {x, z, h (Richtung nach Osten), nx, nz (nach rechts = Süden)} */
export function gasse(x) { let i = 2; while (i < L.length - 2 && x > L[i]) i += 2; const dx = L[i] - L[i - 2], dz = L[i + 1] - L[i - 1], l = Math.hypot(dx, dz), t = (x - L[i - 2]) / dx; return { x, z: L[i - 1] + dz * t, h: Math.atan2(-dx, -dz), nx: -dz / l, nz: dx / l }; }

/** Freier Fall in Bauchlage. f {x,y,z,vx,vy,vz}; ein {x: rechts, y: vor, sturz}; psi = Blickrichtung der Kamera */
export function fallSchritt(f, ein, dt, psi) {
  const s = Math.sin(psi), c = Math.cos(psi), l = Math.max(1, Math.hypot(ein.x, ein.y)), x = ein.x / l, y = ein.y / l, v = ein.sturz ? 14 : 19, tx = (x * c - y * s) * v, tz = (-x * s - y * c) * v, k = zu(ein.sturz ? 1.9 : 2.7, dt);
  f.vx += (tx - f.vx) * k; f.vz += (tz - f.vz) * k; f.vy += ((ein.sturz ? -76 : -50) - f.vy) * zu(f.vy > -30 ? .55 : 1.7, dt); f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
  f.nick = (f.nick ?? 0) + ((ein.sturz ? -1.05 : -y * .38) - (f.nick ?? 0)) * zu(6, dt); f.roll = (f.roll ?? 0) + (x * .5 - (f.roll ?? 0)) * zu(6, dt); return f;
}
