import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chinaTime, isFetchedToday, openStatusView, parseStatusResult } from '../miniprogram/utils/statusView';

const good = {
  ok: true, resortId: 'beidahu', fetchedAt: '2026-11-20T01:05:00.000Z', sourceUrl: 'https://www.beidahu.com/',
  status: { lifts: [{ name: 'C索', hours: '8:30-16:00' }], trails: [{ category: '初级道', names: ['H16慕雪道', '星光大道'] }] },
};

describe('official status view', () => {
  it('validates the cloud response', () => {
    assert.ok(parseStatusResult(good));
    assert.equal(parseStatusResult({ ...good, status: { lifts: 'x', trails: [] } }), null);
    assert.equal(parseStatusResult({ ok: false, resortId: 'beidahu', error: 'not_fetched' }), null);
  });
  it('only shows lists fetched today (Beijing time)', () => {
    assert.ok(isFetchedToday(good.fetchedAt, new Date('2026-11-20T15:00:00Z'))); // 北京时间 23:00 同一天
    assert.ok(!isFetchedToday(good.fetchedAt, new Date('2026-11-20T16:30:00Z'))); // 北京时间次日 00:30
    assert.equal(chinaTime(good.fetchedAt), '09:05');
  });
  it('builds the resort-page card with source and fetch time', () => {
    const view = openStatusView(parseStatusResult(good), new Date('2026-11-20T04:00:00Z'), '北大湖');
    assert.deepEqual(view?.trails, [{ category: '初级道', names: 'H16慕雪道、星光大道' }]);
    assert.equal(view?.note, '来自北大湖官网 · 今天 09:05 获取 · 以现场为准');
    assert.equal(openStatusView(parseStatusResult(good), new Date('2026-11-22T04:00:00Z'), '北大湖'), null);
  });
});
