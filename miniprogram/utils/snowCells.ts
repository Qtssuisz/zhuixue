/**
 * 降雪量色阶（晴雪规范）。
 * 数量用单一色相（蓝）由浅到深，分档按滑雪者关心的雪量切分，常见的小雪量之间也能区分。
 * 文字颜色按 APCA 选取（与 WCAG 2 冲突时以 APCA 为准）：5–10cm 档白字 APCA 69 / WCAG 3.64，其余两项均达标。
 */
export interface SnowBin {
  id: 'none' | '1-3' | '3-5' | '5-10' | '10-20' | '20-30' | '30+';
  /** 下限（含），单位 cm */
  minCm: number;
  label: string;
  bg: string;
  fg: string;
  /** 地图圆点颜色 */
  dot: string;
}

export const SNOW_BINS: readonly SnowBin[] = [
  { id: 'none', minCm: 0, label: '<1cm', bg: '#F1F4F8', fg: '#8A97AA', dot: '#8A97AA' },
  { id: '1-3', minCm: 1, label: '1–3cm', bg: '#B7D3F6', fg: '#0F2D5C', dot: '#B7D3F6' },
  { id: '3-5', minCm: 3, label: '3–5cm', bg: '#86B6EF', fg: '#0F2D5C', dot: '#86B6EF' },
  { id: '5-10', minCm: 5, label: '5–10cm', bg: '#3987E5', fg: '#FFFFFF', dot: '#3987E5' },
  { id: '10-20', minCm: 10, label: '10–20cm', bg: '#256ABF', fg: '#FFFFFF', dot: '#256ABF' },
  { id: '20-30', minCm: 20, label: '20–30cm', bg: '#184F95', fg: '#FFFFFF', dot: '#184F95' },
  { id: '30+', minCm: 30, label: '30cm+', bg: '#0D366B', fg: '#FFFFFF', dot: '#0D366B' },
];

export function snowBin(cm: number): SnowBin {
  let bin = SNOW_BINS[0];
  for (const candidate of SNOW_BINS) if (cm >= candidate.minCm) bin = candidate;
  return bin;
}

export interface SnowCell {
  bin: SnowBin['id'];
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
  const bin = snowBin(cm);
  return { bin: bin.id, bg: bin.bg, fg: bin.fg, text: formatSnowCm(cm) };
}
