import { MapMarker, MapPoint } from '../models/mapMarker';
import { Region, Resort } from '../models/types';
import { PowderLevel, powderLevel, sumSnowfall } from './snow';

export const MAP_FORECAST_DAYS = 5;
const MARKER_SIZE_PX = 32;
/** 标签放在图标正下方：anchor 以标记坐标点为原点，单位 px */
const LABEL_OFFSET_X = -22;
const LABEL_OFFSET_Y = 2;

export interface SnowLegendItem {
  level: PowderLevel | 'unavailable';
  label: string;
  color: string;
}

const LEVEL_STYLE: Record<PowderLevel, { color: string; label: string }> = {
  none: { color: '#64748b', label: '<1cm' },
  light: { color: '#38bdf8', label: '1–10cm' },
  good: { color: '#2563eb', label: '10–25cm' },
  deep: { color: '#9333ea', label: '25cm+' },
};

export const SNOW_LEGEND: SnowLegendItem[] = (['deep', 'good', 'light', 'none'] as PowderLevel[]).map((level) => ({
  level,
  label: LEVEL_STYLE[level].label,
  color: LEVEL_STYLE[level].color,
}));

export function markerIconPath(level: PowderLevel): string {
  return `/assets/marker-${level}.png`;
}

/** 预报不可用时：灰色图标 + “—”，不伪装成 0cm */
export function buildResortMarker(resort: Resort, id: number): MapMarker {
  const available = resort.forecastSource !== 'unavailable';
  const snowCm = available ? sumSnowfall(resort.forecast, MAP_FORECAST_DAYS) : 0;
  const level: PowderLevel = available ? powderLevel(snowCm) : 'none';
  return {
    id,
    latitude: resort.latitude,
    longitude: resort.longitude,
    iconPath: markerIconPath(level),
    width: MARKER_SIZE_PX,
    height: MARKER_SIZE_PX,
    label: {
      content: available ? `${snowCm}cm` : '—',
      color: '#ffffff',
      fontSize: 12,
      anchorX: LABEL_OFFSET_X,
      anchorY: LABEL_OFFSET_Y,
      borderRadius: 6,
      bgColor: LEVEL_STYLE[level].color,
      padding: 3,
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
