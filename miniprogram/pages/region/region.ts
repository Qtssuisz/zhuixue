import { REGIONS } from '../../data/catalog';
import { Region } from '../../models/types';
import { requestMapFocus } from '../../services/mapFocus';
import { resortRepository } from '../../services/resortRepository';
import { dayLabels, HOME_WINDOW_DAYS, HomeRow, regionSummary, toHomeRow, withBars } from '../../utils/home';

function parseRegion(value: string | undefined): Region | null {
  const name = value ? decodeURIComponent(value) : '';
  return REGIONS.find((region) => region === name) ?? null;
}

Page({
  data: {
    region: '' as Region | '',
    rows: [] as HomeRow[],
    days: [] as string[],
    headline: '',
    loading: true,
    errorText: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    const region = parseRegion(query.name);
    if (!region) {
      this.setData({ loading: false, errorText: '没有找到这个地区' });
      return;
    }
    this.setData({ region });
    wx.setNavigationBarTitle({ title: region });
    this.load(false);
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(fresh: boolean): Promise<void> {
    const region = this.data.region;
    if (!region) return;
    this.setData({ errorText: '' });
    try {
      const all = await resortRepository.listResorts(fresh);
      const resorts = all.filter((resort) => resort.region === region);
      // 用全国同一把尺子，柱高与首页、榜单可直接比较
      // 目录固定顺序，不按雪量排序
      const rows = withBars(all.map(toHomeRow)).filter((row) => row.region === region);
      this.setData({ rows, days: dayLabels(resorts, new Date()), headline: `未来 ${HOME_WINDOW_DAYS} 天：${regionSummary(rows)}` });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onMapTap() {
    const region = this.data.region;
    if (!region) return;
    requestMapFocus(region);
    wx.switchTab({ url: '/pages/map/map' });
  },
});
