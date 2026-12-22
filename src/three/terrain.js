// Тал нутаг: өргөн тэгш тал, зөөлөн долгио, алсын давхар уулс, салхинд найгах өвс.
// Өнгө нь «splat» жингээр (хуурай өвс, сүрлэн шар, чулуу, шороо) холилдоно. Палитр нь uniform тул
// 2-р үе шатны B хэсэгт улирлаар (ногоон → шаргал → цас) жигд шилжүүлж болно.
import * as THREE from 'three';
import { fbm, ridged, vnoise, groundTextures, rng } from '../noise.js';

// Тал нутгийн палитр (sRGB hex) — бүдэг, байгалийн
const PALETTE = {
  lush: '#65733c', // ногоон өвс (зуны эхэн)
  dry: '#7f8048', // хуурай ногоовтор
  straw: '#9a8d61', // сүрлэн шар
  rock: '#7a736a', // чулуу, хайрга
  dirt: '#8b7558', // шороо, зам
};

// Улирлын палитр (sRGB). atmos.js нь эдгээрийн хооронд 2.5 секундэд lerp хийнэ.
//   snow — цасан бүрхүүл (0–1, хавар толбо, өвөл бүтэн), grassH — өвсний өндөр, grassTint — өвсний өнгөний үржүүлэгч,
//   snowLine — уулын цасны шугам (м), mtTint — уулын өнгө
export const SEASON_LAND = {
  spring: {
    lush: '#6d7444',
    dry: '#857b55',
    straw: '#9a8b66',
    rock: '#7a736a',
    dirt: '#86705a',
    snow: 0.24,
    grassH: 0.55,
    grassTint: [0.95, 0.92, 0.8],
    snowLine: 55,
    mtTint: [0.95, 0.93, 0.92],
  },
  summer: {
    lush: '#5d7536',
    dry: '#6f7d3e',
    straw: '#8f8c58',
    rock: '#7a736a',
    dirt: '#8b7558',
    snow: 0,
    grassH: 1.1,
    grassTint: [0.9, 1.06, 0.82],
    snowLine: 9999,
    mtTint: [0.92, 1.02, 0.9],
  },
  autumn: {
    lush: '#a08a4a',
    dry: '#ad9152',
    straw: '#bba062',
    rock: '#7d7568',
    dirt: '#8b7558',
    snow: 0,
    grassH: 0.9,
    grassTint: [1.7, 1.22, 0.55],
    snowLine: 120,
    mtTint: [1.08, 0.98, 0.86],
  },
  winter: {
    lush: '#8a8269',
    dry: '#968a6c',
    straw: '#a39674',
    rock: '#77726c',
    dirt: '#6d6153',
    snow: 0.9,
    grassH: 0.4,
    grassTint: [1.3, 1.18, 1.0],
    snowLine: 12,
    mtTint: [0.95, 0.96, 1.0],
  },
};

const SPLAT_GLSL = /* glsl */ `
uniform sampler2D uDetail;
#ifdef USE_GTEX
uniform sampler2D tGrassA, tDryA, tDirtA, tGravelA, tSnowA;
uniform vec3 aGrass, aDry, aDirt, aGravel, aSnow;
#ifdef USE_GTEX_N
uniform sampler2D tGrassN, tDirtN, tSnowN;
#endif
#endif
uniform vec3 uLush, uDry, uStraw, uRock, uDirt;
uniform float uSnow, uFrost, uTime, uCloudSh;
float cloudShadow(vec2 wp) {
  if (uCloudSh < 0.001) return 1.0;
  float n = texture2D(uDetail, (wp + vec2(uTime * 4.0, uTime * 1.6)) * 0.0021).r * 0.7 + texture2D(uDetail, (wp + vec2(uTime * 4.0, uTime * 1.6)) * 0.0047 + 0.3).r * 0.3;
  return 1.0 - smoothstep(0.52, 0.7, n) * uCloudSh;
}
varying vec4 vSplat;
varying vec3 vWPos;
`;

export function createLand(stationPos, tier) {
  // ---------- Зам ба өртөөнөөс хэр хол вэ ----------
  const pathCurve = new THREE.CatmullRomCurve3(stationPos.map(([x, z]) => new THREE.Vector3(x, 0, z + 9)));
  const CAP = 60;
  const pts = [...pathCurve.getPoints(400), ...stationPos.map(([x, z]) => ({ x, z }))].sort((a, b) => a.x - b.x);
  const px = Float32Array.from(pts, (p) => p.x),
    pz = Float32Array.from(pts, (p) => p.z);
  const lowerBound = (v) => {
    let lo = 0,
      hi = px.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (px[m] < v) lo = m + 1;
      else hi = m;
    }
    return lo;
  };
  const distToPath = (x, z) => {
    let d = CAP * CAP;
    for (let i = lowerBound(x - CAP); i < px.length && px[i] <= x + CAP; i++) {
      const dx = px[i] - x,
        dz = pz[i] - z,
        q = dx * dx + dz * dz;
      if (q < d) d = q;
    }
    return Math.sqrt(d);
  };
  const road = pathCurve.getPoints(600).sort((a, b) => a.x - b.x);
  const rx = Float32Array.from(road, (p) => p.x),
    rz = Float32Array.from(road, (p) => p.z);
  const distToRoad = (x, z) => {
    let lo = 0,
      hi = rx.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (rx[m] < x - 6) lo = m + 1;
      else hi = m;
    }
    let d = 36;
    for (let i = lo; i < rx.length && rx[i] <= x + 6; i++) {
      const dx = rx[i] - x,
        dz = rz[i] - z,
        q = dx * dx + dz * dz;
      if (q < d) d = q;
    }
    return Math.sqrt(d);
  };
  const distToStation = (x, z) => Math.min(...stationPos.map(([sx, sz]) => Math.hypot(sx - x, sz - z)));

  // ---------- Өндөр: тэгш тал, урт долгио, хойд зүгт зөөлөн толгод ----------
  const heightAt = (x, z) => {
    const f = THREE.MathUtils.smoothstep(distToPath(x, z), 16, 60);
    let h = (fbm(x * 0.006, z * 0.006, 3, 11) - 0.45) * 14 + (fbm(x * 0.025, z * 0.025, 2, 5) - 0.5) * 3;
    h += Math.max(0, -z - 110) * 0.09 * fbm(x * 0.01, z * 0.01, 2, 3); // хойд зүгийн толгод
    // Газрын зах руу аажмаар тэгширнэ (уулстай залгана)
    const edge = 1 - THREE.MathUtils.smoothstep(Math.hypot(x / 1.35, z + 20), 520, 660);
    return h * f * edge;
  };

  // ---------- Splat жин: [хуурай, сүрэл, чулуу, шороо] ----------
  const splatAt = (x, z, slope = 0) => {
    const dry = THREE.MathUtils.smoothstep(fbm(x * 0.012, z * 0.012, 3, 21), 0.38, 0.62);
    const straw = THREE.MathUtils.smoothstep(fbm(x * 0.04 + 7, z * 0.04, 3, 33), 0.55, 0.78) * 0.8;
    const rock = THREE.MathUtils.clamp(
      THREE.MathUtils.smoothstep(slope, 0.18, 0.4) + THREE.MathUtils.smoothstep(vnoise(x * 0.09, z * 0.09, 41), 0.86, 0.97) * 0.5,
      0,
      1,
    );
    // Зам: машин, тэрэгний хоёр мөр (хооронд нь өвс)
    const dr = distToRoad(x, z);
    const ruts = Math.max(0, 1 - Math.abs(dr - 1.1) / 0.55) * (0.65 + 0.35 * vnoise(x * 0.3, z * 0.3, 7));
    // Өртөөний талбай: гишгэгдсэн шороо, зах руу өвстэй холилдоно
    const ds = distToStation(x, z);
    const plaza = (1 - THREE.MathUtils.smoothstep(ds, 2.5, 8.5)) * (0.35 + 0.65 * fbm(x * 0.35, z * 0.35, 2, 9));
    const dirt = THREE.MathUtils.clamp(Math.max(ruts, plaza * 0.7), 0, 1);
    return [dry, straw, rock, dirt];
  };

  // ---------- Газрын mesh: төв хэсэгт нягт (нүд нь төвөөсөө холдох тусам томорно) ----------
  const NX = Math.round(150 * tier.terrainSeg),
    NZ = Math.round(110 * tier.terrainSeg);
  const HX = 1000,
    HZ = 760,
    CZ = -20;
  const warp = (u) => u * (0.25 + 0.75 * u * u); // [-1,1] → төвд нягт
  const geo = new THREE.PlaneGeometry(2, 2, NX, NZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = warp(pos.getX(i)) * HX,
      z = warp(pos.getZ(i)) * HZ + CZ;
    pos.setXYZ(i, x, heightAt(x, z), z);
    uv.setXY(i, x / 4.5, z / 4.5); // normal map-ийн давталт (метрээр)
  }
  geo.computeVertexNormals();
  const splat = new Float32Array(pos.count * 4);
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const s = splatAt(pos.getX(i), pos.getZ(i), 1 - nrm.getY(i));
    splat.set(s, i * 4);
  }
  geo.setAttribute('aSplat', new THREE.BufferAttribute(splat, 4));

  const tex = groundTextures(256);
  const uniforms = {
    uDetail: { value: tex.detail },
    uLush: { value: new THREE.Color(PALETTE.lush) },
    uDry: { value: new THREE.Color(PALETTE.dry) },
    uStraw: { value: new THREE.Color(PALETTE.straw) },
    uRock: { value: new THREE.Color(PALETTE.rock) },
    uDirt: { value: new THREE.Color(PALETTE.dirt) },
    uSnow: { value: 0 },
    uTime: { value: 0 },
    uCloudSh: { value: 0 }, // үүлний сүүдэр газар гулсана (atmos.js: өдөр, цэлмэг үед)
    uFrost: { value: 0 }, // цан: цасан дээрх гялтганасан мөсөн талст (зөвхөн Өндөр)
  };
  const mat = new THREE.MeshStandardMaterial({
    roughness: 0.97,
    metalness: 0,
    normalMap: tex.normal,
    normalScale: new THREE.Vector2(0.5, 0.5),
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aSplat;\nvarying vec4 vSplat;\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = aSplat;\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${SPLAT_GLSL}`)
      .replace(
        '#include <map_fragment>',
        /* glsl */ `
        // Хоёр өөр хэмжээгээр уншиж давталтыг нууна
        float d1 = texture2D(uDetail, mat2(0.8, -0.6, 0.6, 0.8) * vWPos.xz * 0.13).r;
        float d2 = texture2D(uDetail, vWPos.xz * 0.037 + 0.5).r;
        float d3 = texture2D(uDetail, vWPos.xz * 0.006).r;
        float wDry = clamp(vSplat.x + (d3 - 0.5) * 0.6, 0.0, 1.0);
        float wStraw = clamp(vSplat.y + (d2 - 0.55) * 0.5, 0.0, 1.0);
        float wRock = clamp(vSplat.z * (0.6 + d1 * 0.8), 0.0, 1.0);
        float dirt = smoothstep(0.25, 0.75, vSplat.w + (d1 - 0.5) * 0.55 + (d2 - 0.5) * 0.3);
        float snowK = 0.0;
        if (uSnow > 0.001) {
          float m = d3 * 0.5 + d2 * 0.35 + d1 * 0.15;
          snowK = smoothstep(m - 0.05, m + 0.05, uSnow * 1.12 - 0.06) * (1.0 - dirt * 0.45);
        }
        #ifdef USE_GTEX
          // Бодит фото-скан (CC0): улирлын өнгө × текстурын ширхэг (албедо / дундаж). Хоёр масштаб, эргүүлсэн —
          // эзлэх хувийг том noise-оор солих тул давталт харагдахгүй.
          vec2 uv1 = vWPos.xz / 2.6, uv2 = mat2(0.8, -0.6, 0.6, 0.8) * vWPos.xz / 8.3;
          float tB = smoothstep(0.32, 0.68, d3 * 0.7 + d1 * 0.3);
          vec3 dG = mix(texture2D(tGrassA, uv1).rgb, texture2D(tGrassA, uv2).rgb, tB) / aGrass;
          dG = mix(vec3(dot(dG, vec3(0.33))), dG, 0.55);
          vec3 col = mix(uLush, uDry, wDry) * dG;
          if (wStraw > 0.01) { vec3 d = texture2D(tDryA, uv1 * 0.9 + 0.3).rgb / aDry; col = mix(col, uStraw * mix(vec3(dot(d, vec3(0.33))), d, 0.4), wStraw); }
          if (wRock > 0.01) { vec3 d = texture2D(tGravelA, uv1 * 0.8).rgb / aGravel; col = mix(col, uRock * vec3(dot(d, vec3(0.33))), wRock); }
          if (dirt > 0.01) { vec3 d = texture2D(tDirtA, uv1 * 0.7).rgb / aDirt; col = mix(col, uDirt * mix(vec3(dot(d, vec3(0.33))), d, 0.5), dirt); }
          col *= 0.9 + d2 * 0.2;
          if (snowK > 0.001) { vec3 d = texture2D(tSnowA, uv1 * 0.6).rgb / aSnow; col = mix(col, vec3(0.72, 0.75, 0.81) * clamp(d, 0.6, 1.4), snowK); }
          #ifdef USE_GTEX_N
            vec4 gNR = mix(texture2D(tGrassN, uv1), texture2D(tGrassN, uv2), tB);
            if (dirt > 0.01) gNR = mix(gNR, texture2D(tDirtN, uv1 * 0.7), dirt);
            if (snowK > 0.01) gNR = mix(gNR, texture2D(tSnowN, uv1 * 0.6), snowK);
          #endif
        #else
          vec3 col = mix(uLush, uDry, wDry);
          col = mix(col, uStraw, wStraw);
          col = mix(col, uRock, wRock);
          col = mix(col, uDirt * (0.85 + d2 * 0.3), dirt);
          col *= 0.82 + d1 * 0.26 + (d2 - 0.5) * 0.16;
          col = mix(col, vec3(0.72, 0.75, 0.81) * (0.9 + d1 * 0.14 + (d2 - 0.5) * 0.1), snowK);
        #endif
        diffuseColor.rgb *= col * cloudShadow(vWPos.xz);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        #ifdef USE_GTEX_N
          roughnessFactor = mix(roughnessFactor, gNR.b, 0.7);
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        #ifdef USE_GTEX_N
          vec3 mapN = vec3((gNR.rg * 2.0 - 1.0) * 0.85, 0.0);
          mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
          normal = normalize(tbn * mapN);
        #else
          #include <normal_fragment_maps>
        #endif`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        if (uFrost > 0.001) {
          vec2 gc = floor(vWPos.xz * 22.0);
          float gl = step(0.993, fract(sin(dot(gc, vec2(12.9898, 78.233))) * 43758.5453));
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * gl * snowK * uFrost;
        }`,
      );
  };
  const ground = new THREE.Mesh(geo, mat);
  ground.receiveShadow = true;
  ground.name = 'ground';
  /** Бодит текстур (textures.js). Ачаалагдаагүй бол procedural хувилбар үлдэнэ. */
  ground.userData.setTextures = (G) => {
    const cap = (k) => k[0].toUpperCase() + k.slice(1);
    for (const k of ['grass', 'dry', 'dirt', 'gravel', 'snow']) {
      uniforms['t' + cap(k) + 'A'] = { value: G[k].albedo };
      uniforms['a' + cap(k)] = { value: new THREE.Vector3(...G[k].avg) };
      if (G[k].nr) uniforms['t' + cap(k) + 'N'] = { value: G[k].nr };
    }
    mat.defines = { USE_GTEX: '' };
    if (G.grass.nr) {
      mat.defines.USE_GTEX_N = '';
      mat.normalMap = G.grass.nr;
    } // normalMap: tbn (tangent frame) бэлдэнэ
    mat.needsUpdate = true;
  };

  return { ground, heightAt, distToPath, distToStation, splatAt, pathCurve, uniforms, mountains: mountains(), palette: PALETTE };
}

// ---------- Алсын уулс: зууван цагираг, хойд зүгтээ өндөр, цастай оргил ----------
function mountains() {
  const SEG = 520,
    RINGS = 34,
    R0 = 620,
    R1 = 2100,
    CZ = -20,
    SX = 1.35;
  const pos = [],
    col = [],
    idx = [];
  const grass = new THREE.Color('#5f6340'),
    rock = new THREE.Color('#6d675e'),
    dark = new THREE.Color('#4a4a44'),
    snow = new THREE.Color('#e9ebee');
  const c = new THREE.Color();
  for (let j = 0; j <= RINGS; j++) {
    const t = j / RINGS,
      r = R0 + (R1 - R0) * Math.pow(t, 1.35);
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2;
      const ca = Math.cos(a),
        sa = Math.sin(a);
      const north = 0.55 + 0.75 * Math.max(0, -sa) ** 1.2; // хойд зүгт (−z) өндөр
      const env = THREE.MathUtils.smoothstep(r, R0, R0 + 160);
      const rr = ridged(ca * 2.6 + r * 0.0035, sa * 2.6 + r * 0.0035, 4, 3);
      const base = fbm(ca * 1.4 + 10, sa * 1.4 + r * 0.0015, 3, 8);
      let h = (rr * 120 + base * 70 - 22) * north * env;
      h = Math.max(-4, h);
      const x = ca * r * SX,
        z = sa * r + CZ;
      pos.push(x, h - 3, z);
      const slopeN = rr; // нурууны орой чулуурхаг
      c.copy(grass)
        .lerp(rock, THREE.MathUtils.smoothstep(h, 30, 100) * 0.9 + slopeN * 0.1)
        .lerp(dark, base * 0.45);
      if (h > 125) c.lerp(snow, THREE.MathUtils.smoothstep(h, 125, 180) * 0.75 * Math.max(0, -sa));
      col.push(c.r, c.g, c.b);
    }
  }
  const W = SEG + 1;
  for (let j = 0; j < RINGS; j++)
    for (let i = 0; i < SEG; i++) {
      const a = j * W + i,
        b = a + 1,
        d = a + W,
        e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const uniforms = { uSnowLine: { value: 9999 }, uMtTint: { value: new THREE.Color(1, 1, 1) } };
  // Агаарын гүн: хол уулс хөхөвтөр саарал болж бүдгэрнэ (нүүр хуудасны давхар нуруутай адил)
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = (modelMatrix * vec4(position, 1.0)).y;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSnowLine;\nuniform vec3 uMtTint;\nvarying float vWY;')
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        diffuseColor.rgb *= uMtTint;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.9, 0.95), smoothstep(uSnowLine, uSnowLine + 35.0, vWY) * 0.92);`,
      )
      .replace(
        '#include <fog_fragment>',
        /* glsl */ `
      #ifdef USE_FOG
        float fogF = (1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth)) * 0.86;
        vec3 aerial = fogColor * vec3(0.52, 0.6, 0.74);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, aerial, fogF);
      #endif`,
      );
  };
  const m = new THREE.Mesh(g, mat);
  m.name = 'mountains';
  m.userData.uniforms = uniforms;
  return m;
}

// ---------- Өвс: бөөгнөрөл бүрт 9 иш, InstancedMesh, shader-ээр салхинд найгана ----------
function clumpGeometry() {
  const R = rng(5);
  const pos = [],
    col = [],
    nor = [],
    idx = [];
  const BLADES = 9;
  for (let b = 0; b < BLADES; b++) {
    const a = R() * Math.PI * 2,
      rad = R() * 0.22;
    const bx = Math.cos(a) * rad,
      bz = Math.sin(a) * rad;
    const h = 0.11 + R() * 0.24,
      w = 0.016 + R() * 0.014; // тал нутгийн өвс намхан (10–35 см)
    const yaw = R() * Math.PI,
      lean = (R() - 0.5) * 0.5 + 0.15;
    const dx = Math.cos(yaw),
      dz = Math.sin(yaw); // ишний өргөн
    const lx = Math.cos(yaw + 1.57) * lean,
      lz = Math.sin(yaw + 1.57) * lean; // налалт
    const base = pos.length / 3;
    const seg = [
      [0, 1],
      [0.55, 0.75],
      [1, 0],
    ]; // [өндрийн хэсэг, өргөний хэсэг]
    for (const [s, k] of seg) {
      const y = s * h,
        bend = s * s * h;
      const cx = bx + lx * bend,
        cz = bz + lz * bend;
      if (k > 0) {
        pos.push(cx - dx * w * k, y, cz - dz * w * k, cx + dx * w * k, y, cz + dz * w * k);
        for (let q = 0; q < 2; q++) {
          col.push(s, s, s);
          nor.push(0, 1, 0);
        }
      } else {
        pos.push(cx, y, cz);
        col.push(1, 1, 1);
        nor.push(0, 1, 0);
      }
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute(
    'aT',
    new THREE.Float32BufferAttribute(
      col.filter((_, i) => i % 3 === 0),
      1,
    ),
  ); // ишний өндрийн хэсэг 0..1
  g.setIndex(idx);
  return g;
}

/** Өртөө бүрийн эргэн тойронд тусдаа InstancedMesh (frustum culling ажиллана). */
export function createGrass(land, stationPos, maxCount) {
  const geo = clumpGeometry();
  const uTime = { value: 0 };
  const uWind = { value: 1 };
  const uH = { value: 1 }; // улирлын өндөр
  const uTint = { value: new THREE.Color(1, 1, 1) }; // улирлын өнгө
  const uSnowG = { value: 0 }; // цасанд дарагдсан доод хэсэг
  const pal = land.uniforms;
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime;
    sh.uniforms.uWind = uWind;
    Object.assign(sh.uniforms, { uH, uTint, uSnowG, uDetail: pal.uDetail, uCloudSh: pal.uCloudSh });
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aT;\nuniform float uTime, uWind, uH;\nvarying float vT, vGust;\nvarying vec2 vIP;',
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vT = aT;
        transformed.y *= uH;
        vIP = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]);
        float gust = sin(uTime * 0.9 + ip.x * 0.045 + ip.z * 0.03) * 0.5 + 0.5;
        float sway = sin(uTime * 2.3 + ip.x * 0.7 + ip.z * 0.4) * (0.35 + gust * 0.65) + sin(uTime * 4.7 + ip.z * 1.3) * 0.15;
        float k = aT * aT * uWind;
        vGust = gust * aT;
        transformed.x += sway * 0.12 * k;
        transformed.z += sway * 0.07 * k;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uTint;\nuniform float uSnowG, uTime, uCloudSh;\nuniform sampler2D uDetail;\nvarying float vT, vGust;\nvarying vec2 vIP;\nfloat cloudShadow(vec2 wp) {\n  if (uCloudSh < 0.001) return 1.0;\n  float n = texture2D(uDetail, (wp + vec2(uTime * 4.0, uTime * 1.6)) * 0.0021).r * 0.7 + texture2D(uDetail, (wp + vec2(uTime * 4.0, uTime * 1.6)) * 0.0047 + 0.3).r * 0.3;\n  return 1.0 - smoothstep(0.52, 0.7, n) * uCloudSh;\n}',
      )
      .replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n// салхины давалгаа: бөхийсөн өвсний цайвар тал гялалзана (тал нутгаар гүйх долгио)\ndiffuseColor.rgb *= mix(0.42, 1.12, vT) * uTint * (0.9 + 0.28 * vGust) * cloudShadow(vIP);\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.75, 0.81), uSnowG * (1.0 - vT));',
      );
  };

  const tmpC = new THREE.Color(),
    cL = pal.uLush.value,
    cD = pal.uDry.value,
    cS = pal.uStraw.value,
    cR = pal.uRock.value;
  const colorAt = (x, z, R) => {
    const [dry, straw, rock] = land.splatAt(x, z);
    tmpC
      .copy(cL)
      .lerp(cD, dry)
      .lerp(cS, straw)
      .lerp(cR, rock * 0.4);
    return tmpC.multiplyScalar(0.92 + R() * 0.22);
  };

  // Байршил: 70% нь өртөөнүүдийн ойр (камер тэнд байдаг), 30% нь замын дагуу
  const groups = stationPos.map(([x, z]) => ({ cx: x, cz: z, list: [] }));
  const scatter = [];
  const R = rng(17);
  const dummy = new THREE.Object3D();
  let guard = 0;
  while (groups.reduce((s, g) => s + g.list.length, 0) + scatter.length < maxCount && guard++ < maxCount * 6) {
    let x, z, target;
    if (R() < 0.7) {
      const g = groups[Math.floor(R() * groups.length)];
      const a = R() * Math.PI * 2,
        r = 4 + Math.pow(R(), 0.8) * 32;
      x = g.cx + Math.cos(a) * r;
      z = g.cz + Math.sin(a) * r * 0.9 + 6;
      target = g.list;
    } else {
      const p = land.pathCurve.getPoint(R());
      x = p.x + (R() - 0.5) * 120;
      z = p.z + (R() - 0.5) * 90;
      target = scatter;
    }
    const s = land.splatAt(x, z);
    if (s[3] > 0.42 + R() * 0.3) continue; // шороон дээр өвс ургахгүй
    if (land.distToStation(x, z) < 7.5 && R() < 0.85) continue;
    target.push([x, z]);
  }

  const meshes = [];
  const build = (list) => {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const R2 = rng(list.length + 3);
    list.forEach(([x, z], i) => {
      dummy.position.set(x, land.heightAt(x, z) - 0.02, z);
      dummy.rotation.set(0, R2() * Math.PI * 2, 0);
      const s = 0.7 + R2() * 0.7;
      dummy.scale.set(s, s * (0.75 + R2() * 0.6), s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, colorAt(x, z, R2));
    });
    m.computeBoundingSphere();
    m.receiveShadow = true;
    m.castShadow = false;
    m.userData.full = list.length;
    m.name = 'grass';
    meshes.push(m);
  };
  groups.forEach((g) => build(g.list));
  // Тархсан өвсийг x-ээр 6 хэсэгт хуваана
  scatter.sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < 6; k++) build(scatter.slice(Math.floor((k / 6) * scatter.length), Math.floor(((k + 1) / 6) * scatter.length)));

  const group = new THREE.Group();
  meshes.forEach((m) => group.add(m));
  return {
    group,
    uTime,
    uWind,
    uH,
    uTint,
    uSnowG,
    /** 0..1 — чанарын түвшинд тааруулж тоог багасгана (байршил аль хэдийн холилдсон) */
    setDensity(f) {
      meshes.forEach((m) => {
        m.count = Math.max(0, Math.floor(m.userData.full * f));
      });
    },
  };
}
