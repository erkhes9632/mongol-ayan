// Тэнгэр: three-ийн Sky (Preetham агаар мандлын сарнилт) + үүл + тэнгэрийн хаяаны манан + шөнийн тэнгэр
// (од, Тэнгэрийн заадас буюу Сүүн зам, сар) + солонго.
// Тэнгэрээс PMREM орчны гэрэл (IBL) үүсгэж, манангийн өнгийг тэнгэрийн хаяанаас авна.
//
// Хоёр төрлийн шинэчлэл (утсанд гацахгүйн тулд):
//   apply(state) — хямд: uniform, гэрлийн өнгө, чиглэл. Шилжилтийн үед кадр бүр.
//   horizon()    — үнэтэй: хаяаны өнгийг жижиг RT-д зурж уншина (readPixels). Шилжилт эхлэхэд нэг удаа.
//   refreshEnv() — үнэтэй: PMREM (IBL). Шилжилт дуусахад нэг удаа.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const WHITE = new THREE.Color(1, 1, 1),
  CLOUD_NIGHT = new THREE.Color(0.1, 0.12, 0.17),
  HEMI_SKY = new THREE.Color('#a8c0dc'),
  HEMI_NIGHT = new THREE.Color('#1c2230');

const SKY_GLSL = /* glsl */ `
uniform float uTime, uCloud, uHazeAmt, uNight, uOvercast, uRainbow, uStarRot;
uniform vec3 uHaze, uCloudLit, uCloudShade, uMoonDir, uNightSky;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
float cfbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < CLOUD_OCT; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= 0.5; } return s * 0.96875 / (1.0 - exp2(-float(CLOUD_OCT))); } // октав цөөн ч бүрхэц ижил
// Тэнгэрийн туйлыг тойрох эргэлт (Улаанбаатарт туйл хойд зүгт 48° өндөрт)
vec3 rotPole(vec3 v, float a) {
  const vec3 k = vec3(0.0, 0.7431, -0.6691);
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}
// Шөнийн тэнгэр: суурь өнгө + од + Тэнгэрийн заадас + сар
vec3 nightSky(vec3 dir, float above) {
  vec3 col = uNightSky * (0.55 + 0.45 * (1.0 - above));
  vec3 sd = rotPole(dir, uStarRot);
  // Сүүн зам: тэнгэрийн хагасыг дайрсан ташуу бүс, дотроо бараан «заадас» (тоосны үүл)
  const vec3 gp = vec3(0.42, 0.38, 0.82);
  float b = dot(sd, normalize(gp));
  float band = exp(-b * b * 22.0);
  float mw = 0.0;
  if (band > 0.02) {
    vec2 mp = sd.xz * 3.2 + sd.y * 1.7;
    float n = vn(mp * 2.0) * 0.6 + vn(mp * 5.0) * 0.4;
    float rift = smoothstep(0.08, 0.0, abs(b + 0.03 - (vn(mp * 1.3) - 0.5) * 0.12));
    mw = band * (0.45 + 0.75 * n) * (1.0 - rift * 0.75);
    col += vec3(0.85, 0.88, 1.0) * mw * 0.06;
  }
  // Од: бөмбөрцгийн нүдэн дэх санамсаргүй цэгүүд (сүүн замд нягт)
  vec3 q = sd * 240.0;
  vec3 c = floor(q);
  float h = h31(c);
  if (h > 0.986 - mw * 0.02) {
    vec3 f = fract(q) - 0.5 - (vec3(h31(c + 1.7), h31(c + 3.1), h31(c + 5.3)) - 0.5) * 0.5;
    float mag = pow(fract(h * 91.7), 5.0);
    float tw = 0.75 + 0.25 * sin(uTime * (2.0 + h * 3.0) + h * 60.0);
    float s = smoothstep(0.32, 0.0, length(f)) * (0.12 + 1.6 * mag) * tw;
    col += mix(vec3(0.75, 0.82, 1.0), vec3(1.0, 0.88, 0.75), fract(h * 13.1)) * s;
  }
  // Сар: диск + зөөлөн туяа
  float md = dot(dir, uMoonDir);
  col += vec3(0.75, 0.8, 0.9) * pow(max(md, 0.0), 300.0) * 0.08 + vec3(0.5, 0.55, 0.65) * pow(max(md, 0.0), 12.0) * 0.012;
  col = mix(col, vec3(1.15, 1.1, 1.0) * (0.85 + 0.15 * vn(dir.xy * 900.0)), smoothstep(0.99983, 0.99988, md));
  return col * smoothstep(-0.05, 0.03, dir.y);
}
// Солонго: нарны эсрэг цэгээс 42°-т, нимгэн спектр
vec3 rainbow(vec3 dir, vec3 sunDir) {
  float ang = degrees(acos(clamp(dot(dir, -sunDir), -1.0, 1.0)));
  float x = (ang - 40.4) / 2.2;
  if (x < -0.2 || x > 1.2) return vec3(0.0);
  vec3 spec = clamp(vec3(1.0 - abs(x - 1.0) * 2.2, 1.0 - abs(x - 0.55) * 2.6, 1.0 - abs(x - 0.1) * 2.4), 0.0, 1.0);
  return spec * smoothstep(-0.2, 0.15, x) * smoothstep(1.2, 0.9, x) * smoothstep(0.0, 0.12, dir.y);
}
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
    uNight: { value: 0 },
    uOvercast: { value: 0 },
    uRainbow: { value: 0 },
    uStarRot: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
    uNightSky: { value: new THREE.Color(0.012, 0.02, 0.042) },
    uHaze: { value: new THREE.Color(0.5, 0.55, 0.6) },
    uCloudLit: { value: new THREE.Color(1, 0.95, 0.88) },
    uCloudShade: { value: new THREE.Color(0.45, 0.5, 0.58) },
  });
  mat.fragmentShader = mat.fragmentShader.replace('void main() {', `${SKY_GLSL}\nvoid main() {`).replace(
    'gl_FragColor = vec4( retColor, 1.0 );',
    /* glsl */ `
      float above = max(direction.y, 0.0);
      // Өдрийн тэнгэр: дээшлэх тусам гүн хөх (Preetham дангаараа цайвар, цагаан болж хувирдаг)
      retColor *= mix(vec3(1.0), vec3(0.5, 0.72, 1.02), smoothstep(0.02, 0.55, above) * (1.0 - uNight));
      // Үүлэрхэг үед тэнгэр саарал, бүдэг
      float lum = dot(retColor, vec3(0.3, 0.55, 0.15));
      retColor = mix(retColor, vec3(lum) * vec3(0.92, 0.96, 1.02) * 0.75, uOvercast);
      if (uNight > 0.001) retColor += nightSky(direction, above) * uNight * (1.0 - uOvercast * 0.85);
      if (uRainbow > 0.001) retColor += rainbow(direction, normalize(vSunDirection)) * uRainbow * 0.18 * (0.3 + lum);
      // Үүл: тэнгэрийн хавтгайд проекцлосон зөөлөн fbm. Нар руу харсан тал нь гэрэлтэнэ.
      vec2 cuv = direction.xz / (above + 0.12) * 0.55 + vec2(uTime * 0.004, uTime * 0.0015);
      float n = cfbm(cuv);
      float cov = smoothstep(uCloud, uCloud + 0.3, n) * smoothstep(0.0, 0.18, above);
      float thick = smoothstep(uCloud + 0.05, uCloud + 0.55, cfbm(cuv * 1.7 + 4.0));
      float toSun = pow(max(cosTheta, 0.0), 5.0) * (1.0 - uNight);
      vec3 cloudCol = mix(uCloudLit, uCloudShade, thick * 0.75) * (0.55 + 0.45 * length(retColor)) + uCloudLit * toSun * 0.6;
      retColor = mix(retColor, cloudCol, cov * 0.9);
      // Тэнгэрийн хаяа: газрын манантай ижил өнгө рүү уусна
      float hz = 1.0 - smoothstep(-0.03, 0.11 + uOvercast * 0.2, direction.y);
      retColor = mix(retColor, uHaze, hz * uHazeAmt);
      gl_FragColor = vec4( retColor, 1.0 );`,
  );
  scene.add(sky);

  // Нар/сар (сүүдэртэй нэг гэрэл) ба тэнгэр/газрын тусгал гэрэл
  const sun = new THREE.DirectionalLight('#ffe7c7', 3);
  sun.castShadow = true;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 170 });
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#bcd0e6', '#6b5f45', 0.25);
  scene.add(hemi);

  const sunDir = new THREE.Vector3();
  const lightDir = new THREE.Vector3(); // гэрэл аль тийшээс тусна (нар эсвэл сар)
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;
  const skyScene = new THREE.Scene();
  const aimAt = new THREE.Vector3();
  const tmp = new THREE.Color(),
    night = new THREE.Color('#9fb3d6'),
    moonHaze = new THREE.Color(0.05, 0.075, 0.12);

  // Тэнгэрийн хаяаны өнгийг жижиг float render target-д зурж уншина
  const probeRT = new THREE.WebGLRenderTarget(16, 4, { type: THREE.FloatType, depthBuffer: false });
  const probeCam = new THREE.PerspectiveCamera(70, 4, 1, 10000);
  const probeBuf = new Float32Array(16 * 4 * 4);
  /** Одоогийн uniform-оор хаяаны өнгийг хэмжинэ (үнэтэй: 5 жижиг render + readPixels). */
  function horizon() {
    const keep = { parent: sky.parent, haze: u.uHazeAmt.value, cloud: u.uCloud.value };
    skyScene.add(sky);
    u.uHazeAmt.value = 0;
    u.uCloud.value = 2; // үүлгүйгээр
    const c = new THREE.Color(0, 0, 0);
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
      } catch {
        renderer.setRenderTarget(null);
        break;
      }
      let r = 0,
        g = 0,
        b = 0;
      for (let i = 0; i < probeBuf.length; i += 4) {
        r += probeBuf[i];
        g += probeBuf[i + 1];
        b += probeBuf[i + 2];
      }
      const n = probeBuf.length / 4,
        wgt = off === Math.PI ? 1 : off > 1 || off < -1 ? 1.5 : 0.8;
      c.r += (r / n) * wgt;
      c.g += (g / n) * wgt;
      c.b += (b / n) * wgt;
      k += wgt;
    }
    renderer.setRenderTarget(null);
    u.uHazeAmt.value = keep.haze;
    u.uCloud.value = keep.cloud;
    keep.parent.add(sky);
    if (k && Number.isFinite(c.r) && c.r + c.g + c.b > 0) c.multiplyScalar(1 / k);
    else c.setRGB(0.45, 0.5, 0.56);
    // Хаяаны цагаан туяаг бага зэрэг хөхөвтөр, зөөлөн болгоно (тал нутгийн тунгалаг агаар)
    c.lerp(new THREE.Color(0.32, 0.42, 0.56).multiplyScalar(c.r + c.g + c.b), 0.28).multiplyScalar(0.88);
    // Шөнө: сарны гэрэлтэй хөх манан (хар биш)
    return c.lerp(moonHaze, u.uNight.value * 0.8);
  }

  /**
   * Хямд шинэчлэл. elevation, azimuth — градус (azimuth: 0 = хойд, 90 = зүүн, 180 = өмнөд).
   * Ертөнцийн тэнхлэг: +x зүүн, −z хойд.
   * s: { elevation, azimuth, night (0–1), haze (Color), overcast (0–1), cloud, rainbow, moonDir (Vector3), dim (0–1 гэрлийн сулрал) }
   */
  function apply(s) {
    const el = THREE.MathUtils.degToRad(s.elevation),
      az = THREE.MathUtils.degToRad(s.azimuth);
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    u.sunPosition.value.copy(sunDir).multiplyScalar(4000);
    u.uNight.value = s.night;
    u.uOvercast.value = s.overcast;
    u.uCloud.value = s.cloud;
    u.uRainbow.value = s.rainbow;
    u.uMoonDir.value.copy(s.moonDir);
    // Нам нар → улбар, өндөр нар → цагаан. Нар жаргахад гэрэл 0 болж, сар руу шилжинэ (үсрэлт харагдахгүй).
    const t = THREE.MathUtils.smoothstep(s.elevation, 2, 50);
    const sunK = THREE.MathUtils.smoothstep(s.elevation, -3, 6);
    const moonK = THREE.MathUtils.smoothstep(-s.elevation, 3, 10);
    const dim = 1 - s.overcast * 0.6;
    if (sunK >= moonK) {
      sun.color.setHSL(0.085 - t * 0.03, 0.85 - t * 0.55, 0.62 + t * 0.3);
      sun.intensity = (1.7 + 2.1 * THREE.MathUtils.smoothstep(s.elevation, 0, 30)) * sunK * dim;
      lightDir.copy(sunDir);
    } else {
      sun.color.copy(night);
      sun.intensity = 0.55 * moonK * dim;
      lightDir.copy(s.moonDir);
    }
    if (lightDir.y < 0.2) {
      lightDir.y = 0.2;
      lightDir.normalize();
    } // сүүдэр хэт уртсахгүй (нам нарны үед сүүдрийн хайрцаг хол сунаж олон объект хамрахгүй)
    u.uHaze.value.copy(s.haze);
    if (scene.fog) scene.fog.color.copy(s.haze);
    // Үүлний өнгө: өдөр нарны гэрлээр, шөнө сарны бүдэг хөхөөр
    tmp
      .copy(sun.color)
      .lerp(WHITE, 0.35)
      .multiplyScalar((0.55 + t * 0.5) * sunK);
    u.uCloudLit.value.copy(tmp).lerp(CLOUD_NIGHT, Math.max(s.night, s.overcast * 0.6));
    u.uCloudShade.value.copy(s.haze).multiplyScalar(0.85 - s.overcast * 0.25);
    hemi.color.copy(s.haze).lerp(HEMI_SKY, 0.5);
    hemi.groundColor.set('#6b5f45').lerp(HEMI_NIGHT, s.night);
    // Бүрэнхий: нар тэнгэрийн хаяанд ойр үед тэнгэрийн гэрэл (hemi) хүчтэй — үүр, нар жаргах үе харанхуй биш
    const twilight = THREE.MathUtils.smoothstep(-s.elevation, -14, 0) * (1 - s.night * 0.6);
    hemi.intensity = THREE.MathUtils.lerp(0.25, 0.55, s.night) + s.overcast * 0.25 + twilight * 0.55;
    aim(aimAt);
  }

  /** Орчны гэрэл (IBL) — тэнгэрийг дахин зурж PMREM-д хувиргана (үнэтэй). */
  function refreshEnv() {
    skyScene.add(sky);
    envRT?.dispose();
    envRT = pmrem.fromScene(skyScene, 0, 1, 8000);
    scene.add(sky);
    scene.environment = envRT.texture;
  }

  /** GPU context унах үед: хуучин орчны гэрлийг тэр даруй чөлөөлнө (сэргэсний дараа устгавал өөр context-ийнх болно) */
  function dropEnv() {
    envRT?.dispose();
    envRT = null;
    scene.environment = null;
  }

  /** Сүүдрийн камерыг тухайн цэг рүү чиглүүлнэ (өртөө бүр дээр нарийн сүүдэр) */
  function aim(target) {
    aimAt.copy(target);
    sun.target.position.copy(target);
    sun.position.copy(target).addScaledVector(lightDir, 85);
  }

  /** Үүлний нарийвчлал (fbm октав). Бага түвшинд 3: бүтэн дэлгэцийн shader хямдарна. */
  function setCloudDetail(n) {
    if (mat.defines.CLOUD_OCT === n) return;
    mat.defines.CLOUD_OCT = n;
    mat.needsUpdate = true;
  }

  return {
    sky,
    sun,
    hemi,
    sunDir,
    apply,
    horizon,
    refreshEnv,
    dropEnv,
    aim,
    setCloudDetail,
    update: (t) => {
      u.uTime.value = t;
      u.uStarRot.value = t * 0.0035;
    },
  };
}
