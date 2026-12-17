import * as THREE from 'three';

// Соёмбыг canvas дээр зурна (дээрээс доош: гал, нар, сар, гурвалжин,
// хэвтээ тэмдэг, арга билэг, хэвтээ тэмдэг, гурвалжин, хоёр босоо тулгуур).
export function drawSoyombo(ctx, x, y, s, color = '#f5c518') {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  const flame = (cx, base, h, w) => {
    ctx.beginPath();
    ctx.moveTo(cx - w, base);
    ctx.quadraticCurveTo(cx - w * 1.1, base - h * 0.55, cx, base - h);
    ctx.quadraticCurveTo(cx + w * 1.1, base - h * 0.55, cx + w, base);
    ctx.closePath();
    ctx.fill();
  };
  // Гал
  flame(128, 86, 66, 15);
  flame(105, 86, 42, 11);
  flame(151, 86, 42, 11);
  // Нар
  ctx.beginPath(); ctx.arc(128, 112, 21, 0, Math.PI * 2); ctx.fill();
  // Сар
  ctx.beginPath();
  ctx.arc(128, 138, 30, 0, Math.PI, false);
  ctx.arc(128, 129, 30, Math.PI, 0, true);
  ctx.closePath(); ctx.fill();
  // Дээд гурвалжин
  ctx.beginPath(); ctx.moveTo(78, 178); ctx.lineTo(178, 178); ctx.lineTo(128, 206); ctx.closePath(); ctx.fill();
  // Хэвтээ тэмдэг
  ctx.fillRect(78, 213, 100, 12);
  // Арга билэг (хоёр загас)
  const cx = 128, cy = 265, r = 32;
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, false);
  ctx.arc(cx, cy + r / 2, r / 2, Math.PI / 2, -Math.PI / 2, false);
  ctx.arc(cx, cy - r / 2, r / 2, Math.PI / 2, -Math.PI / 2, true);
  ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy + r / 2, 5, 0, Math.PI * 2); ctx.fill();
  // Доод хэвтээ тэмдэг
  ctx.fillRect(78, 305, 100, 12);
  // Доод гурвалжин
  ctx.beginPath(); ctx.moveTo(78, 324); ctx.lineTo(178, 324); ctx.lineTo(128, 352); ctx.closePath(); ctx.fill();
  // Босоо тулгуурууд
  ctx.fillRect(50, 178, 16, 174);
  ctx.fillRect(190, 178, 16, 174);
  ctx.restore();
}

export function soyomboTexture(color = '#f5c518') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  drawSoyombo(c.getContext('2d'), 0, 10, 1, color);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function flagTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#c4272f'; g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#015197'; g.fillRect(171, 0, 170, 256);
  drawSoyombo(g, 42, 20, 0.6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function soyomboSVG(color = '#f5c518') {
  // Гэрчилгээнд ашиглах жижиг зураг
  const c = document.createElement('canvas');
  c.width = 256; c.height = 384;
  drawSoyombo(c.getContext('2d'), 0, 10, 1, color);
  return c.toDataURL();
}
