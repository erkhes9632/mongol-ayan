// localStorage-д аюулгүй хадгалах (private горим, хаалттай storage үед алдаа гаргахгүй)
function readJSON(key, def) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? def : JSON.parse(v);
  } catch {
    return def;
  }
}
function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* хадгалах боломжгүй — үргэлжлүүлнэ */
  }
}

const SAVE_KEY = 'mongol-ayan-progress';
const FOUND_KEY = 'mongol-ayan-found';
const NAME_KEY = 'mongol-ayan-name';
const ACT_KEY = 'mongol-ayan-actions';
const VISIT_KEY = 'mongol-ayan-visited';
const MOMENT_KEY = 'mongol-ayan-moments';
const AWARD_KEY = 'mongol-ayan-awards';
const LAST_KEY = 'mongol-ayan-station';

const asSet = (v) => new Set(Array.isArray(v) ? v : []);
export const done = asSet(readJSON(SAVE_KEY, []));
export const found = asSet(readJSON(FOUND_KEY, []));
export const acts = asSet(readJSON(ACT_KEY, [])); // хийсэн гар оролцоо (өртөөний id)
export const visited = asSet(readJSON(VISIT_KEY, [])); // очсон өртөө
export const saveActs = () => write(ACT_KEY, JSON.stringify([...acts]));
export const saveVisited = () => write(VISIT_KEY, JSON.stringify([...visited]));
export const moments = asSet(readJSON(MOMENT_KEY, [])); // аялсан улирал ('spring'…) ба 'night'
export const awards = asSet(readJSON(AWARD_KEY, [])); // мэдэгдсэн амжилт (journey.js)
export const saveMoments = () => write(MOMENT_KEY, JSON.stringify([...moments]));
export const saveAwards = () => write(AWARD_KEY, JSON.stringify([...awards]));
/** Өмнө нь аялж байсан эсэх (нүүр хуудсанд «Үргэлжлүүлэх») */
export const hasProgress = () => done.size + acts.size + visited.size + found.size > 0;
/** Сүүлд үзэж байсан өртөөний id (дахин ороход, хэл солиход тэндээс үргэлжилнэ) */
export function loadLast() {
  try {
    return localStorage.getItem(LAST_KEY) || '';
  } catch {
    return '';
  }
}
export const saveLast = (id) => write(LAST_KEY, id);
export const saveDone = () => write(SAVE_KEY, JSON.stringify([...done]));
export const saveFound = () => write(FOUND_KEY, JSON.stringify([...found]));
/** «Шинээр эхлэх»: явцыг бүгдийг цэвэрлэнэ (нэр, хэл, дууны тохиргоо үлдэнэ) */
export function resetProgress() {
  for (const set of [done, found, acts, visited, moments, awards]) set.clear();
  saveDone();
  saveFound();
  saveActs();
  saveVisited();
  saveMoments();
  saveAwards();
  saveLast('');
}
export function loadName() {
  try {
    return localStorage.getItem(NAME_KEY) || '';
  } catch {
    return '';
  }
}
export const saveName = (v) => write(NAME_KEY, v);

// Дуу: анхдагчаар асаалттай, гэхдээ анхны даралт хүртэл чимээгүй (audio.js — unlock). Унтраавал санана.
const SOUND_KEY = 'mongol-ayan-sound';
export function loadSoundOn() {
  try {
    return localStorage.getItem(SOUND_KEY) !== '0';
  } catch {
    return true;
  }
}
export const saveSoundOn = (on) => write(SOUND_KEY, on ? '1' : '0');
