import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDailyUrl, chinaDateKey, parseDailyResponse, QWeatherParseError } from '../server/forecast/qweather';
import { dailyBody } from './fixtures/qweatherDaily';

const config = { apiHost: 'abc123.re.qweatherapi.com', apiKey: 'test-key', days: 7 };

describe('parseDailyResponse', () => {
  it('converts a doc-shaped response into DailyForecast', () => {
    assert.deepEqual(parseDailyResponse(dailyBody()), [
      // 6.25mm 雪 + 4mm 雨夹雪 × 0.5 = 8.25 → 8.3cm；风速取昼夜最大 10m/s = 36km/h
      { date: '2027-01-01', snowfallCm: 8.3, tempMinC: -18, tempMaxC: -5, windKmh: 36 },
    ]);
  });

  it('ignores rain', () => {
    const body = dailyBody();
    body.days[0].daytime.precipitation.type = 'rain';
    body.days[0].nighttime.precipitation.type = 'none';
    assert.equal(parseDailyResponse(body)[0].snowfallCm, 0);
  });

  it('rejects unexpected units instead of silently mis-converting', () => {
    const body = dailyBody();
    body.days[0].daytime.wind.speed.unit = 'km/h';
    assert.throws(() => parseDailyResponse(body), /daytime\.wind\.speed\.unit/);
  });

  it('rejects missing fields with a path', () => {
    const body = dailyBody() as { days: Record<string, unknown>[] };
    delete body.days[0].nighttime;
    assert.throws(() => parseDailyResponse(body), QWeatherParseError);
    assert.throws(() => parseDailyResponse({}), /\$\.days/);
  });
});

describe('chinaDateKey', () => {
  it('shifts UTC to UTC+8 across the date line', () => {
    assert.equal(chinaDateKey('2026-12-31T15:59Z'), '2026-12-31');
    assert.equal(chinaDateKey('2026-12-31T16:00Z'), '2027-01-01');
  });
});

describe('buildDailyUrl', () => {
  it('puts latitude first and rounds to 2 decimals', () => {
    assert.equal(
      buildDailyUrl(config, 40.95812, 115.39731),
      'https://abc123.re.qweatherapi.com/weather/v1/daily/40.96/115.40?days=7&lang=zh',
    );
  });
  it('rejects a host containing a path or scheme', () => {
    assert.throws(() => buildDailyUrl({ ...config, apiHost: 'https://evil.com/x' }, 1, 1));
  });
});

