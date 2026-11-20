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

/** 本雪季（10 月 1 日起）到昨天为止的累计降雪 */
export interface SeasonSnow {
  /** 雪季起始日 YYYY-MM-DD */
  startDate: string;
  totalCm: number;
  /** 起始日到昨天每天都有数据；补数据期间为 false，累计值偏小 */
  complete: boolean;
}

export type ForecastResult =
  | {
    id: string;
    ok: true;
    /** 今天起的逐日预报 */
    days: DailyForecast[];
    /** 今天之前最近几天的逐日估算（按日期升序） */
    past: DailyForecast[];
    season: SeasonSnow;
    /** 截至查询时刻的过去 24 小时降雪（按小时累加）；没有逐小时数据时为 null */
    last24hCm: number | null;
    updatedAt: string;
  }
  | { id: string; ok: false; error: string };

export interface ForecastResponse {
  provider: 'open-meteo';
  attribution: string;
  results: ForecastResult[];
}
