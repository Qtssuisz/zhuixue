import { CONDITIONS_FUNCTION_NAME } from '../config';
import { ConditionsRequest, ConditionsUpdate, ResortConditions } from '../models/conditions';
import { parseConditions, unwrapResponse } from '../utils/conditions';

export interface Identity {
  openid: string;
  isAdmin: boolean;
}

export interface ConditionsClient {
  list(): Promise<ResortConditions[]>;
  /** fresh 为 true 时跳过会话缓存（管理页用，确保改完管理员名单后立即生效）。 */
  whoami(fresh?: boolean): Promise<Identity>;
  update(update: ConditionsUpdate): Promise<ResortConditions>;
}

async function call(request: ConditionsRequest): Promise<unknown> {
  const response = await wx.cloud.callFunction({ name: CONDITIONS_FUNCTION_NAME, data: request });
  return response.result;
}

export function createCloudConditionsClient(): ConditionsClient {
  let identity: Promise<Identity> | null = null;
  return {
    async list() {
      const o = unwrapResponse(await call({ action: 'list' }), 'list');
      if (!Array.isArray(o.items)) throw new Error('conditions list: items not an array');
      return o.items.map((item: unknown, i: number) => parseConditions(item, `items[${i}]`));
    },
    whoami(fresh = false) {
      // 默认会话内只查一次（详情页决定是否显示编辑按钮）；失败时清掉缓存以便重试
      if (fresh) identity = null;
      identity = identity ?? call({ action: 'whoami' }).then((raw) => {
        const o = unwrapResponse(raw, 'whoami');
        if (typeof o.openid !== 'string' || typeof o.isAdmin !== 'boolean') throw new Error('whoami: invalid identity');
        return { openid: o.openid, isAdmin: o.isAdmin };
      });
      identity.catch(() => { identity = null; });
      return identity;
    },
    async update(update) {
      const o = unwrapResponse(await call({ action: 'update', update }), 'update');
      return parseConditions(o.item, 'item');
    },
  };
}
