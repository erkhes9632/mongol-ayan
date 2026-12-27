// Өнгөний засварын shader: Өндөр түвшинд тусдаа pass (post.js), Бага/Дунд-д материал бүрийн tone mapping дотор.
import * as THREE from 'three';

// Өнгөний засвар. LUT файлын оронд параметрт grading (жижиг, улирал/цагаар өөрчилж болно):
// ханалт, split-toning (сүүдэр сэрүүн, гэрэл дулаан), зөөлөн S-муруй, vignette, film grain.
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 0.5 },
    uSat: { value: 0.98 },
    uContrast: { value: 0.28 },
    uShadowTint: { value: new THREE.Vector3(-0.012, 0.002, 0.02) },
    uHighTint: { value: new THREE.Vector3(0.02, 0.008, -0.018) },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.022 },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure, uSat, uContrast, uVignette, uGrain, uTime;
    uniform vec3 uShadowTint, uHighTint;
    uniform vec2 uRes;
    varying vec2 vUv;
    // three.js-ийн ACESFilmicToneMapping-тай яг ижил (Бага түвшинтэй ижил өнгө гарна)
    vec3 gradeRRT(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 gradeAces(vec3 c) {
      const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c *= uExposure / 0.6;
      return clamp(O * gradeRRT(I * c), 0.0, 1.0);
    }
    vec3 gradeOetf(vec3 c) { return mix(c * 12.92, pow(c, vec3(0.41666)) * 1.055 - 0.055, step(vec3(0.0031308), c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = gradeAces(texture2D(tDiffuse, vUv).rgb);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c += uShadowTint * (1.0 - smoothstep(0.0, 0.45, l)) + uHighTint * smoothstep(0.35, 1.0, l);
      c = gradeOetf(max(c, 0.0));
      c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
      vec2 d = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      c *= 1.0 - uVignette * smoothstep(0.45, 1.25, length(d) * 1.35);
      c += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// ---------- Урвуу засвар ----------
// Дэлгэц дээр яг тодорхой өнгө гаргахад (далбаа): GradeShader-ийн алхам бүрийг эсрэгээр нь.
const ACES_IN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777).invert();
const ACES_OUT = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602).invert();
const LUMA = new THREE.Vector3(0.2126, 0.7152, 0.0722);
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const v = new THREE.Vector3();

/** target (linear) өнгө засварын дараа гарахаар эх утгыг out-д бичнэ */
export function ungrade(target, exposure, out) {
  const U = GradeShader.uniforms;
  // S-муруй: нэгэн хэвийн өсдөг тул хагаслан хайна
  const uncurve = (y) => {
    let lo = 0,
      hi = 1;
    for (let i = 0; i < 20; i++) {
      const x = (lo + hi) / 2;
      if (lerp(x, x * x * (3 - 2 * x), U.uContrast.value) < y) lo = x;
      else hi = x;
    }
    return lo;
  };
  const srgb = target.clone().convertLinearToSRGB();
  const c = new THREE.Color(uncurve(srgb.r), uncurve(srgb.g), uncurve(srgb.b)).convertSRGBToLinear();
  // Split-toning нь тодролоос (l) хамаардаг: хэд давтахад тогтоно
  let l = LUMA.dot(v.set(c.r, c.g, c.b));
  for (let i = 0; i < 6; i++) {
    v.set(c.r, c.g, c.b)
      .addScaledVector(U.uShadowTint.value, smoothstep(l, 0, 0.45) - 1)
      .addScaledVector(U.uHighTint.value, -smoothstep(l, 0.35, 1));
    l = LUMA.dot(v);
  }
  v.subScalar(l).divideScalar(U.uSat.value).addScalar(l).max(new THREE.Vector3()).applyMatrix3(ACES_OUT);
  // RRT муруйн урвуу (квадрат тэгшитгэл)
  const unRRT = (raw) => {
    const y = clamp(raw, 0, 0.97);
    const a = 1 - 0.983729 * y,
      b = 0.0245786 - 0.432951 * y,
      k = -0.000090537 - 0.238081 * y;
    return (-b + Math.sqrt(b * b - 4 * a * k)) / (2 * a);
  };
  v.set(unRRT(v.x), unRRT(v.y), unRRT(v.z))
    .applyMatrix3(ACES_IN)
    .multiplyScalar(0.6 / exposure);
  return out.setRGB(v.x, v.y, v.z);
}

/**
 * Бага/Дунд түвшний grading: post pass-гүйгээр, материал бүрийн tone mapping-ийн дотор
 * (THREE.CustomToneMapping). GradeShader-тэй ижил ACES → ханалт → split-toning → S-муруй.
 * Нэмэлт render target, бүтэн дэлгэцийн pass байхгүй тул утсанд бараг үнэгүй.
 * Vignette, grain нь дэлгэцийн хэмжээ шаарддаг тул зөвхөн Өндөр түвшинд.
 */
let cheapGradeInstalled = false;
export function installCheapGrade() {
  if (cheapGradeInstalled) return;
  cheapGradeInstalled = true;
  const U = GradeShader.uniforms;
  const v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
  const f = (x) => x.toFixed(4);
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, ${f(U.uSat.value)} );
  c += ${v3(U.uShadowTint.value)} * ( 1.0 - smoothstep( 0.0, 0.45, l ) ) + ${v3(U.uHighTint.value)} * smoothstep( 0.35, 1.0, l );
  c = max( c, 0.0 );
  vec3 s = clamp( mix( c * 12.92, pow( c, vec3( 0.41666 ) ) * 1.055 - 0.055, step( vec3( 0.0031308 ), c ) ), 0.0, 1.0 );
  s = mix( s, s * s * ( 3.0 - 2.0 * s ), ${f(U.uContrast.value)} );
  return mix( s / 12.92, pow( ( s + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), s ) );
}`,
  );
}
