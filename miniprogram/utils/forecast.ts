import { ForecastResponse, ForecastResult } from '../models/forecast';
import { DailyForecast, Resort, SeasonSnow } from '../models/types';

export class ForecastResponseError extends Error {
  constructor(reason: string) {
    super(`forecast response invalid: ${reason}`);
    this.name = 'ForecastResponseError';
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseDay(raw: unknown, path: string): DailyForecast {
  if (!isRecord(raw)) throw new ForecastResponseError(`${path} not an object`);
  const { date, snowfallCm, tempMinC, tempMaxC, windKmh } = raw;
  const numbers = { snowfallCm, tempMinC, tempMaxC, windKmh };
  for (const [key, value] of Object.entries(numbers)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new ForecastResponseError(`${path}.${key} not a number`);
  }
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new ForecastResponseError(`${path}.date invalid`);
  return {
    date,
    snowfallCm: snowfallCm as number,
    tempMinC: tempMinC as number,
    tempMaxC: tempMaxC as number,
    windKmh: windKmh as number,
  };
}

function parseSeason(raw: unknown, path: string): SeasonSnow {
  if (!isRecord(raw)) throw new ForecastResponseError(`${path} not an object`);
  const { startDate, totalCm, complete } = raw;
  if (typeof startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) throw new ForecastResponseError(`${path}.startDate invalid`);
  if (typeof totalCm !== 'number' || !Number.isFinite(totalCm)) throw new ForecastResponseError(`${path}.totalCm not a number`);
  if (typeof complete !== 'boolean') throw new ForecastResponseError(`${path}.complete not a boolean`);
  return { startDate, totalCm, complete };
}

function parseResult(raw: unknown, index: number): ForecastResult {
  const path = `results[${index}]`;
  if (!isRecord(raw) || typeof raw.id !== 'string') throw new ForecastResponseError(`${path}.id missing`);
  if (raw.ok === true) {
    if (!Array.isArray(raw.days)) throw new ForecastResponseError(`${path}.days not an array`);
    if (!Array.isArray(raw.past)) throw new ForecastResponseError(`${path}.past not an array`);
    if (raw.last24hCm !== null && (typeof raw.last24hCm !== 'number' || !Number.isFinite(raw.last24hCm))) {
      throw new ForecastResponseError(`${path}.last24hCm invalid`);
    }
    if (typeof raw.updatedAt !== 'string' || Number.isNaN(Date.parse(raw.updatedAt))) {
      throw new ForecastResponseError(`${path}.updatedAt invalid`);
    }
    return {
      id: raw.id,
      ok: true,
      days: raw.days.map((day: unknown, i: number) => parseDay(day, `${path}.days[${i}]`)),
      past: raw.past.map((day: unknown, i: number) => parseDay(day, `${path}.past[${i}]`)),
      season: parseSeason(raw.season, `${path}.season`),
      last24hCm: raw.last24hCm as number | null,
      updatedAt: raw.updatedAt,
    };
  }
  return { id: raw.id, ok: false, error: typeof raw.error === 'string' ? raw.error : 'unknown error' };
}

/** 校验云函数返回值；结构不符时抛错，不做静默兜底。 */
export function parseForecastResponse(raw: unknown): ForecastResponse {
  if (!isRecord(raw)) throw new ForecastResponseError('not an object');
  if (raw.provider !== 'open-meteo') throw new ForecastResponseError(`unknown provider ${String(raw.provider)}`);
  if (typeof raw.attribution !== 'string') throw new ForecastResponseError('attribution missing');
  if (!Array.isArray(raw.results)) throw new ForecastResponseError('results not an array');
  return { provider: 'open-meteo', attribution: raw.attribution, results: raw.results.map(parseResult) };
}

/** 用实时预报替换雪场的演示预报；单个雪场失败时标记 unavailable 并清空预报。 */
export function mergeForecasts(resorts: readonly Resort[], response: ForecastResponse): Resort[] {
  const byId = new Map(response.results.map((result) => [result.id, result]));
  return resorts.map((resort): Resort => {
    const result = byId.get(resort.id);
    if (result && result.ok) {
      return {
        ...resort,
        forecast: result.days,
        pastSnow: result.past,
        season: result.season,
        last24hCm: result.last24hCm,
        forecastSource: 'live',
        forecastAttribution: response.attribution,
        forecastUpdatedAt: result.updatedAt,
      };
    }
    return { ...resort, forecast: [], pastSnow: [], season: null, last24hCm: null, forecastSource: 'unavailable', forecastAttribution: null, forecastUpdatedAt: null };
  });
}

/** 整体调用失败（网络、云函数异常）时，所有雪场标记 unavailable。 */
export function markForecastUnavailable(resorts: readonly Resort[]): Resort[] {
  return resorts.map((resort) => ({
    ...resort,
    forecast: [],
    pastSnow: [],
    season: null,
    last24hCm: null,
    forecastSource: 'unavailable',
    forecastAttribution: null,
    forecastUpdatedAt: null,
  }));
}

/** 预报超过这么久没有成功更新，就提示可能已过期（定时任务约每小时刷新一次） */
export const FORECAST_STALE_AFTER_MS = 3 * 60 * 60 * 1000;

export function isForecastStale(updatedAt: string, now: Date): boolean {
  return now.getTime() - Date.parse(updatedAt) > FORECAST_STALE_AFTER_MS;
}

/** 离线时「过去 24 小时」只在缓存不超过这么久时才可信，否则显示「—」 */
export const CACHED_LAST24H_MAX_AGE_MS = 2 * 60 * 60 * 1000;

/**
 * 没网时用上次存下的预报：按今天（北京时间 YYYY-MM-DD）重新切分过去 / 未来，
 * 缓存太旧时去掉「过去 24 小时」（那是保存时刻的数）。
 */
export function reviveCachedForecast(response: ForecastResponse, savedAt: number, now: number, todayKey: string, pastDays = 10): ForecastResponse {
  const stale24h = now - savedAt > CACHED_LAST24H_MAX_AGE_MS;
  return {
    ...response,
    results: response.results.map((result) => {
      if (!result.ok) return result;
      const all = [...result.past, ...result.days];
      return {
        ...result,
        past: all.filter((d) => d.date < todayKey).slice(-pastDays),
        days: all.filter((d) => d.date >= todayKey),
        last24hCm: stale24h ? null : result.last24hCm,
      };
    }),
  };
}
