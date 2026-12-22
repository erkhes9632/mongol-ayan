// Тогтвортой (seed-тэй) noise: газрын өндөр, өнгөний холимог, procedural текстур.
import * as THREE from 'three';

// Integer hash → [0,1)
function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * (3 - 2 * t);

/** 2D value noise, [0,1). period>0 бол давтагддаг (tileable). */
export function vnoise(x, y, seed = 0, period = 0) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const fx = fade(x - ix),
    fy = fade(y - iy);
  const w = (a, b) => (period ? hash2(((a % period) + period) % period, ((b % period) + period) % period, seed) : hash2(a, b, seed));
  const a = w(ix, iy),
    b = w(ix + 1, iy),
    c = w(ix, iy + 1),
    d = w(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

export function fbm(x, y, oct = 4, seed = 0, period = 0) {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x * f, y * f, seed + i * 17, period ? period * f : 0);
    n += a;
    a *= 0.5;
    f *= 2;
  }
  return s / n;
}

/** Ridged fbm (уулын нуруу шиг хурц орой) */
export function ridged(x, y, oct = 5, seed = 0) {
  let s = 0,
    a = 0.5,
    f = 1,
    n = 0,
    prev = 1;
  for (let i = 0; i < oct; i++) {
    let v = 1 - Math.abs(vnoise(x * f, y * f, seed + i * 31) * 2 - 1);
    v *= v;
    s += v * a * prev;
    prev = v;
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}

/** Давтагддаг өндрийн зураг → (detail өнгө, normal map) хоёр текстур. */
export function groundTextures(size = 256, seed = 7) {
  const P = 8; // нэг тайлд 8 нүд
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = (x / size) * P,
        v = (y / size) * P;
      // Том толбо + жижиг ширхэг (өвсний иш, хайрга)
      h[y * size + x] = fbm(u, v, 5, seed, P) * 0.75 + fbm(u * 2 + 3.7, v * 2 + 1.3, 3, seed + 99, P * 2) * 0.25;
    }
  const det = new Uint8Array(size * size * 4),
    nor = new Uint8Array(size * size * 4);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const v = at(x, y);
      const g = Math.round(THREE.MathUtils.clamp(v * 1.25 - 0.1, 0, 1) * 255);
      det[i] = det[i + 1] = det[i + 2] = g;
      det[i + 3] = 255;
      const dx = (at(x + 1, y) - at(x - 1, y)) * 3.5,
        dy = (at(x, y + 1) - at(x, y - 1)) * 3.5;
      const l = Math.hypot(dx, dy, 1);
      nor[i] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      nor[i + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      nor[i + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      nor[i + 3] = 255;
    }
  const mk = (data, srgb) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { detail: mk(det, true), normal: mk(nor, false) };
}

/** Seed-тэй санамсаргүй тоо (Math.random-ыг орлоно — ертөнц бүр ижил) */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
