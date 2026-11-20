import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import { chinaToday } from '../../utils/snow';
import {
  dateLine, dayLabels, homeHeadline, PowRow, powRanking, REGION_PREVIEW_ROWS, RegionGroup, regionGroups, toHomeRow, withBars,
} from '../../utils/home';

const POW_KEY = 'zhuixue:pow_mode';

function loadPow(): boolean {
  try {
    return wx.getStorageSync(POW_KEY) === true;
  } catch {
    return false;
  }
}

interface Flake { left: number; size: number; opacity: number; duration: number; delay: number }

/** 飘雪：固定 24 片，位置、大小、速度随机；delay 取负值让雪一打开就铺满屏幕 */
function makeFlakes(): Flake[] {
  return Array.from({ length: 24 }, () => ({
    left: Math.round(Math.random() * 100),
    size: 20 + Math.round(Math.random() * 24),
    opacity: Math.round((0.45 + Math.random() * 0.5) * 100) / 100,
    duration: Math.round(7 + Math.random() * 8),
    delay: Math.round(Math.random() * 12),
  }));
}

/** 「未来 7 天 6 家有雪，北大湖最多 12cm」 */
function powHeadline(rows: readonly PowRow[]): string {
  if (rows.length === 0) return '未来 7 天各地暂无明显降雪';
  return `未来 7 天 ${rows.length} 家有雪，${rows[0].shortName}最多 ${rows[0].weekText}cm`;
}


Page({
  data: {
    groups: [] as RegionGroup[],
    /** 追 POW 模式：按 7 天降雪排行 + 飘雪 */
    pow: loadPow(),
    powRows: [] as PowRow[],
    powHeadline: '',
    flakes: [] as Flake[],
    days: [] as string[],
    totalCount: 0,
    dateText: '',
    headline: '',
    loading: true,
    errorText: '',
  },

  onLoad() {
    if (this.data.pow) this.setData({ flakes: makeFlakes() });
    this.load(false);
  },

  onPowTap() {
    const pow = !this.data.pow;
    try {
      wx.setStorageSync(POW_KEY, pow);
    } catch (error) {
      console.warn('[pow] save failed', error);
    }
    wx.vibrateShort({ type: 'light' });
    this.setData({ pow, flakes: pow ? makeFlakes() : [] });
    if (pow) wx.pageScrollTo({ scrollTop: 0, duration: 200 });
  },

  onPullDownRefresh() {
    this.load(true).finally(() => wx.stopPullDownRefresh());
  },

  async load(fresh: boolean): Promise<void> {
    this.setData({ errorText: '' });
    try {
      const now = chinaToday();
      const resorts = await resortRepository.listResorts(fresh);
      // 目录固定顺序；全国共用一把柱状图尺子
      const plain = resorts.map((r) => toHomeRow(r));
      const rows = withBars(plain);
      const ranked = powRanking(plain);
      const groups = regionGroups(rows, REGIONS, REGION_PREVIEW_ROWS);
      this.setData({
        groups,
        days: dayLabels(resorts, now),
        totalCount: rows.length,
        dateText: dateLine(now),
        headline: homeHeadline(groups),
        powRows: ranked,
        powHeadline: powHeadline(ranked),
      });
    } catch (error) {
      this.setData({ errorText: `加载失败：${error instanceof Error ? error.message : String(error)}` });
    } finally {
      this.setData({ loading: false });
    }
  },

  onResortTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { id: string }>) {
    wx.navigateTo({ url: `/pages/resort/resort?id=${encodeURIComponent(event.currentTarget.dataset.id)}` });
  },

  onAllTap() {
    wx.navigateTo({ url: '/pages/resorts/resorts' });
  },

  onRegionTap(event: WechatMiniprogram.BaseEvent<WechatMiniprogram.IAnyObject, { region: string }>) {
    wx.navigateTo({ url: `/pages/region/region?name=${encodeURIComponent(event.currentTarget.dataset.region)}` });
  },
});
