import { RESORT_CATALOG } from '../../data/catalog';
import { MapMarker, MapPoint, MapPolygon, MapPolyline } from '../../models/mapMarker';
import { ResortTrails } from '../../models/trails';
import {
  boundsPoints, buildOverlays, labelSources, layoutLabels, isComfortablyVisible, sameSelection, slotOf, LABEL_MIN_SCALE, describeFeature, featurePoints, FeatureInfo, FILTERS, highlightSlots, legendFor, lineStyleFor, pickFeature, Selection, tapToleranceM,
  terrainBounds, TrailFilter,
} from '../../utils/trailMap';
import { loadSatellite, loadTerrain, saveSatellite, saveTerrain } from '../../services/mapLayer';
import { TERRAIN } from '../data/terrain';
import { labelImage } from '../../services/labelImages';
import { cloudImageUrl } from '../../services/cloudImages';
import { TRAILS } from '../data/trails';

/** 自动缩放留白（px，上右下左）：避开顶部筛选与底部信息卡 */
const FIT_PADDING: number[] = [80, 30, 160, 30];
/** 对准选中雪道时的留白：底部多留给信息卡 */
const FOCUS_PADDING: number[] = [110, 50, 200, 50];
/** 初始缩放；之后以 regionchange 回报的为准 */
const DEFAULT_SCALE = 14;
/** 镜头动画大约时长，之后再读缩放 */
const SCALE_SETTLE_MS = 600;

let trails: ResortTrails | null = null;
let selection: Selection = null;
let resortId = '';
/** 当前标签对应的要素（marker id = 下标） */
let labelTargets: Selection[] = [];
/** 标签生成是异步的：每次重建换一个令牌，过期结果直接丢弃 */
let labelToken = 0;
/** 上次排版时的缩放；缩放变化够大才重排（字距按米算，随缩放变） */
let labelScale = 0;
const RELAYOUT_SCALE_STEP = 0.25;
/** 当前线条样式档位（随缩放变细变淡） */
let lineBucket = 0;
/** 地图当前旋转角（度，顺时针）；转动超过这个角度就重排名字 */
let currentRotate = 0;
/** 自己识别的轻点：起点与时间；以及最近一次由轻点完成的选择时间（用来忽略随后的 tap） */
let touchStart: { x: number; y: number; at: number } | null = null;
let lastQuickTapAt = 0;
const QUICK_TAP_MS = 350;
const QUICK_TAP_MOVE_PX = 10;
const QUICK_TAP_DEDUPE_MS = 700;
const RELAYOUT_ROTATE_DEG = 8;
/** 地形贴图加载令牌：快速切换开关 / 底图时只认最后一次 */
let terrainToken = 0;
const TERRAIN_OVERLAY_ID = 1;

/**
 * miniprogram-api-typings 把图片图层 id 声明成 string，但基础库实际要求 Number
 * （实测：「parameter.id should be Number instead of String」）。按真实签名包一层，只在这里转换类型。
 */
interface GroundOverlayApi {
  addGroundOverlay(option: Omit<WechatMiniprogram.AddGroundOverlayOption, 'id'> & { id: number }): void;
  removeGroundOverlay(option: Omit<WechatMiniprogram.RemoveGroundOverlayOption, 'id'> & { id: number }): void;
}
const groundOverlays = (map: WechatMiniprogram.MapContext): GroundOverlayApi => map as unknown as GroundOverlayApi;
/** 当前缩放，随 regionchange 更新；点击时直接用，避免每次异步 getScale */
let currentScale = DEFAULT_SCALE;

Page({
  data: {
    filters: FILTERS,
    filter: 'all' as TrailFilter,
    polylines: [] as MapPolyline[],
    polygons: [] as MapPolygon[],
    /** 雪道 / 缆车名称标签，放大到 LABEL_MIN_SCALE 才有 */
    markers: [] as MapMarker[],
    legend: [] as { label: string; color: string; dotted: boolean }[],
    info: null as FeatureInfo | null,
    center: { latitude: 40, longitude: 115 } as MapPoint,
    errorText: '',
    satellite: false,
    /** 地图初始朝向（正北朝上）；用户手势旋转后不再通过它改 */
    mapRotate: 0,
    /** 本雪场有地形贴图 */
    terrainAvailable: false,
    terrain: true,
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
    resortId = id;
    this.setData({ terrainAvailable: TERRAIN[id] !== undefined, terrain: loadTerrain() });
    this.setData({ satellite: loadSatellite() });
    selection = null;
    currentScale = DEFAULT_SCALE;
    currentRotate = 0;
    wx.setNavigationBarTitle({ title: `${resort.shortName} · 雪道图` });
    const points = boundsPoints(found);
    this.setData({ legend: legendFor(found), center: points[0] });
    this.render();
  },

  onReady() {
    if (!trails) return;
    wx.createMapContext('trailmap', this).includePoints({
      points: boundsPoints(trails), padding: FIT_PADDING, complete: () => setTimeout(() => this.refreshScale(), SCALE_SETTLE_MS),
    });
    if (this.data.terrain) this.showTerrain(true);
  },

  /** 等高线贴图：开则按当前底图（标准 / 卫星）加载对应版本，关则移除 */
  showTerrain(on: boolean) {
    const terrain = TERRAIN[resortId];
    if (!terrain) return;
    terrainToken += 1;
    const token = terrainToken;
    const map = groundOverlays(wx.createMapContext('trailmap', this));
    map.removeGroundOverlay({ id: TERRAIN_OVERLAY_ID });
    if (!on) return;
    cloudImageUrl(this.data.satellite ? terrain.srcSatellite : terrain.src)
      .then((src) => {
        if (token !== terrainToken) return;
        map.addGroundOverlay({
          id: TERRAIN_OVERLAY_ID, src, bounds: terrainBounds(terrain), opacity: 1, zIndex: 1,
          fail: () => this.setData({ terrainAvailable: false }),
        });
      })
      .catch(() => {
        if (token === terrainToken) this.setData({ terrainAvailable: false });
      });
  },

  onTerrainTap() {
    const terrain = !this.data.terrain;
    saveTerrain(terrain);
    this.setData({ terrain });
    this.showTerrain(terrain);
  },

  /** 全量重画：只在进入、切换筛选或底图时用 */
  render() {
    if (!trails) return;
    const line = lineStyleFor(currentScale);
    lineBucket = line.bucket;
    const overlays = buildOverlays(trails, this.data.filter, this.data.satellite, line);
    const slots = highlightSlots(trails, selection, line);
    overlays.polylines[overlays.polylines.length - 1] = slots.line;
    overlays.polygons[overlays.polygons.length - 1] = slots.polygon;
    this.setData({ polylines: overlays.polylines, polygons: overlays.polygons, info: describeFeature(trails, selection) });
  },

  /** 选中变化：只更新受影响的高亮槽（线或面）和信息卡；选中没变就什么都不做 */
  select(next: Selection) {
    const current = trails;
    if (!current || sameSelection(selection, next)) return;
    const used = new Set([slotOf(current, selection), slotOf(current, next)]);
    selection = next;
    const slots = highlightSlots(current, next, lineStyleFor(currentScale));
    const patch: Record<string, unknown> = { info: describeFeature(current, next) };
    if (used.has('line')) patch[`polylines[${this.data.polylines.length - 1}]`] = slots.line;
    if (used.has('polygon')) patch[`polygons[${this.data.polygons.length - 1}]`] = slots.polygon;
    this.setData(patch);
    this.revealSelection();
  },

  /** 选中的要素不在视野舒适区时才移动镜头；已经看得见就保持不动 */
  revealSelection() {
    const current = trails;
    if (!current) return;
    const points = featurePoints(current, selection);
    if (points.length === 0) return;
    const map = wx.createMapContext('trailmap', this);
    map.getRegion({
      success: (region) => {
        if (isComfortablyVisible(points, region)) return;
        // 部分环境下程序移动镜头不触发 regionchange：动画结束后主动刷新缩放，放大后的名称才会出现
        map.includePoints({ points, padding: FOCUS_PADDING, complete: () => setTimeout(() => this.refreshScale(), SCALE_SETTLE_MS) });
      },
    });
  },


  /**
   * 视野变化结束后读一次真实缩放：end 事件自带的 scale 在程序移动镜头（includePoints）时可能是旧值，
   * 所以以 getScale 为准。这一步不在点击路径上，不影响点击响应。
   */
  onRegionChange(event: WechatMiniprogram.CustomEvent) {
    if (event.type === 'end') this.refreshScale();
  },

  /** 读当前缩放与旋转：缩放决定线宽和字距，旋转决定字的朝向与阅读方向 */
  refreshScale() {
    const map = wx.createMapContext('trailmap', this);
    map.getRotate({
      success: (res) => {
        const rotate = ((res.rotate % 360) + 360) % 360;
        let delta = Math.abs(rotate - currentRotate);
        if (delta > 180) delta = 360 - delta;
        currentRotate = rotate;
        if (delta >= RELAYOUT_ROTATE_DEG && currentScale >= LABEL_MIN_SCALE) this.renderLabels();
      },
    });
    map.getScale({
      success: (res) => {
        const wasShown = currentScale >= LABEL_MIN_SCALE;
        currentScale = res.scale;
        if (lineStyleFor(currentScale).bucket !== lineBucket) this.render();
        const shown = currentScale >= LABEL_MIN_SCALE;
        if (shown !== wasShown || (shown && Math.abs(currentScale - labelScale) >= RELAYOUT_SCALE_STEP)) this.renderLabels();
      },
    });
  },

  /**
   * 放大后显示名称：线状要素逐字沿线排（跟着拐弯），雪道面水平居中；缩小时清空。
   * 字图异步生成并缓存，排版本身是同步纯计算。
   */
  renderLabels() {
    labelToken += 1;
    const token = labelToken;
    const current = trails;
    if (!current || currentScale < LABEL_MIN_SCALE) {
      labelTargets = [];
      labelScale = 0;
      if (this.data.markers.length > 0) this.setData({ markers: [] });
      return;
    }
    const scale = currentScale;
    const sources = labelSources(current, this.data.filter);
    const pieces = new Map<string, { text: string; color: string }>();
    for (const source of sources) {
      const texts = source.path ? Array.from(source.text) : [source.text];
      texts.forEach((text) => pieces.set(`${source.color}|${text}`, { text, color: source.color }));
    }
    const keys = [...pieces.keys()];
    Promise.all(keys.map((key) => {
      const piece = pieces.get(key);
      return piece ? labelImage(piece.text, piece.color).catch(() => null) : Promise.resolve(null);
    })).then((list) => {
      if (token !== labelToken) return;
      const images = new Map(keys.map((key, i) => [key, list[i]]));
      // 量不到（生成失败）的字给一个很大的宽度，让这个名字放不下而被跳过
      const advance = (text: string, color: string) => images.get(`${color}|${text}`)?.textWidth ?? 1e6;
      const markers: MapMarker[] = [];
      const targets: Selection[] = [];
      for (const label of layoutLabels(sources, scale, advance, currentRotate)) {
        for (const glyph of label.glyphs) {
          const image = images.get(`${glyph.color}|${glyph.text}`);
          if (!image) continue;
          markers.push({
            id: markers.length, latitude: glyph.latitude, longitude: glyph.longitude, iconPath: image.path,
            width: image.width, height: image.height, rotate: glyph.rotate, anchor: { x: 0.5, y: 0.5 }, joinCluster: false,
          });
          targets.push(label.target);
        }
      }
      labelTargets = targets;
      labelScale = scale;
      this.setData({ markers });
    });
  },



  onLabelTap(event: WechatMiniprogram.MarkerTap) {
    const target = labelTargets[Number(event.detail.markerId)];
    if (target) this.select(target);
  },

  onFilterTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: TrailFilter }>) {
    selection = null;
    this.setData({ filter: event.currentTarget.dataset.id });
    this.render();
    this.renderLabels();
  },

  /**
   * 地图自带的 tap 要等约 300ms 排除双击缩放才触发，真机上点雪道有明显的「卡」。
   * 这里自己识别轻点（按下到抬起没怎么移动、时间短），抬手就把屏幕坐标换成经纬度并选中；
   * 随后到来的 tap 视为同一次点击、不再重复处理。环境不支持触摸事件时仍走 tap。
   */
  onMapTouchStart(event: WechatMiniprogram.TouchEvent) {
    const touch = event.touches[0];
    touchStart = event.touches.length === 1 && touch ? { x: touch.clientX, y: touch.clientY, at: Date.now() } : null;
  },

  onMapTouchEnd(event: WechatMiniprogram.TouchEvent) {
    const start = touchStart;
    touchStart = null;
    const touch = event.changedTouches[0];
    if (!start || !touch || Date.now() - start.at > QUICK_TAP_MS) return;
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > QUICK_TAP_MOVE_PX) return;
    wx.createMapContext('trailmap', this).fromScreenLocation({
      x: touch.clientX,
      y: touch.clientY,
      success: (res) => {
        lastQuickTapAt = Date.now();
        this.pickAt(res.latitude, res.longitude);
      },
    });
  },

  onMapTap(event: WechatMiniprogram.MapTap) {
    if (Date.now() - lastQuickTapAt < QUICK_TAP_DEDUPE_MS) return;
    const { latitude, longitude } = event.detail ?? {};
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return;
    this.pickAt(latitude, longitude);
  },

  /**
   * 点击位置 → 选中最近的要素。容差按「此刻」的缩放换算成约 32px：
   * 缓存的缩放在镜头程序移动后可能是旧值（真机上选中后再点另一条，第一下会因容差算错而落空、
   * 变成取消选中，第二下才选中），所以每次点击都现读一次缩放，读不到才用缓存。
   */
  pickAt(latitude: number, longitude: number) {
    const current = trails;
    if (!current) return;
    const pick = (scale: number) => {
      const tolerance = tapToleranceM(scale, latitude);
      const point: [number, number] = [latitude, longitude];
      // 正常半径没点中时放宽到两倍再找一次，都没有才算点空白（取消选中）
      this.select(pickFeature(current, this.data.filter, point, tolerance) ?? pickFeature(current, this.data.filter, point, tolerance * 2));
    };
    wx.createMapContext('trailmap', this).getScale({
      success: (res) => {
        currentScale = res.scale;
        pick(res.scale);
      },
      fail: () => pick(currentScale),
    });
  },

  onLayerTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { satellite: boolean }>) {
    const satellite = event.currentTarget.dataset.satellite === true;
    if (satellite === this.data.satellite) return;
    saveSatellite(satellite);
    this.setData({ satellite });
    this.render();
    if (this.data.terrain) this.showTerrain(true);
  },

  onCloseInfo() {
    this.select(null);
  },
});
