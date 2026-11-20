import { MapMarker, MapPoint } from '../models/mapMarker';
import { Region, Resort } from '../models/types';
import { PowderLevel, powderLevel, sumSnowfall } from './snow';
import { formatSnowCm, SNOW_TIER_STYLE } from './snowCells';

export const MAP_FORECAST_DAYS = 5;
const MARKER_SIZE_PX = 20;

export interface SnowLegendItem {
  level: PowderLevel | 'unavailable';
  label: string;
  color: string;
}

export const SNOW_LEGEND: SnowLegendItem[] = (['deep', 'good', 'light', 'none'] as PowderLevel[]).map((level) => ({
  level,
  label: SNOW_TIER_STYLE[level].label,
  color: SNOW_TIER_STYLE[level].dot,
}));

export function markerIconPath(level: PowderLevel): string {
  return `/assets/marker-${level}.png`;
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
export function buildResortMarker(resort: Resort, id: number, selected = false): MapMarker {
  const available = resort.forecastSource !== 'unavailable';
  const snowCm = available ? sumSnowfall(resort.forecast, MAP_FORECAST_DAYS) : 0;
  const level: PowderLevel = available ? powderLevel(snowCm) : 'none';
  const amount = available ? `${snowCm >= 1 ? formatSnowCm(snowCm) : snowCm.toFixed(1)}cm` : '—';
  const content = `${resort.shortName} ${amount}`;
  const tier = SNOW_TIER_STYLE[level];
  const style = selected
    ? SELECTED_STYLE
    : { bg: '#FFFFFF', fg: level === 'none' ? '#56657C' : '#1F5FD1', border: tier.dot };
  const marker: MapMarker = {
    id,
    latitude: resort.latitude,
    longitude: resort.longitude,
    iconPath: markerIconPath(level),
    width: MARKER_SIZE_PX,
    height: MARKER_SIZE_PX,
    joinCluster: true,
  };
  if (!selected && level === 'none') return marker;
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
