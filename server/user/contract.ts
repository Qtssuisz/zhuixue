/**
 * 云函数 user 与小程序之间的契约（关注列表）。
 * 与 miniprogram/models/follows.ts 保持一致，tests/contract.test.ts 编译期校验。
 */
export type FollowsRequest =
  | { action: 'getFollows' }
  | { action: 'setFollows'; resortIds: string[] };

export type FollowsResponse =
  | { ok: true; resortIds: string[]; updatedAt: string | null }
  | { ok: false; code: 'invalid' | 'unauthenticated'; message: string };
