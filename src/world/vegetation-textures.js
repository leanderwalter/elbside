// Gemalte Blatt-, Rinden- und Blumentexturen als ein Texturstapel (sampler2DArray), eine Ebene je Motiv. Gemalt wird in vegetation-malen.js, möglichst im Worker.
import * as THREE from 'three';
import { malen, LAYERS } from './vegetation-malen.js';
import { oderSelbst } from '../core/oder-selbst.js';
import { einmal } from '../core/sparen.js';
export { LAYER, LAYERS, rng } from './vegetation-malen.js';

/** Bildstapel im Worker malen lassen (k = 1 oder 2, doppelt so fein). Aufruf der Antwort () -> Promise: Wer sie braucht und 400 ms nichts bekommt, malt selbst (core/oder-selbst.js) */
export function malenLassen(k = 1, yieldFn, winter = false) {
  const p = new Promise((ok, no) => { const w = new Worker(new URL('./vegetation-worker.js', import.meta.url), { type: 'module', name: 'blaetter' }); w.onmessage = ({ data }) => { w.terminate(); ok(data); }; w.onerror = (e) => { w.terminate(); no(new Error(e.message ?? 'Worker')); }; w.postMessage({ k, winter }); }); p.catch(() => {}); return () => oderSelbst(p, 400, () => malen(yieldFn, k, winter));
}
/** Texturstapel; gemalt: Ergebnis von malenLassen, falls schon unterwegs */
export async function buildTextures(yieldFn, aniso = 4, k = 1, gemalt = malenLassen(k, yieldFn)) {
  const { data, avg, M } = await gemalt(), tex = new THREE.DataArrayTexture(data, M, M, LAYERS); tex.format = THREE.RGBAFormat; tex.type = THREE.UnsignedByteType; tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = aniso; tex.needsUpdate = true; tex.avg = avg; einmal(tex);
  return tex;
}
