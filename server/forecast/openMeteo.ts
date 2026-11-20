import { DailyForecast } from './contract';

/**
 * Open-Meteo：一次请求带上所有雪场的坐标（逗号分隔），返回按坐标顺序排列的数组。
 * 降雪 snowfall_sum 本身就是 cm；温度按传入的海拔修正。
 */
export type FetchLike = (url: string, init: { headers: Record<string, string> }) => Promise<{
  ok: boolean;
  status: number;
  json(): Promise<unknown>;
  text(): Promise<string>;
}>;

export interface Site {
  id: string;
  lat: number;
  lng: number;
  /** 预报用海拔（米）；null 时由 Open-Meteo 按地形自取 */
  elevationM: number | null;
}

export class OpenMeteoError extends Error {
  constructor(reason: string) {
    super(`open-meteo: ${reason}`);
    this.name = 'OpenMeteoError';
  }
}

const TIMEZONE = 'Asia/Shanghai';
const FORECAST_DAILY = ['snowfall_sum', 'temperature_2m_min', 'temperature_2m_max', 'wind_speed_10m_max'];

function coords(sites: readonly Site[]): Record<string, string> {
  if (sites.length === 0) throw new OpenMeteoError('no sites');
  return {
    latitude: sites.map((s) => s.lat.toFixed(4)).join(','),
    longitude: sites.map((s) => s.lng.toFixed(4)).join(','),
    // 没有海拔的雪场传 nan，Open-Meteo 会改用地形海拔
    elevation: sites.map((s) => (s.elevationM === null ? 'nan' : String(s.elevationM))).join(','),
  };
}

const query = (params: Record<string, string>) => Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');

export function buildForecastUrl(sites: readonly Site[], pastDays: number, forecastDays: number): string {
  return `https://api.open-meteo.com/v1/forecast?${query({
    ...coords(sites), daily: FORECAST_DAILY.join(','), timezone: TIMEZONE, wind_speed_unit: 'kmh',
    past_days: String(pastDays), forecast_days: String(forecastDays),
  })}`;
}

export function buildArchiveUrl(sites: readonly Site[], startDate: string, endDate: string): string {
  return `https://archive-api.open-meteo.com/v1/archive?${query({
    ...coords(sites), daily: 'snowfall_sum', timezone: TIMEZONE, start_date: startDate, end_date: endDate,
  })}`;
}

type Daily = Record<string, unknown>;

function dailyOf(entry: unknown, i: number): Daily {
  const daily = typeof entry === 'object' && entry !== null ? (entry as Record<string, unknown>).daily : undefined;
  if (typeof daily !== 'object' || daily === null) throw new OpenMeteoError(`[${i}].daily missing`);
  return daily as Daily;
}

function column(daily: Daily, key: string, i: number, length: number): (number | null)[] {
  const values = daily[key];
  if (!Array.isArray(values) || values.length !== length) throw new OpenMeteoError(`[${i}].daily.${key} invalid`);
  return values.map((v, j) => {
    if (v === null) return null;
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new OpenMeteoError(`[${i}].daily.${key}[${j}] not a number`);
    return v;
  });
}

function entries(body: unknown, count: number): unknown[] {
  // 单个坐标时返回对象，多个坐标时返回数组
  const list = Array.isArray(body) ? body : [body];
  if (list.length !== count) throw new OpenMeteoError(`expected ${count} locations, got ${list.length}`);
  return list;
}

function times(daily: Daily, i: number): string[] {
  const time = daily.time;
  if (!Array.isArray(time) || !time.every((t) => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t))) {
    throw new OpenMeteoError(`[${i}].daily.time invalid`);
  }
  return time as string[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/** 预报：每个雪场一组逐日数据；某天缺值（模型末端偶有 null）就截掉那天及之后 */
export function parseForecast(body: unknown, count: number): DailyForecast[][] {
  return entries(body, count).map((entry, i) => {
    const daily = dailyOf(entry, i);
    const time = times(daily, i);
    const [snow, tmin, tmax, wind] = FORECAST_DAILY.map((key) => column(daily, key, i, time.length));
    const out: DailyForecast[] = [];
    for (let d = 0; d < time.length; d += 1) {
      const values = [snow[d], tmin[d], tmax[d], wind[d]];
      if (values.some((v) => v === null)) break;
      const [s, lo, hi, w] = values as number[];
      out.push({ date: time[d], snowfallCm: round1(Math.max(0, s)), tempMinC: Math.round(lo), tempMaxC: Math.round(hi), windKmh: Math.round(w) });
    }
    return out;
  });
}

/** 历史：每个雪场 日期 → 降雪 cm（缺值的日子不给，留待下次补） */
export function parseArchive(body: unknown, count: number): Record<string, number>[] {
  return entries(body, count).map((entry, i) => {
    const daily = dailyOf(entry, i);
    const time = times(daily, i);
    const snow = column(daily, 'snowfall_sum', i, time.length);
    const out: Record<string, number> = {};
    time.forEach((date, d) => {
      const v = snow[d];
      if (v !== null) out[date] = round1(Math.max(0, v));
    });
    return out;
  });
}

async function getJson(fetchImpl: FetchLike, url: string): Promise<unknown> {
  const response = await fetchImpl(url, { headers: { 'Accept-Encoding': 'gzip' } });
  if (!response.ok) throw new OpenMeteoError(`http ${response.status}: ${(await response.text()).slice(0, 200)}`);
  return response.json();
}

export async function fetchForecast(fetchImpl: FetchLike, sites: readonly Site[], pastDays: number, forecastDays: number): Promise<DailyForecast[][]> {
  return parseForecast(await getJson(fetchImpl, buildForecastUrl(sites, pastDays, forecastDays)), sites.length);
}

export async function fetchArchive(fetchImpl: FetchLike, sites: readonly Site[], startDate: string, endDate: string): Promise<Record<string, number>[]> {
  return parseArchive(await getJson(fetchImpl, buildArchiveUrl(sites, startDate, endDate)), sites.length);
}
