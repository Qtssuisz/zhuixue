import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import {
  dateLine, dayLabels, homeHeadline, REGION_PREVIEW_ROWS, RegionGroup, regionGroups, toHomeRow, withBars,
} from '../../utils/home';

Page({
  data: {
    groups: [] as RegionGroup[],
    days: [] as string[],
    totalCount: 0,
    dateText: '',
    headline: '',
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
      const now = new Date();
      const resorts = await resortRepository.listResorts(fresh);
      // 目录固定顺序；全国共用一把柱状图尺子
      const rows = withBars(resorts.map(toHomeRow));
      const groups = regionGroups(rows, REGIONS, REGION_PREVIEW_ROWS);
      this.setData({
        groups,
        days: dayLabels(resorts, now),
        totalCount: rows.length,
        dateText: dateLine(now),
        headline: homeHeadline(groups),
      });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onAllTap() {
    wx.navigateTo({ url: '/pages/resorts/resorts' });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },

  /** 运营入口：长按标题进入雪况管理（权限由云函数校验）。 */
  onTitleLongPress() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },
});
