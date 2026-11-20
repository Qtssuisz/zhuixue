import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseUpdate } from '../server/conditions/validate';
import { moveItem, newFacilityId, validateNames } from '../miniprogram/utils/facilities';

describe('newFacilityId', () => {
  it('produces ids the server accepts', () => {
    const id = newFacilityId('wanlong', 'lifts', new Set(), Date.UTC(2026, 10, 20), () => 0.5);
    assert.match(id, /^wanlong-lift-[a-z0-9]+$/);
    const update = parseUpdate({
      resortId: 'wanlong', snowDepthCm: 1, snowfall24hCm: 0, baseUpdatedAt: null,
      lifts: [{ id, name: '新缆车', status: 'closed' }], trails: [],
    });
    assert.equal(update.lifts[0].id, id);
  });

  it('retries on collision and fails loudly when it cannot avoid one', () => {
    const now = 1_000_000;
    let n = 0;
    const randoms = [0.1, 0.1, 0.9];
    const first = newFacilityId('r', 'trails', new Set(), now, () => randoms[n++]);
    n = 0;
    const second = newFacilityId('r', 'trails', new Set([first]), now, () => randoms[n++]);
    assert.notEqual(first, second);
    assert.throws(() => newFacilityId('r', 'trails', new Set([first]), now, () => 0.1), /unique/);
  });
});

describe('moveItem', () => {
  it('swaps neighbours without mutating the input', () => {
    const input = ['a', 'b', 'c'];
    assert.deepEqual(moveItem(input, 1, -1), ['b', 'a', 'c']);
    assert.deepEqual(moveItem(input, 1, 1), ['a', 'c', 'b']);
    assert.deepEqual(input, ['a', 'b', 'c']);
  });
  it('is a no-op at the edges', () => {
    assert.deepEqual(moveItem(['a', 'b'], 0, -1), ['a', 'b']);
    assert.deepEqual(moveItem(['a', 'b'], 1, 1), ['a', 'b']);
    assert.deepEqual(moveItem([], 0, 1), []);
  });
});

describe('validateNames', () => {
  it('accepts unique non-empty names', () => {
    assert.equal(validateNames('缆车', ['龙脊快线', '银龙快线']), null);
    assert.equal(validateNames('缆车', []), null);
  });
  it('reports empty, duplicate (after trim) and too-long names', () => {
    assert.match(validateNames('缆车', ['a', '  ']) ?? '', /第 2 条缆车名称为空/);
    assert.match(validateNames('雪道', ['龙脊', ' 龙脊 ']) ?? '', /重复/);
    assert.match(validateNames('雪道', ['x'.repeat(41)]) ?? '', /超过 40 字/);
    assert.match(validateNames('雪道', Array.from({ length: 101 }, (_, i) => `t${i}`)) ?? '', /最多 100/);
  });
});
