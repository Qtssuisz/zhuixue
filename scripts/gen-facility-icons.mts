/**
 * 设施图标：assets/facility-icons/*.svg（白色线稿，24×24）→ 地图 marker 用的 PNG（3 倍图）。
 * 真机地图 marker 不支持 SVG，离屏画布在真机上也不可靠，所以在构建时预先合成好每种组合。
 * 生成：node scripts/gen-facility-icons.mts
 *   - packageTrails/facility-icons/<kind>.png：单个图标（详情卡片也用）
 *   - packageTrails/facility-icons/<k1-k2-…>.png：数据里实际出现的组合
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

const root = new URL('../', import.meta.url);
const out = new URL('miniprogram/packageTrails/facility-icons/', root);

// 颜色与排序以 utils/resortFacilities.ts 为准，这里直接读出来，避免两处不一致
const kindsSrc = readFileSync(new URL('miniprogram/utils/resortFacilities.ts', root), 'utf8');
const KINDS: Record<string, { color: string; order: number }> = {};
for (const m of kindsSrc.matchAll(/^\s+(\w+): \{ label: '[^']*', color: '(#[0-9A-F]{6})', order: (\d+) \}/gim)) {
  KINDS[m[1]] = { color: m[2], order: Number(m[3]) };
}
if (Object.keys(KINDS).length !== 7) throw new Error(`读到 ${Object.keys(KINDS).length} 种设施，应为 7 种`);
const MAX = Number(/const MAX_GLYPHS = (\d+)/.exec(kindsSrc)?.[1]);

export const BOX = 18;
export const GAP = 2;
export const PAD = 2;
const SCALE = 3;

const inner = (kind: string) => {
  const svg = readFileSync(new URL(`assets/facility-icons/${kind}.svg`, root), 'utf8');
  return svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
};

function compose(kinds: string[]): Buffer {
  const width = PAD * 2 + kinds.length * BOX + (kinds.length - 1) * GAP;
  const height = PAD * 2 + BOX;
  const boxes = kinds.map((k, i) => {
    const x = PAD + i * (BOX + GAP);
    const { color } = KINDS[k];
    return `<rect x="${x}" y="${PAD}" width="${BOX}" height="${BOX}" rx="4" fill="${color}"/>`
      + `<svg x="${x + 2}" y="${PAD + 2}" width="${BOX - 4}" height="${BOX - 4}" viewBox="0 0 24 24" color="${color}">${inner(k)}</svg>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
    + `<rect x="0.25" y="0.25" width="${width - 0.5}" height="${height - 0.5}" rx="5" fill="#fff" stroke="#0F1A2A" stroke-opacity="0.18" stroke-width="0.5"/>${boxes}</svg>`;
  return new Resvg(svg, { fitTo: { mode: 'zoom', value: SCALE } }).render().asPng();
}

const iconKinds = (kinds: string[]) => [...new Set(kinds)].sort((a, b) => KINDS[a].order - KINDS[b].order).slice(0, MAX);

const catalog = JSON.parse(readFileSync(new URL('catalog/facilities.json', root), 'utf8')) as { facilities: Record<string, { kinds: string[] }[]> };
const combos = new Set<string>(Object.keys(KINDS));
for (const list of Object.values(catalog.facilities)) for (const f of list) combos.add(iconKinds(f.kinds).join('-'));

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) rmSync(new URL(f, out));
for (const key of [...combos].sort()) writeFileSync(new URL(`${key}.png`, out), compose(key.split('-')));
console.log(`facility icons: ${combos.size}`);
