/**
 * 把雪道图数据（GCJ-02）转回 WGS84，供 trail_stats.py 在 DEM 上取海拔。
 * 用法：node scripts/terrain/trail-points.mts > .cache/terrain/trail-wgs.json
 */
import { readFileSync } from 'node:fs';
import { wgs84ToGcj02 } from '../../miniprogram/utils/coords.ts';

type Tuple = [number, number];
interface Feature { id: number; area?: boolean; points: Tuple[] }
interface Trails { pistes: Feature[]; lifts: Feature[] }

const source = readFileSync(new URL('../../miniprogram/packageTrails/data/trails.ts', import.meta.url), 'utf8');
const all = JSON.parse(source.slice(source.indexOf('= {') + 2, source.lastIndexOf('}') + 1)) as Record<string, Trails>;

function gcjToWgs([lat, lng]: Tuple): Tuple {
  let w: Tuple = [lat, lng];
  for (let i = 0; i < 5; i += 1) {
    const g = wgs84ToGcj02(w[0], w[1]);
    w = [w[0] + (lat - g.latitude), w[1] + (lng - g.longitude)];
  }
  return [Number(w[0].toFixed(7)), Number(w[1].toFixed(7))];
}

const out: Record<string, { pistes: { id: number; points: Tuple[] }[]; lifts: { id: number; points: Tuple[] }[] }> = {};
for (const [id, t] of Object.entries(all)) {
  out[id] = {
    pistes: t.pistes.filter((p) => !p.area).map((p) => ({ id: p.id, points: p.points.map(gcjToWgs) })),
    lifts: t.lifts.map((l) => ({ id: l.id, points: l.points.map(gcjToWgs) })),
  };
}
process.stdout.write(JSON.stringify(out));
