// Sichtbare Auffahrten zu physics.js bridgeRamps: ein Netz für alle, damit Autos an den Brückenenden nicht über unsichtbare Schrägen fahren.
import * as THREE from 'three';
const COL = { road: new THREE.Color('#424243'), cobble: new THREE.Color('#6f6a63'), path: new THREE.Color('#9b9284'), side: new THREE.Color('#8d8a83') };

export function rampMesh(world, list) {
  const P = [], C = [], tri = (a, b, c, k) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(k.r, k.g, k.b); }, quad = (a, b, c, d, k) => { tri(a, b, c, k); tri(a, c, d, k); };
  for (const r of list) {
    if (Math.abs(r.yd - world.height(r.p[0], r.p[1])) < .12) continue; const k = r.c <= 6 ? r.s === 1 ? COL.cobble : COL.road : COL.path, hw = r.w / 2, R = []; let s = 0;
    for (let i = 0; i < r.p.length; i += 2) { // alle 2 m ein Querschnitt
      const x = r.p[i], z = r.p[i + 1], a = Math.max(0, i - 2), b = Math.min(r.p.length - 2, i + 2), l = Math.hypot(r.p[b] - r.p[a], r.p[b + 1] - r.p[a + 1]) || 1, nx = -(r.p[b + 1] - r.p[a + 1]) / l, nz = (r.p[b] - r.p[a]) / l;
      if (i) { const q = R[R.length - 1], d = Math.hypot(x - q.x, z - q.z), n = Math.ceil(d / 2); for (let j = 1; j < n; j++) { const t = j / n; R.push({ x: q.x + (x - q.x) * t, z: q.z + (z - q.z) * t, nx: q.nx + (nx - q.nx) * t, nz: q.nz + (nz - q.nz) * t, s: s + d * t }); } s += d; } R.push({ x, z, nx, nz, s });
    }
    const pt = (q, side) => { const x = q.x + q.nx * hw * side, z = q.z + q.nz * hw * side, g = world.height(x, z), y = r.yd + (r.ye - r.yd) * Math.min(1, q.s / r.L); return [x, Math.max(y, g) + .05, z, g, y - g]; };
    for (let i = 1; i < R.length; i++) { const a = pt(R[i - 1], -1), b = pt(R[i - 1], 1), c = pt(R[i], 1), d = pt(R[i], -1), t = (p) => [p[0], p[1], p[2]]; if (Math.max(a[4], b[4], c[4], d[4]) < .03) continue; const u = (p) => [p[0], p[3] - .4, p[2]]; quad(t(a), t(b), t(c), t(d), k); if (a[1] - a[3] > .08 || d[1] - d[3] > .08) quad(t(a), t(d), u(d), u(a), COL.side); if (b[1] - b[3] > .08 || c[1] - c[3] > .08) quad(t(c), t(b), u(b), u(c), COL.side); }
  }
  if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.name = 'brueckenrampen'; m.matrixAutoUpdate = false; return m;
}
