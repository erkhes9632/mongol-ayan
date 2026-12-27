/** Дарах цэгүүдийг (px) хооронд нь size-аас ойргүй болтол аажим түлхэнэ; box = [зүүн, дээд, баруун, доод]-оос гаргахгүй */
export function spread(points, size, [x0, y0, x1, y1]) {
  const out = points.map(([x, y]) => [x, y]);
  const r = size / 2;
  const keep = (p) => {
    p[0] = Math.min(Math.max(p[0], x0 + r), Math.max(x0 + r, x1 - r));
    p[1] = Math.min(Math.max(p[1], y0 + r), Math.max(y0 + r, y1 - r));
  };
  out.forEach(keep);
  for (let round = 0; round < 80; round++) {
    let moved = false;
    for (let i = 0; i < out.length; i++)
      for (let j = i + 1; j < out.length; j++) {
        const [a, b] = [out[i], out[j]];
        const d = [b[0] - a[0], b[1] - a[1]];
        const k = Math.abs(d[0]) > Math.abs(d[1]) ? 0 : 1; // бага зөрүүтэй нь биш, аль хэдийн хол байгаа тэнхлэгээр салгана
        const gap = size - Math.abs(d[k]);
        if (gap <= 0.5) continue;
        const step = (gap / 2 + 0.25) * (d[k] < 0 ? -1 : 1);
        a[k] -= step;
        b[k] += step;
        keep(a);
        keep(b);
        moved = true;
      }
    if (!moved) break;
  }
  return out;
}
