import { REGIONS } from '../../data/catalog';
import { followStore } from '../../services/followStore';
import { resortRepository } from '../../services/resortRepository';
import { toastFollowResult } from '../../utils/followUi';
import { dayLabels, HOME_WINDOW_DAYS, RegionGroup, regionGroups, markFollowed, toHomeRow, withBars } from '../../utils/home';
import { chinaToday } from '../../utils/snow';

Page({
  data: {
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
      const rows = markFollowed(withBars(resorts.map((r) => toHomeRow(r, chinaToday()))), followIds);
      this.setData({ groups: regionGroups(rows, REGIONS, null), days: dayLabels(resorts, chinaToday()), totalCount: rows.length });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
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
    this.setData({ groups: this.data.groups.map((group) => ({ ...group, rows: markFollowed(group.rows, ids) })) });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },
});
