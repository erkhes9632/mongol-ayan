// Соёмбо, далбаа, төрийн сүлдний canvas текстур (3D).
import * as THREE from 'three';
import { drawSoyombo, drawFlag } from '../soyombo-draw.js';
import emblemUrl from './state-emblem.svg?url';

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

/** Сүлдний зургийн өргөн/өндөр (state-emblem.svg viewBox) */
export const EMBLEM_RATIO = 322.79 / 358.51;
/** Төрийн сүлд: SVG ачаалагдмагц зурагдана, түүнээс өмнө бүрэн тунгалаг */
export function emblemTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = Math.round(c.width / EMBLEM_RATIO);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const img = new Image();
  img.onload = () => {
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    t.needsUpdate = true;
  };
  img.src = emblemUrl;
  return t;
}
