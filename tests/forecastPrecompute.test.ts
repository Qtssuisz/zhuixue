import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CatalogLocation } from '../server/forecast/catalog';
import { HandlerDeps, InvalidRequestError, listForecasts, parseEvent, pickStale, refreshStale } from '../server/forecast/handler';
import { FetchLike } from '../server/forecast/qweather';
import { ForecastStore, fromDocument, StoredForecast } from '../server/forecast/store';
import { dailyBody } from './fixtures/qweatherDaily';

const MINUTE = 60 * 1000;
const NOW = new Date('2026-11-20T12:00:00Z');
const OPTIONS = { batchSize: 2, minIntervalMs: 50 * MINUTE };
const locations: CatalogLocation[] = [
  { id: 'a', lat: 40.9, lng: 115.4 },
  { id: 'b', lat: 43.4, lng: 126.6 },
  { id: 'c', lat: 47.2, lng: 90.0 },
];

function stored(id: string, minutesAgo: number, extra: Partial<StoredForecast> = {}): StoredForecast {
  const at = new Date(NOW.getTime() - minutesAgo * MINUTE).toISOString();
  return { resortId: id, days: [], lastSuccessAt: at, lastAttemptAt: at, lastError: null, ...extra };
}

function memoryStore(initial: StoredForecast[]) {
  const docs = new Map(initial.map((doc) => [doc.resortId, doc]));
  const store: ForecastStore = { all: async () => [...docs.values()], save: async (doc) => { docs.set(doc.resortId, doc); } };
  return { store, docs };
}

function fetcher(failFor: string[] = []) {
  const calls: string[] = [];
  const impl: FetchLike = async (url) => {
    calls.push(url);
    const fail = failFor.some((coord) => url.includes(coord));
    return { ok: !fail, status: fail ? 500 : 200, json: async () => dailyBody(), text: async () => 'boom' };
  };
  return { impl, calls };
}

function deps(store: ForecastStore, fetchImpl: FetchLike): HandlerDeps {
  return { store, locations, fetchImpl, config: { apiHost: 'h.re.qweatherapi.com', apiKey: 'k', days: 7 }, now: () => NOW, refresh: OPTIONS };
}

describe('pickStale', () => {
  it('prefers never-fetched, then oldest, and skips recently attempted', () => {
    const picked = pickStale(locations, [stored('a', 120), stored('b', 10)], NOW, { batchSize: 5, minIntervalMs: 50 * MINUTE });
    assert.deepEqual(picked.map((l) => l.id), ['c', 'a']);
  });
  it('respects the batch size', () => {
    assert.equal(pickStale(locations, [], NOW, OPTIONS).length, 2);
  });
});

describe('refreshStale', () => {
  it('stores fresh forecasts and records the attempt time', async () => {
    const { store, docs } = memoryStore([]);
    const { impl, calls } = fetcher();
    const summary = await refreshStale(deps(store, impl));
    assert.equal(calls.length, 2);
    assert.deepEqual(summary.succeeded, ['a', 'b']);
    assert.equal(docs.get('a')?.lastSuccessAt, NOW.toISOString());
    assert.equal(docs.get('a')?.days.length, 1);
  });

  it('keeps the previous forecast when a refresh fails', async () => {
    const previousDays = [{ date: '2026-11-19', snowfallCm: 5, tempMinC: -10, tempMaxC: -2, windKmh: 12 }];
    const { store, docs } = memoryStore([
      stored('a', 120, { days: previousDays }),
      stored('b', 5),
      stored('c', 5),
    ]);
    const { impl } = fetcher(['/40.90/']);
    const summary = await refreshStale(deps(store, impl));
    assert.deepEqual(summary.attempted, ['a']);
    assert.equal(summary.failed[0].id, 'a');
    const doc = docs.get('a');
    assert.deepEqual(doc?.days, previousDays);
    assert.equal(doc?.lastAttemptAt, NOW.toISOString());
    assert.notEqual(doc?.lastSuccessAt, NOW.toISOString());
    assert.match(doc?.lastError ?? '', /500/);
  });
});

describe('listForecasts', () => {
  it('returns ok results with updatedAt, and errors for never-successful resorts', async () => {
    const days = [{ date: '2026-11-20', snowfallCm: 1, tempMinC: -9, tempMaxC: -3, windKmh: 10 }];
    const { store } = memoryStore([
      stored('a', 30, { days }),
      { resortId: 'b', days: [], lastSuccessAt: null, lastAttemptAt: NOW.toISOString(), lastError: 'qweather http 403' },
    ]);
    const response = await listForecasts(store);
    assert.deepEqual(response.results[0], { id: 'a', ok: true, days, updatedAt: stored('a', 30).lastSuccessAt });
    assert.deepEqual(response.results[1], { id: 'b', ok: false, error: 'qweather http 403' });
  });
});

describe('parseEvent', () => {
  it('routes timer events and explicit actions', () => {
    assert.deepEqual(parseEvent({ Type: 'Timer', TriggerName: 'refresh-every-10-min' }), { kind: 'refresh' });
    assert.deepEqual(parseEvent({ action: 'refresh' }), { kind: 'refresh' });
    assert.deepEqual(parseEvent({ action: 'list' }), { kind: 'list' });
  });
  it('rejects anything else', () => {
    assert.throws(() => parseEvent({ action: 'drop' }), InvalidRequestError);
    assert.throws(() => parseEvent(null), InvalidRequestError);
  });
});

describe('store.fromDocument', () => {
  it('maps _id and validates fields', () => {
    const doc = fromDocument({ _id: 'a', days: [], lastSuccessAt: null, lastAttemptAt: NOW.toISOString(), lastError: 'x' });
    assert.equal(doc.resortId, 'a');
  });
  it('throws on corrupted documents', () => {
    assert.throws(() => fromDocument({ _id: 'a', days: [{ date: 1 }], lastSuccessAt: null, lastAttemptAt: 'x', lastError: null }), /days/);
    assert.throws(() => fromDocument({ _id: 'a', days: [], lastSuccessAt: null, lastError: null }), /lastAttemptAt/);
  });
});
