import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TRAIL_INDEX } from '../miniprogram/data/trailIndex';
import { RESORT_CATALOG } from '../miniprogram/data/catalog';
import { ResortTrails } from '../miniprogram/models/trails';
import { TRAILS } from '../miniprogram/packageTrails/data/trails';
import {
  boundsPoints, buildOverlays, describeFeature, distanceToLineM, featurePoints, groupOf, highlightSlots, legendFor, LIFT_COLOR, lineLengthM, matchesFilter,
  metersPerPixel, pickFeature, tapToleranceM,
} from '../miniprogram/utils/trailMap';

// 约 111 米 / 0.001 纬度：一条南北向 222 米的初级道、一条东西向的高级道、一条缆车、一个中级雪道面
const trails: ResortTrails = {
  resortId: 'demo',
  pistes: [
    { id: 1, name: '初级道', difficulty: 'easy', area: false, points: [[40.000, 115.000], [40.002, 115.000]] },
    { id: 2, name: '', difficulty: 'expert', area: false, points: [[40.001, 115.001], [40.001, 115.004]] },
    { id: 3, name: '中级面', difficulty: 'intermediate', area: true, points: [[40.010, 115.010], [40.011, 115.010], [40.011, 115.011], [40.010, 115.010]] },
  ],
  lifts: [{ id: 9, name: 'A 索', kind: 'chair_lift', points: [[40.000, 115.010], [40.003, 115.010]] }],
};

describe('difficulty groups', () => {
  it('maps OSM values to five groups', () => {
    assert.deepEqual(['novice', 'easy', 'intermediate', 'advanced', 'expert', 'extreme', 'freeride', 'unknown', 'weird'].map(groupOf),
      ['easy', 'easy', 'intermediate', 'advanced', 'advanced', 'advanced', 'freeride', 'unknown', 'unknown']);
  });
  it('filters by group, with 其他 covering freeride and unknown', () => {
    assert.equal(matchesFilter(trails.pistes[0], 'easy'), true);
    assert.equal(matchesFilter(trails.pistes[1], 'advanced'), true);
    assert.equal(matchesFilter(trails.pistes[1], 'easy'), false);
    assert.equal(matchesFilter({ ...trails.pistes[0], difficulty: 'freeride' }, 'other'), true);
  });
});

describe('buildOverlays', () => {
  it('draws lines, area polygons and lifts, honouring the filter, plus one highlight slot each', () => {
    const all = buildOverlays(trails, 'all');
    assert.equal(all.polylines.length, 4); // 缆车 + 2 条线 + 高亮槽
    assert.equal(all.polygons.length, 2); // 雪道面 + 高亮槽
    assert.equal(all.polygons[0].fillColor, '#1F5FD133');
    const easy = buildOverlays(trails, 'easy');
    // 其他难度不隐藏，只变淡：高级道（淡）+ 缆车 + 初级道 + 槽；雪道面（淡）+ 槽
    assert.equal(easy.polylines.length, 4);
    assert.ok(easy.polylines[0].color.endsWith('40'), easy.polylines[0].color);
    assert.equal(easy.polylines[2].color, '#16A34A'); // 初级道正常颜色
    assert.equal(easy.polygons.length, 2);
    assert.equal(easy.polygons[0].fillColor.slice(-2), '14');
  });
  it('keeps the highlight slots invisible until something is selected', () => {
    const { polylines, polygons } = buildOverlays(trails, 'all');
    assert.equal(polylines.at(-1)?.color, '#00000000');
    assert.equal(polygons.at(-1)?.fillColor, '#00000000');
    assert.ok((polylines.at(-1)?.points.length ?? 0) >= 2 && (polygons.at(-1)?.points.length ?? 0) >= 3);
  });
});

describe('highlightSlots', () => {
  it('thickens a selected piste line, without a white border', () => {
    const { line, polygon } = highlightSlots(trails, { kind: 'piste', id: 1 });
    assert.equal(line.color, '#16A34A');
    assert.equal(line.width, 10);
    assert.equal(line.borderWidth, 0);
    assert.equal(polygon.fillColor, '#00000000');
  });
  it('uses the polygon slot for areas and the line slot for lifts', () => {
    assert.equal(highlightSlots(trails, { kind: 'piste', id: 3 }).polygon.strokeWidth, 3);
    assert.equal(highlightSlots(trails, { kind: 'piste', id: 3 }).line.color, '#00000000');
    assert.equal(highlightSlots(trails, { kind: 'lift', id: 9 }).line.color, LIFT_COLOR);
    assert.equal(highlightSlots(trails, { kind: 'lift', id: 404 }).line.color, '#00000000');
  });
});

describe('pickFeature', () => {
  it('picks the nearest feature within tolerance', () => {
    assert.deepEqual(pickFeature(trails, 'all', [40.001, 115.0002]), { kind: 'piste', id: 1 }); // 距初级道约 17 米
    assert.deepEqual(pickFeature(trails, 'all', [40.0015, 115.0101]), { kind: 'lift', id: 9 });
  });
  it('returns null when nothing is close and ignores filtered-out pistes', () => {
    assert.equal(pickFeature(trails, 'all', [40.05, 115.05]), null);
    assert.equal(pickFeature(trails, 'advanced', [40.001, 115.0002]), null);
  });
  it('measures distance to a line in metres', () => {
    const d = distanceToLineM([40.001, 115.001], trails.pistes[0].points);
    assert.ok(d > 80 && d < 90, `got ${d}`); // 0.001 经度 ≈ 85 米（纬度 40°）
  });
});

describe('finger-sized tap tolerance', () => {
  it('converts map scale to metres per pixel (Web Mercator)', () => {
    assert.ok(Math.abs(metersPerPixel(14, 0) - 9.55) < 0.05);
    assert.ok(Math.abs(metersPerPixel(15, 40) - metersPerPixel(14, 40) / 2) < 1e-9);
  });
  it('scales tolerance with zoom so a fingertip always counts, with a 40m floor', () => {
    assert.ok(tapToleranceM(14, 41) > 150, `zoomed-out tolerance ${tapToleranceM(14, 41)}`);
    assert.equal(tapToleranceM(20, 41), 40);
    // 缩放 14 时手指偏出约 120 米也能点中初级道
    assert.deepEqual(pickFeature(trails, 'all', [40.001, 114.9986], tapToleranceM(14, 40)), { kind: 'piste', id: 1 });
  });
  it('selects a piste area when tapping inside it', () => {
    assert.deepEqual(pickFeature(trails, 'all', [40.0107, 115.0103], 1), { kind: 'piste', id: 3 });
  });
});

describe('featurePoints', () => {
  it('returns the selected feature geometry for focusing the camera', () => {
    assert.equal(featurePoints(trails, { kind: 'piste', id: 1 }).length, 2);
    assert.deepEqual(featurePoints(trails, { kind: 'lift', id: 9 })[0], { latitude: 40, longitude: 115.01 });
    assert.deepEqual(featurePoints(trails, null), []);
  });
});

describe('satellite outline', () => {
  it('outlines every line in white on satellite imagery only', () => {
    const base = (satellite: boolean) => buildOverlays(trails, 'all', satellite).polylines.slice(0, -1);
    assert.ok(base(false).every((l) => l.borderWidth === 0));
    assert.ok(base(true).every((l) => l.borderWidth === 1 && l.borderColor === '#FFFFFF'));
  });
});

describe('lift style', () => {
  it('draws lifts as wine-red dashed lines and lists them that way in the legend', () => {
    const lift = buildOverlays(trails, 'all').polylines[0];
    assert.equal(lift.color, LIFT_COLOR);
    assert.equal(lift.dottedLine, true);
    assert.equal(LIFT_COLOR, '#8E1B3A');
    assert.deepEqual(legendFor(trails).at(-1), { label: '缆车', color: '#8E1B3A', dotted: true });
  });
});

describe('describeFeature', () => {
  it('describes pistes, unnamed pistes, areas and lifts', () => {
    assert.deepEqual(describeFeature(trails, { kind: 'piste', id: 1 }), { title: '初级道', subtitle: '初级 · 约 220 米', color: '#16A34A', endpoints: true });
    assert.equal(describeFeature(trails, { kind: 'piste', id: 2 })?.title, '未命名雪道');
    assert.equal(describeFeature(trails, { kind: 'piste', id: 3 })?.subtitle, '中级 · 雪道面');
    assert.equal(describeFeature(trails, { kind: 'lift', id: 9 })?.subtitle, '吊椅 · 约 330 米');
    assert.equal(describeFeature(trails, null), null);
    assert.equal(describeFeature(trails, { kind: 'piste', id: 404 }), null);
  });
  it('measures polyline length', () => {
    assert.ok(Math.abs(lineLengthM(trails.pistes[0].points) - 222) < 2);
  });
});

describe('legend and bounds', () => {
  it('lists only difficulties present, plus lifts', () => {
    assert.deepEqual(legendFor(trails).map((l) => l.label), ['初级', '中级', '高级', '缆车']);
    assert.equal(boundsPoints(trails).length, 8);
  });
  it('frames only the main cluster when a few lines sit kilometres away', async () => {
    const { fitCenter, mainClusterFeatures } = await import('../miniprogram/utils/trailMap');
    const far = { ...trails.lifts[0], id: 99, name: '观光索道', points: [[40.05, 115.05], [40.06, 115.06]] as [number, number][] };
    const withOutlier = { ...trails, lifts: [...trails.lifts, far] };
    const main = mainClusterFeatures(withOutlier);
    assert.equal(main.length, trails.pistes.length + trails.lifts.length);
    assert.ok(!main.includes(far));
    assert.ok(boundsPoints(withOutlier).every((p) => p.latitude < 40.04));
    const c = fitCenter(withOutlier);
    assert.ok(c.latitude < 40.01 && c.longitude < 115.01, JSON.stringify(c));
  });
  it('keeps every line in frame when there is no dominant cluster', async () => {
    const { mainClusterFeatures } = await import('../miniprogram/utils/trailMap');
    const spread = [0, 0.05, 0.1].map((d, i) => ({ ...trails.lifts[0], id: 50 + i, points: [[40 + d, 115], [40 + d, 115.001]] as [number, number][] }));
    assert.equal(mainClusterFeatures({ ...trails, pistes: [], lifts: spread }).length, 3);
  });
  it('drops the far-off lines at real resorts with outliers', async () => {
    const { mainClusterFeatures } = await import('../miniprogram/utils/trailMap');
    const all = (id: string) => TRAILS[id].pistes.length + TRAILS[id].lifts.length;
    assert.equal(mainClusterFeatures(TRAILS.thaiwoo).length, all('thaiwoo') - 5);
    assert.equal(mainClusterFeatures(TRAILS.genting).length, all('genting') - 3);
    assert.equal(mainClusterFeatures(TRAILS.beidahu).length, all('beidahu'));
  });
});

describe('exported trail data', () => {
  it('index and data agree and only reference catalog resorts', () => {
    const ids = Object.keys(TRAILS).sort();
    assert.deepEqual(ids, Object.keys(TRAIL_INDEX).sort());
    for (const id of ids) {
      assert.ok(RESORT_CATALOG.some((r) => r.id === id), `${id} not in catalog`);
      assert.equal(TRAILS[id].pistes.length, TRAIL_INDEX[id].pistes);
      assert.equal(TRAILS[id].lifts.length, TRAIL_INDEX[id].lifts);
    }
  });
  it('has valid geometry near each resort', () => {
    for (const [id, data] of Object.entries(TRAILS)) {
      const resort = RESORT_CATALOG.find((r) => r.id === id);
      if (!resort) throw new Error(id);
      for (const feature of [...data.pistes, ...data.lifts]) {
        assert.ok(feature.points.length >= 2, `${id}/${feature.id} too few points`);
        const [lat, lng] = feature.points[0];
        // 导出半径 5km，加上 GCJ 偏移，取 8km 宽松上限
        assert.ok(Math.hypot((lat - resort.lat) * 111, (lng - resort.lng) * 85) < 8, `${id}/${feature.id} far from resort`);
      }
    }
  });
});

describe('terrain overlays', () => {
  it('points every entry at both cloud images and covers all of that resort’s trails', async () => {
    const { TERRAIN } = await import('../miniprogram/packageTrails/data/terrain');
    const { terrainBounds } = await import('../miniprogram/utils/trailMap');
    assert.ok(Object.keys(TERRAIN).length > 0);
    for (const [id, terrain] of Object.entries(TERRAIN)) {
      assert.match(terrain.src, new RegExp(`^cloud://.+/terrain/${id}\\.png$`));
      assert.match(terrain.srcSatellite, new RegExp(`^cloud://.+/terrain/${id}-sat\\.png$`));
      const box = terrainBounds(terrain);
      for (const p of boundsPoints(TRAILS[id])) {
        assert.ok(p.latitude > box.southwest.latitude && p.latitude < box.northeast.latitude
          && p.longitude > box.southwest.longitude && p.longitude < box.northeast.longitude, `${id}: trail outside terrain`);
      }
    }
  });
});

describe('trail labels', () => {
  it('lists named, visible pistes and lifts, longest first, coloured like the line', async () => {
    const { labelSources } = await import('../miniprogram/utils/trailMap');
    const sources = labelSources(trails, 'all');
    assert.deepEqual(sources.map((l) => l.text), ['中级面', 'A 索', '初级道']); // 无名高级道不标；按长度（雪道面按周长）
    assert.equal(sources[2].color, '#16A34A');
    assert.equal(sources[1].color, LIFT_COLOR);
    assert.equal(sources[0].path, null); // 雪道面水平标注
    assert.deepEqual(labelSources(trails, 'advanced').map((l) => l.text), ['A 索']);
  });
  it('darkens the pale unknown grey for legibility', async () => {
    const { labelColor, GROUP_STYLE: styles } = await import('../miniprogram/utils/trailMap');
    assert.equal(labelColor(styles.unknown.color), '#5B6678');
    assert.equal(labelColor('#1F5FD1'), '#1F5FD1');
  });
  it('lays out one marker per character along lines, skipping names that do not fit', async () => {
    const { labelSources, layoutLabels } = await import('../miniprogram/utils/trailMap');
    const advance = (text: string) => Array.from(text).length * 11;
    const near = layoutLabels(labelSources(trails, 'all'), 18, advance); // 约 0.45 米/px
    assert.deepEqual(near.map((l) => l.glyphs.map((g) => g.text).join('')), ['中级面', 'A 索', '初级道']);
    assert.equal(near[2].glyphs.length, 3);
    assert.equal(near[0].glyphs.length, 1); // 雪道面整名一个
    const far = layoutLabels(labelSources(trails, 'all'), 13, advance); // 约 14 米/px：初级道 222 米放不下 3 个字
    assert.ok(!far.some((l) => l.glyphs.map((g) => g.text).join('') === '初级道'));
  });
});

describe('smooth selection helpers', () => {
  it('knows which highlight slot a selection uses', async () => {
    const { slotOf } = await import('../miniprogram/utils/trailMap');
    assert.equal(slotOf(trails, null), null);
    assert.equal(slotOf(trails, { kind: 'piste', id: 1 }), 'line');
    assert.equal(slotOf(trails, { kind: 'piste', id: 3 }), 'polygon');
    assert.equal(slotOf(trails, { kind: 'lift', id: 9 }), 'line');
  });
  it('compares selections by value', async () => {
    const { sameSelection } = await import('../miniprogram/utils/trailMap');
    assert.ok(sameSelection(null, null));
    assert.ok(sameSelection({ kind: 'lift', id: 9 }, { kind: 'lift', id: 9 }));
    assert.ok(!sameSelection({ kind: 'lift', id: 9 }, { kind: 'piste', id: 9 }));
    assert.ok(!sameSelection(null, { kind: 'lift', id: 9 }));
  });
  it('leaves the camera alone when the feature is already well inside the view', async () => {
    const { isComfortablyVisible } = await import('../miniprogram/utils/trailMap');
    const region = { southwest: { latitude: 40, longitude: 115 }, northeast: { latitude: 41, longitude: 116 } };
    assert.ok(isComfortablyVisible([{ latitude: 40.5, longitude: 115.5 }], region));
    assert.ok(!isComfortablyVisible([{ latitude: 40.1, longitude: 115.5 }], region)); // 被底部信息卡挡住
    assert.ok(!isComfortablyVisible([{ latitude: 40.5, longitude: 115.99 }], region)); // 贴边
    assert.ok(!isComfortablyVisible([{ latitude: 42, longitude: 115.5 }], region));
  });
});

describe('zoom-dependent line style', () => {
  it('gets thinner and fainter as you zoom out, never below scale 13 styling', async () => {
    const { lineStyleFor } = await import('../miniprogram/utils/trailMap');
    const near = lineStyleFor(16.4); const mid = lineStyleFor(14.2); const far = lineStyleFor(11);
    assert.equal(near.bucket, 16); assert.equal(far.bucket, 13);
    const close = lineStyleFor(19.5);
    assert.equal(close.bucket, 18);
    assert.ok(close.piste > lineStyleFor(17).piste && lineStyleFor(17).piste > near.piste); // 放大继续变粗
    assert.ok(far.piste < mid.piste && mid.piste < near.piste);
    assert.equal(near.alpha, '');
    assert.equal(buildOverlays(trails, 'all', false, far).polylines[1].color, '#16A34ABF');
    assert.equal(buildOverlays(trails, 'all', false, far).polylines[1].width, far.piste);
  });
  it('keeps lines opaque on satellite imagery', async () => {
    const { lineStyleFor } = await import('../miniprogram/utils/trailMap');
    assert.equal(buildOverlays(trails, 'all', true, lineStyleFor(13)).polylines[1].color, '#16A34A');
  });
});

describe('letter spacing', () => {
  it('spaces glyph centres by the character width plus tracking', async () => {
    const { labelSources, layoutLabels, LETTER_SPACING_PX, metersPerPixel } = await import('../miniprogram/utils/trailMap');
    const laid = layoutLabels(labelSources(trails, 'easy'), 18, () => 11).find((l) => l.glyphs.length === 3);
    assert.ok(laid);
    const gapM = Math.abs(laid.glyphs[1].latitude - laid.glyphs[0].latitude) * 111_320; // 初级道南北向
    const expected = (11 + LETTER_SPACING_PX) * metersPerPixel(18, 40);
    assert.ok(Math.abs(gapM - expected) < 0.05, `gap ${gapM} vs ${expected}`);
  });
});

describe('lift stations', () => {
  it('puts a station at both ends of every lift, tagged with the lift id', async () => {
    const { liftStations } = await import('../miniprogram/utils/trailMap');
    const stations = liftStations(trails);
    assert.equal(stations.length, 2);
    assert.deepEqual([stations[0].latitude, stations[1].latitude], [40.0, 40.003]);
    assert.equal(stations[0].liftId, trails.lifts[0].id);
    assert.deepEqual(liftStations({ ...trails, lifts: [] }), []);
  });
  it('sizes station dots to the lift line width plus 3px at the current zoom', async () => {
    const { liftStationCircles, lineStyleFor, metersPerPixel } = await import('../miniprogram/utils/trailMap');
    for (const scale of [13.4, 15.7, 17.2]) {
      const [c] = liftStationCircles(trails, scale);
      const diameterPx = (c.radius * 2) / metersPerPixel(scale, 40);
      assert.ok(Math.abs(diameterPx - (lineStyleFor(scale).lift + 3)) < 1e-6, `${scale}: ${diameterPx}`);
      assert.equal(c.strokeWidth, 0);
    }
    assert.ok(liftStationCircles(trails, 16, true).every((c) => c.color.endsWith('40')));
  });
});

describe('focus mode', () => {
  it('dims every other line when something is selected, keeping the highlight slot full colour', async () => {
    const { highlightSlots } = await import('../miniprogram/utils/trailMap');
    const focused = buildOverlays(trails, 'all', false, undefined, true);
    const base = focused.polylines.slice(0, -1);
    assert.ok(base.every((l) => l.color.endsWith('40')), base.map((l) => l.color).join(','));
    assert.equal(highlightSlots(trails, { kind: 'piste', id: 1 }).line.color, '#16A34A');
    assert.ok(buildOverlays(trails, 'all', true, undefined, true).polylines.slice(0, -1).every((l) => l.color.endsWith('59')));
    assert.ok(buildOverlays(trails, 'all').polylines.slice(0, -1).every((l) => !l.color.endsWith('40')));
  });
});
