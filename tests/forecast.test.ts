import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { markForecastUnavailable, mergeForecasts, parseForecastResponse } from '../miniprogram/utils/forecast';

const day = { date: '2027-01-01', snowfallCm: 8.3, tempMinC: -18, tempMaxC: -5, windKmh: 36 };
const past = [{ ...day, date: '2026-12-31', snowfallCm: 4 }];
const season = { startDate: '2026-10-01', totalCm: 41.5, complete: true };

describe('parseForecastResponse', () => {
  it('accepts a well-formed cloud function result', () => {
    const parsed = parseForecastResponse({
      provider: 'open-meteo', attribution: '天气数据：Open-Meteo',
      results: [{ id: 'a', ok: true, days: [day], past, season, last24hCm: 1.2, updatedAt: '2026-11-20T06:00:00.000Z' }, { id: 'b', ok: false, error: 'http 403' }],
    });
    assert.equal(parsed.results.length, 2);
  });
  it('rejects malformed results', () => {
    assert.throws(() => parseForecastResponse(null));
    assert.throws(() => parseForecastResponse({ provider: 'other', attribution: '', results: [] }));
    assert.throws(() => parseForecastResponse({
      provider: 'open-meteo', attribution: '', results: [{ id: 'a', ok: true, days: [{ ...day, snowfallCm: 'x' }], past, season, last24hCm: 1.2, updatedAt: '2026-11-20T06:00:00.000Z' }],
    }), /snowfallCm/);
    assert.throws(() => parseForecastResponse({
      provider: 'open-meteo', attribution: '', results: [{ id: 'a', ok: true, days: [day], past, season: { ...season, complete: 'yes' }, last24hCm: null, updatedAt: '2026-11-20T06:00:00.000Z' }],
    }), /season\.complete/);
  });
});

describe('mergeForecasts', () => {
  it('uses live data where available and marks the rest unavailable', () => {
    const [first, second] = buildMockResorts(new Date(2027, 0, 1));
    const merged = mergeForecasts([first, second], {
      provider: 'open-meteo', attribution: '天气数据：Open-Meteo',
      results: [{ id: first.id, ok: true, days: [day], past, season, last24hCm: 1.2, updatedAt: '2026-11-20T06:00:00.000Z' }, { id: second.id, ok: false, error: 'x' }],
    });
    assert.equal(merged[0].forecastSource, 'live');
    assert.deepEqual(merged[0].pastSnow, past);
    assert.deepEqual(merged[0].season, season);
    assert.equal(merged[0].last24hCm, 1.2);
    assert.deepEqual(merged[0].forecast, [day]);
    assert.equal(merged[0].forecastAttribution, '天气数据：Open-Meteo');
    assert.equal(merged[0].forecastUpdatedAt, '2026-11-20T06:00:00.000Z');
    assert.equal(merged[1].forecastUpdatedAt, null);
    assert.equal(merged[1].forecastSource, 'unavailable');
    assert.deepEqual(merged[1].forecast, []);
  });
  it('treats resorts missing from the response as unavailable', () => {
    const [first] = buildMockResorts(new Date(2027, 0, 1));
    const merged = mergeForecasts([first], { provider: 'open-meteo', attribution: '', results: [] });
    assert.equal(merged[0].forecastSource, 'unavailable');
  });
  it('markForecastUnavailable clears every forecast', () => {
    const merged = markForecastUnavailable(buildMockResorts(new Date(2027, 0, 1)));
    assert.ok(merged.every((r) => r.forecastSource === 'unavailable' && r.forecast.length === 0));
  });
});

describe('parseForecastResponse updatedAt', () => {
  it('rejects ok results without a valid updatedAt', () => {
    assert.throws(() => parseForecastResponse({
      provider: 'open-meteo', attribution: '', results: [{ id: 'a', ok: true, days: [day], past, season, last24hCm: null }],
    }), /updatedAt/);
  });
});

describe('isForecastStale', () => {
  it('flags forecasts older than 3 hours', async () => {
    const { isForecastStale } = await import('../miniprogram/utils/forecast');
    const now = new Date('2026-11-20T12:00:00Z');
    assert.equal(isForecastStale('2026-11-20T09:30:00Z', now), false);
    assert.equal(isForecastStale('2026-11-20T08:59:00Z', now), true);
  });
});

describe('createLiveRepository cache', () => {
  it('reuses one fetch within the TTL, refetches when fresh or expired', async () => {
    const { createLiveRepository, LIST_CACHE_TTL_MS } = await import('../miniprogram/services/resortRepository');
    let forecastCalls = 0;
    let now = new Date(2026, 10, 20, 12, 0);
    const forecastClient = { fetchForecasts: async () => { forecastCalls += 1; return { provider: 'open-meteo' as const, attribution: 'x', results: [] }; } };
    const conditionsClient = { list: async () => [], whoami: async () => ({ openid: 'o', isAdmin: false }), update: async () => { throw new Error('unused'); } };
    const repo = createLiveRepository(forecastClient, conditionsClient, () => now);
    await repo.listResorts();
    await repo.getResort('wanlong');
    assert.equal(forecastCalls, 1);
    await repo.listResorts(true);
    assert.equal(forecastCalls, 2);
    now = new Date(now.getTime() + LIST_CACHE_TTL_MS + 1);
    await repo.listResorts();
    assert.equal(forecastCalls, 3);
  });
});
