// Weltkoordinaten, siehe docs/DATEN.md. x = Ost, z = Süd, y = NHN - 64 m.
export const LAT0 = 51.8664, LON0 = 12.6436, Y0 = 64;
export const X0 = -5120, X1 = 5120, Z0 = -4096, Z1 = 3584, TILE = 512, NTX = 20, NTZ = 15;
const a = 6378137, f = 1 / 298.257222101, n = f / (2 - f), A = a / (1 + n) * (1 + n * n / 4 + n ** 4 / 64);
const al = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
const e = 2 * Math.sqrt(n) / (1 + n), R = Math.PI / 180;
function tm(lat, lon) {
  const s = Math.sin(lat * R), t = Math.sinh(Math.atanh(s) - e * Math.atanh(e * s)), l = (lon - LON0) * R;
  const xi = Math.atan2(t, Math.cos(l)), et = Math.atanh(Math.sin(l) / Math.hypot(1, t));
  let E = et, N = xi;
  for (let j = 0; j < 3; j++) { const k = 2 * (j + 1); E += al[j] * Math.cos(k * xi) * Math.sinh(k * et); N += al[j] * Math.sin(k * xi) * Math.cosh(k * et); }
  return [A * E, A * N];
}
const N0 = tm(LAT0, LON0)[1];
/** WGS84 -> {x, z} */
export function toLocal(lat, lon) { const [E, N] = tm(lat, lon); return { x: E, z: N0 - N }; }
export const tileOf = (x, z) => [Math.floor((x - X0) / TILE), Math.floor((z - Z0) / TILE)];
export const inWorld = (x, z, m = 0) => x > X0 + m && x < X1 - m && z > Z0 + m && z < Z1 - m;
