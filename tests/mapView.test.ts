import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { Resort } from '../miniprogram/models/types';
import { buildMapMarkers, buildResortMarker, estimateLabelWidth, markerIconPath, REGION_ID_BASE, regionPoints, SNOW_LEGEND, windowSnow } from '../miniprogram/utils/mapView';
import { REGIONS } from '../miniprogram/data/catalog';
import { markForecastUnavailable } from '../miniprogram/utils/forecast';

const resorts = buildMockResorts(new Date(2026, 10, 20));

function withSnow(resort: Resort, perDay: number): Resort {
  return { ...resort, forecast: resort.forecast.map((day) => ({ ...day, snowfallCm: perDay })) };
}

describe('buildResortMarker', () => {
  it('labels resorts with at least 1cm using short name, amount and matching tier dot', () => {
    const base = resorts[0];
    const cases: [number, string, string][] = [
      [0.4, `${base.shortName} 2.0cm`, '1-3'],
      [1.2, `${base.shortName} 6.0cm`, '5-10'],
      [3, `${base.shortName} 15cm`, '10-20'],
      [6, `${base.shortName} 30cm`, '30+'],
    ];
    for (const [perDay, label, level] of cases) {
      const marker = buildResortMarker(withSnow(base, perDay), 7);
      assert.equal(marker.id, 7);
      assert.equal(marker.label?.content, label);
      assert.equal(marker.iconPath, markerIconPath(level as '1-3'));
      assert.equal(marker.joinCluster, false);
      assert.equal(marker.label?.anchorX, -Math.round(estimateLabelWidth(label) / 2));
    }
  });

  it('shows only a dot for resorts under 1cm unless selected', () => {
    const quiet = withSnow(resorts[0], 0.1);
    assert.equal(buildResortMarker(quiet, 0).label, undefined);
    assert.equal(buildResortMarker(quiet, 0).iconPath, markerIconPath('none'));
    assert.equal(buildResortMarker(quiet, 0, true).label?.content, `${resorts[0].shortName} 0.5cm`);
  });

  it('fills the selected marker with the brand colour', () => {
    const plain = buildResortMarker(withSnow(resorts[0], 1), 0);
    const selected = buildResortMarker(withSnow(resorts[0], 1), 0, true);
    assert.equal(plain.label?.bgColor, '#FFFFFF');
    assert.equal(selected.label?.bgColor, '#1F5FD1');
    assert.equal(selected.label?.color, '#FFFFFF');
  });

  it('shows a dash instead of 0cm when the forecast is unavailable', () => {
    const [unavailable] = markForecastUnavailable([resorts[0]]);
    assert.equal(buildResortMarker(unavailable, 0).label, undefined);
    const marker = buildResortMarker(unavailable, 0, true);
    assert.equal(marker.label?.content, `${resorts[0].shortName} —`);
    assert.equal(marker.iconPath, markerIconPath('none'));
  });
});

describe('estimateLabelWidth', () => {
  it('counts CJK characters wider than digits', () => {
    assert.ok(estimateLabelWidth('禾木 6.7cm') > estimateLabelWidth('ab 6.7cm'));
    assert.equal(estimateLabelWidth(''), 10);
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
  it('lists all bins from deepest to none', () => {
    assert.deepEqual(SNOW_LEGEND.map((item) => item.id), ['30+', '20-30', '10-20', '5-10', '3-5', '1-3', 'none']);
  });

  it('maps bins to the numbered dot icons', () => {
    assert.equal(markerIconPath('none'), '/assets/marker-0.png');
    assert.equal(markerIconPath('30+'), '/assets/marker-6.png');
  });
});

describe('locationLabel', () => {
  it('collapses identical province and region', async () => {
    const { locationLabel } = await import('../miniprogram/utils/labels');
    assert.equal(locationLabel('新疆', '新疆'), '新疆');
    assert.equal(locationLabel('河北', '崇礼'), '河北 · 崇礼');
  });
});

describe('region layering', () => {
  const live = resorts.map((r, i) => ({ ...withSnow(r, r.region === '新疆' ? 2 : 0), forecastSource: 'live' as const, last24hCm: i === 0 ? 4 : 0 }));
  const opts = { scale: 4, focusRegion: null, selectedIndex: -1, window: '5d' as const, regions: REGIONS };

  it('shows one bubble per region with only its name when zoomed out', () => {
    const markers = buildMapMarkers(live, opts);
    const regionsWithResorts = new Set(live.map((r) => r.region));
    assert.equal(markers.length, regionsWithResorts.size);
    assert.ok(markers.every((m) => m.id >= REGION_ID_BASE));
    const xinjiang = markers.find((m) => m.label?.content === '新疆');
    assert.equal(xinjiang?.iconPath, markerIconPath('10-20')); // 5 天 × 2cm
    const quiet = markers.find((m) => m.label?.content === '吉林');
    assert.equal(quiet?.iconPath, markerIconPath('none'));
    // 黑龙江紧挨在吉林北边：名字放到圆点上方
    assert.ok((markers.find((m) => m.label?.content === '黑龙江')?.label?.anchorY ?? 0) < 0);
    assert.ok((quiet?.label?.anchorY ?? 0) > 0);
  });

  it('expands the focused region and everything once zoomed in', () => {
    const focused = buildMapMarkers(live, { ...opts, focusRegion: '新疆' });
    const xjCount = live.filter((r) => r.region === '新疆').length;
    assert.equal(focused.filter((m) => m.id < REGION_ID_BASE).length, xjCount);
    assert.equal(buildMapMarkers(live, { ...opts, scale: 8 }).length, live.length);
  });

  it('switches the time window', () => {
    assert.equal(windowSnow(live[0], '24h'), 4);
    const xj = live.find((r) => r.region === '新疆') as Resort;
    assert.equal(windowSnow(xj, '10d'), Math.min(10, xj.forecast.length) * 2);
    assert.equal(windowSnow(markForecastUnavailable([live[0]])[0], '5d'), null);
    const marker = buildResortMarker(live[0], 0, false, '24h');
    assert.equal(marker.label?.content, `${live[0].shortName} 4.0cm`);
  });
});
