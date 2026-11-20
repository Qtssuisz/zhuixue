import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { ConditionsRejectedError, ConditionsResponseError, mergeConditions, parseConditions, unwrapResponse } from '../miniprogram/utils/conditions';
import { formatUpdatedAt, parseCmInput } from '../miniprogram/utils/form';

const item = {
  resortId: 'wanlong', snowDepthCm: 120, snowfall24hCm: 6,
  lifts: [{ id: 'l1', name: '龙脊快线', status: 'open' }],
  trails: [{ id: 't1', name: '龙脊', difficulty: 'advanced', status: 'closed' }],
  updatedAt: '2026-11-20T06:00:00.000Z',
};

describe('unwrapResponse', () => {
  it('turns business rejections into ConditionsRejectedError', () => {
    assert.throws(() => unwrapResponse({ ok: false, code: 'conflict', message: 'x' }, 'update'),
      (e: unknown) => e instanceof ConditionsRejectedError && e.code === 'conflict');
  });
  it('rejects mismatched actions and garbage', () => {
    assert.throws(() => unwrapResponse({ ok: true, action: 'list' }, 'update'), ConditionsResponseError);
    assert.throws(() => unwrapResponse('oops', 'list'), ConditionsResponseError);
  });
});

describe('parseConditions', () => {
  it('rejects unknown status values', () => {
    assert.throws(() => parseConditions({ ...item, lifts: [{ id: 'l1', name: 'x', status: 'running' }] }, 'i'), /status/);
  });
});

describe('mergeConditions', () => {
  it('overrides demo conditions only for resorts with live data', () => {
    const resorts = buildMockResorts(new Date(2026, 10, 20));
    const merged = mergeConditions(resorts, [parseConditions(item, 'i')]);
    const wanlong = merged.find((r) => r.id === 'wanlong');
    const other = merged.find((r) => r.id !== 'wanlong');
    assert.equal(wanlong?.conditionsSource, 'live');
    assert.equal(wanlong?.snowDepthCm, 120);
    assert.equal(wanlong?.lifts.length, 1);
    assert.equal(wanlong?.conditionsUpdatedAt, item.updatedAt);
    assert.equal(other?.conditionsSource, 'demo');
  });
});

describe('parseCmInput', () => {
  it('accepts integers and one decimal within range', () => {
    assert.deepEqual(parseCmInput(' 85 ', '雪深', 1000), { ok: true, value: 85 });
    assert.deepEqual(parseCmInput('3.5', '新雪', 300), { ok: true, value: 3.5 });
  });
  it('rejects empty, negative, too many decimals, over max', () => {
    for (const text of ['', '-1', '3.25', 'abc', '1e3']) assert.equal(parseCmInput(text, '雪深', 1000).ok, false);
    assert.equal(parseCmInput('301', '新雪', 300).ok, false);
  });
});

describe('formatUpdatedAt', () => {
  it('shows 今天 for same local day, date otherwise', () => {
    const now = new Date(2026, 10, 20, 18, 0);
    assert.equal(formatUpdatedAt(new Date(2026, 10, 20, 8, 5).toISOString(), now), '今天 08:05');
    assert.equal(formatUpdatedAt(new Date(2026, 10, 19, 23, 59).toISOString(), now), '11-19 23:59');
    assert.throws(() => formatUpdatedAt('nope', now));
  });
});

describe('visibleConditions', () => {
  it('hides demo conditions and exposes live ones', async () => {
    const { visibleConditions } = await import('../miniprogram/utils/conditions');
    const [demo] = buildMockResorts(new Date(2026, 10, 20));
    assert.equal(visibleConditions(demo), null);
    const [live] = mergeConditions([demo], [parseConditions(item, 'i')]);
    assert.deepEqual(visibleConditions(live), { snowDepthCm: 120, snowfall24hCm: 6 });
  });
});
