// Бүх дууг WebAudio-гоор кодоор үүсгэнэ (гаднаас аудио файл хэрэггүй).
let ctx = null;
let muted = true; // анхдагчаар унтраалттай (app.js хэрэглэгчийн сонголтыг тохируулна)

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

// Монгол пентатоник (до-ре-ми-соль-ля)
const PENTA = [196, 220, 247, 294, 330, 392, 440, 494, 587, 659];

// Морин хуурын нумтай чавхдасны дуу: sawtooth + шүүлтүүр + вибрато
function bowed(freq, start, dur, vol = 0.18) {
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
  o.connect(f).connect(g).connect(a.destination);
  o.start(start); vib.start(start);
  o.stop(start + dur + 0.05); vib.stop(start + dur + 0.05);
}

function pluck(freq, start, dur = 1.2, vol = 0.2, type = 'triangle') {
  const a = ac();
  const o = a.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = a.createGain();
  g.gain.setValueAtTime(vol, start);
  g.gain.exponentialRampToValueAtTime(0.001, start + dur);
  o.connect(g).connect(a.destination);
  o.start(start);
  o.stop(start + dur);
}

export function playMorinKhuur() {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + 0.05;
  // [нотын индекс, үргэлжлэх хугацаа]
  const tune = [[3, 0.6], [4, 0.4], [5, 0.9], [4, 0.4], [3, 0.5], [2, 0.5], [3, 1.4], [5, 0.5], [6, 0.5], [5, 0.6], [4, 0.4], [3, 1.6]];
  let time = t;
  for (const [n, d] of tune) {
    bowed(PENTA[n], time, d + 0.05);
    time += d;
  }
}

export function playYatga() {
  if (muted) return;
  const t = ac().currentTime + 0.02;
  PENTA.forEach((f, i) => pluck(f * 2, t + i * 0.07, 1.4, 0.12));
}

export function playDrum() {
  if (muted) return;
  const a = ac();
  const t = a.currentTime + 0.01;
  for (let k = 0; k < 3; k++) {
    const s = t + k * 0.28;
    const o = a.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, s);
    o.frequency.exponentialRampToValueAtTime(50, s + 0.3);
    const g = a.createGain();
    g.gain.setValueAtTime(0.5, s);
    g.gain.exponentialRampToValueAtTime(0.001, s + 0.45);
    o.connect(g).connect(a.destination);
    o.start(s); o.stop(s + 0.5);
  }
}

export function playCorrect() {
  if (muted) return;
  const t = ac().currentTime + 0.01;
  pluck(587, t, 0.5, 0.15, 'sine');
  pluck(880, t + 0.1, 0.7, 0.15, 'sine');
}

export function playWrong() {
  if (muted) return;
  const t = ac().currentTime + 0.01;
  pluck(180, t, 0.35, 0.15, 'square');
}

export function playReward() {
  if (muted) return;
  const t = ac().currentTime + 0.01;
  [392, 494, 587, 784, 988].forEach((f, i) => pluck(f, t + i * 0.09, 0.9, 0.13, 'sine'));
}

export function playWhoosh() {
  if (muted) return;
  const a = ac();
  const t = a.currentTime;
  const len = 0.6;
  const buf = a.createBuffer(1, a.sampleRate * len, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(400, t);
  f.frequency.exponentialRampToValueAtTime(2000, t + len);
  const g = a.createGain();
  g.gain.value = 0.12;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

export function playClick() {
  if (muted) return;
  pluck(660, ac().currentTime, 0.12, 0.08, 'sine');
}

// Товч дарах — богино, зөөлөн «тог»
export function playTap() {
  if (muted) return;
  const a = ac(), t = a.currentTime;
  const o = a.createOscillator(), g = a.createGain();
  o.type = 'triangle';
  o.frequency.setValueAtTime(520, t);
  o.frequency.exponentialRampToValueAtTime(300, t + 0.06);
  g.gain.setValueAtTime(0.07, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  o.connect(g).connect(a.destination);
  o.start(t); o.stop(t + 0.1);
}

// Шагай унах — ясны хуурай «тас»: шүүсэн шуугиан + богино резонанс, хоёр удаа ойно
export function playShagai() {
  if (muted) return;
  const a = ac(), t0 = a.currentTime + 0.01;
  const hit = (t, vol) => {
    const len = 0.05;
    const buf = a.createBuffer(1, Math.ceil(a.sampleRate * len), a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = 2400; f.Q.value = 6;
    const g = a.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  };
  hit(t0, 0.6); hit(t0 + 0.11, 0.35); hit(t0 + 0.18, 0.18);
}
