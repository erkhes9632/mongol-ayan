// 3D хэсэг: renderer, камер, ертөнц, дарж сонгох, үндсэн давталт.
// main.js үүнийг dynamic import-оор ачаалдаг тул WebGL байхгүй үед огт татагдахгүй.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { stations } from './content.js';
import { buildWorld, STATION_POS, CAMERA, updaters } from './world.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const isNarrow = () => innerWidth <= 760;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

/**
 * 3D view үүсгэнэ. WebGL эхлүүлж чадахгүй бол алдаа шиднэ.
 * hooks: { ui, onStation(i), onItem(info, owner, event), onProgress(pct, text) }
 */
export async function createScene3D({ canvas, ui, onStation, onItem, onProgress, onContextLost }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
  renderer.shadowMap.enabled = !isTouch;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
  camera.position.set(-180, 90, 120);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, {
    enablePan: false, enableDamping: true, dampingFactor: 0.08,
    minDistance: 7, maxDistance: 45, maxPolarAngle: 1.38, rotateSpeed: 0.6,
  });

  onProgress(72, 'Тал нутгийг бүтээж байна…');
  await nextFrame();
  performance.mark('world-start');
  const world = await buildWorld(scene, ui);
  const buildMs = performance.measure('buildWorld', 'world-start').duration;
  const allItems = world.stations.flatMap((g) => g.userData.items);

  // Ачаалсны дараа гацахгүйн тулд shader-уудыг урьдчилан бэлдэнэ
  onProgress(88, 'Өнгө будгийг бэлдэж байна…');
  await nextFrame();
  performance.mark('compile-start');
  try { await renderer.compileAsync(scene, camera); } catch { /* compileAsync дэмжихгүй бол алгасна */ }
  performance.measure('compile', 'compile-start');

  let intro = true;
  let overview = false;
  let flight = null;

  // ---------- Камерын нислэг ----------
  function camFor(i) {
    const cfg = CAMERA[stations[i].id] || CAMERA.default;
    const [x, z] = STATION_POS[i];
    // Босоо (утасны) дэлгэц дээр камерыг холдуулна
    const k = camera.aspect < 1 ? Math.min(1.9, 1 / Math.pow(camera.aspect, 0.75)) : 1;
    return {
      pos: new THREE.Vector3(x + cfg.off[0] * k, cfg.off[1] * k, z + cfg.off[2] * k),
      look: new THREE.Vector3(x + cfg.look[0], cfg.look[1], z + cfg.look[2]),
    };
  }

  function flyTo(pos, look, arcScale = 0.25) {
    const dist = camera.position.distanceTo(pos);
    flight = {
      fromP: camera.position.clone(), toP: pos,
      fromT: controls.target.clone(), toT: look,
      t: 0, dur: Math.min(3.2, 1.4 + dist / 60), arc: Math.min(25, dist * arcScale),
    };
    controls.enabled = false;
    sfx.playWhoosh();
  }

  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // ---------- Дарж сонгох (raycast) ----------
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt = null;

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(world.stations, true);
    for (const h of hits) {
      let o = h.object;
      if (!o.visible) continue;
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
  function relayout() {
    const w = innerWidth, h = innerHeight;
    const card = $('card');
    // Толгой (дээр) ба самбар (доор/баруун) эзэлсэн хэсгийг хасаж, үлдсэн талбайн төвд харуулна
    const hud = $('hud');
    const top = hud.classList.contains('hidden') ? 0 : hud.getBoundingClientRect().height;
    let ox = 0, oy = -top / 2;
    if (!card.classList.contains('hidden')) {
      const rc = card.getBoundingClientRect();
      if (isNarrow()) oy = (h - rc.top) / 2 - top / 2;
      else ox = (rc.width + 16) / 2;
    }
    camera.setViewOffset(w, h, ox, oy, w, h);
    camera.updateProjectionMatrix();
  }
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    relayout();
  }
  addEventListener('resize', resize);
  new ResizeObserver(relayout).observe($('card'));
  resize();

  // Эхлэл дэлгэцийн ард камер аажмаар эргэнэ
  controls.target.set(0, 0, -15);

  // ---------- Үндсэн давталт ----------
  const clock = new THREE.Clock();
  function loop() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    for (const u of updaters) u(dt, t);

    if (flight) {
      flight.t += dt / flight.dur;
      const e = ease(Math.min(1, flight.t));
      camera.position.lerpVectors(flight.fromP, flight.toP, e);
      camera.position.y += Math.sin(Math.PI * e) * flight.arc;
      controls.target.lerpVectors(flight.fromT, flight.toT, e);
      camera.lookAt(controls.target);
      if (flight.t >= 1) { flight = null; controls.enabled = true; }
    } else if (intro) {
      const a = t * 0.05;
      camera.position.set(Math.sin(a) * 140, 70, Math.cos(a) * 140 - 15);
      camera.lookAt(controls.target);
    } else {
      controls.update();
    }
    // Нэрийн шошгыг зайнаас хамааруулан томруулж, ойрхон үед нууна
    for (const g of world.stations) {
      const l = g.userData.label;
      const d = camera.position.distanceTo(g.position);
      const h = THREE.MathUtils.clamp(d * 0.05, 2.2, 11);
      l.scale.set(h * l.userData.aspect, h, 1);
      l.position.y = 10 + h * 0.6;
      l.material.opacity = THREE.MathUtils.smoothstep(d, 26, 42);
      l.visible = l.material.opacity > 0.02;
    }
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop(loop);
  onProgress(100, 'Бэлэн!');

  if (import.meta.env.DEV || location.search.includes('debug')) window.__ayan = { renderer, scene, camera, buildMs };

  // ---------- view интерфейс (app.js ашиглана) ----------
  return {
    mode: '3d',
    totalItems: allItems.length,
    stationItemKeys: (i) => world.stations[i].userData.items.map((o) => o.userData.itemKey),
    syncStars(found) {
      allItems.forEach((o) => (o.userData.star.visible = !found.has(o.userData.itemKey)));
    },
    start() { intro = false; },
    goTo(i) {
      overview = false;
      controls.maxDistance = 45;
      world.clouds.visible = true;
      scene.fog.near = 150; scene.fog.far = 560;
      const { pos, look } = camFor(i);
      flyTo(pos, look);
      world.sun.position.set(look.x + 40, 60, look.z + 30);
      world.sun.target.position.copy(look);
    },
    overview() {
      overview = true;
      controls.maxDistance = 420;
      world.clouds.visible = false;
      scene.fog.near = 380; scene.fog.far = 1100;
      flyTo(new THREE.Vector3(0, 210, 190), new THREE.Vector3(0, 0, -20), 0);
      relayout();
    },
    get isOverview() { return overview; },
    relayout,
  };
}
