import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { DailyForecast } from '../miniprogram/models/types';
import { countOpen, dayLabel, parseLocalDate, powderLevel, sumSnowfall, toDateKey } from '../miniprogram/utils/snow';

function day(snowfallCm: number): DailyForecast {
  return { date: '2026-01-01', snowfallCm, tempMinC: -10, tempMaxC: -2, windKmh: 10 };
}

describe('sumSnowfall', () => {
  it('sums only the first N days and rounds to one decimal', () => {
    assert.equal(sumSnowfall([day(1.25), day(2.1), day(50)], 2), 3.4);
  });
  it('returns the full total when N exceeds forecast length', () => {
    assert.equal(sumSnowfall([day(3), day(4)], 10), 7);
  });
  it('ignores negative values from bad upstream data', () => {
    assert.equal(sumSnowfall([day(-5), day(2)], 2), 2);
  });
  it('rejects non-integer or negative windows', () => {
    assert.throws(() => sumSnowfall([], -1), RangeError);
    assert.throws(() => sumSnowfall([], 1.5), RangeError);
  });
});

describe('powderLevel', () => {
  it('maps threshold boundaries', () => {
    assert.equal(powderLevel(0), 'none');
    assert.equal(powderLevel(1), 'light');
    assert.equal(powderLevel(9.9), 'light');
    assert.equal(powderLevel(10), 'good');
    assert.equal(powderLevel(25), 'deep');
  });
});

describe('countOpen', () => {
  it('counts open items only', () => {
    assert.deepEqual(countOpen([{ status: 'open' }, { status: 'hold' }, { status: 'closed' }]), { open: 1, total: 3 });
    assert.deepEqual(countOpen([]), { open: 0, total: 0 });
  });
});

describe('date helpers', () => {
  it('round-trips date keys', () => {
    assert.equal(toDateKey(parseLocalDate('2026-02-28')), '2026-02-28');
  });
  it('rejects malformed and impossible dates', () => {
    assert.throws(() => parseLocalDate('2026-2-1'));
    assert.throws(() => parseLocalDate('2026-02-30'));
  });
  it('labels today, tomorrow, and weekdays across month boundary', () => {
    const today = new Date(2026, 0, 31, 15, 30);
    assert.equal(dayLabel('2026-01-31', today), '今天');
    assert.equal(dayLabel('2026-02-01', today), '明天');
    assert.equal(dayLabel('2026-02-02', today), '周一');
  });
});

describe('buildMockResorts', () => {
  it('produces 7-day forecasts starting today with unique ids', () => {
    const resorts = buildMockResorts(new Date(2026, 11, 30));
    assert.ok(resorts.length > 0);
    assert.equal(new Set(resorts.map((r) => r.id)).size, resorts.length);
    for (const resort of resorts) {
      assert.equal(resort.forecast.length, 7);
      assert.equal(resort.forecast[0].date, '2026-12-30');
      assert.equal(resort.forecast[2].date, '2027-01-01');
    }
  });
});
