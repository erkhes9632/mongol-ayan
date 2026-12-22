// Дуу: бүгд бичлэгээр авсан CC0 файл (public/sfx, эх сурвалж нь CREDITS.md). Synth зөвхөн нэртэй
// placeholder-т (морин хуур, ятга — чөлөөт бичлэг олдсонгүй).
//  • Анхны даралт хүртэл AudioContext үүсэхгүй, юу ч татахгүй (хөтчийн autoplay дүрэм, хурд).
//  • Файл бүр хэрэгтэй үедээ л татагдана (lazy). Opus/OGG, Safari-д MP3 нөөц.
//  • Миксер: ерөнхий / орчин / эффект / UI. 3D-д байрлалтай дуу (PannerNode), сонсогч нь камер.
import LIST from './sound-list.json';

const KEY = 'mongol-ayan-mix';
const DEF_MIX = { master: 0.8, amb: 0.7, sfx: 0.85, ui: 0.6 };
const mix = { ...DEF_MIX };
try {
  Object.assign(mix, JSON.parse(localStorage.getItem(KEY) || '{}'));
} catch {
  /* хадгалах боломжгүй */
}

let ctx = null,
  muted = true,
  unlocked = false;
let master;
const bus = {};
const buffers = new Map(); // нэр → Promise<AudioBuffer>
const EXT = (() => {
  try {
    return new Audio().canPlayType('audio/ogg; codecs="opus"') ? 'ogg' : 'mp3';
  } catch {
    return 'mp3';
  }
})();

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.connect(ctx.destination);
    for (const k of ['amb', 'sfx', 'ui']) {
      bus[k] = ctx.createGain();
      bus[k].connect(master);
    }
    // Гэрийн дотор: орчны дууг намсгаж, өндөр давтамжийг таслана (эсгий хана)
    bus.ambLp = ctx.createBiquadFilter();
    bus.ambLp.type = 'lowpass';
    bus.ambLp.frequency.value = 20000;
    bus.ambIn = ctx.createGain();
    bus.ambIn.connect(bus.ambLp).connect(bus.amb);
    applyMix();
  }
  if (ctx.state === 'suspended' && unlocked) ctx.resume();
  return ctx;
}
function applyMix() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.setTargetAtTime(muted ? 0 : mix.master, t, 0.08);
  for (const k of ['amb', 'sfx', 'ui']) bus[k].gain.setTargetAtTime(mix[k], t, 0.08);
}

/** Анхны даралтаар л дуу эхэлнэ (main/app.js дуудна) */
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  ac();
  ctx.resume?.();
  ambience.kick();
}
const muteSubs = new Set();
/** Дууны төлөвийн нэг эх сурвалж: өөрчлөгдөх бүрд бүх товч/цэс шинэчлэгдэнэ */
export function onMute(fn) {
  muteSubs.add(fn);
  fn(muted);
  return () => muteSubs.delete(fn);
}
export function setMuted(m) {
  muted = !!m;
  applyMix();
  if (!m) ambience.kick();
  muteSubs.forEach((f) => f(muted));
}
export function isMuted() {
  return muted;
}
export const getMix = () => ({ ...mix });
export function setMix(k, v) {
  mix[k] = Math.max(0, Math.min(1, v));
  try {
    localStorage.setItem(KEY, JSON.stringify(mix));
  } catch {
    /* */
  }
  applyMix();
}

function load(name) {
  if (!LIST[name]) return Promise.reject(new Error('sound ' + name));
  if (!buffers.has(name)) {
    const get = (ext) =>
      fetch(`/sfx/${name}.${ext}`)
        .then((r) => {
          if (!r.ok) throw new Error(r.status);
          return r.arrayBuffer();
        })
        .then((b) => new Promise((res, rej) => ac().decodeAudioData(b, res, rej)));
    buffers.set(
      name,
      get(EXT).catch(() => (EXT === 'ogg' ? get('mp3') : Promise.reject(new Error('decode ' + name)))),
    );
    buffers.get(name).catch(() => buffers.delete(name));
  }
  return buffers.get(name);
}
const ready = () => unlocked && !muted;

/**
 * Нэг удаа тоглуулна. opts: { bus: 'sfx'|'ui'|'amb', vol, rate, at: {x,y,z} (байрлал), ref, delay }
 * Буцаана: Promise<{ stop }>
 */
export function play(name, opts = {}) {
  if (!ready()) return Promise.resolve(null);
  return load(name)
    .then((buf) => {
      if (!ready()) return null;
      const a = ac(),
        t = a.currentTime + (opts.delay || 0);
      const src = a.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = (opts.rate || 1) * (opts.jitter ? 1 + (Math.random() - 0.5) * opts.jitter : 1);
      const g = a.createGain();
      g.gain.value = opts.vol ?? 1;
      let node = src.connect(g);
      if (opts.at) node = node.connect(panner(opts.at, opts.ref));
      node.connect(bus[opts.bus || 'sfx']);
      src.start(t, opts.offset || 0);
      return {
        stop: (f = 0.2) => {
          g.gain.setTargetAtTime(0, a.currentTime, f / 3);
          src.stop(a.currentTime + f);
        },
      };
    })
    .catch(() => null);
}
function panner(p, ref = 4) {
  const n = ctx.createPanner();
  n.panningModel = 'equalpower'; // HRTF утсанд үнэтэй
  n.distanceModel = 'inverse';
  n.refDistance = ref;
  n.rolloff = 1.1;
  n.maxDistance = 400;
  setPos(n, p);
  return n;
}
function setPos(n, p) {
  if (n.positionX) {
    n.positionX.value = p.x;
    n.positionY.value = p.y;
    n.positionZ.value = p.z;
  } else n.setPosition(p.x, p.y, p.z);
}

/** Тасралтгүй, байрлалтай давталт (гал, туг): { setVol, stop } */
export function loopAt(name, at, { vol = 1, ref = 3 } = {}) {
  const h = { g: null, src: null, vol, want: true };
  const start = () => {
    if (!ready() || h.src) return;
    load(name)
      .then((buf) => {
        if (!h.want || h.src || !ready()) return;
        const a = ac();
        h.src = a.createBufferSource();
        h.src.buffer = buf;
        h.src.loop = true;
        h.g = a.createGain();
        h.g.gain.value = 0;
        h.src.connect(h.g).connect(panner(at, ref)).connect(bus.sfx);
        h.src.start(a.currentTime, Math.random() * buf.duration);
        h.g.gain.setTargetAtTime(h.vol, a.currentTime, 0.4);
      })
      .catch(() => {});
  };
  return {
    setVol(v) {
      h.vol = v;
      if (h.g) h.g.gain.setTargetAtTime(v, ctx.currentTime, 0.3);
      else if (v > 0.001) start();
    },
    stop() {
      h.want = false;
      if (h.src) {
        h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
        h.src.stop(ctx.currentTime + 1.2);
        h.src = null;
        h.g = null;
      }
    },
    kick: start,
  };
}

/** 3D сонсогч (камер) — кадр бүр scene3d дуудна */
export function setListener(p, f, u) {
  if (!ctx) return;
  const l = ctx.listener;
  if (l.positionX) {
    l.positionX.value = p.x;
    l.positionY.value = p.y;
    l.positionZ.value = p.z;
    l.forwardX.value = f.x;
    l.forwardY.value = f.y;
    l.forwardZ.value = f.z;
    l.upX.value = u.x;
    l.upY.value = u.y;
    l.upZ.value = u.z;
  } else {
    l.setPosition(p.x, p.y, p.z);
    l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z);
  }
}

// ---------- Орчны дуу: улирал, цаг, цаг агаараар ----------
// Давхарга бүр давталттай bed; шилжилт 2.5 секунд. Хааяа алсын дуу (чоно, галуу, нохой).
export const ambience = (() => {
  const layers = new Map(); // нэр → { src, g }
  let want = {};
  let env = null;
  let timer = 0;
  let indoor = 0;
  function pick(e) {
    if (!e) return {};
    const w = e.weather,
      night = e.phase === 'night',
      dayish = !night && e.phase !== 'dusk' && e.phase !== 'dawn';
    if (w === 'storm') return { 'amb-storm': 0.9 };
    if (w === 'dust') return { 'amb-dust': 0.8, 'amb-dry': 0.3 };
    if (w === 'rain') return { 'amb-rain': 0.9 };
    if (e.season === 'winter' || w === 'snow') return { 'amb-winter': night ? 0.55 : 0.8 };
    if (night) return { 'amb-night': 0.7, 'amb-dry': 0.25 };
    if (e.season === 'autumn') return { 'amb-dry': 0.85 };
    const lark = dayish && (e.season === 'spring' || e.season === 'summer') ? 0.32 : 0;
    return { 'amb-day': 0.8, ...(lark ? { 'amb-lark': lark } : {}) };
  }
  function apply() {
    if (!ready()) return;
    const a = ac();
    for (const [name, v] of Object.entries(want)) {
      let L = layers.get(name);
      if (!L) {
        L = { g: a.createGain(), src: null };
        L.g.gain.value = 0;
        L.g.connect(bus.ambIn);
        layers.set(name, L);
        load(name)
          .then((buf) => {
            if (L.src) return;
            L.src = a.createBufferSource();
            L.src.buffer = buf;
            L.src.loop = true;
            L.src.connect(L.g);
            L.src.start(a.currentTime, Math.random() * buf.duration);
          })
          .catch(() => {});
      }
      L.g.gain.setTargetAtTime(v, a.currentTime, 0.9);
    }
    for (const [name, L] of layers) {
      if (want[name]) continue;
      L.g.gain.setTargetAtTime(0, a.currentTime, 0.9);
      // 6 секундын дараа зогсоож санах ойг чөлөөлнө
      setTimeout(() => {
        if (!want[name] && L.src) {
          L.src.stop();
          L.src.disconnect();
          layers.delete(name);
        }
      }, 6000);
    }
  }
  // Алсын нэг удаагийн дуу: чоно (шөнө), галуу (намар өдөр), нохой (өдөр)
  function scheduleFar() {
    clearTimeout(timer);
    timer = setTimeout(
      () => {
        if (ready() && env && !indoor) {
          const night = env.phase === 'night';
          const ang = Math.random() * Math.PI * 2,
            d = 60 + Math.random() * 60;
          const at = { x: lx + Math.cos(ang) * d, y: 4, z: lz + Math.sin(ang) * d };
          if (night && env.weather === 'clear') play('wolf', { bus: 'amb', vol: 0.55, at, ref: 30 });
          else if (!night && env.season === 'autumn' && env.weather === 'clear')
            play('geese', { bus: 'amb', vol: 0.6, at: { ...at, y: 30 }, ref: 30 });
          else if (!night && env.weather !== 'storm') play('dog', { bus: 'amb', vol: 0.35, at, ref: 30 });
        }
        scheduleFar();
      },
      35000 + Math.random() * 50000,
    );
  }
  let lx = 0,
    lz = 0;
  return {
    set(e) {
      env = e;
      want = pick(e);
      apply();
      if (!timer) scheduleFar();
    },
    kick() {
      apply();
    },
    near(x, z) {
      lx = x;
      lz = z;
    },
    /** Гэрийн дотор (0–1): орчин намсаж, бүдгэрнэ */
    setIndoor(k) {
      indoor = k;
      if (!ctx) return;
      bus.ambLp.frequency.setTargetAtTime(k ? 900 : 20000, ctx.currentTime, 0.3);
      bus.ambIn.gain.setTargetAtTime(k ? 0.45 : 1, ctx.currentTime, 0.3);
    },
  };
})();

// ---------- Хэрэглээний товч функцууд (app, actions, world) ----------
export const playTap = () => play('ui-tap', { bus: 'ui', vol: 0.8, jitter: 0.08 });
export const playClick = () => play('ui-tap', { bus: 'ui', vol: 0.6, rate: 1.15 });
export const playCorrect = () => {
  play('ui-tap', { bus: 'ui', vol: 0.9, rate: 1.3 });
  play('ui-tap', { bus: 'ui', vol: 0.7, rate: 1.6, delay: 0.09 });
};
export const playWrong = () => play('ui-knock', { bus: 'ui', vol: 0.7 });
/** Гар оролцоо амжилттай: өгсөх гурван товшилт + хөөмий */
export const playSuccess = () => {
  [1.2, 1.5, 1.85].forEach((r, i) => play('ui-tap', { bus: 'ui', vol: 0.75, rate: r, delay: i * 0.08 }));
  play('khoomii', { bus: 'ui', vol: 0.6, delay: 0.3 });
};
export const playReward = () => play('khoomii', { bus: 'ui', vol: 0.75 });
export const playShagai = () => play('shagai', { bus: 'ui', vol: 1 });
export const playShagaiRoll = () => play('shagai-roll', { vol: 0.9 });
export const playWhoosh = () => play('whoosh', { bus: 'amb', vol: 0.55 });
export const playDrum = (at) => play('drum', { at, vol: 1 });
export const playBow = () => {
  play('bow', { vol: 0.9 });
  return play('arrow-hit', { vol: 0.8, delay: 0.42 });
};
export const playDoor = (at) => play('door', { at, vol: 0.9 });
let stepH = null;
/** Алхам: өртөө хооронд явах үед (улирлаар өвс/цас) */
export function playSteps(snow, dur = 1.6) {
  stepH?.then((h) => h?.stop(0.3));
  stepH = play(snow ? 'step-snow' : 'step-grass', { vol: 0.5, offset: Math.random() * 1.5 });
  setTimeout(() => stepH?.then((h) => h?.stop(0.4)), dur * 1000);
}
/** Амьтны дуу: төрлөөр */
const ANIMAL = {
  horse: ['horse', 'horse-snort'],
  takhi: ['horse-snort', 'horse'],
  sheep: ['sheep'],
  goat: ['goat'],
  camel: ['camel'],
  cow: ['yak'],
  dog: ['dog'],
  deer: ['reindeer'],
};
export function playAnimal(type, at, vol = 1) {
  const l = ANIMAL[type];
  if (!l) return null;
  return play(l[Math.random() < 0.7 ? 0 : l.length - 1], { at, vol, jitter: 0.1, ref: 5 });
}
export const hasAnimalSound = (type) => !!ANIMAL[type];

// ---------- Placeholder (synth): морин хуур, ятга — CREDITS.md «Placeholder» ----------
const PENTA = [196, 220, 247, 294, 330, 392, 440, 494, 587, 659];
function bowed(freq, start, dur, vol = 0.16) {
  const a = ac();
  const o = a.createOscillator();
  o.type = 'sawtooth';
  o.frequency.value = freq;
  const vib = a.createOscillator();
  vib.frequency.value = 5.5;
  const vibG = a.createGain();
  vibG.gain.value = freq * 0.012;
  vib.connect(vibG).connect(o.frequency);
  const f = a.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 1400;
  f.Q.value = 2;
  const g = a.createGain();
  g.gain.setValueAtTime(0, start);
  g.gain.linearRampToValueAtTime(vol, start + 0.12);
  g.gain.setValueAtTime(vol, start + dur - 0.15);
  g.gain.linearRampToValueAtTime(0, start + dur);
  o.connect(f).connect(g).connect(bus.sfx);
  o.start(start);
  vib.start(start);
  o.stop(start + dur + 0.05);
  vib.stop(start + dur + 0.05);
}
function pluck(freq, start, dur = 1.2, vol = 0.2) {
  const a = ac();
  const o = a.createOscillator();
  o.type = 'triangle';
  o.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  o.connect(g).connect(bus.sfx);
  o.start(start);
  o.stop(start + dur);
}
/** PLACEHOLDER «morin-khuur»: бичлэг олдох хүртэл */
export function playMorinKhuur(notes) {
  if (!ready()) return;
  let t = ac().currentTime + 0.05;
  const tune = notes || [
    [3, 0.6],
    [4, 0.4],
    [5, 0.9],
    [4, 0.4],
    [3, 0.5],
    [2, 0.5],
    [3, 1.4],
    [5, 0.5],
    [6, 0.5],
    [5, 0.6],
    [4, 0.4],
    [3, 1.6],
  ];
  for (const [n, d] of tune) {
    bowed(PENTA[n], t, d + 0.05);
    t += d;
  }
}
/** PLACEHOLDER «morin-khuur»: гар оролцооны нэг нот (actions.js) */
export function bowNote(freq, dur = 0.55) {
  if (!ready()) return;
  bowed(freq, ac().currentTime + 0.01, dur, 0.16);
}
/** PLACEHOLDER «yatga» */
export function playYatga() {
  if (!ready()) return;
  const t = ac().currentTime + 0.02;
  PENTA.forEach((f, i) => pluck(f * 2, t + i * 0.07, 1.4, 0.12));
}
