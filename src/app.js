// Аяллын удирдлага: өртөө солих, хэсгүүдийг (ui/*.js) холбох. 3D болон 2D хоёуланд ажиллана.
// view = scene3d.js эсвэл view2d.js-ийн буцаасан объект. app = хэсгүүдийн хуваалцах төлөв ба үйлдлүүд.
import { stations } from './content.js';
import { found, visited, saveVisited, loadLast, saveLast } from './store.js';
import * as sfx from './audio.js';
import { fmt } from './i18n.js';
import { reduced } from './motion.js';
import { $, fillIcons, isOpen } from './ui/dom.js';
import { ui, confetti } from './ui/effects.js';
import { createSheet } from './ui/sheet.js';
import { createActions } from './ui/actions.js';
import { setupEnvironment } from './ui/environment.js';
import { setupProgress } from './ui/progress.js';
import { setupCard } from './ui/card.js';
import { setupQuiz } from './ui/quiz.js';
import { setupOverview } from './ui/overview.js';
import { setupMenu } from './ui/menu.js';
import { setupPrefs } from './ui/prefs.js';
import { setupGer } from './ui/ger.js';
import { setupPhoto } from './ui/photo.js';
import { setupCertificate } from './ui/certificate.js';
import { setupGlossary } from './ui/glossary.js';
import { setupSpeak } from './ui/speak.js';
import { setupJourney } from './ui/journey.js';
import { setupKeyboard } from './ui/keyboard.js';
import { setupHistory, linkedStation } from './ui/history.js';

fillIcons();

/** Аяллыг view-тэй холбоно. */
export function attachApp(view) {
  const card = $('card');
  const app = {
    view,
    card,
    current: 0, // одоогийн өртөөний дугаар (0-ээс)
    env: null, // цаг, улирал, цаг агаар (environment.js)
    started: false, // нүүр хуудаснаас аялал руу орсон эсэх
    pending: null, // явж буй View Transition: DOM нь дараагийн кадрт солигдоно
    hasItems: view.totalItems > 0,
    sheet: createSheet(card, { onSwipe: (d) => app.goTo(app.current + d, d) }),
  };
  if (!app.hasItems) document.body.classList.add('no-items');
  // Толгой ба самбарын бодит өндрийг CSS-д дамжуулна (toast, 2D тайзны байрлал)
  const root = document.documentElement.style;
  // Дараагийн кадрт бичнэ: ажиглалтын дотор хэмжээ өөрчилбөл хөтөч «ResizeObserver loop» алдаа өгдөг
  const sizes = new ResizeObserver(() =>
    requestAnimationFrame(() => {
      if (!$('hud').classList.contains('hidden')) root.setProperty('--hud-h', $('hud').getBoundingClientRect().height + 'px');
      root.setProperty('--card-h', app.card.classList.contains('hidden') ? '0px' : app.card.getBoundingClientRect().height + 'px');
    }),
  );
  sizes.observe($('hud'));
  sizes.observe(app.card);
  // 2D: тайзыг хажуу тийш шудрахад өртөө солигдоно (3D-д чирэх нь камер эргүүлнэ)
  if (app.view.mode === '2d') {
    let sx = 0,
      sy = 0,
      st = 0;
    $('stage2d').addEventListener('pointerdown', (e) => {
      sx = e.clientX;
      sy = e.clientY;
      st = performance.now();
    });
    $('stage2d').addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx,
        dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - st < 700)
        app.goTo(app.current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
  }

  app.goTo = (i, dir, { push = true } = {}) => {
    const next = (i + stations.length) % stations.length;
    const d = dir ?? Math.sign(next - app.current || 1);
    app.current = next; // шууд шинэчилнэ: сумыг хурдан дарахад нэг ч даралт алдагдахгүй
    if (push) app.pushStation(stations[next].id);
    const swap = () => {
      app.closeMap();
      visited.add(stations[app.current].id);
      saveVisited();
      app.stopReading();
      saveLast(stations[app.current].id);
      $('inside').classList.add('hidden');
      document.body.classList.remove('in-ger');
      app.card.classList.remove('hidden');
      app.renderCard();
      app.view.goTo(app.current); // карт бэлэн болсны дараа: 3D камер чөлөөтэй зайг нь хэмжинэ
      app.renderProgress();
      app.track();
    };
    // Өртөө солигдоход зөөлөн шилжилт (View Transitions API)
    if (document.startViewTransition && !reduced() && !app.card.classList.contains('hidden')) {
      document.documentElement.style.setProperty('--vt-dir', String(d));
      const vt = (app.pending = document.startViewTransition(swap));
      const end = () => {
        if (app.pending === vt) app.pending = null;
      };
      vt.updateCallbackDone.then(end, end);
      vt.ready.catch(() => {}); // шинэ шилжилт өмнөхийг таслахад хэвийн
      vt.finished.catch(() => {});
    } else swap();
  };

  app.actions = createActions({
    confetti,
    hooks: {
      fx: (title) => app.view.actionFx?.(app.current, title),
      onDone: () => {
        app.renderAct(stations[app.current].id);
        app.track();
      },
    },
  });
  app.renderAct = (id) => {
    const b = $('act-btn');
    b.hidden = !app.actions.has(id);
    b.classList.toggle('done', app.actions.isDone(id));
    b.setAttribute('aria-label', fmt('ui.tryItA', { a: app.actions.label(id) }));
    b.dataset.tip = app.actions.label(id) || '';
  };
  $('act-btn').onclick = (e) => app.actions.open(stations[app.current].id, e.currentTarget);

  setupProgress(app);
  setupCard(app);
  setupQuiz(app);
  setupOverview(app);
  setupMenu(app);
  setupPrefs(app);
  setupGer(app);
  setupPhoto(app);
  setupCertificate(app);
  setupGlossary(app);
  setupSpeak(app);
  setupJourney(app);
  setupKeyboard(app);
  setupHistory(app);
  setupEnvironment(app); // төгсгөлд нь: тайз, дуу, Тохиргоо бэлэн болсны дараа

  $('prev').onclick = () => app.goTo(app.current - 1, -1);
  $('next').onclick = () => app.goTo(app.current + 1, 1);
  $('quiz-btn').onclick = () => app.startQuiz();
  $('c-collapse').onclick = () => {
    app.sheet.toggle();
    view.relayout();
  };
  // Анхны даралт/товчлуураар дуу эхэлнэ (хөтчийн autoplay дүрэм). Товч бүрт зөөлөн модон «тог».
  const firstGesture = () => {
    sfx.unlock();
    sfx.ambience.set(app.env);
  };
  addEventListener('pointerdown', firstGesture, { once: true, capture: true });
  addEventListener('keydown', firstGesture, { once: true, capture: true });
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.btn, .icon-btn, .slot, #menu-list button, .pin, .seg button')) sfx.playTap();
  });

  // Цонх тайзыг халхлахад 3D зурахаа зогсооно. Тохиргоо орохгүй: цаг, улирлыг солиход ард нь шууд харагдана
  if (view.setPaused) {
    const covers = ['menu', 'act', 'cert', 'journey', 'glossary', 'about'];
    const watch = new MutationObserver(() => view.setPaused(covers.some(isOpen)));
    for (const id of covers) watch.observe($(id), { attributes: true, attributeFilter: ['class'] });
  }

  view.syncStars(found);
  app.renderCounters();
  return {
    start() {
      sfx.playClick();
      $('hud').classList.remove('hidden');
      app.view.start();
      app.started = true;
      const at = linkedStation() || loadLast(); // өртөөний холбоос түрүүлнэ
      app.enterHistory();
      app.goTo(
        Math.max(
          0,
          stations.findIndex((s) => s.id === at),
        ),
      );
    },
    // 3D-ээс ирэх үйлдлүүд
    onStation(i) {
      if (app.map.isOpen || i !== app.current) app.goTo(i, Math.sign(i - app.current) || 1);
    },
    onItem(inf, owner, ev) {
      if (inf.key === 'ui.mongolianGer' && app.view.enterGer && !app.view.inside) {
        app.discover(owner, ev);
        inf.onClick?.();
        app.enterGer();
        return;
      }
      if (inf.text !== '...') ui.toast(inf.title, inf.text);
      inf.onClick?.();
      app.discover(owner, ev);
    },
  };
}
