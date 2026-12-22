// Амжилтууд: явцаас (store.js) бодож гаргана. Дэлгэц нь ui/journey.js.
import { stations } from './content.js';
import { done, found, acts, visited, moments } from './store.js';
import { SEASONS } from './env.js';

/** secrets — энэ горимд цуглуулж болох ✦-ийн тоо (2D-д 0) → [{ id, title, text, n, of, ok }] */
export function achievements(secrets) {
  const all = stations.length;
  const list = [
    { id: 'route', title: 'journey.tenStations', text: 'journey.visitEveryStation', n: visited.size, of: all },
    { id: 'hands', title: 'journey.skilledHands', text: 'journey.finishEveryActivity', n: acts.size, of: all },
    { id: 'quiz', title: 'journey.tenShagai', text: 'journey.answerEveryQuizPerfectly', n: done.size, of: all },
    {
      id: 'secrets',
      title: 'journey.sharpEyes',
      text: secrets ? 'journey.findEverySecret' : 'journey.secretsAreIn3d',
      n: found.size,
      of: secrets,
    },
    {
      id: 'seasons',
      title: 'journey.fourSeasons',
      text: 'journey.travelInAllSeasons',
      n: SEASONS.filter((s) => moments.has(s)).length,
      of: 4,
    },
    { id: 'night', title: 'journey.nightRider', text: 'journey.travelAtNight', n: moments.has('night') ? 1 : 0, of: 1 },
  ];
  return list.map((a) => ({ ...a, ok: a.of > 0 && a.n >= a.of }));
}
