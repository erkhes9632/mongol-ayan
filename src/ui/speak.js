// «Сонсох»: өртөөний баримтыг хөтчийн яриа үүсгэгчээр (speechSynthesis) уншина.
// Монгол хоолой ихэнх төхөөрөмжид байдаггүй: тэгвэл англи баримтыг англиар уншиж, энэ тухай бичнэ.
import { stations } from '../content.js';
import { EN } from '../i18n/content-en.js';
import { tr, isEN } from '../i18n.js';
import { UI } from '../icons.js';
import { $ } from './dom.js';

const synth = globalThis.speechSynthesis;

/** Хоолойн жагсаалт Chrome-д хожуу ирдэг тул 1 секунд хүртэл хүлээнэ */
function voices() {
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const finish = () => resolve(synth.getVoices());
    synth.addEventListener?.('voiceschanged', finish, { once: true });
    setTimeout(finish, 1000);
  });
}

export function setupSpeak(app) {
  let run = 0; // шинэ уншилт эхлэх эсвэл зогсоход нэмэгдэнэ — хуучин дуудлагууд хүчингүй болно
  let reading = false;

  const render = (note = '') => {
    const b = $('c-body').querySelector('.listen');
    if (!b) return;
    b.innerHTML = reading ? UI.stop : UI.soundOn;
    b.append(tr(reading ? 'read.stop' : 'read.listen'));
    b.setAttribute('aria-pressed', String(reading));
    if (note !== null) $('c-body').querySelector('.listen-note').textContent = note && tr(note);
  };
  app.stopReading = () => {
    run++;
    if (!reading) return;
    reading = false;
    synth?.cancel();
    render();
  };

  async function start() {
    if (!synth || !globalThis.SpeechSynthesisUtterance) return render('read.notSupported');
    const id = ++run;
    reading = true;
    render();
    const list = await voices();
    if (id !== run) return;
    const pick = (lang) => list.find((v) => v.lang.toLowerCase().startsWith(lang));
    const native = !isEN && pick('mn');
    const voice = native || pick('en');
    if (!voice) {
      reading = false;
      return render('read.noVoice');
    }
    const s = stations[app.current];
    const { title, facts } = native ? s : { ...s, ...EN[s.id] };
    render(!isEN && !native ? 'read.inEnglish' : '');
    // Баримт бүр тусдаа: Chrome урт текстийг дундаас нь тасалдаг
    const texts = [title, ...facts.map((f) => `${f.h}. ${f.t}`)];
    texts.forEach((text, k) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = voice.lang;
      u.rate = 0.95;
      u.onerror = (e) => {
        if (id !== run || e.error === 'canceled' || e.error === 'interrupted') return;
        app.stopReading();
        render('read.noVoice');
      };
      if (k === texts.length - 1) u.onend = () => id === run && app.stopReading();
      synth.speak(u);
    });
  }

  /** Картын эхэнд «Сонсох» товч нэмнэ (card.js дуудна) */
  app.addListen = (body) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'listen';
    b.onclick = () => (reading ? app.stopReading() : start());
    const note = document.createElement('p');
    note.className = 'listen-note';
    note.setAttribute('role', 'status');
    body.querySelector('.hero-top').append(b);
    body.querySelector('.hero').after(note);
    render();
  };
  addEventListener('pagehide', () => synth?.cancel());
}
