// Өртөө 8. Ястнууд: Монгол Улсын газрын зураг, бүс нутаг.
import * as THREE from 'three';
import { geoToLocal } from '../../geo.js';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { M, box, cyl, info, mongoliaMap, sph } from '../models/index.js';

export function build(g) {
  g.add(box(18, 0.6, 9, M('#5a4330', { roughness: 0.55 }), 0, 0.5, 0));
  const map = mongoliaMap();
  map.position.y = 0.8;
  info(map, 'world.mongolia', 'world.mongoliaText');
  g.add(map);
  const pins = [
    ['act.khalkh', 'world.theLargestGroupTheyLive', 104, 47, '#9a3a30'],
    ['act.peoplesOfWesternMongolia', 'world.dorvodBayadZakhchinTorguudOold', 92, 48.6, '#b07a3e'],
    ['world.kazakh', 'world.ofTurkicOriginTheyLive', 89.3, 48.4, '#3f6e66'],
    ['world.tsaatanDarkhad', 'world.theyHerdReindeerInThe', 99.5, 50.8, '#5e4a72'],
    ['act.buryat', 'world.theyLiveInTheNorth', 108, 49.6, '#3e5a7e'],
    ['world.bargaUzemchin', 'world.theyLiveInDornodAnd', 115, 47.3, '#a8743a'],
    ['act.dariganga', 'world.theyLiveInTheSouth', 113.8, 45.3, '#7e3430'],
    ['world.khotgoid', 'world.theyLiveInKhovsgolAnd', 97.5, 49.2, '#4f7c86'],
  ];
  pins.forEach(([name, text, lon, lat, c], i) => {
    const [x, z] = geoToLocal(lon, lat);
    const p = new THREE.Group();
    p.add(cyl(0.04, 0.04, 1.4, M('#2b2826', { metalness: 0.6, roughness: 0.4 }), 0, 0.7, 0, 8));
    p.add(sph(0.3, M(c, { roughness: 0.35 }), 0, 1.5, 0, 16));
    p.position.set(x, 1.45, z);
    info(p, name, text, () => {
      p.userData.b = 0.6;
      sfx.playClick();
    });
    updaters.push((dt, t) => {
      p.position.y = 1.45 + Math.sin(t * 2 + i) * 0.12;
      if (p.userData.b > 0) {
        p.userData.b -= dt;
        p.scale.setScalar(1 + Math.sin(p.userData.b * 15) * 0.2);
      }
    });
    g.add(p);
  });
}
