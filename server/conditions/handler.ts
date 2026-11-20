import { ConditionsResponse, ResortConditions } from './contract';
import { parseRequest, ValidationError } from './validate';

/** 数据库中存储的文档：公开字段 + 操作人。 */
export interface StoredConditions extends ResortConditions {
  updatedBy: string;
}

/** 数据访问边界，便于测试替换。 */
export interface ConditionsStore {
  list(): Promise<StoredConditions[]>;
  find(resortId: string): Promise<StoredConditions | null>;
  save(doc: StoredConditions): Promise<void>;
}

export interface HandlerDeps {
  store: ConditionsStore;
  openid: string;
  admins: Set<string>;
  now: () => Date;
}

function toPublic(doc: StoredConditions): ResortConditions {
  return {
    resortId: doc.resortId,
    snowDepthCm: doc.snowDepthCm,
    snowfall24hCm: doc.snowfall24hCm,
    lifts: doc.lifts,
    trails: doc.trails,
    updatedAt: doc.updatedAt,
  };
}

export async function handleConditions(event: unknown, deps: HandlerDeps): Promise<ConditionsResponse> {
  let request;
  try {
    request = parseRequest(event);
  } catch (error) {
    if (error instanceof ValidationError) return { ok: false, code: 'invalid', message: error.message };
    throw error;
  }

  if (request.action === 'list') {
    return { action: 'list', ok: true, items: (await deps.store.list()).map(toPublic) };
  }

  const isAdmin = deps.openid.length > 0 && deps.admins.has(deps.openid);
  if (request.action === 'whoami') {
    return { action: 'whoami', ok: true, openid: deps.openid, isAdmin };
  }

  if (!isAdmin) return { ok: false, code: 'forbidden', message: '没有编辑权限' };

  const { baseUpdatedAt, ...fields } = request.update;
  // 乐观并发：读-比较-写不是原子操作，运营人员少时足够；冲突概率高时应改为数据库事务。
  const existing = await deps.store.find(fields.resortId);
  const currentVersion = existing ? existing.updatedAt : null;
  if (currentVersion !== baseUpdatedAt) {
    return { ok: false, code: 'conflict', message: '雪况已被其他人更新，请刷新后再改' };
  }
  const doc: StoredConditions = { ...fields, updatedAt: deps.now().toISOString(), updatedBy: deps.openid };
  await deps.store.save(doc);
  return { action: 'update', ok: true, item: toPublic(doc) };
}
