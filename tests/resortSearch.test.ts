import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RESORT_CATALOG } from '../miniprogram/data/catalog';
import { searchResortIds } from '../miniprogram/utils/resortSearch';

const ids = (q: string) => [...searchResortIds(RESORT_CATALOG, q)];

describe('resort search', () => {
  it('matches Chinese names, full names, provinces and regions', () => {
    assert.deepEqual(ids('北大'), ['beidahu']);
    assert.ok(ids('吉林').includes('beidahu'));
    assert.ok(ids('崇礼').includes('wanlong'));
    assert.deepEqual(ids('吉克普林'), ['hemu']);
  });
  it('matches full pinyin, a later syllable and initials, ignoring case and spaces', () => {
    assert.deepEqual(ids('beidahu'), ['beidahu']);
    assert.deepEqual(ids('Bei Da'), ['beidahu']);
    assert.ok(ids('dahu').includes('beidahu'));
    assert.deepEqual(ids('bdh'), ['beidahu']);
    assert.deepEqual(ids('jundu'), ['jundushan']);
    assert.ok(ids('kkth').includes('koktokay'));
  });
  it('returns everything for an empty query and nothing for nonsense', () => {
    assert.equal(ids('  ').length, RESORT_CATALOG.length);
    assert.deepEqual(ids('zzzz'), []);
  });
});
