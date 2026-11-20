/** 与云函数 status 的 contract 同构（tests/contract.test.ts 编译期校验） */
export interface OpenLift {
  name: string;
  hours: string;
}

export interface OpenTrailGroup {
  category: string;
  names: string[];
}

export interface OfficialStatus {
  lifts: OpenLift[];
  trails: OpenTrailGroup[];
}

export type StatusResult =
  | { ok: true; resortId: string; status: OfficialStatus; fetchedAt: string; sourceUrl: string }
  | { ok: false; resortId: string; error: 'unsupported' | 'not_fetched' | 'invalid_request' };
