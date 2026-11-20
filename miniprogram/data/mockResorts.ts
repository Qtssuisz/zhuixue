import { DailyForecast, Resort } from '../models/types';
import { wgs84ToGcj02 } from '../utils/coords';
import { toDateKey } from '../utils/snow';
import { CatalogResort, RESORT_CATALOG } from './catalog';

/**
 * 由真实雪场目录构建雪场列表。
 * 预报为演示数据（未配置云开发时使用，页面标注「演示预报」）；
 * 雪况、缆车、雪道不编造：雪况标记为 demo（页面不显示），缆车/雪道为空。
 */
const DEMO_DAYS = 7;
const DEMO_SNOW_PATTERN_CM = [0, 2, 8, 4, 0, 1, 6, 12, 3, 0];

/** 由 id 得到稳定的伪随机偏移，让不同雪场的演示预报不同但每次一致 */
function stableOffset(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 997;
  return hash;
}

function buildDemoForecast(resort: CatalogResort, today: Date): DailyForecast[] {
  const offset = stableOffset(resort.id);
  const baseTemp = Math.round(-25 + (50 - resort.lat) * 0.8);
  return Array.from({ length: DEMO_DAYS }, (_unused, dayOffset) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + dayOffset);
    const swing = ((offset + dayOffset) % 3) - 1;
    return {
      date: toDateKey(date),
      snowfallCm: DEMO_SNOW_PATTERN_CM[(offset + dayOffset) % DEMO_SNOW_PATTERN_CM.length],
      tempMinC: baseTemp - 6 + swing,
      tempMaxC: baseTemp + 2 + swing,
      windKmh: 10 + ((offset + dayOffset * 7) % 25),
    };
  });
}

export function buildMockResorts(now: Date): Resort[] {
  const updatedAt = now.toISOString();
  return RESORT_CATALOG.map((entry) => {
    const { latitude, longitude } = wgs84ToGcj02(entry.lat, entry.lng);
    return {
      id: entry.id,
      name: entry.name,
      shortName: entry.shortName,
      region: entry.region,
      province: entry.province,
      latitude,
      longitude,
      snowDepthCm: 0,
      snowfall24hCm: 0,
      updatedAt,
      forecast: buildDemoForecast(entry, now),
      pastSnow: [],
      season: null,
      last24hCm: null,
      forecastSource: 'demo',
      forecastAttribution: null,
      forecastUpdatedAt: null,
      conditionsSource: 'demo',
      conditionsUpdatedAt: null,
      lifts: [],
      trails: [],
      webcams: [],
    };
  });
}
