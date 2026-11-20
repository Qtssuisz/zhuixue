/**
 * 为地形图计算每个雪场的取景范围：雪道外扩 60%（至少 3 公里），拉远看也有足够的地形，同时给出 GCJ-02（贴图用）与 WGS84（取 DEM 用）。
 * 用法：node scripts/terrain/bounds.mts [雪场id ...] > .cache/terrain/bounds.json
 */
import { readFileSync } from 'node:fs';
import { wgs84ToGcj02 } from '../../miniprogram/utils/coords.ts';

type Tuple = [number, number];
interface Feature { points: Tuple[] }
interface Trails { pistes: Feature[]; lifts: Feature[] }

const source = readFileSync(new URL('../../miniprogram/packageTrails/data/trails.ts', import.meta.url), 'utf8');
const json = source.slice(source.indexOf('= {') + 2, source.lastIndexOf('}') + 1);
const all = JSON.parse(json) as Record<string, Trails>;

/** GCJ → WGS：反复用正向公式逼近，雪场范围内误差远小于 1 米 */
function gcjToWgs([lat, lng]: Tuple): Tuple {
  let w: Tuple = [lat, lng];
  for (let i = 0; i < 5; i += 1) {
    const g = wgs84ToGcj02(w[0], w[1]);
    w = [w[0] + (lat - g.latitude), w[1] + (lng - g.longitude)];
  }
  return w;
}

const PAD_RATIO = 0.6;
const PAD_MIN_M = 3000;
const ids = process.argv.slice(2);
const out: Record<string, { gcj: { south: number; west: number; north: number; east: number }; wgs: { south: number; west: number; north: number; east: number } }> = {};
for (const [id, trails] of Object.entries(all)) {
  if (ids.length > 0 && !ids.includes(id)) continue;
  const pts = [...trails.pistes, ...trails.lifts].flatMap((f) => f.points);
  if (pts.length === 0) continue;
  let [south, north, west, east] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [lat, lng] of pts) { south = Math.min(south, lat); north = Math.max(north, lat); west = Math.min(west, lng); east = Math.max(east, lng); }
  const midLat = (south + north) / 2;
  const mPerLat = 111_320; const mPerLng = 111_320 * Math.cos((midLat * Math.PI) / 180);
  const padLat = Math.max(((north - south) * PAD_RATIO), PAD_MIN_M / mPerLat);
  const padLng = Math.max(((east - west) * PAD_RATIO), PAD_MIN_M / mPerLng);
  const gcj = { south: south - padLat, west: west - padLng, north: north + padLat, east: east + padLng };
  const [s, w] = gcjToWgs([gcj.south, gcj.west]);
  const [n, e] = gcjToWgs([gcj.north, gcj.east]);
  out[id] = { gcj, wgs: { south: s, west: w, north: n, east: e } };
}
process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
