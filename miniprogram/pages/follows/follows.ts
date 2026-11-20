import { followStore } from '../../services/followStore';
import { resortRepository } from '../../services/resortRepository';
import { toastFollowResult } from '../../utils/followUi';
import { dateLine, dayLabels, followedRows, followsHeadline, HomeRow, toHomeRow, withBars } from '../../utils/home';
import { chinaToday } from '../../utils/snow';

/** 全部雪场行（含全国统一尺子的柱状图），关注变化时只需重新筛选 */
let allRows: HomeRow[] = [];

Page({
  data: {
    rows: [] as HomeRow[],
    days: [] as string[],
    dateText: '',
    headline: '',
    loading: true,
    errorText: '',
  },

  onLoad() {
    this.load(false);
  },

  /** 从其他页面返回时，关注可能已变化 */
  onShow() {
    if (allRows.length > 0) this.refreshFollowed();
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(fresh: boolean): Promise<void> {
    this.setData({ errorText: '' });
    try {
      const now = chinaToday();
      const [resorts] = await Promise.all([resortRepository.listResorts(fresh), followStore.load()]);
      allRows = withBars(resorts.map((r) => toHomeRow(r, now)));
      this.setData({ days: dayLabels(resorts, now), dateText: dateLine(now) });
      this.refreshFollowed();
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  refreshFollowed() {
    const rows = followedRows(allRows, followStore.current());
    this.setData({ rows, headline: followsHeadline(rows) });
  },

  async onFollowTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    try {
      toastFollowResult(await followStore.toggle(event.currentTarget.dataset.id));
    } catch (error) {
      toastFollowResult(error instanceof Error ? error : new Error(String(error)));
    }
    this.refreshFollowed();
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onBrowseTap() {
    wx.switchTab({ url: '/pages/index/index' });
  },

  /** 运营入口：长按标题进入雪况管理（权限由云函数校验）。 */
  onTitleLongPress() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },
});
