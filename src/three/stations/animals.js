// Өртөө 5. Таван хошуу мал, цаа буга, тахь.
import * as THREE from 'three';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { animal, info } from '../models/index.js';

export function build(g) {
  const list = [
    ['horse', 'world.horse', 'world.theMongolsClosestCompanionOne', -5, -2, 0.3],
    ['cow', 'world.cattle', 'world.yaksAndKhainagCountAs', -1.5, -4, 0.8],
    ['camel', 'act.camel', 'world.theTwoHumpedBactrianCamel', 3.5, -3.5, -0.4],
    ['sheep', 'act.sheep', 'world.givesWoolMeatAndMilk', -3, 2.5, 1.4],
    ['sheep', 'act.sheep', 'world.givesWoolMeatAndMilk', -1.8, 3.6, 2.0],
    ['goat', 'act.goat', 'world.worldFamousForItsCashmere', 0.5, 2, 2.6],
    ['deer', 'world.reindeer', 'world.theMainLivelihoodOfThe', 4.9, 0.9, -2.4],
    ['takhi', 'world.takhi', 'world.aRareWildHorseIt', 2.3, 2.9, 3.3],
  ];
  list.forEach(([type, name, text, x, z, ry], i) => {
    const a = animal(type);
    a.position.set(x, 0.2, z);
    a.rotation.y = ry;
    info(a, name, text, () => {
      a.userData.jump = 0.5;
      sfx.playAnimal(type, a.getWorldPosition(new THREE.Vector3()));
    });
    const neck = a.children.find((c) => c.isGroup);
    updaters.push((dt, t) => {
      if (a.userData.jump > 0) {
        a.userData.jump -= dt;
        a.position.y = 0.2 + Math.sin((0.5 - a.userData.jump) * Math.PI * 2) * 0.8;
      } else a.position.y = 0.2;
      if (neck) neck.rotation.x = Math.sin(t * 1.5 + i) * 0.08;
    });
    g.add(a);
  });
}
