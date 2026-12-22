// Өдрийн цаг, улирал, цаг агаар — three.js-гүй (2D горим ч ашиглана).
import { tr } from './i18n.js';
// Анхдагч нь Улаанбаатарын бодит цаг, огноо (UTC+8). Хэрэглэгч тохиргооноос сольж болно (зөвхөн энэ удаад).

const UB = { lat: 47.92, lon: 106.92, tz: 8 };
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
const T = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tr(v)]));
export const SEASON_NAMES = T({ spring: 'env.spring', summer: 'env.summer', autumn: 'env.autumn', winter: 'env.winter' });
const WEATHERS = ['clear', 'rain', 'snow', 'storm', 'dust'];
export const WEATHER_NAMES = T({ clear: 'env.clear', rain: 'env.rain', snow: 'env.snow', storm: 'env.blizzard', dust: 'env.dust' });
export const PHASE_NAMES = T({
  dawn: 'env.dawn',
  morning: 'env.morning',
  noon: 'env.midday',
  afternoon: 'env.afternoon',
  dusk: 'env.sunset',
  night: 'env.night',
});
// Улирал бүрийн цаг агаар (автомат үед боломжтой нь)
export const SEASON_WEATHER = {
  spring: ['clear', 'dust', 'snow', 'rain'],
  summer: ['clear', 'rain'],
  autumn: ['clear', 'rain', 'snow'],
  winter: ['clear', 'snow', 'storm'],
};

/** Улаанбаатарын одоогийн огноо, цаг: { year, month (1–12), day, doy, hour (бутархай) } */
function ubNow(d = new Date()) {
  const t = new Date(d.getTime() + UB.tz * 3600e3);
  const y = t.getUTCFullYear();
  const doy = Math.floor((Date.UTC(y, t.getUTCMonth(), t.getUTCDate()) - Date.UTC(y, 0, 0)) / 86400e3);
  return {
    year: y,
    month: t.getUTCMonth() + 1,
    day: t.getUTCDate(),
    doy,
    hour: t.getUTCHours() + t.getUTCMinutes() / 60 + t.getUTCSeconds() / 3600,
  };
}

/** Монголын улирал: хавар 3–5, зун 6–8, намар 9–11, өвөл 12–2 сар */
function seasonOf(month) {
  return month >= 3 && month <= 5 ? 'spring' : month <= 8 && month >= 6 ? 'summer' : month >= 9 && month <= 11 ? 'autumn' : 'winter';
}
// Улирал гараар сонгоход нарны замыг тооцох төлөөлөх өдөр (жилийн хэд дэх өдөр)
const SEASON_DOY = { spring: 105, summer: 196, autumn: 288, winter: 15 };

/**
 * Нарны байрлал (NOAA-ийн хялбаршуулсан томьёо), Улаанбаатарт.
 * Буцаана: { elevation, azimuth } градусаар; azimuth: 0 = хойд, 90 = зүүн, 180 = өмнөд.
 */
export function sunPosition(doy, hour) {
  const rad = Math.PI / 180;
  const g = ((2 * Math.PI) / 365) * (doy - 1 + (hour - 12) / 24);
  const eqt =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const tst = hour * 60 + eqt + 4 * UB.lon - 60 * UB.tz;
  const ha = (tst / 4 - 180) * rad;
  const lat = UB.lat * rad;
  const cosZ = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(ha);
  const el = 90 - Math.acos(Math.min(1, Math.max(-1, cosZ))) / rad;
  const az = (Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat)) / rad + 180 + 360) % 360;
  return { elevation: el, azimuth: az, noon: 12 - (eqt + 4 * UB.lon - 60 * UB.tz) / 60 };
}

/** Өдрийн үе: нарны өндөр ба үдээс өмнө/хойноор */
function phaseOf(elevation, hour, noon) {
  if (elevation < -6) return 'night';
  const am = hour < noon;
  if (elevation < 6) return am ? 'dawn' : 'dusk';
  if (Math.abs(hour - noon) < 1.5) return 'noon';
  if (am) return 'morning';
  return elevation < 10 ? 'dusk' : 'afternoon';
}

// Өдөр бүр өөр боловч тогтвортой «санамсаргүй» тоо
const dayRand = (doy, year, k = 0) => {
  const x = Math.sin(doy * 12.9898 + year * 78.233 + k * 37.719) * 43758.5453;
  return x - Math.floor(x);
};
/** Автомат цаг агаар: улирал, өдрөөр (тухайн өдөр хэнд ч ижил) */
function autoWeather(season, doy, year) {
  const r = dayRand(doy, year);
  if (season === 'summer') return r < 0.3 ? 'rain' : 'clear';
  if (season === 'spring') return r < 0.25 ? 'dust' : r < 0.35 ? 'snow' : 'clear';
  if (season === 'autumn') return r < 0.15 ? 'rain' : r < 0.22 ? 'snow' : 'clear';
  return r < 0.3 ? 'snow' : r < 0.4 ? 'storm' : 'clear';
}

// Хэрэглэгчийн сонголт (зөвхөн энэ удаад: дахин ирэхэд бодит цаг руу буцна)
export const envPref = { time: 'real', season: 'auto', weather: 'auto' };
// Хаягаар урьдчилан сонгох: ?season=winter&hour=13.5&weather=snow (зургийн горим, шалгалтад)
try {
  const q = new URLSearchParams(location.search);
  if (SEASONS.includes(q.get('season'))) envPref.season = q.get('season');
  if (q.get('hour') && isFinite(+q.get('hour'))) envPref.time = ((+q.get('hour') % 24) + 24) % 24;
  if (WEATHERS.includes(q.get('weather'))) envPref.weather = q.get('weather');
} catch {
  /* server/test */
}

/** Одоогийн нөхцөл: { season, hour, doy, sun, phase, weather, real } */
export function resolveEnv(pref = envPref, now = ubNow()) {
  const season = pref.season === 'auto' ? seasonOf(now.month) : pref.season;
  const doy = pref.season === 'auto' ? now.doy : SEASON_DOY[season];
  const hour = pref.time === 'real' ? now.hour : pref.time;
  const sun = sunPosition(doy, hour);
  const weather = pref.weather === 'auto' ? autoWeather(season, now.doy, now.year) : pref.weather;
  return { season, hour, doy, sun, phase: phaseOf(sun.elevation, hour, sun.noon), weather, real: pref.time === 'real' };
}

export const fmtHour = (h) => {
  const m = Math.round((((h % 24) + 24) % 24) * 60);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
