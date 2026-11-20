/** 云函数 status 的请求 / 响应（客户端与云端共用，编译期由 contract 测试保证一致） */
import { OfficialStatus } from './parse';

export type { OfficialStatus, OpenLift, OpenTrailGroup } from './parse';

export interface StatusGetRequest {
  action: 'get';
  resortId: string;
}

export type StatusResult =
  | { ok: true; resortId: string; status: OfficialStatus; fetchedAt: string; sourceUrl: string }
  | { ok: false; resortId: string; error: 'unsupported' | 'not_fetched' | 'invalid_request' };
