import { RESORT_CATALOG } from '../../data/catalog';
import { MapPoint, MapPolygon, MapPolyline } from '../../models/mapMarker';
import { ResortTrails } from '../../models/trails';
import {
  boundsPoints, buildOverlays, describeFeature, featurePoints, FeatureInfo, FILTERS, highlightSlots, legendFor, pickFeature, Selection, tapToleranceM,
  TrailFilter,
} from '../../utils/trailMap';
import { loadSatellite, saveSatellite } from '../../services/mapLayer';
import { TRAILS } from '../data/trails';

/** 自动缩放留白（px，上右下左）：避开顶部筛选与底部信息卡 */
const FIT_PADDING: number[] = [80, 30, 160, 30];
/** 对准选中雪道时的留白：底部多留给信息卡 */
const FOCUS_PADDING: number[] = [110, 50, 200, 50];
/** 初始缩放；之后以 regionchange 回报的为准 */
const DEFAULT_SCALE = 14;

let trails: ResortTrails | null = null;
let selection: Selection = null;
/** 当前缩放，随 regionchange 更新；点击时直接用，避免每次异步 getScale */
let currentScale = DEFAULT_SCALE;

Page({
  data: {
    filters: FILTERS,
    filter: 'all' as TrailFilter,
    polylines: [] as MapPolyline[],
    polygons: [] as MapPolygon[],
    legend: [] as { label: string; color: string; dotted: boolean }[],
    info: null as FeatureInfo | null,
    center: { latitude: 40, longitude: 115 } as MapPoint,
    errorText: '',
    satellite: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id ? decodeURIComponent(query.id) : '';
    const found = TRAILS[id];
    const resort = RESORT_CATALOG.find((r) => r.id === id);
    if (!found || !resort) {
      this.setData({ errorText: '这个雪场暂无雪道数据' });
      return;
    }
    trails = found;
    this.setData({ satellite: loadSatellite() });
    selection = null;
    currentScale = DEFAULT_SCALE;
    wx.setNavigationBarTitle({ title: `${resort.shortName} · 雪道图` });
    const points = boundsPoints(found);
    this.setData({ legend: legendFor(found), center: points[0] });
    this.render();
  },

  onReady() {
    if (!trails) return;
    wx.createMapContext('trailmap', this).includePoints({ points: boundsPoints(trails), padding: FIT_PADDING });
  },

  /** 全量重画：只在进入、切换筛选或底图时用 */
  render() {
    if (!trails) return;
    const overlays = buildOverlays(trails, this.data.filter, this.data.satellite);
    const slots = highlightSlots(trails, selection);
    overlays.polylines[overlays.polylines.length - 1] = slots.line;
    overlays.polygons[overlays.polygons.length - 1] = slots.polygon;
    this.setData({ polylines: overlays.polylines, polygons: overlays.polygons, info: describeFeature(trails, selection) });
  },

  /** 选中变化：只更新两个高亮槽和信息卡 */
  renderSelection() {
    if (!trails) return;
    const slots = highlightSlots(trails, selection);
    this.setData({
      [`polylines[${this.data.polylines.length - 1}]`]: slots.line,
      [`polygons[${this.data.polygons.length - 1}]`]: slots.polygon,
      info: describeFeature(trails, selection),
    });
  },

  /** 缩放结束时（type 为 end，detail 带 scale）记下当前缩放 */
  onRegionChange(event: WechatMiniprogram.CustomEvent<{ scale?: number }>) {
    if (event.type === 'end' && typeof event.detail.scale === 'number') currentScale = event.detail.scale;
  },

  onFilterTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: TrailFilter }>) {
    selection = null;
    this.setData({ filter: event.currentTarget.dataset.id });
    this.render();
  },

  onMapTap(event: WechatMiniprogram.MapTap) {
    const current = trails;
    const { latitude, longitude } = event.detail ?? {};
    if (!current || typeof latitude !== 'number' || typeof longitude !== 'number') return;
    // 真机手指比模拟器鼠标粗得多：容差按当前缩放换算成约 24px
    const next = pickFeature(current, this.data.filter, [latitude, longitude], tapToleranceM(currentScale, latitude));
    if (next === null && selection === null) return;
    selection = next;
    this.renderSelection();
    const points = featurePoints(current, selection);
    if (points.length > 0) wx.createMapContext('trailmap', this).includePoints({ points, padding: FOCUS_PADDING });
  },

  onLayerTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { satellite: boolean }>) {
    const satellite = event.currentTarget.dataset.satellite === true;
    if (satellite === this.data.satellite) return;
    saveSatellite(satellite);
    this.setData({ satellite });
    this.render();
  },

  onCloseInfo() {
    selection = null;
    this.renderSelection();
  },
});
