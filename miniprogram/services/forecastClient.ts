import { FORECAST_FUNCTION_NAME } from '../config';
import { ForecastResponse } from '../models/forecast';
import { parseForecastResponse, reviveCachedForecast } from '../utils/forecast';
import { chinaToday, toDateKey } from '../utils/snow';

export interface ForecastClient {
  /** 读取云端预计算好的全部雪场预报（不会实时调用外部天气接口） */
  fetchForecasts(): Promise<ForecastResponse>;
}

export function createCloudForecastClient(): ForecastClient {
  return {
    async fetchForecasts() {
      const response = await wx.cloud.callFunction({ name: FORECAST_FUNCTION_NAME, data: { action: 'list' } });
      return parseForecastResponse(response.result);
    },
  };
}

const CACHE_KEY = 'forecast_cache_v1';

export interface KeyValueStore {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
}

export const wxStorage: KeyValueStore = {
  get: (key) => wx.getStorageSync(key),
  set: (key, value) => wx.setStorageSync(key, value),
};

/**
 * 预报的本地缓存：每次拉取成功都存一份；拉取失败（山上没信号）时用上次存的，
 * 页面上的「x 更新（可能已过期）」会如实提示数据时间。没有缓存时照旧抛错。
 */
export function withOfflineCache(inner: ForecastClient, store: KeyValueStore = wxStorage, now: () => Date = () => new Date()): ForecastClient {
  return {
    async fetchForecasts() {
      try {
        const response = await inner.fetchForecasts();
        try {
          store.set(CACHE_KEY, { savedAt: now().getTime(), response });
        } catch (error) {
          console.warn('[forecast] cache save failed', error);
        }
        return response;
      } catch (error) {
        let cached: unknown;
        try {
          cached = store.get(CACHE_KEY);
        } catch {
          cached = undefined;
        }
        if (!cached || typeof cached !== 'object') throw error;
        const { savedAt, response } = cached as { savedAt?: unknown; response?: unknown };
        if (typeof savedAt !== 'number') throw error;
        console.warn('[forecast] offline, using cache from', new Date(savedAt).toISOString());
        const at = now();
        return reviveCachedForecast(parseForecastResponse(response), savedAt, at.getTime(), toDateKey(chinaToday(at)));
      }
    },
  };
}
