import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LatLngTuple } from '../miniprogram/models/trails';
import { localFrame, Occupancy, placeAlongPath } from '../miniprogram/utils/curvedLabels';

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

describe('Occupancy', () => {
  it('rejects a name that would land on cells already taken', () => {
    const occ = new Occupancy(10);
    assert.ok(occ.tryClaim([{ x: 1, y: 1 }, { x: 15, y: 1 }]));
    assert.ok(!occ.tryClaim([{ x: 12, y: 5 }]));
    assert.ok(occ.tryClaim([{ x: 35, y: 1 }]));
  });
});
