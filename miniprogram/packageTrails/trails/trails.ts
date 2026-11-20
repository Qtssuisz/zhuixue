import { RESORT_CATALOG } from '../../data/catalog';
import { MapCircle, MapMarker, MapPoint, MapPolygon, MapPolyline } from '../../models/mapMarker';
import { ResortTrails } from '../../models/trails';
import {
  boundsPoints, buildOverlays, fitCenter, labelSources, layoutLabels, isComfortablyVisible, sameSelection, LABEL_MIN_SCALE, describeFeature, featurePoints, FeatureInfo, FILTERS, highlightSlots, legendFor, LETTER_SPACING_PX, lineStyleFor, liftStationCircles, pickFeature, Selection, tapToleranceM,
  terrainBounds, TrailFilter,
} from '../../utils/trailMap';
import { loadSatellite, loadTerrain, saveSatellite, saveTerrain } from '../../services/mapLayer';
import { TERRAIN } from '../data/terrain';
import { TRAIL_STATS } from '../data/trailStats';
import { FACILITIES } from '../data/facilities';
import { aidHint, facilityCard, FacilityCard, facilityIcon, nearestAid } from '../../utils/resortFacilities';
import { endpointMarkers, trailStatsView, TrailStatsView } from '../../utils/trailStatsView';
import { labelImage, measureText } from '../../services/labelImages';
import { mergeRuns } from '../../utils/curvedLabels';
import { RESORT_CONTACTS } from '../../data/contacts';
import { showEmergencySheet } from '../../services/emergency';
import { getOfficialStatus } from '../../services/statusClient';
import { matchOfficial, OpenMatch, openNote, OpenNote } from '../../utils/officialStatus';
import { isFetchedToday } from '../../utils/statusView';
import { emergencyOptions, locationHint } from '../../utils/emergency';
import { cloudImageUrl } from '../../services/cloudImages';
import { terrainSource } from '../../services/offlineTerrain';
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
/** 官网今日开放名单对到雪道图上的结果（没有或不是今天的为 null） */
let openMatch: OpenMatch | null = null;
/** 当前标签对应的要素（marker id = 下标） */
let labelTargets: Selection[] = [];
/** 当前的名称标签 marker（起止点 marker 追加在后面，id 不重叠） */
let labelMarkers: MapMarker[] = [];
const ENDPOINT_ID_BASE = 100000;
/** 设施图标 marker：id 从这里开始，点击时据此区分 */
const FACILITY_ID_BASE = 200000;
/** 放大到这一级才显示设施图标 */
const FACILITY_MIN_SCALE = 14;
/** 最近一次手指按下的位置（地图组件内坐标），路线点击事件没带经纬度时用它换算 */
let lastTouch: { x: number; y: number } | null = null;
/** 同一次点击可能同时触发 tap 和 polylinetap，短时间内只处理一次 */
let lastPickAt = 0;
const SAME_TAP_MS = 350;
let facilityMarkers: MapMarker[] = [];
/** 标签生成是异步的：每次重建换一个令牌，过期结果直接丢弃 */
let labelToken = 0;
/** 上次排版时的缩放；缩放变化够大才重排（字距按米算，随缩放变） */
let labelScale = 0;
const RELAYOUT_SCALE_STEP = 0.25;
/** 当前线条样式档位（随缩放变细变淡） */
let lineBucket = 0;
/** 地图当前旋转角（度，顺时针）；转动超过这个角度就重排名字 */
let currentRotate = 0;
const RELAYOUT_ROTATE_DEG = 8;
/** 标记旋转角是否跟着地图转：只有开发者工具模拟器是这样，真机相对屏幕（两边都实测过） */
const MARKER_ROTATES_WITH_MAP = (() => {
  try {
    return wx.getDeviceInfo().platform === 'devtools';
  } catch {
    return false;
  }
})();
/** 地形贴图加载令牌：快速切换开关 / 底图时只认最后一次 */
let terrainToken = 0;
const TERRAIN_OVERLAY_ID = 1;
let networkListener: WechatMiniprogram.OnNetworkStatusChangeCallback | null = null;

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
    /** 缆车站点 */
    /** 雪道 / 缆车名称标签，放大到 LABEL_MIN_SCALE 才有 */
    markers: [] as MapMarker[],
    circles: [] as MapCircle[],
    legend: [] as { label: string; color: string; dotted: boolean }[],
    info: null as FeatureInfo | null,
    /** 选中要素在官网今日开放名单里的状态 */
    openNote: null as OpenNote | null,
    /** 选中雪道 / 缆车的落差、坡度、长度与海拔剖面 */
    stats: null as TrailStatsView | null,
    /** 点开的设施（与雪道 / 缆车卡片互斥） */
    facility: null as FacilityCard | null,
    center: { latitude: 40, longitude: 115 } as MapPoint,
    errorText: '',
    satellite: false,
    /** 地图初始朝向（正北朝上）；用户手势旋转后不再通过它改 */
    mapRotate: 0,
    /** 本雪场有地形贴图 */
    terrainAvailable: false,
    /** 当前没有网络 */
    offline: false,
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
    labelMarkers = [];
    facilityMarkers = [];
    openMatch = null;
    getOfficialStatus(id).then((result) => {
      if (!result || !result.ok || !isFetchedToday(result.fetchedAt, new Date()) || trails !== found) return;
      openMatch = matchOfficial(found, result.status);
      this.setData({ openNote: openNote(openMatch, selection) });
    });
    this.setData({ terrainAvailable: TERRAIN[id] !== undefined, terrain: loadTerrain() });
    this.watchNetwork();
    this.setData({ satellite: loadSatellite() });
    selection = null;
    currentScale = DEFAULT_SCALE;
    currentRotate = 0;
    wx.setNavigationBarTitle({ title: `${resort.shortName} · 雪道图` });
    this.setData({ legend: legendFor(found), center: fitCenter(found) });
    this.render();
  },

  /** 没信号时：提示底图可能不全，并自动打开等高线（手机上存过就能显示），不改用户的开关偏好 */
  watchNetwork() {
    const apply = (offline: boolean) => {
      if (offline === this.data.offline) return;
      this.setData({ offline });
      if (offline && this.data.terrainAvailable && !this.data.terrain) {
        this.setData({ terrain: true });
        this.showTerrain(true);
      }
    };
    wx.getNetworkType({ success: (res) => apply(res.networkType === 'none') });
    networkListener = (res) => apply(!res.isConnected);
    wx.onNetworkStatusChange(networkListener);
  },

  onUnload() {
    // 类型声明缺陷：off 的参数类型写成了通用回调，实际要传 on 时注册的同一个函数才能移除
    if (networkListener) wx.offNetworkStatusChange(networkListener as unknown as WechatMiniprogram.OffNetworkStatusChangeCallback);
    networkListener = null;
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
    const fileID = this.data.satellite ? terrain.srcSatellite : terrain.src;
    // 优先用手机上存好的贴图（山上没信号也能显示）；本地文件贴不上时退回云存储链接
    terrainSource(fileID)
      .then(({ src, local }) => {
        if (token !== terrainToken) return;
        const add = (url: string, onFail: () => void) => map.addGroundOverlay({
          id: TERRAIN_OVERLAY_ID, src: url, bounds: terrainBounds(terrain), opacity: 1, zIndex: 1, fail: onFail,
        });
        const giveUp = () => this.setData({ terrainAvailable: false });
        add(src, local
          ? () => cloudImageUrl(fileID).then((remote) => { if (token === terrainToken) add(remote, giveUp); }).catch(giveUp)
          : giveUp);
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
    const focus = selection !== null;
    const overlays = buildOverlays(trails, this.data.filter, this.data.satellite, line, focus);
    const slots = highlightSlots(trails, selection, line);
    overlays.polylines[overlays.polylines.length - 1] = slots.line;
    overlays.polygons[overlays.polygons.length - 1] = slots.polygon;
    this.setData({
      polylines: overlays.polylines, polygons: overlays.polygons, circles: liftStationCircles(trails, currentScale, focus),
      info: describeFeature(trails, selection),
      stats: selection ? trailStatsView(this.statsFor(selection), selection.kind) : null,
      markers: this.withEndpoints(labelMarkers),
      openNote: openNote(openMatch, selection),
    });
  },

  /**
   * 选中变化：其余线条要变淡（或恢复），只能整组重画一次；选中没变就什么都不做。
   * 同一个要素之间切换时也会重画，但只在点击时发生，不影响拖动缩放。
   */
  select(next: Selection) {
    const current = trails;
    if (!current || sameSelection(selection, next)) return;
    selection = next;
    if (next && this.data.facility) this.setData({ facility: null });
    this.render();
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
        const changed = Math.abs(res.scale - currentScale) > 0.01;
        currentScale = res.scale;
        if (lineStyleFor(currentScale).bucket !== lineBucket) this.render();
        else if (changed && trails) this.setData({ circles: liftStationCircles(trails, currentScale, selection !== null) });
        this.renderFacilities();
        const shown = currentScale >= LABEL_MIN_SCALE;
        if (shown !== wasShown || (shown && Math.abs(currentScale - labelScale) >= RELAYOUT_SCALE_STEP)) this.renderLabels();
      },
    });
  },

  /**
   * 放大后显示名称：线状要素逐字沿线排（跟着拐弯）后合并成方向一致的直段，雪道面水平居中；缩小时清空。
   * 排版是同步纯计算，段图异步生成并缓存。
   */
  renderLabels() {
    labelToken += 1;
    const token = labelToken;
    const current = trails;
    if (!current || currentScale < LABEL_MIN_SCALE) {
      labelTargets = [];
      labelScale = 0;
      labelMarkers = [];
      this.setData({ markers: this.withEndpoints([]) });
      return;
    }
    const scale = currentScale;
    const sources = labelSources(current, this.data.filter);
    // 排版只要字宽（同步量），排好后按方向合并成直段，每段一张图：标记数比逐字少得多
    const laid = layoutLabels(sources, scale, (text) => measureText(text), currentRotate, MARKER_ROTATES_WITH_MAP);
    const pieces = laid.flatMap((label) => {
      const isArea = label.glyphs.length === 1 && Array.from(label.glyphs[0].text).length > 1;
      const runs = isArea
        ? [{ chars: Array.from(label.glyphs[0].text), color: label.glyphs[0].color, latitude: label.glyphs[0].latitude, longitude: label.glyphs[0].longitude, rotate: 0 }]
        : mergeRuns(label.glyphs);
      return runs.map((run) => ({ run, target: label.target, spacing: isArea ? 0 : LETTER_SPACING_PX }));
    });
    Promise.all(pieces.map((p) => labelImage(p.run.chars, p.run.color, p.spacing).catch(() => null))).then((images) => {
      if (token !== labelToken) return;
      const markers: MapMarker[] = [];
      const targets: Selection[] = [];
      pieces.forEach((piece, i) => {
        const image = images[i];
        if (!image) return;
        markers.push({
          id: markers.length, latitude: piece.run.latitude, longitude: piece.run.longitude, iconPath: image.path,
          width: image.width, height: image.height, rotate: piece.run.rotate, anchor: { x: image.anchorX, y: 0.5 }, joinCluster: false,
        });
        targets.push(piece.target);
      });
      labelTargets = targets;
      labelScale = scale;
      labelMarkers = markers;
      this.setData({ markers: this.withEndpoints(markers) });
    });
  },

  /** 选中要素的地形统计 */
  statsFor(sel: Selection) {
    if (!sel) return undefined;
    const table = TRAIL_STATS[resortId];
    return sel.kind === 'lift' ? table?.lifts[String(sel.id)] : table?.pistes[String(sel.id)];
  },

  /** 名称标签 + 当前选中的起点 / 终点 */
  withEndpoints(labels: MapMarker[]): MapMarker[] {
    if (!trails) return labels;
    const ends = endpointMarkers(trails, selection, this.statsFor(selection), ENDPOINT_ID_BASE);
    return [...labels, ...ends, ...facilityMarkers];
  },

  /** 放大后显示设施图标（官方图上确认过的关键点），图标是构建时预生成的 PNG */
  renderFacilities() {
    const list = FACILITIES[resortId] ?? [];
    if (list.length === 0 || currentScale < FACILITY_MIN_SCALE) {
      if (facilityMarkers.length > 0) {
        facilityMarkers = [];
        this.setData({ markers: this.withEndpoints(labelMarkers) });
      }
      return;
    }
    if (facilityMarkers.length > 0) return;
    facilityMarkers = list.map((f, i) => {
      const icon = facilityIcon(f.kinds);
      return {
        id: FACILITY_ID_BASE + i, latitude: f.latitude, longitude: f.longitude, iconPath: icon.path,
        width: icon.width, height: icon.height, anchor: { x: 0.5, y: 1.15 }, joinCluster: false,
      };
    });
    this.setData({ markers: this.withEndpoints(labelMarkers) });
  },

  onLabelTap(event: WechatMiniprogram.MarkerTap) {
    const id = Number(event.detail.markerId);
    if (id >= FACILITY_ID_BASE) {
      const f = (FACILITIES[resortId] ?? [])[id - FACILITY_ID_BASE];
      if (!f) return;
      this.select(null);
      this.setData({ facility: facilityCard(f) });
      return;
    }
    const target = labelTargets[id];
    if (target) this.select(target);
  },

  onFilterTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: TrailFilter }>) {
    selection = null;
    this.setData({ filter: event.currentTarget.dataset.id });
    this.render();
    this.renderLabels();
  },

  onMapTap(event: WechatMiniprogram.MapTap) {
    const { latitude, longitude } = event.detail ?? {};
    if (typeof latitude !== 'number' || typeof longitude !== 'number') return;
    this.pickOnce(latitude, longitude);
  },

  onMapTouchStart(event: WechatMiniprogram.TouchEvent) {
    const touch = event.touches?.[0] ?? event.changedTouches?.[0];
    // 地图铺满页面（导航栏是原生的），clientX/Y 就是地图组件内坐标
    lastTouch = touch ? { x: touch.clientX, y: touch.clientY } : null;
  },

  /**
   * 真机实测：手指正好点在线上时，地图只触发 polylinetap，不触发 tap。
   * 以前只听 tap，于是点得越准越选不中。这里按点击位置照常挑最近的要素。
   */
  onPolylineTap(event: WechatMiniprogram.CustomEvent<{ latitude?: number; longitude?: number }>) {
    const { latitude, longitude } = event.detail ?? {};
    if (typeof latitude === 'number' && typeof longitude === 'number') {
      this.pickOnce(latitude, longitude);
      return;
    }
    const touch = lastTouch;
    if (!touch) return;
    wx.createMapContext('trailmap', this).fromScreenLocation({
      x: touch.x, y: touch.y,
      success: (res) => this.pickOnce(res.latitude, res.longitude),
    });
  },

  pickOnce(latitude: number, longitude: number) {
    const now = Date.now();
    if (now - lastPickAt < SAME_TAP_MS) return;
    lastPickAt = now;
    this.pickAt(latitude, longitude);
  },

  /** 点击位置 → 选中最近的要素；容差按缓存的缩放（视野变化后即时更新）换算成约 32px，没点中再放宽一倍 */
  pickAt(latitude: number, longitude: number) {
    const current = trails;
    if (!current) return;
    const tolerance = tapToleranceM(currentScale, latitude);
    const point: [number, number] = [latitude, longitude];
    // 先在筛选出的雪道（和缆车）里找，找不到再看变淡的其他雪道
    const filter = this.data.filter;
    this.select(
      pickFeature(current, filter, point, tolerance) ?? pickFeature(current, filter, point, tolerance * 2)
      ?? (filter === 'all' ? null : pickFeature(current, 'all', point, tolerance)),
    );
  },


  onLayerTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { satellite: boolean }>) {
    const satellite = event.currentTarget.dataset.satellite === true;
    if (satellite === this.data.satellite) return;
    saveSatellite(satellite);
    this.setData({ satellite });
    this.render();
    if (this.data.terrain) this.showTerrain(true);
  },

  /** 紧急求助：选中了雪道 / 缆车时，把它的名字放进提示里，方便告诉接线员位置 */
  onSosTap() {
    const resort = RESORT_CATALOG.find((r) => r.id === resortId);
    const info = trails ? describeFeature(trails, selection) : null;
    const near = info ? `${info.title}（${info.subtitle.split(' · ')[0]}）` : null;
    const points = trails ? featurePoints(trails, selection) : [];
    const center = points.length > 0 ? points[Math.floor(points.length / 2)] : null;
    const aid = aidHint(nearestAid(FACILITIES[resortId] ?? [], center));
    const hint = [locationHint(resort?.name ?? '滑雪场', near), aid].filter(Boolean).join('\n');
    showEmergencySheet(emergencyOptions(RESORT_CONTACTS[resortId]), hint);
  },

  onCloseFacility() {
    this.setData({ facility: null });
  },

  onCloseInfo() {
    this.select(null);
  },
});
