import { clamp } from './geography.js';

export const TOWN_SAVE_KEY = 'hollow-signal-level-3-town-life-v1';
export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
export const WEATHERS = ['sunny', 'rainy', 'foggy', 'windy', 'snowy'];
export const DAYS_PER_SEASON = 3;

const smooth = n => {
  const t = clamp(n, 0, 1);
  return t * t * (3 - 2 * t);
};

export function weatherForSeason(season, roll = 0.5) {
  if (season === 'winter') return roll < 0.45 ? 'snowy' : roll < 0.72 ? 'sunny' : roll < 0.88 ? 'foggy' : 'windy';
  if (season === 'spring') return roll < 0.52 ? 'sunny' : roll < 0.74 ? 'rainy' : roll < 0.88 ? 'windy' : 'foggy';
  if (season === 'summer') return roll < 0.62 ? 'sunny' : roll < 0.82 ? 'rainy' : roll < 0.92 ? 'windy' : 'foggy';
  return roll < 0.48 ? 'sunny' : roll < 0.70 ? 'windy' : roll < 0.86 ? 'rainy' : 'foggy';
}

export function createTownLife(saved = null) {
  const valid = saved && typeof saved === 'object' && !Array.isArray(saved);
  const seasonIndex = valid && Number.isInteger(saved.seasonIndex) ? ((saved.seasonIndex % 4) + 4) % 4 : 0;
  const day = valid && Number.isInteger(saved.day) && saved.day >= 1 ? saved.day : 1;
  const minuteOfDay = valid && Number.isFinite(saved.minuteOfDay)
    ? ((saved.minuteOfDay % 1440) + 1440) % 1440
    : 7 * 60 + 25;
  const weather = valid && WEATHERS.includes(saved.weather) ? saved.weather : 'sunny';
  const bikes = valid && Array.isArray(saved.bikes)
    ? saved.bikes.filter(b => b && Number.isFinite(b.x) && Number.isFinite(b.z)).map((b, i) => ({
      id: typeof b.id === 'string' ? b.id : `bike-${i}`,
      x: b.x,
      z: b.z,
      yaw: Number.isFinite(b.yaw) ? b.yaw : 0,
      color: Number.isFinite(b.color) ? b.color : 0x2c6869,
      speed: 0,
      steer: 0,
      wheelSpin: 0,
    }))
    : [];
  return {
    day,
    minuteOfDay,
    seasonIndex,
    weather,
    speed: 1,
    festivalOverride: valid && typeof saved.festivalOverride === 'boolean' ? saved.festivalOverride : null,
    festivalDay: valid && Number.isInteger(saved.festivalDay) ? saved.festivalDay : null,
    helpedDay: valid && Number.isInteger(saved.helpedDay) ? saved.helpedDay : null,
    helpedHana: !!(valid && saved.helpedHana),
    visits: valid && saved.visits && typeof saved.visits === 'object' ? { ...saved.visits } : {},
    usualOrder: valid && typeof saved.usualOrder === 'string' ? saved.usualOrder : null,
    finds: Array.isArray(valid && saved.finds) ? [...new Set(saved.finds)] : [],
    photos: Array.isArray(valid && saved.photos) ? [...new Set(saved.photos)] : [],
    fishCaught: valid && saved.fishCaught && typeof saved.fishCaught === 'object' ? { ...saved.fishCaught } : {},
    inventory: Array.isArray(valid && saved.inventory) ? [...saved.inventory] : [],
    arcadeBest: valid && Number.isFinite(saved.arcadeBest) ? saved.arcadeBest : 0,
    visitedDays: valid && saved.visitedDays && typeof saved.visitedDays === 'object' ? { ...saved.visitedDays } : {},
    seatedAt: null,
    cycling: false,
    bikes,
    bikesSeeded: bikes.length > 1,
    bike: bikes[0] || null,
    recentGreeting: null,
    lastNoticeSlot: null,
  };
}

export function townNow(life) {
  if (!life) return null;
  const minuteOfDay = ((life.minuteOfDay % 1440) + 1440) % 1440;
  const hour = minuteOfDay / 60;
  const season = SEASONS[((life.seasonIndex % 4) + 4) % 4];
  const day = life.day;
  const daylight = smooth((hour - 5.0) / 2.6) * (1 - smooth((hour - 17.0) / 2.6));
  const ds = (hour - 18.0) / 1.15;
  const dr = (hour - 5.9) / 1.0;
  const sunset = Math.exp(-(ds * ds));
  const sunrise = 0.72 * Math.exp(-(dr * dr));
  const dusk = clamp(Math.max(sunset, sunrise), 0, 1);
  const seasonDay = (day - 1) % DAYS_PER_SEASON;
  const scheduledFestival = (season === 'summer' && seasonDay === 1) || (season === 'autumn' && seasonDay === 2);
  const festival = typeof life.festivalOverride === 'boolean' ? life.festivalOverride : scheduledFestival;
  const festivalAftermath = life.festivalDay != null && day >= life.festivalDay && day - life.festivalDay <= 3;
  return {
    day,
    hour,
    minuteOfDay,
    season,
    weather: life.weather,
    daylight,
    dusk,
    festival,
    festivalAftermath,
    helpedDay: life.helpedDay,
    finds: life.finds || [],
  };
}

export function townPeriodLabel(hour) {
  if (hour >= 5 && hour < 7) return 'Early Dawn';
  if (hour >= 7 && hour < 10) return 'Morning';
  if (hour >= 10 && hour < 15) return 'Midday';
  if (hour >= 15 && hour < 18) return 'Afternoon';
  if (hour >= 18 && hour < 20) return 'Sunset';
  if (hour >= 20 && hour < 23) return 'Evening';
  return 'Midnight';
}

export function formatClock(minuteOfDay) {
  const total = Math.floor(((minuteOfDay % 1440) + 1440) % 1440);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function advanceTownClock(game, minutes) {
  const life = game?.life;
  if (!life) return null;
  let next = life.minuteOfDay + minutes;
  while (next >= 1440) {
    next -= 1440;
    life.day += 1;
    if ((life.day - 1) % DAYS_PER_SEASON === 0) {
      life.seasonIndex = (life.seasonIndex + 1) % 4;
    }
    life.festivalOverride = null;
    const season = SEASONS[life.seasonIndex];
    const roll = typeof game.random === 'function' ? game.random() : 0.45;
    life.weather = weatherForSeason(season, roll);
  }
  life.minuteOfDay = next;
  const now = townNow(life);
  if (now.festival && now.hour >= 17) {
    life.festivalDay = life.day;
  }
  return now;
}

export function setTownPreset(game, { hour, season, weather, festival } = {}) {
  const life = game?.life;
  if (!life) return null;
  if (Number.isFinite(hour)) life.minuteOfDay = ((hour * 60) % 1440 + 1440) % 1440;
  if (season && SEASONS.includes(season)) life.seasonIndex = SEASONS.indexOf(season);
  if (weather && WEATHERS.includes(weather)) life.weather = weather;
  if (typeof festival === 'boolean') {
    life.festivalOverride = festival;
    if (festival) life.festivalDay = life.day;
  }
  const now = townNow(life);
  if (now.festival && now.hour >= 17) life.festivalDay = life.day;
  return now;
}

export function updateTownLife(game, dt) {
  const life = game?.life;
  if (!life || game.phase !== 'playing') return null;
  const now = advanceTownClock(game, dt * (life.speed || 1));
  if (life.recentGreeting && game.elapsed >= life.recentGreeting.until) {
    life.recentGreeting = null;
  }
  return now;
}

export function isValidTownSave(saved) {
  return !!saved && saved.version === 'town-life-1'
    && Number.isInteger(saved.day) && saved.day >= 1
    && Number.isFinite(saved.minuteOfDay)
    && Number.isInteger(saved.seasonIndex)
    && WEATHERS.includes(saved.weather)
    && saved.player && Number.isFinite(saved.player.x) && Number.isFinite(saved.player.z);
}

export function saveTownLife(game) {
  const life = game?.life;
  if (!life) return null;
  return {
    version: 'town-life-1',
    day: life.day,
    minuteOfDay: life.minuteOfDay,
    seasonIndex: life.seasonIndex,
    weather: life.weather,
    festivalOverride: life.festivalOverride,
    festivalDay: life.festivalDay,
    helpedDay: life.helpedDay,
    helpedHana: life.helpedHana,
    visits: { ...life.visits },
    usualOrder: life.usualOrder,
    finds: [...life.finds],
    photos: [...life.photos],
    fishCaught: { ...life.fishCaught },
    inventory: [...life.inventory],
    arcadeBest: life.arcadeBest,
    visitedDays: { ...life.visitedDays },
    bikes: Array.isArray(life.bikes) ? life.bikes.map(({ id, x, z, yaw, color }) => ({ id, x, z, yaw, color })) : [],
    player: {
      x: game.player.x,
      z: game.player.z,
      yaw: game.player.yaw,
      pitch: game.player.pitch,
      towerY: game.player.towerY,
    },
  };
}
