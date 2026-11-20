import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { DailyForecast, Resort } from '../miniprogram/models/types';
import { buildBars, peakDay } from '../miniprogram/utils/detail';
import { markForecastUnavailable } from '../miniprogram/utils/forecast';
import { dateLine, dayLabels, headline, rankRows, toHomeRow } from '../miniprogram/utils/home';
import { shortDayLabel } from '../miniprogram/utils/snow';
import { formatSnowCm, snowCell } from '../miniprogram/utils/snowCells';

const TODAY = new Date(2026, 10, 20, 15, 0); // 周五

function day(date: string, snowfallCm: number): DailyForecast {
  return { date, snowfallCm, tempMinC: -15, tempMaxC: 0, windKmh: 3 };
}

function withSnow(resort: Resort, snow: number[]): Resort {
  return { ...resort, forecastSource: 'qweather', forecast: snow.map((cm, i) => day(`2026-11-${20 + i}`, cm)) };
}

describe('snowCell', () => {
  it('formats and colours each tier', () => {
    assert.deepEqual([0, 0.3, 2.44, 12.6, 30].map(formatSnowCm), ['', '·', '2.4', '13', '30']);
    assert.equal(snowCell(0).level, 'none');
    assert.equal(snowCell(2).fg, '#0F2D5C');
    assert.equal(snowCell(12).bg, '#1F5FD1');
    assert.equal(snowCell(25).level, 'deep');
  });
});

describe('shortDayLabel', () => {
  it('uses 今 for today and single-character weekdays otherwise', () => {
    assert.equal(shortDayLabel('2026-11-20', TODAY), '今');
    assert.equal(shortDayLabel('2026-11-21', TODAY), '六');
    assert.equal(shortDayLabel('2026-11-22', TODAY), '日');
    assert.equal(shortDayLabel('2026-11-23', TODAY), '一');
  });
});

describe('home rows', () => {
  const [a, b, c] = buildMockResorts(TODAY);
  const snowy = withSnow(a, [0, 0, 0, 0, 6.7, 2.2, 0]);
  const light = withSnow(b, [0, 0, 1.9, 0.1, 0, 0, 0]);
  const [down] = markForecastUnavailable([c]);

  it('ranks by 5-day snowfall and puts unavailable last', () => {
    const rows = rankRows([down, light, snowy].map(toHomeRow));
    assert.deepEqual(rows.map((r) => r.id), [snowy.id, light.id, down.id]);
    assert.equal(rows[0].totalText, '6.7');
    assert.equal(rows[0].cells.length, 7);
    assert.equal(rows[2].totalText, '—');
    assert.deepEqual(rows[2].cells, []);
  });

  it('builds the headline for normal, quiet and unavailable weeks', () => {
    assert.deepEqual(headline([snowy, light].map(toHomeRow)), { lead: '未来 5 天，', name: snowy.shortName, tail: ' 预计降雪最多' });
    assert.equal(headline([withSnow(a, [0.2, 0, 0, 0, 0, 0, 0])].map(toHomeRow)).tail, '降雪都不多');
    assert.equal(headline([down].map(toHomeRow)).lead, '预报暂不可用，');
  });

  it('derives day labels from the first resort with a forecast', () => {
    assert.deepEqual(dayLabels([down, snowy], TODAY), ['今', '六', '日', '一', '二', '三', '四']);
    assert.deepEqual(dayLabels([down], TODAY), []);
    assert.equal(dateLine(TODAY), '11月20日 周五');
  });
});

describe('detail bars', () => {
  const forecast = [0, 0, 0, 0, 6.7, 2.2, 0].map((cm, i) => day(`2026-11-${20 + i}`, cm));

  it('normalises heights to the weekly max and greys out dry days', () => {
    const bars = buildBars(forecast, TODAY);
    assert.equal(bars[4].heightRpx, 200);
    assert.equal(bars[5].heightRpx, Math.round((2.2 / 6.7) * 200));
    assert.equal(bars[0].heightRpx, 8);
    assert.equal(bars[0].color, '#E6ECF4');
    assert.equal(bars[4].amount, '6.7');
    assert.equal(bars[0].day, '今天');
  });

  it('handles an entirely dry week without dividing by zero', () => {
    const dry = buildBars(forecast.map((d) => ({ ...d, snowfallCm: 0 })), TODAY);
    assert.ok(dry.every((bar) => bar.heightRpx === 8 && bar.amount === ''));
  });

  it('finds the snowiest day, ignoring traces under 1cm', () => {
    assert.equal(peakDay(forecast, TODAY), '周二');
    assert.equal(peakDay(forecast.map((d) => ({ ...d, snowfallCm: 0.5 })), TODAY), null);
  });
});
