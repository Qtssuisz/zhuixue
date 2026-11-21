// 从 OpenStreetMap 导出各雪场的雪道与缆车线（一次性 / 雪季前重跑），写入小程序分包 packageTrails。
// 用法：npm run export:trails
// 数据 © OpenStreetMap contributors，ODbL；页面须注明署名。
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { wgs84ToGcj02 } from '../miniprogram/utils/coords.ts';

interface CatalogEntry { id: string; name: string; lat: number; lng: number }
interface OsmWay { type: 'way'; id: number; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[] }

const RADIUS_M = 5000;
const SIMPLIFY_TOLERANCE_M = 4;
/** 缆车两端离本雪场每条雪道都超过这个距离，就当成附近景区的观光索道（如尧山索道），不收 */
const LIFT_MAX_GAP_M = 1000;
const DATA_FILE = 'miniprogram/packageTrails/data/trails.ts';
const INDEX_FILE = 'miniprogram/data/trailIndex.ts';
const LIFT_TYPES = 'cable_car|gondola|chair_lift|mixed_lift|drag_lift|t-bar|j-bar|platter|rope_tow|magic_carpet';

const catalog: CatalogEntry[] = JSON.parse(readFileSync('catalog/resorts.json', 'utf8')).resorts;

function metres(a: [number, number], b: [number, number]): number {
  const dLat = (b[0] - a[0]) * 111_320;
  const dLng = (b[1] - a[1]) * 111_320 * Math.cos((a[0] * Math.PI) / 180);
  return Math.hypot(dLat, dLng);
}

/** 点到线段距离（米，局部平面近似） */
function pointSegment(p: [number, number], a: [number, number], b: [number, number]): number {
  const k = 111_320;
  const cos = Math.cos((p[0] * Math.PI) / 180);
  const [px, py, ax, ay, bx, by] = [p[1] * k * cos, p[0] * k, a[1] * k * cos, a[0] * k, b[1] * k * cos, b[0] * k];
  const dx = bx - ax; const dy = by - ay;
  const t = dx === 0 && dy === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function simplify(points: [number, number][], tolerance: number): [number, number][] {
  if (points.length <= 2) return points;
  let maxDist = 0; let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = pointSegment(points[i], points[0], points[points.length - 1]);
    if (d > maxDist) { maxDist = d; index = i; }
  }
  if (maxDist <= tolerance) return [points[0], points[points.length - 1]];
  return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
}

const MAX_ATTEMPTS = 4;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** 公共 Overpass 服务偶尔繁忙（429 / 5xx），按 15s、30s、45s 退避重试 */
async function overpass(query: string): Promise<OsmWay[]> {
  let response: Response | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': 'zhuixue-export/0.1', Accept: 'application/json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
    });
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === MAX_ATTEMPTS) break;
    console.log(`overpass http ${response.status}, retry ${attempt}/${MAX_ATTEMPTS - 1}`);
    await sleep(15_000 * attempt);
  }
  if (!response || !response.ok) throw new Error(`overpass http ${response ? response.status : 'no response'}`);
  const body = (await response.json()) as { elements: OsmWay[] };
  return body.elements.filter((el) => el.type === 'way' && el.geometry && el.geometry.length >= 2);
}

function nearestResort(center: [number, number]): CatalogEntry | null {
  let best: CatalogEntry | null = null; let bestDist = Infinity;
  for (const resort of catalog) {
    const d = metres(center, [resort.lat, resort.lng]);
    if (d < bestDist) { bestDist = d; best = resort; }
  }
  return bestDist <= RADIUS_M ? best : null;
}

function toGcj(points: [number, number][]): [number, number][] {
  return points.map(([lat, lng]) => {
    const { latitude, longitude } = wgs84ToGcj02(lat, lng);
    return [Number(latitude.toFixed(6)), Number(longitude.toFixed(6))];
  });
}

async function main(): Promise<void> {
  const around = catalog.map((r) => `around:${RADIUS_M},${r.lat},${r.lng}`);
  const query = `[out:json][timeout:180];(${around.map((a) => `way["piste:type"="downhill"](${a});way["aerialway"~"^(${LIFT_TYPES})$"](${a});`).join('')});out tags geom;`;
  const ways = await overpass(query);
  const byResort = new Map<string, { pistes: unknown[]; lifts: unknown[] }>();
  const rawPistes = new Map<string, [number, number][]>();
  const rawLifts = new Map<string, { lift: unknown; ends: [number, number][] }[]>();
  for (const way of ways) {
    const raw = (way.geometry ?? []).map((g) => [g.lat, g.lon] as [number, number]);
    const mid = raw[Math.floor(raw.length / 2)];
    const resort = nearestResort(mid);
    if (!resort) continue;
    const tags = way.tags ?? {};
    const points = toGcj(simplify(raw, SIMPLIFY_TOLERANCE_M));
    const entry = byResort.get(resort.id) ?? { pistes: [], lifts: [] };
    const name = tags['name:zh'] ?? tags.name ?? tags.ref ?? '';
    if (tags['piste:type'] === 'downhill') {
      const closed = raw.length > 3 && metres(raw[0], raw[raw.length - 1]) < 1 && tags.area !== 'no';
      entry.pistes.push({ id: way.id, name, difficulty: tags['piste:difficulty'] ?? 'unknown', area: closed, points });
      rawPistes.set(resort.id, [...(rawPistes.get(resort.id) ?? []), ...raw]);
    } else {
      const list = rawLifts.get(resort.id) ?? [];
      list.push({ lift: { id: way.id, name, kind: tags.aerialway, points }, ends: [raw[0], raw[raw.length - 1]] });
      rawLifts.set(resort.id, list);
    }
    byResort.set(resort.id, entry);
  }
  for (const [id, entry] of byResort) {
    const pts = rawPistes.get(id) ?? [];
    const nearPiste = (p: [number, number]) => pts.some((q) => metres(p, q) <= LIFT_MAX_GAP_M);
    for (const { lift, ends } of rawLifts.get(id) ?? []) {
      if (ends.some(nearPiste)) entry.lifts.push(lift);
      else console.log(`skip lift far from ${id}'s pistes: ${(lift as { id: number; name: string }).id} ${(lift as { name: string }).name}`);
    }
  }
  const index: Record<string, { pistes: number; lifts: number }> = {};
  const data: Record<string, unknown> = {};
  const generatedAt = new Date().toISOString();
  for (const [id, entry] of [...byResort.entries()].sort()) {
    if (entry.pistes.length === 0) continue;
    data[id] = { resortId: id, ...entry };
    index[id] = { pistes: entry.pistes.length, lifts: entry.lifts.length };
  }
  const header = `// 自动生成，勿手改。生成：npm run export:trails（${generatedAt}）\n// 数据 © OpenStreetMap contributors，ODbL。坐标已转为 GCJ-02。\n`;
  mkdirSync(dirname(DATA_FILE), { recursive: true });
  writeFileSync(DATA_FILE, `${header}import { ResortTrails } from '../../models/trails';\n\nexport const TRAILS_GENERATED_AT = '${generatedAt}';\n\nexport const TRAILS: Readonly<Record<string, ResortTrails>> = ${JSON.stringify(data)};\n`);
  writeFileSync(INDEX_FILE, `${header}// 有 OSM 雪道数据的雪场及其雪道 / 缆车数量（主包内，供详情页判断是否显示雪道图入口）。\nexport const TRAIL_INDEX: Readonly<Record<string, { pistes: number; lifts: number }>> = ${JSON.stringify(index, null, 2)};\n`);
  console.log(`data ${(readFileSync(DATA_FILE).length / 1024).toFixed(1)} KB`);
  console.log(`${Object.keys(index).length} resorts with trail data`);
}

main().catch((error: unknown) => { console.error(error); process.exit(1); });
