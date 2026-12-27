// Өртөө 2. Хөгжим: морин хуур, хэнгэрэг, ятга, хөөмийч, бүжигчин.
import * as THREE from 'three';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { drum, info, morinKhuur, person, yatga } from '../models/index.js';

// Эвэр угалз: голоосоо хоёр тийш салаалж, хуцны эвэр шиг гадагш мушгирсан хос угалз (нэг нэгж)
function hornScroll(x, s) {
  const spiral = (dir) => {
    // Иш дээш гарч, гадагшаа (dir) муруйгаад дотогшоо мушгирна
    x.moveTo(0, 0);
    x.bezierCurveTo(0, -0.35 * s, dir * 0.15 * s, -0.55 * s, dir * 0.38 * s, -0.55 * s);
    const cx = dir * 0.38 * s,
      cy = -0.32 * s;
    for (let k = 0; k <= 40; k++) {
      const t = k / 40,
        a = -Math.PI / 2 + dir * t * Math.PI * 2.1,
        r = 0.23 * s * (1 - t * 0.78);
      x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  x.beginPath();
  spiral(1);
  spiral(-1);
  x.stroke();
}

// Ширдэг: эсгийн хивс, хүрээ нь эвэр угалз хээтэй шидмэс оёдол
function shirdeg(w, d) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * d) / w);
  const x = c.getContext('2d');
  const W = c.width,
    H = c.height;
  x.fillStyle = '#d9cfba';
  x.fillRect(0, 0, W, H);
  // Хүрээний бараан тууз, дотор нь цайвар эвэр угалз
  const B = 74;
  x.fillStyle = '#5a3b2a';
  x.fillRect(16, 16, W - 32, B);
  x.fillRect(16, H - 16 - B, W - 32, B);
  x.fillRect(16, 16, B, H - 32);
  x.fillRect(W - 16 - B, 16, B, H - 32);
  x.strokeStyle = '#d9cfba';
  x.lineWidth = 5;
  x.lineCap = 'round';
  x.lineJoin = 'round';
  const S = 44,
    step = 70;
  const row = (len) => {
    for (let p = step / 2; p < len; p += step) {
      x.save();
      x.translate(p, 0);
      hornScroll(x, S);
      x.restore();
    }
  };
  // Дээд, доод (угалз дотогшоо харна), хажуу
  const o = 16 + B / 2 + 12; // угалзын суурь туузны голоос 12px дотогш
  x.save();
  x.translate(16 + B, o);
  row(W - 32 - 2 * B);
  x.restore();
  x.save();
  x.translate(16 + B, H - o);
  x.scale(1, -1);
  row(W - 32 - 2 * B);
  x.restore();
  x.save();
  x.translate(o, H - 16 - B);
  x.rotate(-Math.PI / 2);
  row(H - 32 - 2 * B);
  x.restore();
  x.save();
  x.translate(W - o, H - 16 - B);
  x.rotate(-Math.PI / 2);
  x.scale(1, -1);
  row(H - 32 - 2 * B);
  x.restore();
  // Булан бүрт дугуй оёдол
  for (const [px, py] of [
    [16 + B / 2, 16 + B / 2],
    [W - 16 - B / 2, 16 + B / 2],
    [16 + B / 2, H - 16 - B / 2],
    [W - 16 - B / 2, H - 16 - B / 2],
  ]) {
    x.beginPath();
    x.arc(px, py, 16, 0, Math.PI * 2);
    x.stroke();
  }
  // Шидмэс оёдол (тасархай шугам)
  x.strokeStyle = '#7a4a30';
  x.lineWidth = 3;
  x.setLineDash([10, 7]);
  x.strokeRect(16 + B + 14, 16 + B + 14, W - 2 * (16 + B + 14), H - 2 * (16 + B + 14));
  x.setLineDash([]);
  // Голд нэг том эвэр угалз
  x.strokeStyle = '#7a4a30';
  x.lineWidth = 7;
  x.save();
  x.translate(W / 2, H / 2 + 50);
  hornScroll(x, 150);
  x.restore();
  x.save();
  x.translate(W / 2, H / 2 - 50);
  x.scale(1, -1);
  hornScroll(x, 150);
  x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.98 }));
  m.receiveShadow = true;
  return m;
}

export function build(g) {
  const rug = shirdeg(6.4, 4.2);
  rug.position.set(0, 0.22, -0.6);
  g.add(rug);
  const k = morinKhuur();
  k.position.set(0.2, 0.24, -1.6);
  k.scale.setScalar(0.42);
  info(k, 'act.morinKhuur', 'world.morinKhuurText', () => {
    sfx.playMorinKhuur();
    k.userData.playUntil = performance.now() + 6500;
  });
  updaters.push((dt, t) => {
    k.rotation.z = (k.userData.playUntil || 0) > performance.now() ? Math.sin(t * 6) * 0.04 : 0;
  });
  g.add(k);

  const d = drum();
  d.position.set(-3.4, 0.95, 0.6);
  d.scale.setScalar(0.55);
  d.rotation.y = 0.6;
  info(d, 'world.khengereg', 'world.khengeregText', () => {
    sfx.playDrum(d.getWorldPosition(new THREE.Vector3()));
    d.userData.hit = 0.4;
  });
  updaters.push((dt) => {
    if (d.userData.hit > 0) {
      d.userData.hit -= dt;
      d.scale.setScalar(0.55 * (1 + Math.sin(d.userData.hit * 40) * 0.04 * (d.userData.hit > 0)));
    }
  });
  g.add(d);

  const y = yatga();
  y.position.set(3.2, 0.24, 0.8);
  y.scale.setScalar(0.6);
  y.rotation.y = -0.5;
  info(y, 'world.yatga', 'world.yatgaText', () => sfx.playYatga());
  g.add(y);

  // Хөөмийч, уртын дуучин
  const p = person({ deel: '#7a2a2e', hat: 'janjin', pose: 'hip' });
  p.position.set(1.4, 0.24, -1.1);
  p.rotation.y = -Math.PI / 2 + 0.35;
  info(p, 'world.khoomiiAndLongSong', 'world.khoomiiAndLongSongText', () =>
    sfx.play('khoomii', { at: p.getWorldPosition(new THREE.Vector3()), ref: 6 }),
  );
  g.add(p);
  const dancer = person({ deel: '#2a6a62', hat: 'bayad', pose: 'dance', height: 0.95, braids: 2 });
  dancer.position.set(-1.5, 0.24, -1.0);
  info(dancer, 'world.biyBiyelgee', 'world.biyBiyelgeeText');
  updaters.push((dt, t) => {
    dancer.rotation.y = -Math.PI / 2 + Math.sin(t * 2) * 0.6;
    dancer.position.y = 0.24 + Math.abs(Math.sin(t * 4)) * 0.05;
  });
  g.add(dancer);
}
