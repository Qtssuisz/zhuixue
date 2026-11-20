import { MapMarker } from '../models/mapMarker';
import { ResortTrails, TrailStats } from '../models/trails';
import { Selection } from './trailMap';

export interface StatItem {
  value: string;
  unit: string;
  label: string;
}

export interface ProfileBar {
  heightPct: number;
}

export interface TrailStatsView {
  items: StatItem[];
  bars: ProfileBar[];
  topText: string;
  bottomText: string;
}

const lengthItem = (m: number): StatItem => (m >= 1000
  ? { value: (m / 1000).toFixed(1), unit: 'km', label: '长度' }
  : { value: String(m), unit: 'm', label: '长度' });

/** 剖面柱高：最低点留 12% 底座，避免平缓雪道的柱子贴地看不见 */
export function profileBars(profile: readonly number[]): ProfileBar[] {
  const lo = Math.min(...profile);
  const hi = Math.max(...profile);
  const span = Math.max(hi - lo, 1);
  return profile.map((v) => ({ heightPct: Math.round(12 + ((v - lo) / span) * 88) }));
}

/** 卡片上的统计：雪道写「落差」，缆车写「上升」（与 Slopes 的 vertical / max / avg / distance 对应） */
export function trailStatsView(stats: TrailStats | undefined, kind: 'piste' | 'lift'): TrailStatsView | null {
  if (!stats) return null;
  const items: StatItem[] = [
    { value: String(stats.dropM), unit: 'm', label: kind === 'lift' ? '上升' : '落差' },
    ...(kind === 'piste' ? [{ value: String(stats.maxDeg), unit: '°', label: '最陡' }, { value: String(stats.avgDeg), unit: '°', label: '平均' }] : []),
    lengthItem(stats.lengthM),
  ];
  return { items, bars: profileBars(stats.profile), topText: `${stats.topM} m`, bottomText: `${stats.bottomM} m` };
}

const START_ICON = '/packageTrails/marker-start.png';
const FINISH_ICON = '/packageTrails/marker-finish.png';
const ICON_PX = 26;

/**
 * 起点 ▶ / 终点旗标。雪道从高处到低处、缆车从下站到上站；统计里标了 OSM 画反（reversed）就对调，
 * 没有统计数据时按 OSM 画线方向。id 从 idBase 开始，避免和名称标签冲突。
 */
export function endpointMarkers(trails: ResortTrails, selection: Selection, stats: TrailStats | undefined, idBase: number): MapMarker[] {
  if (!selection) return [];
  const feature = selection.kind === 'lift'
    ? trails.lifts.find((l) => l.id === selection.id)
    : trails.pistes.find((p) => p.id === selection.id && !p.area);
  if (!feature || feature.points.length < 2) return [];
  let start = feature.points[0];
  let end = feature.points[feature.points.length - 1];
  if (stats?.reversed) [start, end] = [end, start];
  const marker = (id: number, [latitude, longitude]: [number, number], iconPath: string): MapMarker => ({
    id, latitude, longitude, iconPath, width: ICON_PX, height: ICON_PX, anchor: { x: 0.5, y: 0.5 }, joinCluster: false,
  });
  return [marker(idBase, start, START_ICON), marker(idBase + 1, end, FINISH_ICON)];
}
