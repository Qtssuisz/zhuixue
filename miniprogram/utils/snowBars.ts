import { formatSnowCm } from './snowCells';

/**
 * 逐日迷你柱状图。数量用柱高表示（单一颜色），同一页面内共用一把尺子，便于跨雪场比较。
 */
/** 尺子最小量程：避免全国都只有零星小雪时 1cm 也顶满 */
export const MIN_SCALE_CM = 5;
/** 微量降雪（>0 且 <1cm）的灰色小矮条高度 */
const TRACE_HEIGHT_PCT = 8;
/** 有雪时的最低高度，保证 1cm 也看得见 */
const MIN_BAR_PCT = 16;

export interface MiniBar {
  /** 柱高，占柱区高度的百分比（0 表示无雪，只留底线） */
  heightPct: number;
  /** 柱顶数字；<1cm 不标 */
  label: string;
  trace: boolean;
}

export function barScale(values: readonly number[]): number {
  return Math.max(MIN_SCALE_CM, ...values);
}

export function miniBars(dailyCm: readonly number[], scaleCm: number): MiniBar[] {
  return dailyCm.map((cm) => {
    if (cm >= 1) {
      const pct = Math.min(100, Math.round((cm / scaleCm) * 100));
      return { heightPct: Math.max(MIN_BAR_PCT, pct), label: formatSnowCm(cm), trace: false };
    }
    if (cm > 0) return { heightPct: TRACE_HEIGHT_PCT, label: '', trace: true };
    return { heightPct: 0, label: '', trace: false };
  });
}
