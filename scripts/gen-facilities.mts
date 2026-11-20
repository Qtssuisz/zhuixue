/**
 * catalog/facilities.json → miniprogram/packageTrails/data/facilities.ts
 * 把挂在「缆车名 + 上站/下站/中站」上的设施解析成坐标（GCJ-02，与雪道图一致）。
 * 缆车名对不上、类型拼错就直接报错，宁可不生成也不放错位置。
 * 用法：node scripts/gen-facilities.mts
 */
import { readFileSync, writeFileSync } from 'node:fs';

type Tuple = [number, number];
interface Lift { id: number; name: string; points: Tuple[] }
interface Stats { profile: number[]; reversed: boolean }
const load = (path: string) => {
  const s = readFileSync(new URL(path, import.meta.url), 'utf8');
  return JSON.parse(s.slice(s.indexOf('= {') + 2, s.lastIndexOf('}') + 1));
};
const TRAILS = load('../miniprogram/packageTrails/data/trails.ts') as Record<string, { lifts: Lift[] }>;
const STATS = load('../miniprogram/packageTrails/data/trailStats.ts') as Record<string, { lifts: Record<string, Stats> }>;
const { sources, facilities } = JSON.parse(readFileSync(new URL('../catalog/facilities.json', import.meta.url), 'utf8'));
const KINDS = new Set(['food', 'cafe', 'toilet', 'aid', 'ticket', 'rental', 'service']);

/** 沿折线按长度比例取点 */
function along(points: Tuple[], fraction: number): Tuple {
  const seg = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], (p[1] - points[i][1]) * Math.cos((p[0] * Math.PI) / 180)));
  const total = seg.reduce((a, b) => a + b, 0);
  let target = total * Math.max(0, Math.min(1, fraction));
  for (let i = 0; i < seg.length; i += 1) {
    if (target <= seg[i] || i === seg.length - 1) {
      const t = seg[i] === 0 ? 0 : Math.min(1, target / seg[i]);
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
    }
    target -= seg[i];
  }
  return points[points.length - 1];
}

const out: Record<string, unknown[]> = {};
for (const [resortId, list] of Object.entries(facilities) as [string, Record<string, unknown>[]][]) {
  const lifts = TRAILS[resortId]?.lifts;
  if (!lifts) throw new Error(`没有雪场 ${resortId} 的雪道数据`);
  out[resortId] = list.map((f) => {
    const kinds = f.kinds as string[];
    kinds.forEach((k) => { if (!KINDS.has(k)) throw new Error(`${resortId}/${f.id}: 未知类型 ${k}`); });
    const src = sources[f.source as string];
    if (!src) throw new Error(`${resortId}/${f.id}: 未知来源 ${f.source}`);
    const matches = lifts.filter((l) => l.name === f.lift);
    if (matches.length === 0) throw new Error(`${resortId}/${f.id}: 找不到缆车「${f.lift}」`);
    if (matches.length > 1) throw new Error(`${resortId}/${f.id}: 有 ${matches.length} 条同名缆车「${f.lift}」，无法确定站点`);
    const lift = matches[0];
    const stats = STATS[resortId]?.lifts[String(lift.id)];
    // 统一成自下而上的折线
    const upward = stats?.reversed ? [...lift.points].reverse() : lift.points;
    let at: Tuple;
    if (f.at === 'bottom') at = upward[0];
    else if (f.at === 'top') at = upward[upward.length - 1];
    else if (f.at === 'mid') {
      if (!stats || typeof f.elevationM !== 'number') throw new Error(`${resortId}/${f.id}: 中站需要海拔与地形统计`);
      const p = stats.profile;
      const i = p.findIndex((v) => v >= (f.elevationM as number));
      if (i <= 0) throw new Error(`${resortId}/${f.id}: 海拔 ${f.elevationM} 不在缆车范围内`);
      const frac = (i - 1 + ((f.elevationM as number) - p[i - 1]) / Math.max(1, p[i] - p[i - 1])) / (p.length - 1);
      at = along(upward, frac);
    } else throw new Error(`${resortId}/${f.id}: at 只能是 top/bottom/mid`);
    // OSM 里有的缆车只叫「G」，补成「G 索」读起来更自然；已经带缆车类型的名字不再补
    // OSM 名字太长时可在 catalog 里写 liftLabel 只用于显示
    const shown = (f.liftLabel ?? f.lift) as string;
    const liftLabel = /索|缆车|吊椅|吊厢|吊车|拖牵|魔毯|lift/i.test(shown) ? shown : /号$/.test(shown) ? `${shown}索` : `${shown} 索`;
    const where = f.at === 'mid' ? `${liftLabel} 中站` : `${liftLabel}${f.at === 'top' ? '上站' : '下站'}`;
    return {
      id: f.id, name: f.name, kinds, where,
      latitude: Number(at[0].toFixed(6)), longitude: Number(at[1].toFixed(6)),
      source: `${src.title}`, sourceUrl: src.url, sourceYear: src.year,
    };
  });
}

writeFileSync(new URL('../miniprogram/packageTrails/data/facilities.ts', import.meta.url), `// 自动生成，勿手改。来源：catalog/facilities.json，生成：node scripts/gen-facilities.mts
// 坐标为 GCJ-02（挂在缆车站上）；只收录官方雪道图 / 官网能确认的设施。
import { Facility } from '../../models/trails';

export const FACILITIES: Readonly<Record<string, readonly Facility[]>> = ${JSON.stringify(out, null, 1)};
`);
console.log(Object.entries(out).map(([id, l]) => `${id}: ${l.length}`).join(', '));
