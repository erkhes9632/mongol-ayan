// Тал хээрийн SVG ландшафт — 2D тайз ба эхлэл дэлгэцэд ашиглана.

// Олон давхар зөөлөн уулс + үүл + агаарын гүн (SVG). Хол давхар нь цайвар, хөхөвтөр.
function ridgePath(seed, base, amp, W = 1200, H = 800) {
  const pts = [];
  for (let x = -40; x <= W + 40; x += 40) {
    const a = (x / W) * Math.PI * 2;
    const y =
      base - amp * (0.5 + 0.3 * Math.sin(a * 1.3 + seed) + 0.15 * Math.sin(a * 3.1 + seed * 2) + 0.06 * Math.sin(a * 7.3 + seed * 3));
    pts.push([x, y]);
  }
  // Цэгүүдийг дундаж цэгээр дамжсан муруйгаар холбоно (зөөлөн оргил)
  let d = `M${pts[0][0]} ${H}L${pts[0][0]} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2,
      my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += `Q${pts[i][0]} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${last[0]} ${last[1].toFixed(1)}L${last[0]} ${H}Z`;
}
// ---------- Дүрс (silhouette) ----------
// Гэр: намхан хана (диаметрийн ~¼), бөмбөгөр дээвэр, тооно, яндан, урагшаа хаалга, бүслүүр олс.
function gerSVG(x, y, s, { id = 'g2', ink = '#22180f', door = '#8e4524' } = {}) {
  const felt = `url(#${id}Felt)`,
    roof = `url(#${id}Roof)`;
  return `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-30 0V-12.6L-32.6-12.9C-24-18.2-14-22.6-7-24.3H7C14-22.6 24-18.2 32.6-12.9L30-12.6V0Z" fill="${felt}"/>
    <path d="M-32.6-12.9C-24-18.2-14-22.6-7-24.3H7C14-22.6 24-18.2 32.6-12.9L31.6-12.2C23-16.8 13.6-21 6.6-22.8H-6.6C-13.6-21-23-16.8-31.6-12.2Z" fill="${roof}"/>
    <path d="M-7-24.3Q0-27.6 7-24.3Z" fill="${ink}" opacity=".55"/>
    <rect x="2.4" y="-31.5" width="1.6" height="7.4" fill="${ink}"/>
    <g stroke="${ink}" stroke-width=".55" opacity=".45"><path d="M-30-3.4H30M-30-7.4H30M-30-11.2H30"/></g>
    <rect x="-3.8" y="-10.6" width="7.6" height="10.6" fill="${door}"/>
    <path d="M-30 0H30" stroke="${ink}" stroke-width="1" opacity=".35"/>
  </g>`;
}
// Морьтон: намхан, бүдүүн Монгол адуу алхаж буй, дээлтэй хүн уурга барьсан
function riderSVG(x, y, s, fill = '#22180f') {
  return `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}">
    <path d="M-15-19Q-15-24-9-24.5Q0-23 6-24.5Q10-31 15-34L17-35.5L17.5-33.5Q21-31 24.5-26.5Q25-24.5 23-24Q20-25 17-24Q14-21 13.5-17L13.5-13L14.6-6L15.6-1L17.2 0H14L12.6-6L11.6-12H10.2L10.6-6L10.4 0H8L8.6-6L8-12Q0-10.5-8-12L-8.5-7L-7-1L-6.6 0H-9L-10.4-6L-11-11H-12.5L-12-6L-13 0H-15.4L-14.6-7L-15.2-13Q-16-16-15-19Z"/>
    <path d="M-15-21Q-19.5-17-18.8-5.5H-16.9Q-17-14-14.4-18Z"/>
    <path d="M5.5-25Q10-31.5 14.5-35L13.2-31Q9-27.5 6.2-23.8Z" opacity=".85"/>
    <path d="M1-23L2.6-16L4.4-15.6L4.8-14.4L1.6-14.2L-.6-22Z"/>
    <path d="M-2.6-23Q-3.6-20.5-1.5-19.8L5.6-21Q4-23 3.2-25L2.5-32.5Q1-34.5-.8-33L-1.8-26Z"/>
    <path d="M2-31L7-27.5L7.6-28.6L3-32.5Z"/>
    <circle cx=".9" cy="-36" r="2.3"/>
    <path d="M-1.6-36.4H3.4L1.2-41.6Z"/>
    <path d="M6.8-28Q20-38 37-48" fill="none" stroke="${fill}" stroke-width=".7" stroke-linecap="round"/>
  </g>`;
}
// Хоёр гэрийн өнгөний gradient (зүүн талаас гэрэлтэнэ)
const gerDefs = (id, lit = '#efe6d3', shade = '#a89d8a', roofLit = '#f6efe2', roofShade = '#bdb29e') => `
  <linearGradient id="${id}Felt" x1="0" x2="1"><stop offset="0" stop-color="${lit}"/><stop offset="1" stop-color="${shade}"/></linearGradient>
  <linearGradient id="${id}Roof" x1="0" x2="1"><stop offset="0" stop-color="${roofLit}"/><stop offset="1" stop-color="${roofShade}"/></linearGradient>`;

// 2D тайз: нүүр хуудастай нэг хэлтэй, зураг шиг давхар тал хээр (үүлгүй, агаарын гүнтэй, ширхэгтэй)
export function landscapeSVG() {
  const W = 1600,
    H = 900;
  const P = (seed, base, amp) => ridgePath(seed, base, amp, W, H);
  const far = P(5.9, 560, 230);
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      ${gerDefs('g2')}
      <clipPath id="s2far"><path d="${far}"/></clipPath>
      <linearGradient id="s2haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6cfa6" stop-opacity="0"/><stop offset="1" stop-color="#e6cfa6" stop-opacity=".55"/></linearGradient>
      <linearGradient id="s2near" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--s2-near-a)"/><stop offset="1" style="stop-color:var(--s2-near-b)"/></linearGradient>
      <radialGradient id="s2glow"><stop offset="0" stop-color="#ffc277"/><stop offset=".35" stop-color="#ff9f55" stop-opacity=".5"/><stop offset="1" stop-color="#ff9f55" stop-opacity="0"/></radialGradient>
      <filter id="s2grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .38  0 0 0 .55 0"/></filter>
    </defs>
    <path d="${far}" class="s2-far"/>
    <path d="${P(8.2, 400 + 0, 70)}" class="s2-cap" clip-path="url(#s2far)"/>
    <rect y="380" width="${W}" height="260" fill="url(#s2haze)"/>
    <path d="${P(2.7, 640, 170)}" class="s2-mid1"/>
    <rect y="470" width="${W}" height="220" fill="url(#s2haze)" opacity=".8"/>
    <path d="${P(4.1, 700, 110)}" class="s2-mid2"/>
    ${gerSVG(1180, 690, 1.15)}${gerSVG(1262, 694, 0.85)}${riderSVG(1050, 706, 1.1, '#2a2620')}
    <rect y="560" width="${W}" height="200" fill="url(#s2haze)" opacity=".55"/>
    <path d="${P(1.3, 760, 70)}" class="s2-hill"/>
    <path d="${P(0.4, 820, 40)}" fill="url(#s2near)"/>
    <rect width="${W}" height="${H}" class="s2-dark"/>
    <g class="s2-glow"><ellipse cx="1180" cy="684" rx="26" ry="20" fill="url(#s2glow)"/><ellipse cx="1262" cy="690" rx="19" ry="15" fill="url(#s2glow)"/></g>
    <rect width="${W}" height="${H}" filter="url(#s2grain)" opacity=".16"/>
  </svg>`;
}

// Эхлэл дэлгэцийн parallax давхаргууд (хол → ойр). Давхарга бүр тусдаа SVG тул
// өөр өөр хурдаар хөдөлнө. Өргөн нь 2400 тул хажуу тийш гулсахад ирмэг гарахгүй.
export function introLayers() {
  const W = 2400,
    H = 600;
  const P = (seed, base, amp) => ridgePath(seed, base, amp, W, H);
  const far = P(5.9, 380, 300);
  const dusk = gerDefs('gi', '#d9c9ad', '#7d7468', '#e6d8bf', '#8f8576');
  const ger = (x, y, s) => gerSVG(x, y, s, { id: 'gi', ink: '#22180f', door: '#e0a050' });
  // Өнгө нь CSS хувьсагчаар (улирал, өдрийн цаг) — 2D тайзтай нэг палитр
  return [
    {
      depth: 0.15,
      svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs><clipPath id="far"><path d="${far}"/></clipPath></defs><path d="${far}" class="s2-far"/><path d="${P(8.2, 150, 60)}" class="s2-cap" clip-path="url(#far)"/></svg>`,
    },
    {
      depth: 0.3,
      svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(2.7, 420, 190)}" class="s2-mid1"/></svg>`,
    },
    {
      depth: 0.5,
      svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs>${dusk}</defs><path d="${P(4.1, 490, 120)}" class="s2-mid2"/><g class="intro-camp">${ger(1640, 452, 1.05)}${ger(1716, 457, 0.72)}${riderSVG(1520, 470, 1.25)}</g></svg>`,
    },
    {
      depth: 0.75,
      svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(1.3, 540, 70)}" class="s2-hill"/></svg>`,
    },
    {
      depth: 1,
      svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><path d="${P(0.4, 585, 36)}" class="i-near"/></svg>`,
    },
  ];
}
/** Шөнө гэрийн хаалга, тоононоос тусах дулаан гэрэл — харанхуйлах давхаргын дээр (introLayers-ийн гэртэй ижил байрлал) */
export function introGlowLayer() {
  const W = 2400,
    H = 600;
  const door = (x, y, s) =>
    `<ellipse cx="${x}" cy="${y - 6 * s}" rx="${34 * s}" ry="${24 * s}" fill="url(#igGlow)"/><rect x="${x - 3.8 * s}" y="${y - 10.6 * s}" width="${7.6 * s}" height="${10.6 * s}" fill="#ffc87a"/><ellipse cx="${x}" cy="${y - 25.5 * s}" rx="${9 * s}" ry="${4 * s}" fill="url(#igGlow)" opacity=".7"/>`;
  return {
    depth: 0.5,
    svg: `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice"><defs><radialGradient id="igGlow"><stop offset="0" stop-color="#ffd08a"/><stop offset=".35" stop-color="#ffa257" stop-opacity=".55"/><stop offset="1" stop-color="#ff9f55" stop-opacity="0"/></radialGradient></defs><g class="intro-camp">${door(1640, 452, 1.05)}${door(1716, 457, 0.72)}</g></svg>`,
  };
}
