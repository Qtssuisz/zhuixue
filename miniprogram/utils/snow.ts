import { DailyForecast, FacilityStatus } from '../models/types';

export type PowderLevel = 'none' | 'light' | 'good' | 'deep';

const LIGHT_SNOW_MIN_CM = 1;
const GOOD_SNOW_MIN_CM = 10;
const DEEP_SNOW_MIN_CM = 25;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
const WEEKDAY_LABELS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

/** 预报前 days 天的累计降雪量（cm），保留一位小数。 */
export function sumSnowfall(forecast: readonly DailyForecast[], days: number): number {
  if (!Number.isInteger(days) || days < 0) {
    throw new RangeError(`days must be a non-negative integer, got ${days}`);
  }
  const total = forecast.slice(0, days).reduce((acc, day) => acc + Math.max(0, day.snowfallCm), 0);
  return Math.round(total * 10) / 10;
}

export function powderLevel(snowfallCm: number): PowderLevel {
  if (snowfallCm >= DEEP_SNOW_MIN_CM) return 'deep';
  if (snowfallCm >= GOOD_SNOW_MIN_CM) return 'good';
  if (snowfallCm >= LIGHT_SNOW_MIN_CM) return 'light';
  return 'none';
}

export interface OpenCount {
  open: number;
  total: number;
}

export function countOpen(items: readonly { status: FacilityStatus }[]): OpenCount {
  return { open: items.filter((item) => item.status === 'open').length, total: items.length };
}

/** 解析 YYYY-MM-DD 为本地零点日期；格式或日期非法时抛错。 */
export function parseLocalDate(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new Error(`invalid date: ${value}`);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error(`invalid date: ${value}`);
  }
  return date;
}

export function toDateKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 今天 / 明天 / 周X */
export function dayLabel(dateKey: string, today: Date): string {
  const target = parseLocalDate(dateKey);
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const diffDays = Math.round((target.getTime() - base.getTime()) / MS_PER_DAY);
  if (diffDays === 0) return '今天';
  if (diffDays === 1) return '明天';
  return WEEKDAY_LABELS[target.getDay()];
}

/**
 * 雪场都在中国：「今天 / 昨天」一律按北京时间算，海外打开也不会错开一天。
 * 返回的 Date 的本地年月日时分等于此刻的北京时间（只用于日期判断和显示，不要拿来算绝对时间差）。
 */
export function chinaToday(now: Date = new Date()): Date {
  return new Date(now.getTime() + now.getTimezoneOffset() * 60 * 1000 + 8 * 60 * 60 * 1000);
}

const SHORT_WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'];

/** 逐日格表头：今天为「今」，其余为单字星期（「六」「日」「一」…） */
export function shortDayLabel(dateKey: string, today: Date): string {
  const target = parseLocalDate(dateKey);
  const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (target.getTime() === base.getTime()) return '今';
  return SHORT_WEEKDAY[target.getDay()];
}
