import { RESORT_CATALOG } from '../../data/catalog';
import { MapPoint, MapPolygon, MapPolyline } from '../../models/mapMarker';
import { ResortTrails } from '../../models/trails';
import {
  boundsPoints, buildOverlays, describeFeature, featurePoints, FeatureInfo, FILTERS, legendFor, pickFeature, Selection, tapToleranceM,
  TrailFilter,
} from '../../utils/trailMap';
import { loadSatellite, saveSatellite } from '../../services/mapLayer';
import { TRAILS } from '../data/trails';

/** 自动缩放留白（px，上右下左）：避开顶部筛选与底部信息卡 */
const FIT_PADDING: number[] = [80, 30, 160, 30];
/** 对准选中雪道时的留白：底部多留给信息卡 */
const FOCUS_PADDING: number[] = [110, 50, 200, 50];
/** 取不到当前缩放时按初始缩放估算 */
const DEFAULT_SCALE = 14;

let trails: ResortTrails | null = null;
let selection: Selection = null;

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
    wx.setNavigationBarTitle({ title: `${resort.shortName} · 雪道图` });
    const points = boundsPoints(found);
    this.setData({ legend: legendFor(found), center: points[0] });
    this.render();
  },

  onReady() {
    if (!trails) return;
    wx.createMapContext('trailmap', this).includePoints({ points: boundsPoints(trails), padding: FIT_PADDING });
  },

  render() {
    if (!trails) return;
    const overlays = buildOverlays(trails, this.data.filter, selection, this.data.satellite);
    this.setData({ polylines: overlays.polylines, polygons: overlays.polygons, info: describeFeature(trails, selection) });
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
    const map = wx.createMapContext('trailmap', this);
    const pick = (scale: number) => {
      // 真机手指比模拟器鼠标粗得多：容差按当前缩放换算成约 24px
      selection = pickFeature(current, this.data.filter, [latitude, longitude], tapToleranceM(scale, latitude));
      this.render();
      const points = featurePoints(current, selection);
      if (points.length > 0) map.includePoints({ points, padding: FOCUS_PADDING });
    };
    map.getScale({ success: (res) => pick(res.scale), fail: () => pick(DEFAULT_SCALE) });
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
    this.render();
  },
});
