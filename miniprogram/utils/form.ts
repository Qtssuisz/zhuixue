import { toDateKey } from './snow';

export type ParseResult = { ok: true; value: number } | { ok: false; error: string };

/** 解析运营输入的厘米数：允许一位小数，范围 0..max。与云函数校验规则一致。 */
export function parseCmInput(text: string, label: string, max: number): ParseResult {
  const trimmed = text.trim();
  if (!/^\d+(\.\d)?$/.test(trimmed)) return { ok: false, error: `${label}请填写数字（最多一位小数）` };
  const value = Number(trimmed);
  if (value > max) return { ok: false, error: `${label}不能超过 ${max}cm` };
  return { ok: true, value };
}

/** 「今天 14:05」/「11-19 08:00」，按设备本地时间。 */
export function formatUpdatedAt(iso: string, now: Date): string {
  const time = new Date(iso);
  if (Number.isNaN(time.getTime())) throw new Error(`invalid time: ${iso}`);
  const pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(time.getHours())}:${pad(time.getMinutes())}`;
  if (toDateKey(time) === toDateKey(now)) return `今天 ${clock}`;
  return `${pad(time.getMonth() + 1)}-${pad(time.getDate())} ${clock}`;
}
