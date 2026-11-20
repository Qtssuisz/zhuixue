import { CLOUD_ENV_ID, USER_FUNCTION_NAME } from '../config';
import { FollowsRequest } from '../models/follows';
import { prefetchFollowed } from './offlinePrefetch';

/** 本地副本的存储键：首屏秒开、离线可用；云端为准 */
export const FOLLOWS_STORAGE_KEY = 'zhuixue:follows';

/** 远端与本地存储的最小接口，便于测试替换 */
export interface FollowsBackend {
  fetch(): Promise<string[]>;
  save(resortIds: string[]): Promise<void>;
}

export interface LocalStorage {
  read(): string[] | null;
  write(resortIds: string[]): void;
}

export class FollowSyncError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FollowSyncError';
  }
}

function parseIds(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((id) => typeof id === 'string') ? value : null;
}

export interface FollowStore {
  /** 先返回内存/本地副本，再以云端结果为准（云端失败时保留本地） */
  load(): Promise<string[]>;
  /** 同步读取当前内存中的列表（尚未加载时读本地副本） */
  current(): string[];
  /** 切换关注；立即更新本地，云端失败时回滚并抛出 FollowSyncError */
  toggle(resortId: string): Promise<{ followed: boolean; resortIds: string[] }>;
}

export function createFollowStore(backend: FollowsBackend | null, local: LocalStorage): FollowStore {
  let ids: string[] | null = null;
  let loading: Promise<string[]> | null = null;

  function current(): string[] {
    if (ids === null) ids = local.read() ?? [];
    return ids;
  }

  function commit(next: string[]): void {
    ids = next;
    local.write(next);
  }

  return {
    current,
    load() {
      if (!backend) return Promise.resolve(current());
      loading = loading ?? backend.fetch()
        .then((remote) => { commit(remote); return remote; })
        .catch((error: unknown) => {
          console.error('[follows] fetch failed, using local copy', error);
          loading = null;
          return current();
        });
      return loading;
    },
    async toggle(resortId) {
      const before = current();
      const followed = !before.includes(resortId);
      const next = followed ? [...before, resortId] : before.filter((id) => id !== resortId);
      commit(next);
      if (backend) {
        try {
          await backend.save(next);
        } catch (error) {
          commit(before);
          throw new FollowSyncError(error instanceof Error ? error.message : String(error));
        }
      }
      return { followed, resortIds: next };
    },
  };
}

async function callUser(request: FollowsRequest): Promise<string[]> {
  const response = await wx.cloud.callFunction({ name: USER_FUNCTION_NAME, data: request });
  const result = response.result;
  if (typeof result !== 'object' || result === null) throw new Error('user: empty response');
  const { ok, resortIds, message } = result as { ok?: unknown; resortIds?: unknown; message?: unknown };
  if (ok !== true) throw new Error(typeof message === 'string' ? message : 'user: request rejected');
  const parsed = parseIds(resortIds);
  if (!parsed) throw new Error('user: invalid resortIds');
  return parsed;
}

const cloudBackend: FollowsBackend = {
  fetch: () => callUser({ action: 'getFollows' }),
  async save(resortIds) { await callUser({ action: 'setFollows', resortIds }); },
};

const wxLocal: LocalStorage = {
  read() {
    try {
      return parseIds(wx.getStorageSync(FOLLOWS_STORAGE_KEY));
    } catch (error) {
      console.error('[follows] read local copy failed', error);
      return null;
    }
  },
  write(resortIds) {
    try {
      wx.setStorageSync(FOLLOWS_STORAGE_KEY, resortIds);
    } catch (error) {
      console.error('[follows] write local copy failed', error);
    }
  },
};

/** 未配置云开发时只存本地 */
const baseStore = createFollowStore(CLOUD_ENV_ID ? cloudBackend : null, wxLocal);

/** 关注后顺手把这家的等高线存到手机上，山上没信号也能看 */
export const followStore: FollowStore = {
  ...baseStore,
  async toggle(resortId) {
    const result = await baseStore.toggle(resortId);
    if (result.followed) prefetchFollowed([resortId]);
    return result;
  },
};
