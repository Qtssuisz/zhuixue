import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseBeidahuHome, StatusParseError } from '../server/status/parse';
import { BEIDAHU_HOME_HTML } from './fixtures/beidahuHome';

describe('parseBeidahuHome', () => {
  it('reads open lifts with hours and open trails by difficulty', () => {
    const status = parseBeidahuHome(BEIDAHU_HOME_HTML);
    assert.deepEqual(status.lifts, [
      { name: 'C索', hours: '8:30-16:00' },
      { name: 'E索', hours: '8:30-15:30' },
      { name: 'UU索', hours: '9:00-15:30' },
      { name: 'G索', hours: '8:45-15:00' },
    ]);
    assert.deepEqual(status.trails, [
      { category: '高级道', names: ['D9'] },
      { category: '中级道', names: ['阳光大道'] },
      { category: '初级道', names: ['H16慕雪道', '星光大道'] },
      { category: '魔毯', names: ['M5', 'M6'] },
    ]);
  });
  it('refuses to guess when the page structure changes', () => {
    assert.throws(() => parseBeidahuHome('<p>欢迎</p>'), StatusParseError);
    const brokenHours = BEIDAHU_HOME_HTML.replace('8:30-16:00', '全天');
    assert.throws(() => parseBeidahuHome(brokenHours), /营业时间/);
    const oddCount = BEIDAHU_HOME_HTML.replace(/<p[^>]*>\s*8:30-15:30\s*<\/p>/, '');
    assert.throws(() => parseBeidahuHome(oddCount), StatusParseError);
  });
});
