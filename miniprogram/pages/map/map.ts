import { REGIONS } from '../../data/catalog';
import { MapMarker, MapPoint } from '../../models/mapMarker';
import { Region, Resort } from '../../models/types';
import { resortRepository } from '../../services/resortRepository';
import { locationLabel } from '../../utils/labels';
import { buildResortMarker, MAP_FORECAST_DAYS, regionPoints, SNOW_LEGEND } from '../../utils/mapView';
import { shortDayLabel, sumSnowfall } from '../../utils/snow';
import { formatSnowCm, SnowCell, snowCell } from '../../utils/snowCells';

const ALL_REGIONS = '全部';
type RegionFilter = Region | typeof ALL_REGIONS;
const REGION_FILTERS: RegionFilter[] = [ALL_REGIONS, ...REGIONS];
/** 中国大致中心，数据加载前的初始视野 */
const INITIAL_CENTER = { latitude: 40, longitude: 108 };
const INITIAL_SCALE = 4;
/** 自动缩放时四周留白（px，上右下左）：避开顶部地区按钮、底部图例/卡片；左右为居中标签留出半宽 */
const FIT_PADDING: number[] = [90, 80, 150, 80];
/** 屏幕上距离小于该像素的雪场聚合为一个气泡 */
const CLUSTER_GRID_PX = 60;

interface DayCell extends SnowCell {
  day: string;
}

interface ResortCard {
  id: string;
  name: string;
  subtitle: string;
  forecastAvailable: boolean;
  snowText: string;
  cells: DayCell[];
  latitude: number;
  longitude: number;
}

function toCard(resort: Resort, now: Date): ResortCard {
  const available = resort.forecastSource !== 'unavailable';
  const today = resort.forecast[0];
  const location = locationLabel(resort.province, resort.region);
  return {
    id: resort.id,
    name: resort.name,
    subtitle: today && available ? `${location} · 今日 ${today.tempMinC}° / ${today.tempMaxC}°` : location,
    forecastAvailable: available,
    snowText: available ? formatSnowCm(sumSnowfall(resort.forecast, MAP_FORECAST_DAYS)) || '0' : '—',
    cells: available ? resort.forecast.map((day) => ({ ...snowCell(day.snowfallCm), day: shortDayLabel(day.date, now) })) : [],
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
    selected: null as ResortCard | null,
    errorText: '',
  },

  onLoad() {
    this.loadResorts();
  },

  onReady() {
    wx.createMapContext('map', this).initMarkerCluster({ enableDefaultStyle: true, zoomOnClick: true, gridSize: CLUSTER_GRID_PX });
  },

  async loadResorts() {
    try {
      resorts = await resortRepository.listResorts();
      this.renderMarkers(-1);
      this.setData({ errorText: '' });
      this.fitTo(regionPoints(resorts, null));
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    }
  },

  renderMarkers(selectedIndex: number) {
    this.setData({ markers: resorts.map((resort, index) => buildResortMarker(resort, index, index === selectedIndex)) });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: RegionFilter }>) {
    const region = event.currentTarget.dataset.region;
    this.setData({ activeRegion: region, selected: null });
    this.renderMarkers(-1);
    this.fitTo(regionPoints(resorts, region === ALL_REGIONS ? null : region));
  },

  fitTo(points: MapPoint[]) {
    if (points.length === 0) return;
    wx.createMapContext('map', this).includePoints({ points, padding: FIT_PADDING });
  },

  onMarkerTap(event: WechatMiniprogram.MarkerTap) {
    const index = event.detail.markerId;
    const resort = resorts[index];
    if (!resort) return;
    this.renderMarkers(index);
    this.setData({ selected: toCard(resort, new Date()) });
  },

  onCloseCard() {
    this.renderMarkers(-1);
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
