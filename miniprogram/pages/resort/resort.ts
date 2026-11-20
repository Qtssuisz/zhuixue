import { SHOW_FACILITY_STATUS } from '../../config';
import { FacilityStatus, Resort } from '../../models/types';
import { conditionsClient, resortRepository, ResortNotFoundError } from '../../services/resortRepository';
import { visibleConditions } from '../../utils/conditions';
import { buildBars, ForecastBar, peakDay } from '../../utils/detail';
import { isForecastStale } from '../../utils/forecast';
import { formatUpdatedAt } from '../../utils/form';
import { DIFFICULTY_LABEL, FORECAST_SOURCE_LABEL, locationLabel, STATUS_LABEL } from '../../utils/labels';
import { sumSnowfall } from '../../utils/snow';
import { formatSnowCm } from '../../utils/snowCells';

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
  forecastAvailable: boolean;
  snow5Text: string;
  snow7Text: string;
  peakText: string;
  conditions: { snowDepthCm: number; snowfall24hCm: number } | null;
  conditionsText: string;
  sourceText: string;
  latitude: number;
  longitude: number;
}

/** 「天气数据：和风天气 · 今天 14:05 更新」；超过 3 小时未更新时提示可能已过期 */
function describeSource(resort: Resort, now: Date): string {
  const source = resort.forecastAttribution ?? FORECAST_SOURCE_LABEL[resort.forecastSource];
  if (!resort.forecastUpdatedAt) return source;
  const stale = isForecastStale(resort.forecastUpdatedAt, now) ? '（可能已过期）' : '';
  return `${source} · ${formatUpdatedAt(resort.forecastUpdatedAt, now)} 更新${stale}`;
}

function buildView(resort: Resort, now: Date): ResortView {
  const available = resort.forecastSource !== 'unavailable';
  const today = resort.forecast[0];
  const location = locationLabel(resort.province, resort.region);
  return {
    name: resort.name,
    subtitle: today && available ? `${location} · 今日 ${today.tempMinC}° / ${today.tempMaxC}°` : location,
    forecastAvailable: available,
    snow5Text: available ? formatSnowCm(sumSnowfall(resort.forecast, 5)) || '0' : '—',
    snow7Text: available ? formatSnowCm(sumSnowfall(resort.forecast, 7)) || '0' : '—',
    peakText: (available && peakDay(resort.forecast, now)) || '无',
    conditions: visibleConditions(resort),
    conditionsText: resort.conditionsUpdatedAt ? `雪场实况 · ${formatUpdatedAt(resort.conditionsUpdatedAt, now)} 更新` : '',
    sourceText: describeSource(resort, now),
    latitude: resort.latitude,
    longitude: resort.longitude,
  };
}

Page({
  data: {
    loading: true,
    errorText: '',
    view: null as ResortView | null,
    bars: [] as ForecastBar[],
    lifts: [] as StatusRow[],
    trails: [] as StatusRow[],
    showFacilityStatus: SHOW_FACILITY_STATUS,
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
      const now = new Date();
      const resort = await resortRepository.getResort(this.data.resortId);
      wx.setNavigationBarTitle({ title: resort.shortName });
      this.setData({
        view: buildView(resort, now),
        bars: buildBars(resort.forecast, now),
        lifts: resort.lifts.map((lift) => ({
          id: lift.id, name: lift.name, tag: '缆车', status: lift.status, statusText: STATUS_LABEL[lift.status],
        })),
        trails: resort.trails.map((trail) => ({
          id: trail.id, name: trail.name, tag: DIFFICULTY_LABEL[trail.difficulty],
          status: trail.status, statusText: STATUS_LABEL[trail.status],
        })),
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

  onNavigateTap() {
    const view = this.data.view;
    if (!view) return;
    wx.openLocation({ latitude: view.latitude, longitude: view.longitude, name: view.name, scale: 12 });
  },

  onShareAppMessage() {
    const view = this.data.view;
    return { title: view && view.forecastAvailable ? `${view.name} 未来5天降雪约 ${view.snow5Text}cm` : '追雪' };
  },
});
