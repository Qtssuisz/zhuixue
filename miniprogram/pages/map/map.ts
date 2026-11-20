import { MapMarker, MapPoint } from '../../models/mapMarker';
import { Region, Resort } from '../../models/types';
import { takeMapFocus } from '../../services/mapFocus';
import { resortRepository } from '../../services/resortRepository';
import { locationLabel } from '../../utils/labels';
import { buildResortMarker, MAP_FORECAST_DAYS, regionPoints, SNOW_LEGEND } from '../../utils/mapView';
import { chinaToday, shortDayLabel, sumSnowfall } from '../../utils/snow';
import { barScale, MiniBar, miniBars } from '../../utils/snowBars';
import { formatSnowTotal } from '../../utils/snowCells';
import { loadSatellite, saveSatellite } from '../../services/mapLayer';

/** 中国大致中心，数据加载前的初始视野 */
const INITIAL_CENTER = { latitude: 40, longitude: 108 };
const INITIAL_SCALE = 4;
/** 自动缩放时四周留白（px，上右下左）：避开顶部地区标签、底部图例/卡片；左右为居中标签留出半宽 */
const FIT_PADDING: number[] = [90, 80, 150, 80];
/** 屏幕上距离小于该像素的雪场聚合为一个气泡 */
const CLUSTER_GRID_PX = 60;

interface DayBar extends MiniBar {
  day: string;
}

interface ResortCard {
  id: string;
  name: string;
  subtitle: string;
  forecastAvailable: boolean;
  snowText: string;
  bars: DayBar[];
  latitude: number;
  longitude: number;
}

/** 地图卡片里逐日柱状图显示几天（今天起） */
const MAP_BAR_DAYS = 7;

function toCard(resort: Resort, now: Date, scaleCm: number): ResortCard {
  const available = resort.forecastSource !== 'unavailable';
  const today = resort.forecast[0];
  const location = locationLabel(resort.province, resort.region);
  return {
    id: resort.id,
    name: resort.name,
    subtitle: today && available ? `${location} · 今日 ${today.tempMinC}° / ${today.tempMaxC}°` : location,
    forecastAvailable: available,
    snowText: available ? formatSnowTotal(sumSnowfall(resort.forecast, MAP_FORECAST_DAYS)) : '—',
    bars: available
      ? miniBars(resort.forecast.slice(0, MAP_BAR_DAYS).map((day) => day.snowfallCm), scaleCm).map((bar, i) => ({ ...bar, day: shortDayLabel(resort.forecast[i].date, now) }))
      : [],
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
    /** 从地区页跳来时聚焦的地区；null 为全国 */
    focusRegion: null as Region | null,
    legend: SNOW_LEGEND,
    windowDays: MAP_FORECAST_DAYS,
    selected: null as ResortCard | null,
    errorText: '',
    satellite: false,
  },

  onLoad() {
    this.setData({ satellite: loadSatellite() });
    this.loadResorts();
  },

  /** 地区页「在地图上看」通过 switchTab 跳来，带着待聚焦的地区 */
  onShow() {
    const region = takeMapFocus();
    if (!region) return;
    this.setData({ focusRegion: region, selected: null });
    if (resorts.length > 0) {
      this.renderMarkers(-1);
      this.fitTo(regionPoints(resorts, region));
    }
  },

  onReady() {
    wx.createMapContext('map', this).initMarkerCluster({ enableDefaultStyle: true, zoomOnClick: true, gridSize: CLUSTER_GRID_PX });
  },

  async loadResorts() {
    try {
      resorts = await resortRepository.listResorts();
      this.renderMarkers(-1);
      this.setData({ errorText: '' });
      this.fitTo(regionPoints(resorts, this.data.focusRegion));
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    }
  },

  renderMarkers(selectedIndex: number) {
    this.setData({ markers: resorts.map((resort, index) => buildResortMarker(resort, index, index === selectedIndex)) });
  },

  onClearFocus() {
    this.setData({ focusRegion: null, selected: null });
    this.renderMarkers(-1);
    this.fitTo(regionPoints(resorts, null));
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
    // 与列表页相同的全国尺子
    const scale = barScale(resorts.flatMap((item) => item.forecast.slice(0, MAP_BAR_DAYS).map((day) => day.snowfallCm)));
    this.setData({ selected: toCard(resort, chinaToday(), scale) });
  },

  onLayerTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { satellite: boolean }>) {
    const satellite = event.currentTarget.dataset.satellite === true;
    if (satellite === this.data.satellite) return;
    saveSatellite(satellite);
    this.setData({ satellite });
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
