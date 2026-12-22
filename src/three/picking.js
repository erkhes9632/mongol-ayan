// Дарж сонгох (raycast): объект, өртөөний шошго; чирсэнийг товшилтоос ялгана.
import * as THREE from 'three';

const isTouch = matchMedia('(pointer: coarse)').matches;

/** targets() — шалгах объектууд; busy() — товшилт хүлээж авахгүй үе; idle() — курсор солихгүй үе */
export function setupPicking({ canvas, camera, onStation, onItem, targets, busy, idle }) {
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downAt = null;

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(targets(), true);
    for (const h of hits) {
      let o = h.object;
      let shown = true;
      for (let q = o; q; q = q.parent)
        if (!q.visible) {
          shown = false;
          break;
        }
      if (!shown) continue;
      while (o && !o.userData.info && o.userData.goto === undefined) o = o.parent;
      if (o) return o.userData.goto !== undefined ? { goto: o.userData.goto } : { inf: o.userData.info, owner: o };
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    downAt = [e.clientX, e.clientY];
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!downAt || busy()) return;
    const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
    downAt = null;
    if (moved > 8) return;
    const hit = pick(e);
    if (!hit) return;
    if (hit.goto !== undefined) onStation(hit.goto);
    else onItem(hit.inf, hit.owner, e);
  });
  if (!isTouch) {
    let last = 0;
    canvas.addEventListener('pointermove', (e) => {
      const now = performance.now();
      if (now - last < 60 || e.buttons || idle()) return;
      last = now;
      canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
    });
  }
}
