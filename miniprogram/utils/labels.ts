import { ConditionsSource, FacilityStatus, ForecastSource, TrailDifficulty } from '../models/types';
import { PowderLevel } from './snow';

export const STATUS_LABEL: Record<FacilityStatus, string> = {
  open: '开放',
  closed: '关闭',
  hold: '暂停',
};

export const DIFFICULTY_LABEL: Record<TrailDifficulty, string> = {
  beginner: '初级',
  intermediate: '中级',
  advanced: '高级',
  expert: '专家',
  park: '公园',
};

export const FORECAST_SOURCE_LABEL: Record<ForecastSource, string> = {
  demo: '演示预报',
  live: 'Open-Meteo',
  unavailable: '预报暂不可用',
};

export const CONDITIONS_SOURCE_LABEL: Record<ConditionsSource, string> = {
  demo: '演示雪况',
  live: '雪场实况',
};

export const POWDER_LABEL: Record<PowderLevel, string> = {
  none: '无新雪',
  light: '小雪',
  good: '好雪',
  deep: '粉雪日',
};

/** 「河北 · 崇礼」；省份与地区同名时（如「新疆」）只显示一次 */
export function locationLabel(province: string, region: string): string {
  return province === region ? province : `${province} · ${region}`;
}
