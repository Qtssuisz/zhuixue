/** 与云函数 server/conditions/validate.ts 的规则保持一致 */
export const MAX_FACILITY_NAME_LENGTH = 40;
export const MAX_FACILITIES = 100;
const FACILITY_ID = /^[a-z0-9-]{1,80}$/;

export type FacilityKind = 'lifts' | 'trails';

/**
 * 生成新缆车/雪道 id：{雪场}-{lift|trail}-{时间36进制}{随机}。
 * 只用小写字母、数字和连字符，满足服务端校验；与已有 id 冲突时重试。
 */
export function newFacilityId(
  resortId: string,
  kind: FacilityKind,
  existingIds: ReadonlySet<string>,
  now: number,
  random: () => number,
): string {
  const prefix = `${resortId}-${kind === 'lifts' ? 'lift' : 'trail'}-`;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const suffix = now.toString(36) + Math.floor(random() * 36 ** 4).toString(36).padStart(4, '0');
    const id = `${prefix}${suffix}`;
    if (FACILITY_ID.test(id) && !existingIds.has(id)) return id;
  }
  throw new Error('failed to generate a unique facility id');
}

/** 返回把 index 处元素移动 delta 位后的新数组；越界时原样返回。 */
export function moveItem<T>(items: readonly T[], index: number, delta: -1 | 1): T[] {
  const target = index + delta;
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items];
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** 校验一组名称：非空、长度、去重（忽略首尾空格）。返回第一条错误，没有错误返回 null。 */
export function validateNames(label: string, names: readonly string[]): string | null {
  if (names.length > MAX_FACILITIES) return `${label}最多 ${MAX_FACILITIES} 条`;
  const seen = new Set<string>();
  for (let i = 0; i < names.length; i += 1) {
    const name = names[i].trim();
    if (name.length === 0) return `第 ${i + 1} 条${label}名称为空`;
    if (name.length > MAX_FACILITY_NAME_LENGTH) return `${label}「${name.slice(0, 8)}…」超过 ${MAX_FACILITY_NAME_LENGTH} 字`;
    if (seen.has(name)) return `${label}「${name}」重复`;
    seen.add(name);
  }
  return null;
}
