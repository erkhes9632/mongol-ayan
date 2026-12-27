// Тойм зураг: Монголын хэв маягийн газрын зураг дээр 10 өртөө тэмдэг (pin) болж харагдана.
// 2D-д энэ модуль зургийг өөрөө байрлуулна, 3D-д дээрээс харсан камерын проекцыг (view.projectMap) дагана.
// Утсан дээр (босоо дэлгэц) зураг 90° эргэж, баруун зүг дээшээ харна — тэмдгүүд давхцахгүй, нэр нь багтана.
import { stations } from '../content.js';
import { STATION_ICONS, SHAGAI, UI } from '../icons.js';
import { MAP_OUTLINE, MAP_BOUNDS, STATION_POS } from '../geo.js';
import { tr } from '../i18n.js';
import { placeLabels } from './map-labels.js';

const $ = (id) => document.getElementById(id);
const isCompact = () => matchMedia('(max-width: 480px), (max-height: 520px)').matches; // map.css-тэй ижил

/** 2D: ертөнцийн (x, z) → дэлгэцийн px. Зургийг өгөгдсөн талбайд багтаана. */
function flatProjector(area) {
  const { x0, x1, z0, z1 } = MAP_BOUNDS;
  const portrait = area.h > area.w;
  const w = x1 - x0,
    h = z1 - z0,
    cx = (x0 + x1) / 2,
    cz = (z0 + z1) / 2;
  const s = portrait ? Math.min(area.w / h, area.h / w) : Math.min(area.w / w, area.h / h);
  const mx = area.x + area.w / 2,
    my = area.y + area.h / 2;
  return portrait ? (x, z) => [mx - (z - cz) * s, my + (x - cx) * s] : (x, z) => [mx + (x - cx) * s, my + (z - cz) * s];
}

/** onPick(i) — өртөө рүү нисэх; onClose() — буцах; state() → { current, done, visited, acts } */
export function createMap({ onPick, onClose, state }) {
  const root = $('map'),
    pins = $('map-pins'),
    shade = $('map-shade'),
    land = $('map-land'),
    route = $('map-route'),
    leads = $('map-leads'),
    north = $('map-north');
  let btns = [];
  let at = []; // тэмдгүүдийн төв (px)
  let laidOut = ''; // сүүлд нэрсийг байрлуулсан проекц (өөрчлөгдөөгүй бол дахин бодохгүй)
  let project = null; // 3D: (x, z) → [px, py]; 2D: null

  /** Жижиг дэлгэцэд 44px товчнууд давхцдаг: хуруунд хамгийн ойр тэмдгийг сонгоно. Нэр дээр нь дарвал тэр өртөө */
  function nearestTo(e, i) {
    if (e.target.closest('.pin-l')) return i;
    const far = at.map(([x, y]) => Math.hypot(x - e.clientX, y - e.clientY));
    return far.indexOf(Math.min(...far));
  }

  function render() {
    const { current, done, visited, acts } = state();
    btns = stations.map((s, i) => {
      const li = document.createElement('li');
      const b = document.createElement('button');
      const got = done.has(s.id),
        act = acts.has(s.id),
        seen = visited.has(s.id),
        cur = i === current;
      b.className = ['pin', got && 'got', seen && 'seen', cur && 'cur'].filter(Boolean).join(' ');
      b.innerHTML = `<span class="pin-dot">${got ? `<span class="pin-n" aria-hidden="true">${SHAGAI}</span>` : `<span class="pin-n" aria-hidden="true">${i + 1}</span>`}${act ? `<i class="pin-act">${UI.check}</i>` : ''}</span><span class="pin-l"><span class="pin-ic" aria-hidden="true">${STATION_ICONS[s.id]}</span><span class="pin-t"></span></span><span class="sr-only"></span>`;
      b.querySelector('.pin-t').textContent = s.short;
      const notes = [
        cur && tr('ui.youAreHere2'),
        seen && !cur && tr('ui.visited2'),
        got && tr('ui.shagaiEarned2'),
        act && tr('ui.activityDone2'),
      ].filter(Boolean);
      b.querySelector('.sr-only').textContent = [s.title, `${i + 1}/${stations.length}`, ...notes].map((t) => ', ' + t).join('');
      if (cur) b.setAttribute('aria-current', 'step');
      b.onclick = (e) => onPick(e.detail ? nearestTo(e, i) : i); // гараар (detail 0) бол яг энэ товч
      li.appendChild(b);
      return li;
    });
    pins.replaceChildren(...btns);
    laidOut = '';
  }

  /** Толгой ба тайлбарын мөрийн хоорондох чөлөөт талбай (px) */
  function area() {
    // Утас, намхан дэлгэц: гарчгийн мөрийн голын хоосон зайг ч ашиглана (зураг тэнд нарийхан)
    const head = $('map-head').getBoundingClientRect();
    const top = isCompact() ? head.top : head.bottom + 12;
    const bottom = $('map-legend').getBoundingClientRect().top - 12;
    return { x: 20, y: top, w: innerWidth - 40, h: Math.max(120, bottom - top) };
  }

  /** Нэрсийг хилийн дотор байрлуулна (map-labels.js) */
  function layoutLabels(poly, at) {
    const key = [innerWidth, innerHeight, ...at.flat(), ...poly[0]].map(Math.round).join();
    if (key === laidOut || root.classList.contains('flying')) return;
    laidOut = key;
    const els = btns.map((li) => li.querySelector('.pin-l'));
    const sizes = els.map((el) => [el.offsetWidth, el.offsetHeight]);
    const pinR = isCompact() ? 19 : 28;
    const spots = placeLabels(poly, at, sizes, { current: state().current, pinR }, innerWidth, innerHeight);
    let d = '';
    els.forEach((el, i) => {
      const s = spots[i];
      const [px, py] = at[i];
      const [w, h] = sizes[i];
      btns[i].classList.toggle('no-label', !s);
      // Багтаагүй нэр hover/фокусоор гарахдаа ч дэлгэцээс хальж гарахгүй
      const x = s ? s.x : Math.min(Math.max(8, px - w / 2), innerWidth - w - 8);
      const y = s ? s.y : py + 28 + h < innerHeight ? py + 28 : py - 28 - h;
      el.style.left = `${(x - px + 22).toFixed(1)}px`; // .pin-ийн зүүн дээд булангаас
      el.style.top = `${(y - py + 22).toFixed(1)}px`;
      if (s?.lead) d += `M${px.toFixed(1)} ${py.toFixed(1)}L${s.lead.map((v) => v.toFixed(1)).join(' ')}`;
    });
    leads.setAttribute('d', d);
  }

  /** Бүх элементийг проекцоор байрлуулна (2D: нээх, resize үед; 3D: кадр бүр) */
  function place() {
    if (root.classList.contains('hidden')) return;
    const w = innerWidth,
      h = innerHeight;
    const a0 = area();
    const p = project || flatProjector(a0);
    root.classList.toggle('portrait', a0.h > a0.w);
    const line = (pts) =>
      'M' +
      pts
        .map(([x, z]) =>
          p(x, z)
            .map((v) => v.toFixed(1))
            .join(' '),
        )
        .join('L');
    const outline = line(MAP_OUTLINE) + 'Z';
    shade.setAttribute('d', `M0 0H${w}V${h}H0Z${outline}`);
    land.setAttribute('d', outline);
    route.setAttribute('d', line(STATION_POS));
    at = STATION_POS.map((s) => p(...s));
    btns.forEach((li, i) => {
      const [x, y] = at[i];
      li.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
    layoutLabels(
      MAP_OUTLINE.map((o) => p(...o)),
      at,
    );
    // Хойд зүгийн сум: зураг эргэсэн ч зөв зүгээ заана
    const a = p(0, 0),
      b = p(0, -100);
    north.style.transform = `rotate(${(Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI}deg)`;
  }
  // Дэлгэц, толгой, тайлбарын мөрийн аль нэг нь хэмжээгээ өөрчлөхөд дахин байрлуулна (утсыг эргүүлэх г.м.)
  let frame = 0;
  const replace = () => {
    cancelAnimationFrame(frame);
    if (!project) frame = requestAnimationFrame(place);
  };
  addEventListener('resize', replace);
  const watch = new ResizeObserver(replace);
  for (const id of ['map', 'map-head', 'map-legend']) watch.observe($(id));

  return {
    get isOpen() {
      return !root.classList.contains('hidden');
    },
    /** projector: 3D камерын проекц, эсвэл null (2D) */
    open(projector = null) {
      project = projector;
      root.classList.toggle('flat', !projector);
      render();
      root.classList.remove('hidden');
      place();
      pins.querySelector('.cur')?.focus({ preventScroll: true });
    },
    close() {
      root.classList.add('hidden');
    },
    place,
    area,
    bind() {
      $('map-close').onclick = onClose;
    },
  };
}
