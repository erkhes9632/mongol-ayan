// Өртөө 3. Гэр, урц, тэрэг, тэмээн жин, банхар.
import * as THREE from 'three';
import * as sfx from '../../audio.js';
import { M, animal, box, cart, ger, info, urts } from '../models/index.js';

export function build(g) {
  const gg = ger(1, { rolled: true });
  gg.position.set(-2.4, 0.2, -2.2);
  gg.rotation.y = 0.15;
  info(gg, 'ui.mongolianGer', 'world.mongolianGerText', () => sfx.playDoor(gg.getWorldPosition(new THREE.Vector3())));
  g.add(gg);
  const u = urts();
  u.position.set(4.5, 0.2, -3);
  info(u, 'world.urts', 'world.urtsText');
  g.add(u);
  const c = cart();
  c.position.set(2.0, 0.2, 4);
  c.rotation.y = -0.2;
  info(c, 'world.oxCart', 'world.oxCartText');
  g.add(c);
  const ox = animal('cow');
  ox.position.set(5.6, 0.2, 3.3);
  ox.rotation.y = -0.2;
  info(ox, 'world.cartOx', 'world.cartOxText', () => sfx.playAnimal('cow', ox.getWorldPosition(new THREE.Vector3())));
  g.add(ox);
  const cam = animal('camel');
  cam.position.set(-5.5, 0.2, 4);
  cam.rotation.y = 0.8;
  cam.add(box(0.7, 0.12, 0.9, M('#6e3a2e', { roughness: 0.95 }), -0.05, 1.72, 0));
  info(cam, 'world.camelCaravan', 'world.camelCaravanText', () => sfx.playAnimal('camel', cam.getWorldPosition(new THREE.Vector3())));
  g.add(cam);
  const dog = animal('dog');
  dog.position.set(0.3, 0.2, 2.2);
  dog.rotation.y = 1.2;
  info(dog, 'world.mongolianBankhar', 'world.mongolianBankharText', () => sfx.playAnimal('dog', dog.getWorldPosition(new THREE.Vector3())));
  g.add(dog);
}
