// Тойм зургийн нэрсийг байрлуулна: нэр бүр хилийн дотор, бие биетэйгээ болон тэмдгүүдтэй давхцахгүй.
// Тэмдгээсээ холдвол нимгэн шугамаар холбоно. Багтах зай үнэхээр байхгүй бол (намхан дэлгэц) нэр нь hover/фокус үед л гарна.
const CELL = 4; // px — хилийн доторх талбайн торны нүд
const EDGE = 2; // px — хилийн шугамаас
const REACH = 110; // нэр тэмдгээсээ хамгийн ихдээ ийм хол

/** Олон өнцөгтийн гаднах нүдний хуримтлагдсан тоо: тэгш өнцөгт бүхэлдээ дотор эсэхийг шууд мэднэ */
function insideTest(poly, w, h) {
  const nx = Math.ceil(w / CELL),
    ny = Math.ceil(h / CELL);
  const sum = new Int32Array((nx + 1) * (ny + 1));
  for (let j = 0; j < ny; j++) {
    const y = (j + 0.5) * CELL;
    const xs = [];
    poly.forEach(([x1, y1], i) => {
      const [x2, y2] = poly[(i + 1) % poly.length];
      if (y1 > y !== y2 > y) xs.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
    });
    xs.sort((a, b) => a - b);
    let row = 0;
    for (let i = 0; i < nx; i++) {
      const x = (i + 0.5) * CELL;
      let inside = false;
      for (const v of xs) if (v < x) inside = !inside;
      if (!inside) row++;
      sum[(j + 1) * (nx + 1) + i + 1] = sum[j * (nx + 1) + i + 1] + row;
    }
  }
  return (r) => {
    const x0 = Math.floor((r.x - EDGE) / CELL),
      y0 = Math.floor((r.y - EDGE) / CELL),
      x1 = Math.ceil((r.x + r.w + EDGE) / CELL),
      y1 = Math.ceil((r.y + r.h + EDGE) / CELL);
    if (x0 < 0 || y0 < 0 || x1 > nx || y1 > ny) return false;
    const at = (i, j) => sum[j * (nx + 1) + i];
    return at(x1, y1) - at(x0, y1) - at(x1, y0) + at(x0, y0) === 0;
  };
}

const overlap = (a, b, gap) => a.x < b.x + b.w + gap && b.x < a.x + a.w + gap && a.y < b.y + b.h + gap && b.y < a.y + a.h + gap;
const nearest = (r, [x, y]) => [Math.min(Math.max(x, r.x), r.x + r.w), Math.min(Math.max(y, r.y), r.y + r.h)];
/** Хэрчим тэгш өнцөгтийг огтлох эсэх (Liang–Barsky) */
function crosses([x1, y1], [x2, y2], r) {
  let t0 = 0,
    t1 = 1;
  const dx = x2 - x1,
    dy = y2 - y1;
  for (const [p, q] of [
    [-dx, x1 - r.x],
    [dx, r.x + r.w - x1],
    [-dy, y1 - r.y],
    [dy, r.y + r.h - y1],
  ]) {
    if (p === 0) {
      if (q < 0) return false;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 <= t1;
}

/** Нэг нэрийн хилд багтах, тэмдэг халхлахгүй бүх байрлал — ойроос нь эхэлж */
function candidates(i, pins, [w, h], radius, inside) {
  const [px, py] = pins[i];
  const list = [];
  for (let y = py - h - REACH; y < py + REACH; y += CELL) {
    for (let x = px - w - REACH; x < px + REACH; x += CELL) {
      const r = { x, y, w, h };
      const to = nearest(r, pins[i]);
      const d = Math.hypot(to[0] - px, to[1] - py);
      if (d < radius(i) || d > REACH || !inside(r)) continue;
      // Өөр тэмдэгт өөрийнхөөсөө ойр бол аль өртөөнийх нь ойлгомжгүй
      const other = Math.min(
        ...pins.map((p, k) => (k === i ? Infinity : Math.hypot(nearest(r, p)[0] - p[0], nearest(r, p)[1] - p[1]) - radius(k))),
      );
      if (other < 0 || other < d - radius(i) - 4) continue;
      let score = d + 0.12 * (Math.abs(x + w / 2 - px) + Math.abs(y + h / 2 - py));
      if (pins.some((p, k) => k && crosses(pins[k - 1], p, r))) score += 24; // замын шугамыг аль болох халхлахгүй
      list.push({ ...r, to, score, lead: d > radius(i) + 14 ? to : null });
    }
  }
  return list.sort((a, b) => a.score - b.score);
}

/**
 * poly — хил (px), pins — тэмдгүүдийн төв, sizes — нэр бүрийн [өргөн, өндөр], current — одоогийн өртөө (тэмдэг нь том), pinR — тэмдгийн эргэн тойрны чөлөөт зай
 * → нэр бүрт { x, y, lead } эсвэл null (багтаагүй). Хэд хэдэн дарааллаар байрлуулж үзээд хамгийн сайныг авна.
 */
export function placeLabels(poly, pins, sizes, { current, pinR }, w, h) {
  const inside = insideTest(poly, w, h);
  const radius = (i) => (i === current ? pinR + (pinR < 24 ? 2 : 5) : pinR);
  const options = pins.map((_, i) => candidates(i, pins, sizes[i], radius, inside));
  const n = pins.length;
  const index = pins.map((_, i) => i);
  // Дарааллууд: сонголт цөөнтэйгөөс нь, захаас нь, мөн өртөө бүрээс эхэлсэн тойрог (хоёр чиглэлд)
  const orders = [
    [...index].sort((a, b) => options[a].length - options[b].length),
    [...index].sort((a, b) => Math.min(a, n - 1 - a) - Math.min(b, n - 1 - b)),
  ];
  for (const k of index) {
    const turn = index.map((i) => (i + k) % n);
    orders.push(turn, [...turn].reverse());
  }
  const gap = pinR < 24 ? 2 : 5;
  let best = null;
  for (let order of orders) {
    // Багтаагүй нэрийг дараагийн оролдлогод түрүүлж байрлуулна
    for (let attempt = 0; attempt < 6; attempt++) {
      const out = pins.map(() => null);
      const placed = [];
      let cost = 0;
      for (const i of order) {
        const spot = options[i].find(
          (r) => !placed.some((q) => overlap(r, q, gap) || crosses(pins[i], r.to, q) || crosses(pins[q.i], q.to, r)),
        );
        cost += spot ? spot.score : 1000;
        if (!spot) continue;
        out[i] = spot;
        placed.push({ ...spot, i });
      }
      if (!best || cost < best.cost) best = { cost, out };
      const failed = order.filter((i) => !out[i]);
      if (!failed.length) break;
      order = [...failed, ...order.filter((i) => out[i])];
    }
  }
  return best.out;
}
