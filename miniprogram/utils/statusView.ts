import { OfficialStatus, StatusResult } from '../models/status';

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** 云函数返回值的运行时校验：形状不对就当没有数据 */
export function parseStatusResult(raw: unknown): StatusResult | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (r.ok !== true) return null;
  const status = r.status as Partial<OfficialStatus> | undefined;
  if (
    typeof r.resortId !== 'string' || typeof r.fetchedAt !== 'string' || typeof r.sourceUrl !== 'string'
    || !Array.isArray(status?.lifts) || !status.lifts.every((l) => typeof l?.name === 'string' && typeof l?.hours === 'string')
    || !Array.isArray(status?.trails) || !status.trails.every((t) => typeof t?.category === 'string' && isStringArray(t?.names))
  ) return null;
  return { ok: true, resortId: r.resortId, status: { lifts: status.lifts, trails: status.trails }, fetchedAt: r.fetchedAt, sourceUrl: r.sourceUrl };
}

/** 北京时间的日期键（YYYY-MM-DD） */
export function chinaDay(date: Date): string {
  return new Date(date.getTime() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** 只认今天（北京时间）抓到的：昨天的开放名单对今天没有意义 */
export function isFetchedToday(fetchedAt: string, now: Date): boolean {
  const t = new Date(fetchedAt);
  return !Number.isNaN(t.getTime()) && chinaDay(t) === chinaDay(now);
}

/** 「14:05」：北京时间的时分 */
export function chinaTime(iso: string): string {
  return new Date(new Date(iso).getTime() + 8 * 3600 * 1000).toISOString().slice(11, 16);
}

export interface OpenStatusView {
  lifts: { name: string; hours: string }[];
  trails: { category: string; names: string }[];
  note: string;
}

/** 详情页卡片 */
export function openStatusView(result: StatusResult | null, now: Date, sourceName: string): OpenStatusView | null {
  if (!result || !result.ok || !isFetchedToday(result.fetchedAt, now)) return null;
  return {
    lifts: result.status.lifts.map((l) => ({ name: l.name, hours: l.hours })),
    trails: result.status.trails.map((t) => ({ category: t.category, names: t.names.join('、') })),
    note: `来自${sourceName}官网 · 今天 ${chinaTime(result.fetchedAt)} 获取 · 以现场为准`,
  };
}
