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
  try { localStorage.setItem(key, value); } catch { /* хадгалах боломжгүй — үргэлжлүүлнэ */ }
}

const SAVE_KEY = 'mongol-ayan-progress';
const FOUND_KEY = 'mongol-ayan-found';
const NAME_KEY = 'mongol-ayan-name';

const asSet = (v) => new Set(Array.isArray(v) ? v : []);
export const done = asSet(readJSON(SAVE_KEY, []));
export const found = asSet(readJSON(FOUND_KEY, []));
export const saveDone = () => write(SAVE_KEY, JSON.stringify([...done]));
export const saveFound = () => write(FOUND_KEY, JSON.stringify([...found]));
export function loadName() {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
}
export const saveName = (v) => write(NAME_KEY, v);

// Дуу: анхдагчаар асаалттай, гэхдээ анхны даралт хүртэл чимээгүй (audio.js — unlock). Унтраавал санана.
const SOUND_KEY = 'mongol-ayan-sound';
export function loadSoundOn() {
  try { return localStorage.getItem(SOUND_KEY) !== '0'; } catch { return true; }
}
export const saveSoundOn = (on) => write(SOUND_KEY, on ? '1' : '0');
