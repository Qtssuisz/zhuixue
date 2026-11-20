import { HOME_LAYOUT } from '../../config';
import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import { peakDay } from '../../utils/detail';
import {
  dateLine, dayLabels, headline, HeroCell, heroCells, HOME_TOP_COUNT, HOME_WINDOW_DAYS, HomeRow, rankRows,
  RegionCard, RegionTile, regionSections, regionTiles, toHomeRow,
} from '../../utils/home';
import { locationLabel } from '../../utils/labels';

interface Hero {
  row: HomeRow;
  subtitle: string;
  cells: HeroCell[];
}

Page({
  data: {
    top: [] as HomeRow[],
    tiles: [] as RegionTile[],
    layout: HOME_LAYOUT,
    hero: null as Hero | null,
    snowyRegions: [] as RegionCard[],
    quietRegions: [] as RegionTile[],
    days: [] as string[],
    totalCount: 0,
    dateText: '',
    headline: { lead: '', name: '', tail: '' },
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
      const now = new Date();
      const resorts = await resortRepository.listResorts(fresh);
      const rows = rankRows(resorts.map(toHomeRow));
      const days = dayLabels(resorts, now);
      const sections = regionSections(rows, REGIONS);
      const topRow = rows[0];
      const topResort = topRow ? resorts.find((resort) => resort.id === topRow.id) : undefined;
      const peak = topResort ? peakDay(topResort.forecast, now) : null;
      this.setData({
        top: rows.slice(0, HOME_TOP_COUNT),
        tiles: regionTiles(rows, REGIONS),
        hero: topRow && topResort && topRow.totalCm >= 1
          ? {
            row: topRow,
            subtitle: `${locationLabel(topResort.province, topResort.region)}${peak ? ` · ${peak}雪最大` : ''}`,
            cells: heroCells(topRow, days),
          }
          : null,
        snowyRegions: sections.snowy,
        quietRegions: sections.quiet,
        days,
        totalCount: rows.length,
        dateText: dateLine(now),
        headline: headline(rows),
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

  onRankingTap() {
    wx.navigateTo({ url: '/pages/ranking/ranking' });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },

  /** 运营入口：长按标题进入雪况管理（权限由云函数校验）。 */
  onTitleLongPress() {
    wx.navigateTo({ url: '/pages/admin/admin' });
  },
});
