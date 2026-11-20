import { REGIONS } from '../../data/catalog';
import { resortRepository } from '../../services/resortRepository';
import { chinaToday } from '../../utils/snow';
import {
  dateLine, dayLabels, homeHeadline, PowRow, powRanking, REGION_PREVIEW_ROWS, RegionGroup, regionGroups, toHomeRow, withBars,
} from '../../utils/home';

const POW_KEY = 'zhuixue:pow_mode';
/** 与 app.json 的 navigationBarBackgroundColor 一致 */
const NAV_DEFAULT_BG = '#F3F6FA';

function loadPow(): boolean {
  try {
    return wx.getStorageSync(POW_KEY) === true;
  } catch {
    return false;
  }
}

interface Flake { left: number; size: number; opacity: number; duration: number; delay: number; near: boolean }

/**
 * 飘雪：柔和的圆形雪点，远处小而慢、近处大而快（略带虚化），营造景深。
 * delay 取负值让雪一打开就铺满屏幕。
 */
function makeFlakes(): Flake[] {
  return Array.from({ length: 36 }, (_, i) => {
    const near = i % 6 === 0;
    const size = near ? 14 + Math.random() * 8 : 5 + Math.random() * 7;
    return {
      left: Math.round(Math.random() * 1000) / 10,
      size: Math.round(size),
      opacity: Math.round((near ? 0.35 + Math.random() * 0.2 : 0.55 + Math.random() * 0.35) * 100) / 100,
      duration: Math.round((near ? 6 + Math.random() * 3 : 10 + Math.random() * 8) * 10) / 10,
      delay: Math.round(Math.random() * 18 * 10) / 10,
      near,
    };
  });
}

interface Lump { left: number; width: number; height: number; delay: number }

/**
 * 积雪的雪包：沿宽度排开、互相重叠，宽高和出现时间各不相同，长出来的顶边就是起伏的。
 * span 为整条的高度基准（rpx）。
 */
function makeLumps(count: number, span: number, maxDelay: number): Lump[] {
  return Array.from({ length: count }, (_, i) => {
    const width = Math.round(span * (2.4 + Math.random() * 2.2));
    return {
      left: Math.round(((i + 0.5) / count) * 1000) / 10 - (width / 7.5) / 2,
      width,
      height: Math.round(span * (0.6 + Math.random() * 0.8)),
      delay: Math.round(Math.random() * maxDelay * 10) / 10,
    };
  });
}

/** 一次打开追 POW 的雪景：飘雪 + 底部雪包 + 卡片顶上的积雪 */
function snowScene(): { flakes: Flake[]; mounds: Lump[]; caps: Lump[] } {
  return { flakes: makeFlakes(), mounds: makeLumps(11, 40, 6), caps: makeLumps(14, 16, 10) };
}

/** 导航栏跟着天空变色；关掉时恢复 app.json 里的默认样式 */
function paintNavBar(pow: boolean): void {
  wx.setNavigationBarColor({
    frontColor: pow ? '#ffffff' : '#000000',
    backgroundColor: pow ? '#14305A' : NAV_DEFAULT_BG,
    animation: { duration: 200, timingFunc: 'easeIn' },
  });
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
    mounds: [] as Lump[],
    caps: [] as Lump[],
    days: [] as string[],
    totalCount: 0,
    dateText: '',
    headline: '',
    loading: true,
    errorText: '',
  },

  onLoad() {
    if (this.data.pow) {
      this.setData(snowScene());
      paintNavBar(true);
    }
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
    this.setData({ pow, ...(pow ? snowScene() : { flakes: [], mounds: [], caps: [] }) });
    paintNavBar(pow);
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
