import { DB } from 'wx-server-sdk';
import { ConditionsStore, StoredConditions } from './handler';
import { parseUpdate } from './validate';

export const COLLECTION = 'resort_conditions';
/** 云函数端单次查询上限 1000 条；雪场数量远小于此。 */
const LIST_LIMIT = 1000;

function unwrap<T>(result: T | void | string, operation: string): T {
  if (result === undefined || typeof result === 'string') throw new Error(`${operation} returned no result`);
  return result;
}

/** 数据库文档以 resortId 为 _id。读出时按写入规则重新校验，脏数据直接报错而不是静默透传。 */
export function fromDocument(raw: DB.IDocumentData): StoredConditions {
  const { updatedAt, updatedBy } = raw;
  if (typeof updatedAt !== 'string' || typeof updatedBy !== 'string') {
    throw new Error(`document ${String(raw._id)} missing updatedAt/updatedBy`);
  }
  const fields = parseUpdate({ ...raw, resortId: String(raw._id), baseUpdatedAt: null });
  return {
    resortId: fields.resortId,
    snowDepthCm: fields.snowDepthCm,
    snowfall24hCm: fields.snowfall24hCm,
    lifts: fields.lifts,
    trails: fields.trails,
    updatedAt,
    updatedBy,
  };
}

export function createDbStore(db: DB.Database): ConditionsStore {
  const collection = db.collection(COLLECTION);
  return {
    async list() {
      const result = unwrap(await collection.limit(LIST_LIMIT).get(), 'list');
      return result.data.map(fromDocument);
    },
    async find(resortId) {
      const result = unwrap(await collection.where({ _id: resortId }).get(), 'find');
      return result.data.length > 0 ? fromDocument(result.data[0]) : null;
    },
    async save(doc) {
      const { resortId, ...data } = doc;
      unwrap(await collection.doc(resortId).set({ data }), 'save');
    },
  };
}
