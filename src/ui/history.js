// Өртөөний хаяг (?station=music) ба хөтчийн Буцах: эхлээд нээлттэй цонхыг хаана, дараа нь өмнөх өртөө, төгсгөлд нүүр хуудас.
import { stations } from '../content.js';
import { $, isOpen } from './dom.js';

const valid = (id) => (stations.some((s) => s.id === id) ? id : null);
/** Хаяг дахь өртөө; байхгүй эсвэл буруу бол null */
export const linkedStation = () => valid(new URLSearchParams(location.search).get('station'));

/** Одоогийн хаягийг өртөөтэй (id) эсвэл өртөөгүй (null) болгоно; ?2d, ?3d, цаг улирал хэвээр */
function address(id) {
  const q = new URLSearchParams(location.search);
  q.delete('station');
  if (id) q.set('station', id);
  const s = q.toString().replace(/=(?=&|$)/g, '');
  return location.pathname + (s && `?${s}`);
}

export function setupHistory(app) {
  const here = () => stations[app.current].id;
  app.pushStation = (id) => {
    if (history.state?.station !== id) history.pushState({ station: id }, '', address(id));
  };
  /** Аялал эхлэхэд: доор нь нүүр хуудасны бичлэг үлдээнэ, тэгвэл эхний өртөөнөөс Буцахад сайтаас гарахгүй */
  app.enterHistory = () => {
    if (!history.state?.station) history.replaceState({ home: true }, '', address(null));
  };

  function dismiss() {
    if (isOpen('gloss-pop')) $('gloss-close').click();
    else if (isOpen('act')) $('act-close').click();
    else if (app.closeTop()) return true;
    else if (app.card.classList.contains('quiz-mode')) app.renderCard();
    else return false;
    return true;
  }

  addEventListener('popstate', (e) => {
    const id = valid(e.state?.station);
    if (!app.started) {
      if (id) location.reload(); // нүүр хуудаснаас «Урагш»: хаяг дахь өртөө рүү
      return;
    }
    if (dismiss()) {
      history.pushState({ station: here() }, '', address(here())); // цонх л хаагдсан, өртөө хэвээр
      return;
    }
    if (!id)
      location.reload(); // нүүр хуудас
    else if (id !== here()) {
      const i = stations.findIndex((s) => s.id === id);
      app.goTo(i, Math.sign(i - app.current) || 1, { push: false });
    }
  });
}
