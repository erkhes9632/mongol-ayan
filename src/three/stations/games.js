// Өртөө 9. Тоглоом: шагайн дөрвөн тал, монгол шатар, оньсон тоглоом — нэг ширээн дээр.
import * as THREE from 'three';
import { tr, fmt } from '../../i18n.js';
import * as sfx from '../../audio.js';
import { nameTag } from '../sprites.js';
import { updaters } from '../effects.js';
import { G, M, animal, box, cone, cyl, info, mesh, shagai, sph, withDetail } from '../models/index.js';

const TOP = 0.86; // ширээний гадаргуу
const TILT = 0.75, // шагайн тавцангийн налуу (рад)
  DEPTH = 1.15;

// Тал бүр дээшээ харах эргэлт (models/objects.js — shagai)
const SIDES = [
  { n: 'act.horse2', rot: -Math.PI / 2, lift: 0.24 },
  { n: 'act.camel', rot: Math.PI / 2, lift: 0.27 },
  { n: 'act.sheep', rot: 0, lift: 0.19 },
  { n: 'act.goat', rot: Math.PI, lift: 0.22 },
];

function table(g) {
  g.add(box(6.6, 0.12, 2.3, M('#8a5a2e', { roughness: 0.5 }), 0, TOP - 0.06, 0));
  g.add(box(6.3, 0.16, 2.0, M('#5f3d20', { roughness: 0.55 }), 0, TOP - 0.2, 0));
  for (const x of [-3, 3]) for (const z of [-0.9, 0.9]) g.add(box(0.16, 0.6, 0.16, M('#5f3d20', { roughness: 0.55 }), x, 0.4, z));
}

/** Дөрвөн шагай: эхлээд талуудаа харуулж зогсоно, дарахад шидэгдэнэ */
function tossing(ui) {
  const grp = new THREE.Group();
  // Налуу тавцан: дээшээ буусан тал нь үзэгч рүү харна
  const wedge = new THREE.Shape([
    new THREE.Vector2(0, 0),
    new THREE.Vector2(DEPTH * Math.cos(TILT), 0),
    new THREE.Vector2(0, DEPTH * Math.sin(TILT)),
  ]);
  const stand = mesh(
    new THREE.ExtrudeGeometry(wedge, { depth: 3.1, bevelEnabled: false }),
    M('#5f3d20', { roughness: 0.55 }),
    1.55,
    0,
    -0.5,
  );
  stand.rotation.y = -Math.PI / 2;
  grp.add(stand);
  const tray = new THREE.Group();
  tray.position.set(0, (DEPTH * Math.sin(TILT)) / 2, -0.5 + (DEPTH * Math.cos(TILT)) / 2);
  tray.rotation.x = TILT;
  tray.add(box(3.1, 0.03, DEPTH, M('#24507a', { roughness: 1 }), 0, 0.015, 0));
  grp.add(tray);
  const pieces = SIDES.map((_, i) => {
    const s = shagai();
    s.userData.dynamic = true;
    s.position.x = (i - 1.5) * 0.76;
    s.position.z = 0.12;
    tray.add(s);
    const tags = SIDES.map(({ n }) => {
      const t = nameTag(tr(n), 0.2);
      t.position.set(s.position.x, 0.34, -0.42);
      tray.add(t);
      return t;
    });
    return { s, tags };
  });
  let rolling = 0,
    result = [0, 1, 2, 3];
  const settle = () =>
    pieces.forEach(({ s, tags }, i) => {
      const side = SIDES[result[i]];
      s.position.y = side.lift;
      s.rotation.set(side.rot, 0, 0);
      tags.forEach((t, k) => (t.visible = k === result[i]));
    });
  settle();
  info(grp, 'act.tossTheShagai', '...', () => {
    if (rolling > 0) return;
    rolling = 1;
    result = pieces.map(() => {
      const r = Math.random();
      return r < 0.12 ? 0 : r < 0.25 ? 1 : r < 0.62 ? 2 : 3; // морь ховор!
    });
    pieces.forEach(({ tags }) => tags.forEach((t) => (t.visible = false)));
    sfx.playShagaiRoll();
  });
  updaters.push((dt) => {
    if (rolling <= 0) return;
    rolling -= dt;
    if (rolling > 0) {
      pieces.forEach(({ s }, i) => {
        s.position.y = 0.2 + Math.sin((1 - rolling) * Math.PI) * 1.2;
        s.rotation.x += dt * (12 + i * 3);
        s.rotation.z += dt * (8 + i * 2);
      });
      return;
    }
    settle();
    const horses = result.filter((r) => r === 0).length;
    let msg = result.map((r) => tr(SIDES[r].n)).join(' · ');
    if (horses === 4) {
      msg += tr('world.fourHorsesYouWin');
      sfx.playReward();
    } else if (result.every((r) => r === result[0])) {
      msg += tr('world.allTheSameAFine');
      sfx.playReward();
    } else msg += horses ? fmt('world.nHorsesLanded', { n: horses }) : tr('world.throwAgain');
    ui.toast('world.shagai', msg);
  });
  return grp;
}

/** Монгол шатар: хоёр талын бүх дүрс (тэрэг, морь, тэмээ, бэрс, ноён, хүү) */
function chess() {
  const S = 0.19; // нүдний тал
  const g = new THREE.Group();
  g.add(box(S * 8 + 0.16, 0.08, S * 8 + 0.16, M('#4a2c1c', { roughness: 0.5 }), 0, 0.04, 0));
  const at = (i) => (i - 3.5) * S;
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      const sq = mesh(new THREE.PlaneGeometry(S, S), M((i + j) % 2 ? '#e2cfa4' : '#7a5133', { roughness: 0.45 }), at(i), 0.082, at(j));
      sq.rotation.x = -Math.PI / 2;
      sq.castShadow = false;
      g.add(sq);
    }
  for (const [color, home, pawns, face] of [
    ['#e8d6ac', 7, 6, Math.PI / 2],
    ['#7a2f24', 0, 1, -Math.PI / 2],
  ]) {
    const mat = M(color, { roughness: 0.5 });
    const carve = (type, scale) => {
      const a = withDetail(0.35, () => animal(type));
      a.traverse((o) => o.isMesh && (o.material = mat));
      a.scale.setScalar(scale);
      a.rotation.y = face;
      return a;
    };
    const cart = () => {
      const c = new THREE.Group();
      c.add(box(0.11, 0.035, 0.08, mat, 0, 0.075, 0), box(0.09, 0.05, 0.06, mat, 0, 0.11, 0));
      for (const s of [1, -1]) {
        const w = cyl(0.05, 0.05, 0.016, mat, 0, 0.05, s * 0.05, 12);
        w.rotation.x = Math.PI / 2;
        c.add(w);
      }
      return c;
    };
    // Ноён: сэнтийд суусан хүн
    const noyon = () => {
      const c = new THREE.Group();
      c.add(box(0.12, 0.05, 0.12, mat, 0, 0.025, 0), cone(0.055, 0.15, mat, 0, 0.12, 0, 10));
      c.add(sph(0.032, mat, 0, 0.2, 0, 10), cone(0.034, 0.055, mat, 0, 0.245, 0, 10));
      return c;
    };
    const row = [
      cart,
      () => carve('horse', 0.1),
      () => carve('camel', 0.085),
      () => carve('dog', 0.2),
      noyon,
      () => carve('camel', 0.085),
      () => carve('horse', 0.1),
      cart,
    ];
    row.forEach((make, i) => {
      const p = make();
      p.position.set(at(i), 0.085, at(home));
      g.add(p);
      const child = new THREE.Group();
      child.add(cyl(0.022, 0.036, 0.075, mat, 0, 0.038, 0, 10), sph(0.022, mat, 0, 0.09, 0, 8));
      child.position.set(at(i), 0.085, at(pawns));
      g.add(child);
    });
  }
  return g;
}

/** Оньс: гурван тэнхлэгийн дагуу зөрж орсон зургаан мод */
function puzzle() {
  const g = new THREE.Group();
  const L = 0.86,
    W = 0.17;
  const woods = [M('#b98a52', { roughness: 0.5 }), M('#94612f', { roughness: 0.5 }), M('#d3aa6e', { roughness: 0.5 })];
  for (const s of [1, -1]) {
    const o = (s * W) / 2;
    g.add(box(L, W * 2, W, woods[0], 0, 0, o));
    g.add(box(W, L, W * 2, woods[1], o, 0, 0));
    g.add(box(W * 2, W, L, woods[2], 0, o, 0));
  }
  return g;
}

export function build(g, ui) {
  table(g);
  const grp = tossing(ui);
  grp.position.set(0.25, TOP, 0.15);
  g.add(grp);

  const board = chess();
  board.position.set(-2.3, TOP, 0.05);
  board.rotation.y = 0.12;
  info(board, 'world.mongolianChess', 'world.mongolianChessText');
  g.add(board);

  const onis = new THREE.Group();
  const cross = puzzle();
  cross.position.y = 0.52;
  cross.rotation.set(0.35, 0.6, 0.2);
  onis.add(cross, cyl(0.3, 0.36, 0.1, M('#4a2c1c', { roughness: 0.5 }), 0, 0.05, 0, 24));
  onis.add(mesh(G.cyl(0.05, 0.08, 0.16, 12), M('#4a2c1c', { roughness: 0.5 }), 0, 0.16, 0));
  onis.position.set(2.6, TOP, 0);
  info(onis, 'world.puzzleToy', 'world.puzzleToyText', () => {
    onis.userData.spin = 1;
  });
  updaters.push((dt) => {
    if (onis.userData.spin > 0) {
      onis.userData.spin -= dt;
      onis.rotation.y += dt * 5;
    }
  });
  g.add(onis);
}
