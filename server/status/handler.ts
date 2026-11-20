import { StatusResult } from './contract';
import { OfficialStatus, parseBeidahuHome } from './parse';

export interface StoredStatus {
  status: OfficialStatus;
  fetchedAt: string;
  sourceUrl: string;
}

export interface StatusStore {
  get(resortId: string): Promise<StoredStatus | null>;
  set(resortId: string, value: StoredStatus): Promise<void>;
}

export type FetchText = (url: string) => Promise<string>;

/** 目前只有北大湖官网公布每日开放的缆车与雪道；其他雪场官网没有这类信息 */
export const SOURCES: Readonly<Record<string, { url: string; parse: (html: string) => OfficialStatus }>> = {
  beidahu: { url: 'https://www.beidahu.com/', parse: parseBeidahuHome },
};

export type StatusEvent = { kind: 'refresh' } | { kind: 'get'; resortId: string } | { kind: 'invalid' };

export function parseEvent(event: unknown): StatusEvent {
  if (typeof event !== 'object' || event === null) return { kind: 'invalid' };
  const { Type, action, resortId } = event as { Type?: unknown; action?: unknown; resortId?: unknown };
  if (Type === 'Timer' || action === 'refresh') return { kind: 'refresh' };
  if (action === 'get' && typeof resortId === 'string' && /^[a-z0-9-]{1,40}$/.test(resortId)) return { kind: 'get', resortId };
  return { kind: 'invalid' };
}

export interface RefreshOutcome {
  resortId: string;
  ok: boolean;
  error?: string;
}

/** 抓取并解析各雪场官网；解析失败就保留上一次的结果（客户端按抓取时间判断是否还算今天） */
export async function refreshAll(store: StatusStore, fetchText: FetchText, now: () => Date): Promise<RefreshOutcome[]> {
  const outcomes: RefreshOutcome[] = [];
  for (const [resortId, source] of Object.entries(SOURCES)) {
    try {
      const status = source.parse(await fetchText(source.url));
      await store.set(resortId, { status, fetchedAt: now().toISOString(), sourceUrl: source.url });
      outcomes.push({ resortId, ok: true });
    } catch (error) {
      outcomes.push({ resortId, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  }
  return outcomes;
}

export async function getStatus(store: StatusStore, resortId: string): Promise<StatusResult> {
  if (!SOURCES[resortId]) return { ok: false, resortId, error: 'unsupported' };
  const stored = await store.get(resortId);
  if (!stored) return { ok: false, resortId, error: 'not_fetched' };
  return { ok: true, resortId, ...stored };
}

export async function handleStatus(
  event: unknown,
  deps: { store: StatusStore; fetchText: FetchText; now: () => Date },
): Promise<StatusResult | { refreshed: RefreshOutcome[] }> {
  const parsed = parseEvent(event);
  if (parsed.kind === 'refresh') return { refreshed: await refreshAll(deps.store, deps.fetchText, deps.now) };
  if (parsed.kind === 'get') return getStatus(deps.store, parsed.resortId);
  return { ok: false, resortId: '', error: 'invalid_request' };
}
