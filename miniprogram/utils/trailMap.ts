import { MapCircle, MapPoint, MapPolygon, MapPolyline } from '../models/mapMarker';
import { LatLngTuple, Lift, Piste, ResortTrails, TerrainOverlay } from '../models/trails';
import { localFrame, Occupancy, placeAlongPath } from './curvedLabels';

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

/** 筛选按钮：通用雪道难度标志（初级绿圆、中级蓝方、高级黑菱形），颜色与线条一致 */
export interface FilterChip {
  id: TrailFilter;
  label: string;
  /** 图标形状；全部不带图标 */
  shape: 'none' | 'circle' | 'square' | 'diamond';
  color: string;
}

export const FILTERS: FilterChip[] = [
  { id: 'all', label: '全部', shape: 'none', color: '#0F1A2A' },
  { id: 'easy', label: '初级', shape: 'circle', color: '#16A34A' },
  { id: 'intermediate', label: '中级', shape: 'square', color: '#1F5FD1' },
  { id: 'advanced', label: '高级', shape: 'diamond', color: '#111827' },
  { id: 'other', label: '其他', shape: 'circle', color: '#8A97AA' },
];

/** 缆车：红色虚线，与绿 / 蓝 / 黑雪道一眼区分 */
/** 缆车：酒红，和红色急救 / SOS 区分开 */
export const LIFT_COLOR = '#8E1B3A';
const LIFT_LABEL: Record<string, string> = {
  cable_car: '索道', gondola: '吊厢', chair_lift: '吊椅', mixed_lift: '吊厢吊椅混合',
  drag_lift: '拖牵', 't-bar': 'T 型拖牵', 'j-bar': '拖牵', platter: '拖牵', rope_tow: '拖绳', magic_carpet: '魔毯',
};
/** 点击时认为「点中」的最小距离（米）；实际容差随缩放按手指大小放大，见 tapToleranceM */
export const TAP_TOLERANCE_M = 40;
/** 手指点击的有效半径（屏幕 px） */
const FINGER_RADIUS_PX = 32;

/** Web Mercator 下某缩放级别每个屏幕 px 对应的地面米数 */
export function metersPerPixel(scale: number, latitude: number): number {
  return (156_543.033_92 * Math.cos((latitude * Math.PI) / 180)) / 2 ** scale;
}

/** 当前缩放下手指半径对应的米数；放大到很近时不低于 TAP_TOLERANCE_M */
export function tapToleranceM(scale: number, latitude: number): number {
  return Math.max(TAP_TOLERANCE_M, metersPerPixel(scale, latitude) * FINGER_RADIUS_PX);
}
/** 随缩放变化的线条样式：拉远时更细、更淡，越放大越粗（像 Slopes，放大后雪道是一条宽带） */
export interface LineStyle {
  /** 缩放档位（13–18），档位变了才需要重画 */
  bucket: number;
  piste: number;
  lift: number;
  selected: number;
  /** 颜色透明度后缀（两位十六进制），'' 表示不透明 */
  alpha: string;
}

const LINE_STYLES: Record<number, Omit<LineStyle, 'bucket'>> = {
  13: { piste: 2, lift: 2, selected: 5, alpha: 'BF' },
  14: { piste: 2.5, lift: 2.5, selected: 6, alpha: 'D9' },
  15: { piste: 3, lift: 3, selected: 8, alpha: 'F2' },
  16: { piste: 4, lift: 3.5, selected: 10, alpha: '' },
  17: { piste: 6, lift: 4, selected: 12, alpha: '' },
  18: { piste: 8, lift: 5, selected: 14, alpha: '' },
};

export function lineStyleFor(scale: number): LineStyle {
  const bucket = Math.max(13, Math.min(18, Math.floor(scale)));
  return { bucket, ...LINE_STYLES[bucket] };
}

/** 卫星图底色深，线条一律不透明，否则会被吃掉 */
const withAlpha = (color: string, style: LineStyle, satellite: boolean) => (satellite || !style.alpha ? color : `${color}${style.alpha}`);

/** 选中某条雪道 / 缆车时，其余线条淡到约 25%（卫星图上 35%，否则看不见） */
const DIM_ALPHA = '40';
const DIM_ALPHA_SATELLITE = '59';
const dimmed = (color: string, satellite: boolean) => `${color}${satellite ? DIM_ALPHA_SATELLITE : DIM_ALPHA}`;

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
export function buildOverlays(
  trails: ResortTrails, filter: TrailFilter, satellite = false, line: LineStyle = lineStyleFor(16), focus = false,
): TrailOverlays {
  // 筛选不隐藏其他难度，只把它们变淡（和选中时的变淡一致），先画在下面
  const matching = trails.pistes.filter((piste) => matchesFilter(piste, filter));
  const others = trails.pistes.filter((piste) => !matchesFilter(piste, filter));
  const outline = satellite && !focus ? 1 : 0;
  const tint = (color: string) => (focus ? dimmed(color, satellite) : withAlpha(color, line, satellite));
  const pisteLine = (piste: Piste, faded = false): MapPolyline => {
    const style = GROUP_STYLE[groupOf(piste.difficulty)];
    return {
      points: toPoints(piste.points), color: faded ? dimmed(style.color, satellite) : tint(style.color), width: line.piste, dottedLine: style.dotted,
      borderColor: '#FFFFFF', borderWidth: faded ? 0 : outline, level: 'abovelabels',
    };
  };
  const areaPolygon = (piste: Piste, faded: boolean): MapPolygon => {
    const style = GROUP_STYLE[groupOf(piste.difficulty)];
    const dim = focus || faded;
    return {
      points: toPoints(piste.points), strokeWidth: 1, strokeColor: dim ? dimmed(style.color, satellite) : style.color,
      fillColor: `${style.color}${dim ? '14' : '33'}`, zIndex: 1,
    };
  };
  const liftLine = (lift: Lift): MapPolyline => ({
    points: toPoints(lift.points), color: focus ? tint(LIFT_COLOR) : LIFT_COLOR, width: line.lift, dottedLine: true,
    borderColor: '#FFFFFF', borderWidth: outline, level: 'abovelabels',
  });
  const slots = highlightSlots(trails, null, line);
  return {
    polylines: [
      ...others.filter((p) => !p.area).map((p) => pisteLine(p, true)),
      ...trails.lifts.map(liftLine),
      ...matching.filter((p) => !p.area).map((p) => pisteLine(p)),
      slots.line,
    ],
    polygons: [
      ...others.filter((p) => p.area).map((p) => areaPolygon(p, true)),
      ...matching.filter((p) => p.area).map((p) => areaPolygon(p, false)),
      slots.polygon,
    ],
  };
}

const TRANSPARENT = '#00000000';

/** 高亮槽内容：选中的雪道 / 缆车加粗描白边；未用到的槽画成透明的退化图形占位 */
export function highlightSlots(trails: ResortTrails, selection: Selection, lineStyle: LineStyle = lineStyleFor(16)): { line: MapPolyline; polygon: MapPolygon } {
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
      line: { ...hiddenLine, points: toPoints(lift.points), color: LIFT_COLOR, width: Math.max(4, lineStyle.lift * 2), dottedLine: true },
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
      ...hiddenLine, points: toPoints(piste.points), color: style.color, width: lineStyle.selected, dottedLine: style.dotted,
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
  /** 地图上画了起止点（线状雪道和缆车） */
  endpoints: boolean;
}

export function describeFeature(trails: ResortTrails, selection: Selection): FeatureInfo | null {
  if (!selection) return null;
  if (selection.kind === 'piste') {
    const piste = trails.pistes.find((p) => p.id === selection.id);
    if (!piste) return null;
    const style = GROUP_STYLE[groupOf(piste.difficulty)];
    const length = piste.area ? '雪道面' : `约 ${Math.round(lineLengthM(piste.points) / 10) * 10} 米`;
    return { title: piste.name || '未命名雪道', subtitle: `${style.label} · ${length}`, color: style.color, endpoints: !piste.area };
  }
  const lift = trails.lifts.find((l) => l.id === selection.id);
  if (!lift) return null;
  return {
    title: lift.name || '未命名缆车',
    subtitle: `${LIFT_LABEL[lift.kind] ?? '缆车'} · 约 ${Math.round(lineLengthM(lift.points) / 10) * 10} 米`,
    color: LIFT_COLOR,
    endpoints: true,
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
/** 聚类格子边长（米）：相距约一格以内的线路算连在一起 */
const CLUSTER_CELL_M = 1000;
/** 最大的一群至少占这么多线路，才只框它；否则（如几条分散的观光索道）全部框进去 */
const MAIN_CLUSTER_SHARE = 0.6;

/**
 * 进场取景用的线路：OSM 里常把几公里外的零散线路（观光索道、别的小片区）也算进雪场，
 * 全框进去主雪场就被挤到屏幕一角。按网格把相连的线路聚成群，只取最大的那群；线路本身照常全部画出来。
 */
export function mainClusterFeatures(trails: ResortTrails): { points: LatLngTuple[] }[] {
  const features: { points: LatLngTuple[] }[] = [...trails.pistes, ...trails.lifts];
  if (features.length < 3) return features;
  const lat0 = features[0].points[0][0];
  const cellLat = CLUSTER_CELL_M / 111_320;
  const cellLng = cellLat / Math.cos((lat0 * Math.PI) / 180);
  const parent = features.map((_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  const union = (a: number, b: number) => { parent[find(a)] = find(b); };
  const cells = new Map<string, number>();
  features.forEach((f, i) => {
    for (const [lat, lng] of f.points) {
      const key = `${Math.floor(lat / cellLat)},${Math.floor(lng / cellLng)}`;
      const owner = cells.get(key);
      if (owner === undefined) cells.set(key, i);
      else union(i, owner);
    }
  });
  // 相邻格子也算相连
  for (const [key, owner] of cells) {
    const [r, c] = key.split(',').map(Number);
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        const other = cells.get(`${r + dr},${c + dc}`);
        if (other !== undefined) union(owner, other);
      }
    }
  }
  const groups = new Map<number, { points: LatLngTuple[] }[]>();
  features.forEach((f, i) => {
    const root = find(i);
    groups.set(root, [...(groups.get(root) ?? []), f]);
  });
  const largest = [...groups.values()].reduce((a, b) => (b.length > a.length ? b : a));
  return largest.length >= features.length * MAIN_CLUSTER_SHARE ? largest : features;
}

/** 进场取景的点：主雪场各线路的起止点 */
export function boundsPoints(trails: ResortTrails): MapPoint[] {
  return toPoints(mainClusterFeatures(trails).flatMap((f) => [f.points[0], f.points[f.points.length - 1]]));
}

/** 进场时的地图中心：主雪场外接框的中心（以前取第一个点，可能正好落在离群线路上） */
export function fitCenter(trails: ResortTrails): MapPoint {
  const pts = boundsPoints(trails);
  const lats = pts.map((p) => p.latitude);
  const lngs = pts.map((p) => p.longitude);
  return { latitude: (Math.min(...lats) + Math.max(...lats)) / 2, longitude: (Math.min(...lngs) + Math.max(...lngs)) / 2 };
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

/** 放大到这个缩放级别及以上才显示雪道 / 缆车名称：大多数雪场进场就是 13 级左右，一进来就有名字；放不下的名字由排版自动略过 */
export const LABEL_MIN_SCALE = 13;
/** 沿线排字时的字间距（px）：逐字旋转后紧贴在一起不好认，拉开一点 */
export const LETTER_SPACING_PX = 3.5;

/** 文字颜色：与线同色，但浅灰的「未标注」加深一点，保证在白色描边上读得清 */
export function labelColor(color: string): string {
  return color === GROUP_STYLE.unknown.color ? '#5B6678' : color;
}

function centroid(points: readonly LatLngTuple[]): LatLngTuple {
  const sum = points.reduce<LatLngTuple>((acc, [lat, lng]) => [acc[0] + lat, acc[1] + lng], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

export interface LabelSource {
  text: string;
  color: string;
  /** 线状要素的折线；雪道面为 null（在中心水平标注） */
  path: readonly LatLngTuple[] | null;
  center: LatLngTuple;
  target: Selection;
  lengthM: number;
}

/** 有名字的可见雪道与缆车；长的优先（更容易放得下，也更重要） */
export function labelSources(trails: ResortTrails, filter: TrailFilter): LabelSource[] {
  const out: LabelSource[] = [];
  for (const piste of trails.pistes) {
    if (!piste.name || !matchesFilter(piste, filter)) continue;
    out.push({
      text: piste.name,
      color: labelColor(GROUP_STYLE[groupOf(piste.difficulty)].color),
      path: piste.area ? null : piste.points,
      center: centroid(piste.points),
      target: { kind: 'piste', id: piste.id },
      lengthM: lineLengthM(piste.points),
    });
  }
  for (const lift of trails.lifts) {
    if (!lift.name) continue;
    out.push({ text: lift.name, color: LIFT_COLOR, path: lift.points, center: centroid(lift.points), target: { kind: 'lift', id: lift.id }, lengthM: lineLengthM(lift.points) });
  }
  return out.sort((x, y) => y.lengthM - x.lengthM);
}

export interface LabelGlyph {
  /** 要画的文字：沿线时是单个字，雪道面是整个名字 */
  text: string;
  color: string;
  latitude: number;
  longitude: number;
  rotate: number;
}

export interface LaidOutLabel {
  target: Selection;
  glyphs: LabelGlyph[];
}

/**
 * 按当前缩放排版所有名字：线状的逐字沿线排，雪道面水平居中；放不下或会和已排好的名字重叠就跳过。
 * advance(text, color) 返回文字宽度（px），由调用方用画布量好。
 */
export function layoutLabels(
  sources: readonly LabelSource[],
  scale: number,
  advance: (text: string, color: string) => number,
  mapRotateDeg = 0,
  markerRotatesWithMap = false,
  glyphHeightPx = 13,
): LaidOutLabel[] {
  if (sources.length === 0) return [];
  const frame = localFrame(sources[0].center);
  const mpp = metersPerPixel(scale, sources[0].center[0]);
  const occupancy = new Occupancy(glyphHeightPx * mpp);
  const out: LaidOutLabel[] = [];
  for (const source of sources) {
    if (source.path) {
      const chars = Array.from(source.text);
      const placed = placeAlongPath(source.path, chars.map((c) => advance(c, source.color) + LETTER_SPACING_PX), mpp, frame, { mapRotateDeg, markerRotatesWithMap });
      if (!placed || !occupancy.tryClaim(placed)) continue;
      out.push({
        target: source.target,
        glyphs: placed.map((g, i) => ({ text: chars[i], color: source.color, latitude: g.latitude, longitude: g.longitude, rotate: g.rotate })),
      });
    } else {
      const [x, y] = frame.toXY(source.center);
      const halfW = (advance(source.text, source.color) * mpp) / 2;
      if (!occupancy.tryClaim([{ x: x - halfW, y }, { x, y }, { x: x + halfW, y }])) continue;
      out.push({ target: source.target, glyphs: [{ text: source.text, color: source.color, latitude: source.center[0], longitude: source.center[1], rotate: 0 }] });
      // 雪道面的名字始终水平（相对屏幕），旋转地图也不用变
    }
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

/** 缆车站点在屏幕上的半径（px）：随缩放换算成米，任何缩放下看起来都一样大 */
/** 缆车站点：比缆车线粗约 3px 的酒红实心圆 */
export interface LiftStation {
  latitude: number;
  longitude: number;
  liftId: number;
}

export function liftStations(trails: ResortTrails): LiftStation[] {
  return trails.lifts.flatMap((lift) => [lift.points[0], lift.points[lift.points.length - 1]].map(([latitude, longitude]) => ({ latitude, longitude, liftId: lift.id })));
}

/** 站点圆点直径比线宽多出的像素 */
export const STATION_EXTRA_PX = 3;

/**
 * 站点画成 circle：真机上 marker 图标不按设定的小尺寸显示，会偏大。
 * circle 半径单位是米，所以每次缩放结束都要按当前（带小数的）缩放重算，保持「线宽 + 3px」的直径。
 */
export function liftStationCircles(trails: ResortTrails, scale: number, focus = false): MapCircle[] {
  const anchor = trails.lifts[0]?.points[0];
  if (!anchor) return [];
  const diameterPx = lineStyleFor(scale).lift + STATION_EXTRA_PX;
  const radius = (diameterPx / 2) * metersPerPixel(scale, anchor[0]);
  const color = focus ? `${LIFT_COLOR}${DIM_ALPHA}` : LIFT_COLOR;
  return liftStations(trails).map(({ latitude, longitude }) => ({ latitude, longitude, radius, color, fillColor: color, strokeWidth: 0 }));
}

