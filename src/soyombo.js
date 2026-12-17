import * as THREE from 'three';
import { drawSoyombo } from './soyombo-draw.js';

export { drawSoyombo, soyomboSVG } from './soyombo-draw.js';

export function soyomboTexture(color = '#f5c518') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  drawSoyombo(c.getContext('2d'), 0, 10, 1, color);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function flagTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c4272f'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#015197'; g.fillRect(171, 0, 170, 256);
  drawSoyombo(g, 42, 20, 0.6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
