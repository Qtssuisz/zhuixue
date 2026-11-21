import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RESORT_CATALOG } from '../miniprogram/data/catalog';
import { RESORT_TRANSIT, TransitRoute } from '../miniprogram/data/transit';
import { currentSeason, transitRows } from '../miniprogram/utils/transitView';

const route = (over: Partial<TransitRoute> = {}): TransitRoute => ({
  mode: 'airport', title: '机场 → 雪场', season: '2025-26',
  source: { name: '某文旅厅', url: 'https://example.com/a', date: '2025-11-20' }, ...over,
});

describe('transit view', () => {
  it('rolls the season over in October', () => {
    assert.equal(currentSeason(new Date(2026, 8, 30)), '2025-26');
    assert.equal(currentSeason(new Date(2026, 9, 1)), '2026-27');
    assert.equal(currentSeason(new Date(2027, 2, 1)), '2026-27');
    assert.equal(currentSeason(new Date(2099, 11, 1)), '2099-00');
  });

  it('builds rows with facts, schedule and a season-tagged source', () => {
    const [row] = transitRows([route({
      fare: '60 元', duration: '约 2 小时',
      schedule: [{ label: '12/1–2/28', go: ['11:00', '13:00'], back: ['10:00'] }],
      notes: ['接驳与高铁时刻匹配'], booking: '服务号「某某巴士」',
    })], new Date(2026, 10, 21));
    assert.equal(row.modeLabel, '机场');
    assert.equal(row.facts, '60 元 · 约 2 小时');
    assert.deepEqual(row.schedule, [{ label: '12/1–2/28', go: '11:00  13:00', back: '10:00' }]);
    assert.equal(row.sourceText, '2025-26 雪季 · 某文旅厅（2025-11-20）');
    assert.equal(row.previousSeason, true);
    assert.equal(row.booking, '服务号「某某巴士」');
  });

  it('marks current-season routes and copes with missing optional fields', () => {
    const [row] = transitRows([route({ season: '2026-27' })], new Date(2026, 10, 21));
    assert.equal(row.previousSeason, false);
    assert.equal(row.facts, '');
    assert.deepEqual(row.schedule, []);
    assert.deepEqual(row.notes, []);
    assert.equal(row.booking, '');
  });

  it('shows nothing for resorts without verified transit', () => {
    assert.deepEqual(transitRows(undefined, new Date()), []);
  });
});

describe('transit data', () => {
  const ids = new Set(RESORT_CATALOG.map((r) => r.id));
  it('only covers catalog resorts and every route cites a dated source', () => {
    for (const [id, routes] of Object.entries(RESORT_TRANSIT)) {
      assert.ok(ids.has(id), id);
      assert.ok(routes.length > 0, id);
      for (const r of routes) {
        assert.match(r.season, /^\d{4}-\d{2}$/, `${id} ${r.title}`);
        assert.match(r.source.url, /^https:\/\//, `${id} ${r.title}`);
        assert.match(r.source.date, /^\d{4}-\d{2}(-\d{2})?$/, `${id} ${r.title}`);
        for (const s of r.schedule ?? []) {
          assert.ok(s.go.length > 0 && s.back.length > 0, `${id} ${r.title} ${s.label}`);
          for (const t of [...s.go, ...s.back]) assert.match(t, /\d{1,2}:\d{2}$/, `${id} ${r.title}: ${t}`);
        }
      }
    }
  });
});
