// 3D хэсэг: renderer, камер, ертөнц, дарж сонгох, үндсэн давталт.
// main.js үүнийг dynamic import-оор ачаалдаг тул WebGL байхгүй үед огт татагдахгүй.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { stations } from './content.js';
import { buildWorld, CAMERA, updaters } from './world.js';
import { STATION_POS, MAP_BOUNDS } from './geo.js';
import * as sfx from './audio.js';
import { tr, fmt } from './i18n.js';
import { reduced as motionReduced } from './motion.js';
import { createSky } from './sky.js';
import { createAtmos } from './atmos.js';
import { buildSeasonal } from './seasonal.js';
import { createWeather } from './weather.js';
import { resolveEnv } from './env.js';
import { loadTextures } from './textures.js';
import { loadModels } from './assets.js';
import { buildProps } from './props.js';
import { buildLife } from './life.js';
import { setKitTextures, uObjSnow } from './matkit.js';
import { buildInterior } from './interior.js';
import { createPost, installCheapGrade } from './post.js';
import { TIERS, ORDER, TIER_NAMES, loadQualityPref, saveQualityPref, resolveTier, loadAuto, saveAuto, maxAutoTier } from './quality.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const isNarrow = () => innerWidth <= 760;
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

  installCheapGrade();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = 0.5;
  const applyPixelRatio = () => renderer.setPixelRatio(Math.min(devicePixelRatio, tier.pixelRatio) * scale);
  const applyRendererTier = () => {
    renderer.shadowMap.enabled = tier.shadows;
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
    enablePan: false, enableDamping: true, dampingFactor: 0.08,
    minDistance: 4, maxDistance: 45, maxPolarAngle: 1.53, rotateSpeed: 0.6,
  });

  onProgress(72, tr('Тал нутгийг бүтээж байна…'));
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
  onProgress(82, tr('Эсгий, мод, өвсийг бэлдэж байна…'));
  const tex = await texP;
  let texKit = null;
  if (tex) {
    world.ground.userData.setTextures(tex.ground);
    setKitTextures(scene, tex.kit);
    texKit = tex.kit;
  }
  const applyShadowTier = () => {
    sky.setCloudDetail(tier.cloudOct);
    sky.sun.castShadow = tier.shadows;
    if (tier.shadows && sky.sun.shadow.mapSize.x !== tier.shadowMap) {
      sky.sun.shadow.mapSize.set(tier.shadowMap, tier.shadowMap);
      sky.sun.shadow.map?.dispose();
      sky.sun.shadow.map = null;
    }
  };
  applyShadowTier();
  const buildMs = performance.measure('buildWorld', 'world-start').duration;
  const allItems = [...world.stations.flatMap((g) => g.userData.items), ...seasonal.secrets];

  // Ачаалсны дараа гацахгүйн тулд shader-уудыг урьдчилан бэлдэнэ
  onProgress(88, tr('Өнгө будгийг бэлдэж байна…'));
  await nextFrame();
  performance.mark('compile-start');
  try { await renderer.compileAsync(scene, camera); } catch { /* compileAsync дэмжихгүй бол алгасна */ }
  performance.measure('compile', 'compile-start');

  let intro = true;
  let overview = false;
  let flight = null;

  // ---------- Post-processing ----------
  post = createPost(renderer, scene, camera, tier);

  /** Чанарыг ажиллаж байхад солино (хуудсыг дахин ачаалахгүй) */
  function setTier(name) {
    if (name === tierName) return;
    tierName = name;
    tier = TIERS[name];
    applyRendererTier(); // pixel ratio-г shader бэлэн болсны дараа (canvas-ын хэмжээ солигдвол цэвэрлэгдэнэ)
    applyShadowTier();
    scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => (m.needsUpdate = true)); });
    world.grass.setDensity(Math.min(1, tier.grass / grassMax));
    weather.setTier(name);
    post?.dispose();
    post = createPost(renderer, scene, camera, tier);
    // Shader-уудыг ар талд нь бэлдэнэ (KHR_parallel_shader_compile). Бэлэн болтол хуучин кадр үлдэнэ —
    // утсан дээр 0.5–2 секунд гацахаас дээр.
    const p = renderer.compileAsync(scene, camera).catch(() => {}).then(() => {
      if (compiling !== p) return;
      compiling = null;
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

  // ---------- «Авто»: бодит FPS-ээр тохируулах ----------
  // 1) Тохируулга (эхлэл дэлгэцийн ард, ~1.5 с тутам хэмжинэ): < 45 fps бол нэг шат бууруулна,
  //    Бага дээр < 27 бол нягтралыг 15%-иар (0.7 хүртэл) бууруулна, ≥ 55 бол нэг шат дээшлүүлж туршина
  //    (утсанд Дунд хүртэл). Дээшлээд унавал буцааж, дахин оролдохгүй. Үр дүнг төхөөрөмжөөр хадгална.
  // 2) Дараа нь: 30 кадрын цонх 3 удаа дараалан < 27 fps бол нэг алхам бууруулж, мэдэгдэнэ.
  //    (27 — iPhone-ы Low Power горимын 30 fps-ийн хязгаарыг «гацаа» гэж андуурахгүйн тулд.)
  const fps = { samples: [], value: 0, low: 0, skip: 60 };
  let cal = null;
  function startCalibration() {
    const saved = loadAuto();
    cal = { noUp: !!saved?.noUp, cameUp: false };
    fps.samples.length = 0;
    fps.skip = 60;
  }
  function settle() { fps.samples.length = 0; fps.skip = 45; }
  function stepDown() {
    const k = ORDER.indexOf(tierName);
    if (k > 0) { setTier(ORDER[k - 1]); return true; }
    if (scale > 0.71) { setScale(Math.max(0.7, +(scale - 0.15).toFixed(2))); return true; }
    return false;
  }
  function calibrate(f) {
    const k = ORDER.indexOf(tierName), max = ORDER.indexOf(maxAutoTier());
    if (f < 45 && k > 0) {
      if (cal.cameUp) cal.noUp = true;
      setTier(ORDER[k - 1]);
    } else if (k === 0 && f < 27 && scale > 0.71) {
      setScale(Math.max(0.7, +(scale - 0.15).toFixed(2)));
    } else if (f >= 55 && k < max && scale >= 1 && !cal.noUp) {
      cal.cameUp = true;
      setTier(ORDER[k + 1]);
    } else {
      saveAuto(tierName, scale, cal.noUp);
      cal = null;
      onQuality?.();
      return;
    }
    settle();
  }
  function watchFps(rawDt) {
    if (document.hidden || pref !== 'auto') return;
    if (fps.skip > 0) { fps.skip--; return; }
    fps.samples.push(rawDt);
    const need = cal ? 90 : 30;
    if (fps.samples.length < need) return;
    const sorted = fps.samples.sort((a, b) => a - b);
    fps.value = Math.round(1 / sorted[need >> 1]);
    fps.samples.length = 0;
    if (cal) { calibrate(fps.value); return; }
    fps.low = fps.value < 27 ? fps.low + 1 : 0;
    if (fps.low >= 3) {
      fps.low = 0;
      if (stepDown()) {
        settle();
        saveAuto(tierName, scale, true);
        onQuality?.();
        ui.toast('График', fmt('Жигд ажиллуулахын тулд чанарыг «{q}»{r} болгов.', { q: TIER_NAMES[tierName], r: scale < 1 ? fmt(' ({p}% нягтрал)', { p: Math.round(scale * 100) }) : '' }));
      }
    }
  }
  let onQuality = null;
  if (pref === 'auto') startCalibration();

  // ---------- Камерын нислэг ----------
  function camFor(i) {
    const cfg = CAMERA[stations[i].id] || CAMERA.default;
    const [x, z] = STATION_POS[i];
    // Босоо (утасны) дэлгэц дээр камерыг холдуулна — өндөр нь бараг хэвээр (нүдний түвшин)
    const k = camera.aspect < 1 ? Math.min(1.8, 1 / Math.pow(camera.aspect, 0.7)) : 1;
    return {
      pos: new THREE.Vector3(x + cfg.off[0] * k, cfg.off[1] * (1 + (k - 1) * 0.35), z + cfg.off[2] * k),
      look: new THREE.Vector3(x + cfg.look[0], cfg.look[1], z + cfg.look[2]),
    };
  }

  function flyTo(pos, look, arcScale = 0.25) {
    const dist = camera.position.distanceTo(pos);
    flight = {
      fromP: camera.position.clone(), toP: pos,
      fromT: controls.target.clone(), toT: look,
      t: 0, dur: motionReduced() ? 0.001 : Math.min(4.2, 1.6 + dist / 70), arc: Math.min(32, dist * arcScale), // өртөө хооронд дээгүүр нисэнэ
      fov: (camera.userData.baseFov ??= camera.fov), kick: dist > 20 ? 7 : 0, // кино шиг: нислэгийн дунд FOV бага зэрэг өргөснө
    };
    controls.enabled = false;
    sfx.playWhoosh();
    if (dist > 20) SND?.flightStart();
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Гэрийн дотор (E) ----------
  let interior = null, inside = false, saved = null, fireH = null;
  const fade = (fn) => {
    const f = document.getElementById('fade') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'fade' });
    if (motionReduced()) { fn(); return; }
    f.classList.add('on');
    setTimeout(() => { fn(); requestAnimationFrame(() => f.classList.remove('on')); }, 380);
  };
  function interiorEnv() {
    const el = lastEnv?.sun?.elevation ?? 30;
    const wet = lastEnv && lastEnv.weather !== 'clear';
    const day = THREE.MathUtils.smoothstep(el, -4, 10) * (wet ? 0.45 : 1);
    const dir = sky.sun.position.clone().sub(sky.sun.target.position).normalize();
    interior.setEnv(dir, (scene.fog?.color || new THREE.Color('#9ec0e0')).clone().multiplyScalar(0.4 + 0.9 * day), wet ? 0 : day);
  }
  function enterGer() {
    if (inside) return;
    if (flight) { afterFlight = enterGer; return; } // нисэж байхад дарсан бол очмогцоо орно
    if (!interior) { interior = buildInterior(); if (texKit) setKitTextures(interior.scene, texKit); }
    sfx.playDoor();
    fade(() => {
      inside = true;
      saved = { pos: camera.position.clone(), target: controls.target.clone(), min: controls.minDistance, max: controls.maxDistance, minP: controls.minPolarAngle, maxP: controls.maxPolarAngle };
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
    if (!inside) return;
    if (!instant) sfx.playDoor();
    (instant ? (f) => f() : fade)(() => {
      inside = false;
      camera.position.copy(saved.pos);
      controls.target.copy(saved.target);
      Object.assign(controls, { minDistance: saved.min, maxDistance: saved.max, minPolarAngle: saved.minP, maxPolarAngle: saved.maxP });
      controls.update();
      sfx.ambience.setIndoor(0);
      fireH?.stop(); fireH = null;
      relayout();
      onInside?.(false);
    });
  }
  let onInside = null;
  let afterFlight = null;
  // Дотор: тусдаа scene, post-гүй (tone mapping нь renderer-т), цас/шөнийн гэрэлтүүлгийг тусгаарлана
  function renderInside() {
    const keepSnow = uObjSnow.value, keepExp = renderer.toneMappingExposure;
    uObjSnow.value = 0; renderer.toneMappingExposure = 0.62;
    renderer.render(interior.scene, camera);
    uObjSnow.value = keepSnow; renderer.toneMappingExposure = keepExp;
  }

  // ---------- Дарж сонгох (raycast) ----------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt = null;

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(inside ? interior.items : world.stations, true);
    for (const h of hits) {
      let o = h.object;
      let shown = true;
      for (let q = o; q; q = q.parent) if (!q.visible) { shown = false; break; }
      if (!shown) continue;
      while (o && !o.userData.info && o.userData.goto === undefined) o = o.parent;
      if (o) return o.userData.goto !== undefined ? { goto: o.userData.goto } : { inf: o.userData.info, owner: o };
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || flight || intro) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 8) return;
    const hit = pick(e);
    if (!hit) return;
    if (hit.goto !== undefined) onStation(hit.goto);
    else onItem(hit.inf, hit.owner, e);
  });
  if (!isTouch) {
    let last = 0;
    canvas.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (now - last < 60 || e.buttons || intro) return;
      last = now;
      canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
    });
  }

  // GPU санах ой дүүрэх, драйвер унах үед
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); onContextLost?.(); });
  canvas.addEventListener('webglcontextrestored', () => ui.toast('3D', 'График сэргэлээ.'));

  // ---------- Хэмжээ ба дэлгэцийн шилжилт ----------
  // Тойм зураг: яг дээрээс харах камер. Газрын зургийг чөлөөт талбайд (area, px) яг багтаана — 2D-ийн flatProjector-той ижил.
  // Босоо дэлгэцэд 90° эргүүлнэ (баруун зүг дээшээ).
  let mapArea = null;
  function mapCam() {
    const { x0, x1, z0, z1 } = MAP_BOUNDS, w = x1 - x0, d = z1 - z0, a = mapArea();
    const portrait = a.h > a.w;
    const unit = portrait ? Math.max(d / a.w, w / a.h) : Math.max(w / a.w, d / a.h); // ертөнцийн нэгж / px
    const dx = (innerWidth / 2 - (a.x + a.w / 2)) * unit, dy = (innerHeight / 2 - (a.y + a.h / 2)) * unit;
    const cx = (x0 + x1) / 2 + (portrait ? dy : dx), cz = (z0 + z1) / 2 + (portrait ? -dx : dy);
    const alt = (unit * innerHeight) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.userData.baseFov ?? camera.fov) / 2));
    return { pos: new THREE.Vector3(cx + (portrait ? 2 : 0), alt, cz + (portrait ? 0 : 2)), look: new THREE.Vector3(cx, 0, cz) };
  }
  const mapV = new THREE.Vector3();
  const projectMap = (x, z) => { mapV.set(x, 0, z).project(camera); return [((mapV.x + 1) / 2) * innerWidth, ((1 - mapV.y) / 2) * innerHeight]; };
  let onMapFrame = null;

  function relayout() {
    const w = innerWidth, h = innerHeight;
    const card = $('card');
    // Толгой (дээр) ба самбар (доор/баруун) эзэлсэн хэсгийг хасаж, үлдсэн талбайн төвд харуулна
    const hud = $('hud');
    const top = hud.classList.contains('hidden') ? 0 : hud.getBoundingClientRect().height;
    let ox = 0, oy = -top / 2;
    const rc = card.getBoundingClientRect(); // зургийн горимд CSS-ээр нуугддаг тул бодит хэмжээгээр шалгана
    if (rc.height > 0) {
      if (isNarrow()) oy = (h - rc.top) / 2 - top / 2;
      else ox = (rc.width + 16) / 2;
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
    if (overview && !flight) { const m = mapCam(); camera.position.copy(m.pos); controls.target.copy(m.look); camera.lookAt(m.look); }
  }
  addEventListener('resize', resize);
  new ResizeObserver(relayout).observe($('card'));
  resize();

  // Эхлэл дэлгэцийн ард камер аажмаар эргэнэ
  controls.target.set(0, 0, -15);
  sky.aim(controls.target);

  // ---------- FPS тоолуур (зөвхөн хаягт ?fps байвал) ----------
  let meter = null;
  if (new URLSearchParams(location.search).has('fps')) {
    meter = { el: document.createElement('div'), n: 0, t0: performance.now(), last: performance.now(), worst: 0 };
    meter.el.id = 'fps-meter';
    meter.el.setAttribute('aria-hidden', 'true');
    Object.assign(meter.el.style, {
      position: 'fixed', left: '8px', bottom: 'calc(8px + env(safe-area-inset-bottom))', zIndex: 9999, pointerEvents: 'none',
      font: '600 12px/1.35 ui-monospace, Menlo, monospace', color: '#f3ecdd', background: 'rgba(10,18,28,.78)',
      padding: '6px 8px', borderRadius: '6px', whiteSpace: 'pre',
    });
    document.body.appendChild(meter.el);
  }
  function tickMeter() {
    if (!meter) return;
    const now = performance.now();
    meter.n++;
    meter.worst = Math.max(meter.worst, now - meter.last);
    meter.last = now;
    const el = now - meter.t0;
    if (el < 500) return;
    const fpsNow = Math.round((meter.n * 1000) / el);
    const st = pref !== 'auto' ? 'гараар' : cal ? 'Авто · тохируулж байна' : 'Авто';
    meter.el.textContent = `${fpsNow} fps  (хамгийн удаан ${Math.round(meter.worst)} мс)\n${TIER_NAMES[tierName]} · ${renderer.getPixelRatio().toFixed(2)}x · ${innerWidth}×${innerHeight}\n${st}`;
    meter.el.style.color = fpsNow >= 50 ? '#bfe3a8' : fpsNow >= 30 ? '#f0d48a' : '#f2a08a';
    meter.n = 0; meter.worst = 0; meter.t0 = now;
  }

  // ---------- Дуу (audio.js): сонсогч = камер, байрлалтай давталт, малын дуу ----------
  const SND = (() => {
    const V = () => new THREE.Vector3();
    const posOf = (o) => o.getWorldPosition(V());
    const items = world.stations.flatMap((g) => g.userData.items);
    const flagObj = items.find((o) => o.userData.info?.key === 'Төрийн далбаа');
    const fire = seasonal.secrets.find((o) => o.userData.when === 'night');
    const [nx, nz] = STATION_POS[6];
    // { pos, name, vol, on() } — 70 м-ээс хол бол зогсооно (санах ой, CPU)
    const emitters = [
      flagObj && { pos: posOf(flagObj).add(new THREE.Vector3(0, 4, 0)), name: 'flag', vol: 0.5, on: () => true },
      { pos: new THREE.Vector3(nx, 4, nz), name: 'flag', vol: 0.45, on: () => seasonal.groups.summer.visible },
      fire && { pos: posOf(fire), name: 'fire', vol: 0.9, on: () => fire.visible },
    ].filter(Boolean);
    const animals = [];
    scene.traverse((o) => { if (o.userData.animalType && sfx.hasAnimalSound(o.userData.animalType)) animals.push(o); });
    const fwd = V(), up = V(), tmp = V();
    let acc = 0, idleIn = 5;
    let stepsArmed = false;
    return {
      flightStart() { stepsArmed = true; },
      update(dt, flying) {
        camera.getWorldDirection(fwd);
        up.copy(camera.up).applyQuaternion(camera.quaternion);
        sfx.setListener(camera.position, fwd, up);
        // Нисэлтийн төгсгөлд хэдэн алхам (өвс эсвэл цас)
        if (stepsArmed && flying && flying.t > 0.72) { stepsArmed = false; sfx.playSteps(lastEnv?.season === 'winter' || lastEnv?.weather === 'snow', 1.5); }
        acc += dt;
        if (acc < 0.5) return;
        const step = acc; acc = 0;
        sfx.ambience.near(camera.position.x, camera.position.z);
        for (const e of emitters) {
          const near = !intro && !inside && e.on() && camera.position.distanceTo(e.pos) < 70;
          if (near && !e.h) e.h = sfx.loopAt(e.name, e.pos, { vol: e.vol, ref: 4 });
          if (near) e.h.setVol(e.vol);
          else if (e.h) { e.h.stop(); e.h = null; }
        }
        // Мал өөрөө үе үе дуугарна: камерт ойр (35 м), харагдаж буй нэг амьтан
        idleIn -= step;
        if (idleIn <= 0 && !intro && !flying && !inside) {
          idleIn = 7 + Math.random() * 9;
          const near = animals.filter((a) => { if (!a.visible || !a.parent?.visible) return false; a.getWorldPosition(tmp); return tmp.distanceTo(camera.position) < 35; });
          const a = near[Math.floor(Math.random() * near.length)];
          if (a) sfx.playAnimal(a.userData.animalType, a.getWorldPosition(V()), 0.55);
        }
      },
    };
  })();
  let lastEnv = null;

  // ---------- Үндсэн давталт ----------
  const clock = new THREE.Clock();
  const slowMs = location.search.includes('debug') ? +new URLSearchParams(location.search).get('slowms') || 0 : 0;
  // Амьсгалын мэт зөөлөн хөдөлгөөн (өртөөн дээр, хөдөлгөөн багасгах тохиргоонд унтарна)
  const sway = new THREE.Vector3();
  const reducedMotion = { get matches() { return motionReduced(); } };
  function loop() {
    camera.position.sub(sway); sway.set(0, 0, 0);
    const rawDt = clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const t = clock.elapsedTime;
    for (const u of updaters) u(dt, t);
    sky.update(t);
    atmos.update(dt);
    weather.update(t, camera, atmos.light, renderer.getPixelRatio());
    watchFps(rawDt);
    tickMeter();
    SND.update(dt, flight);

    if (flight) {
      flight.t += dt / flight.dur;
      const e = ease(Math.min(1, flight.t));
      camera.position.lerpVectors(flight.fromP, flight.toP, e);
      camera.position.y += Math.sin(Math.PI * e) * flight.arc;
      controls.target.lerpVectors(flight.fromT, flight.toT, e);
      camera.lookAt(controls.target);
      if (flight.kick) { camera.fov = flight.fov + Math.sin(Math.PI * e) * flight.kick; camera.updateProjectionMatrix(); }
      if (flight.t >= 1) { if (flight.kick) { camera.fov = flight.fov; camera.updateProjectionMatrix(); } flight = null; controls.enabled = !overview; const next = afterFlight; afterFlight = null; next?.(); }
    } else if (intro) {
      const a = t * 0.04;
      camera.position.set(Math.sin(a) * 260, 24, Math.cos(a) * 260 - 15);
      camera.lookAt(controls.target);
    } else if (!overview) {
      controls.update();
      if (!reducedMotion.matches && !overview && !inside) {
        const tt = clock.elapsedTime;
        sway.set(Math.sin(tt * 0.31) * 0.035 + Math.sin(tt * 0.73) * 0.012, Math.sin(tt * 0.47) * 0.03, Math.cos(tt * 0.29) * 0.025);
        camera.position.add(sway);
      }
    }
    // Нэрийн шошгыг зайнаас хамааруулан томруулж, ойрхон үед нууна
    for (const g of world.stations) {
      const l = g.userData.label;
      const d = camera.position.distanceTo(g.position);
      const h = THREE.MathUtils.clamp(d * 0.05, 2.2, 11);
      l.scale.set(h * l.userData.aspect, h, 1);
      l.position.y = 10 + h * 0.6;
      l.material.opacity = THREE.MathUtils.smoothstep(d, 24, 40) * 0.92;
      l.visible = l.material.opacity > 0.02 && !overview;
    }
    if (overview && onMapFrame) { camera.updateMatrixWorld(); onMapFrame(!flight); }
    if (compiling) { fps.skip = Math.max(fps.skip, 20); return; }
    if (slowMs) { // ?debug&slowms=N — сул утсыг дуурайна (кадрын хугацаа түвшин, пикселийн тоотой пропорциональ)
      const k = { low: 0.45, medium: 1, high: 2.2 }[tierName] * (renderer.getPixelRatio() / 1.5) ** 2;
      const until = performance.now() + slowMs * k;
      while (performance.now() < until) { /* busy */ }
    }
    if (inside) {
      // Камер хананы дотор үлдэнэ (orbit-ийн радиусыг хязгаарлахын оронд)
      const h = Math.hypot(camera.position.x, camera.position.z), lim = 3.1 - 0.3;
      if (h > lim) { camera.position.x *= lim / h; camera.position.z *= lim / h; }
      camera.position.y = THREE.MathUtils.clamp(camera.position.y, 0.6, 2.4);
      interior.update(dt, t); renderInside();
    } else if (post) post.render(t, overview || intro ? 0 : camera.position.distanceTo(controls.target)); else renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(loop);
  onProgress(100, tr('Бэлэн!'));

  if (import.meta.env.DEV || location.search.includes('debug')) {
    window.__ayan = { THREE, world, atmos, seasonal, weather, renderer, scene, camera, buildMs, fps, sky, get cal() { return cal; }, get compiling() { return compiling; }, get scale() { return scale; }, setScale, get tier() { return tierName; }, setTier, get post() { return post; } };
  }

  // ---------- view интерфейс (app.js ашиглана) ----------
  return {
    mode: '3d',
    totalItems: allItems.length,
    /** Гар оролцоонд 3D хариу: тухайн өртөөний нэртэй объектын onClick (морин хуур эгшиглэх, шагай шидэх) */
    actionFx(i, title) {
      const o = world.stations[i]?.userData.items.find((it) => it.userData.info?.key === title);
      o?.userData.info.onClick?.();
    },
    /** Цаг, улирал, цаг агаар (env.js — resolveEnv). Шилжилт 2.5 секунд. */
    setEnv(env, instant) { lastEnv = env; atmos.setEnv(env, instant); },
    stationItemKeys: (i) => world.stations[i].userData.items.map((o) => o.userData.itemKey),
    syncStars(found) {
      allItems.forEach((o) => (o.userData.star.visible = !found.has(o.userData.itemKey)));
    },
    start() { intro = false; },
    enterGer, exitGer,
    get inside() { return inside; },
    set onInside(f) { onInside = f; },
    /** Зургийн горим: одоогийн кадрыг PNG dataURL болгоно (UI-гүй) */
    snapshot() {
      // Цуглуулах одыг (✦) ил захидалд харуулахгүй
      const stars = allItems.map((o) => o.userData.star).filter((st) => st?.visible);
      stars.forEach((st) => (st.visible = false));
      if (inside) renderInside();
      else if (post) post.render(clock.elapsedTime, camera.position.distanceTo(controls.target)); else renderer.render(scene, camera);
      const url = canvas.toDataURL('image/png');
      stars.forEach((st) => (st.visible = true));
      return url;
    },
    goTo(i) {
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
      get pref() { return pref; },
      get tier() { return tierName; },
      get scale() { return scale; },
      get calibrating() { return !!cal; },
      set onchange(fn) { onQuality = fn; },
      set(v) {
        pref = v;
        saveQualityPref(v);
        if (v === 'auto') {
          scale = loadAuto()?.scale || 1;
          setTier(resolveTier(v));
          applyPixelRatio(); resize();
          startCalibration();
        } else {
          cal = null;
          scale = 1;
          setTier(v);
          applyPixelRatio(); resize();
        }
      },
    },
  };
}
