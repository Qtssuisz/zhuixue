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
