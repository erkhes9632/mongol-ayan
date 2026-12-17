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

// Өртөөний дээгүүр хөвөх нэрийн шошго
export function labelSprite(n, title) {
  const H = 150;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `800 52px ${FONT}`;
  const tw = g.measureText(title).width;
  c.width = Math.ceil(tw + H + 60);
  c.height = H;
  g.font = `800 52px ${FONT}`;
  // Сүүдэр ба суурь
  g.fillStyle = 'rgba(20,54,95,.35)';
  roundRect(g, 6, 12, c.width - 10, H - 16, 60); g.fill();
  g.fillStyle = '#fffaf0';
  roundRect(g, 2, 4, c.width - 10, H - 18, 60); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#1f4e8c'; g.stroke();
  // Дугаар бүхий улаан дугуй
  g.fillStyle = '#c4272f';
  g.beginPath(); g.arc(66, H / 2 - 5, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 54px ${FONT}`;
  g.fillText(String(n), 66, H / 2 - 2);
  g.textAlign = 'left';
  g.fillStyle = '#2a2118';
  g.font = `800 52px ${FONT}`;
  g.fillText(title, 132, H / 2 - 2);
  const mat = new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, fog: false });
  const s = new THREE.Sprite(mat);
  s.userData.aspect = c.width / H;
  s.renderOrder = 10;
  return s;
}

// Нээлтийн алтан од
let starTex;
export function starSprite() {
  if (!starTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    grd.addColorStop(0, 'rgba(255,230,120,.9)');
    grd.addColorStop(1, 'rgba(255,200,60,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffd23f'; g.strokeStyle = '#a86b00'; g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 ? 14 : 44;
      const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
      g[i ? 'lineTo' : 'moveTo'](64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
    }
    g.closePath(); g.fill(); g.stroke();
    starTex = toTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false }));
  s.renderOrder = 9;
  return s;
}

// Энгийн бичигтэй шошго
export function textSprite(text, { bg = 'rgba(20,30,45,.85)', color = '#fff', size = 44 } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = `800 ${size}px ${FONT}`;
  const w = Math.ceil(g.measureText(text).width + 40);
  c.width = w; c.height = size + 30;
  g.font = `800 ${size}px ${FONT}`;
  g.fillStyle = bg;
  roundRect(g, 0, 0, w, c.height, c.height / 2); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, c.height / 2 + 2);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set((w / c.height) * 0.6, 0.6, 1);
  s.renderOrder = 11;
  return s;
}

// Алхан хээ (ээлжилсэн түлхүүр хээ)
export function meanderTexture(bg = '#1f4e8c', fg = '#f2b632', repeat = 16) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 64, 32);
  g.strokeStyle = fg; g.lineWidth = 3.5; g.lineCap = 'square';
  for (const ox of [0, 32]) {
    g.beginPath();
    g.moveTo(ox, 27); g.lineTo(ox + 32, 27);
    g.moveTo(ox + 23, 27); g.lineTo(ox + 23, 6); g.lineTo(ox + 6, 6); g.lineTo(ox + 6, 19); g.lineTo(ox + 15, 19); g.lineTo(ox + 15, 13);
    g.stroke();
  }
  const t = toTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, 1);
  return t;
}

// Нарны туяа
export function sunSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,240,1)');
  grd.addColorStop(0.18, 'rgba(255,246,200,1)');
  grd.addColorStop(0.4, 'rgba(255,225,150,.35)');
  grd.addColorStop(1, 'rgba(255,220,150,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: toTexture(c), transparent: true, depthWrite: false, fog: false }));
  return s;
}

// Зөөлөн үүл (3 хувилбар)
const cloudTex = [];
export function cloudSprite(v = 0) {
  if (!cloudTex[v]) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 112;
    const g = c.getContext('2d');
    let seed = v * 97 + 13;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    const blobs = [];
    for (let i = 0; i < 9; i++) blobs.push([40 + rnd() * 176, 52 + rnd() * 22, 22 + rnd() * 26]);
    // Доод талын сүүдэр, дараа нь цагаан
    for (const [pass, col, dy] of [[0, '205,218,232', 8], [1, '255,255,255', 0]]) {
      for (const [x, y, r] of blobs) {
        const grd = g.createRadialGradient(x, y + dy, r * 0.2, x, y + dy, r);
        grd.addColorStop(0, `rgba(${col},${pass ? 0.95 : 0.6})`);
        grd.addColorStop(0.6, `rgba(${col},${pass ? 0.75 : 0.35})`);
        grd.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grd;
        g.beginPath(); g.arc(x, y + dy, r, 0, Math.PI * 2); g.fill();
      }
    }
    cloudTex[v] = toTexture(c);
  }
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex[v], transparent: true, depthWrite: false, fog: false, opacity: 0.92 }));
}
