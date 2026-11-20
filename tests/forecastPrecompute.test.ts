import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { addDays, chinaDateKey, dateRange, seasonStartFor } from '../server/forecast/dates';
import { HandlerDeps, InvalidRequestError, last24h, listForecasts, parseEvent, refresh, seasonSnow, toResult } from '../server/forecast/handler';
import { buildArchiveUrl, buildForecastUrl, FetchLike, parseArchive, parseForecast, Site } from '../server/forecast/openMeteo';
import { ForecastStore, fromDocument, StoredForecast } from '../server/forecast/store';

const MINUTE = 60 * 1000;
/** UTC 小时 → 北京时间「YYYY-MM-DDTHH」 */
const chinaDay = (utcHour: string) => new Date(Date.parse(`${utcHour}:00:00Z`) + 8 * 3600 * 1000).toISOString().slice(0, 13);
/** 北京时间 2026-11-20 20:00 */
const NOW = new Date('2026-11-20T12:00:00Z');
const TODAY = '2026-11-20';
const OPTIONS = { minIntervalMs: 50 * MINUTE, retryAfterFailureMs: 10 * MINUTE, pastDays: 3, forecastDays: 4 };
const sites: Site[] = [
  { id: 'a', lat: 40.9, lng: 115.4, elevationM: 1800 },
  { id: 'b', lat: 43.4, lng: 126.6, elevationM: null },
];

/** Open-Meteo 风格的一个坐标的 daily 结果：从 start 起 n 天，每天降雪 snow(i) */
function omEntry(start: string, n: number, snow: (i: number) => number | null = () => 1) {
  const time = dateRange(start, addDays(start, n - 1));
  // 逐小时：北京时间 11-19 19:00 起 30 小时，每小时 0.5cm
  const hours = Array.from({ length: 30 }, (_, h) => new Date(Date.parse('2026-11-19T11:00:00Z') + h * 3600 * 1000).toISOString().slice(0, 13));
  return {
    hourly: { time: hours.map((t) => `${chinaDay(t)}:00`), snowfall: hours.map(() => 0.5) },
    daily: {
      time,
      snowfall_sum: time.map((_, i) => snow(i)),
      temperature_2m_min: time.map(() => -10.4),
      temperature_2m_max: time.map(() => -2.6),
      wind_speed_10m_max: time.map(() => 20.2),
    },
  };
}

function stored(id: string, minutesAgo: number, extra: Partial<StoredForecast> = {}): StoredForecast {
  const at = new Date(NOW.getTime() - minutesAgo * MINUTE).toISOString();
  return { resortId: id, days: [], hourly: [], history: {}, seasonStart: '2026-10-01', lastSuccessAt: at, lastAttemptAt: at, lastError: null, ...extra };
}

function memoryStore(initial: StoredForecast[]) {
  const docs = new Map(initial.map((doc) => [doc.resortId, doc]));
  const store: ForecastStore = { all: async () => [...docs.values()], save: async (doc) => { docs.set(doc.resortId, doc); } };
  return { store, docs };
}

function fetcher(respond: (url: string) => unknown, fail = false) {
  const calls: string[] = [];
  const impl: FetchLike = async (url) => {
    calls.push(url);
    return { ok: !fail, status: fail ? 500 : 200, json: async () => respond(url), text: async () => 'boom' };
  };
  return { impl, calls };
}

const deps = (store: ForecastStore, fetchImpl: FetchLike): HandlerDeps => ({ store, sites, fetchImpl, now: () => NOW, refresh: OPTIONS });

/** 预报接口：过去 3 天 + 今天起 4 天 */
const forecastBody = () => [omEntry(addDays(TODAY, -3), 7, (i) => i), omEntry(addDays(TODAY, -3), 7, () => 2)];

describe('dates', () => {
  it('uses the China calendar day and an October season start', () => {
    assert.equal(chinaDateKey(new Date('2026-11-20T16:30:00Z')), '2026-11-21');
    assert.equal(seasonStartFor('2026-11-20'), '2026-10-01');
    assert.equal(seasonStartFor('2027-02-01'), '2026-10-01');
    assert.equal(seasonStartFor('2027-08-01'), '2027-10-01');
    assert.deepEqual(dateRange('2026-12-30', '2027-01-02'), ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    assert.deepEqual(dateRange('2026-12-30', '2026-12-29'), []);
  });
});

describe('open-meteo client', () => {
  it('asks for every site in one request, with elevations', () => {
    const url = buildForecastUrl(sites, 10, 11);
    assert.match(url, /latitude=40\.9000%2C43\.4000/);
    assert.match(url, /elevation=1800%2Cnan/);
    assert.match(url, /past_days=10&forecast_days=11/);
    assert.match(url, /hourly=snowfall&past_hours=30&forecast_hours=1/);
    assert.match(buildArchiveUrl(sites, '2026-10-01', '2026-11-09'), /archive-api.*start_date=2026-10-01&end_date=2026-11-09/);
  });
  it('parses per-site daily series and stops at the first missing value', () => {
    const [a, b] = parseForecast([omEntry(TODAY, 3), omEntry(TODAY, 3, (i) => (i === 2 ? null : 0.26))], 2);
    assert.deepEqual(a.days[0], { date: TODAY, snowfallCm: 1, tempMinC: -10, tempMaxC: -3, windKmh: 20 });
    assert.equal(b.days.length, 2);
    assert.equal(b.days[0].snowfallCm, 0.3);
    assert.equal(a.hourly.length, 30);
    assert.deepEqual(a.hourly[0], { time: '2026-11-19T19:00', snowfallCm: 0.5 });
  });
  it('accepts a single-site object and rejects a count mismatch', () => {
    assert.equal(parseForecast(omEntry(TODAY, 2), 1)[0].days.length, 2);
    assert.throws(() => parseForecast([omEntry(TODAY, 2)], 2), /expected 2 locations/);
    assert.deepEqual(parseArchive(omEntry(TODAY, 2, (i) => (i ? null : 3)), 1), [{ [TODAY]: 3 }]);
  });
});

describe('refresh', () => {
  it('fetches every site at once and records past days into the season history', async () => {
    const { store, docs } = memoryStore([]);
    const { impl, calls } = fetcher(forecastBody);
    const summary = await refresh(deps(store, impl));
    assert.equal(summary.step, 'forecast');
    assert.equal(calls.length, 1);
    assert.deepEqual(summary.succeeded, ['a', 'b']);
    const a = docs.get('a');
    assert.equal(a?.days.length, 7);
    assert.equal(a?.hourly.length, 30);
    // 过去 3 天（降雪 0、1、2）进了历史，今天及以后没有
    assert.deepEqual(a?.history, { '2026-11-17': 0, '2026-11-18': 1, '2026-11-19': 2 });
  });

  it('keeps the previous data when the forecast request fails', async () => {
    const before = stored('a', 120, { days: [{ date: TODAY, snowfallCm: 5, tempMinC: -1, tempMaxC: 1, windKmh: 1 }] });
    const { store, docs } = memoryStore([before, stored('b', 120)]);
    const summary = await refresh(deps(store, fetcher(() => null, true).impl));
    assert.equal(summary.failed.length, 2);
    assert.equal(docs.get('a')?.days[0].snowfallCm, 5);
    assert.equal(docs.get('a')?.lastSuccessAt, before.lastSuccessAt);
    assert.match(docs.get('a')?.lastError ?? '', /http 500/);
  });

  it('backfills season gaps from the archive between forecast refreshes, without overwriting', async () => {
    const history = { '2026-10-01': 9 };
    const { store, docs } = memoryStore([stored('a', 10, { history }), stored('b', 10, { history: Object.fromEntries(dateRange('2026-10-01', '2026-11-16').map((d) => [d, 0])) })]);
    const { impl, calls } = fetcher(() => omEntry('2026-10-01', 47, () => 1));
    const summary = await refresh(deps(store, impl));
    assert.equal(summary.step, 'backfill');
    // 只有 a 有缺口；补到「预报接口覆盖的过去 3 天」之前一天（11-16）
    assert.match(calls[0], /latitude=40\.9000&/);
    assert.match(calls[0], /start_date=2026-10-02&end_date=2026-11-16/);
    assert.equal(docs.get('a')?.history['2026-10-01'], 9);
    assert.equal(docs.get('a')?.history['2026-11-16'], 1);
  });

  it('retries a failed forecast after the short retry delay', async () => {
    const full = Object.fromEntries(dateRange('2026-10-01', '2026-11-16').map((d) => [d, 0]));
    const { store } = memoryStore([stored('a', 15, { history: full, lastError: 'timeout' }), stored('b', 15, { history: full, lastError: 'timeout' })]);
    assert.equal((await refresh(deps(store, fetcher(forecastBody).impl))).step, 'forecast');
  });

  it('does nothing when everything is fresh and complete', async () => {
    const full = Object.fromEntries(dateRange('2026-10-01', '2026-11-16').map((d) => [d, 0]));
    const { store } = memoryStore([stored('a', 10, { history: full }), stored('b', 10, { history: full })]);
    const { impl, calls } = fetcher(() => null);
    assert.equal((await refresh(deps(store, impl))).step, 'idle');
    assert.equal(calls.length, 0);
  });

  it('starts a fresh history when a new season begins', async () => {
    const { store, docs } = memoryStore([stored('a', 120, { seasonStart: '2025-10-01', history: { '2026-03-01': 50 } }), stored('b', 120)]);
    await refresh(deps(store, fetcher(forecastBody).impl));
    assert.equal(docs.get('a')?.seasonStart, '2026-10-01');
    assert.equal(docs.get('a')?.history['2026-03-01'], undefined);
  });
});

describe('results', () => {
  const doc = stored('a', 5, {
    days: dateRange(addDays(TODAY, -4), addDays(TODAY, 2)).map((date) => ({ date, snowfallCm: 1, tempMinC: 0, tempMaxC: 0, windKmh: 0 })),
    history: { '2026-10-01': 10, '2026-11-19': 2.5 },
  });
  it('splits stored days around today and caps the past', () => {
    const result = toResult(doc, NOW, 3);
    assert.ok(result.ok);
    if (!result.ok) return;
    assert.deepEqual(result.days.map((d) => d.date), [TODAY, '2026-11-21', '2026-11-22']);
    assert.deepEqual(result.past.map((d) => d.date), ['2026-11-17', '2026-11-18', '2026-11-19']);
  });
  it('sums the last 24 hours up to now and refuses stale hourly data', () => {
    // 北京时间 11-19 19:00 起每小时 0.5cm；NOW = 11-20 20:00，窗口 (11-19 20:00, 11-20 20:00]，数据到 11-21 00:00
    const hourly = Array.from({ length: 30 }, (_, h) => ({ time: `${chinaDay(new Date(Date.parse('2026-11-19T11:00:00Z') + h * 3600 * 1000).toISOString().slice(0, 13))}:00`, snowfallCm: 0.5 }));
    assert.equal(last24h(hourly, NOW), 12);
    assert.equal(last24h(hourly.slice(0, 10), NOW), null);
    assert.equal(last24h([], NOW), null);
  });
  it('sums the season to yesterday and flags gaps', () => {
    assert.deepEqual(seasonSnow(doc, TODAY), { startDate: '2026-10-01', totalCm: 12.5, complete: false });
  });
  it('reports never-fetched resorts as errors', async () => {
    const { store } = memoryStore([doc, stored('b', 5, { lastSuccessAt: null, lastError: 'boom' })]);
    const response = await listForecasts(store, NOW, 3);
    assert.equal(response.provider, 'open-meteo');
    assert.deepEqual(response.results.map((r) => r.ok), [true, false]);
  });
});

describe('parseEvent', () => {
  it('routes timer events and explicit actions', () => {
    assert.deepEqual(parseEvent({ Type: 'Timer' }), { kind: 'refresh' });
    assert.deepEqual(parseEvent({ action: 'list' }), { kind: 'list' });
  });
  it('rejects anything else', () => {
    assert.throws(() => parseEvent({ action: 'drop' }), InvalidRequestError);
  });
});

describe('fromDocument', () => {
  it('reads legacy documents without history as an empty season', () => {
    const doc = fromDocument({ _id: 'a', days: [], lastSuccessAt: null, lastAttemptAt: NOW.toISOString(), lastError: null });
    assert.deepEqual([doc.history, doc.seasonStart], [{}, '']);
  });
  it('throws on corrupted documents', () => {
    assert.throws(() => fromDocument({ _id: 'a', days: [], history: { x: 1 }, lastSuccessAt: null, lastAttemptAt: 'x', lastError: null }), /history/);
  });
});
