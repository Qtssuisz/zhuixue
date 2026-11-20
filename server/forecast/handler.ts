import { DailyForecast, ForecastResponse, ForecastResult, SeasonSnow } from './contract';
import { addDays, chinaDateKey, chinaHourKey, dateRange, seasonStartFor } from './dates';
import { fetchArchive, fetchForecast, FetchLike, Site } from './openMeteo';
import { ForecastStore, StoredForecast } from './store';

export const ATTRIBUTION = '天气数据：Open-Meteo 模型估算（CC BY 4.0）';

export interface RefreshOptions {
  /** 两次拉预报的最短间隔 */
  minIntervalMs: number;
  /** 上次拉预报失败时，隔这么久就重试 */
  retryAfterFailureMs: number;
  /** 预报接口一并返回今天之前多少天（过去降雪） */
  pastDays: number;
  /** 今天起预报多少天 */
  forecastDays: number;
}

export interface HandlerDeps {
  store: ForecastStore;
  sites: readonly Site[];
  fetchImpl: FetchLike;
  now: () => Date;
  refresh: RefreshOptions;
}

export interface RefreshSummary {
  /** 这次做了什么：拉预报 / 补雪季历史 / 都不需要 */
  step: 'forecast' | 'backfill' | 'idle';
  succeeded: string[];
  failed: { id: string; error: string }[];
  timings: { readMs: number; totalMs: number };
}

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

function emptyDoc(id: string, seasonStart: string): StoredForecast {
  return { resortId: id, days: [], hourly: [], history: {}, seasonStart, lastSuccessAt: null, lastAttemptAt: new Date(0).toISOString(), lastError: null };
}

/** 换季时清空历史；否则沿用 */
function forSeason(doc: StoredForecast, seasonStart: string): StoredForecast {
  return doc.seasonStart === seasonStart ? doc : { ...doc, history: {}, seasonStart };
}

/** 历史只记本雪季、今天之前的日子 */
function mergeHistory(history: Record<string, number>, days: readonly { date: string; snowfallCm: number }[], seasonStart: string, todayKey: string, overwrite: boolean): Record<string, number> {
  const next = { ...history };
  for (const day of days) {
    if (day.date < seasonStart || day.date >= todayKey) continue;
    if (overwrite || next[day.date] === undefined) next[day.date] = day.snowfallCm;
  }
  return next;
}

/** 历史缺的最早一天（只看补数据接口负责的区间：雪季起始日到「预报接口覆盖的过去几天」之前） */
export function firstMissing(doc: StoredForecast, seasonStart: string, backfillEnd: string): string | null {
  return dateRange(seasonStart, backfillEnd).find((d) => doc.history[d] === undefined) ?? null;
}

/**
 * 定时触发，每次只做一件联网的事，保证在云函数 3 秒内完成：
 * 1. 预报超过最短间隔没更新 → 一次请求拉所有雪场的过去几天 + 未来预报；
 * 2. 否则若有雪场的雪季历史有缺口 → 一次请求从历史接口补齐；
 * 3. 否则什么都不做。
 */
export async function refresh(deps: HandlerDeps): Promise<RefreshSummary> {
  const startedAt = deps.now().getTime();
  const now = deps.now();
  const todayKey = chinaDateKey(now);
  const seasonStart = seasonStartFor(todayKey);
  const stored = await deps.store.all();
  const readMs = deps.now().getTime() - startedAt;
  const byId = new Map(stored.map((doc) => [doc.resortId, doc]));
  const docs = deps.sites.map((site) => forSeason(byId.get(site.id) ?? emptyDoc(site.id, seasonStart), seasonStart));
  const finish = async (step: RefreshSummary['step'], next: StoredForecast[], touched: readonly string[], failed: RefreshSummary['failed']) => {
    // 每家一条文档并行写入
    await Promise.all(next.filter((doc) => touched.includes(doc.resortId)).map((doc) => deps.store.save(doc)));
    return {
      step,
      succeeded: touched.filter((id) => !failed.some((f) => f.id === id)),
      failed,
      timings: { readMs, totalMs: deps.now().getTime() - startedAt },
    };
  };

  const sinceAttempt = now.getTime() - Math.min(...docs.map((doc) => Date.parse(doc.lastAttemptAt)));
  const lastFailed = docs.some((doc) => doc.lastError !== null);
  if (sinceAttempt >= deps.refresh.minIntervalMs || (lastFailed && sinceAttempt >= deps.refresh.retryAfterFailureMs)) {
    const attemptedAt = now.toISOString();
    const ids = deps.sites.map((s) => s.id);
    try {
      const all = await fetchForecast(deps.fetchImpl, deps.sites, deps.refresh.pastDays, deps.refresh.forecastDays);
      const next = docs.map((doc, i) => ({
        ...doc,
        days: all[i].days,
        hourly: all[i].hourly,
        // 预报接口给的过去几天比历史接口更新，覆盖写
        history: mergeHistory(doc.history, all[i].days, seasonStart, todayKey, true),
        lastSuccessAt: attemptedAt,
        lastAttemptAt: attemptedAt,
        lastError: null,
      }));
      return finish('forecast', next, ids, []);
    } catch (error) {
      // 失败时保留上次成功的数据，只记录失败原因
      const next = docs.map((doc) => ({ ...doc, lastAttemptAt: attemptedAt, lastError: message(error) }));
      return finish('forecast', next, ids, ids.map((id) => ({ id, error: message(error) })));
    }
  }

  const backfillEnd = addDays(todayKey, -(deps.refresh.pastDays + 1));
  const gaps = docs.map((doc) => firstMissing(doc, seasonStart, backfillEnd));
  const needy = deps.sites.filter((_, i) => gaps[i] !== null);
  if (needy.length === 0) return finish('idle', docs, [], []);
  const start = gaps.filter((g): g is string => g !== null).sort()[0];
  try {
    const archive = await fetchArchive(deps.fetchImpl, needy, start, backfillEnd);
    const archiveById = new Map(needy.map((site, i) => [site.id, archive[i]]));
    const next = docs.map((doc) => {
      const days = archiveById.get(doc.resortId);
      if (!days) return doc;
      const asDays = Object.entries(days).map(([date, snowfallCm]) => ({ date, snowfallCm }));
      return { ...doc, history: mergeHistory(doc.history, asDays, seasonStart, todayKey, false) };
    });
    return finish('backfill', next, needy.map((s) => s.id), []);
  } catch (error) {
    return finish('backfill', docs, [], needy.map((s) => ({ id: s.id, error: message(error) })));
  }
}

/** 本雪季到昨天的累计 */
export function seasonSnow(doc: StoredForecast, todayKey: string): SeasonSnow {
  const startDate = seasonStartFor(todayKey);
  const history = doc.seasonStart === startDate ? doc.history : {};
  const range = dateRange(startDate, addDays(todayKey, -1));
  const total = range.reduce((acc, d) => acc + (history[d] ?? 0), 0);
  return { startDate, totalCm: Math.round(total * 10) / 10, complete: range.every((d) => history[d] !== undefined) };
}

/**
 * 截至 now 的过去 24 小时降雪：逐小时数据里时间落在 (now-24h, now] 的累加。
 * 数据太旧（覆盖不到 now 前一小时）时返回 null，免得把旧数据当成「过去 24 小时」。
 */
export function last24h(hourly: readonly { time: string; snowfallCm: number }[], now: Date): number | null {
  const end = chinaHourKey(now);
  const start = chinaHourKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const covered = hourly.some((h) => h.time >= chinaHourKey(new Date(now.getTime() - 60 * 60 * 1000)));
  if (!covered) return null;
  const total = hourly.filter((h) => h.time > start && h.time <= end).reduce((acc, h) => acc + h.snowfallCm, 0);
  return Math.round(total * 10) / 10;
}

/** 按今天切分：今天之前的放 past（最多 pastDays 天），今天及以后放 days */
export function toResult(doc: StoredForecast, now: Date, pastDays: number): ForecastResult {
  const todayKey = chinaDateKey(now);
  const days: DailyForecast[] = doc.days.filter((d) => d.date >= todayKey);
  if (!doc.lastSuccessAt || days.length === 0) {
    return { id: doc.resortId, ok: false, error: doc.lastError ?? 'not fetched yet' };
  }
  return {
    id: doc.resortId,
    ok: true,
    days,
    past: doc.days.filter((d) => d.date < todayKey).slice(-pastDays),
    season: seasonSnow(doc, todayKey),
    last24hCm: last24h(doc.hourly, now),
    updatedAt: doc.lastSuccessAt,
  };
}

export async function listForecasts(store: ForecastStore, now: Date, pastDays: number): Promise<ForecastResponse> {
  return { provider: 'open-meteo', attribution: ATTRIBUTION, results: (await store.all()).map((doc) => toResult(doc, now, pastDays)) };
}

export class InvalidRequestError extends Error {
  constructor(reason: string) {
    super(`invalid forecast request: ${reason}`);
    this.name = 'InvalidRequestError';
  }
}

export type ForecastEvent = { kind: 'list' } | { kind: 'refresh' };

/**
 * 定时触发器事件为 { Type: 'Timer', ... }；小程序调用为 { action: 'list' }。
 * action 'refresh' 供手动测试，受最短间隔限制，无法被刷爆外部接口调用量。
 */
export function parseEvent(event: unknown): ForecastEvent {
  if (typeof event !== 'object' || event === null) throw new InvalidRequestError('event must be an object');
  const { Type, action } = event as { Type?: unknown; action?: unknown };
  if (Type === 'Timer' || action === 'refresh') return { kind: 'refresh' };
  if (action === 'list') return { kind: 'list' };
  throw new InvalidRequestError('expected action list/refresh or a timer event');
}
