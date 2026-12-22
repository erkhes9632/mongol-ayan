// Дууны жагсаалт: бүгд Freesound дээрх CC0 БИЧЛЭГ (synth биш). Эх сурвалж бүрийг CREDITS.md-д.
// Татах: node tools/fetch-sounds.mjs  → assets-src/sfx/<id>.mp3 (Freesound-ийн HQ preview, нэвтрэлтгүй)
// Бэлдэх: node tools/build-sounds.mjs → public/sfx/<нэр>.{ogg,mp3} (Opus + MP3 нөөц, mono, жижиг)
//
// Талбар:
//   id     — Freesound дугаар         who  — зохиогч     what — товч тайлбар
//   kind   — 'bed' (давтагдах орчин, crossfade-тай давталт) | 'shot' (нэг удаагийн)
//   at     — эхлэх секунд; 'auto' = хамгийн чанга хэсгийн эхэнд (shot), хамгийн тогтвортой хэсэг (bed)
//   dur    — урт (секунд)           hp/lp — шүүлтүүр (Гц)     gain — нэмэлт (dB), loudnorm-ийн дараа
//   stereo — bed-д стерео үлдээх
export const SOUNDS = {
  // ---------- Орчин (bed) ----------
  'amb-day': {
    id: 644915,
    who: 'ocean.in.a.drop',
    what: 'Тал хээрийн салхи, шувуу (Юньнань, өндөрлөг тал)',
    kind: 'bed',
    at: 'auto',
    dur: 36,
    hp: 60,
    stereo: true,
  },
  'amb-lark': { id: 387426, who: 'Kinoton', what: 'Болжмор жиргэх', kind: 'bed', at: 'auto', dur: 30, hp: 600, stereo: false },
  'amb-dry': {
    id: 620099,
    who: 'szelestamas',
    what: 'Задгай талбайн салхи, хуурай өвс',
    kind: 'bed',
    at: 'auto',
    dur: 36,
    hp: 50,
    stereo: true,
  },
  'amb-night': { id: 522299, who: 'Defelozedd94', what: 'Шөнийн царцаа', kind: 'bed', at: 'auto', dur: 30, hp: 900, stereo: true },
  'amb-winter': {
    id: 460506,
    who: 'be_a_hero_not_a_patriot',
    what: 'Өвлийн салхи, жижиг гэр (юрт)-ийн эсгий намирах',
    kind: 'bed',
    at: 'auto',
    dur: 40,
    hp: 40,
    stereo: true,
  },
  'amb-storm': { id: 117513, who: 'klangfabrik', what: 'Өвлийн хүчтэй салхи', kind: 'bed', at: 'auto', dur: 36, hp: 40, stereo: true },
  'amb-rain': {
    id: 736847,
    who: 'bruno.auzet',
    what: 'Монгол гэр дээр бороо (алсын аянга)',
    kind: 'bed',
    at: 'auto',
    dur: 40,
    hp: 50,
    stereo: true,
  },
  'amb-dust': { id: 438877, who: 'craigsmith', what: 'Шороон шуурга', kind: 'bed', at: 'auto', dur: 30, hp: 80, stereo: true },
  fire: { id: 532191, who: 'mcmikai', what: 'Зуухны гал', kind: 'bed', at: 'auto', dur: 20, hp: 80 },
  flag: { id: 154794, who: 'felix.blume', what: 'Салхинд намирах туг (Атлас уул)', kind: 'bed', at: 'auto', dur: 16, hp: 120 },
  // ---------- Амьтан (shot) ----------
  horse: { id: 437110, who: 'craigsmith', what: 'Адуу янцгаах', kind: 'shot', at: 'auto', dur: 2.6 },
  'horse-snort': { id: 538697, who: 'bruno.auzet', what: 'Адуу пургих', kind: 'shot', at: 'auto', dur: 1.8 },
  hooves: { id: 564628, who: 'D4XX', what: 'Давхих туурай', kind: 'shot', at: 'auto', dur: 3.5 },
  sheep: { id: 362283, who: 'zachrau', what: 'Хонь майлах', kind: 'shot', at: 'auto', dur: 1.6 },
  goat: { id: 581240, who: 'Kinoton', what: 'Ямаа майлах', kind: 'shot', at: 'auto', dur: 1.4 },
  camel: { id: 385912, who: 'Pól', what: 'Тэмээ буйлах', kind: 'shot', at: 'auto', dur: 2.4 },
  yak: { id: 834331, who: 'ali.g', what: 'Сарлагийн дуу (Киргиз, Алай уул)', kind: 'shot', at: 'auto', dur: 2.0 },
  dog: { id: 54545, who: 'Heigh-hoo', what: 'Алсад нохой хуцах', kind: 'shot', at: 'auto', dur: 2.2, hp: 200 },
  reindeer: { id: 758377, who: 'thabigm', what: 'Цаа буга', kind: 'shot', at: 'auto', dur: 1.6 },
  wolf: { id: 500646, who: 'betchkal', what: 'Ганц чоно улих (алс)', kind: 'shot', at: 'auto', dur: 9, hp: 150 },
  geese: { id: 425488, who: 'EpicWizard', what: 'Нүүдлийн галуу', kind: 'shot', at: 'auto', dur: 6, hp: 300 },
  // ---------- Эд зүйл, үйлдэл ----------
  door: { id: 219499, who: 'JarredGibb', what: 'Модон хаалганы хяхнаа', kind: 'shot', at: 0, dur: 1.0 },
  shagai: {
    id: 147531,
    who: 'Zaxtor99',
    what: 'Модон ширээнд шоо тусах «тог» (шагай цуглуулах)',
    kind: 'shot',
    at: 'auto',
    dur: 0.3,
    fade: 0.12,
  },
  'shagai-roll': { id: 485950, who: 'aunrea', what: 'Шоо модон ширээн дээр өнхрөх', kind: 'shot', at: 'auto', dur: 1.6 },
  bow: { id: 384917, who: 'Ali_6868', what: 'Нум тавих', kind: 'shot', at: 'auto', dur: 0.9 },
  'arrow-hit': { id: 534956, who: 'JoeDinesSound', what: 'Сум модонд тусах', kind: 'shot', at: 'auto', dur: 0.8 },
  'step-grass': { id: 521587, who: 'Fission9', what: 'Өвсөн дээрх алхам', kind: 'shot', at: 0, dur: 4.4 },
  'step-snow': { id: 543385, who: 'alexo400', what: 'Цасан дээрх алхам', kind: 'shot', at: 0, dur: 5.1 },
  drum: { id: 345636, who: 'cabled_mess', what: 'Нэг талт арьсан хэнгэрэг (frame drum)', kind: 'shot', at: 'auto', dur: 1.4 },
  whoosh: {
    id: 620099,
    who: 'szelestamas',
    what: 'Салхины сэвэлзээ (камер нисэх)',
    kind: 'shot',
    at: 'auto',
    dur: 1.8,
    fade: 1.0,
    hp: 120,
    gain: -6,
  },
  khoomii: { id: 240916, who: 'nemaavla', what: 'Хөөмий (бичлэг)', kind: 'shot', at: 'auto', dur: 3.2, fade: 0.9 },
  // ---------- UI (зөөлөн, нэг маягийн: мод, яс) ----------
  'ui-tap': {
    id: 676457,
    who: 'NearTheAtmoshphere',
    what: 'Хоёр модон хэсэг мөргөлдөх',
    kind: 'shot',
    at: 'auto',
    dur: 0.1,
    lp: 6000,
    gain: -8,
    fade: 0.04,
  },
  'ui-knock': {
    id: 629987,
    who: 'Flem0527',
    what: 'Модон хаалга тогших (буруу хариулт, зөөлөн)',
    kind: 'shot',
    at: 'auto',
    dur: 0.2,
    lp: 2500,
    gain: -6,
    fade: 0.08,
  },
};

// Олдоогүй тул нэртэй placeholder (кодоор synth): CREDITS.md «Placeholder»-ийг үз
export const PLACEHOLDERS = {
  yatga: 'Ятгын чөлөөт лицензтэй бичлэг олдсонгүй (зөвхөн дээрх sound check). Synth-ээр түр орлуулсан.',
  'morin-khuur':
    'Чөлөөт лицензтэй цэвэр морин хуурын бичлэг олдсонгүй (Freesound CC0-д зөвхөн хөл хөдөлгөөнтэй ресторанд хийсэн sound check бий: #856210). Web Audio synth-ээр түр орлуулсан.',
};
