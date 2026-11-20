import { REGIONS } from '../../data/catalog';
import { Region } from '../../models/types';
import { resortRepository } from '../../services/resortRepository';
import { dateLine, dayLabels, headline, HOME_WINDOW_DAYS, HomeRow, rankRows, toHomeRow } from '../../utils/home';

const ALL_REGIONS = '全部';
type RegionFilter = Region | typeof ALL_REGIONS;
const REGION_FILTERS: RegionFilter[] = [ALL_REGIONS, ...REGIONS];

let allRows: HomeRow[] = [];

Page({
  data: {
    regions: REGION_FILTERS,
    activeRegion: ALL_REGIONS as RegionFilter,
    rows: [] as HomeRow[],
    days: [] as string[],
    dateText: '',
    headline: { lead: '', name: '', tail: '' },
    windowDays: HOME_WINDOW_DAYS,
    loading: true,
    errorText: '',
  },

  onLoad() {
    this.loadResorts();
  },

  onPullDownRefresh() {
    this.loadResorts().finally(() => wx.stopPullDownRefresh());
  },

  async loadResorts(): Promise<void> {
    this.setData({ errorText: '' });
    try {
      const now = new Date();
      const resorts = await resortRepository.listResorts();
      allRows = rankRows(resorts.map(toHomeRow));
      this.setData({ days: dayLabels(resorts, now), dateText: dateLine(now), headline: headline(allRows) });
      this.applyFilter(this.data.activeRegion);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setData({ errorText: `加载失败：${message}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  applyFilter(region: RegionFilter) {
    const rows = region === ALL_REGIONS ? allRows : allRows.filter((row) => row.region === region);
    this.setData({ activeRegion: region, rows });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: RegionFilter }>) {
    this.applyFilter(event.currentTarget.dataset.region);
  },

  /** 运营入口：长按标题进入雪况管理（权限由云函数校验）。 */
  onTitleLongPress() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },
});
