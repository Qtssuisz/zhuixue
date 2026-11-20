import { STATUS_FUNCTION_NAME } from '../config';
import { StatusResult } from '../models/status';
import { parseStatusResult } from '../utils/statusView';

/** 只有这些雪场有官网开放数据，其余不发请求 */
export const STATUS_RESORTS: readonly string[] = ['beidahu'];
const TTL_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; value: Promise<StatusResult | null> }>();

/** 读官网开放名单（云端每 30 分钟抓一次）；失败返回 null，不打断页面 */
export function getOfficialStatus(resortId: string): Promise<StatusResult | null> {
  if (!STATUS_RESORTS.includes(resortId)) return Promise.resolve(null);
  const hit = cache.get(resortId);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.value;
  const value = wx.cloud
    .callFunction({ name: STATUS_FUNCTION_NAME, data: { action: 'get', resortId } })
    .then((res) => parseStatusResult(res.result))
    .catch(() => null);
  cache.set(resortId, { at: Date.now(), value });
  return value;
}
