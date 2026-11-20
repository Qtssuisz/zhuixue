import { Resort } from '../models/types';
import { shortDayLabel, sumSnowfall } from './snow';
import { formatSnowCm, SnowCell, snowCell } from './snowCells';

export const HOME_WINDOW_DAYS = 5;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export interface HomeRow {
  id: string;
  shortName: string;
  province: string;
  region: Resort['region'];
  available: boolean;
  totalCm: number;
  totalText: string;
  cells: SnowCell[];
}

export function toHomeRow(resort: Resort): HomeRow {
  const available = resort.forecastSource !== 'unavailable';
  const totalCm = available ? sumSnowfall(resort.forecast, HOME_WINDOW_DAYS) : 0;
  return {
    id: resort.id,
    shortName: resort.shortName,
    province: resort.province,
    region: resort.region,
    available,
    totalCm,
    totalText: available ? formatSnowCm(totalCm) || '0' : '—',
    cells: available ? resort.forecast.map((day) => snowCell(day.snowfallCm)) : [],
  };
}

/** 按 5 天降雪降序；预报不可用的排最后 */
export function rankRows(rows: readonly HomeRow[]): HomeRow[] {
  return [...rows].sort((a, b) => Number(b.available) - Number(a.available) || b.totalCm - a.totalCm);
}

/** 表头逐日标签：取第一家有预报的雪场的日期 */
export function dayLabels(resorts: readonly Resort[], today: Date): string[] {
  const first = resorts.find((resort) => resort.forecastSource !== 'unavailable' && resort.forecast.length > 0);
  return first ? first.forecast.map((day) => shortDayLabel(day.date, today)) : [];
}

/** 「未来 5 天，禾木 预计降雪最多」；都不到 1cm 或全不可用时给出相应文案 */
export function headline(rows: readonly HomeRow[]): { lead: string; name: string; tail: string } {
  const top = rankRows(rows)[0];
  if (!top || !top.available) return { lead: '预报暂不可用，', name: '', tail: '请稍后下拉刷新' };
  if (top.totalCm < 1) return { lead: `未来 ${HOME_WINDOW_DAYS} 天各雪场`, name: '', tail: '降雪都不多' };
  return { lead: `未来 ${HOME_WINDOW_DAYS} 天，`, name: top.shortName, tail: ' 预计降雪最多' };
}

export function dateLine(today: Date): string {
  return `${today.getMonth() + 1}月${today.getDate()}日 ${WEEKDAYS[today.getDay()]}`;
}
