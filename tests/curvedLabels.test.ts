import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LatLngTuple } from '../miniprogram/models/trails';
import { localFrame, mergeRuns, Occupancy, placeAlongPath } from '../miniprogram/utils/curvedLabels';

const origin: LatLngTuple = [40, 115];
const frame = localFrame(origin);
const at = (x: number, y: number): LatLngTuple => frame.toLatLng(x, y);

describe('placeAlongPath', () => {
  it('centres glyphs on a straight eastward line, unrotated', () => {
    const glyphs = placeAlongPath([at(0, 0), at(100, 0)], [10, 10, 10], 1, frame);
    assert.ok(glyphs);
    assert.deepEqual(glyphs.map((g) => Math.round(g.x)), [40, 50, 60]);
    assert.ok(glyphs.every((g) => g.rotate === 0));
  });
  it('reverses westward lines so text still reads left to right', () => {
    const glyphs = placeAlongPath([at(100, 0), at(0, 0)], [10, 10, 10], 1, frame);
    assert.ok(glyphs);
    assert.deepEqual(glyphs.map((g) => Math.round(g.x)), [40, 50, 60]);
    assert.ok(glyphs.every((g) => g.rotate === 0));
  });
  it('turns each glyph with the line around a bend', () => {
    // 先向东 60 米，再向东北 60 米
    const bend = [at(0, 0), at(60, 0), at(60 + 42.4, 42.4)];
    const glyphs = placeAlongPath(bend, [12, 12, 12, 12, 12], 1, frame);
    assert.ok(glyphs);
    assert.equal(glyphs[0].rotate, 0);
    assert.ok(Math.abs(glyphs[4].rotate + 45) < 1, `last glyph ${glyphs[4].rotate}`); // 顺时针为正，往东北上扬是 -45°
    for (let i = 1; i < glyphs.length; i += 1) assert.ok(glyphs[i].rotate <= glyphs[i - 1].rotate);
  });
  it('gives up when the line is too short or turns too sharply', () => {
    assert.equal(placeAlongPath([at(0, 0), at(30, 0)], [10, 10, 10], 1, frame), null);
    const hairpin = [at(0, 0), at(50, 0), at(0, 2)];
    assert.equal(placeAlongPath(hairpin, [10, 10, 10, 10], 1, frame), null);
  });
});

describe('map rotation', () => {
  it('keeps text reading left to right on screen when the map is turned upside down', () => {
    const east = [at(0, 0), at(100, 0)];
    const normal = placeAlongPath(east, [10, 10, 10], 1, frame);
    const flipped = placeAlongPath(east, [10, 10, 10], 1, frame, { mapRotateDeg: 180, markerRotatesWithMap: true });
    assert.ok(normal && flipped);
    // 地图转 180° 后，向东的线在屏幕上朝左：应从东端开始排
    assert.deepEqual(flipped.map((g) => Math.round(g.x)), [60, 50, 40]);
    // marker 角度相对地图：地图已转 180°，字要再转 180° 才在屏幕上是正的
    assert.ok(flipped.every((g) => Math.abs(Math.abs(g.rotate) - 180) < 0.2), `${flipped.map((g) => g.rotate)}`);
  });
  it('keeps glyphs along the line for small rotations (marker rotate is map-relative)', () => {
    const glyphs = placeAlongPath([at(0, 0), at(100, 0)], [10, 10, 10], 1, frame, { mapRotateDeg: 30, markerRotatesWithMap: true });
    assert.ok(glyphs);
    assert.ok(glyphs.every((g) => Math.abs(g.rotate) < 0.2), `${glyphs.map((g) => g.rotate)}`);
  });
});

describe('device markers (rotate is screen-relative)', () => {
  it('uses the screen angle directly when the map is upside down', () => {
    const glyphs = placeAlongPath([at(0, 0), at(100, 0)], [10, 10, 10], 1, frame, { mapRotateDeg: 180 });
    assert.ok(glyphs);
    // 地图转 180° 后向东的线在屏幕上是水平朝左的：反向排、字不旋转，读起来仍是正的
    assert.deepEqual(glyphs.map((g) => Math.round(g.x)), [60, 50, 40]);
    assert.ok(glyphs.every((g) => g.rotate === 0), `${glyphs.map((g) => g.rotate)}`);
  });
  it('tilts glyphs by the map rotation on screen', () => {
    const glyphs = placeAlongPath([at(0, 0), at(100, 0)], [10, 10, 10], 1, frame, { mapRotateDeg: 30 });
    assert.ok(glyphs);
    assert.ok(glyphs.every((g) => Math.abs(g.rotate - 30) < 0.2), `${glyphs.map((g) => g.rotate)}`);
  });
});

describe('Occupancy', () => {
  it('rejects a name that would land on cells already taken', () => {
    const occ = new Occupancy(10);
    assert.ok(occ.tryClaim([{ x: 1, y: 1 }, { x: 15, y: 1 }]));
    assert.ok(!occ.tryClaim([{ x: 12, y: 5 }]));
    assert.ok(occ.tryClaim([{ x: 35, y: 1 }]));
  });
});

describe('mergeRuns', () => {
  const g = (text: string, rotate: number, x: number) => ({ text, color: '#000', latitude: 40, longitude: 115 + x, rotate });
  it('merges a straight name into a single run anchored between the first and last glyph', () => {
    const runs = mergeRuns([g('雪', 10, 0), g('道', 12, 0.001), g('名', 11, 0.002)]);
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0].chars, ['雪', '道', '名']);
    assert.ok(Math.abs(runs[0].longitude - 115.001) < 1e-9);
    assert.equal(runs[0].rotate, 11);
  });
  it('splits where the line bends more than the threshold', () => {
    const runs = mergeRuns([g('A', 0, 0), g('B', 5, 1), g('C', 30, 2), g('D', 33, 3)]);
    assert.deepEqual(runs.map((r) => r.chars.join('')), ['AB', 'CD']);
  });
  it('averages angles correctly across the ±180° seam', () => {
    const runs = mergeRuns([g('A', 178, 0), g('B', -178, 1)]);
    assert.equal(runs.length, 1);
    assert.equal(Math.abs(runs[0].rotate), 180);
  });
});
