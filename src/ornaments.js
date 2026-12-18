// Монгол хээ — SVG. Зөвхөн гол цэгүүдэд (хуваагч, хүрээ, ачаалах дүрс) хэмнэлттэй ашиглана.

// Өлзий (төгсгөлгүй зангилаа): 4×4 сүлжсэн шугам 45° эргүүлсэн, ирмэгээрээ гогцоогоор холбогдоно.
export const knotPath = (() => {
  const L = [-24, -8, 8, 24];
  let d = '';
  for (const x of L) d += `M${x} -30V30`;
  for (const y of L) d += `M-30 ${y}H30`;
  // гогцоо: хос үзүүрүүдийг хагас тойргоор холбоно
  for (const [a, b] of [[-24, -8], [8, 24]]) {
    const m = (a + b) / 2, r = (b - a) / 2;
    d += `M${a} -30A${r} ${r} 0 0 1 ${b} -30`;
    d += `M${a} 30A${r} ${r} 0 0 0 ${b} 30`;
    d += `M-30 ${a}A${r} ${r} 0 0 0 -30 ${b}`;
    d += `M30 ${a}A${r} ${r} 0 0 1 30 ${b}`;
    void m;
  }
  return d;
})();
export const ULZII = `<svg class="orn" viewBox="-56 -56 112 112" aria-hidden="true"><g transform="rotate(45)" fill="none" stroke="currentColor" stroke-width="5.5" stroke-linecap="round">
<path d="${knotPath}"/></g></svg>`;

// Түмэн насан: дөрвөлжин мушгиа түлхүүр хээ
export const TUMEN = `<svg class="orn" viewBox="0 0 40 40" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="square"
d="M4 36V4h32v32H12V12h16v16h-8v-8"/></svg>`;

// Нар ба сар (бэлгэдэл)
const SUNMOON = `<svg class="orn" viewBox="0 0 40 40" aria-hidden="true"><g fill="currentColor"><circle cx="20" cy="15" r="7"/><path d="M8 25a12 12 0 0 0 24 0a12 9 0 0 1-24 0z"/></g></svg>`;
// Уул ус
const MOUNTAIN = `<svg class="orn" viewBox="0 0 40 40" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"><path d="M3 30l11-16 7 9 5-6 11 13z"/><path d="M6 36c4-2 8 2 12 0s8 2 12 0 6 1 6 1"/></g></svg>`;

export const MOTIFS = [TUMEN, SUNMOON, MOUNTAIN, ULZII];

// Ачаалах дүрс: эргэлддэг өлзий
export const LOADER = `<span class="orn-loader" role="presentation">${ULZII}</span>`;
