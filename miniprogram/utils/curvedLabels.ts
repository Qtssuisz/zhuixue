import { LatLngTuple } from '../models/trails';

/**
 * 沿线排字（Slopes 那种名字顺着雪道拐弯）：每个字单独定位、单独旋转。
 * 纯计算，不依赖小程序 API；字宽由调用方量好传入（px）。
 */

const M_PER_DEG = 111_320;

/** 以 origin 为原点的局部平面坐标（米，x 向东、y 向北） */
export interface LocalFrame {
  toXY(point: LatLngTuple): [number, number];
  toLatLng(x: number, y: number): LatLngTuple;
}

export function localFrame(origin: LatLngTuple): LocalFrame {
  const cos = Math.cos((origin[0] * Math.PI) / 180);
  return {
    toXY: ([lat, lng]) => [(lng - origin[1]) * M_PER_DEG * cos, (lat - origin[0]) * M_PER_DEG],
    toLatLng: (x, y) => [origin[0] + y / M_PER_DEG, origin[1] + x / (M_PER_DEG * cos)],
  };
}

interface Path {
  xy: [number, number][];
  /** 每个顶点处的累计长度 */
  cum: number[];
  length: number;
}

function buildPath(xy: [number, number][]): Path {
  const cum = [0];
  for (let i = 1; i < xy.length; i += 1) cum.push(cum[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
  return { xy, cum, length: cum[cum.length - 1] };
}

function pointAt(path: Path, s: number): [number, number] {
  const d = Math.max(0, Math.min(path.length, s));
  let i = 1;
  while (i < path.cum.length - 1 && path.cum[i] < d) i += 1;
  const seg = path.cum[i] - path.cum[i - 1];
  const t = seg === 0 ? 0 : (d - path.cum[i - 1]) / seg;
  const [ax, ay] = path.xy[i - 1];
  const [bx, by] = path.xy[i];
  return [ax + (bx - ax) * t, ay + (by - ay) * t];
}

export interface PlacedGlyph {
  latitude: number;
  longitude: number;
  /** marker 的 rotate（度，顺时针）：按 markerRotatesWithMap 换算，保证在屏幕上是正的 */
  rotate: number;
  /** 局部平面坐标，用于避让 */
  x: number;
  y: number;
}

export interface PathLabelOptions {
  /** 地图当前旋转角（度，顺时针）：字要相对屏幕摆正，阅读方向也按屏幕判断 */
  mapRotateDeg?: number;
  /**
   * marker 的 rotate 是否跟着地图一起转。实测：开发者工具模拟器里是（相对地图），
   * 真机上不是（相对屏幕）。相对地图时要先扣掉地图旋转。
   */
  markerRotatesWithMap?: boolean;
  /** 名字两端各留出的线长比例：太贴端点不好看 */
  endMarginRatio?: number;
  /** 相邻两字的最大转角（度）：拐得太急就不标，免得字挤成一团 */
  maxTurnDeg?: number;
}

/**
 * 把一串字（advances 为每个字的宽度，px）居中排在折线上。
 * 返回每个字的位置和角度；线太短或拐得太急时返回 null。
 * 文字总是从屏幕左往右读：如果线在名字所在那段（按地图当前旋转后的屏幕方向）是往左走的，就反过来排；
 * 角度按屏幕算（保证字是正的）；如果 marker 的 rotate 会跟着地图转（模拟器），再扣掉地图旋转。
 */
export function placeAlongPath(
  points: readonly LatLngTuple[],
  advances: readonly number[],
  metersPerPx: number,
  frame: LocalFrame,
  options: PathLabelOptions = {},
): PlacedGlyph[] | null {
  const endMargin = options.endMarginRatio ?? 0.08;
  const maxTurn = options.maxTurnDeg ?? 40;
  const rad = ((options.mapRotateDeg ?? 0) * Math.PI) / 180;
  const cosR = Math.cos(rad);
  const sinR = Math.sin(rad);
  // 地理平面（x 东、y 北）→ 屏幕方向（地图顺时针转了 R 度后，x 向右、y 向上）
  const toScreen = (dx: number, dy: number): [number, number] => [dx * cosR + dy * sinR, -dx * sinR + dy * cosR];
  if (points.length < 2 || advances.length === 0) return null;
  let path = buildPath(points.map((p) => frame.toXY(p)));
  const total = advances.reduce((a, b) => a + b, 0) * metersPerPx;
  if (total > path.length * (1 - endMargin * 2)) return null;
  const start = (path.length - total) / 2;
  const head = pointAt(path, start);
  const tail = pointAt(path, start + total);
  if (toScreen(tail[0] - head[0], tail[1] - head[1])[0] < 0) path = buildPath([...path.xy].reverse());

  const glyphs: PlacedGlyph[] = [];
  let offset = start;
  let prevAngle: number | null = null;
  for (const advance of advances) {
    const w = advance * metersPerPx;
    const center = offset + w / 2;
    // 切线取这个字前后各半个字宽的弦，拐弯处更平滑
    const [x0, y0] = pointAt(path, center - w * 0.6);
    const [x1, y1] = pointAt(path, center + w * 0.6);
    const [sx, sy] = toScreen(x1 - x0, y1 - y0);
    const angle = (Math.atan2(-sy, sx) * 180) / Math.PI;
    if (prevAngle !== null) {
      let turn = Math.abs(angle - prevAngle);
      if (turn > 180) turn = 360 - turn;
      if (turn > maxTurn) return null;
    }
    prevAngle = angle;
    const [x, y] = pointAt(path, center);
    const [latitude, longitude] = frame.toLatLng(x, y);
    const rotateOffset = options.markerRotatesWithMap ? options.mapRotateDeg ?? 0 : 0;
    const markerRotate = (((angle - rotateOffset) % 360) + 540) % 360 - 180;
    glyphs.push({ latitude, longitude, rotate: Math.round(markerRotate * 10) / 10 || 0, x, y });
    offset += w;
  }
  return glyphs;
}

/** 简单网格占位：名字之间不重叠（格子边长约等于字高） */
export class Occupancy {
  private readonly cells = new Set<string>();

  constructor(private readonly cellM: number) {}

  private keys(points: readonly { x: number; y: number }[]): string[] {
    return points.map((p) => `${Math.floor(p.x / this.cellM)},${Math.floor(p.y / this.cellM)}`);
  }

  /** 全部空闲才占用并返回 true */
  tryClaim(points: readonly { x: number; y: number }[]): boolean {
    const keys = this.keys(points);
    if (keys.some((k) => this.cells.has(k))) return false;
    keys.forEach((k) => this.cells.add(k));
    return true;
  }
}

/** 一段方向几乎一致的连续字：合成一个标记（字间距画进图里），整段按平均角度旋转 */
export interface GlyphRun {
  chars: string[];
  color: string;
  /** 首字中心与末字中心的中点（图上的锚点放在这里） */
  latitude: number;
  longitude: number;
  rotate: number;
}

export interface RunInput {
  text: string;
  color: string;
  latitude: number;
  longitude: number;
  rotate: number;
}

const angleDelta = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/**
 * 把逐字排好的一个名字合并成尽量少的直段：相邻字与本段首字的角度差都不超过 maxDeltaDeg 就并入同一段。
 * 直线上的名字只剩一个标记，急弯处才拆开，最坏退回一字一个。
 */
export function mergeRuns(glyphs: readonly RunInput[], maxDeltaDeg = 8): GlyphRun[] {
  const runs: GlyphRun[] = [];
  let group: RunInput[] = [];
  const flush = () => {
    if (group.length === 0) return;
    const first = group[0];
    const last = group[group.length - 1];
    // 角度取段内所有字的圆周平均，避免在 ±180° 附近算错
    const rad = (d: number) => (d * Math.PI) / 180;
    const sx = group.reduce((acc, g) => acc + Math.cos(rad(g.rotate)), 0);
    const sy = group.reduce((acc, g) => acc + Math.sin(rad(g.rotate)), 0);
    runs.push({
      chars: group.map((g) => g.text),
      color: first.color,
      latitude: (first.latitude + last.latitude) / 2,
      longitude: (first.longitude + last.longitude) / 2,
      rotate: Math.round(((Math.atan2(sy, sx) * 180) / Math.PI) * 10) / 10 || 0,
    });
    group = [];
  };
  for (const glyph of glyphs) {
    if (group.length > 0 && (angleDelta(glyph.rotate, group[0].rotate) > maxDeltaDeg || glyph.color !== group[0].color)) flush();
    group.push(glyph);
  }
  flush();
  return runs;
}
