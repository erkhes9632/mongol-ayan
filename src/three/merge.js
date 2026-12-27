// Хөдөлгөөнгүй хэсгүүдийг нэг geometry болгон нийлүүлж draw call-ыг багасгана.
//
// Хил (boundary) — дотор нь орж нийлүүлэхгүй, харин тусад нь өөрийн хүрээнд нийлүүлнэ:
//   • userData.info   — дарж болох объект (raycast-д эцэг нь хэрэгтэй)
//   • userData.dynamic — тусдаа хөдөлдөг хэсэг (хүзүү, далавч, шагай, бай…)
//   • userData.goto, Sprite — шошго, од
// Нэртэй mesh (жишээ нь 'deel' — өнгө нь солигддог) болон texture, тунгалаг,
// гэрэлтдэг материалтай mesh-ийг хэвээр нь үлдээнэ.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setKit } from './matkit.js';

const matCache = new Map();
/** Ойролцоо барзгаржилтыг нэгтгэнэ (0.25 алхам): нүдэнд ялгаагүй, draw call цөөн */
const rough = (m) => Math.round(m.roughness * 4) / 4;
function bakedMaterial(src) {
  const key = [rough(src), src.metalness, src.flatShading, src.side].join('|');
  if (!matCache.has(key)) {
    matCache.set(
      key,
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: rough(src),
        metalness: src.metalness,
        flatShading: src.flatShading,
        side: src.side,
      }),
    );
  }
  return matCache.get(key);
}

const isBoundary = (o) => o.isSprite || o.userData.info || o.userData.dynamic || o.userData.goto !== undefined;

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.name || o.children.length) return false;
  const m = o.material;
  return m && m.isMeshStandardMaterial && !m.map && !m.alphaMap && !m.transparent && m.emissive.getHex() === 0 && !o.userData.noMerge;
}

/** root-ийн хөдөлгөөнгүй үр садыг нийлүүлнэ. Хил бүрт өөрийгөө давтан дуудна. */
export function mergeRigid(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const buckets = new Map();
  const nested = [];

  const walk = (o) => {
    for (const c of [...o.children]) {
      if (isBoundary(c)) {
        if (!c.isSprite) nested.push(c);
        continue;
      }
      if (mergeable(c)) {
        const key = [rough(c.material), c.material.metalness, c.material.flatShading, c.material.side, c.castShadow, c.receiveShadow].join(
          '|',
        );
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(c);
      } else {
        walk(c);
      }
    }
  };
  walk(root);

  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', g.attributes.position);
      out.setAttribute('normal', g.attributes.normal);
      const n = g.attributes.position.count,
        col = new Float32Array(n * 3),
        c = m.material.color,
        own = m.material.vertexColors && g.attributes.color; // өөрийн vertex өнгөтэй загвар (бууз г.м.)
      for (let i = 0; i < n; i++) {
        col[i * 3] = c.r * (own ? own.getX(i) : 1);
        col[i * 3 + 1] = c.g * (own ? own.getY(i) : 1);
        col[i * 3 + 2] = c.b * (own ? own.getZ(i) : 1);
      }
      out.setAttribute('color', new THREE.BufferAttribute(col, 3));
      out.setAttribute(
        'aKit',
        g.attributes.aKit ||
          setKit(new THREE.BufferGeometry().setAttribute('position', g.attributes.position), c, own ? 'none' : undefined).attributes.aKit,
      );
      g.dispose();
      return out;
    });
    const merged = new THREE.Mesh(mergeGeometries(geos, false), bakedMaterial(list[0].material));
    geos.forEach((g) => g.dispose());
    merged.castShadow = list[0].castShadow;
    merged.receiveShadow = list[0].receiveShadow;
    for (const m of list) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    root.add(merged);
  }

  nested.forEach(mergeRigid);
  return root;
}
