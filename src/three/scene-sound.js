// 3D дуу: сонсогч = камер, байрлалтай давталт (далбаа, гал), малын дуу, нисэлтийн төгсгөлийн алхам.
import * as THREE from 'three';
import * as sfx from '../audio.js';
import { STATION_POS } from '../geo.js';

/** state — { env, intro, inside } (уншихад одоогийн утга буцаадаг объект) */
export function createSceneSound({ scene, camera, world, seasonal, state }) {
  const V = () => new THREE.Vector3();
  const posOf = (o) => o.getWorldPosition(V());
  const items = world.stations.flatMap((g) => g.userData.items);
  const flagObj = items.find((o) => o.userData.info?.key === 'world.nationalFlag');
  const fire = seasonal.secrets.find((o) => o.userData.when === 'night');
  const [nx, nz] = STATION_POS[6];
  // { pos, name, vol, on() } — 70 м-ээс хол бол зогсооно (санах ой, CPU)
  const emitters = [
    flagObj && { pos: posOf(flagObj).add(new THREE.Vector3(0, 4, 0)), name: 'flag', vol: 0.5, on: () => true },
    { pos: new THREE.Vector3(nx, 4, nz), name: 'flag', vol: 0.45, on: () => seasonal.groups.summer.visible },
    fire && { pos: posOf(fire), name: 'fire', vol: 0.9, on: () => fire.visible },
  ].filter(Boolean);
  const animals = [];
  scene.traverse((o) => {
    if (o.userData.animalType && sfx.hasAnimalSound(o.userData.animalType)) animals.push(o);
  });
  const fwd = V(),
    up = V(),
    tmp = V();
  let acc = 0,
    idleIn = 5;
  let stepsArmed = false;
  return {
    flightStart() {
      stepsArmed = true;
    },
    update(dt, flying) {
      camera.getWorldDirection(fwd);
      up.copy(camera.up).applyQuaternion(camera.quaternion);
      sfx.setListener(camera.position, fwd, up);
      // Нисэлтийн төгсгөлд хэдэн алхам (өвс эсвэл цас)
      if (stepsArmed && flying && flying.t > 0.72) {
        stepsArmed = false;
        sfx.playSteps(state.env?.season === 'winter' || state.env?.weather === 'snow', 1.5);
      }
      acc += dt;
      if (acc < 0.5) return;
      const step = acc;
      acc = 0;
      sfx.ambience.near(camera.position.x, camera.position.z);
      for (const e of emitters) {
        const near = !state.intro && !state.inside && e.on() && camera.position.distanceTo(e.pos) < 70;
        if (near && !e.h) e.h = sfx.loopAt(e.name, e.pos, { vol: e.vol, ref: 4 });
        if (near) e.h.setVol(e.vol);
        else if (e.h) {
          e.h.stop();
          e.h = null;
        }
      }
      // Мал өөрөө үе үе дуугарна: камерт ойр (35 м), харагдаж буй нэг амьтан
      idleIn -= step;
      if (idleIn <= 0 && !state.intro && !flying && !state.inside) {
        idleIn = 7 + Math.random() * 9;
        const near = animals.filter((a) => {
          if (!a.visible || !a.parent?.visible) return false;
          a.getWorldPosition(tmp);
          return tmp.distanceTo(camera.position) < 35;
        });
        const a = near[Math.floor(Math.random() * near.length)];
        if (a) sfx.playAnimal(a.userData.animalType, a.getWorldPosition(V()), 0.55);
      }
    },
  };
}
