// Кадрын хэмнэл: дээд тал нь 60 fps (120/144 Гц дэлгэц дээр ч), юу ч хөдлөхгүй үед 30 fps — төхөөрөмж халахгүй.
const FULL = 1000 / 60,
  CALM = 1000 / 30;

export function createPacer() {
  let last = 0,
    until = 0,
    idle = false;
  return {
    /** Дараагийн ms хугацаанд бүтэн хурд (хэрэглэгч чирсэн, дарсан, объект хөдөлсөн) */
    wake(ms = 2500) {
      until = Math.max(until, performance.now() + ms);
    },
    get idle() {
      return idle;
    },
    /** Энэ кадрыг зурах уу. now — requestAnimationFrame-ийн цаг, moving — нислэг, шилжилт зэрэг явж байгаа эсэх */
    due(now, moving) {
      idle = !moving && now > until;
      const step = idle ? CALM : FULL;
      const gone = now - last;
      if (gone < step - 2) return false; // 2 мс: дэлгэцийн шинэчлэлийн жижиг хэлбэлзэл
      last = gone > step * 2 ? now : last + step;
      return true;
    },
  };
}
