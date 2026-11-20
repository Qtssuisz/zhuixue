import { DailyForecast } from './contract';
import { handleForecast, HandlerDeps } from './handler';
import { httpsFetch } from './httpsFetch';

const FORECAST_DAYS = 7;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing environment variable ${name}`);
  return value;
}

/** 实例级缓存：云函数实例复用时生效，冷启动后为空。 */
const cache = new Map<string, { expiresAt: number; days: DailyForecast[] }>();

export async function main(event: unknown): Promise<unknown> {
  const deps: HandlerDeps = {
    fetchImpl: httpsFetch,
    config: {
      apiHost: requireEnv('QWEATHER_API_HOST'),
      apiKey: requireEnv('QWEATHER_API_KEY'),
      days: FORECAST_DAYS,
    },
    now: () => Date.now(),
    cache,
  };
  return handleForecast(event, deps);
}
