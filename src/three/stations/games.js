// Өртөө 9. Тоглоом: шагай, шатар, оньсон тоглоом.
import * as THREE from 'three';
import { tr, fmt } from '../../i18n.js';
import * as sfx from '../../audio.js';
import { textSprite } from '../sprites.js';
import { updaters } from '../effects.js';
import { M, animal, box, info, shagai } from '../models/index.js';

export function build(g, ui) {
  g.add(box(6, 0.2, 4, M('#5e4330', { roughness: 0.5 }), 0, 1.1, 0));
  for (const [x, z] of [
    [-2.7, -1.7],
    [2.7, -1.7],
    [-2.7, 1.7],
    [2.7, 1.7],
  ])
    g.add(box(0.2, 1.0, 0.2, M('#4a3423', { roughness: 0.55 }), x, 0.5, z));
  g.add(box(3.2, 0.02, 2.2, M('#3a4a5e', { roughness: 1 }), 0.9, 1.22, 0));
  const SIDES = [
    { n: 'act.horse2', rot: [0, 0, 0] },
    { n: 'act.camel', rot: [Math.PI, 0, 0] },
    { n: 'act.sheep', rot: [Math.PI / 2, 0, 0] },
    { n: 'act.goat', rot: [-Math.PI / 2, 0, 0] },
  ];
  const pieces = [];
  const grp = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = shagai();
    s.userData.dynamic = true;
    s.position.set(-0.2 + i * 0.75, 1.45, 0);
    grp.add(s);
    pieces.push(s);
  }
  g.add(grp);
  const sideLabels = pieces.map(() =>
    SIDES.map((sd) => {
      const t = textSprite(tr(sd.n), { bg: 'rgba(14,24,36,.82)' });
      t.visible = false;
      grp.add(t);
      return t;
    }),
  );
  let rolling = 0,
    result = [];
  info(grp, 'act.tossTheShagai', '...', () => {
    if (rolling > 0) return;
    rolling = 1.0;
    result = pieces.map(() => {
      const r = Math.random();
      return r < 0.12 ? 0 : r < 0.25 ? 1 : r < 0.62 ? 2 : 3; // морь ховор!
    });
    sfx.playShagaiRoll();
  });
  grp.userData.info.dynamic = true;
  updaters.push((dt) => {
    if (rolling <= 0) return;
    rolling -= dt;
    pieces.forEach((p, i) => {
      if (rolling > 0) {
        p.position.y = 1.45 + Math.sin((1 - rolling) * Math.PI) * 1.4;
        p.rotation.x += dt * (12 + i * 3);
        p.rotation.z += dt * (8 + i * 2);
      } else {
        p.position.y = 1.45;
        p.rotation.set(...SIDES[result[i]].rot);
        p.rotation.y = (i - 1.5) * 0.4;
      }
    });
    sideLabels.forEach((arr, i) =>
      arr.forEach((t, k) => {
        t.visible = rolling <= 0 && result[i] === k;
        t.position.set(pieces[i].position.x, 2.2 + (i % 2) * 0.35, 0);
      }),
    );
    if (rolling <= 0) {
      const names = result.map((r) => tr(SIDES[r].n));
      const horses = result.filter((r) => r === 0).length;
      const allSame = result.every((r) => r === result[0]);
      let msg = names.join(' · ');
      if (horses === 4) {
        msg += tr('world.fourHorsesYouWin');
        sfx.playReward();
      } else if (allSame) {
        msg += tr('world.allTheSameAFine');
        sfx.playReward();
      } else msg += horses ? fmt('world.nHorsesLanded', { n: horses }) : tr('world.throwAgain');
      ui.toast('world.shagai', msg);
    }
  });
  // Монгол шатар
  const board = new THREE.Group();
  board.position.set(-4.8, 0, 3);
  board.add(box(2.4, 0.9, 2.4, M('#5a3e2a', { roughness: 0.5 }), 0, 0.45, 0));
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      board.add(
        box(0.28, 0.02, 0.28, M((i + j) % 2 ? '#d9c6a0' : '#6b4a30', { roughness: 0.4 }), -0.98 + i * 0.28, 0.91, -0.98 + j * 0.28),
      );
    }
  const pieceTypes = [
    ['camel', 0.2],
    ['horse', 0.24],
    ['dog', 0.4],
  ];
  pieceTypes.forEach(([t, s], i) => {
    const a = animal(t);
    a.scale.setScalar(s);
    a.position.set(-0.7 + i * 0.6, 0.92, 0.7);
    board.add(a);
  });
  info(board, 'world.mongolianChess', 'world.mongolianChessText');
  g.add(board);
  // Оньсон тоглоом
  const puzzle = new THREE.Group();
  puzzle.position.set(4.8, 0.2, 3);
  for (let i = 0; i < 6; i++) {
    const b = box(i % 2 ? 0.3 : 1.4, 0.3, i % 2 ? 1.4 : 0.3, M('#a8794a', { roughness: 0.55 }), 0, 0.8 + (i % 3) * 0.3, 0);
    b.rotation.y = (Math.floor(i / 2) * Math.PI) / 3;
    puzzle.add(b);
  }
  puzzle.add(box(0.6, 0.6, 0.6, M('#5a3e2a', { roughness: 0.6 }), 0, 0.3, 0));
  info(puzzle, 'world.puzzleToy', 'world.puzzleToyText', () => {
    puzzle.userData.spin = 1;
  });
  updaters.push((dt) => {
    if (puzzle.userData.spin > 0) {
      puzzle.userData.spin -= dt;
      puzzle.rotation.y += dt * 5;
    }
  });
  g.add(puzzle);
}
