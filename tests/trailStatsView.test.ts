import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ResortTrails, TrailStats } from '../miniprogram/models/trails';
import { endpointMarkers, profileBars, trailStatsView } from '../miniprogram/utils/trailStatsView';

const stats: TrailStats = { lengthM: 1892, dropM: 569, maxDeg: 26, avgDeg: 17, topM: 1114, bottomM: 546, profile: [1114, 1000, 800, 546], reversed: false };

describe('trail stats view', () => {
  it('shows drop, steepest, average and length for pistes', () => {
    const view = trailStatsView(stats, 'piste');
    assert.deepEqual(view?.items.map((i) => `${i.label}${i.value}${i.unit}`), ['落差569m', '最陡26°', '平均17°', '长度1.9km']);
    assert.equal(view?.topText, '1114 m');
  });
  it('shows rise and length for lifts, metres under 1 km', () => {
    const view = trailStatsView({ ...stats, lengthM: 640 }, 'lift');
    assert.deepEqual(view?.items.map((i) => `${i.label}${i.value}${i.unit}`), ['上升569m', '长度640m']);
    assert.equal(trailStatsView(undefined, 'lift'), null);
  });
  it('scales the profile with a visible floor', () => {
    assert.deepEqual(profileBars([500, 600, 700]).map((b) => b.heightPct), [12, 56, 100]);
    assert.ok(profileBars([700, 700]).every((b) => b.heightPct === 12));
  });
});

describe('endpoint markers', () => {
  const trails: ResortTrails = {
    resortId: 'demo',
    pistes: [{ id: 1, name: 'x', difficulty: 'easy', area: false, points: [[40.0, 115], [40.002, 115]] }],
    lifts: [{ id: 9, name: 'L', kind: 'chair_lift', points: [[40.0, 115.01], [40.003, 115.01]] }],
  };
  it('puts ▶ at the top of a piste even if OSM drew it uphill', () => {
    const uphillDrawn = { ...stats, reversed: true }; // OSM 从下往上画的雪道
    const normal = endpointMarkers(trails, { kind: 'piste', id: 1 }, stats, 100);
    assert.equal(normal[0].latitude, 40.0);
    assert.equal(normal[0].iconPath, '/packageTrails/marker-start.png');
    const flipped = endpointMarkers(trails, { kind: 'piste', id: 1 }, uphillDrawn, 100);
    assert.equal(flipped[0].latitude, 40.002);
    assert.deepEqual(normal.map((m) => m.id), [100, 101]);
  });
  it('has no endpoints for nothing selected or areas', () => {
    assert.deepEqual(endpointMarkers(trails, null, stats, 0), []);
  });
});
