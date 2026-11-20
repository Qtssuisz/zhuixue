import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contactRows, emergencyOptions, locationHint } from '../miniprogram/utils/emergency';

const verified = { phone: '0432-00000000', source: 'https://example.com', checkedAt: '2026-11-20' };

describe('emergency options', () => {
  it('always offers 120 and 110, with the resort rescue line first when known', () => {
    assert.deepEqual(emergencyOptions(null).map((o) => o.phone), ['120', '110']);
    assert.deepEqual(emergencyOptions({ service: verified, rescue: null }).map((o) => o.phone), ['120', '110']);
    const withRescue = emergencyOptions({ service: null, rescue: verified });
    assert.deepEqual(withRescue.map((o) => o.kind), ['rescue', 'ambulance', 'police']);
    assert.match(withRescue[0].label, /0432-00000000/);
  });
  it('lists only verified contact numbers on the resort page', () => {
    assert.deepEqual(contactRows(undefined), []);
    assert.deepEqual(contactRows({ service: verified, rescue: null }).map((r) => r.label), ['服务热线']);
    assert.deepEqual(contactRows({ service: verified, rescue: verified }).map((r) => r.label), ['雪场救援', '服务热线']);
  });
  it('tells the caller what location to give', () => {
    assert.equal(locationHint('北大湖滑雪度假区', 'D9（高级）'), '告诉接线员：我在北大湖滑雪度假区，D9（高级）附近');
    assert.match(locationHint('北大湖滑雪度假区', null), /雪道或缆车名/);
  });
});

describe('contact data', () => {
  it('only has well-formed numbers with an http(s) source and a check date', async () => {
    const { RESORT_CONTACTS } = await import('../miniprogram/data/contacts');
    const { RESORT_CATALOG } = await import('../miniprogram/data/catalog');
    const entries = Object.entries(RESORT_CONTACTS);
    assert.ok(entries.length >= 13);
    for (const [id, c] of entries) {
      assert.ok(RESORT_CATALOG.some((r) => r.id === id), id);
      for (const p of [c.service, c.rescue]) {
        if (!p) continue;
        assert.match(p.phone, /^(0\d{2,3}-\d{7,8}|400-\d{3,4}-\d{3,4})$/, `${id} ${p.phone}`);
        assert.match(p.source, /^https?:\/\//);
        assert.match(p.checkedAt, /^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});

describe('official map links', () => {
  it('only links over https to known resorts', async () => {
    const { OFFICIAL_MAPS } = await import('../miniprogram/data/contacts');
    const { RESORT_CATALOG } = await import('../miniprogram/data/catalog');
    const entries = Object.entries(OFFICIAL_MAPS);
    assert.ok(entries.length >= 26);
    // 目前只有北大湖官网自己公开发布了雪道图，可以在小程序内看大图
    assert.deepEqual(entries.filter(([, l]) => l.image).map(([id]) => id), ['beidahu']);
    for (const [id, link] of entries) {
      assert.ok(RESORT_CATALOG.some((r) => r.id === id), id);
      assert.match(link.url, /^https:\/\/(www\.beidahu\.com|skimap\.org)\//, `${id} ${link.url}`);
      if (link.image) {
        assert.match(link.image, /^https:\/\//);
        assert.ok(link.imageBasis, `${id}: image needs a basis`);
      }
    }
  });
});
