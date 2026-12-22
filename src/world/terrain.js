// Platzhalter-Gelände (wird ersetzt): grobes Netz mit Luftbild.
import { X0, Z0, TILE, NTX, NTZ } from '../core/geo.js';
export default { id: 'terrain', async init({ THREE, scene, world }) {
  const tex = await new THREE.TextureLoader().loadAsync('data/ortho.webp').catch(() => null); if (tex) { tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; tex.flipY = false; }
  const m = new THREE.MeshStandardMaterial({ map: tex, color: tex ? '#fff' : '#7f9b5a', roughness: 1 }), N = 32;
  for (let i = 0; i < NTX; i++) for (let j = 0; j < NTZ; j++) { const g = new THREE.PlaneGeometry(TILE, TILE, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv, ox = X0 + (i + .5) * TILE, oz = Z0 + (j + .5) * TILE; for (let k = 0; k < p.count; k++) { const x = p.getX(k) + ox, z = p.getZ(k) + oz; p.setXYZ(k, x, world.height(x, z), z); u.setXY(k, (x - X0) / TILE / NTX, (z - Z0) / TILE / NTZ); } g.computeVertexNormals(); const q = new THREE.Mesh(g, m); q.receiveShadow = true; scene.add(q); }
} };
