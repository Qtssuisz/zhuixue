export type FacilityStatus = 'open' | 'closed' | 'hold';

export type TrailDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert' | 'park';

/** demo：演示数据；live：云端定时拉取的模型预报（Open-Meteo）；unavailable：获取失败 */
export type ForecastSource = 'demo' | 'live' | 'unavailable';

/** demo：演示雪况；live：运营录入的真实雪况 */
export type ConditionsSource = 'demo' | 'live';

export type { Region } from '../data/catalog';
import type { Region } from '../data/catalog';

export interface DailyForecast {
  /** 本地日期，格式 YYYY-MM-DD */
  date: string;
  snowfallCm: number;
  tempMinC: number;
  tempMaxC: number;
  windKmh: number;
}

/** 本雪季（10 月 1 日起）到昨天为止的累计降雪；与 server/forecast/contract.ts 一致 */
export interface SeasonSnow {
  startDate: string;
  totalCm: number;
  /** 起始日到昨天每天都有数据；补数据期间为 false，累计值偏小 */
  complete: boolean;
}

export interface Lift {
  id: string;
  name: string;
  status: FacilityStatus;
}

export interface Trail {
  id: string;
  name: string;
  difficulty: TrailDifficulty;
  status: FacilityStatus;
}

export interface Webcam {
  id: string;
  name: string;
  /** 最新截图地址；为 null 表示该点位暂未接入 */
  snapshotUrl: string | null;
  updatedAt: string | null;
}

export interface Resort {
  id: string;
  name: string;
  /** 列表、地图标签用的简称 */
  shortName: string;
  region: Region;
  province: string;
  /** GCJ-02，用于腾讯地图显示与导航 */
  latitude: number;
  longitude: number;
  snowDepthCm: number;
  snowfall24hCm: number;
  updatedAt: string;
  /** 今天起的逐日预报 */
  forecast: DailyForecast[];
  /** 今天之前最近几天的逐日估算（按日期升序）；演示或不可用时为空 */
  pastSnow: DailyForecast[];
  /** 雪季累计；演示或不可用时为 null */
  season: SeasonSnow | null;
  /** 过去 24 小时降雪（按小时累加）；没有数据时为 null */
  last24hCm: number | null;
  forecastSource: ForecastSource;
  forecastAttribution: string | null;
  /** 预报最近一次成功拉取的时间（ISO）；演示或不可用时为 null */
  forecastUpdatedAt: string | null;
  conditionsSource: ConditionsSource;
  /** 运营最近一次更新雪况的时间（ISO）；演示数据为 null */
  conditionsUpdatedAt: string | null;
  lifts: Lift[];
  trails: Trail[];
  webcams: Webcam[];
}
