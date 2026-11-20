/**
 * 每家雪场的海拔与多年平均降雪 → catalog/climate.json，再生成
 *   - miniprogram/data/climate.ts（雪场页展示：山脚 / 山顶海拔、雪季平均降雪）
 *   - server/forecast/sites.ts（云函数请求 Open-Meteo 时用的坐标与海拔）
 *
 * 海拔：雪道两端的 DEM 海拔（packageTrails/data/trailStats.ts），山脚取最低、山顶取最高；没有雪道数据的雪场为 null。
 * 平均降雪：Open-Meteo 历史再分析（ERA5），每个雪季 10 月 1 日至次年 4 月 30 日的降雪合计，取近 SEASONS 个雪季的平均。
 * 只需在数据更新时跑一次：node scripts/gen-climate.mts（需要能访问 archive-api.open-meteo.com）
 *   --offline：不联网，只用 catalog/climate.json 里已有的结果重新生成两个 TS 文件
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const SEASONS = 10;
const LAST_SEASON_START = 2015 + SEASONS - 1; // 2024-25 雪季

interface Site { id: string; lat: number; lng: number }
interface Climate { baseM: number | null; topM: number | null; forecastElevationM: number | null; avgSeasonSnowCm: number | null }

const catalogSrc = readFileSync(new URL('server/forecast/catalog.ts', root), 'utf8');
const SITES: Site[] = [...catalogSrc.matchAll(/\{ id: '([^']+)', lat: ([\d.]+), lng: ([\d.]+) \}/g)].map((m) => ({ id: m[1], lat: Number(m[2]), lng: Number(m[3]) }));
if (SITES.length < 30) throw new Error(`catalog parse failed: ${SITES.length} sites`);

const statsSrc = readFileSync(new URL('miniprogram/packageTrails/data/trailStats.ts', root), 'utf8');
const STATS = JSON.parse(statsSrc.slice(statsSrc.indexOf('= {') + 2, statsSrc.lastIndexOf('}') + 1)) as Record<string, { pistes: Record<string, { topM: number; bottomM: number }> }>;

function elevations(id: string): Pick<Climate, 'baseM' | 'topM' | 'forecastElevationM'> {
  const pistes = Object.values(STATS[id]?.pistes ?? {});
  if (pistes.length === 0) return { baseM: null, topM: null, forecastElevationM: null };
  const baseM = Math.min(...pistes.map((p) => p.bottomM));
  const topM = Math.max(...pistes.map((p) => p.topM));
  // 预报用山腰海拔：温度和雨雪分界按这个高度修正
  return { baseM, topM, forecastElevationM: Math.round((baseM + topM) / 2) };
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function seasonAverage(site: Site, elevation: number | null): Promise<number> {
  const url = new URL('https://archive-api.open-meteo.com/v1/archive');
  url.search = new URLSearchParams({
    latitude: String(site.lat), longitude: String(site.lng),
    start_date: `2015-10-01`, end_date: `${LAST_SEASON_START + 1}-04-30`,
    daily: 'snowfall_sum', timezone: 'Asia/Shanghai',
    ...(elevation === null ? {} : { elevation: String(elevation) }),
  }).toString();
  for (let attempt = 0; ; attempt += 1) {
    const res = await fetch(url);
    if (res.ok) {
      const body = await res.json() as { daily: { time: string[]; snowfall_sum: (number | null)[] } };
      const totals = new Map<number, number>();
      body.daily.time.forEach((date, i) => {
        const [y, m] = date.split('-').map(Number);
        if (m >= 5 && m <= 9) return; // 只算 10 月至次年 4 月
        const season = m >= 10 ? y : y - 1;
        totals.set(season, (totals.get(season) ?? 0) + (body.daily.snowfall_sum[i] ?? 0));
      });
      const seasons = [...totals.entries()].filter(([s]) => s >= 2015 && s <= LAST_SEASON_START).map(([, v]) => v);
      if (seasons.length !== SEASONS) throw new Error(`${site.id}: got ${seasons.length} seasons`);
      return Math.round(seasons.reduce((a, b) => a + b, 0) / SEASONS);
    }
    if (attempt >= 4) throw new Error(`${site.id}: archive http ${res.status} ${await res.text()}`);
    await pause(15000 * (attempt + 1)); // 触发限流时等一会儿
  }
}

const jsonPath = new URL('catalog/climate.json', root);
const previous: Record<string, Climate> = existsSync(jsonPath) ? JSON.parse(readFileSync(jsonPath, 'utf8')).resorts : {};
const offline = process.argv.includes('--offline');
const result: Record<string, Climate> = {};
for (const site of SITES) {
  const elev = elevations(site.id);
  const avg = offline ? previous[site.id]?.avgSeasonSnowCm ?? null : await seasonAverage(site, elev.forecastElevationM);
  result[site.id] = { ...elev, avgSeasonSnowCm: avg };
  if (!offline) { console.log(site.id, JSON.stringify(result[site.id])); await pause(1500); }
}

const note = `平均降雪：Open-Meteo 历史再分析（ERA5，© Copernicus / ECMWF，CC BY 4.0），2015—${LAST_SEASON_START + 1} 共 ${SEASONS} 个雪季（10 月至次年 4 月）的平均；海拔：雪道两端的 Copernicus DEM 海拔。`;
writeFileSync(jsonPath, `${JSON.stringify({ note, seasons: `2015–${LAST_SEASON_START + 1}`, resorts: result }, null, 2)}\n`);

writeFileSync(new URL('miniprogram/data/climate.ts', root), `// 自动生成，勿手改。来源：catalog/climate.json，生成：node scripts/gen-climate.mts
// ${note}

export interface ResortClimate {
  /** 雪道最低点海拔（米） */
  baseM: number | null;
  /** 雪道最高点海拔（米） */
  topM: number | null;
  /** 近年雪季（10 月至次年 4 月）平均降雪（cm） */
  avgSeasonSnowCm: number | null;
}

export const CLIMATE_SEASONS = '2015–${LAST_SEASON_START + 1}';

export const RESORT_CLIMATE: Readonly<Record<string, ResortClimate>> = {
${Object.entries(result).map(([id, c]) => `  '${id}': { baseM: ${c.baseM}, topM: ${c.topM}, avgSeasonSnowCm: ${c.avgSeasonSnowCm} },`).join('\n')}
};
`);

writeFileSync(new URL('server/forecast/sites.ts', root), `// 自动生成，勿手改。生成：node scripts/gen-climate.mts
// 云函数请求 Open-Meteo 时每家雪场用的海拔（米）：雪道山脚与山顶的中间；没有雪道数据时为 null（由 Open-Meteo 按地形自取）。

export const FORECAST_ELEVATION_M: Readonly<Record<string, number | null>> = {
${Object.entries(result).map(([id, c]) => `  '${id}': ${c.forecastElevationM},`).join('\n')}
};
`);
console.log(`climate: ${Object.keys(result).length} resorts`);
