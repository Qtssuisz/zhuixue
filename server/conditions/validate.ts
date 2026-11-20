import { ConditionsRequest, ConditionsUpdate, FacilityStatus, LiftState, TrailDifficulty, TrailState } from './contract';

export class ValidationError extends Error {
  constructor(path: string, reason: string) {
    super(`${path}: ${reason}`);
    this.name = 'ValidationError';
  }
}

const RESORT_ID = /^[a-z0-9-]{1,64}$/;
const FACILITY_ID = /^[a-z0-9-]{1,80}$/;
const MAX_NAME_LENGTH = 40;
const MAX_FACILITIES = 100;
const MAX_SNOW_DEPTH_CM = 1000;
const MAX_SNOWFALL_24H_CM = 300;
const STATUSES: readonly FacilityStatus[] = ['open', 'closed', 'hold'];
const DIFFICULTIES: readonly TrailDifficulty[] = ['beginner', 'intermediate', 'advanced', 'expert', 'park'];

type Obj = Record<string, unknown>;

function obj(value: unknown, path: string): Obj {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new ValidationError(path, 'expected object');
  return value as Obj;
}

function matches(value: unknown, pattern: RegExp, path: string): string {
  if (typeof value !== 'string' || !pattern.test(value)) throw new ValidationError(path, 'invalid id');
  return value;
}

function name(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new ValidationError(path, 'expected string');
  const trimmed = value.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_NAME_LENGTH) throw new ValidationError(path, `length must be 1..${MAX_NAME_LENGTH}`);
  return trimmed;
}

function numberInRange(value: unknown, max: number, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > max) {
    throw new ValidationError(path, `must be a number in 0..${max}`);
  }
  return Math.round(value * 10) / 10;
}

function oneOf<T extends string>(value: unknown, options: readonly T[], path: string): T {
  const match = options.find((option) => option === value);
  if (!match) throw new ValidationError(path, `must be one of ${options.join('/')}`);
  return match;
}

function list<T>(value: unknown, path: string, parseItem: (item: unknown, itemPath: string) => T & { id: string }): T[] {
  if (!Array.isArray(value) || value.length > MAX_FACILITIES) throw new ValidationError(path, `expected array of at most ${MAX_FACILITIES}`);
  const items = value.map((item, i) => parseItem(item, `${path}[${i}]`));
  const ids = new Set(items.map((item) => item.id));
  if (ids.size !== items.length) throw new ValidationError(path, 'duplicate id');
  return items;
}

function lift(value: unknown, path: string): LiftState {
  const o = obj(value, path);
  return { id: matches(o.id, FACILITY_ID, `${path}.id`), name: name(o.name, `${path}.name`), status: oneOf(o.status, STATUSES, `${path}.status`) };
}

function trail(value: unknown, path: string): TrailState {
  const o = obj(value, path);
  return {
    id: matches(o.id, FACILITY_ID, `${path}.id`),
    name: name(o.name, `${path}.name`),
    difficulty: oneOf(o.difficulty, DIFFICULTIES, `${path}.difficulty`),
    status: oneOf(o.status, STATUSES, `${path}.status`),
  };
}

export function parseUpdate(value: unknown): ConditionsUpdate {
  const o = obj(value, 'update');
  const base = o.baseUpdatedAt;
  if (base !== null && (typeof base !== 'string' || Number.isNaN(Date.parse(base)))) {
    throw new ValidationError('update.baseUpdatedAt', 'must be null or an ISO time');
  }
  return {
    resortId: matches(o.resortId, RESORT_ID, 'update.resortId'),
    snowDepthCm: numberInRange(o.snowDepthCm, MAX_SNOW_DEPTH_CM, 'update.snowDepthCm'),
    snowfall24hCm: numberInRange(o.snowfall24hCm, MAX_SNOWFALL_24H_CM, 'update.snowfall24hCm'),
    lifts: list(o.lifts, 'update.lifts', lift),
    trails: list(o.trails, 'update.trails', trail),
    baseUpdatedAt: base,
  };
}

export function parseRequest(value: unknown): ConditionsRequest {
  const o = obj(value, 'event');
  if (o.action === 'list' || o.action === 'whoami') return { action: o.action };
  if (o.action === 'update') return { action: 'update', update: parseUpdate(o.update) };
  throw new ValidationError('event.action', 'must be list/whoami/update');
}

/** 环境变量 ADMIN_OPENIDS：逗号分隔的 openid 列表。 */
export function parseAdminList(raw: string | undefined): Set<string> {
  return new Set((raw ?? '').split(',').map((item) => item.trim()).filter((item) => item.length > 0));
}
