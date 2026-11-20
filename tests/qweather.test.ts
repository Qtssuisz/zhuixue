import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { handleForecast, HandlerDeps, validateRequest } from '../server/forecast/handler';
import { buildDailyUrl, chinaDateKey, FetchLike, parseDailyResponse, QWeatherParseError } from '../server/forecast/qweather';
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

describe('validateRequest', () => {
  it('accepts valid locations', () => {
    assert.equal(validateRequest({ locations: [{ id: 'a', latitude: 40, longitude: 115 }] }).locations.length, 1);
  });
  it('rejects bad payloads', () => {
    assert.throws(() => validateRequest(null));
    assert.throws(() => validateRequest({ locations: [] }));
    assert.throws(() => validateRequest({ locations: [{ id: 'a', latitude: 91, longitude: 0 }] }));
    assert.throws(() => validateRequest({ locations: [{ id: '', latitude: 0, longitude: 0 }] }));
    assert.throws(() => validateRequest({ locations: Array(31).fill({ id: 'a', latitude: 0, longitude: 0 }) }));
  });
});

function fakeFetch(responder: (url: string) => { status: number; body: unknown }) {
  const calls: { url: string; headers: Record<string, string> }[] = [];
  const impl: FetchLike = async (url, init) => {
    calls.push({ url, headers: init.headers });
    const { status, body } = responder(url);
    return { ok: status >= 200 && status < 300, status, json: async () => body, text: async () => JSON.stringify(body) };
  };
  return { impl, calls };
}

function deps(fetchImpl: FetchLike, now = 0): HandlerDeps {
  return { fetchImpl, config, now: () => now, cache: new Map() };
}

describe('handleForecast', () => {
  it('sends the API key header and isolates per-location failures', async () => {
    const { impl, calls } = fakeFetch((url) =>
      url.includes('/43.42/') ? { status: 403, body: { error: { status: 403, title: 'No Credit' } } } : { status: 200, body: dailyBody() },
    );
    const response = await handleForecast(
      { locations: [{ id: 'wanlong', latitude: 40.958, longitude: 115.397 }, { id: 'beidahu', latitude: 43.42, longitude: 126.615 }] },
      deps(impl),
    );
    assert.equal(calls[0].headers['X-QW-Api-Key'], 'test-key');
    assert.equal(response.results[0].ok, true);
    assert.equal(response.results[1].ok, false);
    assert.match((response.results[1] as { error: string }).error, /403/);
  });

  it('serves repeated coordinates from cache within TTL', async () => {
    const { impl, calls } = fakeFetch(() => ({ status: 200, body: dailyBody() }));
    const d = deps(impl);
    const event = { locations: [{ id: 'a', latitude: 40, longitude: 115 }] };
    await handleForecast(event, d);
    await handleForecast(event, d);
    assert.equal(calls.length, 1);
  });

  it('refetches after cache expiry', async () => {
    const { impl, calls } = fakeFetch(() => ({ status: 200, body: dailyBody() }));
    let now = 0;
    const d: HandlerDeps = { fetchImpl: impl, config, now: () => now, cache: new Map() };
    const event = { locations: [{ id: 'a', latitude: 40, longitude: 115 }] };
    await handleForecast(event, d);
    now = 31 * 60 * 1000;
    await handleForecast(event, d);
    assert.equal(calls.length, 2);
  });
});
