import { SHOW_FACILITY_STATUS } from '../../config';
import { OfficialMapLink, OFFICIAL_MAPS, PARTNER_WECHAT, RESORT_CONTACTS } from '../../data/contacts';
import { TRAIL_INDEX } from '../../data/trailIndex';
import { callNumber, showEmergencySheet } from '../../services/emergency';
import { getOfficialStatus } from '../../services/statusClient';
import { openStatusView, OpenStatusView } from '../../utils/statusView';
import { RESORT_CATALOG } from '../../data/catalog';
import { CallOption, contactRows, emergencyOptions, locationHint } from '../../utils/emergency';
import { FacilityStatus, Resort } from '../../models/types';
import { followStore } from '../../services/followStore';
import { conditionsClient, resortRepository, ResortNotFoundError } from '../../services/resortRepository';
import { toastFollowResult } from '../../utils/followUi';
import { visibleConditions } from '../../utils/conditions';
import { RESORT_CLIMATE } from '../../data/climate';
import { RESORT_TRANSIT } from '../../data/transit';
import { transitRows, TransitRouteView } from '../../utils/transitView';
import { chinaToday } from '../../utils/snow';
import { buildOutlook, OutlookGroup, snowSummary, SnowSummaryView } from '../../utils/snowSummary';
import { isForecastStale } from '../../utils/forecast';
import { formatUpdatedAt } from '../../utils/form';
import { DIFFICULTY_LABEL, FORECAST_SOURCE_LABEL, locationLabel, STATUS_LABEL } from '../../utils/labels';

interface StatusRow {
  id: string;
  name: string;
  tag: string;
  status: FacilityStatus;
  statusText: string;
}

interface ResortView {
  name: string;
  shortName: string;
  subtitle: string;
  forecastAvailable: boolean;
  snow: SnowSummaryView;
  conditions: { snowDepthCm: number; snowfall24hCm: number } | null;
  conditionsText: string;
  sourceText: string;
  latitude: number;
  longitude: number;
}

/** 「天气数据：Open-Meteo … · 今天 14:05 更新」；超过 3 小时未更新时提示可能已过期 */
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
    shortName: resort.shortName,
    subtitle: today && available ? `${location} · 今日 ${today.tempMinC}° / ${today.tempMaxC}°` : location,
    forecastAvailable: available,
    snow: snowSummary(resort, RESORT_CLIMATE[resort.id]),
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
    /** 未来 10 天分两段的柱状图 */
    outlook: [] as OutlookGroup[],
    lifts: [] as StatusRow[],
    trails: [] as StatusRow[],
    showFacilityStatus: SHOW_FACILITY_STATUS,
    isAdmin: false,
    followed: false,
    resortId: '',
    trailText: '',
    /** 核实过的雪场电话（救援、服务热线） */
    contacts: [] as CallOption[],
    /** 公共交通（只有核实过来源的雪场才有） */
    transit: [] as TransitRouteView[],
    /** 官网公布的今日开放（目前仅北大湖，且只显示今天抓到的） */
    openStatus: null as OpenStatusView | null,
    /** 官方雪道图链接（官网或 skimap.org 收录页）；没有的雪场为 null，显示通用说明 */
    officialMap: null as OfficialMapLink | null,
    partnerWechat: PARTNER_WECHAT,
  },

  onLoad(query: Record<string, string | undefined>) {
    const id = query.id;
    if (!id) {
      this.setData({ loading: false, errorText: '缺少雪场参数' });
      return;
    }
    const resortId = decodeURIComponent(id);
    const trailInfo = TRAIL_INDEX[resortId];
    this.setData({
      resortId,
      followed: followStore.current().includes(resortId),
      trailText: trailInfo ? `${trailInfo.pistes} 条雪道 · ${trailInfo.lifts} 条缆车` : '',
      contacts: contactRows(RESORT_CONTACTS[resortId]),
      transit: transitRows(RESORT_TRANSIT[resortId], chinaToday()),
      officialMap: OFFICIAL_MAPS[resortId] ?? null,
    });
    followStore.load().then((ids) => this.setData({ followed: ids.includes(resortId) }));
    const shortName = RESORT_CATALOG.find((r) => r.id === resortId)?.shortName ?? '雪场';
    getOfficialStatus(resortId).then((result) => this.setData({ openStatus: openStatusView(result, new Date(), shortName) }));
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
        outlook: buildOutlook(resort.forecast, chinaToday(now)),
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

  async onFollowTap() {
    try {
      const result = await followStore.toggle(this.data.resortId);
      this.setData({ followed: result.followed });
      toastFollowResult(result);
    } catch (error) {
      this.setData({ followed: followStore.current().includes(this.data.resortId) });
      toastFollowResult(error instanceof Error ? error : new Error(String(error)));
    }
  },

  onEditTap() {
    wx.navigateTo({
      url: `/pages/admin/admin?id=${encodeURIComponent(this.data.resortId)}`,
      events: { saved: () => this.loadResort() },
    });
  },

  onTrailsTap() {
    wx.navigateTo({ url: `/packageTrails/trails/trails?id=${encodeURIComponent(this.data.resortId)}` });
  },

  /** 展开 / 收起某个开放分组 */
  onOpenGroupTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { index: number }>) {
    const index = Number(event.currentTarget.dataset.index);
    const group = this.data.openStatus?.groups[index];
    if (!group) return;
    this.setData({ [`openStatus.groups[${index}].expanded`]: !group.expanded });
  },

  /** 官网公开发布 / 已授权的雪道图：微信图片预览直接加载原图（可缩放、长按保存） */
  onPreviewMap() {
    const image = this.data.officialMap?.image;
    if (!image) return;
    wx.previewImage({ urls: [image], current: image, fail: () => wx.showToast({ title: '图片加载失败，可复制链接到浏览器查看', icon: 'none' }) });
  },

  /** 小程序不能直接打开外部网页：复制链接，用户到浏览器打开 */
  onCopyMapLink() {
    const link = this.data.officialMap;
    if (!link) return;
    wx.setClipboardData({ data: link.url, success: () => wx.showToast({ title: '链接已复制，请在浏览器打开', icon: 'none' }) });
  },

  onCopyTransitSource(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { url: string }>) {
    const url = event.currentTarget.dataset.url;
    if (!url) return;
    wx.setClipboardData({ data: url, success: () => wx.showToast({ title: '来源链接已复制，请在浏览器打开', icon: 'none' }) });
  },

  /** 雪场合作：复制微信号（剪切板用途已在隐私指引中声明） */
  onPartnerTap() {
    wx.setClipboardData({ data: PARTNER_WECHAT, success: () => wx.showToast({ title: '微信号已复制', icon: 'none' }) });
  },

  onCallTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { phone: string }>) {
    callNumber(event.currentTarget.dataset.phone);
  },

  /** 紧急求助：雪场救援（如有）、120、110 */
  onSosTap() {
    const name = this.data.view?.name ?? '滑雪场';
    showEmergencySheet(emergencyOptions(RESORT_CONTACTS[this.data.resortId]), locationHint(name, null));
  },

  onNavigateTap() {
    const view = this.data.view;
    if (!view) return;
    wx.openLocation({ latitude: view.latitude, longitude: view.longitude, name: view.name, scale: 12 });
  },

  onShareAppMessage() {
    const view = this.data.view;
    return { title: view && view.forecastAvailable ? `${view.name} 未来5天降雪约 ${view.snow.next5Text}cm` : '追雪' };
  },
});
