import { Lift, Trail } from './types';

/** 与 server/conditions/contract.ts 一致，tests/contract.test.ts 编译期校验。 */
export interface ResortConditions {
  resortId: string;
  snowDepthCm: number;
  snowfall24hCm: number;
  lifts: Lift[];
  trails: Trail[];
  updatedAt: string;
}

export interface ConditionsUpdate {
  resortId: string;
  snowDepthCm: number;
  snowfall24hCm: number;
  lifts: Lift[];
  trails: Trail[];
  baseUpdatedAt: string | null;
}

export type ConditionsRequest =
  | { action: 'list' }
  | { action: 'whoami' }
  | { action: 'update'; update: ConditionsUpdate };

export type ConditionsResponse =
  | { action: 'list'; ok: true; items: ResortConditions[] }
  | { action: 'whoami'; ok: true; openid: string; isAdmin: boolean }
  | { action: 'update'; ok: true; item: ResortConditions }
  | { ok: false; code: 'forbidden' | 'conflict' | 'invalid'; message: string };
