// assets-src/sfx/<id>.mp3 → public/sfx/<нэр>.ogg (Opus) + .mp3 (нөөц, Safari-ийн хуучин хувилбар)
// Shot: хамгийн чанга үйл явдлын эхнээс тайрна. Bed: хамгийн тогтвортой хэсгийг сонгож, төгсгөлийг
// эхэнд нь 2 секундээр (тэнцүү чадлын муруй) хольж тасралтгүй давталт болгоно. Чанга сулыг RMS-ээр тэгшилнэ.
// Шаардлага: ffmpeg (brew install ffmpeg)
import { execFileSync } from 'child_process';
import { mkdirSync, statSync, writeFileSync } from 'fs';
import { SOUNDS } from './sounds.mjs';

const only = process.argv.slice(2);
const SR = 16000; // шинжилгээний давтамж
mkdirSync('public/sfx', { recursive: true });
const ff = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 1 << 30 });

function decode(file) {
  const buf = ff(['-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-']);
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}
function frames(x, win) {
  const n = Math.floor(x.length / win),
    r = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < win; k++) {
      const v = x[i * win + k];
      s += v * v;
    }
    r[i] = Math.sqrt(s / win);
  }
  return r;
}
function pickShot(x) {
  // Хамгийн чанга цэгийг олоод, түүний эхлэл (onset) рүү ухарна — үйл явдал клипийн эхэнд байна
  const e = frames(x, SR / 100); // 10 мс
  let pk = 0;
  for (let i = 1; i < e.length; i++) if (e[i] > e[pk]) pk = i;
  let on = pk;
  for (let i = pk; i > Math.max(0, pk - 60); i--) {
    if (e[i] < e[pk] * 0.12) {
      on = i;
      break;
    }
    on = i;
  }
  return Math.max(0, (on - 3) / 100);
}
function pickBed(x, len) {
  const win = SR / 4,
    e = frames(x, win); // 250 мс
  const W = Math.round(len * 4);
  if (e.length <= W) return 0;
  const sorted = [...e].sort((a, b) => a - b),
    med = sorted[sorted.length >> 1];
  let best = 0,
    bs = Infinity;
  for (let i = 0; i + W <= e.length; i += 2) {
    let m = 0,
      mx = 0;
    for (let k = 0; k < W; k++) {
      m += e[i + k];
      mx = Math.max(mx, e[i + k]);
    }
    m /= W;
    let v = 0;
    for (let k = 0; k < W; k++) v += (e[i + k] - m) ** 2;
    const cv = Math.sqrt(v / W) / (m || 1e-9);
    const score = cv + Math.max(0, mx / m - 2.5) * 0.5 + (m < med * 0.6 ? 2 : 0);
    if (score < bs) {
      bs = score;
      best = i;
    }
  }
  return best / 4;
}
function levels(x, s, d) {
  const a = Math.floor(s * SR),
    b = Math.min(x.length, Math.floor((s + d) * SR));
  let pk = 0,
    ss = 0;
  for (let i = a; i < b; i++) {
    pk = Math.max(pk, Math.abs(x[i]));
    ss += x[i] * x[i];
  }
  return { peak: 20 * Math.log10(pk || 1e-9), rms: 20 * Math.log10(Math.sqrt(ss / Math.max(1, b - a)) || 1e-9) };
}

const XF = 2; // давталтын crossfade
const report = [];
for (const [name, s] of Object.entries(SOUNDS)) {
  if (only.length && !only.includes(name)) continue;
  const src = `assets-src/sfx/${s.id}.mp3`;
  const x = decode(src);
  const total = x.length / SR;
  const bed = s.kind === 'bed';
  const len = Math.min(s.dur, total - (bed ? XF + 0.1 : 0));
  let at = s.at === 'auto' ? (bed ? pickBed(x, len + XF) : pickShot(x, len)) : s.at;
  at = Math.max(0, Math.min(at, total - len - (bed ? XF : 0)));
  // Тэгшилгээ: shot −18 dBFS RMS, bed −26; оргил −1 dBFS-ээс хэтрэхгүй
  const lv = levels(x, at, len);
  const target = bed ? -26 : -18;
  const gain = Math.min(target - lv.rms, -1 - lv.peak) + (s.gain || 0);
  const pre = [s.hp && `highpass=f=${s.hp}`, s.lp && `lowpass=f=${s.lp}`, `volume=${gain.toFixed(2)}dB`].filter(Boolean).join(',');
  const ch = bed && s.stereo ? 2 : 1;
  let filter;
  if (bed) {
    filter =
      `[0:a]atrim=start=${at}:end=${at + len + XF},asetpts=PTS-STARTPTS,${pre}[s];[s]asplit=3[a][b][c];` +
      `[a]atrim=0:${XF},asetpts=PTS-STARTPTS,afade=t=in:d=${XF}:curve=qsin[h];` +
      `[b]atrim=${len}:${len + XF},asetpts=PTS-STARTPTS,afade=t=out:d=${XF}:curve=qsin[t];` +
      `[c]atrim=${XF}:${len},asetpts=PTS-STARTPTS[m];[h][t]amix=inputs=2:normalize=0[x];[x][m]concat=n=2:v=0:a=1[out]`;
  } else {
    const fo = s.fade ?? Math.min(0.25, len * 0.3);
    filter = `[0:a]atrim=start=${at}:end=${at + len},asetpts=PTS-STARTPTS,${pre},afade=t=in:d=0.005,afade=t=out:st=${Math.max(0, len - fo)}:d=${fo}[out]`;
  }
  const base = ['-i', src, '-filter_complex', filter, '-map', '[out]', '-ac', String(ch), '-ar', '48000'];
  ff([...base, '-c:a', 'libopus', '-b:a', ch === 2 ? '48k' : bed ? '32k' : '40k', '-vbr', 'on', `public/sfx/${name}.ogg`]);
  ff([...base, '-c:a', 'libmp3lame', '-b:a', ch === 2 ? '80k' : '56k', `public/sfx/${name}.mp3`]);
  const kb = (f) => (statSync(f).size / 1024).toFixed(0);
  report.push(
    `${name.padEnd(12)} #${s.id} at ${at.toFixed(2)}s ${len.toFixed(1)}s gain ${gain.toFixed(1)}dB  ogg ${kb(`public/sfx/${name}.ogg`)}K mp3 ${kb(`public/sfx/${name}.mp3`)}K`,
  );
}
console.log(report.join('\n'));
// Ачаалах кодод урт, төрлийг өгнө (src/sound-list.json)
const list = Object.fromEntries(Object.entries(SOUNDS).map(([k, s]) => [k, s.kind]));
writeFileSync('src/sound-list.json', JSON.stringify(list, null, 1) + '\n');
