/** 与 server/user/contract.ts 一致，tests/contract.test.ts 编译期校验。 */
export type FollowsRequest =
  | { action: 'getFollows' }
  | { action: 'setFollows'; resortIds: string[] };

export type FollowsResponse =
  | { ok: true; resortIds: string[]; updatedAt: string | null }
  | { ok: false; code: 'invalid' | 'unauthenticated'; message: string };
