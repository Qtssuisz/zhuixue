export type FacilityStatus = 'open' | 'closed' | 'hold';

export type TrailDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert' | 'park';

/** demo：演示数据；qweather：和风天气实时预报；unavailable：实时预报获取失败 */
export type ForecastSource = 'demo' | 'qweather' | 'unavailable';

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
  forecast: DailyForecast[];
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
