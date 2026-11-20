// 从 catalog/resorts.json 生成小程序端与云函数端的雪场目录（单一数据源）。
// 用法：node scripts/gen-catalog.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const { source, resorts } = JSON.parse(readFileSync('catalog/resorts.json', 'utf8'));
for (const r of resorts) if (!/^[a-z]+( [a-z]+)*$/.test(r.pinyin ?? '')) throw new Error(`${r.id}: pinyin missing or malformed`);
const regions = [...new Set(resorts.map((r) => r.region))];
const header = `// 自动生成，勿手改。来源：catalog/resorts.json，生成：node scripts/gen-catalog.mjs\n// ${source}\n`;
const rows = resorts
  .map((r) => `  { id: '${r.id}', name: '${r.name}', shortName: '${r.shortName}', region: '${r.region}', province: '${r.province}', pinyin: '${r.pinyin}', lat: ${r.lat}, lng: ${r.lng} },`)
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
  /** 简称的拼音，按音节空格分隔（搜索用，支持全拼和首字母） */
  pinyin: string;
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

const { contacts, officialMaps = {} } = JSON.parse(readFileSync('catalog/contacts.json', 'utf8'));
const unknown = [...Object.keys(contacts), ...Object.keys(officialMaps)].filter((id) => !resorts.some((r) => r.id === id));
if (unknown.length > 0) throw new Error(`contacts.json 里有不存在的雪场：${unknown.join(', ')}`);
const phone = (entry) => (entry ? `{ phone: '${entry.phone}', source: '${entry.source}', checkedAt: '${entry.checkedAt}' }` : 'null');
const contactRows = Object.entries(contacts)
  .map(([id, c]) => `  '${id}': { service: ${phone(c.service)}, rescue: ${phone(c.rescue)} },`)
  .join('\n');
const contactsTs = `// 自动生成，勿手改。来源：catalog/contacts.json，生成：node scripts/gen-catalog.mjs
// 只收录官方渠道核实过的号码，宁缺勿错。

export interface ContactPhone {
  phone: string;
  /** 号码出处（网址） */
  source: string;
  /** 核实日期 YYYY-MM-DD */
  checkedAt: string;
}

export interface ResortContacts {
  /** 游客服务 / 咨询热线 */
  service: ContactPhone | null;
  /** 雪场救援 / 巡逻 */
  rescue: ContactPhone | null;
}

export const RESORT_CONTACTS: Readonly<Record<string, ResortContacts>> = {
${contactRows}
};

export interface OfficialMapLink {
  label: string;
  url: string;
  /** 只有雪场官网公开发布或已授权的图才有：可在小程序内点开看大图 */
  image?: string;
  /** 允许展示的依据 */
  imageBasis?: string;
}

/** 官方雪道图链接：官网优先，其次 skimap.org 收录页（图片版权归雪场，小程序内只放链接） */
export const OFFICIAL_MAPS: Readonly<Record<string, OfficialMapLink>> = {
${Object.entries(officialMaps).map(([id, m]) => {
  if (m.image && !m.imageBasis) throw new Error(`${id}: 有 image 必须写 imageBasis（官网公开 / 已授权）`);
  const extra = m.image ? `, image: '${m.image}', imageBasis: '${m.imageBasis}'` : '';
  return `  '${id}': { label: '${m.label}', url: '${m.url}'${extra} },`;
}).join('\n')}
};

/** 雪场官方联系我们（提供或更正资料）的微信号，与隐私政策中的联系方式一致 */
export const PARTNER_WECHAT = 'HarrySui_SZ';
`;
writeFileSync('miniprogram/data/contacts.ts', contactsTs);
writeFileSync('miniprogram/data/catalog.ts', client);
writeFileSync('server/forecast/catalog.ts', server);
console.log(`generated ${resorts.length} resorts, ${regions.length} regions`);
