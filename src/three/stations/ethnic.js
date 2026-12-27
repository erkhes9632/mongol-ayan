// Өртөө 8. Ястнууд: Монгол Улсын газрын зураг, бүс нутаг.
import * as THREE from 'three';
import { tr } from '../../i18n.js';
import { geoToLocal } from '../../geo.js';
import * as sfx from '../../audio.js';
import { nameTag } from '../sprites.js';
import { updaters } from '../effects.js';
import { M, MAP_TOP, box, cone, info, mongoliaMap, sph } from '../models/index.js';

const BASE = 0.8;
// [нэр, тайлбар, урт, өргөрөг, өнгө, шошго]. Байрлал нь тухайн ястны голлон амьдардаг нутгийн ойролцоо цэг.
const PINS = [
  ['act.khalkh', 'world.theLargestGroupTheyLive', 104, 47, '#b3352b'],
  ['act.peoplesOfWesternMongolia', 'world.dorvodBayadZakhchinTorguudOold', 92.6, 47.2, '#c98a2e', 'world.westernMongolia'],
  ['world.kazakh', 'world.ofTurkicOriginTheyLive', 89.5, 48.5, '#2f7d70'],
  ['world.tsaatanDarkhad', 'world.theyHerdReindeerInThe', 99.3, 51.1, '#6b4a94'],
  ['act.buryat', 'world.theyLiveInTheNorth', 109.6, 48.8, '#2f5fa0'],
  ['world.bargaUzemchin', 'world.theyLiveInDornodAnd', 115.6, 47.3, '#c0622e'],
  ['act.dariganga', 'world.theyLiveInTheSouth', 113.6, 45.7, '#8a2f4f'],
  ['world.khotgoid', 'world.theyLiveInKhovsgolAnd', 97.8, 49.1, '#3a8296'],
];

export function build(g) {
  g.add(box(17.6, 0.3, 9, M('#7d5530', { roughness: 0.6 }), 0, BASE - 0.15, 0));
  g.add(box(17.0, 0.55, 8.4, M('#573a20', { roughness: 0.65 }), 0, 0.3, 0));
  const map = mongoliaMap();
  map.position.y = BASE;
  info(map, 'world.mongolia', 'world.mongoliaText');
  g.add(map);
  const y0 = BASE + MAP_TOP;
  PINS.forEach(([name, text, lon, lat, color, short]) => {
    const [x, z] = geoToLocal(lon, lat);
    const p = new THREE.Group();
    const mat = M(color, { roughness: 0.35 });
    const tip = cone(0.13, 0.42, mat, 0, 0.21, 0, 16);
    tip.rotation.x = Math.PI;
    p.add(tip, sph(0.2, mat, 0, 0.5, 0, 16));
    const tag = nameTag(tr(short ?? name), 0.42);
    tag.position.y = 1.0;
    p.add(tag);
    p.position.set(x, y0, z);
    info(p, name, text, () => {
      p.userData.b = 0.6;
      sfx.playClick();
    });
    updaters.push((dt) => {
      if (!(p.userData.b > 0)) return;
      p.userData.b = Math.max(0, p.userData.b - dt);
      p.position.y = y0 + Math.abs(Math.sin(p.userData.b * 10.5)) * 0.35;
    });
    g.add(p);
  });
}
