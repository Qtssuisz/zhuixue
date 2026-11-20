// 从 catalog/resorts.json 生成小程序端与云函数端的雪场目录（单一数据源）。
// 用法：node scripts/gen-catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const { source, resorts } = JSON.parse(readFileSync('catalog/resorts.json', 'utf8'));
const regions = [...new Set(resorts.map((r) => r.region))];
const header = `// 自动生成，勿手改。来源：catalog/resorts.json，生成：node scripts/gen-catalog.mjs\n// ${source}\n`;
const rows = resorts
  .map((r) => `  { id: '${r.id}', name: '${r.name}', shortName: '${r.shortName}', region: '${r.region}', province: '${r.province}', lat: ${r.lat}, lng: ${r.lng} },`)
  .join('\n');

const client = `${header}
/** 地区（按目录中首次出现的顺序） */
export const REGIONS = [${regions.map((r) => `'${r}'`).join(', ')}] as const;
export type Region = (typeof REGIONS)[number];

/** 坐标为 WGS-84；在腾讯地图上显示前需转为 GCJ-02（utils/coords.ts）。 */
export interface CatalogResort {
  id: string;
  name: string;
  /** 列表、地图标签用的简称 */
  shortName: string;
  region: Region;
  province: string;
  lat: number;
  lng: number;
}

export const RESORT_CATALOG: readonly CatalogResort[] = [
${rows}
];
`;

const serverRows = resorts.map((r) => `  { id: '${r.id}', lat: ${r.lat}, lng: ${r.lng} },`).join('\n');
const server = `${header}
/** 坐标为 WGS-84 */
export interface CatalogLocation {
  id: string;
  lat: number;
  lng: number;
}

export const RESORT_LOCATIONS: readonly CatalogLocation[] = [
${serverRows}
];
`;

writeFileSync('miniprogram/data/catalog.ts', client);
writeFileSync('server/forecast/catalog.ts', server);
console.log(`generated ${resorts.length} resorts, ${regions.length} regions`);
