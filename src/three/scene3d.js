// 3D хэсэг: renderer, камер, ертөнц, дарж сонгох, үндсэн давталт.
// main.js үүнийг dynamic import-оор ачаалдаг тул WebGL байхгүй үед огт татагдахгүй.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { stations } from '../content.js';
import { buildWorld, CAMERA } from './world.js';
import { updaters } from './effects.js';
import { STAR } from './sprites.js';
import { createAutoTune } from './autotune.js';
import { setupPicking } from './picking.js';
import { createMeter } from './meter.js';
import { createSceneSound } from './scene-sound.js';
import { STATION_POS, MAP_BOUNDS } from '../geo.js';
import * as sfx from '../audio.js';
import { tr } from '../i18n.js';
import { reduced as motionReduced } from '../motion.js';
import { createSky } from './sky.js';
import { createAtmos } from './atmos.js';
import { buildSeasonal } from './seasonal.js';
import { createWeather } from './weather.js';
import { resolveEnv } from '../env.js';
import { loadTextures } from './textures.js';
import { loadModels } from './assets.js';
import { buildProps } from './props.js';
import { buildLife } from './life.js';
import { setKitTextures, uObjSnow } from './matkit.js';
import { installCheapGrade } from './grade.js';
import { createPacer } from './pacer.js';
import { TIERS, loadQualityPref, saveQualityPref, resolveTier, loadAuto } from '../quality.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const HOME = stations.findIndex((s) => s.id === 'home');
const isNarrow = () => innerWidth <= 760;
const loadPost = () => import('./post.js');
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/**
 * 3D view үүсгэнэ. WebGL эхлүүлж чадахгүй бол алдаа шиднэ.
 * hooks: { ui, onStation(i), onItem(info, owner, event), onProgress(pct, text) }
 */
export async function createScene3D({ canvas, ui, onStation, onItem, onProgress, onContextLost }) {
  // ---------- Чанарын түвшин ----------
  let pref = loadQualityPref();
  let tierName = resolveTier(pref);
  let tier = TIERS[tierName];
  // Нягтралын үржүүлэгч (0.7–1): Бага түвшинд ч гацвал pixel ratio-г цааш бууруулна
  let scale = pref === 'auto' ? loadAuto()?.scale || 1 : 1;

  // «Авто» удааширвал сүүдрийг түвшнээс үл хамааран унтраана (autotune.js)
  let shadows = pref !== 'auto' || loadAuto()?.shadows !== false;
  const shadowsOn = () => tier.shadows && shadows;

  installCheapGrade();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'default' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 0.5;
  const applyPixelRatio = () => renderer.setPixelRatio(Math.min(devicePixelRatio, tier.pixelRatio) * scale);
  const applyRendererTier = () => {
    renderer.shadowMap.enabled = shadowsOn();
    renderer.shadowMap.type = tier.shadowSoft ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    renderer.shadowMap.needsUpdate = true;
    // Post-гүй түвшинд grading нь tone mapping дотор (post.js — installCheapGrade)
    renderer.toneMapping = tier.post ? THREE.ACESFilmicToneMapping : THREE.CustomToneMapping;
  };
  applyRendererTier();
  applyPixelRatio();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.3, 7000); // A2: өргөн өнцөг, нүдний түвшин
  camera.position.set(-180, 90, 120);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enablePan: false,
    enableDamping: true,
    dampingFactor: 0.08,
    minDistance: 4,
    maxDistance: 45,
    maxPolarAngle: 1.53,
    rotateSpeed: 0.6,
  });

  onProgress(72, tr('ui.buildingTheSteppe'));
  await nextFrame();
  performance.mark('world-start');
  const grassMax = isTouch ? TIERS.medium.grass : TIERS.high.grass;
  // Бодит текстурууд (KTX2) ертөнц бүтээхтэй зэрэг ачаалагдана
  const texP = loadTextures(renderer, tierName);
  const modelsP = loadModels(renderer);
  const world = await buildWorld(scene, ui, { tier, grassMax });
  // Тэнгэр (Preetham) + үүл + IBL. Үдээс хойшхи алтлаг гэрэл: нар баруун урд, 24° өндөрт.
  // Алхам бүрийн хооронд кадр өгнө: нэг урт task (>1 с) биш, хэд хэдэн богино — хуудас хариу үйлдэлтэй үлдэнэ (TBT)
  await nextFrame();
  const sky = createSky(renderer, scene);
  // Улирал, шөнийн нэмэлтүүд, цаг агаар, уур амьсгалын удирдлага (2-р үе шат B)
  const models = await modelsP;
  await nextFrame();
  const props = buildProps(scene, { land: world.land, stationPos: STATION_POS, tierName, models });
  await nextFrame();
  buildLife(scene, { land: world.land, stationPos: STATION_POS, updaters, tierName });
  await nextFrame();
  const seasonal = buildSeasonal(scene, { land: world.land, stations: world.stations, stationPos: STATION_POS, tier, updaters, models });
  await nextFrame();
  const weather = createWeather(scene, tierName);
  let post = null;
  const atmos = createAtmos({ renderer, scene, sky, world, seasonal, weather, props, getPost: () => post, getTier: () => tierName });
  await nextFrame();
  atmos.setEnv(resolveEnv(), true);
  await nextFrame();
  onProgress(82, tr('ui.preparingFeltWoodAndGrass'));
  const tex = await texP;
  let texKit = null;
  if (tex) {
    world.ground.userData.setTextures(tex.ground);
    setKitTextures(scene, tex.kit);
    texKit = tex.kit;
  }
  const applyShadowTier = () => {
    sky.setCloudDetail(tier.cloudOct);
    sky.sun.castShadow = shadowsOn();
    if (shadowsOn() && sky.sun.shadow.mapSize.x !== tier.shadowMap) {
      sky.sun.shadow.mapSize.set(tier.shadowMap, tier.shadowMap);
      sky.sun.shadow.map?.dispose();
      sky.sun.shadow.map = null;
    }
  };
  applyShadowTier();
  const buildMs = performance.measure('buildWorld', 'world-start').duration;
  const allItems = [...world.stations.flatMap((g) => g.userData.items), ...seasonal.secrets];

  // Ачаалсны дараа гацахгүйн тулд shader-уудыг урьдчилан бэлдэнэ
  onProgress(88, tr('ui.mixingTheColours'));
  await nextFrame();
  performance.mark('compile-start');
  try {
    await renderer.compileAsync(scene, camera);
  } catch {
    /* compileAsync дэмжихгүй бол алгасна */
  }
  performance.measure('compile', 'compile-start');

  let intro = true;
  let overview = false;
  let paused = false; // цонх (цэс, оролцоо, гэрчилгээ) тайзыг халхалсан
  let running = false;
  let flight = null;

  // ---------- Post-processing ----------
  post = tier.post ? (await loadPost()).createPost(renderer, scene, camera, tier) : null;

  /** Чанарыг ажиллаж байхад солино (хуудсыг дахин ачаалахгүй) */
  function setTier(name) {
    if (name === tierName) return;
    tierName = name;
    tier = TIERS[name];
    world.grass.setDensity(Math.min(1, tier.grass / grassMax));
    weather.setTier(name);
    rebuild();
  }
  /** Сүүдрийг унтраах/асаах (pixel ratio хангалтгүй бол дараагийн алхам) */
  function setShadows(on) {
    if (on === shadows) return;
    shadows = on;
    if (tier.shadows) rebuild();
  }
  /** Түвшин, сүүдэр солигдсоны дараа shader, post-ыг шинэчилнэ */
  function rebuild() {
    applyRendererTier(); // pixel ratio-г shader бэлэн болсны дараа (canvas-ын хэмжээ солигдвол цэвэрлэгдэнэ)
    applyShadowTier();
    scene.traverse((o) => {
      if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true));
    });
    post?.dispose();
    post = null;
    // Shader-уудыг ар талд нь бэлдэнэ (KHR_parallel_shader_compile). Бэлэн болтол хуучин кадр үлдэнэ —
    // утсан дээр 0.5–2 секунд гацахаас дээр.
    const ready = [renderer.compileAsync(scene, camera).catch(() => {}), tier.post ? loadPost().catch(() => null) : null];
    const p = Promise.all(ready).then(([, mod]) => {
      if (compiling !== p) return;
      compiling = null;
      post = mod?.createPost(renderer, scene, camera, tier) ?? null;
      applyPixelRatio();
      resize();
      atmos.retier();
    });
    compiling = p;
  }
  let compiling = null;

  /** Нягтралыг солино (Бага түвшний доорх сүүлчийн алхам) */
  function setScale(v) {
    scale = v;
    applyPixelRatio();
    resize();
  }

  let onQuality = null;
  const auto = createAutoTune({
    get pref() {
      return pref;
    },
    get tier() {
      return tierName;
    },
    get scale() {
      return scale;
    },
    get shadows() {
      return shadows;
    },
    setTier,
    setScale,
    setShadows,
    changed: () => onQuality?.(),
  });
  if (pref === 'auto') auto.start();

  // ---------- Камерын нислэг ----------
  /** Толгой ба картнаас чөлөөтэй хэсэг (px). Карт хараахан гараагүй бол ердийн хэмжээгээр нь тооцно. */
  function freeArea() {
    // offset*: самбар гулсаж гарч ирэх хөдөлгөөний дундуур ч эцсийн байрлал нь
    const { offsetTop: top, offsetHeight: h, offsetWidth: w } = $('card');
    const hud = $('hud').offsetHeight || 60;
    if (isNarrow()) return { w: innerWidth, h: Math.max(120, (h ? Math.min(top, innerHeight * 0.6) : innerHeight * 0.4) - hud) };
    return { w: Math.max(240, innerWidth - (h ? w : 440) - 16), h: innerHeight - hud };
  }
  function camFor(i) {
    const { off, look, span, tall, top } = CAMERA[stations[i].id];
    const [x, z] = STATION_POS[i];
    // Өртөөний өргөн (span), өндөр (tall) картнаас чөлөөтэй хэсэгт багтах зай
    const free = freeArea();
    const perPx = (2 * Math.tan(THREE.MathUtils.degToRad(camera.userData.baseFov ?? camera.fov) / 2)) / innerHeight; // 1 м зайд
    const need = Math.max(span / (free.w * perPx), tall / (free.h * perPx));
    const base = top ? Math.hypot(off[1] - look[1], off[2] - look[2]) : off[2] - look[2];
    const k = THREE.MathUtils.clamp(need / base, 0.85, 2.6);
    return {
      pos: new THREE.Vector3(
        x + look[0] + (off[0] - look[0]) * k,
        look[1] + (off[1] - look[1]) * (top ? k : 1 + (k - 1) * 0.35), // нүдний түвшин бараг хэвээр
        z + look[2] + (off[2] - look[2]) * k,
      ),
      look: new THREE.Vector3(x + look[0], look[1], z + look[2]),
    };
  }

  function flyTo(pos, look, arcScale = 0.25) {
    const dist = camera.position.distanceTo(pos);
    flight = {
      fromP: camera.position.clone(),
      toP: pos,
      fromT: controls.target.clone(),
      toT: look,
      t: 0,
      dur: motionReduced() ? 0.001 : Math.min(4.2, 1.6 + dist / 70),
      arc: Math.min(32, dist * arcScale), // өртөө хооронд дээгүүр нисэнэ
      fov: (camera.userData.baseFov ??= camera.fov),
      kick: dist > 20 ? 7 : 0, // кино шиг: нислэгийн дунд FOV бага зэрэг өргөснө
    };
    controls.enabled = false;
    sfx.playWhoosh();
    if (dist > 20) SND?.flightStart();
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Гэрийн дотор (E) ----------
  let interior = null,
    inside = false,
    saved = null,
    fireH = null;
  let fading = 0; // явж буй бүдгэрэлт; өртөө солигдвол цуцална
  const cancelFade = () => {
    clearTimeout(fading);
    fading = 0;
    document.getElementById('fade')?.classList.remove('on');
  };
  const fade = (fn) => {
    const f = document.getElementById('fade') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'fade' });
    if (motionReduced()) {
      fn();
      return;
    }
    f.classList.add('on');
    fading = setTimeout(() => {
      fading = 0;
      fn();
      requestAnimationFrame(() => f.classList.remove('on'));
    }, 380);
  };
  function interiorEnv() {
    const el = lastEnv?.sun?.elevation ?? 30;
    const wet = lastEnv && lastEnv.weather !== 'clear';
    const day = THREE.MathUtils.smoothstep(el, -4, 10) * (wet ? 0.45 : 1);
    const dir = sky.sun.position.clone().sub(sky.sun.target.position).normalize();
    interior.setEnv(dir, (scene.fog?.color || new THREE.Color('#9ec0e0')).clone().multiplyScalar(0.4 + 0.9 * day), wet ? 0 : day);
  }
  // Гэрийн дотор тусдаа файлд: гэрийн өртөө эсвэл хажуугийнх руу очиход татна
  let interiorMod = null;
  const loadInterior = () =>
    (interiorMod ??= import('./interior.js').catch((err) => {
      interiorMod = null;
      throw err;
    }));
  let visit = 0; // өртөө солигдох бүрд нэмэгдэнэ: хуучин өртөөний «Гэрт орох» хүчингүй болно
  async function enterGer() {
    if (inside || fading) return;
    if (flight) {
      afterFlight = enterGer;
      return;
    } // нисэж байхад дарсан бол очмогцоо орно
    if (!interior) {
      const at = visit;
      let mod;
      try {
        mod = await loadInterior();
      } catch (err) {
        console.warn(err);
        return;
      }
      if (at !== visit || inside || fading) return;
      if (!interior) {
        interior = mod.buildInterior();
        if (texKit) setKitTextures(interior.scene, texKit);
      }
    }
    sfx.playDoor();
    fade(() => {
      inside = true;
      saved = {
        pos: camera.position.clone(),
        target: controls.target.clone(),
        min: controls.minDistance,
        max: controls.maxDistance,
        minP: controls.minPolarAngle,
        maxP: controls.maxPolarAngle,
      };
      interiorEnv();
      // Хаалганы дэргэдээс зүүн тал (хоймор, баруун хэсэг) руу харна — зуух дэлгэц дүүргэхгүй
      camera.position.set(1.75, 1.6, 2.1);
      controls.target.set(-0.7, 1.0, -1.4);
      Object.assign(controls, { minDistance: 0.6, maxDistance: 4.2, minPolarAngle: 0.55, maxPolarAngle: 1.85 });
      controls.update();
      sfx.ambience.setIndoor(1);
      fireH = sfx.loopAt('fire', { x: 0, y: 0.5, z: 0.3 }, { vol: 0.7, ref: 1.5 });
      fireH.kick();
      sfx.playSteps(false, 1.2);
      relayout();
      onInside?.(true);
    });
  }
  function exitGer(instant = false) {
    if (instant) cancelFade();
    if (!inside || fading) return;
    if (!instant) sfx.playDoor();
    (instant ? (f) => f() : fade)(() => {
      inside = false;
      camera.position.copy(saved.pos);
      controls.target.copy(saved.target);
      Object.assign(controls, { minDistance: saved.min, maxDistance: saved.max, minPolarAngle: saved.minP, maxPolarAngle: saved.maxP });
      controls.update();
      sfx.ambience.setIndoor(0);
      fireH?.stop();
      fireH = null;
      relayout();
      onInside?.(false);
    });
  }
  let onInside = null;
  let afterFlight = null;
  // Дотор: тусдаа scene, post-гүй (tone mapping нь renderer-т), цас/шөнийн гэрэлтүүлгийг тусгаарлана
  function renderInside() {
    const keepSnow = uObjSnow.value,
      keepExp = renderer.toneMappingExposure;
    uObjSnow.value = 0;
    renderer.toneMappingExposure = 0.62;
    renderer.render(interior.scene, camera);
    uObjSnow.value = keepSnow;
    renderer.toneMappingExposure = keepExp;
  }

  setupPicking({
    canvas,
    camera,
    onStation,
    onItem,
    targets: () => (inside ? interior.items : world.stations),
    busy: () => !!flight || intro,
    idle: () => intro,
  });

  // GPU санах ой дүүрэх, драйвер унах үед
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    sky.dropEnv();
    onContextLost(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    renderer.shadowMap.needsUpdate = true;
    atmos.retier(); // тэнгэрийн гэрэл (PMREM) render target дотор байсан тул дахин бодно
    onContextLost(false);
    ui.toast('3D', 'ui.graphicsRestored');
  });

  // ---------- Хэмжээ ба дэлгэцийн шилжилт ----------
  // Тойм зураг: яг дээрээс харах камер. Газрын зургийг чөлөөт талбайд (area, px) яг багтаана — 2D-ийн flatProjector-той ижил.
  // Босоо дэлгэцэд 90° эргүүлнэ (баруун зүг дээшээ).
  let mapArea = null;
  function mapCam() {
    const { x0, x1, z0, z1 } = MAP_BOUNDS,
      w = x1 - x0,
      d = z1 - z0,
      a = mapArea();
    const portrait = a.h > a.w;
    const unit = portrait ? Math.max(d / a.w, w / a.h) : Math.max(w / a.w, d / a.h); // ертөнцийн нэгж / px
    const dx = (innerWidth / 2 - (a.x + a.w / 2)) * unit,
      dy = (innerHeight / 2 - (a.y + a.h / 2)) * unit;
    const cx = (x0 + x1) / 2 + (portrait ? dy : dx),
      cz = (z0 + z1) / 2 + (portrait ? -dx : dy);
    const alt = (unit * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.userData.baseFov ?? camera.fov) / 2));
    return { pos: new THREE.Vector3(cx + (portrait ? 2 : 0), alt, cz + (portrait ? 0 : 2)), look: new THREE.Vector3(cx, 0, cz) };
  }
  const mapV = new THREE.Vector3();
  const projectMap = (x, z) => {
    mapV.set(x, 0, z).project(camera);
    return [((mapV.x + 1) / 2) * innerWidth, ((1 - mapV.y) / 2) * innerHeight];
  };
  let onMapFrame = null;

  function relayout() {
    const w = innerWidth,
      h = innerHeight;
    const card = $('card');
    // Толгой (дээр) ба самбар (доор/баруун) эзэлсэн хэсгийг хасаж, үлдсэн талбайн төвд харуулна
    const hud = $('hud');
    const top = hud.classList.contains('hidden') ? 0 : hud.getBoundingClientRect().height;
    let ox = 0,
      oy = -top / 2;
    // Зургийн горимд CSS-ээр нуугддаг тул бодит хэмжээгээр; offset* нь хөдөлгөөний (transform) нөлөөгүй
    if (card.offsetHeight > 0) {
      if (isNarrow()) oy = (h - card.offsetTop) / 2 - top / 2;
      else ox = (card.offsetWidth + 16) / 2;
    }
    if (overview) ox = oy = 0; // тойм зургийн камер чөлөөт талбайг өөрөө тооцсон
    camera.setViewOffset(w, h, ox, oy, w, h);
    camera.updateProjectionMatrix();
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    post?.setSize(innerWidth, innerHeight, renderer.getPixelRatio());
    camera.aspect = innerWidth / innerHeight;
    relayout();
    if (overview && !flight) {
      const m = mapCam();
      camera.position.copy(m.pos);
      controls.target.copy(m.look);
      camera.lookAt(m.look);
    }
    if (paused) draw(); // хэмжээ солиход canvas цэвэрлэгддэг тул нэг кадр зурна
  }
  addEventListener('resize', resize);
  new ResizeObserver(relayout).observe($('card'));
  resize();

  // Эхлэл дэлгэцийн ард камер аажмаар эргэнэ
  controls.target.set(0, 0, -15);
  sky.aim(controls.target);

  let lastEnv = null;
  const tickMeter = createMeter(() => ({ pref, calibrating: auto.calibrating, tier: tierName, ratio: renderer.getPixelRatio() }));
  const SND = createSceneSound({
    scene,
    camera,
    world,
    seasonal,
    state: {
      get env() {
        return lastEnv;
      },
      get intro() {
        return intro;
      },
      get inside() {
        return inside;
      },
    },
  });

  // ---------- Үндсэн давталт ----------
  const pacer = createPacer();
  let time = 0, // тайзны цаг: давталт зогсоход хамт зогсоно, үргэлжлэхэд хөдөлгөөн үсрэхгүй
    lastNow = 0,
    drawn = 0;
  controls.addEventListener('change', () => pacer.wake(300)); // чирсэн, инерцээр эргэж буй
  for (const type of ['pointerdown', 'wheel']) canvas.addEventListener(type, () => pacer.wake(), { passive: true });
  const slowMs = location.search.includes('debug') ? +new URLSearchParams(location.search).get('slowms') || 0 : 0;
  // Амьсгалын мэт зөөлөн хөдөлгөөн (өртөөн дээр, хөдөлгөөн багасгах тохиргоонд унтарна)
  const sway = new THREE.Vector3();
  const reducedMotion = {
    get matches() {
      return motionReduced();
    },
  };
  function loop(now) {
    if (!pacer.due(now, !!flight || atmos.transitioning || !!auto.calibrating || !!compiling)) return;
    const rawDt = lastNow ? (now - lastNow) / 1000 : 1 / 60;
    lastNow = now;
    auto.watch(rawDt, pacer.idle);
    tickMeter();
    draw(Math.min(rawDt, 0.05));
    drawn++;
    if (intro) syncLoop();
  }
  /** Давталтыг зөвхөн тайз харагдаж байхад ажиллуулна */
  function syncLoop() {
    // Нүүр хуудас тайзыг бүтэн халхалдаг: чанарын тохируулга дуусмагц зогсоно
    const covered = paused || (intro && drawn > 2 && !auto.calibrating && !compiling);
    const run = !document.hidden && !covered;
    if (run === running) return;
    running = run;
    lastNow = 0;
    if (run) auto.rest();
    renderer.setAnimationLoop(run ? loop : null);
  }
  document.addEventListener('visibilitychange', syncLoop);

  function draw(dt = 0) {
    camera.position.sub(sway);
    sway.set(0, 0, 0);
    time += dt;
    const t = time;
    for (const u of updaters) u(dt, t);
    sky.update(t);
    atmos.update(dt);
    weather.update(t, camera, atmos.light, renderer.getPixelRatio());
    SND.update(dt, flight);

    if (flight) {
      flight.t += dt / flight.dur;
      const e = ease(Math.min(1, flight.t));
      camera.position.lerpVectors(flight.fromP, flight.toP, e);
      camera.position.y += Math.sin(Math.PI * e) * flight.arc;
      controls.target.lerpVectors(flight.fromT, flight.toT, e);
      camera.lookAt(controls.target);
      if (flight.kick) {
        camera.fov = flight.fov + Math.sin(Math.PI * e) * flight.kick;
        camera.updateProjectionMatrix();
      }
      if (flight.t >= 1) {
        if (flight.kick) {
          camera.fov = flight.fov;
          camera.updateProjectionMatrix();
        }
        flight = null;
        controls.enabled = !overview;
        const next = afterFlight;
        afterFlight = null;
        next?.();
      }
    } else if (intro) {
      const a = t * 0.04;
      camera.position.set(Math.sin(a) * 260, 24, Math.cos(a) * 260 - 15);
      camera.lookAt(controls.target);
    } else if (!overview) {
      controls.update();
      if (!reducedMotion.matches && !overview && !inside) {
        sway.set(Math.sin(t * 0.31) * 0.035 + Math.sin(t * 0.73) * 0.012, Math.sin(t * 0.47) * 0.03, Math.cos(t * 0.29) * 0.025);
        camera.position.add(sway);
      }
    }
    // Нэрийн шошгыг зайнаас хамааруулан томруулж, ойрхон үед нууна
    for (const g of world.stations) {
      const l = g.userData.label;
      const d = camera.position.distanceTo(g.position);
      g.userData.near = d < 150; // хол өртөөний үнэтэй хөдөлгөөнийг (туг) алгасна
      const h = THREE.MathUtils.clamp(d * 0.05, 2.2, 11);
      l.scale.set(h * l.userData.aspect, h, 1);
      l.position.y = 10 + h * 0.6;
      l.material.opacity = THREE.MathUtils.smoothstep(d, 24, 40) * 0.92;
      l.visible = l.material.opacity > 0.02 && !overview;
      if (!g.userData.near) continue;
      // Объектын нэрийн шошго: дэлгэц дээр 14px-ээс жижигрэхгүй (хэт том ч болохгүй)
      const px = (h2) => (h2 * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * d);
      g.userData.starK = THREE.MathUtils.clamp(24 / px(STAR), 0.4, 1); // гялбаа ойрхон үед ч жижиг
      for (const tag of g.userData.tags) {
        const size = tag.userData.tag * THREE.MathUtils.clamp(14 / px(tag.userData.tag), 1, 2);
        tag.scale.set((size * tag.material.map.image.width) / tag.material.map.image.height, size, 1);
      }
    }
    if (overview && onMapFrame) {
      camera.updateMatrixWorld();
      onMapFrame(!flight);
    }
    if (compiling) {
      auto.fps.skip = Math.max(auto.fps.skip, 20);
      return;
    }
    if (slowMs) {
      // ?debug&slowms=N — сул утсыг дуурайна (кадрын хугацаа түвшин, пикселийн тоотой пропорциональ)
      const k = { low: 0.45, medium: 1, high: 2.2 }[tierName] * (renderer.getPixelRatio() / 1.5) ** 2;
      const until = performance.now() + slowMs * k;
      while (performance.now() < until) {
        /* busy */
      }
    }
    if (inside) {
      // Камер хананы дотор үлдэнэ (orbit-ийн радиусыг хязгаарлахын оронд)
      const h = Math.hypot(camera.position.x, camera.position.z),
        lim = 3.1 - 0.3;
      if (h > lim) {
        camera.position.x *= lim / h;
        camera.position.z *= lim / h;
      }
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.6, 2.4);
      interior.update(dt, t);
      renderInside();
    } else if (post) post.render(t, overview || intro ? 0 : camera.position.distanceTo(controls.target));
    else renderer.render(scene, camera);
  }
  syncLoop();
  onProgress(100, tr('ui.ready'));

  if (import.meta.env.DEV || location.search.includes('debug')) {
    window.__ayan = {
      THREE,
      world,
      atmos,
      seasonal,
      weather,
      renderer,
      scene,
      camera,
      buildMs,
      fps: auto.fps,
      sky,
      get cal() {
        return auto.calibrating;
      },
      get compiling() {
        return compiling;
      },
      get scale() {
        return scale;
      },
      setScale,
      get tier() {
        return tierName;
      },
      setTier,
      get post() {
        return post;
      },
      goTo: (i) => onStation(i),
      /** Өртөөний төвөөс харьцангуй цэгээс харах (tests/shots3d.spec.js) */
      lookFrom(i, pos, look) {
        const [x, z] = STATION_POS[i];
        flight = null;
        overview = false;
        controls.enabled = true;
        camera.position.set(x + pos[0], pos[1], z + pos[2]);
        controls.target.set(x + look[0], look[1], z + look[2]);
        controls.update();
      },
    };
  }

  // ---------- view интерфейс (app.js ашиглана) ----------
  return {
    mode: '3d',
    totalItems: allItems.length,
    /** Гар оролцоонд 3D хариу: тухайн өртөөний нэртэй объектын onClick (морин хуур эгшиглэх, шагай шидэх) */
    actionFx(i, title) {
      const o = world.stations[i]?.userData.items.find((it) => it.userData.info?.key === title);
      o?.userData.info.onClick?.();
      pacer.wake();
    },
    /** Цаг, улирал, цаг агаар (env.js — resolveEnv). Шилжилт 2.5 секунд. */
    setEnv(env, instant) {
      lastEnv = env;
      atmos.setEnv(env, instant);
    },
    stationItemKeys: (i) => world.stations[i].userData.items.map((o) => o.userData.itemKey),
    syncStars(found) {
      allItems.forEach((o) => (o.userData.star.visible = !found.has(o.userData.itemKey)));
    },
    start() {
      intro = false;
      syncLoop();
    },
    /** Бүтэн дэлгэцийн цонх нээлттэй үед зурахаа зогсооно (сүүлийн кадр ард нь үлдэнэ) */
    setPaused(on) {
      paused = on;
      syncLoop();
    },
    enterGer,
    exitGer,
    get inside() {
      return inside;
    },
    set onInside(f) {
      onInside = f;
    },
    /** Зургийн горим: одоогийн кадрыг PNG dataURL болгоно (UI-гүй) */
    snapshot() {
      // Цуглуулах одыг (✦) ил захидалд харуулахгүй
      const stars = allItems.map((o) => o.userData.star).filter((st) => st?.visible);
      stars.forEach((st) => (st.visible = false));
      if (inside) renderInside();
      else if (post) post.render(time, camera.position.distanceTo(controls.target));
      else renderer.render(scene, camera);
      const url = canvas.toDataURL('image/png');
      stars.forEach((st) => (st.visible = true));
      return url;
    },
    goTo(i) {
      visit++;
      if (Math.abs(i - HOME) <= 1) loadInterior().catch(() => {});
      exitGer(true);
      overview = false;
      onMapFrame = null;
      afterFlight = null;
      controls.maxDistance = 45;
      atmos.setFogBase(0.00095);
      const { pos, look } = camFor(i);
      flyTo(pos, look);
      sky.aim(look);
    },
    /** Тойм зураг: дээрээс харна. area() — чөлөөт талбай (px); onFrame(arrived) кадр бүр тэмдгүүдийг байрлуулна. */
    overview(area, onFrame) {
      visit++;
      exitGer(true);
      overview = true;
      onMapFrame = onFrame;
      mapArea = area;
      controls.maxDistance = 4000;
      atmos.setFogBase(0.00018);
      relayout();
      const { pos, look } = mapCam();
      flyTo(pos, look, 0);
    },
    projectMap,
    relayout,
    // Тохиргоо: графикийн чанар
    quality: {
      get pref() {
        return pref;
      },
      get tier() {
        return tierName;
      },
      get scale() {
        return scale;
      },
      get calibrating() {
        return !!auto.calibrating;
      },
      set onchange(fn) {
        onQuality = fn;
      },
      set(v) {
        pref = v;
        saveQualityPref(v);
        if (v === 'auto') {
          scale = loadAuto()?.scale || 1;
          setShadows(loadAuto()?.shadows !== false);
          setTier(resolveTier(v));
          applyPixelRatio();
          resize();
          auto.start();
        } else {
          auto.stop();
          scale = 1;
          setShadows(true);
          setTier(v);
          applyPixelRatio();
          resize();
        }
      },
    },
  };
}
