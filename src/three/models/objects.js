// Жижиг эд зүйлс: хөгжим, идээ, шагай, газрын зураг.
import * as THREE from 'three';
import { MONGOLIA, geoToLocal } from '../../geo.js';
import { G, M, mesh, box, cyl, sph, cone } from './base.js';

// ---------- Хөгжмийн зэмсэг ----------
export function morinKhuur() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0.55, 0);
  shape.lineTo(0.42, 1.1);
  shape.lineTo(-0.42, 1.1);
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.175);
  g.add(mesh(bodyGeo, M('#6a3520', { roughness: 0.45 }), 0, 0.3, 0));
  g.add(box(0.6, 0.6, 0.02, M('#d8c49a', { roughness: 0.7 }), 0, 0.9, 0.23)); // арьсан нүүр
  g.add(box(0.14, 2.3, 0.14, M('#4a2212', { roughness: 0.45 }), 0, 2.5, 0));
  for (const s of [1, -1]) g.add(cyl(0.03, 0.03, 0.35, '#2e160a', s * 0.15, 3.2, 0, 8)).children.at(-1).rotation.z = Math.PI / 2;
  const head = new THREE.Group();
  head.position.set(0, 3.75, 0);
  head.add(box(0.22, 0.55, 0.22, M('#2e160a', { roughness: 0.5 }), 0, 0, 0));
  head.add(box(0.45, 0.22, 0.2, M('#2e160a', { roughness: 0.5 }), 0.18, 0.18, 0));
  head.add(cone(0.05, 0.15, '#2e160a', -0.05, 0.35, 0.06, 6), cone(0.05, 0.15, '#2e160a', -0.05, 0.35, -0.06, 6));
  g.add(head);
  for (const z of [-0.04, 0.04]) g.add(box(0.015, 3.0, 0.015, '#e8e2d2', z * 1.5, 2.0, 0.26));
  g.add(box(0.5, 0.08, 0.06, '#b89a5c', 0, 0.8, 0.3));
  return g;
}

export function drum() {
  const g = new THREE.Group();
  const d = cyl(0.9, 0.9, 0.3, M('#6f2f25', { roughness: 0.55 }), 0, 0, 0, 32);
  d.rotation.x = Math.PI / 2;
  g.add(d);
  const face = cyl(0.86, 0.86, 0.32, '#d6c6a0', 0, 0, 0, 32);
  face.rotation.x = Math.PI / 2;
  face.scale.set(1, 1.02, 1);
  g.add(face);
  g.add(box(0.1, 1.1, 0.1, '#4a3626', 0, -1.1, 0));
  return g;
}

export function yatga() {
  const g = new THREE.Group();
  g.add(box(3.0, 0.22, 0.5, M('#7a4a28', { roughness: 0.45 }), 0, 0.6, 0));
  for (let i = 0; i < 10; i++) {
    g.add(box(2.8, 0.01, 0.01, '#e7e0cc', 0, 0.73, -0.2 + i * 0.045));
    g.add(cone(0.03, 0.09, '#d9cfb3', -0.8 + i * 0.17, 0.75, -0.2 + i * 0.045, 6));
  }
  for (const x of [-1.2, 1.2]) g.add(box(0.12, 0.5, 0.4, '#4a3626', x, 0.25, 0));
  return g;
}

// ---------- Хоол ----------
export function bowl(color = '#e9e3d6', fill = null) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const a = ((i / 8) * Math.PI) / 2;
    pts.push(new THREE.Vector2(Math.sin(a) * 0.35 + 0.001, -Math.cos(a) * 0.25 + 0.25));
  }
  const g = new THREE.Group();
  g.add(mesh(G.lathe(pts, 24), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.25 })));
  const rim = mesh(G.torus(0.35, 0.018, 8, 40), M('#3e5578', { roughness: 0.3 }), 0, 0.245, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  if (fill) g.add(cyl(0.32, 0.32, 0.02, M(fill, { roughness: 0.15 }), 0, 0.2, 0, 24));
  return g;
}

export function buuz() {
  const pts = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.22, 0.02),
    new THREE.Vector2(0.24, 0.1),
    new THREE.Vector2(0.16, 0.22),
    new THREE.Vector2(0.05, 0.3),
    new THREE.Vector2(0.001, 0.32),
  ];
  return mesh(G.lathe(pts, 16), M('#e8dcc4', { roughness: 0.7 }));
}

// ---------- Шагай ----------
export function shagai() {
  const g = new THREE.Group();
  const bone = M('#e3d6b8', { roughness: 0.45 });
  const b = sph(0.3, bone, 0, 0, 0, 14);
  b.scale.set(1.3, 0.85, 0.95);
  g.add(b);
  g.add(sph(0.12, M('#d3c3a0', { roughness: 0.5 }), 0.2, 0.18, 0, 10), sph(0.12, M('#d3c3a0', { roughness: 0.5 }), -0.2, 0.18, 0, 10));
  return g;
}

// ---------- Монгол Улсын газрын зураг (ойролцоо хил) ----------

export function mongoliaMap() {
  const shape = new THREE.Shape();
  MONGOLIA.forEach(([lon, lat], i) => {
    const [x, z] = geoToLocal(lon, lat);
    if (i === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  });
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, M('#8a9064', { roughness: 0.9 }));
}
