// Гэрийн дотор (E хэсэг). Тусдаа жижиг scene: өөрийн гэрэл, цаг агаар/цас нэвтрэхгүй.
// Байрлал нь өргөн мэдэгдсэн ёсоор: хаалга урагшаа (+z), голд зуух, араар нь хоёр багана, хоймор (хойд, −z)-т авдар,
// баруун тал (−x, орж ирэхэд зүүн гар) — эрэгтэй тал: эмээл, хөхүүр; зүүн тал (+x) — эмэгтэй тал: тавиур, ус.
// Тооноор нарны туяа тусна (нарны байрлалаар). Зөвхөн анх орох үед бүтээгдэнэ (~30 мс).
import * as THREE from 'three';
import { part, roughen, VC, info } from './models/index.js';
import { patchMaterials } from './matkit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const R = 3.1,
  WALL = 1.65,
  TOP = 2.95,
  TR = 0.55;

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
// Хана (тор): эсгий дэвсгэр дээр солбисон модон хэрээс
const latticeTex = () =>
  canvasTex(
    256,
    128,
    (g, w, h) => {
      g.fillStyle = '#d9cfb9';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#a5643a';
      g.lineWidth = 7;
      g.lineCap = 'round';
      for (let x = -h; x < w + h; x += 32) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + h, h);
        g.stroke();
        g.beginPath();
        g.moveTo(x + h, 0);
        g.lineTo(x, h);
        g.stroke();
      }
      g.fillStyle = '#6b3a20';
      for (let x = 0; x < w; x += 32)
        for (let y = 0; y <= h; y += 32) {
          g.beginPath();
          g.arc(x + 16, y, 3, 0, 7);
          g.fill();
        }
    },
    [10, 1],
  );
// Будсан авдар/ор: улаан дэвсгэр, алтан хүрээ, голдоо хээ (энгийн геометр — нэртэй хээ биш)
const paintedTex = (bg = '#a8322a') =>
  canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e2b04a';
    g.lineWidth = 6;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.lineWidth = 3;
    g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#e2b04a';
    for (const [x, y] of [[w / 2, h / 2]]) {
      g.beginPath();
      g.arc(x, y, 22, 0, 7);
      g.fill();
      g.fillStyle = bg;
      g.beginPath();
      g.arc(x, y, 13, 0, 7);
      g.fill();
    }
    g.fillStyle = '#2f5d8a';
    for (const x of [48, w - 48]) {
      g.beginPath();
      g.moveTo(x, h / 2 - 18);
      g.lineTo(x + 16, h / 2);
      g.lineTo(x, h / 2 + 18);
      g.lineTo(x - 16, h / 2);
      g.fill();
    }
  });
// Шалан дээрх эсгий хивс: хүрээтэй
const rugTex = () =>
  canvasTex(256, 256, (g, w) => {
    g.fillStyle = '#8c2f2a';
    g.fillRect(0, 0, w, w);
    g.fillStyle = '#e8dcc0';
    g.beginPath();
    g.arc(w / 2, w / 2, w * 0.42, 0, 7);
    g.fill();
    g.fillStyle = '#2f4f74';
    g.beginPath();
    g.arc(w / 2, w / 2, w * 0.36, 0, 7);
    g.fill();
    g.strokeStyle = '#e2b04a';
    g.lineWidth = 5;
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      g.beginPath();
      g.arc(w / 2 + Math.cos(a) * w * 0.2, w / 2 + Math.sin(a) * w * 0.2, w * 0.08, 0, 7);
      g.stroke();
    }
  });
// Нарны туяа: дээрээс доош бүдгэрэх gradient (нэмэлт холилт)
const shaftTex = () =>
  canvasTex(4, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,240,210,0.9)');
    grd.addColorStop(0.7, 'rgba(255,235,200,0.35)');
    grd.addColorStop(1, 'rgba(255,230,190,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  });
const spotTex = () =>
  canvasTex(64, 64, (g, w) => {
    const grd = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    grd.addColorStop(0, 'rgba(255,240,210,1)');
    grd.addColorStop(0.6, 'rgba(255,235,200,.5)');
    grd.addColorStop(1, 'rgba(255,230,190,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
  });

const mergedMesh = (P, rough = 0.85) => {
  const m = new THREE.Mesh(mergeGeometries(P), VC(rough));
  m.castShadow = m.receiveShadow = true;
  return m;
};
const texMesh = (geo, map, opts = {}) => new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: 0.8, ...opts }));

/** Гэрийн дотор: { scene, items, update(dt, t), setEnv(env, sunDir, skyColor), stove } */
export function buildInterior() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#1a120c');
  const items = [];
  const add = (o, title, text) => {
    if (title) {
      info(o, title, text);
      items.push(o);
    }
    scene.add(o);
    return o;
  };

  // ---------- Шал, хана, дээвэр ----------
  const floor = texMesh(
    new THREE.CircleGeometry(R, 48),
    canvasTex(
      256,
      256,
      (g, w) => {
        g.fillStyle = '#7b5a3c';
        g.fillRect(0, 0, w, w);
        g.strokeStyle = 'rgba(40,25,12,.35)';
        g.lineWidth = 2;
        for (let y = 0; y < w; y += 21) {
          g.beginPath();
          g.moveTo(0, y);
          g.lineTo(w, y);
          g.stroke();
        }
      },
      [3, 3],
    ),
    { roughness: 0.9 },
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const rug = texMesh(new THREE.CircleGeometry(1.25, 40), rugTex(), { roughness: 1 });
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.012, -1.25);
  add(rug, 'ger.rug', 'ger.feltRugsAndShirdegSpread');

  const wallMat = new THREE.MeshStandardMaterial({ map: latticeTex(), roughness: 0.95, side: THREE.BackSide });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, WALL, 64, 1, true), wallMat);
  wall.position.y = WALL / 2;
  add(wall, 'ger.khana', 'ger.aFoldingWoodenLatticeWall');
  // Дээвэр: эсгий (дотор тал) + унь (тооноос хана руу)
  const roofPts = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    roofPts.push(new THREE.Vector2(R + (TR - R) * u, WALL + (TOP - WALL) * Math.pow(u, 0.9) + 0.06));
  }
  const roof = new THREE.Mesh(
    new THREE.LatheGeometry(roofPts, 64),
    new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 1, side: THREE.DoubleSide }),
  );
  scene.add(roof);
  const U = [];
  for (let k = 0; k < 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const p0 = new THREE.Vector3(Math.cos(a) * R * 0.99, WALL, Math.sin(a) * R * 0.99),
      p1 = new THREE.Vector3(Math.cos(a) * TR, TOP, Math.sin(a) * TR);
    const len = p0.distanceTo(p1);
    const geo = new THREE.CylinderGeometry(0.022, 0.03, len, 6);
    geo.translate(0, len / 2, 0);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize());
    U.push(
      part(geo, k % 2 ? '#c0622d' : '#b95a28', {
        pos: [p0.x, p0.y, p0.z],
        rot: new THREE.Euler().setFromQuaternion(q).toArray().slice(0, 3),
      }),
    );
  }
  const uni = add(mergedMesh(U, 0.7), 'ger.uni', 'ger.longPolesLinkingTheWalls');
  void uni;
  // Тооно: цагираг + хэл (загалмай), нээлхий нь тэнгэр
  const T = [];
  T.push(part(new THREE.TorusGeometry(TR, 0.07, 10, 40), '#b3572a', { pos: [0, TOP, 0], rot: [Math.PI / 2, 0, 0] }));
  for (const r of [0, Math.PI / 2])
    T.push(part(new THREE.BoxGeometry(TR * 2, 0.05, 0.06), '#a24e26', { pos: [0, TOP + 0.03, 0], rot: [0, r, 0] }));
  add(mergedMesh(T, 0.6), 'ger.toono', 'ger.theRoundOpeningAtThe');
  const skyDisc = new THREE.Mesh(
    new THREE.CircleGeometry(TR * 0.98, 32),
    new THREE.MeshBasicMaterial({ color: '#9ec0e0', toneMapped: false }),
  );
  skyDisc.rotation.x = Math.PI / 2;
  skyDisc.position.y = TOP + 0.08;
  scene.add(skyDisc);

  // ---------- Хоёр багана (зуухны ард) ----------
  const B = [];
  for (const x of [-0.34, 0.34]) {
    B.push(part(new THREE.CylinderGeometry(0.065, 0.075, TOP, 10), '#c4602c', { pos: [x, TOP / 2, -0.62] }));
    for (const y of [0.35, 1.4, 2.4]) B.push(part(new THREE.CylinderGeometry(0.08, 0.08, 0.1, 10), '#2f5d8a', { pos: [x, y, -0.62] }));
  }
  add(mergedMesh(B, 0.6), 'ui.pillars', 'ger.theTwoPillarsThatHold');

  // ---------- Зуух (голд) ба яндан ----------
  const S = [];
  S.push(part(new THREE.BoxGeometry(0.62, 0.42, 0.78), '#2b2825', { pos: [0, 0.38, 0] }));
  S.push(part(new THREE.BoxGeometry(0.66, 0.04, 0.82), '#3a3632', { pos: [0, 0.6, 0] }));
  for (const [x, z] of [
    [-0.27, -0.35],
    [0.27, -0.35],
    [-0.27, 0.35],
    [0.27, 0.35],
  ])
    S.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.17, 6), '#1c1a18', { pos: [x, 0.085, z] }));
  S.push(
    part(new THREE.CylinderGeometry(0.075, 0.075, TOP - 0.62 + 0.3, 12), '#3d3935', { pos: [0, 0.62 + (TOP - 0.62 + 0.3) / 2, -0.25] }),
  );
  S.push(part(new THREE.SphereGeometry(0.12, 16, 10), '#5b5f62', { pos: [0.14, 0.7, 0.18], scale: [1, 0.75, 1] })); // данх
  S.push(part(new THREE.CylinderGeometry(0.02, 0.03, 0.12, 8), '#5b5f62', { pos: [0.27, 0.74, 0.18], rot: [0, 0, -0.9] }));
  const stove = add(mergedMesh(S, 0.55), 'ui.stove', 'ger.theStoveStandsInThe');
  const fireWin = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.16), new THREE.MeshBasicMaterial({ color: '#ff8a3a', toneMapped: false }));
  fireWin.position.set(0, 0.36, 0.392);
  scene.add(fireWin);

  // ---------- Хоймор (хойд): будсан авдар ----------
  const chestTex = paintedTex();
  for (const x of [-0.62, 0.62]) {
    const c = texMesh(new THREE.BoxGeometry(1.15, 0.72, 0.55), chestTex, { roughness: 0.6 });
    c.position.set(x, 0.36, -R + 0.42);
    c.castShadow = c.receiveShadow = true;
    add(c, 'ui.khoimor', 'ger.theMostHonouredPlaceOpposite');
  }
  // Ор: хана даган, баруун ба зүүн талд
  const bedTex = paintedTex('#b5432e');
  const bed = (side) => {
    const g = new THREE.Group();
    const frame = texMesh(new THREE.BoxGeometry(0.85, 0.45, 1.85), bedTex, { roughness: 0.6 });
    frame.position.y = 0.225;
    g.add(frame);
    const cloth = new THREE.Mesh(
      roughen(part(new THREE.BoxGeometry(0.82, 0.12, 1.8, 4, 1, 6), side < 0 ? '#2f5d8a' : '#6a3d6e'), 0.012, 5, 2),
      VC(0.95),
    );
    cloth.position.y = 0.5;
    g.add(cloth);
    g.position.set(side * (R - 0.62), 0, -0.55);
    g.rotation.y = side * 0.12;
    return g;
  };
  add(bed(-1), 'ui.westSide', 'ger.theMensSideTheSaddle');
  add(bed(1), 'ui.eastSide', 'ger.theWomensSideBowlsPots');
  // Баруун тал (хаалганы дэргэд): эмээл тавиур дээр, хөхүүр
  {
    const E = [];
    E.push(part(new THREE.BoxGeometry(0.7, 0.05, 0.36), '#5a3a22', { pos: [0, 0.55, 0] }));
    for (const x of [-0.3, 0.3])
      for (const z of [-0.14, 0.14]) E.push(part(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), '#5a3a22', { pos: [x, 0.275, z] }));
    E.push(
      part(new THREE.SphereGeometry(0.3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#6b3d22', {
        pos: [0, 0.57, 0],
        scale: [1.25, 0.5, 0.75],
      }),
    );
    E.push(part(new THREE.TorusGeometry(0.14, 0.03, 8, 16, Math.PI), '#9a6a3a', { pos: [0.3, 0.68, 0], rot: [0, Math.PI / 2, 0] }));
    E.push(part(new THREE.TorusGeometry(0.14, 0.03, 8, 16, Math.PI), '#9a6a3a', { pos: [-0.3, 0.66, 0], rot: [0, Math.PI / 2, 0] }));
    const saddle = mergedMesh(E, 0.55);
    saddle.position.set(-1.9, 0, 1.95);
    saddle.rotation.y = 0.9;
    add(saddle, 'ger.saddle', 'ger.theSaddleAndBridleAre');
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const u = k / 10;
      pts.push(new THREE.Vector2(0.06 + 0.3 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.8, u * 0.95));
    }
    const K = [roughen(part(new THREE.LatheGeometry(pts, 16), '#4a3122'), 0.015, 7, 5)];
    K.push(part(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 6), '#8a6a44', { pos: [0, 0.95, 0], rot: [0, 0, 0.12] }));
    const kh = mergedMesh(K, 0.7);
    kh.position.set(-2.45, 0, 1.0);
    add(kh, 'ger.khokhuur', 'ger.aLeatherBagForFermenting');
  }
  // Зүүн тал (хаалганы дэргэд): тавиур (шүүгээ), усны сав
  {
    const cup = texMesh(new THREE.BoxGeometry(0.5, 1.05, 0.9), paintedTex('#2f5d8a'), { roughness: 0.6 });
    cup.position.set(2.35, 0.525, 1.2);
    cup.rotation.y = -0.45;
    add(cup, 'ger.cupboard', 'ger.bowlsDishesAndFoodAre');
    const W = [
      part(new THREE.CylinderGeometry(0.22, 0.2, 0.55, 16), '#6e7a80', { pos: [0, 0.275, 0] }),
      part(new THREE.CylinderGeometry(0.23, 0.23, 0.03, 16), '#565f64', { pos: [0, 0.56, 0] }),
    ];
    const water = mergedMesh(W, 0.35);
    water.position.set(1.65, 0, 2.3);
    add(water, 'ger.waterContainer', 'ger.waterAndFuelAreKept');
  }
  // ---------- Хаалга (урд, +z) ба босго ----------
  const door = texMesh(new THREE.PlaneGeometry(0.95, 1.45), paintedTex('#c0622d'), { roughness: 0.6, side: THREE.DoubleSide });
  door.position.set(0, 0.78, R - 0.02);
  door.rotation.y = Math.PI;
  add(door, 'ger.door', 'ger.theGerDoorFacesSouth');
  const sill = new THREE.Mesh(part(new THREE.BoxGeometry(1.1, 0.1, 0.14), '#5a3a22'), VC(0.6));
  sill.position.set(0, 0.05, R - 0.08);
  add(sill, 'ui.threshold', 'ger.anOldCustomWhenEntering');

  // ---------- Гэрэл ----------
  const hemi = new THREE.HemisphereLight('#ffe9cc', '#3a2618', 0.6);
  scene.add(hemi);
  const fire = new THREE.PointLight('#ff9a4a', 2.2, 7, 1.6);
  fire.position.set(0, 0.55, 0.55);
  scene.add(fire);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
  sun.position.set(0, TOP + 4, 0);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  // Тооноор тусах туяа (нэмэлт холилт) ба шалан дээрх гэрлийн толбо
  const shaftMat = new THREE.MeshBasicMaterial({
    map: shaftTex(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    opacity: 0.4,
    toneMapped: false,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(TR * 0.8, TR * 0.95, 1, 24, 1, true), shaftMat);
  scene.add(shaft);
  const spot = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: spotTex(),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.6,
      toneMapped: false,
    }),
  );
  spot.rotation.x = -Math.PI / 2;
  scene.add(spot);

  patchMaterials(scene); // бодит эсгий/мод текстур (matkit) — цасыг scene3d дотор унтраана
  const up = new THREE.Vector3(0, 1, 0);
  let dayK = 1;
  return {
    scene,
    items,
    stove,
    /** Нарны чиглэл (гадагш), тэнгэрийн өнгө, өдрийн хэмжээ 0–1 */
    setEnv(sunDir, skyColor, day) {
      dayK = day;
      skyDisc.material.color.copy(skyColor);
      sun.intensity = 2.4 * day;
      hemi.intensity = 0.25 + 0.45 * day;
      // Туяа: тооноос нарны эсрэг чиглэлд шал хүртэл
      const d = sunDir.clone().normalize();
      const visible = day > 0.05 && d.y > 0.12;
      shaft.visible = spot.visible = visible;
      if (!visible) return;
      const top = new THREE.Vector3(0, TOP, 0);
      const hit = top.clone().addScaledVector(d, -TOP / d.y);
      if (hit.length() > R * 0.85) hit.setLength(R * 0.85); // хананд тусвал шалны ирмэгт
      const len = top.distanceTo(hit);
      shaft.scale.set(1, len, 1);
      shaft.position.copy(top).add(hit).multiplyScalar(0.5);
      shaft.quaternion.setFromUnitVectors(up, top.clone().sub(hit).normalize());
      spot.position.set(hit.x, 0.02, hit.z);
      const stretch = 1 / Math.max(0.35, d.y);
      spot.scale.set(TR * 2.1 * Math.min(2.4, stretch), TR * 2.1, 1);
      spot.rotation.z = Math.atan2(d.x, d.z);
      sun.position
        .copy(d)
        .multiplyScalar(6)
        .add(new THREE.Vector3(0, TOP, 0));
      sun.target.position.copy(hit);
    },
    update(dt, t) {
      fire.intensity = 1.8 + Math.sin(t * 13) * 0.18 + Math.sin(t * 7.3) * 0.22 + (1 - dayK) * 0.8;
      fireWin.material.color.setHSL(0.07, 1, 0.5 + Math.sin(t * 11) * 0.06);
      shaftMat.opacity = 0.17 * dayK + Math.sin(t * 0.7) * 0.02;
    },
  };
}
