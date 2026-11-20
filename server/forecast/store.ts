import { DB } from 'wx-server-sdk';
import { DailyForecast } from './contract';
import { HourlySnow } from './openMeteo';

export const COLLECTION = 'forecasts';
/** 云函数端单次查询上限 1000 条；雪场数量远小于此。 */
const LIST_LIMIT = 1000;

/** 数据库中每个雪场一条文档（_id = 雪场 id）。 */
export interface StoredForecast {
  resortId: string;
  /** 最近一次拉到的逐日数据（含过去几天和未来几天），读出时再按今天切分 */
  days: DailyForecast[];
  /** 最近一次拉到的逐小时降雪（过去约 30 小时），用来算「过去 24 小时」 */
  hourly: HourlySnow[];
  /** 本雪季每天的降雪 cm（日期 → cm），用来算雪季累计 */
  history: Record<string, number>;
  /** history 所属雪季的起始日；换季时清空 history */
  seasonStart: string;
  /** 最近一次成功拉取预报的时间；从未成功为 null */
  lastSuccessAt: string | null;
  /** 最近一次尝试拉取预报的时间（无论成败） */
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

function isHour(value: unknown): value is HourlySnow {
  if (typeof value !== 'object' || value === null) return false;
  const hour = value as Record<string, unknown>;
  return typeof hour.time === 'string' && typeof hour.snowfallCm === 'number';
}

function isHistory(value: unknown): value is Record<string, number> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && Object.entries(value).every(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === 'number');
}

/**
 * 读出时校验结构，脏数据直接报错而不是透传给客户端。
 * 旧版（和风）文档没有 history / seasonStart：按空历史读出，下次刷新时补齐。
 */
export function fromDocument(raw: DB.IDocumentData): StoredForecast {
  const { _id, days, hourly, history, seasonStart, lastSuccessAt, lastAttemptAt, lastError } = raw;
  if (!Array.isArray(days) || !days.every(isDay)) throw new Error(`forecast ${String(_id)}: invalid days`);
  if (hourly !== undefined && (!Array.isArray(hourly) || !hourly.every(isHour))) throw new Error(`forecast ${String(_id)}: invalid hourly`);
  if (history !== undefined && !isHistory(history)) throw new Error(`forecast ${String(_id)}: invalid history`);
  if (seasonStart !== undefined && typeof seasonStart !== 'string') throw new Error(`forecast ${String(_id)}: invalid seasonStart`);
  if (lastSuccessAt !== null && typeof lastSuccessAt !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastSuccessAt`);
  if (typeof lastAttemptAt !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastAttemptAt`);
  if (lastError !== null && typeof lastError !== 'string') throw new Error(`forecast ${String(_id)}: invalid lastError`);
  return { resortId: String(_id), days, hourly: hourly ?? [], history: history ?? {}, seasonStart: seasonStart ?? '', lastSuccessAt, lastAttemptAt, lastError };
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
