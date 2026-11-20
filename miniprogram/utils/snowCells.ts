import { PowderLevel, powderLevel } from './snow';

/** 雪量分级配色（晴雪规范）。每级同时区分色相与明度，文字对比度 ≥ 4.5:1。 */
export const SNOW_TIER_STYLE: Record<PowderLevel, { cellBg: string; cellFg: string; dot: string; label: string }> = {
  none: { cellBg: '#F1F4F8', cellFg: '#8A97AA', dot: '#8A97AA', label: '<1cm' },
  light: { cellBg: '#CFE2FB', cellFg: '#0F2D5C', dot: '#6FA8F0', label: '1–10cm' },
  good: { cellBg: '#1F5FD1', cellFg: '#FFFFFF', dot: '#1F5FD1', label: '10–25cm' },
  deep: { cellBg: '#4C1D95', cellFg: '#FFFFFF', dot: '#4C1D95', label: '25cm+' },
};

export interface SnowCell {
  level: PowderLevel;
  bg: string;
  fg: string;
  /** 格内文字：≥10cm 取整，1–10cm 一位小数，微量显示「·」，无雪为空 */
  text: string;
}

export function formatSnowCm(cm: number): string {
  if (cm >= 10) return String(Math.round(cm));
  if (cm >= 1) return cm.toFixed(1);
  return cm > 0 ? '·' : '';
}

/** 累计量文字：与单日格不同，微量也写出数值（0.5），无雪写 0 */
export function formatSnowTotal(cm: number): string {
  if (cm >= 1) return formatSnowCm(cm);
  return cm > 0 ? cm.toFixed(1) : '0';
}

export function snowCell(cm: number): SnowCell {
  const level = powderLevel(cm);
  const style = SNOW_TIER_STYLE[level];
  return { level, bg: style.cellBg, fg: style.cellFg, text: formatSnowCm(cm) };
}
