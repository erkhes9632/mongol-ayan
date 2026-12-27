// Уур амьсгалын удирдлага: env.js-ийн нөхцлийг (цаг, улирал, цаг агаар) 3D ертөнцийн параметр болгож,
// төлөв хооронд 2.5 секундэд жигд шилжүүлнэ.
//
// Утсанд хөнгөн байлгах зарчим:
//   • Кадр бүр зөвхөн uniform/өнгө солигдоно (sky.apply). Шинэ shader, mesh үүсэхгүй.
//   • Хаяаны өнгө (readPixels) шилжилт эхлэхэд, IBL (PMREM) дуусахад нэг удаа.
//   • Бодит цагийн горимд 30 секунд тутам шалгаж, нар 0.4°-аас их хөдөлсөн үед л шинэчилнэ.
import * as THREE from 'three';
import { SEASON_LAND } from './terrain.js';
import { envFx } from './effects.js';
import { setFlagLight } from './flag.js';
import { uObjSnow, patchMaterials } from './matkit.js';

const DUR = 2.5;
const lerp = THREE.MathUtils.lerp,
  sstep = THREE.MathUtils.smoothstep;
const lerpAngle = (a, b, t) => a + (((((b - a) % 360) + 540) % 360) - 180) * t;
const SNOW_COL = new THREE.Color(0.86, 0.89, 0.95);
const DUST = new THREE.Color(0.42, 0.33, 0.22),
  DUST_SUN = new THREE.Color('#d9a06a'),
  DUST_SKY = new THREE.Color('#b08a62');

// Объект дээрх цас ба бодит текстур: matkit.js (нэг onBeforeCompile)

/** Нөхцлөөс зорилтот параметрүүд */
function target(env, tierName) {
  const { elevation: el, azimuth: az } = env.sun;
  const w = env.weather,
    s = env.season;
  const L = SEASON_LAND[s];
  const night = sstep(-el, 1, 10);
  const overcast = { clear: 0, rain: 0.72, snow: 0.55, storm: 0.88, dust: 0.45 }[w];
  // Сар: шөнө нарны эсрэг талд, 35° орчим өндөрт
  const ma = THREE.MathUtils.degToRad(az + 180),
    me = THREE.MathUtils.degToRad(32);
  const moon = new THREE.Vector3(Math.sin(ma) * Math.cos(me), Math.sin(me), -Math.cos(ma) * Math.cos(me)).normalize();
  const weatherSnow = w === 'snow' || w === 'storm' ? (s === 'winter' ? 0.1 : 0.35) : 0;
  return {
    el,
    az,
    night,
    overcast,
    moon,
    cloud: { clear: 0.57, rain: 0.28, snow: 0.33, storm: 0.22, dust: 0.62 }[w],
    rainbow: s === 'summer' && w === 'rain' && el > 3 && el < 42 ? 1 : 0,
    // Шөнө, нар жаргах үед өндөр (алтан цаг), цасанд бага (цас гэрэл ойлгоно)
    exposure:
      lerp(0.36, 1.1, night) +
      overcast * 0.08 +
      sstep(el, 16, 2) * (1 - night) * 0.24 +
      sstep(-el, -4, 3) * (1 - night) * 0.45 -
      (s === 'winter' ? 0.03 : 0),
    envInt: lerp(1, 2.2, night) + sstep(-el, -12, 0) * (1 - night) * 0.9, // бүрэнхийд тэнгэрийн тусгал хүчтэй
    fogMul: { clear: 1, rain: 5, snow: 6, storm: 24, dust: 20 }[w], // шуурганд ойрын зай ч бүдгэрнэ
    dust: w === 'dust' ? 1 : 0,
    // Газар
    lush: new THREE.Color(L.lush),
    dry: new THREE.Color(L.dry),
    straw: new THREE.Color(L.straw),
    rock: new THREE.Color(L.rock),
    dirt: new THREE.Color(L.dirt),
    snow: Math.min(1, L.snow + weatherSnow),
    frost: s === 'winter' && w === 'clear' && tierName !== 'low' ? 1 : 0,
    grassH: L.grassH * (s === 'winter' && w !== 'clear' ? 0.8 : 1),
    grassTint: new THREE.Color(...L.grassTint),
    grassSnow: s === 'winter' ? 0.7 : weatherSnow,
    snowLine: L.snowLine - weatherSnow * 60,
    mtTint: new THREE.Color(...L.mtTint),
    objSnow: s === 'winter' ? 0.85 : weatherSnow * 0.8,
    wind: { clear: 1, rain: 1.4, snow: 1.2, storm: 2.4, dust: 2 }[w],
    weather: w === 'clear' && s === 'autumn' ? 'leaves' : w,
    season: s, // намрын цэлмэг өдөр салхинд хийсэх навч, өвс
    winter: s === 'winter' ? 1 : 0,
    // Үүлний сүүдэр: өдөр, нар гарсан, цэлмэг/хагас үүлтэй үед (бүрхэг үед бүх газар сүүдэрт)
    cloudSh: (1 - night) * sstep(el, 2, 12) * { clear: 0.42, rain: 0.1, snow: 0.1, storm: 0, dust: 0.15 }[w],
  };
}

export function createAtmos({ renderer, scene, sky, world, seasonal, weather, props, getPost, getTier }) {
  patchMaterials(scene);
  let cur = null,
    from = null,
    to = null,
    t = 1,
    fogBase = scene.fog.density;
  let lastEnv = null;
  const haze = new THREE.Color();

  /** a, b багцын хооронд k-аар, o-д бичнэ (кадр бүр шинэ объект үүсгэхгүй) */
  function mix(o, a, b, k) {
    for (const key in b) {
      const x = a[key],
        y = b[key];
      if (typeof y === 'number') o[key] = key === 'az' ? lerpAngle(x, y, k) : lerp(x, y, k);
      else if (y?.isColor) o[key].lerpColors(x, y, k);
      else if (y?.isVector3) o[key].lerpVectors(x, y, k).normalize();
      else o[key] = k < 0.5 ? x : y;
    }
  }
  const copyOf = (p) => Object.fromEntries(Object.entries(p).map(([key, v]) => [key, v?.clone ? v.clone() : v]));

  function applyParams(p) {
    sky.apply({
      elevation: p.el,
      azimuth: p.az,
      night: p.night,
      haze: p.haze,
      overcast: p.overcast,
      cloud: p.cloud,
      rainbow: p.rainbow,
      moonDir: p.moon,
    });
    renderer.toneMappingExposure = p.exposure;
    setFlagLight(p.exposure, p.night);
    if (p.dust > 0.001) {
      // Шороон шуурга: нар бүдэг, шаргал
      sky.sun.color.lerp(DUST_SUN, 0.6 * p.dust);
      sky.sun.intensity *= 1 - 0.45 * p.dust;
      sky.hemi.color.lerp(DUST_SKY, 0.5 * p.dust);
    }
    const post = getPost();
    if (post) post.grade.uniforms.uExposure.value = p.exposure;
    scene.environmentIntensity = p.envInt;
    scene.fog.density = fogBase * p.fogMul;
    const lu = world.land.uniforms;
    lu.uLush.value.copy(p.lush);
    lu.uDry.value.copy(p.dry);
    lu.uStraw.value.copy(p.straw);
    lu.uRock.value.copy(p.rock);
    lu.uDirt.value.copy(p.dirt);
    lu.uSnow.value = p.snow;
    lu.uFrost.value = p.frost;
    lu.uCloudSh.value = p.cloudSh;
    const g = world.grass;
    g.uH.value = p.grassH;
    g.uTint.value.copy(p.grassTint);
    g.uSnowG.value = p.grassSnow;
    g.uWind.value = p.wind;
    const mu = world.land.mountains.userData.uniforms;
    mu.uSnowLine.value = p.snowLine;
    mu.uMtTint.value.copy(p.mtTint);
    uObjSnow.value = p.objSnow;
    seasonal.setNight(p.night);
    seasonal.setWinter(p.winter);
    envFx.smoke = 1 + p.night * 0.6 + p.winter * 0.5;
    weather.set(p.weather, p.weatherK ?? 1);
    // Улирлын тайз ба нууц: шилжилтийн дунд солигдоно
    for (const k of ['spring', 'summer', 'autumn', 'winter']) seasonal.groups[k].visible = p.season === k;
    seasonal.groups.night.visible = p.night > 0.5;
    props?.setSeason(p.season);
    for (const o of seasonal.secrets) o.visible = o.userData.when === 'night' ? p.night > 0.5 : o.userData.when === p.season;
  }

  /** Хаяаны өнгийг зорилтот төлөвөөр хэмжинэ (нэг удаа, үнэтэй) */
  function measureHaze(p) {
    sky.apply({
      elevation: p.el,
      azimuth: p.az,
      night: p.night,
      haze: haze,
      overcast: p.overcast,
      cloud: p.cloud,
      rainbow: 0,
      moonDir: p.moon,
    });
    const hz = sky.horizon();
    const l = (hz.r + hz.g + hz.b) / 3;
    hz.lerp(new THREE.Color(l, l * 1.02, l * 1.06), p.overcast * 0.6);
    if (p.dust) hz.lerp(DUST.clone().multiplyScalar(0.4 + l * 1.6), 0.6);
    if (p.weather === 'storm' || p.weather === 'snow') hz.lerp(SNOW_COL.clone().multiplyScalar(0.25 + l * 0.9), 0.35);
    return hz;
  }

  /** Шинэ нөхцөл. instant — шилжилтгүй (анх ачаалахад) */
  function setEnv(env, instant = false) {
    // Бодит цагийн жижиг алхам (нар 0.4°-аас бага хөдөлсөн) — юу ч хийхгүй
    if (
      !instant &&
      lastEnv &&
      env.season === lastEnv.season &&
      env.weather === lastEnv.weather &&
      Math.abs(env.sun.elevation - lastEnv.sun.elevation) < 0.4 &&
      Math.abs(env.sun.azimuth - lastEnv.sun.azimuth) < 0.8
    )
      return;
    lastEnv = env;
    const tg = target(env, getTier());
    tg.haze = measureHaze(tg);
    if (instant || !cur) {
      cur = tg;
      t = 1;
      applyParams(cur);
      sky.refreshEnv();
      return;
    }
    // Цаг агаар өөрчлөгдвөл: хуучин бөөмс бүдгэрч, шинэ нь тодорно
    from = { ...cur, weatherK: 1 };
    to = tg;
    if (from.weather !== to.weather) {
      from.weatherK = 1;
      to.weatherK = 1;
      to.prevWeather = from.weather;
    }
    t = 0;
    cur = copyOf(from);
    applyParams(cur);
  }

  function update(dt) {
    if (t >= 1 || !to) return;
    t = Math.min(1, t + dt / DUR);
    const k = t * t * (3 - 2 * t);
    mix(cur, from, to, k);
    if (to.prevWeather && to.prevWeather !== to.weather) {
      // Эхний хагаст хуучин нь алга болж, хоёр дахь хагаст шинэ нь гарна
      cur.weather = k < 0.5 ? to.prevWeather : to.weather;
      cur.weatherK = k < 0.5 ? 1 - k * 2 : (k - 0.5) * 2;
    } else cur.weatherK = 1;
    applyParams(cur);
    if (t >= 1) {
      delete to.prevWeather;
      cur = { ...to, weatherK: 1 };
      sky.refreshEnv();
    }
  }

  return {
    setEnv,
    update,
    get env() {
      return lastEnv;
    },
    get transitioning() {
      return t < 1;
    },
    /** Бөөмсийн гэрэлтэлт: шөнө, үүлэрхэг үед бүдэг */
    get light() {
      return cur ? Math.max(0.6, (1 - 0.5 * cur.night) * (1 - 0.25 * cur.overcast)) : 1;
    },
    setFogBase(d) {
      fogBase = d;
      if (cur) scene.fog.density = fogBase * cur.fogMul;
    },
    /** Түвшин солигдоход (цан нь Бага-д унтарна) */
    retier() {
      if (lastEnv) setEnv(lastEnv, true);
    },
  };
}
