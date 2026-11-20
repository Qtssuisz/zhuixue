import { RESORT_CATALOG } from '../../data/catalog';
import { MapPoint, MapPolygon, MapPolyline } from '../../models/mapMarker';
import { ResortTrails } from '../../models/trails';
import {
  boundsPoints, buildOverlays, describeFeature, FeatureInfo, FILTERS, legendFor, pickFeature, Selection, TrailFilter,
} from '../../utils/trailMap';
import { TRAILS } from '../data/trails';

/** 自动缩放留白（px，上右下左）：避开顶部筛选与底部信息卡 */
const FIT_PADDING: number[] = [80, 30, 160, 30];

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
    const overlays = buildOverlays(trails, this.data.filter, selection);
    this.setData({ polylines: overlays.polylines, polygons: overlays.polygons, info: describeFeature(trails, selection) });
  },

  onFilterTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: TrailFilter }>) {
    selection = null;
    this.setData({ filter: event.currentTarget.dataset.id });
    this.render();
  },

  onMapTap(event: WechatMiniprogram.MapTap) {
    if (!trails) return;
    selection = pickFeature(trails, this.data.filter, [event.detail.latitude, event.detail.longitude]);
    this.render();
  },

  onCloseInfo() {
    selection = null;
    this.render();
  },
});
