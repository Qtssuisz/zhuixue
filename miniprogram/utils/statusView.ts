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

export type OpenGroupKey = 'lift' | 'easy' | 'intermediate' | 'advanced' | 'park' | 'carpet' | 'other';

/** 分组顺序与颜色：与雪道图一致（初级绿、中级蓝、高级黑、缆车红），公园橙、魔毯灰 */
export const OPEN_GROUPS: Readonly<Record<OpenGroupKey, { label: string; color: string; order: number }>> = {
  lift: { label: '缆车', color: '#DC2626', order: 0 },
  easy: { label: '初级', color: '#16A34A', order: 1 },
  intermediate: { label: '中级', color: '#1F5FD1', order: 2 },
  advanced: { label: '高级', color: '#111827', order: 3 },
  park: { label: '公园', color: '#EA580C', order: 4 },
  carpet: { label: '魔毯', color: '#8A97AA', order: 5 },
  other: { label: '其他', color: '#8A97AA', order: 6 },
};

/** 官网的分类文字 → 分组（「初级道」「中级雪道」「地形公园」「魔毯」…） */
export function groupOfCategory(category: string): OpenGroupKey {
  if (/魔毯/.test(category)) return 'carpet';
  if (/公园|地形|U型|U池|道具/.test(category)) return 'park';
  if (/初级|入门|新手/.test(category)) return 'easy';
  if (/中级/.test(category)) return 'intermediate';
  if (/高级|专家|极限/.test(category)) return 'advanced';
  return 'other';
}

export interface OpenGroupItem {
  name: string;
  /** 缆车的营业时间；雪道为空 */
  hours: string;
}

export interface OpenGroup {
  key: OpenGroupKey;
  label: string;
  color: string;
  count: number;
  /** 收起时的一行预览 */
  preview: string;
  items: OpenGroupItem[];
  expanded: boolean;
}

export interface OpenStatusView {
  groups: OpenGroup[];
  note: string;
}

const PREVIEW_MAX = 4;

/** 详情页卡片：缆车 / 初级 / 中级 / 高级 / 公园 / 魔毯 分组，默认收起 */
export function openStatusView(result: StatusResult | null, now: Date, sourceName: string): OpenStatusView | null {
  if (!result || !result.ok || !isFetchedToday(result.fetchedAt, now)) return null;
  const buckets = new Map<OpenGroupKey, OpenGroupItem[]>();
  const add = (key: OpenGroupKey, item: OpenGroupItem) => buckets.set(key, [...(buckets.get(key) ?? []), item]);
  result.status.lifts.forEach((l) => add('lift', { name: l.name, hours: l.hours }));
  result.status.trails.forEach((t) => t.names.forEach((name) => add(groupOfCategory(t.category), { name, hours: '' })));
  const groups = [...buckets.entries()]
    .sort(([a], [b]) => OPEN_GROUPS[a].order - OPEN_GROUPS[b].order)
    .map(([key, items]) => {
      const names = items.map((i) => i.name);
      return {
        key, label: OPEN_GROUPS[key].label, color: OPEN_GROUPS[key].color, count: items.length, items, expanded: false,
        preview: names.slice(0, PREVIEW_MAX).join('、') + (names.length > PREVIEW_MAX ? ` 等 ${names.length} 个` : ''),
      };
    });
  return { groups, note: `来自${sourceName}官网 · 今天 ${chinaTime(result.fetchedAt)} 获取 · 以现场为准` };
}
