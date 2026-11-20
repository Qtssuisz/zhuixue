import { DB } from 'wx-server-sdk';
import { FollowsStore, StoredFollows } from './handler';
import { parseResortIds } from './validate';

export const COLLECTION = 'user_follows';

function unwrap<T>(result: T | void | string, operation: string): T {
  if (result === undefined || typeof result === 'string') throw new Error(`${operation} returned no result`);
  return result;
}

/** 读出时按写入规则重新校验，脏数据直接报错 */
export function fromDocument(raw: DB.IDocumentData): StoredFollows {
  if (typeof raw.updatedAt !== 'string') throw new Error(`follows ${String(raw._id)}: invalid updatedAt`);
  return { resortIds: parseResortIds(raw.resortIds), updatedAt: raw.updatedAt };
}

export function createDbStore(db: DB.Database): FollowsStore {
  const collection = db.collection(COLLECTION);
  return {
    async get(openid) {
      const result = unwrap(await collection.where({ _id: openid }).get(), 'get');
      return result.data.length > 0 ? fromDocument(result.data[0]) : null;
    },
    async set(openid, follows) {
      unwrap(await collection.doc(openid).set({ data: follows }), 'set');
    },
  };
}
