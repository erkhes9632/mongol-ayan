// Өртөөний агуулга одоогийн хэлээр. Текст нь i18n/content-mn.js (эх сурвалж) ба content-en.js-д.
import { isEN } from './i18n.js';
import { MN } from './i18n/content-mn.js';
import { EN } from './i18n/content-en.js';

// Англи: бүтэц ижил, зөвхөн текст солигдоно (монгол бичиг хэвээр)
export const stations = isEN
  ? MN.map((s) => ({ ...s, ...EN[s.id], script: s.script && { ...s.script, ...(EN[s.id]?.script || {}) } }))
  : MN;
