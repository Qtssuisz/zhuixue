import { DailyForecast } from './types';

/** 与 server/forecast/contract.ts 一致，tests/contract.test.ts 编译期校验。 */
export interface ForecastLocation {
  id: string;
  latitude: number;
  longitude: number;
}

export type ForecastResult =
  | { id: string; ok: true; days: DailyForecast[] }
  | { id: string; ok: false; error: string };

export interface ForecastResponse {
  provider: 'qweather';
  attribution: string;
  results: ForecastResult[];
}
