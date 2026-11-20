import { FollowsResponse } from './contract';
import { parseRequest, ValidationError } from './validate';

export interface StoredFollows {
  resortIds: string[];
  updatedAt: string;
}

/** 以 openid 为键的存储；每个用户只能读写自己的文档 */
export interface FollowsStore {
  get(openid: string): Promise<StoredFollows | null>;
  set(openid: string, follows: StoredFollows): Promise<void>;
}

export interface HandlerDeps {
  store: FollowsStore;
  openid: string;
  now: () => Date;
}

export async function handleUser(event: unknown, deps: HandlerDeps): Promise<FollowsResponse> {
  if (!deps.openid) return { ok: false, code: 'unauthenticated', message: '缺少用户身份' };
  let request;
  try {
    request = parseRequest(event);
  } catch (error) {
    if (error instanceof ValidationError) return { ok: false, code: 'invalid', message: error.message };
    throw error;
  }
  if (request.action === 'getFollows') {
    const stored = await deps.store.get(deps.openid);
    return { ok: true, resortIds: stored ? stored.resortIds : [], updatedAt: stored ? stored.updatedAt : null };
  }
  const follows = { resortIds: request.resortIds, updatedAt: deps.now().toISOString() };
  await deps.store.set(deps.openid, follows);
  return { ok: true, ...follows };
}
