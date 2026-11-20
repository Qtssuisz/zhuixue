/**
 * 云函数 forecast 与小程序之间的数据契约。
 * 与 miniprogram/models/types.ts 中的 DailyForecast 保持结构一致，
 * tests/contract.test.ts 会在编译期校验两者可互相赋值。
 */
export interface DailyForecast {
  date: string;
  snowfallCm: number;
  tempMinC: number;
  tempMaxC: number;
  windKmh: number;
}

export interface ForecastLocation {
  id: string;
  latitude: number;
  longitude: number;
}

export interface ForecastRequest {
  locations: ForecastLocation[];
}

export type ForecastResult =
  | { id: string; ok: true; days: DailyForecast[] }
  | { id: string; ok: false; error: string };

export interface ForecastResponse {
  provider: 'qweather';
  attribution: string;
  results: ForecastResult[];
}
