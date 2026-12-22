// Соёмбо, далбааны canvas текстур (3D).
import * as THREE from 'three';
import { drawSoyombo, drawFlag } from '../soyombo-draw.js';

export { drawSoyombo, soyomboSVG } from '../soyombo-draw.js';

export function soyomboTexture(color = '#f5c518') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  drawSoyombo(c.getContext('2d'), 40, 12, 360, color);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function flagTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const g = c.getContext('2d');
  drawFlag(g, 512);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
