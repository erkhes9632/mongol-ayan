// Амьд орчин: бэлчээрлэж аажим нүүх сүрэг, алсаар давхих морьтон.
// Сүрэг нь InstancedMesh (зүйл бүр цөөн draw call) — утсанд хөнгөн.
import * as THREE from 'three';
import { animal, person, withDetail } from './models/index.js';
import { mergeRigid } from './merge.js';
import { rng } from '../noise.js';

/** Загварын (group) mesh бүрийг InstancedMesh болгоно. setMatrix(i, m) — бүх хэсгийн матрицыг нэг дор */
function instanced(template, count) {
  template.updateMatrixWorld(true);
  const parts = [];
  template.traverse((o) => {
    if (o.isMesh) parts.push({ mesh: o, local: o.matrixWorld.clone() });
  });
  const meshes = parts.map(({ mesh }) => {
    const m = new THREE.InstancedMesh(mesh.geometry, mesh.material, count);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false; // сүрэг хөдөлдөг тул bounding sphere-ийг шинэчлэхгүй
    return m;
  });
  const tmp = new THREE.Matrix4();
  return {
    meshes,
    setMatrix(i, mx) {
      parts.forEach((p, k) => meshes[k].setMatrixAt(i, tmp.multiplyMatrices(mx, p.local)));
    },
    commit() {
      meshes.forEach((m) => {
        m.instanceMatrix.needsUpdate = true;
      });
    },
  };
}

export function buildLife(scene, { land, stationPos, updaters, tierName }) {
  const group = new THREE.Group();
  group.name = 'life';
  scene.add(group);
  const R = rng(4242);
  const n = tierName === 'low' ? 7 : tierName === 'medium' ? 11 : 16;

  // ---------- Сүрэг (хонь, ямаа холимог) ----------
  const herds = [];
  withDetail(0.55, () => {
    for (const [i0, side] of [
      [2, -1],
      [7, 1],
    ]) {
      const kinds = ['sheep', 'goat'].map((k) => {
        const tpl = mergeRigid(animal(k));
        return instanced(tpl, n);
      });
      kinds.forEach((k) => k.meshes.forEach((m) => group.add(m)));
      const [sx, sz] = stationPos[i0];
      const members = [];
      for (let i = 0; i < n * 2; i++) {
        members.push({
          kind: i % 3 === 2 ? 1 : 0,
          slot: 0,
          ox: (R() - 0.5) * 22,
          oz: (R() - 0.5) * 14,
          yaw: R() * 6.28,
          ph: R() * 50,
          sp: 0.6 + R() * 0.5,
        });
      }
      const counts = [0, 0];
      members.forEach((m) => {
        m.slot = counts[m.kind]++;
      });
      members.splice(0, members.length, ...members.filter((m) => m.slot < n));
      herds.push({ kinds, members, cx: sx + side * 15, cz: sz - 55 - R() * 20, dir: R() * 6.28 });
    }
  });
  const mx = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    pos = new THREE.Vector3(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0);
  let frame = 0;
  updaters.push((dt, t) => {
    // Утсанд: сүргийг 2 кадр тутам (хөдөлгөөн маш удаан тул ялгаагүй)
    if ((frame = (frame + 1) % 2) === 1 && tierName !== 'high') return;
    for (const h of herds) {
      // Сүргийн төв аажим нүүнэ (~0.25 м/с), чиглэл нь зөөлөн эргэлдэнэ
      h.dir += Math.sin(t * 0.05 + h.cx) * 0.002;
      h.cx += Math.cos(h.dir) * 0.25 * dt * 2;
      h.cz += Math.sin(h.dir) * 0.25 * dt * 2;
      for (const m of h.members) {
        // Бэлчээрлэх: зогсож идээд, хааяа хэдэн алхам урагшилна
        const walk = Math.max(0, Math.sin(t * 0.21 * m.sp + m.ph)) ** 3;
        m.yaw += Math.sin(t * 0.13 + m.ph) * 0.004;
        m.ox += Math.cos(m.yaw) * walk * 0.35 * dt * 2;
        m.oz += Math.sin(m.yaw) * walk * 0.35 * dt * 2;
        // Сүргээс хол явбал буцна
        const d = Math.hypot(m.ox, m.oz);
        if (d > 16) {
          m.yaw = Math.atan2(-m.oz, -m.ox) + (R() - 0.5) * 0.6;
        }
        const x = h.cx + m.ox,
          z = h.cz + m.oz;
        pos.set(x, land.heightAt(x, z), z);
        q.setFromAxisAngle(up, -m.yaw);
        h.kinds[m.kind].setMatrix(m.slot, mx.compose(pos, q, one));
      }
      h.kinds.forEach((k) => k.commit());
    }
  });

  // ---------- Алсаар давхих морьтон ----------
  const rider = new THREE.Group();
  withDetail(0.6, () => {
    const horse = mergeRigid(animal('horse'));
    const man = mergeRigid(person({ deel: '#7a3a2e', hat: 'loovuuz', pose: 'ride' }));
    man.position.set(0.02, 1.17, 0);
    horse.add(man);
    rider.add(horse);
  });
  group.add(rider);
  const lineZ = -170;
  updaters.push((dt, t) => {
    // 6 м/с, ~220 секунд тутам дахин гарна; гүйдлийн хэмнэлээр дээш доош
    const L = 1500,
      u = ((t * 6) % L) / L,
      dirSign = Math.floor((t * 6) / L) % 2 ? -1 : 1;
    const x = (u - 0.5) * L * dirSign;
    const z = lineZ + Math.sin(u * 9) * 25;
    rider.position.set(x, land.heightAt(x, z) + Math.abs(Math.sin(t * 9)) * 0.12, z);
    rider.rotation.y = dirSign > 0 ? 0 : Math.PI;
    rider.rotation.z = Math.sin(t * 9) * 0.03;
  });

  return { group };
}
