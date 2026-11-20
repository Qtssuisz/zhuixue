import { DB } from 'wx-server-sdk';
import { DailyForecast } from './contract';

export const COLLECTION = 'forecasts';
/** 云函数端单次查询上限 1000 条；雪场数量远小于此。 */
const LIST_LIMIT = 1000;

/** 数据库中每个雪场一条预报文档（_id = 雪场 id）。 */
export interface StoredForecast {
  resortId: string;
  days: DailyForecast[];
  /** 最近一次成功拉取的时间；从未成功为 null */
  lastSuccessAt: string | null;
  /** 最近一次尝试拉取的时间（无论成败），用于挑选最久未刷新的雪场 */
  lastAttemptAt: string;
  lastError: string | null;
}

export interface ForecastStore {
  all(): Promise<StoredForecast[]>;
  save(doc: StoredForecast): Promise<void>;
}

function unwrap<T>(result: T | void | string, operation: string): T {
  if (result === undefined || typeof result === 'string') throw new Error(`${operation} returned no result`);
  return result;
}

function isDay(value: unknown): value is DailyForecast {
  if (typeof value !== 'object' || value === null) return false;
  const day = value as Record<string, unknown>;
  return typeof day.date === 'string'
    && ['snowfallCm', 'tempMinC', 'tempMaxC', 'windKmh'].every((key) => typeof day[key] === 'number');
}

/** 读出时校验结构，脏数据直接报错而不是透传给客户端。 */
export function fromDocument(raw: DB.IDocumentData): StoredForecast {
  const { _id, days, lastSuccessAt, lastAttemptAt, lastError } = raw;
  if (!Array.isArray(days) || !days.every(isDay)) throw new Error(`forecast ${String(_id)}: invalid days`);
  if (lastSuccessAt !== null && typeof lastSuccessAt !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastSuccessAt`);
  if (typeof lastAttemptAt !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastAttemptAt`);
  if (lastError !== null && typeof lastError !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastError`);
  return { resortId: String(_id), days, lastSuccessAt, lastAttemptAt, lastError };
}

export function createDbStore(db: DB.Database): ForecastStore {
  const collection = db.collection(COLLECTION);
  return {
    async all() {
      return unwrap(await collection.limit(LIST_LIMIT).get(), 'list').data.map(fromDocument);
    },
    async save(doc) {
      const { resortId, ...data } = doc;
      unwrap(await collection.doc(resortId).set({ data }), 'save');
    },
  };
}
