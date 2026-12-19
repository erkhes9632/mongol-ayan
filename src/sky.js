// Тэнгэр: three-ийн Sky (Preetham агаар мандлын сарнилт) + зөөлөн үүлний давхарга + тэнгэрийн хаяаны манан.
// Тэнгэрээс PMREM орчны гэрэл (IBL) үүсгэж, манангийн өнгийг тэнгэрийн хаяанаас авна —
// ингэснээр алсын уулс тэнгэрт уусч, агаарын гүн бодитоор харагдана.
// 2-р үе шатны B хэсэг (өдрийн цаг) setSun()-ийг ашиглана.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const CLOUD_GLSL = /* glsl */`
uniform float uTime;
uniform float uCloud;
uniform float uHazeAmt;
uniform vec3 uHaze;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float cfbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < CLOUD_OCT; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s * 0.96875 / (1.0 - exp2(-float(CLOUD_OCT))); } // октав цөөн ч бүрхэц ижил
`;

export function createSky(renderer, scene) {
  const sky = new Sky();
  sky.scale.setScalar(4000);
  sky.frustumCulled = false;
  const mat = sky.material;
  mat.defines = { ...mat.defines, CLOUD_OCT: 5 }; // үүлний октав (чанарын түвшнээр 3–5)
  const u = mat.uniforms;
  u.turbidity.value = 3.2;
  u.rayleigh.value = 1.9;
  u.mieCoefficient.value = 0.0045;
  u.mieDirectionalG.value = 0.82;
  Object.assign(u, {
    uTime: { value: 0 },
    uCloud: { value: 0.57 },
    uHazeAmt: { value: 1 },
    uHaze: { value: new THREE.Color(0.5, 0.55, 0.6) },
    uCloudLit: { value: new THREE.Color(1, 0.95, 0.88) },
    uCloudShade: { value: new THREE.Color(0.45, 0.5, 0.58) },
  });
  mat.fragmentShader = mat.fragmentShader
    .replace('void main() {', `${CLOUD_GLSL}\nvoid main() {`)
    .replace('gl_FragColor = vec4( retColor, 1.0 );', /* glsl */`
      // Үүл: тэнгэрийн хавтгайд проекцлосон зөөлөн fbm. Нар руу харсан тал нь гэрэлтэнэ.
      float above = max(direction.y, 0.0);
      vec2 cuv = direction.xz / (above + 0.12) * 0.55 + vec2(uTime * 0.004, uTime * 0.0015);
      float n = cfbm(cuv);
      float cov = smoothstep(uCloud, uCloud + 0.3, n) * smoothstep(0.0, 0.18, above);
      float thick = smoothstep(uCloud + 0.05, uCloud + 0.55, cfbm(cuv * 1.7 + 4.0));
      float toSun = pow(max(cosTheta, 0.0), 5.0);
      vec3 skyLum = retColor;
      vec3 cloudCol = mix(uCloudLit, uCloudShade, thick * 0.75) * (0.55 + 0.45 * length(skyLum)) + uCloudLit * toSun * 0.6;
      retColor = mix(retColor, cloudCol, cov * 0.9);
      // Тэнгэрийн хаяа: газрын манантай ижил өнгө рүү уусна
      float hz = 1.0 - smoothstep(-0.03, 0.11, direction.y);
      retColor = mix(retColor, uHaze, hz * uHazeAmt);
      gl_FragColor = vec4( retColor, 1.0 );`);
  scene.add(sky);

  // Нар (сүүдэртэй гэрэл) ба тэнгэр/газрын тусгал гэрэл
  const sun = new THREE.DirectionalLight('#ffe7c7', 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 260 });
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#bcd0e6', '#6b5f45', 0.25);
  scene.add(hemi);

  const sunDir = new THREE.Vector3();
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  const skyScene = new THREE.Scene();

  // Тэнгэрийн хаяаны өнгийг жижиг float render target-д зурж уншина
  const probeRT = new THREE.WebGLRenderTarget(16, 4, { type: THREE.FloatType, depthBuffer: false });
  const probeCam = new THREE.PerspectiveCamera(70, 4, 1, 10000);
  const probeBuf = new Float32Array(16 * 4 * 4);
  function sampleHorizon() {
    const keep = { parent: sky.parent, haze: u.uHazeAmt.value, cloud: u.uCloud.value };
    skyScene.add(sky);
    u.uHazeAmt.value = 0;
    u.uCloud.value = 2; // үүлгүйгээр
    const c = new THREE.Color(0, 0, 0);
    // Нарнаас 90° ба 180° тийш, хаяанаас бага зэрэг дээш — дундаж
    const az = Math.atan2(sunDir.z, sunDir.x);
    let k = 0;
    for (const off of [Math.PI / 2, -Math.PI / 2, Math.PI, Math.PI * 0.25, -Math.PI * 0.25]) {
      const a = az + off;
      probeCam.position.set(0, 0, 0);
      probeCam.lookAt(Math.cos(a), 0.035, Math.sin(a));
      try {
        renderer.setRenderTarget(probeRT);
        renderer.render(skyScene, probeCam);
        renderer.readRenderTargetPixels(probeRT, 0, 0, 16, 4, probeBuf);
      } catch { renderer.setRenderTarget(null); break; }
      let r = 0, g = 0, b = 0;
      for (let i = 0; i < probeBuf.length; i += 4) { r += probeBuf[i]; g += probeBuf[i + 1]; b += probeBuf[i + 2]; }
      const n = probeBuf.length / 4, wgt = off === Math.PI ? 1 : off > 1 || off < -1 ? 1.5 : 0.8;
      c.r += (r / n) * wgt; c.g += (g / n) * wgt; c.b += (b / n) * wgt; k += wgt;
    }
    renderer.setRenderTarget(null);
    u.uHazeAmt.value = keep.haze;
    u.uCloud.value = keep.cloud;
    keep.parent.add(sky);
    if (k && Number.isFinite(c.r) && c.r + c.g + c.b > 0) c.multiplyScalar(1 / k);
    else c.setRGB(0.45, 0.5, 0.56);
    return c;
  }

  /**
   * Нарны байрлал. elevation, azimuth — градусаар (azimuth: 0 = хойд, 90 = зүүн, 180 = өмнөд, 270 = баруун).
   * Ертөнцийн тэнхлэг: +x зүүн, −z хойд.
   */
  function setSun(elevation, azimuth) {
    const el = THREE.MathUtils.degToRad(elevation), az = THREE.MathUtils.degToRad(azimuth);
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    u.sunPosition.value.copy(sunDir).multiplyScalar(4000);
    // Нам нар → улбар, өндөр нар → цагаан
    const t = THREE.MathUtils.smoothstep(elevation, 2, 50);
    sun.color.setHSL(0.085 - t * 0.03, 0.85 - t * 0.55, 0.62 + t * 0.3);
    sun.intensity = 1.2 + 2.6 * THREE.MathUtils.smoothstep(elevation, 0, 30);
    // Хаяаны өнгө → манан, үүлний өнгө
    const hz = sampleHorizon();
    // Хаяаны цагаан туяаг бага зэрэг хөхөвтөр, зөөлөн болгоно (тал нутгийн тунгалаг агаар)
    hz.lerp(new THREE.Color(0.32, 0.42, 0.56).multiplyScalar(hz.r + hz.g + hz.b), 0.28).multiplyScalar(0.88);
    u.uHaze.value.copy(hz);
    if (scene.fog) scene.fog.color.copy(hz);
    u.uCloudLit.value.copy(sun.color).lerp(new THREE.Color(1, 1, 1), 0.35).multiplyScalar(0.55 + t * 0.5);
    u.uCloudShade.value.copy(hz).multiplyScalar(0.85);
    hemi.color.copy(hz).lerp(new THREE.Color('#a8c0dc'), 0.5);
    // Орчны гэрэл (IBL) — тэнгэрийг дахин зурж PMREM-д хувиргана
    skyScene.add(sky);
    envRT?.dispose();
    envRT = pmrem.fromScene(skyScene, 0, 1, 8000);
    scene.add(sky);
    scene.environment = envRT.texture;
  }

  /** Сүүдрийн камерыг тухайн цэг рүү чиглүүлнэ (өртөө бүр дээр нарийн сүүдэр) */
  function aim(target) {
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(sunDir, 120);
  }

  /** Үүлний нарийвчлал (fbm октав). Бага түвшинд 3: бүтэн дэлгэцийн shader хямдарна. */
  function setCloudDetail(n) {
    if (mat.defines.CLOUD_OCT === n) return;
    mat.defines.CLOUD_OCT = n;
    mat.needsUpdate = true;
  }

  return { sky, sun, hemi, setSun, aim, sunDir, setCloudDetail, update: (t) => { u.uTime.value = t; } };
}
