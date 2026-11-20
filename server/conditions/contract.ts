/**
 * 云函数 conditions 与小程序之间的契约。
 * 与 miniprogram/models/conditions.ts 保持一致，tests/contract.test.ts 编译期校验。
 */
export type FacilityStatus = 'open' | 'closed' | 'hold';
export type TrailDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert' | 'park';

export interface LiftState {
  id: string;
  name: string;
  status: FacilityStatus;
}

export interface TrailState {
  id: string;
  name: string;
  difficulty: TrailDifficulty;
  status: FacilityStatus;
}

/** 对外公开的雪况（不含操作人 openid）。 */
export interface ResortConditions {
  resortId: string;
  snowDepthCm: number;
  snowfall24hCm: number;
  lifts: LiftState[];
  trails: TrailState[];
  updatedAt: string;
}

export interface ConditionsUpdate {
  resortId: string;
  snowDepthCm: number;
  snowfall24hCm: number;
  lifts: LiftState[];
  trails: TrailState[];
  /** 编辑时看到的版本；新建时为 null。服务端版本不一致则拒绝保存。 */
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
