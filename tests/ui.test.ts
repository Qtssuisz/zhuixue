import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { DailyForecast, Resort } from '../miniprogram/models/types';
import { buildBars, peakDay } from '../miniprogram/utils/detail';
import { markForecastUnavailable } from '../miniprogram/utils/forecast';
import { dateLine, dayLabels, headline, rankRows, regionHeadline, regionTiles, toHomeRow } from '../miniprogram/utils/home';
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
  it('formats amounts and maps each amount to its bin, boundaries inclusive', () => {
    assert.deepEqual([0, 0.3, 2.44, 12.6, 30].map(formatSnowCm), ['', '·', '2.4', '13', '30']);
    const bins = [0, 0.9, 1, 2.9, 3, 4.9, 5, 9.9, 10, 19.9, 20, 29.9, 30, 80].map((cm) => snowCell(cm).bin);
    assert.deepEqual(bins, ['none', 'none', '1-3', '1-3', '3-5', '3-5', '5-10', '5-10', '10-20', '10-20', '20-30', '20-30', '30+', '30+']);
  });

  it('distinguishes the small amounts that are most common', () => {
    const colours = new Set([1.3, 4.2, 6.7].map((cm) => snowCell(cm).bg));
    assert.equal(colours.size, 3);
  });

  it('gets darker as snowfall grows (single-hue sequential ramp)', async () => {
    const { SNOW_BINS } = await import('../miniprogram/utils/snowCells');
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const values = SNOW_BINS.map((bin) => luminance(bin.bg));
    for (let i = 1; i < values.length; i += 1) assert.ok(values[i] < values[i - 1], `${SNOW_BINS[i].id} not darker`);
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

describe('regionTiles', () => {
  const resorts = buildMockResorts(TODAY);
  const pick = (id: string) => {
    const resort = resorts.find((r) => r.id === id);
    if (!resort) throw new Error(`missing ${id}`);
    return resort;
  };
  const rows = [
    toHomeRow(withSnow(pick('wanlong'), [0, 0, 0, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('nanshan'), [0, 0, 0, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('beidahu'), [0, 0, 1.9, 0.1, 0, 0, 0])),
    toHomeRow(withSnow(pick('wanfeng'), [0, 0, 3.7, 2.4, 0, 0, 0])),
    toHomeRow(withSnow(pick('hemu'), [0, 0, 0, 0, 6.7, 2.2, 0])),
    toHomeRow(withSnow(pick('yabuli'), [0, 0, 0, 0.5, 0, 0, 0])),
    toHomeRow(markForecastUnavailable([pick('xiling')])[0]),
  ];
  const order = ['崇礼', '京津冀', '吉林', '黑龙江', '新疆', '西南', '华东'] as const;

  it('pins popular regions first, then sorts the rest by max snowfall', () => {
    const tiles = regionTiles(rows, [...order]);
    assert.deepEqual(tiles.map((t) => t.region), ['崇礼', '京津冀', '新疆', '吉林', '黑龙江', '西南']);
  });

  it('describes each region and skips regions without resorts', () => {
    const tiles = new Map(regionTiles(rows, [...order]).map((t) => [t.region, t]));
    assert.equal(tiles.get('新疆')?.note, '最多 6.7 cm · 禾木');
    assert.equal(tiles.get('吉林')?.note, '最多 6.1 cm · 万峰通化');
    assert.equal(tiles.get('吉林')?.count, 2);
    assert.equal(tiles.get('黑龙江')?.note, '仅有微量降雪');
    assert.equal(tiles.get('崇礼')?.note, '暂无降雪');
    assert.equal(tiles.get('西南')?.note, '预报暂不可用');
    assert.equal(tiles.has('华东'), false);
    assert.equal(tiles.get('新疆')?.snowy, true);
    assert.equal(tiles.get('黑龙江')?.snowy, false);
  });

  it('writes the region headline', () => {
    assert.equal(regionHeadline(rows.slice(2, 4)), '未来 5 天，万峰通化 降雪最多，约 6.1 cm');
    assert.equal(regionHeadline(rows.slice(0, 1)), '未来 5 天暂无明显降雪');
    assert.equal(regionHeadline([rows[6]]), '预报暂不可用，请稍后重试');
  });
});

describe('mapFocus', () => {
  it('hands the requested region to the map once', async () => {
    const { requestMapFocus, takeMapFocus } = await import('../miniprogram/services/mapFocus');
    assert.equal(takeMapFocus(), null);
    requestMapFocus('吉林');
    assert.equal(takeMapFocus(), '吉林');
    assert.equal(takeMapFocus(), null);
  });
});

describe('formatSnowTotal', () => {
  it('writes trace totals as numbers instead of a dot', async () => {
    const { formatSnowTotal } = await import('../miniprogram/utils/snowCells');
    assert.deepEqual([0, 0.5, 2.44, 12.6].map(formatSnowTotal), ['0', '0.5', '2.4', '13']);
  });
});

describe('regionSections', () => {
  const resorts = buildMockResorts(TODAY);
  const pick = (id: string) => {
    const resort = resorts.find((r) => r.id === id);
    if (!resort) throw new Error(`missing ${id}`);
    return resort;
  };
  const rows = rankRows([
    toHomeRow(withSnow(pick('wanlong'), [0, 0, 0, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('beidahu'), [0, 0, 1.9, 0.1, 0, 0, 0])),
    toHomeRow(withSnow(pick('wanfeng'), [0, 0, 3.7, 2.4, 0, 0, 0])),
    toHomeRow(withSnow(pick('changbaishan'), [0, 0, 0.3, 4.2, 0.1, 0, 0])),
    toHomeRow(withSnow(pick('songhuahu'), [0, 0, 1, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('hemu'), [0, 0, 0, 0, 6.7, 2.2, 0])),
    toHomeRow(withSnow(pick('yabuli'), [0, 0, 0, 0.5, 0, 0, 0])),
  ]);

  it('splits snowy regions (by max desc) from quiet ones (pinned first)', async () => {
    const { regionSections } = await import('../miniprogram/utils/home');
    const sections = regionSections(rows, ['崇礼', '京津冀', '吉林', '黑龙江', '新疆']);
    assert.deepEqual(sections.snowy.map((c) => c.tile.region), ['新疆', '吉林']);
    assert.deepEqual(sections.quiet.map((t) => t.region), ['崇礼', '黑龙江']);
    const jilin = sections.snowy[1];
    assert.deepEqual(jilin.rows.map((r) => r.shortName), ['万峰通化', '长白山', '北大湖']);
    assert.equal(jilin.hasMore, true);
    assert.equal(sections.snowy[0].hasMore, false);
  });

});

describe('mini bars', () => {
  it('scales to the page max with a 5cm floor', async () => {
    const { barScale, miniBars } = await import('../miniprogram/utils/snowBars');
    assert.equal(barScale([0, 2, 3]), 5);
    assert.equal(barScale([0, 2, 6.7]), 6.7);
    const bars = miniBars([0, 0.4, 1, 6.7, 30], 10);
    assert.deepEqual(bars.map((b) => b.heightPct), [0, 8, 16, 67, 100]);
    assert.deepEqual(bars.map((b) => b.label), ['', '', '1.0', '6.7', '30']);
    assert.deepEqual(bars.map((b) => b.trace), [false, true, false, false, false]);
  });

  it('shares one scale across rows so resorts compare directly', async () => {
    const { withBars } = await import('../miniprogram/utils/home');
    const [a, b] = buildMockResorts(TODAY);
    const rows = withBars([toHomeRow(withSnow(a, [0, 0, 0, 0, 12, 0, 0])), toHomeRow(withSnow(b, [0, 0, 6, 0, 0, 0, 0]))]);
    assert.equal(rows[0].bars[4].heightPct, 100);
    assert.equal(rows[1].bars[2].heightPct, 50);
  });
});

describe('detail bar colour', () => {
  it('uses one colour for every snowy day', () => {
    const bars = buildBars([1.2, 6, 25].map((cm, i) => day(`2026-11-${20 + i}`, cm)), TODAY);
    assert.equal(new Set(bars.map((b) => b.color)).size, 1);
  });
});
