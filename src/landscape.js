// Тал хээрийн SVG ландшафт — 2D тайз ба эхлэл дэлгэцэд ашиглана.

// Олон давхар зөөлөн уулс + үүл + агаарын гүн (SVG). Хол давхар нь цайвар, хөхөвтөр.
export function ridgePath(seed, base, amp, W = 1200, H = 800) {
  const pts = [];
  for (let x = -40; x <= W + 40; x += 40) {
    const a = x / W * Math.PI * 2;
    const y = base - amp * (0.5 + 0.3 * Math.sin(a * 1.3 + seed) + 0.15 * Math.sin(a * 3.1 + seed * 2) + 0.06 * Math.sin(a * 7.3 + seed * 3));
    pts.push([x, y]);
  }
  // Цэгүүдийг дундаж цэгээр дамжсан муруйгаар холбоно (зөөлөн оргил)
  let d = `M${pts[0][0]} ${H}L${pts[0][0]} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += `Q${pts[i][0]} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${last[0]} ${last[1].toFixed(1)}L${last[0]} ${H}Z`;
}
export function landscapeSVG() {
  const far = ridgePath(5.9, 470, 190);
  const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#soft)"><ellipse cx="0" cy="0" rx="70" ry="22"/><ellipse cx="-34" cy="-10" rx="36" ry="24"/><ellipse cx="22" cy="-18" rx="44" ry="30"/><ellipse cx="58" cy="-4" rx="30" ry="18"/></g>`;
  return `<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <filter id="soft" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <clipPath id="farClip"><path d="${far}"/></clipPath>
      <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6ecf5" stop-opacity="0"/><stop offset="1" stop-color="#d6ecf5" stop-opacity=".75"/></linearGradient>
      <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8c46a"/><stop offset=".35" stop-color="#9cc25e"/><stop offset="1" stop-color="#7fb04f"/></linearGradient>
    </defs>
    <g fill="#fff" opacity=".9">${cloud(200, 150, 1.1)}${cloud(620, 95, 0.8)}${cloud(980, 180, 1.25)}${cloud(1150, 70, 0.6)}</g>
    <path d="${far}" fill="#b4c4d8"/>
    <path d="${ridgePath(8.2, 352, 34, 1200, 0)}" fill="#f4f7fb" opacity=".85" clip-path="url(#farClip)"/>
    <rect y="330" width="1200" height="200" fill="url(#haze)"/>
    <path d="${ridgePath(2.7, 520, 150)}" fill="#97a9c3"/>
    <rect y="400" width="1200" height="160" fill="url(#haze)"/>
    <path d="${ridgePath(4.1, 570, 110)}" fill="#7f93b0"/>
    <rect y="470" width="1200" height="130" fill="url(#haze)" opacity=".7"/>
    <path d="${ridgePath(1.3, 610, 70)}" fill="#8fa572"/>
    <path d="${ridgePath(0.4, 640, 40)}" fill="url(#grass)"/>
  </svg>`;
}


// Эхлэл дэлгэцийн parallax давхаргууд (хол → ойр). Давхарга бүр тусдаа SVG тул
// өөр өөр хурдаар хөдөлнө. Өргөн нь 2400 тул хажуу тийш гулсахад ирмэг гарахгүй.
export function introLayers() {
  const W = 2400, H = 600;
  const P = (seed, base, amp) => ridgePath(seed, base, amp, W, H);
  const ger = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-30 0v-16l30-12 30 12v16z" fill="#f6f0e4"/><path d="M-30-16l30-12 30 12" fill="none" stroke="#7a5536" stroke-width="2"/><rect x="-6" y="-12" width="12" height="12" fill="#b3262d"/><path d="M0-28v-4" stroke="#7a5536" stroke-width="2"/></g>`;
  const rider = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" fill="#22180f"><path d="M-14-2c2-6 8-9 16-8l6-6 3 1-3 6c3 2 4 5 3 9l-2 0-1-5-4 1 1 5-2 0-2-5c-4 1-8 1-11-1l-1 6h-2z"/><path d="M-2-11l1-8 3 0 1 8z"/><circle cx="0.5" cy="-21" r="2"/></g>`;
  const far = P(5.9, 380, 300);
  return [
    { depth: 0.15, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs><clipPath id="far"><path d="${far}"/></clipPath></defs><path d="${far}" fill="#8a9cbb"/><path d="${P(8.2, 150, 60)}" fill="#e9edf3" opacity=".85" clip-path="url(#far)"/></svg>` },
    { depth: 0.3, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(2.7, 420, 190)}" fill="#6a7fa0"/></svg>` },
    { depth: 0.5, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(4.1, 490, 120)}" fill="#4f6680"/>${ger(1640, 450, 1.1)}${ger(1720, 456, 0.8)}${rider(1540, 470, 1.2)}</svg>` },
    { depth: 0.75, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(1.3, 540, 70)}" fill="#7b8150"/></svg>` },
    { depth: 1, svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(0.4, 585, 36)}" fill="#4d5a2c"/></svg>` },
  ];
}
