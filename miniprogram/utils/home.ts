import { Resort } from '../models/types';
import { shortDayLabel, sumSnowfall } from './snow';
import { formatSnowCm, formatSnowTotal, SnowCell, snowCell } from './snowCells';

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
    totalText: available ? formatSnowTotal(totalCm) : '—',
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

export const HOME_TOP_COUNT = 5;
/** 热门地区固定排在地区格最前，不随降雪多少移动，方便回访用户找到常去的雪场 */
export const PINNED_REGIONS: readonly Resort['region'][] = ['崇礼', '京津冀'];

export interface RegionTile {
  region: Resort['region'];
  count: number;
  maxCm: number;
  /** 「最多 6.7 cm · 禾木」/「仅有微量降雪」/「暂无降雪」/「预报暂不可用」 */
  note: string;
  snowy: boolean;
}

/** 汇总每个地区：最大 5 天降雪及对应雪场。地区顺序：固定热门在前，其余按最大降雪降序，并列保持目录顺序。 */
export function regionTiles(rows: readonly HomeRow[], regionOrder: readonly Resort['region'][]): RegionTile[] {
  const tiles = regionOrder.map((region): RegionTile => {
    const inRegion = rows.filter((row) => row.region === region);
    const available = inRegion.filter((row) => row.available);
    const best = rankRows(available)[0];
    const maxCm = best ? best.totalCm : 0;
    let note = '暂无降雪';
    if (available.length === 0) note = '预报暂不可用';
    else if (maxCm >= 1 && best) note = `最多 ${formatSnowCm(maxCm)} cm · ${best.shortName}`;
    else if (maxCm > 0) note = '仅有微量降雪';
    return { region, count: inRegion.length, maxCm, note, snowy: maxCm >= 1 };
  }).filter((tile) => tile.count > 0);

  const pinned = PINNED_REGIONS
    .map((region) => tiles.find((tile) => tile.region === region))
    .filter((tile): tile is RegionTile => tile !== undefined);
  const rest = tiles
    .filter((tile) => !PINNED_REGIONS.includes(tile.region))
    .map((tile, index) => ({ tile, index }))
    .sort((a, b) => b.tile.maxCm - a.tile.maxCm || a.index - b.index)
    .map(({ tile }) => tile);
  return [...pinned, ...rest];
}

/** 地区页标题下的一句话 */
export function regionHeadline(rows: readonly HomeRow[]): string {
  const top = rankRows(rows)[0];
  if (!top || !top.available) return '预报暂不可用，请稍后重试';
  if (top.totalCm < 1) return `未来 ${HOME_WINDOW_DAYS} 天暂无明显降雪`;
  return `未来 ${HOME_WINDOW_DAYS} 天，${top.shortName} 降雪最多，约 ${formatSnowCm(top.totalCm)} cm`;
}

/** 方案 1「片区卡片」：每张有雪地区卡片露出的雪场数 */
export const REGION_CARD_ROWS = 3;

export interface RegionCard {
  tile: RegionTile;
  rows: HomeRow[];
  hasMore: boolean;
}

export interface RegionSections {
  /** 有雪（≥1cm）的地区，按最大降雪降序 */
  snowy: RegionCard[];
  /** 暂无明显降雪的地区：热门地区在前，其余保持目录顺序 */
  quiet: RegionTile[];
}

export function regionSections(rows: readonly HomeRow[], regionOrder: readonly Resort['region'][]): RegionSections {
  const tiles = regionTiles(rows, regionOrder);
  const snowy = tiles
    .filter((tile) => tile.snowy)
    .sort((a, b) => b.maxCm - a.maxCm)
    .map((tile): RegionCard => {
      const inRegion = rankRows(rows.filter((row) => row.region === tile.region));
      return { tile, rows: inRegion.slice(0, REGION_CARD_ROWS), hasMore: inRegion.length > REGION_CARD_ROWS };
    });
  return { snowy, quiet: tiles.filter((tile) => !tile.snowy) };
}

export interface HeroCell {
  bg: string;
  fg: string;
  text: string;
  day: string;
}

/**
 * 蓝底大卡片上的逐日格：白色不透明度随雪量档位递增（雪越多越白），
 * 有雪时文字为深蓝（在最浅的 0.5 白上对比度仍 ≥ 4.5），无雪为半透明底白色「·」。
 */
const HERO_ALPHA: Record<SnowCell['bin'], number> = {
  none: 0.18, '1-3': 0.5, '3-5': 0.65, '5-10': 0.8, '10-20': 0.9, '20-30': 0.95, '30+': 1,
};

export function heroCells(row: HomeRow, days: readonly string[]): HeroCell[] {
  return row.cells.map((cell, index) => ({
    bg: `rgba(255, 255, 255, ${HERO_ALPHA[cell.bin]})`,
    fg: cell.bin === 'none' ? '#FFFFFF' : '#0F2D5C',
    text: cell.text,
    day: days[index] ?? '',
  }));
}
