import { resortRepository } from '../../services/resortRepository';
import { dayLabels, HOME_WINDOW_DAYS, HomeRow, rankRows, toHomeRow, withBars } from '../../utils/home';

Page({
  data: {
    rows: [] as HomeRow[],
    days: [] as string[],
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
      this.setData({ rows: withBars(rankRows(resorts.map(toHomeRow))), days: dayLabels(resorts, new Date()) });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },
});
