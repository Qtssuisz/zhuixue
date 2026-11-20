import { MapMarker, MapPoint } from '../../models/mapMarker';
import { Region, Resort } from '../../models/types';
import { resortRepository } from '../../services/resortRepository';
import { FORECAST_SOURCE_LABEL } from '../../utils/labels';
import { buildResortMarker, MAP_FORECAST_DAYS, regionPoints, SNOW_LEGEND } from '../../utils/mapView';
import { sumSnowfall } from '../../utils/snow';

const ALL_REGIONS = '全部';
type RegionFilter = Region | typeof ALL_REGIONS;
const REGION_FILTERS: RegionFilter[] = [ALL_REGIONS, '崇礼', '吉林', '黑龙江', '新疆'];
const SHORT_FORECAST_DAYS = 3;
/** 中国大致中心，数据加载前的初始视野 */
const INITIAL_CENTER = { latitude: 40, longitude: 108 };
const INITIAL_SCALE = 4;
/** 自动缩放时四周留白（px，上右下左）：避开顶部地区按钮、底部图例/卡片 */
const FIT_PADDING: number[] = [90, 50, 150, 50];

interface ResortCard {
  id: string;
  name: string;
  subtitle: string;
  forecastAvailable: boolean;
  snowWindowCm: number;
  snowShortCm: number;
  todayTempText: string;
  sourceText: string;
  latitude: number;
  longitude: number;
}

function toCard(resort: Resort): ResortCard {
  const available = resort.forecastSource !== 'unavailable';
  const today = resort.forecast[0];
  return {
    id: resort.id,
    name: resort.name,
    subtitle: `${resort.province} · ${resort.region} · ${resort.baseElevationM}–${resort.summitElevationM}m`,
    forecastAvailable: available,
    snowWindowCm: available ? sumSnowfall(resort.forecast, MAP_FORECAST_DAYS) : 0,
    snowShortCm: available ? sumSnowfall(resort.forecast, SHORT_FORECAST_DAYS) : 0,
    todayTempText: today ? `${today.tempMinC}° / ${today.tempMaxC}°` : '—',
    sourceText: resort.forecastAttribution ?? FORECAST_SOURCE_LABEL[resort.forecastSource],
    latitude: resort.latitude,
    longitude: resort.longitude,
  };
}

/** 页面级缓存：marker id（数组下标）→ 雪场 */
let resorts: Resort[] = [];

Page({
  data: {
    latitude: INITIAL_CENTER.latitude,
    longitude: INITIAL_CENTER.longitude,
    scale: INITIAL_SCALE,
    markers: [] as MapMarker[],
    regions: REGION_FILTERS,
    activeRegion: ALL_REGIONS as RegionFilter,
    legend: SNOW_LEGEND,
    windowDays: MAP_FORECAST_DAYS,
    shortDays: SHORT_FORECAST_DAYS,
    selected: null as ResortCard | null,
    errorText: '',
  },

  onLoad() {
    this.loadResorts();
  },

  async loadResorts() {
    try {
      resorts = await resortRepository.listResorts();
      this.setData({
        markers: resorts.map((resort, index) => buildResortMarker(resort, index)),
        errorText: '',
      });
      this.fitTo(regionPoints(resorts, null));
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    }
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: RegionFilter }>) {
    const region = event.currentTarget.dataset.region;
    this.setData({ activeRegion: region, selected: null });
    this.fitTo(regionPoints(resorts, region === ALL_REGIONS ? null : region));
  },

  fitTo(points: MapPoint[]) {
    if (points.length === 0) return;
    wx.createMapContext('map', this).includePoints({ points, padding: FIT_PADDING });
  },

  onMarkerTap(event: WechatMiniprogram.MarkerTap) {
    const resort = resorts[event.detail.markerId];
    if (!resort) return;
    this.setData({ selected: toCard(resort) });
  },

  onCloseCard() {
    this.setData({ selected: null });
  },

  onDetailTap() {
    const selected = this.data.selected;
    if (!selected) return;
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(selected.id)}` });
  },

  onNavigateTap() {
    const selected = this.data.selected;
    if (!selected) return;
    wx.openLocation({ latitude: selected.latitude, longitude: selected.longitude, name: selected.name, scale: 12 });
  },
});
