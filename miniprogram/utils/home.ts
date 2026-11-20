import { Resort } from '../models/types';
import { shortDayLabel, sumSnowfall } from './snow';
import { formatSnowTotal, SnowCell, snowCell } from './snowCells';
import { barScale, MiniBar, miniBars } from './snowBars';

export const HOME_WINDOW_DAYS = 5;
/** 列表里逐日柱状图显示几天（今天起） */
export const HOME_BAR_DAYS = 7;
/** 追 POW 模式：今天起几天的累计降雪拿来排序 */
export const POW_WINDOW_DAYS = 7;
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export interface HomeRow {
  id: string;
  shortName: string;
  province: string;
  region: Resort['region'];
  available: boolean;
  totalCm: number;
  totalText: string;
  /** 过去 24 小时下了雪才有：「24小时 3.2cm」；没下或没有数据为空 */
  last24hText: string;
  cells: SnowCell[];
  /** 每日降雪 cm（与 cells 对应），用于按页面统一尺子生成柱状图 */
  daily: number[];
  /** 逐日迷你柱状图；由 withBars 按同一尺子填充 */
  bars: MiniBar[];
  /** 当前用户是否关注 */
  followed: boolean;
  /** 今天起 POW_WINDOW_DAYS 天累计（追 POW 模式排序用） */
  weekCm: number;
}

export function toHomeRow(resort: Resort): HomeRow {
  const available = resort.forecastSource !== 'unavailable';
  const shown = resort.forecast.slice(0, HOME_BAR_DAYS);
  const totalCm = available ? sumSnowfall(resort.forecast, HOME_WINDOW_DAYS) : 0;
  return {
    id: resort.id,
    shortName: resort.shortName,
    province: resort.province,
    region: resort.region,
    available,
    totalCm,
    totalText: available ? formatSnowTotal(totalCm) : '—',
    last24hText: resort.last24hCm !== null && resort.last24hCm >= 0.1 ? `过去24小时 ${formatSnowTotal(resort.last24hCm)}cm` : '',
    cells: available ? shown.map((day) => snowCell(day.snowfallCm)) : [],
    daily: available ? shown.map((day) => day.snowfallCm) : [],
    bars: [],
    followed: false,
    weekCm: available ? sumSnowfall(resort.forecast, POW_WINDOW_DAYS) : 0,
  };
}

/** 表头逐日标签：取第一家有预报的雪场的日期 */
export function dayLabels(resorts: readonly Resort[], today: Date): string[] {
  const first = resorts.find((resort) => resort.forecastSource !== 'unavailable' && resort.forecast.length > 0);
  return first ? first.forecast.slice(0, HOME_BAR_DAYS).map((day) => shortDayLabel(day.date, today)) : [];
}

export function dateLine(today: Date): string {
  return `${today.getMonth() + 1}月${today.getDate()}日 ${WEEKDAYS[today.getDay()]}`;
}

/** 有降雪：5 天累计 ≥1cm */
export function isSnowy(row: HomeRow): boolean {
  return row.available && row.totalCm >= 1;
}

/** 首页每个地区先露出的雪场数 */
export const REGION_PREVIEW_ROWS = 3;

/**
 * 按地区分组。地区与地区内雪场都保持目录的固定顺序（常去程度），不按雪量排序：
 * 用户关心的是自己常去的雪场有没有雪，而不是谁排第几。
 */
export interface RegionGroup {
  region: Resort['region'];
  count: number;
  rows: HomeRow[];
  hasMore: boolean;
  /** 「2 家有降雪」/「仅有微量降雪」/「暂无降雪」/「预报暂不可用」 */
  summary: string;
  snowy: boolean;
}

export function regionSummary(rows: readonly HomeRow[]): string {
  const available = rows.filter((row) => row.available);
  if (available.length === 0) return '预报暂不可用';
  const snowyCount = available.filter(isSnowy).length;
  if (snowyCount > 0) return `${snowyCount} 家有降雪`;
  return available.some((row) => row.totalCm > 0) ? '仅有微量降雪' : '暂无降雪';
}

/** previewLimit 为 null 时列出地区内全部雪场 */
export function regionGroups(
  rows: readonly HomeRow[],
  regionOrder: readonly Resort['region'][],
  previewLimit: number | null,
): RegionGroup[] {
  return regionOrder
    .map((region): RegionGroup => {
      const inRegion = rows.filter((row) => row.region === region);
      const shown = previewLimit === null ? inRegion : inRegion.slice(0, previewLimit);
      return {
        region,
        count: inRegion.length,
        rows: shown,
        hasMore: shown.length < inRegion.length,
        summary: regionSummary(inRegion),
        snowy: inRegion.some(isSnowy),
      };
    })
    .filter((group) => group.count > 0);
}

/** 页头一句话：只陈述哪些地区有雪，不评高下 */
export function homeHeadline(groups: readonly RegionGroup[]): string {
  if (groups.every((group) => group.summary === '预报暂不可用')) return '预报暂不可用，请稍后下拉刷新';
  const snowy = groups.filter((group) => group.snowy).map((group) => group.region);
  if (snowy.length === 0) return `未来 ${HOME_WINDOW_DAYS} 天各地暂无明显降雪`;
  return `未来 ${HOME_WINDOW_DAYS} 天，${snowy.join('、')}有降雪`;
}

/** 给一组行填充柱状图，共用一把尺子（这组行里的最大单日降雪，至少 MIN_SCALE_CM） */
export function withBars(rows: readonly HomeRow[]): HomeRow[] {
  const scale = barScale(rows.flatMap((row) => row.daily));
  return rows.map((row) => ({ ...row, bars: miniBars(row.daily, scale) }));
}

/** 标记关注状态 */
export function markFollowed(rows: readonly HomeRow[], followIds: readonly string[]): HomeRow[] {
  return rows.map((row) => ({ ...row, followed: followIds.includes(row.id) }));
}

/** 「我关注的」：按关注先后顺序；目录里已不存在的 id 忽略 */
export function followedRows(rows: readonly HomeRow[], followIds: readonly string[]): HomeRow[] {
  const byId = new Map(rows.map((row) => [row.id, row]));
  return followIds
    .map((id) => byId.get(id))
    .filter((row): row is HomeRow => row !== undefined)
    .map((row) => ({ ...row, followed: true }));
}

/** 关注页页头：中性陈述有几家有雪 */
export function followsHeadline(rows: readonly HomeRow[]): string {
  if (rows.length === 0) return '还没有关注的雪场';
  const available = rows.filter((row) => row.available);
  if (available.length === 0) return `${rows.length} 家关注 · 预报暂不可用`;
  const snowy = available.filter(isSnowy).length;
  if (snowy === 0) return `${rows.length} 家关注 · 未来 ${HOME_WINDOW_DAYS} 天都没有明显降雪`;
  return `${rows.length} 家关注 · 其中 ${snowy} 家未来 ${HOME_WINDOW_DAYS} 天有降雪`;
}

/** 追 POW 排行的一行 */
export interface PowRow extends HomeRow {
  rank: number;
  weekText: string;
}

/**
 * 追 POW 模式：只列未来 POW_WINDOW_DAYS 天累计 ≥1cm 的雪场，从多到少排；雪量相同按目录顺序。
 * 柱状图在这组行里共用一把尺子。
 */
export function powRanking(rows: readonly HomeRow[]): PowRow[] {
  const snowy = rows
    .map((row, index) => ({ row, index }))
    .filter(({ row }) => row.available && row.weekCm >= 1)
    .sort((a, b) => b.row.weekCm - a.row.weekCm || a.index - b.index)
    .map(({ row }) => row);
  return withBars(snowy).map((row, i) => ({ ...row, rank: i + 1, weekText: formatSnowTotal(row.weekCm) }));
}
