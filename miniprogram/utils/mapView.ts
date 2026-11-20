import { MapMarker, MapPoint, MapPolygon } from '../models/mapMarker';
import { Region, Resort } from '../models/types';
import { sumSnowfall } from './snow';
import { formatSnowCm, SNOW_BINS, SnowBin, snowBin } from './snowCells';

export const MAP_FORECAST_DAYS = 5;
/** 图钉 24×32，尖端落在雪场位置；选中时放大一号 */
const PIN_W = 24;
const PIN_H = 32;
const PIN_SELECTED_SCALE = 1.25;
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

/** 图钉图标按色阶档位编号：/assets/pin-0.png（无雪）… pin-6.png（30cm+），由 scripts/gen-map-pins.mts 生成 */
export function markerIconPath(binId: SnowBin['id']): string {
  return `/assets/pin-${SNOW_BINS.findIndex((bin) => bin.id === binId)}.png`;
}

const LABEL_FONT_PX = 12;
const LABEL_PADDING_PX = 5;
/** 标签放在图钉尖端正下方 */
const LABEL_OFFSET_Y = 4;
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
    width: Math.round(PIN_W * (selected ? PIN_SELECTED_SCALE : 1)),
    height: Math.round(PIN_H * (selected ? PIN_SELECTED_SCALE : 1)),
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

/** 片区这段时间雪最大的那家所在的色阶档 */
export function regionBin(inRegion: readonly Resort[], window: SnowWindow): SnowBin {
  const values = inRegion.map((r) => windowSnow(r, window)).filter((v): v is number => v !== null);
  return snowBin(values.length > 0 ? Math.max(...values) : 0);
}

/** 片区名字：不带圆点，只是一块白底文字，放在片区雪场的中心 */
export function buildRegionLabel(region: Region, inRegion: readonly Resort[], id: number, window: SnowWindow, at?: MapPoint, aside = false): MapMarker {
  const bin = regionBin(inRegion, window);
  const center = at ?? regionCenter(inRegion);
  const snowy = bin.id !== 'none';
  return {
    id,
    latitude: center.latitude,
    longitude: center.longitude,
    iconPath: '/assets/blank.png',
    width: 1,
    height: 1,
    joinCluster: false,
    label: {
      content: region,
      color: snowy ? '#1F5FD1' : '#56657C',
      fontSize: 13,
      // aside：和南边紧挨着的片区名字错开，放到这个位置的右侧
      anchorX: aside ? 8 : -Math.round(estimateLabelWidth(region) / 2),
      anchorY: aside ? -28 : -14,
      borderWidth: 1,
      borderColor: snowy ? bin.dot : '#D5DCE6',
      borderRadius: 12,
      bgColor: '#FFFFFF',
      padding: LABEL_PADDING_PX,
      textAlign: 'center',
    },
  };
}

/** 边界外框的中心；没有边界时为 null */
export function boundsCenter(rings: readonly (readonly number[])[]): MapPoint | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const ring of rings) {
    for (let i = 0; i + 1 < ring.length; i += 2) {
      minLng = Math.min(minLng, ring[i]);
      maxLng = Math.max(maxLng, ring[i]);
      minLat = Math.min(minLat, ring[i + 1]);
      maxLat = Math.max(maxLat, ring[i + 1]);
    }
  }
  return Number.isFinite(minLat) ? { latitude: (minLat + maxLat) / 2, longitude: (minLng + maxLng) / 2 } : null;
}

/** 全国视图下两个片区名字离得这么近（度）就会叠在一起 */
const LABEL_CLASH_LAT_DEG = 2;
const LABEL_CLASH_LNG_DEG = 4;

export interface MapMarkerOptions {
  scale: number;
  /** 正在看的地区：它的雪场总是展开 */
  focusRegion: Region | null;
  /** 选中雪场的下标；-1 为没有 */
  selectedIndex: number;
  window: SnowWindow;
  regions: readonly Region[];
  /** 片区边界：有的话名字放在边界外框中心，而不是雪场中心（雪场常挤在片区一角） */
  bounds?: Readonly<Record<string, readonly (readonly number[])[]>>;
}

/**
 * 地图标记：缩放小于 REGION_SPLIT_SCALE 时，每个片区只有一个名字（正在看的片区除外，直接展开）；
 * 放大后全部展开成雪场圆点。雪场 id 为下标，片区名字 id 为 REGION_ID_BASE + 片区序号。
 */
export function buildMapMarkers(resorts: readonly Resort[], options: MapMarkerOptions): MapMarker[] {
  const expandAll = options.scale >= REGION_SPLIT_SCALE;
  const markers: MapMarker[] = [];
  // 片区名字的位置；与南边紧挨着的名字错开（崇礼在河北里，紧挨京津冀）
  const labelAt = new Map(options.regions.map((region) => [region, options.bounds ? boundsCenter(options.bounds[region] ?? []) : null]));
  const aside = (region: Region) => {
    const c = labelAt.get(region);
    return !!c && [...labelAt.entries()].some(([other, o]) => other !== region && o !== null
      && o.latitude < c.latitude && c.latitude - o.latitude < LABEL_CLASH_LAT_DEG && Math.abs(c.longitude - o.longitude) < LABEL_CLASH_LNG_DEG);
  };
  options.regions.forEach((region, regionIndex) => {
    const inRegion = resorts.map((resort, index) => ({ resort, index })).filter(({ resort }) => resort.region === region);
    if (inRegion.length === 0) return;
    if (expandAll || region === options.focusRegion) {
      for (const { resort, index } of inRegion) markers.push(buildResortMarker(resort, index, index === options.selectedIndex, options.window));
    } else {
      const box = labelAt.get(region) ?? null;
      markers.push(buildRegionLabel(region, inRegion.map(({ resort }) => resort), REGION_ID_BASE + regionIndex, options.window, box ?? undefined, aside(region)));
    }
  });
  return markers;
}

type Bounds = Readonly<Record<string, readonly (readonly number[])[]>>;

const toPoints = (ring: readonly number[]): MapPoint[] => {
  const points: MapPoint[] = [];
  for (let i = 0; i + 1 < ring.length; i += 2) points.push({ latitude: ring[i + 1], longitude: ring[i] });
  return points;
};

/** 没雪的片区也淡淡铺一层灰，让人知道这里是一个片区 */
const QUIET_FILL = '#8A97AA1F';

/**
 * 片区填色：每个片区按这段时间雪最大的那家上色，只填色、不描边（国界线由腾讯底图自己显示）。
 * 选中的片区换成细边界，加深填色并描边高亮；其余片区变淡做背景。
 */
export function buildRegionPolygons(
  resorts: readonly Resort[],
  options: { regions: readonly Region[]; focusRegion: Region | null; window: SnowWindow; coarse: Bounds; fine: Bounds },
): MapPolygon[] {
  const polygons: MapPolygon[] = [];
  for (const region of options.regions) {
    const inRegion = resorts.filter((r) => r.region === region);
    if (inRegion.length === 0) continue;
    const bin = regionBin(inRegion, options.window);
    const snowy = bin.id !== 'none';
    const focused = region === options.focusRegion;
    const dimmed = options.focusRegion !== null && !focused;
    const rings = (focused ? options.fine : options.coarse)[region] ?? [];
    for (const ring of rings) {
      polygons.push({
        points: toPoints(ring),
        strokeWidth: focused ? 2 : 0,
        strokeColor: focused ? (snowy ? bin.dot : '#56657C') : '#00000000',
        fillColor: focused ? `${snowy ? bin.dot : '#8A97AA'}33` : dimmed ? '#8A97AA12' : snowy ? `${bin.dot}59` : QUIET_FILL,
        zIndex: focused ? 2 : 1,
      });
    }
  }
  return polygons;
}

/** 点（经纬度）是否落在环内：射线法 */
function insideRing(lat: number, lng: number, ring: readonly number[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 2; i + 1 < ring.length; j = i, i += 2) {
    const xi = ring[i];
    const yi = ring[i + 1];
    const xj = ring[j];
    const yj = ring[j + 1];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 点在地图上时落在哪个片区（按粗边界判断）；崇礼在河北里面，先判断小的 */
export function regionAt(lat: number, lng: number, regions: readonly Region[], bounds: Bounds): Region | null {
  const ordered = [...regions].sort((a, b) => (bounds[a]?.flat().length ?? 0) - (bounds[b]?.flat().length ?? 0));
  for (const region of ordered) {
    if ((bounds[region] ?? []).some((ring) => insideRing(lat, lng, ring))) return region;
  }
  return null;
}
