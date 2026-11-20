import { REGIONS, RESORT_CATALOG } from '../../data/catalog';
import { followStore } from '../../services/followStore';
import { resortRepository } from '../../services/resortRepository';
import { toastFollowResult } from '../../utils/followUi';
import { dayLabels, HOME_WINDOW_DAYS, HomeRow, RegionGroup, regionGroups, markFollowed, toHomeRow, withBars } from '../../utils/home';
import { searchResortIds } from '../../utils/resortSearch';
import { chinaToday } from '../../utils/snow';

/** 全部雪场行（未过滤）；搜索只在前端过滤，不重新请求 */
let allRows: HomeRow[] = [];

Page({
  data: {
    query: '',
    /** 搜索结果条数；未搜索时为全部 */
    matchCount: 0,
    groups: [] as RegionGroup[],
    days: [] as string[],
    totalCount: 0,
    windowDays: HOME_WINDOW_DAYS,
    loading: true,
    errorText: '',
  },

  onLoad() {
    this.load(false);
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(fresh: boolean): Promise<void> {
    this.setData({ errorText: '' });
    try {
      const [resorts, followIds] = await Promise.all([resortRepository.listResorts(fresh), followStore.load()]);
      // 柱高按全部雪场共用一把尺子，搜索过滤后也不变
      allRows = markFollowed(withBars(resorts.map((r) => toHomeRow(r))), followIds);
      this.setData({ days: dayLabels(resorts, chinaToday()), totalCount: allRows.length });
      this.applyQuery(this.data.query);
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  applyQuery(query: string) {
    const matched = searchResortIds(RESORT_CATALOG, query);
    const rows = allRows.filter((row) => matched.has(row.id));
    this.setData({ query, matchCount: rows.length, groups: regionGroups(rows, REGIONS, null) });
  },

  onSearchInput(event: WechatMiniprogram.Input) {
    this.applyQuery(event.detail.value);
  },

  onSearchClear() {
    this.applyQuery('');
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  async onFollowTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    try {
      toastFollowResult(await followStore.toggle(event.currentTarget.dataset.id));
    } catch (error) {
      toastFollowResult(error instanceof Error ? error : new Error(String(error)));
    }
    const ids = followStore.current();
    allRows = markFollowed(allRows, ids);
    this.setData({ groups: this.data.groups.map((group) => ({ ...group, rows: markFollowed(group.rows, ids) })) });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },
});
