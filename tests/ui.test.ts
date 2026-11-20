import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMockResorts } from '../miniprogram/data/mockResorts';
import { DailyForecast, Resort } from '../miniprogram/models/types';
import { buildBars, peakDay } from '../miniprogram/utils/detail';
import { markForecastUnavailable } from '../miniprogram/utils/forecast';
import { dateLine, dayLabels, homeHeadline, regionGroups, regionSummary, toHomeRow } from '../miniprogram/utils/home';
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
  const [a, , c] = buildMockResorts(TODAY);
  const snowy = withSnow(a, [0, 0, 0, 0, 6.7, 2.2, 0]);
  const [down] = markForecastUnavailable([c]);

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

describe('region groups (fixed order, no ranking)', () => {
  const resorts = buildMockResorts(TODAY);
  const pick = (id: string) => {
    const resort = resorts.find((r) => r.id === id);
    if (!resort) throw new Error(`missing ${id}`);
    return resort;
  };
  // 目录顺序：吉林 = 北大湖、松花湖、万峰通化、长白山…；万峰通化雪更多但不应被排到前面
  const rows = [
    toHomeRow(withSnow(pick('wanlong'), [0, 0, 0, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('beidahu'), [0, 0, 1.9, 0.1, 0, 0, 0])),
    toHomeRow(withSnow(pick('songhuahu'), [0, 0, 0.4, 0, 0, 0, 0])),
    toHomeRow(withSnow(pick('wanfeng'), [0, 0, 3.7, 2.4, 0, 0, 0])),
    toHomeRow(withSnow(pick('changbaishan'), [0, 0, 0.3, 4.2, 0.1, 0, 0])),
    toHomeRow(withSnow(pick('yabuli'), [0, 0, 0, 0.5, 0, 0, 0])),
    toHomeRow(markForecastUnavailable([pick('hemu')])[0]),
  ];
  const order = ['崇礼', '京津冀', '吉林', '黑龙江', '新疆'] as const;

  it('keeps catalog order for regions and resorts regardless of snowfall', () => {
    const groups = regionGroups(rows, [...order], 3);
    assert.deepEqual(groups.map((g) => g.region), ['崇礼', '吉林', '黑龙江', '新疆']);
    const jilin = groups[1];
    assert.deepEqual(jilin.rows.map((r) => r.shortName), ['北大湖', '松花湖', '万峰通化']);
    assert.equal(jilin.hasMore, true);
    assert.equal(jilin.count, 4);
  });

  it('lists every resort when no preview limit is given', () => {
    const jilin = regionGroups(rows, [...order], null)[1];
    assert.equal(jilin.rows.length, 4);
    assert.equal(jilin.hasMore, false);
  });

  it('summarises each region without comparing resorts', () => {
    const byRegion = new Map(regionGroups(rows, [...order], 3).map((g) => [g.region, g]));
    assert.equal(byRegion.get('吉林')?.summary, '3 家有降雪');
    assert.equal(byRegion.get('吉林')?.snowy, true);
    assert.equal(byRegion.get('黑龙江')?.summary, '仅有微量降雪');
    assert.equal(byRegion.get('崇礼')?.summary, '暂无降雪');
    assert.equal(byRegion.get('新疆')?.summary, '预报暂不可用');
    assert.equal(regionSummary([]), '预报暂不可用');
  });

  it('writes a neutral headline naming the snowy regions in catalog order', () => {
    assert.equal(homeHeadline(regionGroups(rows, [...order], 3)), '未来 5 天，吉林有降雪');
    assert.equal(homeHeadline(regionGroups(rows.slice(0, 1), [...order], 3)), '未来 5 天各地暂无明显降雪');
    assert.equal(homeHeadline(regionGroups(rows.slice(6), [...order], 3)), '预报暂不可用，请稍后下拉刷新');
  });
});

describe('follow helpers', () => {
  it('lists followed resorts in follow order and ignores unknown ids', async () => {
    const { followedRows, markFollowed } = await import('../miniprogram/utils/home');
    const rows = buildMockResorts(TODAY).map(toHomeRow);
    const followed = followedRows(rows, ['hemu', 'gone-resort', 'wanlong']);
    assert.deepEqual(followed.map((r) => r.id), ['hemu', 'wanlong']);
    assert.ok(followed.every((r) => r.followed));
    const marked = markFollowed(rows, ['hemu']);
    assert.equal(marked.filter((r) => r.followed).length, 1);
    assert.equal(marked.find((r) => r.id === 'hemu')?.followed, true);
  });
});

describe('followsHeadline', () => {
  it('states how many followed resorts get snow, without ranking', async () => {
    const { followsHeadline } = await import('../miniprogram/utils/home');
    const [a, b] = buildMockResorts(TODAY);
    const snowy = toHomeRow(withSnow(a, [0, 0, 3, 0, 0, 0, 0]));
    const dry = toHomeRow(withSnow(b, [0, 0, 0, 0, 0, 0, 0]));
    assert.equal(followsHeadline([]), '还没有关注的雪场');
    assert.equal(followsHeadline([snowy, dry]), '2 家关注 · 其中 1 家未来 5 天有降雪');
    assert.equal(followsHeadline([dry]), '1 家关注 · 未来 5 天都没有明显降雪');
    assert.equal(followsHeadline([toHomeRow(markForecastUnavailable([a])[0])]), '1 家关注 · 预报暂不可用');
  });
});
