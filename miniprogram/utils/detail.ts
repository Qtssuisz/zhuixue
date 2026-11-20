import { DailyForecast } from '../models/types';
import { dayLabel } from './snow';
import { formatSnowCm, snowBin } from './snowCells';

const BAR_MAX_RPX = 200;
const BAR_MIN_RPX = 16;
const BAR_EMPTY_RPX = 8;
const BAR_EMPTY_COLOR = '#E6ECF4';
/** 与列表迷你柱状图同色：数量只用柱高表示 */
const BAR_COLOR = '#3987E5';

export interface ForecastBar {
  date: string;
  day: string;
  amount: string;
  heightRpx: number;
  color: string;
  temp: string;
  wind: string;
}

/** 柱高按本周最大降雪归一化；无雪显示矮灰条；单一颜色 */
export function buildBars(forecast: readonly DailyForecast[], today: Date): ForecastBar[] {
  const max = Math.max(0, ...forecast.map((day) => day.snowfallCm));
  return forecast.map((day) => {
    const bin = snowBin(day.snowfallCm);
    const hasSnow = day.snowfallCm > 0 && max > 0;
    return {
      date: day.date,
      day: dayLabel(day.date, today),
      amount: formatSnowCm(day.snowfallCm),
      heightRpx: hasSnow ? Math.max(BAR_MIN_RPX, Math.round((day.snowfallCm / max) * BAR_MAX_RPX)) : BAR_EMPTY_RPX,
      color: bin.id === 'none' ? BAR_EMPTY_COLOR : BAR_COLOR,
      temp: `${day.tempMinC}/${day.tempMaxC}°`,
      wind: `${day.windKmh}km/h`,
    };
  });
}

/** 雪最大的一天（≥1cm 才算），没有则返回 null */
export function peakDay(forecast: readonly DailyForecast[], today: Date): string | null {
  let best: DailyForecast | null = null;
  for (const day of forecast) {
    if (day.snowfallCm >= 1 && (!best || day.snowfallCm > best.snowfallCm)) best = day;
  }
  return best ? dayLabel(best.date, today) : null;
}
