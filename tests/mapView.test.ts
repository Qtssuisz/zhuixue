import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { Resort } from '../miniprogram/models/types';
import { buildMapMarkers, buildRegionPolygons, buildResortMarker, estimateLabelWidth, markerIconPath, REGION_ID_BASE, regionAt, regionPoints, SNOW_LEGEND, windowSnow } from '../miniprogram/utils/mapView';
import { REGION_BOUNDS, REGION_BOUNDS_COARSE } from '../miniprogram/data/regionBounds';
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
    assert.ok(selected.height > plain.height, 'selected pin is larger');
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

  it('maps bins to the numbered pin icons', () => {
    assert.equal(markerIconPath('none'), '/assets/pin-0.png');
    assert.equal(markerIconPath('30+'), '/assets/pin-6.png');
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

  it('shows only region names (no dots) when zoomed out', () => {
    const markers = buildMapMarkers(live, opts);
    const regionsWithResorts = new Set(live.map((r) => r.region));
    assert.equal(markers.length, regionsWithResorts.size);
    assert.ok(markers.every((m) => m.id >= REGION_ID_BASE && m.iconPath === '/assets/blank.png' && m.width === 1));
    assert.ok(markers.some((m) => m.label?.content === '新疆'));
    // 带边界时：崇礼紧挨在京津冀北边，名字放到右侧错开
    const placed = buildMapMarkers(live, { ...opts, bounds: REGION_BOUNDS_COARSE });
    const x = (name: string) => placed.find((m) => m.label?.content === name)?.label?.anchorX ?? 0;
    assert.ok(x('崇礼') > 0);
    assert.ok(x('京津冀') < 0 && x('吉林') < 0);
  });

  it('fills regions by snow and frames only the focused one with fine bounds', () => {
    const base = { regions: REGIONS, window: '5d' as const, coarse: REGION_BOUNDS_COARSE, fine: REGION_BOUNDS };
    const all = buildRegionPolygons(live, { ...base, focusRegion: null });
    assert.ok(all.every((p) => p.strokeWidth === 0), 'no outlines in the national view');
    const xjFill = all.find((p) => p.fillColor.startsWith('#256ABF'));
    assert.ok(xjFill, '新疆 filled with its 10–20cm colour');
    const focused = buildRegionPolygons(live, { ...base, focusRegion: '新疆' });
    const framed = focused.filter((p) => p.strokeWidth > 0);
    assert.equal(framed.length, REGION_BOUNDS['新疆'].length);
    assert.ok(framed[0].points.length > REGION_BOUNDS_COARSE['新疆'][0].length / 2, 'fine bounds when focused');
  });

  it('finds the region under a tap, preferring 崇礼 inside 河北', () => {
    assert.equal(regionAt(43.88, 125.32, REGIONS, REGION_BOUNDS_COARSE), '吉林'); // 长春
    assert.equal(regionAt(40.96, 115.39, REGIONS, REGION_BOUNDS_COARSE), '崇礼'); // 万龙
    assert.equal(regionAt(38.04, 114.51, REGIONS, REGION_BOUNDS_COARSE), '京津冀'); // 石家庄
    assert.equal(regionAt(31.23, 121.47, REGIONS, REGION_BOUNDS_COARSE), null); // 上海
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
