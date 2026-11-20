import { MapPoint, MapPolygon, MapPolyline } from '../models/mapMarker';
import { LatLngTuple, Lift, Piste, ResortTrails, TerrainOverlay } from '../models/trails';

export type TrailGroup = 'easy' | 'intermediate' | 'advanced' | 'freeride' | 'unknown';
export type TrailFilter = 'all' | 'easy' | 'intermediate' | 'advanced' | 'other';

/** 难度分组与配色：绿 / 蓝 / 黑为国内外通用的雪道难度色 */
export const GROUP_STYLE: Record<TrailGroup, { label: string; color: string; dotted: boolean }> = {
  easy: { label: '初级', color: '#16A34A', dotted: false },
  intermediate: { label: '中级', color: '#1F5FD1', dotted: false },
  advanced: { label: '高级', color: '#111827', dotted: false },
  freeride: { label: '野雪', color: '#D97706', dotted: true },
  unknown: { label: '未标注', color: '#8A97AA', dotted: false },
};

export const FILTERS: { id: TrailFilter; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'easy', label: '初级' },
  { id: 'intermediate', label: '中级' },
  { id: 'advanced', label: '高级' },
  { id: 'other', label: '其他' },
];

/** 缆车：红色虚线，与绿 / 蓝 / 黑雪道一眼区分 */
export const LIFT_COLOR = '#DC2626';
const LIFT_LABEL: Record<string, string> = {
  cable_car: '索道', gondola: '吊厢', chair_lift: '吊椅', mixed_lift: '吊厢吊椅混合',
  drag_lift: '拖牵', 't-bar': 'T 型拖牵', 'j-bar': '拖牵', platter: '拖牵', rope_tow: '拖绳', magic_carpet: '魔毯',
};
/** 点击时认为「点中」的最小距离（米）；实际容差随缩放按手指大小放大，见 tapToleranceM */
export const TAP_TOLERANCE_M = 40;
/** 手指点击的有效半径（屏幕 px） */
const FINGER_RADIUS_PX = 24;

/** Web Mercator 下某缩放级别每个屏幕 px 对应的地面米数 */
export function metersPerPixel(scale: number, latitude: number): number {
  return (156_543.033_92 * Math.cos((latitude * Math.PI) / 180)) / 2 ** scale;
}

/** 当前缩放下手指半径对应的米数；放大到很近时不低于 TAP_TOLERANCE_M */
export function tapToleranceM(scale: number, latitude: number): number {
  return Math.max(TAP_TOLERANCE_M, metersPerPixel(scale, latitude) * FINGER_RADIUS_PX);
}
const PISTE_WIDTH = 4;
const SELECTED_WIDTH = 8;

export function groupOf(difficulty: string): TrailGroup {
  if (difficulty === 'novice' || difficulty === 'easy') return 'easy';
  if (difficulty === 'intermediate') return 'intermediate';
  if (difficulty === 'advanced' || difficulty === 'expert' || difficulty === 'extreme') return 'advanced';
  if (difficulty === 'freeride') return 'freeride';
  return 'unknown';
}

export function matchesFilter(piste: Piste, filter: TrailFilter): boolean {
  if (filter === 'all') return true;
  const group = groupOf(piste.difficulty);
  if (filter === 'other') return group === 'freeride' || group === 'unknown';
  return group === filter;
}

const toPoints = (points: readonly LatLngTuple[]): MapPoint[] => points.map(([latitude, longitude]) => ({ latitude, longitude }));

export type Selection = { kind: 'piste'; id: number } | { kind: 'lift'; id: number } | null;

export interface TrailOverlays {
  polylines: MapPolyline[];
  polygons: MapPolygon[];
}

/**
 * 生成底图覆盖物（不含选中态）。两个数组末尾各留一个「高亮槽」，选中时只需 setData 这一个下标，
 * 不必把几十 KB 的全部线条重新传给渲染层（真机点击卡顿的主因）。卫星底图较暗，所有线条描 1px 白边。
 */
export function buildOverlays(trails: ResortTrails, filter: TrailFilter, satellite = false): TrailOverlays {
  const visible = trails.pistes.filter((piste) => matchesFilter(piste, filter));
  const outline = satellite ? 1 : 0;
  const pisteLine = (piste: Piste): MapPolyline => {
    const style = GROUP_STYLE[groupOf(piste.difficulty)];
    return {
      points: toPoints(piste.points), color: style.color, width: PISTE_WIDTH, dottedLine: style.dotted,
      borderColor: '#FFFFFF', borderWidth: outline, level: 'abovelabels',
    };
  };
  const liftLine = (lift: Lift): MapPolyline => ({
    points: toPoints(lift.points), color: LIFT_COLOR, width: 2, dottedLine: true,
    borderColor: '#FFFFFF', borderWidth: outline, level: 'abovelabels',
  });
  const slots = highlightSlots(trails, null);
  return {
    polylines: [...trails.lifts.map(liftLine), ...visible.filter((p) => !p.area).map(pisteLine), slots.line],
    polygons: [
      ...visible.filter((piste) => piste.area).map((piste) => {
        const style = GROUP_STYLE[groupOf(piste.difficulty)];
        return { points: toPoints(piste.points), strokeWidth: 1, strokeColor: style.color, fillColor: `${style.color}33`, zIndex: 1 };
      }),
      slots.polygon,
    ],
  };
}

const TRANSPARENT = '#00000000';

/** 高亮槽内容：选中的雪道 / 缆车加粗描白边；未用到的槽画成透明的退化图形占位 */
export function highlightSlots(trails: ResortTrails, selection: Selection): { line: MapPolyline; polygon: MapPolygon } {
  const anchor = [...trails.pistes, ...trails.lifts][0]?.points[0] ?? [0, 0];
  const dot = toPoints([anchor, anchor, anchor]);
  const hiddenLine: MapPolyline = {
    points: dot.slice(0, 2), color: TRANSPARENT, width: 1, dottedLine: false, borderColor: TRANSPARENT, borderWidth: 0, level: 'abovelabels',
  };
  const hiddenPolygon: MapPolygon = { points: dot, strokeWidth: 0, strokeColor: TRANSPARENT, fillColor: TRANSPARENT, zIndex: 2 };
  if (!selection) return { line: hiddenLine, polygon: hiddenPolygon };
  if (selection.kind === 'lift') {
    const lift = trails.lifts.find((l) => l.id === selection.id);
    if (!lift) return { line: hiddenLine, polygon: hiddenPolygon };
    return {
      line: { ...hiddenLine, points: toPoints(lift.points), color: LIFT_COLOR, width: 5, dottedLine: true, borderColor: '#FFFFFF', borderWidth: 2 },
      polygon: hiddenPolygon,
    };
  }
  const piste = trails.pistes.find((p) => p.id === selection.id);
  if (!piste) return { line: hiddenLine, polygon: hiddenPolygon };
  const style = GROUP_STYLE[groupOf(piste.difficulty)];
  if (piste.area) {
    return {
      line: hiddenLine,
      polygon: { points: toPoints(piste.points), strokeWidth: 3, strokeColor: style.color, fillColor: `${style.color}66`, zIndex: 2 },
    };
  }
  return {
    line: {
      ...hiddenLine, points: toPoints(piste.points), color: style.color, width: SELECTED_WIDTH, dottedLine: style.dotted,
      borderColor: '#FFFFFF', borderWidth: 2,
    },
    polygon: hiddenPolygon,
  };
}

/** 点到折线最短距离（米，局部平面近似；雪场尺度内误差可忽略） */
export function distanceToLineM(point: LatLngTuple, line: readonly LatLngTuple[]): number {
  const k = 111_320;
  const cos = Math.cos((point[0] * Math.PI) / 180);
  const project = ([lat, lng]: LatLngTuple): [number, number] => [lng * k * cos, lat * k];
  const [px, py] = project(point);
  let best = Infinity;
  for (let i = 0; i < line.length; i += 1) {
    const [ax, ay] = project(line[i]);
    const [bx, by] = project(line[Math.min(i + 1, line.length - 1)]);
    const dx = bx - ax; const dy = by - ay;
    const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}

/** 射线法判断点是否在多边形内 */
function insidePolygon([lat, lng]: LatLngTuple, ring: readonly LatLngTuple[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [yi, xi] = ring[i]; const [yj, xj] = ring[j];
    if ((yi > lat) !== (yj > lat) && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** 找出点击位置附近最近的可见雪道或缆车；超出容差返回 null。点在雪道面内部算距离 0 */
export function pickFeature(trails: ResortTrails, filter: TrailFilter, point: LatLngTuple, toleranceM = TAP_TOLERANCE_M): Selection {
  let best: Selection = null;
  let bestDist = toleranceM;
  for (const piste of trails.pistes) {
    if (!matchesFilter(piste, filter)) continue;
    const d = piste.area && insidePolygon(point, piste.points) ? 0 : distanceToLineM(point, piste.points);
    if (d <= bestDist) { bestDist = d; best = { kind: 'piste', id: piste.id }; }
  }
  for (const lift of trails.lifts) {
    const d = distanceToLineM(point, lift.points);
    if (d <= bestDist) { bestDist = d; best = { kind: 'lift', id: lift.id }; }
  }
  return best;
}

export function lineLengthM(points: readonly LatLngTuple[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) total += distanceToLineM(points[i - 1], [points[i], points[i]]);
  return total;
}

export interface FeatureInfo {
  title: string;
  subtitle: string;
  color: string;
}

export function describeFeature(trails: ResortTrails, selection: Selection): FeatureInfo | null {
  if (!selection) return null;
  if (selection.kind === 'piste') {
    const piste = trails.pistes.find((p) => p.id === selection.id);
    if (!piste) return null;
    const style = GROUP_STYLE[groupOf(piste.difficulty)];
    const length = piste.area ? '雪道面' : `约 ${Math.round(lineLengthM(piste.points) / 10) * 10} 米`;
    return { title: piste.name || '未命名雪道', subtitle: `${style.label} · ${length}`, color: style.color };
  }
  const lift = trails.lifts.find((l) => l.id === selection.id);
  if (!lift) return null;
  return {
    title: lift.name || '未命名缆车',
    subtitle: `${LIFT_LABEL[lift.kind] ?? '缆车'} · 约 ${Math.round(lineLengthM(lift.points) / 10) * 10} 米`,
    color: LIFT_COLOR,
  };
}

/** 选中要素的几何点，用于把镜头对准它 */
export function featurePoints(trails: ResortTrails, selection: Selection): MapPoint[] {
  if (!selection) return [];
  const list: readonly (Piste | Lift)[] = selection.kind === 'piste' ? trails.pistes : trails.lifts;
  const feature = list.find((f) => f.id === selection.id);
  return feature ? toPoints(feature.points) : [];
}

/** 视野范围：每条线取首尾点，足够框住整个雪场 */
export function boundsPoints(trails: ResortTrails): MapPoint[] {
  const ends = [...trails.pistes, ...trails.lifts].flatMap((f) => [f.points[0], f.points[f.points.length - 1]]);
  return toPoints(ends);
}

/** 图例：只列当前雪场实际出现的难度 */
export function legendFor(trails: ResortTrails): { label: string; color: string; dotted: boolean }[] {
  const present = new Set(trails.pistes.map((p) => groupOf(p.difficulty)));
  const groups = (Object.keys(GROUP_STYLE) as TrailGroup[]).filter((g) => present.has(g)).map((g) => GROUP_STYLE[g]);
  return trails.lifts.length > 0 ? [...groups, { label: '缆车', color: LIFT_COLOR, dotted: true }] : groups;
}

/** 地形贴图的地图参数；贴在雪道线下方（雪道线 level 为 abovelabels） */
export function terrainBounds(terrain: TerrainOverlay): { southwest: MapPoint; northeast: MapPoint } {
  return {
    southwest: { latitude: terrain.south, longitude: terrain.west },
    northeast: { latitude: terrain.north, longitude: terrain.east },
  };
}

/** 放大到这个缩放级别及以上才显示雪道 / 缆车名称（与 Slopes 一样，缩小时只看线） */
export const LABEL_MIN_SCALE = 15;

/** 文字颜色：与线同色，但浅灰的「未标注」加深一点，保证在白色描边上读得清 */
export function labelColor(color: string): string {
  return color === GROUP_STYLE.unknown.color ? '#5B6678' : color;
}

/** 折线按长度取中点，并返回中点所在线段（用于确定文字方向） */
export function midpointAlong(points: readonly LatLngTuple[]): { at: LatLngTuple; from: LatLngTuple; to: LatLngTuple } {
  const half = lineLengthM(points) / 2;
  let walked = 0;
  for (let i = 1; i < points.length; i += 1) {
    const seg = lineLengthM([points[i - 1], points[i]]);
    if (walked + seg >= half && seg > 0) {
      const t = (half - walked) / seg;
      const at: LatLngTuple = [points[i - 1][0] + (points[i][0] - points[i - 1][0]) * t, points[i - 1][1] + (points[i][1] - points[i - 1][1]) * t];
      return { at, from: points[i - 1], to: points[i] };
    }
    walked += seg;
  }
  return { at: points[0], from: points[0], to: points[points.length - 1] };
}

/**
 * 文字沿线方向的屏幕角度（度，顺时针为正，以正东为 0），并保证文字不倒着读：结果在 (-90, 90]。
 */
export function uprightAngle(from: LatLngTuple, to: LatLngTuple): number {
  const cos = Math.cos((from[0] * Math.PI) / 180);
  const dx = (to[1] - from[1]) * cos;
  const dy = -(to[0] - from[0]);
  if (dx === 0 && dy === 0) return 0;
  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle > 90) angle -= 180;
  if (angle <= -90) angle += 180;
  return Math.round(angle * 10) / 10 || 0; // 去掉 -0
}

function centroid(points: readonly LatLngTuple[]): LatLngTuple {
  const sum = points.reduce<LatLngTuple>((acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

export interface LabelPlacement {
  text: string;
  color: string;
  latitude: number;
  longitude: number;
  /** 顺时针旋转角度（度） */
  rotate: number;
  target: Selection;
}

/** 有名字的可见雪道与缆车：标在线的中点，文字顺着线走（像 Slopes）；雪道面标在中心、水平 */
export function labelPlacements(trails: ResortTrails, filter: TrailFilter): LabelPlacement[] {
  const out: LabelPlacement[] = [];
  for (const piste of trails.pistes) {
    if (!piste.name || !matchesFilter(piste, filter)) continue;
    const color = labelColor(GROUP_STYLE[groupOf(piste.difficulty)].color);
    const target: Selection = { kind: 'piste', id: piste.id };
    if (piste.area) {
      const [latitude, longitude] = centroid(piste.points);
      out.push({ text: piste.name, color, latitude, longitude, rotate: 0, target });
    } else {
      const mid = midpointAlong(piste.points);
      out.push({ text: piste.name, color, latitude: mid.at[0], longitude: mid.at[1], rotate: uprightAngle(mid.from, mid.to), target });
    }
  }
  for (const lift of trails.lifts) {
    if (!lift.name) continue;
    const mid = midpointAlong(lift.points);
    out.push({ text: lift.name, color: LIFT_COLOR, latitude: mid.at[0], longitude: mid.at[1], rotate: uprightAngle(mid.from, mid.to), target: { kind: 'lift', id: lift.id } });
  }
  return out;
}

/** 选中项占用哪个高亮槽：线状雪道与缆车用线槽，雪道面用面槽 */
export function slotOf(trails: ResortTrails, selection: Selection): 'line' | 'polygon' | null {
  if (!selection) return null;
  if (selection.kind === 'lift') return 'line';
  const piste = trails.pistes.find((p) => p.id === selection.id);
  if (!piste) return null;
  return piste.area ? 'polygon' : 'line';
}

export function sameSelection(a: Selection, b: Selection): boolean {
  return a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);
}

export interface MapRegion {
  southwest: MapPoint;
  northeast: MapPoint;
}

/**
 * 要素是否已在视野「舒适区」内（四周各收进 marginRatio，并给底部信息卡多留 bottomRatio）。
 * 在里面就不动镜头——每次点击都缩放跳动是真机上「不丝滑」的主要感受。
 */
export function isComfortablyVisible(points: readonly MapPoint[], region: MapRegion, marginRatio = 0.08, bottomRatio = 0.22): boolean {
  if (points.length === 0) return true;
  const latSpan = region.northeast.latitude - region.southwest.latitude;
  const lngSpan = region.northeast.longitude - region.southwest.longitude;
  const south = region.southwest.latitude + latSpan * bottomRatio;
  const north = region.northeast.latitude - latSpan * marginRatio;
  const west = region.southwest.longitude + lngSpan * marginRatio;
  const east = region.northeast.longitude - lngSpan * marginRatio;
  return points.every((p) => p.latitude >= south && p.latitude <= north && p.longitude >= west && p.longitude <= east);
}
