import { DailyForecast, SeasonSnow } from './types';

/** 与 server/forecast/contract.ts 一致，tests/contract.test.ts 编译期校验。 */
export type ForecastResult =
  | { id: string; ok: true; days: DailyForecast[]; past: DailyForecast[]; season: SeasonSnow; last24hCm: number | null; updatedAt: string }
  | { id: string; ok: false; error: string };

export interface ForecastResponse {
  provider: 'open-meteo';
  attribution: string;
  results: ForecastResult[];
}
