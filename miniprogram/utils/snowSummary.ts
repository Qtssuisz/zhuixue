import { ResortClimate } from '../data/climate';
import { DailyForecast, Resort } from '../models/types';
import { dayLabel, parseLocalDate, toDateKey } from './snow';
import { formatSnowCm, formatSnowTotal } from './snowCells';

/** 雪场页时间轴：过去几天 + 今天起几天 */
export const TIMELINE_PAST_DAYS = 5;
export const TIMELINE_FUTURE_DAYS = 10;

const sum = (days: readonly DailyForecast[]) => Math.round(days.reduce((acc, d) => acc + Math.max(0, d.snowfallCm), 0) * 10) / 10;

/** 昨天的降雪；没有昨天的数据时为 null */
export function yesterdaySnow(past: readonly DailyForecast[], today: Date): number | null {
  const key = toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1));
  const day = past.find((d) => d.date === key);
  return day ? day.snowfallCm : null;
}

export interface SnowSummaryView {
  /** 昨天 */
  yesterdayText: string;
  /** 过去 5 天（不含今天） */
  past5Text: string;
  /** 今天起 5 天 */
  next5Text: string;
  /** 第 6—10 天 */
  next6to10Text: string;
  /** 本季累计 */
  seasonText: string;
  /** 「10 月 1 日起」；补数据期间注明 */
  seasonNote: string;
  /** 往年整季平均 */
  avgText: string;
  /** 「海拔 505—1398 m · 落差 893 m」；没有雪道数据时为空 */
  elevationText: string;
}

export function snowSummary(resort: Resort, climate: ResortClimate | undefined, today: Date): SnowSummaryView {
  const live = resort.forecastSource !== 'unavailable';
  const yesterday = yesterdaySnow(resort.pastSnow, today);
  const season = resort.season;
  const start = season ? parseLocalDate(season.startDate) : null;
  const elevation = climate && climate.baseM !== null && climate.topM !== null
    ? `海拔 ${climate.baseM}—${climate.topM} m · 落差 ${climate.topM - climate.baseM} m`
    : '';
  return {
    yesterdayText: yesterday === null ? '—' : formatSnowTotal(yesterday),
    past5Text: resort.pastSnow.length > 0 ? formatSnowTotal(sum(resort.pastSnow.slice(-TIMELINE_PAST_DAYS))) : '—',
    next5Text: live ? formatSnowTotal(sum(resort.forecast.slice(0, 5))) : '—',
    next6to10Text: live && resort.forecast.length > 5 ? formatSnowTotal(sum(resort.forecast.slice(5, 10))) : '—',
    seasonText: season ? formatSnowTotal(season.totalCm) : '—',
    seasonNote: start ? `${start.getMonth() + 1} 月 ${start.getDate()} 日起${season && !season.complete ? '（补数据中）' : ''}` : '',
    avgText: climate && climate.avgSeasonSnowCm !== null ? String(climate.avgSeasonSnowCm) : '—',
    elevationText: elevation,
  };
}

const BAR_MAX_RPX = 180;
const BAR_MIN_RPX = 12;
const BAR_EMPTY_RPX = 6;

export interface TimelineBar {
  date: string;
  /** 今天 / 明天 / 周X；过去的日子用「11/18」 */
  day: string;
  amount: string;
  heightRpx: number;
  /** past：已过去（估算）；today；future */
  kind: 'past' | 'today' | 'future';
  hasSnow: boolean;
  /** 最高 / 最低气温，分两行显示（一行放不下） */
  tempHigh: string;
  tempLow: string;
  wind: string;
}

/** 过去 TIMELINE_PAST_DAYS 天 + 今天起 TIMELINE_FUTURE_DAYS 天，柱高共用一把尺子 */
export function buildTimeline(resort: Resort, today: Date): TimelineBar[] {
  const past = resort.pastSnow.slice(-TIMELINE_PAST_DAYS);
  const future = resort.forecast.slice(0, TIMELINE_FUTURE_DAYS);
  const all = [...past, ...future];
  const max = Math.max(0, ...all.map((d) => d.snowfallCm));
  const todayKey = toDateKey(today);
  return all.map((d) => {
    const kind = d.date < todayKey ? 'past' : d.date === todayKey ? 'today' : 'future';
    const hasSnow = d.snowfallCm > 0 && max > 0;
    const date = parseLocalDate(d.date);
    return {
      date: d.date,
      day: kind === 'past' ? `${date.getMonth() + 1}/${date.getDate()}` : dayLabel(d.date, today),
      amount: formatSnowCm(d.snowfallCm),
      heightRpx: hasSnow ? Math.max(BAR_MIN_RPX, Math.round((d.snowfallCm / max) * BAR_MAX_RPX)) : BAR_EMPTY_RPX,
      kind,
      hasSnow,
      tempHigh: `${d.tempMaxC}°`,
      tempLow: `${d.tempMinC}°`,
      wind: `${d.windKmh}`,
    };
  });
}
