import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { Resort } from '../miniprogram/models/types';
import { buildResortMarker, markerIconPath, regionPoints, SNOW_LEGEND } from '../miniprogram/utils/mapView';
import { markForecastUnavailable } from '../miniprogram/utils/forecast';

const resorts = buildMockResorts(new Date(2026, 10, 20));

function withSnow(resort: Resort, perDay: number): Resort {
  return { ...resort, forecast: resort.forecast.map((day) => ({ ...day, snowfallCm: perDay })) };
}

describe('buildResortMarker', () => {
  it('labels 5-day snowfall and picks the matching colour tier', () => {
    const base = resorts[0];
    const cases: [number, string, string][] = [
      [0, '0cm', 'none'],
      [0.4, '2cm', 'light'],
      [3, '15cm', 'good'],
      [6, '30cm', 'deep'],
    ];
    for (const [perDay, label, level] of cases) {
      const marker = buildResortMarker(withSnow(base, perDay), 7);
      assert.equal(marker.id, 7);
      assert.equal(marker.label.content, label);
      assert.equal(marker.iconPath, markerIconPath(level as 'none'));
    }
  });

  it('shows a dash instead of 0cm when the forecast is unavailable', () => {
    const [unavailable] = markForecastUnavailable([resorts[0]]);
    const marker = buildResortMarker(unavailable, 0);
    assert.equal(marker.label.content, '—');
    assert.equal(marker.iconPath, markerIconPath('none'));
  });
});

describe('regionPoints', () => {
  it('returns only resorts in the region', () => {
    const points = regionPoints(resorts, '吉林');
    const expected = resorts.filter((r) => r.region === '吉林').length;
    assert.equal(points.length, expected);
    assert.ok(expected > 0);
  });
  it('falls back to all resorts for null or empty regions', () => {
    assert.equal(regionPoints(resorts, null).length, resorts.length);
    const withoutXinjiang = resorts.filter((r) => r.region !== '新疆');
    assert.equal(regionPoints(withoutXinjiang, '新疆').length, withoutXinjiang.length);
  });
});

describe('SNOW_LEGEND', () => {
  it('lists all four tiers from deepest to none', () => {
    assert.deepEqual(SNOW_LEGEND.map((item) => item.level), ['deep', 'good', 'light', 'none']);
  });
});

describe('locationLabel', () => {
  it('collapses identical province and region', async () => {
    const { locationLabel } = await import('../miniprogram/utils/labels');
    assert.equal(locationLabel('新疆', '新疆'), '新疆');
    assert.equal(locationLabel('河北', '崇礼'), '河北 · 崇礼');
  });
});
