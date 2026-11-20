import { ResortConditions } from '../models/conditions';
import { FacilityStatus, Lift, Resort, Trail, TrailDifficulty } from '../models/types';

export class ConditionsResponseError extends Error {
  constructor(reason: string) {
    super(`conditions response invalid: ${reason}`);
    this.name = 'ConditionsResponseError';
  }
}

/** 云函数返回的业务错误（无权限 / 版本冲突 / 参数不合法）。 */
export class ConditionsRejectedError extends Error {
  constructor(readonly code: 'forbidden' | 'conflict' | 'invalid', message: string) {
    super(message);
    this.name = 'ConditionsRejectedError';
  }
}

const STATUSES: readonly FacilityStatus[] = ['open', 'closed', 'hold'];
const DIFFICULTIES: readonly TrailDifficulty[] = ['beginner', 'intermediate', 'advanced', 'expert', 'park'];
const REJECT_CODES = ['forbidden', 'conflict', 'invalid'] as const;

type Obj = Record<string, unknown>;

function obj(value: unknown, path: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ConditionsResponseError(`${path} not an object`);
  return value as Obj;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new ConditionsResponseError(`${path} not a string`);
  return value;
}

function num(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new ConditionsResponseError(`${path} not a number`);
  return value;
}

function pick<T extends string>(value: unknown, options: readonly T[], path: string): T {
  const match = options.find((option) => option === value);
  if (!match) throw new ConditionsResponseError(`${path} unexpected value ${String(value)}`);
  return match;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new ConditionsResponseError(`${path} not an array`);
  return value;
}

function parseLift(value: unknown, path: string): Lift {
  const o = obj(value, path);
  return { id: str(o.id, `${path}.id`), name: str(o.name, `${path}.name`), status: pick(o.status, STATUSES, `${path}.status`) };
}

function parseTrail(value: unknown, path: string): Trail {
  const o = obj(value, path);
  return {
    id: str(o.id, `${path}.id`),
    name: str(o.name, `${path}.name`),
    difficulty: pick(o.difficulty, DIFFICULTIES, `${path}.difficulty`),
    status: pick(o.status, STATUSES, `${path}.status`),
  };
}

export function parseConditions(value: unknown, path: string): ResortConditions {
  const o = obj(value, path);
  return {
    resortId: str(o.resortId, `${path}.resortId`),
    snowDepthCm: num(o.snowDepthCm, `${path}.snowDepthCm`),
    snowfall24hCm: num(o.snowfall24hCm, `${path}.snowfall24hCm`),
    lifts: arr(o.lifts, `${path}.lifts`).map((item, i) => parseLift(item, `${path}.lifts[${i}]`)),
    trails: arr(o.trails, `${path}.trails`).map((item, i) => parseTrail(item, `${path}.trails[${i}]`)),
    updatedAt: str(o.updatedAt, `${path}.updatedAt`),
  };
}

/** 校验通用外层：业务拒绝转成 ConditionsRejectedError，其余返回对象供各 action 继续解析。 */
export function unwrapResponse(raw: unknown, action: 'list' | 'whoami' | 'update'): Obj {
  const o = obj(raw, 'response');
  if (o.ok === false) {
    throw new ConditionsRejectedError(pick(o.code, REJECT_CODES, 'response.code'), str(o.message, 'response.message'));
  }
  if (o.ok !== true || o.action !== action) throw new ConditionsResponseError(`expected ok ${action} response`);
  return o;
}

/** 用运营录入的雪况覆盖演示雪况；没有录入的雪场保持演示数据。 */
export function mergeConditions(resorts: readonly Resort[], items: readonly ResortConditions[]): Resort[] {
  const byId = new Map(items.map((item) => [item.resortId, item]));
  return resorts.map((resort): Resort => {
    const live = byId.get(resort.id);
    if (!live) return resort;
    return {
      ...resort,
      snowDepthCm: live.snowDepthCm,
      snowfall24hCm: live.snowfall24hCm,
      lifts: live.lifts,
      trails: live.trails,
      conditionsSource: 'live',
      conditionsUpdatedAt: live.updatedAt,
    };
  });
}

export interface VisibleConditions {
  snowDepthCm: number;
  snowfall24hCm: number;
}

/** 只有运营真实录入的雪况才对用户展示；演示数据一律不显示（返回 null），而不是显示成 0。 */
export function visibleConditions(resort: Resort): VisibleConditions | null {
  if (resort.conditionsSource !== 'live') return null;
  return { snowDepthCm: resort.snowDepthCm, snowfall24hCm: resort.snowfall24hCm };
}
