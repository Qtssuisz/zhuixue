import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { TRAILS } from '../miniprogram/packageTrails/data/trails';
import { matchOfficial, openNote } from '../miniprogram/utils/officialStatus';
import { parseBeidahuHome } from '../server/status/parse';
import { BEIDAHU_HOME_HTML } from './fixtures/beidahuHome';

describe('matchOfficial (北大湖)', () => {
  const trails = TRAILS.beidahu;
  const match = matchOfficial(trails, parseBeidahuHome(BEIDAHU_HOME_HTML));
  const liftName = (id: number) => trails.lifts.find((l) => l.id === id)?.name;
  const pisteName = (id: number) => trails.pistes.find((p) => p.id === id)?.name;

  it('maps C索/E索/UU索/G索 and magic carpets M5/M6 to lifts, keeping hours', () => {
    const names = [...match.lifts.keys()].map(liftName).sort();
    assert.deepEqual(names, ['C', 'E', 'G', 'M5', 'M6', 'UU']);
    const c = [...match.lifts.entries()].find(([id]) => liftName(id) === 'C');
    assert.equal(c?.[1], '8:30-16:00');
  });
  it('maps trails by full name, then by leading code (慕/暮 typo on the official site)', () => {
    const names = [...match.pistes].map(pisteName).sort();
    assert.deepEqual(names, ['D9', 'H16暮雪道', '星光大道', '阳光大道']);
    assert.deepEqual(match.unmatched, []);
  });
  it('reports names it cannot place instead of guessing', () => {
    const odd = matchOfficial(trails, { lifts: [{ name: 'Z索', hours: '9:00-15:00' }], trails: [{ category: '高级道', names: ['不存在道'] }] });
    assert.deepEqual(odd.unmatched, ['Z索', '不存在道']);
    assert.equal(odd.lifts.size + odd.pistes.size, 0);
  });
});

describe('openNote', () => {
  const trails = TRAILS.beidahu;
  const match = matchOfficial(trails, parseBeidahuHome(BEIDAHU_HOME_HTML));
  it('says open with hours for listed lifts, and not listed otherwise', () => {
    const c = trails.lifts.find((l) => l.name === 'C');
    const k = trails.lifts.find((l) => l.name === 'K');
    assert.ok(c && k);
    assert.deepEqual(openNote(match, { kind: 'lift', id: c.id }), { text: '官网今日开放 · 8:30-16:00', open: true });
    assert.deepEqual(openNote(match, { kind: 'lift', id: k.id }), { text: '官网今日未列出', open: false });
    assert.equal(openNote(null, { kind: 'lift', id: c.id }), null);
    assert.equal(openNote(match, null), null);
  });
});
