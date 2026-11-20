import * as cloud from 'wx-server-sdk';
import { RESORT_LOCATIONS } from './catalog';
import { HandlerDeps, listForecasts, parseEvent, refreshStale } from './handler';
import { httpsFetch } from './httpsFetch';
import { createDbStore } from './store';

const FORECAST_DAYS = 7;
/** 每次 5 家、每 5 分钟一次：约 1 小时刷新完 35 家，单次稳定在 3 秒超时内 */
const REFRESH_BATCH_SIZE = 5;
const MIN_REFRESH_INTERVAL_MS = 50 * 60 * 1000;

/**
 * 官方推荐用 DYNAMIC_CURRENT_ENV 让函数访问其所在环境；
 * wx-server-sdk 4.0.2 的 d.ts 把它声明为 symbol，而 init 的 env 只接受 string，属于 SDK 类型声明缺陷。
 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV as unknown as string;
cloud.init({ env: currentEnv });

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`missing environment variable ${name}`);
  return value;
}

export async function main(event: unknown): Promise<unknown> {
  const store = createDbStore(cloud.database());
  const request = parseEvent(event);
  if (request.kind === 'list') return listForecasts(store);

  const deps: HandlerDeps = {
    store,
    locations: RESORT_LOCATIONS,
    fetchImpl: httpsFetch,
    config: { apiHost: requireEnv('QWEATHER_API_HOST'), apiKey: requireEnv('QWEATHER_API_KEY'), days: FORECAST_DAYS },
    now: () => new Date(),
    refresh: { batchSize: REFRESH_BATCH_SIZE, minIntervalMs: MIN_REFRESH_INTERVAL_MS },
  };
  return refreshStale(deps);
}
