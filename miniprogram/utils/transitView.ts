import { TransitMode, TransitRoute } from '../data/transit';

const MODE_LABEL: Readonly<Record<TransitMode, string>> = {
  rail: '高铁',
  airport: '机场',
  city: '直通车',
  bus: '公交',
};

export interface TransitScheduleView {
  label: string;
  go: string;
  back: string;
}

export interface TransitRouteView {
  key: string;
  modeLabel: string;
  title: string;
  /** 票价 · 时长，没有则为空串 */
  facts: string;
  schedule: TransitScheduleView[];
  notes: readonly string[];
  booking: string;
  /** 「2025-26 雪季 · 北京旅游网」 */
  sourceText: string;
  sourceUrl: string;
  /** 不是当前雪季的信息（页面上把雪季标出来） */
  previousSeason: boolean;
}

/** 当前雪季：10 月起算新雪季，如 2026-11 → 2026-27。today 为北京时间（chinaToday） */
export function currentSeason(today: Date): string {
  const start = today.getMonth() + 1 >= 10 ? today.getFullYear() : today.getFullYear() - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** today 为北京时间（chinaToday） */
export function transitRows(routes: readonly TransitRoute[] | undefined, today: Date): TransitRouteView[] {
  const season = currentSeason(today);
  return (routes ?? []).map((route, i) => ({
    key: `${i}`,
    modeLabel: MODE_LABEL[route.mode],
    title: route.title,
    facts: [route.fare, route.duration].filter(Boolean).join(' · '),
    schedule: (route.schedule ?? []).map((s) => ({ label: s.label, go: s.go.join('  '), back: s.back.join('  ') })),
    notes: route.notes ?? [],
    booking: route.booking ?? '',
    sourceText: `${route.season} 雪季 · ${route.source.name}（${route.source.date}）`,
    sourceUrl: route.source.url,
    previousSeason: route.season !== season,
  }));
}
