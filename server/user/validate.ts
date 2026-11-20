import { FollowsRequest } from './contract';

export const MAX_FOLLOWS = 50;
const RESORT_ID = /^[a-z0-9-]{1,64}$/;

export class ValidationError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = 'ValidationError';
  }
}

/** 校验并规范化关注列表：格式合法、去重（保留首次出现的顺序）、数量上限 */
export function parseResortIds(value: unknown): string[] {
  if (!Array.isArray(value)) throw new ValidationError('resortIds must be an array');
  const ids: string[] = [];
  for (const [index, id] of value.entries()) {
    if (typeof id !== 'string' || !RESORT_ID.test(id)) throw new ValidationError(`resortIds[${index}] invalid`);
    if (!ids.includes(id)) ids.push(id);
  }
  if (ids.length > MAX_FOLLOWS) throw new ValidationError(`at most ${MAX_FOLLOWS} follows`);
  return ids;
}

export function parseRequest(event: unknown): FollowsRequest {
  if (typeof event !== 'object' || event === null) throw new ValidationError('event must be an object');
  const { action, resortIds } = event as { action?: unknown; resortIds?: unknown };
  if (action === 'getFollows') return { action };
  if (action === 'setFollows') return { action, resortIds: parseResortIds(resortIds) };
  throw new ValidationError('action must be getFollows/setFollows');
}
