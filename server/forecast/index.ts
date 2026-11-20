import * as cloud from 'wx-server-sdk';
import { RESORT_LOCATIONS } from './catalog';
import { HandlerDeps, listForecasts, parseEvent, refresh } from './handler';
import { httpsFetch } from './httpsFetch';
import { FORECAST_ELEVATION_M } from './sites';
import { createDbStore } from './store';

/** 过去 10 天 + 今天起 11 天（今天 + 未来 10 天） */
const PAST_DAYS = 10;
const FORECAST_DAYS = 11;
/** 触发器每 5 分钟一次；预报每 50 分钟拉一次，其余时间用来补雪季历史 */
const MIN_REFRESH_INTERVAL_MS = 50 * 60 * 1000;
/** 跨境线路偶尔超时：上次失败的话 10 分钟后就重试 */
const RETRY_AFTER_FAILURE_MS = 10 * 60 * 1000;

/**
 * 官方推荐用 DYNAMIC_CURRENT_ENV 让函数访问其所在环境；
 * wx-server-sdk 4.0.2 的 d.ts 把它声明为 symbol，而 init 的 env 只接受 string，属于 SDK 类型声明缺陷。
 */
const currentEnv = cloud.DYNAMIC_CURRENT_ENV as unknown as string;
cloud.init({ env: currentEnv });

const SITES = RESORT_LOCATIONS.map((l) => ({ id: l.id, lat: l.lat, lng: l.lng, elevationM: FORECAST_ELEVATION_M[l.id] ?? null }));

export async function main(event: unknown): Promise<unknown> {
  const store = createDbStore(cloud.database());
  const request = parseEvent(event);
  if (request.kind === 'list') return listForecasts(store, new Date(), PAST_DAYS);
  const deps: HandlerDeps = {
    store,
    sites: SITES,
    fetchImpl: httpsFetch,
    now: () => new Date(),
    refresh: { minIntervalMs: MIN_REFRESH_INTERVAL_MS, retryAfterFailureMs: RETRY_AFTER_FAILURE_MS, pastDays: PAST_DAYS, forecastDays: FORECAST_DAYS },
  };
  return refresh(deps);
}
