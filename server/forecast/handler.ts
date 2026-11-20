import { DailyForecast, ForecastLocation, ForecastRequest, ForecastResponse, ForecastResult } from './contract';
import { fetchDailyForecast, FetchLike, QWeatherConfig } from './qweather';

const MAX_LOCATIONS = 30;
const MAX_ID_LENGTH = 64;
/** 雪场数量少，一次并发发出，控制在云函数 3 秒超时内（体验版改超时需付费）。 */
const CONCURRENCY = 8;
const CACHE_TTL_MS = 30 * 60 * 1000;
const ATTRIBUTION = '天气数据：和风天气';

export class InvalidRequestError extends Error {
  constructor(reason: string) {
    super(`invalid forecast request: ${reason}`);
    this.name = 'InvalidRequestError';
  }
}

function isFiniteInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function validateRequest(event: unknown): ForecastRequest {
  if (typeof event !== 'object' || event === null) throw new InvalidRequestError('body must be an object');
  const locations = (event as { locations?: unknown }).locations;
  if (!Array.isArray(locations) || locations.length === 0 || locations.length > MAX_LOCATIONS) {
    throw new InvalidRequestError(`locations must be an array of 1..${MAX_LOCATIONS}`);
  }
  return {
    locations: locations.map((raw: unknown, i: number): ForecastLocation => {
      const item = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
      const { id, latitude, longitude } = item;
      if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID_LENGTH) {
        throw new InvalidRequestError(`locations[${i}].id invalid`);
      }
      if (!isFiniteInRange(latitude, -90, 90) || !isFiniteInRange(longitude, -180, 180)) {
        throw new InvalidRequestError(`locations[${i}] coordinates invalid`);
      }
      return { id, latitude, longitude };
    }),
  };
}

interface CacheEntry {
  expiresAt: number;
  days: DailyForecast[];
}

export interface HandlerDeps {
  fetchImpl: FetchLike;
  config: QWeatherConfig;
  now: () => number;
  cache: Map<string, CacheEntry>;
}

async function forecastFor(location: ForecastLocation, deps: HandlerDeps): Promise<ForecastResult> {
  const key = `${location.latitude.toFixed(2)},${location.longitude.toFixed(2)}`;
  const cached = deps.cache.get(key);
  if (cached && cached.expiresAt > deps.now()) return { id: location.id, ok: true, days: cached.days };
  try {
    const days = await fetchDailyForecast(deps.fetchImpl, deps.config, location.latitude, location.longitude);
    deps.cache.set(key, { expiresAt: deps.now() + CACHE_TTL_MS, days });
    return { id: location.id, ok: true, days };
  } catch (error) {
    return { id: location.id, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

export async function handleForecast(event: unknown, deps: HandlerDeps): Promise<ForecastResponse> {
  const { locations } = validateRequest(event);
  const results: ForecastResult[] = [];
  for (let i = 0; i < locations.length; i += CONCURRENCY) {
    const batch = locations.slice(i, i + CONCURRENCY);
    results.push(...(await Promise.all(batch.map((location) => forecastFor(location, deps)))));
  }
  return { provider: 'qweather', attribution: ATTRIBUTION, results };
}
