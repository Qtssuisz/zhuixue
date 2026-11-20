import { CatalogResort } from '../data/catalog';

/** 统一成小写、去掉空格和常见分隔符 */
const normalize = (text: string) => text.toLowerCase().replace(/[\s·・\-_]/g, '');

/**
 * 雪场搜索：中文名 / 全称 / 省份 / 地区包含关键词，或拼音全拼 / 首字母以关键词开头（也允许从某个音节开头）。
 * 例：「北大」「吉林」「beidahu」「dahu」「bdh」都能搜到北大湖。空关键词匹配全部。
 */
export function matchesResort(resort: Pick<CatalogResort, 'id' | 'name' | 'shortName' | 'province' | 'region' | 'pinyin'>, query: string): boolean {
  const q = normalize(query);
  if (!q) return true;
  if ([resort.shortName, resort.name, resort.province, resort.region].some((text) => normalize(text).includes(q))) return true;
  const syllables = resort.pinyin.split(' ');
  for (let i = 0; i < syllables.length; i += 1) {
    const rest = syllables.slice(i);
    if (rest.join('').startsWith(q) || rest.map((s) => s[0]).join('').startsWith(q)) return true;
  }
  return normalize(resort.id).startsWith(q);
}

/** 按关键词过滤出雪场 id 集合 */
export function searchResortIds(catalog: readonly CatalogResort[], query: string): Set<string> {
  return new Set(catalog.filter((resort) => matchesResort(resort, query)).map((resort) => resort.id));
}
