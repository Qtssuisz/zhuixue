import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { markForecastUnavailable, mergeForecasts, parseForecastResponse } from '../miniprogram/utils/forecast';

const day = { date: '2027-01-01', snowfallCm: 8.3, tempMinC: -18, tempMaxC: -5, windKmh: 36 };

describe('parseForecastResponse', () => {
  it('accepts a well-formed cloud function result', () => {
    const parsed = parseForecastResponse({
      provider: 'qweather', attribution: '天气数据：和风天气',
      results: [{ id: 'a', ok: true, days: [day] }, { id: 'b', ok: false, error: 'http 403' }],
    });
    assert.equal(parsed.results.length, 2);
  });
  it('rejects malformed results', () => {
    assert.throws(() => parseForecastResponse(null));
    assert.throws(() => parseForecastResponse({ provider: 'other', attribution: '', results: [] }));
    assert.throws(() => parseForecastResponse({
      provider: 'qweather', attribution: '', results: [{ id: 'a', ok: true, days: [{ ...day, snowfallCm: 'x' }] }],
    }), /snowfallCm/);
  });
});

describe('mergeForecasts', () => {
  it('uses live data where available and marks the rest unavailable', () => {
    const [first, second] = buildMockResorts(new Date(2027, 0, 1));
    const merged = mergeForecasts([first, second], {
      provider: 'qweather', attribution: '天气数据：和风天气',
      results: [{ id: first.id, ok: true, days: [day] }, { id: second.id, ok: false, error: 'x' }],
    });
    assert.equal(merged[0].forecastSource, 'qweather');
    assert.deepEqual(merged[0].forecast, [day]);
    assert.equal(merged[0].forecastAttribution, '天气数据：和风天气');
    assert.equal(merged[1].forecastSource, 'unavailable');
    assert.deepEqual(merged[1].forecast, []);
  });
  it('treats resorts missing from the response as unavailable', () => {
    const [first] = buildMockResorts(new Date(2027, 0, 1));
    const merged = mergeForecasts([first], { provider: 'qweather', attribution: '', results: [] });
    assert.equal(merged[0].forecastSource, 'unavailable');
  });
  it('markForecastUnavailable clears every forecast', () => {
    const merged = markForecastUnavailable(buildMockResorts(new Date(2027, 0, 1)));
    assert.ok(merged.every((r) => r.forecastSource === 'unavailable' && r.forecast.length === 0));
  });
});
