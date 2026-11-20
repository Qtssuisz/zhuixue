import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { REGIONS, RESORT_CATALOG } from '../miniprogram/data/catalog';
import { wgs84ToGcj02 } from '../miniprogram/utils/coords';
import { RESORT_LOCATIONS } from '../server/forecast/catalog';

interface JsonResort { id: string; name: string; region: string; province: string; lat: number; lng: number }
// 测试从 .test-dist/tests 运行，向上两级是项目根目录
const json = JSON.parse(readFileSync(join(__dirname, '..', '..', 'catalog', 'resorts.json'), 'utf8')) as { resorts: JsonResort[] };

describe('resort catalog', () => {
  it('generated client and server catalogs match resorts.json (run gen-catalog after edits)', () => {
    assert.deepEqual(RESORT_CATALOG.map((r) => ({ ...r })), json.resorts);
    assert.deepEqual(RESORT_LOCATIONS.map((r) => ({ ...r })), json.resorts.map(({ id, lat, lng }) => ({ id, lat, lng })));
  });

  it('has unique, url-safe ids and non-empty names', () => {
    const ids = RESORT_CATALOG.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length);
    for (const r of RESORT_CATALOG) {
      assert.match(r.id, /^[a-z0-9-]{1,64}$/);
      assert.ok(r.name.trim().length > 0);
    }
  });

  it('keeps ids that existing stored data depends on', () => {
    for (const id of ['wanlong', 'thaiwoo', 'genting', 'beidahu', 'songhuahu', 'yabuli', 'koktokay', 'jiangjunshan']) {
      assert.ok(RESORT_CATALOG.some((r) => r.id === id), `missing ${id}`);
    }
  });

  it('places every resort inside mainland China bounds', () => {
    for (const r of RESORT_CATALOG) {
      assert.ok(r.lat > 18 && r.lat < 54 && r.lng > 73 && r.lng < 135, `${r.id} out of bounds`);
    }
  });

  it('lists every region used by a resort', () => {
    assert.deepEqual([...REGIONS].sort(), [...new Set(RESORT_CATALOG.map((r) => r.region))].sort());
  });
});

describe('wgs84ToGcj02', () => {
  it('matches the published reference value for Beijing', () => {
    // 参考值来自公开的 coordtransform 实现文档示例
    const { latitude, longitude } = wgs84ToGcj02(39.915, 116.404);
    assert.ok(Math.abs(latitude - 39.91640428150164) < 1e-9);
    assert.ok(Math.abs(longitude - 116.41024449916938) < 1e-9);
  });
  it('shifts mainland points by a few hundred metres and leaves foreign points unchanged', () => {
    const shifted = wgs84ToGcj02(40.9625, 115.39);
    const metres = Math.hypot((shifted.latitude - 40.9625) * 111000, (shifted.longitude - 115.39) * 84000);
    assert.ok(metres > 100 && metres < 1000, `shift ${metres}m`);
    assert.deepEqual(wgs84ToGcj02(35.68, 139.76), { latitude: 35.68, longitude: 139.76 });
  });
});
