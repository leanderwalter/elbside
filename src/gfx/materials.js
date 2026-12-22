// Gemeinsame Materialien. mat('asphalt'), mat('plaster', {color:'#e8d9b0'}). Gleiche Angaben = gleiches Objekt (nie verändern, sonst .clone()).
import * as THREE from 'three';
const cache = new Map();
const BASE = { asphalt: ['#55585c', .95], cobble: ['#8b857b', .9], paving: ['#a8a196', .9], plaster: ['#e6dcc6', .92], brick: ['#94523c', .9], sandstone: ['#cdb68f', .9], concrete: ['#b3b1ab', .9], rooftile: ['#9c4f38', .85], slate: ['#4b5157', .7], copper: ['#6fa08c', .6], wood: ['#8a6440', .85], darkwood: ['#4e3826', .85], metal: ['#9aa1a6', .4, .9], paint: ['#c8342b', .35, .1], rust: ['#7c4a30', .9, .3], glass: ['#9fc3d1', .08, .1], darkglass: ['#26343c', .1, .2], grass: ['#5d8a3c', 1], dirt: ['#7a6248', 1], sand: ['#d6c391', 1], water: ['#3f6f73', .1], gold: ['#d9ae4a', .3, 1], bronze: ['#6d5836', .45, .9], fabric: ['#b7423a', .95], rubber: ['#1d1e20', .9], skin: ['#e0ac86', .7], leaf: ['#4d7a35', .95], bark: ['#5c4836', 1], white: ['#f2f2ee', .7], black: ['#17181a', .7], stone: ['#a39c8f', .95], gravel: ['#96907f', 1], glow: ['#ffe2a6', .6] };
export function mat(name, o = {}) {
  const k = name + JSON.stringify(o); if (cache.has(k)) return cache.get(k);
  const [c, r, m = 0] = BASE[name] ?? BASE.white, x = new THREE.MeshStandardMaterial({ color: o.color ?? c, roughness: o.roughness ?? r, metalness: o.metalness ?? m });
  if (name.includes('glass')) { x.transparent = name === 'glass'; x.opacity = name === 'glass' ? .45 : 1; } if (name === 'glow') { x.emissive.set(o.color ?? c); x.emissiveIntensity = o.glow ?? 1; } if (o.side) x.side = o.side;
  cache.set(k, x); return x;
}
