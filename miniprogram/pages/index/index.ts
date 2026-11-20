import { ForecastSource, Region, Resort } from '../../models/types';
import { SHOW_FACILITY_STATUS } from '../../config';
import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import { visibleConditions } from '../../utils/conditions';
import { FORECAST_SOURCE_LABEL, locationLabel, POWDER_LABEL } from '../../utils/labels';
import { countOpen, powderLevel, PowderLevel, sumSnowfall } from '../../utils/snow';

const FORECAST_WINDOW_DAYS = 5;
const ALL_REGIONS = '全部';
type RegionFilter = Region | typeof ALL_REGIONS;
const REGION_FILTERS: RegionFilter[] = [ALL_REGIONS, ...REGIONS];

interface ResortCard {
  id: string;
  name: string;
  region: Region;
  subtitle: string;
  /** 仅运营录入的真实雪况才有值 */
  conditions: { snowfall24hCm: number; snowDepthCm: number } | null;
  upcomingSnowCm: number;
  liftsText: string;
  powder: PowderLevel;
  powderText: string;
  forecastAvailable: boolean;
}

function toCard(resort: Resort): ResortCard {
  const upcoming = sumSnowfall(resort.forecast, FORECAST_WINDOW_DAYS);
  const lifts = countOpen(resort.lifts);
  const powder = powderLevel(upcoming);
  return {
    id: resort.id,
    name: resort.name,
    region: resort.region,
    subtitle: locationLabel(resort.province, resort.region),
    conditions: visibleConditions(resort),
    upcomingSnowCm: upcoming,
    liftsText: `${lifts.open}/${lifts.total}`,
    powder,
    powderText: POWDER_LABEL[powder],
    forecastAvailable: resort.forecastSource !== 'unavailable',
  };
}

/** 汇总列表的数据来源，例如「和风天气」或「和风天气 · 2 个雪场预报暂不可用」。 */
function describeSources(resorts: readonly Resort[]): string {
  const counts = new Map<ForecastSource, number>();
  resorts.forEach((resort) => counts.set(resort.forecastSource, (counts.get(resort.forecastSource) ?? 0) + 1));
  const parts: string[] = [];
  if (counts.has('qweather')) parts.push(FORECAST_SOURCE_LABEL.qweather);
  if (counts.has('demo')) parts.push(FORECAST_SOURCE_LABEL.demo);
  const unavailable = counts.get('unavailable') ?? 0;
  if (unavailable > 0) parts.push(`${unavailable} 个雪场预报暂不可用`);
  return parts.join(' · ');
}

let allCards: ResortCard[] = [];

Page({
  data: {
    regions: REGION_FILTERS,
    activeRegion: ALL_REGIONS as RegionFilter,
    cards: [] as ResortCard[],
    loading: true,
    errorText: '',
    windowDays: FORECAST_WINDOW_DAYS,
    sourceText: '',
    showFacilityStatus: SHOW_FACILITY_STATUS,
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
      const resorts = await resortRepository.listResorts();
      this.setData({ sourceText: describeSources(resorts) });
      allCards = resorts.map(toCard).sort((a, b) => b.upcomingSnowCm - a.upcomingSnowCm);
      this.applyFilter(this.data.activeRegion);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.setData({ errorText: `加载失败：${message}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  applyFilter(region: RegionFilter) {
    const cards = region === ALL_REGIONS ? allCards : allCards.filter((card) => card.region === region);
    this.setData({ activeRegion: region, cards });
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
