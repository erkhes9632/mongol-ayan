// Цаг агаарын бөөмс: бороо, цас, цасан шуурга, шороон шуурга. Нэг THREE.Points, бүх хөдөлгөөн vertex shader-т
// (CPU ачаалалгүй). Бөөмс камерын эргэн тойрон дахь хайрцагт «ороож» давтагдана (mod).
// Тоо нь чанарын түвшнээс: Бага 700, Дунд 1800, Өндөр 4000.
import * as THREE from 'three';

const BOX = new THREE.Vector3(70, 34, 70);

// type: 0 бороо (босоо зураас), 1 цас (зөөлөн цэг), 2 шороо (бор, хэвтээ хурдтай том толбо), 3 намрын навч/өвс (эргэлдэнэ)
const VERT = /* glsl */ `
uniform float uTime, uAmount, uType, uWind, uSize, uPR;
uniform vec3 uCam, uBox;
attribute vec4 aSeed; // xyz — эхний байрлал (0–1), w — санамсаргүй
varying float vA, vW;
void main() {
  vW = aSeed.w;
  float fall = uType < 0.5 ? 24.0 : uType < 1.5 ? 1.6 + aSeed.w * 0.9 : uType < 2.5 ? 0.4 : 0.9 + aSeed.w * 0.6;
  float drift = uType < 0.5 ? 2.0 : uType < 1.5 ? 1.0 : uType < 2.5 ? 14.0 : 4.0;
  vec3 p = aSeed.xyz * uBox;
  p.y -= uTime * fall;
  p.x += uTime * uWind * drift + sin(uTime * 0.7 + aSeed.w * 30.0) * (uType > 0.5 ? 0.8 : 0.0);
  p.z += sin(uTime * 0.5 + aSeed.w * 17.0) * (uType > 0.5 ? 0.8 : 0.0) + uTime * uWind * drift * 0.3;
  // Камерын эргэн тойронд ороох
  p = mod(p - uCam + uBox * 0.5, uBox) + uCam - uBox * 0.5;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  // Тоо: uAmount-аас их санамсаргүйтэй бөөмсийг нууна
  float on = step(aSeed.w, uAmount);
  // Борооны зураас нь цэгийн өргөний ~7% тул цэг өөрөө том
  float base = uType < 0.5 ? 2.6 : uType < 1.5 ? 0.5 : uType < 2.5 ? 2.2 : 0.42;
  gl_PointSize = on * uPR * min(110.0, uSize * base * (300.0 / -mv.z) * (0.6 + aSeed.w * 0.8));
  vA = on * smoothstep(1.0, 6.0, -mv.z) * (1.0 - smoothstep(uBox.x * 0.35, uBox.x * 0.5, -mv.z));
}`;

const FRAG = /* glsl */ `
uniform float uType, uLight;
uniform vec3 uColor;
varying float vA, vW;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a;
  if (uType < 0.5) a = smoothstep(0.035, 0.005, abs(c.x + c.y * 0.12)) * smoothstep(0.5, 0.15, abs(c.y)) * 0.6; // ташуу зураас
  else if (uType < 1.5) a = smoothstep(0.5, 0.15, length(c)) * 0.9;                             // цасан ширхэг
  else if (uType < 2.5) a = smoothstep(0.5, 0.0, length(c)) * 0.3;
  else { // навч: эргэлдэх зууван
    float r = vW * 6.28 + gl_PointCoord.x * 0.0;
    vec2 q = mat2(cos(r), -sin(r), sin(r), cos(r)) * c;
    a = smoothstep(0.32, 0.26, length(q * vec2(1.0, 2.2))) * 0.95;
  }                                              // шороо
  if (a * vA < 0.01) discard;
  gl_FragColor = vec4(uColor * uLight, a * vA);
}`;

export function createWeather(scene, tier) {
  const N = 4000;
  const seed = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) seed[i] = Math.random();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
  const uniforms = {
    uTime: { value: 0 },
    uPR: { value: 1 },
    uAmount: { value: 0 },
    uType: { value: 1 },
    uWind: { value: 0.3 },
    uSize: { value: 1 },
    uCam: { value: new THREE.Vector3() },
    uBox: { value: BOX },
    uColor: { value: new THREE.Color(1, 1, 1) },
    uLight: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms, transparent: true, depthWrite: false });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'weather';
  pts.visible = false;
  pts.renderOrder = 3;
  scene.add(pts);
  let max = { low: 700, medium: 1800, high: 4000 }[tier] / N;
  let amount = 0;

  const TYPES = { rain: 0, snow: 1, storm: 1, dust: 2, leaves: 3 };
  const COLORS = { rain: '#c4ccd6', snow: '#ffffff', storm: '#f2f4f8', dust: '#b39a76', leaves: '#b8913f' };
  return {
    points: pts,
    setTier(t) {
      max = { low: 700, medium: 1800, high: 4000 }[t] / N;
      this.amount = amount;
    },
    /** kind: clear/rain/snow/storm/dust; k — хүч 0–1 (шилжилт) */
    set(kind, k) {
      if (kind !== 'clear') {
        uniforms.uType.value = TYPES[kind];
        uniforms.uColor.value.set(COLORS[kind]);
        uniforms.uWind.value = kind === 'storm' ? 3.2 : kind === 'dust' ? 1.6 : kind === 'rain' ? 0.25 : kind === 'leaves' ? 0.8 : 0.35;
        uniforms.uSize.value = kind === 'storm' ? 0.9 : 1;
      }
      this.amount = kind === 'clear' ? 0 : k * (kind === 'storm' ? 1 : kind === 'dust' ? 0.7 : kind === 'leaves' ? 0.12 : 0.75);
    },
    set amount(v) {
      amount = v;
      uniforms.uAmount.value = v * max;
      pts.visible = v > 0.005;
    },
    get amount() {
      return amount;
    },
    update(t, camera, light, pr = 1) {
      if (!pts.visible) return;
      uniforms.uPR.value = pr;
      uniforms.uTime.value = t;
      uniforms.uCam.value.copy(camera.position);
      uniforms.uLight.value = light;
    },
  };
}
