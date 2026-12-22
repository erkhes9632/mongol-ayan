// Тойм зураг: Монголын хэв маягийн газрын зураг дээр 10 өртөө тэмдэг (pin) болж харагдана.
// 2D-д энэ модуль зургийг өөрөө байрлуулна, 3D-д дээрээс харсан камерын проекцыг (view.projectMap) дагана.
// Утсан дээр (босоо дэлгэц) зураг 90° эргэж, баруун зүг дээшээ харна — тэмдгүүд давхцахгүй, нэр нь багтана.
import { stations } from '../content.js';
import { STATION_ICONS, SHAGAI, UI } from '../icons.js';
import { MAP_OUTLINE, MAP_BOUNDS, STATION_POS } from '../geo.js';
import { tr } from '../i18n.js';

const $ = (id) => document.getElementById(id);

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
    north = $('map-north');
  let btns = [];
  let project = null; // 3D: (x, z) → [px, py]; 2D: null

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
      b.querySelector('.pin-t').textContent = s.title;
      const notes = [
        cur && tr('ui.youAreHere2'),
        seen && !cur && tr('ui.visited2'),
        got && tr('ui.shagaiEarned2'),
        act && tr('ui.activityDone2'),
      ].filter(Boolean);
      b.querySelector('.sr-only').textContent = [`${i + 1}/${stations.length}`, ...notes].map((t) => ', ' + t).join('');
      if (cur) b.setAttribute('aria-current', 'step');
      b.onclick = () => onPick(i);
      li.className = i % 2 ? 'alt' : '';
      li.appendChild(b);
      return li;
    });
    pins.replaceChildren(...btns);
  }

  /** Толгой ба тайлбарын мөрийн хоорондох чөлөөт талбай (px) */
  function area() {
    const top = $('map-head').getBoundingClientRect().bottom + 12;
    const bottom = $('map-legend').getBoundingClientRect().top - 12;
    return { x: 20, y: top, w: innerWidth - 40, h: Math.max(120, bottom - top) };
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
    btns.forEach((li, i) => {
      const [x, y] = p(...STATION_POS[i]);
      li.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    });
    // Хойд зүгийн сум: зураг эргэсэн ч зөв зүгээ заана
    const a = p(0, 0),
      b = p(0, -100);
    north.style.transform = `rotate(${(Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI}deg)`;
  }
  addEventListener('resize', () => {
    if (!project) place();
  });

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
