import { ResortTrails } from '../models/trails';

/** 与云函数 status 的 OfficialStatus 同构（contract 测试校验） */
export interface OfficialStatusLike {
  lifts: readonly { name: string; hours: string }[];
  trails: readonly { category: string; names: readonly string[] }[];
}

export interface OpenMatch {
  /** 缆车 id → 营业时间 */
  lifts: Map<number, string>;
  pistes: Set<number>;
  /** 官网上有、但在我们的雪道图里对不上的名字 */
  unmatched: string[];
}

const liftKey = (name: string) => name.replace(/(索道|缆车|索)$/u, '').trim().toUpperCase();
const codeOf = (name: string) => /^[A-Za-z]+\d+/.exec(name)?.[0].toUpperCase() ?? null;

/**
 * 把官网公布的开放名单对到 OSM 雪道图上。
 * 缆车：去掉「索 / 索道 / 缆车」后比较（C索 ↔ C）；魔毯也按缆车名找。
 * 雪道：先全名相同，再比开头的编号（官网「H16慕雪道」↔ OSM「H16暮雪道」）。
 */
export function matchOfficial(trails: ResortTrails, status: OfficialStatusLike): OpenMatch {
  const lifts = new Map<number, string>();
  const pistes = new Set<number>();
  const unmatched: string[] = [];
  const liftByKey = new Map<string, number[]>();
  trails.lifts.forEach((l) => {
    if (!l.name) return;
    const key = liftKey(l.name);
    liftByKey.set(key, [...(liftByKey.get(key) ?? []), l.id]);
  });
  for (const lift of status.lifts) {
    const ids = liftByKey.get(liftKey(lift.name));
    if (ids) ids.forEach((id) => lifts.set(id, lift.hours));
    else unmatched.push(lift.name);
  }
  for (const group of status.trails) {
    for (const name of group.names) {
      if (group.category.includes('魔毯')) {
        const ids = liftByKey.get(liftKey(name));
        if (ids) ids.forEach((id) => lifts.set(id, ''));
        else unmatched.push(name);
        continue;
      }
      let hits = trails.pistes.filter((p) => p.name === name);
      const code = codeOf(name);
      if (hits.length === 0 && code) hits = trails.pistes.filter((p) => codeOf(p.name) === code);
      if (hits.length > 0) hits.forEach((p) => pistes.add(p.id));
      else unmatched.push(name);
    }
  }
  return { lifts, pistes, unmatched };
}

export interface OpenNote {
  text: string;
  open: boolean;
}

/** 选中要素在官网今日名单里的状态；没有名单（不支持或不是今天的）时返回 null */
export function openNote(match: OpenMatch | null, selection: { kind: 'piste' | 'lift'; id: number } | null): OpenNote | null {
  if (!match || !selection) return null;
  if (selection.kind === 'lift') {
    if (!match.lifts.has(selection.id)) return { text: '官网今日未列出', open: false };
    const hours = match.lifts.get(selection.id);
    return { text: hours ? `官网今日开放 · ${hours}` : '官网今日开放', open: true };
  }
  return match.pistes.has(selection.id) ? { text: '官网今日开放', open: true } : { text: '官网今日未列出', open: false };
}
