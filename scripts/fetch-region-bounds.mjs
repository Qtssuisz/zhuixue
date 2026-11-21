// 片区边界：从腾讯位置服务「行政区划」接口拉取各片区所含行政区的轮廓（GCJ-02，与腾讯地图底图同源、
// 由腾讯按 max_offset 抽稀，我们不改动任何形状），生成 miniprogram/data/regionBounds.ts。
// Key / SK 放在本地 .secrets/tencent-lbs.json（不入库）。用法：node scripts/fetch-region-bounds.mjs
//   --offline：只用 .cache/region-bounds/ 里已拉到的原始数据重新生成
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

/** 片区 → 行政区划代码。京津冀含河北全省，崇礼区单独叠在上面 */
const REGION_ADCODES = {
  崇礼: ['130709'],
  京津冀: ['110000', '120000', '130000'],
  吉林: ['220000'],
  黑龙江: ['230000'],
  新疆: ['650000'],
  内蒙古: ['150000'],
  西北: ['620000', '610000'],
  西南: ['510000'],
  华中: ['420000', '410000'],
  华东: ['330000'],
};
/**
 * 两份精度（米），都由腾讯抽稀：
 * - fine：选中片区时高亮用，省级 1000、区县 100；
 * - coarse：全国视图同时画所有片区用，省级 3000、区县 500（那个缩放级别下 1 像素就有好几公里）。
 */
const OFFSETS = {
  fine: (adcode) => (adcode.endsWith('0000') ? 1000 : 100),
  coarse: (adcode) => (adcode.endsWith('0000') ? 3000 : 500),
};

const cacheDir = '.cache/region-bounds';
mkdirSync(cacheDir, { recursive: true });
const offline = process.argv.includes('--offline');

async function fetchBound(adcode, offset) {
  const cachePath = `${cacheDir}/${adcode}-${offset}.json`;
  if (offline || existsSync(cachePath)) return JSON.parse(readFileSync(cachePath, 'utf8'));
  const { tencentLbsKey: key, tencentLbsSk: sk } = JSON.parse(readFileSync('.secrets/tencent-lbs.json', 'utf8'));
  const path = '/ws/district/v1/search';
  const params = { get_polygon: '2', key, keyword: adcode, max_offset: String(offset) };
  const query = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const sig = createHash('md5').update(`${path}?${query}${sk}`).digest('hex');
  const url = `https://apis.map.qq.com${path}?${Object.keys(params).sort().map((k) => `${k}=${encodeURIComponent(params[k])}`).join('&')}&sig=${sig}`;
  const res = await fetch(url);
  const body = await res.json();
  if (body.status !== 0) throw new Error(`${adcode}: ${body.status} ${body.message}`);
  const area = body.result.flat().find((r) => r.id === adcode);
  if (!area || !Array.isArray(area.polygon)) throw new Error(`${adcode}: no polygon in response`);
  const saved = { adcode, name: area.fullname, dataVersion: body.data_version, maxOffset: params.max_offset, polygon: area.polygon };
  writeFileSync(cachePath, JSON.stringify(saved));
  await new Promise((r) => setTimeout(r, 300)); // 别超过 QPS
  return saved;
}

const outputs = {};
let version = '';
for (const [level, offsetFor] of Object.entries(OFFSETS)) {
  const out = {};
  let points = 0;
  for (const [region, codes] of Object.entries(REGION_ADCODES)) {
    out[region] = [];
    for (const code of codes) {
      const area = await fetchBound(code, offsetFor(code));
      version = String(area.dataVersion);
      for (const ring of area.polygon) {
        // 接口给的是 [经度,纬度,经度,纬度…]；保留 4 位小数（约 10 米），远小于抽稀精度
        out[region].push(ring.map((v) => Math.round(v * 1e4) / 1e4));
        points += ring.length / 2;
      }
    }
  }
  outputs[level] = out;
  console.log(level, 'points', points);
}

writeFileSync('miniprogram/data/regionBounds.ts', `// 自动生成，勿手改。生成：node scripts/fetch-region-bounds.mjs
// 片区所含行政区的轮廓，来自腾讯位置服务行政区划接口（数据版本 ${version}），GCJ-02，与腾讯地图底图同源；
// 抽稀由腾讯完成（两份精度见下），本项目不改动形状。每个环为 [经度,纬度,经度,纬度…]。

/** 选中片区高亮用（省级 1000 米、区县 100 米抽稀） */
export const REGION_BOUNDS: Readonly<Record<string, readonly (readonly number[])[]>> = ${JSON.stringify(outputs.fine)};

/** 全国视图填色用（省级 3000 米、区县 500 米抽稀） */
export const REGION_BOUNDS_COARSE: Readonly<Record<string, readonly (readonly number[])[]>> = ${JSON.stringify(outputs.coarse)};
`);
