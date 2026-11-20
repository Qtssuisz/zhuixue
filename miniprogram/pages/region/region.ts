import { REGIONS } from '../../data/catalog';
import { Region } from '../../models/types';
import { requestMapFocus } from '../../services/mapFocus';
import { resortRepository } from '../../services/resortRepository';
import { dayLabels, HomeRow, rankRows, regionHeadline, toHomeRow } from '../../utils/home';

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
      const resorts = (await resortRepository.listResorts(fresh)).filter((resort) => resort.region === region);
      const rows = rankRows(resorts.map(toHomeRow));
      this.setData({ rows, days: dayLabels(resorts, new Date()), headline: regionHeadline(rows) });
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
