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
    assert.deepEqual(view?.groups.map((g) => [g.label, g.count, g.preview]), [['缆车', 1, 'C索'], ['初级', 2, 'H16慕雪道、星光大道']]);
    assert.deepEqual(view?.groups[0].items, [{ name: 'C索', hours: '8:30-16:00' }]);
    assert.ok(view?.groups.every((g) => !g.expanded));
    assert.equal(view?.note, '来自北大湖官网 · 今天 09:05 获取 · 以现场为准');
    assert.equal(openStatusView(parseStatusResult(good), new Date('2026-11-22T04:00:00Z'), '北大湖'), null);
  });
});

describe('open groups', () => {
  it('maps official categories to difficulty groups', async () => {
    const { groupOfCategory } = await import('../miniprogram/utils/statusView');
    assert.deepEqual(['初级道', '中级雪道', '高级道', '地形公园', '魔毯', '儿童区'].map(groupOfCategory),
      ['easy', 'intermediate', 'advanced', 'park', 'carpet', 'other']);
  });
  it('orders groups lift, easy, intermediate, advanced, park, carpet and previews long lists', async () => {
    const result = parseStatusResult({
      ...good,
      status: {
        lifts: [],
        trails: [
          { category: '魔毯', names: ['M5'] }, { category: '高级道', names: ['D9'] }, { category: '公园', names: ['P1'] },
          { category: '初级道', names: ['a', 'b', 'c', 'd', 'e'] },
        ],
      },
    });
    const view = openStatusView(result, new Date('2026-11-20T04:00:00Z'), '北大湖');
    assert.deepEqual(view?.groups.map((g) => g.label), ['初级', '高级', '公园', '魔毯']);
    assert.equal(view?.groups[0].preview, 'a、b、c、d 等 5 个');
  });
});
