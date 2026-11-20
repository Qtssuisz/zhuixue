import { SHOW_FACILITY_STATUS } from '../../config';
import { FacilityStatus, Resort } from '../../models/types';
import { conditionsClient, resortRepository, ResortNotFoundError } from '../../services/resortRepository';
import { visibleConditions } from '../../utils/conditions';
import { CONDITIONS_SOURCE_LABEL, DIFFICULTY_LABEL, FORECAST_SOURCE_LABEL, locationLabel, POWDER_LABEL, STATUS_LABEL } from '../../utils/labels';
import { isForecastStale } from '../../utils/forecast';
import { formatUpdatedAt } from '../../utils/form';
import { countOpen, dayLabel, powderLevel, sumSnowfall } from '../../utils/snow';

type TabKey = 'forecast' | 'webcam' | 'status';
const ALL_TABS: { key: TabKey; label: string }[] = [
  { key: 'forecast', label: '预报' },
  { key: 'webcam', label: '摄像头' },
  { key: 'status', label: '缆车雪道' },
];
const TABS = ALL_TABS.filter((tab) => SHOW_FACILITY_STATUS || tab.key !== 'status');
const BAR_MAX_HEIGHT_RPX = 200;
const BAR_MIN_HEIGHT_RPX = 4;

interface ForecastBar {
  date: string;
  label: string;
  snowfallCm: number;
  heightRpx: number;
  tempText: string;
  windKmh: number;
}

interface StatusRow {
  id: string;
  name: string;
  tag: string;
  status: FacilityStatus;
  statusText: string;
}

interface ResortView {
  name: string;
  subtitle: string;
  /** 仅运营录入的真实雪况才有值 */
  conditions: { snowDepthCm: number; snowfall24hCm: number } | null;
  snow3dCm: number;
  snow7dCm: number;
  powderText: string;
  liftsText: string;
  trailsText: string;
  conditionsText: string;
  latitude: number;
  longitude: number;
  forecastAvailable: boolean;
  forecastSourceText: string;
}

function buildBars(resort: Resort, today: Date): ForecastBar[] {
  const maxSnow = Math.max(1, ...resort.forecast.map((day) => day.snowfallCm));
  return resort.forecast.map((day) => ({
    date: day.date,
    label: dayLabel(day.date, today),
    snowfallCm: day.snowfallCm,
    heightRpx: Math.max(BAR_MIN_HEIGHT_RPX, Math.round((day.snowfallCm / maxSnow) * BAR_MAX_HEIGHT_RPX)),
    tempText: `${day.tempMinC}°/${day.tempMaxC}°`,
    windKmh: day.windKmh,
  }));
}

/** 「天气数据：和风天气 · 今天 14:05 更新」；超过 3 小时未更新时提示可能已过期 */
function describeForecastSource(resort: Resort, now: Date): string {
  const source = resort.forecastAttribution ?? FORECAST_SOURCE_LABEL[resort.forecastSource];
  if (!resort.forecastUpdatedAt) return source;
  const stale = isForecastStale(resort.forecastUpdatedAt, now) ? '（可能已过期）' : '';
  return `${source} · ${formatUpdatedAt(resort.forecastUpdatedAt, now)} 更新${stale}`;
}

function buildView(resort: Resort): ResortView {
  const lifts = countOpen(resort.lifts);
  const trails = countOpen(resort.trails);
  const snow7d = sumSnowfall(resort.forecast, 7);
  return {
    name: resort.name,
    subtitle: locationLabel(resort.province, resort.region),
    conditions: visibleConditions(resort),
    snow3dCm: sumSnowfall(resort.forecast, 3),
    snow7dCm: snow7d,
    powderText: POWDER_LABEL[powderLevel(snow7d)],
    liftsText: `${lifts.open}/${lifts.total}`,
    trailsText: `${trails.open}/${trails.total}`,
    conditionsText: resort.conditionsUpdatedAt
      ? `${CONDITIONS_SOURCE_LABEL.live} · ${formatUpdatedAt(resort.conditionsUpdatedAt, new Date())} 更新`
      : '',
    latitude: resort.latitude,
    longitude: resort.longitude,
    forecastAvailable: resort.forecastSource !== 'unavailable',
    forecastSourceText: describeForecastSource(resort, new Date()),
  };
}

Page({
  data: {
    tabs: TABS,
    showFacilityStatus: SHOW_FACILITY_STATUS,
    activeTab: 'forecast' as TabKey,
    loading: true,
    errorText: '',
    view: null as ResortView | null,
    bars: [] as ForecastBar[],
    lifts: [] as StatusRow[],
    trails: [] as StatusRow[],
    webcams: [] as Resort['webcams'],
    isAdmin: false,
    resortId: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id;
    if (!id) {
      this.setData({ loading: false, errorText: '缺少雪场参数' });
      return;
    }
    this.setData({ resortId: decodeURIComponent(id) });
    this.loadResort();
    this.loadIdentity();
  },

  async loadIdentity() {
    if (!conditionsClient) return;
    try {
      const identity = await conditionsClient.whoami();
      this.setData({ isAdmin: identity.isAdmin });
    } catch (error) {
      console.error('[conditions] whoami failed', error);
    }
  },

  async loadResort() {
    try {
      const resort = await resortRepository.getResort(this.data.resortId);
      wx.setNavigationBarTitle({ title: resort.name });
      this.setData({
        view: buildView(resort),
        bars: buildBars(resort, new Date()),
        lifts: resort.lifts.map((lift) => ({
          id: lift.id, name: lift.name, tag: '缆车', status: lift.status, statusText: STATUS_LABEL[lift.status],
        })),
        trails: resort.trails.map((trail) => ({
          id: trail.id, name: trail.name, tag: DIFFICULTY_LABEL[trail.difficulty],
          status: trail.status, statusText: STATUS_LABEL[trail.status],
        })),
        webcams: resort.webcams,
      });
    } catch (error) {
      const text = error instanceof ResortNotFoundError ? '没有找到这个雪场' : `加载失败：${String(error)}`;
      this.setData({ errorText: text });
    } finally {
      this.setData({ loading: false });
    }
  },

  onEditTap() {
    wx.navigateTo({
      url: `/pages/admin/admin?id=${encodeURIComponent(this.data.resortId)}`,
      events: { saved: () => this.loadResort() },
    });
  },

  onTabTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { key: TabKey }>) {
    this.setData({ activeTab: event.currentTarget.dataset.key });
  },

  onNavigateTap() {
    const view = this.data.view;
    if (!view) return;
    wx.openLocation({ latitude: view.latitude, longitude: view.longitude, name: view.name, scale: 12 });
  },

  onShareAppMessage() {
    const view = this.data.view;
    return { title: view && view.forecastAvailable ? `${view.name} 未来7天降雪约 ${view.snow7dCm}cm` : '追雪' };
  },
});
