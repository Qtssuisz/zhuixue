import { REGIONS } from '../../data/catalog';
import { RESORT_CLIMATE } from '../../data/climate';
import { MapMarker, MapPoint, MapPolygon } from '../../models/mapMarker';
import { REGION_BOUNDS, REGION_BOUNDS_COARSE } from '../../data/regionBounds';
import { Region, Resort } from '../../models/types';
import { takeMapFocus } from '../../services/mapFocus';
import { loadSatellite, saveSatellite } from '../../services/mapLayer';
import { resortRepository } from '../../services/resortRepository';
import { locationLabel } from '../../utils/labels';
import {
  buildMapMarkers, buildRegionPolygons, REGION_ID_BASE, REGION_SPLIT_SCALE, regionAt, regionPoints, SNOW_LEGEND, SNOW_WINDOWS, SnowWindow,
} from '../../utils/mapView';
import { chinaToday } from '../../utils/snow';
import { buildOutlook, OutlookGroup, snowSummary } from '../../utils/snowSummary';

/** 中国大致中心，数据加载前的初始视野 */
const INITIAL_CENTER = { latitude: 38, longitude: 104 };
const INITIAL_SCALE = 4;
/** 自动缩放时四周留白（px，上右下左）：顶部两排控件、底部色带 */
const FIT_PADDING: number[] = [140, 60, 130, 60];
const WINDOW_KEY = 'zhuixue:map_window';

interface ResortCard {
  id: string;
  name: string;
  subtitle: string;
  available: boolean;
  last24hText: string;
  outlook: OutlookGroup[];
  /** 「本季 131 cm · 往年整季平均 356 cm」 */
  seasonLine: string;
  latitude: number;
  longitude: number;
}

function toCard(resort: Resort): ResortCard {
  const available = resort.forecastSource !== 'unavailable';
  const today = resort.forecast[0];
  const location = locationLabel(resort.province, resort.region);
  const snow = snowSummary(resort, RESORT_CLIMATE[resort.id]);
  const season = [snow.seasonText !== '—' ? `本季 ${snow.seasonText} cm` : '', snow.avgText !== '—' ? `往年整季平均 ${snow.avgText} cm` : '']
    .filter(Boolean).join(' · ');
  return {
    id: resort.id,
    name: resort.name,
    subtitle: today && available ? `${location} · 今日 ${today.tempMinC}° / ${today.tempMaxC}°` : location,
    available,
    last24hText: snow.last24hText,
    outlook: available ? buildOutlook(resort.forecast, chinaToday()) : [],
    seasonLine: season,
    latitude: resort.latitude,
    longitude: resort.longitude,
  };
}

function loadWindow(): SnowWindow {
  try {
    const saved: unknown = wx.getStorageSync(WINDOW_KEY);
    return SNOW_WINDOWS.some((w) => w.id === saved) ? (saved as SnowWindow) : '5d';
  } catch {
    return '5d';
  }
}

/** 页面级缓存：marker id（下标）→ 雪场 */
let resorts: Resort[] = [];
let currentScale = INITIAL_SCALE;
let selectedIndex = -1;

Page({
  data: {
    latitude: INITIAL_CENTER.latitude,
    longitude: INITIAL_CENTER.longitude,
    scale: INITIAL_SCALE,
    markers: [] as MapMarker[],
    /** 片区填色与选中片区的边框 */
    polygons: [] as MapPolygon[],
    /** 顶部地区标签：全国 + 各地区 */
    regions: REGIONS as readonly Region[],
    /** 正在看的地区；null 为全国 */
    focusRegion: null as Region | null,
    windows: SNOW_WINDOWS,
    window: '5d' as SnowWindow,
    windowLabel: '',
    legend: SNOW_LEGEND.slice().reverse(),
    selected: null as ResortCard | null,
    errorText: '',
    satellite: false,
  },

  onLoad() {
    const window = loadWindow();
    this.setData({ satellite: loadSatellite(), window, windowLabel: SNOW_WINDOWS.find((w) => w.id === window)?.label ?? '' });
    this.loadResorts();
  },

  /** 地区页「在地图上看」通过 switchTab 跳来，带着待聚焦的地区 */
  onShow() {
    const region = takeMapFocus();
    if (region) this.focus(region);
  },

  async loadResorts() {
    try {
      resorts = await resortRepository.listResorts();
      this.setData({ errorText: '' });
      this.renderMarkers();
      this.renderRegions();
      this.fitTo(regionPoints(resorts, this.data.focusRegion));
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    }
  },

  renderMarkers() {
    this.setData({
      markers: buildMapMarkers(resorts, {
        scale: currentScale, focusRegion: this.data.focusRegion, selectedIndex, window: this.data.window, regions: REGIONS, bounds: REGION_BOUNDS_COARSE,
      }),
    });
  },

  /** 片区填色只在切换片区或时间段时重画（点数多，避免频繁传给地图） */
  renderRegions() {
    this.setData({
      polygons: buildRegionPolygons(resorts, {
        regions: REGIONS, focusRegion: this.data.focusRegion, window: this.data.window, coarse: REGION_BOUNDS_COARSE, fine: REGION_BOUNDS,
      }),
    });
  },

  fitTo(points: MapPoint[]) {
    if (points.length === 0) return;
    wx.createMapContext('map', this).includePoints({ points, padding: FIT_PADDING });
  },

  /** 看某个地区（null 为全国）：展开该地区的雪场并把镜头移过去 */
  focus(region: Region | null) {
    selectedIndex = -1;
    this.setData({ focusRegion: region, selected: null });
    if (resorts.length === 0) return;
    this.renderMarkers();
    this.renderRegions();
    this.fitTo(regionPoints(resorts, region));
  },

  onRegionChipTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    const region = event.currentTarget.dataset.region;
    this.focus(region ? (region as Region) : null);
  },

  /** 缩放跨过分层界线时重新出标记（地区气泡 ↔ 雪场） */
  onRegionChange(event: WechatMiniprogram.CustomEvent) {
    if (event.type !== 'end') return;
    wx.createMapContext('map', this).getScale({
      success: (res) => {
        const crossed = (res.scale >= REGION_SPLIT_SCALE) !== (currentScale >= REGION_SPLIT_SCALE);
        currentScale = res.scale;
        if (crossed) this.renderMarkers();
      },
    });
  },

  /** 点在某个片区范围内（没点中雪场标记时）就进入这个片区 */
  onMapTap(event: WechatMiniprogram.MapTap) {
    const { latitude, longitude } = event.detail ?? {};
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return;
    const region = regionAt(latitude, longitude, REGIONS, REGION_BOUNDS_COARSE);
    if (region && region !== this.data.focusRegion) this.focus(region);
  },

  onMarkerTap(event: WechatMiniprogram.MarkerTap) {
    const id = Number(event.detail.markerId);
    if (id >= REGION_ID_BASE) {
      const region = REGIONS[id - REGION_ID_BASE];
      if (region) this.focus(region);
      return;
    }
    const resort = resorts[id];
    if (!resort) return;
    selectedIndex = id;
    this.renderMarkers();
    this.setData({ selected: toCard(resort) });
  },

  onWindowTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { window: SnowWindow }>) {
    const window = event.currentTarget.dataset.window;
    if (window === this.data.window) return;
    try {
      wx.setStorageSync(WINDOW_KEY, window);
    } catch {
      // 记不住只影响下次打开的默认值
    }
    this.setData({ window, windowLabel: SNOW_WINDOWS.find((w) => w.id === window)?.label ?? '' });
    this.renderMarkers();
    this.renderRegions();
  },

  onLayerTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { satellite: boolean }>) {
    const satellite = event.currentTarget.dataset.satellite === true;
    if (satellite === this.data.satellite) return;
    saveSatellite(satellite);
    this.setData({ satellite });
  },

  onCloseCard() {
    selectedIndex = -1;
    this.renderMarkers();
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
