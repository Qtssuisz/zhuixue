import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { FACILITIES } from '../miniprogram/packageTrails/data/facilities';
import { TRAILS } from '../miniprogram/packageTrails/data/trails';
import { Facility } from '../miniprogram/models/trails';
import { aidHint, facilityCard, facilityIcon, iconKinds, nearestAid } from '../miniprogram/utils/resortFacilities';

const f = (id: string, kinds: Facility['kinds'], latitude: number): Facility => ({
  id, name: id, kinds, where: 'X 索下站', latitude, longitude: 115, source: '官方图', sourceUrl: 'https://example.com', sourceYear: 2025,
});

describe('facility helpers', () => {
  it('puts first aid first and caps the icon row', () => {
    assert.deepEqual(iconKinds(['toilet', 'food', 'aid', 'ticket', 'rental', 'service']), ['aid', 'service', 'ticket', 'rental']);
  });
  it('builds a card with every kind and the source', () => {
    const card = facilityCard(f('聚龙殿', ['toilet', 'aid'], 40));
    assert.deepEqual(card.items.map((i) => i.label), ['医疗救助', '卫生间']);
    assert.match(card.sourceText, /官方图（2025）/);
    assert.deepEqual(card.items.map((i) => i.icon), ['/packageTrails/facility-icons/aid.png', '/packageTrails/facility-icons/toilet.png']);
  });
  it('sizes the map icon by how many kinds it shows', () => {
    assert.deepEqual(facilityIcon(['toilet', 'aid']), { path: '/packageTrails/facility-icons/aid-toilet.png', width: 42, height: 22 });
  });
  it('finds the nearest first-aid point', () => {
    const list = [f('山脚', ['aid'], 40.0), f('山顶', ['aid', 'food'], 40.02), f('餐厅', ['food'], 40.019)];
    assert.equal(nearestAid(list, { latitude: 40.018, longitude: 115 })?.id, '山顶');
    assert.equal(nearestAid(list, null)?.id, '山脚');
    assert.equal(nearestAid([f('餐厅', ['food'], 40)], null), null);
    assert.equal(aidHint(null), '');
    assert.equal(aidHint(list[0]), '最近的医疗点：山脚（X 索下站）');
  });
});

describe('facility data', () => {
  it('places every facility on a lift station inside its resort and cites a source', () => {
    for (const [resortId, list] of Object.entries(FACILITIES)) {
      const pts = TRAILS[resortId].lifts.flatMap((l) => l.points);
      const near = (fac: Facility) => pts.some(([lat, lng]) => Math.hypot(lat - fac.latitude, (lng - fac.longitude) * 0.76) < 0.02);
      for (const fac of list) {
        assert.ok(near(fac), `${resortId}/${fac.id} is far from every lift`);
        assert.match(fac.sourceUrl, /^https:\/\//);
        assert.ok(fac.kinds.length > 0);
        // 图标由 scripts/gen-facility-icons.mts 预生成：数据改了要重新生成
        const file = join(process.cwd(), 'miniprogram', facilityIcon(fac.kinds).path);
        assert.ok(existsSync(file), `missing ${file}: run node scripts/gen-facility-icons.mts`);
      }
    }
    const covered = Object.keys(FACILITIES);
    for (const id of ['beidahu', 'genting', 'songhuahu', 'thaiwoo', 'wanlong', 'koktokay', 'hemu']) assert.ok(covered.includes(id), id);
    assert.ok(covered.every((id) => FACILITIES[id].length > 0));
  });
});
