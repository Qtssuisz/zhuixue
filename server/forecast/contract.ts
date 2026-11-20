/**
 * 云函数 forecast 与小程序之间的数据契约。
 * 与 miniprogram/models/forecast.ts、miniprogram/models/types.ts 保持一致，
 * tests/contract.test.ts 会在编译期校验两者可互相赋值。
 */
export interface DailyForecast {
  date: string;
  snowfallCm: number;
  tempMinC: number;
  tempMaxC: number;
  windKmh: number;
}

export type ForecastResult =
  | { id: string; ok: true; days: DailyForecast[]; updatedAt: string }
  | { id: string; ok: false; error: string };

export interface ForecastResponse {
  provider: 'qweather';
  attribution: string;
  results: ForecastResult[];
}
