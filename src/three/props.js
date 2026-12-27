// Бодит CC0 загваруудыг тал нутагт тараана: чулуу (жижиг хайргаас том хад хүртэл), хээрийн ургамал.
// InstancedMesh — төрөл бүр 1 draw call. Тоо нь чанарын түвшнээс.
// Төгс биш: санамсаргүй эргэлт, хэмжээ, хазайлт, газарт хагас шигдсэн.
import * as THREE from 'three';
import { rng } from '../noise.js';

const COUNTS = { low: { rocks: 70, plants: 160 }, medium: { rocks: 150, plants: 480 }, high: { rocks: 260, plants: 1000 } };

export function buildProps(scene, { land, stationPos, tierName, models }) {
  const group = new THREE.Group();
  group.name = 'props';
  scene.add(group);
  if (!models) return { group, setSeason() {} };
  const C = COUNTS[tierName] || COUNTS.medium;
  const R = rng(777);
  const d = new THREE.Object3D();
  const near = (minR, maxR) => {
    const [sx, sz] = stationPos[Math.floor(R() * stationPos.length)];
    const a = R() * Math.PI * 2,
      r = minR + Math.sqrt(R()) * (maxR - minR);
    return [sx + Math.cos(a) * r, sz + Math.sin(a) * r];
  };

  // ---------- Чулуу ----------
  const rockParts = [...models.rock_07.parts, ...models.rock_09.parts];
  // Өнгөт текстур нь бараан, нил туяатай — алсаас хайрцаг шиг харагддаг тул саарал чулуу (гадаргуугийн хээ нь normalMap-аас)
  for (const { material } of rockParts) {
    material.map = null;
    material.color.set('#8b8478');
  }
  const rockLists = rockParts.map(() => []);
  for (let i = 0; i < C.rocks; i++) {
    // 60% өртөөнүүдийн ойр (харагдах газар), 40% тал даяар
    let x, z;
    if (R() < 0.6) [x, z] = near(9, 90);
    else {
      x = (R() - 0.5) * 1100;
      z = (R() - 0.5) * 700 - 20;
    }
    if (land.distToStation(x, z) < 8) continue;
    const big = R() < 0.12;
    const s = big ? 7 + R() * 8 : 1.5 + R() * 4.5;
    d.position.set(x, land.heightAt(x, z) - s * 0.05, z);
    d.rotation.set((R() - 0.5) * 0.5, R() * Math.PI * 2, (R() - 0.5) * 0.5);
    d.scale.set(s * (0.8 + R() * 0.4), s * (0.6 + R() * 0.5), s * (0.8 + R() * 0.4));
    d.updateMatrix();
    const kind = Math.floor(R() * rockParts.length);
    rockLists[big ? 0 : kind].push(d.matrix.clone()); // rock_09 хавтгай хайрцаг хэлбэртэй тул зөвхөн жижиг нь
  }
  // Орон зайн хэсгүүдэд (150 м) хуваана — харагдахгүй хэсэг frustum culling-ээр алгасагдана
  const chunked = (list) => {
    const cells = new Map(),
      v = new THREE.Vector3();
    for (const mx of list) {
      v.setFromMatrixPosition(mx);
      const key = `${Math.floor(v.x / 150)},${Math.floor(v.z / 150)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(mx);
    }
    return [...cells.values()];
  };
  rockParts.forEach((p, k) => {
    for (const cell of chunked(rockLists[k])) {
      const m = new THREE.InstancedMesh(p.geometry, p.material, cell.length);
      cell.forEach((mx, i) => m.setMatrixAt(i, mx));
      m.computeBoundingSphere();
      m.castShadow = m.receiveShadow = true;
      m.name = 'rocks';
      group.add(m);
    }
  });

  // ---------- Ургамал (бут, хогийн ургамал, багваахай) ----------
  const kinds = [
    { parts: models.shrub_03.parts, w: 0.35, s: [1.6, 2.6], seasons: ['spring', 'summer', 'autumn', 'winter'] },
    { parts: models.weed_plant_02.parts, w: 0.4, s: [1.2, 2.2], seasons: ['spring', 'summer', 'autumn'] },
    { parts: models.dandelion_01.parts, w: 0.25, s: [1.0, 1.5], seasons: ['spring', 'summer'] },
  ];
  const plantMeshes = [];
  for (const k of kinds) {
    const lists = k.parts.map(() => []);
    const n = Math.round(C.plants * k.w);
    for (let i = 0; i < n; i++) {
      // Бөөгнөрөл: хэдэн ширхэг нэг дор
      const [cx, cz] = near(6, 45);
      const cluster = 1 + Math.floor(R() * 4);
      for (let j = 0; j < cluster && i < n; j++, i++) {
        const x = cx + (R() - 0.5) * 2.5,
          z = cz + (R() - 0.5) * 2.5;
        if (land.distToStation(x, z) < 6.5 || land.splatAt(x, z)[3] > 0.5) continue;
        const s = k.s[0] + R() * (k.s[1] - k.s[0]);
        d.position.set(x, land.heightAt(x, z) - 0.02, z);
        d.rotation.set((R() - 0.5) * 0.15, R() * Math.PI * 2, (R() - 0.5) * 0.15);
        d.scale.set(s, s * (0.8 + R() * 0.4), s);
        d.updateMatrix();
        lists[Math.floor(R() * k.parts.length)].push(d.matrix.clone());
      }
    }
    k.parts.forEach((p, idx) => {
      if (!lists[idx].length) return;
      const m = new THREE.InstancedMesh(p.geometry, p.material, lists[idx].length);
      lists[idx].forEach((mx, i) => m.setMatrixAt(i, mx));
      m.computeBoundingSphere();
      m.receiveShadow = true;
      m.userData.seasons = k.seasons;
      m.name = 'plants';
      group.add(m);
      plantMeshes.push(m);
    });
  }

  return {
    group,
    /** Улиралд тохирох ургамал л харагдана (өвөл цэцэггүй) */
    setSeason(s) {
      plantMeshes.forEach((m) => (m.visible = m.userData.seasons.includes(s)));
    },
  };
}
