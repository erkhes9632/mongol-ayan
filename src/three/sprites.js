// Зөөлөн цэг, гялбаа, текст зэрэг sprite текстурууд (3D).
import * as THREE from 'three';

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function toTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// Өртөөний дээгүүр хөвөх нэрийн шошго — даруу: бараан шил, нарийн алтан хүрээ, serif гарчиг
const DISPLAY = "'Yeseva One', Georgia, serif";
export function labelSprite(n, title) {
  const H = 132,
    PAD = 46;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `400 50px ${DISPLAY}`;
  const tw = g.measureText(title).width;
  const numW = 92;
  c.width = Math.ceil(PAD + numW + 34 + tw + PAD);
  c.height = H;
  const w = c.width;
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, 'rgba(14,24,36,.72)');
  grd.addColorStop(1, 'rgba(10,18,28,.82)');
  g.fillStyle = grd;
  roundRect(g, 3, 3, w - 6, H - 6, 14);
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(217,162,58,.75)';
  g.stroke();
  g.textBaseline = 'middle';
  g.fillStyle = '#d9a23a';
  g.font = `400 46px ${DISPLAY}`;
  g.fillText(String(n).padStart(2, '0'), PAD, H / 2 + 2);
  g.fillStyle = 'rgba(217,162,58,.55)';
  g.fillRect(PAD + numW, 34, 2, H - 68);
  g.fillStyle = '#f3ecdd';
  g.font = `400 50px ${DISPLAY}`;
  g.fillText(title, PAD + numW + 34, H / 2 + 3);
  const mat = new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const s = new THREE.Sprite(mat);
  s.userData.aspect = w / H;
  s.renderOrder = 10;
  return s;
}

// Нээлтийн тэмдэг: жижиг гялбаа (тоглоомын шар од биш) — алтлаг цэг + нарийн 4 туяа
let starTex;
/** Гялбааны хэмжээ (м) */
export const STAR = 0.42;
export function starSprite() {
  if (!starTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 40);
    grd.addColorStop(0, 'rgba(255,246,220,1)');
    grd.addColorStop(0.12, 'rgba(255,226,160,.85)');
    grd.addColorStop(0.4, 'rgba(230,180,90,.18)');
    grd.addColorStop(1, 'rgba(230,180,90,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'lighter';
    for (const [dx, dy, len] of [
      [1, 0, 60],
      [0, 1, 60],
      [0.707, 0.707, 22],
      [0.707, -0.707, 22],
    ]) {
      const lg = g.createLinearGradient(64 - dx * len, 64 - dy * len, 64 + dx * len, 64 + dy * len);
      lg.addColorStop(0, 'rgba(255,230,170,0)');
      lg.addColorStop(0.5, 'rgba(255,240,205,.9)');
      lg.addColorStop(1, 'rgba(255,230,170,0)');
      g.strokeStyle = lg;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(64 - dx * len, 64 - dy * len);
      g.lineTo(64 + dx * len, 64 + dy * len);
      g.stroke();
    }
    starTex = toTexture(c);
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: starTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
    }),
  );
  s.renderOrder = 9;
  return s;
}

// Утааны зөөлөн бөөм
let smokeTex;
export function smokeSprite() {
  if (!smokeTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    for (let i = 0; i < 6; i++) {
      const x = 32 + Math.cos(i * 1.7) * 7,
        y = 32 + Math.sin(i * 2.3) * 7,
        r = 18 + (i % 3) * 4;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, 'rgba(255,255,255,.35)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
    }
    smokeTex = toTexture(c);
  }
  return new THREE.Sprite(
    new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, color: '#d8d6d2', opacity: 0.5 }),
  );
}

// Энгийн бичигтэй шошго
export function textSprite(text, { bg = 'rgba(20,30,45,.85)', color = '#fff', size = 44 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `800 ${size}px ${FONT}`;
  const w = Math.ceil(g.measureText(text).width + 40);
  c.width = w;
  c.height = size + 30;
  g.font = `800 ${size}px ${FONT}`;
  g.fillStyle = bg;
  roundRect(g, 0, 0, w, c.height, c.height / 2);
  g.fill();
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, c.height / 2 + 2);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set((w / c.height) * 0.6, 0.6, 1);
  s.renderOrder = 11;
  return s;
}

/** Объектын нэрийн шошго: бараан шил, цайвар бичиг. h — ертөнцийн өндөр (м) */
export function nameTag(text, h = 0.24, { bg = 'rgba(12,22,34,.86)' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = `600 40px 'Onest Variable', ${FONT}`;
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width + 48);
  c.height = 72;
  g.font = font;
  g.fillStyle = bg;
  roundRect(g, 1, 1, c.width - 2, c.height - 2, 14);
  g.fill();
  g.fillStyle = '#f6efe0';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, toneMapped: false, fog: false }),
  );
  s.scale.set((c.width / c.height) * h, h, 1);
  s.renderOrder = 8;
  s.userData.tag = h; // scene3d.js: холоос ч уншигдахаар томруулна
  return s;
}

// Алхан хээ (ээлжилсэн түлхүүр хээ)
export function meanderTexture(bg = '#1f4e8c', fg = '#f2b632', repeat = 16) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, 64, 32);
  g.strokeStyle = fg;
  g.lineWidth = 3.5;
  g.lineCap = 'square';
  for (const ox of [0, 32]) {
    g.beginPath();
    g.moveTo(ox, 27);
    g.lineTo(ox + 32, 27);
    g.moveTo(ox + 23, 27);
    g.lineTo(ox + 23, 6);
    g.lineTo(ox + 6, 6);
    g.lineTo(ox + 6, 19);
    g.lineTo(ox + 15, 19);
    g.lineTo(ox + 15, 13);
    g.stroke();
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, 1);
  return t;
}
