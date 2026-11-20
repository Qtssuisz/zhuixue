import { MapMarker, MapPoint } from '../models/mapMarker';
import { Region, Resort } from '../models/types';
import { sumSnowfall } from './snow';
import { formatSnowCm, SNOW_BINS, SnowBin, snowBin } from './snowCells';

export const MAP_FORECAST_DAYS = 5;
const MARKER_SIZE_PX = 20;
const REGION_MARKER_SIZE_PX = 26;
/** 缩放到这一级以下：每个地区合成一个气泡；以上展开成各家雪场 */
export const REGION_SPLIT_SCALE = 7;
/** 地区气泡的 marker id 从这里起（雪场用 0…N-1） */
export const REGION_ID_BASE = 1000;

/** 地图上看哪段时间的雪 */
export type SnowWindow = '24h' | '5d' | '10d';

export const SNOW_WINDOWS: readonly { id: SnowWindow; label: string; short: string }[] = [
  { id: '24h', label: '过去 24 小时', short: '24 小时' },
  { id: '5d', label: '未来 5 天', short: '5 天' },
  { id: '10d', label: '未来 10 天', short: '10 天' },
];

/** 某雪场在这段时间的降雪；没有数据时为 null */
export function windowSnow(resort: Resort, window: SnowWindow): number | null {
  if (resort.forecastSource === 'unavailable') return null;
  if (window === '24h') return resort.last24hCm;
  return sumSnowfall(resort.forecast, window === '5d' ? 5 : 10);
}

export interface SnowLegendItem {
  id: SnowBin['id'];
  label: string;
  color: string;
  /** 色带下方刻度：这一档的下限（cm），无雪档不标 */
  tick: string;
}

/** 图例从深到浅，与雪量格同一色阶 */
export const SNOW_LEGEND: SnowLegendItem[] = [...SNOW_BINS].reverse().map((bin) => ({
  id: bin.id, label: bin.label, color: bin.dot, tick: bin.minCm > 0 ? String(bin.minCm) : '',
}));

/** 圆点图标按色阶档位编号：/assets/marker-0.png（无雪）… marker-6.png（30cm+） */
export function markerIconPath(binId: SnowBin['id']): string {
  return `/assets/marker-${SNOW_BINS.findIndex((bin) => bin.id === binId)}.png`;
}

const LABEL_FONT_PX = 12;
const LABEL_PADDING_PX = 5;
/** 标签放在圆点正下方 */
const LABEL_OFFSET_Y = 12;
const SELECTED_STYLE = { bg: '#1F5FD1', fg: '#FFFFFF', border: '#1F5FD1' };

/** 估算标签像素宽度用于水平居中：汉字约 1 个字号宽，数字/字母约 0.6 个字号 */
export function estimateLabelWidth(text: string): number {
  let width = 0;
  for (const char of text) width += /[\u4e00-\u9fff]/.test(char) ? LABEL_FONT_PX : LABEL_FONT_PX * 0.6;
  return Math.round(width + LABEL_PADDING_PX * 2);
}

/**
 * 白色胶囊标签「禾木 6.7cm」；选中时填充品牌蓝。
 * 只有降雪 ≥1cm 或被选中的雪场显示标签，其余只显示圆点，避免全国视图下标签互相遮挡。
 * 预报不可用时（仅选中时可见）显示「—」，不伪装成 0cm。
 */
export function buildResortMarker(resort: Resort, id: number, selected = false, window: SnowWindow = '5d'): MapMarker {
  const value = windowSnow(resort, window);
  const available = value !== null;
  const snowCm = value ?? 0;
  const bin = available ? snowBin(snowCm) : SNOW_BINS[0];
  const amount = available ? `${snowCm >= 1 ? formatSnowCm(snowCm) : snowCm.toFixed(1)}cm` : '—';
  const content = `${resort.shortName} ${amount}`;
  const style = selected
    ? SELECTED_STYLE
    : { bg: '#FFFFFF', fg: bin.id === 'none' ? '#56657C' : '#1F5FD1', border: bin.dot };
  const marker: MapMarker = {
    id,
    latitude: resort.latitude,
    longitude: resort.longitude,
    iconPath: markerIconPath(bin.id),
    width: MARKER_SIZE_PX,
    height: MARKER_SIZE_PX,
    joinCluster: false,
  };
  if (!selected && bin.id === 'none') return marker;
  return {
    ...marker,
    label: {
      content,
      color: style.fg,
      fontSize: LABEL_FONT_PX,
      anchorX: -Math.round(estimateLabelWidth(content) / 2),
      anchorY: LABEL_OFFSET_Y,
      borderWidth: 1,
      borderColor: style.border,
      borderRadius: 12,
      bgColor: style.bg,
      padding: LABEL_PADDING_PX,
      textAlign: 'center',
    },
  };
}

/** 地图需要框住的点；某地区没有雪场时退回全部雪场，避免地图视野为空 */
export function regionPoints(resorts: readonly Resort[], region: Region | null): MapPoint[] {
  const inRegion = region ? resorts.filter((resort) => resort.region === region) : resorts;
  const chosen = inRegion.length > 0 ? inRegion : resorts;
  return chosen.map(({ latitude, longitude }) => ({ latitude, longitude }));
}

/** 地区中心：区内雪场坐标的平均 */
export function regionCenter(resorts: readonly Resort[]): MapPoint {
  const n = resorts.length;
  return {
    latitude: resorts.reduce((acc, r) => acc + r.latitude, 0) / n,
    longitude: resorts.reduce((acc, r) => acc + r.longitude, 0) / n,
  };
}

/**
 * 地区气泡：只写地区名；圆点颜色取区内这段时间雪最大的那家（同一套色阶），有没有雪一眼可见。
 */
export function buildRegionMarker(region: Region, inRegion: readonly Resort[], id: number, window: SnowWindow, labelAbove = false): MapMarker {
  const values = inRegion.map((r) => windowSnow(r, window)).filter((v): v is number => v !== null);
  const max = values.length > 0 ? Math.max(...values) : 0;
  const bin = snowBin(max);
  const center = regionCenter(inRegion);
  const snowy = bin.id !== 'none';
  return {
    id,
    latitude: center.latitude,
    longitude: center.longitude,
    iconPath: markerIconPath(bin.id),
    width: REGION_MARKER_SIZE_PX,
    height: REGION_MARKER_SIZE_PX,
    joinCluster: false,
    label: {
      content: region,
      color: snowy ? '#1F5FD1' : '#56657C',
      fontSize: 13,
      anchorX: -Math.round(estimateLabelWidth(region) / 2) - 1,
      // 圆点以底边中点为锚：下方标签紧贴圆点；上方时越过圆点和标签自身高度
      anchorY: labelAbove ? -(REGION_MARKER_SIZE_PX + 30) : 4,
      borderWidth: 1,
      borderColor: snowy ? bin.dot : '#D5DCE6',
      borderRadius: 12,
      bgColor: '#FFFFFF',
      padding: LABEL_PADDING_PX,
      textAlign: 'center',
    },
  };
}

export interface MapMarkerOptions {
  scale: number;
  /** 正在看的地区：它的雪场总是展开 */
  focusRegion: Region | null;
  /** 选中雪场的下标；-1 为没有 */
  selectedIndex: number;
  window: SnowWindow;
  regions: readonly Region[];
}

/**
 * 地图标记：缩放小于 REGION_SPLIT_SCALE 时，每个地区一个气泡（正在看的地区除外，直接展开）；
 * 放大后全部展开成雪场圆点。雪场 id 为下标，地区气泡 id 为 REGION_ID_BASE + 地区序号。
 */
/** 两个地区中心离得这么近（纬度、经度各自的度数）时，北边那个的名字放到圆点上方，免得两个标签叠在一起 */
const NEAR_LAT_DEG = 3;
const NEAR_LNG_DEG = 4;

export function buildMapMarkers(resorts: readonly Resort[], options: MapMarkerOptions): MapMarker[] {
  const expandAll = options.scale >= REGION_SPLIT_SCALE;
  const markers: MapMarker[] = [];
  const centers = new Map(options.regions.flatMap((region) => {
    const inRegion = resorts.filter((r) => r.region === region);
    return inRegion.length > 0 ? [[region, regionCenter(inRegion)] as const] : [];
  }));
  const labelAbove = (region: Region) => {
    const c = centers.get(region);
    if (!c) return false;
    return [...centers.entries()].some(([other, o]) => other !== region && o.latitude < c.latitude
      && c.latitude - o.latitude < NEAR_LAT_DEG && Math.abs(c.longitude - o.longitude) < NEAR_LNG_DEG);
  };
  options.regions.forEach((region, regionIndex) => {
    const inRegion = resorts.map((resort, index) => ({ resort, index })).filter(({ resort }) => resort.region === region);
    if (inRegion.length === 0) return;
    if (expandAll || region === options.focusRegion) {
      for (const { resort, index } of inRegion) markers.push(buildResortMarker(resort, index, index === options.selectedIndex, options.window));
    } else {
      markers.push(buildRegionMarker(region, inRegion.map(({ resort }) => resort), REGION_ID_BASE + regionIndex, options.window, labelAbove(region)));
    }
  });
  return markers;
}
