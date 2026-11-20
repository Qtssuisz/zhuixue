import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TERRAIN_RESORT_IDS, terrainFileIds } from '../miniprogram/data/terrainFiles';
import { TERRAIN } from '../miniprogram/packageTrails/data/terrain';
import { ForecastResponse } from '../miniprogram/models/forecast';
import { KeyValueStore, withOfflineCache } from '../miniprogram/services/forecastClient';
import { localFileName, needsRefresh, REFRESH_AFTER_MS } from '../miniprogram/services/offlineTerrain';
import { reviveCachedForecast } from '../miniprogram/utils/forecast';

const day = (date: string, cm = 1) => ({ date, snowfallCm: cm, tempMinC: -5, tempMaxC: 0, windKmh: 10 });
const response = (): ForecastResponse => ({
  provider: 'open-meteo', attribution: 'x',
  results: [{
    id: 'a', ok: true, past: [day('2026-11-19'), day('2026-11-20')], days: [day('2026-11-21'), day('2026-11-22'), day('2026-11-23')],
    season: { startDate: '2026-10-01', totalCm: 10, complete: true }, last24hCm: 1.5, updatedAt: '2026-11-21T00:00:00.000Z',
  }],
});

describe('terrain file list in the main package', () => {
  it('matches the subpackage terrain data exactly', () => {
    assert.deepEqual([...TERRAIN_RESORT_IDS].sort(), Object.keys(TERRAIN).sort());
    for (const id of TERRAIN_RESORT_IDS) {
      assert.deepEqual(terrainFileIds(id), { map: TERRAIN[id].src, satellite: TERRAIN[id].srcSatellite });
    }
  });
  it('names local files after the cloud file and refreshes monthly', () => {
    assert.equal(localFileName(terrainFileIds('yabuli-xinti').satellite), 'yabuli-xinti-sat.png');
    assert.throws(() => localFileName('cloud://x/terrain/a b.png'));
    assert.equal(needsRefresh(undefined, 0), true);
    assert.equal(needsRefresh(0, REFRESH_AFTER_MS - 1), false);
    assert.equal(needsRefresh(0, REFRESH_AFTER_MS + 1), true);
  });
});

describe('offline forecast cache', () => {
  it('re-splits cached days around today and drops an old last-24h figure', () => {
    const revived = reviveCachedForecast(response(), 0, 3 * 60 * 60 * 1000, '2026-11-22');
    const r = revived.results[0];
    assert.ok(r.ok);
    if (!r.ok) return;
    assert.deepEqual(r.past.map((d) => d.date), ['2026-11-19', '2026-11-20', '2026-11-21']);
    assert.deepEqual(r.days.map((d) => d.date), ['2026-11-22', '2026-11-23']);
    assert.equal(r.last24hCm, null);
    const fresh = reviveCachedForecast(response(), 0, 60 * 1000, '2026-11-21').results[0];
    assert.ok(fresh.ok && fresh.last24hCm === 1.5);
  });

  it('saves every success and falls back to the copy when the network fails', async () => {
    const memory = new Map<string, unknown>();
    const store: KeyValueStore = { get: (k) => memory.get(k), set: (k, v) => { memory.set(k, v); } };
    let online = true;
    const inner = { fetchForecasts: async () => { if (!online) throw new Error('offline'); return response(); } };
    const client = withOfflineCache(inner, store, () => new Date('2026-11-21T01:00:00Z'));
    await client.fetchForecasts();
    online = false;
    const offline = await client.fetchForecasts();
    assert.equal(offline.results.length, 1);
    await assert.rejects(withOfflineCache(inner, { get: () => undefined, set: () => undefined }).fetchForecasts(), /offline/);
  });
});
