import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import { dayLabels, HOME_WINDOW_DAYS, RegionGroup, regionGroups, toHomeRow, withBars } from '../../utils/home';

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
      const resorts = await resortRepository.listResorts(fresh);
      const rows = withBars(resorts.map(toHomeRow));
      this.setData({ groups: regionGroups(rows, REGIONS, null), days: dayLabels(resorts, new Date()), totalCount: rows.length });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },
});
